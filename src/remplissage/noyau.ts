import type { BrushOptions } from '../tessellate'
import type { TraitVectoriel } from '../vectoriel'
import { aireSignee, marcher, simplifierAnneau } from './contour'
import { decalagesEtiquettes, decalagesMasque, plusProche, procheDeLEncre } from './distance'
import { BARRIERE_APLAT, decimer, GENRE_GOMME, GENRE_VERROU_ALPHA, ligneCentrale, Rasteriseur, rasteriser } from './masque'

export { GENRE_ENCRE, GENRE_GOMME, GENRE_VERROU_ALPHA } from './masque'

/**
 * ═══ LE NOYAU DE DÉTECTION DU POT DE PEINTURE (ColorDrop) ═══
 * `docs/remplissage/spec.md`, recommandation « H » (§ 2.5), tranche T1.
 *
 * Deux appels, et c'est tout le contrat :
 *  1. `calculerCarte` — à l'APPUI sur la pastille : l'encre de la source sur la
 *     vue est rastérisée DEPUIS LE DOCUMENT (jamais lue à l'écran), les zones
 *     fermées de la vue reçoivent chacune une étiquette. Survoler ne coûtera
 *     ensuite qu'une lecture d'étiquette (`etiquetteEn`).
 *  2. `zoneDeLaGraine` — au RELÂCHÉ : la zone visée, sa frontière MÉDIANE sous
 *     l'encre qui la borne, vectorisée en anneaux.
 *
 * PUR : ni DOM ni Pixi, aucune fermeture sur l'état de `main.ts`. Les entrées et
 * les sorties sont des tableaux typés (transférables à un Worker) et des objets
 * simples (clonage structuré) ; `tamponsDe` liste ce qui se transfère.
 *
 * ═══ LA RÈGLE QUI COMMANDE TOUT (spec § 2.1) ═══ La frontière d'un aplat ne se
 * voit jamais contre une encre : elle passe SOUS elle, à mi-largeur. L'encre
 * change de forme avec le zoom (spline, LOD des disques) ; une frontière collée
 * à son bord ne peut pas la suivre, une frontière cachée à ρ/2 sous elle (ρ le
 * rayon) le peut, parce que l'erreur et l'encre grandissent ensemble.
 *
 * ═══ TROIS UNITÉS, ET ELLES NE SE MÉLANGENT PAS (leçon n°50) ═══
 *  - px de DESSIN : les points d'un trait, dans son repère local ;
 *  - px de VUE : px CSS de l'écran au moment du geste — le cadre, la graine, la
 *    fermeture des trous, le plafond de la médiane, les aires rendues ;
 *  - px de MASQUE : `vue × echelle`, la seule unité où l'on rastérise et mesure
 *    des distances. Toute grandeur de vue est convertie ICI, une fois.
 */

/** Plafond du masque, en pixels (spec § 3.6 : ≤ 4 Mpx). */
export const MASQUE_MAX_PX = 4_000_000
/** Demi-largeur d'encre visée, en px de masque (spec § 2.5 : ≥ 1,5). */
const DEMI_LARGEUR_VISEE = 1.5
/** Échelle maximale : au-delà, le masque ne gagne plus rien de visible. */
const ECHELLE_MAX = 8
/** Au-delà de cette distance (px de VUE) de la zone, l'encre ne lui revient
 * plus (spec § 2.5 : « à ≤ 32 px CSS de F »). */
const PLAFOND_MEDIANE_VUE = 32
/** Tolérance de simplification des anneaux, px de masque (spec § 2.5). */
const TOLERANCE_SIMPLIFICATION = 0.25
/** Tolérance de la décimation des lignes centrales avant rastérisation, px de
 * masque (cf. `decimer` : l'encre bouge de moins de deux fois cette valeur). */
const TOLERANCE_DECIMATION = 0.2
/** Un trou plus petit qu'un pixel de masque est un artefact du contour. */
const TROU_MIN_PX2 = 1

/**
 * L'ENCRE DE LA SOURCE SUR LA VUE, telle que le fil principal l'envoie. Les
 * objets se rastérisent dans l'ORDRE DU PEINTRE (empilement croissant) : c'est
 * la sémantique de la gomme (elle n'efface que plus ancien qu'elle). Sans
 * `ordres`, le lot est DÉJÀ dans cet ordre (le contrat de T1) ; avec (T4), il est
 * trié ICI, au Worker — le tri coûtait au fil principal ~0,6 µs par trait.
 */
export interface LotSource {
  /** Le rectangle du masque, en px de VUE : `[x0, y0, x1, y1]` — la vue et sa
   * marge d'un quart d'écran (spec § 2.5). */
  cadre: Float64Array
  /** Triplets `(x, y, pression)` en px de DESSIN, repère local de chaque objet,
   * bout à bout — exactement `StrokeRec.points`. */
  points: Float32Array
  /** Début de chaque objet dans `points`, en TRIPLETS ; `n + 1` entrées. */
  debuts: Uint32Array
  /** Dessin → vue, 6 f64 par objet `(a, b, c, d, e, f)` : `X = a·x + c·y + e`,
   * `Y = b·x + d·y + f`. Une SIMILITUDE (caméra : rotation + zoom + translation) —
   * calculée en f64 par le fil principal dans les unités du nœud de l'objet. */
  versVue: Float64Array
  /** `r, g, b, a` ∈ [0, 1] par objet, alpha NON prémultiplié (la couleur et
   * l'opacité du trait, pas la teinte de sélection). */
  couleurs: Float32Array
  /** `GENRE_ENCRE`, `GENRE_GOMME` ou `GENRE_VERROU_ALPHA`, par objet. */
  genres: Uint8Array
  /** Index de la brosse de chaque objet dans `brosses`. */
  brosseDe: Uint32Array
  /** Options de tessellation — celles que l'ÉCRAN emploie pour ce trait
   * (`tessOptionsFor`, détail et verrou d'épaisseur compris) : le masque doit
   * voir la forme que l'œil voit. Objets simples, clonables. */
  brosses: BrushOptions[]
  /**
   * T4 — la GÉOMÉTRIE de chaque objet : `FORME_TRAIT` (ligne centrale + brosse)
   * ou `FORME_APLAT` — un aplat existant fait barrière par son POLYGONE (spec
   * § 2.5, étape 1) : ses sommets sont des triplets `(x, y, anneau)` de `points`
   * (px de DESSIN relatifs à son origine, le troisième nombre est le numéro de
   * l'anneau du sommet), sa brosse (`brosseDe`) n'est pas lue. Absent = que des
   * traits (le lot de T1).
   */
  formes?: Uint8Array
  /** T4 — l'`order` de chaque objet : le lot est rangé dans l'ordre du peintre
   * ICI (`ordreDuPeintre`), et la règle d'ordre le lit (`creneauDOrdre`, spec
   * § 3.2). Absent = le lot est déjà rangé (T1), pas de créneau à calculer. */
  ordres?: Float64Array
}

/** `LotSource.formes` : un trait. */
export const FORME_TRAIT = 0
/** `LotSource.formes` : un aplat (polygone pair-impair). */
export const FORME_APLAT = 1

export interface ReglagesCarte {
  /** Couleur de la graine supposée (le papier, ou l'aplat visé), r, g, b ∈ [0, 1]. */
  graine: readonly [number, number, number]
  /** Seuil ∈ [0, 1] : une encre fait barrière si son contraste le DÉPASSE. */
  seuil: number
  /** LARGEUR maximale d'un interstice traité comme fermé, en px de VUE
   * (0 = aucune fermeture). Un trou de 2 px est fermé à `fermeture` 3. */
  fermeture: number
  /**
   * TÉMOIN DU BANC, jamais faux en production : sans l'étape médiane, l'encre
   * ne revient jamais à la zone et la frontière colle au BORD de l'encre. C'est
   * la contre-preuve de `banc:remplissage-noyau` — l'assertion de frontière doit
   * y TOMBER (même rôle que `ENCRE_TEMOIN_SANS_CHUNK_PIXI` au build).
   */
  mediane?: boolean
}

