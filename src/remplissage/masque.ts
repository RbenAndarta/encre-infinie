import { centerlineFor, type BrushOptions } from '../tessellate'
import { emettreContour, type SortieContour, type TraitVectoriel } from '../vectoriel'

/**
 * LE MASQUE DE BARRIÈRE (spec § 2.5, étape 1) — la géométrie VECTORIELLE de la
 * source rastérisée en logiciel, sans jamais lire un pixel de l'écran.
 *
 * ═══ UNE FORME D'ENCRE, PAS DEUX (leçon n°66) ═══
 *
 * Rien ici ne décide de la forme d'un trait. La ligne centrale et le rayon par
 * sub-point viennent de `centerlineFor` — les DEUX MÊMES passes que la
 * tessellation GPU exécute avant ses triangles —, et le découpage de cette
 * ligne en primitives vient de `emettreContour`, le producteur que l'export SVG
 * et le PDF partagent déjà (« le seul endroit du programme qui décide de la
 * forme d'un trait exporté »). Ce module n'est qu'une TROISIÈME SYNTAXE de ce
 * producteur, après `<path>` et l'opérateur `f` : il remplit des rangées de
 * pixels là où les deux autres écrivent des chemins.
 *
 * Ses écarts à l'écran sont donc ceux, déjà NOMMÉS, de l'export vectoriel : les
 * bouts tranchés (`netCut`) et l'embout plat ressortent ronds, le grain n'est
 * pas une géométrie (spec R3, mesurés au banc `banc:remplissage-noyau`).
 *
 * ═══ UNITÉS ═══ Les points d'un trait sont en px de DESSIN, dans le repère
 * LOCAL du trait ; `versVue` les porte en px de VUE (px CSS de l'écran au moment
 * du geste) ; `echelle` et l'origine du cadre les portent en px de MASQUE, la
 * seule unité où l'on rastérise. Les trois conversions sont composées ICI, une
 * fois par objet, en f64 — jamais par pixel (leçon n°50).
 */

/** Ce qu'un objet fait au masque, dans l'ordre du peintre. */
export const GENRE_ENCRE = 0
/** Gomme pixel : remet à zéro ce qu'elle couvre (elle n'efface que plus ancien
 * qu'elle — c'est exactement l'ordre de rastérisation). */
export const GENRE_GOMME = 1
/** Encre tracée sous ALPHA LOCK : elle ne se dépose que là où le calque a DÉJÀ de
 * l'encre (n'importe laquelle, même sous le seuil). Elle agit donc sur la barrière
 * seulement sur son emprise ∩ l'encre présente — une esquisse claire repassée en
 * noir sous verrou devient une barrière là où l'œil voit le noir, et nulle part
 * ailleurs (cf. `Rasteriseur.conditionnel` et le plan `presente`). */
export const GENRE_VERROU_ALPHA = 2

/**
 * LA VALEUR QU'UN APLAT EXISTANT ÉCRIT DANS LE MASQUE quand il fait barrière (T4),
 * à côté de 1 (encre) et 0 (libre). Barrière pour le flood et la fermeture des
 * trous, comme l'encre — mais pas pour la MÉDIANE : un aplat est une RÉGION
 * déjà remplie, pas un trait à partager. L'encre qui le sépare de la zone se
 * partage donc à mi-largeur entre la zone et lui (`decalagesMasque` le compte
 * parmi les sources) ; compté comme de l'encre, il aurait laissé la frontière du
 * nouvel aplat entrer jusqu'à 32 px dans l'ancien.
 */
export const BARRIERE_APLAT = 2

/** Un empan de rangée `[a, b)`. Une boucle pour les courts (le cas de presque
 * toutes les primitives d'un trait : quelques pixels), `fill` au-delà — l'appel
 * natif coûte plus que la boucle sous une vingtaine de pixels. */
function remplirEmpan(m: Uint8Array, v: number, a: number, b: number): void {
  if (b - a < 24) {
    for (let i = a; i < b; i++) m[i] = v
  } else {
    m.fill(v, a, b)
  }
}

