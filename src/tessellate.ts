import { getStrokePoints } from 'perfect-freehand'

/**
 * Tessellation d'un trait en triangles : lissage spline de la ligne centrale
 * (courbes quadratiques par points milieux, subdivision adaptative à l'angle),
 * puis un quad par segment + des disques ronds aux extrémités et dans les
 * virages serrés (joints). L'auto-intersection (zigzags, boucles, gribouillis)
 * ne produit que du recouvrement opaque — jamais de zones parasites remplies.
 *
 * Buffers scratch réutilisés entre les appels : zéro allocation en régime
 * établi pendant le dessin.
 */

export interface BrushOptions {
  size: number
  thinning: number
  streamline: number
  simulatePressure: boolean
  /** Rayon plancher (défaut 0,35). À mettre à l'échelle pour le Thickness Lock. */
  minRadius?: number
  /**
   * Facteur de zoom apparent (zoom courant / zoom de dessin, défaut 1).
   * Augmente le nombre de segments des disques et la finesse de la spline
   * pour que les bords restent ronds quand on zoome sur le trait (LOD).
   */
  detail?: number
  /** Fuseau du début de trait (px de dessin) — la largeur monte de 0 à plein. */
  taperStart?: number
  /** Fuseau de fin de trait (px de dessin) — la largeur redescend vers 0. */
  taperEnd?: number
  /**
   * Épaisseur RÉSIDUELLE au bout du fuseau, en fraction du rayon plein (le
   * « Tip » de Procreate ; défaut 0 = la pointe va à zéro, comportement
   * historique). La rampe part de cette fraction au lieu de partir de rien :
   * un trait effilé garde alors une amorce visible au lieu de naître d'un
   * cheveu, ce que demande un tracé à la plume large.
   */
  taperTip?: number
  /** Embout : 'round' (défaut) ou 'flat' (rectangulaire, façon marqueur). */
  tip?: 'round' | 'flat'
  /**
   * Ce bout est-il une VRAIE extrémité de tracé (défaut) ou une COUPURE ?
   * Ne concerne que l'embout `flat`, qui traite une extrémité en supprimant
   * son disque et en prolongeant le quad en cap carré. À une coupure, ce
   * traitement laisse une COUTURE : le disque qui existait au point de
   * jonction disparaît des DEUX côtés, et le surligneur y perd ~35 d'alpha
   * sur ~24 px (mesuré, linéaire en nombre de coupures). Un bout coupé garde
   * donc son disque et ne reçoit pas de cap : les deux morceaux se raccordent
   * exactement comme le tracé d'origine. Même esprit que le fuseau, que le
   * bakage du rayon (point 3) neutralise déjà.
   *
   * Sous `netCut` (T20), un bout coupé est en plus TRANCHÉ : voir ci-dessous.
   */
  capStart?: boolean
  capEnd?: boolean
  /**
   * TRANCHAGE NET des bouts coupés (vague 6, T20 — demande de Reda au test du
   * cutter, 2026-07-27 : « une lame ne laisse pas un bout arrondi »).
   *
   * Décidé au RENDU et jamais persisté : c'est `tessOptionsFor` — et le callback
   * de recuisson LOD, son jumeau (leçon n°66) — qui le pose, à partir de
   * l'opacité du trait. Réservé à l'encre OPAQUE, et c'est le MUR n°4 du plan de
   * vague : sur du translucide, trancher la géométrie fait apparaître à
   * l'intérieur du ruban des arêtes à couverture partielle qui se lisent comme
   * une perte d'encre — la coupe EN PLACE devient une couture claire (mesuré le
   * 2026-07-27 : 1 264 px différents et un creux de 250 → 184 dans la colonne de
   * coupure, contre 155 px et aucun creux sans tranchage ; trois variantes
   * écrites, aucune ne referme). Un bout coupé translucide garde donc son
   * disque, donc son arrondi, et sa géométrie est celle d'avant ce diff à la
   * ligne près — limite CONNUE, arbitrage de Reda en attente.
   */
  netCut?: boolean
  /**
   * LE PLAN DE COUPE VOYAGE AVEC LE MORCEAU (découpe transverse) — direction du
   * tracé PARENT au point exact où il a été tranché, en px de DESSIN et dans le
   * repère LOCAL du morceau, celui de `points`.
   *
   * Sans elle, le bloc `netCut` DEVINE la normale de son plan sur le premier
   * (resp. dernier) segment BRUT du morceau. Sur un morceau LONGITUDINAL ce
   * segment suit la ligne centrale du parent et la devinette tombe juste. Sur un
   * ruban TRANSVERSE elle est fausse : le premier point est le point de
   * frontière bissecté, décalé LATÉRALEMENT de `mid · r`, donc le premier
   * segment part en biais — mesuré −64° sur un trait HORIZONTAL. Le plan ne fait
   * alors plus face à l'embout, `clampS`/`clampE` ne rabattent presque rien, et
   * les disques des sub-points suivants reforment le bout ROND que la leçon n°65
   * dit qu'on ne peut retirer qu'en TRANCHANT (mesuré : +481 px d'encre, +7,7 %
   * de la surface prise, entièrement en deux croissants aux deux bouts).
   *
   * ⚠️ C'est de la GÉOMÉTRIE du morceau, pas une décision de la frame : ces deux
   * champs sont donc PERSISTÉS — contrairement à `netCut`, qui est du RENDU et
   * que `tessOptionsFor` dérive de l'opacité à chaque tessellation. Corollaire :
   * ils vivent dans un repère que `applyXformToStroke` RÉÉCRIT, donc ils tournent
   * (et se mirroitent) avec le morceau, sinon une rotation rouvrirait l'arrondi
   * en silence.
   *
   * Convention, la MÊME pour les deux bouts : le vecteur pointe dans le SENS DU
   * TRACÉ. `cutEndDir` n'est pas retourné ici — le bloc `netCut` le retourne
   * lui-même, exactement comme il retournait `rawX[n−1] − rawX[n−2]`. Ni la
   * norme ni la finitude ne sont supposées : une direction dégénérée fait
   * retomber sur la devinette d'avant, AU BIT.
   */
  cutStartDir?: [number, number]
  cutEndDir?: [number, number]
  /**
   * Le 3e canal des points est le RAYON (px de dessin, échelle 1), et non la
   * pression : les points SONT la ligne centrale. La passe 1 les prend tels
   * quels — ni streamline, ni pression, ni fuseau (cf. `bakeRadius`).
   */
  bakedRadius?: boolean
  /**
   * Multiplicateur du rayon baké (Thickness Lock). Sur le chemin normal, la
   * mise à l'échelle passe par `size` et `minRadius` ; un rayon baké, lui, est
   * déjà calculé — c'est ici qu'on le remet à l'échelle. Défaut 1.
   */
  radiusScale?: number
  /**
   * GRAIN « Texturized » (8.9) : 0 = aucun (le défaut de toutes les brosses),
   * 1 = l'encre est entièrement modulée par la texture de grain.
   *
   * Il vit dans `BrushOptions` — donc sur le trait, donc PERSISTÉ — et non dans
   * les options de RENDU comme `netCut` ou `detail` : c'est une propriété de la
   * brosse qui a servi, pas une décision de la frame. Un trait grainé le reste,
   * même si l'on change de brosse ensuite.
   *
   * Le tessellateur ne le lit PAS : la géométrie d'un trait grainé est
   * exactement celle d'un trait lisse. Le champ voyage ici parce que c'est le
   * sac que le trait porte déjà jusqu'au chunk, où le shader le consomme.
   */
  grain?: number
  /**
   * GÉOMÉTRIE EXACTE (constat n°18) : la ligne centrale est celle des points
   * rangés, sans lissage spline. `smoothCenterline` est écrit pour un tracé À
   * MAIN LEVÉE — chaque sommet intérieur y devient le point de CONTRÔLE d'une
   * quadratique, donc n'est plus SUR la courbe. Sur un contour de glyphe, dont
   * les sommets sont la lettre elle-même, ça coupe les angles du E, du L et du
   * V (9 px de dessin mesurés à 200 px de corps, contre 0,004 px de tolérance
   * d'aplatissement de la fonte).
   *
   * Il vit dans `BrushOptions`, comme `grain` : c'est une propriété de ce qui a
   * produit les points, pas une décision de la frame — donc persisté, propagé
   * par `tessOptionsFor` et conservé par `bakedBrush` (un morceau de texte
   * DÉCOUPÉ reste exact, comme son parent).
   *
   * ⚠️ DISTINCT de `bakedRadius`, et ça n'est pas un doublon : tous les
   * morceaux découpés portent `bakedRadius`, et ils doivent continuer de se
   * lisser EXACTEMENT comme leur parent intact — les en dispenser rouvrirait la
   * leçon n°56 (un morceau qui diverge de l'original). Ce drapeau-ci est propre
   * à ce dont la géométrie est DÉJÀ la vérité.
   */
  exactCenterline?: boolean
}

export interface StrokeGeometry {
  /** Buffers partagés : ne lire que les `vertexCount * 2` / `indexCount` premiers éléments. */
  positions: Float32Array
  uvs: Float32Array
  indices: Uint32Array
  vertexCount: number
  indexCount: number
}

const BASE_SPLINE_STEPS = 10
/** Rayon d'arrondi max (px) d'un virage : les angles vifs entre longs segments restent vifs. */
const CORNER_CLAMP = 16

