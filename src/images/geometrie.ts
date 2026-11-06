/**
 * LA GÉOMÉTRIE D'UNE IMAGE (calque-image, T2 ; spec § 2.2) — module PUR : ni DOM,
 * ni Pixi, ni moteur. Lu par `main.ts` (naissance, bornes, pioche, lasso,
 * transformation, Distort), par `encre.ts` et par la relecture du disque : une
 * seule écriture de chaque règle (leçon n°66). T3 y ajoutera la composition
 * `vue(nd) ∘ m` du rendu (spec § 4.4 : la maille et la tuile la partagent).
 *
 * L'HOMOGRAPHIE `m` : 9 réels en f64, en ligne, du TEXEL (u, v) — le coin (0, 0)
 * de l'image orientée, u vers la droite, v vers le bas — aux px de DESSIN
 * relatifs à l'origine de l'objet : le repère même des anneaux d'un aplat et des
 * points d'un trait (leçon n°50). Le monde est `origine + m(texel) / drawZoom`.
 *
 * LE QUADRILATÈRE : l'image de ses quatre coins (0, 0), (w, 0), (w, h), (0, h).
 * Une homographie VALIDE les garde devant (q > 0) : le quadrilatère est alors
 * convexe et la règle pair-impair d'un aplat à un anneau en est la vérité — d'où
 * `anneauImage`, qui laisse la pioche et le lasso de l'aplat servir tels quels.
 */

/** Plafond de côté en texels (spec § 1.5 : 200 Mpx annoncés) — au-delà, illisible. */
const COTE_MAX = 1 << 20

/** Forme d'une empreinte (le magasin la calcule, `src/images/empreinte.ts`). */
const EMPREINTE = /^[0-9a-f]{64}$/

/** L'identité 3 × 3 en ligne. */
export function identiteImage(): Float64Array {
  return Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1)
}

/**
 * Cette image est-elle LISIBLE ? La raison du refus, ou `null` — tenue à la pose,
 * à la relecture du disque et du fichier : un `NaN` ou un coin derrière l'œil
 * (q ≤ 0) traverserait jusqu'au rendu de T3, où il ne se voit qu'à l'écran vide.
 */
export function raisonImageInvalide(img: unknown, w: unknown, h: unknown, m: unknown): string | null {
  if (typeof img !== 'string' || !EMPREINTE.test(img)) return 'empreinte absente ou mal formée'
  const entier = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x > 0 && x <= COTE_MAX
  if (!entier(w) || !entier(h)) return `taille illisible (${String(w)} × ${String(h)})`
  if (!(m instanceof Float64Array) || m.length !== 9) return 'homographie absente ou mal typée'
  for (let i = 0; i < 9; i++) if (!Number.isFinite(m[i]!)) return `homographie non finie au rang ${i}`
  for (const [u, v] of [[0, 0], [w, 0], [w, h], [0, h]] as const) {
    const q = m[6]! * u + m[7]! * v + m[8]!
    if (!(q > 0)) return 'un coin de l’image passe derrière l’œil (homographie dégénérée)'
  }
  const det = m[0]! * m[4]! - m[1]! * m[3]!
  if (det === 0) return 'homographie dégénérée (image écrasée en un segment)'
  return null
}

/**
 * `m` SANS ZÉRO NÉGATIF — le même tampon s'il n'en porte aucun (le cas courant),
 * sinon un tampon NEUF où chaque −0 devient +0 (`x + 0`). Tenue aux deux portes
 * du document (naissance, géométrie reposée) : une rotation de 180° fait naître
 * des −0 (`a·0 + b·0` avec a, b < 0), que le JSON du `.encre` écrit « 0 » — le
 * document réimporté n'était plus le même AU BIT (empreinte de Galerie).
 */
export function sansZeroNegatif(m: Float64Array): Float64Array {
  for (let i = 0; i < m.length; i++) {
    if (Object.is(m[i], -0)) return Float64Array.from(m, (x) => x + 0)
  }
  return m
}

