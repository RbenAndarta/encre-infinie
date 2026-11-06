import { Container, type RenderContainer } from 'pixi.js'
import { Chunk, packColor, type ChunkSlot } from './chunks'
import type { StrokeRec } from './types'
/**
 * LA VUE QUE CE CHAMP CONSOMME (zoom ∞, phase 2, T2a).
 *
 * Le champ de chunks ne veut pas « la caméra » : il veut un RAPPORT
 * écran/monde et une origine, **dans le référentiel des traits qu'il range**.
 * Tant que tout le document vivait à la racine, les deux étaient le même objet ;
 * ils cessent de l'être dès qu'un trait naît à un autre nœud.
 *
 * Ce type ne fait donc qu'UNE chose : rendre la dépendance **structurelle** au
 * lieu de nominale. `Camera` le satisfait tel quel — tous les appels existants
 * passent inchangés, au bit — et T2b pourra passer la vue d'un nœud sans qu'une
 * seule ligne d'ici ne bouge.
 *
 * ⚠️ `viewW/viewH/angle/cosA/sinA` sont des grandeurs d'ÉCRAN : elles ne
 * dépendent d'aucun nœud et ne se composent pas. Seuls `x`, `y`, `zoom` (et les
 * deux projections qui les emploient) changent de référentiel — c'est
 * exactement la frontière de la leçon n°50 appliquée à ce fichier.
 *
 * Conséquence mesurable de ce type : **ce fichier n'importe plus `Camera` du
 * tout.** Une zone minée du projet (routage, recuisson, ordre) qui cesse de
 * connaître la caméra, c'est une dépendance de moins par laquelle un
 * référentiel peut fuir.
 */
export interface VueCamera {
  readonly x: number
  readonly y: number
  readonly zoom: number
  readonly viewW: number
  readonly viewH: number
  readonly angle: number
  readonly cosA: number
  readonly sinA: number
  worldToScreenX(wx: number, wy: number): number
  worldToScreenY(wx: number, wy: number): number
}
import type { StrokeGeometry } from './tessellate'
import { ORDER_UNIT, ereDe, plancherSous, plancherVerrouDe, rangSous, sortIdsByOrder } from './order'
import { marqueurStencil, marqueursInertes } from './stencilere'

/**
 * Gestion des chunks (tranches A+B+D, docs/moteur-millions.md §2) : traits
 * OPAQUES groupés par cellule spatiale à leur échelle ; traits TRANSLUCIDES
 * dans un FLUX ordonné par `order`, dessiné après l'opaque.
 *
 * MOTEUR-ORDRE : dans tout ce fichier, l'empilement est piloté par
 * `StrokeRec.order`, JAMAIS par l'`id` — qui n'est plus qu'une identité
 * (index `strokes[]`, clef de slot). Un morceau découpé porte un id neuf et
 * un `order` hérité de son parent : les deux ne sont plus co-monotones.
 *
 * INVARIANT D'ORDRE (leçons n°40-41) : le depth buffer n'assure l'empilement
 * que pour l'OPAQUE — les translucides blendent dans l'ordre de DESSIN. Donc :
 * - opaque → cellules spatiales, ordre de dessin quelconque (depth), culling
 *   par grille ;
 * - translucide → cellule « T » unique : chunks aux plages d'`order`
 *   CONTIGUËS (zIndex = `order` max), dessin en ordre d'empilement PAR
 *   CONSTRUCTION, y compris entre zones éloignées ; découpe par
 *   niveau/distance (précision des coordonnées locales) ; culling par bbox ;
 * - opaque↔translucide : le depth tranche dans les deux sens (l'opaque plus
 *   récent recouvre, le plus ancien est recouvert) ;
 * - une insertion « en retard » (remplissage différé, undo) marque la
 *   cellule désordonnée → recuite en priorité douce, triée par `order`.
 * Budget : recuisson en tranches budgétées PAR LE TEMPS dans des chunks de
 * coulisse (l'ancien reste affiché, bascule atomique — leçon n°13).
 */

const CELL = 2048
const MAX_STROKES_PER_CHUNK = 256
/** Clef de la cellule-flux des translucides. */
const STREAM = 'T'
/** Distance max (en unités de cellule) entre l'ancre d'un chunk du flux et
 * l'origine d'un trait : au-delà, nouveau chunk (précision des f32 locaux). */
const STREAM_DIST = CELL * 2
/** Bande de zIndex du flux translucide : TOUJOURS dessiné après l'opaque —
 * un opaque ancien dessiné après un translucide récent serait rejeté par le
 * depth au lieu d'être glacé. L'opaque d'abord, le depth tranche le reste. */
const STREAM_Z = 1 << 30
/** Bande de zIndex de la GOMME PIXEL : TOUJOURS dessinée en PREMIER — un
 * effacement par profondeur n'agit que sur ce qui se dessine APRÈS lui.
 * Sa profondeur posée d'entrée : l'ancien est rejeté (effacé), le plus
 * récent (profondeur plus proche) repasse par-dessus. Ordre de rendu par
 * calque : gomme → cellules opaques → flux translucide. */
const ERASE_Z = -(1 << 30)
/** Taille max (en traits) d'un SEGMENT de recuisson du flux : la cellule
 * « T » agrège tout le document — sans segmentation, le tri à l'ouverture
 * et la bascule seraient O(tous les translucides) dans une frame. Les
 * chaînes de recouvrement d'ids sont toujours incluses en entier (l'ordre
 * ne se répare qu'ensemble). */
const STREAM_SEGMENT = 4096

/**
 * LES ÈRES D'UN CALQUE À PLANCHERS (constat A40, cf. `ereDe` dans `order.ts`).
 *
 * Une bande de gomme à plancher `p` ne mord que l'encre d'`order` ≥ p : tout ce
 * qui est sous `p` doit être DESSINÉ AVANT elle — la profondeur seule ne sait pas
 * le dire. Le champ range donc chaque entrée dans l'ère de ses traits : la clef
 * d'une entrée d'ère `p` > 0 est préfixée de `p|` (une cellule, une bande, un
 * flux par ère : aucun chunk n'enjambe un plancher, et la recuisson, qui travaille
 * clef par clef, ne mélange jamais deux ères), et son mesh vit dans le conteneur
 * de son ère, que la SCÈNE place après tout ce qui dessine les ères d'avant
 * (`placer`, `layers.ts`) — meshes individuels compris, qui ne sont pas d'ici.
 *
 * L'ère 0 est celle d'avant la tranche, mot pour mot : clef sans préfixe,
 * `this.layer`. Un calque sans plancher n'en a pas d'autre, et son champ est
 * exactement celui d'avant (même scène, mêmes clefs, mêmes zIndex).
 *
 * Le retrait se fait PAR ID (`byStroke`), jamais par clef recalculée : l'`order`
 * est mutable (Arranger), et une ère redérivée au retrait viserait la mauvaise
 * entrée (leçon n°180, la valeur mutable).
 */
const SANS_PLANCHER: readonly number[] = []

/** L'ère portée par une clef d'entrée (0 sans préfixe). Hors chemin chaud : à
 * l'ouverture d'une recuisson. */
function ereDeCle(key: string): number {
  const i = key.indexOf('|')
  return i < 0 ? 0 : Number(key.slice(0, i))
}
/** La clef sans son préfixe d'ère — `T`, `E:…` ou une cellule opaque. */
function baseDeCle(key: string): string {
  const i = key.indexOf('|')
  return i < 0 ? key : key.slice(i + 1)
}

/**
 * ═══ LES COUPURES DU FLUX — les traits DOUX (moteur de brosses, D1) ═══
 *
 * Un trait doux ne vit pas dans un chunk : c'est un mesh individuel (le « sas »
 * du § 6 ter de `docs/moteur-brosses/spec.md`, avant les tuiles de D3′), et il
 * se mélange comme un translucide — par l'ordre de DESSIN (il n'écrit pas de
 * profondeur, ses cellules sont des carrés dont les coins ont M = 0). Il doit
 * donc être dessiné À SA PLACE dans le flux : après les translucides plus
 * anciens, avant les plus récents. `attacherDoux` le range dans le conteneur du
 * champ à `STREAM_Z + order` ; encore faut-il qu'AUCUN chunk du flux ne couvre
 * une plage d'ordres qui contient le sien — un chunk dessine toute sa plage à
 * son zIndex (son plus grand `order`), et un translucide plus ancien du même
 * chunk passerait alors PAR-DESSUS le trait doux (leçons n°40-41, la
 * contiguïté).
 *
 * D'où les coupures : l'`order` de chaque trait doux du DOCUMENT, posé à sa
 * naissance (`couperFlux`, appelé par `addStroke`) — avant que le moindre chunk
 * puisse l'enjamber, puisqu'un trait naît plus récent que tout (ou, rechargé,
 * avant tout montage). Deux lectures, et deux seulement :
 *  - `add` ne route pas un translucide vers la tête s'il y a une coupure entre
 *    elle et lui (un chunk neuf s'ouvre, comme au changement de niveau) ;
 *  - la recuisson ferme son chunk de coulisse au franchissement d'une coupure
 *    (comme au dépassement de capacité) — plages contiguës ET coupées.
 * Une insertion en retard (undo) passe toujours par le drapeau `disordered`, que
 * la recuisson répare en coupant : aucune nouvelle voie de recuisson, donc
 * aucune boucle possible (leçon n°33) — les coupures ne font que FERMER des
 * chunks plus tôt.
 *
 * ⚠️ `order` EST MUTABLE, et les coupures le suivent sur ses TROIS écrivains
 * (garde D1, mesuré : un Aérographe « Reculé » sous trois surligneurs fondait le
 * flux en un seul chunk, deux surligneurs PLUS ANCIENS peints par-dessus lui,
 * sans désordre détecté, donc pour toujours) :
 *  - ARRANGER (`appliquerOrdres`, main.ts — barre, ⌘[ ⌘], et leur ⌘Z) : le
 *    nouvel `order` d'un trait doux est coupé (`couperFlux`), et les chunks du
 *    flux qui l'enjambent DÉJÀ sont marqués désordonnés (`coupeRecue`) — la
 *    recuisson les refend ;
 *  - la COMPACTION des ordres (`compresserOrdres`) : les coupures sont
 *    RECONSTRUITES sur les ordres compactés (`refaireCoupesFlux`) ;
 *  - le document VIDÉ (`viderDocument`) : remises à zéro — les coupures d'un
 *    document ne fragmentent pas le suivant (leçon n°51).
 * Et la lecture tolère les bornes PÉRIMÉES : `remove` ne rabaisse pas le
 * `lastOrder` d'un chunk, qui peut donc valoir l'`order` qu'un trait doux vient
 * de prendre — d'où `coupeEntre` INCLUSIVE à gauche.
 *
 * PARTAGÉES par tous les champs (tous calques, tous nœuds) : un trait doux qui
 * change de calque garde sa coupure où qu'il aille, et une coupure dans un champ
 * qui n'a pas ce trait ne fait qu'ouvrir un chunk de plus (sans effet visible).
 * Jamais retirées en session : un trait doux effacé peut revenir par ⌘Z, et une
 * coupure périmée (l'`order` a changé de main) ne coûte qu'un chunk de plus.
 * Triées, sans doublon ; lues par dichotomie (O(log n) par trait routé).
 */
const coupesFlux: number[] = []

/** Enregistre l'`order` d'un trait doux (idempotent). Hors chemin chaud : une fois par trait posé. */
export function couperFlux(order: number): void {
  let lo = 0
  let hi = coupesFlux.length
  while (lo < hi) {
    const mi = (lo + hi) >> 1
    if (coupesFlux[mi]! < order) lo = mi + 1
    else hi = mi
  }
  if (coupesFlux[lo] !== order) coupesFlux.splice(lo, 0, order)
}

/** Le document a-t-il JAMAIS porté un trait doux ? (Une coupure naît avec chaque
 * trait doux et ne part qu'au vidage du document.) Faux : aucun objet n'est
 * doux — l'ouverture d'une place (pot de peinture T4) s'épargne alors le test
 * par objet. */
export function aDesCoupesFlux(): boolean {
  return coupesFlux.length > 0
}

/**
 * Les coupures RECONSTRUITES sur les ordres donnés (ceux des traits doux, après
 * une compaction), ou remises à zéro (liste vide : document vidé).
 */
