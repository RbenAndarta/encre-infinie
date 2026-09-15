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
 * LES CODES D'ERREUR, MIROIR DE `CODES_ERREUR` (`src/api/schema.ts`).
 *
 * ⚠️ C'est la MÊME frontière de paquet que les nombres du protocole, et donc
 * la même règle : `serveur/` ne compile pas le TypeScript de l'app, la copie
 * est assumée, et ce qui la tient d'accord n'est pas le compilateur mais le
 * banc — un cas lit les deux fichiers et compare les listes. Le pont n'invente
 * aucun code : il n'émet que `verrou`, `budget`, `annule`, `entree-invalide`
 * et `interne`, et il RABAT sur `interne` tout code qu'un onglet inventerait.
 */
export const CODES_ERREUR = [
  'entree-invalide',
  'inconnu',
  'verrou',
  'budget',
  'annule',
  'interne',
]

const CODES = new Set(CODES_ERREUR)

/**
 * LA FORME D'UN JETON VALIDE, ET C'EST L'ALPHABET QU'ON GÉNÈRE VRAIMENT :
 * `randomBytes(16).toString('hex')`, soit 32 caractères hexadécimaux minuscules
 * (128 bits).
 *
 * ⚠️ **ELLE VIT ICI, ET NON DANS `jeton.js`, PARCE QU'ELLE A DEUX LECTEURS.**
 * Le fichier de jeton la contrôlait déjà ; l'environnement (`ENCRE_JETON`) ne
 * la contrôlait PAS, et le pont non plus — trois portes vers le même secret,
 * une seule gardée. `serveur/pont.js` est le module de base (`jeton.js` importe
 * déjà `PONT_PORT_DEFAUT` d'ici) : la poser là évite un cycle d'imports et
 * évite surtout une seconde définition de « ce qu'est un secret valable ».
 */
/**
 * ⚠️ **BORNÉE PAR LE HAUT AUSSI**, et c'était la seule valeur de ce sous-projet
 * qui ne l'était pas : version 64 caractères, journal 80, raison 123 octets,
 * `repere` 40, message 16 Mio — et un jeton d'un million de caractères
 * hexadécimaux passait. Le coût mesuré côté masque est nul ; ce qui restait,
 * c'est un `encre_pont_lien` capable de rendre un mégaoctet sur `stdout`, et
 * une asymétrie de discipline. 128 laisse quatre fois la longueur du secret que
 * nous fabriquons (32 caractères pour 128 bits) : de quoi accepter un jeton
 * plus fort sans accepter n'importe quoi.
 */
export const FORME_JETON = /^[0-9a-f]{32,128}$/

/**
 * CE SECRET EN EST-IL UN ?
 *
 * ⚠️ **LE CAS QUI COMPTE EST LA CHAÎNE VIDE.** `memeJeton('', '')` rend
 * **true** — `Buffer.from('').length === 0`, et `timingSafeEqual` sur deux
 * tampons vides ne jette pas et rend vrai. Comme `origineLocale` accepte
 * aussi une origine ABSENTE, un pont démarré avec `ENCRE_JETON=""` accréditait
 * n'importe quel processus local, et n'importe quelle page servie depuis
 * `localhost` — y compris le 5173 de Reda — comme onglet maître de son
 * document. Un contrôle d'accès qui dit oui à tout le monde est pire que pas
 * de contrôle du tout : celui-là annonce une protection.
 *
 * @param {unknown} x
 */
export function jetonValide(x) {
  return typeof x === 'string' && FORME_JETON.test(x)
}

/**
 * LES BORNES D'UN NUMÉRO DE PORT ACCEPTABLE.
 *
 * 1024 parce qu'en dessous il faut être root, et ce serveur n'a rien à y
 * faire ; 65535 parce que c'est le dernier. `0` est refusé bien qu'il soit
 * légal pour `listen` : il veut dire « un port au hasard », et un pont dont
 * personne ne connaît le port n'appaire rien.
 */
export const PORT_MIN = 1024
export const PORT_MAX = 65535

