import { installBadge } from './badge'
import { FileCommandes, estApiErreur, type EtatFile } from './file'
import { Chrono } from './perf'
import { erreur, type ApiErreur, type Commande, type Reponse } from './schema'
import { commandesMeta, VERSION_API, type FicheCommande } from './commandes/meta'
import { SESSION_DEFAUT, commandesSession, type Session } from './commandes/session'
import { commandesDessin } from './commandes/dessin'
import { commandesVision } from './commandes/vision'
import { commandesCamera } from './commandes/camera'
import { brouillonOuvert, commandesHistorique, type Brouillon } from './commandes/historique'
import { commandesObjets } from './commandes/objets'
import { commandesCalques } from './commandes/calques'
import { commandesStyle } from './commandes/style'
import { commandesDocument } from './commandes/document'
import { commandesFichiers } from './commandes/fichiers'
import { commandesPerf } from './commandes/perf'
import { valider } from './valider'
import { boiteDesTraits, resoudreCadre } from './cadre'
import { RegistreObjets } from './objets'
import { chargerKit, kitVide, type Kit } from './style'
import type { ApiHote } from './hote'

export interface EtatApi {
  version: string
  file: EtatFile
  badge: boolean
  lotOuvert: string | null
  cadre: unknown
  rythme: 'instant' | 'vivant'
  vitesse: number
  clients: number
}

export interface EncreApi {
  version: string
  appeler(nom: string, entree?: unknown): Promise<Reponse>
  schemas(): Record<string, FicheCommande>
  aide(nom: string): string | null
  etat(): EtatApi
  /**
   * ANNONCE UN CLIENT EXTERNE — un pont, et demain n'importe quel autre.
   *
   * ⚠️ C'EST UNE MÉTHODE ET NON UNE COMMANDE, pour la même raison que
   * `drainer` : ce n'est pas quelque chose qu'un modèle demande, c'est quelque
   * chose que l'APPLICATION câble. Une commande lui donnerait un schéma, un
   * raccourci de famille et une entrée dans `api.schemas` — c'est-à-dire un
   * outil MCP par lequel le modèle pourrait s'annoncer lui-même, ce qui ne
   * veut rien dire.
   *
   * Rend la fonction de retrait, IDEMPOTENTE : une socket peut se fermer deux
   * fois (`close` puis `error`), et un compteur qui descendrait deux fois
   * éteindrait le badge d'un autre client.
   */
  clientConnecte(o: { nom: string; couper: () => void }): () => void
  /** Appelé une fois par frame par `main.ts`, APRÈS le rendu. */
  drainer(nowMs: number): void
  /**
   * RACCOURCIS PAR FAMILLE (spec §7) — `encre.dessin.chemins({…})` au lieu de
   * `encre.appeler('dessin.chemins', {…})`. Ils sont DÉRIVÉS de la table des
   * commandes, jamais énumérés à la main : une commande de plus les obtient
   * gratuitement, et il n'existe pas de raccourci vers une commande morte
   * (leçon n°79). Ils appellent `appeler`, donc ils héritent de la validation,
   * de la file et de l'enveloppe `{ ok, … }` — ce ne sont pas une seconde
   * porte, juste une autre façon d'écrire la même.
   *
   * ⚠️ LA SIGNATURE D'INDEX EST LE PRIX DE CETTE DÉRIVATION, ET ON L'ASSUME.
   * `[famille: string]: unknown` fait qu'`encre.dessn.chemins` ne lève rien au
   * typecheck — mais les familles NAISSENT d'une boucle sur les noms de la
   * table, donc les énumérer dans le type serait la seconde énumération que la
   * dérivation existe pour supprimer (leçon n°79) : elle divergerait au premier
   * ajout, et c'est le TYPE qu'on croirait. Le consommateur qui veut un contrôle
   * de nom passe par `appeler`, qui refuse en NOMMANT la commande inconnue et
   * en listant les connues — un refus lisible vaut mieux qu'un type faux.
   */
  [famille: string]: unknown
}

