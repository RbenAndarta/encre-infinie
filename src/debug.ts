/**
 * Overlay debug d'entrée (touche `d`). Hors chemin chaud : les compteurs sont
 * de simples incréments, le DOM n'est touché qu'au plus toutes les 200 ms et
 * seulement quand l'overlay est visible.
 */
export class DebugOverlay {
  private el = document.getElementById('debug') as HTMLDivElement
  private visible = false
  private moveEvents = 0
  private points = 0
  private lastPressure = 0
  private lastFlush = performance.now()
  private hz = 0
  private pointsRate = 0
  private lastRender = 0

  toggle(): void {
    this.visible = !this.visible
    this.el.style.display = this.visible ? 'block' : 'none'
  }

  sample(e: PointerEvent, coalescedCount: number): void {
    if (!this.visible) return
    this.moveEvents++
    this.points += coalescedCount
    this.lastPressure = e.pressure
  }

  frame(fps: number, strokes: number, livePoints: number, pointerType: string): void {
    if (!this.visible) return
    const now = performance.now()
    if (now - this.lastRender < 200) return
    this.lastRender = now
    const dt = (now - this.lastFlush) / 1000
    if (dt >= 1) {
      this.hz = Math.round(this.moveEvents / dt)
      this.pointsRate = Math.round(this.points / dt)
      this.moveEvents = 0
      this.points = 0
      this.lastFlush = now
    }
    this.el.textContent =
      `fps        ${fps.toFixed(0)}\n` +
      `pointer    ${pointerType}\n` +
      `pression   ${this.lastPressure.toFixed(3)}\n` +
      `events/s   ${this.hz}\n` +
      `points/s   ${this.pointsRate}\n` +
      `pts trait  ${livePoints}\n` +
      `traits     ${strokes}`
  }
}
