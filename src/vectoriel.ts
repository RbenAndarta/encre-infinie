import type { BlendKind } from './layers'
import { fenetreFournie, inclinaisonTangente, laisseQuad, type CoupesTrait } from './tessellate'

/**
 * VAGUE 7 — CE QUE LES DEUX FORMATS VECTORIELS PARTAGENT (SVG en 7.6, PDF en
 * 7.7). Créé en 7.7, par extraction de `svg.ts` : les deux formats décrivent la
 * MÊME géométrie avec deux syntaxes, et un second producteur de contours aurait
 * divergé au premier correctif appliqué à un seul (leçon n°66 — c'est le motif
 * exact des deux constructeurs d'options de tessellation).
 *
 * ─────────────── LE CONTOUR : UNE UNION OFFERTE AU RASTERIZER ───────────────
 *
 * Le ruban que dessine le moteur est l'UNION d'un disque par sub-point et d'un
 * quadrilatère par sub-segment (leçon n°4). La calculer géométriquement
 * demanderait Clipper2, que le projet n'a pas (mur n°3). On ne la calcule pas :
 * chaque primitive devient un SOUS-CHEMIN d'un chemin unique, rempli selon la
 * règle NON NULLE — les recouvrements comptent +2, +3… donc remplissent, et le
 * résultat visible est exactement l'union.
 *
 * Les deux formats l'offrent : `fill-rule="nonzero"` est explicite en SVG, et
 * c'est le comportement par DÉFAUT de l'opérateur `f` en PDF.
 *
 * ⚠️ LE SENS DE PARCOURS EST UNE CONDITION DE CORRECTION, pas un détail de
 * style : un disque parcouru à l'envers d'un quad CREUSERAIT un trou à leur
 * intersection (+1 −1 = 0). C'est pour ça que l'orientation vit ICI, une seule
 * fois, et qu'elle est décidée par une aire signée MESURÉE plutôt que par un
 * raisonnement sur la convention de chaque format.
 */

/**
 * Un trait prêt à écrire, dans l'un ou l'autre format. La ligne centrale est en
 * px de DESSIN (repère local du trait) et le placement passe par la matrice :
 * c'est ce qui garde les coordonnées petites, quelle que soit la position du
 * trait dans un monde qui va jusqu'à 10¹².
 */
export interface TraitVectoriel {
  x: Float64Array
  y: Float64Array
  r: Float64Array
  /** `translate(tx, ty) rotate(deg) scale(k)`, dans un repère à Y VERS LE BAS. */
  tx: number
  ty: number
  deg: number
  k: number
  couleur: string
  alpha: number
  /**
   * Quads TANGENTS aux disques (A38b) : vrai pour un trait de la version 2
   * (`BrushOptions.echantillonnage`), comme à l'écran. Absent : les quads
   * perpendiculaires d'avant, au bit. Les disques du fichier sont de vrais
   * cercles — ni facettes ni raccords à reproduire ici, la tangente suffit.
   */
  tangentes?: boolean
  /**
   * LES BOUTS tels que l'écran les dessine, rendus par `centerlineFor` — en px
   * de DESSIN, le repère de `x`/`y` : les PLANS DE COUPE d'un morceau OPAQUE
   * découpé (B58) et le CAP CARRÉ d'un embout plat. Absent : bouts ronds, comme
   * à l'écran (trait entier à embout rond, encre translucide coupée).
   */
  coupe?: CoupesTrait
}

export interface CalqueVectoriel {
  nom: string
  opacite: number
  blend: BlendKind
  traits: TraitVectoriel[]
}

/**
 * LE DEVIS, et lui seul. Tout y est BON MARCHÉ : des compteurs et des drapeaux
 * de calque, rien qui demande de tessélliser. C'est ce qui permet de le
 * recalculer à chaque changement de réglage sans figer l'interface — mesuré à
 * 2,2 ms sur 100 000 traits, contre 300 ms quand il passait par la géométrie.
 */