/**
 * Remplit les rangées de pixels du masque dont le CENTRE tombe dans un disque ou
 * un quadrilatère convexe. Une seule instance par carte : les primitives d'un
 * trait passent par ses deux méthodes, qui lisent l'objet courant dans des
 * champs mutables (aucune fermeture allouée par objet ni par primitive).
 *
 * ⚠️ TOUS LES DISQUES SONT RASTÉRISÉS, et c'est mesuré, pas prudent : sauter les
 * disques « couverts » par les deux quads voisins a été essayé (critère : coin du
 * virage + renflement du rayon < 0,1 px, puis < 0,01 px). Le trou qu'un disque
 * bouche entre deux quads n'est pas un liseré au BORD de l'encre mais un SECTEUR
 * d'angle α (le virage) qui part de la ligne centrale : une fissure de largeur
 * `R·α` au bord, qui laisse des pixels LIBRES au cœur de l'encre. Chacun attire
 * la médiane vers lui — mesuré : rapport de frontière 0,43 → 0,27 sur le cercle
 * au Stylo, 7 cas rouges, et le résultat identique aux deux seuils (les
 * sub-points de la spline tournent tous de moins que les deux).
 */
export class Rasteriseur implements SortieContour {
  readonly m: Uint8Array
  readonly w: number
  readonly h: number
  /** Valeur écrite dans la BARRIÈRE par l'objet courant : 1 = barrière, 0 = libre,
   * −1 = n'y touche pas (il n'écrit alors que la présence). */
  valeur = 1
  /**
   * LE SECOND PLAN, « encre présente » : 1 là où le calque porte de l'encre (toute
   * encre, sous le seuil comprise), remis à 0 par la gomme. Il n'existe QUE si le
   * lot contient de l'encre sous Alpha Lock — `null` sinon, et chaque empan prend
   * alors le chemin d'un seul plan, au test de `null` près.
   */
  presente: Uint8Array | null = null
  /** Valeur écrite dans la présence par l'objet courant : 1 encre, 0 gomme, −1 rien. */
  valeurPresence = -1
  /** L'objet courant est sous ALPHA LOCK : il n'écrit la barrière que là où la
   * présence vaut 1 (son emprise ∩ l'encre existante). */
  conditionnel = false
  /**
   * LA SONDE (T4, la règle d'ordre de la spec § 3.2) : non nulle, l'objet courant
   * n'ÉCRIT rien — chaque empan LIT les étiquettes d'une carte et lève deux
   * drapeaux : il couvre un pixel LIBRE de la zone (`sondeZone`), ou un pixel
   * d'ENCRE qui lui revient (`sondeEncre`, la moitié de bordure que l'aplat
   * recouvrira). Même affine, même ligne décimée, mêmes empans que ceux qui ont
   * écrit le masque : « cet objet touche la zone » se lit au pixel près sur la
   * carte elle-même, sans seconde géométrie (leçon n°66).
   */
  sonde: Int32Array | null = null
  sondeZone = 0
  sondeEncre = 0
  toucheLibre = false
  toucheEncre = false
  /** Pixels sondés de la zone, et pixels sondés LIBRES (étiquette ≥ 0) — la
   * mesure « la zone recouvre-t-elle cet aplat » (spec § 1.8). */
  nZone = 0
  nLibre = 0
  // dessin → masque de l'objet courant : X = a·x + c·y + e, Y = b·x + d·y + f
  private a = 1
  private b = 0
  private c = 0
  private d = 1
  private e = 0
  private f = 0
  /** facteur des RAYONS : √|det| — la transformation est une similitude (caméra
   * = rotation + zoom + translation), un disque y reste un disque. */
  private k = 1
  private readonly qx = new Float64Array(4)
  private readonly qy = new Float64Array(4)
  /** Pixels écrits (y compris les recouvrements) — le coût réel, pour le bilan. */
  ecrits = 0

  constructor(m: Uint8Array, w: number, h: number) {
    this.m = m
    this.w = w
    this.h = h
  }

  poserTransformation(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.a = a
    this.b = b
    this.c = c
    this.d = d
    this.e = e
    this.f = f
    this.k = Math.sqrt(Math.abs(a * d - b * c))
  }

