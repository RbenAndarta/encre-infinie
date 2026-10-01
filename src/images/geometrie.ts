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
