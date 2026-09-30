/**
 * SCÈNE SYNTHÉTIQUE DU SPIKE D0′ — 2 000 traits doux déterministes.
 *
 * Plages imposées par la décision d'arbitrage (`docs/moteur-brosses/spec.md`
 * § 6) : longueurs 100-2 000 px, rayons 5-60 px, dureté 0-50 %, sur la cible
 * 2 880 × 1 800 (l'Air à dpr 2). Les « px » sont ceux de la CIBLE à ×1 : une
 * unité de scène = un pixel de l'image rendue quand le zoom vaut 1.
 *
 * Distributions : longueur et rayon LOG-UNIFORMES (beaucoup de petits traits,
 * quelques grands lavis — la forme d'une vraie peinture) ; en uniforme, la
 * profondeur moyenne doublerait (le banc la mesure et la rend, et accepte
 * `?repartition=uniforme` pour la borne pessimiste). Formes : zigzags bombés qui
 * se RECROISENT, boucles (trochoïdes), spirales serrées (spires qui se
 * recouvrent), courbes simples — la disposition impose des recroisements dans
 * le trait et une profondeur ≥ 3 sur l'essentiel de la surface encrée.
 *
 * Tout est en f64 côté CPU ; les éléments d'une VUE sont exprimés dans un
 * repère LOCAL centré sur la vue (comme le repère d'un chunk ou de la loupe au
 * moteur, § 6 g) : aucune coordonnée f32 n'est grande, à aucun zoom.
 */

import {
  type Elements,
  type LigneCentrale,
  type Rect,
  type Rendu,
  type Tolerances,
  FLOTTANTS_PAR_ELEMENT,
  decimer,
  nouveauxElements,
  tolerancesPour,
} from '../../src/couverture/modele'

/** Générateur déterministe (mulberry32). */
export function alea(graine: number): () => number {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const LARGEUR = 2880
export const HAUTEUR = 1800

export interface TraitSynthetique {
  forme: 'zigzag' | 'boucles' | 'spirale' | 'courbe'
  /** Position en SCÈNE au paramètre φ ∈ [0, phiMax]. */
  pos: (phi: number) => [number, number]
  phiMax: number
  /** Rayon (unités de scène) et opacité au paramètre normalisé s = φ / phiMax. */
  rayon: (s: number) => number
  opacite: (s: number) => number
  rayonBase: number
  longueur: number
  rendu: Rendu
  couleur: [number, number, number]
  /** Échantillonnage grossier (~2 unités de scène) : φ, x, y, rayon. */
  grossier: { phi: Float64Array; x: Float64Array; y: Float64Array; r: Float64Array; u: Float64Array; n: number }
}

function logUniforme(r: () => number, a: number, b: number): number {
  return a * Math.pow(b / a, r())
}

function hsv(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h * 6) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return [f(5), f(3), f(1)]
}

/**
 * Les 2 000 traits. `repartition` : 'log' (défaut) ou 'uniforme' (borne
 * pessimiste). Déterministe pour une graine donnée.
 */