/** Les quatre coins (px de dessin), écrits dans `sortie` — x0, y0, … x3, y3. */
export function coinsImage(m: Float64Array, w: number, h: number, sortie: Float64Array | number[]): void {
  const us = [0, w, w, 0]
  const vs = [0, 0, h, h]
  for (let k = 0; k < 4; k++) {
    const u = us[k]!
    const v = vs[k]!
    const q = m[6]! * u + m[7]! * v + m[8]!
    sortie[2 * k] = (m[0]! * u + m[1]! * v + m[2]!) / q
    sortie[2 * k + 1] = (m[3]! * u + m[4]! * v + m[5]!) / q
  }
}

/** Bornes locales du quadrilatère (px de dessin), `[minX, minY, maxX, maxY]`. */
export function bornesImage(m: Float64Array, w: number, h: number, sortie: number[]): void {
  const c = [0, 0, 0, 0, 0, 0, 0, 0]
  coinsImage(m, w, h, c)
  sortie[0] = Math.min(c[0]!, c[2]!, c[4]!, c[6]!)
  sortie[1] = Math.min(c[1]!, c[3]!, c[5]!, c[7]!)
  sortie[2] = Math.max(c[0]!, c[2]!, c[4]!, c[6]!)
  sortie[3] = Math.max(c[1]!, c[3]!, c[5]!, c[7]!)
}

/** Les débuts d'anneau d'un quadrilatère — un seul anneau de quatre sommets. */
export const DEBUTS_QUAD: Uint32Array = Uint32Array.of(0, 4)

/** Le quadrilatère comme un ANNEAU d'aplat (Float32, px de dessin) : la pioche et
 * le lasso de l'aplat (`aplat.ts`) s'y appliquent sans une ligne de plus. */
export function anneauImage(m: Float64Array, w: number, h: number): Float32Array {
  const c = new Float64Array(8)
  coinsImage(m, w, h, c)
  return Float32Array.from(c)
}

/**
 * `m` composée à GAUCHE par une application LINÉAIRE du plan [[a, b], [c, d]]
 * suivie d'un facteur `k` : les deux premières lignes se mélangent, la troisième
 * (le dénominateur projectif) ne bouge pas. C'est ce que fait une transformation
 * de sélection (échelle, rotation, miroir, biais) à une image : le même
 * `xformPoint` que les sommets d'un aplat, mais composé dans la MATRICE — jamais
 * de rééchantillonnage (« pas de photocopie de photocopie », spec § 1.4).
 */
export function composerLineaire(m: Float64Array, a: number, b: number, c: number, d: number, k: number): Float64Array {
  const r = new Float64Array(9)
  for (let j = 0; j < 3; j++) {
    r[j] = k * (a * m[j]! + b * m[3 + j]!)
    r[3 + j] = k * (c * m[j]! + d * m[3 + j]!)
    r[6 + j] = m[6 + j]!
  }
  return r
}

/** `h · m` (3 × 3 en ligne) — la composition d'une homographie de Distort. */
export function composerHomographie(h: ArrayLike<number>, m: Float64Array): Float64Array {
  const r = new Float64Array(9)
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      r[3 * i + j] = h[3 * i]! * m[j]! + h[3 * i + 1]! * m[3 + j]! + h[3 * i + 2]! * m[6 + j]!
    }
  }
  return r
}

/**
 * L'homographie RAMENÉE à q = 1 au centre de l'image : une homographie est
 * définie à un facteur près, et un produit de matrices (Distort) peut rendre un
 * facteur négatif ou démesuré. Normalisée, ses coins gardent q > 0 (la
 * convexité du quad cible, gardée par l'appelant, l'assure) et ses nombres
 * restent de l'ordre des px de dessin.
 */
export function normaliserHomographie(m: Float64Array, w: number, h: number): Float64Array {
  const q = m[6]! * (w / 2) + m[7]! * (h / 2) + m[8]!
  if (q === 0 || !Number.isFinite(q)) return m
  const r = new Float64Array(9)
  for (let i = 0; i < 9; i++) r[i] = m[i]! / q
  return r
}

