import { Container, Geometry, GlProgram, Mesh, RenderTarget, RenderTexture, Shader, State, UniformGroup, type Renderer } from 'pixi.js'
import type { Camera } from '../camera'
import { ChunkField, type VueCamera } from '../chunkfield'
import { Chunk } from '../chunks'
import { sortIdsByOrder } from '../order'
import type { SpatialIndex } from '../spatial'
import type { StrokeGeometry } from '../tessellate'
import type { StrokeRec } from '../types'
import type { MaillageCouverture } from './maillage'
import { FLOTTANTS_PAR_CELLULE, type Rect } from './modele'

/**
 * ═══════════ LES TUILES DE CALQUE (moteur de brosses, tranche D3′a) ═══════════
 *
 * `docs/moteur-brosses/spec.md` § 6 ter (« D devient un CUISEUR ») et
 * `d3-decoupe.md`. Le trait doux posé de D1 est un mesh individuel dont le
 * fragment évalue la couverture M À CHAQUE FRAME : 50 grands traits doux font
 * 21-25 ms au p95 (dpr 2). Ce module CUIT cette évaluation dans des tuiles et
 * n'affiche plus, par frame, qu'un quad texturé par bande de blocs.
 *
 * UNE TUILE = le COMPOSITE DU CALQUE jusqu'à `kMax` (le plus grand `order` des
 * traits doux qui la touchent), rubans, aplats et gommes compris, SOUS LE MASQUE
 * des cellules de ces traits doux. Affichée À LA PLACE de ce qu'elle contient :
 *  - blend `none` (elle REMPLACE le pixel du calque sous son masque) ;
 *  - profondeur TESTÉE à `depthFor(kMax)`, jamais écrite : l'encre opaque et les
 *    bandes de gomme PLUS RÉCENTES ont gravé une profondeur plus proche, la tuile
 *    y est rejetée — elles restent ; les plus anciennes sont dans la tuile ;
 *  - rangée dans le flux du champ juste après `kMax` (`attacherTuile`) : tout ce
 *    qui est plus ancien est dessiné AVANT et remplacé, tout ce qui est plus
 *    récent se dessine PAR-DESSUS, translucides et doux compris.
 * D'où DEUX propriétés qui portent la tranche :
 *  1. son exactitude ne dépend PAS de l'absorption des meshes doux : un mesh plus
 *     ancien que `kMax` laissé visible est dessiné avant la tuile et remplacé sous
 *     son masque (qui contient toutes ses cellules dans la tuile). Cacher le mesh
 *     (`renderable`) n'est qu'un gain de temps, décidé de façon CONSERVATRICE —
 *     toutes les cases de la vue qu'il touche montrent une tuile qui le contient ;
 *  2. un trait doux NEUF (plus récent que tout `kMax`) est dessiné par son mesh
 *     au-dessus des tuiles en place, qui restent justes : il est absorbé quand
 *     ses tuiles ont été recuites en coulisse (bascule atomique, tuile par tuile).
 *     Le sas de D1 tient l'image tant qu'une tuile n'est pas prête (leçon n°13).
 *
 * LA CUISSON, DEPUIS LE DOCUMENT (§ 6 ter) : les traits du calque d'`order` ≤
 * `kMax` qui touchent la tuile (gouttière comprise), insérés TRIÉS dans un
 * `ChunkField` temporaire au détail qu'ils auraient à l'écran au palier de la
 * tuile — gommes en tête par profondeur, flux ordonné, Alpha Lock : le MÊME code
 * que le champ affiché —, les traits doux construits par le MÊME constructeur que
 * leur mesh (`HoteTuilesCalque.maillageDoux`), au texel de la tuile. Rendu dans
 * UNE cible MSAA ×4 + profondeur partagée (leçon n°173 : une RenderTarget passée
 * à Pixi vit à vie), puis copiée dans la texture de la tuile.
 *
 * LE NIVEAU : `L = ⌈log₂(zoom × dpr)⌉` — un texel de tuile ≤ un pixel d'appareil,
 * donc une tuile n'est jamais AGRANDIE, au pire réduite ×2 (le « prix nommé » du
 * § 6 ter : sous le masque, les rubans sont raster entre deux paliers ; la
 * couture se mesure, c'est un gate de Reda). Au palier exact (`zoom × dpr = 2^L`)
 * un texel EST un pixel. Un changement de niveau rend la main au sas jusqu'à la
 * cuisson du nouveau (la « mise au point » par la tuile voisine est D3′b).
 *
 * L'INVALIDATION n'a pas d'énumération propre : elle ÉCOUTE celle du champ
 * lointain (`TileField.invalidate` / `clear`, appelés à toute modification du
 * document qui change l'image — leçon n°66, deux listes divergeraient). Ce que le
 * champ lointain ne montre pas (teinte de sélection, glisser, aperçus de découpe
 * et d'ajustement, loupe) MASQUE les tuiles en D3′a (`HoteTuilesCalque.
 * affichable`) : le sas, exact, reprend l'image.
 *
 * Rien ici n'est dans le chemin pointeur → pixel : `update` tourne dans le
 * ticker, ne cuit JAMAIS pendant un tracé (`cuisable`), budgété par le temps, un
 * travail à la fois, abandonné dès qu'il est périmé (leçon n°28).
 */

/** Côté UTILE d'une tuile, en texels (= pixels d'appareil au palier). */
const TEXELS = 512
/** Gouttière de chaque côté : l'échantillonnage bilinéaire au bord d'une tuile
 * lit son voisin réel au lieu de répéter le bord (jamais de couture de tuile). */
const MARGE = 4
const COTE = TEXELS + 2 * MARGE
/** Grain du MASQUE, en texels : un bloc touché par au moins une cellule douce
 * (élargie d'un texel) est remplacé par la tuile. */
const BLOC = 16
const BLOCS = TEXELS / BLOC
/** Tuiles portant une texture, tous calques confondus (~1,1 Mo chacune) — un
 * VRAI plafond : au plafond, une tuile neuve ne naît que sur la place d'une
 * tuile que rien ne demande (`faireDePlace`), sinon elle ne naît pas et le sas
 * garde l'image, exact (garde D3′a). */
const MAX_TUILES = 64
/** Garde de grille (leçon n°30) : au-delà, on ne tuile pas — le sas affiche. */
const MAX_GRILLE = 120
/** Budget de cuisson par frame (CPU), comme le champ lointain. */
const BUDGET_MS = 3
/** Aucune cuisson ne DÉMARRE moins de `REPOS_MS` après une modification du
 * document — effective ou non sur les tuiles, un trait NEUF compris :
 *  - un curseur de réglage qui invalide à chaque cran (opacité de calque, fond)
 *    relancerait puis tuerait une cuisson par frame — un livelock que le budget
 *    de temps masquerait (leçon n°33) ;
 *  - la frame qui suit un RELÂCHÉ reste celle du sas (le mesh repris du vif, au
 *    pixel près — identité vif → posé de D1), et une suite de traits rapides ne
 *    paie pas une cuisson entre deux posés : la cuisson attend le repos de la main.
 * Le sas tient l'image pendant ce temps. */
const REPOS_MS = 250

