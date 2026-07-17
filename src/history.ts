/**
 * Undo/redo illimité (session). Les traits ne sont jamais vraiment détruits :
 * `deleted` bascule, l'index spatial et les tuiles sont mis à jour par les
 * callbacks fournis par main.ts.
 */

export type HistoryOp =
  | { type: 'add'; id: number }
  | { type: 'erase'; ids: number[] }
  | { type: 'move'; ids: number[]; dx: number; dy: number }

export interface HistoryHooks {
  removeStroke(id: number): void
  restoreStroke(id: number): void
  moveStrokes(ids: number[], dx: number, dy: number): void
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
    }
  }
}
