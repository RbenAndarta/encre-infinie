import type { BrushOptions } from '../tessellate'
import type { Camera } from '../camera'
import type { LayerStack } from '../layers'
import type { History, HistoryOp } from '../history'
import type { StrokeRec } from '../types'

/**
 * CE QUE LA FAÇADE DEMANDE À `main.ts` — et rien d'autre.
 *
 * Même motif que `RepereHote`, `ExportHote`, `TexteHote`, `RejeuHote` : le
 * moteur reste chez lui. C'est ce qui rend `src/api/` testable, remplaçable et
 * — surtout — incapable d'atteindre le chemin pointeur→pixel autrement que par
 * les portes énumérées ici.
 *
 * L'interface grandit tranche par tranche ; ce qui est ajouté plus tard est
 * marqué de sa tranche.
 */
export interface ApiHote {
  /* ─────────── T1 : le socle ─────────── */
  build: string
  /** Un geste RÉEL est-il en cours ? (`gestureActive()` de main.ts.) */
  gesteEnCours(): boolean
  camera: Camera
  stack: LayerStack
  history: History
  strokes: StrokeRec[]
  /** La frame courante est périmée. */
  repeindre(): void
  toast(msg: string): void
}

/** Un profil de dessin complet, prêt pour `addStroke`. */
export interface ProfilTrait {
  brosse: BrushOptions
  couleur: string
  alpha: number
}

export type { BrushOptions, HistoryOp }
