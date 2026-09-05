// @ts-check

/**
 * LES RESSOURCES — CE QU'UN AGENT LIT **AVANT** D'AGIR.
 *
 * Sans elles, un agent qui veut savoir où il est enchaîne trois appels
 * d'outils et trois allers-retours avant d'avoir posé le premier trait. Une
 * ressource est une question fréquente à laquelle on répond une fois.
 *
 * ⚠️ **AUCUNE NE MUTE QUOI QUE CE SOIT.** Toutes les commandes citées ici sont
 * `mutante: false` dans `src/api/schema.ts` — c'est le contrat d'une
 * ressource MCP, et c'est vérifiable : le nom de la commande est écrit à côté
 * de chaque URI.
 *
 * ⚠️ **CE FICHIER NE CONNAÎT NI LE PONT NI LE SDK**, et c'est ce qui le rend
 * relisable : il rend un PLAN — quelle commande, quelle entrée, quel type de
 * contenu — et n'exécute rien. Qui appelle, qui refuse et qui masque sont les
 * affaires de `serveur/mcp.js`.
 */

/**
 * ⚠️ **LE PRÉFIXE D'UNE CAPTURE EST ÉCRIT UNE FOIS.** Deux endroits décident
 * « cette URI rend-elle une image ? » — la liste et le plan de lecture — et
 * deux littéraux `'encre://capture'` auraient divergé le jour où le préfixe
 * change (leçon n°66). Le test est donc une fonction, et elle est la seule.
 */
const PREFIXE_CAPTURE = 'encre://capture/'

/** @param {string} uri */
const estCapture = (uri) => uri.startsWith(PREFIXE_CAPTURE)

/** Le préfixe du gabarit — ce qui précède l'`id` dans l'URI d'une capture de repère. */
const PREFIXE_REPERE = 'encre://capture/repere/'

/**
 * **CETTE VALEUR DÉSIGNE-T-ELLE UN REPÈRE ? UNE SUITE DE CHIFFRES, RIEN D'AUTRE.**
 *
 * ⚠️ **UNE SEULE DÉFINITION, DEUX LECTEURS**, et c'est un correctif de garde.
 * L'URI de ressource portait déjà cette règle dans sa propre expression
 * régulière ; l'invite, elle, faisait `Number(args.repere)` sans rien contrôler.
 * `Number('Test')` rend `NaN` — l'invite dictait alors « Dessine dans le cadre
 * du repère NaN » ET un `dessin.chemins` à `cadre.id: NaN`, c'est-à-dire un
 * ORDRE D'ÉCRITURE FAUX donné au modèle par une invite qui jure ne rien muter.
 * Le pire : « Test » était l'exemple du mode d'emploi. Deux endroits décidaient
 * « qu'est-ce qu'un id », l'un strictement et l'autre pas du tout ; il n'y en a
 * plus qu'un (leçon n°66).
 *
 * ⚠️ **`1.5` EST REFUSÉ AUSSI**, et c'est voulu : `Number('1.5')` ne rend pas
 * `NaN`, donc aucun garde en aval ne l'aurait vu partir. La façade le
 * refuserait à l'arrivée (`cadre.id` y est `entier: true`), mais un refus qui
 * arrive après qu'on a dicté l'ordre au modèle arrive trop tard pour lui
 * épargner un aller-retour.
 *
 * ⚠️ **LA FORME NE SUFFIT PAS : ON JUGE AUSSI LA VALEUR**, et c'est le MÊME
 * défaut que le round précédent, une porte plus loin. `/^\d+$/` acceptait
 * 309 chiffres, `Number()` en faisait `Infinity`, et l'invite dictait
 * « Dessine dans le cadre du repère Infinity » avec un `dessin.chemins` à
 * `cadre.id: Infinity` — l'ordre d'écriture faux, mot pour mot, qu'on venait
 * de fermer pour `NaN`. Une chaîne de chiffres a beau être bien FORMÉE, elle ne
 * désigne un entier que si elle en reste un une fois convertie.
 *
 * ⚠️ **ET C'EST BIEN ICI QUE LA BORNE HAUTE VA, contrairement à ce que ce
 * commentaire affirmait.** « La borne haute appartient à la façade » est vrai
 * de l'URI — la façade refuse `cadre.id` en le nommant — mais FAUX de l'invite,
 * qui n'appelle rien : elle DICTE un texte que le modèle exécutera. Aucune
 * façade ne relit ce texte avant lui. `Number.isSafeInteger` est la borne
 * juste : au-delà de 2⁵³−1, deux chaînes différentes désignent le même nombre,
 * donc le chiffre lu n'est plus celui qui a été écrit.
 *
 * @param {unknown} v
 */
export const estIdRepere = (v) => {
  const s = String(v ?? '')
  return /^\d+$/.test(s) && Number.isSafeInteger(Number(s))
}

/**
 * LES OPTIONS DE CAPTURE, ÉCRITES UNE FOIS — la vue, le gabarit d'un repère et
 * les deux invites les partagent.
 *
 * ⚠️ **`largeurPx` ET `grille` SONT DANS LA MÊME UNITÉ : L'UNITÉ DE CADRE**, et
 * c'est ce qui rend le couple lisible. Le cadre « mille » de la façade fait
 * qu'une unité de cadre vaut exactement un pixel de l'image quand
 * `largeurPx` vaut 1000 : la grille de 100 unités tombe donc tous les 100
 * pixels, et le modèle peut lire une distance sur l'image sans conversion.
 * Changer l'un sans l'autre casserait cette égalité en silence (leçon n°50).
 *
 * ⚠️ **GELÉ EN PROFONDEUR.** `Object.freeze` ne gèle qu'un niveau : `annoter`
 * restait mutable, et cet objet-là est PARTAGÉ par les six ressources fixes et
 * par les deux invites — étalé, jamais copié. Une seule écriture par mégarde
 * aurait changé l'échelle annoncée au modèle dans les huit à la fois, et le
 * texte d'invite qui dit « la grille est de 100 unités » serait devenu faux
 * sans que rien ne le dise (leçon n°50 : un nombre sans son référentiel).
 */
