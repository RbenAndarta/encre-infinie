import { Matrix, RenderTexture, State, type Container, type Renderer } from 'pixi.js'
import type { Camera } from './camera'
import type { OpPhoto } from './types'
import type { LayerStack } from './layers'
import { onPopoverChange, togglePopover } from './tools'
import { hubVue } from './prefs'
import { poserLectures, poserValeur } from './panneau-ui'
import { refleterMenu } from './menu-ui'

/**
 * VAGUE 7, TRANCHE 1 — EXPORT PNG / JPEG (docs/vague7-tranches.md rangée 7.1).
 *
 * Jusqu'ici, RIEN ne sortait du navigateur : zéro `toBlob`, zéro `download` dans
 * tout `src/`. C'est le manque n°1 des trois audits de parité, et cette tranche
 * le ferme pour le raster.
 *
 * LA DÉCISION DE FOND (plan §1 B) : on n'écrit PAS un second chemin de rendu.
 * La sémantique visuelle du document ne vit pas dans les traits, elle vit dans
 * `LayerStack.compose` — accumulateur ping-pong, 25 blend modes W3C, bandes de
 * profondeur de la gomme, Alpha Lock, masques d'écrêtage, fond. Exporter, c'est
 * donc **poser la caméra sur le cadre voulu, laisser le VRAI composite faire son
 * travail, capturer, et tout restaurer au bit**. Un exporteur qui re-tessellerait
 * de son côté serait un second jeu de bugs, et il divergerait à la première
 * tranche suivante.
 *
 * Les trois conséquences, qui sont les trois difficultés de la tranche :
 *
 *  1. **Il faut DRAINER avant de capturer** (mur n°1). Le rendu est différé et
 *     budgété : au premier passage sur une zone jamais visitée, la cuisson est
 *     étalée sur plusieurs frames et deux fondus tournent en plus. Sans drain,
 *     un export de zone froide sort à moitié cuit — un bug invisible en
 *     développement (on exporte toujours ce qu'on vient de regarder) et
 *     systématique à l'usage (on exporte justement ce qu'on ne regarde pas).
 *     Le drain est BORNÉ, et ce qu'il n'a pas fini se solde par un REFUS chiffré,
 *     jamais par une image qui ment. Contre-preuve câblée : `exportSabotage`.
 *  2. **Il faut un PLAFOND DE PIXELS** (mur n°2). Un canvas infini n'a pas de
 *     bord : « tout le dessin » peut demander un raster arbitrairement grand.
 *     Le plafond est LU au runtime (`MAX_TEXTURE_SIZE`), pas supposé, et le refus
 *     s'ANNONCE avec ses chiffres (règle UX de Reda).
 *  3. **La caméra doit revenir EXACTEMENT où elle était** — les six champs
 *     (`x, y, zoom, tx, ty, tzoom`) et pas seulement la pose rendue : ne
 *     restaurer que `x/y/zoom` ferait repartir le lissage vers l'ancienne cible
 *     et la vue « glisserait » toute seule après l'export. Plus l'angle, le
 *     viewport et l'inertie. Preuve : `__encre.pose()` avant/après.
 *
 * TOUT SE JOUE DANS UNE SEULE TÂCHE JS (aucun `await` entre la sauvegarde de la
 * pose et sa restauration). C'est ce qui rend la promesse « la caméra ne bouge
 * pas » littéralement vraie à l'œil : le navigateur ne peint pas au milieu d'une
 * tâche, donc la pose d'export n'est JAMAIS affichée. Le prix est assumé et
 * nommé par le plan (§6.1) : un export fige la frame le temps du drain et de la
 * capture. Le seul `await` est celui de l'encodage, après restauration.
 */

/**
 * Les CADRES. La 7.1 en livrait deux (décision B) ; la 7.8 ajoute les deux que
 * le plan lui réservait — le rectangle tiré à la main et la sélection.
 *
 * TROIS D'ENTRE EUX SONT LE MÊME CODE : « tout le dessin », « région » et
 * « sélection » ne diffèrent que par le RECTANGLE MONDE qu'ils visent, et
 * l'hôte le fournit (`rectangleCadre`). Seul « vue actuelle » est à part, parce
 * qu'il ne touche pas la caméra du tout. C'est ce qui a rendu la 7.8 petite :
 * deux cadres de plus n'ont pas demandé un second pilotage de caméra.
 */
export type ExportCadre = 'vue' | 'tout' | 'region' | 'selection'
export type ExportFormat = 'png' | 'jpeg'

/**
 * LE SVG PARTAGE LE PANNEAU (7.6), il n'en ouvre pas un second — et ce n'est pas
 * qu'une économie de DOM : le cadre (« Vue actuelle » / « Tout le dessin ») et
 * le fond sont les MÊMES notions, et la ligne de lecture qui annonce un refus
 * AVANT le clic est le comportement qu'on veut aussi pour lui. Ce que le raster
 * ne partage pas — taille, qualité JPEG — se cache quand le format est vectoriel.
 *
 * L'exporteur ne sait rien du SVG : il appelle ces deux fonctions, que `main.ts`
 * lui donne. Rien de la géométrie ne remonte ici.
 */
export interface SvgHooks {
  planifier(
    cadre: ExportCadre,
    fond: boolean,
    format: FormatVectoriel,
  ): { refus: string | null; lecture: string; avertissements: string[]; lecturesUi: string[] }
  exporter(cadre: ExportCadre, fond: boolean, format: FormatVectoriel): void
}

/** Les formats que le panneau délègue à `main.ts` (7.6 puis 7.7). */
export type FormatVectoriel = 'svg' | 'pdf'

/** UN NIVEAU DE PHOTO que la pose de capture demande (calque-image T7) : l'image,
 * son empreinte et ses dimensions, et le côté de niveau que la densité du cadre
 * exige — et (image-T8b) la clef de niveau et la liste d'ajustements qu'il cuit. */
export interface BesoinPhoto {
  id: number
  img: string
  cle: string
  ops: readonly OpPhoto[] | null
  w: number
  h: number
  cote: number
}

/** Les niveaux de photo PRÉPARÉS (décodés) d'un export. `poser` : DANS la tâche
 * de capture, avant le drain — le refus chiffré, ou `null`. `annulation` : la
 * raison d'abandonner pendant l'attente du repos (Échap, document changé), ou
 * `null`. `lacher` : les octets décodés partent (idempotent ; toujours appelé
 * en sortie). */
export interface NiveauxPrepares {
  poser(): string | null
  annulation(): string | null
  lacher(): void
}

/** La pose LOCALE de la caméra, et son angle — la vue que la sonde a mesurée. */
export interface PoseVue {
  nd: number
  x: number
  y: number
  z: number
  angle: number
}

export interface ExportDemande {
  cadre: ExportCadre
  format: ExportFormat
  /**
   * DEUX UNITÉS SOUS UN SEUL CHAMP, et c'est le cadre qui tranche (leçon n°50 :
   * un nombre sans son référentiel ne veut rien dire — d'où ce commentaire et la
   * ligne de lecture, qui NOMME l'unité à l'écran) :
   *  - `vue`  : multiplicateur des pixels RÉELS de l'écran (1 = ce que la dalle
   *             affiche, densité comprise) ;
   *  - `tout` : plus grand côté visé, en pixels ; 0 = NATIF (1 px par unité de
   *             dessin, le « zoom 1 » du document).
   */
  taille: number
  /** Vrai = fond du canvas ; faux = transparent. Forcé vrai en JPEG. */
  fond: boolean
  /** JPEG seulement, 0..1. */
  qualite: number
  /** Banc : capturer sans déclencher le téléchargement. */
  telecharger?: boolean
  /**
   * Budget de cuisson avant capture, en ms (défaut `DRAIN_MS`). La vignette de
   * document (7.4) en demande un COURT : elle se refuse plutôt que de faire
   * attendre une bascule de quatre secondes, et un refus de vignette est sans
   * gravité — on garde la dernière bonne (leçons n°43/48).
   */
  drainMs?: number
  /**
   * Capture MUETTE (7.4). Une vignette n'est pas une commande de l'utilisateur :
   * ses refus se lisent dans la Galerie, jamais dans un bandeau qui parlerait
   * d'un « export refusé » que personne n'a demandé. Réservé aux appelants
   * INTERNES — tout ce qui part d'un clic garde sa voix (règle UX de Reda : les
   * refus s'annoncent, à celui qui a demandé quelque chose).
   */
  silencieux?: boolean
  /**
   * L'ÉCRAN EST REMIS EN ÉTAT PAR L'APPELANT (défaut : par l'exporteur).
   *
   * ⚠️ CE N'EST PAS UNE OPTIMISATION, C'EST UNE QUESTION DE QUI SAIT. La
   * repeinture du `finally` répare l'écran après les changements de caméra et
   * de viewport que l'exporteur a faits LUI-MÊME ; elle a donc lieu à la pose
   * qu'il vient de restaurer. Un appelant qui a posé sa PROPRE pose et sa
   * propre taille avant d'appeler (la façade de pilotage, T7) verrait
   * l'exporteur repeindre une frame complète d'un état que personne ne
   * regardera, puis devrait tout restaurer et repeindre une seconde fois :
   * mesuré à ~150 ms par capture, le terme le plus cher de la commande.
   *
   * Ce qu'il doit alors garantir, et que la façade garantit : remettre la
   * caméra, l'angle, le viewport et la taille du renderer, puis marquer la
   * caméra sale. L'horloge des chunks, elle, se remet seule — le ticker
   * principal la réécrit à chaque frame.
   */
  repeindre?: boolean
  /**
   * LES PHOTOS À LA DENSITÉ DU CADRE (calque-image T7) — posé par
   * `exporterAvecPhotos` seulement. `'sonder'` : une photo absente ou sous sa
   * densité fait rendre ses BESOINS (`ExportBilan.besoinsPhotos`) sans rien
   * produire ; des niveaux préparés : posés après la pose d'export, et une photo
   * encore sous sa densité fait REFUSER. Absent : l'ancien contrat (vignettes,
   * captures de la façade) — la sonde de l'hôte nomme ce qui manque.
   */
  photos?: 'sonder' | NiveauxPrepares
  /**
   * Cadre « vue » : la pose à capturer, ÉPINGLÉE (T7, garde m1) — celle que la
   * sonde a mesurée au clic. La caméra a pu bouger pendant la préparation ; la
   * seconde capture photographie ce qui a été demandé, pas la vue d'arrivée.
   */
  poseVue?: PoseVue
}

