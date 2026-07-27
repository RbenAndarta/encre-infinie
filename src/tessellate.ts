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
  /** Embout : 'round' (défaut) ou 'flat' (rectangulaire, façon marqueur). */
  tip?: 'round' | 'flat'
  /**
   * Ce bout est-il une VRAIE extrémité de tracé (défaut) ou une COUPURE ?
   *
   * Un bout COUPÉ est TRANCHÉ NET (demande de Reda, 2026-07-27, à son test du
   * cutter) : ni disque de bout, ni cap carré — la géométrie s'arrête pile au
   * point de coupure, sur une arête droite perpendiculaire à la ligne
   * centrale. C'est ce qu'on attend d'une lame, et c'est ce qu'on voit dès
   * qu'un morceau est DÉPLACÉ : un disque de bout y rendait la coupure
   * arrondie, donc molle.
   *
   * Ça ne rouvre PAS la coupure sur les morceaux laissés en place : le point
   * de coupure est partagé et les deux derniers segments de part et d'autre
   * sont colinéaires (le point est né SUR un segment), donc les deux arêtes
   * droites se referment l'une sur l'autre. Le fuseau, lui, est déjà
   * neutralisé par le bakage du rayon (point 3).
   */
  capStart?: boolean
  capEnd?: boolean
  /**
   * Autorise le TRANCHAGE NET des bouts coupés (cf. `capStart`/`capEnd`).
   *
   * Décidé au rendu, pas dans le document : c'est `tessOptionsFor` qui le pose,
   * et seulement pour de l'encre OPAQUE. Sur de l'encre TRANSLUCIDE, trancher
   * la géométrie au plan de coupe fait perdre de l'encre le long des arêtes à
   * couverture partielle qui apparaissent alors dans l'intérieur du ruban : la
   * coupe EN PLACE se lit comme une couture claire (mesuré le 2026-07-27 :
   * 1 264 px différents et un creux de 250 → 184 dans la colonne de coupure,
   * contre 155 px et aucun creux sans tranchage). Un bout coupé translucide
   * garde donc son disque, donc son arrondi — limite CONNUE, à arbitrer avec
   * Reda, de la même famille que la leçon n°62.
   */
  netCut?: boolean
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
 * Lisse rawX/rawY/rawR[0..n) vers subX/subY/subR : la courbe passe par les
 * points milieux avec les points d'entrée comme contrôles. La subdivision est
 * proportionnelle à l'angle du virage — les lignes droites ne coûtent rien.
 * Retourne le nombre de points lissés.
 */
