/**
 * Overlay debug d'entrée (touche `d`). Hors chemin chaud : les compteurs sont
 * de simples incréments, le DOM n'est touché qu'au plus toutes les 200 ms et
 * seulement quand l'overlay est visible.
 */

function formatZoom(zoom: number): string {
  if (zoom >= 1000 || zoom <= 0.001) return `10^${Math.log10(zoom).toFixed(1)}`
  return zoom.toFixed(2)
}

/** Drapeaux de `gestureActive` (main.ts), dans l'ordre des bits de
 * `DebugFrameInfo.gesture`. */
const GESTES = ['tracé', 'gomme', 'lasso', 'déplacement', 'transformation']

function formatGesture(mask: number, porteur: number, refus: number): string {
  // Le compteur de refus est CUMULÉ sur la session (jamais remis à zéro) : une
  // paume posée trente secondes plus tôt doit encore avoir laissé sa trace.
  // D'où le « cumul » écrit en toutes lettres — un témoin qu'on croirait
  // instantané se lirait à l'envers.
  const r = ` · refusés ${refus} (cumul)`
  if (mask === 0) return (porteur === -1 ? 'aucun' : `aucun (porteur périmé @${porteur})`) + r
  const out: string[] = []
  for (let i = 0; i < GESTES.length; i++) if (mask & (1 << i)) out.push(GESTES[i]!)
  // Contrat de la tranche 1bis : tout geste actif a un pointeur PORTEUR. Un
  // geste sans porteur n'est pas cosmétique — c'est le repli du filet
  // `window.pointerup`, qui redevient alors avortable par n'importe quel doigt
  // (le trait se coupe sur un tap d'interface). D'où le `@!` bien visible.
  const p = porteur === -1 ? '@! SANS PORTEUR' : `@${porteur}`
  return `${out.join('+')} ${p} (⌘Z verrouillé)${r}`
}

export interface DebugFrameInfo {
  fps: number
  /** coût CPU de notre boucle par frame (moyenne mobile, ms). */
  tickMs: number
  strokes: number
  visibleStrokes: number
  livePoints: number
  pointerType: string
  zoom: number
  thicknessLock: boolean
  /** Masque des gestes en cours (bit 0 tracé, 1 gomme, 2 lasso, 3 déplacement,
   * 4 transformation) — un ENTIER et non une chaîne : ce champ est construit à
   * chaque frame, y compris overlay fermé, et le formatage ne doit pas allouer
   * dans le ticker. C'est l'INDICATEUR du verrou undo/redo : un geste bloqué se
   * voit ici au lieu de rendre ⌘Z muet en silence. */
  gesture: number
  /** Pointeur PORTEUR du geste (`gesturePointer` de main.ts, `-1` = aucun).
   * Un ENTIER, pour la même raison que `gesture` : construit à chaque frame,
   * jamais formaté hors overlay visible. Rend OBSERVABLE l'invariant de la
   * tranche 1bis — « geste actif ⇒ porteur renseigné » — dont la violation
   * n'a aucun autre symptôme visible qu'un trait qui se coupe. */
  gesturePointer: number
  /** Événements refusés à un pointeur qui n'est pas le porteur (posé, mouvement,
   * annulation), CUMULÉS sur la session — le témoin des pointeurs concurrents
   * de la tranche 1ter, qui autrement ne se voit à rien : sa réussite, c'est
   * l'ABSENCE de dégât. Entier, même discipline non allouante que `gesture`. */
  gestureRefusals: number
}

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

  frame(info: DebugFrameInfo): void {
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
      `build      ${__ENCRE_BUILD__}\n` +
      `fps        ${info.fps.toFixed(0)}\n` +
      `tick       ${info.tickMs.toFixed(2)} ms\n` +
      `zoom       ×${formatZoom(info.zoom)}\n` +
      `verrou ép. ${info.thicknessLock ? 'ON' : 'off'}\n` +
      `geste      ${formatGesture(info.gesture, info.gesturePointer, info.gestureRefusals)}\n` +
      `pointer    ${info.pointerType}\n` +
      `pression   ${this.lastPressure.toFixed(3)}\n` +
      `events/s   ${this.hz}\n` +
      `points/s   ${this.pointsRate}\n` +
      `pts trait  ${info.livePoints}\n` +
      `traits     ${info.visibleStrokes}/${info.strokes} visibles`
  }
}