  disque(cx: number, cy: number, r: number): void {
    const X = this.a * cx + this.c * cy + this.e
    const Y = this.b * cx + this.d * cy + this.f
    const R = r * this.k
    // rangées dont le centre `y + ½` est à ≤ R du centre
    let y0 = Math.ceil(Y - R - 0.5)
    let y1 = Math.floor(Y + R - 0.5)
    if (y0 < 0) y0 = 0
    if (y1 > this.h - 1) y1 = this.h - 1
    const R2 = R * R
    const m = this.m
    const v = this.valeur
    const w = this.w
    for (let y = y0; y <= y1; y++) {
      const dy = y + 0.5 - Y
      const demi = Math.sqrt(R2 - dy * dy)
      if (!(demi >= 0)) continue
      let x0 = Math.ceil(X - demi - 0.5)
      let x1 = Math.floor(X + demi - 0.5)
      if (x0 < 0) x0 = 0
      if (x1 > w - 1) x1 = w - 1
      if (x1 < x0) continue
      if (this.sonde !== null) this.sonder(y * w + x0, y * w + x1 + 1)
      else if (this.presente === null) remplirEmpan(m, v, y * w + x0, y * w + x1 + 1)
      else this.empanDeuxPlans(y * w + x0, y * w + x1 + 1)
      this.ecrits += x1 - x0 + 1
    }
  }

  /** Un empan SONDÉ (cf. `sonde`) : lu, jamais écrit. */
  private sonder(a: number, b: number): void {
    const e = this.sonde!
    const zone = this.sondeZone
    const encre = this.sondeEncre
    for (let i = a; i < b; i++) {
      const v = e[i]!
      if (v === zone) {
        this.toucheLibre = true
        this.nZone++
      } else if (v === encre) this.toucheEncre = true
      if (v >= 0) this.nLibre++
    }
  }

  /** Un empan quand le plan de présence existe : écriture CONDITIONNELLE de la
   * barrière (Alpha Lock), ou barrière et présence chacune si demandée. */
  private empanDeuxPlans(a: number, b: number): void {
    const p = this.presente!
    const m = this.m
    const v = this.valeur
    if (this.conditionnel) {
      if (v >= 0) for (let i = a; i < b; i++) if (p[i] === 1) m[i] = v
      return
    }
    if (v >= 0) remplirEmpan(m, v, a, b)
    if (this.valeurPresence >= 0) remplirEmpan(p, this.valeurPresence, a, b)
  }

