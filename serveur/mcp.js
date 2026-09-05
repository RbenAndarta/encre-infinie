// @ts-check
/**
 * LE SERVEUR MCP D'ENCRE INFINIE.
 *
 * ⚠️ **RIEN NE S'ÉCRIT SUR `stdout` À PART LE JSON-RPC.** Le transport stdio
 * EST `stdout` : un `console.log` égaré coupe la session du client, sans
 * message lisible. Tout journal passe par `journal()`, qui écrit sur `stderr`.
 * C'est la panne n°1 des serveurs MCP, et le banc l'assert.
 *
 * ⚠️ **AUCUNE LISTE DE COMMANDES ICI.** Les outils viennent des schémas que
 * l'onglet envoie en se connectant (`serveur/pont.js`), traduits par
 * `serveur/outils.js`. Les deux seuls outils écrits à la main décrivent le
 * PONT lui-même — pas l'application — et se nomment `encre_pont_*` pour que
 * cette frontière se lise dans la liste.
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { lienAppairage, lireOuCreerJeton } from './jeton.js'
import { demarrerPont, jetonValide, PONT_PORT_DEFAUT } from './pont.js'
import { commandeDeLOutil, outilsDepuisSchemas } from './outils.js'

/**
 * ⚠️ `fileURLToPath` ET NON `.pathname` (ruling C6) : le chemin de ce dépôt
 * contient des espaces, et un `%20` ferait échouer toute lecture de fichier.
 */
const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Le seul journal du fichier — sur `stderr`, TOUJOURS. */
const journal = (/** @type {string} */ msg) => process.stderr.write(`[encre-mcp] ${msg}\n`)

/**
 * **ON REFUSE DE DÉMARRER PLUTÔT QUE DE DÉMARRER MAL.**
 *
 * ⚠️ Un serveur qui vit à moitié est le pire des trois états : il ne rend pas
 * le service, et il occupe la place de celui qui l'aurait rendu. Le mode
 * dégradé de `pont.enPanne()` existe pour ce qui est SUBI (un port pris par
 * quelqu'un d'autre) ; une configuration fautive, elle, se corrige — et se
 * corrige d'autant plus vite qu'on la nomme et qu'on s'arrête.
 *
 * @param {string} pourquoi @returns {never}
 */
const refuserDeDemarrer = (pourquoi) => {
  journal(`démarrage refusé : ${pourquoi}`)
  process.exit(1)
}

/**
 * UN NUMÉRO DE PORT VENU DE L'ENVIRONNEMENT.
 *
 * ⚠️ **LES VARIABLES D'ENVIRONNEMENT SONT LA SEULE SURFACE NON VALIDÉE DE CE
 * FICHIER**, et `ENCRE_PONT_PORT=99999` faisait jeter `listen` À L'IMPORT : le
 * serveur MCP mourait avec une pile Node au lieu d'une phrase, et le client
 * voyait son serveur disparaître sans savoir pourquoi. L'application borne déjà
 * `pontPort` de la même façon côté onglet (T2) ; les deux bouts disent
 * maintenant la même chose. `0` est refusé aussi : il veut dire « un port au
 * hasard », et un pont dont personne ne connaît le port n'appaire rien.
 *
 * @param {string} nom @param {number} defaut
 */
const portDeLEnvironnement = (nom, defaut) => {
  const brut = process.env[nom]
  if (brut === undefined || brut === '') return defaut
  const n = Number(brut)
  if (!Number.isInteger(n) || n < 1024 || n > 65535) {
    refuserDeDemarrer(`${nom}=${brut} n’est pas un numéro de port (entier de 1024 à 65535)`)
  }
  return n
}

const PORT_APP = portDeLEnvironnement('ENCRE_PORT_APP', 5173)
/**
 * ⚠️ VALIDÉ **INCONDITIONNELLEMENT**, avant même de savoir d'où viendra le
 * jeton : `lireOuCreerJeton` relit `ENCRE_PONT_PORT` de son côté pour l'écrire
 * dans le fichier. Ne le contrôler que dans la branche « jeton par
 * l'environnement » laisserait passer un port absurde par l'autre chemin, et
 * la panne ressortirait au `listen`, c'est-à-dire loin de sa cause.
 */
const PORT_PONT = portDeLEnvironnement('ENCRE_PONT_PORT', PONT_PORT_DEFAUT)