export function refaireCoupesFlux(ordres: readonly number[]): void {
  coupesFlux.length = 0
  for (const o of ordres) coupesFlux.push(o)
  coupesFlux.sort((a, b) => a - b)
  let k = 0
  for (let i = 0; i < coupesFlux.length; i++) if (i === 0 || coupesFlux[i] !== coupesFlux[k - 1]) coupesFlux[k++] = coupesFlux[i]!
  coupesFlux.length = k
}

/**
 * Une coupure `c` avec `a ≤ c < b` ? Faux si a ≥ b. INCLUSIVE à gauche : `a`
 * est un `lastOrder` de chunk, qui peut être PÉRIMÉ (le trait qui le portait a
 * été retiré, `remove` ne le rabaisse pas) et valoir l'`order` qu'un trait doux
 * vient de prendre. Une coupure périmée égale à `a` ne coûte qu'un chunk de plus.
 */
function coupeEntre(a: number, b: number): boolean {
  return coupeDans(coupesFlux, a, b)
}

/** La règle de `coupeEntre` sur une liste TRIÉE quelconque (doublons admis) —
 * les coupures du document ou celles des traits hors champ d'un champ (A69). */
function coupeDans(coupes: readonly number[], a: number, b: number): boolean {
  if (coupes.length === 0 || !(a < b)) return false
  let lo = 0
  let hi = coupes.length
  while (lo < hi) {
    const mi = (lo + hi) >> 1
    if (coupes[mi]! < a) lo = mi + 1
    else hi = mi
  }
  return lo < coupes.length && coupes[lo]! < b
}

/** Rang d'insertion de `v` dans une liste triée (premier élément ≥ v). */
function rangDans(liste: readonly number[], v: number): number {
  let lo = 0
  let hi = liste.length
  while (lo < hi) {
    const mi = (lo + hi) >> 1
    if (liste[mi]! < v) lo = mi + 1
    else hi = mi
  }
  return lo
}

/**
 * LES CHAMPS QUI ONT UNE FENTE À FAIRE (A69, cf. `ChunkField.attacherFlux`) — vidé
 * par `fendreEnAttente`, que la boucle appelle UNE fois par frame, après tout ce
 * qui pose des meshes et avant le rendu ; `layout` fait aussi celles de son champ
 * (les rendus hors boucle — export — passent par lui).
 */
const champsAFendre = new Set<ChunkField>()

/** Le plus petit et le plus grand `order` d'un groupe non vide (`fendre`). */
function bornesOrdre(g: readonly { order: number }[]): [number, number] {
  let a = Infinity
  let b = -Infinity
  for (const x of g) {
    if (x.order < a) a = x.order
    if (x.order > b) b = x.order
  }
  return [a, b]
}

/** Fait toutes les fentes en attente (A69). Un test de taille sinon. */
export function fendreEnAttente(): void {
  if (champsAFendre.size === 0) return
  for (const f of champsAFendre) f.fendreTout()
  champsAFendre.clear()
}

interface ChunkEntry {
  chunk: Chunk
  cellKey: string
  /** L'ère de ses traits (A40) — 0 hors calque à planchers. */
  ere: number
  level: number
  wx: number
  wy: number
  scale: number
  ox: number
  oy: number
  slots: Map<number, ChunkSlot>
  /** Bornes d'ids APPROXIMATIVES (jamais resserrées à la suppression) —
   * contrôle de contiguïté en O(chunks), jamais O(traits). */
  firstOrder: number
  lastOrder: number
  /** Un id inséré « en retard » : l'ordre de dessin ≠ ordre de création. */
  disordered: boolean
  /** Chunk de traits ALPHA-LOCKED : blend (DST_ALPHA, 1−αs), pas
   * d'écriture de profondeur (un tracé masqué invisible ne doit jamais
   * occulter un tracé futur). Homogène par chunk. */
  locked: boolean
  /** Le PLANCHER DE VERROU de ses traits (A62) — 0 pour des verrous natifs ou un
   * chunk non verrouillé. Homogène par chunk, comme `locked`. */
  pv: number
  /** Les deux marqueurs de stencil qui l'ENCADRENT (A62, `stencilere.ts`) :
   * TESTER son plancher avant lui, rendre l'ENCRE de son ère après — `null` hors
   * calque à plancher de verrou, ou sur un chunk non verrouillé. */
  marques: [RenderContainer, RenderContainer] | null
  /** Retirée de la scène (bascule, purge) — invalide le cache de tête. */
  dead: boolean
  /** détail (zoom apparent) utilisé à la dernière cuisson */
  tessDetail: number
  /** BBox monde des traits (flux uniquement — culling par bbox). */
  bx0: number
  by0: number
  bx1: number
  by1: number
}

/** Recuisson d'une CELLULE en tranches (spatiale ou flux) : les chunks de
 * coulisse se remplissent sur plusieurs frames pendant que les anciens
 * restent affichés (leçon n°13), puis bascule atomique. */
interface FreshChunk {
  chunk: Chunk
  slots: Map<number, ChunkSlot>
  firstOrder: number
  lastOrder: number
  level: number
  scale: number
  ox: number
  oy: number
  locked: boolean
  pv: number
  bx0: number
  by0: number
  bx1: number
  by1: number
}

interface RebakeJob {
  cellKey: string
  /** Lus sur la clef À L'OUVERTURE, une fois (A40) : l'ère de la cellule, et ce
   * qu'elle est sans son préfixe — le flux, une bande de gomme, ou l'opaque. */
  ere: number
  flux: boolean
  gomme: boolean
  /** Chunks du SEGMENT au démarrage du job (seuls eux seront remplacés —
   * une entrée créée PENDANT le job survit à la bascule). */
  snapshot: ChunkEntry[]
  /** Appartenance O(1) (routage d'add() et bascule). */
  snapshotSet: Set<ChunkEntry>
  freshDone: FreshChunk[]
  fresh: FreshChunk | null
  ids: number[]
  births: Map<number, number>
  cursor: number
  desired: number
  baseVcap: number
  baseIcap: number
}

export class ChunkField {
  readonly layer = new Container()
  private entries = new Map<string, ChunkEntry[]>()
  private byStroke = new Map<number, { entry: ChunkEntry; slot: ChunkSlot }>()
  /** Chunk de tête par cellule (routage O(1) en fin de trait — revue
   * hot-path) ; invalidé par le drapeau `dead` des entrées retirées. */
  private topCache = new Map<string, ChunkEntry>()
  private job: RebakeJob | null = null
  /** Derniers paramètres caméra vus par layout() : un chunk créé APRÈS le
   * layout de la frame est positionné immédiatement avec eux (sinon il
   * serait rendu une frame au transform par défaut — leçon n°9/34). */
  private camZoom = 0
  private camX = 0
  private camY = 0
  private camW = 0
  private camH = 0
  /** Angle du canevas de la même frame (T22) : il fait partie des « derniers
   * paramètres caméra » au même titre que le zoom — un chunk né entre deux
   * layouts sous canevas tourné doit naître tourné, pas droit. */
  private camAngle = 0
  private camCos = 1
  private camSin = 0
  /** Les conteneurs des ères > 0 (A40), nés à la demande — vide hors calque à
   * planchers. Leur visibilité SUIT celle de `layer` (`afficher`). */
  private eres = new Map<number, Container>()
  /**
   * ═══ LES COUPURES DES TRAITS HORS CHAMP (A69) ═══
   *
   * Un translucide sous LOUPE ou en GLISSEMENT quitte ce champ pour un mesh
   * individuel, rangé À SA PLACE dans le flux (`attacherFlux`) : après les
   * translucides plus anciens, avant les plus récents — exactement le contrat du
   * trait doux (cf. `coupesFlux`). Aucun chunk ne doit donc enjamber son `order`
   * tant que le mesh est là : ceux qui l'enjambent sont FENDUS avant le rendu de
   * la frame (`fendreEnAttente`, `fendre`), et la coupure, lue aux deux mêmes
   * sites que celles des traits doux (routage d'`add`, fermeture de la
   * recuisson), empêche qu'on les recolle. À la différence des traits doux, elle
   * est RETIRÉE quand le mesh
   * s'en va (`oublierHors`) : un trait qui a glissé une fois ne fragmente pas le
   * flux pour la session. Oubliée ou périmée, elle ne coûte qu'un chunk de plus.
   *
   * `horsChamp` : id → `order` enregistré (l'`order` est mutable — Arranger —, le
   * retrait relit celui-ci). `coupesHors` : les mêmes, triés, doublons admis
   * (deux morceaux d'une découpe partagent leur `order`).
   */
  private horsChamp = new Map<number, number>()
  private coupesHors: number[] = []
  /**
   * A89b (garde) — LE GROUPE DE RENDU : l'hôte et les champs qu'il héberge,
   * triés ensemble dans les mêmes conteneurs. Une coupure hors champ y est donc
   * l'affaire de TOUS : un chunk du flux de l'hôte (ou d'un nœud frère) qui
   * enjambe l'`order` d'un mesh rangé par un champ de nœud serait dessiné après
   * lui, et ses translucides plus anciens rejetés sous lui (A69 entre nœuds).
   * Le champ hébergé PARTAGE donc `horsChamp` et `coupesHors` de son hôte (les
   * mêmes objets : un seul écrivain, n°66), et chaque coupure posée ou rendue
   * marque à fendre / à recoller CHAQUE champ du groupe. `[this]` hors
   * hébergement : le champ d'avant au bit.
   */
  private groupe: ChunkField[] = [this]

  constructor(
    private strokes: StrokeRec[],
    private tessellate: (s: StrokeRec, detail: number) => StrokeGeometry,
    /** Les planchers du calque (A40) : le tableau du `LayerStack`, PARTAGÉ et tenu
     * à jour par lui (trié, sans doublon) — ce champ ne fait que le lire. */
    private planchers: readonly number[] = SANS_PLANCHER,
    /** Range le conteneur d'une ère > 0 à sa place dans la scène du calque. */
    private placer: ((ere: number, c: Container) => void) | null = null,
    /** Les planchers de VERROU du calque (A62) — le tableau du `LayerStack`,
     * PARTAGÉ comme `planchers`. Vide : aucun marqueur de stencil, le champ
     * d'avant au bit. */
    private planchersVerrou: readonly number[] = SANS_PLANCHER,
    /**
     * A89b — L'HÔTE DE RENDU d'un champ de NŒUD : le champ RACINE de son calque.
     * Tout ce que ce champ pose dans la scène (chunks, meshes hors champ, doux,
     * marqueurs de chunk) va dans les conteneurs de l'hôte (`conteneur`), triés
     * par le MÊME zIndex que les siens — bandes de gomme, puis opaque, puis flux,
     * tous nœuds confondus. L'ordre de rendu ne dépend plus du champ où un objet
     * est rangé, mais de son `order` : un seul écrivain de l'empilement (n°66).
     * `null` pour le champ racine (et celui du rejeu) : le champ d'avant au bit.
     */
    private hote: ChunkField | null = null,
    /** CONTRE-PREUVE de `banc:ordre-champs` (cas C) : hébergé, mais coupures
     * gardées dans le champ — le défaut que la garde a trouvé. */
    coupesLocales = false,
  ) {
    this.layer.sortableChildren = true
    if (hote !== null && !coupesLocales) {
      this.horsChamp = hote.horsChamp
      this.coupesHors = hote.coupesHors
      hote.groupe.push(this)
      this.groupe = hote.groupe
    }
  }

  /** Ce conteneur est-il l'un des miens (ère 0 ou ère > 0) ? Lu par un champ
   * hébergé sur son hôte (`aDuContenu`) — hors chemin chaud. */
  private estMonConteneur(c: Container | null): boolean {
    if (c === null) return false
    if (c === this.layer) return true
    if (this.eres.size === 0) return false
    for (const e of this.eres.values()) if (e === c) return true
    return false
  }

  /** Un mesh rangé par ce champ hébergé y vit-il encore ? Démonté, détruit, ou
   * re-rangé AILLEURS (le conteneur des meshes, un autre calque) : non. */
  private attacheVivante(m: Container): boolean {
    return !m.destroyed && this.hote !== null && this.hote.estMonConteneur(m.parent)
  }

