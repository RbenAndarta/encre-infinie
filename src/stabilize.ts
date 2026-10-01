/**
 * STABILISATION — calmer la main (vague 4, tranche 6).
 *
 * ═══ CE QUE DIT LA SOURCE, ET CE QUI DISTINGUE LES TROIS RÉGLAGES ═══
 *
 * Procreate en range TROIS sous « Stabilization »
 * (`docs/procreate-handbook/brushes.md:216-219`, repris et précisé dans
 * `interface-gestures.md:151-155`) :
 *
 * - **StreamLine Amount** — « lisse les tremblements (intensité réglable) ».
 *   NOUS L'AVONS DÉJÀ, et il n'est pas ici : c'est `BrushOptions.streamline`,
 *   consommé par perfect-freehand **À LA TESSELLATION** (`tessellate.ts:581`),
 *   donc rejoué à chaque recuisson de LOD. Un filtre à un pôle :
 *   `point = lerp(précédent, brut, s)` avec `s = 0,15 + (1 − streamline)·0,85`.
 * - **Stabilization Amount** — « moyennes glissantes ; plus haut = plus lisse,
 *   DÉPEND DE LA VITESSE » (« plus le trait est rapide, plus il est lissé »).
 * - **Motion Filtering Amount** — « stabilisation avancée supprimant les
 *   EXTRÉMITÉS de tremblement SANS MOYENNER, INDÉPENDANT DE LA VITESSE »
 *   (« supprime les extrémités du trait plutôt que de l'écraser vers le
 *   centre »). Plus **Expression**, qui « restaure l'expressivité des traits
 *   trop lissés » et n'a d'effet que si le filtrage est actif.
 *
 * Les deux nouveaux ne sont donc PAS deux dosages de la même chose : l'un
 * MOYENNE (et se règle sur la vitesse), l'autre ÉCRÊTE (et l'ignore). C'est ce
 * qui décide de leur implémentation ici — moyenne glissante d'un côté, ZONE
 * MORTE de l'autre.
 *
 * ═══ ORDRE DE LA CHAÎNE (la source ne le donne pas — choix argumenté) ═══
 *
 *   brut → écrêtage (Motion Filtering) → moyenne (Stabilization) → rangé,
 *   puis StreamLine à la tessellation, inchangé.
 *
 * L'écrêtage vient EN PREMIER parce que moyenner un tremblement ne l'enlève
 * pas : ça l'étale sur toute la fenêtre. On retire donc les excursions avant
 * qu'elles ne polluent la moyenne. Et le StreamLine reste en bout de chaîne
 * parce qu'il n'est pas à nous de le déplacer : il vit à la tessellation depuis
 * l'étape 1, et l'y arracher changerait tous les traits du monde.
 *
 * ═══ UNITÉS (leçon n°50) ═══
 *
 * Tout est en px ÉCRAN (`clientX/clientY`) : c'est la main qu'on stabilise, pas
 * le document. Un rayon d'écrêtage en px monde vaudrait mille fois plus au
 * dézoom et avalerait le dessin.
 *
 * ═══ NEUTRE = ZÉRO ═══
 *
 * Les deux réglages à 0 (le défaut de toutes les brosses) : `stabiliser` rend
 * le point d'entrée tel quel, sans rien calculer ni allouer. Un trait
 * bit-identique à celui d'avant la tranche.
 */

import { estOutilSelection, type BrushKind, type IdPerso } from './types'
import type { ToolKind } from './tools'
import { VITESSE_REF, avancerSuivi, nouveauSuivi, type Suivi } from './dynamics'

/** Une brosse PERSO (L1) a sa stabilisation, ouverte par `stabPerso` — hors du
 * témoin, donc toute lecture de table dit ce qu'elle fait d'une clef absente. */
export type CleStab = BrushKind | 'eraser' | IdPerso
/** Les clefs d'USINE — le témoin et `localStorage`. */
type CleUsine = BrushKind | 'eraser'

