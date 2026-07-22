import type { BlendKind, LayerRec } from './layers'

/** Géométrie complète d'un trait (tranche 3E). Les Float32Array sont
 * immuables/partagés dans ce moteur : une transformation crée des buffers
 * NEUFS et l'op référence les anciens — undo = re-swap, JAMAIS de matrice
 * inverse rejouée (dérive flottante à chaque cycle). */
export interface StrokeGeom {
  points: Float32Array
  originX: number
  originY: number
  drawZoom: number
}

/**
 * Undo/redo illimité (session). Les traits ne sont jamais vraiment détruits :
 * `deleted` bascule, l'index spatial et les tuiles sont mis à jour par les
 * callbacks fournis par main.ts. Vague 3 : les opérations de calque sont
 * historisées aussi — la LIFO garantit qu'un calque est toujours restauré
 * avant les traits qui en dépendent.
 */

export type HistoryOp =
  | { type: 'add'; id: number }
  | { type: 'erase'; ids: number[] }
  | { type: 'move'; ids: number[]; dx: number; dy: number }
  /** Transformation de sélection (3E) : échelle/rotation/flip. Undo/redo par
   * re-swap des géométries avant/après (bit-exact, cf. StrokeGeom). */
  | { type: 'transform'; ids: number[]; before: StrokeGeom[]; after: StrokeGeom[] }
  /** Sélection PARTIELLE (3F) : chaque trait à cheval sur le bord du lasso est
   * DÉCOUPÉ — l'original passe `deleted` (non détruit → undo bit-exact, son
   * buffer n'est jamais muté) et est remplacé par des sous-traits neufs
   * (parties intérieure sélectionnée + extérieure gardée). Un seul pas d'undo
   * pour toute la découpe d'un lasso. */
  | { type: 'split'; groups: { origId: number; pieceIds: number[] }[] }
  | { type: 'layer-add'; rec: LayerRec; index: number }
  | { type: 'layer-delete'; rec: LayerRec; index: number; strokeIds: number[] }
  | { type: 'layer-move'; from: number; to: number }
  | { type: 'layer-opacity'; layerId: number; from: number; to: number }
  | { type: 'layer-blend'; layerId: number; from: BlendKind; to: BlendKind }
  | { type: 'layer-duplicate'; rec: LayerRec; index: number; strokeIds: number[] }
  | { type: 'layer-merge'; rec: LayerRec; index: number; srcIds: number[]; newIds: number[] }
  // ——— tranche 3C ———
  | { type: 'layer-clip'; layerId: number; to: boolean }
  /** Réordonnancement complet (déplacement groupé Primary/Secondary) :
   * l'ordre AVANT et APRÈS, en ids bas → haut. */
  | { type: 'layer-reorder'; before: number[]; after: number[] }
  /** Copier/Couper la sélection vers un nouveau calque (cutIds vide = copie). */
  | { type: 'layer-paste'; rec: LayerRec; index: number; newIds: number[]; cutIds: number[] }
  // ——— tranche 3D : groupes ———
  /** Création d'un groupe (les membres sont déjà consécutifs — le
   * réordonnancement éventuel est une op layer-reorder du même batch). */
  | { type: 'group-create'; gid: number; name: string; memberIds: number[] }
  | { type: 'group-dissolve'; gid: number; name: string; memberIds: number[] }
  /** Un calque entre (to) ou sort (to=undefined) d'un groupe — drop du drag. */
  | { type: 'layer-group'; layerId: number; from: number | undefined; to: number | undefined }
  /** Groupe d'opérations = UN pas d'annulation (suppression multiple…). */
  | { type: 'batch'; ops: HistoryOp[] }

export interface HistoryHooks {
  removeStroke(id: number): void
  restoreStroke(id: number): void
  moveStrokes(ids: number[], dx: number, dy: number): void
  /** Réécrit la géométrie des traits (3E) — pour undo/redo d'un transform. */
  transformGeom(ids: number[], geoms: StrokeGeom[]): void
  /** Vide la sélection courante (3F) — après un undo/redo de découpe, les
   * traits sélectionnés n'existent plus sous la même identité. */
  clearSelection(): void
  layerRestore(rec: LayerRec, index: number): void
  layerRemove(id: number): void
  layerMove(from: number, to: number): void
  layerOpacity(id: number, v: number): void
  layerBlend(id: number, b: BlendKind): void
  layerClip(id: number, v: boolean): void
  layerReorder(order: number[]): void
  groupAssign(gid: number, name: string, memberIds: number[]): void
  groupDissolve(gid: number): void
  layerGroup(layerId: number, gid: number | undefined): void
}

export class History {
  private done: HistoryOp[] = []
  private undone: HistoryOp[] = []

  constructor(private hooks: HistoryHooks) {}

  push(op: HistoryOp): void {
    this.done.push(op)
    this.undone.length = 0
  }

  undo(): void {
    const op = this.done.pop()
    if (!op) return
    this.apply(op, true)
    this.undone.push(op)
  }

