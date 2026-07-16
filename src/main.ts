import { Application, Container, MeshSimple, Texture } from 'pixi.js'
import { DebugOverlay } from './debug'
import { tessellateStroke, type BrushOptions, type StrokeGeometry } from './tessellate'

// Étape 1 — encre vivante. Un seul canvas WebGL plein écran, pointer events
// natifs, trait en cours re-tessellé à chaque frame depuis le buffer brut.

const PAPER = 0xf7f5f0
const INK = '#1c1c1e'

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

// Texture unie couleur encre : les meshes n'ont pas besoin de tint.
const inkTexture = (() => {
  const c = document.createElement('canvas')
  c.width = 2
  c.height = 2
  const ctx = c.getContext('2d')!
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, 2, 2)
  return Texture.from(c)
})()

const strokesLayer = new Container()
app.stage.addChild(strokesLayer)

// Mesh du trait en cours : buffers GPU mis à jour en place à chaque frame.
const liveMesh = new MeshSimple({
  texture: inkTexture,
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
let strokeCount = 0

const debug = new DebugOverlay()
const surface = app.canvas

surface.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  surface.setPointerCapture(e.pointerId)
  drawing = true
  liveType = e.pointerType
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

function endStroke(): void {
  if (!drawing) return
  drawing = false
  // Finaliser = tesseller et AJOUTER à la scène. Rien d'autre.
  const geo = tessellateStroke(livePoints, brushFor(liveType))
  if (geo.indexCount > 0) {
    const mesh = new MeshSimple({
      texture: inkTexture,
      vertices: geo.positions.slice(0, geo.vertexCount * 2),
      uvs: new Float32Array(geo.vertexCount * 2),
      indices: geo.indices.slice(0, geo.indexCount),
    })
    mesh.autoUpdate = false
    strokesLayer.addChild(mesh)
    strokeCount++
  }
  livePoints = []
  liveMesh.visible = false
  liveDirty = false
}

surface.addEventListener('pointerup', endStroke)
surface.addEventListener('pointercancel', endStroke)

// Trait en cours : re-tessellé à chaque frame depuis le buffer brut.
app.ticker.add(() => {
  if (drawing && liveDirty) {
    const geo = tessellateStroke(livePoints, brushFor(liveType))
    if (geo.indexCount > 0) {
      uploadLive(geo)
      liveMesh.visible = true
    }
    liveDirty = false
  }
  debug.frame(app.ticker.FPS, strokeCount, livePoints.length, liveType)
})

// La page ne doit jamais zoomer ni défiler (prépare aussi l'étape 2).
window.addEventListener('wheel', (e) => e.preventDefault(), {
  passive: false,
  capture: true,
})
document.addEventListener('gesturestart', (e) => e.preventDefault())
surface.addEventListener('contextmenu', (e) => e.preventDefault())

window.addEventListener('keydown', (e) => {
  if (e.key === 'd') debug.toggle()
})