export function genererScene(nTraits = 2000, graine = 20260930, repartition: 'log' | 'uniforme' = 'log'): TraitSynthetique[] {
  const r = alea(graine)
  const traits: TraitSynthetique[] = []
  for (let i = 0; i < nTraits; i++) {
    const L = repartition === 'log' ? logUniforme(r, 100, 2000) : 100 + r() * 1900
    const R = repartition === 'log' ? logUniforme(r, 5, 60) : 5 + r() * 55
    const tirage = r()
    const forme: TraitSynthetique['forme'] = tirage < 0.35 ? 'zigzag' : tirage < 0.55 ? 'boucles' : tirage < 0.7 ? 'spirale' : 'courbe'
    const angle = r() * Math.PI * 2
    const ca = Math.cos(angle)
    const sa = Math.sin(angle)
    // Centre : légèrement au-delà du cadre (des traits qui en sortent, comme en vrai).
    const cx = (r() * 1.1 - 0.05) * LARGEUR
    const cy = (r() * 1.1 - 0.05) * HAUTEUR
    let brut: (phi: number) => [number, number]
    let phiMax: number
    if (forme === 'zigzag') {
      const demi = 2 + Math.floor(r() * 6)
      const A = Math.max(1.5 * R, L / (demi * 2 * 1.1))
      const a = R * (0.6 + r() * 1.0)
      const T = a * (0.55 + r() * 0.45)
      brut = (p) => [-A * Math.cos(p), (a * p) / Math.PI - T * Math.sin(p)]
      phiMax = demi * Math.PI
    } else if (forme === 'boucles') {
      const b = R * (1.5 + r() * 2.5)
      const c = b * (0.3 + r() * 0.5)
      brut = (p) => [c * p - b * Math.sin(p), -b * Math.cos(p)]
      phiMax = 1e9
    } else if (forme === 'spirale') {
      const pas = R * (1.2 + r() * 1.2)
      const r0 = R * (0.5 + r())
      brut = (p) => {
        const q = r0 + (pas * p) / (2 * Math.PI)
        return [q * Math.cos(p), q * Math.sin(p)]
      }
      phiMax = 1e9
    } else {
      const amp = L * (0.05 + r() * 0.2)
      const f = 0.5 + r() * 1.5
      const psi = r() * Math.PI * 2
      brut = (p) => [p * L, amp * Math.sin(2 * Math.PI * f * p + psi)]
      phiMax = 1.2
    }
    const pos = (p: number): [number, number] => {
      const [x, y] = brut(p)
      return [cx + x * ca - y * sa, cy + x * sa + y * ca]
    }
    // Échantillonnage grossier à pas d'abscisse ~2, tronqué à la longueur L.
    const gp: number[] = []
    const gx: number[] = []
    const gy: number[] = []
    const gu: number[] = []
    let phi = 0
    let u = 0
    let [px, py] = pos(0)
    gp.push(0)
    gx.push(px)
    gy.push(py)
    gu.push(0)
    while (u < L && phi < phiMax) {
      const [qx, qy] = pos(phi + 1e-5)
      const v = Math.hypot(qx - px, qy - py) / 1e-5
      phi = Math.min(phiMax, phi + 2 / Math.max(v, 1e-3))
      const [nx, ny] = pos(phi)
      u += Math.hypot(nx - px, ny - py)
      px = nx
      py = ny
      gp.push(phi)
      gx.push(px)
      gy.push(py)
      gu.push(u)
    }
    const phiFin = phi
    const f1 = 0.5 + r() * 3
    const p1 = r() * 6.28
    const f2 = 0.5 + r() * 3
    const p2 = r() * 6.28
    const oBase = 0.5 + r() * 0.5
    const rayon = (s: number) => {
      const effile = Math.sqrt(Math.min(1, s / 0.08) * Math.min(1, (1 - s) / 0.08))
      return R * Math.max(0.15, effile) * (0.8 + 0.2 * Math.sin(2 * Math.PI * f1 * s + p1))
    }
    const opacite = (s: number) => Math.min(1, Math.max(0.05, oBase * (0.7 + 0.3 * Math.sin(2 * Math.PI * f2 * s + p2))))
    const n = gp.length
    const g = { phi: Float64Array.from(gp), x: Float64Array.from(gx), y: Float64Array.from(gy), r: new Float64Array(n), u: Float64Array.from(gu), n }
    for (let k = 0; k < n; k++) g.r[k] = rayon(gp[k]! / phiFin)
    traits.push({
      forme,
      pos,
      phiMax: phiFin,
      rayon,
      opacite,
      rayonBase: R,
      longueur: u,
      rendu: { durete: r() * 0.5, plafond: 0.35 + r() * 0.65, accumulation: r(), ecartPassage: 2 },
      couleur: hsv(r(), 0.5 + r() * 0.4, 0.3 + r() * 0.6),
      grossier: g,
    })
  }
  return traits
}

/** Une vue : centre en scène, zoom (px cible par unité de scène). */
export interface Vue {
  cx: number
  cy: number
  zoom: number
}

/** Le rectangle de scène visible (bornes). */
export function rectScene(v: Vue): Rect {
  const dx = LARGEUR / 2 / v.zoom
  const dy = HAUTEUR / 2 / v.zoom
  return { x0: v.cx - dx, y0: v.cy - dy, x1: v.cx + dx, y1: v.cy + dy }
}

/**
 * Les éléments d'un trait POUR UNE VUE, en repère local (origine = centre de
 * la vue, unité = unité de scène ; `pixel` = 1 / zoom) :
 *  1. les plages de φ dont l'encre peut atteindre la vue (échantillons grossiers) ;
 *  2. la ligne FINE de ces plages : pas d'abscisse min(2, √(2·R·pixel)) unités
 *     de scène — 2 px cible à ×1 (la densité d'une ligne subdivisée du moteur),
 *     puis, en plongée, une erreur de corde ≤ ¼ px écran pour le plus petit
 *     rayon de courbure R estimé (la subdivision adaptative du LOD) ;
 *  3. la DÉCIMATION de chaque plage, u gardé continu d'une plage à l'autre.
 * `decime = false` : tolérances quasi nulles — la contre-preuve de K.
 * `tolImposee` : d'autres tolérances (l'étude du levier « tolérance » sur K).
 */