export interface Carte {
  /** Taille du masque, px de masque. */
  w: number
  h: number
  /** px de masque par px de vue. */
  echelle: number
  /** Coin haut-gauche du masque, en px de vue. */
  ox: number
  oy: number
  /**
   * RAYON DE FERMETURE, en distance de CENTRES de pixels du masque : un pixel
   * libre est du CŒUR d'une zone s'il n'a aucun centre d'encre à ≤ G.
   * `G = fermeture × echelle / 2 + ½` — le demi-pixel parce qu'un centre d'encre
   * est en moyenne à ½ px À L'INTÉRIEUR du vrai bord de l'encre : sans lui, un
   * interstice de 2 px bord à bord en mesure jusqu'à 4 entre centres et passait
   * pour ouvert à `fermeture` 3 (mesuré au banc, cas C). La largeur réellement
   * fermée tient à ±1 px de MASQUE près pour un trou HORIZONTAL (discrétisation,
   * banc cas C2 : à l'échelle 1, `fermeture` 3 ferme 3,5 px et fuit à 4 ; `fermeture`
   * + 2 fuit à toutes les phases) — mais PAS en diagonale : sur 24 orientations
   * (garde du 30/09), `fermeture` 3 ferme encore 4 px 19 fois sur 24 et `fermeture`
   * 8 ferme 10 px 3 fois sur 24 : la largeur fermée va jusqu'à `fermeture` + 1,5 à
   * + 2. Piste T5 : un cœur 8-connexe quand G ≥ 1 (sûr : deux cœurs en diagonale
   * ne peuvent pas enjamber une encre à ≤ G des deux).
   */
  G: number
  /**
   * L'ÉTIQUETTE de chaque pixel :
   *  - `L > 0` : pixel LIBRE de la zone `L` ;
   *  - `0` : pixel libre sans zone (passage plus étroit que la fermeture) ;
   *  - `−(L + 1)` : pixel d'ENCRE qui revient à la zone `L` (la moitié de l'encre
   *    la plus proche de `L`) ; `−1` : encre qui ne revient à aucune zone.
   */
  etiquettes: Int32Array
  /**
   * Le SITE de chaque pixel (index du pixel source le plus proche, `-1` sans) :
   * pour un pixel libre, le pixel de CŒUR le plus proche (lui-même s'il est du
   * cœur ; pour un pixel resté sans zone ou rattaché par une poche, ce cœur peut
   * être celui d'une AUTRE zone, et `zoneDeLaGraine` le vérifie avant de s'en
   * servir) ; pour un pixel d'encre, le pixel LIBRE le plus proche. C'est ce qui
   * place la frontière au sous-pixel, sur la médiatrice de deux sources.
   */
  sites: Int32Array
  nZones: number
  /** Par zone (index 1..nZones) : 1 si un de ses pixels libres touche le bord du
   * masque — la FUITE (zone ouverte, ou plus grande que ce qui est calculé). */
  bord: Uint8Array
  /** Durées des étapes, en ms. */
  mesures: Record<string, number>
  /** PIC de mémoire transitoire (octets des tableaux tenus en même temps). */
  octets: number
  /** Objets rastérisés (les autres étaient sous le seuil et translucides). */
  objetsRasterises: number
  /** Objets ÉCARTÉS parce que leur affine dessin → vue n'est pas finie. */
  objetsNonFinis: number
  /** Le second plan (présence d'encre) a été calculé : le lot portait de l'encre
   * sous Alpha Lock qui agit sur la barrière. */
  planPresence: boolean
  /** Sub-points rastérisés après décimation, sur combien sortis de la spline. */
  subpoints: number
  subpointsSpline: number
  /** Pixels écrits par la rastérisation, recouvrements compris. */
  pixelsEcrits: number
  /** T4 — les objets RASTÉRISÉS, index du lot, dans l'ordre du peintre : ceux
   * que la règle d'ordre peut sonder (les autres n'ont rien changé au masque). */
  objets: Int32Array
  /** T4 — leur boîte en px de MASQUE `(x0, y0, x1, y1)`, rayon compris, non
   * bornée au masque : le filtre de la sonde, jamais une couverture. */
  boites: Float32Array
}

export type ResultatZone =
  | {
      etat: 'zone'
      etiquette: number
      /** `(x, y)` dans l'unité de sortie (`versSortie`, sinon px de vue), anneaux
       * bout à bout : l'anneau 0 est le contour EXTÉRIEUR (aire > 0), les
       * suivants sont les TROUS (aire < 0). */
      anneaux: Float32Array
      /** Début de chaque anneau, en POINTS ; `n + 1` entrées. */
      debuts: Uint32Array
      /** Aire de l'aplat (extérieur − trous), px de VUE². */
      aireVue: number
      /** Autres contours extérieurs trouvés et NON rendus (morceaux détachés) :
       * leur nombre et leur aire totale en px de vue². 0 attendu. */
      ecartes: number
      aireEcartee: number
      /** T4 — la boîte de la zone, encre qui lui revient comprise, en px de
       * MASQUE `[x0, y0, x1, y1]` inclus : le filtre de `creneauDOrdre`. */
      boite: [number, number, number, number]
      mesures: Record<string, number>
    }
  | { etat: 'fuite'; etiquette: number }
  | { etat: 'encre' | 'etroit' | 'hors-cadre' }

/**
 * LE CONTRASTE d'une encre avec la graine — « distance couleur + alpha en
 * prémultiplié, normalisée [0, 1] » (spec § 1.4) : ce que l'encre CHANGE à la
 * couleur de la graine quand elle s'y pose, `α · |c − graine|`, au canal le plus
 * touché. Métrique provisoire (spec Q4 : écart max par canal ou Lab), écrite en
 * UN seul exemplaire pour que l'aperçu, le relâché et le réglage du seuil la
 * lisent tous ici.
 */
export function contraste(r: number, g: number, b: number, a: number, graine: readonly [number, number, number]): number {
  return a * Math.max(Math.abs(r - graine[0]), Math.abs(g - graine[1]), Math.abs(b - graine[2]))
}

/** Les tampons d'un lot à TRANSFÉRER au Worker (`postMessage(lot, tamponsDe(lot))`).
 * Chaque tableau du lot doit POSSÉDER son tampon (pas de vue sur un tampon
 * partagé, ni sur les points d'un trait vivant) : un transfert détache le tampon
 * côté fil principal, et un tampon listé deux fois fait échouer `postMessage`. */
export function tamponsDe(lot: LotSource): ArrayBuffer[] {
  const t: ArrayBuffer[] = [lot.cadre, lot.points, lot.debuts, lot.versVue, lot.couleurs, lot.genres, lot.brosseDe].map(
    (t) => t.buffer as ArrayBuffer,
  )
  if (lot.formes !== undefined) t.push(lot.formes.buffer as ArrayBuffer)
  if (lot.ordres !== undefined) t.push(lot.ordres.buffer as ArrayBuffer)
  return t
}

/** L'étiquette sous un point de VUE — la lecture de l'aperçu, O(1), sans
 * allocation (spec § 1.3 : aucun calcul par `pointermove`). */
export function etiquetteEn(c: Carte, vx: number, vy: number): number {
  const x = Math.floor((vx - c.ox) * c.echelle)
  const y = Math.floor((vy - c.oy) * c.echelle)
  if (x < 0 || y < 0 || x >= c.w || y >= c.h) return 0
  return c.etiquettes[y * c.w + x]!
}

const maintenant = (): number => performance.now()

/** Le point `(x, y)` est-il dans l'anneau `pts` (x, y bout à bout) ? Pair-impair. */
function dansAnneau(pts: number[], x: number, y: number): boolean {
  let dedans = false
  const n = pts.length / 2
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[2 * i]!
    const yi = pts[2 * i + 1]!
    const xj = pts[2 * j]!
    const yj = pts[2 * j + 1]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans
  }
  return dedans
}