/**
 * ⚠️ **LA LISTE EST DÉRIVÉE D'UN TÉMOIN, PAS ÉCRITE À LA MAIN.** `Record<CleStab, true>`
 * ne compile pas si un membre s'ajoute à l'union sans être posé ici — c'est la
 * garde au TYPE de `types.ts` (`OUTILS_SELECTION`, leçon n°80), appliquée aux
 * NEUF sites de la famille « une liste plate de brosses » : les cinq modules de
 * réglage et les quatre de `tools.ts` (`CLES_PRESET`, la grille du popover, et
 * les deux boucles de persistance de l'effilage).
 *
 * Ce qu'elle empêche, précisément : une brosse ajoutée à `BrushKind` mais oubliée
 * dans cette liste **compile, se dessine, et perd ses trois réglages de stabilisation au rechargement** — le
 * compilateur n'aurait rien dit, et le défaut ne se voit qu'après un
 * rechargement, loin du diff qui l'a causé.
 *
 * Le `as` est sûr **tant que le littéral reste un littéral** : ce sont ses clefs
 * écrites une à une que le type contraint. Remplacer l'objet par une valeur
 * CALCULÉE (un `reduce`, un `fromEntries`) rendrait le `Record` satisfait sans
 * qu'aucune clef soit vérifiée, et la garde tomberait sans bruit. Même idiome que
 * `ajust.ts` (`Object.keys(AJUST_EFFETS) as AjustEffet[]`). L'ordre reste celui de
 * l'écriture, et aucun lecteur n'en dépend : les 3 usages de `CLES` de ce module
 * sont des `for … of` (comptés, pas supposés).
 */
const TOUTES: Record<CleUsine, true> = {
  pen: true,
  paint: true,
  tech: true,
  highlight: true,
  crayon: true,
  crayonGras: true,
  fusain: true,
  bille: true,
  plume: true,
  calligraphie: true,
  monoligne: true,
  traceur: true,
  marqueur: true,
  feutre: true,
  pinceauSouple: true,
  pinceauSec: true,
  aerographe: true,
  eraser: true,
}
const CLES = Object.keys(TOUTES) as CleUsine[]
const LS_KEY = 'encre-stabilisation-v1'

/** Bornes et PAS des trois curseurs — au modèle, même raison qu'en 4.5
 * (`DYN_DEF`) : la mémoire de brosse relit des valeurs et doit les ramener sur
 * la grille que le curseur sait afficher. */
export const STAB_DEF = { min: 0, max: 1, step: 0.05 }

/**
 * Rayon d'écrêtage maximal, en px écran (Motion Filtering à 100 %). Un
 * tremblement de main tient dans 1 à 3 px à main levée, davantage sur tablette
 * au bras tendu ; 8 px laisse de quoi effacer un vrai tremblement sans manger
 * les petits gestes voulus (une boucle de cursive fait plusieurs dizaines de
 * px). Calibrage de départ, à juger à la main — c'est ce que le gate tranche.
 */
const RAYON_MAX = 8
/**
 * Fenêtre maximale de la moyenne glissante, en échantillons (Stabilization à
 * 100 % et geste rapide). Le retard d'une moyenne à `n` termes vaut
 * `(n − 1)/2` échantillons : à 24 et 4,167 ms par échantillon au stylet (240 Hz),
 * environ 48 ms — franchement perceptible, et c'est BIEN le contrat de ce réglage
 * (échanger de la latence contre de la stabilité). Personne ne le paie sans
 * l'avoir demandé : le défaut est 0.
 */
const FENETRE_MAX = 24
/** Poids de la mise à jour de la direction de marche. 0,25 = une direction
 * établie en ~4 pas : assez vif pour suivre une courbe serrée, assez lent pour
 * qu'un tremblement isolé ne redéfinisse pas « l'avant ». */
const DIR_K = 0.25

interface Reglage {
  /** Moyenne glissante, dépendante de la vitesse. 0 = aucune. */
  stab: number
  /** Écrêtage des excursions, indépendant de la vitesse. 0 = aucun. */
  filtre: number
  /** Restitution d'expressivité, n'agit que si `filtre > 0`. */
  expression: number
}

function neuf(): Reglage {
  return { stab: 0, filtre: 0, expression: 0 }
}

/** Dérivée de `CLES` : valeur de départ uniforme, donc rien à décider par
 * brosse et rien à oublier (cf. la règle écrite dans `pressure.ts`). */