  /**
   * Un quadrilatère CONVEXE : il coupe chaque rangée en un seul intervalle, borné
   * à gauche et à droite par deux CHAÎNES d'arêtes qui descendent du sommet le
   * plus haut au plus bas. On les parcourt en avançant x d'une pente par rangée —
   * aucune division ni test des quatre arêtes par rangée.
   */
  quad(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): void {
    const qx = this.qx
    const qy = this.qy
    const A = this.a
    const B = this.b
    const C = this.c
    const D = this.d
    qx[0] = A * ax + C * ay + this.e
    qy[0] = B * ax + D * ay + this.f
    qx[1] = A * bx + C * by + this.e
    qy[1] = B * bx + D * by + this.f
    qx[2] = A * cx + C * cy + this.e
    qy[2] = B * cx + D * cy + this.f
    qx[3] = A * dx + C * dy + this.e
    qy[3] = B * dx + D * dy + this.f
    let haut = 0
    let bas = 0
    for (let k = 1; k < 4; k++) {
      if (qy[k]! < qy[haut]!) haut = k
      if (qy[k]! > qy[bas]!) bas = k
    }
    let y0 = Math.ceil(qy[haut]! - 0.5)
    let y1 = Math.floor(qy[bas]! - 0.5)
    if (y0 < 0) y0 = 0
    if (y1 > this.h - 1) y1 = this.h - 1
    if (y1 < y0) return
    // deux chaînes : sens +1 et sens −1 autour du polygone, du haut vers le bas ;
    // chacune tient son abscisse à la rangée courante et sa pente (une division
    // par changement d'arête, au plus trois par chaîne)
    let iA = haut
    let jA = (haut + 1) & 3
    let iB = haut
    let jB = (haut + 3) & 3
    let pA = 0
    let xA = 0
    let pB = 0
    let xB = 0
    let neufA = true
    let neufB = true
    const m = this.m
    const v = this.valeur
    const w = this.w
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5
      while (qy[jA]! < yc && jA !== bas) {
        iA = jA
        jA = (jA + 1) & 3
        neufA = true
      }
      while (qy[jB]! < yc && jB !== bas) {
        iB = jB
        jB = (jB + 3) & 3
        neufB = true
      }
      if (neufA) {
        const dyA = qy[jA]! - qy[iA]!
        pA = dyA > 0 ? (qx[jA]! - qx[iA]!) / dyA : 0
        xA = dyA > 0 ? qx[iA]! + (yc - qy[iA]!) * pA : qx[jA]!
        neufA = false
      } else {
        xA += pA
      }
      if (neufB) {
        const dyB = qy[jB]! - qy[iB]!
        pB = dyB > 0 ? (qx[jB]! - qx[iB]!) / dyB : 0
        xB = dyB > 0 ? qx[iB]! + (yc - qy[iB]!) * pB : qx[jB]!
        neufB = false
      } else {
        xB += pB
      }
      const xl = xA < xB ? xA : xB
      const xr = xA < xB ? xB : xA
      let x0 = Math.ceil(xl - 0.5)
      let x1 = Math.floor(xr - 0.5)
      if (x0 < 0) x0 = 0
      if (x1 > w - 1) x1 = w - 1
      if (x1 < x0) continue
      if (this.sonde !== null) this.sonder(y * w + x0, y * w + x1 + 1)
      else if (this.presente === null) remplirEmpan(m, v, y * w + x0, y * w + x1 + 1)
      else this.empanDeuxPlans(y * w + x0, y * w + x1 + 1)
      this.ecrits += x1 - x0 + 1
    }
  }

  // le POLYGONE courant (aplat), en px de masque : arêtes (x haut, y haut, x bas,
  // y bas), leur ordre par y haut, les arêtes actives d'une rangée et leurs x.
  // Tampons de l'instance, agrandis à la demande (une carte = une instance).
  private aretes = new Float64Array(256)
  private ordreAretes = new Int32Array(64)
  private actives = new Int32Array(64)
  private xs = new Float64Array(64)

  /**
   * UN APLAT EXISTANT (T4, spec § 2.5 étape 1 : « chaque aplat existant, de ses
   * anneaux ») — son polygone rempli PAIR-IMPAIR, la règle de son rendu et de son
   * export (`aplat.ts`) : un trou y reste un trou sans orientation à connaître.
   *
   * `p` : les triplets `(x, y, anneau)` du lot, en px de DESSIN — le troisième
   * nombre est le NUMÉRO d'anneau de chaque sommet (un trait y porte sa pression,
   * un aplat qui n'en a pas y porte ses débuts d'anneaux), `[debut, fin)` en
   * triplets. Chaque anneau se referme sur son premier sommet.
   *
   * Même convention de couverture que `disque` et `quad` : un pixel est pris si
   * son CENTRE est dedans (arête comptée sur `y haut ≤ y + ½ < y bas`). Balayage
   * par rangées avec la liste des arêtes actives — le coût suit les rangées et
   * les arêtes de l'aplat, jamais la taille du masque.
   *
   * ⚠️ JAMAIS nommée `polygone` : c'est le membre OPTIONNEL de `SortieContour`
   * (B58, les bouts tranchés) que `emettreContour` appelle s'il existe, avec un
   * autre contrat — le masque doit continuer d'en recevoir les bouts RONDS.
   */
  polygoneAplat(p: Float32Array, debut: number, fin: number): void {
    const A = this.a
    const B = this.b
    const C = this.c
    const D = this.d
    const E = this.e
    const F = this.f
    if (4 * (fin - debut) > this.aretes.length) this.aretes = new Float64Array(4 * (fin - debut))
    const ar = this.aretes
    let n = 0
    let yMin = Infinity
    let yMax = -Infinity
    let i = debut
    while (i < fin) {
      const anneau = p[3 * i + 2]!
      let j = i + 1
      while (j < fin && p[3 * j + 2] === anneau) j++
      for (let k = i; k < j; k++) {
        const l = k + 1 < j ? k + 1 : i
        const ax = p[3 * k]!
        const ay = p[3 * k + 1]!
        const bx = p[3 * l]!
        const by = p[3 * l + 1]!
        const X0 = A * ax + C * ay + E
        const Y0 = B * ax + D * ay + F
        const X1 = A * bx + C * by + E
        const Y1 = B * bx + D * by + F
        // une arête horizontale ne coupe aucune rangée ; une arête non finie
        // (affine dégénérée) ne doit rien remplir
        if (!(Y0 !== Y1) || !Number.isFinite(X0 + Y0 + X1 + Y1)) continue
        const o = 4 * n
        if (Y0 < Y1) {
          ar[o] = X0
          ar[o + 1] = Y0
          ar[o + 2] = X1
          ar[o + 3] = Y1
        } else {
          ar[o] = X1
          ar[o + 1] = Y1
          ar[o + 2] = X0
          ar[o + 3] = Y0
        }
        if (ar[o + 1]! < yMin) yMin = ar[o + 1]!
        if (ar[o + 3]! > yMax) yMax = ar[o + 3]!
        n++
      }
      i = j
    }
    if (n === 0) return
    let y0 = Math.ceil(yMin - 0.5)
    let y1 = Math.ceil(yMax - 0.5) - 1
    if (y0 < 0) y0 = 0
    if (y1 > this.h - 1) y1 = this.h - 1
    if (y1 < y0) return
    if (n > this.ordreAretes.length) {
      this.ordreAretes = new Int32Array(n)
      this.actives = new Int32Array(n)
      this.xs = new Float64Array(n)
    }
    const ordre = this.ordreAretes.subarray(0, n)
    for (let k = 0; k < n; k++) ordre[k] = k
    ordre.sort((u, v) => ar[4 * u + 1]! - ar[4 * v + 1]!)
    const act = this.actives
    const xs = this.xs
    const m = this.m
    const v = this.valeur
    const w = this.w
    let nAct = 0
    let suivante = 0
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5
      while (suivante < n && ar[4 * ordre[suivante]! + 1]! <= yc) act[nAct++] = ordre[suivante++]!
      // les arêtes finies sortent ; les autres donnent leur x à cette rangée
      let nx = 0
      for (let k = 0; k < nAct; ) {
        const o = 4 * act[k]!
        if (ar[o + 3]! <= yc) {
          act[k] = act[--nAct]!
          continue
        }
        const x = ar[o]! + ((yc - ar[o + 1]!) * (ar[o + 2]! - ar[o]!)) / (ar[o + 3]! - ar[o + 1]!)
        // tri par insertion : une rangée croise une poignée d'arêtes
        let q = nx++
        while (q > 0 && xs[q - 1]! > x) {
          xs[q] = xs[q - 1]!
          q--
        }
        xs[q] = x
        k++
      }
      for (let k = 0; k + 1 < nx; k += 2) {
        let x0 = Math.ceil(xs[k]! - 0.5)
        let x1 = Math.floor(xs[k + 1]! - 0.5)
        if (x0 < 0) x0 = 0
        if (x1 > w - 1) x1 = w - 1
        if (x1 < x0) continue
        if (this.sonde !== null) this.sonder(y * w + x0, y * w + x1 + 1)
        else if (this.presente === null) remplirEmpan(m, v, y * w + x0, y * w + x1 + 1)
        else this.empanDeuxPlans(y * w + x0, y * w + x1 + 1)
        this.ecrits += x1 - x0 + 1
      }
    }
  }
}