  /** Le conteneur où vit l'ère 0 de ce champ — le sien, ou celui de son hôte
   * (A89b). Lu par les sondes de banc (« la maille est-elle au champ ? »). */
  get conteneurRendu(): Container {
    return (this.hote ?? this).layer
  }

  /**
   * LES MESHES QU'UN CHAMP HÉBERGÉ A RANGÉS chez son hôte (A89b) : `aDuContenu`
   * ne peut plus lire son propre conteneur, vide. Un mesh démonté (parent nul)
   * ou détruit est oublié à la lecture suivante. `null` hors hébergement : le
   * champ racine ne paie rien.
   */
  private attaches: Set<Container> | null = null
  private seuilBalayage = 64

  private noterAttache(mesh: Container): void {
    if (this.hote === null) return
    const a = (this.attaches ??= new Set())
    // BORNÉ ICI AUSSI : `aDuContenu` n'est pas lu à chaque frame (`sceneDrawable`
    // s'arrête au champ racine, qui a du contenu), et une loupe retessellée pose un
    // mesh NEUF — sans balayage à l'écriture, les morts s'accumuleraient. Seuil
    // doublé sur les vivants : O(1) amorti.
    if (a.size >= this.seuilBalayage) {
      for (const m of a) if (!this.attacheVivante(m)) a.delete(m)
      this.seuilBalayage = Math.max(64, 2 * a.size)
    }
    a.add(mesh)
  }

  /**
   * LES MARQUEURS DE STENCIL D'UN CONTENEUR D'ÈRE (A62) : NEUTRE en tête (les
   * bandes de gomme, d'abord dessinées, ne marquent rien), ENCRE après elles
   * (l'opaque, le flux, les meshes doux ou hors champ écrivent le rang de l'ère).
   */
  private marquesEre = new Map<number, [RenderContainer, RenderContainer]>()

  /** Le calque porte-t-il un plancher de verrou ? (sinon : aucun marqueur) */
  private get verrouille(): boolean {
    return this.planchersVerrou.length > 0
  }

  /**
   * ARME les marqueurs du champ — conteneurs d'ère et chunks verrouillés —
   * quand son calque reçoit son premier plancher de verrou (`LayerStack`), ou en
   * reçoit un de plus (idempotent : seuls les manquants naissent). Hors chemin
   * chaud : une fois par plancher posé.
   */
  armerVerrous(): void {
    if (!this.verrouille) return
    // Hébergé (A89b) : ses conteneurs sont ceux de l'hôte, armés par lui.
    if (this.hote === null) {
      this.armerEre(0, this.layer)
      for (const [ere, c] of this.eres) this.armerEre(ere, c)
    }
    for (const list of this.entries.values()) for (const e of list) this.armerEntree(e)
  }

  /**
   * DÉSARME le champ (B3) : son calque n'a plus de plancher de verrou (une
   * compaction les a tous emportés, `refairePlanchers`) — tous ses marqueurs
   * partent, le champ redevient celui d'avant au bit.
   */
  desarmerVerrous(): void {
    for (const [neutre, encre] of this.marquesEre.values()) {
      neutre.removeFromParent()
      neutre.destroy()
      encre.removeFromParent()
      encre.destroy()
    }
    this.marquesEre.clear()
    for (const list of this.entries.values()) for (const e of list) this.retirerMarques(e)
  }

  private armerEre(ere: number, c: Container): void {
    if (!this.verrouille || this.marquesEre.has(ere)) return
    const neutre = marqueurStencil('neutre', () => 0)
    neutre.zIndex = ERASE_Z - 1
    const encre = marqueurStencil('encre', () => rangSous(this.planchers, ere))
    // Après les bandes (ERASE_Z + order < 0), avant l'opaque (zIndex = order ≥ 0).
    encre.zIndex = -0.5
    c.addChild(neutre, encre)
    this.marquesEre.set(ere, [neutre, encre])
  }

  /** Les deux marqueurs d'un chunk VERROUILLÉ (cf. `ChunkEntry.marques`). Tout
   * chunk verrouillé d'un calque à planchers de verrou en porte — natif compris
   * (plancher 0 : il passe partout, mais ne marque pas). */
  private armerEntree(e: ChunkEntry): void {
    if (!this.verrouille || !e.locked || e.dead) return
    if (e.marques === null) {
      const tester = marqueurStencil('tester', () => rangSous(this.planchers, e.pv))
      const encre = marqueurStencil('encre', () => rangSous(this.planchers, e.ere))
      this.conteneur(e.ere).addChild(tester, encre)
      e.marques = [tester, encre]
    }
    this.suivreMarques(e)
  }

  /**
   * LE SEUL ÉCRIVAIN de la place des marqueurs d'un chunk : à ±⅛ de créneau de
   * son zIndex (`STREAM_Z + lastOrder`). Les chunks du flux portent des plages
   * d'`order` CONTIGUËS et des zIndex multiples d'un créneau (`ORDER_UNIT`) ; les
   * meshes doux et hors champ sont à +½ créneau : rien d'autre ne tombe entre un
   * marqueur et son chunk. Rappelé à chaque changement du zIndex du chunk.
   */
  private suivreMarques(e: ChunkEntry): void {
    if (e.marques === null) return
    const z = e.chunk.mesh.zIndex
    e.marques[0].zIndex = z - 0.125 / ORDER_UNIT
    e.marques[1].zIndex = z + 0.125 / ORDER_UNIT
  }

  private retirerMarques(e: ChunkEntry): void {
    if (e.marques === null) return
    for (const m of e.marques) {
      m.removeFromParent()
      m.destroy()
    }
    e.marques = null
  }

  /** Le conteneur de l'ère `ere` : `layer` pour l'ère 0, sinon le sien, créé et
   * placé par la scène au premier besoin. */
  private conteneur(ere: number): Container {
    if (this.hote !== null) return this.hote.conteneur(ere)
    if (ere === 0) {
      if (this.verrouille) this.armerEre(0, this.layer)
      return this.layer
    }
    let c = this.eres.get(ere)
    if (c === undefined) {
      c = new Container()
      c.sortableChildren = true
      // Né pendant le champ lointain (`setFarHidden`) : caché comme le reste.
      c.visible = this.layer.visible
      this.eres.set(ere, c)
      if (this.placer !== null) this.placer(ere, c)
      else this.layer.addChild(c) // inatteignable : sans placeur, pas de planchers
    }
    if (this.verrouille) this.armerEre(ere, c)
    return c
  }

  /**
   * VISIBILITÉ DES CHUNKS, toutes ères (A40). Le SEUL écrivain qui doit les tenir
   * ensemble : le champ lointain (`setFarHidden`) et le rejeu cachent le champ —
   * un conteneur d'ère oublié laisserait son encre à l'écran par-dessus les tuiles.
   */
  afficher(v: boolean): void {
    this.layer.visible = v
    this.afficherEres(v)
  }

  /** Les seules ères > 0 — pour le rejeu, qui retire `layer` de la scène sans
   * toucher à sa visibilité, alors que les ères restent dans la scène. */
  afficherEres(v: boolean): void {
    // Appelée à CHAQUE frame par le champ lointain (`setFarHidden`) : sans ère,
    // pas même un itérateur.
    if (this.eres.size === 0) return
    for (const c of this.eres.values()) c.visible = v
  }

  /** Y a-t-il quelque chose à dessiner, toutes ères confondues ? (par frame,
   * `sceneDrawable` : sans ère, la seule lecture d'avant). */
  aDuContenu(): boolean {
    // Hébergé (A89b) : son contenu vit chez l'hôte — ses traits cuits, et les
    // meshes qu'il y a rangés encore en scène.
    if (this.hote !== null) {
      if (this.byStroke.size > 0) return true
      if (this.attaches === null) return false
      for (const m of this.attaches) {
        if (!this.attacheVivante(m)) this.attaches.delete(m)
        else return true
      }
      return false
    }
    // Les marqueurs INERTES (stencil, couleur) ne sont pas du contenu (garde B7).
    if (contenuHorsMarqueurs(this.layer)) return true
    if (this.eres.size === 0) return false
    for (const c of this.eres.values()) if (contenuHorsMarqueurs(c)) return true
    return false
  }

  private static levelFor(drawZoom: number): number {
    return Math.max(-48, Math.min(48, Math.round(Math.log2(drawZoom))))
  }

  /** Convertit une géométrie draw-px vers l'espace du chunk. */
  private convert(
    s: StrokeRec,
    geo: StrokeGeometry,
    e: { scale: number; ox: number; oy: number },
  ): StrokeGeometry {
    const k = e.scale / s.drawZoom
    const bx = s.originX * e.scale - e.ox
    const by = s.originY * e.scale - e.oy
    const vc = geo.vertexCount
    const converted = new Float32Array(vc * 2)
    for (let i = 0; i < vc; i++) {
      converted[i * 2] = geo.positions[i * 2]! * k + bx
      converted[i * 2 + 1] = geo.positions[i * 2 + 1]! * k + by
    }
    return {
      positions: converted,
      uvs: geo.uvs,
      indices: geo.indices,
      vertexCount: vc,
      indexCount: geo.indexCount,
      /** `-1` = NON MESURÉE (cf. `StrokeGeometry.etendue`), et c'est la seule
       * valeur juste ici : un trait qui entre au champ n'est jamais clippé à la
       * fenêtre (le clip est réservé au rendu à l'écran sous loupe), et cette
       * conversion change de REPÈRE — recopier l'étendue du repère de dessin
       * dans le repère local de cellule serait un nombre sans référentiel
       * (leçon n°50). Personne ne la lit sur ce chemin. */
      etendue: -1,
    }
  }

  private makeEntry(cellKey: string, level: number, cellX: number, cellY: number, vcap: number, icap: number, detail: number, locked = false, ere = 0, pv = 0): ChunkEntry {
    const scale = 2 ** level
    // GRAIN (8.9), site 1 sur 2 de l'ancre monde d'un chunk (l'autre est
    // `openFresh`) : le chunk PORTE son affine locale → monde, celle que
    // `convert` inverse pour ranger les sommets. Une seule dérivation pour
    // l'entrée et pour l'uniforme — deux calculs du même repère, c'est la
    // divergence garantie (leçon n°66).
    const wx = (cellX * CELL) / scale
    const wy = (cellY * CELL) / scale
    const entry: ChunkEntry = {
      chunk: new Chunk(vcap, icap, wx, wy, scale),
      cellKey,
      ere,
      locked,
      pv,
      marques: null,
      level,
      wx,
      wy,
      scale,
      ox: cellX * CELL,
      oy: cellY * CELL,
      slots: new Map(),
      firstOrder: Infinity,
      lastOrder: -1,
      disordered: false,
      dead: false,
      tessDetail: detail,
      bx0: Infinity,
      by0: Infinity,
      bx1: -Infinity,
      by1: -Infinity,
    }
    // Créé après le layout de la frame courante : positionné TOUT DE SUITE
    // avec les derniers paramètres caméra (leçon n°9/34).
    if (this.camZoom > 0) {
      const sc = this.camZoom / entry.scale
      const ux = (entry.wx - this.camX) * this.camZoom
      const uy = (entry.wy - this.camY) * this.camZoom
      entry.chunk.mesh.position.set(
        ux * this.camCos - uy * this.camSin + this.camW / 2,
        ux * this.camSin + uy * this.camCos + this.camH / 2,
      )
      entry.chunk.mesh.scale.set(sc)
      entry.chunk.mesh.rotation = this.camAngle
    } else {
      entry.chunk.mesh.visible = false
    }
    if (locked) ChunkField.applyLockedState(entry.chunk)
    this.conteneur(ere).addChild(entry.chunk.mesh)
    this.armerEntree(entry)
    return entry
  }

  /** État GPU d'un chunk alpha-locked : blend custom + pas de depth write. */
  private static applyLockedState(chunk: Chunk): void {
    // 'alpha-lock' est enregistré dans blendModesMap au boot (main.ts) —
    // le pipe mesh l'applique via groupBlendMode
    ;(chunk.mesh as unknown as { blendMode: string }).blendMode = 'alpha-lock'
    chunk.mesh.state.depthMask = false
  }

