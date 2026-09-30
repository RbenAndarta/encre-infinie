/**
 * LA VECTORISATION DE LA ZONE (spec § 2.5, étape 4) — marching squares sur la
 * grille des CENTRES de pixels, chaînage en anneaux fermés, simplification.
 *
 * Pur, sans DOM ni Pixi. Les coordonnées produites sont en px de MASQUE (le
 * centre du pixel `(x, y)` est en `(x + ½, y + ½)`) ; la conversion vers le
 * repère de l'aplat est l'affaire du noyau (une affine, en f64).
 *
 * ═══ LE SOUS-PIXEL NE VIENT PAS D'ICI ═══ Ce module sait OÙ la frontière coupe
 * une arête de la grille (entre un pixel dedans et un pixel dehors) ; il ne sait
 * pas À QUELLE FRACTION. Il le demande à `traversee(p, q)`, fournie par le noyau,
 * qui connaît les sites de la transformée de distance et place le point sur la
 * médiatrice des deux sources — c'est le « champ signé d_O − d_F » du § 2.5,
 * évalué là seulement où il sert : sur les arêtes de bord.
 *
 * ═══ SENS DE PARCOURS ═══ Chaque segment laisse le DEDANS à sa gauche À
 * L'ÉCRAN (y vers le bas). Le chaînage garde ce sens ; l'orientation finale
 * (extérieur / trous) se décide par l'aire signée, mesurée — pas supposée
 * (même doctrine que `emettreContour`).
 *
 * Coins de cellule, dans le sens horaire À L'ÉCRAN : v0 haut-gauche, v1
 * haut-droit, v2 bas-droit, v3 bas-gauche ; arêtes e0 = v0v1 (haut), e1 = v1v2
 * (droite), e2 = v2v3 (bas), e3 = v3v0 (gauche). Un segment part d'une arête où
 * l'on ENTRE dans le dedans (parcours horaire des coins) et va à l'arête où l'on
 * en SORT. Aux deux cas de selle (5 et 10), le dedans est tenu CONNEXE par la
 * diagonale : la zone remplie est d'un seul tenant autant que possible (un
 * aplat a UN contour extérieur, spec § 3.1).
 */
const SEGMENTS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [], // 0
  [[3, 0]], // 1  v0
  [[0, 1]], // 2  v1
  [[3, 1]], // 3  v0 v1
  [[1, 2]], // 4  v2
  [[1, 0], [3, 2]], // 5  v0 v2 — selle, dedans connexe
  [[0, 2]], // 6  v1 v2
  [[3, 2]], // 7  v0 v1 v2
  [[2, 3]], // 8  v3
  [[2, 0]], // 9  v0 v3
  [[0, 3], [2, 1]], // 10 v1 v3 — selle, dedans connexe
  [[2, 1]], // 11 v0 v1 v3
  [[1, 3]], // 12 v2 v3
  [[1, 0]], // 13 v0 v2 v3
  [[0, 3]], // 14 v1 v2 v3
  [], // 15
]

export interface Anneaux {
  /** (x, y) en px de masque, anneaux bout à bout */
  xy: Float64Array
  /** début de chaque anneau dans `xy`, en POINTS ; `n + 1` entrées */
  debuts: Uint32Array
}

/**
 * `dans` couvre le rectangle `[gx − 1, gx + gw] × [gy − 1, gy + gh]` du masque
 * (largeur totale `w`), soit `(gw + 2) × (gh + 2)` cases : 1 = le pixel
 * appartient à la zone. Sa BORDURE d'un pixel est à 0 — c'est ce qui referme les
 * anneaux au bord, et ce qui dispense la boucle des cellules de tout test de
 * limite.
 *
 * `traversee(p, q)` rend la fraction t ∈ [0, 1] du trajet du centre de `p`
 * (dedans) vers le centre de `q` (dehors) où passe la frontière ; `q` vaut `-1`
 * hors du masque.
 */
