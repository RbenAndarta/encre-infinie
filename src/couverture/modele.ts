/**
 * COUVERTURE ANALYTIQUE D'UN TRAIT — la sémantique, écrite UNE fois.
 *
 * Moteur de brosses, voie D (`docs/moteur-brosses/spec.md` § 3.2, et la
 * DÉCISION D'ARBITRAGE du § 6, qui prime). Un trait n'est plus un ruban qui se
 * recouvre : sa ligne centrale devient une suite d'ÉLÉMENTS SEGMENT à rayon et
 * opacité variables, son empreinte est pavée de CELLULES carrées DISJOINTES,
 * et chaque cellule porte la liste des éléments qui peuvent l'atteindre. Le
 * fragment évalue alors la couverture M(x) UNE fois par pixel et par trait :
 * bord doux, opacité variable et croisements deviennent exacts sous n'importe
 * quel mélange.
 *
 * Ce module est ce que le moteur importera : aucune dépendance à Pixi ni au
 * DOM, des tableaux plats réutilisables (le trait vif le reconstruit à chaque
 * frame, § 6 b), et la formule de M en f64 que l'ORACLE (`oracle.ts`) appelle
 * telle quelle. Le GLSL de `shader.ts` en est la transcription ; c'est l'oracle
 * qui prouve qu'elle est fidèle (≤ 2/255).
 *
 * UNITÉS (leçon n°50) — tout ce qui est géométrique ici est en unités LOCALES
 * (le repère du chunk, ou de la vue pour le banc) : positions, rayons, abscisse
 * u, taille de cellule, marge. Le seul pont vers l'écran est `pixel` = taille
 * d'un pixel écran EN UNITÉS LOCALES ; toute tolérance « 1 px écran » s'écrit
 * donc `1 * pixel`, jamais `1`. L'opacité est sans unité, dans [0, 1].
 */

/* ───────────────────────────── données ───────────────────────────── */

/**
 * Ligne centrale FINE d'un trait (sortie de `smoothCenterline`, ou d'une
 * courbe synthétique au banc), en unités locales. `o` = canal d'opacité baké
 * par point (pression/vitesse → opacité, spec § 3.3) ; `null` = 1 partout.
 */
export interface LigneCentrale {
  readonly n: number
  readonly x: ArrayLike<number>
  readonly y: ArrayLike<number>
  readonly r: ArrayLike<number>
  readonly o: ArrayLike<number> | null
}

/**
 * Tolérances de la DÉCIMATION (§ 6 a : c'est le levier sur K, pas la taille de
 * cellule). `corde` et `rayon` en unités locales, `opacite` sans unité.
 */
export interface Tolerances {
  /** Écart maximal d'un point retiré au segment qui le remplace. */
  corde: number
  /** Écart maximal du rayon à son interpolation linéaire. */
  rayon: number
  /** Écart maximal de l'opacité à son interpolation linéaire. */
  opacite: number
  /** Plancher de rayon : ρ = d / r n'est pas défini pour r = 0 (pointe effilée). */
  rayonMin: number
}

/** Les tolérances de la spec pour une vue où un pixel écran vaut `pixel` unités locales. */
export function tolerancesPour(pixel: number): Tolerances {
  return { corde: pixel, rayon: 0.5 * pixel, opacite: 1 / 128, rayonMin: 0.01 * pixel }
}

/**
 * Réglages de RENDU d'un trait (la part de `RenduTrait` que lit la couverture).
 * Tous sans unité.
 */
export interface Rendu {
  /** Fraction du rayon à pleine couverture : 0 = bord doux, 1 = bord net. */
  durete: number
  /** Plafond d'opacité du trait : M ne le dépasse jamais. */
  plafond: number
  /** Entre passages : 0 = max (Uniform Glaze), 1 = accumulation « over » complète. */
  accumulation: number
  /** Saut d'abscisse, EN RAYONS, au-delà duquel une contribution ouvre un nouveau passage (~2). */
  ecartPassage: number
}

/**
 * Éléments SEGMENT d'un trait, à plat (`FLOTTANTS_PAR_ELEMENT` f64 chacun) :
 * `x0 y0` origine, `dx dy` = P₁ − P₀ (stocké tel quel : recalculer P₁ − P₀ en
 * f32 sur le GPU perdrait les bits que la soustraction f64 garde), `r0 dr`
 * rayon à t = 0 et sa variation, `o0 o1` opacités aux deux bouts (QUANTIFIÉES,
 * cf. `QUANTUM_OPACITE`), `u0` abscisse du début le long de la ligne DÉCIMÉE
 * (u₁ = u₀ + |D| : l'élément suivant commence exactement là, sans trou).
 */
export interface Elements {
  n: number
  d: Float64Array
}

