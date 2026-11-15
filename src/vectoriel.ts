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
  /**
   * LA FENÊTRE du cadre, en px de DESSIN du repère de `x`/`y` (B59) : posée par
   * `recalerPresDuCadre` au fond du zoom seulement. Les primitives qui la
   * chevauchent y sont DÉCOUPÉES, celles qui en sortent tombent : un disque de
   * 1,2·10⁷ unités de rayon n'écrit plus que les quelques sommets qui touchent la
   * page. Absente : rien n'est découpé (tout export à k = 1).
   */
  fenetre?: readonly [number, number, number, number]
  /**
   * LA RÉGION d'un morceau de COUPE EXACTE (tranche 4-export) : ses maillons, dans
   * le repère de `x`/`y` — celui de `RegionTrait.poly` au document (px de DESSIN,
   * relatifs à l'origine du trait, n°50), recalé avec eux par `recalerPresDuCadre`.
   * Le morceau sort comme le trait parent ÉCRÊTÉ par l'INTERSECTION de ses maillons,
   * chacun rempli PAIR-IMPAIR comme le stencil de l'écran (`coupe-exacte.ts`).
   * Absente : un trait entier, au bit.
   */
  region?: readonly RegionVectorielle[]
}

/** Un maillon de région tel que le fichier l'écrit (`TraitVectoriel.region`). */
export interface RegionVectorielle {
  poly: Float32Array | Float64Array
  dedans: boolean
}

/**
 * UNE PHOTO PLACÉE dans un calque vectoriel (calque-image T7b), à SA place dans
 * la pile (`order`) : l'encre plus ancienne passe dessous, la plus récente
 * dessus. Elle ne porte que sa RÉFÉRENCE (`PhotoVectorielle.ref`, écrite une fois
 * même si la photo revient) et la matrice AFFINE, en f64, qui envoie le pixel de
 * ses octets dans l'unité du fichier (Y en bas) : repère du cadre · partie
 * affine de `m` · orientation EXIF. Opacité et fusion : celles du CALQUE.
 */
export interface ImageVectorielle {
  genre: 'image'
  ref: string
  mat: readonly [number, number, number, number, number, number]
  /** Filtre « Net » : pixels carrés au zoom (le seul des trois que les deux
   * formats sachent dire). */
  net: boolean
  /** Désaturer / Atténuer (image-T8a), SVG seulement : la matrice 4 × 5 du
   * `feColorMatrix` (couleur droite, 0..1). Absente : neutre, ou déjà dans les
   * pixels (photo rastérisée ; le PDF l'écrit toujours dans ses pixels). */
  couleur?: readonly number[]
}

/**
 * LA MATRICE DE COULEUR d'une photo (image-T8a), en couleur DROITE 0..1, rangée
 * 4 × 5 (R, G, B, A ; la 5ᵉ colonne est l'offset) — la même algèbre que le shader
 * (`images/rendu.ts`) : désaturer (luminance Rec. 709) PUIS atténuer (`att` vers le
 * papier `papier`, 0xrrggbb). Pour le `feColorMatrix` du SVG et les pixels du PDF.
 */
export function matriceCouleur(desature: boolean, attenue: boolean, att: number, papier: number): number[] {
  const l = [0.2126, 0.7152, 0.0722]
  const k = attenue ? 1 - att : 1
  const p = [((papier >> 16) & 255) / 255, ((papier >> 8) & 255) / 255, (papier & 255) / 255]
  const m: number[] = []
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) m.push(k * (desature ? l[c]! : r === c ? 1 : 0))
    m.push(0, attenue ? att * p[r]! : 0)
  }
  m.push(0, 0, 0, 1, 0)
  return m
}

/** Les OCTETS d'une photo, une fois par fichier : JPEG ou PNG, `lw × lh` pixels,
 * en `dataUrl` — leur base64, fait HORS du fil principal (`FileReader`) ; les
 * octets eux-mêmes ne sont PAS gardés à côté (garde T7b-1, pic mémoire).
 * `orientee` : les pixels sont DÉJÀ orientés (transcodée, ou JPEG dont le patch
 * d'orientation n'a pas pris) — la matrice n'y ajoute pas l'EXIF. */
export interface PhotoVectorielle {
  ref: string
  mime: 'image/jpeg' | 'image/png'
  dataUrl: string
  lw: number
  lh: number
  orientee: boolean
  /** La forme PDF (T7b-2 ; `dataUrl` vide) : le JPEG d'ORIGINE en `/DCTDecode`
   * (un Blob — jamais recopié en mémoire, l'orientation remise à 1), des pixels
   * DÉGONFLÉS (`/FlateDecode` : RVB, et l'alpha en `/SMask`), ou le REFUS nommé
   * d'un JPEG en CMJN (le reste du fichier s'écrit). */
  pdf?: PhotoPdf
}

export type PhotoPdf =
  | { sorte: 'dct'; octets: Blob; composantes: 1 | 3; icc: Uint8Array | null; img: string }
  | { sorte: 'flate'; rvb: Blob; alpha: Blob | null }
  | { sorte: 'cmjn'; nom: string }

/**
 * UN APLAT (pot de peinture, ColorDrop T8a) à SA place dans la pile du calque —
 * l'`order` qui le met SOUS ses lignes à l'écran le met sous elles dans le
 * fichier. Ses anneaux en px de DESSIN (le format du document : x, y enchaînés,
 * `debuts` le premier sommet de chaque anneau, le 0 étant le contour) et le
 * placement d'un trait (`translate · rotate · scale`) : les coordonnées restent
 * petites. Rempli PAIR-IMPAIR — les trous sont des anneaux, sans sens imposé.
 * Un aplat en DÉGRADÉ sort à son repli UNI (`couleur` = son premier arrêt) en
 * attendant l'export des dégradés (G6), et le devis le dit.
 */
export interface AplatVectoriel {
  genre: 'aplat'
  /** Ceux du document (`Float32Array`), ou recalés près du cadre (`Float64Array`,
   * B59 — `recalerAplatPresDuCadre`). */
  anneaux: Float32Array | Float64Array
  /** Le premier sommet de chaque anneau, PUIS le nombre de sommets (le format de
   * `debutsAnneaux` : n anneaux, n + 1 entrées). */
  debuts: Uint32Array
  tx: number
  ty: number
  deg: number
  k: number
  couleur: string
  alpha: number
}

export type ElementVectoriel = TraitVectoriel | ImageVectorielle | AplatVectoriel

export function estImageVectorielle(e: ElementVectoriel): e is ImageVectorielle {
  return (e as ImageVectorielle).genre === 'image'
}

export function estAplatVectoriel(e: ElementVectoriel): e is AplatVectoriel {
  return (e as AplatVectoriel).genre === 'aplat'
}

/** L'anneau `r` est-il écrivable : au moins trois sommets, tous finis ? */
function anneauLisible(p: ArrayLike<number>, d: Uint32Array, r: number): boolean {
  if (r + 1 >= d.length) return false
  const i0 = d[r]!
  const i1 = d[r + 1]!
  if (!(i1 - i0 >= 3) || 2 * i1 > p.length) return false
  for (let i = i0; i < i1; i++) if (!Number.isFinite(p[2 * i]!) || !Number.isFinite(p[2 * i + 1]!)) return false
  return true
}

/** L'aplat s'écrit-il (garde T8a, m1) ? Son CONTOUR (l'anneau 0) doit être
 * lisible : sans lui, ses trous s'écriraient en PLEIN — un aplat inversé. Faux :
 * il est écarté ENTIER, compté et dit (le devis lit ce même prédicat). */
export function aplatLisible(anneaux: ArrayLike<number>, debuts: Uint32Array): boolean {
  return anneauLisible(anneaux, debuts, 0)
}

