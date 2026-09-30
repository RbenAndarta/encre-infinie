import { E, RACINE, type TableNoeuds } from './etage'

/**
 * LE VOL ENTRE REPÈRES (A36 + P1, validé par Reda le 29/09 : « oui pour l'effet
 * Google Earth »). Module PUR : ni Pixi, ni DOM, ni caméra — une table de nœuds
 * et des nombres. La caméra le consulte une fois par frame (`Camera.update`).
 *
 * ─────────────────────────────── LE CONSTAT ───────────────────────────────
 *
 * Le saut de repère était l'amorti exponentiel de la molette (90 % du chemin en
 * 200 ms) : zoom et position partent ensemble, et sur ×38 → ×1 la vue d'ensemble
 * arrive avant que quoi que ce soit n'y soit cuit — Reda : « vraiment
 * perturbant ». Mesuré sur la peinture de l'atelier (24 596 traits, frames
 * pilotées) : 46 frames sur 48 à plus de 90 % de FOND SEUL avant la couverture.
 *
 * ────────────────────────────── LA TRAJECTOIRE ──────────────────────────────
 *
 * van Wijk & Nuij, « Smooth and efficient zooming and panning » (2003) — celle
 * de Google Earth et de `d3.interpolateZoom`. On travaille dans l'espace
 * (position, largeur de vue `w`) : le chemin DÉZOOME juste assez pour voir le
 * départ et l'arrivée ensemble, glisse, puis REPLONGE. `ρ = √2`, le compromis
 * du papier. `S` est la longueur du chemin dans cet espace ; la durée lui est
 * proportionnelle (`VITESSE_S`), bornée [`DUREE_MIN_MS`, `DUREE_MAX_MS`].
 *
 * Les formules usuelles (`u(s) = w₀/ρ² · (cosh r₀ · tanh(ρs + r₀) − sinh r₀)`)
 * PERDENT l'arrivée : près de la fin, `tanh(ρs + r₀)` et `tanh r₁` valent tous
 * deux 1 au bit dès que `r₁` dépasse ~19, et la différence tombe à zéro alors
 * que la caméra est encore à des centaines de pixels du repère. On les réécrit
 * par l'identité `tanh a − tanh b = sinh(a − b) / (cosh a · cosh b)` :
 *
 *     u(s) = (w₀/ρ²) · sinh(ρs)     / cosh(r₀ + ρs)     (parcouru depuis le départ)
 *     v(s) = (w₁/ρ²) · sinh(ρ(S−s)) / cosh(r₀ + ρs)     (restant jusqu'à l'arrivée)
 *     ln w(s) = ln w₀ + ln cosh r₀ − ln cosh(r₀ + ρs)
 *
 * — plus AUCUNE soustraction de deux grandeurs voisines : chaque moitié du vol
 * se calcule relativement à SON bout, et la fin tombe sur l'arrivée au bit.
 * Tout passe par des logarithmes (`lnCosh`, `lnSinh`) : un vol de ×10⁻⁴ à
 * ×10²⁰ ne déborde nulle part.
 *
 * ─────────────────────── LES ÉTAGES (zoom profond, A43) ───────────────────────
 *
 * Le chemin se calcule dans les unités de l'ANCÊTRE COMMUN `A` des deux nœuds
 * (la seule unité où départ et arrivée s'écrivent tous deux). Mais la caméra ne
 * peut pas y VIVRE : au fond d'un vol ×1 → ×10²⁰, une position de racine vaut
 * 10⁷ px d'ulp (§6.2-4). Donc :
 *  - chaque frame choisit son NŒUD : le plus profond de la chaîne du bout
 *    courant où le zoom local reste ≥ 2⁻⁴ — la borne basse de la bande stable,
 *    donc toujours DANS la bande `[2⁻⁴, 2³²)` (A43 : jamais hors bande) ;
 *  - la position s'y écrit comme « le bout, exprimé dans ce nœud, plus le
 *    décalage de la trajectoire » : le bout y est composé VERS LE HAUT depuis
 *    son propre nœud (exact au sens du §6.2-3), et le décalage est petit à
 *    l'échelle de la vue par construction (van Wijk garde le bout visé à
 *    l'écran). Rien de grand n'est jamais écrit.
 * Avant le sommet du chemin (largeur maximale) la chaîne est celle du DÉPART,
 * après elle celle de l'ARRIVÉE. Si le sommet reste SOUS `A` (deux branches
 * voisines qu'on ne quitte jamais), la bascule entre les deux chaînes se fait en
 * unités de `A`, dont l'ulp devient visible : le plan le MESURE et se refuse
 * au-delà d'un demi-pixel — l'appelant fait alors le saut net d'avant.
 *
 * Le domaine du f64 se refuse de la même façon (§6.0 : aucun `10^N` ici) : une
 * largeur qui s'annule ou déborde, un `S` non fini → `null`.
 */