export const FLOTTANTS_PAR_ELEMENT = 9
const EX = 0
const EY = 1
const EDX = 2
const EDY = 3
const ER0 = 4
const EDR = 5
const EO0 = 6
const EO1 = 7
const EU0 = 8

/**
 * L'opacité d'un élément vit sur une grille de 1/4095 : les deux bouts se
 * rangent dans UN flottant de la texture (o₀ × 4096 + o₁, entier < 2²⁴, exact
 * en f32), ce qui garde l'élément à deux texels. Pas de 1/4095 ≈ 0,06/255 :
 * sous le seuil de l'oracle par un facteur 30. La quantification appartient à
 * l'ÉLÉMENT, donc l'oracle la voit aussi — elle n'est pas une erreur du GPU.
 */
export const QUANTUM_OPACITE = 4095

export function nouveauxElements(capacite = 64): Elements {
  return { n: 0, d: new Float64Array(capacite * FLOTTANTS_PAR_ELEMENT) }
}

/**
 * Cellules d'UN trait : grille carrée de côté `taille` (unités locales), la
 * cellule (cx, cy) couvrant [cx·taille, (cx+1)·taille[ × [cy·taille, (cy+1)·taille[.
 * `entrees[debut[c] .. debut[c] + k[c][` = indices d'éléments rangés par u
 * croissant (l'ordre dont dépend la règle des passages).
 */
export interface Cellules {
  n: number
  taille: number
  cx: Int32Array
  cy: Int32Array
  debut: Uint32Array
  k: Uint32Array
  entrees: Uint32Array
  nEntrees: number
}

export function nouvellesCellules(capacite = 64): Cellules {
  return {
    n: 0,
    taille: 1,
    cx: new Int32Array(capacite),
    cy: new Int32Array(capacite),
    debut: new Uint32Array(capacite),
    k: new Uint32Array(capacite),
    entrees: new Uint32Array(capacite * 8),
    nEntrees: 0,
  }
}

/** Rectangle de découpe, unités locales (bornes incluses). */
export interface Rect {
  x0: number
  y0: number
  x1: number
  y1: number
}

/* ─────────────────── la géométrie : distance normalisée ─────────────────── */

/**
 * Paramètre du point le plus « proche » trouvé par le dernier `rhoSegment`.
 * Variable de module plutôt qu'un objet rendu : le chemin du trait vif appelle
 * ceci des dizaines de milliers de fois par frame et ne doit rien allouer.
 */
let tDernier = 0

/**
 * DISTANCE NORMALISÉE d'un point à un élément : ρ = min sur t ∈ [0, 1] de
 * |x − P(t)| / r(t), avec P(t) = P₀ + t·D et r(t) = r₀ + t·Δr linéaires.
 * ρ < 1 ⇔ x est dans la CAPSULE INÉGALE (enveloppe des deux disques, tangente
 * commune — ce qui ferme les crans d'A37 point 4) ; ρ = 0 sur l'axe. `w` = x − P₀,
 * DÉJÀ soustrait dans le repère local (§ 6 g).
 *
 * Pourquoi c'est exact et sans itération : avec A le sommet du cône (r = 0) et
 * v = x − A, |x − P(t)| / r(t) = |λ·v − D/Δr| où λ = 1/r(t). C'est une
 * quadratique CONVEXE en λ ; son minimum sur l'intervalle [1/r_max, 1/r_min]
 * s'obtient en BORNANT le minimum libre, et t est monotone en λ. En repassant
 * en t, le minimum libre est LINÉAIRE :
 *     t* = (r₀·(w·D) + Δr·|w|²) / (r₀·|D|² + Δr·(w·D))
 * valable quand le dénominateur est > 0 (λ* > 0). Sinon le minimum est au
 * bout de PLUS GRAND rayon. Δr = 0 redonne la projection orthogonale ; D = 0
 * (un point posé) donne le disque ; un disque contenant l'autre est couvert
 * sans cas particulier (la convexité en λ ne dépend pas de |D| > |Δr|).
 *
 * `tDernier` reçoit t*. Rend ρ ; +∞ si r(t*) ≤ 0 (interdit en amont par `rayonMin`).
 */
function rhoSegment(wx: number, wy: number, dx: number, dy: number, r0: number, dr: number): number {
  const wd = wx * dx + wy * dy
  const den = r0 * (dx * dx + dy * dy) + dr * wd
  let t: number
  if (den > 0) {
    t = (r0 * wd + dr * (wx * wx + wy * wy)) / den
    if (t < 0) t = 0
    else if (t > 1) t = 1
  } else {
    t = dr > 0 ? 1 : 0
  }
  tDernier = t
  const r = r0 + t * dr
  if (!(r > 0)) return Infinity
  const qx = wx - t * dx
  const qy = wy - t * dy
  return Math.sqrt(qx * qx + qy * qy) / r
}