export interface ExportPlan {
  /** Pixels de l'image produite. */
  w: number
  h: number
  /** Cadre LOGIQUE rendu (unités de `renderer.screen`) et sa densité. */
  cadreW: number
  cadreH: number
  resolution: number
  /** Rectangle MONDE cadré (`tout` seulement). */
  monde: { x0: number; y0: number; x1: number; y1: number } | null
  /** Mémoire brute de l'image seule (RGBA), pour la ligne de lecture. */
  octets: number
  /** Non nul = rien ne sera exporté, et voici pourquoi, avec les chiffres. */
  refus: string | null
  /** Le refus en une ligne courte pour le panneau (cause · sortie) ; le
   * détail chiffré reste `refus`, recopié dans l'Aide. */
  refusCourt?: string | null
  lecture: string
  /**
   * Ce que l'image AURA de différent de l'aperçu, dit AVANT le clic. Jumeau de
   * celui du planificateur vectoriel : jamais une divergence découverte après
   * coup dans un fichier déjà écrit.
   */
  avertissements: string[]
  /** Le DEVIS des photos du cadre (T7) — combien, et la mémoire de niveaux que
   * leur densité d'export demandera ; `null` sans photo. */
  photos: string | null
}

export interface ExportBilan {
  ok: boolean
  refus: string | null
  w: number
  h: number
  cadre: ExportCadre
  format: ExportFormat
  /** Traits qu'il restait à cuire quand le drain a rendu la main (0 = propre). */
  reste: number
  /** L'image montre-t-elle des TUILES du champ lointain (approximation) ? */
  tuiles: boolean
  ms: number
  drainMs: number
  fichier: string | null
  /** Ce que la pose de capture a demandé et qui manque (`photos: 'sonder'`). */
  besoinsPhotos?: BesoinPhoto[]
}

/**
 * PLAFOND DE CÔTÉ, en dernier recours. La vraie borne est lue au runtime
 * (`MAX_TEXTURE_SIZE` / `MAX_RENDERBUFFER_SIZE`, typiquement 16 384 sur Apple
 * silicon) ; ce chiffre-ci ne mord que si le GPU annonce plus grand que ce que
 * la machine plancher peut porter.
 */
const PLAFOND_COTE = 8192

/**
 * PLAFOND DE SURFACE, 12 mégapixels — la borne qui mord réellement, et elle est
 * dictée par la MÉMOIRE, pas par le GPU.
 *
 * Comptage par pixel d'image, cas composite le plus lourd (blend avancé +
 * écrêtage), tel qu'il s'alloue pendant la capture :
 *
 *   backbuffer MSAA×4 ................ 16 o     accumulateur A ......... 4 o
 *   RT de composition, couleur ×4 .... 16 o     accumulateur B ......... 4 o
 *   RT de composition, depth+stencil . 16 o     masque d'écrêtage ...... 4 o
 *   RT d'extraction (MSAA×4 + résolue) 20 o     lecture + canvas 2D .... 8 o
 *   RT d'extraction, depth+stencil ... 16 o
 *   (+4 o : le RT de composition a aussi sa texture résolue à côté du MSAA)
 *                                                                 total ≈ 108 o
 *
 * La dernière ligne est celle de la dette B54 (`capturerCanvas`) : un
 * `depth24-stencil8` multi-échantillonné ×4 comme sa couleur, sans lequel
 * l'export empile dans l'ordre d'insertion là où l'écran empile par profondeur.
 *
 * 12 Mpx ≈ **1,3 Go transitoire** au pire, ≈ 0,8 Go dans le cas courant (un
 * calque, blend normal, pas d'écrêtage) — sur la machine PLANCHER de 8 Go. C'est
 * délibérément conservateur : au-delà, ce n'est plus une lenteur mais un onglet
 * qui meurt, et la règle est qu'un refus s'annonce. 12 Mpx laisse passer le 4K
 * UHD (3 840 × 2 160 = 8,3 Mpx), un 4 000 × 3 000 et le preset 4096 en 3:2.
 *
 * ⚠️ DÉCISION DU 2026-09-02 (B54, campagne de finalisation) : le tampon de
 * profondeur de l'extraction a fait passer le coût de 84 à ~108 o/px. Baisser
 * à 10 Mpx aurait REFUSÉ le preset 4096 px en 3:2 (11,2 Mpx) et en 16:10
 * (10,5 Mpx) — une régression produit pour tenir un chiffre ; on garde 12 Mpx
 * et la promesse devient 1,3 Go transitoires, le temps d'un export voulu.
 * RÉVERSIBLE en une constante ; à rejuger avec Reda au gate sur SA machine.
 *
 * ⚠️ Ce chiffre est une ESTIMATION d'allocation, pas une mesure de pic réel
 * (je ne peux pas instrumenter la RAM du navigateur) : il est à rejuger avec
 * Reda au gate, sur sa machine.
 */
const PLAFOND_PIXELS = 12_000_000

/**
 * Budget de DRAIN, en millisecondes. Au-delà, l'export refuse au lieu de
 * photographier un dessin à moitié monté. Généreux (un export n'est pas une
 * frame) mais fini : c'est le seul rempart contre un onglet qui gèle sur un
 * document d'un million de traits.
 */
const DRAIN_MS = 4000

/**
 * DÉLAI DE PRÉPARATION DES PHOTOS (T7), en millisecondes — décodage des niveaux
 * à la densité du fichier, un à la fois. Un 4 096² se décode en une à deux
 * secondes sur la machine plancher ; au-delà de ce délai l'export REFUSE, en le
 * disant, plutôt que de sortir une photo floue.
 */
const DELAI_PHOTOS_MS = 20000

/** Le pas de la vérification du repos (ms) : un tick, sans dépendre du rAF (gelé
 * dans un onglet masqué). */
const PAS_REPOS_MS = 16

/** Le refus INTERNE de la passe de sonde : jamais dit, jamais un fichier. */
const PHOTOS_A_PREPARER = 'photos à préparer'

/** Transparent, et c'est `noColor` de `generateTexture` à l'identique : le fond
 * opaque, s'il est demandé, se pose plus tard en `destination-over`. */
const VIDE: [number, number, number, number] = [0, 0, 0, 0]
/** Le cadre d'extraction est ancré en (0, 0) et `stage` n'a pas de transform :
 * la matrice de passe est l'identité, comme le `translate(-region.x, -region.y)`
 * de `generateTexture`. Constante, jamais mutée. */
const SANS_DECALAGE = new Matrix()
/** L'état GL posé avant la capture : `depthMask` vrai (défaut de `State`), le
 * reste neutre — voir `capturerCanvas`. */
const ETAT_CAPTURE = new State()

