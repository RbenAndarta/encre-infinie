import { BORNES_STYLE, BROSSES, MOTIF_HEX, erreur } from './schema'
import type { ApiHote, BrushOptions } from './hote'

export interface Preset {
  brosse: string
  taille: number
  couleur: string
  opacite: number
}

/**
 * ⚠️ PAS DE `palette` ICI, ET C'EST UN RETRAIT ASSUMÉ. Le champ existait, il
 * était relu du disque, sérialisé, rendu par `style.kit` et par
 * `document.infos` — et AUCUNE commande ne l'écrivait jamais. Il valait donc
 * `[]` en permanence : un modèle y aurait lu une donnée vivante et vide,
 * c'est-à-dire « ce canevas n'a pas de couleurs », alors que la façade ne sait
 * simplement pas répondre à la question (leçon n°48 — ce qu'on affirme se
 * prouve, et une sortie toujours vide n'affirme rien). Une clé `palette`
 * présente dans un vieux `.encre` est TOLÉRÉE et ignorée en silence : elle
 * n'est pas une erreur du dessinateur, et l'avertir d'un champ qu'il n'a jamais
 * rempli ne l'aiderait pas.
 */
export interface Kit {
  presets: Record<string, Preset>
  prompt: string
}

/**
 * ⚠️ `Object.create(null)` ET NON `{}` — LA TABLE DES PRESETS EST UN
 * DICTIONNAIRE, PAS UN OBJET.
 *
 * Les noms de presets viennent du modèle. Sur un objet ordinaire,
 * `style.definir { nom: "__proto__" }` n'écrit pas une entrée : il remplace le
 * prototype, répond « ok », et le preset n'existe pas — pendant que
 * `style.oublier` le trouve indéfiniment et que `style: "constructor"` rend un
 * message qui parle d'une fonction héritée. C'est la classe de trou que la T4 a
 * fermée dans la validation (les `Map`, la note d'`api.aide`), et une table
 * indexée par des noms libres la rouvre. Sans prototype, une clef est une clef.
 */
export function kitVide(): Kit {
  return { presets: Object.create(null) as Record<string, Preset>, prompt: '' }
}

/** Ce nom désigne-t-il un preset RÉELLEMENT défini ? `Object.hasOwn` et non une
 * lecture nue : la garde vaut même si un kit venait d'ailleurs qu'ici. */
export function aPreset(kit: Kit, nom: string): boolean {
  return Object.hasOwn(kit.presets, nom)
}

const borner = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v)
const BROSSES_CONNUES = new Set<string>(BROSSES)

/** Le plafond du prompt du canevas, LU chez le schéma — la relecture d'une méta
 * trafiquée ne passe par aucun schéma et doit pourtant appliquer la même borne
 * que l'entrée. */
export const PROMPT_MAX = BORNES_STYLE.prompt.max

const HEX = new RegExp(MOTIF_HEX)

/** Le plafond du NOM d'un preset — celui du schéma, LU chez lui. */
const NOM_MAX = BORNES_STYLE.nom.max

/**
 * COMBIEN DE PRESETS UN KIT PORTE — et c'est un plafond, pas une suggestion.
 *
 * ⚠️ IL N'Y EN AVAIT AUCUN. `style.definir` écrit une clef dans un objet et
 * range le kit entier à chaque appel : mille appels faisaient mille presets,
 * un kit sérialisé de plusieurs dizaines de kilooctets réécrit à CHAQUE
 * autosave, et une méta qui grossit sans borne dans un document qu'on ne peut
 * plus alléger que preset par preset. Rien n'y refusait, donc rien ne le
 * disait.
 *
 * 64 : c'est l'ordre de grandeur des autres plafonds de collection de la façade
 * (64 calques, 64 chemins par appel, 64 côtés d'un polygone), et très au-delà de
 * ce qu'un canevas nomme — une palette de dessinateur tient en une douzaine de
 * styles. Un kit qui le dépasse ne décrit plus une intention, il accumule.
 *
 * ⚠️ IL S'APPLIQUE AUX DEUX PORTES, comme les bornes de champ : `style.definir`
 * refuse en le NOMMANT, et `chargerKit` — la relecture d'une méta qui ne passe
 * par aucun schéma — coupe au même chiffre en le disant dans la console. Une
 * seule borne, deux portes (le motif de `NOM_MAX` et de `PROMPT_MAX`).
 */
export const PRESETS_MAX = 64

/**
 * REMET LE KIT DANS L'ÉTAT DU DOCUMENT OUVERT — appelée par la façade à chaque
 * bascule de document, repérée par le jeton (`ApiHote.jetonDocument`).
 *
 * RELECTURE DÉFENSIVE, CHAMP PAR CHAMP, ET PAR LES MÊMES BORNES QUE L'ÉCRITURE
 * — même doctrine que `RegistreObjets.charger` et que `SavedStroke.nd` : une
 * méta illisible ne doit jamais empêcher un document de s'ouvrir, et un preset
 * dont la taille serait devenue `NaN` sur le disque ne doit pas poser un trait
 * de largeur inconnue. Le preset fautif est NOMMÉ dans la console et son champ
 * remplacé par sa valeur d'usine ; on n'expulse pas le dessinateur pour la
 * ligne oubliée d'un développeur (leçon n°80).
 *
 * ⚠️ ELLE MUTE le kit au lieu d'en rendre un neuf : la façade en a distribué la
 * référence aux commandes de dessin, et remplacer l'objet laisserait celles-ci
 * lire l'ancien.
 *
 * ⚠️ ELLE COMMENCE PAR VIDER, INCONDITIONNELLEMENT. Ce qu'un document neuf doit
 * hériter du précédent est RIEN : les presets d'un canevas désignent son style,
 * pas celui du suivant.
 */