/**
 * La ligne centrale d'un objet, telle que l'écran la dessine. Une COPIE
 * (`centerlineFor` rend des tableaux neufs) : le noyau la garde le temps de
 * choisir sa résolution, puis la rastérise.
 */
export function ligneCentrale(points: Float32Array, brosse: BrushOptions): TraitVectoriel {
  const c = centerlineFor(points, brosse)
  // Seuls `x`, `y`, `r` sont lus par `emettreContour` ; le placement du fichier
  // (`tx`…`k`) et la couleur n'ont pas de sens pour un masque — le placement
  // passe par `poserTransformation`.
  return {
    x: c.x, y: c.y, r: c.r, tx: 0, ty: 0, deg: 0, k: 1, couleur: '', alpha: 1,
    // Le contour de l'écran (A38b) : quads tangents pour un trait de la version 2.
    ...(brosse.echantillonnage === 2 ? { tangentes: true } : {}),
  }
}

/**
 * LA LIGNE CENTRALE À LA RÉSOLUTION DU MASQUE — Douglas-Peucker sur (x, y, r),
 * `tol` en px de DESSIN (l'appelant y convertit sa tolérance de masque).
 *
 * Pourquoi : la spline sort un sub-point tous les 0,3 à 1 px (sa finesse est
 * réglée pour l'ÉCRAN au zoom apparent), et chaque sub-point coûte un disque et
 * un quadrilatère à rastériser — mesuré : 38 M de pixels écrits pour un masque de
 * 4 M sur la vue dense, 160 ms, le poste le plus lourd de la carte. Sur un
 * masque dont le pixel est la limite de résolution, ces primitives se
 * recouvrent presque entièrement.
 *
 * Ce n'est pas une seconde forme d'encre (leçon n°66) : aucun point n'est
 * fabriqué, seuls des sub-points de `centerlineFor` sont omis, et un sub-point
 * n'est omis que si sa POSITION et son RAYON s'écartent de moins de `tol` de la
 * corde qui le remplace — l'union des disques et des quads bouge alors de moins
 * de 2·`tol` (un disque décalé de `tol` et grossi de `tol`), sous le demi-pixel
 * de masque que la rastérisation arrondit de toute façon. Les deux bouts sont
 * toujours gardés. Même critère « le rayon compte comme la position » que
 * `simplifyBaked`, qui ne sert pas ici parce qu'il travaille sur des points de
 * CONTRÔLE de la spline (sommets jumeaux, voisin gardé), pas sur ses sub-points.
 */
