import {
  type Elements,
  type LigneCentrale,
  type Rendu,
  couverture,
} from './modele'

/**
 * L'ORACLE CPU de la couverture (voie D, tranche D0′ — `docs/moteur-brosses/
 * spec.md` § 4 et § 6) : M(x) en f64, par la MÊME formule (`couverture` de
 * `modele.ts`) sur les MÊMES éléments décimés, mais en parcourant TOUS les
 * éléments du trait — jamais les listes de cellules. Il juge donc deux choses
 * à la fois : que le GLSL transcrit fidèlement la formule (écart ≤ 2/255 hors
 * bande), et que les listes de cellules sont COMPLÈTES (un élément oublié par
 * une cellule y ferait un écart que l'oracle, lui, ne peut pas avoir).
 *
 * Hors chemin chaud : banc et référence seulement. Aucune dépendance à Pixi.
 */

/** M(x) d'un trait par force brute sur tous ses éléments (unités locales). */
export function oracleM(el: Elements, rendu: Rendu, x: number, y: number, pixel: number): number {
  return couverture(el, null, 0, el.n, x, y, pixel, rendu)
}

/**
 * Seuil de SENSIBILITÉ de la bande : un demi-niveau d'octet. En deçà, déplacer
 * d'un pixel les décisions discrètes du modèle ne change pas l'image.
 */
export const SEUIL_BANDE = 0.5 / 255

/**
 * Le point est-il dans la BANDE — là où la décision discrète du modèle (la
 * portée ρ < 1 ; le seuil de passage du D0′ n'existe plus depuis D1), déplacée
 * d'un pixel, change M de plus d'un demi-niveau ? Là, f32 et f64 peuvent légitimement trancher différemment ; le
 * critère ≤ 2/255 s'applique HORS de la bande, et la bande est comptée à part.
 * (Le bord extérieur d'un trait doux n'y est pas : le profil y est nul, rien ne
 * bascule.)
 */
export function oracleBande(el: Elements, rendu: Rendu, x: number, y: number, pixel: number): boolean {
  const sombre = couverture(el, null, 0, el.n, x, y, pixel, rendu, 1)
  const clair = couverture(el, null, 0, el.n, x, y, pixel, rendu, -1)
  return Math.abs(sombre - clair) > SEUIL_BANDE
}

/**
 * Passage pixel → local d'une image de référence : le pixel (i, j) (origine en
 * haut à gauche) a son CENTRE en (ox + (i + 0.5)·pas, oy + (j + 0.5)·pas).
 * `pas` = taille d'un pixel en unités locales = le `pixel` du modèle.
 */
export interface Cadre {
  largeur: number
  hauteur: number
  ox: number
  oy: number
  pas: number
}

export interface ImageOracle {
  /** Couverture par pixel, rangée ligne par ligne depuis le haut. */
  M: Float64Array
  /** 1 là où le pixel est dans la bande (`oracleBande`). */
  bande: Uint8Array
}

/** M sur tout un cadre, au centre exact de chaque pixel. */
export function rendreOracle(el: Elements, rendu: Rendu, cadre: Cadre): ImageOracle {
  const { largeur, hauteur, ox, oy, pas } = cadre
  const M = new Float64Array(largeur * hauteur)
  const bande = new Uint8Array(largeur * hauteur)
  for (let j = 0; j < hauteur; j++) {
    const y = oy + (j + 0.5) * pas
    for (let i = 0; i < largeur; i++) {
      const x = ox + (i + 0.5) * pas
      const m = couverture(el, null, 0, el.n, x, y, pas, rendu)
      M[j * largeur + i] = m
      // La bande n'existe que là où le trait a de l'encre ou en frôle : un M nul
      // ET une dérive sombre nulle ne peuvent pas basculer.
      if (m > 0 || couverture(el, null, 0, el.n, x, y, pas, rendu, 1) > 0) {
        if (oracleBande(el, rendu, x, y, pas)) bande[j * largeur + i] = 1
      }
    }
  }
  return { M, bande }
}

/**
 * Composition « over » d'une couverture sur un fond OPAQUE, arrondie à l'octet
 * — l'image que l'œil verrait. Couleurs droites dans [0, 1].
 */
