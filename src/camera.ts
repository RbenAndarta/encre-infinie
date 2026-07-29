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

/**
 * INERTIE DU PAN (tranche 4.11). Le viewer EP décrit un « momentum décrémenté
 * image par image » sans le chiffrer (analyse-zoom-endlesspaper.md §5) : la
 * seule constante calibrée du doc est celle du zoom (~90 ms). Faute de source,
 * physique standard — décroissance exponentielle — et une constante de temps
 * SEULE à juger par la main de Reda : distance totale d'un lâcher = v₀ × τ
 * (2 px/ms de lancer → 640 px), durée jusqu'au seuil d'arrêt = τ·ln(v₀/vArrêt).
 */
const GLIDE_TAU_MS = 320
/** Sous ce lancer, AUCUNE glisse : un pan posé lentement ne dérive pas. */
const GLIDE_MIN_PX_MS = 0.15
/** Arrêt NET : sous ce seuil il reste τ×v = 9,6 px à parcourir, invisibles —
 * et surtout plus aucun travail par frame (la caméra n'est plus `dirty`). */
const GLIDE_STOP_PX_MS = 0.03
/** Garde-fou : une frame perdue (GC, onglet) peut faire arriver un mouvement
 * coalescé énorme en 1 ms. 6 px/ms = 1 920 px de glisse, déjà au-delà de
 * l'écran ; au-delà c'est du bruit de mesure, pas un geste. */
const GLIDE_MAX_PX_MS = 6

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
  /**
   * Vitesse de la glisse d'inertie, en px ÉCRAN par ms, MÊME repère et MÊME
   * signe que les deltas de `panDirect` (leçon n°50 : jamais de vitesse en
   * unités monde — un rebasage d'origine ou un zoom en vol la fausseraient).
   * Zéro = aucune glisse, et c'est le court-circuit d'`update`.
   */
  gvx = 0
  gvy = 0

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

  /**
   * Lâcher d'un pan : glisse amortie. Vitesse en px écran/ms (les deltas de
   * `panDirect` dérivés par l'appelant). Sous le seuil de lancement on écrit
   * quand même zéro : le lâcher d'un pan est aussi une SORTIE de la glisse.
   */
  startGlide(vx: number, vy: number): void {
    const v2 = vx * vx + vy * vy
    if (v2 < GLIDE_MIN_PX_MS * GLIDE_MIN_PX_MS) {
      this.gvx = 0
      this.gvy = 0
      return
    }
    const c = v2 > GLIDE_MAX_PX_MS * GLIDE_MAX_PX_MS ? GLIDE_MAX_PX_MS / Math.sqrt(v2) : 1
    this.gvx = vx * c
    this.gvy = vy * c
  }

  /** Toute nouvelle entrée reprend la main : arrêt NET, sans queue subpixel. */
  stopGlide(): void {
    this.gvx = 0
    this.gvy = 0
  }

  /**
   * Cadre un rectangle MONDE dans la fenêtre (tranche 12, « Ajuster à
   * l'écran »). Écrit les CIBLES seulement : le lissage exponentiel existant
   * fait le voyage, aucun code d'animation de plus. `marginPx` est une marge en
   * px ÉCRAN de chaque côté — l'unité de la fenêtre, jamais du monde (n°50) ;
   * c'est ce qui rend la marge constante à l'œil quel que soit le zoom obtenu.
   *
   * Le QUOI cadrer n'est pas ici : cette méthode ne connaît qu'un rectangle.
   * La politique (quels traits, quels calques) reste dans main.ts, où vit le
   * document.
   *
   * Rectangle d'aire nulle, ou fenêtre plus étroite que ses deux marges : on
   * CENTRE sans toucher au zoom. Le rapport y partirait à l'infini ou passerait
   * négatif — un cadrage qui explose est pire qu'un cadrage qui ne zoome pas.
   */
  fitTo(x0: number, y0: number, x1: number, y1: number, marginPx: number): void {
    this.tx = (x0 + x1) / 2
    this.ty = (y0 + y1) / 2
    const w = x1 - x0
    const h = y1 - y0
    const dispoW = this.viewW - 2 * marginPx
    const dispoH = this.viewH - 2 * marginPx
    if (w <= 0 || h <= 0 || dispoW <= 0 || dispoH <= 0) return
    // px écran / unité monde = un zoom, par définition de `screenToWorld`.
    const z = Math.min(dispoW / w, dispoH / h)
    this.tzoom = z < MIN_ZOOM ? MIN_ZOOM : z > MAX_ZOOM ? MAX_ZOOM : z
  }

  /** Interpolation exponentielle vers la cible. À appeler chaque frame. */
  update(dtMs: number): void {
    // Inertie : la glisse pousse le MÊME chemin que le pan (`panDirect`, cible
    // ET valeur rendue), donc le lâcher continue exactement à la vitesse qu'y
    // avait la main — un passage par la cible seule y ajouterait le lissage de
    // 90 ms, soit une rupture de vitesse au moment du relâché. Intégrale EXACTE
    // de v₀·e^(−t/τ) sur la frame : la trajectoire ne dépend pas du pas (60 ou
    // 120 Hz parcourent le même chemin) — MAIS seulement tant que `dtMs` dit la
    // vérité, et le ticker Pixi l'ÉCRÊTE à `maxElapsedMS` = 100 ms (minFPS 10,
    // défaut jamais surchargé ici). Après un hoquet plus long (GC, onglet
    // rendu), la glisse est donc ÉTIRÉE dans le temps au lieu d'être rattrapée :
    // jamais de saut, et l'écart s'auto-corrige puisque la vitesse restante ne
    // dépend que de ce qui a été réellement intégré. Le sens conservateur est
    // voulu — mieux vaut une glisse qui a l'air de repartir qu'une caméra qui
    // téléporte.
    if (this.gvx !== 0 || this.gvy !== 0) {
      const k = Math.exp(-dtMs / GLIDE_TAU_MS)
      const d = GLIDE_TAU_MS * (1 - k)
      // `d === 0` (dt nul) : rien à parcourir, et salir la caméra pour un
      // déplacement nul ferait travailler refreshVisible + layout pour rien.
      if (d !== 0) this.panDirect(this.gvx * d, this.gvy * d)
      this.gvx *= k
      this.gvy *= k
      // Arrêt NET : une exponentielle ne s'annule jamais, et sans ce seuil la
      // caméra dériverait en subpixel pour la session en marquant `dirty` à
      // chaque frame (refreshVisible + layout pour rien).
      if (this.gvx * this.gvx + this.gvy * this.gvy < GLIDE_STOP_PX_MS * GLIDE_STOP_PX_MS) {
        this.gvx = 0
        this.gvy = 0
      }
    }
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