/** L'état GL posé avant le clear de la cible ET après la passe de cuisson
 * (`depthMask` vrai, défaut de `State`) — Pixi ne pose ce masque qu'au dessin, et
 * un clear de profondeur n'agit que sous un masque vrai (leçon n°173) : la passe
 * finit sur un mesh doux à `depthMask` faux, le clear de la première passe de
 * `compose` qui la suit ne viderait rien. Depuis la leçon n°196, le runner
 * `prerender` de `main.ts` pose ce même état au début de CHAQUE `render` : ces
 * `set` sont devenus des no-op (mêmes bits), gardés comme filets locaux. */
const ETAT_PROFONDEUR = new State()

const VERTEX = /* glsl */ `#version 300 es
  precision highp float;
  // Coin d un bloc, en texels de la partie UTILE de la tuile (0 a 512).
  in vec2 aPosition;
  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform vec4 uWorldColorAlpha;
  uniform mat3 uTransformMatrix;
  // Profondeur de la tuile : Chunk.depthFor(kMax), la convention des chunks.
  uniform float uDepth;
  out vec2 vUV;
  out vec4 vAlpha;
  void main() {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, uDepth, 1.0);
    vUV = (aPosition + ${MARGE.toFixed(1)}) / ${COTE.toFixed(1)};
    vAlpha = uWorldColorAlpha;
  }
`

const FRAGMENT = /* glsl */ `#version 300 es
  precision highp float;
  uniform sampler2D uTuile;
  in vec2 vUV;
  in vec4 vAlpha;
  out vec4 finalColor;
  void main() {
    // Couleur PREMULTIPLIEE du calque, telle que la cible de cuisson l a resolue.
    finalColor = texture(uTuile, vUV) * vAlpha;
  }
`

/** Ce que le gestionnaire demande à l'hôte (main.ts) — la porte de ses décisions. */
export interface HoteTuilesCalque {
  readonly renderer: Renderer
  readonly camera: Camera
  readonly strokes: StrokeRec[]
  /** L'index spatial de la RACINE (les tuiles ne vivent qu'à la racine, D3′a). */
  readonly index: SpatialIndex<StrokeRec>
  /** Les tuiles peuvent-elles être MONTRÉES cette frame ? (portes globales) */
  affichable(): boolean
  /** Une cuisson peut-elle avancer cette frame ? (jamais pendant un tracé) */
  cuisable(): boolean
  /** Les champs RACINE des calques qui prennent des tuiles cette frame. */
  champs(cb: (calque: number, champ: ChunkField) => void): void
  /** Les traits montés sur un mesh individuel (`mounted`, lu tel quel). */
  montes(): readonly StrokeRec[]
  /**
   * La part d'un trait dans le contenu d'un champ : 0 = aucune (supprimé, autre
   * nœud, mesh hors champ) ; 1 = encre du champ (ruban, aplat, gomme) ; 2 = trait
   * doux du flux ; 3 = trait doux qu'une tuile ne sait pas cuire (épaisseur
   * verrouillée, état de geste) — la tuile se REFUSE, le sas garde l'image.
   */
  contenu(s: StrokeRec): number
  /** La géométrie de champ d'un trait vu à `echelle` (px CSS par unité monde),
   * par le constructeur du montage, et son détail. */
  geometrie(s: StrokeRec, echelle: number): { geo: StrokeGeometry; detail: number }
  /** Le maillage d'un trait doux vu à `echelle`, fenêtré à `clip` (repère des
   * éléments), habillé (teinte, profondeur, blend) — `null` s'il est vide. */
  maillageDoux(s: StrokeRec, echelle: number, clip: Rect): MaillageCouverture | null
  /** Le constructeur de géométrie du champ (sa recuisson), pour le champ
   * temporaire — qui ne recuit jamais. */
  tesseller(s: StrokeRec, detail: number): StrokeGeometry
  /** Ce qui, hors du document, change l'image d'un ruban (grain, papier). */
  cleRendu(): number
  /** Des tuiles seront-elles montrées cette frame ? Une tuile REMPLACE : elle
   * exige une cible à fond transparent, donc le composite (leçon n°52) — exigé
   * tant qu'il y en a, rendu sinon. Rend vrai si le composite est en place. */
  exigerComposite(oui: boolean): boolean
}

interface Tuile {
  niveau: number
  tx: number
  ty: number
  /** `order` du dernier trait doux cuit — la tuile contient tout `order ≤ kMax`. */
  kMax: number
  /** Le contenu est juste pour `order ≤ kMax` — montrable, et compté pour
   * l'absorption même quand son masque est VIDE (`mesh` nul : aucune cellule
   * douce n'atteint sa partie utile, il n'y a rien à y remplacer). */
  valide: boolean
  /** Un trait doux non cuisable la touche : pas de cuisson jusqu'à la prochaine
   * invalidation de sa zone (jamais de boucle sur un refus, leçon n°33). */
  refusee: boolean
  /** Une demande de recuisson que la collecte n'a pas su satisfaire (le trait
   * doux qui la réclamait n'y était pas) : COMPTÉE, et plus redemandée avant la
   * prochaine invalidation de sa zone — jamais de recuisson en boucle (n°33). */
  bloquee: boolean
  texture: RenderTexture | null
  shader: Shader | null
  lot: UniformGroup | null
  /** Le mesh des blocs, REMPLACÉ à chaque cuisson (leçon n°7). */
  mesh: Mesh<Geometry, Shader> | null
  /** Horloge de la dernière frame où elle était montrée (LRU, absorption). */
  vue: number
  /** Horloges du dernier balayage qui l'a DEMANDÉE — un trait doux cuisable la
   * touche, dans la vue ou l'anneau (`demande`), dans la vue (`demandeVue`) :
   * le rang de sa place au plafond (`faireDePlace`). */
  demande: number
  demandeVue: number
}

interface ChampTuiles {
  champ: ChunkField
  calque: number
  tuiles: Map<string, Tuile>
  /** Traits doux montés de ce champ, relevés à chaque frame (tableau réutilisé). */
  doux: StrokeRec[]
  /** Frame où le champ a été vu éligible. */
  vu: number
}

interface Travail {
  ct: ChampTuiles
  cle: string
  tuile: Tuile
  niveau: number
  tx: number
  ty: number
  /** px CSS par unité monde au palier de la tuile (`2^niveau / dpr`). */
  echelle: number
  ids: number[]
  kMax: number
  curseur: number
  temp: ChunkField
  doux: MaillageCouverture[]
  traitsDoux: StrokeRec[]
}

const cleDe = (niveau: number, tx: number, ty: number): string => `${niveau}:${tx}:${ty}`