export function composerRGBA(
  M: ArrayLike<number>,
  couleur: readonly [number, number, number],
  fond: readonly [number, number, number],
): Uint8ClampedArray {
  const n = M.length
  const px = new Uint8ClampedArray(n * 4)
  for (let p = 0; p < n; p++) {
    const m = M[p]!
    px[p * 4] = Math.round((fond[0] + (couleur[0] - fond[0]) * m) * 255)
    px[p * 4 + 1] = Math.round((fond[1] + (couleur[1] - fond[1]) * m) * 255)
    px[p * 4 + 2] = Math.round((fond[2] + (couleur[2] - fond[2]) * m) * 255)
    px[p * 4 + 3] = 255
  }
  return px
}

/* ─────────────────────── la référence : le zigzag doux ─────────────────────── */

/**
 * LE ZIGZAG DOUX QUI SE RECROISE — le motif de la capture Brush Studio n°13
 * (`docs/procreate-handbook/photos/brushes/brush-studio-settings/13-*`, étude
 * locale non versionnée) : un grand trait blanc et doux, en diagonales qui
 * reviennent sur elles-mêmes, plus pâle au départ, qui FONCE (ici : blanchit)
 * là où il se recouvre.
 *
 * Géométrie : sept demi-balayages le long de `u` (diagonale montante), chacun
 * décalé de `a` le long de `v`, et BOMBÉS alternativement de ±T — avec T > a/2,
 * chaque balayage descendant croise le montant suivant (les lentilles de la
 * capture), et les bandes voisines se recouvrent aux virages. Pression : effilé
 * aux deux bouts, rayon ondulant ; opacité qui monte le long du trait.
 *
 * Unités locales = pixels de l'image (pixel = 1). Échantillonné tous les ~1 px :
 * c'est la « ligne fine » que la décimation réduit.
 */
export interface ZigzagReference {
  ligne: LigneCentrale
  rendu: Rendu
  couleur: readonly [number, number, number]
  fond: readonly [number, number, number]
  largeur: number
  hauteur: number
}

export function zigzagReference(): ZigzagReference {
  const largeur = 1400
  const hauteur = 1200
  const A = 330 // demi-amplitude d'un balayage (px)
  const a = 110 // avance par demi-balayage (px)
  const T = 80 // bombement alterné (px) — > a/2 : les balayages se croisent
  const R = 46 // rayon de base (px)
  const phiMax = 7 * Math.PI
  const ux = 0.5
  const uy = -Math.sqrt(3) / 2 // diagonale montante (y vers le bas)
  const vx = Math.sqrt(3) / 2
  const vy = 0.5
  const pos = (phi: number): [number, number] => {
    const su = -A * Math.cos(phi)
    const sv = (a * phi) / Math.PI - T * Math.sin(phi)
    return [su * ux + sv * vx, su * uy + sv * vy]
  }
  // Échantillonnage à pas d'abscisse ~1 px (pas en φ ajusté à la vitesse).
  const xs: number[] = []
  const ys: number[] = []
  let phi = 0
  for (;;) {
    const [x, y] = pos(phi)
    xs.push(x)
    ys.push(y)
    if (phi >= phiMax) break
    const [x2, y2] = pos(phi + 1e-4)
    const vitesse = Math.hypot(x2 - x, y2 - y) / 1e-4
    phi = Math.min(phiMax, phi + 1 / Math.max(vitesse, 1))
  }
  // Recentrage dans l'image.
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  for (let i = 0; i < xs.length; i++) {
    x0 = Math.min(x0, xs[i]!)
    x1 = Math.max(x1, xs[i]!)
    y0 = Math.min(y0, ys[i]!)
    y1 = Math.max(y1, ys[i]!)
  }
  const cx = largeur / 2 - (x0 + x1) / 2
  const cy = hauteur / 2 - (y0 + y1) / 2
  const n = xs.length
  const x = new Float64Array(n)
  const y = new Float64Array(n)
  const r = new Float64Array(n)
  const o = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1)
    const effile = Math.pow(Math.min(1, s / 0.1), 0.6) * Math.pow(Math.min(1, (1 - s) / 0.07), 0.6)
    x[i] = xs[i]! + cx
    y[i] = ys[i]! + cy
    r[i] = R * (0.2 + 0.8 * effile) * (0.88 + 0.12 * Math.sin(5 * Math.PI * s))
    o[i] = Math.min(1, 0.42 + 0.45 * s + 0.08 * Math.sin(11 * s))
  }
  return {
    ligne: { n, x, y, r, o },
    rendu: { durete: 0.25, plafond: 0.92, accumulation: 0.75 },
    couleur: [0.96, 0.96, 0.96],
    fond: [0.118, 0.118, 0.118],
    largeur,
    hauteur,
  }
}