/** Le compromis zoom/panoramique de van Wijk & Nuij (et de `d3.interpolateZoom`). */
const RHO = Math.SQRT2
const RHO2 = RHO * RHO
/**
 * VITESSE sur le chemin, en unités de `S` par SECONDE. `S` est le chemin dans
 * l'espace (position, log-largeur) : ×38 → ×1 vaut ~2,6, ×1 695 → ×1 ~5,3.
 * À 2 : 1,3 s pour la pièce → la rue (l'amorti d'avant : 700 ms), 2,7 s pour le
 * livre. Question de goût pour Reda — c'est le seul réglage de sensation.
 */
const VITESSE_S = 2
/** Bornes de la durée (P1 : « 0,6 à 3 s »). Au-delà de ~6 unités de `S`
 * (≈ 3,7 décades de zoom), le vol plafonne : la vitesse perçue augmente, c'est
 * le prix d'un repère à ×10⁹ atteint en 3 s. */
const DUREE_MIN_MS = 600
const DUREE_MAX_MS = 3000
/** Tolérance de la bascule ENTRE deux chaînes sous l'ancêtre commun, en px
 * écran (cf. l'en-tête) : un demi-pixel, la marge d'un rendu anticrénelé. */
const TOLERANCE_BASCULE_PX = 0.5
/** `u₁` relatif sous lequel le chemin est un zoom pur (panoramique nul à
 * l'échelle de la plus grande vue) : les `b` de van Wijk partent à l'infini. */
const U_DEGENERE = 2 ** -40

/** ln cosh x, sans débordement : |x| + ln(1 + e^(−2|x|)) − ln 2. */
function lnCosh(x: number): number {
  const a = Math.abs(x)
  return a + Math.log1p(Math.exp(-2 * a)) - Math.LN2
}
/** ln sinh x pour x > 0 : x + ln(1 − e^(−2x)) − ln 2. `−Infinity` en 0. */
function lnSinh(x: number): number {
  return x + Math.log1p(-Math.exp(-2 * x)) - Math.LN2
}
/** asinh stable aux grands arguments (sans `x²` qui déborderait). */
function asinhSur(x: number): number {
  const a = Math.abs(x)
  const r = a > 1e150 ? Math.LN2 + Math.log(a) : Math.log(a + Math.sqrt(a * a + 1))
  return x < 0 ? -r : r
}
/**
 * Accélération et freinage doux sur le paramètre du chemin : un profil de
 * vitesse en TRAPÈZE — elle monte linéairement pendant le premier quart du
 * temps, reste constante, redescend pendant le dernier quart. Le pic vaut
 * 1/(1 − ¼) = 1,33 × la vitesse moyenne ; une cubique « ease-in-out » montait
 * à 3× au MILIEU du vol — exactement au sommet, là où l'on voit départ et
 * arrivée ensemble, qui devenait un fouetté (mesuré : 120 px par ms entre deux
 * branches sœurs). Le départ reste LENT (1/6 du chemin dans le premier quart) :
 * les tuiles de la destination ont le temps de cuire avant que la vue ne
 * s'ouvre (A36).
 */
const RAMPE = 0.25
const V_PIC = 1 / (1 - RAMPE)
function adoucir(t: number): number {
  if (t < RAMPE) return (V_PIC * t * t) / (2 * RAMPE)
  if (t > 1 - RAMPE) return 1 - (V_PIC * (1 - t) * (1 - t)) / (2 * RAMPE)
  return V_PIC * (t - RAMPE / 2)
}

/** Une pose de caméra dans les unités de son nœud (la forme de `etage.Pose`). */
export interface PoseVol {
  nd: number
  x: number
  y: number
  zoom: number
}