export class TuilesCalque {
  /** Interrupteur de session (`?tuilesCalque=0`, `__encre.tuilesCalque(false)`) :
   * faux = le sas de D1, au bit. */
  actif = true
  /** Capture en cours (export, rejeu, vignette, pipette de calque) : une tuile
   * n'est juste que pour la caméra de l'écran ET une cible à profondeur. */
  private suspendu = false
  private champs = new Map<ChunkField, ChampTuiles>()
  private travail: Travail | null = null
  private horloge = 0
  /** Racine PERSISTANTE des passes de cuisson (leçon n°171 : une racine neuve par
   * passe fait naître un batcher que Pixi ne libère jamais). Vide entre deux passes. */
  private racine = new Container()
  private cible: RenderTarget | null = null
  private programme: GlProgram | null = null
  /** Meshes doux rendus non dessinables par l'absorption — et eux seuls. */
  private absorbes = new Set<MaillageCouverture>()
  private cle = Number.NaN
  private derniereInvalidation = Number.NEGATIVE_INFINITY
  /** Un nouveau balayage des besoins est dû (sinon, au repos, rien ne se relit). */
  private aBalayer = true
  private signatureDoux = Number.NaN
  private grilleL = Number.NaN
  private grilleX0 = 0
  private grilleY0 = 0
  private grilleX1 = -1
  private grilleY1 = -1
  /** La pose de la frame d'avant (unités de la caméra) : « la caméra bouge-t-elle ? » */
  private camX = Number.NaN
  private camY = Number.NaN
  private camZoom = Number.NaN
  private camAngle = Number.NaN
  /** kMax de la tuile montrée par case de la vue (−∞ = rien) — réutilisée. */
  private grille = new Float64Array(0)
  /** Tampons de frame (aucune allocation au repos). */
  private parCalque = new Map<number, ChampTuiles>()
  private vusFrame = new Set<MaillageCouverture>()
  /** Tampon du masque d'une cuisson (un octet par bloc). */
  private masque = new Uint8Array(BLOCS * BLOCS)
  /** Cases de la vue déjà comptées par le balayage, un champ à la fois — réutilisé. */
  private marques = new Uint8Array(0)
  private readonly vue = {
    x: 0,
    y: 0,
    zoom: 1,
    viewW: COTE,
    viewH: COTE,
    angle: 0,
    cosA: 1,
    sinA: 0,
    worldToScreenX(wx: number): number {
      return (wx - this.x) * this.zoom + this.viewW / 2
    },
    worldToScreenY(_wx: number, wy: number): number {
      return (wy - this.y) * this.zoom + this.viewH / 2
    },
  } satisfies VueCamera

  /** Les portes de la dernière frame étaient-elles ouvertes ? (sonde) */
  private ouvert = false
  /** Le composite est-il EXIGÉ par nous (une tuile à masque montrée) ? Remis à
   * faux par `eteindre(true)` et par l'affichage d'une frame sans tuile. */
  private compositeExige = false

  /* — SONDES (`__encre.tuilesCalque`) : on teste l'EFFET, pas les causes (leçon n°104) — */
  /** Appels d'invalidation reçus, effet ou non (chacun repousse la cuisson). */
  appels = 0
  private cuisableDernier = false
  cuissons = 0
  abandons = 0
  refus = 0
  echecs = 0
  invalidations = 0
  anomalies = 0
  /** Balayages finis sur une tuile demandée qui n'a pas pu naître (plafond). */
  sansPlace = 0
  /** Tuiles évincées pour faire place à une neuve (`faireDePlace`). */
  evictions = 0
  /** Cases de la vue demandées au dernier balayage, et « la vue ne tient pas
   * sous le plafond » (décidé au repos, cf. `choisir`) : aucune tuile, le sas. */
  demandeVue = 0
  private saturee = false
  montrees = 0
  absorbesN = 0
  nonAbsorbes = 0
  niveau = Number.NaN
  dernierMs = 0

  constructor(private hote: HoteTuilesCalque) {}

  /**
   * L'ÉCOUTE DU CHAMP LOINTAIN : une modification du document dans la bbox MONDE
   * (racine). `ordre` = le plus petit `order` concerné quand l'appelant le sait
   * (un trait NEUF) : une tuile ne contient que `order ≤ kMax`, un trait plus
   * récent ne la change pas — il se dessine par-dessus. −∞ par défaut : prudent.
   */
  invalider(x0: number, y0: number, x1: number, y1: number, ordre = Number.NEGATIVE_INFINITY): void {
    // Le document a bougé : la cuisson attend le repos (cf. `REPOS_MS`), même si
    // aucune tuile n'est touchée — une écriture de nombre, sans trait doux comprise.
    this.derniereInvalidation = performance.now()
    this.appels++
    if (this.champs.size === 0 && this.travail === null) return
    let effet = false
    for (const ct of this.champs.values()) {
      for (const t of ct.tuiles.values()) {
        if (!t.valide && !t.refusee) continue
        // Un refus se réévalue à toute invalidation de sa zone : le trait qui
        // bloquait est peut-être celui qui vient de changer.
        if (t.valide && t.kMax < ordre) continue
        if (!TuilesCalque.touche(t.niveau, t.tx, t.ty, x0, y0, x1, y1)) continue
        this.perdre(t)
        effet = true
      }
    }
    const j = this.travail
    if (j !== null && j.kMax >= ordre && TuilesCalque.touche(j.niveau, j.tx, j.ty, x0, y0, x1, y1)) {
      this.abandonner()
      effet = true
    }
    if (effet) this.noterInvalidation()
  }

  /** L'écoute de `TileField.clear` (rebasage d'origine, contexte restauré, fond,
   * structure de la pile…) : tout est perdu. */
  toutInvalider(): void {
    this.derniereInvalidation = performance.now()
    this.appels++
    if (this.champs.size === 0 && this.travail === null) return
    for (const ct of this.champs.values()) for (const t of ct.tuiles.values()) this.perdre(t)
    this.abandonner()
    this.noterInvalidation()
  }

  /**
   * CAPTURE : export, rejeu, vignette, pipette de calque — une tuile n'est juste
   * que pour la caméra de l'écran et dans une cible À PROFONDEUR (une extraction
   * n'en a pas : la tuile y passerait sur l'encre plus récente). Les tuiles se
   * cachent et les meshes doux redeviennent dessinables TOUT DE SUITE ; la frame
   * qui suit `suspendre(false)` les remontre.
   */
  suspendre(oui: boolean): void {
    // Un COMPTE et non un drapeau : une extraction de vignette pendant une
    // capture ne doit pas lever la suspension de la capture. Chaque site pose et
    // retire la sienne dans un `finally` (export, vignettes, pipette) ou sur ses
    // sorties appariées (rejeu).
    if (oui) this.suspensions++
    else if (this.suspensions > 0) this.suspensions--
    this.suspendu = this.suspensions > 0
    // Le MODE de composition ne bouge pas : la capture rend ses racines par
    // extraction ou par `compose` — et la frame à l'écran garde le sien.
    if (oui) this.eteindre(false)
  }
  private suspensions = 0