/** Paliers de finesse des disques (LOD) et LUT sin/cos par palier. */
const SEGMENT_TIERS = [12, 16, 24, 32, 48, 64, 96]
const LUTS = new Map<number, { cos: Float64Array; sin: Float64Array }>()
function lutFor(n: number): { cos: Float64Array; sin: Float64Array } {
  let lut = LUTS.get(n)
  if (!lut) {
    lut = { cos: new Float64Array(n), sin: new Float64Array(n) }
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      lut.cos[k] = Math.cos(a)
      lut.sin[k] = Math.sin(a)
    }
    LUTS.set(n, lut)
  }
  return lut
}

/** Nombre de segments pour que l'erreur de silhouette apparente reste < ~0,75 px. */
function segmentsFor(maxRadius: number, detail: number): number {
  const rApp = maxRadius * detail
  for (const n of SEGMENT_TIERS) {
    if (rApp * (1 - Math.cos(Math.PI / n)) < 0.75) return n
  }
  return SEGMENT_TIERS[SEGMENT_TIERS.length - 1]!
}

// --- buffers scratch ---
let posCap = 1 << 15
let idxCap = 1 << 15
let scratchPos = new Float32Array(posCap)
let scratchUv = new Float32Array(posCap) // jamais écrit : que des zéros
let scratchIdx = new Uint32Array(idxCap)

let rawCap = 1 << 12
let rawX = new Float32Array(rawCap)
let rawY = new Float32Array(rawCap)
let rawR = new Float32Array(rawCap)

let subCap = 1 << 13
let subX = new Float32Array(subCap)
let subY = new Float32Array(subCap)
let subR = new Float32Array(subCap)

function ensureGeometry(floats: number, indices: number): void {
  if (floats > posCap) {
    while (posCap < floats) posCap *= 2
    scratchPos = new Float32Array(posCap)
    scratchUv = new Float32Array(posCap)
  }
  if (indices > idxCap) {
    while (idxCap < indices) idxCap *= 2
    scratchIdx = new Uint32Array(idxCap)
  }
}

/**
 * UN pas de l'accumulateur de pression SIMULÉE (souris/trackpad : la largeur
 * vient de la vitesse, pas du stylet).
 *
 * C'est une RÉCURRENCE : la pression d'un point dépend de TOUS les précédents.
 * D'où le bug de la leçon n°56 — un morceau découpé qui la rejoue depuis zéro
 * repart de 0,5 (épais) et n'a pas la longueur nécessaire pour redescendre.
 * C'est l'un des trois canaux par lesquels la largeur dépend du tracé entier
 * (avec les fuseaux et le streamline) ; c'est pour ça qu'on bake le RAYON et
 * non la pression (leçon n°59).
 */
function stepSimPressure(prev: number, distance: number, size: number): number {
  const sp = Math.min(1, distance / size)
  const rp = Math.min(1, 1 - sp)
  return Math.min(1, prev + (rp - prev) * (sp / 2))
}

/** Valeur initiale de l'accumulateur (perfect-freehand). */
const SIM_PRESSURE_START = 0.5

function ensureRaw(points: number): void {
  if (points > rawCap) {
    while (rawCap < points) rawCap *= 2
    rawX = new Float32Array(rawCap)
    rawY = new Float32Array(rawCap)
    rawR = new Float32Array(rawCap)
  }
}

function ensureSub(points: number): void {
  if (points > subCap) {
    while (subCap < points) subCap *= 2
    subX = new Float32Array(subCap)
    subY = new Float32Array(subCap)
    subR = new Float32Array(subCap)
  }
}

/**
 * Recopie rawX/rawY/rawR[0..n) dans subX/subY/subR — la ligne centrale EST la
 * polyligne d'entrée, au bit près. Deux appelants : un tracé trop court pour
 * qu'une spline ait un sens (n ≤ 2), et `exactCenterline` (contour de glyphe,
 * constat n°18). EXTRAITE plutôt que dupliquée : ces trois lignes sont le
 * court-circuit du lissage, et deux copies divergeraient au premier correctif
 * (leçon n°66).
 */
function copyCenterline(n: number): number {
  ensureSub(n)
  for (let i = 0; i < n; i++) {
    subX[i] = rawX[i]!
    subY[i] = rawY[i]!
    subR[i] = rawR[i]!
  }
  return n
}

/**
 * Lisse rawX/rawY/rawR[0..n) vers subX/subY/subR : la courbe passe par les
 * points milieux avec les points d'entrée comme contrôles. La subdivision est
 * proportionnelle à l'angle du virage — les lignes droites ne coûtent rien.
 * Retourne le nombre de points lissés.
 *
 * `exact` court-circuite tout le lissage : la ligne centrale sort telle qu'elle
 * est entrée (cf. `BrushOptions.exactCenterline`).
 */
function smoothCenterline(n: number, quality: number, exact: boolean): number {
  if (exact || n <= 2) return copyCenterline(n)
  const maxSteps = Math.min(80, Math.ceil(BASE_SPLINE_STEPS * quality))
  ensureSub((n - 2) * (maxSteps + 1) + 2)
  subX[0] = rawX[0]!
  subY[0] = rawY[0]!
  subR[0] = rawR[0]!
  let m = 1
  for (let i = 1; i < n - 1; i++) {
    const cx = rawX[i]!
    const cy = rawY[i]!
    const cr = rawR[i]!
    const first = i === 1
    const last = i === n - 2

    // Ancres de l'arrondi : à mi-segment au plus, bornées à CORNER_CLAMP px
    // du sommet pour que les angles vifs entre longs segments restent vifs.
    const pxv = rawX[i - 1]!
    const pyv = rawY[i - 1]!
    const prv = rawR[i - 1]!
    const nxv = rawX[i + 1]!
    const nyv = rawY[i + 1]!
    const nrv = rawR[i + 1]!
    const l1 = Math.hypot(cx - pxv, cy - pyv)
    const l2 = Math.hypot(nxv - cx, nyv - cy)
    if (l1 < 1e-4 && l2 < 1e-4) continue

    // Angle du virage (sur les segments bruts).
    let angle = 0
    if (l1 > 1e-4 && l2 > 1e-4) {
      let dot = ((cx - pxv) * (nxv - cx) + (cy - pyv) * (nyv - cy)) / (l1 * l2)
      if (dot < -1) dot = -1
      else if (dot > 1) dot = 1
      angle = Math.acos(dot)
    }

    // Arrondi adaptatif : virage doux (geste courbe) → arrondi complet à
    // mi-segment ; virage brutal (pointe voulue) → arrondi serré CORNER_CLAMP.
    let dmax = Number.POSITIVE_INFINITY
    if (angle > 0.6) {
      const t = Math.min(1, (angle - 0.6) / 0.6)
      dmax = CORNER_CLAMP + (1 - t) * 60
    }
    const d1 = Math.min(l1 / 2, dmax)
    const d2 = Math.min(l2 / 2, dmax)
    const t1 = l1 > 1e-4 ? d1 / l1 : 0
    const t2 = l2 > 1e-4 ? d2 / l2 : 0
    const sx = first ? rawX[0]! : cx - (cx - pxv) * t1
    const sy = first ? rawY[0]! : cy - (cy - pyv) * t1
    const sr = first ? rawR[0]! : cr - (cr - prv) * t1
    const ex = last ? nxv : cx + (nxv - cx) * t2
    const ey = last ? nyv : cy + (nyv - cy) * t2
    const er = last ? nrv : cr + (nrv - cr) * t2

    // Point d'entrée de l'arrondi (le segment droit précédent s'y raccorde).
    const lx = subX[m - 1]!
    const ly = subY[m - 1]!
    if (Math.hypot(sx - lx, sy - ly) > 0.01) {
      subX[m] = sx
      subY[m] = sy
      subR[m] = sr
      m++
    }

    let steps = 1 + Math.floor(angle * 5 * quality)
    if (steps > maxSteps) steps = maxSteps
    for (let s = 1; s <= steps; s++) {
      const t = s / steps
      const u = 1 - t
      const w0 = u * u
      const w1 = 2 * u * t
      const w2 = t * t
      subX[m] = w0 * sx + w1 * cx + w2 * ex
      subY[m] = w0 * sy + w1 * cy + w2 * ey
      subR[m] = w0 * sr + w1 * cr + w2 * er
      m++
    }
  }
  // Dernier point exact du trait.
  if (Math.hypot(rawX[n - 1]! - subX[m - 1]!, rawY[n - 1]! - subY[m - 1]!) > 0.01) {
    subX[m] = rawX[n - 1]!
    subY[m] = rawY[n - 1]!
    subR[m] = rawR[n - 1]!
    m++
  }
  return m
}

let warnedFlatten = false

/**
 * Tableau de points → triplets compactés (l'inverse de `toInput`).
 *
 * Le 3e canal manquant vaut 0 : contrairement à une pression, **un rayon n'a
 * pas de valeur neutre** (0,5 est le milieu d'une échelle bornée, un rayon en
 * px n'a pas de milieu). 0 → écrêté au plancher → un cheveu : conservateur,
 * immédiatement lisible comme anormal, et surtout jamais un pâté. Mais c'est
 * une dégradation, donc elle se SIGNALE — même norme que le repli de
 * `order.ts` (leçon n°30). Pas de `throw` : cette fonction est atteignable
 * depuis la boucle de rendu, et perdre le canvas sur une assertion serait un
 * remède pire que le mal.
 */
function flattenPoints(pts: number[][]): Float32Array {
  const out = new Float32Array(pts.length * 3)
  let missing = 0
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!
    out[i * 3] = p[0]!
    out[i * 3 + 1] = p[1]!
    if (p[2] === undefined) missing++
    out[i * 3 + 2] = p[2] ?? 0
  }
  if (missing > 0 && !warnedFlatten) {
    warnedFlatten = true
    console.warn(
      `[tessellate] ${missing} point(s) sans rayon en régime baké → écrêtés au plancher. ` +
        `Un tracé baké porte (x, y, RAYON) — cf. bakeRadius().`,
    )
  }
  return out
}