const parOutil = {} as Record<CleStab, Reglage>
for (const k of CLES) parOutil[k] = neuf()
let cleActive: CleStab | null = 'pen'
/** Réglage de l'outil courant, recopié pour que le chemin chaud n'indexe pas
 * un enregistrement par chaîne à chaque point. */
let stabActive = 0
let filtreActive = 0
let exprActive = 0
const abonnes: Array<() => void> = []
/**
 * Écriture DIFFÉRÉE au repos du geste — le motif de `pressure.ts`, qui écrit
 * au lâcher d'une poignée et pas à chaque pixel. Un curseur tiré émet un
 * `input` par pixel (jusqu'à ~120/s) : écrire là serait autant d'accès
 * synchrones au stockage pendant un geste. Les setters marquent SALE, et le
 * Studio vide la marque sur les points de repos (`change` d'un curseur, appui
 * d'un bouton, `window.blur`).
 */
let sale = false

// ═══════════════ l'état d'un geste ═══════════════

/**
 * État de filtrage — UN PAR CHEMIN DE TRACÉ (canvas, bloc d'essai), jamais
 * partagé : deux mains peuvent tracer sur le canvas pendant que le Studio
 * rejoue ses essais (leçon n°55). La FORMULE, elle, est unique.
 */
export interface EtatStab {
  /** Position écrêtée courante (sortie du Motion Filtering). */
  fx: number
  fy: number
  /** Direction de marche lissée (unitaire), et le nombre de pas qui l'ont
   * nourrie — 0 = pas encore de direction, donc rien à écrêter. */
  dirx: number
  diry: number
  dirN: number
  /** Anneau des positions écrêtées, pour la moyenne glissante. */
  ax: Float64Array
  ay: Float64Array
  /** Prochain emplacement d'écriture dans l'anneau, et nombre d'éléments. */
  tete: number
  n: number
  /** Suivi de vitesse, partagé en FORMULE avec la dynamique (4.5). */
  vit: Suivi
}

export function nouvelEtat(): EtatStab {
  return {
    fx: 0,
    fy: 0,
    dirx: 0,
    diry: 0,
    dirN: 0,
    ax: new Float64Array(FENETRE_MAX),
    ay: new Float64Array(FENETRE_MAX),
    tete: 0,
    n: 0,
    vit: nouveauSuivi(),
  }
}

/**
 * Point de sortie, RÉUTILISÉ d'un appel à l'autre : `stabiliser` est appelée une
 * fois par point ingéré et n'a aucune raison d'allouer.
 *
 * ⚠️ C'est la SEULE pièce partagée de ce module — tout le reste vit dans un
 * `EtatStab` par chemin de tracé. Personne ne doit en STOCKER la référence :
 * le prochain point l'écrase, et deux appelants qui la garderaient liraient la
 * position l'un de l'autre. On lit `.x`/`.y` tout de suite, on jette. Même
 * contrat que `tools.facets()`, pour la même raison.
 */
const sortie = { x: 0, y: 0 }

/**
 * Ouvre un geste au point de contact. Le premier point passe donc TOUJOURS
 * tel quel : c'est le « Tip Attachment » de Procreate, dont le handbook dit
 * qu'il est actif par défaut (« ON = le trait démarre au point de contact »).
 * Un trait qui démarrerait à la moyenne de ses premiers échantillons partirait
 * à côté de la pointe, ce que personne ne veut sur un canvas infini où l'on
 * vise un détail.
 */
export function debutStab(e: EtatStab, x: number, y: number, tMs: number): void {
  e.fx = x
  e.fy = y
  e.dirx = 0
  e.diry = 0
  e.dirN = 0
  e.tete = 0
  e.n = 0
  e.vit.x = x
  e.vit.y = y
  e.vit.t = tMs
  e.vit.v = 0
}

/**
 * Ferme le geste. Un booléen `ouvert` a existé ici et il ne servait à personne :
 * aucun point ne peut atteindre `stabiliser` hors d'un geste (le seul appelant
 * du canvas est `ingerer`, sous `drawing`, et le bloc d'essai rappelle
 * `debutStab` à chaque rejeu). Un drapeau que personne ne lit est pire
 * qu'aucun — il donne l'illusion d'une garde. On garde donc la SORTIE, mais on
 * lui fait tenir l'invariant qui compte : plus de geste, plus d'historique à
 * traîner (direction et fenêtre repartent de zéro).
 */