  /** Une frame — dans le ticker, après le montage et la recuisson, avant `compose`. */
  update(): void {
    this.horloge++
    const h = this.hote
    // Ménage : un calque supprimé détruit son champ et ses enfants (`deleteLayer`,
    // `restoreAll`) — textures, programmes et géométries des tuiles sont à nous.
    if (this.champs.size > 0) {
      for (const [champ, ct] of this.champs) {
        if (!champ.layer.destroyed) continue
        if (this.travail !== null && this.travail.ct === ct) this.abandonner()
        this.liberer(ct)
        this.champs.delete(champ)
      }
    }
    this.ouvert = this.actif && !this.suspendu && h.affichable()
    if (!this.ouvert) {
      this.eteindre(!this.suspendu)
      return
    }
    const cle = h.cleRendu()
    if (cle !== this.cle) {
      if (!Number.isNaN(this.cle)) this.toutInvalider()
      this.cle = cle
    }
    const cam = h.camera
    const dpr = h.renderer.resolution
    // −1e-6 : un zoom AU palier (×1 à dpr 2 = 2¹) ne doit pas sauter au niveau
    // suivant pour un bruit d'arrondi.
    const L = Math.ceil(Math.log2(cam.zoom * dpr) - 1e-6)
    if (!Number.isFinite(L) || L < -30 || L > 30) {
      this.eteindre(true)
      return
    }
    this.niveau = L
    const s = 2 ** L
    const w = TEXELS / s
    // UNITÉS (leçon n°50) : tout ici est en unités MONDE de la racine — bbox des
    // traits, vue, tuiles (`w` = côté utile d'une tuile en monde).
    const [vx0, vy0, vx1, vy1] = cam.viewWorldBounds(2 / cam.zoom)
    const gx0 = Math.floor(vx0 / w)
    const gy0 = Math.floor(vy0 / w)
    const gx1 = Math.floor(vx1 / w)
    const gy1 = Math.floor(vy1 / w)
    const nx = gx1 - gx0 + 1
    const ny = gy1 - gy0 + 1
    // Indices NON COMPTABLES (≥ 2⁵², la garde jumelle de `TileField.update`) :
    // au-delà, `tx++` rend `tx` et les boucles de cases plus bas (`ax..bx`) ne
    // finiraient jamais. Inatteignable aujourd'hui (le rite tient |x|·zoom), mais
    // la classe se ferme ici, au même site que la grille trop vaste.
    if (!(nx * ny <= MAX_GRILLE) || Math.max(Math.abs(gx0), Math.abs(gx1), Math.abs(gy0), Math.abs(gy1)) >= 2 ** 52) {
      this.eteindre(true)
      return
    }
    if (L !== this.grilleL || gx0 !== this.grilleX0 || gy0 !== this.grilleY0 || gx1 !== this.grilleX1 || gy1 !== this.grilleY1) {
      this.grilleL = L
      this.grilleX0 = gx0
      this.grilleY0 = gy0
      this.grilleX1 = gx1
      this.grilleY1 = gy1
      this.aBalayer = true
    }
    if (this.grille.length < nx * ny) this.grille = new Float64Array(nx * ny)

    // Les champs éligibles de la frame, et leurs traits doux montés.
    this.parCalque.clear()
    h.champs(this.surChamp)
    let sig = 0
    for (const t of h.montes()) {
      const c = h.contenu(t)
      if (c !== 2 && c !== 3) continue
      const ct = this.parCalque.get(t.layerId)
      if (ct === undefined || t.mesh === null || t.mesh.parent !== ct.champ.layer) continue
      ct.doux.push(t)
      sig += (t.order + 1) * (c === 2 ? 1 : -1)
    }
    if (sig !== this.signatureDoux) {
      this.signatureDoux = sig
      this.aBalayer = true
    }

    // 1. La cuisson (avant l'affichage : une tuile née ici est posée par lui, dans
    // la même frame — jamais rendue au transform par défaut, leçon n°34).
    // Caméra EN MOUVEMENT (pan, inertie) : seules les tuiles de la VUE cuisent —
    // celles dont l'absorption a besoin maintenant ; l'ANNEAU (la tuile d'avance
    // pour le pan) attend le repos, sinon chaque pas de pan paierait une cuisson
    // pour une tuile qu'on ne regarde pas encore.
    const bouge = cam.x !== this.camX || cam.y !== this.camY || cam.zoom !== this.camZoom || cam.angle !== this.camAngle
    this.camX = cam.x
    this.camY = cam.y
    this.camZoom = cam.zoom
    this.camAngle = cam.angle
    this.cuisableDernier = h.cuisable()
    if (this.cuisableDernier) {
      const t0 = performance.now()
      if (this.travail === null && this.aBalayer && t0 - this.derniereInvalidation >= REPOS_MS) this.choisir(L, gx0, gy0, gx1, gy1, dpr, bouge)
      const j = this.travail
      if (j !== null && !(bouge && (j.tx < gx0 || j.tx > gx1 || j.ty < gy0 || j.ty > gy1))) this.avancer(t0 + BUDGET_MS)
      this.dernierMs = performance.now() - t0
    }
    // LA VUE NE TIENT PAS SOUS LE PLAFOND (`choisir`) : aucune tuile, le sas par
    // le chemin d'avant — la frame de HEAD, et pas une couverture partielle qui
    // paierait le composite et les quads sans absorber les traits qui en sortent.
    if (this.saturee) {
      this.eteindre(true)
      return
    }

    // 2. L'affichage : les tuiles valides du niveau dans la vue, posées comme les
    // chunks (même arithmétique que `camera.worldToScreenX/Y`). Une tuile
    // REMPLACE : le composite est exigé tant qu'une tuile À MASQUE est montrée,
    // rendu dès qu'il n'y en a plus (le sas retrouve le chemin d'avant).
    let aMontrer = 0
    for (const ct of this.champs.values()) {
      if (ct.vu !== this.horloge) continue
      for (const t of ct.tuiles.values()) {
        if (t.mesh !== null && t.valide && t.niveau === L && t.tx >= gx0 && t.tx <= gx1 && t.ty >= gy0 && t.ty <= gy1) aMontrer++
      }
    }
    this.compositeExige = aMontrer > 0
    const composite = h.exigerComposite(this.compositeExige) && this.compositeExige
    let montrees = 0
    for (const ct of this.champs.values()) {
      const eligible = ct.vu === this.horloge
      for (const t of ct.tuiles.values()) {
        const dedans = eligible && t.valide && t.niveau === L && t.tx >= gx0 && t.tx <= gx1 && t.ty >= gy0 && t.ty <= gy1
        const m = t.mesh
        if (!dedans) {
          if (m !== null) m.visible = false
          continue
        }
        if (m !== null) {
          // Jamais montrée sans une cible à fond transparent (garde : l'hôte
          // vient de l'exiger, il ne peut pas la refuser).
          if (!composite) {
            m.visible = false
            continue
          }
          const ox = t.tx * w
          const oy = t.ty * w
          m.position.set(cam.worldToScreenX(ox, oy), cam.worldToScreenY(ox, oy))
          m.scale.set(cam.zoom / s)
          m.rotation = cam.angle
          m.visible = true
          montrees++
        }
        t.vue = this.horloge
      }
    }
    this.montrees = montrees

    // 3. L'absorption : un mesh doux cesse d'être dessiné quand TOUTES les cases de
    // la vue que sa bbox touche portent une tuile montrée qui le contient
    // (kMax ≥ order). Sa part hors de la vue ne se voit pas.
    const grille = this.grille
    const absorbes = this.absorbes
    const vus = this.vusFrame
    vus.clear()
    let nAbs = 0
    let nNon = 0
    for (const ct of this.champs.values()) {
      if (ct.vu !== this.horloge || ct.doux.length === 0) continue
      grille.fill(Number.NEGATIVE_INFINITY, 0, nx * ny)
      // `vue` = montrée cette frame : une tuile à masque l'est seulement sous le
      // composite ; une tuile valide SANS masque n'a rien à montrer (aucune
      // cellule douce n'atteint sa partie utile) et compte toujours.
      for (const t of ct.tuiles.values()) {
        if (t.vue !== this.horloge || t.niveau !== L) continue
        grille[(t.ty - gy0) * nx + (t.tx - gx0)] = t.kMax
      }
      for (const d of ct.doux) {
        const m = d.mesh as MaillageCouverture
        let couvert = h.contenu(d) === 2
        if (couvert) {
          const ax = Math.max(gx0, Math.floor(Math.max(d.wx0, vx0) / w))
          const bx = Math.min(gx1, Math.floor(Math.min(d.wx1, vx1) / w))
          const ay = Math.max(gy0, Math.floor(Math.max(d.wy0, vy0) / w))
          const by = Math.min(gy1, Math.floor(Math.min(d.wy1, vy1) / w))
          for (let ty = ay; ty <= by && couvert; ty++) {
            for (let tx = ax; tx <= bx; tx++) {
              if (!(grille[(ty - gy0) * nx + (tx - gx0)]! >= d.order)) {
                couvert = false
                break
              }
            }
          }
        }
        if (couvert) {
          m.renderable = false
          absorbes.add(m)
          vus.add(m)
          nAbs++
        } else {
          if (absorbes.delete(m)) m.renderable = true
          nNon++
        }
      }
    }
    // Ceux qui ne sont plus éligibles cette frame (champ masqué, trait démonté,
    // mesh remplacé) redeviennent dessinables — un mesh détruit n'est plus touché.
    if (absorbes.size > vus.size) {
      for (const m of absorbes) {
        if (vus.has(m)) continue
        absorbes.delete(m)
        if (!m.destroyed) m.renderable = true
      }
    }
    this.absorbesN = nAbs
    this.nonAbsorbes = nNon
  }