export function marcher(
  dans: Uint8Array,
  gx: number,
  gy: number,
  gw: number,
  gh: number,
  w: number,
  h: number,
  traversee: (p: number, q: number) => number,
): Anneaux {
  // Arêtes de la grille des centres, repérées par un identifiant GLOBAL au
  // masque étendu d'un pixel de bord : horizontale (x, y)–(x+1, y) = 2·i,
  // verticale (x, y)–(x, y+1) = 2·i + 1, avec i = (y + 1)·(w + 2) + (x + 1).
  const W2 = w + 2
  const idH = (x: number, y: number): number => 2 * ((y + 1) * W2 + (x + 1))
  const idV = (x: number, y: number): number => 2 * ((y + 1) * W2 + (x + 1)) + 1
  const PW = gw + 2
  const dedans = (x: number, y: number): number => dans[(y - gy + 1) * PW + (x - gx + 1)]!
  const idx = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x)

  // Point de passage sur une arête, calculé depuis la paire (dedans, dehors) —
  // les deux cellules qui partagent l'arête obtiennent donc le MÊME point, au bit.
  const points = new Map<number, number>() // id d'arête → index dans px/py
  const px: number[] = []
  const py: number[] = []
  const pointArete = (id: number, ax: number, ay: number, bx: number, by: number): number => {
    const deja = points.get(id)
    if (deja !== undefined) return deja
    const aIn = dedans(ax, ay) === 1
    const [ix, iy, ox, oy] = aIn ? [ax, ay, bx, by] : [bx, by, ax, ay]
    let t = traversee(idx(ix, iy), idx(ox, oy))
    if (!(t >= 0)) t = 0
    else if (t > 1) t = 1
    const k = px.length
    px.push(ix + 0.5 + (ox - ix) * t)
    py.push(iy + 0.5 + (oy - iy) * t)
    points.set(id, k)
    return k
  }

  // segments : arête de départ → arête d'arrivée, et le point de départ
  const suivant = new Map<number, number>() // id d'arête de départ → id d'arête d'arrivée
  const depart = new Map<number, number>() // id d'arête de départ → index du point
  // cellule (ix, jy) de la grille bordée = coins (ix, jy)…(ix + 1, jy + 1) ;
  // les deux coins de gauche sont repris de la cellule précédente
  for (let jy = 0; jy <= gh; jy++) {
    const r0 = jy * PW
    const r1 = r0 + PW
    const y = gy - 1 + jy
    let hg = dans[r0]!
    let bg = dans[r1]!
    for (let ix = 0; ix <= gw; ix++) {
      const hd = dans[r0 + ix + 1]!
      const bd = dans[r1 + ix + 1]!
      const cas = hg | (hd << 1) | (bd << 2) | (bg << 3)
      hg = hd
      bg = bd
      if (cas === 0 || cas === 15) continue
      const x = gx - 1 + ix
      for (const [ea, eb] of SEGMENTS[cas]!) {
        const ida = areteId(ea, x, y, idH, idV)
        const idb = areteId(eb, x, y, idH, idV)
        const [ax, ay, bx, by] = extremites(ea, x, y)
        depart.set(ida, pointArete(ida, ax, ay, bx, by))
        const [cx, cy, dx, dy] = extremites(eb, x, y)
        pointArete(idb, cx, cy, dx, dy)
        suivant.set(ida, idb)
      }
    }
  }

  // chaînage : chaque arête traversée est le départ d'UN segment et l'arrivée
  // d'UN autre — les anneaux se referment d'eux-mêmes.
  const xy: number[] = []
  const debuts: number[] = [0]
  for (const [id0] of suivant) {
    if (!suivant.has(id0)) continue
    let id = id0
    const n0 = xy.length
    for (;;) {
      const k = depart.get(id)!
      xy.push(px[k]!, py[k]!)
      const nx = suivant.get(id)!
      suivant.delete(id)
      id = nx
      if (id === id0 || !suivant.has(id)) break
    }
    if (xy.length - n0 >= 6) debuts.push(xy.length / 2)
    else xy.length = n0
  }
  return { xy: Float64Array.from(xy), debuts: Uint32Array.from(debuts) }
}

