/**
 * HOMOGRAPHIE 4 points → 4 points (vague 6, T18 — Distort).
 *
 * Module FEUILLE, sans dépendance : c'est ce qui permet de le prouver hors
 * navigateur, comme la matrice de la T17. Il ne connaît ni caméra, ni trait, ni
 * Pixi — seulement des quadrilatères.
 *
 * Le mur n°8 du plan commence ici : une homographie n'est PAS une similitude.
 * Elle n'a pas de facteur d'échelle unique, donc la 3E ne peut pas la
 * réécrire comme elle réécrit une échelle (`drawZoom/s`). Ce que ce module rend,
 * c'est la matrice ET de quoi mesurer l'échelle LOCALE en un point
 * (`facteurLocal`) — la grandeur qui dit ce que coûterait la fidélité de
 * largeur, et de combien elle manque quand on ne la paie pas.
 *
 * Convention des coins, partout dans ce module et chez ses appelants :
 * `[nw, ne, se, sw]`, c'est-à-dire le sens horaire depuis le coin haut-gauche.
 */

/** Matrice projective 3×3, rangée par LIGNES : [a b c ; d e f ; g h i]. */
export type Homographie = [number, number, number, number, number, number, number, number, number]

/** Un quadrilatère = 4 sommets `[x, y]`, dans l'ordre `[nw, ne, se, sw]`. */
export type Quad = [[number, number], [number, number], [number, number], [number, number]]

/**
 * Transformation du CARRÉ UNITÉ (0,0)-(1,0)-(1,1)-(0,1) vers un quadrilatère.
 * Forme close (Heckbert) plutôt qu'une résolution de système 8×8 : moins
 * d'opérations, et surtout un cas AFFINE exact quand le quad est un
 * parallélogramme — le cas de loin le plus courant (un Shear en est un), où une
 * résolution générale laisserait des `g`/`h` à 1e-17 au lieu de zéro.
 */
function carreVersQuad(q: Quad): Homographie {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q
  const dx1 = x1 - x2
  const dx2 = x3 - x2
  const dx3 = x0 - x1 + x2 - x3
  const dy1 = y1 - y2
  const dy2 = y3 - y2
  const dy3 = y0 - y1 + y2 - y3
  if (dx3 === 0 && dy3 === 0) {
    // parallélogramme : la projection est affine, `g = h = 0` EXACTEMENT
    return [x1 - x0, x3 - x0, x0, y1 - y0, y3 - y0, y0, 0, 0, 1]
  }
  const den = dx1 * dy2 - dy1 * dx2
  if (den === 0) return [1, 0, 0, 0, 1, 0, 0, 0, 1] // quad dégénéré : identité
  const g = (dx3 * dy2 - dy3 * dx2) / den
  const h = (dx1 * dy3 - dy1 * dx3) / den
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1]
}

/** Adjointe (= inverse à un facteur près, qui s'annule en coordonnées
 * homogènes : on peut donc s'épargner la division par le déterminant). */
function adjointe(m: Homographie): Homographie {
  const [a, b, c, d, e, f, g, h, i] = m
  return [
    e * i - f * h,
    c * h - b * i,
    b * f - c * e,
    f * g - d * i,
    a * i - c * g,
    c * d - a * f,
    d * h - e * g,
    b * g - a * h,
    a * e - b * d,
  ]
}

function produit(p: Homographie, q: Homographie): Homographie {
  const r = new Array<number>(9)
  for (let l = 0; l < 3; l++) {
    for (let c = 0; c < 3; c++) {
      r[l * 3 + c] = p[l * 3]! * q[c]! + p[l * 3 + 1]! * q[3 + c]! + p[l * 3 + 2]! * q[6 + c]!
    }
  }
  return r as Homographie
}

/**
 * L'homographie qui envoie `src` sur `dst`, sommet par sommet.
 *
 * Passe par le carré unité — `dst ∘ src⁻¹` — au lieu de résoudre un système
 * 8×8 : deux formes closes et un produit, et le chemin affine reste affine de
 * bout en bout (un Shear ne fabrique pas de perspective numérique).
 */