/**
 * Ce qu'un objet fait à la BARRIÈRE, dans l'ordre du peintre : 1 = il en pose,
 * 0 = il en retire, −1 = il n'y change rien.
 *
 * La comparaison de pixels de Procreate, faite PAR TRAIT (spec R10) : une encre
 * au-dessus du seuil fait barrière ; une encre OPAQUE (`a ≥ 1` strictement : un
 * blanc à 95 % sur une ligne noire la laisse voir, donc ne l'ouvre pas) sous le
 * seuil RECOUVRE ce qui est dessous d'une couleur proche de la graine — à l'œil
 * (et pour Procreate) il n'y a plus de barrière là, elle en retire donc ; une
 * encre TRANSLUCIDE sous le seuil laisse voir ce qui est dessous et ne change
 * rien. Une gomme retire toujours. Une encre sous Alpha Lock suit la même règle,
 * mais seulement là où le calque a déjà de l'encre (écriture CONDITIONNELLE au
 * plan de présence, cf. `Rasteriseur.conditionnel`) : repassée en noir sur une
 * esquisse claire, elle y pose une barrière ; sur le papier, elle ne pose rien.
 */
function effet(genre: number, c: number, a: number, seuil: number): number {
  if (genre === GENRE_GOMME) return 0
  if (c > seuil) return 1
  return a >= 1 ? 0 : -1
}

/** Ce qu'un objet fait au plan de PRÉSENCE (« le calque a-t-il de l'encre ici ? ») :
 * 1 pour toute encre, sous le seuil comprise ; 0 pour une gomme ; −1 pour l'encre
 * sous Alpha Lock, qui ne se dépose que sur de l'encre déjà présente. */
function presence(genre: number): number {
  return genre === GENRE_GOMME ? 0 : genre === GENRE_VERROU_ALPHA ? -1 : 1
}

/** Pixel libre à ≤ G d'une encre : ni cœur, ni encore rattaché (étape 6). */
const HORS_COEUR = -3

/** Le SITE d'un pixel d'aplat existant (`BARRIERE_APLAT`, T4) : pas de source la
 * plus proche (il n'est pas de l'encre à partager), et reconnaissable par
 * `zoneDeLaGraine` — distinct du −1 « aucun site ». */
const SITE_APLAT = -2

/*
 * Les boucles lourdes de la carte vivent dans des fonctions de module, petites et
 * monomorphes, plutôt que dans le corps de `calculerCarte` : V8 optimise mieux un
 * petit corps chaud qu'un grand qui en contient huit — mesuré sur la vue réelle
 * de l'atelier (étape des cœurs, ~55 ms de 4 Mpx avant l'extraction).
 */

/** Racine d'union-find, avec compression de chemin par moitiés. */
function racine(parent: Int32Array, x: number): number {
  while (parent[x]! !== x) {
    parent[x] = parent[parent[x]!]!
    x = parent[x]!
  }
  return x
}

/**
 * Les CŒURS et leurs COMPOSANTES, en un seul balayage. Un pixel libre est du
 * cœur s'il n'a aucun centre d'encre à ≤ G — la réponse est lue dans `proche`
 * (`procheDeLEncre`, un bit par pixel) ; `proche === null` : pas de fermeture,
 * tout le libre est du cœur. Les pixels du cœur sont aussitôt réunis en
 * composantes 4-connexes (union-find, première passe) : leur voisin du haut et
 * celui de gauche sont déjà décidés. Rend le nombre d'étiquettes provisoires + 1.
 */
function coeursEtComposantes(
  masque: Uint8Array,
  proche: Uint32Array | null,
  mots: number,
  etiquettes: Int32Array,
  parent: Int32Array,
  w: number,
  h: number,
): number {
  let prochaine = 1
  for (let y = 0; y < h; y++) {
    const base = y * w
    const ob = y * mots
    for (let x = 0; x < w; x++) {
      const p = base + x
      // toute barrière, encre (1) ou aplat (`BARRIERE_APLAT`, T4)
      if (masque[p] !== 0) {
        etiquettes[p] = -1
        continue
      }
      if (proche !== null && ((proche[ob + (x >>> 5)]! >>> (x & 31)) & 1) === 1) {
        etiquettes[p] = HORS_COEUR
        continue
      }
      const lh = y > 0 && etiquettes[p - w]! > 0 ? etiquettes[p - w]! : 0
      const lg = x > 0 && etiquettes[p - 1]! > 0 ? etiquettes[p - 1]! : 0
      if (lh === 0 && lg === 0) {
        parent[prochaine] = prochaine
        etiquettes[p] = prochaine++
      } else if (lh !== 0 && lg !== 0 && lh !== lg) {
        const a = racine(parent, lh)
        const b = racine(parent, lg)
        if (a < b) parent[b] = a
        else if (b < a) parent[a] = b
        etiquettes[p] = a < b ? a : b
      } else {
        etiquettes[p] = lh !== 0 ? lh : lg
      }
    }
  }
  return prochaine
}

/**
 * CROISSANCE : un pixel libre hors cœur prend la zone du cœur le plus proche s'il
 * est à ≤ G — au-delà, ce cœur ne peut être atteint qu'en TRAVERSANT de l'encre
 * (il en est à plus de G), donc la borne est exactement celle qui empêche une
 * étiquette de passer une barrière. `d` : décalages vers les pixels du cœur
 * (`decalagesEtiquettes`). Chaque pixel du cœur devient son propre site. Rend les
 * pixels restés SANS zone (les germes des poches), `sans.n` d'entre eux.
 */
function croissance(
  d: Float32Array,
  etiquettes: Int32Array,
  sites: Int32Array,
  w: number,
  h: number,
  G2: number,
  unSite: Int32Array,
  sans: { t: Int32Array; n: number },
): void {
  for (let y = 0; y < h; y++) {
    const base = y * w
    for (let x = 0; x < w; x++) {
      const p = base + x
      const e = etiquettes[p]!
      if (e > 0) {
        sites[p] = p
        continue
      }
      if (e !== HORS_COEUR) continue
      const d2 = plusProche(d, w, h, x, y, G2, unSite)
      const s = unSite[0]!
      sites[p] = s
      const l = d2 <= G2 && s >= 0 ? etiquettes[s]! : 0
      etiquettes[p] = l
      if (l === 0) {
        if (sans.n === sans.t.length) {
          const plus = new Int32Array(sans.t.length * 2)
          plus.set(sans.t)
          sans.t = plus
        }
        sans.t[sans.n++] = p
      }
    }
  }
}

/**
 * Les POCHES restées sans zone (coins aigus plus fins que la fermeture, cellules
 * fermées trop étroites pour avoir un cœur) : une poche qui ne touche qu'UNE zone
 * et pas le bord lui revient (sinon le coin d'un V resterait en papier, et ce
 * papier grandirait avec le zoom) ; une poche qui ne touche aucune zone EST une
 * zone ; une poche entre deux zones, ou qui mène au bord, est un passage fermé et
 * reste sans zone. Les germes sont les pixels que `croissance` a laissés sans
 * zone — pas un balayage du masque. La file est à part et grandit à la demande :
 * les poches sont de petites surfaces. Rend le nouveau nombre de zones.
 */
function poches(etiquettes: Int32Array, w: number, h: number, nZones: number, germes: Int32Array, nGermes: number): number {
  let file = new Int32Array(1024)
  const sansZone: number[] = []
  const VISITE = -2
  const SANS = -2147483648
  for (let g = 0; g < nGermes; g++) {
    const p0 = germes[g]!
    if (etiquettes[p0] !== 0) continue
    etiquettes[p0] = VISITE
    let tete = 0
    let queue = 0
    file[queue++] = p0
    let voisine = 0
    let plusieurs = false
    let auBord = false
    while (tete < queue) {
      const q = file[tete++]!
      const x = q % w
      const y = (q - x) / w
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) auBord = true
      for (let k = 0; k < 4; k++) {
        let nq: number
        if (k === 0) {
          if (x === 0) continue
          nq = q - 1
        } else if (k === 1) {
          if (x === w - 1) continue
          nq = q + 1
        } else if (k === 2) {
          if (y === 0) continue
          nq = q - w
        } else {
          if (y === h - 1) continue
          nq = q + w
        }
        const e = etiquettes[nq]!
        if (e === 0) {
          etiquettes[nq] = VISITE
          if (queue === file.length) {
            const plus = new Int32Array(file.length * 2)
            plus.set(file)
            file = plus
          }
          file[queue++] = nq
        } else if (e > 0) {
          if (voisine === 0) voisine = e
          else if (e !== voisine) plusieurs = true
        }
      }
    }
    const val = voisine === 0 ? ++nZones : !plusieurs && !auBord ? voisine : SANS
    for (let i = 0; i < queue; i++) etiquettes[file[i]!] = val
    if (val === SANS) for (let i = 0; i < queue; i++) sansZone.push(file[i]!)
  }
  for (const p of sansZone) etiquettes[p] = 0
  return nZones
}