export function finStab(e: EtatStab): void {
  e.dirN = 0
  e.n = 0
}

/**
 * Filtre un point d'entrée. Rend un objet RÉUTILISÉ (cf. `sortie`).
 *
 * CHEMIN CHAUD — une fois par point ingéré (jusqu'à ~240/s, échantillons
 * coalescés compris). Sort sur deux comparaisons quand les deux réglages sont
 * neutres, et n'alloue jamais.
 */
export function stabiliser(
  e: EtatStab,
  x: number,
  y: number,
  tMs: number,
  stab: number,
  filtre: number,
  expr: number,
): { x: number; y: number } {
  if (stab === 0 && filtre === 0) {
    sortie.x = x
    sortie.y = y
    return sortie
  }
  let px = x
  let py = y
  if (filtre > 0) {
    /**
     * ZONE MORTE **LATÉRALE** — l'« écrêtage sans moyenne » de la source.
     *
     * On décompose l'écart brut↔filtré selon la DIRECTION DE MARCHE : la
     * composante LE LONG du tracé passe entière (aucun retard sur le geste
     * voulu), la composante TRAVERSIÈRE est écrêtée d'un rayon `R`. Un
     * tremblement, qui est par nature une oscillation perpendiculaire au
     * mouvement, disparaît donc tant qu'il tient dans `R`.
     *
     * CE QUE « SANS RETARD » VEUT DIRE EXACTEMENT, parce que la nuance compte :
     * le retard est nul **le long du mouvement** — sur une ligne, la pointe
     * colle au stylet au pixel près (mesuré). Il n'est pas nul **en travers** :
     * dans un virage, la trajectoire voulue sort latéralement de la zone morte
     * et se fait écrêter d'au plus `R` px, ce qui ARRONDIT les angles. Et le
     * temps que la direction de marche pivote (~10 échantillons à `DIR_K`
     * 0,25), l'écrêtage travaille encore sur l'ancienne direction. Un angle
     * droit tracé filtre à fond s'arrondit donc — c'est le prix, il est borné
     * par `R`, et il se voit au banc du coin.
     *
     * POURQUOI PAS UNE ZONE MORTE CIRCULAIRE, qui était ma première version :
     * mesurée, elle ne tient pas la promesse de la source. Un cercle ne sait
     * pas distinguer l'avancée voulue du tremblement — dès que le pas en avant
     * dépasse `R` (8,75 px par échantillon sur mon banc, contre R = 8), il
     * sort de la zone morte et entraîne le tremblement avec lui, au prorata.
     * Résultat : le résidu passait de 4 px à 1,93 px seulement, et surtout il
     * DÉPENDAIT DE LA VITESSE — exactement la propriété que le handbook donne
     * comme distinguant le Motion Filtering de la moyenne (« indépendant de la
     * vitesse »). La version latérale, elle, écrête la même chose quel que
     * soit le pas en avant.
     */
    const R = RAYON_MAX * filtre
    const dx = x - e.fx
    const dy = y - e.fy
    const avantX = e.fx
    const avantY = e.fy
    if (e.dirN === 0) {
      // Pas encore de direction (premier déplacement du geste) : on suit. Rien
      // à écrêter tant qu'on ignore ce qui est « en avant ».
      e.fx = x
      e.fy = y
    } else {
      const along = dx * e.dirx + dy * e.diry
      const cx = dx - along * e.dirx
      const cy = dy - along * e.diry
      const c = Math.sqrt(cx * cx + cy * cy)
      const k = c > R ? (c - R) / c : 0
      e.fx += along * e.dirx + cx * k
      e.fy += along * e.diry + cy * k
    }
    /**
     * Direction de marche lissée, tirée du déplacement du point **FILTRÉ** et
     * non du brut. C'est le point qui décide de tout, et je l'ai eu faux :
     * nourrie du brut, la direction oscille AVEC le tremblement, si bien qu'une
     * partie du tremblement se retrouve classée « en avant » (donc passe sans
     * écrêtage) pendant qu'une partie de l'avancée réelle est classée
     * « travers » (donc écrêtée). Mesuré sur un tremblement de ±2 px : le
     * résidu montait à **7,3 px crête-à-crête, soit PLUS que les 4 px
     * d'entrée** — le filtre amplifiait ce qu'il devait retirer, et d'autant
     * plus que son rayon était grand. Le chemin filtré, lui, est lisse par
     * construction : sa direction ne tremble pas, et la boucle se referme
     * proprement (plus le filtre écrête, plus la direction est propre).
     */
    const sx = e.fx - avantX
    const sy = e.fy - avantY
    const n = Math.sqrt(sx * sx + sy * sy)
    if (n > 1e-6) {
      const ux = sx / n
      const uy = sy / n
      if (e.dirN === 0) {
        e.dirx = ux
        e.diry = uy
      } else {
        e.dirx += (ux - e.dirx) * DIR_K
        e.diry += (uy - e.diry) * DIR_K
        const m = Math.sqrt(e.dirx * e.dirx + e.diry * e.diry)
        if (m > 1e-6) {
          e.dirx /= m
          e.diry /= m
        }
      }
      e.dirN++
    }
    px = e.fx
    py = e.fy
    if (expr > 0) {
      /**
       * EXPRESSION — mélange sec/humide vers le point BRUT. La source dit ce
       * que le réglage doit FAIRE (« restaurer l'expressivité ») mais ne donne
       * aucune formule ; celle-ci est le choix le plus simple qui rende
       * exactement la main à 100 %.
       *
       * DIVERGENCE ASSUMÉE, à dire plutôt qu'à cacher : le handbook note que
       * l'efficacité de l'Expression BAISSE quand le filtrage monte. Ici elle
       * ne baisse pas — à expression 1 le filtrage est annulé quel qu'il soit.
       * Sans formule de référence, je préfère un comportement qu'on peut
       * prédire à un comportement qui imite une phrase.
       */
      px += (x - px) * expr
      py += (y - py) * expr
    }
  }
  if (stab > 0) {
    // L'anneau reçoit la sortie de l'écrêtage : la moyenne travaille sur des
    // points déjà débarrassés de leurs excursions (cf. l'ordre de la chaîne).
    e.ax[e.tete] = px
    e.ay[e.tete] = py
    e.tete = (e.tete + 1) % FENETRE_MAX
    if (e.n < FENETRE_MAX) e.n++
    /**
     * Fenêtre proportionnelle à la VITESSE, comme la source le demande
     * (« plus le trait est rapide, plus il est lissé »). C'est cohérent avec le
     * geste : un tracé lent est déjà précis et n'a pas besoin qu'on lui ajoute
     * du retard, un tracé lancé tremble davantage et pardonne le retard.
     *
     * La vitesse se mesure sur la position **ÉCRÊTÉE** (`px, py`), pas sur la
     * brute — tranché par la mesure, pas par le goût. Un tremblement de ±2 px à
     * 240 Hz vaut à lui seul ~0,5 px/ms : sur un tracé LENT (0,3 px/ms), il
     * domine la vitesse brute et gonfle la fenêtre pour rien. Mesuré à filtre et
     * stabilisation pleins, résidu identique des deux côtés (0,82) mais retard
     * de **19,9 ms sur la vitesse brute contre 5,9 ms sur l'écrêtée** — 3,4 fois
     * moins, exactement dans le régime où la main est appliquée et où le retard
     * gêne le plus. À geste rapide les deux saturent et se rejoignent.
     *
     * On lit la sortie de l'ÉCRÊTAGE et non celle de la moyenne : une moyenne
     * qui se dimensionnerait sur sa propre sortie serait une boucle fermée.
     *
     * PORTÉE EXACTE DE CE GAIN, parce que `px, py` ont déjà traversé le mélange
     * d'Expression : il vaut PLEINEMENT à Expression 0 et décroît continûment
     * jusqu'à ZÉRO à Expression 100 %, où `px` vaut le point brut et où la
     * vitesse redevient donc la vitesse brute, tremblement compris. C'est
     * cohérent et non un oubli : l'Expression rend la main au trait, sa
     * nervosité comprise — on ne peut pas la rendre et la retenir à la fois.
     */
    const v = avancerSuivi(e.vit, px, py, tMs)
    const vn = v < 0 ? 0 : v >= VITESSE_REF ? 1 : v / VITESSE_REF
    let fen = 1 + Math.round((FENETRE_MAX - 1) * stab * vn)
    if (fen > e.n) fen = e.n
    if (fen > 1) {
      let sx = 0
      let sy = 0
      for (let i = 0; i < fen; i++) {
        const k = (e.tete - 1 - i + FENETRE_MAX * 2) % FENETRE_MAX
        sx += e.ax[k]!
        sy += e.ay[k]!
      }
      px = sx / fen
      py = sy / fen
    }
  }
  sortie.x = px
  sortie.y = py
  return sortie
}

