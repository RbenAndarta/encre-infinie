// @ts-check
import { pourLeJournal } from './pont.js'


/**
 * `dessin.chemins` → `dessin_chemins`.
 *
 * ⚠️ POURQUOI RENOMMER. Les noms de commandes portent des points, et plusieurs
 * clients MCP n'acceptent dans un nom d'outil que `[a-zA-Z0-9_-]`. Un point
 * qui passe chez l'un et casse chez l'autre serait un bug que Reda ne verrait
 * qu'au moment d'essayer Claude Desktop. La bijection est vérifiée par le banc
 * (aucun nom de commande ne contient de `_` aujourd'hui, et deux commandes ne
 * peuvent pas se replier sur le même outil sans que le banc le dise).
 *
 * @param {string} commande
 */
export function nomOutil(commande) {
  return commande.replaceAll('.', '_')
}

/**
 * Le retour, par la table des commandes CONNUES — jamais par une substitution
 * inverse : `historique_lot_ouvrir` ne se redécoupe pas tout seul en
 * `historique.lot.ouvrir` plutôt qu'en `historique.lot_ouvrir`.
 *
 * @param {string} nom @param {Iterable<string>} commandes
 * @returns {string | null}
 */
export function commandeDeLOutil(nom, commandes) {
  for (const c of commandes) if (nomOutil(c) === nom) return c
  return null
}

/**
 * UN SCHÉMA MAISON → UN JSON SCHEMA.
 *
 * ⚠️ **IL JETTE SUR UNE VARIANTE INCONNUE**, et c'est le cœur de ce fichier.
 * Les schémas de l'application sont un type fermé de neuf variantes
 * (`src/api/schema.ts`) ; le jour où une dixième arrive, ce convertisseur doit
 * le DIRE au lieu de produire un `{}` permissif que le modèle remplirait au
 * hasard. Un schéma muet est pire qu'une erreur : il déplace la panne du
 * serveur vers le dessin, où plus personne ne la relie à sa cause.
 *
 * @param {any} s @returns {object}
 */
export function versJsonSchema(s) {
  switch (s?.t) {
    case 'nombre': {
      /** @type {any} */
      const j = { type: s.entier === true ? 'integer' : 'number' }
      if (s.min !== undefined) j.minimum = s.min
      if (s.max !== undefined) j.maximum = s.max
      return j
    }
    case 'texte': {
      /** @type {any} */
      const j = { type: 'string' }
      if (s.max !== undefined) j.maxLength = s.max
      if (s.motif !== undefined) j.pattern = s.motif
      return j
    }
    case 'booleen':
      return { type: 'boolean' }
    case 'enum':
      return { type: 'string', enum: [...s.valeurs] }
    case 'liste': {
      /** @type {any} */
      const j = { type: 'array', items: versJsonSchema(s.de) }
      if (s.min !== undefined) j.minItems = s.min
      if (s.max !== undefined) j.maxItems = s.max
      return j
    }
    case 'objet': {
      /** @type {Record<string, object>} */
      const props = {}
      for (const [cle, sous] of Object.entries(s.champs ?? {})) props[cle] = versJsonSchema(sous)
      return {
        type: 'object',
        properties: props,
        required: [...(s.requis ?? [])],
        // FERMÉ, comme la validation de l'application : une clé inconnue est
        // une erreur qui la nomme. Le dire ICI aussi permet au modèle de se
        // corriger AVANT l'appel plutôt qu'après le refus.
        additionalProperties: false,
      }
    }
    case 'union':
      return { anyOf: (s.de ?? []).map(versJsonSchema) }
    case 'pression':
      return {
        description:
          'Un nombre entre 0 et 1, un profil nommé (voir la ressource encre://api), ' +
          'ou une liste de paires [t, p] à t croissant.',
        anyOf: [
          { type: 'number', minimum: 0, maximum: 1 },
          { type: 'string' },
          {
            type: 'array',
            items: { type: 'array', items: { type: 'number', minimum: 0, maximum: 1 }, minItems: 2, maxItems: 2 },
            minItems: 1,
          },
        ],
      }
    case 'point':
      return {
        description: 'Un point [x, y] ou [x, y, pression], la pression entre 0 et 1.',
        type: 'array',
        items: { type: 'number' },
        minItems: 2,
        maxItems: 3,
      }
    default:
      throw new Error(
        `schéma de type « ${String(s?.t)} » inconnu du serveur MCP — ` +
        'src/api/schema.ts a gagné une variante ; ajoute-la à serveur/outils.js',
      )
  }
}

