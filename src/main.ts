import { Application, Container, MeshSimple, Texture } from 'pixi.js'
import { DebugOverlay } from './debug'
import { COULEURS, installPalette } from './palette'
import { tessellateStroke, type BrushOptions, type StrokeGeometry } from './tessellate'
import { Camera } from './camera'
import { installNavigation } from './nav'

// Étape 2 — caméra infinie. Un seul canvas WebGL plein écran, pointer events
// natifs, trait en cours re-tessellé à chaque frame depuis le buffer brut.
// Chaque trait fini vit dans son propre référentiel (origine monde f64 +
// zoom de dessin) : sa transform écran est recalculée en f64 à chaque
// mouvement de caméra — pas de nesting Pixi, pas de perte de précision.

const PAPER = 0xf7f5f0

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

interface StrokeRec {
  mesh: MeshSimple
  /** Origine monde (f64, relative à l'origine flottante). */
  originX: number
  originY: number
  drawZoom: number
  locked: boolean
  tessAtZoom: number
  /** Points en px « écran de dessin », relatifs au premier point (pour re-tessellation). */
  points: number[][]
  brush: BrushOptions
  color: string
  /** BBox locale des centres (marge de rayon ajoutée à l'écran). */
  minX: number
  minY: number
  maxX: number
  maxY: number
}
const strokes: StrokeRec[] = []
let visibleCount = 0

const strokesLayer = new Container()
app.stage.addChild(strokesLayer)

// Mesh du trait en cours : coordonnées écran, transform identité — le chemin
// pointeur→pixel le plus court possible. Converti en référentiel monde à la
// finalisation seulement.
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

