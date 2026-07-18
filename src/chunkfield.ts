import { Container } from 'pixi.js'
import { Chunk, packColor, type ChunkSlot } from './chunks'
import type { StrokeRec } from './types'
import type { Camera } from './camera'
import type { StrokeGeometry } from './tessellate'

/**
 * Gestion des chunks (tranches A+B+D, docs/moteur-millions.md §2) : traits
 * groupés par cellule spatiale à leur échelle, fusionnés en un mesh/cellule.
 *
 * INVARIANT D'ORDRE (leçon n°40) : au sein d'une cellule, l'ordre de DESSIN
 * doit converger vers l'ordre de CRÉATION — le depth buffer ne protège que
 * l'opaque, les traits TRANSLUCIDES blendent dans l'ordre de dessin. D'où :
 * - le routage des nouveaux traits ne vise que le chunk de TÊTE de la
 *   cellule (plus grand lastId) — jamais un chunk ancien qui a de la place ;
 * - la recuisson opère sur la CELLULE ENTIÈRE : tous ses chunks refondus,
 *   triés par id, redécoupés en chunks aux plages CONTIGUËS (zIndex = max
 *   id de chaque chunk → dessin en ordre de création par construction) ;
 *   les chunks vides résiduels disparaissent au passage ;
 * - une insertion « en retard » (remplissage différé) marque la cellule
 *   désordonnée → recuite en priorité douce.
 * Budget : recuisson en tranches budgétées PAR LE TEMPS dans des chunks de
 * coulisse (l'ancien reste affiché, bascule atomique — leçon n°13).
 */

const CELL = 2048
const MAX_STROKES_PER_CHUNK = 256

interface ChunkEntry {
  chunk: Chunk
  cellKey: string
  level: number
  wx: number
  wy: number
  scale: number
  ox: number
  oy: number
  slots: Map<number, ChunkSlot>
  /** Bornes d'ids APPROXIMATIVES (jamais resserrées à la suppression) —
   * suffisantes pour le contrôle de contiguïté en O(chunks), jamais
   * O(traits) (revue hot-path). Conservateur : au pire une recuisson en
   * trop, jamais un désordre manqué. */
  firstId: number
  lastId: number
  /** Un id inséré « en retard » : l'ordre de dessin ≠ ordre de création. */
  disordered: boolean
  /** détail (zoom apparent) utilisé à la dernière cuisson */
  tessDetail: number
}

/** Recuisson d'une CELLULE en tranches : les chunks de coulisse se
 * remplissent sur plusieurs frames pendant que les anciens restent affichés
 * (leçon n°13), puis bascule atomique de toute la cellule. */