  /** Lié une fois : appelé par l'hôte pour chaque champ éligible de la frame. */
  private surChamp = (calque: number, champ: ChunkField): void => {
    let ct = this.champs.get(champ)
    if (ct === undefined) {
      ct = { champ, calque, tuiles: new Map(), doux: [], vu: 0 }
      this.champs.set(champ, ct)
    }
    ct.calque = calque
    ct.vu = this.horloge
    ct.doux.length = 0
    this.parCalque.set(calque, ct)
  }

  /**
   * Le BALAYAGE DES BESOINS : parmi les tuiles que touchent les traits doux montés
   * (vue + un anneau d'une tuile, pour le pan), la plus proche du centre qui
   * manque, est perdue, ou ne contient pas encore un trait doux plus récent
   * (`kMax < order`). Les tuiles de la vue passent avant l'anneau. Ne tourne que
   * si quelque chose a changé (`aBalayer`) : au repos convergé, rien ne se relit.
   *
   * LE PLAFOND (garde D3′a, leçon n°33). Avant, un LRU évinçait en fin de frame
   * la tuile non montrée la plus ancienne : dès que vue + anneau demandaient plus
   * de `MAX_TUILES`, la tuile d'ANNEAU tout juste cuite (jamais montrée) partait
   * aussitôt, était redemandée, recuite… (×1,4 : 430 cuissons en 431 frames, au
   * repos) ; et les tuiles montrées, jamais évincées, passaient le plafond (×1,01
   * sur un calque : 72). Désormais :
   *  - ce balayage MARQUE ce qu'il demande (`demande`, et `demandeVue` pour la
   *    vue) ; une tuile qui a déjà sa texture se recuit sur place, une tuile
   *    NEUVE n'en reçoit une que si `faireDePlace` la trouve, sur la place d'une
   *    tuile moins demandée qu'elle (une tuile de la vue prend celle d'une tuile
   *    d'anneau, jamais l'inverse ; rien ne prend celle d'une tuile de la vue).
   *    Les tuiles de la vue ne font que croître, bornées par leur demande ; une
   *    tuile évincée n'est jamais redemandée avant un vrai changement (grille,
   *    traits doux, invalidation) : le balayage converge ;
   *  - LA VUE ENTIÈRE ne tient pas sous le plafond (`saturee`) : aucune tuile, le
   *    sas par le chemin d'avant. Une couverture partielle n'absorbe pas les
   *    traits doux qui en sortent — mesuré à ×1,01 sur deux calques : 64 tuiles,
   *    0 trait absorbé, p95 ≈ 42 ms contre ≈ 38 ms pour le sas. C'est la garde de
   *    grille de la leçon n°30, à la mesure de ce qui reste du plafond. Décidé AU
   *    REPOS seulement : un pan qui franchit le seuil ne fait pas basculer le
   *    mode de composition à chaque pas ; il se relit à l'arrêt.
   */
  private choisir(L: number, gx0: number, gy0: number, gx1: number, gy1: number, dpr: number, bouge: boolean): void {
    const h = this.hote
    const cam = h.camera
    const w = TEXELS / 2 ** L
    const nx = gx1 - gx0 + 1
    const ny = gy1 - gy0 + 1
    if (this.marques.length < nx * ny) this.marques = new Uint8Array(nx * ny)
    const marques = this.marques
    // Cases (champ, tuile) de la VUE que touche un trait doux cuisable.
    let demandeVue = 0
    // La meilleure tuile qui a déjà sa texture, et la meilleure qui en exige une neuve.
    let avec: ChampTuiles | null = null
    let ax0 = 0
    let ay0 = 0
    let ad = Number.POSITIVE_INFINITY
    let sans: ChampTuiles | null = null
    let sx0 = 0
    let sy0 = 0
    let sd = Number.POSITIVE_INFINITY
    let sansAnneau = false
    for (const ct of this.champs.values()) {
      if (ct.vu !== this.horloge) continue
      marques.fill(0, 0, nx * ny)
      for (const d of ct.doux) {
        if (h.contenu(d) !== 2) continue
        const ax = Math.max(gx0 - 1, Math.floor(d.wx0 / w))
        const bx = Math.min(gx1 + 1, Math.floor(d.wx1 / w))
        const ay = Math.max(gy0 - 1, Math.floor(d.wy0 / w))
        const by = Math.min(gy1 + 1, Math.floor(d.wy1 / w))
        for (let ty = ay; ty <= by; ty++) {
          for (let tx = ax; tx <= bx; tx++) {
            const anneau = tx < gx0 || tx > gx1 || ty < gy0 || ty > gy1
            if (!anneau) {
              const i = (ty - gy0) * nx + (tx - gx0)
              if (marques[i] === 0) {
                marques[i] = 1
                demandeVue++
              }
            }
            const t = ct.tuiles.get(cleDe(L, tx, ty))
            // Demandée — l'anneau aussi, caméra en mouvement comprise : ce balayage
            // ne lui prend sa place que pour une tuile de la vue (`faireDePlace`).
            if (t !== undefined) {
              t.demande = this.horloge
              if (!anneau) t.demandeVue = this.horloge
            }
            if (t !== undefined && (t.refusee || t.bloquee || (t.valide && t.kMax >= d.order))) continue
            if (anneau && bouge) continue
            const dx = ((tx + 0.5) * w - cam.x) * cam.zoom
            const dy = ((ty + 0.5) * w - cam.y) * cam.zoom
            const dist = dx * dx + dy * dy + (anneau ? 1e12 : 0)
            if (t !== undefined && t.texture !== null) {
              if (dist < ad) {
                ad = dist
                avec = ct
                ax0 = tx
                ay0 = ty
              }
            } else if (dist < sd) {
              sd = dist
              sans = ct
              sx0 = tx
              sy0 = ty
              sansAnneau = anneau
            }
          }
        }
      }
    }
    this.demandeVue = demandeVue
    if (!bouge) this.saturee = demandeVue > MAX_TUILES
    if (this.saturee) {
      if (!bouge) this.aBalayer = false
      return
    }
    // Les marques sont complètes : la place se décide maintenant.
    if (sans !== null && sd < ad && this.faireDePlace(sansAnneau)) {
      this.commencer(sans, L, sx0, sy0, dpr)
      return
    }
    if (avec !== null) {
      this.commencer(avec, L, ax0, ay0, dpr)
      return
    }
    // Une tuile demandée n'a pas pu naître — de l'anneau, ou de la vue pendant un
    // pan (la saturation ne se décide qu'au repos) : tout ce qui remplit le
    // plafond est demandé autant qu'elle. Rien ne se réarme sans un vrai changement.
    if (sans !== null) this.sansPlace++
    // Rien dans la vue alors que la caméra bouge : l'anneau reste dû au repos.
    if (!bouge) this.aBalayer = false
  }