/** Triplets compactés (traits stockés) → tableau de points perfect-freehand. */
function toInput(rawPoints: number[][] | Float32Array): number[][] {
  if (Array.isArray(rawPoints)) return rawPoints
  const count = rawPoints.length / 3
  const input = new Array<number[]>(count)
  for (let i = 0; i < count; i++) {
    input[i] = [rawPoints[i * 3]!, rawPoints[i * 3 + 1]!, rawPoints[i * 3 + 2]!]
  }
  return input
}

/**
 * BAKAGE DU RAYON (moteur-ordre Temps 2, point 3 — le fix de la déformation,
 * leçon n°56).
 *
 * Problème : la largeur d'un trait n'est stockée NULLE PART. Elle est
 * recalculée à chaque tessellation, et elle dépend du tracé ENTIER par trois
 * canaux — la récurrence de pression simulée (souris/trackpad), les fuseaux
 * d'extrémité (fonction de la longueur parcourue) et le lissage streamline.
 * Découper produit donc des morceaux qui recalculent tout depuis leur propre
 * début : la pression repart à 0,5 (épais) → « gros pâtés » ; les fuseaux se
 * réappliquent à chaque bout → chaque morceau se termine en pointe d'aiguille.
 *
 * Solution : figer le RAYON EFFECTIF de chaque point avant de découper — et
 * pas seulement la pression, qui ne suffit pas :
 * - le fuseau ne se reconstruit pas depuis les points (il dépend de
 *   `runningLength`, non reconstructible : perfect-freehand SAUTE les premiers
 *   points d'un tracé tant que la longueur parcourue n'atteint pas `size`, et
 *   la distance enregistrée ne permet pas de retrouver ce qui a été sauté) ;
 * - ce même saut rend le rebakage NON NEUTRE : mesuré sur un geste humain à
 *   départ lent, un point disparaît et la ligne centrale glisse de 9,8 px.
 *
 * Le tracé baké porte donc `(x, y, rayon)` et se retessellise avec
 * `bakedBrush()` : la passe 1 le prend tel quel, sans jamais rappeler
 * perfect-freehand. Plus rien ne dépend du reste du tracé — exact PAR
 * CONSTRUCTION, et non plus « exact aux cas que le banc couvre ».
 *
 * Le rayon est stocké à l'échelle 1 et SANS le plancher de 0,05 px : le
 * Thickness Lock (`radiusScale`) le remet à l'échelle au rendu, exactement
 * comme il le faisait via `size` et `minRadius` sur le chemin normal.
 *
 * Hors chemin chaud : appelé au moment d'une DÉCOUPE (geste utilisateur),
 * jamais par frame — d'où l'allocation assumée.
 */
export function bakeRadius(rawPoints: number[][] | Float32Array, opts: BrushOptions): Float32Array {
  if (opts.bakedRadius) {
    // Déjà baké : copie. Cas NOMINAL, pas une erreur — recouper un morceau
    // déjà découpé doit marcher, et le rayon est déjà la bonne grandeur.
    return Array.isArray(rawPoints) ? flattenPoints(rawPoints) : Float32Array.from(rawPoints)
  }
  // `radiusScale: 1` FORCÉ, pas seulement supposé : le contrat de cette
  // fonction est « rayon stocké à l'échelle 1 », et toute l'algèbre du
  // Thickness Lock en dépend. Or le geste naturel de l'appelant qui écrira la
  // découpe est `bakeRadius(s.points, tessOptionsFor(s))` — dont l'`opts`
  // porte `radiusScale = mult`. Le facteur serait alors CUIT dans le rayon
  // puis réappliqué au rendu : à ×10 de zoom, un trait verrouillé découpé
  // sortirait 100 fois trop épais. Contrat vrai par construction.
  const n = buildProfile(rawPoints, { ...opts, radiusScale: 1 }, false)
  const out = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    out[i * 3] = rawX[i]!
    out[i * 3 + 1] = rawY[i]!
    out[i * 3 + 2] = rawR[i]!
  }
  return out
}

/** Réglages de brosse à appliquer aux points issus de `bakeRadius`. */
export function bakedBrush(opts: BrushOptions): BrushOptions {
  return { ...opts, bakedRadius: true }
}

/** Résultat d'une simplification : la polyligne retenue et ce qu'elle a coûté. */
export interface SimplifyResult {
  /** Triplets (x, y, RAYON) retenus. Le tableau SOURCE lui-même quand rien n'a
   * été retiré — l'appelant qui veut une copie la fait (cf. `bakeRadius`). */
  points: Float32Array
  /** Écart maximal, en px de dessin, entre un sommet SUPPRIMÉ et la polyligne
   * qui le remplace. EXACT et non estimé : quand Douglas-Peucker ferme un
   * intervalle [a, b], c'est qu'aucun de ses sommets intérieurs ne sera retenu,
   * donc le segment (a, b) contre lequel il vient de les mesurer EST une arête
   * du résultat. La grandeur tombe donc du calcul, sans la seconde boucle en
   * O(n × m) qu'une mesure a posteriori demanderait. */
  deviation: number
}

/**
 * SIMPLIFICATION d'un tracé BAKÉ (vague 6, T16) — Douglas-Peucker sur (x, y),
 * le rayon des sommets retenus recopié TEL QUEL.
 *
 * Le mur de la rangée est nommé au plan : un tracé porte son rayon baké PAR
 * POINT (leçon n°59), donc simplifier c'est rééchantillonner une LARGEUR et pas
 * seulement une polyligne. La réponse tient en une contrainte : on ne FABRIQUE
 * aucun point. Douglas-Peucker ne sait que SUPPRIMER des sommets, si bien que
 * chaque survivant garde le rayon exact qu'il portait — aucune interpolation de
 * largeur, aucun rebakage, et pas un appel à perfect-freehand. Ce qui bouge est
 * la ligne CENTRALE, et de moins que `tolerance` par construction.
 *
 * `tolerance` est en **px de dessin** — l'unité de `baked` ET de `brush.size`,
 * toutes deux mesurées à l'échelle du zoom auquel le trait a été tracé. La même
 * valeur vaut donc la même fraction d'épaisseur sur un trait fait à ×1 et sur un
 * trait fait à ×100 ; une tolérance en px monde ou en px écran n'aurait pas
 * cette propriété (leçon n°50).
 *
 * Les deux EXTRÉMITÉS sont toujours retenues : un tracé simplifié commence et
 * finit exactement où l'original commençait et finissait. Sans quoi la jonction
 * de deux morceaux d'une découpe s'ouvrirait, et l'embout de coupure (`capStart`
 * / `capEnd`) changerait de place.
 *
 * Itératif et non récursif : un geste de 12 s au stylet fait ~3 000 points, et
 * le pire cas de Douglas-Peucker est une profondeur égale au nombre de points.
 *
 * Hors chemin chaud : appelé sur commande de l'utilisateur, jamais par frame.
 */
export function simplifyBaked(baked: Float32Array, tolerance: number): SimplifyResult {
  const n = baked.length / 3
  // NEUTRE = COURT-CIRCUIT (leçon n°76) : à tolérance nulle on ne traverse pas
  // la machinerie réglée à zéro, on rend le tableau source lui-même.
  if (!(tolerance > 0) || n < 3) return { points: baked, deviation: 0 }
  const keep = new Uint8Array(n)
  keep[0] = 1
  keep[n - 1] = 1
  const tol2 = tolerance * tolerance
  let devMax2 = 0
  // Pile explicite d'intervalles [a, b] à examiner (paires empilées à plat).
  const pile: number[] = [0, n - 1]
  while (pile.length > 0) {
    const b = pile.pop()!
    const a = pile.pop()!
    if (b - a < 2) continue
    const ax = baked[a * 3]!
    const ay = baked[a * 3 + 1]!
    const vx = baked[b * 3]! - ax
    const vy = baked[b * 3 + 1]! - ay
    const len2 = vx * vx + vy * vy
    let pire = -1
    let pireD2 = 0
    for (let i = a + 1; i < b; i++) {
      const px = baked[i * 3]! - ax
      const py = baked[i * 3 + 1]! - ay
      // Distance au SEGMENT et non à la droite, avec l'écrêtage en [0, 1] de
      // `strokeHitAt` et de la projection des Ciseaux : sur un tracé qui revient
      // sur lui-même (boucle, demi-tour) les deux bornes peuvent être
      // confondues, et la droite n'existe alors pas.
      let t = len2 > 0 ? (px * vx + py * vy) / len2 : 0
      if (t < 0) t = 0
      else if (t > 1) t = 1
      const dx = px - vx * t
      const dy = py - vy * t
      const d2 = dx * dx + dy * dy
      if (d2 > pireD2) {
        pireD2 = d2
        pire = i
      }
    }
    if (pire < 0 || pireD2 <= tol2) {
      // Intervalle FERMÉ : (a, b) est une arête du résultat, et `pireD2` est
      // donc l'écart réel du sommet le plus éloigné qu'on vient de supprimer.
      if (pireD2 > devMax2) devMax2 = pireD2
      continue
    }
    keep[pire] = 1
    pile.push(a, pire, pire, b)
  }
  let m = 0
  for (let i = 0; i < n; i++) m += keep[i]!
  if (m === n) return { points: baked, deviation: 0 }
  const out = new Float32Array(m * 3)
  let k = 0
  for (let i = 0; i < n; i++) {
    if (keep[i] === 0) continue
    out[k * 3] = baked[i * 3]!
    out[k * 3 + 1] = baked[i * 3 + 1]!
    out[k * 3 + 2] = baked[i * 3 + 2]!
    k++
  }
  return { points: out, deviation: Math.sqrt(devMax2) }
}