  /** `fade` : montage différé (zone froide) → le trait émerge en fondu
   * (~150 ms, shader). Jamais pour un trait qui vient d'être dessiné. */
  /** Heure (performance.now) du dernier trait AJOUTÉ au champ. Les traits
   * montés en différé émergent en fondu de naissance (tramage Bayer) : une
   * capture de vignette dans cette fenêtre lit du papier et se fige en
   * « planche vide » (leçon n°54 — la n°41 appliquée aux vignettes). */
  lastAddAt = 0

  add(s: StrokeRec, geo: StrokeGeometry, detail = 1, fade = false): void {
    this.lastAddAt = performance.now()
    const level = ChunkField.levelFor(s.drawZoom)
    const scale = 2 ** level
    const cellX = Math.floor((s.originX * scale) / CELL)
    const cellY = Math.floor((s.originY * scale) / CELL)
    // Translucide OU alpha-locked → flux ordonné (leçons n°41 : le blend
    // dépend du backdrop, l'ordre de dessin = l'ordre de création) ;
    // opaque → cellule spatiale ; gomme → bande AVANT (ERASE_Z).
    const locked = s.alphaLocked && !s.erase
    // Le plancher de verrou (A62) : un chunk n'en porte qu'un (ses marqueurs).
    const pv = locked ? plancherVerrouDe(s) : 0
    const translucent = (s.alpha < 1 || locked) && !s.erase
    const base = s.erase
      ? `E:${level}:${cellX}:${cellY}`
      : translucent
        ? STREAM
        : `${level}:${cellX}:${cellY}`
    // L'ÈRE (A40) : 0 — et la clef d'avant, à l'identique — hors calque à
    // planchers ; sinon la clef porte son ère et l'entrée vit dans son conteneur.
    const ere = ereDe(this.planchers, s)
    const key = ere === 0 ? base : `${ere}|${base}`

    let list = this.entries.get(key)
    if (!list) {
      list = []
      this.entries.set(key, list)
    }
    // ROUTAGE : uniquement le chunk de TÊTE (plus grand lastOrder) — insérer
    // dans un chunk ancien qui a de la place détruirait l'ordre de dessin
    // inter-chunks (leçon n°40). Cache de tête O(1) (fin de trait = chemin
    // sensible) ; re-scan uniquement si la tête est morte/inconnue/du
    // snapshot d'un job (un append dans le snapshot serait perdu à la
    // bascule — les entrées nées pendant le job restent routables). Flux :
    // la tête doit aussi partager le niveau du trait et rester proche de
    // son ancre (précision des coordonnées locales f32).
    let entry: ChunkEntry | undefined
    {
      const snap = this.job && this.job.cellKey === key ? this.job.snapshotSet : null
      let top = this.topCache.get(key)
      if (!top || top.dead || (snap && snap.has(top))) {
        top = undefined
        for (const e of list) {
          if (e.dead || (snap && snap.has(e))) continue
          if (!top || e.lastOrder > top.lastOrder) top = e
        }
      }
      if (
        top &&
        top.slots.size < MAX_STROKES_PER_CHUNK &&
        top.chunk.canFit(geo) &&
        top.locked === locked &&
        top.pv === pv &&
        (!translucent ||
          (top.level === level &&
            Math.abs(s.originX * scale - top.ox) < STREAM_DIST &&
            Math.abs(s.originY * scale - top.oy) < STREAM_DIST &&
            // Un trait DOUX — ou un translucide hors champ (A69) — entre la tête
            // et ce trait : chunk neuf (cf. `coupesFlux`, `coupesHors`).
            !coupeEntre(top.lastOrder, s.order) &&
            !coupeDans(this.coupesHors, top.lastOrder, s.order)))
      ) {
        entry = top
      }
    }
    if (!entry) {
      // flux : base plus petite (les bascules de zone/niveau créent des
      // chunks frais — pas de gros minimum × alternances sur 8 Go)
      const baseV = translucent ? 1 << 11 : 1 << 13
      const baseI = translucent ? 1 << 12 : 1 << 14
      const need = Math.max(baseV, 1 << Math.ceil(Math.log2(geo.vertexCount + 1)))
      const needIdx = Math.max(baseI, 1 << Math.ceil(Math.log2(geo.indexCount + 1)))
      entry = this.makeEntry(key, level, cellX, cellY, need, needIdx, detail, locked, ere, pv)
      list.push(entry)
    }
    // NE PAS « abaisser tessDetail » ici quand `detail` est plus grossier :
    // ça a été tenté (gate 3C) et c'était une RÉGRESSION — `detail` est
    // relatif au drawZoom du TRAIT, `tessDetail` recuit est relatif à
    // l'échelle du CHUNK (écart jusqu'à ×1,414 par l'arrondi de niveau) →
    // recuisson en boucle de la cellule à chaque trait dessiné sur ~28 %
    // des zooms (leçon n°50). Le vrai correctif du « LOD menteur » (du
    // grossier cuit dans une entrée qui se prétend fine, jamais raffiné)
    // sera un drapeau `coarse` posé par les chemins de surcharge et scoré
    // par pickRebake — chantier à froid, pas d'arithmétique inter-unités.
    this.topCache.set(key, entry)
    const slot = entry.chunk.append(
      this.convert(s, geo, entry),
      // `selTint ?? color` : la couleur de RENDU, teinte de sélection comprise.
      // Elle se lit ici ET à la recuisson (`bakeStep`) — les deux seuls sites
      // qui cuisent une couleur. Posée dans un seul des deux, elle se défaisait
      // au premier changement de zoom (leçon n°66, le piège des deux
      // constructeurs d'options, rejoué sur la couleur).
      s.erase ? 0 : packColor(s.selTint ?? s.color, s.alpha),
      Chunk.depthFor(s.order),
      fade ? performance.now() / 1000 : 0,
      // GRAIN (8.9) : troisième grandeur à se lire aux DEUX sites de cuisson,
      // avec la couleur et la profondeur. Posée dans un seul des deux, elle se
      // défait au premier changement de zoom — c'est très exactement ce qui est
      // arrivé à la teinte de sélection (leçon n°66, deux constructeurs).
      // Un APLAT n'a pas de brosse : grain nul (`remplissage/spec.md` § 3.3).
      s.erase || s.forme !== undefined ? 0 : (s.brush.grain ?? 0),
    )
    // premier append de l'entrée : zIndex de bande posé INCONDITIONNELLEMENT
    // (le cliquet « < » ne s'engage jamais vers la bande négative de la
    // gomme depuis le 0 par défaut — revue hot-path : le trait id 0 était
    // ineffaçable avant recuisson)
    const firstAppend = entry.lastOrder === -1
    entry.slots.set(s.id, slot)
    this.byStroke.set(s.id, { entry, slot })
    // UNE INSERTION EN RETARD qui ENJAMBE une coupure hors champ (garde A69, C1) :
    // un trait qui sort de sa loupe, ou qu'un ⌘Z restaure, pendant que d'autres
    // loupes tiennent leurs coupures, est rangé dans la tête — dessinée APRÈS
    // leurs meshes, plus récents que lui, qui le rejetteraient jusqu'à la
    // recuisson. La fente, avant le rendu, le range du côté ancien. Le test voit
    // aussi, en fin de glissement, la coupure du trait LUI-MÊME et celles des
    // traits de la sélection pas encore rendus (`endSelectionDrag` insère chacun
    // avant de démonter son mesh, dans une même boucle synchrone) : sans effet —
    // `unmountStroke` les rend toutes avant la passe de fente (`fendre` sort sur
    // une liste vide, ou ne fend que par les coupures encore tenues). Une comparaison de plus sur le
    // chemin d'un trait neuf (jamais en retard).
    if (translucent && s.order < entry.lastOrder && coupeDans(this.coupesHors, s.order, entry.lastOrder)) {
      this.fluxAFendre.add(key)
      champsAFendre.add(this)
    }
    if (s.order < entry.firstOrder) entry.firstOrder = s.order
    if (s.order < entry.lastOrder) entry.disordered = true
    else entry.lastOrder = s.order
    const zTarget = (s.erase ? ERASE_Z : translucent ? STREAM_Z : 0) + s.order
    if (firstAppend || entry.chunk.mesh.zIndex < zTarget) {
      entry.chunk.mesh.zIndex = zTarget
      this.suivreMarques(entry)
    }
    // bbox de contenu sur TOUTES les entrées : culling pour le flux,
    // cadrage des vignettes (contentBounds) pour le reste
    if (s.wx0 < entry.bx0) entry.bx0 = s.wx0
    if (s.wy0 < entry.by0) entry.by0 = s.wy0
    if (s.wx1 > entry.bx1) entry.bx1 = s.wx1
    if (s.wy1 > entry.by1) entry.by1 = s.wy1
  }

  remove(id: number): void {
    const loc = this.byStroke.get(id)
    if (!loc) return
    if (this.job && this.job.cellKey === loc.entry.cellKey) this.cancelJob()
    loc.entry.chunk.clearSlot(loc.slot)
    loc.entry.slots.delete(id)
    this.byStroke.delete(id)
  }

  has(id: number): boolean {
    return this.byStroke.has(id)
  }

  /**
   * Range le mesh d'un APLAT SOUS LOUPE (pot de peinture, T3) dans la bande
   * OPAQUE de ce champ, à son `order` — le jumeau d'`attacherDoux` pour l'encre
   * opaque. Il y teste et y ÉCRIT la profondeur comme un chunk opaque : dessiné
   * après la bande des gommes (qui le trouent) et avant le flux (qui le glace ou
   * passe dessous selon l'`order`). L'ordre de dessin DANS la bande est
   * indifférent (le depth tranche), le zIndex ne fait que l'y ranger. Même
   * propriété que pour le trait doux : le champ n'en devient pas propriétaire.
   */
  attacherOpaque(mesh: Container, order: number): void {
    mesh.zIndex = order
    // Dans l'ère de son `order` (A40) : un aplat est de l'encre — même règle
    // qu'`attacherDoux`. Sans plancher, le conteneur de l'ère 0 est `layer`.
    this.conteneur(this.planchers.length === 0 ? 0 : plancherSous(this.planchers, order)).addChild(mesh)
    this.noterAttache(mesh)
  }

  /**
   * Range le mesh d'un trait DOUX À SA PLACE dans le flux de ce champ (D1, cf.
   * `coupesFlux`) : même conteneur que les chunks, zIndex dans la bande des
   * translucides à son `order`. Le champ n'en devient PAS propriétaire — le mesh
   * reste celui du trait (`StrokeRec.mesh`), démonté par `removeFromParent` et
   * détruit par ses propres sites, comme un mesh du conteneur des meshes.
   */
  attacherDoux(mesh: Container, order: number): void {
    // `+ ½ / ORDER_UNIT` — un DEMI-CRÉNEAU, strictement entre deux `order`
    // valides (le contrat admet des multiples de 1/1024, cf. `ORDER_UNIT`) : un
    // chunk dont le `lastOrder` PÉRIMÉ vaut cet `order` (cf. `coupesFlux`) ne
    // porte que des traits plus anciens et passe dessous, sans dépendre de
    // l'ordre d'insertion des enfants ; le chunk de l'`order` valide suivant,
    // si proche soit-il, passe dessus. (`+ 0,5` n'était sûr que pour des ordres
    // entiers : un translucide plus récent d'`order` dans ]d, d + 0,5] passait
    // SOUS le trait doux.)
    mesh.zIndex = STREAM_Z + order + 0.5 / ORDER_UNIT
    // Dans l'ère de son `order` (A40) : un trait doux est de l'encre.
    this.conteneur(this.planchers.length === 0 ? 0 : plancherSous(this.planchers, order)).addChild(mesh)
    this.noterAttache(mesh)
  }

