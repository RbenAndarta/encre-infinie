import { Container } from 'pixi.js'
import { Chunk, packColor, type ChunkSlot } from './chunks'
import type { StrokeRec } from './types'
import type { Camera } from './camera'
import type { StrokeGeometry } from './tessellate'

/**
 * Gestion des chunks (tranches A+B, docs/moteur-millions.md §2) : traits
 * groupés par cellule spatiale à leur échelle, fusionnés en un mesh/cellule.
 *
 * Tranche B :
 * - ORDRE : si un trait s'insère « en retard » (id < dernier id du chunk —
 *   remplissage différé), le chunk est marqué désordonné et RECUIT trié par
 *   id (l'ordre de création fait foi, leçon n°12/16).
 * - LOD : un chunk visible dont le zoom a dérivé de son niveau de cuisson
 *   est recuit au détail courant (bords ronds à tout zoom, leçon n°5/17).
 * - La recuisson compacte aussi les slots morts (gomme/undo).
 * Budget : 1 recuisson par frame, jamais pendant un tracé ; chunks bornés à
 * 256 traits pour borner le coût d'une recuisson.
 */

const CELL = 2048
const MAX_STROKES_PER_CHUNK = 256

interface ChunkEntry {
  chunk: Chunk
  level: number
  wx: number
  wy: number
  scale: number
  ox: number
  oy: number
  slots: Map<number, ChunkSlot>
  lastId: number
  disordered: boolean
  /** détail (zoom apparent) utilisé à la dernière cuisson */
  tessDetail: number
}

export class ChunkField {
  readonly layer = new Container()
  private entries = new Map<string, ChunkEntry[]>()
  private byStroke = new Map<number, { entry: ChunkEntry; slot: ChunkSlot }>()

  constructor(
    private strokes: StrokeRec[],
    private tessellate: (s: StrokeRec, detail: number) => StrokeGeometry,
  ) {
    this.layer.sortableChildren = true
  }

  private static levelFor(drawZoom: number): number {
    return Math.max(-48, Math.min(48, Math.round(Math.log2(drawZoom))))
  }

  /** Convertit une géométrie draw-px vers l'espace du chunk. */
  private convert(s: StrokeRec, geo: StrokeGeometry, e: ChunkEntry): StrokeGeometry {
    const k = e.scale / s.drawZoom
    const bx = s.originX * e.scale - e.ox
    const by = s.originY * e.scale - e.oy
    const vc = geo.vertexCount
    const converted = new Float32Array(vc * 2)
    for (let i = 0; i < vc; i++) {
      converted[i * 2] = geo.positions[i * 2]! * k + bx
      converted[i * 2 + 1] = geo.positions[i * 2 + 1]! * k + by
    }
    return {
      positions: converted,
      uvs: geo.uvs,
      indices: geo.indices,
      vertexCount: vc,
      indexCount: geo.indexCount,
    }
  }

  add(s: StrokeRec, geo: StrokeGeometry, detail = 1): void {
    const level = ChunkField.levelFor(s.drawZoom)
    const scale = 2 ** level
    const cpx = s.originX * scale
    const cpy = s.originY * scale
    const cellX = Math.floor(cpx / CELL)
    const cellY = Math.floor(cpy / CELL)
    const key = `${level}:${cellX}:${cellY}`

    let list = this.entries.get(key)
    if (!list) {
      list = []
      this.entries.set(key, list)
    }
    let entry: ChunkEntry | undefined
    for (const e of list) {
      if (e.slots.size < MAX_STROKES_PER_CHUNK && e.chunk.canFit(geo)) {
        entry = e
        break
      }
    }
    if (!entry) {
      const need = Math.max(1 << 13, 1 << Math.ceil(Math.log2(geo.vertexCount + 1)))
      const needIdx = Math.max(1 << 14, 1 << Math.ceil(Math.log2(geo.indexCount + 1)))
      entry = {
        chunk: new Chunk(need, needIdx),
        level,
        wx: (cellX * CELL) / scale,
        wy: (cellY * CELL) / scale,
        scale,
        ox: cellX * CELL,
        oy: cellY * CELL,
        slots: new Map(),
        lastId: -1,
        disordered: false,
        tessDetail: detail,
      }
      list.push(entry)
      this.layer.addChild(entry.chunk.mesh)
    }
    const slot = entry.chunk.append(
      this.convert(s, geo, entry),
      packColor(s.color, s.alpha),
      Chunk.depthFor(s.id),
    )
    entry.slots.set(s.id, slot)
    this.byStroke.set(s.id, { entry, slot })
    if (s.id < entry.lastId) entry.disordered = true
    else entry.lastId = s.id
    if (entry.chunk.mesh.zIndex < s.id) entry.chunk.mesh.zIndex = s.id
  }