  /**
   * Une texture de tuile peut-elle être allouée (pour une tuile de l'anneau ou
   * de la vue) ? Sous le plafond, oui. Au plafond, la place d'une tuile MOINS
   * demandée est libérée — pour une tuile d'anneau, une tuile que le balayage en
   * cours n'a pas demandée du tout (autre niveau, hors de la vue et de l'anneau,
   * calque inéligible, plus aucun trait doux cuisable) ; pour une tuile de la
   * vue, aussi une tuile de l'anneau, en dernier. Les INVALIDES d'abord (leur
   * texture ne montre plus rien), puis la moins récemment montrée. Rien de tel :
   * non, la tuile ne naît pas. Appelé par `choisir` seulement (aucun travail en
   * cours) : une seule texture naît par cuisson, le plafond tient à la tuile près.
   */
  private faireDePlace(anneau: boolean): boolean {
    let n = 0
    let vieux: Tuile | null = null
    let vieuxCt: ChampTuiles | null = null
    let vieuxCle = ''
    // Rang d'éviction : 0 = non demandée et invalide … 3 = de l'anneau et valide.
    let vieuxRang = 4
    for (const ct of this.champs.values()) {
      for (const [cle, t] of ct.tuiles) {
        if (t.texture === null) continue
        n++
        if (t.demandeVue === this.horloge) continue
        const deLAnneau = t.demande === this.horloge
        if (anneau && deLAnneau) continue
        const rang = (deLAnneau ? 2 : 0) + (t.valide ? 1 : 0)
        if (rang < vieuxRang || (rang === vieuxRang && t.vue < vieux!.vue)) {
          vieux = t
          vieuxCt = ct
          vieuxCle = cle
          vieuxRang = rang
        }
      }
    }
    if (n < MAX_TUILES) return true
    if (vieux === null || vieuxCt === null) return false
    this.detruireTuile(vieux)
    vieuxCt.tuiles.delete(vieuxCle)
    this.evictions++
    return true
  }

  /** Ouvre la cuisson d'une tuile : collecte (index de la racine, bbox ∩ tuile
   * gouttière comprise), `kMax`, tri par `order`. Un refus ou une anomalie se
   * RANGE dans la tuile (jamais de boucle sur la même demande). */
  private commencer(ct: ChampTuiles, L: number, tx: number, ty: number, dpr: number): void {
    const h = this.hote
    const s = 2 ** L
    const w = TEXELS / s
    const g = MARGE / s
    const ids: number[] = []
    let kMax = Number.NEGATIVE_INFINITY
    let refus = false
    const strokes = h.strokes
    h.index.query(tx * w - g, ty * w - g, (tx + 1) * w + g, (ty + 1) * w + g, 0, (id) => {
      const t = strokes[id]!
      if (t.layerId !== ct.calque) return
      const c = h.contenu(t)
      if (c === 0) return
      if (c === 3) refus = true
      else if (c === 2 && t.order > kMax) kMax = t.order
      ids.push(id)
    })
    const cle = cleDe(L, tx, ty)
    let tuile = ct.tuiles.get(cle)
    if (tuile === undefined) {
      tuile = { niveau: L, tx, ty, kMax: Number.NEGATIVE_INFINITY, valide: false, refusee: false, bloquee: false, texture: null, shader: null, lot: null, mesh: null, vue: 0, demande: this.horloge, demandeVue: Number.NaN }
      ct.tuiles.set(cle, tuile)
    }
    if (refus) {
      // Un trait doux non cuisable : une tuile déjà juste le RESTE (le trait est
      // plus récent qu'elle et se dessine par-dessus), elle n'est juste plus
      // recuite ; une tuile à faire n'est pas faite. Le sas garde l'image.
      this.refus++
      if (tuile.valide) tuile.bloquee = true
      else tuile.refusee = true
      return
    }
    if (kMax === Number.NEGATIVE_INFINITY || (tuile.valide && kMax <= tuile.kMax)) {
      // Un trait doux monté réclamait cette tuile, et la collecte ne l'y trouve
      // pas : la bbox de l'index et celle du trait divergent. COMPTÉ, et plus
      // redemandé avant la prochaine invalidation de la zone (n°33).
      this.anomalies++
      tuile.bloquee = true
      return
    }
    let n = 0
    for (const id of ids) if (strokes[id]!.order <= kMax) ids[n++] = id
    ids.length = n
    sortIdsByOrder(ids, strokes)
    this.travail = {
      ct,
      cle,
      tuile,
      niveau: L,
      tx,
      ty,
      echelle: s / dpr,
      ids,
      kMax,
      curseur: 0,
      temp: new ChunkField(strokes, (t, d) => h.tesseller(t, d)),
      doux: [],
      traitsDoux: [],
    }
  }

  /** Avance la cuisson jusqu'à l'échéance ; la finit (rendu, copie, masque) dès
   * que tous les traits sont posés. Une exception ABANDONNE et refuse la tuile
   * (sans quoi la reprise sauterait le trait fautif et montrerait une tuile à
   * laquelle il manque), puis remonte au filet de la frame (leçon n°189). */
  private avancer(echeance: number): void {
    const j = this.travail!
    let fini = false
    try {
      fini = this.poser(j, echeance)
      if (fini && performance.now() < echeance) this.finir(j)
    } catch (e) {
      this.echecs++
      if (this.travail === j) this.abandonner()
      j.tuile.refusee = !j.tuile.valide
      j.tuile.bloquee = j.tuile.valide
      throw e
    }
  }