export function elementsPourVue(t: TraitSynthetique, v: Vue, decime = true, tolImposee: Tolerances | null = null): Elements {
  const pixel = 1 / v.zoom
  const rs = rectScene(v)
  const g = t.grossier
  const tol = tolImposee ?? (decime ? tolerancesPour(pixel) : { corde: 1e-12, rayon: 1e-12, opacite: 1e-12, rayonMin: 0.01 * pixel })
  const sortie = nouveauxElements(16)
  sortie.n = 0
  // 1. plages visibles
  const plages: number[] = []
  let debut = -1
  for (let k = 0; k < g.n; k++) {
    const x = g.x[k]!
    const y = g.y[k]!
    const portee = g.r[k]! + 4 + 2 * pixel
    const dx = Math.max(rs.x0 - x, 0, x - rs.x1)
    const dy = Math.max(rs.y0 - y, 0, y - rs.y1)
    const vu = dx * dx + dy * dy <= portee * portee
    if (vu && debut < 0) debut = Math.max(0, k - 1)
    if (!vu && debut >= 0) {
      plages.push(debut, k)
      debut = -1
    }
  }
  if (debut >= 0) plages.push(debut, g.n - 1)
  if (plages.length === 0) return sortie
  // Rayon de courbure minimal, estimé sur les échantillons grossiers.
  let Rmin = Infinity
  for (let k = 1; k + 1 < g.n; k++) {
    const ax = g.x[k]! - g.x[k - 1]!
    const ay = g.y[k]! - g.y[k - 1]!
    const bx = g.x[k + 1]! - g.x[k]!
    const by = g.y[k + 1]! - g.y[k]!
    const la = Math.hypot(ax, ay)
    const lb = Math.hypot(bx, by)
    const s = Math.abs(ax * by - ay * bx) / (la * lb)
    if (s > 1e-9) Rmin = Math.min(Rmin, (0.5 * (la + lb)) / (2 * s))
  }
  const pas = Math.min(2, Math.sqrt(2 * Math.max(Rmin, 1) * pixel))
  const tmp = nouveauxElements(16)
  for (let p = 0; p < plages.length; p += 2) {
    const k0 = plages[p]!
    const k1 = plages[p + 1]!
    const phi0 = g.phi[k0]!
    const phi1 = g.phi[k1]!
    const xs: number[] = []
    const ys: number[] = []
    const rr: number[] = []
    const oo: number[] = []
    let phi = phi0
    for (;;) {
      const [x, y] = t.pos(phi)
      const s = phi / t.phiMax
      xs.push(x - v.cx)
      ys.push(y - v.cy)
      rr.push(t.rayon(s))
      oo.push(t.opacite(s))
      if (phi >= phi1) break
      const [x2, y2] = t.pos(phi + 1e-6)
      const vit = Math.hypot(x2 - x, y2 - y) / 1e-6
      phi = Math.min(phi1, phi + pas / Math.max(vit, 1e-6))
    }
    const ligne: LigneCentrale = { n: xs.length, x: xs, y: ys, r: rr, o: oo }
    decimer(ligne, tol, tmp, g.u[k0]!)
    ajouter(sortie, tmp)
  }
  return sortie
}

function ajouter(dest: Elements, src: Elements): void {
  const F = FLOTTANTS_PAR_ELEMENT
  if (dest.d.length < (dest.n + src.n) * F) {
    const d = new Float64Array((dest.n + src.n) * 2 * F)
    d.set(dest.d.subarray(0, dest.n * F))
    dest.d = d
  }
  dest.d.set(src.d.subarray(0, src.n * F), dest.n * F)
  dest.n += src.n
}

/**
 * La ligne fine d'un trait VIF de `n` points (banc du trait vif, § 6 b) : un
 * zigzag bombé de 30 px de rayon, repère local de la vue ×1.
 */
export function ligneVive(n: number): LigneCentrale {
  const x = new Float64Array(n)
  const y = new Float64Array(n)
  const r = new Float64Array(n)
  const o = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1)
    const phi = s * 6 * Math.PI
    x[i] = -500 + 1000 * s + 60 * Math.sin(phi) - 200 * Math.cos(phi) * 0.3
    y[i] = 300 * Math.cos(phi) - 150 + 40 * Math.sin(3 * phi)
    r[i] = 30 * (0.4 + 0.6 * Math.sqrt(Math.min(1, s / 0.1)))
    o[i] = 0.5 + 0.4 * s
  }
  return { n, x, y, r, o }
}