interface RebakeJob {
  cellKey: string
  /** Chunks de la cellule au démarrage du job (seuls eux seront remplacés —
   * une entrée créée PENDANT le job survit à la bascule). */
  snapshot: ChunkEntry[]
  /** Chunks de coulisse terminés + celui en cours de remplissage. */
  freshDone: Array<{ chunk: Chunk; slots: Map<number, ChunkSlot>; firstId: number; lastId: number }>
  fresh: Chunk
  freshSlots: Map<number, ChunkSlot>
  freshFirstId: number
  freshLastId: number
  ids: number[]
  births: Map<number, number>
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
  private convert(s: StrokeRec, geo: StrokeGeometry, e: { scale: number; ox: number; oy: number }): StrokeGeometry {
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

  private makeEntry(
    cellKey: string,
    level: number,
    cellX: number,
    cellY: number,
    vcap: number,
    icap: number,
    detail: number,
  ): ChunkEntry {
    const scale = 2 ** level
    const entry: ChunkEntry = {
      chunk: new Chunk(vcap, icap),
      cellKey,
      level,
      wx: (cellX * CELL) / scale,
      wy: (cellY * CELL) / scale,
      scale,
      ox: cellX * CELL,
      oy: cellY * CELL,
      slots: new Map(),
      firstId: Infinity,
      lastId: -1,
      disordered: false,
      tessDetail: detail,
    }
    // Créé après le layout de la frame courante : positionné TOUT DE SUITE
    // avec les derniers paramètres caméra (leçon n°9/34).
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
    this.layer.addChild(entry.chunk.mesh)
    return entry
  }

  /** `fade` : montage différé (zone froide) → le trait émerge en fondu
   * (~150 ms, shader). Jamais pour un trait qui vient d'être dessiné. */
  add(s: StrokeRec, geo: StrokeGeometry, detail = 1, fade = false): void {
    const level = ChunkField.levelFor(s.drawZoom)
    const scale = 2 ** level
    const cellX = Math.floor((s.originX * scale) / CELL)
    const cellY = Math.floor((s.originY * scale) / CELL)
    const key = `${level}:${cellX}:${cellY}`

    let list = this.entries.get(key)
    if (!list) {
      list = []
      this.entries.set(key, list)
    }
    // ROUTAGE : uniquement le chunk de TÊTE (plus grand lastId) — insérer
    // dans un chunk ancien qui a de la place détruirait l'ordre de dessin
    // inter-chunks (leçon n°40). Cellule en recuisson : le snapshot est
    // interdit (un append y serait perdu à la bascule), mais les entrées
    // nées PENDANT le job restent routables.
    let entry: ChunkEntry | undefined
    {
      const jobHere = this.job && this.job.cellKey === key ? this.job : null
      let top: ChunkEntry | undefined
      for (const e of list) {
        if (jobHere && jobHere.snapshot.includes(e)) continue
        if (!top || e.lastId > top.lastId) top = e
      }
      if (top && top.slots.size < MAX_STROKES_PER_CHUNK && top.chunk.canFit(geo)) entry = top
    }
    if (!entry) {
      const need = Math.max(1 << 13, 1 << Math.ceil(Math.log2(geo.vertexCount + 1)))
      const needIdx = Math.max(1 << 14, 1 << Math.ceil(Math.log2(geo.indexCount + 1)))
      entry = this.makeEntry(key, level, cellX, cellY, need, needIdx, detail)
      list.push(entry)
    }
    const slot = entry.chunk.append(
      this.convert(s, geo, entry),
      packColor(s.color, s.alpha),
      Chunk.depthFor(s.id),
      fade ? performance.now() / 1000 : 0,
    )
    entry.slots.set(s.id, slot)
    this.byStroke.set(s.id, { entry, slot })
    if (s.id < entry.firstId) entry.firstId = s.id
    if (s.id < entry.lastId) entry.disordered = true
    else entry.lastId = s.id
    if (entry.chunk.mesh.zIndex < s.id) entry.chunk.mesh.zIndex = s.id
  }

  remove(id: number): void {
    const loc = this.byStroke.get(id)
    if (!loc) return
    if (this.job && this.job.cellKey === loc.entry.cellKey) this.cancelJob()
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
    if (this.job && this.job.cellKey === loc.entry.cellKey) this.cancelJob()
    loc.entry.chunk.recolorSlot(loc.slot, packColor(color, alpha))
  }

  /** La suppression/recoloration d'un trait de la cellule en recuisson
   * annule la recuisson (elle repartira d'un état frais). Les AJOUTS, eux,
   * vont dans une nouvelle entrée de la cellule (add). */
  private cancelJob(): void {
    if (!this.job) return
    for (const f of this.job.freshDone) f.chunk.destroy()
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
   * Entretien budgété PAR LE TEMPS (hors tracé) : la recuisson LOD /
   * compaction / remise en ordre avance en TRANCHES — l'ancien reste
   * affiché (leçon n°13), bascule atomique de la cellule à la fin.
   */
  maintain(camera: Camera, allowWork: boolean, budgetMs = 2.5): void {
    if (!allowWork) return
    const deadline = performance.now() + budgetMs
    while (performance.now() < deadline) {
      if (!this.job && !this.pickRebake(camera)) return
      this.stepRebake(deadline)
      if (this.job) return // budget épuisé en cours de tranche
    }
  }

  /** Choisit la CELLULE visible la plus dérivée (LOD), la plus trouée
   * (compaction) ou désordonnée (ordre translucide) et ouvre sa recuisson. */
  private pickRebake(camera: Camera): boolean {
    let bestKey: string | null = null
    let bestScore = 0
    for (const [key, list] of this.entries) {
      // purge des chunks vides résiduels (migrations, gommages) — pas
      // besoin d'un job pour ça
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i]!
        if (e.slots.size === 0) {
          this.layer.removeChild(e.chunk.mesh)
          e.chunk.destroy()
          list.splice(i, 1)
        }
      }
      if (list.length === 0) {
        this.entries.delete(key)
        continue
      }
      let anyVisible = false
      let strokes = 0
      let drift = 0
      let deadIdx = 0
      let usedIdx = 0
      let disorder = false
      let prevMax = -1
      for (const e of list) {
        if (e.chunk.mesh.visible) anyVisible = true
        strokes += e.slots.size
        const desired = Math.min(Math.max(camera.zoom / e.scale, 1), 1e6)
        drift = Math.max(drift, Math.abs(Math.log(desired / e.tessDetail)))
        deadIdx += e.chunk.deadIdx
        usedIdx += e.chunk.usedIdx
        if (e.disordered) disorder = true
      }
      // plages non contiguës entre chunks (migrations passées) = ordre de
      // dessin faux pour les translucides → désordre aussi. Bornes en
      // cache : O(chunks de la cellule), jamais O(traits) ; cas commun
      // (1 chunk) → zéro allocation.
      if (list.length > 1) {
        const byZ = [...list].sort((a, b) => a.chunk.mesh.zIndex - b.chunk.mesh.zIndex)
        for (const e of byZ) {
          if (e.firstId < prevMax) disorder = true
          if (e.lastId > prevMax) prevMax = e.lastId
        }
      }
      if (!anyVisible || strokes === 0) continue
      let score = 0
      if (drift > 0.15) score = drift
      else if (deadIdx > usedIdx * 0.5) score = 0.5 // compaction
      else if (disorder) score = 0.45 // ordre translucide (leçon n°40)
      if (score > bestScore) {
        bestScore = score
        bestKey = key
      }
    }
    if (!bestKey) return false
    const list = this.entries.get(bestKey)!
    const births = new Map<number, number>()
    const ids: number[] = []
    for (const e of list) {
      for (const [id, slot] of e.slots) {
        ids.push(id)
        births.set(id, slot.birth)
      }
    }
    ids.sort((a, b) => a - b)
    const sample = list[0]!
    const desired = Math.min(Math.max(camera.zoom / sample.scale, 1), 1e6)
    let vcap = 0
    let icap = 0
    for (const e of list) {
      vcap = Math.max(vcap, e.chunk.vertexCapacity)
      icap = Math.max(icap, e.chunk.indexCapacity)
    }
    if (desired > sample.tessDetail * 2) {
      vcap = Math.min(vcap * 2, 1 << 16)
      icap = Math.min(icap * 2, 1 << 17)
    }
    this.job = {
      cellKey: bestKey,
      snapshot: [...list],
      freshDone: [],
      fresh: new Chunk(vcap, icap),
      freshSlots: new Map(),
      freshFirstId: Infinity,
      freshLastId: -1,
      ids,
      births,
      cursor: 0,
      desired,
    }
    return true
  }

