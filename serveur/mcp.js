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
import {
  CallToolRequestSchema,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { ecrireCache, lireCache } from './cache.js'
import {
  argumentsManquants, cibleDemandee, INVITE_LECTURE_DELAI_MS, listeInvites, planDInvite, reperesEnClair,
  resoudreNom,
} from './invites.js'
import { lienAppairage, lireOuCreerJeton } from './jeton.js'
import { demarrerPont, jetonValide, PONT_PORT_DEFAUT, pourLeJournal } from './pont.js'
import { commandeDeLOutil, nomOutil, outilsDepuisSchemas, versContenuMcp } from './outils.js'
import { gabaritsRessources, listeRessources, planDeLecture, URI_DOC } from './ressources.js'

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
            'ENCRE_JETON n’est pas un secret valable (32 à 128 caractères hexadécimaux minuscules). ' +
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

/**
 * **LE PORT DU PONT : L'ENVIRONNEMENT GAGNE SUR LE FICHIER QUAND ON LE POSE.**
 *
 * ⚠️ **C'EST LA SORTIE QUE TROIS TEXTES PRESCRIVENT DÉJÀ, ET ELLE NE SORTAIT DE
 * RIEN.** `lireOuCreerJeton` rend le port ÉCRIT DANS `.encre-mcp.json`, et ne
 * regarde `ENCRE_PONT_PORT` qu'à la CRÉATION du fichier. Or le mode dégradé —
 * deux sessions Claude Code sur le même dépôt, donc un fichier qui existe
 * forcément — conseille exactement cette variable (`serveur/pont.js`,
 * `docs/mcp.md`). L'utilisateur la posait, relançait, retombait sur le port du
 * fichier et relisait le même message : un état dont la sortie annoncée ne sort
 * de rien, c'est-à-dire la faute que ce sous-projet s'interdit partout ailleurs.
 *
 * ⚠️ **ET LE FICHIER N'EST PAS RÉÉCRIT.** Le port qui y dort reste celui de
 * l'appairage ordinaire : la variable sert à faire tourner CE serveur-ci
 * ailleurs, pas à déplacer l'installation. Un second serveur qui réécrirait le
 * fichier déplacerait le pont du premier sous ses pieds.
 *
 * ⚠️ **« POSÉE » SE LIT SUR L'ENVIRONNEMENT, PAS SUR LA VALEUR.** `PORT_PONT`
 * vaut déjà le défaut quand la variable est absente : comparer `PORT_PONT` au
 * défaut ferait qu'un `ENCRE_PONT_PORT=7331` explicite serait traité comme
 * absent, et le fichier reprendrait la main sur une demande claire. La
 * question est « l'utilisateur a-t-il dit quelque chose ? », pas « a-t-il dit
 * autre chose que le défaut ? » — c'est la même leçon que la ceinture des
 * invites : juger la demande, pas la valeur reçue.
 */
const PORT_PONT_POSE = process.env.ENCRE_PONT_PORT !== undefined && process.env.ENCRE_PONT_PORT !== ''
const portDuPont = PORT_PONT_POSE ? PORT_PONT : secret.port
if (PORT_PONT_POSE && portDuPont !== secret.port) {
  journal(
    `ENCRE_PONT_PORT=${portDuPont} l’emporte sur le port ${secret.port} de ${pourLeJournal(secret.chemin)} ` +
    '— le fichier n’est pas modifié',
  )
}

const pont = demarrerPont({ port: portDuPont, jeton: secret.jeton, journal })
const lien = lienAppairage({ jeton: secret.jeton, port: portDuPont, portApp: PORT_APP })

/**
 * LA CONSIGNE QUI ACCOMPAGNE LE LIEN, PARTOUT OÙ IL SE DONNE (gate IA, D.1.3).
 *
 * Reda a demandé « dessine-moi un carré » sans onglet ouvert : le modèle a lu
 * le refus, puis a PRIS L'INITIATIVE d'ouvrir un navigateur lui-même (Claude in
 * Chrome) sur le premier canevas venu, et y a dessiné le carré — dans un
 * document qui n'était pas celui de l'utilisateur. Un lien sans consigne se
 * lit comme une invitation à l'ouvrir. La consigne vit ICI, une fois, et
 * chaque refus, chaque description d'outil qui donne le lien la porte : l'écrire
 * à un endroit sur trois laisserait au modèle une porte pour bien faire à côté.
 */
const CONSIGNE_LIEN =
  'Donne ce lien à l’utilisateur et attends qu’il l’ouvre LUI-MÊME dans son navigateur — ' +
  'n’ouvre AUCUN navigateur ni onglet toi-même (ni Claude in Chrome, ni Playwright, ni `open`) : ' +
  'tu piloterais un autre document que le sien.'

journal(`pont à l’écoute sur 127.0.0.1:${portDuPont}`)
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
  journal(`jeton créé dans ${pourLeJournal(secret.chemin)}`)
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
      'À appeler quand aucun onglet n’est connecté. Donne le lien à l’utilisateur : c’est LUI qui l’ouvre, ' +
      'jamais toi (aucun navigateur, aucun onglet ouvert par l’agent).',
    inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, title: 'Lien d’appairage' },
  },
  {
    name: 'encre_pont_etat',
    description:
      'Dit si un onglet Encre Infinie est connecté, s’il est visible ou masqué (en arrière-plan, aucune commande ' +
      'ne peut alors s’exécuter), quelle version de façade il expose et combien de commandes il offre.',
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

/**
 * **LE GOULOT DU MASQUE POUR TOUT CE QUI N'EST PLUS UNE SIMPLE PHRASE.**
 *
 * ⚠️ `texte`/`echec` rendaient l'oubli impossible tant que toute sortie était
 * une chaîne. Depuis que `versContenuMcp` peut rendre DEUX parties — une image
 * et sa légende —, le masque était appliqué À LA MAIN au site d'appel de
 * `tools/call` : une troisième porte vers `stdout`, et les ressources et les
 * invites en ouvrent deux de plus. Un appelant qui oublierait le `.map`
 * rouvrirait la violation V1 sur les chemins les plus empruntés du serveur.
 * Il n'y a donc plus qu'une porte, et elle porte un nom.
 *
 * ⚠️ **LE TEST PORTE SUR LA PRÉSENCE D'UN `text`, PAS SUR UN `type`.** Les
 * enveloppes ne sont PAS les mêmes des deux côtés du protocole : un contenu
 * d'outil s'écrit `{ type: 'text', text }`, un contenu de ressource
 * `{ uri, mimeType, text }`. Un masque qui ne connaîtrait que la première forme
 * laisserait passer la seconde — et ce serait exactement la fuite d'origine,
 * déplacée d'un cran.
 *
 * Les octets d'une image (`data`, `blob`) ne sont jamais masqués : ce n'est pas
 * du texte libre mais du base64 produit par l'encodeur du navigateur, et un
 * `replaceAll` y ABÎMERAIT le PNG au premier faux positif.
 *
 * ⚠️ **LA CONTRAINTE EST `object`, ET C'EST LE TYPECHECK QUI L'A IMPOSÉ** :
 * `{ text?: unknown }` refusait un contenu `image`, qui n'a « aucune propriété
 * en commun » avec elle. La lecture se fait donc par un accès élargi, et le
 * `typeof` reste le seul juge — c'est lui qui décide, pas la forme déclarée.
 *
 * @template {object} T
 * @param {T[]} parties @returns {T[]}
 */
const contenuMasque = (parties) =>
  parties.map((p) => {
    const t = /** @type {{ text?: unknown }} */ (p).text
    return typeof t === 'string' ? { ...p, text: masquer(t) } : p
  })

/**
 * UNE ERREUR DE PROTOCOLE, MASQUÉE. Le SDK transporte le message d'un jet
 * jusqu'au client — donc jusqu'à `stdout` — et c'est la seule sortie de ce
 * fichier que `contenuMasque` ne voit pas passer.
 *
 * @param {string} t @returns {never}
 */
const refuser = (t) => { throw new Error(masquer(t)) }

/**
 * **L'APPEL PAR LE PONT, ÉCRIT UNE FOIS POUR SES TROIS APPELANTS.**
 *
 * `tools/call`, `resources/read` et la boucle de lecture des invites
 * enchaînaient la MÊME séquence — panne d'écoute, onglet absent, jet synchrone,
 * enveloppe d'échec — chacun avec sa copie des quatre messages. Trois copies,
 * c'est trois endroits où corriger un jour la même phrase et deux où l'oublier
 * (leçon n°66) ; et c'est surtout l'ordre « la panne AVANT l'absence d'onglet »
 * (ruling C3) répété trois fois, alors qu'il n'a été juste qu'après un correctif
 * de garde. Il n'est plus écrit qu'ici.
 *
 * ⚠️ **SEULE L'ENVELOPPE RESTE À L'APPELANT** : `echec()` pour un outil,
 * `refuser()` pour une ressource, une ligne de texte pour une invite. C'est la
 * même règle que `versContenuMcp` — un tri partagé, des enveloppes distinctes.
 *
 * ⚠️ **DEUX FORMULATIONS DU MÊME REFUS, ET C'EST VOULU.** `refus` s'adresse à
 * qui a DEMANDÉ la chose et n'aura rien d'autre ; `cause` s'adresse à qui reçoit
 * quand même son texte et veut savoir ce qui manque. Les fusionner ferait dire
 * « ouvre le lien puis réessaie » à un modèle qui tient déjà sa réponse.
 *
 * @param {string} commande @param {object} entree
 * @param {{ sujet: string, verbe: string }} quoi
 * @returns {Promise<{ ok: true, sortie: unknown } | { ok: false, refus: string, cause: string }>}
 */
const appelerParLePont = async (commande, entree, quoi, options = {}) => {
  const panne = pont.enPanne()
  if (panne !== null) {
    return { ok: false, refus: `[verrou] ${panne}`, cause: `le pont n’écoute pas (${panne})` }
  }
  if (!pont.ongletPresent()) {
    return {
      ok: false,
      refus:
        `${quoi.sujet} existe, mais aucun onglet Encre Infinie n’est connecté pour ${quoi.verbe}. ` +
        `Le lien d’appairage à ouvrir dans le navigateur : ${lien} ` +
        `(appelle l’outil encre_pont_lien pour l’obtenir en entier). ${CONSIGNE_LIEN} Puis réessaie.`,
      cause:
        'aucun onglet Encre Infinie n’est connecté — appelle l’outil encre_pont_lien, donne le lien ' +
        'qu’il rend à l’utilisateur (n’ouvre aucun navigateur toi-même), puis relance cette invite',
    }
  }
  /**
   * L'ONGLET MASQUÉ REFUSE TOUT DE SUITE, ICI AUSSI (gate IA, D.3.2 / D.4.1 /
   * D.4.2) : le pont le refuserait de la même façon, mais le dire avant
   * d'appeler évite un aller-retour, et surtout donne au refus la MÊME forme
   * que celui de l'onglet absent — un état que l'appelant ne peut pas lever
   * lui-même, avec le geste qui le lève.
   */
  if (pont.ongletMasque()) {
    const dit =
      'l’onglet Encre Infinie est connecté mais MASQUÉ (en arrière-plan, ou sa fenêtre entièrement ' +
      'recouverte) : le navigateur gèle son rendu et aucune commande ne peut s’exécuter. Demande à ' +
      'l’utilisateur de remettre l’onglet au premier plan, puis réessaie — n’attends pas, ne relance ' +
      'pas en boucle.'
    return { ok: false, refus: `[verrou] ${dit}`, cause: dit }
  }
  /**
   * ⚠️ **LE SITE D'APPEL RATTRAPE, MÊME SI LE PONT PROMET DE NE PAS JETER.**
   * `appeler` rend toujours une enveloppe — c'est écrit dans sa doc et le banc
   * le mesure — mais un jet SYNCHRONE avant la promesse (un `Buffer` absent,
   * un `send` sur une socket morte) traverserait le handler et deviendrait une
   * erreur de transport JSON-RPC : le modèle lirait une panne du serveur là où
   * il y a un incident d'appel. Une requête MCP a toujours une réponse, et
   * cette réponse est en français.
   */
  let reponse
  try {
    reponse = await pont.appeler(commande, entree, options)
  } catch (e) {
    journal(`le pont a jeté sur ${commande} : ${String(e)}`)
    const dit = `le pont n’a pas pu porter ${nomOutil(commande)} : ${String(e)}`
    return { ok: false, refus: `[interne] ${dit}`, cause: dit }
  }
  if (reponse.ok !== true) {
    /**
     * LE MESSAGE DE LA FAÇADE PASSE TEL QUEL, avec son code. C'est lui qui
     * nomme la clé fautive et les valeurs acceptées : le réécrire ici en
     * perdrait la moitié, et le modèle ne saurait plus se corriger seul.
     */
    const dit = `[${reponse.erreur.code}] ${reponse.erreur.message}`
    return { ok: false, refus: dit, cause: `${nomOutil(commande)} a refusé : ${dit}` }
  }
  /**
   * ⚠️ **`?? null` N'EST PAS UNE POLITESSE** (violation V3 de la garde).
   * `JSON.stringify(undefined)` rend `undefined`, pas la chaîne `"undefined"` :
   * le contenu devenait `{ type: 'text' }` SANS champ `text`, et le SDK refuse
   * son propre résultat. `reponseValide` (`pont.js`) admet `{ ok: true }` sans
   * `sortie` PAR CONSTRUCTION : la forme est atteignable depuis le fil, et un
   * onglet est du code qu'on ne contrôle pas. `null` se lit ; l'absence, non.
   */
  return { ok: true, sortie: reponse.sortie ?? null }
}

/**
 * OÙ VIT LE CACHE DES SCHÉMAS. Le dépôt par défaut, à côté du jeton ; ailleurs
 * si `ENCRE_CACHE_DIR` le dit.
 *
 * ⚠️ **CETTE VARIABLE EXISTE POUR LE BANC, ET C'EST UNE RAISON SUFFISANTE.** Le
 * banc lance ce serveur avec un jeton et un port à lui pour ne toucher à aucun
 * fichier du dépôt ; un cache écrit dans la racine ferait deux dégâts d'un coup.
 * Il rendrait le banc NON REJOUABLE — son cas « sans onglet, `tools/list` ne
 * rend QUE les deux outils du pont » est vrai sur un serveur froid et faux au
 * second passage —, et il écraserait le cache du serveur MCP réel de Reda, qui
 * lit la même racine. Un instrument qui modifie son sujet ne mesure plus rien.
 *
 * Aucune validation : un dossier absent ou en lecture seule fait rendre `null`
 * à la lecture et ne fait rien à l'écriture, ce qui est exactement le
 * comportement voulu — le cache est une commodité, jamais une source de vérité.
 */
const RACINE_CACHE = process.env.ENCRE_CACHE_DIR !== undefined && process.env.ENCRE_CACHE_DIR !== ''
  ? process.env.ENCRE_CACHE_DIR
  : RACINE

/**
 * ⚠️ **ON NE GARDE QUE CE QU'ON SAIT TRADUIRE.** `outilsDepuisSchemas` JETTE sur
 * une variante de schéma inconnue — c'est le cœur d'`outils.js`, et c'est voulu :
 * un schéma muet ferait remplir le modèle au hasard. Mais un jet sur des schémas
 * VIVANTS se répare en fermant l'onglet fautif, alors qu'un jet sur des schémas
 * CACHÉS survivrait au redémarrage : `tools/list` échouerait à froid, sans
 * onglet à fermer pour s'en sortir. Le cache doit donc refuser ce qu'il ne
 * pourra pas servir.
 *
 * Un jeu de schémas VIDE est refusé pour la même raison, à l'envers : il ne
 * rendrait aucun outil dérivé tout en faisant taire la phrase « aucun onglet ne
 * s'est encore connecté », qui, elle, dit quoi faire.
 *
 * ⚠️ **LA PHRASE DU JOURNAL DÉPEND DU CHEMIN**, et c'est un correctif : elle
 * annonçait « ils ne seront pas mis en cache » y compris au DÉMARRAGE, où rien
 * n'est mis en cache et où le fait à dire est l'inverse — un fichier existant
 * vient d'être écarté. Deux chemins, deux faits, deux phrases. Et `String(e)`
 * passe par `pourLeJournal` : le message d'une variante inconnue recopie le
 * schéma fautif, mesuré à 262 139 caractères sur `stderr`.
 *
 * @param {Record<string, any>} schemas @param {string} quoi
 */
const cacheUtilisable = (schemas, quoi) => {
  if (Object.keys(schemas).length === 0) {
    journal(`aucune commande annoncée — ${quoi}`)
    return false
  }
  try {
    outilsDepuisSchemas(/** @type {any} */ (schemas))
    return true
  } catch (e) {
    journal(`schémas non traduisibles — ${quoi} : ${pourLeJournal(String(e))}`)
    return false
  }
}

/**
 * CE QUE LE SERVEUR SAIT DE L'APPLICATION — l'onglet s'il est là, le cache
 * sinon. Une seule fonction pour les deux, parce que tous les appelants veulent
 * la même chose : « quelles commandes existe-t-il ? »
 *
 * ⚠️ **LE CACHE SURVIT AU DÉPART DE L'ONGLET, ET C'EST SA RAISON D'ÊTRE.** Ce
 * qui ne survit pas, c'est le droit d'APPELER : il se relit à chaque appel par
 * `pont.ongletPresent()`, et n'est jamais recopié ici.
 */
let cache = (() => {
  const lu = lireCache(RACINE_CACHE, journal)
  if (lu === null) return null
  if (!cacheUtilisable(lu.schemas, 'le cache sur disque est ignoré')) return null
  journal(`cache de schémas relu : façade v${pourLeJournal(lu.version)}, ${Object.keys(lu.schemas).length} commandes`)
  return lu
})()
/**
 * LES SCHÉMAS EXACTS QUE `cacheUtilisable` A REFUSÉS AU HANDSHAKE, ou `null`.
 *
 * ⚠️ **C'EST UN ÉTAT TRANSITOIRE, ET IL N'A QU'UN ÉCRIVAIN** : l'abonné
 * `pont.surOnglet`, qui le pose sur un refus et le RETIRE sur une acceptation.
 * Les deux branches sont écrites l'une sous l'autre pour qu'aucune ne s'oublie
 * (leçon n°49) : un drapeau resté levé après l'arrivée d'un onglet sain ferait
 * servir le cache pour toujours, c'est-à-dire l'inverse exact du correctif.
 *
 * Le départ de l'onglet n'a rien à démonter : `infosOnglet()` rend alors `null`
 * et la comparaison d'identité ci-dessous ne peut plus être vraie. Ce qui est
 * mémorisé est un OBJET, pas un booléen, et c'est ce qui rend le drapeau sûr :
 * `infos` est fabriqué UNE fois par accréditation (`serveur/pont.js`), donc un
 * onglet neuf porte forcément un autre objet — même avec les mêmes schémas.
 */
let schemasRefuses = /** @type {Record<string, unknown> | null} */ (null)

/**
 * ⚠️ **UN ONGLET INTRADUISIBLE NE DOIT PAS EMPORTER LA LISTE ENTIÈRE.**
 * Cette fonction préférait l'onglet SANS CONDITION, alors que `cacheUtilisable`
 * venait de refuser ses schémas au handshake : `tools/list` appelait ensuite
 * `outilsDepuisSchemas` sur des schémas connus comme intraduisibles, le
 * handler jetait, et le client recevait un `-32603` À LA PLACE DE TOUTE LISTE.
 *
 * Or c'est le scénario POUR LEQUEL le cache existe — une application plus
 * récente que `serveur/outils.js` —, et on y perdait tout au lieu de perdre le
 * neuf. Le cache est plus vieux, il est incomplet, il ne donne toujours pas le
 * droit d'appeler ; mais quarante-huit outils dont un manque valent mieux
 * qu'une erreur de protocole. Sans cache, on laisse jeter : la phrase du
 * convertisseur NOMME la variante à ajouter, et un jet bruyant vaut mieux
 * qu'un silence.
 */
const connuesDeLApp = () => {
  const infos = pont.infosOnglet()
  if (infos === null) return cache
  if (cache !== null && schemasRefuses !== null && infos.schemas === schemasRefuses) return cache
  return infos
}

const serveur = new Server(
  { name: 'encre-infinie', version: '1' },
  /**
   * ⚠️ `listChanged: true` — sans lui, le client n'écoute pas la notification,
   * et le SDK refuse même de l'émettre.
   *
   * ⚠️ **`resources` ET `prompts` DOIVENT ÊTRE DÉCLARÉES, MÊME VIDES.** Le SDK
   * répond « method not found » à toute requête d'une capacité non annoncée :
   * les gestionnaires existeraient sans que personne puisse les atteindre.
   * Aucun `listChanged` pour ces deux-là : la liste des ressources et celle des
   * invites sont FIXES — elles ne dépendent ni de l'onglet ni du cache —, et
   * annoncer une notification qu'on n'émettra jamais serait une promesse vide.
   */
  { capabilities: { tools: { listChanged: true }, resources: {}, prompts: {} } },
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
 * Sur la DISPARITION, rien — et depuis le cache, il n'y a même plus rien à
 * dire : la liste ne rétrécit pas, seul le droit d'appeler s'en va, et il se
 * dit à l'appel. Un envoi pendant l'arrêt courrait de toute façon après un
 * transport qui ferme.
 */
pont.surOnglet((present) => {
  if (!present) return
  /**
   * ⚠️ **LE CACHE SE MET À JOUR AVANT LE GARDE `pret`, ET NON APRÈS.** Un onglet
   * peut se connecter pendant que le transport stdio n'est pas encore branché :
   * il n'y a alors personne à NOTIFIER, mais il y a tout à APPRENDRE. Ranger
   * l'écriture derrière `pret` perdrait précisément la session qui suit.
   */
  const infos = pont.infosOnglet()
  /**
   * ⚠️ **LE VERDICT DU HANDSHAKE EST GARDÉ, ET LES DEUX BRANCHES SONT ÉCRITES.**
   * `cacheUtilisable` juge déjà ces schémas ici ; le rejouer à chaque
   * `tools/list` coûterait une traduction complète par requête et journaliserait
   * la même phrase indéfiniment. Ce qui est mémorisé, c'est l'objet refusé —
   * et il est REMIS À `null` dès qu'un onglet traduisible arrive, sans quoi le
   * cache resterait préféré pour toujours.
   */
  if (infos !== null && cacheUtilisable(infos.schemas, 'ils ne seront pas mis en cache')) {
    schemasRefuses = null
    /**
     * ⚠️ **C'EST ICI, ET NULLE PART AILLEURS, QUE LA VERSION SE COMPARE.**
     * L'onglet est la seule référence que ce serveur possède : sans lui, il n'a
     * aucun numéro de façade à opposer au fichier, et en inscrire un en dur dans
     * `serveur/` créerait une seconde source de vérité qui dériverait en
     * silence. Le cache est donc remplacé à chaque appairage — il ne peut jamais
     * décrire une façade plus vieille que le dernier onglet vu — et le
     * remplacement se DIT quand la version change, parce que c'est le moment où
     * un lecteur veut savoir que sa liste d'outils vient de bouger sous lui.
     */
    if (cache !== null && cache.version !== infos.version) {
      journal(
        `cache de la façade v${pourLeJournal(cache.version)} remplacé — ` +
        `l’onglet annonce v${pourLeJournal(infos.version)}`,
      )
    }
    cache = { version: infos.version, schemas: /** @type {any} */ (infos.schemas) }
    ecrireCache(RACINE_CACHE, infos.version, /** @type {any} */ (infos.schemas), journal)
  } else if (infos !== null) {
    schemasRefuses = infos.schemas
    /**
     * LA CONSÉQUENCE SE DIT ICI, LA CAUSE JUSTE AU-DESSUS. `cacheUtilisable`
     * vient de nommer POURQUOI ces schémas sont écartés — « aucune commande
     * annoncée » ou « schémas non traduisibles » ; cette ligne-ci dit ce que le
     * serveur va servir À LA PLACE, et les deux réponses possibles ne se
     * corrigent pas de la même façon.
     *
     * ⚠️ **ELLE NE PRESCRIT AUCUN REMÈDE, ET C'EST UN CORRECTIF** (attrapé par
     * la contre-preuve du banc). Elle disait « mets à jour serveur/outils.js » :
     * juste pour une variante inconnue, FAUX pour un onglet qui n'annonce
     * aucune commande — le second cas ne se répare pas dans ce fichier-là. Le
     * remède appartient à la ligne de CAUSE, qui sait laquelle des deux c'est.
     */
    journal(cache !== null
      ? 'les outils servis viendront du cache, pas de cet onglet'
      : 'aucun cache utilisable en réserve : tools/list échouera tant que cet onglet sera branché')
  }
  if (!pret) return
  try {
    void serveur.sendToolListChanged().catch((e) => {
      journal(`notification tools/list_changed non délivrée : ${String(e)}`)
    })
  } catch (e) {
    journal(`notification tools/list_changed impossible : ${String(e)}`)
  }
})

serveur.setRequestHandler(ListToolsRequestSchema, async () => {
  /**
   * ⚠️ **LE MODE DÉGRADÉ PASSE DEVANT TOUT** (ruling C3). En mode dégradé — un
   * port déjà pris, donc un second serveur MCP lancé sur le même dépôt — le pont
   * n'exécutera JAMAIS rien : proposer quarante-huit outils tirés du cache
   * serait promettre ce qu'on ne peut pas tenir. Et conseiller d'ouvrir le lien
   * d'appairage serait un diagnostic juste et inutile : aucun onglet ne se
   * connectera à un pont qui n'écoute pas. Ce test était mêlé au suivant tant
   * que « pas d'onglet » et « pas de liste » étaient le même fait ; le cache
   * les sépare, et l'ordre doit donc se dire ici.
   */
  const panne = pont.enPanne()
  if (panne !== null) {
    // `masquer` : cette description part dans le contexte du modèle et dans le
    // cache de définitions d'outils du client (violation V1).
    return { tools: OUTILS_PONT.map((o) => ({ ...o, description: masquer(`${o.description} (${panne})`) })) }
  }
  const connues = connuesDeLApp()
  if (connues === null) {
    const cause =
      `aucun onglet n’est connecté pour l’instant : le lien d’appairage est ${lien} — ` +
      `appelle l’outil encre_pont_lien pour obtenir ce lien en entier. ${CONSIGNE_LIEN}`
    return {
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
  return { tools: [...OUTILS_PONT, ...outilsDepuisSchemas(/** @type {any} */ (connues.schemas))] }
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
      ? `Aucun onglet connecté. Le lien d’appairage à ouvrir dans le navigateur : ${lien} — ` +
        `appelle l’outil encre_pont_lien pour l’obtenir en entier. ${CONSIGNE_LIEN}`
      : `Onglet connecté — façade v${infos.version}, ${Object.keys(infos.schemas).length} commandes.` +
        (pont.ongletMasque()
          ? ' ⚠️ Mais il est MASQUÉ (en arrière-plan) : aucune commande ne peut s’exécuter tant que ' +
            'l’utilisateur ne l’a pas remis au premier plan — demande-le-lui, n’attends pas.'
          : ' Visible : les commandes s’exécutent.'))
  }

  /**
   * ⚠️ **LA PANNE D'ÉCOUTE PASSE AVANT LE RESTE** (violation V2 de la garde,
   * ruling C3), et ce test-ci reste ICI parce qu'il précède la LISTE, pas
   * seulement l'appel : sans onglet ni cache, il n'y a même pas de nom d'outil
   * à résoudre. L'ordre du chemin d'appel, lui, vit dans `appelerParLePont`.
   */
  const panne = pont.enPanne()
  if (panne !== null) return echec(`[verrou] ${panne}`)

  const connues = connuesDeLApp()
  if (connues === null) {
    return echec(
      'Aucun onglet Encre Infinie n’est connecté. Ouvre le lien d’appairage dans le navigateur, ' +
      `puis réessaie : ${lien} (appelle l’outil encre_pont_lien pour l’obtenir en entier)`,
    )
  }
  const commande = commandeDeLOutil(nom, Object.keys(connues.schemas))
  if (commande === null) {
    return echec(`Outil inconnu : ${nom}. Appelle tools/list pour la liste à jour.`)
  }
  /**
   * ⚠️ **UN OUTIL LISTÉ DEPUIS LE CACHE DOIT REFUSER EN DONNANT LE LIEN**, et
   * ce garde est ce qui rend le cache honnête. Le cache répond « quelles
   * commandes existent ? » ; il ne répond JAMAIS « peut-on les appeler ? ».
   * Sans cette relecture, un modèle appellerait un outil que le serveur vient
   * de lui proposer et attendrait soixante secondes le budget d'un pont sans
   * onglet — un échec muet, pire qu'un outil absent. Elle est dans
   * `appelerParLePont`, avec les trois autres refus du chemin d'appel.
   */
  const reponse = await appelerParLePont(commande, args, { sujet: `L’outil ${nom}`, verbe: 'l’exécuter' })
  if (reponse.ok !== true) return echec(reponse.refus)
  /**
   * ⚠️ **LE MASQUE RESTE AU GOULOT, MÊME QUAND LA SORTIE N'EST PLUS DU TEXTE.**
   * `versContenuMcp` peut rendre DEUX contenus — une image et sa légende — et
   * c'est la légende qui porte désormais tout ce que la façade a dit. La faire
   * sortir sans passer par `masquer` rouvrirait la violation V1 par la porte de
   * derrière, sur le chemin le plus emprunté du serveur. Ce masque était posé
   * ici À LA MAIN ; il vit maintenant dans `contenuMasque`, avec ses deux
   * autres appelants (ressources, invites).
   */
  return { content: contenuMasque(versContenuMcp(commande, reponse.sortie, journal)) }
})

/* ══════════ LES RESSOURCES — ce qu'un agent lit AVANT d'agir ═════════════ */

serveur.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: listeRessources() }))
serveur.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({
  resourceTemplates: gabaritsRessources(),
}))