  /** Pose les traits de la cuisson dans le champ temporaire jusqu'à l'échéance ;
   * rend vrai quand tous le sont. */
  private poser(j: Travail, echeance: number): boolean {
    const h = this.hote
    const strokes = h.strokes
    const s = 2 ** j.niveau
    const w = TEXELS / s
    const g = MARGE / s
    while (j.curseur < j.ids.length) {
      if (performance.now() >= echeance) return false
      const t = strokes[j.ids[j.curseur]!]!
      // Le document a pu bouger entre deux frames SANS toucher la tuile (l'écoute
      // l'aurait abandonnée) ; un trait sorti du contenu entre-temps la ferait
      // mentir : on abandonne, le balayage la reprendra.
      const c = h.contenu(t)
      if (c === 1) {
        const { geo, detail } = h.geometrie(t, j.echelle)
        if (geo.indexCount > 0) j.temp.add(t, geo, detail, false)
      } else if (c === 2) {
        // La fenêtre de la tuile (gouttière comprise) dans le repère des éléments
        // du trait : px de DESSIN relatifs à son origine (leçon n°50).
        const k = t.drawZoom
        const clip: Rect = {
          x0: (j.tx * w - g - t.originX) * k,
          y0: (j.ty * w - g - t.originY) * k,
          x1: ((j.tx + 1) * w + g - t.originX) * k,
          y1: ((j.ty + 1) * w + g - t.originY) * k,
        }
        const m = h.maillageDoux(t, j.echelle, clip)
        if (m !== null) {
          j.temp.attacherDoux(m, t.order)
          j.doux.push(m)
          j.traitsDoux.push(t)
        }
      } else {
        this.abandonner()
        return false
      }
      j.curseur++
    }
    return true
  }