export function chargerKit(kit: Kit, brutStyle: unknown, brutPrompt: unknown): void {
  kit.presets = Object.create(null) as Record<string, Preset>
  kit.prompt = typeof brutPrompt === 'string' ? brutPrompt.slice(0, PROMPT_MAX) : ''
  if (typeof brutStyle !== 'object' || brutStyle === null) return
  const src = brutStyle as { v?: unknown; presets?: unknown }
  /**
   * ⚠️ LE NUMÉRO DE FORME EST RELU, sinon il ne sert à rien. `serialiserKit`
   * écrit `v: 1` pour qu'une relecture future sache ce qu'elle lit : ne jamais
   * le regarder ferait interpréter une forme 2 avec les règles de la 1 — des
   * champs lus de travers, en silence. Une forme inconnue laisse le kit VIDE et
   * le DIT : mieux vaut un canevas sans presets qu'un canevas aux presets faux.
   */
  if (src.v !== 1) {
    console.warn(`[encre] style : forme de kit inconnue (v = ${String(src.v)}) — kit ignoré`)
    return
  }
  // Une `palette` écrite par une version antérieure est LUE ET JETÉE ici, sans
  // un mot : voir la note de `Kit`. Elle n'empêche pas le reste du kit d'ouvrir.
  if (typeof src.presets !== 'object' || src.presets === null) return
  let ignores = 0
  let repares = 0
  let ecrases = 0
  let trop = 0
  for (const [nom, brut] of Object.entries(src.presets as Record<string, unknown>)) {
    if (typeof brut !== 'object' || brut === null) {
      ignores++
      continue
    }
    const p = brut as Record<string, unknown>
    /**
     * ⚠️ LES MÊMES BORNES QUE LE SCHÉMA, LUES CHEZ LUI. Un `brosse: "bidon"`
     * relu tel quel descend jusqu'à `brushParams`, qui jette : la façade rendrait
     * alors `interne` — « j'ai un bug » — pour un problème de DONNÉES, et le
     * dessinateur n'aurait aucun moyen de savoir quel preset corriger. Les
     * nombres sont CLAMPÉS et la brosse retombe à l'usine, en le disant.
     */
    const taille = typeof p.taille === 'number' && Number.isFinite(p.taille)
      ? borner(p.taille, BORNES_STYLE.taille.min, BORNES_STYLE.taille.max) : 6
    const opacite = typeof p.opacite === 'number' && Number.isFinite(p.opacite)
      ? borner(p.opacite, BORNES_STYLE.opacite.min, BORNES_STYLE.opacite.max) : 1
    const couleur = typeof p.couleur === 'string' && HEX.test(p.couleur) ? p.couleur : '#000000'
    /**
     * Une brosse d'usine, OU un nom de brosse PERSO (L2a) — gardé tel quel : la
     * bibliothèque perso se charge APRÈS le document (et vit sur l'appareil, pas
     * dans le fichier), son existence ne peut donc se juger qu'à l'USAGE, où
     * `profilDuStyle` refuse « inconnu » en nommant les brosses connues. Ce qui
     * n'est pas un texte plausible retombe à l'usine, comme avant.
     */
    const brosse = typeof p.brosse === 'string' && (BROSSES_CONNUES.has(p.brosse) || (p.brosse.length > 0 && p.brosse.length <= BORNES_STYLE.nom.max))
      ? p.brosse : 'pen'
    if (taille !== p.taille || opacite !== p.opacite || couleur !== p.couleur || brosse !== p.brosse) repares++
    /**
     * ⚠️ LA TRONCATURE PEUT FAIRE COLLISION, ET ELLE SE COMPTE. Deux noms de
     * plus de 64 caractères qui partagent leur préfixe deviennent la MÊME clef :
     * le second écrase le premier. C'est rare et sans gravité — le kit reste
     * cohérent — mais un preset qui disparaît sans un mot est exactement ce que
     * cette relecture existe pour ne plus faire (n°64).
     */
    const clef = nom.slice(0, NOM_MAX)
    if (Object.hasOwn(kit.presets, clef)) ecrases++
    // LE PLAFOND VAUT AUSSI À LA RELECTURE : une méta écrite par une version
    // sans borne, ou trafiquée, ne doit pas rentrer par la porte de derrière ce
    // que `style.definir` refuse à l'entrée.
    if (!Object.hasOwn(kit.presets, clef) && Object.keys(kit.presets).length >= PRESETS_MAX) {
      trop++
      continue
    }
    kit.presets[clef] = { brosse, taille, couleur, opacite }
  }
  // UN SEUL avertissement pour tout le chargement, comme le registre d'objets :
  // une méta trafiquée de mille entrées ne doit pas produire mille lignes.
  if (ignores > 0 || repares > 0 || ecrases > 0 || trop > 0) {
    console.warn(
      `[encre] style : ${ignores} preset(s) ignoré(s), ${repares} champ(s) remis à l’usine,` +
      ` ${ecrases} nom(s) écrasé(s) par troncature à ${NOM_MAX} caractères,` +
      ` ${trop} au-delà du plafond de ${PRESETS_MAX}`)
  }
}