  /**
   * Range le mesh d'un TRANSLUCIDE HORS CHAMP (loupe, glissement — A69) À SA
   * PLACE dans le flux de ce champ, comme un trait doux : zIndex dans la bande
   * des translucides, au demi-créneau de son `order` (cf. `attacherDoux`), dans
   * l'ère de son `order`. Il y TESTE et ÉCRIT sa profondeur comme un chunk du
   * flux (l'appelant le pose) : les gommes, dessinées avant, le trouent ; un
   * translucide plus récent, dessiné après, le glace au lieu de le rejeter ; ses
   * propres recouvrements sont rejetés (même `order`, même profondeur).
   *
   * Sa COUPURE est enregistrée (ou déplacée, si son `order` a changé), et le
   * flux de son ère est marqué À FENDRE : `fendreEnAttente`, avant le rendu de
   * la frame, fend les chunks qui enjambent une coupure — aucune image ne montre
   * un translucide plus ancien dessiné PAR-DESSUS lui. Le champ n'en devient pas
   * propriétaire : le mesh reste celui du trait, comme pour `attacherDoux`.
   */
  attacherFlux(mesh: Container, id: number, order: number): void {
    const ere = this.planchers.length === 0 ? 0 : plancherSous(this.planchers, order)
    const key = ere === 0 ? STREAM : `${ere}|${STREAM}`
    const avant = this.horsChamp.get(id)
    if (avant !== order) {
      if (avant !== undefined) {
        this.coupesHors.splice(rangDans(this.coupesHors, avant), 1)
        // L'ancienne place est RENDUE, comme par `oublierHors` (cf. `recoller`) —
        // dans tout le groupe de rendu (A89b).
        for (const f of this.groupe) f.relachees.push(avant)
      }
      this.coupesHors.splice(rangDans(this.coupesHors, order), 0, order)
      this.horsChamp.set(id, order)
      // Une recuisson du flux EN COURS n'est PAS annulée (leçon n°33 : un recalage
      // de loupe rend puis reprend sa coupure à chaque pas de grille — annuler
      // ici affamerait le LOD du flux pendant toute une plongée). Elle lit la
      // coupure à chaque pas ; ce qu'elle a déjà cuit à cheval dessus est refendu
      // à sa bascule (`stepRebake`).
      // Tout le groupe (A89b) : ses flux sont triés avec ce mesh.
      for (const f of this.groupe) {
        f.fluxAFendre.add(key)
        champsAFendre.add(f)
      }
    }
    mesh.zIndex = STREAM_Z + order + 0.5 / ORDER_UNIT
    this.conteneur(ere).addChild(mesh)
    this.noterAttache(mesh)
  }

  /** Le mesh hors champ du trait `id` s'en va : sa coupure aussi (A69). Sans
   * effet si le trait n'en a pas. */
  oublierHors(id: number): void {
    const o = this.horsChamp.get(id)
    if (o === undefined) return
    this.horsChamp.delete(id)
    this.coupesHors.splice(rangDans(this.coupesHors, o), 1)
    for (const f of this.groupe) {
      f.relachees.push(o)
      champsAFendre.add(f)
    }
  }

  /** Les flux de ce champ qui ont reçu une coupure hors champ neuve (A69). */
  private fluxAFendre = new Set<string>()
  /** Les `order` des coupures RENDUES depuis la dernière passe (`recoller`). */
  private relachees: number[] = []

  /** Fait les fentes en attente de CE champ (`fendreEnAttente`, `layout`) — et
   * marque d'abord les fragments que les coupures rendues séparaient. */
  fendreTout(): void {
    if (this.relachees.length > 0) this.recoller()
    if (this.fluxAFendre.size === 0) return
    for (const key of this.fluxAFendre) this.fendre(key)
    this.fluxAFendre.clear()
  }

  /**
   * LES FRAGMENTS D'UNE COUPURE RENDUE SE RECOLLENT EN UNE RECUISSON (garde A69,
   * B1). Une fente laisse un fragment par coupure ; au relâché d'une sélection
   * ENTRELACÉE, ou à la sortie d'une loupe, la coupure s'en va mais les fragments
   * restent, et le trait revient dans la TÊTE du flux (`add`), désordonné. Sans
   * rien de plus, `pickRebake` ne marque que le prédécesseur IMMÉDIAT de la tête
   * et le segment ne s'étend qu'en avant : chaque recuisson n'absorbait qu'UN
   * fragment, et le flux restait fragmenté — mesuré (`banc:opacite-zoom`, F) :
   * 160 translucides dont 80 glissés, 183 recuissons ; 1 000 dont 500, 1 884
   * recuissons, 2,8 s pendant lesquelles des glissés passent après des
   * translucides plus récents et sont rejetés sous eux, et 500 chunks au lieu de
   * 86. Ici, les deux voisins (par l'ordre) d'une coupure rendue
   * sont marqués désordonnés : les fragments consécutifs deviennent tous
   * « à refaire », et la segmentation de `pickRebake` les prend ENSEMBLE, la tête
   * comprise (bornée par `STREAM_SEGMENT`, comme toute recuisson du flux).
   *
   * BOUCLE (leçon n°33) : une coupure REPRISE depuis — un recalage de loupe rend
   * puis reprend la sienne à chaque pas de grille, dans le même appel — ou tenue
   * par un jumeau (deux morceaux d'une découpe partagent leur `order`) ne marque
   * rien. Le marquage ne naît donc que d'un geste qui rend vraiment sa place
   * (relâché, sortie de loupe, Arranger, suppression) ; la recuisson qu'il
   * déclenche ne rend aucune coupure. Hors chemin chaud : une passe par frame où
   * une coupure a été rendue, O(chunks du flux · log).
   */
  private recoller(): void {
    const r = this.relachees
    let k = 0
    for (const o of r) {
      const i = rangDans(this.coupesHors, o)
      if (!(i < this.coupesHors.length && this.coupesHors[i] === o)) r[k++] = o
    }
    r.length = k
    if (k === 0) return
    r.sort((a, b) => a - b)
    const cles = new Set<string>()
    for (const o of r) {
      const ere = this.planchers.length === 0 ? 0 : plancherSous(this.planchers, o)
      cles.add(ere === 0 ? STREAM : `${ere}|${STREAM}`)
    }
    for (const key of cles) {
      const list = this.entries.get(key)
      if (list === undefined) continue
      const vivants = list.filter((e) => !e.dead && e.slots.size > 0)
      vivants.sort((a, b) => a.lastOrder - b.lastOrder)
      for (let i = 0; i + 1 < vivants.length; i++) {
        const p = vivants[i]!
        const q = vivants[i + 1]!
        // Une coupure rendue c avec p.lastOrder ≤ c < q.firstOrder : p et q
        // n'étaient séparés que par elle.
        if (coupeDans(r, p.lastOrder, q.firstOrder)) {
          p.disordered = true
          q.disordered = true
        }
      }
    }
    r.length = 0
  }

  /**
   * FEND les chunks du flux `key` dont la plage ENJAMBE une coupure hors champ
   * (A69), par TOUTES ses coupures à la fois : les traits sont répartis par
   * intervalle entre coupures (un trait de l'`order` même d'une coupure reste
   * du côté ancien), le premier intervalle peuplé reste dans le chunk, chacun
   * des autres part dans un chunk neuf de même repère, RECOPIÉ sans tessellation
   * (`Chunk.recopier`). Plages contiguës (leçons n°40-41), zIndex = leur plus
   * grand `order`. Les bornes d'un chunk sont approximatives (jamais resserrées
   * au retrait) : elles sont RECALCULÉES ici sur ses slots, et un chunk qui
   * n'enjambait qu'en apparence est seulement resserré.
   *
   * POURQUOI EN DIFFÉRÉ ET PAR TOUTES LES COUPURES : un glissement pose ses
   * meshes un à un. Fendre à chaque pose recopiait la QUEUE du chunk à chaque
   * trait — sur une sélection entrelacée (un trait sur deux d'un chunk de 256),
   * 128 fentes successives, ~16 000 recopies de traits au premier pas du geste.
   * Ici chaque trait est recopié au plus UNE fois. Jamais une tessellation : un
   * coût de copie mémoire, à la frame qui suit le début du geste. Après elle,
   * les coupures empêchent tout recollage (routage d'`add`, recuisson) : un
   * second passage ne trouve plus rien à fendre.
   */
  private fendre(key: string): void {
    const list = this.entries.get(key)
    if (list === undefined || this.coupesHors.length === 0) return
    let touche = false
    const n = list.length
    for (let k = 0; k < n; k++) {
      const e = list[k]!
      // Un chunk VIDE (tous ses traits retirés) attend sa purge (`pickRebake`) :
      // il ne dessine rien, il n'enjambe rien.
      if (e.dead || e.slots.size === 0) continue
      // Les coupures STRICTEMENT dans la plage (bornes approximatives).
      let i0 = rangDans(this.coupesHors, e.firstOrder)
      while (i0 < this.coupesHors.length && this.coupesHors[i0]! <= e.firstOrder) i0++
      if (i0 >= this.coupesHors.length || !(this.coupesHors[i0]! < e.lastOrder)) continue
      const coupes: number[] = []
      for (let i = i0; i < this.coupesHors.length && this.coupesHors[i]! < e.lastOrder; i++) {
        const c = this.coupesHors[i]!
        if (coupes.length === 0 || coupes[coupes.length - 1] !== c) coupes.push(c)
      }
      // Répartition : intervalle g = nombre de coupures STRICTEMENT sous l'`order`.
      const groupes: { id: number; slot: ChunkSlot; order: number }[][] = []
      for (let g = 0; g <= coupes.length; g++) groupes.push([])
      for (const [id, slot] of e.slots) {
        const o = this.strokes[id]!.order
        groupes[rangDans(coupes, o)]!.push({ id, slot, order: o })
      }
      const peuples = groupes.filter((g) => g.length > 0)
      touche = true
      // Le premier intervalle peuplé RESTE (resserré) ; s'il est seul, rien ne bouge.
      const [f0, l0] = bornesOrdre(peuples[0]!)
      e.firstOrder = f0
      e.lastOrder = l0
      e.chunk.mesh.zIndex = STREAM_Z + l0
      this.suivreMarques(e)
      if (peuples.length === 1) continue
      // Un chunk du SNAPSHOT d'une recuisson en cours serait remplacé, à sa
      // bascule, par des chunks frais qui portent TOUS ses traits — ceux qu'on
      // déplace ici seraient alors dessinés deux fois. La recuisson repart d'un
      // état frais ; elle n'enjambe plus la coupure (lue à chaque pas), donc ce
      // n'arrive qu'une fois par coupure neuve.
      if (this.job && this.job.snapshotSet.has(e)) this.cancelJob()
      const vieux: ChunkSlot[] = []
      for (let g = 1; g < peuples.length; g++) {
        const groupe = peuples[g]!
        let vc = 0
        let ic = 0
        for (const x of groupe) {
          vc += x.slot.vertexCount
          ic += x.slot.indexCount
        }
        const [fg, lg] = bornesOrdre(groupe)
        const neuf: ChunkEntry = {
          // AU PLUS JUSTE, sans le plancher d'`add` (garde A69, C5) : une sélection
          // entrelacée crée des centaines de fragments à la première frame du
          // geste — ~60 Ko chacun au plancher. Un fragment peut encore recevoir un
          // trait (l'arrondi à la puissance de 2 laisse de la place, et une
          // tête-fragment prend le suivant si `canFit`) ; sinon `add` ouvre un
          // chunk neuf. Sa petite capacité n'est pas transmise à la recuisson
          // (plancher du flux, `pickRebake`).
          chunk: new Chunk(
            1 << Math.ceil(Math.log2(vc + 1)),
            1 << Math.ceil(Math.log2(ic + 1)),
            e.wx,
            e.wy,
            e.scale,
          ),
          cellKey: e.cellKey,
          ere: e.ere,
          locked: e.locked,
          pv: e.pv,
          marques: null,
          level: e.level,
          wx: e.wx,
          wy: e.wy,
          scale: e.scale,
          ox: e.ox,
          oy: e.oy,
          slots: new Map(),
          firstOrder: fg,
          lastOrder: lg,
          disordered: e.disordered,
          dead: false,
          tessDetail: e.tessDetail,
          bx0: Infinity,
          by0: Infinity,
          bx1: -Infinity,
          by1: -Infinity,
        }
        for (const { id, slot } of groupe) {
          const copie = neuf.chunk.recopier(e.chunk, slot)
          neuf.slots.set(id, copie)
          this.byStroke.set(id, { entry: neuf, slot: copie })
          e.slots.delete(id)
          vieux.push(slot)
          const s = this.strokes[id]!
          if (s.wx0 < neuf.bx0) neuf.bx0 = s.wx0
          if (s.wy0 < neuf.by0) neuf.by0 = s.wy0
          if (s.wx1 > neuf.bx1) neuf.bx1 = s.wx1
          if (s.wy1 > neuf.by1) neuf.by1 = s.wy1
        }
        neuf.chunk.televerser()
        // Même repère que le chunk fendu : son transform de la frame courante
        // (leçon n°9/34 — jamais un chunk né après le layout au transform par défaut).
        const m = neuf.chunk.mesh
        m.position.copyFrom(e.chunk.mesh.position)
        m.scale.copyFrom(e.chunk.mesh.scale)
        m.rotation = e.chunk.mesh.rotation
        m.visible = e.chunk.mesh.visible
        m.zIndex = STREAM_Z + lg
        if (neuf.locked) ChunkField.applyLockedState(neuf.chunk)
        this.conteneur(e.ere).addChild(m)
        this.armerEntree(neuf)
        list.push(neuf)
      }
      e.chunk.clearSlots(vieux)
    }
    // La tête a pu changer : le routage d'`add` la recherchera.
    if (touche) this.topCache.delete(key)
  }