/**
 * La MÉDIANE : chaque pixel d'encre revient à la zone de son pixel libre le plus
 * proche — la frontière tombe à mi-largeur de l'encre (§ 2.1), un îlot entouré par
 * une seule zone lui revient en entier. La recherche s'arrête au plafond de 32 px
 * de vue : une encre plus loin de tout libre ne revient à rien. `d` : décalages
 * vers le libre (`decalagesMasque(…, 1)` : tout ce qui n'est pas de l'encre, la
 * barrière d'un aplat comprise). `avec = false` : le témoin du banc,
 * aucune encre ne revient à aucune zone.
 */
function mediane(
  masque: Uint8Array,
  d: Float32Array,
  etiquettes: Int32Array,
  sites: Int32Array,
  w: number,
  h: number,
  plafond2: number,
  avec: boolean,
  unSite: Int32Array,
): void {
  for (let y = 0; y < h; y++) {
    const base = y * w
    for (let x = 0; x < w; x++) {
      const p = base + x
      const v = masque[p]!
      if (v === 0) continue
      // un APLAT existant (T4) ne revient à aucune zone : il reste barrière (−1),
      // marqué par son site (`SITE_APLAT`) pour que `zoneDeLaGraine` le reconnaisse
      if (v === BARRIERE_APLAT) {
        sites[p] = SITE_APLAT
        continue
      }
      const d2 = plusProche(d, w, h, x, y, plafond2, unSite)
      const s = unSite[0]!
      sites[p] = s
      const l = avec && s >= 0 && d2 <= plafond2 ? etiquettes[s]! : 0
      etiquettes[p] = -((l > 0 ? l : 0) + 1)
    }
  }
}

/**
 * L'ORDRE DU PEINTRE d'un lot qui porte ses `ordres` (T4) : les index du lot
 * triés par `order` croissant, STABLE (l'index départage — deux objets de même
 * `order` sont les morceaux d'une même découpe, qui ne se recouvrent pas). `null`
 * sans `ordres` : le lot est déjà dans l'ordre (T1).
 */
function ordreDuPeintre(lot: LotSource, n: number): Int32Array | null {
  const o = lot.ordres
  if (o === undefined) return null
  const p = new Int32Array(n)
  for (let i = 0; i < n; i++) p[i] = i
  p.sort((a, b) => o[a]! - o[b]! || a - b)
  return p
}

/** L'affine dessin → MASQUE de l'objet `i` posée sur le rastériseur : `versVue`,
 * puis le cadre et l'échelle — composés ici, une fois par objet, en f64 (n°50). */
function poserAffine(ras: Rasteriseur, lot: LotSource, i: number, cx0: number, cy0: number, echelle: number): void {
  const o = 6 * i
  const V = lot.versVue
  ras.poserTransformation(
    V[o]! * echelle,
    V[o + 1]! * echelle,
    V[o + 2]! * echelle,
    V[o + 3]! * echelle,
    (V[o + 4]! - cx0) * echelle,
    (V[o + 5]! - cy0) * echelle,
  )
}

/** La tolérance de décimation (px de masque) ramenée en px de DESSIN de l'objet
 * `i` (n°50) — la même expression pour le masque et pour la sonde, donc la même
 * ligne décimée, donc les mêmes pixels. */
function toleranceDessin(lot: LotSource, i: number, echelle: number): number {
  const o = 6 * i
  const V = lot.versVue
  const a = V[o]! * echelle
  const b = V[o + 1]! * echelle
  const c = V[o + 2]! * echelle
  const d = V[o + 3]! * echelle
  return TOLERANCE_DECIMATION / Math.sqrt(Math.abs(a * d - b * c))
}

/** La boîte (px de masque) d'une ligne décimée, rayons compris. */
function boiteDeLaLigne(
  lot: LotSource,
  i: number,
  cx0: number,
  cy0: number,
  echelle: number,
  tr: TraitVectoriel,
  sortie: Float32Array,
  o: number,
): void {
  const V = lot.versVue
  const q = 6 * i
  const a = V[q]! * echelle
  const b = V[q + 1]! * echelle
  const c = V[q + 2]! * echelle
  const d = V[q + 3]! * echelle
  const e = (V[q + 4]! - cx0) * echelle
  const f = (V[q + 5]! - cy0) * echelle
  const k = Math.sqrt(Math.abs(a * d - b * c))
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let j = 0; j < tr.x.length; j++) {
    const X = a * tr.x[j]! + c * tr.y[j]! + e
    const Y = b * tr.x[j]! + d * tr.y[j]! + f
    const R = tr.r[j]! * k
    if (X - R < x0) x0 = X - R
    if (Y - R < y0) y0 = Y - R
    if (X + R > x1) x1 = X + R
    if (Y + R > y1) y1 = Y + R
  }
  sortie[o] = x0
  sortie[o + 1] = y0
  sortie[o + 2] = x1
  sortie[o + 3] = y1
}

/** La boîte (px de masque) des sommets d'un aplat. */
function boiteDesSommets(
  lot: LotSource,
  i: number,
  cx0: number,
  cy0: number,
  echelle: number,
  sortie: Float32Array,
  o: number,
): void {
  const V = lot.versVue
  const q = 6 * i
  const a = V[q]! * echelle
  const b = V[q + 1]! * echelle
  const c = V[q + 2]! * echelle
  const d = V[q + 3]! * echelle
  const e = (V[q + 4]! - cx0) * echelle
  const f = (V[q + 5]! - cy0) * echelle
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  const P = lot.points
  for (let j = lot.debuts[i]!; j < lot.debuts[i + 1]!; j++) {
    const X = a * P[3 * j]! + c * P[3 * j + 1]! + e
    const Y = b * P[3 * j]! + d * P[3 * j + 1]! + f
    if (X < x0) x0 = X
    if (Y < y0) y0 = Y
    if (X > x1) x1 = X
    if (Y > y1) y1 = Y
  }
  sortie[o] = x0
  sortie[o + 1] = y0
  sortie[o + 2] = x1
  sortie[o + 3] = y1
}