  /** Rendu de la cuisson dans la cible partagée, copie dans la texture de la
   * tuile, masque, installation — dans la MÊME tâche (bascule atomique). */
  private finir(j: Travail): void {
    const h = this.hote
    const r = h.renderer
    const s = 2 ** j.niveau
    const w = TEXELS / s
    const ox = j.tx * w
    const oy = j.ty * w
    // La vue de la tuile : le coin (ox − gouttière, oy − gouttière) au texel (0, 0).
    const v = this.vue
    v.zoom = s
    v.x = ox - MARGE / s + COTE / (2 * s)
    v.y = oy - MARGE / s + COTE / (2 * s)
    j.temp.layout(v)
    this.masque.fill(0)
    for (let i = 0; i < j.doux.length; i++) {
      const m = j.doux[i]!
      const t = j.traitsDoux[i]!
      // La pose de `placerMeshTrait` dans la vue de la tuile (angle nul).
      m.position.set((t.originX - v.x) * s + COTE / 2, (t.originY - v.y) * s + COTE / 2)
      m.scale.set(s / t.drawZoom)
      m.rotation = 0
      this.marquer(m, t, ox, oy, s)
    }
    const cible = (this.cible ??= new RenderTarget({ width: COTE, height: COTE, colorTextures: 1, antialias: true, depth: true }))
    const etat = (r as Renderer & { state?: { set(st: State): void } }).state
    this.racine.addChild(j.temp.layer)
    try {
      etat?.set(ETAT_PROFONDEUR)
      r.render({ container: this.racine, target: cible, clear: true, clearColor: [0, 0, 0, 0] })
    } finally {
      this.racine.removeChild(j.temp.layer)
      etat?.set(ETAT_PROFONDEUR)
    }
    const tuile = j.tuile
    if (tuile.texture === null) {
      tuile.texture = RenderTexture.create({ width: COTE, height: COTE })
      tuile.lot = new UniformGroup({ uDepth: { value: 0, type: 'f32' } })
      this.programme ??= GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT })
      tuile.shader = new Shader({
        glProgram: this.programme,
        resources: {
          tuileLot: tuile.lot,
          uTuile: tuile.texture.source,
          uTuileSampler: tuile.texture.source.style,
        },
      })
    }
    r.renderTarget.copyToTexture(cible, tuile.texture, { x: 0, y: 0 }, { width: COTE, height: COTE }, { x: 0, y: 0 })
    // Le mesh des blocs est REMPLACÉ, jamais muté monté (leçon n°7).
    this.detruireMesh(tuile)
    const mesh = this.meshDesBlocs(tuile.shader!)
    ;(tuile.lot!.uniforms as { uDepth: number }).uDepth = Chunk.depthFor(j.kMax)
    tuile.kMax = j.kMax
    tuile.valide = true
    tuile.refusee = false
    tuile.bloquee = false
    tuile.mesh = mesh
    if (mesh !== null) {
      mesh.visible = false // l'affichage de la frame le montre, posé (leçon n°34)
      j.ct.champ.attacherTuile(mesh, j.kMax)
    }
    this.travail = null
    this.liberTravail(j)
    this.cuissons++
  }

  /** Marque les blocs que couvrent les cellules d'un maillage doux (élargies d'un
   * texel). Les cellules sont dans le repère des éléments : px de dessin relatifs
   * à l'origine du trait — leur union couvre tout pixel où M > 0, marge comprise. */
  private marquer(m: MaillageCouverture, t: StrokeRec, ox: number, oy: number, s: number): void {
    const lot = m.lot
    if (lot === null) return
    const I = lot.instances
    // texel = (origine du trait − coin utile de la tuile) × 2^L + local × 2^L / drawZoom
    const k = s / t.drawZoom
    const bx = (t.originX - ox) * s
    const by = (t.originY - oy) * s
    const masque = this.masque
    for (let c = 0; c < lot.nCellules; c++) {
      const q = c * FLOTTANTS_PAR_CELLULE
      const cx = I[q]!
      const cy = I[q + 1]!
      const tc = I[q + 2]!
      const a = Math.max(0, Math.floor((bx + cx * k - 1) / BLOC))
      const b = Math.min(BLOCS - 1, Math.floor((bx + (cx + tc) * k + 1) / BLOC))
      const e = Math.max(0, Math.floor((by + cy * k - 1) / BLOC))
      const f = Math.min(BLOCS - 1, Math.floor((by + (cy + tc) * k + 1) / BLOC))
      for (let y = e; y <= f; y++) for (let x = a; x <= b; x++) masque[y * BLOCS + x] = 1
    }
  }

  /** Le mesh des blocs couverts — un quad par suite de blocs d'une rangée ; `null`
   * quand aucune cellule n'atteint la partie utile. */
  private meshDesBlocs(shader: Shader): Mesh<Geometry, Shader> | null {
    const masque = this.masque
    let n = 0
    for (let y = 0; y < BLOCS; y++) {
      for (let x = 0; x < BLOCS; ) {
        if (masque[y * BLOCS + x] === 0) {
          x++
          continue
        }
        while (x < BLOCS && masque[y * BLOCS + x] === 1) x++
        n++
      }
    }
    if (n === 0) return null
    const pos = new Float32Array(n * 8)
    const idx = new Uint32Array(n * 6)
    let q = 0
    for (let y = 0; y < BLOCS; y++) {
      for (let x = 0; x < BLOCS; ) {
        if (masque[y * BLOCS + x] === 0) {
          x++
          continue
        }
        const a = x
        while (x < BLOCS && masque[y * BLOCS + x] === 1) x++
        const x0 = a * BLOC
        const x1 = x * BLOC
        const y0 = y * BLOC
        const y1 = (y + 1) * BLOC
        const p = q * 8
        pos[p] = x0
        pos[p + 1] = y0
        pos[p + 2] = x1
        pos[p + 3] = y0
        pos[p + 4] = x0
        pos[p + 5] = y1
        pos[p + 6] = x1
        pos[p + 7] = y1
        const v = q * 4
        const i = q * 6
        idx[i] = v
        idx[i + 1] = v + 1
        idx[i + 2] = v + 2
        idx[i + 3] = v + 1
        idx[i + 4] = v + 3
        idx[i + 5] = v + 2
        q++
      }
    }
    const geometry = new Geometry({ attributes: { aPosition: { buffer: pos, format: 'float32x2' } }, indexBuffer: idx })
    const mesh = new Mesh({ geometry, shader })
    // Elle REMPLACE (blend `none`) ; profondeur testée, jamais écrite — comme un
    // trait doux (D1) : le test garde l'encre plus récente, et un mesh hors champ
    // dessiné après (glisser, verrou d'épaisseur) n'est pas masqué par elle.
    mesh.state.depthTest = true
    mesh.state.depthMask = false
    mesh.blendMode = 'none'
    return mesh
  }

  /** La tuile est PERDUE (invalidée) : son mesh part, sa texture reste pour la
   * prochaine cuisson (pas de réallocation par retouche). */
  private perdre(t: Tuile): void {
    t.valide = false
    t.refusee = false
    t.bloquee = false
    this.detruireMesh(t)
  }

  private detruireMesh(t: Tuile): void {
    const m = t.mesh
    if (m === null) return
    t.mesh = null
    const geo = m.geometry
    if (!m.destroyed) {
      m.removeFromParent()
      m.destroy()
    }
    geo.destroy(true)
  }

  /** Une invalidation a pris : les meshes doux reprennent l'image TOUT DE SUITE
   * — un rendu hors ticker entre l'invalidation et la frame suivante ne doit pas
   * voir un trou ; la frame les réabsorbe (le repos est déjà noté). */
  private noterInvalidation(): void {
    this.invalidations++
    this.aBalayer = true
    this.relacher()
  }

  private relacher(): void {
    for (const m of this.absorbes) if (!m.destroyed) m.renderable = true
    this.absorbes.clear()
  }

  /** Portes fermées : rien n'est montré, tout le sas est dessinable, aucune
   * cuisson ; `rendreDirect` : le composite n'est plus exigé (hors capture). */
  private eteindre(rendreDirect: boolean): void {
    // AVANT la sortie rapide : un document remplacé (champs détruits, nettoyés
    // plus haut) ne doit pas laisser le suivant en composite exigé — un document
    // sans trait doux retrouve le chemin d'avant, au bit.
    if (rendreDirect && this.compositeExige) {
      this.compositeExige = false
      this.hote.exigerComposite(false)
    }
    this.montrees = 0
    this.absorbesN = 0
    if (this.champs.size === 0 && this.absorbes.size === 0 && this.travail === null) return
    for (const ct of this.champs.values()) for (const t of ct.tuiles.values()) if (t.mesh !== null) t.mesh.visible = false
    this.relacher()
    if (this.travail !== null) this.abandonner()
  }

  private abandonner(): void {
    const j = this.travail
    if (j === null) return
    this.travail = null
    this.abandons++
    this.aBalayer = true
    this.liberTravail(j)
  }

  private liberTravail(j: Travail): void {
    for (const m of j.doux) {
      m.removeFromParent()
      m.destroy()
    }
    j.doux.length = 0
    j.traitsDoux.length = 0
    j.temp.destroy()
    j.temp.layer.destroy()
  }

  private liberer(ct: ChampTuiles): void {
    for (const t of ct.tuiles.values()) this.detruireTuile(t)
    ct.tuiles.clear()
  }

  private detruireTuile(t: Tuile): void {
    this.detruireMesh(t)
    t.shader?.destroy()
    t.texture?.destroy(true)
    t.shader = null
    t.texture = null
    t.valide = false
  }

  /** La bbox monde touche-t-elle la tuile, gouttière comprise ? */
  private static touche(L: number, tx: number, ty: number, x0: number, y0: number, x1: number, y1: number): boolean {
    const s = 2 ** L
    const w = TEXELS / s
    const g = MARGE / s
    return tx * w - g <= x1 && (tx + 1) * w + g >= x0 && ty * w - g <= y1 && (ty + 1) * w + g >= y0
  }

  /** Sonde de banc. */
  etat(): Record<string, unknown> {
    let valides = 0
    let refusees = 0
    let bloquees = 0
    let textures = 0
    for (const ct of this.champs.values()) {
      for (const t of ct.tuiles.values()) {
        if (t.valide) valides++
        if (t.refusee) refusees++
        if (t.bloquee) bloquees++
        if (t.texture !== null) textures++
      }
    }
    return {
      actif: this.actif,
      suspendu: this.suspendu,
      niveau: this.niveau,
      champs: this.champs.size,
      valides,
      refusees,
      bloquees,
      textures,
      montrees: this.montrees,
      absorbes: this.absorbesN,
      nonAbsorbes: this.nonAbsorbes,
      travail: this.travail === null ? null : { cle: this.travail.cle, kMax: this.travail.kMax, curseur: this.travail.curseur, n: this.travail.ids.length },
      // Convergé = aucun travail ET aucun balayage dû (le dernier n'a rien trouvé).
      aBalayer: this.aBalayer,
      // Les portes de la dernière frame : fermées, rien n'est montré ni cuit.
      ouvert: this.ouvert,
      // Depuis la dernière modification du document (le repos de `REPOS_MS`).
      reposMs: Math.round(performance.now() - this.derniereInvalidation),
      appels: this.appels,
      cuisable: this.cuisableDernier,
      cuissons: this.cuissons,
      abandons: this.abandons,
      refus: this.refus,
      echecs: this.echecs,
      invalidations: this.invalidations,
      anomalies: this.anomalies,
      saturee: this.saturee,
      demandeVue: this.demandeVue,
      sansPlace: this.sansPlace,
      evictions: this.evictions,
      dernierMs: +this.dernierMs.toFixed(3),
    }
  }

  /** Sonde de banc : les tuiles montrées (calque, niveau, case, kMax). */
  tuilesMontrees(): { calque: number; niveau: number; tx: number; ty: number; kMax: number }[] {
    const out: { calque: number; niveau: number; tx: number; ty: number; kMax: number }[] = []
    for (const ct of this.champs.values()) {
      for (const t of ct.tuiles.values()) if (t.mesh !== null && t.mesh.visible) out.push({ calque: ct.calque, niveau: t.niveau, tx: t.tx, ty: t.ty, kMax: t.kMax })
    }
    return out
  }
}