/**
 * CE NOMBRE EST-IL UN PORT ?
 *
 * ⚠️ **UNE SEULE DÉFINITION, TROIS LECTEURS**, et c'est la leçon du jeton
 * reprise mot pour mot : `serveur/mcp.js` bornait déjà les ports venus de
 * l'ENVIRONNEMENT, mais celui lu dans `.encre-mcp.json` passait par un
 * `Number(brut.port) || PONT_PORT_DEFAUT` qui accepte `99999`, `1.5` et `-7`.
 * `demarrerPont` jetait alors un `RangeError` SYNCHRONE au sommet de
 * `mcp.js`, hors de tout `try` : une pile Node sans phrase — exactement ce que
 * le round précédent venait de supprimer pour l'environnement. Deux portes vers
 * le même réglage ne peuvent pas avoir deux règles.
 *
 * `Number.isInteger` refuse `1.5` ET `NaN` ET `Infinity` d'un coup.
 *
 * @param {unknown} x
 */
export function portValide(x) {
  return typeof x === 'number' && Number.isInteger(x) && x >= PORT_MIN && x <= PORT_MAX
}

/**
 * LA FORME D'UNE RÉPONSE D'ONGLET, contrôlée avant d'être rendue à l'appelant.
 *
 * ⚠️ Sans ce contrôle, `e.resoudre(m.reponse)` rendait la valeur du fil TELLE
 * QUELLE : un message `{ v: 1, id: 1 }` sans champ `reponse` résolvait la
 * promesse à `undefined`, contre la promesse écrite dans la doc de `appeler`
 * (« rend TOUJOURS une enveloppe `{ ok }` ») — et le `if (r.ok)` que T2 et T3
 * écriront jetait un `TypeError` loin de sa cause. Un onglet est du code qu'on
 * ne contrôle pas : sa réponse est une ENTRÉE, pas une donnée de confiance.
 *
 * @param {unknown} brute
 * @returns {{ ok: true, sortie: unknown } | { ok: false, erreur: { code: string, message: string, detail?: unknown } } | null}
 *   `null` si la forme n'est pas celle du protocole.
 */
function reponseValide(brute) {
  if (brute === null || typeof brute !== 'object' || Array.isArray(brute)) return null
  const r = /** @type {Record<string, unknown>} */ (brute)
  if (typeof r.ok !== 'boolean') return null
  if (r.ok === true) return { ok: true, sortie: r.sortie }
  const err = r.erreur
  if (err === null || typeof err !== 'object' || Array.isArray(err)) return null
  const e = /** @type {Record<string, unknown>} */ (err)
  if (typeof e.message !== 'string') return null
  // Un code hors vocabulaire est RABATTU, pas refusé : la réponse porte une
  // information utile, c'est son étiquette qui est fausse.
  const code = typeof e.code === 'string' && CODES.has(e.code) ? e.code : 'interne'
  return e.detail === undefined
    ? { ok: false, erreur: { code, message: e.message } }
    : { ok: false, erreur: { code, message: e.message, detail: e.detail } }
}

/**
 * LA LONGUEUR AU-DELÀ DE LAQUELLE UNE VALEUR DU FIL EST COUPÉE DANS LE JOURNAL.
 *
 * ⚠️ **80 CARACTÈRES SUFFISENT À DIAGNOSTIQUER, ET C'EST TOUT CE QU'ON VEUT.**
 * Le journal du pont part sur `stderr`, que Claude Code et Claude Desktop
 * CONSERVENT dans un fichier. Une valeur venue du fil y entrait telle quelle :
 * un identifiant de deux millions de chiffres — il passe `^[0-9]+$` et n'échoue
 * qu'au test d'entier sûr, donc il atteint bien la ligne de refus — écrivait
 * deux mégaoctets par message, sur un fichier que personne ne surveille et que
 * rien ne fait tourner. Un refus qui coûte plus cher que ce qu'il refuse n'est
 * pas un refus.
 */
export const JOURNAL_VALEUR_MAX = 80