/* ═══════════════════ LE RENDU (calque-image T3 ; spec § 3.3, § 4.1) ═══════════════════
 *
 * Ce qui suit est la composition `vue(nd) ∘ m` que la maille de près et (T4) la
 * tuile du champ lointain partagent (spec § 4.4 : deux constructeurs d'une même
 * image divergeraient au premier correctif, leçon n°66). Tout est en f64, sur le
 * CPU, à chaque pose : quatre coins et une matrice, moins d'une microseconde.
 *
 * UNITÉS (leçon n°50), écrites une fois :
 *  - texel d'ORIGINAL (u, v) : le repère de `m`, `w × h` ;
 *  - texel de NIVEAU : le même point dans la texture affichée (`lw × lh`), soit
 *    `(u · lw / w, v · lh / h)` ;
 *  - px de DESSIN relatifs à l'origine : la sortie de `m` ;
 *  - unités du NŒUD de l'image : `origine + dessin / drawZoom` ;
 *  - px de la VUE (CSS) : `R · (P − V) · zoom + (W/2, H/2)` — l'expression même
 *    de `Camera.worldToScreenX/Y` et de `placerMeshTrait`, opérande pour opérande.
 */

/** La vue d'un nœud, telle que `Camera.poserVue(nd)` la pose — px CSS. */
export interface VueImage {
  x: number
  y: number
  zoom: number
  cos: number
  sin: number
  w: number
  h: number
}

/** Le résultat d'une pose, écrit dans un objet RÉUTILISÉ (aucune allocation). */
export interface PoseImage {
  /** Nombre de sommets du polygone visible (0 : rien à l'écran). ≤ 8. */
  n: number
  /** Les sommets, en px de la vue — x0, y0, … (16 places). */
  sommets: Float64Array
  /** Le point d'ancrage à l'écran (px de la vue, arrondi en f32 : c'est la valeur
   * que le GPU retranche, la matrice est exprimée par rapport à ELLE). */
  cx: number
  cy: number
  /** Le coin de texel de NIVEAU (entier) le plus proche du centre de la partie visible. */
  ax: number
  ay: number
  /** px de la vue − (cx, cy) → texels de NIVEAU − (ax, ay), homogène, en ligne,
   * normalisée (dernier terme 1). Petite par construction : c'est tout l'ancrage. */
  inverse: Float64Array
  /** px de la vue par texel de NIVEAU, dans la direction la plus RÉDUITE et la
   * plus AGRANDIE (valeurs singulières, au point d'ancrage). */
  pxParTexelMin: number
  pxParTexelMax: number
  /** px de la vue par texel d'ORIGINAL, direction la plus agrandie — le choix du niveau. */
  pxParTexelOrigMax: number
}

export function poseImageVide(): PoseImage {
  return {
    n: 0, sommets: new Float64Array(16), cx: 0, cy: 0, ax: 0, ay: 0, inverse: new Float64Array(9),
    pxParTexelMin: 0, pxParTexelMax: 0, pxParTexelOrigMax: 0,
  }
}

// Tampons de travail du module (une pose à la fois, jamais réentrante).
const H = new Float64Array(9)
const H2 = new Float64Array(9)
const G = new Float64Array(9)
const POLY_A = new Float64Array(32)
const POLY_B = new Float64Array(32)
/** Le tampon d'alternance de `clipBoite`, À ELLE SEULE : le polygone grossier
 * (POLY_A) doit survivre à la coupe précise (POLY_B), qui peut échouer. */
const POLY_T = new Float64Array(32)

/** L'inverse d'une 3 × 3 en ligne (adjointe / déterminant), dans `sortie`. `false` si singulière. */
function inverser3(a: Float64Array, sortie: Float64Array): boolean {
  const c00 = a[4]! * a[8]! - a[5]! * a[7]!
  const c01 = a[5]! * a[6]! - a[3]! * a[8]!
  const c02 = a[3]! * a[7]! - a[4]! * a[6]!
  const det = a[0]! * c00 + a[1]! * c01 + a[2]! * c02
  if (!(det !== 0) || !Number.isFinite(det)) return false
  const k = 1 / det
  sortie[0] = c00 * k
  sortie[1] = (a[2]! * a[7]! - a[1]! * a[8]!) * k
  sortie[2] = (a[1]! * a[5]! - a[2]! * a[4]!) * k
  sortie[3] = c01 * k
  sortie[4] = (a[0]! * a[8]! - a[2]! * a[6]!) * k
  sortie[5] = (a[2]! * a[3]! - a[0]! * a[5]!) * k
  sortie[6] = c02 * k
  sortie[7] = (a[1]! * a[6]! - a[0]! * a[7]!) * k
  sortie[8] = (a[0]! * a[4]! - a[1]! * a[3]!) * k
  return true
}