/**
 * ρ de l'élément j au point (x, y), et son t* — pour le test de toucher (la
 * sélection vise l'empreinte, spec § 3.5) et pour le banc. `sortie` reçoit t*.
 */
export function distanceNormalisee(el: Elements, j: number, x: number, y: number, sortie: { t: number } | null = null): number {
  const b = j * FLOTTANTS_PAR_ELEMENT
  const d = el.d
  const rho = rhoSegment(x - d[b + EX]!, y - d[b + EY]!, d[b + EDX]!, d[b + EDY]!, d[b + ER0]!, d[b + EDR]!)
  if (sortie !== null) sortie.t = tDernier
  return rho
}

/* ─────────────────────── la couverture M(x) ─────────────────────── */

/**
 * M(x) d'UN trait au point (x, y), unités locales.
 *
 * Pour chaque élément j (dans l'ordre des u croissants) : t*, ρⱼ, puis
 *     aⱼ = o(t*) · (1 − smoothstep(e₀, 1, ρⱼ)),  e₀ = min(dureté, 1 − pixel / r(t*))
 * — le profil transversal P(ρ) paramétré par la DURETÉ, dont la rampe fait au
 * moins un pixel écran (c'est l'antialiasing : un bord net s'adoucit sur 1 px,
 * sans jamais déborder de la capsule). Un élément à ρ ≥ 1 ne contribue pas et
 * n'entre PAS dans la chaîne des passages.
 *
 * PASSAGES : deux contributions successives (en u) appartiennent au même
 * passage si leur écart d'abscisse u(t*) ne dépasse pas `ecartPassage` × le plus
 * grand de leurs deux rayons ; dans un passage m = max aⱼ (pas de perle aux
 * jointures), entre passages
 *     M = mix(max_k m_k, 1 − Π_k (1 − m_k), accumulation)
 * puis M = min(M, plafond). La règle est évaluée AU PIXEL, sur les seuls
 * éléments qui l'atteignent (ρ < 1) : elle ne dépend donc pas du découpage en
 * cellules (deux cellules voisines rendent le même M, et la taille de cellule
 * peut changer avec le LOD sans changer l'image).
 *
 * ⚠️ DÉFAUT CONNU DE CETTE RÈGLE (vu par l'oracle au D0′, à trancher en D1) :
 * dans le creux d'un virage serré, les deux branches sont d'abord reliées par
 * les éléments du virage (un seul passage → max), puis, un peu plus loin, ces
 * éléments sortent de portée et la chaîne se coupe (deux passages →
 * accumulation). La bascule est FRANCHE alors que les deux branches couvrent
 * encore le pixel : une encoche plus sombre à bord net au creux de chaque
 * virage (`bancs/sorties/spike-couverture/encoche-x8-*.png` ; marche mesurée
 * jusqu'à ΔM = 0,185 sur le zigzag de référence). Une chaîne dont les maillons
 * pèsent selon leur propre couverture la rendrait continue ; ce n'est pas
 * l'objet du D0′.
 *
 * `liste = null` parcourt TOUS les éléments (l'oracle) ; sinon
 * `liste[debut .. debut + k[` (une cellule). Le résultat est le même dès que la
 * liste contient toutes les contributions du point — c'est ce que la marge de
 * `construireCellules` garantit.
 *
 * `derive` (oracle seulement, 0 partout ailleurs) déplace d'UN PIXEL les deux
 * décisions discrètes du modèle — la portée (ρ < 1) et le seuil de passage —
 * dans le sens qui assombrit (+1 : plus d'éléments dans la chaîne, moins de
 * coupures) ou qui éclaircit (−1). Là où M(+1) et M(−1) diffèrent, f32 et f64
 * peuvent trancher différemment : c'est la BANDE que l'oracle exclut de son
 * critère ≤ 2/255 (et qu'il compte à part).
 */
export function couverture(
  el: Elements,
  liste: ArrayLike<number> | null,
  debut: number,
  k: number,
  x: number,
  y: number,
  pixel: number,
  rendu: Rendu,
  derive = 0,
): number {
  const d = el.d
  let amax = 0
  let produit = 1
  let m = 0
  let uPrec = -Infinity
  let rPrec = 0
  const fin = liste === null ? el.n : debut + k
  for (let i = liste === null ? 0 : debut; i < fin; i++) {
    const b = (liste === null ? i : liste[i]!) * FLOTTANTS_PAR_ELEMENT
    const dx = d[b + EDX]!
    const dy = d[b + EDY]!
    const r0 = d[b + ER0]!
    const dr = d[b + EDR]!
    const rho = rhoSegment(x - d[b + EX]!, y - d[b + EY]!, dx, dy, r0, dr)
    const t = tDernier
    const r = r0 + t * dr
    if (!(rho < 1 + (derive * pixel) / r)) continue
    const o = d[b + EO0]! + t * (d[b + EO1]! - d[b + EO0]!)
    // Au-delà de ρ = 1 (dérive +1 seulement) le profil vaut 0 : l'élément ne
    // compte que pour la chaîne des passages.
    const a = o * (1 - lisse(Math.min(rendu.durete, 1 - pixel / r), 1, rho))
    const u = d[b + EU0]! + t * Math.sqrt(dx * dx + dy * dy)
    const seuil = rendu.ecartPassage * Math.max(r, rPrec) + derive * pixel
    if (u - uPrec > seuil) {
      produit *= 1 - m
      m = a
    } else if (a > m) {
      m = a
    }
    uPrec = u
    rPrec = r
    if (a > amax) amax = a
  }
  produit *= 1 - m
  const M = amax + (1 - produit - amax) * rendu.accumulation
  return M < rendu.plafond ? M : rendu.plafond
}