/** Extrait les points `[a, b)` d'un tableau de triplets (bornes incluses côté b). */
function slicePoints(pts: Float32Array, a: number, b: number): Float32Array {
  return pts.subarray(a * 3, Math.min(pts.length, b * 3))
}

/**
 * AIRE D'ENCRE d'un tracé = Σ rayon × longueur d'arc. C'est la grandeur
 * honnête pour comparer un tracé à ses morceaux, et elle a fallu deux
 * itérations pour être trouvée :
 *
 * - une MOYENNE est fausse : les morceaux partagent leur point de jonction,
 *   donc leur nombre total de points dépasse celui de l'original (60 → 71) et
 *   la moyenne chute de 15 % sans qu'aucune encre ait bougé ;
 * - une SOMME de pressions est aveugle : elle ignore les fuseaux, `minRadius`
 *   et le plancher — elle déclarait « ×1,016, excellent » sur des morceaux
 *   dont chaque extrémité était pincée à 0,05 px de rayon (relevé par la garde
 *   du chemin chaud) ;
 * - pondérer par la longueur d'ARC règle les deux d'un coup : un point de
 *   jonction dupliqué porte une distance nulle et ne compte pas, et le rayon
 *   fait entrer fuseaux et écrêtages dans la mesure.
 */
function inkArea(pts: Float32Array, opts: BrushOptions): number {
  const n = buildProfile(pts, opts)
  let a = 0
  for (let i = 1; i < n; i++) {
    const dx = rawX[i]! - rawX[i - 1]!
    const dy = rawY[i]! - rawY[i - 1]!
    a += ((rawR[i]! + rawR[i - 1]!) / 2) * Math.hypot(dx, dy)
  }
  return a
}

/**
 * Preuve exécutable du bakage (banc : `__encre.bake()`), en deux affirmations
 * qu'on ne veut pas se contenter de raconter :
 *
 * 1. **Le bakage ne déforme rien** : retesseller les points bakés donne la
 *    MÊME géométrie que l'original (même nombre de sommets, écart de position
 *    nul). Sinon le remède serait pire que le mal.
 * 2. **Il corrige bien la découpe** : couper le tracé BRUT en `k` morceaux fait
 *    exploser l'aire d'encre (chaque morceau rejoue la récurrence de pression
 *    depuis 0,5 = épais et se re-pince aux deux bouts par ses fuseaux) — les
 *    « gros pâtés » et le « chapelet de saucisses » ; couper le tracé BAKÉ la
 *    conserve exactement.
 */
export function bakeSelfTest(
  points: Float32Array,
  opts: BrushOptions,
  k = 12,
): {
  sommets: number
  ecartSommets: number
  ecartPosition: number
  ecartRayon: number
  aireOriginale: number
  ratioNaif: number
  ratioBake: number
  ecartLocalNaif: number
  ecartLocalBake: number
} {
  // Profil de référence de l'ORIGINAL : copié IMMÉDIATEMENT, avant tout autre
  // appel à `buildProfile` — l'échafaudage `rawX/rawY/rawR` est partagé, et
  // capturer ces repères plus bas les remplirait avec le profil BAKÉ, c'est-à-
  // dire avec le chemin qu'on prétend juger. La métrique deviendrait circulaire
  // (vérifié : un glissement de 20 px de la ligne centrale passait alors pour
  // parfait — relevé par la garde du chemin chaud).
  const refN = buildProfile(points, opts)
  const refR = Float32Array.from(rawR.subarray(0, refN))
  const oxs = Float32Array.from(rawX.subarray(0, refN))
  const oys = Float32Array.from(rawY.subarray(0, refN))
  const ref = tessellateStroke(points, opts)
  const refPos = Float32Array.from(ref.positions.subarray(0, ref.vertexCount * 2))
  const refCount = ref.vertexCount

  const baked = bakeRadius(points, opts)
  const bOpts = bakedBrush(opts)
  const gotN = buildProfile(baked, bOpts)
  let ecartR = 0
  for (let i = 0; i < Math.min(refN, gotN); i++) {
    const d = Math.abs(refR[i]! - rawR[i]!)
    if (d > ecartR) ecartR = d
  }
  const got = tessellateStroke(baked, bOpts)
  let ecart = 0
  const common = Math.min(refCount, got.vertexCount) * 2
  for (let i = 0; i < common; i++) {
    const d = Math.abs(refPos[i]! - got.positions[i]!)
    if (d > ecart) ecart = d
  }

  /**
   * Découpe en `k` morceaux, puis écart LOCAL de largeur : pour chaque point
   * d'un morceau, on compare son rayon à celui de l'original AU MÊME ENDROIT
   * DU PAPIER (plus proche point de la ligne centrale d'origine).
   *
   * Local et pas global : le défaut de la découpe naïve est un morceau GONFLÉ
   * au départ et PINCÉ aux bouts, et ces deux erreurs se compensent largement
   * dans une aire totale (mesuré : ×0,72 à ×1,08, ce qui aurait laissé croire
   * à un défaut mineur). L'œil, lui, voit les pâtés et les pointes.
   */
  const cut = (pts: Float32Array, o: BrushOptions): [number, number] => {
    const n = pts.length / 3
    const per = Math.max(2, Math.ceil(n / k))
    let area = 0
    let worst = 1
    for (let s = 0; s + 1 < n; s += per) {
      const seg = slicePoints(pts, s, Math.min(n, s + per + 1))
      if (seg.length < 6) continue
      area += inkArea(seg, o)
      const m = buildProfile(seg, o)
      for (let i = 0; i < m; i++) {
        const px = rawX[i]!
        const py = rawY[i]!
        const pr = rawR[i]!
        let best = 0
        let bestD = Infinity
        for (let j = 0; j < refN; j++) {
          const d = (oxs[j]! - px) ** 2 + (oys[j]! - py) ** 2
          if (d < bestD) {
            bestD = d
            best = refR[j]!
          }
        }
        if (best > 1e-6) {
          const ratio = pr > best ? pr / best : best / pr
          if (ratio > worst) worst = ratio
        }
      }
    }
    return [area, worst]
  }

  const aire = inkArea(points, opts)
  const [aNaif, wNaif] = cut(points, opts)
  const [aBake, wBake] = cut(baked, bOpts)
  return {
    sommets: refCount,
    ecartSommets: got.vertexCount - refCount,
    ecartPosition: ecart,
    ecartRayon: ecartR,
    aireOriginale: aire,
    ratioNaif: aire > 0 ? aNaif / aire : 0,
    ratioBake: aire > 0 ? aBake / aire : 0,
    /** Pire écart LOCAL de largeur d'un morceau vs l'original (1 = parfait). */
    ecartLocalNaif: wNaif,
    ecartLocalBake: wBake,
  }
}

/** Rayon maximal du dernier profil construit (sortie secondaire de `buildProfile`). */
let profileMaxR = 0

/**
 * PASSE 1 — remplit l'échafaudage `rawX/rawY/rawR` (ligne centrale + rayon par
 * point) et renvoie le nombre de points. UNE seule implémentation, appelée par
 * la tessellation ET par le bakage : deux copies de cette passe divergeraient
 * en silence, et c'est exactement le genre d'écart qui a produit la leçon n°56.
 *
 * Deux régimes :
 * - **normal** : perfect-freehand lisse la ligne (streamline), la pression est
 *   réelle (stylet) ou SIMULÉE par la vitesse (souris) via une récurrence,
 *   puis les fuseaux d'extrémité modulent le rayon selon la longueur parcourue ;
 * - **baké** (`opts.bakedRadius`) : les points SONT déjà la ligne centrale et
 *   portent leur rayon. On ne rappelle pas perfect-freehand du tout — ni
 *   lissage, ni pression, ni fuseau, ni longueur parcourue. C'est ce qui rend
 *   un morceau découpé exact : plus rien ne dépend du RESTE du tracé.
 *
 * `floorRadius = false` : ne pas appliquer le plancher dur de 0,05 px — réservé
 * au bakage, qui doit stocker le rayon à l'échelle 1 pour que le Thickness Lock
 * puisse le remettre à l'échelle au rendu.
 *
 * CONTRAT SUR LES POINTS, à ne pas resserrer sans raison : d'un tableau de
 * tableaux, on ne lit QUE `p[0]`, `p[1]`, `p[2]` — ici comme dans
 * `flattenPoints` et dans perfect-freehand. Tout ce qui suit est ignoré, et des
 * points PLUS LONGS sont donc légitimes : le bloc d'essai du Brush Studio range
 * des 4-uplets `(x, y, pression brute, horodatage)` pour pouvoir rejouer la
 * VITESSE à chaque redessin (vague 4, tranches 4-5), et les passe tels quels
 * quand aucun réglage d'entrée n'est actif. Un `Float32Array`, lui, reste
 * strictement des triplets — c'est la forme rangée dans `StrokeRec.points`.
 */