// ——— l'état du CANVAS, et ses entrées de chemin chaud ———

const etatCanvas = nouvelEtat()

export function debutStabTrace(x: number, y: number, tMs: number): void {
  debutStab(etatCanvas, x, y, tMs)
}

export function finStabTrace(): void {
  finStab(etatCanvas)
}

export function stabiliserPoint(x: number, y: number, tMs: number): { x: number; y: number } {
  return stabiliser(etatCanvas, x, y, tMs, stabActive, filtreActive, exprActive)
}

/** Vrai quand l'outil courant ne stabilise rien : les appelants qui peuvent
 * éviter un travail entier (le bloc d'essai) s'en servent. */
export function stabilisationNeutre(): boolean {
  return stabActive === 0 && filtreActive === 0
}

// ═══════════════ modèle ═══════════════

export type CleReglage = 'stab' | 'filtre' | 'expression'

/**
 * CETTE FAMILLE EST-ELLE D'USINE ? — déclarée ICI, chez elle, et non par trois
 * comparaisons à zéro écrites chez l'appelant. L'invariant que ça installe :
 * **chaque famille de réglages dit elle-même si elle est d'usine**, donc le jour
 * où une brosse naîtra avec une stabilisation non nulle, il y aura UN endroit à
 * changer et il sera ici. C'est ce qui aurait rendu inécrivable le défaut de B2
 * (l'usine écrite au bon endroit, lue à un autre — comparée à zéro).
 */