serveur.setRequestHandler(ReadResourceRequestSchema, async (requete) => {
  const uri = requete.params.uri

  /**
   * `encre://api` SE LIT SUR LE DISQUE, PAS PAR LA FAÇADE — et c'est ce qui
   * la rend lisible AVANT tout appairage : un agent peut apprendre le cadre
   * « mille » et les plafonds pendant que Reda cherche encore son onglet.
   *
   * ⚠️ **LE CHEMIN EST RÉSOLU DEPUIS `RACINE`, JAMAIS DEPUIS LE RÉPERTOIRE
   * COURANT.** Claude Desktop lance ce serveur depuis un `cwd` quelconque : un
   * chemin relatif ferait échouer la lecture chez lui et réussir ici, c'est-à-
   * dire la panne qu'on ne reproduit jamais. `RACINE` vient de
   * `fileURLToPath(import.meta.url)`, donc du fichier lui-même.
   */
  if (uri === URI_DOC) {
    const chemin = resolve(RACINE, 'docs/api.md')
    try {
      const texteApi = readFileSync(chemin, 'utf8')
      return { contents: [...contenuMasque([{ uri, mimeType: 'text/markdown', text: texteApi }])] }
    } catch (e) {
      // Le chemin est NOMMÉ : c'est la seule information qui permette de
      // comprendre qu'on a lancé le serveur depuis une copie incomplète.
      journal(`documentation de la façade illisible (${pourLeJournal(chemin)}) : ${pourLeJournal(String(e))}`)
      refuser(`la documentation de la façade est introuvable à ${chemin}`)
    }
  }

  const plan = planDeLecture(uri)
  if (plan === null) refuser(`ressource inconnue : ${uri} — appelle resources/list pour la liste.`)
  /**
   * ⚠️ **LE MÊME CHEMIN D'APPEL QUE `tools/call`**, panne d'écoute d'abord
   * (ruling C3) : conseiller d'ouvrir le lien d'appairage quand le port du pont
   * est tenu par un autre serveur est un diagnostic juste et inutile. Seule
   * l'enveloppe diffère — `refuser` jette une erreur de protocole là où un
   * outil rend un `isError`, parce que ce sont deux conventions MCP distinctes.
   */
  const reponse = await appelerParLePont(
    plan.commande, plan.entree, { sujet: `La ressource ${uri}`, verbe: 'la lire' })
  if (reponse.ok !== true) refuser(reponse.refus)

  /**
   * ⚠️ **UNE IMAGE EST UN `blob` DE RESSOURCE, JAMAIS UN `text`.** La forme
   * d'un contenu de ressource n'est PAS celle d'un contenu d'outil : ici, les
   * octets base64 vont dans `blob` et le type dans `mimeType`. Les confondre
   * serait une erreur de protocole, pas une économie.
   *
   * ⚠️ **ET LE TRI EST CELUI DE `versContenuMcp`, PAS UN SECOND.** Il serait
   * plus court d'appeler `octetsDeLUrlDonnees` ici — et ce serait une deuxième
   * écriture de la liste blanche des types et du contrôle de base64 canonique,
   * donc deux endroits où corriger la même chose un jour, et un où l'oublier
   * (leçon n°66). Un `image/svg+xml` porte du script et un base64 bancal fait
   * rejeter le résultat ENTIER par le SDK : ces deux règles valent pour cette
   * porte-ci exactement comme pour `tools/call`. Seule l'ENVELOPPE diffère, et
   * c'est elle qu'on écrit ici. Le type rendu est celui que l'URL DÉCLARE, pas
   * celui que le plan espérait : `plan.mimeType` dit ce qu'on est allé
   * chercher, `partie.mimeType` dit ce qu'on a reçu.
   */
  const sortie = /** @type {any} */ (reponse.sortie)
  const image = plan.mimeType === 'image/png'
    ? versContenuMcp(plan.commande, sortie, journal).find((c) => c.type === 'image')
    : undefined
  if (image !== undefined && image.type === 'image') {
    return { contents: [{ uri, mimeType: image.mimeType, blob: image.data }] }
  }
  /**
   * ⚠️ **UNE CAPTURE SANS IMAGE REDESCEND EN JSON, ET ELLE LE DIT.** C'est le
   * même repli que `versContenuMcp`, et il se journalise pour la même raison :
   * une image écartée en silence est indistinguable d'une image jamais
   * demandée. La sortie est déjà rabattue sur `null` par `appelerParLePont` :
   * `JSON.stringify(undefined)` rendrait `undefined` et non la chaîne, et le
   * SDK refuserait alors son propre résultat.
   */
  if (plan.mimeType === 'image/png') {
    journal(`${uri} : aucune image montrable dans la sortie de ${plan.commande} — la ressource repart en JSON`)
  }
  return {
    contents: [...contenuMasque([{
      uri, mimeType: 'application/json', text: JSON.stringify(sortie, null, 2),
    }])],
  }
})