/** Ce que l'exporteur demande à `main.ts` — le moteur reste chez lui. */
export interface ExportHote {
  renderer: Renderer
  /** Racine de la scène : tuiles + calques composés, dans l'ordre du rendu. */
  stage: Container
  camera: Camera
  stack: LayerStack
  /**
   * Le RECTANGLE MONDE d'un cadre, ou `null` s'il n'y en a pas (document sans
   * encre, aucune région choisie, aucune sélection). La vérité se prouve sur
   * `strokes[]`, jamais sur le champ de chunks (leçon n°48).
   */
  rectangleCadre(cadre: ExportCadre): { x0: number; y0: number; x1: number; y1: number } | null
  /** Ouvre le mode « choisir une région » (7.8). */
  choisirRegion(): void
  /** Ce que ce cadre-ci coûte en fidélité, ou `null`. Lu par le panneau et
   * affiché AVANT le clic : le raster ne sait pas masquer hors sélection, et il
   * doit le dire avec son chiffre plutôt que de rogner en silence. */
  noteCadre(cadre: ExportCadre): string | null
  /** Un geste est-il en cours ? On n'exporte pas sous la pointe. */
  gesteActif(): boolean
  /** Surcouches d'UI (cadre de sélection, lasso, lame, curseur de gomme) : elles
   * disent un état de l'outil, jamais le document — jamais dans une image. */
  surcouches(visibles: boolean): void
  /** Teinte de sélection : même raison. Passe par le chemin existant du
   * remplissage (T8), pas par un second. */
  teinteSelection(on: boolean): void
  /**
   * Cuit tout le différé pour la pose COURANTE et rend ce qui reste :
   * `reste` = traits encore en file, `couverture` = le champ lointain a fini de
   * cuire ses tuiles (toujours vrai hors champ lointain). L'un ou l'autre en
   * défaut = l'image serait incomplète, et l'export refuse.
   */
  drainer(budgetMs: number): { reste: number; tuiles: boolean; couverture: boolean; grille?: boolean; etageTropDense?: boolean }
  /** Les niveaux de photo que la DERNIÈRE pose de capture a demandés et qui
   * manquent (absents, ou sous la densité du cadre) — lus après le drain. */
  besoinsPhotos(): BesoinPhoto[]
  /** Décode ces niveaux hors de la capture (asynchrone, sous `delaiMs`) : les
   * niveaux prêts à poser, ou le refus chiffré. */
  preparerPhotos(besoins: readonly BesoinPhoto[], delaiMs: number): Promise<NiveauxPrepares | string>
  /** Le devis des photos d'un cadre (`monde` nul : la vue), `pxParUnite` = px du
   * fichier par unité de dessin de la racine. */
  devisPhotos(monde: { x0: number; y0: number; x1: number; y1: number } | null, pxParUnite: number): string | null
  /** La toile est-elle AU REPOS (aucun geste, caméra posée, aucune entrée
   * depuis ≥ 400 ms) ? La seconde capture d'un export à photos n'attend qu'elle
   * (T7, garde M1 : jamais un gel entre deux traits). */
  auRepos(): boolean
  /** Les rebasages de la racine depuis le chargement — la vue du clic est en
   * coordonnées de racine : un rite pendant la préparation la rend fausse. */
  rebasages(): number
  /** Re-rend une frame complète tout de suite (après restauration). */
  repeindre(): void
  /** A99 a2-1 (m2) : la fin d'une capture, dans le `finally`, repeinture ou non. */
  finCapture?(): void
  toast(msg: string): void
}

// ------------------------------------------------------------------ lisibilité

/** La pose RENDUE d'une pose locale : `x/y/z`, sans les cibles. */
function xyz(p: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  return { x: p.x, y: p.y, z: p.z }
}

function nb(n: number): string {
  return Math.round(n).toLocaleString('fr-FR')
}

function mo(octets: number): string {
  return (octets / 1048576).toFixed(1).replace('.', ',') + ' Mo'
}

function dec(n: number, k = 1): string {
  return n.toFixed(k).replace('.', ',')
}

// ------------------------------------------------------------------- l'export

export class Exporteur {
  /** Lu UNE fois au premier plan : `getParameter` est un aller-retour GL. */
  private coteMax = 0
  /** Dernière image capturée — gardée pour le banc (`__encre.exportPixel`) et
   * pour l'encodage, qui est asynchrone et ne doit pas la voir disparaître. */
  private dernier: HTMLCanvasElement | null = null
  /** CONTRE-PREUVE du mur n°1 (leçon n°75, temps 1) : saute le drain. Sans ce
   * témoin, « l'export drainé est correct » ne qualifierait que le silence — il
   * faut avoir VU la sonde dire « défaut » drain retiré. Hors production : rien
   * dans l'interface ne l'arme. */
  sabotageDrain = false
  /** CONTRE-PREUVE de T7 (garde m1) : la seconde capture d'un export « vue » à
   * photos prend la vue COURANTE au lieu de la vue du clic. Hors production. */
  sabotageEpingle = false

  constructor(private hote: ExportHote) {}

  /** `MAX_TEXTURE_SIZE` et `MAX_RENDERBUFFER_SIZE` LUS au runtime, pas supposés
   * (mur n°2) : le RT de composition est un renderbuffer multi-échantillonné, le
   * RT d'extraction une texture — les deux bornes comptent. */
  private lireCoteMax(): number {
    if (this.coteMax > 0) return this.coteMax
    const gl = (this.hote.renderer as unknown as { gl?: WebGL2RenderingContext }).gl
    let cote = PLAFOND_COTE
    if (gl) {
      const tex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
      const rb = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number
      if (tex > 0) cote = Math.min(cote, tex)
      if (rb > 0) cote = Math.min(cote, rb)
    }
    this.coteMax = cote
    return cote
  }

  /**
   * JPEG N'A PAS D'ALPHA. La contrainte vit ICI, dans le modèle, et pas dans le
   * panneau qui grise la case : sinon `__encre.exporter({format:'jpeg',
   * fond:false})` produirait une image au fond NOIR sans que personne le dise —
   * une seule vérité par règle, et c'est celle que tous les appelants traversent.
   */
  private normaliser(d: ExportDemande): ExportDemande {
    return d.format === 'jpeg' && !d.fond ? { ...d, fond: true } : d
  }

  /**
   * Ce que l'export produirait, SANS rien toucher. Rend les pixels exacts, la
   * mémoire, la ligne de lecture, et le refus s'il y en a un — c'est cette
   * fonction qui alimente le panneau à chaque changement de réglage, de sorte
   * qu'un refus soit lisible AVANT le clic et pas après (règle UX de Reda).
   */
  planifier(demande: ExportDemande): ExportPlan {
    const d = this.normaliser(demande)
    const r = this.hote.renderer
    const coteMax = this.lireCoteMax()
    let w = 0
    let h = 0
    let cadreW = 0
    let cadreH = 0
    let resolution = 1
    let monde: ExportPlan['monde'] = null
    let hypothese = ''

    if (d.cadre === 'vue') {
      // Le cadre est la fenêtre TELLE QU'ELLE EST : même viewport, même zoom,
      // même angle, même culling, même LOD. `taille` ne multiplie que la
      // DENSITÉ de pixels — la caméra n'est pas touchée du tout dans ce cadre.
      cadreW = Math.floor(r.screen.width)
      cadreH = Math.floor(r.screen.height)
      resolution = r.resolution * d.taille
      w = Math.round(cadreW * resolution)
      h = Math.round(cadreH * resolution)
      hypothese = `Vue actuelle ×${d.taille} — fenêtre ${nb(cadreW)} × ${nb(cadreH)} à ${dec(r.resolution, 1)} px/pt`
    } else {
      const b = this.hote.rectangleCadre(d.cadre)
      if (!b) {
        const m =
          d.cadre === 'region'
            ? "Aucune région choisie — cliquez « Choisir une région » pour tirer un rectangle"
            : d.cadre === 'selection'
              ? 'Aucune sélection — sélectionnez des traits au lasso'
              : 'Rien à exporter — aucune encre visible dans le document'
        return {
          w: 0, h: 0, cadreW: 0, cadreH: 0, resolution: 1, monde: null, octets: 0,
          refus: m, lecture: m, avertissements: [], photos: null,
          refusCourt: d.cadre === 'region' ? 'Aucune région choisie' : d.cadre === 'selection' ? 'Aucune sélection' : 'Aucune encre visible',
        }
      }
      monde = b
      const bw = Math.max(b.x1 - b.x0, 1e-9)
      const bh = Math.max(b.y1 - b.y0, 1e-9)
      const grand = Math.max(bw, bh)
      // `taille === 0` = NATIF : 1 px par unité de dessin. C'est le réglage qui
      // fait exister le mur n°2 pour de vrai — sur un canvas infini, il demande
      // volontiers des gigapixels, et c'est très bien : c'est là que le refus
      // chiffré doit répondre.
      const facteur = d.taille === 0 ? 1 : d.taille / grand
      w = Math.max(1, Math.round(bw * facteur))
      h = Math.max(1, Math.round(bh * facteur))
      cadreW = w
      cadreH = h
      resolution = 1
      const quoi =
        d.cadre === 'region' ? 'Région choisie' : d.cadre === 'selection' ? 'Sélection' : 'Tout le dessin'
      hypothese =
        d.taille === 0
          ? `${quoi}, natif — 1 px par unité de dessin, cadre de ${nb(bw)} × ${nb(bh)} unités`
          : `${quoi} — ${nb(d.taille)} px de plus grand côté, cadre de ${nb(bw)} × ${nb(bh)} unités`
    }

    const octets = w * h * 4
    const refusBref = this.refuser(d, w, h, coteMax, monde)
    const refus = refusBref?.long ?? null
    const refusCourt = refusBref?.court ?? null
    const lecture = refus
      ? refus
      : `${nb(w)} × ${nb(h)} px — ${mo(octets)} de pixels bruts (RGBA). ${hypothese}.`
    /**
     * LA NETTETÉ EST LE SEUL EFFET DE LA VAGUE DONT LE RAYON EST EN PIXELS
     * D'ÉCRAN, et c'est ici que ça change le LIVRABLE : elle s'applique aux
     * texels de la CIBLE, donc un export ×4 rend une netteté quatre fois plus
     * fine que ce que l'aperçu montrait. Ni un bug ni un refus — l'image est
     * juste, elle n'est simplement pas celle qu'on regardait. Le dire avant le
     * clic est tout ce qu'on doit à l'utilisateur (relevé par la relecture
     * adverse).
     */
    const avertissements: string[] = []
    if (resolution !== 1) {
      const net = this.hote.stack
        .layers()
        .find((l) => this.hote.stack.fxEngage(l.id, 'sharpen') !== null && this.hote.stack.alphaOf(l.id) > 0)
      if (net) {
        avertissements.push(
          `la netteté de « ${net.name} » s'applique aux pixels du FICHIER : à ×${resolution}, elle sortira plus fine que dans l'aperçu`,
        )
      }
    }
    // Le DEVIS DES PHOTOS (T7) : px du fichier par unité de dessin — le facteur
    // du cadre, ou le zoom de la vue à la densité du fichier.
    const pxParUnite = monde === null ? this.hote.camera.zoom * resolution : w / Math.max(monde.x1 - monde.x0, 1e-9)
    const photos = refus === null ? this.hote.devisPhotos(monde, pxParUnite) : null
    return { w, h, cadreW, cadreH, resolution, monde, octets, refus, refusCourt, lecture, avertissements, photos }
  }