/**
 * Sutherland-Hodgman d'un polygone CONVEXE (`src`, `n` sommets) contre la boîte
 * [x0, x1] × [y0, y1] — résultat dans `src` (alternance avec `POLY_T`, recopie
 * finale ; ≤ 4 + n sommets). Rend le nombre de sommets.
 */
function clipBoite(src: Float64Array, n: number, x0: number, y0: number, x1: number, y1: number): number {
  let a: Float64Array = src
  let b: Float64Array = POLY_T
  for (let bord = 0; bord < 4 && n > 0; bord++) {
    let m = 0
    for (let i = 0; i < n; i++) {
      const sx = a[2 * i]!
      const sy = a[2 * i + 1]!
      const j = i + 1 === n ? 0 : i + 1
      const ex = a[2 * j]!
      const ey = a[2 * j + 1]!
      const ds = bord === 0 ? sx - x0 : bord === 1 ? x1 - sx : bord === 2 ? sy - y0 : y1 - sy
      const de = bord === 0 ? ex - x0 : bord === 1 ? x1 - ex : bord === 2 ? ey - y0 : y1 - ey
      if (ds >= 0) {
        b[2 * m] = sx
        b[2 * m + 1] = sy
        m++
      }
      if ((ds >= 0) !== (de >= 0)) {
        const t = ds / (ds - de)
        b[2 * m] = bord === 0 ? x0 : bord === 1 ? x1 : sx + (ex - sx) * t
        b[2 * m + 1] = bord === 2 ? y0 : bord === 3 ? y1 : sy + (ey - sy) * t
        m++
      }
    }
    const t = a
    a = b
    b = t
    n = m
  }
  if (a !== src) src.set(a.subarray(0, 2 * n))
  return n
}

/** Le tampon de `texelEn`, à LUI seul : la pioche peut tomber pendant une pose. */
const GI = new Float64Array(9)

/**
 * LE TEXEL SOUS UN POINT (calque-image T6, la pioche) — `(x, y)` en px de DESSIN
 * relatifs à l'origine de l'image, `sortie` reçoit `(u, v)` en texels d'ORIGINAL
 * par l'inverse de `m`. `false` : homographie singulière, ou point derrière l'œil.
 */
export function texelEn(m: Float64Array, x: number, y: number, sortie: number[]): boolean {
  if (!inverser3(m, GI)) return false
  const q = GI[6]! * x + GI[7]! * y + GI[8]!
  if (!(q !== 0) || !Number.isFinite(q)) return false
  sortie[0] = (GI[0]! * x + GI[1]! * y + GI[2]!) / q
  sortie[1] = (GI[3]! * x + GI[4]! * y + GI[5]!) / q
  return Number.isFinite(sortie[0]!) && Number.isFinite(sortie[1]!)
}

/** Valeurs singulières d'une 2 × 2 [[a, b], [c, d]] — [min, max]. */
function singulieres(a: number, b: number, c: number, d: number, sortie: number[]): void {
  const s = a * a + b * b + c * c + d * d
  const det = a * d - b * c
  const r = Math.sqrt(Math.max(0, s * s - 4 * det * det))
  sortie[0] = Math.sqrt(Math.max(0, (s - r) / 2))
  sortie[1] = Math.sqrt((s + r) / 2)
}
const SV: number[] = [0, 0]

/**
 * LA POSE D'UNE IMAGE DANS UNE VUE — où elle tombe à l'écran, et la matrice que
 * le fragment applique. `false` : rien à l'écran (hors vue, plus petite que
 * `aireMin` px², ou nombres que la vue ne sait plus porter).
 *
 * TROIS ÉTAPES, et la troisième est la raison d'être de la fonction :
 *  1. L'homographie GROSSIÈRE texel → vue, son quadrilatère coupé à la vue + 1 px
 *     (spec § 3.3 : une correction, pas une optimisation — un sommet à 10¹⁵ px
 *     sort du domaine que le GPU rastérise juste). Son centre de gravité est le
 *     point d'ANCRAGE : un point de l'image, à l'écran.
 *  2. Le coin de texel de NIVEAU (entier) le plus proche de ce point.
 *  3. L'homographie RÉ-EXPRIMÉE autour de ce coin, sans jamais retrancher deux
 *     grandeurs de l'ordre de la distance coin-de-l'image ↔ écran (10¹⁵ px à
 *     ×10¹²) : la position à l'écran du coin d'ancrage se calcule par le MONDE
 *     (`P₀ − V`, deux nombres du nœud, l'erreur de la caméra elle-même), puis
 *     tout le reste en écarts. Un bord de texel est alors un ZÉRO des coordonnées
 *     locales du fragment — exact au 10⁻⁴ px près, à ×10¹² comme à ×1.
 * Le polygone FINAL est coupé dans l'espace des TEXELS (le cadre de la vue y est
 * un quadrilatère petit, le bord de l'image un zéro exact), puis ramené à l'écran
 * par la matrice précise : un bord d'image tombe au même 10⁻⁴ px. Si la vue sort
 * du demi-plan projectif de l'image (Distort extrême), le polygone grossier de
 * l'étape 1 sert tel quel.
 */