/** `smoothstep` de GLSL (e0 < e1 garanti par l'appelant : 1 − pixel/r < 1). */
function lisse(e0: number, e1: number, v: number): number {
  let s = (v - e0) / (e1 - e0)
  if (s < 0) s = 0
  else if (s > 1) s = 1
  return s * s * (3 - 2 * s)
}

/* ───────────────────────────── décimation ───────────────────────────── */

let tamponU = new Float64Array(256)
let tamponGarde = new Uint8Array(256)
const pile: number[] = []

/**
 * DÉCIMATION de la ligne fine en éléments (§ 6 a) : Douglas-Peucker itératif
 * sur un critère COMBINÉ — un point intérieur est gardé dès qu'il s'écarte du
 * segment de plus de `corde`, OU que son rayon s'écarte de plus de `rayon` de
 * l'interpolation linéaire, OU son opacité de plus de `opacite`. L'interpolation
 * se fait à la fraction d'abscisse de la ligne fine. Les deux extrémités sont
 * toujours gardées.
 *
 * K (éléments par cellule) vaut ~2r / longueur d'élément : c'est ICI qu'on le
 * tient, pas dans la taille de cellule. Sans décimation, une ligne échantillonnée
 * tous les 2 px donne K ≈ r ; avec, K suit √(courbure) — mesuré par le banc.
 *
 * Écrit dans `sortie` (réutilisée, grandie au besoin) et la rend. `uDepart` =
 * abscisse du premier point (un MORCEAU de trait — découpé par la vue, ou par
 * la queue du trait vif — garde l'abscisse du trait entier, dont dépend la
 * règle des passages).
 */
export function decimer(l: LigneCentrale, tol: Tolerances, sortie: Elements = nouveauxElements(), uDepart = 0): Elements {
  const n = l.n
  sortie.n = 0
  if (n <= 0) return sortie
  if (tamponU.length < n) {
    tamponU = new Float64Array(n * 2)
    tamponGarde = new Uint8Array(n * 2)
  }
  const u = tamponU
  const garde = tamponGarde
  const { x, y, r, o } = l
  u[0] = 0
  garde[0] = 1
  for (let i = 1; i < n; i++) {
    u[i] = u[i - 1]! + Math.hypot(x[i]! - x[i - 1]!, y[i]! - y[i - 1]!)
    garde[i] = 0
  }
  garde[n - 1] = 1
  const invCorde = tol.corde > 0 ? 1 / tol.corde : Infinity
  const invRayon = tol.rayon > 0 ? 1 / tol.rayon : Infinity
  const invOpa = tol.opacite > 0 ? 1 / tol.opacite : Infinity
  pile.length = 0
  if (n > 2) pile.push(0, n - 1)
  while (pile.length > 0) {
    const b = pile.pop()!
    const a = pile.pop()!
    if (b - a < 2) continue
    const ax = x[a]!
    const ay = y[a]!
    const sx = x[b]! - ax
    const sy = y[b]! - ay
    const ss = sx * sx + sy * sy
    const du = u[b]! - u[a]!
    const ra = r[a]!
    const drb = r[b]! - ra
    const oa = o === null ? 1 : o[a]!
    const dob = o === null ? 0 : o[b]! - oa
    let pire = 1
    let iPire = -1
    for (let i = a + 1; i < b; i++) {
      const px = x[i]! - ax
      const py = y[i]! - ay
      let s = ss > 0 ? (px * sx + py * sy) / ss : 0
      if (s < 0) s = 0
      else if (s > 1) s = 1
      const ex = px - s * sx
      const ey = py - s * sy
      const f = du > 0 ? (u[i]! - u[a]!) / du : 0.5
      let e = Math.sqrt(ex * ex + ey * ey) * invCorde
      const er = Math.abs(r[i]! - (ra + f * drb)) * invRayon
      if (er > e) e = er
      if (o !== null) {
        const eo = Math.abs(o[i]! - (oa + f * dob)) * invOpa
        if (eo > e) e = eo
      }
      if (e > pire) {
        pire = e
        iPire = i
      }
    }
    if (iPire >= 0) {
      garde[iPire] = 1
      pile.push(a, iPire, iPire, b)
    }
  }
  // Émission : un élément par paire de points gardés consécutifs (un seul
  // élément de longueur nulle pour un trait réduit à un point).
  let nEl = 0
  for (let i = 1; i < n; i++) if (garde[i]) nEl++
  if (nEl === 0) nEl = 1
  if (sortie.d.length < nEl * FLOTTANTS_PAR_ELEMENT) sortie.d = new Float64Array(nEl * 2 * FLOTTANTS_PAR_ELEMENT)
  // Pas de fermeture ici : le trait vif appelle `decimer` à chaque frame, et une
  // fonction recréée par appel serait une allocation de plus sur ce chemin.
  let uDec = uDepart
  let e = 0
  if (n === 1) {
    uDec = emettreElement(sortie.d, e++, l, 0, 0, tol.rayonMin, uDec)
  } else {
    let prec = 0
    for (let i = 1; i < n; i++) {
      if (!garde[i]) continue
      uDec = emettreElement(sortie.d, e++, l, prec, i, tol.rayonMin, uDec)
      prec = i
    }
  }
  sortie.n = e
  return sortie
}