  remove(id: number): void {
    const loc = this.byStroke.get(id)
    if (!loc) return
    loc.entry.chunk.clearSlot(loc.slot)
    loc.entry.slots.delete(id)
    this.byStroke.delete(id)
  }

  has(id: number): boolean {
    return this.byStroke.has(id)
  }

  recolor(id: number, color: string, alpha: number): void {
    const loc = this.byStroke.get(id)
    if (loc) loc.entry.chunk.recolorSlot(loc.slot, packColor(color, alpha))
  }

  /** Layout par frame : un transform par chunk (f64 → écran), culling bbox. */
  layout(camera: Camera): number {
    let visible = 0
    for (const list of this.entries.values()) {
      for (const e of list) {
        const sc = camera.zoom / e.scale
        const sx = (e.wx - camera.x) * camera.zoom + camera.viewW / 2
        const sy = (e.wy - camera.y) * camera.zoom + camera.viewH / 2
        const size = CELL * sc
        const margin = 64 * sc + 32
        const vis =
          sx + size + margin > 0 &&
          sy + size + margin > 0 &&
          sx - margin < camera.viewW &&
          sy - margin < camera.viewH
        e.chunk.mesh.visible = vis
        if (vis) {
          e.chunk.mesh.position.set(sx, sy)
          e.chunk.mesh.scale.set(sc)
          visible++
        }
      }
    }
    return visible
  }

  /**
   * Entretien budgété (1 recuisson/frame, hors tracé) : d'abord les chunks
   * visibles désordonnés, puis ceux dont le LOD a dérivé.
   */
  maintain(camera: Camera, allowWork: boolean): void {
    if (!allowWork) return
    // jusqu'à 3 recuissons/frame (LOD réactif — retour Reda « saccades »)
    for (let pass = 0; pass < 3; pass++) {
      if (!this.maintainOne(camera)) break
    }
  }

  private maintainOne(camera: Camera): boolean {
    let best: ChunkEntry | null = null
    let bestScore = 0
    for (const list of this.entries.values()) {
      for (const e of list) {
        if (!e.chunk.mesh.visible || e.slots.size === 0) continue
        const desired = Math.min(Math.max(camera.zoom / e.scale, 1), 1e6)
        const drift = Math.abs(Math.log(desired / e.tessDetail))
        let score = 0
        // le depth buffer gère l'ordre : la recuisson ne sert plus qu'au LOD
        // et à la compaction
        if (drift > 0.35) score = drift
        else if (e.chunk.deadIdx > e.chunk.usedIdx * 0.5) score = 0.5 // compaction
        if (score > bestScore) {
          bestScore = score
          best = e
        }
      }
    }
    if (best) this.rebake(best, camera)
    return best !== null
  }

  /** Recuit un chunk : slots triés par id, détail courant, buffers neufs. */
  private rebake(e: ChunkEntry, camera: Camera): void {
    const ids = [...e.slots.keys()].sort((a, b) => a - b)
    const desired = Math.min(Math.max(camera.zoom / e.scale, 1), 1e6)
    const old = e.chunk
    const fresh = new Chunk(old.vertexCapacity, old.indexCapacity)
    fresh.mesh.visible = old.mesh.visible
    fresh.mesh.position.copyFrom(old.mesh.position)
    fresh.mesh.scale.copyFrom(old.mesh.scale)
    fresh.mesh.zIndex = old.mesh.zIndex
    e.slots.clear()
    e.chunk = fresh
    for (const id of ids) {
      const s = this.strokes[id]!
      if (s.deleted) continue
      const geo = this.tessellate(s, Math.min(Math.max(camera.zoom / s.drawZoom, 1), 1e6))
      if (geo.indexCount === 0) continue
      if (!fresh.canFit(geo)) {
        // plus de détail = plus de sommets : réinsertion par le chemin
        // standard (nouveau chunk de la même cellule)
        this.byStroke.delete(id)
        this.add(s, geo, desired)
        continue
      }
      const slot = fresh.append(
        this.convert(s, geo, e),
        packColor(s.color, s.alpha),
        Chunk.depthFor(s.id),
      )
      e.slots.set(id, slot)
      this.byStroke.set(id, { entry: e, slot })
    }
    e.lastId = ids.length > 0 ? ids[ids.length - 1]! : -1
    e.disordered = false
    e.tessDetail = desired
    this.layer.addChild(fresh.mesh)
    this.layer.removeChild(old.mesh)
    old.destroy()
  }

  get chunkCount(): number {
    let n = 0
    for (const list of this.entries.values()) n += list.length
    return n
  }
}