/**
 * UN VOL PLANIFIÉ. Tout ce que la frame lit est précalculé ici : l'évaluation
 * (`poserVol`) ne parcourt aucune chaîne et n'alloue rien.
 */
export interface Vol {
  /** Le départ et l'arrivée, chacun dans les unités de son nœud, arrivée DANS
   * sa bande stable (c'est la pose rendue au dernier pas, au bit). */
  readonly depart: Readonly<PoseVol>
  readonly arrivee: Readonly<PoseVol>
  /** Durée totale, ms. */
  readonly duree: number
  /** Temps écoulé, ms — avancé par la caméra, à l'horloge du ticker. */
  t: number
  /** Longueur du chemin (unités de `S`) — lue par le banc. */
  readonly S: number
  /** Paramètres de van Wijk (espace normalisé), cf. l'en-tête. */
  readonly r0: number
  readonly r1: number
  readonly degenere: boolean
  /** ln des largeurs de vue aux deux bouts, en unités de `A`. */
  readonly lnW0: number
  readonly lnW1: number
  /** Distance et direction du panoramique, en unités de `A`. */
  readonly u1: number
  readonly dirX: number
  readonly dirY: number
  /** Paramètre du sommet (largeur maximale) : la chaîne du départ avant, celle
   * de l'arrivée après. */
  readonly sPic: number
  /** Profondeur de chaque bout SOUS `A`, et de `A` sous la racine. */
  readonly prof0: number
  readonly prof1: number
  readonly profA: number
  /** Les nœuds de chaque chaîne, du bout (indice 0) jusqu'à la racine. */
  readonly chaine0: readonly number[]
  readonly chaine1: readonly number[]
  /** Chaque bout composé VERS LE HAUT dans chaque nœud de sa chaîne :
   * `bx[i]`/`by[i]` = le bout dans les unités de `chaine[i]`. */
  readonly b0x: Float64Array
  readonly b0y: Float64Array
  readonly b1x: Float64Array
  readonly b1y: Float64Array
  /** log₂ de la largeur de la fenêtre en px (le zoom = largeur px / largeur monde). */
  readonly log2VueW: number
  /** La pose de la frame, écrite par `poserVol` — un seul objet par vol. */
  readonly sortie: PoseVol
}

/** La chaîne `nd → racine` (nœuds compris), ou `null` si un maillon manque. */
function chaineVersRacine(table: TableNoeuds, nd: number): number[] | null {
  const out: number[] = []
  let cur = table.get(nd)
  while (cur !== undefined) {
    out.push(cur.id)
    if (cur.parent === RACINE) return out
    cur = table.get(cur.parent)
  }
  return null
}

/**
 * PLANIFIE le vol de `depart` à `arrivee` (deux poses DANS leur bande stable —
 * l'appelant les normalise). `vueW` : largeur de la fenêtre en px ÉCRAN.
 *
 * Rend `null` quand il n'y a rien à voler (même pose), quand un nœud manque, ou
 * quand le domaine refuse (cf. l'en-tête) : l'appelant fait alors le saut net.
 */