  /**
   * Range le mesh d'une TUILE DE CALQUE (D3′a, `couverture/tuiles.ts`) dans le
   * flux de ce champ : APRÈS tout ce qu'elle contient — les traits d'`order` ≤
   * `kMax`, chunks du flux (zIndex = leur plus grand `order`) et meshes doux (à
   * `+ ½ / ORDER_UNIT`) —, AVANT le premier `order` valide suivant (`kMax +
   * 1 / ORDER_UNIT`, cf. `ORDER_UNIT`) : d'où `+ ¾ / ORDER_UNIT`. Aucun chunk du
   * flux n'enjambe `kMax`, qui est l'`order` d'un trait doux (`coupesFlux`).
   * Toujours l'ère 0 : un calque à planchers ne prend pas de tuiles (D3′a). Le
   * champ n'en devient pas propriétaire — le gestionnaire des tuiles le détruit.
   */
  attacherTuile(mesh: Container, kMax: number): void {
    mesh.zIndex = STREAM_Z + kMax + 0.75 / ORDER_UNIT
    this.layer.addChild(mesh)
  }

  /**
   * UNE COUPURE NOUVELLE à `order` (un trait doux ré-ordonné, Arranger) : les
   * chunks du flux de ce champ dont la plage l'ENJAMBE ont été cuits avant elle —
   * ils sont marqués désordonnés, la recuisson les refend (plages contiguës ET
   * coupées). Bornes périmées comprises : au pire une recuisson de plus, qui
   * converge (les chunks refaits ne l'enjambent plus). Hors chemin chaud.
   */
  coupeRecue(order: number): void {
    // Tout le groupe de rendu (A89b) : un chunk d'un nœud frère qui enjambe ce
    // trait doux est trié avec lui.
    for (const f of this.groupe) f.marquerEnjambants(order)
  }

  private marquerEnjambants(order: number): void {
    // Le flux de l'ère de cet `order` (A40) — ceux des autres ères ne couvrent
    // pas de plage qui le contienne.
    const ere = this.planchers.length === 0 ? 0 : plancherSous(this.planchers, order)
    const list = this.entries.get(ere === 0 ? STREAM : `${ere}|${STREAM}`)
    if (list === undefined) return
    for (const e of list) if (e.firstOrder < order && order < e.lastOrder) e.disordered = true
  }

  recolor(id: number, color: string, alpha: number): void {
    const loc = this.byStroke.get(id)
    if (!loc) return
    if (this.job && this.job.cellKey === loc.entry.cellKey) this.cancelJob()
    loc.entry.chunk.recolorSlot(loc.slot, packColor(color, alpha))
  }

  /**
   * RECOLORATION PAR LOTS (vague 9, T1 — mur n°1 du plan de vague).
   *
   * Exactement la même écriture que `recolor` ci-dessus, mais UN téléversement
   * par CHUNK touché au lieu d'un par TRAIT : `colBuf.update` pousse tout le
   * tampon utilisé (32 Ko pour un chunk plein) à chaque appel, ce qui fait de
   * `recolor` une primitive utilisable pour une poignée de traits (la teinte de
   * sélection) et inutilisable pour un calque entier — ~3,2 Go de téléversement
   * sur 100 000 traits, soit un gel de plusieurs secondes.
   *
   * `packed[i]` est la couleur GPU de `ids[i]`, déjà prémultipliée par
   * l'appelant (`packRgb`) : ce module ne décide pas de la couleur de rendu, il
   * l'écrit. Les ids inconnus du champ — trait pas encore monté, en cours de
   * déplacement, verrouillé sur un mesh — sont ignorés en silence, comme
   * `recolor` : leur couleur sera cuite au montage depuis `s.color`, qui est la
   * vérité (leçon n°66).
   *
   * Le `Set` est LOCAL et non un champ réutilisé : cette passe est appelée au
   * plus une fois par frame et par calque, et un état de lot porté par l'objet
   * serait un état transitoire de plus à démonter sur chaque sortie (leçon
   * n°49) pour une allocation qui ne se mesure pas.
   */
  recolorBatch(ids: ArrayLike<number>, packed: ArrayLike<number>, n: number): number {
    const touches = new Set<Chunk>()
    for (let i = 0; i < n; i++) {
      const loc = this.byStroke.get(ids[i]!)
      if (!loc) continue
      // Même règle que `recolor` : recolorer un trait de la cellule en recuisson
      // annule la recuisson (elle repartira d'un état frais). Le test coûte une
      // comparaison par trait et devient nul dès le premier abandon.
      if (this.job && this.job.cellKey === loc.entry.cellKey) this.cancelJob()
      loc.entry.chunk.writeSlotColor(loc.slot, packed[i]!)
      touches.add(loc.entry.chunk)
    }
    for (const c of touches) c.flushColors()
    return touches.size
  }

  /**
   * UN CRÉNEAU D'ORDRE OUVERT (pot de peinture T4, `ouvrirCreneauOrdre` dans
   * main.ts) — l'appelant vient de décaler EN BLOC les `order` du document : tout
   * `order` ≥ `seuil` a pris `delta` (l'ouverture : seuil = l'encre du bord,
   * delta = +2), ou l'a rendu (son annulation : seuil = l'ancien seuil + 2,
   * delta = −2, sur les seuls traits qu'elle avait décalés).
   *
   * Un décalage MONOTONE ne change l'ordre relatif de rien : aucune entrée n'en
   * devient désordonnée, aucune plage du flux ne cesse d'être contiguë, aucune
   * ère ne change (l'appelant refuse s'il existe un plancher au-dessus du seuil).
   * Seules changent les VALEURS cuites — et elles sont réécrites ICI, en place,
   * sans retessellation, sans retrait du champ, donc sans trou ni fondu (n°47) :
   *  - la PROFONDEUR des sommets de chaque trait dont elle ne dit plus l'`order`
   *    (`Chunk.depthFor`, relue sur le document — la seule vérité) ;
   *  - les BORNES et le ZINDEX de chaque entrée, par la même application que les
   *    `order` — bornes périmées comprises (un trait retiré a laissé sa valeur,
   *    elle suit comme les autres, sinon une plage ancienne passerait par-dessus
   *    une plage décalée). À l'annulation, un aplat posé DANS le créneau n'a pas
   *    bougé alors que des traits redescendent sous lui : les bornes sont
   *    rouvertes sur les traits relus, jamais resserrées (elles restent ce
   *    qu'elles sont partout : approximatives par excès).
   * La recuisson en cours est ABANDONNÉE si sa cellule a bougé (la règle de
   * `recolor`) : ses chunks de coulisse portent des profondeurs d'avant. Elle
   * repart à une frame suivante sur le même déclencheur (dérive ou désordre, que
   * ce décalage ne crée pas et ne lève pas) — rien ici ne se ré-arme de soi-même
   * (n°33). Hors chemin chaud : une fois par remplissage qui ouvre la place, et
   * par son ⌘Z / ⇧⌘Z.
   */
  decalerOrdres(seuil: number, delta: number): void {
    for (const [key, list] of this.entries) {
      const base = baseDeCle(key)
      const bande = base === STREAM ? STREAM_Z : base.startsWith('E:') ? ERASE_Z : 0
      for (const e of list) {
        // Les bornes CONTIENNENT les `order` d'avant : sous le seuil, aucun trait
        // de l'entrée n'a bougé.
        const touchee = e.lastOrder >= seuil
        if (touchee && this.job !== null && this.job.cellKey === key) this.cancelJob()
        if (e.firstOrder >= seuil) e.firstOrder += delta
        if (touchee) e.lastOrder += delta
        if (e.chunk.mesh.zIndex - bande >= seuil) e.chunk.mesh.zIndex += delta
        if (!touchee) continue
        let reecrite = false
        for (const [id, slot] of e.slots) {
          const s = this.strokes[id]!
          if (s.order < e.firstOrder) e.firstOrder = s.order
          if (s.order > e.lastOrder) e.lastOrder = s.order
          const d = Chunk.depthFor(s.order)
          if (e.chunk.slotDepth(slot) === Math.fround(d)) continue
          e.chunk.writeSlotDepth(slot, d)
          reecrite = true
        }
        if (reecrite) e.chunk.flushDepths()
      }
    }
    // LES COUPURES RENDUES (A69) attendent `recoller` dans les valeurs d'AVANT —
    // celles d'un trait qui a quitté sa loupe ou son glissement depuis la
    // dernière passe, et les anciennes places que la porte vient de rendre en
    // déplaçant une coupure (`attacherFlux`, qui a tourné AVANT ce décalage).
    // Même application que les bornes : sinon `recoller` juge une place qui n'est
    // plus la leur — une fente à recoller est manquée (mesuré : 4 chunks au lieu
    // de 2 après ⌘Z en rafale), une coupure déplacée est prise pour rendue. Les
    // coupures TENUES (`horsChamp`, `coupesHors`), elles, ont déjà suivi leur
    // trait par la porte : les décaler ici les décalerait deux fois.
    const r = this.relachees
    for (let i = 0; i < r.length; i++) {
      const v = r[i]!
      if (v >= seuil) r[i] = v + delta
    }
  }

  /** La suppression/recoloration d'un trait de la cellule en recuisson
   * annule la recuisson (elle repartira d'un état frais). Les AJOUTS, eux,
   * vont dans une nouvelle entrée de la cellule (add). */
  private cancelJob(): void {
    if (!this.job) return
    for (const f of this.job.freshDone) f.chunk.destroy()
    this.job.fresh?.chunk.destroy()
    this.job = null
  }