/**
 * LE RAPPEL QU'UNE COMMANDE DURABLE LAISSE UNE TRACE QUE ⌘Z NE REPREND PAS.
 *
 * Exporté pour que le banc l'assert **sans recopier la phrase** : deux écritures
 * du même texte se désaccordent le jour où l'une bouge, et c'est le banc qui
 * resterait vert en mesurant une phrase que le produit ne dit plus. Voir
 * `bancs/banc-mcp.mjs`, qui l'importe.
 */
export const MENTION_DURABLE = ' (persisté hors historique — ⌘Z ne le défait pas)'

/**
 * LES OUTILS, DÉRIVÉS DES SCHÉMAS ET DE RIEN D'AUTRE.
 *
 * La description porte le nom CANONIQUE de la commande en tête : le modèle
 * lit `dessin_chemins` dans sa liste d'outils mais `dessin.chemins` dans
 * `docs/api.md` et dans les messages d'erreur de la façade. Sans ce rappel,
 * les deux mondes se ressembleraient sans se recouvrir.
 *
 * ⚠️ **`mutante` ET `durable` SONT INDÉPENDANTS, ET LES ANNOTATIONS LE
 * DISENT** (ruling C15). `mutante` répond à « pousse-t-elle un pas
 * d'annulation ? », `durable` à « écrit-elle une donnée que ⌘Z ne reprendra
 * pas ? » — et les quatre combinaisons existent (voir les deux champs de
 * `Commande`, `src/api/schema.ts`). Un client MCP décide de demander
 * confirmation là-dessus : lire `readOnlyHint` sur le seul `mutante` ferait
 * passer `style.oublier`, qui efface un kit sur le disque sans rien pousser
 * dans l'historique, pour une lecture sans conséquence.
 *
 * `idempotentHint` n'est PAS posé : la fiche ne dit rien de l'idempotence, et
 * un troisième drapeau deviné ici serait une affirmation que personne ne
 * mesure.
 *
 * @param {Record<string, { entree: any, description: string, mutante?: boolean, durable?: boolean }>} schemas
 */
export function outilsDepuisSchemas(schemas) {
  return Object.entries(schemas).map(([commande, fiche]) => {
    const durable = fiche.durable === true
    return {
      name: nomOutil(commande),
      description: `${commande} — ${fiche.description}${durable ? MENTION_DURABLE : ''}`,
      inputSchema: versJsonSchema(fiche.entree),
      annotations: {
        readOnlyHint: fiche.mutante !== true && !durable,
        destructiveHint: durable,
        title: commande,
      },
    }
  })
}

/**
 * LES TYPES D'IMAGE QU'ON ACCEPTE DE MONTRER À UN MODÈLE — UNE LISTE BLANCHE.
 *
 * ⚠️ **`image/svg+xml` EN EST EXCLU, ET C'EST LA RAISON D'ÊTRE DE CETTE LISTE.**
 * Un SVG n'est pas une image, c'est un document : il porte `<script>`, des
 * `<foreignObject>` et des références externes, et un client MCP qui le RENDRAIT
 * — un panneau de conversation dans une application web — exécuterait ce que le
 * document contient. Un test « le type commence-t-il par `image/` ? » le laissait
 * passer. On ne fait donc pas confiance au préfixe : on nomme les quatre formats
 * matriciels que la façade peut produire et que tout client sait afficher sans
 * rien exécuter. Un cinquième format s'ajoute ICI, à la main, avec sa raison —
 * c'est exactement le coût qu'on veut payer.
 */
export const TYPES_IMAGE_MCP = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