function buildProfile(rawPoints: number[][] | Float32Array, opts: BrushOptions, floorRadius = true): number {
  let maxR = 0
  const scale = opts.radiusScale ?? 1
  if (opts.bakedRadius) {
    // `number[][]` accepté ici aussi : sans ça, un appelant qui en passe un
    // tomberait dans le régime NORMAL et lirait le 3e canal comme une PRESSION
    // au lieu d'un rayon — un résultat faux, sans erreur ni trace. Le coût
    // (une conversion) ne concerne que ce cas, jamais le rendu d'un morceau.
    const src = Array.isArray(rawPoints) ? flattenPoints(rawPoints) : rawPoints
    const n = src.length / 3
    if (n === 0) {
      profileMaxR = 0
      return 0
    }
    ensureRaw(n)
    for (let i = 0; i < n; i++) {
      rawX[i] = src[i * 3]!
      rawY[i] = src[i * 3 + 1]!
      let r = src[i * 3 + 2]! * scale
      if (floorRadius && r < 0.05) r = 0.05
      rawR[i] = r
      if (r > maxR) maxR = r
    }
    profileMaxR = maxR
    return n
  }

  const pts = getStrokePoints(toInput(rawPoints), { size: opts.size, streamline: opts.streamline })
  const n = pts.length
  if (n === 0) {
    profileMaxR = 0
    return 0
  }
  ensureRaw(n)
  const total = pts[n - 1]!.runningLength
  // Sur un trait court, les fuseaux se réduisent pour ne jamais l'avaler.
  const tStart = Math.min(opts.taperStart ?? 0, total * 0.4)
  const tEnd = Math.min(opts.taperEnd ?? 0, total * 0.4)
  // Épaisseur résiduelle au bout du fuseau — constante du tracé, comme les
  // deux longueurs ci-dessus : lue une fois, pas à chaque point.
  const pointe = opts.taperTip ?? 0
  let simPressure = SIM_PRESSURE_START
  for (let i = 0; i < n; i++) {
    const p = pts[i]!
    rawX[i] = p.point[0]!
    rawY[i] = p.point[1]!
    let pressure = p.pressure
    if (opts.simulatePressure) {
      simPressure = stepSimPressure(simPressure, p.distance, opts.size)
      pressure = simPressure
    }
    let r = Math.max(
      opts.size * (0.5 - opts.thinning * (0.5 - pressure)),
      opts.minRadius ?? 0.35,
    )
    // Rampe des fuseaux : `pointe + (1 − pointe)·t·(2 − t)`. À `pointe = 0`
    // (le défaut) l'expression se réduit exactement à `t·(2 − t)`, la rampe
    // d'avant la tranche — c'est ce qui rend le neutre bit-identique.
    if (tStart > 0 && p.runningLength < tStart) {
      const t = p.runningLength / tStart
      r *= pointe + (1 - pointe) * t * (2 - t)
    }
    if (tEnd > 0) {
      const rem = total - p.runningLength
      if (rem < tEnd) {
        const t = rem / tEnd
        r *= pointe + (1 - pointe) * t * (2 - t)
      }
    }
    // Thickness Lock appliqué EN FIN de calcul, pas via `size` : voir le
    // commentaire de `radiusScale`. `max(a,b)·s = max(a·s, b·s)` pour s > 0,
    // donc l'ancienne mise à l'échelle de `size`/`minRadius` est reproduite à
    // l'identique — mais SANS contaminer le seuil de longueur minimale ni la
    // récurrence de pression, qui lisent `size` eux aussi.
    r *= scale
    if (floorRadius && r < 0.05) r = 0.05
    rawR[i] = r
    if (r > maxR) maxR = r
  }
  profileMaxR = maxR
  return n
}

/**
 * PLANS DE COUPE du tracé en cours de tessellation (px de dessin). Au niveau
 * module comme le reste des tampons de ce fichier : la tessellation est sur le
 * chemin pointeur→pixel, elle n'alloue rien et ne crée aucune fermeture par
 * appel. Écrits en tête de `tessellateStroke`, lus dans sa seule boucle de
 * sommets, jamais entre deux appels — pas de ré-entrance possible (le module
 * est synchrone de bout en bout).
 *
 * Convention : `n` est la normale INTÉRIEURE (elle pointe vers la matière du
 * morceau), si bien qu'un sommet est « derrière le plan » quand
 * `dot(sommet − p, n) < 0`.
 */
let cutSOn = false
let cutSpx = 0
let cutSpy = 0
let cutSnx = 0
let cutSny = 0
let cutEOn = false
let cutEpx = 0
let cutEpy = 0
let cutEnx = 0
let cutEny = 0
/**
 * Le plan a-t-il été FOURNI par le découpeur (`cutStartDir`/`cutEndDir`) plutôt
 * que deviné ? Ce n'est pas qu'une provenance : c'est ce qui commande la
 * FENÊTRE du rabattement, et le pourquoi est au bloc `netCut` (« LA FENÊTRE
 * D'UN PLAN FOURNI »). Faux sur toute coupe longitudinale, donc sur tout ce qui
 * existait avant ces deux champs.
 */
let cutSFourni = false
let cutEFourni = false

/**
 * LA LAISSE D'UN PLAN FOURNI, en multiples du rayon LOCAL : au-delà de tant
 * d'arc depuis le bout coupé, le plan ne tranche plus rien.
 *
 * Pourquoi une laisse d'ARC, et pas la grandeur cumulée `Σ|Δ·n|` qui vivait ici :
 * cette dernière est bornée par l'arc (`|Δ·n| ≤ |Δ|`), donc sa fenêtre était un
 * SUR-ensemble de `arc < r` et rouvrait la classe d'échec des 443 px. Pire, elle
 * PLAFONNE dès que le morceau court PARALLÈLEMENT au plan : mesuré sur un morceau
 * de rayon 20 qui tourne à 90° cinq pixels après sa coupure, `avance` se fige à 5
 * et la fenêtre ne se referme JAMAIS — le plan de DÉPART finissait par trancher à
 * plat l'embout de l'AUTRE bout, 200 px plus loin (210 px² d'encre valide
 * mangés, 2,3 %). L'arc, lui, ne plafonne pas : c'est la seule des trois
 * grandeurs qui croît toujours, donc la seule qui ferme à coup sûr.
 *
 * Pourquoi 2 et pas 1 (`arc < r`, la règle d'avant, gardée telle quelle pour les
 * plans DEVINÉS) : sur un ruban transverse l'arc est GONFLÉ par le saut latéral
 * du premier segment — le ruban naît en pointe au point de frontière, puis
 * traverse la largeur du parent. Relevé sur la géométrie du banc (trait
 * horizontal de rayon 20, bande de pente 6) : `arc = 20,89` au sub-point 1 pour
 * `r = 20`, donc `arc < r` ferme AVANT le premier disque qui ait quelque chose à
 * trancher. Il faut ~1,46 r d'arc pour que le ruban ait fini de traverser.
 *
 * LA LAISSE EST EXACTEMENT LE CROCHET LE PLUS SERRÉ QU'ON PROTÈGE — c'est la
 * façon honnête de la lire, et elle dispense de la « régler ». La fenêtre est
 * ouverte tant que `arc < laisse · r` ; donc un morceau qui fait DEMI-TOUR et
 * revient frôler son propre plan AVANT `laisse` rayons d'arc se fait raser (la
 * classe des 443 px), et tout ce qui boucle plus large est protégé. Monter la
 * laisse, c'est élargir cet ensemble ; la baisser, c'est refermer la fenêtre
 * avant que le ruban transverse ait fini de traverser. Il n'y a pas de valeur
 * sans défaut, il y a une BANDE.
 *
 * LA BANDE, MESURÉE, sur les cinq cas de `banc:plans-coupe` (`✗` = borne
 * franchie) — trois courbures de parent, le coude, et un demi-tour bouclé à
 * 1,5 rayon d'arc :
 *
 *   laisse | c1 droit | c4 Rc300 | Rc150 | Rc80 | c2 coude | c5 demi-tour
 *          |  (≥ 100) |   (≥ 60) | (≥60) | (≥60)|   (≤ 50) |     (≤ 50)
 *     1    |    2,3 ✗ |   20,3 ✗ | 20,0✗ | 21,8✗|    0,0   |      0,0
 *     1,2  |  298,3   |   94,3   | 97,8  | 103,8|   15,8   |      2,5
 *     1,3  |  298,3   |  109,3   | 97,8  | 105,0|   15,8   |      2,5
 *   → 1,4  |  298,3   |  109,3   | 97,8  | 105,0|   15,8   |      2,5
 *     1,5  |  310,3   |  109,3   | 97,8  | 105,0|   15,8   |    420,8 ✗
 *     2    |  310,3   |  109,3   | 97,8  | 105,0|   15,8   |    420,8 ✗
 *
 * **Tout satisfaire exige `laisse ∈ [1,3 ; 1,5[`**, et les deux bornes ont une
 * cause, pas un réglage : en dessous de 1,3 la fenêtre se referme avant que le
 * ruban transverse ait traversé la largeur du parent (le gain courbe tombe de
 * 109 à 94 px²) ; à 1,5 la fenêtre atteint le demi-tour que le cas 5 protège, et
 * la perte saute de 2,5 à 420,8 px² d'un coup — la bascule est FRANCHE parce
 * que la fenêtre est ouverte ou fermée, jamais entre les deux.
 *
 * **1,4 est pris à 8 % au-dessus de la borne basse**, qui est la contrainte
 * DURE (elle porte sur ce que Reda voit), et sous la borne haute, qui n'est
 * qu'un arbitrage — la valeur de `RETOUR_R` du banc. Monter la laisse
 * n'achèterait RIEN : le gain est plat dès 1,3, parce qu'au-delà de la traversée
 * c'est le test géométrique `h < r` qui décide et non la fenêtre.
 *
 * ⚠️ CORRECTION D'UNE AFFIRMATION QUE J'AVAIS ÉCRITE ICI : j'ai d'abord posé 2,
 * « au milieu d'un plateau ». Le plateau était réel mais mesuré sur des
 * géométries qui ne rebouclent JAMAIS (le coude file tout droit) — il ne
 * plafonnait rien. Dès qu'un morceau revient sur son plan, 2 mange 420 px² là
 * où 1,4 en laisse 2,5. Un plateau observé sur un axe n'est pas un plateau.
 *
 * ══════════════ RÉSERVE OUVERTE — DE L'AUTRE CÔTÉ C'EST UNE MARCHE ══════════════
 *
 * Relevée par la relecture adverse, REPRODUITE ici indépendamment : la fenêtre
 * atteint le bout OPPOSÉ de tout morceau plus court que la laisse, et rabote son
 * embout ROND. Le morceau court n'a tout simplement pas assez de longueur pour
 * sortir de sa propre fenêtre.
 *
 *   morceau (coude, r = 20) | arc total 1,25 r | arc total 3 r
 *   encre retirée           |    209,5 px²     |    15,8 px²
 *
 * 209,5 px² — le CHIFFRE EXACT du défaut que cette laisse ferme par ailleurs.
 * Ce n'est PAS une régression : la fenêtre d'avant (`arc < r`) en fait autant sur
 * un morceau aussi court, et l'écart ne s'ouvre qu'à partir de `arc ≈ 2 r`. Et
 * c'est atteignable au geste réel — un lasso oblique près du BOUT ROND d'un trait
 * épais donne un morceau de cette taille.
 *
 * LA PISTE, ET ELLE EST MESURÉE (pas seulement proposée) :
 *
 *     arc < min(PLAN_LAISSE · r, arcTotal − r)
 *
 * — « le plan n'agit jamais au-delà de la laisse, NI assez loin pour toucher
 * l'autre bout ». Balayage sur les sept géométries de `banc:plans-coupe` et de
 * sa sonde, à laisse 1,4 comme à 2 :
 *
 *   fenêtre | ruban | Rc300 | Rc80 | coude | demi-tour | COURT  | ruban ÉTROIT
 *    1,4    | 298,3 | 109,3 | 105,0|  15,8 |    2,5    | 209,5  |   237,5
 *    min    | 298,3 | 109,3 | 105,0|  15,8 |  **0,0**  | **0,0**|   237,5
 *
 * Elle ferme les DEUX défauts (le morceau court ET le demi-tour) et ne coûte
 * RIEN sur les quatre géométries de gain — y compris un ruban transverse ÉTROIT
 * (arc 43,9 pour r = 20), le seul régime où `arcTotal − r` mord vraiment sur la
 * laisse et où l'on pouvait craindre qu'elle referme trop tôt.
 *
 * ⚠️ CE QUI RESTE NON MESURÉ, et pourquoi elle n'est pas appliquée ici : le
 * balayage porte sur le plan de DÉBUT ; le symétrique de fin partage la formule
 * mais pas les mêmes géométries, et rien n'a été joué au navigateur ni sur un
 * document réel. Elle change une règle du chemin de rendu pour fermer une réserve
 * qui n'est pas une régression — c'est un diff à part, pas un « tant qu'on y est ».
 */
