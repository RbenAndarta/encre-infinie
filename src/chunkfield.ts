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

/** Recuisson en tranches : le chunk de coulisse se remplit sur plusieurs
 * frames pendant que l'ancien reste affiché (leçon n°13 — jamais de trou),
 * puis bascule atomique. Annulée si l'entrée est modifiée entre-temps. */
interface RebakeJob {
  entry: ChunkEntry
  fresh: Chunk
  ids: number[]
  births: Map<number, number>
  appended: Array<[number, ChunkSlot]>
  cursor: number
  desired: number
}

export class ChunkField {
  readonly layer = new Container()
  private entries = new Map<string, ChunkEntry[]>()
  private byStroke = new Map<number, { entry: ChunkEntry; slot: ChunkSlot }>()
  private job: RebakeJob | null = null
  /** Derniers paramètres caméra vus par layout() : un chunk créé APRÈS le
   * layout de la frame est positionné immédiatement avec eux (sinon il
   * serait rendu une frame au transform par défaut — leçon n°9/34). */
  private camZoom = 0
  private camX = 0
  private camY = 0
  private camW = 0
  private camH = 0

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

  /** `fade` : montage différé (zone froide) → le trait émerge en fondu
   * (~150 ms, shader). Jamais pour un trait qui vient d'être dessiné. */
  add(s: StrokeRec, geo: StrokeGeometry, detail = 1, fade = false): void {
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
      // JAMAIS l'entrée en cours de recuisson : un append dans son ancien
      // chunk serait perdu à la bascule. (L'annuler créait pire : le
      // débordement de recuisson ré-ajoutait dans la même cellule → job
      // annulé en boucle → LOD figé à jamais — les facettes de Reda.)
      if (this.job && this.job.entry === e) continue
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
      // Créé après le layout de la frame courante : positionné TOUT DE
      // SUITE avec les derniers paramètres caméra — jamais rendu au
      // transform par défaut (échelle 1, origine → mini-traits fantômes,
      // leçon n°9/34). Sans caméra connue (boot) : naît invisible.
      if (this.camZoom > 0) {
        const sc = this.camZoom / entry.scale
        entry.chunk.mesh.position.set(
          (entry.wx - this.camX) * this.camZoom + this.camW / 2,
          (entry.wy - this.camY) * this.camZoom + this.camH / 2,
        )
        entry.chunk.mesh.scale.set(sc)
      } else {
        entry.chunk.mesh.visible = false
      }
      list.push(entry)
      this.layer.addChild(entry.chunk.mesh)
    }
    const slot = entry.chunk.append(
      this.convert(s, geo, entry),
      packColor(s.color, s.alpha),
      Chunk.depthFor(s.id),
      fade ? performance.now() / 1000 : 0,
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
    if (this.job && this.job.entry === loc.entry) this.cancelJob()
    loc.entry.chunk.clearSlot(loc.slot)
    loc.entry.slots.delete(id)
    this.byStroke.delete(id)
  }

  has(id: number): boolean {
    return this.byStroke.has(id)
  }

  recolor(id: number, color: string, alpha: number): void {
    const loc = this.byStroke.get(id)
    if (!loc) return
    if (this.job && this.job.entry === loc.entry) this.cancelJob()
    loc.entry.chunk.recolorSlot(loc.slot, packColor(color, alpha))
  }

  /** La suppression/recoloration d'un trait de l'entrée en cours de
   * recuisson annule la recuisson (elle repartira d'un état frais). Les
   * AJOUTS, eux, sont routés vers une autre entrée de la cellule (add). */
  private cancelJob(): void {
    if (!this.job) return
    this.job.fresh.destroy()
    this.job = null
  }