  /** Le refus, chiffré, ou `null`. Il dit toujours ce qui EST possible : un
   * refus qui ne nomme pas la sortie est une porte fermée sans poignée. */
  private refuser(
    d: ExportDemande,
    w: number,
    h: number,
    coteMax: number,
    monde: ExportPlan['monde'],
  ): { long: string; court: string } | null {
    if (w <= coteMax && h <= coteMax && w * h <= PLAFOND_PIXELS) return null
    const cause =
      w > coteMax || h > coteMax
        ? `le maximum est ${nb(coteMax)} px de côté (lu sur ce GPU)`
        : `le maximum est ${dec(PLAFOND_PIXELS / 1e6, 0)} Mpx au total (${mo(PLAFOND_PIXELS * 4)} de pixels bruts)`
    let sortie: string
    let court: string
    if (d.cadre === 'vue') {
      const max = Math.min(coteMax / w, coteMax / h, Math.sqrt(PLAFOND_PIXELS / (w * h))) * d.taille
      sortie =
        max >= 1
          ? `Redescendez à ×${Math.floor(max)}.`
          : "Même ×1 ne tient pas : réduisez la fenêtre du navigateur, ou exportez « Tout le dessin » à une taille choisie."
      court = max >= 1 ? `Trop grand · redescendez à ×${Math.floor(max)}` : 'Trop grand · réduisez la fenêtre'
    } else {
      // `taille` EST le plus grand côté de l'image : la borne de côté vaut donc
      // `coteMax` tel quel, et celle de surface se résout en une ligne —
      // `taille² · (bw·bh)/grand² ≤ plafond`.
      const bw = Math.max(monde!.x1 - monde!.x0, 1e-9)
      const bh = Math.max(monde!.y1 - monde!.y0, 1e-9)
      const grand = Math.max(bw, bh)
      const parSurface = grand * Math.sqrt(PLAFOND_PIXELS / (bw * bh))
      sortie = `Au maximum ${nb(Math.floor(Math.min(coteMax, parSurface)))} px de plus grand côté.`
      court = `Trop grand · maximum ${nb(Math.floor(Math.min(coteMax, parSurface)))} px de côté`
    }
    return { long: `${nb(w)} × ${nb(h)} px demandés — ${cause}. ${sortie}`, court }
  }