/**
 * LA LONGUEUR MAXIMALE DE LA VERSION DE FAÇADE ANNONCÉE PAR UN ONGLET.
 *
 * ⚠️ **LOCALE AU PONT, ET DÉLIBÉRÉMENT** : ce n'est pas une valeur du protocole
 * que l'onglet devrait connaître — il n'a rien à ajuster —, c'est une borne
 * défensive du serveur sur une entrée qu'il ne contrôle pas. La poser dans
 * `src/pont/protocole.ts` en ferait une quatrième constante à tenir d'accord
 * entre deux fichiers, pour une valeur dont un seul côté se sert.
 *
 * 64 caractères : `VERSION_API` vaut `'1'`, et même une version sémantique
 * bavarde tient largement dessous. Ce qui est tronqué ici est du bruit, jamais
 * une version réelle — le contrat de `infosOnglet()` n'en souffre pas.
 */
export const VERSION_MAX_CARACTERES = 64

/**
 * UNE VALEUR VENUE DU FIL, PRÉPARÉE POUR LE JOURNAL.
 *
 * Elle garde son type visible (`JSON.stringify`, donc les guillemets d'une
 * chaîne et le `true` d'un booléen : c'est justement ce qu'on cherche à voir
 * quand un identifiant est refusé), et elle ANNONCE sa vraie taille quand elle
 * est coupée. Sans ce chiffre, un lecteur croirait à une valeur de 80
 * caractères et chercherait le défaut ailleurs.
 *
 * ⚠️ **EXPORTÉE**, et pour une raison précise : `serveur/mcp.js` et
 * `serveur/cache.js` journalisent eux aussi des valeurs qu'ils ne contrôlent
 * pas — le message d'une exception de conversion de schémas, la version lue
 * dans un fichier de cache. En recopier la logique là-bas ferait deux bornes
 * pour un seul besoin, et celle qui n'est pas relue devient celle qui déborde
 * (mesuré : 262 139 caractères sur `stderr` pour un seul `String(e)`).
 *
 * @param {unknown} v
 * @returns {string}
 */
export function pourLeJournal(v) {
  let t
  try { t = JSON.stringify(v) } catch { t = null }
  if (t === undefined || t === null) t = String(v)
  return t.length <= JOURNAL_VALEUR_MAX
    ? t
    : `${t.slice(0, JOURNAL_VALEUR_MAX)}… (${t.length} caractères)`
}

/**
 * L'IDENTIFIANT D'UNE RÉPONSE, NORMALISÉ **STRICTEMENT**.
 *
 * ⚠️ `Number(m.id)` ÉTAIT TROP LARGE, ET C'EST UN CORRECTIF. `Number(true)`
 * vaut 1 et `Number([1])` vaut 1 : un onglet — ou n'importe qui parlant sur une
 * socket accréditée — pouvait apparier sa réponse à l'appel n°1 en envoyant
 * `id: true`, c'est-à-dire répondre à la place de celui qui attendait. Le
 * chiffre n'était même pas dans le message. Mesuré : `{ id: true, reponse: { ok:
 * true, sortie: { usurpe: true } } }` résolvait l'appel n°1.
 *
 * ⚠️ **ET LA CHAÎNE RESTE ACCEPTÉE**, délibérément : un onglet qui renvoie
 * `"1"` est le cas honnête pour lequel la normalisation existe (sans elle,
 * l'appel attendait les soixante secondes du budget sans diagnostic — c'est
 * écrit et mesuré dans le banc T1). On distingue donc « une autre écriture du
 * même entier » de « une valeur d'un autre type que `Number` sait tordre ».
 * `0` est refusé aussi : `prochainId` part de 1, aucun appel ne le porte.
 *
 * @param {unknown} brut
 * @returns {number | null} `null` si ce n'est pas un identifiant d'appel.
 */