  /** Layout par frame : un transform par chunk (f64 → écran), culling bbox. */
  layout(camera: Camera): number {
    this.camZoom = camera.zoom
    this.camX = camera.x
    this.camY = camera.y
    this.camW = camera.viewW
    this.camH = camera.viewH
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
   * Entretien budgété PAR LE TEMPS (hors tracé) : la recuisson LOD/compaction
   * avance en TRANCHES dans un chunk de coulisse — l'ancien reste affiché
   * (leçon n°13), bascule atomique à la fin. Plus jamais 256 tessellations
   * dans une seule frame.
   */
  maintain(camera: Camera, allowWork: boolean, budgetMs = 2.5): void {
    if (!allowWork) return
    const deadline = performance.now() + budgetMs
    while (performance.now() < deadline) {
      if (!this.job && !this.pickRebake(camera)) return
      this.stepRebake(camera, deadline)
      if (this.job) return // budget épuisé en cours de tranche
    }
  }

  /** Choisit le chunk visible le plus dérivé (LOD) ou le plus troué
   * (compaction) et ouvre sa recuisson de coulisse. */
  private pickRebake(camera: Camera): boolean {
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
        if (drift > 0.15) score = drift
        else if (e.chunk.deadIdx > e.chunk.usedIdx * 0.5) score = 0.5 // compaction
        if (score > bestScore) {
          bestScore = score
          best = e
        }
      }
    }
    if (!best) return false
    const births = new Map<number, number>()
    for (const [id, slot] of best.slots) births.set(id, slot.birth)
    const desired = Math.min(Math.max(camera.zoom / best.scale, 1), 1e6)
    // Plus de détail = plus de sommets : capacité doublée (bornée) pour que
    // la recuisson fine ne fasse pas migrer la moitié des traits à chaque fois.
    let vcap = best.chunk.vertexCapacity
    let icap = best.chunk.indexCapacity
    if (desired > best.tessDetail * 2) {
      vcap = Math.min(vcap * 2, 1 << 16)
      icap = Math.min(icap * 2, 1 << 17)
    }
    this.job = {
      entry: best,
      fresh: new Chunk(vcap, icap),
      ids: [...best.slots.keys()].sort((a, b) => a - b),
      births,
      appended: [],
      cursor: 0,
      desired,
    }
    return true
  }

  /** Avance la recuisson jusqu'à la deadline ; bascule atomique à la fin. */
  private stepRebake(camera: Camera, deadline: number): void {
    const job = this.job!
    const e = job.entry
    while (job.cursor < job.ids.length) {
      // deadline en TÊTE d'itération : les chemins deleted/vide/débordement
      // doivent aussi la respecter (sinon un chunk plein re-tesselle tout
      // son reste dans une seule tranche — la saccade qu'on combat)
      if (performance.now() >= deadline) return
      const id = job.ids[job.cursor]!
      job.cursor++
      const s = this.strokes[id]!
      if (s.deleted) continue
      const geo = this.tessellate(s, Math.min(Math.max(camera.zoom / s.drawZoom, 1), 1e6))
      if (geo.indexCount === 0) continue
      if (!job.fresh.canFit(geo)) {
        // plus de détail = plus de sommets : réinsertion ROUTÉE par add()
        // vers un AUTRE chunk de la même cellule (jamais l'entrée jobbée).
        // Garde défensive : si un jour un chemin re-annule le job, on sort.
        this.byStroke.delete(id)
        this.add(s, geo, job.desired)
        if (!this.job) return
        continue
      }
      const slot = job.fresh.append(
        this.convert(s, geo, e),
        packColor(s.color, s.alpha),
        Chunk.depthFor(s.id),
        job.births.get(id) ?? 0,
      )
      job.appended.push([id, slot])
    }
    // --- terminé : bascule atomique (l'ancien n'a jamais cessé d'être affiché) ---
    const old = e.chunk
    job.fresh.mesh.visible = old.mesh.visible
    job.fresh.mesh.position.copyFrom(old.mesh.position)
    job.fresh.mesh.scale.copyFrom(old.mesh.scale)
    job.fresh.mesh.zIndex = old.mesh.zIndex
    e.chunk = job.fresh
    e.slots.clear()
    let lastId = -1
    for (const [id, slot] of job.appended) {
      e.slots.set(id, slot)
      this.byStroke.set(id, { entry: e, slot })
      if (id > lastId) lastId = id
    }
    e.lastId = lastId
    e.disordered = false
    e.tessDetail = job.desired
    this.layer.addChild(job.fresh.mesh)
    this.layer.removeChild(old.mesh)
    old.destroy()
    this.job = null
  }

  get chunkCount(): number {
    let n = 0
    for (const list of this.entries.values()) n += list.length
    return n
  }

  /**
   * Origine flottante déplacée : décale les entrées (wx/wy monde, ox/oy en
   * unités de cellule). Les SOMMETS restent valides tels quels — ils sont
   * relatifs à l'origine du chunk, qui bouge du même offset. Les clefs de
   * cellule deviennent périmées (les prochains add créeront de nouvelles
   * entrées à côté) : sans conséquence visuelle, juste des chunks en plus.
   */
  shift(dx: number, dy: number): void {
    for (const list of this.entries.values()) {
      for (const e of list) {
        e.wx -= dx
        e.wy -= dy
        e.ox -= dx * e.scale
        e.oy -= dy * e.scale
      }
    }
  }

  /** Suppression du calque : libère TOUTES les ressources GPU des chunks
   * (geometry + buffers — mesh.destroy() seul ne les détruit pas). */
  destroy(): void {
    this.cancelJob()
    for (const list of this.entries.values()) {
      for (const e of list) {
        this.layer.removeChild(e.chunk.mesh)
        e.chunk.destroy()
      }
    }
    this.entries.clear()
    this.byStroke.clear()
  }
}
