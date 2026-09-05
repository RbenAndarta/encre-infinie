// @ts-check
import { timingSafeEqual } from 'node:crypto'
import { WebSocketServer } from 'ws'

/** MIROIR de `src/pont/protocole.ts` — le banc vérifie que les deux
 * s'accordent, il ne le suppose pas. */
export const PONT_VERSION = 1
/**
 * LE PORT PAR DÉFAUT, DÉCLARÉ **UNE FOIS** DE CE CÔTÉ-CI (ruling C14). Il
 * était réécrit en dur dans `jeton.js` (deux fois), dans `mcp.js` et dans
 * `main.ts` : cinq copies d'un nombre que personne n'aurait pensé à changer
 * ensemble. `serveur/jeton.js` et `serveur/mcp.js` l'importent d'ici ;
 * `src/main.ts`, lui, ne le connaît plus du tout — il passe `port` seulement
 * s'il en a un, et c'est `installerPont` qui applique le défaut.
 */
export const PONT_PORT_DEFAUT = 7331
export const PONT_MESSAGE_MAX = 16 * 1024 * 1024
export const PONT_DELAI_MS = 60_000
export const PONT_FERMETURE = {
  jetonInvalide: 4001,
  ongletDejaConnecte: 4002,
  protocole: 4003,
  messageTropGros: 4004,
  coupeParUtilisateur: 4005,
  /** L'arrêt du serveur, distinct du geste de l'utilisateur (ruling C1) :
   * l'onglet le REPLANIFIE au lieu d'abandonner. */
  serveurArrete: 4006,
}

/**
 * LE MOTIF DE FERMETURE TIENT EN **123 OCTETS**, ET CE N'EST PAS NOTRE CHIFFRE.
 *
 * RFC 6455 § 5.5.1 : une trame de contrôle porte au plus 125 octets de charge
 * utile, dont 2 sont pris par le code de fermeture — il reste 123 octets pour
 * la raison. Au-delà, `ws` jette un `RangeError` **avant** d'émettre quoi que
 * ce soit : la socket resterait ouverte sans jamais avoir reçu de code, et
 * l'onglet se croirait connecté pendant que le serveur le compterait parti.
 * C'est exactement la panne muette que ce sous-projet s'interdit.
 */
export const RAISON_MAX_OCTETS = 123

/**
 * LE COUPERET DE L'ARRÊT — 500 ms, et c'est NOTRE chiffre, pas celui d'une
 * spécification : aucune norme ne dit combien de temps attendre une socket qui
 * ne répond plus. Il est donc écrit avec sa raison, et avec ce qu'il coûte des
 * deux côtés (leçon n°99).
 *
 * `serveur.close()` de `ws` attend la fin de **toutes** les connexions, et le
 * pont n'en ferme qu'une : celle de l'onglet maître. Une socket qui présente le
 * bon jeton puis se tait — un onglet figé avant d'avoir envoyé son message
 * `onglet`, ce qui arrive quand le rAF gèle en onglet occulté — n'est fermée
 * par personne, et `fermer()` ne rend JAMAIS la main. Mesuré : sans couperet,
 * toujours pendu au bout de 3 s.
 *
 * TROP COURT couperait une poignée de fermeture en cours ; sur boucle locale
 * elle coûte moins d'une milliseconde, 500 ms laissent donc trois ordres de
 * grandeur de marge. TROP LONG ferait attendre le processus qui s'arrête. Et
 * l'onglet maître, lui, a déjà reçu son 4006 par `lacherOnglet` avant que le
 * couperet ne puisse tomber : personne ne perd son code de fermeture.
 */
export const ARRET_COUPERET_MS = 500

/**
 * Borne une raison de fermeture à 123 octets **UTF-8**, en coupant sur une
 * frontière de POINT DE CODE.
 *
 * ⚠️ `slice` sur la chaîne compterait des unités UTF-16, et `Buffer.slice`
 * couperait au milieu d'un caractère multi-octet : les deux rendent un octet
 * orphelin que le décodage remplace par un U+FFFD — donc un message abîmé, et
 * un octet de plus que prévu une fois ré-encodé. `for…of` itère par points de
 * code, ce qui garde les paires de substitution entières.
 *
 * @param {string} raison
 * @returns {string}
 */