const PLAN_LAISSE = 1.4

/**
 * LIGNE CENTRALE LISSÉE + RAYON par sub-point — c'est-à-dire les deux premières
 * passes de `tessellateStroke`, arrêtées juste avant l'émission des triangles.
 *
 * Exposée pour l'export vectoriel (7.6). Le contour d'un SVG doit être LE
 * contour de l'écran, pas une seconde interprétation du tracé : refaire la
 * spline ailleurs, c'est la leçon n°59 (figer une grandeur intermédiaire ne
 * suffit pas — le rayon FINAL dépend du tracé entier) doublée de la n°66 (deux
 * constructeurs de géométrie divergent au premier correctif appliqué à un seul).
 * Les deux PASSES sont donc partagées : `buildProfile` et `smoothCenterline`
 * n'existent qu'en un exemplaire, et c'est ce qui rend le contour identique.
 *
 * ⚠️ LEUR MISE EN PLACE, ELLE, EXISTE EN DEUX EXEMPLAIRES — les trois
 * expressions ci-dessous (`buildProfile`, l'écrêtage de `detail`, le
 * `smoothCenterline(n, min(20, √detail), exactCenterline)`) sont dupliquées
 * entre `centerlineFor` et `tessellateStroke`. **Les modifier ici sans les
 * modifier là-bas désynchronise le SVG de l'écran EN SILENCE** : aucun
 * typecheck, aucun test unitaire ne le verrait, seul un A/B visuel le
 * rattraperait (leçon n°66).
 * Signalé plutôt qu'extrait : sortir ces lignes du corps de `tessellateStroke`,
 * qui est sur le chemin pointeur→pixel, coûterait plus cher que le renvoi.
 *
 * Rend des COPIES (l'appelant garde le résultat le temps d'écrire un fichier,
 * alors que les tampons du module sont réutilisés au trait suivant). C'est
 * acceptable parce qu'aucun appelant n'est sur le chemin pointeur→pixel — et
 * c'est justement pour ça que la fonction est séparée plutôt qu'un drapeau de
 * plus dans `tessellateStroke`.
 *
 * Ce qu'elle NE porte PAS, et qui est nommé au dossier : les plans de coupe du
 * tranchage net (`netCut`, T20) s'appliquent en passe 3. Un bout coupé ressort
 * donc ROND en SVG, comme il l'était avant la T20.
 */
export function centerlineFor(
  rawPoints: number[][] | Float32Array,
  opts: BrushOptions,
): { x: Float64Array; y: Float64Array; r: Float64Array } {
  const n = buildProfile(rawPoints, opts)
  if (n === 0) return { x: new Float64Array(0), y: new Float64Array(0), r: new Float64Array(0) }
  const detail = Math.min(Math.max(opts.detail ?? 1, 1), 1e6)
  const m = smoothCenterline(n, Math.min(20, Math.sqrt(detail)), opts.exactCenterline === true)
  const x = new Float64Array(m)
  const y = new Float64Array(m)
  const r = new Float64Array(m)
  for (let i = 0; i < m; i++) {
    x[i] = subX[i]!
    y[i] = subY[i]!
    r[i] = subR[i]!
  }
  return { x, y, r }
}

