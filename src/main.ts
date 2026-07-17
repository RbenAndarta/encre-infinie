import { Application, Container, MeshSimple, Texture } from 'pixi.js'
import { DebugOverlay } from './debug'
import { COULEURS, installPalette } from './palette'
import { tessellateStroke, type BrushOptions, type StrokeGeometry } from './tessellate'
import { Camera } from './camera'
import { installNavigation } from './nav'
import { SpatialIndex } from './spatial'
import { generateSeed } from './seed'
import { TileField } from './tiles'
import type { StrokeRec } from './types'

// Étape 3 — tenue en charge. Un seul canvas WebGL plein écran, pointer events
// natifs. Les traits vivent dans un quadtree « loose » (toutes échelles) ;
// seuls les visibles sont montés en scène, via un pool de meshes et une file
// de montage budgétée. Le seuil de taille apparente s'auto-régule pour borner
// le nombre de meshes vivants.

const PAPER = 0xf7f5f0
/** Nombre max de traits montés en scène (mémoire + draw calls bornés). */
const MAX_MOUNTED = 3500
/** Montages (tessellations) max par frame. */
const MOUNT_BUDGET = 60
/** Taille apparente plancher (px écran) pour qu'un trait soit monté. */
const BASE_MIN_PX = 0.75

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

const camera = new Camera(window.innerWidth, window.innerHeight)
window.addEventListener('resize', () => {
  camera.setViewport(window.innerWidth, window.innerHeight)
})

const strokes: StrokeRec[] = []
const lockedStrokes: StrokeRec[] = []
/** Derniers traits dessinés : toujours montés, même en mode tuiles. */
const recentStrokes: StrokeRec[] = []
const index = new SpatialIndex<StrokeRec>(strokes)

const tiles = new TileField(app.renderer, index, strokes, textureFor)
app.stage.addChild(tiles.layer)
const strokesLayer = new Container()
// L'ordre de création fait foi : zIndex = id de trait, quel que soit l'ordre
// de montage/démontage/re-tessellation.
strokesLayer.sortableChildren = true
app.stage.addChild(strokesLayer)

/**
 * Mesh figé depuis une géométrie. On ne mute JAMAIS les buffers d'un mesh en
 * scène (hors trait live) : l'état de batch interne de Pixi se désynchronise
 * quand la taille change — on remplace le mesh entier à la place.
 */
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
  let minR = 0.35
  let detail = Math.min(Math.max(camera.zoom / s.drawZoom, 1), 1e6)
  if (s.locked) {
    mult = s.drawZoom / camera.zoom
    if (mult < 1e-9) mult = 1e-9
    else if (mult > 1e9) mult = 1e9
    minR = 0.35 * mult
    detail = 1 // épaisseur constante à l'écran : finesse de base suffit
  }
  return { ...s.brush, size: s.brush.size * mult, minRadius: minR, detail }
}

function layoutStroke(s: StrokeRec): void {
  if (!s.mesh) return
  const sc = camera.zoom / s.drawZoom
  const sx = (s.originX - camera.x) * camera.zoom + camera.viewW / 2
  const sy = (s.originY - camera.y) * camera.zoom + camera.viewH / 2
  s.mesh.position.set(sx, sy)
  s.mesh.scale.set(sc)
}

function mountStroke(s: StrokeRec): void {
  const geo = tessellateStroke(s.points, tessOptionsFor(s))
  if (geo.indexCount === 0) return
  s.mesh = meshFromGeo(geo, s.color, s.id)
  s.tessAtZoom = camera.zoom
  strokesLayer.addChild(s.mesh)
  layoutStroke(s)
}

function unmountStroke(s: StrokeRec): void {
  if (!s.mesh) return
  strokesLayer.removeChild(s.mesh)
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
      s.epoch = epoch
      if (!s.mesh && !s.queued) {
        s.queued = true
        mountQueue.push(s)
      }
    })
  } else {
    // Mode tuiles : les traits récents restent montés (visibles avant que
    // leurs tuiles soient recuites), et tant que les tuiles ne couvrent pas
    // la vue, on garde AUSSI les meshes déjà montés — jamais d'écran blanc
    // pendant la cuisson.
    for (const s of recentStrokes) {
      if (s.wx0 <= wx1 && s.wx1 >= wx0 && s.wy0 <= wy1 && s.wy1 >= wy0) s.epoch = epoch
    }
    if (!tiles.coverageComplete) {
      for (const s of mounted) s.epoch = epoch
    }
  }
  // Les traits verrouillés ont une taille écran constante : jamais filtrés
  // par la taille apparente, marge en unités monde = rayon écran / zoom.
  for (const s of lockedStrokes) {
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

  // Démonte ce qui est sorti du champ (ou passé sous le seuil).
  const still: StrokeRec[] = []
  for (const s of mounted) {
    if (s.epoch === epoch) still.push(s)
    else unmountStroke(s)
  }
  mounted = still

}

function processMountQueue(): void {
  let budget = MOUNT_BUDGET
  while (budget > 0 && mountQueue.length > 0) {
    const s = mountQueue.pop()!
    s.queued = false
    if (s.epoch !== epoch || s.mesh) continue
    if (mounted.length >= MAX_MOUNTED * 1.2) break // garde-fou dur
    mountStroke(s)
    if (s.mesh) {
      mounted.push(s)
      budget--
    }
  }
}

function layoutMounted(): void {
  for (const s of mounted) layoutStroke(s)
}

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
app.stage.addChild(liveMesh)