export interface InventaireVectoriel {
  traits: number
  /** Points de la MAIN (pas de contour) — c'est l'unité du devis. */
  pointsBruts: number
  /** Les mêmes, PONDÉRÉS par le poids de leurs décimales (`poidsDecimales`) :
   * c'est sur eux que le devis compte les octets. */
  pointsPonderes: number
  gommes: number
  alphaLock: number
  ecretes: string[]
  /** Traits DOUX (moteur de brosses, D1) : leur couverture en dégradé n'a pas
   * d'équivalent en chemin — ils sortent en contour NET, et c'est dit. */
  doux: number
  /** APLATS (pot de peinture) : visibles à l'écran et en PNG depuis T3, pas
   * encore écrits dans le fichier vectoriel (T8) — ils y MANQUENT, et c'est dit. */
  aplats: number
  /** IMAGES (calque-image T2) : pas encore rendues (T3) ni exportées (T7) — elles
   * MANQUENT au fichier, et c'est dit, jamais perdu en silence. */
  images: number
  /** Calques dont le mode de fusion n'a pas d'équivalent dans le format. */
  blendsPerdus: Array<{ nom: string; blend: BlendKind }>
  /** Calques à opacité < 1 : leur opacité de GROUPE est aplatie trait par
   * trait, ce qui densifie les recouvrements internes (cf. `planifier`). */
  opacitesGroupe: string[]
}

export interface PlanVectoriel {
  traits: number
  points: number
  octets: number
  refus: string | null
  avertissements: string[]
  lecture: string
  lecturesUi: string[]
}

// ------------------------------------------------------------------ lisibilité

export function nb(n: number): string {
  return Math.round(n).toLocaleString('fr-FR')
}

export function mo(octets: number): string {
  return octets >= 1048576
    ? `${(octets / 1048576).toFixed(1).replace('.', ',')} Mo`
    : `${Math.round(octets / 1024)} Ko`
}

/**
 * CONTRE-PREUVES de `banc:export-zoom` (leçon n°75). Hors production : seul
 * `__encre` l'écrit.
 *  - `formule-inverse` : les décimales d'avant (`⌈log₁₀(10 / k)⌉`, bornées à 4) ;
 *  - `zeros-entiers` : le retrait de zéros d'avant, sans test du point.
 */
let sabotageDecimales: 'aucun' | 'formule-inverse' | 'zeros-entiers' = 'aucun'
export function saboterDecimales(m: 'aucun' | 'formule-inverse' | 'zeros-entiers'): void {
  sabotageDecimales = m
}

/** Nombre au plus court, jamais en notation exponentielle : `1e-7` est un
 * nombre valide en SVG mais **pas** en PDF, dont l'analyseur syntaxique ne
 * connaît que les réels décimaux. Une seule fonction pour les deux, donc la
 * plus stricte des deux règles. */
export function num(v: number, dec: number): string {
  if (!Number.isFinite(v)) return '0'
  // Au-delà de 1e21, `toFixed` rend une EXPONENTIELLE (« 1e+21 »), que le PDF
  // refuse. Un f64 n'y a plus de partie fractionnaire : l'entier exact s'écrit
  // par BigInt.
  if (Math.abs(v) >= 1e21) return BigInt(v).toString()
  const s = v.toFixed(dec)
  // `-0` et les zéros de queue : trois octets par coordonnée sur un fichier qui
  // en compte des millions — mais SEULEMENT derrière un point. Sans point
  // (`dec = 0`), ces zéros sont ceux de l'ENTIER : le retrait d'avant écrivait
  // 160 « 16 », 800 « 8 », et le devis PDF lisait « Page 128 × 8 pt ».
  const court = s.includes('.') || sabotageDecimales === 'zeros-entiers' ? s.replace(/\.?0+$/, '') : s
  return court.replace(/^-0$/, '0') || '0'
}