export function planifierVol(table: TableNoeuds, depart: PoseVol, arrivee: PoseVol, vueW: number): Vol | null {
  const c0 = chaineVersRacine(table, depart.nd)
  const c1 = chaineVersRacine(table, arrivee.nd)
  if (c0 === null || c1 === null || !(vueW > 0)) return null
  // L'ANCÊTRE COMMUN : le premier nœud de la chaîne du départ qui est aussi
  // sur celle de l'arrivée (la racine au pire — elle termine les deux).
  let prof0 = -1
  let prof1 = -1
  for (let i = 0; i < c0.length && prof0 < 0; i++) {
    const j = c1.indexOf(c0[i]!)
    if (j >= 0) {
      prof0 = i
      prof1 = j
    }
  }
  if (prof0 < 0) return null
  const profA = c0.length - 1 - prof0

  // Chaque bout composé vers le haut dans chaque nœud de sa chaîne.
  const composer = (c: number[], x: number, y: number): [Float64Array, Float64Array] => {
    const bx = new Float64Array(c.length)
    const by = new Float64Array(c.length)
    bx[0] = x
    by[0] = y
    for (let i = 1; i < c.length; i++) {
      const n = table.get(c[i - 1]!)!
      bx[i] = n.ox + bx[i - 1]! * 2 ** -E
      by[i] = n.oy + by[i - 1]! * 2 ** -E
    }
    return [bx, by]
  }
  const [b0x, b0y] = composer(c0, depart.x, depart.y)
  const [b1x, b1y] = composer(c1, arrivee.x, arrivee.y)

  // Le panoramique, en unités de A.
  const dx = b1x[prof1]! - b0x[prof0]!
  const dy = b1y[prof1]! - b0y[prof0]!
  const u1 = Math.hypot(dx, dy)
  // Les largeurs de vue, en unités de A, par leur logarithme (un étage vaut
  // E·ln 2 : jamais de 2^(E·Δ) écrit).
  const lnW0 = Math.log(vueW) - Math.log(depart.zoom) - E * prof0 * Math.LN2
  const lnW1 = Math.log(vueW) - Math.log(arrivee.zoom) - E * prof1 * Math.LN2
  if (!Number.isFinite(lnW0) || !Number.isFinite(lnW1) || !Number.isFinite(u1)) return null

  // Normalisation par la plus grande des trois longueurs : les `b` de van Wijk
  // restent O(1) au numérateur, quel que soit l'étage de A.
  const lnU1 = u1 > 0 ? Math.log(u1) : -Infinity
  const lnL = Math.max(lnW0, lnW1, lnU1)
  const w0 = Math.exp(lnW0 - lnL)
  const w1 = Math.exp(lnW1 - lnL)
  const un = u1 > 0 ? Math.exp(lnU1 - lnL) : 0
  if (!(w0 > 0) || !(w1 > 0)) return null // rapport de zoom hors du domaine du f64

  let r0 = 0
  let r1 = 0
  let S: number
  let degenere = un < U_DEGENERE
  if (!degenere) {
    const b0 = (w1 * w1 - w0 * w0 + RHO2 * RHO2 * un * un) / (2 * w0 * RHO2 * un)
    const b1 = (w1 * w1 - w0 * w0 - RHO2 * RHO2 * un * un) / (2 * w1 * RHO2 * un)
    r0 = -asinhSur(b0)
    r1 = -asinhSur(b1)
    S = (r1 - r0) / RHO
    if (!Number.isFinite(S)) degenere = true
  }
  if (degenere) S = Math.abs(lnW1 - lnW0) / RHO
  S = S!
  if (!(S > 0) || !Number.isFinite(S)) return null
  // Le sommet : `r₀ + ρs = 0`. Zoom pur : au bout le plus large.
  const sPic = degenere ? (lnW1 > lnW0 ? S : 0) : Math.min(S, Math.max(0, -r0 / RHO))

  const vol: Vol = {
    depart: { ...depart },
    arrivee: { ...arrivee },
    duree: Math.min(DUREE_MAX_MS, Math.max(DUREE_MIN_MS, (S / VITESSE_S) * 1000)),
    t: 0,
    S,
    r0,
    r1,
    degenere,
    lnW0,
    lnW1,
    u1,
    dirX: u1 > 0 ? dx / u1 : 0,
    dirY: u1 > 0 ? dy / u1 : 0,
    sPic,
    prof0,
    prof1,
    profA,
    chaine0: c0,
    chaine1: c1,
    b0x,
    b0y,
    b1x,
    b1y,
    log2VueW: Math.log2(vueW),
    sortie: { nd: depart.nd, x: depart.x, y: depart.y, zoom: depart.zoom },
  }

  // LA BASCULE ENTRE CHAÎNES, MESURÉE (cf. l'en-tête). Elle n'existe que si le
  // sommet reste SOUS A : sinon, au sommet, les deux chaînes passent par le
  // même nœud (A ou l'un de ses ancêtres) et rien ne saute. Mesurée AUSSI quand
  // le sommet est un BOUT (`sPic` = 0 ou S, zoom pur) : le raccord a lieu alors
  // entre ce bout, posé au bit, et la formule de l'autre côté (garde A36) — une
  // pose de départ dans une branche sœur de l'arrivée y changerait de chaîne à
  // la première frame.
  const cotePic: 0 | 1 = sPic < S ? 1 : 0
  const log2ZPic = vol.log2VueW - lnLargeur(vol, sPic, cotePic) / Math.LN2
  if (profondeurPour(vol, log2ZPic, cotePic) > 0 || profondeurPour(vol, log2ZPic, cotePic === 1 ? 0 : 1) > 0) {
    const m = Math.max(Math.abs(b0x[prof0]!), Math.abs(b0y[prof0]!), Math.abs(b1x[prof1]!), Math.abs(b1y[prof1]!))
    const errPx = m * 2 ** -52 * 2 ** log2ZPic
    if (!(errPx <= TOLERANCE_BASCULE_PX)) return null
  }
  return vol
}

