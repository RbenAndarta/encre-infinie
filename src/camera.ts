/**
 * Caméra infinie : centre monde (f64) + zoom composé (f64, ~10^12 de
 * profondeur). Cible + valeur rendue interpolée exponentiellement (~90 ms)
 * sur la boucle rAF — le zoom « glisse » comme dans le viewer EP.
 *
 * Précision : toutes les positions monde sont relatives à une origine
 * flottante. Quand |centre| × zoom devient grand, `rebaseIfNeeded` décale
 * l'origine du monde (les origines des traits doivent être décalées du même
 * offset par l'appelant).
 */

const SMOOTH_TAU_MS = 90
const MIN_ZOOM = 1e-9
const MAX_ZOOM = 1e15
const REBASE_THRESHOLD = 1e12

export class Camera {
  x = 0
  y = 0
  zoom = 1
  tx = 0
  ty = 0
  tzoom = 1
  dirty = true
  viewW: number
  viewH: number

  constructor(w: number, h: number) {
    this.viewW = w
    this.viewH = h
  }

  setViewport(w: number, h: number): void {
    this.viewW = w
    this.viewH = h
    this.dirty = true
  }

  screenToWorld(px: number, py: number): [number, number] {
    return [
      this.x + (px - this.viewW / 2) / this.zoom,
      this.y + (py - this.viewH / 2) / this.zoom,
    ]
  }

  /** Pan en pixels écran, appliqué à la cible (glisse via le lissage). */
  panBy(dxPx: number, dyPx: number): void {
    this.tx += dxPx / this.tzoom
    this.ty += dyPx / this.tzoom
  }

  /** Pan 1:1 (drag) : cible ET valeur rendue. */
  panDirect(dxPx: number, dyPx: number): void {
    this.panBy(dxPx, dyPx)
    this.x = this.tx
    this.y = this.ty
    this.dirty = true
  }

  /** Zoom ×f vers un point écran, appliqué à la cible (glisse via le lissage). */
  zoomAt(px: number, py: number, f: number): void {
    const ax = px - this.viewW / 2
    const ay = py - this.viewH / 2
    const wx = this.tx + ax / this.tzoom
    const wy = this.ty + ay / this.tzoom
    let nz = this.tzoom * f
    if (nz < MIN_ZOOM) nz = MIN_ZOOM
    else if (nz > MAX_ZOOM) nz = MAX_ZOOM
    this.tzoom = nz
    this.tx = wx - ax / nz
    this.ty = wy - ay / nz
  }

  /** Zoom 1:1 (pincement tactile) : cible ET valeur rendue. */
  zoomAtDirect(px: number, py: number, f: number): void {
    this.zoomAt(px, py, f)
    this.x = this.tx
    this.y = this.ty
    this.zoom = this.tzoom
    this.dirty = true
  }

  /** Interpolation exponentielle vers la cible. À appeler chaque frame. */
  update(dtMs: number): void {
    if (this.x === this.tx && this.y === this.ty && this.zoom === this.tzoom) return
    const a = 1 - Math.exp(-dtMs / SMOOTH_TAU_MS)
    const lz = Math.log(this.zoom)
    const ltz = Math.log(this.tzoom)
    const nlz = lz + (ltz - lz) * a
    this.zoom = Math.exp(nlz)
    this.x += (this.tx - this.x) * a
    this.y += (this.ty - this.y) * a
    if (
      Math.abs(ltz - nlz) < 1e-5 &&
      Math.abs(this.tx - this.x) * this.zoom < 0.01 &&
      Math.abs(this.ty - this.y) * this.zoom < 0.01
    ) {
      this.x = this.tx
      this.y = this.ty
      this.zoom = this.tzoom
    }
    this.dirty = true
  }

  /**
   * Origine flottante : si le centre s'éloigne trop (en px écran cumulés),
   * ramène la caméra à 0 et retourne l'offset à soustraire de toutes les
   * origines de traits. Sinon retourne null.
   */
  rebaseIfNeeded(): { dx: number; dy: number } | null {
    const m = Math.max(Math.abs(this.x), Math.abs(this.y), Math.abs(this.tx), Math.abs(this.ty))
    if (m * Math.max(this.zoom, this.tzoom) < REBASE_THRESHOLD) return null
    const dx = this.x
    const dy = this.y
    this.x = 0
    this.y = 0
    this.tx -= dx
    this.ty -= dy
    this.dirty = true
    return { dx, dy }
  }
}