/** Écrit l'élément `e` (points i0 → i1 de la ligne) ; rend l'abscisse de son bout. */
function emettreElement(d: Float64Array, e: number, l: LigneCentrale, i0: number, i1: number, rMin: number, u0: number): number {
  const { x, y, r, o } = l
  const b = e * FLOTTANTS_PAR_ELEMENT
  const dx = x[i1]! - x[i0]!
  const dy = y[i1]! - y[i0]!
  const r0 = Math.max(r[i0]!, rMin)
  d[b + EX] = x[i0]!
  d[b + EY] = y[i0]!
  d[b + EDX] = dx
  d[b + EDY] = dy
  d[b + ER0] = r0
  d[b + EDR] = Math.max(r[i1]!, rMin) - r0
  d[b + EO0] = quantifierOpacite(o === null ? 1 : o[i0]!)
  d[b + EO1] = quantifierOpacite(o === null ? 1 : o[i1]!)
  d[b + EU0] = u0
  return u0 + Math.sqrt(dx * dx + dy * dy)
}

/** Opacité ramenée dans [0, 1] et sur la grille de `QUANTUM_OPACITE`. */
export function quantifierOpacite(v: number): number {
  const c = v < 0 ? 0 : v > 1 ? 1 : v
  return Math.round(c * QUANTUM_OPACITE) / QUANTUM_OPACITE
}

/** Recopie de n éléments (pour garder un résultat de `decimer` dont le tampon sera réutilisé). */
export function copierElements(el: Elements): Elements {
  return { n: el.n, d: el.d.slice(0, el.n * FLOTTANTS_PAR_ELEMENT) }
}

/** Plus grand rayon d'un jeu d'éléments (unités locales). */
export function rayonMax(el: Elements): number {
  let m = 0
  for (let j = 0; j < el.n; j++) {
    const b = j * FLOTTANTS_PAR_ELEMENT
    const r0 = el.d[b + ER0]!
    const r1 = r0 + el.d[b + EDR]!
    if (r0 > m) m = r0
    if (r1 > m) m = r1
  }
  return m
}

/** Boîte englobante de l'EMPREINTE (capsules comprises), unités locales ; null si vide. */
export function boiteEmpreinte(el: Elements): Rect | null {
  if (el.n === 0) return null
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let j = 0; j < el.n; j++) {
    const b = j * FLOTTANTS_PAR_ELEMENT
    const r0 = el.d[b + ER0]!
    const r1 = r0 + el.d[b + EDR]!
    const ax = el.d[b + EX]!
    const ay = el.d[b + EY]!
    const bx = ax + el.d[b + EDX]!
    const by = ay + el.d[b + EDY]!
    x0 = Math.min(x0, ax - r0, bx - r1)
    y0 = Math.min(y0, ay - r0, by - r1)
    x1 = Math.max(x1, ax + r0, bx + r1)
    y1 = Math.max(y1, ay + r0, by + r1)
  }
  return { x0, y0, x1, y1 }
}

/* ───────────────────────────── cellules ───────────────────────────── */

/**
 * Taille de cellule d'un trait : une PUISSANCE DE 2 en unités locales, proche de
 * `facteur` × son plus grand rayon, bornée à [8, 64] px écran.
 *
 * Puissance de 2 et non une valeur quelconque : les coins x0 = cx·taille et
 * x0 + taille sont alors EXACTS en f32 (tant que |cx| < 2²⁴), donc deux cellules
 * voisines partagent une arête au bit près — la règle de rastérisation ne laisse
 * aucun pixel (ni échantillon MSAA) évalué deux fois ou oublié (§ 6 e).
 */
