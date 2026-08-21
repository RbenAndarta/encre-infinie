import {
  AlphaFilter,
  Application,
  Container,
  Graphics,
  Matrix,
  Mesh,
  MeshSimple,
  Rectangle,
  Texture,
  UPDATE_PRIORITY,
  type Shader,
} from 'pixi.js'
import { quickShape, linePoints, ellipsePoints, type ShapeResult } from './quickshape'
import { DebugOverlay } from './debug'
import {
  COULEURS,
  colorRoundTripSelfTest,
  hexToRgb,
  installPalette,
  palettesMigrationSelfTest,
  themesSelfTest,
} from './palette'
import {
  tessellateStroke,
  bakeSelfTest,
  bakeRadius,
  bakedBrush,
  centerlineFor,
  simplifyBaked,
  type BrushOptions,
  type StrokeGeometry,
} from './tessellate'
import { appliquerH, facteurLocal, jacobienneEn, quadHomographie, type Homographie, type Quad } from './homography'
import { Camera } from './camera'
import { Chunk, packColor, packRgb, setChunkClock } from './chunks'
import {
  bandeSelfTest,
  contourDeBande,
  largeurHorsEmbouts,
  planFaisable,
  pointInPoly,
  type RubanTransverse,
  rubansDepuisSections,
  type SectionTransverse,
  sectionsTransverses,
  segPolyCrossings,
  segTs,
  transverse2SelfTest,
  transverseSelfTest,
} from './transverse'
import {
  GRAIN_BORNES,
  grainCoutureSelfTest,
  grainLecture,
  grainMatrice,
  grainMeshDepth,
  grainMeshEncre,
  grainMeshRepereEchelle,
  grainMeshRepereMatrice,
  grainMeshSansCouleur,
  grainMeshShader,
  prechaufferGrain,
  setGrainFrame,
} from './grain'

/** Papier du document en RVB normalisé, pour le shader. Mémoïsé sur la valeur
 * entière : le fond ne change qu'à la demande, et une conversion par frame
 * pour une couleur immobile serait du travail pour rien. */
const grainPapierBuf = new Float32Array([1, 1, 1])
let grainPapierMemo = ''
function grainPapierRvb(): Float32Array {
  const hex = grainPapierHex()
  if (hex !== grainPapierMemo) {
    grainPapierMemo = hex
    const v = Number.parseInt(hex.slice(1), 16)
    grainPapierBuf[0] = ((v >> 16) & 255) / 255
    grainPapierBuf[1] = ((v >> 8) & 255) / 255
    grainPapierBuf[2] = (v & 255) / 255
  }
  return grainPapierBuf
}
/** Le papier en `#rrggbb`, tel que le fond du document le donne — UNE
 * dérivation, dont `grainPapierRvb` tire les trois flottants du groupe de
 * frame. Deux lectures du même fond finiraient par ne plus dire la même chose,
 * et le symptôme serait un grain dont les creux ne sont pas de la couleur du
 * papier. */
function grainPapierHex(): string {
  const c = stack.background.color
  return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : '#ffffff'
}
/**
 * Taille du motif de grain, en px MONDE. Un réglage de DOCUMENT et non de
 * brosse : deux brosses grainées à des échelles différentes sur le même dessin
 * donneraient deux matières qui ne se ressemblent pas, là où le grain est censé
 * être celui du PAPIER — c'est le sens du mot « Texturized » dans le handbook
 * (« une texture fixe derrière le trait »). L'intensité, elle, est bien par
 * brosse.
 */
const GRAIN_TAILLE_USINE = 64
let grainTaille = GRAIN_TAILLE_USINE

/**
 * L'ÉTAT ET SES EFFETS DE RENDU, sans un octet de persistance — partagé par la
 * porte d'écriture (`setGrainTaille`) et par le chargeur (`chargerGrainTaille`).
 *
 * DEUX RÉGIMES, et il faut les dire tous les deux :
 *
 * - **chunks et meshes : VIVANT.** La taille est un uniforme de FRAME
 *   (`setGrainFrame`, une écriture par frame partagée par les deux shaders) —
 *   ils la relisent à la frame suivante, sans rien recuire. C'est ce qui permet
 *   au curseur de répondre en direct.
 * - **tuiles du champ lointain : GELÉ.** Une tuile est un RASTER : le grain y
 *   est cuit, et aucun uniforme ne peut le changer après coup. Les tuiles se
 *   recuisent donc au REPOS du curseur (`grainTailleAuRepos`), pas à chaque
 *   cran — un `tiles.clear()` par tick ferait clignoter le champ lointain en
 *   papier pendant tout le glissement.
 *
 * Le compromis assumé : pendant le glissement, si la vue est en champ lointain,
 * l'écran garde l'ancienne taille jusqu'au relâché.
 */
function appliquerGrainTaille(b: number): void {
  if (b === grainTaille) return
  grainTaille = b
  camera.dirty = true
}

/**
 * Taille du motif avec laquelle les tuiles VIVANTES ont été cuites.
 *
 * Une VALEUR comparée, pas un drapeau de geste : un drapeau demanderait qu'on
 * l'arme au premier cran et qu'on le désarme sur chacune des quatre sorties du
 * Studio (`change`, bouton, fermeture, `blur`), c'est-à-dire quatre occasions
 * de l'oublier (leçon n°49). Une valeur, elle, répond toute seule à « faut-il
 * recuire ? », et un repos qui n'a rien changé ne coûte qu'une comparaison.
 */
let grainTailleDesTuiles = GRAIN_TAILLE_USINE

/**
 * REPOS DU CURSEUR de taille — la recuisson du champ lointain, une fois, à la
 * fin du geste. Branchée sur `reposReglages` du Studio, qui est déjà LE point
 * de repos des réglages d'entrée : elle hérite donc de ses quatre sorties (fin
 * de glissement, clic de bouton, fermeture du panneau, `window.blur`), y
 * compris celle qui rattrape un onglet quitté en plein glissement.
 *
 * Sans elle, glisser le curseur en champ lointain (chunks cachés par
 * `setFarHidden`) ne changeait RIEN à l'écran, et une couverture partielle
 * faisait cohabiter deux tailles — leçon n°14, « tout mode de rendu doit
 * produire la même couleur perçue ».
 */
function grainTailleAuRepos(): void {
  if (grainTaille === grainTailleDesTuiles) return
  grainTailleDesTuiles = grainTaille
  tiles.clear()
  camera.dirty = true
}

/**
 * Ce que la persistance doit écrire pour la taille du motif : `undefined` quand
 * c'est l'usine — la clef 'grain' est alors EFFACÉE plutôt que laissée à 64,
 * exactement comme `guidesEnregistrement` et `texteEnregistrement`. Un document
 * qui n'a jamais touché au grain a donc une base identique à l'octet près à
 * celle d'avant la tranche.
 *
 * Une seule dérivation pour les deux appelants (réglage et remplacement de
 * document) : le « est-ce l'usine ? » écrit à deux endroits finit par ne plus
 * dire la même chose (leçon n°66).
 */
function grainEnregistrement(): number | undefined {
  return grainTaille === GRAIN_TAILLE_USINE ? undefined : grainTaille
}

/**
 * LA PORTE D'ÉCRITURE — le seul chemin par lequel un UTILISATEUR change la
 * taille du motif (Studio, et `__encre.grainOps` qui passe par la même). Elle
 * applique ET persiste ; le chargement, lui, passe par `chargerGrainTaille`,
 * qui n'écrit jamais. Deux chemins séparés, et c'est ce qui empêche la boucle
 * « je restaure → je marque sale → je réécris ce que je viens de lire » (le
 * motif de `chargerGuides`/`markGuides`).
 *
 * `markGrain` est appelé même quand la valeur ne bouge pas : la porte enregistre
 * une INTENTION d'utilisateur, et le coût est un champ plus un minuteur débouncé
 * de 800 ms — jamais une écriture disque par cran de curseur. En mode `?seed=`,
 * `markGrain` sort seul sur son garde `enabled`.
 */
function setGrainTaille(v: number): void {
  const b = Math.max(GRAIN_BORNES.echelle.min, Math.min(GRAIN_BORNES.echelle.max, v))
  appliquerGrainTaille(b)
  persist.markGrain(grainEnregistrement())
}

/**
 * CHARGE la taille du motif depuis la meta 'grain' (8.9) — le jumeau de
 * `chargerGuides` et `chargerTexte`, et il en a les trois propriétés : il
 * VALIDE, il APPLIQUE, il n'écrit JAMAIS.
 *
 * `null` (clef absente, document écrit avant la 8.9, ou base d'un document neuf)
 * remet l'USINE, inconditionnellement : à la bascule de document, un canvas neuf
 * ne doit pas hériter du grain du précédent.
 *
 * Relecture DÉFENSIVE, comme partout ailleurs (leçon n°80) : une valeur écrite
 * par une version future, tronquée ou trafiquée est NOMMÉE et remplacée par
 * l'usine — on n'expulse pas le dessinateur pour une clef douteuse. Rend ses
 * avertissements plutôt que de les journaliser, pour que l'appelant décide (le
 * boot les affiche, l'import les verse au dossier du fichier).
 */
function chargerGrainTaille(raw: unknown): string[] {
  const avertissements: string[] = []
  let v = GRAIN_TAILLE_USINE
  if (raw !== null && raw !== undefined) {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      avertissements.push(
        `grain : taille illisible au disque (${String(raw)}) — usine ${GRAIN_TAILLE_USINE} px`,
      )
    } else {
      v = Math.max(GRAIN_BORNES.echelle.min, Math.min(GRAIN_BORNES.echelle.max, raw))
      if (v !== raw) avertissements.push(`grain : taille ${raw} hors bornes — ramenée à ${v} px`)
    }
  }
  appliquerGrainTaille(v)
  // Les tuiles du document PRÉCÉDENT sont déjà parties : les deux chemins de
  // chargement passent par `viderDocument()` (import natif, bascule Galerie),
  // et au démarrage il n'y en a aucune. Le mémo se réaligne donc ici — sinon le
  // premier repos du Studio recuirait un champ lointain qui n'a jamais menti.
  grainTailleDesTuiles = v
  return avertissements
}
import { installNavigation } from './nav'
import { SpatialIndex } from './spatial'
import { generateSeed } from './seed'
import { TileField } from './tiles'
import { FOND_USINE, LayerStack, MAX_LAYERS } from './layers'
import { installLayerPanel, type LayerPanelHooks } from './layerpanel'
import { installExport, type ExportCadre, type ExportDemande } from './exporter'
import { installRejeu, rejeuSabotageEncodeur, type Rejeu } from './rejeu'
import { BLENDS_SVG, ecrireSvg, planifierSvg, svgSensSelfTest, type SvgSource } from './svg'
import { BLENDS_PDF_CONNUS, ecrirePdf, pdfCercleSelfTest, planifierPdf } from './pdf'
import type {
  CalqueVectoriel,
  InventaireVectoriel,
  PlanVectoriel,
  TraitVectoriel,
} from './vectoriel'
import { EncreErreur, ecrireEncre, lireEncre, nomFichierEncre, type EncreDoc, type EncreSource } from './encre'
import { Tools, togglePopover, type ShellHooks, type SelMode } from './tools'
import { shapePressure, pressureSelfTest } from './pressure'
import {
  debutTrace,
  finTrace,
  facteurVitesse,
  dynamiqueNeutre,
  dynamiquePiloteLargeur,
  dynamicsSelfTest,
} from './dynamics'
import {
  debutStabTrace,
  finStabTrace,
  stabiliserPoint,
  stabilizeSelfTest,
} from './stabilize'
import {
  facteurTilt,
  inclinaison,
  tiltNeutre,
  tiltPiloteLargeur,
  tiltSelfTest,
} from './tilt'
import {
  colorDynSelfTest,
  couleurDeTrait,
  couleurNeutre,
  couleurSuitPression,
  grainerCouleur,
  tirerCouleur,
} from './colordyn'
import {
  avancePrediction,
  avancerPrediction,
  debutPrediction,
  finPrediction,
  predictionSelfTest,
  suffixePrediction,
} from './predict'
import { installAide, toggleAide } from './aide'
import {
  installPrefs,
  pleinEcranActif,
  prefsCourantes,
  prefsSelfTest,
  setPleinEcran,
  sortirPleinEcran,
} from './prefs'
import { ACCENT_GPU, apparenceCourante, apparenceGeneration, apparenceSelfTest } from './theme'
import { gestesSelfTest, tapVers } from './gestes'
import { installStudio, isCourbeDragging, toggleStudio } from './brushstudio'
import { fermerPanneauxPleins } from './panneaux'
import { fxLibelle, fxNeutre, signatureMasque } from './fx'
import type { MasqueTrait } from './fx'
import { fermerRegion, installRegion, ouvrirRegion, regionActive } from './region'
/** ⚠️ `ajust*` = le MENU AJUSTEMENTS (vague 9) ; `*Ajustement` juste en dessous
 * = le cadrage de l'IMAGE DE RÉFÉRENCE (7.9). Deux sujets sans rapport dont les
 * noms se ressemblent : le préfixe les sépare partout, ici comme aux sites. */
import {
  ajustActif,
  ajustCibleIds,
  ajustEchapSousMode,
  ajustEtat,
  ajustFinir,
  ajustMasqueInverser,
  ajustNeutreSelfTest,
  ajustPasseEnCours,
  ajustPreset,
  ajustPresets,
  ajustCourbe,
  ajustDegrade,
  ajustOnglet,
  ajustRegler,
  ajustSaisir,
  ajustSousMode,
  ajustTick,
  fermerAjust,
  installAjust,
  ouvrirAjust,
  type AjustCible,
  type AjustEffet,
  type AjustSousMode,
} from './ajust'
import {
  ajustementActif,
  chargerReference,
  fermerAjustement,
  installReference,
  layoutAjustement,
  layoutReference,
  oublierReference,
  referenceConteneur,
  referenceEtat,
  referencePoserRect,
  setOpaciteReference,
  shiftReference,
} from './reference'
import {
  appliquerHash,
  chargerReperes,
  etatReperes,
  installReperes,
  noterSession,
  rafraichirReperes,
  reperesBanc,
  reperesEtat,
  shiftReperes,
  type Pose,
} from './reperes'
import {
  assistContraint,
  assistDebut,
  assistFin,
  assistPoint,
  chargerGuides,
  dessinerGuides,
  guidesBanc,
  guidesLecture,
  guidesOverlay,
  guidesSaisir,
  installGuides,
  matricesEcran,
  guidesEnregistrement,
  isometriesMonde,
  oublierGuides,
  reactiverDernierGuide,
  shiftGuides,
  symetrieActive,
} from './guides'
import {
  chargerTexte,
  dessinerTexte,
  installTexte,
  majCouleurTexte,
  oublierTexte,
  texteActif,
  texteBanc,
  texteEnregistrement,
  texteLecture,
  texteOverlay,
  texteSaisir,
  shiftTexte,
} from './texte'
import {
  galerieBanc,
  galerieEtat,
  galerieIndisponible,
  installGalerie,
  ouvrirGalerieAuDemarrage,
} from './galerie'
import {
  ACTION_VIDE,
  closeQuick,
  installQuickMenu,
  isQuickOpen,
  relacherQuick,
  toggleQuick,
  type QuickAction,
} from './quickmenu'
import { History, type HistoryOp, type StrokeGeom } from './history'
import { Persistence } from './persist'
import { ndValide, noeudsSelfTest, RACINE as RACINE_ETAGE } from './etage'
import { estOutilCoupe, estOutilSelection, type StrokeRec } from './types'
import {
  orderSortSelfTest,
  orderFallbackCount,
  allocateSplitOrders,
  compacterOrdres,
  sortIdsByLayerThenOrder,
  ORDER_PLANCHER,
  ORDER_COMPACT_SEUIL,
} from './order'

// Étape 4 — outils. Un seul canvas WebGL plein écran, pointer events natifs.
// Quadtree + meshes à la demande + tuiles (étape 3), et maintenant : 4
// brosses façon EP, gomme au passage, lasso (sélection/déplacement/suppr.),
// undo/redo illimité. Toute l'UI est en DOM, hors du chemin pointeur→pixel.
// Vague 3 : pile de calques (docs/vague3-calques.md) — un ChunkField par
// calque, composition RT partagé + accumulateur, dessin/gomme/lasso scopés
// au calque actif.

const PAPER = 0xf7f5f0
/** Nombre max de traits montés en scène (mémoire + draw calls bornés). */
const MAX_MOUNTED = 3500
/** Montages (tessellations) max par frame. */
const MOUNT_BUDGET = 60
/** Taille apparente plancher (px écran) pour qu'un trait soit monté. */
const BASE_MIN_PX = 0.2

console.log(`[encre] version ${__ENCRE_BUILD__}`)

const app = new Application()
await app.init({
  preference: 'webgl',
  antialias: true,
  resolution: Math.min(window.devicePixelRatio || 1, 2),
  autoDensity: true,
  background: PAPER,
  resizeTo: window,
  powerPreference: 'high-performance',
})
// On n'utilise pas le système d'événements de Pixi : entrées natives uniquement.
app.stage.eventMode = 'none'
document.getElementById('app')!.appendChild(app.canvas)

// Blend custom « alpha-lock » : peint uniquement là où la destination a
// déjà de l'alpha (masque = encre existante du calque). Enregistré dans la
// table GL de Pixi (contrat vérifié : GlStateSystem.blendModesMap, lookup
// par nom ; getAdjustedBlendModeBlend laisse passer les noms inconnus).
{
  const r = app.renderer as unknown as {
    gl: WebGL2RenderingContext
    state: { blendModesMap: Record<string, number[]> }
    runners: { contextChange: { add(o: { contextChange(): void }): void } }
  }
  const register = (): void => {
    const gl = r.gl
    r.state.blendModesMap['alpha-lock'] = [
      gl.DST_ALPHA,
      gl.ONE_MINUS_SRC_ALPHA,
      gl.DST_ALPHA,
      gl.ONE_MINUS_SRC_ALPHA,
    ]
  }
  register()
  // la table est RECONSTRUITE à toute perte/restauration de contexte GL,
  // et un nom inconnu retombe en silence sur 'normal' (revue hot-path) :
  // ré-enregistrement systématique (ce runner s'exécute après GlStateSystem)
  r.runners.contextChange.add({ contextChange: register })
}

// Textures unies par couleur (cache) : les meshes n'ont pas besoin de tint.
const textureCache = new Map<string, Texture>()
function textureFor(color: string): Texture {
  let t = textureCache.get(color)
  if (!t) {
    const c = document.createElement('canvas')
    c.width = 2
    c.height = 2
    const ctx = c.getContext('2d')!
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 2, 2)
    t = Texture.from(c)
    textureCache.set(color, t)
  }
  return t
}

/**
 * TEINTE DE SÉLECTION (vague 6, tranche 1) — l'encre sélectionnée est REPEINTE
 * dans une couleur d'accent, elle n'est plus ATTÉNUÉE.
 *
 * Pourquoi changer d'opération et pas de dosage (mur n°1 du plan de vague) :
 * l'atténuation d'alpha ne pouvait pas marcher, et pour deux raisons distinctes,
 * chacune mesurée sur cette base avant le diff (banc `banc-v6t1-teinte.mjs`).
 *  - CHEMIN DIRECT (mono-calque sans gomme, le mode le plus PAUVRE — leçon
 *    n°63) : le backbuffer n'a pas de depth buffer, donc rien ne rejette les
 *    auto-recouvrements du ruban. Un ruban tessellé en quads + un disque à
 *    CHAQUE point empile ~9 primitives par pixel : 1 − 0,55⁹ ≈ 0,995, l'alpha
 *    atténué se RE-SATURE. Mesuré : la zone bougeait de 0,9 à 2,1 sur 255 sur
 *    les trois encres opaques — le « 251/255 » de la leçon n°67, expliqué.
 *  - CHEMIN COMPOSITE (≥ 2 calques, RT à depth) : là l'atténuation agit
 *    (121/255 sur l'encre noire), mais elle ne PEUT rien sur une encre CLAIRE
 *    posée sur du papier clair — atténuer, c'est aller vers le fond. Mesuré :
 *    8/255 sur du blanc. Aucun dosage ne referme ça, c'est le sens de
 *    l'opération qui est faux.
 *
 * La règle : la couleur de l'encre est mélangée vers l'accent le plus LOIN
 * d'elle en luminance (des deux, l'un clair et l'autre sombre). C'est ce choix
 * par la luminance qui donne un plancher : une encre ne peut pas être proche
 * des deux accents à la fois, donc il n'existe aucune encre pour laquelle la
 * teinte disparaît — ni noire, ni blanche, ni saturée, ni sur fond sombre.
 * Preuve balayée sur le cube RVB par `__encre.teinteSel()`, avec sa
 * contre-preuve (`saboter = 1` rejoue l'ancienne règle et doit s'effondrer).
 *
 * Les deux accents sont BLEUS : c'est déjà la couleur de la sélection dans ce
 * projet (frontière en pointillés `ACCENT_GPU`, nœuds d'échelle de la 3E).
 */
const SEL_ACCENT_CLAIR = '#63ccff'
const SEL_ACCENT_SOMBRE = '#0b2545'
/** Les deux intensités de l'arbitrage de la T1 — devenues les deux PRÉRÉGLAGES
 * d'un curseur continu en T8 (« Visibilité de la sélection »), sans changer ni
 * les valeurs ni le chemin de rendu : `?teinte=discret` et `__encre.teinte()`
 * répondent exactement comme avant, et le banc de la T1 reste valide. */
const SEL_TINT_MIX = { discret: 0.4, franc: 0.65 } as const
/** Bornes du curseur. En dessous de 0,2 la teinte redescend sous le plancher
 * prouvé par `__encre.teinteSel()` (elle redeviendrait indistinguable d'une
 * sélection ratée, le défaut même que la T1 corrige) ; au-dessus de 0,8 l'encre
 * n'est plus reconnaissable — on ne montre plus le dessin, on montre du bleu. */
const SEL_TINT_MIN = 0.2
const SEL_TINT_MAX = 0.8
/** Défaut `franc` : la T1 existe parce qu'une sélection invisible est
 * indistinguable d'une sélection ratée (leçon n°64). C'est le plus lisible des
 * deux qui doit être sous les yeux de Reda d'abord ; `discret` est l'autre
 * branche de l'arbitrage, pas un repli. */
let selTintMix: number =
  new URLSearchParams(location.search).get('teinte') === 'discret'
    ? SEL_TINT_MIX.discret
    : SEL_TINT_MIX.franc
/** Mémo `mélange|encre → teinte`. Même forme que `textureCache`, et pour la
 * même raison : la teinte est demandée une fois par trait sélectionné, et le
 * chemin mesh en dérive ensuite une texture — deux caches alignés sur la même
 * clef. Le mélange entre dans la clef parce qu'il fait partie du RÉSULTAT :
 * sans lui, bouger le curseur rendrait la valeur mémorisée pour l'ancien
 * (leçon n°51 — un mémo d'invariance énumère tous les écrivains de son sujet).
 * Il est QUANTIFIÉ au centième par `setSelTintMix`, donc au plus 61 valeurs. */
const selTintCache = new Map<string, string>()

/** Luminance Rec. 709 sur les composantes 0-255 telles quelles (proxy
 * perceptuel : c'est un CHOIX d'accent, pas une conversion colorimétrique). */
function tintLuma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function selectionTint(hex: string): string {
  const clef = selTintMix + '|' + hex
  const memo = selTintCache.get(clef)
  if (memo !== undefined) return memo
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  // Couleur illisible : on rend l'accent clair tel quel plutôt que l'encre
  // elle-même — une teinte qui échoue en silence est le défaut qu'on corrige.
  if (!m) return SEL_ACCENT_CLAIR
  const v = parseInt(m[1]!, 16)
  const r = (v >> 16) & 255
  const g = (v >> 8) & 255
  const b = v & 255
  const l = tintLuma(r, g, b)
  const accent = tintLuma(99, 204, 255) - l > l - tintLuma(11, 37, 69) ? SEL_ACCENT_CLAIR : SEL_ACCENT_SOMBRE
  const a = parseInt(accent.slice(1), 16)
  const k = selTintMix
  const mix = (c: number, t: number): number => Math.round(c + (t - c) * k)
  const out =
    '#' +
    ((1 << 24) |
      (mix(r, (a >> 16) & 255) << 16) |
      (mix(g, (a >> 8) & 255) << 8) |
      mix(b, a & 255))
      .toString(16)
      .slice(1)
  selTintCache.set(clef, out)
  return out
}

/**
 * Repeint un trait dans sa couleur de RENDU courante — `selTint` s'il est
 * sélectionné, `color` sinon. UNE seule expression pour les deux chemins de
 * rendu et pour les deux sens de la bascule : c'est ce qui empêche la teinte du
 * mesh et celle du chunk de divergier comme elles le faisaient (0,55 contre
 * 0,45, deux implémentations de la même règle dont l'une se disait
 * « équivalente » à l'autre en commentaire — leçon n°60).
 *
 * La cuisson et la RECUISSON du champ lisent `selTint` par elles-mêmes : cette
 * repeinte n'est là que pour l'encre DÉJÀ cuite, qu'on ne va pas retesseller
 * pour un changement de couleur.
 */
function repaintStroke(s: StrokeRec): void {
  // Une bande de GOMME PIXEL ne se teinte jamais : invisible par nature, mais
  // bien membre de la sélection (leçon n°53). Sa couleur cuite est (0,0,0,0).
  if (s.erase) return
  const col = s.selTint ?? s.color
  // MÊME porte que la création du mesh (`meshFromGeo`) : une seconde expression
  // ici perdait le grain du trait sélectionné (leçon n°66).
  if (s.mesh) appliquerEncreMesh(s.mesh, col, s.brush.grain ?? 0)
  if (useChunks) stack.fieldFor(s.layerId, s.nd ?? 0).recolor(s.id, col, s.alpha)
}

/**
 * DISTANCE DE COULEUR (vague 6, T6) — UNE seule métrique, partagée par le mode
 * Automatic (seuil réglé au glissement) et par « Même couleur » (seuil fin
 * fixe). Deux implémentations auraient donné deux sens au mot « pareil », et
 * l'utilisateur n'aurait eu aucun moyen de savoir laquelle répond.
 *
 * **Euclidienne RGB pondérée 2/4/3**, rendue en POURCENTS de la distance
 * maximale (noir↔blanc = 100). Pourquoi pas HSV : la teinte BOUCLE et n'a
 * aucun sens à saturation nulle — un seuil de 15 % y voudrait dire une chose
 * sur du rouge vif et une autre sur du gris, donc le chiffre affiché ne serait
 * pas vérifiable. Pourquoi pas les poids de luminance Rec. 709 déjà présents
 * plus haut (`tintLuma`) : ils ÉCRASENT le bleu (0,0722), si bien qu'un
 * balayage de bleu complet se lirait 26,9 % au lieu de 57,7 % et que « même
 * couleur » avalerait le noir avec un bleu dès un seuil de 30 %. Les poids
 * 2/4/3 gardent la hiérarchie perceptuelle (vert > bleu > rouge) sans
 * annuler un axe.
 *
 * Le domaine est FERMÉ, et il l'est AU BIT : les poids sont écrits en ENTIERS
 * divisés par 9 et la mise à l'échelle en `× 100 / 255` (jamais `× (100/255)`),
 * si bien que noir↔blanc donne exactement 100,0 — `(2+4+3)·255²/9 = 255²` puis
 * `255·100/255 = 100`, trois opérations exactes en flottant. Écrit autrement, le
 * maximum dérivait d'un ulp au-dessus de 100 et le dernier seau devenait
 * inatteignable (un seuil affiché en % doit atteindre ses deux bouts — n°48).
 */
/** Mémo `hex → rgb`. Même forme et même borne que `textureCache` : la
 * dynamique de couleur quantifie à 5 bits par canal, donc au plus 32 768
 * entrées quoi qu'il arrive (vague 5, T9). */
const rgbCache = new Map<string, [number, number, number]>()
function rgbDe(hex: string): [number, number, number] {
  const memo = rgbCache.get(hex)
  if (memo !== undefined) return memo
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  // Couleur illisible → noir. Elle ne peut pas être « à distance nulle de
  // tout » : ce serait un joker qui entrerait dans toutes les sélections.
  const v = m ? parseInt(m[1]!, 16) : 0
  const out: [number, number, number] = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
  rgbCache.set(hex, out)
  return out
}
function distanceRgb(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0]
  const dg = a[1] - b[1]
  const db = a[2] - b[2]
  return (Math.sqrt((2 * dr * dr + 4 * dg * dg + 3 * db * db) / 9) * 100) / 255
}
/** Distance de deux couleurs en %, 0-100. Le seul point d'entrée public. */
function distanceCouleur(a: string, b: string): number {
  return distanceRgb(rgbDe(a), rgbDe(b))
}

/**
 * Auto-test de la métrique et du rangement par seaux (T6). Trois affirmations,
 * chacune avec sa contre-preuve (`saboter`, leçon n°75 — sans le temps 1, une
 * sonde ne qualifie que du silence) :
 *
 *  A. le domaine est FERMÉ et exact : `d(noir, blanc) === 100` au bit,
 *     `d(x, x) === 0`, et aucun couple du cube ne sort de [0, 100] ;
 *  B. le rangement par seaux est une ÉGALITÉ, pas une approximation :
 *     `ceil(d) <= seuil ⟺ d <= seuil` pour les 101 seuils entiers.
 *     `saboter = 1` range par `round` — la moitié basse de chaque seau bascule
 *     et la vérification DOIT crier ;
 *  C. la métrique SÉPARE les pastilles de la palette (la paire la plus proche
 *     est rapportée) : un seuil fin qui les confondrait rendrait « Même
 *     couleur » inutilisable, et le chiffre le dit au lieu de le supposer.
 */
function distCouleurSelfTest(saboter = 0, cas = 3000): {
  noirBlanc: number
  identite: number
  horsDomaine: number
  seuilFin: number
  paireLaPlusProche: { a: string; b: string; d: number }
  casSeaux: number
  echecsSeaux: number
  exemple: string | null
} {
  const noirBlanc = distanceCouleur('#000000', '#ffffff')
  const identite = distanceCouleur('#3b82f6', '#3b82f6')
  let horsDomaine = 0
  let echecsSeaux = 0
  let exemple: string | null = null
  // Suite déterministe (LCG) : le même banc rejoué donne les mêmes couples.
  let g = 20260730 >>> 0
  const rnd = (): number => {
    g = (Math.imul(g, 1664525) + 1013904223) >>> 0
    return g / 4294967296
  }
  const oct = (): number => Math.floor(rnd() * 256)
  for (let i = 0; i < cas; i++) {
    const a: [number, number, number] = [oct(), oct(), oct()]
    const b: [number, number, number] = [oct(), oct(), oct()]
    const d = distanceRgb(a, b)
    if (!(d >= 0 && d <= 100)) horsDomaine++
    const k = saboter === 1 ? Math.round(d) : Math.ceil(d)
    for (let seuil = 0; seuil <= AUTO_SEUIL_MAX; seuil++) {
      if (k <= seuil !== d <= seuil) {
        echecsSeaux++
        if (exemple === null) exemple = `d=${d.toFixed(4)} seau=${k} seuil=${seuil}`
        break
      }
    }
  }
  let proche = { a: '', b: '', d: Infinity }
  for (let i = 0; i < COULEURS.length; i++) {
    for (let j = i + 1; j < COULEURS.length; j++) {
      const d = distanceCouleur(COULEURS[i]!, COULEURS[j]!)
      if (d < proche.d) proche = { a: COULEURS[i]!, b: COULEURS[j]!, d: +d.toFixed(2) }
    }
  }
  return {
    noirBlanc,
    identite,
    horsDomaine,
    seuilFin: MEME_COULEUR_PCT,
    paireLaPlusProche: proche,
    casSeaux: cas,
    echecsSeaux,
    exemple,
  }
}

/**
 * SEUILS de visibilité de la signalétique, NOMMÉS ici une fois : la zone
 * sélectionnée doit se déplacer d'au moins 24/255 sur un canal (≈ 9,4 % de
 * l'échelle) ET de 16/255 en luminance. Ce sont les mêmes chiffres que le banc
 * (`banc-v6t1-teinte.mjs`), et ils sont ATTEIGNABLES dans le domaine réel des
 * entrées — c'est ce que l'auto-test ci-dessous balaie (leçon n°48 : un seuil
 * de qualité qui ne l'est pas est un refus déguisé).
 */
const TEINTE_SEUIL = { dMax: 24, dLum: 16 }

function teinteSelSelfTest(saboter = 0): {
  seuils: typeof TEINTE_SEUIL
  cas: number
  /** Pire cas TOUS ALPHAS confondus (le translucide y domine par construction :
   * il dépose α fois moins de pigment, donc α fois moins de teinte). */
  pire: Record<string, { encre: string; fond: string; alpha: number; dMax: number; dLum: number }>
  /** Pire cas sur l'encre OPAQUE — c'est LUI que le plancher engage. */
  pireOpaque: Record<string, { encre: string; fond: string; alpha: number; dMax: number; dLum: number }>
  echecs: string[]
} {
  const fonds: [string, [number, number, number]][] = [
    ['clair', [247, 245, 240]],
    ['sombre', [24, 24, 26]],
  ]
  const rgb = (h: string): [number, number, number] => {
    const v = parseInt(h.slice(1), 16)
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
  }
  const encres: string[] = [...COULEURS, '#ffffff', '#000000', SEL_ACCENT_CLAIR, SEL_ACCENT_SOMBRE]
  // Balayage du cube RVB : c'est le domaine RÉEL des entrées depuis que le
  // sélecteur HSB/hex existe — la palette n'en est qu'un échantillon.
  for (let r = 0; r <= 255; r += 51)
    for (let g = 0; g <= 255; g += 51)
      for (let b = 0; b <= 255; b += 51)
        encres.push('#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1))
  const memo = selTintMix
  const vide = { encre: '', fond: '', alpha: 0, dMax: Infinity, dLum: Infinity }
  const pire: Record<string, typeof vide> = {}
  const pireOpaque: Record<string, typeof vide> = {}
  const echecs: string[] = []
  let cas = 0
  // Les deux PRÉRÉGLAGES du curseur restent les deux points où le plancher est
  // exigé : ce sont eux que Reda arbitre, et `SEL_TINT_MIN` est calé sous le
  // plus discret des deux (le balayage ci-dessous en est la preuve).
  for (const mode of ['discret', 'franc'] as const) {
    selTintMix = SEL_TINT_MIX[mode]
    pire[mode] = { ...vide }
    pireOpaque[mode] = { ...vide }
    for (const hex of encres) {
      const c = rgb(hex)
      // La teinte SABOTÉE rejoue l'ancienne règle sous sa forme la PLUS
      // favorable : même couleur, alpha × 0,45 réellement appliqué (ce que le
      // chemin composite fait ; le chemin direct, lui, re-saturait l'alpha à
      // ~0,995 par auto-recouvrement du ruban, donc encore moins visible).
      const t = saboter === 1 ? c : rgb(selectionTint(hex))
      for (const alpha of [1, 0.35]) {
        const aApres = saboter === 1 ? alpha * 0.45 : alpha
        for (const [nomFond, f] of fonds) {
          const avant = c.map((v, i) => v * alpha + f[i]! * (1 - alpha))
          const apres = t.map((v, i) => v * aApres + f[i]! * (1 - aApres))
          const d = apres.map((v, i) => v - avant[i]!)
          const dMax = Math.max(...d.map(Math.abs))
          const dLum = Math.abs(tintLuma(d[0]!, d[1]!, d[2]!))
          cas++
          const point = { encre: hex, fond: nomFond, alpha, dMax: +dMax.toFixed(1), dLum: +dLum.toFixed(1) }
          if (dMax < pire[mode]!.dMax) pire[mode] = point
          if (alpha === 1 && dMax < pireOpaque[mode]!.dMax) pireOpaque[mode] = point
          // Le PLANCHER n'est exigé que sur l'encre OPAQUE : un translucide
          // dépose α fois moins de pigment, donc α fois moins de teinte — la
          // physique du support, pas un défaut de la règle. Le chiffre est
          // rapporté (`pire`) sans être une condition d'échec.
          if (alpha === 1 && (dMax < TEINTE_SEUIL.dMax || dLum < TEINTE_SEUIL.dLum)) {
            echecs.push(`${mode}/${hex}/${nomFond} : dMax ${dMax.toFixed(1)}, dLum ${dLum.toFixed(1)}`)
          }
        }
      }
    }
  }
  selTintMix = memo
  return { seuils: TEINTE_SEUIL, cas, pire, pireOpaque, echecs: echecs.slice(0, 12) }
}

// Translucidité uniforme (opacité par brosse) : filtres partagés par palier
// (rendu du mesh à plat PUIS composé — pas d'assombrissement aux
// recouvrements internes du trait).
const alphaFilters = new Map<number, AlphaFilter>()
function alphaFilterFor(alpha: number): AlphaFilter {
  const key = Math.round(alpha * 20) / 20
  let f = alphaFilters.get(key)
  if (!f) {
    // antialias + résolution héritée : sans ça, la passe intermédiaire du
    // filtre crénelle les bords du trait (l'« escalier » vu au zoom).
    f = new AlphaFilter({ alpha: key, antialias: 'on', resolution: 'inherit' })
    alphaFilters.set(key, f)
  }
  return f
}

const camera = new Camera(window.innerWidth, window.innerHeight)

/**
 * Mémo de la BASCULE du cadrage (tranche 12, parité handbook § gestes :
 * « pincement rapide = ajuster à l'écran ; geste inverse = zoom précédent »).
 * Il retient la pose de DÉPART et celle d'ARRIVÉE. Écrit par `fitToInk`, plus
 * bas ; déclaré ICI parce que le gestionnaire de resize juste dessous le touche
 * aussi, et qu'une variable écrite par un écouteur posé en tête de module se
 * déclare AVANT lui (leçon n°11 — le typecheck ne voit pas ces zones mortes).
 *
 * AUCUN drapeau à démonter, et c'est délibéré : le retour n'est proposé que si
 * la caméra est restée EXACTEMENT là où le cadrage l'a posée. Toute entrée
 * manuelle — molette, pan, pincement, glisse d'inertie, un second cadrage
 * depuis une autre pose — écrit forcément une cible différente et périme donc
 * le mémo D'ELLE-MÊME : aucun chemin d'entrée n'a à s'en souvenir, il n'y a pas
 * de sortie à oublier (indicateur DÉRIVÉ par comparaison, doctrine 4.9 ; leçon
 * n°71 prise à la racine plutôt qu'en multipliant les filets).
 *
 * Comparaison sur les CIBLES et non sur la valeur rendue : juste après un
 * cadrage, `x` est encore en train d'y glisser (lissage 90 ms) — un test sur
 * `x` ne serait vrai qu'une fraction de seconde, au hasard de la frame.
 *
 * Un REBASAGE d'origine (seuil 1e12) décale `tx/ty` sans toucher au mémo, dont
 * les coordonnées sont dans l'ancien repère : le test échoue, le mémo est
 * abandonné et `F` refait un cadrage neuf. C'est le sens SÛR de l'échec — jamais
 * un retour vers une pose qui ne veut plus rien dire.
 */
let fitMemo: { fx: number; fy: number; fz: number; tx: number; ty: number; tz: number } | null = null

/**
 * Un `#hash` vient de placer la caméra (7.5). Déclaré ICI, en tête de module,
 * et pas près de son écrivain : il est LU par le ticker, qui tourne avant que
 * beaucoup de choses soient initialisées — la règle de la leçon n°11 vaut pour
 * tout ce qu'un chemin précoce touche, pas seulement pour `clearSelection`.
 */
let poseDeLienEnAttente = false

/**
 * RÉGION D'EXPORT choisie à l'écran (7.8), en coordonnées MONDE.
 *
 * En monde et non en écran : le cadre doit survivre à un pan ou un zoom entre
 * son choix et l'export, et « ce rectangle-là du dessin » est ce que
 * l'utilisateur a désigné — pas « ce coin de la fenêtre ».
 *
 * C'EST DONC UN DÉTENTEUR DE COORDONNÉES MONDE DE PLUS, et la décision A de la
 * 7.5 dit ce que ça implique : il doit rejoindre la boucle de REBASAGE. Quatre
 * lignes, et la question ne se repose jamais — l'alternative (« cadre jetable à
 * chaque session ») aurait été plus simple à écrire et aurait rendu le cadre
 * faux après un rebasage spontané, en silence.
 *
 * Déclaré en tête de module parce que la boucle de rebasage, qui le lit, tourne
 * dès la première frame (leçon n°11).
 */
let regionExport: { x0: number; y0: number; x1: number; y1: number } | null = null

/**
 * REJEU VIDÉO (T8) — l'objet est construit tout en bas, avec le panneau qui le
 * lance ; sa LIAISON est déclarée ici, en tête de module, parce que trois
 * lecteurs la lisent depuis des endroits que rien n'ordonne : le filet
 * `resize` juste en dessous, le ticker, et le filet clavier. Une liaison lue
 * avant sa ligne d'initialisation est une TDZ que le typecheck ne voit PAS
 * (leçon n°11, trois récidives) — et la règle du protocole est de ne pas
 * arbitrer au cas par cas : en tête de module, la question ne se pose plus.
 * `null` tant que l'installation n'a pas eu lieu, et chaque lecteur le teste.
 */
let rejeu: Rejeu | null = null

window.addEventListener('resize', () => {
  /**
   * REJEU (T8) : la fenêtre change de taille pendant l'enregistrement → on SORT
   * de l'état avant d'appliquer la nouvelle taille. Le rejeu a mémorisé le
   * viewport d'AVANT pour le rendre à la fin ; le laisser courir rendrait un
   * viewport qui n'existe plus, c'est-à-dire une vue fausse après coup. Sans
   * objet — un test de booléen — quand aucun rejeu ne tourne.
   */
  rejeu?.interrompre('La fenêtre a changé de taille : rejeu annulé, rien n’a été enregistré.')
  camera.setViewport(window.innerWidth, window.innerHeight)
  // Le SEUL changement d'état qui périme un cadrage sans écrire de cible
  // différente : la fenêtre a changé de taille, donc la pose d'arrivée du
  // dernier `F` a été calculée pour une fenêtre qui n'existe plus. Sans cet
  // oubli, le `F` suivant « reviendrait » à une vue pensée pour l'ancienne —
  // et surtout ne recadrerait PAS sur la nouvelle, qui est ce qu'on attend.
  fitMemo = null
})

const strokes: StrokeRec[] = []
/**
 * MOTEUR-ORDRE : prochain `order` à attribuer. Compteur de DOCUMENT, à ne pas
 * confondre avec `strokes.length` — au chargement les ids sont compactés
 * (leçon n°36, obligatoire : deux espaces d'ids désalignés ont déjà écrasé un
 * trait de Reda) alors que les `order` sont restitués TELS QUELS, creux. Cet
 * espace creux est le but : c'est lui qui permettra à un morceau découpé de se
 * glisser ENTRE deux voisins sans déplacer personne.
 *
 * Déclaré ici, en tête de module : toute variable lue par une fonction
 * d'initialisation est un piège à TDZ (leçon n°11, 3 récidives).
 *
 * Conséquence surveillée : les `order` ne se recompactent JAMAIS tout seuls,
 * donc ils dérivent vers le haut au fil des sessions (dessiner 1000, en
 * effacer 900, recharger → 100 traits d'`order` jusqu'à 1000). Le plancher est
 * la profondeur (`Chunk.depthFor`, ~1,2 M). La recompaction EXPLICITE et
 * différée annoncée ici EXISTE depuis la T12 (`compresserOrdres` juste en
 * dessous) — jamais une renumérotation à chaud (c'est exactement le couple
 * `Compress ZIndexes` / `Fix Broken ZIndexes` d'Endless Paper, cf.
 * docs/moteur-ordre.md §« Confirmation empirique »). Suivi : `__encre.state()`.
 */
let nextOrder = 0

/**
 * COMPRESS ZINDEXES (vague 6, T12) — la commande de maintenance qui rend au
 * document sa réserve d'`order`. Le calcul est dans `order.ts` (avec ses deux
 * invariants et leur démonstration) ; ce qui est ICI, c'est tout ce qu'il faut
 * faire AUTOUR pour que le changement de profondeur ne mente à personne.
 *
 * ═══ QUAND, ET POURQUOI PAS AILLEURS ═══
 *
 * **Au CHARGEMENT**, et seulement là en usage normal. C'est le seul instant où
 * changer les profondeurs est GRATUIT : rien n'est encore monté, aucune cellule
 * n'est cuite, aucune tuile n'existe, l'historique est vide. Une seconde plus
 * tard, la même opération demanderait de défaire tout le champ.
 *
 * **Jamais automatiquement en session**, et surtout pas dans un chemin chaud :
 * c'est une renumérotation O(document) qui invalide toute géométrie cuite.
 * Un bouton de maintenance a été écarté aussi — il demanderait à l'utilisateur
 * de comprendre une dette interne pour décider s'il faut la payer.
 *
 * **Par la sonde `__encre.compressOrders()`**, pour le banc et pour la suite :
 * Arrange (T13) pourra l'appeler à son propre seuil, une fois que « Avancer »
 * consommera des créneaux. Ce chemin-là RECONSTRUIT (`rebatirApresOrdres`), et
 * il est HORS HISTORIQUE — sémantique assumée et écrite : au chargement il n'y a
 * rien à annuler, et en session la recompaction ne change RIEN de visible (elle
 * préserve strictement l'empilement), donc un pas d'undo n'aurait rien à montrer
 * à l'utilisateur. Ce n'est pas une opération de document, c'est un ménage.
 *
 * Renvoie le nombre d'unités d'`order` libérées (0 = rien à faire).
 */
function compresserOrdres(raison: string, reconstruire: boolean): number {
  const t0 = performance.now()
  const avant = nextOrder
  nextOrder = compacterOrdres(strokes)
  const gagne = avant - nextOrder
  if (gagne <= 0) {
    // Cas courant et légitime : document neuf, ou déjà compact. `compacterOrdres`
    // n'a alors RIEN écrit (il court-circuite sur l'identité), donc il n'y a ni
    // disque à réécrire ni champ à reconstruire — et `nextOrder` retrouve sa
    // valeur, qui ne peut être que la même à un document vide près.
    nextOrder = avant
    return 0
  }
  // Le disque porte les `order` (schéma v:3) : sans cette réécriture, le
  // prochain chargement restituerait les ANCIENS et la compaction serait à
  // refaire à chaque fois — pire, elle mentirait, puisque `__encre.state()`
  // annoncerait un plancher regagné qui ne survivrait pas à la session.
  for (const s of strokes) persist.markDirtyQuiet(s.id)
  persist.schedulePending()
  if (reconstruire) rebatirApresOrdres()
  // La DURÉE fait partie du message : cette routine tourne au chargement, sur
  // tout le document, et c'est le seul endroit où quelqu'un pourra constater
  // qu'elle a coûté trop cher le jour où un document la fera dériver.
  console.log(
    `[encre] ordres compactés (${raison}) : ${avant} → ${nextOrder} ` +
      `(${gagne} unités rendues, plancher ${(nextOrder / ORDER_PLANCHER).toFixed(5)}, ` +
      `${strokes.length} traits, ${(performance.now() - t0).toFixed(2)} ms)`,
  )
  return gagne
}

/**
 * Défait tout ce qui a CUIT une profondeur, pour que le champ se reconstruise
 * sur les nouveaux `order`. Réservé au chemin de SONDE : au chargement il n'y a
 * rien à défaire, et c'est justement ce qui rend ce chemin-là gratuit.
 *
 * Ce qu'il faut démonter, et pourquoi chacun (l'`order` est cuit dans TROIS
 * structures, pas une) : le `zIndex` d'un mesh individuel, la profondeur par
 * sommet d'un slot de chunk (`packDepth` à la cuisson ET à la recuisson), et
 * l'ordre d'empilement d'une tuile du champ lointain. En oublier une laisserait
 * un mode de rendu empiler autrement que les deux autres — la leçon n°27 dans
 * sa forme la plus coûteuse.
 */
function rebatirApresOrdres(): void {
  for (const s of strokes) {
    if (useChunks) stack.fieldFor(s.layerId, s.nd ?? 0).remove(s.id)
    unmountStroke(s)
    // `epoch` périmé + `queued` faux : le trait redevient un candidat neuf pour
    // `refreshVisible`, qui le remettra en file s'il est à l'écran.
    s.epoch = 0
    s.queued = false
  }
  mounted = []
  mountQueue.length = 0
  tiles.clear()
  stack.touchAll()
  camera.dirty = true
}
const lockedStrokes: StrokeRec[] = []
/** Derniers traits dessinés : toujours montés, même en mode tuiles. */
const recentStrokes: StrokeRec[] = []
/**
 * L'INDEX SPATIAL DE LA RACINE — l'expression d'avant la phase 2, mot pour mot.
 * C'est lui que lisent toutes les requêtes de VUE (montage, visée, accrochage) :
 * elles répondent à « qu'y a-t-il sous la fenêtre », et la fenêtre est celle de
 * la caméra, qui est à la racine tant que rien n'est né en profondeur.
 */
const index = new SpatialIndex<StrokeRec>(strokes)
/**
 * LES INDEX DES AUTRES NŒUDS (zoom ∞, phase 2, T2a) — un index par nœud, sur le
 * **même tableau `strokes[]`**.
 *
 * `SpatialIndex` est indexé par id sur un store partagé : plusieurs index
 * coexistent donc sans une ligne dans `spatial.ts`, chacun ne contenant que les
 * ids qu'on y a insérés. C'est ce qui rend cette tranche abordable.
 *
 * ⚠️ VIDE en T2a — aucun trait ne naît hors racine. Les branches sont écrites
 * maintenant pour qu'aucune ne soit oubliée quand elle ne le sera plus.
 *
 * Deux bbox de nœuds différents ne se comparent pas : mélanger deux nœuds dans
 * un même arbre rangerait des unités incomparables dans les mêmes cellules
 * (n°50). D'où un arbre PAR nœud, et jamais un arbre partagé.
 */
const indexParNoeud = new Map<number, SpatialIndex<StrokeRec>>()
/** L'index du nœud `nd`, créé à la demande. `0` rend l'index de la racine —
 * même objet, aucune recherche de map : le chemin neutre reste ce qu'il était. */
function indexFor(nd: number): SpatialIndex<StrokeRec> {
  if (nd === 0) return index
  let ix = indexParNoeud.get(nd)
  if (ix === undefined) {
    ix = new SpatialIndex<StrokeRec>(strokes)
    indexParNoeud.set(nd, ix)
  }
  return ix
}
/** Tous les index, racine comprise — UNE écriture de ce parcours, pour que
 * `clear` et `shift` ne puissent pas diverger l'un de l'autre (n°66). */
function tousLesIndex(): SpatialIndex<StrokeRec>[] {
  return indexParNoeud.size === 0 ? [index] : [index, ...indexParNoeud.values()]
}

// Moteur chunké PAR DÉFAUT (décision Reda 2026-07-18). Repli de secours :
// ?legacy=1 réactive l’ancien moteur par mesh individuel (validé à 100k).
const useChunks = !new URLSearchParams(location.search).has('legacy')
/**
 * `?reancrage=0` — LA LOUPE DÉSARMÉE (zoom profond, phase 1). Elle existe pour
 * le BANC et pour lui seul : `banc:zoom-profond` §4.2 contre-preuve n°2 exige de
 * pouvoir mesurer le MÊME document, dans le MÊME processus, avec et sans le
 * ré-ancrage — sinon « le mur a reculé » n'est adossé à rien.
 *
 * Un drapeau de query, comme `?legacy=1`, et pour la même raison : il ne coûte
 * rien au produit (une lecture au chargement), il n'ajoute aucun état, et il ne
 * peut pas être atteint par mégarde depuis l'interface.
 */
const reancrageActif = new URLSearchParams(location.search).get('reancrage') !== '0'
/**
 * UN NOMBRE DE BANC PRIS DANS L'URL (T4) — le levier qui rend un seuil
 * ENCADRABLE : `?loupeHaut=8.4e4` remplace la valeur par défaut le temps d'un
 * balayage. Sans lui, « ce seuil est le bon » ne s'adosse qu'à la prose de celui
 * qui l'a écrit (leçon n°107).
 *
 * ⚠️ Une DÉCLARATION DE FONCTION, pas une `const` fléchée : elle est appelée par
 * des initialiseurs de module situés PLUS HAUT dans le fichier, et seule la
 * forme hoistée survit à cet ordre (le cousin d'initialisation de la leçon n°11,
 * que le typecheck ne voit pas davantage).
 *
 * Refus SILENCIEUX d'une valeur qui n'est pas un nombre fini strictement
 * positif : un `?loupeHaut=abc` doit rendre le comportement NORMAL, jamais un
 * NaN qui désarmerait toutes les comparaisons sans un mot.
 */
function nombreDUrl(cle: string, defaut: number): number {
  const brut = new URLSearchParams(location.search).get(cle)
  if (brut === null) return defaut
  const v = Number(brut)
  return Number.isFinite(v) && v > 0 ? v : defaut
}
// Pile de calques (vague 3) : chaque calque possède son ChunkField et son
// conteneur de meshes (zIndex = `order`, PAS l'id — l'empilement fait foi DANS le
// calque, l'empilement inter-calques prime).
// ⚠️ SECOND constructeur d'options de tessellation (le premier est
// `tessOptionsFor`) : celui de la RECUISSON LOD. Les deux doivent s'accorder sur
// tout ce qui change la GÉOMÉTRIE, sinon la première recuisson défait
// silencieusement ce que le montage avait fait — c'est exactement ce qui est
// arrivé à `netCut` au banc du 2026-07-27 (bout de coupe net au montage, arrondi
// de nouveau après un aller-retour de zoom, leçon n°66). `netCut` est donc
// dérivé de l'opacité du trait ICI AUSSI, à l'identique.
// (`minRadius` et `radiusScale` manquent DEPUIS TOUJOURS : divergence
// pré-existante, hors périmètre de cette tranche. Elle n'atteint PAS `eps`, qui
// lit `radiusScale` — vérifié plutôt que supposé : un trait à épaisseur
// VERROUILLÉE n'entre jamais dans le champ de chunks, les cinq sites d'ajout
// gardent tous `useChunks && !s.thicknessLocked`, donc ce callback ne le voit
// jamais et le seul constructeur qui le tessellera est `tessOptionsFor`.)
const stack = new LayerStack(app.renderer, strokes, (s, detail) =>
  tessellateStroke(s.points, { ...s.brush, detail, netCut: s.alpha >= 1 }),
)
const tiles = new TileField(app.renderer, index, strokes, textureFor, {
  order: (layerId) => stack.orderIndex(layerId),
  alpha: (layerId) => stack.alphaOf(layerId),
})
app.stage.addChild(tiles.layer)
app.stage.addChild(stack.host)

/**
 * Le shader d'un mesh, TYPÉ. Pixi déclare `Mesh.shader` comme un
 * `TextureShader` (le shader par DÉFAUT en est un, il porte une texture) ; le
 * nôtre n'en a pas — même cast explicite que pour `blendMode` ailleurs dans ce
 * fichier. Deux fonctions plutôt qu'un cast dispersé : le jour où Pixi élargit
 * le type, il y a UN endroit à corriger.
 */
function meshShader(m: Mesh): Shader | null {
  return (m as unknown as { shader: Shader | null }).shader ?? null
}
function poserMeshShader(m: Mesh, sh: Shader | null): void {
  ;(m as unknown as { shader: Shader | null }).shader = sh
}

/**
 * LA PORTE UNIQUE de l'apparence d'un mesh de trait — couleur ET grain (8.9).
 *
 * Deux appelants : la CRÉATION (`meshFromGeo`) et la REPEINTE de sélection
 * (`repaintStroke`). Écrite deux fois, elle s'était déjà perdue dans le second :
 * sélectionner un trait grainé écrasait sa matière par une texture unie, donc
 * lui faisait perdre son grain jusqu'à la désélection (relevé par la garde —
 * leçon n°66, le piège des deux sites, pour la troisième fois de cette tranche).
 *
 * Sans grain, la ligne exécutée est EXACTEMENT celle d'avant la tranche.
 */
function appliquerEncreMesh(mesh: MeshSimple, color: string, grain: number): void {
  const sh = meshShader(mesh)
  // LE SHADER D'ABORD, le grain ENSUITE — et surtout pas l'inverse. Un mesh qui
  // porte le shader maison ne lit plus JAMAIS sa texture : `GlMeshAdaptor.execute`
  // ne lie `uTexture` que dans sa branche `if (!shader)` (vérifié au source de
  // Pixi, pas supposé), et `mesh.texture = …` n'y pose qu'une propriété inerte.
  //
  // Tester `grain > 0` ici a donc un angle mort depuis que l'APERÇU DE DÉCOUPE
  // pose le shader pour sa profondeur : sans grain, on partait dans le `else`,
  // `uEncre` restait à sa valeur de construction (0,0,0) et le fragment rendait
  // `vec4(uEncre, 1) * vColor` — un aplat NOIR, sur toute brosse standard et sur
  // tout surligneur. Invisible à un banc qui compte l'encre en « non-papier ».
  //
  // Sans grain, `f = mix(1.0, g, 0.0) = 1.0` donc `mix(papier, encre, f) = encre`
  // À L'IDENTIQUE : la même couleur, par identité GLSL, sans branche neutre.
  if (sh !== null) grainMeshEncre(sh, color, grain)
  else mesh.texture = textureFor(color)
}

/**
 * DÉTRUIT un mesh de trait ET le shader de grain qu'il porte peut-être.
 *
 * `mesh.destroy()` se contente de mettre le shader à null (lu au source de
 * Pixi) ; or le `BindGroup` de ce shader a posé un écouteur `change` sur la
 * texture de grain et sur son style, deux ressources PARTAGÉES. Sans cette
 * fonction, chaque mesh monté puis démonté en laisserait deux de plus, à vie —
 * et en `?legacy=1` un document se monte et se démonte par milliers.
 *
 * Elle est appelée par TOUS les sites qui détruisent un mesh de trait ; la
 * liste s'établit par `grep '\.destroy()'`, jamais de mémoire.
 */
function detruireMeshGrain(mesh: MeshSimple): void {
  const sh = meshShader(mesh)
  mesh.destroy()
  sh?.destroy()
}

function meshFromGeo(
  geo: StrokeGeometry,
  color: string,
  zIndex: number,
  /** Le trait d'où sort cette géométrie, quand il y en a un : c'est lui qui
   * porte le grain et l'origine monde qui le place. */
  s: StrokeRec | null = null,
  /**
   * PROFONDEUR à écrire, dans la convention des chunks — `null` = « devant
   * tout », le comportement historique de TOUS les meshes individuels.
   *
   * Seul l'aperçu de découpe la fournit, et c'est ce qui éteint le « spectre » :
   * en sortant son trait du champ, l'aperçu lui retirait le trou que la gomme
   * pixel avait creusé dans le depth buffer PARTAGÉ, et l'encre effacée
   * revenait entière. La fournir oblige à poser le shader maison même sans
   * grain — le pipe Mesh par défaut de Pixi n'écrit aucune profondeur.
   */
  depth: number | null = null,
  /**
   * MESH DE MASQUE : aucune couleur rendue, la profondeur GRAVÉE. Les deux vont
   * ensemble et ne se séparent pas — un mesh qui ne peint rien n'existe que
   * pour sa profondeur, et un mesh qui grave la profondeur des autres ne doit
   * rien peindre.
   *
   * Seule la bande de GOMME PIXEL en cours de déplacement le demande : au champ
   * elle est cuite en couleur nulle et grave son ordre (`ERASE_Z`,
   * `chunkfield.ts`) ; sortie du champ le temps du geste, elle doit faire
   * EXACTEMENT la même chose, sans quoi l'encre qu'elle masque réapparaît
   * pendant qu'on la déplace.
   */
  masque = false,
): MeshSimple {
  const grain = s === null ? 0 : (s.brush.grain ?? 0)
  const mesh = new MeshSimple({
    texture: textureFor(color),
    vertices: geo.positions.slice(0, geo.vertexCount * 2),
    uvs: new Float32Array(geo.vertexCount * 2),
    indices: geo.indices.slice(0, geo.indexCount),
  })
  if (grain > 0 || depth !== null) {
    /**
     * GRAIN sur un mesh INDIVIDUEL — verrou d'épaisseur, sélection en
     * déplacement, aperçu de découpe, `?legacy=1`.
     *
     * Ses sommets sont dans le repère du TRAIT (px de dessin, relatifs à son
     * origine) et le mesh est placé par un transform : le passage au monde est
     * donc l'homothétie `origine + position / drawZoom`, connue à la CRÉATION.
     * Elle ne rebouge qu'au REBASAGE de l'origine flottante (cf. le site jumeau
     * qui décale `originX`/`originY`), jamais par frame.
     */
    const sh = grainMeshShader()
    // ⚠️ L'ANCRE, PAS L'ORIGINE — sinon le GRAIN GLISSE SOUS L'ENCRE. Les
    // sommets d'un trait ré-ancré sont dans le repère de sa loupe : leur passage
    // au monde est `ancre + position / drawZoom`. Lire `s.originX` ici pendant
    // que la géométrie est décalée décrirait un autre point, et le motif de
    // papier partirait de plusieurs millions de px monde — visible à l'œil, sans
    // une erreur (piège n°1 du dossier de la tranche).
    if (s !== null) grainMeshRepereEchelle(sh, 1 / s.drawZoom, ancreX(s), ancreY(s))
    if (depth !== null) grainMeshDepth(sh, depth)
    if (masque) grainMeshSansCouleur(sh)
    poserMeshShader(mesh, sh)
  }
  if (depth !== null) {
    // TEST sans ÉCRITURE pour l'ENCRE : l'aperçu (et le trait qu'on déplace)
    // doit être CACHÉ par ce que le champ a déjà posé devant lui (la gomme, un
    // trait plus récent), mais il ne doit rien graver — il est transitoire, et
    // son parent réintégrera le champ au relâché. Écrire polluerait le buffer
    // d'un état qui n'existe plus après.
    //
    // Un mesh de MASQUE, lui, GRAVE : c'est son unique raison d'être, et c'est
    // ce que fait déjà l'aperçu de gomme vive (`liveEraseMesh`).
    mesh.state.depthTest = true
    mesh.state.depthMask = masque
  }
  appliquerEncreMesh(mesh, color, grain)
  mesh.autoUpdate = false
  mesh.zIndex = zIndex
  return mesh
}

/**
 * LA PORTE UNIQUE du mesh individuel d'un trait — profondeur, masque, hôte,
 * opacité, placement. Elle POSE `s.mesh` et le place ; elle ne détruit rien
 * (chaque appelant a ses propres conditions pour libérer l'ancien).
 *
 * Elle existe parce que les constructeurs de `s.mesh` sont CINQ et pas deux :
 * `mountStroke`, les deux branches de `beginSelectionDrag`, `setStrokeGeometry`
 * et `retessVisible`. Chacun rebâtissait le mesh avec ses propres décisions, et
 * la profondeur du glissement (« l'encre masquée reste masquée ») n'avait été
 * posée que dans les trois premiers : une dérive de zoom de ×1,35 pendant une
 * transformation, ou un Simplifier au milieu d'une salve de flèches, suffisait
 * à la désarmer — sans erreur, sans symptôme partiel. C'est la leçon n°66
 * rendue STRUCTURELLE : il n'y a plus de liste de jumeaux à tenir à jour, il y
 * a une fonction.
 *
 * Les trois décisions qu'elle centralise, et leur pourquoi :
 *
 * 1. PROFONDEUR — `depthFor(order)` dès que le trait GLISSE, `null` sinon
 *    (« devant tout », le comportement historique du verrou d'épaisseur et du
 *    legacy). Un trait qui glisse a quitté le champ de chunks, donc le depth
 *    buffer où les gommes pixel creusent leur trou ; sans elle, il revient
 *    entier le temps du geste.
 * 2. MASQUE — une bande de gomme qui glisse ne peint RIEN et GRAVE sa
 *    profondeur : elle emporte son trou. Son `alpha` est forcé à 1 et ce n'est
 *    pas cosmétique — un mesh à `alpha = 0` est SAUTÉ par Pixi (`MeshPipe`
 *    sort sur `isRenderable`, qui exige `groupAlpha > 0`), donc une gomme
 *    réglée à 0 % d'opacité perdrait sa profondeur avec sa couleur. Le champ
 *    ignore déjà l'alpha d'une bande (`chunkfield` cuit 0), on fait pareil.
 * 3. OPACITÉ — un mesh de GLISSEMENT porte son opacité en direct
 *    (`mesh.alpha`), les autres passent par l'AlphaFilter. C'est un ARBITRAGE
 *    (décision de la boucle, 2026-08-02) : un filtre rend son sujet dans une
 *    RenderTexture SANS tampon de profondeur, où le depth test réussit
 *    toujours — le trou d'un surligneur gommé serait donc perdu pendant tout
 *    le geste. En direct, il est conservé, au prix d'un léger
 *    auto-assombrissement aux auto-croisements du trait (leçon n°60) PENDANT
 *    le geste seulement : au lâcher, le champ reprend et déduplique.
 *    ⚠️ ASYMÉTRIE VOULUE avec l'APERÇU DE DÉCOUPE (`buildPreviewHost`), qui
 *    GARDE son filtre : ses tronçons se chevauchent généreusement aux coupes,
 *    donc un alpha par tronçon y raviverait la n°60 en PERMANENCE, tout le
 *    temps d'une sélection. Le spectre translucide de l'aperçu reste le mur
 *    nommé du dossier de gate, inchangé.
 *
 * Pas de paramètre de couleur : les cinq sites veulent la même expression
 * (`selTint ?? color`) — une bande de gomme n'est jamais teintée, donc son
 * `selTint` est toujours nul et l'expression rend son `color`. Un paramètre
 * serait exactement la divergence que cette porte supprime.
 */
function poserMeshDeTrait(s: StrokeRec, geo: StrokeGeometry): void {
  const masque = s.dragging && s.erase
  /**
   * ⚠️ LA PROFONDEUR, ET C'EST LE PIÈGE LE PLUS PROBABLE DE LA PHASE 1 (mur n°4
   * de `docs/zoom-profond.md`). Un mesh individuel qui n'écrit pas la profondeur
   * du trait sort du jeu de la gomme : les bandes de gomme sculptent le depth,
   * et un trait ré-ancré qui l'ignore REVIENDRAIT sous son propre trou. La
   * loupe prend donc exactement la même voie que le glissement — le seul
   * précédent éprouvé de « ce trait quitte le champ mais reste dans le jeu ».
   */
  const horsChamp = s.dragging || s.loupe
  s.mesh = meshFromGeo(
    geo,
    s.selTint ?? s.color,
    s.order,
    s,
    horsChamp ? Chunk.depthFor(s.order) : null,
    masque,
  )
  if (masque) s.mesh.alpha = 1
  else if (horsChamp) s.mesh.alpha = s.alpha
  else if (s.alpha < 1) s.mesh.filters = [alphaFilterFor(s.alpha)]
  s.tessAtZoom = camera.zoom
  /**
   * L'ÉTENDUE MESURÉE À LA POSE (T3) — rangée ICI parce que c'est LA PORTE :
   * les trois sites qui tessèlent une loupe (`mountStroke`, `retessVisible`,
   * `recalerLoupe`) passent tous par `poserMeshDeTrait`, et un quatrième qui
   * naîtrait y passerait aussi (leçon n°66). La ranger sur `StrokeRec` aurait
   * coûté un champ aux cent mille traits du semis pour une poignée de loupes —
   * même raison que l'ancre elle-même.
   *
   * Le test lit `s.loupe` AVANT la Map : sur le chemin du trait ordinaire, ce
   * diff coûte une lecture de booléen faux.
   */
  if (s.loupe) {
    const anc = ancresLoupe.get(s)
    if (anc !== undefined) anc.etendue = geo.etendue
  }
  ;(masque ? stack.dragEraseHostFor(s.layerId) : stack.meshHostFor(s.layerId)).addChild(s.mesh)
  layoutStroke(s)
}

/**
 * `echelle` (7.6) — l'échelle à laquelle le trait sera VU, en px par unité
 * monde. C'est `camera.zoom` pour tout ce qui va à l'écran, et l'échelle du
 * CADRE pour l'export vectoriel, qui n'a pas de caméra. Un paramètre plutôt
 * qu'un second constructeur d'options : la leçon n°66 dit ce que coûte un
 * drapeau de géométrie posé dans un constructeur sur deux — l'export
 * retrouverait, tout seul, l'arrondi que la T20 a supprimé.
 */
function tessOptionsFor(s: StrokeRec, echelle = camera.zoom): BrushOptions {
  let mult = 1
  let detail = Math.min(Math.max(echelle / s.drawZoom, 1), 1e6)
  if (s.thicknessLocked) {
    mult = s.drawZoom / echelle
    // `!(mult >= 1e-9)` et non `mult < 1e-9` : la première forme attrape AUSSI
    // NaN, que deux comparaisons `<`/`>` laissent passer intactes (il se
    // propagerait ensuite jusqu'à des sommets NaN, sans la moindre erreur).
    if (!(mult >= 1e-9)) mult = 1e-9
    else if (mult > 1e9) mult = 1e9
    detail = 1 // épaisseur constante à l'écran : finesse de base suffit
  }
  // THICKNESS LOCK : le facteur passe par `radiusScale`, PAS par `size`.
  // `size` n'est pas qu'un facteur de rayon — il sert aussi de seuil à
  // perfect-freehand (saut de longueur minimale) et de dénominateur à la
  // récurrence de pression simulée. Le mettre à l'échelle déplaçait donc la
  // ligne centrale et changeait la pression avec le zoom : le verrou était
  // faux hors du zoom de dessin (mesuré 11 % d'écart de largeur à ×2, 26 % à
  // ×10). Appliqué en fin de calcul du rayon, le facteur fait exactement ce
  // que le verrou promet — épaisseur constante à l'écran — et les deux
  // chemins (normal et rayon baké) coïncident au demi-ulp près.
  // `netCut` (T20) : le tranchage NET des bouts coupés, réservé à l'encre OPAQUE
  // (cf. `BrushOptions.netCut` — sur du translucide il coûte une couture claire
  // à la jonction, mur n°4). Décision de RENDU, dérivée de l'opacité du trait :
  // elle n'a rien à faire dans `s.brush`, qui est persisté. Les bandes de gomme
  // naissent à `alpha = 1` (`brushParams`), donc leurs bouts coupés se tranchent
  // comme l'encre opaque — cohérent : une gomme est opaque par nature, et sa
  // géométrie ne sert qu'à sculpter la profondeur.
  return { ...s.brush, minRadius: 0.35, detail, radiusScale: mult, netCut: s.alpha >= 1 }
}

/**
 * LES OPTIONS DE TESSELLATION DU MESH À L'ÉCRAN — celles de `tessOptionsFor`,
 * plus l'ANCRE de la loupe quand le trait en porte une.
 *
 * ⚠️ POURQUOI PAS DANS `tessOptionsFor` DIRECTEMENT, alors que ce serait un site
 * de moins. Parce que ses douze appelants ne vont pas tous à l'écran : l'export
 * SVG (`centerlineFor(s.points, tessOptionsFor(s, echelle))`), la vignette et le
 * bake y passent aussi. Un décalage d'ancre y entrerait comme un DÉPLACEMENT
 * — un SVG exporté pendant que la loupe est active sortirait translaté de
 * plusieurs millions de px. L'ancre est une décision du RENDU À L'ÉCRAN, et
 * cette fonction est exactement la frontière de ce rendu-là.
 *
 * UNE seule dérivation, deux appelants (`mountStroke` et `retessVisible`) : la
 * forme de `poserMeshDeTrait`, la porte qui empêche deux jumeaux de diverger
 * (leçon n°66). Sans loupe, elle rend l'objet de `tessOptionsFor` TEL QUEL —
 * pas une copie, pas un champ de plus : le court-circuit est l'identité.
 */
function optionsEcran(s: StrokeRec): BrushOptions {
  const o = tessOptionsFor(s)
  const a = ancresLoupe.get(s)
  if (!s.loupe || a === undefined) return o
  // px de DESSIN, repère du trait : la même unité que `s.points`, et la seule
  // que `BrushOptions.originShift` accepte (leçon n°50 — l'ancre est en MONDE,
  // le décalage en DESSIN, et c'est ici que la conversion a lieu, une fois).
  const dx = (a.x - s.originX) * s.drawZoom
  const dy = (a.y - s.originY) * s.drawZoom
  if (!clipFenetreActif) return { ...o, originShift: [dx, dy] }
  /**
   * ═══ T3 — LA FENÊTRE, POSÉE ICI ET NULLE PART AILLEURS ═══
   *
   * Un CARRÉ de `M` écrans de côté centré sur l'ANCRE — pas sur la caméra, et
   * c'est le point qui rend la tranche stable : centrée sur la caméra, la
   * fenêtre bougerait à chaque frame de pan et re-tessellerait à chaque frame
   * (leçon n°33, le livelock que le budget de temps masque). Centrée sur
   * l'ancre, elle ne bouge QUE quand l'ancre bouge, c'est-à-dire par pas de
   * grille dyadique — le mécanisme que T4 a déjà mesuré.
   *
   * CARRÉ, et non le rectangle de la vue : sous rotation l'AABB de la vue
   * penchée grandit jusqu'à ×1,41, et le côté le plus long est le seul qui
   * borne dans toutes les orientations (mur n°6 de `refreshVisible`). Le prix
   * est nul — la fenêtre est déjà 16 fois trop grande — et l'alternative aurait
   * été un débord de fenêtre à 45°, donc de l'encre absente en biais.
   *
   * ⚠️ Le passage MONDE → DESSIN est le MÊME que celui d'`originShift`, à la
   * ligne au-dessus, et c'est ce qui garantit que la fenêtre et le décalage
   * parlent du même point (leçon n°50 ; les dissocier clipperait à côté).
   */
  const demiMonde = (LOUPE_FENETRE_M * Math.max(camera.viewW, camera.viewH)) / camera.zoom / 2
  a.fx0 = a.x - demiMonde
  a.fy0 = a.y - demiMonde
  a.fx1 = a.x + demiMonde
  a.fy1 = a.y + demiMonde
  const demiDessin = demiMonde * s.drawZoom
  return {
    ...o,
    originShift: [dx, dy],
    fenetre: [dx - demiDessin, dy - demiDessin, dx + demiDessin, dy + demiDessin],
  }
}

function layoutStroke(s: StrokeRec): void {
  if (!s.mesh) return
  // Pendant un geste de transformation, un trait sélectionné suit la MATRICE
  // (position + rotation + échelle du mesh Pixi — pas de re-tessellation par
  // frame). `activeXform` null hors geste = ce test court-circuite aussitôt.
  if (activeXform && selected.has(s)) {
    layoutStrokeXform(s, activeXform)
    return
  }
  // LA VUE DU NŒUD DU TRAIT (phase 2, T2b) — et pas la caméra. Un trait est
  // rendu dans les unités de SON nœud ; `poserVue` recopie simplement la pose
  // quand c'est celui de la caméra, ce qui est le cas courant (on dessine là où
  // l'on regarde) et **tout le temps** tant que rien n'est né en profondeur.
  //
  // `false` = nœud inconnu. On ne pose PAS le mesh : le laisser où il est vaut
  // mieux que le poser à la racine, qui l'afficherait à un endroit faux avec
  // l'aplomb d'un calcul juste (n°64).
  if (!camera.poserVue(s.nd ?? 0)) return
  const sc = camera.vueZoom / s.drawZoom
  // L'ANCRE DU MESH — l'origine du trait, ou le point de ré-ancrage quand il
  // porte une loupe. Les deux sont en MONDE et passent par la même conversion :
  // c'est ce qui garantit que la géométrie décalée (`optionsEcran`) et la
  // position qui la porte parlent du MÊME point. Les dissocier remettrait le
  // trait à des millions de px de sa place, sans une erreur.
  const ancX = ancreX(s)
  const ancY = ancreY(s)
  const dxv = ancX - camera.vueX
  const dyv = ancY - camera.vueY
  const zv = camera.vueZoom
  // La MÊME expression que `camera.worldToScreenX/Y`, opérande pour opérande :
  // à la racine les deux rendent le même bit, et c'est ce qui rend la
  // conversion de ce site invisible tant que tout le document y vit.
  const sx = dxv * zv * camera.cosA - dyv * zv * camera.sinA + camera.viewW / 2
  const sy = dxv * zv * camera.sinA + dyv * zv * camera.cosA + camera.viewH / 2
  s.mesh.position.set(sx, sy)
  s.mesh.scale.set(sc)
  // Les points d'un trait sont dans un repère aligné sur le MONDE (la
  // dérotation de la finalisation s'en charge) : c'est donc ici, et une seule
  // fois par trait, que l'angle du canevas s'applique. `= 0` était déjà écrit
  // en clair pour effacer le reste d'un geste de transformation — la ligne
  // change de valeur, pas de rôle.
  s.mesh.rotation = camera.angle
}

/**
 * ═══════════ LA LOUPE — le ré-ancrage du zoom profond (phase 1, T2) ═══════════
 *
 * `docs/zoom-profond.md` §2.3 : quand un trait VISIBLE est rendu depuis une
 * ancre trop lointaine, sa géométrie f32 se disloque (`erreur ≈ magnitude ×
 * 2⁻²⁴`). Il SORT alors du champ de chunks et vit sur un mesh individuel
 * tessellé avec `originShift`, ancré sur un point proche de la caméra.
 *
 * ⚠️ DÉCLARÉ ICI, AU-DESSUS DE `tools.install`, et ce n'est pas décoratif :
 * `clearSelection` et les sorties de geste appellent `retirerLoupes`, donc ces
 * trois liaisons sont lues depuis le couloir de la leçon n°11 (trois récidives
 * sur ce couloir ; la quatrième serait de la négligence).
 *
 * L'ANCRE VIT ICI ET PAS SUR `StrokeRec` : une poignée de traits sont ré-ancrés
 * à la fois, alors qu'un champ de plus pèserait sur les cent mille du semis.
 * `StrokeRec` ne porte que le booléen, qui est déjà la forme de `dragging`.
 */
/**
 * L'entrée porte l'ANCRE (`x`, `y`, en MONDE) et, depuis T3, la FENÊTRE DE CLIP
 * qui a réellement servi (`fx0`…`fy1`, en MONDE) plus l'ÉTENDUE que la
 * tessellation a émise (`etendue`, en px de DESSIN ; `-1` = non mesurée).
 *
 * ⚠️ La fenêtre est RANGÉE, pas re-dérivée, et c'est la garde : re-calculer
 * « la fenêtre qu'on aurait posée » depuis la caméra COURANTE ne dirait rien de
 * ce que le mesh CONTIENT — c'est exactement l'erreur que `precisionEcran()`
 * faisait avant le constat n°23 (mesurer l'intention au lieu de la pose).
 * Comparer la vue à la fenêtre RANGÉE est la seule question qui compte : « ce
 * qui est à l'écran est-il dans ce que ce mesh porte ? »
 */
const ancresLoupe = new Map<
  StrokeRec,
  {
    x: number
    y: number
    fx0: number
    fy0: number
    fx1: number
    fy1: number
    etendue: number
    /**
     * LE ZOOM AUQUEL LE CLIP A RENDU UNE GÉOMÉTRIE VIDE — `-1` quand la loupe
     * porte du mesh (le cas de tous les jours).
     *
     * Il existe pour une raison précise et mesurable : sans lui, une loupe dont
     * la fenêtre ne contient rien serait remise en file de montage à CHAQUE
     * frame (la file lit `!!s.mesh`), c'est-à-dire une tessellation complète du
     * trait par frame — le livelock de la leçon n°33, et il est d'autant plus
     * probable que le zoom est profond : la requête quadtree répond sur des
     * BBOX, et au fond du zoom la plupart des bbox qui croisent la vue
     * appartiennent à des traits qui ne la traversent pas.
     *
     * Il porte un ZOOM et pas un booléen parce que le verdict « vide » a une
     * DATE : au dézoom la fenêtre grandit et le trait peut y rentrer. Le seuil
     * de péremption est celui de `retessVisible` (0,3 en log, soit ×1,35), et
     * c'est le même pour la raison qui l'a fixé là — en deçà, la géométrie
     * n'aurait de toute façon pas été refaite.
     */
    videZoom: number
  }
>()
/**
 * SEUILS D'ENTRÉE ET DE SORTIE, en px ÉCRAN — `A = max(|ancre − cam|) × zoom`,
 * la distance ancre→caméra ramenée à l'écran (§2.4). L'unité des deux membres
 * est la même et c'est la seule qui vaille : ni `detail` ni `tessDetail` n'y
 * entrent (ils sont relatifs à des échelles différentes, leçon n°50).
 *
 * ══ D'OÙ VIENNENT CES DEUX NOMBRES (tranche T4) ══
 *
 * `A_HAUT` **est la seule constante de ce couple qui décrive une TOLÉRANCE**, et
 * elle se lit par la loi du §1.3 : `erreur_écran = A × 2⁻²⁴`. À 8,4·10⁵, cette
 * erreur vaut **0,05 px**. C'est la valeur du dossier, et T4 la SOUMET à un
 * balayage sur quatre décades (`?loupeHaut=`) dont la table est au rapport : on
 * garde le plus GRAND seuil dont l'erreur pire mesurée au bord reste sous
 * 0,02 px — deux fois la résolution de l'instrument sous-pixel, parce qu'un
 * seuil sous sa propre résolution est un seuil qu'on ne sait pas vérifier
 * (leçon n°119) — et qui ne pose AUCUNE loupe au zoom ordinaire.
 *
 * `A_BAS` **ne décrit aucune tolérance** : la sortie n'est pas une question de
 * précision (rentrer au champ ne PEUT que dégrader), c'est une question de
 * BATTEMENT. Le rapport entre les deux seuils est l'hystérésis :
 *
 *   ratio = A_HAUT / A_BAS = 8,4
 *
 * ⚠️ **T4 A PROPOSÉ DE L'ÉLARGIR À 84, ET SA PROPRE MESURE L'A REFUSÉ.**
 * L'argument était bon sur le papier (relâcher tard ne coûte rien — un mesh
 * individuel vaut ×0,87 du champ, mesuré au banc T2 à 24 loupes), mais le banc
 * ne montre AUCUNE différence : au seuil, 20 allers-retours de molette (×1,3)
 * puis 10 sauts de ×10 rendent **0 prise et 0 rendu à ×8,4 comme à ×84**. Ce
 * qu'on croyait acheter n'existait pas.
 *
 * La raison est mesurable : le facteur de zoom PAR FRAME d'un geste réel ne
 * dépasse pas ~1,5 (la molette vaut ×1,3, le pincement est continu), soit très
 * loin dans une bande de 8,4. La traverser demande un saut DISCRET de plus de
 * ×8, et aucun chemin d'entrée du produit n'en produit. La valeur reste donc
 * celle de T2 — non par prudence, mais parce que la mesure ne distingue pas.
 *
 * ⚠️ **LE CYCLE DE LA LEÇON n°33, DÉROULÉ AVEC CES VALEURS** (« après
 * convergence + 1 zoom, ça se stabilise ou ça repart ? »), et chaque étape est
 * relevée au banc (cas du battement, compteurs `poses`/`rendus`/`retess`) :
 *  - convergence : trait ré-ancré sur `P₀`, `A_champ` juste au-dessus de
 *    8,4·10⁵, aucun travail par frame ;
 *  - +1 cran (×1,3) : `A_champ` → 1,1·10⁶ ; `g` ne change pas (dyadique,
 *    ×1,3 < ×2) donc `P` ne change pas ; **aucune re-tessellation** ;
 *  - −1 cran : `A_champ` → 6,5·10⁵, **toujours au-dessus de `A_BAS` = 10⁵** :
 *    la loupe reste. Mesuré : 20 allers-retours de molette au seuil = 0 prise,
 *    0 rendu, 0 re-tess ;
 *  - saut de ×10 : `g` double (ou est divisé), `P` bouge d'un pas — **une**
 *    re-tessellation, jamais deux, le nouveau `P` étant point fixe de sa
 *    grille. Mesuré : 10 sauts = 10 re-tess, 0 prise, 0 rendu ; c'est le prix
 *    de la grille, pas un battement ;
 *  - dézoom continu : `A_champ` finit sous 10⁵ et le trait rentre au champ —
 *    où il n'est plus candidat. **Stable dans les deux sens.**
 *
 * ⚠️ Les deux se laissent REMPLACER PAR L'URL (`?loupeHaut=`, `?loupeBas=`), et
 * c'est le levier du BALAYAGE : un seuil qui ne peut pas être bougé ne peut pas
 * être encadré par son propre A/B (leçon n°107). Hors banc, personne ne les
 * écrit — même idiome que `?reancrage=0`.
 */
const LOUPE_A_HAUT = nombreDUrl('loupeHaut', 8.4e5)
const LOUPE_A_BAS = nombreDUrl('loupeBas', 1.0e5)
/**
 * ═══════════ T3 — LA FENÊTRE DU CLIP AU VISIBLE, EN ÉCRANS ═══════════
 *
 * `M` = largeur de la fenêtre tessellée, en largeurs d'écran. La géométrie d'un
 * trait sous loupe est l'intersection EXACTE de sa géométrie complète avec un
 * carré de `M` écrans de côté, centré sur l'ANCRE de la loupe.
 *
 * ⚠️ **`M` NE SE CHOISIT PAS SUR LA PRÉCISION**, et c'est le cadeau de la mesure
 * du constat n°23 : le rendu casse vers 1e15 px d'ÉTENDUE ÉCRAN, or une
 * géométrie clippée mesure `M × 1 200 px` — même `M = 1e8` resterait SEPT ordres
 * de grandeur sous le mur. `M` est donc un réglage de CONFORT (coût de la
 * géométrie retenue), pas un compromis de justesse.
 *
 * ⚠️ **ET IL NE COMMANDE AUCUN RÉ-ANCRAGE, contrairement à ce que la conception
 * annonçait.** Le § 1.1 de la conception T3 prévoyait un SECOND déclencheur
 * (« la géométrie clippée est vide au premier écran de pan ») et donc une
 * re-tessellation tous les `(M−1)/2` écrans. C'est faux SUR CE CODE, parce que
 * T4 y a déjà mis la grille dyadique : l'ancre `P = round(cam/g)·g` avec
 * `g ∈ [fenêtre, 2·fenêtre)` garantit `|cam − P| ≤ g/2 < 1 écran`, donc la
 * caméra ne quitte JAMAIS le cœur d'une fenêtre de 16 écrans centrée sur `P`,
 * et le ré-ancrage d'ancre — qui existait avant T3 — arrive TOUJOURS le
 * premier. Le clip n'ajoute donc aucune re-tessellation : il en retire du
 * travail. Ce n'est pas un raisonnement qu'on croit sur parole : `retessFenetre`
 * compte les fois où la garde ci-dessous a dû forcer la main, et le banc
 * l'assert à zéro sur un balayage de pan.
 *
 * Valeur : 16 écrans. Ce qui la tient est un plancher THÉORIQUE, et sa
 * dérivation tombe juste : la caméra est à `g/2 < 1 écran` de l'ancre, la vue en
 * occupe un demi de plus, et le cœur sûr retire 1 écran de chaque côté, d'où
 * `M/2 > 1 + 0,5 + 1`, soit **M > 5**. La marge se lit par rapport à SA
 * référence, et il y en a deux (leçon n°119) : **×3,2 sur le plancher théorique
 * 5**, **×2 sur le premier dyadique qui le franchit, 8**. Couverture en COÛT par
 * le cas `M` de `bancs/banc-zoom-profond.mjs` — la marge est achetée pour rien,
 * et c'est le point ; en revanche **aucune mesure ne DÉPARTAGE 8 de 16 à ce
 * jour** : le balayage ne sépare que 4 de 8. Remplaçable par `?fenetreM=`
 * (leçon n°107 : un seuil qu'on ne peut pas bouger ne peut pas être encadré par
 * son propre A/B).
 */
const LOUPE_FENETRE_M = nombreDUrl('fenetreM', 16)
/**
 * LE CLIP DÉSARMÉ — `?fenetre=0`. La loupe garde son ancre, sa grille et ses
 * seuils, et ne clippe RIEN : c'est la contre-preuve n°3 du dossier (« ré-ancrer
 * SANS clipper »), celle qui montre que la profondeur ne vient pas du ré-ancrage
 * seul. Elle DOIT retomber au mur mesuré du constat n°23. Même idiome que
 * `?reancrage=0`, et pour la même raison : un correctif qu'on ne peut pas
 * éteindre ne peut pas être attribué.
 */
const clipFenetreActif = new URLSearchParams(location.search).get('fenetre') !== '0'
/**
 * PLAFOND DUR du nombre de loupes simultanées (§2.3, même idiome que
 * `pendingSplits`). Au-delà, on n'en ré-ancre AUCUNE de plus : l'ancien rendu
 * reste, dégradé mais présent — jamais d'écran vide. Le dépassement se DIT
 * (`__encre.reancrage().plafondAtteint`), il ne se subit pas en silence.
 *
 * 24 : à ratio ≥ 10^5 la fenêtre couvre moins de 10⁻² px de dessin, et les
 * traits qui la recouvrent physiquement se comptent sur une main (mesuré au
 * dossier : 30 traits dans la vue à 10^0 sur `?seed=8000`, 0 dès 10^1 hors zone
 * d'encre). Le plafond n'est donc pas un budget, c'est un garde-fou.
 */
const LOUPE_MAX = 24
/** Compteurs de la sonde `__encre.reancrage()` — un livelock est MASQUÉ par le
 * budget de temps (leçon n°33) : seul un compteur le dénonce. */
let loupeRetess = 0
/**
 * RE-TESSELLATIONS FORCÉES PAR LA FENÊTRE (T3) — **et surtout pas confondues
 * avec `loupeRetess`**, qui compte celles de l'ANCRE.
 *
 * Un compteur unique dirait « 12 » sans dire lequel des deux mécanismes bat, et
 * un livelock de la fenêtre se lirait comme un livelock de l'ancre : on
 * corrigerait le mauvais. Deux causes, deux compteurs — la forme que la leçon
 * n°33 exige d'une sonde qui doit DÉNONCER.
 *
 * Sa valeur attendue est ZÉRO, à tous les paliers et sur tout balayage de pan :
 * la grille d'ancre bouge toujours avant la fenêtre (cf. `LOUPE_FENETRE_M`).
 * Ce zéro-là est une MESURE, pas une promesse.
 */
let loupeRetessFenetre = 0
/**
 * COMBIEN DE FOIS LE CLIP A RENDU UNE GÉOMÉTRIE VIDE (T3) — « ce trait ne
 * traverse pas la fenêtre ».
 *
 * ⚠️ IL EXISTE PARCE QUE LE DÉFAUT QUE LA GARDE A TROUVÉ ÉTAIT INVISIBLE. Une
 * loupe vide remise en file à chaque frame ne fige rien (la file est budgétée),
 * ne rougit aucun cas, et `retessFenetre` — le compteur qu'on croyait suffisant
 * — reste à ZÉRO pendant que ça tourne : la boucle passe par `mountStroke`, pas
 * par la garde de couverture. Sans ce compteur-ci, le même défaut reviendrait
 * par la même porte sans qu'aucun instrument ne le dise (leçon n°33 : un
 * livelock est masqué par le budget de temps ; seul un compteur le dénonce).
 *
 * Ce n'est PAS une anomalie en soi : au fond du zoom, la requête répond sur des
 * BBOX, et la plupart des bbox qui croisent la vue appartiennent à des traits
 * qui ne la traversent pas. Un compte STABLE est sain ; un compte qui monte
 * frame après frame est la boucle.
 */
let loupeVides = 0
let loupePlafond = false
/**
 * LE PIRE `A` DU RENDU COURANT, en px écran, et D'OÙ IL VIENT (T4) — la matière
 * de `precisionEcran()` et de la ligne de HUD.
 *
 * ⚠️ **IL SE CALCULE DANS `refreshVisible`, JAMAIS DANS LE TICKER**, et c'est un
 * point de coût, pas de style : le tenir à jour demande de parcourir les traits
 * visibles, ce que `refreshVisible` fait DÉJÀ (et où `A` est déjà calculé pour
 * le déclencheur). Le ticker, lui, n'en lit qu'un nombre — deux lectures par
 * frame, overlay ouvert ou fermé.
 *
 * `loupePireSource` vaut `1` quand le pire vient d'un trait SOUS LOUPE et `0`
 * quand il vient du champ. Un entier et pas une chaîne, pour la raison que
 * `debug.ts` écrit déjà à propos de `gesture` : ce champ se construit à chaque
 * frame et le formatage ne doit rien allouer dans le ticker.
 */
let loupePireA = 0
let loupePireSource = 0
/**
 * LE SECOND TERME DE LA PRÉCISION D'ÉCRAN — L'ÉTENDUE (constat n°23, § 5a).
 *
 * `precisionEcran()` ne publiait que `A × 2⁻²⁴`, c'est-à-dire l'erreur due à la
 * TRANSLATION du mesh. Elle est aveugle à ce que le mesh CONTIENT — et c'est par
 * là que le rendu meurt : la géométrie d'un trait sous loupe couvre le trait
 * ENTIER en unités de dessin, donc le GPU multiplie des coordonnées locales de
 * cette taille par l'échelle du nœud.
 *
 * Ce que ça a coûté, en clair : au zoom de Reda la sonde annonçait `4,1e-5 px`
 * — « parfait » — pendant que l'écran ne montrait PLUS D'ENCRE DU TOUT. Un
 * indicateur qui certifie le parfait au pire de sa quantification est
 * exactement la leçon n°43.
 *
 * La loi complète est donc `max(A, étendue_écran) × 2⁻²⁴`, et les DEUX termes
 * sont publiés séparément : leur RAPPORT dit ce que le clip au visible (T3) a
 * à gagner, et un seul nombre agrégé ne le dirait pas.
 *
 * ⚠️ Comme `aChamp`, c'est une SOUS-ESTIMATION pour un trait resté au champ :
 * l'ancre lue est celle du TRAIT, quand le mesh de chunk porte celle de sa
 * CELLULE, plus loin. Le terme réel est donc au moins celui-ci — jamais moins.
 */
let loupePireEtendue = 0
/**
 * COMBIEN DE TRAITS LA DERNIÈRE REQUÊTE A PESÉS — sans lui, `pireA = 0` est
 * ambigu : « rien n'est mal placé » et « rien n'a été regardé » s'écrivent du
 * même zéro. C'est le défaut que la leçon n°43 nomme, et il s'est présenté au
 * banc (une plongée où le trait était sorti de la fenêtre publiait 0,00 px de
 * la même façon qu'une pose parfaite).
 */
let loupeVus = 0
/**
 * PRISES ET RENDUS CUMULÉS (T4) — **et ils ne font pas double emploi avec
 * `loupeRetess`** : celui-ci ne compte que les RÉ-ANCRAGES d'une loupe déjà
 * posée. Un battement au seuil ne re-tessèle rien de ce compte-là : il PREND et
 * REND, encore et encore, et chaque prise paie une tessellation entière.
 *
 * Mesuré au banc T4 : un aller-retour de molette à bande nulle rendait
 * `retess = 0` pendant que le mécanisme battait — le compteur de T2 regardait à
 * côté. C'est la leçon n°33 au second degré : le compteur qui dénonce doit
 * compter le travail RÉEL, pas celui qu'on avait prévu de faire.
 */
let loupePoses = 0
let loupeRendus = 0

/**
 * L'ANCRE MONDE D'UN TRAIT — son origine, ou son point de ré-ancrage s'il porte
 * une loupe. **UNE seule dérivation, QUATRE consommateurs** : la géométrie
 * (`optionsEcran`), la position du mesh (`layoutStroke`), le repère du GRAIN
 * (`meshFromGeo` et le rebasage d'origine flottante), et le déclencheur
 * (`aEcran`). Les laisser lire `s.originX` chacun de son côté, c'est exactement
 * la forme que la leçon n°66 punit — et ici le prix serait visible à l'œil : le
 * grain glisserait sous l'encre, ou le trait atterrirait à des millions de px.
 */
function ancreX(s: StrokeRec): number {
  const a = ancresLoupe.get(s)
  return a === undefined ? s.originX : a.x
}
function ancreY(s: StrokeRec): number {
  const a = ancresLoupe.get(s)
  return a === undefined ? s.originY : a.y
}

const selected = new Set<StrokeRec>()
/**
 * PILE SOUS LE CURSEUR (vague 6, T3) — mémo du « Select Behind » : le point
 * MONDE du dernier clic-sélection et le RANG qui y a été servi. Un ⌘clic au
 * même point descend d'un cran, un clic simple ailleurs repart du dessus.
 *
 * Mémorisé en MONDE et non en px écran : entre deux clics la caméra peut avoir
 * pané ou zoomé, et « le même point » n'a de sens que dans le référentiel du
 * document (leçons n°46/57 — une sonde se re-dérive du monde, jamais de px
 * écran mémorisés). Le rang seul ne suffirait pas : la pile est RECALCULÉE à
 * chaque clic et le rang y est ramené modulo son effectif, si bien qu'un trait
 * supprimé entre deux clics fait tourner le cycle au lieu de le casser.
 *
 * Déclaré ICI, au-dessus de `tools.install`, parce que `clearSelection` le
 * remet à `null` — c'est le couloir de la leçon n°11 (trois récidives).
 */
let pileClic: { wx: number; wy: number; rang: number } | null = null
/** Tolérance de visée du CLIC, en px ÉCRAN — la même que la marge « intérieur
 * de la sélection » du déplacement, pour que viser veuille dire la même chose
 * partout. `strokeHitAt` y ajoute la demi-épaisseur du trait : on attrape donc
 * un gros trait sur toute sa largeur, et un trait fin sans avoir à être au
 * pixel. Elle sert aussi de rayon au « même point » du cycle ci-dessus. */
const CLICK_TOL_PX = 8
/**
 * AUTOMATIC (vague 6, T6) — l'état du geste « poser sur un trait, glisser pour
 * régler le seuil ».
 *
 * Déclaré ICI, au-dessus de `tools.install`, parce que `clearSelection` appelle
 * `finAutoGeste` : c'est le couloir de la leçon n°11 (trois récidives), que le
 * typecheck ne voit pas.
 *
 * Le seuil SURVIT au geste (comme le mode lui-même) : on règle une fois puis on
 * désigne plusieurs traits de référence à la suite. Il n'est donc pas remis à
 * son défaut par la fin du geste — c'est un RÉGLAGE, pas un état de geste.
 *
 * Les CANDIDATS, eux, sont de l'état de geste pur. Ils sont rangés par SEAUX
 * D'ENTIER et non triés : le seuil affiché est un entier de pour-cent, et
 * `ceil(d) <= seuil ⟺ d <= seuil` quand `seuil` est entier — l'égalité est
 * EXACTE, ce n'est pas une approximation par quantification. Un tri coûterait
 * `n log n` au POSÉ (~100 000 traits sur le banc dense) là où le rangement par
 * seau coûte `n`, et le réglage au glissement ne repaie ensuite que les traits
 * qui CHANGENT d'état (`autoPris` = indice du dernier seau pris).
 */
const AUTO_SEUIL_MAX = 100
/** Défaut du seuil, en % de distance de couleur. 15 % laisse passer les
 * variations d'une même encre (dynamique de couleur de la vague 5, quantifiée à
 * 5 bits/canal = jusqu'à ~3,5 % d'écart) sans confondre deux pastilles de la
 * palette, dont la plus proche paire est à 21,5 %. */
let autoSeuil = 15
/** px ÉCRAN à parcourir pour un point de pourcentage. 4 px/% = la course
 * complète 0→100 en 400 px, soit un tiers d'écran : réglable d'un geste, et
 * assez lent pour qu'un point de % se vise. */
const AUTO_PX_PAR_PCT = 4
/** Trait de RÉFÉRENCE du geste en cours (`null` = le posé n'a rien désigné). */
let autoRef: StrokeRec | null = null
/** Seaux `0..AUTO_SEUIL_MAX` : `autoSeaux[k]` = les traits de la portée dont la
 * distance à la référence a `ceil(d) === k`. Reconstruits à CHAQUE posé. */
let autoSeaux: StrokeRec[][] = []
/** Nombre de seaux déjà PRIS (donc `autoSeuil + 1` en régime établi). Sert de
 * curseur au réglage incrémental — jamais recalculé depuis zéro. */
let autoPris = 0
/** Seuil au POSÉ, origine du glissement (le réglage est relatif, pas absolu :
 * la pointe ne saute pas à sa position d'écran). */
let autoSeuilBase = 0
/** Ancre ÉCRAN de la bulle de lecture, figée au posé. La caméra est GELÉE
 * pendant un geste (`camera.update` sous `!lassoActive`), donc cette ancre reste
 * juste tout le geste et la bulle ne se réécrit qu'au changement de valeur —
 * une écriture DOM par point de %, jamais une par `pointermove`. */
let autoAncreX = 0
let autoAncreY = 0
/**
 * BOOLÉENS DE SÉLECTION (vague 6, T7) — l'opération ARMÉE pour le prochain
 * geste, et le mémo de la sélection d'AVANT lui.
 *
 * Déclarés ICI, au-dessus de `tools.install`, par la même précaution que tout
 * ce qui l'entoure (leçon n°11) : le jour où l'un d'eux entre dans
 * `clearSelection`, la zone morte serait déjà payée.
 *
 * ⚠️ `selBool` n'est PAS remis à zéro par `clearSelection`, et c'est
 * structurel : `selectByLasso` commence par elle, donc un désarmement placé là
 * effacerait l'opération AVANT qu'elle ait pu s'appliquer. Ses sorties sont
 * donc nommées une à une — fin de geste (chemin refermé), Échap,
 * `abortGestures` —, et l'indicateur suit à chaque fois.
 *
 * Cette liste ne contient PAS le changement d'outil, et cette survie-là est
 * inoffensive — la raison est à garder écrite, sinon elle se re-dérive à chaque
 * relecture : l'armement ne peut être CONSOMMÉ que par un geste de sélection,
 * qui exige l'outil de sélection, qui fait réapparaître la barre avec sa classe
 * `actif` intacte. La fenêtre pendant laquelle l'état est invisible est
 * exactement celle pendant laquelle il est INERTE. Ce n'est donc pas un latch
 * sans sortie au sens de la leçon n°71 : il n'y a aucun instant où il agit sans
 * se voir.
 *
 * Le MÉMO garde des RÉFÉRENCES (traits et `ClipRun[]`), jamais des copies : il
 * est pris à CHAQUE posé de geste de sélection, et une conversion en
 * intervalles y coûterait un `bakeRadius` par parent à cheval pour un geste qui
 * ne composera peut-être rien. Les tableaux référencés ne sont jamais mutés en
 * place (`restorePreviewParent` retire l'entrée de la table, il ne touche pas
 * au contenu) — la conversion n'a lieu qu'au moment où une composition a
 * réellement lieu.
 */
let selBool: 'add' | 'remove' | 'inter' | null = null
interface SelMemo {
  entiers: StrokeRec[]
  partiels: Array<[number, ClipRun[]]>
}
let selMemo: SelMemo | null = null
/** Les trois boutons armables, remplis au câblage. Déclaré ici et non à côté du
 * câblage : `syncBoolButtons` peut être appelée par n'importe quelle sortie de
 * geste, et une `const` déclarée en bas du module serait une zone morte pour
 * elle. Vide avant le câblage = elle ne fait rien, ce qui est le bon repli. */
const boolButtons = new Map<'add' | 'remove' | 'inter', HTMLButtonElement>()
/**
 * RÉGLAGES DE SIGNALÉTIQUE DE SÉLECTION (vague 6, T8) — ils décrivent comment
 * une sélection SE MONTRE, jamais ce qu'elle CONTIENT.
 *
 * Ce ne sont pas des réglages de brosse et ils ne vivent donc pas dans `tools` :
 * un trait ne change pas parce qu'on a bougé l'un d'eux. Déclarés ici, au-dessus
 * de `tools.install`, avec le reste de l'état de sélection (leçon n°11).
 *
 * **FEATHER — la divergence, chiffrée AVANT d'écrire une ligne.** En vectoriel
 * il n'existe AUCUN masque raster à flouter : un trait est pris ou il ne l'est
 * pas, et aucun réglage ne rend cette appartenance graduelle. Le Feather de
 * Procreate adoucit le BORD D'UNE RÉGION ; nous n'avons pas de région, nous
 * avons une frontière. Le réglage porte donc sur le RENDU DE LA FRONTIÈRE — un
 * halo dégradé de `selFeather` px écran de part et d'autre — et **jamais sur
 * l'appartenance**. Conséquence à écrire au dossier : un Feather de 30 px ne
 * fait entrer aucun trait de plus dans la sélection, et ne fait sortir personne.
 *
 * `0` = COURT-CIRCUIT, pas « un halo de rayon nul » (leçon n°76) : la branche
 * sort avant toute allocation et le rendu est bit-identique à celui d'avant la
 * tranche. C'est ce qui rend la neutralité démontrable au stash.
 */
let selFeather = 0
/** Rayon maximal du halo, px ÉCRAN. Au-delà le dégradé cesse d'être lisible
 * comme un bord et devient un brouillard sur le dessin. */
const SEL_FEATHER_MAX = 24
/**
 * HACHURES ANIMÉES (T9, « marching ants ») — et l'objection qu'elles posent au
 * projet, réglée ici plutôt que découverte au banc.
 *
 * « Rien par frame » est le dogme, et une animation est PAR DÉFINITION du
 * travail par frame. Trois choses la rendent acceptable, dans cet ordre :
 *
 *  1. **elle ne peut jamais concurrencer le chemin pointeur→pixel.** Une
 *     sélection vivante IMPLIQUE l'outil de sélection (`tools.install` appelle
 *     `clearSelection` dès qu'on en sort), donc aucun trait n'est en cours de
 *     tracé pendant que les fourmis marchent. Le budget de 8,33 ms n'est pas
 *     partagé ;
 *  2. **la phase est QUANTIFIÉE au demi-pixel et entre dans la clef du mémo**
 *     (`lassoDrawn`). Elle ne le fait donc pas thrasher : à 12 px/s, elle change
 *     24 fois par seconde, soit une reconstruction toutes les ~2,5 frames à
 *     60 Hz. Le mémo continue de faire son travail entre deux ;
 *  3. **elle s'éteint**. À `false` la phase vaut 0 CONSTAMMENT, la clef ne bouge
 *     plus et le rendu est bit-identique à celui d'avant la tranche — c'est un
 *     court-circuit, pas une animation réglée à zéro (leçon n°76).
 *
 * Défaut fixé par la MESURE, pas par l'intention : voir le § T9 du dossier.
 */
let selAnts = false
/** Vitesse des fourmis, px ÉCRAN par seconde le long de la frontière. Le motif
 * fait 10 px (`DASH + GAP`), donc un cycle complet dure 0,83 s — assez lent
 * pour ne pas scintiller, assez vif pour se lire comme un mouvement. */
const ANTS_PX_PAR_S = 12
/**
 * La phase des tirets à CET instant, quantifiée au demi-pixel.
 *
 * Fonction PURE du temps, sans état : il n'y a donc aucun compteur à remettre à
 * zéro sur les huit sorties d'une sélection, et aucune façon de laisser
 * l'animation « armée » derrière soi (leçon n°71). Éteinte, elle rend 0 — la
 * même valeur que la constante d'avant la tranche.
 */
function antsPhase(): number {
  if (!selAnts) return 0
  return Math.round(((performance.now() / 1000) * ANTS_PX_PAR_S) % 10 * 2) / 2
}
/**
 * COLOR FILL (T8, toggle Procreate) : la sélection se montre-t-elle par sa
 * TEINTE (la couleur de la T1, défaut) ou par sa seule FRONTIÈRE ?
 *
 * Éteint, `tintSelected` ne pose plus `selTint` : les traits gardent leur
 * couleur et seule la frontière dit ce qui est pris. Utile exactement là où la
 * T1 gêne — juger une couleur pendant qu'elle est sélectionnée.
 *
 * ⚠️ Éteindre le remplissage sur une sélection issue d'un CLIC ou d'un attribut
 * la rend INVISIBLE : ces gestes ne produisent aucune frontière. Le basculement
 * le DIT quand c'est le cas (leçon n°64) plutôt que de laisser un écran muet.
 */
let selFill = true
/**
 * CHEMIN DE SÉLECTION OUVERT (vague 6, T5) — les sommets en px **MONDE**, et le
 * régime des taps.
 *
 * En monde, et pas en px écran comme `lassoPts` : un chemin ouvert SURVIT au
 * relâché, donc la caméra peut paner ou zoomer entre deux segments. Mémorisé à
 * l'écran, il glisserait sur le dessin (leçons n°46/57 — une géométrie qui
 * traverse deux gestes se re-dérive du monde). Le geste EN COURS, lui, reste en
 * écran : c'est le contrat de `lassoPts` et il ne change pas.
 *
 * Un chemin ouvert ne MUTE RIEN : aucune découpe, aucun trait hors du champ,
 * aucun pas d'historique. C'est une géométrie en attente, rien d'autre.
 *
 * CE QU'UN TAP VEUT DIRE dépend du MODE, et de rien d'autre — c'est la seule
 * chose que « une suite de taps » et « un tracé repris » ne partagent pas. En
 * mode **Polygonal** un tap pose un sommet ; en mode **Lasso** il reste le clic
 * de la T3, qui désigne un trait. La première version de cette tranche faisait
 * dépendre l'arbitrage d'un drapeau porté par le chemin (« engagé par
 * l'utilisateur ») : le banc de la T3 a montré ce que ça coûtait — après un
 * simple clic dans le vide, le clic-sélection ne fonctionnait plus jusqu'à
 * Échap. Un onglet de plus, visible et persisté, retire l'ambiguïté au lieu de
 * la cacher.
 *
 * Déclaré ICI, au-dessus de `tools.install`, parce que `clearSelection` le
 * referme (leçon n°11).
 */
let chemin: number[] | null = null
/** La pointe survole le nœud de DÉPART (cercle de fermeture allumé). Dérivé du
 * survol, jamais persistant : il retombe avec le chemin. */
let cheminPres = false
/** SEUL écrivain du chemin, pour que son survol ne puisse pas lui survivre —
 * un anneau allumé sur un chemin fermé serait un indicateur qui ment. */
function setChemin(v: number[] | null): void {
  chemin = v
  cheminPres = false
}
/** Rayon dessiné d'un nœud de chemin, px écran. */
const NODE_R = 7
/** Tolérance pour ATTEINDRE un nœud (fermer sur le départ, reprendre sur le
 * dernier) : le rayon de ce qu'on VOIT, plus la tolérance de visée du clic.
 * L'affordance et le seuil sont donc le MÊME nombre — l'anneau s'allume
 * exactement quand le tap fermerait, ce qui est la seule façon honnête de
 * répondre à « est-ce que je suis assez près ? ». */
const NODE_TOL_PX = NODE_R + CLICK_TOL_PX
/** ÉTAT COMPLET du déplacement d'une sélection, regroupé ICI et non avec le
 * reste du lasso : `clearSelection` le remet à zéro et il est appelé dès
 * `tools.install()`, bien avant que le module atteigne la section lasso.
 * Éclaté, cet état fabrique le piège de la leçon n°11 (déjà trois
 * récidives : eraserGfx, selBarShown, movingSel) — le garder d'un bloc
 * au-dessus de l'installation est ce qui l'éteint. */
let movingSel = false
let moveIds: number[] = []
let moveLastX = 0
let moveLastY = 0
let moveTotalX = 0
let moveTotalY = 0
/** Position du POSÉ (px écran) et « le geste a-t-il VRAIMENT commencé ? ».
 * Un clic dans la boîte de sélection ne doit RIEN muter : tant que la pointe
 * n'a pas franchi `DRAG_EPS_PX`, aucune découpe n'est matérialisée, aucun trait
 * ne quitte le champ, aucun pas d'undo n'est poussé. Même notion que le seuil
 * de vrai déplacement de la gomme au trait (leçon n°19 : le tremblement d'un
 * clic ne compte pas comme un geste). */
let moveDownX = 0
let moveDownY = 0
let moveStarted = false
/** Seuil de VRAI déplacement, px ÉCRAN (les deux membres de la comparaison
 * sont des `clientX/Y`) — plancher partagé avec la gomme au trait. */
const DRAG_EPS_PX = 6
/**
 * ————————————————— ACCROCHAGE (vague 6, T19) —————————————————
 *
 * DEUX réglages, et c'est volontaire : ils gouvernent deux gestes qui n'ont
 * rien à voir, donc ils ne peuvent pas partager un seul interrupteur.
 *
 * - `magnetisme` — la BOÎTE de sélection : alignement du glissement aux traits
 *   voisins et aux axes du canvas, plus le collage doux de la rotation aux
 *   multiples de 15°. Il ne touche que des gestes qui exigent une sélection.
 * - `accrocheTraits` — le RULER SNAP d'Endless Paper : le premier et le dernier
 *   point d'un tracé s'aimantent au trait voisin. Il touche le CHEMIN CHAUD.
 *
 * Les deux sont ÉTEINTS par défaut, et « éteint » est un COURT-CIRCUIT (leçon
 * n°76) — une comparaison de booléen avant tout travail, jamais un passage à
 * travers la machinerie réglée à zéro : le geste de la 3E que Reda a validé le
 * 2026-07-22 reste le chemin d'avant la tranche, au bit.
 *
 * Pour l'accroche des traits, le défaut éteint est en plus le MUR n°9 du plan :
 * accrocher le premier point DÉPLACE l'encre sous la pointe, la seule chose que
 * la règle n°1 du projet refuse. C'est un arbitrage de ressenti, pas une
 * timidité de réglage — Reda tranche au gate.
 *
 * Déclarés ICI, au-dessus de `tools.install`, pour la même raison que tout ce
 * bloc : `clearSelection` s'exécute dès l'installation et referme le geste de
 * déplacement, donc l'état d'accrochage de la boîte avec lui (leçon n°11).
 */
let magnetisme = false
let accrocheTraits = false
/** Seuil d'accrochage de la BOÎTE, en px ÉCRAN — comparé à une distance monde
 * × `camera.zoom`, jamais à une distance monde nue (leçon n°50). */
const SNAP_BOITE_PX = 6
/** K des « top-K par distance » : nombre de lignes candidates BLEUES gardées
 * par axe. Les JAUNES (axes du canvas, centre de la vue) vivent à part et ne
 * peuvent pas être évincées — elles sont deux, et ce sont des repères absolus
 * qu'un document dense n'a pas à noyer. */
const SNAP_LIGNES_MAX = 48
/** Borne DURE du balayage d'index qui construit les candidats : items visités
 * au plus, pour UNE requête, à l'OUVERTURE du glissement — jamais par
 * `pointermove`. `queryStep` porte déjà ce budget, on ne fait que le nommer. */
const SNAP_SCAN_MAX = 4096
/** Lignes d'alignement, en coordonnées MONDE. Construites une fois par
 * glissement, relues par `pointermove` : le coût par frame est O(K), pas
 * O(document). */
const snapBleuX: number[] = []
const snapBleuY: number[] = []
const snapJauneX: number[] = []
const snapJauneY: number[] = []
/** La ligne qui MORD en ce moment (NaN = aucune), et sa couleur. C'est un
 * ÉVÉNEMENT, pas un état : recalculé à chaque `pointermove` depuis la pose
 * courante, il s'allume et s'éteint tout seul — rien à remettre à faux sur les
 * huit sorties d'une sélection, seulement à la fin du glissement. */
let snapGuideXv = NaN
let snapGuideYv = NaN
let snapGuideXj = false
let snapGuideYj = false
/** Sortie de `corrigerAxe` : la ligne gagnante, écrite sans allouer (deux
 * appels par `pointermove`, un par axe). */
let snapGagnantV = NaN
let snapGagnantJ = false
/** Bbox MONDE de la sélection au DÉPART du glissement, et déplacement LIBRE
 * cumulé (celui de la pointe, avant correction). La pose aimantée est
 * `base + libre + correction` ; `moveTotalX/Y` reste, lui, le total RÉELLEMENT
 * appliqué, donc ce que `cancelSelectionMove` défait et ce que l'op `move`
 * enregistre. */
let moveBaseX0 = 0
let moveBaseY0 = 0
let moveBaseX1 = 0
let moveBaseY1 = 0
let moveFreeX = 0
let moveFreeY = 0
/** Sortie de `corrigerSnapBoite` (pas d'allocation par frame de glissement). */
let snapDX = 0
let snapDY = 0
/** Instrumentation (banc) : requêtes d'index et coût de la construction. */
let snapRequetes = 0
let snapScanItems = 0
let snapScanMs = 0
/** Cran de rotation actuellement TENU par l'aimant (radians), `null` = libre.
 * C'est l'hystérésis : on colle à ±1,5° d'un multiple de 15°, on ne lâche qu'à
 * ±3° — sans quoi l'angle vibrerait entre collé et libre au bord du seuil. */
let xRotCran: number | null = null
const CRAN_15 = Math.PI / 12
const ROT_AIMANT_ENTREE = (1.5 * Math.PI) / 180
const ROT_AIMANT_SORTIE = (3 * Math.PI) / 180
/** Seuil d'accrochage d'un TRACÉ au trait voisin, en px ÉCRAN. */
const ACCROCHE_TRAIT_PX = 10
/** Requêtes d'index faites par le Ruler Snap. La borne de la rangée — « une au
 * posé, une au relâché, JAMAIS par move » — se LIT ici : sur un tracé de 200
 * mouvements, ce compteur doit valoir 2. */
let accrocheRequetes = 0
/** CONTRE-PREUVE de cette borne (leçon n°75, temps 1) : armée, elle fait
 * interroger l'index à CHAQUE `pointermove`. Le compteur doit alors suivre le
 * nombre d'événements. Hors production. */
let accrocheSabotage = false
/** Sortie de `projeterSurTrait` (monde), écrite sans allouer. */
let projWX = 0
let projWY = 0
/**
 * NUDGE AU CLAVIER (4.2) — état de la SALVE de flèches, déclaré ICI avec le
 * déplacement au pointeur et pour la même raison : `clearSelection` la referme
 * et il est appelé dès `tools.install()` (leçon n°11, trois récidives).
 *
 * Une salve = des flèches espacées de moins de `NUDGE_SALVE_MS`, et elle
 * emprunte le chemin de déplacement du POINTEUR sans exception : découpe
 * matérialisée puis traits sortis du champ sur un mesh individuel
 * (`beginSelectionDrag`), retour au champ SANS fondu à la clôture
 * (`endSelectionDrag`). Sans cette sortie, chaque pression referait transiter
 * les traits par le montage différé, à `fade = true` : le fondu de naissance
 * repartirait de zéro à chaque touche et l'encre resterait invisible pendant
 * toute la salve — le bug du glissement, à l'identique (leçon n°47).
 */
let nudgeActive = false
let nudgeIds: number[] = []
let nudgeTotalX = 0
let nudgeTotalY = 0
/** Horodatage de la dernière flèche (ms RÉELLES, `performance.now`). */
let nudgeAt = 0
/** Le pas d'undo de la salve, DÉJÀ dans la pile : les pressions suivantes
 * l'AMENDENT au lieu d'en pousser un second (une salve = un ⌘Z). Poussé dès la
 * première flèche et non à la clôture — l'historique ne doit jamais être en
 * retard sur le document, fût-ce d'une demi-seconde (leçon n°36), et un undo
 * venu d'ailleurs que du clavier (bouton de la sidebar, tap 2 doigts) tomberait
 * pile dans ce retard. */
let nudgeOp: { type: 'move'; ids: number[]; dx: number; dy: number } | null = null
let nudgeTimer: ReturnType<typeof setTimeout> | null = null
/** Écart maximal entre deux flèches d'une même salve, en ms RÉELLES. */
const NUDGE_SALVE_MS = 500
/** Pas du nudge en px ÉCRAN (Procreate : « déplacer le contenu d'1 pixel »),
 * ×10 avec Maj. La conversion en monde se fait à la pression, au zoom courant. */
const NUDGE_PX = 1
const NUDGE_PX_MAJ = 10
/** Pointeur PROPRIÉTAIRE du geste EN COURS, quel qu'il soit (`-1` = aucun).
 * Multi-touch : un second doigt (pan à deux doigts, tap undo) ne pilote pas et
 * ne termine pas le geste du premier — sans ce filtre, `movingSel` retombait au
 * PREMIER doigt relâché et `nav.ts` lisait `gestureActive()` déjà faux au
 * second (leçon n°55 : plusieurs gestes concurrents, une seule surface).
 *
 * INVARIANT (tranche 1bis) : il couvre désormais TOUS les drapeaux de
 * `gestureActive` (six depuis la lame de la T20), pas seulement les trois du
 * lasso. `drawing` et `erasing`
 * partaient sans propriétaire, si bien que le filet `window.pointerup` prenait
 * le relâché de N'IMPORTE QUEL doigt sur N'IMPORTE QUEL élément d'interface
 * pour la fin du trait et le TRONQUAIT (mesuré : 9 points au lieu de 17).
 * Tout nouveau chemin qui lève un de ces drapeaux DOIT le renseigner — c'est la
 * leçon n°49 appliquée au porteur lui-même. */
let gesturePointer = -1
/** ÉVÉNEMENTS refusés à un pointeur qui n'est pas le porteur (posé, mouvement,
 * annulation), CUMULÉS sur la session — jamais remis à zéro, pour qu'une main
 * posée trente secondes plus tôt laisse encore sa trace. C'est le témoin des
 * pointeurs concurrents dans l'overlay debug (touche `d`) : sans lui, la
 * tranche 1ter n'a aucun symptôme visible, elle ne fait que ne PAS casser des
 * choses. Un simple entier : le formatage n'a lieu que dans l'overlay, ouvert
 * et au plus toutes les 200 ms. */
let gestureRefusals = 0

/**
 * DÉCOUPE DIFFÉRÉE (moteur-ordre point 7, décision Reda) — état regroupé ICI,
 * en tête de module, pour la même raison que le déplacement : `clearSelection`
 * l'éteint dès `tools.install()`, bien avant la section lasso (leçon n°11,
 * trois récidives par ce couloir exactement).
 *
 * Un geste de SÉLECTION ne mute plus rien : un trait à cheval reste ENTIER, on
 * mémorise seulement le clip (`pendingSplits`) et on affiche un APERÇU fidèle
 * (tronçons intérieurs atténués, extérieurs pleins). `splitStroke` n'est appelé
 * qu'au premier geste qui l'exige — déplacer, transformer, copier/couper,
 * supprimer (`materializeSelection`). Bénéfice de bord : une sélection qui ne
 * mute rien ne peut pas ACCUMULER, ce qui ferme la fuite du garde
 * anti-redécoupe (leçon n°62), qu'aucun élargissement d'epsilon ne fermait.
 */
const pendingSplits = new Map<number, ClipRun[]>()
/**
 * LES DÉCOUPES ISSUES DE LA COUPE TRANSVERSE (T3), marquées SUR LE TABLEAU de
 * morceaux et non sur un id de trait.
 *
 * Pourquoi le tableau : c'est LUI qui voyage. `beginPreviewSplit` le range dans
 * `pendingSplits`, `captureSelection` en garde la RÉFÉRENCE dans le mémo,
 * `lireSelectionCourante` la ressort — la marque suit donc la donnée partout où
 * elle va, et il n'y a RIEN à éteindre sur les chemins de sortie (Échap, Suppr,
 * ⌘Z, changement d'outil…). Un `Set<number>` d'ids aurait été un état
 * transitoire de plus à démonter dans chacune de ces branches, c'est-à-dire la
 * leçon n°49 réarmée. `WeakSet` : un tableau abandonné (aperçu refusé,
 * sélection défaite, composition qui le remplace) s'oublie tout seul.
 *
 * Un seul lecteur, `appliquerBooleen` : les rubans transverses ne sont PAS une
 * partition 1D du tracé et ne doivent jamais entrer dans `runsVersIntervalles`.
 */
const runsTransverses = new WeakSet<ClipRun[]>()
/**
 * PLAFOND d'aperçus vivants (traits à cheval d'UN lasso). Chaque parent traversé
 * coûte, À CHAQUE FRAME et tant que la sélection vit : un `Container` de plus
 * dans `meshes` (qui est `sortableChildren` → re-tri à chaque `addChild`), un
 * `MeshSimple` par tronçon, et une passe d'AlphaFilter si le trait est
 * translucide. Rien dans la géométrie d'un lasso ne borne ce nombre : un lasso
 * jeté sur un gribouillis dense peut traverser des milliers de traits.
 *
 * 64 = le seuil que ce fichier utilise DÉJÀ pour déclarer une sélection
 * « grosse » (`beginSelectionDrag` : au-delà, tessellation grossière le temps du
 * geste). On ne fabrique pas un second seuil concurrent pour la même notion.
 * Au-delà, les traits à cheval sont pris ENTIERS — comme quand l'aperçu est
 * refusé — et l'utilisateur en est AVERTI (jamais de troncature silencieuse).
 */
const PREVIEW_MAX = 64
/**
 * PLAFOND DE TRONÇONS POUR UN SEUL TRAIT — le filet que `PREVIEW_MAX` ne pose
 * pas, et il en faut un DEUXIÈME parce qu'ils bornent deux choses différentes.
 *
 * `PREVIEW_MAX` plafonne les PARENTS ; rien ne bornait les TRONÇONS d'un même
 * parent. Or `retessPreview` tourne dans le ticker et reconstruit un parent
 * ENTIER par frame dès que le zoom dérive — un `tessellateStroke` + un
 * `meshFromGeo` + un `addChild` par tronçon, sans budget.
 *
 * MESURÉ par la garde adverse (worktree jetable, A/B strict, même document
 * neuf, même zoom de départ) :
 *
 *   rubans/parent   41 → dans le bruit, parfois NÉGATIF
 *                   81 → 2 frames > 33 ms
 *                  201 → 38 à 45 frames sur 63, jusqu'à 92 ms
 *   au zoom, 8040 rubans vivants : 49 frames CONSÉCUTIVES entre 38 et 85 ms
 *
 * Et l'attribution est nette, par un contrôle qui isole : au REPOS et au PAN
 * (même charge de rendu, zoom inchangé donc `retessPreview` muet), 0 frame
 * > 33 ms. C'est bien la re-tessellation au zoom, pas le rendu.
 *
 * 128 est calibré sur cette mesure : AU-DESSUS de tout ce que la garde a su
 * produire avec des gestes plausibles (max 103 tronçons — un ombrage de 16
 * gribouillis superposés tranché en son milieu), EN DESSOUS de la première
 * bande coûteuse (121). Il faut un peigne DÉLIBÉRÉ dont le bord traverse le
 * même trait 40 fois pour l'atteindre ; ni le tremblement de la main, ni un
 * ombrage, ni le geste-phare de T3 (le lasso qui LONGE un trait, ~50 tronçons)
 * n'y arrivent.
 *
 * ⚠️ IL BORNE LES DEUX CHEMINS, transverse ET longitudinal. La garde a MESURÉ
 * que le repli longitudinal, proposé ailleurs comme la voie sobre, ne borne
 * RIEN : les peignes à 100 et 200 dents rendent 201 et 401 tronçons PAR le
 * chemin longitudinal (`decoupeEnAttente()` y rend `transverse: false`). Le
 * clip longitudinal est lui aussi linéaire en croisements de la médiane.
 *
 * Le repli est « trait pris ENTIER », compté dans `rabattus` et ANNONCÉ par le
 * toast qui existe déjà : aucun second chemin qui ne serait pas exercé par
 * ailleurs (leçon n°58), et jamais de troncature silencieuse.
 */
const TRONCONS_MAX = 128
/**
 * Rendu d'aperçu d'UN trait parent : un mesh PAR TRONÇON (`StrokeRec.mesh`
 * n'en porte qu'un seul, on ne le tord pas), tous enfants du MÊME conteneur.
 *
 * Le conteneur n'est pas cosmétique : c'est lui qui porte l'unique AlphaFilter
 * du trait. Le contrat d'`alphaFilterFor` est « rendu à plat PUIS composé »
 * (cf. son commentaire) — un filtre par tronçon aurait composé les tronçons
 * ENTRE EUX, et leurs disques d'embout se recouvrent à chaque coupure : un
 * surligneur y aurait pris une couture SOMBRE que le résultat matérialisé n'a
 * pas (les morceaux partagent l'`order`, le depth les sépare — leçon n°61).
 * Il porte aussi la pose : un seul couple position/échelle place tous les
 * tronçons, qui vivent dans le repère local du parent.
 */
interface PreviewSplitView {
  host: Container
  /** Zoom caméra de la tessellation en place — dérive = LOD à refaire
   * (`retessPreview` : les aperçus ne sont pas dans `mounted`). */
  zoom: number
}
const previewSplits = new Map<number, PreviewSplitView>()
/** Bornes LOCALES (px de dessin, marge de rayon incluse, mêmes formules
 * qu'`addStroke`) des tronçons INTÉRIEURS d'une découpe en attente : c'est ce
 * que la boîte de transform doit cadrer, et non le trait parent entier qui
 * déborde largement du lasso. Stockées en LOCAL et non en monde — un ⌘Z de
 * déplacement peut déplacer le parent, le repère local ne bouge pas. */
const pendingInsideBox = new Map<number, [number, number, number, number]>()
/** Op `split` produite par la matérialisation du geste EN COURS, en attente de
 * fusion avec l'op de ce geste : découpe + geste = UN SEUL pas d'undo. */
let pendingSplitOp: HistoryOp | null = null

/**
 * FRONTIÈRE DE SÉLECTION — le polygone du lasso, gardé affiché en pointillés
 * tant que la sélection est au REPOS.
 *
 * Retour de Reda (2026-07-27, son test manuel) : « on ne sait pas où le trait
 * est exactement sélectionné ». La teinte seule ne suffit pas — sur un zigzag,
 * un gris sur du noir ne dit pas OÙ commence la portion prise ; un trait
 * sélectionné ENTIER se lit bien, lui, parce qu'il n'y a pas de frontière à
 * chercher. Le tracé était effacé au relâché : c'est la seule information qui
 * répondait à la question, et on la jetait. Procreate garde la frontière.
 *
 * En coordonnées MONDE, jamais en px écran : elle doit rester collée au dessin
 * quand la caméra bouge (les px écran de `lassoPts` glissent au premier zoom).
 *
 * Effacée à la MATÉRIALISATION : une fois la coupe faite et le geste engagé,
 * la frontière ne décrit plus rien — elle dit « où la coupe PASSERA », pas
 * « où elle est passée ». Et à toute désélection, par `clearSelection`.
 */
let selLassoWorld: number[] | null = null

/**
 * OUTIL CUTTER (vague 6, T20) — tracé de la LAME en cours, px ÉCRAN.
 *
 * Un geste, une règle : la polyligne tranche au RELÂCHÉ, immédiatement, tout
 * trait OPAQUE du calque ACTIF qu'elle croise — rien à confirmer. C'est le Knife
 * d'Illustrator, l'inverse exact du lasso : une LIGNE ouverte qui coupe, pas une
 * BOUCLE qui prend une région. Refermer automatiquement un trait de coupe (ce
 * que fait le lasso) trancherait le long d'une arête que personne n'a tracée.
 *
 * `cutDownX`/`cutDownY` : l'ancre du posé, dont ⌥ a besoin pour rabattre la
 * polyligne sur ses deux bouts (coupe en LIGNE DROITE, T21c). Elles ne portent
 * aucun état à éteindre — deux nombres réécrits à chaque posé.
 *
 * Déclarés ICI, en tête de module, pour la raison habituelle (leçon n°11).
 */
let cutActive = false
let cutPts: number[] = []
let cutDownX = 0
let cutDownY = 0

/** État d'une TRANSFORMATION de sélection (3E : échelle/rotation), regroupé
 * ICI d'un bloc pour la même raison que le déplacement (leçon n°11 :
 * `clearSelection` l'éteint dès `tools.install()`). La matrice courante est
 * un pivot monde + rotation + échelle x/y + translation ; les poignées la
 * pilotent, le lâcher réécrit les points. */
type XformHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate' | 'boxrot'
interface XformState {
  pivotX: number
  pivotY: number
  theta: number
  sx: number
  sy: number
  tx: number
  ty: number
  /**
   * ANGLE DE LA BOÎTE (vague 6, T17 — le nœud JAUNE, backlog 3E). L'échelle est
   * appliquée dans le repère de la BOÎTE et non dans celui du monde :
   *
   *   p ↦ pivot + R(θ) · R(φ) · diag(sx, sy) · R(−φ) · (p − pivot) + t
   *
   * À φ = 0 les deux R s'annulent et l'on retrouve EXACTEMENT la 3E — c'est ce
   * que le court-circuit de `xformPoint` rend littéral, pas seulement vrai en
   * algèbre. Et à sx = sy la conjugaison disparaît aussi (R(φ)·uI·R(−φ) = uI) :
   * une échelle uniforme ou une rotation ne peuvent donc jamais produire de
   * cisaillement, quel que soit l'angle de boîte.
   */
  phi: number
}
/**
 * MODES DE TRANSFORMATION (T17) — une DONNÉE, jamais un `switch` : Distort
 * arrive en T18 et ne doit ajouter qu'une ligne ici plus son onglet dans
 * `index.html`, pas obliger à retrouver trois endroits (leçon n°79).
 *
 * `uniform` en tête ET par défaut : c'est le comportement de la 3E que Reda a
 * validé le 2026-07-22 (coins uniformes, ⇧ libre), donc le neutre de la rangée.
 */
const XFORM_MODES = [
  { id: 'uniform', libelle: 'Uniforme' },
  { id: 'freeform', libelle: 'Libre' },
  { id: 'distort', libelle: 'Distort' },
] as const
type XformMode = (typeof XFORM_MODES)[number]['id']
let xforming = false
/** La poignée a-t-elle VRAIMENT réglé quelque chose ? Pendant qu'elle n'est que
 * SAISIE (matrice identité), le geste ne mute rien : ni découpe matérialisée,
 * ni sortie du champ de chunks — pendant de `moveStarted` pour l'échelle et la
 * rotation. Remis à faux à CHAQUE entrée (`startXform`) et à chaque sortie. */
let xformStarted = false
let xHandle: XformHandle | null = null
/** Non-null UNIQUEMENT pendant un geste de transformation : `layoutStroke`
 * s'en sert pour placer les meshes sélectionnés via la matrice (au lieu du
 * simple scale). Null le reste du temps = zéro surcoût hors geste. */
let activeXform: XformState | null = null
let xStartBox: [number, number, number, number] = [0, 0, 0, 0]
let xStartAngle = 0
/** Position du POSÉ sur une poignée (px ÉCRAN), pour le même seuil de vrai
 * geste que le déplacement. `isIdentityXform` teste l'égalité EXACTE : sur une
 * poignée de coin le rapport d'échelle sort de 1 au premier pixel de
 * tremblement, et en rotation dès le premier `atan2` différent — attraper une
 * poignée au stylet et la relâcher sans rien vouloir régler matérialisait donc
 * la découpe (traits détruits/recréés, ids neufs, écriture disque) et poussait
 * un `transform` d'échelle 0,999. C'était le « clic qui ne doit RIEN muter »
 * laissé ouvert sur un des deux gestes. */
let xDownX = 0
let xDownY = 0
/** Angle de boîte au POSÉ du nœud jaune (T17) : le geste ajoute son delta à
 * cette valeur, il ne repart pas de zéro. */
let xStartBoxAngle = 0
/**
 * DISTORT (T18) — le quadrilatère SOURCE (les 4 coins de la boîte au posé, dans
 * l'ordre `[nw, ne, se, sw]`, angle de boîte compris) et le quadrilatère CIBLE,
 * que le geste déplace. Non nuls UNIQUEMENT pendant un geste de Distort.
 *
 * Pourquoi une paire de quads et pas une matrice : c'est l'entrée que le geste
 * produit et que l'utilisateur voit. L'homographie s'en dérive au moment de
 * l'appliquer (`quadHomographie`), une fois, au lâcher.
 */
let distSrc: Quad | null = null
let distDst: Quad | null = null
/** Géométrie d'origine de la sélection courante (bouton « Réinitialiser ») :
 * les buffers sont partagés/immuables, donc mémoriser la référence suffit. */
const selOriginal = new Map<number, StrokeGeom>()
/** Bulle DOM de lecture d'angle (rotation). Déclarée ICI et non près de
 * `drawSelectionBox` : `clearSelection`→`cancelXform`→`hideLecture` la lit
 * dès `tools.install()`, bien avant la section transform (TDZ, leçon n°11). */
const xformAngleEl = document.getElementById('xform-angle') as HTMLDivElement

/**
 * PASTILLE DE ROTATION (T24) — l'indicateur ET la sortie d'un canevas de
 * travers. Visible exactement quand l'angle n'est pas nul, elle dit l'angle et
 * le clic le rend à zéro. Sans elle, un canevas penché serait l'exemple type de
 * l'état sans indicateur ni sortie que la règle UX de Reda refuse : rien à
 * l'écran ne dirait pourquoi les traits partent de travers, et la seule issue
 * serait de retrouver l'angle à la main.
 */
const pastilleRotEl = document.getElementById('pastille-rot') as HTMLButtonElement

/**
 * REDRESSER — le retour à 0, et c'est un `setAngle(0)` **LITTÉRAL**.
 *
 * Jamais un cumul qui y revient : `Math.cos(2π)` ne rend pas 1 au bit, donc un
 * canevas ramené à l'endroit par un tour complet ne serait PAS bit-identique à
 * un canevas jamais tourné — et toute la promesse « angle 0 = les empreintes de
 * référence » tomberait en silence. C'est l'héritage n°3 de la T22, et cette
 * fonction est l'endroit où il se paie. Le snap aux quarts de tour a la même
 * obligation, et il la tient par ses représentants canoniques (`nav.ts`).
 */
function redresserCanevas(): void {
  if (camera.angle === 0) {
    toast('Le canevas est déjà droit')
    return
  }
  camera.setAngle(0)
  noterRotation()
  toast('Canevas redressé')
}

/**
 * Ce que TOUTE écriture d'angle entraîne, en un seul endroit — la pastille, et
 * l'abandon du mémo de cadrage.
 *
 * `fitMemo` (héritage n°7 de la T22, relevé par la garde) ne retient PAS
 * l'angle : `F` → tourner → `F` rendrait la pose de départ sans son angle,
 * c'est-à-dire un retour à moitié. Des deux voies possibles, on prend celle de
 * la DOCTRINE déjà écrite dans le fichier : une rotation est une commande qui
 * bouge la caméra, donc elle abandonne le mémo, exactement comme
 * `recentrerSelection` — « le sens SÛR de l'échec est de refaire un cadrage
 * neuf ». Stocker l'angle rendrait `F` plus fidèle, mais ferait de `fitMemo`
 * une seconde vérité sur la pose, à tenir d'accord avec la caméra à chaque
 * nouvelle grandeur ; le mémo dit « on n'a pas bougé depuis le cadrage », et
 * après une rotation c'est faux.
 */
function noterRotation(): void {
  fitMemo = null
  syncPastilleRot()
}

/** L'angle du canevas en degrés lisibles, ramené dans (−180, 180]. La grandeur
 * INTERNE, elle, n'est jamais normalisée (cf. `Camera.setAngle`) : c'est un
 * arrondi d'AFFICHAGE, pas une seconde vérité. */
function degresCanevas(): number {
  let d = Math.round((camera.angle * 180) / Math.PI)
  d = ((d % 360) + 360) % 360
  if (d > 180) d -= 360
  return d
}

function syncPastilleRot(): void {
  // Le test porte sur l'angle EXACT et non sur les degrés arrondis : à 0,2° la
  // pastille doit rester, sinon un canevas très légèrement de travers serait
  // sans indicateur ET sans sortie — le cas le plus insidieux, puisque c'est
  // celui où l'on ne comprend pas ce qui cloche.
  const penche = camera.angle !== 0
  pastilleRotEl.style.display = penche ? 'block' : 'none'
  // Le texte s'EFFACE en même temps que la pastille disparaît. Invisible, il ne
  // trompe personne à l'écran — mais un élément caché qui garde « 37° » est une
  // valeur périmée que le prochain lecteur (une sonde, un banc, moi dans six
  // mois) prendra pour la vérité courante. Un indicateur éteint n'affirme rien.
  pastilleRotEl.textContent = penche ? `${degresCanevas()}°  ⟲` : ''
}
pastilleRotEl.addEventListener('click', redresserCanevas)

function mountStroke(s: StrokeRec, fade = false, coarse = false): void {
  // La gomme pixel exige le depth buffer des chunks : sans lui (moteur
  // legacy), le trait de gomme n'a aucun effet — on ne le monte pas.
  if (!useChunks && s.erase) return
  // File en surcharge : montage GROSSIER (détail 1) — l'important est de
  // couvrir vite, la recuisson LOD raffinera (continuum net ← flou).
  const opts = optionsEcran(s)
  const detail = coarse ? 1 : opts.detail
  const geo = tessellateStroke(s.points, coarse ? { ...opts, detail: 1 } : opts)
  if (geo.indexCount === 0) {
    /**
     * ⚠️ **LE QUATRIÈME SITE QUI TESSÈLE UNE LOUPE — DATÉ PAR COHÉRENCE, ET NON
     * PARCE QU'UN DÉFAUT A ÉTÉ MESURÉ. La distinction est le tout de ce bloc.**
     *
     * Les trois autres sites (`poserLoupe`, `recalerLoupe`, `retessVisible`)
     * datent le verdict « la fenêtre ne contient rien » ; celui-ci sortait nu,
     * et c'est le seul par lequel la FILE de montage repasse. Le mécanisme est
     * réel : `videZoom` resté périmé laisse `loupeATesseller` remettre le trait
     * en file, et `optionsEcran` ayant déjà écrit `fx0…fy1` par effet de bord,
     * `fenetreCouvre` répond « couvert » — les deux gardes se taisent sur le
     * même événement.
     *
     * ⚠️ **MAIS LA CONSÉQUENCE QU'ON EN TIRAIT — « une tessellation du trait
     * entier par frame » — N'A PAS ÉTÉ REPRODUITE, ET ON A CHERCHÉ.** La garde
     * adverse a construit l'état manquant (un trait en V dont la bbox croise la
     * vue pendant que son encre n'entre pas dans la fenêtre : `actifs 1 ·
     * triangles 0 · vides 8`) et comparé l'arbre AVEC cette ligne et l'arbre
     * SANS : **chiffres identiques** — 8 vides sur une plongée de 11 décades,
     * pente nulle à pose figée des deux côtés. `refreshVisible` ne remet pas ce
     * trait en file à chaque frame. Sonde et résultat :
     * `scratchpad/sonde-vides-garde.mjs`.
     *
     * Cette ligne est donc gardée pour ce qu'elle est — **rendre explicite un
     * invariant que trois sites sur quatre respectaient déjà** — et pas pour un
     * symptôme. Elle ne coûte qu'une lecture de booléen faux au trait ordinaire.
     * Le compteur `loupeVides`, lui, a une valeur DÉMONTRÉE : c'est par lui que
     * tout ce qui précède a pu être mesuré.
     *
     * ⚠️ **AUCUN BANC NE GARDE CETTE LIGNE**, et c'est écrit ici plutôt qu'omis :
     * le cas qu'on avait livré pour elle était vert par construction (à caméra
     * immobile rien n'est remis en file), et un cas correctement visé ne la
     * distinguerait pas davantage puisque les deux arbres mesurent pareil. La
     * dette est nommée au dossier, pas maquillée en couverture.
     */
    if (s.loupe) {
      const a = ancresLoupe.get(s)
      if (a !== undefined) {
        a.videZoom = camera.zoom
        loupeVides++
      }
    }
    return
  }
  // Chemin chunké : insertion fusionnée, pas de mesh individuel, pas de
  // démontage (le chunk est résident) — dans le champ du calque du trait.
  // Un trait en cours de DÉPLACEMENT est exclu : il vit sur un mesh qui
  // suit la pointe (sinon, fondu de naissance redémarré à chaque frame).
  // `loupe` s'ajoute à `dragging` pour la MÊME raison et par le MÊME test : le
  // trait est ré-ancré, sa géométrie n'est plus dans le repère que le champ
  // attend, et l'y insérer la placerait à des millions de px de sa place.
  if (useChunks && !s.thicknessLocked && !s.dragging && !s.loupe) {
    const field = stack.fieldFor(s.layerId, s.nd ?? 0)
    if (!field.has(s.id)) {
      field.add(s, geo, detail ?? 1, fade)
    }
    return
  }
  // Un trait arrive ici en GLISSEMENT quand la découpe a été matérialisée au
  // début du geste : le morceau intérieur naît `dragging` et prend son mesh
  // ICI, jamais dans la boucle de `beginSelectionDrag` (qui le saute). C'est
  // le lasso à cheval — le geste même que Reda a signalé —, et la porte lui
  // donne la profondeur du glissement sans que ce site ait à le savoir.
  poserMeshDeTrait(s, geo)
}

function unmountStroke(s: StrokeRec): void {
  if (!s.mesh) return
  s.mesh.removeFromParent()
  // Ne JAMAIS destroy(true) : la texture de couleur est partagée entre traits.
  detruireMeshGrain(s.mesh)
  s.mesh = null
}

/**
 * ═══════════ POSER ET RETIRER UNE LOUPE ═══════════
 *
 * Les deux SEULS points où `StrokeRec.loupe` change de valeur. Tout le reste du
 * fichier le LIT ; aucune branche ne l'écrit ailleurs — c'est ce qui rend la
 * liste de la leçon n°49 vérifiable au lieu d'être promise.
 */

/**
 * LE TRAIT SORT DU CHAMP et prend son mesh ré-ancré, DANS LA MÊME FRAME.
 *
 * ⚠️ AUCUN FONDU (leçon n°47) : `mountStroke(s, false)`. Le trait était déjà à
 * l'écran — il change de chemin de rendu, il ne NAÎT pas. `previewSplit` porte
 * exactement la même clause pour exactement la même raison.
 *
 * L'ANCRE EST FIXÉE UNE FOIS, à l'entrée, et ne bouge plus tant que la loupe
 * dure. C'est ce qui rend la tranche STABLE sans la grille dyadique de T4 : une
 * ancre qui suivrait la caméra à chaque frame re-tessellerait à chaque frame
 * (leçon n°33, le livelock que le budget de temps masque). Le prix est écrit :
 * après un très long pan l'ancre vieillit, et c'est T4 — avec `P = round(cam/g)
 * × g` — qui la fera suivre par PALIERS.
 */
/**
 * `P`, LE POINT D'ANCRAGE — **un point de GRILLE, pas la caméra** (§2.4).
 *
 * `P = round(cam / g) × g` avec `g = 2^ceil(log2(fenêtre monde))`. Trois
 * propriétés, et ce sont elles qui tuent la boucle :
 *  1. `P` est une fonction EN ESCALIER de la caméra — bouger d'un demi-pas ne
 *     change pas `P`, donc ne re-tessèle rien ;
 *  2. `|P − cam| ≤ g` par construction, donc `A ≤ 2 × largeur de fenêtre`
 *     juste après ré-ancrage. LA BORNE donne ~2,5 ordres sous le seuil
 *     d'entrée (`g·zoom` ≈ 2 000-2 500 px écran contre 8,4·10⁵) — c'est elle
 *     qui garantit. Le `pireA` MESURÉ est bien meilleur (0,72 px écran au
 *     dernier palier du banc, soit ~6 ordres), mais il ne se DÉDUIT pas de la
 *     borne : les deux chiffres sont vrais, chacun avec son statut (garde
 *     P1T2 — la première version enchaînait la borne lâche à la conclusion
 *     mesurée) ;
 *  3. le pas est DYADIQUE : entre deux zooms voisins `g` est identique ou
 *     double, et la grille GROSSIÈRE est un sous-ensemble de la FINE (ses
 *     points de pas `2g` sont tous des points de pas `g` — l'inclusion
 *     inverse est fausse, vérifié numériquement). La propriété est donc
 *     ASYMÉTRIQUE : franchir la frontière en ZOOMANT laisse `P` en place,
 *     la franchir en DÉZOOMANT peut le déplacer de `g/2` — utile dans les
 *     deux cas (jamais d'oscillation par frame : `retess` monte de 23 sur 36
 *     changements de zoom sur une plongée 10¹→10¹¹ aller-retour, jamais par
 *     frame), mais pas symétrique comme la première version l'écrivait.
 *
 * ⚠️ ELLE EST ICI, ET PAS EN T4, PARCE QU'ELLE EST LE MÉCANISME ET NON LE
 * RÉGLAGE. Une ancre POSÉE UNE FOIS a été écrite d'abord, en croyant remettre
 * la grille à T4 : mesurée, elle VIEILLIT dans la plongée même — `pireA` passait
 * de 9·10² à 10⁷ entre ×10⁵ et ×10⁹, et l'erreur d'écran remontait à 0,6 px,
 * c'est-à-dire que la tranche ne reculait plus rien. Ce que T4 garde : les deux
 * SEUILS, l'hystérésis chiffrée et `precisionEcran()`.
 */
function ancreGrille(): { x: number; y: number } {
  const fenetre = camera.viewW / camera.zoom
  const g = 2 ** Math.ceil(Math.log2(fenetre))
  return { x: Math.round(camera.x / g) * g, y: Math.round(camera.y / g) * g }
}

/**
 * L'ANCRE D'UNE LOUPE A BOUGÉ D'UN PAS DE GRILLE : on la repose et on
 * re-tessèle. UN pas de grille = UNE re-tessellation, jamais deux (le nouveau
 * `P` est point fixe de sa propre grille).
 */
function recalerLoupe(s: StrokeRec, px: number, py: number, force = false): void {
  const a = ancresLoupe.get(s)
  if (a === undefined || (!force && a.x === px && a.y === py)) return
  a.x = px
  a.y = py
  const geo = tessellateStroke(s.points, optionsEcran(s))
  loupeRetess++
  /**
   * ⚠️ **LA GÉOMÉTRIE VIDE EST UN CAS NOMINAL DEPUIS T3, ET LE GARDER EN PLACE
   * SERAIT LE PIRE DES DEUX MONDES.** Avant le clip, une géométrie vide ne se
   * présentait pas : un trait visible produisait toujours des triangles, et
   * `return` sur `indexCount === 0` gardait l'ancien mesh sans conséquence.
   * Avec le clip, « vide » veut dire « ce trait ne touche plus la fenêtre » — et
   * l'ancien mesh, lui, est clippé à l'ANCIENNE fenêtre. Le garder afficherait
   * de l'encre là où il n'y en a plus. Le mesh est donc DÉTRUIT, et le calque
   * marqué sale : c'est une disparition d'encre, elle doit repeindre.
   *
   * La réciproque compte autant : un trait sans mesh se fait RE-tesseller ici
   * (l'ancien code sortait sur `if (!s.mesh) return`), sans quoi une loupe
   * devenue vide ne serait jamais revenue quand le pan la ramène dans la
   * fenêtre — de l'encre absente pour de bon, ce qui est exactement le constat
   * qu'on répare.
   */
  if (geo.indexCount === 0) {
    if (s.mesh) {
      unmountStroke(s)
      const mi = mounted.indexOf(s)
      if (mi >= 0) mounted.splice(mi, 1)
      stack.touch(s.layerId)
    }
    a.videZoom = camera.zoom
    return
  }
  unmountStroke(s)
  a.videZoom = -1
  poserMeshDeTrait(s, geo)
  if (mounted.indexOf(s) < 0) mounted.push(s)
}

function poserLoupe(s: StrokeRec, px: number, py: number): void {
  if (useChunks) stack.fieldFor(s.layerId, s.nd ?? 0).remove(s.id)
  s.loupe = true
  loupePoses++
  // La fenêtre naît VIDE et dégénérée (`fx0 > fx1`) : elle n'est écrite que par
  // `optionsEcran`, à la tessellation, et une fenêtre « pas encore posée » ne
  // doit pas se lire comme « la vue est dedans ». La garde de couverture
  // rougirait donc plutôt que de se taire — mais `mountStroke` tessèle dans la
  // foulée, si bien que ce vide ne survit pas à la ligne d'après.
  ancresLoupe.set(s, { x: px, y: py, fx0: 1, fy0: 1, fx1: -1, fy1: -1, etendue: -1, videZoom: -1 })
  unmountStroke(s)
  mountStroke(s, false)
  // Le clip peut n'avoir rien laissé (le trait ne traverse pas la fenêtre) :
  // on le DATE, sinon la file de montage le reprend à chaque frame.
  ancresLoupe.get(s)!.videZoom = s.mesh ? -1 : camera.zoom
  if (s.mesh && mounted.indexOf(s) < 0) mounted.push(s)
  stack.touch(s.layerId)
}

/**
 * LE TRAIT REND SA LOUPE. `remonter` dit s'il faut le remettre au champ TOUT DE
 * SUITE (il est à l'écran : pas d'inter-frame vide, et pas de fondu) ou le
 * laisser au chemin normal (il est hors écran : il refera son entrée, en fondu,
 * quand il reviendra — là il APPARAÎT vraiment, donc le fondu est juste).
 */
function retirerLoupe(s: StrokeRec, remonter: boolean): void {
  if (!s.loupe) return
  s.loupe = false
  loupeRendus++
  ancresLoupe.delete(s)
  unmountStroke(s)
  const mi = mounted.indexOf(s)
  if (mi >= 0) mounted.splice(mi, 1)
  if (remonter && !s.deleted) mountStroke(s, false)
  stack.touch(s.layerId)
}

/** TOUTES les loupes rendues — le point d'appui des sorties de la leçon n°49
 * (⌘Z, changement de calque, rechargement, bascule Galerie, rejeu). */
function retirerLoupes(): void {
  if (ancresLoupe.size === 0) return // court-circuit : le cas de tous les jours
  for (const s of [...ancresLoupe.keys()]) retirerLoupe(s, false)
  loupePlafond = false
}

/**
 * `A` DU CHAMP — LA DISTANCE ANCRE→CAMÉRA, EN PX ÉCRAN (§2.4). C'est LE
 * déclencheur, et il ne dépend NI de `detail` NI de `tessDetail` (relatifs à
 * deux échelles différentes — le piège nommé de la leçon n°50).
 *
 * ⚠️ **IL LIT TOUJOURS L'ANCRE DU CHAMP, JAMAIS CELLE DE LA LOUPE — DANS LES
 * DEUX SENS.** C'est la condition de sortie de la conception, mot pour mot : le
 * trait rentre au champ quand `A` est petit « `A_cellule` étant recalculé avec
 * l'ancre de cellule qu'il RETROUVERAIT ». Lire l'ancre de la loupe ferait
 * osciller : elle vaut la caméra, donc `A = 0`, donc « rends ta loupe », donc
 * `A` redevient énorme, donc « reprends-la » — un ré-ancrage PAR FRAME. Ce
 * n'est pas une hypothèse : cette version a été écrite, et c'est la sonde
 * `__encre.reancrage()` qui l'a dénoncée (`actifs` alternant 1/0 palier après
 * palier), exactement le rôle que la conception lui donne (leçon n°33 — un
 * livelock est masqué par le budget de temps).
 *
 * ⚠️ L'ANCRE LUE EST CELLE DU TRAIT (`s.originX/Y`), PAS celle de sa CELLULE de
 * chunk. La conception veut la seconde ; l'obtenir demanderait de faire parler
 * `chunkfield.ts`, la zone la plus minée du dépôt, pour un gain de seuil. Comme
 * l'ancre de cellule est au plus à une cellule du trait, `A` est ici une
 * SOUS-ESTIMATION : la loupe se pose un peu TARD, jamais trop tôt. T4, qui
 * possède les seuils, décidera s'il faut la vraie.
 */
function aChamp(s: StrokeRec): number {
  return Math.max(Math.abs(s.originX - camera.x), Math.abs(s.originY - camera.y)) * camera.zoom
}

/**
 * « CE TRAIT EST-IL DÉJÀ TESSELLÉ ? » — la réponse que la file de montage
 * attend, et qui n'est plus « il a un mesh » depuis le clip au visible.
 *
 * Un mesh POSÉ répond oui. Une loupe SANS mesh répond oui aussi, tant que le
 * verdict « la fenêtre ne contient rien » n'est pas périmé — sinon la file la
 * reprendrait à chaque frame, pour re-tesseller un trait entier et jeter le
 * résultat. La péremption est celle de `retessVisible` (0,3 en log) : au-delà,
 * la fenêtre a assez changé de taille pour que la question se repose.
 *
 * Hors loupe, l'expression rend exactement `!!s.mesh` — le prédicat d'avant, au
 * bit, et sans une lecture de plus (le `s.loupe` faux court-circuite).
 */
function loupeATesseller(s: StrokeRec): boolean {
  if (s.mesh) return true
  if (!s.loupe) return false
  const a = ancresLoupe.get(s)
  if (a === undefined || a.videZoom < 0) return false
  return Math.abs(Math.log(camera.zoom / a.videZoom)) < 0.3
}

/**
 * ═══ LA GARDE DE COUVERTURE DE LA FENÊTRE (T3) ═══
 *
 * « Ce que ce mesh PORTE couvre-t-il encore ce qui est à l'ÉCRAN ? » — la
 * question posée à la fenêtre RANGÉE (celle qui a servi à la tessellation), et
 * non à celle qu'on poserait maintenant.
 *
 * Le cœur SÛR retire UN écran de chaque côté de la fenêtre tessellée : sans
 * cette bande morte, une vue qui affleure exactement le bord re-tessellerait à
 * chaque frame de micro-pan — la leçon n°33 par la porte de service. Un écran
 * sur les huit de demi-fenêtre laisse une hystérésis de 7/8, très au-delà du
 * mouvement d'une frame.
 *
 * Clip désarmé (`?fenetre=0`) : il n'y a pas de fenêtre, donc rien à couvrir —
 * la garde rend `true` et ne force jamais. Sans ce court-circuit, la
 * contre-preuve n°3 se serait re-tessellée en boucle au lieu de montrer le mur.
 */
function fenetreCouvre(s: StrokeRec, vx0: number, vy0: number, vx1: number, vy1: number): boolean {
  if (!clipFenetreActif) return true
  const a = ancresLoupe.get(s)
  if (a === undefined) return true
  const marge = Math.max(camera.viewW, camera.viewH) / camera.zoom
  return vx0 >= a.fx0 + marge && vy0 >= a.fy0 + marge && vx1 <= a.fx1 - marge && vy1 <= a.fy1 - marge
}

/**
 * `A` DU RENDU COURANT — avec l'ancre EFFECTIVE, donc celle de la loupe quand
 * il y en a une. Ce n'est PAS le déclencheur : c'est la grandeur que la sonde
 * publie, celle qui dit ce que la géométrie affichée vaut vraiment.
 */
function aRendu(s: StrokeRec): number {
  return Math.max(Math.abs(ancreX(s) - camera.x), Math.abs(ancreY(s) - camera.y)) * camera.zoom
}

/**
 * L'ÉTENDUE À L'ÉCRAN DU MESH — la plus grande coordonnée locale que le GPU
 * multiplie par l'échelle du nœud, en px écran (constat n°23, § 4).
 *
 * Dérivée de la BBOX MONDE du trait et de son ancre EFFECTIVE, donc O(1) et sans
 * toucher à la géométrie : lire les sommets par frame coûterait le parcours que
 * `refreshVisible` refuse. La bbox porte déjà la marge de rayon, donc la valeur
 * couvre le contour et pas seulement la ligne médiane.
 *
 * C'est la grandeur dont le constat n°23 a mesuré la loi : le rendu casse quand
 * elle dépasse ~10^15 px, et elle recule d'une décade par décade d'étendue de
 * trait. C'est exactement ce que T3 (le clip au visible) fait baisser.
 *
 * ⚠️ `zoomNoeud` est passé par l'appelant et non lu sur la caméra (phase 2) :
 * la bbox est en unités du NŒUD du trait, et la multiplier par le zoom de la
 * RACINE mélangerait deux référentiels dans un même produit (n°50). À la racine
 * — c'est-à-dire partout aujourd'hui — c'est `camera.zoom`, mot pour mot.
 */
function etendueEcran(s: StrokeRec, zoomNoeud: number): number {
  /**
   * ⚠️ T3 — SOUS LOUPE, C'EST LA GÉOMÉTRIE ÉMISE QUI FAIT FOI, PAS LA BBOX.
   * Le clip au visible ne change RIEN à la bbox du trait (le trait est toujours
   * long de 660 px) : continuer à la lire ici aurait rendu la sonde AVEUGLE au
   * correctif — elle aurait annoncé 5e17 px sur un mesh qui n'en porte plus que
   * 1e4, c'est-à-dire l'indicateur menteur de la leçon n°43 retourné, cette
   * fois vers le pessimisme. `etendue` est relevée sur les sommets écrits
   * (`StrokeGeometry.etendue`), en px de DESSIN.
   *
   * ⚠️ LE FACTEUR EST `zoomNoeud / drawZoom`, ET LE `zoomNoeud` EST CELUI DE LA
   * RESTAURATION (8a74b0a), PAS `camera.zoom`. Les deux moitiés de la fonction
   * doivent ramener à l'écran par le MÊME référentiel, sinon la sonde
   * comparerait une valeur du nœud du trait à une valeur de la racine et son
   * `max` ne voudrait rien dire (n°50 — c'est exactement le mélange que le
   * commentaire ci-dessus interdit à la branche bbox). À la racine, `zoomNoeud`
   * vaut `camera.zoom` mot pour mot, donc ce chemin est celui mesuré au banc.
   * `drawZoom` reste le zoom du TRACÉ : c'est ce qui fait de `zoomNoeud /
   * drawZoom` le zoom APPARENT, le facteur de l'échelle du mesh.
   *
   * `-1` (non mesurée : clip désarmé, ou pose antérieure au premier
   * `poserMeshDeTrait`) retombe sur la dérivation par bbox ci-dessous, qui reste
   * la seule juste pour un trait resté au champ.
   */
  const a = ancresLoupe.get(s)
  if (a !== undefined && a.etendue >= 0) return (a.etendue * zoomNoeud) / s.drawZoom
  const ax = ancreX(s)
  const ay = ancreY(s)
  return (
    Math.max(
      Math.abs(s.wx0 - ax),
      Math.abs(s.wx1 - ax),
      Math.abs(s.wy0 - ay),
      Math.abs(s.wy1 - ay),
    ) * zoomNoeud
  )
}

/**
 * LA PRÉCISION D'ÉCRAN DE LA POSE COURANTE (T4) — de combien de PIXELS l'encre
 * la plus mal placée de la vue peut être déplacée par la quantification f32.
 *
 * `erreurPx = pireA × 2⁻²⁴`, la loi du §1.3 de `docs/zoom-profond.md`, vérifiée
 * au banc contre l'instrument sous-pixel du bord. `source` dit d'où vient le
 * pire : `'loupe'` (un trait ré-ancré, donc la valeur que la phase 1 a achetée)
 * ou `'champ'` (un trait resté sur son ancre de cellule). Sans le référentiel,
 * le nombre ne veut rien dire (leçon n°50) — d'où le champ, et non un commentaire.
 *
 * `armee` dit si le mécanisme est en service (`?reancrage=0` l'éteint). Il est
 * SÉPARÉ de la mesure, et c'est délibéré : désarmée, la sonde continue de dire
 * la précision RÉELLE de la pose — elle montre le mur au lieu de le cacher.
 * Rendre « 0 » aurait annoncé un moteur parfait au pire de sa quantification,
 * c'est-à-dire l'indicateur menteur de la leçon n°43 ; et c'est cette continuité
 * qui permet au banc de CONFRONTER la sonde au pixel des deux côtés.
 *
 * ⚠️ **CE QU'ELLE N'EST PAS** : un appel par frame. Elle ALLOUE (un objet), donc
 * le ticker ne l'appelle jamais — il lit `loupePireA` directement. Ses clients
 * sont les sondes de banc et, à terme, **le clamp de zoom de la lame 1, qui
 * pourra y raffiner sa butée au lieu de la coder** ; ce branchement-là est une
 * AUTRE tranche, et T4 ne le fait pas (un diff, un sujet).
 */
function precisionEcran(): {
  pireA: number
  erreurPx: number
  pireEtendue: number
  erreurAncrePx: number
  source: 'champ' | 'loupe' | 'etendue'
  armee: boolean
  vus: number
} {
  const domineEtendue = loupePireEtendue > loupePireA
  return {
    pireA: loupePireA,
    /** Le SECOND terme, publié à part : c'est son rapport à `pireA` qui dit ce
     * que le clip au visible (T3) a à gagner. */
    pireEtendue: loupePireEtendue,
    erreurPx: Math.max(loupePireA, loupePireEtendue) * 2 ** -24,
    /** L'erreur du seul terme d'ancre — gardée pour que la campagne zoom puisse
     * confronter la sonde d'AVANT le constat n°23 à celle d'après sans rejouer
     * la mesure. */
    erreurAncrePx: loupePireA * 2 ** -24,
    source: domineEtendue ? 'etendue' : loupePireSource === 1 ? 'loupe' : 'champ',
    armee: reancrageActif,
    vus: loupeVus,
  }
}

// --- visibilité : requête quadtree + file de montage budgétée ---
let mounted: StrokeRec[] = []
const mountQueue: StrokeRec[] = []
let epoch = 0
/** Vue trop dense pour des meshes individuels → tuiles raster. */
/**
 * LES NŒUDS ACTIFS — la chaîne du nœud de la caméra jusqu'à la racine.
 *
 * Ce sont les seuls dont l'encre peut se voir : un nœud PLUS PROFOND que la
 * caméra a une encre dont la taille apparente est sous le pixel (le culling par
 * `minWorld` la rejetterait de toute façon), et un nœud d'une autre BRANCHE
 * n'est pas dans le champ. Ne pas les interroger, c'est aussi **ce qui démonte
 * leurs traits** : un trait qu'aucune requête ne visite garde une `epoch`
 * périmée, et la passe de démontage l'enlève. Le « démontage d'un nœud sorti de
 * la bande » n'est donc pas un mécanisme de plus — c'est une conséquence.
 *
 * Tampon de module réutilisé : cette liste se refait à chaque frame et une
 * allocation par frame dans `refreshVisible` serait de la pression GC dans le
 * chemin chaud.
 */
/**
 * LE `nd` D'UN ENREGISTREMENT, VALIDÉ — et **jamais fatal**.
 *
 * Un `nd` absent vaut la racine (c'est tout document écrit avant la phase 2).
 * Un `nd` que la table ne connaît pas est COMPTÉ puis rabattu sur la racine :
 * le trait revient au mauvais étage, mais **il revient**. Le jeter serait la
 * pire des réponses — perdre de l'encre parce qu'on ne sait plus où elle vit.
 */
let ndInconnus = 0
function ndRestaure(nd: unknown): number {
  // `ndValide` D'ABORD — et le paramètre est `unknown`, pas `number | undefined`.
  // Un champ déclaré `number` ne l'est pas au chargement : une chaîne `"1"` y
  // survit, et elle traversait tout, jusqu'à un index fantôme que personne
  // n'interroge (invisible ET muet). La règle est partagée par les six
  // surfaces, une seule écriture.
  const v = ndValide(nd)
  if (v === 0) return 0
  if (camera.table.get(v) === undefined) {
    ndInconnus++
    return 0
  }
  return v
}

const tamponNoeuds: number[] = []
function noeudsActifs(): number[] {
  tamponNoeuds.length = 0
  let cur = camera.node
  for (;;) {
    tamponNoeuds.push(cur)
    const n = camera.table.get(cur)
    if (n === undefined || n.parent === RACINE_ETAGE) break
    cur = n.parent
  }
  return tamponNoeuds
}

let farMode = false

function refreshVisible(): void {
  epoch++
  const margin = 32 / camera.zoom
  // Le rectangle MONDE de la vue est dérivé en UN endroit (T22) : sous rotation
  // c'est l'AABB du quad penché, jusqu'à ×2 de surface à 45° (mur n°6). Le
  // filtre par bbox de trait qui suit ne bouge pas — il reçoit juste un
  // rectangle plus large, donc plus de candidats, jamais moins.
  const [wx0, wy0, wx1, wy1] = camera.viewWorldBounds(margin)
  /**
   * Le viewport PENCHÉ, quand il l'est (T23). L'AABB ci-dessus attrape jusqu'à
   * ~×1,9 d'items de plus à 45°, tous hors écran, et ce n'est pas leur coût qui
   * pose problème (mesuré : 0,1 ms) — c'est que `farMode` se décide sur ce
   * compte. Mesuré à 100 000 traits, même zoom : 2 443 items à 0° contre 4 806
   * à 45°, dont 2 576 seulement à l'écran ; le seuil de 3 500 était franchi par
   * les COINS, et le moteur basculait en champ lointain pour un canevas
   * simplement penché — c'est-à-dire qu'il montrait des tuiles là où il doit
   * montrer des chunks (leçon n°31 : un rendu approximatif ne s'affiche jamais
   * à une échelle où son approximation ment).
   *
   * `null` à angle 0 : la requête est alors littéralement celle d'avant.
   */
  const quad = camera.viewQuad(margin)
  // (`minWorld` est calculé PAR NŒUD dans la boucle ci-dessous : le seuil est en
  // px écran, et sa conversion en unités de monde dépend du zoom du nœud.)
  /** Candidats à la loupe, loupes à rendre, loupes à RECALER — relevés pendant
   * la requête et traités après elle. Tampons de fonction : la vue en contient
   * une poignée. `pGrille` est calculé UNE fois par passe, pas par trait. */
  const candidatsLoupe: StrokeRec[] = []
  const rendusLoupe: StrokeRec[] = []
  const recalesLoupe: StrokeRec[] = []
  /** Loupes dont la FENÊTRE tessellée ne couvre plus la vue (T3) — voir
   * `fenetreCouvre`. Liste à part de `recalesLoupe` parce que leur ancre, elle,
   * n'a PAS bougé : c'est une re-tessellation forcée, et elle se compte à part. */
  const forcesLoupe: StrokeRec[] = []
  /** Loupes SANS mesh sorties de l'écran (T3) — elles ne sont pas dans
   * `mounted`, donc la boucle de démontage ne les rendrait jamais. */
  const orphelinsLoupe: StrokeRec[] = []
  const pGrille = ancreGrille()
  /** Pire `A` du rendu, relevé PENDANT la requête (T4) — cf. `loupePireA`. Une
   * locale plutôt que l'écriture directe du module : la requête peut ne pas
   * tourner du tout (vue dense), et le module doit alors dire « rien de mesuré »
   * plutôt que garder la valeur d'une pose précédente (leçon n°51). */
  let pireA = 0
  let pireSource = 0
  /** Pire ÉTENDUE écran de la passe (constat n°23 § 5a) — même statut de locale
   * que `pireA`, et pour la même raison : une passe qui ne tourne pas doit
   * publier « rien de mesuré », pas la valeur d'une pose précédente (n°51). */
  let pireEtendue = 0
  let vus = 0

  // Densité mesurée SANS filtre de taille : au dézoom extrême les traits
  // passent tous sous le seuil apparent mais doivent rester visibles (tuiles).
  const noeuds = noeudsActifs()
  // La densité se compte sur TOUS les nœuds actifs : `farMode` décide de montrer
  // des tuiles au lieu des chunks, et il ne peut pas se décider sur une partie
  // du document. Le quad n'est raffiné que pour le nœud de la caméra ; pour les
  // autres, `null` rend l'AABB seule — donc PLUS de candidats, jamais moins
  // (le filtre par bbox de trait qui suit ne change pas). Conservateur par
  // construction, et dit ici plutôt que découvert plus tard.
  let densite = 0
  for (const nd of noeuds) {
    if (!camera.bornesVue(nd, 32)) continue
    densite += indexFor(nd).count(
      camera.bx0,
      camera.by0,
      camera.bx1,
      camera.by1,
      0,
      MAX_MOUNTED + 1 - densite,
      nd === camera.node ? quad : null,
    )
    if (densite > MAX_MOUNTED) break
  }
  farMode = densite > MAX_MOUNTED
  if (!farMode) {
    for (const nd of noeuds) {
      if (!camera.bornesVue(nd, 32)) continue
      // ⚠️ CAPTURÉS EN LOCALES : `bornesVue` et `poserVue` écrivent dans des
      // scalaires de la caméra, et le rappel de `query` peut les réécrire. Les
      // lire APRÈS la requête donnerait les bornes d'un autre nœud.
      const nx0 = camera.bx0
      const ny0 = camera.by0
      const nx1 = camera.bx1
      const ny1 = camera.by1
      // Le seuil de taille est en px ÉCRAN converti par le zoom DU NŒUD : un
      // `minWorld` de racine appliqué à un nœud rejetterait 2³² fois trop.
      const zNd = camera.vueZoom
      const minWorldNd = BASE_MIN_PX / zNd
      indexFor(nd).query(nx0, ny0, nx1, ny1, minWorldNd, (id) => {
      const s = strokes[id]!
      if (s.thicknessLocked) return // traités à part (taille écran constante)
      if (!useChunks && s.erase) return // gomme pixel : chunks uniquement
      s.epoch = epoch
      if (s.dragging) return // mesh temporaire du déplacement : jamais remis en file
      // Parent d'une découpe EN ATTENTE : hors champ, rendu par ses meshes
      // d'aperçu. Le remonter le ferait apparaître EN DOUBLE (et en fondu de
      // naissance) sous ses propres tronçons — même règle que `dragging`.
      if (s.previewSplit) return
      // LOUPE : le trait vit sur un mesh individuel, donc c'est la présence de ce
      // mesh — et pas celle d'une entrée de champ — qui dit s'il est monté.
      // Interroger le champ ici le remettrait en file à chaque frame.
      // ⚠️ `loupeATesseller` REMPLACE `!!s.mesh` POUR LES SEULES LOUPES, et il
      // faut le lire dans ce sens : « ce trait a-t-il encore une tessellation à
      // recevoir ? ». Depuis T3, une loupe peut légitimement n'avoir AUCUN mesh
      // (sa fenêtre ne contient rien), et `!!s.mesh` la remettait alors en file
      // à chaque frame — cf. `videZoom`.
      if (!s.queued && !(useChunks && !s.loupe ? stack.fieldFor(s.layerId, s.nd ?? 0).has(s.id) : loupeATesseller(s))) {
        s.queued = true
        mountQueue.push(s)
      }
      // LE DÉCLENCHEUR DE LA LOUPE — décidé ici (on tient la liste des traits
      // VISIBLES, c'est-à-dire exactement les candidats), APPLIQUÉ après la
      // requête : `poserLoupe` retire du champ et tessèle, deux choses qu'on ne
      // fait pas au milieu d'un parcours de quadtree.
      // ⚠️ PAS DE `useChunks` ICI, et c'est mesuré : en `?legacy=1` le trait vit
      // DÉJÀ sur un mesh individuel, ancré sur son origine — donc il souffre du
      // MÊME mur, et la loupe y est presque gratuite (elle ne fait que déplacer
      // l'ancre d'un mesh qui existe). Gater le déclencheur sur le moteur chunké
      // laissait le legacy à son mur d'origine : l'oracle l'a dit en une ligne
      // (« legacy 10^6 contre direct 10^10 »).
      /**
       * Le pire `A` du RENDU (T4) : celui de la loupe quand le trait en porte
       * une, celui du champ sinon. C'est la grandeur que `precisionEcran()`
       * publie — ce que la géométrie AFFICHÉE vaut, et non ce qu'elle vaudrait.
       *
       * ⚠️ **HORS DE LA GARDE `reancrageActif`, ET C'EST LE POINT** : la
       * précision d'écran est une propriété de la POSE, pas du mécanisme. La
       * mettre sous la garde rendait « 0 » avec `?reancrage=0` — c'est-à-dire
       * qu'un moteur au pire de sa quantification se serait annoncé PARFAIT.
       * Ici, la sonde désarmée montre le mur au lieu de le cacher, et c'est ce
       * qui la rend confrontable au pixel (le cas d'accord du banc).
       */
      const aRen = s.loupe ? aRendu(s) : aChamp(s)
      vus++
      if (aRen > pireA) {
        pireA = aRen
        pireSource = s.loupe ? 1 : 0
      }
      // LE SECOND TERME (constat n°23 § 5a) : relevé dans la MÊME boucle et sur
      // les MÊMES traits que `A`, sans quoi les deux moitiés de la loi
      // parleraient de deux populations et leur `max` ne voudrait rien dire.
      // `zNd` est le zoom du nœud parcouru : la bbox du trait est dans SES
      // unités (phase 2), et le zoom de la racine y serait un facteur étranger.
      const eRen = etendueEcran(s, zNd)
      if (eRen > pireEtendue) pireEtendue = eRen
      if (reancrageActif && !s.thicknessLocked && !s.dragging) {
        const a = aChamp(s)
        if (!s.loupe ? a > LOUPE_A_HAUT : a > LOUPE_A_BAS) {
          if (!s.loupe) candidatsLoupe.push(s)
          else if (ancreX(s) !== pGrille.x || ancreY(s) !== pGrille.y) recalesLoupe.push(s)
          else if (!fenetreCouvre(s, wx0, wy0, wx1, wy1)) {
            // LE SECOND PRÉDICAT (T3) — celui qui n'est jamais censé parler.
            // Il n'est pas ici « au cas où » : c'est le FALSIFIABLE de la
            // tranche. Le raisonnement qui dit que l'ancre bouge toujours la
            // première (cf. `LOUPE_FENETRE_M`) est un raisonnement ; ce
            // compteur est la mesure. S'il monte, c'est le raisonnement qui est
            // faux, et le rendu est réparé pendant qu'on l'apprend.
            forcesLoupe.push(s)
          }
        } else if (s.loupe) rendusLoupe.push(s)
      }
      }, nd === camera.node ? quad : null)
    }
    // Remplissage dans l'ordre de la pile, DESSUS D'ABORD (pop prend la fin
    // → ids croissants en file = récents montés en premier). Un trait plus
    // ancien arrive ensuite SOUS le récent (depth buffer) : son recouvrement
    // n'est jamais montré — fini le trait qui apparaît puis « disparaît à
    // la superposition » pendant un remplissage à froid (retour Reda).
    if (mountQueue.length > 1) mountQueue.sort((a, b) => a.order - b.order)
    /**
     * LES LOUPES VIDES SORTIES DE L'ÉCRAN (T3) — la porte que le clip a ouverte
     * dans la liste de la leçon n°49.
     *
     * Une loupe dont la fenêtre ne contient rien n'a PAS de mesh, donc elle
     * n'est pas dans `mounted`, donc la boucle « LOUPE HORS ÉCRAN » plus bas ne
     * la voit pas : elle tiendrait sa place sous le plafond de 24 pour un trait
     * qu'on ne regarde plus, et on cesserait de ré-ancrer ceux qu'on regarde.
     * Le balayage est borné par le plafond lui-même (24 entrées), et il ne
     * tourne que sous `!farMode`, c'est-à-dire quand la requête a bien mis les
     * `epoch` à jour — sans quoi il rendrait TOUTES les loupes d'un coup.
     */
    if (ancresLoupe.size > 0) {
      for (const s of ancresLoupe.keys()) {
        if (!s.mesh && s.epoch !== epoch) orphelinsLoupe.push(s)
      }
    }
  } else {
    // Mode tuiles : les traits récents restent montés (visibles avant que
    // leurs tuiles soient recuites), et tant que les tuiles ne couvrent pas
    // la vue, on garde AUSSI les meshes déjà montés — jamais d'écran blanc
    // pendant la cuisson.
    for (const s of recentStrokes) {
      if (!s.deleted && s.wx0 <= wx1 && s.wx1 >= wx0 && s.wy0 <= wy1 && s.wy1 >= wy0) {
        s.epoch = epoch
      }
    }
    if (!tiles.coverageComplete) {
      for (const s of mounted) s.epoch = epoch
    }
  }
  // Les traits verrouillés ont une taille écran constante : jamais filtrés
  // par la taille apparente, marge en unités monde = rayon écran / zoom.
  for (const s of lockedStrokes) {
    if (s.deleted) continue
    // Un trait VERROUILLÉ n'est jamais dans le champ de chunks : son aperçu de
    // découpe remplace son mesh, cette boucle ne doit donc pas le re-mettre en
    // file (elle est le SEUL chemin de montage des verrouillés).
    if (s.previewSplit) continue
    const mr = s.brush.size / camera.zoom
    if (
      s.originX + s.maxX / s.drawZoom + mr >= wx0 &&
      s.originX + s.minX / s.drawZoom - mr <= wx1 &&
      s.originY + s.maxY / s.drawZoom + mr >= wy0 &&
      s.originY + s.minY / s.drawZoom - mr <= wy1
    ) {
      s.epoch = epoch
      if (!s.mesh && !s.queued) {
        s.queued = true
        mountQueue.push(s)
      }
    }
  }

  // LES BASCULES DE LOUPE, hors de la requête. La descente d'abord : rendre une
  // loupe libère une place sous le plafond, mais on ne veut pas qu'un trait
  // rendu à cette frame reprenne la place d'un autre à la même frame.
  // Publication du pire `A` (T4). Écrit à CHAQUE passe, y compris quand la
  // requête n'a rien vu : `precisionEcran()` doit dire « 0 » sur une vue vide,
  // jamais la précision d'une pose qu'on a quittée.
  loupePireA = pireA
  loupePireSource = pireSource
  loupePireEtendue = pireEtendue
  loupeVus = vus
  for (const s of rendusLoupe) retirerLoupe(s, true)
  // `remonter: false` : ces traits sont HORS écran (c'est leur définition ici).
  // Ils referont leur entrée par le chemin normal, en fondu, quand ils
  // reviendront — là ils APPARAISSENT vraiment, donc le fondu est juste.
  for (const s of orphelinsLoupe) retirerLoupe(s, false)
  for (const s of recalesLoupe) recalerLoupe(s, pGrille.x, pGrille.y)
  for (const s of forcesLoupe) {
    loupeRetessFenetre++
    recalerLoupe(s, ancreX(s), ancreY(s), true)
  }
  for (const s of candidatsLoupe) {
    if (ancresLoupe.size >= LOUPE_MAX) {
      // PLAFOND ATTEINT : on n'en ré-ancre aucune de plus. L'ancien rendu reste
      // — dégradé mais PRÉSENT, jamais un écran vide — et le dépassement se DIT
      // par la sonde au lieu de se subir en silence.
      loupePlafond = true
      break
    }
    poserLoupe(s, pGrille.x, pGrille.y)
  }
  if (ancresLoupe.size < LOUPE_MAX) loupePlafond = false

  // Démonte ce qui est sorti du champ (ou passé sous le seuil). Un trait en
  // cours de DÉPLACEMENT est épinglé : il n'est plus dans le champ de chunks
  // et son seul rendu est ce mesh. Le démonter (sortie de l'écran pendant le
  // geste, ou vue dense où la requête quadtree ne tourne pas) le rendrait
  // invisible jusqu'au lâcher — le bug d'origine par un autre chemin.
  // `removeStroke` remet `dragging` à faux : aucun supprimé ne survit ici.
  const still: StrokeRec[] = []
  for (const s of mounted) {
    if (s.dragging || (s.epoch === epoch && !s.deleted)) still.push(s)
    // LOUPE HORS ÉCRAN : elle est rendue au lieu d'être seulement démontée —
    // sans ça le trait resterait hors du champ ET sans mesh, invisible au
    // retour, et sa place sous le plafond serait tenue par un absent. Il
    // reviendra par le chemin normal, en fondu : là il APPARAÎT vraiment.
    else if (s.loupe) retirerLoupe(s, false)
    else unmountStroke(s)
  }
  mounted = still
}

/**
 * @param capture — DRAIN D'EXPORT (vague 7, T1). Deux différences, et deux
 * seulement. **(a)** La tranche de temps est plus large : il n'y a pas de frame
 * à préserver, l'appelant tient son propre plafond et refuse si le drain n'a pas
 * fini. **(b)** JAMAIS de montage GROSSIER — un chunk cuit au détail 1 se
 * raffine à la frame suivante quand on dessine, mais une image, elle, ne se
 * rattrape pas : le grossier y serait définitif (leçon n°50, le LOD menteur).
 */
function processMountQueue(capture = false): void {
  // Budget TEMPS (pas un compte fixe) : le remplissage d'une zone froide ne
  // vole jamais la frame — c'était une source majeure de saccades. En
  // surcharge (> 400 en attente), montage grossier : couvrir d'abord,
  // le LOD raffine ensuite.
  const deadline = performance.now() + (capture ? 25 : useChunks ? 2.5 : 1.5)
  let budget = capture ? Infinity : useChunks ? 300 : MOUNT_BUDGET
  const coarse = !capture && mountQueue.length > 400
  while (budget > 0 && mountQueue.length > 0 && performance.now() < deadline) {
    const s = mountQueue.pop()!
    s.queued = false
    // `dragging` / `previewSplit` : le trait a pu être mis en file AVANT le
    // début du geste ; le monter maintenant écraserait `s.mesh` sans démonter
    // l'ancien → mesh orphelin visible à jamais à l'ancienne position (leçons
    // 34-35, et le trou (b) de la leçon n°49 rejoué à l'identique).
    if (s.epoch !== epoch || s.deleted || s.dragging || s.previewSplit) continue
    if (useChunks && !s.thicknessLocked && !s.loupe) {
      if (!stack.fieldFor(s.layerId, s.nd ?? 0).has(s.id)) {
        // montage différé (zone froide) : le trait émerge en fondu — jamais
        // d'apparition sèche pendant un zoom (les « traits fantômes »)
        mountStroke(s, true, coarse)
        stack.touch(s.layerId) // vignette à jour quand le montage aboutit
        budget--
      }
      continue // résident en chunk : pas de liste mounted, pas de démontage
    }
    if (s.mesh) continue
    if (mounted.length >= MAX_MOUNTED * 1.2) break // garde-fou dur
    mountStroke(s)
    if (s.mesh) {
      mounted.push(s)
      stack.touch(s.layerId)
      budget--
    }
  }
}

function layoutMounted(): void {
  for (const s of mounted) layoutStroke(s)
}

/** Place l'aperçu d'UNE découpe en attente. Les tronçons sont exprimés dans le
 * repère LOCAL DU PARENT (px de dessin) : un seul couple position/échelle, posé
 * sur leur conteneur, les place tous — exactement comme `layoutStroke` place le
 * mesh d'un trait. Appelé aussi À LA CRÉATION du conteneur : un objet ajouté à
 * la scène après le layout de la frame doit être positionné tout de suite
 * (leçons n°9 et 34), jamais « au prochain layout ». */
function layoutPreviewOf(s: StrokeRec, host: Container): void {
  host.position.set(
    camera.worldToScreenX(s.originX, s.originY),
    camera.worldToScreenY(s.originX, s.originY),
  )
  host.scale.set(camera.zoom / s.drawZoom)
  host.rotation = camera.angle
}

function layoutPreview(): void {
  if (previewSplits.size === 0) return // aucun aperçu : coût nul hors sélection
  for (const [id, v] of previewSplits) layoutPreviewOf(strokes[id]!, v.host)
}

// --- outils / palette / coquille ---
const tools = new Tools()
/** Pipette armée par le bouton du popover de brosse (un coup). */
let pipetteArmed = false
/** Curseur de pipette (dessin ORIGINAL, jamais un asset copié) : la marque qui
 * suit la pointe pendant que l'outil est armé. Point chaud à l'entrée du bec. */
const PIPETTE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">' +
  '<path d="M4 16v-2.5L12.6 4.9l2.5 2.5L6.5 16z" fill="#fff" stroke="#1c1c1f" stroke-width="1.3" stroke-linejoin="round"/>' +
  '<path d="M13.4 4.1l1-1a1.8 1.8 0 0 1 2.5 2.5l-1 1z" fill="#fff" stroke="#1c1c1f" stroke-width="1.3" stroke-linejoin="round"/>' +
  '</svg>'
const PIPETTE_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(PIPETTE_SVG)}") 4 16, crosshair`

/**
 * Arme / désarme la pipette EN UN SEUL POINT — l'état et ses trois indicateurs
 * ne peuvent donc pas diverger. Deux d'entre eux survivent à la fermeture du
 * popover où vit le bouton : la marque sur le bouton Modify de la sidebar
 * (classe `pipette`, DISTINCTE d'`actif` que le Brush Studio pilote — sinon
 * ouvrir les réglages effacerait la marque) et le curseur du canvas. Sorties :
 * le clic qui prélève, un re-clic sur le bouton, Échap. Règle UX de Reda :
 * jamais d'état sans indicateur NI sortie.
 *
 * LE CURSEUR PASSE PAR LE CANAL DE PIXI, et pas seulement par le style du
 * canvas. L'`EventSystem` de Pixi possède ce curseur : à chaque changement de
 * mode de survol il appelle `setCursor(mode)`, qui écrit
 * `cursorStyles[mode]` dans `domElement.style.cursor` — et `cursorStyles.default`
 * vaut `'inherit'`. Notre écriture directe était donc effacée par la sienne au
 * premier mouvement de pointeur sur le canvas : la pipette restait armée, mais
 * son indice le plus direct s'éteignait en silence (mesuré : `url(...)` →
 * `inherit` en UN `pointermove`). En déclarant le style du mode `default`, sa
 * réécriture dit désormais la MÊME chose que la nôtre.
 *
 * Les DEUX écritures sont nécessaires, et ce n'est pas une ceinture-bretelles :
 * `setCursor` mémoïse sur le MODE (`_currentCursor`), pas sur le style. Changer
 * `cursorStyles.default` seul ne s'appliquerait qu'au prochain CHANGEMENT de
 * mode — c'est-à-dire pas avant un survol d'objet interactif, donc peut-être
 * jamais. L'écriture directe donne l'effet immédiat, l'entrée de `cursorStyles`
 * le rend durable.
 *
 * Déclarée en tête de module (leçon n°11) : elle est passée à `tools.install`
 * via `onPipette` et lit `surface`/`toast`, tous deux déclarés plus bas — sûr
 * parce qu'aucun chemin d'initialisation ne l'appelle (seuls un écouteur de
 * bouton et le clavier le font).
 */
function setPipette(on: boolean): void {
  pipetteArmed = on
  document.getElementById('btn-pipette')?.classList.toggle('actif', on)
  document.getElementById('btn-modify')?.classList.toggle('pipette', on)
  // `'inherit'` au repos, et non `''` : c'est la valeur d'origine de Pixi, et
  // c'est elle qui laisse le canvas hériter du `crosshair` de `#app`.
  app.renderer.events.cursorStyles.default = on ? PIPETTE_CURSOR : 'inherit'
  surface.style.cursor = on ? PIPETTE_CURSOR : ''
  // La loupe suit l'état de la pipette, jamais l'inverse : désarmer l'éteint.
  // Son CALIBRAGE, lui, survit (cf. `finLoupe`). Un état sans sortie serait
  // exactement ce que la règle UX interdit — ici la sortie est la même que celle
  // de la pipette.
  if (!on) finLoupe()
  if (on) toast('Pipette armée — cliquez sur le canvas (Échap pour annuler)')
}

/**
 * ═══════════ LOUPE DE PIPETTE (vague 5, T10) ═══════════
 *
 * Un cercle SCINDÉ qui suit la pointe pendant que la pipette est armée (ou que
 * `⌥` est tenu) : couleur visée en haut, couleur courante en bas. Parité
 * handbook § Color — c'est le réticule scindé du sélecteur, sorti sur le canvas.
 *
 * ═══ LE POINT CHAUD, ET LES TROIS BORNES QUI LE TIENNENT ═══
 *
 * `extract.pixels` n'est PAS une lecture du back buffer : Pixi RE-REND la cible
 * dans une texture puis fait un `readPixels` synchrone. Le coût suit donc la
 * scène, pas la taille du cadre — une loupe naïve appelée à chaque
 * `pointermove` (jusqu'à 120/s, et davantage avec les événements coalescés)
 * ferait autant de re-rendus complets par seconde.
 *
 *  (a) **ZÉRO coût désarmée.** Tout ce bloc est derrière `loupeArmee()` ; le
 *      `pointermove` du canvas n'y coûte qu'une comparaison. Le compteur
 *      `lecturesPipette` de `__encre.pipette()` doit rester à 0 après avoir
 *      promené la pointe pipette au repos — c'est la preuve, pas l'intention.
 *  (b) **UNE lecture par FRAME au plus, et jamais dans un gestionnaire.** Le
 *      `pointermove` ne fait qu'écrire deux nombres et lever un drapeau ; la
 *      lecture a lieu en fin de ticker, une fois la composition faite. La
 *      contre-preuve est câblée (`__encre.pipetteSabotage(true)` lit DANS le
 *      gestionnaire) : sans elle, « une par frame » ne serait qu'une phrase.
 *  (c) **Le coût est MESURÉ, et il se défend tout seul.** Chaque lecture est
 *      chronométrée ; au-delà du budget, la loupe passe d'elle-même en régime
 *      « au repos » (elle ne lit plus qu'une fois la pointe immobile). Je ne
 *      peux pas mesurer un stall GPU hors navigateur : plutôt que de parier sur
 *      un chiffre, le code le lit et s'adapte. `__encre.pipette()` rend la
 *      médiane, le pire cas et le régime courant.
 *
 * Le régime ne remonte JAMAIS tout seul de « repos » vers « direct » : une
 * hystérésis qui rebascule est une boucle qui s'auto-entretient, masquée par le
 * budget de temps (leçon n°33). Il ne se remet à neuf qu'au chargement de la
 * page — le calibrage se paie UNE fois par session, pas à chaque `⌥` (voir
 * `finLoupe`).
 *
 * ORDRE D'INITIALISATION (leçon n°11) : ce bloc vit à côté de `setPipette`, donc
 * AVANT `currentColor` et `stack.activeRoot`. C'est sûr pour la même raison que
 * `setPipette` juste au-dessus — aucun chemin d'initialisation n'appelle ces
 * fonctions : seuls le ticker et des écouteurs le font, longtemps après.
 */
const LOUPE_BUDGET_MS = 4
/** Seuil de l'ÉCHAPPÉE : le budget d'une frame à 120 Hz — la grandeur que tout
 * le projet défend. Cf. l'argument du double dans `lireLoupe`. */
const LOUPE_ECHAPPEE_MS = 8.33
/** Combien de lectures lentes CONSÉCUTIVES font sortir du régime « direct ». */
const LOUPE_LENTES_POUR_ECHAPPER = 2
/** Immobilité exigée en régime « repos » avant de relire. */
const LOUPE_REPOS_MS = 90
/** Nombre de lectures chronométrées qui décident du régime. */
const LOUPE_ECHANTILLONS = 8

const loupeEl = document.getElementById('loupe') as HTMLDivElement
const loupeHexaEl = document.getElementById('loupe-hexa') as HTMLSpanElement
/** `⌥` tenu — lu sur les ÉVÉNEMENTS pointeur eux-mêmes (aucun écouteur clavier
 * de plus), éteint au relâché de la touche. */
let loupeAlt = false
/** Position de la pointe. `loupePose` dit si elle a été VUE une fois : armer la
 * pipette au clavier ou au bouton ne donne aucune position, et afficher la
 * loupe en (0, 0) montrerait une couleur du coin de l'écran comme si c'était
 * celle qu'on vise (leçon n°85 — une valeur par défaut qui ressemble à une
 * valeur légitime). Tant que la pointe n'est pas passée, pas de loupe. */
let loupeX = 0
let loupeY = 0
let loupePose = false
/** La pointe a bougé depuis la dernière lecture : une lecture est DUE. */
let loupeSale = false
/** Instant du dernier mouvement — le régime « repos » attend qu'il vieillisse. */
let loupeBougeT = 0
let loupeHex = ''
/** Portée du prélèvement : le composite à l'écran, ou le calque ACTIF seul. */
let loupeCalque = false
let loupeRegime: 'direct' | 'repos' = 'direct'
/** Lectures lentes D'AFFILÉE, remises à zéro par la première lecture rapide :
 * c'est ce compteur qui distingue une pause du ramasse-miettes d'un document
 * devenu dense. Ne survit pas à une lecture normale, donc rien à démonter sur
 * une sortie de geste (leçon n°49 — l'état qui se dérive ne se désynchronise
 * pas). */
let loupeLentesDeSuite = 0
const loupeMs: number[] = []
/** Pire lecture de la SESSION — un maximum, comme la lecture d'inclinaison du
 * Studio : une valeur instantanée ne dirait rien du régime. Il inclut le
 * calibrage, donc la première lecture, qui est justement la plus chère. */
let loupeMsPire = 0
let lecturesPipette = 0
/** Contre-preuve de la borne (b), jamais vraie en production. */
let loupeSabotage = false
/** Ce que le DOM affiche déjà — aucune écriture qui ne change rien. */
let loupeVuHaut = ''
let loupeVuBas = ''
let loupeVuTexte = ''
let loupeVuX = -1
let loupeVuY = -1
let loupeVisible = false

/** La loupe doit-elle vivre ? Le ticker et la sonde de banc la lisent ici pour
 * ne pas avoir deux avis. Le `pointermove`, lui, prend `⌥` sur l'ÉVÉNEMENT — sa
 * valeur y est plus fraîche d'une frame que le miroir, et c'est lui qui écrit
 * le miroir. */
function loupeArmee(): boolean {
  return pipetteArmed || loupeAlt
}

/**
 * Sortie unique : désarmement, relâché de `⌥`, prélèvement, Échap, `blur`.
 *
 * LE CALIBRAGE NE PART PAS AVEC. `loupeRegime` et `loupeMs` survivent d'un
 * armement à l'autre et ne se remettent à neuf qu'au chargement de la page (ou
 * sur `__encre.pipetteReset()`, qui est une fenêtre de banc). Mesuré : les huit
 * lectures de calibrage coûtaient ~365 ms sous rasterisation logicielle, dont
 * **243 ms sur la toute première** — et les vider ici, c'était les repayer à
 * CHAQUE `⌥`. Le GPU, lui, ne change pas en cours de session : une mesure par
 * session suffit.
 *
 * CE QUE LA PERSISTANCE COÛTERAIT SANS L'ÉCHAPPÉE, et c'est la dérive INVERSE
 * qu'il ne faut pas oublier : un calibrage fait sur un document LÉGER décide
 * « direct », et ce verdict survivrait à un document devenu dense — la loupe
 * lirait alors en continu à douze millisecondes le coup, pour toute la session.
 * Dire « le régime ne peut qu'être trop prudent » n'aurait couvert qu'une moitié
 * du problème. D'où l'échappée du `finally` de `lireLoupe` : DEUX lectures
 * consécutives qui dépassent franchement le budget font basculer « direct » vers
 * « repos », même longtemps après le calibrage. La propriété qui compte est
 * intacte — le régime
 * ne bouge QUE vers le prudent, jamais l'inverse, donc aucune hystérésis, aucune
 * boucle (leçon n°33) —, elle a simplement deux déclencheurs au lieu d'un.
 */
function finLoupe(): void {
  loupeAlt = false
  loupePose = false
  loupeSale = false
  loupeVuX = -1
  loupeVuY = -1
  if (loupeVisible) {
    loupeVisible = false
    loupeEl.classList.remove('visible')
  }
}

/**
 * UNE lecture. Chronométrée, comptée, et c'est le seul endroit du fichier qui
 * appelle `extract.pixels` pour la loupe.
 *
 * La cible est soit le composite (`app.stage`, ce que l'œil voit — y compris le
 * fond de canvas et les calques du dessous), soit la racine du calque ACTIF
 * seul. Les deux donnent des réponses différentes sous un calque translucide,
 * et c'est précisément le choix que la bascule offre.
 */
function lireLoupe(): void {
  const t0 = performance.now()
  let hex = ''
  try {
    const out = app.renderer.extract.pixels({
      target: loupeCalque ? stack.activeRoot() : app.stage,
      frame: new Rectangle(loupeX, loupeY, 1, 1),
      resolution: 1,
    })
    const d = out.pixels
    // Alpha nul = il n'y a RIEN là (calque actif vide à cet endroit). On le DIT
    // au lieu de rendre le noir que le tampon contient : « rien » et « noir »
    // sont deux faits distincts, et les confondre ferait prélever une couleur
    // que personne n'a posée (leçons n°48 et n°85).
    hex =
      d[3]! === 0
        ? ''
        : '#' + [d[0]!, d[1]!, d[2]!].map((v) => v.toString(16).padStart(2, '0')).join('')
  } catch {
    // extraction indisponible : on garde la dernière bonne lecture
    return
  } finally {
    lecturesPipette++
    const ms = performance.now() - t0
    // LE PIRE SE TIENT À CHAQUE LECTURE, calibrage compris. Il ne s'écrivait
    // qu'APRÈS le remplissage des échantillons : un régime qui bascule en
    // « repos » dès la huitième lecture n'en faisait plus aucune, et la sonde
    // exposée annonçait « pire : 0 ms » là où la médiane valait 12,6. Une sonde
    // qui rend zéro quand la vérité est douze dit l'inverse du vrai (n°85).
    if (ms > loupeMsPire) loupeMsPire = ms
    if (loupeMs.length < LOUPE_ECHANTILLONS) {
      loupeMs.push(ms)
      // Le régime se décide sur la MÉDIANE des premières lectures, pas sur la
      // première : la toute première paie l'allocation de la texture de travail
      // et n'est représentative de rien.
      if (loupeMs.length === LOUPE_ECHANTILLONS) {
        const tri = [...loupeMs].sort((a, b) => a - b)
        if (tri[LOUPE_ECHANTILLONS >> 1]! > LOUPE_BUDGET_MS) loupeRegime = 'repos'
      }
    } else if (loupeRegime === 'direct') {
      /**
       * ÉCHAPPÉE VERS LE PRUDENT — la sortie d'un « direct » devenu faux.
       *
       * Le calibrage ne se refait pas (il se paierait à chaque `⌥`), donc sans
       * ceci un verdict « direct » rendu sur un document léger tiendrait pour la
       * session entière, même après trois mille traits de plus. Mesuré, échappée
       * neutralisée : la loupe continuait de lire 24 fois par passe sur des
       * lectures montées jusqu'à **17 SECONDES**.
       *
       * APRÈS LE CALIBRAGE SEULEMENT, et c'est le premier piège : la toute
       * première lecture coûte 68 à 565 ms (allocation de la texture de
       * travail), donc juger avant aurait fait basculer en « repos » dès le
       * premier coup d'œil, sur tous les documents, et rendu la médiane des
       * huit échantillons inutile.
       *
       * DEUX LECTURES LENTES CONSÉCUTIVES, et c'est le second piège — celui-là
       * mesuré, pas raisonné. Sur un ÉCHANTILLON UNIQUE, deux exécutions du même
       * banc sur le MÊME document de six traits ont rendu des verdicts opposés :
       * une lecture isolée à 10,7 ms (pour une médiane de 0,2) suffisait à
       * dégrader la loupe pour toute la session. Chez l'utilisateur ce serait une
       * loupe molle sur un canvas vide, indiscernable d'un bug (leçon n°64). Une
       * pause du ramasse-miettes ne produit pas deux lectures lentes d'affilée ;
       * un document réellement dense les produit en continu. Le prix de cette
       * certitude est UNE lecture lente de plus dans le vrai cas dense.
       *
       * Le seuil, lui, reste le double de celui du calibrage : `LOUPE_BUDGET_MS`
       * juge une MÉDIANE (la moitié du budget de frame, pour laisser vivre le
       * reste de la frame), ici on juge des échantillons pris un par un.
       */
      if (ms > LOUPE_ECHAPPEE_MS) {
        loupeLentesDeSuite++
        if (loupeLentesDeSuite >= LOUPE_LENTES_POUR_ECHAPPER) loupeRegime = 'repos'
      } else loupeLentesDeSuite = 0
    }
  }
  loupeHex = hex
}

/**
 * Fin de ticker : au plus UNE lecture, et une poignée d'écritures DOM qui ne
 * partent que si la valeur a changé. Appelée uniquement quand la loupe est
 * armée — sinon le ticker n'y coûte qu'une comparaison.
 */
function tickLoupe(): void {
  if (!loupePose) return
  if (!loupeVisible) {
    loupeVisible = true
    loupeEl.classList.add('visible')
  }
  // MÉMOÏSÉ comme les trois autres écritures : la pointe est immobile la
  // plupart des frames (on vise, on ne balaie pas), et une écriture de
  // `transform` par frame invaliderait la couche du compositeur pour rien.
  if (loupeX !== loupeVuX || loupeY !== loupeVuY) {
    loupeVuX = loupeX
    loupeVuY = loupeY
    loupeEl.style.transform = `translate(${loupeX}px, ${loupeY}px)`
  }
  if (loupeSale) {
    const repos = loupeRegime === 'repos' && performance.now() - loupeBougeT < LOUPE_REPOS_MS
    if (!repos) {
      loupeSale = false
      lireLoupe()
    }
  }
  const haut = loupeHex === '' ? 'transparent' : loupeHex
  if (haut !== loupeVuHaut || currentColor !== loupeVuBas) {
    loupeVuHaut = haut
    loupeVuBas = currentColor
    loupeEl.style.background = `linear-gradient(to bottom, ${haut} 0 50%, ${currentColor} 50% 100%)`
  }
  const texte =
    (loupeHex === '' ? 'rien ici' : loupeHex) +
    (loupeCalque ? ' · calque actif' : '') +
    (loupeRegime === 'repos' ? ' · au repos' : '')
  if (texte !== loupeVuTexte) {
    loupeVuTexte = texte
    loupeHexaEl.textContent = texte
  }
}

let currentColor: string = COULEURS[0]
// `toast` est une DÉCLARATION de fonction (hoistée) : la passer ici, avant sa
// ligne d'écriture, est sûr tant que la palette ne l'APPELLE pas pendant son
// installation — elle ne le fait qu'aux refus et aux snappings, bien plus tard.
// Son élément `toastEl`, lui, est un `const` déclaré plus bas (piège n°11).
const paletteApi = installPalette(
  (c) => {
    currentColor = c
    const dot = document.getElementById('pastille-couleur')
    if (dot) dot.style.background = c
  },
  toast,
  // Le fond de canvas, vu par le panneau couleur (thèmes, T8). `poser` est le
  // chemin ENGAGÉ, celui qui recuit le champ lointain — `commitBackgroundColor`
  // est une déclaration de fonction (hoistée), et elle n'est APPELÉE que sur un
  // choix de thème, donc bien après l'initialisation de `stack` et `tiles`.
  // Aucun thème n'est appliqué au démarrage : le fond restauré est déjà la
  // vérité du document, et le rejouer recuirait tout le champ lointain à chaque
  // ouverture pour rien.
  {
    lire: () => stack.background.color,
    poser: (hex) => commitBackgroundColor(hex),
  },
)

// Mesh du trait en cours : coordonnées écran, transform identité — le chemin
// pointeur→pixel le plus court possible.
const liveMesh = new MeshSimple({
  texture: textureFor(COULEURS[0]),
  vertices: new Float32Array(6),
  uvs: new Float32Array(6),
  indices: new Uint32Array(3),
})
liveMesh.autoUpdate = false
liveMesh.visible = false
// Le trait en cours vit DANS le calque actif : il est composé avec lui
// (sémantique « glaze » du surligneur), le chemin pointeur→pixel est inchangé.
stack.attachLive(liveMesh)

// Aperçu de la GOMME PIXEL : mesh TRANSPARENT qui écrit sa profondeur.
// Rendu en PREMIER enfant du root actif (avant les chunks) : le z=0 du pipe
// standard (→ 0,5 au depth buffer) passe devant tous les traits — tout ce
// qui se dessine ensuite est rejeté là où la gomme passe. Effacement live,
// zéro travail par pixel.
const transparentTex = (() => {
  const c = document.createElement('canvas')
  c.width = 2
  c.height = 2
  return Texture.from(c)
})()
const liveEraseMesh = new MeshSimple({
  texture: transparentTex,
  vertices: new Float32Array(6),
  uvs: new Float32Array(6),
  indices: new Uint32Array(3),
})
liveEraseMesh.autoUpdate = false
liveEraseMesh.visible = false
liveEraseMesh.state.depthTest = true
liveEraseMesh.state.depthMask = true
stack.attachLiveErase(liveEraseMesh)

/**
 * UNE SEULE PORTE pour l'apparence du ruban vif — couleur ET grain (8.9).
 *
 * Deux sites la franchissent (le posé, et la dynamique de couleur qui repeint
 * en cours de trait). Écrite deux fois, elle aurait divergé au premier des deux,
 * et le symptôme aurait été un trait qui perd son grain quand sa couleur bouge.
 *
 * Sans grain, la ligne exécutée est EXACTEMENT celle d'avant la tranche : même
 * texture unie, même teinte blanche implicite.
 */
function appliquerEncreVive(color: string): void {
  const grain = liveBrush.grain ?? 0
  if (grain > 0) {
    // UNE seule instance pour toute la session : le ruban vif est unique, et
    // il n'y a jamais deux gestes à la fois. Fabriquée à la première brosse
    // grainée — qui n'existe pas chez qui n'y touche jamais.
    shaderGrainVif ??= grainMeshShader()
    grainMeshEncre(shaderGrainVif, color, grain)
    poserMeshShader(liveMesh, shaderGrainVif)
  } else {
    // RETOUR au pipe STANDARD, et c'est la ligne qui garde le neutre : sans
    // elle, une brosse lisse choisie après une brosse grainée garderait le
    // shader de la précédente. `shader = null` est la bascule que lit
    // `GlMeshAdaptor.execute` (« pas de shader → celui du pipe »).
    poserMeshShader(liveMesh, null)
    liveMesh.texture = textureFor(color)
  }
  liveMesh.tint = 0xffffff
}

/**
 * Le shader de GRAIN du ruban vif (8.9) — UNE instance pour la session, posée
 * sur `liveMesh` quand la brosse est grainée et retirée quand elle ne l'est
 * plus. Déclaré ICI, en tête de module : `appliquerEncreVive` l'écrit, et tout
 * ce qui vit dans une fonction appelée pendant l'évaluation du module est un
 * piège à TDZ (leçon n°11, trois récidives).
 */
let shaderGrainVif: Shader | null = null
/** Tampon de la matrice écran → monde du ruban vif. Séparé de celui du ticker :
 * deux consommateurs, deux tampons, aucune dépendance d'ordre entre eux. */
const grainBufVif = new Float32Array(9)

function uploadLive(mesh: MeshSimple, geo: StrokeGeometry): void {
  const g = mesh.geometry
  g.getBuffer('aPosition').data = geo.positions.subarray(0, geo.vertexCount * 2)
  /**
   * LE REPÈRE DU GRAIN du ruban d'ENCRE (jamais l'aperçu de gomme, dont la
   * géométrie ne sert qu'à sculpter la profondeur).
   *
   * UNE MATRICE, et plus une boucle par sommet. Les sommets du ruban vif sont
   * en px ÉCRAN : `grainMatrice` — l'inverse exact de `worldToScreen` — les
   * ramène au MONDE, et le shader fait le produit par sommet, là où il est
   * gratuit. La première version écrivait ces coordonnées à la main dans
   * `geo.uvs` à chaque frame de tracé, donc sur le chemin pointeur→pixel ;
   * `scratchUv` redevient ce que son commentaire d'origine promettait : jamais
   * écrit, que des zéros.
   *
   * Le chunk, lui, n'a pas d'écran à défaire — ses sommets sont déjà rangés
   * dans une affine du monde (`uGrainMonde`). Deux repères, une seule
   * DESTINATION : les mêmes px monde × la même `uGrainEchelle`, lue dans le
   * MÊME groupe d'uniformes de frame. C'est cette égalité-là qui empêche le
   * grain de sauter au lâcher, et c'est ce que le banc de continuité mesure.
   */
  const n = geo.vertexCount
  if (mesh === liveMesh && shaderGrainVif !== null && (liveBrush.grain ?? 0) > 0) {
    grainMeshRepereMatrice(shaderGrainVif, grainMatrice(camera, grainBufVif))
  }
  g.getBuffer('aUV').data = geo.uvs.subarray(0, n * 2)
  g.indexBuffer.data = geo.indices.subarray(0, geo.indexCount)
}

/**
 * RÉPLIQUES DU RUBAN VIF (vague 8, T1 — décision A, §0-C du plan).
 *
 * N meshes qui PARTAGENT UNE géométrie : celle du ruban, uploadée une seule fois
 * par frame par `uploadLive`. Une réplique ne porte qu'une MATRICE — pas une
 * tessellation, pas un tableau de points, pas un buffer. Le coût de la symétrie
 * à l'écran est donc N appels de dessin, jamais N tessellations, et c'est ce qui
 * la rend abordable en temps réel.
 *
 * Une seule réserve, partagée par les deux rubans (encre et gomme) : un geste
 * n'est jamais les deux à la fois, et `synchroniser` re-pointe la géométrie, la
 * texture et l'état GPU vers la source du geste courant. Deux réserves auraient
 * été deux vérités à tenir d'accord pour rien (leçon n°66).
 */
const repliquesVives: Mesh[] = []

/**
 * Aligne une réplique sur sa source. Chaque écriture est GARDÉE par une
 * comparaison d'identité : les setters de Pixi sortent tôt sur une valeur
 * inchangée, mais `filters` ne le fait pas (il gèle une copie du tableau à
 * chaque appel), et cette fonction tourne une fois par frame pendant un tracé.
 */
function synchroniserReplique(rep: Mesh, src: MeshSimple): void {
  if (rep.geometry !== src.geometry) rep.geometry = src.geometry
  if (rep.state !== src.state) rep.state = src.state
  // GRAIN (8.9) : la MÊME instance de shader que la source — donc le même
  // repère écran → monde. Une réplique échantillonne ainsi le grain à la
  // position monde de la SOURCE et non à la sienne ; c'est exactement ce que
  // faisaient les UV partagées d'avant ce diff (elles vivaient dans la
  // géométrie commune), donc le comportement est inchangé au pixel.
  const sh = meshShader(src)
  if (meshShader(rep) !== sh) poserMeshShader(rep, sh)
  // La texture change EN COURS de trait quand Color Pressure pilote (T9) : elle
  // se relit donc à chaque frame, pas seulement au posé.
  rep.texture = src.texture
  const f = src.filters?.[0] ?? null
  if ((rep.filters?.[0] ?? null) !== f) rep.filters = f === null ? [] : [f]
  const bm = (src as unknown as { blendMode: string }).blendMode
  if ((rep as unknown as { blendMode: string }).blendMode !== bm) {
    ;(rep as unknown as { blendMode: string }).blendMode = bm
  }
}

/** Matrice RÉUTILISÉE : `setFromMatrix` la décompose et n'en garde rien, donc
 * une seule instance suffit pour toutes les répliques de toutes les frames. */
const matReplique = new Matrix()

/**
 * Pose les répliques du ruban pour la frame courante. Appelée depuis le ticker,
 * juste après `uploadLive` — donc au plus une fois par frame, jamais par point.
 * Sort sur une comparaison de booléen quand la symétrie est éteinte, c'est-à-dire
 * par défaut et pour toute la session de qui n'y touche pas.
 */
function majRepliquesVives(src: MeshSimple): void {
  if (!symetrieActive()) return
  const mats = matricesEcran(camera)
  const parent = src.parent
  for (let i = 0; i < mats.length; i++) {
    let rep = repliquesVives[i]
    /**
     * `destroyed` n'est pas une précaution de style : `LayerStack.deleteLayer` et
     * `restoreAll` détruisent le root d'un calque AVEC SES ENFANTS, et ils ne
     * connaissent que `live`/`liveErase`, qu'ils retirent explicitement. Une
     * réplique restée là serait détruite avec le calque et ressusciterait morte
     * au trait suivant. Deux gardes, et elles ne se remplacent pas : le retrait
     * du parent au lâcher (`cacherRepliquesVives`) ferme le cas courant, cette
     * ligne ferme celui d'une suppression de calque EN PLEIN geste.
     */
    if (rep === undefined || rep.destroyed) {
      rep = new Mesh({ geometry: src.geometry, texture: src.texture, state: src.state })
      repliquesVives[i] = rep
    }
    synchroniserReplique(rep, src)
    // Le ruban vif vit dans le root du calque ACTIF, et l'aperçu de gomme en
    // PREMIER enfant (avant les chunks, 3B.1) : une réplique se place là où sa
    // source est placée. Re-vérifié à chaque frame plutôt que suivi par un
    // drapeau — changer de calque déplace la source, et un état transitoire de
    // plus serait un état de plus à remettre à faux (leçon n°49).
    if (parent !== null && rep.parent !== parent) {
      rep.removeFromParent()
      if (src === liveEraseMesh) parent.addChildAt(rep, 0)
      else parent.addChild(rep)
    }
    const m = mats[i]!
    matReplique.set(m.a, m.b, m.c, m.d, m.tx, m.ty)
    // La réflexion a un DÉTERMINANT NÉGATIF : `decompose` la rend par un couple
    // de skews (rotation nulle), ce qui est exact — et rien ne cull par face
    // dans ce moteur (`State.for2d()` laisse `culling` à faux), donc le sens de
    // parcours inversé des triangles ne retire aucun pixel. Mesuré au banc.
    rep.setFromMatrix(matReplique)
    rep.visible = true
  }
  for (let i = mats.length; i < repliquesVives.length; i++) repliquesVives[i]!.visible = false
}

/** Les répliques suivent le ruban dans TOUTES ses sorties : lâcher, abandon,
 * Échap, changement d'outil (leçon n°49 — un état de geste se remet à faux sur
 * chaque chemin de sortie, pas sur le nominal). */
function cacherRepliquesVives(): void {
  for (const r of repliquesVives) {
    // `destroyed` ICI AUSSI, et pas seulement à la réutilisation : une
    // suppression de calque EN PLEIN geste détruit la réplique avec le root, et
    // ce lâcher-ci écrirait sur un objet mort. Le retrait du parent, lui, est
    // déjà couvert (un détruit n'a plus de parent) — c'est l'écriture de
    // `visible` qui manquait sa garde.
    if (r.destroyed) continue
    r.visible = false
    // Et elles QUITTENT le calque : hors d'un geste, une réplique ne doit être
    // l'enfant de personne. C'est ce qui la met hors d'atteinte de la
    // destruction d'un calque (`root.destroy({ children: true })`), et ça
    // n'ajoute aucun travail au chemin chaud — on est au lâcher.
    if (r.parent !== null) r.removeFromParent()
  }
}

// Visuels d'outillage (hors chemin chaud) : curseur de gomme, tracé du lasso,
// cadre de sélection.
const eraserGfx = new Graphics()
const lassoGfx = new Graphics()
const selGfx = new Graphics()
/** Tracé de la LAME (T20) — Graphics DÉDIÉ : `lassoGfx` porte la frontière de
 * sélection au REPOS et son mémo d'invariance (`lassoDrawn`) énumère ses cinq
 * écrivains. Y ajouter un sixième qui vit pendant un geste ferait mentir le
 * mémo à chaque coup de lame. */
const cutGfx = new Graphics()
/**
 * OVERLAY DES GUIDES (vague 8, T1) — SOUS la signalétique de sélection, et
 * au-dessus de l'encre : un guide est un fond de travail, pas une poignée. Il
 * entre dans l'`app.stage` comme le lasso (décision B) et pas dans un `sc.root`,
 * ce qui le tient hors des chunks, des tuiles, des vignettes et de l'export par
 * CONSTRUCTION plutôt que par une garde de plus.
 */
// L'overlay du TEXTE (8.7) rejoint la même famille, et au même titre : la boîte
// de saisie et son aperçu de glyphes montrent un OUTIL, pas le document. Ils
// sont donc hors des chunks, hors des tuiles, hors des vignettes et hors de
// l'export par construction. Placé juste après celui des guides : les deux
// peuvent coexister à l'écran (une grille sous un bloc de texte), et le texte
// passe DEVANT parce que c'est lui qu'on est en train de composer.
app.stage.addChild(guidesOverlay(), texteOverlay(), selGfx, lassoGfx, cutGfx, eraserGfx)

/**
 * MÉMO DE LA FRONTIÈRE (vague 6, tranche 2a) — ce que `lassoGfx` contient
 * DÉJÀ : la frontière de sélection tracée pour ce repère écran, ou `null` s'il
 * est vide. Tant que ni la caméra ni la sélection ne bougent, il n'y a rien à
 * refaire — et une sélection au repos, c'est la situation NORMALE (on regarde
 * ce qu'on vient de sélectionner avant d'agir dessus).
 *
 * Un mémo d'invariance oblige à énumérer TOUS les écrivains du sujet mémorisé
 * (leçon n°51, la vignette qui traversait un basculement d'œil sans bouger).
 * Ici c'est rendu STRUCTUREL plutôt que tenu à la main : `lassoGfx.clear()` ne
 * s'appelle plus nulle part, tout passe par `clearLassoGfx()` — les cinq sites
 * sont la désélection, le tracé vif du lasso par pointermove, son relâché,
 * `abortGestures`, et le rebâtissage lui-même.
 *
 * Le tracé VIF fait exception à l'invariant « null ⇒ vide » : il dessine sans
 * rien mémoriser. C'est sans conséquence parce que `drawSelectionLasso` n'est
 * jamais appelée pendant (`!lassoActive`), et que les DEUX sorties du geste
 * (`pointerup`, `abortGestures`) repassent par `clearLassoGfx`.
 */
let lassoDrawn: {
  w: number[] | null
  /** Le chemin ouvert (T5) fait partie du sujet mémorisé : il se dessine dans
   * le MÊME `lassoGfx`, donc il doit entrer dans la clef — sinon poser un
   * sommet ne redessinerait rien tant que la caméra ne bouge pas (un mémo
   * d'invariance qui fige un état faux, leçon n°51). Comparé par IDENTITÉ, ce
   * qui n'est sûr que parce qu'une extension alloue un tableau NEUF. */
  ch: number[] | null
  /** Le survol du nœud de fermeture change le rendu : il est dans la clef pour
   * la même raison (un garde d'égalité porte sur TOUS les membres, n°85). */
  pres: boolean
  /** Le halo du Feather (T8) se dessine dans le MÊME `lassoGfx` : bouger le
   * curseur doit invalider le mémo, sinon le réglage ne se voit qu'au prochain
   * mouvement de caméra — un mémo d'invariance qui fige un état faux (n°51). */
  feather: number
  /** La phase des fourmis (T9). Éteinte elle vaut 0 en permanence, donc ce
   * membre ne fait rien ; allumée, c'est LUI qui pilote la reconstruction, et
   * c'est voulu — une animation dont le mémo ne connaîtrait pas la phase
   * n'animerait rien tant que la caméra ne bouge pas. */
  phase: number
  x: number
  y: number
  zoom: number
  /** L'angle du canevas (T22) est un membre du repère écran au même titre que
   * le zoom : tourner déplace chaque sommet de la frontière. Sans lui, la
   * frontière resterait droite sur un canevas penché — un mémo qui fige un état
   * faux, exactement la leçon n°51. */
  angle: number
  vw: number
  vh: number
} | null = null

/**
 * INSTRUMENT de la frontière (T8/T9) : combien de fois sa géométrie a été
 * RECONSTRUITE, et ce que la dernière a coûté. C'est la sonde qui répond à
 * « le mémo tient-il ? » — la question que les hachures animées de la T9
 * posent frontalement, puisqu'une animation invalide par construction ce qu'un
 * mémo protège. Deux compteurs et une horloge par reconstruction, jamais par
 * frame (la sortie mémoïsée n'exécute rien de tout ça).
 */
const frontiereStats = { rebuilds: 0, sommets: 0, dernierMs: 0, pireMs: 0 }

function clearLassoGfx(): void {
  lassoGfx.clear()
  lassoDrawn = null
}

function updateEraserCursor(x: number, y: number): void {
  eraserGfx.clear()
  if (tools.tool !== 'eraser') return
  eraserGfx.circle(x, y, tools.eraserSize).stroke({ color: 0x666666, width: 1.5 })
  // PORTÉE MULTI-CALQUES (T16a) : un SECOND anneau, à l'endroit même où la main
  // regarde. Le bouton du popover dit le réglage, cet anneau dit l'état PENDANT
  // le geste — et une gomme qui mord tous les calques sans que rien ne le
  // montre serait le pire état muet possible (elle détruit, et sur des calques
  // qu'on ne visait pas). Rigoureusement rien de tracé quand la portée est le
  // calque actif : le court-circuit est la ligne ci-dessus.
  if (tools.eraserAllLayers) {
    eraserGfx.circle(x, y, tools.eraserSize + 4).stroke({ color: 0x666666, width: 1 })
  }
}

// Barre d'actions de sélection (3C, le « Copy & Paste » de la barre
// Procreate) : DOM discret, mis à jour SEULEMENT quand l'état change —
// aucun travail au départ d'un trait (revue hot-path). Déclarée AVANT
// tools.install (qui déclenche clearSelection → syncSelectionBar) :
// l'ordre d'initialisation des modules à effets, leçon n°11.
const selBar = document.getElementById('selection-bar') as HTMLDivElement
/** Les ACTIONS de la barre (copier, retourner, supprimer…) : elles n'ont de
 * sens qu'avec une sélection vivante, alors que les onglets de MODE (T4)
 * doivent être là AVANT qu'on sélectionne quoi que ce soit — on choisit sa
 * géométrie puis on trace, jamais l'inverse. Deux visibilités, deux mémos. */
const selActions = document.getElementById('sel-actions') as HTMLDivElement
/** Les onglets de MODE et les booléens : ils ne pilotent que le LASSO. Sous les
 * Ciseaux (T10), qui n'ont ni géométrie ni composition, ils resteraient affichés
 * en pilotant un outil absent — un contrôle qui ne commande rien est un mensonge
 * d'interface (leçon n°83, prise du côté de la visibilité). */
const selModes = document.getElementById('sel-modes') as HTMLDivElement
/** Recoller (T11) : la seule action de la barre qui ne s'affiche pas avec la
 * sélection mais avec sa JOIGNABILITÉ. Déclaré ici, au-dessus de
 * `tools.install` : `syncSelectionBar` passe par `clearSelection` dès
 * l'installation (leçon n°11, trois récidives). */
const selJoin = document.getElementById('btn-sel-join') as HTMLButtonElement
/** « Dégrouper » (T14) : même règle que « Recoller » — il n'apparaît que quand
 * il a quelque chose à défaire, et c'est LUI qui dit qu'un groupe est là (un
 * groupe de traits n'a aucun signe propre à l'écran). */
const selDegrouper = document.getElementById('btn-sel-degrouper') as HTMLButtonElement
/** La SORTIE du verrou d'objet (T15) : visible seulement s'il y a quelque chose
 * à libérer, et son libellé PORTE le compte. */
const selDeverrouiller = document.getElementById('btn-sel-deverrouiller') as HTMLButtonElement
/**
 * Mémo des tracés BAKÉS de Simplifier (T16b), le temps d'un glissement de
 * curseur : `bakeRadius` rappelle perfect-freehand, et sans lui chaque cran du
 * pouce le repaierait sur toute la sélection.
 *
 * Vidé par `syncSelectionBar`, par où passe tout changement de sélection : un
 * mémo qui survit à son sujet affirme un état faux (leçon n°51) et retient des
 * `Float32Array` pour rien.
 *
 * DÉCLARÉ ICI, au-dessus de `tools.install` — quatrième instance du couloir
 * `tools.install → clearSelection → syncSelectionBar` (leçon n°11, trois
 * récidives avant celle-ci). Le typecheck ne le voit PAS : `syncSelectionBar`
 * s'exécute au milieu du module, et une `const` posée « avec ses copines
 * thématiques » 4 700 lignes plus bas serait en zone morte temporelle.
 */
const simplifyBakeMemo = new Map<number, Float32Array>()
/**
 * Borne HAUTE du curseur de Simplifier, en px de dessin. Ce n'est pas un
 * arrondi : c'est la zone que le banc a mesurée (`banc-v6t16b`, 6 tolérances ×
 * 3 tracés, chacun à départ lent — leçon n°59 — et le troisième plus épais que
 * son rayon de courbure — leçon n°69). Au-delà de 1 px, l'écart de silhouette
 * passe de 2,7 px à 4 puis 6 px, c'est-à-dire au-dessus du rayon de la brosse
 * fine du banc : on ne livre pas un cran qu'on n'a pas prouvé.
 */
const SIMPLIFY_MAX_PX = 1
/**
 * Cran mesuré INVISIBLE : 0 px franc sur le lent tremblé et sur le rapide
 * lisse, 13 sur 31 858 (0,04 %) sur la grosse brosse en courbe serrée, pour 35
 * à 50 % de points en moins. C'est la valeur d'ouverture — celle qui rend
 * service sans rien coûter à l'œil.
 */
const SIMPLIFY_DEF_PX = 0.25
/**
 * Plafond de POINTS examinés par l'aperçu chiffré. On plafonne la grandeur qui
 * pilote le COÛT et non celle qui se compte (leçon n°74) : le travail est en
 * points, pas en traits. 20 000 points ≈ 6 ms au pire cas mesuré du banc
 * (0,3 ms pour 406 points), et l'aperçu DIT sur combien de traits il a porté
 * dès qu'il s'arrête avant la fin.
 */
const SIMPLIFY_BUDGET_PTS = 20000
/**
 * Tolérance courante. DÉCLARÉE ICI et non avec ses copines de la T16b, pour la
 * même raison que le mémo juste au-dessus : `syncSimplify` la lit, et elle est
 * appelée depuis `syncSelectionBar`, c'est-à-dire depuis le couloir
 * `tools.install → clearSelection` qui s'exécute au milieu du module. Déclarée
 * en bas, elle aurait fait planter le boot — et le typecheck ne l'aurait pas vu
 * (leçon n°11, trois récidives).
 */
let simplifyTol = SIMPLIFY_DEF_PX
/**
 * ANGLE DE LA BOÎTE de transformation (T17, nœud JAUNE), en radians. Le cadre
 * tourne, le CONTENU ne bouge pas — c'est ce qui permet de cadrer une échelle
 * oblique ensuite. Il vit le temps de la SESSION DE SÉLECTION : `clearSelection`
 * le ramène à 0, parce qu'une boîte inclinée sur une sélection qui n'existe plus
 * serait un état sans sujet.
 *
 * DÉCLARÉ ICI, au-dessus de `tools.install` : `clearSelection` s'exécute au
 * milieu du module (leçon n°11, trois récidives — et une quatrième évitée deux
 * déclarations plus haut).
 */
let selBoxAngle = 0
/** Champ de saisie d'angle de la barre (T17). Même raison d'être ici que
 * `selJoin` : `syncAngleBox`, appelée depuis `clearSelection`, l'écrit. */
const selAngleInput = document.getElementById('sel-angle') as HTMLInputElement
let selVerrouilles = -1
let selBarShown = false
let selActionsShown = true
let selModesShown = true
let selJoinShown = true
let selDegrouperShown = true
/** Y a-t-il une sélection VIVANTE ? Depuis la découpe différée, un trait à
 * cheval est représenté par sa découpe EN ATTENTE et non par une entrée de
 * `selected` (le parent entier n'est pas sélectionné, seuls ses tronçons
 * intérieurs le seront) : tout test « il y a une sélection » passe par ici. */
function hasSelection(): boolean {
  return selected.size > 0 || pendingSplits.size > 0
}
function syncSelectionBar(): void {
  // Le mémo de bakage de Simplifier (T16b) décrit UNE sélection : tout
  // changement de sélection passe par ici, donc c'est ici qu'il se vide. Un
  // mémo qui survit à son sujet est un mémo qui affirme un état faux (leçon
  // n°51) — et il retiendrait des Float32Array pour rien.
  simplifyBakeMemo.clear()
  // …et la LECTURE du panneau se refait dans la foulée, panneau ouvert : un
  // bilan qui décrit une sélection qui n'existe plus est un indicateur qui ment
  // (leçon n°83, règle UX de Reda). Mesuré avant ce correctif : popover ouvert
  // puis Échap, il affichait encore « −0 % de points · déviation max 0,00 px »
  // avec `selection = 0`. Fermé, l'appel ne coûte rien (garde dans la fonction).
  syncSimplify()
  const sel = hasSelection()
  // La barre vit sous l'OUTIL de sélection (pour ses onglets de mode) ou avec
  // une sélection (pour ses actions). Appelée aussi au changement d'outil —
  // sinon la barre n'apparaîtrait qu'à la première sélection, c'est-à-dire trop
  // tard pour choisir le mode qui la produit.
  const modes = tools.tool === 'lasso'
  const want = sel || modes
  if (want !== selBarShown) {
    selBarShown = want
    selBar.style.display = want ? 'flex' : 'none'
  }
  if (sel !== selActionsShown) {
    selActionsShown = sel
    selActions.style.display = sel ? 'flex' : 'none'
  }
  if (modes !== selModesShown) {
    selModesShown = modes
    selModes.style.display = modes ? 'flex' : 'none'
  }
  // Recoller (T11) ne s'affiche que quand ça MARCHE : l'indicateur dit à
  // l'utilisateur si sa sélection est joignable, plutôt que de lui faire
  // découvrir un refus après coup.
  const join = paireAJoindre() !== null
  if (join !== selJoinShown) {
    selJoinShown = join
    selJoin.style.display = join ? '' : 'none'
  }
  const deg = groupesDeLaSelection().size > 0
  if (deg !== selDegrouperShown) {
    selDegrouperShown = deg
    selDegrouper.style.display = deg ? '' : 'none'
  }
  // Le compteur de verrous (T15) est un BALAYAGE du document : il ne tourne que
  // quand la barre est visible, donc jamais sous une brosse — et `syncSelectionBar`
  // est appelée aux changements de sélection, jamais par frame. Mémoïsé sur le
  // COMPTE, pas sur un booléen : c'est lui qui s'affiche.
  const nv = want ? nVerrouilles() : 0
  if (nv !== selVerrouilles) {
    selVerrouilles = nv
    selDeverrouiller.style.display = nv > 0 ? '' : 'none'
    selDeverrouiller.textContent = `Tout déverrouiller (${nv})`
  }
}

/**
 * VERROU D'ÉPAISSEUR — déclaré ICI, au-dessus de `tools.install`, et pas avec
 * ses copines de l'état de trait 60 lignes plus bas : la tranche 12 l'ensemence
 * dans la sidebar juste après l'installation, et une variable touchée par le
 * couloir `tools.install → clearSelection` qui serait déclarée plus bas est en
 * zone morte temporelle. C'est la leçon n°11, trois récidives, que le typecheck
 * ne voit PAS.
 */
let thicknessLock = false

/**
 * SEUL écrivain du verrou (tranche 12) : la touche `k`, le bouton de la sidebar
 * et l'action du QuickMenu passent tous par ici. Avant ce point unique,
 * l'action du QuickMenu mutait la variable EN DIRECT — le jour où un indicateur
 * existe, ce chemin-là le laisse MENTIR. C'est la divergence latente que le
 * setter ferme, et la doctrine de la 4.9 : un seul chemin d'écriture, les
 * reflets suivent.
 */
function setThicknessLock(on: boolean): void {
  thicknessLock = on
  tools.setThicknessLock(on)
}

/**
 * Les crochets de la coquille, NOMMÉS pour la même raison que `layerOps`
 * (tranche 4.10) : le QuickMenu doit annuler et rétablir par le chemin qui
 * porte DÉJÀ le verrou de geste et son message, jamais par un `history.undo()`
 * parallèle qui l'oublierait le jour où le verrou changera.
 */
const shellHooks: ShellHooks = {
    // MÊME verrou de geste que le clavier (⌘Z) et que le tap 2/3 doigts :
    // ces deux boutons de la barre d'outils étaient les seules entrées à ne
    // pas le porter. Or toute la sûreté de la fusion d'historique s'en réclame
    // EXPLICITEMENT (`History.mergeTop`, et le scellement au lâcher) : un
    // invariant invoqué comme preuve doit être tenu sur TOUS ses points
    // d'entrée, sinon ce n'est pas un invariant. Scénario réel : glissement de
    // sélection au doigt, second doigt sur « Annuler » → le pas de découpe
    // était dépilé sous le geste, qui continuait sur des morceaux supprimés.
    onUndo: () => {
      if (ajustGele()) return false
      if (gestureActive()) {
        toast('Terminez le trait pour annuler')
        return false
      }
      // Un dépilage REFUSÉ n'abandonne rien — et une PILE VIDE non plus :
      // mesuré par la garde, le premier ⌘Z de réflexe sur un document frais
      // détruisait le chemin ouvert (49 sommets) sans rien annuler.
      if (history.canUndo()) abandonnerCheminOuvert() // porte 1/2 (cf. la fonction)
      history.undo()
      return true
    },
    onRedo: () => {
      if (ajustGele()) return false
      if (gestureActive()) {
        toast('Terminez le trait pour rétablir')
        return false
      }
      if (history.canRedo()) abandonnerCheminOuvert() // même garde, côté redo
      history.redo()
      return true
    },
    onPipette: () => setPipette(!pipetteArmed),
    // Changer d'outil au clavier appelle `clearSelection`, qui annulerait le
    // geste en cours sous la main : même verrou et même message que les deux
    // boutons ci-dessus. Le refus est ANNONCÉ — une touche muette laisserait
    // croire que le raccourci n'existe pas (règle UX de Reda).
    canSwitchTool: () => {
      // Une poignée de COURBE tenue est un geste au même titre (4.4) : la
      // courbe de pression est PAR BROSSE, donc changer d'outil sous la
      // poignée ferait éditer — et persister — la courbe d'une AUTRE brosse.
      // Deux mains suffisent : tenir la poignée, presser `b`.
      if (!gestureActive() && !isCourbeDragging()) return true
      toast("Terminez le geste pour changer d'outil")
      return false
    },
    onToggleThickness: () => setThicknessLock(!thicknessLock),
}
tools.install(() => {
  updateEraserCursor(-100, -100)
  if (!estOutilSelection(tools.tool)) clearSelection()
  // La barre de sélection suit l'OUTIL depuis la T4 (ses onglets de mode
  // existent sans sélection) : `clearSelection` ne la synchronise donc plus
  // dans tous les cas — passer d'une brosse au lasso n'efface rien et
  // n'appelait plus personne. Appel inconditionnel, mémoïsé côté fonction.
  syncSelectionBar()
}, shellHooks)
// Ensemencement de l'indicateur : l'état initial du verrou a UNE source (cette
// variable), pas deux. Si quelqu'un la met un jour à `true`, le bouton suivra
// sans qu'on ait à penser à modifier aussi le HTML.
setThicknessLock(thicknessLock)

// État du trait en cours : buffer plat muté en place, rien d'autre.
let livePoints: number[][] = []
let liveType = 'mouse'
let liveDirty = false
let drawing = false
/** Trait en cours = gomme pixel (aperçu sur liveEraseMesh, finalisé erase). */
let liveIsErase = false
/** Trait en cours sous Alpha Lock (capturé au départ). */
let liveLocked = false
// `thicknessLock` vivait ICI ; remonté au-dessus de `tools.install` (leçon n°11).
let liveColor: string = currentColor
/**
 * COLOR PRESSURE (vague 5, T9) — somme et compte des pressions BRUTES du geste
 * en cours. La couleur du trait se choisit sur leur MOYENNE ; c'est la pression
 * de l'événement, jamais le troisième canal du point (qui porte déjà la courbe,
 * la vitesse et l'inclinaison — mélanger les deux mettrait deux référentiels
 * dans le même nombre, leçons n°50 et n°60).
 *
 * `cumulPressionActif` est le SEUL drapeau de la tranche, et il est dérivé, pas
 * porté : `pointerdown` le recalcule du modèle à chaque trait, `endStroke` et
 * `cancelStroke` — les deux seules sorties, cf. `drawing = false` — le
 * redescendent. Ses trois lecteurs sont `ingerer`, le bloc par frame et rien
 * d'autre (leçon n°49).
 */
let cumulPression = 0
let nbPtsPression = 0
let cumulPressionActif = false
/**
 * Les deux encres du trait EN COURS, figées au posé avec le reste du profil
 * (`liveBrush`, `liveAlpha`, `livePressureOn`). Même règle que tout ce fichier
 * depuis la 4.1 : un trait qu'on est en train de tirer ne change pas de nature
 * si une AUTRE entrée bouge — et sans elles, la touche `X` (permuter primaire et
 * secondaire) recolorerait le ruban sous la main dès la frame suivante, puisque
 * Color Pressure relit la couleur à chaque frame.
 */
let liveDynPrim = ''
let liveDynSec = ''
let liveBrush: BrushOptions = { size: 6, thinning: 0.35, streamline: 0.35, simulatePressure: true }
let liveAlpha = 1
/**
 * La brosse du trait EN COURS répond-elle à la pression ? FIGÉ au posé, avec le
 * reste du profil (`liveBrush`, `liveAlpha`) — `makeBrush` le remonte.
 *
 * ASYMÉTRIE VOULUE avec le bloc d'essai du Studio, à ne pas « corriger » :
 * ici le profil est figé au posé, parce qu'un trait qu'on est en train de tirer
 * ne doit pas changer de nature sous la main si une autre entrée bouge un
 * réglage — c'est la règle de tout ce fichier depuis la 4.1. Le bloc d'essai,
 * lui, RELIT le réglage à chaque redessin : c'est sa raison d'être, montrer
 * l'effet d'un curseur qu'on tourne sans avoir à retracer (cf. `courber` dans
 * `brushstudio.ts`). Deux exigences opposées, deux comportements ; la FORMULE,
 * elle, reste unique.
 */
let livePressureOn = true

function makeBrush(pointerType: string): {
  brush: BrushOptions
  alpha: number
  /** Remonté avec le reste du profil (4.5) : `canalLargeur` en a besoin à
   * chaque point, et le lire par un SECOND `tools.brushParams()` au posé serait
   * un objet alloué de plus par trait, pour une valeur que cette fonction vient
   * déjà de lire. */
  pressureOn: boolean
} {
  const p = tools.brushParams()
  /**
   * DYNAMICS (4.5) : dès que le réglage n'est pas neutre, c'est LUI qui pilote
   * le canal de largeur, et deux paramètres doivent lui céder la place. Voir
   * `dynamiquePiloteLargeur` pour le raisonnement complet ; en deux mots :
   * `simulatePressure` est une heuristique vitesse→largeur concurrente qui
   * JETTE le canal du point, et un `thinning` à zéro annule l'amplitude de ce
   * même canal. Neutre, rien de tout ceci ne s'exécute et le profil est
   * exactement celui d'avant la tranche.
   */
  // L'INCLINAISON (4.13) alimente le MÊME canal et réclame donc les MÊMES deux
  // corrections : sans elles, le réglage serait mort dès que la pression est
  // coupée sur la brosse (`thinning` à 0 annule l'amplitude du canal), et une
  // heuristique concurrente jetterait le canal hors stylet.
  const dyn = dynamiquePiloteLargeur() || tiltPiloteLargeur()
  return {
    /**
     * ÉTALEMENT, et surtout pas une énumération. Ce constructeur était le seul
     * du projet à lister ses champs un par un, et un champ ajouté au modèle
     * mais oublié ici donnait un réglage MORT en silence — c'est arrivé à la
     * 4.7, le curseur « Pointe » bougeait sans rien changer au trait. Désormais
     * `brushParams()` remonte le profil géométrique prêt à étaler : tout champ
     * qu'on lui ajoutera arrivera ici sans qu'on y pense.
     *
     * Les DEUX seuls champs qui restent calculés ici, parce qu'eux seuls
     * dépendent de quelque chose que `tools` ignore :
     * - `thinning` EST l'amplitude du canal de largeur ; à 0 (pression coupée)
     *   la dynamique ne pourrait rien exprimer, on rend donc à la brosse sa
     *   valeur propre — la vitesse y écrit à la place de la pression ;
     * - `simulatePressure` dépend du TYPE DE POINTEUR (stylet : pression
     *   réelle ; souris/doigt : simulée par la vitesse), sauf si la dynamique
     *   prend la main — elle fournit alors elle-même le canal, y compris à la
     *   souris où la vitesse est la seule expression disponible.
     */
    brush: {
      ...p.geo,
      thinning: dyn && p.thinning === 0 ? p.thinningBrosse : p.thinning,
      simulatePressure: dyn ? false : p.pressureOn ? pointerType !== 'pen' : false,
    },
    alpha: p.alpha,
    pressureOn: p.pressureOn,
  }
}

/**
 * Valeur RANGÉE dans le 3e canal d'un point, à l'ingestion — le seul endroit où
 * la pression brute devient la grandeur définitive du trait.
 *
 * Composition des deux réglages d'entrée, dans cet ordre :
 * `courbe(brut) × facteur de vitesse`. La courbe CALIBRE l'appareil (ce que la
 * main voulait dire), la dynamique est un comportement de BROSSE appliqué à
 * cette intention — même raisonnement que « globale d'abord, brosse ensuite »
 * en 4.4. Les deux étant non linéaires, l'ordre se déclare.
 *
 * Quand la pression est COUPÉE sur la brosse et que la dynamique pilote, la
 * base vaut 1 : le canal ne porte plus que la vitesse, ce qui est exactement ce
 * que l'utilisateur a demandé en coupant l'une et en réglant l'autre.
 */
/**
 * UN point d'entrée devient UN point de trait. Le seul endroit où la chaîne
 * complète des réglages d'entrée s'applique, et dans cet ordre :
 *
 *   1. **position** — écrêtage puis moyenne (4.6, `stabiliserPoint`) ;
 *   2. **largeur** — courbe de pression puis vitesse (4.4, 4.5), mesurée sur la
 *      position DÉJÀ stabilisée.
 *
 * La vitesse se lit sur la position stabilisée et non sur la brute : une fois
 * le tremblement retiré, il ne doit pas revenir par la bande en gonflant la
 * vitesse (un tremblement de ±2 px à 240 Hz vaut ~1 px/ms de vitesse parasite,
 * soit 40 % de la référence de la 4.5 — il aurait aminci un trait immobile).
 *
 * Alloue UN tableau de trois nombres, celui du point lui-même : `livePoints`
 * est un tableau de tableaux, cette allocation existait déjà avant la tranche.
 */
function ingerer(x: number, y: number, brut: number, tMs: number, tiltDeg: number): number[] {
  const p = stabiliserPoint(x, y, tMs)
  // Le point de sortie de la stabilisation est PARTAGÉ et réécrit au prochain
  // appel (contrat de `stabilize.ts`) : on le lit tout de suite, et tout ce qui
  // suit travaille sur les copies.
  let px = p.x
  let py = p.y
  /**
   * DRAWING ASSIST (8.5) — ICI, et à cet endroit précis : après la
   * stabilisation, avant la prédiction, avant `canalLargeur` (décision C du
   * plan ; les trois raisons sont écrites dans `guides.ts`).
   *
   * ÉTEINT — c'est-à-dire 100 % du dessin d'avant cette tranche, et le défaut
   * pour qui n'y touche pas — cette ligne est UNE comparaison de booléen : pas
   * d'appel, pas d'allocation, et `px`/`py` gardent leurs bits (leçon n°76 :
   * le neutre est un court-circuit, jamais une machinerie réglée à zéro).
   *
   * ALLUMÉ, `assistPoint` rend un tampon PARTAGÉ qu'on lit tout de suite en
   * deux scalaires : zéro allocation par événement, jusqu'à ~240 fois par
   * seconde au stylet.
   */
  if (assistArme) {
    const s = assistPoint(px, py)
    px = s[0]!
    py = s[1]!
  }
  // PRÉDICTION (4.14) : le prédicteur se nourrit du point FILTRÉ, celui que le
  // ruban suit — jamais du brut, qui est dans un autre référentiel. Ici et
  // nulle part ailleurs : ce seul appel couvre le posé et chaque échantillon
  // coalescé. Sort sur une comparaison quand le réglage est éteint.
  avancerPrediction(px, py, tMs)
  // COLOR PRESSURE (T9) : la pression BRUTE se somme ici, le seul entonnoir que
  // TOUS les points du trait traversent — posé compris, échantillons coalescés
  // compris. Une comparaison de booléen quand la brosse ne l'a pas armée, et
  // rien du tout au neutre. Les points PRÉDITS n'y entrent jamais : ils sont
  // ajoutés à `livePoints` dans le ticker, sans passer par ici — la couleur ne
  // peut donc pas être choisie sur du provisoire.
  if (cumulPressionActif) {
    cumulPression += brut
    nbPtsPression++
  }
  return [px, py, canalLargeur(brut, px, py, tMs, tiltDeg)]
}

/**
 * COULEUR DU TRAIT EN COURS (T9). Appelée au posé, puis AU PLUS une fois par
 * frame quand la brosse a armé Color Pressure — jamais depuis un `pointermove`,
 * et jamais du tout au neutre.
 *
 * Le remplacement de texture est conditionné à un changement de la couleur
 * QUANTIFIÉE : la moyenne de pression bouge à chaque point, mais la grille de
 * 32 niveaux ne la suit que par paliers, si bien qu'un geste entier n'appelle
 * `textureFor` qu'une poignée de fois. Un défaut de cache coûte 0,2 ms au pire
 * (mesure de la tranche) ; une frame en paie zéro ou un.
 */
function majCouleurVive(): void {
  const c = couleurDeTrait(
    liveDynPrim,
    liveDynSec,
    nbPtsPression > 0 ? cumulPression / nbPtsPression : 0,
  )
  if (c === liveColor) return
  liveColor = c
  appliquerEncreVive(c)
}

/**
 * INCLINAISON d'un événement, en degrés depuis la verticale (4.13). Le neutre
 * sort avant toute trigonométrie : `tiltNeutre()` est vrai tant que la brosse
 * n'a pas de réglage d'inclinaison, c'est-à-dire par défaut et pour toute la
 * session de qui n'y touche pas — ce chemin est parcouru par CHAQUE échantillon
 * coalescé, jusqu'à ~240 fois par seconde.
 */
function tiltDe(e: PointerEvent): number {
  if (tiltNeutre()) return 0
  return inclinaison(e.tiltX, e.tiltY)
}

function canalLargeur(
  brut: number,
  x: number,
  y: number,
  tMs: number,
  tiltDeg: number,
): number {
  // TILT (4.13) : un facteur de plus dans le MÊME produit. Il rend exactement 1
  // quand le réglage est neutre ou l'angle sous le seuil, et `v * 1` est
  // bit-identique en IEEE 754 — le canal d'avant la tranche est donc préservé
  // AU BIT sans qu'aucune des deux branches ci-dessous n'ait à brancher.
  //
  // ORDRE : la question ne se pose pas, et c'est une propriété, pas un oubli —
  // les trois facteurs se MULTIPLIENT, donc leur composition est commutative et
  // aucun ordre n'est observable. Ce qui EST un choix, c'est que l'inclinaison
  // multiplie (elle module ce que la main a déjà exprimé) au lieu de remplacer
  // ou d'écrêter.
  const ft = facteurTilt(tiltDeg)
  // Le neutre se lit sur le MODÈLE, jamais sur la valeur rendue : `facteurVitesse`
  // rend 1 aussi quand la dynamique est ACTIVE et la pointe à l'arrêt, et
  // déduire « neutre » de ce 1 ferait basculer la base de 1 à `courbe(brut)`
  // au milieu d'un trait — une marche de largeur au premier point immobile.
  if (dynamiqueNeutre()) return shapePressure(brut) * ft
  return (livePressureOn ? shapePressure(brut) : 1) * facteurVitesse(x, y, tMs) * ft
}

/**
 * DRAWING ASSIST ARMÉ pour le geste en cours (8.5). Décidé UNE FOIS au posé —
 * calque assisté ET guide qui a une géométrie à suivre — puis lu tel quel par
 * chaque point. Le décider par point ferait interroger la pile de calques 240
 * fois par seconde pour une réponse qui ne change pas pendant un trait.
 *
 * Déclaré ICI — c'est-à-dire APRÈS `ingerer`, qui le lit. Sans danger, et pas
 * par chance : un `let` de module est hissé dans la portée, et `ingerer` ne
 * s'exécute qu'au premier événement de pointeur, donc bien après l'évaluation du
 * module. La leçon n°11 vise le couloir `tools.install → clearSelection`, qui
 * s'exécute PENDANT cette évaluation ; ce drapeau-ci n'y passe pas.
 */
let assistArme = false

const debug = new DebugOverlay()
const surface = app.canvas

/**
 * ═══ LA BUTÉE DE ZOOM (CONSTAT N°22, arbitrage « clamp maintenant ») ═══
 *
 * Ce qui butait jusqu'ici était le zoom ABSOLU (`MAX_ZOOM = 1e15`), et c'est la
 * mauvaise grandeur : ce qui casse le rendu n'est pas le zoom, c'est le RATIO
 * `camera.zoom / stroke.drawZoom` — la distance entre l'échelle où l'encre a
 * été cuite et celle où on la regarde (`docs/zoom-profond.md` §1.3, et l'oracle
 * `banc:zoom-profond` qui le mesure). Un document dessiné à 10^12 doit pouvoir
 * se zoomer à 10^23 : son encre y est vue au ratio 10^11, exactement comme
 * l'encre d'un document ordinaire à 10^11.
 *
 * ⚠️ **CE QUE CETTE LAME NE FAIT PAS, ET IL FAUT LE LIRE AVANT LE RESTE.**
 * La phrase ci-dessus décrit la SÉMANTIQUE, pas ce que le moteur sait rendre
 * aujourd'hui. `MAX_ZOOM = 1e15` reste une borne ABSOLUE, et elle domine le
 * plafond de ratio dès que l'encre est plus profonde que ×10^4. La composition
 * réelle — celle que `banc:clamp-zoom` assert, après m'avoir pris en flagrant
 * délit d'avoir écrit l'autre (leçon n°116) — est
 *
 *     butée = min(RATIO_MAX × maxDrawZoom, MAX_ZOOM)
 *
 * Concrètement : sur un document ordinaire (encre autour de ×1) la butée passe
 * de 10^15 à **10^11**, et c'est tout l'objet de cette lame. Sur un document
 * déjà profond, c'est `MAX_ZOOM` qui borne, exactement comme avant — le 10^23
 * n'est pas atteignable.
 *
 * Ce n'est pas une limitation qu'on ajoute, c'est celle qui existait ; ce que la
 * lame change, c'est la GRANDEUR sur laquelle la butée est écrite. Le jour où la
 * phase 2 fera de `MAX_ZOOM` la bande stable d'un étage au lieu d'un plafond de
 * profondeur (`docs/zoom-profond.md` §6.0), la sémantique de ratio jouera d'elle
 * -même, sans qu'une ligne d'ici ne bouge.
 *
 * ═══ POURQUOI 10^11, ET PAS 10^7 NI 10^15 ═══
 *
 * L'oracle mesure TROIS enveloppes, et elles ne disent pas la même chose :
 *
 * | enveloppe | mesurée | ce qui se passe au-delà |
 * |---|---|---|
 * | `E_pan1` (la main commande) | 10^4 | le pan avance par sauts |
 * | `E_bord` (l'encre est à sa place) | 10^5 à 10^7 selon le régime | l'encre est déplacée en bloc |
 * | `E_structure` (l'image tient) | 10^7 à 10^8 par régime, **10^11,3 au cœur d'un pâté** | fragments, bandes, disparition |
 *
 * Buter sur `E_bord` (10^5) amputerait l'usage que Reda a VALIDÉ au ressenti
 * jusqu'à 10^12 : la fidélité de bord sous 10^11 est le travail de la phase 1
 * du zoom profond, pas celui d'un clamp. Buter sur `E_pan1` serait pire encore.
 * **10^11 tue les parasites GROSSIERS** — ceux que Reda voit, fragments et
 * disparition, dont le mur est mesuré à 10^11,3 — et ne touche à rien de ce
 * qui a été validé.
 *
 * C'est donc une butée de PROPRETÉ, pas de fidélité, et c'est dit tel quel.
 */
const RATIO_MAX = 1e11

/**
 * LE `drawZoom` LE PLUS GRAND DU DOCUMENT — la seule grandeur dont la butée a
 * besoin, et elle coûte une comparaison par trait créé.
 *
 * ⚠️ LE MAXIMUM, ET PAS LE MINIMUM. `plafond = RATIO_MAX × maxDrawZoom` autorise
 * donc le zoom tant qu'il existe DE L'ENCRE que ce zoom-là rend proprement.
 * Prendre le minimum bornerait le document par son encre la plus ancienne, et
 * un dessin commencé à ×1 interdirait pour toujours de plonger dans ce qu'on
 * vient de tracer à 10^12 — ce qui est l'usage même que cette butée doit
 * préserver.
 *
 * La contrepartie, et elle est ASSUMÉE : dans un document qui contient de
 * l'encre profonde ET de l'encre de ×1, la butée ouverte par la première laisse
 * regarder la seconde à un ratio où elle est en miettes. La butée promet « il reste quelque chose de propre à regarder », pas
 * « tout est propre » — c'est une borne de document, pas une garantie par
 * région. La garantie par région est la phase 1.
 *
 * Déclaré ICI, au-dessus de `addStroke` et des chemins de chargement (leçon
 * n°11 : le bloc de démarrage s'exécute à l'évaluation du module).
 */
let maxDrawZoomDoc = 1
/** L'annonce ne se répète pas tant qu'on reste collé au plafond : un toast par
 * frame serait un indicateur qui hurle, c'est-à-dire un indicateur qu'on
 * n'écoute plus. Il se ré-arme quand la vue redescend franchement (facteur 2). */
let buteeAnnoncee = false

/** L'échelle, écrite comme un humain la lit : « 1 000 » sous 10^4, « 10^12 »
 * au-delà. Le HUD a son propre `formatZoom` (`debug.ts`) et il n'est pas
 * importable ici sans faire dépendre le moteur de l'overlay de debug ; celui-ci
 * ne sert qu'au toast, une fois par arrivée au mur. */
function formatterEchelle(z: number): string {
  if (!Number.isFinite(z)) return '∞'
  return z < 1e4 ? Math.round(z).toLocaleString('fr-FR') : `10^${Math.round(Math.log10(z))}`
}

/** Recale le plafond de la caméra sur le document. Appelé à chaque trait créé
 * (O(1)) et à chaque chargement/remplacement (O(n), hors chemin chaud). */
function majPlafondZoom(): void {
  camera.plafondZoom = RATIO_MAX * maxDrawZoomDoc
}

/** Recalcule `maxDrawZoomDoc` DEPUIS LE DOCUMENT — un chargement, un import,
 * une bascule de Galerie. Les traits effacés comptent : ils reviennent d'un
 * ⌘Z, et une butée qui bougerait sous l'undo serait une butée qui ment. */
function recalculerPlafondZoom(): void {
  let m = 1
  for (const s of strokes) if (s.drawZoom > m) m = s.drawZoom
  maxDrawZoomDoc = m
  majPlafondZoom()
}

/**
 * ⚠️ POSÉ TOUT DE SUITE, et c'est une correction que le banc a exigée.
 *
 * La caméra naît avec `plafondZoom = Infinity` (sa valeur d'usine, celle qui
 * rend le comportement d'avant cette lame). Le plafond n'était ensuite écrit
 * que par `appliquerBase` — donc JAMAIS en mode semis `?seed=`, qui prend
 * l'autre branche du démarrage — et par `addStroke`, dont le garde
 * `drawZoom > maxDrawZoomDoc` est faux pour tout document tracé à ×1. Résultat
 * mesuré : plafond `Infinity` pour toute la session, et un toast « ×∞ ».
 *
 * Un état par défaut n'est pas un état posé : il faut l'ÉCRIRE.
 */
majPlafondZoom()

/**
 * LE BANDEAU D'ÉTAT DE L'ENREGISTREMENT — DEUX NIVEAUX (vague 11, constat ID-02
 * de la revue Codex ; second niveau ajouté après la garde adverse des paris).
 *
 * ═══ CE QUE LE BANDEAU DIT, ET POURQUOI IL Y EN A DEUX SORTES ═══
 *
 * Il portait UNE seule phrase — « ton travail n'est plus sauvegardé, exporte-le
 * puis recharge » — parce qu'il n'avait que des appelants FATALS : IndexedDB
 * qui refuse au démarrage, une bascule de document dont la base précédente ne
 * se rouvre pas. Dans ces deux cas `persist.enabled` tombe, plus rien ne sera
 * jamais écrit, et exporter est la seule issue.
 *
 * Un TROISIÈME appelant est arrivé, et il n'est pas de cette nature : une
 * écriture refusée par la base (quota, éviction) que `Persistence.reprendre`
 * REMET EN FILE et qui repart toute seule. Lui prêter la phrase fatale la rend
 * FAUSSE — mesuré : le bandeau annonçait « ton travail n'est plus sauvegardé »
 * pendant que le banc mesurait, six lignes plus bas, 65 traits sur 65 sur le
 * disque après rechargement. Et l'idempotence « premier motif = cause racine »,
 * juste quand les deux causes étaient fatales, devenait un piège : un refus
 * transitoire de 10 h masquait pour la session la panne fatale de 16 h.
 *
 * D'où deux fonctions, deux niveaux, et une règle de préséance :
 *
 * | niveau | appelant | message | sortie |
 * |---|---|---|---|
 * | **transitoire** | une écriture refusée mais REPRISE | « une écriture a échoué, elle a été reprise » | s'efface au retour du calme |
 * | **fatal** | `persist.enabled` éteint | « ton travail n'est plus sauvegardé » | AUCUNE — c'est le contrat |
 *
 * **Le fatal ÉCRASE le transitoire, jamais l'inverse.** C'est la seule règle à
 * retenir, et c'est celle qui manquait.
 *
 * ═══ LE COMPROMIS, ÉCRIT ICI PARCE QUE C'EST ICI QU'ON ATTERRIT ═══
 *
 * Un refus transitoire ALARME quand même. On aurait pu ne rien dire tant que la
 * reprise réussit — c'est tentant, et c'est faux : une base qui refuse une fois
 * refuse généralement encore, et le prochain refus pourrait tomber sur une
 * fermeture d'onglet. On dit donc « ça a raté, c'est repris » plutôt que rien,
 * et le message s'efface de lui-même quand une écriture repasse. Une alarme de
 * trop se lit ; une perte silencieuse ne se voit pas.
 *
 * Déclaré ICI, très au-dessus de ses appelants (le bloc de démarrage,
 * `changerBaseDocument` et la construction de `persist`, tous ~8 000 lignes plus
 * bas) : un `let` lu avant sa ligne de déclaration est la classe d'erreur n°11,
 * que le typecheck ne voit pas, et le bloc de démarrage s'exécute À
 * L'ÉVALUATION DU MODULE.
 *
 * Volontairement PAS dérivé de `persist.enabled` : ce drapeau confond la panne
 * et le mode banc, et un bandeau d'alarme sur tous les bancs `?seed=` serait un
 * indicateur qui ment. Deux causes, deux grandeurs.
 */
let sauvegardeSuspendue: string | null = null
/** Le motif TRANSITOIRE affiché, ou `null`. Distinct du précédent : c'est ce
 * qui permet au fatal d'écraser, et au calme d'effacer. */
let ecritureRefuseeMotif: string | null = null
/** Les boutons de secours ne se câblent qu'UNE fois. L'ancien code s'appuyait
 * sur l'idempotence du bandeau pour ça ; maintenant qu'il peut s'afficher deux
 * fois (transitoire puis fatal), un garde explicite est nécessaire — sinon un
 * clic sur « Exporter » lancerait deux exports. */
let secoursCables = false

/** Les deux éléments du bandeau, ou `null` s'il manque du DOM. */
function bandeauSauvegarde(): { el: HTMLElement; txt: HTMLElement } | null {
  const el = document.getElementById('sans-sauvegarde')
  const txt = document.getElementById('sans-sauvegarde-texte')
  return el === null || txt === null ? null : { el, txt }
}

/** DÉVOILER PUIS ÉCRIRE, jamais l'inverse. Un `role="alert"` masqué est absent
 * de l'arbre d'accessibilité : plusieurs lecteurs d'écran n'annoncent pas une
 * région vivante qui apparaît avec son texte DÉJÀ en place. On expose la
 * région, puis on y insère le contenu — c'est l'insertion qui déclenche. */
function montrerBandeau(texte: string): void {
  const b = bandeauSauvegarde()
  if (b === null) return
  b.el.hidden = false
  b.txt.textContent = texte
  // Le toast partage ce couloir : il descend tant que le bandeau est là.
  document.body.classList.add('sans-sauvegarde')
  if (secoursCables) return
  secoursCables = true
  // `click` et non `pointerdown` : un bouton de secours doit s'atteindre au
  // clavier (constat H14 de la même revue — on n'ajoute pas à cette dette).
  document.getElementById('sans-sauvegarde-export')?.addEventListener('click', () => {
    void exporterEncre(true)
  })
  document.getElementById('sans-sauvegarde-recharger')?.addEventListener('click', () => {
    location.reload()
  })
}

/**
 * NIVEAU FATAL — plus rien ne sera écrit de la session. Sans sortie, par
 * contrat : masquer le bandeau rendrait l'état invisible une seconde fois.
 *
 * Idempotent ENTRE FATALS (le premier motif est la cause racine, le second n'en
 * est que la conséquence), mais il ÉCRASE un message transitoire : c'est le
 * piège que la garde a nommé — sans cette préséance, un refus repris de 10 h
 * avalait la panne de 16 h.
 */
function suspendreSauvegarde(raison: string): void {
  if (sauvegardeSuspendue !== null) return
  if (bandeauSauvegarde() === null) {
    // Le bandeau manque du DOM : on ne peut pas se taire pour autant. Et on ne
    // pose PAS le drapeau ici — sinon la seconde cause serait avalée par le
    // garde ci-dessus sans même laisser cette trace. Un chemin qui a échoué à
    // parler ne doit pas faire taire le suivant.
    console.error(`[encre] ENREGISTREMENT SUSPENDU — ${raison}`)
    return
  }
  sauvegardeSuspendue = raison
  // Le transitoire est oublié : il n'a plus de sens sous une panne définitive,
  // et le laisser armé ferait qu'un `calme` ultérieur essaierait de masquer le
  // bandeau FATAL.
  ecritureRefuseeMotif = null
  montrerBandeau(`Enregistrement suspendu — ton travail n'est plus sauvegardé (${raison}). Exporte-le, puis recharge.`)
}

/**
 * NIVEAU TRANSITOIRE — une écriture a été refusée, et REMISE EN FILE. Le travail
 * est toujours là ; le message le dit, et il n'ordonne pas de recharger.
 *
 * Ne fait RIEN sous une panne fatale : celle-ci est plus grave et déjà affichée.
 */
function avertirEcritureRefusee(raison: string): void {
  if (sauvegardeSuspendue !== null) return
  ecritureRefuseeMotif = raison
  if (bandeauSauvegarde() === null) {
    console.error(`[encre] ÉCRITURE REFUSÉE — ${raison}`)
    return
  }
  montrerBandeau(
    `Une écriture a échoué (${raison}) — elle a été reprise, ton travail est là. Si ça se répète, exporte-le.`,
  )
}

/**
 * LE CALME EST REVENU — une écriture est passée après un refus. On efface le
 * message TRANSITOIRE, et lui seul : un bandeau fatal n'a pas de sortie.
 *
 * C'est la moitié qui manquait à la règle UX de Reda : un état qui s'affiche
 * doit pouvoir se retirer quand il cesse d'être vrai, sinon il devient du bruit
 * et on n'y croit plus la fois d'après.
 */
function ecritureReprise(): void {
  if (sauvegardeSuspendue !== null || ecritureRefuseeMotif === null) return
  ecritureRefuseeMotif = null
  const b = bandeauSauvegarde()
  if (b === null) return
  b.el.hidden = true
  b.txt.textContent = ''
  document.body.classList.remove('sans-sauvegarde')
}

// Toast transitoire (messages d'usage : calque masqué…) — DOM, hors chemin chaud.
const toastEl = document.getElementById('toast') as HTMLDivElement
let toastTimer: ReturnType<typeof setTimeout> | null = null
function toast(msg: string): void {
  toastEl.textContent = msg
  toastEl.classList.add('visible')
  if (toastTimer !== null) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 2400)
}

function cancelStroke(): void {
  drawing = false
  liveIsErase = false
  eraseScope = null // portée du geste (T16a) : elle meurt avec lui (leçon n°49)
  // Les suivis de geste (4.5 vitesse, 4.6 stabilisation, 4.14 prédiction) se
  // ferment sur CHAQUE sortie du trait, pas seulement la nominale (leçon n°49) :
  // leurs `debut…` les rouvriront de toute façon, mais un suivi laissé ouvert
  // est un état de geste sans sortie.
  finTrace()
  finStabTrace()
  finPrediction()
  assistFin() // le geste assisté meurt avec le trait, ici comme au lâcher
  assistArme = false
  livePoints = []
  liveMesh.visible = false
  liveEraseMesh.visible = false
  cacherRepliquesVives() // symétrie (8.1) : elles suivent le ruban, ici aussi
  liveDirty = false
  cumulPressionActif = false // T9, seconde sortie du trait (leçon n°49)
  finQuickShape() // le verrou et la forme meurent avec le geste (leçon n°49)
  // LE PORTEUR MEURT AVEC LE GESTE (leçon n°71). Sans cette ligne, `drawing`
  // tombe mais `gesturePointer` reste : `gestureActive()` devient faux, donc le
  // filet `window.blur` ne nettoie plus, et le `pointerup` de la surface ne
  // passe que s'il ARRIVE — or le scénario qu'on corrige ici est précisément
  // celui où il n'arrive jamais. Aucun lecteur non gardé aujourd'hui, mais
  // c'est le motif exact de la n°71 et c'est le prochain lecteur qui le paie.
  gesturePointer = -1
}

/**
 * LE SECOND DOIGT ABANDONNE LE GESTE EN COURS — quel qu'il soit.
 *
 * `nav.ts` déclare la navigation dès le DEUXIÈME contact, et appelait pour cela
 * `cancelStroke`, qui ne connaît que `drawing` tout en RENDANT le porteur. Les
 * cinq autres drapeaux — `erasing`, `lassoActive`, `cutActive`, `movingSel`,
 * `xforming` — restaient donc levés ET sans porteur, si bien que le filtre de
 * propriété du `pointermove` ne filtrait plus rien : la gomme mordait pendant
 * le pan et la lame TRANCHAIT au relâché, alors qu'`abortGestures` promet noir
 * sur blanc qu'une lame interrompue n'est jamais appliquée (leçon n°49).
 *
 * Ce n'est PAS `cancelStroke` qu'on a élargi : la liste exhaustive des six
 * drapeaux et de leurs annulations (points remis en place, découpe scellée,
 * booléen désarmé) vit déjà dans `abortGestures`. L'écrire une seconde fois ici
 * ferait deux listes qui divergent — la même leçon, prise par l'autre bout.
 *
 * La SEULE divergence avec les autres interruptions est le sort du trait : le
 * second doigt l'ABANDONNE (comportement d'avant ce diff, et le bon — on ne
 * pose pas d'encre en commençant un pan), là où le blur et le `pointercancel`
 * le FINALISENT. D'où le paramètre, plutôt qu'un second corps.
 *
 * Le garde est celui du filet `window.blur`, mot pour mot : un pan à deux
 * doigts hors de tout geste — le cas ORDINAIRE — ne doit rien désarmer.
 */
function abandonGeste(): void {
  if (gestureActive()) abortGestures(true)
}

/**
 * QUICKSHAPE MEURT AVEC SON GESTE (constat D2, leçon n°49).
 *
 * `quickShaped` et `shapeState` n'étaient remis à zéro qu'au `pointerdown`
 * suivant, alors que les trois sorties du trait juste à côté remettent cinq
 * autres drapeaux EN CITANT cette leçon. Deux conséquences, l'une visible et
 * l'autre pas : `__encre.quickShapeVu()` rendait la forme du geste PRÉCÉDENT
 * entre deux traits (une sonde qui ment, leçon n°46), et tout code lisant
 * `quickShaped` hors geste lisait un verrou levé sans geste à verrouiller.
 *
 * Appelée depuis `endStroke`, `cancelStroke` et `abortGestures` — c'est la
 * liste ENTIÈRE des sorties du trait. Idempotente : `abortGestures` la déclenche
 * deux fois (directement, puis par `endStroke`), et deux affectations de la même
 * constante ne coûtent rien.
 */
function finQuickShape(): void {
  quickShaped = false
  shapeState = null
}

/**
 * Un GESTE est en cours. Undo/redo y sont VERROUILLÉS (comportement Procreate) :
 * un geste peut avoir muté le document dès son pointerdown (découpe différée
 * matérialisée) et ne pousser son op qu'au lâcher — dépiler entre les deux
 * détruirait l'op poussée entre-temps, et `pushGestureOp` refonderait un
 * sommet qui n'est plus le sien.
 *
 * Distinct d'`isDrawing` juste en dessous, qui n'arbitre que la navigation et
 * ignore volontairement la transformation. Comme lui, cette fonction n'est lue
 * que depuis des écouteurs d'événements : `erasing` et `lassoActive` sont
 * déclarés plus bas dans le module (aucun appel à l'initialisation — leçon
 * n°11 ; le contrôle est ici, pas dans le typecheck).
 */
function gestureActive(): boolean {
  return drawing || erasing || lassoActive || cutActive || movingSel || xforming
}

/**
 * LE DOCUMENT EST-IL GELÉ PAR UN AJUSTEMENT EN COURS (vague 9, T1) ?
 *
 * Un aperçu a écrit des couleurs qui ne sont dans AUCUN pas d'annulation, et sa
 * sortie promet de rendre les couleurs de base. Dépiler l'historique entre les
 * deux ferait diverger le document de sa pile (l'ancienne couleur restaurée par
 * l'op serait recouverte par la restauration de l'aperçu) ; MUTER le document
 * entre les deux est pire encore, puisque la mutation pousse sa propre op dans
 * cette même fenêtre.
 *
 * Quatre portes le lisent, et c'est la liste entière de ce qui touche à la pile
 * hors d'un geste de pointeur : `shellHooks.onUndo`, `.onRedo` (sidebar,
 * QuickMenu et taps 2/3 doigts y passent), le ⌘Z du clavier, et le scrub à
 * trois doigts qui vide le calque. Le message est VERBE-NEUTRE pour cette
 * raison — il sert les quatre.
 *
 * Le refus s'ANNONCE (règle UX de Reda) : muet, il passerait pour un ⌘Z cassé.
 * Déclaration de FONCTION, donc hissée — elle est lue par `shellHooks`, qui est
 * construit plus haut dans le module (leçon n°11).
 */
function ajustGele(): boolean {
  if (!ajustActif()) return false
  toast('Ajustement en cours — Appliquer, Annuler ou Échap d’abord')
  return true
}

/**
 * LES POINTEURS NON TACTILES ACTUELLEMENT POSÉS SUR LA SURFACE — stylet(s) et
 * souris, jamais les doigts.
 *
 * ═══ POURQUOI IL EXISTE (8ᵉ variante de la paume, garde adverse) ═══
 *
 * « Le geste abandonné appartient-il à cette main ? » ne suffit pas, et la
 * mesure l'a montré sur une DEUXIÈME paume : après la première,
 * `abandonGeste()` a remis `gesturePointer` à −1, si bien que le stylet — qui
 * est TOUJOURS SUR LA VITRE — ne possède plus rien. Le premier doigt de la
 * paume suivante démarre alors un tracé, devient le porteur, appartient à
 * `touches`… et le tap se ré-arme. Mesuré : `ids [0,1,2,3]` après la paume 1,
 * `[0,1,2]` après la paume 2 — un trait déjà posé, détruit.
 *
 * La grandeur qui manquait n'est pas la PROPRIÉTÉ du geste mais la PRÉSENCE du
 * stylet : tant qu'il est posé, la main qui arrive est une paume, pas une
 * intention. C'est une question à laquelle `gesturePointer` ne peut pas
 * répondre, puisqu'il est justement effacé par l'abandon.
 *
 * ═══ POURQUOI UN `Set` ET NON UN BOOLÉEN ═══
 *
 * Deux pointeurs non tactiles peuvent se chevaucher (stylet + souris, ou deux
 * stylets) : un booléen serait éteint par le premier relâché alors que l'autre
 * est encore posé. Le `Set` compte, il ne devine pas.
 *
 * ═══ SES TROIS SORTIES (leçon n°49) ═══
 *
 * `pointerup` et `pointercancel` sont posés sur `window` — même filet que le
 * porteur de geste : un relâché hors du canvas (capture perdue, stylet sorti de
 * proximité) doit compter. Et `blur` VIDE tout : l'onglet quitté ne rendra
 * jamais les relâchés, et un stylet fantôme bloquerait le tap pour la session.
 *
 * ⚠️ En CAPTURE sur le posé, donc AVANT les gestionnaires qui peuvent sortir
 * tôt (pipette, refus d'un pointeur intrus) : un stylet refusé est quand même
 * un stylet posé.
 */
const pointeursNonTactiles = new Set<number>()
surface.addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType !== 'touch') pointeursNonTactiles.add(e.pointerId)
  },
  true,
)
window.addEventListener('pointerup', (e) => pointeursNonTactiles.delete(e.pointerId))
window.addEventListener('pointercancel', (e) => pointeursNonTactiles.delete(e.pointerId))
window.addEventListener('blur', () => pointeursNonTactiles.clear())

const nav = installNavigation(surface, camera, {
  // PLEIN ÉCRAN (T7) : le geste ne connaît que l'intention, l'état vit dans
  // `prefs.ts` avec sa règle de masquage. Bascule et non activation — le même
  // geste ouvre et referme, comme le tap qui l'a déclenché.
  pleinEcran: () => {
    setPleinEcran(!pleinEcranActif())
  },
  // `cutActive` en fait partie : `cutPts` est en px ÉCRAN et n'est converti en
  // monde qu'au RELÂCHÉ, avec l'état caméra de FIN. Une molette pendant la coupe
  // rendrait donc faux tous les points antérieurs — la lame trancherait le long
  // d'un chemin que personne n'a tracé. Même donnée, même raison que `lassoPts`.
  isDrawing: () => drawing || erasing || lassoActive || cutActive || movingSel,
  abandonGeste,
  gestureActive,
  /**
   * SECONDE (et dernière) LIGNE D'INTERFACE de ce correctif dans `main.ts` :
   * `nav.ts` a besoin de savoir À QUI appartient le geste qu'un deuxième contact
   * s'apprête à abandonner, pour distinguer « cette main s'est interrompue
   * elle-même » (le premier doigt d'un tap DESSINE — il n'y a pas de réjection
   * de paume) de « cette main a détruit le tracé d'un stylet ». `gesturePointer`
   * est déclaré plus bas dans le module ; cette fonction n'est appelée que
   * depuis un événement de pointeur, jamais à l'initialisation (leçon n°11).
   */
  porteurDuGeste: () => gesturePointer,
  /**
   * TROISIÈME (et dernière) ligne d'interface de ce correctif : `nav.ts` doit
   * savoir si un stylet est POSÉ, pas seulement s'il possède quelque chose.
   * Voir `pointeursNonTactiles` pour le pourquoi — c'est la 8ᵉ variante de la
   * paume, celle que le discriminant de propriété ne pouvait pas voir.
   */
  styletPose: () => pointeursNonTactiles.size > 0,
  // Les taps 2/3 doigts passent par les MÊMES portes que la sidebar et le
  // QuickMenu depuis la 9.1 : c'étaient les seules entrées à appeler
  // `history` en direct, donc les seules qu'un verrou d'historique ne pouvait
  // pas couvrir. `nav.ts` teste déjà `gestureActive` avant d'appeler — le
  // double contrôle ne change aucun comportement, il ferme la divergence.
  undo: () => void shellHooks.onUndo(),
  redo: () => void shellHooks.onRedo(),
  /**
   * SCRUB à trois doigts = vider le calque actif (4.15).
   *
   * Le MÊME chemin que le menu du panneau et que le secteur « ⌫ Vider » du
   * QuickMenu — `layerOps.onClear`, qui pousse UN pas d'undo (`erase`). Aucun
   * second chemin : c'est la doctrine de la 4.10, et c'est ce qui garantit que
   * ⌘Z rendra exactement ce que le geste a pris.
   *
   * Et il ANNONCE, dans les deux cas. Vider un calque qui a du contenu se voit ;
   * frotter un calque DÉJÀ vide ne produit rien du tout, et serait alors
   * indiscernable d'un geste non reconnu — c'est la leçon n°64, celle qui a
   * coûté deux sessions au cutter. La vacuité se lit sur le DOCUMENT (compteur
   * d'encre O(1) de `LayerStack`), jamais sur le champ de chunks (leçon n°48).
   *
   * `layerOps` est déclaré plus bas dans le module : cette fonction n'est
   * appelée que par un événement de pointeur, jamais à l'initialisation
   * (leçon n°11 — le contrôle est ici, pas dans le typecheck).
   */
  scrubClear: () => {
    // MÊME verrou que ⌘Z, que les boutons de la barre et que le tap 2/3 doigts,
    // et il est ICI plutôt que dans `nav.ts` pour la raison qui vaut pour tout
    // ce geste : il doit s'ANNONCER. `shellHooks.onUndo` fait déjà exactement
    // ça — refuser et le dire.
    if (gestureActive()) {
      toast('Terminez le geste pour vider le calque')
      return
    }
    // ET le verrou d'AJUSTEMENT (9.1), pour la raison qui a mis l'autre ici :
    // ce geste MUTE le document et POUSSE une op, dans la fenêtre même que
    // `ajustGele` déclare gelée. Il refuse et le dit, comme les trois autres
    // portes de l'historique.
    if (ajustGele()) return
    const id = stack.activeId
    if (stack.isEmpty(id)) {
      toast('Calque déjà vide')
      return
    }
    layerOps.onClear(id)
    toast('Calque vidé — ⌘Z pour annuler')
  },
  /**
   * L'angle du canevas a bougé (T24). `nav.ts` a fait la géométrie ; ici on
   * fait ce qui n'est pas de la géométrie — la pastille, le mémo de cadrage, et
   * la lecture d'angle temps réel.
   *
   * La lecture emprunte la bulle de la 3E (`showLecture`), au même style et au
   * même endroit : c'est la même question posée pendant un geste (« de combien
   * ai-je tourné ? »), elle n'a pas besoin d'un second habillage. Elle ne vit
   * QUE pendant le geste — la pastille, elle, lui survit, et c'est la division
   * du travail entre les deux : l'une répond pendant, l'autre après.
   */
  onCanvasRotate: (enCours, sx, sy) => {
    noterRotation()
    if (enCours) showLecture(`${degresCanevas()}°`, sx, sy - 36)
    else hideLecture()
  },
})

/** Marge du cadrage : 5 % du plus PETIT côté de la fenêtre, de chaque côté. */
const FIT_MARGE = 0.05

/**
 * AJUSTER À L'ÉCRAN (tranche 12). Deuxième appel depuis la pose obtenue =
 * retour à la pose précédente.
 *
 * La bbox se prend sur le DOCUMENT (leçon n°48) : `strokes[]` et leurs bornes
 * monde `wx0..wy1`, jamais `contentBounds()` du champ de chunks — un trait pas
 * encore monté (zone froide), verrouillé ou en cours de déplacement n'est PAS
 * dans le champ, et cadrer sur un état de rendu reviendrait à ignorer une
 * partie du dessin en fonction de l'endroit où l'on se tient.
 *
 * Exclus : les traits `deleted` (ils ne sont gardés que pour l'undo) et les
 * traits de GOMME, qui ne portent aucune encre — c'est déjà la définition que
 * le document se donne de lui-même dans son compteur d'encre (`noteInk` n'est
 * appelé que `if (!s.erase)`). Cadrer sur un coup de gomme encadrerait du vide.
 */
/**
 * `retourPossible` (7.5) — le second appel de la touche `F` REVIENT à la vue
 * d'avant, et c'est voulu pour une touche qu'on tape deux fois par réflexe. Le
 * repère prédéfini 🌍 Vue globale, lui, doit CADRER à chaque fois : une rangée
 * de liste qui vous renvoie d'où vous venez au second clic serait un piège.
 * Un paramètre plutôt qu'un second cadrage : les deux entrées doivent viser le
 * même rectangle, sinon l'une mentirait sur ce que l'autre a montré.
 */
function fitToInk(retourPossible = true): boolean {
  // Nouvelle commande de caméra : la main reprend la main (tranche 11).
  camera.stopGlide()
  if (
    retourPossible &&
    fitMemo !== null &&
    camera.tx === fitMemo.tx &&
    camera.ty === fitMemo.ty &&
    camera.tzoom === fitMemo.tz
  ) {
    camera.tx = fitMemo.fx
    camera.ty = fitMemo.fy
    camera.tzoom = fitMemo.fz
    fitMemo = null
    return true
  }
  const b = bboxEncreVisible()
  if (!b) {
    // Rien de visible : on ne bouge pas, et on le DIT (une commande muette
    // laisserait croire au raccourci cassé — règle UX de Reda).
    toast('Rien à cadrer — aucune encre visible')
    return false
  }
  const depart = { fx: camera.tx, fy: camera.ty, fz: camera.tzoom }
  camera.fitTo(b.x0, b.y0, b.x1, b.y1, Math.min(camera.viewW, camera.viewH) * FIT_MARGE)
  fitMemo = { ...depart, tx: camera.tx, ty: camera.ty, tz: camera.tzoom }
  return true
}

/**
 * LA BOÎTE DE L'ENCRE VISIBLE, en monde — c'est-à-dire « le dessin », au sens
 * où l'utilisateur l'entend. Extraite de `fitToInk` par la 7.1, qui a besoin
 * EXACTEMENT du même rectangle : « Ajuster à l'écran » et « exporter tout le
 * dessin » doivent cadrer la même chose, sans quoi l'un des deux mentirait sur
 * ce que l'autre a montré. Une seule définition, deux appelants.
 *
 * La bbox se prend sur le DOCUMENT (leçon n°48) : `strokes[]` et leurs bornes
 * monde `wx0..wy1`, jamais `contentBounds()` du champ de chunks — un trait pas
 * encore monté (zone froide), verrouillé ou en cours de déplacement n'est PAS
 * dans le champ, et cadrer sur un état de rendu reviendrait à ignorer une
 * partie du dessin en fonction de l'endroit où l'on se tient.
 *
 * Exclus : les traits `deleted` (ils ne sont gardés que pour l'undo) et les
 * traits de GOMME, qui ne portent aucune encre — c'est déjà la définition que
 * le document se donne de lui-même dans son compteur d'encre (`noteInk` n'est
 * appelé que `if (!s.erase)`). Cadrer sur un coup de gomme encadrerait du vide.
 *
 * Calques VISIBLES seulement : l'encre d'un calque à l'œil fermé ne doit pas
 * tirer le cadrage vers une zone où l'on ne verrait rien. `effVisible` est le
 * prédicat qui fait foi (Solo prime, œil de groupe compris) — jamais `visible`
 * lu à la main, qui manquerait ces deux règles.
 *
 * COÛT du balayage, mesuré aux DEUX bouts du domaine (leçon n°58 — une
 * structure de coût ne se juge pas sur un point) : à `?seed=100000`, le geste
 * ENTIER coûte 2,4 ms médian (1,8 min, 5,0 max sur 12 passes) ; sur un
 * document épars il tombe sous le seuil de mesure. C'est un geste ponctuel,
 * jamais une frame : rien de tout ceci ne tourne par frame.
 */
function bboxEncreVisible(): { x0: number; y0: number; x1: number; y1: number } | null {
  const visibles = new Set<number>()
  for (const l of stack.layers()) if (stack.effVisible(l)) visibles.add(l.id)
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const s of strokes) {
    if (s.deleted || s.erase || !visibles.has(s.layerId)) continue
    if (s.wx0 < x0) x0 = s.wx0
    if (s.wy0 < y0) y0 = s.wy0
    if (s.wx1 > x1) x1 = s.wx1
    if (s.wy1 > y1) y1 = s.wy1
  }
  return x0 > x1 ? null : { x0, y0, x1, y1 }
}

// --- historique (undo/redo illimité) ---
/** Un morceau à créer : ses points bakés + la nature de ses deux bouts. */
interface SplitPiece {
  points: Float32Array
  capStart: boolean
  capEnd: boolean
  /** Ce morceau est-il DANS la sélection ? Renseigné par la découpe au lasso
   * (`ClipRun`), absent au banc par index — il ne sert qu'à savoir lesquels
   * partent en glissement (`forDrag`), jamais à la géométrie. */
  inside?: boolean
  /**
   * LE PLAN DE COUPE DE CE BOUT, quand le découpeur le connaît : la tangente du
   * PARENT là où il a tranché, en px de dessin et dans le repère du parent (donc
   * invariante par le rebasage que `splitStroke` fait juste après — une
   * translation ne touche pas une direction).
   *
   * Elle EXISTE pour la coupe transverse (`RubanTransverse`), dont le premier
   * point est décalé latéralement et dont le premier segment ne dit donc rien du
   * plan. Elle est absente des bouts INTÉRIEURS d'une coupe longitudinale, où la
   * devinette du tessellateur (le premier segment du morceau) est exacte et doit
   * le rester au bit — mais elle est PRÉSENTE aux deux bouts EXTRÊMES quand le
   * parent en portait un : ce bout-là n'est pas neuf, c'est le bout DU PARENT, et
   * il a été tranché par le plan du parent. Chaque découpeur qui donne à un
   * morceau le `capStart` du parent lui donne donc aussi son `cutStartDir` —
   * les deux décrivent le MÊME bout, et les séparer, c'est rendre l'arrondi en
   * silence. Voir `BrushOptions.cutStartDir` pour le chiffre du défaut.
   *
   * ⚠️ JUMEAU DÉCLARÉ : `ClipRun` porte les deux mêmes champs, pour la même
   * raison — c'est lui que `pendingSplits` mémorise et que l'aperçu tessellise.
   */
  dirStart?: [number, number]
  dirEnd?: [number, number]
}

/**
 * DÉCOUPE (moteur-ordre Temps 2, points 3+4+5) : remplace un trait par N
 * morceaux, l'original passant `deleted` (jamais détruit → l'undo est
 * bit-exact). C'est la SEULE primitive de découpe ; la géométrie des morceaux
 * lui est fournie par l'appelant (découpe au lasso en 5/5, par index au banc).
 *
 * Les deux propriétés que le chantier existe pour obtenir :
 * - **rayon BAKÉ** (point 3) : chaque morceau porte sa largeur point par point,
 *   donc il ne re-simule ni la pression ni les fuseaux — plus de pâtés, plus de
 *   pincements aux coupures (bords francs acquis par construction) ;
 * - **`order` HÉRITÉ** (point 4) : le premier morceau garde EXACTEMENT l'ordre
 *   du parent, les suivants se glissent juste au-dessus sans atteindre le trait
 *   suivant. Une gomme plus récente continue donc de les mordre — c'est la fin
 *   du dé-gommage de la leçon n°56 — et l'empilement est conservé.
 *
 * `pieces` : tableaux de triplets (x, y, RAYON) dans le repère LOCAL du parent
 * (px de dessin, relatifs à son premier point) — c'est-à-dire des tranches de
 * ce que rend `bakeRadius(parent)`.
 *
 * DOIT RESTER SYNCHRONE (aucun `await`) : c'est la seule raison pour laquelle
 * monter les morceaux AVANT de retirer l'original ne laisse ni double encre ni
 * trou d'une frame — tout se joue dans la même tâche JS, sans rAF intercalé.
 *
 * `forDrag` : l'appelant enchaîne sur un GLISSEMENT (`beginSelectionDrag`). Les
 * morceaux intérieurs naissent alors directement sur un mesh individuel au lieu
 * d'entrer dans le champ de chunks pour en être retirés et retessellés dans la
 * foulée. Ni la géométrie, ni les `order`, ni l'op d'historique ne changent :
 * seul le CHEMIN DE RENDU du morceau change, et il change pour celui qu'il
 * allait prendre de toute façon une ligne plus loin.
 */
function splitStroke(s: StrokeRec, pieces: SplitPiece[], forDrag = false): number[] {
  // `nextOrderAbove` n'est PLUS appelé : les morceaux partagent l'ordre du
  // parent, donc aucun créneau à chercher. C'était un balayage O(traits) PAR
  // TRAIT DÉCOUPÉ, sur le même relâché de lasso que le reste du travail.
  const orders = allocateSplitOrders(s.order, pieces.length, 0)
  const base = bakedBrush(s.brush)
  const ids: number[] = []
  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i]!
    const pts = piece.points
    // `pts` compte des FLOATS, pas des points : 6 floats = 2 points, le
    // minimum pour un morceau qui a une longueur.
    if (pts.length < 6) continue
    // Un bout COUPÉ n'est pas une extrémité de tracé : l'embout plat ne doit
    // pas y supprimer son disque, sinon chaque coupure laisse une couture.
    //
    // LES PLANS DE COUPE SONT ÉCRITS EXPLICITEMENT, y compris à `undefined`, dès
    // que l'un des deux côtés en a un À POSER ou À RETIRER. Le retrait n'est pas
    // une précaution : `base` est la brosse du PARENT, et si celui-ci était
    // lui-même un morceau tranché, ses plans à LUI se seraient propagés par le
    // `...` à des morceaux dont les bouts ne sont plus les siens — un plan hérité
    // au mauvais endroit trancherait de travers, en silence et pour de bon
    // (`brush` est persisté). Recouper un morceau déjà découpé est le cas
    // NOMINAL de ce moteur, pas un cas limite (cf. `bakeRadius`).
    const plans =
      piece.dirStart !== undefined ||
      piece.dirEnd !== undefined ||
      base.cutStartDir !== undefined ||
      base.cutEndDir !== undefined
    const brush =
      piece.capStart && piece.capEnd && !plans
        ? base
        : {
            ...base,
            capStart: piece.capStart,
            capEnd: piece.capEnd,
            cutStartDir: piece.dirStart,
            cutEndDir: piece.dirEnd,
          }
    // Le repère d'un trait est relatif à SON premier point : on rebase.
    const fx = pts[0]!
    const fy = pts[1]!
    const local = new Float32Array(pts.length)
    for (let j = 0; j < pts.length / 3; j++) {
      local[j * 3] = pts[j * 3]! - fx
      local[j * 3 + 1] = pts[j * 3 + 1]! - fy
      local[j * 3 + 2] = pts[j * 3 + 2]!
    }
    const p = addStroke(
      local,
      s.originX + fx / s.drawZoom,
      s.originY + fy / s.drawZoom,
      s.drawZoom,
      brush,
      s.color,
      s.thicknessLocked,
      s.alpha,
      s.layerId,
      s.nd ?? 0, // morceau de découpe : le nœud du PARENT, jamais celui du regard
      s.erase,
      s.alphaLocked,
      orders[i]!,
    )
    // Le GROUPE se transmet aux morceaux (T14), au même titre que l'`order` :
    // couper un trait groupé ne le fait pas sortir de son groupe — les deux
    // moitiés en font partie, comme le parent en faisait partie.
    p.groupId = s.groupId
    // Ce morceau part DIRECTEMENT en glissement : il naît sur un mesh
    // individuel (`mountStroke` prend cette voie dès que `dragging` est vrai)
    // au lieu d'entrer dans le champ pour en être retiré et RETESSELLÉ aussitôt
    // par `beginSelectionDrag`. Une tessellation au lieu de deux, et zéro
    // couple add/remove de chunk par morceau.
    //
    // Conditions RECOPIÉES de `beginSelectionDrag`, qui seul décide qui prend un
    // mesh de drag : la GOMME PIXEL n'en prend jamais (invisible, son effet
    // passe par le depth du champ — un mesh la rendrait VISIBLE), un trait
    // VERROUILLÉ vit déjà sur un mesh hors champ (le marquer ferait tenter à
    // `endSelectionDrag` de l'insérer dans le champ), et en legacy rien ne
    // « quitte le champ » puisqu'il n'y en a pas.
    if (forDrag && piece.inside === true && useChunks && !s.erase && !s.thicknessLocked) {
      p.dragging = true
      p.epoch = epoch // épinglé comme tout mesh de geste (leçon n°49, trou (a))
    }
    mountStroke(p)
    if (p.mesh) mounted.push(p)
    tiles.invalidate(p.wx0, p.wy0, p.wx1, p.wy1)
    persist.markDirtyQuiet(p.id)
    ids.push(p.id)
  }
  if (ids.length > 0) removeStroke(s.id)
  return ids
}

function removeStroke(id: number): void {
  const s = strokes[id]!
  if (s.deleted) return
  s.deleted = true
  // un trait supprimé PENDANT un déplacement (Suppr la pointe posée) ne doit
  // pas être réinséré dans les chunks à la fin du geste : fantôme cuit
  s.dragging = false
  // Et sa LOUPE au MÊME endroit, jamais dans une fonction jumelle (leçon n°49,
  // et c'est le point d'appui que la conception désigne) : un trait supprimé
  // qui garderait sa place sous le plafond la tiendrait pour un absent.
  retirerLoupe(s, false)
  // Ce trait comptait-il dans la sélection ? Relevé AVANT de l'en sortir, et
  // sur les deux formes qu'elle prend (trait entier / découpe en attente).
  const wasSelected = selected.has(s) || pendingSplits.has(id)
  // Découpe EN ATTENTE : un état de geste se remet à faux au point de SORTIE
  // du trait, pas seulement à la fin du geste (leçon n°49). C'est aussi le
  // chemin nominal de la matérialisation : `splitStroke` monte les morceaux
  // PUIS retire le parent — l'aperçu tombe ici, dans la même tâche JS, donc
  // sans une frame de double encre ni de trou.
  endPreviewSplit(s)
  indexFor(s.nd ?? 0).remove(id)
  if (!s.erase) stack.noteInk(s.layerId, -1)
  if (useChunks) stack.fieldFor(s.layerId, s.nd ?? 0).remove(id)
  unmountStroke(s)
  const mi = mounted.indexOf(s)
  if (mi >= 0) mounted.splice(mi, 1)
  selected.delete(s)
  // Seconde sortie de `selected`, donc second point où la teinte doit tomber
  // (leçon n°49 : un état de geste se remet à faux au point de SORTIE du trait,
  // pas seulement à la fin du geste). Sans ça, un ⌘Z qui ressuscite un trait
  // supprimé pendant qu'il était sélectionné le ferait revenir teinté à vie.
  s.selTint = null
  // La sélection peut se VIDER par ici (⌘Z sur l'`add` d'un trait sélectionné,
  // gomme au trait, relecture d'historique) : le ticker ne redessine la boîte
  // QUE tant qu'il y a une sélection, donc sans ce nettoyage elle restait
  // affichée à l'écran pour toujours, avec sa barre. Conditionné à
  // `wasSelected` : une suppression EN MASSE hors sélection (vider un calque,
  // supprimer un calque — 100 000 appels) ne doit pas payer un `clear()` par
  // trait pour un état qui ne bouge pas.
  if (wasSelected && !hasSelection()) {
    selGfx.clear()
    syncSelectionBar()
  }
  tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
  camera.dirty = true
  persist.markDirty(id)
  stack.touch(s.layerId)
}

function restoreStroke(id: number): void {
  const s = strokes[id]!
  if (!s.deleted) return
  s.deleted = false
  indexFor(s.nd ?? 0).insert(id)
  if (!s.erase) stack.noteInk(s.layerId, 1)
  tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
  camera.dirty = true
  persist.markDirty(id)
  stack.touch(s.layerId)
}

function moveStrokes(ids: number[], dx: number, dy: number, invalidateTiles = true): void {
  for (const id of ids) {
    const s = strokes[id]!
    // Un trait supprimé ne doit JAMAIS être re-inséré dans l'index spatial :
    // `insert` n'y dédoublonne pas, le doublon resterait coincé à jamais.
    // Nécessaire pendant le geste (⌘Z/Suppr la pointe posée) ET en relecture
    // d'historique : une op `move` peut légitimement nommer un trait qu'une
    // op ultérieure annulée a supprimé (revue de la garde) — seule cette
    // garde protège le replay.
    if (s.deleted) continue
    if (invalidateTiles) tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
    // Même raison qu'à `poserBrosse` : l'ancre d'une loupe ne suit pas
    // `originX`, donc un trait déplacé resterait cloué à l'écran.
    retirerLoupe(s, false)
    indexFor(s.nd ?? 0).remove(id)
    if (useChunks) stack.fieldFor(s.layerId, s.nd ?? 0).remove(id) // re-inséré à la nouvelle cellule via refresh
    s.originX += dx
    s.originY += dy
    s.wx0 += dx
    s.wx1 += dx
    s.wy0 += dy
    s.wy1 += dy
    indexFor(s.nd ?? 0).insert(id)
    if (invalidateTiles) tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
    if (s.mesh) layoutStroke(s)
    persist.markDirtyQuiet(id) // une seule programmation, après la boucle
    stack.touch(s.layerId)
  }
  persist.schedulePending()
  camera.dirty = true
}

// Le panneau est installé plus bas (après la persistance) : référence tardive.
let panelRef: { refresh(): void } | null = null

const history = new History({
  removeStroke,
  restoreStroke,
  moveStrokes,
  // Indirection volontaire : `clearSelection` est déclarée plus bas dans le
  // module et l'appel se fait bien après l'initialisation (leçon n°11, 3
  // récidives par ce couloir exactement).
  clearSelection: () => clearSelection(),
  // Transform (3E) undo/redo : re-swap bit-exact des géométries (le trait
  // n'est jamais en cours de drag ici → setStrokeGeometry).
  transformGeom: (ids, geoms) => {
    for (let i = 0; i < ids.length; i++) {
      const s = strokes[ids[i]!]
      if (s) setStrokeGeometry(s, geoms[i]!)
    }
    camera.dirty = true
  },
  // Arrange (T13) : le MÊME chemin que la commande, donc l'undo ne peut pas
  // reconstruire autrement qu'elle. Deux implémentations de « poser des order »
  // auraient fini par ne plus démonter les mêmes structures de rendu.
  applyOrders: (ids, orders) => appliquerOrdres(ids, orders),
  applyGroups: (ids, gids) => appliquerGroupes(ids, gids),
  applyLocks: (ids, to) => appliquerVerrous(ids, to),
  /**
   * Recoloration (vague 9, T1) : le MÊME écrivain que l'engagement — un pas
   * d'ajustement annulé doit rendre exactement ce qu'il a pris, dans les
   * chunks, les meshes, les tuiles et sur le disque.
   *
   * Le calque de routage est celui du PREMIER trait retrouvé, pas une valeur
   * mémorisée dans l'op : un ajustement porte sur un calque, mais ses traits
   * ont pu déménager entre-temps (fusion) — `peindreCouleurs` a l'échappatoire
   * unitaire pour ceux-là.
   */
  applyColors: (ids, colors) => {
    let layerId = stack.activeId
    for (let i = 0; i < ids.length; i++) {
      const s = strokes[ids[i]!]
      if (s !== undefined) {
        layerId = s.layerId
        break
      }
    }
    peindreCouleurs(layerId, ids, colors, ids.length, true)
  },
  // Opérations de calque (vague 3) — la LIFO de l'historique garantit que
  // le calque est restauré avant les traits qui en dépendent.
  layerRestore: (rec, index) => {
    stack.addLayer(rec, index)
    persist.markLayers(stack.layers())
  },
  layerRemove: (id) => {
    stack.deleteLayer(id)
    persist.markLayers(stack.layers())
  },
  layerMove: (from, to) => {
    stack.moveLayerIndex(from, to)
    tiles.clear()
    camera.dirty = true
    persist.markLayers(stack.layers())
  },
  layerOpacity: (id, v) => {
    stack.setOpacity(id, v)
    tiles.clear()
    persist.markLayers(stack.layers())
    panelRef?.refresh()
  },
  layerBlend: (id, b) => {
    stack.setBlend(id, b)
    persist.markLayers(stack.layers())
  },
  layerClip: (id, v) => {
    stack.setClip(id, v)
    tiles.clear()
    camera.dirty = true
    persist.markLayers(stack.layers())
  },
  /**
   * EFFET RASTER d'un calque (T5) — le MÊME chemin que l'engagement, comme
   * `applyColors` l'est pour la recoloration : deux façons de poser un flou
   * auraient fini par ne pas rafraîchir les mêmes structures.
   *
   * AUCUN `tiles.clear()`, et c'est une décision, pas un oubli : les tuiles du
   * champ lointain ne portent pas les effets raster (elles sont cuites À PLAT,
   * tous calques mêlés), donc les recuire ne changerait pas un pixel — ce
   * serait payer plusieurs secondes de cuisson pour rien. Le mur n°2 du plan,
   * dans sa conséquence la moins visible.
   */
  layerFxMasque: (id, mq) => {
    stack.setMasque(id, mq?.traits ?? null, mq?.inverse ?? false)
    camera.dirty = true
    persist.markLayers(stack.layers())
  },
  layerFx: (id, passe, r) => {
    stack.setFx(id, passe, r)
    camera.dirty = true
    persist.markLayers(stack.layers())
    // Pas de `panelRef?.refresh()` ici, contrairement à `layerOpacity` juste
    // au-dessus : `setFlou` émet `onChange`, que le panneau écoute déjà. Son
    // voisin doit le faire parce que `setOpacity`, lui, ne le fait pas.
  },
  layerReorder: (order) => {
    stack.reorder(order)
    tiles.clear()
    camera.dirty = true
    persist.markLayers(stack.layers())
  },
  // Groupes (3D) — l'œil du groupe change la visibilité effective des
  // membres, mais sa création/dissolution ne touche AUCUN pixel : pas
  // d'invalidation de tuiles ici.
  groupAssign: (gid, name, memberIds) => {
    stack.assignGroup(memberIds, name, gid)
    persist.markLayers(stack.layers())
    persist.markGroups(stack.groupsList())
    panelRef?.refresh()
  },
  groupDissolve: (gid) => {
    stack.dissolveGroup(gid)
    persist.markLayers(stack.layers())
    persist.markGroups(stack.groupsList())
    panelRef?.refresh()
  },
  layerGroup: (layerId, gid) => {
    stack.setLayerGroup(layerId, gid)
    persist.markLayers(stack.layers())
    persist.markGroups(stack.groupsList())
    panelRef?.refresh()
  },
})

// Les boutons Annuler/Rétablir de la sidebar se grisent dès que leur pile est
// vide — c'est aussi ce qui arrête la rafale du maintien à l'épuisement de
// l'historique. ÉVÉNEMENTIEL (poussé par l'historique, jamais sondé par frame)
// et mémoïsé côté sidebar : zéro écriture DOM en régime établi. `tools` est
// déclaré bien plus haut et `install` a déjà eu lieu — pas de TDZ (leçon n°11).
history.onChange = () => tools.setHistoryState(history.canUndo(), history.canRedo())
history.onChange()

// --- gomme : efface le trait au premier passage ---
let erasing = false
let eraseHits: number[] = []
let lastEraseX = 0
let lastEraseY = 0
/**
 * PORTÉE MULTI-CALQUES DU GESTE DE GOMME EN COURS (T16a) — `null` = le calque
 * actif seul, c'est-à-dire TOUT le comportement d'avant cette tranche.
 *
 * LATCHÉ AU POSÉ, pour la même raison que `lassoMode` et `lassoBehind` : un
 * geste garde la portée qu'il avait au départ, même si un second doigt tape la
 * bascule ou verrouille un calque en cours de route. Une portée relue par point
 * serait deux vérités dans un même coup de gomme — et, côté coût, une requête
 * de calques par `pointermove`.
 *
 * `null` est aussi le COURT-CIRCUIT (leçon n°76) : les deux lecteurs testent la
 * nullité d'abord et repartent sur le chemin d'avant le diff, à l'identique.
 *
 * Remis à `null` sur CHAQUE sortie de geste (leçon n°49) : `endStroke`,
 * `cancelStroke`, le relâché de la gomme au trait, et `abortGestures`. Il n'est
 * de toute façon lu que sous `erasing`/`liveIsErase`, mais un drapeau de geste
 * qui survit à son geste est exactement ce que cette leçon interdit.
 */
let eraseScope: number[] | null = null

/**
 * FERME LA GOMME AU TRAIT — le drapeau, la portée, et le pas d'annulation de ce
 * qu'elle a DÉJÀ effacé. Les trois vont ensemble, et c'est toute la raison de
 * cette porte : l'op était poussée au RELÂCHÉ seulement, si bien que toute
 * sortie qui éteignait `erasing` sans passer par là rendait irrécupérables des
 * traits déjà détruits — ⌘Z ne les connaissait pas. Détruire est le geste où
 * « interrompu » ne peut pas vouloir dire « oublié » : l'encre effacée reste
 * effacée, comme l'encre posée reste posée, mais elle reste ANNULABLE.
 *
 * Trois appelants, et c'est la liste ENTIÈRE des sorties de la gomme au trait :
 * le relâché, `abortGestures` (blur, `pointercancel`, second doigt) et Échap.
 */
function finGomme(): void {
  erasing = false
  eraseScope = null // portée du geste (T16a) : elle meurt avec lui (leçon n°49)
  if (eraseHits.length > 0) history.push({ type: 'erase', ids: eraseHits })
  eraseHits = []
}

/**
 * Calques que la gomme MORD pour le geste qui s'ouvre — `null` quand la portée
 * est le calque actif (le défaut).
 *
 * Ce que la liste exclut, et pourquoi c'est un refus SILENCIEUX par calque :
 * - **verrouillé** (T15) — le verrou de calque parle quand on VISE un calque
 *   verrouillé (le refus en tête du `pointerdown`, qui reste entier). Ici on ne
 *   vise pas : on passe la gomme sur le document. Un toast par calque épargné,
 *   à chaque coup de gomme, serait du bruit sur un geste répétitif ;
 * - **invisible** — effacer ce qu'on ne voit pas est le cas d'école de la
 *   mutation muette. Le Solo est honoré par `effVisible`, donc un Solo actif
 *   ramène la portée à un seul calque, ce qui est exactement ce qu'il promet.
 */
function porteeGomme(): number[] | null {
  if (!tools.eraserAllLayers) return null
  const ids: number[] = []
  for (const rec of stack.layers()) {
    if (rec.locked === true || !stack.effVisible(rec)) continue
    ids.push(rec.id)
  }
  // Le calque actif est forcément dedans (le `pointerdown` a déjà refusé le
  // geste s'il est verrouillé ou masqué) ; la garde couvre le cas dégénéré où
  // la portée se réduirait à lui seul — auquel cas on retombe sur le chemin
  // court-circuité plutôt que de faire tourner la branche multi pour rien.
  return ids.length > 1 ? ids : null
}

/**
 * AI-JE TOUCHÉ CE TRAIT ? — LA vérité de visée, partagée par les trois gestes.
 *
 * Trois appelants et pas un de plus : le viseur du clic/des Ciseaux/d'Automatic
 * (`pileSousPointe`) et les DEUX branches de la gomme au trait (`eraseAt`, calque
 * actif et tous calques). C'est délibéré — quatre lectures de « qui est dessus »
 * ont dû être réalignées en une nuit (`116c19e`) parce qu'elles répondaient
 * différemment à la même question. **Ne pas en écrire une cinquième** : ce qui
 * doit changer change ICI, et les trois gestes bougent ensemble.
 *
 * ═══ LE RAYON EST CELUI DU TRAIT, PLUS CELUI DU GESTE ═══
 *
 * `rWorld` est la tolérance du POINTEUR (le doigt n'est pas un pixel) ; le rayon
 * du TRAIT s'y ajoute, parce que la question est « ai-je touché son ENCRE », pas
 * « ai-je touché sa ligne centrale » (celle-là, c'est `projeterSurTrait`).
 *
 * ⚠️ ET CE RAYON N'EST PAS LE MÊME DANS LES DEUX RÉGIMES DE POINTS (T6).
 *
 * - **normal** : le 3ᵉ canal est une PRESSION, le rayon n'est pas dans les
 *   points. On prend `size / 2`, la demi-épaisseur NOMINALE — c'est le MAXIMUM
 *   que la brosse atteindra, donc une visée généreuse sur un trait effilé. C'est
 *   le comportement d'avant cette tranche, et il ne change pas d'un bit ;
 * - **baké** (`bakedRadius`) : le 3ᵉ canal EST le rayon, point par point, et
 *   c'est le seul qui dise la vérité. Un morceau de découpe transverse est un
 *   DEMI-ruban : ses points portent ~la moitié du rayon, mais son `brush.size`
 *   reste celui du PARENT (`bakedBrush` est un spread, il ne touche pas `size`).
 *   Viser sur le nominal y était donc **×2 trop indulgent** : on désignait le
 *   morceau en cliquant à côté de lui, dans le papier. Le rayon est INTERPOLÉ le
 *   long du segment, comme il l'est partout ailleurs sur un tracé baké (leçon
 *   n°59 : c'est l'interpolation du rayon qui fait que couper ne déforme pas).
 *
 * Le coût : une soustraction et une multiplication par segment, sur le SEUL
 * régime baké. Le régime normal garde son `r2` constant, hissé hors de la
 * boucle — `eraseAt` passe ici depuis `pointermove`, ce n'est pas un chemin où
 * l'on paie pour rien.
 */
/**
 * BUDGET DE MATÉRIALISATION D'UN COUP DE GOMME (T7) — combien de traits un seul
 * relâché a le droit de DÉCOUPER.
 *
 * Ce n'est pas un réglage de confort : c'est la borne qui garde le relâché de la
 * gomme dans le même ordre de grandeur que celui du lasso, dont `PREVIEW_MAX`
 * borne déjà les parents à 64. La gomme mord en général moins de traits qu'un
 * lasso n'en enferme (sa bande est étroite), mais une rature de graffeur sur une
 * planche dense peut en toucher beaucoup — et le relâché est le seul moment où
 * l'utilisateur attend.
 *
 * AU-DELÀ, LE GESTE NE RATE PAS : on retombe sur le chemin d'aujourd'hui, la
 * BANDE DE PROFONDEUR. Les deux sont visuellement équivalents (c'est la
 * propriété qui rend cette tranche tenable), donc le repli ne se voit pas — il
 * se DIT, parce qu'un document qui garde des bandes n'a pas les mêmes propriétés
 * qu'un document découpé (une bande mord ce qui passe dessous plus tard).
 */
const GOMME_BUDGET_TRAITS = 64

/**
 * BILAN DU DERNIER COUP DE GOMME (T7) — la sonde sans laquelle « la gomme a-t-elle
 * découpé ? » n'a pas de réponse.
 *
 * Une gomme destructive et une bande de profondeur sont VISUELLEMENT
 * ÉQUIVALENTES : c'est la propriété qui rend cette tranche tenable, et c'est
 * aussi ce qui rend son succès INVISIBLE. Un banc qui regarderait l'écran ne
 * saurait pas dire lequel des deux mécanismes a tourné — exactement le piège de
 * `f9b7305`, où un garde a passé une tranche entière mort sans que rien ne
 * puisse l'interroger.
 *
 * `refus` porte la CAUSE quand la bande est conservée, jamais un simple booléen :
 * les causes ne demandent pas la même action de qui les lit. Elles sont **SEPT**,
 * et cette liste est tenue à jour parce qu'un compte faux y a déjà survécu à sa
 * correction (elle était écrite « trois » quand le code en portait six) :
 *
 * | cause | ce qu'elle dit |
 * |---|---|
 * | `legacy` | pas de champ de profondeur : rien à matérialiser |
 * | `symétrie` | un guide est actif — la bande sait creuser le miroir, pas la découpe |
 * | `épaisseur verrouillée` | la largeur vue n'est pas celle de la géométrie |
 * | `translucide` | trancher y ferait des embouts ronds (mur n°4) |
 * | `budget (N > 64)` | trop de traits pour un seul relâché |
 * | `trop de tronçons (N > 128)` | un trait en peigne sous une gomme droite |
 * | `bande dégénérée` | garde d'entrée : contour à moins de 3 sommets |
 *
 * Les cinq premières sont exercées par `banc:gomme-destructive` ; la sixième
 * l'est aussi depuis que la garde a montré comment l'atteindre. La septième est
 * une garde d'entrée que je ne sais pas déclencher, et elle le dit.
 */
let gommeBilan: {
  materialisee: boolean
  refus: string | null
  traits: number
  coupes: number
  avales: number
  /** Candidats par bbox, et ceux que la bande MORD vraiment. L'écart entre les
   * deux est ce que la géométrie a écarté — sans lui, « 0 coupe » ne dit pas si
   * la gomme a raté sa cible ou si le garde a refusé. */
  candidats: number
  mordus: number
  /** LE COÛT RÉEL du relâché, en ms — plan ET application, rien d'autre. C'est
   * le seul chiffre de coût de cette tranche : le temps mesuré depuis un banc
   * contient ses propres attentes de frames et ne dit rien du moteur. Jumeau de
   * `coutLasso.ms`. */
  ms: number
} = {
  materialisee: false,
  refus: null,
  traits: 0,
  coupes: 0,
  avales: 0,
  candidats: 0,
  mordus: 0,
  ms: 0,
}

/**
 * CE QU'UN COUP DE GOMME VA FAIRE — calculé AVANT de toucher au document.
 *
 * Trois temps, et l'ORDRE est le mécanisme (même doctrine qu'`appliquerBooleen`) :
 * on CALCULE tout d'abord, on décide ENSUITE si la matérialisation est complète,
 * on APPLIQUE enfin. Décider en cours de boucle laisserait un document à moitié
 * découpé et à moitié couvert d'une bande, c'est-à-dire un état que personne n'a
 * demandé et que l'undo ne saurait pas défaire d'un pas.
 */
interface PlanGomme {
  /** Candidats rendus par l'index (bbox) — AVANT tout test géométrique. */
  candidats: number
  /** Ceux que la bande MORD vraiment. Sans ce compteur, « la gomme n'a rien
   * coupé » ne distingue pas « aucun trait sous la bande » de « la géométrie a
   * refusé » — deux causes qui demandent deux actions différentes de qui les
   * lit (leçon n°64). */
  mordus: number
  /** Les découpes à appliquer : le parent, et les morceaux qui SURVIVENT. */
  coupes: Array<{ s: StrokeRec; pieces: SplitPiece[] }>
  /** Les traits que la bande recouvre ENTIÈREMENT — ils disparaissent. */
  avales: StrokeRec[]
  /**
   * POURQUOI la matérialisation est refusée, quand elle l'est — et `null` quand
   * elle passe. Un refus qui ne dit pas sa cause est un refus qu'on ne peut pas
   * corriger (leçon n°64), et il y en a plusieurs ici qui n'ont rien à voir.
   */
  refus: string | null
}

/**
 * LA GOMME DEVIENT DESTRUCTIVE (T7) — le plan d'un coup de gomme.
 *
 * ⛔ **JAMAIS APPELÉE PENDANT LE GESTE.** Un dab de gomme est O(1) aujourd'hui
 * (une bande qui écrit sa profondeur) ; en destructif il devient
 * O(traits × points). C'est la raison d'être de la gomme par depth, et le
 * dossier l'écrit en encadré. Cette fonction ne tourne qu'au RELÂCHÉ.
 *
 * ═══ LA GÉOMÉTRIE, ET POURQUOI ELLE EST CELLE DU LASSO ═══
 *
 * La bande est rendue en POLYGONE (`contourDeBande`), puis tout le reste est le
 * chemin de la coupe transverse, à l'identique : `sectionsTransverses`,
 * `rubansDepuisSections`, les plans de coupe sous `planFaisable`, le garde. Une
 * seule géométrie de coupe dans le moteur — l'alternative (une seconde
 * implémentation « région bande ») était le mode d'erreur n°66/94, celui des
 * jumeaux qui divergent au premier réglage.
 *
 * ═══ CE QUE LE PLAN REFUSE, ET POURQUOI CHAQUE REFUS EST NOMMÉ ═══
 *
 * - **`?legacy=1`** : pas de champ, donc pas de depth, donc la gomme y est déjà
 *   inerte. Rien à matérialiser, et surtout rien à casser ;
 * - **la SYMÉTRIE** : un guide actif fait creuser les deux côtés, et seule la
 *   bande sait le faire (elle émet ses répliques et leurs sœurs) ;
 * - **un trait à ÉPAISSEUR VERROUILLÉE dans la morsure** : son rayon est mis à
 *   l'échelle AU RENDU, donc la largeur qu'on voit n'est pas celle que porte sa
 *   géométrie locale — la couper d'après la mauvaise largeur serait faux sans
 *   que rien ne le dise. C'est le MÊME refus que celui du lasso
 *   (`transverse = !s.thicknessLocked`), et pour la même raison d'unités ;
 * - **l'encre TRANSLUCIDE** : trancher sa géométrie y crée une couture (mur
 *   n°4) — la lame la refuse déjà pour la même raison, et la mesure montre des
 *   embouts ronds là où la bande laissait des bords droits ;
 * - **le BUDGET** dépassé.
 *
 * Dans TOUS ces cas on garde la BANDE, c'est-à-dire le comportement d'avant
 * cette tranche. La liste complète des sept causes, et laquelle est exercée par
 * quel cas de banc, est au doc-comment de `gommeBilan` — un seul endroit la
 * tient, parce qu'un compte écrit à deux endroits y a déjà divergé.
 *
 * ═══ ⚠️ LES BANDES ANCIENNES RESTENT VIVANTES — décision, pas oubli ═══
 *
 * Un document enregistré AVANT cette tranche contient des bandes de gomme
 * persistées. Elles ne sont **pas** matérialisées : ni ici (on n'est appelé
 * qu'au relâché d'un geste), ni au chargement. **Muter un document à
 * l'ouverture** — sans geste de l'utilisateur, donc sans pas d'undo naturel, et
 * avec l'autosave derrière — est la classe de risque qu'on ne prend pas.
 *
 * Conséquence, et elle est VISIBLE : dans un document ancien, les zones gommées
 * restent PIÉGÉES (une bande vivante mord tout trait plus ancien qui passe
 * dessous, où qu'il aille) ; dans un document neuf, elles sont VIDES. **Les deux
 * mondes coexistent, et la frontière est le moment du geste, pas celui du
 * document.** Le banc le mesure (`banc:gomme-destructive`, cas « une bande
 * ANCIENNE mord encore ») plutôt que de le supposer, et c'est une question
 * nommée au dossier de gate : une action explicite « assainir les gommes
 * anciennes » serait le geste juste, et c'est un arbitrage de Reda sur SES
 * documents. Ce n'est pas un chemin de repli inventé pour l'occasion
 * (leçon n°58) : c'est le chemin de production d'aujourd'hui, exercé par tout
 * document en `?legacy=1` et par tout trait verrouillé en épaisseur.
 */
function planifierGomme(bandePts: Float32Array, bandeBrush: BrushOptions, ox: number, oy: number, dz: number, portee: number[] | null, calque: number): PlanGomme {
  const plan: PlanGomme = { candidats: 0, mordus: 0, coupes: [], avales: [], refus: null }
  if (!useChunks) {
    plan.refus = 'legacy'
    return plan
  }
  /**
   * ⚠️ LA SYMÉTRIE — le refus qui manquait, et il manquait EN SILENCE.
   *
   * Sous un guide de symétrie, un coup de gomme creuse les DEUX côtés : l'aperçu
   * le montre pendant le geste (`majRepliquesVives` s'applique aussi à
   * `liveEraseMesh`), et le chemin de bande le matérialise
   * (`emettreRepliques`, qui pousse en plus les bandes SŒURS de chaque
   * réplique). La découpe, elle, ne plane que la bande PRIMAIRE : aucune
   * isométrie n'entre dans `planifierGomme`.
   *
   * Sans ce refus, le chemin de succès sortait AVANT la ligne qui émet les
   * répliques — **l'encre du côté miroir, montrée effacée par l'aperçu,
   * réapparaissait au relâché**, sans refus, sans warn, `materialisee: true`.
   * C'est exactement la classe que le refus `translucide` existe pour
   * fermer — « un geste qui rate sous les yeux de l'utilisateur » — appliquée
   * cette fois à la moitié du canevas. Trouvé par la garde d'intégrité au flux
   * de contrôle, pas par une mesure : le chemin est univoque.
   *
   * ON REFUSE PLUTÔT QUE DE PLANIFIER LES ISOMÉTRIES, et c'est la voie courte
   * ET sûre : la bande d'aujourd'hui gère déjà miroir + sœurs par calque, donc
   * le refus rend la parité EXACTE avec le comportement d'avant la tranche.
   * Planifier N contours isométriques sous le même budget est faisable ; ce
   * serait une tranche, pas une ligne.
   */
  if (symetrieActive()) {
    plan.refus = 'symétrie'
    return plan
  }
  // La bande, bakée puis rendue en polygone — dans SON repère local.
  const bandeBaked = bakeRadius(bandePts, bandeBrush)
  const contour = contourDeBande(bandeBaked)
  if (contour.length < 6) {
    plan.refus = 'bande dégénérée'
    return plan
  }
  // …puis porté en MONDE, une seule fois. C'est le repère commun : chaque trait
  // candidat le ramènera ensuite dans le sien. Passer par l'ÉCRAN
  // (`polyToStrokeLocal`) serait un détour ET une dépendance à la caméra, que
  // rien n'oblige ici — la bande vient d'être posée, pas visée.
  const monde = new Array<number>(contour.length)
  for (let i = 0; i < contour.length; i += 2) {
    monde[i] = ox + contour[i]! / dz
    monde[i + 1] = oy + contour[i + 1]! / dz
  }
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i < monde.length; i += 2) {
    x0 = Math.min(x0, monde[i]!)
    x1 = Math.max(x1, monde[i]!)
    y0 = Math.min(y0, monde[i + 1]!)
    y1 = Math.max(y1, monde[i + 1]!)
  }
  const cibles: StrokeRec[] = []
  index.query(x0, y0, x1, y1, 0, (id) => {
    const s = strokes[id]!
    // LA PORTÉE EST EXACTEMENT CELLE DE LA GOMME D'AUJOURD'HUI — arbitrage 2 du
    // dossier, et il ne se discute pas ici : une gomme qui change de portée en
    // changeant de mécanisme serait deux corrections dans un diff.
    if (s.deleted || s.erase) return
    if (portee === null ? s.layerId !== calque : !portee.includes(s.layerId)) return
    if (estVerrouille(s)) return // verrou par trait (lame 2) ET verrou de calque
    cibles.push(s)
  })
  plan.candidats = cibles.length
  if (cibles.length > GOMME_BUDGET_TRAITS) {
    plan.refus = `budget (${cibles.length} > ${GOMME_BUDGET_TRAITS})`
    return plan
  }
  /**
   * ⚠️ LES REFUS PAR TRAIT SE DÉCIDENT SUR LA MORSURE, PAS SUR LA BBOX.
   *
   * Ils se décidaient sur les candidats de l'index, c'est-à-dire sur des
   * RECTANGLES : un surligneur simplement PROCHE du geste — bbox sécante,
   * jamais touché — forçait la bande pour tout le geste. Conservateur, invisible
   * à l'image, mais le taux de refus était plus haut que nécessaire sur une
   * planche mixte opaque/translucide, et le doc-comment de cette fonction
   * disait déjà « dans la morsure ». (Constat de la garde d'intégrité.)
   *
   * Le BUDGET, lui, reste sur les candidats et c'est délibéré : c'est une borne
   * de COÛT, et elle doit tomber AVANT le travail géométrique qu'elle borne.
   */
  for (const s of cibles) {
    // Le polygone dans le repère de CE trait — cf. `mondeVersStrokeLocal`, et
    // la note qui dit pourquoi son jumeau du lasso ne peut pas y déléguer.
    const local = mondeVersStrokeLocal(s, monde)
    const baked = bakeRadius(s.points, s.brush)
    const sections = sectionsTransverses(baked, local)
    let mord = false
    for (const sec of sections) {
      if (sec.length > 0) {
        mord = true
        break
      }
    }
    if (!mord) continue // la bbox le disait candidat, la géométrie dit non
    plan.mordus++
    if (s.thicknessLocked) {
      plan.refus = 'épaisseur verrouillée'
      return plan
    }
    /**
     * ⚠️ L'ENCRE TRANSLUCIDE — le MUR n°4, et la lame le refuse déjà.
     *
     * Trancher la géométrie d'un trait translucide y crée une couture que trois
     * variantes n'ont pas su refermer (`src/tessellate.ts:70`, « limite CONNUE,
     * arbitrage de Reda en attente » depuis le 2026-07-27) : `netCut` est
     * conditionné à `alpha >= 1`, donc les morceaux d'un surligneur gardent des
     * embouts RONDS au lieu d'être coupés à plat.
     *
     * MESURÉ à la capture, sur un surligneur de 40 coupé par une gomme de 40 :
     * le mécanisme de BANDE laisse une encoche à bords DROITS ; la découpe
     * laisse un bout BOMBÉ d'un côté et CREUSÉ de l'autre. Ce n'est pas un
     * assombrissement (le profil de luminance ne descend pas : min 46 avant,
     * min 46 après) — **c'est un défaut de FORME**, la famille du constat n°21.
     *
     * On refuse donc le GESTE ENTIER, et pas seulement ce trait-là : épargner le
     * surligneur individuellement le laisserait INTACT sous une gomme qui vient
     * de passer dessus, c'est-à-dire un geste qui rate sous les yeux de
     * l'utilisateur. Garder la bande efface tout — l'opaque comme le
     * translucide — exactement comme avant cette tranche. Le jour où le mur n°4
     * tombera, cette ligne tombera avec lui.
     */
    if (s.alpha < 1) {
      plan.refus = 'translucide'
      return plan
    }
    const rubans = rubansDepuisSections(
      baked,
      sections,
      s.brush.capStart !== false,
      s.brush.capEnd !== false,
      s.brush.cutStartDir,
      s.brush.cutEndDir,
      local,
    )
    // ON GARDE CE QUI EST DEHORS. C'est l'inverse du lasso — là-bas le `inside`
    // est ce qu'on prend, ici c'est ce qu'on efface — et c'est la seule ligne de
    // toute la chaîne qui change de sens entre les deux outils.
    const survivants = rubans.filter((r) => !r.inside)
    if (rubans.length > TRONCONS_MAX) {
      plan.refus = `trop de tronçons (${rubans.length} > ${TRONCONS_MAX})`
      return plan
    }
    if (survivants.length === 0) {
      // La bande recouvre TOUT le trait : il n'en reste rien.
      plan.avales.push(s)
      continue
    }
    plan.coupes.push({
      s,
      pieces: survivants.map((r) => ({
        points: r.points,
        capStart: r.capStart,
        capEnd: r.capEnd,
        dirStart: r.dirStart,
        dirEnd: r.dirEnd,
      })),
    })
  }
  return plan
}

/**
 * LE COUP DE GOMME S'APPLIQUE (T7) — et il tient en UN pas d'undo.
 *
 * ⌘Z rend TOUT (arbitrage 1 du dossier) : les morceaux redeviennent les parents
 * entiers, les traits avalés reviennent. C'est possible parce que `splitStroke`
 * est bit-réversible — c'est sa raison d'être — et parce qu'on pousse un SEUL
 * `batch` : sans lui, ⌘Z défairait la rature trait par trait et laisserait le
 * document dans un état que personne n'a dessiné, exactement comme pour les
 * bandes sœurs et les répliques de symétrie.
 *
 * ⚠️ ET LA BANDE N'EST JAMAIS AJOUTÉE AU DOCUMENT sur ce chemin. Le dossier
 * décrit « la bande reste, puis on la supprime » ; la bande n'existe pendant le
 * geste que comme APERÇU (`liveEraseMesh`), pas comme trait. Ne pas la créer du
 * tout est donc strictement équivalent au fait de la créer puis de la
 * supprimer — avec une propriété de plus : il n'y a aucun instant où le
 * document contient une bande que l'undo devrait savoir ne pas ressusciter.
 */
function appliquerGomme(plan: PlanGomme): number {
  const ops: HistoryOp[] = []
  const groups: Array<{ origId: number; pieceIds: number[] }> = []
  for (const { s, pieces } of plan.coupes) {
    const ids = splitStroke(s, pieces)
    // AUCUN morceau retenu : `splitStroke` n'a alors PAS retiré le parent (sa
    // dernière ligne y est conditionnée), le trait est intact, il n'y a rien à
    // historiser. Même garde que les Ciseaux, et pour la même raison.
    if (ids.length > 0) groups.push({ origId: s.id, pieceIds: ids })
  }
  if (groups.length > 0) ops.push({ type: 'split', groups })
  if (plan.avales.length > 0) {
    const ids = plan.avales.map((s) => s.id)
    for (const id of ids) removeStroke(id)
    ops.push({ type: 'erase', ids })
  }
  if (ops.length === 0) return 0
  // LES CALQUES TOUCHÉS, chacun une fois : leur contenu vient de changer, donc
  // leur vignette est périmée. `addStroke` le fait pour chaque morceau créé,
  // mais un trait AVALÉ ne passe pas par lui — sans cette boucle, un calque
  // entièrement gommé garderait sa vignette d'avant (et une vignette qui affirme
  // un état qu'elle n'a plus est exactement ce que le protocole interdit).
  const touches = new Set<number>()
  for (const { s } of plan.coupes) touches.add(s.layerId)
  for (const s of plan.avales) touches.add(s.layerId)
  for (const id of touches) stack.touch(id)
  history.push(ops.length === 1 ? ops[0]! : { type: 'batch', ops })
  persist.schedulePending()
  camera.dirty = true
  return groups.length + plan.avales.length
}

function strokeHitAt(s: StrokeRec, wx: number, wy: number, rWorld: number): boolean {
  const lx = (wx - s.originX) * s.drawZoom
  const ly = (wy - s.originY) * s.drawZoom
  const pts = s.points
  const n = pts.length / 3
  const bake = s.brush.bakedRadius === true
  // La tolérance du GESTE seule ; le rayon du TRAIT s'y ajoute ci-dessous, et
  // c'est lui qui diffère entre les deux régimes.
  const rq = rWorld * s.drawZoom
  // Le rayon du régime NORMAL, hissé : constant tout le long du trait, il ne
  // doit rien coûter dans la boucle.
  const r = rq + s.brush.size * 0.5
  let ax = pts[0]!
  let ay = pts[1]!
  let ar = pts[2]!
  if (n === 1) {
    const dx = ax - lx
    const dy = ay - ly
    const r1 = bake ? rq + ar : r
    return dx * dx + dy * dy < r1 * r1
  }
  for (let i = 1; i < n; i++) {
    const bx = pts[i * 3]!
    const by = pts[i * 3 + 1]!
    const br = pts[i * 3 + 2]!
    const vx = bx - ax
    const vy = by - ay
    const len2 = vx * vx + vy * vy
    let t = len2 > 0 ? ((lx - ax) * vx + (ly - ay) * vy) / len2 : 0
    if (t < 0) t = 0
    else if (t > 1) t = 1
    const dx = lx - (ax + vx * t)
    const dy = ly - (ay + vy * t)
    // Le rayon AU POINT LE PLUS PROCHE, pas au sommet : sur un morceau en fuseau
    // les deux diffèrent, et c'est le point le plus proche qu'on vise.
    const rs = bake ? rq + (ar + (br - ar) * t) : r
    if (dx * dx + dy * dy < rs * rs) return true
    ax = bx
    ay = by
    ar = br
  }
  return false
}

/**
 * Point de la POLYLIGNE de `s` le plus proche de (wx, wy) — écrit dans
 * `projWX/projWY`, rend le carré de la distance MONDE.
 *
 * La LIGNE CENTRALE, jamais le bord de l'encre (là où `strokeHitAt` gonfle du
 * demi-rayon de brosse pour répondre « ai-je touché ? ») : deux tracés qui
 * partagent un point de ligne centrale se JOIGNENT vraiment, alors que deux
 * bords qui se touchent laissent un demi-rayon de décalage entre les axes. La
 * question n'est pas la même, la géométrie non plus.
 */
function projeterSurTrait(s: StrokeRec, wx: number, wy: number): number {
  const lx = (wx - s.originX) * s.drawZoom
  const ly = (wy - s.originY) * s.drawZoom
  const pts = s.points
  const n = pts.length / 3
  let ax = pts[0]!
  let ay = pts[1]!
  let best = Infinity
  let bx = ax
  let by = ay
  for (let i = 1; i < n; i++) {
    const bx2 = pts[i * 3]!
    const by2 = pts[i * 3 + 1]!
    const vx = bx2 - ax
    const vy = by2 - ay
    const len2 = vx * vx + vy * vy
    let t = len2 > 0 ? ((lx - ax) * vx + (ly - ay) * vy) / len2 : 0
    if (t < 0) t = 0
    else if (t > 1) t = 1
    const qx = ax + vx * t
    const qy = ay + vy * t
    const dx = lx - qx
    const dy = ly - qy
    const d2 = dx * dx + dy * dy
    if (d2 < best) {
      best = d2
      bx = qx
      by = qy
    }
    ax = bx2
    ay = by2
  }
  if (n === 1) {
    const dx = lx - ax
    const dy = ly - ay
    best = dx * dx + dy * dy
  }
  projWX = s.originX + bx / s.drawZoom
  projWY = s.originY + by / s.drawZoom
  // Retour en unité MONDE : la distance se compare à un seuil ÉCRAN plus haut,
  // et `s.drawZoom` n'a rien à voir avec le zoom courant (leçon n°50).
  return best / (s.drawZoom * s.drawZoom)
}

/**
 * RULER SNAP (T19) — le point d'un tracé, aimanté au trait voisin.
 *
 * Rend une position en px ÉCRAN (l'unité de `livePoints`), ou `null` si aucun
 * voisin n'est assez près. UNE requête d'index par appel, et l'appelant n'en
 * fait que DEUX par tracé : au posé et au relâché. Jamais par `pointermove` —
 * `accrocheRequetes` est là pour que cette phrase soit une mesure et pas une
 * intention.
 *
 * PORTÉE : le calque ACTIF seul, comme le posé de la gomme. Un trait posé sur
 * un calque masqué ou verrouillé qui viendrait happer le premier point serait
 * une mutation dont l'utilisateur ne peut pas voir la cause — et ça garde
 * l'ensemble de candidats petit. Divergence écrite au dossier.
 */
function accrocherAuVoisin(sx: number, sy: number): [number, number] | null {
  accrocheRequetes++
  const [wx, wy] = camera.screenToWorld(sx, sy)
  const r = ACCROCHE_TRAIT_PX / camera.zoom
  let best = r * r
  let bx = 0
  let by = 0
  let trouve = false
  index.query(wx - r, wy - r, wx + r, wy + r, 0, (id) => {
    const s = strokes[id]!
    // La gomme est exclue : sa bande est invisible par nature, s'y accrocher
    // serait viser un trait qu'on ne voit pas.
    if (s.deleted || s.erase || s.layerId !== stack.activeId) return
    const d2 = projeterSurTrait(s, wx, wy)
    if (d2 < best) {
      best = d2
      bx = projWX
      by = projWY
      trouve = true
    }
  })
  if (!trouve) return null
  return [camera.worldToScreenX(bx, by), camera.worldToScreenY(bx, by)]
}

/**
 * ═══ LE VERROU, DANS LES DEUX BRANCHES (décision Reda) ═══
 *
 * `estVerrouille` écarte le trait dans les DEUX portées ci-dessous — mono-calque
 * et multi-calques. Écrit deux fois parce qu'il y a deux boucles, et c'est
 * exactement la classe de la leçon n°105 : corriger un motif à un endroit ne le
 * corrige pas là où il se répète. Un banc à deux moitiés le vérifie
 * (`banc:verrou-gomme`), et un sabotage d'une ligne le fait tomber.
 *
 * ⚠️ CE QUE LE VERROU COUVRE, ET CE QU'IL NE COUVRE PAS. Cette gomme-ci est la
 * gomme AU TRAIT : elle supprime des objets, donc le verrou d'objet la concerne
 * directement. La gomme PIXEL, elle, ne passe pas par ici : elle pose un trait
 * `erase` qui écrit une profondeur dans le champ, et rien dans ce mécanisme ne
 * sait lire un `objLock` — masquer un trait verrouillé au depth buffer serait un
 * autre chantier (leçon n°52). Le verrou de CALQUE, lui, la couvre déjà par
 * l'autre bout : on ne dessine pas sur un calque verrouillé
 * (`refuseCalqueVerrouille`). C'est donc `objLock` + gomme pixel qui reste
 * ouvert, et c'est dit plutôt que tu.
 *
 * ⚠️ EFFET DE BORD VOULU sur le commentaire de `pileSousPointe` : il annonce
 * « le MÊME hit-test que la gomme au trait, jamais une seconde vérité de
 * visée ». C'était vrai du HIT-TEST et faux de la PORTÉE — le clic
 * (`inSelectionGroup`) et l'Automatic (`dansPorteeVisible`) écartaient déjà les
 * traits verrouillés, la gomme non. Les trois portent maintenant la même règle,
 * et la phrase est vraie telle quelle. Vérifié aux trois sites.
 */
function eraseAt(px: number, py: number): void {
  const [wx, wy] = camera.screenToWorld(px, py)
  const rw = tools.eraserSize / camera.zoom
  // N'efface que le trait le PLUS RÉCENT sous la gomme (celui du dessus) —
  // on pèle la pile trait par trait au lieu de tout emporter d'un coup.
  let top = -1
  const scope = eraseScope
  if (scope === null) {
    /**
     * Scopée au calque ACTIF (comportement Procreate).
     *
     * « Le dessus » se lit sur l'`order`, l'`id` ne départageant que les ex
     * æquo — la MÊME clef d'empilement que `pileSousPointe` et que la branche
     * multi-calques ci-dessous, jamais une seconde vérité. Cette branche
     * comparait des `id`, ce que les deux commentaires relevaient : depuis
     * moteur-ordre les deux grandeurs sont DÉCOUPLÉES, et les morceaux d'une
     * découpe portent des `id` NEUFS avec l'`order` du parent (leçon n°61) —
     * la gomme pelait donc le morceau récent d'un VIEUX trait avant le trait
     * réellement au-dessus. Tant que `order === id` (un document jamais
     * découpé) la clef rend exactement la même chose.
     */
    let topOrder = -Infinity
    index.query(wx - rw, wy - rw, wx + rw, wy + rw, 0, (id) => {
      const s = strokes[id]!
      if (s.erase || s.layerId !== stack.activeId) return
      // BRANCHE 1/2 — le verrou. Testé AVANT le hit-test, comme les deux autres
      // rejets : un trait qu'on n'a pas le droit de toucher ne mérite pas un
      // `strokeHitAt`.
      if (estVerrouille(s)) return
      // Écarté AVANT le test de recouvrement, comme ci-dessous : un candidat
      // qui ne peut plus gagner ne mérite pas un `strokeHitAt` (le seul coût
      // par point non trivial de cette boucle).
      if (s.order < topOrder || (s.order === topOrder && id < top)) return
      if (!strokeHitAt(s, wx, wy, rw)) return
      topOrder = s.order
      top = id
    })
  } else {
    /**
     * PORTÉE MULTI-CALQUES (T16a) — « le dessus » n'est plus le plus grand `id`
     * du calque actif : entre deux calques, c'est LA PILE DE CALQUES qui tranche,
     * et l'`id` ne dirait rien de leur ordre. Le rang se lit donc d'abord
     * (`orderIndex`, bas → haut), l'`order` du trait ensuite, l'`id` en dernier
     * pour les ex æquo — la même clef d'empilement que `pileSousPointe`, le
     * viseur du clic (T3), des ciseaux (T10) et de l'Automatic (T6), et pas une
     * seconde vérité.
     *
     * Ce commentaire a MENTI jusqu'ici : il annonçait déjà cette égalité alors
     * que `pileSousPointe` ne triait que sur `order` puis `id`, sans le rang.
     * En mono-calque les deux clefs rendent la même chose, donc l'affirmation
     * passait ; en multi c'était `eraseAt` qui avait raison et le clic qui
     * désignait le trait CACHÉ. Le rang est désormais dans les deux.
     *
     * Corollaire : sur ce chemin la gomme a cessé de comparer des `id` dès la
     * T16a, là où l'`id` aurait produit un choix arbitraire entre deux calques.
     * La branche mono-calque ci-dessus le fait désormais aussi — les deux
     * portent la même clef, il n'y a plus de chemin qui empile autrement que
     * l'autre.
     */
    let topRang = -1
    let topOrder = -Infinity
    index.query(wx - rw, wy - rw, wx + rw, wy + rw, 0, (id) => {
      const s = strokes[id]!
      if (s.erase || !scope.includes(s.layerId)) return
      // BRANCHE 2/2 — le MÊME verrou. Deux boucles, deux écritures : c'est la
      // leçon n°105, et elle se paie ici en une ligne plutôt qu'en une session.
      if (estVerrouille(s)) return
      const rang = stack.orderIndex(s.layerId)
      // Écarté AVANT le test de recouvrement : un candidat qui ne peut plus
      // gagner ne mérite pas un `strokeHitAt` (le seul coût par point non trivial
      // de cette boucle).
      if (rang < topRang) return
      if (rang === topRang && (s.order < topOrder || (s.order === topOrder && id < top))) return
      if (!strokeHitAt(s, wx, wy, rw)) return
      topRang = rang
      topOrder = s.order
      top = id
    })
  }
  if (top >= 0) {
    removeStroke(top)
    eraseHits.push(top)
  }
}

// --- lasso : sélection / déplacement / suppression ---
let lassoActive = false
let lassoPts: number[] = []
/** ⌘ (ou Ctrl) tenu au POSÉ du geste de sélection : si le relâché s'avère être
 * un CLIC, il descendra d'un cran dans la pile au lieu d'en prendre le dessus
 * (Select Behind, T3). Latché au posé et relu au relâché : une SEULE lecture du
 * modificateur pour les deux décisions qu'il commande (sauter la boîte de
 * transform ici, descendre là-bas) — deux lectures à deux instants feraient
 * deux vérités, et ⌘ relâché en cours de clic suffirait à les faire diverger.
 * Réécrit — vrai comme faux — à CHAQUE posé de la branche de sélection, donc il
 * ne peut pas rester armé, et il n'est lu que sous `lassoActive`, que les deux
 * sorties du geste éteignent (`pointerup`, `abortGestures`). */
let lassoBehind = false
/** Mode LATCHÉ au posé (T4), pour la même raison que `lassoBehind` : un geste
 * garde la géométrie qu'il avait au départ, même si un onglet est tapé en cours
 * de route (deux doigts). Un seul mode par geste, lu une seule fois. */
let lassoMode: SelMode = 'lasso'
/** ANCRE du geste de sélection et dernier point vu, en px ÉCRAN. L'ancre sert
 * au CLIC dans les DEUX modes (`lassoPts[0]` ne convient plus : sous marquee il
 * contient un COIN du polygone, qui s'éloigne de la main dès qu'⌥ ancre au
 * centre). Le dernier point ne sert qu'au marquee, dont le « a-t-on bougé ? »
 * se lit sur la DIAGONALE — un rectangle n'est pas un chemin parcouru. */
let lassoDownX = 0
let lassoDownY = 0
let lassoLastX = 0
let lassoLastY = 0
/** Ce geste REPREND un chemin ouvert (T5) — latché au posé, comme le mode et le
 * modificateur, et pour la même raison : une seule lecture pour toutes les
 * décisions du geste. */
let lassoReprise = false
/** Nombre de coordonnées de `lassoPts` qui appartiennent au chemin DÉJÀ posé
 * (0 hors reprise). Le seuil clic/tracé se mesure sur ce que la main vient de
 * faire, pas sur ce qu'elle avait fait avant : sans cette borne, reposer la
 * pointe sur le nœud et la relever aussitôt compterait des centaines de pixels
 * de chemin ancien et ne serait jamais un tap. */
let lassoBaseLen = 0

/**
 * Écart maximal toléré entre la corde du polygone et l'arc de l'ellipse, en px
 * ÉCRAN. Un demi-pixel : sous le pixel d'affichage, donc sous le rayon de la
 * plus fine brosse (1 px de diamètre) — la frontière ne peut ni prendre ni
 * laisser une encre que l'œil placerait de l'autre côté.
 */
const MARQUEE_ERR_PX = 0.5
/**
 * Nombre de côtés du polygone qui APPROXIME l'ellipse. Une ellipse n'existe pas
 * dans ce moteur : une sélection EST un polygone (règle non nulle, `pointInPoly`),
 * donc la question n'est pas l'esthétique du tracé mais l'erreur de la corde,
 * e ≈ R·π²/(2n²) — d'où n ≥ π·√(R / 2e), borné à [24, 128].
 *
 * Le plafond de 128 tient l'erreur sous 0,5 px jusqu'à R = 1 660 px écran, soit
 * davantage que la diagonale d'une fenêtre : il ne mord donc JAMAIS dans le
 * domaine réel des gestes (un marquee est borné par la fenêtre). Il n'est là
 * que pour borner le coût si un jour la vue s'agrandit — pas pour arbitrer une
 * qualité, ce qui serait un refus déguisé (leçon n°48).
 */
function ellipseSegments(rayonEcran: number): number {
  const n = Math.ceil(Math.PI * Math.sqrt(Math.max(rayonEcran, 1) / (2 * MARQUEE_ERR_PX)))
  return Math.min(128, Math.max(24, n))
}

/** Tampon du polygone de marquee : réécrit EN PLACE à chaque mouvement (jusqu'à
 * 120/s), jamais recréé — `lassoPts` le RÉFÉRENCE le temps du geste, et tous
 * ses lecteurs (`selectByLasso`, `selectionCandidates`, `polyToStrokeLocal`) en
 * font leur propre copie ou le lisent sur place, sans jamais le retenir. */
const marqueeBuf: number[] = []

/**
 * RECTANGLE et ELLIPSE → un POLYGONE en px écran (T4).
 *
 * C'est tout ce que les deux modes sont : aucune géométrie neuve n'entre dans
 * le moteur de sélection. Le polygone repart dans `selectByLasso` TEL QUEL, et
 * hérite donc sans une ligne de plus de la règle non nulle, de la découpe
 * différée, du garde d'arc de la 2bis et de la teinte de la T1. Un second
 * chemin « sélection par rectangle » aurait été un second endroit où corriger
 * chacun de ces quatre acquis.
 *
 * `carre` (⇧) force le côté long sur les deux axes — carré parfait, cercle
 * parfait — en gardant le SIGNE de chaque direction (on tire vers le haut à
 * gauche comme vers le bas à droite). `centre` (⌥) fait de l'ancre le CENTRE au
 * lieu du coin. Les deux se composent, dans cet ordre : on carre d'abord le
 * vecteur, on l'étale ensuite de part et d'autre.
 */
function marqueePoly(
  mode: SelMode,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  carre: boolean,
  centre: boolean,
): number[] {
  let dx = x1 - x0
  let dy = y1 - y0
  if (carre) {
    const m = Math.max(Math.abs(dx), Math.abs(dy))
    dx = dx < 0 ? -m : m
    dy = dy < 0 ? -m : m
  }
  const ax = centre ? x0 - dx : x0
  const ay = centre ? y0 - dy : y0
  const bx = x0 + dx
  const by = y0 + dy
  const p = marqueeBuf
  p.length = 0
  if (mode !== 'ellipse') {
    p.push(ax, ay, bx, ay, bx, by, ax, by)
    return p
  }
  const cx = (ax + bx) / 2
  const cy = (ay + by) / 2
  const rx = Math.abs(bx - ax) / 2
  const ry = Math.abs(by - ay) / 2
  const n = ellipseSegments(Math.max(rx, ry))
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2
    p.push(cx + rx * Math.cos(t), cy + ry * Math.sin(t))
  }
  return p
}
// L'état du déplacement (movingSel, moveIds, moveLastX/Y, moveTotalX/Y) est
// déclaré d'un bloc en tête de module — TDZ, leçon n°11.

/**
 * Point dans le polygone du lasso — **règle NON NULLE** (nombre de tours),
 * jamais pair-impair.
 *
 * Un lasso tracé à main levée se recroise très souvent (on referme en
 * dépassant son point de départ). En pair-impair, la zone qu'on a entourée
 * DEUX fois compte deux croisements et ressort donc « dehors » : elle fait un
 * trou au milieu de ce que l'utilisateur a manifestement encerclé. Tant que la
 * sélection portait sur le trait ENTIER, ce trou passait souvent inaperçu ;
 * depuis la découpe (moteur-ordre, point 5), il TRANCHE les traits à ces
 * frontières fantômes. La règle non nulle somme les croisements SIGNÉS : deux
 * tours dans le même sens donnent 2, toujours ≠ 0, donc dedans.
 *
 * Non-régression : sur un polygone SIMPLE (non auto-intersectant), les deux
 * règles sont identiques — le geste courant ne change pas d'un pixel. Et en
 * général la zone « dedans » du non-nul CONTIENT celle du pair-impair (un
 * nombre impair n'est jamais nul), donc ce changement ne peut que rendre au
 * lasso des morceaux qu'il perdait. Les deux propriétés sont prouvées dans le
 * code par `polyRuleSelfTest` (`__encre.polyRule()`).
 *
 * Coût : deux multiplications par arête franchie et AUCUNE division (la
 * version pair-impair en faisait une) — ce test balaie tous les candidats au
 * relâché du lasso, jusqu'à 20 000 traits.
 */
// DÉPLACÉE dans `src/transverse.ts` (T1, 2026-08-02) : la coupe TRANSVERSE a
// besoin de la MÊME règle du « dedans » que la coupe longitudinale, et deux
// implémentations — même identiques le jour où on les écrit — sont le motif
// qui a produit le bug des embouts le matin même (leçon n°94). Le corps
// n'a pas changé d'un caractère ; seul son lieu a changé.
// (import en tête de fichier)

/**
 * Preuve dans le code du passage pair-impair → non-nulle (`__encre.polyRule()`,
 * jamais appelé en production). Trois propriétés, la première étant la
 * promesse faite à Reda (« le lasso normal ne bouge pas ») :
 *
 * A. sur un polygone SIMPLE, les deux règles rendent le MÊME verdict ;
 * B. sur un polygone QUELCONQUE, `pair-impair ⇒ non-nulle` (un nombre impair
 *    n'est jamais nul) — donc le changement ne peut qu'AJOUTER de la surface
 *    intérieure, jamais en retirer : aucun trait ne peut être perdu ;
 * C. sur un lasso auto-intersectant, la divergence existe VRAIMENT (sinon le
 *    correctif ne corrigerait rien — un test qui ne peut pas échouer ne
 *    prouve rien, leçon n°58 sur les chemins jamais exercés).
 */
function polyRuleSelfTest(cases = 40): string {
  // Plancher : (C) est PROBABILISTE (des sommets tirés au hasard ne se
  // recroisent pas à tous les coups). Mesuré par la garde : à 1 cas, « TEST
  // INOPÉRANT » sort 13,5 % du temps — un signal d'alarme qui ne dénonce que
  // la petitesse de l'échantillon. À 10 cas et au-delà, jamais vu sur 2 000
  // exécutions. Un test ne doit pas pouvoir crier au loup sur son propre bruit.
  cases = Math.max(10, cases)
  const evenOdd = (px: number, py: number, poly: number[]): boolean => {
    let inside = false
    const n = poly.length / 2
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = poly[i * 2]!
      const yi = poly[i * 2 + 1]!
      const xj = poly[j * 2]!
      const yj = poly[j * 2 + 1]!
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
    }
    return inside
  }
  // Distance du point au bord : sur le bord, « dedans » n'est défini par
  // AUCUNE des deux règles — une sonde qui y tombe ferait échouer le test au
  // hasard du flottant. On les écarte explicitement plutôt que de tolérer un
  // test intermittent.
  const nearEdge = (px: number, py: number, poly: number[]): boolean => {
    const n = poly.length / 2
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = poly[j * 2]!
      const ay = poly[j * 2 + 1]!
      const dx = poly[i * 2]! - ax
      const dy = poly[i * 2 + 1]! - ay
      const l2 = dx * dx + dy * dy
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2))
      const ex = px - (ax + t * dx)
      const ey = py - (ay + t * dy)
      if (ex * ex + ey * ey < 1e-4) return true
    }
    return false
  }
  let divergences = 0
  for (let c = 0; c < cases; c++) {
    // (A) polygone ÉTOILÉ autour de son centre : angles strictement
    //     croissants ⇒ simple par construction, concave compris.
    const nv = 5 + Math.floor(Math.random() * 40)
    const simple: number[] = []
    for (let k = 0; k < nv; k++) {
      const a = ((k + 0.15 + 0.7 * Math.random()) / nv) * Math.PI * 2
      const r = 20 + Math.random() * 180
      simple.push(200 + r * Math.cos(a), 200 + r * Math.sin(a))
    }
    // (C) polygone quelconque : sommets tirés au hasard, donc auto-intersectant
    //     dans l'immense majorité des cas — le lasso à main levée qui se
    //     recroise.
    const messy: number[] = []
    for (let k = 0; k < nv; k++) messy.push(Math.random() * 400, Math.random() * 400)
    for (let p = 0; p < 400; p++) {
      const px = Math.random() * 400
      const py = Math.random() * 400
      if (!nearEdge(px, py, simple)) {
        if (pointInPoly(px, py, simple) !== evenOdd(px, py, simple)) {
          return `RÉGRESSION cas ${c} : polygone SIMPLE, verdicts différents en (${px.toFixed(3)}, ${py.toFixed(3)})`
        }
      }
      if (nearEdge(px, py, messy)) continue
      const wn = pointInPoly(px, py, messy)
      const eo = evenOdd(px, py, messy)
      // (B) l'inclusion, dans le seul sens possible.
      if (eo && !wn) {
        return `INVARIANT ROMPU cas ${c} : pair-impair dit dedans, non-nulle dit dehors en (${px.toFixed(3)}, ${py.toFixed(3)})`
      }
      if (wn && !eo) divergences++
    }
  }
  if (divergences === 0) {
    return `TEST INOPÉRANT — ${cases} cas sans une seule divergence : la règle non nulle n'a rien changé, donc rien n'est prouvé`
  }
  return `OK — ${cases} cas : simple ≡ pair-impair, inclusion respectée, ${divergences} points RENDUS au lasso par la règle non nulle`
}

/** Polygone de lasso (px ÉCRAN) → repère LOCAL d'un trait (px de dessin). */
/**
 * UN POLYGONE MONDE DANS LE REPÈRE D'UN TRAIT — le transport que la gomme (T7)
 * emploie, et le seul qui n'ait pas besoin de la caméra.
 *
 * Le repère d'un trait est aligné sur le MONDE : c'est donc une translation et
 * une échelle, sans rotation à conjuguer. Rien de ce transport ne dépend de la
 * vue — la bande de gomme vient d'être POSÉE, pas visée.
 */
function mondeVersStrokeLocal(s: StrokeRec, monde: number[]): number[] {
  const out = new Array<number>(monde.length)
  for (let i = 0; i < monde.length; i += 2) {
    out[i] = (monde[i]! - s.originX) * s.drawZoom
    out[i + 1] = (monde[i + 1]! - s.originY) * s.drawZoom
  }
  return out
}

/**
 * UN POLYGONE ÉCRAN DANS LE REPÈRE D'UN TRAIT — le transport du LASSO.
 *
 * ⚠️ IL NE DÉLÈGUE PAS À `mondeVersStrokeLocal`, ET C'EST DÉLIBÉRÉ. Le trajet
 * complet est écran → monde → local, et le composer en deux appels serait la
 * bonne façon de partager — mais pas ici, pour deux raisons mesurables :
 *
 * 1. **la bit-identité.** Cette fonction plie les deux étapes en une seule
 *    expression (`(dx·c + dy·sn) · inv`) et le commentaire ci-dessous atteste
 *    qu'à angle 0 elle rend `(poly[i] − osx) · inv` AU BIT. Passer par un monde
 *    intermédiaire changerait l'ordre des opérations flottantes, donc le
 *    dernier bit, donc la géométrie de toutes les coupes au lasso ;
 * 2. **l'allocation.** Le lasso appelle ce transport PAR CANDIDAT À CHEVAL, au
 *    relâché ; un tableau monde intermédiaire par candidat est exactement le
 *    coût que la classification en écran a été écrite pour supprimer (~96 Mo
 *    transitoires par geste, mesuré).
 *
 * **CE QUI CRIERAIT SI LES DEUX DIVERGEAIENT** : `__encre.transportTest()`, qui
 * fait passer le MÊME polygone monde par les deux routes (l'une via
 * `worldToScreen` puis ce transport-ci, l'autre directement) et compare. Les
 * deux jumeaux ne partagent pas leur code ; ils partagent un TEST qui les
 * oblige à rester d'accord.
 */
function polyToStrokeLocal(s: StrokeRec, poly: number[]): number[] {
  const osx = camera.worldToScreenX(s.originX, s.originY)
  const osy = camera.worldToScreenY(s.originX, s.originY)
  const inv = s.drawZoom / camera.zoom
  // Le repère du trait est aligné sur le MONDE, pas sur l'écran (T22) : sous
  // canevas tourné, la différence écran passe par R⁻¹ avant l'échelle. À angle
  // 0 les deux lignes rendent `(poly[i] − osx) * inv` au bit.
  const c = camera.cosA
  const sn = camera.sinA
  const out = new Array<number>(poly.length)
  for (let i = 0; i < poly.length; i += 2) {
    const dx = poly[i]! - osx
    const dy = poly[i + 1]! - osy
    out[i] = (dx * c + dy * sn) * inv
    out[i + 1] = (dy * c - dx * sn) * inv
  }
  return out
}

// DÉPLACÉS dans `src/transverse.ts` (T1, 2026-08-02) : `segTs` et
// `segPolyCrossings`. La coupe TRANSVERSE avait besoin des mêmes croisements
// segment/polygone et j'en avais écrit une copie — mesurée identique au bit par
// la garde (0 différence sur 180 000 segments), MAIS portant un plafond de 64
// croisements que celle-ci n'a jamais eu. Deux jumeaux dont un seul sature en
// silence : la configuration exacte que la leçon n°94 décrit. Le corps ci-dessous
// n'a pas changé d'un caractère ; seul son lieu a changé.
// (import en tête de fichier)

/** Un tronçon issu de la découpe. `capStart`/`capEnd` disent si l'extrémité
 * correspondante est une VRAIE extrémité du tracé d'origine (true) ou une
 * COUPURE (false) — l'embout plat en dépend, sans quoi chaque coupure laisse
 * une couture. */
interface ClipRun {
  points: Float32Array
  inside: boolean
  capStart: boolean
  capEnd: boolean
  /** Le plan de coupe de ce bout — voir `SplitPiece.dirStart`, dont ces deux
   * champs sont le jumeau déclaré. `clipBakedByPoly` ne les renseigne qu'aux
   * deux bouts EXTRÊMES, et seulement s'ils venaient déjà tranchés du parent
   * (aux bouts intérieurs, neufs, sa devinette est exacte) ;
   * `rubansDepuisSections`, à tous ses bouts. */
  dirStart?: [number, number]
  dirEnd?: [number, number]
}

/**
 * Découpe une polyligne BAKÉE (triplets x, y, RAYON) contre le polygone de
 * lasso, dans le repère local du trait. Renvoie les tronçons DANS L'ORDRE du
 * tracé ; le rayon est INTERPOLÉ aux coupures, ce qui est exactement la bonne
 * grandeur à interpoler depuis le bakage (point 3) — c'est la raison pour
 * laquelle on clippe les points bakés et non les points bruts.
 *
 * Robuste aux lassos concaves : chaque tronçon est classé par son point
 * MILIEU, jamais par une parité de croisements qui dériverait.
 */
function clipBakedByPoly(
  baked: Float32Array,
  polyLocal: number[],
  /** Les embouts que le trait porte DÉJÀ. Un trait d'origine les a ronds ; un
   * morceau issu d'une découpe antérieure en a au moins un PLAT, et le
   * redécouper ne doit pas le lui rendre rond (cf. `capStart` plus bas). */
  brush: BrushOptions,
): ClipRun[] {
  const n = baked.length / 3
  const runs: ClipRun[] = []
  if (n < 2) return runs
  // 1) Points de rupture ordonnés : sommets de la polyligne + croisements.
  const bp: number[] = [baked[0]!, baked[1]!, baked[2]!]
  for (let i = 1; i < n; i++) {
    const ax = baked[(i - 1) * 3]!
    const ay = baked[(i - 1) * 3 + 1]!
    const ar = baked[(i - 1) * 3 + 2]!
    const bx = baked[i * 3]!
    const by = baked[i * 3 + 1]!
    const br = baked[i * 3 + 2]!
    // `segTs` est le tampon partagé, lu ICI et nulle part ailleurs, tout de
    // suite après l'appel qui l'a rempli.
    const nc = segPolyCrossings(ax, ay, bx, by, polyLocal)
    for (let c = 0; c < nc; c++) {
      const t = segTs[c]!
      bp.push(ax + (bx - ax) * t, ay + (by - ay) * t, ar + (br - ar) * t)
    }
    bp.push(bx, by, br)
  }
  const m = bp.length / 3
  if (m < 2) return runs
  // 2) Chaque tronçon (bp[k-1] → bp[k]) est entièrement dedans ou dehors : on
  //    classe par milieu et on fusionne les tronçons de même classe. Le point
  //    de coupure est PARTAGÉ (termine une suite, démarre la suivante) — sans
  //    quoi il resterait un trou de la largeur du trait.
  let run: number[] = [bp[0]!, bp[1]!, bp[2]!]
  let runIn = pointInPoly((bp[0]! + bp[3]!) / 2, (bp[1]! + bp[4]!) / 2, polyLocal)
  // La 1re suite démarre à l'extrémité D'ORIGINE du tracé — et celle-ci n'est
  // « vraie » (donc ronde) que si le trait n'a jamais été coupé là. Écrire
  // `true` ici RENDAIT SON EMBOUT ROND à tout morceau déjà tranché qu'on
  // re-sélectionnait : la coupe nette redevenait une pastille (constat de Reda
  // du 2026-08-02, « ARRONDI »). On lit donc la vérité du trait au lieu de la
  // supposer.
  let capStart = brush.capStart !== false
  // LE PLAN VOYAGE AVEC LE CAP, parce qu'ils décrivent le MÊME bout. Le premier
  // tronçon démarre sur l'extrémité D'ORIGINE : si celle-ci était déjà une
  // coupure, elle avait un plan, et c'est CELUI-LÀ qu'il faut lui rendre. Le
  // retirer — ce que faisait `splitStroke` pour TOUS les morceaux — rend l'embout
  // ROND au bout que personne n'a recoupé, en silence et pour de bon.
  // `undefined` dès la première coupure, exactement comme `capStart` passe à
  // faux : les bouts suivants sont NEUFS et la devinette y est exacte.
  let dirStart = brush.cutStartDir
  for (let k = 1; k < m; k++) {
    const x = bp[k * 3]!
    const y = bp[k * 3 + 1]!
    const r = bp[k * 3 + 2]!
    const px = bp[(k - 1) * 3]!
    const py = bp[(k - 1) * 3 + 1]!
    const midIn = pointInPoly((px + x) / 2, (py + y) / 2, polyLocal)
    if (midIn === runIn) {
      run.push(x, y, r)
    } else {
      if (run.length >= 6)
        runs.push({ points: Float32Array.from(run), inside: runIn, capStart, capEnd: false, dirStart })
      run = [px, py, bp[(k - 1) * 3 + 2]!, x, y, r]
      runIn = midIn
      capStart = false
      dirStart = undefined
    }
  }
  // Même raison qu'au départ, à l'autre bout : la DERNIÈRE suite se termine sur
  // l'extrémité d'origine, plate si une coupe antérieure l'avait tranchée.
  if (run.length >= 6)
    runs.push({
      points: Float32Array.from(run),
      inside: runIn,
      capStart,
      capEnd: brush.capEnd !== false,
      dirStart,
      dirEnd: brush.cutEndDir,
    })
  return runs
}

/**
 * LA DÉCOUPE RETIRE-T-ELLE QUELQUE CHOSE DE VISIBLE ? (vague 6, tranche 2bis)
 *
 * Le garde historique était `runs.length < 2` : « le clip n'a trouvé aucun
 * croisement, donc il n'y a rien à couper ». Il fuit, et il fuit par
 * construction (leçon n°62, remesuré en tranche 2 : rejouer le même lasso à
 * 100 000 traits créait encore 39 puis 20 puis 11 morceaux). La raison est
 * qu'un bout de coupure ne retombe pas EXACTEMENT sur le bord en flottant :
 * dès qu'il dérive au-delà de l'epsilon de `segPolyCrossings` (`t > 1e-7`), un
 * vrai croisement apparaît, `runs.length` vaut 2, et on rabote une lamelle.
 *
 * Élargir l'epsilon ne ferme rien : on déplacerait le seuil sans le supprimer,
 * et on le déplacerait dans l'unité du FLOTTANT, qui ne dit rien de ce qu'on
 * voit. On change donc de GRANDEUR : la question n'est plus « le clip a-t-il
 * trouvé un croisement ? » mais « ce qui part est-il seulement visible ? ».
 *
 * Le seuil est **un rayon de brosse de longueur d'arc**, et ce n'est pas un
 * réglage : c'est une propriété géométrique du ruban. Le tessellateur pose un
 * disque à CHAQUE sub-point (leçon n°4), donc le disque centré au point de
 * coupure déborde déjà d'un rayon entier vers l'extérieur. Un tronçon extérieur
 * plus court que ce rayon est intégralement RECOUVERT par ce disque : le
 * retirer ne change pas un pixel. C'est exactement la leçon n°65 lue à
 * l'endroit — « retirer une primitive de bord ne borne pas une forme faite
 * d'une union de primitives » — au lieu d'être subie.
 *
 * Hypothèses NOMMÉES, parce qu'un seuil qui ne les nomme pas est invérifiable
 * (leçon n°78) :
 *  - **unité** : `bakeRadius` range le rayon dans le triplet, donc `p[i+2]` est
 *    dans le MÊME référentiel que `p[i]`/`p[i+1]` — des px de dessin locaux au
 *    trait. Arc et seuil sont donc comparables sans conversion (leçon n°50) ;
 *  - **quel rayon** : celui du disque posé AU POINT DE COUPURE, et lui seul —
 *    c'est ce disque-là qui recouvre le tronçon qu'on retirerait. Un bout qui
 *    est une VRAIE extrémité du tracé (`capStart`/`capEnd` vrais) ne borne
 *    rien du tout : son fuseau fait tomber le rayon à zéro. Écrit d'abord avec
 *    le minimum sur tout le tronçon, ce garde s'est révélé INERTE dès qu'un
 *    bout de tracé tombait dehors — mesuré au banc : rayon 0, marge infinie,
 *    sur les deux coupes légitimes. Un seuil qui s'annule est un seuil qui
 *    n'existe pas ;
 *  - **par TRONÇON, pas en somme** : la découpe est utile dès qu'UN tronçon
 *    extérieur retire quelque chose de visible. Sommer laisserait dix lamelles
 *    invisibles franchir la barre ensemble ;
 *  - **comparaison stricte** (`>`), pour que le cas dégénéré « arc nul, seuil
 *    nul » retombe du côté du refus au lieu de passer par `0 >= 0`.
 *
 * Ce que le garde NE couvre pas, et c'est assumé : le cas symétrique (un
 * tronçon INTÉRIEUR minuscule, donc une sélection qui ne prend presque rien).
 * Il ne participe pas à la fuite — celle-ci rabote toujours par l'extérieur —
 * et le traiter changerait la sémantique de la sélection, pas celle du garde.
 */
function decoupeUtile(runs: ClipRun[]): boolean {
  let utile = false
  for (const r of runs) {
    if (r.inside) continue
    const p = r.points
    if (p.length < 6) continue
    let arc = 0
    for (let i = 3; i < p.length; i += 3) {
      arc += Math.hypot(p[i]! - p[i - 3]!, p[i + 1]! - p[i - 2]!)
    }
    let seuil = 0
    if (!r.capStart && p[2]! > seuil) seuil = p[2]!
    if (!r.capEnd && p[p.length - 1]! > seuil) seuil = p[p.length - 1]!
    gardeTrace(arc, seuil)
    if (arc > seuil) utile = true
  }
  return utile
}

/**
 * Les dernières décisions du garde, pour le banc et pour le gate. Un refus est
 * SILENCIEUX par nature (voir la divergence écrite dans tests-vague6.md) : sans
 * cette fenêtre, « le garde a-t-il mordu ? » n'aurait aucune réponse, et un
 * garde qu'on ne peut pas interroger est un garde dont on ignore le taux de
 * fuite (leçon n°62). Anneau BORNÉ, rempli au relâché du lasso — une fois par
 * trait à cheval, jamais par frame.
 */
const gardeAnneau: { arc: number; rayon: number; refuse: boolean }[] = []
function gardeTrace(arc: number, rayon: number): void {
  if (gardeAnneau.length >= 16) gardeAnneau.shift()
  gardeAnneau.push({ arc: +arc.toFixed(4), rayon: +rayon.toFixed(4), refuse: !(arc > rayon) })
}

/**
 * LES DÉCISIONS DU GARDE TRANSVERSE, pour le banc et pour le gate — jumeau
 * exact de `gardeAnneau`, et il existe pour la même raison, doublée d'une
 * histoire : ce garde a DÉJÀ été silencieusement mort une fois (`f9b7305`, sa
 * branche de repli était du code mort sur le régime PAR DÉFAUT), et rien ne
 * l'avait dit parce que rien ne pouvait l'interroger. Un garde qu'on ne peut
 * pas lire est un garde dont on ignore le taux de fuite (leçon n°62).
 *
 * Anneau BORNÉ, rempli au relâché du lasso — une fois par ruban d'un trait à
 * cheval, jamais par frame.
 */
const gardeAnneauTransverse: {
  largeurPx: number
  inside: boolean
  visible: boolean
}[] = []
function gardeTraceTransverse(largeurPx: number, inside: boolean, visible: boolean): void {
  if (gardeAnneauTransverse.length >= 32) gardeAnneauTransverse.shift()
  gardeAnneauTransverse.push({ largeurPx: +largeurPx.toFixed(3), inside, visible })
}

/**
 * SEUIL COMMUN de la coupe TRANSVERSE (T3), en px ÉCRAN — la largeur en deçà de
 * laquelle une part de trait n'existe pas pour l'œil. UN pixel : c'est la plus
 * petite largeur qu'un écran sache montrer, donc le plus petit seuil qui ne soit
 * pas un réglage. Même doctrine que `decoupeUtile` (ce qui n'est pas visible ne
 * justifie pas une découpe), exprimée dans la grandeur TRANSVERSE au lieu de la
 * longitudinale. Ce n'est PLUS provisoire : T4 a essayé d'y adjoindre le garde
 * d'arc et la mesure de rendu l'a refusé — voir `decoupeTransverseUtile`.
 */
const MORSURE_MIN_PX = 1

/**
 * LE LASSO MORD-IL LA LARGEUR DU TRAIT ? (T3) — le test qui choisit entre le
 * chemin LONGITUDINAL historique et la coupe transverse.
 *
 * LE NEUTRE EST LE CHEMIN D'AVANT, délibérément : une section transverse VIDE,
 * PLEINE ou réduite à une POINTE ne dit rien que la découpe longitudinale ne
 * sache déjà exprimer. Un lasso qui traverse un trait PERPENDICULAIREMENT ne
 * produit que celles-là — sa frontière est alors parallèle à la section, donc
 * elle la laisse entière ou la rate, jamais entre les deux (c'est exactement le
 * cas 3 de `transverse2SelfTest`). Seule une section PARTIELLE est la signature
 * de l'oblique, et c'est précisément ce que Reda a vu manquer.
 *
 * UNITÉS (classe n°1) — `sections` est en fraction de rayon (u ∈ [−1, 1], sans
 * dimension) ; `baked[i*3+2]` est un rayon en px de DESSIN locaux au trait ;
 * `sc = camera.zoom / s.drawZoom` les passe en px ÉCRAN, l'unité du lasso et
 * celle du seuil. Les deux membres de chaque comparaison sont donc des px
 * écran.
 *
 * IL FAUT LES DEUX CÔTÉS — une part prise ET une part laissée, chacune au-dessus
 * du seuil. C'est ce qui rend le test insensible au bruit flottant d'un bord de
 * lasso qui LONGE un morceau déjà coupé : la section y est partielle d'un
 * cheveu, et un cheveu ne relance pas une découpe (leçon n°62, la fuite que le
 * garde d'arc a fermée du côté longitudinal).
 */
function mordLaLargeur(baked: Float32Array, sections: SectionTransverse[], sc: number): boolean {
  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i]!
    if (sec.length === 0) continue // rien de pris ici : la découpe longitudinale sait le dire
    let pris = 0
    for (let k = 0; k + 1 < sec.length; k += 2) pris += sec[k + 1]! - sec[k]!
    // `pris` va de 0 (rien) à 2 (toute la section) ; le rayon en px écran est
    // donc le facteur qui convertit l'un comme l'autre en largeur.
    const rEcran = baked[i * 3 + 2]! * sc
    if (pris * rEcran > MORSURE_MIN_PX && (2 - pris) * rEcran > MORSURE_MIN_PX) return true
  }
  return false
}

/**
 * LA COUPE TRANSVERSE RETIRE-T-ELLE QUELQUE CHOSE DE VISIBLE ? (T3, PROVISOIRE)
 *
 * `decoupeUtile` pose la même question dans la grandeur LONGITUDINALE — « le
 * tronçon qui part est-il plus long que le disque qui le recouvre ? » — et elle
 * ne se transpose pas telle quelle : une lamelle TRANSVERSE a un arc LONG et
 * une largeur presque nulle, donc elle franchit le garde d'arc sans être
 * visible. Le garde ci-dessous est le minimum qui empêche de fabriquer un
 * morceau que personne ne verra ; **T4 re-dérivera le seuil proprement**.
 *
 * Trois conditions, toutes en px ÉCRAN (cf. `MORSURE_MIN_PX`) :
 *  - il existe un ruban PRIS et un ruban LAISSÉ. Sans les deux, rien n'est
 *    coupé — c'est l'équivalent exact du `runs.length < 2 || !runs.some(inside)`
 *    du chemin longitudinal, et c'est lui qui rend le RE-LASSO idempotent ;
 *  - le plus large des rubans pris dépasse le seuil ;
 *  - le plus large des rubans laissés aussi, sinon la découpe ne retire rien de
 *    visible — le refus que `decoupeUtile` prononce déjà de l'autre côté.
 *
 * LA LARGEUR SE LIT HORS DES POINTS D'EMBOUT (`largeurHorsEmbouts`), et sans
 * elle ce garde était du CODE MORT. `rubansDepuisSections` donne le rayon PLEIN
 * au point qui tombe sur un bout à embout rond, pour ne pas amputer le disque de
 * cap : le maximum brut d'un ruban qui touche ce bout vaut donc la largeur
 * NOMINALE du trait, quelle que soit la morsure. Mesuré au banc (Surligneur de
 * 40 px, caméra au repos) : un lasso qui longe le trait pour n'en prendre que
 * 18 px et qui déborde son bout faisait annoncer 40 au ruban pris ; une morsure
 * de 3 px au seul point d'embout, 40 aussi. Comme `mordLaLargeur` a déjà imposé
 * le même seuil aux SECTIONS juste avant, ce garde ne pouvait plus refuser
 * personne sur un trait à embouts ronds — c'est-à-dire par défaut. La géométrie
 * ne change pas d'un pixel ; seule la MESURE qui décide change.
 *
 * `largeurHorsEmbouts` rend une LARGEUR en px de dessin locaux au trait (2 × le
 * rayon rangé dans le triplet, même unité que le rayon baké d'où il vient) :
 * `× sc` la passe en px écran, l'unité de `MORSURE_MIN_PX`.
 */
/**
 * LA COUPE TRANSVERSE RETIRE-T-ELLE QUELQUE CHOSE DE VISIBLE ? (T3, et T4 s'y
 * est CASSÉ LES DENTS — lire ci-dessous avant d'y ajouter un second critère.)
 *
 * ═══ CE QUE T4 A ESSAYÉ, ET POURQUOI IL N'EN RESTE RIEN ═══
 *
 * T4 devait re-dériver ici le garde LONGITUDINAL `decoupeUtile` — « ce qui part
 * est-il plus long que le disque qui le recouvre ? », soit `arc > rayon ` — dans
 * la grandeur transverse. Le critère a été écrit, puis MESURÉ AU RENDU (jouer le
 * lasso, supprimer le morceau, compter l'encre RENDUE avant/après). Il a été
 * retiré, et voici les trois mesures qui l'ont condamné — elles sont au banc
 * (`banc:garde-transverse`), pas seulement dans ce commentaire.
 *
 * 1. **IL NE PEUT PAS DÉCIDER là où on l'avait justifié.** `rayonCouvrant` ne
 *    vaut plus de zéro que si les DEUX bouts du ruban sont de vraies coupures.
 *    Un lasso qui LONGE le trait (la pelure, le « fin sauf en un point », la
 *    demi-largeur — trois des quatre formes qui motivaient ce code) rend un
 *    ruban à deux embouts RONDS hérités du parent : `rayonCouvrant = 0`, donc
 *    `arc > 0` est vrai par construction. Mesuré : arc 340,4 contre rayon 0,00
 *    sur les trois.
 * 2. **Là où il décide, il coupe un PLATEAU.** Sur la seule forme qui lui donne
 *    deux vraies coupures — un copeau pris par une fente qui mord la largeur —
 *    l'encre RENDUE que la découpe retire est un ESCALIER quantifié par
 *    l'échantillonnage de la médiane, quand l'arc, lui, est continu. Trait à
 *    24 points sur 400 px : les fentes de 11 à 26 px retirent TOUTES 230 px
 *    rendus et laissent une image identique à l'empreinte près, puis 34-40 px
 *    en retirent 489, 60 px 921, 90 px 1 821. Un seuil sur l'arc tombe donc au
 *    milieu d'une marche, jamais à sa frontière.
 * 3. **Sur un trait dense, il refuse du VISIBLE.** Même scène à 200 points
 *    (pas ~2 px) : l'encre retirée devient une rampe continue — fente 2 → 5 px,
 *    8 → 12, 11 → 16, 13 → 20, 14 → 24, 30 → 91. Le critère refusait tout ce
 *    qui est sous 13,10 : il détruisait donc des découpes retirant jusqu'à
 *    20 px rendus, en annonçant qu'elles « auraient été invisibles ».
 *
 * Et le seuil n'était pas même stable : `rayonCouvrant` vaut 13,10 sur la fente
 * étroite et 3,10 sur la fente large, pour la même brosse.
 *
 * ⚠️ CE QUI TIENT VRAIMENT LA FRONTIÈRE VISIBLE, mesuré : `mordLaLargeur`, en
 * amont. Sur la scène de référence il refuse jusqu'à 10 px de fente (aucun
 * ruban n'est même construit, donc l'anneau reste VIDE et le geste est muet),
 * et la première fente qui passe retire 230 px. Il n'y a pas d'intervalle entre
 * les deux à récupérer par un second critère.
 *
 * ═══ CE QUI RESTE ICI ═══
 *
 * Le critère de la T3, inchangé : la LARGEUR du ruban hors de ses embouts, en
 * px ÉCRAN. C'est le seul des deux qui ait jamais séparé du visible d'un
 * invisible.
 *
 * ⚠️ ET IL N'A PAS ÉTÉ VU REFUSER — écrit plutôt que tu. Sur les ~60 lassos du
 * balayage (4 familles de géométrie, 3 densités d'échantillonnage, 7 tailles de
 * brosse), `largeurHorsEmbouts` n'est jamais descendu sous 1,85 px écran : il a
 * un PLANCHER d'environ 0,36 × le rayon écran, et `MORSURE_MIN_PX` vaut 1. Ce
 * garde ne peut donc trancher que sur un trait dont le rayon à l'écran est sous
 * ~2,8 px — c'est-à-dire au DÉZOOM. C'est exactement la classe de silence qui a
 * tué ce garde une première fois (`f9b7305`), et c'est pour ça que
 * `decoupeGardeTransverse()` existe : l'anneau permet de LUI DEMANDER ce qu'il a
 * tranché, au lieu de le supposer.
 */
function decoupeTransverseUtile(rubans: RubanTransverse[], sc: number): boolean {
  let prisVisible = false
  let resteVisible = false
  for (const r of rubans) {
    const l = largeurHorsEmbouts(r)
    const visible = l * sc > MORSURE_MIN_PX
    gardeTraceTransverse(l * sc, r.inside, visible)
    if (r.inside) prisVisible ||= visible
    else resteVisible ||= visible
  }
  // Les deux côtés doivent être visibles : sans le pris, la découpe ne retire
  // rien ; sans le reste, elle ne laisse rien — et le trait entier dit déjà
  // l'un comme l'autre, sans fabriquer de morceau.
  return prisVisible && resteVisible
}

/**
 * Croisements d'un segment avec une polyligne OUVERTE — la lame du CUTTER (T20).
 *
 * Jumelle de `segPolyCrossings`, à UNE différence qui est tout l'outil : la
 * boucle part de `i = 1` au lieu de refermer (`j = m - 1`). Un lasso est une
 * boucle, son arête de fermeture est une vraie frontière ; une ligne de coupe
 * n'en est pas une, et lui en inventer une trancherait les traits le long d'un
 * segment que personne n'a tracé, entre le départ et l'arrivée du geste.
 *
 * Même tampon `segTs` et même epsilon `t` que la jumelle, donc les deux outils
 * décident d'un croisement dans exactement la même arithmétique. Ce que
 * l'epsilon fait EXACTEMENT, dit tel quel (leçon n°60) : un croisement tombant
 * pile sur un sommet du TRAIT est exclu des deux segments adjacents, donc la
 * coupe y est ABANDONNÉE.
 *
 * MESURÉ au banc de la T20, parce que « inatteignable à la main » était une
 * affirmation et pas un chiffre (leçon n°58) : la fenêtre vaut exactement
 * 1e-7 × la longueur du segment, soit **2,60 × 10⁻⁶ px écran** sur un segment de
 * 26,04 px — dernier échec à 2,6038064e-6, premier succès à 2,6038086e-6, par
 * bissection. Elle est donc hors d'atteinte d'une main, mais PAS d'un banc, et
 * le banc l'a rencontrée : sur un tracé BAKÉ (tout morceau issu d'une coupe
 * précédente), les sommets du DOCUMENT sont aussi ceux de la GÉOMÉTRIE, si bien
 * qu'une lame dont la visée est re-dérivée d'un sommet tombe dessus au bit près.
 * Sur un trait neuf, `bakeRadius` re-dérive la ligne centrale et le cas ne se
 * présente jamais (17 visées de sommet sur 17 ont coupé). Comportement HÉRITÉ,
 * pas introduit : `segPolyCrossings` a la même règle et la même exposition.
 *
 * Asymétrie du même ordre côté LIGNE : `u ∈ [0, 1)` est
 * juste pour un polygone FERMÉ (tout sommet appartient à une arête) ; sur une
 * polyligne OUVERTE le dernier sommet n'appartient à aucune, si bien qu'une
 * coupe qui se TERMINE pile sur un trait ne le coupe pas, là où une coupe qui en
 * PART le coupe.
 */
/**
 * QUELLE ARÊTE DE LA LAME a fait chaque croisement de `segTs` — l'indice `i` de
 * son SECOND sommet, c'est-à-dire le segment `line[i−1] → line[i]`.
 *
 * ⚠️ **PRIVÉ À CE FICHIER, ET C'EST LE MÊME POINT QUE `segJs`.** `transverse.ts`
 * porte le tampon jumeau pour le POLYGONE et refuse de l'exporter, parce que la
 * jumelle d'ici (`segLineCrossings`) ne l'écrivait pas : un tampon qu'une moitié
 * de ses écrivains laisse périmé est la leçon n°94. La réponse n'est donc pas de
 * partager le sien, c'est que chaque jumelle porte le SIEN — celui-ci est écrit
 * par la seule boucle qui le remplit, et lu trois lignes après, dans
 * `cutBakedByLine` et nulle part ailleurs.
 *
 * ⚠️ MÊME RÉSERVE que son jumeau : la synchronisation des deux tampons dans
 * l'insertion triée (`segLineIs[k] = segLineIs[k−1]` qui accompagne le
 * `segTs[k] = segTs[k−1]`) n'est exercée que si une même paire de sommets du
 * TRAIT est croisée par deux arêtes de lame arrivant dans le désordre des `t` —
 * une rature qui repasse sur elle-même dans le même segment. Le banc en pose
 * une (cas « rature qui recroise »), et c'est plus que ce que le jumeau a.
 */
const segLineIs: number[] = []

function segLineCrossings(ax: number, ay: number, bx: number, by: number, line: number[]): number {
  let n = 0
  const rx = bx - ax
  const ry = by - ay
  const m = line.length / 2
  for (let i = 1; i < m; i++) {
    const cx = line[(i - 1) * 2]!
    const cy = line[(i - 1) * 2 + 1]!
    const sx = line[i * 2]! - cx
    const sy = line[i * 2 + 1]! - cy
    const denom = rx * sy - ry * sx
    if (denom === 0) continue // parallèle
    const t = ((cx - ax) * sy - (cy - ay) * sx) / denom
    const u = ((cx - ax) * ry - (cy - ay) * rx) / denom
    if (t > 1e-7 && t < 1 - 1e-7 && u >= 0 && u < 1) {
      // INSERTION triée, pour la même raison que la jumelle : ni tableau ni
      // closure de comparaison alloués sur un chemin qui tourne par segment de
      // tracé, pour chaque candidat, au relâché de la lame.
      let k = n++
      while (k > 0 && segTs[k - 1]! > t) {
        segTs[k] = segTs[k - 1]!
        segLineIs[k] = segLineIs[k - 1]!
        k--
      }
      segTs[k] = t
      segLineIs[k] = i
    }
  }
  return n
}

/**
 * LE PLAN DE COUPE D'UNE LAME — la NORMALE de l'arête qui a tranché, orientée
 * dans le sens du tracé, ET SOUMISE À LA MÊME CONDITION QUE CELLE DU LASSO.
 *
 * ═══ CE QUE CETTE FONCTION PARTAGE AVEC `transverse.ts`, ET CE QU'ELLE A FAILLI
 *     NE PAS PARTAGER ═══
 *
 * Deux choses viennent de là-bas, et il faut les deux :
 *
 * 1. **la convention de signe** — quart de tour de l'arête, puis retournement
 *    dans le sens du tracé du TRAIT (jamais celui du geste). C'est celle de
 *    `cutStartDir`, donc un morceau de lame se recoupe au lasso sans changer de
 *    langue ;
 * 2. **le contrat de faisabilité** (`planFaisable`) — un plan trop oblique pour
 *    la largeur du trait DÉTRUIT de l'encre, et doit être refusé.
 *
 * ⚠️ LA PREMIÈRE VERSION DE CETTE FONCTION N'AVAIT QUE LA PREMIÈRE, en se
 * décrivant comme « `planFrontiere` réduit à son cas simple ». La réduction
 * était juste sur l'ambiguïté — là-bas la bissection choisit entre DEUX arêtes
 * candidates, ici le croisement en désigne UNE — mais elle laissait tomber LA
 * GARDE, qui n'a rien à voir avec le nombre de candidates. La garde adverse l'a
 * mesuré au pixel : trait horizontal opaque, lame droite à θ de la
 * perpendiculaire, **427 px d'encre détruits** à θ = 75° et r = 16 (1,5 % d'un
 * trait de 28 064 px, sous la forme d'une encoche à la coupure), contre **0 px
 * à tous les angles et toutes les tailles** avant la tranche. Et la loi du
 * lasso prédisait chaque case : tout ce que `2·r·sin θ ≤ pas·cos θ` accepte
 * détruit ≤ 3 px, tout ce qu'elle refuse détruit de 7 à 427. C'est le mode
 * d'erreur n°66/94 — les jumeaux qui RECOPIENT au lieu de PARTAGER —, ici
 * commis sur un contrat plutôt que sur du code.
 *
 * Les deux longueurs de la condition sont LUES sur la géométrie au croisement,
 * jamais des constantes : `rayon` est le rayon INTERPOLÉ au point de coupure
 * (celui-là même qui sera écrit dans le morceau) et `pas` la longueur du segment
 * de tracé qui porte le croisement — exactement les deux champs `rayon`/`pas`
 * d'une `Frontiere` de `transverse.ts`.
 *
 * ⚠️ LE MÊME VECTEUR VA AUX DEUX CÔTÉS de la coupure (`dirEnd` du morceau qui
 * finit, `dirStart` de celui qui commence). C'est l'invariant « les deux côtés
 * d'une même coupure sont tranchés par la MÊME droite », que `transverse.ts`
 * tient par l'appariement explicite de ses rubans et qui se tient ici par
 * construction : il n'y a qu'une arête et qu'un appel. **`undefined` EN FAIT
 * PARTIE** : un plan refusé par la condition rend `undefined` aux DEUX côtés,
 * qui retombent donc ensemble sur la tangente. Un demi-repli rouvrirait
 * exactement le désappariement contre lequel `apparier` a été écrit.
 */
function planDeLame(
  line: number[],
  i: number,
  stx: number,
  sty: number,
  rayon: number,
  pas: number,
): [number, number] | undefined {
  if (stx === 0 && sty === 0) return undefined // tangente dégénérée : rien à orienter
  const cx = line[(i - 1) * 2]
  const cy = line[(i - 1) * 2 + 1]
  const dx2 = line[i * 2]
  const dy2 = line[i * 2 + 1]
  if (cx === undefined || cy === undefined || dx2 === undefined || dy2 === undefined) return undefined
  const ex = dx2 - cx
  const ey = dy2 - cy
  const eL = Math.hypot(ex, ey)
  if (!(eL > 1e-9)) return undefined // sommets confondus : aucune normale
  // Quart de tour, puis retourné dans le sens du tracé — mot pour mot la
  // convention de `planFrontiere`.
  const nx = -ey / eL
  const ny = ex / eL
  // LA CONDITION AVANT L'ORIENTATION : elle porte sur la DROITE, pas sur le sens
  // — `planFaisable` prend les valeurs absolues du cos et du sin, donc retourner
  // la normale ne peut pas changer son verdict. La tester ici évite d'avoir à le
  // refaire dans les deux branches.
  if (!planFaisable(nx, ny, stx, sty, rayon, pas)) return undefined
  return nx * stx + ny * sty > 0 ? [nx, ny] : [-nx, -ny]
}

/**
 * Tranche une polyligne BAKÉE (triplets x, y, RAYON) à CHAQUE croisement avec la
 * lame, dans le repère local du trait.
 *
 * Aucune notion de dedans/dehors, contrairement au lasso : tous les morceaux
 * sont gardés, à égalité. Le point de coupure est PARTAGÉ — il termine un
 * morceau et démarre le suivant — sinon chaque coupure laisserait un trou de la
 * largeur du trait (même règle que `clipBakedByPoly` et que les Ciseaux). Le
 * rayon y est INTERPOLÉ, ce qui est exactement la grandeur à interpoler depuis
 * le bakage : c'est ce qui garantit que couper ne déforme pas (leçon n°59).
 */
function cutBakedByLine(
  baked: Float32Array,
  lineLocal: number[],
  /** Cf. `clipBakedByPoly` : les embouts que le trait porte déjà. */
  brush: BrushOptions,
): SplitPiece[] {
  const n = baked.length / 3
  const pieces: SplitPiece[] = []
  if (n < 2) return pieces
  let run: number[] = [baked[0]!, baked[1]!, baked[2]!]
  // Même correctif que dans la jumelle, et pour la même raison : trancher DEUX
  // FOIS au même endroit rendait l'embout rond au premier morceau.
  let capStart = brush.capStart !== false
  // …et le PLAN de ce bout-là avec lui (cf. `clipBakedByPoly`) : un cap sans son
  // plan, c'est le même arrondi, simplement plus discret.
  let dirStart = brush.cutStartDir
  for (let i = 1; i < n; i++) {
    const ax = baked[(i - 1) * 3]!
    const ay = baked[(i - 1) * 3 + 1]!
    const ar = baked[(i - 1) * 3 + 2]!
    const bx = baked[i * 3]!
    const by = baked[i * 3 + 1]!
    const br = baked[i * 3 + 2]!
    // `segTs` est le tampon partagé, lu tout de suite après l'appel qui l'a
    // rempli — comme dans `clipBakedByPoly`, et jamais à cheval sur deux appels.
    const nc = segLineCrossings(ax, ay, bx, by, lineLocal)
    for (let c = 0; c < nc; c++) {
      const t = segTs[c]!
      const cx = ax + (bx - ax) * t
      const cy = ay + (by - ay) * t
      const cr = ar + (br - ar) * t
      /**
       * LE PLAN DE CETTE COUPURE — T5, et c'est tout ce que la lame gagne ici.
       *
       * Il valait `undefined` : le tessellateur devinait alors le plan sur la
       * TANGENTE du morceau, donc coupait PERPENDICULAIREMENT au trait quel que
       * soit l'angle de la lame. Sur un trait épais tranché en biais, la face de
       * coupe sortait droite là où la main avait tracé une oblique — le constat
       * fondateur de Reda pour le lasso (T3), à l'identique pour la lame.
       *
       * ⚠️ La tangente est celle du SEGMENT COURANT du trait, pas celle du
       * morceau : au croisement, c'est elle qui donne le sens du tracé.
       *
       * ⚠️ ET LES DEUX LONGUEURS DE LA CONDITION DE FAISABILITÉ SONT LUES ICI,
       * au croisement, jamais posées en constantes : `cr` est le rayon INTERPOLÉ
       * au point de coupure — celui-là même qui part dans les deux morceaux — et
       * la longueur du segment porteur est le `pas` du tracé. Ce sont exactement
       * les champs `rayon`/`pas` d'une `Frontiere` de `transverse.ts`, et c'est
       * ce qui fait que les deux outils décident sur la même géométrie et non
       * sur deux approximations.
       */
      const plan = planDeLame(lineLocal, segLineIs[c]!, bx - ax, by - ay, cr, Math.hypot(bx - ax, by - ay))
      run.push(cx, cy, cr)
      // LE MÊME `plan` des deux côtés : `dirEnd` pour le morceau qui finit,
      // `dirStart` pour celui qui commence. C'est l'appariement par coupure.
      if (run.length >= 6) {
        pieces.push({ points: Float32Array.from(run), capStart, capEnd: false, dirStart, dirEnd: plan })
      }
      run = [cx, cy, cr]
      capStart = false
      dirStart = plan
    }
    run.push(bx, by, br)
  }
  if (run.length >= 6)
    pieces.push({
      points: Float32Array.from(run),
      capStart,
      capEnd: brush.capEnd !== false,
      dirStart,
      dirEnd: brush.cutEndDir,
    })
  return pieces
}

/**
 * LE GARDE D'ARC (2bis) APPLIQUÉ À LA LAME — même grandeur, même seuil, même
 * `gardeTrace`, quantificateur différent et c'est le seul point à décider.
 *
 * `decoupeUtile` demande « AU MOINS UN tronçon extérieur retire-t-il quelque
 * chose de visible ? » parce que le lasso JETTE l'extérieur. La lame, elle, ne
 * jette rien : chaque morceau naît. La question devient donc « CHAQUE morceau
 * vaut-il un trait de plus dans le document ? », et c'est exactement celle que
 * les Ciseaux posent à leurs deux côtés (`couperAuxCiseaux`). Un morceau plus
 * court que le rayon posé à son bout coupé est intégralement recouvert par ce
 * disque : le produire ne changerait pas un pixel et créerait du churn — le
 * défaut que la 2bis a appris à refuser, mur n°12.
 *
 * Refuser UN morceau, c'est refuser toute la coupe de CE trait : on ne fusionne
 * pas la lamelle dans son voisin (ce serait une seconde géométrie, donc une
 * seconde vérité) et on ne la laisse pas naître. Le trait reste entier, la lame
 * passe au candidat suivant.
 *
 * Le seuil est le rayon du bout COUPÉ, jamais celui d'une vraie extrémité, pour
 * la raison écrite dans `decoupeUtile` : le fuseau y fait tomber le rayon à
 * zéro, et un seuil qui s'annule est un seuil qui n'existe pas.
 */
function morceauxUtiles(pieces: SplitPiece[]): boolean {
  let ok = true
  for (const p of pieces) {
    const pts = p.points
    if (pts.length < 6) continue
    let arc = 0
    for (let i = 3; i < pts.length; i += 3) {
      arc += Math.hypot(pts[i]! - pts[i - 3]!, pts[i + 1]! - pts[i - 2]!)
    }
    let seuil = 0
    if (!p.capStart && pts[2]! > seuil) seuil = pts[2]!
    if (!p.capEnd && pts[pts.length - 1]! > seuil) seuil = pts[pts.length - 1]!
    gardeTrace(arc, seuil)
    if (!(arc > seuil)) ok = false
  }
  return ok
}

function selectionCandidates(poly: number[]): StrokeRec[] {
  if (!useChunks) return mounted
  // Mode chunké : pas de liste « mounted » — candidats via l'index spatial
  // sur la bbox monde du polygone de lasso.
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i < poly.length; i += 2) {
    if (poly[i]! < x0) x0 = poly[i]!
    if (poly[i]! > x1) x1 = poly[i]!
    if (poly[i + 1]! < y0) y0 = poly[i + 1]!
    if (poly[i + 1]! > y1) y1 = poly[i + 1]!
  }
  /**
   * LES QUATRE COINS, ET PAS DEUX — sinon le lasso ne sélectionne plus rien dès
   * que le canevas est TOURNÉ.
   *
   * Deux coins opposés de l'ÉCRAN ne bornent le rectangle MONDE que si les deux
   * repères sont alignés. Sous rotation (T22) l'image des deux coins n'est plus
   * une diagonale de l'enveloppe monde : le rectangle rétrécit, puis s'INVERSE.
   * Or `SpatialIndex.query` ne normalise pas min/max et teste `tx0 > … ||
   * tx1 < …` — un rectangle inversé rend donc ZÉRO candidat, et le lasso
   * devient inerte sans un mot.
   *
   * MESURÉ AU BANC (`npm run banc:rotation`), sur un lasso qui entoure deux
   * traits, à géométrie de document identique :
   *
   *     0°      → 2 / 2 sélectionnés
   *     17,19°  → 1 / 2      ← ça commence là, PAS à 90°
   *     45,84°  → 0 / 2, rectangle INVERSÉ en y
   *     90°     → 0 / 2
   *
   * Et la cause est localisée, pas déduite : le MÊME geste en `?legacy=1` — qui
   * ne passe pas par cette requête d'index — sélectionne correctement à 90°.
   * Atteignable au vrai geste (`R` maintenu, glissement jusqu'au cran 90°), pas
   * seulement par une fenêtre de banc.
   *
   * ⚠️ NORMALISER min/max NE SUFFIT PAS, et c'était le correctif évident : le
   * banc mesure que le rectangle normalisé diffère encore de celui des quatre
   * coins entre 17° et 46° — il est trop PETIT, donc il perd des traits sans
   * les inverser. Il faut l'enveloppe des QUATRE coins, ce que le chemin de
   * rendu fait déjà de son côté avec `camera.viewQuad`.
   */
  const c0 = camera.screenToWorld(x0, y0)
  const c1 = camera.screenToWorld(x1, y0)
  const c2 = camera.screenToWorld(x1, y1)
  const c3 = camera.screenToWorld(x0, y1)
  const wx0 = Math.min(c0[0], c1[0], c2[0], c3[0])
  const wx1 = Math.max(c0[0], c1[0], c2[0], c3[0])
  const wy0 = Math.min(c0[1], c1[1], c2[1], c3[1])
  const wy1 = Math.max(c0[1], c1[1], c2[1], c3[1])
  const out: StrokeRec[] = []
  index.query(wx0, wy0, wx1, wy1, 0, (id) => {
    if (out.length < 20000) out.push(strokes[id]!)
  })
  return out
}

/** Côté de la GRILLE DES ARÊTES, en cellules sur le grand côté du lasso. */
const BORD_GRILLE_N = 128

/** La frontière du lasso passe-t-elle par un rectangle donné ? */
interface GrilleBord {
  /** Rectangle en px ÉCRAN, bornes comprises. */
  touche(x0: number, y0: number, x1: number, y1: number): boolean
}

/**
 * GRILLE DES ARÊTES DU LASSO — « la frontière passe-t-elle par ce rectangle ? »
 * en quatre lectures, quel que soit le nombre de sommets.
 *
 * Construite UNE fois par `selectByLasso`, en O(sommets + cellules), pour
 * répondre au garde de coût de la passe transverse (cf. `aPortee` plus bas).
 *
 * POURQUOI UNE IMAGE INTÉGRALE et pas un simple balayage de cellules : un trait
 * dont la bbox couvre la moitié de la grille paierait la moitié des cellules à
 * chaque requête, et on aurait DÉPLACÉ le coût au lieu de le retirer. Les
 * drapeaux « une arête me traverse » sont donc sommés une fois pour toutes ;
 * une requête rectangulaire est ensuite une addition de quatre entiers, quel
 * que soit sa taille.
 *
 * LA MAILLE, et sa raison : le grand côté de la bbox du lasso divisé par
 * `BORD_GRILLE_N`, cellule CARRÉE. Sur un lasso plein écran cela fait ~10 px —
 * l'ordre de grandeur du rayon écran d'une vraie brosse, c'est-à-dire de la
 * dilatation `rEcr` qu'on applique de toute façon à la requête : descendre plus
 * fin n'affinerait plus rien et ferait dominer la somme intégrale (16 384
 * additions à 128, quatre fois plus à 256). Monter plus grossier — 32 cellules,
 * soit ~40 px de maille — ferait payer la passe à tout trait passant à 40 px de
 * la frontière, c'est-à-dire à une bonne part de ce qu'on cherche à écarter.
 *
 * TOUT EST EN PX ÉCRAN (classe n°1) : le polygone arrive en écran, les bbox
 * interrogées sont celles des points PROJETÉS à l'écran, et la maille en
 * dérive. Aucune longueur de ce bloc n'est en px de dessin.
 *
 * LA LAME S'EN SERT AUSSI (`performCut`), et c'est tout l'objet de `ferme` : un
 * lasso BOUCLE (le dernier sommet rejoint le premier), une lame NON. Marquer
 * une arête qui n'existe pas ne peut jamais rater un croisement — c'est le sens
 * d'erreur admissible — mais sur une RATURE de 15 000 sommets cette diagonale
 * fantôme relierait le bout du gribouillis à son départ et marquerait sa bbox
 * en travers : la grille resterait SÛRE et deviendrait aveugle, c'est-à-dire
 * inutile là où on la pose. Le lasso garde donc le défaut `true`, au bit.
 */
function grilleAretes(
  poly: number[],
  bx0: number,
  by0: number,
  bx1: number,
  by1: number,
  /** Le tracé boucle-t-il ? Vrai pour un lasso, faux pour une polyligne. */
  ferme = true,
): GrilleBord {
  const larg = bx1 - bx0
  const haut = by1 - by0
  // `1e-6` en plancher : un lasso réduit à un point (ou vide, bornes infinies)
  // ne doit pas produire une maille nulle ou négative. La grille dégénère alors
  // en une cellule, et la garde de bbox de `touche` répond avant de la lire.
  const maille = Math.max(larg, haut, 1e-6) / BORD_GRILLE_N
  const nx = Math.max(1, Math.min(BORD_GRILLE_N, Math.ceil(larg / maille)))
  const ny = Math.max(1, Math.min(BORD_GRILLE_N, Math.ceil(haut / maille)))
  const pas = nx + 1
  // Image intégrale décalée de 1 : la ligne 0 et la colonne 0 restent nulles,
  // ce qui évite un cas particulier à chaque lecture.
  const somme = new Int32Array(pas * (ny + 1))
  const cellule = (v: number, min: number, n: number): number => {
    const k = Math.floor((v - min) / maille)
    return k < 0 ? 0 : k >= n ? n - 1 : k
  }
  const m = poly.length / 2
  // Le premier tour est l'arête de FERMETURE (m−1 → 0) : une polyligne ouverte
  // démarre donc au second, sans elle. Un tracé d'un seul sommet n'a alors
  // aucune arête, et `touche` répond « non » partout — `performCut` exige
  // quatre nombres, `selectByLasso` reste sur le chemin fermé.
  for (let i = ferme ? 0 : 1, j = ferme ? m - 1 : 0; i < m; j = i++) {
    const ax = poly[j * 2]!
    const ay = poly[j * 2 + 1]!
    const bx = poly[i * 2]!
    const by = poly[i * 2 + 1]!
    /**
     * L'ARÊTE EST SUIVIE CELLULE PAR CELLULE (supercover DDA), et non plus
     * marquée par sa BBOX PLEINE.
     *
     * La bbox était SÛRE — sur-marquer ne produit qu'un faux positif, jamais un
     * faux négatif — mais elle rendait le garde AVEUGLE sur le cas le plus
     * simple qui soit : **une lame droite a DEUX sommets et UNE arête**, dont la
     * bbox est tout le rectangle du geste. La grille marquait alors la totalité
     * de sa surface et ne filtrait plus rien, c'est-à-dire qu'elle coûtait sa
     * construction pour ne rien retirer. Une diagonale de lasso polygonal avait
     * le même défaut, en plus discret.
     *
     * Le DDA marque exactement les cellules que le segment TRAVERSE (Amanatides
     * & Woo, variante supercover : on avance sur la frontière la plus proche et
     * on marque à chaque pas). Le résultat est un SOUS-ENSEMBLE strict de la
     * bbox : le sens d'erreur reste le même, il y en a simplement beaucoup
     * moins.
     *
     * ⚠️ FILET : si la marche n'atteint pas la cellule d'arrivée dans son budget
     * de pas — ce qui ne peut venir que d'un cas numérique dégénéré —, on
     * retombe sur la BBOX PLEINE. Perdre un croisement rendrait la lame
     * silencieusement partielle ; en marquer trop ne coûte que du temps. Un
     * filet qui choisit toujours le même sens d'erreur.
     */
    const marquerBbox = (): void => {
      const qx0 = cellule(Math.min(ax, bx), bx0, nx)
      const qx1 = cellule(Math.max(ax, bx), bx0, nx)
      const qy0 = cellule(Math.min(ay, by), by0, ny)
      const qy1 = cellule(Math.max(ay, by), by0, ny)
      for (let gy = qy0; gy <= qy1; gy++) {
        const base = (gy + 1) * pas
        for (let gx = qx0; gx <= qx1; gx++) somme[base + gx + 1] = 1
      }
    }
    let cx = cellule(ax, bx0, nx)
    let cy = cellule(ay, by0, ny)
    const fx = cellule(bx, bx0, nx)
    const fy = cellule(by, by0, ny)
    somme[(cy + 1) * pas + cx + 1] = 1
    if (cx !== fx || cy !== fy) {
      const dx = bx - ax
      const dy = by - ay
      const sx = dx > 0 ? 1 : -1
      const sy = dy > 0 ? 1 : -1
      // `t` est le paramètre le long du segment (0 au départ, 1 à l'arrivée).
      // `tDelta` = ce que coûte la traversée d'une cellule entière ; `tMax` = ce
      // qu'il reste jusqu'à la prochaine frontière. `Infinity` quand l'arête est
      // parfaitement horizontale ou verticale : cet axe ne franchit jamais rien.
      const tDeltaX = dx === 0 ? Infinity : Math.abs(maille / dx)
      const tDeltaY = dy === 0 ? Infinity : Math.abs(maille / dy)
      // La frontière visée dépend du SENS : le bord droit de la cellule quand on
      // va vers la droite, le bord gauche sinon.
      const bordX = bx0 + (cx + (sx > 0 ? 1 : 0)) * maille
      const bordY = by0 + (cy + (sy > 0 ? 1 : 0)) * maille
      // `max(0, …)` : la cellule de départ est ÉCRÊTÉE aux bornes de la grille,
      // donc un point pile sur le bord peut rendre une distance négative — ce
      // serait un premier pas dans le mauvais sens.
      let tMaxX = dx === 0 ? Infinity : Math.max(0, (bordX - ax) / dx)
      let tMaxY = dy === 0 ? Infinity : Math.max(0, (bordY - ay) / dy)
      let pasRestants = nx + ny + 4
      while ((cx !== fx || cy !== fy) && pasRestants-- > 0) {
        if (tMaxX < tMaxY) {
          cx += sx
          tMaxX += tDeltaX
        } else {
          cy += sy
          tMaxY += tDeltaY
        }
        if (cx < 0 || cx >= nx || cy < 0 || cy >= ny) break
        somme[(cy + 1) * pas + cx + 1] = 1
      }
      if (cx !== fx || cy !== fy) marquerBbox()
    }
  }
  for (let gy = 1; gy <= ny; gy++) {
    for (let gx = 1; gx <= nx; gx++) {
      const k = gy * pas + gx
      somme[k] =
        somme[k]! + somme[k - 1]! + somme[k - pas]! - somme[k - pas - 1]!
    }
  }
  return {
    touche(x0, y0, x1, y1) {
      // Hors de la bbox du lasso il n'y a AUCUNE arête : répondre « non » n'est
      // pas une approximation, c'est la définition de la bbox.
      if (x1 < bx0 || x0 > bx1 || y1 < by0 || y0 > by1) return false
      const cx0 = cellule(x0, bx0, nx)
      const cx1 = cellule(x1, bx0, nx)
      const cy0 = cellule(y0, by0, ny)
      const cy1 = cellule(y1, by0, ny)
      return (
        somme[(cy1 + 1) * pas + cx1 + 1]! -
          somme[(cy1 + 1) * pas + cx0]! -
          somme[cy0 * pas + cx1 + 1]! +
          somme[cy0 * pas + cx0]! >
        0
      )
    },
  }
}

/**
 * LE COÛT DU DERNIER RELÂCHÉ DE LASSO — l'instrument qui manquait (leçon n°97).
 *
 * Un banc mesurait la CORRECTION de la découpe, jamais son COÛT : la passe
 * transverse a donc pu tourner sur 96,8 % des candidats pendant trois bancs
 * verts. La milliseconde seule est bruitée ; le RATIO `payants / candidats`,
 * lui, ne l'est pas — c'est la grandeur que `banc:cout-lasso` verrouille.
 *
 * Ce ne sont que des incréments d'entiers et deux `performance.now()`, sur un
 * chemin qui ne s'exécute qu'AU RELÂCHÉ (deux appelants, jamais le ticker ni
 * `pointermove`).
 */
const lassoCout = {
  /** Durée totale de `selectByLasso`, en ms. */
  ms: 0,
  /** Traits arrivés à la classification (après les filtres calque/verrou). */
  candidats: 0,
  /** Sortis d'emblée : hors de la bbox du lasso, LARGEUR comprise. */
  horsPortee: 0,
  /** Médiane dedans ET dehors. */
  aCheval: 0,
  /** Médiane entièrement dedans. */
  enfermes: 0,
  /** Médiane entièrement dehors, mais dans la bbox élargie du rayon. */
  dehorsProches: 0,
  /** Traits ayant payé `polyToStrokeLocal` + `bakeRadius`. */
  payants: 0,
  /** Traits ayant payé `sectionsTransverses` — la passe chère. */
  transverses: 0,
}

function selectByLasso(poly: number[]): void {
  const tCout = performance.now()
  lassoCout.ms = 0
  lassoCout.candidats = 0
  lassoCout.horsPortee = 0
  lassoCout.aCheval = 0
  lassoCout.enfermes = 0
  lassoCout.dehorsProches = 0
  lassoCout.payants = 0
  lassoCout.transverses = 0
  clearSelection()
  // Frontière mémorisée en MONDE, avant toute autre chose : `clearSelection`
  // vient de l'effacer, et c'est ce geste-ci qui la définit.
  //
  // ⚠️ NE JAMAIS écrire `selLassoWorld = poly` (ni le tableau monde d'un
  // appelant) : le mémo `lassoDrawn` compare cette référence par IDENTITÉ pour
  // décider s'il a déjà tracé la frontière. Un tableau MUTÉ en place par
  // l'appelant garderait la même identité, et la frontière resterait figée sur
  // une géométrie qui a changé — un mémo d'invariance qui fige un état faux,
  // exactement la leçon n°51. On COPIE, toujours, et chaque géométrie neuve
  // arrive avec une identité neuve.
  {
    const w = new Array<number>(poly.length)
    for (let i = 0; i < poly.length; i += 2) {
      const [wx, wy] = camera.screenToWorld(poly[i]!, poly[i + 1]!)
      w[i] = wx
      w[i + 1] = wy
    }
    selLassoWorld = w
  }
  /**
   * Traits à cheval RABATTUS sur « pris entiers », par CAUSE et jamais agrégés.
   *
   * Les deux plafonds ne bornent pas la même chose et n'ont pas le même chiffre
   * (`PREVIEW_MAX` compte les PARENTS, `TRONCONS_MAX` les TRONÇONS d'un seul
   * trait). Un compteur unique forçait le message à citer une limite au hasard :
   * la garde a mesuré un refus causé par 128 tronçons annoncé « limite de
   * découpe : 64 » sur un document qui n'avait qu'UN trait — une limite de 64
   * parents que rien n'avait atteinte. « Jamais de troncature silencieuse »
   * restait tenu, mais l'explication était FAUSSE, et c'est la classe de la
   * sonde qui ment (leçons n°46 et n°64).
   */
  let rabattusParents = 0
  let rabattusTroncons = 0
  /**
   * Traits pris ENTIERS parce que ce qui aurait été découpé n'aurait rien retiré
   * de visible — le refus du garde d'arc LONGITUDINAL (`decoupeUtile`). C'est le
   * seul des replis qui laisse l'utilisateur devant un geste sans effet, donc le
   * seul qui DOIVE parler (leçon n°64 : un refus muet est indiscernable d'un
   * bug, et c'est ce qui a coûté deux sessions au cutter).
   *
   * ⚠️ « PRIS ENTIER » N'EST EXACT QUE PARCE QUE CE CHEMIN-LÀ APPELLE
   * `tintSelected(s)`. Le refus TRANSVERSE, lui, faisait `continue` SANS teinter
   * — rien n'était pris, la barre d'actions ne s'affichait même pas — et il
   * partageait ce compteur, donc cette phrase. La garde adverse l'a mesuré :
   * `SÉLECTION 0 · #btn-sel-suppr présent mais NON VISIBLE`, pendant que le
   * toast annonçait « 1 trait pris entier ». Le chemin transverse a été retiré
   * avec le critère qui l'ouvrait ; si un jour un refus transverse revient, il
   * lui faut SON compteur et SA phrase, jamais ceux-ci (leçon n°117).
   */
  let rabattusInvisibles = 0
  // BBox du lasso, calculée UNE fois : le rejet le plus rapide possible.
  let polyX0 = Infinity
  let polyY0 = Infinity
  let polyX1 = -Infinity
  let polyY1 = -Infinity
  for (let i = 0; i < poly.length; i += 2) {
    if (poly[i]! < polyX0) polyX0 = poly[i]!
    if (poly[i]! > polyX1) polyX1 = poly[i]!
    if (poly[i + 1]! < polyY0) polyY0 = poly[i + 1]!
    if (poly[i + 1]! > polyY1) polyY1 = poly[i + 1]!
  }
  // Grille des ARÊTES, construite ICI et une seule fois : elle est la même pour
  // tous les candidats, et sa construction (O(sommets + cellules)) doit rester
  // hors de la boucle sous peine de recréer le coût qu'elle supprime.
  const bord = grilleAretes(poly, polyX0, polyY0, polyX1, polyY1)
  // Copie : en legacy, `selectionCandidates` renvoie la liste VIVANTE
  // `mounted`, que `beginPreviewSplit` MUTE (le parent d'un aperçu en sort, son
  // mesh étant remplacé par ceux de ses tronçons) — itérer la liste vivante
  // sauterait des candidats. La copie protégeait déjà le même point quand la
  // découpe était immédiate (`splitStroke` y poussait ses morceaux, piège
  // hérité de la 3F.1).
  for (const s of selectionCandidates(poly).slice()) {
    // Portée du lasso : le GROUPE de calques sélectionnés (Primary +
    // Secondary), pour que la transformation s'applique à tous — spec
    // Procreate §Organize. Le dessin et la gomme restent, eux, sur le seul
    // Primary. Et JAMAIS un calque masqué : le pointerdown garde le calque
    // actif contre le dessin à l'aveugle, mais un Secondary masqué échappait
    // à cette garde — on déplacerait de l'encre invisible, sans indicateur ni
    // sortie (règle UX de Reda). Trouvé par la garde sur ce diff même.
    // Les bandes de GOMME PIXEL font partie de la sélection (leçon n°53,
    // bug trouvé par Reda) : elles sont invisibles mais SCULPTENT l'encre —
    // déplacer l'encre sans ses gommes laissait les trous sur place et
    // l'encre arrivait rebouchée. Elles suivent, mais ne se teintent jamais
    // (invisibles par nature). Legacy : pas de depth buffer, gomme inerte —
    // on ne transporte pas un trait qui n'a aucun effet.
    if (s.deleted || !stack.inSelectionGroup(s.layerId)) continue
    if (estVerrouille(s)) continue // T15 — même règle que le viseur du clic
    if (s.erase && !useChunks) continue
    if (!stack.visibleById(s.layerId)) continue
    const n = s.points.length / 3
    // Classification dedans/dehors en px ÉCRAN, contre le polygone d'origine.
    //
    // Trois précautions de coût, parce que ce balayage tourne sur TOUS les
    // candidats (jusqu'à 20 000, filtre par bbox) au relâché du lasso :
    // - **rejet par la bbox du polygone d'abord** : hors bbox ⇒ hors polygone,
    //   c'est une implication, pas une approximation. Sans elle, un trait
    //   entièrement DEHORS — le cas majoritaire — ne sort jamais en avance et
    //   paie `points × sommets du lasso` (mesuré jusqu'à 3,5 s de gel sur un
    //   document dense : un lasso à main levée fait ~300 sommets) ;
    // - classification en ÉCRAN, donc **pas de copie du polygone par
    //   candidat** (elle coûtait ~96 Mo transitoires par geste). Le repère
    //   local n'est calculé que pour les traits À CHEVAL, qui seuls clippent ;
    // - **la passe TRANSVERSE est conditionnée à la proximité de la
    //   FRONTIÈRE**, pas à l'appartenance au lasso (cf. `anyBord` plus bas, et
    //   la mesure qui l'a rendue nécessaire). Sans ce garde, 96,8 % des
    //   candidats d'un lasso qui enferme sans chevaucher payaient
    //   `polyToStrokeLocal`, `bakeRadius` et `sectionsTransverses` pour
    //   ressortir sur le chemin neutre.
    const sc = camera.zoom / s.drawZoom
    const osx = camera.worldToScreenX(s.originX, s.originY)
    const osy = camera.worldToScreenY(s.originX, s.originY)
    // Les points sont dans le repère MONDE du trait : leur projection à l'écran
    // porte l'angle du canevas (T22). `sc * (…)` au lieu de `… * sc` ne change
    // rien au bit — la multiplication est commutative — et évite d'écrire deux
    // fois l'échelle.
    const c = camera.cosA
    const sn = camera.sinA
    /**
     * LA COUPE TRANSVERSE (T3) EST-ELLE JOUABLE SUR CE TRAIT ?
     *
     * Thickness Lock EXCLU, et c'est une question d'unités (classe n°1) : son
     * rayon est mis à l'échelle AU RENDU (`tessOptionsFor` → `radiusScale =
     * drawZoom / zoom`), donc la largeur qu'on VOIT n'est pas celle que porte la
     * géométrie locale — alors que le polygone, lui, arrive en géométrie locale
     * (`polyToStrokeLocal`). Couper la largeur d'après une largeur qui n'est pas
     * la bonne serait faux sans que rien ne le dise. Le chemin LONGITUDINAL ne
     * lit que la ligne médiane et n'a jamais eu ce problème : un trait
     * verrouillé garde donc EXACTEMENT le comportement d'avant. (La recette pour
     * l'ouvrir un jour : sections calculées sur `r · mult`, rayon des rubans
     * redivisé par `mult` avant stockage, offsets gardés tels quels — hors de ce
     * diff, qui doit rester mono-sujet.)
     */
    const transverse = !s.thicknessLocked
    /**
     * RAYON MAJORANT en px ÉCRAN, pour la détection de candidat.
     *
     * `brush.size` est la marge que `addStroke` et `pendingInsideBox` prennent
     * déjà pour borner un trait — une sur-estimation SÛRE du rayon, en px de
     * dessin locaux — et `sc` la passe en px écran. Il sert au trou (b) : une
     * médiane entièrement DEHORS dont la LARGEUR est mordue (le lasso longe le
     * bord du trait sans croiser sa ligne centrale) était ignorée.
     *
     * Il sert AUSSI de dilatation à la requête de `bord.touche` (garde de coût
     * `anyBord`) : même grandeur, même unité, même référentiel — une seule
     * écriture du rayon majorant pour les deux questions.
     *
     * NUL quand la coupe transverse est hors-jeu : les quatre comparaisons
     * ci-dessous redeviennent alors les quatre d'avant, AU BIT.
     */
    const rEcr = transverse ? s.brush.size * sc : 0
    let anyIn = false
    let anyOut = false
    /** Un point dont le DISQUE peut toucher le lasso — lu seulement quand la
     * médiane est entièrement dehors (trou (b)). */
    let anyNear = false
    /**
     * BBOX ÉCRAN des points du trait, tenue au fil du même balayage — quatre
     * comparaisons de plus par point, contre un `pointInPoly` en O(sommets) qui
     * y tourne déjà. C'est le rectangle que `bord.touche` interrogera.
     *
     * Elle n'est LUE que si la boucle est allée au bout : le `break` sur
     * `anyIn && anyOut` la laisse partielle, et ce cas-là n'en a pas besoin
     * (cf. `aPortee`).
     */
    let sx0 = Infinity
    let sy0 = Infinity
    let sx1 = -Infinity
    let sy1 = -Infinity
    lassoCout.candidats++
    for (let i = 0; i < n; i++) {
      const lx = s.points[i * 3]!
      const ly = s.points[i * 3 + 1]!
      const px = osx + sc * (lx * c - ly * sn)
      const py = osy + sc * (lx * sn + ly * c)
      if (px < sx0) sx0 = px
      if (px > sx1) sx1 = px
      if (py < sy0) sy0 = py
      if (py > sy1) sy1 = py
      // Rejet par la bbox ÉLARGIE DU RAYON d'abord : hors d'elle, ni la médiane
      // ni la largeur ne peuvent toucher le lasso — implication, pas
      // approximation. C'est le rejet rapide du cas majoritaire, et il coûte
      // toujours les mêmes quatre comparaisons.
      if (px < polyX0 - rEcr || px > polyX1 + rEcr || py < polyY0 - rEcr || py > polyY1 + rEcr) {
        anyOut = true
      } else {
        anyNear = true
        if (px < polyX0 || px > polyX1 || py < polyY0 || py > polyY1) anyOut = true
        else if (pointInPoly(px, py, poly)) anyIn = true
        else anyOut = true
      }
      if (anyIn && anyOut) break
    }
    if (!anyIn && !anyNear) {
      lassoCout.horsPortee++
      continue // entièrement dehors, LARGEUR comprise
    }
    if (anyIn) {
      if (anyOut) lassoCout.aCheval++
      else lassoCout.enfermes++
    } else lassoCout.dehorsProches++
    if (n < 2) {
      // Trait d'un seul point : aucune section transverse n'a de sens et
      // `rubansDepuisSections` n'a AUCUN filet pour ce cas (garde de T2,
      // point 4). Le garde reste donc ICI, en amont, exactement comme avant.
      if (anyIn) tintSelected(s)
      continue
    }
    // PLAFOND d'aperçus, testé AVANT de payer le moindre clip — décision de la
    // garde de T2 : il se testait APRÈS, et on payait donc le clip (×5 à ×10 en
    // transverse) pour un trait qu'on allait de toute façon prendre entier. Le
    // résultat À L'ÉCRAN est le même qu'avant ; seul le COMPTE annoncé grossit,
    // parce qu'il inclut désormais les traits que le garde d'arc aurait refusés
    // — et ceux-là étaient déjà pris entiers, sans être comptés.
    if (previewSplits.size >= PREVIEW_MAX) {
      if (anyIn) {
        if (anyOut) rabattusParents++
        tintSelected(s)
      }
      /**
       * ⚠️ PAS DE RABAT POUR LE TROU (b) SOUS PLAFOND — et c'est une MESURE qui
       * l'a décidé, contre deux tentatives de ma part.
       *
       * Un trait dont la médiane est DEHORS mais dont la largeur est mordue
       * (`!anyIn && anyNear`) tombe ici sans être teinté ni compté. J'ai cru
       * deux fois que c'était un silence à refermer, par lecture de code. Les
       * deux fois, la mesure a dit non — et la seconde compare les ENSEMBLES
       * d'ids, pas les cardinaux (semis 20 000, lasso elliptique de 300
       * sommets, plafond réellement atteint, 10 691 candidats) :
       *
       *   vérité (plafond neutralisé)      8650 ids touchés
       *   SANS rabat                       8650 — jeu IDENTIQUE, 0 perdu
       *   rabat sur `anyNear` seul         9949 — 1 299 en trop
       *   rabat filtré par `bord.touche`   8834 — 184 en trop, tous FAUX
       *
       * **Le plafond nu ne perd RIEN.** Le silence que je voulais fermer est un
       * ensemble VIDE, et chaque rabat n'ajoutait que des faux positifs.
       *
       * Pourquoi aucun filtre bon marché ne peut marcher : `bord.touche` sur une
       * bbox dilatée est une condition NÉCESSAIRE d'une morsure de largeur,
       * jamais SUFFISANTE. La réponse exacte demande `sectionsTransverses` —
       * exactement ce que ce plafond existe pour ne pas payer. Cette branche ne
       * peut pas être à la fois bon marché et juste.
       *
       * (Un second défaut avait échappé aux deux tentatives : la branche perdait
       * le garde `transverse` que porte son jumeau plus bas. Sur un trait à
       * épaisseur VERROUILLÉE, le chemin sans plafond ne sélectionne pas, le
       * chemin sous plafond teintait — deux réponses opposées à la même classe
       * de trait, précisément ce que le rabat prétendait fermer.)
       */
      continue
    }
    /**
     * LA FRONTIÈRE PASSE-T-ELLE À PORTÉE DE CE TRAIT ? — le garde de COÛT.
     *
     * ⚠️ CE QU'IL RÉPARE, dit avec sa mesure (leçon n°97 : un commentaire qui
     * affirme une propriété de COÛT doit porter le chiffre qui l'établit). Le
     * commentaire d'ici disait « les deux cas dégénérés rendent ce que rendait
     * le code d'avant » : c'est le RÉSULTAT qui l'était, jamais le CHEMIN. Comme
     * `transverse = !s.thicknessLocked` et que le verrou est éteint PAR DÉFAUT,
     * ces deux sorties se jouaient APRÈS `polyToStrokeLocal`, `bakeRadius` et
     * `sectionsTransverses` — donc tout trait ordinaire payait la passe entière,
     * y compris la copie de polygone que `selectByLasso` dit plus haut avoir
     * supprimée. Mesuré (semis 6000, dézoom ×0,10, lasso à main levée de 1201
     * sommets) : 619 candidats, 20 à cheval — **599 sur 619, soit 96,8 %,
     * payaient pour ressortir sur le chemin neutre**, 115 ms de tâche au
     * relâché contre 64 avant la tranche, dont ~55 ms de `sectionsTransverses`.
     * Le pire cas était le geste le plus banal : entourer un dessin.
     *
     * CE QUE LE GARDE TESTE, et pourquoi c'est EXACT et non une heuristique.
     * La passe transverse ne change le résultat que si `mordLaLargeur` est vrai,
     * c'est-à-dire s'il existe un point BAKÉ dont la section — un segment de
     * longueur `2·r` centré sur lui — est PARTIELLEMENT dedans. Une section
     * n'est partielle que si `segPolyCrossings` y trouve un croisement (sans
     * croisement elle est pleine ou vide, et les deux branches dégénérées de
     * `sectionsTransverses`, rayon nul et rebroussement, ne rendent jamais
     * autre chose que `[]`, `[0,0]` ou `[-1,1]`). Donc : morsure de largeur ⇒
     * la frontière passe à moins de `r` d'un point baké ⇒ elle passe à moins de
     * `rEcr` (écran) d'un point de la BBOX du trait, car `r ≤ brush.size` et
     * parce que `getStrokePoints` ne fabrique ses points que par interpolations
     * successives entre les points bruts — ils vivent donc dans leur enveloppe
     * convexe, donc dans leur bbox. Pas de morsure possible sans arête dans la
     * bbox dilatée : refuser la passe ici n'écarte AUCUNE coupe transverse.
     *
     * LE CAS DE REDA PASSE, et c'est le critère qui prime sur la milliseconde :
     * son lasso qui LONGE un trait épais pour n'en prendre que la demi-largeur
     * court à l'intérieur de la bbox de ce trait — la grille y trouve ses arêtes
     * et le trait paie la passe, comme avant. Ce qui retombe au coût d'avant,
     * ce sont les traits ENFERMÉS ET LOIN, ceux dont aucune arête ne s'approche.
     *
     * `anyIn && anyOut` court-circuite la grille dans le seul sens SÛR : la
     * médiane traverse la frontière, donc celle-ci passe forcément par la bbox.
     * C'est aussi le cas où la bbox n'est pas fiable — la boucle a pu sortir par
     * son `break` avant d'avoir vu tous les points.
     */
    const anyBord =
      transverse && ((anyIn && anyOut) || bord.touche(sx0 - rEcr, sy0 - rEcr, sx1 + rEcr, sy1 + rEcr))
    if (!anyBord) {
      // Ni coupe transverse jouable, ni frontière à portée : les deux cas
      // dégénérés rendent ce que rendait le code d'avant — entier si la médiane
      // est dedans, rien si elle est dehors — et ils le rendent SANS payer le
      // clip, ce qui est tout l'objet du garde ci-dessus.
      if (!anyIn) continue
      if (!anyOut) {
        tintSelected(s)
        continue
      }
    }
    // À CHEVAL → découpe DIFFÉRÉE (point 7). On clippe les points BAKÉS : le
    // rayon y est déjà figé (point 3), donc les morceaux gardent la largeur
    // exacte du parent et le rayon s'interpole proprement à la coupure. Mais
    // RIEN n'est appliqué ici : le clip est mémorisé et affiché en aperçu ; le
    // document ne bouge qu'au premier geste qui l'exige.
    lassoCout.payants++
    const polyLocal = polyToStrokeLocal(s, poly)
    const baked = bakeRadius(s.points, s.brush)
    if (anyBord) {
      /**
       * LA COUPE TRANSVERSE (T3) — le constat fondateur de Reda : son lasso
       * traversait un trait épais EN DIAGONALE et la coupe sortait
       * PERPENDICULAIRE, parce que tout le découpage classe les points de la
       * ligne MÉDIANE. Ici la LARGEUR entre dans le calcul.
       *
       * Une passe de sections décide, et le NEUTRE est le chemin d'avant :
       * quand la largeur n'est pas mordue (`mordLaLargeur`), ou quand ce qui
       * serait pris est invisible (`decoupeTransverseUtile`), on RETOMBE sur le
       * clip longitudinal inchangé — jamais sur un second chemin de repli qui
       * ne serait pas exercé par ailleurs (leçon n°58).
       *
       * `segTs` est le tampon partagé de `segPolyCrossings` :
       * `sectionsTransverses` le remplit et le consomme ENTIÈREMENT avant de
       * rendre, `clipBakedByPoly` fait de même ensuite — jamais à cheval sur
       * les deux.
       */
      lassoCout.transverses++
      const sections = sectionsTransverses(baked, polyLocal)
      if (mordLaLargeur(baked, sections, sc)) {
        // Les embouts que le trait porte DÉJÀ, lus et jamais supposés (leçon
        // n°94) — même lecture que `clipBakedByPoly` et que les Ciseaux.
        const rubans = rubansDepuisSections(
          baked,
          sections,
          s.brush.capStart !== false,
          s.brush.capEnd !== false,
          // …ET les plans qu'il porte déjà à ces mêmes bouts, LUS et jamais
          // redevinés : sur un morceau transverse, la devinette du premier
          // segment ment de 64° (cf. `tangenteBout`).
          s.brush.cutStartDir,
          s.brush.cutEndDir,
          polyLocal,
        )
        if (decoupeTransverseUtile(rubans, sc)) {
          // FILET DE TRONÇONS (cf. `TRONCONS_MAX`) : au-delà, le trait est pris
          // ENTIER et compté dans `rabattus`. Le même repli que l'aperçu refusé
          // et que le plafond de parents — un chemin déjà exercé (leçon n°58).
          if (rubans.length > TRONCONS_MAX) {
            rabattusTroncons++
            tintSelected(s)
            continue
          }
          // La marque voyage AVEC le tableau (cf. `runsTransverses`) : posée
          // avant l'aperçu, elle reste juste même si celui-ci est refusé — le
          // tableau est alors simplement abandonné.
          runsTransverses.add(rubans)
          if (!beginPreviewSplit(s, rubans)) tintSelected(s)
          continue
        }
      }
      // Retour au chemin longitudinal. Les deux cas dégénérés — médiane
      // entièrement dedans, médiane entièrement dehors — n'y ont rien à faire :
      // ils rendent ce que rendait le code d'avant.
      //
      // ⚠️ T4 AVAIT AJOUTÉ ICI UNE PAROLE, ET ELLE EST RETIRÉE AVEC SA CAUSE.
      // Un drapeau par trait faisait annoncer « médiane dehors après un refus du
      // garde transverse » — un geste sans effet à expliquer (leçon n°64). Ce
      // chemin n'était atteignable QUE parce que le critère d'arc refusait ; la
      // garde adverse l'a mesuré aux fentes de 11 et 12 px, et il annonçait
      // alors « 1 trait pris entier » sur une sélection VIDE (`continue` sans
      // `tintSelected`, barre d'actions non affichée). Le critère d'arc retiré,
      // `decoupeTransverseUtile` ne refuse plus sur aucune géométrie du balayage
      // (~60 lassos) et ce repli redevient inatteignable. Une phrase qu'on ne
      // sait pas déclencher est une phrase qu'on ne sait pas tester : elle part
      // avec le mécanisme, plutôt que de rester en dette (leçon n°58).
      if (!anyIn) continue
      if (!anyOut) {
        tintSelected(s)
        continue
      }
    }
    const runs = clipBakedByPoly(baked, polyLocal, s.brush)
    // UNE SEULE suite = le clip n'a rien coupé : on prend le trait entier.
    // Sans ce garde, REJOUER le même lasso re-découpe à l'infini — les bouts
    // d'un morceau déjà coupé tombent EXACTEMENT sur le bord du polygone, où
    // `pointInPoly` est un tirage à pile ou face en flottant : le morceau se
    // déclare « à cheval », le clip ne trouve aucun croisement, et on
    // remplaçait quand même le trait par une copie de lui-même (ids neufs, op
    // d'historique, écriture disque, et bouts coupés repassés en extrémités
    // → changement d'apparence). Sélectionner puis re-sélectionner est un
    // geste courant. Ce garde couvre aussi le cas « aucune suite intérieure ».
    //
    // `decoupeUtile` est le MÊME garde exprimé dans la bonne grandeur (tranche
    // 2bis) : `runs.length < 2` demandait « le clip a-t-il trouvé un
    // croisement ? », lui demande « ce qui part est-il visible ? ». Le premier
    // reste devant, parce qu'il est plus rapide et qu'il attrape le cas franc
    // sans parcourir un seul point.
    // ⚠️ LES DEUX REFUS SONT SÉPARÉS, et ce n'est pas cosmétique : le premier
    // est un NON-ÉVÉNEMENT (le clip n'a trouvé aucun croisement — c'est le
    // re-lasso idempotent, il ne doit RIEN annoncer), le second est un REFUS DE
    // VISIBILITÉ, et lui laisse l'utilisateur devant un lasso qui n'a rien fait.
    // Les compter ensemble ferait crier le cas ordinaire (leçon n°117 : deux
    // polarités, deux compteurs).
    if (runs.length < 2 || !runs.some((r) => r.inside)) {
      tintSelected(s)
      continue
    }
    if (!decoupeUtile(runs)) {
      rabattusInvisibles++
      tintSelected(s)
      continue
    }
    // FILET DE TRONÇONS sur le chemin LONGITUDINAL AUSSI — mesuré, pas supposé :
    // un peigne à 100 dents y rend 201 tronçons, `transverse: false`. Se replier
    // du transverse vers le longitudinal n'aurait donc rien borné.
    if (runs.length > TRONCONS_MAX) {
      rabattusTroncons++
      tintSelected(s)
      continue
    }
    // (Le PLAFOND d'aperçus `PREVIEW_MAX` se teste plus haut, AVANT le clip —
    // décision de la garde de T2. Le repli est le même : trait pris ENTIER,
    // chemin déjà exercé et non un second qui ne le serait jamais, leçon n°58.)
    //
    // Aperçu refusé (rien de tessellable, aucun tronçon intérieur exploitable)
    // → le trait est pris ENTIER, exactement comme quand la découpe immédiate
    // ne produisait aucun morceau.
    if (!beginPreviewSplit(s, runs)) tintSelected(s)
  }
  // Jamais de troncature SILENCIEUSE : l'utilisateur doit savoir que ces
  // traits-là sont pris entiers, et la console garde la trace chiffrée.
  /**
   * UN SEUL TOAST, construit de parts — et c'est une contrainte de l'outil, pas
   * une préférence. `toast()` écrase son contenu et remet son timer à zéro :
   * deux appels d'affilée dans le même geste, et le second efface le premier
   * avant qu'un œil l'ait vu. Les deux causes PEUVENT tirer ensemble (un lasso
   * large sur un document griffonné : 64 parents à cheval ET un trait traversé
   * plus de 128 fois), et le rabat des parents serait alors MUET — c'est-à-dire
   * exactement le défaut qu'on vient de corriger, déplacé d'un cran.
   *
   * Les deux `console.warn` restent séparés : eux ne s'écrasent pas, et la
   * console garde la trace chiffrée par cause.
   */
  const causes: string[] = []
  if (rabattusParents > 0) {
    console.warn(`[encre] découpe : ${rabattusParents} traits pris ENTIERS (plafond d'aperçus ${PREVIEW_MAX})`)
    causes.push(`${nTraits(rabattusParents)} pris entiers — trop de traits à découper d'un coup`)
  }
  if (rabattusTroncons > 0) {
    console.warn(`[encre] découpe : ${rabattusTroncons} traits pris ENTIERS (plafond de tronçons ${TRONCONS_MAX})`)
    causes.push(`${nTraits(rabattusTroncons)} pris entiers — lasso trop découpé pour ce trait`)
  }
  if (rabattusInvisibles > 0) {
    console.warn(
      `[encre] découpe : ${rabattusInvisibles} traits pris ENTIERS (la coupe n'aurait rien retiré de visible, seuil ${MORSURE_MIN_PX} px)`,
    )
    // Le mot « lamelle » est choisi : c'est ce que l'utilisateur a sous les yeux
    // — une écharde de trait plus fine que le pixel — et le message doit dire
    // POURQUOI rien n'a bougé, pas seulement que rien n'a bougé.
    causes.push(
      `${nTraits(rabattusInvisibles)} pris entier${rabattusInvisibles > 1 ? 's' : ''} — la lamelle découpée aurait été invisible`,
    )
  }
  // GROUPES (T14) : l'extension a lieu ICI, une fois le balayage terminé — un
  // trait ajouté en cours de boucle serait re-testé contre le polygone, et un
  // membre hors du lasso en sortirait aussitôt.
  const enGroupe = etendreAuxGroupes()
  // ⚠️ SA PHRASE ENTRE DANS LE MÊME TOAST, elle ne s'ajoute pas après. Un second
  // `toast()` ÉCRASE le premier — et celui-ci était plus facile à déclencher que
  // la collision des deux rabats qu'on vient de fermer (il suffit d'un groupe
  // dans la sélection et d'UN seul rabat). Le toast se construit donc en un seul
  // endroit. ⚠️ « Une seule fois » vaut pour CETTE fonction, pas pour le geste :
  // `finirGesteSelection` enchaîne sur `appliquerBooleen`, qui toaste sur TOUTES
  // ses sorties — donc au moindre ⇧-lasso, geste ordinaire, cette phrase part et
  // meurt avant d'être lue. Antérieur à ce diff, non couvert par un banc (le cas
  // 6 de `banc:t3` lit la CONSOLE, pas le toast), et à traiter quand le toast
  // deviendra une file plutôt qu'un slot.
  if (enGroupe > 0) causes.push(`Groupe — ${nTraits(enGroupe)} de plus pris`)
  if (causes.length > 0) toast(causes.join(' · '))
  // géométrie d'origine (bouton Réinitialiser) — buffers partagés, réf suffit
  selOriginal.clear()
  for (const s of selected) selOriginal.set(s.id, snapshotGeom(s))
  syncSelectionBar()
  lassoCout.ms = performance.now() - tCout
}

/**
 * CLIC = ce trait, sélectionné ENTIER (vague 6, T3 — démerge du commit
 * `edac9ea` de la branche `outil-cutter`, que Reda a testé et validé le
 * 2026-07-27, reporté ici sur la base d'aujourd'hui : la teinte de la tranche 1
 * a remplacé l'éclair de 600 ms, et la sélection passe par `tintSelected`, le
 * chemin UNIQUE du lasso — jamais par une seconde façon de sélectionner).
 *
 * C'est ce qui rend un morceau MANIPULABLE après une découpe : la coupe ne
 * sélectionne rien d'office — elle ne peut pas deviner lequel des deux côtés on
 * veut — donc c'est le clic qui désigne, et la boîte de transformation (3E)
 * apparaît sur ce seul trait : déplacer, tourner, mettre à l'échelle, supprimer.
 *
 * EMPILEMENT par `order`, jamais par `id` : les deux ne sont plus synonymes
 * depuis moteur-ordre, et les morceaux d'une découpe PARTAGENT l'`order` du
 * parent (leçon n°61) — l'`id` ne départage que les ex æquo, dans le même sens
 * (le plus récent devant). `eraseAt` porte désormais la MÊME clef, sur ses deux
 * branches : le défaut que cette phrase relevait est corrigé.
 *
 * SELECT BEHIND (`behind`) : chaque ⌘clic au MÊME point descend d'un cran et
 * boucle au bout. Une pile de traits qui se recouvrent est invisible par
 * construction, donc elle se DIT — un toast « n/N » à chaque cran, y compris
 * quand il n'y a rien dessous. Sans lui, descendre dans une pile serait un état
 * qu'on ne peut ni voir ni quitter, ce que la règle UX de Reda interdit.
 *
 * Les bandes de GOMME sont exclues : on ne clique pas ce qu'on ne voit pas.
 * Elles restent prises par le lasso (leçon n°53), qui désigne une RÉGION et non
 * un objet.
 *
 * Le hit-test fin est `strokeHitAt` — le MÊME que la gomme au trait, pas une
 * seconde vérité de visée : distance à la polyligne enregistrée (donc à la
 * ligne centrale BAKÉE pour un morceau découpé, leçon n°59) contre la
 * demi-épaisseur de brosse plus la tolérance. Cette demi-épaisseur est le rayon
 * NOMINAL et non le rayon baké point par point : l'écart ne joue que dans les
 * fuseaux d'extrémité, et il joue du côté indulgent (on attrape un peu plus que
 * l'encre visible). Le rayon exact par point coûterait un `bakeRadius` — une
 * reconstruction de profil et une allocation — PAR CANDIDAT, sur un chemin de
 * geste, pour gagner quelques pixels de visée.
 */
/**
 * LA PILE DE TRAITS SOUS UNE POINTE, du dessus vers le dessous — le VISEUR
 * partagé du clic (T3) et de l'Automatic (T6).
 *
 * Extrait de `selectAt` sans une ligne de comportement changée, pour la raison
 * même que ce dernier invoque : « le MÊME hit-test que la gomme, jamais une
 * seconde vérité de visée ». Deux viseurs auraient fini par ne plus désigner le
 * même trait au même pixel, et rien à l'écran ne l'aurait dit.
 *
 * `dansPortee` est un PARAMÈTRE parce que les deux appelants ne portent pas sur
 * le même ensemble : le clic ne prend que le groupe de sélection (Primary +
 * Secondary), l'Automatic tout ce qui est visible. Ce qu'ils partagent — trait
 * vivant, jamais une gomme, calque non masqué, hit-test fin — est ici et n'est
 * plus écrit deux fois. `horsPortee` remonte le fait qu'on a TOUCHÉ quelque
 * chose que la portée refuse : sans lui, viser un trait bien visible ne ferait
 * RIEN, sans un mot — le silence qui a coûté deux sessions au cutter (n°64).
 */
function pileSousPointe(
  wx: number,
  wy: number,
  rw: number,
  dansPortee: (s: StrokeRec) => boolean,
): { pile: StrokeRec[]; horsPortee: boolean } {
  let horsPortee = false
  const pile: StrokeRec[] = []
  index.query(wx - rw, wy - rw, wx + rw, wy + rw, 0, (id) => {
    const s = strokes[id]!
    if (s.deleted || s.erase) return
    // VERROUILLÉ (T15) : hors d'atteinte de toute désignation, la sienne comme
    // celle de son calque. Il reste VISIBLE — c'est une règle de visée.
    if (estVerrouille(s)) return
    // `alphaOf` couvre d'un seul test les quatre façons d'être invisible : œil
    // fermé, masqué par un Solo, opacité nulle, base masquée d'un calque écrêté.
    if (stack.alphaOf(s.layerId) <= 0) return
    if (!strokeHitAt(s, wx, wy, rw)) return
    if (!dansPortee(s)) {
      horsPortee = true
      return
    }
    pile.push(s)
  })
  // Le DESSUS de la pile en tête. Tri sur une poignée de candidats (ce qui
  // passe sous une tolérance de 8 px écran), au relâché d'un geste : jamais par
  // frame, jamais pendant le tracé.
  //
  // LE RANG DE CALQUE D'ABORD, l'`order` ensuite, l'`id` en dernier — la MÊME
  // clef que la branche multi-calques d'`eraseAt` et que la cuisson à plat
  // (`sortIdsByLayerThenOrder`), jamais une seconde vérité de visée. Ce tri
  // ignorait le rang : or la portée du clic (`inSelectionGroup`) couvre le
  // Primary ET les Secondary, et `order` est un compteur GLOBAL au document, pas
  // par calque. Un trait tracé EN DERNIER sur un calque du BAS portait donc le
  // plus grand `order` tout en s'affichant DESSOUS, et le clic comme les
  // ciseaux désignaient le trait visuellement CACHÉ pendant que la gomme
  // multi-calques prenait celui du dessus (mesuré : clic sur `id 2`/order 2 du
  // calque du bas là où la gomme pelait `id 1`/order 1 du calque du haut —
  // `banc:visee-calques`, qui exige que les TROIS gestes désignent le même id).
  // `orderIndex` est un accès de Map, et ce tri reste au relâché d'un geste sur
  // une poignée de candidats : rien de tout cela n'entre dans le chemin chaud.
  pile.sort(
    (a, b) =>
      stack.orderIndex(b.layerId) - stack.orderIndex(a.layerId) ||
      b.order - a.order ||
      b.id - a.id,
  )
  return { pile, horsPortee }
}

function selectAt(px: number, py: number, behind: boolean): 'pris' | 'vide' | 'hors' {
  const [wx, wy] = camera.screenToWorld(px, py)
  const rw = CLICK_TOL_PX / camera.zoom
  // Le rang VOULU se lit AVANT `clearSelection`, qui remet le mémo à null. Les
  // deux membres de la comparaison sont en MONDE (`rw` = px écran / zoom).
  const memePoint =
    pileClic !== null && Math.abs(pileClic.wx - wx) <= rw && Math.abs(pileClic.wy - wy) <= rw
  const rangVoulu = behind && memePoint ? pileClic!.rang + 1 : 0
  clearSelection()
  const { pile, horsPortee: horsGroupe } = pileSousPointe(wx, wy, rw, (s) =>
    stack.inSelectionGroup(s.layerId),
  )
  if (pile.length === 0) {
    // Le refus de PORTÉE se nomme ici, avec sa sortie : il ne dépend que de ce
    // que cette fonction a vu, et rien en aval ne peut le rattraper (leçon
    // n°64). Le cas VIDE, lui, ne dit plus rien d'ici : depuis la T5, ce que
    // « rien sous la pointe » veut dire dépend de l'appelant — désélectionner,
    // ou ouvrir un chemin de sélection à cet endroit. Le message appartient
    // donc à qui décide, pas à qui constate.
    if (horsGroupe) {
      toast('Ce trait est sur un autre calque — sélectionnez son calque pour le prendre')
      return 'hors'
    }
    return 'vide'
  }
  const rang = rangVoulu % pile.length
  const s = pile[rang]!
  pileClic = { wx, wy, rang }
  tintSelected(s)
  // GROUPES (T14) : viser un membre les prend tous. Après `tintSelected`, donc
  // le trait visé est bien celui qui amorce l'extension ; et AVANT
  // `selOriginal`, pour que « Réinitialiser » connaisse tout le groupe.
  const enGroupe = etendreAuxGroupes()
  // Géométrie d'origine, pour le bouton « Réinitialiser » de la boîte de
  // transformation — même contrat que `selectByLasso`, qui la pose aussi. Le
  // GROUPE entier y entre : la boîte cadre ce qui bougera.
  selOriginal.clear()
  for (const m of selected) selOriginal.set(m.id, snapshotGeom(m))
  syncSelectionBar()
  camera.dirty = true
  // La pile ne se dit qu'à qui la DEMANDE (⌘clic). L'annoncer à chaque clic
  // simple ferait un toast sur presque tous les clics d'un dessin dense, pour
  // un résultat que rien ne rend surprenant : le clic prend le dessus, et la
  // teinte de la tranche 1 montre lequel c'est.
  //
  // Un GROUPE, lui, se dit toujours : prendre plus que ce qu'on a visé est
  // exactement le genre de surprise qu'un état sans indicateur produit.
  if (enGroupe > 0) {
    toast(`Groupe — ${nTraits(selected.size)} pris (⇧⌘G pour dégrouper)`)
  } else if (behind) {
    toast(
      pile.length > 1
        ? `Trait ${rang + 1}/${pile.length} sous le curseur (⌘clic : celui de dessous)`
        : 'Un seul trait ici',
    )
  }
  return 'pris'
}

// ————————————————— CISEAUX : un clic = une coupure (T10) —————————————————

/**
 * LES CISEAUX (vague 6, T10) — le cas dégénéré À UN POINT de `splitStroke`.
 *
 * Illustrator sépare deux gestes que nous confondions : « trancher en travers »
 * (Knife — notre découpe au lasso, et la lame de la T20) et « scinder ICI »
 * (Scissors). Nous n'avions que le premier. Celui-ci ne demande aucune primitive
 * neuve : la découpe au lasso appelle déjà `splitStroke` avec N tronçons issus
 * d'un clip de polygone ; les ciseaux l'appellent avec DEUX, séparés au point le
 * plus proche de la pointe. Tout ce que le chantier moteur-ordre a payé s'hérite
 * sans une ligne — rayon BAKÉ par point (leçon n°59), `order` PARTAGÉ par les
 * morceaux (leçon n°61), embouts de coupure, op d'historique `split` bit-exacte.
 *
 * Le point de coupure est un point NEUF sur la polyligne bakée, pas le sommet
 * enregistré le plus proche : c'est la projection sur le segment, avec son rayon
 * INTERPOLÉ — exactement ce que fait `clipBakedByPoly` à ses croisements, et
 * pour la même raison (le rayon est le troisième canal du triplet baké, donc la
 * grandeur qui s'interpole proprement). Sans ça, la coupe sauterait jusqu'à un
 * sommet parfois lointain sur un tracé rapide, et l'utilisateur qui a visé un
 * endroit précis verrait la lame tomber ailleurs.
 *
 * LE REFUS PARLE, contrairement au garde silencieux de la découpe au lasso — et
 * cette asymétrie est délibérée. Un lasso qui rabote une lamelle invisible n'a
 * rien demandé de précis ; un clic de ciseaux SI. Les deux posent pourtant la
 * MÊME question, dans la même unité (leçon n°65, cf. `decoupeUtile`) : le
 * tessellateur pose un disque à CHAQUE sub-point, donc le disque du point de
 * coupure déborde déjà d'un rayon entier de chaque côté — un morceau plus court
 * que ce rayon est intégralement recouvert par lui, et le produire ne changerait
 * pas un pixel tout en ajoutant un trait au document. Les deux décisions
 * passent par `gardeTrace`, donc `__encre.decoupeGarde()` les voit toutes.
 */
function couperAuxCiseaux(px: number, py: number): void {
  const [wx, wy] = camera.screenToWorld(px, py)
  const rw = CLICK_TOL_PX / camera.zoom
  // MÊME viseur que le clic de la T3 et que l'Automatic de la T6 : deux vérités
  // de visée finiraient par ne plus désigner le même trait au même pixel, et
  // rien à l'écran ne le dirait. Portée = le groupe de sélection (Primary +
  // Secondary), celle du clic — couper est une opération sur un OBJET.
  const { pile, horsPortee } = pileSousPointe(wx, wy, rw, (s) =>
    stack.inSelectionGroup(s.layerId),
  )
  if (pile.length === 0) {
    // Rien n'est muté sur un raté, et surtout pas la sélection : un coup de
    // ciseaux à côté ne doit pas défaire ce que l'utilisateur avait pris
    // (c'est là que les ciseaux divergent du clic de la T3, qui DÉSIGNE et dont
    // le vide veut donc dire « plus rien »).
    toast(
      horsPortee
        ? 'Ce trait est sur un autre calque — sélectionnez son calque pour le couper'
        : 'Rien à couper ici — visez un trait',
    )
    return
  }
  const s = pile[0]!
  const baked = bakeRadius(s.points, s.brush)
  const n = baked.length / 3
  if (n < 2) {
    toast('Ce trait est trop court pour être coupé')
    return
  }
  // Pointe dans le repère LOCAL du trait — mêmes deux lignes que `strokeHitAt`,
  // donc le même référentiel que `baked` (px de dessin relatifs au premier point
  // du parent) : arc, rayon et distance sont comparables sans conversion.
  const lx = (wx - s.originX) * s.drawZoom
  const ly = (wy - s.originY) * s.drawZoom
  // Projection sur la polyligne bakée : segment le plus proche, et où dessus.
  let bestSeg = 0
  let bestT = 0
  let bestD2 = Infinity
  for (let i = 1; i < n; i++) {
    const ax = baked[(i - 1) * 3]!
    const ay = baked[(i - 1) * 3 + 1]!
    const vx = baked[i * 3]! - ax
    const vy = baked[i * 3 + 1]! - ay
    const len2 = vx * vx + vy * vy
    let t = len2 > 0 ? ((lx - ax) * vx + (ly - ay) * vy) / len2 : 0
    if (t < 0) t = 0
    else if (t > 1) t = 1
    const dx = lx - (ax + vx * t)
    const dy = ly - (ay + vy * t)
    const d2 = dx * dx + dy * dy
    if (d2 < bestD2) {
      bestD2 = d2
      bestSeg = i
      bestT = t
    }
  }
  const ax = baked[(bestSeg - 1) * 3]!
  const ay = baked[(bestSeg - 1) * 3 + 1]!
  const ar = baked[(bestSeg - 1) * 3 + 2]!
  const bx = baked[bestSeg * 3]!
  const by = baked[bestSeg * 3 + 1]!
  const br = baked[bestSeg * 3 + 2]!
  const cx = ax + (bx - ax) * bestT
  const cy = ay + (by - ay) * bestT
  const cr = ar + (br - ar) * bestT
  /**
   * La coupure tombe-t-elle SUR un sommet existant ? Le cas est courant — la
   * projection est écrêtée à `[0, 1]`, donc viser au-delà d'un bout de segment
   * rend exactement 0 ou 1 — et il ne se traite pas comme les autres : insérer
   * un point de coupure confondu avec son voisin donnerait un SEGMENT DE
   * LONGUEUR NULLE au tessellateur (une normale de direction indéfinie sur un
   * quad d'aire nulle). On coupe alors AU sommet, sans en ajouter un.
   *
   * `EPS_SOMMET` en px de dessin : sous le dixième de micron du dessin, donc
   * jamais atteignable par une visée humaine, et très au-dessus du bruit f32
   * d'une interpolation sur des coordonnées de l'ordre du millier.
   */
  const EPS_SOMMET = 1e-4
  const surA = Math.hypot(cx - ax, cy - ay) < EPS_SOMMET
  const surB = Math.hypot(cx - bx, cy - by) < EPS_SOMMET
  /** Index du sommet de coupure quand elle est confondue avec l'un d'eux, −1
   * sinon (coupure STRICTEMENT à l'intérieur du segment). */
  const sommet = surA ? bestSeg - 1 : surB ? bestSeg : -1
  // Longueurs d'arc de part et d'autre, sur la polyligne bakée elle-même.
  let arcAvant = 0
  for (let i = 1; i < bestSeg; i++) {
    arcAvant += Math.hypot(baked[i * 3]! - baked[(i - 1) * 3]!, baked[i * 3 + 1]! - baked[(i - 1) * 3 + 1]!)
  }
  arcAvant += Math.hypot(cx - ax, cy - ay)
  let arcApres = Math.hypot(bx - cx, by - cy)
  for (let i = bestSeg + 1; i < n; i++) {
    arcApres += Math.hypot(baked[i * 3]! - baked[(i - 1) * 3]!, baked[i * 3 + 1]! - baked[(i - 1) * 3 + 1]!)
  }
  // Le garde d'arc de la 2bis, dans la même grandeur et avec le même seuil (le
  // rayon AU POINT DE COUPURE, comparaison stricte pour que « arc nul, rayon
  // nul » retombe du côté du refus). Les deux côtés sont interrogés : chacun
  // est un morceau à naître, et un morceau invisible ne vaut pas un trait de
  // plus dans le document.
  gardeTrace(arcAvant, cr)
  gardeTrace(arcApres, cr)
  if (!(arcAvant > cr) || !(arcApres > cr)) {
    toast('Trop près du bout pour couper')
    return
  }
  // La sélection d'avant n'a plus de sens : ses aperçus de découpe en attente
  // référencent des parents dont l'un est peut-être celui qu'on coupe, et sa
  // boîte encadre un état qui va changer. Elle tombe ici, AVANT toute mutation —
  // `cancelPendingSplits` remet les parents au champ sans fondu.
  clearSelection()
  // Un bout COUPÉ n'est pas une extrémité de tracé, et un bout qui l'ÉTAIT le
  // reste : recouper un morceau ne doit pas ressusciter le fuseau d'un bout que
  // la coupe précédente avait tranché.
  //
  // Les Ciseaux ont été le SEUL découpeur à le faire pendant des semaines, et le
  // commentaire qui vivait ici le disait : il relevait le même défaut chez
  // `clipBakedByPoly` et le laissait « hors de ce diff ». Il y est resté jusqu'à
  // ce que Reda le voie à l'écran le 2026-08-02 (« ARRONDI »). Les quatre
  // découpeurs lisent désormais la même vérité — un défaut CONNU et non corrigé
  // ne se signale pas dans un commentaire, il se date et se planifie.
  // Le plan de chaque bout EXTRÊME suit son cap — même règle que chez les trois
  // autres découpeurs, et pour la même raison : un bout que personne n'a recoupé
  // garde le plan qui l'avait tranché. Le bout NEUF du milieu n'en a pas : la
  // devinette du tessellateur y est exacte (le morceau part dans l'axe).
  const pieces: SplitPiece[] = [
    {
      points: coupeAvant(baked, bestSeg, sommet, cx, cy, cr),
      capStart: s.brush.capStart !== false,
      capEnd: false,
      dirStart: s.brush.cutStartDir,
    },
    {
      points: coupeApres(baked, bestSeg, sommet, cx, cy, cr),
      capStart: false,
      capEnd: s.brush.capEnd !== false,
      dirEnd: s.brush.cutEndDir,
    },
  ]
  const ids = splitStroke(s, pieces)
  // AUCUN morceau : `splitStroke` n'a alors PAS retiré le parent (sa dernière
  // ligne est conditionnée à `ids.length > 0`), le document est intact, il n'y a
  // rien à historiser. Ce chemin ne devrait pas s'ouvrir — le garde d'arc exclut
  // les deux cas dégénérés, et une coupure hors sommet donne toujours deux
  // morceaux d'au moins deux points — mais il le DIT au lieu de ne rien faire.
  if (ids.length === 0) {
    toast('Coupure impossible ici')
    return
  }
  // UN SEUL morceau : plus improbable encore, et surtout PAS symétrique du cas
  // précédent — le parent a déjà été retiré. L'op se pousse donc quand même,
  // sinon la coupure serait inannulable ; ce n'est qu'ensuite qu'on nomme
  // l'anomalie. Un état non annulable est le seul dégât irréparable ici.
  history.push({ type: 'split', groups: [{ origId: s.id, pieceIds: ids }] })
  persist.schedulePending()
  camera.dirty = true
  // LE SUCCÈS SE VOIT (leçon n°64) : une coupe réussie est invisible par
  // construction — les deux morceaux se touchent exactement là où le trait
  // passait — et un succès indiscernable d'un échec EST un bug. Les deux
  // morceaux entrent donc dans la sélection : la teinte de la T1 montre CE QUI
  // a été produit, la boîte de transform apparaît dessus, et le signal est
  // PERSISTANT au lieu d'être un éclair de 600 ms qu'on peut manquer.
  for (const id of ids) tintSelected(strokes[id]!)
  selOriginal.clear()
  for (const sel of selected) selOriginal.set(sel.id, snapshotGeom(sel))
  syncSelectionBar()
  toast(ids.length === 1 ? 'Coupure incomplète — un seul morceau' : `Trait coupé en ${ids.length} morceaux`)
}

/**
 * Le morceau AVANT le point de coupure : les sommets bakés `0..seg-1`, puis le
 * point de coupure lui-même — ou, si la coupure tombe SUR un sommet (`sommet`
 * ≥ 0), les sommets `0..sommet` et rien d'autre. Triplets (x, y, rayon) dans le
 * repère du parent : `splitStroke` les rebase sur leur propre premier point.
 */
function coupeAvant(
  baked: Float32Array,
  seg: number,
  sommet: number,
  cx: number,
  cy: number,
  cr: number,
): Float32Array {
  if (sommet >= 0) return baked.slice(0, (sommet + 1) * 3)
  const out = new Float32Array(seg * 3 + 3)
  out.set(baked.subarray(0, seg * 3))
  out[seg * 3] = cx
  out[seg * 3 + 1] = cy
  out[seg * 3 + 2] = cr
  return out
}

/** Le morceau APRÈS : le point de coupure, puis les sommets bakés `seg..n-1`.
 * Le point de coupure est PARTAGÉ par les deux morceaux — sans quoi il resterait
 * un trou de la largeur du trait (même règle que `clipBakedByPoly`). */
function coupeApres(
  baked: Float32Array,
  seg: number,
  sommet: number,
  cx: number,
  cy: number,
  cr: number,
): Float32Array {
  if (sommet >= 0) return baked.slice(sommet * 3)
  const reste = baked.length - seg * 3
  const out = new Float32Array(reste + 3)
  out[0] = cx
  out[1] = cy
  out[2] = cr
  out.set(baked.subarray(seg * 3), 3)
  return out
}

// ————————————— CUTTER : une ligne = autant de coupures (T20) —————————————

/** Plafond de candidats EXAMINÉS par les chemins de MESSAGE de la lame (autres
 * calques, translucides épargnés). Ils ne servent jamais à couper — seulement à
 * nommer ce qui n'a pas été coupé — donc ils se bornent : un geste qui explique
 * pourquoi il n'a rien fait ne peut pas geler en le faisant. Au relâché
 * seulement, et jamais deux fois le même candidat. */
const LAME_EXAM_MAX = 300

/**
 * Bilan du DERNIER coup de lame, pour le banc et pour le gate (`__encre.lame()`).
 * Écrit une fois par relâché, jamais par frame ni par `pointermove` : c'est le
 * même régime que `gardeAnneau`. Les comptes sont ceux du geste seul.
 */
let lameBilan = {
  sommets: 0,
  /**
   * Traits arrivés à la CLASSIFICATION — ceux dont la bbox écran croise celle
   * de la lame. C'est le dénominateur du ratio de discrimination.
   */
  candidats: 0,
  /**
   * Traits ayant payé `polyToStrokeLocal` + `bakeRadius` + `cutBakedByLine` —
   * la passe chère. `payants / candidats` valait 97 à 99 % avant le garde de
   * proximité (`bord.touche`), sur les quatre gestes du constat.
   *
   * LA MILLISECONDE EST BRUITÉE, CE RATIO NON : c'est lui que
   * `banc:cout-lame` verrouille, comme `banc:cout-lasso` pour sa jumelle.
   */
  payants: 0,
  /** Durée du SCAN (la boucle de décision seule), en ms — la grandeur du
   * constat, hors mutation et hors messages du chemin d'échec. */
  scanMs: 0,
  /** Traits effectivement tranchés (= groupes d'historique). */
  traits: 0,
  /** Morceaux produits, toutes coupures confondues. */
  morceaux: 0,
  /** Candidats du calque actif ÉPARGNÉS parce que translucides (mur n°4). */
  translucides: 0,
  /** Candidats du calque actif épargnés parce que verrouillés (T15). */
  verrouilles: 0,
  /** Coupes REFUSÉES par le garde d'arc de la 2bis (lamelle invisible). */
  lamelles: 0,
  /** Candidats retenus sur d'AUTRES calques (bbox seule, hors portée). */
  autresCalques: 0,
}

/**
 * LE CUTTER — la lame tranche tout ce que sa ligne croise, au RELÂCHÉ, en une
 * fois. C'est le Knife d'Illustrator, là où les Ciseaux d'à côté sont son
 * Scissors : une LIGNE contre un POINT. La primitive est la même
 * (`splitStroke`), les embouts de coupure, l'`order` partagé et l'op `split`
 * bit-exacte s'héritent sans une ligne.
 *
 * Pas de découpe DIFFÉRÉE ici, et ce n'est pas une exception au point 7 de
 * moteur-ordre : l'utilisateur a DEMANDÉ la coupe, il ne l'a pas seulement
 * désignée. C'est le geste, pas la sélection, qui mute.
 *
 * PORTÉE : le calque ACTIF seul, comme le dessin et la gomme — on ne tranche
 * que ce sur quoi on travaille (décision Reda, 2026-07-27). Le lasso, lui, porte
 * sur le groupe Primary+Secondary parce qu'il sert à TRANSFORMER, pas à modifier
 * de la matière. Ce qui rend cette portée tenable, c'est que l'échec la NOMME :
 * une lame qui traverse de l'encre bien visible sans la couper doit dire
 * pourquoi, sinon c'est le silence de la leçon n°64.
 *
 * CE QUE CES MESSAGES COÛTENT, dit exactement (leçon n°60 — le commentaire ne
 * doit pas embellir) : le test de croisement des AUTRES calques ne se paie QUE
 * sur le chemin d'échec, où il vaut zéro sur le chemin nominal ; celui des
 * TRANSLUCIDES épargnés se paie aussi quand la coupe a RÉUSSI par ailleurs,
 * parce que le mot doit sortir dans les deux cas — sinon un geste qui traverse
 * un surligneur et un trait opaque ne couperait que le second et la lame
 * paraîtrait capricieuse. Les deux sont bornés à `LAME_EXAM_MAX` candidats, ne
 * s'exécutent qu'au RELÂCHÉ, et sortent au premier croisement trouvé : le cas
 * courant est UN `bakeRadius`, le pire cas 300.
 *
 * Un seul pas d'undo pour tout le geste (op `split`, celle du lasso).
 */
function performCut(line: number[]): void {
  if (line.length < 4) return
  const activeId = stack.activeId
  // Le BILAN du coup de lame, écrit une fois au relâché (`__encre.lame()`). Une
  // coupe réussie est invisible et une coupe ratée aussi : sans lecture
  // chiffrée, « la lame n'a pas marché » resterait indécidable entre la portée,
  // le garde d'arc, le translucide et un vrai bug — c'est la leçon n°64
  // appliquée avant le doute (n°81), et c'est ce que le banc interroge au lieu
  // de lire un toast. Réinitialisé ICI : chaque geste répond pour lui seul.
  lameBilan = {
    sommets: line.length / 2,
    candidats: 0,
    payants: 0,
    scanMs: 0,
    traits: 0,
    morceaux: 0,
    translucides: 0,
    verrouilles: 0,
    lamelles: 0,
    autresCalques: 0,
  }
  // Calque actif invisible autrement qu'à l'œil : `pointerdown` garde déjà le
  // cas de la case décochée (et sort du Solo tout seul), mais pas l'opacité à 0
  // ni l'écrêtage sur une base masquée — `alphaOf` couvre les quatre portes.
  // Trancher de l'encre que personne ne voit, c'est muter le document en
  // silence : règle UX de Reda, jamais d'état sans indicateur.
  if (stack.alphaOf(activeId) <= 0) {
    toast('Calque actif invisible (opacité 0 ou masque de découpe) — rien à trancher')
    return
  }
  let lx0 = Infinity
  let ly0 = Infinity
  let lx1 = -Infinity
  let ly1 = -Infinity
  for (let i = 0; i < line.length; i += 2) {
    if (line[i]! < lx0) lx0 = line[i]!
    if (line[i]! > lx1) lx1 = line[i]!
    if (line[i + 1]! < ly0) ly0 = line[i + 1]!
    if (line[i + 1]! > ly1) ly1 = line[i + 1]!
  }
  // Grille des ARÊTES de la lame, construite ICI et une seule fois : elle est la
  // même pour tous les candidats, et sa construction (O(sommets + cellules))
  // doit rester hors de la boucle sous peine de recréer le coût qu'elle
  // supprime. `ferme: false` — la lame est une polyligne, cf. `grilleAretes`.
  const bord = grilleAretes(line, lx0, ly0, lx1, ly1, false)
  const groups: { origId: number; pieceIds: number[] }[] = []
  /** Ce que la passe 1 a DÉCIDÉ de trancher — la mutation n'a lieu qu'ensuite
   * (cf. le commentaire des deux passes, plus bas). Borné par le nombre de
   * traits réellement croisés, pas par celui des candidats. */
  const aTrancher: { s: StrokeRec; pieces: SplitPiece[] }[] = []
  /** Candidats retenus PAR RÉFÉRENCE (aucun calcul) pour pouvoir expliquer, et
   * seulement pour ça : leur test de croisement se paie plus bas, borné. */
  const autresCalques: StrokeRec[] = []
  const translucides: StrokeRec[] = []
  let verrouilles = 0
  let lamelles = 0
  const tScan = performance.now()
  for (const s of selectionCandidates(line).slice()) {
    if (s.deleted) continue
    if (s.erase && !useChunks) continue // legacy : gomme inerte, rien à trancher
    const n = s.points.length / 3
    if (n < 2) continue
    // Rejet par bbox ÉCRAN d'abord : hors de la bbox de la ligne ⇒ aucun
    // croisement possible. C'est une implication, pas une heuristique — même
    // précaution de coût que le lasso, ce balayage voit tous les candidats.
    const sc = camera.zoom / s.drawZoom
    const osx = camera.worldToScreenX(s.originX, s.originY)
    const osy = camera.worldToScreenY(s.originX, s.originY)
    const c = camera.cosA
    const sn = camera.sinA
    let bx0 = Infinity
    let by0 = Infinity
    let bx1 = -Infinity
    let by1 = -Infinity
    for (let i = 0; i < n; i++) {
      const lx = s.points[i * 3]!
      const ly = s.points[i * 3 + 1]!
      const px = osx + sc * (lx * c - ly * sn)
      const py = osy + sc * (lx * sn + ly * c)
      if (px < bx0) bx0 = px
      if (px > bx1) bx1 = px
      if (py < by0) by0 = py
      if (py > by1) by1 = py
    }
    if (bx1 < lx0 || bx0 > lx1 || by1 < ly0 || by0 > ly1) continue
    lameBilan.candidats++
    // PORTÉE : le calque ACTIF seul. Un trait d'ailleurs n'est pas tranché, mais
    // il est RETENU — s'il s'avère traversé et que la lame n'a rien coupé, c'est
    // lui la réponse à donner. Les bandes de gomme en sont exclues : on ne peut
    // pas s'excuser de ne pas avoir coupé ce que personne ne voit.
    if (s.layerId !== activeId) {
      if (!s.erase && stack.alphaOf(s.layerId) > 0) autresCalques.push(s)
      continue
    }
    // VERROUILLÉ (T15) : hors d'atteinte de toute désignation, la lame comprise.
    // Compté, parce qu'un verrou dont l'effet est le silence est un verrou dont
    // on ne sait pas s'il a agi.
    if (estVerrouille(s)) {
      verrouilles++
      continue
    }
    /**
     * ENCRE TRANSLUCIDE : la lame la REFUSE, et elle le DIT (mur n°4).
     *
     * Le tranchage net ouvre une couture claire sur du translucide — 1 264 px
     * contre 155, trois variantes mesurées, aucune ne referme (leçon n°68).
     * `netCut` restreint donc déjà le gain à son domaine prouvé, mais un
     * surligneur coupé SANS tranchage garderait ses bouts arrondis : la lame
     * rendrait une coupe molle là où elle promet une coupe nette. Plutôt que de
     * livrer deux qualités sous le même geste, on épargne le trait et on nomme
     * l'arbitrage qui manque. Les bandes de gomme sont opaques par nature
     * (`brushParams` rend `alpha: 1`) et ne passent donc jamais par ici.
     */
    if (!s.erase && s.alpha < 1) {
      translucides.push(s)
      continue
    }
    /**
     * LA LAME PASSE-T-ELLE PAR LA BBOX DE CE TRAIT ? — le garde de COÛT, jumeau
     * de l'`anyBord` de `selectByLasso` (`grilleAretes`), et mieux fondé ici.
     *
     * CE QU'IL RÉPARE, avec le chiffre qui l'établit (leçon n°97). La bbox de la
     * LAME ne dit que « quelque part dans ce rectangle » : sur une lame de
     * 1 000 px en travers d'un semis dense, elle retient 5 487 candidats dont
     * **5 474 payaient** `polyToStrokeLocal`, `bakeRadius` et `cutBakedByLine`
     * pour ressortir sur `pieces.length < 2` — 99,8 %, 55,9 ms de scan, 65 ms de
     * tâche au relâché ; 97 à 99 % sur les quatre gestes mesurés, sans genou,
     * ~10 µs par candidat, le seuil de 33 ms franchi vers 3 000. La bbox d'une
     * DIAGONALE est presque toute la vue, alors que la lame n'en occupe qu'un
     * fil.
     *
     * ET APRÈS — l'autre moitié du chiffre, celle que la leçon n°97 réclame et
     * que son propre correctif de lasso avait omise. A/B `banc:cout-lame`
     * (semis 6 000, dézoom ×0,075, lame diagonale de 1 000 px, 1 663
     * candidats) : **100 % → 4,3 % de payants, 33,1 → 12,7 ms de scan**. Le
     * reliquat n'est PAS la passe chère, c'est la boucle de bbox écran qui
     * projette tous les points de tous les candidats avant que ce garde ait son
     * mot à dire — hors sujet de ce diff. Sur une RATURE (gribouillis
     * d'annulation) le gain est moindre et c'est normal : un gribouillis
     * REMPLIT sa bbox, 100 % → 45,3 %.
     *
     * POURQUOI C'EST EXACT ICI, et non une heuristique. `cutBakedByLine` ne rend
     * deux morceaux que si `segLineCrossings` trouve un croisement entre un
     * segment BAKÉ et la lame — donc la lame doit passer par la bbox des points
     * bakés. Ceux-ci vivent dans l'enveloppe convexe des points bruts
     * (`buildProfile` n'interpole qu'entre eux), donc dans `bx0..by1`. Aucune
     * dilatation n'est due, contrairement au lasso : la lame ne mord pas la
     * LARGEUR, elle ne coupe que la ligne CENTRALE. C'est exactement la
     * prémisse dont le rejet par bbox ci-dessus dépend déjà — le garde la
     * resserre, il n'en introduit aucune.
     *
     * Ce qui retombe au coût d'avant, ce sont les traits dont la bbox recouvre
     * celle de la lame SANS que la lame y passe : le cas majoritaire dès que le
     * geste est oblique. Un trait réellement traversé lève forcément le drapeau,
     * puisque le point de croisement est dans sa bbox comme dans une cellule
     * marquée par l'arête qui le porte.
     */
    if (!bord.touche(bx0, by0, bx1, by1)) continue
    lameBilan.payants++
    const lineLocal = polyToStrokeLocal(s, line)
    const pieces = cutBakedByLine(bakeRadius(s.points, s.brush), lineLocal, s.brush)
    // Moins de 2 morceaux = la ligne n'a rien tranché (elle frôle, ou elle croise
    // hors de la matière). Remplacer le trait par une copie de lui-même coûterait
    // des ids neufs, un pas d'undo et une écriture disque pour RIEN.
    if (pieces.length < 2) continue
    // Le garde d'arc de la 2bis, même primitive et même anneau de trace
    // (`__encre.decoupeGarde()` voit donc les décisions de la lame comme celles
    // du lasso et des Ciseaux).
    if (!morceauxUtiles(pieces)) {
      lamelles++
      continue
    }
    aTrancher.push({ s, pieces })
  }
  lameBilan.scanMs = performance.now() - tScan
  /**
   * DEUX PASSES, et la frontière entre elles est ce qui rend le raté INOFFENSIF.
   *
   * La passe 1 ci-dessus DÉCIDE sans rien muter ; celle-ci applique. Sans cette
   * séparation, `clearSelection` devrait tomber avant qu'on sache s'il y a
   * quelque chose à couper — et une lame qui rate viderait la sélection, ce que
   * la branche du `pointerdown` refuse justement de faire (doctrine des Ciseaux,
   * T10 : la sélection d'un outil de coupe est le RÉSULTAT de sa dernière
   * coupe). C'est aussi l'ordre de `couperAuxCiseaux` : décider, puis vider,
   * puis muter.
   *
   * Et `clearSelection` DOIT précéder la mutation : ses aperçus de découpe en
   * attente (`pendingSplits`) référencent des parents dont l'un est peut-être
   * celui qu'on tranche, et sa boîte encadre un état qui va changer.
   * `cancelPendingSplits` remet ces parents au champ, sans fondu.
   */
  if (aTrancher.length > 0) clearSelection()
  for (const { s, pieces } of aTrancher) {
    const pieceIds = splitStroke(s, pieces)
    if (pieceIds.length === 0) continue
    groups.push({ origId: s.id, pieceIds })
  }
  lameBilan.traits = groups.length
  lameBilan.morceaux = groups.reduce((t, g) => t + g.pieceIds.length, 0)
  lameBilan.translucides = translucides.length
  lameBilan.verrouilles = verrouilles
  lameBilan.lamelles = lamelles
  lameBilan.autresCalques = autresCalques.length
  if (groups.length === 0) {
    /**
     * LE GESTE RÉPOND TOUJOURS, y compris quand il ne fait rien : une coupe
     * réussie comme une coupe manquée sont toutes deux invisibles, et c'est ce
     * silence-là qui a coûté deux sessions (leçon n°64).
     *
     * C'est ici, et seulement ici, qu'on paie le test de croisement — et il est
     * DOUBLEMENT borné, parce que ce chemin n'est pas gratuit : chaque candidat
     * coûte un `bakeRadius` et un `polyToStrokeLocal` (deux allocations) puis un
     * balayage segments × sommets de la lame. Sur une planche dense, la bbox
     * d'une lame diagonale retient des milliers de candidats — 57 ms pour 5 000,
     * 214 ms pour 20 000 (mesuré sur la branche d'origine). Or c'est le geste
     * RATÉ, celui de quelqu'un qui cherche déjà pourquoi rien ne se passe : il ne
     * peut pas geler en plus. On s'arrête donc à DEUX traits trouvés (le pluriel
     * est acquis, compter au-delà ne change pas un mot) et à `LAME_EXAM_MAX`
     * candidats examinés — plafond tombé, on sert le message GÉNÉRIQUE, qui reste
     * vrai et n'affirme rien sur les autres calques. Jamais de troncature
     * silencieuse : la console garde la trace chiffrée.
     */
    let horsCalque = 0
    let examines = 0
    for (const s of autresCalques) {
      if (horsCalque >= 2 || examines >= LAME_EXAM_MAX) break
      examines++
      if (bakedCroiseLame(s, line)) horsCalque++
    }
    const tronque = autresCalques.length > examines
    if (tronque) {
      console.warn(
        `[encre] cutter : ${autresCalques.length - examines} candidats d'autres calques NON examinés (plafond ${LAME_EXAM_MAX}, ${horsCalque} croisement(s) trouvé(s))`,
      )
    }
    // ORDRE DES CAUSES : de la plus SPÉCIFIQUE à la plus générale, parce qu'un
    // message qui nomme la vraie raison vaut mieux qu'un message vrai. Le
    // translucide passe devant : lui, on l'a bel et bien vu sur le calque actif.
    if (translucides.length > 0 && lameCroiseUn(translucides, line)) {
      toast('Les traits translucides ne se tranchent pas net — arbitrage en attente')
    } else if (lamelles > 0) {
      toast('Trop près du bout pour trancher — la lame ne détacherait rien de visible')
    } else if (horsCalque > 0) {
      toast(
        `Rien de tranché — ${horsCalque >= 2 ? 'des traits traversés sont' : tronque ? 'au moins un trait traversé est' : 'un trait traversé est'} sur un autre calque : la lame ne coupe que le calque actif`,
      )
    } else if (verrouilles > 0) {
      toast(
        `Rien de tranché — ${nTraits(verrouilles)} verrouillé${verrouilles > 1 ? 's' : ''} sur le trajet de la lame`,
      )
    } else {
      toast('Rien de tranché — la lame doit traverser un trait du calque ACTIF de part en part')
    }
    return
  }
  history.push({ type: 'split', groups })
  persist.schedulePending()
  camera.dirty = true
  /**
   * LE SUCCÈS SE VOIT, ET IL RESTE VISIBLE (décision Reda du 2026-07-28 :
   * l'éclair de 600 ms est MORT — il passait trop vite pour être lu, et sa
   * signalétique était une troisième langue visuelle avec ses propres sorties à
   * câbler). Le signal, c'est la SÉLECTION : les morceaux sont teintés par la
   * T1, la boîte de transform apparaît dessus, la barre de sélection les sert.
   * On voit CE QUI a été coupé, et c'est manipulable — comme le couteau
   * d'Illustrator, qui laisse sélectionnés les tracés issus de la coupe.
   *
   * Aucun état nouveau, donc aucune SORTIE nouvelle à câbler (leçon n°49) :
   * Échap, ⌘Z, changement d'outil, clic ailleurs et le coup de lame suivant
   * défont tout par les portes déjà en place. C'est le principal mérite de
   * réutiliser la sélection plutôt que d'inventer un signal.
   *
   * Le chemin est LITTÉRALEMENT celui des Ciseaux (`couperAuxCiseaux`) : mêmes
   * quatre lignes, dans le même ordre. Les bandes de gomme entrent dans la
   * sélection sans jamais se teinter (`tintSelected` court-circuite) — leçon
   * n°53 : elles sculptent l'encre, les déplacer sans elles décollerait le trou.
   */
  const ids = groups.flatMap((g) => g.pieceIds)
  for (const id of ids) tintSelected(strokes[id]!)
  selOriginal.clear()
  for (const sel of selected) selOriginal.set(sel.id, snapshotGeom(sel))
  syncSelectionBar()
  // Trancher UNIQUEMENT des bandes de gomme mute le document (ids neufs, un pas
  // d'undo) sans changer un pixel : sans ce mot, le geste redeviendrait
  // exactement le silence que cette tranche existe pour tuer.
  const visibles = ids.filter((id) => !strokes[id]!.erase)
  if (visibles.length === 0) {
    toast('Seules des bandes de gomme ont été tranchées — rien de visible n’a changé')
  } else {
    toast(
      `${nTraits(groups.length)} tranché${groups.length > 1 ? 's' : ''} — ${ids.length} morceaux`,
    )
  }
  // Le translucide épargné se dit MÊME quand la coupe a réussi par ailleurs :
  // sinon un geste qui traverse un surligneur et un trait opaque ne couperait
  // que le second, et l'utilisateur croirait la lame capricieuse.
  if (translucides.length > 0 && lameCroiseUn(translucides, line)) {
    toast('Les traits translucides ne se tranchent pas net — arbitrage en attente')
  }
}

/**
 * La lame croise-t-elle la ligne centrale de ce tracé ? Autrement dit :
 * `cutBakedByLine` en produirait-il au moins deux morceaux ?
 *
 * Écrit en APPELANT le même `segLineCrossings` que la découpe réelle, et non en
 * recopiant son prédicat : deux implémentations d'une même règle finissent
 * toujours par diverger (leçon n°60), et celle-ci sert à AFFIRMER à
 * l'utilisateur qu'un trait a été traversé. Un croisement suffit — il produit
 * toujours deux morceaux, le point de coupure terminant l'un et démarrant
 * l'autre — donc on sort au premier trouvé.
 *
 * Ne sert QU'aux messages : jamais sur le chemin nominal, où la découpe
 * elle-même est la réponse.
 */
function bakedCroiseLame(s: StrokeRec, line: number[]): boolean {
  const baked = bakeRadius(s.points, s.brush)
  const lineLocal = polyToStrokeLocal(s, line)
  const n = baked.length / 3
  for (let i = 1; i < n; i++) {
    if (
      segLineCrossings(
        baked[(i - 1) * 3]!,
        baked[(i - 1) * 3 + 1]!,
        baked[i * 3]!,
        baked[i * 3 + 1]!,
        lineLocal,
      ) > 0
    ) {
      return true
    }
  }
  return false
}

/** Au moins un de ces traits est-il RÉELLEMENT traversé par la lame ? Borné au
 * même plafond que le chemin d'échec, et arrêté au premier trouvé : la question
 * posée est « faut-il le dire ? », pas « combien ». Une bbox qui se recouvre ne
 * suffit pas — un message qui parle d'un surligneur que la lame a seulement
 * frôlé serait un message faux. */
function lameCroiseUn(cands: StrokeRec[], line: number[]): boolean {
  const fin = Math.min(cands.length, LAME_EXAM_MAX)
  for (let i = 0; i < fin; i++) if (bakedCroiseLame(cands[i]!, line)) return true
  return false
}

// ——————————————— JOIN : recoller deux morceaux (T11, ⌘J) ———————————————

/**
 * Tolérance d'ADJACENCE de deux bouts coupés, en px de DESSIN (le référentiel
 * des points rangés). Ce n'est pas un réglage de confort : c'est le bruit que le
 * stockage lui-même introduit.
 *
 * `splitStroke` REBASE chaque morceau sur son propre premier point — il range
 * `p − p₀` en f32 et met `p₀` dans l'origine monde. Recoller demande l'opération
 * inverse, et `(p − p₀) + p₀` n'est pas l'identité en flottant : sur des
 * coordonnées de l'ordre du millier, la mantisse f32 (24 bits) laisse ~1e-4 px
 * de dessin. Un dixième de px couvre ce bruit avec deux ordres de grandeur de
 * marge, tout en restant très en deçà de tout rayon de brosse — deux bouts
 * distants d'un dixième de pixel sont le même point, à toute échelle de travail.
 */
const JOIN_TOL_PX = 0.1

/** Le bout `i` d'un trait, en coordonnées MONDE. Le monde est le seul repère que
 * deux traits d'origines différentes partagent — et le test d'adjacence doit se
 * poser dans un repère commun, sinon il compare deux nombres qui ne parlent pas
 * de la même chose (leçon n°50). */
function boutMonde(s: StrokeRec, i: number): [number, number] {
  return [s.originX + s.points[i * 3]! / s.drawZoom, s.originY + s.points[i * 3 + 1]! / s.drawZoom]
}

/**
 * LA SÉLECTION EST-ELLE DEUX MORCEAUX RECOLLABLES ? (vague 6, T11)
 *
 * Rend la paire ORDONNÉE `a → b` (le bout coupé de `a` touche le bout coupé de
 * `b`), ou `null`. Fonction PURE : elle ne mute rien, ce qui est ce qui lui
 * permet d'être à la fois le test du raccourci et l'INDICATEUR du bouton — un
 * bouton visible seulement quand ça marche vaut mieux qu'un bouton qui refuse.
 *
 * Le cas livré est le cas FACILE, et c'est délibéré : deux morceaux d'une même
 * coupure. Recoller deux traits ÉTRANGERS n'est pas une variante plus large,
 * c'est un autre problème — leurs rayons bakés ne se raccordent pas (un saut de
 * largeur à la jonction), leurs brosses peuvent différer sur tous les canaux, et
 * il faudrait inventer une géométrie de raccord que personne n'a dessinée. Le
 * refus est ANNONCÉ et nommé (cf. `joindreSelection`).
 *
 * Ce qui prouve la « même coupure », c'est l'`order` PARTAGÉ : depuis la leçon
 * n°61 les morceaux d'une découpe gardent EXACTEMENT l'ordre du parent, et deux
 * traits dessinés séparément ne peuvent pas l'avoir (le compteur de document
 * l'incrémente à chaque trait). C'est le test le plus discriminant, et il ne
 * coûte rien. Les autres champs sont vérifiés quand même : un `order` peut
 * redevenir commun après une recompaction (T12), qui ne fusionne pourtant que
 * des ordres DÉJÀ égaux — la garde tient donc, mais elle ne doit pas être seule.
 */
function paireAJoindre(): { a: StrokeRec; b: StrokeRec } | null {
  // Une découpe EN ATTENTE veut dire que la sélection n'est pas faite de traits :
  // elle est faite d'une intention. Recoller demanderait de la matérialiser
  // d'abord, c'est-à-dire de MUTER pour ensuite peut-être refuser.
  if (pendingSplits.size > 0 || selected.size !== 2) return null
  const [p, q] = [...selected] as [StrokeRec, StrokeRec]
  if (p.deleted || q.deleted) return null
  // Des MORCEAUX, pas des traits : seul un tracé baké porte sa largeur point par
  // point, donc seul lui peut être concaténé sans re-simuler quoi que ce soit
  // (leçon n°59 — figer la grandeur FINALE).
  if (p.brush.bakedRadius !== true || q.brush.bakedRadius !== true) return null
  if (
    p.order !== q.order ||
    p.layerId !== q.layerId ||
    p.drawZoom !== q.drawZoom ||
    p.color !== q.color ||
    p.alpha !== q.alpha ||
    p.erase !== q.erase ||
    p.alphaLocked !== q.alphaLocked ||
    p.thicknessLocked !== q.thicknessLocked
  ) {
    return null
  }
  // La signature EXCLUT déjà `capStart`/`capEnd`/`bakedRadius` (cf.
  // `BROSSE_HORS_SIGNATURE`) : c'est exactement ce qu'il faut ici, puisque deux
  // morceaux d'une même coupure ne diffèrent que par leurs embouts.
  if (brosseSignature(p) !== brosseSignature(q)) return null
  const tol = JOIN_TOL_PX / p.drawZoom
  const colle = (a: StrokeRec, b: StrokeRec): boolean => {
    // Le bout de FIN de `a` et le bout de DÉBUT de `b` doivent tous deux être
    // des COUPURES : deux vraies extrémités qui se touchent, ce sont deux traits
    // qui se croisent, pas une coupure à refermer.
    if (a.brush.capEnd !== false || b.brush.capStart !== false) return false
    const [ax, ay] = boutMonde(a, a.points.length / 3 - 1)
    const [bx, by] = boutMonde(b, 0)
    return Math.abs(ax - bx) <= tol && Math.abs(ay - by) <= tol
  }
  if (colle(p, q)) return { a: p, b: q }
  if (colle(q, p)) return { a: q, b: p }
  return null
}

/**
 * RECOLLER (⌘J) — l'opération que la découpe n'avait pas.
 *
 * Un outil qui coupe sans outil qui recolle est une asymétrie que l'utilisateur
 * paie : jusqu'ici, défaire une découpe voulait dire ⌘Z, c'est-à-dire remonter
 * TOUT ce qu'on a fait depuis. Le recollage est une opération à part entière —
 * elle s'applique à des morceaux qu'on a pu déplacer, transformer, recolorer
 * entre-temps, et elle a son propre pas d'undo.
 *
 * Ce que la concaténation préserve, et comment :
 *  - **la LARGEUR** : les points sont bakés, donc le rayon voyage AVEC eux. Rien
 *    n'est re-simulé, rien ne dépend du reste du tracé (leçon n°59) ;
 *  - **l'ORDRE** : les deux morceaux le partagent déjà (leçon n°61) ; le trait
 *    recollé le reprend TEL QUEL, donc il retrouve exactement la place du parent
 *    dans la pile — une gomme plus récente continue de le mordre ;
 *  - **les EMBOUTS** : le début du recollé est celui de `a`, sa fin celle de `b`.
 *    Recoller les deux moitiés d'un trait entier rend donc un trait à deux
 *    VRAIES extrémités, avec ses fuseaux ; recoller deux morceaux d'un tracé
 *    coupé en trois rend un morceau à deux bouts coupés.
 *
 * Ce qui n'est PAS bit-exact, et il faut le dire : le point de jonction, et lui
 * seul. `splitStroke` a rangé chaque morceau relativement à SON premier point,
 * en f32 ; les remettre dans un repère commun repasse par une addition dont
 * l'arrondi ne s'annule pas (cf. `JOIN_TOL_PX`). L'écart est de l'ordre de 1e-4
 * px de dessin — sans effet au pixel, mais un banc qui compare des `Float32Array`
 * doit le savoir. L'UNDO, lui, est bit-exact : rien n'est détruit, l'op re-swappe
 * (`deleted` bascule), jamais d'opération inverse rejouée — doctrine de la 3E.
 */
function joindreSelection(): void {
  if (pendingSplits.size > 0) {
    toast('Deux morceaux entiers seulement — cette sélection a une découpe en attente')
    return
  }
  if (selected.size !== 2) {
    toast('Sélectionnez exactement deux morceaux à recoller')
    return
  }
  const paire = paireAJoindre()
  if (!paire) {
    toast('Géométries incompatibles — seuls deux morceaux d’une même coupure se recollent')
    return
  }
  const { a, b } = paire
  const na = a.points.length / 3
  const nb = b.points.length / 3
  // Repère du recollé = celui de `a` : ses points passent tels quels, seuls ceux
  // de `b` sont retranslatés (une seule des deux moitiés paie l'arrondi).
  const dx = (b.originX - a.originX) * a.drawZoom
  const dy = (b.originY - a.originY) * a.drawZoom
  // Le point de jonction est PARTAGÉ par les deux morceaux (`clipBakedByPoly` et
  // les ciseaux le posent des deux côtés) : le premier point de `b` est le
  // dernier de `a`. On le compte UNE fois — le garder ferait un segment de
  // longueur nulle, donc une direction indéfinie pour le tessellateur.
  const pts = new Float32Array((na + nb - 1) * 3)
  pts.set(a.points)
  for (let i = 1; i < nb; i++) {
    const k = (na + i - 1) * 3
    pts[k] = b.points[i * 3]! + dx
    pts[k + 1] = b.points[i * 3 + 1]! + dy
    pts[k + 2] = b.points[i * 3 + 2]!
  }
  const brush: BrushOptions = {
    ...a.brush,
    capStart: a.brush.capStart !== false,
    capEnd: b.brush.capEnd !== false,
    // LES PLANS DE COUPE SUIVENT LEURS EMBOUTS, exactement comme la ligne du
    // dessus : le début du recollé est celui de `a`, sa FIN celle de `b`. Le
    // `...` a recopié le plan de fin de `a` — le laisser ferait trancher le bout
    // de `b` selon un azimut qui n'a jamais été le sien. Écrits tous les deux,
    // et pas seulement celui qui change : une paire de champs qui se lit d'un
    // seul côté est ce qui a produit la leçon n°94.
    cutStartDir: a.brush.cutStartDir,
    cutEndDir: b.brush.cutEndDir,
  }
  // Le morceau recollé naît AVANT que les deux sources ne partent : même règle
  // que `splitStroke`, et elle tient pour la même raison — tout se joue dans la
  // même tâche JS, sans rAF intercalé, donc ni double encre ni trou d'une frame.
  const rec = addStroke(
    pts,
    a.originX,
    a.originY,
    a.drawZoom,
    brush,
    a.color,
    a.thicknessLocked,
    a.alpha,
    a.layerId,
    a.nd ?? 0, // fusion de deux morceaux : le nœud de la source
    a.erase,
    a.alphaLocked,
    a.order,
  )
  // Groupe conservé (T14) : les deux moitiés en faisaient partie, le recollé
  // aussi. `a` et `b` ont forcément le même — ce sont deux morceaux d'un même
  // parent, et `splitStroke` a transmis le sien aux deux.
  rec.groupId = a.groupId
  mountStroke(rec)
  if (rec.mesh) mounted.push(rec)
  tiles.invalidate(rec.wx0, rec.wy0, rec.wx1, rec.wy1)
  persist.markDirtyQuiet(rec.id)
  const srcIds = [a.id, b.id]
  for (const id of srcIds) removeStroke(id)
  history.push({ type: 'join', srcIds, newId: rec.id })
  persist.schedulePending()
  camera.dirty = true
  // Le recollé prend la place de ses deux moitiés dans la sélection : le geste a
  // un résultat, et ce résultat est manipulable tout de suite. (`removeStroke`
  // vient de vider `selected` de ses deux sources et d'éteindre leur teinte.)
  tintSelected(rec)
  selOriginal.clear()
  selOriginal.set(rec.id, snapshotGeom(rec))
  syncSelectionBar()
  toast('Morceaux recollés')
}

// ————————————————— AUTOMATIC : le seuil de couleur (T6) —————————————————

/**
 * PORTÉE de l'Automatic et de la sélection par attribut : exactement la
 * définition du compteur d'encre (`noteInk`) — un trait VIVANT sur un calque
 * qu'on VOIT. `alphaOf` couvre d'un seul test les quatre façons d'être
 * invisible (œil, Solo, opacité nulle, base masquée d'un écrêtage), comme dans
 * le viseur du clic.
 *
 * Ce n'est PAS la portée du lasso, qui est le groupe de sélection (Primary +
 * Secondary) : « même couleur » est une question posée au DOCUMENT, pas à un
 * calque — c'est le sens de « Select > Same » d'Illustrator, et c'est écrit
 * comme divergence dans docs/tests-vague6.md. Conséquence à connaître : une
 * sélection par couleur peut porter sur des calques qu'un lasso n'aurait pas
 * pris.
 */
function dansPorteeVisible(s: StrokeRec): boolean {
  return !s.deleted && stack.alphaOf(s.layerId) > 0 && !estVerrouille(s)
}

/**
 * POSÉ de l'Automatic : le trait sous la pointe devient la RÉFÉRENCE, et le
 * document est rangé par distance de couleur autour de lui.
 *
 * Le viseur est `pileSousPointe`, celui du clic de la T3 : poser en Automatic
 * et cliquer en Lasso désignent forcément le même trait au même pixel. Sa
 * portée est ici `() => true`, et ce n'est pas un raccourci — le viseur écarte
 * DÉJÀ, avant d'appeler ce prédicat, tout ce que la portée de l'Automatic
 * écarte (mort, gomme, calque invisible). Un prédicat qui répéterait ces trois
 * tests aurait une branche de refus JAMAIS atteinte, donc jamais exercée
 * (leçon n°58).
 *
 * Le rangement est un COMPTAGE PAR SEAUX, pas un tri : voir `autoSeaux`.
 */
function autoPoser(px: number, py: number): void {
  const [wx, wy] = camera.screenToWorld(px, py)
  const rw = CLICK_TOL_PX / camera.zoom
  // La pile se lit AVANT `clearSelection` — même ordre que `selectAt` : la
  // désélection efface l'état d'Automatic (`finAutoGeste`), donc tout ce que ce
  // geste pose doit l'être APRÈS elle.
  const { pile } = pileSousPointe(wx, wy, rw, () => true)
  clearSelection()
  // Ancre de la bulle figée au posé : la caméra est GELÉE pendant un geste
  // (`camera.update` n'est appelé que hors `lassoActive`), donc ce point écran
  // reste juste tout le geste — la bulle ne se réécrit qu'au changement de
  // valeur, jamais par `pointermove`.
  autoAncreX = px
  autoAncreY = py - 44
  if (pile.length === 0) {
    // Un posé qui ne désigne rien ne peut pas régler un seuil : il le DIT
    // (leçon n°64), au lieu de laisser un glissement sans effet passer pour une
    // panne. La sélection est vidée, comme au clic dans le vide de la T3.
    toast('Rien ici — pose la pointe sur un trait pour en faire la référence')
    return
  }
  const ref = pile[0]!
  autoRef = ref
  autoSeuilBase = autoSeuil
  const refRgb = rgbDe(ref.color)
  const seaux: StrokeRec[][] = new Array(AUTO_SEUIL_MAX + 1)
  for (let k = 0; k <= AUTO_SEUIL_MAX; k++) seaux[k] = []
  for (const s of strokes) {
    // Les bandes de GOMME sortent : leur `color` est le résidu de la couleur
    // courante au moment du tracé, elles ne montrent aucune encre de cette
    // teinte. Les prendre par la couleur serait arbitraire (cf. « Même calque »,
    // qui les prend, lui, parce qu'il désigne un CONTENU — leçon n°53).
    if (s.erase || !dansPorteeVisible(s)) continue
    const d = distanceRgb(refRgb, rgbDe(s.color))
    // `ceil` et non `round` : `ceil(d) <= seuil ⟺ d <= seuil` pour un seuil
    // ENTIER, donc le seau n'approxime rien — il range.
    const k = d <= 0 ? 0 : d >= AUTO_SEUIL_MAX ? AUTO_SEUIL_MAX : Math.ceil(d)
    seaux[k]!.push(s)
  }
  autoSeaux = seaux
  autoPris = 0
  autoAppliquer()
  autoLecture()
}

/** Le seuil suit le glissement HORIZONTAL, relatif à sa valeur au posé (la
 * pointe ne fait pas sauter le réglage à sa position d'écran). Les deux membres
 * de la soustraction sont des `clientX`, et `AUTO_PX_PAR_PCT` est en px écran
 * par point de % — même unité, même référentiel. */
function autoRegler(px: number): void {
  if (autoRef === null) return
  const v = Math.round(autoSeuilBase + (px - lassoDownX) / AUTO_PX_PAR_PCT)
  const n = v < 0 ? 0 : v > AUTO_SEUIL_MAX ? AUTO_SEUIL_MAX : v
  if (n === autoSeuil) return
  autoSeuil = n
  autoAppliquer()
  autoLecture()
}

/**
 * Amène la sélection au seuil courant, en ne payant QUE la différence : les
 * seaux `0..autoSeuil` sont pris, les autres non, et `autoPris` mémorise
 * jusqu'où on en est. Monter d'un point de % ne teinte que le seau franchi ;
 * redescendre ne dé-teinte que lui. Aucun balayage du document par
 * `pointermove` — c'est ce que le rangement par seaux achète.
 */
function autoAppliquer(): void {
  const cible = Math.min(autoSeuil + 1, autoSeaux.length)
  while (autoPris < cible) {
    for (const s of autoSeaux[autoPris]!) tintSelected(s)
    autoPris++
  }
  while (autoPris > cible) {
    autoPris--
    for (const s of autoSeaux[autoPris]!) untintSelected(s)
  }
  syncSelectionBar()
  camera.dirty = true
}

/** « 1 trait », « 4 traits ». Un compte affiché à l'utilisateur passe par ici :
 * le banc a rendu « Seuil 0 % — 1 traits », et un chiffre présenté de travers
 * fait douter du chiffre lui-même. */
function nTraits(n: number): string {
  return `${n} trait${n > 1 ? 's' : ''}`
}

/** La lecture EN DIRECT du réglage. Une écriture DOM par point de %, jamais une
 * par `pointermove` (`autoRegler` sort si la valeur n'a pas changé). */
function autoLecture(): void {
  showLecture(`Seuil ${autoSeuil} % — ${nTraits(selected.size)}`, autoAncreX, autoAncreY)
}

/**
 * RELÂCHÉ : la sélection RESTE, et le résultat se dit avec ses hypothèses —
 * quelle grandeur le seuil mesure, et sur quoi il a porté (leçon n°78 : un
 * chiffre affiché sans ses hypothèses est invérifiable).
 */
function autoRelacher(): void {
  const avaitRef = autoRef !== null
  const n = selected.size
  finAutoGeste()
  if (!avaitRef) return
  // Géométrie d'origine pour le bouton « Réinitialiser » — même contrat que
  // `selectByLasso` et `selectAt`. Au relâché seulement : la poser à chaque
  // cran de seuil aurait alloué un instantané par trait et par point de %.
  selOriginal.clear()
  for (const s of selected) selOriginal.set(s.id, snapshotGeom(s))
  syncSelectionBar()
  toast(
    `Automatic — seuil ${autoSeuil} % de distance de couleur, ${nTraits(n)} (calques visibles)`,
  )
}

/**
 * Fin de l'état de geste de l'Automatic. Appelée par le relâché ET par
 * `clearSelection` (donc par Échap, le changement d'outil, ⌘Z, une opération de
 * calque, un clic dans le vide) : une seule porte à tenir plutôt qu'une liste à
 * maintenir, comme le chemin ouvert de la T5.
 *
 * Ce qu'elle libère est de la MÉMOIRE, pas de la correction : les seaux ne sont
 * lus que par `autoAppliquer`, lui-même appelé sous `lassoActive` — le drapeau
 * de geste qui porte déjà ses sorties exhaustives (pointerup, pointercancel,
 * Échap, `abortGestures`, filet `window.pointerup`). Mais ils RÉFÉRENCENT tout
 * le document : 100 000 traits gardés vivants après le geste, ce serait une
 * fuite silencieuse. `autoSeuil` NE retombe PAS : c'est un réglage, pas un état
 * de geste — on règle une fois puis on désigne plusieurs références.
 */
function finAutoGeste(): void {
  if (autoRef === null && autoSeaux.length === 0) return
  autoRef = null
  autoSeaux = []
  autoPris = 0
  hideLecture()
}

// ————————— BOOLÉENS DE SÉLECTION : composer des CLIPS, pas des ensembles (T7)

/**
 * L'appartenance d'un trait à la sélection, sous la SEULE forme qui compose.
 *
 * Un trait est pris ENTIER, pas du tout, ou PAR TRONÇONS. Les deux premiers cas
 * sont des ensembles ; le troisième ne l'est pas, et c'est là que la tranche se
 * joue. Retirer une région d'un trait DÉJÀ à cheval n'est pas une soustraction
 * d'ensembles : composer `{trait} \ {trait}` rendrait « rien », alors que la
 * bonne réponse est « ce qui reste du tronçon ». Il faut composer les CLIPS.
 *
 * La forme qui compose, c'est l'INTERVALLE de longueur d'arc le long de la
 * polyligne BAKÉE du trait — un paramétrage que les deux gestes partagent, quel
 * que soit le polygone qui les a produits. Union, intersection et différence y
 * sont des opérations d'une ligne, exactes, et sans aucune bibliothèque : le
 * plan interdit explicitement de payer un portage Clipper2 pour ça, qui ne se
 * justifierait que pour des RÉGIONS — or nous ne sélectionnons pas des régions,
 * nous sélectionnons des morceaux de POLYLIGNE.
 */
interface EtatSel {
  /** Pris en entier. Exclusif de `runs`. */
  plein: boolean
  /** Pris par tronçons — la découpe EN ATTENTE, telle que `pendingSplits` la
   * mémorise. `null` = pas de découpe (donc plein, ou rien). */
  runs: ClipRun[] | null
}
const SEL_VIDE: EtatSel = { plein: false, runs: null }

/** Tolérance d'arc, en px de DESSIN (l'unité de la polyligne bakée : `points`
 * est en px de dessin, et le rayon baké y est rangé au même titre). Sert à deux
 * choses et à rien d'autre : décider qu'un intervalle touche une extrémité, et
 * décider qu'un résultat couvre tout le trait. Elle est RELATIVE à la longueur
 * du tracé — un seuil absolu serait faux d'un facteur 1 000 entre une virgule
 * et un trait qui traverse l'écran (leçon n°50). */
function epsArc(total: number): number {
  return total * 1e-7 + 1e-9
}

/** Longueur d'arc totale d'une polyligne bakée (triplets x, y, rayon). */
function arcTotal(baked: Float32Array): number {
  let t = 0
  for (let i = 3; i < baked.length; i += 3) {
    t += Math.hypot(baked[i]! - baked[i - 3]!, baked[i + 1]! - baked[i - 2]!)
  }
  return t
}

/**
 * `ClipRun[]` → intervalles INTÉRIEURS, en longueur d'arc.
 *
 * Les tronçons partitionnent la polyligne dans l'ordre du tracé et PARTAGENT
 * leurs points de coupure, donc la somme de leurs arcs est la longueur du
 * tracé — à ceci près qu'elle est recalculée sur des segments SUBDIVISÉS
 * (|AC| + |CB| au lieu de |AB|), ce qui dérive de quelques ulps. On remet donc
 * l'échelle sur le total CANONIQUE, celui de la polyligne bakée : sans ça, un
 * trait entièrement pris ne se déclarerait pas « plein » à 1e-10 près, et le
 * résultat repasserait par une découpe qui ne coupe rien.
 */
function runsVersIntervalles(runs: ClipRun[], total: number): number[] {
  const iv: number[] = []
  let pos = 0
  for (const r of runs) {
    const p = r.points
    let arc = 0
    for (let i = 3; i < p.length; i += 3) {
      arc += Math.hypot(p[i]! - p[i - 3]!, p[i + 1]! - p[i - 2]!)
    }
    // Les tronçons ALTERNENT dedans/dehors par construction (`clipBakedByPoly`
    // bascule `runIn` à chaque frontière) : deux intervalles voisins ne peuvent
    // pas se toucher ici, et il n'y a donc rien à fusionner. La fusion, elle,
    // vit dans `ivOp` — où elle est réellement exercée.
    if (r.inside) iv.push(pos, pos + arc)
    pos += arc
  }
  if (pos > 0 && iv.length > 0) {
    const k = total / pos
    for (let i = 0; i < iv.length; i++) iv[i] = iv[i]! * k
  }
  return iv
}

/** Un point est-il dans la liste d'intervalles (triée, disjointe) ? */
function dansIv(iv: number[], t: number): boolean {
  for (let i = 0; i < iv.length; i += 2) if (t >= iv[i]! && t <= iv[i + 1]!) return true
  return false
}

/**
 * Opération booléenne sur deux listes d'intervalles, par BALAYAGE des bornes.
 *
 * Une seule implémentation pour les trois opérations : le prédicat `f` dit ce
 * qu'on garde. Trois algorithmes séparés auraient été trois occasions de se
 * tromper de `<=`, et rien à l'écran ne l'aurait dit — un « retirer » qui laisse
 * un cheveu de tronçon est invisible (leçon n°64).
 *
 * Le coût est quadratique en nombre de bornes, et c'est assumé : une découpe en
 * attente compte quelques tronçons (le garde d'arc de la 2bis tue les lamelles),
 * donc une poignée de bornes. On ne paie ça qu'au relâché d'un geste, et
 * seulement pour les traits À CHEVAL des deux côtés.
 */
function ivOp(a: number[], b: number[], f: (ia: boolean, ib: boolean) => boolean): number[] {
  const bornes = new Set<number>([...a, ...b])
  const xs = [...bornes].sort((p, q) => p - q)
  const out: number[] = []
  for (let i = 0; i + 1 < xs.length; i++) {
    const x0 = xs[i]!
    const x1 = xs[i + 1]!
    if (!f(dansIv(a, (x0 + x1) / 2), dansIv(b, (x0 + x1) / 2))) continue
    // Fusion des intervalles élémentaires contigus : le balayage les produit
    // par morceaux, le reste du code attend une liste DISJOINTE et minimale.
    if (out.length > 0 && out[out.length - 1] === x0) out[out.length - 1] = x1
    else out.push(x0, x1)
  }
  return out
}

/**
 * Intervalles → `ClipRun[]`, en recoupant la polyligne bakée aux frontières.
 *
 * Rigoureusement les mêmes conventions que `clipBakedByPoly`, et c'est la
 * condition pour que la suite marche :
 *
 * - point de coupure PARTAGÉ entre deux tronçons, sinon un trou de la largeur
 *   du trait ;
 * - `capStart`/`capEnd` HÉRITÉS DU TRAIT aux deux extrémités du tracé.
 *   « Extrémité d'origine » ne veut pas dire « extrémité ronde » : un trait
 *   déjà découpé arrive ici avec un bout plat, et le lui rendre rond était le
 *   bug d'« ARRONDI » ;
 * - **aucun tronçon de moins de deux points**. Ce dernier point n'est pas
 *   cosmétique : `splitStroke` saute les morceaux trop courts SANS rendre
 *   d'id, si bien que `materializeSelection`, qui apparie `pieceIds[i]` et
 *   `runs[i]` par INDICE, se décalerait d'un cran et teinterait les mauvais
 *   morceaux.
 */
function intervallesVersRuns(
  baked: Float32Array,
  iv: number[],
  total: number,
  /** Cf. `clipBakedByPoly` : les embouts que le trait porte déjà. Sans lui, les
   * BOOLÉENS de sélection (Ajouter / Retirer / Intersecter / Inverser) rendaient
   * ronds les bouts plats d'un morceau déjà découpé — même bug que la lame, par
   * un autre geste, et à SENS UNIQUE puisque la brosse du morceau est persistée. */
  brush: BrushOptions,
): ClipRun[] {
  const n = baked.length / 3
  const runs: ClipRun[] = []
  if (n < 2 || iv.length === 0) return runs
  const eps = epsArc(total)
  const coupes: number[] = []
  for (const t of iv) if (t > eps && t < total - eps) coupes.push(t)
  coupes.sort((p, q) => p - q)
  let cur: number[] = [baked[0]!, baked[1]!, baked[2]!]
  let debut = 0
  let pos = 0
  let ci = 0
  const pousser = (fin: number, capEnd: boolean, dernier = false): void => {
    if (cur.length < 6) return
    // Le PLAN suit le CAP, aux deux bouts extrêmes et seulement là (même règle
    // que les trois autres découpeurs) : `debut <= eps` dit « ce bout-là est
    // celui du parent ».
    //
    // ⚠️ Le bout de FIN se lit sur `dernier`, PAS sur `capEnd`. Lire `capEnd`
    // aurait paru marcher et se serait trompé sur exactement le cas qui compte :
    // quand le parent est LUI-MÊME un morceau déjà tranché, son `capEnd` vaut
    // faux, donc le dernier tronçon reçoit `capEnd: false` — et on aurait jeté
    // son plan en croyant le garder. Le cap dit « ce bout est-il rond ? »,
    // `dernier` dit « ce bout est-il celui du parent ? » ; ce sont deux
    // questions, et seule la seconde décide ici.
    const auDepart = debut <= eps
    runs.push({
      points: Float32Array.from(cur),
      inside: dansIv(iv, (debut + fin) / 2),
      capStart: auDepart ? brush.capStart !== false : false,
      capEnd,
      dirStart: auDepart ? brush.cutStartDir : undefined,
      dirEnd: dernier ? brush.cutEndDir : undefined,
    })
  }
  for (let i = 1; i < n; i++) {
    const ax = baked[(i - 1) * 3]!
    const ay = baked[(i - 1) * 3 + 1]!
    const ar = baked[(i - 1) * 3 + 2]!
    const bx = baked[i * 3]!
    const by = baked[i * 3 + 1]!
    const br = baked[i * 3 + 2]!
    const len = Math.hypot(bx - ax, by - ay)
    while (ci < coupes.length && coupes[ci]! <= pos + len) {
      const c = coupes[ci]!
      const t = len > 0 ? (c - pos) / len : 0
      const cx = ax + (bx - ax) * t
      const cy = ay + (by - ay) * t
      const cr = ar + (br - ar) * t
      cur.push(cx, cy, cr)
      pousser(c, false)
      cur = [cx, cy, cr]
      debut = c
      ci++
    }
    cur.push(bx, by, br)
    pos += len
  }
  pousser(pos, brush.capEnd !== false, true)
  return runs
}

/**
 * LA COMPOSITION, pour UN trait. C'est le cœur de la tranche.
 *
 * Chemin RAPIDE quand les deux états sont des ensembles (entier / rien) : trois
 * booléens, aucun `bakeRadius`, aucune allocation. Il couvre la quasi-totalité
 * d'un geste — un lasso sur 5 000 traits en a quelques dizaines à cheval au
 * plus (`PREVIEW_MAX` en plafonne 64), et c'est ce qui garde le coût de la
 * composition proportionnel aux traits À CHEVAL et non au document.
 *
 * Chemin LENT dès qu'un côté est partiel : on passe par les intervalles. Un
 * trait « plein » y devient `[0, total]`, ce qui rend le cas dur — retirer une
 * région d'un trait pris entier — exactement aussi simple que les autres.
 */
function composerEtats(s: StrokeRec, a: EtatSel, b: EtatSel, op: 'add' | 'remove' | 'inter'): EtatSel {
  if (a.runs === null && b.runs === null) {
    const plein =
      op === 'add' ? a.plein || b.plein : op === 'inter' ? a.plein && b.plein : a.plein && !b.plein
    return plein ? { plein: true, runs: null } : SEL_VIDE
  }
  const baked = bakeRadius(s.points, s.brush)
  const total = arcTotal(baked)
  if (!(total > 0)) return a.plein || b.plein ? { plein: true, runs: null } : SEL_VIDE
  const ivDe = (e: EtatSel): number[] =>
    e.plein ? [0, total] : e.runs === null ? [] : runsVersIntervalles(e.runs, total)
  const f =
    op === 'add'
      ? (ia: boolean, ib: boolean): boolean => ia || ib
      : op === 'inter'
        ? (ia: boolean, ib: boolean): boolean => ia && ib
        : (ia: boolean, ib: boolean): boolean => ia && !ib
  const r = ivOp(ivDe(a), ivDe(b), f)
  if (r.length === 0) return SEL_VIDE
  const eps = epsArc(total)
  // Couverture COMPLÈTE : le trait redevient un trait entier, jamais une
  // découpe qui ne coupe rien (elle créerait des morceaux, un pas d'undo et une
  // écriture disque pour un résultat identique au parent).
  if (r.length === 2 && r[0]! <= eps && r[1]! >= total - eps) return { plein: true, runs: null }
  const runs = intervallesVersRuns(baked, r, total, s.brush)
  return runs.some((x) => x.inside) ? { plein: false, runs } : SEL_VIDE
}

/**
 * Auto-test de la COMPOSITION DE CLIPS (T7), sur le trait `id` du document —
 * donc sur de la vraie géométrie bakée, jamais sur un cas fabriqué.
 *
 * Ce qu'il établit, et la raison pour laquelle il existe : la composition
 * d'ENSEMBLES et la composition de CLIPS donnent des réponses DIFFÉRENTES, et
 * l'écart est chiffré ici. `naif` rejoue la version naïve (un trait à cheval y
 * compte comme un trait ENTIER, puisque c'est tout ce qu'un ensemble sait dire)
 * — sur « retirer », elle rend « rien du tout » là où la bonne réponse est « le
 * complémentaire du tronçon ». C'est la contre-preuve du temps 1 de la leçon
 * n°75 : sans elle, « ça marche » ne qualifie que du silence.
 *
 * Les deux clips d'essai sont deux MOITIÉS qui se chevauchent (0-60 % et
 * 40-100 % de la longueur d'arc), donc chaque opération a une réponse non
 * triviale et connue d'avance :
 *   union = tout le trait, intersection = 40-60 %, différence = 0-40 %.
 */
function composeSelfTest(id = 0): {
  trait: number | null
  arc: number
  attendu: Record<string, string>
  clips: Record<string, number[]>
  resultat: Record<string, { plein: boolean; intervalles: number[]; troncons: number | null }>
  naif: Record<string, string>
} | null {
  const s = strokes[id]
  if (!s || s.deleted) return null
  const baked = bakeRadius(s.points, s.brush)
  const total = arcTotal(baked)
  if (!(total > 0)) return null
  const par = (iv: number[]): number[] => iv.map((t) => +((t / total) * 100).toFixed(3))
  // Deux découpes d'essai construites PAR la primitive de reconstruction :
  // l'auto-test exerce donc le même code que la production.
  const a: EtatSel = { plein: false, runs: intervallesVersRuns(baked, [0, total * 0.6], total, s.brush) }
  const b: EtatSel = { plein: false, runs: intervallesVersRuns(baked, [total * 0.4, total], total, s.brush) }
  const resultat: Record<string, { plein: boolean; intervalles: number[]; troncons: number | null }> = {}
  for (const op of ['add', 'inter', 'remove'] as const) {
    const r = composerEtats(s, a, b, op)
    resultat[op] = {
      plein: r.plein,
      intervalles: r.plein ? [0, 100] : r.runs === null ? [] : par(runsVersIntervalles(r.runs, total)),
      troncons: r.runs === null ? null : r.runs.length,
    }
  }
  // Le PLEIN moins un clip : LE cas dur nommé par le plan (retirer une région
  // d'un trait pris ENTIER). La réponse doit être le complémentaire, pas rien.
  const casDur = composerEtats(s, { plein: true, runs: null }, b, 'remove')
  resultat.pleinMoinsClip = {
    plein: casDur.plein,
    intervalles: casDur.plein ? [0, 100] : casDur.runs === null ? [] : par(runsVersIntervalles(casDur.runs, total)),
    troncons: casDur.runs === null ? null : casDur.runs.length,
  }
  return {
    trait: id,
    arc: +total.toFixed(3),
    attendu: {
      add: '0-100 (plein)',
      inter: '40-60',
      remove: '0-40',
      pleinMoinsClip: '0-40',
    },
    clips: { a: par(runsVersIntervalles(a.runs!, total)), b: par(runsVersIntervalles(b.runs!, total)) },
    resultat,
    // La composition d'ENSEMBLES, à la même question. Un trait à cheval y est
    // « le trait », donc les trois opérations retombent sur trois réponses de
    // tout ou rien — dont deux sont fausses.
    naif: {
      add: 'le trait entier (juste par accident : l’union de deux moitiés EST le trait)',
      inter: 'le trait entier — faux, la bonne réponse est le tronçon 40-60',
      remove: 'rien du tout — faux, la bonne réponse est le tronçon 0-40',
      pleinMoinsClip: 'rien du tout — faux, la bonne réponse est le tronçon 0-40',
    },
  }
}

/** La sélection VIVANTE, sous forme composable. */
function lireSelectionCourante(): Map<number, EtatSel> {
  const out = new Map<number, EtatSel>()
  for (const s of selected) out.set(s.id, { plein: true, runs: null })
  for (const [id, runs] of pendingSplits) out.set(id, { plein: false, runs })
  return out
}

/** Le mémo, sous la même forme. Les traits disparus entre-temps (supprimés,
 * matérialisés) sont SAUTÉS : composer contre un fantôme teinterait un trait
 * qui n'est plus dans le document. */
function memoVersEtats(m: SelMemo): Map<number, EtatSel> {
  const out = new Map<number, EtatSel>()
  for (const s of m.entiers) if (!s.deleted) out.set(s.id, { plein: true, runs: null })
  for (const [id, runs] of m.partiels) {
    const s = strokes[id]
    if (s && !s.deleted) out.set(id, { plein: false, runs })
  }
  return out
}

/** Instantané de la sélection au POSÉ d'un geste (références seules). */
function captureSelection(): SelMemo {
  const entiers: StrokeRec[] = []
  for (const s of selected) entiers.push(s)
  const partiels: Array<[number, ClipRun[]]> = []
  for (const [id, runs] of pendingSplits) partiels.push([id, runs])
  return { entiers, partiels }
}

const NOMS_BOOL = { add: 'Ajouter', remove: 'Retirer', inter: 'Intersecter' } as const

/**
 * COMPOSE le mémo (avant le geste) avec la sélection que le geste vient de
 * poser, et remplace la sélection par le résultat.
 *
 * Trois temps, et l'ORDRE est le mécanisme : on CALCULE tout d'abord, on DÉFAIT
 * ensuite, on APPLIQUE enfin. Lire et écrire dans la même boucle aurait lu un
 * état qu'on est en train de démonter — `restorePreviewParent` vide
 * `pendingSplits` au passage.
 */
function appliquerBooleen(
  memo: SelMemo,
  op: 'add' | 'remove' | 'inter',
  /** Nom AFFICHÉ de l'opération. Distinct de `op`, qui est le calcul : « Inverser »
   * emprunte la soustraction, et le banc a lu « Retirer — 7 traits » sur un
   * bouton nommé « Inverser ». Un message qui ne nomme pas le geste qu'on vient
   * de faire est un message qui fait douter du geste (règle UX de Reda). */
  libelle: string = NOMS_BOOL[op],
): void {
  const anc = memoVersEtats(memo)
  const frais = lireSelectionCourante()
  /**
   * COUPE TRANSVERSE (T3) : elle ne passe JAMAIS par la composition.
   *
   * `runsVersIntervalles` suppose une PARTITION 1D le long du tracé — les
   * tronçons s'y suivent et leurs arcs somment à la longueur du trait. Des
   * rubans transverses, eux, coexistent AU MÊME `t` et leurs arcs somment à
   * ~2× : les y faire entrer redécouperait le trait PERPENDICULAIREMENT, en
   * silence, et le typecheck ne dirait rien (un `RubanTransverse` EST un
   * `ClipRun` valide). C'est le chemin silencieux nommé par le plan.
   *
   * Décision retenue (plan §DÉCISIONS ISSUES DE LA GARDE DE T2, point 1, dans
   * sa variante ANNONCÉE) : le parent est repris ENTIER et on le DIT. La
   * variante « matérialiser avant » a été écartée pour un motif mécanique, pas
   * par confort — matérialiser ici SUPPRIME le parent, or c'est son `id` qui
   * apparie les deux opérandes (`anc` et `frais` sont indexés par id) : le côté
   * ancien serait perdu par `memoVersEtats`, qui saute les traits supprimés, et
   * un ⇧-lasso « ajouter » se mettrait à RETRANCHER l'ancienne sélection. Le
   * point de matérialisation juste est le POSÉ du geste, où l'opération n'est
   * pas encore connue (`opBooleenne` se lit au relâché, divergence assumée) :
   * ce sera une tranche à part entière, pas un effet de bord de celle-ci.
   *
   * « Entier » est le sens SÛR pour `add` (on prend plus) et pour `remove`/
   * `inter` (le trait sort de la sélection) — jamais une coupe fausse écrite
   * dans le document.
   */
  let transverses = 0
  const reprendreEntier = (m: Map<number, EtatSel>): void => {
    for (const [id, e] of m) {
      // Réécriture d'une clé EXISTANTE pendant l'itération : la spec le permet
      // (aucune clé neuve n'est ajoutée), et l'ordre de visite ne bouge pas.
      if (e.runs !== null && runsTransverses.has(e.runs)) {
        m.set(id, { plein: true, runs: null })
        transverses++
      }
    }
  }
  reprendreEntier(anc)
  reprendreEntier(frais)
  const ids = new Set<number>([...anc.keys(), ...frais.keys()])
  const cible = new Map<number, EtatSel>()
  for (const id of ids) {
    const s = strokes[id]
    if (!s || s.deleted) continue
    cible.set(id, composerEtats(s, anc.get(id) ?? SEL_VIDE, frais.get(id) ?? SEL_VIDE, op))
  }
  for (const id of ids) {
    const s = strokes[id]
    if (!s) continue
    if (pendingSplits.has(id)) restorePreviewParent(s)
    untintSelected(s)
  }
  /**
   * DEUX CAUSES DE REFUS, DEUX COMPTEURS — le même motif que
   * `rabattusParents`/`rabattusTroncons` dans `selectByLasso`, et il a fallu
   * qu'une garde me montre que je venais de FERMER ce défaut là-bas et de le
   * ROUVRIR ici : un compteur unique forçait le message à citer une limite au
   * hasard entre deux (« plafond 64 » pour un refus causé par 129 tronçons).
   * Corriger un motif à un endroit ne le corrige pas là où il se répète.
   */
  let refusesParents = 0
  let refusesTroncons = 0
  for (const [id, e] of cible) {
    const s = strokes[id]!
    if (e.plein) {
      tintSelected(s)
      continue
    }
    if (e.runs === null) continue
    /**
     * PLAFOND d'aperçus : au-delà, le trait n'est PAS pris — et c'est la règle
     * INVERSE de celle de `selectByLasso`, qui le prend entier. La raison est
     * dans l'opération : une composition peut RETIRER, et « pris entier » y
     * serait exactement le contraire de ce qui vient d'être demandé (on
     * supprimerait ce qu'on venait d'exclure). Sous-sélectionner est le sens
     * SÛR de l'échec, et il est ANNONCÉ — jamais silencieux.
     */
    if (previewSplits.size >= PREVIEW_MAX) {
      refusesParents++
      continue
    }
    /**
     * LA TROISIÈME PORTE DE `previewSplits`, et elle manquait au filet.
     *
     * `TRONCONS_MAX` gardait les deux chemins de CLIP ; celui-ci n'en est pas
     * un — `composerEtats` compose deux jeux d'intervalles et peut produire
     * PLUS de tronçons que chacune de ses entrées. Deux peignes décalés à 121
     * tronçons chacun — tous deux sous le seuil, tous deux acceptés — donnent
     * une union qui le dépasse largement, et `retessPreview` la reconstruirait
     * ensuite un parent par frame au zoom : exactement le coût que la constante
     * prétend borner. Le commentaire disait « il borne les deux chemins » : vrai
     * des chemins de clip, faux des PORTES.
     *
     * Le refus passe par `refusesTroncons`, la règle inverse déjà écrite et
     * juste au-dessus — pas un second chemin de repli (leçon n°58).
     */
    if (e.runs.length > TRONCONS_MAX) {
      refusesTroncons++
      continue
    }
    beginPreviewSplit(s, e.runs)
  }
  selOriginal.clear()
  for (const s of selected) selOriginal.set(s.id, snapshotGeom(s))
  syncSelectionBar()
  camera.dirty = true
  const n = selected.size + pendingSplits.size
  // Un refus s'ANNONCE (règle UX de Reda) : reprendre un trait entier alors que
  // l'utilisateur venait d'en couper la largeur est un écart visible, et sans un
  // mot il serait indiscernable d'un bug.
  const biais = transverses > 0 ? ` — ${nTraits(transverses)} à coupe en biais repris entiers` : ''
  if (transverses > 0) {
    console.warn(`[encre] ${libelle} : ${transverses} coupes TRANSVERSES reprises entières (composition 1D)`)
  }
  const refuses = refusesParents + refusesTroncons
  if (refuses > 0) {
    // Chaque cause dit SA limite : la console garde les deux traces séparées, et
    // le toast nomme celle qui a réellement tiré plutôt qu'un chiffre au hasard.
    const pourquoi: string[] = []
    if (refusesParents > 0) {
      console.warn(`[encre] ${libelle} : ${refusesParents} traits laissés DEHORS (plafond d'aperçus ${PREVIEW_MAX})`)
      pourquoi.push(`${refusesParents} au-delà du nombre d'aperçus`)
    }
    if (refusesTroncons > 0) {
      console.warn(`[encre] ${libelle} : ${refusesTroncons} traits laissés DEHORS (plafond de tronçons ${TRONCONS_MAX})`)
      pourquoi.push(`${refusesTroncons} trop découpés`)
    }
    toast(`${libelle} — ${nTraits(n)} (traits partiels laissés dehors : ${pourquoi.join(', ')})${biais}`)
    return
  }
  // Une opération qui VIDE la sélection ne laisse rien à l'écran : sans un mot,
  // elle est indiscernable d'un geste raté (leçon n°64, règle UX de Reda).
  toast(n === 0 ? `${libelle} — la sélection est vide${biais}` : `${libelle} — ${nTraits(n)}${biais}`)
}

/**
 * PORTÉE de « Tout sélectionner » et d'« Inverser » : le CALQUE ACTIF, comme
 * Procreate (la commande y porte sur le calque, pas sur le document). Les
 * bandes de gomme en font partie — elles appartiennent au contenu du calque
 * (leçon n°53), et une inversion qui les laisserait dehors ferait revenir les
 * trous à la première suppression.
 *
 * Divergence à connaître : une sélection au lasso peut porter sur plusieurs
 * calques (le groupe Primary + Secondary depuis la 3E). L'inverser la ramène
 * donc au seul calque actif — ce qui est en dehors de la portée sort de la
 * sélection, parce que l'opération n'a rien à en dire.
 */
function dansCalqueActif(s: StrokeRec): boolean {
  return (
    !s.deleted && s.layerId === stack.activeId && stack.alphaOf(s.layerId) > 0 && !estVerrouille(s)
  )
}

/** ⌘A — tout le calque actif. */
function toutSelectionner(): void {
  clearSelection()
  for (const s of strokes) if (dansCalqueActif(s)) tintSelected(s)
  selOriginal.clear()
  for (const s of selected) selOriginal.set(s.id, snapshotGeom(s))
  syncSelectionBar()
  camera.dirty = true
  toast(
    selected.size === 0
      ? 'Ce calque est vide — rien à sélectionner'
      : `Tout sélectionner — ${nTraits(selected.size)} sur le calque actif`,
  )
}

// ——————————————— VERROUS D'OBJET (T15) ———————————————

/**
 * CE TRAIT SE LAISSE-T-IL DÉSIGNER ? (vague 6, T15)
 *
 * Un trait est hors d'atteinte pour DEUX raisons qui ne se ressemblent pas et
 * qui doivent pourtant répondre au même endroit : son propre verrou d'objet
 * (`s.locked`, posé par « Verrouiller la sélection ») ou celui de son CALQUE
 * (`LayerRec.locked`, posé par le cadenas du panneau). Un seul prédicat, parce
 * qu'un verrou dont on énumère les portes en oublie une (leçon n°49) : les cinq
 * filtres de sélection du fichier l'appellent, et aucun ne recopie sa règle.
 *
 * Ce que « verrouillé » ne veut PAS dire : ni invisible (l'encre se rend
 * normalement — verrouiller n'est pas masquer), ni à l'abri de la gomme au
 * passage (elle sculpte l'encre d'un calque, elle ne modifie pas un objet,
 * leçon n°53), ni exclu du champ de chunks. C'est une règle de DÉSIGNATION, et
 * elle ne coûte donc rien au rendu.
 */
function estVerrouille(s: StrokeRec): boolean {
  return s.locked === true || stack.isLocked(s.layerId)
}

/** Combien de traits VIVANTS portent leur propre verrou ? C'est le chiffre du
 * bouton de sortie : sans lui, « Tout déverrouiller » serait un bouton dont on
 * ne sait ni s'il a quelque chose à faire ni ce qu'il vient de faire. */
function nVerrouilles(): number {
  let n = 0
  for (const s of strokes) if (!s.deleted && s.locked === true) n++
  return n
}

/** VERROUILLER la sélection (T15). La sélection est ensuite VIDÉE : garder
 * sélectionné ce qu'on vient de rendre insélectionnable serait un état qui se
 * contredit, et le premier geste dessus ne ferait rien sans le dire. */
function verrouillerSelection(): void {
  materializeSelection() // un trait à cheval doit exister avant d'être verrouillé
  const ids: number[] = []
  for (const s of selected) if (!s.deleted && s.locked !== true) ids.push(s.id)
  if (ids.length === 0) {
    toast('Rien à verrouiller dans cette sélection')
    return
  }
  appliquerVerrous(ids, true)
  history.push({ type: 'lock', ids, to: true })
  clearSelection()
  toast(`${nTraits(ids.length)} verrouillés — « Tout déverrouiller » les libère`)
}

/** LA SORTIE, globale et comptée. Elle est globale parce qu'elle ne peut pas
 * être autre chose : un trait verrouillé ne se sélectionne pas, donc il n'y a
 * aucun geste par lequel le désigner pour le libérer. */
function toutDeverrouiller(): void {
  const ids: number[] = []
  for (const s of strokes) if (!s.deleted && s.locked === true) ids.push(s.id)
  if (ids.length === 0) {
    toast('Aucun trait verrouillé')
    return
  }
  appliquerVerrous(ids, false)
  history.push({ type: 'lock', ids, to: false })
  toast(`${nTraits(ids.length)} déverrouillés`)
}

/** Chemin UNIQUE d'écriture du verrou d'objet — les deux commandes et leur undo
 * y passent, donc l'indicateur ne peut pas diverger du modèle (doctrine 4.9). */
function appliquerVerrous(ids: number[], to: boolean): void {
  for (const id of ids) {
    const s = strokes[id]
    if (!s) continue
    s.locked = to || undefined
    persist.markDirtyQuiet(id)
  }
  persist.schedulePending()
  syncSelectionBar()
}

/**
 * RECENTRER la sélection (T15, rangée EP « recentrer ») — la caméra cadre la
 * boîte de la sélection. Elle passe par `camera.fitTo`, le MÊME chemin que la
 * touche `F` (4.12a), avec la même marge : deux façons de cadrer auraient fini
 * par ne pas cadrer pareil.
 *
 * `stopGlide` d'abord, comme `fitToInk` : une nouvelle commande de caméra rend
 * la main à l'utilisateur au lieu de composer avec l'inertie en cours.
 */
function recentrerSelection(): void {
  const b = selectionBBoxWorld()
  if (!b) {
    toast('Rien à recentrer')
    return
  }
  camera.stopGlide()
  camera.fitTo(b[0], b[1], b[2], b[3], Math.min(camera.viewW, camera.viewH) * FIT_MARGE)
  // Le mémo d'aller-retour de `F` est ABANDONNÉ : il décrit une pose de retour
  // qui n'a plus de sens une fois qu'une autre commande a bougé la caméra, et
  // le sens SÛR de l'échec est de refaire un cadrage neuf (cf. `fitMemo`).
  fitMemo = null
  toast(`Recentré sur ${nTraits(selected.size)}`)
}

// ——————————————— GROUPES DE TRAITS (T14, ⌘G / ⇧⌘G) ———————————————

/**
 * GROUPER DES TRAITS (vague 6, T14) — à ne pas confondre avec les groupes de
 * CALQUES de la 3D, qui portent le même mot pour une autre chose : ceux-là sont
 * des dossiers dans le panneau, ceux-ci lient des traits ENTRE EUX à l'intérieur
 * du dessin. Rien ne les partage, pas même un identifiant.
 *
 * Ce qu'un groupe fait, et c'est tout : **viser un membre les prend tous**. Pas
 * de transformation propre, pas de repère, pas de rendu — un groupe n'est pas
 * un objet, c'est une réponse à la question « qu'est-ce que je viens de
 * désigner ? ». C'est exactement ce que font Illustrator et Procreate, et c'est
 * ce qui permet de le livrer sans toucher au chemin de rendu.
 *
 * ═══ TROIS CHOSES ÉCARTÉES, ET POURQUOI ═══
 *
 *  - **l'IMBRICATION** : un seul niveau. Regrouper une sélection qui contient
 *    déjà un groupe remplace son appartenance au lieu d'empiler. Un arbre
 *    exigerait de MONTRER où l'on est et comment remonter (Illustrator y
 *    consacre une barre entière), c'est-à-dire un état de navigation avec son
 *    indicateur et sa sortie — beaucoup d'UI pour une demande qui n'existe pas ;
 *  - **l'ISOLATION D'OBJET** (double-clic pour entrer dans le groupe et
 *    n'éditer que lui) : elle n'a de sens qu'avec l'imbrication, et elle ajoute
 *    un MODE dont on ne sort que par un geste qu'il faut deviner. Nommée au
 *    dossier comme suite possible, pas livrée à moitié ;
 *  - **l'extension par la sélection par ATTRIBUT** (« même couleur »,
 *    Automatic) : ces deux-là balaient déjà le document entier, et l'Automatic
 *    tient une comptabilité par seaux (`autoPris`) qu'un ajout hors seau
 *    fausserait. L'extension vit donc sur les deux sélections GÉOMÉTRIQUES —
 *    le clic et le lasso — qui sont celles où l'on « vise » quelque chose.
 */
let nextGroupId = 0

/**
 * Étend la sélection courante aux GROUPES qu'elle touche. Renvoie le nombre de
 * traits AJOUTÉS (0 = la sélection ne touchait aucun groupe, donc rien n'a
 * bougé et rien ne se dit).
 *
 * Un trait groupé pris À CHEVAL est ramené ENTIER : sa découpe en attente est
 * abandonnée (`restorePreviewParent`, rien n'avait muté). C'est la conséquence
 * directe de ce qu'un groupe veut dire — ces traits-là forment une unité, et
 * une unité à moitié découpée n'en est plus une. Divergence écrite : sur un
 * trait groupé, le lasso ne découpe pas.
 */
function etendreAuxGroupes(): number {
  const gids = new Set<number>()
  for (const s of selected) if (s.groupId !== undefined) gids.add(s.groupId)
  for (const id of pendingSplits.keys()) {
    const p = strokes[id]
    if (p && p.groupId !== undefined) gids.add(p.groupId)
  }
  if (gids.size === 0) return 0
  let ajoutes = 0
  for (const s of strokes) {
    if (s.deleted || s.groupId === undefined || !gids.has(s.groupId)) continue
    // Même portée que le lasso : le groupe de calques sélectionnés, jamais un
    // calque masqué (on ne prend pas de l'encre qu'on ne voit pas).
    if (!stack.inSelectionGroup(s.layerId) || !stack.visibleById(s.layerId)) continue
    // Un membre VERROUILLÉ ne rejoint pas la sélection : le verrou de la T15
    // gagne sur le groupe de la T14, sinon on l'aurait contourné en groupant.
    if (estVerrouille(s)) continue
    if (pendingSplits.has(s.id)) restorePreviewParent(s)
    if (!selected.has(s)) {
      tintSelected(s)
      ajoutes++
    }
  }
  return ajoutes
}

/** Combien de GROUPES distincts la sélection touche-t-elle ? Sert d'indicateur
 * (le bouton « Dégrouper » n'existe que s'il y en a) et de compte annoncé. */
function groupesDeLaSelection(): Set<number> {
  const gids = new Set<number>()
  for (const s of selected) if (s.groupId !== undefined) gids.add(s.groupId)
  return gids
}

/** Pose des appartenances de groupe et historise le pas. Chemin UNIQUE des deux
 * commandes ET de leur undo : « grouper » et « dégrouper » ne sont pas deux
 * opérations, c'est la même écriture avec deux valeurs. */
function appliquerGroupes(ids: number[], gids: (number | undefined)[]): void {
  for (let i = 0; i < ids.length; i++) {
    const s = strokes[ids[i]!]
    if (!s) continue
    s.groupId = gids[i]
    persist.markDirtyQuiet(s.id)
  }
  persist.schedulePending()
  syncSelectionBar()
}

function grouperSelection(): void {
  // Un trait à cheval n'est pas encore un trait : il faut que la découpe existe
  // pour que ses morceaux puissent appartenir à quoi que ce soit. Grouper est
  // donc l'un des gestes qui MATÉRIALISENT (comme déplacer, couper, supprimer).
  materializeSelection()
  const membres = [...selected].filter((s) => !s.deleted)
  if (membres.length < 2) {
    toast('Sélectionne au moins deux traits à grouper')
    return
  }
  const gid = nextGroupId++
  const ids = membres.map((s) => s.id)
  const avant = membres.map((s) => s.groupId)
  const apres = membres.map(() => gid as number | undefined)
  appliquerGroupes(ids, apres)
  history.push({ type: 'group', ids, before: avant, after: apres })
  // Les appartenances REMPLACÉES se disent : sans ça, regrouper deux groupes en
  // un seul les dissout en silence, et l'utilisateur croit avoir imbriqué.
  const remplaces = new Set(avant.filter((g): g is number => g !== undefined))
  toast(
    remplaces.size > 0
      ? `${nTraits(membres.length)} groupés — ${remplaces.size} groupe(s) précédent(s) remplacé(s) (pas d'imbrication)`
      : `${nTraits(membres.length)} groupés`,
  )
}

function degrouperSelection(): void {
  const gids = groupesDeLaSelection()
  if (gids.size === 0) {
    toast('Rien à dégrouper dans cette sélection')
    return
  }
  // TOUS les membres des groupes touchés, pas seulement les sélectionnés : la
  // sélection les contient déjà tous (l'extension s'en est chargée), mais un
  // membre sur un calque masqué a pu y échapper — le laisser groupé tout seul
  // ferait un groupe d'un élément, invisible et sans sortie.
  const ids: number[] = []
  const avant: (number | undefined)[] = []
  for (const s of strokes) {
    if (s.deleted || s.groupId === undefined || !gids.has(s.groupId)) continue
    ids.push(s.id)
    avant.push(s.groupId)
  }
  const apres = ids.map(() => undefined)
  appliquerGroupes(ids, apres)
  history.push({ type: 'group', ids, before: avant, after: apres })
  toast(`${gids.size > 1 ? `${gids.size} groupes dissous` : 'Groupe dissous'} — ${nTraits(ids.length)}`)
}

// ——————————————— ARRANGE : réordonner la sélection (T13) ———————————————

/** Les quatre commandes d'empilement, dans l'ordre où elles se lisent. Donnée
 * et non `switch`, pour la même raison que `SEL_MODES` : les boutons, les
 * raccourcis et l'op d'historique s'en servent tous les trois. */
const ARRANGE = {
  avant: 'Premier plan',
  monter: 'Avancer',
  descendre: 'Reculer',
  arriere: 'Arrière-plan',
} as const
type ArrangeOp = keyof typeof ARRANGE

/**
 * ARRANGE (vague 6, T13) — le réordonnancement est une PERMUTATION des valeurs
 * d'`order` déjà occupées, jamais une allocation.
 *
 * C'est la décision de conception de la tranche, et elle règle d'un coup les
 * trois questions que le plan posait :
 *
 *  1. **la réserve d'`order` n'est pas entamée.** « Avancer » cent fois ne
 *     consomme AUCUN créneau : on ne crée pas de valeur, on redistribue celles
 *     qui existent. Le mur n°7 (le plancher de profondeur) n'est donc pas
 *     rouvert par cette tranche, et `compressOrders` n'a pas à être appelée
 *     ici — ce qui tombe bien, puisqu'elle refuse sous une sélection vivante
 *     (elle reconstruirait le champ sous le geste) et qu'une sélection vivante
 *     est exactement l'état dans lequel Arrange travaille ;
 *  2. **les morceaux COPLANAIRES bougent ensemble.** Deux morceaux d'une même
 *     découpe PARTAGENT leur `order` (leçon n°61) : les séparer en profondeur
 *     doublerait le blend à leur jonction. Ils forment donc UNE UNITÉ ici, et
 *     l'unité entière bouge dès qu'un seul de ses membres est sélectionné —
 *     ils sont indissociables en profondeur, pas seulement solidaires ;
 *  3. **les traits EFFACÉS ne bougent pas.** Leur créneau reste réservé (un ⌘Z
 *     peut les ressusciter, cf. `nextOrderAbove`) et il n'entre pas dans la
 *     permutation : ils reviendront à leur place, entre les mêmes voisins.
 *
 * Portée : le CALQUE ACTIF. L'empilement inter-calques est l'affaire du panneau
 * de calques ; mélanger les deux dans une seule commande donnerait un
 * « Premier plan » dont on ne saurait pas s'il monte dans le calque ou par
 * dessus les autres. Ce qui est sélectionné ailleurs est laissé en place, et
 * c'est DIT.
 */
function unitesDuCalque(): { ordre: number; traits: StrokeRec[]; prise: boolean }[] {
  const parOrdre = new Map<number, { ordre: number; traits: StrokeRec[]; prise: boolean }>()
  for (const s of strokes) {
    // Un trait à cheval (découpe EN ATTENTE) participe par son PARENT : c'est
    // lui qui occupe le créneau, et la découpe n'a pas encore eu lieu.
    if (s.deleted || s.layerId !== stack.activeId) continue
    let u = parOrdre.get(s.order)
    if (!u) {
      u = { ordre: s.order, traits: [], prise: false }
      parOrdre.set(s.order, u)
    }
    u.traits.push(s)
    if (selected.has(s) || pendingSplits.has(s.id)) u.prise = true
  }
  return [...parOrdre.values()].sort((a, b) => a.ordre - b.ordre)
}

/**
 * La permutation, en indices d'unité — SÉMANTIQUE ILLUSTRATOR pour un ensemble
 * NON CONTIGU, qui est le seul cas où « Avancer » n'a pas de définition
 * évidente : **chaque unité prise avance d'UN rang, l'ordre relatif interne de
 * la sélection est préservé, et deux unités prises ne se doublent jamais.**
 *
 * D'où le balayage du HAUT vers le bas pour monter (celle du dessus part la
 * première, donc elle ne bute pas sur sa voisine prise) et du bas vers le haut
 * pour descendre. Une pile `A b C d` (majuscules = prises) donne `b A d C` —
 * pas `b d A C` : les deux prises ont avancé d'un rang chacune, sans se
 * réordonner entre elles.
 */
function permuterUnites(n: number, prises: boolean[], op: ArrangeOp): number[] {
  const idx = Array.from({ length: n }, (_, i) => i)
  if (op === 'monter') {
    for (let i = n - 2; i >= 0; i--) {
      if (prises[idx[i]!]! && !prises[idx[i + 1]!]!) {
        const t = idx[i]!
        idx[i] = idx[i + 1]!
        idx[i + 1] = t
      }
    }
  } else if (op === 'descendre') {
    for (let i = 1; i < n; i++) {
      if (prises[idx[i]!]! && !prises[idx[i - 1]!]!) {
        const t = idx[i]!
        idx[i] = idx[i - 1]!
        idx[i - 1] = t
      }
    }
  } else {
    // Premier plan / Arrière-plan : les prises sortent en bloc, dans leur ordre
    // relatif, et le reste se referme derrière elles.
    const dedans = idx.filter((i) => prises[i]!)
    const dehors = idx.filter((i) => !prises[i]!)
    const out = op === 'avant' ? [...dehors, ...dedans] : [...dedans, ...dehors]
    for (let i = 0; i < n; i++) idx[i] = out[i]!
  }
  return idx
}

/**
 * Applique une liste d'`order` à une liste de traits, et RECONSTRUIT ce qu'il
 * faut pour que les trois structures de rendu soient d'accord.
 *
 * L'`order` est cuit dans TROIS endroits (leçon n°27 dans sa forme la plus
 * coûteuse) : le `zIndex` d'un mesh individuel, la profondeur par sommet d'un
 * slot de chunk, et l'ordre d'empilement d'une tuile. On retire donc chaque
 * trait touché de son champ et on démonte son mesh ; `refreshVisible` le
 * remontera à la frame suivante avec sa nouvelle profondeur. Seuls les traits
 * dont l'`order` a RÉELLEMENT changé paient — un « Avancer » sur une sélection
 * déjà au sommet ne touche à rien.
 *
 * Sert aussi à l'undo/redo, ce qui rend l'op bit-exacte par construction : on
 * réapplique des VALEURS mémorisées, jamais une opération inverse recalculée
 * (doctrine de la 3E).
 */
function appliquerOrdres(ids: number[], ordres: number[]): void {
  for (let i = 0; i < ids.length; i++) {
    const s = strokes[ids[i]!]!
    if (s.order === ordres[i]!) continue
    s.order = ordres[i]!
    // Le trait en cours de DÉPLACEMENT ou d'APERÇU vit hors du champ : le
    // toucher ici le remettrait en file et redémarrerait son fondu (leçon n°47).
    // Son mesh, lui, porte le `zIndex` et doit suivre tout de suite.
    if (s.dragging || s.previewSplit) {
      if (s.mesh) s.mesh.zIndex = s.order
    } else {
      if (useChunks) stack.fieldFor(s.layerId, s.nd ?? 0).remove(s.id)
      unmountStroke(s)
      s.epoch = 0
      s.queued = false
      const mi = mounted.indexOf(s)
      if (mi >= 0) mounted.splice(mi, 1)
    }
    tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
    persist.markDirtyQuiet(s.id)
    stack.touch(s.layerId)
  }
  persist.schedulePending()
  camera.dirty = true
}

function arrangerSelection(op: ArrangeOp): void {
  if (!hasSelection()) return
  const unites = unitesDuCalque()
  const prises = unites.map((u) => u.prise)
  const nPrises = prises.filter(Boolean).length
  if (nPrises === 0) {
    // La sélection existe mais elle est AILLEURS : le refus se nomme, sinon un
    // bouton qui ne fait rien est indiscernable d'un bouton cassé (leçon n°64).
    toast(`${ARRANGE[op]} : rien de sélectionné sur le calque actif`)
    return
  }
  if (nPrises === unites.length) {
    toast(`${ARRANGE[op]} : tout le calque est sélectionné, l'empilement ne change pas`)
    return
  }
  const idx = permuterUnites(unites.length, prises, op)
  const ids: number[] = []
  const avant: number[] = []
  const apres: number[] = []
  for (let rang = 0; rang < idx.length; rang++) {
    const u = unites[idx[rang]!]!
    // La valeur du RANG, pas celle de l'unité : c'est la redistribution.
    const cible = unites[rang]!.ordre
    for (const s of u.traits) {
      ids.push(s.id)
      avant.push(s.order)
      apres.push(cible)
    }
  }
  if (avant.every((o, i) => o === apres[i])) {
    toast(`${ARRANGE[op]} : déjà en place`)
    return
  }
  appliquerOrdres(ids, apres)
  history.push({ type: 'arrange', ids, before: avant, after: apres })
  // Le compte annoncé est celui des TRAITS déplacés, pas des unités : une unité
  // peut en contenir plusieurs (les morceaux d'une découpe), et « Avancer —
  // 2 traits » sur six morceaux serait un chiffre invérifiable (leçon n°78).
  let nBouges = 0
  for (const u of unites) if (u.prise) nBouges += u.traits.length
  toast(`${ARRANGE[op]} — ${nTraits(nBouges)}`)
}

/**
 * INVERSER : la portée MOINS la sélection. Action immédiate, pas un mode — elle
 * n'a besoin que d'un opérande.
 *
 * Elle passe par la MÊME composition que les autres, en fabriquant un mémo
 * « tout le calque » : un trait à cheval y rend donc son complémentaire, pas
 * son absence. Un second chemin « inverser » aurait été un second endroit où
 * oublier ce cas — celui-là même que la tranche existe pour traiter.
 */
function inverserSelection(): void {
  const tout: SelMemo = { entiers: [], partiels: [] }
  for (const s of strokes) if (dansCalqueActif(s)) tout.entiers.push(s)
  appliquerBooleen(tout, 'remove', 'Inverser')
}

/** SEUL écrivain de l'opération armée : bouton et désarmement passent par ici,
 * donc l'indicateur ne peut pas diverger du modèle (doctrine 4.9). */
function armerBooleen(op: 'add' | 'remove' | 'inter' | null): void {
  selBool = selBool === op ? null : op
  syncBoolButtons()
  if (selBool !== null) {
    toast(`${NOMS_BOOL[selBool]} armé — le prochain geste de sélection compose (Échap désarme)`)
  }
}

/** L'état armé SE VOIT — et il se voit AU RENDU, par la classe et la feuille de
 * style, jamais par un style en ligne (leçon n°83 : un `cssText` posé à la
 * construction bat toute la feuille, et l'indicateur reste invisible en
 * silence). Même règle `#sel-modes button.actif` que les onglets de mode. */
function syncBoolButtons(): void {
  for (const [op, b] of boolButtons) b.classList.toggle('actif', op === selBool)
}

/**
 * L'opération EFFECTIVE d'un geste, lue au RELÂCHÉ.
 *
 * Au relâché et pas au posé, parce que `⌥` au POSÉ est la pipette depuis
 * l'étape 4 : la première branche du `pointerdown` termine le geste avant que
 * l'outil de sélection ne le voie. On lit donc l'état des modificateurs au
 * moment où la sélection s'APPLIQUE — divergence écrite dans
 * docs/tests-vague6.md, et déjà celle de la T4 pour `⌥ depuis le centre`.
 *
 * En mode MARQUEE, `⇧` et `⌥` sont DÉJÀ pris (carré parfait, depuis le centre —
 * T4, mesuré au pixel). Les composer y aurait forcé un choix : soit on perd la
 * forme, soit on perd le booléen. Les deux modes gardent donc leurs
 * modificateurs, et les booléens y passent par leurs BOUTONS, qui existent de
 * toute façon (un modificateur seul est un état sans indicateur).
 *
 * Le bouton ARMÉ prime sur le modificateur : il est visible, l'autre non.
 */
function opBooleenne(e: PointerEvent): 'add' | 'remove' | 'inter' | null {
  if (selBool !== null) return selBool
  if (estMarquee(lassoMode)) return null
  if (e.shiftKey) return 'add'
  if (e.altKey) return 'remove'
  return null
}

/**
 * Fin d'un geste de sélection : compose si une opération le demande, puis
 * relâche l'armement et le mémo — mais SEULEMENT si le geste est réellement
 * fini. Un chemin polygonal ENCORE OUVERT est un seul geste en plusieurs taps :
 * chaque tap y recompose depuis le mémo du DÉBUT du chemin, donc l'armement et
 * le mémo doivent lui survivre. Sans cette condition, « ajouter un polygone »
 * n'aurait ajouté que son premier sommet.
 */
function finirGesteSelection(e: PointerEvent): void {
  const op = opBooleenne(e)
  if (op !== null && selMemo !== null) appliquerBooleen(selMemo, op)
  if (chemin !== null) return
  selMemo = null
  if (selBool !== null) {
    selBool = null
    syncBoolButtons()
  }
}

// ——————— RÉGLAGES DE SIGNALÉTIQUE DE SÉLECTION (T8) ———————

/**
 * Repeint la sélection VIVANTE dans sa signalétique courante. Un seul chemin
 * pour les trois réglages qui la changent (remplissage, intensité, et demain
 * les hachures) : trois boucles de repeinte auraient été trois occasions d'en
 * oublier une, et l'écart ne se serait vu qu'en bougeant un curseur.
 *
 * Les aperçus de découpe portent la teinte dans la COULEUR de leurs tronçons :
 * seule une reconstruction les met à jour. Elle est déjà budgétée (un parent
 * par frame, `retessPreview`) et n'a pas d'autre déclencheur que ce `zoom = 0`.
 */
function repeindreSelection(): void {
  for (const s of selected) {
    if (s.erase) continue
    s.selTint = selFill ? selectionTint(s.color) : null
    repaintStroke(s)
  }
  for (const v of previewSplits.values()) v.zoom = 0
  camera.dirty = true
}

/** SEUL écrivain du Feather. Quantifié au demi-pixel : la clef du mémo de la
 * frontière le compare par égalité, et un curseur qui rendrait des flottants
 * bruts reconstruirait la géométrie à chaque pixel de glissement du pouce. */
function setSelFeather(v: number): void {
  const n = Math.round(Math.min(SEL_FEATHER_MAX, Math.max(0, v)) * 2) / 2
  if (n === selFeather) return
  selFeather = n
  // Pas de repeinte : le Feather ne touche QUE la frontière, dont le mémo
  // porte désormais le réglage dans sa clef — elle se refera d'elle-même.
  camera.dirty = true
  sauverReglagesSel()
  syncReglagesSel()
}

/** SEUL écrivain de l'intensité. Quantifiée au centième — c'est ce qui borne le
 * mémo `selTintCache` à 61 entrées par encre au lieu d'une par position du
 * pouce. */
function setSelTintMix(v: number): void {
  const n = Math.round(Math.min(SEL_TINT_MAX, Math.max(SEL_TINT_MIN, v)) * 100) / 100
  if (n === selTintMix) return
  selTintMix = n
  repeindreSelection()
  sauverReglagesSel()
  syncReglagesSel()
}

/** SEUL écrivain des hachures animées. Rien à repeindre : la phase entre dans
 * la clef du mémo de la frontière, qui se refera d'elle-même — et cessera de le
 * faire à l'extinction, puisque `antsPhase` rend alors 0 en permanence. */
function setSelAnts(on: boolean): void {
  if (on === selAnts) return
  selAnts = on
  camera.dirty = true
  sauverReglagesSel()
  syncReglagesSel()
}

/** SEUL écrivain du remplissage. */
function setSelFill(on: boolean): void {
  if (on === selFill) return
  selFill = on
  repeindreSelection()
  sauverReglagesSel()
  syncReglagesSel()
  // Une sélection SANS frontière (clic, Automatic, attribut) et sans teinte ne
  // se voit plus DU TOUT : c'est le défaut que la T1 existe pour tuer, et il
  // reviendrait par la porte d'un réglage. On ne l'interdit pas — on le DIT
  // (leçon n°64), et seulement quand c'est vrai à cet instant précis.
  if (!on && hasSelection() && selLassoWorld === null) {
    toast('Remplissage éteint : cette sélection n’a pas de frontière, elle ne se voit plus')
  }
}

/**
 * REFLET des trois réglages dans leurs contrôles. Appelé par les setters, donc
 * l'indicateur ne peut pas diverger du modèle (doctrine 4.9) — y compris quand
 * la valeur est CLAMPÉE ou quantifiée : le curseur revient alors sur ce que le
 * modèle a réellement retenu, au lieu d'afficher ce qu'on avait demandé.
 *
 * Les éléments sont relus à chaque appel plutôt que mémorisés : la fonction est
 * appelée au chargement (avant que la moindre `const` de bas de module
 * n'existe) et ensuite au plus une fois par cran de curseur. Une `const` en tête
 * de module aurait été un piège à TDZ pour un gain nul.
 */
function syncReglagesSel(): void {
  const fill = document.getElementById('sel-rgl-fill') as HTMLInputElement | null
  const mix = document.getElementById('sel-rgl-mix') as HTMLInputElement | null
  const mixVal = document.getElementById('sel-rgl-mix-val')
  const fea = document.getElementById('sel-rgl-feather') as HTMLInputElement | null
  const feaVal = document.getElementById('sel-rgl-feather-val')
  const ants = document.getElementById('sel-rgl-ants') as HTMLInputElement | null
  if (ants) ants.checked = selAnts
  if (fill) fill.checked = selFill
  if (mix) mix.value = String(Math.round(selTintMix * 100))
  if (mixVal) mixVal.textContent = `${Math.round(selTintMix * 100)} %`
  if (fea) fea.value = String(selFeather)
  // « 0 px » et pas « éteint » : le chiffre dit la même chose et reste dans
  // l'unité du réglage, donc la course du curseur se lit d'un coup d'œil.
  if (feaVal) feaVal.textContent = `${String(selFeather).replace('.', ',')} px`
}

/** Clef de persistance des réglages de signalétique. */
const LS_SEL_REGLAGES = 'encre-selreglages-v1'

function sauverReglagesSel(): void {
  try {
    localStorage.setItem(
      LS_SEL_REGLAGES,
      JSON.stringify({ feather: selFeather, mix: selTintMix, fill: selFill, ants: selAnts }),
    )
  } catch {
    // navigation privée, quota : les réglages vivent le temps de la session
  }
}

/**
 * Relecture DÉFENSIVE, champ par champ. Un enregistrement écrit par une version
 * future, tronqué ou trafiqué ne doit pas emporter les autres réglages avec lui :
 * chaque champ est validé SEUL, un champ invalide est NOMMÉ et retombe sur sa
 * valeur d'usine, et l'enregistrement n'est jamais jeté en bloc (leçon n°80 —
 * on n'expulse pas le dessinateur pour la ligne oubliée d'un développeur).
 *
 * ⚠️ `?teinte=` gagne sur le disque : c'est un paramètre de BANC, et un banc
 * doit pouvoir imposer son état d'entrée quel que soit le `localStorage` de la
 * machine (leçon n°67 — tout banc AFFIRME son état d'entrée avant de mesurer).
 */
function chargerReglagesSel(): void {
  let brut: string | null = null
  try {
    brut = localStorage.getItem(LS_SEL_REGLAGES)
  } catch {
    return // stockage inaccessible : valeurs d'usine
  }
  if (brut === null) return
  let o: Record<string, unknown>
  try {
    o = JSON.parse(brut) as Record<string, unknown>
  } catch {
    console.warn(`[encre] réglages de sélection illisibles au stockage — valeurs d'usine`)
    return
  }
  if (o === null || typeof o !== 'object') {
    console.warn(`[encre] réglages de sélection illisibles au stockage — valeurs d'usine`)
    return
  }
  const nombre = (clef: string, min: number, max: number): number | null => {
    const v = o[clef]
    if (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max) return v
    if (v !== undefined) console.warn(`[encre] réglage de sélection « ${clef} » invalide (${String(v)}) — valeur d'usine`)
    return null
  }
  const f = nombre('feather', 0, SEL_FEATHER_MAX)
  if (f !== null) selFeather = Math.round(f * 2) / 2
  // `?teinte=` a déjà écrit `selTintMix` : le disque ne le reprend que si le
  // paramètre d'URL est absent.
  if (!new URLSearchParams(location.search).has('teinte')) {
    const m = nombre('mix', SEL_TINT_MIN, SEL_TINT_MAX)
    if (m !== null) selTintMix = Math.round(m * 100) / 100
  }
  // Les booléens se relisent par la MÊME porte : un frère ajouté à la famille
  // ne doit pas redemander sa propre ligne de validation (leçon n°80 — c'est
  // exactement le champ écrit sur le disque et jamais relu qui a mordu en T13).
  for (const [clef, poser] of [
    ['fill', (v: boolean) => (selFill = v)],
    ['ants', (v: boolean) => (selAnts = v)],
  ] as Array<[string, (v: boolean) => void]>) {
    const v = o[clef]
    if (typeof v === 'boolean') poser(v)
    else if (v !== undefined) {
      console.warn(`[encre] réglage de sélection « ${clef} » invalide (${String(v)}) — valeur d'usine`)
    }
  }
}

// ————————————— sélection par ATTRIBUT : « Select > Same » (T6) —————————————

/** Les trois axes de « Select > Same ». Donnée et non `switch`, pour la même
 * raison que `SEL_MODES` : un quatrième axe (même opacité, même ordre…) ne doit
 * pas obliger à retrouver trois endroits. */
const ATTRS_MEME = {
  couleur: 'Même couleur',
  brosse: 'Même brosse',
  calque: 'Même calque',
} as const
type AttrMeme = keyof typeof ATTRS_MEME

/**
 * SEUIL FIN de « Même couleur », en % de la MÊME métrique que l'Automatic.
 *
 * 2 % couvre les deux seules sources d'écart entre deux traits que l'œil dit
 * « de la même couleur » : l'arrondi hexadécimal du sélecteur (≤ 0,4 %) et la
 * quantification à 5 bits par canal de la dynamique de couleur (vague 5, T9 —
 * ≤ 3,5 % au pire, donc VOLONTAIREMENT hors du seuil : un trait jitteré n'est
 * pas « la même couleur », il en est une variation, et c'est l'Automatic à
 * seuil réglable qui est fait pour les rassembler). La paire de pastilles la
 * plus proche de la palette est à 21,5 % : aucune confusion possible.
 */
const MEME_COULEUR_PCT = 2

/**
 * Champs de `BrushOptions` EXCLUS de la signature de brosse, chacun avec sa
 * raison — c'est la seule liste tenue à la main, et elle est prise par le bon
 * bout (leçon n°79 : on dérive de la STRUCTURE, donc un champ de brosse NEUF
 * entre AUTOMATIQUEMENT dans la signature ; seul ce qui n'est pas de la brosse
 * doit être nommé).
 *
 *  - `detail`, `radiusScale`, `minRadius` : réglés au RENDU par `tessOptionsFor`
 *    (LOD, verrou d'épaisseur) — deux traits identiques dessinés à deux zooms
 *    en diffèrent ;
 *  - `capStart`, `capEnd`, `bakedRadius`, `cutStartDir`, `cutEndDir` : posés par
 *    la DÉCOUPE — sans cette exclusion, deux morceaux d'un même trait n'auraient
 *    pas la même brosse. Les deux plans de coupe sont dans la liste pour
 *    exactement la raison qui y met les embouts, et leur oubli se serait payé
 *    deux fois : « Même brosse » séparerait les deux moitiés d'une coupure, et
 *    ⌘J refuserait de les recoller (`paireAJoindre` compare ces signatures).
 */
const BROSSE_HORS_SIGNATURE = new Set([
  'detail',
  'radiusScale',
  'minRadius',
  'capStart',
  'capEnd',
  'bakedRadius',
  'cutStartDir',
  'cutEndDir',
])
/** Mémo par objet `brush` (identité), donc libéré avec le trait. */
const brosseSigCache = new WeakMap<BrushOptions, string>()
/**
 * Signature de brosse d'un trait : son profil GÉOMÉTRIQUE plus son OPACITÉ.
 *
 * L'opacité en fait partie et l'infobulle le dit : dans ce projet elle est un
 * réglage DE BROSSE (`defOpacity` par brosse, curseur de la sidebar), pas une
 * propriété de calque. Un surligneur à 45 % et le même à 20 % sont deux
 * réglages différents, et les confondre ferait entrer dans « même brosse » des
 * traits que rien ne rend semblables à l'œil.
 */
function brosseSignature(s: StrokeRec): string {
  let sig = brosseSigCache.get(s.brush)
  if (sig === undefined) {
    const b = s.brush as unknown as Record<string, unknown>
    const parts: string[] = []
    // Clés TRIÉES : l'ordre d'insertion d'un objet littéral n'est pas un
    // contrat, et deux constructeurs de brosse pourraient l'écrire autrement.
    for (const k of Object.keys(b).sort()) {
      // `undefined` sauté : un champ optionnel ABSENT et le même posé à
      // `undefined` sont le même réglage, et `Object.keys` ne les distingue pas
      // du reste.
      if (BROSSE_HORS_SIGNATURE.has(k) || b[k] === undefined) continue
      parts.push(`${k}=${String(b[k])}`)
    }
    sig = parts.join('|')
    brosseSigCache.set(s.brush, sig)
  }
  return `${sig}|α=${s.alpha}`
}

/**
 * SÉLECTION PAR ATTRIBUT — la sélection courante sert de RÉFÉRENCE, le document
 * rend tout ce qui lui ressemble sur l'axe demandé.
 *
 * Trois décisions, écrites parce qu'elles ne se devinent pas :
 *
 *  1. **les références se lisent AVANT `clearSelection`** — même ordre que
 *     `selectAt` et `autoPoser`. Une découpe EN ATTENTE y participe par son
 *     trait PARENT : l'attribut d'un tronçon est celui de son trait ;
 *  2. **le résultat est fait de traits ENTIERS**, donc les découpes en attente
 *     sont ABANDONNÉES (rien n'avait muté, il n'y a rien à annuler). Une
 *     sélection par attribut ne connaît aucune géométrie : elle ne peut pas
 *     dire « la moitié de ce trait a la même couleur » ;
 *  3. **les GOMMES ne suivent que « Même calque »**. C'est la leçon n°53 lue
 *     dans les deux sens : une gomme est une composante du dessin, donc elle
 *     appartient au CONTENU d'un calque et doit voyager avec lui ; mais elle
 *     n'a ni couleur ni brosse visibles, donc rien à quoi comparer. Divergence
 *     à connaître : déplacer une sélection « même couleur » laisse les gommes
 *     en place (elle ne transporte pas un calque, elle transporte de l'encre).
 */
function selectionnerMeme(attr: AttrMeme): void {
  if (!hasSelection()) return
  const refs: StrokeRec[] = []
  for (const s of selected) if (!s.deleted) refs.push(s)
  for (const id of pendingSplits.keys()) {
    const p = strokes[id]
    if (p && !p.deleted) refs.push(p)
  }
  if (refs.length === 0) return
  // Valeurs de référence DÉDUPLIQUÉES : le balayage compare ensuite chaque
  // candidat à une poignée de valeurs, pas à des milliers de traits.
  const couleurs: [number, number, number][] = []
  const vues = new Set<string>()
  const sigs = new Set<string>()
  const calques = new Set<number>()
  for (const s of refs) {
    if (!vues.has(s.color)) {
      vues.add(s.color)
      couleurs.push(rgbDe(s.color))
    }
    sigs.add(brosseSignature(s))
    calques.add(s.layerId)
  }
  clearSelection()
  const avecGommes = attr === 'calque'
  for (const s of strokes) {
    if (!dansPorteeVisible(s)) continue
    if (s.erase && !avecGommes) continue
    let pris = false
    if (attr === 'calque') pris = calques.has(s.layerId)
    else if (attr === 'brosse') pris = sigs.has(brosseSignature(s))
    else {
      const c = rgbDe(s.color)
      for (const r of couleurs) {
        if (distanceRgb(r, c) <= MEME_COULEUR_PCT) {
          pris = true
          break
        }
      }
    }
    if (pris) tintSelected(s)
  }
  selOriginal.clear()
  for (const s of selected) selOriginal.set(s.id, snapshotGeom(s))
  syncSelectionBar()
  camera.dirty = true
  // Le succès se DIT : le nombre est la seule chose qui distingue « ça a pris
  // 42 traits » de « ça n'a rien fait » quand les 42 étaient déjà à l'écran
  // (leçon n°64). Le compte inclut les gommes prises par « Même calque »,
  // invisibles par nature — d'où la mention.
  const gommes = avecGommes ? [...selected].filter((s) => s.erase).length : 0
  toast(
    `${ATTRS_MEME[attr]} — ${nTraits(selected.size)}` +
      (gommes > 0 ? ` (dont ${gommes} bande${gommes > 1 ? 's' : ''} de gomme)` : ''),
  )
}

// ————————————————— chemin de sélection OUVERT (T5) —————————————————

/**
 * Le chemin en px ÉCRAN, dans le repère de CETTE frame.
 *
 * Une conversion par usage, jamais un cache : entre deux gestes la caméra a pu
 * bouger, et un tableau d'écran mémorisé serait faux dès le premier pan (c'est
 * précisément pourquoi le chemin vit en monde). Appelée deux fois par geste au
 * plus — à la reprise et à l'application —, jamais par frame.
 */
function cheminVersEcran(w: number[]): number[] {
  const out = new Array<number>(w.length)
  for (let i = 0; i < w.length; i += 2) {
    out[i] = camera.worldToScreenX(w[i]!, w[i + 1]!)
    out[i + 1] = camera.worldToScreenY(w[i]!, w[i + 1]!)
  }
  return out
}

/**
 * Applique un chemin (sélection) et décide s'il RESTE ouvert.
 *
 * L'ORDRE est le mécanisme, pas un détail : `selectByLasso` commence par
 * `clearSelection`, qui referme le chemin — on repose donc `chemin` APRÈS
 * l'appel. C'est ce qui évite un drapeau « ne referme pas cette fois-ci »,
 * c'est-à-dire une seconde vérité sur qui a le droit de nettoyer quoi.
 *
 * Sous trois sommets il n'y a pas de polygone : on ne sélectionne rien (et la
 * sélection précédente tombe), mais le chemin, lui, vit — c'est l'état normal
 * d'un polygonal à un ou deux taps.
 *
 * Le tableau `w` reçu est TOUJOURS neuf (jamais muté en place) : le mémo de
 * tracé compare le chemin par identité, comme la frontière (cf. le garde de
 * `selectByLasso`). Une extension alloue donc un tableau — un par tap ou par
 * segment, c'est-à-dire par événement discret, jamais par frame.
 */
function appliquerChemin(w: number[], ouvert: boolean): void {
  if (w.length >= 6) selectByLasso(cheminVersEcran(w))
  else clearSelection()
  setChemin(ouvert ? w : null)
  camera.dirty = true
}

/** Distance ÉCRAN de la pointe à un sommet du chemin (monde → écran une fois,
 * deux soustractions) — le seul calcul du survol. */
function distanceAuNoeud(w: number[], i: number, px: number, py: number): number {
  const sx = camera.worldToScreenX(w[i]!, w[i + 1]!)
  const sy = camera.worldToScreenY(w[i]!, w[i + 1]!)
  return Math.hypot(px - sx, py - sy)
}

/**
 * FERMETURE du chemin — tap sur le nœud de départ, ou ⏎.
 *
 * Elle ne re-sélectionne RIEN, et c'est un invariant qui se tient : toute
 * mutation du chemin passe par `appliquerChemin`, donc la sélection est déjà
 * exactement celle du chemin. Fermer ne fait que retirer l'état « ouvert » —
 * les nœuds s'éteignent, la boîte reprend toute la surface, les taps rendent la
 * main au clic de la T3.
 *
 * Le succès se DIT (leçon n°64) : refermer est un geste structurel dont l'effet
 * visible — deux petits ronds qui disparaissent — est trop discret pour valoir
 * confirmation, et ⏎ n'a aucun effet visible propre.
 */
/**
 * LE CHEMIN OUVERT NE SURVIT PAS À UN DÉPILAGE (cas 16/17 de
 * `banc:gestes-interrompus`, épinglés depuis leur écriture).
 *
 * `clearSelection` annonce ⌘Z parmi les sorties du chemin ouvert de la T5
 * (« Échap, changement d'outil, ⌘Z, clic dans le vide, opération de calque »),
 * et aucune des deux portes d'undo ne l'empruntait : 49 sommets survivaient au
 * trait qu'on venait de défaire, avec leurs nœuds à l'écran et leur frontière.
 * Un état qui reste sans son sujet affirme quelque chose de faux (leçon n°51).
 *
 * ⚠️ CE N'EST PAS `fermerChemin`, et c'est délibéré : celui-là est le GESTE de
 * fermeture, il toaste « Sélection fermée — N traits ». Sur un ⌘Z, ce toast
 * serait un mensonge (personne n'a fermé quoi que ce soit) et un bruit. On
 * ABANDONNE le chemin, on ne le ferme pas.
 *
 * Appelée par les DEUX portes qui dépilent — `shellHooks.onUndo`/`onRedo` (barre,
 * QuickMenu, taps 2 et 3 doigts) et le ⌘Z du clavier — parce qu'il y en a deux
 * et qu'en corriger une seule est la leçon n°105. Elle est appelée APRÈS les
 * verrous de geste : un dépilage REFUSÉ ne doit rien abandonner.
 */
function abandonnerCheminOuvert(): void {
  if (chemin === null) return
  setChemin(null)
  camera.dirty = true
}

function fermerChemin(): void {
  const ch = chemin
  if (ch === null) return
  setChemin(null)
  camera.dirty = true
  toast(
    ch.length >= 6
      ? `Sélection fermée — ${selected.size + pendingSplits.size} traits`
      : 'Chemin abandonné : il faut au moins trois sommets',
  )
}

/**
 * Un TAP avec l'outil de sélection en mode lasso. Trois lectures possibles,
 * dans cet ordre, et l'ordre EST la règle :
 *
 * 1. sur le nœud de DÉPART d'un chemin d'au moins trois sommets → on ferme.
 *    Vrai dans TOUS les modes : quel que soit le geste qui a ouvert le chemin,
 *    on le referme là où il a commencé ;
 * 2. en mode POLYGONAL → on pose un sommet (le premier tap ouvre le chemin) ;
 * 3. sinon → le clic de la T3, entier et sans condition. C'est ce que le mode
 *    achète : hors Polygonal, un tap désigne toujours le trait qu'il vise.
 */
function finirTapDeSelection(): void {
  const ch = chemin
  if (ch !== null && ch.length >= 6 && distanceAuNoeud(ch, 0, lassoDownX, lassoDownY) <= NODE_TOL_PX) {
    fermerChemin()
    return
  }
  if (lassoMode === 'polygonal') {
    const [wx, wy] = camera.screenToWorld(lassoDownX, lassoDownY)
    appliquerChemin(ch === null ? [wx, wy] : [...ch, wx, wy], true)
    // Le premier sommet ouvre un ÉTAT : il se dit, avec ses deux sorties. Les
    // suivants se voient (les nœuds, la frontière) et n'ont plus rien à
    // annoncer — un message par tap serait du bruit sur un geste répété.
    if (ch === null) {
      toast('Chemin ouvert : tape pour poser des sommets, le premier nœud ou ⏎ ferme, Échap annule')
    }
    return
  }
  if (selectAt(lassoDownX, lassoDownY, lassoBehind) === 'vide') toast('Rien ici — sélection vidée')
}

/** Ajoute un trait à la sélection et le teinte (jamais une gomme : invisible
 * par nature, mais elle fait bien partie de la sélection — leçon n°53). */
function tintSelected(s: StrokeRec): void {
  selected.add(s)
  if (s.erase) return
  // COLOR FILL éteint (T8) : la sélection se montre par sa seule frontière, le
  // trait garde sa couleur. Sortie AVANT `selectionTint`, donc rien n'est
  // calculé ni mis en cache pour une teinte qu'on ne posera pas.
  if (!selFill) return
  // SEUL site qui pose la teinte, en regard des DEUX seuls qui la retirent :
  // `untintSelected` (par où passent `clearSelection`, l'Automatic et les
  // booléens) et `removeStroke`, qui l'éteint sans repeindre au point de SORTIE
  // du trait — celui-là quitte le rendu de toute façon.
  s.selTint = selectionTint(s.color)
  repaintStroke(s)
}

/**
 * Retire UN trait de la sélection, et éteint sa teinte. Le pendant exact de
 * `tintSelected` — même symétrie que `beginPreviewSplit`/`restorePreviewParent`.
 *
 * Il existe depuis que l'Automatic (T6) et les booléens (T7) retirent au trait
 * près : avant eux, sortir de la sélection ne se faisait qu'en bloc. Écrit
 * comme fonction plutôt que recopié dans `clearSelection`, pour que la teinte
 * garde UN poseur et UN retireur — c'est cette symétrie-là qui a permis de
 * prouver que `selTint` ne peut pas survivre à `selected` (leçon n°49).
 *
 * Sortie sur `delete` : un trait qui n'était pas sélectionné ne se repeint pas.
 * Sans cette garde, l'Automatic aurait repeint des traits intacts à chaque cran
 * de seuil descendant — du travail par événement, sur un chemin de geste.
 */
function untintSelected(s: StrokeRec): void {
  if (!selected.delete(s)) return
  if (s.erase) return
  // La teinte tombe AVANT la repeinte : `repaintStroke` lit `selTint`, et une
  // recuisson de LOD qui passerait entre les deux relirait la teinte.
  s.selTint = null
  repaintStroke(s)
}

// ————————————————— découpe DIFFÉRÉE du lasso (point 7) —————————————————

/**
 * Arme l'APERÇU d'une découpe en attente : le trait parent n'est ni modifié ni
 * supprimé, mais il quitte le champ de chunks et se fait remplacer à l'écran
 * par un mesh PAR TRONÇON — intérieurs à la teinte de sélection (alpha 0,55,
 * l'équivalent en mesh du `recolor(…, alpha × 0,45)` d'un chunk), extérieurs à
 * pleine couleur. Tous ces tronçons sont aplatis ENSEMBLE (un conteneur, un
 * AlphaFilter, cf. `PreviewSplitView`), donc l'écran montre le même trait
 * qu'avant, teinté par morceaux, pour un document strictement intact.
 *
 * Mécanisme repris de `beginSelectionDrag` (leçon n°47) : ce qui existe déjà ne
 * doit JAMAIS transiter par la file de montage, dont le fondu de naissance
 * redémarrerait — l'aperçu clignoterait ou resterait invisible.
 *
 * Renvoie `false` si le trait n'a finalement PAS d'aperçu exploitable :
 * l'appelant le sélectionne alors ENTIER, comme le faisait la découpe
 * immédiate quand `splitStroke` ne produisait aucun morceau.
 */
function beginPreviewSplit(s: StrokeRec, runs: ClipRun[]): boolean {
  // Ré-entrance : `previewSplits.set` écraserait un conteneur sans le détruire
  // → meshes orphelins visibles à jamais (trou (b) de la leçon n°49, qui a déjà
  // mordu trois fois). L'invariant tient — `selectByLasso` commence par
  // `clearSelection` — mais un invariant implicite sur ce mécanisme-là ne se
  // laisse pas au hasard.
  // (`pendingSplits` aussi bien que le drapeau : une GOMME à cheval est en
  // attente sans jamais lever `previewSplit`, cf. plus bas.)
  if (s.previewSplit || pendingSplits.has(s.id)) return true
  // Bornes locales des tronçons INTÉRIEURS (mêmes formules qu'`addStroke` pour
  // un morceau : min/max des points, marge `brush.size`) — la boîte de
  // transform cadre ce qui sera réellement pris. Calculées AVANT toute sortie
  // anticipée : une gomme à cheval n'a pas d'aperçu mais compte dans la boîte,
  // exactement comme ses morceaux comptaient après une découpe immédiate.
  let lx0 = Infinity
  let ly0 = Infinity
  let lx1 = -Infinity
  let ly1 = -Infinity
  for (const r of runs) {
    // MÊME seuil que `splitStroke` (`pts.length < 6` : 6 floats = 2 points, le
    // minimum pour un morceau qui a une longueur). Sans lui, un tronçon compté
    // dans la boîte mais jamais matérialisé la ferait SAUTER à l'instant où
    // l'utilisateur la saisit. `clipBakedByPoly` ne rend aujourd'hui que des
    // suites ≥ 2 points, donc le cas est hors d'atteinte : c'est la PARITÉ des
    // deux seuils qu'on rend explicite, pas un symptôme observé.
    if (!r.inside || r.points.length < 6) continue
    for (let i = 0; i < r.points.length; i += 3) {
      const x = r.points[i]!
      const y = r.points[i + 1]!
      if (x < lx0) lx0 = x
      if (x > lx1) lx1 = x
      if (y < ly0) ly0 = y
      if (y > ly1) ly1 = y
    }
  }
  if (lx0 > lx1) return false // aucun tronçon intérieur : rien à découper
  const m = s.brush.size
  pendingSplits.set(s.id, runs)
  pendingInsideBox.set(s.id, [lx0 - m, ly0 - m, lx1 + m, ly1 + m])
  // GOMME PIXEL : aucun aperçu. Son effet passe par le depth buffer du CHAMP —
  // l'en sortir ferait REVENIR l'encre qu'elle efface, et l'écran ne serait
  // plus celui d'avant (leçon n°53 : invisible ≠ hors-jeu, mais on ne la
  // teinte ni ne la démonte). Elle reste ENTIÈRE et intacte, et se découpera
  // avec le reste à la matérialisation — `previewSplit` reste donc FAUX pour
  // elle : son trou doit continuer d'être cuit dans les tuiles comme dans les
  // chunks (c'est le drapeau qui l'en exclurait).
  if (s.erase) return true
  const host = buildPreviewHost(s, runs)
  if (!host) {
    // rien de tessellable : on ne touche à RIEN (le trait reste tel quel)
    pendingSplits.delete(s.id)
    pendingInsideBox.delete(s.id)
    return false
  }
  // Le parent ne quitte le champ qu'UNE FOIS ses tronçons en place (même
  // précaution qu'au début d'un déplacement : jamais de trait sans rendu).
  previewSplits.set(s.id, { host, zoom: camera.zoom })
  s.previewSplit = true
  s.epoch = epoch
  unmountStroke(s)
  const mi = mounted.indexOf(s)
  if (mi >= 0) mounted.splice(mi, 1)
  if (useChunks) stack.fieldFor(s.layerId, s.nd ?? 0).remove(s.id)
  // Le champ lointain doit oublier le parent ENTIER, sinon la tuile le repeint
  // à pleine couleur SOUS son propre aperçu et la sélection ne se voit plus
  // (`TileField.appendStroke` écarte `previewSplit`). Même symétrie que
  // `removeStroke`/`restoreStroke`, qui invalident tous les deux.
  tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
  layoutPreviewOf(s, host)
  camera.dirty = true
  return true
}

/** Construit le conteneur d'aperçu d'un trait : un mesh par tronçon, UN SEUL
 * AlphaFilter posé sur le conteneur. Null si rien n'est tessellable. */
function buildPreviewHost(s: StrokeRec, runs: ClipRun[]): Container | null {
  const base = { ...tessOptionsFor(s), bakedRadius: true }
  const host = new Container()
  host.zIndex = s.order
  // COLOR FILL éteint (T8) : les tronçons intérieurs gardent la couleur de
  // l'ENCRE, exactement comme `tintSelected` sort avant `selectionTint`. Même
  // état, même règle — deux chemins de teinte qui lisent des choses différentes,
  // c'est une capture qui sort en bleu pendant que le réglage dit le contraire
  // (`teinteSelectionCapture` éteint `selFill` puis fait reconstruire ICI).
  const teinte = selFill ? selectionTint(s.color) : s.color
  for (const r of runs) {
    // Mêmes options que celles qu'un morceau matérialisé recevra (`splitStroke`
    // → `bakedBrush` + embouts de coupure, puis `tessOptionsFor`) : l'aperçu et
    // le résultat sont la même géométrie au demi-ulp près — le morceau réel
    // rebase ses points sur SON premier point en Float32, ce qui déplace
    // l'arrondi, et son détail LOD est celui du même `tessOptionsFor`.
    //
    // Plans de coupe posés ET retirés à l'identique de `splitStroke` — c'est la
    // condition de la promesse ci-dessus : un aperçu qui garderait le plan du
    // parent (ou n'aurait pas celui du ruban) montrerait un bout que la
    // matérialisation ne rendrait pas.
    const plans =
      r.dirStart !== undefined ||
      r.dirEnd !== undefined ||
      base.cutStartDir !== undefined ||
      base.cutEndDir !== undefined
    const opts: BrushOptions =
      r.capStart && r.capEnd && !plans
        ? base
        : {
            ...base,
            capStart: r.capStart,
            capEnd: r.capEnd,
            cutStartDir: r.dirStart,
            cutEndDir: r.dirEnd,
          }
    const geo = tessellateStroke(r.points, opts)
    if (geo.indexCount === 0) continue
    // Teinte de sélection portée par la COULEUR du tronçon, exactement comme
    // celle que `tintSelected` posera sur le morceau matérialisé : l'aperçu et
    // le résultat sont désormais la même couleur, là où le chemin mesh (0,55
    // d'alpha) et le chemin chunk (alpha × 0,45) étaient deux implémentations
    // de la même règle qui divergeaient au pixel (42 240 px différents sur
    // 44 800 à ×6 sur un surligneur — leçon n°60). Bénéfice de bord : plus
    // d'`alpha` posé PAR MESH dans un conteneur filtré, qui défaisait ce que
    // le filtre garantit (l'aplatissement à plat, cf. `alphaFilterFor`).
    const mesh = meshFromGeo(geo, r.inside ? teinte : s.color, s.order, s, Chunk.depthFor(s.order))
    host.addChild(mesh)
  }
  if (host.children.length === 0) {
    host.destroy()
    return null
  }
  // UN SEUL filtre, sur le trait ENTIER (cf. `PreviewSplitView`) : les tronçons
  // sont aplatis ensemble avant composition, comme le mesh unique du parent
  // l'était. Bénéfice de bord : une passe de filtre par trait, pas par tronçon.
  if (s.alpha < 1) host.filters = [alphaFilterFor(s.alpha)]
  stack.meshHostFor(s.layerId).addChild(host)
  return host
}

/** Défait l'aperçu d'un trait (meshes détruits, drapeau éteint, découpe en
 * attente oubliée) SANS toucher au champ ni au document. */
function endPreviewSplit(s: StrokeRec): void {
  pendingSplits.delete(s.id)
  pendingInsideBox.delete(s.id)
  s.previewSplit = false
  const v = previewSplits.get(s.id)
  if (!v) return
  previewSplits.delete(s.id)
  destroyPreviewHost(v.host)
  camera.dirty = true
}

function destroyPreviewHost(host: Container): void {
  host.removeFromParent()
  // jamais destroy(true) : la texture de couleur est partagée (leçon n°6) —
  // les meshes se détruisent un à un, le conteneur n'en porte aucune.
  for (const m of host.removeChildren()) detruireMeshGrain(m as MeshSimple)
  host.destroy()
}

/** Abandonne une découpe en attente et REMET le parent en état de rendu
 * normal : retour au champ de chunks SANS FONDU (l'encre ne doit pas
 * clignoter — leçon n°47), ou remontage immédiat du mesh en legacy / trait
 * verrouillé. Synchrone à dessein : un second lasso lancé juste après doit
 * retrouver le trait dans `mounted` (le repli legacy y puise ses candidats). */
function restorePreviewParent(s: StrokeRec): void {
  const had = s.previewSplit
  endPreviewSplit(s)
  if (!had || s.deleted) return
  // Le champ lointain doit RÉAPPRENDRE le parent entier, qu'il vient d'exclure
  // (`appendStroke`) : symétrique de l'invalidation de `beginPreviewSplit`,
  // exactement comme `restoreStroke` répond à `removeStroke`.
  tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
  if (useChunks && !s.thicknessLocked) {
    const field = stack.fieldFor(s.layerId, s.nd ?? 0)
    if (!field.has(s.id)) {
      const opts = tessOptionsFor(s)
      const geo = tessellateStroke(s.points, opts)
      if (geo.indexCount > 0) field.add(s, geo, opts.detail ?? 1, false)
    }
    stack.touch(s.layerId)
  } else if (!s.mesh) {
    s.epoch = epoch
    mountStroke(s)
    if (s.mesh) mounted.push(s)
  }
  camera.dirty = true
}

/** Toutes les découpes en attente sont abandonnées (désélection, Échap,
 * changement d'outil ou de calque…) : le document n'a jamais bougé, il n'y a
 * donc rien à annuler. */
function cancelPendingSplits(): void {
  if (pendingSplits.size === 0) return
  for (const id of [...pendingSplits.keys()]) restorePreviewParent(strokes[id]!)
}

/**
 * MATÉRIALISE les découpes en attente : c'est ici, et seulement ici, que le
 * document change. Appelée EN PREMIER par tout geste qui mute la sélection
 * (déplacer, transformer, copier/couper, supprimer). Les morceaux intérieurs
 * entrent dans `selected` ; l'op `split` est poussée IMMÉDIATEMENT — le
 * document vient de changer et `persist` écrit sur disque en différé (800 ms) :
 * l'historique ne doit jamais lui être en retard, fût-ce le temps d'un geste
 * (ce projet a déjà perdu un trait de Reda, leçon n°36). Elle sera refondue
 * avec l'op du geste par `pushGestureOp` → `History.mergeTop`, pour que ⌘Z
 * ramène en UN pas l'état d'AVANT le geste (le trait ENTIER, à sa place).
 *
 * Renvoie `true` si quelque chose a réellement été découpé.
 *
 * `forDrag` : les morceaux INTÉRIEURS naissent directement en état de
 * glissement (cf. `splitStroke`) — une tessellation au lieu de deux.
 */
function materializeSelection(forDrag = false): boolean {
  // Reliquat d'un geste précédent : son op est déjà dans la pile, on oublie
  // seulement l'intention de fusion (un pas d'undo ne mélange pas 2 gestes).
  // AVANT la sortie « rien à matérialiser » : sans quoi un ⌘X en plein
  // glissement (dont la découpe a déjà été matérialisée au premier vrai
  // déplacement) faisait refondre le `split` du geste EN COURS avec l'op de
  // collage, puis le lâcher poussait son `move` à part — deux pas d'undo qui
  // se contredisent. Une mutation NOUVELLE clôt toujours l'intention de fusion
  // de la précédente, qu'elle ait ou non quelque chose à découper.
  sealPendingSplitOp()
  if (pendingSplits.size === 0) return false
  // La coupe devient RÉELLE : la frontière a fini son travail. Elle disait « où
  // la coupe passera » ; la garder pendant qu'on déplace les morceaux la
  // laisserait derrière eux, à décrire un état qui n'existe plus.
  selLassoWorld = null
  const groups: { origId: number; pieceIds: number[] }[] = []
  for (const [id, runs] of [...pendingSplits]) {
    const s = strokes[id]!
    if (s.deleted) {
      endPreviewSplit(s)
      continue
    }
    // `splitStroke` monte les morceaux PUIS retire le parent (`removeStroke`
    // → `endPreviewSplit`) : l'aperçu ne tombe qu'une fois remplacé.
    const pieceIds = splitStroke(s, runs, forDrag)
    if (pieceIds.length === 0) {
      // rien n'a été créé → le trait reste ENTIER et rejoint la sélection
      restorePreviewParent(s)
      tintSelected(s)
      continue
    }
    for (let i = 0; i < pieceIds.length; i++) {
      if (runs[i]!.inside) tintSelected(strokes[pieceIds[i]!]!)
    }
    groups.push({ origId: s.id, pieceIds })
  }
  if (groups.length === 0) {
    syncSelectionBar()
    return false
  }
  pendingSplitOp = { type: 'split', groups }
  history.push(pendingSplitOp) // le document a muté : l'historique le sait TOUT DE SUITE
  persist.schedulePending()
  camera.dirty = true
  // géométrie d'origine des morceaux (bouton Réinitialiser) : ils naissent à
  // l'instant, leur état courant EST leur état d'origine
  for (const s of selected) if (!selOriginal.has(s.id)) selOriginal.set(s.id, snapshotGeom(s))
  syncSelectionBar()
  return true
}

/**
 * Pousse l'op d'un geste en la REFONDANT avec la découpe qu'il a matérialisée :
 * un seul pas d'undo. La découpe est DÉJÀ au sommet de la pile (poussée à
 * l'instant de la mutation) ; `mergeTop` la remplace par `batch[split, geste]`,
 * et REFUSE si le sommet a changé (les deux ops restent alors séparées plutôt
 * que de mentir). `batch` s'annule en ordre INVERSE (history.ts) : le geste
 * d'abord (les morceaux reviennent à leur place), la découpe ensuite (les
 * morceaux disparaissent, le trait entier ressuscite) — l'état d'avant.
 *
 * Sûr parce qu'undo/redo sont VERROUILLÉS pendant un geste (`gestureActive`) :
 * rien n'a pu toucher la pile entre la matérialisation et ce lâcher.
 */
function pushGestureOp(op: HistoryOp): void {
  if (pendingSplitOp) {
    const split = pendingSplitOp
    pendingSplitOp = null
    history.mergeTop(split, op)
    return
  }
  history.push(op)
}

/** Le geste s'est terminé sans rien pousser (déplacement nul, transformation
 * identité, copie refusée, Échap en plein glissement…) : la découpe, déjà
 * poussée seule à l'instant où elle a muté le document, RESTE un pas d'undo à
 * elle seule — il n'y a plus qu'à oublier l'intention de fusion. */
function sealPendingSplitOp(): void {
  pendingSplitOp = null
}

/**
 * Interrompt un déplacement de sélection EN COURS : la sélection revient à
 * sa position de départ (décision Reda — un geste interrompu s'annule,
 * comme Procreate), puis le geste meurt. Sans la remise en place, le
 * déplacement partiel restait appliqué SANS op d'historique : impossible à
 * annuler. Le pointerup normal, lui, ne passe pas ici (il pousse l'op move).
 */
function cancelSelectionMove(): void {
  // Cette garde est PORTEUSE DE CORRECTION au-delà de sa logique : appelée
  // depuis `clearSelection`, donc dès `tools.install()`, elle sort avant de
  // lire `moveTotalX/Y` et `persist` (via moveStrokes) — tous déclarés plus
  // bas dans le module. Ne jamais mettre d'accès avant elle (leçon n°11).
  if (!movingSel) return
  finSnapBoite() // guides éteints et candidats libérés (T19)
  if (moveTotalX !== 0 || moveTotalY !== 0) {
    // `false` : les tuiles n'ont pas été invalidées pendant le geste (le
    // pointermove passe false, le pointerup invalide une fois). Le monde
    // revenant exactement à son état d'origine, les invalider ici ne
    // provoquerait qu'une recuisson inutile de la zone.
    moveStrokes(moveIds, -moveTotalX, -moveTotalY, false)
    moveTotalX = 0
    moveTotalY = 0
  }
  // Le geste MEURT avec la sélection : sans ça, `movingSel` restait vrai et
  // les pointermove suivants continuaient d'appliquer `moveIds` (figé au
  // départ) à des traits désélectionnés ou supprimés.
  movingSel = false
  moveStarted = false
  moveIds = []
}

function clearSelection(): void {
  endNudge() // salve de flèches en cours = refermée (traits rendus au champ)
  cancelSelectionMove() // geste interrompu = sélection remise à sa place
  cancelXform() // transform en cours = abandonné (points inchangés, cf. cancelXform)
  endSelectionDrag() // jamais de trait laissé hors chunks
  cancelPendingSplits() // aperçus défaits, parents remis au champ SANS fondu
  finAutoGeste() // seaux de l'Automatic (T6) libérés : ils tiennent tout le document
  // Copie : `untintSelected` retire de `selected` pendant qu'on l'itère.
  for (const s of [...selected]) untintSelected(s)
  selected.clear()
  selOriginal.clear()
  // Le cycle « Select Behind » meurt avec la sélection : Échap, changement
  // d'outil, ⌘Z, clic dans le vide repartent tous du DESSUS de la pile. Sans
  // cette ligne, un ⌘clic après un Échap reprendrait le cycle là où il en
  // était — un état de geste qui survit à sa sortie (leçon n°49). C'est
  // `selectAt` qui repose le mémo, APRÈS son propre appel à cette fonction.
  pileClic = null
  // Le chemin ouvert (T5) meurt avec la sélection, par la MÊME porte que le
  // cycle : Échap, changement d'outil, ⌘Z, clic dans le vide, opération de
  // calque. Une seule sortie à tenir au lieu d'une liste à maintenir (leçon
  // n°49). `appliquerChemin` le repose APRÈS son propre appel à cette
  // fonction — c'est l'ORDRE qui le protège, pas un drapeau de suppression.
  setChemin(null)
  // L'angle de BOÎTE (T17) meurt par la même porte, et pour la même raison : il
  // décrit un cadrage POUR CETTE sélection-là. Le laisser vivre ferait naître la
  // sélection suivante avec un cadre incliné que personne n'a demandé — un état
  // sans cause, dont l'utilisateur ne saurait ni d'où il vient ni comment sortir.
  selBoxAngle = 0
  syncAngleBox()
  selGfx.clear()
  selLassoWorld = null
  clearLassoGfx() // la frontière disparaît AVEC la sélection, pas une frame après
  syncSelectionBar()
}

// ————————————— SNAP DE BOÎTE (vague 6, T19) : construction, correction —————————————

/** Le glissement est fini : plus de candidats, plus de guide allumé. Appelée
 * aux DEUX seuls points où `movingSel` retombe (`cancelSelectionMove` — donc
 * Échap, `clearSelection`, `abortGestures` — et le relâché). */
function finSnapBoite(): void {
  snapBleuX.length = 0
  snapBleuY.length = 0
  snapJauneX.length = 0
  snapJauneY.length = 0
  snapGuideXv = NaN
  snapGuideYv = NaN
  // Le déplacement LIBRE se remet à zéro ICI et nulle part ailleurs : c'est la
  // seule porte que tous les chemins traversent, ouverture comprise
  // (`ouvrirSnapBoite` commence par appeler cette fonction). Le remettre à zéro
  // plus loin, après la garde `if (!b) return`, laisserait le cumul du geste
  // PRÉCÉDENT en place sur une sélection devenue vide — et le premier
  // mouvement suivant vaudrait ce cumul entier.
  moveFreeX = 0
  moveFreeY = 0
}

/** Insertion BORNÉE : on garde les `SNAP_LIGNES_MAX` valeurs les plus proches
 * de `ref`, triées par distance croissante. Le tableau ne grandit jamais
 * au-delà de K, donc le balayage d'un document dense ne fabrique pas une liste
 * grande comme le document — et la comparaison au pire cas courant sort dès la
 * première ligne une fois K atteint. */
function insererLigne(arr: number[], v: number, ref: number): void {
  const d = Math.abs(v - ref)
  if (arr.length >= SNAP_LIGNES_MAX && d >= Math.abs(arr[arr.length - 1]! - ref)) return
  let i = arr.length
  while (i > 0 && Math.abs(arr[i - 1]! - ref) > d) {
    arr[i] = arr[i - 1]!
    i--
  }
  arr[i] = v
  if (arr.length > SNAP_LIGNES_MAX) arr.length = SNAP_LIGNES_MAX
}

/**
 * Construit les lignes d'alignement du glissement qui s'ouvre. UNE requête
 * d'index, bornée au VIEWPORT et à `SNAP_SCAN_MAX` items visités — et une
 * seule fois par geste, pas par frame : pendant un glissement la caméra est
 * gelée (`camera.update` ne tourne pas sous `movingSel`) et les autres traits
 * ne bougent pas, donc les candidats ne peuvent pas changer.
 *
 * Appelée APRÈS `beginSelectionDrag` : la découpe différée y devient réelle, et
 * c'est la bbox des MORCEAUX qu'on veut aligner, pas celle des parents entiers.
 */
function ouvrirSnapBoite(): void {
  finSnapBoite()
  const b = selectionBBoxWorld()
  if (!b) return
  moveBaseX0 = b[0]
  moveBaseY0 = b[1]
  moveBaseX1 = b[2]
  moveBaseY1 = b[3]
  const t0 = performance.now()
  snapRequetes++
  // JAUNE — les repères ABSOLUS : l'origine du monde (les axes du canvas) et le
  // centre de la vue. Deux par axe, jamais évincés par la densité.
  snapJauneX.push(0, camera.x)
  snapJauneY.push(0, camera.y)
  // BLEU — les bords et les centres des autres traits du calque actif.
  const refX = (b[0] + b[2]) / 2
  const refY = (b[1] + b[3]) / 2
  const [vx0, vy0, vx1, vy1] = camera.viewWorldBounds()
  const cur = index.queryStart(vx0, vy0, vx1, vy1, 0)
  let vus = 0
  index.queryStep(cur, SNAP_SCAN_MAX, (id) => {
    const s = strokes[id]!
    // La sélection elle-même n'est pas un repère : elle se déplace AVEC la
    // boîte, s'y aligner serait s'aligner sur soi. La gomme non plus (invisible).
    if (s.deleted || s.erase || selected.has(s) || s.layerId !== stack.activeId) return
    vus++
    insererLigne(snapBleuX, s.wx0, refX)
    insererLigne(snapBleuX, (s.wx0 + s.wx1) / 2, refX)
    insererLigne(snapBleuX, s.wx1, refX)
    insererLigne(snapBleuY, s.wy0, refY)
    insererLigne(snapBleuY, (s.wy0 + s.wy1) / 2, refY)
    insererLigne(snapBleuY, s.wy1, refY)
  })
  snapScanItems = vus
  snapScanMs = performance.now() - t0
}

/** La correction d'accrochage sur UN axe : la plus petite distance, sous `tol`,
 * entre l'une des trois positions de la boîte (bord, centre, bord) et l'une des
 * lignes candidates. Les JAUNES passent d'abord, donc elles gagnent les ex
 * æquo — un repère absolu prime sur un voisin qui se trouve là. Écrit la ligne
 * gagnante dans `snapGagnantV/J` (NaN = aucune) : pas de tuple, donc pas
 * d'allocation par frame de glissement. */
function corrigerAxe(bleu: number[], jaune: number[], p0: number, pc: number, p1: number, tol: number): number {
  snapGagnantV = NaN
  snapGagnantJ = false
  let best = tol
  let corr = 0
  for (let src = 0; src < 2; src++) {
    const arr = src === 0 ? jaune : bleu
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i]!
      for (let k = 0; k < 3; k++) {
        const d = v - (k === 0 ? p0 : k === 1 ? pc : p1)
        const a = d < 0 ? -d : d
        if (a < best) {
          best = a
          corr = d
          snapGagnantV = v
          snapGagnantJ = src === 0
        }
      }
    }
  }
  return corr
}

/**
 * Le déplacement de CETTE frame, corrigé par l'accrochage. Écrit `snapDX/DY`.
 *
 * Le libre et l'appliqué sont tenus séparément : la pose visée est
 * `base + libre + correction`, et ce qu'on rend est l'écart avec ce qui a DÉJÀ
 * été appliqué (`moveTotal`). C'est ce qui fait qu'un décrochage rend la boîte
 * exactement à la pointe, sans dérive accumulée — et que `moveTotal` reste la
 * vérité de l'undo.
 *
 * ⌥ MAINTENU suspend l'accrochage. Il est lu sur l'ÉVÉNEMENT, comme ⇧/⌥ du
 * marquee (T4) : ⌥ au POSÉ est la pipette, mais un glissement de boîte déjà
 * commencé lève `movingSel`, donc `gestureActive()` est vrai et la loupe ne
 * s'arme pas — la touche est libre PENDANT le geste. Divergence écrite.
 */
function corrigerSnapBoite(dx: number, dy: number, alt: boolean): void {
  moveFreeX += dx
  moveFreeY += dy
  let cx = 0
  let cy = 0
  if (alt) {
    snapGuideXv = NaN
    snapGuideYv = NaN
  } else {
    const tol = SNAP_BOITE_PX / camera.zoom
    const x0 = moveBaseX0 + moveFreeX
    const x1 = moveBaseX1 + moveFreeX
    cx = corrigerAxe(snapBleuX, snapJauneX, x0, (x0 + x1) / 2, x1, tol)
    snapGuideXv = snapGagnantV
    snapGuideXj = snapGagnantJ
    const y0 = moveBaseY0 + moveFreeY
    const y1 = moveBaseY1 + moveFreeY
    cy = corrigerAxe(snapBleuY, snapJauneY, y0, (y0 + y1) / 2, y1, tol)
    snapGuideYv = snapGagnantV
    snapGuideYj = snapGagnantJ
  }
  snapDX = moveFreeX + cx - moveTotalX
  snapDY = moveFreeY + cy - moveTotalY
}

/**
 * L'AIMANT DE ROTATION (T19) — l'angle « colle » aux multiples de 15°.
 *
 * Distinct des crans de ⇧ (3E), qui QUANTIFIENT : ici l'angle reste continu et
 * ne se laisse attirer qu'à ±1,5° d'un multiple, avec échappement à ±3°. Sans
 * l'hystérésis, l'angle vibrerait entre collé et libre pile au bord du seuil —
 * un aimant qui claque au lieu de tenir.
 */
function aimanterAngle(ang: number): number {
  if (xRotCran !== null) {
    const e = ang - xRotCran
    if ((e < 0 ? -e : e) <= ROT_AIMANT_SORTIE) return xRotCran
    xRotCran = null
  }
  const cran = Math.round(ang / CRAN_15) * CRAN_15
  const d = ang - cran
  if ((d < 0 ? -d : d) <= ROT_AIMANT_ENTREE) {
    xRotCran = cran
    return cran
  }
  return ang
}

/**
 * Début d'un déplacement de sélection : les traits sélectionnés QUITTENT
 * le champ de chunks et prennent un mesh individuel, qui suit la pointe
 * par un simple transform (layoutStroke). Sinon, `moveStrokes` les
 * retirait/réinsérait dans leur chunk à CHAQUE pointermove, et le fondu
 * de naissance repartait de zéro à chaque frame : l'encre restait
 * invisible pendant tout le geste (« la sélection est vide » — mesuré :
 * pixel = papier à chaque étape du drag).
 */
function beginSelectionDrag(): void {
  // Un geste qui DÉPLACE (ou transforme) exige que la découpe soit réelle :
  // c'est le premier des quatre points de matérialisation. AVANT la sortie
  // legacy — sans quoi le repli n'aurait jamais de morceaux.
  //
  // N'est plus appelée au POSÉ : ses deux appelants (premier vrai déplacement,
  // première poignée non identitaire) attendent que le geste ait réellement
  // bougé. Un clic ne découpe donc rien, et le `pointerdown` ne paie rien.
  // `true` : les morceaux intérieurs naissent en état de glissement, la boucle
  // ci-dessous n'a plus qu'à les sauter (`s.dragging` → `continue`).
  materializeSelection(true)
  if (!useChunks) return // legacy : déjà des meshes individuels
  // Grosse sélection : tessellation GROSSIÈRE (détail 1) le temps du geste —
  // même compromis que le montage en surcharge (« couvrir vite, la recuisson
  // LOD raffine »). Le coût de départ/fin reste O(sélection) : c'est la
  // limite connue de ce chemin, mesurée et consignée.
  const coarse = selected.size > 64
  for (const s of selected) {
    if (s.dragging || s.thicknessLocked) continue // verrouillé = déjà un mesh
    // LA LOUPE CÈDE LA PLACE AU GESTE. Un trait qui glisse voit son `originX`
    // réécrit à la fin du geste : son ancre de loupe, elle, est figée — les deux
    // ne parleraient plus du même point, et le morceau atterrirait à des
    // millions de px de la pointe. Rendue ICI, avant que `dragging` ne soit
    // posé, elle sera reprise à la frame suivante si le zoom l'exige encore.
    retirerLoupe(s, false)
    /**
     * GOMME PIXEL : un mesh de MASQUE, qui emporte le trou avec la bande.
     *
     * « Je veux que l'encre masquée reste masquée pendant le déplacement »
     * (Reda, gate manuel du 2026-08-02) — avant cette tranche, la bande sortait
     * du champ SANS rien, donc sans son trou : toute l'encre qu'elle masquait
     * réapparaissait le temps du geste.
     *
     * Le mesh ne peint rien (`masque`) et grave `depthFor(order)` dans un
     * conteneur rendu AVANT le champ du calque : c'est le chemin EXACT de
     * l'aperçu de gomme vive (`liveEraseMesh`, index 0 du root), et c'est aussi
     * ce que la bande fait une fois cuite (couleur nulle à `ERASE_Z`). Sa
     * profondeur étant celle de son `order`, elle n'entame que les traits plus
     * anciens qu'elle — jamais ceux posés après.
     */
    if (s.erase) {
      if (!s.mesh) {
        const opts = tessOptionsFor(s)
        const geo = tessellateStroke(s.points, coarse ? { ...opts, detail: 1 } : opts)
        // Géométrie inexploitable : on retombe sur le comportement d'avant la
        // tranche (bande sortie du champ, sans mesh) plutôt que de la laisser
        // au champ à son ANCIENNE position pendant que l'encre s'en va.
        if (geo.indexCount > 0) {
          // Le drapeau AVANT la porte : c'est lui, et lui seul, qui lui dit de
          // faire un masque (couleur éteinte, profondeur gravée, conteneur
          // pré-champ). Aucune décision de rendu ne se prend ici.
          s.dragging = true
          poserMeshDeTrait(s, geo)
          mounted.push(s)
        }
      }
      s.epoch = epoch
      s.dragging = true
      stack.fieldFor(s.layerId, s.nd ?? 0).remove(s.id)
      continue
    }
    // On ne sort le trait du champ QU'UNE FOIS son mesh en place : sinon un
    // trait sans géométrie exploitable resterait « dragging », hors chunks et
    // sans mesh — invisible pour de bon.
    if (!s.mesh) {
      const opts = tessOptionsFor(s)
      const geo = tessellateStroke(s.points, coarse ? { ...opts, detail: 1 } : opts)
      if (geo.indexCount === 0) continue
      // Le trait déplacé sort du champ, donc du depth buffer où les gommes
      // creusent leur trou : sans profondeur il réapparaissait ENTIER le temps
      // du geste. La porte la lui donne parce que `dragging` est posé AVANT
      // elle — après le `continue` ci-dessus, donc un trait sans géométrie
      // exploitable reste au champ exactement comme avant.
      s.dragging = true
      poserMeshDeTrait(s, geo)
      mounted.push(s)
    }
    s.epoch = epoch
    s.dragging = true
    stack.fieldFor(s.layerId, s.nd ?? 0).remove(s.id)
  }
  camera.dirty = true
}

/** Fin du déplacement : retour au champ de chunks SANS fondu (l'encre ne
 * doit pas clignoter au lâcher), puis le mesh temporaire est libéré. */
function endSelectionDrag(): void {
  if (!useChunks) return
  let any = false
  const coarse = selected.size > 64
  for (const s of selected) {
    if (!s.dragging) continue
    any = true
    s.dragging = false
    if (s.deleted) {
      unmountStroke(s)
      continue
    }
    const field = stack.fieldFor(s.layerId, s.nd ?? 0)
    if (!field.has(s.id)) {
      const opts = tessOptionsFor(s)
      const detail = coarse ? 1 : (opts.detail ?? 1)
      const geo = tessellateStroke(s.points, coarse ? { ...opts, detail: 1 } : opts)
      if (geo.indexCount > 0) field.add(s, geo, detail, false)
    }
    // la sélection reste teintée — sauf la gomme, invisible par nature. Le
    // `field.add` ci-dessus a déjà cuit la teinte (il lit `selTint`) ; cette
    // repeinte couvre le trait qui était DÉJÀ dans le champ.
    repaintStroke(s)
    unmountStroke(s)
    stack.touch(s.layerId)
  }
  // appelée aussi par clearSelection (changement d'outil, Échap…) : ne rien
  // salir quand il n'y avait pas de déplacement en cours
  if (!any) return
  // purge en UNE passe : un indexOf par trait coûtait O(sélection × montés)
  mounted = mounted.filter((s) => s.mesh !== null)
  camera.dirty = true
}

/**
 * Le pas d'undo de la salve est-il TOUJOURS le dernier poussé ? Il y est soit
 * seul, soit en QUEUE du `batch` que `pushGestureOp` a formé avec la découpe
 * matérialisée. Sinon (un undo/redo ou une autre op s'est glissé entre deux
 * flèches — bouton Annuler de la sidebar, tap 2 doigts, opération de calque),
 * l'amender mentirait : on referme la salve et la flèche suivante en ouvre une.
 *
 * CE GARDE EST LOAD-BEARING, ET IL EST SEUL (enseignement de la relecture
 * adverse, passe 5). Le bouton Annuler de la sidebar ne passe par AUCUNE
 * fermeture de salve du clavier : il appelle `history.undo()` directement, et
 * `gestureActive()` est faux pendant une salve — donc rien ne l'arrête. Ce qui
 * empêche alors la flèche suivante d'AMENDER une op qu'on vient de dépiler,
 * c'est uniquement la comparaison d'IDENTITÉ d'objet ci-dessous avec le sommet
 * RÉEL de la pile. Mesuré : sans elle, la salve continuerait d'écrire dans une
 * op partie dans `undone`, et ⌘Z rendrait un déplacement faux. Quiconque
 * « simplifie » ce test (un booléen « la salve est ouverte », un compteur, une
 * comparaison de longueur de pile) réintroduit la corruption.
 */
function nudgeOpLive(): boolean {
  if (nudgeOp === null) return false
  const t = history.top()
  if (t === nudgeOp) return true
  return t !== null && t.type === 'batch' && t.ops[t.ops.length - 1] === nudgeOp
}

/**
 * FLÈCHES = déplacement de la sélection de `dxs`/`dys` px ÉCRAN (Procreate :
 * 1 px par pression, ×10 avec Maj). Passe par le chemin de déplacement du
 * pointeur — `beginSelectionDrag` / `moveStrokes` / `endSelectionDrag` — et
 * n'en ouvre AUCUN second : même matérialisation de découpe, même sortie du
 * champ de chunks, même op `move`.
 */
function nudgeSelection(dxs: number, dys: number): void {
  if (!hasSelection()) return
  // Un geste au pointeur a la main : la salve ne s'y superpose pas (elle
  // déplacerait les mêmes traits par un second jeu d'ids, et la clôture de la
  // salve les rendrait au champ SOUS le geste). Même verrou que ⌘Z.
  if (gestureActive()) return
  // Salve précédente encore vivante ? Elle expire par le temps ou parce que son
  // pas d'undo n'est plus le dernier.
  if (nudgeActive && (performance.now() - nudgeAt > NUDGE_SALVE_MS || !nudgeOpLive())) endNudge()
  if (!nudgeActive) {
    nudgeActive = true
    beginSelectionDrag() // matérialise la découpe, puis sort les traits du champ
    // APRÈS la matérialisation, comme le glissement : les ids se figent sur les
    // MORCEAUX, jamais sur des parents qui n'existent plus.
    nudgeIds = [...selected].map((s) => s.id)
    nudgeTotalX = 0
    nudgeTotalY = 0
    nudgeOp = null
    // La matérialisation n'a rien laissé de sélectionné (parents supprimés
    // entre-temps) : on referme sans pousser de pas d'undo VIDE — un ⌘Z qui ne
    // fait rien de visible est un mensonge d'historique. La découpe qu'elle a
    // pu pousser reste son propre pas : il n'y a plus qu'à oublier l'intention
    // de fusion, comme le fait un lâcher à déplacement nul.
    if (nudgeIds.length === 0) {
      sealPendingSplitOp()
      endNudge()
      return
    }
  }
  // px ÉCRAN → px MONDE au zoom COURANT : `moveStrokes` translate `originX/Y`,
  // qui sont en monde. Exactement les deux membres du glissement
  // (`(e.clientX - moveLastX) / camera.zoom`) — leçon n°50. Sous canevas tourné
  // le vecteur traverse R⁻¹ d'abord (T22) : une flèche « droite » pousse
  // l'encre vers la droite DE L'ÉCRAN, qui est le seul repère que la main voit.
  const [dx, dy] = camera.screenVecToWorld(dxs, dys)
  nudgeTotalX += dx
  nudgeTotalY += dy
  moveStrokes(nudgeIds, dx, dy, false) // tuiles invalidées une fois, à la clôture
  if (nudgeOp !== null && nudgeOpLive()) {
    // Amender le pas déjà poussé : la pile ne bouge pas, `undone` est vide
    // depuis son `push` — une salve reste UN ⌘Z, quel que soit son nombre de
    // touches (c'est le comportement utile : personne ne veut dépiler 40 fois).
    nudgeOp.dx += dx
    nudgeOp.dy += dy
  } else {
    nudgeOp = { type: 'move', ids: nudgeIds, dx, dy }
    pushGestureOp(nudgeOp) // découpe + salve = UN pas d'undo
  }
  nudgeAt = performance.now()
  if (nudgeTimer !== null) clearTimeout(nudgeTimer)
  nudgeTimer = setTimeout(endNudge, NUDGE_SALVE_MS)
}

/**
 * Referme la salve : retour au champ de chunks SANS fondu et invalidation des
 * tuiles en UNE passe (zone de départ + arrivée), comme le lâcher d'un
 * glissement. AUCUN pas d'historique n'est poussé ici — il l'a été à la
 * première flèche. Idempotente, et appelée depuis chaque sortie : le minuteur,
 * `clearSelection` (Échap, changement d'outil, undo d'une découpe, suppression),
 * le posé d'un geste au pointeur, la barre de sélection, `abortGestures` et la
 * perte de focus.
 */
function endNudge(): void {
  // Garde PORTEUSE DE CORRECTION comme celle de `cancelSelectionMove` : appelée
  // depuis `clearSelection`, donc dès `tools.install()`, elle sort avant de lire
  // `tiles` et `selectionBBoxWorld`, déclarés plus bas (leçon n°11).
  if (!nudgeActive) return
  nudgeActive = false
  if (nudgeTimer !== null) {
    clearTimeout(nudgeTimer)
    nudgeTimer = null
  }
  nudgeOp = null
  endSelectionDrag()
  const b = selectionBBoxWorld()
  if (b) {
    tiles.invalidate(
      Math.min(b[0], b[0] - nudgeTotalX),
      Math.min(b[1], b[1] - nudgeTotalY),
      Math.max(b[2], b[2] - nudgeTotalX),
      Math.max(b[3], b[3] - nudgeTotalY),
    )
  }
  nudgeIds = []
  nudgeTotalX = 0
  nudgeTotalY = 0
}

function selectionBBoxWorld(): [number, number, number, number] | null {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const s of selected) {
    if (s.wx0 < x0) x0 = s.wx0
    if (s.wy0 < y0) y0 = s.wy0
    if (s.wx1 > x1) x1 = s.wx1
    if (s.wy1 > y1) y1 = s.wy1
  }
  // Découpes EN ATTENTE : la boîte cadre les tronçons INTÉRIEURS, jamais les
  // traits parents entiers (qui débordent largement du lasso). Les bornes sont
  // mémorisées en px de dessin LOCAUX au parent et converties ici avec son
  // origine COURANTE — la boîte reste juste si le parent a bougé entre-temps,
  // et le coût reste O(découpes en attente) alors que `drawSelectionBox`
  // appelle cette fonction à chaque frame.
  for (const [id, box] of pendingInsideBox) {
    const s = strokes[id]!
    if (s.deleted) continue
    const wx0 = s.originX + box[0] / s.drawZoom
    const wy0 = s.originY + box[1] / s.drawZoom
    const wx1 = s.originX + box[2] / s.drawZoom
    const wy1 = s.originY + box[3] / s.drawZoom
    if (wx0 < x0) x0 = wx0
    if (wy0 < y0) y0 = wy0
    if (wx1 > x1) x1 = wx1
    if (wy1 > y1) y1 = wy1
  }
  if (x0 > x1) return null
  return [x0, y0, x1, y1]
}

// ————————————————————— transformation de sélection (3E) —————————————————————

const HANDLE_HIT = 12 // rayon d'accroche écran d'une poignée
const ROT_OFFSET = 28 // poignée de rotation, px écran au-dessus du haut
/** Nœud de boîte (T17), AU-DESSUS du nœud vert — l'ordre de Procreate. Deux
 * rayons d'accroche (12 px) séparent les deux centres : ils ne peuvent pas se
 * disputer un même pixel, et le hit-test prend le jaune d'abord. */
const BOXROT_OFFSET = 52
const XROT_GREEN = 0x34c759 // nœud de rotation (vert, signalétique Procreate)
/** Nœud de rotation de BOÎTE (T17) — le JAUNE de Procreate. Il s'AJOUTE à la
 * signalétique décidée par Reda en 3E (bleu = échelle, vert = rotation), il ne
 * la change pas. */
const XBOX_YELLOW = 0xffcc00
/** Matrice de travail du chemin CISAILLÉ de `layoutStrokeXform` (T17) — un
 * objet pour tout le module, jamais une allocation par trait et par frame (un
 * geste en demanderait ~120/s × la sélection). Déclarée au-dessus de son seul
 * lecteur, comme les autres constantes de ce bloc. */
const xformMat = new Matrix()

function snapshotGeom(s: StrokeRec): StrokeGeom {
  const g: StrokeGeom = { points: s.points, originX: s.originX, originY: s.originY, drawZoom: s.drawZoom }
  /**
   * LES PLANS DE COUPE SONT DE LA GÉOMÉTRIE, pas un réglage de brosse — ils
   * vivent dans le repère LOCAL du trait, celui que toute transformation
   * réécrit (`applyXformToStroke`). Un snapshot qui ne les porterait pas
   * rendrait, au premier ⌘Z, les points d'AVANT avec les plans d'APRÈS : le
   * bout tranché se remettrait à trancher de travers, donc à s'arrondir
   * (leçon n°65), sans le moindre pas d'historique qui le décrive.
   *
   * Posés SEULEMENT quand ils existent : `brush` reste `undefined` sur tout
   * trait ordinaire, donc `setStrokeGeometry` ne touche pas à la brosse et les
   * chemins d'avant ce diff sont inchangés au bit. Même contrat que la
   * simplification (T16b), qui est l'autre écrivain de ce champ — et c'est ici,
   * dans le SEUL constructeur de snapshots, plutôt qu'à ses huit appelants
   * (`selOriginal`, `applyTransformOp`, `resetSelection`…) : une liste de sites
   * à tenir à jour est exactement ce que la leçon n°66 fait payer.
   */
  if (s.brush.cutStartDir !== undefined || s.brush.cutEndDir !== undefined) g.brush = s.brush
  return g
}

// ————————————————— modes de transformation et angle de boîte (T17) —————————————————

let xformMode: XformMode = 'uniform'
const LS_XFORM_MODE = 'encre-xformmode-v1'

/** SEUL écrivain du mode. Écriture disque immédiate : un onglet se tape, il ne
 * se glisse pas (même raison que `setSelMode`). */
function setXformMode(m: XformMode): void {
  if (m === xformMode) return
  xformMode = m
  try {
    localStorage.setItem(LS_XFORM_MODE, m)
  } catch {
    // navigation privée, quota : le mode vit le temps de la session
  }
  syncXformMode()
}

/** Relecture DÉFENSIVE : rien, une valeur d'une version FUTURE (`distort`, T18)
 * ou une chaîne trafiquée ⇒ `uniform`, le geste que Reda connaît depuis la 3E —
 * et le refus se NOMME (leçon n°80). */
function chargerXformMode(): void {
  let brut: string | null = null
  try {
    brut = localStorage.getItem(LS_XFORM_MODE)
  } catch {
    return
  }
  if (brut === null) return
  if (XFORM_MODES.some((m) => m.id === brut)) xformMode = brut as XformMode
  else console.warn(`[encre] mode de transformation inconnu au stockage : « ${brut} » — uniforme`)
}

/** Reflet AU RENDU des onglets de mode (leçon n°83 : jamais la seule classe,
 * la couleur calculée — la feuille porte `#sel-actions button.actif`). */
function syncXformMode(): void {
  for (const m of XFORM_MODES) {
    const b = document.getElementById(`btn-xform-${m.id}`)
    if (b === null) console.warn(`[encre] mode de transformation « ${m.id} » sans onglet dans le DOM`)
    else b.classList.toggle('actif', m.id === xformMode)
  }
}

// ————————————————— les deux interrupteurs d'accrochage (T19) —————————————————

const LS_MAGNET = 'encre-magnetisme-v1'
const LS_ACCROCHE = 'encre-accroche-traits-v1'

/** SEUL écrivain du magnétisme de boîte. Écriture disque immédiate : une
 * bascule se tape, elle ne se glisse pas (même raison que `setSelMode`). */
function setMagnetisme(on: boolean): void {
  if (on === magnetisme) return
  magnetisme = on
  try {
    localStorage.setItem(LS_MAGNET, on ? '1' : '0')
  } catch {
    // navigation privée, quota : le réglage vit le temps de la session
  }
  syncAccrochage()
}

/** SEUL écrivain de l'accroche des traits (Ruler Snap). */
function setAccrocheTraits(on: boolean): void {
  if (on === accrocheTraits) return
  accrocheTraits = on
  try {
    localStorage.setItem(LS_ACCROCHE, on ? '1' : '0')
  } catch {
    // idem
  }
  syncAccrochage()
}

/**
 * Relecture DÉFENSIVE des deux, champ par champ (leçon n°80). Rien, une valeur
 * d'une version future, une chaîne trafiquée ⇒ ÉTEINT, et le refus se NOMME.
 *
 * Le doute retombe du côté qui ne change RIEN au geste : un stockage illisible
 * ne doit pas se mettre à déplacer le premier point d'un tracé sous la main de
 * quelqu'un qui n'a rien demandé (leçon n°80 prise à l'endroit).
 */
function chargerAccrochage(): void {
  for (const [clef, nom, poser] of [
    [LS_MAGNET, 'magnétisme', (v: boolean) => (magnetisme = v)],
    [LS_ACCROCHE, 'accroche des traits', (v: boolean) => (accrocheTraits = v)],
  ] as Array<[string, string, (v: boolean) => void]>) {
    let brut: string | null = null
    try {
      brut = localStorage.getItem(clef)
    } catch {
      return // stockage inaccessible : les deux gardent leur défaut
    }
    if (brut === null) continue
    if (brut === '1') poser(true)
    else if (brut !== '0') console.warn(`[encre] ${nom} inconnu au stockage : « ${brut} » — éteint`)
  }
}

/** Reflet AU RENDU des deux interrupteurs (leçon n°83 : la couleur calculée,
 * jamais la seule classe — les feuilles portent `#sel-actions button.actif` et
 * `#sidebar button.actif`). Un bouton MANQUANT est signalé : muet, il laisserait
 * un réglage sans indicateur ni sortie. */
function syncAccrochage(): void {
  for (const [id, on] of [
    ['btn-sel-magnet', magnetisme],
    ['btn-accroche', accrocheTraits],
  ] as Array<[string, boolean]>) {
    const b = document.getElementById(id)
    if (b === null) console.warn(`[encre] accrochage : bouton « ${id} » absent du DOM`)
    else {
      b.classList.toggle('actif', on)
      b.setAttribute('aria-pressed', on ? 'true' : 'false')
    }
  }
}

/** SEUL écrivain de l'angle de boîte (T17). Normalisé dans (−180°, 180°] pour
 * que le champ de saisie et la bulle disent la même chose qu'un tour plus tôt. */
function setSelBoxAngle(rad: number): void {
  let a = rad % (Math.PI * 2)
  if (a > Math.PI) a -= Math.PI * 2
  else if (a <= -Math.PI) a += Math.PI * 2
  if (a === selBoxAngle) return
  selBoxAngle = a
  syncAngleBox()
  camera.dirty = true
}

/** Reflet du champ d'angle de la barre. Il montre l'angle de BOÎTE au repos ;
 * pendant une rotation, `showXformAngle` y écrit l'angle du geste — une seule
 * lecture, jamais deux chiffres d'angle concurrents à l'écran (même raison que
 * la bulle unique de `showLecture`). */
function syncAngleBox(): void {
  // Jamais pendant que le champ a le focus : réécrire sous les doigts effacerait
  // ce que l'utilisateur est en train de taper.
  if (document.activeElement === selAngleInput) return
  selAngleInput.value = String(Math.round((selBoxAngle * 180) / Math.PI))
}

/**
 * SAISIE NUMÉRIQUE (T17) : « 45 » ⇒ la sélection tourne de 45° exactement,
 * autour de son centre — une op immédiate, comme un retournement.
 *
 * Ce champ tourne le CONTENU et non la boîte, à la différence du nœud jaune :
 * c'est la même grandeur que la bulle de la 3E affichait déjà pendant un geste
 * de rotation, rendue saisissable. Le refus est ANNONCÉ (doctrine T4) : un champ
 * qui avale une saisie invalide en silence est indiscernable d'un champ mort.
 */
function rotationExacte(deg: number): void {
  // Verrou de geste posé DANS la commande, pour la même raison que dans
  // `simplifierSelection` : le champ de saisie n'est pas un bouton de la barre,
  // il n'hérite donc pas du câblage qui le porte. Le bouton ↻ 45°, lui, en a
  // déjà un — deux verrous valent mieux qu'un point d'entrée nu.
  if (gestureActive()) {
    toast('Terminez le geste pour tourner la sélection')
    return
  }
  if (!Number.isFinite(deg)) {
    toast('Angle illisible — attendu un nombre de degrés (ex. 45)')
    return
  }
  if (!hasSelection()) {
    toast('Rien à tourner — la sélection est vide')
    return
  }
  const d = ((deg % 360) + 360) % 360
  if (d === 0) {
    toast('Angle de 0° — rien à tourner')
    return
  }
  materializeSelection() // tourner MUTE : la découpe devient réelle d'abord
  const b = selectionBBoxWorld()
  if (!b) {
    sealPendingSplitOp()
    return
  }
  applyTransformOp({
    pivotX: (b[0] + b[2]) / 2,
    pivotY: (b[1] + b[3]) / 2,
    theta: (d * Math.PI) / 180,
    sx: 1,
    sy: 1,
    tx: 0,
    ty: 0,
    // La rotation d'un contenu est la même dans tous les repères : l'angle de
    // boîte ne la conjugue pas (R(φ)·I·R(−φ) = I). `phi: 0` n'est donc pas un
    // oubli, c'est le chemin court-circuité de `xformPoint`.
    phi: 0,
  })
  toast(`Sélection tournée de ${Math.round(d)}°`)
}

/** Recalcule bbox locale + monde (mêmes formules qu'addStroke) après un
 * changement de points/origine/drawZoom. */
function recomputeBounds(s: StrokeRec): void {
  let minX = 0
  let minY = 0
  let maxX = 0
  let maxY = 0
  const n = s.points.length / 3
  for (let i = 0; i < n; i++) {
    const x = s.points[i * 3]!
    const y = s.points[i * 3 + 1]!
    if (x < minX) minX = x
    else if (x > maxX) maxX = x
    if (y < minY) minY = y
    else if (y > maxY) maxY = y
  }
  const m = s.brush.size
  s.minX = minX
  s.minY = minY
  s.maxX = maxX
  s.maxY = maxY
  s.wx0 = s.originX + (minX - m) / s.drawZoom
  s.wy0 = s.originY + (minY - m) / s.drawZoom
  s.wx1 = s.originX + (maxX + m) / s.drawZoom
  s.wy1 = s.originY + (maxY + m) / s.drawZoom
  s.wSize = Math.max(s.wx1 - s.wx0, s.wy1 - s.wy0)
}

/** Applique la matrice (pivot, échelle, rotation, translation) à un point monde. */
function xformPoint(wx: number, wy: number, tf: XformState): [number, number] {
  if (tf.phi !== 0) return xformPointOblique(wx, wy, tf)
  const dx = (wx - tf.pivotX) * tf.sx
  const dy = (wy - tf.pivotY) * tf.sy
  const cs = Math.cos(tf.theta)
  const sn = Math.sin(tf.theta)
  return [tf.pivotX + dx * cs - dy * sn + tf.tx, tf.pivotY + dx * sn + dy * cs + tf.ty]
}

/**
 * Le même point, quand la BOÎTE est inclinée (T17) : l'échelle s'applique dans
 * SES axes, pas dans ceux du monde.
 *
 * Chemin SÉPARÉ et non un cas général paramétré, pour que la ligne du dessus
 * reste littéralement celle de la 3E — un `cos(0)`/`sin(0)` traversé à chaque
 * point ne serait pas un neutre, ce serait un passage par la machinerie réglée
 * à zéro (leçon n°76). Et `xformPoint` est appelé par point sur toute la
 * sélection au lâcher.
 */
function xformPointOblique(wx: number, wy: number, tf: XformState): [number, number] {
  const rx = wx - tf.pivotX
  const ry = wy - tf.pivotY
  const cp = Math.cos(tf.phi)
  const sp = Math.sin(tf.phi)
  // repère de la boîte → échelle → retour au monde
  const lx = (rx * cp + ry * sp) * tf.sx
  const ly = (-rx * sp + ry * cp) * tf.sy
  const bx = lx * cp - ly * sp
  const by = lx * sp + ly * cp
  const cs = Math.cos(tf.theta)
  const sn = Math.sin(tf.theta)
  return [tf.pivotX + bx * cs - by * sn + tf.tx, tf.pivotY + bx * sn + by * cs + tf.ty]
}

/** Un point de la bbox AXE-ALIGNÉE, tourné de l'angle de boîte autour du centre
 * de celle-ci (T17). À angle nul, il rend ses arguments — c'est le seul chemin
 * qu'empruntent les poignées, la boîte et les pivots, donc la 3E le traverse
 * sans jamais entrer dans la trigonométrie. */
function pointBoite(x: number, y: number, b: [number, number, number, number]): [number, number] {
  if (selBoxAngle === 0) return [x, y]
  const cx = (b[0] + b[2]) / 2
  const cy = (b[1] + b[3]) / 2
  const cs = Math.cos(selBoxAngle)
  const sn = Math.sin(selBoxAngle)
  const dx = x - cx
  const dy = y - cy
  return [cx + dx * cs - dy * sn, cy + dx * sn + dy * cs]
}

/** Place le mesh d'un trait sélectionné selon la matrice (pas de
 * re-tessellation) : position = origine transformée à l'écran, rotation = θ,
 * échelle = zoom·(sx,sy)/drawZoom. Dérivation : le point local p (px dessin)
 * arrive à l'écran en pos + R·diag(sx,sy)·p·(zoom/drawZoom). */
function layoutStrokeXform(s: StrokeRec, tf: XformState): void {
  if (!s.mesh) return
  const [wox, woy] = xformPoint(s.originX, s.originY, tf)
  const px = camera.worldToScreenX(wox, woy)
  const py = camera.worldToScreenY(wox, woy)
  const k = camera.zoom / s.drawZoom
  // L'angle du canevas se COMPOSE avec celui du geste, il ne s'y substitue pas :
  // R(caméra)·R(θ) = R(caméra + θ). À angle 0 la somme rend `tf.theta` au bit,
  // donc le geste validé en 3E reste littéralement le même calcul.
  const theta = camera.angle + tf.theta
  /**
   * BOÎTE INCLINÉE + échelle NON UNIFORME (T17) = la seule combinaison qui
   * produise un CISAILLEMENT, et la seule qu'un couple rotation+échelle ne sait
   * pas représenter. Les deux conditions sont écrites parce que chacune suffit à
   * l'écarter : à φ = 0 la conjugaison n'existe pas, et à sx = sy on a
   * R(φ)·uI·R(−φ) = uI quel que soit φ.
   *
   * Le neutre est donc le chemin d'en dessous, MOT POUR MOT celui de la 3E — et
   * pas une décomposition qui rendrait « la même chose » : `Matrix.decompose`
   * retrouve l'échelle par `√(a² + b²)`, ce qui n'est pas bit-identique à la
   * valeur qu'on lui a donnée. Un chemin unique aurait fait bouger le geste que
   * Reda a validé, au dernier bit, pour rien.
   */
  if (tf.phi !== 0 && tf.sx !== tf.sy) {
    const cp = Math.cos(tf.phi)
    const sp = Math.sin(tf.phi)
    const cs = Math.cos(theta)
    const sn = Math.sin(theta)
    // M = k · R(θ) · R(φ) · diag(sx, sy) · R(−φ)
    const a0 = tf.sx * cp * cp + tf.sy * sp * sp
    const b0 = (tf.sx - tf.sy) * cp * sp
    const d0 = tf.sx * sp * sp + tf.sy * cp * cp
    // Pixi range la matrice en (a, b) = première COLONNE, (c, d) = seconde.
    xformMat.a = k * (cs * a0 - sn * b0)
    xformMat.b = k * (sn * a0 + cs * b0)
    xformMat.c = k * (cs * b0 - sn * d0)
    xformMat.d = k * (sn * b0 + cs * d0)
    xformMat.tx = px
    xformMat.ty = py
    s.mesh.setFromMatrix(xformMat)
    return
  }
  s.mesh.position.set(px, py)
  s.mesh.rotation = theta
  s.mesh.scale.set(k * tf.sx, k * tf.sy)
}

/**
 * LA PARTIE LINÉAIRE de la transformation, appliquée à une DIRECTION — rotation,
 * échelle, miroir, cisaillement de boîte ; ni pivot ni translation, une direction
 * n'a pas de position.
 *
 * Écrite à côté de `xformPoint`/`xformPointOblique` et dans le MÊME ordre
 * d'opérations (échelle dans les axes de la boîte, retour au monde, rotation) :
 * c'est la seule façon qu'une direction reste solidaire des points qu'elle
 * accompagne. Rendue NORMALISÉE — le tessellateur n'en lit que l'azimut, et une
 * échelle non uniforme change bien cet azimut (c'est correct : le morceau, lui,
 * s'incline aussi). Rend `null` sur une matrice qui écrase la direction
 * (`sx = 0`), auquel cas l'appelant la LAISSE TOMBER plutôt que d'écrire une
 * direction fausse.
 *
 * `dx`/`dy` sont en px de DESSIN du trait, et le résultat aussi : la conversion
 * vers le monde (÷ `drawZoom`) puis le retour (× `newDrawZoom`) sont deux
 * facteurs POSITIFS, qui ne peuvent pas changer un azimut (leçon n°50 — l'unité
 * est nommée parce qu'elle est le piège).
 */
function xformDirection(dx: number, dy: number, tf: XformState): [number, number] | null {
  let ax = dx * tf.sx
  let ay = dy * tf.sy
  if (tf.phi !== 0) {
    const cp = Math.cos(tf.phi)
    const sp = Math.sin(tf.phi)
    const lx = (dx * cp + dy * sp) * tf.sx
    const ly = (-dx * sp + dy * cp) * tf.sy
    ax = lx * cp - ly * sp
    ay = lx * sp + ly * cp
  }
  const cs = Math.cos(tf.theta)
  const sn = Math.sin(tf.theta)
  const rx = ax * cs - ay * sn
  const ry = ax * sn + ay * cs
  const L = Math.hypot(rx, ry)
  // `!(L > 1e-9)` et non `L < 1e-9` : la première forme attrape AUSSI NaN
  // (même idiome que `tessOptionsFor`).
  if (!(L > 1e-9)) return null
  return [rx / L, ry / L]
}

/** Géométrie NEUVE d'un trait après application de la matrice : échelle
 * uniforme s → drawZoom/s (l'épaisseur suit, LOD intact) ; non uniforme →
 * drawZoom/√(sx·sy) (approximation honnête) ; rotation absorbée dans les
 * points. Buffer NEUF (l'ancien reste référencé par l'op d'undo). */
function applyXformToStroke(s: StrokeRec, tf: XformState): StrokeGeom {
  const geomScale = Math.sqrt(Math.abs(tf.sx * tf.sy)) || 1
  const newDrawZoom = s.drawZoom / geomScale
  const [nox, noy] = xformPoint(s.originX, s.originY, tf)
  const n = s.points.length / 3
  const np = new Float32Array(s.points.length)
  for (let i = 0; i < n; i++) {
    const wx = s.originX + s.points[i * 3]! / s.drawZoom
    const wy = s.originY + s.points[i * 3 + 1]! / s.drawZoom
    const [nwx, nwy] = xformPoint(wx, wy, tf)
    np[i * 3] = (nwx - nox) * newDrawZoom
    np[i * 3 + 1] = (nwy - noy) * newDrawZoom
    np[i * 3 + 2] = s.points[i * 3 + 2]!
  }
  /**
   * LES PLANS DE COUPE TOURNENT AVEC LE MORCEAU. Ils sont exprimés dans le
   * repère local que cette fonction vient de réécrire : les laisser tels quels
   * ferait trancher un morceau tourné de 45° selon l'azimut d'AVANT — le plan ne
   * ferait plus face à son embout et l'arrondi de la leçon n°65 reviendrait, en
   * silence, sans que rien à l'écran n'annonce que la géométrie a divergé du
   * document. C'est la classe « unités / référentiel » (leçon n°50) : deux
   * grandeurs du même trait, l'une transformée et l'autre pas.
   *
   * La TRANSLATION ne les atteint pas (une direction n'a pas de position) et
   * l'échelle uniforme non plus (`xformDirection` renormalise) ; la rotation, le
   * miroir et l'échelle non uniforme, si.
   *
   * Sur un trait ORDINAIRE (aucun plan), rien de tout ceci ne s'évalue et la
   * fonction rend exactement l'objet d'avant ce diff, `brush` compris (absent).
   */
  const ds = s.brush.cutStartDir
  const de = s.brush.cutEndDir
  if (ds !== undefined || de !== undefined) {
    const ns = ds === undefined ? null : xformDirection(ds[0], ds[1], tf)
    const ne = de === undefined ? null : xformDirection(de[0], de[1], tf)
    return {
      points: np,
      originX: nox,
      originY: noy,
      drawZoom: newDrawZoom,
      brush: { ...s.brush, cutStartDir: ns ?? undefined, cutEndDir: ne ?? undefined },
    }
  }
  return { points: np, originX: nox, originY: noy, drawZoom: newDrawZoom }
}

/** Installe une géométrie sur un trait NON en cours de drag (transform
 * instantané / undo-redo / legacy) : retrait du champ/mesh, réécriture des
 * points, recalcul, re-tessellation. Invalide les tuiles départ + arrivée. */

/**
 * LE SEUL ÉCRIVAIN DE LA BROSSE À LA POSE D'UNE GÉOMÉTRIE, et il y en a
 * exactement DEUX appelants : `setStrokeGeometry` et la branche GLISSEMENT de
 * `applyTransformOp`, qui écrit à la main ce que la première délègue.
 *
 * POURQUOI UNE FONCTION POUR DEUX LIGNES. Les plans de coupe vivent dans le
 * repère LOCAL que ces deux chemins réécrivent : un producteur de `StrokeGeom`
 * qui oublie sa brosse laisse donc des azimuts PÉRIMÉS sur des points neufs. Ce
 * n'est pas un embout arrondi, c'est une amputation — un plan désorienté MORD,
 * mesuré à −14,5 % d'aire (sabotage A du banc), persisté, sans pas d'historique
 * qui le décrive.
 *
 * Et c'est arrivé exactement comme ça : `applyXformToStroke` transportait ses
 * plans, son jumeau `appliquerDistort` non. Corriger le jumeau connu et laisser
 * la règle dans DEUX lignes jumelles, c'est reproduire la leçon n°105 d'un cran
 * plus loin — la garde a d'ailleurs relevé que le second des deux n'avait pas
 * reçu le filet. UN écrivain, donc : la règle ne peut plus être vraie d'un côté
 * et fausse de l'autre.
 *
 * LA RÈGLE : pas de brosse fournie ⇒ le trait PERD ses plans. On dégrade par
 * construction vers le défaut CONNU (un bout redevenu rond — visible, borné,
 * réparable) au lieu d'une amputation silencieuse.
 *
 * Sûr, et vérifié plutôt que supposé : aucun producteur légitime n'omet la
 * brosse sur un trait qui porte des plans (`snapshotGeom` la pose toujours dans
 * ce cas, donc l'undo n'est pas touché), et `moveStrokes` — translation pure,
 * azimut invariant — ne passe par aucun des deux appelants.
 */
function poserBrosse(s: StrokeRec, geom: StrokeGeom): void {
  /**
   * LA LOUPE TOMBE ICI, et ce site est choisi pour la raison que le commentaire
   * du jumeau ci-dessous donne : `poserBrosse` est l'écrivain PARTAGÉ des deux
   * branches qui réécrivent la géométrie d'un trait, précisément pour qu'une
   * règle ne puisse pas être vraie de l'une et fausse de l'autre.
   *
   * POURQUOI ELLE DOIT TOMBER : la loupe fige la POSITION du mesh sur son ancre
   * `P`, qui ne dépend PAS de `s.originX`. Un trait dont on réécrit l'origine —
   * un déplacement, une transformation, un ⌘Z sur l'un des deux — garderait donc
   * son mesh EXACTEMENT où il était : il ne bougerait pas à l'écran. Sans
   * remonter (`false`) : la passe de visibilité le remet au champ, et la loupe
   * se repose d'elle-même à la frame suivante si le zoom l'exige encore.
   */
  retirerLoupe(s, false)
  if (geom.brush !== undefined) s.brush = geom.brush
  else if (s.brush.cutStartDir !== undefined || s.brush.cutEndDir !== undefined)
    s.brush = { ...s.brush, cutStartDir: undefined, cutEndDir: undefined }
}
function setStrokeGeometry(s: StrokeRec, geom: StrokeGeom): void {
  // Réécrire les points PÉRIME le clip d'une découpe en attente (il est
  // exprimé dans l'ancien repère local) : on l'abandonne. Atteignable par
  // l'historique — ⌘Z d'un ancien `transform` dont le trait est devenu, depuis,
  // le parent d'un aperçu. Le trait revient au champ, la suite est le chemin
  // normal (qui l'en ressort pour le retesseller).
  //
  // La garde teste `pendingSplits`, PAS le drapeau `previewSplit` : une bande
  // de GOMME à cheval est inscrite dans la Map puis sort de `beginPreviewSplit`
  // AVANT que le drapeau soit levé (elle n'a pas d'aperçu — son trou doit
  // continuer d'être cuit par le champ). Sur le seul drapeau, son clip périmé
  // survivait donc au ⌘Z et découpait ensuite dans l'ANCIEN repère : le trou
  // changeait de place et d'échelle, sans aucun pas d'undo qui le décrive.
  // Règle générale : quand un état vit dans une structure, l'interroger ELLE,
  // jamais un drapeau qui n'en est qu'un reflet partiel.
  if (s.previewSplit || pendingSplits.has(s.id)) restorePreviewParent(s)
  tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1) // ancienne emprise
  const inField = useChunks && !s.thicknessLocked && !s.dragging && !s.deleted
  indexFor(s.nd ?? 0).remove(s.id)
  if (inField) stack.fieldFor(s.layerId, s.nd ?? 0).remove(s.id)
  // La brosse AVANT les points : tout ce qui suit (`recomputeBounds` par
  // `brush.size`, `tessOptionsFor`) la lit sur le trait.
  poserBrosse(s, geom)
  s.points = geom.points
  s.originX = geom.originX
  s.originY = geom.originY
  s.drawZoom = geom.drawZoom
  recomputeBounds(s)
  if (!s.deleted) {
    indexFor(s.nd ?? 0).insert(s.id)
    tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1) // nouvelle emprise
  }
  if (s.mesh) {
    // trait verrouillé / legacy / EN GLISSEMENT : reconstruire le mesh depuis
    // les points neufs. Le cas du glissement n'est pas théorique — une salve de
    // flèches laisse ses traits hors du champ, et `materializeSelection` ne la
    // referme pas : un bouton de la barre (Simplifier) passe donc ici avec
    // `dragging` levé. Bâti à la main, ce mesh-là redevenait une bande de gomme
    // NOIRE et OPAQUE dans le conteneur des meshes ; la porte le sait.
    s.mesh.removeFromParent()
    detruireMeshGrain(s.mesh)
    s.mesh = null
    if (!s.deleted) {
      const geo = tessellateStroke(s.points, tessOptionsFor(s))
      if (geo.indexCount > 0) poserMeshDeTrait(s, geo)
    }
  } else if (inField && !s.deleted) {
    const opts = tessOptionsFor(s)
    const geo = tessellateStroke(s.points, opts)
    if (geo.indexCount > 0) {
      // `add` cuit déjà la couleur de rendu (il lit `selTint`) : plus de
      // repeinte à faire ici.
      stack.fieldFor(s.layerId, s.nd ?? 0).add(s, geo, opts.detail ?? 1, false)
    }
  }
  s.tessAtZoom = camera.zoom
  persist.markDirty(s.id)
  stack.touch(s.layerId)
}

/** Applique une matrice à TOUTE la sélection et pousse UNE op d'historique
 * (bit-exact). Traits en cours de drag (chunk) → réécriture en place puis
 * endSelectionDrag (retour au champ sans fondu) ; sinon → setStrokeGeometry. */
function applyTransformOp(tf: XformState): void {
  const ids = [...selected].filter((s) => !s.deleted).map((s) => s.id)
  if (ids.length === 0) {
    sealPendingSplitOp() // rien à transformer : la découpe reste annulable seule
    return
  }
  const before = ids.map((id) => snapshotGeom(strokes[id]!))
  let anyDragging = false
  for (const id of ids) {
    const s = strokes[id]!
    const geom = applyXformToStroke(s, tf)
    if (s.dragging) {
      anyDragging = true
      tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
      // Cette branche écrit à la main ce que `setStrokeGeometry` délègue — un
      // morceau tranché tourné PENDANT un glissement (le cas nominal : on tourne
      // ce qu'on vient de découper au lasso) passe par ici. Elle appelle donc le
      // MÊME écrivain, et c'est tout l'objet de `poserBrosse` : la règle du
      // filet ne peut plus être vraie d'un jumeau et fausse de l'autre.
      poserBrosse(s, geom)
      s.points = geom.points
      s.originX = geom.originX
      s.originY = geom.originY
      s.drawZoom = geom.drawZoom
      recomputeBounds(s)
      indexFor(s.nd ?? 0).remove(id)
      indexFor(s.nd ?? 0).insert(id)
      tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
    } else {
      setStrokeGeometry(s, geom)
    }
  }
  if (anyDragging) endSelectionDrag() // retour au champ depuis les points NEUFS
  const after = ids.map((id) => snapshotGeom(strokes[id]!))
  // fusionnée avec la découpe que ce geste a matérialisée = UN pas d'undo
  pushGestureOp({ type: 'transform', ids, before, after })
  persist.schedulePending()
  camera.dirty = true
}

/** Coordonnées écran des 8 poignées d'échelle + rotation + nœud de boîte,
 * depuis la bbox monde (tournée de `selBoxAngle` autour de son centre, T17). */
function handlePositions(b: [number, number, number, number]): Record<XformHandle, [number, number]> {
  const ecran = (wx: number, wy: number): [number, number] => {
    const [x, y] = pointBoite(wx, wy, b)
    return [camera.worldToScreenX(x, y), camera.worldToScreenY(x, y)]
  }
  const mwx = (b[0] + b[2]) / 2
  const mwy = (b[1] + b[3]) / 2
  const [x0, y0] = ecran(b[0], b[1])
  const [x1, y1] = ecran(b[2], b[3])
  const [nx, ny] = ecran(mwx, b[1])
  const [sx, sy] = ecran(mwx, b[3])
  const [ex, ey] = ecran(b[2], mwy)
  const [wx, wy] = ecran(b[0], mwy)
  const [nex, ney] = ecran(b[2], b[1])
  const [swx, swy] = ecran(b[0], b[3])
  // Les deux nœuds de rotation sont posés le long de la NORMALE du bord haut de
  // la boîte, et non « vers le haut de l'écran » : sur une boîte inclinée, un
  // décalage vertical les ferait glisser sur le cadre.
  //
  // L'angle du CANEVAS s'y ajoute depuis la T24, et c'est la même raison prise
  // une fois de plus : ce décalage est en px écran, alors que la normale qu'il
  // suit est une direction du MONDE. Sans le terme, les deux nœuds glissaient
  // le long du cadre dès que le canevas était penché — le reste de la boîte,
  // lui, n'a besoin de rien : tout y passe déjà par la projection ou par
  // `screenToWorld`. À angle 0 la somme rend `selBoxAngle` au bit.
  const cs = Math.cos(selBoxAngle + camera.angle)
  const sn = Math.sin(selBoxAngle + camera.angle)
  return {
    nw: [x0, y0], n: [nx, ny], ne: [nex, ney], e: [ex, ey],
    se: [x1, y1], s: [sx, sy], sw: [swx, swy], w: [wx, wy],
    rotate: [nx + sn * ROT_OFFSET, ny - cs * ROT_OFFSET],
    boxrot: [nx + sn * BOXROT_OFFSET, ny - cs * BOXROT_OFFSET],
  }
}

/** Poignée sous le curseur (null si aucune) : nœud de boîte et rotation
 * d'abord (ils sont hors du cadre), puis coins, puis arêtes. */
function hitTestHandle(cx: number, cy: number, b: [number, number, number, number]): XformHandle | null {
  const p = handlePositions(b)
  const order: XformHandle[] = ['boxrot', 'rotate', 'nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w']
  for (const h of order) {
    const pos = p[h]
    if (Math.hypot(cx - pos[0], cy - pos[1]) <= HANDLE_HIT) return h
  }
  return null
}

/** Position MONDE d'une poignée (le coin/arête saisi), boîte inclinée comprise. */
function handleWorldPos(h: XformHandle, b: [number, number, number, number]): [number, number] {
  const mx = (b[0] + b[2]) / 2
  const my = (b[1] + b[3]) / 2
  switch (h) {
    case 'nw': return pointBoite(b[0], b[1], b)
    case 'n': return pointBoite(mx, b[1], b)
    case 'ne': return pointBoite(b[2], b[1], b)
    case 'e': return pointBoite(b[2], my, b)
    case 'se': return pointBoite(b[2], b[3], b)
    case 's': return pointBoite(mx, b[3], b)
    case 'sw': return pointBoite(b[0], b[3], b)
    case 'w': return pointBoite(b[0], my, b)
    default: return [mx, my]
  }
}

/** Pivot MONDE d'un geste d'échelle = coin/arête opposé ; rotation = centre. */
function pivotFor(h: XformHandle, b: [number, number, number, number]): [number, number] {
  const mx = (b[0] + b[2]) / 2
  const my = (b[1] + b[3]) / 2
  switch (h) {
    case 'nw': return pointBoite(b[2], b[3], b)
    case 'n': return pointBoite(mx, b[3], b)
    case 'ne': return pointBoite(b[0], b[3], b)
    case 'e': return pointBoite(b[0], my, b)
    case 'se': return pointBoite(b[0], b[1], b)
    case 's': return pointBoite(mx, b[1], b)
    case 'sw': return pointBoite(b[2], b[1], b)
    case 'w': return pointBoite(b[2], my, b)
    default: return [mx, my]
  }
}

const scalesX = (h: XformHandle): boolean =>
  h === 'nw' || h === 'ne' || h === 'se' || h === 'sw' || h === 'e' || h === 'w'
const scalesY = (h: XformHandle): boolean =>
  h === 'nw' || h === 'ne' || h === 'se' || h === 'sw' || h === 'n' || h === 's'
const isCorner = (h: XformHandle): boolean => h === 'nw' || h === 'ne' || h === 'se' || h === 'sw'
function clampScale(v: number): number {
  if (!Number.isFinite(v)) return 1
  return Math.max(0.05, Math.min(Math.abs(v), 40))
}

/** Les 4 coins MONDE de la boîte, angle de boîte compris, dans l'ordre
 * `[nw, ne, se, sw]` — la convention de `src/homography.ts`, et la seule de tout
 * ce bloc (le cadre, les poignées et l'homographie la partagent). */
function quadBoite(b: [number, number, number, number]): Quad {
  return [
    pointBoite(b[0], b[1], b),
    pointBoite(b[2], b[1], b),
    pointBoite(b[2], b[3], b),
    pointBoite(b[0], b[3], b),
  ]
}

/** Indices des coins que déplace une poignée, dans l'ordre `[nw, ne, se, sw]`.
 * Un COIN en déplace un ; une ARÊTE en déplace deux — et c'est exactement ce
 * qu'est un SHEAR : le bord opposé ne bouge pas, donc le quad reste un
 * parallélogramme et l'homographie reste affine (prouvé au banc, `g = h = 0`
 * au bit). Rien à écrire de plus pour Shear : c'est le même geste. */
const COINS_POIGNEE: Partial<Record<XformHandle, number[]>> = {
  nw: [0], ne: [1], se: [2], sw: [3],
  n: [0, 1], e: [1, 2], s: [2, 3], w: [3, 0],
}

function startXform(h: XformHandle, cx: number, cy: number, b: [number, number, number, number]): void {
  xforming = true
  xHandle = h
  xStartBox = [b[0], b[1], b[2], b[3]]
  const [pvx, pvy] = pivotFor(h, b)
  const [wx, wy] = camera.screenToWorld(cx, cy)
  xStartAngle = Math.atan2(wy - pvy, wx - pvx)
  xDownX = cx
  xDownY = cy
  // L'angle de boîte du DÉPART : `selBoxAngle` bouge sous le nœud jaune, la
  // matrice du geste ne doit pas se mettre à conjuguer en cours de route.
  xStartBoxAngle = selBoxAngle
  activeXform = { pivotX: pvx, pivotY: pvy, theta: 0, sx: 1, sy: 1, tx: 0, ty: 0, phi: selBoxAngle }
  /**
   * DISTORT (T18) : les quatre coins deviennent indépendants. On mémorise le
   * quad de DÉPART — angle de boîte compris, via `pointBoite` — et on part d'une
   * copie comme quad cible : tant qu'aucun coin n'a bougé, source et cible sont
   * égales, donc l'homographie est l'identité et rien n'est « en cours ».
   *
   * Le nœud vert (rotation) et le nœud jaune (boîte) gardent leur sens dans ce
   * mode : Distort ne remplace pas la rotation, il remplace l'ÉCHELLE.
   */
  distSrc = null
  distDst = null
  if (xformMode === 'distort' && h !== 'rotate' && h !== 'boxrot') {
    distSrc = quadBoite(b)
    distDst = quadBoite(b)
  }
  // Poignée SAISIE, rien de réglé : comme pour le déplacement, une poignée
  // qu'on prend sans bouger ne doit RIEN muter. `beginSelectionDrag` (et donc
  // la matérialisation de la découpe) attend le premier `updateXform` NON
  // identitaire. `activeXform` reste l'identité d'ici là : `layoutStrokeXform`
  // pose exactement ce que `layoutStroke` posait.
  xformStarted = false
  // Aimant de rotation (T19) : chaque geste repart LIBRE. Un cran tenu d'un
  // geste à l'autre ferait démarrer le suivant déjà collé, sans que rien ne
  // l'explique (leçon n°49 : un état de geste ne survit pas à son geste).
  xRotCran = null
  camera.dirty = true
}

/** La matrice de transformation ne fait-elle RIEN ?
 *
 * Lue aux deux points de décision, mais plus seule : l'OUVERTURE du geste
 * exige en plus le seuil de `DRAG_EPS_PX`, et le COMMIT exige que le geste ait
 * effectivement été ouvert (`xformStarted`). Les deux points restent d'accord
 * — « rien à écrire » y a la même signification — mais aucun ne se contente de
 * la matrice, qui sort de l'identité au premier pixel de tremblement. */
function isIdentityXform(tf: XformState): boolean {
  return tf.theta === 0 && tf.sx === 1 && tf.sy === 1 && tf.tx === 0 && tf.ty === 0
}

/**
 * BULLE DE LECTURE flottante, en px ÉCRAN. UNE seule pour tout le projet :
 * l'angle de la 3E et le seuil de l'Automatic (T6) y passent tous les deux.
 * Deux bulles auraient été deux états à éteindre, et l'une des deux aurait fini
 * par survivre à son geste (leçon n°49) — ici il n'y a qu'une sortie à tenir.
 */
function showLecture(texte: string, sx: number, sy: number): void {
  xformAngleEl.textContent = texte
  xformAngleEl.style.left = `${sx}px`
  xformAngleEl.style.top = `${sy}px`
  xformAngleEl.style.display = 'block'
}
function hideLecture(): void {
  xformAngleEl.style.display = 'none'
  // Fin de geste : le champ de la barre reprend l'angle de BOÎTE, la seule
  // grandeur d'angle qui SURVIT au geste (T17). Sans ça il resterait figé sur le
  // dernier angle de rotation, c'est-à-dire sur une grandeur qui n'existe plus.
  syncAngleBox()
}

/** Bulle de lecture d'angle près du haut de la boîte (transformée). */
function showXformAngle(theta: number): void {
  const b = selectionBBoxWorld()
  if (!b || !activeXform) return
  const [hwx, hwy] = pointBoite((b[0] + b[2]) / 2, b[1], b)
  const [twx, twy] = xformPoint(hwx, hwy, activeXform)
  let deg = Math.round((theta * 180) / Math.PI)
  deg = (((deg % 360) + 360) % 360) // → [0, 360)
  if (deg > 180) deg -= 360 // → (-180, 180]
  showLecture(
    `${deg}°`,
    camera.worldToScreenX(twx, twy),
    // Les 40 px sont un décalage d'ÉCRAN (la bulle se pose au-dessus du haut de
    // la fenêtre, pas au-dessus du haut de la boîte) : ils restent hors de la
    // projection, sans quoi la bulle tournerait autour de son ancre.
    camera.worldToScreenY(twx, twy) - 40,
  )
  // Le champ de la barre (T17) affiche la MÊME grandeur au même instant : deux
  // lectures d'angle qui divergeraient seraient un chiffre invérifiable
  // (leçon n°78). Il redit l'angle de BOÎTE dès que le geste se referme, par
  // `hideLecture` — les deux sorties de geste passent par elle.
  if (document.activeElement !== selAngleInput) selAngleInput.value = String(deg)
}

function updateXform(cx: number, cy: number, shift: boolean): void {
  if (!activeXform || !xHandle) return
  // SOUS LE SEUIL, LE GESTE N'EXISTE PAS : on ne touche pas même à la matrice.
  //
  // La borner plus bas (à l'ouverture seule) ne suffisait pas : la matrice a
  // d'autres lecteurs que la découpe. Le cadre de sélection la suit toujours
  // (`drawSelectionBox`), l'angle s'affiche (`showXformAngle`), et surtout les
  // traits qui vivent sur un MESH — épaisseur verrouillée, et TOUT en
  // `?legacy=1` — la suivent aussi (`layoutStrokeXform`) alors que l'encre
  // cuite en chunk, elle, ne bouge pas. On obtenait donc, sous le seuil, un
  // cadre qui se déforme sur de l'encre immobile, une sélection mixte qui se
  // DÉSOLIDARISE, puis un saut au franchissement. Et l'effet grandit quand la
  // sélection est petite à l'écran : sur une boîte de 20 px, 6 px de pointe
  // valent déjà ~30 % d'échelle.
  //
  // Le geste de DÉPLACEMENT est, lui, strictement invisible sous son seuil
  // (rien ne lit son offset avant l'ouverture). Les deux gestes ont désormais
  // la même règle : sous le seuil, il ne se passe RIEN.
  if (!xformStarted && Math.hypot(cx - xDownX, cy - xDownY) <= DRAG_EPS_PX) return
  const tf = activeXform
  const [wx, wy] = camera.screenToWorld(cx, cy)
  if (xHandle === 'boxrot') {
    /**
     * NŒUD JAUNE (T17) : le CADRE tourne, le CONTENU ne bouge pas. Rien n'est
     * muté — ni points, ni découpe en attente, ni pas d'historique : la boîte
     * n'est pas dans le document, c'est un instrument de visée. C'est pour ça
     * que ce cas sort AVANT le bloc « premier réglage réel » plus bas : il ne
     * doit pas ouvrir `beginSelectionDrag`, donc jamais matérialiser la découpe
     * ni sortir un trait du champ de chunks.
     */
    let ang = xStartBoxAngle + (Math.atan2(wy - tf.pivotY, wx - tf.pivotX) - xStartAngle)
    if (shift) ang = Math.round(ang / CRAN_15) * CRAN_15 // crans 15°, convention 3E
    else if (magnetisme) ang = aimanterAngle(ang) // collage doux, T19
    setSelBoxAngle(ang)
    showXformAngle(ang)
    camera.dirty = true
    return
  }
  /**
   * DISTORT (T18) — la poignée déplace des COINS, pas une échelle.
   *
   * Rien ne transite par la matrice de la 3E : `sx`, `sy`, `theta` restent à
   * l'identité, et `beginSelectionDrag` n'est JAMAIS appelé. C'est un choix
   * MESURÉ, pas une facilité — l'aperçu d'une homographie sur un mesh n'existe
   * pas : Pixi ne pose que des transformations affines, et déformer par sommet
   * exigerait de muter le buffer d'un mesh monté (leçon n°7 l'interdit) ou de
   * le remplacer à chaque frame. L'affine TANGENTE, elle, a été chiffrée au
   * banc : elle dérive de **3,98 à 8,57 px** pour un trait occupant un tiers de
   * la boîte, mais de **40,9 à 308,6 px** pour un trait qui la remplit. Un
   * aperçu qui ment de 300 px est pire que pas d'aperçu.
   *
   * Donc : pendant le geste, c'est le CADRE qui se déforme, sur une encre qui
   * ne bouge pas encore ; au lâcher, l'homographie EXACTE réécrit les points.
   * Divergence assumée avec Procreate (qui déforme du raster en direct) et
   * écrite au dossier.
   */
  if (distSrc !== null && distDst !== null) {
    const src = distSrc
    const dst = distDst
    const coins = COINS_POIGNEE[xHandle]
    if (coins) {
      // Le delta est pris en MONDE depuis le posé : additionner un déplacement
      // plutôt que poser la pointe SUR le coin, sinon le coin saute sous le
      // curseur au premier pixel (la poignée a un rayon d'accroche de 12 px).
      const [dwx, dwy] = camera.screenToWorld(xDownX, xDownY)
      for (const i of coins) {
        dst[i] = [src[i]![0] + (wx - dwx), src[i]![1] + (wy - dwy)]
      }
      if (!xformStarted) xformStarted = true // le geste EXISTE (rien n'est muté)
      camera.dirty = true
    }
    return
  }
  if (xHandle === 'rotate') {
    let ang = Math.atan2(wy - tf.pivotY, wx - tf.pivotX) - xStartAngle
    if (shift) ang = Math.round(ang / CRAN_15) * CRAN_15 // crans 15°
    else if (magnetisme) ang = aimanterAngle(ang) // collage doux, T19
    tf.theta = ang
    tf.sx = 1
    tf.sy = 1
    showXformAngle(ang) // lecture d'angle temps réel (Procreate)
  } else {
    const [hx, hy] = handleWorldPos(xHandle, xStartBox)
    const dpx0 = hx - tf.pivotX
    const dpy0 = hy - tf.pivotY
    const dpx1 = wx - tf.pivotX
    const dpy1 = wy - tf.pivotY
    /**
     * TABLE DES QUATRE CAS (T17) — `mode × ⇧` sur une poignée de COIN :
     *
     *   Uniforme + rien  → uniforme   (le comportement 3E, donc le neutre)
     *   Uniforme + ⇧     → libre      (le comportement 3E)
     *   Libre    + rien  → libre
     *   Libre    + ⇧     → uniforme
     *
     * ⇧ bascule TEMPORAIREMENT vers l'autre mode, il ne le change pas — d'où le
     * `!==` : un ou-exclusif, pas deux branches. Les poignées d'ARÊTE ne sont
     * pas concernées (un seul axe), dans les deux modes.
     */
    if (isCorner(xHandle) && (xformMode === 'uniform') !== shift) {
      const d0 = Math.hypot(dpx0, dpy0)
      const d1 = Math.hypot(dpx1, dpy1)
      const u = clampScale(d0 === 0 ? 1 : d1 / d0)
      tf.sx = u
      tf.sy = u
    } else if (tf.phi === 0) {
      tf.sx = scalesX(xHandle) ? clampScale(dpx0 === 0 ? 1 : dpx1 / dpx0) : 1
      tf.sy = scalesY(xHandle) ? clampScale(dpy0 === 0 ? 1 : dpy1 / dpy0) : 1
    } else {
      // BOÎTE INCLINÉE : le rapport se prend le long des axes de LA BOÎTE, pas
      // de ceux de l'écran — sans quoi tirer la poignée « est » d'une boîte à
      // 45° changerait les deux dimensions à la fois. C'est exactement ce que le
      // nœud jaune existe pour permettre (cadrer, puis étirer dans l'axe).
      const cs = Math.cos(tf.phi)
      const sn = Math.sin(tf.phi)
      const l0x = dpx0 * cs + dpy0 * sn
      const l0y = -dpx0 * sn + dpy0 * cs
      const l1x = dpx1 * cs + dpy1 * sn
      const l1y = -dpx1 * sn + dpy1 * cs
      tf.sx = scalesX(xHandle) ? clampScale(l0x === 0 ? 1 : l1x / l0x) : 1
      tf.sy = scalesY(xHandle) ? clampScale(l0y === 0 ? 1 : l1y / l0y) : 1
    }
    tf.theta = 0
  }
  // Premier réglage RÉEL — c'est ici, et pas au posé de la poignée, que la
  // découpe devient réelle et que les traits quittent le champ : une poignée
  // saisie puis relâchée sans rien régler laisse le document intact.
  // Le seuil est déjà franchi (sortie anticipée en tête
  // de fonction) ; reste à écarter le cas où la pointe a bougé sans que la
  // matrice change — une poignée d'arête tirée le long de son propre axe, par
  // exemple. Rien à écrire tant que la transformation ne fait rien.
  if (!xformStarted && !isIdentityXform(tf)) {
    xformStarted = true
    beginSelectionDrag()
  }
  camera.dirty = true
}

/**
 * APPLIQUE le Distort : l'homographie `src → dst`, point par point, sur toute la
 * sélection. UN pas d'undo, bit-exact par re-swap (doctrine 3E) — l'homographie
 * n'a pas d'inverse à rejouer, et c'est justement ce qui rend le re-swap
 * indispensable ici plutôt que confortable.
 *
 * ⚠️ MUR n°8, payé les yeux ouverts et ÉCRIT. Le troisième canal de chaque point
 * (rayon baké, ou pression) n'est PAS touché : la LARGEUR du trait suit
 * l'échelle GLOBALE (via `drawZoom`) et pas l'échelle LOCALE. Sous une
 * perspective, une extrémité peut donc être trop épaisse par rapport à l'autre.
 * Chiffré au banc (`facteurLocal` aux quatre coins) : **×1,7 en perspective
 * douce, ×1,93 sur un coin libre, ×31,6 en perspective forte**.
 *
 * L'alternative, nommée et non retenue : multiplier chaque rayon par
 * `facteurLocal(H, p) / echelle`. Elle exige que le troisième canal SOIT un
 * rayon, donc de BAKER d'abord — ce qui déplace le dernier point de 3,255 px
 * monde et change le nombre de points (mesuré en T16b). On échangerait une
 * infidélité de largeur contre une mutation de géométrie sur un geste qui n'en
 * demandait pas. La décision revient à Reda ; le chiffre est au dossier.
 */
/**
 * Le quad est-il CONVEXE (donc non croisé, et sans coin rentrant) ?
 *
 * Les quatre produits vectoriels des arêtes consécutives doivent avoir le même
 * signe. Un zéro est toléré — trois sommets alignés aplatissent le quad sans le
 * croiser, et la forme close rend alors l'identité plutôt qu'une absurdité.
 */
function quadConvexe(q: Quad): boolean {
  let pos = false
  let neg = false
  for (let i = 0; i < 4; i++) {
    const a = q[i]!
    const b = q[(i + 1) % 4]!
    const c = q[(i + 2) % 4]!
    const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
    if (z > 0) pos = true
    else if (z < 0) neg = true
  }
  return !(pos && neg)
}

/**
 * LES PLANS DE COUPE, TRANSPORTÉS PAR LE DISTORT. Rend la brosse à poser sur le
 * `StrokeGeom` du morceau distordu — la MÊME quand il n'y a aucun plan, auquel
 * cas cette fonction ne calcule rien.
 *
 * Une homographie n'a pas de partie linéaire unique : elle en a une PAR POINT.
 * Chaque plan est donc transporté par la jacobienne prise à SON ANCRE — le
 * PREMIER point du trait pour `cutStartDir`, le DERNIER pour `cutEndDir`, parce
 * que c'est exactement là que `tessellate.ts` pose ses deux plans (`subX[0]` et
 * `subX[m−1]`). Prendre une jacobienne unique au centre, comme le fait `echelle`
 * pour le rayon, remettrait le mur n°8 sur un azimut : en perspective les deux
 * bouts ne tournent pas du même angle.
 *
 * Transportées comme des TANGENTES (`J·d`), c'est-à-dire par la même convention
 * que `xformDirection` chez le jumeau `applyXformToStroke` — deux conventions
 * pour la même grandeur divergeraient au premier correctif appliqué à une seule
 * (leçon n°66).
 *
 * ⚠️ RÉSERVE OUVERTE, ET ELLE N'EST PAS UN RÉSIDU : le tessellateur se sert de
 * ces directions comme de NORMALES DE PLAN, qui se transportent en `J⁻ᵀ·d` et
 * non en `J·d`. Les deux coïncident pour toute SIMILITUDE (rotation, miroir,
 * échelle uniforme) et divergent dès qu'il y a cisaillement. J'avais écrit
 * « divergent en cisaillement » sans chiffre, ce qui la faisait lire comme un
 * détail ; la relecture adverse l'a mesurée, et l'ordre de grandeur est celui du
 * défaut que cette fonction corrige :
 *
 *   rotation pure (témoin)          |  0°
 *   le Distort du banc (coin tiré de 46, 28) | **35°**
 *   un tirage fort                  | **90°**
 *
 * Non traité ici, et le choix est délibéré : corriger `J·d` → `J⁻ᵀ·d` ICI
 * SEULEMENT rouvrirait la leçon n°66 qu'on vient de refermer — les deux jumeaux
 * doivent changer ENSEMBLE, avec un banc qui distingue les deux formules (celui
 * d'aujourd'hui ne le fait pas : il n'exerce que le quart de tour, où
 * `J⁻ᵀ = J`). C'est un diff à part, et il est plus gros qu'il n'en a l'air.
 *
 * Direction dégénérée ou non finie ⇒ `undefined` : le tessellateur retombe sur
 * sa devinette, c'est-à-dire sur un embout redevenu rond — le défaut CONNU,
 * jamais une amputation.
 */
function brosseDistordue(s: StrokeRec, H: Homographie): BrushOptions {
  const ds = s.brush.cutStartDir
  const de = s.brush.cutEndDir
  if (ds === undefined && de === undefined) return s.brush
  const n = s.points.length / 3
  /** Le plan `d`, transporté par la jacobienne au point d'indice `i`. Le repère
   * local ne fait qu'une translation et une homothétie POSITIVE entre les points
   * et le monde : une direction y est invariante, on n'a donc à convertir que la
   * POSITION de l'ancre. */
  const porter = (d: [number, number] | undefined, i: number): [number, number] | undefined => {
    if (d === undefined || n < 1) return undefined
    const wx = s.originX + s.points[i * 3]! / s.drawZoom
    const wy = s.originY + s.points[i * 3 + 1]! / s.drawZoom
    const j = jacobienneEn(H, wx, wy)
    const rx = j.a * d[0] + j.b * d[1]
    const ry = j.d * d[0] + j.e * d[1]
    const L = Math.hypot(rx, ry)
    // `!(L > 1e-9)` et non `L < 1e-9` : la première forme attrape AUSSI NaN
    // (même idiome que `xformDirection`).
    return !(L > 1e-9) ? undefined : [rx / L, ry / L]
  }
  return { ...s.brush, cutStartDir: porter(ds, 0), cutEndDir: porter(de, n - 1) }
}

function appliquerDistort(): void {
  if (distSrc === null || distDst === null) return
  const src = distSrc
  const dst = distDst
  distSrc = null
  distDst = null
  /**
   * GARDE DE CONVEXITÉ — AVANT toute mutation, et c'est tout l'intérêt de la
   * placer ici (relevé par la garde du chemin chaud).
   *
   * Un quad cible croisé, ou dont un coin est tiré à l'intérieur, place la LIGNE
   * DE FUITE de l'homographie EN TRAVERS du quadrilatère source : le
   * dénominateur `w` y passe par zéro, et les points voisins partent à des
   * coordonnées sans rapport avec le dessin (mesuré : jusqu'à **×267** de la
   * boîte). Ces coordonnées-là ne resteraient pas en l'air — elles entrent dans
   * `setStrokeGeometry`, donc dans les bornes monde, donc dans l'index spatial,
   * qui se retrouverait avec une cellule grande comme le document.
   *
   * Le refus est ANNONCÉ (leçon n°64) et RIEN n'est touché : ni découpe
   * matérialisée, ni point réécrit, ni pas d'historique. Le geste se rejoue.
   *
   * L'APERÇU, lui, reste libre pendant le glissement : le cadre suit les coins
   * où qu'on les emmène, cohérent avec « le cadre se déforme, l'encre attend ».
   * On ne bride pas la main, on refuse d'écrire une géométrie impossible.
   */
  if (!quadConvexe(dst)) {
    toast('Déformation impossible : les coins se croisent')
    camera.dirty = true
    return
  }
  // Distort MUTE : la découpe en attente devient réelle d'abord (même contrat
  // que le retournement et la rotation exacte).
  materializeSelection()
  const ids = [...selected].filter((s) => !s.deleted).map((s) => s.id)
  if (ids.length === 0) {
    sealPendingSplitOp()
    return
  }
  const H = quadHomographie(src, dst)
  // ÉCHELLE de référence, prise au CENTRE du quad source : elle ne sert qu'à
  // choisir un `drawZoom` qui garde les coordonnées locales dans une plage
  // saine. La géométrie, elle, est exacte — tout l'écart local est absorbé dans
  // les points, qui peuvent représenter n'importe quelle position.
  const cx = (src[0][0] + src[2][0]) / 2
  const cy = (src[0][1] + src[2][1]) / 2
  const echelle = facteurLocal(H, cx, cy) || 1
  const before = ids.map((id) => snapshotGeom(strokes[id]!))
  const after: StrokeGeom[] = []
  for (const id of ids) {
    const s = strokes[id]!
    const n = s.points.length / 3
    const np = new Float32Array(s.points.length)
    const newDrawZoom = s.drawZoom / echelle
    const [nox, noy] = appliquerH(H, s.originX, s.originY)
    for (let i = 0; i < n; i++) {
      const wx = s.originX + s.points[i * 3]! / s.drawZoom
      const wy = s.originY + s.points[i * 3 + 1]! / s.drawZoom
      const [nwx, nwy] = appliquerH(H, wx, wy)
      np[i * 3] = (nwx - nox) * newDrawZoom
      np[i * 3 + 1] = (nwy - noy) * newDrawZoom
      // Troisième canal INCHANGÉ — cf. le mur n°8 ci-dessus.
      np[i * 3 + 2] = s.points[i * 3 + 2]!
    }
    // `brosseDistordue` LIT `s` avant que `setStrokeGeometry` ne le réécrive :
    // l'ancre de chaque plan doit être prise dans le repère où ce plan vit.
    after.push({
      points: np,
      originX: nox,
      originY: noy,
      drawZoom: newDrawZoom,
      brush: brosseDistordue(s, H),
    })
  }
  for (let i = 0; i < ids.length; i++) setStrokeGeometry(strokes[ids[i]!]!, after[i]!)
  pushGestureOp({ type: 'transform', ids, before, after })
  persist.schedulePending()
  camera.dirty = true
}

function commitXform(): void {
  const tf = activeXform
  const was = xforming
  // Le geste a-t-il RÉELLEMENT été ouvert ? C'est `xformStarted`, pas la
  // matrice : depuis que l'ouverture exige aussi le seuil de `DRAG_EPS_PX`,
  // une matrice peut être non identitaire alors que `beginSelectionDrag` n'a
  // jamais tourné — les traits n'ont donc pas quitté le champ, et les réécrire
  // ici les corromprait. Capturé AVANT la remise à zéro ci-dessous.
  const started = xformStarted
  xforming = false
  xformStarted = false
  xRotCran = null // aimant de rotation relâché avec le geste (T19, leçon n°49)
  xHandle = null
  activeXform = null
  hideLecture()
  // DISTORT (T18) : il ne passe pas par la matrice, donc pas par
  // `applyTransformOp`. Et il n'a rien sorti du champ de chunks, donc rien à y
  // remettre — d'où sa sortie AVANT `endSelectionDrag`. Un quad qui n'a pas
  // bougé ne pousse aucun pas (même règle que l'identité juste en dessous).
  if (distSrc !== null && distDst !== null) {
    const dst = distDst
    const bouge = distSrc.some((p, i) => p[0] !== dst[i]![0] || p[1] !== dst[i]![1])
    if (was && started && bouge) appliquerDistort()
    else {
      distSrc = null
      distDst = null
      sealPendingSplitOp()
    }
    camera.dirty = true
    return
  }
  if (!was || !tf) return
  const identity = !started || isIdentityXform(tf)
  if (identity) {
    endSelectionDrag() // rien à réécrire : les traits reviennent au champ tels quels
    sealPendingSplitOp() // la poignée saisie a pu matérialiser : op poussée seule
    camera.dirty = true
    return
  }
  applyTransformOp(tf)
}

/** Interrompt un geste de transformation SANS commit (Échap, changement
 * d'outil, désélection) : les points n'ont pas changé ; `endSelectionDrag`
 * (appelé juste après par le caller) remet les traits au champ tels quels. */
function cancelXform(): void {
  // Le nœud jaune (T17) n'écrit rien dans le document, mais il écrit un ÉTAT :
  // une interruption doit donc le rendre comme elle rend les autres. Lu AVANT
  // la remise à zéro de `xHandle`, sinon on ne saurait plus quel geste on
  // annule. (`clearSelection` appelle cette fonction puis remet l'angle à 0 :
  // les deux sorties sont d'accord, l'ordre les départage.)
  if (xHandle === 'boxrot') setSelBoxAngle(xStartBoxAngle)
  // Distort abandonné : le quad cible meurt avec le geste. Rien d'autre à
  // défaire — il n'a muté ni points, ni champ, ni historique (c'est tout
  // l'intérêt de l'appliquer au lâcher plutôt qu'en direct).
  distSrc = null
  distDst = null
  xforming = false
  xformStarted = false
  xRotCran = null // aimant de rotation relâché avec le geste (T19, leçon n°49)
  xHandle = null
  activeXform = null
  hideLecture()
}

/** Retourne la sélection (bouton barre) autour de son centre — op immédiate. */
function flipSelection(horizontal: boolean): void {
  materializeSelection() // le retournement MUTE : la découpe devient réelle
  const b = selectionBBoxWorld()
  if (!b) {
    sealPendingSplitOp()
    return
  }
  applyTransformOp({
    pivotX: (b[0] + b[2]) / 2,
    pivotY: (b[1] + b[3]) / 2,
    theta: 0,
    sx: horizontal ? -1 : 1,
    sy: horizontal ? 1 : -1,
    tx: 0,
    ty: 0,
    // Le retournement reste dans les axes de l'ÉCRAN, y compris sous une boîte
    // inclinée : « Retourner H » est un geste de miroir, pas une échelle cadrée.
    // Décision écrite plutôt que déduite du fait que `phi` valait 0 avant la T17.
    phi: 0,
  })
}

/** Réinitialise la sélection à sa géométrie d'origine (au moment du lasso). */
function resetSelection(): void {
  const ids = [...selected].filter((s) => !s.deleted && selOriginal.has(s.id)).map((s) => s.id)
  if (ids.length === 0) return
  const before = ids.map((id) => snapshotGeom(strokes[id]!))
  if (before.every((g, i) => g.points === selOriginal.get(ids[i]!)!.points)) return // déjà à l'origine
  for (const id of ids) setStrokeGeometry(strokes[id]!, selOriginal.get(id)!)
  const after = ids.map((id) => snapshotGeom(strokes[id]!))
  history.push({ type: 'transform', ids, before, after })
  persist.schedulePending()
  camera.dirty = true
}

// ————————————————————— SIMPLIFIER un tracé (vague 6, T16b) —————————————————————
// (Les bornes du curseur et `simplifyTol` vivent en tête de module, au-dessus de
// `tools.install` : `syncSimplify` est appelée depuis `syncSelectionBar`, donc
// depuis le couloir `tools.install → clearSelection` — leçon n°11.)

/** Les traits sur lesquels Simplifier travaille : la sélection VIVANTE, gommes
 * comprises (leçon n°53 — une bande de gomme sculpte l'encre, elle fait partie
 * du dessin que la sélection transporte). Les traits verrouillés en sont déjà
 * absents par construction (T15 : ils ne se sélectionnent pas). */
function traitsASimplifier(): StrokeRec[] {
  const out: StrokeRec[] = []
  for (const s of selected) if (!s.deleted) out.push(s)
  return out
}

interface BilanSimplification {
  traits: number
  traitsMesures: number
  ptsAvant: number
  ptsApres: number
  deviation: number
}

/**
 * Ce que la tolérance courante COÛTERAIT — sans rien muter. Sert deux fois : à
 * la lecture du popover (aperçu, borné par le budget) et à l'application
 * elle-même (budget levé), pour que le chiffre annoncé et le chiffre appliqué
 * sortent du MÊME code. Deux calculs auraient fini par ne plus dire la même
 * chose, et rien à l'écran ne l'aurait montré (doctrine 4.9).
 */
function bilanSimplification(cibles: StrokeRec[], tol: number, budget: number): BilanSimplification {
  const b: BilanSimplification = { traits: cibles.length, traitsMesures: 0, ptsAvant: 0, ptsApres: 0, deviation: 0 }
  for (const s of cibles) {
    if (b.ptsAvant >= budget) break
    let baked = simplifyBakeMemo.get(s.id)
    if (baked === undefined) {
      baked = bakeRadius(s.points, s.brush)
      simplifyBakeMemo.set(s.id, baked)
    }
    const r = simplifyBaked(baked, tol)
    b.traitsMesures++
    b.ptsAvant += baked.length / 3
    b.ptsApres += r.points.length / 3
    if (r.deviation > b.deviation) b.deviation = r.deviation
  }
  return b
}

/** SEUL écrivain de la tolérance. Quantifiée au vingtième de pixel — le pas du
 * curseur — pour que reposer le pouce au même endroit ne relance pas un bilan. */
function setSimplifyTol(v: number): void {
  const n = Math.round(Math.min(SIMPLIFY_MAX_PX, Math.max(0, v)) * 20) / 20
  if (n === simplifyTol) return
  simplifyTol = n
  sauverSimplifyTol()
  syncSimplify()
}

function syncSimplify(): void {
  const sl = document.getElementById('sel-simp-tol') as HTMLInputElement | null
  const val = document.getElementById('sel-simp-val')
  const lec = document.getElementById('sel-simp-lecture')
  if (sl) sl.value = String(simplifyTol)
  if (val) val.textContent = `${simplifyTol.toFixed(2).replace('.', ',')} px`
  if (!lec) return
  /**
   * LA LECTURE ne se recalcule que PANNEAU OUVERT. Deux raisons, et la seconde
   * est la vraie :
   *
   * - le coût. Cette fonction est désormais appelée par `syncSelectionBar`,
   *   donc à chaque changement de sélection, et le bilan BAKE la sélection
   *   entière : un ⌘A sur un gros document paierait `bakeRadius` pour un
   *   panneau que personne ne regarde. Fermé, on ne calcule rien du tout.
   * - le boot. Le reflet du curseur au-dessus doit tourner au chargement (il
   *   pose la valeur relue du disque) ; le bilan, lui, n'a rien à dire tant que
   *   le panneau est fermé, et le texte écrit dans `index.html` reste le bon.
   *
   * L'état est lu sur la CLASSE, comme `togglePopover` relit la sienne : c'est
   * le seul endroit où l'ouverture d'un popover est écrite.
   */
  if (!document.getElementById('sel-simplify')?.classList.contains('ouvert')) return
  const cibles = traitsASimplifier()
  if (cibles.length === 0) {
    lec.textContent = 'Sélectionnez des traits.'
    return
  }
  if (simplifyTol === 0) {
    // NEUTRE = COURT-CIRCUIT (leçon n°76) : à 0 on ne fait pas tourner la
    // machinerie pour annoncer qu'elle ne fera rien.
    lec.textContent = `${cibles.length} trait(s) — tolérance 0 : rien ne serait retiré.`
    return
  }
  const b = bilanSimplification(cibles, simplifyTol, SIMPLIFY_BUDGET_PTS)
  const pct = b.ptsAvant > 0 ? Math.round((1 - b.ptsApres / b.ptsAvant) * 1000) / 10 : 0
  const portee =
    b.traitsMesures < b.traits ? ` (aperçu sur ${b.traitsMesures} trait(s) sur ${b.traits})` : ''
  lec.textContent =
    `−${String(pct).replace('.', ',')} % de points · déviation max ` +
    `${b.deviation.toFixed(2).replace('.', ',')} px${portee}`
}

const LS_SIMPLIFY = 'encre-simplify-v1'
function sauverSimplifyTol(): void {
  try {
    localStorage.setItem(LS_SIMPLIFY, String(simplifyTol))
  } catch {
    // navigation privée, quota : le réglage vit le temps de la session
  }
}
/** Relecture DÉFENSIVE (leçon n°80) : hors bornes, illisible ou absent ⇒ la
 * valeur d'usine, NOMMÉE dans la console. Un curseur de géométrie relu de
 * travers réécrirait des tracés d'un cran que personne n'a demandé. */
function chargerSimplifyTol(): void {
  let brut: string | null = null
  try {
    brut = localStorage.getItem(LS_SIMPLIFY)
  } catch {
    return
  }
  if (brut === null) return
  const v = Number(brut)
  if (Number.isFinite(v) && v >= 0 && v <= SIMPLIFY_MAX_PX) simplifyTol = Math.round(v * 20) / 20
  else console.warn(`[encre] tolérance de simplification invalide au stockage (${brut}) — valeur d'usine`)
}

/**
 * APPLIQUE la simplification à la sélection. Un pas d'undo, bit-exact par
 * RE-SWAP des `Float32Array` (doctrine 3E) : rien n'est recalculé à l'annulation.
 *
 * Le mur de la rangée est payé dans `simplifyBaked` — on ne fabrique aucun
 * point, donc chaque sommet gardé garde SON rayon baké (leçon n°59). Ce qui
 * reste ici, c'est le passage au régime baké : un trait dont la largeur venait
 * de la pression devient un trait dont les points SONT la ligne centrale, et
 * c'est pour ça que l'op porte aussi la brosse (`StrokeGeom.brush`).
 *
 * Mesuré au banc : le bakage SEUL (tolérance 0) est bit-identique au pixel sur
 * les trois tracés — 0 px différent sur 6 198 / 35 239 / 31 858 d'encre. C'est
 * la contre-preuve qui qualifie la sonde (leçon n°75) autant que la garantie
 * que ce passage de régime ne déplace rien par lui-même.
 */
function simplifierSelection(): void {
  // MÊME verrou de geste que la barre de sélection, ⌘C/⌘X et Annuler/Rétablir —
  // mais posé DANS la commande et non sur son bouton : celui-ci vit dans un
  // popover, donc hors du câblage qui porte déjà le verrou pour les actions de
  // la barre. Un invariant invoqué comme preuve doit tenir sur tous ses points
  // d'entrée, et le prochain appelant (raccourci, QuickMenu) l'hérite ici.
  if (gestureActive()) {
    toast('Terminez le geste pour simplifier')
    return
  }
  if (simplifyTol === 0) {
    toast('Tolérance à 0 — rien à simplifier')
    return
  }
  // Simplifier MUTE : une découpe en attente devient réelle d'abord, exactement
  // comme pour un retournement (`flipSelection`).
  materializeSelection()
  const cibles = traitsASimplifier()
  if (cibles.length === 0) {
    sealPendingSplitOp()
    toast('Rien à simplifier — la sélection est vide')
    return
  }
  const ids: number[] = []
  const before: StrokeGeom[] = []
  const after: StrokeGeom[] = []
  let ptsAvant = 0
  let ptsApres = 0
  let deviation = 0
  for (const s of cibles) {
    const baked = simplifyBakeMemo.get(s.id) ?? bakeRadius(s.points, s.brush)
    const r = simplifyBaked(baked, simplifyTol)
    // Rien retiré : on ne touche PAS au trait. Le repasser en régime baké pour
    // rien serait une mutation de document à zéro pixel de différence — le
    // churn que la 2bis a appris à refuser.
    if (r.points.length >= baked.length) continue
    // Le repère d'un trait est relatif à SON premier point — et le premier point
    // BAKÉ n'est pas forcément le premier point brut (perfect-freehand saute le
    // départ tant que la longueur parcourue n'atteint pas `size`, leçon n°59).
    // On rebase donc, exactement comme `splitStroke`.
    const fx = r.points[0]!
    const fy = r.points[1]!
    const local = new Float32Array(r.points.length)
    for (let j = 0; j < r.points.length / 3; j++) {
      local[j * 3] = r.points[j * 3]! - fx
      local[j * 3 + 1] = r.points[j * 3 + 1]! - fy
      local[j * 3 + 2] = r.points[j * 3 + 2]!
    }
    ids.push(s.id)
    before.push({ ...snapshotGeom(s), brush: s.brush })
    after.push({
      points: local,
      originX: s.originX + fx / s.drawZoom,
      originY: s.originY + fy / s.drawZoom,
      drawZoom: s.drawZoom,
      brush: bakedBrush(s.brush),
    })
    ptsAvant += baked.length / 3
    ptsApres += r.points.length / 3
    if (r.deviation > deviation) deviation = r.deviation
  }
  if (ids.length === 0) {
    sealPendingSplitOp()
    toast('Rien à retirer à cette tolérance')
    return
  }
  for (let i = 0; i < ids.length; i++) setStrokeGeometry(strokes[ids[i]!]!, after[i]!)
  // Fusionnée avec la découpe que la matérialisation vient de pousser = UN pas
  // d'undo pour un seul clic (même contrat que `applyTransformOp`).
  pushGestureOp({ type: 'transform', ids, before, after })
  persist.schedulePending()
  simplifyBakeMemo.clear() // les tracés mémorisés ne décrivent plus ces traits
  camera.dirty = true
  const pct = Math.round((1 - ptsApres / ptsAvant) * 1000) / 10
  toast(
    `${ids.length} trait(s) simplifié(s) : −${String(pct).replace('.', ',')} % de points, ` +
      `déviation max ${deviation.toFixed(2).replace('.', ',')} px`,
  )
  syncSimplify()
}

/**
 * Trace la FRONTIÈRE de sélection en pointillés (px écran, longueur constante
 * quel que soit le zoom). Rendue depuis le MONDE à chaque frame : elle reste
 * collée au dessin quand la caméra bouge.
 *
 * La PHASE des tirets traverse les sommets. Sans ça, un lasso à main levée —
 * des centaines de micro-segments, souvent plus courts qu'un tiret — rendrait
 * un trait PLEIN, ce qui ne le distinguerait pas du tracé en cours.
 */
function drawSelectionLasso(): void {
  const w = selLassoWorld
  const ch = chemin
  if ((!w || w.length < 6) && ch === null) {
    clearLassoGfx()
    return
  }
  // Rien n'a bougé depuis le tracé précédent : le contenu de `lassoGfx` est
  // déjà le bon. La clef, ce sont TOUTES les grandeurs dont le tracé dépend —
  // ni plus ni moins, et la liste se lit sur le type de `lassoDrawn`, jamais
  // dans ce commentaire (il en annonçait cinq, la T5 en a ajouté trois : le
  // chemin ouvert et son survol comptent autant que le repère écran, puisqu'ils
  // se dessinent ici aussi). Un garde d'égalité se pose sur TOUS les membres de
  // la grandeur — leçon n°85. Mesuré sur une sélection vivante à 300 sommets,
  // caméra immobile : le coût par frame de la frontière passe de 0,4 ms à 0.
  const d = lassoDrawn
  const phase = antsPhase()
  if (
    d !== null &&
    d.w === w &&
    d.ch === ch &&
    d.pres === cheminPres &&
    d.feather === selFeather &&
    d.phase === phase &&
    d.x === camera.x &&
    d.y === camera.y &&
    d.zoom === camera.zoom &&
    d.angle === camera.angle &&
    d.vw === camera.viewW &&
    d.vh === camera.viewH
  ) {
    return
  }
  const t0 = performance.now()
  clearLassoGfx()
  // Un chemin OUVERT veut dire « pas encore validé » : la frontière s'affiche
  // alors dans son style PROVISOIRE (T9). C'est la seule façon de distinguer
  // « voilà ce que ça donnerait » de « voilà ce qui est pris », et sans elle un
  // polygonal à mi-parcours et une sélection finie sont le même écran.
  if (w && w.length >= 6) dessinerFrontiere(w, phase, ch !== null)
  if (ch !== null) dessinerChemin(ch)
  frontiereStats.rebuilds++
  frontiereStats.sommets = (w ? w.length / 2 : 0) + (ch ? ch.length / 2 : 0)
  frontiereStats.dernierMs = +(performance.now() - t0).toFixed(3)
  if (frontiereStats.dernierMs > frontiereStats.pireMs) frontiereStats.pireMs = frontiereStats.dernierMs
  lassoDrawn = {
    w,
    ch,
    pres: cheminPres,
    feather: selFeather,
    phase,
    x: camera.x,
    y: camera.y,
    zoom: camera.zoom,
    angle: camera.angle,
    vw: camera.viewW,
    vh: camera.viewH,
  }
}

/**
 * HALO DE FEATHER (T8) — le bord adouci, et rien d'autre.
 *
 * Trois passes concentriques sur le MÊME contour plein (jamais les tirets) :
 * largeur croissante, alpha décroissant. Trois et pas trente : le dégradé se
 * lit dès la troisième et chaque passe coûte un contour entier. C'est la
 * version la moins chère qui se VOIT, ce que la rangée demandait de chiffrer
 * avant d'écrire — le contour plein est `n` `lineTo`, là où la passe en tirets
 * en fait `longueur / 10`, soit l'essentiel du coût de cette fonction.
 *
 * Dessiné AVANT les tirets, donc dessous : le halo est un fond, pas un
 * second bord qui viendrait concurrencer la frontière.
 */
function dessinerHalo(n: number, sx: (i: number) => number, sy: (i: number) => number): void {
  const COUCHES = 3
  for (let c = COUCHES; c >= 1; c--) {
    const f = c / COUCHES
    lassoGfx.moveTo(sx(0), sy(0))
    for (let i = 1; i < n; i++) lassoGfx.lineTo(sx(i), sy(i))
    lassoGfx.lineTo(sx(0), sy(0)) // fermé, comme la frontière
    lassoGfx.stroke({
      color: ACCENT_GPU,
      width: selFeather * 2 * f,
      // L'alpha DÉCROÎT avec la largeur : les couches se recouvrent, donc la
      // plus étroite reçoit la somme des trois et le bord s'éteint vers
      // l'extérieur. Faible par couche (0,18 au plus) — trois couches
      // saturées feraient un bourrelet opaque, pas un halo.
      alpha: 0.18 * (1 - f) + 0.06,
      cap: 'round',
      join: 'round',
    })
  }
}

/**
 * La frontière FERMÉE, en pointillés.
 *
 * `decalage` est la phase de départ des tirets (T9) : à 0 le tracé est celui de
 * la tranche 2, au demi-pixel près et donc AU BIT. `provisoire` distingue un
 * chemin encore ouvert d'une sélection validée (T9) — motif plus fin, trait
 * plus léger : « voilà ce que ça donnerait » ne doit pas ressembler à « voilà ce
 * qui est pris ».
 */
function dessinerFrontiere(w: number[], decalage = 0, provisoire = false): void {
  // Le motif du PROVISOIRE est plus serré ET son total reste 10 px : la phase
  // des fourmis, exprimée dans le même modulo, reste valable pour les deux.
  const DASH = provisoire ? 3 : 6
  const GAP = provisoire ? 7 : 4
  const n = w.length / 2
  // FEATHER = 0 : court-circuit AVANT toute allocation (leçon n°76). Le rendu
  // est alors bit-identique à celui d'avant la tranche.
  if (selFeather > 0) {
    dessinerHalo(
      n,
      (i) => camera.worldToScreenX(w[i * 2]!, w[i * 2 + 1]!),
      (i) => camera.worldToScreenY(w[i * 2]!, w[i * 2 + 1]!),
    )
  }
  // Les fourmis MARCHENT : la phase de départ recule quand le temps avance, ce
  // qui fait courir les tirets dans le sens du tracé. Sans le `+ DASH + GAP` le
  // modulo d'un négatif resterait négatif en JS, et `phase < DASH` mentirait.
  let phase = (DASH + GAP - (decalage % (DASH + GAP))) % (DASH + GAP)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n // fermé : le dernier segment revient au premier point
    const ax = camera.worldToScreenX(w[i * 2]!, w[i * 2 + 1]!)
    const ay = camera.worldToScreenY(w[i * 2]!, w[i * 2 + 1]!)
    const bx = camera.worldToScreenX(w[j * 2]!, w[j * 2 + 1]!)
    const by = camera.worldToScreenY(w[j * 2]!, w[j * 2 + 1]!)
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy)
    if (!(len > 1e-6)) continue // `!(… > …)` attrape aussi NaN (cf. tessOptionsFor)
    const ux = dx / len
    const uy = dy / len
    let t = 0
    while (t < len) {
      const on = phase < DASH
      const step = Math.min(on ? DASH - phase : DASH + GAP - phase, len - t)
      if (on) {
        lassoGfx.moveTo(ax + ux * t, ay + uy * t)
        lassoGfx.lineTo(ax + ux * (t + step), ay + uy * (t + step))
      }
      t += step
      phase = (phase + step) % (DASH + GAP)
    }
  }
  // Épaisseur en px ÉCRAN, donc constante à tout zoom : `lassoGfx` vit sur le
  // `stage` et ne subit aucun transform de caméra (vérifié — les sommets y sont
  // déjà projetés à la main, ligne par ligne, au-dessus).
  lassoGfx.stroke({ color: ACCENT_GPU, width: provisoire ? 1 : 1.5, alpha: provisoire ? 0.65 : 1 })
}

/**
 * L'INDICATEUR du chemin ouvert (T5) : ses deux nœuds utiles.
 *
 * Le nœud de DÉPART est un anneau — c'est la cible de la fermeture, et il se
 * REMPLIT quand la pointe est assez près pour fermer (le survol et le seuil
 * sont le même `NODE_TOL_PX`). Le DERNIER nœud est un point plein : c'est là
 * qu'on repose la pointe pour reprendre le tracé.
 *
 * Sous trois sommets il n'y a pas encore de frontière à dessiner (pas de
 * polygone) : la polyligne du chemin est alors tracée elle-même, sans quoi un
 * polygonal à deux taps serait invisible. Au-delà, la frontière fermée passe
 * déjà par ces points — la redessiner serait un second tracé pour la même
 * géométrie, donc une seconde vérité à tenir d'accord.
 */
function dessinerChemin(w: number[]): void {
  const n = w.length / 2
  const sx = (i: number): number => camera.worldToScreenX(w[i * 2]!, w[i * 2 + 1]!)
  const sy = (i: number): number => camera.worldToScreenY(w[i * 2]!, w[i * 2 + 1]!)
  if (n < 3) {
    if (n >= 2) {
      lassoGfx.moveTo(sx(0), sy(0))
      for (let i = 1; i < n; i++) lassoGfx.lineTo(sx(i), sy(i))
      lassoGfx.stroke({ color: ACCENT_GPU, width: 1.5 })
    }
  }
  lassoGfx.circle(sx(n - 1), sy(n - 1), 3).fill({ color: ACCENT_GPU })
  lassoGfx
    .circle(sx(0), sy(0), NODE_R)
    .fill({ color: cheminPres && n >= 3 ? ACCENT_GPU : 0xffffff })
    .stroke({ color: ACCENT_GPU, width: 1.5 })
}

function drawSelectionBox(): void {
  selGfx.clear()
  const b = selectionBBoxWorld()
  if (!b) return
  const toScreen = (wx: number, wy: number): [number, number] => {
    let x = wx
    let y = wy
    if (activeXform) [x, y] = xformPoint(wx, wy, activeXform)
    return [camera.worldToScreenX(x, y), camera.worldToScreenY(x, y)]
  }
  // cadre : 4 coins transformés par la matrice pendant un geste (le rectangle
  // tourne/s'échelle avec le contenu, façon Procreate) — et INCLINÉS de l'angle
  // de boîte depuis la T17. `pointBoite` rend ses arguments à angle nul, donc le
  // cadre de la 3E ne bouge pas d'un pixel tant que le nœud jaune n'a rien fait.
  // DISTORT (T18) : pendant le geste, le cadre EST le quad cible — c'est lui,
  // et lui seul, qui montre ce que le lâcher fera. Les quatre coins sortent donc
  // de `distDst` au lieu de la bbox, et `toScreen` n'a plus de matrice à
  // appliquer (`activeXform` reste à l'identité sur ce chemin).
  const qd = distDst
  const q0 = qd ? qd[0] : pointBoite(b[0], b[1], b)
  const q1 = qd ? qd[1] : pointBoite(b[2], b[1], b)
  const q2 = qd ? qd[2] : pointBoite(b[2], b[3], b)
  const q3 = qd ? qd[3] : pointBoite(b[0], b[3], b)
  const c0 = toScreen(q0[0], q0[1])
  const c1 = toScreen(q1[0], q1[1])
  const c2 = toScreen(q2[0], q2[1])
  const c3 = toScreen(q3[0], q3[1])
  selGfx
    .poly([c0[0], c0[1], c1[0], c1[1], c2[0], c2[1], c3[0], c3[1]], true)
    .stroke({ color: ACCENT_GPU, width: 1.5 })
  /**
   * GUIDES D'ACCROCHAGE (T19). Une ligne pleine largeur/hauteur d'écran, BLEUE
   * quand la boîte s'aligne sur un trait voisin, JAUNE sur un axe du canvas ou
   * le centre de la vue — le jaune du nœud de boîte, pas un second jaune.
   *
   * L'indicateur est l'ÉVÉNEMENT et non un état : `snapGuideXv` est réécrit à
   * chaque `pointermove` depuis la pose courante, donc la ligne s'allume au
   * moment où ça mord et s'éteint dès que ça décroche. Rien à éteindre à la
   * main sur les sorties d'une sélection — seulement à la fin du glissement,
   * où `finSnapBoite` rend les deux valeurs à NaN.
   */
  // Ces deux lignes sont des AXES DU MONDE (« x = cette valeur »), pas des axes
  // de l'écran : sous canevas tourné elles penchent avec le document, sinon
  // elles montreraient un alignement que l'œil ne verrait pas. On les trace donc
  // par un point et une DIRECTION, sur une longueur qui traverse la fenêtre
  // dans tous les cas (sa diagonale). À angle 0, `dir` vaut (0, 1) et (1, 0) et
  // le segment retombe sur le bord-à-bord d'avant, au pixel.
  const DIAG = Math.hypot(camera.viewW, camera.viewH)
  if (!Number.isNaN(snapGuideXv)) {
    const x = camera.worldToScreenX(snapGuideXv, camera.y)
    const y = camera.worldToScreenY(snapGuideXv, camera.y)
    selGfx
      .moveTo(x + camera.sinA * DIAG, y - camera.cosA * DIAG)
      .lineTo(x - camera.sinA * DIAG, y + camera.cosA * DIAG)
      .stroke({ color: snapGuideXj ? XBOX_YELLOW : ACCENT_GPU, width: 1 })
  }
  if (!Number.isNaN(snapGuideYv)) {
    const x = camera.worldToScreenX(camera.x, snapGuideYv)
    const y = camera.worldToScreenY(camera.x, snapGuideYv)
    selGfx
      .moveTo(x - camera.cosA * DIAG, y - camera.sinA * DIAG)
      .lineTo(x + camera.cosA * DIAG, y + camera.sinA * DIAG)
      .stroke({ color: snapGuideYj ? XBOX_YELLOW : ACCENT_GPU, width: 1 })
  }
  // poignées : seulement au repos (pendant un geste le pointeur est capturé).
  // Signalétique Procreate : nœuds BLEUS = échelle, nœud VERT = rotation, et
  // depuis la T17 le nœud JAUNE au-dessus du vert = rotation de la BOÎTE. La
  // décision de Reda en 3E (« Procreate fidèle ») n'est pas touchée : le jaune
  // s'AJOUTE, il ne remplace rien.
  if (xforming) return
  const p = handlePositions(b)
  selGfx.moveTo(p.n[0], p.n[1]).lineTo(p.boxrot[0], p.boxrot[1]).stroke({ color: XROT_GREEN, width: 1.5 })
  for (const h of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as XformHandle[]) {
    const pos = p[h]
    selGfx.circle(pos[0], pos[1], 5.5).fill({ color: ACCENT_GPU }).stroke({ color: 0xffffff, width: 1.5 })
  }
  selGfx.circle(p.rotate[0], p.rotate[1], 6).fill({ color: XROT_GREEN }).stroke({ color: 0xffffff, width: 1.5 })
  selGfx.circle(p.boxrot[0], p.boxrot[1], 6).fill({ color: XBOX_YELLOW }).stroke({ color: 0xffffff, width: 1.5 })
}

function deleteSelection(): void {
  if (!hasSelection()) return
  // Supprimer MUTE : la découpe en attente devient réelle d'abord, sinon on
  // effacerait les traits parents ENTIERS au lieu des seuls tronçons pris.
  materializeSelection()
  // Suppr en plein glissement : la sélection est d'abord REMISE À SA PLACE,
  // puis supprimée là — l'undo (op erase) la restaure à sa vraie position.
  cancelSelectionMove()
  const ids = [...selected].map((s) => s.id)
  for (const id of ids) removeStroke(id)
  pushGestureOp({ type: 'erase', ids }) // découpe + suppression = UN pas d'undo
  clearSelection()
}

/**
 * Copier (ou couper) la sélection au lasso vers un NOUVEAU calque — le
 * « Copy & Paste » de la barre de sélection Procreate : le calque « De la
 * sélection » naît au-dessus du calque actif et devient actif. Un seul pas
 * d'undo (op layer-paste). Les points (Float32Array) sont partagés, jamais
 * copiés — même convention que Dupliquer.
 */
function copySelectionToNewLayer(cut: boolean): void {
  if (!hasSelection()) return
  // Copier/couper MUTE (le couper supprime, et la copie doit porter les seuls
  // tronçons pris) : la découpe en attente devient réelle d'abord.
  materializeSelection()
  if (selected.size === 0) {
    sealPendingSplitOp()
    return
  }
  const src = [...selected].sort((a, b) => a.order - b.order)
  const box = selectionBBoxWorld()!
  // UN calque copié PAR calque source. Tout aplatir dans un seul calque
  // perdait l'opacité et le mode de fusion de chacun — la même rupture du
  // contrat « visuel préservé » que la fusion (demande Reda).
  const parSource = new Map<number, StrokeRec[]>()
  for (const s of src) {
    let l = parSource.get(s.layerId)
    if (!l) {
      l = []
      parSource.set(s.layerId, l)
    }
    l.push(s)
  }
  // ordre de pile croissant : les copies s'empilent comme leurs sources
  const sources = [...parSource.keys()].sort((a, b) => stack.orderIndex(a) - stack.orderIndex(b))
  // Un calque écrêté se copie AVEC son drapeau (décision Reda, gate 3C —
  // le refus initial a été rejeté au test). L'écrêtage étant POSITIONNEL,
  // la copie s'écrête sur ce qui se trouve sous ELLE à l'arrivée : si sa
  // base fait partie de la sélection, les copies gardent leur adjacence
  // (ordre croissant, insertions contiguës) et la chaîne se reproduit à
  // l'identique ; sinon la copie s'écrête sur sa nouvelle base — même
  // sémantique que déplacer un calque écrêté dans la pile (Procreate).
  if (stack.count() + sources.length > MAX_LAYERS) {
    toast(`Plafond de ${MAX_LAYERS} calques atteint`)
    sealPendingSplitOp() // la copie est refusée, la découpe a bien eu lieu
    return
  }
  const cutIds = cut ? src.map((s) => s.id) : []
  const ops: HistoryOp[] = []
  let at = stack.orderIndex(stack.activeId) + 1
  // le calque actif est MEMBRE d'un groupe : coller à « actif + 1 »
  // scinderait son bloc (membre médian). Les copies naissent AU-DESSUS du
  // bloc entier — jamais dedans, jamais d'imbrication (revue de garde).
  const hostGroup = stack.groupOf(stack.activeId)
  if (hostGroup) {
    const ms = stack.membersOf(hostGroup.id)
    at = stack.orderIndex(ms[ms.length - 1]!) + 1
  }
  for (const lid of sources) {
    const srcRec = stack.layers().find((l) => l.id === lid)!
    const rec = stack.addLayer(undefined, at)
    if (!rec) break
    stack.rename(rec.id, sources.length > 1 ? `De la sélection — ${srcRec.name}` : 'De la sélection')
    stack.setOpacity(rec.id, srcRec.opacity)
    stack.setBlend(rec.id, srcRec.blend)
    // AVANT le { ...rec } de l'op : l'undo/redo doit restaurer le drapeau
    if (stack.isClipped(lid)) stack.setClip(rec.id, true)
    const newIds: number[] = []
    for (const s of parSource.get(lid)!) {
      const c = addStroke(s.points, s.originX, s.originY, s.drawZoom, s.brush, s.color, s.thicknessLocked, s.alpha, rec.id, s.nd ?? 0, s.erase, s.alphaLocked)
      newIds.push(c.id)
      persist.markDirty(c.id)
    }
    stack.touch(rec.id)
    // les traits coupés ne sont portés QUE par la première op : le batch
    // s'annule en ordre inverse, ils sont donc restaurés en dernier
    ops.push({ type: 'layer-paste', rec: { ...rec }, index: at, newIds, cutIds: ops.length === 0 ? cutIds : [] })
    at++
  }
  clearSelection() // AVANT les retraits : la surbrillance des originaux se défait
  if (cut) for (const id of cutIds) removeStroke(id)
  // COLLAGE MULTI-CALQUES → UN GROUPE (décision Reda 2026-07-20) : un seul
  // objet dans le panneau, zéro cuisson, zéro perte — les copies gardent
  // opacité/blend/écrêtage/gommes et restent retouchables une à une.
  if (ops.length > 1) {
    const memberIds = ops.map((o) => (o.type === 'layer-paste' ? o.rec.id : -1)).filter((v) => v >= 0)
    const g = stack.assignGroup(memberIds, 'De la sélection')
    ops.push({ type: 'group-create', gid: g.id, name: g.name, memberIds })
    persist.markGroups(stack.groupsList())
  }
  tiles.invalidate(box[0], box[1], box[2], box[3])
  camera.dirty = true
  // découpe + collage = UN pas d'undo (`pushGestureOp` fusionne en batch)
  pushGestureOp(ops.length === 1 ? ops[0]! : { type: 'batch', ops })
  persist.markLayers(stack.layers())
  toast(
    sources.length > 1
      ? `${sources.length} calques ${cut ? 'coupés' : 'copiés'} dans un groupe — opacité, fusion et écrêtage préservés`
      : cut
        ? 'Sélection coupée vers un nouveau calque'
        : 'Sélection copiée vers un nouveau calque',
  )
}

/**
 * Fill Layer (3C, menu du calque). Sur canvas infini, « tout le canvas »
 * n'existe pas — deux sémantiques fidèles à l'usage Procreate :
 * — Alpha Lock ACTIF : recolore l'encre existante (le remplissage ne se
 *   dépose que sur l'alpha du calque) → rectangle couvrant l'emprise
 *   d'encre, tracé sous verrou alpha ;
 * — sinon : remplit la VUE courante (le « canvas » du moment).
 * Dans les deux cas le remplissage est un TRAIT ordinaire (2 points,
 * embout plat = un quad exact, net à tout zoom) : undo, gomme, lasso et
 * persistance marchent d'office.
 */
function fillLayer(layerId: number): void {
  const rec = stack.layers().find((l) => l.id === layerId)
  if (!rec) return
  const alock = rec.alphaLock === true
  let x0: number
  let y0: number
  let x1: number
  let y1: number
  if (alock) {
    x0 = Infinity
    y0 = Infinity
    x1 = -Infinity
    y1 = -Infinity
    for (const s of strokes) {
      if (s.layerId !== layerId || s.deleted || s.erase) continue
      if (s.wx0 < x0) x0 = s.wx0
      if (s.wy0 < y0) y0 = s.wy0
      if (s.wx1 > x1) x1 = s.wx1
      if (s.wy1 > y1) y1 = s.wy1
    }
    if (x0 > x1) {
      toast('Calque vide — sous Alpha Lock, le remplissage ne couvre que l’encre existante')
      return
    }
  } else {
    // Deux coins opposés ne bornent la vue que tant qu'elle est droite : sous
    // canevas tourné il en faut quatre, et c'est exactement ce que rend
    // `viewWorldBounds` (T22). Le remplissage couvre alors un peu plus que la
    // vue — un rectangle MONDE qui contient le quad penché —, ce qui est le bon
    // sens de l'erreur pour un remplissage.
    ;[x0, y0, x1, y1] = camera.viewWorldBounds()
  }
  const w = x1 - x0
  const h = y1 - y0
  if (!(w > 0) || !(h > 0)) return
  // Trait-rectangle : ruban le long du GRAND axe, épaisseur = petit axe.
  // Échelle de dessin bornée (≤ 600 px de dessin) : précision f32 sûre
  // quelle que soit l'étendue monde de l'emprise.
  const horiz = w >= h
  const size = horiz ? h : w
  const scale = 600 / Math.max(w, h)
  const r = size / 2
  // extrémités rentrées d'un demi-ruban : le cap carré « flat » déborde de
  // r — l'emprise est couverte exactement. Emprise carrée : segment plancher
  // (l'infime débord est invisible ; sans lui, géométrie dégénérée vide).
  let inset = r
  const minSeg = Math.max(w, h) * 1e-4
  if ((horiz ? w : h) - 2 * inset < minSeg) inset = ((horiz ? w : h) - minSeg) / 2
  const p0x = horiz ? x0 + inset : (x0 + x1) / 2
  const p0y = horiz ? (y0 + y1) / 2 : y0 + inset
  const p1x = horiz ? x1 - inset : p0x
  const p1y = horiz ? p0y : y1 - inset
  const pts = new Float32Array([0, 0, 0.5, (p1x - p0x) * scale, (p1y - p0y) * scale, 0.5])
  const brush: BrushOptions = {
    size: size * scale,
    thinning: 0,
    streamline: 0,
    simulatePressure: false,
    taperStart: 0,
    taperEnd: 0,
    tip: 'flat',
  }
  // Racine : même refus que le trait vif — `p0x/p0y` viennent du monde de la racine.
  const fill = addStroke(pts, p0x, p0y, scale, brush, currentColor, false, 1, layerId, 0, false, alock)
  if (alock) stack.notifyLockedContent()
  fill.epoch = epoch
  mountStroke(fill)
  if (fill.mesh) mounted.push(fill)
  recentStrokes.push(fill)
  if (recentStrokes.length > 64) recentStrokes.shift()
  tiles.invalidate(fill.wx0, fill.wy0, fill.wx1, fill.wy1)
  history.push({ type: 'add', id: fill.id })
  persist.markDirty(fill.id)
  stack.touch(layerId)
  camera.dirty = true
  // TROISIÈME chemin d'usage engagé de la couleur (vague 5 T5), après le trait
  // terminé et le fond posé : le remplissage est un TRAIT ordinaire, il pose
  // vraiment de l'encre — il nourrit donc l'History comme les deux autres.
  paletteApi.noterUsage(currentColor)
  toast(alock ? 'Encre du calque recolorée (Alpha Lock)' : 'Calque rempli sur la vue courante')
}

// --- entrées pointeur : dispatch par outil ---
// QuickShape : maintien immobile en fin de geste → forme parfaite, puis
// édition tant que la pointe reste posée (haut/bas = taille, gauche/droite =
// aspect pour l'ellipse ; l'extrémité suit la pointe pour la ligne).
/**
 * LES TROIS CHIFFRES DE QUICKSHAPE, nommés et datés — parce qu'ils règlent un
 * comportement DESTRUCTIF (la forme cristallisée REMPLACE le tracé de la main)
 * et qu'aucun d'eux n'avait de justification écrite (constat D8).
 *
 * `QS_IMMOBILE_PX` reste une VALEUR HÉRITÉE, NON SOURCÉE : ni le handbook
 * Procreate ni `docs/recherche-procreate.md` ne donnent de chiffre, et rien
 * dans l'historique du dépôt ne dit d'où elle vient. Elle est laissée telle
 * quelle — la changer serait un autre diff, à mesurer au ressenti de Reda —
 * mais elle est NOMMÉE : le prochain qui la touche saura qu'il touche à une
 * constante sans source.
 *
 * `QS_MAINTIEN_MS`, elle, EN A UNE MAINTENANT — voir sa ligne.
 */
/**
 * MAINTIEN AVANT CRISTALLISATION.
 *
 * **Source : décision de Reda, 2026-08-19 — « ressenti Procreate ~1 s ».**
 *
 * C'est la première justification que cette constante ait jamais eue. Elle
 * valait 550 ms, héritées de nulle part (constat D8, leçon n°99 : une constante
 * sans source est un défaut qui attend) ; 550 ms était court pour un geste
 * DESTRUCTIF — la forme cristallisée REMPLACE le tracé de la main, et une
 * hésitation d'une demi-seconde en fin de trait suffisait à la déclencher.
 *
 * Ce que le chiffre change, et rien d'autre : il faut tenir la pointe immobile
 * DEUX FOIS plus longtemps pour que QuickShape morde. Le geste volontaire ne
 * s'en aperçoit pas (on tient jusqu'à ce que ça change, pas un chrono fixe) ;
 * l'hésitation involontaire, si.
 */
const QS_MAINTIEN_MS = 1000
const QS_IMMOBILE_PX = 3
/**
 * PRÉSENCE DE LA POINTE (constat n°19 + D1) — le seul chiffre de ce trio qui
 * ait une raison, et la voici.
 *
 * Il ne mesure pas l'immobilité, il mesure « des événements arrivent encore ».
 * Un stylet échantillonne entre 60 et 240 Hz, et Chrome livre au plus un
 * `pointermove` par frame (les échantillons intermédiaires viennent dans
 * `getCoalescedEvents`) : l'intervalle nominal est donc celui de la frame,
 * 16,7 ms à 60 Hz. 100 ms = SIX frames — assez large pour traverser une frame
 * longue (cuisson de chunk, composite, GC) sans se croire abandonné, assez
 * court pour qu'un stylet sorti de proximité soit vu bien avant les 550 ms du
 * maintien.
 *
 * ⚠️ CE QUE CE SEUIL SUPPOSE : qu'une pointe POSÉE ET IMMOBILE continue
 * d'émettre des `pointermove` de tremblement. C'est vrai d'un stylet et d'un
 * doigt (le numériseur rend un point à chaque échantillon) ; ce n'est PAS vrai
 * d'une souris parfaitement immobile, qui n'émet rien du tout. Le compromis est
 * assumé : QuickShape est un geste de dessin, et le cas de Reda (Wacom, trait
 * perdu) coûte un tracé, là où une souris qui ne cristallise pas ne coûte
 * qu'une forme non proposée.
 */
const QS_PRESENCE_MS = 100
let holdX = 0
let holdY = 0
/**
 * DEUX HORLOGES, et c'est tout le correctif du n°19 : elles ne mesurent pas la
 * même chose et une seule ne pouvait pas répondre aux deux questions.
 *
 * - `lastInputT` = dernier vrai DÉPLACEMENT (> `QS_IMMOBILE_PX`). Elle répond à
 *   « la pointe est-elle IMMOBILE ? ».
 * - `lastMoveT` = dernier `pointermove` reçu, quel que soit son déplacement.
 *   Elle répond à « la pointe est-elle encore LÀ ? ».
 *
 * Avec la seule première, « pointe tenue immobile » (QuickShape voulu) et
 * « pointeur disparu sans `pointerup` » (le trait de Reda cristallisé en
 * escaliers) étaient rigoureusement indiscernables — et la seconde lecture est
 * la plus fréquente, puisqu'un stylet qui sort de proximité ne prévient pas.
 */
let lastInputT = 0
let lastMoveT = 0
let quickShaped = false
let shapeState:
  | (ShapeResult & {
      snapX: number
      snapY: number
      rot: number
      rotating: boolean
      rotStart: number
      rotBase: number
      curRx: number
      curRy: number
      /** Formes de la 8.6 : les points TELS QUE CRISTALLISÉS, leur centroïde et
       * l échelle courante. La similitude d édition part toujours de la base —
       * l appliquer au résultat précédent accumulerait ses arrondis à chaque
       * mouvement de pointeur (la doctrine de la 3E : jamais de matrice inverse
       * rejouée). */
      base: number[][]
      cx0: number
      cy0: number
      echelle: number
    })
  | null = null

/**
 * LE DÉCLENCHEUR EST-IL ARMÉ ? — la pointe est POSÉE, IMMOBILE, et ENCORE LÀ.
 *
 * Les deux conditions se lisent sur le MÊME instant (`now` pris une fois) :
 * comparer deux âges à deux `performance.now()` différents mélangerait deux
 * référentiels pour un écart de quelques dizaines de microsecondes, ce qui ne
 * change rien ici mais rend la lecture ambiguë — et l'ambiguïté sur ces deux
 * horloges est exactement ce qui a produit le n°19.
 *
 * Appelée depuis le ticker, jamais depuis un gestionnaire, et seulement quand
 * un trait est en cours et pas encore cristallisé : même fréquence d'appel à
 * `performance.now()` qu'avant le correctif (la condition qui la portait était
 * déjà la dernière de sa conjonction).
 *
 * LA SOURIS EST EXEMPTÉE DE LA PRÉSENCE, et c'est une propriété du matériel,
 * pas une commodité. Un stylet ou un doigt TENUS immobiles émettent quand même :
 * le numériseur échantillonne, et le tremblement de la main produit des
 * `pointermove` sous le seuil de `QS_IMMOBILE_PX`. Une souris qu'on ne bouge
 * pas n'émet RIEN — son silence est donc indiscernable de celui d'un stylet
 * sorti de proximité, alors que pour le stylet les deux sont distinguables.
 *
 * Sans cette exemption, le correctif du n°19 emporterait avec lui le QuickShape
 * à la souris (maintenir sans bouger ne proposerait plus jamais de forme) — une
 * régression gratuite, puisque `liveType` est déjà connu depuis le posé. La
 * question « la pointe est-elle encore là ? » n'a de sens que pour un
 * périphérique qui parle quand il est là.
 */
function quickShapeArme(): boolean {
  const now = performance.now()
  return (
    (liveType === 'mouse' || now - lastMoveT < QS_PRESENCE_MS) &&
    now - lastInputT > QS_MAINTIEN_MS
  )
}

/**
 * TOUT posé de pointeur referme la salve de flèches — canvas, panneau Calques,
 * palette, sidebar, popovers, et le premier doigt d'un tap 2/3 doigts. En phase
 * de CAPTURE sur `window` : elle précède tous les autres écouteurs, y compris
 * ceux qui arrêtent la propagation, si bien qu'aucune interaction ne peut agir
 * pendant qu'une salve laisse encore ses traits hors du champ de chunks.
 *
 * Posé ICI plutôt que dans le `pointerdown` du canvas (première version) : ce
 * dernier ne voit RIEN de ce qui se passe dans le DOM, et le minuteur de la
 * salve rendait alors les traits au champ en plein clic d'interface — leçon
 * n°47 par la bande, et leçon n°49 sur l'exhaustivité des sorties.
 *
 * Coût sur le chemin du trait : un appel et une lecture de booléen par posé
 * (`endNudge` sort sur `if (!nudgeActive) return`). Rien par frame.
 */
window.addEventListener('pointerdown', endNudge, true)

/**
 * (Les outils qui DÉSIGNENT au lieu de peindre — `estOutilSelection` — vivaient
 * ICI jusqu'à la T10, avec un seul membre. Les CISEAUX en sont le second, et
 * `tools.ts` avait besoin de la même question pour ses réglages : le prédicat
 * est descendu dans `types.ts`, le module feuille, pour qu'il n'existe qu'une
 * liste. La promesse qu'il portait est inchangée et c'est le posé ci-dessous qui
 * la tient : ce qui vaut pour un outil de sélection — la boîte de transform
 * répond, la sélection survit au changement d'outil — vaut pour TOUS, sans quoi
 * l'on rejoue le mur n°11. La lame de la tranche 20 y entrera de la même façon.)
 */

/**
 * Un MARQUEE se tire d'un coin à l'autre (rectangle, ellipse) ; les autres
 * modes tracent un CHEMIN de points (lasso, polygonal). C'est la seule question
 * que se posent les trois sites qui les distinguent — la construction du
 * polygone, la forme du liseré vif, et la grandeur du seuil clic/tracé.
 *
 * Nommé, et pas écrit `mode !== 'lasso'` : c'est exactement la forme qui a
 * cassé quand la T5 a ajouté un quatrième mode. Le Polygonal, qui est un chemin
 * comme le lasso, partait construire des rectangles et ses taps allaient à la
 * branche du marquee — mesuré au banc, quatre taps qui ne posaient aucun
 * sommet. Une négation dit ce qu'un mode n'est PAS, donc elle range d'office
 * tout mode futur du mauvais côté (`auto` de la T6 en sera un).
 */
function estMarquee(m: SelMode): boolean {
  return m === 'rect' || m === 'ellipse'
}

surface.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || nav.capturesPointer(e)) return

  // Pipette : alt+clic, ou armée par le bouton du popover de brosse.
  if (e.altKey || pipetteArmed) {
    /**
     * LE PRÉLÈVEMENT PASSE PAR LE MÊME CHEMIN QUE LA LOUPE (T10), et pas par une
     * seconde copie de la même lecture : la portée (composite ou calque actif)
     * et le traitement de l'alpha nul seraient sinon deux vérités, et le clic
     * pourrait commettre une couleur que la loupe n'avait pas montrée.
     *
     * Une lecture de PLUS ici, à la position exacte du clic — la dernière de la
     * loupe date d'une frame et d'un pixel peut-être différents ; sur un
     * dégradé, s'en contenter poserait une couleur voisine de celle qu'on visait.
     *
     * OUI, C'EST UNE LECTURE GPU DANS UN GESTIONNAIRE, et ce n'est pas la borne
     * (b) qui est enfreinte : celle-ci vise le régime CONTINU (une lecture par
     * `pointermove`, donc jusqu'à 120/s). Ici il y en a UNE, sur un événement
     * DISCRET qui termine la pipette — c'est exactement ce que faisait déjà le
     * code d'avant la tranche, et aucun geste ne suit pour en payer le stall.
     */
    loupeCalque = e.shiftKey
    loupeX = e.clientX
    loupeY = e.clientY
    lireLoupe()
    // `setPipette(false)` éteint la loupe au passage (une seule sortie), y
    // compris quand la pipette n'était pas armée et que seul `⌥` la portait.
    setPipette(false)
    e.preventDefault()
    // « Rien ici » n'est pas une couleur : sur un calque actif vide, prélever
    // poserait le noir du tampon (leçon n°48 — la vacuité se prouve, elle ne se
    // devine pas sur une valeur de rendu). On le DIT plutôt que de le faire.
    if (loupeHex === '') toast('Rien à prélever ici (ce calque est vide à cet endroit)')
    else paletteApi.setColor(loupeHex)
    return
  }

  // Un SECOND pointeur posé pendant un geste en cours ne prend PAS la main —
  // pour TOUS les gestes, plus seulement le lasso (la garde vivait dans sa
  // branche ; elle est ici, en tête, depuis la 1ter). Le tactile était couvert
  // par `nav.capturesPointer` (deux doigts = navigation, et `abandonGeste`
  // décide alors du sort du geste) ; ce qui traversait, c'est ce que la main de
  // Reda produit vraiment : un stylet posé pendant qu'un doigt trace, deux
  // stylets, souris + stylet. Mesuré AVANT ce diff : l'intrus RÉAFFECTAIT le
  // porteur et repartait de zéro — un trait de 17 points tombait à 2 (ses
  // huit premiers points jetés), et la gomme au trait perdait un hit de son
  // pas d'undo (`eraseHits` remis à vide sous le geste).
  //
  // Placé AVANT `setPointerCapture` : capturer l'intrus détournerait aussi ses
  // `pointermove`. Et refusé seulement s'il DIFFÈRE du porteur — un geste resté
  // levé par accident se laisse ainsi reprendre par le même pointeur au lieu de
  // bloquer le dessin pour la session (même repli qu'au filet, leçon n°49).
  if (gestureActive() && gesturePointer !== -1 && e.pointerId !== gesturePointer) {
    gestureRefusals++
    // Refusé ne veut pas dire « laissé au navigateur » : sans ça, un stylet
    // posé pendant qu'on trace à la souris déclenche encore la sélection de
    // texte native par-dessus le canvas.
    e.preventDefault()
    return
  }

  /**
   * LE MODE D'AJUSTEMENT (9.1) prend la main en PREMIER, avant le texte et les
   * nœuds du guide : tant qu'un ajustement est ouvert, **le posé règle, il ne
   * dessine pas** — et ça se dit, la barre du mode est à l'écran tout du long
   * avec ses sorties. Même rang qu'à Échap, où l'ajustement passe aussi en
   * tête : un mode qui tient le posé du canvas est le plus modal des états.
   *
   * `ajustSaisir` sort sur une comparaison de booléen le reste du temps, donc
   * rien n'est ajouté au chemin du trait. Le glissement, lui, vit sur `window`
   * (porteur filtré) et non ici.
   */
  if (ajustSaisir(e)) {
    e.preventDefault()
    return
  }
  /**
   * LE MODE TEXTE (8.7) ensuite — et devant les nœuds du guide. C'est
   * l'exigence d'étanchéité de sa tranche : tant qu'un bloc est en saisie, un
   * posé ne pose JAMAIS de trait. `texteSaisir` rend donc toujours vrai quand
   * une composition vit (elle saisit un nœud, déplace la boîte, ou POSE le bloc
   * si le posé tombe dehors) — et sort sur une comparaison de pointeur nul le
   * reste du temps, c'est-à-dire pendant qu'on dessine.
   */
  if (texteSaisir(e, camera)) {
    e.preventDefault()
    return
  }
  /**
   * LES NŒUDS DU GUIDE (8.1) prennent la main avant tout geste de canvas — et
   * AVANT `setPointerCapture` : le geste de nœud vit sur `window` (motif par
   * geste de `rowdrag.ts`), capturer le pointeur sur la surface lui enverrait en
   * plus des `pointermove` dont il n'a que faire.
   *
   * Il ne peut rien intercepter pendant qu'on dessine : les nœuds n'existent que
   * l'écran d'édition OUVERT, et `guidesSaisir` sort là-dessus, sur une
   * comparaison de booléen. Un guide simplement allumé ne coûte rien ici et ne
   * vole aucun posé.
   */
  if (guidesSaisir(e, camera)) {
    e.preventDefault()
    return
  }

  try {
    surface.setPointerCapture(e.pointerId)
  } catch {
    // pointeur déjà relâché (stylet sorti de proximité, événement synthétique)
  }
  e.preventDefault()

  // Dessiner/gommer/sélectionner sur un calque INVISIBLE = piège silencieux
  // (retour Reda : « impossible de dessiner dedans ») : masqué par le Solo
  // → on sort du Solo automatiquement ; masqué à l'œil → alerte claire.
  /**
   * CALQUE VERROUILLÉ (T15) — le refus est ici, en tête, pour TOUS les gestes de
   * canvas : brosse, gomme, sélection, ciseaux. Un seul point, parce qu'un
   * verrou dont on énumère les portes en oublie une (leçon n°49), et parce que
   * la question « ce calque accepte-t-il quelque chose ? » se pose avant de
   * savoir ce qu'on allait lui faire.
   *
   * ET IL PARLE (leçon n°64) : un calque qui refuse en silence est
   * indiscernable d'un bug de rendu — c'est exactement le retour « impossible
   * de dessiner dedans » que le garde de visibilité juste en dessous a déjà
   * coûté une fois.
   */
  if (stack.isLocked(stack.activeId)) {
    toast(`« ${stack.active.name} » est verrouillé — le cadenas de sa rangée le libère`)
    return
  }
  {
    const activeRec = stack.active
    if (!stack.effVisible(activeRec)) {
      if (stack.soloId !== null && activeRec.visible) {
        stack.toggleSolo(stack.soloId)
        tiles.clear()
        camera.dirty = true
      } else {
        toast('Calque masqué — cochez sa case dans le panneau Calques pour dessiner')
        return
      }
    }
  }

  // PORTÉE DE LA GOMME (T16a), latchée pour tout le geste : ici et pas plus bas,
  // parce que les DEUX modes en dépendent et que la branche du mode « trait »
  // s'en sert dès son premier `eraseAt`, deux lignes plus loin. Elle est
  // recalculée à chaque posé de gomme — donc un calque verrouillé, masqué ou
  // ajouté entre deux coups est pris en compte au coup suivant, jamais pendant.
  // Écrite — nulle comme non nulle — à CHAQUE posé, jamais seulement quand la
  // gomme est active : un latch qu'on ne réécrit que dans un cas est un latch
  // dont la durée de vie se démontre par énumération des sorties (leçon n°71).
  // Ici elle se lit sur cette ligne.
  eraseScope = tools.tool === 'eraser' ? porteeGomme() : null
  if (tools.tool === 'eraser' && tools.eraserMode === 'stroke') {
    erasing = true
    gesturePointer = e.pointerId // porteur du geste (1bis) — cf. `gesturePointer`
    eraseHits = []
    lastEraseX = e.clientX
    lastEraseY = e.clientY
    eraseAt(e.clientX, e.clientY)
    return
  }
  /**
   * ORDRE DES BRANCHES DE CE HANDLER (T3) — il est écrit ici, à l'endroit même,
   * parce que c'est l'ordre qui FAIT le comportement, et qu'il s'est déjà payé
   * une fois (mur n°11 du plan de vague) :
   *
   * 1. **pipette** (⌥ ou armée) — plus haut : elle termine le geste, rien ne
   *    suit ;
   * 2. **pointeur étranger** — plus haut : un second doigt ne vole aucun geste ;
   * 3. **gomme au TRAIT** — juste au-dessus : outil dédié, sans sélection ;
   * 4. **outils de SÉLECTION** (ci-dessous, `estOutilSelection`) : la boîte de
   *    transform y capte ses poignées d'ABORD, quel que soit l'outil de
   *    sélection actif. C'est le point qu'ouvre cette tranche : le hit-test de
   *    la boîte vivait dans la seule branche du lasso, si bien qu'un outil de
   *    sélection ajouté à côté (la lame de la tranche 20) obligeait à CHANGER
   *    D'OUTIL pour manipuler ce qu'il venait de produire. Sous-ordre interne :
   *    poignée → intérieur (déplacement) → Ciseaux (T10) → lame (T20) → tracé
   *    (lasso) / clic (T3). La lame a bien pris sa place réservée sans qu'on
   *    touche au hit-test de la boîte : le mur n°11 était payé d'avance ;
   * 5. **brosses et gomme pixel** (dessous) : aucun hit-test, aucune requête
   *    d'index, rien de ce qui précède ne s'exécute pour elles. Dessiner reste
   *    dessiner — c'est le premier interdit du chemin pointeur→pixel, et c'est
   *    la raison pour laquelle la boîte de transform est montée dans la branche
   *    de sélection et non en tête du handler.
   */
  if (estOutilSelection(tools.tool)) {
    // (La garde « un second pointeur ne prend pas la main » était ICI depuis la
    // leçon n°55 — un stylet posé pendant qu'un doigt glisse réaffectait le
    // propriétaire, remettait à zéro `moveTotal*`/`moveIds`, et le pas `move`
    // du lâcher SOUS-DÉCLARAIT le déplacement déjà appliqué : ⌘Z laissait la
    // sélection décalée. Elle est remontée en tête du handler en 1ter, avec la
    // même condition mot pour mot, pour couvrir TOUS les gestes — six depuis la
    // lame de la T20, et sans une ligne de plus : la condition interroge
    // `gestureActive()`, pas une liste.)
    //
    // Un NOUVEAU geste n'hérite jamais de l'intention de fusion d'un geste
    // précédent : sa découpe est déjà dans la pile (poussée à la mutation),
    // elle y reste comme son propre pas. Sans ça, un geste dont le lâcher
    // n'est jamais arrivé (pointeur perdu sans up ni cancel) ferait refondre
    // SA découpe avec l'op du geste suivant — deux gestes en un pas d'undo.
    sealPendingSplitOp()
    // Propriétaire du geste (multi-touch) : posé pour les DEUX branches
    // ci-dessous, poignée comme déplacement.
    gesturePointer = e.pointerId
    lassoBehind = e.metaKey || e.ctrlKey
    // Le mode est LATCHÉ ici, en tête de branche, et plus au moment où le tracé
    // s'ouvre : la reprise ci-dessous doit déjà savoir si ce geste est un lasso
    // (un marquee ne se reprend pas — c'est une forme, pas un chemin). Un
    // latch lu avant d'être écrit rendrait le mode du geste PRÉCÉDENT.
    lassoMode = tools.selMode
    /**
     * MÉMO DES BOOLÉENS (T7) — la sélection d'AVANT ce geste, prise ICI parce
     * que c'est le dernier instant où elle existe encore : `selectByLasso`,
     * `selectAt` et `autoPoser` commencent tous par `clearSelection`.
     *
     * Pris à CHAQUE posé, y compris quand aucun booléen n'est armé : les
     * modificateurs se lisent au RELÂCHÉ (cf. `opBooleenne`), donc au posé on
     * ne SAIT PAS encore s'il y aura composition. Le coût est celui d'une copie
     * de références — jamais un `bakeRadius`, jamais une allocation par point.
     *
     * Un chemin polygonal OUVERT garde le sien : il est un seul geste, et
     * chaque tap doit recomposer depuis le même point de départ.
     */
    if (chemin === null || selMemo === null) selMemo = captureSelection()
    /**
     * REPRISE D'UN CHEMIN OUVERT (T5) — le geste PROLONGE le chemin au lieu
     * d'en ouvrir un neuf. Deux régimes, et ils disent la même chose de deux
     * façons :
     *
     * - en mode **Polygonal**, tout geste prolonge : la surface appartient au
     *   chemin tant qu'il est ouvert (c'est le sens du mode, et c'est ce qui
     *   permet de poser un sommet là où une boîte de sélection traîne) ;
     * - en mode **Lasso**, seule la pointe reposée sur le DERNIER nœud
     *   prolonge — une fenêtre de `NODE_TOL_PX` autour d'un point qu'on VOIT.
     *   Étroite EXPRÈS : tout le reste de la surface continue d'aller à la
     *   boîte, sans quoi le geste de la 3E (lasso puis glissement depuis
     *   l'intérieur du cadre) partirait en tracé au lieu de déplacer.
     */
    lassoReprise =
      chemin !== null &&
      (lassoMode === 'polygonal' ||
        (lassoMode === 'lasso' &&
          distanceAuNoeud(chemin, chemin.length - 2, e.clientX, e.clientY) <= NODE_TOL_PX))
    /**
     * UN BOOLÉEN ARMÉ DÉSARME LA BOÎTE (T7), au même titre que ⌘clic et que la
     * reprise de chemin.
     *
     * Sans ça, la composition la plus utile est INJOIGNABLE : retirer, c'est
     * viser quelque chose qui est DANS la sélection, donc forcément dans sa
     * boîte — et l'intérieur de la boîte déplace. Mesuré au banc avant ce
     * correctif : un ⌥tap sur un trait sélectionné ne retirait rien du tout,
     * silencieusement, parce que le geste partait en déplacement.
     *
     * La condition se lit au POSÉ, et c'est possible ici parce que l'armement
     * est un ÉTAT VISIBLE — pas un modificateur. Les modificateurs, eux, se
     * lisent au relâché (⌥ au posé est la pipette), donc ils ne peuvent pas
     * arbitrer ce routage : divergence écrite dans docs/tests-vague6.md, et
     * c'est une raison de plus pour que les boutons soient la vérité.
     */
    const b = lassoBehind || lassoReprise || selBool !== null ? null : selectionBBoxWorld()
    if (b) {
      // Poignée de transformation (échelle/rotation) AVANT le test « intérieur
      // = déplacement » (leçon : ordre du hit-test, plan §6).
      const h = hitTestHandle(e.clientX, e.clientY, b)
      if (h) {
        startXform(h, e.clientX, e.clientY, b)
        return
      }
      const [wx, wy] = camera.screenToWorld(e.clientX, e.clientY)
      const m = 8 / camera.zoom
      /**
       * L'INTÉRIEUR de la boîte ne DÉPLACE PAS quand le posé DÉSIGNE — mode
       * Automatic (T6), Ciseaux (T10) et lame (T20). Les poignées, elles,
       * répondent toujours (elles sont sur le bord, et ce sont elles qui portent
       * l'échelle et la rotation).
       *
       * Sans cette exception, chacun des trois se rendrait injoignable tout seul :
       * une sélection par couleur couvre couramment tout l'écran, et sa boîte
       * avec ; et les ciseaux comme la lame, qui SÉLECTIONNENT ce qu'ils viennent
       * de produire, ne pourraient plus jamais recouper à l'intérieur de leur
       * propre résultat — c'est-à-dire à l'endroit exact où l'on coupe une
       * seconde fois. C'est le mur n°11 du plan de vague (« la branche qui
       * précède capte tout »), pris à l'endroit. Le déplacement reste accessible
       * aux flèches, et aux autres modes.
       */
      const poseDesigne =
        lassoMode === 'auto' || tools.tool === 'scissors' || tools.tool === 'cut'
      if (!poseDesigne && wx >= b[0] - m && wx <= b[2] + m && wy >= b[1] - m && wy <= b[3] + m) {
        // Le geste est ARMÉ, pas commencé : un clic sans le moindre glissement
        // ne doit RIEN muter (ni découpe, ni sortie du champ, ni pas d'undo) —
        // c'est le premier `pointermove` au-delà de `DRAG_EPS_PX` qui l'ouvre
        // vraiment. Bénéfice de bord : ce `pointerdown` ne coûte plus rien.
        movingSel = true
        moveStarted = false
        moveDownX = e.clientX
        moveDownY = e.clientY
        moveLastX = e.clientX
        moveLastY = e.clientY
        moveTotalX = 0
        moveTotalY = 0
        // Vidés jusqu'à l'ouverture réelle : les ids du geste se figent sur les
        // MORCEAUX, donc APRÈS la matérialisation (sinon le geste déplacerait
        // des parents qui n'existent plus). D'ici là, rien à déplacer.
        moveIds = []
        return
      }
      /**
       * Un chemin OUVERT survit au posé (T5) : c'est le RELÂCHÉ qui décide de
       * son sort — poser un sommet, le fermer, ou le remplacer par un tracé
       * neuf. Vider la sélection dès le posé, comme on le fait au repos, avait
       * deux effets que le banc a montrés : le 4ᵉ tap d'un polygonal repartait
       * de zéro (`clearSelection` referme le chemin, et le relâché ne trouvait
       * plus rien à prolonger), et un tap de FERMETURE refermait sur une
       * sélection déjà vidée. Le tap qui remplace vraiment le chemin, lui, vide
       * la sélection un événement plus tard, par `appliquerChemin`.
       */
      // Les OUTILS QUI COUPENT ne vident pas la sélection en tombant à côté
      // (T10 pour les Ciseaux, T20 pour la lame) : leur sélection n'est pas une
      // intention de l'utilisateur, c'est le RÉSULTAT de leur dernière coupe —
      // la détruire parce qu'on a raté sa visée n'apporte rien et fait perdre de
      // vue ce qu'on venait de produire. Ils la vident quand ils COUPENT
      // (`couperAuxCiseaux` et `performCut`, avant de muter), et c'est le seul
      // cas où elle a cessé d'être vraie. Mesuré au banc : sans cette exception,
      // un clic dans le vide sous les ciseaux ramenait la sélection de 2 à 0.
      if (chemin === null && !estOutilCoupe(tools.tool)) clearSelection()
    }
    /**
     * CISEAUX (T10) : ni poignée, ni intérieur de boîte — le posé COUPE, tout de
     * suite, et rien ne suit. C'est ici que le second outil de sélection pose son
     * sous-test, à l'endroit annoncé par le commentaire d'ordre ci-dessus.
     *
     * Aucun drapeau de geste n'est levé : il n'y a pas de geste, il y a un acte.
     * `gesturePointer`, posé en tête de branche, retombe tout seul au relâché
     * (`if (!gestureActive()) gesturePointer = -1`, point de sortie unique).
     */
    if (tools.tool === 'scissors') {
      couperAuxCiseaux(e.clientX, e.clientY)
      return
    }
    /**
     * CUTTER (T20), la place réservée par le commentaire d'ordre ci-dessus.
     *
     * Lui, contrairement aux Ciseaux, est un GESTE : il trace avant de trancher,
     * et il lève donc son drapeau. La coupe a lieu au RELÂCHÉ et là seulement —
     * un geste destructif dont on n'a pas vu la fin ne mute rien (cf.
     * `abortGestures`).
     */
    if (tools.tool === 'cut') {
      cutActive = true
      cutPts = [e.clientX, e.clientY]
      // Ancre de la coupe DROITE (⌥) : ⌥ ne peut pas être lu au posé (alt+clic
      // est la pipette, elle a déjà rendu la main plus haut), donc le mode droit
      // naît au premier mouvement et lui faut ce point de départ.
      cutDownX = e.clientX
      cutDownY = e.clientY
      return
    }
    // Ni poignée ni intérieur : le geste est un TRACÉ de frontière — ou un CLIC,
    // ce que seul le relâché saura dire (`handlePointerUp`, arbitrage par la
    // longueur parcourue).
    lassoActive = true
    lassoDownX = e.clientX
    lassoDownY = e.clientY
    lassoLastX = e.clientX
    lassoLastY = e.clientY
    /**
     * AUTOMATIC (T6) : le posé DÉSIGNE, il ne trace pas. Il emprunte quand même
     * `lassoActive` — délibérément : c'est le drapeau de geste de l'outil de
     * sélection, et il porte DÉJÀ ses sorties exhaustives (relâché, annulation,
     * Échap, `abortGestures`, filet `window.pointerup`, gel de la caméra, verrou
     * d'undo par `gestureActive`). Un sixième drapeau aurait redemandé cette
     * liste entière, et c'est exactement comme ça que naissent les latchs sans
     * sortie de la leçon n°71.
     *
     * `lassoPts` reste VIDE : la frontière ne se dessine pas (le liseré vif
     * exige `length >= 4`), et le relâché sort par sa propre branche avant tout
     * arbitrage clic/tracé.
     */
    if (lassoMode === 'auto') {
      lassoPts = []
      lassoBaseLen = 0
      autoPoser(e.clientX, e.clientY)
      return
    }
    // REPRISE : le tracé vif repart du chemin DÉJÀ posé, converti une fois dans
    // le repère de cette frame. Tout le reste — l'affichage par `poly()`, la
    // longueur parcourue, la sélection au relâché — travaille alors sur le
    // chemin ENTIER sans savoir qu'il a été repris : un seul chemin de code,
    // et « lever/reposer » rend exactement le même polygone qu'un tracé continu.
    lassoPts = lassoReprise && chemin !== null ? cheminVersEcran(chemin) : []
    lassoBaseLen = lassoPts.length
    lassoPts.push(e.clientX, e.clientY)
    return
  }

  // brosses — et GOMME PIXEL (même chemin de tracé, aperçu sur le mesh
  // transparent à écriture de profondeur ; QuickShape valable aussi)
  drawing = true
  gesturePointer = e.pointerId // porteur du geste (1bis) — cf. `gesturePointer`
  liveIsErase = tools.tool === 'eraser'
  // Alpha Lock du calque actif capturé au départ du trait ; l'aperçu live
  // est masqué pareil (même blend custom) — pas de saut au lâcher
  liveLocked = !liveIsErase && stack.active.alphaLock === true
  ;(liveMesh as unknown as { blendMode: string }).blendMode = liveLocked ? 'alpha-lock' : 'inherit'
  liveType = e.pointerType
  if (liveIsErase) {
    // Gomme = vraie brosse (4.1) : même voie que les brosses (makeBrush →
    // tools.brushParams() renvoie le profil de gomme réglable). Fin du hardcode.
    const mb = makeBrush(e.pointerType)
    liveBrush = mb.brush
    liveAlpha = mb.alpha
    livePressureOn = mb.pressureOn
  } else {
    const mb = makeBrush(e.pointerType)
    liveBrush = mb.brush
    liveAlpha = mb.alpha
    livePressureOn = mb.pressureOn
    // Inconditionnel depuis la 8.9 : la couleur peut ne pas avoir changé alors
    // que la BROSSE, elle, vient de passer de lisse à grainée (ou l'inverse).
    // Le garde d'égalité sur la seule couleur laissait alors le ruban avec la
    // matière du trait précédent.
    liveColor = currentColor
    appliquerEncreVive(liveColor)
    liveMesh.filters = liveAlpha < 1 ? [alphaFilterFor(liveAlpha)] : []
  }
  /**
   * DYNAMIQUE DE COULEUR (T9) — le TIRAGE a lieu ici, une fois par trait.
   *
   * NEUTRE = COURT-CIRCUIT (leçon n°76) : les six canaux à zéro et rien de ce
   * bloc ne s'exécute au-delà d'une comparaison — pas de tirage, pas de
   * conversion, pas de quantification, et `liveColor` reste EXACTEMENT la
   * couleur primaire posée quinze lignes plus haut. C'est ce qui garde les
   * bancs `?seed=` bit-identiques.
   *
   * Le cumul de pression se remet à zéro AVANT le premier `ingerer` : sans ça,
   * la moyenne du trait démarrerait sur les pressions du trait précédent.
   */
  cumulPression = 0
  nbPtsPression = 0
  cumulPressionActif = !liveIsErase && couleurSuitPression()
  const couleurDyn = !liveIsErase && !couleurNeutre()
  if (couleurDyn) {
    liveDynPrim = currentColor
    liveDynSec = paletteApi.getSecondary()
    tirerCouleur()
  }
  // Les deux suivis de geste s'ouvrent AVANT le premier point (4.5, 4.6) : sans
  // ça, le premier point du trait mesurerait le saut depuis la fin du trait
  // PRÉCÉDENT — une vitesse énorme et fausse, pile au départ. Le premier point
  // passe toujours tel quel (« Tip Attachment », cf. `debutStab`).
  debutTrace(e.clientX, e.clientY, e.timeStamp)
  debutStabTrace(e.clientX, e.clientY, e.timeStamp)
  debutPrediction(e.clientX, e.clientY, e.timeStamp)
  // TOUS les réglages d'entrée s'appliquent ICI, à l'INGESTION (4.4, 4.5, 4.6,
  // 4.13) : ce qui est rangé dans le trait est déjà la grandeur définitive, donc
  // un trait posé ne bougera plus jamais si l'un d'eux change. Tous neutres par
  // défaut = retour immédiat des arguments, au bit près (cf. `ingerer`).
  /**
   * L'ASSIST S'ARME ICI (8.5), avant le premier `ingerer` — c'est le posé qui
   * fixe l'origine de la règle, et le premier point doit passer libre.
   * Deux conditions, lues une fois : le calque le demande, et le guide courant a
   * une géométrie à suivre (la symétrie n'en a pas — elle réplique).
   */
  assistArme = stack.active.assisted === true && assistContraint()
  if (assistArme) assistDebut(e.clientX, e.clientY, camera)
  livePoints = [ingerer(e.clientX, e.clientY, e.pressure || 0.5, e.timeStamp, tiltDe(e))]
  /**
   * RULER SNAP (T19) — PREMIÈRE des deux requêtes d'index du tracé, et la
   * frontière est ici : `ingerer` n'a pas gagné une ligne, donc rien ne peut
   * s'exécuter par point. Éteint, ce bloc coûte une comparaison de booléen.
   *
   * Le point est corrigé APRÈS l'ingestion, jamais avant : la chaîne de filtres
   * (stabilisation, vitesse, prédiction) doit continuer de voir la position que
   * la MAIN a produite — la nourrir de la position accrochée lui ferait mesurer
   * une vitesse et une direction qui n'ont jamais existé (leçon n°77).
   *
   * La GOMME est exclue : sa bande est invisible, l'accrocher déplacerait un
   * effacement sans que rien ne le montre.
   */
  if (accrocheTraits && !liveIsErase) {
    const a = accrocherAuVoisin(e.clientX, e.clientY)
    if (a !== null) {
      const p = livePoints[0]!
      p[0] = a[0]
      p[1] = a[1]
    }
  }
  // Après le premier point, donc avec une moyenne de pression déjà réelle : un
  // trait bref (un tap) n'a que celle-là, et il ne doit pas partir sur 0.
  if (couleurDyn) majCouleurVive()
  liveDirty = true
  quickShaped = false
  shapeState = null
  holdX = e.clientX
  holdY = e.clientY
  // Les DEUX horloges partent du posé : un trait qui vient de naître a une
  // pointe présente par construction, et `lastMoveT` laissé à zéro ferait
  // refuser le tout premier maintien du geste.
  lastInputT = performance.now()
  lastMoveT = lastInputT
  debug.sample(e, 1)
})

surface.addEventListener('pointermove', (e) => {
  // PROPRIÉTÉ DU GESTE, en tête et pour TOUS les drapeaux (1ter). Refuser le
  // POSÉ de l'intrus ne suffisait pas : ses `pointermove` continuaient
  // d'alimenter le trait d'une autre main — mesuré, un trait de 17 points en
  // ressortait à 18 et 562 px de large, avec une lisière jusqu'au second
  // stylet. Le filtre du bas ne couvrait que les trois gestes de sélection.
  //
  // CHEMIN CHAUD : conjonction ordonnée pour le cas dominant (le porteur
  // lui-même), qui sort sur UNE comparaison d'entiers ; `gestureActive()` n'est
  // évalué que pour un pointeur étranger. Aucune allocation. Coût réel de
  // l'ordre de la nanoseconde : l'A/B au banc n'a rien pu isoler au-dessus du
  // plancher de bruit de l'instrument (≤ 0,37 µs sur un `dispatchEvent` qui en
  // coûte ~5). Il n'y a pas de budget à défendre ici — et pour un pointeur
  // étranger, cette ligne RETIRE du travail au chemin chaud.
  if (e.pointerId !== gesturePointer && gesturePointer !== -1 && gestureActive()) {
    gestureRefusals++
    return
  }
  /**
   * LOUPE DE PIPETTE (T10) — deux nombres et un drapeau, JAMAIS une lecture GPU.
   * `⌥` est lu sur l'événement lui-même : aucun écouteur clavier de plus, et la
   * loupe apparaît au simple survol touche tenue, comme le veut le geste
   * historique (alt+clic). Désarmée, ce bloc coûte deux comparaisons.
   *
   * `!gestureActive()` N'EST PAS DÉCORATIF. Un posé de pipette n'ouvre jamais de
   * geste (la branche du `pointerdown` sort avant) — mais presser `⌥` AU MILIEU
   * d'un trait, lui, arrivait jusqu'ici et armait la loupe : un `readPixels`
   * synchrone par frame SOUS LA POINTE, c'est-à-dire le seul régime que ce
   * projet n'a pas le droit de payer. Court-circuit ordonné : l'appel n'a lieu
   * que si la pipette est en jeu, donc jamais sur le chemin du trait ordinaire.
   */
  if ((pipetteArmed || e.altKey) && !gestureActive()) {
    loupeAlt = e.altKey
    loupeX = e.clientX
    loupeY = e.clientY
    loupePose = true
    loupeCalque = e.shiftKey
    loupeSale = true
    loupeBougeT = performance.now()
    // CONTRE-PREUVE de la borne (b), jamais vraie en production : lire ICI, dans
    // le gestionnaire, doit faire exploser le compteur de `__encre.pipette()`
    // (N lectures par frame au lieu d'une). Sans elle, « au plus une lecture par
    // frame » ne serait qu'une affirmation (leçon n°75).
    if (loupeSabotage) lireLoupe()
    // Pas de `return` : la pipette ne bloque aucun autre survol (le curseur de
    // gomme, par exemple, continue de suivre).
  } else if (loupeAlt) {
    // `⌥` relâché pendant le survol : la loupe s'éteint là où elle est née.
    finLoupe()
  }
  if (tools.tool === 'eraser') {
    updateEraserCursor(e.clientX, e.clientY)
    if (tools.eraserMode === 'stroke') {
      // Un clic = UN trait effacé. En glissant, on n'efface à nouveau
      // qu'après un vrai déplacement — le tremblement du clic n'emporte
      // plus la pile.
      if (
        erasing &&
        Math.hypot(e.clientX - lastEraseX, e.clientY - lastEraseY) >
          Math.max(DRAG_EPS_PX, tools.eraserSize * 0.6)
      ) {
        lastEraseX = e.clientX
        lastEraseY = e.clientY
        eraseAt(e.clientX, e.clientY)
      }
      return
    }
    // mode pixel : le tracé continue plus bas (chemin de dessin partagé)
  }
  // Second rideau, conservé : le filtre de propriété PRINCIPAL est désormais en
  // tête du handler (1ter) et couvre TOUS les gestes. Celui-ci ne peut donc
  // plus rien intercepter — sauf dans le cas, impossible depuis la 1bis, d'un
  // geste de sélection SANS porteur, que le filtre de tête laisse passer par
  // repli délibéré. Il ne coûte que trois lectures de booléens.
  //
  // NE PAS y ajouter `drawing` ni `erasing` pour « corriger l'asymétrie » :
  // ces deux-là n'ont jamais eu de rideau ici, et leur en donner un ANNULERAIT
  // précisément le repli du filtre de tête (un geste sans porteur redeviendrait
  // impilotable au lieu de rester pilotable par n'importe quel pointeur). La
  // liste s'arrête à trois parce que ces trois-là ont toujours été plus stricts
  // que le repli, pas par oubli.
  // `cutActive` INCLUS pour la MÊME raison, et c'est plus grave ici : un lasso
  // mal fermé ne mute rien, une lame mal fermée TRANCHE.
  if ((movingSel || xforming || lassoActive || cutActive) && e.pointerId !== gesturePointer) return
  if (xforming) {
    updateXform(e.clientX, e.clientY, e.shiftKey)
    return
  }
  if (movingSel) {
    // Le geste n'est qu'ARMÉ tant que la pointe n'a pas franchi le seuil de
    // VRAI déplacement (leçon n°19) : sous ce seuil, on ne matérialise pas la
    // découpe et on ne sort aucun trait du champ. Au franchissement, le premier
    // delta appliqué part du POSÉ (et non du point de franchissement) : l'encre
    // reste collée à la pointe, sans décalage résiduel de 6 px.
    if (!moveStarted) {
      if (Math.hypot(e.clientX - moveDownX, e.clientY - moveDownY) <= DRAG_EPS_PX) return
      moveStarted = true
      beginSelectionDrag() // matérialise les découpes, puis sort les traits du champ
      moveIds = [...selected].map((s) => s.id)
      // T19 : les candidats d'alignement se construisent ICI — une requête
      // d'index par GESTE, après la matérialisation (la boîte à aligner est
      // celle des morceaux). Éteint, pas une ligne ne s'exécute.
      if (magnetisme) ouvrirSnapBoite()
    }
    let [dx, dy] = camera.screenVecToWorld(e.clientX - moveLastX, e.clientY - moveLastY)
    moveLastX = e.clientX
    moveLastY = e.clientY
    // ACCROCHAGE (T19) — court-circuit : éteint, `dx`/`dy` sont EXACTEMENT les
    // deux valeurs d'avant la tranche et tout ce qui suit est le chemin de la
    // 3E, au bit. Allumé, la pose visée saute à l'alignement.
    if (magnetisme) {
      corrigerSnapBoite(dx, dy, e.altKey)
      dx = snapDX
      dy = snapDY
    }
    moveTotalX += dx
    moveTotalY += dy
    moveStrokes(moveIds, dx, dy, false) // tuiles invalidées une fois, au lâcher
    return
  }
  /**
   * SURVOL DU NŒUD DE FERMETURE (T5) — l'anneau s'allume quand un tap fermerait
   * le chemin. L'affordance et le seuil sont le même nombre (`NODE_TOL_PX`),
   * donc l'écran répond exactement à la question « suis-je assez près ? ».
   *
   * Coût hors chemin ouvert : UNE comparaison à `null` par `pointermove`, et
   * elle est en tête de la conjonction. Chemin ouvert : un `hypot` de plus, et
   * le tracé n'est refait que si le booléen a CHANGÉ — sinon le mémo de
   * `drawSelectionLasso` retient tout.
   */
  if (chemin !== null && !lassoActive) {
    const pres =
      chemin.length >= 6 && distanceAuNoeud(chemin, 0, e.clientX, e.clientY) <= NODE_TOL_PX
    if (pres !== cheminPres) {
      cheminPres = pres
      camera.dirty = true
    }
  }
  // AUTOMATIC (T6) : le glissement règle le SEUIL, il n'allonge aucun tracé.
  // Devant la branche du tracé et pas dedans : `estMarquee` répond « non » pour
  // l'`auto` — à juste titre, ce n'est pas une forme — mais « pas une forme » ne
  // veut pas dire « un chemin de points » (c'est la négation qui avait rangé le
  // Polygonal du mauvais côté en T5).
  /**
   * LA LAME (T20) suit la pointe, en ROUGE et en pointillés : le geste ne
   * DÉSIGNE pas, il DÉTRUIT — il ne doit pas se confondre avec le bleu de la
   * sélection (règle UX de Reda : un état, un signal).
   *
   * ⌥ = COUPE EN LIGNE DROITE (T21c), lu sur l'ÉVÉNEMENT et non au posé, comme
   * ⇧/⌥ du marquee (T4) et ⌥ du snap (T19) : la polyligne se rabat sur ses deux
   * bouts, ancre du posé → pointe. Relâcher ⌥ en cours de geste garde le segment
   * droit déjà obtenu et reprend le tracé à main levée à partir de là — le
   * modificateur décrit ce que la main fait MAINTENANT, il ne réécrit pas le
   * passé. Ça rachète beaucoup d'imprécision : une lame à main levée sur un
   * réseau de traits parallèles tremble, une droite non.
   */
  if (cutActive) {
    if (e.altKey) cutPts = [cutDownX, cutDownY, e.clientX, e.clientY]
    else cutPts.push(e.clientX, e.clientY)
    cutGfx.clear()
    if (cutPts.length >= 4) {
      cutGfx.poly(cutPts, false).stroke({ color: 0xd92662, width: 1.5 })
    }
    return
  }
  if (lassoActive && lassoMode === 'auto') {
    autoRegler(e.clientX)
    return
  }
  if (lassoActive) {
    if (!estMarquee(lassoMode)) {
      lassoPts.push(e.clientX, e.clientY)
    } else {
      // MARQUEE (T4) : le polygone se REFAIT depuis l'ancre à chaque mouvement
      // — il n'accumule pas le chemin de la main. ⇧ et ⌥ sont lus sur
      // l'ÉVÉNEMENT, donc ils s'appliquent et se retirent en cours de geste,
      // comme dans Procreate. (⌥ ne peut pas être tenu AU POSÉ : alt+clic est
      // la pipette depuis l'étape 4 — divergence assumée, cf. tests-vague6.)
      lassoLastX = e.clientX
      lassoLastY = e.clientY
      lassoPts = marqueePoly(lassoMode, lassoDownX, lassoDownY, e.clientX, e.clientY, e.shiftKey, e.altKey)
    }
    clearLassoGfx()
    // Marquee = contour FERMÉ (c'est déjà la frontière définitive) ; lasso =
    // polyligne ouverte qui suit la pointe, refermée seulement au relâché.
    if (lassoPts.length >= 4) {
      lassoGfx.poly(lassoPts, estMarquee(lassoMode)).stroke({ color: ACCENT_GPU, width: 1.5 })
    }
    return
  }
  if (!drawing) return
  // Forme déjà cristallisée : la pointe posée ÉDITE la forme.
  if (quickShaped && shapeState) {
    const st = shapeState
    if (st.kind === 'line') {
      livePoints = linePoints(st.x0, st.y0, e.clientX, e.clientY, st.press)
    } else if (st.kind === 'poly' || st.kind === 'arc') {
      /**
       * LES FORMES DE LA 8.6 s'éditent par une SIMILITUDE autour de leur
       * centroïde — même grammaire que l'ellipse (glisser = redimensionner, ⇧ =
       * tourner), appliquée à un jeu de points quelconque plutôt qu'à une
       * équation.
       *
       * Une seule voie pour les deux familles, et c'est voulu : un triangle et
       * un arc n'ont pas d'axes propres à étirer, et leur inventer une poignée
       * chacun ferait deux mécaniques de plus à tenir d'accord (leçon n°66).
       * L'étirement non uniforme viendra avec le mode Edit Shape, qui est la
       * part reportée de cette tranche.
       *
       * `tsc` a attrapé l'oubli : sans cette branche, les nouvelles formes
       * tombaient dans le chemin de l'ellipse et lisaient `ex`/`ey` inexistants.
       */
      const base = st.base
      let k = 1
      let rot = st.rot
      if (e.shiftKey || e.ctrlKey) {
        const a = Math.atan2(e.clientY - st.cy0, e.clientX - st.cx0)
        if (!st.rotating) {
          st.rotating = true
          st.rotStart = a
          st.rotBase = st.rot
        }
        rot = st.rotBase + (a - st.rotStart)
        st.rot = rot
        k = st.echelle
      } else {
        st.rotating = false
        // Monter agrandit, descendre rétrécit — la même course que l'ellipse,
        // pour que la main n'ait pas deux réflexes à retenir.
        k = Math.max(0.05, Math.exp(-(e.clientY - st.snapY) / 250))
        st.echelle = k
      }
      const co = Math.cos(rot)
      const si = Math.sin(rot)
      const out: number[][] = []
      for (const p of base) {
        const dx = (p[0]! - st.cx0) * k
        const dy = (p[1]! - st.cy0) * k
        out.push([st.cx0 + dx * co - dy * si, st.cy0 + dx * si + dy * co, p[2]!])
      }
      livePoints = out
    } else if (e.shiftKey || e.ctrlKey) {
      // Shift/Ctrl maintenu : la pointe fait TOURNER la forme autour de son
      // centre (l'orientation demandée par Reda).
      const a = Math.atan2(e.clientY - st.ey, e.clientX - st.ex)
      if (!st.rotating) {
        st.rotating = true
        st.rotStart = a
        st.rotBase = st.rot
      }
      st.rot = st.rotBase + (a - st.rotStart)
      livePoints = ellipsePoints(st.ex, st.ey, st.curRx, st.curRy, st.a0, st.dir, st.press, st.rot)
    } else {
      st.rotating = false
      const dyv = e.clientY - st.snapY
      const dxv = e.clientX - st.snapX
      const u = Math.exp(-dyv / 250) // monter = agrandir, descendre = rétrécir
      const h = Math.exp(dxv / 350) // droite = élargir, gauche = aplatir
      st.curRx = Math.max(4, st.rx * u * h)
      st.curRy = Math.max(4, st.ry * (u / h))
      livePoints = ellipsePoints(st.ex, st.ey, st.curRx, st.curRy, st.a0, st.dir, st.press, st.rot)
    }
    liveDirty = true
    return
  }
  const coalesced = e.getCoalescedEvents ? e.getCoalescedEvents() : []
  if (coalesced.length > 0) {
    // Transformation sur CHAQUE échantillon coalescé, pas sur l'événement qui
    // les porte : ce sont eux les points du trait (cf. le posé plus haut). Et
    // chacun garde SON horodatage : les dater tous à l'instant du paquet
    // écraserait la vitesse, qui est justement ce qu'on mesure (4.5).
    for (const ev of coalesced) {
      // L'inclinaison est lue sur l'échantillon COALESCÉ, comme la pression et
      // l'horodatage : c'est lui le point du trait, et le stylet a bougé entre
      // deux paquets. La lire sur l'événement porteur figerait l'angle du
      // dernier échantillon sur tout le paquet.
      livePoints.push(
        ingerer(ev.clientX, ev.clientY, ev.pressure || 0.5, ev.timeStamp, tiltDe(ev)),
      )
    }
    debug.sample(e, coalesced.length)
  } else {
    livePoints.push(ingerer(e.clientX, e.clientY, e.pressure || 0.5, e.timeStamp, tiltDe(e)))
    debug.sample(e, 1)
  }
  // CONTRE-PREUVE de la borne du Ruler Snap (T19), jamais vraie en production :
  // armée, elle interroge l'index ICI, dans le gestionnaire. Le compteur de
  // `__encre.accrochage()` doit alors suivre le nombre de `pointermove` (200 au
  // lieu de 2). Sans elle, « une requête au posé, une au relâché » ne serait
  // qu'une affirmation (leçon n°75).
  if (accrocheSabotage) accrocherAuVoisin(e.clientX, e.clientY)
  // PRÉSENCE (n°19) — une écriture scalaire, sur CHAQUE `pointermove` et AVANT
  // le seuil : c'est la seule preuve que la pointe est encore là. Un stylet
  // sorti de proximité ne produit ni `pointerup` ni `pointercancel` (cf. le
  // filet de `window.blur` plus bas) — son seul symptôme est le silence, et
  // seule une horloge qui bat à chaque événement peut l'entendre.
  //
  // Volontairement APRÈS le `return` de la branche d'ÉDITION DE FORME plus
  // haut : une fois `quickShaped` levé, le déclencheur ne relit plus rien
  // (`!quickShaped` le garde), et l'édition n'a aucune horloge.
  lastMoveT = performance.now()
  // le chrono QuickShape ne repart que sur un vrai déplacement (pas le
  // tremblement naturel de la pointe)
  if (Math.hypot(e.clientX - holdX, e.clientY - holdY) > QS_IMMOBILE_PX) {
    holdX = e.clientX
    holdY = e.clientY
    lastInputT = lastMoveT
  }
  liveDirty = true
})

function addStroke(
  points: Float32Array,
  originX: number,
  originY: number,
  drawZoom: number,
  brush: BrushOptions,
  color: string,
  locked: boolean,
  alpha: number,
  layerId: number,
  /**
   * LE NŒUD DE NAISSANCE (zoom ∞, phase 2, T2b) — le référentiel dans lequel
   * `originX/originY` et `points` sont exprimés.
   *
   * ⚠️ OBLIGATOIRE, sans valeur par défaut, et c'est délibéré : les deux
   * défauts imaginables sont faux la moitié du temps. `0` clouerait à la racine
   * un trait tracé en profondeur (coordonnées locales lues comme des
   * coordonnées de racine : 2³² d'erreur) ; `camera.node` donnerait le nœud du
   * REGARD à un morceau dérivé d'un trait qui vit ailleurs (découpe, réplique,
   * fusion). Le typecheck oblige donc chaque site à DIRE — c'est la même
   * doctrine que T2a, appliquée à la naissance.
   *
   * Un trait qui naît dans un nœud le MATÉRIALISE : le nœud cesse d'être
   * provisoire et entrera au fichier. Sans ça, un aller-retour de zoom
   * laisserait une traînée de nœuds vides dans le document.
   */
  nd: number,
  erase = false,
  alphaLocked = false,
  /** Ordre d'empilement IMPOSÉ (restauration de la persistance uniquement) :
   * un document rechargé doit retrouver l'ordre exact qu'il avait, pas un
   * ordre re-dérivé de ses nouveaux ids. Partout ailleurs : compteur. */
  orderOverride?: number,
): StrokeRec {
  // LA BUTÉE SUIT L'ENCRE, en une comparaison : un trait posé plus profond
  // ouvre le zoom d'autant (cf. `maxDrawZoomDoc`). C'est le seul endroit où le
  // document grandit en profondeur, donc le seul qui ait à le dire.
  if (drawZoom > maxDrawZoomDoc) {
    maxDrawZoomDoc = drawZoom
    majPlafondZoom()
  }
  let minX = 0
  let minY = 0
  let maxX = 0
  let maxY = 0
  const n = points.length / 3
  for (let i = 0; i < n; i++) {
    const x = points[i * 3]!
    const y = points[i * 3 + 1]!
    if (x < minX) minX = x
    else if (x > maxX) maxX = x
    if (y < minY) minY = y
    else if (y > maxY) maxY = y
  }
  const m = brush.size
  const wx0 = originX + (minX - m) / drawZoom
  const wy0 = originY + (minY - m) / drawZoom
  const wx1 = originX + (maxX + m) / drawZoom
  const wy1 = originY + (maxY + m) / drawZoom
  const order = orderOverride ?? nextOrder
  if (order >= nextOrder) nextOrder = order + 1
  const rec: StrokeRec = {
    id: strokes.length,
    // moteur-ordre : l'ordre vient d'un COMPTEUR DE DOCUMENT, pas de
    // `strokes.length`. Sur un document neuf les deux coïncident (donc
    // bit-identique), mais après un rechargement les `order` restitués sont
    // CREUX (trous des traits purgés) alors que les ids ont été compactés :
    // repartir de `strokes.length` insérerait le trait neuf AU MILIEU de la
    // pile au lieu de le poser dessus.
    order,
    layerId,
    // LE NŒUD (T2b). Écrit seulement s'il n'est PAS la racine : un champ absent
    // vaut 0 partout dans le moteur comme sur le disque, et l'omettre garde les
    // enregistrements d'un document ordinaire strictement identiques à ceux
    // d'avant la phase 2 (leçon n°80).
    ...(nd !== 0 ? { nd } : {}),
    mesh: null,
    deleted: false,
    erase,
    alphaLocked,
    alpha,
    originX,
    originY,
    drawZoom,
    thicknessLocked: locked,
    tessAtZoom: drawZoom,
    points,
    brush,
    color,
    // Jamais teinté À LA NAISSANCE, morceaux de découpe compris : c'est
    // `tintSelected` qui les fait entrer dans la sélection, et lui seul.
    selTint: null,
    minX,
    minY,
    maxX,
    maxY,
    wx0,
    wy0,
    wx1,
    wy1,
    wSize: Math.max(wx1 - wx0, wy1 - wy0),
    epoch: 0,
    queued: false,
    dragging: false,
    previewSplit: false,
    loupe: false,
  }
  strokes.push(rec)
  // UN TRAIT EST NÉ ICI : le nœud cesse d'être provisoire et entrera au fichier.
  // Sans ça, un aller-retour de zoom laisserait une traînée de nœuds vides.
  if (nd !== 0) {
    camera.table.materialiser(nd)
    // …et la table part au disque DANS LA MÊME transaction que le trait, ET
    // elle est reprise avec lui si la transaction avorte (`Lot.noeuds`) : un
    // trait persisté sans son nœud reviendrait à la racine au rechargement, en
    // silence. La garantie n'a de valeur QUE si les deux moitiés survivent au
    // même échec — sinon la prose promet ce que le code ne tient pas.
    persist.markNoeuds(camera.table.entrees())
  }
  indexFor(rec.nd ?? 0).insert(rec.id)
  if (!erase) stack.noteInk(layerId, 1)
  if (locked) lockedStrokes.push(rec)
  return rec
}

/** Tableau vide PARTAGÉ du chemin court-circuité de `endStroke` : la portée par
 * défaut ne doit pas payer une allocation par trait posé. */
const VIDE: StrokeRec[] = []

/**
 * LES RÉPLIQUES DE SYMÉTRIE (vague 8, T1 — décision A du plan).
 *
 * Chaque réplique est un TRAIT ORDINAIRE, pas un brin d'un enregistrement
 * multi-brins, et les trois raisons sont mesurables (plan §4 A) : (1) gomme,
 * lasso, découpe, transform, fusion, persistance, tuiles et export savent déjà
 * traiter un `StrokeRec` — un genre nouveau leur demanderait à tous une branche ;
 * (2) la bbox d'encre d'un trait multi-brins couvrirait toute la figure et
 * tuerait le culling par emprise (leçon n°45) ; (3) c'est la sémantique de
 * Procreate — une réplique est de la peinture, gommer un côté ne gomme pas
 * l'autre.
 *
 * LA GÉOMÉTRIE EST EXACTE, sans re-tessellation : les points d'un trait sont
 * stockés relativement à SON premier point, donc la partie linéaire de la
 * réflexion suffit à les transporter (`refl(Pᵢ) − refl(P₀) = M·(Pᵢ − P₀)`), et le
 * 3ᵉ canal — la largeur déjà décidée à l'ingestion — ne bouge pas. Une isométrie
 * conserve les longueurs d'arc : la pression simulée et les fuseaux d'extrémité
 * rendront les mêmes valeurs. Rien à baker (leçon n°59, qui vise la découpe).
 *
 * Les `order` sont CONSÉCUTIFS, comme les bandes sœurs de la gomme et à la
 * différence des morceaux d'une découpe (leçon n°61) : deux répliques ne sont pas
 * les deux moitiés d'un même trait, ce sont deux traits. Là où elles se
 * chevauchent — un tracé à cheval sur l'axe — un translucide s'assombrit, et
 * c'est exact : Procreate fait pareil, la peinture miroir se superpose.
 *
 * Hors chemin chaud : appelée une fois au LÂCHÉ. Son coût est borné par le
 * nombre de répliques, jamais par le document (chiffré au banc, N = 1 et 2, sur
 * document vide et sur 100 000 traits).
 */
function emettreRepliques(rec: StrokeRec, pts: Float32Array): StrokeRec[] {
  const isos = isometriesMonde()
  if (isos.length === 0) return VIDE
  const out: StrokeRec[] = []
  const n = pts.length / 3
  for (const r of isos) {
    const q = new Float32Array(pts.length)
    for (let i = 0; i < n; i++) {
      const dx = pts[i * 3]!
      const dy = pts[i * 3 + 1]!
      q[i * 3] = r.a * dx + r.c * dy
      q[i * 3 + 1] = r.b * dx + r.d * dy
      q[i * 3 + 2] = pts[i * 3 + 2]!
    }
    const ox = rec.originX - r.px
    const oy = rec.originY - r.py
    const rep = addStroke(
      q,
      r.px + r.a * ox + r.c * oy,
      r.py + r.b * ox + r.d * oy,
      rec.drawZoom,
      rec.brush,
      rec.color,
      rec.thicknessLocked,
      rec.alpha,
      rec.layerId,
      rec.nd ?? 0, // réplique de guide : le nœud du trait répliqué
      rec.erase,
      rec.alphaLocked,
    )
    rep.epoch = epoch
    mountStroke(rep)
    if (rep.mesh) mounted.push(rep)
    // Même entretien que l'original, branche par branche : sans `recentStrokes`,
    // une réplique posée en vue DENSE serait démontée par la purge avant que la
    // tuile qui la porte soit recuite (leçon n°49).
    recentStrokes.push(rep)
    if (recentStrokes.length > 64) recentStrokes.shift()
    tiles.invalidate(rep.wx0, rep.wy0, rep.wx1, rep.wy1)
    persist.markDirty(rep.id)
    stack.touch(rep.layerId)
    out.push(rep)
    // Un coup de gomme multi-calques (T16a) mirroité doit creuser le même trou
    // de l'autre côté SUR LES MÊMES CALQUES : la réplique reçoit ses bandes
    // sœurs par le chemin de l'original, jamais par un second.
    if (rec.erase && eraseScope !== null) out.push(...bandesSoeurs(rep, q))
  }
  return out
}

/**
 * BANDES SŒURS d'un coup de gomme multi-calques (T16a).
 *
 * Pourquoi N traits et non un seul marqué « tous calques » : l'effacement est un
 * TEST DE PROFONDEUR joué dans la passe de rendu d'UN calque (bande ERASE_Z
 * dessinée avant l'opaque, 3B.1). Une bande n'existe que là où elle est cuite ;
 * pour mordre trois calques, il faut trois bandes. C'est aussi ce qui fait que
 * tout le reste suit sans une ligne : persistance, undo, `order`, vignettes,
 * tuiles et purge traitent chaque bande comme la bande mono-calque d'avant.
 *
 * Les `order` sont CONSÉCUTIFS et non partagés — à la différence des morceaux
 * d'une découpe (leçon n°61), dont le partage empêche un translucide de
 * s'auto-assombrir à la jonction. Ici rien ne se blende : chaque bande est seule
 * sur son calque, invisible (0,0,0,0), et n'a aucune sœur avec qui composer.
 *
 * Hors chemin chaud : appelée une fois au LÂCHÉ, jamais par point. Son coût est
 * borné par le nombre de calques, pas par le document.
 */
function bandesSoeurs(rec: StrokeRec, pts: Float32Array): StrokeRec[] {
  const out: StrokeRec[] = []
  for (const layerId of eraseScope!) {
    if (layerId === rec.layerId) continue
    // Buffer PROPRE par bande : les points d'un trait sont re-swappés par l'undo
    // d'un transform et réécrits par une simplification — deux traits qui
    // partageraient un Float32Array se corrompraient l'un l'autre (leçon n°7,
    // prise du côté des données).
    const soeur = addStroke(
      pts.slice(),
      rec.originX,
      rec.originY,
      rec.drawZoom,
      rec.brush,
      rec.color,
      false, // la gomme pixel n'est jamais verrouillée en épaisseur
      rec.alpha,
      layerId,
      rec.nd ?? 0, // bande sœur de gomme : le nœud du trait qu'elle suit
      true,
      rec.alphaLocked,
    )
    soeur.epoch = epoch
    mountStroke(soeur)
    if (soeur.mesh) mounted.push(soeur)
    // Même entretien que la bande du calque actif, branche par branche : sans
    // ce `recentStrokes`, une sœur posée en vue DENSE serait démontée par la
    // purge avant que la tuile qui la porte soit recuite — le trou clignoterait
    // sur les autres calques et pas sur l'actif (leçon n°49 : un état de trait
    // s'honore dans CHAQUE branche de montage, vue dense comprise).
    recentStrokes.push(soeur)
    if (recentStrokes.length > 64) recentStrokes.shift()
    tiles.invalidate(soeur.wx0, soeur.wy0, soeur.wx1, soeur.wy1)
    persist.markDirty(soeur.id)
    stack.touch(layerId)
    out.push(soeur)
  }
  return out
}

function endStroke(): void {
  if (!drawing) return
  drawing = false
  finTrace() // cf. `cancelStroke` : les deux sorties du trait les ferment
  finStabTrace()
  finPrediction()
  assistFin()
  assistArme = false
  if (livePoints.length > 0) {
    /**
     * RULER SNAP (T19) — SECONDE et dernière requête d'index du tracé. Le trait
     * n'est pas encore dans l'index (`addStroke` vient après), il ne peut donc
     * pas s'accrocher à lui-même.
     *
     * QuickShape est exclu : sa géométrie est une forme PARFAITE synthétisée
     * (`linePoints`, `ellipsePoints`), et lui tirer un bout vers un voisin la
     * rendrait imparfaite — c'est-à-dire lui retirer sa seule raison d'être.
     */
    if (accrocheTraits && !liveIsErase && !quickShaped && livePoints.length > 1) {
      const p = livePoints[livePoints.length - 1]!
      const a = accrocherAuVoisin(p[0]!, p[1]!)
      if (a !== null) {
        p[0] = a[0]
        p[1] = a[1]
      }
    }
    // Finaliser = compacter en Float32Array local, tesseller, AJOUTER à la
    // scène, à l'index spatial et à l'historique. Rien d'autre.
    const first = livePoints[0]!
    const fx = first[0]!
    const fy = first[1]!
    const pts = new Float32Array(livePoints.length * 3)
    /**
     * LE SEUL ENDROIT OÙ LE DESSIN RENCONTRE LA ROTATION (T22).
     *
     * `livePoints` est en px ÉCRAN — c'est le repère où l'aperçu vit et où la
     * pointe parle. Les points STOCKÉS, eux, sont dans un repère aligné sur le
     * MONDE (à l'échelle `drawZoom` près) : c'est ce que suppose `layoutStroke`,
     * qui leur applique l'angle du canevas au rendu. Sous canevas tourné il faut
     * donc DÉ-ROTER les deltas ici, sinon le trait serait tourné deux fois — une
     * fois par la main qui l'a tracé de travers, une fois par le layout.
     *
     * Deux boucles et non une expression unique, et la raison est précise : ces
     * octets sont ÉCRITS dans un `Float32Array` que l'empreinte du banc lit
     * byte à byte. La forme tournée est bit-identique sur tout le domaine réel
     * (400 000 tirages, 0 écart), mais elle peut retourner le SIGNE d'un zéro —
     * la seule chose que ces octets conservent et que les autres sites, qui ne
     * font que consommer la valeur, ne peuvent pas trahir. Court-circuit, donc
     * (leçon n°76), là où le neutre doit être prouvable et pas argumenté.
     */
    if (camera.angle === 0) {
      for (let i = 0; i < livePoints.length; i++) {
        const p = livePoints[i]!
        pts[i * 3] = p[0]! - fx
        pts[i * 3 + 1] = p[1]! - fy
        pts[i * 3 + 2] = p[2]!
      }
    } else {
      const c = camera.cosA
      const sn = camera.sinA
      for (let i = 0; i < livePoints.length; i++) {
        const p = livePoints[i]!
        const dx = p[0]! - fx
        const dy = p[1]! - fy
        pts[i * 3] = dx * c + dy * sn
        pts[i * 3 + 1] = dy * c - dx * sn
        pts[i * 3 + 2] = p[2]!
      }
    }
    const [wx, wy] = camera.screenToWorld(fx, fy)
    /**
     * LA GOMME DEVIENT DESTRUCTIVE (T7) — ICI, au relâché, et NULLE PART
     * AILLEURS.
     *
     * ⛔ Ce point du code est le seul de tout le moteur où la gomme découpe. Le
     * `pointermove` n'y touche pas : un dab reste O(1), c'est la raison d'être
     * de la gomme par profondeur et le dossier l'écrit en encadré.
     *
     * TROIS TEMPS, et l'ordre est le mécanisme : on PLANIFIE (aucune écriture au
     * document), on décide si la matérialisation est complète, on APPLIQUE.
     * Décider en cours de route laisserait un document à moitié découpé et à
     * moitié couvert d'une bande — un état que personne n'a demandé et que
     * l'undo ne saurait pas défaire d'un pas.
     *
     * REFUS ⇒ LE CHEMIN D'AUJOURD'HUI, à l'octet près : la bande est posée, les
     * sœurs aussi, l'op d'historique est celle d'avant ce diff. Ce n'est pas un
     * repli inventé pour l'occasion (leçon n°58) — c'est le chemin de production
     * de `?legacy=1` et de tout trait à épaisseur verrouillée.
     */
    if (liveIsErase) {
      const t0 = performance.now()
      const plan = planifierGomme(pts, liveBrush, wx, wy, camera.zoom, eraseScope, stack.activeId)
      if (plan.refus === null) {
        const n = appliquerGomme(plan)
        gommeBilan = {
          materialisee: true,
          refus: null,
          traits: n,
          coupes: plan.coupes.length,
          avales: plan.avales.length,
          candidats: plan.candidats,
          mordus: plan.mordus,
          ms: +(performance.now() - t0).toFixed(3),
        }
        // RIEN N'EST AJOUTÉ AU DOCUMENT — pas même quand la gomme n'a mordu
        // personne. Une bande qui ne mord rien est une dette pure : elle
        // mordrait le premier trait qu'on déposerait là plus tard, ce qui est
        // EXACTEMENT le symptôme que cette tranche existe pour fermer.
        livePoints = []
        liveMesh.visible = false
        liveEraseMesh.visible = false
        cacherRepliquesVives()
        liveIsErase = false
        eraseScope = null
        liveDirty = false
        cumulPressionActif = false
        // Les deux dernières lignes de cette fonction, littéralement — pas une
        // fonction inventée pour l'occasion : sortir plus tôt sans elles
        // laisserait QuickShape armé après un coup de gomme.
        finQuickShape()
        return
      }
      gommeBilan = {
        materialisee: false,
        refus: plan.refus,
        traits: 0,
        coupes: 0,
        avales: 0,
        candidats: plan.candidats,
        mordus: plan.mordus,
        ms: +(performance.now() - t0).toFixed(3),
      }
      console.warn(`[encre] gomme : bande CONSERVÉE (${plan.refus}) — elle mordra ce qui passera dessous`)
    }
    const rec = addStroke(
      pts,
      wx,
      wy,
      camera.zoom,
      liveBrush,
      liveIsErase ? '#000000' : liveColor,
      // la gomme pixel n'est jamais verrouillée en épaisseur
      liveIsErase ? false : thicknessLock,
      liveAlpha,
      stack.activeId,
      // ⚠️ RACINE, PAS `camera.node` — et c'est un refus, pas un oubli. Les
      // coordonnées d'un trait vif viennent de `screenToWorld`, qui rend du
      // MONDE DE LA RACINE. Naître à `camera.node` avec ces nombres-là, ce
      // serait lire des coordonnées de racine comme des coordonnées de nœud :
      // 2³² d'erreur, silencieuse. Faire naître profond exige d'abord de
      // déplacer le PLAN D'INTERACTION sur le nœud de la caméra — c'est la
      // tranche suivante, et jusqu'à elle tout naît à la racine.
      0,
      liveIsErase,
      liveLocked,
    )
    if (liveLocked) stack.notifyLockedContent()
    // la gomme pixel exige le depth buffer, donc un render target par calque
    if (liveIsErase) stack.notifyEraseContent()
    rec.epoch = epoch
    mountStroke(rec)
    if (rec.mesh) mounted.push(rec)
    recentStrokes.push(rec)
    if (recentStrokes.length > 64) recentStrokes.shift()
    tiles.invalidate(rec.wx0, rec.wy0, rec.wx1, rec.wy1)
    // GOMME MULTI-CALQUES (T16a) : les bandes SŒURS, une par autre calque de la
    // portée. `soeurs` est vide dès que la portée est le calque actif, et le pas
    // d'historique poussé est alors LITTÉRALEMENT celui d'avant le diff.
    const soeurs = liveIsErase && eraseScope !== null ? bandesSoeurs(rec, pts) : VIDE
    /**
     * SYMÉTRIE (8.1) : les répliques du même coup de pinceau. `VIDE` — et sans
     * une allocation — dès que la symétrie est éteinte, donc le pas d'historique
     * poussé est alors LITTÉRALEMENT celui d'avant le diff.
     */
    const repliques = symetrieActive() ? emettreRepliques(rec, pts) : VIDE
    history.push(
      soeurs.length === 0 && repliques.length === 0
        ? { type: 'add', id: rec.id }
        : // UN SEUL pas d'undo pour UN SEUL coup de pinceau : sans le `batch`, ⌘Z
          // défairait les bandes (ou les répliques) une par une et laisserait le
          // document dans un état que personne n'a dessiné — la moitié d'un
          // geste symétrique, ou le trou creusé sur certains calques seulement.
          {
            type: 'batch',
            ops: [rec, ...soeurs, ...repliques].map((r) => ({ type: 'add', id: r.id }) as HistoryOp),
          },
    )
    persist.markDirty(rec.id)
    stack.touch(rec.layerId)
    // USAGE ENGAGÉ de la couleur (vague 5 T5) : ici, et pas au choix de la
    // couleur. Un trait ABANDONNÉ passe par `cancelStroke`, qui ne vient jamais
    // jusqu'ici — il n'a rien posé, il n'entre donc pas dans l'History. La
    // gomme est exclue : son `#000000` est une convention de profondeur, pas
    // une couleur choisie.
    if (!liveIsErase) paletteApi.noterUsage(liveColor)
  }
  livePoints = []
  liveMesh.visible = false
  liveEraseMesh.visible = false
  // Les répliques du ruban s'éteignent avec lui : l'encre définitive vient
  // d'être posée, une réplique vive de plus serait un doublon d'une frame.
  cacherRepliquesVives()
  liveIsErase = false
  eraseScope = null // portée du geste (T16a) : elle meurt avec lui (leçon n°49)
  liveDirty = false
  // T9 : le drapeau de Color Pressure retombe sur CHAQUE sortie du trait, ici et
  // dans `cancelStroke` (leçon n°49). Il serait de toute façon réécrit au posé
  // suivant — mais un drapeau de geste qui survit à son geste est exactement ce
  // que cette leçon interdit de laisser passer.
  cumulPressionActif = false
  // QuickShape rejoint la liste (D2). ICI et pas plus haut : le Ruler Snap lit
  // `quickShaped` au-dessus pour s'exclure d'une forme parfaite — l'éteindre
  // avant le ferait accrocher le bout d'une ellipse à un voisin.
  finQuickShape()
}

surface.addEventListener('pointerup', (e) => {
  handlePointerUp(e)
  // PROPRIÉTÉ RENDUE, en un seul point de sortie. `handlePointerUp` a cinq
  // `return`, et aucun ne remettait `gesturePointer` à -1 : seul le chemin
  // d'avortement le faisait, si bien qu'après un geste normal le propriétaire
  // restait celui du geste PRÉCÉDENT. Plutôt que de répéter la remise à zéro
  // sur chaque sortie (et d'en oublier une au prochain ajout), on la déduit de
  // la vérité : plus aucun drapeau levé ⇒ plus de propriétaire.
  if (!gestureActive()) gesturePointer = -1
})
function handlePointerUp(e: PointerEvent): void {
  // Multi-touch : seul le pointeur QUI A OUVERT le geste le termine. Sans ce
  // filtre, le premier doigt relâché — fût-il le SECOND posé — faisait retomber
  // `movingSel`, si bien qu'au relâché suivant `nav.ts` lisait `gestureActive()`
  // déjà faux et déclenchait l'undo du tap 2 doigts SOUS le geste en cours
  // (leçon n°55). Le filet contre un geste bloqué n'est plus ce `pointerup`-ci
  // mais `abortGestures` (blur / relâché hors canvas), qui a une sortie
  // explicite au lieu d'un effet de bord.
  //
  // 1ter — il couvre TOUS les drapeaux et il est REMONTÉ AU-DESSUS du bloc
  // `erasing`, qui lui échappait par le haut : le relâché d'un doigt étranger
  // sur le canvas clôturait la gomme au trait d'une autre main (mesuré : le
  // geste n'était plus en cours du tout), et le même relâché finalisait un
  // TRAIT (17 points → 9). `drawing` n'était filtré nulle part.
  // `lassoActive` INCLUS : sa phase de TRACÉ était le seul moment où un
  // pointeur étranger gardait la main. Il ajoutait ses coordonnées au polygone
  // (un lasso qui part rejoindre l'autre doigt) et pouvait même le TERMINER,
  // déclenchant une sélection sur un tracé à moitié fait.
  if (gestureActive() && gesturePointer !== -1 && e.pointerId !== gesturePointer) return
  if (erasing) {
    finGomme()
    return
  }
  if (xforming) {
    commitXform() // réécrit les points, pousse l'op transform, invalide les tuiles
    return
  }
  if (movingSel) {
    movingSel = false
    moveStarted = false
    finSnapBoite() // guides éteints et candidats libérés (T19)
    endSelectionDrag()
    if (moveTotalX === 0 && moveTotalY === 0) {
      // déplacement nul : aucune op de geste à fusionner — la découpe
      // matérialisée au pointerdown reste son propre pas d'undo
      sealPendingSplitOp()
    } else {
      // mêmes ids que ceux réellement déplacés (figés au départ du geste)
      // découpe + déplacement = UN pas d'undo (⌘Z rend le trait ENTIER, en place)
      pushGestureOp({ type: 'move', ids: moveIds, dx: moveTotalX, dy: moveTotalY })
      // Invalidation des tuiles en une passe (zone de départ + arrivée).
      const b = selectionBBoxWorld()
      if (b) {
        tiles.invalidate(
          Math.min(b[0], b[0] - moveTotalX),
          Math.min(b[1], b[1] - moveTotalY),
          Math.max(b[2], b[2] - moveTotalX),
          Math.max(b[3], b[3] - moveTotalY),
        )
      }
    }
    return
  }
  if (cutActive) {
    cutActive = false
    cutGfx.clear()
    /**
     * UN CLIC NE COUPE PAS : il faut un vrai tracé. Même arbitre que partout
     * ailleurs (lasso, déplacement, poignées) et dans la même grandeur — la
     * LONGUEUR PARCOURUE, pas le nombre de points : un « clic » au stylet à
     * 120 Hz produit facilement six points de tremblement, et un geste qui n'a
     * pas eu lieu ne mute rien. Un raté ne dit rien ici : l'utilisateur voit
     * bien qu'il n'a pas tracé de ligne. C'est `performCut` qui parle quand la
     * ligne EXISTE et ne coupe rien (leçon n°64).
     */
    if (cutPts.length >= 4) {
      let bouge = 0
      for (let i = 2; i < cutPts.length; i += 2) {
        bouge += Math.hypot(cutPts[i]! - cutPts[i - 2]!, cutPts[i + 1]! - cutPts[i - 1]!)
      }
      if (bouge > DRAG_EPS_PX) performCut(cutPts)
    }
    cutPts = []
    return
  }
  if (lassoActive) {
    lassoActive = false
    clearLassoGfx()
    // AUTOMATIC (T6) : ni clic ni tracé — la sélection est déjà celle du seuil,
    // posée au fil du glissement. Le relâché ne fait que la CONFIRMER (bulle
    // éteinte, géométries d'origine figées, résultat annoncé). Sortie avant
    // l'arbitrage clic/tracé, qui n'a rien à arbitrer ici.
    if (lassoMode === 'auto') {
      autoRelacher()
      finirGesteSelection(e)
      lassoPts = []
      return
    }
    // CLIC ou TRACÉ ? Même seuil que partout ailleurs (déplacement, poignées,
    // gomme au trait), mesuré dans la grandeur propre à chaque geste :
    // - LASSO : la LONGUEUR PARCOURUE, pas le nombre de points. Un « clic » au
    //   stylet à 120 Hz produit facilement six points de tremblement, qui
    //   faisaient jusqu'ici un micro-lasso ne sélectionnant rien — un geste qui
    //   ne fait rien, sans un mot, sur l'outil dont T3 est le prérequis ;
    // - MARQUEE : la DIAGONALE ancre → dernier point. Un rectangle n'est pas un
    //   chemin parcouru : son périmètre vaut déjà 8 px pour un tremblement de
    //   2 px, ce qui déclarerait « tracé » tous les clics du mode.
    let bouge = 0
    if (!estMarquee(lassoMode)) {
      // Depuis `lassoBaseLen` : ce que la MAIN vient de parcourir, jamais le
      // chemin qu'elle reprend (T5).
      for (let i = lassoBaseLen + 2; i < lassoPts.length; i += 2) {
        bouge += Math.hypot(lassoPts[i]! - lassoPts[i - 2]!, lassoPts[i + 1]! - lassoPts[i - 1]!)
      }
    } else {
      bouge = Math.hypot(lassoLastX - lassoDownX, lassoLastY - lassoDownY)
    }
    if (estMarquee(lassoMode)) {
      // MARQUEE : une forme, jamais un chemin — elle ne se reprend pas et ne
      // laisse rien d'ouvert derrière elle.
      if (bouge > DRAG_EPS_PX && lassoPts.length >= 6) selectByLasso(lassoPts)
      else if (selectAt(lassoDownX, lassoDownY, lassoBehind) === 'vide') {
        toast('Rien ici — sélection vidée')
      }
    } else if (bouge > DRAG_EPS_PX) {
      /**
       * SEGMENT À MAIN LEVÉE. Il applique la sélection (fermeture IMPLICITE du
       * polygone, comme Procreate : on voit tout de suite ce qu'on a entouré)
       * ET il laisse le chemin OUVERT — dans TOUS les modes de chemin, sans
       * condition : c'est ce qui rend « lever puis reposer » possible après
       * n'importe quel lasso, et non après certains seulement.
       *
       * Ce qui empêche ce chemin toujours ouvert de manger le clic de la T3
       * n'est pas un drapeau, c'est `finirTapDeSelection` : sans nœud de
       * fermeture sous la pointe et hors mode Polygonal, un tap y tombe sur
       * `selectAt`, qui commence par `clearSelection` — le chemin meurt là, au
       * RELÂCHÉ. La désélection a donc bien lieu, simplement différée d'un
       * événement par rapport au posé (cf. la garde du `pointerdown`).
       */
      const w = new Array<number>(lassoPts.length)
      for (let i = 0; i < lassoPts.length; i += 2) {
        const [wx, wy] = camera.screenToWorld(lassoPts[i]!, lassoPts[i + 1]!)
        w[i] = wx
        w[i + 1] = wy
      }
      appliquerChemin(w, true)
    } else {
      finirTapDeSelection()
    }
    // BOOLÉENS (T7) : la composition vient APRÈS que le geste a posé sa
    // sélection, et elle est le même point de sortie pour les quatre branches
    // ci-dessus (marquee, clic de marquee, segment à main levée, tap). Un appel
    // par branche aurait été quatre endroits où l'oublier.
    finirGesteSelection(e)
    lassoPts = []
    return
  }
  void e
  // Geste avorté avant sa fin normale (Échap en plein glissement : `movingSel`
  // est déjà retombé) — la découpe matérialisée reste annulable. No-op dans
  // tous les autres cas.
  sealPendingSplitOp()
  endStroke()
}
/**
 * `abandonnerLeTrait` — le SEUL point où les interruptions divergent. Par
 * défaut l'encre déjà posée est finalisée (blur, `pointercancel`, relâché hors
 * canvas : le trait a bien eu lieu). Le second doigt, lui, ouvre un pan et
 * demande l'abandon (cf. `abandonGeste`).
 */
function abortGestures(abandonnerLeTrait = false): void {
  endNudge() // une salve de flèches se referme comme les autres gestes
  finGomme() // drapeau, portée ET pas d'undo de ce qu'elle a déjà détruit
  if (xforming) {
    cancelXform() // transform interrompu = abandonné (points inchangés)
    endSelectionDrag()
  }
  if (movingSel) {
    cancelSelectionMove() // geste interrompu par le système = annulé aussi
    endSelectionDrag()
  }
  sealPendingSplitOp() // une découpe matérialisée reste un pas d'undo
  lassoActive = false
  // LAME interrompue (blur, pointercancel, relâché hors canvas) : le tracé est
  // ABANDONNÉ, jamais appliqué. Couper est destructif — un geste dont on n'a pas
  // vu la fin ne doit pas trancher le document. C'est la divergence assumée avec
  // `endStroke` juste en dessous, qui FINALISE l'encre déjà posée : poser de
  // l'encre est additif, trancher ne l'est pas.
  cutActive = false
  cutPts = []
  cutGfx.clear()
  // L'Automatic (T6) meurt ici comme les autres : la sélection au seuil RESTE
  // (le système a interrompu le réglage, pas la sélection — même contrat que
  // `endStroke`, qui garde l'encre déjà posée), mais la bulle s'éteint et les
  // seaux sont libérés. Sans cette ligne, un blur en plein réglage laissait la
  // lecture affichée sur un geste qui n'existe plus.
  finAutoGeste()
  // Les booléens (T7) meurent avec le geste : un armement qui survivrait à une
  // interruption système composerait le geste SUIVANT, que personne n'a armé —
  // le latch sans sortie de la leçon n°71. Le mémo part avec lui (il ne
  // référence plus rien d'utile).
  selMemo = null
  if (selBool !== null) {
    selBool = null
    syncBoolButtons()
  }
  clearLassoGfx()
  gesturePointer = -1
  // L'encre déjà posée est FINALISÉE, jamais jetée — sauf abandon demandé, où
  // `cancelStroke` ferme exactement les mêmes suivis sans rien poser.
  if (abandonnerLeTrait) cancelStroke()
  else endStroke()
  // QuickShape (D2) : INCONDITIONNEL, et pas seulement par `endStroke` — celui-ci
  // sort à sa première ligne quand `drawing` est déjà faux (Échap puis blur,
  // second doigt puis changement d'onglet). Une interruption système ne doit
  // jamais laisser un verrou levé.
  //
  // APRÈS `endStroke` et jamais avant : la finalisation lit encore `quickShaped`
  // pour exclure une forme parfaite du Ruler Snap. L'éteindre d'abord ferait
  // accrocher le bout d'une ellipse cristallisée à un trait voisin — le geste
  // interrompu poserait une géométrie que le geste normal n'aurait pas produite.
  finQuickShape()
}
surface.addEventListener('pointercancel', (e) => {
  // Même propriété que le relâché : l'annulation système d'un pointeur
  // ÉTRANGER (un doigt posé au bord que l'OS reprend, un contact fantôme) ne
  // tue pas le geste d'une autre main — mesuré avant la 1ter : elle tronquait
  // le trait à 9 points sur 17. Celle du PORTEUR avorte comme avant.
  // `window.blur`, lui, reste inconditionnel : il n'a aucun pointeur à opposer.
  if (gestureActive() && gesturePointer !== -1 && e.pointerId !== gesturePointer) {
    gestureRefusals++
    return
  }
  abortGestures()
})
/**
 * FILET DE SÉCURITÉ du verrou de geste (règle UX de Reda : jamais d'état sans
 * indicateur ni sortie). Les six drapeaux de `gestureActive` verrouillent ⌘Z
 * et les taps 2/3 doigts ; s'ils restaient levés, ces commandes seraient mortes
 * pour la SESSION, en silence. Deux fuites réelles : `setPointerCapture` peut
 * échouer (stylet sorti de proximité — le `catch` du pointerdown), et le
 * relâché arrive alors hors du canvas, sans `pointerup` ni `pointercancel` pour
 * nous ; et un changement d'onglet en plein geste ne nous rend jamais la main.
 * L'indicateur, lui, est la ligne `geste` de l'overlay debug (touche `d`).
 */
window.addEventListener('blur', () => {
  // La salve de flèches se referme INCONDITIONNELLEMENT : elle n'est pas un
  // drapeau de `gestureActive` (elle ne verrouille rien), mais elle laisse des
  // traits hors du champ de chunks — qu'un onglet en arrière-plan garderait
  // sur leur mesh, le minuteur y étant fortement bridé par le navigateur.
  endNudge()
  // La loupe de pipette est du même bois : `⌥+Tab` change d'onglet SANS relâché
  // de touche visible ici, et le miroir d'`⌥` resterait levé — une loupe collée
  // à l'écran au retour, plus un `readPixels` par frame pour rien. C'est la
  // troisième sortie, avec Échap et le relâché de la touche (leçon n°49 : les
  // sorties se listent, elles ne se devinent pas).
  finLoupe()
  if (gestureActive()) abortGestures()
})
window.addEventListener('pointerup', (e) => {
  // Relâché AILLEURS que sur le canvas (l'UI DOM, une marge) : le canvas a son
  // propre chemin, complet, et la capture y ramène les événements normaux.
  if (e.target !== surface) {
    // Le relâché d'un AUTRE pointeur que celui qui pilote ne termine rien : même
    // filtre que les deux chemins du canvas (`pointermove` et `pointerup`), qui
    // le portent déjà. Sans lui, taper un bouton de la sidebar avec un second
    // doigt pendant qu'on glisse la sélection ramenait celle-ci à son point de
    // départ EN PLEIN GESTE, et le glissement continuait dans le vide — et,
    // depuis la 1bis, taper N'IMPORTE QUEL bouton pendant un TRAIT le tronquait
    // (le porteur n'existait que pour le lasso : `gesturePointer` valait -1 en
    // dessin, donc le filtre ne filtrait rien).
    //
    // Le repli `gesturePointer === -1` reste, et il est volontaire : si un futur
    // chemin levait un drapeau sans se déclarer porteur, comparer à -1 ne
    // matcherait AUCUN pointeur réel et le geste resterait bloqué pour la
    // session (⌘Z mort en silence) — soit le pire des deux échecs. On retombe
    // donc sur l'ancien comportement, qui privilégie le nettoyage.
    if (gestureActive() && (gesturePointer === -1 || e.pointerId === gesturePointer)) {
      abortGestures()
    }
  }
  // PROPRIÉTÉ RENDUE, déduite de la vérité — même règle qu'au canvas : plus
  // aucun drapeau levé ⇒ plus de porteur. HYGIÈNE, pas correctif : un porteur
  // périmé n'était lu nulle part (tous ses lecteurs sont gardés par
  // `gestureActive`, et le prochain `pointerdown` l'écrase). Elle est là pour
  // que l'état affiché par l'overlay debug ne mente pas, et pour qu'un futur
  // lecteur non gardé ne trouve pas un porteur fantôme.
  if (!gestureActive()) gesturePointer = -1
})

// Re-tessellation paresseuse (LOD) des traits montés, budget 2/frame.
let retessCursor = 0
function retessVisible(): void {
  let budget = 2
  const n = mounted.length
  for (let k = 0; k < n && budget > 0; k++) {
    retessCursor = (retessCursor + 1) % n
    const s = mounted[retessCursor]!
    if (!s.mesh) continue
    const drift = Math.abs(Math.log(camera.zoom / s.tessAtZoom))
    if (drift < (s.thicknessLocked ? 0.08 : 0.3)) continue
    const geo = tessellateStroke(s.points, optionsEcran(s))
    /**
     * ⚠️ T3 — UNE LOUPE PEUT DEVENIR VIDE ICI AUSSI, et son ancien mesh est
     * clippé à l'ANCIENNE fenêtre : le garder montrerait de l'encre que le
     * trait ne pose plus. Même règle qu'à `recalerLoupe`, écrite au même
     * endroit que la recuisson qui la déclenche. Le trait RESTE dans `mounted`
     * (on itère dessus : le retirer d'ici déplacerait le curseur sous nos
     * pieds) — sans mesh, la boucle le sautera, et `videZoom` empêche la file
     * de montage de le reprendre à chaque frame.
     */
    if (geo.indexCount === 0 && s.loupe) {
      const a = ancresLoupe.get(s)
      if (a !== undefined) {
        unmountStroke(s)
        stack.touch(s.layerId)
        a.videZoom = camera.zoom
        a.etendue = 0
        budget--
        continue
      }
    }
    if (geo.indexCount > 0) {
      if (s.loupe) {
        loupeRetess++
        const a = ancresLoupe.get(s)
        if (a !== undefined) a.videZoom = -1
      }
      s.mesh.removeFromParent()
      detruireMeshGrain(s.mesh)
      // Par la PORTE : ce site voit aussi les traits EN GLISSEMENT (une molette
      // pendant une transformation ou une salve de flèches n'est bloquée par
      // rien — `isDrawing` ne couvre ni l'une ni l'autre), et il les rebâtissait
      // sans profondeur : le correctif se désarmait tout seul dès ×1,35 de
      // dérive. Les bandes de gomme y reviennent aussi, et gardent donc leur
      // LOD pendant le geste au lieu de rester figées à la finesse du posé.
      poserMeshDeTrait(s, geo)
    }
    budget--
  }
}

/**
 * Même LOD, pour les aperçus de découpe : ils vivent HORS de `mounted` (leur
 * parent n'y est plus non plus), donc `retessVisible` ne les voit pas et leur
 * tessellation resterait FIGÉE à celle du relâché du lasso — zoomer ×20 sur une
 * sélection en attente montrerait les encoches que le moteur n'a plus depuis la
 * tranche D. Mêmes seuils de dérive que ci-dessus, VERROUILLÉ COMPRIS
 * (`0,08` : un trait à épaisseur écran constante dérive de 35 % d'épaisseur
 * apparente avant 0,3 — c'est précisément pourquoi `retessVisible` lui met un
 * seuil quatre fois plus serré, et un aperçu n'a aucune raison d'y échapper).
 *
 * UN parent par frame au maximum, et jamais pendant un geste : la Map est vide
 * hors sélection (coût nul, sortie immédiate) et le travail est borné pendant.
 * Ne se ré-arme pas : la reconstruction — ou l'échec — remet `zoom` à celui de
 * la caméra, donc la dérive retombe à 0 et rien ne repart tant que la caméra ne
 * bouge pas.
 */
function retessPreview(): void {
  if (previewSplits.size === 0 || gestureActive()) return
  for (const [id, v] of previewSplits) {
    const s = strokes[id]!
    if (Math.abs(Math.log(camera.zoom / v.zoom)) < (s.thicknessLocked ? 0.08 : 0.3)) continue
    const runs = pendingSplits.get(id)
    if (s.deleted || !runs) continue
    const host = buildPreviewHost(s, runs)
    if (!host) {
      // Rien de tessellable à ce détail : on GARDE l'aperçu en place, et on note
      // la tentative au zoom courant. Sans cette note, ce parent serait réessayé
      // — et échouerait — à CHAQUE frame, en tête de Map, affamant les autres :
      // la borne « un parent par frame » ci-dessous n'aurait plus rien à borner.
      // La reprise se fera à la prochaine dérive réelle de la caméra.
      v.zoom = camera.zoom
      return
    }
    destroyPreviewHost(v.host)
    v.host = host
    v.zoom = camera.zoom
    layoutPreviewOf(s, host) // placé À LA CRÉATION (leçons n°9 et 34)
    return // un seul par frame — les suivants passeront aux frames d'après
  }
}

// --- persistance locale (désactivée en mode semis) + semis de test ---
const persist = new Persistence((id) => {
  const s = strokes[id]
  if (!s) return null
  return {
    v: 3,
    id: s.id,
    order: s.order,
    layerId: s.layerId,
    // Le NŒUD, écrit seulement s'il n'est pas la racine (T3) : un document
    // ordinaire produit exactement les mêmes enregistrements qu'avant.
    nd: s.nd,
    // Champ OPTIONNEL : un trait non groupé n'écrit pas la clef (T14).
    groupId: s.groupId,
    erase: s.erase,
    alock: s.alphaLocked,
    ox: s.originX,
    oy: s.originY,
    drawZoom: s.drawZoom,
    brush: s.brush,
    color: s.color,
    // LA CLEF DISQUE RESTE `locked` (schéma v:1 à v:3) : renommer un champ
    // persisté ferait perdre le verrou d'épaisseur de tous les documents déjà
    // enregistrés. Le renommage de la T15 est une affaire de MÉMOIRE ; la
    // traduction se fait ici et à la relecture, aux deux seules frontières.
    locked: s.thicknessLocked,
    /** Verrou d'OBJET (T15) — clef neuve, optionnelle : un trait non verrouillé
     * ne l'écrit pas, et un document d'hier se relit sans elle. */
    objLock: s.locked,
    alpha: s.alpha,
    deleted: s.deleted,
    points: s.points,
  }
},
/**
 * LES DEUX CANAUX par lesquels l'état de l'écriture atteint le bandeau.
 *
 * `persist.ts` ne connaît pas le DOM et ne doit pas le connaître ; `main.ts`
 * possède le bandeau. Passer les fonctions ici plutôt que d'importer le DOM dans
 * la persistance garde la couche numérique muette sur l'interface — même partage
 * que `toast` avec la Galerie.
 *
 * ⚠️ C'est `avertirEcritureRefusee` qui est branché ici, PAS
 * `suspendreSauvegarde` : un refus repris n'est pas une panne définitive, et lui
 * prêter la phrase fatale la rendrait fausse à l'instant où elle s'affiche. Le
 * compromis complet est écrit au doc-comment du bandeau, là où on atterrit.
 */
(raison) => avertirEcritureRefusee(raison),
(() => ecritureReprise()))
{
  const param = new URLSearchParams(location.search).get('seed')
  const count = param ? Math.min(1_000_000, Math.max(0, Number(param) || 0)) : 0
  if (count > 0) {
    persist.enabled = false
    const t0 = performance.now()
    const brush: BrushOptions = { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false }
    for (const s of generateSeed(count)) {
      addStroke(s.points, s.originX, s.originY, 1, brush, s.color, false, 1, stack.activeId, 0)
    }
    camera.dirty = true
    console.log(`[encre] semis : ${count} traits en ${Math.round(performance.now() - t0)} ms`)
  } else {
    /**
     * GALERIE (7.4) — l'index de documents s'ouvre AVANT la base : c'est lui
     * qui dit laquelle charger. Il ne peut pas empêcher le chargement : s'il
     * est illisible, il rend `BASE_DEFAUT` et sa raison, et le document
     * s'ouvre comme avant la tranche (le catalogue ne garde pas la porte).
     */
    const ouverture = await ouvrirGalerieAuDemarrage()
    if (ouverture.degrade !== null) {
      console.warn(`[encre] galerie dégradée : ${ouverture.degrade}`)
    }
    try {
      appliquerBase(await persist.init(ouverture.base))
    } catch (err) {
      console.warn('[encre] persistance indisponible', err)
      persist.enabled = false
      suspendreSauvegarde('IndexedDB indisponible au démarrage')
    }
  }
}

/**
 * PRÉCHAUFFAGE DU GRAIN (8.9) — ICI, après le boot, et pas une ligne plus tôt.
 *
 * Le shader de chunk déclare le sampler du grain : sans ce préchauffage, la
 * texture se fabriquerait à la naissance du premier chunk, c'est-à-dire à la
 * FINALISATION DU PREMIER TRAIT — 16,7 ms de bruit + 3,0 ms de mise en RGBA
 * mesurées, dans le pire endroit du projet, et y compris sur un document qui
 * n'aura jamais une once de grain (relevé par la garde).
 *
 * `prechaufferGrain` travaille en tranches de 4 ms rendues au navigateur entre
 * chacune : il ne retarde ni le premier paint, ni le premier trait. Le chemin
 * synchrone reste en repli — un chunk né pendant le préchauffage paie ce qui
 * reste, jamais plus.
 *
 * Le shader du ruban VIF se construit dans la même foulée, et pour la même
 * raison : sans ça, sa toute première instance naîtrait dans le `pointerdown`
 * du premier trait grainé. `??=` reste en repli (une brosse grainée choisie
 * avant la fin du préchauffage), et la garde d'identité de `poserMeshShader`
 * rend l'ordre des deux sans importance.
 */
prechaufferGrain(() => {
  shaderGrainVif ??= grainMeshShader()
})

/**
 * CHARGE dans le moteur ce qu'une base vient de rendre (7.4).
 *
 * Extrait du bloc de démarrage SANS y changer une ligne d'ordre : le boot et la
 * bascule de document doivent emprunter exactement le même chemin, sinon l'un
 * des deux dérivera au premier correctif appliqué à l'autre. Tout ce qui a été
 * AJOUTÉ est derrière `remplaceUnDocument`, qui est faux au démarrage : quatre
 * remises à l'usine (calques, groupes, fond, caméra) pour le cas qui n'existait
 * pas jusqu'ici — une base VIDE qui arrive dans un moteur portant encore le
 * document précédent. Drapeau faux ⇒ le chemin est celui d'avant, à la ligne
 * près.
 *
 * Appelée pendant l'évaluation du module (le boot est en haut du fichier), donc
 * elle ne doit toucher que des liaisons déjà initialisées à ce point : ce sont
 * exactement celles que le bloc de démarrage touchait déjà.
 */
function appliquerBase(
  data: Awaited<ReturnType<Persistence['init']>>,
  remplaceUnDocument = false,
): void {
  const {
    strokes: saved,
    camera: savedCam,
    layers: savedLayers,
    groups: savedGroups,
    background: savedBg,
    bookmarks: savedReperes,
    guides: savedGuides,
    texte: savedTexte,
    grain: savedGrain,
    noeuds: savedNoeuds,
  } = data
  /**
   * LA TABLE DES NŒUDS, AVANT LES TRAITS — sans quoi un trait restauré avec un
   * `nd` ne trouverait pas son nœud et serait rabattu sur la racine à tort.
   *
   * `vider()` d'abord, INCONDITIONNELLEMENT : à la bascule de document, une
   * table survivante rangerait les traits du document neuf dans le repère de
   * l'ancien (même raison que `index.clear`). Un document sans clef `noeuds`
   * repart donc d'une table réduite à sa racine, ce qui est exactement l'état
   * d'avant la phase 2.
   */
  camera.table.vider()
  ndInconnus = 0
  const noeudsRefuses = camera.table.charger(Array.isArray(savedNoeuds) ? savedNoeuds : [])
  if (noeudsRefuses > 0) {
    console.warn(`[encre] nœuds : ${noeudsRefuses} entrée(s) illisible(s) ignorée(s) — leurs traits reviendront à la racine`)
  }
  /**
   * REPÈRES (7.5) — chargés INCONDITIONNELLEMENT, y compris quand la clef est
   * absente : `chargerReperes(null)` vide la liste, et c'est ce qu'il faut à la
   * bascule (un document neuf ne doit pas hériter des repères du précédent).
   * Au démarrage la liste est déjà vide, l'appel n'y change donc rien.
   */
  for (const a of chargerReperes(savedReperes)) console.warn(`[encre] repères : ${a}`)
  /**
   * GUIDES (8.1) — chargés INCONDITIONNELLEMENT, exactement comme les repères et
   * pour la même raison : `chargerGuides(null)` remet l'usine, et c'est ce qu'il
   * faut à la bascule (un document neuf ne doit pas hériter de l'axe du
   * précédent). Au démarrage l'état est déjà l'usine, l'appel n'y change rien.
   */
  for (const a of chargerGuides(savedGuides)) console.warn(`[encre] ${a}`)
  /** RÉGLAGES DE TEXTE (8.7) — même règle, troisième application : chargés
   * inconditionnellement, `chargerTexte(null)` remettant l'usine. Un document
   * neuf ne doit pas hériter de la police ni du corps du précédent. */
  for (const a of chargerTexte(savedTexte)) console.warn(`[encre] ${a}`)
  /** TAILLE DU MOTIF DE GRAIN (8.9) — même règle, quatrième application : chargée
   * inconditionnellement, `chargerGrainTaille(null)` remettant l'usine. Un
   * document neuf ne doit pas hériter du grain du précédent, et le chargeur
   * n'écrit rien (sinon la restauration réécrirait ce qu'elle vient de lire). */
  for (const a of chargerGrainTaille(savedGrain)) console.warn(`[encre] ${a}`)
  /** Un seul avertissement pour tout le chargement : un document dont TOUS
   * les groupes sont invalides ne doit pas produire cent mille lignes. */
  let groupIdSignale = false
  if (savedLayers && savedLayers.length > 0) stack.restoreAll(savedLayers)
  // BASCULE (7.4) : une base VIDE arrive dans un moteur qui porte encore la
  // pile du document PRÉCÉDENT — sans ces trois `else`, un canvas neuf ouvrirait
  // avec les calques, les groupes et le fond de son prédécesseur. Au démarrage
  // le drapeau est faux et le chemin reste celui d'avant la tranche, à la ligne
  // près : le moteur vient d'être construit, il n'y a rien à remettre à l'usine.
  else if (remplaceUnDocument) {
    stack.restoreAll([{ id: 0, name: 'Calque 1', visible: true, opacity: 1, blend: 'normal' }])
  }
  // APRÈS les calques : les recs portent déjà leur groupId, il ne
  // manque que les enregistrements de groupe (nom, œil, replié)
  if (savedGroups && savedGroups.length > 0) stack.loadGroups(savedGroups)
  else if (remplaceUnDocument) stack.loadGroups([])
  if (savedBg) {
    stack.setBackground(savedBg.color)
    stack.setBackgroundVisible(savedBg.visible !== false)
    app.renderer.background.color = stack.background.color
    tiles.setBackground(stack.background.color)
  } else if (remplaceUnDocument) {
    stack.setBackground(FOND_USINE.color)
    stack.setBackgroundVisible(FOND_USINE.visible)
    app.renderer.background.color = stack.background.color
    tiles.setBackground(stack.background.color)
  }
  // (le compte des `nd` inconnus est dit APRÈS la boucle — un avertissement par
  //  trait noierait la console d'un document ancien)
  for (const r of saved) {
    // v:1 (avant les calques) ou calque disparu → calque du bas
    const layerId = r.layerId !== undefined && stack.has(r.layerId) ? r.layerId : stack.bottomId()
    // `order` restitué TEL QUEL ; absent (v:1/v:2) → l'id ENREGISTRÉ, qui
    // portait l'ordre jusqu'ici. Surtout pas le nouvel id : il vient
    // d'être compacté, et un document découpé y perdrait son empilement.
    const rec = addStroke(r.points, r.ox, r.oy, r.drawZoom, r.brush, r.color, r.locked, r.alpha, layerId, ndRestaure(r.nd), r.erase ?? false, r.alock ?? false, r.order ?? r.id)
    // GROUPE DE TRAITS (T14) — relecture DÉFENSIVE, champ par champ : un
    // enregistrement écrit par une version future, tronqué ou trafiqué ne
    // doit pas emporter le trait avec lui (leçon n°80). Un `groupId`
    // invalide est NOMMÉ et le trait revient simplement non groupé — on
    // n'expulse pas le dessin pour une clef douteuse.
    if (r.groupId !== undefined) {
      if (typeof r.groupId === 'number' && Number.isInteger(r.groupId) && r.groupId >= 0) {
        rec.groupId = r.groupId
        if (r.groupId >= nextGroupId) nextGroupId = r.groupId + 1
      } else if (!groupIdSignale) {
        groupIdSignale = true
        console.warn(`[encre] groupe de traits invalide au disque (${String(r.groupId)}) — trait laissé non groupé`)
      }
    }
    // Verrou d'OBJET (T15) : booléen strict, tout le reste est ignoré en
    // silence (une valeur non booléenne ne peut pas vouloir dire « à demi
    // verrouillé »). Absent = pas verrouillé, ce qui est aussi l'usine.
    if (r.objLock === true) rec.locked = true
    if (r.alock) stack.notifyLockedContent()
    if (r.erase) stack.notifyEraseContent()
  }
  // Le compte des `nd` inconnus, DIT une fois. Ces traits sont revenus à la
  // racine : ils sont visibles au mauvais étage, mais aucun n'a été perdu.
  if (ndInconnus > 0) {
    console.warn(`[encre] nœuds : ${ndInconnus} trait(s) portaient un nœud inconnu — rabattus sur la racine, aucun n'a été jeté`)
  }
  /**
   * COMPRESS ZINDEXES (T12) — ICI, et pas ailleurs : les traits sont posés,
   * rien n'est encore monté ni cuit, l'historique est vide. C'est le moment
   * SÛR, celui où changer une profondeur ne coûte pas une reconstruction (le
   * paramètre `reconstruire` est donc faux).
   *
   * AVANT `persist.compact` : celui-ci re-snapshote tout le document sous
   * les nouveaux ids, donc il emporte les nouveaux `order` sans une écriture
   * de plus. Dans l'ordre inverse, le disque aurait gardé les anciens et la
   * compaction serait à refaire au chargement suivant.
   *
   * `?compact=1` force le déclenchement : sans lui, le chemin de CHARGEMENT
   * ne serait exerçable qu'au-delà de 600 000 unités d'ordre, c'est-à-dire
   * jamais au banc — et un chemin non exercé est un bug en attente (leçon
   * n°58). Le forçage n'invente aucun comportement : il ne fait que baisser
   * le seuil de la MÊME décision.
   */
  const force = new URLSearchParams(location.search).has('compact')
  if (force || nextOrder >= ORDER_PLANCHER * ORDER_COMPACT_SEUIL) {
    compresserOrdres(force ? 'chargement, forcé par ?compact=1' : 'chargement', false)
  }
  // Ids renumérotés (trous compactés) → ré-aligner la base TOUT DE
  // SUITE, sinon le prochain trait écrase une ancienne clef (leçon n°36).
  if (saved.some((r, i) => r.id !== i)) {
    persist.compact(
      strokes.length,
      saved.map((r) => r.id),
    )
    console.log('[encre] persistance compactée (ids renumérotés)')
  }
  if (savedCam) {
    camera.x = camera.tx = savedCam.x
    camera.y = camera.ty = savedCam.y
    camera.zoom = camera.tzoom = savedCam.zoom
  } else if (remplaceUnDocument) {
    // Un document neuf s'ouvre à l'ORIGINE, jamais là où on avait laissé le
    // précédent : la caméra fait partie du document (elle est dans son meta),
    // et hériter d'une pose de 10^6 unités plus loin donnerait un canvas vide
    // qui a l'air cassé.
    camera.x = camera.tx = 0
    camera.y = camera.ty = 0
    camera.zoom = camera.tzoom = 1
    camera.setAngle(0)
    camera.stopGlide()
  }
  camera.dirty = true
  stack.touchAll()
  if (saved.length > 0) console.log(`[encre] canvas restauré : ${saved.length} traits`)
  // LA BUTÉE SE RECALCULE SUR LE DOCUMENT QUI ARRIVE. Sans ceci, un document
  // dessiné en profondeur se rouvrirait avec le plafond du PRÉCÉDENT — et
  // l'utilisateur ne pourrait plus zoomer dans sa propre encre.
  recalculerPlafondZoom()
}

// --- panneau calques (DOM, hors chemin chaud) ---
/** Règle d'adoption au DROP (3D, façon Procreate) : une rangée posée
 * STRICTEMENT entre deux membres d'un même groupe le rejoint ; posée au
 * bord ou ailleurs, elle est dehors. Locale et prévisible — c'est elle qui
 * maintient l'invariant « membres consécutifs » sans normalisation cachée. */
function groupAtPosition(id: number): number | undefined {
  const list = stack.layers()
  const idx = stack.orderIndex(id)
  const below = idx > 0 ? list[idx - 1] : undefined
  const above = idx < list.length - 1 ? list[idx + 1] : undefined
  return below?.groupId !== undefined && below.groupId === above?.groupId
    ? below.groupId
    : undefined
}

/**
 * Les opérations de calque, NOMMÉES (tranche 4.10). Elles étaient un littéral
 * anonyme passé au panneau ; le QuickMenu doit appeler EXACTEMENT les mêmes
 * fonctions — un second chemin vers « nouveau calque » aurait sa propre idée de
 * l'historique, des groupes et de la persistance, et divergerait au premier
 * correctif appliqué d'un seul côté. Nommer le littéral coûte deux lignes et
 * ferme la question.
 */
/**
 * VERROU DE CALQUE, côté OPÉRATIONS DE CALQUE (T15). Le refus du `pointerdown`
 * couvre les gestes de CANVAS ; celui-ci couvre les commandes du panneau qui
 * réécrivent le contenu d'un calque sans passer par la pointe — vider, remplir,
 * fusionner, supprimer. Il NOMME le calque et la sortie, comme l'autre : un
 * bouton de menu qui ne fait rien est le même défaut qu'un canvas qui ne
 * répond pas (leçon n°64).
 *
 * Ce qui n'est PAS refusé, et c'est voulu : renommer, réordonner, changer
 * l'opacité, le blend ou l'œil. Verrouiller protège le CONTENU, pas la place du
 * calque dans la pile ni la façon dont il se compose — c'est la ligne que
 * Procreate trace, et la seule qui laisse le verrou utilisable.
 */
function refuseCalqueVerrouille(id: number, quoi: string): boolean {
  if (!stack.isLocked(id)) return false
  const rec = stack.layers().find((l) => l.id === id)
  toast(`« ${rec?.name ?? 'Calque'} » est verrouillé — ${quoi} demande de le déverrouiller`)
  return true
}

const layerOps: LayerPanelHooks = {
  onAdd: () => {
    const rec = stack.addLayer()
    if (!rec) return
    // né au milieu d'un groupe = il y entre (le rec de l'op porte le lien :
    // l'undo/redo restaure l'appartenance avec le calque)
    const g = groupAtPosition(rec.id)
    if (g !== undefined) stack.setLayerGroup(rec.id, g)
    history.push({ type: 'layer-add', rec: { ...rec }, index: stack.orderIndex(rec.id) })
    persist.markLayers(stack.layers())
  },
  onDelete: (id) => {
    if (refuseCalqueVerrouille(id, 'le supprimer')) return
    if (stack.count() <= 1) return
    clearSelection()
    const strokeIds: number[] = []
    for (const s of strokes) if (s.layerId === id && !s.deleted) strokeIds.push(s.id)
    for (const sid of strokeIds) removeStroke(sid)
    const res = stack.deleteLayer(id)
    if (res) {
      history.push({ type: 'layer-delete', rec: { ...res.rec }, index: res.index, strokeIds })
      persist.markLayers(stack.layers())
    }
  },
  onMoveTo: (id, toIndex) => {
    const from = stack.orderIndex(id)
    const fromGroup = stack.layers().find((l) => l.id === id)?.groupId
    if (stack.moveLayerIndex(from, toIndex)) {
      const ops: HistoryOp[] = [{ type: 'layer-move', from, to: toIndex }]
      // adoption au drop : dans un bloc = il entre ; dehors = il sort
      const toGroup = groupAtPosition(id)
      if (toGroup !== fromGroup) {
        stack.setLayerGroup(id, toGroup)
        ops.push({ type: 'layer-group', layerId: id, from: fromGroup, to: toGroup })
        persist.markGroups(stack.groupsList())
      }
      history.push(ops.length === 1 ? ops[0]! : { type: 'batch', ops })
      tiles.clear()
      camera.dirty = true
      persist.markLayers(stack.layers())
    }
  },
  onOpacityLive: (id, v) => stack.setOpacity(id, v),
  onOpacityCommit: (id, from, to) => {
    stack.setOpacity(id, to)
    history.push({ type: 'layer-opacity', layerId: id, from, to })
    tiles.clear()
    persist.markLayers(stack.layers())
  },
  onBlend: (id, from, to) => {
    stack.setBlend(id, to)
    history.push({ type: 'layer-blend', layerId: id, from, to })
    persist.markLayers(stack.layers())
  },
  /**
   * RETRAIT de l'effet raster depuis sa pastille (T5) — annulable comme le
   * geste qui l'a posé, et refusé sur un calque verrouillé comme tout ce qui
   * touche à un calque verrouillé (`refuseCalqueVerrouille` NOMME le calque :
   * un refus muet est indiscernable d'un bug, leçon n°69).
   */
  onFxClear: (id) => {
    if (refuseCalqueVerrouille(id, 'retirer ses effets')) return
    const actifs = stack.fxActifs(id)
    if (actifs.length === 0) return
    // TOUTES les passes du calque, en UN pas d'annulation : la pastille dit
    // « les effets de ce calque », pas « le premier de la liste ». Un retrait
    // partiel laisserait un effet derrière une pastille qu'on vient d'éteindre.
    const quoi = stack.fxDescription(id)
    const ops: HistoryOp[] = actifs.map((a) => ({
      type: 'layer-fx' as const,
      layerId: id,
      passe: a.passe,
      from: stack.fxEngage(id, a.passe),
      to: null,
    }))
    for (const a of actifs) stack.setFx(id, a.passe, null)
    history.push(ops.length === 1 ? ops[0]! : { type: 'batch', ops })
    persist.markLayers(stack.layers())
    camera.dirty = true
    toast(`Effets retirés (${quoi}) — ⌘Z les remet`)
  },
  onToggleVisible: (id) => {
    const rec = stack.layers().find((l) => l.id === id)
    if (!rec) return
    stack.setVisible(id, !rec.visible)
    tiles.clear()
    camera.dirty = true
    persist.markLayers(stack.layers())
  },
  onRename: (id, name) => {
    stack.rename(id, name)
    persist.markLayers(stack.layers())
  },
  onActivate: (id) => {
    if (id === stack.activeId) return
    clearSelection()
    stack.setActive(id)
  },
  onDuplicate: (id) => {
    const srcRec = stack.layers().find((l) => l.id === id)
    if (!srcRec) return
    const src = strokes.filter((s) => s.layerId === id && !s.deleted).sort((a, b) => a.order - b.order)
    const idx = stack.orderIndex(id) + 1
    const rec = stack.addLayer(undefined, idx)
    if (!rec) return
    stack.rename(rec.id, srcRec.name)
    // dupliquer un membre : la copie naît dans le même groupe (elle est
    // posée juste au-dessus de l'original, donc dans le bloc)
    if (srcRec.groupId !== undefined) stack.setLayerGroup(rec.id, srcRec.groupId)
    const newIds: number[] = []
    for (const s of src) {
      // les points (Float32Array) sont immuables : partagés, pas copiés
      const c = addStroke(s.points, s.originX, s.originY, s.drawZoom, s.brush, s.color, s.thicknessLocked, s.alpha, rec.id, s.nd ?? 0, s.erase, s.alphaLocked)
      newIds.push(c.id)
      persist.markDirty(c.id)
    }
    tiles.clear()
    camera.dirty = true
    stack.touch(rec.id)
    history.push({ type: 'layer-duplicate', rec: { ...rec }, index: idx, strokeIds: newIds })
    persist.markLayers(stack.layers())
  },
  onMergeDown: (id) => {
    // Les DEUX calques sont réécrits par une fusion : la source disparaît, la
    // destination reçoit. Il faut donc interroger les deux, pas seulement celui
    // qu'on a désigné.
    if (refuseCalqueVerrouille(id, 'la fusion')) return
    {
      const dessous = stack.layers()[stack.orderIndex(id) - 1]
      if (dessous && refuseCalqueVerrouille(dessous.id, 'la fusion')) return
    }
    const idx = stack.orderIndex(id)
    if (idx <= 0) return
    const below = stack.layers()[idx - 1]!
    clearSelection()
    // ÉCRÊTAGE CUIT DANS LES TRAITS. Le drapeau `clip` vit sur le CALQUE :
    // fusionner le faisait disparaître avec lui et les traits débordaient
    // de leur base — la fusion altérait le dessin en silence, alors que son
    // contrat est « visuel préservé » (bug trouvé par Reda). On le rabat
    // donc au niveau du TRAIT via le verrou alpha, qui a exactement la même
    // sémantique un cran plus bas : ne déposer d'encre que là où le calque
    // en a déjà. Les traits migrés étant dessinés APRÈS ceux de la base
    // (ids en tête), l'alpha de destination au moment du tracé EST celui de
    // la base. Rien n'est cuit en raster : ça reste vectoriel et valable à
    // tout zoom.
    // Exception : si la destination est elle-même écrêtée, les deux calques
    // appartiennent à la MÊME chaîne et partagent la même base — la fusion
    // est alors ordinaire, le calque fusionné gardant son propre `clip`.
    const bakeClip = stack.isClipped(id) && !stack.isClipped(below.id)
    if (bakeClip) {
      // La cuisson n'est EXACTE que sur une base OPAQUE. Le blend du verrou
      // cloue l'alpha de destination (outA = dstA) : sur une base
      // translucide, la couleur de la base disparaît sous les traits migrés
      // — mesuré, 53/53 pixels changés, le vert d'un surligneur remplacé
      // par du papier. Or ne PAS cuire redonne le débord. Aucune des deux
      // options ne préserve le visuel : on refuse plutôt que d'abîmer le
      // dessin en silence (trouvé par la garde).
      const baseTranslucide = strokes.some(
        (s) => s.layerId === below.id && !s.deleted && !s.erase && s.alpha < 1,
      )
      if (baseTranslucide) {
        toast('Fusion impossible : la base contient de l’encre translucide — l’écrêtage ne peut pas être conservé sans altérer les couleurs')
        return
      }
    } else if (stack.isClipped(below.id)) {
      // Cas miroir : une source NON écrêtée hériterait de l'écrêtage de la
      // destination — son contenu serait masqué alors qu'il ne l'était pas.
      // Rien ne permet de l'en exempter (il n'existe pas de dé-verrou
      // alpha), donc on refuse au lieu d'altérer.
      toast('Fusion impossible : le calque du dessous est écrêté — le contenu fusionné serait masqué par sa base alors qu’il ne l’est pas')
      return
    }
    /**
     * FLOU (vague 9, T5) — TROISIÈME refus de la même famille, et le même bug
     * exactement : un attribut porté par le CALQUE que la fusion ferait
     * disparaître ou apparaître en silence, alors que son contrat est « visuel
     * préservé » (le commentaire dix lignes plus bas).
     *
     * Les deux sens cassent :
     *  - source floutée, destination nette → les traits renaissent sur la
     *    destination, qui n'a pas de flou : **le flou disparaît** ;
     *  - source nette, destination floutée → les traits migrés héritent du flou
     *    de la destination : **du net devient flou**.
     *
     * Rien ne permet de le rabattre au niveau du trait, contrairement à
     * l'écrêtage : un flou n'a AUCUNE expression dans « une couleur par trait »
     * — c'est la raison d'être de la voie R. Donc on refuse plutôt que d'altérer
     * le dessin sans le dire.
     *
     * DEUX flous IDENTIQUES fusionnent SANS mensonge : le calque résultant porte
     * le même rayon, tout son contenu est flouté comme il l'était. C'est le seul
     * cas autorisé, et il n'est pas théorique — c'est celui d'un dessin qu'on a
     * flouté par morceaux puis qu'on range.
     *
     * `flouEngage` et non `flouOf` : ce qui compte est ce que le DOCUMENT porte
     * (leçon n°48), pas ce qu'un aperçu en cours montre à l'écran.
     */
    /**
     * LE MASQUE ENTRE DANS LA COMPARAISON (T9) : deux calques aux MÊMES effets
     * mais aux masques DIFFÉRENTS ne fusionnent pas sans mentir — le visuel
     * n'est pas préservable, puisque les effets ne portent pas aux mêmes
     * endroits. Comparé à part de `fxSignature` parce que le masque n'est pas
     * un réglage : c'est de la géométrie.
     */
    if (
      stack.fxSignature(id) !== stack.fxSignature(below.id) ||
      stack.masqueSignature(id) !== stack.masqueSignature(below.id)
    ) {
      const dessus = stack.layers()[idx]!
      toast(
        `Fusion impossible : « ${dessus.name} » porte ${stack.fxDescription(id)}${stack.masqueDe(id).length > 0 ? ' (masqué)' : ''} et ` +
          `« ${below.name} » ${stack.fxDescription(below.id)}${stack.masqueDe(below.id).length > 0 ? ' (masqué)' : ''} — fusionner changerait le dessin. Donne-leur les mêmes effets et le même masque, ou retire-les.`,
      )
      return
    }
    // (La gomme survit désormais à la fusion : sa disparition venait du
    // retour au chemin DIRECT quand il ne restait qu'un calque, où le
    // backbuffer n'offre pas de depth buffer. `notifyEraseContent` force le
    // composite dès qu'il existe un coup de gomme — voir layers.ts.)
    // visuel préservé : les traits du dessus renaissent EN TÊTE d'ids sur
    // le calque du dessous (l'ordre id = l'empilement), puis l'original part
    const src = strokes.filter((s) => s.layerId === id && !s.deleted).sort((a, b) => a.order - b.order)
    const newIds: number[] = []
    let encreVerrouillee = false
    for (const s of src) {
      const lock = s.alphaLocked || bakeClip
      if (lock && !s.erase) encreVerrouillee = true
      const c = addStroke(s.points, s.originX, s.originY, s.drawZoom, s.brush, s.color, s.thicknessLocked, s.alpha, below.id, s.nd ?? 0, s.erase, lock)
      newIds.push(c.id)
      persist.markDirty(c.id)
    }
    // le blend DST_ALPHA du verrou exige un render target par calque — mais
    // le verrou est INERTE sur une gomme : un calque écrêté qui ne contient
    // que des gommes ne doit pas forcer le composite pour rien
    if (encreVerrouillee) stack.notifyLockedContent()
    const srcIds = src.map((s) => s.id)
    for (const sid of srcIds) removeStroke(sid)
    const res = stack.deleteLayer(id)
    if (res) {
      history.push({ type: 'layer-merge', rec: { ...res.rec }, index: res.index, srcIds, newIds })
    }
    tiles.clear()
    camera.dirty = true
    stack.touch(below.id)
    persist.markLayers(stack.layers())
  },
  onClear: (id) => {
    if (refuseCalqueVerrouille(id, 'le vider')) return
    const ids = strokes.filter((s) => s.layerId === id && !s.deleted).map((s) => s.id)
    if (ids.length === 0) return
    clearSelection()
    for (const sid of ids) removeStroke(sid)
    history.push({ type: 'erase', ids })
  },
  onSolo: (id) => {
    stack.toggleSolo(id)
    tiles.clear()
    camera.dirty = true
  },
  onAlphaLock: (id) => {
    const rec = stack.layers().find((l) => l.id === id)
    if (!rec) return
    stack.setAlphaLock(id, !rec.alphaLock)
    persist.markLayers(stack.layers())
  },
  /**
   * DRAWING ASSIST par calque (8.5). Aucun pas d'undo, comme l'Alpha Lock, l'œil
   * et le Solo : c'est un état d'ÉDITION, pas de document.
   *
   * ALLUMER réactive le dernier guide utilisé s'il n'y en a plus (le raccourci du
   * handbook) — et si le document n'en a jamais eu, l'assistance REFUSE en le
   * disant : un drapeau qui s'allume sans rien changer serait indiscernable d'un
   * bug (leçon n°64).
   */
  onAssist: (id) => {
    const rec = stack.layers().find((l) => l.id === id)
    if (!rec) return
    if (rec.assisted !== true) {
      const [wx, wy] = camera.screenToWorld(camera.viewW / 2, camera.viewH / 2)
      if (!reactiverDernierGuide({ x: wx, y: wy })) {
        toast('Aucun guide à suivre — allume une grille, une isométrie ou une perspective')
        return
      }
    }
    stack.setAssisted(id, rec.assisted !== true)
    persist.markLayers(stack.layers())
  },
  /**
   * VERROU DE CALQUE (T15). Verrouiller VIDE la sélection : elle a pu être
   * prise sur ce calque, et un geste appliqué à une sélection dont le calque
   * refuse désormais tout serait un geste qui ne fait rien — sans un mot.
   *
   * Aucun pas d'undo, comme l'Alpha Lock, l'œil et le Solo : ce sont des états
   * d'ÉDITION, pas de document. ⌘Z ne doit pas rendre un calque modifiable
   * qu'on venait de protéger.
   */
  onLayerLock: (id) => {
    const rec = stack.layers().find((l) => l.id === id)
    if (!rec) return
    const to = rec.locked !== true
    if (to) clearSelection()
    stack.setLocked(id, to)
    persist.markLayers(stack.layers())
    toast(to ? `« ${rec.name} » verrouillé` : `« ${rec.name} » déverrouillé`)
  },
  onClip: (id) => {
    const rec = stack.layers().find((l) => l.id === id)
    if (!rec) return
    const to = rec.clip !== true
    if (to && stack.orderIndex(id) === 0) return // rangée du bas : pas de base
    stack.setClip(id, to)
    history.push({ type: 'layer-clip', layerId: id, to })
    tiles.clear()
    camera.dirty = true
    persist.markLayers(stack.layers())
  },
  onFill: (id) => {
    if (refuseCalqueVerrouille(id, 'le remplir')) return
    fillLayer(id)
  },
  onDeleteMany: (ids) => {
    if (ids.length === 0) return
    clearSelection()
    // suppression du HAUT vers le BAS : les index consignés restent
    // cohérents pour la restauration LIFO du batch (le bas d'abord)
    const ordered = [...ids].sort((a, b) => stack.orderIndex(b) - stack.orderIndex(a))
    const ops: HistoryOp[] = []
    for (const id of ordered) {
      if (stack.count() <= 1) {
        toast('Il doit rester au moins un calque — le dernier n’a pas été supprimé')
        break
      }
      const strokeIds: number[] = []
      for (const s of strokes) if (s.layerId === id && !s.deleted) strokeIds.push(s.id)
      for (const sid of strokeIds) removeStroke(sid)
      const res = stack.deleteLayer(id)
      if (res) ops.push({ type: 'layer-delete', rec: { ...res.rec }, index: res.index, strokeIds })
    }
    if (ops.length === 0) return
    history.push(ops.length === 1 ? ops[0]! : { type: 'batch', ops })
    persist.markLayers(stack.layers())
    persist.markGroups(stack.groupsList()) // un groupe vidé sort du meta
  },
  onMoveGroup: (ids, toIndex) => {
    // le lot (Primary + Secondary, ou un GROUPE entier par son entête) est
    // extrait puis réinséré d'un bloc, ordre relatif préservé — un pas d'undo
    const before = stack.layers().map((l) => l.id)
    const moving = before.filter((id) => ids.includes(id))
    if (moving.length === 0) return
    const rest = before.filter((id) => !ids.includes(id))
    let at = Math.max(0, Math.min(toIndex, rest.length))
    // JAMAIS déposé au MILIEU d'un groupe étranger (pas d'imbrication en
    // V1, et ça éclaterait son bloc) : accroché au bord le plus proche
    const gidOf = (id: number | undefined): number | undefined =>
      id === undefined ? undefined : stack.layers().find((l) => l.id === id)?.groupId
    const gBelow = gidOf(rest[at - 1])
    const gAbove = gidOf(rest[at])
    // dépôt INTÉRIEUR toléré seulement si TOUT le lot appartient au groupe
    // (réordonner dedans) — un lot mixte déposé dans le bloc l'éclaterait :
    // ses membres stationnaires resteraient séparés, hors de portée de la
    // réparation qui ne regarde que les calques déplacés (revue de garde)
    if (gBelow !== undefined && gBelow === gAbove && !moving.every((m) => gidOf(m) === gBelow)) {
      let lo = at
      while (lo > 0 && gidOf(rest[lo - 1]) === gBelow) lo--
      let hi = at
      while (hi < rest.length && gidOf(rest[hi]) === gBelow) hi++
      at = at - lo <= hi - at ? lo : hi
    }
    const after = [...rest.slice(0, at), ...moving, ...rest.slice(at)]
    if (after.every((id, i) => id === before[i])) return
    if (!stack.reorder(after)) return
    const ops: HistoryOp[] = [{ type: 'layer-reorder', before, after }]
    // réparation d'appartenance : un membre emporté LOIN de son bloc en
    // sort (l'invariant « membres consécutifs » ne se répare jamais en
    // silence, il se paie par une op d'historique visible)
    for (const id of moving) {
      const fromG = gidOf(id)
      if (fromG === undefined) continue
      const members = stack.membersOf(fromG)
      const idxs = members.map((m) => stack.orderIndex(m)).sort((a, b) => a - b)
      const contiguous = idxs.every((v, i) => i === 0 || v === idxs[i - 1]! + 1)
      if (!contiguous) {
        stack.setLayerGroup(id, undefined)
        ops.push({ type: 'layer-group', layerId: id, from: fromG, to: undefined })
      }
    }
    history.push(ops.length === 1 ? ops[0]! : { type: 'batch', ops })
    tiles.clear()
    camera.dirty = true
    persist.markLayers(stack.layers())
    persist.markGroups(stack.groupsList())
  },
  // ——— tranche 3D : groupes ———
  onGroupCreate: (ids) => {
    if (ids.length < 2) return
    if (ids.some((id) => stack.groupOf(id) !== null)) {
      toast('Un des calques appartient déjà à un groupe — dissoudre d’abord (pas de groupes imbriqués)')
      return
    }
    const before = stack.layers().map((l) => l.id)
    const inOrder = before.filter((id) => ids.includes(id))
    // le bloc se forme À LA PLACE du membre le plus haut, les autres
    // remontent se coller dessous (comportement Procreate)
    const topIdx = stack.orderIndex(inOrder[inOrder.length - 1]!)
    const rest = before.filter((id) => !ids.includes(id))
    const at = before.slice(0, topIdx).filter((id) => !ids.includes(id)).length
    const after = [...rest.slice(0, at), ...inOrder, ...rest.slice(at)]
    const ops: HistoryOp[] = []
    if (!after.every((id, i) => id === before[i])) {
      if (!stack.reorder(after)) return
      ops.push({ type: 'layer-reorder', before, after })
      tiles.clear()
      camera.dirty = true
    }
    const g = stack.assignGroup(inOrder, 'Groupe')
    ops.push({ type: 'group-create', gid: g.id, name: g.name, memberIds: inOrder })
    history.push(ops.length === 1 ? ops[0]! : { type: 'batch', ops })
    persist.markLayers(stack.layers())
    persist.markGroups(stack.groupsList())
  },
  onGroupDissolve: (gid) => {
    const g = stack.groups.get(gid)
    if (!g) return
    const memberIds = stack.membersOf(gid)
    stack.dissolveGroup(gid)
    history.push({ type: 'group-dissolve', gid, name: g.name, memberIds })
    persist.markLayers(stack.layers())
    persist.markGroups(stack.groupsList())
  },
  // visibilité : même décision Reda que l'œil des calques — PAS d'undo
  onGroupToggleVisible: (gid) => {
    const g = stack.groups.get(gid)
    if (!g) return
    stack.setGroupVisible(gid, !g.visible)
    tiles.clear()
    camera.dirty = true
    persist.markGroups(stack.groupsList())
  },
  onGroupRename: (gid, name) => {
    stack.renameGroup(gid, name)
    persist.markGroups(stack.groupsList())
  },
  onGroupCollapse: (gid, v) => {
    stack.setGroupCollapsed(gid, v)
    persist.markGroups(stack.groupsList())
  },
  onBackgroundPick: () => {
    // sélecteur ciblé sur le fond (bandeau visible tant que le popover est
    // ouvert) : APERÇU gratuit pendant les drags, COMMIT au relâcher
    // (recuisson des tuiles + panneau + persistance — revue hot-path :
    // jamais de tiles.clear() par pointermove)
    paletteApi.pickFor(
      'Couleur du fond de canvas',
      (c, final) => (final ? commitBackgroundColor(c) : previewBackgroundColor(c)),
      stack.background.color,
    )
    if (!document.getElementById('palette')!.classList.contains('ouvert')) togglePopover('palette')
  },
  onBackgroundToggle: () => {
    stack.setBackgroundVisible(!stack.background.visible)
    persist.markBackground({ ...stack.background })
    camera.dirty = true
  },
}
const panel = installLayerPanel(stack, layerOps)

/** Aperçu pendant le drag du sélecteur : compose() lit la base par frame
 * et le fond du renderer est un simple état — coût nul, rien d'invalidé. */
function previewBackgroundColor(hex: string): void {
  stack.setBackgroundPreview(hex)
  app.renderer.background.color = stack.background.color
}

/** Engagement (relâcher/choix direct) : composition, mode direct et champ
 * lointain restent d'accord. Événement DISCRET — hors chemin chaud. */
function commitBackgroundColor(hex: string): void {
  stack.setBackground(hex)
  app.renderer.background.color = stack.background.color
  tiles.setBackground(stack.background.color)
  tiles.clear() // les tuiles cuites au vieil arrière-plan mentent → recuisson
  persist.markBackground({ ...stack.background })
  camera.dirty = true
  // Second USAGE ENGAGÉ (vague 5 T5) : le fond POSÉ, pas l'aperçu — c'est
  // `previewBackgroundColor` qui court pendant le glissement, et lui n'entre
  // rien dans l'History.
  paletteApi.noterUsage(hex)
}
panelRef = panel
stack.onChange = () => panel.refresh()
panel.refresh()

// ——— barre de sélection (3C) : copier/couper vers un calque, supprimer ———
for (const [bid, fn] of [
  ['btn-sel-copier', () => copySelectionToNewLayer(false)],
  ['btn-sel-couper', () => copySelectionToNewLayer(true)],
  ['btn-sel-fliph', () => flipSelection(true)],
  ['btn-sel-flipv', () => flipSelection(false)],
  // Modes de transformation (T17), dérivés de `XFORM_MODES` — jamais réénumérés
  // (leçon n°79) : Distort n'ajoutera qu'une ligne à la donnée et son onglet.
  ...XFORM_MODES.map((m) => [`btn-xform-${m.id}`, () => setXformMode(m.id)] as [string, () => void]),
  // Rotate 45° (T17) : le même chemin que la saisie numérique, pas un second.
  ['btn-sel-rot45', () => rotationExacte(45)],
  ['btn-sel-reset', () => resetSelection()],
  ['btn-sel-suppr', () => deleteSelection()],
  // Recoller (T11) : même câblage et mêmes gardes que les six précédents.
  ['btn-sel-join', () => joindreSelection()],
  // Arrange (T13) : dérivé de la table `ARRANGE`, jamais réénuméré ici — un
  // cinquième cran (« au-dessus du trait visé », que Procreate n'a pas) ne doit
  // pas obliger à retrouver deux endroits (leçon n°79).
  ...(Object.keys(ARRANGE) as ArrangeOp[]).map(
    (op) => [`btn-sel-arr-${op}`, () => arrangerSelection(op)] as [string, () => void],
  ),
  // Groupes de TRAITS (T14) : mêmes gardes que les autres actions.
  ['btn-sel-grouper', () => grouperSelection()],
  ['btn-sel-degrouper', () => degrouperSelection()],
  // Verrous d'objet et recentrage (T15) — les deux boutons de la rangée EP.
  ['btn-sel-verrouiller', () => verrouillerSelection()],
  ['btn-sel-recentrer', () => recentrerSelection()],
  // Simplifier (T16b) : le bouton n'applique RIEN, il ouvre le réglage. La
  // lecture est resynchronisée à l'ouverture — sans quoi elle afficherait le
  // bilan de la sélection PRÉCÉDENTE, exactement le mémo qui affirme un état.
  [
    'btn-sel-simplifier',
    () => {
      togglePopover('sel-simplify')
      syncSimplify()
    },
  ],
  // Sélection par ATTRIBUT (T6) : mêmes gardes que les six précédents — verrou
  // de geste, `stopPropagation`, salve de flèches déjà refermée par l'écouteur
  // de capture. Elles ne mutent pas le document (aucun pas d'undo), mais elles
  // REMPLACENT la sélection, et une sélection remplacée sous un glissement en
  // cours laisserait le geste sur des traits qu'il ne tient plus.
  ['btn-sel-meme-couleur', () => selectionnerMeme('couleur')],
  ['btn-sel-meme-brosse', () => selectionnerMeme('brosse')],
  ['btn-sel-meme-calque', () => selectionnerMeme('calque')],
  // BOOLÉENS (T7) : les trois toggles s'arment SANS sélection (on arme, puis on
  // trace), donc ils vivent dans le groupe des MODES — mais ils passent par ce
  // câblage-ci, parce que l'état qu'ils touchent est celui de la sélection et
  // non celui de l'outil. `Inverser`, lui, est une action immédiate.
  ['btn-sel-bool-add', () => armerBooleen('add')],
  ['btn-sel-bool-remove', () => armerBooleen('remove')],
  ['btn-sel-bool-inter', () => armerBooleen('inter')],
  ['btn-sel-inverser', () => inverserSelection()],
  // Réglages de signalétique (T8) : un popover de plus dans la liste de
  // `togglePopover`, donc l'exclusion mutuelle et la fermeture par Échap sont
  // héritées sans une ligne.
  ['btn-sel-reglages', () => togglePopover('sel-reglages')],
  // MAGNÉTISME (T19) : il vit avec les modes de transformation parce qu'il
  // gouverne les gestes de la BOÎTE. Le verrou de geste du bas s'applique — on
  // ne change pas les règles d'un glissement en cours ; ⌥ est là pour ça.
  ['btn-sel-magnet', () => setMagnetisme(!magnetisme)],
] as Array<[string, () => void]>) {
  document.getElementById(bid)!.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    // MÊME verrou de geste que ⌘C/⌘X, que le clavier et que les boutons
    // Annuler/Rétablir : ces six-là étaient les derniers points d'entrée à
    // muter la sélection sans le porter. Scénario réel : un doigt glisse la
    // sélection (découpe déjà matérialisée, traits sortis du champ), un second
    // tape « Retourner H » → les traits rentraient au champ SOUS le geste, qui
    // continuait de les déplacer et poussait son propre pas par-dessus.
    // Un invariant invoqué comme preuve doit être tenu sur TOUS ses points
    // d'entrée : c'est écrit plus haut, ça vaut aussi ici.
    if (gestureActive()) return
    // (Une salve de flèches, elle, ne se REFUSE pas — elle ne tient pas le
    // pointeur : elle a déjà été refermée par l'écouteur de CAPTURE sur
    // `window`, qui précède celui-ci. Le bouton agit donc sur une sélection
    // rentrée au champ, jamais sur des traits encore posés sur leur mesh.)
    fn()
  })
}
// Les trois toggles de composition (T7) se recensent ici, et un bouton MANQUANT
// est SIGNALÉ : silencieux, il donnerait une opération sans indicateur — donc
// un état armé qu'on ne peut ni voir ni quitter (règle UX de Reda, leçon n°83).
{
  const b = document.getElementById('btn-sel-deverrouiller')!
  b.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (gestureActive()) return
    toutDeverrouiller()
  })
}
for (const op of ['add', 'remove', 'inter'] as const) {
  const b = document.getElementById(`btn-sel-bool-${op}`) as HTMLButtonElement | null
  if (b === null) console.warn(`[encre] booléen de sélection « ${op} » sans bouton dans le DOM`)
  else boolButtons.set(op, b)
}
syncBoolButtons()

// ——— réglages de signalétique de sélection (T8) ———
// Le disque d'abord, les contrôles ensuite : `chargerReglagesSel` écrit le
// MODÈLE, `syncReglagesSel` le reflète. L'inverse (lire les contrôles au boot)
// aurait fait du DOM la source de vérité, et le `value` écrit en dur dans
// `index.html` aurait silencieusement gagné sur l'enregistrement relu.
chargerReglagesSel()
syncReglagesSel()
{
  const fill = document.getElementById('sel-rgl-fill') as HTMLInputElement | null
  const mix = document.getElementById('sel-rgl-mix') as HTMLInputElement | null
  const fea = document.getElementById('sel-rgl-feather') as HTMLInputElement | null
  const ants = document.getElementById('sel-rgl-ants') as HTMLInputElement | null
  if (fill === null || mix === null || fea === null || ants === null) {
    console.warn('[encre] réglages de signalétique : contrôle absent du DOM')
  }
  ants?.addEventListener('input', () => setSelAnts(ants.checked))
  // `input` et non `change` : le réglage suit le pouce. Chaque setter sort tout
  // seul si la valeur QUANTIFIÉE n'a pas bougé, donc un glissement continu ne
  // repeint la sélection qu'aux crans réels — jamais à chaque pixel du pouce.
  fill?.addEventListener('input', () => setSelFill(fill.checked))
  mix?.addEventListener('input', () => setSelTintMix(Number(mix.value) / 100))
  fea?.addEventListener('input', () => setSelFeather(Number(fea.value)))
}

// ——— Simplifier (T16b) ———
// Même ordre qu'au-dessus, et pour la même raison : le disque écrit le MODÈLE,
// puis le modèle se reflète dans les contrôles.
chargerSimplifyTol()
syncSimplify()
{
  const tol = document.getElementById('sel-simp-tol') as HTMLInputElement | null
  const appliquer = document.getElementById('sel-simp-appliquer') as HTMLButtonElement | null
  if (tol === null || appliquer === null) {
    console.warn('[encre] Simplifier : contrôle absent du DOM')
  }
  tol?.addEventListener('input', () => setSimplifyTol(Number(tol.value)))
  appliquer?.addEventListener('click', () => simplifierSelection())
}

// ——— accrochage : les deux interrupteurs (T19) ———
// Même ordre que partout ailleurs : le disque écrit le MODÈLE, le modèle se
// reflète ensuite dans les boutons. Le bouton de la sidebar est câblé ici et
// non par `tools.ts` : son état vit dans ce module, comme celui des onglets de
// transformation, et une seconde copie serait une seconde vérité.
chargerAccrochage()
syncAccrochage()
{
  const b = document.getElementById('btn-accroche')
  b?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    // Pas de bascule EN PLEIN TRACÉ : le Ruler Snap est latché par le geste (il
    // s'applique au posé), le changer à mi-course donnerait un trait accroché
    // d'un bout et pas de l'autre.
    if (gestureActive()) return
    setAccrocheTraits(!accrocheTraits)
    toast(accrocheTraits ? 'Accroche des traits activée' : 'Accroche des traits désactivée')
  })
}

// ——— transform : modes explicites et angle numérique (T17) ———
chargerXformMode()
syncXformMode()
syncAngleBox()
{
  // ⏎ VALIDE, Échap RENONCE — les deux sorties d'un champ de saisie (règle UX
  // de Reda). Sans la seconde, une valeur à moitié tapée resterait affichée sur
  // un angle qui n'a jamais été appliqué : un chiffre qui ment.
  selAngleInput.addEventListener('keydown', (ev) => {
    // Le champ vit DANS la page, pas sur le canvas : sans cette barrière, taper
    // « 45 » déclencherait les raccourcis d'outil (`4`, `5`) et ⏎ fermerait le
    // chemin polygonal de la T5.
    ev.stopPropagation()
    if (ev.key === 'Enter') {
      ev.preventDefault()
      const brut = selAngleInput.value.trim().replace(',', '.')
      // Refus ANNONCÉ (doctrine T4) et champ REMIS À LA VÉRITÉ : un champ qui
      // garde une saisie refusée laisse croire qu'elle a pris.
      if (brut === '' || !Number.isFinite(Number(brut))) {
        toast(`« ${selAngleInput.value} » n'est pas un angle — attendu un nombre de degrés (ex. 45)`)
        selAngleInput.blur()
        syncAngleBox()
        return
      }
      rotationExacte(Number(brut))
      selAngleInput.blur()
      syncAngleBox()
    } else if (ev.key === 'Escape') {
      ev.preventDefault()
      selAngleInput.blur()
      syncAngleBox()
    }
  })
  // Quitter le champ sans valider ne change RIEN : il redit l'angle de boîte.
  selAngleInput.addEventListener('blur', () => syncAngleBox())
}

// Boucle : caméra lissée (gelée pendant un geste), origine flottante,
// visibilité quadtree, montages budgétés, trait en cours depuis le buffer brut.
let tickMsEma = 0
/** Instrumentation par phase (max glissant, remis à zéro à la lecture) —
 * hors chemin chaud : quelques performance.now() par frame. */
const perf = { refresh: 0, chunks: 0, mount: 0, tiles: 0, compose: 0, autres: 0 }
/** Continuum (tranche D) : les tuiles restent actives 400 ms après le
 * dernier besoin — l'oscillation de la file de montage autour de zéro ne
 * fait plus pomper la base raster pendant un remplissage de zone froide. */
let tilesNeededUntil = 0
/** Détection du repos caméra (rafraîchissement des vignettes). */
let lastCamX = NaN
let lastCamY = NaN
let lastCamZoom = NaN
/** L'angle du canevas (T22) fait partie de la pose : tourner déplace les pixels
 * comme un pan, donc le repos qui rafraîchit les vignettes doit l'attendre. */
let lastCamAngle = NaN
let camMoved = false
app.ticker.add(() => {
  const tickStart = performance.now()
  setChunkClock(tickStart / 1000) // horloge du fondu d'apparition des chunks
  /**
   * RÉGLAGES DU GRAIN (8.9) — une écriture par frame, comme l'horloge juste
   * au-dessus, et pour la même raison : ces deux grandeurs sont celles du
   * DOCUMENT (taille du motif, couleur du papier), pas celles d'un chunk. Le
   * repère, lui, n'est plus ici : il est porté par chaque chunk, ce qui rend
   * cette ligne indépendante de la caméra — donc juste même quand une passe
   * est rendue hors de ce ticker (export PNG, extraction de vignette).
   *
   * Les deux shaders de grain (chunks et meshes) lisent le MÊME groupe : cette
   * ligne suffit à faire vivre la taille du motif et la couleur du papier
   * partout, sans recuire une tuile ni refabriquer une texture.
   */
  setGrainFrame(1 / grainTaille, grainPapierRvb())
  /**
   * REJEU VIDÉO (T8) — MODE MODAL : tout ce qui suit est SUSPENDU, et chacune
   * des trois raisons est une correction, pas une économie.
   *
   *  1. **Le montage** (`refreshVisible` + `processMountQueue`) remplirait le
   *     champ NEUF d'un seul coup — `field.has()` y est faux pour tous les
   *     traits, donc la première requête de visibilité les mettrait tous en
   *     file. Il n'y aurait plus de reconstruction à filmer.
   *  2. **Le rebasage d'origine flottante** (`rebaseIfNeeded` → `stack.shift`)
   *     ne décalerait que les champs EN PLACE, c'est-à-dire ceux du rejeu : les
   *     champs de travail mis de côté reviendraient décalés de `dx, dy`, soit
   *     très loin. Le rejeu épingle la caméra sur l'encre, donc le cas ne peut
   *     pas se produire — mais il ne peut pas se produire parce que la boucle
   *     ne tourne pas, et c'est écrit ici plutôt que supposé.
   *  3. **Les vignettes** feraient affirmer à la Galerie et au panneau de
   *     calques un état de rendu à moitié reconstruit (leçons n°43/48) : un
   *     document plein se photographierait vide.
   *
   * Ce que le rejeu paie à la place — un palier de traits, un layout, une
   * composition — est dans `rejeu.pas()`. Le budget de 8,33 ms n'a pas cours
   * ici : personne ne dessine, et c'est la définition du mode.
   */
  if (rejeu !== null && rejeu.actif()) {
    rejeu.pas()
    return
  }
  /**
   * L'ANNONCE DE LA BUTÉE (règle UX de Reda : jamais d'état sans indicateur).
   *
   * Un zoom qui cesse d'obéir SANS RIEN DIRE est indiscernable d'un zoom cassé
   * — c'est la leçon n°64, celle qui a coûté deux sessions au cutter. On le dit
   * donc, UNE fois par arrivée au mur : le latch ne se ré-arme qu'après être
   * redescendu d'un facteur 2, sinon chaque cran de molette contre la butée
   * relancerait le toast et l'indicateur deviendrait du bruit.
   *
   * Coût hors butée : une lecture de booléen par frame.
   */
  if (camera.buteeZoom) {
    if (!buteeAnnoncee) {
      buteeAnnoncee = true
      toast(`Zoom maximal atteint pour ce dessin (×${formatterEchelle(camera.buteeEffective)})`)
    }
  } else if (buteeAnnoncee && camera.tzoom < camera.buteeEffective / 2) {
    buteeAnnoncee = false
  }
  // `camera.update` porte aussi l'inertie du pan (4.11). `erasing`/`xforming`
  // sont absents de cette liste SANS ouvrir de trou : la glisse est morte avant
  // d'y arriver — tout geste commence par un posé, et le tueur en phase de
  // CAPTURE de `nav.ts` (`window.pointerdown`) précède tout écouteur de surface.
  // `cutActive` ICI AUSSI, et ce site-ci n'est pas redondant avec `isDrawing`
  // (molette) : celui-là ne bloque que les NOUVELLES entrées, alors que cette
  // ligne arrête un glissement DÉJÀ EN VOL. Un cran de molette lance une
  // interpolation de ~90 ms de constante de temps ; poser la lame 30 ms après
  // laisse encore 72 % du pas de zoom à venir. Comme `cutPts` est en px écran et
  // n'est converti qu'au relâché avec la caméra de FIN, la lame trancherait un
  // chemin qui n'a existé à AUCUNE frame. C'est exactement pour ça que
  // `lassoActive` y figure : même donnée, conséquence moins grave.
  if (!drawing && !movingSel && !lassoActive && !cutActive) camera.update(app.ticker.deltaMS)
  const shift = camera.rebaseIfNeeded()
  if (shift) {
    /**
     * LES ANCRES DE LOUPE SONT EN MONDE, elles aussi — et l'origine flottante
     * vient de bouger sous elles. Ne pas les décaler ici les laisserait
     * désigner un point qui n'existe plus : le trait ré-ancré sauterait de la
     * distance du rebasage (jusqu'à 1e12 unités monde), et son grain avec.
     * Même geste, même boucle, même raison que les six lignes ci-dessous.
     */
    for (const a of ancresLoupe.values()) {
      a.x -= shift.dx
      a.y -= shift.dy
    }
    for (const s of strokes) {
      s.originX -= shift.dx
      s.originY -= shift.dy
      s.wx0 -= shift.dx
      s.wx1 -= shift.dx
      s.wy0 -= shift.dy
      s.wy1 -= shift.dy
      // GRAIN (8.9) : un mesh individuel grainé porte son affine locale → monde
      // dans un uniforme, posée à sa création depuis `originX`/`originY` — que
      // la ligne du dessus vient justement de changer. Site JUMEAU du
      // `setRepere` des chunks, quinze lignes plus bas (`stack.shift`) : les
      // deux chemins de rendu détiennent la même grandeur, les deux doivent la
      // rafraîchir ici. Le ruban VIF n'est pas concerné — sa matrice est
      // réécrite à chaque frame par `uploadLive`.
      if (s.mesh) {
        const sh = meshShader(s.mesh)
        if (sh !== null) grainMeshRepereEchelle(sh, 1 / s.drawZoom, ancreX(s), ancreY(s))
      }
      persist.markDirty(s.id) // l'origine flottante change le repère persisté
    }
    // ⚠️ LA RACINE SEULEMENT, et ce n'est pas un oubli. Le rebasage d'origine
    // flottante translate le monde de la RACINE ; les coordonnées d'un autre
    // nœud ne sont pas dans cette unité, et leur appliquer `(dx, dy)` les
    // déplacerait de 2³² fois le bon vecteur. Ce qui doit bouger pour un nœud,
    // c'est l'origine `(ox, oy)` de son entrée dans la table — c'est le
    // « rebasage PAR NŒUD » que `camera.rebaseIfNeeded` nomme en se refusant
    // hors racine, et c'est une tranche, pas une ligne. Boucler ici sur tous
    // les index aurait l'air juste et serait faux.
    index.shift(shift.dx, shift.dy)
    // les chunks aussi : entrées décalées (sommets valides, relatifs à
    // l'origine du chunk) — sans ça, tout le dessin chunké saute à côté
    stack.shift(shift.dx, shift.dy)
    tiles.clear()
    /**
     * LES REPÈRES SPATIAUX AUSSI (7.5, décision A) — c'est LA ligne obligatoire
     * de la tranche. Un repère est un détenteur de coordonnées monde comme un
     * trait : hors de cette boucle, il pointerait après le rebasage sur du vide
     * décalé de `dx, dy`, c'est-à-dire énormément. Son oubli ne casse rien de
     * visible avant le premier rebasage spontané, donc très loin de sa cause.
     */
    shiftReperes(shift.dx, shift.dy)
    // La RÉGION D'EXPORT (7.8) est un détenteur de coordonnées monde comme les
    // repères : hors de cette boucle, elle cadrerait après coup un tout autre
    // endroit du dessin. Même règle, même ligne.
    if (regionExport !== null) {
      regionExport.x0 -= shift.dx
      regionExport.x1 -= shift.dx
      regionExport.y0 -= shift.dy
      regionExport.y1 -= shift.dy
    }
    // L'IMAGE DE RÉFÉRENCE (7.9) — troisième détenteur de coordonnées monde de
    // la vague, après les repères et le cadre d'export. Le motif est devenu un
    // rite, et c'est tant mieux : hors de cette boucle, la référence glisserait
    // sous le dessin après un rebasage, sans que rien ne le signale.
    shiftReference(shift.dx, shift.dy)
    // L'AXE DES GUIDES (8.1) — quatrième détenteur de coordonnées monde de ce
    // moteur. Le motif est un rite : hors de cette boucle, l'axe glisserait sous
    // le dessin au premier rebasage spontané, et la symétrie émettrait ses
    // répliques ailleurs sans que rien ne le signale.
    shiftGuides(shift.dx, shift.dy)
    // LA BOÎTE DE TEXTE (8.7) — sixième détenteur de coordonnées monde, et le
    // seul qui soit TRANSITOIRE : elle n'existe que le temps d'une saisie.
    // C'est justement ce qui la rend facile à oublier, et le rebasage arrive
    // sans prévenir (au moment où `|centre| × zoom` dépasse 1e12). Hors de
    // cette boucle, le bloc en cours de frappe partirait à 10¹² px de l'écran.
    shiftTexte(shift.dx, shift.dy)
  }
  const t1 = performance.now()
  if (camera.dirty) {
    refreshVisible()
    layoutMounted()
    layoutPreview() // meshes d'aperçu d'une découpe en attente (hors `mounted`)
    // L'image de RÉFÉRENCE se pose comme un mesh : ce qui suit la caméra se
    // layoute à chaque frame OÙ LA CAMÉRA A BOUGÉ — c'est-à-dire ici, dans ce
    // bloc `camera.dirty`, et nulle part ailleurs. L'inertie du pan bouge la
    // caméra sans le moindre événement pendant ~90 ms après le lâcher, et ce
    // drapeau est le seul signal qui la couvre (leçon n°9). Les deux appels
    // sortent en une comparaison quand il n'y a pas de référence — c'est-à-dire
    // toujours, pendant qu'on dessine.
    layoutReference()
    layoutAjustement()
    camera.dirty = false
    /**
     * SUIVRE UN LIEN N'ÉCRASE PAS LA POSE DU DOCUMENT (7.5). Un `#hash` place la
     * caméra là où le lien pointe — mais celui qui reçoit le lien avait laissé
     * SON document quelque part, et ouvrir une adresse ne doit pas détruire cet
     * endroit-là. On saute donc le PREMIER enregistrement de caméra, celui qui
     * ne fait qu'entériner la pose du lien ; dès que la main bouge la vue, tout
     * redevient normal. Un booléen consommé une fois, dans un bloc qui ne
     * s'exécute déjà que lorsque la caméra a bougé.
     */
    if (poseDeLienEnAttente) poseDeLienEnAttente = false
    else persist.markCamera({ x: camera.tx, y: camera.ty, zoom: camera.tzoom })
  }
  const t2 = performance.now()
  if (t2 - t1 > perf.refresh) perf.refresh = t2 - t1
  // Au dézoom dense, les tuiles couvrent tout : chunks cachés, et la
  // composition passe en base transparente (les tuiles restent visibles
  // sous les meshes verrouillés/récents — jamais de bascule binaire).
  stack.setFarHidden(farMode && tiles.coverageComplete)
  // Les chunks se remplissent en différé (file budgétée) : layout chaque
  // frame — un transform par chunk, négligeable.
  if (useChunks) {
    stack.layout(camera)
    // recuisson budgétée : LOD + compaction — JAMAIS en vue dense (les
    // chunks troués en attente des tuiles ne doivent pas bouger), et JAMAIS
    // pendant qu'une repeinte d'ajustement est en vol (9.1) : chaque cran de
    // glissement repeint toute la cible, ce qui ANNULE le job de recuisson en
    // cours, que `maintain` ré-armerait à la frame suivante pour le faire
    // annuler encore. Oscillation bornée mais pure perte — et une recuisson qui
    // lit des couleurs à moitié rafraîchies n'a rien de bon à cuire. Elle
    // reprend d'elle-même à la convergence, donc dès que la main s'arrête.
    stack.maintain(camera, !drawing && !farMode && !ajustPasseEnCours())
  }
  const t3 = performance.now()
  if (t3 - t2 > perf.chunks) perf.chunks = t3 - t2
  processMountQueue()
  const t4 = performance.now()
  if (t4 - t3 > perf.mount) perf.mount = t4 - t3
  retessVisible()
  retessPreview() // LOD des aperçus de découpe (hors `mounted`), 1 par frame
  /**
   * APERÇU D'AJUSTEMENT (9.1) — la recoloration se répartit sur les frames,
   * comme les recuissons de coulisse, et commence par ce qui est à l'écran.
   * 2 ms : le reste du tick en dépense déjà ~2,5 (recuisson) + ~3 (tuiles) sur
   * le budget de 8,33. Sort sur une comparaison de booléen quand aucun
   * ajustement n'est ouvert — c'est-à-dire pendant qu'on dessine.
   */
  ajustTick(2)
  // Tuiles UNIQUEMENT en champ lointain : à l'échelle de travail leur modèle
  // (requête bbox + sous-échantillonnage + rubans à largeur constante) MENT —
  // c'était la source des « traits fantômes » pendant le remplissage d'une
  // zone froide. Là, le continuum = papier + émergence fondue des chunks.
  if (farMode) tilesNeededUntil = tickStart + 400
  tiles.update(camera, tickStart < tilesNeededUntil, farMode, !drawing, app.ticker.deltaMS)
  const t5 = performance.now()
  if (t5 - t4 > perf.tiles) perf.tiles = t5 - t4
  // GUIDES (8.1) : l'axe se projette comme la frontière du lasso — une fois par
  // frame, avec un mémo d'invariance qui ne redessine rien au repos, et une
  // comparaison de sortie quand aucun guide n'est allumé. Avant la sélection :
  // c'est un fond de travail, il ne doit pas passer par-dessus une poignée.
  dessinerGuides(camera)
  // TEXTE (8.7) : même contrat que l'axe — une projection par frame, un mémo
  // qui ne redessine rien au repos, et une comparaison de sortie quand aucun
  // bloc n'est en saisie (c'est-à-dire toujours, pendant qu'on dessine). La
  // couleur d'encre est relue AVANT le mémo : la palette peut changer sans que
  // rien d'autre bouge, et un mémo aveugle à ce dont son sujet dépend fige un
  // état faux (leçon n°51).
  majCouleurTexte()
  dessinerTexte(camera)
  if (hasSelection()) drawSelectionBox()
  // Frontière de sélection — jamais pendant le TRACÉ, qui dessine déjà dans le
  // même Graphics et doit gagner (le trait plein montre le geste en cours, les
  // pointillés montrent le résultat au repos).
  if (!lassoActive) drawSelectionLasso()
  // QuickShape : la pointe est PRÉSENTE et immobile depuis > QS_MAINTIEN_MS
  // (1 000 ms, sourcé — décision Reda 2026-08-19) → forme
  // parfaite. Les deux moitiés de la condition sont dans `quickShapeArme` —
  // « immobile » sans « présente » cristallisait le trait d'un stylet sorti du
  // cadre (constat n°19) et celui d'une main qui avance à moins de 3,0 px/s
  // (= QS_IMMOBILE_PX / QS_MAINTIEN_MS — la vitesse critique suit le seuil)
  // (D1, même horloge périmée par l'autre bout).
  if (drawing && !quickShaped && livePoints.length > 7 && quickShapeArme()) {
    quickShaped = true
    const shaped = quickShape(livePoints)
    if (shaped) {
      livePoints = shaped.points
      shapeState = {
        ...shaped,
        snapX: holdX,
        snapY: holdY,
        rot: 0,
        rotating: false,
        rotStart: 0,
        rotBase: 0,
        base: shaped.points.map((p) => [p[0]!, p[1]!, p[2]!]),
        cx0: shaped.points.reduce((s, p) => s + p[0]!, 0) / shaped.points.length,
        cy0: shaped.points.reduce((s, p) => s + p[1]!, 0) / shaped.points.length,
        echelle: 1,
        curRx: shaped.kind === 'ellipse' ? shaped.rx : 0,
        curRy: shaped.kind === 'ellipse' ? shaped.ry : 0,
      }
      liveDirty = true
    }
  }
  if (drawing && liveDirty) {
    /**
     * COLOR PRESSURE (T9) — la couleur du ruban suit la pression MOYENNE du
     * geste, réévaluée ICI et nulle part ailleurs : au plus une fois par frame,
     * jamais par `pointermove`. Le neutre et le jitter pur n'y passent pas
     * (`cumulPressionActif` est faux) — c'est une comparaison de booléen.
     *
     * Avant la tessellation, pour que la frame qui change de couleur soit AUSSI
     * celle qui redessine : l'inverse aurait affiché un ruban d'une frame en
     * retard sur sa propre couleur.
     */
    if (cumulPressionActif) majCouleurVive()
    /**
     * PRÉDICTION D'ENTRÉE (4.14) — le ruban provisoire est prolongé de quelques
     * points EXTRAPOLÉS, le temps d'une tessellation, puis RÉTRACTÉ à la ligne
     * suivante. Les trois propriétés qui rendent ça sûr :
     *
     * 1. **Rien n'est rangé.** Le suffixe vit entre ces deux lignes, et aucun
     *    code ne peut s'exécuter entre elles (mono-tâche) : `livePoints` ne
     *    contient que du réel pour tout le reste du monde — finalisation,
     *    QuickShape, overlay, persistance.
     * 2. **Aucune tessellation de plus.** Le suffixe entre dans CELLE-CI, la
     *    seule et unique du trait vif, une par frame au plus.
     * 3. **La rétractation à l'écran est structurelle.** Le ruban est refait
     *    entièrement à chaque frame depuis le tableau : la frame qui n'ajoute
     *    pas de suffixe efface celui de la précédente sans avoir rien à
     *    défaire. D'où le ré-armement ci-dessous — sans lui, une main qui
     *    s'arrête ne redemanderait aucune frame et la dernière avance affichée
     *    resterait figée jusqu'au lâcher. `suffixePrediction` la fait fondre
     *    avec l'ÂGE du dernier échantillon et rend 0 au bout de 50 ms : la
     *    boucle s'éteint donc d'elle-même en ~3 frames, et seulement pendant un
     *    tracé.
     *
     * QuickShape est exclu : une forme cristallisée n'est plus un geste qu'on
     * prolonge, la pointe l'ÉDITE. (Sa détection, elle, ne voit jamais le
     * suffixe : elle tourne plus haut dans ce même ticker, sur le tableau réel.)
     */
    const nPred = quickShaped ? 0 : suffixePrediction(livePoints, tickStart)
    /**
     * `finally`, et c'est la seule exception au « pas de try dans le chemin
     * chaud » — parce que la propriété 1 ci-dessus ne serait plus vraie sans
     * lui, et qu'elle est l'invariant porteur de la tranche. `tessellateStroke`
     * PEUT jeter : ses buffers scratch croissent par doublement et finissent
     * sur un `new Float32Array` (`ensureGeometry`/`ensureRaw`), donc une
     * RangeError est possible sur la machine plancher. Sans `finally`, les
     * points prédits resteraient dans le tableau, le suffixe de la frame
     * suivante s'ajouterait par-dessus, et le lâcher FINALISERAIT dans le
     * document des points que la main n'a jamais faits.
     *
     * Ce n'est pas un raisonnement, c'est une mesure (leçon n°63) : champ
     * témoin armé pour jeter UNE fois en plein geste, le trait finalisé sortait
     * à **45 points au lieu de 41**, empreinte différente. Avec ce `finally` :
     * 41 points, empreinte identique au bit. Le chemin sans jet ne paie rien.
     */
    let geo: StrokeGeometry
    try {
      geo = tessellateStroke(livePoints, liveBrush)
    } finally {
      livePoints.length -= nPred
    }
    if (geo.indexCount > 0) {
      const target = liveIsErase ? liveEraseMesh : liveMesh
      uploadLive(target, geo)
      target.visible = true
      // SYMÉTRIE (8.1) : les répliques réutilisent la géométrie qu'on vient
      // d'uploader — une tessellation, N matrices. Sort sur une comparaison
      // quand aucun guide n'émet.
      majRepliquesVives(target)
    }
    /**
     * CE QUE LA PAUSE COÛTE, mesuré sur un trait LONG (c'est là que la question
     * se pose : un geste continu de 12 s au stylet fait ~3 000 points).
     *
     *   3 000 points → frames de pause 1,1 / 0,9 / 1,0 ms, puis 0 / 0 / 0
     *   6 000 points → 2,1 / 2,1 / 2,0 ms, puis 0 / 0 / 0
     *
     * Trois frames, jamais quatre — l'extinction se voit dans les chiffres. Et
     * SURTOUT : ces 1,0 et 2,0 ms sont EXACTEMENT ce que coûtait déjà la
     * tessellation de la frame précédente (mesuré côte à côte : 1,0 et 1,9 ms
     * en plein mouvement). Le ré-armement ne crée donc aucun coût nouveau, il
     * prolonge de 3 frames un travail que le geste payait déjà 60 fois par
     * seconde. Si 2 ms/frame était inacceptable à la pause, ce serait déjà
     * inacceptable pendant le tracé. Point de bascule, pour borner le débat :
     * le coût est linéaire en points (~0,32 µs/point), il faudrait ~12 500
     * points — 52 s de tracé continu sans lever la pointe — pour atteindre
     * 4 ms/frame. Si ce régime devenait réel, la sortie serait de ne ré-armer
     * qu'au-dessus d'une avance visible, ou de plafonner la pause à une frame.
     */
    liveDirty = nPred > 0
  }
  // Composition des calques (≥ 2 calques uniquement — sinon chemin direct) :
  // en toute fin de ticker, contenu à jour, avant le rendu de la scène.
  const t6 = performance.now()
  stack.compose(camera)
  const t7 = performance.now()
  if (t7 - t6 > perf.compose) perf.compose = t7 - t6
  // vignettes du panneau : une au plus, throttlée, JAMAIS pendant un geste
  // (dessin, gomme, lasso, déplacement) ni pendant que la caméra glisse —
  // le readback GPU attend le repos complet (revue hot-path-guard).
  // Cadrées CONTENU (boîte englobante du calque, retour Reda) : le repos
  // après un déplacement re-marque tout, une vignette cadrée partiellement
  // se répare dès que le contenu revient en vue ; hors vue, on garde la
  // dernière bonne vignette au lieu de la vider.
  const camChanged =
    camera.x !== lastCamX ||
    camera.y !== lastCamY ||
    camera.zoom !== lastCamZoom ||
    camera.angle !== lastCamAngle
  if (camChanged) camMoved = true
  else if (camMoved) {
    camMoved = false
    stack.touchAll()
  }
  lastCamX = camera.x
  lastCamY = camera.y
  lastCamZoom = camera.zoom
  lastCamAngle = camera.angle
  const thumbsAllow =
    // `nudgeActive` : une salve de flèches est un geste comme un autre pour ce
    // readback GPU — ses traits vivent sur un mesh, hors du champ de chunks, et
    // rien n'oblige à extraire une texture entre deux touches (leçon n°49 :
    // chaque branche qui décide d'une cuisson honore l'état transitoire).
    // `cutActive` pour la MÊME raison, et le cas est probable et non exotique :
    // pendant une coupe la caméra est déjà au REPOS (elle est gelée par le site
    // ci-dessus), seul le drapeau de geste manquait — le readback tombait donc
    // en plein milieu des `pointermove` de la lame, à chaque coup.
    !(drawing || erasing || lassoActive || cutActive || movingSel || nudgeActive) &&
    camera.zoom === camera.tzoom &&
    camera.x === camera.tx &&
    camera.y === camera.ty
  /**
   * LOUPE DE PIPETTE (T10) — ici, et nulle part ailleurs, la seule lecture GPU
   * de la loupe. Placée APRÈS `stack.compose()` : le composite de la frame est
   * fait, donc ce qu'on lit est ce que l'œil verra. Placée AVANT les vignettes
   * pour la même raison qu'elles sont throttlées — deux readbacks dans la même
   * frame, c'est deux fois le stall ; les vignettes, elles, attendent le repos
   * complet et ne peuvent donc pas partir pendant un survol de pipette.
   *
   * Désarmée : une comparaison de booléen par frame, et le compteur de
   * `__encre.pipette()` reste à zéro.
   */
  if (loupeArmee()) tickLoupe()
  else if (loupeVisible) finLoupe()
  stack.updateThumbs((id, cv) => panel.drawThumb(id, cv), thumbsAllow, camera)
  // composite des groupes REPLIÉS (même budget, même repos caméra)
  stack.updateGroupThumbs((gid, cv) => panel.drawGroupThumb(gid, cv), thumbsAllow, camera)
  tickMsEma += (performance.now() - tickStart - tickMsEma) * 0.05
  // L'étage composé, lu UNE fois : `profondeur()` est la seule arithmétique de
  // profondeur du fichier, et la recopier ici en ferait un jumeau qui dérive
  // (leçon n°66). Un petit objet par frame, dans une fonction qui en construit
  // déjà un — aucune chaîne n'est formée tant que l'overlay est fermé.
  const prof = camera.profondeur()
  debug.frame({
    fps: app.ticker.FPS,
    tickMs: tickMsEma,
    strokes: strokes.length,
    visibleStrokes: mounted.length,
    // Le compte RÉEL : le suffixe prédit a déjà été retiré à la tessellation, et
    // il ne doit surtout pas se compter comme de la donnée (leçon n°48 — ce
    // qu'un indicateur affirme se prouve sur le document).
    livePoints: livePoints.length,
    // …et l'avance à côté, en px, parce qu'une prédiction est invisible en tant
    // que telle : sans lecture, « ça ne marche pas » resterait indécidable entre
    // le réglage, la vitesse du geste et le moteur (leçon n°64).
    predictionPx: avancePrediction(),
    pointerType: liveType,
    zoom: camera.zoom,
    thicknessLock,
    // L'ÉTAGE (phase 2, T1) — la bascule ne déplace pas un pixel, donc l'écran
    // seul ne peut pas dire à quel étage on est, ni si l'on vient de basculer.
    // Le zoom local part À CÔTÉ du zoom total ci-dessus : ce sont deux
    // référentiels, et l'overlay écrit lequel est lequel (leçon n°50).
    etage: prof.etage,
    zoomLocal: prof.zoomLocal,
    zoomLog2: prof.log2,
    bascules: camera.bascules,
    // Masque des drapeaux de `gestureActive` — les SIX, dans l'ordre. `cutter`
    // en fait partie : cet overlay est le seul indicateur du verrou ⌘Z / taps
    // 2-3 doigts, et un `cutActive` resté levé serait donc le seul état capable
    // de bloquer ces commandes pour la session en affichant « aucun ». Un
    // diagnostic aveugle sur un cas est un diagnostic faux.
    // Arithmétique pure : rien n'est alloué par frame (le libellé est composé
    // par l'overlay, au plus toutes les 200 ms et seulement s'il est visible).
    gesture:
      (drawing ? 1 : 0) |
      (erasing ? 2 : 0) |
      (lassoActive ? 4 : 0) |
      (movingSel ? 8 : 0) |
      (xforming ? 16 : 0) |
      (cutActive ? 32 : 0),
    // Le PORTEUR, à côté de son masque : c'est ce qui rend l'invariant de la
    // 1bis lisible à l'œil (« geste actif ⇒ porteur renseigné »). Et le
    // compteur de refus, témoin des pointeurs concurrents (1ter).
    gesturePointer,
    gestureRefusals,
    // Le VERROU de QuickShape (D3), à côté du masque de gestes : c'est le seul
    // état capable de changer ce que la pointe fait au trait — de l'allonger à
    // l'ÉDITER — et il n'était lisible nulle part. Un booléen, rien d'alloué.
    quickShape: quickShaped,
    // ZOOM PROFOND (T4) — l'état de la loupe, qui n'avait aucun témoin : un
    // trait ré-ancré est identique à l'œil (c'est tout son objet). Quatre
    // NOMBRES, zéro allocation : `-1` porte « désarmée » et le formatage vit
    // dans l'overlay, qui ne s'exécute que s'il est ouvert.
    loupes: reancrageActif ? ancresLoupe.size : -1,
    loupePlafond: LOUPE_MAX,
    loupeErreurPx: Math.max(loupePireA, loupePireEtendue) * 2 ** -24,
    // `2` = le pire vient de l'ÉTENDUE du mesh et non de son ancre : c'est le
    // cas que le HUD de Reda ne savait pas dire (constat n°23 § 5a).
    loupeSource: loupePireEtendue > loupePireA ? 2 : loupePireSource,
    loupeVus,
  })
})

// ——————— EXPORT PNG / JPEG (vague 7, T1) ———————

/** Budget de recuisson LOD offert au drain de capture, et son nombre de passes.
 * Borné des DEUX façons parce que `stack.maintain` ne dit pas quand il n'a plus
 * rien à faire : sans le compte de passes, une pile convergée ferait tourner la
 * boucle jusqu'à l'échéance pour rien. */
const LOD_CAPTURE_MS = 500
const LOD_CAPTURE_PASSES = 64
/** Part du budget de drain laissée à la cuisson des TUILES. Bornée à part parce
 * que la couverture peut ne JAMAIS se compléter (leçon n°30 : une grille au-delà
 * de 64 tuiles renonce et le DIT) — sans ce plafond, un export en vue dense sur
 * très grande fenêtre gèlerait le temps du budget entier avant de refuser. */
const TUILES_CAPTURE_MS = 1500
/** Tours de « requête de visibilité → vidage de la file ». Deux suffisent en
 * pratique (le second confirme que plus rien n'est à monter) ; le plafond est là
 * pour qu'aucun cas pathologique ne transforme la convergence en boucle. */
const MONTAGE_CAPTURE_TOURS = 8

/**
 * Vide la file de montage jusqu'à l'échéance ; rend `true` si elle est VIDE.
 *
 * Le garde de NON-PROGRÈS est structurel, pas décoratif : `processMountQueue`
 * peut rendre la main sans avoir dépilé (plafond dur de `mounted`, atteignable
 * en moteur legacy). Sans lui, la boucle tournerait jusqu'à l'échéance sans rien
 * faire — un livelock masqué par un budget de temps, exactement la classe n°4.
 */
function viderFileMontage(fin: number): boolean {
  for (;;) {
    if (mountQueue.length === 0) return true
    if (performance.now() >= fin) return false
    const avant = mountQueue.length
    processMountQueue(true)
    if (mountQueue.length >= avant) return false
  }
}

/** Visibilité mémorisée des surcouches d'outillage le temps d'une capture. Ni
 * `selGfx` ni `eraserGfx` ne sont visibles en permanence : les rallumer d'office
 * afficherait le curseur de gomme sans gomme active — on RESTITUE, on ne
 * suppose pas. */
let surcouchesMemo: boolean[] | null = null

/**
 * `referenceConteneur()` figure dans cette liste depuis la 7.9, et c'est ce qui
 * rend « hors export » VRAI plutôt que promis : la capture éteint déjà les
 * surcouches, on n'invente donc pas un second mécanisme pour l'image. Elle est
 * une surcouche au sens exact du mot — elle montre quelque chose qui n'est pas
 * le document.
 */
function surcouchesVisibles(v: boolean): void {
  // L'overlay des GUIDES (8.1) est une surcouche au sens exact du mot : il
  // montre un outil, pas le document. Il rejoint donc la liste — c'est ce qui
  // rend « hors export » vrai plutôt que promis (décision B, 3e conséquence).
  // La boîte de TEXTE (8.7) y est aussi : une capture prise pendant une saisie
  // ne doit montrer ni le cadre, ni les nœuds, ni le curseur — et surtout pas
  // l'aperçu d'un bloc que personne n'a encore posé.
  const gfx = [guidesOverlay(), texteOverlay(), selGfx, lassoGfx, cutGfx, eraserGfx, referenceConteneur()]
  if (!v) {
    surcouchesMemo = gfx.map((g) => g.visible)
    for (const g of gfx) g.visible = false
  } else if (surcouchesMemo !== null) {
    for (let i = 0; i < gfx.length; i++) gfx[i]!.visible = surcouchesMemo[i]!
    surcouchesMemo = null
  }
}

/** Teinte de sélection ôtée le temps de la capture : elle dit un état d'OUTIL,
 * jamais le document, et une image qui la porterait montrerait du bleu à la
 * place de l'encre. Passe par `selFill` + `repeindreSelection`, le chemin exact
 * du réglage « Remplissage » (T8) — pas un second, sans quoi les deux
 * divergeraient (leçon n°60). `setSelFill` est évité parce qu'il persiste le
 * réglage et peut lever un toast : ni l'un ni l'autre ne doit arriver ici. */
let teinteCaptureMemo: boolean | null = null

function teinteSelectionCapture(on: boolean): void {
  if (!on) {
    // `previewSplits` autant que `selected` : `beginPreviewSplit` ne touche
    // JAMAIS `selected`, donc un lasso qui TRAVERSE sans rien enfermer laisse
    // la sélection vide et N aperçus teintés. C'est la Map des aperçus qui a
    // des hôtes (une bande de GOMME est dans `pendingSplits` sans hôte et
    // n'est jamais teintée), et c'est exactement celle que `repeindreSelection`
    // fait reconstruire.
    if (!selFill || (selected.size === 0 && previewSplits.size === 0)) return
    teinteCaptureMemo = selFill
    selFill = false
    repeindreSelection()
  } else if (teinteCaptureMemo !== null) {
    selFill = teinteCaptureMemo
    teinteCaptureMemo = null
    repeindreSelection()
  }
}

/**
 * LE DRAIN (mur n°1 du plan de vague 7). Le jumeau SYNCHRONE du ticker, pour la
 * pose d'export : il cuit d'un coup ce que la boucle de frames étale, parce
 * qu'il n'y aura pas de frame — la capture tient dans une seule tâche.
 *
 * Sans lui, un export de zone froide sort à moitié monté et semi-transparent :
 * un défaut invisible en développement (on exporte toujours ce qu'on vient de
 * regarder) et systématique à l'usage (on exporte justement ce qu'on ne regarde
 * pas). Contre-preuve câblée : `__encre.exportSabotage(true)` saute cet appel.
 *
 * BORNÉ, et son reliquat REMONTE : ce que le drain n'a pas fini n'est pas
 * capturé « au mieux », il fait REFUSER l'export (l'exporteur en décide). Une
 * image à moitié cuite serait indiscernable d'une image juste.
 *
 * Pas de boucle possible (classe n°4) : un trait monté est résident dans le
 * champ de son calque (`field.has`), donc `refreshVisible` ne le remet jamais en
 * file — le cycle « remplir / vider » décroît strictement.
 */
function drainerPourCapture(budgetMs: number): { reste: number; tuiles: boolean; couverture: boolean } {
  const fin = performance.now() + budgetMs
  let complet = false
  for (let tour = 0; tour < MONTAGE_CAPTURE_TOURS && !complet; tour++) {
    refreshVisible()
    complet = viderFileMontage(fin)
  }
  layoutMounted()
  layoutPreview()
  // Vue dense : la file ne se remplit pas du tout, ce sont les TUILES qui
  // portent l'image et leur cuisson est incrémentale.
  if (farMode) {
    tilesNeededUntil = performance.now() + 400
    const finTuiles = Math.min(fin, performance.now() + TUILES_CAPTURE_MS)
    /**
     * UNE SEULE BOUCLE, et un `do` : les deux détails sont porteurs de
     * correction, pas de style (défaut trouvé au banc, « Tout le dessin »
     * refusait sur tout document assez dense pour passer en champ lointain).
     *
     * **Le `do`** : `coverageComplete` n'est écrit QUE par `tiles.update`. Tant
     * qu'il n'a pas tourné à la pose d'export, le drapeau porte encore la
     * réponse de la pose PRÉCÉDENTE — un `while` en tête sortait donc sur un
     * vrai PÉRIMÉ, sans avoir rien cuit (mesuré : 0 itération, drapeau à `true`,
     * 0 tuile affichée). On ne lit pas un mémo avant son écrivain (leçon n°51).
     *
     * **Le pas de 200 ms** remplace le forçage des fondus qui suivait la boucle.
     * Il n'y aura pas de frame et l'alpha des tuiles s'ACCUMULE par frame
     * (`tiles.ts`, `t.alpha += dtMs / FADE_IN_MS`, 150 ms) : un pas plus grand
     * que le fondu amène chaque tuile à sa cible en une itération. Surtout, il
     * fait DISPARAÎTRE l'appel qui invalidait tout — un `update` à `dt` énorme
     * placé APRÈS la boucle change le jeu de tuiles et ré-évalue la couverture,
     * si bien que le verdict lu ensuite était celui d'un état que cet appel
     * venait lui-même de bousculer. Ici la couverture s'évalue toujours EN
     * DERNIER, dans la condition de sortie d'une boucle convergente.
     *
     * Convergence mesurée : 37 itérations à `?seed=8000`, très en deçà du
     * plafond. `coverageComplete` exige déjà que les fondus soient finis (une
     * tuile en cours d'apparition compte comme « pas prête »), donc sortir de
     * cette boucle vaut preuve que rien n'est en transit.
     */
    do {
      tiles.update(camera, true, true, true, 200)
    } while (!tiles.coverageComplete && performance.now() < finTuiles)
  }
  stack.setFarHidden(farMode && tiles.coverageComplete)
  if (useChunks) {
    stack.layout(camera)
    // LOD des entrées DÉJÀ cuites, au mieux et sous plafond. Le cas courant n'en
    // a pas besoin (exporter la vue actuelle ne bouge pas la caméra ; exporter
    // tout le dessin DÉZOOME, donc les entrées existantes sont trop fines, ce
    // qui se voit très bien) ; le cas qui en profite est le zoom AVANT.
    //
    // JAMAIS en champ lointain, exactement comme le ticker (`!drawing &&
    // !farMode`) : l'image y vient des tuiles, et `pickRebake` juge la
    // visibilité sur `mesh.visible` — or `setFarHidden` éteint le CONTENEUR,
    // pas les meshes. Sans cette garde on paierait le plafond entier à recuire
    // des chunks qui ne seront pas dans l'image.
    if (!farMode) {
      const finLod = Math.min(fin, performance.now() + LOD_CAPTURE_MS)
      for (let i = 0; i < LOD_CAPTURE_PASSES && performance.now() < finLod; i++) {
        stack.maintain(camera, true, 10)
      }
      stack.layout(camera)
    }
  }
  // Aperçus de découpe en attente : leur teinte vit dans la COULEUR de leurs
  // tronçons, seule une reconstruction la retire (cf. `repeindreSelection`).
  // `retessPreview` en fait un par appel — on lui donne ses tours.
  for (let i = 0; i <= previewSplits.size; i++) retessPreview()
  // Fondu de NAISSANCE des chunks : `vRamp = (uNow - aBirth) * 6,667`, soit
  // 150 ms. `uNow` étant un uniforme piloté par `setChunkClock`, avancer
  // l'horloge d'un coup met tout le monde à `vRamp ≥ 1` sans attendre la
  // moindre milliseconde réelle. Remise à l'heure par `repeindreApresCapture`.
  setChunkClock(performance.now() / 1000 + 3600)
  return {
    reste: mountQueue.length,
    tuiles: farMode,
    couverture: !farMode || tiles.coverageComplete,
  }
}

/**
 * Une frame COMPLÈTE, tout de suite. Un `renderer.resize` remet le backbuffer à
 * zéro : sans ce rendu immédiat, la fenêtre pourrait peindre un canvas vide
 * entre la fin de la capture et le prochain rAF. On laisse `camera.dirty` à ce
 * que la restauration a remis — au pire le ticker refait un `refreshVisible`,
 * ce qui ne coûte qu'une requête d'index.
 */
function repeindreApresCapture(): void {
  setChunkClock(performance.now() / 1000)
  refreshVisible()
  // Le moteur LEGACY rend par meshes individuels, et un export « tout le
  // dessin » a démonté ceux de la vue de travail : sans ce coup de file, la
  // première frame d'après serait trouée le temps que le budget ordinaire la
  // rattrape. En moteur chunké la file est déjà vide (les chunks sont
  // résidents), et l'appel ne coûte rien.
  viderFileMontage(performance.now() + 100)
  layoutMounted()
  layoutPreview()
  if (useChunks) stack.layout(camera)
  stack.setFarHidden(farMode && tiles.coverageComplete)
  stack.compose(camera)
  app.render()
}

/**
 * LE RECTANGLE MONDE d'un cadre — le seul endroit qui sache ce que « tout le
 * dessin », « région » et « sélection » désignent. Les trois partagent ensuite
 * exactement le même pilotage de caméra côté exporteur.
 */
function rectangleCadre(cadre: ExportCadre): { x0: number; y0: number; x1: number; y1: number } | null {
  if (cadre === 'region') return regionExport === null ? null : { ...regionExport }
  if (cadre === 'selection') return bboxSelection()
  return bboxEncreVisible()
}

/** Bbox MONDE de l'encre SÉLECTIONNÉE, prise sur le document (leçon n°48). */
function bboxSelection(): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const s of selected) {
    if (s.deleted || s.erase) continue
    if (s.wx0 < x0) x0 = s.wx0
    if (s.wy0 < y0) y0 = s.wy0
    if (s.wx1 > x1) x1 = s.wx1
    if (s.wy1 > y1) y1 = s.wy1
  }
  return x1 > x0 && y1 > y0 ? { x0, y0, x1, y1 } : null
}

/**
 * CE QUE LE CADRE COÛTE EN FIDÉLITÉ, chiffré, lu par le panneau AVANT le clic.
 *
 * Le seul cas qui coûte quelque chose est « Sélection » en RASTER : le pipeline
 * d'image rend la scène entière par le VRAI composite (décision §1 B de la
 * vague — c'est ce qui rend l'export fidèle), et il ne sait pas masquer les
 * traits non sélectionnés. Le cadre est donc un RECADRAGE, pas un détourage :
 * ce qui passe dans le rectangle y sera. On le dit avec le NOMBRE de traits
 * concernés — un mur nommé et compté, jamais une dégradation muette.
 *
 * Le vectoriel, lui, n'a pas ce mur : il écrit trait par trait, donc il filtre.
 */
function noteCadre(cadre: ExportCadre): string | null {
  if (cadre !== 'selection') return null
  const b = bboxSelection()
  if (b === null) return null
  let intrus = 0
  for (const s of strokes) {
    if (s.deleted || s.erase || selected.has(s)) continue
    if (s.wx1 < b.x0 || s.wx0 > b.x1 || s.wy1 < b.y0 || s.wy0 > b.y1) continue
    intrus++
  }
  if (intrus === 0) return null
  return intrus > 1
    ? `PNG/JPEG : le cadre de la sélection est un RECADRAGE, pas un détourage — ${nTraits(intrus)} non sélectionnés passent dedans et y seront. Le SVG et le PDF, eux, n'exportent que la sélection.`
    : `PNG/JPEG : le cadre de la sélection est un RECADRAGE, pas un détourage — un trait non sélectionné passe dedans et y sera. Le SVG et le PDF, eux, n'exportent que la sélection.`
}

const panneauExport = installExport({
  renderer: app.renderer,
  stage: app.stage,
  camera,
  stack,
  rectangleCadre,
  noteCadre,
  choisirRegion: () => ouvrirRegion(),
  gesteActif: gestureActive,
  surcouches: surcouchesVisibles,
  teinteSelection: teinteSelectionCapture,
  drainer: drainerPourCapture,
  repeindre: repeindreApresCapture,
  toast,
}, {
  // Le vectoriel (7.6) partage ce panneau. `planSvg` et `exporterSvg` sont
  // déclarées plus bas : ce sont des DÉCLARATIONS de fonction, donc hoistées —
  // mais elles ne sont ici que RÉFÉRENCÉES, jamais appelées, et leur premier
  // appel vient d'un clic. Aucune liaison de module n'est lue avant l'heure
  // (leçon n°11 : le typecheck ne voit pas cette classe de piège).
  planifier: (cadre, _fond, format) => (format === 'pdf' ? planPdf(cadre) : planSvg(cadre)),
  /**
   * L'INDICATEUR AVANT LE GEL. La génération est synchrone et bornée par le
   * budget : mesurée à 322 ms pour 15 Mo, elle vaudrait ~1 s au plafond de
   * 48 Mo. « Jamais une frame figée SANS indicateur » (règle UX de Reda) — on
   * affiche donc le bandeau, on laisse le navigateur PEINDRE une frame, et on
   * génère seulement ensuite.
   *
   * Un `requestAnimationFrame` et non un découpage en tranches : découper la
   * génération demanderait un générateur repris frame après frame et une barre
   * de progression réelle, pour un travail qui reste sous la seconde et qui
   * n'est pas dans le chemin pointeur→pixel. Le coût est nommé au dossier ; si
   * l'attente se sent au gate, c'est là qu'on découpera.
   */
  exporter: (cadre, fond, format) => {
    const pdf = format === 'pdf'
    const p = pdf ? planPdf(cadre) : planSvg(cadre)
    if (p.refus !== null) {
      toast(p.refus)
      return
    }
    toast(`Génération du ${pdf ? 'PDF' : 'SVG'}… (≈ ${nTraits(p.traits)})`)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (pdf) {
          exporterPdf(cadre, fond).catch((err: unknown) => {
            toast(`Export PDF impossible — ${err instanceof Error ? err.message : String(err)}`)
          })
        } else exporterSvg(cadre, fond)
      })
    })
  },
})
const exporteur = panneauExport.exporteur
/** Recalcule le devis du panneau depuis l'EXTÉRIEUR : une région validée ou une
 * sélection faite changent le cadre sans que le panneau ait rien vu passer. */
const majLectureExport = panneauExport.majLecture

// ————————————— REJEU VIDÉO (vague 10, T8) —————————————

/**
 * UN TRAIT DU DOCUMENT ENTRE DANS LE CHAMP DE REJEU. Jumeau volontairement
 * étroit de `mountStroke` : ni file, ni fondu, ni mesh individuel, ni
 * `noteInk`, ni `stack.touch`.
 *
 *  - **pas de fondu** : le fondu d'apparition court sur des millisecondes
 *    RÉELLES (leçon n°47/41) ; un trait posé à l'image *n* serait encore
 *    translucide à l'image *n+1*, et la dernière image de la vidéo montrerait
 *    une poignée de traits à moitié nés. Un trait rejoué APPARAÎT, il n'émerge
 *    pas.
 *  - **pas de `noteInk` ni de `touch`** : le compteur d'encre et les vignettes
 *    sont des vérités du DOCUMENT (leçons n°43/48), et le rejeu ne le touche
 *    pas. Les incrémenter ferait mentir la Galerie sur un document qui n'a pas
 *    bougé d'un trait.
 *  - **`detail` du trait** (`tessOptionsFor`), exactement comme les trois autres
 *    sites qui appellent `field.add` : relatif au `drawZoom` DU TRAIT, jamais à
 *    l'échelle de la cellule (leçon n°50).
 *
 * Les traits à épaisseur verrouillée ne passent pas ici : ils ne vivent pas
 * dans un champ, et leur mesh individuel est éteint le temps du rejeu. Le
 * panneau COMPTE cette absence avant le clic plutôt que de la taire.
 */
function rejeuMonter(s: StrokeRec): void {
  if (s.thicknessLocked) return
  const opts = tessOptionsFor(s)
  const geo = tessellateStroke(s.points, opts)
  if (geo.indexCount === 0) return
  stack.fieldFor(s.layerId, s.nd ?? 0).add(s, geo, opts.detail ?? 1, false)
}

rejeu = installRejeu({
  camera,
  stack,
  canvas: app.canvas,
  /** LA CHRONOLOGIE, prise sur le DOCUMENT et sur rien d'autre (leçon n°48) :
   * `strokes[]` est indexé par `id`, et `id` EST l'ordre de création. Les
   * effacés en sont exclus — un trait supprimé n'apparaît jamais, c'est la
   * divergence n°3 du contrat, écrite dans le panneau. */
  chronologie: () => strokes.filter((s) => !s.deleted),
  etendue: bboxEncreVisible,
  moteurChunke: () => useChunks,
  gesteActif: gestureActive,
  surcouches: surcouchesVisibles,
  teinteSelection: teinteSelectionCapture,
  /** RESTITUÉ À `true` sans mémo, et ce n'est pas une supposition : cette ligne
   * est le SEUL écrivain de `tiles.layer.visible` du programme (le champ
   * lointain s'éteint autrement — `setFarHidden` sur les chunks, l'alpha des
   * tuiles). Sa valeur de repos est donc connue. */
  tuiles: (v) => {
    tiles.layer.visible = v
  },
  monter: rejeuMonter,
  repeindre: repeindreApresCapture,
  toast,
})

/**
 * LA CAPTURE D'IMAGE, en `UTILITY` — c'est-à-dire APRÈS le rendu de Pixi, qui
 * tourne en `LOW`. `requestFrame()` prélève le canvas TEL QU'IL EST : appelé
 * dans le ticker ordinaire (priorité normale), il prélèverait l'image de la
 * frame PRÉCÉDENTE, et toute la vidéo serait décalée d'une image — un défaut
 * qu'aucune sonde de compte ne verrait.
 *
 * Coût hors rejeu : une comparaison de pointeur et un test de booléen.
 */
app.ticker.add(
  () => {
    if (rejeu !== null) rejeu.capturerImage()
  },
  undefined,
  UPDATE_PRIORITY.UTILITY,
)

// ——————— FORMAT NATIF .encre (vague 7, T2 écriture / T3 lecture) ———————

/**
 * Le thème est une préférence d'APPLICATION, pas une propriété du document :
 * `appliquerTheme` change la couleur d'encre COURANTE et la palette par défaut,
 * c'est-à-dire l'état de l'outil, pas le dessin. On l'écrit dans le manifeste
 * pour information — un lecteur futur pourra proposer de l'adopter — mais
 * l'import ne l'applique PAS : hériter du thème d'autrui changerait la couleur
 * sous la main de celui qui importe. Le FOND du canvas, lui, appartient bien au
 * document (rangée Background de la 3B.2) et il est restauré.
 *
 * Lu au disque plutôt que demandé à `palette.ts` : la lecture est en écriture
 * seule vers le fichier, elle n'a besoin d'aucun pouvoir sur le thème, et lui en
 * donner un aurait élargi une API de 3 000 lignes pour un champ informatif.
 */
function themeEnregistre(): string | null {
  try {
    return localStorage.getItem('encre-theme-v1')
  } catch {
    return null // stockage indisponible : le champ vaudra null, et c'est vrai
  }
}

/** Le document COURANT, prêt à écrire. Trié par `order` : le fichier sort donc
 * dans l'ordre de la PILE, et ses ids (réattribués 0..N−1 par `ecrireEncre`)
 * suivent l'empilement — exactement le contrat que `persist.init` applique au
 * chargement, obtenu ici par construction. */
function documentPourEncre(): EncreSource {
  const vivants = strokes.filter((s) => !s.deleted)
  vivants.sort((a, b) => a.order - b.order || a.id - b.id)
  return {
    build: __ENCRE_BUILD__,
    // Les CIBLES, pas la pose rendue : c'est ce que la persistance enregistre
    // déjà, et rouvrir au milieu d'un lissage n'aurait aucun sens.
    camera: { x: camera.tx, y: camera.ty, zoom: camera.tzoom, angle: camera.angle },
    // La table des nœuds : VIDE sur un document qui n'a jamais dessiné en
    // profondeur, et le manifeste n'écrit alors ni `noeuds` ni `origine.nd` —
    // le fichier reste identique à ce qu'il était avant la phase 2.
    noeuds: camera.table.entrees(),
    background: { ...stack.background },
    theme: themeEnregistre(),
    nextOrder,
    layers: stack.layers(),
    groups: stack.groupsList(),
    // Ancre informative pour une fusion future (mur n°6) : la boîte de l'encre
    // VISIBLE, la même que `F` et que « Tout le dessin ».
    bbox: bboxEncreVisible(),
    // Repères spatiaux (7.5) : leurs coordonnées vivent dans le référentiel que
    // le manifeste décrit déjà — rien de plus à écrire pour qu'elles survivent
    // à l'aller-retour (décision A, point 2).
    bookmarks: etatReperes(),
    /**
     * GUIDES (8.1) — champ OPTIONNEL, et ABSENT du fichier tant qu'aucun guide
     * n'est allumé : un document sans guide sort exactement l'octet près comme
     * avant la tranche (prouvé au banc, 1 874 octets des deux côtés). Ses
     * coordonnées vivent dans le référentiel que le manifeste décrit déjà.
     */
    guides: guidesEnregistrement(),
    /**
     * TEXTE (8.7) — champ OPTIONNEL et ABSENT tant que les réglages sont ceux
     * de l'usine : un document qui n'a jamais reçu de texte sort à l'octet près
     * comme avant la tranche. Ce sont des RÉGLAGES, pas du contenu — le contenu,
     * lui, est déjà dans `strokes` (c'est toute la décision E).
     */
    texte: texteEnregistrement(),
    strokes: vivants.map((s) => ({
      order: s.order,
      layerId: s.layerId,
      nd: s.nd, // le NŒUD (T3) — absent ⇒ racine, comme sur le disque
      groupId: s.groupId,
      erase: s.erase,
      alock: s.alphaLocked,
      objLock: s.locked,
      ox: s.originX,
      oy: s.originY,
      drawZoom: s.drawZoom,
      brush: s.brush,
      color: s.color,
      alpha: s.alpha,
      locked: s.thicknessLocked,
      points: s.points,
    })),
  }
}

/**
 * REMPLACE le document courant par celui d'un fichier (T3, sémantique v1 de la
 * décision C). L'appelant a déjà validé le fichier ET pris la copie de sécurité :
 * ici, on ne peut plus échouer à moitié.
 *
 * « Remplacer » et pas « fusionner », et ce n'est pas une facilité : fusionner
 * imposerait de re-normaliser les coordonnées (les deux documents ne partagent
 * aucune origine flottante, mur n°6) ET de remapper ids, `layerId` et `order` —
 * les leçons n°36 et n°38 réunies dans une seule opération, sur les données
 * réelles de l'utilisateur.
 *
 * RIEN À RE-NORMALISER ICI, et c'est une propriété, pas un oubli : si les
 * coordonnées du fichier sont trop grandes, `camera.rebaseIfNeeded` s'en occupe
 * à la frame suivante — il décale traits, index, chunks et tuiles du même
 * offset, ce qu'aucun code d'import ne saurait mieux faire. L'invariant du
 * moteur couvre déjà le cas ; le dupliquer serait une seconde vérité.
 */
/**
 * VIDE le document EN MÉMOIRE et rend les ids qu'il occupait (T3, partagé avec
 * la bascule de la T4 — les deux ont exactement le même moteur à démonter, et
 * un second teardown divergerait au premier correctif appliqué à l'autre).
 *
 * Ne touche NI la base, NI les calques : `restoreAll` s'en charge juste après,
 * et il a besoin d'un `strokes[]` déjà vide pour recompter l'encre.
 */
function viderDocument(): number[] {
  /**
   * L'AJUSTEMENT EN COURS D'ABORD (9.1), avant même la sélection : sa cible est
   * une liste d'INDEX de `strokes[]` figée à son ouverture. Après remplacement,
   * ces index désignent d'autres traits — la passe d'aperçu irait recolorer, à
   * chaque frame, l'encre du document qui arrive, et « Appliquer » persisterait
   * la corruption. Exactement le raisonnement de `history.clear()` trois lignes
   * plus bas, et la même famille que `fitMemo` et `regionExport` : un mémo qui
   * survit à son sujet affirme un état faux (leçon n°51).
   *
   * `false` = on ANNULE : la passe rend leurs couleurs de base aux traits qu'on
   * quitte, tant qu'ils sont encore là. C'est le bon ordre — un document qu'on
   * abandonne doit partir avec ses vraies couleurs, pas avec un aperçu.
   */
  fermerAjust(false)
  // Le geste et la sélection ensuite : `clearSelection` referme aussi les
  // découpes EN ATTENTE et leurs meshes d'aperçu, qui pointent des traits
  // qu'on est sur le point de faire disparaître.
  clearSelection()
  // Chaque op d'historique désigne des traits par leur INDEX dans `strokes[]`.
  // Après remplacement ces indices désignent d'autres traits : un ⌘Z hérité
  // irait mordre une encre qui n'a rien à voir.
  history.clear()
  // Les loupes AVANT le démontage : elles portent une ancre et une place sous le
  // plafond, et les deux parlent d'un document qui n'existe plus.
  retirerLoupes()
  for (const s of strokes) unmountStroke(s)
  const anciensIds = strokes.map((s) => s.id)
  strokes.length = 0
  mounted = []
  mountQueue.length = 0
  // Remise à neuf du document : TOUS les index partent, et la table des nœuds
  // avec — un index de nœud survivant rangerait les traits du fichier importé
  // dans le repère de l'ancien document.
  for (const ix of tousLesIndex()) ix.clear()
  indexParNoeud.clear()
  tiles.clear()
  nextOrder = 0
  // Le mémo de cadrage parle d'un document qui n'existe plus.
  fitMemo = null
  /**
   * LA RÉGION D'EXPORT AUSSI (7.8, relevé par la garde). Un rectangle MONDE du
   * document qu'on quitte n'a aucun sens dans celui qui arrive — et il est pire
   * qu'inutile : les deux documents ont des origines flottantes indépendantes,
   * donc le rectangle ne désigne même pas « le même endroit », il en désigne un
   * arbitraire. Sans cette ligne, le panneau continuait d'offrir le cadre
   * « Région » sur un rectangle que personne n'avait tracé pour ce document, et
   * l'export en sortait une image de ce qui traînait là, sans un mot.
   *
   * C'est la leçon n°51 — un mémo qui survit à son sujet affirme un état faux —
   * et `fitMemo`, juste au-dessus, prouve que la catégorie était connue : la
   * région est simplement arrivée par une autre tranche.
   */
  regionExport = null
  // L'image de RÉFÉRENCE aussi (7.9) : posée sur le dessin qu'on quitte, elle
  // n'a rien à faire sur celui qui arrive — et ses coordonnées y désigneraient
  // un endroit arbitraire (origines flottantes indépendantes). Même siège que
  // la région, pour la même raison : il couvre la bascule ET l'import `.encre`.
  oublierReference()
  // LES GUIDES AUSSI (8.1) : l'axe est un rectangle monde de plus, et le
  // raisonnement de la région vaut mot pour mot — les deux documents ont des
  // origines flottantes indépendantes, donc l'axe de A ne désigne même pas « le
  // même endroit » chez B, il en désigne un arbitraire. Même siège, pour la même
  // raison : il couvre la bascule ET l'import `.encre`.
  oublierGuides()
  // LE TEXTE AUSSI (8.7), et pour les deux raisons à la fois : une composition
  // ouverte tient des coordonnées MONDE du document qu'on quitte (elles ne
  // désignent rien chez celui qui arrive), et ses réglages de style sont
  // per-document comme ceux du guide. Même siège, il couvre la bascule ET
  // l'import `.encre`.
  oublierTexte()
  return anciensIds
}

function remplacerDocument(doc: EncreDoc): { traits: number; calques: number } {
  const anciensIds = viderDocument()
  // Calques AVANT les traits : `restoreAll` détruit les champs de chunks, les
  // recrée, et recompte l'encre depuis `strokes[]` — qu'on vient de vider.
  stack.restoreAll(doc.manifeste.layers)
  stack.loadGroups(doc.manifeste.groups)
  const bg = doc.manifeste.background
  stack.setBackground(bg.color)
  stack.setBackgroundVisible(bg.visible)
  app.renderer.background.color = stack.background.color
  tiles.setBackground(stack.background.color)
  for (const t of doc.strokes) {
    const layerId = stack.has(t.layerId) ? t.layerId : stack.bottomId()
    // `slice()` : les points du fichier sont des VUES sur le tampon décompressé.
    // Les garder retiendrait tout le fichier en mémoire pour la session.
    const rec = addStroke(
      t.points.slice(), t.ox, t.oy, t.drawZoom, t.brush, t.color, t.locked,
      t.alpha, layerId, ndRestaure(t.nd), t.erase, t.alock, t.order,
    )
    if (t.groupId !== undefined) {
      rec.groupId = t.groupId
      if (t.groupId >= nextGroupId) nextGroupId = t.groupId + 1
    }
    if (t.objLock === true) rec.locked = true
    if (t.alock) stack.notifyLockedContent()
    if (t.erase) stack.notifyEraseContent()
  }
  // Les `order` ne se recompactent PAS (le contrat du moteur-ordre) et le
  // compteur ne redescend jamais : `lireEncre` a déjà relevé le maximum lu.
  nextOrder = Math.max(nextOrder, doc.manifeste.nextOrder)
  /**
   * LA TABLE DES NŒUDS DU FICHIER — chargée AVANT les traits (ils la lisent),
   * et la table courante VIDÉE d'abord : un import REMPLACE le document, et une
   * table survivante rangerait l'encre du fichier dans le repère de l'ancien
   * dessin. Relecture défensive : une entrée illisible est comptée et dite, le
   * reste du fichier se charge.
   */
  camera.table.vider()
  ndInconnus = 0
  const refusesFichier = camera.table.charger(doc.manifeste.noeuds ?? [])
  if (refusesFichier > 0) {
    console.warn(`[encre] nœuds du fichier : ${refusesFichier} entrée(s) illisible(s) ignorée(s)`)
  }
  // Repères du fichier (7.5) — champ optionnel : absent, la liste se vide, ce
  // qui est correct pour un REMPLACEMENT (on n'hérite pas des repères du
  // document qu'on abandonne, ils désignent un autre dessin).
  for (const a of chargerReperes(doc.manifeste.bookmarks ?? null)) {
    doc.avertissements.push(`repères : ${a}`)
  }
  persist.markBookmarks(etatReperes())
  // Guides du fichier (8.1) — même contrat que les repères : champ optionnel,
  // absent = pas de guide, ce qui est correct pour un REMPLACEMENT (on n'hérite
  // pas de l'axe du document qu'on abandonne).
  for (const a of chargerGuides(doc.manifeste.guides ?? null)) doc.avertissements.push(a)
  persist.markGuides(guidesEnregistrement())
  // Réglages de TEXTE du fichier (8.7) — même contrat, troisième application.
  for (const a of chargerTexte(doc.manifeste.texte ?? null)) doc.avertissements.push(a)
  persist.markTexte(texteEnregistrement())
  /**
   * TAILLE DU MOTIF DE GRAIN (8.9) — même contrat, quatrième application, avec
   * UNE RÉSERVE À DIRE : le format `.encre` ne porte PAS encore ce réglage (il
   * n'est ni dans `EncreManifeste`, ni dans `CONNUS`, ni écrit par
   * `planifierEncre`). La source est donc `null` en dur, et non
   * `doc.manifeste.grain` — remplacer un document par un fichier importé remet
   * le grain à l'usine, ce qui est le bon comportement pour un REMPLACEMENT mais
   * perd la taille du document exporté. Le jour où le format la portera, seule
   * cette ligne change ; le `markGrain` en dessous, lui, est déjà juste.
   */
  for (const a of chargerGrainTaille(null)) doc.avertissements.push(a)
  persist.markGrain(grainEnregistrement())
  const c = doc.manifeste.camera
  camera.setAngle(c.angle)
  camera.x = camera.tx = c.x
  camera.y = camera.ty = c.y
  camera.zoom = camera.tzoom = c.zoom
  camera.stopGlide()
  camera.dirty = true
  // La BASE porte encore l'ancien document : `compact` réécrit les N nouveaux
  // sous 0..N−1 et supprime les clefs au-delà — le seul chemin qui garantit
  // qu'aucune ancienne clef ne survit sous un id désormais occupé (leçon n°36).
  persist.compact(strokes.length, anciensIds)
  persist.markLayers(stack.layers())
  persist.markGroups(stack.groupsList())
  persist.markBackground({ ...stack.background })
  persist.markCamera({ x: camera.tx, y: camera.ty, zoom: camera.tzoom })
  stack.touchAll()
  return { traits: strokes.length, calques: stack.count() }
}

/** Dernière copie de sécurité prise avant un remplacement — gardée pour le banc
 * et pour un éventuel « rendez-la-moi » : le filet doit être observable. */
let derniereCopie: { nom: string; octets: Uint8Array } | null = null

function telechargerOctets(octets: Uint8Array, nom: string): void {
  const url = URL.createObjectURL(new Blob([octets as BlobPart], { type: 'application/gzip' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  a.click()
  // Révocation DIFFÉRÉE : certains navigateurs lisent l'URL après le clic.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** ÉCRITURE (T2). `telecharger: false` sert le banc et la copie de sécurité. */
async function exporterEncre(telecharger = true): Promise<{
  ok: boolean
  refus: string | null
  nom: string | null
  octets: number
  traits: number
  ms: number
}> {
  const t0 = performance.now()
  if (gestureActive()) {
    const m = "Terminez le geste avant d'exporter le document"
    toast(m)
    return { ok: false, refus: m, nom: null, octets: 0, traits: 0, ms: 0 }
  }
  const src = documentPourEncre()
  const octets = await ecrireEncre(src)
  const nom = nomFichierEncre()
  if (telecharger) {
    telechargerOctets(octets, nom)
    toast(`${nom} — ${nTraits(src.strokes.length)}, ${(octets.length / 1048576).toFixed(2).replace('.', ',')} Mo`)
  }
  derniersOctets = octets
  return {
    ok: true, refus: null, nom, octets: octets.length,
    traits: src.strokes.length, ms: +(performance.now() - t0).toFixed(1),
  }
}
/** Dernier fichier écrit — le banc le relit sans passer par le disque. */
let derniersOctets: Uint8Array | null = null

/** Base64 par TRANCHES : `String.fromCharCode(...u8)` sur un fichier de
 * plusieurs mégaoctets dépasse la limite d'arguments et jette. Fenêtres de
 * bancs uniquement — rien dans l'interface ne les appelle. */
function base64Octets(u8: Uint8Array): string {
  let s = ''
  const PAS = 0x8000
  for (let i = 0; i < u8.length; i += PAS) {
    s += String.fromCharCode(...u8.subarray(i, i + PAS))
  }
  return btoa(s)
}

function octetsBase64(b64: string): Uint8Array {
  const bin = atob(b64)
  const u = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
  return u
}

/**
 * LECTURE (T3). L'ordre des étapes EST la garantie : on valide d'abord, on
 * sauvegarde ensuite, on remplace en dernier. Un fichier refusé n'a donc touché
 * à rien — et ça se prouve, plutôt que de se promettre.
 */
async function importerEncre(source: ArrayBuffer | Uint8Array): Promise<{
  ok: boolean
  refus: string | null
  cause: string | null
  traits: number
  calques: number
  avertissements: string[]
  copie: string | null
  ms: number
}> {
  const t0 = performance.now()
  const echec = (refus: string, cause: string | null = null): ReturnType<typeof rien> => {
    toast(refus)
    return { ok: false, refus, cause, traits: 0, calques: 0, avertissements: [], copie: null, ms: +(performance.now() - t0).toFixed(1) }
  }
  const rien = (): {
    ok: boolean; refus: string | null; cause: string | null; traits: number
    calques: number; avertissements: string[]; copie: string | null; ms: number
  } => ({ ok: false, refus: null, cause: null, traits: 0, calques: 0, avertissements: [], copie: null, ms: 0 })
  if (gestureActive()) return echec("Terminez le geste avant d'importer un document")
  let doc: EncreDoc
  try {
    doc = await lireEncre(source)
  } catch (err) {
    // Chaque cause a SON message (`EncreErreur.cause_`) : « illisible » ne dit
    // pas s'il faut changer de fichier ou mettre l'application à jour.
    const e = err instanceof EncreErreur ? err : null
    return echec(
      e ? `Import refusé — ${e.message}` : `Import refusé — fichier illisible (${String(err)})`,
      e ? e.cause_ : 'inconnue',
    )
  }
  // Le geste a pu commencer PENDANT la décompression (elle est asynchrone).
  if (gestureActive()) return echec("Terminez le geste avant d'importer un document")
  // LE FILET S'APPLIQUE À LUI-MÊME : la copie part AVANT le remplacement, et
  // seulement une fois le fichier entrant validé — sauvegarder pour un import
  // qui va échouer ne ferait qu'ajouter du bruit.
  let copie: string | null = null
  if (strokes.some((s) => !s.deleted)) {
    // Le SEUL refus qui était muet : si l'écriture de la copie jette (mémoire,
    // `Blob` refusé, `CompressionStream` indisponible), la sûreté tenait — le
    // `throw` précède `remplacerDocument`, donc rien n'était remplacé — mais
    // l'utilisateur ne voyait RIEN : ni import, ni message. Un échec
    // indiscernable d'un succès est un bug quel que soit l'état du code
    // (leçon n°64). On l'annonce, et on annule pour la raison qui compte : sans
    // filet, on ne touche pas au document.
    try {
      const octets = await ecrireEncre(documentPourEncre())
      copie = nomFichierEncre('encre-sauvegarde')
      derniereCopie = { nom: copie, octets }
      telechargerOctets(octets, copie)
    } catch (err) {
      return echec(
        `La copie de sécurité a échoué — import annulé, votre document est intact (${err instanceof Error ? err.message : String(err)})`,
        'copie',
      )
    }
  }
  const bilan = remplacerDocument(doc)
  for (const a of doc.avertissements) console.warn(`[encre] import : ${a}`)
  toast(
    `Document importé — ${nTraits(bilan.traits)}, ${bilan.calques} calque${bilan.calques > 1 ? 's' : ''}` +
      (copie ? ` (copie de sécurité : ${copie})` : '') +
      (doc.avertissements.length > 0 ? ` — ${doc.avertissements.length} avertissement(s), voir la console` : ''),
  )
  return {
    ok: true, refus: null, cause: null, traits: bilan.traits, calques: bilan.calques,
    avertissements: doc.avertissements, copie, ms: +(performance.now() - t0).toFixed(1),
  }
}

{
  const btnExp = document.getElementById('exp-encre') as HTMLButtonElement | null
  const btnImp = document.getElementById('exp-import') as HTMLButtonElement | null
  const fichier = document.getElementById('exp-fichier') as HTMLInputElement | null
  const zone = document.getElementById('actions') as HTMLDivElement | null
  if (!btnExp || !btnImp || !fichier || !zone) {
    console.warn('[encre] Document (.encre) : contrôle absent du DOM')
  }
  /**
   * UN SEUL point d'entrée pour les deux gestes d'ouverture (le sélecteur et le
   * dépôt), parce qu'un `.catch` oublié sur l'un des deux serait un échec MUET :
   * la lecture d'un fichier peut jeter avant même d'atteindre nos gardes
   * (fichier disparu entre le choix et la lecture, permission refusée, disque).
   * Sans lui, l'utilisateur voyait un panneau qui ne répondait pas.
   */
  const ouvrirFichier = (f: File): void => {
    f.arrayBuffer()
      .then((b) => importerEncre(b))
      .catch((err: unknown) => {
        toast(`Lecture du fichier impossible — ${err instanceof Error ? err.message : String(err)}`)
      })
  }
  btnExp?.addEventListener('click', () => {
    exporterEncre().catch((err: unknown) => {
      toast(`Export du document impossible — ${err instanceof Error ? err.message : String(err)}`)
    })
  })
  btnImp?.addEventListener('click', () => fichier?.click())
  fichier?.addEventListener('change', () => {
    const f = fichier.files?.[0]
    if (f) ouvrirFichier(f)
    fichier.value = '' // ré-importer le MÊME fichier doit re-déclencher `change`
  })
  // Dépôt sur le PANNEAU, jamais sur le canvas : le canvas est à l'encre, et un
  // fichier lâché dessus pendant un tracé serait le pire endroit possible pour
  // demander « veux-tu remplacer ton document ? ».
  zone?.addEventListener('dragover', (e) => {
    e.preventDefault()
    zone.classList.add('depot')
  })
  zone?.addEventListener('dragleave', () => zone.classList.remove('depot'))
  zone?.addEventListener('drop', (e) => {
    e.preventDefault()
    zone.classList.remove('depot')
    const f = e.dataTransfer?.files?.[0]
    if (f) ouvrirFichier(f)
  })
}

// ——————————— GALERIE MULTI-DOCUMENT (vague 7, T4) ———————————

/**
 * LA BASCULE, côté moteur. La Galerie décide QUEL document ouvrir ; ce qui suit
 * est la seule chose qu'elle ne sait pas faire — vider, fermer, rouvrir,
 * recharger — et c'est la partie qui peut coûter du travail à l'utilisateur.
 *
 * L'ORDRE EST LA GARANTIE, et il se lit en une phrase : on ne démonte le
 * document courant qu'APRÈS que la nouvelle base a répondu. Si l'ouverture
 * échoue, la précédente est rouverte et le document en mémoire n'a pas bougé
 * d'un trait — on ne perd pas A parce que B n'a pas voulu s'ouvrir.
 *
 * `flushNow` AVANT `close` : l'écriture est débouncée de 800 ms, donc les
 * dernières millisecondes de dessin vivent encore dans un minuteur que la
 * fermeture rendrait inatteignable. C'est LE piège de la tranche, et c'est
 * exactement la forme de la leçon n°36 (une perte silencieuse à la frontière
 * mémoire/disque).
 */
async function changerBaseDocument(base: string): Promise<{
  ok: boolean
  erreur: string | null
  traits: number
  calques: number
}> {
  const precedente = persist.base
  if (base === precedente) return { ok: true, erreur: null, traits: strokes.length, calques: stack.count() }
  // La caméra fait partie du document : sans cette marque, la pose courante ne
  // serait enregistrée que si elle avait bougé depuis moins de 800 ms.
  persist.markCamera({ x: camera.tx, y: camera.ty, zoom: camera.tzoom })
  await persist.flushNow()
  persist.close()
  let data: Awaited<ReturnType<Persistence['init']>>
  try {
    data = await persist.init(base)
  } catch (err) {
    // La nouvelle base n'a pas voulu : on rouvre l'ancienne et on n'a rien
    // démonté. Si MÊME ça échoue, la persistance est morte pour la session et il
    // faut le dire fort — dessiner sans enregistrer, en silence, serait pire que
    // tout ce que cette tranche essaie d'éviter.
    try {
      await persist.init(precedente)
    } catch (err2) {
      persist.enabled = false
      console.warn('[encre] base précédente irrécupérable', err2)
      // Le message de retour disait déjà « recharge la page », mais il partait
      // dans un toast de 2,4 secondes — pour un état qui dure toute la session.
      suspendreSauvegarde('la base du document ne s’ouvre plus')
      return {
        ok: false,
        erreur: `${err instanceof Error ? err.message : String(err)} — et la base précédente n'a pas pu être rouverte : l'enregistrement est SUSPENDU, recharge la page`,
        traits: strokes.length,
        calques: stack.count(),
      }
    }
    return {
      ok: false,
      erreur: err instanceof Error ? err.message : String(err),
      traits: strokes.length,
      calques: stack.count(),
    }
  }
  viderDocument()
  appliquerBase(data, true)
  // 🏠 Session appartient au DOCUMENT, pas à l'onglet : changer de document
  // rouvre une session. Sans cette ligne, le repère prédéfini ramènerait à la
  // vue d'un dessin qu'on a quitté (7.5).
  noterSession({ x: camera.tx, y: camera.ty, zoom: camera.tzoom, angle: camera.angle })
  rafraichirReperes()
  // Le panneau des calques est déjà installé, lui : `restoreAll` le prévient
  // (`stack.onChange`), mais `loadGroups` ne prévient personne et les traits
  // arrivent après. Un rafraîchissement explicite ici vaut mieux qu'une
  // dépendance à l'ordre des notifications — un panneau qui montre la pile du
  // document précédent serait un indicateur qui ment (règle UX de Reda).
  panel.refresh()
  return { ok: true, erreur: null, traits: strokes.length, calques: stack.count() }
}

/**
 * La Galerie n'existe que si la persistance existe : sans base, « des
 * documents » n'a pas de sens. `persist.enabled` porte déjà les deux cas où
 * elle n'existe pas (mode banc `?seed=`, IndexedDB indisponible) — on ne
 * réinvente pas la condition, on l'utilise, et le bouton dit LAQUELLE
 * s'applique plutôt que de rester gris sans raison.
 */
if (persist.enabled) {
  installGalerie({
    gesteActif: gestureActive,
    changerBase: changerBaseDocument,
    viderEcritures: () => persist.flushNow(),
    /**
     * LE FILET, gardé EN MÉMOIRE (divergence assumée avec la doctrine 7.3, cf.
     * l'en-tête de `galerie.ts`) : une bascule est une navigation interne, le
     * document quitté reste dans sa base, à un clic. Déverser un fichier dans
     * les Téléchargements à chaque changement de document serait du bruit.
     * `__encre.encreCopie()` la rend : le filet est observable.
     */
    copieSecurite: async () => {
      if (!strokes.some((s) => !s.deleted)) return null
      const octets = await ecrireEncre(documentPourEncre())
      const nom = nomFichierEncre('encre-avant-bascule')
      derniereCopie = { nom, octets }
      return nom
    },
    vignette: (cote) => exporteur.vignette(cote),
    derniereEcriture: () => persist.lastWriteAt,
    // Vérité DOCUMENT, jamais le champ de chunks (leçon n°48).
    traits: () => strokes.filter((s) => !s.deleted).length,
    toast,
    fermerPopovers: () => togglePopover(null, false),
  })
} else {
  galerieIndisponible(
    new URLSearchParams(location.search).has('seed')
      ? 'mode banc (?seed=), la persistance est coupée'
      : "la persistance locale n'est pas disponible dans ce navigateur",
  )
}

// ——————————— RÉGION D'EXPORT (vague 7, T8) ———————————

/**
 * Le rectangle tiré à l'écran devient un rectangle MONDE. La conversion se fait
 * ICI et une seule fois, au moment de valider : le sélecteur ne connaît que des
 * pixels d'écran, et le reste du programme ne connaît que le monde.
 *
 * Les quatre coins passent par `screenToWorld`, puis on prend leur AABB. Sous
 * canevas TOURNÉ, un rectangle d'écran est un quadrilatère penché en monde :
 * son AABB est donc plus grande que lui, et l'image contiendra un peu plus que
 * ce que le voile montrait. C'est nommé au dossier plutôt que corrigé — cadrer
 * une région penchée demanderait de faire tourner la page exportée, ce qui est
 * une autre décision que celle de cette tranche.
 */
installRegion({
  gesteActif: gestureActive,
  valider: (r) => {
    const coins: Array<[number, number]> = [
      camera.screenToWorld(r.x, r.y),
      camera.screenToWorld(r.x + r.w, r.y),
      camera.screenToWorld(r.x, r.y + r.h),
      camera.screenToWorld(r.x + r.w, r.y + r.h),
    ]
    const xs = coins.map((c) => c[0])
    const ys = coins.map((c) => c[1])
    regionExport = {
      x0: Math.min(...xs), y0: Math.min(...ys),
      x1: Math.max(...xs), y1: Math.max(...ys),
    }
    // Le panneau doit rouvrir sur le bon devis : la région vient de changer, et
    // sa ligne de lecture est calculée à l'ouverture.
    majLectureExport()
    toast(
      `Région retenue — ${nb2(regionExport.x1 - regionExport.x0)} × ${nb2(regionExport.y1 - regionExport.y0)} unités de dessin`,
    )
  },
  toast,
})

/** Arrondi de lecture pour les tailles annoncées à l'utilisateur. */
function nb2(v: number): string {
  return Math.round(v).toLocaleString('fr-FR')
}

// ——————————— AJUSTEMENTS (vague 9, T1) ———————————

/** Les tableaux vides que la voie R rend à la place d'une récolte. Une
 * constante partagée : ils ne sont jamais écrits, seulement parcourus (et par
 * personne, sur ce chemin). */
const VIDE_IDS = new Uint32Array(0)

/**
 * `persist.traitsEcrits` et `tiles.cuissons` à l'ouverture du dernier
 * ajustement — les deux signaux qui distinguent « rien n'a mémorisé une couleur
 * d'aperçu » de « quelque chose a pu en mémoriser une » (cf. `ferme` plus bas).
 * Deux compteurs comparés, pas deux listes de causes à tenir à jour.
 */
let ajustEcrits = -1
/** Le masque du calque À L'OUVERTURE d'un ajustement (T9) — le `base` du
 * masque. C'est à lui que l'engagement se compare pour savoir s'il doit joindre
 * un pas de masque au pas de valeurs. */
let ajustMasqueBase: { traits: MasqueTrait[]; inverse: boolean } | null = null
/** L'engagement a-t-il DÉJÀ soldé le masque ? `fxEngager` le fait quand une
 * valeur a bougé (il réunit les deux dans un `batch`), mais il n'est appelé
 * QU'À cette condition : sans ce drapeau, peindre un masque sans toucher au
 * rayon sortait par le toast « réglage inchangé » en laissant la peinture dans
 * le document, sans pas d'annulation. Remis à faux au même endroit que
 * `ajustMasqueBase` — un seul point de solde (`ferme`). */
let ajustMasquePousse = false
let ajustCuissons = -1

/**
 * Mémo `0xrrggbb → '#rrggbb'`. `StrokeRec.color` est une CHAÎNE et le restera
 * (c'est ce que lisent les deux sites de cuisson, les textures de mesh, le SVG
 * et le disque) ; l'ajustement, lui, travaille en entiers. Un document a
 * beaucoup de traits et peu d'encres : ce mémo est ce qui rend le coût de la
 * conversion indépendant du nombre de traits.
 *
 * Il est SEMÉ par `cible` avec les chaînes RÉELLES du document, si bien qu'un
 * retour au neutre réécrit sur chaque trait la chaîne qu'il portait déjà — pas
 * une reconstruction équivalente. Même doctrine que le re-swap de la 3E : on
 * rend ce qu'on a pris, on ne le refabrique pas.
 */
const hexParEntier = new Map<number, string>()
function hexDeRgb(v: number): string {
  const memo = hexParEntier.get(v)
  if (memo !== undefined) return memo
  const out = '#' + v.toString(16).padStart(6, '0')
  hexParEntier.set(v, out)
  return out
}

/** Tampons du LOT de recoloration — alloués une fois, agrandis au besoin.
 * `peindreCouleurs` est appelée jusqu'à une fois par frame pendant un aperçu :
 * deux tableaux neufs par frame sur 100 000 traits, ce serait 800 Ko de déchet
 * par frame. */
let recolorIds = new Uint32Array(0)
let recolorPk = new Uint32Array(0)

/**
 * LE SEUL ÉCRIVAIN de la couleur d'un lot de traits déjà cuits (vague 9, T1).
 *
 * Trois appelants, un seul chemin : l'aperçu budgété (`engage = false`),
 * l'engagement d'un ajustement et l'annulation/rétablissement de son pas
 * d'historique (`engage = true`). Deux implémentations de « repeindre N
 * traits » auraient été deux façons de le faire à moitié — c'est exactement la
 * classe de la leçon n°66.
 *
 * `rgb[i]` est la couleur de DOCUMENT de `ids[i]` (`0xrrggbb`). Ce qui est écrit :
 *
 * - `s.color`, la vérité que TOUS les chemins de rendu relisent — cuisson et
 *   recuisson de LOD comprises. Sans elle, l'aperçu se déferait au premier
 *   changement de zoom ;
 * - `s.selTint`, RE-DÉRIVÉE de la nouvelle couleur quand le trait est
 *   sélectionné : la teinte n'est pas une seconde couleur de document, c'est une
 *   fonction de la première (`selectionTint`) ;
 * - le tampon de couleur du chunk, par LOT — un téléversement par chunk touché
 *   (mur n°1 du plan : un appel unitaire par trait ferait ~3,2 Go de
 *   téléversement sur 100 000 traits) ;
 * - la texture du mesh individuel quand le trait en a un (épaisseur
 *   verrouillée, aperçu de découpe, `?legacy=1`).
 *
 * Ce qui n'est écrit QUE si `engage` (arbitrage 5 — un aperçu qui salit le
 * document a déjà engagé) : l'invalidation des tuiles, sur la bbox d'UNION et
 * non une par trait ; la persistance, marquée en lot puis programmée UNE fois ;
 * la vignette du calque.
 */
function peindreCouleurs(
  layerId: number,
  ids: Uint32Array,
  rgb: Uint32Array,
  n: number,
  engage: boolean,
): void {
  if (recolorIds.length < n) {
    recolorIds = new Uint32Array(n)
    recolorPk = new Uint32Array(n)
  }
  let k = 0
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i < n; i++) {
    const s = strokes[ids[i]!]
    // Une bande de GOMME PIXEL ne se recolore JAMAIS (sa couleur cuite est
    // (0,0,0,0) : elle sculpte l'encre, elle n'en est pas). Elle est déjà hors
    // de la cible, ce test couvre l'annulation d'un pas ancien.
    if (s === undefined || s.erase) continue
    const hex = hexDeRgb(rgb[i]!)
    s.color = hex
    if (s.selTint !== null) s.selTint = selectionTint(hex)
    if (s.mesh) appliquerEncreMesh(s.mesh, s.selTint ?? hex, s.brush.grain ?? 0)
    // Le lot est celui d'un (CALQUE, NŒUD) : `recolorBatch` écrit dans UN champ,
    // et deux nœuds n'en partagent pas. Un trait d'un autre nœud tombe donc dans
    // l'échappatoire unitaire ci-dessous, qui, elle, sait où l'envoyer. À la
    // racine — c'est-à-dire partout aujourd'hui — le test est vrai et le lot est
    // exactement celui d'avant.
    if (s.layerId === layerId && (s.nd ?? 0) === 0) {
      recolorIds[k] = s.id
      recolorPk[k] = s.selTint === null ? packRgb(rgb[i]!, s.alpha) : packColor(s.selTint, s.alpha)
      k++
    } else if (useChunks) {
      // Échappatoire : un trait qui a changé de calque depuis l'ajustement
      // (annulation tardive, après une fusion). Un appel unitaire plutôt qu'un
      // second lot — le cas est rare et le chemin doit rester juste, pas rapide.
      stack.fieldFor(s.layerId, s.nd ?? 0).recolor(s.id, s.selTint ?? hex, s.alpha)
    }
    if (engage) {
      if (s.wx0 < x0) x0 = s.wx0
      if (s.wy0 < y0) y0 = s.wy0
      if (s.wx1 > x1) x1 = s.wx1
      if (s.wy1 > y1) y1 = s.wy1
      persist.markDirtyQuiet(s.id)
    }
  }
  if (useChunks && k > 0) stack.fieldFor(layerId, 0).recolorBatch(recolorIds, recolorPk, k)
  if (!engage) return
  // Une SEULE invalidation, sur l'union : `tiles.invalidate` parcourt toutes les
  // tuiles ET abandonne le job de cuisson à chaque appel — par trait, ce serait
  // O(traits × tuiles) et une cuisson qui ne finit jamais (mur n°1).
  if (x0 <= x1) tiles.invalidate(x0, y0, x1, y1)
  persist.schedulePending()
  stack.touch(layerId)
  camera.dirty = true
}

/**
 * LE SEUL ÉCRIVAIN DU MASQUE avec son pas d'annulation (T9).
 *
 * Il capture l'état AVANT par COPIE — jamais la référence vivante : `setMasque`
 * remplace le tableau, mais les objets de trait qu'il recopie sont neufs, et un
 * jour où quelqu'un muterait un trait en place l'historique se réécrirait. La
 * copie ici coûte quelques dizaines de points et ferme la question (invariant
 * jumeau de celui écrit à `fxEngager`).
 */
/** Le masque d'un calque, copié — jamais la référence vivante (l'historique
 * aliase, invariant jumeau de celui de `fxEngager`). */
function instantaneMasque(id: number): { traits: MasqueTrait[]; inverse: boolean } | null {
  const t = stack.masqueDe(id)
  if (t.length === 0) return null
  return {
    traits: t.map((x) => ({ ...x, pts: [...x.pts] })),
    inverse: stack.layers().find((l) => l.id === id)?.fxMasqueInverse === true,
  }
}

/**
 * Les deux masques sont-ils le même ? Comparaison par SIGNATURE — LA MÊME
 * FONCTION que celle de la fusion, et non la même formule recopiée.
 *
 * La version d'origine invoquait la leçon n°66 dans son commentaire tout en la
 * commettant deux lignes plus bas : le calcul était dupliqué mot pour mot
 * depuis `LayerStack.masqueSignature`. Il vit maintenant dans `fx.ts`, avec le
 * type qu'il décrit, et les deux appelants — un refus de fusion, un pas
 * d'annulation — ne peuvent plus diverger.
 */
function memeMasque(
  a: { traits: MasqueTrait[]; inverse: boolean } | null,
  b: { traits: MasqueTrait[]; inverse: boolean } | null,
): boolean {
  return signatureMasque(a) === signatureMasque(b)
}

function poserMasque(
  id: number,
  traits: Array<{ pts: number[]; r: number; retrait?: boolean }> | null,
  inverse?: boolean,
): void {
  const avant = stack.masqueDe(id)
  const from = avant.length === 0 ? null : {
    traits: avant.map((t) => ({ ...t, pts: [...t.pts] })),
    inverse: stack.layers().find((l) => l.id === id)?.fxMasqueInverse === true,
  }
  stack.setMasque(id, traits, inverse)
  const apres = stack.masqueDe(id)
  const to = apres.length === 0 ? null : {
    traits: apres.map((t) => ({ ...t, pts: [...t.pts] })),
    inverse: stack.layers().find((l) => l.id === id)?.fxMasqueInverse === true,
  }
  /**
   * ⚠️ PENDANT UN AJUSTEMENT OUVERT, LE MASQUE NE POUSSE PAS SON PAS.
   *
   * C'est la doctrine de la coquille depuis la T1 : rien ne s'engage tant qu'on
   * n'a pas dit « Appliquer ». Un masque qui pousserait son op à chaque trait
   * ferait un pas d'annulation par trait de pinceau ET séparerait le masque des
   * valeurs qu'il module — alors que l'utilisateur a fait UN geste
   * (« applique cet effet, ici »). L'engagement les réunit en un `batch`.
   *
   * Hors mode (porte de banc, édition directe), le pas est poussé ici : le
   * masque reste annulable quand personne ne l'engage pour nous.
   */
  if (!ajustActif()) history.push({ type: 'layer-fx-masque', layerId: id, from, to })
  persist.markLayers(stack.layers())
  camera.dirty = true
}

installAjust({
  /**
   * Les raisons de ne PAS ouvrir un ajustement, en un seul endroit. Deux
   * aujourd'hui, et la seconde n'est pas décorative : `texte.ts` capte Échap en
   * phase de CAPTURE tant qu'un bloc est en composition (la touche POSE le
   * bloc), si bien que « Échap = annuler », qu'annonce la barre du mode, serait
   * FAUX — et les deux modes se tiendraient mutuellement la sortie. Un mode
   * dont la sortie affichée ne fonctionne pas est pire qu'un mode fermé.
   */
  refusDOuverture: () =>
    gestureActive()
      ? 'Termine le geste avant d’ouvrir un ajustement'
      : texteActif()
        ? 'Termine ton bloc de texte (Terminé ou Échap) avant d’ouvrir un ajustement'
        : null,
  toast,
  /**
   * LA CIBLE, prouvée sur le DOCUMENT et non sur le champ de chunks (leçon
   * n°48) : un trait pas encore monté, en zone froide ou en cours de
   * déplacement n'est dans aucun chunk, et il doit être ajusté quand même.
   *
   * Trois refus, et chacun NOMME son calque (leçon n°69 — la portée muette du
   * cutter a coûté deux sessions). Les traits VERROUILLÉS sont écartés, mais
   * comptés : « rien ne s'est passé » et « tes traits sont verrouillés » ne
   * doivent pas se ressembler.
   */
  cible: (voie): AjustCible | null => {
    const layerId = stack.activeId
    const rec = stack.active
    if (stack.isLocked(layerId)) {
      toast(`« ${rec.name} » est verrouillé — le cadenas de sa rangée le libère`)
      return null
    }
    if (!stack.effVisible(rec)) {
      toast(`« ${rec.name} » est masqué — coche sa case pour voir l’ajustement`)
      return null
    }
    /**
     * LA RÉCOLTE EST RÉSERVÉE À LA VOIE V (T8).
     *
     * La voie R ne touche AUCUN trait : elle filtre le calque composé. Elle n'a
     * donc besoin ni de la liste d'ids, ni des couleurs de base — mais elle a
     * besoin des TROIS REFUS NOMMÉS et du COMPTE de traits pour sa portée, qui
     * sont tous O(1) (le compteur d'encre est tenu aux trois points où
     * l'appartenance change).
     *
     * Mesuré avant ce découpage : ouvrir un effet raster sur 100 000 traits
     * parcourait les 100 000 traits et allouait deux tableaux de 400 Ko pour
     * que personne ne les lise. Le coût n'était pas dans une frame, mais il
     * grandissait avec le document — et un chemin qui paie pour un autre est
     * une divergence en attente.
     */
    if (voie === 'R') {
      if (stack.isEmpty(layerId)) {
        toast(`« ${rec.name} » n'a aucune encre à ajuster`)
        return null
      }
      ajustEcrits = persist.traitsEcrits
      ajustCuissons = tiles.cuissons
      ajustMasqueBase = instantaneMasque(layerId)
      return {
        layerId,
        nom: rec.name,
        ids: VIDE_IDS,
        base: VIDE_IDS,
        nbTraits: stack.inkOf(layerId),
        // Aucun trait n'est écarté : un effet de rendu les prend tous, y compris
        // les verrouillés. Dire « n verrouillés ignorés » y serait un
        // indicateur qui ment (leçon n°83).
        verrouilles: 0,
      }
    }
    const liste: number[] = []
    let verrouilles = 0
    for (const s of strokes) {
      if (s.layerId !== layerId || s.deleted || s.erase) continue
      // Un trait VERROUILLÉ ne se recolore pas (voie V) — mais il se rend, donc
      // il passe sous un effet de rendu (voie R) exactement comme les autres.
      // La portée d'un flou est le calque composé, pas une liste de traits
      // modifiables : l'écarter ici aurait fait refuser un flou à un calque
      // entièrement verrouillé, qui peut parfaitement en recevoir un.
      if (voie === 'V' && s.locked === true) {
        verrouilles++
        continue
      }
      liste.push(s.id)
    }
    if (liste.length === 0) {
      toast(
        verrouilles > 0
          ? `« ${rec.name} » : ses ${verrouilles} traits sont verrouillés — rien à ajuster`
          : `« ${rec.name} » n’a aucune encre à ajuster`,
      )
      return null
    }
    const ids = new Uint32Array(liste)
    const base = new Uint32Array(liste.length)
    for (let i = 0; i < liste.length; i++) {
      const s = strokes[liste[i]!]!
      const c = hexToRgb(s.color)
      base[i] = c === null ? 0 : (c[0] << 16) | (c[1] << 8) | c[2]
      // Semence du mémo : au neutre, chaque trait retrouvera SA chaîne, pas une
      // reconstruction équivalente. Seule la forme canonique est semée — une
      // couleur écrite autrement (majuscules, dièse absent) se canonise, ce qui
      // est le bon sens de l'écart.
      if (!hexParEntier.has(base[i]!) && /^#[0-9a-f]{6}$/.test(s.color)) {
        hexParEntier.set(base[i]!, s.color)
      }
    }
    ajustEcrits = persist.traitsEcrits
    ajustCuissons = tiles.cuissons
    ajustMasqueBase = instantaneMasque(layerId)
    return { layerId, nom: rec.name, ids, base, nbTraits: liste.length, verrouilles }
  },
  /** Une lecture de la vue par TRANCHE, pas une par trait. Les deux membres de
   * chaque comparaison sont en unités MONDE (bbox d'encre du trait contre bornes
   * monde de la fenêtre) — c'est un ORDRE DE PRIORITÉ, pas un culling : ce qui
   * est écarté ici est repeint par la seconde boucle de la passe. */
  filtreVisible: () => {
    const [vx0, vy0, vx1, vy1] = camera.viewWorldBounds()
    return (id: number): boolean => {
      const s = strokes[id]
      return s !== undefined && s.wx1 > vx0 && s.wy1 > vy0 && s.wx0 < vx1 && s.wy0 < vy1
    }
  },
  /**
   * L'HISTOGRAMME (T3), calculé sur le DOCUMENT et sans une seule lecture GPU.
   *
   * PONDÉRATION : chaque couleur pèse l'aire d'encre approximée de son trait.
   * `wSize` est le plus grand côté de sa bbox monde — donc un proxy de sa
   * LONGUEUR, pas de son aire ; à largeur de brosse comparable, longueur et aire
   * sont proportionnelles, et c'est exactement le degré de précision qu'un
   * histogramme demande. Le dire plutôt que d'écrire « aire » et laisser croire
   * à une intégration (leçon n°78 : un chiffre sans ses hypothèses est
   * invérifiable). Plancher à 1 : un trait minuscule COMPTE, il ne disparaît pas
   * de la distribution.
   *
   * O(traits) sur la cible, une fois à l'ouverture. Le readback GPU qu'un
   * histogramme « du rendu » aurait demandé est précisément ce qui calait le
   * pipeline aux vignettes (leçon n°54).
   */
  histogramme: (c) => {
    const r = new Float64Array(256)
    const v = new Float64Array(256)
    const b = new Float64Array(256)
    let max = 0
    for (let i = 0; i < c.ids.length; i++) {
      const s = strokes[c.ids[i]!]
      if (s === undefined) continue
      const poids = Math.max(1, s.wSize)
      const col = c.base[i]!
      r[(col >> 16) & 255]! += poids
      v[(col >> 8) & 255]! += poids
      b[col & 255]! += poids
    }
    for (let i = 0; i < 256; i++) {
      if (r[i]! > max) max = r[i]!
      if (v[i]! > max) max = v[i]!
      if (b[i]! > max) max = b[i]!
    }
    return { r, v, b, max }
  },
  /**
   * Le sélecteur de couleur CIBLÉ sur un point du dégradé (T4) — exactement le
   * chemin du fond de canvas (`pickFor` + ouverture du popover s'il est fermé).
   * Un second chemin de choix de couleur aurait eu sa propre idée du bandeau, de
   * la paire de comparaison et de l'aperçu pendant le glissement.
   */
  choisirCouleur: (label, poser, initial) => {
    paletteApi.pickFor(label, poser, initial)
    if (!document.getElementById('palette')!.classList.contains('ouvert')) togglePopover('palette')
  },
  /**
   * La sortie symétrique : on REFERME le popover de la palette, et c'est sa
   * fermeture qui fait le vrai travail — l'observateur de classe de `palette.ts`
   * solde le glissement en cours (`pickCommit`) PUIS retire la destination
   * (`clearTarget`). Passer par ce chemin plutôt que d'inventer un « annule le
   * ciblage » : l'ordre solde-puis-démonte y est déjà écrit, et il n'est pas
   * intuitif — l'inverse enverrait la couleur du point dans la BROSSE.
   */
  congedierCouleur: () => {
    if (document.getElementById('palette')!.classList.contains('ouvert')) togglePopover('palette')
  },
  peindre: (layerId, ids, rgb, n) => peindreCouleurs(layerId, ids, rgb, n, false),
  /**
   * LES TROIS PORTES DE LA VOIE R (T5) — le pendant exact de `cible().base`,
   * `peindre` et `engager`, pour un effet qui ne s'écrit dans aucun trait.
   *
   * `fxLire` : ce que le calque PORTE. Un ajustement raster s'ouvre donc sur le
   * réglage en place, et « Réinitialiser » (retour à zéro) veut dire « retire
   * l'effet ».
   */
  ecranDe: (wx, wy) => [camera.worldToScreenX(wx, wy), camera.worldToScreenY(wx, wy)],
  mondeDe: (sx, sy) => camera.screenToWorld(sx, sy),
  /**
   * COMBIEN D'UNITÉS MONDE VAUT UN PIXEL ÉCRAN (T9) — l'inverse du zoom, par
   * définition de `screenToWorld`. Le pinceau de masque se pense en px écran et
   * s'écrit en unités monde ; le facteur passe par ici plutôt que par deux
   * `mondeDe` soustraits, qui perdraient tous leurs chiffres significatifs au
   * zoom profond.
   */
  mondeParPixel: () => 1 / camera.zoom,
  /** Le masque du calque visé, par COPIE — la coquille y ajoute les traits d'un
   * geste avant de le rendre, elle ne doit pas écrire le document par un alias
   * (invariant jumeau de celui d'`instantaneMasque`). */
  masqueLire: (layerId) => instantaneMasque(layerId) ?? { traits: [], inverse: false },
  /**
   * ÉCRIT le masque pendant le mode. AUCUN pas d'annulation ici : le masque
   * peint est transitoire tant que l'ajustement vit, et c'est `ferme` /
   * `fxEngager` qui le soldent en UN pas (cf. `poserMasque`, qui pousse le sien
   * seulement HORS mode).
   *
   * `vif` = pendant le trait : `setMasqueVif` écrit le calque et l'image
   * change, mais ni la vignette ni le panneau ne se refont — `stack.onChange`
   * reconstruit le panneau DOM, et une reconstruction par `pointermove` sous le
   * doigt n'a aucune chance de tenir la frame. Le relâché repasse par
   * `setMasque`, qui les rattrape.
   */
  masqueEcrire: (layerId, traits, inverse, vif) => {
    if (vif) stack.setMasqueVif(layerId, traits, inverse)
    else stack.setMasque(layerId, traits, inverse)
    camera.dirty = true
  },
  fxLire: (layerId, passe): Record<string, number> => {
    // Une passe que le calque ne porte pas rend un réglage VIDE : la coquille
    // ouvrira sur des canaux à zéro, ce qui est le seul état honnête. Aucun
    // `if (passe === …)` ici depuis la T6 — la carte répond pour toutes.
    return { ...(stack.fxEngage(layerId, passe) ?? {}) }
  },
  /**
   * `fxApercu` : le réglage TRANSITOIRE. Il n'écrit ni sur le disque, ni dans
   * les tuiles, ni dans l'historique — l'arbitrage 5 de la vague, tenu ici par
   * construction et non par vigilance : `setFlouApercu` écrit dans un champ qui
   * vit à CÔTÉ de `LayerRec`, si bien qu'un `markLayers` déclenché par autre
   * chose pendant qu'on règle ne peut pas l'emporter sur le disque.
   *
   * `camera.dirty` et rien d'autre : reposer un rayon ne démonte aucun chunk,
   * ne re-tessellise rien et ne touche à aucun trait. C'est O(1) par cran de
   * glissement, là où la voie V repeint jusqu'à 100 000 traits.
   */
  fxApercu: (layerId, passe, r) => {
    stack.setFxApercu(layerId, passe, r)
    camera.dirty = true
  },
  /** `fxEngager` : le réglage devient celui du calque, avec son pas
   * d'annulation et sa ligne sur le disque. */
  fxEngager: (c, passe, r) => {
    // `fxEngage` et NON `fxOf` : l'aperçu est encore posé à cet instant (la
    // coquille ne le lève qu'après l'engagement, pour qu'aucune frame ne montre
    // le calque nu entre les deux). Lire la valeur d'aperçu ici pousserait dans
    // l'historique un point quelconque du glissement au lieu de l'état d'avant
    // le mode, et ⌘Z ne rendrait plus rien de reconnaissable.
    /**
     * ⚠️ INVARIANT : **jamais de mutation EN PLACE d'un `Record` de passe —
     * l'historique l'aliase.** `from` est la référence VIVANTE que portait le
     * calque, et le pas d'annulation la garde telle quelle. C'est sûr parce que
     * `setFx` et `setFxApercu` REMPLACENT toujours l'objet (ils en copient un
     * neuf) au lieu d'écrire dans ses champs. Le jour où un site écrirait
     * `rec.fx.flou.rayon = …`, il réécrirait le passé : ⌘Z rendrait la valeur
     * d'après. Le repérer par le symptôme serait très cher — d'où cette phrase
     * au point de capture.
     */
    const from = stack.fxEngage(c.layerId, passe)
    const neutre = fxNeutre(passe, r)
    const to = neutre ? null : { ...r }
    stack.setFx(c.layerId, passe, to)
    /**
     * UN SEUL PAS D'ANNULATION POUR LES DEUX (T9) : si le masque a changé
     * pendant le mode, les valeurs et le masque partent ensemble dans un
     * `batch`. ⌘Z rend alors le masque AVEC les valeurs — c'est un geste, donc
     * un pas.
     */
    const mAvant = ajustMasqueBase
    const mApres = instantaneMasque(c.layerId)
    const opFx: HistoryOp = { type: 'layer-fx', layerId: c.layerId, passe, from, to }
    if (memeMasque(mAvant, mApres)) history.push(opFx)
    else history.push({ type: 'batch', ops: [opFx, { type: 'layer-fx-masque', layerId: c.layerId, from: mAvant, to: mApres }] })
    // Le masque est soldé : `ferme` ne doit pas en pousser un second pas.
    ajustMasquePousse = true
    persist.markLayers(stack.layers())
    camera.dirty = true
    toast(
      to !== null
        ? `${fxLibelle(passe, to)} posé sur « ${c.nom} » — il vit avec le calque, ⌘Z le retire`
        : `Effet retiré de « ${c.nom} » — ⌘Z le remet`,
    )
  },
  /**
   * LES TROIS TROUS de la promesse « l'aperçu ne mémorise rien », et aucun ne
   * vient de l'aperçu : ce sont d'autres mécanismes qui écrivent pendant qu'on
   * règle, chacun pour sa propre raison légitime.
   *
   * 1. **Le DISQUE.** `camera.rebaseIfNeeded` marque TOUS les traits sales
   *    quand l'origine flottante bouge (leur repère persisté change) ; et une
   *    file débouncée déjà pleine à l'ouverture se vide 800 ms plus tard. Le
   *    disque reçoit alors des couleurs d'APERÇU que l'annulation ne réécrirait
   *    jamais — corruption silencieuse et définitive, invisible au banc
   *    (`?seed=` désactive la persistance).
   * 2. **Les TUILES.** Une cuisson tombée pendant l'aperçu fige la couleur
   *    qu'elle a lue. `tiles.invalidate` n'est appelé qu'à l'engagement (c'est
   *    l'arbitrage 5), donc rien ne la défait : au dézoom suivant, le champ
   *    lointain montrerait une couleur que le document n'a plus. C'est la forme
   *    exacte de la leçon n°31 — une tuile au contenu mensonger.
   * 3. **La VIGNETTE.** Même chose, en plus petit : `stack.touch` est réservé à
   *    l'engagement, une vignette re-rendue pendant l'aperçu garderait les
   *    couleurs annulées. Le `touch` est INCONDITIONNEL, lui : il ne coûte qu'un
   *    rafraîchissement différé, et il n'existe pas de compteur qui séparerait
   *    proprement les captures faites pendant le mode.
   *
   * On ne teste donc pas les CAUSES (une énumération en oublie une — leçon
   * n°49) mais l'EFFET : deux compteurs, comparés à leur valeur d'entrée. Ils
   * n'ont pas bougé → l'annulation n'écrit rien et n'invalide rien, ce que
   * l'arbitrage 5 promet. Ils ont bougé → une réparation, une seule fois.
   */
  ferme: (c, engage) => {
    // `engager` a déjà fait le tour (tuiles, disque, vignette) : il ne reste
    // que le relâchement des ressources.
    if (!engage) {
      if (ajustEcrits !== persist.traitsEcrits) {
        for (let i = 0; i < c.ids.length; i++) persist.markDirtyQuiet(c.ids[i]!)
        persist.schedulePending()
      }
      if (ajustCuissons !== tiles.cuissons) {
        let x0 = Infinity
        let y0 = Infinity
        let x1 = -Infinity
        let y1 = -Infinity
        for (let i = 0; i < c.ids.length; i++) {
          const s = strokes[c.ids[i]!]
          if (s === undefined) continue
          if (s.wx0 < x0) x0 = s.wx0
          if (s.wy0 < y0) y0 = s.wy0
          if (s.wx1 > x1) x1 = s.wx1
          if (s.wy1 > y1) y1 = s.wy1
        }
        // UNE invalidation d'union, jamais une par trait (mur n°1).
        if (x0 <= x1) tiles.invalidate(x0, y0, x1, y1)
      }
      stack.touch(c.layerId)
      camera.dirty = true
    }
    /**
     * LE MASQUE PEINT PENDANT LE MODE SE SOLDE ICI (T9), sur les DEUX chemins —
     * le seul endroit qui les voit tous les deux.
     *
     * Le masque s'écrit dans le calque à chaque trait (il faut bien le voir se
     * poser) mais ne pousse aucun pas tant que le mode vit : c'est la doctrine
     * de la coquille depuis la T1, rien ne s'engage tant qu'on n'a pas dit
     * « Appliquer ». D'où deux devoirs symétriques, et aucun des deux n'est
     * couvert ailleurs :
     *
     * - ANNULER rend le masque D'OUVERTURE. Sans ça, « Annuler » rendait les
     *   couleurs et GARDAIT la peinture — un demi-état, et une mutation du
     *   document qu'aucune op ne porte, donc invisible à ⌘Z pour toujours.
     * - APPLIQUER quand SEUL le masque a changé pousse quand même son pas.
     *   `fxEngager` réunit valeurs et masque dans un `batch`, mais il n'est
     *   appelé que si une VALEUR a bougé (`fermerAjust`) : peindre sur un calque
     *   déjà flouté sans toucher au rayon sortait par « réglage inchangé » en
     *   laissant la peinture derrière lui.
     *
     * Comparaison par la MÊME signature que la fusion et que l'engagement
     * (`memeMasque`) : trois façons de dire « c'est le même masque » finiraient
     * par ne pas dire la même chose (leçon n°66).
     */
    const mFin = instantaneMasque(c.layerId)
    if (!memeMasque(ajustMasqueBase, mFin)) {
      if (!engage) stack.setMasque(c.layerId, ajustMasqueBase?.traits ?? null, ajustMasqueBase?.inverse ?? false)
      else if (!ajustMasquePousse) {
        history.push({ type: 'layer-fx-masque', layerId: c.layerId, from: ajustMasqueBase, to: mFin })
        persist.markLayers(stack.layers())
      }
      // Les traits vifs du geste ont sauté la vignette (`setMasqueVif`) : elle se
      // rattrape ici, quel que soit le chemin de sortie.
      stack.touch(c.layerId)
      camera.dirty = true
    }
    ajustMasqueBase = null
    ajustMasquePousse = false
    // Le mémo hexadécimal a avalé une couleur par cran de glissement et par
    // encre de la cible : sur un glissement de bout en bout, des milliers
    // d'entrées qui ne resserviront jamais. Il est re-semé par `cible` à chaque
    // ouverture, donc le vider ici ne coûte rien et le borne à la durée d'UN
    // ajustement.
    hexParEntier.clear()
  },
  engager: (c, apres) => {
    let change = false
    for (let i = 0; i < apres.length; i++) {
      if (apres[i] !== c.base[i]) {
        change = true
        break
      }
    }
    // La passe d'aperçu a pu s'arrêter en chemin (budget) : l'engagement repeint
    // TOUT, y compris quand rien ne change — sinon un écran à moitié rattrapé
    // resterait tel quel. Sans changement, il ne fait QUE peindre : ni tuile, ni
    // disque, ni pas d'annulation.
    peindreCouleurs(c.layerId, c.ids, apres, c.ids.length, change)
    if (!change) {
      toast('Réglages neutres — aucune couleur ne change, rien n’a été appliqué')
      return
    }
    history.push({ type: 'recolor', ids: c.ids, before: c.base, after: apres })
    toast(`${c.ids.length} trait${c.ids.length > 1 ? 's' : ''} recoloré${c.ids.length > 1 ? 's' : ''} — ⌘Z pour annuler`)
  },
})

// ——————————— IMAGE DE RÉFÉRENCE (vague 7, T9) ———————————

/**
 * La référence est montée DANS LA SCÈNE, entre les tuiles et les calques par
 * défaut — donc sous l'encre, ce qui est la position d'une image qu'on
 * décalque. `dessus` la remonte au-dessus de tout, pour les cas où l'on veut
 * caler un trait sur un détail plutôt que l'inverse.
 *
 * Elle n'est enfant d'AUCUN `sc.root` de calque, et c'est ce qui la tient hors
 * du composite : `LayerStack.compose` ne compose que ses propres scènes.
 */
installReference({
  monter: (conteneur, dessus) => {
    conteneur.removeFromParent()
    if (dessus) app.stage.addChild(conteneur)
    else app.stage.addChildAt(conteneur, app.stage.getChildIndex(stack.host))
  },
  /** Posée dans la VUE courante, aux deux tiers, en gardant ses proportions :
   * l'utilisateur voit son image tout de suite, sans avoir à la chercher. */
  poseInitiale: (w, h) => {
    const [wx0, wy0] = camera.screenToWorld(camera.viewW * 0.5, camera.viewH * 0.5)
    const largeurMonde = ((camera.viewW * 0.66) / camera.zoom) * 1
    const hauteurMonde = (largeurMonde * h) / w
    return {
      x0: wx0 - largeurMonde / 2,
      y0: wy0 - hauteurMonde / 2,
      x1: wx0 + largeurMonde / 2,
      y1: wy0 + hauteurMonde / 2,
    }
  },
  versEcran: (x, y) => [camera.worldToScreenX(x, y), camera.worldToScreenY(x, y)],
  versMonde: (px, py) => camera.screenToWorld(px, py),
  zoom: () => camera.zoom,
  angle: () => camera.angle,
  gesteActif: gestureActive,
  toast,
  repeindre: () => {
    camera.dirty = true
  },
})

/**
 * GUIDES DE DESSIN (vague 8, T1). Le centre de la VUE, et non « le centre du
 * canevas » : sur un canvas infini, le point zéro n'est pas un lieu — il se
 * déplace à chaque rebasage (le même raisonnement que le repère 🐣 Origine de la
 * 7.5). Un axe posé là où l'on regarde est un axe qu'on voit tout de suite.
 */
installGuides(
  {
    gesteActif: gestureActive,
    toast,
    repeindre: () => {
      camera.dirty = true
    },
    enregistrer: () => persist.markGuides(guidesEnregistrement()),
    assistLu: () => stack.active.assisted === true,
    // Le MÊME chemin que la pastille de la rangée, hooks compris : deux portes,
    // une seule mécanique (leçon n°66 — deux constructeurs divergent).
    assistBasculer: () => layerOps.onAssist(stack.activeId),
  },
  () => {
    const [wx, wy] = camera.screenToWorld(camera.viewW / 2, camera.viewH / 2)
    return { x: wx, y: wy }
  },
)

/**
 * TEXTE (vague 8, T7 — décision E). Le seul verbe que `texte.ts` ne sait pas
 * conjuguer est POSER : il compose des contours, `main.ts` les fait entrer dans
 * le document. Et il les fait entrer par le chemin ORDINAIRE — `addStroke`,
 * `mountStroke`, `tiles.invalidate`, `persist.markDirty` — parce que c'est très
 * exactement ce que la décision E achète : pas un genre de géométrie nouveau,
 * donc aucun des dix sites qui re-tessellisent depuis `s.points` n'a à savoir
 * qu'un « B » n'est pas un gribouillis.
 *
 * Le pas d'historique est UN SEUL `batch` : un bloc de texte est un geste, et
 * ⌘Z doit le retirer entier — sinon la pile rendrait le mot lettre par lettre,
 * état que personne n'a composé (le raisonnement des bandes sœurs de la gomme
 * et des répliques de symétrie, troisième application).
 */
installTexte(
  {
    gesteActif: gestureActive,
    toast,
    repeindre: () => {
      camera.dirty = true
    },
    enregistrer: () => persist.markTexte(texteEnregistrement()),
    couleur: () => paletteApi.getColor(),
    zoom: () => camera.zoom,
    poser: (traits, drawZoom, couleur, alpha, epaisseur) => {
      // Les MÊMES refus que le posé de pinceau, et par la même porte : un
      // calque verrouillé ou invisible qui accepterait du texte serait une
      // exception à retenir, et un refus muet est indiscernable d'un bug.
      if (stack.isLocked(stack.activeId)) {
        toast('Calque verrouillé — déverrouille-le pour y poser du texte')
        return -1
      }
      if (!stack.effVisible(stack.active)) {
        toast('Calque masqué — cochez sa case dans le panneau Calques pour y poser du texte')
        return -1
      }
      /**
       * LE RAYON EST BAKÉ (leçon n°59) : le 3ᵉ canal des points EST la largeur
       * finale, et le chemin baké ne rappelle plus perfect-freehand. C'est ce
       * qu'il faut ici pour trois raisons qui se cumulent — un contour de
       * glyphe n'a ni pression, ni fuseau d'extrémité (il est FERMÉ : ses deux
       * bouts sont le même point), et le streamline arrondirait les angles
       * d'un « M » ou d'un « W ».
       *
       * ET `exactCenterline` (constat n°18) : `bakedRadius` ne court-circuite
       * que perfect-freehand — la passe de LISSAGE SPLINE, elle, reste sur le
       * chemin de tout trait, et c'est ELLE qui arrondit les angles du E, du L
       * et du V (9 px de dessin mesurés à 200 px de corps, contre les 0,004 px
       * de `TOL_DESSIN` auxquels la fonte a été aplatie). La précaution du
       * streamline avait été prise contre le mauvais lisseur ; les points
       * rangés SONT le contour, il n'y a rien à interpréter.
       */
      const brosse: BrushOptions = {
        size: epaisseur,
        thinning: 0,
        streamline: 0,
        simulatePressure: false,
        bakedRadius: true,
        exactCenterline: true,
      }
      const ops: HistoryOp[] = []
      for (const t of traits) {
        const rec = addStroke(
          t.points, t.ox, t.oy, drawZoom, brosse, couleur,
          // Jamais verrouillé en épaisseur : un texte doit grossir avec le
          // dessin, comme l'encre à côté de lui.
          // Racine : le texte est posé en coordonnées de racine (même refus).
          false, alpha, stack.activeId, 0, false, false,
        )
        rec.epoch = epoch
        mountStroke(rec)
        if (rec.mesh) mounted.push(rec)
        // Même entretien que tout trait neuf, branche par branche : sans
        // `recentStrokes`, un bloc posé en vue DENSE serait démonté par la
        // purge avant que la tuile qui le porte soit recuite (leçon n°49).
        recentStrokes.push(rec)
        if (recentStrokes.length > 64) recentStrokes.shift()
        tiles.invalidate(rec.wx0, rec.wy0, rec.wx1, rec.wy1)
        persist.markDirty(rec.id)
        ops.push({ type: 'add', id: rec.id })
      }
      if (ops.length === 0) return 0
      stack.touch(stack.activeId)
      history.push(ops.length === 1 ? ops[0]! : { type: 'batch', ops })
      // USAGE ENGAGÉ de la couleur (vague 5, T5), au même titre qu'un trait :
      // le texte est posé, la couleur a servi.
      paletteApi.noterUsage(couleur)
      return ops.length
    },
  },
  () => {
    const [wx, wy] = camera.screenToWorld(camera.viewW / 2, camera.viewH / 2)
    return { x: wx, y: wy }
  },
)

// ——————————— EXPORT SVG (vague 7, T6) ———————————

/**
 * Le document, tel que `svg.ts` a besoin de le voir. Rien du moteur ne franchit
 * la frontière : ni `StrokeRec`, ni la caméra, ni les champs de chunks — juste
 * des lignes centrales, des placements et des couleurs.
 *
 * DEUX CADRES, les mêmes qu'en 7.1 et par le même chemin (`bboxEncreVisible`
 * pour « tout le dessin ») : « Ajuster », « exporter en PNG » et « exporter en
 * SVG » doivent cadrer le même rectangle, sinon l'un ment sur ce que l'autre a
 * montré.
 *
 * LES COORDONNÉES SONT RE-NORMALISÉES PAR CONSTRUCTION, et c'est le point
 * délicat que le plan nommait : le chemin d'un trait reste en px de DESSIN
 * (repère local, petits nombres), et son placement monde passe par le
 * `transform`, dont la translation est relative au coin du cadre. Aucune
 * coordonnée à ~10¹² n'entre donc dans le fichier — un lecteur SVG en f32 les
 * aurait écrasées.
 */
function sourceVectorielle(cadre: ExportCadre, fond: boolean, format: 'svg' | 'pdf'): SvgSource | null {
  const echelle = cadre === 'vue' ? camera.zoom : 1
  const deg = cadre === 'vue' ? (camera.angle * 180) / Math.PI : 0
  let w = 0
  let h = 0
  let mapX: (x: number, y: number) => number
  let mapY: (x: number, y: number) => number
  let vue: [number, number, number, number] | null = null
  if (cadre === 'vue') {
    w = app.renderer.screen.width
    h = app.renderer.screen.height
    mapX = (x, y) => camera.worldToScreenX(x, y)
    mapY = (x, y) => camera.worldToScreenY(x, y)
    vue = camera.viewWorldBounds()
  } else {
    const b = rectangleCadre(cadre)
    if (!b) return null
    w = b.x1 - b.x0
    h = b.y1 - b.y0
    mapX = (x) => x - b.x0
    mapY = (_x, y) => y - b.y0
    // Le cadre RÉGION coupe : les traits qui n'y passent pas n'ont rien à faire
    // dans le fichier (le `viewBox` les masquerait, mais on les aurait écrits).
    if (cadre !== 'tout') vue = [b.x0, b.y0, b.x1, b.y1]
  }
  const calques: CalqueVectoriel[] = []
  const inv = inventaireVectoriel(cadre, format)
  for (const rec of stack.layers()) {
    if (!stack.visibleById(rec.id)) continue
    const dedans = strokes.filter(
      (s) => !s.deleted && !s.erase && s.layerId === rec.id && retenuParCadre(s, cadre),
    )
    dedans.sort((a, b) => a.order - b.order || a.id - b.id)
    const traits: TraitVectoriel[] = []
    for (const s of dedans) {
      if (vue !== null && horsCadre(s, vue)) continue
      const ligne = centerlineFor(s.points, tessOptionsFor(s, echelle))
      if (ligne.x.length === 0) continue
      traits.push({
        x: ligne.x,
        y: ligne.y,
        r: ligne.r,
        tx: mapX(s.originX, s.originY),
        ty: mapY(s.originX, s.originY),
        deg,
        k: echelle / s.drawZoom,
        couleur: s.color,
        alpha: s.alpha,
      })
    }
    calques.push({ nom: rec.name, opacite: rec.opacity, blend: rec.blend, traits })
  }
  return { w, h, fond: fond ? stack.background.color : null, calques, inventaire: inv }
}

/** Culling par la bbox d'ENCRE réelle du trait (leçon n°45 : jamais par le
 * rectangle de rangement). Sur « tout le dessin » le cadre EST la bbox, la
 * condition ne retire donc rien ; sur « vue actuelle » elle évite d'écrire un
 * document entier dans un fichier qui n'en montrera qu'un écran. */
function horsCadre(s: StrokeRec, vue: [number, number, number, number]): boolean {
  return s.wx1 < vue[0] || s.wx0 > vue[2] || s.wy1 < vue[1] || s.wy0 > vue[3]
}

/**
 * L'INVENTAIRE — le devis, et rien d'autre. Il ne tessellise RIEN : il compte
 * des traits, des points de la main et des drapeaux de calque. C'est ce qui le
 * rend recalculable à chaque changement de réglage du panneau.
 *
 * Mesuré avant cette séparation : le devis passait par `sourceSvg`, donc par
 * une tessellation complète du document — **300 ms sur 100 000 traits, à chaque
 * fois qu'on touchait un menu déroulant**. Un chiffre affiché ne vaut pas de
 * figer l'interface trois dixièmes de seconde (leçon n°74 : lire la grandeur là
 * où elle est gratuite).
 */
/**
 * LE VECTORIEL SAIT DÉTOURER, LE RASTER NON — et c'est toute la différence du
 * cadre « Sélection » entre les deux familles de formats. Un SVG ou un PDF
 * s'écrit trait par trait : filtrer y est gratuit et exact. Le PNG passe par le
 * VRAI composite (décision §1 B), qui rend la scène entière : son cadre de
 * sélection est un recadrage, et `noteCadre` le dit avec son chiffre.
 */
function retenuParCadre(s: StrokeRec, cadre: ExportCadre): boolean {
  return cadre !== 'selection' || selected.has(s)
}

function inventaireVectoriel(cadre: ExportCadre, format: 'svg' | 'pdf'): InventaireVectoriel {
  const vue =
    cadre === 'vue'
      ? camera.viewWorldBounds()
      : ((r) => (r === null || cadre === 'tout' ? null : [r.x0, r.y0, r.x1, r.y1] as [number, number, number, number]))(
          rectangleCadre(cadre),
        )
  const blendsPerdus: InventaireVectoriel['blendsPerdus'] = []
  const ecretes: string[] = []
  const opacitesGroupe: string[] = []
  // Les deux formats connaissent EXACTEMENT les 16 du jeu W3C (mur n°4 : « c'est
  // le même chiffre pour les deux, ce qui simplifie la règle »). On interroge
  // quand même le jeu de CHAQUE format plutôt que d'écrire la coïncidence en
  // dur : le jour où l'un des deux en gagne un, la règle suit toute seule.
  const connus = format === 'pdf' ? BLENDS_PDF_CONNUS : BLENDS_SVG
  let traits = 0
  let pointsBruts = 0
  let gommes = 0
  let alphaLock = 0
  let boutsCoupes = 0
  for (const rec of stack.layers()) {
    if (!stack.visibleById(rec.id)) continue
    if (rec.clip === true) ecretes.push(`« ${rec.name} »`)
    if (rec.blend !== 'normal' && !connus.has(rec.blend)) {
      blendsPerdus.push({ nom: rec.name, blend: rec.blend })
    }
    // L'opacité de CALQUE est une opacité de groupe : les deux formats
    // l'appliquent différemment de nous. Le SVG a un `opacity` de groupe, qui
    // est fidèle ; le PDF de périmètre A l'aplatit trait par trait, ce qui
    // densifie les recouvrements internes. Comptée ici pour les deux, l'appelant
    // ne l'annonce que là où elle ment.
    if (format === 'pdf' && rec.opacity < 1) opacitesGroupe.push(`« ${rec.name} »`)
  }
  for (const s of strokes) {
    if (s.deleted || !stack.visibleById(s.layerId)) continue
    if (!retenuParCadre(s, cadre)) continue
    if (vue !== null && horsCadre(s, vue)) continue
    if (s.erase) {
      gommes++
      continue
    }
    traits++
    pointsBruts += s.points.length / 3
    if (s.alphaLocked) alphaLock++
    if (s.brush.capStart === false || s.brush.capEnd === false) boutsCoupes++
  }
  return { traits, pointsBruts, gommes, alphaLock, ecretes, boutsCoupes, blendsPerdus, opacitesGroupe }
}

/** Le plan SVG pour la ligne de lecture du panneau — calculé à chaque
 * changement de réglage, donc jamais pendant qu'on dessine. */
function planSvg(cadre: ExportCadre): PlanVectoriel {
  return planifierSvg(inventaireVectoriel(cadre, 'svg'))
}

/** Le PDF : même source, même géométrie, même inventaire — une autre syntaxe.
 * Le devis connaît le CADRE parce que la taille de page en dépend, et que le
 * chiffre affiché doit dire à quelle définition il grave le dessin. */
function planPdf(cadre: ExportCadre): PlanVectoriel {
  const c = cadrePdf(cadre)
  return planifierPdf(inventaireVectoriel(cadre, 'pdf'), c.w, c.h)
}

/** Dimensions du cadre, en unités de dessin — la seule chose que le devis PDF
 * a besoin de savoir de plus que le SVG, et elle est bon marché. */
function cadrePdf(cadre: ExportCadre): { w: number; h: number } {
  if (cadre === 'vue') return { w: app.renderer.screen.width, h: app.renderer.screen.height }
  const b = rectangleCadre(cadre)
  return b === null ? { w: 0, h: 0 } : { w: b.x1 - b.x0, h: b.y1 - b.y0 }
}

/**
 * L'export PDF. ASYNCHRONE, et pour une seule raison : la compression du flux
 * (`CompressionStream`) l'est. Rien d'autre n'attend — comme le SVG, il LIT le
 * document et ne pilote ni la caméra ni le GPU.
 */
async function exporterPdf(cadre: ExportCadre, fond: boolean): Promise<{
  ok: boolean
  refus: string | null
  octets: number
  traits: number
  ms: number
  avertissements: string[]
}> {
  const t0 = performance.now()
  const vide = (refus: string): ReturnType<typeof exporterPdf> extends Promise<infer R> ? R : never => ({
    ok: false, refus, octets: 0, traits: 0, ms: +(performance.now() - t0).toFixed(1), avertissements: [],
  })
  if (gestureActive()) {
    const m = "Terminez le geste avant d'exporter"
    toast(m)
    return vide(m)
  }
  const src = sourceVectorielle(cadre, fond, 'pdf')
  if (src === null) {
    const m = 'Rien à exporter — aucune encre visible dans le document'
    toast(m)
    return vide(m)
  }
  const plan = planifierPdf(src.inventaire, src.w, src.h)
  if (plan.refus !== null) {
    toast(plan.refus)
    return vide(plan.refus)
  }
  const j = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  const nom = `encre-${j.getFullYear()}-${p(j.getMonth() + 1)}-${p(j.getDate())}.pdf`
  const octets = await ecrirePdf({
    w: src.w, h: src.h, fond: src.fond, calques: src.calques,
    inventaire: src.inventaire, titre: nom, build: __ENCRE_BUILD__,
  })
  const ms = +(performance.now() - t0).toFixed(1)
  const blob = new Blob([octets as BlobPart], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  toast(`${nom} — ${nTraits(plan.traits)}, ${(blob.size / 1048576).toFixed(2).replace('.', ',')} Mo`)
  for (const av of plan.avertissements) console.warn(`[encre] PDF : ${av}`)
  return { ok: true, refus: null, octets: blob.size, traits: plan.traits, ms, avertissements: plan.avertissements }
}

/**
 * L'export lui-même. Synchrone : la génération est du texte, elle ne pilote NI
 * la caméra ni le GPU — donc rien à drainer, rien à restaurer, et le mur n°1 de
 * la 7.1 ne s'applique pas ici (il naît du rendu différé, pas de la géométrie).
 * Sa durée est mesurée et rendue : si elle se sent, c'est ce chiffre qui le dira.
 */
function exporterSvg(cadre: ExportCadre, fond: boolean): {
  ok: boolean
  refus: string | null
  octets: number
  traits: number
  points: number
  ms: number
  avertissements: string[]
  texte: string | null
} {
  const t0 = performance.now()
  const vide = (refus: string): ReturnType<typeof exporterSvg> => ({
    ok: false, refus, octets: 0, traits: 0, points: 0,
    ms: +(performance.now() - t0).toFixed(1), avertissements: [], texte: null,
  })
  if (gestureActive()) {
    const m = "Terminez le geste avant d'exporter"
    toast(m)
    return vide(m)
  }
  const src = sourceVectorielle(cadre, fond, 'svg')
  if (src === null) {
    const m = 'Rien à exporter — aucune encre visible dans le document'
    toast(m)
    return vide(m)
  }
  const plan = planifierSvg(src.inventaire)
  if (plan.refus !== null) {
    toast(plan.refus)
    return vide(plan.refus)
  }
  const texte = ecrireSvg(src)
  const ms = +(performance.now() - t0).toFixed(1)
  const j = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  const nom = `encre-${j.getFullYear()}-${p(j.getMonth() + 1)}-${p(j.getDate())}.svg`
  const blob = new Blob([texte], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  toast(`${nom} — ${nTraits(plan.traits)}, ${(blob.size / 1048576).toFixed(2).replace('.', ',')} Mo`)
  // Les avertissements ont déjà été lus AVANT le clic (ligne de lecture du
  // panneau) ; on les répète en console pour qu'ils survivent au bandeau.
  for (const av of plan.avertissements) console.warn(`[encre] SVG : ${av}`)
  return {
    ok: true, refus: null, octets: blob.size, traits: plan.traits, points: plan.points,
    ms, avertissements: plan.avertissements, texte,
  }
}

// ——————————— REPÈRES SPATIAUX (vague 7, T5) ———————————

/**
 * Le panneau des repères ne reçoit AUCUN état : il tient sa liste, et demande
 * au moteur les trois choses qu'il ne peut pas savoir — où est la caméra, où
 * commence le dessin, et comment y aller.
 *
 * `allerA` passe par les CIBLES (`tx/ty/tzoom`), donc par l'interpolation
 * existante : un repère « glisse » vers sa vue exactement comme la molette, on
 * n'invente pas un second mouvement de caméra. Sauf au démarrage sur un lien,
 * où l'on arrive DÉJÀ en place — glisser depuis une pose que personne n'a vue
 * n'aurait aucun sens.
 *
 * L'ANGLE, lui, se pose d'un coup : `Camera.setAngle` n'a pas de cible
 * interpolée (T22 l'a voulu ainsi). Un repère penché redresse donc net pendant
 * que la position glisse. C'est un arbitrage de ressenti, noté au dossier.
 */
installReperes({
  // `tx/ty/tzoom` sont les accesseurs COMPOSÉS : la pose posée est donc une pose
  // de RACINE, et `nd` est omis (absent ⇒ 0). Poser un repère DANS son étage —
  // ce qui le rendrait représentable au-delà de 10^308 — demande que la pose
  // vienne des champs locaux, et c'est la tranche du plan d'interaction.
  poseCourante: () => ({ x: camera.tx, y: camera.ty, zoom: camera.tzoom, angle: camera.angle }),
  allerA: (p: Pose, instantane: boolean) => {
    camera.stopGlide() // la main reprend la main (doctrine 4.11)
    /**
     * LE NŒUD D'ABORD, LA POSE ENSUITE — l'ordre n'est pas indifférent.
     *
     * Les six setters de pose appellent `racine()` en tête : écrire `node`
     * après eux le remettrait à 0 aussitôt, et la caméra atterrirait à la
     * racine avec des coordonnées de nœud (2³² d'erreur). Écrire `node` avant
     * ne sert à rien non plus pour la même raison — c'est pourquoi on ne
     * l'écrit PAS ici, et qu'un repère est aujourd'hui toujours une adresse de
     * racine (`poseCourante` ci-dessus l'enregistre comme telle).
     *
     * Un `nd` non nul en entrée vient donc forcément d'un fichier écrit par une
     * version future : on le NOMME et on va quand même à la pose, à la racine.
     * Le repère est faux, mais la commande répond — un bouton muet serait pire.
     */
    if (p.nd !== undefined && p.nd !== 0) {
      console.warn(`[encre] repère : nœud ${p.nd} non encore pris en charge — vue posée à la racine`)
    }
    camera.setAngle(p.angle)
    camera.tx = p.x
    camera.ty = p.y
    camera.tzoom = p.zoom
    if (instantane) {
      camera.x = p.x
      camera.y = p.y
      camera.zoom = p.zoom
    }
    camera.dirty = true
    fitMemo = null // une commande de caméra de plus : le mémo de `F` est périmé
  },
  cadrerTout: () => fitToInk(false),
  /**
   * L'ORIGINE DU DOCUMENT = le premier trait de la PILE (le plus bas `order`),
   * pris sur `strokes[]` — la vérité du document, jamais le champ de chunks
   * (leçon n°48 : un trait en zone froide n'y est pas). Et surtout pas le point
   * (0, 0), qui n'est pas un lieu mais l'origine du référentiel courant : elle
   * se déplace à chaque rebasage, ce qui ferait d'« Origine » le seul repère du
   * panneau incapable de tenir sa promesse.
   */
  origineDocument: () => {
    let premier: StrokeRec | null = null
    for (const s of strokes) {
      if (s.deleted || s.erase) continue
      if (premier === null || s.order < premier.order) premier = s
    }
    return premier === null ? null : { x: premier.originX, y: premier.originY }
  },
  gesteActif: gestureActive,
  toast,
  enregistrer: () => persist.markBookmarks(etatReperes()),
  poseDeLien: () => {
    poseDeLienEnAttente = true
  },
})
noterSession({ x: camera.tx, y: camera.ty, zoom: camera.tzoom, angle: camera.angle })
// Le lien APRÈS la session : 🏠 Session doit désigner la vue du DOCUMENT, pas
// celle où un lien vient de nous emmener — sinon « revenir au début » ramènerait
// là où le lien pointe, et le repère deviendrait un doublon du lien.
{
  const lien = appliquerHash()
  if (lien.applique) console.log(`[encre] lien suivi (${lien.forme})`)
}

// Aide-mémoire des raccourcis (touche `?`) — DOM pur, cf. src/aide.ts.
installAide()
/**
 * LA PORTE DE L'AIDE-MÉMOIRE (vague 10, T9). Le bandeau de raccourcis qui
 * courait en bas de l'œuvre est retiré (écart n°04 du livrable design) ; il
 * était le seul chemin VISIBLE vers l'aide-mémoire complet, et son onglet le
 * remplace. Câblé ici et non dans `prefs.ts` : c'est `main.ts` qui connaît
 * `toggleAide`, et le hub n'a pas à importer un panneau pour ouvrir une porte.
 *
 * `pointerdown` avec `stopPropagation`, comme tous les boutons de l'app : un
 * tap d'interface ne doit jamais atteindre les filets `window.pointer*`
 * (leçon n°70). Le hub se referme au passage — deux panneaux pleins ouverts
 * l'un sur l'autre, c'est un état sans sortie lisible.
 */
document.getElementById('aide-ouvrir')?.addEventListener('pointerdown', (ev) => {
  ev.stopPropagation()
  ev.preventDefault()
  togglePopover(null, false)
  toggleAide()
})

/**
 * LE « ••• » CENTRAL (vague 10, T9, déplacement C) — l'entrée VISIBLE du plein
 * écran de la T7, qui n'en avait aucune : elle s'ouvrait par un geste à quatre
 * doigts ou une touche, c'est-à-dire par ce qu'il faut déjà savoir.
 *
 * Il APPELLE le même point que le geste (`setPleinEcran`), il n'en écrit pas un
 * second : la bascule, le masquage et la sortie restent une seule mécanique —
 * et c'est cette fonction-là qui tient son `aria-pressed` à jour, quelle que
 * soit l'entrée employée (bouton, tap à quatre doigts, touche, Échap).
 */
document.getElementById('btn-masquer')?.addEventListener('pointerdown', (ev) => {
  ev.stopPropagation()
  ev.preventDefault()
  setPleinEcran(!pleinEcranActif())
})

/**
 * HUB ACTIONS + PRÉFÉRENCES (vague 10, T1) — DOM pur, cf. src/prefs.ts.
 *
 * Installé ICI, avec les autres panneaux, et non près de `tools.install` : ce
 * module ne touche que le DOM et son propre modèle, il n'appelle aucune closure
 * de `main.ts` et n'ajoute donc aucune variable au couloir
 * `tools.install → clearSelection` (leçon n°11, trois récidives).
 */
installPrefs({
  /** Les DEUX comptes, séparés : « vivants » et « effacés » ne se confondent
   * pas, et l'onglet le DIT (leçon n°78). Vérité DOCUMENT, jamais le champ de
   * chunks (leçon n°48). */
  traits: () => {
    let vivants = 0
    for (const s of strokes) if (!s.deleted) vivants++
    return { vivants, effaces: strokes.length - vivants }
  },
  calques: () => {
    const l = stack.layers()
    return { calques: l.length, groupes: stack.groups.size }
  },
  /** L'étendue passe par le MÊME calcul que le cadre « Tout le dessin » de
   * l'export : une seule vérité de bbox pour les deux panneaux. */
  etendue: () => rectangleCadre('tout'),
  // La galerie porte déjà nom et dates (`DocEntree`) ; quand elle est
  // indisponible, on rend `null` et le panneau le DIT plutôt que d'inventer.
  document: () => {
    const g = galerieEtat()
    if (!g.indexVivant || g.courant === null) return null
    const d = g.docs.find((x) => x.id === g.courant)
    return d === undefined ? null : { nom: d.nom, modifie: d.modifie }
  },
})

/**
 * BRUSH STUDIO (tranche 4.3) — la maison des réglages de brosse, cf.
 * src/brushstudio.ts. Il ne reçoit AUCUN état : il lit et écrit le modèle de
 * `tools`. Ses deux seuls crochets servent son bloc d'essai, et le premier est
 * `makeBrush` LUI-MÊME — le constructeur unique du profil de trait du canvas.
 * C'est ce qui rend l'essai fidèle par construction plutôt que par entretien
 * (leçon n°66 : un drapeau de géométrie posé dans un seul constructeur sur deux
 * se défait tout seul à la première recuisson).
 */
installStudio(tools, {
  brush: (pointerType) => makeBrush(pointerType),
  color: () => currentColor,
  // La SECONDAIRE (T5) : la dynamique de couleur tire entre elle et la primaire,
  // et le bloc d'essai doit pouvoir le montrer. Lue, jamais écrite.
  secondaire: () => paletteApi.getSecondary(),
  // GRAIN (8.9) : la TAILLE du motif est un réglage de DOCUMENT, pas de brosse
  // — un grain est celui du papier. Elle vit donc ici et le Studio y accède par
  // l'hôte, comme il le fait déjà pour la couleur.
  grainTaille: () => grainTaille,
  setGrainTaille: (v: number) => setGrainTaille(v),
  grainTailleAuRepos: () => grainTailleAuRepos(),
  // Le Studio est un panneau PLEIN ÉCRAN : il fait place nette, compagnon
  // détaché compris (`false` = ne pas garder les flottants).
  closePopovers: () => togglePopover(null, false),
})

/**
 * QUICKMENU RADIAL (tranche 4.10) — le CATALOGUE des actions assignables.
 *
 * Chaque entrée appelle un chemin DÉJÀ existant : les opérations de calque
 * passent par `layerOps`, celui-là même que le panneau utilise, et annuler /
 * rétablir par `shellHooks`, celui-là même que les boutons de la sidebar
 * utilisent (verrou de geste et message compris). Aucune n'est réimplémentée
 * ici — c'est la condition pour qu'un correctif appliqué au panneau vaille
 * aussi pour le menu.
 *
 * Les six DÉFAUTS sont des opérations de CALQUE, comme chez Procreate, et pour
 * la même raison : la valeur d'un menu radial est ce qui est autrement ENTERRÉ.
 * Chez nous une opération de calque demande d'ouvrir un popover puis un clic
 * droit sur une rangée ; annuler et rétablir ont déjà trois entrées chacun
 * (⌘Z, les boutons de la sidebar, les taps 2/3 doigts). Un seul utilitaire garde
 * donc un secteur — Annuler — parce que la main l'attend là.
 *
 * `actif` n'est renseigné que là où le prédicat est CERTAIN et bon marché : un
 * secteur atténué à tort mentirait autant qu'un secteur mort.
 *
 * ⚠️ OÙ EST LE VERROU DE GESTE, pour qui viendra brancher une autre entrée.
 * Les six opérations de calque n'en portent AUCUN qui leur soit propre : ni
 * `layerOps.onAdd` ni ses voisines n'interrogent `gestureActive`, parce que
 * leur appelant historique — le panneau, ouvert à la souris — ne pouvait pas
 * être atteint pendant un trait. Ce qui tient cette garantie ici, c'est la
 * MODALITÉ POINTEUR du menu : son filet de clic dehors est en phase de capture
 * avec `preventDefault`, et les secteurs arrêtent leur propre posé — aucun
 * `pointerdown` ne parvient donc au canvas tant que le menu est ouvert, et
 * aucun geste ne peut démarrer sous lui. La touche `q`, elle, est refusée
 * pendant un geste déjà en cours (cf. son gestionnaire).
 * Conséquence à ne pas perdre : **toute entrée future qui ouvrirait ce menu
 * sans cette modalité — un bouton de barre, un geste tactile, une commande
 * vocale — devra réexaminer ce point**, ou porter le verrou elle-même.
 */
const QUICK_ACTIONS: QuickAction[] = [
  { id: ACTION_VIDE, label: '—', hint: 'Aucune action', run: () => {} },
  { id: 'layer-add', label: '＋ Calque', hint: 'Nouveau calque', run: () => layerOps.onAdd() },
  {
    id: 'layer-dup',
    label: '⧉ Dupliquer',
    hint: 'Dupliquer le calque actif',
    run: () => layerOps.onDuplicate(stack.activeId),
  },
  {
    id: 'layer-merge',
    label: '⤓ Fusionner',
    hint: 'Fusionner vers le calque du dessous',
    run: () => layerOps.onMergeDown(stack.activeId),
    // Le calque du FOND n'a rien en dessous — `onMergeDown` sort déjà tout
    // seul, mais un secteur qui ne fait rien sans le dire est un secteur mort.
    actif: () => stack.orderIndex(stack.activeId) > 0,
  },
  {
    id: 'layer-clear',
    label: '⌫ Vider',
    hint: 'Vider le calque actif',
    run: () => layerOps.onClear(stack.activeId),
  },
  {
    id: 'layer-del',
    label: '🗑 Supprimer',
    hint: 'Supprimer le calque actif',
    run: () => layerOps.onDelete(stack.activeId),
    actif: () => stack.count() > 1,
  },
  {
    id: 'layer-fill',
    label: '▣ Remplir',
    hint: 'Remplir le calque de la couleur courante',
    run: () => layerOps.onFill(stack.activeId),
  },
  {
    id: 'layer-alpha',
    label: 'α Verrou alpha',
    hint: "Alpha Lock : ne dessiner que sur l'encre existante",
    run: () => layerOps.onAlphaLock(stack.activeId),
  },
  {
    id: 'layer-solo',
    label: '◉ Solo',
    hint: 'Afficher ce calque seul',
    run: () => layerOps.onSolo(stack.activeId),
  },
  {
    id: 'deselect',
    label: '⊘ Désélectionner',
    hint: 'Abandonner la sélection',
    run: () => clearSelection(),
    actif: () => hasSelection(),
  },
  {
    id: 'copy',
    label: '⧉ Copier',
    hint: 'Copier la sélection vers un nouveau calque',
    run: () => copySelectionToNewLayer(false),
    actif: () => hasSelection(),
  },
  {
    id: 'cut',
    label: '✂ Couper',
    hint: 'Couper la sélection vers un nouveau calque',
    run: () => copySelectionToNewLayer(true),
    actif: () => hasSelection(),
  },
  { id: 'undo', label: '↶ Annuler', hint: 'Annuler', run: () => void shellHooks.onUndo(), actif: () => history.canUndo() },
  { id: 'redo', label: '↷ Rétablir', hint: 'Rétablir', run: () => void shellHooks.onRedo(), actif: () => history.canRedo() },
  { id: 'pipette', label: '⊙ Pipette', hint: 'Armer la pipette', run: () => setPipette(!pipetteArmed) },
  {
    id: 'lock',
    label: '⇔ Épaisseur',
    hint: "Verrou d'épaisseur (k)",
    // Par le SETTER, jamais par la variable : c'est ce chemin-là qui faisait
    // mentir l'indicateur de la sidebar avant la tranche 12.
    run: () => setThicknessLock(!thicknessLock),
  },
  {
    id: 'fit',
    label: '⤢ Ajuster',
    hint: "Ajuster à l'écran (F) — re-taper : vue précédente",
    // La MÊME fonction que la touche `F` : aucun second chemin (doctrine 4.10,
    // les 19 actions appellent toutes leur chemin existant). Pas d'`actif` : le
    // seul cas d'indisponibilité est « aucune encre visible », et `fitToInk` le
    // NOMME par un toast — mieux qu'un secteur atténué qui ne dirait pas
    // pourquoi, et sans faire balayer les traits à chaque ouverture du menu.
    run: () => fitToInk(),
  },
  { id: 'panel-layers', label: '≡ Calques', hint: 'Ouvrir le panneau Calques', run: () => togglePopover('calques') },
  { id: 'panel-colors', label: '◍ Couleurs', hint: 'Ouvrir le sélecteur de couleur', run: () => togglePopover('palette') },
  { id: 'studio', label: '✎ Studio', hint: 'Ouvrir le Studio de brosse', run: () => toggleStudio() },
]

installQuickMenu(
  QUICK_ACTIONS,
  ['layer-add', 'layer-dup', 'layer-merge', 'layer-clear', 'deselect', 'undo'],
  {
    // Les panneaux PLEINS seulement : les popovers (calques, couleur) ne
    // recouvrent pas le centre de l'écran et il est UTILE de les voir réagir à
    // l'action qu'on vient de lancer (un calque qui apparaît dans la liste).
    closeOthers: () => fermerPanneauxPleins(),
  },
)

// Sécurités navigateur (le wheel est géré par nav.ts).
document.addEventListener('gesturestart', (e) => e.preventDefault())
surface.addEventListener('contextmenu', (e) => e.preventDefault())

/**
 * Un raccourci ne tire JAMAIS pendant une saisie (renommage de calque, champ
 * hexadécimal du sélecteur) : ces éléments ont la main sur le clavier. Même
 * filtre que celui qui garde les touches simples plus bas — les blocs de la
 * 4.2 s'exécutent AVANT lui (ils doivent voir ⌘ et ⇧), ils le portent donc.
 */
function dansUnChamp(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null
  return t !== null && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')
}

/**
 * Sens d'un crochet de palier : `-1` pour `[`, `+1` pour `]`, `0` sinon.
 *
 * La touche se reconnaît à son CARACTÈRE (clavier US) **ou** à sa POSITION
 * (`code`). Sur un clavier français, les crochets s'obtiennent avec Option et
 * deviennent introuvables par `key` dès qu'on ajoute ⌘ ou ⇧ ; les touches `^`
 * et `$` occupent en revanche la position des crochets US, et c'est cette
 * position que `code` nomme — les trois paliers de Procreate y restent donc
 * tous atteignables. (`^` est une touche morte : elle n'émet AUCUN caractère,
 * seul `code` la nomme.)
 */
function sensCrochet(e: KeyboardEvent): -1 | 0 | 1 {
  if (e.key === '[' || e.code === 'BracketLeft') return -1
  if (e.key === ']' || e.code === 'BracketRight') return 1
  return 0
}

window.addEventListener('keydown', (e) => {
  /**
   * REJEU (T8) — L'ENTRÉE EST GELÉE, et le clavier est la moitié qu'un voile ne
   * couvre pas : il n'a pas de cible, il va toujours à la fenêtre. Tout est donc
   * écarté ici, EN TÊTE (avant même les crochets, qui s'exécutent avant tous les
   * filtres) — Suppr, ⌘Z, un changement d'outil ou une bascule de calque
   * pendant l'enregistrement changeraient l'image en cours de film et, pour
   * certains, le document lui-même.
   *
   * Échap reste, et c'est la SORTIE (règle UX de Reda : jamais d'état sans
   * sortie). Elle appelle le même `interrompre` que le bouton du bandeau — deux
   * chemins, un seul mécanisme.
   */
  if (rejeu !== null && rejeu.actif()) {
    if (e.key === 'Escape') {
      e.preventDefault()
      rejeu.interrompre()
    }
    return
  }
  // ——— `[` / `]` : paliers de taille (⌘ 1 %, seul 5 %, ⇧ 10 %) et d'opacité
  // (⇧⌘ 5 %). EN TÊTE du gestionnaire : ces paliers se distinguent justement
  // par leurs modificateurs, que le filtre `if (metaKey || ...) return`
  // ci-dessous écarterait. Autorisés PENDANT un geste (ils ne touchent qu'aux
  // réglages du PROCHAIN trait — le trait en cours a figé les siens au posé).
  //
  // EXCEPTION ASSUMÉE : ce bloc sort par `return` AVANT l'`endNudge()` commun,
  // donc un crochet ne referme PAS une salve de flèches en cours. C'est bénin,
  // mais par un invariant EXTÉRIEUR à ce bloc et non par quelque chose qu'il
  // ferait : une salve exige une SÉLECTION, une sélection exige l'outil LASSO,
  // et sous le lasso `sizeStep`/`opacityStep` renvoient tous deux `null` — la
  // touche ne change donc rien à un état que la salve pourrait contredire. Si
  // un jour les paliers agissent sous le lasso (ou la sélection sous une
  // brosse), il faudra refermer la salve ici. ———
  {
    const dir = dansUnChamp(e) ? 0 : sensCrochet(e)
    if (dir !== 0) {
      // ⌘[ / ⌘] = page précédente/suivante du navigateur : sans ça, un palier
      // fait QUITTER le dessin.
      e.preventDefault()
      const cmd = e.metaKey || e.ctrlKey
      /**
       * ARRANGE (T13) prend les crochets À COMMANDE quand une sélection VIT —
       * ⌘] / ⌘[ pour un rang, ⇧⌘] / ⇧⌘[ pour les extrêmes, la convention
       * d'Illustrator. Ce n'est PAS une collision résolue à l'arbitrage : c'est
       * une touche MORTE qu'on remplit.
       *
       * La preuve tient en deux pas. Une sélection vivante implique un outil de
       * sélection (`tools.install` appelle `clearSelection` dès qu'on en sort —
       * la garde `estOutilSelection`), et sous un outil de sélection
       * `sizeStep`/`opacityStep` rendent `null` (ils sortent sur
       * `estOutilSelection`) : les deux raccourcis ne faisaient donc RIEN, pas
       * même un toast, dans exactement l'état où Arrange les réclame. Mesuré au
       * banc avant le diff, sélection vivante : `null` des deux côtés.
       *
       * Sans sélection, rien ne change : les paliers de taille et d'opacité
       * gardent leurs quatre combinaisons, au bit près.
       */
      if (cmd && hasSelection()) {
        // MÊME verrou de geste que ⌘Z, ⌘C/⌘X, ⌘J : réordonner sous un
        // glissement remonterait les traits que le geste tient encore.
        if (gestureActive()) return
        arrangerSelection(
          e.shiftKey ? (dir > 0 ? 'avant' : 'arriere') : dir > 0 ? 'monter' : 'descendre',
        )
        return
      }
      const lib =
        cmd && e.shiftKey
          ? tools.opacityStep(dir, 0.05)
          : tools.sizeStep(dir, cmd ? 0.01 : e.shiftKey ? 0.1 : 0.05)
      // `null` = l'outil courant n'a pas ce réglage (lasso, ou opacité de
      // gomme = vague 4.4) : son curseur est déjà GRISÉ dans la sidebar, c'est
      // lui l'indicateur — on n'ajoute pas un message par touche refusée.
      if (lib !== null) toast((cmd && e.shiftKey ? 'Opacité ' : 'Taille ') + lib)
      return
    }
  }
  // ——— flèches = NUDGE de la sélection : 1 px écran, ×10 avec Maj ———
  if (
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey &&
    !dansUnChamp(e) &&
    (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown')
  ) {
    // Jamais de défilement ni de déplacement de focus, sélection ou pas : le
    // canvas occupe tout l'écran et une flèche n'y a pas d'autre sens.
    e.preventDefault()
    const pas = e.shiftKey ? NUDGE_PX_MAJ : NUDGE_PX
    if (e.key === 'ArrowLeft') nudgeSelection(-pas, 0)
    else if (e.key === 'ArrowRight') nudgeSelection(pas, 0)
    else if (e.key === 'ArrowUp') nudgeSelection(0, -pas)
    else nudgeSelection(0, pas)
    return
  }
  // Toute AUTRE touche referme la salve de flèches : son pas d'undo est déjà
  // poussé, mais ses traits doivent rentrer au champ avant qu'un ⌘Z, un Suppr
  // ou un ⌘X ne les reprenne. No-op hors salve.
  endNudge()
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    // Pendant un geste, la pile ne se dépile PAS (comportement Procreate) : le
    // geste a pu muter le document à son pointerdown et ne pousse son op qu'au
    // lâcher — cf. `gestureActive`. Le raccourci est simplement ignoré.
    if (gestureActive()) return
    // Un AJUSTEMENT en cours gèle aussi la pile (9.1), et lui le DIT : son
    // aperçu a écrit des couleurs qu'aucune op ne porte encore.
    if (ajustGele()) return
    // Même garde qu'à la porte 1 : pile vide ⇒ rien à dépiler ⇒ rien à abandonner.
    if (e.shiftKey ? history.canRedo() : history.canUndo())
      abandonnerCheminOuvert() // porte 2/2 (cf. la fonction)
    if (e.shiftKey) history.redo()
    else history.undo()
    return
  }
  // ⌘C / ⌘X sur une sélection au lasso : copier/couper vers un nouveau
  // calque (sans sélection, on laisse le navigateur faire son copier)
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && hasSelection()) {
    const k = e.key.toLowerCase()
    if (k === 'c' || k === 'x') {
      e.preventDefault()
      // VERROUILLÉ pendant un geste, comme undo/redo (`gestureActive`) : copier
      // ou couper en plein glissement pousse une op AU MILIEU d'un geste qui
      // poussera la sienne au lâcher, et le couper supprime sous le geste des
      // traits que ce geste est en train de déplacer. Contrairement à Suppr, ce
      // raccourci n'a jamais eu de sémantique définie en cours de geste.
      if (gestureActive()) return
      copySelectionToNewLayer(k === 'x')
      return
    }
    /**
     * ⌘J — RECOLLER (T11). Dans le même bloc que ⌘C/⌘X parce qu'il partage
     * leurs trois conditions : une sélection vivante, aucun modificateur en
     * plus, et le verrou de geste (recoller pousse une op au milieu d'un geste
     * qui poussera la sienne au lâcher, et fait mourir sous lui les traits
     * qu'il déplace).
     *
     * Collisions vérifiées par grep sur les huit `keydown` du projet : aucun
     * autre n'écoute `j`. ⌘J ouvre les téléchargements dans Chrome — d'où le
     * `preventDefault`, comme pour ⌘[ / ⌘].
     */
    if (k === 'j') {
      e.preventDefault()
      if (gestureActive()) return
      joindreSelection()
      return
    }
  }
  /**
   * ⌘G / ⇧⌘G — GROUPER / DÉGROUPER des traits (T14).
   *
   * Hors du bloc ci-dessus parce qu'il exige `!e.shiftKey`, et que ⇧⌘G est
   * précisément la moitié « dégrouper » du raccourci. Collisions vérifiées par
   * grep sur les huit `keydown` du projet : aucun autre n'écoute `g`. ⌘G est
   * « rechercher le suivant » dans Chrome, d'où le `preventDefault`.
   *
   * `dansUnChamp` : dans un renommage de calque, ⌘G doit rester au navigateur.
   */
  if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'g' && !dansUnChamp(e)) {
    e.preventDefault()
    if (gestureActive()) return
    if (!hasSelection()) {
      toast('Sélectionne des traits à grouper')
      return
    }
    if (e.shiftKey) degrouperSelection()
    else grouperSelection()
    return
  }
  /**
   * ⌘A / ⇧⌘A (T7) — tout sélectionner / désélectionner.
   *
   * Hors du bloc ⌘C/⌘X juste au-dessus, qui exige `hasSelection()` : ⌘A n'a
   * justement de sens que quand il n'y a rien de sélectionné. Portée = le
   * CALQUE ACTIF (choix Procreate, cf. `dansCalqueActif`).
   *
   * `dansUnChamp` d'abord : dans un renommage de calque ou le champ
   * hexadécimal, ⌘A doit rester « tout sélectionner le TEXTE ». Vérifié par
   * grep sur les huit `keydown` du projet : aucun autre n'écoute `a` avec ⌘
   * (les sept autres sortent sur `metaKey`).
   */
  if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'a' && !dansUnChamp(e)) {
    e.preventDefault()
    // MÊME verrou de geste que ⌘Z et ⌘C/⌘X : remplacer la sélection sous un
    // glissement laisserait le geste sur des traits qu'il ne tient plus.
    if (gestureActive()) return
    if (!e.shiftKey) toutSelectionner()
    else if (hasSelection()) {
      clearSelection()
      toast('Sélection vidée')
    }
    return
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return
  const t = e.target as HTMLElement | null
  if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return
  if (e.key === 'd') debug.toggle()
  // raccourcis façon Procreate : L = calques, C = couleurs (verrou → k)
  if (e.key === 'l' || e.key === 'L') togglePopover('calques')
  if (e.key === 'c' || e.key === 'C') togglePopover('palette')
  // `!e.repeat` : une touche MAINTENUE répète son `keydown` à la cadence du
  // système (~30 Hz). Sur une BASCULE, chaque répétition inverse l'état — le
  // verrou clignoterait et réécrirait classe et ARIA trente fois par seconde.
  // Même filtre que `q` vingt lignes plus bas, pour la même raison.
  if (e.key === 'k' && !e.repeat) setThicknessLock(!thicknessLock)
  /**
   * `⇧R` : REDRESSER le canevas (T24) — le jumeau clavier de la pastille, même
   * chemin, même message. `r` seul reste LIBRE pour la rotation à la souris
   * (`nav.ts` n'arme son latch que sans modificateur), donc les deux touches
   * ne se marchent pas dessus : `r` tenu tourne, `⇧R` remet droit.
   *
   * `!e.repeat` comme `k` et `F` : maintenue, la touche rejouerait le toast
   * trente fois par seconde pour un canevas déjà droit.
   */
  if (e.key === 'R' && !e.repeat) redresserCanevas()
  /**
   * `F` : AJUSTER À L'ÉCRAN (12), et re-taper revient à la vue précédente.
   *
   * `!e.repeat` pour la même raison que `k`, en plus cher : maintenue, la
   * touche ferait osciller la CAMÉRA entre cadrage et retour à 30 Hz, en
   * repayant à chaque fois le balayage O(n) de la bbox du document.
   *
   * REFUSÉ pendant un geste, avec un message — comme `q` et le changement
   * d'outil. Deux raisons, pas une : un glissement de sélection suit la pointe
   * en px ÉCRAN, donc déplacer la caméra sous lui décalerait l'encre ; et
   * `camera.update` est de toute façon GELÉ pendant ces gestes (garde du
   * ticker), si bien que le cadrage ne s'appliquerait qu'au lâcher — la caméra
   * sauterait après coup, sans que rien ne le relie au `F` tapé avant.
   */
  if ((e.key === 'f' || e.key === 'F') && !e.repeat) {
    // ⇧F = PLEIN ÉCRAN (T7), f = cadrer. La majuscule pour le mode, la minuscule
    // pour le geste courant : le raccourci le plus fréquent garde la frappe la
    // plus légère, et le mode le plus englobant demande un modificateur.
    // Le juge n'a pas d'écran tactile — sans ce raccourci, le plein écran ne
    // serait atteignable que par un geste qu'il ne peut pas produire.
    if (e.shiftKey) setPleinEcran(!pleinEcranActif())
    else if (gestureActive()) toast('Terminez le geste pour cadrer')
    else fitToInk()
  }
  /**
   * `q` : QUICKMENU RADIAL (4.10). La même touche ouvre et ferme.
   *
   * `e.repeat` est FILTRÉ, et ce n'est pas un détail : une touche maintenue
   * répète son `keydown` à la cadence du système, et le menu se serait ouvert
   * et refermé plusieurs fois par seconde — c'est-à-dire que le mode « maintien
   * + glisser + relâcher », qui est justement celui de la mémoire musculaire,
   * n'aurait jamais pu exister.
   *
   * VERROUILLÉ pendant un geste, par le même prédicat que ⌘Z, les boutons
   * Annuler/Rétablir et le changement d'outil (`gestureActive`) : ses actions
   * mutent calques et sélection, et le refus est ANNONCÉ — une touche muette
   * laisserait croire que le raccourci n'existe pas (règle UX de Reda).
   */
  if ((e.key === 'q' || e.key === 'Q') && !e.repeat) {
    if (!isQuickOpen() && gestureActive()) toast('Terminez le geste pour ouvrir le menu')
    else toggleQuick(true)
  }
  // `?` : aide-mémoire des raccourcis — la même touche ouvre ET ferme.
  if (e.key === '?') toggleAide()
  // Suppr N'EST PAS verrouillé pendant un geste, contrairement à ⌘Z et ⌘X/⌘C :
  // « Suppr la pointe posée » est un comportement VOULU et validé (3E — cf. le
  // commentaire de `deleteSelection`, qui remet d'abord la sélection à sa
  // place). Il est sûr depuis que `materializeSelection` scelle l'intention de
  // fusion AVANT sa sortie « rien à découper » : la découpe reste son pas
  // d'undo, la suppression est le suivant, et le lâcher ne pousse plus de
  // `move` (le geste est mort avec la sélection).
  if ((e.key === 'Backspace' || e.key === 'Delete') && hasSelection()) {
    e.preventDefault()
    deleteSelection()
  }
  // ⏎ ferme le chemin de sélection ouvert (T5) — la seconde sortie « valider »,
  // celle qui ne demande pas de viser un nœud de 7 px. Gardée par `dansUnChamp`
  // comme les flèches : renommer un calque se termine aussi par Entrée.
  if (e.key === 'Enter' && chemin !== null && !dansUnChamp(e)) {
    e.preventDefault()
    fermerChemin()
    return
  }
  if (e.key === 'Escape') {
    /**
     * Le QuickMenu d'abord — mais l'ORDRE de ces trois lignes n'est PAS ce qui
     * décide du comportement, et le commentaire qui prétendait le contraire
     * était faux (il invoquait un empilement qui, à l'époque, plaçait le menu
     * SOUS les panneaux). Ce qui décide, c'est que les trois s'excluent
     * mutuellement : chacun ferme les deux autres en s'ouvrant, donc au plus un
     * est ouvert quand Échap arrive, et un seul de ces trois appels peut rendre
     * vrai. L'ordre ne survit ici que comme préférence si l'exclusion venait à
     * être rompue.
     */
    /**
     * ÉCHAP REMONTE D'UN CRAN DANS L'AJUSTEMENT (9.9) avant d'en sortir : en
     * Peindre ou en Gomme, il rend le sous-mode « Régler » et le mode reste
     * ouvert ; en Régler, il n'a rien à consommer et l'annulation suit son
     * cours, ligne suivante. C'est l'ordre habituel des modes empilés — on
     * quitte le plus intérieur d'abord — et c'est ce que la ligne d'aide de la
     * barre annonce pendant qu'on peint.
     */
    if (ajustEchapSousMode()) {
      toast('Retour au réglage — le masque peint est gardé')
      return
    }
    // L'AJUSTEMENT (9.1) EN PREMIER : c'est le seul mode qui tient le posé du
    // canvas, et sa sortie est ANNULER (arbitrage 3 — rien ne s'engage en
    // silence), ce que sa barre annonce avant. Il rend les couleurs de base
    // au bit ; le pas d'annulation, lui, n'a jamais été poussé.
    if (fermerAjust(false)) {
      toast('Ajustement annulé — les couleurs sont revenues')
      return
    }
    // Le CHOIX DE RÉGION (7.8) ensuite : c'est un mode modal à voile, et Échap
    // en est la sortie que sa barre annonce. Il passe avant les panneaux parce
    // qu'il recouvre tout l'écran, y compris eux.
    if (fermerRegion()) {
      toast('Choix de région abandonné')
      return
    }
    // L'AJUSTEMENT de la référence (7.9) : même règle que le mode région — un
    // état modal se referme avant que la touche n'aille toucher au document.
    if (fermerAjustement()) {
      toast('Ajustement de la référence terminé')
      return
    }
    // PLEIN ÉCRAN (T7) — la sortie la plus attendue, donc tôt dans la chaîne :
    // masquer toute l'interface est l'état le plus "intérieur" qu'Échap puisse
    // avoir à défaire, et le rendre avant de toucher à la sélection évite qu'un
    // seul Échap fasse deux choses.
    if (sortirPleinEcran()) return
    if (closeQuick()) return
    // Les panneaux PLEINS ensuite : Échap referme ce qui flotte PAR-DESSUS
    // avant de toucher au document. Le registre (7.4) les tient tous — l'aide,
    // le Studio, la Galerie — et rend vrai s'il avait quelque chose à fermer.
    if (fermerPanneauxPleins()) return
    /**
     * LE TRAIT DE BROSSE S'ANNULE ICI (constat D4) — et c'est neuf.
     *
     * `cancelStroke` existait, marchait, et n'avait qu'UN appelant : le second
     * doigt de `nav.ts` (aujourd'hui `abandonGeste`), dans une branche
     * `pointerType === 'touch'` à DEUX DOIGTS. Au stylet et à la souris, un
     * tracé en cours n'avait donc AUCUNE sortie — une cristallisation
     * QuickShape non voulue ne se défaisait qu'en terminant le trait qu'on sait
     * faux, puis en le défaisant (⌘Z est verrouillé pendant le geste). C'est la
     * règle UX de Reda prise en défaut : jamais d'état sans sortie.
     *
     * `return` — et c'est la divergence assumée avec le lasso juste en dessous,
     * qui, lui, tombe volontairement dans `clearSelection` (annuler son tracé ET
     * sa sélection est UNE seule intention). Un trait de brosse n'a rien à voir
     * avec la sélection : lui faire vider la sélection au passage serait le
     * « un seul Échap fait deux choses » que ce bloc évite déjà pour le plein
     * écran.
     *
     * Le relâché qui suivra traverse `handlePointerUp` sans rien poser : plus de
     * `drawing`, donc plus aucune branche, et `endStroke` sort à sa garde.
     */
    if (drawing) {
      cancelStroke()
      return
    }
    /**
     * LA GOMME AU TRAIT SORT PAR LA MÊME TOUCHE, et c'était le seul geste du
     * projet à n'en avoir aucune : ni Échap ni ⌘Z (verrouillé par
     * `gestureActive`) ne l'arrêtaient, elle mordait jusqu'au relâché. C'est la
     * règle UX de Reda prise en défaut — jamais d'état sans indicateur ni
     * sortie.
     *
     * Ce qu'Échap fait ici, et pas plus : il ARRÊTE la gomme. Il ne rend pas
     * les traits déjà effacés — même contrat que le trait de brosse, dont
     * `abortGestures` garde l'encre posée —, mais `finGomme` pousse leur pas
     * d'annulation, donc ⌘Z les rend au coup suivant.
     *
     * `return` pour la raison du bloc au-dessus : la gomme n'a rien à voir avec
     * la sélection, et un seul Échap ne fait qu'une seule chose.
     */
    if (erasing) {
      finGomme()
      gesturePointer = -1 // le porteur meurt avec le geste (leçon n°71)
      return
    }
    /**
     * LE TRACÉ DE LASSO S'ANNULE ICI (T5) — c'était le seul geste de SÉLECTION
     * dont Échap ne faisait rien : la touche vidait la sélection, le tracé
     * continuait sous la pointe, et le relâché sélectionnait quand même. Mesuré
     * en A/B au stash avant le correctif : 1 trait sélectionné après le relâché,
     * des deux côtés.
     *
     * Une seule sortie pour les deux états de la T5, et c'est voulu : Échap
     * annule le tracé EN COURS comme le chemin EN ATTENTE (que `clearSelection`
     * referme juste en dessous). Le geste meurt ici — les `pointermove` qui
     * suivent ne trouvent plus `lassoActive` et le relâché ne sélectionne rien.
     */
    if (lassoActive) {
      lassoActive = false
      lassoPts = []
      lassoBaseLen = 0
    }
    // LA LAME (T20) s'annule par la même touche et pour la même raison, en plus
    // forte : un tracé de coupe abandonné ne doit surtout pas trancher au
    // relâché. Le geste meurt ici — les `pointermove` suivants ne trouvent plus
    // `cutActive`, et `handlePointerUp` passe devant sa branche.
    if (cutActive) {
      cutActive = false
      cutPts = []
      cutGfx.clear()
    }
    // Échap DÉSARME le booléen (T7) : c'est la sortie que la règle UX exige
    // pour tout état armé, et la seule qui ne demande pas de retrouver le
    // bouton. Ici et pas dans `clearSelection` — celle-ci est appelée au DÉBUT
    // de chaque sélection, elle effacerait l'armement avant son application.
    selMemo = null
    if (selBool !== null) {
      selBool = null
      syncBoolButtons()
      toast('Composition désarmée')
    }
    /**
     * ET C'EST ELLE QUI ÉTEINT LES GESTES — six d'un coup, sans qu'aucun soit
     * nommé ici. La liste est écrite parce qu'elle s'est déjà fait lire de
     * travers : la relecture adverse a signalé qu'Échap « n'éteint pas
     * `movingSel` », ce qui est vrai à la lettre de ce bloc et faux dans les
     * faits (mesuré par le dégât — la caméra converge de 298,85 px au repos, de
     * 0 pointe posée dans la boîte, et de nouveau 298,85 après Échap). Un
     * appel dont l'effet ne se lit qu'en ouvrant la fonction est un appel qu'on
     * relit mal, et la ceinture qu'on serait tenté d'ajouter ferait un second
     * écrivain pour un invariant qui n'en a qu'un.
     *
     * `clearSelection` referme, dans cet ordre : la salve de flèches
     * (`endNudge`), le DÉPLACEMENT armé ou en cours (`cancelSelectionMove`, qui
     * remet aussi les traits à leur place), la TRANSFORMATION (`cancelXform`),
     * le glissement hors champ de chunks (`endSelectionDrag`), les DÉCOUPES EN
     * ATTENTE (`cancelPendingSplits`), et l'Automatic (`finAutoGeste`).
     */
    clearSelection()
    // Échap fait place nette : les popovers ET le compagnon détaché (`false`).
    // C'est la sortie universelle — sans elle, une fenêtre flottante serait un
    // état sans sortie.
    togglePopover(null, false)
    // Échap ferme TOUT état en attente : la pipette armée en est un, et le
    // popover qui porte son bouton vient justement de se refermer.
    if (pipetteArmed) setPipette(false)
    // Et la loupe née d'un simple `⌥` tenu, qui n'arme pas la pipette : elle
    // s'éteint par la même touche que tout le reste.
    else finLoupe()
  }
})

/**
 * Relâché de `q` — la seconde moitié de la sémantique du QuickMenu : au-delà de
 * son seuil, un MAINTIEN valide le secteur survolé (mémoire musculaire) ; en
 * deçà, c'était un tap et le menu reste ouvert jusqu'au choix.
 *
 * Aucun filtre de champ de saisie ICI, et la raison n'est pas locale : c'est le
 * `keydown` plus haut qui est déjà écarté par la garde INPUT/SELECT/TEXTAREA,
 * si bien qu'un `q` tapé dans un renommage de calque n'ouvre rien — `ouvert`
 * reste faux et `ouvertA` nul, et `relacherQuick` sort sur ces deux-là. La
 * propriété tient donc par le gestionnaire d'à côté ; si sa garde bougeait, ce
 * relâché-ci n'aurait plus rien pour le protéger.
 */
window.addEventListener('keyup', (e) => {
  if (e.key === 'q' || e.key === 'Q') relacherQuick()
  // `⌥` relâché : la loupe qu'il faisait vivre s'éteint MÊME SI la pointe ne
  // bouge plus. Sans ce relâché, elle attendrait un `pointermove` pour
  // disparaître — un état survivant à son geste, et un `readPixels` par frame
  // pendant tout ce temps. La pipette ARMÉE, elle, ne dépend pas de la touche :
  // `loupeArmee` la garde vivante, et sa sortie reste Échap ou le clic.
  if (e.key === 'Alt' && !pipetteArmed) finLoupe()
})

// Hook de dev (tests automatisés, inspection console).
;(window as unknown as Record<string, unknown>).__encre = {
  camera,
  /**
   * LA PROFONDEUR COMPOSÉE (phase 2, T1) — l'étage, le zoom LOCAL, et le
   * `log₂` du zoom TOTAL.
   *
   * ⚠️ ELLE EXISTE PARCE QUE L'ÉCRAN NE PEUT PAS RÉPONDRE. Une bascule d'étage
   * est INVISIBLE par construction (c'est toute la promesse de la tranche) :
   * aucun pixel ne dit si la caméra est à l'étage 0 ou 1, ni combien de
   * bascules ont eu lieu. Un mécanisme qu'on ne peut pas interroger est un
   * mécanisme qui peut mourir en silence — et celui-ci l'a fait pendant une
   * heure : posé en fin d'`update`, il n'était jamais atteint (la fonction sort
   * tôt dès que la pose est stabilisée), `bascules` restait à 0, et RIEN à
   * l'écran ne l'aurait dit.
   *
   * `log2` est une ADDITION D'EXPOSANTS : elle ne déborde pas là où le `zoom`
   * nombre finit par saturer. C'est la seule grandeur qu'on ait le droit
   * d'afficher en profondeur, et le HUD la lira quand il l'affichera.
   */
  /**
   * LA TABLE DES NŒUDS, telle que le document la porte (T3) — plus l'auto-test
   * de sa relecture défensive. Sans cette sonde, « un fichier trafiqué ne peut
   * pas faire perdre de l'encre » resterait une phrase.
   */
  /** LA RÈGLE de relecture d'un `nd`, exposée telle quelle : c'est la seule
   * façon pour le banc d'exercer une chaîne, que le typecheck rend
   * inexprimable au site d'appel. */
  ndValide,
  noeuds: () => ({
    taille: camera.table.taille,
    entrees: camera.table.entrees(),
    ndInconnus,
    defensif: noeudsSelfTest(),
  }),
  etageCam: () => ({
    node: camera.node,
    bascules: camera.bascules,
    ...camera.profondeur(),
    // Le zoom TOTAL tel que tout le moteur le lit — pour que le banc puisse
    // vérifier que la composition et l'accesseur disent la même chose.
    zoomTotal: camera.zoom,
    butee: camera.buteeZoom,
    plafond: camera.buteeEffective,
    // Le produit surveillé par le rebasage d'origine flottante ET son seuil :
    // sans eux, un banc qui lit le `null` de `rebaseIfNeeded` ne sait pas s'il
    // observe le REFUS hors racine ou un seuil simplement pas atteint.
    produitRebase: camera.produitRebase,
    seuilRebase: camera.seuilRebase,
  }),
  strokes,
  /**
   * SONDE DU RÉ-ANCRAGE (zoom profond, phase 1, T2) — `docs/zoom-profond.md`
   * §2.4 l'exige NOMMÉMENT, et pour une raison précise : « un livelock est
   * masqué par le budget de temps ; seul un compteur le dénonce ». `retess`
   * doit rester à ZÉRO dans la plage de zoom ordinaire, et ne monter que d'UN
   * par franchissement de LOD.
   *
   * `pireA` est la grandeur du déclencheur (px ÉCRAN) sur les traits ré-ancrés,
   * et `erreurPx` ce qu'elle vaut une fois passée au quantum f32 : c'est la
   * forme que `precisionEcran()` prendra en T4, pas encore son contrat.
   */
  reancrage: () => {
    let pireA = 0
    /**
     * LA GÉOMÉTRIE QUE LES LOUPES TIENNENT, en sommets et en triangles — un
     * COMPTE, jamais une durée : c'est la seule grandeur de coût qu'un banc
     * headless puisse rendre honnêtement (le GPU d'une fenêtre sans écran ne
     * dit rien de celui de Reda), et c'est elle qui décide du sort de la
     * tranche T3 (le clip O(visible)). Lue sur les meshes POSÉS, pas
     * re-dérivée : une seconde dérivation mesurerait autre chose que ce qui
     * est à l'écran (leçon n°66).
     */
    let sommets = 0
    let triangles = 0
    for (const s of ancresLoupe.keys()) {
      pireA = Math.max(pireA, aRendu(s))
      const g = s.mesh?.geometry
      if (g === undefined) continue
      sommets += g.positions.length / 2
      triangles += g.indices.length / 3
    }
    return {
      actifs: ancresLoupe.size,
      sommets,
      triangles,
      retess: loupeRetess,
      /** T3 — les deux causes de re-tessellation, SÉPARÉES (cf.
       * `loupeRetessFenetre`) : `retess` = la grille d'ancre a bougé,
       * `retessFenetre` = la fenêtre de clip ne couvrait plus la vue. */
      retessFenetre: loupeRetessFenetre,
      /** Géométries VIDES rendues par le clip (cf. `loupeVides`) — un compte qui
       * monte PAR FRAME est la boucle de montage que la garde a trouvée. */
      vides: loupeVides,
      /** La largeur de la fenêtre de clip en écrans, et si le clip est armé —
       * un banc qui juge un rendu doit pouvoir dire dans quel régime il l'a
       * jugé (`?fenetreM=`, `?fenetre=0`). */
      fenetreM: LOUPE_FENETRE_M,
      fenetreArmee: clipFenetreActif,
      /** PRISES et RENDUS cumulés — le travail que `retess` ne voit pas (cf.
       * `loupePoses`). Un battement au seuil se lit ICI et nulle part ailleurs. */
      poses: loupePoses,
      rendus: loupeRendus,
      plafond: LOUPE_MAX,
      plafondAtteint: loupePlafond,
      seuilHaut: LOUPE_A_HAUT,
      seuilBas: LOUPE_A_BAS,
      /** L'HYSTÉRÉSIS, publiée plutôt que déduite par l'appelant : c'est elle
       * que le cas de battement fait varier, et une sonde qui laisse recalculer
       * son propre rapport laisse deux versions de la vérité (leçon n°66). */
      hysteresis: LOUPE_A_HAUT / LOUPE_A_BAS,
      /** La précision d'écran de la pose (T4) — la MÊME fonction que le clamp
       * pourra consulter, jamais une seconde dérivation pour le banc. */
      precision: precisionEcran(),
      pireA,
      erreurPx: pireA * 2 ** -24,
      ids: [...ancresLoupe.keys()].map((s) => s.id),
    }
  },
  app,
  tiles,
  index,
  tools,
  history,
  layers: stack,
  stack,
  /** Les commandes du panneau de calques, TELLES QUE ses boutons les appellent
   * (8.5) : un banc qui bascule un drapeau à la main prouverait un chemin que
   * l utilisateur n a pas. */
  layerHooks: layerOps,
  /**
   * LES POIGNÉES DE LA BOÎTE DE SÉLECTION, en px écran — sonde de banc, lecture
   * seule. Elle rend ce que `handlePositions` rend au moteur, PAS une seconde
   * dérivation : un banc qui recalculerait la boîte depuis les bornes des traits
   * saisirait à côté dès que la boîte tourne, et son échec se lirait « le geste
   * n'a rien fait » au lieu de « la sonde vise mal » (leçon n°66).
   * `null` = aucune sélection, ce qui est une réponse et pas une erreur.
   */
  poignees: () => {
    const b = selectionBBoxWorld()
    return b === null ? null : handlePositions(b)
  },
  state: () => ({
    farMode,
    mounted: mounted.length,
    queue: mountQueue.length,
    selection: selected.size,
    /** Découpes EN ATTENTE (point 7) : un lasso à cheval en arme une par trait
     * parent et ne mute RIEN — `strokes.length` doit rester inchangé tant que
     * ce compteur n'est pas retombé à 0 par matérialisation. */
    decoupesEnAttente: pendingSplits.size,
    /** CHEMIN DE SÉLECTION OUVERT (T5) : ses sommets et son régime de taps, ou
     * `null` au repos. Une VUE d'un état existant, pas un second état — c'est
     * la seule façon de répondre, au banc comme au gate, à « pourquoi ce tap
     * n'a-t-il pas fait ce que j'attendais ? » sans lire une closure. */
    cheminOuvert: chemin === null ? null : { sommets: chemin.length / 2, mode: tools.selMode },
    /** Salve de flèches EN COURS (4.2) : ses traits vivent sur un mesh, hors du
     * champ de chunks, et son pas d'undo est encore amendable. Doit retomber à
     * faux au plus tard 500 ms après la dernière touche — c'est ce que le banc
     * du nudge vérifie avant de mesurer quoi que ce soit au pixel. */
    nudge: nudgeActive,
    calques: stack.layers().map((l) => ({ ...l })),
    actif: stack.activeId,
    composite: stack.isComposite,
    /** Replis du tri d'empilement (moteur-ordre) : doit rester à 0. */
    orderFallbacks: orderFallbackCount(),
    /** Compteur d'ordre du document, et sa consommation du PLANCHER DE
     * PROFONDEUR (`Chunk.depthFor` sature vers 1,2 M d'unités d'`order`).
     * On mesure `nextOrder` en absolu, pas son écart avec `strokes.length` :
     * l'écart mélange deux unités et s'INVERSERA dès la découpe (un morceau
     * prend un `order` fractionnaire dans le créneau du parent, donc
     * `strokes.length` avance sans que `nextOrder` bouge). C'est ce seuil
     * absolu qui déclenchera la recompaction explicite. */
    nextOrder,
    plancherOrdre: +(nextOrder / ORDER_PLANCHER).toFixed(5),
  }),
  /**
   * COMPRESS ZINDEXES (T12) à la demande — l'instrument de banc, et le point
   * d'entrée qu'Arrange (T13) appellera à son propre seuil.
   *
   * `simuler` (défaut) ne touche à RIEN : il rend seulement ce que la
   * recompaction gagnerait. C'est ce qui permet de mesurer la dette d'un
   * document sans la payer, et de prendre l'empreinte AVANT/APRÈS d'un même
   * document au banc.
   *
   * Hors HISTORIQUE, et c'est écrit : la recompaction ne change rien de visible
   * (elle préserve strictement l'empilement, cf. `compacterOrdres`), donc un pas
   * d'undo n'aurait rien à montrer. Elle REFUSE pendant un geste ou sur une
   * sélection vivante : reconstruire le champ sous un glissement laisserait le
   * geste sur des meshes démontés.
   */
  compressOrders: (simuler = true) => {
    const distincts = new Set(strokes.map((s) => s.order)).size
    const avant = nextOrder
    if (simuler) return { simule: true, avant, apres: distincts, gagne: avant - distincts, traits: strokes.length }
    if (gestureActive() || hasSelection()) {
      return { refus: 'geste ou sélection en cours — recompacter reconstruirait le champ sous eux' }
    }
    const t0 = performance.now()
    const gagne = compresserOrdres('sonde', true)
    return {
      simule: false,
      avant,
      apres: nextOrder,
      gagne,
      traits: strokes.length,
      ms: +(performance.now() - t0).toFixed(2),
    }
  },
  /** Empreinte d'EMPILEMENT du document : les ids rangés comme les rangerait la
   * cuisson à plat du champ lointain (calque, puis `order`). C'est la grandeur
   * que `compressOrders` doit laisser STRICTEMENT identique — comparer les
   * `order` eux-mêmes ne prouverait rien (ils changent tous, c'est le but). */
  ordreEmpreinte: () => {
    const ids = strokes.filter((s) => !s.deleted).map((s) => s.id)
    sortIdsByLayerThenOrder(ids, strokes, (layerId) => stack.orderIndex(layerId))
    return ids
  },
  /**
   * COÛT DU DERNIER RELÂCHÉ DE LASSO (bloquante T3) — la grandeur qui manquait.
   *
   * `payants / candidats` est ce qui TRANCHE : la milliseconde est bruitée d'une
   * machine à l'autre, le ratio de discrimination non. Il valait 96,8 % avant le
   * garde `anyBord` ; sur un lasso qui enferme sans chevaucher il doit tomber au
   * voisinage du seul ensemble qui a quelque chose à couper. `banc:cout-lasso`
   * le verrouille, avec sa contre-preuve.
   */
  coutLasso: () => ({ ...lassoCout }),
  /** Auto-test du tri d'empilement des tuiles (moteur-ordre Temps 2) : le tri
   * par base doit être ÉGAL au comparateur de référence sur des `order`
   * fractionnaires — que le document courant n'en contient pas encore. */
  orderSort: (cases?: number) => orderSortSelfTest(cases),
  /**
   * PRÉFÉRENCES (vague 10, T1) — l'auto-test de la lecture défensive, de
   * l'invariant du tap, et l'état courant.
   *
   * `prefs(1)` est la CONTRE-PREUVE : balayage et plancher désarmés, les cas qui
   * les exercent DOIVENT passer au rouge — mesuré, 8 échecs sur 15, dont la
   * première répétition qui retombe à 75 ms, DANS la durée d'un tap. Un
   * auto-test qu'on n'a jamais vu échouer ne mesure que du silence (leçon n°75,
   * temps 1). Le compte est cité avec son domaine : il bougera si des cas
   * s'ajoutent, et c'est `prefs()`/`prefs(1)` qui font foi, pas ce chiffre.
   */
  prefs: (saboter = 0) => prefsSelfTest(saboter),
  prefsValeurs: () => prefsCourantes(),
  /**
   * GESTES (vague 10, T5). `gestes(1)` laisse la QUEUE de la table à zéro —
   * l'erreur naturelle, celle qui perdrait en silence les taps de six doigts et
   * plus, que le trackpad d'un Mac sait produire. Les deux cas de queue doivent
   * alors passer au rouge (leçon n°75, temps 1).
   */
  gestes: (saboter = 0) => gestesSelfTest(saboter),
  /** La TABLE CHAUDE telle que `nav.ts` la lit — une copie, pour qu'une sonde
   * ne puisse pas muter ce qu'elle mesure. */
  gestesTable: () => Array.from(tapVers),
  /**
   * APPARENCE (vague 10, T3) — l'auto-test de la RÉSOLUTION, et l'état courant.
   *
   * `apparence(1)` est la contre-preuve : il fait résoudre « Papier » comme
   * « Auto » (l'erreur qu'on ferait en fusionnant les deux états dérivés), et
   * les deux cas où le système et le papier DIVERGENT doivent alors passer au
   * rouge. Sans ces deux cas-là, un banc ne saurait pas distinguer les deux
   * états — il mesurerait leur ressemblance, pas leur différence (leçon n°85).
   */
  apparence: (saboter = 0) => apparenceSelfTest(saboter),
  apparenceEtat: () => ({
    portee: apparenceCourante(),
    generation: apparenceGeneration(),
    attribut: document.documentElement.dataset.apparence ?? null,
  }),
  /**
   * ANGLE DU CANEVAS (T22) — la SEULE écriture, et elle vit ici exprès.
   *
   * La tranche livre le modèle et son routage, pas un geste : aucun `pointer*`,
   * aucune touche, aucun bouton ne peut tourner le canevas. C'est ce qui rend
   * la promesse « angle 0 en production » vérifiable sans confiance — le champ
   * est inaccessible autrement que par cette fenêtre de banc, comme
   * `__encre.pipetteSabotage` ou `__encre.teinte`.
   *
   * Le geste, sa pastille de retour à 0° et ses crans arrivent en T24 ; c'est
   * LUI qui devra garantir qu'un retour à zéro est un `setAngle(0)` littéral et
   * pas un tour accumulé (cf. `Camera.setAngle`).
   *
   * Rend la lecture complète pour que le banc n'ait pas à recomposer l'état :
   * l'angle en radians ET en degrés, les deux membres dérivés, et le rectangle
   * monde que le culling va requêter — la grandeur du mur n°6.
   */
  setAngle: (rad = 0) => {
    camera.setAngle(rad)
    noterRotation()
    const [bx0, by0, bx1, by1] = camera.viewWorldBounds()
    return {
      rad: camera.angle,
      deg: +((camera.angle * 180) / Math.PI).toFixed(4),
      cos: camera.cosA,
      sin: camera.sinA,
      vueMonde: { x0: bx0, y0: by0, x1: bx1, y1: by1, aire: (bx1 - bx0) * (by1 - by0) },
    }
  },
  /**
   * LECTURE de la rotation (T24) — l'état complet en un appel, pour que le banc
   * n'ait pas à recomposer depuis trois endroits et pour que « pourquoi ce
   * geste n'a-t-il pas tourné ? » ait une réponse (leçon n°64).
   *
   * `redresser` est le MÊME chemin que la pastille et que `⇧R`, pas un
   * troisième : un banc qui appellerait `camera.setAngle(0)` en direct
   * prouverait quelque chose que l'utilisateur ne peut pas déclencher.
   */
  rotation: () => ({
    rad: camera.angle,
    deg: degresCanevas(),
    droit: camera.angle === 0,
    /** La pastille est-elle RENDUE ? Lu sur le style calculé, jamais sur une
     * variable qui prétendrait ce qu'elle affiche (leçon n°83). */
    pastilleVisible: getComputedStyle(pastilleRotEl).display !== 'none',
    pastilleTexte: pastilleRotEl.textContent,
    /** Le mémo de cadrage a-t-il survécu ? C'est l'héritage n°7, observable. */
    fitMemo: fitMemo !== null,
  }),
  redresser: () => {
    redresserCanevas()
    return camera.angle
  },
  /**
   * PORTÉE DE LA GOMME (T16a) — fenêtre d'inspection, sur le modèle de
   * `__encre.decoupeGarde()` : elle dit ce que le PROCHAIN coup de gomme
   * mordrait, et surtout POURQUOI chaque calque est dedans ou dehors.
   *
   * C'est l'instrument des contre-preuves de la rangée : « épargne le
   * verrouillé » et « épargne l'invisible » se lisent ici en un appel, au lieu
   * de se déduire d'une absence de pixels — une absence qui, elle, serait aussi
   * bien celle d'un bug (leçon n°64).
   *
   * READ-ONLY : elle rappelle `porteeGomme()`, le MÊME code que le posé, et ne
   * touche pas au latch du geste en cours (`geste`, qui rend la portée
   * réellement en vigueur, ou `null` hors geste).
   */
  porteeGomme: () => ({
    reglage: tools.eraserAllLayers ? 'tous' : 'actif',
    mode: tools.eraserMode,
    geste: eraseScope === null ? null : [...eraseScope],
    portee: porteeGomme(),
    calques: stack.layers().map((r) => ({
      id: r.id,
      nom: r.name,
      verrouille: r.locked === true,
      visible: stack.effVisible(r),
      mord: r.locked !== true && stack.effVisible(r),
    })),
  }),
  /**
   * SIMPLIFIER (T16b) — le bilan SANS MUTER, budget levé (contrairement à
   * l'aperçu du popover, qui s'arrête à `SIMPLIFY_BUDGET_PTS`). C'est la sonde
   * qui chiffre « −n % de points, déviation max x px » sur la sélection réelle,
   * à la tolérance qu'on lui donne, avant de décider de l'appliquer.
   */
  simplify: (tol = simplifyTol) => {
    const cibles = traitsASimplifier()
    const b = bilanSimplification(cibles, tol, Infinity)
    return {
      tol,
      max: SIMPLIFY_MAX_PX,
      traits: b.traits,
      ptsAvant: b.ptsAvant,
      ptsApres: b.ptsApres,
      retirePct: b.ptsAvant > 0 ? +((1 - b.ptsApres / b.ptsAvant) * 100).toFixed(1) : 0,
      deviation: +b.deviation.toFixed(4),
    }
  },
  /**
   * ACCROCHAGE (T19) — fenêtre d'inspection des deux interrupteurs et de leurs
   * bornes. `requetesTraits` est LA grandeur de la rangée : sur un tracé de 200
   * mouvements elle doit valoir 2 (le posé et le relâché), et le sabotage
   * ci-dessous doit la faire monter à 200 — sans quoi la borne ne serait qu'une
   * intention (leçon n°75).
   *
   * READ-ONLY : elle ne touche ni aux réglages ni aux candidats du glissement
   * en cours.
   */
  accrochage: () => ({
    magnetisme,
    traits: accrocheTraits,
    seuilBoitePx: SNAP_BOITE_PX,
    seuilTraitPx: ACCROCHE_TRAIT_PX,
    lignesMax: SNAP_LIGNES_MAX,
    scanMax: SNAP_SCAN_MAX,
    requetesTraits: accrocheRequetes,
    requetesBoite: snapRequetes,
    scanItems: snapScanItems,
    scanMs: +snapScanMs.toFixed(3),
    lignesBleues: [snapBleuX.length, snapBleuY.length],
    guideX: Number.isNaN(snapGuideXv) ? null : { v: snapGuideXv, jaune: snapGuideXj },
    guideY: Number.isNaN(snapGuideYv) ? null : { v: snapGuideYv, jaune: snapGuideYj },
    cranRotationDeg: xRotCran === null ? null : +((xRotCran * 180) / Math.PI).toFixed(3),
  }),
  /** Remet les compteurs à neuf : une borne se mesure sur une FENÊTRE, pas
   * depuis le chargement de la page. */
  accrochageReset: () => {
    accrocheRequetes = 0
    snapRequetes = 0
    snapScanItems = 0
    snapScanMs = 0
  },
  /** CONTRE-PREUVE de « une requête au posé, une au relâché » : arme la requête
   * DANS le gestionnaire de `pointermove`. Hors production. */
  accrochageSabotage: (on: boolean) => {
    accrocheSabotage = on
  },
  /** Auto-test de l'aller-retour hexadécimal → TSL → hexadécimal (vague 5 T4) :
   * il doit être stable AU BIT sur les pastilles, les sommets du cube RVB et un
   * millier de tirages déterministes — `echecs` doit valoir 0. */
  colorRoundTrip: (cases?: number) => colorRoundTripSelfTest(cases),
  /**
   * Auto-test de la DYNAMIQUE DE COULEUR (vague 5 T9). Quatre affirmations, et
   * chacune a sa contre-preuve par `saboter` (leçon n°75) :
   * `neutre.identique` + `neutre.tiragesConsommes === 0` (le neutre rend la
   * primaire au bit et ne touche pas l'aléa — `saboter=1` doit faire tomber les
   * deux) ; `parCanal.*.bouge` (aucun curseur mort) ; `borne.sousPlafond` avec
   * `horsGrille === 0` (la grille de 5 bits/canal borne `textureCache` à 32 768
   * entrées — `saboter=2` retire la quantification et doit faire exploser le
   * compte) ; `deterministe` (même graine, même suite).
   */
  colorDyn: (saboter?: number, tirages?: number) => colorDynSelfTest(saboter, tirages),
  /** Graine de l'aléa de la dynamique de couleur (banc) : rend une planche de
   * traits jitterés rejouable d'une session à l'autre. Hors production — rien
   * dans l'interface ne l'appelle. */
  grainerCouleur: (n: number) => grainerCouleur(n),
  /**
   * SONDE DE LA PIPETTE (vague 5 T10) — les trois bornes du point chaud, en
   * chiffres. `lectures` doit rester à 0 tant que la pipette n'a pas été armée
   * (borne a), ne pas dépasser une par frame en survol (borne b — la
   * contre-preuve est `pipetteSabotage`), et `ms` dit ce que coûte réellement le
   * `readPixels` synchrone sur CE document (borne c). `regime` bascule tout seul
   * de `direct` à `repos` quand la médiane dépasse le budget.
   */
  pipette: () => ({
    armee: loupeArmee(),
    lectures: lecturesPipette,
    regime: loupeRegime,
    portee: loupeCalque ? 'calque actif' : 'composite',
    hex: loupeHex,
    ms: {
      echantillons: loupeMs.map((v) => +v.toFixed(3)),
      mediane:
        loupeMs.length === 0
          ? null
          : +[...loupeMs].sort((a, b) => a - b)[loupeMs.length >> 1]!.toFixed(3),
      pire: +loupeMsPire.toFixed(3),
      budget: LOUPE_BUDGET_MS,
    },
  }),
  /** Remet la mesure à neuf (banc) : compteur, échantillons, pire cas ET
   * RÉGIME. Une borne se mesure sur une fenêtre, pas depuis le chargement de la
   * page — et sans le régime, cette fenêtre serait truquée : impossible de
   * re-mesurer une machine « en direct » une fois le repli déclenché, la sonde
   * ne rendrait pas ce que son nom promet. C'est la seule remise à zéro du
   * régime hors chargement de page, et elle n'existe que pour le banc. */
  pipetteReset: () => {
    lecturesPipette = 0
    loupeMs.length = 0
    loupeMsPire = 0
    loupeRegime = 'direct'
    loupeLentesDeSuite = 0
  },
  /** CONTRE-PREUVE de « au plus une lecture par frame » : arme la lecture DANS
   * le gestionnaire de `pointermove`. Le compteur doit alors suivre le nombre
   * d'événements, pas le nombre de frames. Hors production. */
  pipetteSabotage: (on: boolean) => {
    loupeSabotage = on
  },
  /**
   * AJUSTEMENTS (vague 9, T1) — les portes du banc passent par les MÊMES
   * fonctions que l'interface : ouvrir, régler, appliquer, annuler. Un second
   * chemin de banc mesurerait un moteur que personne n'utilise.
   */
  /** `disque` = enregistrements de trait écrits depuis le chargement. C'est LA
   * grandeur qui prouve l'arbitrage 5 : promener un curseur ne doit pas la faire
   * avancer d'une unité. Sa contre-preuve est gratuite — un « Appliquer » la
   * fait bondir du nombre de traits de la cible. */
  ajust: () => ({ ...ajustEtat(), disque: persist.traitsEcrits }),
  /**
   * L'ÉTAT DES EFFETS RASTER (T5) — la seule lecture qui sépare les causes
   * indiscernables à l'image d'un flou.
   *
   * « Le flou n'a pas l'air d'agir » peut vouloir dire quatre choses très
   * différentes : aucun calque n'en porte (`flous` vide), il est en aperçu et
   * pas engagé (`apercu`), il est calculé si loin dans la pyramide qu'on en voit
   * le grain (`derniere.niveaux`), ou il a SATURÉ (`derniere.sature` — le noyau
   * tronqué, le rayon ne grandit plus). Sans ces quatre grandeurs, un banc
   * rejoue à l'aveugle (leçon n°64 : la première question n'est pas « où est le
   * bug » mais « comment sais-tu que ça n'a pas marché »).
   *
   * ⚠️ `derniere.ms` est du temps CPU de SOUMISSION, pas du temps GPU : le vrai
   * coût par frame se lit dans `__encre.perf().compose` et dans `tickMs`.
   */
  fx: () => stack.fxEtat(),
  /**
   * LE DOCUMENT SEUL — quels calques portent quels effets, et rien d'autre.
   *
   * `fx()` mêle trois natures : l'état du DOCUMENT (`calques`), un état
   * TRANSITOIRE (`apercu`) et une MESURE D'INSTRUMENT (`derniere`, dont le
   * `ms` est un chronomètre — il ne rend jamais deux fois le même nombre).
   * Comparer `fx()` à `fx()` pour prouver qu'un document n'a pas bougé produit
   * donc des rouges qui ne disent rien du code : c'est arrivé TROIS fois dans
   * cette vague, et à chaque fois la sonde avait tort.
   *
   * D'où la séparation, et la règle qui va avec :
   *   — égalité de DOCUMENT (avant/après, undo/redo, rechargement) → `fxDoc()` ;
   *   — coût, aperçu en cours, profondeur de pyramide → `fx()`.
   */
  fxDoc: () => stack.fxEtat().calques,
  /** LE MASQUE d'un calque (T9) : lecture et écriture par la même porte que
   * l'interface utilisera. `null` retire le masque — et « pas de masque » vaut
   * effet PLEIN, jamais « rien ne passe ». */
  fxMasque: (layerId?: number) => stack.masqueDe(layerId ?? stack.activeId).map((t) => ({ ...t, pts: [...t.pts] })),
  fxMasquePoser: (traits: Array<{ pts: number[]; r: number; retrait?: boolean }> | null, inverse?: boolean) => {
    poserMasque(stack.activeId, traits, inverse)
    return stack.masqueDe(stack.activeId).length
  },
  /**
   * LE GESTE DU MASQUE (T9), par ses portes — les MÊMES que les quatre boutons
   * de la barre, jamais un second chemin. Le banc s'en sert pour POSER un état ;
   * la preuve du câblage, elle, se joue sur les boutons du DOM, et l'état se
   * relit ensuite dans `ajustEtat().sousMode` / `.masque`.
   */
  ajustSousMode: (m: AjustSousMode) => {
    ajustSousMode(m)
    return ajustEtat().sousMode
  },
  ajustMasqueInverser: () => {
    ajustMasqueInverser()
    return ajustEtat().masque
  },
  ajustOuvrir: (effet: AjustEffet = 'hsb') => {
    ouvrirAjust(effet)
    return ajustEtat()
  },
  /** Clefs GÉNÉRIQUES depuis la T2 : `{h, s, b}` pour HSB (la forme du banc T1,
   * inchangée), `{rc_o, vm_m, bj_h, …}` pour Color Balance — axe puis plage. Une
   * clef inconnue de l'effet ouvert est ignorée, jamais écrite. */
  ajustRegler: (r: Record<string, number>) => {
    ajustRegler(r)
    return ajustEtat()
  },
  /**
   * Choisit l'ONGLET courant — ce qui est sous la main, jamais une valeur.
   * Color Balance : la plage tonale (`'o'`, `'m'`, `'h'`). Curves : la courbe
   * éditée (`'gamma'`, `'r'`, `'v'`, `'b'`).
   */
  ajustOnglet: (p: string) => {
    ajustOnglet(p)
    return ajustEtat()
  },
  /** Le nom de la T2, gardé vivant pour que ses scripts de banc se rejouent. */
  ajustPlage: (p: string) => {
    ajustOnglet(p)
    return ajustEtat()
  },
  /**
   * Pose une COURBE entière (T3) — `clef` ∈ gamma/r/v/b, nœuds en 0-255. Passe
   * par le MÊME mutateur que le glissement de nœud dans le graphe : normalisation,
   * reconstruction de la LUT et repeinte y sont les mêmes. Un second chemin de
   * banc mesurerait une courbe que personne ne peut dessiner à la main.
   */
  ajustCourbe: (clef: string, noeuds: Array<{ x: number; y: number }>) => {
    ajustCourbe(clef, noeuds)
    return ajustEtat()
  },
  /** Pose un DÉGRADÉ entier (T4) — mêmes normalisation et repeinte que les
   * pastilles de la bande. Positions en 0-255 (une luminance d'encre). */
  ajustDegrade: (points: Array<{ pos: number; hex: string }>) => {
    ajustDegrade(points)
    return ajustEtat()
  },
  /** Choisit un PRÉRÉGLAGE par son nom (T4) — même chemin que ses boutons. Un
   * nom inconnu est refusé en le disant. */
  ajustPreset: (nom: string) => {
    ajustPreset(nom)
    return ajustEtat()
  },
  /** Les huit noms de préréglages, dans l'ordre du handbook. */
  ajustPresets: () => ajustPresets(),
  /** Mène la passe d'aperçu à son terme sans attendre les frames — le banc
   * mesure alors le coût TOTAL de la repeinte, pas ce qu'une tranche en a fait. */
  ajustFinir: () => ajustFinir(),
  ajustAppliquer: () => fermerAjust(true),
  ajustAnnuler: () => fermerAjust(false),
  /**
   * EMPREINTE des couleurs de document de la cible (ou du calque actif quand
   * aucun ajustement n'est ouvert) — FNV-1a sur les entiers `0xrrggbb`, jamais
   * sur les chaînes : c'est la COULEUR qu'on prouve identique, pas sa graphie.
   *
   * C'est LA sonde du neutre : elle doit rendre le même nombre avant et après
   * un aller-retour à 0, et un nombre DIFFÉRENT après un vrai réglage — sans ce
   * second temps, elle ne mesurerait que du silence (leçon n°75).
   */
  ajustEmpreinte: () => {
    const ids = ajustCibleIds()
    let h = 0x811c9dc5
    let n = 0
    const compte = (s: StrokeRec): void => {
      const c = hexToRgb(s.color)
      const v = c === null ? 0 : (c[0] << 16) | (c[1] << 8) | c[2]
      h = Math.imul(h ^ (v & 255), 0x01000193)
      h = Math.imul(h ^ ((v >> 8) & 255), 0x01000193)
      h = Math.imul(h ^ ((v >> 16) & 255), 0x01000193)
      n++
    }
    if (ids !== null) {
      for (let i = 0; i < ids.length; i++) {
        const s = strokes[ids[i]!]
        if (s !== undefined) compte(s)
      }
    } else {
      for (const s of strokes) {
        if (s.layerId !== stack.activeId || s.deleted || s.erase) continue
        compte(s)
      }
    }
    return { traits: n, empreinte: h >>> 0 }
  },
  /**
   * Auto-test du NEUTRE de l'ajustement, avec sa CONTRE-PREUVE (leçon n°75) :
   * `saboter = 1` retire le court-circuit et fait passer le neutre PAR la
   * machinerie TSV. C'est le temps qui qualifie l'instrument — sans lui,
   * « 0 échec » ne dit rien.
   */
  ajustNeutre: (saboter?: number) => ajustNeutreSelfTest(saboter),
  /** Auto-test de la migration des palettes (vague 5 T6) : v1 (liste plate) →
   * v2 (palettes nommées) sans perdre une couleur ni changer l'ordre, v2
   * prioritaire, v2 corrompu qui retombe sur v1, aucun des deux qui rend la
   * palette par défaut. `echecs` doit valoir 0 — et l'argument `saboter`
   * (1 : une couleur perdue, 2 : ordre inversé, 3 : mauvais gagnant) sert de
   * CONTRE-PREUVE : il doit le faire crier (leçon n°75). */
  palettesMigration: (saboter?: number) => palettesMigrationSelfTest(saboter),
  /** Auto-test des thèmes de canvas (vague 5 T8) : chaque thème doit fournir
   * six couleurs lisibles et une encre par défaut qui TRANCHE sur son fond
   * (contraste de luminance ≥ 0,35) — sinon le premier trait posé après un
   * changement de thème serait invisible, et l'échec indiscernable du succès
   * (leçon n°64). `saboter = 1` noircit l'encre des thèmes sombres : la
   * vérification doit alors crier. */
  themes: (saboter?: number) => themesSelfTest(saboter),
  /** Bascule les deux PRÉRÉGLAGES d'intensité de teinte (vague 6 T1) —
   * l'arbitrage laissé à Reda au gate, devenu en T8 les deux crans nommés d'un
   * curseur continu. La sélection VIVANTE est repeinte aussitôt : sans ça, il
   * faudrait la refaire pour voir la différence, et comparer deux réglages de
   * mémoire n'est pas comparer. Passe par `setSelTintMix`, donc le curseur du
   * popover suit — jamais deux écritures pour la même grandeur. */
  teinte: (mode?: 'discret' | 'franc') => {
    if (mode) setSelTintMix(SEL_TINT_MIX[mode])
    const nom = (Object.keys(SEL_TINT_MIX) as Array<keyof typeof SEL_TINT_MIX>).find(
      (k) => SEL_TINT_MIX[k] === selTintMix,
    )
    return { mode: nom ?? 'libre', melange: selTintMix, teintes: SEL_TINT_MIX }
  },
  /**
   * Les trois réglages de SIGNALÉTIQUE (vague 6 T8) et l'instrument de la
   * frontière. `rebuilds` est la grandeur qui tranche pour la T9 : caméra
   * immobile et sélection vivante, il ne doit PAS avancer d'une frame à
   * l'autre — un mémo qu'une animation invalide n'est plus un mémo.
   */
  signaletique: (o?: { feather?: number; mix?: number; fill?: boolean; ants?: boolean }) => {
    if (o?.feather !== undefined) setSelFeather(o.feather)
    if (o?.mix !== undefined) setSelTintMix(o.mix)
    if (o?.fill !== undefined) setSelFill(o.fill)
    if (o?.ants !== undefined) setSelAnts(o.ants)
    return {
      feather: selFeather,
      featherMax: SEL_FEATHER_MAX,
      mix: selTintMix,
      fill: selFill,
      ants: selAnts,
      phase: antsPhase(),
      frontiere: { ...frontiereStats },
    }
  },
  /** Remet l'instrument de la frontière à neuf : un coût par frame se mesure
   * sur une FENÊTRE, pas depuis le chargement de la page. */
  frontiereReset: () => {
    frontiereStats.rebuilds = 0
    frontiereStats.dernierMs = 0
    frontiereStats.pireMs = 0
  },
  /**
   * Auto-test de la TEINTE DE SÉLECTION (vague 6 T1) : sur tout le cube RVB
   * échantillonné, plus les pastilles de la palette et les couleurs de semis,
   * la teinte doit déplacer la zone d'au moins `dMax` et `dLum` — SUR LES DEUX
   * FONDS, clair et sombre. C'est la preuve du plancher : une encre ne peut pas
   * être proche des deux accents à la fois.
   *
   * `saboter = 1` rejoue l'ANCIENNE règle (même couleur, alpha × 0,45) : le
   * pire cas doit alors s'effondrer, sinon la sonde ne regarde pas le bon
   * endroit (leçon n°75, temps 1 — sans la contre-preuve, « conforme » ne
   * qualifie que le silence).
   */
  teinteSel: (saboter = 0) => teinteSelSelfTest(saboter),
  /** Les 16 dernières décisions du garde anti-redécoupe (tranche 2bis), en
   * unité d'ENCRE : longueur d'arc des tronçons extérieurs contre le plus petit
   * rayon baké qu'ils traversent. `refuse` vrai = la découpe n'aurait rien
   * retiré de visible, le trait est pris entier. La MARGE (`arc / rayon`) dit à
   * quelle distance du refus passe une coupe légitime — c'est le chiffre qui
   * répond à « ce garde refuse-t-il jamais une coupe qu'on voulait ? ». */
  decoupeGarde: () => gardeAnneau.map((d) => ({ ...d, marge: +(d.arc / d.rayon).toFixed(3) })),
  /**
   * LES DÉCISIONS DU GARDE TRANSVERSE — l'anneau, plus la grandeur sur laquelle
   * il tranche (la largeur du ruban hors embouts, en px ÉCRAN). Sans elle,
   * « le garde a-t-il mordu, et sur quoi ? » n'a pas de réponse, et c'est
   * exactement l'état dans lequel il est resté mort pendant toute une tranche
   * (`f9b7305`).
   *
   * ⚠️ UN ANNEAU NON VIDE DONT TOUTES LES DÉCISIONS SONT `visible: true` EST UNE
   * MESURE, pas un silence : il dit que le garde a TOURNÉ sans refuser. C'est
   * l'état constaté sur tout le balayage de la T4 (~60 lassos), et la raison
   * pour laquelle le critère d'arc a été retiré plutôt que recalibré — voir
   * `decoupeTransverseUtile`.
   */
  decoupeGardeTransverse: () => gardeAnneauTransverse.map((d) => ({ ...d })),
  /** Auto-test du CONTOUR DE BANDE (T7) — l'écart du polygone à la vérité
   * capsulaire, avec ses deux bornes annoncées. Voir `bandeSelfTest`. */
  bandeTest: () => bandeSelfTest(),
  /**
   * LES DEUX TRANSPORTS DE POLYGONE SONT-ILS D'ACCORD ? (T7)
   *
   * `polyToStrokeLocal` (écran → local, le LASSO) et `mondeVersStrokeLocal`
   * (monde → local, la GOMME) sont deux jumeaux qui ne partagent PAS leur code —
   * pour deux raisons écrites au site, la bit-identité du lasso et son
   * allocation par candidat. Ils partagent donc un TEST, et c'est celui-ci : le
   * MÊME polygone monde passe par les deux routes et les résultats doivent
   * coïncider. Sans lui, une divergence ferait couper la gomme et le lasso à des
   * endroits différents, en silence — le mode d'erreur n°66/94.
   *
   * La tolérance n'est PAS zéro et c'est dit : les deux routes ne font pas les
   * mêmes opérations flottantes dans le même ordre (c'est précisément pourquoi
   * l'une ne délègue pas à l'autre). `1e-6` px de dessin est très en dessous de
   * ce qu'un pixel peut montrer, et très au-dessus du bruit d'arrondi.
   */
  transportTest: () => {
    const TOL = 1e-6
    const v = strokes.filter((z) => !z.deleted)
    const s = v.length === 0 ? null : v.reduce((a, b) => (b.points.length > a.points.length ? b : a))
    if (s === null) return { ok: false, raison: 'aucun trait au document', pire: 0, points: 0 }
    // Un polygone MONDE quelconque autour du trait — la grandeur qu'on transporte.
    const monde: number[] = []
    for (let k = 0; k < 16; k++) {
      const a = (2 * Math.PI * k) / 16
      monde.push(s.originX + 137 * Math.cos(a) + 11, s.originY + 89 * Math.sin(a) - 7)
    }
    // Route A : monde → local, directement.
    const A = mondeVersStrokeLocal(s, monde)
    // Route B : monde → ÉCRAN, puis le transport du lasso.
    const ecran: number[] = []
    for (let i = 0; i < monde.length; i += 2) {
      ecran.push(camera.worldToScreenX(monde[i]!, monde[i + 1]!), camera.worldToScreenY(monde[i]!, monde[i + 1]!))
    }
    const B = polyToStrokeLocal(s, ecran)
    let pire = 0
    for (let i = 0; i < A.length; i++) pire = Math.max(pire, Math.abs(A[i]! - B[i]!))
    return { ok: pire <= TOL, pire: +pire.toExponential(3), tol: TOL, points: A.length / 2, raison: null }
  },
  /** Le dernier coup de gomme : a-t-il DÉCOUPÉ, ou laissé une bande, et
   * pourquoi ? Voir `gommeBilan` — une gomme destructive et une bande de
   * profondeur rendent la même image, donc l'écran ne peut pas répondre. */
  gomme: () => ({ ...gommeBilan }),
  /**
   * Bilan du DERNIER coup de lame (T20) : sommets de la ligne, traits tranchés,
   * morceaux produits, et les quatre familles d'épargnés (translucide, verrou,
   * lamelle refusée par le garde d'arc, autre calque). Une coupe réussie est
   * invisible ET une coupe ratée aussi : c'est ce chiffre-là qui sépare les
   * deux, au banc comme au gate, sans lire un toast (leçons n°64 et n°81).
   * Tout à zéro = la lame n'a pas tourné du tout, ce qui est encore une réponse.
   */
  lame: () => ({ ...lameBilan }),
  /**
   * Auto-test de la MÉTRIQUE de distance de couleur et du rangement par seaux
   * (vague 6, T6). `echecsSeaux` doit valoir 0 et `noirBlanc` exactement 100 ;
   * `saboter = 1` range par `round` au lieu de `ceil` et doit faire crier la
   * vérification (sans ce temps-là, « 0 échec » ne qualifie que le silence —
   * leçon n°75).
   */
  distCouleur: (saboter?: number, cas?: number) => distCouleurSelfTest(saboter, cas),
  /**
   * Fenêtre sur l'AUTOMATIC (T6) : le seuil courant, la référence du geste en
   * cours et le remplissage des seaux. C'est ce qui répond, au banc comme au
   * gate, à « pourquoi ce glissement n'a-t-il pris que ces traits-là ? » sans
   * lire une closure. `ref` à `null` hors geste — le seuil, lui, SURVIT (c'est
   * un réglage, pas un état de geste).
   */
  auto: () => ({
    mode: tools.selMode,
    seuil: autoSeuil,
    ref: autoRef === null ? null : { id: autoRef.id, couleur: autoRef.color },
    seauxPris: autoPris,
    /** Effectif de chaque seau non vide (indice = % de distance arrondi au
     * supérieur), pour lire d'un coup la structure du document autour de la
     * référence. */
    seaux: autoSeaux.map((b, k) => [k, b.length] as [number, number]).filter(([, n]) => n > 0),
    selection: selected.size,
  }),
  /**
   * Auto-test de la COMPOSITION DE CLIPS (vague 6, T7) sur un trait RÉEL du
   * document : union / intersection / différence de deux moitiés qui se
   * chevauchent, plus LE cas dur (retirer une région d'un trait pris entier).
   * Le champ `naif` dit ce que la composition d'ENSEMBLES aurait répondu aux
   * mêmes questions — c'est la contre-preuve, et elle est fausse deux fois
   * sur trois.
   */
  composeClips: (id?: number) => composeSelfTest(id),
  /**
   * Les découpes EN ATTENTE, exprimées en % de la longueur du tracé (T7).
   *
   * C'est la seule grandeur qui distingue « la moitié gauche » de « son
   * complémentaire » : les deux donnent un trait à cheval, un tronçon pris et
   * le même compte de sélection. Un compteur n'y aurait rien vu (leçon n°85 —
   * une sonde doit SÉPARER les deux cas qu'elle prétend distinguer).
   */
  decoupeEnAttente: () =>
    [...pendingSplits].map(([id, runs]) => {
      const s = strokes[id]!
      const total = arcTotal(bakeRadius(s.points, s.brush))
      // COUPE TRANSVERSE (T3) : `pris` n'a PAS de sens ici — les rubans
      // coexistent au même `t` et la somme de leurs arcs vaut ~2× le tracé. La
      // sonde le DIT (`transverse: true`, `pris: null`) au lieu de rendre un
      // pourcentage plausible et faux : une sonde qui répond quand même est
      // exactement ce qui a validé quatre bancs complaisants (leçon n°96). La
      // grandeur qui décrit un ruban est sa LARGEUR, rendue ici en px de dessin
      // — et lue HORS de ses points d'embout, par la même fonction que le garde
      // `decoupeTransverseUtile` : le rayon PLEIN des bouts à embout rond faisait
      // dire 40 à un ruban qui n'en prend que 18 (mesuré), donc une sonde qui
      // lisait le maximum brut annonçait la largeur NOMINALE du trait au lieu de
      // la morsure. Une seule écriture de cette grandeur, sinon la sonde et le
      // garde divergeraient et c'est la sonde qu'on croirait.
      const tr = runsTransverses.has(runs)
      const iv = !tr && total > 0 ? runsVersIntervalles(runs, total) : []
      return {
        id,
        arc: +total.toFixed(2),
        transverse: tr,
        pris: tr ? null : iv.map((t) => +((t / total) * 100).toFixed(2)),
        largeurs: tr
          ? runs.map((r) => ({ inside: r.inside, largeur: +largeurHorsEmbouts(r).toFixed(2) }))
          : null,
        troncons: runs.length,
      }
    }),
  /** Fenêtre sur l'état des booléens (T7) : ce qui est ARMÉ, et si un mémo de
   * composition est en vie. Répond à « pourquoi ce geste a-t-il ajouté au lieu
   * de remplacer ? » sans lire une closure. */
  bool: () => ({
    arme: selBool,
    memo:
      selMemo === null
        ? null
        : { entiers: selMemo.entiers.length, partiels: selMemo.partiels.length },
    selection: selected.size,
    enAttente: pendingSplits.size,
  }),
  /** Auto-test de la règle d'appartenance du lasso : non nulle ≡ pair-impair
   * sur les polygones SIMPLES (non-régression du geste courant), et divergente
   * — dans le seul sens sûr — sur les lassos auto-intersectants. */
  polyRule: (cases?: number) => polyRuleSelfTest(cases),
  /** DÉCOUPE TRANSVERSE, T1 (`docs/decoupe-transverse.md`) : la part de la
   * LARGEUR d'un trait qu'un polygone prend, point par point. Aucun appelant
   * encore — cette sonde EST son seul consommateur, et c'est voulu : la
   * tranche est bit-identique par construction. */
  transverse: () => transverseSelfTest(),
  /** T2 : les sections deviennent des RUBANS (composantes connexes, offset +
   * rayon). Toujours aucun appelant de production — le lasso ne branche qu'en
   * T3. */
  transverse2: () => transverse2SelfTest(),
  /** L'ORACLE du banc (T0) : exécute la chaîne T1→T2 sur des données FOURNIES
   * par le banc, qui fait ensuite lui-même l'échantillonnage contre la vérité
   * géométrique. Sonde de banc pure — aucune production n'y passe. */
  transverseOracle: (baked: number[], poly: number[], capStart = true, capEnd = true) => {
    const b = Float32Array.from(baked)
    // L'oracle part d'un tracé NU fourni par le banc : aucun plan hérité.
    const rubans = rubansDepuisSections(b, sectionsTransverses(b, poly), capStart, capEnd, undefined, undefined, poly)
    return rubans.map((r) => ({
      points: [...r.points],
      inside: r.inside,
      capStart: r.capStart,
      capEnd: r.capEnd,
    }))
  },
  /** Auto-test de la courbe de pression (tranche 4.4) : l'identité doit
   * court-circuiter la table (sortie === entrée AU BIT — une identité passée
   * par la LUT ne le fait PAS), et la table doit suivre la courbe qu'elle
   * échantillonne. Sert aussi de déclaration d'état d'entrée à tout banc de
   * tracé (leçon n°67) : `identiteActive` dit si la courbe déforme. */
  pression: (cases?: number) => pressureSelfTest(cases),
  /** Auto-test de la dynamique de vitesse (tranche 4.5) : le neutre doit rendre
   * 1 EXACTEMENT quelle que soit la vitesse, les deux signes doivent amincir
   * des bouts OPPOSÉS de la plage (parité handbook § 5.9), et le plancher doit
   * tenir. Déclare aussi l'état d'entrée d'un banc de tracé (leçon n°67). */
  dynamics: () => dynamicsSelfTest(),
  /** Auto-test de la mémoire de brosse (tranche 4.9) : un aller-retour complet
   * par les VRAIS setters doit rendre les 12 champs réglables — c'est ce qui
   * ferme la classe du « champ oublié » du côté de l'APPLICATION (la capture,
   * elle, recopie la structure d'un bloc). Nomme les champs qui ne reviennent
   * pas, et ceux que l'état d'essai n'avait pas déplacés. */
  presets: () => tools.presetSelfTest(),
  /** Auto-test de la stabilisation (tranche 4.6) : le neutre doit rendre le
   * point d'entrée à l'identique, l'écrêtage doit effacer un tremblement sans
   * moyenner, et le retard de chaque réglage est chiffré ici — c'est
   * l'arbitrage latence/stabilité, rendu lisible plutôt que subi. */
  stabilisation: () => stabilizeSelfTest(),
  /** Auto-test de l'inclinaison (tranche 4.13) : le neutre doit rendre 1 AU BIT
   * à tous les angles, le seuil doit tenir, et la conversion tiltX/tiltY →
   * angle doit donner ses valeurs fermées (45°+45° = 54,7°, ni 45 ni 90).
   * Déclare aussi l'état d'entrée d'un banc de tracé (leçon n°67). */
  tilt: () => tiltSelfTest(),
  /** Auto-test de la prédiction d'entrée (tranche 4.14) : le neutre ne doit
   * produire AUCUN point, l'avance doit valoir vitesse × horizon, et les quatre
   * bornes du dépassement (arrêt franc, virage, plafond, âge) doivent chacune
   * rétracter. C'est la politique de dépassement, chiffrée. */
  prediction: () => predictionSelfTest(),
  /** Diagnostic du SCRUB à trois doigts (tranche 4.15) : la dérive relative
   * maximale vue sur un demi-tour, face à son seuil. C'est l'instrument du
   * réglage à la main — un frottement humain qui lirait au-dessus du seuil dit
   * que c'est le SEUIL qu'il faut monter, pas la main qu'il faut redresser
   * (cf. docs/tests-tablette.md §6). Injouable au trackpad : il faut une dalle. */
  scrub: () => nav.scrubDiag(),
  /**
   * Sommets TESSELLÉS d'un trait, par le VRAI constructeur d'options
   * (`tessOptionsFor`) — donc avec son profil figé, son LOD et son verrou
   * d'épaisseur. Sonde de la tranche 4.7 : un fuseau ne touche que le CONTOUR,
   * jamais les points rangés, si bien que comparer `points` ne prouverait rien
   * sur lui. C'est cette géométrie-là qui doit rester identique quand on règle
   * l'effilage après coup.
   */
  tessGeo: (id: number) => {
    const s = strokes[id]
    if (!s || s.deleted) return null
    const g = tessellateStroke(s.points, tessOptionsFor(s))
    return { pos: Array.from(g.positions.subarray(0, g.vertexCount * 2)), sommets: g.vertexCount }
  },
  /**
   * LIGNE CENTRALE d'un trait, par le VRAI constructeur d'options — la passe 2
   * de `tessellateStroke`, arrêtée avant les triangles (`centerlineFor`).
   *
   * Sonde du constat n°18 : l'écart entre le tracé RANGÉ et la ligne centrale
   * RENDUE est exactement ce que le lissage spline lui prend. Sans elle, un
   * banc doit passer par l'export SVG, qui écrit à UNE décimale et plafonne
   * donc à ~0,15 px — incapable de prouver le « 0 exactement » que le
   * court-circuit promet. Ici l'égalité se lit au BIT, et un oracle sans
   * epsilon ne se truque pas (leçon n°95).
   */
  centerline: (id: number) => {
    const s = strokes[id]
    if (!s || s.deleted) return null
    const l = centerlineFor(s.points, tessOptionsFor(s))
    return { x: Array.from(l.x), y: Array.from(l.y), r: Array.from(l.r) }
  },
  /** Preuve du bakage de RAYON (moteur-ordre Temps 2, point 3) sur les traits
   * RÉELS du document : le bakage doit être neutre sur la géométrie, et
   * neutraliser la déformation d'une découpe (leçons n°56 et 59). */
  /** Découpe le trait `id` en `k` morceaux PAR INDEX (banc du point 4 : on
   * exerce la vraie primitive `splitStroke`, sans attendre la géométrie du
   * lasso qui viendra au point 5). Renvoie les ids des morceaux. */
  split: (id: number, k = 4) => {
    const s = strokes[id]
    if (!s || s.deleted) return null
    const baked = bakeRadius(s.points, s.brush)
    const n = baked.length / 3
    if (n < 2 || k < 2) return null
    const per = Math.max(2, Math.ceil(n / k))
    const pieces: SplitPiece[] = []
    for (let a = 0; a + 1 < n; a += per) {
      const fin = Math.min(n, a + per + 1)
      // Les DEUX bouts extrêmes héritent du trait, comme en production : une
      // sonde de banc qui suppose « extrémité d'origine = ronde » prouverait le
      // comportement que le correctif d'« ARRONDI » vient précisément de retirer.
      //
      // …ET LEUR PLAN AVEC LEUR CAP, exactement comme les quatre découpeurs
      // (`clipBakedByPoly`, `cutBakedByLine`, les Ciseaux, les booléens). Cette
      // sonde n'est PAS inerte — elle pousse un pas d'historique et persiste —
      // donc un banc qui passerait par elle certifierait des bouts RONDS là où
      // la production garde un plan. Une sonde qui diverge de la production est
      // une sonde qui ment (leçon n°46), et celle-ci a le droit de mentir moins
      // cher que les autres : deux lignes.
      pieces.push({
        points: baked.slice(a * 3, fin * 3),
        capStart: a === 0 ? s.brush.capStart !== false : false,
        capEnd: fin >= n ? s.brush.capEnd !== false : false,
        dirStart: a === 0 ? s.brush.cutStartDir : undefined,
        dirEnd: fin >= n ? s.brush.cutEndDir : undefined,
      })
    }
    const ids = splitStroke(s, pieces)
    if (ids.length > 0) {
      history.push({ type: 'split', groups: [{ origId: s.id, pieceIds: ids }] })
      persist.schedulePending()
    }
    camera.dirty = true
    return { origine: s.id, morceaux: ids, ordres: ids.map((i) => strokes[i]!.order) }
  },
  bake: (k = 12) =>
    strokes
      .filter((s) => !s.deleted && s.points.length >= 18)
      .slice(0, 40)
      .map((s) => ({ id: s.id, ...bakeSelfTest(s.points, s.brush, k) })),
  perf: () => {
    const out = { ...perf }
    perf.refresh = perf.chunks = perf.mount = perf.tiles = perf.compose = perf.autres = 0
    return out
  },
  /**
   * EMPREINTE DE POSE (vague 7, T1) — la promesse « la caméra revient exactement
   * où elle était » se prouve en comparant CE bloc avant et après un export.
   *
   * Les SIX champs de la caméra et pas seulement la pose rendue : ne restaurer
   * que `x/y/zoom` ferait repartir le lissage vers l'ancienne cible et la vue
   * « glisserait » toute seule après l'export (plan de vague §6.4). L'angle, le
   * viewport, l'inertie et l'état de vue du renderer en font partie pour la même
   * raison — chacun est écrit par la capture, donc chacun est à rendre.
   */
  pose: () => ({
    x: camera.x, y: camera.y, zoom: camera.zoom,
    tx: camera.tx, ty: camera.ty, tzoom: camera.tzoom,
    angle: camera.angle, viewW: camera.viewW, viewH: camera.viewH,
    gvx: camera.gvx, gvy: camera.gvy,
    ecran: [app.renderer.screen.width, app.renderer.screen.height, app.renderer.resolution],
  }),
  /**
   * EXPORT (vague 7, T1) à la demande — le MÊME chemin que le bouton, jamais un
   * second : un banc qui appellerait la capture en direct prouverait quelque
   * chose que l'utilisateur ne peut pas déclencher.
   *
   * `telecharger: false` capture sans rien écrire sur le disque ; l'image reste
   * lisible par `__encre.exportPixel`. Les défauts valent ceux du panneau.
   */
  exporter: (o: Partial<ExportDemande> = {}) =>
    exporteur.capturer({
      cadre: 'vue',
      format: 'png',
      taille: o.cadre === 'tout' ? 1024 : 1,
      fond: true,
      qualite: 0.92,
      telecharger: false,
      ...o,
    }),
  /** Ce que l'export PRODUIRAIT, sans rien toucher : pixels, mémoire, refus.
   * C'est la sonde du plafond — une demande énorme doit rendre un `refus` non
   * nul et l'export correspondant ne doit produire aucun fichier. */
  exportPlan: (o: Partial<ExportDemande> = {}) =>
    exporteur.planifier({
      cadre: 'vue',
      format: 'png',
      taille: o.cadre === 'tout' ? 1024 : 1,
      fond: true,
      qualite: 0.92,
      ...o,
    }),
  /** rgba d'un pixel de la DERNIÈRE image exportée (coordonnées de l'image, pas
   * de l'écran) — c'est la sonde qui prouve « les mêmes pixels que l'écran »,
   * « un trait hors vue est présent » et « alpha 0 hors encre ». */
  exportPixel: (x: number, y: number) => exporteur.pixel(x, y),
  exportTaille: () => exporteur.dernieres(),
  /** CONTRE-PREUVE du mur n°1 (leçon n°75, temps 1) : saute le drain. Sans avoir
   * vu la sonde dire « défaut » drain retiré, « l'export drainé est correct » ne
   * qualifie que le silence. Hors production. */
  exportSabotage: (on: boolean) => {
    exporteur.sabotageDrain = on
  },
  /**
   * REJEU VIDÉO (vague 10, T8) à la demande — le MÊME chemin que le bouton.
   * `telecharger: false` rejoue et encode sans rien écrire sur le disque ; le
   * bilan (octets du WebM compris) se lit ensuite dans `rejeuBilan()`.
   */
  rejouer: (dureeS = 3, telecharger = false) => rejeu?.demarrer({ dureeS, telecharger }) ?? null,
  /** L'état EN COURS : avancement, images poussées. Deux lectures croissantes
   * prouvent que la progression progresse — un pourcentage figé ne dirait pas
   * si le rejeu travaille ou s'il est mort. */
  rejeuProgres: () => rejeu?.progres() ?? null,
  /** Le bilan du dernier rejeu CLOS : images, ms, retard, écart max entre deux
   * images (« le fil respire »), octets du fichier, annulation. */
  rejeuBilan: () => rejeu?.dernier ?? null,
  rejeuAnnuler: () => rejeu?.interrompre(),
  /** CONTRE-PREUVE de l'encodeur (leçon n°75, temps 1) : force le chemin
   * « ce navigateur ne sait pas encoder le WebM ». Sans l'avoir vu refuser, le
   * refus n'est qu'une branche non exécutée. Hors production. */
  rejeuSabotage: (on: boolean) => rejeuSabotageEncodeur(on),
  /**
   * FORMAT NATIF (vague 7, T2/T3) — le MÊME chemin que les deux boutons, jamais
   * un second : un banc qui écrirait le fichier en direct prouverait quelque
   * chose que l'utilisateur ne peut pas déclencher.
   *
   * `telecharger: false` par défaut : le banc n'a pas besoin du disque, et les
   * octets restent lisibles par `encreOctets()`.
   */
  encreExporter: (telecharger = false) => exporterEncre(telecharger),
  /** Le dernier fichier écrit, en base64 — pour que le banc le relise en Node
   * avec zlib et un DataView, SANS ce module : un format qui n'est lisible que
   * par le code qui l'écrit n'est pas un format. */
  encreOctets: () => (derniersOctets === null ? null : base64Octets(derniersOctets)),
  /** Import depuis du base64 (banc). Passe par `importerEncre`, donc par toutes
   * ses gardes — validation, copie de sécurité, remplacement. */
  encreImporter: (b64: string) => importerEncre(octetsBase64(b64)),
  /**
   * GALERIE (vague 7, T4). `galerie()` est une LECTURE d'état — ce que l'index
   * contient, quel document est courant, ce qu'il a trouvé d'abîmé ; les
   * commandes passent par les MÊMES fonctions que les boutons du panneau, pour
   * qu'un banc ne puisse pas prouver un chemin que l'utilisateur n'a pas.
   *
   * `galerieDoc()` est l'empreinte qui sert aux deux preuves de la tranche :
   * l'ADOPTION (un document existant vaut la même chose avant et après le diff)
   * et l'ALLER-RETOUR A→B→A (A doit revenir au bit, y compris le trait posé
   * moins de 800 ms avant la bascule — la preuve du piège du débounce).
   */
  galerie: () => galerieEtat(),
  galerieOps: galerieBanc,
  galerieDoc: () => {
    const vivants = strokes.filter((s) => !s.deleted)
    vivants.sort((a, b) => a.order - b.order || a.id - b.id)
    // FNV-1a sur ce qui fait un document : la géométrie, l'empilement, le
    // calque. Une comparaison de compteurs ne verrait ni un point déplacé ni un
    // ordre inversé (leçon n°85 : la grandeur doit SÉPARER les deux cas).
    let h = 2166136261
    const avaler = (v: number): void => {
      h = Math.imul(h ^ (v & 255), 16777619)
      h = Math.imul(h ^ ((v >>> 8) & 255), 16777619)
      h = Math.imul(h ^ ((v >>> 16) & 255), 16777619)
      h = Math.imul(h ^ ((v >>> 24) & 255), 16777619)
    }
    const tampon = new DataView(new ArrayBuffer(4))
    for (const s of vivants) {
      avaler(s.layerId)
      tampon.setFloat32(0, s.order, true)
      avaler(tampon.getUint32(0, true))
      tampon.setFloat32(0, s.originX, true)
      avaler(tampon.getUint32(0, true))
      tampon.setFloat32(0, s.originY, true)
      avaler(tampon.getUint32(0, true))
      for (let i = 0; i < s.points.length; i++) {
        tampon.setFloat32(0, s.points[i]!, true)
        avaler(tampon.getUint32(0, true))
      }
    }
    return {
      base: persist.base,
      traits: vivants.length,
      calques: stack.count(),
      nextOrder,
      fond: { ...stack.background },
      empreinte: (h >>> 0).toString(16),
      camera: { x: camera.tx, y: camera.ty, zoom: camera.tzoom },
    }
  },
  /**
   * REPÈRES (vague 7, T5). `reperes()` est une LECTURE d'état ; les commandes
   * passent par les MÊMES fonctions que le panneau.
   *
   * `rebaser()` est l'instrument de la preuve centrale de la tranche : il force
   * le rebasage d'origine flottante en posant la caméra au-delà du seuil, puis
   * rend l'offset appliqué. Sans lui, le seul moyen d'exercer ce chemin serait
   * une session de plusieurs heures de pan — c'est-à-dire jamais au banc, et un
   * chemin non exercé est un bug en attente (leçon n°58).
   */
  reperes: () => reperesEtat(),
  reperesOps: reperesBanc,
  /**
   * GUIDES (vague 8, T1). `guides()` est une LECTURE d'état — le mode, l'axe en
   * MONDE, les réflexions qu'il produit, le compteur de reconstructions de
   * l'overlay ; `guidesOps` passe par les MÊMES fonctions que les boutons du
   * panneau. `guidesMatrices` rend la matrice ÉCRAN des répliques vives : c'est
   * la grandeur que le banc compare au miroir mesuré au pixel, et elle n'existe
   * nulle part ailleurs sous forme lisible.
   */
  /** La forme que la DERNIÈRE cristallisation a produite, ou `null` si le geste
   * n a rien cristallisé. Lecture d état : c est le détecteur qui parle, pas une
   * reconnaissance de formes faite après coup par le banc. */
  quickShapeVu: () =>
    shapeState === null
      ? null
      : shapeState.kind === 'poly'
        ? `poly:${shapeState.forme}`
        : shapeState.kind,
  /**
   * LE VERROU, à côté de la forme (constat D3) — et les deux ne disent PAS la
   * même chose. `quickShapeVu()` rend `null` dans DEUX cas que rien ne
   * distinguait : « le déclencheur n'est jamais parti » et « il est parti, il
   * n'a rien su classer, et il a verrouillé le geste pour de bon ». Le second
   * est le plus fréquent (tout gribouillis y tombe) et le plus lourd de
   * conséquences : plus de prédiction d'entrée, plus de Ruler Snap au lâcher.
   * Un succès indiscernable d'un échec est un bug (leçon n°64).
   */
  quickShapeVerrou: () => quickShaped,
  guides: () => guidesLecture(),
  guidesOps: guidesBanc,
  /**
   * GRAIN (8.9). `grain()` est une LECTURE ; `grainOps.taille` passe par le
   * même champ que le réglage de document, et l'intensité, elle, se règle par
   * la BROSSE (`tools`) — un banc ne doit jamais pouvoir prouver un chemin que
   * l'utilisateur n'a pas.
   */
  grain: () => ({
    ...grainLecture(),
    taille: grainTaille,
    /**
     * Les bornes RÉELLES, chacune lue là où elle est APPLIQUÉE : la taille au
     * modèle du document (`GRAIN_BORNES`), l'intensité au modèle du CURSEUR
     * (`tools.facets().grain`, alimenté par `GRAIN_DEF`).
     *
     * L'intensité a eu une seconde définition dans `GRAIN_BORNES`, sans un seul
     * consommateur et pourtant publiée ici : un banc pouvait donc « vérifier »
     * des bornes que rien n'imposait. Un chiffre exposé doit venir de celui qui
     * l'applique, sinon il ne prouve que sa propre existence (n°66).
     */
    bornes: {
      echelle: GRAIN_BORNES.echelle,
      intensite: {
        min: tools.facets().grain.min,
        max: tools.facets().grain.max,
        step: tools.facets().grain.step,
      },
    },
    /** Écart maximal, en niveaux 8 bits, entre les deux bords de la texture et
     * ce que la continuation périodique y prédit : c'est la preuve d'absence de
     * COUTURE, prise sur le générateur plutôt que sur des pixels filtrés. */
    couture: grainCoutureSelfTest(),
  }),
  grainOps: {
    taille: (v: number): void => setGrainTaille(v),
  },
  /** TEXTE (8.7) — lecture d'état et commandes, par les MÊMES fonctions que les
   * boutons du panneau : un banc ne doit jamais pouvoir prouver un chemin que
   * l'utilisateur n'a pas. */
  texte: () => texteLecture(),
  texteOps: texteBanc,
  /** Le mode texte est-il ouvert ? La comparaison sur laquelle le banc prouve
   * l'étanchéité (« un posé en mode texte ne pose pas de trait »). */
  texteEnCours: () => texteActif(),
  guidesMatrices: () => matricesEcran(camera).map((m) => ({ ...m })),
  /** Combien de répliques vives sont montées, et où — la preuve que l'aperçu
   * partage UNE géométrie (§0-C) plutôt que d'en tessellier N. */
  guidesRepliques: () =>
    repliquesVives.map((r) => ({
      visible: r.visible,
      memeGeometrie: r.geometry === liveMesh.geometry || r.geometry === liveEraseMesh.geometry,
      parent: r.parent === null ? null : (r.parent.label ?? 'sans-nom'),
      x: r.x,
      y: r.y,
      sommets: r.geometry.positions.length / 2,
    })),
  rebaser: (facteur = 1.5) => {
    // Le seuil est `|centre| × zoom ≥ 1e12` : on le dépasse par la POSITION, à
    // zoom 1, pour que le rebasage soit le seul effet (un zoom extrême
    // changerait aussi le LOD et brouillerait la mesure).
    const cible = 1e12 * facteur
    camera.stopGlide()
    camera.x = camera.tx = cible
    camera.y = camera.ty = cible / 2
    camera.zoom = camera.tzoom = 1
    camera.dirty = true
    const avant = { x: camera.x, y: camera.y }
    // Une frame suffit : la boucle de rebasage est en tête de ticker.
    app.ticker.update(performance.now())
    return {
      demande: avant,
      apres: { x: camera.x, y: camera.y, tx: camera.tx, ty: camera.ty },
      rebase: camera.x !== avant.x || camera.y !== avant.y,
      reperes: reperesEtat().reperes.map((r) => ({ id: r.id, x: r.x, y: r.y })),
    }
  },
  /**
   * SVG (vague 7, T6) — le MÊME chemin que le bouton du panneau. `svgTexte`
   * rend la chaîne sans télécharger : c'est elle que le banc parse (`DOMParser`)
   * et rasterise pour la comparer au PNG du même cadre.
   */
  svgPlan: (cadre: ExportCadre = 'tout') => planSvg(cadre),
  svgExporter: (cadre: ExportCadre = 'tout', fond = true) => {
    const r = exporterSvg(cadre, fond)
    return { ...r, texte: r.texte === null ? null : r.texte.length }
  },
  svgTexte: (cadre: ExportCadre = 'tout', fond = true) => {
    const src = sourceVectorielle(cadre, fond, 'svg')
    return src === null ? null : ecrireSvg(src)
  },
  /** Le SENS DE PARCOURS des sous-chemins, mesuré et non raisonné : disque et
   * quad doivent tourner dans le même sens, sinon l'union `nonzero` se creuse
   * un trou à chaque intersection. */
  svgSens: () => svgSensSelfTest(),
  /**
   * PDF (vague 7, T7) — le MÊME chemin que le bouton. `pdfOctets` rend le
   * fichier en base64 pour que le banc le valide EN NODE (offsets de la table
   * `xref`, longueurs de flux, inflation zlib) sans rien emprunter au module qui
   * l'a écrit : une structure qui n'est vérifiable que par son auteur n'est pas
   * vérifiée.
   */
  pdfPlan: (cadre: ExportCadre = 'tout') => planPdf(cadre),
  pdfExporter: (cadre: ExportCadre = 'tout', fond = true) => exporterPdf(cadre, fond),
  pdfOctets: async (cadre: ExportCadre = 'tout', fond = true) => {
    const src = sourceVectorielle(cadre, fond, 'pdf')
    if (src === null) return null
    const u = await ecrirePdf({
      w: src.w, h: src.h, fond: src.fond, calques: src.calques,
      inventaire: src.inventaire, titre: 'banc.pdf', build: __ENCRE_BUILD__,
    })
    let bin = ''
    const PAS = 0x8000
    for (let i = 0; i < u.length; i += PAS) bin += String.fromCharCode(...u.subarray(i, i + PAS))
    return { octets: u.length, b64: btoa(bin) }
  },
  /** L'approximation du cercle par quatre Béziers, mesurée : si l'écart au
   * rayon dépassait le dixième de pour-cent, les disques du PDF ne seraient
   * plus les disques de l'écran. */
  pdfCercle: (r = 100) => pdfCercleSelfTest(r),
  /**
   * CADRE D'EXPORT (vague 7, T8). `region()` est une LECTURE — le mode est-il
   * ouvert, et quel rectangle monde est retenu ; `regionOuvrir` passe par le
   * MÊME chemin que le bouton du panneau, et `regionFermer` par celui d'Échap.
   * Le rectangle, lui, se pose au pointeur : le banc le fait comme la main.
   */
  region: () => ({
    ouvert: regionActive(),
    monde: regionExport === null ? null : { ...regionExport },
  }),
  regionOuvrir: () => ouvrirRegion(),
  /**
   * RÉFÉRENCE (vague 7, T9). `reference()` est une LECTURE d'état ; le
   * chargement passe par le MÊME chemin que le bouton (un `File`, comme le
   * sélecteur en produit un).
   */
  reference: () => referenceEtat(),
  referenceAjuste: () => ajustementActif(),
  referenceOublier: () => oublierReference(),
  /** Charge par le MÊME chemin que le sélecteur de fichier : celui-ci produit
   * un `File`, le banc en fabrique un — aucun second chemin d'import. */
  referenceCharger: (f: File) => chargerReference(f),
  referenceOpacite: (v: number) => setOpaciteReference(v),
  /** FENÊTRE DE BANC : pose le rectangle monde directement. Le geste réel est
   * le mode d'ajustement ; ceci sert à placer la référence à un endroit CHOISI
   * pour qu'une sonde tombe dessus, sans dépendre de la vue courante. */
  referencePoser: (r: { x0: number; y0: number; x1: number; y1: number }) => referencePoserRect(r),
  regionFermer: () => fermerRegion(),
  /** Le rectangle MONDE d'un cadre, tel que l'exporteur le verra — c'est la
   * grandeur qui doit être la même pour le PNG et pour le SVG. */
  cadreMonde: (cadre: ExportCadre = 'region') => rectangleCadre(cadre),
  cadreNote: (cadre: ExportCadre = 'selection') => noteCadre(cadre),
  /** La copie de sécurité prise avant le dernier remplacement : elle doit
   * EXISTER et se ré-importer, sinon le filet est une croyance. */
  encreCopie: () =>
    derniereCopie === null
      ? null
      : { nom: derniereCopie.nom, octets: derniereCopie.octets.length, b64: base64Octets(derniereCopie.octets) },
  /** Sonde de pixel (tests) : rgba du COMPOSITE à l'écran — les modes de
   * fusion/écrêtage se valident par mesure, jamais par l'état (leçon n°38). */
  pick: (x: number, y: number) => {
    const out = app.renderer.extract.pixels({
      target: app.stage,
      frame: new Rectangle(x, y, 1, 1),
      resolution: 1,
    })
    return [out.pixels[0]!, out.pixels[1]!, out.pixels[2]!, out.pixels[3]!]
  },
}