/**
 * LE SECRET. Par l'environnement quand on le lui donne — c'est ce que fait le
 * banc, et c'est aussi ce qui permet de lancer deux serveurs sur deux ports
 * sans se marcher dessus. Sinon, le fichier local, créé au besoin.
 *
 * ⚠️ **LE JETON D'ENVIRONNEMENT SUBIT LA MÊME RÈGLE QUE CELUI DU FICHIER**, et
 * c'est un correctif : il était pris tel quel. `ENCRE_JETON=""` donnait un pont
 * où `memeJeton('', '')` rend vrai et où une origine absente est acceptée —
 * donc un document piloté par n'importe quel processus local, et par n'importe
 * quelle page servie depuis `localhost`, le 5173 de Reda compris. Deux portes
 * vers le même secret ne peuvent pas avoir deux règles.
 */
const jetonDeLEnvironnement = process.env.ENCRE_JETON
const secret = jetonDeLEnvironnement !== undefined
  ? {
      jeton: jetonValide(jetonDeLEnvironnement)
        ? jetonDeLEnvironnement
        : refuserDeDemarrer(
            'ENCRE_JETON n’est pas un secret valable (32 caractères hexadécimaux minuscules au moins). ' +
            'Retire la variable pour que le serveur en crée un, ou donne-lui la valeur du fichier .encre-mcp.json',
          ),
      port: PORT_PONT,
      chemin: '(variables d’environnement)',
      neuf: false,
    }
  : lireOuCreerJeton(RACINE, journal)

/**
 * LE MASQUE DU JETON, ET IL S'APPLIQUE À **STDOUT** (violation V1 de la garde).
 *
 * ⚠️ `stdout` N'EST PAS MOINS PUBLIC QUE `stderr`, IL L'EST PLUS. Le ruling C7
 * était tenu sur le journal et défait ici : la description des outils rendue à
 * `tools/list` collait le lien ENTIER, jeton compris. Or ce texte-là part dans
 * le contexte du modèle ET dans le cache de définitions d'outils du client —
 * deux endroits qui survivent à la session et que personne ne relit.
 *
 * Le masque porte sur la VALEUR du jeton, pas sur le motif `jeton=…` : ainsi il
 * attrape aussi le jeton qui arriverait par un autre chemin — une sortie de
 * commande, un message de la façade — et pas seulement celui que ce fichier
 * compose. Un masque qui ne connaît qu'une forme laisse passer les autres.
 *
 * ⚠️ **ET IL N'Y EN A PLUS QU'UN.** Le journal de démarrage employait sa propre
 * regexp `jeton=[^&]*` : juste tant que le lien garde cette forme-là, fausse le
 * jour où le secret sort par ailleurs. Deux mécaniques pour un seul besoin,
 * c'est une de trop — celle qui n'est pas relue devient celle qui fuit.
 *
 * ⚠️ **CE QUE CE CHOIX COÛTE, ÉCRIT PLUTÔT QUE SUBI** : une sortie de commande
 * qui contiendrait LITTÉRALEMENT le jeton — le texte d'un calque, par exemple —
 * verrait ces caractères remplacés par `…` sans que rien ne le dise. Avec
 * 32 caractères hexadécimaux tirés au hasard, la probabilité est nulle en
 * pratique ; et l'inverse — laisser passer un secret pour ne pas risquer
 * d'abîmer un texte — serait le mauvais côté du compromis.
 *
 * Le garde sur la chaîne vide reste, en ceinture : `replaceAll('', '…')`
 * insérerait entre chaque caractère. `jetonValide` interdit désormais ce cas en
 * amont, mais une fabrique qui ne peut pas casser vaut mieux qu'une fabrique
 * dont la sûreté dépend de son appelant.
 *
 * @param {string} t
 */
const masquer = (t) => (secret.jeton === '' ? String(t) : String(t).replaceAll(secret.jeton, '…'))

const pont = demarrerPont({ port: secret.port, jeton: secret.jeton, journal })
const lien = lienAppairage({ jeton: secret.jeton, port: secret.port, portApp: PORT_APP })

journal(`pont à l’écoute sur 127.0.0.1:${secret.port}`)
/**
 * ⚠️ **LE LIEN ENTIER N'EST ÉCRIT QU'À LA CRÉATION DU JETON** (ruling C7).
 * `journal` va sur `stderr`, que Claude Code et Claude Desktop CONSERVENT dans
 * leurs journaux de serveur MCP : y répéter le secret à chaque démarrage le
 * recopierait indéfiniment dans des fichiers que personne ne relit. À la
 * création il faut bien le donner une fois — c'est le seul moment où
 * l'utilisateur n'a aucun autre moyen de l'obtenir. Ensuite, l'outil
 * `encre_pont_lien` est le SEUL chemin vers le lien entier, et il ne répond
 * qu'à qui parle déjà au serveur.
 */