export function tailleCellule(el: Elements, pixel: number, facteur = 1): number {
  const cible = Math.min(Math.max(rayonMax(el) * facteur, 8 * pixel), 64 * pixel)
  return Math.pow(2, Math.round(Math.log2(cible)))
}

let tamponPaires = new Float64Array(1024)

/**
 * Construit les cellules DISJOINTES d'un trait et leurs listes.
 *
 * Un élément entre dans la liste d'une cellule s'il PEUT y contribuer : sa
 * capsule gonflée de `marge` (la couronne est déjà dans la capsule, puisque le
 * profil s'annule à ρ = 1 ; la marge — 1 px écran, donc `pixel` — couvre les
 * arrondis) rencontre le disque circonscrit de la cellule. Test conservateur par
 * `rhoSegment` lui-même : la capsule inégale gonflée de g EST la capsule de
 * rayons r + g (somme de Minkowski d'une enveloppe convexe), donc « ρ gonflé du
 * centre ≤ 1 » ⇔ « distance ≤ demi-diagonale + marge ». Une liste peut contenir
 * un élément inutile, jamais en manquer un : le point d'évaluation n'est PAS
 * ramené dans la cellule (§ 6 d — le clamp de § 3.2 ferait une encoche par
 * cellule sur un bord dur).
 *
 * `clip` (unités locales, ou null) : seules les cellules qui le touchent sont
 * construites (la vue, au banc ; le chunk, au moteur).
 *
 * Les listes sortent rangées par indice d'élément = par u croissant (tri des
 * paires (cellule, élément) sur une clé f64 exacte), l'ordre qu'exige la règle
 * des passages. Écrit dans `sortie` (réutilisée) et la rend.
 */
export function construireCellules(
  el: Elements,
  taille: number,
  marge: number,
  clip: Rect | null,
  sortie: Cellules = nouvellesCellules(),
): Cellules {
  sortie.n = 0
  sortie.nEntrees = 0
  sortie.taille = taille
  if (el.n === 0) return sortie
  const d = el.d
  const gonfle = marge + taille * Math.SQRT1_2
  // Passe 1 : l'étendue des centres de cellule atteignables (pour une clé dense).
  let cx0 = Infinity
  let cy0 = Infinity
  let cx1 = -Infinity
  let cy1 = -Infinity
  for (let j = 0; j < el.n; j++) {
    const b = j * FLOTTANTS_PAR_ELEMENT
    const r0 = d[b + ER0]! + gonfle
    const r1 = r0 + d[b + EDR]!
    const ax = d[b + EX]!
    const ay = d[b + EY]!
    const bx = ax + d[b + EDX]!
    const by = ay + d[b + EDY]!
    cx0 = Math.min(cx0, Math.ceil(Math.min(ax - r0, bx - r1) / taille - 0.5))
    cy0 = Math.min(cy0, Math.ceil(Math.min(ay - r0, by - r1) / taille - 0.5))
    cx1 = Math.max(cx1, Math.floor(Math.max(ax + r0, bx + r1) / taille - 0.5))
    cy1 = Math.max(cy1, Math.floor(Math.max(ay + r0, by + r1) / taille - 0.5))
  }
  if (clip !== null) {
    cx0 = Math.max(cx0, Math.floor(clip.x0 / taille))
    cy0 = Math.max(cy0, Math.floor(clip.y0 / taille))
    cx1 = Math.min(cx1, Math.floor(clip.x1 / taille))
    cy1 = Math.min(cy1, Math.floor(clip.y1 / taille))
  }
  if (cx1 < cx0 || cy1 < cy0) return sortie
  const nx = cx1 - cx0 + 1
  // Passe 2 : les paires (cellule, élément), clé = cellule × n + élément.
  let np = 0
  for (let j = 0; j < el.n; j++) {
    const b = j * FLOTTANTS_PAR_ELEMENT
    const ax = d[b + EX]!
    const ay = d[b + EY]!
    const dx = d[b + EDX]!
    const dy = d[b + EDY]!
    const r0 = d[b + ER0]! + gonfle
    const dr = d[b + EDR]!
    const r1 = r0 + dr
    const bx = ax + dx
    const by = ay + dy
    const i0 = Math.max(cx0, Math.ceil(Math.min(ax - r0, bx - r1) / taille - 0.5))
    const j0 = Math.max(cy0, Math.ceil(Math.min(ay - r0, by - r1) / taille - 0.5))
    const i1 = Math.min(cx1, Math.floor(Math.max(ax + r0, bx + r1) / taille - 0.5))
    const j1 = Math.min(cy1, Math.floor(Math.max(ay + r0, by + r1) / taille - 0.5))
    for (let cy = j0; cy <= j1; cy++) {
      const wy = (cy + 0.5) * taille - ay
      for (let cx = i0; cx <= i1; cx++) {
        if (!(rhoSegment((cx + 0.5) * taille - ax, wy, dx, dy, r0, dr) <= 1)) continue
        if (np === tamponPaires.length) {
          const t = new Float64Array(np * 2)
          t.set(tamponPaires)
          tamponPaires = t
        }
        tamponPaires[np++] = ((cy - cy0) * nx + (cx - cx0)) * el.n + j
      }
    }
  }
  const paires = tamponPaires.subarray(0, np)
  paires.sort()
  // Passe 3 : regroupement par cellule.
  assurerCellules(sortie, np)
  let c = -1
  let clePrec = -1
  for (let p = 0; p < np; p++) {
    const v = paires[p]!
    // v / n peut s'arrondir vers l'entier SUIVANT quand j/n frôle 1 sur une
    // grande clé : on rattrape par le reste, qui est exact (entiers < 2⁵³).
    let cle = Math.floor(v / el.n)
    let j = v - cle * el.n
    if (j < 0) {
      cle--
      j += el.n
    } else if (j >= el.n) {
      cle++
      j -= el.n
    }
    if (cle !== clePrec) {
      c++
      clePrec = cle
      sortie.cx[c] = cx0 + (cle % nx)
      sortie.cy[c] = cy0 + Math.floor(cle / nx)
      sortie.debut[c] = p
      sortie.k[c] = 0
    }
    sortie.entrees[p] = j
    sortie.k[c]!++
  }
  sortie.n = c + 1
  sortie.nEntrees = np
  return sortie
}