  /**
   * LA CAPTURE. Synchrone de bout en bout : la pose d'export n'est jamais
   * peinte, et la restauration ne peut pas être sautée par une exception (tout
   * est dans le `finally`). Ce qui suit — l'encodage — est asynchrone et ne
   * touche plus à rien du moteur.
   */
  capturer(demande: ExportDemande): ExportBilan {
    const d = this.normaliser(demande)
    const t0 = performance.now()
    if (this.instantsCapture.length < 64) this.instantsCapture.push(t0)
    /** Un seul point de parole : `silencieux` ne se teste qu'ici, donc aucun
     * chemin de refus ne peut l'oublier (leçon n°79 — dériver, pas réénumérer). */
    const dire = (m: string): void => {
      if (!d.silencieux) this.hote.toast(m)
    }
    // L'image précédente part AVANT toute sortie possible : après un refus,
    // `pixel()` doit rendre `null` et pas les pixels de l'export d'avant — une
    // sonde qui répond la même chose dans les deux cas ne les sépare pas
    // (leçon n°85). « Rien d'exporté » se lit donc comme rien.
    this.dernier = null
    const bilan = (refus: string | null, plan?: ExportPlan, extra?: Partial<ExportBilan>): ExportBilan => ({
      ok: refus === null,
      refus,
      w: plan?.w ?? 0,
      h: plan?.h ?? 0,
      cadre: d.cadre,
      format: d.format,
      reste: 0,
      tuiles: false,
      ms: +(performance.now() - t0).toFixed(1),
      drainMs: 0,
      fichier: null,
      ...extra,
    })

    if (this.hote.gesteActif()) {
      const m = "Terminez le geste avant d'exporter"
      dire(m)
      return bilan(m)
    }
    const plan = this.planifier(d)
    if (plan.refus) {
      dire(plan.refus)
      return bilan(plan.refus, plan)
    }

    const { renderer: r, camera: cam, stack } = this.hote
    // UN VOL ENTRE REPÈRES (A36) s'arrête AVANT un export qui cadre autre chose
    // que la vue : son `fitTo` l'arrêterait de toute façon (`racine`), mais en
    // silence, après la pose relevée ci-dessous. Arrêté ici, la pose rendue à la
    // fin est celle où le vol s'est posé, et la caméra le sait (`dirty`). Le
    // cadre « vue » (captures de la façade) repose sa propre pose : le vol y
    // reprend là où il en était.
    if (d.cadre !== 'vue') cam.interrompreVol()
    // LES SIX CHAMPS DE LA CAMÉRA (plan §6.4) + l'angle, le viewport et
    // l'inertie. Ne restaurer que la pose rendue laisserait le lissage repartir
    // vers l'ancienne cible : la vue « glisserait » toute seule après l'export.
    // ⚠️ LA POSE **LOCALE**, ET PAS LES SIX ACCESSEURS COMPOSÉS (dette B14,
    // soldée ici). Relire `cam.x/zoom` rend la pose vue depuis la RACINE ; la
    // ré-écrire par les setters y ramène la caméra, puis la bascule la fait
    // redescendre — c'est-à-dire convertir vers le BAS, ce que le §6.2-3 a
    // mesuré impossible. Le prix vaut l'ulp de la position de racine × le zoom
    // total : trois pixels à 5·10¹⁰, 10^30 px à 10^40. Depuis que la descente
    // n'a plus de borne (T4), un export en profondeur emportait la vue.
    // À la racine, `poseLocale`/`restaurerPose` rendent et reposent EXACTEMENT
    // les six mêmes nombres que les accesseurs : le neutre est intact au bit.
    const pose = {
      locale: cam.poseLocale(),
      angle: cam.angle, viewW: cam.viewW, viewH: cam.viewH,
      gvx: cam.gvx, gvy: cam.gvy, dirty: cam.dirty,
    }
    const vue = { w: r.screen.width, h: r.screen.height, res: r.resolution }
    // `autoDensity` recopie la taille logique dans le STYLE du canvas : le laisser
    // actif ferait passer l'élément à la taille d'export et déclencherait un
    // reflow de la page pour rien. Rien n'est peint entre-temps, mais un layout
    // à 4 000 px de large se paie quand même.
    const densite = r.view as unknown as { autoDensity: boolean }
    const autoDensity = densite.autoDensity

    let canvas: HTMLCanvasElement | null = null
    let drain: { reste: number; tuiles: boolean; couverture: boolean; grille?: boolean; etageTropDense?: boolean } = { reste: 0, tuiles: false, couverture: true }
    let drainMs = 0
    let echec: string | null = null
    try {
      densite.autoDensity = false
      stack.capture = { fondTransparent: !d.fond }
      this.hote.surcouches(false)
      this.hote.teinteSelection(false)
      if (d.cadre === 'vue' && d.poseVue !== undefined) {
        // La VUE DU CLIC, épinglée (T7, garde m1) : pose rendue = cible, aucune
        // frame — le `finally` rend la pose et l'angle d'arrivée.
        const p = d.poseVue
        cam.restaurerPose({ nd: p.nd, x: p.x, y: p.y, z: p.z, tx: p.x, ty: p.y, tz: p.z })
        cam.setAngle(p.angle)
        cam.gvx = 0
        cam.gvy = 0
        cam.dirty = true
      }
      if (d.cadre !== 'vue') {
        // Le viewport prend l'aspect EXACT du rectangle visé : `fitTo` n'a donc
        // rien à letterboxer et l'image est le rectangle d'encre, au pixel près
        // (au sous-pixel de l'arrondi entier des deux côtés).
        cam.setViewport(plan.cadreW, plan.cadreH)
        r.resize(plan.cadreW, plan.cadreH, 1)
        // Angle 0 : la rotation du canevas tourne la PROJECTION, pas le monde
        // (doctrine de `Camera`). « Tout le dessin » est une vue du DOCUMENT, il
        // se lit donc dans les axes du document — sinon les coins de l'image
        // seraient du vide et le dessin arriverait penché.
        cam.setAngle(0)
        cam.fitTo(plan.monde!.x0, plan.monde!.y0, plan.monde!.x1, plan.monde!.y1, 0)
        // Pose ÉPINGLÉE (leçon n°57) : `fitTo` n'écrit que les CIBLES, et le
        // lissage exponentiel ne tournera pas — il n'y aura pas de frame.
        cam.x = cam.tx
        cam.y = cam.ty
        cam.zoom = cam.tzoom
        cam.gvx = 0
        cam.gvy = 0
        cam.dirty = true
      } else if (plan.resolution !== vue.res) {
        // Même fenêtre logique, plus de pixels : la caméra n'est pas touchée, donc
        // ni le culling, ni le LOD, ni les chunks montés ne bougent. À ×1 cet
        // appel ne fait rien du tout (Pixi court-circuite un resize identique).
        r.resize(vue.w, vue.h, plan.resolution)
      }
      // LES NIVEAUX PRÉPARÉS (T7) : posés à la pose d'export, AVANT le drain —
      // les tuiles qui portaient l'ancien niveau d'une photo deviennent périmées,
      // et le drain les recuit.
      if (d.photos !== undefined && d.photos !== 'sonder') {
        const refusPhotos = d.photos.poser()
        if (refusPhotos !== null) {
          dire(refusPhotos)
          return bilan(refusPhotos, plan)
        }
      }
      const tDrain = performance.now()
      if (!this.sabotageDrain) drain = this.hote.drainer(d.drainMs ?? DRAIN_MS)
      drainMs = +(performance.now() - tDrain).toFixed(1)
      // CE QUE LE DRAIN N'A PAS FINI FAIT REFUSER — il n'est pas capturé « au
      // mieux ». Une image à moitié montée est indiscernable d'une image juste :
      // c'est très exactement le défaut que le mur n°1 décrit, et le seul
      // traitement honnête est de ne pas produire de fichier.
      // Le temps cité est celui RÉELLEMENT passé, jamais le budget : le drain
      // rend la main sur plusieurs plafonds (montage, tuiles, LOD) et il en
      // existe un par phase. Annoncer `DRAIN_MS` disait « 4 000 ms » là où le
      // drain en avait consommé 2 — un chiffre affiché faux est invérifiable,
      // donc pire qu'absent (leçon n°78), et il a masqué un vrai défaut.
      // UNE VUE D'ÉTAGE TROP DENSE POUR ÊTRE MONTÉE (garde A99 a2-1, B2) : ses tuiles
      // ne portent ni ancêtres ni images — le fichier serait partiel. Refus NOMMÉ.
      if (drain.etageTropDense === true) {
        const m = 'L’export de cette vue d’étage très dense n’est pas encore possible — dézoomez ou rapprochez-vous.'
        dire(m)
        return bilan(m, plan, { reste: drain.reste, tuiles: drain.tuiles, drainMs })
      }
      if (drain.reste > 0 || !drain.couverture) {
        const m =
          drain.reste > 0
            ? `Export refusé : ${nb(drain.reste)} traits n'étaient pas encore cuits après ${nb(drainMs)} ms de cuisson. Une image à moitié montée serait un mensonge — approchez la vue, ou demandez une taille plus petite.`
            : drain.grille === true
              ? `Export refusé : à la densité de ce fichier (${nb(plan.w)} × ${nb(plan.h)} px), la vue dense demanderait plus de 120 tuiles de champ lointain. Demandez une taille plus petite, ou approchez la vue.`
              : `Export refusé : les tuiles du champ lointain n'ont pas fini de cuire après ${nb(drainMs)} ms. Approchez la vue, ou demandez une taille plus petite.`
        dire(m)
        return bilan(m, plan, { reste: drain.reste, tuiles: drain.tuiles, drainMs })
      }
      /**
       * LE FLOU N'EXISTE PAS DANS LE CHAMP LOINTAIN — et un export est la SEULE
       * conséquence permanente de ce mur (vague 9, T5, mur n°2) : le fichier
       * quitte la machine, et personne ne saura jamais qu'il lui manque un effet.
       *
       * En vue dense, les chunks de tous les calques sont cachés et ce sont les
       * TUILES qui affichent ; elles sont cuites à plat, tous calques confondus,
       * donc elles ne peuvent pas porter le flou d'UN calque. L'image sortirait
       * NETTE, sans un mot. C'est exactement le raisonnement du refus juste
       * au-dessus (« une image à moitié montée serait un mensonge ») appliqué à
       * un second mensonge possible, et le seul traitement honnête est le même :
       * ne pas produire de fichier.
       *
       * `drain.tuiles` est le champ lointain de la pose D'EXPORT (l'hôte le
       * dérive de `farMode` après le drain), pas de la vue de travail : c'est
       * bien l'image qu'on s'apprête à écrire qu'on interroge. Et `alphaOf`
       * plutôt que `visible` : il tient compte du Solo et d'une base d'écrêtage
       * masquée — un flou sur un calque qu'on ne verrait pas n'a rien à refuser.
       */
      if (drain.tuiles) {
        const flouté = stack
          .layers()
          .find((l) => stack.fxSignature(l.id) !== '' && stack.alphaOf(l.id) > 0)
        if (flouté) {
          const m =
            `Export refusé : la vue dense (tuiles) ne porte pas les effets du calque « ${flouté.name} » ` +
            `(${stack.fxDescription(flouté.id)}), l'image sortirait sans eux. Approchez la vue à l'échelle de travail pour l'exporter.`
          dire(m)
          return bilan(m, plan, { reste: drain.reste, tuiles: drain.tuiles, drainMs })
        }
      }
      /**
       * UNE PHOTO SOUS LA DENSITÉ DU CADRE NE SORT PAS (T7, mur n°1) : à la passe
       * de sonde, ses besoins sont rendus sans rien produire — `exporterAvecPhotos`
       * les prépare et recommence ; après la préparation, il en reste un : refus.
       */
      if (d.photos !== undefined) {
        const besoins = this.hote.besoinsPhotos()
        if (besoins.length > 0) {
          if (d.photos === 'sonder') return bilan(PHOTOS_A_PREPARER, plan, { reste: drain.reste, tuiles: drain.tuiles, drainMs, besoinsPhotos: besoins })
          const m = `Export refusé : ${nb(besoins.length)} photo${besoins.length > 1 ? 's' : ''} n'${besoins.length > 1 ? 'étaient' : 'était'} pas à la densité du fichier après ${besoins.length > 1 ? 'leur' : 'sa'} préparation — une photo floue serait un mensonge. Réessayez, ou demandez une taille plus petite.`
          dire(m)
          return bilan(m, plan, { reste: drain.reste, tuiles: drain.tuiles, drainMs })
        }
      }
      // Le zoom de la pose D'EXPORT, pas celui de la vue de travail : un effet
      // raster dont le rayon est en unités monde doit se calculer à l'échelle à
      // laquelle l'image sort, sinon un « tout le dessin » exporterait le flou
      // du zoom où l'on se trouvait.
      stack.compose(cam)
      canvas = this.capturerCanvas(plan)
    } catch (err) {
      // Une allocation refusée par le GPU ou par le navigateur — le mur n°2
      // franchi MALGRÉ le budget, parce que le budget est une estimation et pas
      // une mesure du pic réel. Elle doit s'annoncer comme un refus chiffré, pas
      // mourir dans la console pendant que l'utilisateur attend son fichier.
      echec = err instanceof Error ? err.message : String(err)
    } finally {
      // Ordre inverse, et TOUT : une sortie qui oublie un champ est un état
      // transitoire qui survit à son geste (leçon n°71).
      if (d.cadre !== 'vue') {
        cam.setViewport(pose.viewW, pose.viewH)
        cam.setAngle(pose.angle)
      } else if (d.poseVue !== undefined) cam.setAngle(pose.angle)
      r.resize(vue.w, vue.h, vue.res)
      densite.autoDensity = autoDensity
      cam.restaurerPose(pose.locale)
      cam.gvx = pose.gvx
      cam.gvy = pose.gvy
      cam.dirty = pose.dirty
      this.hote.teinteSelection(true)
      this.hote.surcouches(true)
      stack.capture = null
      // la fin de capture de l'hôte (A99 a2-1, m2) : même sans repeinture
      this.hote.finCapture?.()
      if (d.repeindre !== false) this.hote.repeindre()
    }

    if (echec !== null || canvas === null) {
      const m = `Export impossible : ${echec ?? "le rendu n'a rien produit"} — ${nb(plan.w)} × ${nb(plan.h)} px demandés. Demandez une taille plus petite.`
      dire(m)
      return bilan(m, plan, { reste: drain.reste, tuiles: drain.tuiles, drainMs })
    }

    // On ne RETIENT l'image que pour le banc : une image de 12 Mpx pèse 48 Mo,
    // et la garder après un export ordinaire serait une fuite tranquille sur la
    // machine plancher. En téléchargement, la closure de `toBlob` la tient le
    // temps de l'encodage, puis elle part au ramasse-miettes.
    this.dernier = d.telecharger === false ? canvas : null
    // Le fond OPAQUE se pose SOUS l'image plutôt que dans un second canvas :
    // `destination-over` économise une copie plein écran, et il donne le bon
    // résultat dans les deux modes de composition — en composite le fond est
    // déjà dans l'accumulateur (peindre la même couleur dessous est neutre), en
    // direct l'extraction rend le papier TRANSPARENT (leçon n°67 b) et c'est
    // cette passe qui le remet.
    if (d.fond) {
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.globalCompositeOperation = 'destination-over'
        ctx.fillStyle = stack.background.color
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.globalCompositeOperation = 'source-over'
      }
    }
    // CHAMP LOINTAIN : l'image vient des TUILES, qui approximent les blend modes
    // en Normal, l'écrêtage en Normal, et cuisent le fond DANS l'encre
    // (`mixToBg`) — donc un export transparent y garde du papier. Le rendu est
    // légitime à cette échelle (leçon n°31) mais il n'est pas exact, et une
    // approximation muette est un mensonge : on la NOMME.
    if (drain.tuiles) {
      dire(
        d.fond
          ? 'Vue dense : image cuite depuis les tuiles du champ lointain — blend modes et écrêtage y sont approximés en Normal'
          : 'Vue dense : les tuiles du champ lointain cuisent le fond dans l’encre — la transparence y est approximative',
      )
    }