export function calculerCarte(lot: LotSource, reglages: ReglagesCarte): Carte {
  const mesures: Record<string, number> = {}
  let t = maintenant()
  const top = (nom: string): void => {
    const u = maintenant()
    mesures[nom] = u - t
    t = u
  }
  const cx0 = lot.cadre[0]!
  const cy0 = lot.cadre[1]!
  const cw = Math.max(1, lot.cadre[2]! - cx0)
  const ch = Math.max(1, lot.cadre[3]! - cy0)
  const n = lot.debuts.length - 1

  // ── 1. Lignes centrales des objets qui changent le masque, et l'encre la plus fine.
  // Le plan de PRÉSENCE n'existe que si une encre sous Alpha Lock agit sur la
  // barrière : sans elle, rien ne le lit, et la carte est celle d'un seul plan.
  const effets = new Int8Array(n)
  let avecPresence = false
  let ecartesNonFinis = 0
  for (let i = 0; i < n; i++) {
    const a = lot.couleurs[4 * i + 3]!
    const c = contraste(lot.couleurs[4 * i]!, lot.couleurs[4 * i + 1]!, lot.couleurs[4 * i + 2]!, a, reglages.graine)
    effets[i] = effet(lot.genres[i]!, c, a, reglages.seuil)
    if (lot.genres[i] === GENRE_VERROU_ALPHA && effets[i]! >= 0) avecPresence = true
  }
  // `null` pour un APLAT (T4) : il n'a pas de ligne centrale, son polygone se
  // rastérise directement à l'étape 3, et il ne compte pas dans l'encre la plus
  // fine (un bord de zone n'a pas de largeur).
  const traits: (TraitVectoriel | null)[] = []
  const objets: number[] = []
  let octetsLignes = 0
  let subpointsSpline = 0
  let demiMin = Infinity
  const peintre = ordreDuPeintre(lot, n)
  for (let rang = 0; rang < n; rang++) {
    const i = peintre === null ? rang : peintre[rang]!
    const v = effets[i]!
    if (v < 0 && !(avecPresence && presence(lot.genres[i]!) >= 0)) continue
    // une affine non finie (un `vueZoom` infini au fond d'une chaîne de nœuds)
    // ferait un disque infini, qui remplirait le masque : l'objet est écarté
    let fini = true
    for (let k = 0; k < 6; k++) if (!Number.isFinite(lot.versVue[6 * i + k]!)) fini = false
    if (!fini) {
      ecartesNonFinis++
      continue
    }
    const pts = lot.points.subarray(3 * lot.debuts[i]!, 3 * lot.debuts[i + 1]!)
    if (pts.length === 0) continue
    if (lot.formes !== undefined && lot.formes[i] === FORME_APLAT) {
      traits.push(null)
      objets.push(i)
      continue
    }
    const tr = ligneCentrale(pts, lot.brosses[lot.brosseDe[i]!]!)
    const m = tr.x.length
    if (m === 0) continue
    octetsLignes += m * 24
    subpointsSpline += m
    // demi-largeur MOYENNE le long du tracé (pondérée par la longueur d'arc) —
    // le corps du trait, pas la pointe de ses fuseaux — en px de VUE.
    const o = 6 * i
    const k = Math.sqrt(Math.abs(lot.versVue[o]! * lot.versVue[o + 3]! - lot.versVue[o + 1]! * lot.versVue[o + 2]!))
    let somme = 0
    let long = 0
    for (let j = 1; j < m; j++) {
      const l = Math.hypot(tr.x[j]! - tr.x[j - 1]!, tr.y[j]! - tr.y[j - 1]!)
      somme += l * (tr.r[j]! + tr.r[j - 1]!) * 0.5
      long += l
    }
    const moy = (long > 0 ? somme / long : tr.r[0]!) * k
    if (moy > 0 && moy < demiMin) demiMin = moy
    traits.push(tr)
    objets.push(i)
  }
  top('lignesCentrales')

  // ── 2. La résolution : demi-largeur la plus fine ≥ 1,5 px de masque, sous le
  // plafond de 4 Mpx ; jamais plus grossier que la vue elle-même.
  const plafond = Math.min(ECHELLE_MAX, Math.sqrt(MASQUE_MAX_PX / (cw * ch)))
  const voulue = demiMin === Infinity ? 1 : Math.max(1, DEMI_LARGEUR_VISEE / demiMin)
  const echelle = Math.min(plafond, voulue)
  const w = Math.max(1, Math.floor(cw * echelle))
  const h = Math.max(1, Math.floor(ch * echelle))
  const N = w * h
  const fermer = reglages.fermeture > 0
  const G = (Math.max(0, reglages.fermeture) * echelle) / 2 + 0.5
  const G2 = G * G
  const plafondM = PLAFOND_MEDIANE_VUE * echelle
  const plafond2 = plafondM * plafondM

  // ── 3. Le masque, dans l'ordre du peintre, à la résolution du masque — et, s'il
  // y a de l'encre sous Alpha Lock, son second plan : la présence d'encre.
  const masque = new Uint8Array(N)
  const presente = avecPresence ? new Uint8Array(N) : null
  const ras = new Rasteriseur(masque, w, h)
  ras.presente = presente
  let subpoints = 0
  // T4 — la boîte de chaque objet rastérisé, px de masque (le filtre de la sonde)
  const boites = new Float32Array(4 * traits.length)
  for (let j = 0; j < traits.length; j++) {
    const i = objets[j]!
    poserAffine(ras, lot, i, cx0, cy0, echelle)
    // sans plan de présence, seuls des objets d'effet ≥ 0 arrivent ici (étape 1)
    ras.valeur = effets[i]!
    ras.valeurPresence = avecPresence ? presence(lot.genres[i]!) : -1
    ras.conditionnel = avecPresence && lot.genres[i] === GENRE_VERROU_ALPHA
    const t = traits[j]!
    if (t === null) {
      // un aplat fait barrière comme une RÉGION (cf. `BARRIERE_APLAT`)
      if (ras.valeur === 1) ras.valeur = BARRIERE_APLAT
      ras.polygoneAplat(lot.points, lot.debuts[i]!, lot.debuts[i + 1]!)
      boiteDesSommets(lot, i, cx0, cy0, echelle, boites, 4 * j)
      continue
    }
    const tr = decimer(t, toleranceDessin(lot, i, echelle))
    subpoints += tr.x.length
    rasteriser(ras, tr)
    boiteDeLaLigne(lot, i, cx0, cy0, echelle, tr, boites, 4 * j)
  }
  const objetsRasterises = traits.length
  traits.length = 0
  top('masque')

  // ── 4. Les CŒURS et leurs COMPOSANTES, en un seul balayage (cf. `coeursEtComposantes`).
  // `etiquettes` : −1 encre, HORS_COEUR libre près de l'encre, > 0 étiquette
  // PROVISOIRE du cœur. La table des parents vit dans `sites`, qui n'a pas encore
  // d'autre usage.
  const etiquettes = new Int32Array(N)
  const sites = new Int32Array(N)
  const d = new Float32Array(N)
  const unSite = new Int32Array(1)
  const parent = sites
  const proche = fermer ? procheDeLEncre(masque, w, h, G) : null
  top('proche')
  const prochaine =
    proche === null
      ? coeursEtComposantes(masque, null, 0, etiquettes, parent, w, h)
      : coeursEtComposantes(masque, proche.bits, proche.mots, etiquettes, parent, w, h)
  top('coeurs')

  // ── 5. Compactage des composantes : toute racine est ≤ ses membres (on unit
  // toujours vers le minimum), donc un parcours croissant voit la racine avant
  // ses membres ; le numéro compact s'écrit en NÉGATIF à la place du parent. La
  // RENUMÉROTATION des pixels, elle, se fait dans le balayage suivant.
  let nZones = 0
  for (let r = 1; r < prochaine; r++) {
    const pr = parent[r]!
    parent[r] = pr === r ? -++nZones : parent[pr]!
  }
  top('composantes')

  if (fermer) {
    // ── 6. CROISSANCE (cf. `croissance`), après les décalages vers le cœur — qui
    // renumérotent les pixels du cœur au passage. `sites` cesse ensuite d'être la
    // table des parents : chaque pixel du cœur devient son propre site.
    decalagesEtiquettes(d, w, h, etiquettes, parent)
    const sans = { t: new Int32Array(1024), n: 0 }
    croissance(d, etiquettes, sites, w, h, G2, unSite, sans)
    top('croissance')

    // ── 7. Les POCHES restées sans zone (cf. `poches`).
    nZones = poches(etiquettes, w, h, nZones, sans.t, sans.n)
    top('poches')
  } else {
    // sans fermeture, tout le libre EST du cœur : renumérotation, puis chaque
    // pixel libre est son propre site (deux boucles : `sites` est encore la table
    // des parents pendant la première)
    for (let p = 0; p < N; p++) {
      const e = etiquettes[p]!
      if (e > 0) etiquettes[p] = -parent[e]!
    }
    for (let p = 0; p < N; p++) if (etiquettes[p]! > 0) sites[p] = p
  }

  // ── 8. La MÉDIANE (cf. `mediane`).
  decalagesMasque(d, w, h, masque, 1)
  mediane(masque, d, etiquettes, sites, w, h, plafond2, reglages.mediane !== false, unSite)
  top('mediane')

  // ── 9. La FUITE : une zone dont un pixel libre touche le bord du masque.
  const bord = new Uint8Array(nZones + 1)
  const marquer = (p: number): void => {
    const e = etiquettes[p]!
    if (e > 0) bord[e] = 1
  }
  for (let x = 0; x < w; x++) {
    marquer(x)
    marquer((h - 1) * w + x)
  }
  for (let y = 0; y < h; y++) {
    marquer(y * w)
    marquer(y * w + w - 1)
  }
  top('bord')

  const octets =
    masque.byteLength + etiquettes.byteLength + sites.byteLength + d.byteLength + octetsLignes +
    (proche === null ? 0 : proche.octets) + (presente === null ? 0 : presente.byteLength) + boites.byteLength
  return {
    w,
    h,
    echelle,
    ox: cx0,
    oy: cy0,
    G,
    etiquettes,
    sites,
    nZones,
    bord,
    mesures,
    octets,
    objetsRasterises,
    objetsNonFinis: ecartesNonFinis,
    planPresence: avecPresence,
    subpoints,
    subpointsSpline,
    pixelsEcrits: ras.ecrits,
    objets: Int32Array.from(objets),
    boites,
  }
}