function smoothCenterline(n: number, quality: number): number {
  if (n <= 2) {
    ensureSub(n)
    for (let i = 0; i < n; i++) {
      subX[i] = rawX[i]!
      subY[i] = rawY[i]!
      subR[i] = rawR[i]!
    }
    return n
  }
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
    if (tStart > 0 && p.runningLength < tStart) {
      const t = p.runningLength / tStart
      r *= t * (2 - t)
    }
    if (tEnd > 0) {
      const rem = total - p.runningLength
      if (rem < tEnd) {
        const t = rem / tEnd
        r *= t * (2 - t)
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
 * PLANS DE COUPE du tracé en cours de tessellation (px de dessin), et sommet
 * projeté par `applyCutClamp`. Au niveau module comme le reste des tampons de
 * ce fichier : la tessellation est sur le chemin pointeur→pixel, elle n'alloue
 * rien et ne crée aucune fermeture par appel.
 *
 * Convention : `n` est la normale INTÉRIEURE (elle pointe vers la matière du
 * morceau), si bien qu'un sommet est « derrière le plan » quand
 * `dot(sommet − p, n) < 0`. On le ramène alors SUR le plan, ce qui transforme
 * la moitié débordante d'un disque en une arête droite.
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
let clampedX = 0
let clampedY = 0

/**
 * Projette (`vx`, `vy`) sur ceux des deux plans de coupe qu'il dépasse, et
 * dépose le résultat dans `clampedX`/`clampedY`. Les deux tests sont armés
 * séparément par l'appelant (fenêtre d'arc), et un morceau très court peut être
 * tranché des DEUX côtés.
 *
 * PASSE UNIQUE, à dessein (relevé par la garde adverse, qui a refait la preuve) :
 * projeter sur le plan de début peut en principe éloigner du plan de fin, mais
 * pas ici. Les deux normales vérifient `ns · ne = −(d₁ · dₙ)`, donc : morceau
 * droit ⇒ plans ANTIPARALLÈLES, les demi-plans forment une lame d'épaisseur
 * `L + 2ε` jamais vide et un sommet ne peut violer les deux ; morceau qui
 * rebrousse ⇒ normales quasi confondues, projeter sur l'une rapproche de
 * l'autre ; bouts orthogonaux ⇒ projections indépendantes. Ne pas transformer en
 * boucle « jusqu'à convergence » sans refaire cette analyse.
 */
function applyCutClamp(vx: number, vy: number, doStart: boolean, doEnd: boolean): void {
  if (doStart) {
    const d = (vx - cutSpx) * cutSnx + (vy - cutSpy) * cutSny
    if (d < 0) {
      vx -= cutSnx * d
      vy -= cutSny * d
    }
  }
  if (doEnd) {
    const d = (vx - cutEpx) * cutEnx + (vy - cutEpy) * cutEny
    if (d < 0) {
      vx -= cutEnx * d
      vy -= cutEny * d
    }
  }
  clampedX = vx
  clampedY = vy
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
  const m = smoothCenterline(n, Math.min(20, Math.sqrt(detail)))

  // Passe 3 — géométrie (borne haute : un disque par point + un quad par segment).
  const JOIN_SEGMENTS = segmentsFor(maxR, detail)
  const { cos: COS, sin: SIN } = lutFor(JOIN_SEGMENTS)
  const quads = Math.max(0, m - 1)
  ensureGeometry((m * (JOIN_SEGMENTS + 1) + quads * 4) * 2, m * JOIN_SEGMENTS * 3 + quads * 6)
  const pos = scratchPos
  const idx = scratchIdx
  const flat = opts.tip === 'flat'
  /**
   * Bouts COUPÉS (lasso, cutter) : TRANCHÉS NET. Ni disque de bout, ni cap
   * carré — le ruban s'arrête sur l'arête droite du dernier quad, qui est
   * perpendiculaire à la ligne centrale. C'est la demande de Reda à son test
   * du cutter (2026-07-27) : une lame ne laisse pas un bout arrondi.
   *
   * SAUTER LE DISQUE DE BOUT NE SUFFIT PAS — mesuré au banc le 2026-07-27,
   * après l'avoir cru : les disques des sub-points SUIVANTS sont centrés à
   * quelques px du point de coupure et débordent CHACUN d'un rayon en arrière
   * du plan ; leur union reformait un bout arrondi de 14 px (profil relevé de
   * x=386 à x=400 sur une brosse de rayon 21). Il faut donc TRANCHER la
   * géométrie : tout sommet situé derrière le plan de coupe y est projeté
   * (`applyCutClamp`).
   *
   * La continuité des morceaux LAISSÉS EN PLACE est acquise malgré tout : le
   * point de coupure naît SUR un segment du tracé, donc le dernier segment du
   * morceau amont et le premier du morceau aval sont COLINÉAIRES — les deux
   * morceaux sont tranchés par le MÊME plan, en sens opposés, et se referment
   * l'un sur l'autre sans recouvrement ni jour (mesuré : 0 pixel différent).
   */
  const isCutStart = opts.capStart === false
  const isCutEnd = opts.capEnd === false
  const flatStart = flat && !isCutStart
  const flatEnd = flat && !isCutEnd
  // TRANCHAGE : réservé à l'encre opaque (cf. `netCut`). Hors de ce cas, la
  // géométrie est celle d'avant ce diff, à la ligne près.
  const netCut = opts.netCut === true
  const clipStart = netCut && isCutStart
  const clipEnd = netCut && isCutEnd
  // Normale des plans = direction du PREMIER / DERNIER segment BRUT, et non du
  // premier sub-segment de la spline. C'est ce qui garantit que les deux
  // morceaux d'une même coupure sont tranchés par le MÊME plan : leur segment
  // commun est celui que le point de coupure a scindé, donc colinéaire des deux
  // côtés, là où deux voisinages de spline différents donneraient deux plans
  // légèrement tournés — un jour d'épaisseur sub-pixel, invisible à ×1 et bien
  // visible au zoom profond (leçon n°61 : mesurer à plusieurs paliers).
  cutSOn = false
  cutEOn = false
  // Les deux morceaux se CHEVAUCHENT d'un peu moins d'un pixel écran au lieu de
  // se toucher exactement : le plan est reculé de `eps` vers l'extérieur. Sans
  // ça, les pixels à cheval sur la frontière ne reçoivent que la couverture
  // PARTIELLE d'un seul des deux morceaux — sur une encre translucide, ça se lit
  // comme une couture claire (mesuré : 1 265 px différents, creux à 135 sur 250
  // dans la colonne de coupure). Le chevauchement, lui, est GRATUIT : les
  // morceaux partagent l'`order` du parent, donc la même profondeur, donc le
  // second est rejeté par `LESS` exactement comme les auto-recouvrements d'un
  // trait unique (leçon n°61).
  // `eps` est en px de DESSIN : on divise 0,7 px ÉCRAN par le zoom APPARENT du
  // trait, pour que le débord vaille ~0,7 px à l'écran à tous les paliers de
  // zoom — invisible sur un bout séparé comme à la jonction.
  //
  // Le zoom apparent n'est PAS toujours `detail` : sur un trait à épaisseur
  // VERROUILLÉE, `tessOptionsFor` force `detail = 1` et met le zoom apparent
  // dans `radiusScale` (= drawZoom / camZoom). Lire `detail` seul aurait donné
  // 0,7 px de dessin, soit 7 px ÉCRAN à ×10 — un débord bien visible sur un
  // morceau séparé (leçon n°50 : la bonne unité mais le mauvais référentiel).
  const rs = opts.radiusScale ?? 1
  const apparent = Math.max(detail, rs > 1e-9 ? 1 / rs : 1)
  const eps = 0.7 / apparent
  // Deux régimes où la promesse « ~0,7 px écran » ne tient pas, tous deux sans
  // conséquence visible et consignés pour que personne ne les redécouvre :
  //  - brosse plus fine que 0,7 px de dessin (`maxR < eps`) : le plan est reculé
  //    plus loin que la couronne ne porte, donc plus rien n'est rabattu et le
  //    bout reste rond — d'un rayon inférieur au pixel, invisible par
  //    construction ;
  //  - `apparent` au-delà de ~2·10⁴ : `eps` tombe sous le quantum Float32 des
  //    coordonnées (`subX`, `scratchPos`) et le recul est avalé par l'arrondi.
  // La FENÊTRE, elle, est cohérente en unités dans tous les cas : `arc` et
  // `maxR` sont l'un et l'autre en px de dessin, et `maxR` porte déjà
  // `radiusScale` — exactement le facteur qui a servi à décaler les sommets.
  if (clipStart && n >= 2) {
    const dx = rawX[1]! - rawX[0]!
    const dy = rawY[1]! - rawY[0]!
    const L = Math.hypot(dx, dy)
    if (L > 1e-9) {
      cutSOn = true
      cutSnx = dx / L
      cutSny = dy / L
      cutSpx = subX[0]! - cutSnx * eps
      cutSpy = subY[0]! - cutSny * eps
    }
  }
  if (clipEnd && n >= 2) {
    const dx = rawX[n - 1]! - rawX[n - 2]!
    const dy = rawY[n - 1]! - rawY[n - 2]!
    const L = Math.hypot(dx, dy)
    if (L > 1e-9) {
      cutEOn = true
      cutEnx = -dx / L
      cutEny = -dy / L
      cutEpx = subX[m - 1]! - cutEnx * eps
      cutEpy = subY[m - 1]! - cutEny * eps
    }
  }
  // FENÊTRE d'application, en longueur d'ARC depuis le bout : seuls les sommets
  // à moins d'un rayon max du point de coupure peuvent déborder du plan. Hors
  // de cette fenêtre, un tracé qui revient sur ses pas (crochet, boucle)
  // repasserait derrière le plan et se ferait raboter à tort — le tranchage
  // doit rester LOCAL au bout coupé. Le total ne se calcule que pour un morceau
  // coupé : un trait ordinaire ne paie pas cette boucle.
  //
  // LIMITE CONNUE, relevée par la garde adverse et non refermée : la fenêtre
  // réduit ce défaut, elle ne l'élimine pas. Un tracé qui fait une ÉPINGLE à
  // moins d'un rayon d'arc du point de coupure a ses sommets derrière le plan et
  // se fait aplatir là — cette encre-là n'appartient à aucun autre morceau, donc
  // rien ne la recouvre. Un demi-plan ne sait pas distinguer « le bout qui
  // déborde » de « la matière qui revient » : le fermer demanderait de clipper
  // par primitive d'appartenance, pas par plan. Test qui le montre : couper en
  // travers d'un trait qui fait une épingle à moins d'un rayon de brosse du
  // croisement.
  //
  // Le choix de l'ARC n'est pas une approximation de commodité (précision de la
  // garde adverse) : la quantité qui décide vraiment est la distance PROJETÉE sur
  // la normale du plan, et arc ≥ corde ≥ projection. La fenêtre est donc plus
  // ÉTROITE que ne l'exigerait une borne exacte, et son erreur va dans le sens
  // « on ne rabote pas » plutôt que « on rabote à tort » — c'est ce qui rend la
  // limite ci-dessus unilatérale.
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
    // Trois comparaisons par sub-point, court-circuitées par `needArc` : sur un
    // trait ordinaire, `cutSOn`/`cutEOn` sont faux et rien n'est évalué.
    const clampS = cutSOn && arc <= maxR
    const clampE = cutEOn && arcTotal - arc <= maxR
    const anyClamp = clampS || clampE

    // Disque à CHAQUE point : cap aux extrémités, joint rond partout ailleurs.
    // Le trou d'onglet entre deux quads est proportionnel au rayon (et
    // multiplié par le zoom) : seul le disque systématique est étanche à
    // toutes les épaisseurs et tous les niveaux de zoom.
    // Embout plat : pas de disque aux extrémités (le quad est prolongé en
    // cap carré à la place) — le rendu marqueur du surligneur.
    // BOUT COUPÉ : les sommets du disque situés derrière le plan y sont RABATTUS
    // (le disque devient un demi-disque à arête droite). Trois écritures et
    // trois mesures pour arriver ici (2026-07-27, coupe EN PLACE, fenêtre
    // 80 × 60 px, brosse translucide) :
    //  - sauter le seul disque de BOUT : inopérant, les disques des sub-points
    //    suivants débordent chacun d'un rayon en arrière du plan (arrondi de
    //    14 px mesuré) ;
    //  - OMETTRE tout disque qui traverse le plan : 2 701 px différents, un vrai
    //    trou — les quads seuls ne portent pas la couverture ;
    //  - RABATTRE : opaque PARFAIT (0 px différent sur 9 600), translucide
    //    imparfait (voir le journal du banc et le rapport à Reda).
    // Les triangles dont les DEUX sommets de couronne sont rabattus sont d'aire
    // nulle : ils ne peignent rien mais écriraient de la profondeur en
    // couverture partielle. On ne les émet pas.
    const skipDisk =
      ((i === 0 && (flatStart || clipStart)) || (i === m - 1 && (flat || clipEnd))) && m > 1
    if (!skipDisk) {
      const c = v
      if (anyClamp) {
        applyCutClamp(x, y, clampS, clampE)
        pos[v * 2] = clampedX
        pos[v * 2 + 1] = clampedY
      } else {
        pos[v * 2] = x
        pos[v * 2 + 1] = y
      }
      v++
      // Même hissage que pour les quads : le chemin nominal ne paie pas un test
      // par sommet de couronne (jusqu'à 96 par disque, par sub-point, par frame).
      if (anyClamp) {
        for (let k = 0; k < JOIN_SEGMENTS; k++) {
          applyCutClamp(x + COS[k]! * r, y + SIN[k]! * r, clampS, clampE)
          pos[v * 2] = clampedX
          pos[v * 2 + 1] = clampedY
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
      // « d'aire nulle » : c'était FAUX (garde adverse) — le troisième sommet est
      // le CENTRE, jamais derrière le plan puisque le plan est reculé de `eps`
      // au-delà de l'extrémité. Ces triangles portent donc de la vraie
      // couverture, précisément la bande de recouvrement que `eps` existe pour
      // créer. Les sauter n'avait rien amélioré (1 265 px différents avec comme
      // sans, sur translucide) et cassait le mécanisme dont dépendra une
      // éventuelle extension de `netCut`.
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
        // Les 4 coins passent par le même tranchage que les disques : le
        // premier quad démarre sur le point de coupure, mais son arête part
        // perpendiculairement au premier SUB-segment de la spline, qui peut
        // être légèrement tourné par rapport au plan — un coin déborderait.
        //
        // BRANCHEMENT HISSÉ D'UN CRAN, et c'est mesuré, pas esthétique : la
        // version qui écrivait les 4 coins par une boucle `q` (3 ternaires + un
        // modulo + un test par coin) coûtait **+45 % sur la boucle de quads** —
        // +0,024 ms à m = 1 200, +0,065 ms à m = 4 000 — pour un résultat
        // BIT-IDENTIQUE sur tout trait ordinaire, à chaque frame du trait en
        // cours (relevé et chiffré par la garde adverse). Le chemin nominal
        // retrouve donc ses 4 écritures droites, et le tranchage vit dans sa
        // propre branche.
        if (anyClamp) {
          for (let q = 0; q < 4; q++) {
            const qx = q < 2 ? x1 : x2
            const qy = q < 2 ? y1 : y2
            const qr = q < 2 ? r : r2
            const sg = q % 2 === 0 ? 1 : -1
            applyCutClamp(qx + nx * qr * sg, qy + ny * qr * sg, clampS, clampE)
            pos[v * 2] = clampedX
            pos[v * 2 + 1] = clampedY
            v++
          }
        } else {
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
        }
        idx[ii++] = a
        idx[ii++] = a + 1
        idx[ii++] = a + 2
        idx[ii++] = a + 1
        idx[ii++] = a + 3
        idx[ii++] = a + 2
      }
    }

    // Arc parcouru jusqu'au sub-point SUIVANT (fenêtre de tranchage). Calculé
    // sur les positions de la spline, pas sur `x1`/`x2` que le cap carré de
    // l'embout plat déplace. Sous `needArc` : sans ce garde, un `Math.hypot` par
    // sub-point s'ajoutait à CHAQUE tessellation, donc au trait en cours à
    // chaque frame — du travail sur le chemin pointeur→pixel pour un cas qui n'y
    // arrive jamais (un trait qu'on dessine n'a pas de bout coupé).
    if (needArc && i < m - 1) arc += Math.hypot(subX[i + 1]! - x, subY[i + 1]! - y)
  }

  return { positions: pos, uvs: scratchUv, indices: idx, vertexCount: v, indexCount: ii }
}