    // Date LOCALE, pas `toISOString` (qui est en UTC) : un export fait à minuit
    // et demi en France porterait la veille, et l'utilisateur chercherait son
    // fichier au mauvais jour.
    const j = new Date()
    const jour = `${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, '0')}-${String(j.getDate()).padStart(2, '0')}`
    const fichier = `encre-${jour}.${d.format === 'png' ? 'png' : 'jpg'}`
    if (d.telecharger !== false) this.telecharger(canvas, fichier, d)
    return bilan(null, plan, { reste: 0, tuiles: drain.tuiles, drainMs, fichier })
  }

  /** Un export prépare déjà ses photos : un second clic n'en lance pas un autre. */
  private photosEnPreparation = false

  /**
   * L'EXPORT D'UN CLIC, PHOTOS COMPRISES (calque-image T7, spec § 4.6). Une
   * première capture SONDE : sans photo à préparer, c'est l'export, tout de
   * suite. Sinon elle ne produit rien et rend ce qui manque ; les niveaux se
   * décodent (asynchrone, borné — l'indicateur le dit), puis une seconde capture
   * les pose dans sa propre tâche et sort le fichier. Jamais une photo floue :
   * ce qui ne vient pas se solde par un refus chiffré.
   */
  async exporterAvecPhotos(demande: ExportDemande): Promise<ExportBilan> {
    const d = this.normaliser(demande)
    if (this.photosEnPreparation) {
      const m = 'Un export prépare déjà ses photos — attendez qu’il se termine'
      if (!d.silencieux) this.hote.toast(m)
      return { ok: false, refus: m, w: 0, h: 0, cadre: d.cadre, format: d.format, reste: 0, tuiles: false, ms: 0, drainMs: 0, fichier: null }
    }
    const cam = this.hote.camera
    const echeance = performance.now() + DELAI_PHOTOS_MS
    // La vue DU CLIC (garde m1) : la seconde capture la reprend, épinglée.
    const poseVue: PoseVue | undefined = d.cadre === 'vue' ? { nd: cam.node, ...xyz(cam.poseLocale()), angle: cam.angle } : undefined
    // …et le compteur de rebasages AU CLIC (garde passe 2) : `poseVue` est en
    // coordonnées de racine, et ne rejoint pas la boucle de rebasage.
    const rebasages = this.hote.rebasages()
    const sonde = this.capturer({ ...d, photos: 'sonder' })
    const besoins = sonde.besoinsPhotos
    if (besoins === undefined || besoins.length === 0) return sonde
    this.photosEnPreparation = true
    const refuser = (m: string): ExportBilan => {
      if (!d.silencieux) this.hote.toast(m)
      return { ...sonde, refus: m, besoinsPhotos: undefined }
    }
    try {
      const n = new Set(besoins.map((b) => b.img)).size
      if (!d.silencieux) {
        this.hote.toast(`Préparation de ${nb(n)} photo${n > 1 ? 's' : ''} à la densité du fichier… — posez le stylet un instant · Échap pour annuler`)
      }
      const lot = await this.hote.preparerPhotos(besoins, Math.max(0, echeance - performance.now()))
      if (typeof lot === 'string') return refuser(lot)
      try {
        /**
         * LA SECONDE CAPTURE N'ATTEND QUE LE REPOS (garde M1 — la règle n°1 de
         * Reda) : elle fige la page d'un bloc (niveaux entiers, drain, rendu,
         * extraction) ; partie au dernier décodage, elle tombait entre deux traits,
         * à un instant que personne n'a choisi. Revérifié à chaque pas jusqu'à
         * l'échéance du clic ; Échap ou un document changé l'abandonnent aussi.
         */
        for (;;) {
          const a = lot.annulation()
          if (a !== null) return refuser(a)
          if (poseVue !== undefined && this.hote.rebasages() !== rebasages) {
            return refuser('Export annulé : la toile a été recentrée pendant la préparation (origine flottante) — réessayez')
          }
          if (this.hote.auRepos()) break
          if (performance.now() >= echeance) return refuser('Export annulé : la toile n’a pas été au repos — réessayez, en posant le stylet un instant')
          await new Promise((ok) => setTimeout(ok, PAS_REPOS_MS))
        }
        return this.capturer({ ...d, photos: lot, poseVue: this.sabotageEpingle ? undefined : poseVue })
      } finally {
        lot.lacher()
      }
    } finally {
      this.photosEnPreparation = false
    }
  }

  /** Les instants (`performance.now`) des dernières captures — sonde de banc :
   * la seconde capture d'un export à photos ne tombe jamais pendant un geste. */
  readonly instantsCapture: number[] = []

  /**
   * LA CAPTURE, AVEC SON TAMPON DE PROFONDEUR (dette B54) — et c'est la SEULE
   * raison pour laquelle cette méthode existe au lieu d'un `extract.canvas()`.
   *
   * DÉFAUT DE PIXI, lu au code : `RenderTarget.depth` vaut `false` par défaut et
   * l'adaptateur WebGL n'attache un renderbuffer QUE si `stencil || depth` ; or
   * `generateTexture`, dont dépend tout `extract`, crée sa cible sans jamais
   * passer `depth`, et `RenderTargetSystem` ne propage aucune option jusque-là.
   * La cible d'extraction n'avait donc AUCUN tampon de profondeur : le
   * `depthTest` des chunks et des meshes ne pouvait rien départager et l'export
   * empilait dans l'ordre d'INSERTION, là où le canevas (qui a sa profondeur,
   * lui) empile par depth — un trait du champ recouvert par un mesh de loupe
   * sortait ABSENT de l'image. Même piège, même remède que le RT de composition
   * de `LayerStack` (`depth: true, stencil: true`).
   *
   * Les drapeaux (`depth` ET `stencil`, comme le RT de composition — l'adaptateur
   * GL alloue de toute façon un depth24-stencil8 combiné, mais l'écrêtage par
   * stencil à l'export doit tenir par un invariant DÉCLARÉ, pas par un détail
   * d'implémentation) se posent sur le RenderTarget AVANT son premier bind —
   * c'est là que l'adaptateur les lit pour allouer, et pour redimensionner.
   *
   * DÉPENDANCE NOMMÉE : le renderbuffer est neuf (initialisé à 0 = au plus
   * proche) ; tout repose sur le premier `gl.clear(DEPTH_BUFFER_BIT)` de Pixi
   * (`CLEAR.ALL` hors cible d'écran) — et un clear de profondeur ne porte que si
   * `depthMask` est vrai, que Pixi ne pose que par draw. Si une frame se
   * terminait sur un draw à `depthMask = false` (chunkfield), l'export sortirait
   * VIDE, pas mal ordonné ; c'est le cas B54 de `banc-uni-sous-loupe` (encre
   * présente, rapport écran/export ∈ [0,5 ; 2]) qui le tient, pas le `canvas
   * !== null` du site d'appel.
   */
  private capturerCanvas(plan: ExportPlan): HTMLCanvasElement {
    const r = this.hote.renderer
    // `depthMask` VRAI AVANT LA CAPTURE, tenu et non hérité (seconde garde) :
    // le clear de profondeur du bind ne porte que si le masque est vrai, or il
    // reste tel que le DERNIER draw de `compose()` l'a laissé. Une frame finie
    // sur un draw à `depthMask = false` (chunkfield) rendrait l'export VIDE, pas
    // mal ordonné. Depuis la leçon n°196, le runner `prerender` de `main.ts`
    // pose ce même état au début de CHAQUE `render` : ce `set` est devenu un
    // no-op (mêmes bits que `ETAT_PASSE`), gardé comme filet local.
    // (`Renderer` est une union WebGL/WebGPU/Canvas côté types ; `state` n'existe
    // que sur les deux premiers — l'app force WebGL.)
    ;(r as Renderer & { state?: { set(s: State): void } }).state?.set(ETAT_CAPTURE)
    // Mêmes paramètres que ceux que `generateTexture` aurait déduits : cadre du
    // plan, densité du plan, antialiasing de la vue. Seul `depth` s'ajoute.
    const cible = RenderTexture.create({
      width: plan.cadreW,
      height: plan.cadreH,
      resolution: plan.resolution,
      antialias: r.view.antialias,
    })
    try {
      const rt = r.renderTarget.getRenderTarget(cible)
      rt.depth = true
      rt.stencil = true
      r.render({
        container: this.hote.stage,
        target: cible,
        transform: SANS_DECALAGE,
        clearColor: VIDE,
      })
      return r.texture.generateCanvas(cible) as HTMLCanvasElement
    } finally {
      // `destroy(true)` détruit la source ET, par son événement, le RenderTarget
      // et son GPU target — donc le renderbuffer de profondeur avec.
      cible.destroy(true)
    }
  }

  /** Encodage + téléchargement — après la restauration, donc plus rien du moteur
   * n'est en jeu. `toBlob` plutôt que `toDataURL` : une image de 12 Mpx en
   * base64 ferait une chaîne de dizaines de mégaoctets, sur la machine plancher. */
  private telecharger(canvas: HTMLCanvasElement, fichier: string, d: ExportDemande): void {
    const mime = d.format === 'png' ? 'image/png' : 'image/jpeg'
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          this.hote.toast("L'encodage a échoué — image trop grande pour ce navigateur")
          return
        }
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = fichier
        a.click()
        // Révocation DIFFÉRÉE : révoquer dans la foulée du `click()` coupe le
        // téléchargement sur certains navigateurs, qui lisent l'URL après coup.
        setTimeout(() => URL.revokeObjectURL(url), 60_000)
        this.hote.toast(`${fichier} — ${nb(canvas.width)} × ${nb(canvas.height)} px, ${mo(blob.size)}`)
      },
      mime,
      d.format === 'jpeg' ? d.qualite : undefined,
    )
  }

  /**
   * VIGNETTE DE DOCUMENT (7.4) — « Tout le dessin » en petit, rendu en dataURL.
   *
   * AUCUN second chemin de capture, et c'est tout l'intérêt : la vignette d'un
   * document est un export réduit, donc elle hérite gratuitement des trois
   * propriétés que la 7.1 a payées — cadrage sur la bbox d'ENCRE du DOCUMENT et
   * jamais sur le point de vue (leçons n°43/45 : « les calques se vident quand
   * je zoome »), drain avant capture (mur n°1 : sinon une zone froide sort à
   * moitié cuite), et caméra restaurée au bit.
   *
   * ELLE A LE DROIT DE RENDRE `null`, et l'appelant a le devoir de garder la
   * dernière bonne (leçon n°48) : document sans encre, drain non terminé dans
   * le budget court, allocation refusée. Une vignette absente ne prouve RIEN sur
   * le contenu d'un document — surtout pas qu'il est vide.
   *
   * Le budget de drain est court par construction : une vignette se prend au
   * moment où l'on quitte un document, et faire attendre quatre secondes pour
   * une image de 256 px serait un mauvais échange.
   */
  vignette(cote = 256, budgetMs = 700, qualite = 0.72): string | null {
    const bilan = this.capturer({
      cadre: 'tout',
      format: 'jpeg',
      taille: cote,
      // Opaque, toujours : une vignette se pose sur le fond sombre du panneau,
      // et une encre noire sur transparent y serait invisible.
      fond: true,
      qualite,
      telecharger: false,
      drainMs: budgetMs,
      silencieux: true,
    })
    if (!bilan.ok || this.dernier === null) return null
    const url = this.dernier.toDataURL('image/jpeg', qualite)
    // L'image plein format ne survit pas à l'appel : on ne garde que la chaîne.
    // La retenir ferait vivre un canvas par vignette prise dans la session.
    this.dernier = null
    return url
  }

  /** Sonde de banc : un pixel de la DERNIÈRE image capturée. */
  pixel(x: number, y: number): [number, number, number, number] | null {
    const c = this.dernier
    if (!c) return null
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    const p = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data
    return [p[0]!, p[1]!, p[2]!, p[3]!]
  }

  /**
   * Dimensions de la dernière image capturée (banc).
   *
   * ⚠️ `null` NE VEUT PAS DIRE « RIEN N'A ÉTÉ CAPTURÉ ». Cet emplacement est
   * partagé avec `pixel()` et avec `reprendreDernier()`, et ce dernier le VIDE
   * en rendant l'image — une capture de la façade de pilotage passe par là.
   * Une sonde de banc qui lirait `null` après une capture d'API lirait donc un
   * emplacement REPRIS, pas un export en échec (leçon n°85 : deux causes qui
   * répondent la même chose ne se séparent pas).
   */
  dernieres(): { w: number; h: number } | null {
    return this.dernier ? { w: this.dernier.width, h: this.dernier.height } : null
  }

  /**
   * L'IMAGE DE LA DERNIÈRE CAPTURE, et l'exporteur la RELÂCHE.
   *
   * Pour la façade de pilotage (sous-projet 1), qui l'annote puis l'encode
   * elle-même. Elle la relâche pour la même raison que `vignette` : retenir un
   * canvas plein format par capture ferait vivre autant d'images que d'appels
   * de l'API dans la session, sur la machine plancher.
   */
  reprendreDernier(): HTMLCanvasElement | null {
    const c = this.dernier
    this.dernier = null
    return c
  }

  /**
   * LES DEUX PLAFONDS D'IMAGE, publiés.
   *
   * ⚠️ ILS EXISTENT POUR ÊTRE LUS AVANT LA DEMANDE, pas après. `capturer`
   * refuse déjà tout ce qui les dépasse, chiffré — mais un appelant qui
   * REDIMENSIONNE avant d'appeler (la façade de pilotage : l'image a la taille
   * du cadre demandé) doit pouvoir refuser d'abord, sinon l'allocation absurde
   * a lieu avant que le refus soit prononcé. Les recopier chez lui en aurait
   * fait deux vérités, dont une fausse au premier GPU différent (`coteMax` est
   * LU au runtime).
   */
  plafonds(): { cote: number; pixels: number } {
    return { cote: this.lireCoteMax(), pixels: PLAFOND_PIXELS }
  }
}

