import { Application, Container, Graphics } from 'pixi.js'
import { getStroke, type StrokeOptions } from 'perfect-freehand'
import { DebugOverlay } from './debug'

// Étape 1 — encre vivante. Un seul canvas WebGL plein écran, pointer events
// natifs, trait en cours rendu à chaque frame depuis le buffer brut de points.

const PAPER = 0xf7f5f0
const INK = 0x1c1c1e
const BASE_SIZE = 6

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

const strokesLayer = new Container()
const liveGfx = new Graphics()
app.stage.addChild(strokesLayer, liveGfx)

function optionsFor(pointerType: string, last: boolean): StrokeOptions {
  return {
    size: BASE_SIZE,
    thinning: 0.55,
    smoothing: 0.5,
    // Stylet : pression réelle, streamline léger pour rester collé à la pointe.
    // Souris/doigt : pression simulée par la vitesse, streamline plus fort.
    streamline: pointerType === 'pen' ? 0.2 : 0.4,
    simulatePressure: pointerType !== 'pen',
    last,
  }
}

function paintOutline(g: Graphics, outline: number[][]): void {
  if (outline.length < 3) return
  const flat = new Array<number>(outline.length * 2)
  for (let i = 0; i < outline.length; i++) {
    const pt = outline[i]!
    flat[i * 2] = pt[0]!
    flat[i * 2 + 1] = pt[1]!
  }
  g.poly(flat).fill(INK)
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
  // Finaliser = tesseller l'outline et l'AJOUTER à la scène. Rien d'autre.
  const g = new Graphics()
  paintOutline(g, getStroke(livePoints, optionsFor(liveType, true)))
  strokesLayer.addChild(g)
  strokeCount++
  livePoints = []
  liveGfx.clear()
  liveDirty = false
}

surface.addEventListener('pointerup', endStroke)
surface.addEventListener('pointercancel', endStroke)

// Trait en cours : re-tessellé à chaque frame depuis le buffer brut.
app.ticker.add(() => {
  if (drawing && liveDirty) {
    liveGfx.clear()
    paintOutline(liveGfx, getStroke(livePoints, optionsFor(liveType, false)))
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
