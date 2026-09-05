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
import { demarrerPont, PONT_PORT_DEFAUT } from './pont.js'
import { commandeDeLOutil, outilsDepuisSchemas } from './outils.js'

/**
 * ⚠️ `fileURLToPath` ET NON `.pathname` (ruling C6) : le chemin de ce dépôt
 * contient des espaces, et un `%20` ferait échouer toute lecture de fichier.
 */
const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT_APP = Number(process.env.ENCRE_PORT_APP) || 5173

/** Le seul journal du fichier — sur `stderr`, TOUJOURS. */
const journal = (/** @type {string} */ msg) => process.stderr.write(`[encre-mcp] ${msg}\n`)

/**
 * LE SECRET. Par l'environnement quand on le lui donne — c'est ce que fait le
 * banc, et c'est aussi ce qui permet de lancer deux serveurs sur deux ports
 * sans se marcher dessus. Sinon, le fichier local, créé au besoin.
 */
const jetonDeLEnvironnement = process.env.ENCRE_JETON
const secret = jetonDeLEnvironnement !== undefined
  ? {
      jeton: jetonDeLEnvironnement,
      port: Number(process.env.ENCRE_PONT_PORT) || PONT_PORT_DEFAUT,
      chemin: '(variables d’environnement)',
      neuf: false,
    }
  : lireOuCreerJeton(RACINE, journal)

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
  journal(`lien d’appairage : ${lien.replace(/jeton=[^&]*/, 'jeton=…')} — appelle l’outil encre_pont_lien pour l’obtenir en entier`)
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
 * LE MASQUE DU JETON, ET IL S'APPLIQUE À **STDOUT** (violation V1 de la garde).
 *
 * ⚠️ `stdout` N'EST PAS MOINS PUBLIC QUE `stderr`, IL L'EST PLUS. Le ruling C7
 * était tenu sur le journal et défait ici : la description des outils rendue à
 * `tools/list` collait le lien ENTIER, jeton compris. Or ce texte-là part dans
 * le contexte du modèle ET dans le cache de définitions d'outils du client —
 * deux endroits qui survivent à la session et que personne ne relit. Le secret
 * y était recopié à chaque démarrage sans onglet.
 *
 * Le masque porte sur la VALEUR du jeton, pas sur le motif `jeton=…` : ainsi il
 * attrape aussi le jeton qui arriverait par un autre chemin — une sortie de
 * commande, un message de la façade — et pas seulement celui que ce fichier
 * compose. Un masque qui ne connaît qu'une forme laisse passer les autres.
 *
 * ⚠️ LE GARDE SUR LA CHAÎNE VIDE N'EST PAS DÉCORATIF : `replaceAll('', '…')`
 * insère entre chaque caractère. `ENCRE_JETON=""` est accepté par le chemin de
 * l'environnement, et ce seul cas suffirait à rendre toute sortie illisible.
 *
 * @param {string} t
 */
const masquer = (t) => (secret.jeton === '' ? String(t) : String(t).replaceAll(secret.jeton, '…'))

/**
 * ⚠️ **LE SEUL CHEMIN QUI NE MASQUE PAS**, et il n'a qu'un appelant :
 * `encre_pont_lien`. C'est la contrepartie du masque — il faut bien que le lien
 * entier sorte UNE fois, sur demande explicite, à un client qui parle déjà au
 * serveur. Tout le reste passe par `texte`/`echec`, où l'oubli est impossible.
 *
 * @param {string} t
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
  return { tools: [...OUTILS_PONT, ...outilsDepuisSchemas(/** @type {any} */ (infos.schemas))] }
})

serveur.setRequestHandler(CallToolRequestSchema, async (requete) => {
  const nom = requete.params.name
  const args = requete.params.arguments ?? {}

  // ⚠️ `texteNu` : c'est l'outil dont le travail EST de rendre le secret.
  if (nom === 'encre_pont_lien') return texteNu(lien)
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
const arreter = () => {
  pret = false
  void pont.fermer().then(() => process.exit(0))
}
process.on('SIGTERM', arreter)
process.on('SIGINT', arreter)
