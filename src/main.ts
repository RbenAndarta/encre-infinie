import { AlphaFilter, Application, Graphics, MeshSimple, Rectangle, Texture } from 'pixi.js'
import { quickShape, linePoints, ellipsePoints, type ShapeResult } from './quickshape'
import { DebugOverlay } from './debug'
import { COULEURS, installPalette } from './palette'
import {
  tessellateStroke,
  bakeSelfTest,
  bakeRadius,
  bakedBrush,
  type BrushOptions,
  type StrokeGeometry,
} from './tessellate'
import { Camera } from './camera'
import { setChunkClock } from './chunks'
import { installNavigation } from './nav'
import { SpatialIndex } from './spatial'
import { generateSeed } from './seed'
import { TileField } from './tiles'
import { LayerStack, MAX_LAYERS } from './layers'
import { installLayerPanel } from './layerpanel'
import { Tools, togglePopover } from './tools'
import { History, type HistoryOp, type StrokeGeom } from './history'
import { Persistence } from './persist'
import type { StrokeRec } from './types'
import {
  orderSortSelfTest,
  orderFallbackCount,
  allocateSplitOrders,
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
window.addEventListener('resize', () => {
  camera.setViewport(window.innerWidth, window.innerHeight)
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
 * Conséquence à surveiller : les `order` ne se recompactent JAMAIS tout seuls,
 * donc ils dérivent vers le haut au fil des sessions (dessiner 1000, en
 * effacer 900, recharger → 100 traits d'`order` jusqu'à 1000). Le plancher est
 * la profondeur (`Chunk.depthFor`, ~1,2 M). Une recompaction EXPLICITE et
 * différée est prévue — jamais une renumérotation à chaud (c'est exactement le
 * couple `Compress ZIndexes` / `Fix Broken ZIndexes` d'Endless Paper, cf.
 * docs/moteur-ordre.md §« Confirmation empirique »). Suivi : `__encre.state()`.
 */
let nextOrder = 0
const lockedStrokes: StrokeRec[] = []
/** Derniers traits dessinés : toujours montés, même en mode tuiles. */
const recentStrokes: StrokeRec[] = []
const index = new SpatialIndex<StrokeRec>(strokes)

// Moteur chunké PAR DÉFAUT (décision Reda 2026-07-18). Repli de secours :
// ?legacy=1 réactive l’ancien moteur par mesh individuel (validé à 100k).
const useChunks = !new URLSearchParams(location.search).has('legacy')
// Pile de calques (vague 3) : chaque calque possède son ChunkField et son
// conteneur de meshes (zIndex = `order`, PAS l'id — l'empilement fait foi DANS le
// calque, l'empilement inter-calques prime).
const stack = new LayerStack(app.renderer, strokes, (s, detail) =>
  tessellateStroke(s.points, { ...s.brush, detail }),
)
const tiles = new TileField(app.renderer, index, strokes, textureFor, {
  order: (layerId) => stack.orderIndex(layerId),
  alpha: (layerId) => stack.alphaOf(layerId),
})
app.stage.addChild(tiles.layer)
app.stage.addChild(stack.host)

function meshFromGeo(geo: StrokeGeometry, color: string, zIndex: number): MeshSimple {
  const mesh = new MeshSimple({
    texture: textureFor(color),
    vertices: geo.positions.slice(0, geo.vertexCount * 2),
    uvs: new Float32Array(geo.vertexCount * 2),
    indices: geo.indices.slice(0, geo.indexCount),
  })
  mesh.autoUpdate = false
  mesh.zIndex = zIndex
  return mesh
}

function tessOptionsFor(s: StrokeRec): BrushOptions {
  let mult = 1
  let detail = Math.min(Math.max(camera.zoom / s.drawZoom, 1), 1e6)
  if (s.locked) {
    mult = s.drawZoom / camera.zoom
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
  return { ...s.brush, minRadius: 0.35, detail, radiusScale: mult }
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
  const sc = camera.zoom / s.drawZoom
  const sx = (s.originX - camera.x) * camera.zoom + camera.viewW / 2
  const sy = (s.originY - camera.y) * camera.zoom + camera.viewH / 2
  s.mesh.position.set(sx, sy)
  s.mesh.scale.set(sc)
  s.mesh.rotation = 0
}

const selected = new Set<StrokeRec>()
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

/** État d'une TRANSFORMATION de sélection (3E : échelle/rotation), regroupé
 * ICI d'un bloc pour la même raison que le déplacement (leçon n°11 :
 * `clearSelection` l'éteint dès `tools.install()`). La matrice courante est
 * un pivot monde + rotation + échelle x/y + translation ; les poignées la
 * pilotent, le lâcher réécrit les points. */
type XformHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate'
interface XformState {
  pivotX: number
  pivotY: number
  theta: number
  sx: number
  sy: number
  tx: number
  ty: number
}
let xforming = false
let xHandle: XformHandle | null = null
/** Non-null UNIQUEMENT pendant un geste de transformation : `layoutStroke`
 * s'en sert pour placer les meshes sélectionnés via la matrice (au lieu du
 * simple scale). Null le reste du temps = zéro surcoût hors geste. */
let activeXform: XformState | null = null
let xStartBox: [number, number, number, number] = [0, 0, 0, 0]
let xStartAngle = 0
/** Géométrie d'origine de la sélection courante (bouton « Réinitialiser ») :
 * les buffers sont partagés/immuables, donc mémoriser la référence suffit. */
const selOriginal = new Map<number, StrokeGeom>()
/** Bulle DOM de lecture d'angle (rotation). Déclarée ICI et non près de
 * `drawSelectionBox` : `clearSelection`→`cancelXform`→`hideXformAngle` la lit
 * dès `tools.install()`, bien avant la section transform (TDZ, leçon n°11). */
const xformAngleEl = document.getElementById('xform-angle') as HTMLDivElement

function mountStroke(s: StrokeRec, fade = false, coarse = false): void {
  // La gomme pixel exige le depth buffer des chunks : sans lui (moteur
  // legacy), le trait de gomme n'a aucun effet — on ne le monte pas.
  if (!useChunks && s.erase) return
  // File en surcharge : montage GROSSIER (détail 1) — l'important est de
  // couvrir vite, la recuisson LOD raffinera (continuum net ← flou).
  const opts = tessOptionsFor(s)
  const detail = coarse ? 1 : opts.detail
  const geo = tessellateStroke(s.points, coarse ? { ...opts, detail: 1 } : opts)
  if (geo.indexCount === 0) return
  // Chemin chunké : insertion fusionnée, pas de mesh individuel, pas de
  // démontage (le chunk est résident) — dans le champ du calque du trait.
  // Un trait en cours de DÉPLACEMENT est exclu : il vit sur un mesh qui
  // suit la pointe (sinon, fondu de naissance redémarré à chaque frame).
  if (useChunks && !s.locked && !s.dragging) {
    const field = stack.fieldFor(s.layerId)
    if (!field.has(s.id)) {
      field.add(s, geo, detail ?? 1, fade)
    }
    return
  }
  s.mesh = meshFromGeo(geo, s.color, s.order)
  if (s.alpha < 1) s.mesh.filters = [alphaFilterFor(s.alpha)]
  if (selected.has(s)) s.mesh.alpha = 0.55
  s.tessAtZoom = camera.zoom
  stack.meshHostFor(s.layerId).addChild(s.mesh)
  layoutStroke(s)
}

function unmountStroke(s: StrokeRec): void {
  if (!s.mesh) return
  s.mesh.removeFromParent()
  // Ne JAMAIS destroy(true) : la texture de couleur est partagée entre traits.
  s.mesh.destroy()
  s.mesh = null
}

// --- visibilité : requête quadtree + file de montage budgétée ---
let mounted: StrokeRec[] = []
const mountQueue: StrokeRec[] = []
let epoch = 0
/** Vue trop dense pour des meshes individuels → tuiles raster. */
let farMode = false

function refreshVisible(): void {
  epoch++
  const margin = 32 / camera.zoom
  const wx0 = camera.x - camera.viewW / 2 / camera.zoom - margin
  const wy0 = camera.y - camera.viewH / 2 / camera.zoom - margin
  const wx1 = camera.x + camera.viewW / 2 / camera.zoom + margin
  const wy1 = camera.y + camera.viewH / 2 / camera.zoom + margin
  const minWorld = BASE_MIN_PX / camera.zoom

  // Densité mesurée SANS filtre de taille : au dézoom extrême les traits
  // passent tous sous le seuil apparent mais doivent rester visibles (tuiles).
  farMode = index.count(wx0, wy0, wx1, wy1, 0, MAX_MOUNTED + 1) > MAX_MOUNTED
  if (!farMode) {
    index.query(wx0, wy0, wx1, wy1, minWorld, (id) => {
      const s = strokes[id]!
      if (s.locked) return // traités à part (taille écran constante)
      if (!useChunks && s.erase) return // gomme pixel : chunks uniquement
      s.epoch = epoch
      if (s.dragging) return // mesh temporaire du déplacement : jamais remis en file
      if (!s.queued && !(useChunks ? stack.fieldFor(s.layerId).has(s.id) : !!s.mesh)) {
        s.queued = true
        mountQueue.push(s)
      }
    })
    // Remplissage dans l'ordre de la pile, DESSUS D'ABORD (pop prend la fin
    // → ids croissants en file = récents montés en premier). Un trait plus
    // ancien arrive ensuite SOUS le récent (depth buffer) : son recouvrement
    // n'est jamais montré — fini le trait qui apparaît puis « disparaît à
    // la superposition » pendant un remplissage à froid (retour Reda).
    if (mountQueue.length > 1) mountQueue.sort((a, b) => a.order - b.order)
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

  // Démonte ce qui est sorti du champ (ou passé sous le seuil). Un trait en
  // cours de DÉPLACEMENT est épinglé : il n'est plus dans le champ de chunks
  // et son seul rendu est ce mesh. Le démonter (sortie de l'écran pendant le
  // geste, ou vue dense où la requête quadtree ne tourne pas) le rendrait
  // invisible jusqu'au lâcher — le bug d'origine par un autre chemin.
  // `removeStroke` remet `dragging` à faux : aucun supprimé ne survit ici.
  const still: StrokeRec[] = []
  for (const s of mounted) {
    if (s.dragging || (s.epoch === epoch && !s.deleted)) still.push(s)
    else unmountStroke(s)
  }
  mounted = still
}

function processMountQueue(): void {
  // Budget TEMPS (pas un compte fixe) : le remplissage d'une zone froide ne
  // vole jamais la frame — c'était une source majeure de saccades. En
  // surcharge (> 400 en attente), montage grossier : couvrir d'abord,
  // le LOD raffine ensuite.
  const deadline = performance.now() + (useChunks ? 2.5 : 1.5)
  let budget = useChunks ? 300 : MOUNT_BUDGET
  const coarse = mountQueue.length > 400
  while (budget > 0 && mountQueue.length > 0 && performance.now() < deadline) {
    const s = mountQueue.pop()!
    s.queued = false
    // `dragging` : le trait a pu être mis en file AVANT le début du geste ;
    // le monter maintenant écraserait `s.mesh` sans démonter l'ancien →
    // mesh orphelin visible à jamais à l'ancienne position (leçons 34-35).
    if (s.epoch !== epoch || s.deleted || s.dragging) continue
    if (useChunks && !s.locked) {
      if (!stack.fieldFor(s.layerId).has(s.id)) {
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

// --- outils / palette / coquille ---
const tools = new Tools()
/** Pipette armée par le bouton Modify de la sidebar (un coup). */
let pipetteArmed = false

let currentColor: string = COULEURS[0]
const paletteApi = installPalette((c) => {
  currentColor = c
  const dot = document.getElementById('pastille-couleur')
  if (dot) dot.style.background = c
})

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

function uploadLive(mesh: MeshSimple, geo: StrokeGeometry): void {
  const g = mesh.geometry
  g.getBuffer('aPosition').data = geo.positions.subarray(0, geo.vertexCount * 2)
  g.getBuffer('aUV').data = geo.uvs.subarray(0, geo.vertexCount * 2)
  g.indexBuffer.data = geo.indices.subarray(0, geo.indexCount)
}

// Visuels d'outillage (hors chemin chaud) : curseur de gomme, tracé du lasso,
// cadre de sélection.
const eraserGfx = new Graphics()
const lassoGfx = new Graphics()
const selGfx = new Graphics()
app.stage.addChild(selGfx, lassoGfx, eraserGfx)

function updateEraserCursor(x: number, y: number): void {
  eraserGfx.clear()
  if (tools.tool !== 'eraser') return
  eraserGfx.circle(x, y, tools.eraserSize).stroke({ color: 0x666666, width: 1.5 })
}

// Barre d'actions de sélection (3C, le « Copy & Paste » de la barre
// Procreate) : DOM discret, mis à jour SEULEMENT quand l'état change —
// aucun travail au départ d'un trait (revue hot-path). Déclarée AVANT
// tools.install (qui déclenche clearSelection → syncSelectionBar) :
// l'ordre d'initialisation des modules à effets, leçon n°11.
const selBar = document.getElementById('selection-bar') as HTMLDivElement
let selBarShown = false
function syncSelectionBar(): void {
  const want = selected.size > 0
  if (want === selBarShown) return
  selBarShown = want
  selBar.style.display = want ? 'flex' : 'none'
}

tools.install(
  () => {
    updateEraserCursor(-100, -100)
    if (tools.tool !== 'lasso') clearSelection()
  },
  {
    onUndo: () => history.undo(),
    onRedo: () => history.redo(),
    onPipette: () => {
      pipetteArmed = true
      document.getElementById('btn-modify')?.classList.add('actif')
    },
  },
)

// État du trait en cours : buffer plat muté en place, rien d'autre.
let livePoints: number[][] = []
let liveType = 'mouse'
let liveDirty = false
let drawing = false
/** Trait en cours = gomme pixel (aperçu sur liveEraseMesh, finalisé erase). */
let liveIsErase = false
/** Trait en cours sous Alpha Lock (capturé au départ). */
let liveLocked = false
let thicknessLock = false
let liveColor: string = currentColor
let liveBrush: BrushOptions = { size: 6, thinning: 0.35, streamline: 0.35, simulatePressure: true }
let liveAlpha = 1

function makeBrush(pointerType: string): { brush: BrushOptions; alpha: number } {
  const p = tools.brushParams()
  return {
    brush: {
      size: p.size,
      thinning: p.thinning,
      // StreamLine réglable par brosse (curseur). Stylet : pression réelle ;
      // souris/doigt : pression simulée par la vitesse.
      streamline: p.streamline,
      simulatePressure: p.pressureOn ? pointerType !== 'pen' : false,
      taperStart: p.taperStart,
      taperEnd: p.taperEnd,
      tip: p.tip,
    },
    alpha: p.alpha,
  }
}

const debug = new DebugOverlay()
const surface = app.canvas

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
  livePoints = []
  liveMesh.visible = false
  liveEraseMesh.visible = false
  liveDirty = false
}

const nav = installNavigation(surface, camera, {
  isDrawing: () => drawing || erasing || lassoActive || movingSel,
  cancelStroke,
  undo: () => history.undo(),
  redo: () => history.redo(),
})

// --- historique (undo/redo illimité) ---
/** Un morceau à créer : ses points bakés + la nature de ses deux bouts. */
interface SplitPiece {
  points: Float32Array
  capStart: boolean
  capEnd: boolean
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
 */
function splitStroke(s: StrokeRec, pieces: SplitPiece[]): number[] {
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
    const brush =
      piece.capStart && piece.capEnd
        ? base
        : { ...base, capStart: piece.capStart, capEnd: piece.capEnd }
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
      s.locked,
      s.alpha,
      s.layerId,
      s.erase,
      s.alphaLocked,
      orders[i]!,
    )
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
  index.remove(id)
  if (!s.erase) stack.noteInk(s.layerId, -1)
  if (useChunks) stack.fieldFor(s.layerId).remove(id)
  unmountStroke(s)
  const mi = mounted.indexOf(s)
  if (mi >= 0) mounted.splice(mi, 1)
  selected.delete(s)
  tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
  camera.dirty = true
  persist.markDirty(id)
  stack.touch(s.layerId)
}

function restoreStroke(id: number): void {
  const s = strokes[id]!
  if (!s.deleted) return
  s.deleted = false
  index.insert(id)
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
    index.remove(id)
    if (useChunks) stack.fieldFor(s.layerId).remove(id) // re-inséré à la nouvelle cellule via refresh
    s.originX += dx
    s.originY += dy
    s.wx0 += dx
    s.wx1 += dx
    s.wy0 += dy
    s.wy1 += dy
    index.insert(id)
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

// --- gomme : efface le trait au premier passage ---
let erasing = false
let eraseHits: number[] = []
let lastEraseX = 0
let lastEraseY = 0

function strokeHitAt(s: StrokeRec, wx: number, wy: number, rWorld: number): boolean {
  const lx = (wx - s.originX) * s.drawZoom
  const ly = (wy - s.originY) * s.drawZoom
  const r = rWorld * s.drawZoom + s.brush.size * 0.5
  const r2 = r * r
  const pts = s.points
  const n = pts.length / 3
  let ax = pts[0]!
  let ay = pts[1]!
  if (n === 1) {
    const dx = ax - lx
    const dy = ay - ly
    return dx * dx + dy * dy < r2
  }
  for (let i = 1; i < n; i++) {
    const bx = pts[i * 3]!
    const by = pts[i * 3 + 1]!
    const vx = bx - ax
    const vy = by - ay
    const len2 = vx * vx + vy * vy
    let t = len2 > 0 ? ((lx - ax) * vx + (ly - ay) * vy) / len2 : 0
    if (t < 0) t = 0
    else if (t > 1) t = 1
    const dx = lx - (ax + vx * t)
    const dy = ly - (ay + vy * t)
    if (dx * dx + dy * dy < r2) return true
    ax = bx
    ay = by
  }
  return false
}

function eraseAt(px: number, py: number): void {
  const [wx, wy] = camera.screenToWorld(px, py)
  const rw = tools.eraserSize / camera.zoom
  // N'efface que le trait le PLUS RÉCENT sous la gomme (celui du dessus) —
  // on pèle la pile trait par trait au lieu de tout emporter d'un coup.
  // Scopée au calque ACTIF (comportement Procreate).
  let top = -1
  index.query(wx - rw, wy - rw, wx + rw, wy + rw, 0, (id) => {
    const s = strokes[id]!
    if (id > top && !s.erase && s.layerId === stack.activeId && strokeHitAt(s, wx, wy, rw)) top = id
  })
  if (top >= 0) {
    removeStroke(top)
    eraseHits.push(top)
  }
}

// --- lasso : sélection / déplacement / suppression ---
let lassoActive = false
let lassoPts: number[] = []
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
function pointInPoly(px: number, py: number, poly: number[]): boolean {
  let wn = 0
  const n = poly.length / 2
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xj = poly[j * 2]!
    const yj = poly[j * 2 + 1]!
    const xi = poly[i * 2]!
    const yi = poly[i * 2 + 1]!
    // Arête j→i. Bande semi-ouverte en y (`<=` d'un côté, `>` de l'autre) :
    // un sommet exactement à la hauteur `py` n'est compté qu'une seule fois.
    // `isLeft` = produit vectoriel (j→i) × (j→P) : > 0 ⇔ P est à gauche.
    if (yj <= py) {
      if (yi > py && (xi - xj) * (py - yj) - (px - xj) * (yi - yj) > 0) wn++
    } else if (yi <= py && (xi - xj) * (py - yj) - (px - xj) * (yi - yj) < 0) wn--
  }
  return wn !== 0
}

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
function polyToStrokeLocal(s: StrokeRec, poly: number[]): number[] {
  const osx = (s.originX - camera.x) * camera.zoom + camera.viewW / 2
  const osy = (s.originY - camera.y) * camera.zoom + camera.viewH / 2
  const inv = s.drawZoom / camera.zoom
  const out = new Array<number>(poly.length)
  for (let i = 0; i < poly.length; i += 2) {
    out[i] = (poly[i]! - osx) * inv
    out[i + 1] = (poly[i + 1]! - osy) * inv
  }
  return out
}

/** Paramètres t ∈ (0,1) le long du segment AB où il croise un bord du polygone,
 * triés. Bord semi-ouvert côté polygone (u ∈ [0,1)) pour ne pas compter deux
 * fois un croisement tombant sur un sommet partagé. */
function segPolyCrossings(ax: number, ay: number, bx: number, by: number, poly: number[]): number[] {
  const ts: number[] = []
  const rx = bx - ax
  const ry = by - ay
  const m = poly.length / 2
  for (let i = 0, j = m - 1; i < m; j = i++) {
    const cx = poly[j * 2]!
    const cy = poly[j * 2 + 1]!
    const sx = poly[i * 2]! - cx
    const sy = poly[i * 2 + 1]! - cy
    const denom = rx * sy - ry * sx
    if (denom === 0) continue // parallèle
    const t = ((cx - ax) * sy - (cy - ay) * sx) / denom
    const u = ((cx - ax) * ry - (cy - ay) * rx) / denom
    if (t > 1e-7 && t < 1 - 1e-7 && u >= 0 && u < 1) ts.push(t)
  }
  ts.sort((p, q) => p - q)
  return ts
}

/** Un tronçon issu de la découpe. `capStart`/`capEnd` disent si l'extrémité
 * correspondante est une VRAIE extrémité du tracé d'origine (true) ou une
 * COUPURE (false) — l'embout plat en dépend, sans quoi chaque coupure laisse
 * une couture. */
interface ClipRun {
  points: Float32Array
  inside: boolean
  capStart: boolean
  capEnd: boolean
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
function clipBakedByPoly(baked: Float32Array, polyLocal: number[]): ClipRun[] {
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
    for (const t of segPolyCrossings(ax, ay, bx, by, polyLocal)) {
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
  let capStart = true // la 1re suite démarre à la vraie extrémité du tracé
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
      if (run.length >= 6) runs.push({ points: Float32Array.from(run), inside: runIn, capStart, capEnd: false })
      run = [px, py, bp[(k - 1) * 3 + 2]!, x, y, r]
      runIn = midIn
      capStart = false
    }
  }
  if (run.length >= 6) runs.push({ points: Float32Array.from(run), inside: runIn, capStart, capEnd: true })
  return runs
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
  const [wx0, wy0] = camera.screenToWorld(x0, y0)
  const [wx1, wy1] = camera.screenToWorld(x1, y1)
  const out: StrokeRec[] = []
  index.query(wx0, wy0, wx1, wy1, 0, (id) => {
    if (out.length < 20000) out.push(strokes[id]!)
  })
  return out
}

function selectByLasso(poly: number[]): void {
  clearSelection()
  const splitGroups: { origId: number; pieceIds: number[] }[] = []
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
  // Copie : en legacy, `selectionCandidates` renvoie la liste VIVANTE
  // `mounted`, où `splitStroke` pousse les morceaux — sans copie, ils seraient
  // re-parcourus comme candidats et redécoupés (piège hérité de la 3F.1).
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
    if (s.erase && !useChunks) continue
    if (!stack.visibleById(s.layerId)) continue
    const n = s.points.length / 3
    // Classification dedans/dehors en px ÉCRAN, contre le polygone d'origine.
    //
    // Deux précautions de coût, parce que ce balayage tourne sur TOUS les
    // candidats (jusqu'à 20 000, filtre par bbox) au relâché du lasso :
    // - **rejet par la bbox du polygone d'abord** : hors bbox ⇒ hors polygone,
    //   c'est une implication, pas une approximation. Sans elle, un trait
    //   entièrement DEHORS — le cas majoritaire — ne sort jamais en avance et
    //   paie `points × sommets du lasso` (mesuré jusqu'à 3,5 s de gel sur un
    //   document dense : un lasso à main levée fait ~300 sommets) ;
    // - classification en ÉCRAN, donc **pas de copie du polygone par
    //   candidat** (elle coûtait ~96 Mo transitoires par geste). Le repère
    //   local n'est calculé que pour les traits À CHEVAL, qui seuls clippent.
    const sc = camera.zoom / s.drawZoom
    const osx = (s.originX - camera.x) * camera.zoom + camera.viewW / 2
    const osy = (s.originY - camera.y) * camera.zoom + camera.viewH / 2
    let anyIn = false
    let anyOut = false
    for (let i = 0; i < n; i++) {
      const px = osx + s.points[i * 3]! * sc
      const py = osy + s.points[i * 3 + 1]! * sc
      if (px < polyX0 || px > polyX1 || py < polyY0 || py > polyY1) anyOut = true
      else if (pointInPoly(px, py, poly)) anyIn = true
      else anyOut = true
      if (anyIn && anyOut) break
    }
    if (!anyIn) continue // entièrement dehors
    if (!anyOut || n < 2) {
      // entièrement dedans (ou trait d'un seul point) → sélection ENTIÈRE
      tintSelected(s)
      continue
    }
    // À CHEVAL → découpe. On clippe les points BAKÉS : le rayon y est déjà figé
    // (point 3), donc les morceaux gardent la largeur exacte du parent et le
    // rayon s'interpole proprement à la coupure.
    const polyLocal = polyToStrokeLocal(s, poly)
    const runs = clipBakedByPoly(bakeRadius(s.points, s.brush), polyLocal)
    // UNE SEULE suite = le clip n'a rien coupé : on prend le trait entier.
    // Sans ce garde, REJOUER le même lasso re-découpe à l'infini — les bouts
    // d'un morceau déjà coupé tombent EXACTEMENT sur le bord du polygone, où
    // `pointInPoly` est un tirage à pile ou face en flottant : le morceau se
    // déclare « à cheval », le clip ne trouve aucun croisement, et on
    // remplaçait quand même le trait par une copie de lui-même (ids neufs, op
    // d'historique, écriture disque, et bouts coupés repassés en extrémités
    // → changement d'apparence). Sélectionner puis re-sélectionner est un
    // geste courant. Ce garde couvre aussi le cas « aucune suite intérieure ».
    if (runs.length < 2 || !runs.some((r) => r.inside)) {
      tintSelected(s)
      continue
    }
    const pieceIds = splitStroke(s, runs)
    if (pieceIds.length === 0) {
      tintSelected(s)
      continue
    }
    for (let i = 0; i < pieceIds.length; i++) {
      if (runs[i]!.inside) tintSelected(strokes[pieceIds[i]!]!)
    }
    splitGroups.push({ origId: s.id, pieceIds })
  }
  if (splitGroups.length > 0) {
    history.push({ type: 'split', groups: splitGroups })
    persist.schedulePending()
    camera.dirty = true
  }
  // géométrie d'origine (bouton Réinitialiser) — buffers partagés, réf suffit
  selOriginal.clear()
  for (const s of selected) selOriginal.set(s.id, snapshotGeom(s))
  syncSelectionBar()
}

/** Ajoute un trait à la sélection et le teinte (jamais une gomme : invisible
 * par nature, mais elle fait bien partie de la sélection — leçon n°53). */
function tintSelected(s: StrokeRec): void {
  selected.add(s)
  if (s.erase) return
  if (s.mesh) s.mesh.alpha = 0.55
  if (useChunks) stack.fieldFor(s.layerId).recolor(s.id, s.color, s.alpha * 0.45)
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
  moveIds = []
}

function clearSelection(): void {
  cancelSelectionMove() // geste interrompu = sélection remise à sa place
  cancelXform() // transform en cours = abandonné (points inchangés, cf. cancelXform)
  endSelectionDrag() // jamais de trait laissé hors chunks
  for (const s of selected) {
    if (s.mesh) s.mesh.alpha = 1
    // jamais de recolor d'une bande de gomme : elle doit rester invisible
    if (useChunks && !s.erase) stack.fieldFor(s.layerId).recolor(s.id, s.color, s.alpha)
  }
  selected.clear()
  selOriginal.clear()
  selGfx.clear()
  syncSelectionBar()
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
  if (!useChunks) return // legacy : déjà des meshes individuels
  // Grosse sélection : tessellation GROSSIÈRE (détail 1) le temps du geste —
  // même compromis que le montage en surcharge (« couvrir vite, la recuisson
  // LOD raffine »). Le coût de départ/fin reste O(sélection) : c'est la
  // limite connue de ce chemin, mesurée et consignée.
  const coarse = selected.size > 64
  for (const s of selected) {
    if (s.dragging || s.locked) continue // verrouillé = déjà un mesh
    // GOMME PIXEL : pas de mesh de drag — la bande est invisible par nature
    // et son effet passe par le depth buffer du champ, qu'un mesh individuel
    // n'a pas. On la sort du champ (son trou disparaît LE TEMPS DU GESTE,
    // transitoire assumé comme l'aperçu d'encre) et elle re-rentre au lâcher
    // à sa nouvelle position via le chemin normal d'endSelectionDrag.
    if (s.erase) {
      s.epoch = epoch
      s.dragging = true
      stack.fieldFor(s.layerId).remove(s.id)
      continue
    }
    // On ne sort le trait du champ QU'UNE FOIS son mesh en place : sinon un
    // trait sans géométrie exploitable resterait « dragging », hors chunks et
    // sans mesh — invisible pour de bon.
    if (!s.mesh) {
      const opts = tessOptionsFor(s)
      const geo = tessellateStroke(s.points, coarse ? { ...opts, detail: 1 } : opts)
      if (geo.indexCount === 0) continue
      s.mesh = meshFromGeo(geo, s.color, s.order)
      if (s.alpha < 1) s.mesh.filters = [alphaFilterFor(s.alpha)]
      s.mesh.alpha = 0.55 // teinte de sélection (équivalent du recolor en chunk)
      s.tessAtZoom = camera.zoom
      stack.meshHostFor(s.layerId).addChild(s.mesh)
      layoutStroke(s)
      mounted.push(s)
    }
    s.epoch = epoch
    s.dragging = true
    stack.fieldFor(s.layerId).remove(s.id)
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
    const field = stack.fieldFor(s.layerId)
    if (!field.has(s.id)) {
      const opts = tessOptionsFor(s)
      const detail = coarse ? 1 : (opts.detail ?? 1)
      const geo = tessellateStroke(s.points, coarse ? { ...opts, detail: 1 } : opts)
      if (geo.indexCount > 0) field.add(s, geo, detail, false)
    }
    // la sélection reste teintée — sauf la gomme, invisible par nature
    if (!s.erase) field.recolor(s.id, s.color, s.alpha * 0.45)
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

function selectionBBoxWorld(): [number, number, number, number] | null {
  if (selected.size === 0) return null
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
  return [x0, y0, x1, y1]
}

// ————————————————————— transformation de sélection (3E) —————————————————————

const HANDLE_HIT = 12 // rayon d'accroche écran d'une poignée
const ROT_OFFSET = 28 // poignée de rotation, px écran au-dessus du haut
const XROT_GREEN = 0x34c759 // nœud de rotation (vert, signalétique Procreate)

function snapshotGeom(s: StrokeRec): StrokeGeom {
  return { points: s.points, originX: s.originX, originY: s.originY, drawZoom: s.drawZoom }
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
  const dx = (wx - tf.pivotX) * tf.sx
  const dy = (wy - tf.pivotY) * tf.sy
  const cs = Math.cos(tf.theta)
  const sn = Math.sin(tf.theta)
  return [tf.pivotX + dx * cs - dy * sn + tf.tx, tf.pivotY + dx * sn + dy * cs + tf.ty]
}

/** Place le mesh d'un trait sélectionné selon la matrice (pas de
 * re-tessellation) : position = origine transformée à l'écran, rotation = θ,
 * échelle = zoom·(sx,sy)/drawZoom. Dérivation : le point local p (px dessin)
 * arrive à l'écran en pos + R·diag(sx,sy)·p·(zoom/drawZoom). */
function layoutStrokeXform(s: StrokeRec, tf: XformState): void {
  if (!s.mesh) return
  const [wox, woy] = xformPoint(s.originX, s.originY, tf)
  s.mesh.position.set(
    (wox - camera.x) * camera.zoom + camera.viewW / 2,
    (woy - camera.y) * camera.zoom + camera.viewH / 2,
  )
  s.mesh.rotation = tf.theta
  const k = camera.zoom / s.drawZoom
  s.mesh.scale.set(k * tf.sx, k * tf.sy)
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
  return { points: np, originX: nox, originY: noy, drawZoom: newDrawZoom }
}

/** Installe une géométrie sur un trait NON en cours de drag (transform
 * instantané / undo-redo / legacy) : retrait du champ/mesh, réécriture des
 * points, recalcul, re-tessellation. Invalide les tuiles départ + arrivée. */
function setStrokeGeometry(s: StrokeRec, geom: StrokeGeom): void {
  tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1) // ancienne emprise
  const inField = useChunks && !s.locked && !s.dragging && !s.deleted
  index.remove(s.id)
  if (inField) stack.fieldFor(s.layerId).remove(s.id)
  s.points = geom.points
  s.originX = geom.originX
  s.originY = geom.originY
  s.drawZoom = geom.drawZoom
  recomputeBounds(s)
  if (!s.deleted) {
    index.insert(s.id)
    tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1) // nouvelle emprise
  }
  if (s.mesh) {
    // trait verrouillé / legacy : reconstruire le mesh depuis les points neufs
    s.mesh.removeFromParent()
    s.mesh.destroy()
    s.mesh = null
    if (!s.deleted) {
      const geo = tessellateStroke(s.points, tessOptionsFor(s))
      if (geo.indexCount > 0) {
        s.mesh = meshFromGeo(geo, s.color, s.order)
        if (s.alpha < 1) s.mesh.filters = [alphaFilterFor(s.alpha)]
        if (selected.has(s)) s.mesh.alpha = 0.55
        stack.meshHostFor(s.layerId).addChild(s.mesh)
        s.tessAtZoom = camera.zoom
        layoutStroke(s)
      }
    }
  } else if (inField && !s.deleted) {
    const opts = tessOptionsFor(s)
    const geo = tessellateStroke(s.points, opts)
    if (geo.indexCount > 0) {
      stack.fieldFor(s.layerId).add(s, geo, opts.detail ?? 1, false)
      if (selected.has(s) && !s.erase) stack.fieldFor(s.layerId).recolor(s.id, s.color, s.alpha * 0.45)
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
  if (ids.length === 0) return
  const before = ids.map((id) => snapshotGeom(strokes[id]!))
  let anyDragging = false
  for (const id of ids) {
    const s = strokes[id]!
    const geom = applyXformToStroke(s, tf)
    if (s.dragging) {
      anyDragging = true
      tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
      s.points = geom.points
      s.originX = geom.originX
      s.originY = geom.originY
      s.drawZoom = geom.drawZoom
      recomputeBounds(s)
      index.remove(id)
      index.insert(id)
      tiles.invalidate(s.wx0, s.wy0, s.wx1, s.wy1)
    } else {
      setStrokeGeometry(s, geom)
    }
  }
  if (anyDragging) endSelectionDrag() // retour au champ depuis les points NEUFS
  const after = ids.map((id) => snapshotGeom(strokes[id]!))
  history.push({ type: 'transform', ids, before, after })
  persist.schedulePending()
  camera.dirty = true
}

/** Coordonnées écran des 8 poignées d'échelle + rotation, depuis la bbox monde. */
function handlePositions(b: [number, number, number, number]): Record<XformHandle, [number, number]> {
  const x0 = (b[0] - camera.x) * camera.zoom + camera.viewW / 2
  const y0 = (b[1] - camera.y) * camera.zoom + camera.viewH / 2
  const x1 = (b[2] - camera.x) * camera.zoom + camera.viewW / 2
  const y1 = (b[3] - camera.y) * camera.zoom + camera.viewH / 2
  const mx = (x0 + x1) / 2
  const my = (y0 + y1) / 2
  return {
    nw: [x0, y0], n: [mx, y0], ne: [x1, y0], e: [x1, my],
    se: [x1, y1], s: [mx, y1], sw: [x0, y1], w: [x0, my],
    rotate: [mx, y0 - ROT_OFFSET],
  }
}

/** Poignée sous le curseur (null si aucune) : rotation d'abord, coins, arêtes. */
function hitTestHandle(cx: number, cy: number, b: [number, number, number, number]): XformHandle | null {
  const p = handlePositions(b)
  const order: XformHandle[] = ['rotate', 'nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w']
  for (const h of order) {
    const pos = p[h]
    if (Math.hypot(cx - pos[0], cy - pos[1]) <= HANDLE_HIT) return h
  }
  return null
}

/** Position MONDE d'une poignée (le coin/arête saisi). */
function handleWorldPos(h: XformHandle, b: [number, number, number, number]): [number, number] {
  const mx = (b[0] + b[2]) / 2
  const my = (b[1] + b[3]) / 2
  switch (h) {
    case 'nw': return [b[0], b[1]]
    case 'n': return [mx, b[1]]
    case 'ne': return [b[2], b[1]]
    case 'e': return [b[2], my]
    case 'se': return [b[2], b[3]]
    case 's': return [mx, b[3]]
    case 'sw': return [b[0], b[3]]
    case 'w': return [b[0], my]
    default: return [mx, my]
  }
}

/** Pivot MONDE d'un geste d'échelle = coin/arête opposé ; rotation = centre. */
function pivotFor(h: XformHandle, b: [number, number, number, number]): [number, number] {
  const mx = (b[0] + b[2]) / 2
  const my = (b[1] + b[3]) / 2
  switch (h) {
    case 'nw': return [b[2], b[3]]
    case 'n': return [mx, b[3]]
    case 'ne': return [b[0], b[3]]
    case 'e': return [b[0], my]
    case 'se': return [b[0], b[1]]
    case 's': return [mx, b[1]]
    case 'sw': return [b[2], b[1]]
    case 'w': return [b[2], my]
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

function startXform(h: XformHandle, cx: number, cy: number, b: [number, number, number, number]): void {
  xforming = true
  xHandle = h
  xStartBox = [b[0], b[1], b[2], b[3]]
  const [pvx, pvy] = pivotFor(h, b)
  const [wx, wy] = camera.screenToWorld(cx, cy)
  xStartAngle = Math.atan2(wy - pvy, wx - pvx)
  activeXform = { pivotX: pvx, pivotY: pvy, theta: 0, sx: 1, sy: 1, tx: 0, ty: 0 }
  beginSelectionDrag()
  camera.dirty = true
}

/** Bulle de lecture d'angle près du haut de la boîte (transformée). */
function showXformAngle(theta: number): void {
  const b = selectionBBoxWorld()
  if (!b || !activeXform) return
  const [twx, twy] = xformPoint((b[0] + b[2]) / 2, b[1], activeXform)
  let deg = Math.round((theta * 180) / Math.PI)
  deg = (((deg % 360) + 360) % 360) // → [0, 360)
  if (deg > 180) deg -= 360 // → (-180, 180]
  xformAngleEl.textContent = `${deg}°`
  xformAngleEl.style.left = `${(twx - camera.x) * camera.zoom + camera.viewW / 2}px`
  xformAngleEl.style.top = `${(twy - camera.y) * camera.zoom + camera.viewH / 2 - 40}px`
  xformAngleEl.style.display = 'block'
}
function hideXformAngle(): void {
  xformAngleEl.style.display = 'none'
}

function updateXform(cx: number, cy: number, shift: boolean): void {
  if (!activeXform || !xHandle) return
  const tf = activeXform
  const [wx, wy] = camera.screenToWorld(cx, cy)
  if (xHandle === 'rotate') {
    let ang = Math.atan2(wy - tf.pivotY, wx - tf.pivotX) - xStartAngle
    if (shift) ang = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12) // crans 15°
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
    if (isCorner(xHandle) && !shift) {
      const d0 = Math.hypot(dpx0, dpy0)
      const d1 = Math.hypot(dpx1, dpy1)
      const u = clampScale(d0 === 0 ? 1 : d1 / d0)
      tf.sx = u
      tf.sy = u
    } else {
      tf.sx = scalesX(xHandle) ? clampScale(dpx0 === 0 ? 1 : dpx1 / dpx0) : 1
      tf.sy = scalesY(xHandle) ? clampScale(dpy0 === 0 ? 1 : dpy1 / dpy0) : 1
    }
    tf.theta = 0
  }
  camera.dirty = true
}

function commitXform(): void {
  const tf = activeXform
  const was = xforming
  xforming = false
  xHandle = null
  activeXform = null
  hideXformAngle()
  if (!was || !tf) return
  const identity = tf.theta === 0 && tf.sx === 1 && tf.sy === 1 && tf.tx === 0 && tf.ty === 0
  if (identity) {
    endSelectionDrag() // rien à réécrire : les traits reviennent au champ tels quels
    camera.dirty = true
    return
  }
  applyTransformOp(tf)
}

/** Interrompt un geste de transformation SANS commit (Échap, changement
 * d'outil, désélection) : les points n'ont pas changé ; `endSelectionDrag`
 * (appelé juste après par le caller) remet les traits au champ tels quels. */
function cancelXform(): void {
  xforming = false
  xHandle = null
  activeXform = null
  hideXformAngle()
}

/** Retourne la sélection (bouton barre) autour de son centre — op immédiate. */
function flipSelection(horizontal: boolean): void {
  const b = selectionBBoxWorld()
  if (!b) return
  applyTransformOp({
    pivotX: (b[0] + b[2]) / 2,
    pivotY: (b[1] + b[3]) / 2,
    theta: 0,
    sx: horizontal ? -1 : 1,
    sy: horizontal ? 1 : -1,
    tx: 0,
    ty: 0,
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

function drawSelectionBox(): void {
  selGfx.clear()
  const b = selectionBBoxWorld()
  if (!b) return
  const toScreen = (wx: number, wy: number): [number, number] => {
    let x = wx
    let y = wy
    if (activeXform) [x, y] = xformPoint(wx, wy, activeXform)
    return [
      (x - camera.x) * camera.zoom + camera.viewW / 2,
      (y - camera.y) * camera.zoom + camera.viewH / 2,
    ]
  }
  // cadre : 4 coins transformés par la matrice pendant un geste (le rectangle
  // tourne/s'échelle avec le contenu, façon Procreate)
  const c0 = toScreen(b[0], b[1])
  const c1 = toScreen(b[2], b[1])
  const c2 = toScreen(b[2], b[3])
  const c3 = toScreen(b[0], b[3])
  selGfx
    .poly([c0[0], c0[1], c1[0], c1[1], c2[0], c2[1], c3[0], c3[1]], true)
    .stroke({ color: 0x2662d9, width: 1.5 })
  // poignées : seulement au repos (pendant un geste le pointeur est capturé).
  // Signalétique Procreate : nœuds BLEUS = échelle, nœud VERT = rotation.
  if (xforming) return
  const p = handlePositions(b)
  selGfx.moveTo(p.n[0], p.n[1]).lineTo(p.rotate[0], p.rotate[1]).stroke({ color: XROT_GREEN, width: 1.5 })
  for (const h of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as XformHandle[]) {
    const pos = p[h]
    selGfx.circle(pos[0], pos[1], 5.5).fill({ color: 0x2662d9 }).stroke({ color: 0xffffff, width: 1.5 })
  }
  selGfx.circle(p.rotate[0], p.rotate[1], 6).fill({ color: XROT_GREEN }).stroke({ color: 0xffffff, width: 1.5 })
}

function deleteSelection(): void {
  if (selected.size === 0) return
  // Suppr en plein glissement : la sélection est d'abord REMISE À SA PLACE,
  // puis supprimée là — l'undo (op erase) la restaure à sa vraie position.
  cancelSelectionMove()
  const ids = [...selected].map((s) => s.id)
  for (const id of ids) removeStroke(id)
  history.push({ type: 'erase', ids })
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
  if (selected.size === 0) return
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
      const c = addStroke(s.points, s.originX, s.originY, s.drawZoom, s.brush, s.color, s.locked, s.alpha, rec.id, s.erase, s.alphaLocked)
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
  history.push(ops.length === 1 ? ops[0]! : { type: 'batch', ops })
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
    const [ax, ay] = camera.screenToWorld(0, 0)
    const [bx, by] = camera.screenToWorld(camera.viewW, camera.viewH)
    x0 = Math.min(ax, bx)
    x1 = Math.max(ax, bx)
    y0 = Math.min(ay, by)
    y1 = Math.max(ay, by)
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
  const fill = addStroke(pts, p0x, p0y, scale, brush, currentColor, false, 1, layerId, false, alock)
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
  toast(alock ? 'Encre du calque recolorée (Alpha Lock)' : 'Calque rempli sur la vue courante')
}

// --- entrées pointeur : dispatch par outil ---
// QuickShape : maintien immobile en fin de geste → forme parfaite, puis
// édition tant que la pointe reste posée (haut/bas = taille, gauche/droite =
// aspect pour l'ellipse ; l'extrémité suit la pointe pour la ligne).
let holdX = 0
let holdY = 0
let lastInputT = 0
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
    })
  | null = null

surface.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || nav.capturesPointer(e)) return

  // Pipette : alt+clic, ou armée par le bouton Modify de la sidebar.
  if (e.altKey || pipetteArmed) {
    pipetteArmed = false
    document.getElementById('btn-modify')?.classList.remove('actif')
    e.preventDefault()
    try {
      const out = app.renderer.extract.pixels({
        target: app.stage,
        frame: new Rectangle(e.clientX, e.clientY, 1, 1),
        resolution: 1,
      })
      const d = out.pixels
      const hex =
        '#' + [d[0]!, d[1]!, d[2]!].map((v) => v.toString(16).padStart(2, '0')).join('')
      paletteApi.setColor(hex)
    } catch {
      // extraction indisponible : on ignore
    }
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

  if (tools.tool === 'eraser' && tools.eraserMode === 'stroke') {
    erasing = true
    eraseHits = []
    lastEraseX = e.clientX
    lastEraseY = e.clientY
    eraseAt(e.clientX, e.clientY)
    return
  }
  if (tools.tool === 'lasso') {
    const b = selectionBBoxWorld()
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
      if (wx >= b[0] - m && wx <= b[2] + m && wy >= b[1] - m && wy <= b[3] + m) {
        movingSel = true
        moveLastX = e.clientX
        moveLastY = e.clientY
        moveTotalX = 0
        moveTotalY = 0
        moveIds = [...selected].map((s) => s.id)
        beginSelectionDrag()
        return
      }
      clearSelection()
    }
    lassoActive = true
    lassoPts = [e.clientX, e.clientY]
    return
  }

  // brosses — et GOMME PIXEL (même chemin de tracé, aperçu sur le mesh
  // transparent à écriture de profondeur ; QuickShape valable aussi)
  drawing = true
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
  } else {
    const mb = makeBrush(e.pointerType)
    liveBrush = mb.brush
    liveAlpha = mb.alpha
    if (liveColor !== currentColor) {
      liveColor = currentColor
      liveMesh.texture = textureFor(liveColor)
    }
    liveMesh.filters = liveAlpha < 1 ? [alphaFilterFor(liveAlpha)] : []
  }
  livePoints = [[e.clientX, e.clientY, e.pressure || 0.5]]
  liveDirty = true
  quickShaped = false
  shapeState = null
  holdX = e.clientX
  holdY = e.clientY
  lastInputT = performance.now()
  debug.sample(e, 1)
})

surface.addEventListener('pointermove', (e) => {
  if (tools.tool === 'eraser') {
    updateEraserCursor(e.clientX, e.clientY)
    if (tools.eraserMode === 'stroke') {
      // Un clic = UN trait effacé. En glissant, on n'efface à nouveau
      // qu'après un vrai déplacement — le tremblement du clic n'emporte
      // plus la pile.
      if (erasing && Math.hypot(e.clientX - lastEraseX, e.clientY - lastEraseY) > Math.max(6, tools.eraserSize * 0.6)) {
        lastEraseX = e.clientX
        lastEraseY = e.clientY
        eraseAt(e.clientX, e.clientY)
      }
      return
    }
    // mode pixel : le tracé continue plus bas (chemin de dessin partagé)
  }
  if (xforming) {
    updateXform(e.clientX, e.clientY, e.shiftKey)
    return
  }
  if (movingSel) {
    const dx = (e.clientX - moveLastX) / camera.zoom
    const dy = (e.clientY - moveLastY) / camera.zoom
    moveLastX = e.clientX
    moveLastY = e.clientY
    moveTotalX += dx
    moveTotalY += dy
    moveStrokes(moveIds, dx, dy, false) // tuiles invalidées une fois, au lâcher
    return
  }
  if (lassoActive) {
    lassoPts.push(e.clientX, e.clientY)
    lassoGfx.clear()
    if (lassoPts.length >= 4) lassoGfx.poly(lassoPts, false).stroke({ color: 0x2662d9, width: 1.5 })
    return
  }
  if (!drawing) return
  // Forme déjà cristallisée : la pointe posée ÉDITE la forme.
  if (quickShaped && shapeState) {
    const st = shapeState
    if (st.kind === 'line') {
      livePoints = linePoints(st.x0, st.y0, e.clientX, e.clientY, st.press)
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
    for (const ev of coalesced) {
      livePoints.push([ev.clientX, ev.clientY, ev.pressure || 0.5])
    }
    debug.sample(e, coalesced.length)
  } else {
    livePoints.push([e.clientX, e.clientY, e.pressure || 0.5])
    debug.sample(e, 1)
  }
  // le chrono QuickShape ne repart que sur un vrai déplacement (pas le
  // tremblement naturel de la pointe)
  if (Math.hypot(e.clientX - holdX, e.clientY - holdY) > 3) {
    holdX = e.clientX
    holdY = e.clientY
    lastInputT = performance.now()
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
  erase = false,
  alphaLocked = false,
  /** Ordre d'empilement IMPOSÉ (restauration de la persistance uniquement) :
   * un document rechargé doit retrouver l'ordre exact qu'il avait, pas un
   * ordre re-dérivé de ses nouveaux ids. Partout ailleurs : compteur. */
  orderOverride?: number,
): StrokeRec {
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
    mesh: null,
    deleted: false,
    erase,
    alphaLocked,
    alpha,
    originX,
    originY,
    drawZoom,
    locked,
    tessAtZoom: drawZoom,
    points,
    brush,
    color,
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
  }
  strokes.push(rec)
  index.insert(rec.id)
  if (!erase) stack.noteInk(layerId, 1)
  if (locked) lockedStrokes.push(rec)
  return rec
}

function endStroke(): void {
  if (!drawing) return
  drawing = false
  if (livePoints.length > 0) {
    // Finaliser = compacter en Float32Array local, tesseller, AJOUTER à la
    // scène, à l'index spatial et à l'historique. Rien d'autre.
    const first = livePoints[0]!
    const fx = first[0]!
    const fy = first[1]!
    const pts = new Float32Array(livePoints.length * 3)
    for (let i = 0; i < livePoints.length; i++) {
      const p = livePoints[i]!
      pts[i * 3] = p[0]! - fx
      pts[i * 3 + 1] = p[1]! - fy
      pts[i * 3 + 2] = p[2]!
    }
    const [wx, wy] = camera.screenToWorld(fx, fy)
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
    history.push({ type: 'add', id: rec.id })
    persist.markDirty(rec.id)
    stack.touch(rec.layerId)
  }
  livePoints = []
  liveMesh.visible = false
  liveEraseMesh.visible = false
  liveIsErase = false
  liveDirty = false
}

surface.addEventListener('pointerup', (e) => {
  if (erasing) {
    erasing = false
    if (eraseHits.length > 0) history.push({ type: 'erase', ids: eraseHits })
    eraseHits = []
    return
  }
  if (xforming) {
    commitXform() // réécrit les points, pousse l'op transform, invalide les tuiles
    return
  }
  if (movingSel) {
    movingSel = false
    endSelectionDrag()
    if (moveTotalX !== 0 || moveTotalY !== 0) {
      // mêmes ids que ceux réellement déplacés (figés au départ du geste)
      history.push({ type: 'move', ids: moveIds, dx: moveTotalX, dy: moveTotalY })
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
  if (lassoActive) {
    lassoActive = false
    lassoGfx.clear()
    if (lassoPts.length >= 6) selectByLasso(lassoPts)
    lassoPts = []
    return
  }
  void e
  endStroke()
})
surface.addEventListener('pointercancel', () => {
  erasing = false
  if (xforming) {
    cancelXform() // transform interrompu = abandonné (points inchangés)
    endSelectionDrag()
  }
  if (movingSel) {
    cancelSelectionMove() // geste interrompu par le système = annulé aussi
    endSelectionDrag()
  }
  lassoActive = false
  lassoGfx.clear()
  endStroke()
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
    if (drift < (s.locked ? 0.08 : 0.3)) continue
    const geo = tessellateStroke(s.points, tessOptionsFor(s))
    if (geo.indexCount > 0) {
      s.mesh.removeFromParent()
      s.mesh.destroy()
      s.mesh = meshFromGeo(geo, s.color, s.order)
      if (s.alpha < 1) s.mesh.filters = [alphaFilterFor(s.alpha)]
      if (selected.has(s)) s.mesh.alpha = 0.55
      stack.meshHostFor(s.layerId).addChild(s.mesh)
      layoutStroke(s)
      s.tessAtZoom = camera.zoom
    }
    budget--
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
    erase: s.erase,
    alock: s.alphaLocked,
    ox: s.originX,
    oy: s.originY,
    drawZoom: s.drawZoom,
    brush: s.brush,
    color: s.color,
    locked: s.locked,
    alpha: s.alpha,
    deleted: s.deleted,
    points: s.points,
  }
})
{
  const param = new URLSearchParams(location.search).get('seed')
  const count = param ? Math.min(1_000_000, Math.max(0, Number(param) || 0)) : 0
  if (count > 0) {
    persist.enabled = false
    const t0 = performance.now()
    const brush: BrushOptions = { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false }
    for (const s of generateSeed(count)) {
      addStroke(s.points, s.originX, s.originY, 1, brush, s.color, false, 1, stack.activeId)
    }
    camera.dirty = true
    console.log(`[encre] semis : ${count} traits en ${Math.round(performance.now() - t0)} ms`)
  } else {
    try {
      const {
        strokes: saved,
        camera: savedCam,
        layers: savedLayers,
        groups: savedGroups,
        background: savedBg,
      } = await persist.init()
      if (savedLayers && savedLayers.length > 0) stack.restoreAll(savedLayers)
      // APRÈS les calques : les recs portent déjà leur groupId, il ne
      // manque que les enregistrements de groupe (nom, œil, replié)
      if (savedGroups && savedGroups.length > 0) stack.loadGroups(savedGroups)
      if (savedBg) {
        stack.setBackground(savedBg.color)
        stack.setBackgroundVisible(savedBg.visible !== false)
        app.renderer.background.color = stack.background.color
        tiles.setBackground(stack.background.color)
      }
      for (const r of saved) {
        // v:1 (avant les calques) ou calque disparu → calque du bas
        const layerId = r.layerId !== undefined && stack.has(r.layerId) ? r.layerId : stack.bottomId()
        // `order` restitué TEL QUEL ; absent (v:1/v:2) → l'id ENREGISTRÉ, qui
        // portait l'ordre jusqu'ici. Surtout pas le nouvel id : il vient
        // d'être compacté, et un document découpé y perdrait son empilement.
        addStroke(r.points, r.ox, r.oy, r.drawZoom, r.brush, r.color, r.locked, r.alpha, layerId, r.erase ?? false, r.alock ?? false, r.order ?? r.id)
        if (r.alock) stack.notifyLockedContent()
        if (r.erase) stack.notifyEraseContent()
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
      }
      camera.dirty = true
      stack.touchAll()
      if (saved.length > 0) console.log(`[encre] canvas restauré : ${saved.length} traits`)
    } catch (err) {
      console.warn('[encre] persistance indisponible', err)
      persist.enabled = false
    }
  }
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

const panel = installLayerPanel(stack, {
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
      const c = addStroke(s.points, s.originX, s.originY, s.drawZoom, s.brush, s.color, s.locked, s.alpha, rec.id, s.erase, s.alphaLocked)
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
      const c = addStroke(s.points, s.originX, s.originY, s.drawZoom, s.brush, s.color, s.locked, s.alpha, below.id, s.erase, lock)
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
  onFill: (id) => fillLayer(id),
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
})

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
  ['btn-sel-reset', () => resetSelection()],
  ['btn-sel-suppr', () => deleteSelection()],
] as Array<[string, () => void]>) {
  document.getElementById(bid)!.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    fn()
  })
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
let camMoved = false
app.ticker.add(() => {
  const tickStart = performance.now()
  setChunkClock(tickStart / 1000) // horloge du fondu d'apparition des chunks
  if (!drawing && !movingSel && !lassoActive) camera.update(app.ticker.deltaMS)
  const shift = camera.rebaseIfNeeded()
  if (shift) {
    for (const s of strokes) {
      s.originX -= shift.dx
      s.originY -= shift.dy
      s.wx0 -= shift.dx
      s.wx1 -= shift.dx
      s.wy0 -= shift.dy
      s.wy1 -= shift.dy
      persist.markDirty(s.id) // l'origine flottante change le repère persisté
    }
    index.shift(shift.dx, shift.dy)
    // les chunks aussi : entrées décalées (sommets valides, relatifs à
    // l'origine du chunk) — sans ça, tout le dessin chunké saute à côté
    stack.shift(shift.dx, shift.dy)
    tiles.clear()
  }
  const t1 = performance.now()
  if (camera.dirty) {
    refreshVisible()
    layoutMounted()
    camera.dirty = false
    persist.markCamera({ x: camera.tx, y: camera.ty, zoom: camera.tzoom })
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
    // chunks troués en attente des tuiles ne doivent pas bouger)
    stack.maintain(camera, !drawing && !farMode)
  }
  const t3 = performance.now()
  if (t3 - t2 > perf.chunks) perf.chunks = t3 - t2
  processMountQueue()
  const t4 = performance.now()
  if (t4 - t3 > perf.mount) perf.mount = t4 - t3
  retessVisible()
  // Tuiles UNIQUEMENT en champ lointain : à l'échelle de travail leur modèle
  // (requête bbox + sous-échantillonnage + rubans à largeur constante) MENT —
  // c'était la source des « traits fantômes » pendant le remplissage d'une
  // zone froide. Là, le continuum = papier + émergence fondue des chunks.
  if (farMode) tilesNeededUntil = tickStart + 400
  tiles.update(camera, tickStart < tilesNeededUntil, farMode, !drawing, app.ticker.deltaMS)
  const t5 = performance.now()
  if (t5 - t4 > perf.tiles) perf.tiles = t5 - t4
  if (selected.size > 0) drawSelectionBox()
  // QuickShape : la pointe est immobile depuis > 550 ms → forme parfaite.
  if (drawing && !quickShaped && livePoints.length > 7 && performance.now() - lastInputT > 550) {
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
        curRx: shaped.kind === 'ellipse' ? shaped.rx : 0,
        curRy: shaped.kind === 'ellipse' ? shaped.ry : 0,
      }
      liveDirty = true
    }
  }
  if (drawing && liveDirty) {
    const geo = tessellateStroke(livePoints, liveBrush)
    if (geo.indexCount > 0) {
      const target = liveIsErase ? liveEraseMesh : liveMesh
      uploadLive(target, geo)
      target.visible = true
    }
    liveDirty = false
  }
  // Composition des calques (≥ 2 calques uniquement — sinon chemin direct) :
  // en toute fin de ticker, contenu à jour, avant le rendu de la scène.
  const t6 = performance.now()
  stack.compose()
  const t7 = performance.now()
  if (t7 - t6 > perf.compose) perf.compose = t7 - t6
  // vignettes du panneau : une au plus, throttlée, JAMAIS pendant un geste
  // (dessin, gomme, lasso, déplacement) ni pendant que la caméra glisse —
  // le readback GPU attend le repos complet (revue hot-path-guard).
  // Cadrées CONTENU (boîte englobante du calque, retour Reda) : le repos
  // après un déplacement re-marque tout, une vignette cadrée partiellement
  // se répare dès que le contenu revient en vue ; hors vue, on garde la
  // dernière bonne vignette au lieu de la vider.
  const camChanged = camera.x !== lastCamX || camera.y !== lastCamY || camera.zoom !== lastCamZoom
  if (camChanged) camMoved = true
  else if (camMoved) {
    camMoved = false
    stack.touchAll()
  }
  lastCamX = camera.x
  lastCamY = camera.y
  lastCamZoom = camera.zoom
  const thumbsAllow =
    !(drawing || erasing || lassoActive || movingSel) &&
    camera.zoom === camera.tzoom &&
    camera.x === camera.tx &&
    camera.y === camera.ty
  stack.updateThumbs((id, cv) => panel.drawThumb(id, cv), thumbsAllow, camera)
  // composite des groupes REPLIÉS (même budget, même repos caméra)
  stack.updateGroupThumbs((gid, cv) => panel.drawGroupThumb(gid, cv), thumbsAllow, camera)
  tickMsEma += (performance.now() - tickStart - tickMsEma) * 0.05
  debug.frame({
    fps: app.ticker.FPS,
    tickMs: tickMsEma,
    strokes: strokes.length,
    visibleStrokes: mounted.length,
    livePoints: livePoints.length,
    pointerType: liveType,
    zoom: camera.zoom,
    thicknessLock,
  })
})

// Sécurités navigateur (le wheel est géré par nav.ts).
document.addEventListener('gesturestart', (e) => e.preventDefault())
surface.addEventListener('contextmenu', (e) => e.preventDefault())

window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    if (e.shiftKey) history.redo()
    else history.undo()
    return
  }
  // ⌘C / ⌘X sur une sélection au lasso : copier/couper vers un nouveau
  // calque (sans sélection, on laisse le navigateur faire son copier)
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && selected.size > 0) {
    const k = e.key.toLowerCase()
    if (k === 'c' || k === 'x') {
      e.preventDefault()
      copySelectionToNewLayer(k === 'x')
      return
    }
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return
  const t = e.target as HTMLElement | null
  if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return
  if (e.key === 'd') debug.toggle()
  // raccourcis façon Procreate : L = calques, C = couleurs (verrou → k)
  if (e.key === 'l' || e.key === 'L') togglePopover('calques')
  if (e.key === 'c' || e.key === 'C') togglePopover('palette')
  if (e.key === 'k') thicknessLock = !thicknessLock
  if ((e.key === 'Backspace' || e.key === 'Delete') && selected.size > 0) {
    e.preventDefault()
    deleteSelection()
  }
  if (e.key === 'Escape') {
    clearSelection()
    togglePopover(null)
  }
})

// Hook de dev (tests automatisés, inspection console).
;(window as unknown as Record<string, unknown>).__encre = {
  camera,
  strokes,
  app,
  tiles,
  index,
  tools,
  history,
  layers: stack,
  state: () => ({
    farMode,
    mounted: mounted.length,
    queue: mountQueue.length,
    selection: selected.size,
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
    plancherOrdre: +(nextOrder / 1.2e6).toFixed(5),
  }),
  /** Auto-test du tri d'empilement des tuiles (moteur-ordre Temps 2) : le tri
   * par base doit être ÉGAL au comparateur de référence sur des `order`
   * fractionnaires — que le document courant n'en contient pas encore. */
  orderSort: (cases?: number) => orderSortSelfTest(cases),
  /** Auto-test de la règle d'appartenance du lasso : non nulle ≡ pair-impair
   * sur les polygones SIMPLES (non-régression du geste courant), et divergente
   * — dans le seul sens sûr — sur les lassos auto-intersectants. */
  polyRule: (cases?: number) => polyRuleSelfTest(cases),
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
      pieces.push({ points: baked.slice(a * 3, fin * 3), capStart: a === 0, capEnd: fin >= n })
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