export function quadHomographie(src: Quad, dst: Quad): Homographie {
  return produit(carreVersQuad(dst), adjointe(carreVersQuad(src)))
}

/** Applique l'homographie à un point. Le dénominateur nul (point sur la ligne
 * de fuite) rend le point inchangé plutôt qu'un infini : un trait qui part à
 * l'infini n'est pas une géométrie qu'un document doit pouvoir contenir. */
export function appliquerH(m: Homographie, x: number, y: number): [number, number] {
  const w = m[6] * x + m[7] * y + m[8]
  if (w === 0 || !Number.isFinite(w)) return [x, y]
  return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]
}

/**
 * FACTEUR D'ÉCHELLE LOCAL en un point : `√|det J|`, où `J` est la jacobienne de
 * l'homographie. C'est de combien une petite surface est multipliée LÀ.
 *
 * C'est la grandeur du mur n°8 : un rayon baké par point devrait être multiplié
 * par ce facteur-ci, qui varie d'un bout du tracé à l'autre — et non par le
 * scalaire unique dont la 3E se sert. Exposé même quand on ne le paie pas, pour
 * pouvoir CHIFFRER ce que l'infidélité coûte au lieu de l'affirmer.
 *
 * Formule : pour `H = [a b c ; d e f ; g h i]` et `w = gx + hy + i`,
 * `det J = (a·e − b·d) / w²` … à un terme près qui fait intervenir la
 * perspective ; on la dérive ici directement, sans approximation :
 *   ∂x'/∂x = (a·w − g·(ax+by+c)) / w²  etc.
 */
export function facteurLocal(m: Homographie, x: number, y: number): number {
  const w = m[6] * x + m[7] * y + m[8]
  if (w === 0 || !Number.isFinite(w)) return 1
  const u = m[0] * x + m[1] * y + m[2]
  const v = m[3] * x + m[4] * y + m[5]
  const w2 = w * w
  const dxdx = (m[0] * w - m[6] * u) / w2
  const dxdy = (m[1] * w - m[7] * u) / w2
  const dydx = (m[3] * w - m[6] * v) / w2
  const dydy = (m[4] * w - m[7] * v) / w2
  const det = Math.abs(dxdx * dydy - dxdy * dydx)
  return det > 0 ? Math.sqrt(det) : 1
}

/**
 * LINÉARISATION AFFINE au point `(x, y)` : les quatre coefficients de la
 * jacobienne, plus la translation qui fait coïncider l'image du point.
 *
 * C'est l'APERÇU de Distort. Une homographie ne se pose pas sur un mesh 2D :
 * Pixi ne connaît que des transformations affines (position, échelle, rotation,
 * cisaillement), et déformer par sommet exigerait de muter le buffer d'un mesh
 * MONTÉ — ce que la leçon n°7 interdit — ou de le remplacer à chaque frame.
 * L'affine tangente est exacte AU point choisi et s'en écarte d'autant plus que
 * le trait est grand devant la boîte ; elle coûte dix multiplications par trait
 * et par frame, contre une re-tessellation complète. Le lâcher, lui, applique
 * l'homographie EXACTE point par point — l'aperçu approche, le résultat non.
 */
export function jacobienneEn(
  m: Homographie,
  x: number,
  y: number,
): { a: number; b: number; d: number; e: number; tx: number; ty: number } {
  const w = m[6] * x + m[7] * y + m[8]
  if (w === 0 || !Number.isFinite(w)) return { a: 1, b: 0, d: 0, e: 1, tx: 0, ty: 0 }
  const u = m[0] * x + m[1] * y + m[2]
  const v = m[3] * x + m[4] * y + m[5]
  const w2 = w * w
  const a = (m[0] * w - m[6] * u) / w2
  const b = (m[1] * w - m[7] * u) / w2
  const d = (m[3] * w - m[6] * v) / w2
  const e = (m[4] * w - m[7] * v) / w2
  return { a, b, d, e, tx: u / w, ty: v / w }
}