function idDeReponse(brut) {
  if (typeof brut === 'number') return Number.isSafeInteger(brut) && brut > 0 ? brut : null
  if (typeof brut !== 'string' || !/^[0-9]+$/.test(brut)) return null
  const n = Number(brut)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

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
  /**
   * ⚠️ **LA DÉFENSE EN PROFONDEUR, ET ELLE ÉCHOUE FERMÉE.** `b` est NOTRE
   * secret ; s'il n'en est pas un, aucune socket ne doit être accréditée —
   * surtout pas toutes. Sans cette ligne, `memeJeton('', '')` rend vrai et le
   * pont ouvre le document au premier venu. `demarrerPont` refuse déjà de
   * servir dans ce cas et le DIT par `enPanne()` ; ceci est la seconde
   * barrière, celle qui agit même si un appelant futur oubliait la première.
   */
  if (!jetonValide(b)) return false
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
  /**
   * L'ONGLET EST-IL MASQUÉ ? (gate IA, 06/09 : dix expirations de 60 s.)
   *
   * Quand l'onglet passe en arrière-plan — l'utilisateur revient à son
   * terminal —, le navigateur gèle sa boucle de rendu, et la file de la façade
   * (drainée à chaque frame) ne bouge plus : chaque appel attendait les
   * soixante secondes du budget, pendant que `encre_pont_etat` disait
   * « connecté ». L'onglet nous DIT désormais sa visibilité (message
   * `visibilite`, émis à l'appairage et à chaque `visibilitychange`), et un
   * appel reçu pendant qu'il est masqué est refusé TOUT DE SUITE, en nommant
   * le geste. L'onglet porte la même ceinture de son côté, au cas où ce
   * drapeau serait en retard d'un message.
   */
  let masque = false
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

  /**
   * ⚠️ **UN PONT SANS SECRET NE SERT PAS, ET IL LE DIT.** `memeJeton` échoue
   * fermé de son côté — aucune socket ne sera accréditée —, mais un refus muet
   * laisserait l'appelant devant un pont qui n'accepte personne sans savoir
   * pourquoi : exactement l'état sans indicateur que ce fichier s'interdit.
   * On emprunte donc le canal de la panne d'écoute, dont c'est le rôle, et que
   * `serveur/mcp.js` fait déjà remonter dans la description de ses outils.
   */
  if (!jetonValide(jeton)) {
    panne = 'le jeton donné à ce pont n’est pas un secret valable ' +
      '(32 à 128 caractères hexadécimaux minuscules) — aucune connexion ne sera accréditée'
    journal(panne)
  }

  /**
   * LE PONT A-T-IL ÉTÉ ARRÊTÉ ? Sans ce drapeau, un appel fait APRÈS `fermer()`
   * lisait `onglet === null` et conseillait d'ouvrir le lien d'appairage — un
   * geste qui ne peut rien donner puisque le serveur n'écoute plus. Écrit une
   * seule fois, par `fermer()`, et jamais remis à faux : ce pont-ci ne
   * redémarre pas, on en construit un neuf (même décision que `panne`).
   */
  let arrete = false

  /**
   * ⚠️ **UN PORT HORS BORNES NE DOIT PAS FAIRE JETER `listen`.** C'est la même
   * défense en profondeur que pour le jeton, et pour la même raison : ce
   * constructeur est SYNCHRONE et il est appelé au sommet de `serveur/mcp.js`,
   * hors de tout `try` — un `RangeError` y devient une pile Node sans phrase,
   * et le client MCP voit son serveur disparaître sans savoir pourquoi. Les
   * deux appelants bornent déjà le port en amont (`portDeLEnvironnement` et
   * `lireOuCreerJeton`) ; ceci est la barrière qui tient même si un appelant
   * futur oubliait la sienne. `noServer: true` construit un serveur qui
   * n'écoute pas et ne jette pas : `close()` et `clients` restent utilisables,
   * donc `fermer()` continue de rendre la main.
   */
  if (!portValide(port)) {
    panne = `le port ${JSON.stringify(port)} n’est pas un numéro de port ` +
      `(entier de ${PORT_MIN} à ${PORT_MAX}) — ce pont n’écoute nulle part`
    journal(panne)
  }

  const serveur = portValide(port) ? new WebSocketServer({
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
  }) : new WebSocketServer({ noServer: true })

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
   * **LE SEUL ÉCRIVAIN DU `close` DE CE FICHIER** (Critical n°1).
   *
   * ⚠️ Une raison au-dessus de 123 octets fait jeter `Sender#close` de `ws`,
   * SYNCHRONEMENT, depuis un listener `message` que `Receiver` n'entoure
   * d'aucun `try/catch` : l'exception remonte en `uncaughtException` et le
   * processus meurt. Mesuré sur `{ v: 'X'.repeat(200), type: 'onglet' }` — un
   * message ACCRÉDITÉ, donc la panne muette exacte que ce fichier s'interdit.
   *
   * La borne avait été posée au seul `deconnecterOnglet`, avec le commentaire
   * « si un jour un second appelant COMPOSE sa raison, la borne devra descendre
   * dans `lacherOnglet` » : ce second appelant EXISTAIT DÉJÀ, quinze lignes
   * plus bas, et il composait avec de la donnée du fil. Corriger un motif à un
   * seul endroit ne le corrige pas là où il se répète (leçon n°105) — d'où un
   * écrivain unique, et non huit sites bornés à la main.
   *
   * Le `catch` n'est pas une politesse : si `close` échouait quand même, la
   * socket resterait ouverte sans jamais recevoir de code. On la `terminate`,
   * parce qu'une socket coupée brutalement vaut mieux qu'une socket fantôme.
   *
   * @param {import('ws').WebSocket} sock
   * @param {number} code
   * @param {string} raison
   */
  const fermerSocket = (sock, code, raison) => {
    try {
      sock.close(code, raisonBornee(raison))
    } catch (e) {
      journal(`fermeture impossible (${code}) : ${String(e)} — socket coupée net`)
      try { sock.terminate() } catch { /* déjà morte */ }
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
    masque = false
    fermerSocket(mort, code, raison)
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
    /**
     * ⚠️ **LE LISTENER `error` SE POSE AVANT TOUT — avant les contrôles, avant
     * le moindre `return`.** Il vivait après les deux refus : une socket
     * refusée pour origine ou pour jeton était donc un `EventEmitter` SANS
     * listener `'error'`, et `ws` fait `websocket.emit('error', err)` sans
     * garde. Node relève un `'error'` non écouté en `uncaughtException`, et le
     * processus meurt. Mesuré : un client au MAUVAIS jeton qui écrit ensuite
     * une trame RSV1 tue le pont (`RangeError: Invalid WebSocket frame`).
     *
     * C'est la même panne muette que la raison de fermeture non bornée, mais
     * celle-ci **ne demande aucun secret** : elle se déclenche sur le chemin du
     * REFUS. Un contrôle d'accès qui tue le serveur qu'il protège est pire que
     * pas de contrôle du tout.
     *
     * Il est posé UNE fois, ici, et nulle part ailleurs.
     */
    sock.on('error', (err) => { journal(`socket en erreur : ${String(err)}`) })
    const url = new URL(requete.url ?? '/', `http://127.0.0.1:${port}`)
    if (!origineLocale(requete.headers.origin)) {
      journal(`refus : origine non locale (${pourLeJournal(requete.headers.origin)})`)
      fermerSocket(sock, PONT_FERMETURE.protocole, 'origine non locale — ce pont ne parle qu’à un onglet local')
      return
    }
    if (!memeJeton(url.searchParams.get('jeton') ?? '', jeton)) {
      journal('refus : jeton invalide')
      fermerSocket(sock, PONT_FERMETURE.jetonInvalide,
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
        fermerSocket(sock, PONT_FERMETURE.messageTropGros, `message trop gros (${taille} octets)`)
        return
      }
      let m = null
      try { m = JSON.parse(String(donnees)) } catch {
        fermerSocket(sock, PONT_FERMETURE.protocole, 'message illisible — du JSON est attendu')
        return
      }
      if (m?.v !== PONT_VERSION) {
        // ⚠️ `m.v` VIENT DU FIL et n'est borné par rien : c'est ce site qui
        // tuait le processus avant `fermerSocket` (Critical n°1).
        fermerSocket(sock, PONT_FERMETURE.protocole, `version de protocole ${m?.v} inconnue (attendu ${PONT_VERSION})`)
        return
      }
      if (!accepte) {
        if (m.type !== 'onglet') {
          fermerSocket(sock, PONT_FERMETURE.protocole, 'le premier message doit être « onglet »')
          return
        }
        if (onglet !== null) {
          fermerSocket(sock, PONT_FERMETURE.ongletDejaConnecte,
            'un autre onglet pilote déjà ce document — ferme-le, ou coupe son pilotage par le badge')
          return
        }
        accepte = true
        onglet = sock
        // `schemas` vient du fil : une CHAÎNE y passerait, et `Object.keys`
        // compterait ses caractères dans le journal. T3 en dérive tous ses
        // outils MCP — c'est l'entrée la moins négociable du fichier.
        const schemas = m.schemas !== null && typeof m.schemas === 'object' && !Array.isArray(m.schemas)
          ? m.schemas
          : {}
        /**
         * ⚠️ **LA VERSION EST BORNÉE À LA LECTURE, comme `schemas` est rabattu
         * sur `{}`.** Elle était stockée telle quelle, et `serveur/mcp.js` la
         * réécrit sur **`stdout`** à chaque `encre_pont_etat` (« Onglet
         * connecté — façade v… ») : une version de 16 Mio inondait donc le
         * transport JSON-RPC lui-même. Borner sa JOURNALISATION ne suffisait
         * pas — c'est la valeur STOCKÉE qui voyage, et elle voyage vers le
         * client. Une version réelle fait deux caractères.
         */
        infos = { version: String(m.version ?? '').slice(0, VERSION_MAX_CARACTERES), schemas }
        // Un onglet neuf est tenu pour visible tant qu'il n'a pas dit le contraire.
        masque = false
        sock.send(JSON.stringify({ v: PONT_VERSION, type: 'accepte' }))
        journal(`onglet connecté (façade v${pourLeJournal(infos.version)}, ${Object.keys(infos.schemas).length} commandes)`)
        prevenir(true)
        return
      }
      /**
       * ⚠️ L'`id` VIENT DU FIL : un onglet qui l'enverrait en CHAÎNE (`"1"`)
       * ne trouverait jamais son entrée dans une `Map` à clés numériques, sa
       * réponse serait ignorée en silence, et l'appel attendrait les soixante
       * secondes du budget sans le moindre diagnostic. On normalise — mais
       * STRICTEMENT : voir `idDeReponse`, qui refuse ce que `Number` savait
       * tordre en 1 (`true`, `[1]`).
       */
      /**
       * LA VISIBILITÉ DE L'ONGLET, AVANT LES RÉPONSES : ce message ne porte
       * pas d'`id`, et le traiter comme une réponse l'aurait fait journaliser
       * « identifiant non conforme » puis ignorer. `masque` vient du fil et
       * n'est lu qu'en booléen strict : toute autre valeur vaut « visible ».
       */
      if (m.type === 'visibilite') {
        const avant = masque
        masque = m.masque === true
        if (masque !== avant) {
          journal(masque
            ? 'onglet MASQUÉ (arrière-plan) — les appels sont refusés tout de suite jusqu’à son retour'
            : 'onglet de nouveau visible — les appels reprennent')
        }
        return
      }
      const idRecu = idDeReponse(m.id)
      if (idRecu === null) {
        // Ni ignorée en silence, ni fatale : c'est une réponse qui ne répond à
        // rien, et le journal est le seul endroit où ça se voit.
        journal(`réponse à identifiant non conforme (${pourLeJournal(m.id)}) — ignorée`)
        return
      }
      const e = enVol.get(idRecu)
      if (e === undefined) return // Une réponse en retard après un abandon : on l'ignore.
      clearTimeout(e.minuteur)
      enVol.delete(idRecu)
      const reponse = reponseValide(m.reponse)
      if (reponse === null) {
        journal(`réponse hors protocole pour l’appel ${idRecu} — refusée`)
        e.resoudre({
          ok: false,
          erreur: {
            code: 'interne',
            message: `l’onglet a répondu hors protocole à l’appel ${idRecu} ` +
              '(une enveloppe { ok: true, sortie } ou { ok: false, erreur } était attendue)',
          },
        })
        return
      }
      e.resoudre(reponse)
    })
    /**
     * LA TRACE DE FERMETURE PORTE LE CODE ET LA RAISON (journal du 06/09,
     * § 14 : un onglet s'était détaché « sans trace exploitable »). `raison`
     * vient du fil, en `Buffer` : bornée par `pourLeJournal` comme tout ce qui
     * s'y écrit.
     */
    sock.on('close', (code, raison) => {
      if (sock !== onglet) return
      const r = pourLeJournal(String(raison ?? ''))
      lacherOnglet(`socket fermée par l’onglet (code ${code}${r === '' ? '' : ` — ${r}`})`)
    })
  })

  return {
    port,
    /** La raison pour laquelle ce pont n'écoute pas, ou `null`. */
    enPanne: () => panne,
    ongletPresent: () => onglet !== null,
    infosOnglet: () => infos,
    /** L'onglet connecté est-il en arrière-plan (d'après ce qu'il a dit) ? */
    ongletMasque: () => onglet !== null && masque,
    /** @param {(present: boolean) => void} fn */
    surOnglet: (fn) => { abonnes.push(fn) },
    /**
     * La raison n'est plus bornée ICI : elle l'est chez `fermerSocket`, seul
     * écrivain du `close` (Critical n°1). La borner deux fois serait sans
     * effet et laisserait croire que les autres chemins ne le sont pas.
     *
     * ⚠️ **LE CODE EST EXPLICITE, ET LE DÉFAUT N'EST PAS INNOCENT.** 4005 dit
     * « l'utilisateur a coupé » : l'onglet le lit comme DÉFINITIF et ne se
     * reconnecte plus (ruling C1). Le jour où un `encre_pont_couper` sera câblé
     * côté serveur, laisser ce défaut ferait dire au toast une chose fausse et
     * renoncerait l'onglet pour de bon. Le paramètre coûte une ligne et ferme
     * la question avant qu'elle se pose — aujourd'hui seul le banc appelle.
     *
     * @param {string} raison
     * @param {number} [code] un code de `PONT_FERMETURE` ; 4005 par défaut.
     */
    deconnecterOnglet: (raison, code = PONT_FERMETURE.coupeParUtilisateur) => lacherOnglet(raison, code),
    /**
     * UN APPEL. Rend TOUJOURS une enveloppe `{ ok }` — jamais une exception,
     * jamais une attente sans fin : l'appelant est un serveur MCP, et une
     * promesse qui ne se règle pas y gèlerait la session du modèle.
     *
     * @param {string} commande
     * @param {unknown} entree
     * @returns {Promise<{ ok: true, sortie: unknown } | { ok: false, erreur: { code: string, message: string, detail?: unknown } }>}
     */
    /**
     * `options.delaiMs` — un budget PLUS COURT pour cet appel-ci, jamais plus
     * long que celui du pont : la lecture d'une invite doit rendre la main
     * avant que le client MCP ne coupe la liaison (`INVITE_LECTURE_DELAI_MS`).
     * @param {string} commande @param {unknown} entree @param {{ delaiMs?: number }} [options]
     */
    appeler: (commande, entree, options = {}) =>
      new Promise((resoudre) => {
        if (panne !== null) {
          // La panne d'écoute passe AVANT l'absence d'onglet : « aucun onglet
          // connecté » serait un diagnostic juste et inutile quand la vraie
          // cause est un port occupé (ruling C3).
          resoudre({ ok: false, erreur: { code: 'verrou', message: panne } })
          return
        }
        if (arrete) {
          resoudre({
            ok: false,
            erreur: { code: 'verrou', message: 'ce pont est arrêté — il ne pilote plus aucun onglet' },
          })
          return
        }
        if (onglet === null) {
          resoudre({
            ok: false,
            erreur: {
              code: 'verrou',
              message:
                /**
                 * ⚠️ **AUCUN NUMÉRO DE PORT ICI.** Ce message portait
                 * `http://localhost:5173/?pont=1&jeton=…` en dur, alors que
                 * `ENCRE_PORT_APP` existe précisément pour que le lien pointe
                 * ailleurs — c'était le seul endroit de ce sous-projet où un
                 * port d'application était écrit à la main. Le pont ne connaît
                 * pas `PORT_APP`, et lui faire descendre une option pour une
                 * phrase serait payer cher un couplage : on renvoie donc au
                 * SEUL endroit qui sait, `encre_pont_lien`.
                 */
                'aucun onglet Encre Infinie n’est connecté — ouvre le lien d’appairage ' +
                'donné par le serveur (outil encre_pont_lien) puis réessaie',
            },
          })
          return
        }
        /**
         * L'ONGLET MASQUÉ REFUSE TOUT DE SUITE — code `verrou`, comme
         * « aucun onglet » : c'est un état de l'onglet que l'appelant ne peut
         * pas lever lui-même, et le pont n'invente aucun code (cf.
         * `CODES_ERREUR`). Attendre soixante secondes ici n'apprendrait rien de
         * plus à personne.
         */
        if (masque) {
          resoudre({
            ok: false,
            erreur: {
              code: 'verrou',
              message:
                `onglet masqué — l’onglet Encre Infinie est connecté mais en arrière-plan (ou sa fenêtre ` +
                `entièrement recouverte) : le navigateur gèle son rendu et ${commande} ne peut pas s’exécuter. ` +
                'Demande à l’utilisateur de remettre l’onglet au premier plan, puis réessaie — ' +
                'n’attends pas, ne relance pas en boucle',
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
        /**
         * ⚠️ **EN OCTETS, ET C'EST UN CORRECTIF** (Important n°2). `.length`
         * comptait des unités UTF-16 : l'entrée était mesurée en octets sur un
         * `Buffer` et la sortie en caractères, alors que `protocole.ts` écrit
         * « plafond d'un message, dans les DEUX sens » et que le message
         * d'erreur affichait « octets » en montrant autre chose. Mesuré : neuf
         * millions de « é » passaient le test à 9 000 063 « octets » et
         * partaient sur le fil en trame de 18 000 078.
         *
         * ⚠️ **ET C'EST ICI QUE LE PLAFOND MORD, PAS EN FACE.** L'onglet applique
         * son plafond ENTRANT en unités UTF-16 (`src/pont/index.ts`, assumé et
         * justifié sur place : la chaîne est déjà entièrement en mémoire quand on
         * la mesure, et en UTF-8 les octets sont toujours ≥ les unités, donc il ne
         * refuse jamais à tort). Un message trop gros en octets mais pas en unités
         * passerait donc de l'autre côté — d'où la mesure exacte de CE côté-ci,
         * qui est le seul à envoyer. Le commentaire d'avant prêtait à l'onglet un
         * comptage en octets qu'il ne fait pas.
         */
        const octets = Buffer.byteLength(message)
        if (octets > PONT_MESSAGE_MAX) {
          resoudre({
            ok: false,
            erreur: { code: 'entree-invalide', message: `entrée trop grosse pour le pont (${octets} octets, plafond ${PONT_MESSAGE_MAX})` },
          })
          return
        }
        prochainId++
        const delaiDemande = Number(options?.delaiMs)
        const delai = Number.isFinite(delaiDemande) && delaiDemande > 0 ? Math.min(delaiDemande, delaiMs) : delaiMs
        const minuteur = setTimeout(() => {
          enVol.delete(id)
          resoudre({
            ok: false,
            erreur: { code: 'budget', message: `l’onglet n’a pas répondu en ${delai / 1000} s (${commande})` },
          })
        }, delai)
        enVol.set(id, { resoudre, minuteur })
        onglet.send(message)
      }),
    /** @returns {Promise<void>} */
    fermer: () =>
      new Promise((r) => {
        arrete = true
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