  redo(): void {
    const op = this.undone.pop()
    if (!op) return
    this.apply(op, false)
    this.done.push(op)
  }

  private apply(op: HistoryOp, inverse: boolean): void {
    switch (op.type) {
      case 'add':
        if (inverse) this.hooks.removeStroke(op.id)
        else this.hooks.restoreStroke(op.id)
        break
      case 'erase':
        for (const id of op.ids) {
          if (inverse) this.hooks.restoreStroke(id)
          else this.hooks.removeStroke(id)
        }
        break
      case 'move': {
        const k = inverse ? -1 : 1
        this.hooks.moveStrokes(op.ids, op.dx * k, op.dy * k)
        break
      }
      case 'transform':
        this.hooks.transformGeom(op.ids, inverse ? op.before : op.after)
        break
      case 'split':
        // undo : ressusciter les originaux, retirer les morceaux ; redo :
        // l'inverse. Les traits ne sont jamais détruits (deleted bascule), donc
        // c'est bit-exact. La découpe change l'IDENTITÉ des traits (1 original →
        // N morceaux) : la sélection courante (qui référençait des morceaux)
        // n'a plus de sens après l'annulation → on la vide.
        if (inverse) {
          for (const g of op.groups) {
            for (const id of g.pieceIds) this.hooks.removeStroke(id)
            this.hooks.restoreStroke(g.origId)
          }
        } else {
          for (const g of op.groups) {
            this.hooks.removeStroke(g.origId)
            for (const id of g.pieceIds) this.hooks.restoreStroke(id)
          }
        }
        this.hooks.clearSelection()
        break
      case 'layer-add':
        if (inverse) this.hooks.layerRemove(op.rec.id)
        else this.hooks.layerRestore(op.rec, op.index)
        break
      case 'layer-delete':
        if (inverse) {
          this.hooks.layerRestore(op.rec, op.index)
          for (const id of op.strokeIds) this.hooks.restoreStroke(id)
        } else {
          for (const id of op.strokeIds) this.hooks.removeStroke(id)
          this.hooks.layerRemove(op.rec.id)
        }
        break
      case 'layer-move':
        if (inverse) this.hooks.layerMove(op.to, op.from)
        else this.hooks.layerMove(op.from, op.to)
        break
      case 'layer-opacity':
        this.hooks.layerOpacity(op.layerId, inverse ? op.from : op.to)
        break
      case 'layer-blend':
        this.hooks.layerBlend(op.layerId, inverse ? op.from : op.to)
        break
      case 'layer-duplicate':
        if (inverse) {
          for (const id of op.strokeIds) this.hooks.removeStroke(id)
          this.hooks.layerRemove(op.rec.id)
        } else {
          this.hooks.layerRestore(op.rec, op.index)
          for (const id of op.strokeIds) this.hooks.restoreStroke(id)
        }
        break
      case 'layer-merge':
        if (inverse) {
          // ré-ouvre le calque source, ses traits reviennent, les copies partent
          this.hooks.layerRestore(op.rec, op.index)
          for (const id of op.srcIds) this.hooks.restoreStroke(id)
          for (const id of op.newIds) this.hooks.removeStroke(id)
        } else {
          for (const id of op.newIds) this.hooks.restoreStroke(id)
          for (const id of op.srcIds) this.hooks.removeStroke(id)
          this.hooks.layerRemove(op.rec.id)
        }
        break
      case 'layer-clip':
        this.hooks.layerClip(op.layerId, inverse ? !op.to : op.to)
        break
      case 'layer-reorder':
        this.hooks.layerReorder(inverse ? op.before : op.after)
        break
      case 'layer-paste':
        if (inverse) {
          for (const id of op.newIds) this.hooks.removeStroke(id)
          this.hooks.layerRemove(op.rec.id)
          for (const id of op.cutIds) this.hooks.restoreStroke(id)
        } else {
          for (const id of op.cutIds) this.hooks.removeStroke(id)
          this.hooks.layerRestore(op.rec, op.index)
          for (const id of op.newIds) this.hooks.restoreStroke(id)
        }
        break
      case 'group-create':
        if (inverse) this.hooks.groupDissolve(op.gid)
        else this.hooks.groupAssign(op.gid, op.name, op.memberIds)
        break
      case 'group-dissolve':
        if (inverse) this.hooks.groupAssign(op.gid, op.name, op.memberIds)
        else this.hooks.groupDissolve(op.gid)
        break
      case 'layer-group':
        this.hooks.layerGroup(op.layerId, inverse ? op.from : op.to)
        break
      case 'batch':
        // l'inverse d'une séquence = les inverses en ordre INVERSE (LIFO)
        if (inverse) {
          for (let i = op.ops.length - 1; i >= 0; i--) this.apply(op.ops[i]!, true)
        } else {
          for (const o of op.ops) this.apply(o, false)
        }
        break
    }
  }
}