/**
 * LA ZONE DE LA GRAINE `(gx, gy)` (px de VUE), vectorisée.
 *
 * `versSortie` (facultatif) : vue → unité de sortie, 6 f64 `(a, b, c, d, e, f)`
 * comme `LotSource.versVue` — le fil principal y met « px de vue → px de DESSIN
 * de l'aplat, relatifs à son origine », calculé en f64 dans le nœud du regard,
 * pour que les anneaux sortent PETITS et se rangent en f32 sans perte (spec
 * § 2.5, étape 4).
 *
 * `bord` (T4) : la frontière au BORD de l'encre, sans la moitié qui revient à la
 * zone — le repli de la règle d'ordre quand l'aplat ne peut pas passer SOUS son
 * encre (créneau vide, spec § 3.2) : posé alors au-dessus d'elle, il ne doit pas
 * la recouvrir. Juste au zoom du geste seulement (spec § 3.2, cas 3).
 */
export function zoneDeLaGraine(
  c: Carte,
  gx: number,
  gy: number,
  versSortie: Float64Array | null = null,
  bord = false,
): ResultatZone {
  const mesures: Record<string, number> = {}
  let t = maintenant()
  const top = (nom: string): void => {
    const u = maintenant()
    mesures[nom] = u - t
    t = u
  }
  const { w, h, etiquettes: E, sites: S, G } = c
  const mx = Math.floor((gx - c.ox) * c.echelle)
  const my = Math.floor((gy - c.oy) * c.echelle)
  if (mx < 0 || my < 0 || mx >= w || my >= h) return { etat: 'hors-cadre' }
  const L = E[my * w + mx]!
  if (L < 0) return { etat: 'encre' }
  if (L === 0) return { etat: 'etroit' }
  if (c.bord[L] === 1) return { etat: 'fuite', etiquette: L }

  // la boîte de la zone : ses pixels libres et l'encre qui lui revient
  const encreL = -(L + 1)
  let gx0 = w
  let gy0 = h
  let gx1 = -1
  let gy1 = -1
  for (let y = 0; y < h; y++) {
    const base = y * w
    let premier = -1
    let dernier = -1
    for (let x = 0; x < w; x++) {
      const e = E[base + x]!
      if (e === L || e === encreL) {
        if (premier < 0) premier = x
        dernier = x
      }
    }
    if (premier < 0) continue
    if (premier < gx0) gx0 = premier
    if (dernier > gx1) gx1 = dernier
    if (y < gy0) gy0 = y
    gy1 = y
  }
  const gw = gx1 - gx0 + 1
  const gh = gy1 - gy0 + 1
  // la zone sur sa boîte, bordée d'un pixel à 0 de chaque côté (contrat de `marcher`)
  const PW = gw + 2
  const dans = new Uint8Array(PW * (gh + 2))
  for (let y = 0; y < gh; y++) {
    const base = (gy0 + y) * w + gx0
    const o = (y + 1) * PW + 1
    for (let x = 0; x < gw; x++) {
      const e = E[base + x]!
      if (e === L || (!bord && e === encreL)) dans[o + x] = 1
    }
  }
  top('zone')

  // Le point de passage entre p (dedans) et q (dehors), sur la médiatrice de
  // deux SITES : là où `|x − sO| − |x − sF|` s'annule — le champ signé
  // d_O − d_F du § 2.5, évalué sur les seules arêtes de bord.
  const distSite = (p: number, s: number): number => {
    const px = p % w
    const sx = s % w
    return Math.hypot(px - sx, (p - px) / w - (s - sx) / w)
  }
  const coeurValide = (p: number, l: number): boolean => {
    const s = S[p]!
    return s >= 0 && E[s] === l && distSite(p, s) <= G + 1e-9
  }
  const traversee = (p: number, q: number): number => {
    if (q < 0) return 0.5
    const ep = E[p]!
    const eq = E[q]!
    let fp: number
    let fq: number
    // un APLAT existant sans encre entre eux (T4) : la frontière va jusqu'au
    // centre de son pixel — elle chevauche son bord plutôt que d'ouvrir un liseré
    // de papier entre les deux (son vrai bord est entre les deux centres)
    if (eq < 0 && S[q] === SITE_APLAT) return 1
    // au BORD (T4) : p est toujours libre, q d'encre — le passage est la limite
    // des deux pixels, au demi-pixel de masque près (le repli, cf. `bord`)
    if (bord && eq < 0) return 0.5
    if (eq < 0) {
      // q est de l'ENCRE qui ne revient pas à L : médiatrice entre le libre de L
      // le plus proche de p et le libre (autre) le plus proche de q
      const sO = S[q]!
      if (sO < 0) return 0.5
      const sF = ep < 0 ? S[p]! : p
      if (sF < 0) return 0.5
      fp = distSite(p, sO) - distSite(p, sF)
      fq = distSite(q, sO) - distSite(q, sF)
    } else {
      // q est LIBRE, d'une autre zone ou sans zone : la frontière d'une
      // FERMETURE de trou — médiatrice des deux cœurs, ou cercle de rayon G
      // autour du cœur de L (la « croissance »)
      if (ep < 0 || !coeurValide(p, L)) return 0.5
      const cF = S[p]!
      if (eq > 0) {
        if (!coeurValide(q, eq)) return 0.5
        const cO = S[q]!
        fp = distSite(p, cO) - distSite(p, cF)
        fq = distSite(q, cO) - distSite(q, cF)
      } else {
        fp = G - distSite(p, cF)
        fq = G - distSite(q, cF)
      }
    }
    if (!(fp >= 0) || !(fq <= 0) || fp - fq <= 0) return 0.5
    return fp / (fp - fq)
  }
  const brut = marcher(dans, gx0, gy0, gw, gh, w, h, traversee)
  top('contour')

  // simplification, orientation, classement extérieur / trous
  const nb = brut.debuts.length - 1
  const simples: number[][] = []
  const aires: number[] = []
  let iExt = -1
  for (let i = 0; i < nb; i++) {
    const pts = simplifierAnneau(brut.xy, brut.debuts[i]!, brut.debuts[i + 1]!, TOLERANCE_SIMPLIFICATION)
    if (pts.length < 6) continue
    const a = aireSignee(Float64Array.from(pts), 0, pts.length / 2)
    simples.push(pts)
    aires.push(a)
    if (iExt < 0 || Math.abs(a) > Math.abs(aires[iExt]!)) iExt = simples.length - 1
  }
  if (iExt < 0) return { etat: 'etroit' }
  const signeExt = Math.sign(aires[iExt]!)
  const ordre: number[] = [iExt]
  let ecartes = 0
  let aireEcartee = 0
  const ext = simples[iExt]!
  for (let i = 0; i < simples.length; i++) {
    if (i === iExt) continue
    if (Math.sign(aires[i]!) === signeExt) {
      ecartes++
      aireEcartee += Math.abs(aires[i]!)
    } else if (Math.abs(aires[i]!) >= TROU_MIN_PX2 && dansAnneau(ext, simples[i]![0]!, simples[i]![1]!)) {
      // un trou n'est rendu que s'il est DANS le contour extérieur rendu : celui
      // d'un morceau écarté ne doit pas se retrouver attaché à un autre contour
      ordre.push(i)
    }
  }
  // sortie : masque → vue (→ unité de l'aplat), en f64 puis f32 ; l'extérieur
  // d'aire positive, les trous d'aire négative, DANS l'unité de sortie (une
  // affine à déterminant négatif retourne les sens)
  let total = 0
  for (const i of ordre) total += simples[i]!.length / 2
  const anneaux = new Float32Array(total * 2)
  const debuts = new Uint32Array(ordre.length + 1)
  const inv = 1 / c.echelle
  const s2 = c.echelle * c.echelle
  const V = versSortie
  const det = V === null ? 1 : V[0]! * V[3]! - V[1]! * V[2]!
  let k = 0
  let aireVue = 0
  for (let r = 0; r < ordre.length; r++) {
    const pts = simples[ordre[r]!]!
    const m = pts.length / 2
    debuts[r] = k
    const signeVoulu = r === 0 ? 1 : -1
    const signeSortie = Math.sign(aires[ordre[r]!]!) * Math.sign(det)
    const inverser = signeSortie !== signeVoulu
    for (let j = 0; j < m; j++) {
      const s = inverser ? m - 1 - j : j
      const vx = c.ox + pts[2 * s]! * inv
      const vy = c.oy + pts[2 * s + 1]! * inv
      anneaux[2 * k] = V === null ? vx : V[0]! * vx + V[2]! * vy + V[4]!
      anneaux[2 * k + 1] = V === null ? vy : V[1]! * vx + V[3]! * vy + V[5]!
      k++
    }
    aireVue += ((r === 0 ? 1 : -1) * Math.abs(aires[ordre[r]!]!)) / s2
  }
  debuts[ordre.length] = k
  top('vectorisation')
  return {
    etat: 'zone',
    etiquette: L,
    anneaux,
    debuts,
    aireVue,
    ecartes,
    aireEcartee: aireEcartee / s2,
    boite: [gx0, gy0, gx1, gy1],
    mesures,
  }
}

