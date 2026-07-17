/**
 * Semis de traits synthétiques pour les tests de tenue en charge
 * (`?seed=100000`). Déterministe (mulberry32) : même graine, même canvas.
 */

export interface SeedStroke {
  /** triplets x, y, pression — locaux au premier point (0,0). */
  points: Float32Array
  /** origine monde du premier point. */
  originX: number
  originY: number
  color: string
}

function mulberry32(a: number): () => number {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SEED_COLORS = ['#1c1c1e', '#e04a3f', '#2662d9', '#2e9245', '#f2a33c']

export function generateSeed(count: number): SeedStroke[] {
  const rng = mulberry32(0xacab1234)
  const out: SeedStroke[] = new Array(count)
  const R = 9000 // rayon de la zone semée (px monde à ×1)
  for (let s = 0; s < count; s++) {
    const originX = (rng() * 2 - 1) * R
    const originY = (rng() * 2 - 1) * R
    const n = 6 + Math.floor(rng() * 14)
    const pts = new Float32Array(n * 3)
    let x = 0
    let y = 0
    let dir = rng() * Math.PI * 2
    const step = 5 + rng() * 12
    for (let i = 0; i < n; i++) {
      pts[i * 3] = x
      pts[i * 3 + 1] = y
      pts[i * 3 + 2] = 0.35 + rng() * 0.55
      dir += (rng() - 0.5) * 1.4
      x += Math.cos(dir) * step
      y += Math.sin(dir) * step
    }
    out[s] = {
      points: pts,
      originX,
      originY,
      color: SEED_COLORS[Math.floor(rng() * SEED_COLORS.length)]!,
    }
  }
  return out
}