  /** Layout par frame : un transform par chunk (f64 → écran), culling par
   * bbox d'ENCRE réelle de chaque entrée — flux ET cellules spatiales. */
  layout(camera: VueCamera): number {
    // Les fentes en attente de CE champ (A69) — une comparaison sinon.
    this.fendreTout()
    this.camZoom = camera.zoom
    this.camX = camera.x
    this.camY = camera.y
    this.camW = camera.viewW
    this.camH = camera.viewH
    this.camAngle = camera.angle
    this.camCos = camera.cosA
    this.camSin = camera.sinA
    // La pose est HISSÉE en locales AVANT la boucle. Depuis la phase 2,
    // `camera.x/y/zoom` sont des accesseurs COMPOSÉS (remontée de la chaîne de
    // nœuds) : la boucle les relisait jusqu'à huit fois par entrée, plus deux
    // `worldToScreen*` par entrée visible, à chaque frame et pour tous les
    // champs de tous les calques. Ce sont exactement les valeurs qu'auraient
    // rendues ces relectures — les accesseurs sont purs et rien du corps de la
    // boucle n'écrit la caméra.
    const camX = this.camX
    const camY = this.camY
    const camZoom = this.camZoom
    const camW = this.camW
    const camH = this.camH
    const camAngle = this.camAngle
    const camCos = this.camCos
    const camSin = this.camSin
    let visible = 0
    for (const [, list] of this.entries) {
      for (const e of list) {
        // Culling par la bbox d'ENCRE (marge de rayon incluse dans les
        // bornes de trait). Le rectangle de cellule MENT (leçon n°45) : un
        // trait rangé par son origine peut déborder de centaines de px
        // monde dans les cellules voisines — caméra sur le débord à fort
        // zoom = chunk culled, trait « disparu ».
        let vis: boolean
        if (e.bx1 < e.bx0) vis = false
        else if (camAngle === 0) {
          // COURT-CIRCUIT à angle 0 (leçon n°76) : la boucle la plus chaude du
          // layout garde EXACTEMENT ses quatre lignes d'avant la tranche. Deux
          // coins suffisent parce que la projection y est monotone en x comme
          // en y — ce qui cesse d'être vrai dès que ça tourne.
          const x0 = (e.bx0 - camX) * camZoom + camW / 2
          const y0 = (e.by0 - camY) * camZoom + camH / 2
          const x1 = (e.bx1 - camX) * camZoom + camW / 2
          const y1 = (e.by1 - camY) * camZoom + camH / 2
          vis = x1 > -32 && y1 > -32 && x0 < camW + 32 && y0 < camH + 32
        } else {
          // Canevas tourné : la bbox d'encre arrive à l'écran en QUAD, et son
          // AABB écran demande ses QUATRE coins. Prendre deux coins opposés
          // laisserait sortir de l'écran des chunks bien visibles (les deux
          // autres coins sont ceux qui dépassent) — le symptôme serait
          // exactement celui de la leçon n°45, en diagonale.
          const cx0 = (e.bx0 - camX) * camZoom
          const cy0 = (e.by0 - camY) * camZoom
          const cx1 = (e.bx1 - camX) * camZoom
          const cy1 = (e.by1 - camY) * camZoom
          const c = camCos
          const s = camSin
          const ax = cx0 * c - cy0 * s
          const bx = cx1 * c - cy0 * s
          const cx = cx1 * c - cy1 * s
          const dx = cx0 * c - cy1 * s
          const ay = cx0 * s + cy0 * c
          const by = cx1 * s + cy0 * c
          const cy = cx1 * s + cy1 * c
          const dy = cx0 * s + cy1 * c
          const x0 = Math.min(ax, bx, cx, dx) + camW / 2
          const x1 = Math.max(ax, bx, cx, dx) + camW / 2
          const y0 = Math.min(ay, by, cy, dy) + camH / 2
          const y1 = Math.max(ay, by, cy, dy) + camH / 2
          vis = x1 > -32 && y1 > -32 && x0 < camW + 32 && y0 < camH + 32
        }
        e.chunk.mesh.visible = vis
        if (vis) {
          // Même arithmétique que `camera.worldToScreenX/Y` — mêmes opérandes,
          // même ordre d'opérations, donc AU BIT — mais sans les quatre
          // compositions de pose que les deux appels refaisaient par entrée.
          // C'est déjà l'idiome de `makeEntry`/`openFresh`.
          const ux = (e.wx - camX) * camZoom
          const uy = (e.wy - camY) * camZoom
          e.chunk.mesh.position.set(
            ux * camCos - uy * camSin + camW / 2,
            ux * camSin + uy * camCos + camH / 2,
          )
          e.chunk.mesh.scale.set(camZoom / e.scale)
          e.chunk.mesh.rotation = camAngle
          visible++
        }
      }
    }
    return visible
  }

  /**
   * TOUT CACHER — pour le champ d'un NŒUD que la caméra ne peut pas voir (zoom
   * ∞, T3 : elle a basculé dans une autre branche du zoom, `poserVue` rend
   * `false`). Ne pas le layouter est juste — projeter avec la pose d'un autre
   * étage poserait l'encre à 2^32 de sa place —, mais ne rien faire du tout ne
   * l'est pas : ses meshes GARDENT le transform de la dernière frame où le nœud
   * était joignable, donc de l'encre figée resterait à l'écran ; et un champ que
   * `layout` n'a JAMAIS servi (`camZoom === 0`) les afficherait au coin
   * haut-gauche à l'échelle 1, qui est exactement la leçon n°34.
   *
   * Elle écrit le MÊME champ que `layout` (`mesh.visible`, par entrée et par
   * frame), jamais `layer.visible` — celui-là appartient à `setFarHidden`, et
   * deux écrivains d'un même drapeau sont la classe n°49. Il n'y a donc rien à
   * remettre à vrai : le premier `layout` qui reprend la main réécrit `visible`
   * pour chaque entrée.
   *
   * Inatteignable tant qu'aucune encre ne naît en profondeur : `chunksParNoeud`
   * est vide, et un champ de nœud ne naît qu'au montage d'un trait, qui n'a lieu
   * que pour un nœud ACTIF, c'est-à-dire joignable.
   */
  cacherTout(): void {
    for (const [, list] of this.entries) for (const e of list) e.chunk.mesh.visible = false
  }

  /**
   * Entretien budgété PAR LE TEMPS (hors tracé) : la recuisson LOD /
   * compaction / remise en ordre avance en TRANCHES — l'ancien reste
   * affiché (leçon n°13), bascule atomique de la cellule à la fin.
   */
  maintain(camera: VueCamera, allowWork: boolean, budgetMs = 2.5): void {
    if (!allowWork) return
    const deadline = performance.now() + budgetMs
    while (performance.now() < deadline) {
      if (!this.job && !this.pickRebake(camera)) return
      this.stepRebake(deadline)
      if (this.job) return // budget épuisé en cours de tranche
    }
  }