export function decimer(t: TraitVectoriel, tol: number): TraitVectoriel {
  const n = t.x.length
  if (n <= 2 || !(tol > 0)) return t
  const { x: X, y: Y, r: Rr } = t
  const garde = new Uint8Array(n)
  garde[0] = 1
  garde[n - 1] = 1
  const tol2 = tol * tol
  const pile: number[] = [0, n - 1]
  while (pile.length > 0) {
    const b = pile.pop()!
    const a = pile.pop()!
    if (b - a < 2) continue
    const ax = X[a]!
    const ay = Y[a]!
    const ar = Rr[a]!
    const vx = X[b]! - ax
    const vy = Y[b]! - ay
    const vr = Rr[b]! - ar
    const L2 = vx * vx + vy * vy
    let pire = -1
    let pireD2 = tol2
    for (let i = a + 1; i < b; i++) {
      const px = X[i]! - ax
      const py = Y[i]! - ay
      let u = L2 > 0 ? (px * vx + py * vy) / L2 : 0
      if (u < 0) u = 0
      else if (u > 1) u = 1
      const dx = px - vx * u
      const dy = py - vy * u
      const dr = Rr[i]! - (ar + vr * u)
      const d2 = Math.max(dx * dx + dy * dy, dr * dr)
      if (d2 > pireD2) {
        pireD2 = d2
        pire = i
      }
    }
    if (pire < 0) continue
    garde[pire] = 1
    pile.push(a, pire, pire, b)
  }
  let m = 0
  for (let i = 0; i < n; i++) m += garde[i]!
  if (m === n) return t
  const x = new Float64Array(m)
  const y = new Float64Array(m)
  const r = new Float64Array(m)
  let k = 0
  for (let i = 0; i < n; i++) {
    if (garde[i] === 0) continue
    x[k] = X[i]!
    y[k] = Y[i]!
    r[k] = Rr[i]!
    k++
  }
  return { ...t, x, y, r }
}

/** Rastérise un objet : ses primitives, par le producteur partagé. */
export function rasteriser(r: Rasteriseur, t: TraitVectoriel): void {
  emettreContour(t, r)
}