function uploadLive(geo: StrokeGeometry): void {
  const g = liveMesh.geometry
  g.getBuffer('aPosition').data = geo.positions.subarray(0, geo.vertexCount * 2)
  g.getBuffer('aUV').data = geo.uvs.subarray(0, geo.vertexCount * 2)
  g.indexBuffer.data = geo.indices.subarray(0, geo.indexCount)
}

function brushFor(pointerType: string): BrushOptions {
  return {
    size: 6,
    thinning: 0.55,
    // Stylet : pression réelle, streamline léger pour rester collé à la pointe.
    // Souris/doigt : pression simulée par la vitesse, streamline plus fort.
    streamline: pointerType === 'pen' ? 0.2 : 0.35,
    simulatePressure: pointerType !== 'pen',
  }
}

// État du trait en cours : buffer plat muté en place, rien d'autre.
let livePoints: number[][] = []
let liveType = 'mouse'
let liveDirty = false
let drawing = false
let thicknessLock = false
let currentColor: string = COULEURS[0]
let liveColor: string = currentColor

installPalette((c) => {
  currentColor = c
})

const debug = new DebugOverlay()
const surface = app.canvas

function cancelStroke(): void {
  drawing = false
  livePoints = []
  liveMesh.visible = false
  liveDirty = false
}

const nav = installNavigation(surface, camera, {
  isDrawing: () => drawing,
  cancelStroke,
})

surface.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || nav.capturesPointer(e)) return
  surface.setPointerCapture(e.pointerId)
  drawing = true
  liveType = e.pointerType
  if (liveColor !== currentColor) {
    liveColor = currentColor
    liveMesh.texture = textureFor(liveColor)
  }
  livePoints = [[e.clientX, e.clientY, e.pressure || 0.5]]
  liveDirty = true
  debug.sample(e, 1)
  e.preventDefault()
})

surface.addEventListener('pointermove', (e) => {
  if (!drawing) return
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
  const rec: StrokeRec = {
    id: strokes.length,
    mesh: null,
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
  }
  const id = strokes.length
  strokes.push(rec)
  index.insert(id)
  if (locked) lockedStrokes.push(rec)
  return rec
}

function endStroke(): void {
  if (!drawing) return
  drawing = false
  if (livePoints.length > 0) {
    // Finaliser = compacter en Float32Array local, tesseller, AJOUTER à la
    // scène et à l'index spatial. Rien d'autre.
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
    const rec = addStroke(pts, wx, wy, camera.zoom, brushFor(liveType), liveColor, thicknessLock)
    rec.epoch = epoch
    mountStroke(rec)
    if (rec.mesh) mounted.push(rec)
    recentStrokes.push(rec)
    if (recentStrokes.length > 64) recentStrokes.shift()
    tiles.invalidate(rec.wx0, rec.wy0, rec.wx1, rec.wy1)
  }
  livePoints = []
  liveMesh.visible = false
  liveDirty = false
}

surface.addEventListener('pointerup', endStroke)
surface.addEventListener('pointercancel', endStroke)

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
      strokesLayer.removeChild(s.mesh)
      s.mesh.destroy()
      s.mesh = meshFromGeo(geo, s.color, s.id)
      strokesLayer.addChild(s.mesh)
      layoutStroke(s)
      s.tessAtZoom = camera.zoom
    }
    budget--
  }
}

// --- semis de test : ?seed=100000 ---
{
  const param = new URLSearchParams(location.search).get('seed')
  const count = param ? Math.min(1_000_000, Math.max(0, Number(param) || 0)) : 0
  if (count > 0) {
    const t0 = performance.now()
    const brush = brushFor('seed')
    for (const s of generateSeed(count)) {
      addStroke(s.points, s.originX, s.originY, 1, brush, s.color, false)
    }
    camera.dirty = true
    console.log(`[encre] semis : ${count} traits en ${Math.round(performance.now() - t0)} ms`)
  }
}

// Boucle : caméra lissée (gelée pendant un trait), origine flottante,
// visibilité quadtree, montages budgétés, trait en cours depuis le buffer brut.
let tickMsEma = 0
app.ticker.add(() => {
  const tickStart = performance.now()
  if (!drawing) camera.update(app.ticker.deltaMS)
  const shift = camera.rebaseIfNeeded()
  if (shift) {
    for (const s of strokes) {
      s.originX -= shift.dx
      s.originY -= shift.dy
      s.wx0 -= shift.dx
      s.wx1 -= shift.dx
      s.wy0 -= shift.dy
      s.wy1 -= shift.dy
    }
    index.shift(shift.dx, shift.dy)
    tiles.clear()
  }
  if (camera.dirty) {
    refreshVisible()
    layoutMounted()
    camera.dirty = false
  }
  processMountQueue()
  retessVisible()
  tiles.update(camera, farMode || mountQueue.length > 0, !drawing)
  if (drawing && liveDirty) {
    const geo = tessellateStroke(livePoints, brushFor(liveType))
    if (geo.indexCount > 0) {
      uploadLive(geo)
      liveMesh.visible = true
    }
    liveDirty = false
  }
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
  if (e.key === 'd') debug.toggle()
  if (e.key === 'l') thicknessLock = !thicknessLock
})

// Hook de dev (tests automatisés, inspection console).
;(window as unknown as Record<string, unknown>).__encre = {
  camera,
  strokes,
  app,
  tiles,
  index,
  state: () => ({ farMode, mounted: mounted.length, queue: mountQueue.length }),
}