export function stabEstUsine(): boolean {
  return reglage('stab') === 0 && reglage('filtre') === 0 && reglage('expression') === 0
}

export function reglage(k: CleReglage): number {
  if (cleActive === null) return 0
  return parOutil[cleActive]?.[k] ?? 0
}

export function stabilisationEditable(): boolean {
  return cleActive !== null
}

export function setReglage(k: CleReglage, v: number): void {
  if (cleActive === null) return
  const b = v < 0 ? 0 : v > 1 ? 1 : v
  const r = parOutil[cleActive]
  if (r === undefined) return
  r[k] = b
  rafraichirActif()
  for (const f of abonnes) f()
  sale = true
}

function rafraichirActif(): void {
  const r = cleActive === null ? null : (parOutil[cleActive] ?? null)
  stabActive = r === null ? 0 : r.stab
  filtreActive = r === null ? 0 : r.filtre
  exprActive = r === null ? 0 : r.expression
}

/** L'outil courant a changé — même règle qu'en 4.4 et 4.5. */
export function setStabTool(kind: ToolKind): void {
  // Cf. `setPressureTool` : outil qui désigne ⇒ pas de brosse, pas de réglage.
  cleActive = estOutilSelection(kind) ? null : kind
  rafraichirActif()
}

/** OUVRE (`[stab, filtre, expression]`) ou FERME (`null`) la stabilisation d'une
 * brosse PERSO (L1) — même contrat que `courbePerso` : bornée, recopiée, jamais
 * écrite dans `localStorage` (elle voyage avec la définition de la brosse). */
export function stabPerso(cle: IdPerso, v: readonly [number, number, number] | null): void {
  const b = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : Number.isFinite(x) ? x : 0)
  if (v === null) delete parOutil[cle]
  else parOutil[cle] = { stab: b(v[0]), filtre: b(v[1]), expression: b(v[2]) }
  if (cle === cleActive) rafraichirActif()
}

export function onStabChange(fn: () => void): void {
  abonnes.push(fn)
}