/**
 * Décimales du chemin d'un trait. Les coordonnées sont en px de DESSIN et la
 * matrice les multiplie par `k` : un pas de dessin de 0,1 / k vaut un dixième
 * d'unité de sortie, il faut donc `⌈log₁₀(10·k)⌉` décimales — PLUS quand le
 * dessin est agrandi. Deux unités de part et d'autre d'un même arrondi, c'est la
 * leçon n°50 : on convertit avant d'arrondir.
 *
 * ⚠️ LA FORMULE D'AVANT ÉTAIT RENVERSÉE (`⌈log₁₀(10 / k)⌉`) : elle retirait des
 * décimales quand on zoomait. Dès k = 10 — exporter « Vue actuelle » zoomée ×10
 * sur de l'encre dessinée à ×1 — il n'en restait aucune : un rayon de 8,16 px
 * s'écrivait 8, soit jusqu'à 0,5 · k unités d'erreur. Bornée à 12 : au-delà, la
 * mantisse d'un f64 ne porte plus rien de vrai.
 */
export function decimalesPour(k: number): number {
  if (!(k > 0) || !Number.isFinite(k)) return 2
  if (sabotageDecimales === 'formule-inverse') return Math.max(0, Math.min(4, Math.ceil(Math.log10(1 / (0.1 * k)))))
  const d = Math.ceil(Math.log10(10 * k))
  return Math.max(0, Math.min(DECIMALES_MAX, d))
}

const DECIMALES_MAX = 12

/**
 * LE POIDS D'UN POINT SELON SES DÉCIMALES, en octets de fichier par point de la
 * main — MESURÉ (corpus de 60 traits, 2 400 points, quads tangents, sur la
 * branche `export-decimales`), indices = nombre de décimales, de 0 à 12. Le
 * devis lit le RAPPORT au poids à une décimale, celle à laquelle ses
 * coefficients (`OCTETS_PAR_POINT`) ont été mesurés au semis : un export « Vue
 * actuelle » zoomé ×10 en porte deux, et pèse deux fois plus.
 */
const POIDS_DECIMALES: Readonly<Record<'svg' | 'pdf', readonly number[]>> = {
  svg: [82.7, 116.4, 137.0, 156.3, 175.3, 194.4, 213.5, 232.6, 251.6, 270.7, 289.8, 308.9, 327.8],
  pdf: [48.5, 78.4, 95.5, 111.7, 128.2, 141.7, 154.7, 168.1, 180.6, 191.6, 203.5, 216.2, 228.1],
}

/** Le facteur de poids d'un trait à l'échelle `k`, relatif à une décimale. */
export function poidsDecimales(format: 'svg' | 'pdf', k: number): number {
  const t = POIDS_DECIMALES[format]
  return t[decimalesPour(k)]! / t[1]!
}

// -------------------------------------------------- le producteur de contours

/** Ce que le format sait écrire. Le producteur ne connaît que ça — il ne sait
 * ni ce qu'est un `<path>` ni ce qu'est un opérateur `f`. */
export interface SortieContour {
  disque(cx: number, cy: number, r: number): void
  quad(
    ax: number, ay: number, bx: number, by: number,
    cx: number, cy: number, dx: number, dy: number,
  ): void
  /**
   * Un POLYGONE convexe de `n` sommets, déjà dans le sens de référence : un
   * disque ou un quad TRANCHÉ par un plan de coupe (B58). Optionnel : une
   * sortie qui ne le connaît pas (le masque du pot de peinture) reçoit les
   * bouts RONDS d'avant — `coupe` y est ignoré.
   */
  polygone?(xs: Float64Array, ys: Float64Array, n: number): void
}

/**
 * TOLÉRANCE du disque tranché, en unités de SORTIE (point PDF, px SVG) : l'écart
 * maximal entre le cercle et son polygone inscrit. 0,01 — un centième de pixel,
 * sous tout seuil visible, à toute échelle de page (`k` la convertit).
 */