if (secret.neuf) {
  journal(`jeton créé dans ${secret.chemin}`)
  journal(`lien d’appairage : ${lien}`)
} else {
  journal(`lien d’appairage : ${masquer(lien)} — appelle l’outil encre_pont_lien pour l’obtenir en entier`)
}

/** Les deux outils du PONT — ils ne décrivent aucune commande de l'application. */
const OUTILS_PONT = [
  {
    name: 'encre_pont_lien',
    description:
      'Rend le lien à ouvrir dans le navigateur pour connecter un onglet Encre Infinie à ce serveur. ' +
      'À appeler quand aucun onglet n’est connecté.',
    inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, title: 'Lien d’appairage' },
  },
  {
    name: 'encre_pont_etat',
    description:
      'Dit si un onglet Encre Infinie est connecté, quelle version de façade il expose et combien de commandes il offre.',
    inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, title: 'État du pont' },
  },
]

/**
 * ⚠️ **LE SEUL CHEMIN QUI NE MASQUE PAS**, et il n'a qu'un appelant :
 * `encre_pont_lien`. C'est la contrepartie du masque — il faut bien que le lien
 * entier sorte UNE fois, sur demande explicite, à un client qui parle déjà au
 * serveur. Tout le reste passe par `texte`/`echec`, où l'oubli est impossible.
 */
const texteNu = (/** @type {string} */ t) => ({ content: [{ type: 'text', text: t }] })
const texte = (/** @type {string} */ t) => texteNu(masquer(t))
const echec = (/** @type {string} */ t) => ({ content: [{ type: 'text', text: masquer(t) }], isError: true })

const serveur = new Server(
  { name: 'encre-infinie', version: '1' },
  // ⚠️ `listChanged: true` — sans lui, le client n'écoute pas la notification,
  // et le SDK refuse même de l'émettre.
  { capabilities: { tools: { listChanged: true } } },
)

/**
 * LE TRANSPORT EST-IL EN SERVICE ? Une notification émise avant `connect` ou
 * pendant l'arrêt n'a personne à qui parler : le SDK jette, et ce jet
 * remonterait dans le handler `message` du pont. Ce drapeau est aussi le
 * DÉSABONNEMENT du pauvre — `pont.surOnglet` ne rend pas de fonction de
 * retrait, et lui en ajouter une pour un abonné qui vit aussi longtemps que le
 * processus serait une API que personne n'appelle.
 */
let pret = false

/**
 * LA NOTIFICATION `tools/list_changed`, SUR LA TRANSITION absence → présence
 * (ruling C2). Un client MCP liste les outils au démarrage de sa session,
 * c'est-à-dire AVANT que l'onglet existe : sans cette notification, il garde
 * pour toujours une liste de deux entrées, et les quarante-six autres
 * existeraient sans que personne ne le sache.
 *
 * Sur la DISPARITION, rien : la liste rétrécit, ce qui ne fait rien perdre au
 * modèle — et un envoi pendant l'arrêt courrait après un transport qui ferme.
 */
pont.surOnglet((present) => {
  if (!present || !pret) return
  try {
    void serveur.sendToolListChanged().catch((e) => {
      journal(`notification tools/list_changed non délivrée : ${String(e)}`)
    })
  } catch (e) {
    journal(`notification tools/list_changed impossible : ${String(e)}`)
  }
})

