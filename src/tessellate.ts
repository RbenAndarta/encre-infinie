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

export function tessellateStroke(
  rawPoints: number[][] | Float32Array,
  opts: BrushOptions,
): StrokeGeometry {
  let input: number[][]
  if (Array.isArray(rawPoints)) {
    input = rawPoints
  } else {
    // triplets x, y, pression compactés (traits stockés)
    const count = rawPoints.length / 3
    input = new Array<number[]>(count)
    for (let i = 0; i < count; i++) {
      input[i] = [rawPoints[i * 3]!, rawPoints[i * 3 + 1]!, rawPoints[i * 3 + 2]!]
    }
  }
  const pts = getStrokePoints(input, { size: opts.size, streamline: opts.streamline })
  const n = pts.length
  if (n === 0) {
    return { positions: scratchPos, uvs: scratchUv, indices: scratchIdx, vertexCount: 0, indexCount: 0 }
  }
  ensureRaw(n)
  const detail = Math.min(Math.max(opts.detail ?? 1, 1), 1e6)

  // Passe 1 — centres + rayon par point (pression réelle ou simulée par la
  // vitesse, même dynamique que perfect-freehand), puis fuseaux d'extrémités.
  const total = pts[n - 1]!.runningLength
  // Sur un trait court, les fuseaux se réduisent pour ne jamais l'avaler.
  const tStart = Math.min(opts.taperStart ?? 0, total * 0.4)
  const tEnd = Math.min(opts.taperEnd ?? 0, total * 0.4)
  let simPressure = 0.5
  let maxR = 0
  for (let i = 0; i < n; i++) {
    const p = pts[i]!
    rawX[i] = p.point[0]!
    rawY[i] = p.point[1]!
    let pressure = p.pressure
    if (opts.simulatePressure) {
      const sp = Math.min(1, p.distance / opts.size)
      const rp = Math.min(1, 1 - sp)
      simPressure = Math.min(1, simPressure + (rp - simPressure) * (sp / 2))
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
    if (r < 0.05) r = 0.05
    rawR[i] = r
    if (r > maxR) maxR = r
  }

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
  let v = 0
  let ii = 0

  for (let i = 0; i < m; i++) {
    const x = subX[i]!
    const y = subY[i]!
    const r = subR[i]!

    // Disque à CHAQUE point : cap aux extrémités, joint rond partout ailleurs.
    // Le trou d'onglet entre deux quads est proportionnel au rayon (et
    // multiplié par le zoom) : seul le disque systématique est étanche à
    // toutes les épaisseurs et tous les niveaux de zoom.
    // Embout plat : pas de disque aux extrémités (le quad est prolongé en
    // cap carré à la place) — le rendu marqueur du surligneur.
    const skipDisk = flat && (i === 0 || i === m - 1) && m > 1
    if (!skipDisk) {
      const c = v
      pos[v * 2] = x
      pos[v * 2 + 1] = y
      v++
      for (let k = 0; k < JOIN_SEGMENTS; k++) {
        pos[v * 2] = x + COS[k]! * r
        pos[v * 2 + 1] = y + SIN[k]! * r
        v++
      }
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
        // caps carrés : le premier/dernier quad déborde d'un demi-rayon
        if (i === 0) {
          x1 -= (dx0 / len0) * r
          y1 -= (dy0 / len0) * r
        }
        if (i === m - 2) {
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
  }

  return { positions: pos, uvs: scratchUv, indices: idx, vertexCount: v, indexCount: ii }
}