/**
 * LE CRÉNEAU D'ORDRE D'UN APLAT (T4, spec § 3.2, cas 2 « même calque ») —
 * `]lo ; hi[`, l'intervalle où son `order` le met SOUS l'encre qui le borde et
 * AU-DESSUS de ce qui le trouerait ou le cacherait :
 *  - `hi` = le plus petit `order` des encres qui le BORDENT (les pixels d'encre
 *    qui reviennent à la zone : la moitié de bordure sous laquelle sa frontière
 *    médiane passe, et les îlots qu'il absorbe) — il doit être plus ancien
 *    qu'elles, sinon il les recouvre ;
 *  - `lo` = le plus grand `order` des gommes qui touchent la zone (une gomme plus
 *    récente que lui le TROUERAIT) et des aplats qui en recouvrent les pixels
 *    libres (un aplat plus récent que lui le CACHERAIT — la sous-zone d'un aplat
 *    sur lequel on a tracé depuis, spec § 1.8). Un aplat voisin, qui ne partage
 *    que l'encre de la frontière, n'y compte pas : leurs deux moitiés de bordure
 *    sont sous la même encre.
 *
 * « Touche » se lit sur la CARTE : chaque candidat est rastérisé en mode SONDE
 * (`Rasteriseur.sonde`) — la même affine et la même ligne décimée que celles qui
 * ont écrit le masque, donc exactement ses pixels. Les candidats sont filtrés
 * par leur boîte (`Carte.boites`) et par leur `order` (un objet qui ne peut plus
 * resserrer le créneau n'est pas sondé).
 *
 * `lo ≥ hi` : créneau VIDE (une gomme plus récente qu'une encre du bord touche la
 * zone — R1). C'est l'appelant qui décide du repli.
 */
export function creneauDOrdre(c: Carte, lot: LotSource, L: number, boite: readonly number[]): {
  lo: number
  hi: number
  sondes: number
  ms: number
} {
  const t0 = maintenant()
  let lo = -Infinity
  let hi = Infinity
  let sondes = 0
  if (lot.ordres === undefined) return { lo, hi, sondes, ms: 0 }
  const cx0 = lot.cadre[0]!
  const cy0 = lot.cadre[1]!
  const ras = new Rasteriseur(VIDE_U8, c.w, c.h)
  ras.sonde = c.etiquettes
  ras.sondeZone = L
  ras.sondeEncre = -(L + 1)
  // un pixel de marge : la boîte d'un objet n'est pas bornée au pixel de ses empans
  const bx0 = boite[0]! - 1
  const by0 = boite[1]! - 1
  const bx1 = boite[2]! + 2
  const by1 = boite[3]! + 2
  for (let j = 0; j < c.objets.length; j++) {
    const i = c.objets[j]!
    const o = 4 * j
    if (c.boites[o]! > bx1 || c.boites[o + 2]! < bx0 || c.boites[o + 1]! > by1 || c.boites[o + 3]! < by0) continue
    const ordre = lot.ordres[i]!
    const gomme = lot.genres[i] === GENRE_GOMME
    const aplat = lot.formes !== undefined && lot.formes[i] === FORME_APLAT
    // un objet qui ne peut plus resserrer le créneau n'est pas sondé
    if (gomme || aplat ? ordre <= lo : ordre >= hi) continue
    poserAffine(ras, lot, i, cx0, cy0, c.echelle)
    ras.toucheLibre = false
    ras.toucheEncre = false
    if (aplat) {
      ras.polygoneAplat(lot.points, lot.debuts[i]!, lot.debuts[i + 1]!)
    } else {
      const pts = lot.points.subarray(3 * lot.debuts[i]!, 3 * lot.debuts[i + 1]!)
      rasteriser(ras, decimer(ligneCentrale(pts, lot.brosses[lot.brosseDe[i]!]!), toleranceDessin(lot, i, c.echelle)))
    }
    sondes++
    if (gomme) {
      if (ras.toucheLibre || ras.toucheEncre) lo = ordre
    } else if (aplat) {
      if (ras.toucheLibre) lo = ordre
    } else if (ras.toucheEncre) {
      hi = ordre
    }
  }
  return { lo, hi, sondes, ms: maintenant() - t0 }
}

const VIDE_U8 = new Uint8Array(0)

/**
 * LA ZONE `L` RECOUVRE-T-ELLE L'APLAT `i` DU LOT ? (T4, spec § 1.8 « graine sur un
 * aplat » ; règle refaite à la garde T6c) — la carte a été faite avec la couleur
 * de cet aplat pour graine, donc il n'y fait plus barrière. Les deux frontières
 * (celle de l'aplat, posée à la médiane de l'encre lors d'un AUTRE calcul, et
 * celle de la zone) diffèrent de quelques pixels le long du bord : ce n'est pas
 * un écart. N'en est un que ce qui est PROFOND — à plus de `profondeur` px de
 * masque du bord de l'aplat :
 *  - `ecartAplat` : pixels LIBRES de l'aplat, au cœur (érodé), hors de la zone
 *    (une ligne tracée dessus depuis en a détaché un morceau) ;
 *  - `ecartZone` : pixels de la zone loin de l'aplat (au-delà de son dilaté).
 * Une marge proportionnelle (5 % de l'aire, puis 1,5 px × le périmètre) se
 * trompait d'échelle : sur un aplat MINCE ou en dentelle, elle approchait l'aire
 * entière — un canal coupé par une ligne était recoloré d'un bout à l'autre.
 *
 * Et l'écart TOTAL (`libresHors`, profond ou non) reste sous une part de
 * l'aplat : un aplat MINCE n'a aucun pixel profond.
 *
 * `profondeur` = `PROFONDEUR_BORD_PX` × max(1, px de MASQUE par px de dessin de
 * l'aplat, la plus grande des deux directions) : un aplat posé dézoomé, revu ×4,
 * a un bord 4 fois plus grossier. Distances de chanfrein (3-4), saturées, sur la
 * seule boîte de l'aplat élargie de la profondeur (tampons de module) — une fois
 * par relâché, dans le Worker.
 */