function raisonBornee(raison) {
  const texte = String(raison ?? '')
  if (Buffer.byteLength(texte) <= RAISON_MAX_OCTETS) return texte
  let octets = 0
  let sortie = ''
  for (const point of texte) {
    const n = Buffer.byteLength(point)
    if (octets + n > RAISON_MAX_OCTETS) break
    octets += n
    sortie += point
  }
  return sortie
}

/**
 * L'ORIGINE EST-ELLE LOCALE ?
 *
 * ⚠️ CE CONTRÔLE N'EST PAS REDONDANT AVEC LE JETON, et la raison est le
 * navigateur : n'importe quelle page web qu'ouvrirait l'utilisateur peut
 * tenter `new WebSocket('ws://localhost:7331')` — la politique d'origine ne
 * protège PAS les WebSockets. Le jeton la bloque (elle ne le connaît pas),
 * mais une seconde barrière qui ne dépend d'aucun secret vaut son coût : deux
 * comparaisons de chaîne.
 *
 * Une origine ABSENTE est acceptée : c'est le cas d'un client Node (le banc),
 * qui n'est pas un navigateur et n'est donc pas le danger visé.
 *
 * @param {string | undefined} origine
 */
function origineLocale(origine) {
  if (origine === undefined || origine === '') return true
  try {
    const u = new URL(origine)
    return (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]') &&
      (u.protocol === 'http:' || u.protocol === 'https:')
  } catch {
    return false
  }
}

/**
 * COMPARAISON À TEMPS CONSTANT. Un `===` sur un secret fuit sa longueur puis
 * ses octets par le temps de réponse. Le coût est nul ici et l'habitude est
 * la bonne.
 *
 * @param {string} a @param {string} b
 */