export function poserImageVue(
  m: Float64Array,
  w: number,
  h: number,
  ox: number,
  oy: number,
  drawZoom: number,
  vue: VueImage,
  lw: number,
  lh: number,
  aireMin: number,
  sortie: PoseImage,
): boolean {
  sortie.n = 0
  const a = vue.zoom / drawZoom
  const co = vue.cos
  const si = vue.sin
  const z = vue.zoom
  const cX = vue.w / 2
  const cY = vue.h / 2
  const kx = (ox - vue.x) * z * co - (oy - vue.y) * z * si + cX
  const ky = (ox - vue.x) * z * si + (oy - vue.y) * z * co + cY
  for (let j = 0; j < 3; j++) {
    const r0 = m[j]!
    const r1 = m[3 + j]!
    const r2 = m[6 + j]!
    H[j] = a * (co * r0 - si * r1) + kx * r2
    H[3 + j] = a * (si * r0 + co * r1) + ky * r2
    H[6 + j] = r2
  }
  // 1. Le quadrilatère grossier, coupé à la vue + 1 px.
  // Coins (0, 0), (w, 0), (w, h), (0, h) — sans tableau : on pose par frame.
  for (let i = 0; i < 4; i++) {
    const u = i === 1 || i === 2 ? w : 0
    const v = i >= 2 ? h : 0
    const q = H[6]! * u + H[7]! * v + H[8]!
    POLY_A[2 * i] = (H[0]! * u + H[1]! * v + H[2]!) / q
    POLY_A[2 * i + 1] = (H[3]! * u + H[4]! * v + H[5]!) / q
  }
  for (let i = 0; i < 8; i++) if (!Number.isFinite(POLY_A[i]!)) return false
  let n = clipBoite(POLY_A, 4, -1, -1, vue.w + 1, vue.h + 1)
  if (n < 3) return false
  let gx = 0
  let gy = 0
  let aire = 0
  for (let i = 0; i < n; i++) {
    const j = i + 1 === n ? 0 : i + 1
    gx += POLY_A[2 * i]!
    gy += POLY_A[2 * i + 1]!
    aire += POLY_A[2 * i]! * POLY_A[2 * j + 1]! - POLY_A[2 * j]! * POLY_A[2 * i + 1]!
  }
  if (Math.abs(aire) / 2 < aireMin) return false
  const pcx = Math.fround(gx / n)
  const pcy = Math.fround(gy / n)
  // 2. Le coin de texel de niveau le plus proche du point d'ancrage.
  if (!inverser3(H, G)) return false
  const qc = G[6]! * pcx + G[7]! * pcy + G[8]!
  const tcx = (G[0]! * pcx + G[1]! * pcy + G[2]!) / qc
  const tcy = (G[3]! * pcx + G[4]! * pcy + G[5]!) / qc
  const sx = lw / w
  const sy = lh / h
  const ax = Math.min(lw, Math.max(0, Math.round(tcx * sx)))
  const ay = Math.min(lh, Math.max(0, Math.round(tcy * sy)))
  if (!Number.isFinite(ax) || !Number.isFinite(ay)) return false
  const u0 = ax / sx
  const v0 = ay / sy
  // 3. L'homographie précise autour de (u0, v0) : écart à l'écran du coin
  // d'ancrage par le monde, puis la partie linéaire corrigée M′ = M − X₀ gᵀ.
  const q0 = m[6]! * u0 + m[7]! * v0 + m[8]!
  const X0 = (m[0]! * u0 + m[1]! * v0 + m[2]!) / q0
  const Y0 = (m[3]! * u0 + m[4]! * v0 + m[5]!) / q0
  const dx = ox + X0 / drawZoom - vue.x
  const dy = oy + Y0 / drawZoom - vue.y
  const ex = dx * z * co - dy * z * si + cX - pcx
  const ey = dx * z * si + dy * z * co + cY - pcy
  const g0 = m[6]!
  const g1 = m[7]!
  const m00 = m[0]! - X0 * g0
  const m01 = m[1]! - X0 * g1
  const m10 = m[3]! - Y0 * g0
  const m11 = m[4]! - Y0 * g1
  H2[0] = a * (co * m00 - si * m10) + ex * g0
  H2[1] = a * (co * m01 - si * m11) + ex * g1
  H2[2] = ex * q0
  H2[3] = a * (si * m00 + co * m10) + ey * g0
  H2[4] = a * (si * m01 + co * m11) + ey * g1
  H2[5] = ey * q0
  H2[6] = g0
  H2[7] = g1
  H2[8] = q0
  if (!inverser3(H2, G)) return false
  // Le polygone FINAL, coupé dans l'espace des texels d'original relatifs à (u0, v0).
  let precis = true
  for (let i = 0; i < 4; i++) {
    const rx = (i === 1 || i === 2 ? vue.w + 1 : -1) - pcx
    const ry = (i >= 2 ? vue.h + 1 : -1) - pcy
    const wq = G[6]! * rx + G[7]! * ry + G[8]!
    if (!(wq > 0)) {
      precis = false
      break
    }
    POLY_B[2 * i] = (G[0]! * rx + G[1]! * ry + G[2]!) / wq
    POLY_B[2 * i + 1] = (G[3]! * rx + G[4]! * ry + G[5]!) / wq
  }
  const S = sortie.sommets
  if (precis) {
    const k = clipBoite(POLY_B, 4, -u0, -v0, w - u0, h - v0)
    if (k >= 3) {
      for (let i = 0; i < k; i++) {
        const du = POLY_B[2 * i]!
        const dv = POLY_B[2 * i + 1]!
        const wq = H2[6]! * du + H2[7]! * dv + H2[8]!
        S[2 * i] = pcx + (H2[0]! * du + H2[1]! * dv + H2[2]!) / wq
        S[2 * i + 1] = pcy + (H2[3]! * du + H2[4]! * dv + H2[5]!) / wq
      }
      n = k
    } else precis = false
  }
  if (!precis) for (let i = 0; i < 2 * n; i++) S[i] = POLY_A[i]!
  sortie.n = Math.min(n, 8)
  // La matrice du fragment : texels de NIVEAU, normalisée au point d'ancrage.
  const g22 = G[8]!
  const inv = sortie.inverse
  inv[0] = (sx * G[0]!) / g22
  inv[1] = (sx * G[1]!) / g22
  inv[2] = (sx * G[2]!) / g22
  inv[3] = (sy * G[3]!) / g22
  inv[4] = (sy * G[4]!) / g22
  inv[5] = (sy * G[5]!) / g22
  inv[6] = G[6]! / g22
  inv[7] = G[7]! / g22
  inv[8] = 1
  for (let i = 0; i < 9; i++) if (!Number.isFinite(inv[i]!)) return (sortie.n = 0), false
  // Dérivée au point d'ancrage : L = A − b cᵀ (texels de niveau par px).
  const l00 = inv[0]! - inv[2]! * inv[6]!
  const l01 = inv[1]! - inv[2]! * inv[7]!
  const l10 = inv[3]! - inv[5]! * inv[6]!
  const l11 = inv[4]! - inv[5]! * inv[7]!
  singulieres(l00, l01, l10, l11, SV)
  sortie.pxParTexelMin = SV[1]! > 0 ? 1 / SV[1]! : Infinity
  sortie.pxParTexelMax = SV[0]! > 0 ? 1 / SV[0]! : Infinity
  singulieres(l00 / sx, l01 / sx, l10 / sy, l11 / sy, SV)
  sortie.pxParTexelOrigMax = SV[0]! > 0 ? 1 / SV[0]! : Infinity
  sortie.cx = pcx
  sortie.cy = pcy
  sortie.ax = ax
  sortie.ay = ay
  return true
}