/**
 * UNE SORTIE DE LA FAÇADE → LE `content` D'UN RÉSULTAT MCP.
 *
 * ⚠️ **UNE IMAGE SE REND EN CONTENU `image`, JAMAIS EN TEXTE.** Une capture
 * rendue en JSON coûte exactement les mêmes tokens au modèle et ne lui montre
 * RIEN : c'est le canal que ce sous-projet existe pour ouvrir. Le champ `image`
 * de la façade est une URL de données (`data:image/png;base64,…`) ; MCP veut les
 * octets NUS et le type à côté, d'où la découpe sur la virgule.
 *
 * ⚠️ **ET LA LÉGENDE PART AVEC.** L'image seule ne dit pas quel cadre a été
 * regardé : sans elle, le modèle voit un dessin et ne sait pas où poser le trait
 * suivant. On rend donc l'image PUIS le reste de la sortie, image retirée —
 * jamais l'un sans l'autre.
 *
 * La détection porte sur la FORME de la sortie et non sur le nom de la
 * commande : le jour où une autre commande rendra une image, elle sera affichée
 * sans que personne pense à l'inscrire ici (leçon n°79).
 *
 * ⚠️ **CHAQUE REPLI IMAGE → TEXTE SE JOURNALISE**, comme tous les autres refus
 * de ce sous-projet. Sans cela, une capture qui redescend en texte est
 * indistinguable d'une capture qui n'a jamais été demandée : Reda verrait le
 * modèle lire du JSON sans savoir que le serveur a écarté son image, ni
 * pourquoi. Le silence sur un repli est la panne qui coûte le plus cher à
 * diagnostiquer.
 *
 * @param {string} commande @param {any} sortie @param {(msg: string) => void} [journal]
 * @returns {Array<{ type: 'text', text: string } | { type: 'image', data: string, mimeType: string }>}
 */
export function versContenuMcp(commande, sortie, journal = () => {}) {
  const enTexte = () => [{ type: /** @type {'text'} */ ('text'), text: JSON.stringify(sortie, null, 2) }]
  const brute = sortie?.image
  // LE CAS ORDINAIRE — quarante-cinq commandes sur quarante-six ne rendent
  // aucune image. Ce n'est pas un repli, et ça ne se journalise pas.
  if (typeof brute !== 'string' || brute === '') return enTexte()
  const octets = octetsDeLUrlDonnees(brute)
  if (octets === null) {
    journal(`image de ${commande} écartée : ce n’est pas une URL de données (${pourLeJournal(brute.slice(0, 40))})`)
    return enTexte()
  }
  /**
   * ⚠️ **UN CONTENU `image` DOIT PORTER UN TYPE D'IMAGE**, et c'est un
   * correctif de garde. La première écriture faisait confiance au champ
   * `image` : `data:text/html;base64,…` partait en `{ type: 'image',
   * mimeType: 'text/html' }`, et une URL SANS type (`data:;base64,…`) se
   * voyait attribuer `image/png` d'autorité — un serveur qui affirme au modèle
   * la nature de ce qu'il lui montre, sans l'avoir regardée. Le test porte sur
   * ce que l'URL DÉCLARE, jamais sur le nom de la commande : ce qui n'est pas
   * une image de la liste blanche repart en texte, comme toute autre sortie.
   */
  if (!TYPES_IMAGE_MCP.has(octets.mimeType)) {
    journal(
      `image de ${commande} écartée : type ${pourLeJournal(octets.mimeType)} hors de la liste ` +
      `[${[...TYPES_IMAGE_MCP].join(', ')}]`,
    )
    return enTexte()
  }
  const { image: _retiree, ...reste } = sortie
  /**
   * ⚠️ **ET IL DOIT PORTER DU BASE64 QUE LE SDK ACCEPTERA.** `CallToolResult`
   * valide `data` contre son `Base64Schema` : une chaîne tronquée, un alphabet
   * URL-safe ou un remplissage bancal font rejeter le résultat ENTIER par un
   * `-32602` suivi de zod — le modèle perd l'image ET la légende, et ne lit
   * aucune phrase française qui lui dise quoi faire. On vérifie donc avant de
   * promettre, et l'échec devient un texte qui NOMME le problème plutôt qu'un
   * refus muet du protocole. C'est la même règle que le `?? null` de
   * `serveur/mcp.js` : ce qu'on rend au SDK doit être valide par construction.
   */
  if (!base64Valide(octets.data)) {
    journal(`image de ${commande} écartée : ${octets.data.length} caractères qui ne sont pas du base64 canonique`)
    return [{
      type: 'text',
      text:
        `${commande} — l’image annoncée en ${octets.mimeType} n’a PAS pu être rendue au modèle : ` +
        `ses ${octets.data.length} caractères ne sont pas du base64 valide. ` +
        `Voici le reste de la sortie :\n${JSON.stringify(reste, null, 2)}`,
    }]
  }
  return [
    { type: 'image', data: octets.data, mimeType: octets.mimeType },
    { type: 'text', text: `${commande} — ${JSON.stringify(reste, null, 2)}` },
  ]
}