function memeJeton(a, b) {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

/**
 * LE SERVEUR DE PONT.
 *
 * Il ne connaît RIEN de MCP : il transporte des `{ commande, entree }` vers un
 * onglet et rend des `{ ok, … }`. C'est ce qui permet de le prouver sans
 * navigateur ET sans client MCP (Task 1), puis de le réutiliser tel quel.
 *
 * @param {{ port: number, jeton: string, journal?: (msg: string) => void, delaiMs?: number }} o
 */
export function demarrerPont({ port, jeton, journal = () => {}, delaiMs = PONT_DELAI_MS }) {
  /** L'onglet maître, ou `null`. UN SEUL, c'est l'invariant du fichier.
   * @type {import('ws').WebSocket | null} */
  let onglet = null
  /** @type {{ version: string, schemas: Record<string, unknown> } | null} */
  let infos = null
  /** @type {Map<number, { resoudre: (v: any) => void, minuteur: NodeJS.Timeout }>} */
  const enVol = new Map()
  let prochainId = 1
  /** @type {Array<(present: boolean) => void>} */
  const abonnes = []

  /**
   * LA PANNE D'ÉCOUTE, S'IL Y EN A UNE (ruling C3). `null` = tout va bien.
   * Le cas réel est deux serveurs MCP d'Encre Infinie lancés en même temps —
   * deux sessions de Claude Code ouvertes sur le même dépôt, ce qui n'a rien
   * d'exotique. Sans ce garde, le second processus mourait sur une exception
   * non attrapée : le client se déconnectait sans message lisible, c'est-à-dire
   * la panne même que ce sous-projet s'interdit.
   * @type {string | null}
   */
  let panne = null

  const serveur = new WebSocketServer({
    // ⚠️ `127.0.0.1` ET NON `0.0.0.0` : ce serveur pilote le canevas de
    // l'utilisateur, il n'a rien à faire sur le réseau local.
    host: '127.0.0.1',
    port,
    /**
     * ⚠️ **DÉLIBÉRÉMENT AU-DESSUS DE NOTRE PROPRE PLAFOND.** `maxPayload`
     * ferme la socket avec le code 1009 du protocole WebSocket, que l'onglet
     * ne saurait pas distinguer d'une coupure réseau. En le posant quatre fois
     * plus haut, c'est NOTRE contrôle — et donc notre code 4004, avec son
     * message chiffré — qui parle pour tout ce qui nous arrive entier ; ce
     * plafond-ci ne reste qu'un garde-fou de dernier recours contre une trame
     * absurde. Les poser égaux ferait taire le message utile.
     */
    maxPayload: PONT_MESSAGE_MAX * 4,
  })

  /**
   * ⚠️ **UN ABONNÉ QUI JETTE NE DOIT PAS EMPORTER LE PROCESSUS.** `prevenir`
   * est appelé depuis le handler `message` de `ws` : une exception y remonte
   * en `uncaughtException` et tue le serveur MCP — mesuré, le processus
   * mourait et les abonnés SUIVANTS n'étaient jamais notifiés. Aucun abonné
   * n'existe en T1 ; celui de la T2/T3 touchera le SDK, c'est-à-dire du code
   * dont on ne contrôle pas les exceptions. Un abonné qui échoue est un
   * abonné qui échoue, pas une panne de serveur.
   * @param {boolean} present
   */
  const prevenir = (present) => {
    for (const fn of abonnes) {
      try { fn(present) } catch (e) { journal(`abonné surOnglet en erreur : ${String(e)}`) }
    }
  }

  /**
   * @param {string} raison
   * @param {number} [code] le code de fermeture — 4005 par défaut (le geste de
   *   l'utilisateur), 4006 quand c'est le SERVEUR qui s'arrête (ruling C1).
   *   L'onglet lit ce code pour décider s'il réessaie ou s'il renonce.
   */
  const lacherOnglet = (raison, code = PONT_FERMETURE.coupeParUtilisateur) => {
    if (onglet === null) return
    const mort = onglet
    onglet = null
    infos = null
    try { mort.close(code, raison) } catch { /* déjà morte */ }
    // Les appels en vol ne recevront jamais leur réponse : on les REFUSE, on
    // ne les laisse pas expirer en silence soixante secondes plus tard.
    for (const [id, e] of enVol) {
      clearTimeout(e.minuteur)
      e.resoudre({ ok: false, erreur: { code: 'annule', message: `l’onglet s’est déconnecté (${raison})` } })
      enVol.delete(id)
    }
    prevenir(false)
  }

  /**
   * ⚠️ **ON SERT QUAND MÊME, EN MODE DÉGRADÉ.** Mourir ici serait le plus
   * simple et le plus mauvais : le client MCP verrait son serveur disparaître
   * sans savoir pourquoi. À la place, le pont vit, `enPanne()` dit ce qui ne
   * va pas, et `serveur/mcp.js` fait remonter cette phrase dans la description
   * de ses outils — c'est-à-dire à l'endroit exact où le modèle la lira.
   */
  serveur.on('error', (err) => {
    const code = /** @type {any} */ (err)?.code
    panne = code === 'EADDRINUSE'
      ? `le port ${port} est déjà pris — un autre serveur MCP d’Encre Infinie tourne probablement déjà. ` +
        'Ferme-le, ou lance celui-ci avec ENCRE_PONT_PORT sur un autre port.'
      : `le pont n’a pas pu écouter sur ${port} : ${String(err)}`
    journal(panne)
  })

  serveur.on('connection', (sock, requete) => {
    const url = new URL(requete.url ?? '/', `http://127.0.0.1:${port}`)
    if (!origineLocale(requete.headers.origin)) {
      journal(`refus : origine non locale (${requete.headers.origin})`)
      sock.close(PONT_FERMETURE.protocole, 'origine non locale — ce pont ne parle qu’à un onglet local')
      return
    }
    if (!memeJeton(url.searchParams.get('jeton') ?? '', jeton)) {
      journal('refus : jeton invalide')
      sock.close(PONT_FERMETURE.jetonInvalide,
        'jeton invalide — rouvre le lien d’appairage donné par le serveur')
      return
    }

    let accepte = false
    sock.on('message', (donnees) => {
      /**
       * NOTRE PLAFOND, ET C'EST LUI QUI PARLE. `maxPayload` est posé quatre
       * fois plus haut pour cette raison : un refus doit arriver avec le code
       * 4004 et son chiffre, pas avec le 1009 anonyme du protocole.
       *
       * ⚠️ `donnees` est un `Buffer` — donc `.length` compte des OCTETS.
       * Si `ws` était configuré pour livrer une chaîne, ce seraient des
       * caractères UTF-16, et le plafond mordrait trop tard sur du texte
       * accentué : prendre alors `Buffer.byteLength(donnees)`.
       */
      const taille = /** @type {Buffer} */ (donnees).length
      if (taille > PONT_MESSAGE_MAX) {
        sock.close(PONT_FERMETURE.messageTropGros, `message trop gros (${taille} octets)`)
        return
      }
      let m = null
      try { m = JSON.parse(String(donnees)) } catch {
        sock.close(PONT_FERMETURE.protocole, 'message illisible — du JSON est attendu')
        return
      }
      if (m?.v !== PONT_VERSION) {
        sock.close(PONT_FERMETURE.protocole, `version de protocole ${m?.v} inconnue (attendu ${PONT_VERSION})`)
        return
      }
      if (!accepte) {
        if (m.type !== 'onglet') {
          sock.close(PONT_FERMETURE.protocole, 'le premier message doit être « onglet »')
          return
        }
        if (onglet !== null) {
          sock.close(PONT_FERMETURE.ongletDejaConnecte,
            'un autre onglet pilote déjà ce document — ferme-le, ou coupe son pilotage par le badge')
          return
        }
        accepte = true
        onglet = sock
        infos = { version: String(m.version ?? ''), schemas: m.schemas ?? {} }
        sock.send(JSON.stringify({ v: PONT_VERSION, type: 'accepte' }))
        journal(`onglet connecté (façade v${infos.version}, ${Object.keys(infos.schemas).length} commandes)`)
        prevenir(true)
        return
      }
      const e = enVol.get(m.id)
      if (e === undefined) return // Une réponse en retard après un abandon : on l'ignore.
      clearTimeout(e.minuteur)
      enVol.delete(m.id)
      e.resoudre(m.reponse)
    })
    sock.on('error', (err) => { journal(`socket en erreur : ${String(err)}`) })
    sock.on('close', () => { if (sock === onglet) lacherOnglet('socket fermée') })
  })

  return {
    port,
    /** La raison pour laquelle ce pont n'écoute pas, ou `null`. */
    enPanne: () => panne,
    ongletPresent: () => onglet !== null,
    infosOnglet: () => infos,
    /** @param {(present: boolean) => void} fn */
    surOnglet: (fn) => { abonnes.push(fn) },
    /**
     * ⚠️ LA RAISON EST BORNÉE **ICI**, à la frontière où elle entre. C'est la
     * seule des trois entrées de `lacherOnglet` dont le texte vienne d'un
     * appelant : les deux autres passent des littéraux du fichier (« socket
     * fermée » 14 octets, « serveur arrêté » 16 octets — mesurés). Une raison
     * plus longue que 123 octets faisait jeter `ws`, le `catch` de
     * `lacherOnglet` avalait l'exception, et la socket fuyait SANS code de
     * fermeture. Si un jour un second appelant COMPOSE sa raison, la borne
     * devra descendre dans `lacherOnglet`, seul écrivain du `close` (n°115).
     * @param {string} raison
     */
    deconnecterOnglet: (raison) => lacherOnglet(raisonBornee(raison)),
    /**
     * UN APPEL. Rend TOUJOURS une enveloppe `{ ok }` — jamais une exception,
     * jamais une attente sans fin : l'appelant est un serveur MCP, et une
     * promesse qui ne se règle pas y gèlerait la session du modèle.
     *
     * @param {string} commande
     * @param {unknown} entree
     * @returns {Promise<{ ok: true, sortie: unknown } | { ok: false, erreur: { code: string, message: string, detail?: unknown } }>}
     */
    appeler: (commande, entree) =>
      new Promise((resoudre) => {
        if (panne !== null) {
          // La panne d'écoute passe AVANT l'absence d'onglet : « aucun onglet
          // connecté » serait un diagnostic juste et inutile quand la vraie
          // cause est un port occupé (ruling C3).
          resoudre({ ok: false, erreur: { code: 'verrou', message: panne } })
          return
        }
        if (onglet === null) {
          resoudre({
            ok: false,
            erreur: {
              code: 'verrou',
              message:
                'aucun onglet Encre Infinie n’est connecté — ouvre le lien d’appairage ' +
                '(http://localhost:5173/?pont=1&jeton=…) puis réessaie',
            },
          })
          return
        }
        /**
         * ⚠️ **ON SÉRIALISE AVANT D'ARMER QUOI QUE CE SOIT** — l'ordre inverse
         * était un défaut, pas un détail. `JSON.stringify` jette sur une
         * structure circulaire ou sur un `BigInt` ; l'exception traversait
         * l'exécuteur de la `Promise` et en faisait un REJET, contre la
         * promesse écrite trois lignes plus haut (« jamais une exception »).
         * Pire : le minuteur était déjà armé et l'entrée déjà dans `enVol`,
         * donc une entrée fuyait et un minuteur tournait soixante secondes
         * pour un appel qui n'était jamais parti. L'appelant est un serveur
         * MCP : un rejet non attrapé y gèle la session du modèle.
         *
         * `prochainId` n'est CONSOMMÉ que si l'appel part vraiment : un refus
         * ne doit pas laisser de trou dans la suite des identifiants.
         */
        const id = prochainId
        let message
        try {
          message = JSON.stringify({ v: PONT_VERSION, type: 'appel', id, commande, entree })
        } catch (e) {
          resoudre({
            ok: false,
            erreur: { code: 'entree-invalide', message: `entrée non sérialisable (${String(e)})` },
          })
          return
        }
        if (message.length > PONT_MESSAGE_MAX) {
          resoudre({
            ok: false,
            erreur: { code: 'entree-invalide', message: `entrée trop grosse pour le pont (${message.length} octets, plafond ${PONT_MESSAGE_MAX})` },
          })
          return
        }
        prochainId++
        const minuteur = setTimeout(() => {
          enVol.delete(id)
          resoudre({
            ok: false,
            erreur: { code: 'budget', message: `l’onglet n’a pas répondu en ${delaiMs / 1000} s (${commande})` },
          })
        }, delaiMs)
        enVol.set(id, { resoudre, minuteur })
        onglet.send(message)
      }),
    /** @returns {Promise<void>} */
    fermer: () =>
      new Promise((r) => {
        // 4006 ET NON 4005 : l'onglet doit REVENIR quand le serveur revient.
        lacherOnglet('serveur arrêté', PONT_FERMETURE.serveurArrete)
        let fini = false
        const finir = () => { if (!fini) { fini = true; r() } }
        /**
         * LE COUPERET. `serveur.close()` attend TOUTES les connexions, pas la
         * seule que `lacherOnglet` vient de fermer : une socket accréditée qui
         * n'a jamais envoyé son message `onglet` retenait l'arrêt pour
         * toujours. Passé `ARRET_COUPERET_MS`, on coupe ce qui reste — un
         * arrêt qui ne rend pas la main est pire qu'un arrêt un peu brusque.
         * `unref` pour ne pas tenir la boucle d'événements à nous seuls ; les
         * sockets encore ouvertes la tiennent, elles, donc le couperet tombe
         * bien quand il doit tomber.
         */
        const couperet = setTimeout(() => {
          for (const client of serveur.clients) client.terminate()
          finir()
        }, ARRET_COUPERET_MS)
        couperet.unref()
        serveur.close(() => { clearTimeout(couperet); finir() })
      }),
  }
}
