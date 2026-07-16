import { getStrokePoints } from 'perfect-freehand'

/**
 * Tessellation d'un trait en triangles : un quad par segment + un disque par
 * point (joints et caps ronds). Contrairement au remplissage earcut du contour
 * perfect-freehand, l'auto-intersection (zigzags, boucles, gribouillis) ne
 * produit ici que du recouvrement opaque — jamais de zones parasites remplies.
 *
 * Buffers scratch réutilisés entre les appels : zéro allocation en régime
 * établi pendant le dessin.
 */

export interface BrushOptions {
  size: number
  thinning: number
  streamline: number
  simulatePressure: boolean
}

export interface StrokeGeometry {
  /** Buffers partagés : ne lire que les `vertexCount * 2` / `indexCount` premiers éléments. */
  positions: Float32Array
  uvs: Float32Array
  indices: Uint32Array
  vertexCount: number
  indexCount: number
}

const JOIN_SEGMENTS = 12
const COS: number[] = []
const SIN: number[] = []
for (let k = 0; k < JOIN_SEGMENTS; k++) {
  const a = (k / JOIN_SEGMENTS) * Math.PI * 2
  COS.push(Math.cos(a))
  SIN.push(Math.sin(a))
}

let posCap = 1 << 15
let idxCap = 1 << 15
let radCap = 1 << 12
let scratchPos = new Float32Array(posCap)
let scratchUv = new Float32Array(posCap) // jamais écrit : que des zéros
let scratchIdx = new Uint32Array(idxCap)
let scratchRad = new Float32Array(radCap)

function ensureCapacity(floats: number, indices: number, points: number): void {
  if (floats > posCap) {
    while (posCap < floats) posCap *= 2
    scratchPos = new Float32Array(posCap)
    scratchUv = new Float32Array(posCap)
  }
  if (indices > idxCap) {
    while (idxCap < indices) idxCap *= 2
    scratchIdx = new Uint32Array(idxCap)
  }
  if (points > radCap) {
    while (radCap < points) radCap *= 2
    scratchRad = new Float32Array(radCap)
  }
}

export function tessellateStroke(rawPoints: number[][], opts: BrushOptions): StrokeGeometry {
  const pts = getStrokePoints(rawPoints, { size: opts.size, streamline: opts.streamline })
  const n = pts.length
  const quads = Math.max(0, n - 1)
  ensureCapacity(
    (n * (JOIN_SEGMENTS + 1) + quads * 4) * 2,
    n * JOIN_SEGMENTS * 3 + quads * 6,
    n,
  )
  const pos = scratchPos
  const idx = scratchIdx

  // Passe 1 — rayon par point (pression réelle ou simulée par la vitesse,
  // même dynamique que perfect-freehand).
  let simPressure = 0.5
  for (let i = 0; i < n; i++) {
    const p = pts[i]!
    let pressure = p.pressure
    if (opts.simulatePressure) {
      const sp = Math.min(1, p.distance / opts.size)
      const rp = Math.min(1, 1 - sp)
      simPressure = Math.min(1, simPressure + (rp - simPressure) * (sp / 2))
      pressure = simPressure
    }
    const r = opts.size * (0.5 - opts.thinning * (0.5 - pressure))
    scratchRad[i] = Math.max(r, 0.35)
  }

  // Passe 2 — géométrie.
  let v = 0
  let ii = 0
  for (let i = 0; i < n; i++) {
    const p = pts[i]!
    const x = p.point[0]!
    const y = p.point[1]!
    const r = scratchRad[i]!

    // Disque : cap au premier/dernier point, joint rond partout ailleurs.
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

    // Quad vers le point suivant.
    if (i < n - 1) {
      const q = pts[i + 1]!
      const x2 = q.point[0]!
      const y2 = q.point[1]!
      const dx = x2 - x
      const dy = y2 - y
      const len = Math.hypot(dx, dy)
      if (len > 0.0005) {
        const nx = -dy / len
        const ny = dx / len
        const r2 = scratchRad[i + 1]!
        const a = v
        pos[v * 2] = x + nx * r
        pos[v * 2 + 1] = y + ny * r
        v++
        pos[v * 2] = x - nx * r
        pos[v * 2 + 1] = y - ny * r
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