/**
 * L'ASSEMBLAGE. Un seul point d'entrée pour `main.ts` — c'est ce qui rend la
 * contrainte de bundle vérifiable : `src/api/` n'est atteint que par ici.
 */
export function creerApi(hote: ApiHote): EncreApi {
  const session: Session = { ...SESSION_DEFAUT }
  const chrono = new Chrono()
  const file = new FileCommandes(
    () => hote.gesteEnCours(), (now) => chrono.frame(now), () => hote.jetonDocument())

  /**
   * LES FONTES SONT CHARGÉES AU PREMIER `dessin.texte`, ET PAS AU DÉMARRAGE :
   * personne ne doit payer 176 ko de fontes pour une façade dont il n'utilisera
   * jamais le texte — c'est la règle n°1 du projet (rien ne ralentit le premier
   * trait), et c'est déjà celle du bouton Texte.
   *
   * ⚠️ ATTENDRE EST LE CONTRAT, ET NON UNE PRÉCAUTION. `poserLeBloc` refuse
   * tant que les fontes ne sont pas là : sans cette attente, le PREMIER appel
   * d'une session rendrait « les polices ne sont pas encore chargées » et le
   * second passerait — un refus qui dépend de l'ordre d'arrivée est
   * indiscernable d'un bug (leçon n°64). Le verrou n'a qu'une direction et rien
   * à honorer en sortie : la promesse elle-même est mémoïsée par `texte.ts`.
   *
   * ⚠️ MAIS ELLE N'EST PLUS ATTENDUE ICI. `appeler` faisait un `await` AVANT la
   * mise en file, et ce `await` rendait la main : une commande soumise après
   * `dessin.texte` entrait en file AVANT lui, donc s'exécutait avant lui. La
   * file promet l'ordre de SOUMISSION ; ce point-ci le cassait, une fois par
   * session, au premier texte. `dessin.texte` reçoit donc cette fonction et
   * l'attend DANS son pas (`commandes/dessin.ts`), où rien ne le double.
   */
  let policesDemandees: Promise<void> | null = null
  const assurerPolices = (): Promise<void> => {
    policesDemandees ??= hote.preparerPolices()
    return policesDemandees
  }

  const table = new Map<string, Commande<never, unknown>>()
  const inscrire = (cs: Commande<never, unknown>[]): void => {
    for (const c of cs) table.set(c.nom, c)
  }

  /**
   * LA SEULE SOURCE de ce que la façade dit d'elle-même : la table des
   * commandes INSCRITES, chacune portant son schéma. La commande `api.schemas`
   * et la méthode `encre.schemas()` appellent cette fonction-ci ; la commande
   * `api.aide` et la méthode `encre.aide()` appellent `fiche`. Deux façons
   * d'écrire la même question ne peuvent donc plus recevoir deux réponses.
   *
   * La seule différence subsistante est celle du CONTRAT, et elle est voulue :
   * sur un nom inconnu, la commande jette `inconnu` (une erreur typée, ce que
   * le modèle doit lire) et la méthode rend `null` (ce qu'une lecture de
   * console attend). Même table, deux formes de « rien ».
   */
  const schemasDeLaTable = (): Record<string, FicheCommande> => {
    const out: Record<string, FicheCommande> = {}
    for (const [nom, c] of table) {
      out[nom] = { entree: c.entree, description: c.description, mutante: c.mutante, durable: c.durable }
    }
    return out
  }
  const fiche = (nom: string): FicheCommande | undefined => {
    const c = table.get(nom)
    return c === undefined
      ? undefined
      : { entree: c.entree, description: c.description, mutante: c.mutante, durable: c.durable }
  }

  const etat = (): EtatApi => ({
    version: VERSION_API,
    file: file.etat(),
    badge: badge.visible(),
    lotOuvert: hote.history.lotOuvert(),
    cadre: session.cadre,
    rythme: session.rythme,
    vitesse: session.vitesse,
    clients: session.clients,
  })

  /**
   * LES CLIENTS EXTERNES CONNECTÉS. `session.clients` en est le CARDINAL et
   * non une seconde vérité : un compteur entier tenu à la main aurait dérivé
   * au premier double retrait.
   *
   * ⚠️ DÉCLARÉS AU-DESSUS D'`installBadge`, dont le callback les capture —
   * leçon n°11 : le typecheck ne voit pas cette classe de piège, seul le
   * navigateur la dit.
   */
  const clients = new Map<number, { nom: string; couper: () => void }>()
  let prochainClient = 1

  const badge = installBadge(() => {
    /**
     * ⚠️ LES CLIENTS D'ABORD, ET C'EST L'ORDRE QUI COMPTE. Vider la file en
     * laissant un agent branché la laisserait se remplir à nouveau dans la
     * seconde : « Couper » offrirait une sortie qui ne sort de rien. On coupe
     * la SOURCE, puis ce qu'elle a déjà poussé — la même logique que
     * « la file d'abord, le brouillon ensuite » juste en dessous.
     */
    /**
     * ⚠️ L'INSTANTANÉ EST PRIS AVANT LA BOUCLE : chaque `couper()` retire son
     * propre client de la table (c'est tout l'objet de la fonction de retrait),
     * donc lire `clients` pendant l'itération lirait une table qui se vide.
     *
     * ⚠️ ET LE `nom` EST LU. Il ne l'était par personne — un champ que
     * `clientConnecte` exigeait et que rien ne consommait. Le toast le nomme
     * maintenant : « 1 agent(s) déconnecté(s) » ne disait pas LEQUEL, et le jour
     * où un second client existera, il ne le dira toujours pas.
     */
    const branches = [...clients.values()]
    const agents = branches.length
    const noms = branches.map((c) => c.nom).join(', ')
    for (const c of branches) c.couper()
    clients.clear()
    session.clients = 0
    /**
     * « COUPER » COUPE TOUT, et c'est la définition d'une sortie (règle UX de
     * Reda). Vider la file en laissant un brouillon ouvert et un lot pendant
     * laisserait l'utilisateur devant un calque « Brouillon IA » qu'aucun
     * bouton ne referme — un état sans sortie, exactement ce que ce badge
     * existe pour empêcher. L'ordre compte : la file d'abord (plus rien ne
     * pousse), le brouillon ensuite (il annule ce qui a été poussé).
     */
    const n = file.annulerTout()
    const annule = rejeterBrouillonOuvert()
    // Un lot NU n'est pas un brouillon : le dire « brouillon rejeté » nommait
    // un calque qui n'a jamais existé. Un mot par état, et le troisième est
    // l'absence des deux.
    const suite = annule === 'brouillon' ? ', brouillon rejeté'
      : annule === 'lot' ? ', lot annulé'
        : ''
    const tete = agents > 0 ? `${noms} déconnecté(s) — ` : ''
    /**
     * ET ON DIT COMMENT REVENIR. « Couper » est DÉFINITIF (ruling C1 : 4005 est
     * un geste de l'utilisateur, l'onglet ne se rebranche pas tout seul), et
     * rien à l'écran ne le disait : l'utilisateur cherchait un bouton qui
     * n'existe pas. Un état a un indicateur, une sortie, ET un chemin de retour.
     */
    const retour = agents > 0 ? ' — rechargez la page pour rebrancher un agent' : ''
    hote.toast(
      n > 0 || annule !== null || agents > 0
        ? `${tete}Pilotage coupé — ${n} commande(s) annulée(s)${suite}${retour}`
        : 'Pilotage coupé',
    )
    /**
     * ET IL LE FAUT : `annulerTout()` a bien notifié `onChange`, mais
     * `rejeterBrouillonOuvert()` change `lotOuvert` SANS passer par la file. Un
     * appel de clic ne coûte rien ; l'oublier coûterait un badge qui survit à
     * sa propre sortie.
     */
    rafraichirBadge()
  })
  /**
   * Annule le brouillon ou le lot ouvert, et NOMME lequel — c'est la moitié
   * « travail en cours » de la sortie que le bouton « Couper » promet : vider
   * la file ne suffit pas si un calque de brouillon reste.
   *
   * ⚠️ UN DISCRIMINANT, PAS UN BOOLÉEN, parce que les deux états ne se disent
   * pas pareil à l'utilisateur : un lot NU n'a pas de calque, et lui annoncer
   * « brouillon rejeté » nommerait quelque chose qu'il n'a jamais vu.
   *
   * Déclaration de fonction, donc hissée au-dessus de `installBadge` qui la
   * capture (leçon n°11 : le typecheck ne voit pas cette classe de piège).
   */
  function rejeterBrouillonOuvert(): 'brouillon' | 'lot' | null {
    // LA DÉDUCTION, PAS LE DRAPEAU. `courant` est un pense-bête qui peut avoir
    // survécu à ce qu'il décrit (un ⌘Z au clavier ferme le lot et retire le
    // calque sans passer par ici) : le lire nu faisait annoncer « brouillon
    // rejeté » pour un brouillon qui n'existait plus. C'était le seul endroit
    // du sous-projet à ne pas passer par `brouillonOuvert`.
    const avaitBrouillon = brouillonOuvert(hote, brouillon) !== null
    if (!avaitBrouillon && hote.history.lotOuvert() === null) return null
    const r = hote.history.fermerLot()
    brouillon.courant = null
    // UN SEUL `undo`, parce que le lot est UNE op — la même garantie que celle
    // qu'on vend à l'utilisateur, exercée ici sur nous-mêmes.
    if (r !== null && r.n > 0) hote.history.undo()
    hote.repeindre()
    return avaitBrouillon ? 'brouillon' : 'lot'
  }

  /**
   * LE SEUL ÉCRIVAIN DU BADGE, et il n'est appelé que sur TRANSITION :
   * `file.onChange` (soumission, commande drainée, `annulerTout`) et le clic
   * de « Couper ». Jamais par frame — voir la note de `drainer` plus bas.
   *
   * ⚠️ `nbEnAttente()` ET NON `etat()` : une commande drainée notifie une fois,
   * mais un lot de quarante chemins en notifie quarante à la suite. Lire le
   * compte par `etat()` y allouerait deux objets par notification pour un seul
   * entier.
   */
  function rafraichirBadge(): void {
    /**
     * ⚠️ LE LOT SEUL, ET NON « lot OU brouillon ». Un brouillon ouvert implique
     * TOUJOURS un lot ouvert — c'est l'invariant dont `commandes/historique.ts`
     * déduit sa validité. Lire aussi `brouillon.courant` aurait fait mentir le
     * badge dans le seul cas où les deux divergent : celui où le lot vient
     * d'être fermé par un ⌘Z au clavier, et où le pense-bête n'a pas encore été
     * relu. Un indicateur ne doit pas survivre à l'état qu'il décrit.
     */
    badge.maj(file.nbEnAttente(), hote.history.lotOuvert() !== null, session.clients)
  }
  file.onChange = rafraichirBadge

  /** LE KIT DE STYLE DU CANEVAS — presets nommés et prompt système,
   * rangés avec le document dans les métas `style` et `promptCanevas`
   * (`CLES_META_API`). Chargé paresseusement par `metas()`, comme le registre
   * d'objets et par le même jeton. */
  const kit = kitVide()
  /** LE REGISTRE DES OBJETS NOMMÉS — rangé avec le document, dans la méta
   * `objets` (`CLES_META_API`). Chargé paresseusement par `metas()`. */
  const registre = new RegistreObjets()
  /** Le brouillon ouvert. Un pense-bête : sa VALIDITÉ se déduit du document
   * (`commandes/historique.ts`), et ce fichier-ci ne le lit que pour le badge
   * et pour « Couper », deux endroits où un faux positif ne coûte qu'un mot. */
  const brouillon: { courant: Brouillon | null } = { courant: null }
  /**
   * LE CHARGEMENT PARESSEUX DES MÉTAS, GOUVERNÉ PAR LE JETON DU DOCUMENT.
   *
   * ⚠️ UN COMPTEUR, JAMAIS UN RAPPEL À CÂBLER. Brancher un `onDocumentChange`
   * aurait exigé que `main.ts` pense à l'appeler — au boot, à la bascule de
   * Galerie, au réimport d'un `.encre` —, c'est-à-dire trois endroits où
   * l'oubli est silencieux et rend un registre qui décrit le document
   * PRÉCÉDENT (leçon n°11 : le typecheck ne voit pas cette classe de piège).
   * Ici, la première commande qui lit les métas après une bascule les recharge,
   * et il n'y a rien à ne pas oublier.
   */
  /** Le dernier état de lot que le badge a vu — voir `drainer`. */
  let dernierLotVu: string | null = null
  let jetonCharge = -1
  const metas = (): { registre: RegistreObjets; kit: Kit } => {
    const j = hote.jetonDocument()
    if (j !== jetonCharge) {
      jetonCharge = j
      registre.charger(hote.lireMeta('objets'))
      chargerKit(kit, hote.lireMeta('style'), hote.lireMeta('promptCanevas'))
    }
    return { registre, kit }
  }
  const enregistrerObjets = (): void => hote.ecrireMeta('objets', registre.serialiser())
  /**
   * UN TRAIT POSÉ = UNE OP D'HISTORIQUE + UNE ÉCRITURE DISQUE, et c'est la
   * façade qui les décide, jamais l'hôte : lui seul sait si le trait fait
   * partie d'un lot. Rend l'`opId` du pas auquel l'op appartient — le sien hors
   * lot (⌘Z défait les traits un par un), celui du LOT sinon (⌘Z les défait
   * tous d'un coup).
   */
  const noterAjout = (id: number): number => {
    const opId = hote.history.push({ type: 'add', id })
    hote.marquerSale(id)
    return opId
  }
  /**
   * NOMMER D'UN COUP CE QUI VIENT D'ÊTRE POSÉ (`dessin.chemins { objet }`).
   *
   * ⚠️ MÊME RÈGLE QUE `objets.nommer`, ET PAR LE MÊME CHEMIN : un nom déjà pris
   * garde son groupe, donc deux appels sous le même nom font UN objet et non
   * deux.
   *
   * ⚠️ ET LE PLAFOND DE MEMBRES SE FRANCHIT D'ICI — ce commentaire disait le
   * contraire, sur une arithmétique périmée. 64 chemins de 64 sous-chemins font
   * 4 096 traits, soit DEUX FOIS `OBJET_MEMBRES_MAX` depuis que ce plafond est
   * passé de 4 096 à 2 048 (il est MESURÉ, voir sa note dans `schema.ts`). Un
   * seul `dessin.chemins { objet }` peut donc créer un objet que `objets.
   * modifier` et `objets.supprimer` refuseront ensuite de toucher d'un bloc.
   *
   * On ne refuse PAS ici, et c'est délibéré : la pose a réussi, l'encre est au
   * document, et rendre un refus après coup ne la retirerait pas. La sortie est
   * celle que la convention de nommage offre déjà — renommer un sous-ensemble
   * sous `nom/partie` avec `objets.nommer` —, et c'est exactement ce que le
   * refus de `commandes/objets.ts` indique quand il arrive.
   */
  const nommer = (ids: number[], nom: string): number | null => {
    /**
     * ⚠️ AUCUN TRAIT POSÉ ⇒ AUCUN OBJET. Un `d` qui ne rend pas un seul
     * sous-chemin (« M 100 100 » seul) laisse `ids` vide : grouper le vide
     * aurait poussé une op `group` qui ne décrit rien et inscrit dans la méta un
     * objet sans membre, que `objets.modifier` refuserait ensuite par « ne
     * contient plus aucun trait vivant » — un nom qui existe sans jamais avoir
     * rien désigné. `objets.nommer` refuse le même cas, en le disant ; ici,
     * l'appelant n'a rien demandé de plus que de poser des chemins, donc on se
     * tait et on ne rend pas d'`opId`.
     */
    if (ids.length === 0) return null
    const reg = metas().registre
    const existant = reg.parNom(nom)
    const gid = existant?.groupId ?? hote.nouveauGroupe()
    const opId = hote.grouperTraits(ids, gid)
    reg.nommer(nom, gid, existant?.tags ?? [])
    enregistrerObjets()
    return opId
  }

  inscrire(commandesMeta(hote.build, schemasDeLaTable, fiche))
  inscrire(commandesSession(session, etat, (c) => resoudreCadre(c, hote)))
  /**
   * LES DEUX COMPTEURS DU VIF, branchés sur la file — c'est elle que le banc
   * interroge, et une règle non comptée par l'instrument n'est qu'une intention
   * (leçon n°104). Déclarés AVANT les inscriptions, parce que `commandesDessin`
   * les capture.
   */
  const compteurs = { point: () => file.vifPoints++, trait: () => file.vifTraits++ }
  inscrire(commandesDessin(hote, session, () => metas().kit, noterAjout, nommer, compteurs, assurerPolices))
  inscrire(commandesHistorique(hote, brouillon))
  inscrire(commandesObjets(hote, session, () => metas().registre, enregistrerObjets))
  inscrire(commandesCalques(hote))
  /**
   * LA FABRIQUE D'ÉTIQUETTES, BRANCHÉE — un objet nommé devient un rectangle et
   * un nom SUR L'IMAGE que le modèle regarde, jamais dans le document.
   *
   * Les objets sans boîte mesurable dans ce cadre sont ÉCARTÉS (`flatMap` sur
   * une liste vide) plutôt qu'annotés à zéro : une étiquette posée au coin
   * haut-gauche pour un objet qui n'est pas là serait un chiffre faux dessiné
   * sur l'image, c'est-à-dire la pire forme du n°78.
   */
  inscrire(commandesVision(hote, session, (r) => {
    const objets = metas().registre.lister()
    // UN SEUL balayage du document pour tous les objets — la fabrique tourne
    // au pas 1 de la capture, sous le budget de frame.
    const parGroupe = hote.idsParGroupe(objets.map((o) => o.groupId))
    return objets.flatMap((o) => {
      const b = boiteDesTraits(hote, parGroupe.get(o.groupId) ?? [], r)
      return b === null ? [] : [{ nom: o.nom, ...b }]
    })
  }))
  inscrire(commandesCamera(hote, session))
  inscrire(commandesStyle(hote, () => metas().kit))
  inscrire(commandesDocument(hote, session, () => metas().registre, () => metas().kit))
  inscrire(commandesFichiers(hote))
  inscrire(commandesPerf())

  const api: EncreApi = {
    version: VERSION_API,
    async appeler(nom: string, entreeBrute?: unknown): Promise<Reponse> {
      const c = table.get(nom)
      if (c === undefined) {
        /**
         * LE SEUL REFUS IMMÉDIAT, et il l'est par nécessité : sans commande,
         * il n'y a rien à mettre en file. Aucun travail n'est fait pour le
         * produire — une lecture de `Map` et la liste des clés.
         */
        return { ok: false, erreur: erreur('inconnu', `commande inconnue : ${nom}`, { connues: [...table.keys()] }) }
      }
      try {
        /**
         * `perf.mesurer` NE PASSE PAS PAR LA FILE, et c'est délibéré : la file
         * est un FIFO, donc y mettre une mesure de fenêtre la ferait attendre
         * derrière le travail qu'elle est censée mesurer, puis mesurer le
         * silence qui suit. Ici elle OBSERVE pendant que le reste draine —
         * c'est ce qui en fait un instrument et pas un chronomètre de salle
         * d'attente.
         *
         * ⚠️ ELLE VALIDE ELLE-MÊME SON ENTRÉE, parce que la validation est
         * ailleurs un pas DRAINÉ : la sauter ici rendrait `dureeMs` libre, donc
         * un `setTimeout` d'une heure au bout d'une faute de frappe. Le schéma
         * est un objet à un champ — son coût est celui de deux comparaisons.
         *
         * ⚠️ ET ELLE N'ÉCRIT RIEN. Elle lit deux fois `file.etat()` et une
         * fenêtre du chrono ; aucun compteur qu'elle rend n'est alimenté par
         * elle, donc elle ne peut pas se mesurer elle-même.
         *
         * ⚠️ ELLE N'ALLUME PAS LE BADGE, ET C'EST VOULU — **une mesure n'est
         * pas un état**. La règle UX de Reda demande qu'un état ait un
         * indicateur et une sortie ; une LECTURE PURE n'en est pas un : elle ne
         * change rien, elle n'empêche rien, et il n'y a rien à couper. Quinze
         * secondes de `perf.mesurer` sont donc silencieuses, exactement comme
         * un `document.infos` l'est pendant sa milliseconde. Écrit dans
         * `docs/api.md` pour que l'appelant ne cherche pas un badge qui ne
         * viendra pas.
         */
        if (nom === 'perf.mesurer') {
          const v = valider(c.entree, entreeBrute ?? {})
          if (!v.ok) return { ok: false, erreur: v.erreur }
          const dureeMs = (v.valeur as { dureeMs: number }).dureeMs
          const avant = file.etat()
          const t0 = performance.now()
          await new Promise<void>((r) => setTimeout(r, dureeMs))
          const t1 = performance.now()
          const f = chrono.fenetre(t0, t1)
          const apres = file.etat()
          return {
            ok: true,
            sortie: {
              frames: f.frames,
              fps: +((f.frames * 1000) / Math.max(1, t1 - t0)).toFixed(1),
              frameMaxMs: f.frameMaxMs,
              framesSautees: apres.framesSautees - avant.framesSautees,
              commandesDrainees: apres.drainees - avant.drainees,
              dureeMs: +(t1 - t0).toFixed(1),
            },
          }
        }
        /**
         * L'ENTRÉE PART BRUTE. La validation est un pas DRAINÉ (`file.ts`,
         * règle 1) : elle a lieu sous la garde de geste et sous le budget, pas
         * dans la tâche de l'appelant. Un modèle ne peut donc pas choisir le
         * moment où le moteur paie la descente de son arbre d'entrée.
         */
        const sortie = await file.soumettre(c, entreeBrute ?? {})
        return { ok: true, sortie }
      } catch (err) {
        // RIEN DE BRUT NE TRAVERSE LA FAÇADE (spec §5) : une exception non
        // typée devient `interne`, avec son message, jamais une pile.
        const e: ApiErreur = estApiErreur(err)
          ? err
          : erreur('interne', String(err instanceof Error ? err.message : err))
        return { ok: false, erreur: e }
      }
    },
    schemas: schemasDeLaTable,
    aide: (nom: string) => fiche(nom)?.description ?? null,
    etat,
    clientConnecte(o: { nom: string; couper: () => void }): () => void {
      const id = prochainClient++
      clients.set(id, o)
      session.clients = clients.size
      rafraichirBadge()
      let retire = false
      return () => {
        // IDEMPOTENT : une socket se ferme parfois deux fois (`close` puis
        // `error`), et un second retrait ferait descendre le compte d'un
        // client qui, lui, est toujours là.
        if (retire) return
        retire = true
        clients.delete(id)
        session.clients = clients.size
        rafraichirBadge()
      }
    },
    /**
     * ⚠️ **AUCUN RAFRAÎCHISSEMENT DE BADGE ICI**, et c'est un correctif de
     * garde, pas une économie. `rafraichirBadge()` était appelé à chaque
     * frame : dès que la file n'était pas vide, `badge.maj` écrivait
     * `el.hidden = false`, construisait un tableau et un gabarit, joignait, et
     * réécrivait `txt.textContent` sous `aria-live` — 120 fois par seconde.
     *
     * Or « file non vide » et « geste en cours » COÏNCIDENT par construction :
     * la file ne se draine pas pendant un trait (règle 3 de `file.ts`), donc
     * elle ne peut se remplir durablement QUE pendant que la main dessine.
     * L'appel par frame écrivait donc dans le DOM exactement pendant les
     * frames qu'il fallait laisser tranquilles.
     *
     * `file.onChange` couvre déjà les trois transitions du compte — une
     * soumission, une commande drainée, `annulerTout()` — et il ne se déclenche
     * que quand le compte a bougé.
     *
     * ⚠️ T8 A AJOUTÉ UN RELEVÉ PAR FRAME, ET IL N'EST PAS UN SONDAGE AU SENS
     * QUE CE TEXTE INTERDIT. Ce qui est fait ici par frame est une lecture de
     * champ et une comparaison de références ; le DOM n'est atteint que sur
     * CHANGEMENT du lot. La raison est qu'un lot peut se fermer AILLEURS que
     * dans la façade — ⌘Z au clavier, bascule de document —, donc sans qu'aucun
     * `onChange` de file ne le dise. Le ticker reste gratuit au repos ET
     * pendant le geste, par construction et non par une sortie sèche.
     */
    drainer: (nowMs: number) => {
      file.drainer(nowMs)
      /**
       * LA SEULE TRANSITION QUE `file.onChange` NE VOIT PAS : le lot fermé
       * AILLEURS QUE PAR LA FAÇADE — un ⌘Z au clavier (`History.undo` ferme le
       * lot d'abord), une bascule de document (`History.clear`). Sans ce
       * relevé, le badge annonçait « lot ouvert » sur un lot qui n'existe plus,
       * jusqu'à la commande suivante, c'est-à-dire peut-être jamais : un état
       * sans sortie, alors que ce badge existe pour en être une.
       *
       * ⚠️ ET IL NE RÉINTRODUIT PAS L'ÉCRITURE DOM PAR FRAME que la garde de
       * T7 a retirée : ce qui est fait ici par frame est une lecture de champ
       * et une comparaison de références. `rafraichirBadge` — donc le DOM —
       * n'est atteint que sur CHANGEMENT du lot, ce qui arrive une poignée de
       * fois par session. Gratuit au repos et pendant le geste, par
       * construction.
       */
      const lot = hote.history.lotOuvert()
      if (lot !== dernierLotVu) {
        dernierLotVu = lot
        if (lot === null) brouillon.courant = null
        rafraichirBadge()
      }
    },
  }

  /**
   * LES RACCOURCIS PAR FAMILLE, dérivés de la table. `dessin.chemins` devient
   * `api.dessin.chemins`. Un nom à trois segments (`historique.lot.ouvrir`)
   * donne `api.historique.lot.ouvrir` — la boucle descend l'arbre au lieu de
   * supposer deux niveaux.
   *
   * ⚠️ ELLE RESTE LA DERNIÈRE CHOSE QUE `creerApi` FAIT. Une commande inscrite
   * après elle n'aurait pas de raccourci — un manque silencieux, exactement ce
   * que la dérivation existe pour empêcher.
   */
  for (const nom of table.keys()) {
    const parties = nom.split('.')
    let noeud = api as unknown as Record<string, unknown>
    for (let i = 0; i < parties.length - 1; i++) {
      const p = parties[i]!
      if (typeof noeud[p] !== 'object' || noeud[p] === null) noeud[p] = {}
      noeud = noeud[p] as Record<string, unknown>
    }
    noeud[parties[parties.length - 1]!] = (entree?: unknown) => api.appeler(nom, entree)
  }
  return api
}
