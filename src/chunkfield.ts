import { Container } from 'pixi.js'
import { Chunk, packColor, type ChunkSlot } from './chunks'
import type { StrokeRec } from './types'
import type { Camera } from './camera'
import type { StrokeGeometry } from './tessellate'

/**
 * Gestion des chunks (tranche A, docs/moteur-millions.md §2) : les traits
 * sont groupés par cellule spatiale À LEUR ÉCHELLE (niveau = log2(drawZoom))
 * et fusionnés dans un mesh par cellule. L'espace du chunk est
 * « monde × 2^niveau » : les géométries de traits d'un même niveau y sont
 * stockées en f32 avec des offsets petits (pas de perte de précision).
 *
 * Ordre d'empilement : append chronologique dans le buffer (ordre de dessin
 * au sein du chunk) + zIndex du mesh = dernier id ajouté (approximation
 * inter-chunks, exacte dans les cas courants).
 */

/** Taille de cellule en px de chunk-espace. */
const CELL = 2048

interface ChunkEntry {
  chunk: Chunk
  level: number
  cellX: number
  cellY: number
  /** origine monde de la cellule */
  wx: number
  wy: number
  /** échelle chunk-espace → monde : monde = chunkPx / scale */
  scale: number
  slots: Map<number, ChunkSlot>
}

export interface ChunkAddress {
  key: string
  slot: ChunkSlot
}

export class ChunkField {
  readonly layer = new Container()
  private entries = new Map<string, ChunkEntry[]>()
  private byStroke = new Map<number, { entry: ChunkEntry; slot: ChunkSlot }>()

  constructor() {
    this.layer.sortableChildren = true
  }

  private static levelFor(drawZoom: number): number {
    return Math.max(-48, Math.min(48, Math.round(Math.log2(drawZoom))))
  }

  /**
   * Ajoute un trait tessellé (géométrie en px de dessin, relative à l'origine
   * du trait). Convertit vers l'espace du chunk et l'y insère.
   */
  add(s: StrokeRec, geo: StrokeGeometry): void {
    const level = ChunkField.levelFor(s.drawZoom)
    const scale = 2 ** level
    // position du trait en chunk-espace
    const cpx = s.originX * scale
    const cpy = s.originY * scale
    const cellX = Math.floor(cpx / CELL)
    const cellY = Math.floor(cpy / CELL)
    const key = `${level}:${cellX}:${cellY}`

    // géométrie convertie : draw-px → chunk-px, offset intra-cellule
    const k = scale / s.drawZoom
    const ox = cpx - cellX * CELL
    const oy = cpy - cellY * CELL
    const vc = geo.vertexCount
    const converted = new Float32Array(vc * 2)
    for (let i = 0; i < vc; i++) {
      converted[i * 2] = geo.positions[i * 2]! * k + ox
      converted[i * 2 + 1] = geo.positions[i * 2 + 1]! * k + oy
    }
    const convGeo: StrokeGeometry = {
      positions: converted,
      uvs: geo.uvs,
      indices: geo.indices,
      vertexCount: vc,
      indexCount: geo.indexCount,
    }

    let list = this.entries.get(key)
    if (!list) {
      list = []
      this.entries.set(key, list)
    }
    let entry = list.find((e) => e.chunk.canFit(convGeo))
    if (!entry) {
      const need = Math.max(1 << 13, 1 << Math.ceil(Math.log2(vc + 1)))
      const needIdx = Math.max(1 << 14, 1 << Math.ceil(Math.log2(geo.indexCount + 1)))
      entry = {
        chunk: new Chunk(need, needIdx),
        level,
        cellX,
        cellY,
        wx: (cellX * CELL) / scale,
        wy: (cellY * CELL) / scale,
        scale,
        slots: new Map(),
      }
      list.push(entry)
      this.layer.addChild(entry.chunk.mesh)
    }
    const slot = entry.chunk.append(convGeo, packColor(s.color, s.alpha))
    entry.slots.set(s.id, slot)
    entry.chunk.mesh.zIndex = s.id
    this.byStroke.set(s.id, { entry, slot })
  }

  /** Retire un trait (triangles dégénérés — compaction plus tard). */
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

  /** Recolore un trait (sélection, restauration) sans re-tesseller. */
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

  get chunkCount(): number {
    let n = 0
    for (const list of this.entries.values()) n += list.length
    return n
  }
}