const TOLERANCE_COUPE = 0.01

/**
 * CONTRE-PREUVES de `banc:pdf-union` (B58, leçon n°75 : une garde se prouve en
 * ayant vu la sonde dire « défaut »). Hors production : seul `__encre` l'écrit.
 *  - `sans-plan` : `coupe` ignorée — les bouts RONDS d'avant B58 (bouts coupés)
 *    et d'avant les finitions d'export (caps carrés) ;
 *  - `plan-infini` : la FENÊTRE d'arc ignorée — l'option (B) écartée, un plan
 *    infini qui rase le morceau là où il repasse derrière lui.
 */
let sabotageCoupe: 'aucun' | 'sans-plan' | 'plan-infini' = 'aucun'
export function saboterCoupeExport(m: 'aucun' | 'sans-plan' | 'plan-infini'): void {
  sabotageCoupe = m
}

/** Tampons du tranchage (ping-pong) : jamais réalloués sous leur taille. */
let tcAx = new Float64Array(64)
let tcAy = new Float64Array(64)
let tcBx = new Float64Array(64)
let tcBy = new Float64Array(64)
function tamponsCoupe(n: number): void {
  if (tcAx.length >= n) return
  tcAx = new Float64Array(n)
  tcAy = new Float64Array(n)
  tcBx = new Float64Array(n)
  tcBy = new Float64Array(n)
}

/**
 * Polygone convexe ∩ demi-plan `dot(v − p, n) ≥ 0` — la règle de `clipDemiPlan`
 * de la tessellation (≥ 0 gardé, intersection par interpolation linéaire). Lit
 * `tcA`, écrit `tcB`, puis recopie dans `tcA` ; rend le nombre de sommets. Un
 * convexe coupé par une droite reste convexe et garde son SENS de parcours.
 */
function trancher(cnt: number, px: number, py: number, nx: number, ny: number): number {
  let out = 0
  for (let k = 0; k < cnt; k++) {
    const j = k + 1 === cnt ? 0 : k + 1
    const ax = tcAx[k]!
    const ay = tcAy[k]!
    const bx = tcAx[j]!
    const by = tcAy[j]!
    const da = (ax - px) * nx + (ay - py) * ny
    const db = (bx - px) * nx + (by - py) * ny
    if (da >= 0) {
      tcBx[out] = ax
      tcBy[out] = ay
      out++
    }
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db)
      tcBx[out] = ax + (bx - ax) * t
      tcBy[out] = ay + (by - ay) * t
      out++
    }
  }
  for (let k = 0; k < out; k++) {
    tcAx[k] = tcBx[k]!
    tcAy[k] = tcBy[k]!
  }
  return out
}

/** Émet `tcA` (n sommets) en polygone, ramené au sens de référence s'il le
 * fallait — l'aire signée est MESURÉE, comme pour les quads. */
function emettrePolygone(sortie: (xs: Float64Array, ys: Float64Array, n: number) => void, cnt: number): boolean {
  if (cnt < 3) return false
  let aire = 0
  for (let k = 0; k < cnt; k++) {
    const j = k + 1 === cnt ? 0 : k + 1
    aire += tcAx[k]! * tcAy[j]! - tcAx[j]! * tcAy[k]!
  }
  if (!(Math.abs(aire) > 0)) return false
  if (aire < 0) {
    for (let a = 0, b = cnt - 1; a < b; a++, b--) {
      const x = tcAx[a]!
      const y = tcAy[a]!
      tcAx[a] = tcAx[b]!
      tcAy[a] = tcAy[b]!
      tcAx[b] = x
      tcAy[b] = y
    }
  }
  sortie(tcAx, tcAy, cnt)
  return true
}