export const OPTIONS_CAPTURE = Object.freeze({
  largeurPx: 1000,
  fond: true,
  format: 'png',
  annoter: Object.freeze({ grille: 100, graduations: true, objets: true }),
})

const FIXES = [
  {
    uri: 'encre://document', commande: 'document.infos', entree: {},
    description:
      'Le document en un appel : nom, version de façade, nombre de traits, bornes de l’encre en unités ' +
      'de cadre, calques, repères, objets nommés, kit de style et prompt du canevas.',
  },
  {
    uri: 'encre://calques', commande: 'calques.lister', entree: {},
    description:
      'La pile de calques, du bas vers le haut : id, nom, visibilité, opacité, mode de fusion, verrou — ' +
      'plus l’id du calque actif.',
  },
  {
    uri: 'encre://reperes', commande: 'reperes.lister', entree: {},
    description:
      'Les repères posés : id, nom, pose, nœud et étage. Un repère est le cadre de travail naturel d’un agent.',
  },
  {
    uri: 'encre://objets', commande: 'objets.lister', entree: {},
    description:
      'Les objets nommés du canevas — ce qui est retouchable sans redessiner : ids, boîte en unités de ' +
      'cadre, calque et tags.',
  },
  {
    /**
     * ⚠️ **LE KIT NE PORTE PAS DE PALETTE, ET IL NE PORTE PAS LE PROMPT.**
     * `style.kit` rend `{ presets }`, rien d'autre (`src/api/commandes/style.ts`) —
     * annoncer ici une palette et un prompt ferait chercher au modèle deux
     * champs qui n'arriveront jamais, et une description qui ment coûte plus
     * cher qu'une description absente (leçon n°78). Le prompt du canevas se lit
     * dans `encre://document`, sous `promptCanevas`.
     */
    uri: 'encre://style', commande: 'style.kit', entree: {},
    description:
      'Le kit de style de ce canevas : les presets nommés (brosse, taille, couleur, opacité). ' +
      'Le prompt propre au canevas se lit dans encre://document, sous « promptCanevas ».',
  },
  {
    uri: 'encre://capture/vue', commande: 'vision.vue', entree: { ...OPTIONS_CAPTURE },
    description:
      'Ce que l’utilisateur regarde en ce moment, annoté : grille de 100 unités, graduations, noms d’objets.',
  },
]

/** L'URI de la documentation — lue sur DISQUE, pas par la façade. */
export const URI_DOC = 'encre://api'

export function listeRessources() {
  return [
    ...FIXES.map((r) => ({
      uri: r.uri,
      name: r.uri.replace('encre://', ''),
      description: `${r.description} (source : ${r.commande})`,
      mimeType: estCapture(r.uri) ? 'image/png' : 'application/json',
    })),
    {
      uri: URI_DOC,
      name: 'api',
      description:
        'La documentation complète de la façade : le cadre « mille », les erreurs, les plafonds, ' +
        'les profils de pression nommés et les surprises connues. À lire une fois avant de dessiner.',
      mimeType: 'text/markdown',
    },
  ]
}

export function gabaritsRessources() {
  return [{
    uriTemplate: 'encre://capture/repere/{id}',
    name: 'capture d’un repère',
    description:
      'Une image annotée du cadre d’un repère, SANS y naviguer. `id` vient de encre://reperes. ' +
      'C’est la façon de regarder un endroit précis du canevas sans déranger la vue de l’utilisateur.',
    mimeType: 'image/png',
  }]
}

/**
 * QUELLE COMMANDE LIT CETTE URI ? Rend `null` pour une URI inconnue — c'est
 * l'appelant qui décide du refus, pas ce fichier.
 *
 * ⚠️ **L'`id` EST JUGÉ PAR `estIdRepere`, ET PAR RIEN D'AUTRE.** Un
 * `encre://capture/repere/12abc` doit tomber en « URI inconnue », qui se lit,
 * plutôt qu'en `NaN` glissé jusqu'au schéma de la façade, qui se lit mal. La
 * règle vivait ici dans une expression régulière à elle ; elle est désormais
 * partagée avec l'invite `dessiner`, qui ne l'avait pas.
 *
 * @param {string} uri
 * @returns {{ commande: string, entree: object, mimeType: string } | null}
 */
export function planDeLecture(uri) {
  const fixe = FIXES.find((r) => r.uri === uri)
  if (fixe !== undefined) {
    return {
      commande: fixe.commande,
      entree: fixe.entree,
      mimeType: estCapture(uri) ? 'image/png' : 'application/json',
    }
  }
  if (uri.startsWith(PREFIXE_REPERE)) {
    const brut = uri.slice(PREFIXE_REPERE.length)
    if (!estIdRepere(brut)) return null
    return {
      commande: 'vision.capturer',
      entree: { cadre: { type: 'repere', id: Number(brut) }, ...OPTIONS_CAPTURE },
      mimeType: 'image/png',
    }
  }
  return null
}