/* ═════════ LES INVITES — la discipline du projet, écrite une fois ═══════ */

serveur.setRequestHandler(ListPromptsRequestSchema, async () => ({ prompts: listeInvites() }))

serveur.setRequestHandler(GetPromptRequestSchema, async (requete) => {
  const nom = requete.params.name
  const args = /** @type {any} */ (requete.params.arguments ?? {})

  /**
   * DEUX REFUS, DEUX PHRASES. « Cette invite n'existe pas » et « il lui manque
   * un argument » ne se corrigent pas de la même façon — relire la liste, ou
   * compléter l'appel —, et un seul message couvrant les deux obligerait le
   * modèle à deviner lequel des deux gestes tenter.
   */
  const manque = argumentsManquants(nom, args)
  if (manque === null) refuser(`invite inconnue : ${nom} — appelle prompts/list pour la liste.`)
  if (manque.length > 0) {
    refuser(`l’invite ${nom} exige ${manque.map((a) => `« ${a} »`).join(' et ')} — argument(s) manquant(s).`)
  }
  /**
   * ⚠️ **LE FAUTIF APRÈS LE MANQUANT, ET LES DEUX AVANT LE PLAN.** Un argument
   * hors domaine n'est pas un argument absent : l'un se relit, l'autre se
   * complète, et un seul message pour les deux ferait deviner au modèle lequel
   * des deux gestes tenter. Le plan, lui, ne doit JAMAIS être construit sur une
   * valeur non jugée — c'est ainsi qu'un `repere: "Test"` dictait « cadre.id:
   * NaN » au modèle.
   */
  /**
   * **LA CIBLE SE LIT DANS LA PHRASE, ET SE RÉSOUT ICI** (gate IA, D.4.4 :
   * « il faudrait pouvoir demander en langage naturel »). `dessiner` n'a plus
   * qu'UN argument texte ; le repère y est un NUMÉRO (« au repère 2 »), un NOM
   * (« au repère Salon »), ou rien — et rien veut dire la vue courante. Un nom
   * demande une lecture (`reperes.lister`) ; sans onglet, on le dit et on
   * réclame le numéro plutôt que d'inventer un cadre. Un numéro, lui, se dicte
   * sans onglet : l'invite reste utilisable au début d'une session.
   */
  const voulu = cibleDemandee(nom, args)
  /** @type {import('./invites.js').Cible | undefined} */
  let cible
  if (nom === 'dessiner' || nom === 'critiquer') {
    if (voulu !== null && 'id' in voulu) {
      cible = { type: 'repere', id: voulu.id }
    } else if (voulu !== null) {
      const lecture = await appelerParLePont('reperes.lister', {}, { sujet: 'La liste des repères', verbe: 'la lire' })
      if (lecture.ok !== true) {
        refuser(
          `l’invite ${nom} désigne le repère par son NOM (« ${voulu.nom.slice(0, 40)} »), et je ne peux pas ` +
          `le retrouver : ${lecture.cause}. Donne son NUMÉRO à la place (« au repère 2 »).`,
        )
      }
      const reperes = /** @type {any} */ (lecture.sortie)?.reperes
      const trouve = resoudreNom(voulu.nom, Array.isArray(reperes) ? reperes : [])
      if (trouve === null) {
        refuser(
          `aucun repère ne s’appelle « ${voulu.nom.slice(0, 40)} » — les repères de ce document : ` +
          `${reperesEnClair(reperes)}. Donne un numéro (« au repère 2 ») ou un nom exact.`,
        )
      }
      cible = { type: 'repere', id: Number(trouve.id) }
    } else if (nom === 'dessiner') {
      cible = { type: 'vue' }
    } else {
      refuser(`l’invite ${nom} exige un repère — son numéro ou son nom, dans « repere ».`)
    }
  }

  const plan = planDInvite(nom, { ...args, cible })
  // Ceinture : `argumentsManquants` a déjà prouvé que l'invite existe. Une
  // fabrique qui ne peut pas casser vaut mieux qu'une fabrique dont la sûreté
  // dépend de son appelant — c'est la règle du garde de `masquer`.
  if (plan === null) refuser(`invite inconnue : ${nom}`)

  /**
   * LES LECTURES SONT FACULTATIVES **ET LEUR ÉCHEC SE DIT AU MODÈLE**. Une
   * invite qui refuserait de se rendre parce que l'onglet n'est pas encore
   * connecté serait inutilisable au moment où elle sert le plus : au début. Le
   * texte, lui, part toujours.
   *
   * ⚠️ **MAIS LE TEXTE NE DOIT RIEN PROMETTRE QU'IL NE TIENT PAS**, et c'est un
   * correctif de revue. `planDInvite` est PURE et s'exécute AVANT les lectures :
   * elle ne peut pas savoir si une image sera jointe, et elle affirmait pourtant
   * « L'image ci-jointe EST le cadre où tu vas dessiner ». Quatre chemins
   * l'écartent — pont en panne, onglet absent, commande refusée, sortie sans
   * image — dont le plus banal de tous : le tout début d'une session, avant
   * l'appairage. Un modèle qui cherche une image absente décrit une image qu'il
   * n'a pas vue, ou repart en aller-retour, ce que l'invite existe pour éviter.
   *
   * Les quatre chemins se journalisaient déjà — mais `stderr` sert REDA, pas le
   * lecteur du message. Deux destinataires, et un seul était servi. La phrase
   * absolue est donc partie du plan, et l'état RÉEL est ajouté ici, après coup,
   * par le seul endroit qui le connaisse.
   *
   * ⚠️ **AUCUNE LECTURE N'EST MUTANTE** : les plans d'invite ne citent que
   * `vision.capturer`, `mutante: false` dans `src/api/schema.ts`. C'est ce qui
   * permet de déclencher une invite sans rien risquer, et le banc le prouve sur
   * le DOCUMENT — le compte de traits, pas le texte rendu.
   */
  const images = []
  let causeSansImage = ''
  for (const lecture of plan.lectures) {
    // Bornée BIEN sous le délai de `prompts/get` du client (`INVITE_LECTURE_DELAI_MS`) :
    // une capture qui traîne rend « Image jointe : NON », pas une liaison coupée.
    const r = await appelerParLePont(
      lecture.commande, lecture.entree, { sujet: 'La capture', verbe: 'la prendre' },
      { delaiMs: INVITE_LECTURE_DELAI_MS })
    if (r.ok !== true) {
      journal(`invite ${nom} : ${lecture.commande} — ${r.cause} ; le texte part sans l’image`)
      causeSansImage = r.cause
      continue
    }
    /**
     * ⚠️ **MÊME TRI QUE PARTOUT AILLEURS** : liste blanche des types et base64
     * canonique. Un `image/svg+xml` porte du script, et un base64 bancal ferait
     * rejeter le résultat ENTIER par le SDK — le modèle perdrait alors le TEXTE
     * de l'invite, c'est-à-dire tout ce qui compte, pour une image ratée.
     */
    const image = versContenuMcp(lecture.commande, r.sortie, journal)
      .find((c) => c.type === 'image')
    if (image === undefined) {
      /**
       * ⚠️ **UN SUCCÈS SANS IMAGE SE DIT, COMME UN REFUS.** La commande a
       * répondu `ok`, mais sa sortie ne portait aucune image montrable — et
       * `versContenuMcp` a beau journaliser ce qu'il ÉCARTE, il ne dit rien de
       * ce qui n'a JAMAIS été là. La cause est nommée avec le nom d'OUTIL et
       * non celui de la commande : c'est celui que le modèle rappellera.
       */
      journal(`invite ${nom} : ${lecture.commande} a répondu sans image montrable — le texte part seul`)
      causeSansImage = `${nomOutil(lecture.commande)} a répondu sans image montrable`
      continue
    }
    images.push(image)
  }

  /**
   * ⚠️ **L'INDICATEUR VIENT APRÈS LE TEXTE ET AVANT L'IMAGE**, dans cet ordre :
   * le modèle lit ce qu'on lui demande, apprend s'il a une capture, puis la
   * voit. « OUI » est dit aussi, et pas seulement « NON » — sans quoi le
   * silence redeviendrait ambigu, et un banc ne pourrait pas distinguer une
   * invite qui se tait d'une invite qui a joint son image.
   *
   * Rien n'est ajouté quand l'invite ne demandait AUCUNE lecture (`tester`) :
   * il n'y a alors pas d'image à attendre, donc rien à dire.
   */
  const parties = [{ type: 'text', text: plan.texte }]
  if (plan.lectures.length > 0) {
    parties.push({
      type: 'text',
      text: images.length > 0
        ? 'Image jointe : OUI — c’est la capture du cadre, à l’échelle décrite ci-dessus.'
        : `Image jointe : NON — ${causeSansImage}. N’attends aucune capture dans ce message et ` +
          'ne décris pas ce que tu n’as pas vu : demande-la par `vision_capturer` sur le même ' +
          'cadre une fois le problème levé.',
    })
    parties.push(.../** @type {any} */ (images))
  }
  return {
    description: masquer(plan.description),
    messages: contenuMasque(parties).map((content) => ({ role: 'user', content })),
  }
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