/**
 * LE PRODUCTEUR — un disque par sub-point, un quad par sub-segment, tous dans
 * le MÊME sens de parcours. C'est le seul endroit du programme qui décide de la
 * forme d'un trait exporté, pour SVG comme pour PDF.
 *
 * Le sens de référence est celui des disques, que chaque format émet dans le
 * sens des angles CROISSANTS de son propre repère ; les quads s'y alignent par
 * leur aire signée, calculée ici. Rend le nombre de primitives émises.
 *
 * ⚠️ Le sens du DISQUE, lui, n'est pas mesuré ici : il est écrit par chaque
 * format. Le PDF l'a eu faux de sa naissance (7.7) au 14/10 — des lentilles
 * dans tous les lecteurs, invisibles aux bancs d'octets. C'est
 * `banc:pdf-union` qui le prouve, aux pixels de lecteurs réels.
 */
export function emettreContour(t: TraitVectoriel, sortie: SortieContour): number {
  const n = t.x.length
  let emises = 0
  /**
   * LE TRANCHAGE NET (B58) : les mêmes décisions que la passe 3 de
   * `tessellateStroke`, prises par les mêmes pièces (`fenetreFournie`,
   * `laisseQuad`, et le plan de `centerlineFor`) — un disque ou un quad qui
   * passe derrière un plan, DANS la fenêtre d'arc de son bout, en est tranché.
   * Hors coupe, rien ne change : mêmes primitives, même ordre, mêmes octets.
   */
  const coupe = t.coupe !== undefined && sortie.polygone !== undefined && sabotageCoupe !== 'sans-plan' ? t.coupe : undefined
  const infini = sabotageCoupe === 'plan-infini'
  const poly = sortie.polygone
  const S = coupe?.debut ?? null
  const E = coupe?.fin ?? null
  let arcTotal = 0
  if (coupe !== undefined) {
    for (let i = 1; i < n; i++) arcTotal += Math.hypot(t.x[i]! - t.x[i - 1]!, t.y[i]! - t.y[i - 1]!)
  }
  const rDeb = n > 0 ? t.r[0]! : 0
  const rFin = n > 0 ? t.r[n - 1]! : 0
  let arc = 0
  for (let i = 0; i < n; i++) {
    if (coupe !== undefined && i > 0) arc += Math.hypot(t.x[i]! - t.x[i - 1]!, t.y[i]! - t.y[i - 1]!)
    const r = t.r[i]!
    if (!(r > 0)) continue
    if (coupe !== undefined && poly !== undefined) {
      if ((i === 0 && coupe.sauteDebut) || (i === n - 1 && coupe.sauteFin)) continue
      const x = t.x[i]!
      const y = t.y[i]!
      const clampS = S !== null && (infini || arc < (S.fourni ? fenetreFournie(r, arcTotal, rFin) : r))
      const clampE = E !== null && (infini || arcTotal - arc < (E.fourni ? fenetreFournie(r, arcTotal, rDeb) : r))
      const hS = clampS ? (x - S.px) * S.nx + (y - S.py) * S.ny : r
      const hE = clampE ? (x - E.px) * E.nx + (y - E.py) * E.ny : r
      if (hS < r || hE < r) {
        // Le disque devient un polygone INSCRIT (angles croissants : le sens de
        // référence), assez fin pour que la corde reste à `TOLERANCE_COUPE` du
        // cercle en unités de sortie, puis tranché par son ou ses plans.
        const tol = TOLERANCE_COUPE / (t.k > 0 ? t.k : 1)
        const c = 1 - tol / r
        const N = Math.min(1024, Math.max(16, c > -1 ? Math.ceil(Math.PI / Math.acos(c)) : 16))
        tamponsCoupe(N * 2 + 8)
        for (let k = 0; k < N; k++) {
          const a = (2 * Math.PI * k) / N
          tcAx[k] = x + Math.cos(a) * r
          tcAy[k] = y + Math.sin(a) * r
        }
        let cnt = N
        if (hS < r) cnt = trancher(cnt, S!.px, S!.py, S!.nx, S!.ny)
        if (hE < r && cnt >= 3) cnt = trancher(cnt, E!.px, E!.py, E!.nx, E!.ny)
        if (emettrePolygone(poly, cnt)) emises++
        continue
      }
    }
    sortie.disque(t.x[i]!, t.y[i]!, r)
    emises++
  }
  arc = 0
  for (let i = 0; i + 1 < n; i++) {
    let x0 = t.x[i]!
    let y0 = t.y[i]!
    let x1 = t.x[i + 1]!
    let y1 = t.y[i + 1]!
    const r0 = t.r[i]!
    const r1 = t.r[i + 1]!
    // L'arc au sub-point `i`, AVANT le `continue` : la fenêtre d'un quad se lit
    // à son point de départ, comme à l'écran — et sur les positions de la
    // SPLINE, jamais sur le quad que le cap carré prolonge.
    const arcI = arc
    if (coupe !== undefined) {
      const L0 = Math.hypot(x1 - x0, y1 - y0)
      arc += L0
      // CAP CARRÉ d'un embout plat : le premier / dernier quad déborde d'un
      // rayon le long de son segment (le disque de bout, lui, saute) — la règle
      // et le seuil de `tessellateStroke`, aux VRAIES extrémités seulement.
      if (L0 > 0.0005) {
        const ux = (x1 - x0) / L0
        const uy = (y1 - y0) / L0
        if (i === 0 && coupe.platDebut) {
          x0 -= ux * r0
          y0 -= uy * r0
        }
        if (i === n - 2 && coupe.platFin) {
          x1 += ux * r1
          y1 += uy * r1
        }
      }
    }
    const dx = x1 - x0
    const dy = y1 - y0
    const L = Math.hypot(dx, dy)
    if (L < 1e-9) continue // sub-points confondus : le disque suffit
    const nx = -dy / L
    const ny = dx / L
    // Quad TANGENT (version 2) : la même inclinaison que la tessellation
    // (`inclinaisonTangente`), sinon le quad perpendiculaire d'avant. Contre un
    // disque de bout qui SAUTE (embout plat, bout tranché à plan deviné), perpendiculaire :
    // le quad tangent commencerait à la corde de contact et laisserait vide la
    // bande jusqu'au point de coupure (même règle que `tessellateStroke`).
    const contreSaut = coupe !== undefined && ((i === 0 && coupe.sauteDebut) || (i === n - 2 && coupe.sauteFin))
    const sa = t.tangentes === true && !contreSaut ? inclinaisonTangente(r0, r1, L) : 0
    const tg = sa !== 0 && sa === sa
    const ca = tg ? Math.sqrt(1 - sa * sa) : 1
    const lx = tg ? nx * ca + (dx / L) * sa : nx
    const ly = tg ? ny * ca + (dy / L) * sa : ny
    const rx = tg ? -nx * ca + (dx / L) * sa : -nx
    const ry = tg ? -ny * ca + (dy / L) * sa : -ny
    const ax = tg ? x0 + lx * r0 : x0 + nx * r0
    const ay = tg ? y0 + ly * r0 : y0 + ny * r0
    const bx = tg ? x1 + lx * r1 : x1 + nx * r1
    const by = tg ? y1 + ly * r1 : y1 + ny * r1
    const cx = tg ? x1 + rx * r1 : x1 - nx * r1
    const cy = tg ? y1 + ry * r1 : y1 - ny * r1
    const ex = tg ? x0 + rx * r0 : x0 - nx * r0
    const ey = tg ? y0 + ry * r0 : y0 - ny * r0
    // Aire signée (lacet) : positive = même sens que le disque, dans un repère
    // à Y VERS LE BAS. Mesurée, jamais supposée — c'est elle qui empêche le
    // trou de la règle non nulle.
    const aire =
      ax * by - bx * ay + (bx * cy - cx * by) + (cx * ey - ex * cy) + (ex * ay - ax * ey)
    if (coupe !== undefined && poly !== undefined) {
      // « Un coin passe-t-il derrière ce plan ? », dans la LAISSE du quad.
      const derriere = (p: PlanCoupeV | null): boolean =>
        p !== null &&
        ((ax - p.px) * p.nx + (ay - p.py) * p.ny < 0 ||
          (bx - p.px) * p.nx + (by - p.py) * p.ny < 0 ||
          (cx - p.px) * p.nx + (cy - p.py) * p.ny < 0 ||
          (ex - p.px) * p.nx + (ey - p.py) * p.ny < 0)
      const coupeS = S !== null && (infini || arcI < laisseQuad(r0)) && derriere(S)
      const coupeE = E !== null && (infini || arcTotal - arcI < laisseQuad(r0)) && derriere(E)
      if (coupeS || coupeE) {
        tamponsCoupe(16)
        const sens = aire >= 0
        tcAx[0] = ax
        tcAy[0] = ay
        tcAx[1] = sens ? bx : ex
        tcAy[1] = sens ? by : ey
        tcAx[2] = cx
        tcAy[2] = cy
        tcAx[3] = sens ? ex : bx
        tcAy[3] = sens ? ey : by
        let cnt = 4
        if (coupeS) cnt = trancher(cnt, S.px, S.py, S.nx, S.ny)
        if (coupeE && cnt >= 3) cnt = trancher(cnt, E.px, E.py, E.nx, E.ny)
        if (emettrePolygone(poly, cnt)) emises++
        continue
      }
    }
    if (aire >= 0) sortie.quad(ax, ay, bx, by, cx, cy, ex, ey)
    else sortie.quad(ax, ay, ex, ey, cx, cy, bx, by)
    emises++
  }
  return emises
}