export const PROFONDEUR_BORD_PX = 2
export const ECART_PROFOND_MAX_PX = 16
/** Écart TOTAL toléré (pixels libres de l'aplat hors de la zone, profonds ou
 * non) : la part de l'aplat — un aplat MINCE (≤ 5 px) n'a aucun pixel profond,
 * coupé en deux il doit rester une sous-zone (garde T6c passe 3). */
export const ECART_TOTAL_PART = 0.2
// Tampons de MODULE, agrandis à la demande (garde T6c passe 3 : ~36 Mo alloués
// par relâché quand le bitmap couvrait toute la carte) — le bitmap de l'aplat et
// ses deux distances ne couvrent que sa BOÎTE.
let tamponAplat = new Uint8Array(0)
let tamponDIn = new Uint16Array(0)
let tamponDOut = new Uint16Array(0)

export function zoneRecouvreAplat(c: Carte, lot: Pick<LotSource, 'cadre' | 'points' | 'debuts' | 'versVue'>, i: number, L: number): {
  ecartAplat: number
  ecartZone: number
  libres: number
  libresHors: number
  profondeur: number
} {
  const W = c.w
  const H = c.h
  const E = c.etiquettes
  // l'affine dessin → masque de l'aplat (celle de `poserAffine`)
  const o = 6 * i
  const V = lot.versVue
  const e = c.echelle
  const A = V[o]! * e
  const Bm = V[o + 1]! * e
  const C = V[o + 2]! * e
  const D = V[o + 3]! * e
  const Ex = (V[o + 4]! - lot.cadre[0]!) * e
  const Fy = (V[o + 5]! - lot.cadre[1]!) * e
  // la PROFONDEUR : px de masque par px de dessin, la plus grande des deux
  // directions — un aplat posé dézoomé, revu grossi, a un bord plus grossier
  const grossi = Math.max(Math.hypot(A, Bm), Math.hypot(C, D))
  const profondeur = PROFONDEUR_BORD_PX * Math.max(1, Number.isFinite(grossi) ? grossi : 1)
  let zone = 0
  for (let p = 0; p < E.length; p++) if (E[p] === L) zone++
  // la boîte des sommets transformés, élargie de la profondeur
  const P = lot.points
  let bx0 = Infinity
  let by0 = Infinity
  let bx1 = -Infinity
  let by1 = -Infinity
  for (let k = lot.debuts[i]!; k < lot.debuts[i + 1]!; k++) {
    const x = P[3 * k]!
    const y = P[3 * k + 1]!
    const X = A * x + C * y + Ex
    const Y = Bm * x + D * y + Fy
    if (!Number.isFinite(X + Y)) continue
    if (X < bx0) bx0 = X
    if (X > bx1) bx1 = X
    if (Y < by0) by0 = Y
    if (Y > by1) by1 = Y
  }
  const vide = { ecartAplat: 0, ecartZone: zone, libres: 0, libresHors: 0, profondeur }
  if (!(bx0 <= bx1)) return vide
  const marge = Math.ceil(profondeur) + 2
  const x0 = Math.max(0, Math.floor(bx0) - marge)
  const y0 = Math.max(0, Math.floor(by0) - marge)
  const x1 = Math.min(W - 1, Math.ceil(bx1) + marge)
  const y1 = Math.min(H - 1, Math.ceil(by1) + marge)
  const bw = x1 - x0 + 1
  const bh = y1 - y0 + 1
  if (bw <= 0 || bh <= 0) return vide
  const n = bw * bh
  if (tamponAplat.length < n) {
    tamponAplat = new Uint8Array(n)
    tamponDIn = new Uint16Array(n)
    tamponDOut = new Uint16Array(n)
  }
  const Bt = tamponAplat.subarray(0, n)
  Bt.fill(0)
  // le polygone de l'aplat, rastérisé dans la seule boîte (affine décalée)
  const ras = new Rasteriseur(Bt, bw, bh)
  ras.valeur = 1
  ras.poserTransformation(A, Bm, C, D, Ex - x0, Fy - y0)
  ras.polygoneAplat(P, lot.debuts[i]!, lot.debuts[i + 1]!)
  // distances de chanfrein 3-4, SATURÉES juste au-delà du seuil (Uint16)
  const seuil = 3 * profondeur
  const SAT = Math.min(65000, Math.ceil(seuil) + 4)
  const dIn = tamponDIn.subarray(0, n)
  const dOut = tamponDOut.subarray(0, n)
  for (let q = 0; q < n; q++) {
    const dedans = Bt[q] === 1
    dIn[q] = dedans ? SAT : 0
    dOut[q] = dedans ? 0 : SAT
  }
  chanfrein(dIn, bw, bh, SAT)
  chanfrein(dOut, bw, bh, SAT)
  let ecartAplat = 0
  let zoneProche = 0
  let libres = 0
  let libresHors = 0
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const q = y * bw + x
      const et = E[(y + y0) * W + x + x0]!
      if (dIn[q]! > 0) {
        // dans l'aplat : ses pixels LIBRES, ceux hors de la zone, et parmi eux
        // ceux de son cœur
        if (et >= 0) {
          libres++
          if (et !== L) {
            libresHors++
            if (dIn[q]! > seuil) ecartAplat++
          }
        }
        if (et === L) zoneProche++
      } else if (et === L && dOut[q]! <= seuil) zoneProche++
    }
  }
  return { ecartAplat, ecartZone: zone - zoneProche, libres, libresHors, profondeur }
}

/** Distances de chanfrein 3-4 (deux passes), en place, saturées à `sat` : 0 reste 0. */
function chanfrein(d: Uint16Array, w: number, h: number, sat: number): void {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const q = y * w + x
      let v = d[q]!
      if (v === 0) continue
      if (x > 0) v = Math.min(v, d[q - 1]! + 3)
      if (y > 0) {
        v = Math.min(v, d[q - w]! + 3)
        if (x > 0) v = Math.min(v, d[q - w - 1]! + 4)
        if (x < w - 1) v = Math.min(v, d[q - w + 1]! + 4)
      }
      d[q] = v < sat ? v : sat
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const q = y * w + x
      let v = d[q]!
      if (v === 0) continue
      if (x < w - 1) v = Math.min(v, d[q + 1]! + 3)
      if (y < h - 1) {
        v = Math.min(v, d[q + w]! + 3)
        if (x < w - 1) v = Math.min(v, d[q + w + 1]! + 4)
        if (x > 0) v = Math.min(v, d[q + w - 1]! + 4)
      }
      d[q] = v < sat ? v : sat
    }
  }
}

/** LA ZONE EST-ELLE L'APLAT ? Aucun écart PROFOND au-delà du plancher absolu
 * (`ECART_PROFOND_MAX_PX`, px de masque) — l'anticrénelage et le pas de la
 * discrétisation restent dans la bande du bord —, ET peu de pixels libres de
 * l'aplat hors de la zone, profonds ou non (`ECART_TOTAL_PART` de ses libres :
 * un aplat MINCE coupé en deux n'a aucun pixel profond). Dans le doute : un
 * aplat NEUF, c'est-à-dire la zone que l'aperçu a montrée. */
export function zoneEstAplat(m: { ecartAplat: number; ecartZone: number; libres: number; libresHors: number }): boolean {
  return m.ecartAplat <= ECART_PROFOND_MAX_PX && m.ecartZone <= ECART_PROFOND_MAX_PX &&
    m.libresHors <= Math.max(ECART_PROFOND_MAX_PX, ECART_TOTAL_PART * m.libres)
}