serveur.setRequestHandler(ListToolsRequestSchema, async () => {
  const infos = pont.infosOnglet()
  if (infos === null) {
    /**
     * ⚠️ **LA CAUSE VOYAGE AVEC LES OUTILS** (ruling C3). En mode dégradé —
     * un port déjà pris, donc un second serveur MCP lancé sur le même dépôt —
     * conseiller d'ouvrir le lien d'appairage serait un diagnostic juste et
     * inutile : aucun onglet ne pourra se connecter à un pont qui n'écoute
     * pas. `enPanne()` passe donc AVANT, et sa phrase arrive à l'endroit exact
     * où le modèle la lira.
     */
    const cause = pont.enPanne() ??
      `aucun onglet n’est connecté pour l’instant : ouvre ${lien} — ` +
      'appelle l’outil encre_pont_lien pour obtenir ce lien en entier'
    return {
      // `masquer` ET NON `lien` tel quel : cette description part dans le
      // contexte du modèle et dans le cache d'outils du client (violation V1).
      tools: OUTILS_PONT.map((o) => ({ ...o, description: masquer(`${o.description} (${cause})`) })),
    }
  }
  /**
   * ⚠️ **CE QUI VIENT DU FIL ET REPART SUR `stdout` N'EST BORNÉ QU'EN PARTIE**,
   * et c'est un choix, pas un oubli. `version` est coupée à 64 caractères par le
   * pont parce qu'elle voyage vers le client sans qu'aucun usage ne la
   * justifie ; les DESCRIPTIONS des schémas (ici) et le `erreur.message` d'un
   * onglet (plus bas) voyagent, eux, tels quels. Deux raisons : l'onglet est
   * ACCRÉDITÉ — il a présenté le secret, ce n'est plus une surface d'attaque
   * mais notre propre application —, et ces deux champs doivent rester libres
   * pour être utiles (une description tronquée ferait mal appeler l'outil, un
   * message tronqué empêcherait le modèle de se corriger). Même chose pour
   * `sortie`, qui porte les captures en base64 et se compte en mégaoctets par
   * construction. Si un jour une borne devient nécessaire, c'est ICI qu'elle va,
   * et la justification de `VERSION_MAX_CARACTERES` s'y applique mot pour mot.
   */
  return { tools: [...OUTILS_PONT, ...outilsDepuisSchemas(/** @type {any} */ (infos.schemas))] }
})

serveur.setRequestHandler(CallToolRequestSchema, async (requete) => {
  const nom = requete.params.name
  const args = requete.params.arguments ?? {}

  if (nom === 'encre_pont_lien') {
    /**
     * ⚠️ **EN MODE DÉGRADÉ, CE LIEN EST PIRE QU'INUTILE : IL EST TROMPEUR.**
     * Le port est pris par un AUTRE serveur MCP d'Encre Infinie, qui lit le
     * même `.encre-mcp.json` — donc le même jeton. Un onglet ouvert sur ce lien
     * s'appairerait à l'autre serveur, pendant que celui-ci continuerait de
     * dire « aucun onglet connecté ». Et c'est le piège exact : les trois
     * autres messages de ce fichier envoient le modèle appeler
     * `encre_pont_lien`. C'était la seule porte qui ne disait pas la panne.
     */
    const panneLien = pont.enPanne()
    if (panneLien !== null) {
      return echec(
        `[verrou] ${panneLien} — aucun lien n’est donné : sur ce port, l’onglet s’appairerait ` +
        'à l’autre serveur et ce serveur-ci resterait sans onglet.',
      )
    }
    // ⚠️ `texteNu` : c'est le seul outil dont le travail EST de rendre le secret.
    return texteNu(lien)
  }
  if (nom === 'encre_pont_etat') {
    const panne = pont.enPanne()
    if (panne !== null) return texte(`Le pont n’écoute pas : ${panne}`)
    const infos = pont.infosOnglet()
    /**
     * ⚠️ **LA SORTIE EST NOMMÉE, PAS SEULEMENT L'ÉTAT** (règle UX de Reda :
     * jamais d'état sans indicateur NI sortie). Ce texte passe par `texte`,
     * donc par `masquer` : le lien y arrive coupé à `jeton=…`. Sans la clause
     * ci-dessous, le lecteur voyait une adresse tronquée et aucun moyen
     * d'obtenir la bonne — un cul-de-sac fabriqué par notre propre masque. Ses
     * deux voisins (`tools/list` sans onglet, le refus d'un appel métier) la
     * portent déjà ; celui-ci était le seul à ne pas l'avoir.
     */
    return texte(infos === null
      ? `Aucun onglet connecté. Ouvre ce lien dans le navigateur : ${lien} — ` +
        'appelle l’outil encre_pont_lien pour l’obtenir en entier.'
      : `Onglet connecté — façade v${infos.version}, ${Object.keys(infos.schemas).length} commandes.`)
  }

  /**
   * ⚠️ **LA PANNE D'ÉCOUTE PASSE AVANT L'ABSENCE D'ONGLET** (violation V2 de la
   * garde, ruling C3). Ce handler testait `infosOnglet() === null` d'abord, et
   * rendait donc « ouvre ce lien » alors que le port du pont était pris par un
   * autre serveur : un conseil juste et inutile — aucun onglet ne se connectera
   * jamais à un pont qui n'écoute pas. La branche « panne d'abord » de
   * `pont.appeler` (`pont.js`) porte le bon ordre depuis T1, mais elle était
   * INATTEIGNABLE : on renvoyait avant d'appeler. `tools/list` disait déjà la
   * vraie cause ; le chemin métier, non. Deux réponses pour un seul fait.
   */
  const panne = pont.enPanne()
  if (panne !== null) return echec(`[verrou] ${panne}`)

  const infos = pont.infosOnglet()
  if (infos === null) {
    return echec(
      'Aucun onglet Encre Infinie n’est connecté. Ouvre le lien d’appairage dans le navigateur, ' +
      `puis réessaie : ${lien} (appelle l’outil encre_pont_lien pour l’obtenir en entier)`,
    )
  }
  const commande = commandeDeLOutil(nom, Object.keys(infos.schemas))
  if (commande === null) {
    return echec(`Outil inconnu : ${nom}. Appelle tools/list pour la liste à jour.`)
  }

  /**
   * ⚠️ **LE SITE D'APPEL RATTRAPE, MÊME SI LE PONT PROMET DE NE PAS JETER.**
   * `appeler` rend toujours une enveloppe — c'est écrit dans sa doc et le banc
   * le mesure — mais un jet SYNCHRONE avant la promesse (un `Buffer` absent,
   * un `send` sur une socket morte) traverserait ce handler et deviendrait une
   * erreur de transport JSON-RPC : le modèle lirait une panne du serveur là où
   * il y a un incident d'appel. Une requête MCP a toujours une réponse, et
   * cette réponse est en français.
   */
  let reponse
  try {
    reponse = await pont.appeler(commande, args)
  } catch (e) {
    journal(`le pont a jeté sur ${commande} : ${String(e)}`)
    return echec(`[interne] le pont n’a pas pu porter ${commande} : ${String(e)}`)
  }
  if (reponse.ok !== true) {
    /**
     * LE MESSAGE DE LA FAÇADE PASSE TEL QUEL, avec son code. C'est lui qui
     * nomme la clé fautive et les valeurs acceptées : le réécrire ici en
     * perdrait la moitié, et le modèle ne saurait plus se corriger seul.
     */
    return echec(`[${reponse.erreur.code}] ${reponse.erreur.message}`)
  }
  /**
   * ⚠️ **`?? null` N'EST PAS UNE POLITESSE** (violation V3 de la garde).
   * `JSON.stringify(undefined)` rend `undefined`, pas la chaîne `"undefined"` :
   * le contenu devenait `{ type: 'text' }` SANS champ `text`, et le SDK refuse
   * son propre résultat — un `-32602` suivi de deux kilo-octets de zod, là où le
   * modèle attendait une réponse. Aucune des 46 commandes ne rend `undefined`
   * aujourd'hui, mais `reponseValide` (`pont.js`) admet `{ ok: true }` sans
   * `sortie` PAR CONSTRUCTION : la forme est donc atteignable depuis le fil, et
   * un onglet est du code qu'on ne contrôle pas. `null` se lit ; l'absence, non.
   */
  return texte(JSON.stringify(reponse.sortie ?? null, null, 2))
})

