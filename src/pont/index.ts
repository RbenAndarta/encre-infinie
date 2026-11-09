import {
  PONT_FERMETURE, PONT_MESSAGE_MAX, PONT_PORT_DEFAUT, PONT_VERSION,
  type MessageReponse, type MessageServeur, type MessageVisibilite,
} from './protocole'
import type { EncreApi } from '../api/index'

export interface OptionsPont {
  /**
   * Le port du serveur de pont. Absent = `PONT_PORT_DEFAUT` (ruling C14) :
   * `main.ts` ne porte aucun numéro, il passe ce qu'il a lu dans l'adresse ou
   * rien du tout, et le défaut vit à un seul endroit de chaque côté.
   */
  port?: number
  jeton: string
  /** Tout ce que l'utilisateur doit lire. Branché sur le toast de l'app. */
  dire: (message: string) => void
}

export interface Pont {
  fermer(): void
  connecte(): boolean
}

/** Les délais de reconnexion, en millisecondes. Croissants, puis un palier :
 * un serveur MCP peut être arrêté toute une journée, et l'onglet ne doit ni
 * abandonner ni marteler. */
const DELAIS_MS = [1_000, 2_000, 5_000, 10_000, 30_000]

/**
 * LA TAILLE D'UN MESSAGE **EN OCTETS UTF-8**, et c'est l'unité du plafond.
 *
 * ⚠️ `String.length` COMPTE DES UNITÉS UTF-16, ET LE SERVEUR COMPTE DES OCTETS
 * (`Buffer.byteLength`, `serveur/pont.js`). Les deux ne coïncident que sur de
 * l'ASCII : « é » vaut une unité et deux octets. Mesurer ici en UTF-16 ferait
 * donc PARTIR une réponse que le serveur refuserait ensuite en fermant la
 * socket (4004) — un plafond qui mord du mauvais côté de la frontière, et un
 * refus anonyme au lieu de l'erreur typée que ce fichier fabrique juste en
 * dessous. On compte donc comme le serveur compte.
 *
 * Le comptage exact recopie la chaîne : il n'est appelé que quand les bornes
 * sûres ne tranchent pas (voir `repondre`), donc jamais sur une réponse
 * ordinaire.
 */
const octets = (texte: string): number => new Blob([texte]).size

/**
 * LE PONT — un client WebSocket NATIF, et rien d'autre.
 *
 * ⚠️ **IL N'A AUCUN TRAVAIL PAR FRAME.** Pas de ticker, pas de `setInterval`
 * de sondage, pas de `requestAnimationFrame` : son seul travail est déclenché
 * par un message reçu, et ce travail est un `api.appeler`, c'est-à-dire une
 * mise en file qui hérite du budget de 3 ms et de la garde de geste. Le seul
 * minuteur du fichier est celui de la RECONNEXION, armé uniquement quand la
 * socket est morte.
 *
 * ⚠️ **IL NE CONNAÎT NI PIXI, NI LE MOTEUR, NI LE DOM DU CANVAS.** Il ne voit
 * que `EncreApi`. C'est ce qui rend la règle « le pont ne touche jamais le
 * chemin pointeur→pixel » structurelle et non déclarative.
 */