  /** Choisit la CELLULE visible la plus dérivée (LOD), la plus trouée
   * (compaction) ou désordonnée (ordre translucide) et ouvre sa recuisson. */
  private pickRebake(camera: VueCamera): boolean {
    let bestKey: string | null = null
    let bestScore = 0
    for (const [key, list] of this.entries) {
      // purge des chunks vides résiduels (migrations, gommages) — pas
      // besoin d'un job pour ça
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i]!
        if (e.slots.size === 0) {
          e.dead = true
          // Son PARENT, et pas `layer` : une entrée d'ère vit ailleurs (A40).
          e.chunk.mesh.removeFromParent()
          e.chunk.destroy()
          this.retirerMarques(e)
          list.splice(i, 1)
        }
      }
      if (list.length === 0) {
        this.entries.delete(key)
        continue
      }
      let anyVisible = false
      let strokes = 0
      let drift = 0
      let deadIdx = 0
      let usedIdx = 0
      let disorder = false
      let prevMax = -1
      for (const e of list) {
        if (e.chunk.mesh.visible) anyVisible = true
        strokes += e.slots.size
        const desired = Math.min(Math.max(camera.zoom / e.scale, 1), 1e6)
        drift = Math.max(drift, Math.abs(Math.log(desired / e.tessDetail)))
        deadIdx += e.chunk.deadIdx
        usedIdx += e.chunk.usedIdx
        if (e.disordered) disorder = true
      }
      // plages non contiguës entre chunks (migrations passées) = ordre de
      // dessin faux pour les translucides → désordre aussi. Bornes en
      // cache : O(chunks de la cellule), jamais O(traits) ; cas commun
      // (1 chunk) → zéro allocation.
      if (list.length > 1) {
        const byZ = [...list].sort((a, b) => a.chunk.mesh.zIndex - b.chunk.mesh.zIndex)
        for (const e of byZ) {
          if (e.firstOrder < prevMax) disorder = true
          if (e.lastOrder > prevMax) prevMax = e.lastOrder
        }
      }
      if (!anyVisible || strokes === 0) continue
      let score = 0
      if (drift > 0.15) score = drift
      else if (deadIdx > usedIdx * 0.5) score = 0.5 // compaction
      else if (disorder) score = 0.45 // ordre translucide (leçons n°40-41)
      if (score > bestScore) {
        bestScore = score
        bestKey = key
      }
    }
    if (!bestKey) return false
    const list = this.entries.get(bestKey)!
    // La clef SANS son ère (A40) dit ce qu'est la cellule ; l'ère dit où elle vit.
    const base = baseDeCle(bestKey)
    // SEGMENTATION du flux (revue hot-path) : la cellule « T » agrège tout
    // le document — le job ne prend qu'un segment borné d'entrées, choisi
    // en ordre de dessin, en incluant TOUJOURS les chaînes de recouvrement
    // d'ids en entier (l'ordre ne se répare qu'ensemble). Les cellules
    // spatiales (bornées par nature) partent entières.
    let snapshot: ChunkEntry[]
    if (base === STREAM && list.length > 1) {
      const byZ = [...list].sort((a, b) => a.chunk.mesh.zIndex - b.chunk.mesh.zIndex)
      const needy: boolean[] = new Array(byZ.length)
      let prevMax = -1
      for (let i = 0; i < byZ.length; i++) {
        const e = byZ[i]!
        const desired = Math.min(Math.max(camera.zoom / e.scale, 1), 1e6)
        needy[i] =
          e.disordered ||
          Math.abs(Math.log(desired / e.tessDetail)) > 0.15 ||
          e.chunk.deadIdx > e.chunk.usedIdx * 0.5
        if (e.firstOrder < prevMax) {
          needy[i] = true
          if (i > 0) needy[i - 1] = true
        }
        if (e.lastOrder > prevMax) prevMax = e.lastOrder
      }
      let start = needy.indexOf(true)
      if (start < 0) start = 0
      let end = start
      let maxOrder = byZ[start]!.lastOrder
      let count = byZ[start]!.slots.size
      while (end + 1 < byZ.length) {
        const nxt = byZ[end + 1]!
        const overlap = nxt.firstOrder <= maxOrder
        if (!overlap && !(count < STREAM_SEGMENT && needy[end + 1])) break
        end++
        count += nxt.slots.size
        if (nxt.lastOrder > maxOrder) maxOrder = nxt.lastOrder
      }
      snapshot = byZ.slice(start, end + 1)
    } else {
      snapshot = [...list]
    }
    const births = new Map<number, number>()
    const ids: number[] = []
    for (const e of snapshot) {
      for (const [id, slot] of e.slots) {
        ids.push(id)
        births.set(id, slot.birth)
      }
    }
    // MOTEUR-ORDRE (Temps 2) : ce tri fixe l'ordre de RÉ-APPEND des traits dans
    // les chunks frais → ordre peintre des translucides (leçons 40-42) et
    // `f.lastOrder = s.order` (inconditionnel) suppose un tri ASCENDANT en ordre.
    // On trie donc SUR `order` (fractionnaire dès la découpe) ; `id` ne sert
    // plus que de lookup `strokes[id]`. Un ChunkField appartient à UN calque :
    // pas de dimension calque ici (contrairement à tiles.ts, qui cuit à plat).
    // Lot petit (≤ quelques milliers) → comparateur, cf. src/order.ts.
    sortIdsByOrder(ids, this.strokes)
    const sample = snapshot[0]!
    const desired = Math.min(Math.max(camera.zoom / sample.scale, 1), 1e6)
    let vcap = 0
    let icap = 0
    for (const e of snapshot) {
      vcap = Math.max(vcap, e.chunk.vertexCapacity)
      icap = Math.max(icap, e.chunk.indexCapacity)
    }
    // Le plancher d'`add` pour le flux : un segment fait des seuls FRAGMENTS d'une
    // fente (taillés au plus juste, A69) rouvrirait sinon un chunk frais par trait
    // et ne recollerait rien. Sans fragment, tout chunk du flux l'atteint déjà.
    if (base === STREAM) {
      vcap = Math.max(vcap, 1 << 11)
      icap = Math.max(icap, 1 << 12)
    }
    if (desired > sample.tessDetail * 2) {
      vcap = Math.min(vcap * 2, 1 << 16)
      icap = Math.min(icap * 2, 1 << 17)
    }
    this.job = {
      cellKey: bestKey,
      ere: ereDeCle(bestKey),
      flux: base === STREAM,
      gomme: base.startsWith('E:'),
      snapshot,
      snapshotSet: new Set(snapshot),
      freshDone: [],
      fresh: null,
      ids,
      births,
      cursor: 0,
      desired,
      baseVcap: vcap,
      baseIcap: icap,
    }
    return true
  }

  /** Ouvre un chunk de coulisse pour `s` (paramètres spatiaux du trait pour
   * le flux ; ceux de la cellule pour une cellule spatiale). */
  private openFresh(job: RebakeJob, s: StrokeRec, vcap: number, icap: number): FreshChunk {
    let level: number
    let ox: number
    let oy: number
    if (job.flux) {
      level = ChunkField.levelFor(s.drawZoom)
      const sc = 2 ** level
      ox = Math.floor((s.originX * sc) / CELL) * CELL
      oy = Math.floor((s.originY * sc) / CELL) * CELL
    } else {
      const sample = job.snapshot[0]!
      level = sample.level
      ox = sample.ox
      oy = sample.oy
    }
    // GRAIN (8.9), site 2 sur 2 de l'ancre monde d'un chunk (l'autre est
    // `makeEntry`) : `ox / scale` est EXACTEMENT le `wx` que la bascule posera
    // sur l'entrée (cf. stepRebake) — même expression, une seule vérité.
    const scale = 2 ** level
    return {
      chunk: new Chunk(vcap, icap, ox / scale, oy / scale, scale),
      slots: new Map(),
      firstOrder: Infinity,
      lastOrder: -1,
      level,
      scale,
      ox,
      oy,
      locked: job.flux && s.alphaLocked && !s.erase,
      pv: job.flux && s.alphaLocked && !s.erase ? plancherVerrouDe(s) : 0,
      bx0: Infinity,
      by0: Infinity,
      bx1: -Infinity,
      by1: -Infinity,
    }
  }

  /** Avance la recuisson jusqu'à la deadline ; bascule atomique à la fin.
   * Les ids sont remplis en ordre CROISSANT ; un débordement (capacité,
   * niveau, distance) ouvre un NOUVEAU chunk de coulisse — plages
   * contiguës par construction (leçons n°40-41). */
  private stepRebake(deadline: number): void {
    const job = this.job!
    const stream = job.flux
    while (job.cursor < job.ids.length) {
      // deadline en TÊTE d'itération : les chemins deleted/vide/débordement
      // doivent aussi la respecter (revue hot-path)
      if (performance.now() >= deadline) return
      const id = job.ids[job.cursor]!
      job.cursor++
      const s = this.strokes[id]!
      if (s.deleted) continue
      const geo = this.tessellate(s, Math.min(Math.max(this.camZoom / s.drawZoom, 1), 1e6))
      if (geo.indexCount === 0) {
        // quasi inatteignable, mais jamais un byStroke vers un chunk détruit
        this.byStroke.delete(id)
        continue
      }
      // faut-il clore le chunk de coulisse courant ?
      let f = job.fresh
      if (f) {
        let split = !f.chunk.canFit(geo) || f.slots.size >= MAX_STROKES_PER_CHUNK
        if (!split && stream) {
          const level = ChunkField.levelFor(s.drawZoom)
          split =
            level !== f.level ||
            f.locked !== (s.alphaLocked && !s.erase) ||
            f.pv !== (s.alphaLocked && !s.erase ? plancherVerrouDe(s) : 0) ||
            Math.abs(s.originX * f.scale - f.ox) >= STREAM_DIST ||
            Math.abs(s.originY * f.scale - f.oy) >= STREAM_DIST ||
            // Un trait DOUX — ou un translucide hors champ (A69) — entre le
            // chunk de coulisse et ce trait (cf. `coupesFlux`, `coupesHors`).
            coupeEntre(f.lastOrder, s.order) ||
            coupeDans(this.coupesHors, f.lastOrder, s.order)
        }
        if (split) {
          if (f.slots.size > 0) job.freshDone.push(f)
          else f.chunk.destroy()
          f = null
        }
      }
      if (!f) {
        const vcap = Math.max(job.baseVcap, 1 << Math.ceil(Math.log2(geo.vertexCount + 1)))
        const icap = Math.max(job.baseIcap, 1 << Math.ceil(Math.log2(geo.indexCount + 1)))
        f = this.openFresh(job, s, vcap, icap)
        job.fresh = f
      }
      const slot = f.chunk.append(
        this.convert(s, geo, f),
        // Second — et dernier — site qui cuit une couleur : la RECUISSON.
        // Même expression qu'à l'`add`, sinon la teinte de sélection s'y perd
        // (mesuré avant ce diff : écart ramené à 0/255 sur les quatre encres
        // du banc après un simple aller-retour de zoom).
        s.erase ? 0 : packColor(s.selTint ?? s.color, s.alpha),
        Chunk.depthFor(s.order),
        job.births.get(id) ?? 0,
        // Le second des deux sites — cf. le commentaire jumeau dans `add`.
        s.erase || s.forme !== undefined ? 0 : (s.brush.grain ?? 0),
      )
      f.slots.set(id, slot)
      if (s.order < f.firstOrder) f.firstOrder = s.order
      f.lastOrder = s.order
      if (s.wx0 < f.bx0) f.bx0 = s.wx0
      if (s.wy0 < f.by0) f.by0 = s.wy0
      if (s.wx1 > f.bx1) f.bx1 = s.wx1
      if (s.wy1 > f.by1) f.by1 = s.wy1
    }
    // --- terminé : bascule atomique de la CELLULE (les anciens chunks
    // n'ont jamais cessé d'être affichés) ---
    if (job.fresh) {
      if (job.fresh.slots.size > 0) job.freshDone.push(job.fresh)
      else job.fresh.chunk.destroy()
      job.fresh = null
    }
    const list = this.entries.get(job.cellKey)!
    const newEntries: ChunkEntry[] = []
    for (const f of job.freshDone) {
      const entry: ChunkEntry = {
        chunk: f.chunk,
        cellKey: job.cellKey,
        ere: job.ere,
        locked: f.locked,
        pv: f.pv,
        marques: null,
        level: f.level,
        wx: f.ox / f.scale,
        wy: f.oy / f.scale,
        // GRAIN (8.9) : l'ancre monde du chunk a déjà été posée par
        // `openFresh` avec ces deux mêmes expressions — rien à réécrire ici.
        scale: f.scale,
        ox: f.ox,
        oy: f.oy,
        slots: f.slots,
        firstOrder: f.firstOrder,
        lastOrder: f.lastOrder,
        disordered: false,
        dead: false,
        // détail calculé avec l'ÉCHELLE PROPRE du chunk — un flux
        // multi-niveaux à détail unique se re-cuirait à l'infini (revue
        // hot-path : livelock masqué par le budget)
        tessDetail: Math.min(Math.max(this.camZoom > 0 ? this.camZoom / f.scale : 1, 1), 1e6),
        bx0: f.bx0,
        by0: f.by0,
        bx1: f.bx1,
        by1: f.by1,
      }
      // positionné À LA CRÉATION avec les derniers paramètres caméra
      // (leçon n°9/34) — les chunks du flux peuvent avoir des origines
      // différentes, pas de copie d'un transform de référence
      if (this.camZoom > 0) {
        const sc = this.camZoom / entry.scale
        const ux = (entry.wx - this.camX) * this.camZoom
        const uy = (entry.wy - this.camY) * this.camZoom
        f.chunk.mesh.position.set(
          ux * this.camCos - uy * this.camSin + this.camW / 2,
          ux * this.camSin + uy * this.camCos + this.camH / 2,
        )
        f.chunk.mesh.scale.set(sc)
        f.chunk.mesh.rotation = this.camAngle
        f.chunk.mesh.visible = true
      } else {
        f.chunk.mesh.visible = false
      }
      f.chunk.mesh.zIndex =
        (job.gomme ? ERASE_Z : stream ? STREAM_Z : 0) + f.lastOrder
      if (f.locked) ChunkField.applyLockedState(f.chunk)
      this.conteneur(job.ere).addChild(f.chunk.mesh)
      this.armerEntree(entry)
      for (const [id, slot] of f.slots) this.byStroke.set(id, { entry, slot })
      newEntries.push(entry)
    }
    // retire et détruit UNIQUEMENT le snapshot ; les entrées nées pendant
    // le job restent (ids plus récents → dessinées après, ordre correct)
    for (let i = list.length - 1; i >= 0; i--) {
      if (job.snapshotSet.has(list[i]!)) {
        list[i]!.dead = true
        list[i]!.chunk.mesh.removeFromParent()
        list[i]!.chunk.destroy()
        this.retirerMarques(list[i]!)
        list.splice(i, 1)
      }
    }
    list.push(...newEntries)
    // A69 : une coupure hors champ posée PENDANT cette recuisson a pu laisser un
    // chunk frais à cheval dessus (les traits cuits avant elle) — la prochaine
    // passe de `fendreEnAttente` le refend. Une comparaison sans coupure.
    if (job.flux && this.coupesHors.length > 0) {
      this.fluxAFendre.add(job.cellKey)
      champsAFendre.add(this)
    }
    this.job = null
  }

  get chunkCount(): number {
    let n = 0
    for (const list of this.entries.values()) n += list.length
    return n
  }

  /**
   * Boîte englobante MONDE du contenu encré (gomme exclue : elle n'a pas
   * d'encre propre). O(chunks) — pour le cadrage des vignettes de calque.
   * Approximation par excès : les bornes ne se resserrent qu'à la recuisson
   * (un trait effacé peut laisser la boîte un peu large — sans gravité).
   */
  contentBounds(): { x0: number; y0: number; x1: number; y1: number } | null {
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const [key, list] of this.entries) {
      // Une bande, de toute ère (A40 : `p|E:…`).
      if (key.startsWith('E:') || key.includes('|E:')) continue
      for (const e of list) {
        if (e.bx1 < e.bx0 || e.slots.size === 0) continue
        if (e.bx0 < x0) x0 = e.bx0
        if (e.by0 < y0) y0 = e.by0
        if (e.bx1 > x1) x1 = e.bx1
        if (e.by1 > y1) y1 = e.by1
      }
    }
    return x1 < x0 ? null : { x0, y0, x1, y1 }
  }

  /**
   * Origine flottante déplacée : décale les entrées (wx/wy monde, ox/oy en
   * unités de cellule, bbox monde). Les SOMMETS restent valides tels quels —
   * ils sont relatifs à l'origine du chunk, qui bouge du même offset. Les
   * clefs de cellule deviennent périmées (les prochains add créeront de
   * nouvelles entrées à côté) : sans conséquence visuelle.
   */
  shift(dx: number, dy: number): void {
    this.cancelJob() // les coulisses convertissent avec ox/oy : repartir sain
    for (const list of this.entries.values()) {
      for (const e of list) {
        e.wx -= dx
        e.wy -= dy
        e.ox -= dx * e.scale
        e.oy -= dy * e.scale
        // GRAIN (8.9) : SEUL site qui déplace un chunk déjà né, donc seul site
        // qui doit rafraîchir son ancre monde. L'échelle, elle, ne bouge
        // jamais. Les chunks de COULISSE n'en ont pas besoin : `cancelJob()`
        // ci-dessus les a détruits avant qu'on arrive ici.
        e.chunk.setRepere(e.wx, e.wy, e.scale)
        e.bx0 -= dx
        e.bx1 -= dx
        e.by0 -= dy
        e.by1 -= dy
      }
    }
  }

  /** Suppression du calque : libère TOUTES les ressources GPU des chunks
   * (geometry + buffers — mesh.destroy() seul ne les détruit pas). */
  destroy(): void {
    this.cancelJob()
    for (const list of this.entries.values()) {
      for (const e of list) {
        e.dead = true
        e.chunk.mesh.removeFromParent()
        e.chunk.destroy()
        this.retirerMarques(e)
      }
    }
    for (const [neutre, encre] of this.marquesEre.values()) {
      neutre.removeFromParent()
      neutre.destroy()
      encre.removeFromParent()
      encre.destroy()
    }
    this.marquesEre.clear()
    this.entries.clear()
    this.byStroke.clear()
    this.topCache.clear()
    // Les conteneurs d'ère vivent dans la scène, pas dans `layer` (A40) : un
    // champ détruit (calque supprimé, champ de rejeu rendu) les en retire.
    for (const c of this.eres.values()) c.removeFromParent()
    this.eres.clear()
    // Hébergé : il quitte le groupe de son hôte (A89b).
    // Indice > 0 seulement : l'hôte reste en tête, et un second `destroy` (déjà
    // retiré, indice −1) n'éjecte personne.
    const i = this.groupe.indexOf(this)
    if (i > 0) this.groupe.splice(i, 1)
  }
}

/** Un conteneur a-t-il un enfant qui n'est pas un marqueur inerte ? (en tête :
 * on s'arrête au premier autre) */
function contenuHorsMarqueurs(c: Container): boolean {
  for (const e of c.children) if (!marqueursInertes.has(e)) return true
  return false
}