export function tessellateStroke(
  rawPoints: number[][] | Float32Array,
  opts: BrushOptions,
): StrokeGeometry {
  const n = buildProfile(rawPoints, opts)
  if (n === 0) {
    return { positions: scratchPos, uvs: scratchUv, indices: scratchIdx, vertexCount: 0, indexCount: 0 }
  }
  const detail = Math.min(Math.max(opts.detail ?? 1, 1), 1e6)
  const maxR = profileMaxR

  // Passe 2 — lissage spline de la ligne centrale (finesse ∝ √zoom apparent).
  // Cap 20 (et non 8) : à ×100-200 de zoom apparent, le cap à 8 laissait des
  // encoches en dents de scie sur les courbes intérieures (retour Reda,
  // tranche D) — la flèche de corde dépassait le pixel écran.
  //
  // ⚠️ CES TROIS EXPRESSIONS (le `buildProfile` ci-dessus, l'écrêtage de
  // `detail`, ce `smoothCenterline`) existent en DEUX exemplaires depuis la 7.6 :
  // ici et dans `centerlineFor`, qui alimente l'export SVG. Les modifier d'un
  // seul côté désynchronise le fichier exporté de ce que montre l'écran, **en
  // silence** — rien dans le typecheck ne le verrait (leçon n°66).
  const m = smoothCenterline(n, Math.min(20, Math.sqrt(detail)), opts.exactCenterline === true)

  // Passe 3 — géométrie (borne haute : un disque par point + un quad par segment).
  const JOIN_SEGMENTS = segmentsFor(maxR, detail)
  const { cos: COS, sin: SIN } = lutFor(JOIN_SEGMENTS)
  const quads = Math.max(0, m - 1)
  ensureGeometry((m * (JOIN_SEGMENTS + 1) + quads * 4) * 2, m * JOIN_SEGMENTS * 3 + quads * 6)
  const pos = scratchPos
  const idx = scratchIdx
  const flat = opts.tip === 'flat'
  /**
   * Bouts COUPÉS (découpe au lasso) : un bout tranché n'est pas une extrémité
   * de tracé. Il garde donc son disque et ne reçoit PAS de cap carré — le
   * traitement d'extrémité de l'embout plat y laisserait une couture (−35
   * d'alpha sur un surligneur, mesuré).
   *
   * Les deux morceaux voisins dessinent chacun leur disque au point de
   * jonction, et ça ne double PAS l'encre : ils partagent l'`order` du parent
   * (cf. `allocateSplitOrders`), donc la même profondeur, donc `LESS` rejette
   * le second exactement comme il rejette les auto-recouvrements d'un trait
   * unique. Ne supprimer qu'un des deux disques ferait perdre son embout au
   * morceau une fois DÉPLACÉ (fin tronquée à plat, asymétrique).
   */
  const cutStart = opts.capStart === false
  const cutEnd = opts.capEnd === false
  const flatStart = flat && !cutStart
  const flatEnd = flat && !cutEnd
  /**
   * TRANCHAGE NET (T20, `netCut`) — l'arrondi de coupure disparaît pour de bon.
   *
   * SAUTER LE DISQUE DE BOUT NE SUFFIT PAS, et c'est la leçon n°65 : les disques
   * des sub-points SUIVANTS sont centrés à quelques px du point de coupure et
   * débordent CHACUN d'un rayon en arrière du plan ; leur union reformait un
   * bout arrondi de 14 px (profil relevé de x=386 à x=400, brosse de rayon 21).
   * Il faut TRANCHER la géométrie, pas déshabiller l'extrémité.
   *
   * Hors `netCut` — encre translucide — `clipStart`/`clipEnd` sont faux et rien
   * de ce qui suit ne s'évalue : la géométrie est celle d'avant ce diff.
   */
  const netCut = opts.netCut === true
  const clipStart = netCut && cutStart
  const clipEnd = netCut && cutEnd
  // Normale des plans = direction du PREMIER / DERNIER segment BRUT, et non du
  // premier sub-segment de la spline. C'est ce qui garantit que les deux
  // morceaux d'une même coupure sont tranchés par le MÊME plan : leur segment
  // commun est celui que le point de coupure a scindé, donc colinéaire des deux
  // côtés, là où deux voisinages de spline différents donneraient deux plans
  // légèrement tournés — un jour d'épaisseur sub-pixel, invisible à ×1 et bien
  // visible au zoom profond (leçon n°61 : mesurer à plusieurs paliers).
  //
  // …SAUF quand le découpeur a FOURNI le plan (`cutStartDir`/`cutEndDir`) : la
  // devinette ci-dessus suppose que le premier segment du morceau suit la ligne
  // centrale du parent, ce qui est vrai d'une coupe longitudinale et FAUX d'un
  // ruban transverse (cf. `BrushOptions.cutStartDir`). La direction fournie est
  // la tangente du PARENT au point de coupure : elle garantit le même invariant,
  // et plus fortement — les deux côtés d'une même coupure naissent du même
  // segment du parent, donc reçoivent littéralement la même direction.
  //
  // Toujours en px de DESSIN, dans le repère local du morceau : la même unité et
  // le même référentiel que `rawX`/`rawY` qu'elle remplace (leçon n°50).
  cutSOn = false
  cutEOn = false
  cutSFourni = false
  cutEFourni = false
  // Les deux morceaux se CHEVAUCHENT d'un peu moins d'un pixel écran au lieu de
  // se toucher exactement : le plan est reculé de `eps` vers l'extérieur. Sans
  // ça, les pixels à cheval sur la frontière ne reçoivent que la couverture
  // PARTIELLE d'un seul des deux morceaux. Le chevauchement est GRATUIT : les
  // morceaux partagent l'`order` du parent, donc la même profondeur, donc le
  // second est rejeté par `LESS` exactement comme les auto-recouvrements d'un
  // trait unique (leçon n°61).
  //
  // `eps` est en px de DESSIN : on divise 0,7 px ÉCRAN par le zoom APPARENT du
  // trait, pour que le débord vaille ~0,7 px à l'écran à tous les paliers.
  // Le zoom apparent n'est PAS toujours `detail` : sur un trait à épaisseur
  // VERROUILLÉE, `tessOptionsFor` force `detail = 1` et met le zoom apparent
  // dans `radiusScale` (= drawZoom / camZoom). Lire `detail` seul aurait donné
  // 0,7 px de dessin, soit 7 px ÉCRAN à ×10 — un débord bien visible sur un
  // morceau séparé (leçon n°50 : la bonne unité mais le mauvais référentiel).
  //
  // Deux régimes où la promesse « ~0,7 px écran » ne tient pas, tous deux sans
  // conséquence visible et consignés pour que personne ne les redécouvre :
  //  - brosse plus fine que 0,7 px de dessin (`maxR < eps`) : le plan est reculé
  //    plus loin que la couronne ne porte, donc plus rien n'est rabattu et le
  //    bout reste rond — d'un rayon inférieur au pixel, invisible ;
  //  - `apparent` au-delà de ~2·10⁴ : `eps` tombe sous le quantum Float32 des
  //    coordonnées et le recul est avalé par l'arrondi.
  //
  // Le bloc entier est sous `(clipStart || clipEnd) && n >= 2` : le TRAIT EN
  // COURS n'a pas de bout coupé, il ne paie donc pas même la division de `eps`.
  // Ce qui lui reste de ce diff, par sub-point, ce sont deux lectures de
  // booléens faux et leur `&&` — le reste est court-circuité.
  if ((clipStart || clipEnd) && n >= 2) {
    const rs = opts.radiusScale ?? 1
    const apparent = Math.max(detail, rs > 1e-9 ? 1 / rs : 1)
    const eps = 0.7 / apparent
    if (clipStart) {
      // Direction FOURNIE d'abord ; dégénérée ou non finie (`hypot` rend NaN,
      // que `> 1e-9` écarte), on retombe sur la devinette d'avant, au bit.
      const f = opts.cutStartDir
      const fL = f === undefined ? 0 : Math.hypot(f[0], f[1])
      const donnee = f !== undefined && fL > 1e-9
      const dx = donnee ? f[0] : rawX[1]! - rawX[0]!
      const dy = donnee ? f[1] : rawY[1]! - rawY[0]!
      const L = donnee ? fL : Math.hypot(dx, dy)
      if (L > 1e-9) {
        cutSOn = true
        cutSFourni = donnee
        cutSnx = dx / L
        cutSny = dy / L
        cutSpx = subX[0]! - cutSnx * eps
        cutSpy = subY[0]! - cutSny * eps
      }
    }
    if (clipEnd) {
      // Même convention qu'au début : la direction fournie est celle du SENS DU
      // TRACÉ, comme `rawX[n−1] − rawX[n−2]` qu'elle remplace — c'est la normale
      // du plan, ci-dessous, qui la retourne vers l'intérieur du morceau.
      const f = opts.cutEndDir
      const fL = f === undefined ? 0 : Math.hypot(f[0], f[1])
      const donnee = f !== undefined && fL > 1e-9
      const dx = donnee ? f[0] : rawX[n - 1]! - rawX[n - 2]!
      const dy = donnee ? f[1] : rawY[n - 1]! - rawY[n - 2]!
      const L = donnee ? fL : Math.hypot(dx, dy)
      if (L > 1e-9) {
        cutEOn = true
        cutEFourni = donnee
        cutEnx = -dx / L
        cutEny = -dy / L
        cutEpx = subX[m - 1]! - cutEnx * eps
        cutEpy = subY[m - 1]! - cutEny * eps
      }
    }
  }
  /**
   * FENÊTRE, en longueur d'ARC depuis le bout coupé : un disque centré à l'arc
   * `s` ne peut déborder du plan QUE si `s < r`. C'est la borne exacte du débord
   * dû à la coupe, avec le rayon LOCAL. `arc` et `subR` sont l'un et l'autre en
   * px de dessin, et `subR` porte déjà `radiusScale` — exactement le facteur qui
   * a servi à décaler les sommets (leçon n°50).
   *
   * Le total ne se calcule que pour un morceau coupé ; un trait ordinaire ne
   * paie pas cette boucle.
   *
   * ⚠️ LA FENÊTRE D'UN PLAN FOURNI EST PLUS LARGE, ET SANS ÇA LE PLAN EST INERTE.
   * Mesuré, pas déduit : sur un ruban TRANSVERSE, `arc < r` ne s'ouvre JAMAIS.
   * Le ruban commence là où la section prise a une largeur nulle, puis grossit
   * en TRAVERSANT la largeur du parent — son arc et son rayon montent donc du
   * même pas (relevé sur un lasso à 81° d'un trait horizontal de rayon 20 :
   * deuxième point à l'arc 17,4 pour un rayon 16,4, donc fenêtre FERMÉE), et le
   * disque de rayon 16,4 qui débordait de 10,7 px en arrière du plan restait
   * entier : c'est le croissant que Reda voyait (+22,6 % d'encre en trop à 81°).
   * Poser le bon plan sans ouvrir cette fenêtre ne changeait pas UN pixel — les
   * deux moitiés du correctif ne valent que réunies.
   *
   * La grandeur reste donc l'ARC, avec une LAISSE plus longue (`PLAN_LAISSE`, où
   * le chiffre 2 est mesuré et non choisi) — et surtout PAS la distance au plan
   * `h` : celle-ci SATURE sous le rayon quand le morceau revient LONGER le plan,
   * et le rabattement finissait par couvrir tout le morceau (**443 px d'encre
   * perdus**, mesurés sur une coupe longitudinale en courbe ; voir « LES QUADS
   * NE SONT JAMAIS RABATTUS »). Une avance cumulée le long de la normale
   * (`Σ|Δ·n|`) partage exactement ce défaut : elle plafonne là où `h` sature.
   *
   * La laisse LONGUE est réservée aux plans FOURNIS (`cutSFourni`/`cutEFourni`) :
   * un plan DEVINÉ garde `arc < r` AU BIT, avec la mesure des 443 px qui l'a
   * réglée.
   */
  const needArc = cutSOn || cutEOn
  let arcTotal = 0
  if (needArc) {
    for (let i = 1; i < m; i++) {
      arcTotal += Math.hypot(subX[i]! - subX[i - 1]!, subY[i]! - subY[i - 1]!)
    }
  }
  let arc = 0
  let v = 0
  let ii = 0

  for (let i = 0; i < m; i++) {
    const x = subX[i]!
    const y = subY[i]!
    const r = subR[i]!
    // Deux comparaisons par sub-point ; sur un trait ordinaire, `cutSOn` et
    // `cutEOn` sont faux et rien d'autre n'est évalué — pas même la
    // multiplication de la laisse, qui est sous le même court-circuit.
    const clampS = cutSOn && arc < (cutSFourni ? r * PLAN_LAISSE : r)
    const clampE = cutEOn && arcTotal - arc < (cutEFourni ? r * PLAN_LAISSE : r)
    const anyClamp = clampS || clampE

    // Disque à CHAQUE point : cap aux extrémités, joint rond partout ailleurs.
    // Le trou d'onglet entre deux quads est proportionnel au rayon (et
    // multiplié par le zoom) : seul le disque systématique est étanche à
    // toutes les épaisseurs et tous les niveaux de zoom.
    // Embout plat : pas de disque aux extrémités (le quad est prolongé en
    // cap carré à la place) — le rendu marqueur du surligneur.
    // Disque de fin sauté dès que l'embout est PLAT — vraie extrémité (cap
    // carré à la place) comme bout coupé (le disque de départ du morceau
    // suivant le fournit : exactement un par jonction, mesuré meilleur que
    // deux, qui assombrissent de +35). Un embout ROND, lui, ne saute jamais
    // rien : un morceau détaché puis DÉPLACÉ garde ainsi son bout arrondi au
    // lieu de finir tronqué à plat, et le double disque y est gratuit
    // (même `order` ⇒ même profondeur ⇒ rejet par `LESS`).
    // BOUT TRANCHÉ (`netCut`) : le disque du point de coupure lui-même ne sert
    // plus à rien — le ruban s'arrête sur la corde du plan — et les suivants
    // sont clippés juste dessous.
    const skipDisk =
      ((i === 0 && (flatStart || clipStart)) || (i === m - 1 && (flat || clipEnd))) && m > 1
    if (!skipDisk) {
      const c = v
      // Le CENTRE n'est jamais derrière un plan (le plan est reculé de `eps`
      // au-delà de l'extrémité, et le centre est un sub-point du morceau).
      pos[v * 2] = x
      pos[v * 2 + 1] = y
      v++
      if (anyClamp) {
        /**
         * VRAI CLIP DU DISQUE, et c'est ce qui a réglé le liseré de Reda
         * (2026-07-28, leçon n°69). Un sommet de couronne situé derrière le plan
         * n'est pas PROJETÉ dessus — il est GLISSÉ LE LONG DU CERCLE jusqu'à
         * l'intersection cercle ∩ plan. La différence est tout le défaut :
         * projeter tire le sommet vers l'INTÉRIEUR, donc rentre le bord extérieur
         * du ruban et y ouvre un croissant clair (mesuré 8 px d'encre devenus
         * papier, éclat de 7 × 20 px, sur un arc de rayon 90 à la brosse de rayon
         * 80) ; glisser le long du cercle garde le bord extérieur INTACT et ne
         * coupe que par la corde du plan — c'est la définition du demi-disque.
         *
         * Les sommets d'un même côté s'effondrent sur le même point : les
         * triangles intermédiaires deviennent d'aire nulle et ne peignent rien,
         * ce qui est exactement voulu et ne coûte AUCUN sommet de plus (le budget
         * de `ensureGeometry` reste valable).
         *
         * `h` = distance du centre au plan. `h >= r` ⇒ le disque est entièrement
         * devant, rien à clipper (cas majoritaire dès qu'on s'éloigne du bout).
         */
        const hS = clampS ? (x - cutSpx) * cutSnx + (y - cutSpy) * cutSny : r
        const hE = clampE ? (x - cutEpx) * cutEnx + (y - cutEpy) * cutEny : r
        const cutS = clampS && hS < r
        const cutE = clampE && hE < r
        // corde du plan de début : base ± tangente × demi-corde
        let s1x = 0, s1y = 0, s2x = 0, s2y = 0
        if (cutS) {
          const demi = Math.sqrt(Math.max(0, r * r - hS * hS))
          const bx = x - cutSnx * hS
          const by = y - cutSny * hS
          s1x = bx - cutSny * demi
          s1y = by + cutSnx * demi
          s2x = bx + cutSny * demi
          s2y = by - cutSnx * demi
        }
        let e1x = 0, e1y = 0, e2x = 0, e2y = 0
        if (cutE) {
          const demi = Math.sqrt(Math.max(0, r * r - hE * hE))
          const bx = x - cutEnx * hE
          const by = y - cutEny * hE
          e1x = bx - cutEny * demi
          e1y = by + cutEnx * demi
          e2x = bx + cutEny * demi
          e2y = by - cutEnx * demi
        }
        for (let k = 0; k < JOIN_SEGMENTS; k++) {
          let vx = x + COS[k]! * r
          let vy = y + SIN[k]! * r
          if (cutS && (vx - cutSpx) * cutSnx + (vy - cutSpy) * cutSny < 0) {
            // côté de la corde : le signe de la composante TANGENTE
            const t = (vx - x) * -cutSny + (vy - y) * cutSnx
            vx = t >= 0 ? s1x : s2x
            vy = t >= 0 ? s1y : s2y
          }
          if (cutE && (vx - cutEpx) * cutEnx + (vy - cutEpy) * cutEny < 0) {
            const t = (vx - x) * -cutEny + (vy - y) * cutEnx
            vx = t >= 0 ? e1x : e2x
            vy = t >= 0 ? e1y : e2y
          }
          pos[v * 2] = vx
          pos[v * 2 + 1] = vy
          v++
        }
      } else {
        for (let k = 0; k < JOIN_SEGMENTS; k++) {
          pos[v * 2] = x + COS[k]! * r
          pos[v * 2 + 1] = y + SIN[k]! * r
          v++
        }
      }
      // Tous les triangles du fan sont émis, y compris ceux dont les deux
      // sommets de couronne sont rabattus. Une version les sautait comme
      // « d'aire nulle » : c'était FAUX (relevé par la garde adverse sur la
      // branche d'origine) — le troisième sommet est le CENTRE, jamais derrière
      // le plan puisque le plan est reculé de `eps` au-delà de l'extrémité. Ces
      // triangles portent donc de la vraie couverture, précisément la bande de
      // recouvrement que `eps` existe pour créer.
      for (let k = 0; k < JOIN_SEGMENTS; k++) {
        idx[ii++] = c
        idx[ii++] = c + 1 + k
        idx[ii++] = c + 1 + ((k + 1) % JOIN_SEGMENTS)
      }
    }

    // Quad vers le point suivant.
    if (i < m - 1) {
      let x2 = subX[i + 1]!
      let y2 = subY[i + 1]!
      let x1 = x
      let y1 = y
      const dx0 = x2 - x1
      const dy0 = y2 - y1
      const len0 = Math.hypot(dx0, dy0)
      if (flat && len0 > 0.0005) {
        // caps carrés : le premier/dernier quad déborde d'un demi-rayon —
        // seulement aux VRAIES extrémités, jamais à une coupure.
        if (i === 0 && flatStart) {
          x1 -= (dx0 / len0) * r
          y1 -= (dy0 / len0) * r
        }
        if (i === m - 2 && flatEnd) {
          const r2f = subR[i + 1]!
          x2 += (dx0 / len0) * r2f
          y2 += (dy0 / len0) * r2f
        }
      }
      const dx = x2 - x1
      const dy = y2 - y1
      const len = Math.hypot(dx, dy)
      if (len > 0.0005) {
        const nx = -dy / len
        const ny = dx / len
        const r2 = subR[i + 1]!
        const a = v
        // LES QUADS NE SONT JAMAIS RABATTUS, et c'est la distinction qui règle le
        // LISERÉ vu par Reda au test du 2026-07-28 (leçon n°69, mesuré : 8 px
        // d'encre devenus papier, éclat de 7 × 20 px). Elle est géométrique, pas
        // empirique :
        //  - un quad a ses deux arêtes AUX sub-points, et le premier sub-point EST
        //    le point de coupure. Un quad ne peut donc pas déborder du plan « à
        //    cause de la coupe » ; s'il déborde, c'est par COURBURE — le ruban
        //    revient sur lui-même, ce qui arrive dès que la brosse est plus épaisse
        //    que le rayon de courbure. Cette encre-là appartient au morceau et
        //    aucun autre ne la fournit : la rabattre, c'est la voler ;
        //  - un DISQUE, lui, déborde systématiquement d'un rayon en arrière du
        //    plan. C'est lui, et lui seul, qui fait l'arrondi.
        // Deux autres fenêtres ont été écrites et mesurées avant de comprendre ça,
        // toutes deux PIRES : « le disque chevauche le plan » (443 px d'encre
        // perdus — sur une courbe la distance au plan SATURE sous le rayon, le run
        // couvrait tout le morceau) et une fenêtre de distance au point de coupure
        // (443 px aussi — sur une courbe serrée le retour du ruban est à moins d'un
        // rayon). Ce que la primitive ne ferme pas reste un RÉSIDU connu : 4 px sur
        // le cas extrême r/R = 0,89 (mur n°5 du plan de vague).
        pos[v * 2] = x1 + nx * r
        pos[v * 2 + 1] = y1 + ny * r
        v++
        pos[v * 2] = x1 - nx * r
        pos[v * 2 + 1] = y1 - ny * r
        v++
        pos[v * 2] = x2 + nx * r2
        pos[v * 2 + 1] = y2 + ny * r2
        v++
        pos[v * 2] = x2 - nx * r2
        pos[v * 2 + 1] = y2 - ny * r2
        v++
        idx[ii++] = a
        idx[ii++] = a + 1
        idx[ii++] = a + 2
        idx[ii++] = a + 1
        idx[ii++] = a + 3
        idx[ii++] = a + 2
      }
    }

    // Arc parcouru jusqu'au sub-point SUIVANT. Sur les positions de la spline,
    // pas sur `x1`/`x2` que le cap carré de l'embout plat déplace ; et sous
    // `needArc`, pour ne pas ajouter un `Math.hypot` par sub-point au trait en
    // cours, à chaque frame, pour un cas qui ne s'y présente jamais.
    if (needArc && i < m - 1) {
      const ddx = subX[i + 1]! - x
      const ddy = subY[i + 1]! - y
      arc += Math.hypot(ddx, ddy)
    }
  }

  return { positions: pos, uvs: scratchUv, indices: idx, vertexCount: v, indexCount: ii }
}