/** Le plan tel que `emettreContour` le lit (cf. `PlanCoupe`, tessellate.ts). */
type PlanCoupeV = NonNullable<CoupesTrait['debut']>

// -------------------------------------------------------------------- le devis

/**
 * Ce que l'export produirait, SANS rien construire : les avertissements et le
 * refus se lisent AVANT le clic (règle UX de Reda), et l'estimation dit ses
 * hypothèses (leçon n°78).
 *
 * Le texte des avertissements NOMME le format, parce que les deux ne perdent
 * pas exactement les mêmes choses — mais la LISTE de ce qui est perdu, elle,
 * est commune : c'est le même document et les mêmes murs.
 */
export function planifierVectoriel(
  inv: InventaireVectoriel,
  fmt: { nom: string; octetsParPoint: number; budget: number; hypothese: string; sortie: string },
): PlanVectoriel {
  const traits = inv.traits
  const points = inv.pointsBruts
  const octets = inv.pointsPonderes * fmt.octetsParPoint
  const av: string[] = []
  const pertes: string[] = []
  const avertir = (detail: string, court: string): void => { av.push(detail); pertes.push(`⚠ ${court}`) }
  if (inv.gommes > 0) {
    avertir(
      inv.gommes > 1
        ? `${nb(inv.gommes)} coups de gomme ne peuvent pas être représentés : le ${fmt.nom} n'a pas de test de profondeur, l'encre sortira NON GOMMÉE.`
        : `Un coup de gomme ne peut pas être représenté : le ${fmt.nom} n'a pas de test de profondeur, l'encre sortira NON GOMMÉE.`,
      `Encre NON GOMMÉE · ${nb(inv.gommes)} gomme(s)`,
    )
  }
  if (inv.blendsPerdus.length > 0) {
    const noms = inv.blendsPerdus.map((b) => `« ${b.nom} » (${b.blend})`).join(', ')
    avertir(`Modes de fusion sans équivalent ${fmt.nom}, ramenés à Normal : ${noms}.`, `Fusion ramenée à Normal · ${inv.blendsPerdus.length} calque(s)`)
  }
  if (inv.alphaLock > 0) {
    avertir(
      `${nb(inv.alphaLock)} trait${inv.alphaLock > 1 ? 's ont' : ' a'} été tracé${inv.alphaLock > 1 ? 's' : ''} sous verrou alpha : en ${fmt.nom} l'encre s'étalera partout où sa géométrie va.`,
      `Verrou alpha ignoré · ${nb(inv.alphaLock)} trait(s)`,
    )
  }
  if (inv.ecretes.length > 0) {
    avertir(`Écrêtage non représenté (calques ${inv.ecretes.join(', ')}) : ils sortiront entiers.`, `Écrêtage ignoré · ${inv.ecretes.length} calque(s)`)
  }
  // Plus d'avertissement « bouts ARRONDIS » (B58) : un bout coupé sort comme à
  // l'écran — TRANCHÉ sur l'encre opaque (`emettreContour`), ROND sur la
  // translucide, qui l'est aussi à l'écran. Il n'y a plus rien de perdu à dire.
  if (inv.doux > 0) {
    avertir(
      `${nb(inv.doux)} trait${inv.doux > 1 ? 's' : ''} DOUX (aérographe) ${inv.doux > 1 ? 'sortiront' : 'sortira'} en contour NET, sans leur bord doux ni leur opacité variable : leur dégradé de couverture n'a pas encore d'équivalent ${fmt.nom} (image ou masque doux : à venir). L'export PNG, lui, le rend tel qu'à l'écran.`,
      `Doux : contour NET · ${nb(inv.doux)} trait(s)`,
    )
  }
  if (inv.aplats > 0) {
    avertir(
      `${nb(inv.aplats)} aplat${inv.aplats > 1 ? 's' : ''} (pot de peinture) ${inv.aplats > 1 ? 'manqueront' : 'manquera'} au ${fmt.nom} : leur export vectoriel n'existe pas encore. L'export PNG, lui, les rend tels qu'à l'écran.`,
      `Aplats absents · ${nb(inv.aplats)}`,
    )
  }
  if (inv.images > 0) {
    avertir(
      `${nb(inv.images)} image${inv.images > 1 ? 's' : ''} ${inv.images > 1 ? 'manqueront' : 'manquera'} au ${fmt.nom} : leur export n'existe pas encore.`,
      `Images absentes · ${nb(inv.images)}`,
    )
  }
  if (inv.opacitesGroupe.length > 0) {
    avertir(
      `Opacité de calque appliquée TRAIT PAR TRAIT (${inv.opacitesGroupe.join(', ')}) : là où deux traits d'un même calque se recouvrent, le fichier sera plus dense que l'écran.`,
      `Recouvrements plus denses · ${inv.opacitesGroupe.length} calque(s)`,
    )
  }
  const refus =
    traits === 0
      ? inv.aplats > 0
        ? `Rien à exporter en ${fmt.nom} — le document ne porte que des aplats, et leur export vectoriel n'existe pas encore (l'export PNG les rend)`
        : 'Rien à exporter — aucune encre visible dans le document'
      : octets > fmt.budget
        ? `Ce ${fmt.nom} ferait environ ${mo(octets)} (${nb(traits)} traits, ${nb(points)} points de tracé) — au-delà du budget de ${mo(fmt.budget)}. ${fmt.sortie}`
        : null
  const lecture = refus ?? `≈ ${mo(octets)} — ${nb(traits)} traits, ${nb(points)} points de tracé. ${fmt.hypothese}`
  const lecturesUi = [`≈ ${mo(octets)} estimés`, `${nb(traits)} traits · ${nb(points)} points`]
  if (refus !== null) {
    lecturesUi.push(traits === 0 ? `⚠ Aucune encre exportable en ${fmt.nom}` : `⚠ Budget dépassé · maximum ${mo(fmt.budget)}`)
    lecturesUi.push('⚠ Choisir PNG ou Vue actuelle')
  }
  lecturesUi.push(...pertes)
  return { traits, points, octets, refus, avertissements: av, lecture, lecturesUi }
}