function assurerCellules(c: Cellules, np: number): void {
  if (c.entrees.length < np) c.entrees = new Uint32Array(np * 2)
  if (c.cx.length < np) {
    c.cx = new Int32Array(np * 2)
    c.cy = new Int32Array(np * 2)
    c.debut = new Uint32Array(np * 2)
    c.k = new Uint32Array(np * 2)
  }
}

/** Indice de la cellule contenant (x, y), ou −1 (recherche linéaire : banc et oracle seulement). */
export function celluleEn(c: Cellules, x: number, y: number): number {
  const cx = Math.floor(x / c.taille)
  const cy = Math.floor(y / c.taille)
  for (let i = 0; i < c.n; i++) if (c.cx[i] === cx && c.cy[i] === cy) return i
  return -1
}

/* ───────────────────── empaquetage en texture de données ───────────────────── */

/**
 * La TEXTURE DE DONNÉES d'un lot (un draw call) : RGBA32F, `LARGEUR_DONNEES`
 * texels par ligne (puissance de 2 : l'adresse se calcule par masque et
 * décalage), lue par `texelFetch` UNIQUEMENT. Filtre `nearest`, SANS mipmaps :
 * une texture flottante en `linear` sans `OES_texture_float_linear`, ou avec un
 * filtre à mipmaps sans mipmaps, est INCOMPLÈTE et `texelFetch` y lit du noir
 * sans la moindre erreur (§ 6 f — le piège du `TextureStyle` par défaut de Pixi).
 *
 * Trois régions, dans l'ordre :
 *   styles    2 texels par trait : (r, g, b, plafond), (dureté, accumulation, écartPassage, 0)
 *   éléments  2 texels par élément : (x0, y0, dx, dy), (r0, dr, o0·4096 + o1 [grille 1/4095], u0)
 *   listes    4 indices d'élément (flottants entiers) par texel ; chaque liste commence
 *             sur un multiple de 4 (le fragment lit un texel toutes les 4 entrées)
 *
 * Instances (une par cellule, `FLOTTANTS_PAR_CELLULE` f32) :
 *   aCellule = (x0, y0, taille, indice du trait dans le lot), aListe = (début, K)
 * — `début` en ENTRÉES depuis le début de la région des listes.
 */
export const LARGEUR_DONNEES = 4096
export const LOG2_LARGEUR_DONNEES = 12
export const TEXELS_PAR_STYLE = 2
export const TEXELS_PAR_ELEMENT = 2
export const TRAITS_PAR_LOT = 256
export const FLOTTANTS_PAR_CELLULE = 6

export interface TraitEmpaquetable {
  elements: Elements
  cellules: Cellules
  rendu: Rendu
  /** Couleur droite (non prémultipliée), composantes dans [0, 1]. */
  couleur: readonly [number, number, number]
}

export interface Lot {
  donnees: Float32Array
  /** Lignes de la texture de données (hauteur). */
  lignes: number
  /** Premier texel de la région des éléments, puis de celle des listes. */
  baseElements: number
  baseListes: number
  instances: Float32Array
  nCellules: number
  nElements: number
  /** Entrées de liste écrites, bourrage d'alignement compris. */
  nEntrees: number
}