/** Période d'échantillonnage de référence, en ms — un stylet à 240 Hz, DÉRIVÉE
 * de la cadence et non arrondie à 4 (c'est 4,167 ms : arrondir sous-estimait le
 * retard annoncé de 4 %). Elle n'entre QUE dans l'affichage : convertir un
 * retard exprimé en échantillons (sa vraie unité) en pixels demande de nommer
 * une cadence, et l'affichage la nomme. */
const HZ_REF = 240
const DT_REF_MS = 1000 / HZ_REF

/**
 * Ce que les réglages courants COÛTENT en retard, pour l'annoncer avant qu'on
 * le paie. Calculé ici et pas dans le panneau : c'est la même algèbre que
 * `stabiliser`, et deux exemplaires divergeraient (leçon n°60 — la première
 * version de cet affichage était fausse aux deux vitesses à la fois, parce
 * qu'elle dimensionnait la fenêtre à une vitesse et la convertissait à une
 * autre).
 *
 * Les deux termes ne sont PAS de même nature, et l'affichage doit le dire :
 * - `travers` : le retard du filtre est nul LE LONG du mouvement ; il ne se
 *   manifeste qu'EN TRAVERS, donc dans les virages, et il vaut au plus le
 *   rayon d'écrêtage. Aucune vitesse n'entre dans ce chiffre — c'est la
 *   propriété définissante du Motion Filtering ;
 * - `echantillons` : le retard de la moyenne est un vrai retard permanent, en
 *   échantillons, à la VITESSE DE RÉFÉRENCE (au-delà la fenêtre sature, en
 *   deçà elle rétrécit).
 */
export function retardEstime(): { travers: number; echantillons: number; px: number; hz: number } {
  const travers = RAYON_MAX * filtreActive * (1 - exprActive)
  const fen = 1 + Math.round((FENETRE_MAX - 1) * stabActive)
  const echantillons = (fen - 1) / 2
  return {
    travers: +travers.toFixed(1),
    echantillons,
    px: +(echantillons * VITESSE_REF * DT_REF_MS).toFixed(0),
    hz: HZ_REF,
  }
}

// ═══════════════ persistance (réglage d'ENTRÉE) ═══════════════

export function enregistrer(): void {
  if (!sale) return
  sale = false
  try {
    const o: Record<string, number[]> = {}
    for (const k of CLES) {
      const r = parOutil[k]
      if (r.stab !== 0 || r.filtre !== 0 || r.expression !== 0) o[k] = [r.stab, r.filtre, r.expression]
    }
    localStorage.setItem(LS_KEY, JSON.stringify({ v: 1, outils: o }))
  } catch {
    // navigation privée, quota : le réglage vit le temps de la session
  }
}

function charger(): void {
  try {
    const brut = localStorage.getItem(LS_KEY)
    if (brut === null) return
    const o = JSON.parse(brut) as { outils?: Record<string, unknown> }
    if (o.outils === undefined || o.outils === null) return
    for (const k of CLES) {
      const t = o.outils[k]
      // Relecture DÉFENSIVE, même règle qu'en 4.4/4.5 : tout ce qui n'est pas
      // un triplet du domaine retombe à neutre. Un stockage corrompu ne doit
      // pas déformer le geste sans que rien ne l'explique.
      if (!Array.isArray(t) || t.length !== 3) continue
      const v = t.map(Number)
      if (v.some((x) => !Number.isFinite(x) || x < 0 || x > 1)) continue
      parOutil[k] = { stab: v[0]!, filtre: v[1]!, expression: v[2]! }
    }
  } catch {
    // JSON invalide : on garde les neutres
  }
}

charger()
setStabTool('pen')

// ═══════════════ auto-test (banc) ═══════════════

/**
 * Preuve DANS le code des propriétés dont dépend la non-régression, et de la
 * sémantique de parité. Exposé en `__encre.stabilisation()`.
 *
 * La sonde travaille sur SON PROPRE état : elle ne peut pas fausser un trait en
 * cours (leçon n°46, et la remarque S3 de la garde sur la 4.4).
 */