  /** Avance la recuisson jusqu'à la deadline ; bascule atomique à la fin.
   * Les ids sont remplis en ordre CROISSANT ; un débordement ouvre un
   * NOUVEAU chunk de coulisse (plages contiguës par construction — plus
   * jamais de migration qui entrelace les plages, leçon n°40). */
  private stepRebake(deadline: number): void {
    const job = this.job!
    const sample = job.snapshot[0]!
    while (job.cursor < job.ids.length) {
      // deadline en TÊTE d'itération : les chemins deleted/vide/débordement
      // doivent aussi la respecter (leçon revue hot-path)
      if (performance.now() >= deadline) return
      const id = job.ids[job.cursor]!
      job.cursor++
      const s = this.strokes[id]!
      if (s.deleted) continue
      const geo = this.tessellate(s, Math.min(Math.max(this.camZoom / s.drawZoom, 1), 1e6))
      if (geo.indexCount === 0) {
        // quasi inatteignable, mais jamais un byStroke vers un chunk détruit
        this.byStroke.delete(id)
        continue
      }
      if (!job.fresh.canFit(geo)) {
        if (job.freshSlots.size > 0) {
          // chunk de coulisse plein → on le clôt et on en ouvre un autre
          job.freshDone.push({
            chunk: job.fresh,
            slots: job.freshSlots,
            firstId: job.freshFirstId,
            lastId: job.freshLastId,
          })
          const vcap = Math.max(job.fresh.vertexCapacity, 1 << Math.ceil(Math.log2(geo.vertexCount + 1)))
          const icap = Math.max(job.fresh.indexCapacity, 1 << Math.ceil(Math.log2(geo.indexCount + 1)))
          job.fresh = new Chunk(vcap, icap)
          job.freshSlots = new Map()
          job.freshFirstId = Infinity
          job.freshLastId = -1
        } else {
          // un seul trait plus gros que la capacité : chunk sur mesure
          const vcap = 1 << Math.ceil(Math.log2(geo.vertexCount + 1))
          const icap = 1 << Math.ceil(Math.log2(geo.indexCount + 1))
          job.fresh.destroy()
          job.fresh = new Chunk(Math.max(vcap, 1 << 13), Math.max(icap, 1 << 14))
        }
      }
      const slot = job.fresh.append(
        this.convert(s, geo, sample),
        packColor(s.color, s.alpha),
        Chunk.depthFor(id),
        job.births.get(id) ?? 0,
      )
      job.freshSlots.set(id, slot)
      if (id < job.freshFirstId) job.freshFirstId = id
      job.freshLastId = id
    }
    // --- terminé : bascule atomique de la CELLULE (les anciens chunks
    // n'ont jamais cessé d'être affichés) ---
    if (job.freshSlots.size > 0 || job.freshDone.length === 0) {
      job.freshDone.push({
        chunk: job.fresh,
        slots: job.freshSlots,
        firstId: job.freshFirstId,
        lastId: job.freshLastId,
      })
    } else {
      job.fresh.destroy()
    }
    const list = this.entries.get(job.cellKey)!
    const sampleEntry = job.snapshot[0]!
    const ref = sampleEntry.chunk.mesh
    const newEntries: ChunkEntry[] = []
    for (const f of job.freshDone) {
      const entry: ChunkEntry = {
        chunk: f.chunk,
        cellKey: job.cellKey,
        level: sampleEntry.level,
        wx: sampleEntry.wx,
        wy: sampleEntry.wy,
        scale: sampleEntry.scale,
        ox: sampleEntry.ox,
        oy: sampleEntry.oy,
        slots: f.slots,
        firstId: f.firstId,
        lastId: f.lastId,
        disordered: false,
        tessDetail: job.desired,
      }
      f.chunk.mesh.visible = ref.visible
      f.chunk.mesh.position.copyFrom(ref.position)
      f.chunk.mesh.scale.copyFrom(ref.scale)
      f.chunk.mesh.zIndex = f.lastId
      this.layer.addChild(f.chunk.mesh)
      for (const [id, slot] of f.slots) this.byStroke.set(id, { entry, slot })
      newEntries.push(entry)
    }
    // retire et détruit UNIQUEMENT le snapshot ; les entrées nées pendant
    // le job restent (ids plus récents → dessinées après, ordre correct)
    const snapshot = new Set(job.snapshot)
    for (let i = list.length - 1; i >= 0; i--) {
      if (snapshot.has(list[i]!)) {
        this.layer.removeChild(list[i]!.chunk.mesh)
        list[i]!.chunk.destroy()
        list.splice(i, 1)
      }
    }
    list.push(...newEntries)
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
    this.cancelJob() // les coulisses convertissent avec ox/oy : repartir sain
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