function writeMesh(mesh: MeshSimple, geo: StrokeGeometry): void {
  const g = mesh.geometry
  g.getBuffer('aPosition').data = geo.positions.slice(0, geo.vertexCount * 2)
  g.getBuffer('aUV').data = new Float32Array(geo.vertexCount * 2)
  g.indexBuffer.data = geo.indices.slice(0, geo.indexCount)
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

function layoutStroke(s: StrokeRec): void {
  const sc = camera.zoom / s.drawZoom
  const sx = (s.originX - camera.x) * camera.zoom + camera.viewW / 2
  const sy = (s.originY - camera.y) * camera.zoom + camera.viewH / 2
  // Marge = rayon de brosse : constante à l'écran si verrouillé, sinon zoomée.
  const mr = s.locked ? s.brush.size : s.brush.size * sc
  const x0 = sx + s.minX * sc - mr
  const y0 = sy + s.minY * sc - mr
  const x1 = sx + s.maxX * sc + mr
  const y1 = sy + s.maxY * sc + mr
  const vis = x1 > -8 && y1 > -8 && x0 < camera.viewW + 8 && y0 < camera.viewH + 8
  if (vis !== s.mesh.visible) s.mesh.visible = vis
  if (vis) {
    s.mesh.position.set(sx, sy)
    s.mesh.scale.set(sc)
  }
}

function layoutAll(): void {
  visibleCount = 0
  for (const s of strokes) {
    layoutStroke(s)
    if (s.mesh.visible) visibleCount++
  }
}

function endStroke(): void {
  if (!drawing) return
  drawing = false
  if (livePoints.length > 0) {
    // Finaliser = passer en coordonnées locales (premier point), tesseller,
    // AJOUTER à la scène avec son référentiel monde. Rien d'autre.
    const first = livePoints[0]!
    const fx = first[0]!
    const fy = first[1]!
    const pts = livePoints.map((p) => [p[0]! - fx, p[1]! - fy, p[2]!])
    const brush = brushFor(liveType)
    const geo = tessellateStroke(pts, brush)
    if (geo.indexCount > 0) {
      const mesh = new MeshSimple({
        texture: textureFor(liveColor),
        vertices: geo.positions.slice(0, geo.vertexCount * 2),
        uvs: new Float32Array(geo.vertexCount * 2),
        indices: geo.indices.slice(0, geo.indexCount),
      })
      mesh.autoUpdate = false
      let minX = 0
      let minY = 0
      let maxX = 0
      let maxY = 0
      for (const p of pts) {
        const x = p[0]!
        const y = p[1]!
        if (x < minX) minX = x
        else if (x > maxX) maxX = x
        if (y < minY) minY = y
        else if (y > maxY) maxY = y
      }
      const [wx, wy] = camera.screenToWorld(fx, fy)
      const rec: StrokeRec = {
        mesh,
        originX: wx,
        originY: wy,
        drawZoom: camera.zoom,
        locked: thicknessLock,
        tessAtZoom: camera.zoom,
        points: pts,
        brush,
        color: liveColor,
        minX,
        minY,
        maxX,
        maxY,
      }
      layoutStroke(rec)
      strokesLayer.addChild(mesh)
      strokes.push(rec)
      if (rec.mesh.visible) visibleCount++
    }
  }
  livePoints = []
  liveMesh.visible = false
  liveDirty = false
}

surface.addEventListener('pointerup', endStroke)
surface.addEventListener('pointercancel', endStroke)

// Re-tessellation paresseuse (LOD) : quand le zoom s'éloigne du niveau de
// tessellation d'un trait visible, il est re-tessellé avec la finesse
// adaptée (disques plus ronds, spline plus fine). Les traits verrouillés
// (épaisseur écran constante) suivent le même chemin avec un seuil plus fin.
// Budget borné par frame : jamais de travail lourd dans la boucle.
let retessCursor = 0
function retessVisible(): void {
  let budget = 2
  const n = strokes.length
  for (let k = 0; k < n && budget > 0; k++) {
    retessCursor = (retessCursor + 1) % n
    const s = strokes[retessCursor]!
    if (!s.mesh.visible) continue
    const drift = Math.abs(Math.log(camera.zoom / s.tessAtZoom))
    if (drift < (s.locked ? 0.08 : 0.3)) continue
    const sc = camera.zoom / s.drawZoom
    // Trait quasi invisible à l'écran : inutile de raffiner.
    if (!s.locked && sc * s.brush.size < 0.75) {
      s.tessAtZoom = camera.zoom
      continue
    }
    let mult = 1
    let minR = 0.35
    let detail = Math.min(Math.max(sc, 1), 1e6)
    if (s.locked) {
      mult = s.drawZoom / camera.zoom
      if (mult < 1e-9) mult = 1e-9
      else if (mult > 1e9) mult = 1e9
      minR = 0.35 * mult
      detail = 1 // épaisseur constante à l'écran : finesse de base suffit
    }
    const geo = tessellateStroke(s.points, {
      ...s.brush,
      size: s.brush.size * mult,
      minRadius: minR,
      detail,
    })
    if (geo.indexCount > 0) {
      writeMesh(s.mesh, geo)
      s.tessAtZoom = camera.zoom
    }
    budget--
  }
}

// Boucle : caméra lissée (gelée pendant un trait), origine flottante,
// layout des traits, trait en cours re-tessellé depuis le buffer brut.
app.ticker.add(() => {
  if (!drawing) camera.update(app.ticker.deltaMS)
  const shift = camera.rebaseIfNeeded()
  if (shift) {
    for (const s of strokes) {
      s.originX -= shift.dx
      s.originY -= shift.dy
    }
  }
  if (camera.dirty) {
    layoutAll()
    camera.dirty = false
  }
  retessVisible()
  if (drawing && liveDirty) {
    const geo = tessellateStroke(livePoints, brushFor(liveType))
    if (geo.indexCount > 0) {
      uploadLive(geo)
      liveMesh.visible = true
    }
    liveDirty = false
  }
  debug.frame({
    fps: app.ticker.FPS,
    strokes: strokes.length,
    visibleStrokes: visibleCount,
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
;(window as unknown as Record<string, unknown>).__encre = { camera, strokes }