/** ln de la largeur de vue au paramètre `s`, unités de A, calculée depuis le
 * bout `cote` (0 départ, 1 arrivée) — chacun exact à SON bout. */
function lnLargeur(v: Vol, s: number, cote: 0 | 1): number {
  if (v.degenere) return v.lnW0 + ((v.lnW1 - v.lnW0) * s) / v.S
  return cote === 0
    ? v.lnW0 + lnCosh(v.r0) - lnCosh(v.r0 + RHO * s)
    : v.lnW1 + lnCosh(v.r1) - lnCosh(v.r0 + RHO * s)
}

/** La profondeur SOUS A (négative : au-dessus) du nœud de la caméra pour un
 * zoom `2^log2ZA` exprimé en unités de A, sur la chaîne du bout `cote` : la plus
 * profonde où le zoom local reste ≥ 2⁻⁴, bornée par le bout et par la racine. */
function profondeurPour(v: Vol, log2ZA: number, cote: 0 | 1): number {
  const k = Math.floor((log2ZA + 4) / E)
  const max = cote === 0 ? v.prof0 : v.prof1
  return Math.max(-v.profA, Math.min(max, k))
}

/**
 * LA POSE AU TEMPS `t` (ms) — écrite dans `v.sortie` et rendue. Aux deux bouts :
 * le départ et l'arrivée AU BIT (ni la première ni la dernière frame ne dépend
 * d'un calcul).
 *
 * Aucune allocation : c'est le ticker qui l'appelle, une fois par frame.
 */
export function poserVol(v: Vol, t: number): PoseVol {
  const o = v.sortie
  if (t <= 0) {
    o.nd = v.depart.nd
    o.x = v.depart.x
    o.y = v.depart.y
    o.zoom = v.depart.zoom
    return o
  }
  if (t >= v.duree) {
    o.nd = v.arrivee.nd
    o.x = v.arrivee.x
    o.y = v.arrivee.y
    o.zoom = v.arrivee.zoom
    return o
  }
  const s = v.S * adoucir(t / v.duree)
  const cote: 0 | 1 = s < v.sPic ? 0 : 1
  const lnW = lnLargeur(v, s, cote)
  const log2ZA = v.log2VueW - lnW / Math.LN2
  const k = profondeurPour(v, log2ZA, cote)
  // Le nœud de profondeur k sous A sur la chaîne du bout : indice `prof − k`.
  const i = (cote === 0 ? v.prof0 : v.prof1) - k
  // Le décalage le long du panoramique, en unités de A, depuis le bout.
  let d: number
  if (v.degenere) d = cote === 0 ? (v.u1 * s) / v.S : v.u1 * (1 - s / v.S)
  else if (cote === 0) {
    d = s > 0 ? Math.exp(v.lnW0 - 2 * Math.log(RHO) + lnSinh(RHO * s) - lnCosh(v.r0 + RHO * s)) : 0
  } else {
    const r = v.S - s
    d = r > 0 ? Math.exp(v.lnW1 - 2 * Math.log(RHO) + lnSinh(RHO * r) - lnCosh(v.r0 + RHO * s)) : 0
  }
  // Unités de A → unités du nœud k : ×2^(E·k) (puissance de deux, exacte).
  const echelle = 2 ** (E * k)
  const sens = cote === 0 ? 1 : -1
  o.nd = cote === 0 ? v.chaine0[i]! : v.chaine1[i]!
  o.x = (cote === 0 ? v.b0x[i]! : v.b1x[i]!) + sens * d * v.dirX * echelle
  o.y = (cote === 0 ? v.b0y[i]! : v.b1y[i]!) + sens * d * v.dirY * echelle
  o.zoom = 2 ** (log2ZA - E * k)
  return o
}