// ------------------------------------------------------------------- panneau

/** Les tailles proposées, par cadre. `tout` : des plus grands côtés ronds, plus
 * le NATIF qui va volontiers taper le plafond — c'est voulu, c'est là que le
 * refus chiffré se montre. */
const TAILLES_VUE = [1, 2, 3, 4]
const TAILLES_TOUT = [1024, 2048, 4096, 0]

/**
 * FORMATS D'IMPRESSION (7.8) — le « Custom Canvas » de Procreate, adapté à un
 * canvas qui n'a pas de bord.
 *
 * L'ÉQUIVALENCE À COMPRENDRE, et elle est écrite au dossier : chez Procreate,
 * choisir un format REDIMENSIONNE le document. Ici le document reste infini —
 * choisir un format, c'est choisir un CADRE DE SORTIE. « Crop » et « Resize »
 * n'existent donc pas comme opérations destructives : ce sont deux réglages de
 * cette liste, et on peut en changer d'avis sans rien perdre.
 *
 * Le plus grand côté, en centimètres. Les pixels s'en déduisent par le DPI, et
 * la ligne de lecture DIT les deux (leçon n°78 : un chiffre sans ses hypothèses
 * est invérifiable).
 */
const FORMATS_CM: Array<{ id: string; nom: string; cm: number }> = [
  { id: 'a4', nom: 'A4 (29,7 cm)', cm: 29.7 },
  { id: 'a3', nom: 'A3 (42,0 cm)', cm: 42 },
  { id: 'letter', nom: 'Letter (27,9 cm)', cm: 27.94 },
  { id: 'carre20', nom: 'Carré 20 cm', cm: 20 },
  { id: 'carre10', nom: 'Carré 10 cm', cm: 10 },
]
const DPI_DEFAUT = 300

/**
 * Le panneau « Partager », sous le bouton Actions de la barre du haut — c'est
 * l'adresse Procreate (Actions ▸ Partager), et elle est libre : `btn-actions`
 * était désactivé depuis le début du projet.
 */
/** Ce que le panneau rend à `main.ts` : l'exporteur, plus le moyen de lui
 * demander de recalculer sa ligne de lecture quand quelque chose d'EXTÉRIEUR au
 * panneau change le devis (une région validée, une sélection faite). Sans ça,
 * le panneau rouvrirait sur des chiffres périmés — et un chiffre périmé, ici,
 * c'est un refus qui ne vient pas. */
export interface ExportPanneau {
  exporteur: Exporteur
  majLecture(): void
}