function areteId(
  e: number,
  x: number,
  y: number,
  idH: (x: number, y: number) => number,
  idV: (x: number, y: number) => number,
): number {
  switch (e) {
    case 0: return idH(x, y)
    case 1: return idV(x + 1, y)
    case 2: return idH(x, y + 1)
    default: return idV(x, y)
  }
}

/** Les deux pixels (centres) que relie l'arête `e` de la cellule `(x, y)`. */
function extremites(e: number, x: number, y: number): [number, number, number, number] {
  switch (e) {
    case 0: return [x, y, x + 1, y]
    case 1: return [x + 1, y, x + 1, y + 1]
    case 2: return [x, y + 1, x + 1, y + 1]
    default: return [x, y, x, y + 1]
  }
}

/** Aire signée (lacet) d'un anneau, dans le repère de ses points. */
export function aireSignee(xy: Float64Array, a: number, b: number): number {
  let s = 0
  for (let i = a; i < b; i++) {
    const j = i + 1 === b ? a : i + 1
    s += xy[2 * i]! * xy[2 * j + 1]! - xy[2 * j]! * xy[2 * i + 1]!
  }
  return s / 2
}

/**
 * Douglas-Peucker sur un anneau FERMÉ : ancré sur le point 0 et sur le point le
 * plus éloigné de lui, chaque moitié est simplifiée à `tol` (px de masque).
 * Rend les points gardés, dans l'ordre.
 */
export function simplifierAnneau(xy: Float64Array, a: number, b: number, tol: number): number[] {
  const n = b - a
  if (n <= 3) {
    const out: number[] = []
    for (let i = a; i < b; i++) out.push(xy[2 * i]!, xy[2 * i + 1]!)
    return out
  }
  const garde = new Uint8Array(n)
  const x0 = xy[2 * a]!
  const y0 = xy[2 * a + 1]!
  let loin = 0
  let dmax = -1
  for (let i = 1; i < n; i++) {
    const dx = xy[2 * (a + i)]! - x0
    const dy = xy[2 * (a + i) + 1]! - y0
    const d = dx * dx + dy * dy
    if (d > dmax) {
      dmax = d
      loin = i
    }
  }
  garde[0] = 1
  garde[loin] = 1
  const tol2 = tol * tol
  // pile de sous-chaînes [i, j] (indices relatifs, j peut valoir n = retour au 0)
  const pile: number[] = [0, loin, loin, n]
  while (pile.length > 0) {
    const j = pile.pop()!
    const i = pile.pop()!
    if (j - i < 2) continue
    const ax = xy[2 * (a + i)]!
    const ay = xy[2 * (a + i) + 1]!
    const jj = j === n ? 0 : j
    const bx = xy[2 * (a + jj)]!
    const by = xy[2 * (a + jj) + 1]!
    const ux = bx - ax
    const uy = by - ay
    const L2 = ux * ux + uy * uy
    let pire = -1
    let dPire = -1
    for (let k = i + 1; k < j; k++) {
      const qx = xy[2 * (a + k)]! - ax
      const qy = xy[2 * (a + k) + 1]! - ay
      let d2: number
      if (L2 === 0) d2 = qx * qx + qy * qy
      else {
        const c = qx * uy - qy * ux
        d2 = (c * c) / L2
      }
      if (d2 > dPire) {
        dPire = d2
        pire = k
      }
    }
    if (dPire > tol2) {
      garde[pire] = 1
      pile.push(i, pire, pire, j)
    }
  }
  const out: number[] = []
  for (let i = 0; i < n; i++) if (garde[i] === 1) out.push(xy[2 * (a + i)]!, xy[2 * (a + i) + 1]!)
  return out
}