await serveur.connect(new StdioServerTransport())
pret = true
journal('serveur MCP prêt (stdio)')

/**
 * L'ARRÊT. `pret` retombe AVANT `fermer()` : la fermeture lâche l'onglet, et
 * une socket accréditée qui enverrait son message `onglet` dans la même
 * milliseconde rallumerait une notification vers un transport qui s'en va.
 * L'onglet, lui, reçoit un 4006 — « le serveur revient » — et se replanifie.
 */
let enArret = false
const arreter = () => {
  // ⚠️ **UNE SEULE FOIS.** Deux SIGTERM — ou un SIGINT suivi d'un SIGTERM —
  // appelaient `fermer()` deux fois, donc deux couperets et deux `process.exit`
  // en course.
  if (enArret) return
  enArret = true
  pret = false
  /**
   * ⚠️ **LE `catch` N'EST PAS UNE POLITESSE.** Sans lui, un rejet de `fermer()`
   * sortait par un rejet non géré : code de sortie non nul là où ce chemin
   * annonce 0, et le `then` — donc le `process.exit(0)` — n'était jamais
   * atteint, laissant le processus pendu sur ses tuyaux stdio. On journalise
   * et on part quand même : un arrêt un peu brusque vaut mieux qu'un arrêt qui
   * ne vient pas.
   */
  void pont.fermer()
    .catch((e) => { journal(`fermeture du pont en erreur : ${String(e)}`) })
    .then(() => process.exit(0))
}
process.on('SIGTERM', arreter)
process.on('SIGINT', arreter)