export function installExport(hote: ExportHote, svg: SvgHooks): ExportPanneau {
  const exporteur = new Exporteur(hote)
  const el = <T extends HTMLElement>(id: string): T => {
    const e = document.getElementById(id)
    // Un contrôle absent se SIGNALE : muet, il donnerait un panneau à moitié
    // vivant, et l'utilisateur n'aurait aucun moyen de savoir lequel manque.
    if (e === null) console.warn(`[encre] Partager : contrôle « ${id} » absent du DOM`)
    return e as T
  }
  const cadreEl = el<HTMLSelectElement>('exp-cadre')
  const formatEl = el<HTMLSelectElement>('exp-format')
  const tailleEl = el<HTMLSelectElement>('exp-taille')
  const tailleLigne = el<HTMLElement>('exp-taille-ligne')
  const dpiEl = el<HTMLInputElement>('exp-dpi')
  const fondEl = el<HTMLInputElement>('exp-fond')
  const qualiteEl = el<HTMLInputElement>('exp-qualite')
  const qualiteVal = el<HTMLElement>('exp-qualite-val')
  const qualiteLigne = el<HTMLElement>('exp-qualite-ligne')
  const lectureEl = el<HTMLElement>('exp-lecture')
  const goEl = el<HTMLButtonElement>('exp-go')

  /** Le format est-il VECTORIEL ? Un seul point de décision, lu par les trois
   * endroits qui en dépendent (les réglages visibles, la lecture, le bouton) :
   * trois tests séparés auraient divergé au premier format ajouté. */
  const estVectoriel = (): boolean => formatEl.value === 'svg' || formatEl.value === 'pdf'

  function demande(): ExportDemande {
    const cadre = cadreEl.value as ExportCadre
    const format = formatEl.value as ExportFormat
    const brut = tailleEl.value
    // Une taille d'impression est convertie ICI, pour que le modèle d'export ne
    // connaisse jamais qu'une seule unité — des pixels de plus grand côté.
    const taille = brut.startsWith('cm:') ? pxPour(Number(brut.slice(3))) : Number(brut)
    return {
      cadre,
      format,
      taille,
      // JPEG n'a PAS d'alpha : le fond n'est pas une option, c'est une
      // contrainte du format. On la dit à l'écran plutôt que de la subir.
      fond: format === 'jpeg' ? true : fondEl.checked,
      qualite: Number(qualiteEl.value) / 100,
    }
  }

  /** Remplit la liste des tailles pour le cadre courant (les deux n'ont ni la
   * même unité ni les mêmes valeurs — cf. `ExportDemande.taille`). */
  function majTailles(): void {
    const cadre = cadreEl.value as ExportCadre
    const valeurs = cadre === 'vue' ? TAILLES_VUE : TAILLES_TOUT
    const avant = tailleEl.value
    tailleEl.textContent = ''
    for (const v of valeurs) {
      const o = document.createElement('option')
      o.value = String(v)
      o.textContent = cadre === 'vue' ? `×${v}` : v === 0 ? 'Natif (1 px / unité)' : `${nb(v)} px`
      tailleEl.appendChild(o)
    }
    // IMPRESSION (7.8) — seulement sur les cadres à rectangle : « vue actuelle »
    // est un multiplicateur de la dalle, pas une dimension physique, et mêler
    // les deux unités dans une même liste serait la leçon n°50 en boîte.
    if (cadre !== 'vue') {
      const g = document.createElement('optgroup')
      g.label = `Impression (${dpi()} dpi)`
      for (const f of FORMATS_CM) {
        const o = document.createElement('option')
        o.value = `cm:${f.cm}`
        o.textContent = `${f.nom} → ${nb(pxPour(f.cm))} px`
        g.appendChild(o)
      }
      tailleEl.appendChild(g)
    }
    const dispo = [...tailleEl.querySelectorAll('option')].map((o) => o.value)
    tailleEl.value = dispo.includes(avant) ? avant : String(valeurs[0])
    // Repeuplée et posée sans `change` : la rangée du menu relit sa valeur
    // (le libellé d'une taille d'impression suit aussi le DPI).
    refleterMenu(tailleEl)
  }

  /** Le DPI courant, lu et borné. Une saisie vide ou absurde retombe sur 300 —
   * jamais sur `NaN`, qui se propagerait jusqu'à une taille d'image invalide. */
  function dpi(): number {
    const v = Math.round(Number(dpiEl.value))
    return Number.isFinite(v) && v >= 36 && v <= 1200 ? v : DPI_DEFAUT
  }

  /** Centimètres → pixels, au DPI courant. La seule conversion de la tranche,
   * et elle vit en un seul endroit. */
  function pxPour(cm: number): number {
    return Math.round((cm / 2.54) * dpi())
  }

  /**
   * La ligne d'IMPRESSION, quand une taille physique est choisie. Elle NOMME
   * toute la chaîne du chiffre — « 300 dpi sur 29,7 cm = 3 508 px » — parce
   * qu'un nombre de pixels sans son dpi ni sa dimension physique ne peut être
   * ni confirmé ni contredit (leçon n°78).
   */
  function impressionLigne(): string | null {
    const v = tailleEl.value
    if (!v.startsWith('cm:')) return null
    const cm = Number(v.slice(3))
    return `Impression : ${String(cm).replace('.', ',')} cm · ${dpi()} dpi\nGrand côté : ${nb(pxPour(cm))} px`
  }

  /** La ligne de lecture : les pixels exacts, la mémoire, et les HYPOTHÈSES du
   * chiffre (leçon n°78 — un nombre affiché sans ses hypothèses est
   * invérifiable). Elle porte aussi le refus, AVANT le clic. */
  function majLecture(): void {
    const d = demande()
    const jpeg = d.format === 'jpeg'
    const vectoriel = estVectoriel()
    qualiteLigne.style.display = jpeg ? '' : 'none'
    // La TAILLE est une notion de pixels : un SVG n'en a pas (il a un cadre et
    // des chemins). La cacher vaut mieux que la laisser mentir.
    tailleLigne.style.display = vectoriel ? 'none' : ''
    fondEl.disabled = jpeg
    if (jpeg) fondEl.checked = true
    poserValeur(qualiteVal, `${qualiteEl.value} %`)
    // La note du CADRE (7.8) vaut pour les quatre formats : elle dit ce que le
    // cadre choisi coûte, indépendamment de la syntaxe de sortie.
    const note = hote.noteCadre(d.cadre)
    if (vectoriel) {
      const p = svg.planifier(d.cadre, d.fond, formatEl.value as FormatVectoriel)
      // Les avertissements des murs n°3 et n°4 se lisent AVANT le clic, dans la
      // même ligne que le devis : jamais un aplatissement muet, et jamais une
      // découverte après coup dans un fichier déjà écrit.
      const av = note === null ? p.avertissements : [...p.avertissements, note]
      const lignes = [...p.lecturesUi, ...(impressionLigne()?.split('\n') ?? [])]
      if (note !== null) lignes.push('⚠ PNG/JPEG : encre non sélectionnée incluse')
      poserLectures(lectureEl, lignes)
      const details = document.getElementById('exp-details')
      if (details !== null) details.textContent = [p.lecture, ...av].join('\n')
      lectureEl.classList.toggle('refus', p.refus !== null)
      return
    }
    const plan = exporteur.planifier(d)
    // Un refus dit sa CAUSE et sa sortie DANS le panneau (règle de Reda : jamais
    // d'état sans indicateur ni sortie) ; les dimensions d'un refus valent 0 et
    // ne s'affichent pas. Le détail chiffré reste dans l'Aide.
    const lignes = plan.refus !== null
      ? [`⚠ ${plan.refusCourt ?? 'Export indisponible'}`]
      : [`${nb(plan.w)} × ${nb(plan.h)} px`, `Mémoire brute : ${mo(plan.octets)}`, ...(impressionLigne()?.split('\n') ?? [])]
    if (plan.avertissements.length > 0) lignes.push('⚠ Netteté plus fine dans le fichier')
    if (plan.photos !== null) lignes.push(plan.photos)
    if (note !== null) lignes.push('⚠ Encre non sélectionnée incluse dans le cadre')
    poserLectures(lectureEl, lignes)
    const details = document.getElementById('exp-details')
    if (details !== null) details.textContent = [plan.lecture, ...plan.avertissements, plan.photos, note].filter((x) => x !== null).join('\n')
    lectureEl.classList.toggle('refus', plan.refus !== null)
  }

  cadreEl.addEventListener('change', () => {
    majTailles()
    majLecture()
  })
  for (const e of [formatEl, tailleEl, fondEl, qualiteEl]) {
    e.addEventListener('input', majLecture)
    e.addEventListener('change', majLecture)
  }
  // Changer le DPI change les LIBELLÉS de la liste (« A4 → 3 508 px ») autant
  // que le devis : les deux se refont, sinon la liste annoncerait une taille
  // qui n'est plus celle qui sera produite.
  for (const ev of ['input', 'change']) {
    dpiEl.addEventListener(ev, () => {
      majTailles()
      majLecture()
    })
  }
  goEl.addEventListener('click', () => {
    const d = demande()
    if (estVectoriel()) svg.exporter(d.cadre, d.fond, formatEl.value as FormatVectoriel)
    // Les PHOTOS (T7) : préparées à la densité du fichier avant la capture.
    else void exporteur.exporterAvecPhotos(d).then(majLecture)
    majLecture()
  })
  // Le panneau est réouvert dans un document qui a bougé : fenêtre
  // redimensionnée, encre ajoutée, calque masqué. Sans ce signal, il rouvrirait
  // sur des chiffres périmés — et un chiffre périmé, ici, c'est un refus qui ne
  // vient pas ou un export qu'on croit possible.
  onPopoverChange(() => {
    if (el('actions').classList.contains('ouvert')) majLecture()
  })
  // Même câblage que les autres boutons de la barre haute (`press` de
  // `tools.ts`) : `stopPropagation` parce qu'un tap d'interface ne doit jamais
  // atteindre les filets `window.pointer*` de `main.ts` (leçon n°70).
  el<HTMLButtonElement>('btn-actions').addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    /**
     * LA CLÉ À MOLETTE ROUVRE TOUJOURS SUR PARTAGER (vague 10, T1).
     *
     * Le popover est devenu un hub à onglets, et un hub qui se rouvre sur le
     * dernier onglet consulté ferait payer un geste de plus à une habitude
     * installée : celui qui exporte tous les jours ne doit pas retrouver les
     * Préférences parce qu'il y est passé une fois. La vue est donc posée AVANT
     * le basculement, et elle est déterministe.
     *
     * Posée même quand ce tap FERME le panneau : l'onglet est alors invisible,
     * l'écriture est sans effet à l'écran, et la prochaine ouverture — d'où
     * qu'elle vienne — trouve Partager. Une branche « seulement si ça ouvre »
     * aurait fait dépendre l'état d'un test que le prochain lecteur devrait
     * refaire.
     */
    hubVue('partager')
    togglePopover('actions')
  })

  // Le bouton « Choisir une région » : il appartient au panneau, mais le mode
  // qu'il ouvre vit dans `region.ts` — le panneau ne sait pas tirer un
  // rectangle, il sait juste le demander.
  el<HTMLButtonElement>('exp-region').addEventListener('click', () => {
    hote.choisirRegion()
  })
  majTailles()
  majLecture()
  return { exporteur, majLecture }
}
