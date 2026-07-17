/**
 * QuickShape façon Procreate : quand la pointe reste immobile en fin de
 * geste, le tracé approximatif est remplacé par la forme parfaite détectée
 * (ligne droite ou cercle/ellipse). Détection purement géométrique sur les
 * points bruts — hors chemin chaud (appelée une seule fois par maintien).
 */

function meanPressure(points: number[][]): number {
  let s = 0
  for (const p of points) s += p[2] ?? 0.5
  return s / points.length
}

export type ShapeResult =
  | { kind: 'line'; points: number[][]; x0: number; y0: number; press: number }
  | {
      kind: 'ellipse'
      points: number[][]
      ex: number
      ey: number
      rx: number
      ry: number
      a0: number
      dir: number
      press: number
    }

export function linePoints(x0: number, y0: number, x1: number, y1: number, press: number): number[][] {
  const out: number[][] = []
  for (let i = 0; i <= 16; i++) {
    out.push([x0 + ((x1 - x0) * i) / 16, y0 + ((y1 - y0) * i) / 16, press])
  }
  return out
}

export function ellipsePoints(
  ex: number,
  ey: number,
  rx: number,
  ry: number,
  a0: number,
  dir: number,
  press: number,
  rot = 0,
): number[][] {
  const cr = Math.cos(rot)
  const sr = Math.sin(rot)
  const out: number[][] = []
  for (let i = 0; i <= 64; i++) {
    const a = a0 + dir * (i / 64) * Math.PI * 2
    const px = Math.cos(a) * rx
    const py = Math.sin(a) * ry
    out.push([ex + px * cr - py * sr, ey + px * sr + py * cr, press])
  }
  return out
}

export function quickShape(points: number[][]): ShapeResult | null {
  const n = points.length
  if (n < 8) return null
  const first = points[0]!
  const last = points[n - 1]!
  const press = meanPressure(points)

  // --- ligne droite ---
  const cx = last[0]! - first[0]!
  const cy = last[1]! - first[1]!
  const chord = Math.hypot(cx, cy)
  if (chord > 40) {
    let maxDev = 0
    for (const p of points) {
      const t = ((p[0]! - first[0]!) * cx + (p[1]! - first[1]!) * cy) / (chord * chord)
      const tt = Math.max(0, Math.min(1, t))
      const dx = p[0]! - (first[0]! + cx * tt)
      const dy = p[1]! - (first[1]! + cy * tt)
      const d = Math.hypot(dx, dy)
      if (d > maxDev) maxDev = d
    }
    if (maxDev < Math.max(10, chord * 0.055)) {
      return {
        kind: 'line',
        points: linePoints(first[0]!, first[1]!, last[0]!, last[1]!, press),
        x0: first[0]!,
        y0: first[1]!,
        press,
      }
    }
  }

  // --- cercle / ellipse (axes alignés) ---
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    if (p[0]! < minX) minX = p[0]!
    if (p[0]! > maxX) maxX = p[0]!
    if (p[1]! < minY) minY = p[1]!
    if (p[1]! > maxY) maxY = p[1]!
  }
  const ex = (minX + maxX) / 2
  const ey = (minY + maxY) / 2
  const rx = (maxX - minX) / 2
  const ry = (maxY - minY) / 2
  if (rx < 15 || ry < 15) return null
  // erreur moyenne à l'ellipse + couverture angulaire
  let err = 0
  let angPrev = Math.atan2((first[1]! - ey) / ry, (first[0]! - ex) / rx)
  let coverage = 0
  for (const p of points) {
    const nx = (p[0]! - ex) / rx
    const ny = (p[1]! - ey) / ry
    err += Math.abs(Math.hypot(nx, ny) - 1)
    const a = Math.atan2(ny, nx)
    let da = a - angPrev
    while (da > Math.PI) da -= Math.PI * 2
    while (da < -Math.PI) da += Math.PI * 2
    coverage += da
    angPrev = a
  }
  err /= n
  if (err < 0.18 && Math.abs(coverage) > Math.PI * 1.5) {
    const a0 = Math.atan2((first[1]! - ey) / ry, (first[0]! - ex) / rx)
    const dir = Math.sign(coverage) || 1
    return {
      kind: 'ellipse',
      points: ellipsePoints(ex, ey, rx, ry, a0, dir, press),
      ex,
      ey,
      rx,
      ry,
      a0,
      dir,
      press,
    }
  }
  return null
}