export function installerPont(api: EncreApi, o: OptionsPont): Pont {
  /**
   * LE PORT EST VALIDÉ ICI, ET C'EST UN DURCISSEMENT.
   *
   * ⚠️ Un lien fabriqué `?pont=1&pontPort=NNNN` ouvert sur l'origine de l'app
   * ferait partir le jeton DÉJÀ MÉMORISÉ, et `api.schemas()` avec lui, vers
   * n'importe quel service qui écoute sur ce port de la boucle locale. La portée
   * est locale, donc la gravité est faible, mais c'est le seul chemin par lequel
   * une adresse détourne un secret déjà rangé. Et une valeur absurde
   * (`pontPort=1e30`) faisait JETER le constructeur `WebSocket`, ce que le
   * `.catch` de l'`import()` annonçait comme « le module n'a pas pu être
   * chargé » — un message qui accuse le mauvais coupable.
   *
   * Un port hors bornes est donc IGNORÉ, et il se dit : silencieusement se
   * rabattre laisserait l'utilisateur devant un badge éteint sans savoir que
   * c'est son lien qui est faux. Les ports réservés (< 1024) sont exclus : le
   * pont n'a rien à y faire, et ce sont eux qui portent les services système.
   */
  const PORT_MIN = 1024
  const PORT_MAX = 65535
  const portDemande = o.port
  const portBon = portDemande === undefined
    || (Number.isInteger(portDemande) && portDemande >= PORT_MIN && portDemande <= PORT_MAX)
  if (!portBon) {
    o.dire(`Port de pont invalide (${String(portDemande)}) — le port par défaut est utilisé`)
  }
  const url = `ws://127.0.0.1:${portBon ? (portDemande ?? PONT_PORT_DEFAUT) : PONT_PORT_DEFAUT}`
  let socket: WebSocket | null = null
  let vivant = true
  let essais = 0
  /**
   * L'ONGLET DIT S'IL EST MASQUÉ (gate IA, 06/09 : dix appels expirés à 60 s
   * pendant que Reda était revenu à son terminal, et `encre_pont_etat` qui
   * disait « connecté »).
   *
   * Quand l'onglet passe en arrière-plan, le navigateur gèle
   * `requestAnimationFrame`, donc la file de la façade n'est plus drainée et
   * AUCUN appel ne peut aboutir — mais la socket, elle, reçoit encore : c'est
   * le seul travail de ce fichier qui tourne onglet masqué, et il sert à DIRE.
   * Deux gestes : annoncer la visibilité au serveur (à l'appairage et à chaque
   * `visibilitychange`, pour qu'il refuse sans aller-retour et que l'état le
   * dise), et refuser ici même un `appel` reçu pendant qu'on est masqué — la
   * ceinture, si l'annonce est en retard d'un message. Le code est `verrou`,
   * comme « aucun onglet » : un état que l'appelant ne lève pas lui-même, avec
   * le geste qui le lève. `visibilityState` couvre aussi la fenêtre entièrement
   * recouverte sur macOS (suivi d'occlusion de Chrome).
   *
   * ⚠️ AUCUN TRAVAIL PAR FRAME AJOUTÉ : un écouteur d'événement, une lecture de
   * `document.visibilityState` par message reçu.
   */
  const masque = (): boolean => document.visibilityState === 'hidden'
  /** Émet sur LA socket donnée (comme `repondre`/`secours`), ou sur la socket
   * courante quand l'événement de visibilité n'en désigne aucune. */
  const direVisibilite = (cible: WebSocket | null = socket): void => {
    if (!vivant || cible === null || cible.readyState !== WebSocket.OPEN) return
    const annonce: MessageVisibilite = { v: PONT_VERSION, type: 'visibilite', masque: masque() }
    try {
      cible.send(JSON.stringify(annonce))
    } catch { /* la socket meurt : le `close` qui suit dira le reste */ }
  }
  const surVisibilite = (): void => direVisibilite()
  document.addEventListener('visibilitychange', surVisibilite)
  let retirerClient: (() => void) | null = null
  let minuteur: number | null = null
  /**
   * ON RENONCE UNE FOIS, ET ON NE LE DIT QU'UNE FOIS.
   *
   * Les refus définitifs arrivent par DEUX chemins pour le même incident : nous
   * fermons la socket en nommant la cause, puis le `close` nous revient avec le
   * code que nous venons d'émettre (`ws` échoie le code reçu). Sans cette garde,
   * l'utilisateur verrait deux toasts pour un seul refus — et le second
   * effacerait le premier, qui était le plus précis.
   */
  /**
   * A-T-ON DÉJÀ ÉTÉ ACCEPTÉ PAR CE SERVEUR ? Il ne sert qu'à ne parler d'une
   * perte de connexion que la PREMIÈRE fois : un serveur absent fait échouer la
   * connexion à chaque essai, et un toast par échec noierait l'écran.
   */
  let etaitConnecte = false
  let renonce = false
  const renoncer = (message: string): void => {
    vivant = false
    // Un refus définitif rend l'écouteur inerte (`direVisibilite` sort sur
    // `!vivant`) ; on le retire quand même — un écouteur mort est une dette.
    document.removeEventListener('visibilitychange', surVisibilite)
    if (renonce) return
    renonce = true
    o.dire(message)
  }

  const fermerSocket = (code: number, raison: string): void => {
    const s = socket
    socket = null
    retirerClient?.()
    retirerClient = null
    if (s !== null && (s.readyState === WebSocket.OPEN || s.readyState === WebSocket.CONNECTING)) {
      try { s.close(code, raison) } catch { /* déjà fermée */ }
    }
  }

  const replanifier = (): void => {
    if (!vivant) return
    const delai = DELAIS_MS[Math.min(essais, DELAIS_MS.length - 1)]!
    essais++
    minuteur = window.setTimeout(connecter, delai)
  }

  function connecter(): void {
    if (!vivant) return
    minuteur = null
    const s = new WebSocket(`${url}/?jeton=${encodeURIComponent(o.jeton)}`)
    socket = s

    s.addEventListener('open', () => {
      /**
       * LE PREMIER MESSAGE PORTE LES SCHÉMAS, et c'est ce qui fait que le
       * serveur MCP n'a AUCUNE liste de commandes à lui : il apprend de
       * l'onglet ce que l'application sait faire, à chaque connexion. Une
       * commande ajoutée à l'API devient un outil MCP sans que personne
       * touche à `serveur/` (leçon n°79).
       */
      s.send(JSON.stringify({
        v: PONT_VERSION, type: 'onglet', version: api.version, schemas: api.schemas(),
      }))
    })

    s.addEventListener('message', (ev: MessageEvent<string>) => {
      /**
       * ⚠️ **RIEN NE S'EXÉCUTE APRÈS UN RENONCEMENT, ET CETTE LIGNE EST LA
       * SEULE QUI LE GARANTISSE.** `fermerSocket` retire le client — donc le
       * badge S'ÉTEINT — mais la socket ne meurt qu'au bout de la poignée de
       * fermeture : toute trame `appel` déjà en vol serait encore distribuée,
       * et `api.appeler` poserait l'encre pendant que l'indicateur dit qu'il
       * n'y a personne. Pire, `repondre` refuserait ensuite d'écrire sur une
       * socket fermée, donc le modèle n'apprendrait même pas que sa commande a
       * été jouée. C'est exactement l'état que la règle UX de Reda interdit.
       *
       * `vivant` est faux sur TOUS les renoncements — les trois refus lus ici,
       * les cinq codes définitifs du `close`, le `couper` du badge et
       * `fermer()` —, donc ce test unique les couvre tous.
       */
      if (!vivant) return
      /**
       * ⚠️ CE GARDE-CI COMPTE EN UTF-16, ET C'EST ASSUMÉ. En UTF-8, le nombre
       * d'octets est TOUJOURS ≥ le nombre d'unités UTF-16 : ce test ne refuse
       * donc jamais à tort. Il peut en revanche laisser passer un message dont
       * les octets dépassent le plafond — cas qui n'existe qu'avec un serveur
       * hostile, puisque le nôtre mesure ses octets AVANT d'envoyer. Compter
       * exactement recopierait une chaîne déjà entièrement en mémoire, donc
       * paierait le mal qu'on prétend éviter.
       */
      if (ev.data.length > PONT_MESSAGE_MAX) {
        renoncer('Message du serveur trop gros — pilotage interrompu')
        fermerSocket(PONT_FERMETURE.messageTropGros, 'message trop gros')
        return
      }
      let m: MessageServeur
      try { m = JSON.parse(ev.data) as MessageServeur } catch {
        renoncer('Le serveur du pilotage a envoyé un message illisible — protocole incompatible')
        fermerSocket(PONT_FERMETURE.protocole, 'message illisible')
        return
      }
      if (m.v !== PONT_VERSION) {
        renoncer(`Le serveur parle une autre version du protocole du pont (${m.v}) — mettez à jour l’un des deux`)
        fermerSocket(PONT_FERMETURE.protocole, 'version inconnue')
        return
      }
      if (m.type === 'accepte') {
        essais = 0
        /**
         * L'INDICATEUR ET LA SORTIE, D'UN SEUL GESTE (règle UX de Reda) :
         * le badge s'allume avec « agent connecté », et son bouton « Couper »
         * appelle notre `couper` — donc ferme vraiment la socket, au lieu de
         * vider une file qu'un agent branché remplirait aussitôt.
         *
         * ⚠️ `vivant = false` AVANT la fermeture : le geste de l'utilisateur
         * est DÉFINITIF. S'en remettre au seul code 4005 relu dans `close`
         * ferait dépendre la sortie de ce que le serveur renvoie dans sa trame
         * de fermeture — un détail de bibliothèque, alors que la décision, ici,
         * est prise chez nous. « Couper » qui ne coupe qu'une seconde serait
         * exactement l'état sans sortie que ce badge existe pour empêcher.
         */
        /**
         * ⚠️ **LE CLIENT PRÉCÉDENT EST RETIRÉ D'ABORD.** Notre serveur n'envoie
         * `accepte` qu'une fois, mais écraser `retirerClient` sans appeler
         * l'ancien laisserait DEUX entrées dans la table des clients pour une
         * seule socket : une seule serait retirée au `close`, et le badge
         * resterait allumé sur un pont qui n'existe plus. Un compteur dont on
         * perd la clé ne redescend jamais.
         */
        retirerClient?.()
        etaitConnecte = true
        retirerClient = api.clientConnecte({
          nom: 'agent (MCP)',
          couper: () => {
            vivant = false
            if (minuteur !== null) { window.clearTimeout(minuteur); minuteur = null }
            fermerSocket(PONT_FERMETURE.coupeParUtilisateur, 'coupé depuis l’application')
          },
        })
        // L'état initial, tout de suite : un onglet appairé depuis un terminal
        // est souvent DÉJÀ en arrière-plan quand le premier appel arrive.
        direVisibilite(s)
        o.dire('Agent connecté — le badge de pilotage indique « agent connecté »')
        return
      }
      if (m.type !== 'appel') return
      if (masque()) {
        // `commande` VIENT DU FIL : un `toString` hostile jetterait hors de tout
        // `try`, l'appel resterait sans réponse et le serveur attendrait son
        // budget entier — la panne mesurée plus bas. Un `typeof` et une borne.
        const nom = typeof m.commande === 'string' ? m.commande.slice(0, 120) : 'la commande demandée'
        repondre(s, m.id, {
          ok: false,
          erreur: {
            code: 'verrou',
            message:
              `onglet masqué — cet onglet Encre Infinie est en arrière-plan (ou sa fenêtre entièrement ` +
              `recouverte) : le navigateur gèle son rendu et ${nom} ne peut pas s’exécuter. ` +
              'Demande à l’utilisateur de remettre l’onglet au premier plan, puis réessaie — ' +
              'n’attends pas, ne relance pas en boucle',
          },
        })
        return
      }

      /**
       * LE SEUL TRAVAIL DU PONT — ET IL RÉPOND TOUJOURS.
       *
       * ⚠️ **`then(ok, ko)` NE ROUTE PAS VERS `ko` CE QUE `ok` JETTE**, et le
       * commentaire d'avant prétendait le contraire. `repondre` commence par un
       * `JSON.stringify` : sur une sortie cyclique, il jetait, le rejet partait
       * dans un `void` que personne n'attrapait, et l'appel restait SANS
       * RÉPONSE. Le serveur attendait alors les soixante secondes de son budget
       * puis accusait l'onglet d'être lent — mesuré au banc : 60 002 ms et un
       * `TypeError` non traité dans la page. T3 sera bâti sur « le pont répond
       * toujours » : la promesse doit être vraie avant qu'on s'y appuie.
       *
       * Deux filets, et ils ne se recouvrent pas : `repondre` est TOTAL (son
       * corps est sous `try`, et son secours n'utilise plus rien qui vienne de
       * la façade), et le `.catch` de queue rattrape ce que les DEUX
       * gestionnaires pourraient encore jeter — par exemple un `String(err)` sur
       * une erreur au `toString` hostile.
       */
      const idAppel = m.id
      void api.appeler(m.commande, m.entree)
        .then(
          (reponse) => repondre(s, idAppel, reponse),
          (err: unknown) => repondre(s, idAppel, {
            ok: false,
            erreur: { code: 'interne', message: String(err instanceof Error ? err.message : err) },
          }),
        )
        .catch((err: unknown) => secours(s, idAppel, err))
    })

    s.addEventListener('close', (ev: CloseEvent) => {
      if (socket === s) socket = null
      retirerClient?.()
      retirerClient = null
      /**
       * TROIS REFUS NE SE RÉESSAIENT PAS, ET ILS SE DISENT. Marteler un
       * serveur qui refuse notre jeton ne le fera pas changer d'avis, et un
       * onglet qui se tait pendant que l'utilisateur attend un dessin est
       * exactement l'état sans indicateur que ce projet refuse.
       */
      if (ev.code === PONT_FERMETURE.jetonInvalide) {
        vivant = false
        o.dire('Jeton refusé par le serveur — rouvrez le lien d’appairage')
        return
      }
      if (ev.code === PONT_FERMETURE.ongletDejaConnecte) {
        vivant = false
        o.dire('Un autre onglet pilote déjà ce document — fermez-le, ou coupez son pilotage')
        return
      }
      if (ev.code === PONT_FERMETURE.coupeParUtilisateur) {
        vivant = false
        return
      }
      /**
       * DEUX REFUS DE PLUS QUI NE SE RÉESSAIENT PAS — et c'est un correctif de
       * garde. Ces deux codes tombaient dans le `replanifier()` final : une
       * incompatibilité de protocole n'est pas transitoire, et l'onglet frappait
       * le serveur toutes les trente secondes POUR TOUJOURS, sans un mot. Un
       * état sans indicateur ni sortie, c'est-à-dire la même faute que 4006
       * confondu avec 4005, prise par l'autre bout.
       *
       * ⚠️ ET ILS SE DISENT MÊME QUAND C'EST LE SERVEUR QUI FERME. Le toast de
       * version au-dessus ne couvre que le cas où c'est NOUS qui lisons le
       * message fautif ; quand le refus vient d'en face, il n'y avait personne
       * pour parler. `renoncer` ne parle qu'une fois, donc les deux chemins
       * peuvent l'appeler sans doubler le toast.
       */
      if (ev.code === PONT_FERMETURE.protocole) {
        renoncer('Le pont parle un protocole incompatible avec le serveur — relancez l’application, ou le serveur d’agent')
        return
      }
      if (ev.code === PONT_FERMETURE.messageTropGros) {
        renoncer('Un message du pilotage dépassait le plafond de 16 Mio — pilotage interrompu ; demandez plus petit')
        return
      }
      /**
       * L'ARRÊT DU SERVEUR SE REPLANIFIE (ruling C1). C'est le cas ordinaire :
       * Claude Code relance son serveur MCP à chaque session, et le jeton
       * persistant n'a de sens que si l'onglet revient tout seul. On le dit
       * explicitement plutôt que de le laisser tomber dans le cas général —
       * c'est ce code-là qui a failli valoir un onglet définitivement muet.
       */
      if (ev.code === PONT_FERMETURE.serveurArrete) {
        etaitConnecte = false
        o.dire('Serveur d’agent arrêté — l’onglet se reconnectera tout seul')
        replanifier()
        return
      }
      /**
       * UN SERVEUR TUÉ NET SE DIT COMME UN SERVEUR ARRÊTÉ PROPREMENT. Un
       * `kill -9` ne laisse aucune trame de fermeture : le `close` arrive en
       * 1006 et tombait ici, muet, alors que le même événement vu par
       * l'utilisateur — son agent a disparu — se disait pour 4006. Deux
       * comportements pour un seul fait.
       *
       * ⚠️ ET UNE SEULE FOIS. `etaitConnecte` n'est vrai que si ce serveur nous
       * avait acceptés : les échecs de reconnexion qui suivent restent
       * silencieux, sinon un serveur absent produirait un toast toutes les
       * trente secondes pour toujours.
       */
      if (etaitConnecte) {
        etaitConnecte = false
        o.dire('Connexion à l’agent perdue — l’onglet se reconnectera tout seul')
      }
      replanifier()
    })

    // ⚠️ AUCUN `dire` ICI. Un serveur MCP arrêté fait échouer la connexion
    // toutes les quelques secondes ; un toast par échec noierait l'écran.
    // `close` suit toujours `error`, et c'est lui qui replanifie.
    s.addEventListener('error', () => {})
  }

  /**
   * LE DERNIER RECOURS — une enveloppe d'échec qui NE PEUT PAS échouer.
   *
   * Elle ne contient rien qui vienne de la façade : ni la sortie, ni le détail,
   * seulement un message construit ici. Et si même sa sérialisation échouait
   * (un `id` exotique, un `toString` hostile), la dernière tentative est une
   * chaîne LITTÉRALE où le seul trou est un nombre dont on a vérifié qu'il en
   * est un — rien ne peut plus jeter à ce point-là.
   */
  function secours(s: WebSocket, id: number, err: unknown): void {
    if (s.readyState !== WebSocket.OPEN) return
    let cause = 'cause illisible'
    try { cause = String(err instanceof Error ? err.message : err) } catch { /* un toString qui jette */ }
    try {
      s.send(JSON.stringify({
        v: PONT_VERSION, id,
        reponse: {
          ok: false,
          erreur: { code: 'interne', message: `réponse non sérialisable (${cause})` },
        },
      }))
      return
    } catch { /* même l'enveloppe minimale n'est pas partie : on descend d'un cran */ }
    const idSur = Number.isFinite(id) ? id : 0
    try {
      s.send(`{"v":${PONT_VERSION},"id":${idSur},"reponse":{"ok":false,"erreur":`
        + '{"code":"interne","message":"réponse non sérialisable"}}}')
    } catch { /* la socket est morte : le serveur a son propre budget pour le dire */ }
  }

  function repondre(s: WebSocket, id: number, reponse: MessageReponse['reponse']): void {
    if (s.readyState !== WebSocket.OPEN) return
    let message: string
    try {
      message = JSON.stringify({ v: PONT_VERSION, id, reponse })
    } catch (err) {
      // La sortie de la façade n'est pas sérialisable (structure cyclique,
      // `BigInt`, `toJSON` qui jette). On répond QUAND MÊME, en erreur typée.
      secours(s, id, err)
      return
    }
    /**
     * UNE RÉPONSE TROP GROSSE EST REFUSÉE **EN LE DISANT**, jamais tronquée.
     *
     * ⚠️ **CE CHEMIN-CI NE MORDRA PROBABLEMENT JAMAIS, ET C'EST À DIRE**
     * (ruling C5). Une sortie de la façade est déjà bornée en amont : un
     * `.encre` rendu en ligne à l'export s'arrête à 4 Mo (`docs/api.md` § 8),
     * et une capture à 2 048 px de large. Le seul message qui puisse
     * réellement dépasser 16 Mio est une **entrée** — `fichiers.importer`
     * d'un gros `.encre`, dans le sens serveur → onglet —, et il est refusé
     * dans `appeler` du serveur de pont, pas ici. Ce garde-ci reste comme
     * filet : une réponse coupée en silence ferait croire au modèle qu'il
     * tient un fichier.
     *
     * ⚠️ **LES BORNES AVANT LE COMPTAGE.** En UTF-8, un message pèse entre
     * `length` et `3 × length` octets (une paire de substitution vaut quatre
     * octets pour deux unités). Les deux comparaisons d'entiers tranchent donc
     * tout sauf une bande étroite, et `octets()` — qui recopie la chaîne —
     * n'est atteint que dans cette bande. Une réponse ordinaire ne paie rien.
     */
    const trop = message.length > PONT_MESSAGE_MAX
      || (message.length * 3 > PONT_MESSAGE_MAX && octets(message) > PONT_MESSAGE_MAX)
    if (trop) {
      s.send(JSON.stringify({
        v: PONT_VERSION, id,
        reponse: {
          ok: false,
          erreur: {
            code: 'budget',
            message: `réponse trop grosse pour le pont (${octets(message)} octets, plafond ${PONT_MESSAGE_MAX}) — demande une capture plus petite, ou exporte depuis l’application`,
          },
        },
      }))
      return
    }
    s.send(message)
  }

  connecter()

  return {
    connecte: () => socket !== null && socket.readyState === WebSocket.OPEN,
    fermer: () => {
      vivant = false
      if (minuteur !== null) { window.clearTimeout(minuteur); minuteur = null }
      document.removeEventListener('visibilitychange', surVisibilite)
      fermerSocket(PONT_FERMETURE.coupeParUtilisateur, 'onglet fermé')
    },
  }
}