/**
 * LE PRODUCTEUR DES APLATS, pour SVG comme pour PDF (leçon n°66 : un second
 * producteur divergerait au premier correctif) : un sous-chemin FERMÉ par
 * anneau, en px de dessin. Un contour illisible écarte l'aplat ENTIER
 * (`aplatLisible`) ; un trou illisible est sauté. Rend le nombre d'anneaux émis.
 */
export function emettreAplat(
  a: AplatVectoriel,
  sortie: { debut(x: number, y: number): void; point(x: number, y: number): void; fermer(): void },
): number {
  const p = a.anneaux
  const d = a.debuts
  if (!aplatLisible(p, d)) return 0
  let n = 0
  for (let r = 0; r + 1 < d.length; r++) {
    if (!anneauLisible(p, d, r)) continue
    const i0 = d[r]!
    const i1 = d[r + 1]!
    sortie.debut(p[2 * i0]!, p[2 * i0 + 1]!)
    for (let i = i0 + 1; i < i1; i++) sortie.point(p[2 * i]!, p[2 * i + 1]!)
    sortie.fermer()
    n++
  }
  return n
}

/** CONTRE-PREUVES de `banc:aplat-export` (T8a). Hors production : seul `__encre`
 * l'écrit. `nonzero` : la règle NON NULLE au lieu du pair-impair (un trou parcouru
 * dans le même sens que son contour se remplit) ; `dessus` : l'aplat écrit en FIN
 * de calque, au-dessus de ses lignes. */
export const sabotageAplatsExport = { nonzero: false, dessus: false }