/**
 * Empaquette jusqu'à `TRAITS_PAR_LOT` traits en UN lot. L'ordre du tableau est
 * l'ordre de dessin (bas → haut) : les cellules d'un trait sont émises après
 * celles des traits précédents, et le mélange « over » des instances suit
 * l'ordre de soumission. Alloue ses sorties (appelé au posé ou au banc ; le
 * trait vif réutilise `empaqueterDans`).
 */
export function empaqueter(traits: readonly TraitEmpaquetable[]): Lot {
  const lot: Lot = {
    donnees: new Float32Array(0),
    lignes: 0,
    baseElements: 0,
    baseListes: 0,
    instances: new Float32Array(0),
    nCellules: 0,
    nElements: 0,
    nEntrees: 0,
  }
  return empaqueterDans(traits, lot)
}

/** Comme `empaqueter`, dans un lot existant dont les tableaux sont réutilisés s'ils suffisent. */
export function empaqueterDans(traits: readonly TraitEmpaquetable[], lot: Lot): Lot {
  if (traits.length > TRAITS_PAR_LOT) throw new Error(`lot de ${traits.length} traits > ${TRAITS_PAR_LOT}`)
  let nEl = 0
  let nCel = 0
  let nEnt = 0
  for (const t of traits) {
    nEl += t.elements.n
    nCel += t.cellules.n
    for (let c = 0; c < t.cellules.n; c++) nEnt += (t.cellules.k[c]! + 3) & ~3
  }
  const baseElements = traits.length * TEXELS_PAR_STYLE
  const baseListes = baseElements + nEl * TEXELS_PAR_ELEMENT
  const texels = baseListes + nEnt / 4
  const lignes = Math.max(1, Math.ceil(texels / LARGEUR_DONNEES))
  const nFlottants = lignes * LARGEUR_DONNEES * 4
  if (lot.donnees.length < nFlottants) lot.donnees = new Float32Array(nFlottants)
  if (lot.instances.length < nCel * FLOTTANTS_PAR_CELLULE) lot.instances = new Float32Array(nCel * FLOTTANTS_PAR_CELLULE)
  const D = lot.donnees
  const I = lot.instances
  let elBase = 0 // indice (dans le lot) du premier élément du trait courant
  let ent = 0 // prochaine entrée de liste
  let ci = 0 // prochaine instance
  for (let s = 0; s < traits.length; s++) {
    const t = traits[s]!
    const st = s * TEXELS_PAR_STYLE * 4
    D[st] = t.couleur[0]
    D[st + 1] = t.couleur[1]
    D[st + 2] = t.couleur[2]
    D[st + 3] = t.rendu.plafond
    D[st + 4] = t.rendu.durete
    D[st + 5] = t.rendu.accumulation
    D[st + 6] = t.rendu.ecartPassage
    D[st + 7] = 0
    const e = t.elements
    for (let j = 0; j < e.n; j++) {
      const b = j * FLOTTANTS_PAR_ELEMENT
      const o = (baseElements + (elBase + j) * TEXELS_PAR_ELEMENT) * 4
      D[o] = e.d[b + EX]!
      D[o + 1] = e.d[b + EY]!
      D[o + 2] = e.d[b + EDX]!
      D[o + 3] = e.d[b + EDY]!
      D[o + 4] = e.d[b + ER0]!
      D[o + 5] = e.d[b + EDR]!
      D[o + 6] = Math.round(e.d[b + EO0]! * QUANTUM_OPACITE) * 4096 + Math.round(e.d[b + EO1]! * QUANTUM_OPACITE)
      D[o + 7] = e.d[b + EU0]!
    }
    const c = t.cellules
    const tc = c.taille
    for (let k = 0; k < c.n; k++) {
      const q = ci * FLOTTANTS_PAR_CELLULE
      I[q] = c.cx[k]! * tc
      I[q + 1] = c.cy[k]! * tc
      I[q + 2] = tc
      I[q + 3] = s
      I[q + 4] = ent
      I[q + 5] = c.k[k]!
      ci++
      const d0 = c.debut[k]!
      const kk = c.k[k]!
      const o = baseListes * 4 + ent
      for (let i = 0; i < kk; i++) D[o + i] = elBase + c.entrees[d0 + i]!
      // bourrage jusqu'au multiple de 4 : jamais lu (la boucle s'arrête à K)
      const plein = (kk + 3) & ~3
      for (let i = kk; i < plein; i++) D[o + i] = 0
      ent += plein
    }
    elBase += e.n
  }
  lot.lignes = lignes
  lot.baseElements = baseElements
  lot.baseListes = baseListes
  lot.nCellules = nCel
  lot.nElements = nEl
  lot.nEntrees = nEnt
  return lot
}
