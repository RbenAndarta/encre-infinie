// @ts-check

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