export interface CalqueVectoriel {
  nom: string
  opacite: number
  blend: BlendKind
  /** Les traits ET les photos du calque, dans l'ordre de la pile. */
  traits: ElementVectoriel[]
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
   * c'est sur eux que le devis compte les octets — hors traits écrits à la
   * fenêtre, comptés à part (`octetsFenetre`). */
  pointsPonderes: number
  /** Les octets des traits que le fichier écrira À LA FENÊTRE (B59), comptés
   * EXACTEMENT sur leur contour (B59-bis) : ils n'écrivent que ce qui touche
   * le cadre, et ce qu'ils en écrivent ne se lit pas dans leurs points. Et ceux
   * des traits à spline SUBDIVISÉE (`k > 1`, B59-quater) : écrits entiers, mais
   * à plus de sous-points que le coefficient n'en a vu. */
  octetsFenetre: number
  /** Ceux de ces traits que le devis n'a pas encore comptés exactement (son
   * budget de temps, ~8 ms, était épuisé) : comptés à leur MAJORANT
   * (`majorantFenetre`, l'infini pour un trait écrit entier) en attendant que
   * le comptage, poursuivi en tâches courtes, les rattrape. Non nul : le devis est une ESTIMATION LARGE. */
  fenetresEnAttente: number
  gommes: number
  alphaLock: number
  ecretes: string[]
  /** Traits DOUX (moteur de brosses, D1) : leur couverture en dégradé n'a pas
   * d'équivalent en chemin — ils sortent en contour NET, et c'est dit. */
  doux: number
  /** APLATS (pot de peinture) ÉCRITS dans le fichier (ColorDrop T8a). */
  aplats: number
  /** Leurs SOMMETS, PONDÉRÉS par le poids de leurs décimales (`poidsDecimales`,
   * comme les points des traits) : c'est sur eux que le devis compte leurs
   * octets. FACULTATIF (absent = 0) : les inventaires assemblés à la main des
   * bancs restent valides. */
  sommetsAplats?: number
  /** Les SOMMETS DES RÉGIONS des morceaux de coupe exacte écrits à leurs points
   * (tranche 4-export) — leur écrêtage, la syntaxe d'un aplat —, PONDÉRÉS comme eux.
   * Ceux d'un trait compté exactement le sont dans `octetsFenetre`. Facultatif. */
  sommetsRegions?: number
  /** … dont en DÉGRADÉ : écrits à leur repli UNI (le premier arrêt) jusqu'à
   * l'export des dégradés (G6) — et c'est dit. */
  aplatsDegrades?: number
  /** … dont d'une autre peinture NON UNIE (un genre à venir) : écrits à leur
   * couleur de repli — et c'est dit, à part. */
  aplatsNonUnis?: number
  /** APLATS ÉCARTÉS : leur contour (anneau 0) est illisible — sans lui, ses trous
   * s'écriraient en plein. Absents du fichier, et c'est dit. */
  aplatsEcartes?: number
  /** IMAGES que ce chemin d'export n'a pas préparées (un appel sans la
   * préparation asynchrone des photos) — elles MANQUENT au fichier, et c'est dit,
   * jamais perdu en silence. */
  images: number
  /** PHOTOS que le fichier ÉCRIT (calque-image T7b) : leur nombre, et les octets
   * ESTIMÉS de leurs définitions (une par empreinte ou par déformation).
   * FACULTATIFS (absents = 0) : les bancs qui assemblent un inventaire à la main
   * (`banc-export-zoom`, le producteur H) restent valides. */
  photos?: number
  photosOctets?: number
  /** … dont transcodées en PNG (WebP, AVIF, GIF…), rastérisées (déformées), et
   * celles qui MANQUENT : d'un nœud profond, ou d'original introuvable. */
  photosTranscodees?: number
  photosRasterisees?: number
  photosProfondes?: number
  photosManquantes?: number
  /** A94 : traits et aplats d'un étage PROFOND hors du cadre « Vue actuelle » — les
   * autres cadres sont en unités de racine, où ils ne se placent pas : absents, et
   * DITS. Facultatif (absent = 0). */
  traitsProfonds?: number
  /** … et celles au filtre BICUBIQUE : le format n'a pas ce lissage, le lecteur
   * lisse à sa façon. */
  photosBicubiques?: number
  /** PDF (T7b-2) : les photos RÉDUITES pour tenir le budget (« « x.png » (3 000 →
   * 1 500 px) »), et celles REFUSÉES parce qu'en CMJN (leur nom) — ces dernières
   * ne se savent qu'à la préparation (le SOF du JPEG). */
  photosReduites?: string[]
  photosCmjn?: string[]
  /** … et celles que l'écriture n'a pas trouvées préparées (posées, déplacées ou
   * transformées pendant la préparation) : absentes, et dites. */
  photosNonPreparees?: number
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
  /** Le devis est une estimation LARGE (des traits comptés au majorant, B59-bis) :
   * il reste au-dessus du fichier, sans être encore le compte exact. */
  large: boolean
  /** Le majorant dépasse le budget avant que le compte exact soit fini : pas de
   * refus — un refus ne se fonde jamais sur le seul majorant —, l'export ATTEND. */
  calcul: boolean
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

// ------------------------------------------------- l'origine près du cadre (B59)

/**
 * L'ORIGINE LOCALE D'UN TRAIT, RECALÉE PRÈS DU CADRE (B59).
 *
 * Un point du fichier vaut `T + k · R(deg) · p` : `T` (`tx`, `ty`) est la place
 * de l'origine du trait dans la page, `p` un point de la ligne centrale en px de
 * DESSIN. Au fond du zoom, l'origine est très loin de la page — à ×10⁶ d'un
 * trait dessiné à ×1, `T` vaut ~3,4·10⁸ pour des `p` de quelques centaines —, et
 * le point VISIBLE naît d'une ANNULATION entre deux grands nombres. Un lecteur
 * qui pose ses chemins en float32 (pas de ~32 unités vers 3,4·10⁸) le rendait
 * juste, déplacé, ou la page entière noire, selon la position exacte du trait
 * (mesuré) : Chrome (Skia) dès ×1000, et à ×10⁶ TOUS les lecteurs essayés —
 * Quartz, poppler et pdf.js aussi (bord déplacé de ~27 px, 10 à 18 % d'encre en
 * trop), qu'une seule position essayée disait justes.
 *
 * Le remède est une TRANSLATION PURE du repère local : l'origine passe au point
 * `p₀` qui tombe au CENTRE du cadre, les coordonnées deviennent `p − p₀`, et
 * `T` devient `T + k · R · p₀` — à peu près le centre de la page. La géométrie
 * ne change pas (les plans de coupe de B58 se décalent du même vecteur) ; les
 * nombres écrits restent de la taille de la page là où on regarde.
 *
 * LE RECALAGE SEUL NE SUFFIT PAS : un disque du trait garde son rayon, et à
 * ×10⁶ celui d'un trait de 24 px en vaut 1,2·10⁷ unités de page — Skia le
 * peignait encore faux (page noire, mesuré), même centré. D'où la FENÊTRE posée
 * ici et appliquée par `emettreContour` : ce qui en sort tombe, ce qui la
 * chevauche y est découpé.
 *
 * SEULEMENT QUAND IL LE FAUT, et sur DEUX critères, chacun à `16 ·` (grand côté
 * du cadre) : l'ancre `T` loin du centre, OU un trait qui s'écrit loin d'elle
 * (`k ·` son étendue : sa boîte locale et son rayon) — une ancre près du cadre n'empêche
 * pas un disque de 10⁶ px de rayon ni un centre à 10⁷ px (garde de B59 ; mesuré :
 * l'ancre sur le flanc d'un trait de rayon 15,84, Chrome peint 13 à 17 %
 * d'encre en trop à ×10⁴ et la page noire à ×10⁵, `banc:export-zoom` H). Sous
 * les deux seuils, l'erreur float32 reste sous 10⁻⁶ du cadre et le trait est
 * rendu TEL QUEL, sans fenêtre — au bit, donc. C'est le cas courant à k = 1 : un
 * trait s'y écrit dans sa boîte, près de son ancre. N'est recalé, à k = 1, qu'un
 * trait de plus de ~16 cadres d'étendue ou dont l'ancre est à plus de ~16
 * cadres — un trait très long qui traverse la vue, un morceau loin de l'ancre de
 * son trait d'origine —, et il le faut, pour la même raison.
 */
const RECALAGE_SEUIL = 16

/** CONTRE-PREUVES de `banc:export-zoom` (B59). Hors production : seul
 * `__encre` l'écrit.
 *  - `sans-recalage` : le fichier d'avant, origine où elle était ;
 *  - `sans-fenetre` : l'origine recalée, mais les primitives écrites ENTIÈRES —
 *    le recalage seul, qui ne suffisait pas (mesuré : Chrome noircissait encore
 *    une page à ×10⁶, sous un disque de 10⁷ unités de rayon) ;
 *  - `ancre-seule` : le seul critère de l'ancre, sans celui de l'étendue ;
 *  - `fenetre-pleine` : la fenêtre couverte écrite primitive par primitive, comme
 *    avant B59-bis (cf. `emettreContour`) ;
 *  - `pleine-avant-coupe` : la couverture jugée sur la primitive AVANT les plans
 *    de coupe de B58 — un bout tranché qui ne couvre plus la fenêtre la
 *    remplirait quand même. */
export type SabotageOrigines = 'aucun' | 'sans-recalage' | 'sans-fenetre' | 'ancre-seule' | 'fenetre-pleine' | 'pleine-avant-coupe'
let sabotageOrigines: SabotageOrigines = 'aucun'
export function saboterOrigines(m: SabotageOrigines): void {
  sabotageOrigines = m
}

/**
 * LE PRÉDICAT DE B59, le seul : l'écriture (`recalerPresDuCadre`) et le DEVIS
 * (`inventaireVectoriel`, main.ts) le lisent tous les deux, si bien qu'un trait
 * que le devis compte « à la fenêtre » est un trait que le fichier écrit à la
 * fenêtre (B59-bis). `etendue` : jusqu'où le trait s'écrit autour de son ancre,
 * en px de DESSIN (sa boîte locale et son rayon — `etendueEcrite`, main.ts) —
 * une fonction, lue seulement quand l'ancre est près du cadre (le devis la paie
 * pour chaque trait de la vue).
 * Rend 0 (tel quel), 1 (recalé sans fenêtre : la contre-preuve `sans-fenetre`
 * seulement) ou 2 (recalé ET fenêtré).
 */
export function regimeOrigine(tx: number, ty: number, k: number, etendue: () => number, w: number, h: number): 0 | 1 | 2 {
  if (sabotageOrigines === 'sans-recalage' || !(k > 0)) return 0
  const seuil = RECALAGE_SEUIL * Math.max(w, h, 1)
  const loin = Math.abs(tx - w / 2) > seuil || Math.abs(ty - h / 2) > seuil
  // L'ancre est près du cadre : le trait s'écrit-il près d'elle ?
  if (!loin && (sabotageOrigines === 'ancre-seule' || !(k * etendue() > seuil))) return 0
  return sabotageOrigines === 'sans-fenetre' ? 1 : 2
}

/**
 * LA FENÊTRE dans le repère local d'un trait placé par `T`, `deg`, `k` : la
 * boîte des quatre coins de la page ramenés par `R(−deg) · (coin − T) / k`,
 * élargie de 5 % et de 2 px de page — elle CONTIENT le cadre, si bien que ce
 * qu'on découpe hors d'elle ne se voit pas. La même pour l'écriture (repère
 * recalé) et pour le devis (repère d'origine).
 */
export function fenetreDuCadre(tx: number, ty: number, deg: number, k: number, w: number, h: number): [number, number, number, number] {
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const marge = 0.05 * Math.max(w, h) + 2
  let fx0 = Infinity
  let fy0 = Infinity
  let fx1 = -Infinity
  let fy1 = -Infinity
  for (const [px, py] of [[-marge, -marge], [w + marge, -marge], [w + marge, h + marge], [-marge, h + marge]] as const) {
    const ux = (px - tx) / k
    const uy = (py - ty) / k
    const lx = cos * ux + sin * uy
    const ly = -sin * ux + cos * uy
    if (lx < fx0) fx0 = lx
    if (lx > fx1) fx1 = lx
    if (ly < fy0) fy0 = ly
    if (ly > fy1) fy1 = ly
  }
  return [fx0, fy0, fx1, fy1]
}

/**
 * LE MAJORANT D'UN TRAIT ÉCRIT À LA FENÊTRE (B59-bis), sans tesseller : ce que le
 * devis compte pour un trait dont le compte exact n'est pas encore fait.
 * Au-dessus du fichier par construction, au prix d'être large :
 *  - seuls ses SEGMENTS BRUTS qui touchent la fenêtre (boîte élargie de `rayon`,
 *    px de dessin) peuvent y écrire quoi que ce soit ;
 *  - chacun donne au plus `pasMax + 2` sous-points (`smoothCenterline` :
 *    `min(80, ⌈10 · qualité⌉)` pas dans un virage, plus l'entrée et la sortie),
 *    donc autant de disques et de quads ;
 *  - un quad tranché a au plus 10 sommets ; un disque à cheval, au plus
 *    `π · P / corde + 8` (`P` le périmètre de la fenêtre : l'arc échantillonné
 *    d'un cercle qui la traverse sans la contenir mesure au plus `π · P` ;
 *    `corde` la plus courte, au plus petit rayon `rayonMin`), et jamais plus que
 *    le plafond du secteur (8 192) plus le centre et les coupes ;
 *  - un sommet coûte au plus `octetsSommet` (deux nombres à `dec` décimales).
 * Plus la ligne du trait (matrice, couleur, état) : `entete` octets.
 */
export function majorantFenetre(
  pts: ArrayLike<number>,
  fen: readonly [number, number, number, number],
  o: { rayon: number; rayonMin: number; k: number; qualite: number; entete: number; octetsSommet: number },
): number {
  const n = Math.floor(pts.length / 3)
  let touches = 0
  for (let i = 0; i + 1 < n || (n === 1 && i === 0); i++) {
    const j = n === 1 ? 0 : i + 1
    const ax = pts[i * 3]!
    const ay = pts[i * 3 + 1]!
    const bx = pts[j * 3]!
    const by = pts[j * 3 + 1]!
    if (
      Math.max(ax, bx) + o.rayon >= fen[0] &&
      Math.min(ax, bx) - o.rayon <= fen[2] &&
      Math.max(ay, by) + o.rayon >= fen[1] &&
      Math.min(ay, by) - o.rayon <= fen[3]
    )
      touches++
  }
  if (touches === 0) return o.entete
  const pasMax = Math.min(80, Math.ceil(10 * o.qualite))
  const sousPoints = touches * (pasMax + 2) + 2
  // La corde la plus courte de l'arc, en px de PAGE : 2·√(2·tol·R) à tol = 0,01.
  const rPage = Math.max(o.k * o.rayonMin, 1e-9)
  const perimetre = 2 * (fen[2] - fen[0] + (fen[3] - fen[1])) * o.k
  const sommetsDisque = Math.min(8192 + 8, (Math.PI * perimetre) / (2 * Math.sqrt(2 * TOLERANCE_COUPE * rPage)) + 8)
  return o.entete + sousPoints * (sommetsDisque + 10) * o.octetsSommet
}

/** L'ÉTENDUE d'un aplat autour de son ancre, px de dessin : sa plus grande
 * coordonnée en valeur absolue — le second critère de B59 (`regimeOrigine`).
 * Mémorisée par tableau d'anneaux (le document les remplace, ne les modifie
 * jamais en place) : le devis la relit à chaque réglage. */
const etenduesAplats = new WeakMap<Float32Array | Float64Array, number>()
export function etendueAplat(anneaux: Float32Array | Float64Array): number {
  let e = etenduesAplats.get(anneaux)
  if (e === undefined) {
    e = 0
    for (let i = 0; i < anneaux.length; i++) {
      const v = Math.abs(anneaux[i]!)
      if (v > e) e = v
    }
    etenduesAplats.set(anneaux, e)
  }
  return e
}

/**
 * UN APLAT RECALÉ PRÈS DU CADRE (B59 appliqué aux aplats, garde T8a B1) : le
 * MÊME prédicat que les traits (`regimeOrigine`, l'ancre ou l'étendue au-delà
 * de 16 cadres), la même translation pure du repère local (le point qui tombe
 * au centre du cadre devient l'origine, en f64), et au régime 2 la FENÊTRE du
 * cadre : chaque anneau y est découpé (Sutherland-Hodgman contre un rectangle —
 * la parité pair-impair d'un point de la fenêtre est celle d'avant). Un aplat
 * posé à ×1 et exporté depuis ×10⁶ n'écrit plus 10⁸ unités de page, que les
 * lecteurs en float32 peignaient faux ou en noir. Au régime 0, rendu TEL QUEL
 * (au bit). Le fichier et le devis passent par ici tous les deux (B59-bis).
 *
 * UNE DIFFÉRENCE AVEC LES TRAITS, MESURÉE : recalé, l'aplat porte son échelle
 * DANS ses sommets (`k` = 1, coordonnées en unités de PAGE). Laissée à la
 * matrice, elle donnait à ×10⁹ des sommets de 10⁻⁷ sous `scale(10⁹)` — un chemin
 * que Chrome (Skia) juge vide et ne peint pas (banc `aplat-export` Z : papier sur
 * toute la ligne). Un aplat n'a pas de rayon à garder en unités de dessin.
 */
/** Le RÉGIME B59 d'un aplat placé (0 : tel quel ; ≥ 1 : recalé, et fenêtré à 2)
 * — le prédicat de `recalerAplatPresDuCadre`, que le devis du panneau lit SEUL
 * (sans recopier ni découper : son majorant, garde T8a passe 2). */
export function regimeAplat(a: AplatVectoriel, w: number, h: number): 0 | 1 | 2 {
  return regimeOrigine(a.tx, a.ty, a.k, () => etendueAplat(a.anneaux), w, h)
}

export function recalerAplatPresDuCadre(a: AplatVectoriel, w: number, h: number): AplatVectoriel {
  const regime = regimeAplat(a, w, h)
  if (regime === 0) return a
  const rad = (a.deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const dx = (w / 2 - a.tx) / a.k
  const dy = (h / 2 - a.ty) / a.k
  const x0 = cos * dx + sin * dy
  const y0 = -sin * dx + cos * dy
  const tx = a.tx + a.k * (cos * x0 - sin * y0)
  const ty = a.ty + a.k * (sin * x0 + cos * y0)
  const src = a.anneaux
  const k = a.k
  if (regime === 1) {
    const anneaux = new Float64Array(src.length)
    for (let i = 0; i < src.length; i += 2) {
      anneaux[i] = (src[i]! - x0) * k
      anneaux[i + 1] = (src[i + 1]! - y0) * k
    }
    return { ...a, anneaux, tx, ty, k: 1 }
  }
  const [fx0, fy0, fx1, fy1] = fenetreDuCadre(tx, ty, a.deg, 1, w, h)
  const sortie: number[] = []
  const debuts: number[] = []
  const d = a.debuts
  for (let r = 0; r + 1 < d.length; r++) {
    let xs: number[] = []
    let ys: number[] = []
    for (let i = d[r]!; i < d[r + 1]!; i++) {
      xs.push((src[2 * i]! - x0) * k)
      ys.push((src[2 * i + 1]! - y0) * k)
    }
    // les quatre demi-plans du rectangle : x ≥ fx0, x ≤ fx1, y ≥ fy0, y ≤ fy1
    for (const [axe, borne, signe] of [[0, fx0, 1], [0, fx1, -1], [1, fy0, 1], [1, fy1, -1]] as const) {
      const ox: number[] = []
      const oy: number[] = []
      const n = xs.length
      for (let m = 0; m < n; m++) {
        const j = m + 1 === n ? 0 : m + 1
        const da = ((axe === 0 ? xs[m]! : ys[m]!) - borne) * signe
        const db = ((axe === 0 ? xs[j]! : ys[j]!) - borne) * signe
        if (da >= 0) {
          ox.push(xs[m]!)
          oy.push(ys[m]!)
        }
        if (da >= 0 !== db >= 0) {
          const t = da / (da - db)
          ox.push(xs[m]! + (xs[j]! - xs[m]!) * t)
          oy.push(ys[m]! + (ys[j]! - ys[m]!) * t)
        }
      }
      xs = ox
      ys = oy
    }
    // un CONTOUR entièrement hors de la fenêtre : rien de l'aplat ne s'y voit
    // (ses trous sont dedans) — aucun anneau ; un trou dehors est simplement omis
    if (xs.length < 3) {
      if (r === 0) break
      continue
    }
    debuts.push(sortie.length / 2)
    for (let i = 0; i < xs.length; i++) sortie.push(xs[i]!, ys[i]!)
  }
  debuts.push(sortie.length / 2)
  return { ...a, anneaux: Float64Array.from(sortie), debuts: Uint32Array.from(debuts), tx, ty, k: 1 }
}

export function recalerPresDuCadre(t: TraitVectoriel, w: number, h: number, etendue: number): TraitVectoriel {
  const regime = regimeOrigine(t.tx, t.ty, t.k, () => etendue, w, h)
  if (regime === 0) return t
  // p₀ = R(−deg) · (centre − T) / k : le point local qui tombe au centre.
  const rad = (t.deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const dx = (w / 2 - t.tx) / t.k
  const dy = (h / 2 - t.ty) / t.k
  const x0 = cos * dx + sin * dy
  const y0 = -sin * dx + cos * dy
  const n = t.x.length
  const x = new Float64Array(n)
  const y = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    x[i] = t.x[i]! - x0
    y[i] = t.y[i]! - y0
  }
  // La NOUVELLE translation se calcule depuis `p₀` arrondi tel qu'il est, pas
  // posée au centre : c'est elle qui garde la géométrie identique.
  const tx = t.tx + t.k * (cos * x0 - sin * y0)
  const ty = t.ty + t.k * (sin * x0 + cos * y0)
  const decale = (p: NonNullable<CoupesTrait['debut']> | null) => (p === null ? null : { ...p, px: p.px - x0, py: p.py - y0 })
  const coupe = t.coupe === undefined ? undefined : { ...t.coupe, debut: decale(t.coupe.debut), fin: decale(t.coupe.fin) }
  const fenetre = regime === 2 ? fenetreDuCadre(tx, ty, t.deg, t.k, w, h) : undefined
  // La RÉGION (coupe exacte) suit la même translation que la ligne — et la fenêtre :
  // un contour écrit à 10⁸ unités de page serait peint faux par un lecteur en f32.
  const region = t.region === undefined ? undefined : t.region.map((m) => regionRecalee(m, x0, y0, sabotageRegionExport.sansFenetre ? undefined : fenetre))
  if (regime === 1) return { ...t, x, y, tx, ty, ...(coupe !== undefined ? { coupe } : {}), ...(region !== undefined ? { region } : {}) }
  return { ...t, x, y, tx, ty, fenetre, ...(coupe !== undefined ? { coupe } : {}), ...(region !== undefined ? { region } : {}) }
}

/**
 * UN MAILLON DE RÉGION RECALÉ (B59 appliqué à la coupe exacte) : translaté de
 * `(x0, y0)` comme la ligne du trait, puis — au régime 2 — découpé par la FENÊTRE
 * (Sutherland-Hodgman, la règle de `recalerAplatPresDuCadre`). Pour tout point
 * strictement dans la fenêtre, la parité pair-impair est celle d'avant (ce qui sort
 * est remplacé par un chemin le long du bord, qui ne tourne autour d'aucun point de
 * l'intérieur) : l'intérieur comme le complément restent justes là où l'on voit.
 * Un contour entièrement dehors rend un maillon VIDE (`emettreRegion` le lit).
 * Second client : l'éventail du stencil d'un morceau sous LOUPE (`regionAncree`,
 * coupe-exacte.ts) — la même translation, la même fenêtre (n°66).
 */
export function regionRecalee(m: RegionVectorielle, x0: number, y0: number, f: readonly [number, number, number, number] | undefined): RegionVectorielle {
  const src = m.poly
  let xs: number[] = []
  let ys: number[] = []
  for (let i = 0; i + 1 < src.length; i += 2) {
    xs.push(src[i]! - x0)
    ys.push(src[i + 1]! - y0)
  }
  if (f !== undefined) {
    // les quatre demi-plans du rectangle : x ≥ fx0, x ≤ fx1, y ≥ fy0, y ≤ fy1
    for (const [axe, borne, signe] of [[0, f[0], 1], [0, f[2], -1], [1, f[1], 1], [1, f[3], -1]] as const) {
      const ox: number[] = []
      const oy: number[] = []
      const n = xs.length
      for (let k = 0; k < n; k++) {
        const j = k + 1 === n ? 0 : k + 1
        const da = ((axe === 0 ? xs[k]! : ys[k]!) - borne) * signe
        const db = ((axe === 0 ? xs[j]! : ys[j]!) - borne) * signe
        if (da >= 0) {
          ox.push(xs[k]!)
          oy.push(ys[k]!)
        }
        if (da >= 0 !== db >= 0) {
          const t = da / (da - db)
          ox.push(xs[k]! + (xs[j]! - xs[k]!) * t)
          oy.push(ys[k]! + (ys[j]! - ys[k]!) * t)
        }
      }
      xs = ox
      ys = oy
    }
  }
  const poly = new Float64Array(xs.length * 2)
  for (let i = 0; i < xs.length; i++) {
    poly[2 * i] = xs[i]!
    poly[2 * i + 1] = ys[i]!
  }
  return { poly, dedans: m.dedans }
}

/**
 * CONTRE-PREUVES de `banc:coupe-export` (tranche 4-export). Hors production : seul
 * `__encre` les écrit.
 *  - `ignoree` : la région est IGNORÉE à l'écriture — chaque morceau sort en trait
 *    parent ENTIER, comme avant la tranche ;
 *  - `sansFenetre` : au régime 2, la région est translatée mais PAS découpée par la
 *    fenêtre (`regionRecalee`).
 */
export const sabotageRegionExport = { ignoree: false, sansFenetre: false }

/**
 * LE PRODUCTEUR DE LA RÉGION, pour SVG comme pour PDF (leçon n°66) : par maillon, des
 * sous-chemins FERMÉS (le contour ; précédé, pour un maillon qui garde le DEHORS, d'un
 * rectangle qui contient toute l'encre du trait — en pair-impair, le complément du
 * contour dans ce rectangle), puis `maillon()` : le format y ferme son écrêtage
 * (`<clipPath>`, `W* n`). Les maillons s'INTERSECTENT. Rend `false` quand un maillon
 * « dedans » est vide (découpé hors de la fenêtre) : rien du morceau ne se voit, le
 * trait ne s'écrit pas. Sans région (ou sabotée), rend `true` sans rien émettre.
 *
 * Le rectangle est en px de DESSIN du repère de `x`/`y` : la fenêtre au régime 2 (le
 * trait n'écrit rien hors d'elle), sinon la boîte des sous-points élargie de DEUX
 * rayons maximaux et d'une unité — un disque déborde son centre d'un rayon, le cap
 * carré d'un embout plat de √2 rayon.
 */
export function emettreRegion(
  t: TraitVectoriel,
  sortie: { debut(x: number, y: number): void; point(x: number, y: number): void; fermer(): void; maillon(): void },
): boolean {
  const region = t.region
  if (region === undefined || sabotageRegionExport.ignoree) return true
  for (const m of region) if (m.dedans && m.poly.length < 6) return false
  let rx0 = Infinity
  let ry0 = Infinity
  let rx1 = -Infinity
  let ry1 = -Infinity
  if (t.fenetre !== undefined) [rx0, ry0, rx1, ry1] = t.fenetre
  else {
    let rMax = 0
    for (let i = 0; i < t.x.length; i++) {
      if (t.x[i]! < rx0) rx0 = t.x[i]!
      if (t.x[i]! > rx1) rx1 = t.x[i]!
      if (t.y[i]! < ry0) ry0 = t.y[i]!
      if (t.y[i]! > ry1) ry1 = t.y[i]!
      if (t.r[i]! > rMax) rMax = t.r[i]!
    }
    const marge = 2 * rMax + 1
    rx0 -= marge
    ry0 -= marge
    rx1 += marge
    ry1 += marge
  }
  for (const m of region) {
    const p = m.poly
    if (!m.dedans) {
      // Le rectangle tourne À L'INVERSE du contour (aire signée MESURÉE) : dans le
      // contour, +1 −1 = 0 — le complément est juste aussi pour un lecteur qui ignore
      // la règle pair-impair de l'écrêtage (mesuré : le SVG lu par Quartz, `sips`,
      // l'ignore ; un lasso qui se recoupe y reste une limite nommée).
      let aire = 0
      for (let i = 0; i + 3 < p.length; i += 2) aire += p[i]! * p[i + 3]! - p[i + 2]! * p[i + 1]!
      if (p.length >= 6) aire += p[p.length - 2]! * p[1]! - p[0]! * p[p.length - 1]!
      sortie.debut(rx0, ry0)
      if (aire > 0) {
        sortie.point(rx0, ry1)
        sortie.point(rx1, ry1)
        sortie.point(rx1, ry0)
      } else {
        sortie.point(rx1, ry0)
        sortie.point(rx1, ry1)
        sortie.point(rx0, ry1)
      }
      sortie.fermer()
    }
    if (p.length >= 6) {
      sortie.debut(p[0]!, p[1]!)
      for (let i = 2; i + 1 < p.length; i += 2) sortie.point(p[i]!, p[i + 1]!)
      sortie.fermer()
    }
    sortie.maillon()
  }
  return true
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

/** Un disque ENTIER en polygone inscrit dans `tcA` (angles croissants), à
 * `tol` du cercle — le polygone des bouts tranchés de B58. */
function disqueEntier(x: number, y: number, r: number, tol: number): number {
  const c = 1 - tol / r
  const N = Math.min(1024, Math.max(16, c > -1 ? Math.ceil(Math.PI / Math.acos(c)) : 16))
  tamponsCoupe(N * 2 + 16)
  for (let k = 0; k < N; k++) {
    const a = (2 * Math.PI * k) / N
    tcAx[k] = x + Math.cos(a) * r
    tcAy[k] = y + Math.sin(a) * r
  }
  return N
}

/**
 * Un disque qui CHEVAUCHE la fenêtre (B59), en polygone dans `tcA`, AVANT le
 * découpage par la fenêtre : seulement ce qui peut la toucher, pour que les
 * nombres restent de la taille de la page.
 *  - la fenêtre entière dans le disque : la fenêtre elle-même ;
 *  - le centre dans la fenêtre : le cercle entier (le rayon y est alors de
 *    l'ordre de la fenêtre) ;
 *  - sinon : le SECTEUR qui la voit — les angles de ses quatre coins vus du
 *    centre, échantillonnés à `tol` du cercle, plus le centre. La fenêtre est
 *    tout entière dans ce secteur, donc secteur ∩ fenêtre = disque ∩ fenêtre.
 */
function disqueDansFenetre(x: number, y: number, r: number, tol: number, f: readonly [number, number, number, number]): number {
  const coins = [[f[0], f[1]], [f[2], f[1]], [f[2], f[3]], [f[0], f[3]]] as const
  if (coins.every(([u, v]) => Math.hypot(u - x, v - y) <= r)) {
    tamponsCoupe(16)
    coins.forEach(([u, v], k) => {
      tcAx[k] = u
      tcAy[k] = v
    })
    return 4
  }
  if (x >= f[0] && x <= f[2] && y >= f[1] && y <= f[3]) return disqueEntier(x, y, r, tol)
  const a0 = Math.atan2(coins[0][1] - y, coins[0][0] - x)
  let lo = 0
  let hi = 0
  for (const [u, v] of coins) {
    let d = Math.atan2(v - y, u - x) - a0
    while (d > Math.PI) d -= 2 * Math.PI
    while (d <= -Math.PI) d += 2 * Math.PI
    if (d < lo) lo = d
    if (d > hi) hi = d
  }
  const c = 1 - tol / r
  const pas = c > -1 ? 2 * Math.acos(c) : Math.PI / 8
  const m = Math.min(8192, Math.max(2, Math.ceil((hi - lo) / pas) + 1))
  tamponsCoupe(m * 2 + 16)
  for (let k = 0; k < m; k++) {
    const a = a0 + lo + ((hi - lo) * k) / (m - 1)
    tcAx[k] = x + Math.cos(a) * r
    tcAy[k] = y + Math.sin(a) * r
  }
  tcAx[m] = x
  tcAy[m] = y
  return m + 1
}

/** `tcA` découpé par les quatre bords de la fenêtre. */
function trancherFenetre(cnt: number, f: readonly [number, number, number, number]): number {
  let c = trancher(cnt, f[0], 0, 1, 0)
  if (c >= 3) c = trancher(c, f[2], 0, -1, 0)
  if (c >= 3) c = trancher(c, 0, f[1], 0, 1)
  if (c >= 3) c = trancher(c, 0, f[3], 0, -1)
  return c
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
  const f = t.fenetre
  if (f === undefined || sortie.polygone === undefined || sabotageOrigines === 'fenetre-pleine') return emettreBrut(t, sortie)
  /**
   * LA FENÊTRE PLEINE (B59-bis). Au fond du zoom, la fenêtre tombe souvent DANS
   * l'encre : chaque disque et chaque quad qui la couvre s'y découpait en le
   * MÊME rectangle — des dizaines par trait (mesuré : jusqu'à 5 Ko pour un
   * trait, contre ~100 o), un nombre qui suit les sous-points de la spline et
   * qu'aucun devis ne connaît sans tesseller. Un trait est UN chemin en règle
   * non nulle, aux primitives de même sens : si l'une couvre la fenêtre, le
   * trait l'encre tout entière, et ce rectangle seul est le trait — exact,
   * translucide compris. Un premier passage, muet, le cherche — sur les
   * primitives FINALES, après les plans de coupe de B58 : un disque tranché qui
   * ne couvre plus qu'une partie de la fenêtre ne compte pas.
   *
   * L'équivalence tient parce que le fichier n'a, pour un trait, qu'UNE couleur
   * et qu'UN alpha (`TraitVectoriel.couleur`, `.alpha`) : ni opacité par segment
   * ni pression en alpha (les traits DOUX sortent en contour net, et c'est dit),
   * et les aplats ne passent pas par ici. Le jour où l'alpha variera le long du
   * trait, cette règle ne s'appliquera plus.
   */
  const aire = (f[2] - f[0]) * (f[3] - f[1])
  let pleine = false
  emettreBrut(sabotageOrigines === 'pleine-avant-coupe' ? { ...t, coupe: undefined } : t, {
    disque: () => {},
    quad: () => {},
    polygone: (xs, ys, n) => {
      if (pleine) return
      let a = 0
      for (let k = 0; k < n; k++) {
        const j = k + 1 === n ? 0 : k + 1
        a += xs[k]! * ys[j]! - xs[j]! * ys[k]!
      }
      if (Math.abs(a) / 2 >= aire * (1 - 1e-9)) pleine = true
    },
  })
  if (!pleine) return emettreBrut(t, sortie)
  tamponsCoupe(16)
  tcAx[0] = f[0]
  tcAy[0] = f[1]
  tcAx[1] = f[2]
  tcAy[1] = f[1]
  tcAx[2] = f[2]
  tcAy[2] = f[3]
  tcAx[3] = f[0]
  tcAy[3] = f[3]
  return emettrePolygone(sortie.polygone, 4) ? 1 : 0
}

function emettreBrut(t: TraitVectoriel, sortie: SortieContour): number {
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
  // LA FENÊTRE du cadre (B59), au fond du zoom seulement : cf. `TraitVectoriel.fenetre`.
  const fen = t.fenetre !== undefined && poly !== undefined ? t.fenetre : undefined
  const tol = TOLERANCE_COUPE / (t.k > 0 ? t.k : 1)
  let arc = 0
  for (let i = 0; i < n; i++) {
    if (coupe !== undefined && i > 0) arc += Math.hypot(t.x[i]! - t.x[i - 1]!, t.y[i]! - t.y[i - 1]!)
    const r = t.r[i]!
    if (!(r > 0)) continue
    if (coupe !== undefined && ((i === 0 && coupe.sauteDebut) || (i === n - 1 && coupe.sauteFin))) continue
    const x = t.x[i]!
    const y = t.y[i]!
    // Hors de la fenêtre : rien à écrire. À CHEVAL : découpé ci-dessous.
    let aCheval = false
    if (fen !== undefined) {
      if (x + r < fen[0] || x - r > fen[2] || y + r < fen[1] || y - r > fen[3]) continue
      aCheval = x - r < fen[0] || x + r > fen[2] || y - r < fen[1] || y + r > fen[3]
    }
    let hS = r
    let hE = r
    if (coupe !== undefined) {
      const clampS = S !== null && (infini || arc < (S.fourni ? fenetreFournie(r, arcTotal, rFin) : r))
      const clampE = E !== null && (infini || arcTotal - arc < (E.fourni ? fenetreFournie(r, arcTotal, rDeb) : r))
      if (clampS) hS = (x - S.px) * S.nx + (y - S.py) * S.ny
      if (clampE) hE = (x - E.px) * E.nx + (y - E.py) * E.ny
    }
    if ((hS < r || hE < r || aCheval) && poly !== undefined) {
      // Le disque devient un polygone INSCRIT (angles croissants : le sens de
      // référence), assez fin pour que la corde reste à `TOLERANCE_COUPE` du
      // cercle en unités de sortie, puis tranché par son ou ses plans, puis par
      // la fenêtre s'il la chevauche.
      let cnt = aCheval ? disqueDansFenetre(x, y, r, tol, fen!) : disqueEntier(x, y, r, tol)
      if (hS < r && cnt >= 3) cnt = trancher(cnt, S!.px, S!.py, S!.nx, S!.ny)
      if (hE < r && cnt >= 3) cnt = trancher(cnt, E!.px, E!.py, E!.nx, E!.ny)
      if (aCheval && cnt >= 3) cnt = trancherFenetre(cnt, fen!)
      if (emettrePolygone(poly, cnt)) emises++
      continue
    }
    sortie.disque(x, y, r)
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
    // La fenêtre (B59) : hors d'elle, rien ; à cheval, découpé.
    let aCheval = false
    if (fen !== undefined) {
      const qx0 = Math.min(ax, bx, cx, ex)
      const qx1 = Math.max(ax, bx, cx, ex)
      const qy0 = Math.min(ay, by, cy, ey)
      const qy1 = Math.max(ay, by, cy, ey)
      if (qx1 < fen[0] || qx0 > fen[2] || qy1 < fen[1] || qy0 > fen[3]) continue
      aCheval = qx0 < fen[0] || qx1 > fen[2] || qy0 < fen[1] || qy1 > fen[3]
    }
    if ((coupe !== undefined || aCheval) && poly !== undefined) {
      // « Un coin passe-t-il derrière ce plan ? », dans la LAISSE du quad.
      const derriere = (p: PlanCoupeV | null): boolean =>
        p !== null &&
        ((ax - p.px) * p.nx + (ay - p.py) * p.ny < 0 ||
          (bx - p.px) * p.nx + (by - p.py) * p.ny < 0 ||
          (cx - p.px) * p.nx + (cy - p.py) * p.ny < 0 ||
          (ex - p.px) * p.nx + (ey - p.py) * p.ny < 0)
      const coupeS = S !== null && (infini || arcI < laisseQuad(r0)) && derriere(S)
      const coupeE = E !== null && (infini || arcTotal - arcI < laisseQuad(r0)) && derriere(E)
      if (coupeS || coupeE || aCheval) {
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
        if (coupeS) cnt = trancher(cnt, S!.px, S!.py, S!.nx, S!.ny)
        if (coupeE && cnt >= 3) cnt = trancher(cnt, E!.px, E!.py, E!.nx, E!.ny)
        if (aCheval && cnt >= 3) cnt = trancherFenetre(cnt, fen!)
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
/**
 * LES OCTETS ESTIMÉS d'un fichier vectoriel — LA seule somme (leçon n°66) : le
 * devis (`planifierVectoriel`) et la règle de réduction des photos du PDF
 * (`pdfDepasseBudget`) la lisent tous deux. Deux sommes avaient divergé à la
 * première catégorie ajoutée (les sommets d'aplats, garde T8a) : un PDF que les
 * aplats poussaient au-delà du budget n'était pas réduit, puis refusé.
 */
export function octetsEstimes(inv: InventaireVectoriel, fmt: { octetsParPoint: number; octetsParSommet: number }): number {
  return inv.pointsPonderes * fmt.octetsParPoint + ((inv.sommetsAplats ?? 0) + (inv.sommetsRegions ?? 0)) * fmt.octetsParSommet + inv.octetsFenetre + (inv.photosOctets ?? 0)
}

export function planifierVectoriel(
  inv: InventaireVectoriel,
  fmt: { nom: string; octetsParPoint: number; octetsParSommet: number; budget: number; hypothese: string; sortie: string },
): PlanVectoriel {
  const traits = inv.traits
  const points = inv.pointsBruts
  const photos = inv.photos ?? 0
  const photosTranscodees = inv.photosTranscodees ?? 0
  const photosRasterisees = inv.photosRasterisees ?? 0
  const photosProfondes = inv.photosProfondes ?? 0
  const photosManquantes = inv.photosManquantes ?? 0
  const octets = octetsEstimes(inv, fmt)
  const av: string[] = []
  const pertes: string[] = []
  const avertir = (detail: string, court: string): void => { av.push(detail); pertes.push(`⚠ ${court}`) }
  if (inv.gommes > 0) {
    avertir(
      inv.gommes > 1
        ? `${nb(inv.gommes)} coups de gomme ne peuvent pas être représentés : le ${fmt.nom} n'a pas de test de profondeur, l'encre${photos > 0 ? ' et les photos' : ''} sortir${photos > 0 ? 'ont' : 'a'} NON GOMMÉE${photos > 0 ? 'S' : ''}.`
        : `Un coup de gomme ne peut pas être représenté : le ${fmt.nom} n'a pas de test de profondeur, l'encre${photos > 0 ? ' et les photos' : ''} sortir${photos > 0 ? 'ont' : 'a'} NON GOMMÉE${photos > 0 ? 'S' : ''}.`,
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
  const degrades = inv.aplatsDegrades ?? 0
  if (degrades > 0) {
    avertir(
      `${nb(degrades)} aplat${degrades > 1 ? 's' : ''} en DÉGRADÉ ${degrades > 1 ? 'sortiront' : 'sortira'} en couleur UNIE (son premier arrêt) : l'export des dégradés en ${fmt.nom} est à venir. L'export PNG, lui, les rend tels qu'à l'écran.`,
      `Dégradés exportés unis · ${nb(degrades)}`,
    )
  }
  const nonUnis = inv.aplatsNonUnis ?? 0
  if (nonUnis > 0) {
    avertir(
      `${nb(nonUnis)} aplat${nonUnis > 1 ? 's' : ''} à peinture NON UNIE ${nonUnis > 1 ? 'sortiront' : 'sortira'} en couleur unie (leur couleur de repli) : cette peinture n'a pas encore d'équivalent ${fmt.nom}.`,
      `Peinture non unie exportée unie · ${nb(nonUnis)}`,
    )
  }
  const ecartes = inv.aplatsEcartes ?? 0
  if (ecartes > 0) {
    avertir(
      `${nb(ecartes)} aplat${ecartes > 1 ? 's' : ''} ${ecartes > 1 ? 'sont ÉCARTÉS' : 'est ÉCARTÉ'} : ${ecartes > 1 ? 'leur contour est illisible' : 'son contour est illisible'} (document abîmé) — ${ecartes > 1 ? 'ils manqueront' : 'il manquera'} au ${fmt.nom} plutôt que d'y sortir à l'envers.`,
      `Aplats écartés · ${nb(ecartes)}`,
    )
  }
  if (photos > 0) {
    pertes.push(`Photos : ${nb(photos)} · ≈ ${mo(inv.photosOctets ?? 0)}`)
  }
  if (photosTranscodees > 0) {
    avertir(
      fmt.nom === 'PDF'
        ? `${nb(photosTranscodees)} photo${photosTranscodees > 1 ? 's' : ''} non JPEG (PNG, WebP, AVIF, GIF…) ou désaturée${photosTranscodees > 1 ? 's' : ''} / atténuée${photosTranscodees > 1 ? 's' : ''} ${photosTranscodees > 1 ? 'sont écrites' : 'est écrite'} en pixels, sans perte (≤ 4 096 px de côté) : le PDF ne porte tels quels que les JPEG sans réglage.`
        : `${nb(photosTranscodees)} photo${photosTranscodees > 1 ? 's' : ''} (WebP, AVIF, GIF…, ou une orientation qui ne s'écrit pas dans le fichier) ${photosTranscodees > 1 ? 'sont transcodées' : 'est transcodée'} en PNG (≤ 4 096 px de côté) : peu d'éditeurs vectoriels lisent leur format d'origine.`,
      fmt.nom === 'PDF' ? `Photos écrites en pixels · ${nb(photosTranscodees)}` : `Photos transcodées en PNG · ${nb(photosTranscodees)}`,
    )
  }
  if (photosRasterisees > 0) {
    avertir(
      `${nb(photosRasterisees)} photo${photosRasterisees > 1 ? 's' : ''} DÉFORMÉE${photosRasterisees > 1 ? 'S' : ''} (Distort) ou AJUSTÉE${photosRasterisees > 1 ? 'S' : ''} (Ajustements) : ni une perspective ni un ajustement de couleur ne s'exprime en ${fmt.nom}, elle${photosRasterisees > 1 ? 's sont' : ' est'} rastérisée${photosRasterisees > 1 ? 's' : ''} telle${photosRasterisees > 1 ? 's' : ''} qu'à l'écran, au double de la densité du cadre (4 096 px de côté au plus).`,
      `Photos déformées rastérisées · ${nb(photosRasterisees)}`,
    )
  }
  if ((inv.photosBicubiques ?? 0) > 0) {
    avertir(
      `${nb(inv.photosBicubiques ?? 0)} photo${(inv.photosBicubiques ?? 0) > 1 ? 's' : ''} au filtre Bicubique : le ${fmt.nom} n'a pas ce lissage — lissage des photos laissé au lecteur.`,
      `Lissage des photos laissé au lecteur · ${nb(inv.photosBicubiques ?? 0)}`,
    )
  }
  const reduites = inv.photosReduites ?? []
  if (reduites.length > 0) {
    avertir(
      `${reduites.join(', ')} ${reduites.length > 1 ? 'réduites' : 'réduite'} au double de la densité du cadre : à pleine taille, le ${fmt.nom} dépasserait son budget de ${mo(fmt.budget)}.`,
      `Photos réduites · ${nb(reduites.length)}`,
    )
  }
  const cmjn = inv.photosCmjn ?? []
  if (cmjn.length > 0) {
    avertir(
      `${cmjn.map((n) => `« ${n} »`).join(', ')} ${cmjn.length > 1 ? 'sont' : 'est'} en CMJN — le ${fmt.nom} ne ${cmjn.length > 1 ? 'les ' : "l'"}écrit pas encore ; exportez en PNG ou en SVG.`,
      `Photos CMJN absentes · ${nb(cmjn.length)}`,
    )
  }
  const nonPreparees = inv.photosNonPreparees ?? 0
  if (nonPreparees > 0) {
    avertir(
      `${nb(nonPreparees)} photo${nonPreparees > 1 ? 's' : ''} posée${nonPreparees > 1 ? 's' : ''} ou modifiée${nonPreparees > 1 ? 's' : ''} pendant la préparation — absente${nonPreparees > 1 ? 's' : ''} du ${fmt.nom}, réessayez l'export.`,
      `Photos absentes (modifiées pendant la préparation) · ${nb(nonPreparees)}`,
    )
  }
  if (photosProfondes > 0) {
    avertir(
      `${nb(photosProfondes)} photo${photosProfondes > 1 ? 's' : ''} d'un étage PROFOND du zoom ${photosProfondes > 1 ? 'manqueront' : 'manquera'} au ${fmt.nom} : le fichier ne sait pas encore placer ce qui vit sous la racine. L'export PNG les rend.`,
      `Photos profondes absentes · ${nb(photosProfondes)}`,
    )
  }
  const traitsProfonds = inv.traitsProfonds ?? 0
  if (traitsProfonds > 0) {
    avertir(
      `${nb(traitsProfonds)} trait${traitsProfonds > 1 ? 's' : ''} d'un étage PROFOND du zoom ${traitsProfonds > 1 ? 'manqueront' : 'manquera'} au ${fmt.nom} : ce cadre se mesure à la racine. Exportez en « Vue actuelle » depuis leur étage, ou en PNG.`,
      `Traits profonds absents · ${nb(traitsProfonds)}`,
    )
  }
  if (photosManquantes > 0) {
    avertir(
      `${nb(photosManquantes)} photo${photosManquantes > 1 ? 's' : ''} dont l'original est introuvable ${photosManquantes > 1 ? 'manqueront' : 'manquera'} au ${fmt.nom}.`,
      `Photos introuvables · ${nb(photosManquantes)}`,
    )
  }
  if (inv.images > 0) {
    avertir(
      `${nb(inv.images)} image${inv.images > 1 ? 's' : ''} ${inv.images > 1 ? 'manqueront' : 'manquera'} au ${fmt.nom} : ce chemin d'export ne les a pas préparées.`,
      `Images absentes · ${nb(inv.images)}`,
    )
  }
  if (inv.opacitesGroupe.length > 0) {
    avertir(
      `Opacité de calque appliquée TRAIT PAR TRAIT (${inv.opacitesGroupe.join(', ')}) : là où deux traits d'un même calque se recouvrent, le fichier sera plus dense que l'écran.`,
      `Recouvrements plus denses · ${inv.opacitesGroupe.length} calque(s)`,
    )
  }
  const large = inv.fenetresEnAttente > 0
  const refus =
    traits === 0 && photos === 0 && inv.aplats === 0
      ? 'Rien à exporter — aucune encre visible dans le document'
      : octets > fmt.budget && !large
        ? `Ce ${fmt.nom} ferait environ ${mo(octets)} (${nb(traits)} traits, ${nb(points)} points de tracé${inv.aplats > 0 ? `, ${nb(inv.aplats)} aplats` : ''}) — au-delà du budget de ${mo(fmt.budget)}. ${fmt.sortie}`
        : null
  const calcul = traits + photos + inv.aplats > 0 && large && octets > fmt.budget
  const lecture =
    refus ??
    (calcul
      ? `Calcul du devis… (${nb(inv.fenetresEnAttente)} traits à compter) — l'export attendra son résultat. ${fmt.hypothese}`
      : `${large ? '≈ au plus' : '≈'} ${mo(octets)} — ${nb(traits)} traits, ${nb(points)} points de tracé${inv.aplats > 0 ? `, ${nb(inv.aplats)} aplats` : ''}.${large ? ' Estimation large, en cours de calcul.' : ''} ${fmt.hypothese}`)
  const lecturesUi = [
    calcul ? '⏳ Calcul du devis…' : large ? `≈ au plus ${mo(octets)} (estimation large)` : `≈ ${mo(octets)} estimés`,
    `${nb(traits)} traits · ${nb(points)} points${inv.aplats > 0 ? ` · ${nb(inv.aplats)} aplats` : ''}`,
  ]
  if (refus !== null) {
    lecturesUi.push(traits + photos + inv.aplats === 0 ? `⚠ Aucune encre exportable en ${fmt.nom}` : `⚠ Budget dépassé · maximum ${mo(fmt.budget)}`)
    lecturesUi.push('⚠ Choisir PNG ou Vue actuelle')
  }
  lecturesUi.push(...pertes)
  return { traits, points, octets, refus, large, calcul, avertissements: av, lecture, lecturesUi }
}