/**
 * CETTE CHAÎNE EST-ELLE DU BASE64 CANONIQUE ET NON VIDE ?
 *
 * ⚠️ **LE DÉCODAGE SEUL NE PROUVE RIEN** : `Buffer.from` est permissif par
 * conception — il ignore les caractères qu'il ne connaît pas et accepte un
 * remplissage absurde, si bien que `'!!!!'` lui rend un tampon vide sans
 * broncher. C'est l'alphabet et la longueur, contrôlés par la regexp
 * ci-dessous, qui écartent ce que le `Base64Schema` du SDK refuserait.
 *
 * ⚠️ **LE TOUR DÉCODAGE → RÉ-ENCODAGE, LUI, EST PLUS STRICT QUE LE SDK, ET IL
 * FAUT LE DIRE.** Une première écriture prétendait qu'il rattrapait un refus du
 * SDK sur les bits de bourrage non nuls (`QR==`, `QUJ=`) : c'est FAUX, mesuré —
 * `atob` les accepte, et le SDK avec lui. Ce que ce tour garantit, c'est que la
 * chaîne qu'on transmet est la forme CANONIQUE de ses octets : deux écritures
 * différentes des mêmes données ne partiront pas selon l'humeur du producteur,
 * et un client qui compare des chaînes plutôt que des octets ne s'y perdra pas.
 * Le contrôle est le nôtre, pas celui du protocole — et il est gardé pour cette
 * raison-là, pas pour celle qui était écrite.
 *
 * Le vide est refusé aussi : une image de zéro octet est une image absente, et
 * la dire présente serait le mensonge que ce garde existe pour empêcher.
 *
 * @param {string} b
 */
export function base64Valide(b) {
  if (b.length === 0 || b.length % 4 !== 0) return false
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b)) return false
  try {
    return Buffer.from(b, 'base64').toString('base64') === b
  } catch {
    return false
  }
}

/**
 * UNE URL DE DONNÉES → SES OCTETS ET SON TYPE. Écrite **une fois** (ruling
 * C13). Elle n'a qu'UN appelant aujourd'hui — `versContenuMcp`, ci-dessus — et
 * c'est la T5 qui lui en donnera deux autres : la lecture d'une ressource et la
 * préparation d'une invite. Elle est écrite à part maintenant plutôt que
 * découpée trois fois plus tard, parce que trois copies d'un `indexOf(',')`
 * sont trois endroits où corriger un jour la même chose, et deux où l'oublier
 * (leçon n°66).
 *
 * ⚠️ **SEULE L'EXTRACTION EST PARTAGÉE.** Les enveloppes restent distinctes : un
 * contenu d'outil porte `{ type: 'image', data, mimeType }`, un contenu de
 * ressource porte `{ uri, mimeType, blob }`. Les confondre serait une erreur de
 * protocole, pas une économie. Le TRI, lui, appartient à l'appelant : cette
 * fonction rapporte ce que l'URL déclare, elle ne décide pas si c'est
 * montrable.
 *
 * ⚠️ **AUCUN TYPE PAR DÉFAUT INVENTÉ.** Un `?? 'image/png'` faisait passer une
 * URL sans type pour un PNG, ce qui se propageait jusqu'au `mimeType` annoncé
 * au modèle. La valeur de repli est celle de la RFC 2397 — `text/plain` quand
 * l'URL n'en déclare aucun — et elle est VRAIE : une donnée sans type n'est pas
 * une image, et le tri de `versContenuMcp` la renvoie au texte.
 *
 * ⚠️ **LE TYPE EST NORMALISÉ ICI, ET NON CHEZ CHAQUE APPELANT.** Un type de
 * média est insensible à la casse (RFC 2045 § 5.1), et une URL fabriquée à la
 * main porte volontiers une espace après le `data:`. `IMAGE/PNG` et
 * ` image/png` désignent donc bien un PNG — mais toute comparaison littérale
 * les manquait, et l'image redescendait en texte pour une raison qui n'en est
 * pas une. Normaliser au seul endroit qui LIT le type évite d'avoir à s'en
 * souvenir aux trois endroits qui le compareront (T5 comprise).
 *
 * @param {unknown} url @returns {{ data: string, mimeType: string } | null}
 */
export function octetsDeLUrlDonnees(url) {
  if (typeof url !== 'string' || !url.startsWith('data:')) return null
  const virgule = url.indexOf(',')
  if (virgule < 0) return null
  const declare = /^data:([^;,]+)/.exec(url)?.[1]
  return {
    data: url.slice(virgule + 1),
    mimeType: declare === undefined ? 'text/plain' : declare.trim().toLowerCase(),
  }
}