export function stabilizeSelfTest(): {
  neutre: boolean
  reglages: { stab: number; filtre: number; expression: number }
  /** Le neutre rend-il le point d'entrée, à l'identique, sur 200 points ? */
  neutreRendLEntree: boolean
  /** Amplitude résiduelle d'un tremblement de ±2 px, filtre à 100 % puis 50 %. */
  tremblementResiduel: { brut: number; filtre100: number; filtre50: number; stab100: number }
  /** Retard LE LONG du mouvement, en px, sur une ligne droite (2 px/ms). Ce
   * n'est pas tout le retard : cf. `arrondiCoin`. */
  retardEnLigne: { filtre100: number; stab100: number }
  /** Écart maximal au coin idéal sur un angle DROIT, filtre à 100 % : le
   * retard « en travers », celui que la ligne droite ne peut pas montrer. */
  arrondiCoin: { filtre100: number; neutre: number }
  rayonMax: number
  fenetreMax: number
} {
  const e = nouvelEtat()
  /** Rejoue une trajectoire et rend l'amplitude crête-à-crête en y. */
  const amplitude = (stab: number, filtre: number, expr: number): number => {
    debutStab(e, 0, 0, 0)
    let min = Infinity
    let max = -Infinity
    for (let i = 1; i <= 200; i++) {
      // avance régulière en x + tremblement ±2 px à haute fréquence en y
      const s = stabiliser(e, i * 4, i % 2 === 0 ? 2 : -2, i * 4, stab, filtre, expr)
      if (i > 60) {
        if (s.y < min) min = s.y
        if (s.y > max) max = s.y
      }
    }
    return +(max - min).toFixed(3)
  }
  /** Retard en px sur une ligne droite à vitesse constante. */
  const retard = (stab: number, filtre: number): number => {
    debutStab(e, 0, 0, 0)
    let dernier = 0
    let brut = 0
    for (let i = 1; i <= 200; i++) {
      brut = i * 8 // 8 px par échantillon = 2 px/ms à 4 ms
      dernier = stabiliser(e, brut, 0, i * 4, stab, filtre, 0).x
    }
    return +(brut - dernier).toFixed(2)
  }
  /**
   * ÉCART AU COIN — un angle droit tracé à `filtre`, mesuré par la distance
   * maximale entre les points rendus et le coin idéal. C'est la grandeur que la
   * ligne droite ne peut PAS montrer : le retard du filtre est nul le long du
   * mouvement, il n'existe qu'en travers, donc il ne se voit que là où la
   * trajectoire tourne.
   */
  const coin = (filtre: number): number => {
    debutStab(e, 0, 0, 0)
    let pire = 0
    // 60 px vers la droite, puis 60 px vers le bas — 8 px par échantillon.
    for (let i = 1; i <= 8; i++) stabiliser(e, i * 8, 0, i * 4, 0, filtre, 0)
    for (let i = 1; i <= 8; i++) {
      const s = stabiliser(e, 64, i * 8, (8 + i) * 4, 0, filtre, 0)
      // distance au coin idéal (64, 0) → (64, y) : l'écart est en x
      const d = Math.abs(s.x - 64)
      if (d > pire) pire = d
    }
    return +pire.toFixed(2)
  }
  debutStab(e, 0, 0, 0)
  let neutreRendLEntree = true
  for (let i = 1; i <= 200; i++) {
    const s = stabiliser(e, i * 3.7, Math.sin(i) * 5, i * 4, 0, 0, 0)
    if (s.x !== i * 3.7 || s.y !== Math.sin(i) * 5) neutreRendLEntree = false
  }
  return {
    neutre: stabActive === 0 && filtreActive === 0,
    reglages: { stab: stabActive, filtre: filtreActive, expression: exprActive },
    neutreRendLEntree,
    tremblementResiduel: {
      brut: amplitude(0, 0, 0),
      filtre100: amplitude(0, 1, 0),
      filtre50: amplitude(0, 0.5, 0),
      stab100: amplitude(1, 0, 0),
    },
    retardEnLigne: { filtre100: retard(0, 1), stab100: retard(1, 0) },
    arrondiCoin: { filtre100: coin(1), neutre: coin(0) },
    rayonMax: RAYON_MAX,
    fenetreMax: FENETRE_MAX,
  }
}