/**
 * CE QUI PART SUR LE DISQUE. `v` est le numéro de FORME, pas une date : une
 * relecture future saura ce qu'elle lit sans le deviner (motif de
 * `RegistreObjets.serialiser`).
 *
 * ⚠️ LE PROMPT N'EST PAS DEDANS : il a sa propre clef de méta
 * (`promptCanevas`), parce qu'un prompt de plusieurs milliers de caractères
 * réécrit à chaque frappe n'a pas à faire repartir tout le kit avec lui.
 */
export function serialiserKit(kit: Kit): { v: 1; presets: Record<string, Preset> } {
  return { v: 1, presets: { ...kit.presets } }
}

/**
 * DE CE QUE LE MODÈLE ÉCRIT À CE QUE LE MOTEUR MANGE.
 *
 * Deux façons de dire le même profil : un nom de preset (`style: "trait-fin"`)
 * ou les quatre paramètres. Le preset gagne, et les paramètres explicites le
 * SURCHARGENT champ par champ — c'est ce qui permet « le trait fin, mais en
 * rouge » sans définir un second preset.
 *
 * ⚠️ `simulatePressure: false`, TOUJOURS, et ce n'est pas un détail. La
 * pression simulée est une heuristique VITESSE→largeur (leçon n°56) : elle
 * relit un accumulateur que seul un geste humain alimente. Un chemin posé par
 * l'API n'a pas de vitesse ; la laisser active donnerait des largeurs tirées
 * du néant. Le troisième canal des points porte le profil demandé, et rien
 * d'autre ne décide de la largeur.
 *
 * ⚠️ LES FUSEAUX SUIVENT LA TAILLE. `taperStart`/`taperEnd` de `brushParams`
 * sont en px de dessin, calibrés sur la taille par défaut de la brosse. Poser
 * `size` sans les remettre à l'échelle donnerait à une plume de 40 unités le
 * fuseau d'une plume de 6. On met à l'échelle le FUSEAU (une longueur), jamais
 * `size` (qui sert aussi de seuil et de dénominateur — leçon n°60).
 */
export function profilDuStyle(
  kit: Kit,
  e: { style?: string; brosse?: string; taille?: number; couleur?: string; opacite?: number },
  hote: ApiHote,
): { brosse: BrushOptions; couleur: string; alpha: number } {
  let base: Preset | null = null
  if (e.style !== undefined) {
    // `hasOwn` et non une lecture nue : sans lui, `style: "constructor"` sur un
    // kit à prototype rendrait une fonction héritée au lieu du refus attendu.
    const p = aPreset(kit, e.style) ? kit.presets[e.style] : undefined
    if (p === undefined) {
      throw erreur('inconnu',
        `style : preset « ${e.style} » inconnu — définis-le avec style.definir. Connus : ${Object.keys(kit.presets).join(', ') || '(aucun)'}`)
    }
    base = p
  }
  const nomBrosse = e.brosse ?? base?.brosse
  const taille = e.taille ?? base?.taille
  const couleur = e.couleur ?? base?.couleur
  const opacite = e.opacite ?? base?.opacite ?? 1
  if (nomBrosse === undefined || taille === undefined || couleur === undefined) {
    throw erreur('entree-invalide',
      'style : donne un preset (`style`) ou les trois paramètres `brosse`, `taille` et `couleur`')
  }
  // UNE brosse d'usine, ou une brosse perso par son nom (L2a) : résolue ICI, avant
  // le moteur — une brosse inconnue est un refus NOMMÉ, jamais un `interne`.
  const id = hote.resoudreBrosse(nomBrosse)
  if (typeof id !== 'string') throw erreur('inconnu', `brosse : ${id.refus}`)
  const p = hote.profilBrosse(id)
  /**
   * LE FACTEUR EST SANS UNITÉ : `taille` (unités de cadre = px de dessin) sur
   * `p.geo.size` (px de dessin, la taille calibrée de la brosse). Il ne
   * multiplie QUE des longueurs de fuseau, jamais `size`, qui reçoit la
   * demande telle quelle.
   */
  const facteur = taille / p.geo.size
  const brosse: BrushOptions = {
    ...p.geo,
    size: taille,
    simulatePressure: false,
    ...(p.geo.taperStart === undefined ? {} : { taperStart: p.geo.taperStart * facteur }),
    ...(p.geo.taperEnd === undefined ? {} : { taperEnd: p.geo.taperEnd * facteur }),
  }
  return { brosse, couleur, alpha: opacite }
}
