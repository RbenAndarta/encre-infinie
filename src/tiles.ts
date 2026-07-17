import { Container, MeshSimple, RenderTexture, Sprite, type Renderer, type Texture } from 'pixi.js'
import type { StrokeRec } from './types'
import type { SpatialIndex } from './spatial'
import type { Camera } from './camera'

/**
 * Champ lointain en tuiles raster (le « secret » des millions de traits) :
 * quand la vue contient trop de traits pour des meshes individuels, on rend
 * des tuiles 512² par niveau de zoom (pyramide façon carte), cuites à la
 * demande avec un budget par frame, cachées en LRU. Les traits y sont rendus
 * en rubans simplifiés — à ces échelles un trait fait quelques pixels.
 */

const TILE_PX = 512
const MAX_TILES = 128
/** Segments (quads) ajoutés à la cuisson par frame (vue globale réactive). */
const BAKE_BUDGET = 8000
/** Traits max par tuile (les plus petits sont déjà filtrés par minWorldSize). */
const MAX_STROKES_PER_TILE = 60000

interface Tile {
  key: string
  level: number
  tx: number
  ty: number
  texture: RenderTexture
  sprite: Sprite
  lastUsed: number
}

interface ColorBatch {
  pos: number[]
  idx: number[]
}

/**
 * Approximation de l'opacité dans les tuiles : couleur pré-mélangée vers le
 * papier. Exact au-dessus du papier, approché au-dessus d'encre — mais la
 * teinte ne SAUTE plus quand la vue bascule meshes ↔ tuiles.
 */
function mixToPaper(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m || alpha >= 1) return hex
  const v = parseInt(m[1]!, 16)
  const mix = (c: number, p: number) => Math.round(c * alpha + p * (1 - alpha))
  const r = mix((v >> 16) & 255, 0xf7)
  const g = mix((v >> 8) & 255, 0xf5)
  const b = mix(v & 255, 0xf0)
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
}

interface BakeJob {
  key: string
  level: number
  tx: number
  ty: number
  ids: number[]
  cursor: number
  byColor: Map<string, ColorBatch>
}

export class TileField {
  readonly layer = new Container()
  /** Vrai quand toutes les tuiles du niveau courant sont cuites et affichées. */
  coverageComplete = true
  private tiles = new Map<string, Tile>()
  private job: BakeJob | null = null
  private clock = 0

  constructor(
    private renderer: Renderer,
    private index: SpatialIndex<StrokeRec>,
    private strokes: StrokeRec[],
    private textureFor: (color: string) => Texture,
  ) {
    this.layer.sortableChildren = true
  }

  private static levelFor(zoom: number): number {
    return Math.max(-48, Math.min(48, Math.ceil(Math.log2(zoom))))
  }

  /** Invalide les tuiles touchées par une bbox monde (nouveau trait). */
  invalidate(wx0: number, wy0: number, wx1: number, wy1: number): void {
    for (const [key, t] of this.tiles) {
      const s = 2 ** t.level
      const w = TILE_PX / s
      if (t.tx * w <= wx1 && (t.tx + 1) * w >= wx0 && t.ty * w <= wy1 && (t.ty + 1) * w >= wy0) {
        this.dropTile(key, t)
      }
    }
    if (this.job) this.job = null // au pire on recuit, c'est rare
  }

  /** Origine flottante déplacée : la grille monde a changé, tout recuit. */
  clear(): void {
    for (const [key, t] of this.tiles) this.dropTile(key, t)
    this.job = null
  }

  private dropTile(key: string, t: Tile): void {
    this.layer.removeChild(t.sprite)
    t.sprite.destroy()
    t.texture.destroy(true)
    this.tiles.delete(key)
  }

  update(camera: Camera, active: boolean, allowBake: boolean): void {
    this.clock++
    this.layer.visible = active
    if (!active) return

    const L = TileField.levelFor(camera.zoom)
    const s = 2 ** L
    const w = TILE_PX / s
    const wx0 = camera.x - camera.viewW / 2 / camera.zoom
    const wy0 = camera.y - camera.viewH / 2 / camera.zoom
    const wx1 = camera.x + camera.viewW / 2 / camera.zoom
    const wy1 = camera.y + camera.viewH / 2 / camera.zoom
    const tx0 = Math.floor(wx0 / w)
    const ty0 = Math.floor(wy0 / w)
    const tx1 = Math.floor(wx1 / w)
    const ty1 = Math.floor(wy1 / w)

    const shown = new Set<string>()
    let bestWanted: { level: number; tx: number; ty: number; d: number } | null = null
    let missing = 0

    if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) <= 64) {
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const key = `${L}:${tx}:${ty}`
          const tile = this.tiles.get(key)
          if (tile) {
            shown.add(key)
            tile.lastUsed = this.clock
            continue
          }
          missing++
          // Ancêtre déjà cuit en attendant (plus flou mais présent).
          for (let up = 1; up <= 2; up++) {
            const ak = `${L - up}:${Math.floor(tx / 2 ** up)}:${Math.floor(ty / 2 ** up)}`
            const anc = this.tiles.get(ak)
            if (anc) {
              shown.add(ak)
              anc.lastUsed = this.clock
              break
            }
          }
          // Candidate à la cuisson, la plus proche du centre d'abord.
          const dcx = (tx + 0.5) * w - camera.x
          const dcy = (ty + 0.5) * w - camera.y
          const d = dcx * dcx + dcy * dcy
          if (!bestWanted || d < bestWanted.d) bestWanted = { level: L, tx, ty, d }
        }
      }
    }
    this.coverageComplete = missing === 0

    // En attendant la cuisson : montrer aussi les tuiles existantes d'autres
    // niveaux qui intersectent la vue (en dézoom, seuls des DESCENDANTS plus
    // fins existent — mieux qu'un écran blanc).
    if (missing > 0) {
      for (const [key, t] of this.tiles) {
        if (shown.has(key)) continue
        // Jamais plus de 2 niveaux d'écart : au-delà, l'agrandissement ×4+
        // produit des fantômes flous (les « traits parasites » de Reda).
        if (Math.abs(t.level - L) > 2) continue
        const ts = 2 ** t.level
        const tw = TILE_PX / ts
        if (t.tx * tw <= wx1 && (t.tx + 1) * tw >= wx0 && t.ty * tw <= wy1 && (t.ty + 1) * tw >= wy0) {
          shown.add(key)
          t.lastUsed = this.clock
        }
      }
    }

    // Affiche/positionne les tuiles retenues, cache les autres.
    for (const [key, t] of this.tiles) {
      const vis = shown.has(key)
      t.sprite.visible = vis
      if (vis) {
        const ts = 2 ** t.level
        const tw = TILE_PX / ts
        const sx = (t.tx * tw - camera.x) * camera.zoom + camera.viewW / 2
        const sy = (t.ty * tw - camera.y) * camera.zoom + camera.viewH / 2
        t.sprite.position.set(sx, sy)
        t.sprite.scale.set(camera.zoom / ts)
      }
    }

    // Cuisson incrémentale (accélérée tant que la couverture est incomplète :
    // c'est la phase où l'utilisateur attend la vue globale).
    if (allowBake) {
      if (!this.job && bestWanted) this.startBake(bestWanted.level, bestWanted.tx, bestWanted.ty)
      if (this.job) this.processBake()
      if (missing > 1) {
        if (this.job) this.processBake()
        if (this.job) this.processBake()
      }
    }

    // Éviction LRU (jamais une tuile affichée).
    if (this.tiles.size > MAX_TILES) {
      let oldest: Tile | null = null
      for (const t of this.tiles.values()) {
        if (t.sprite.visible) continue
        if (!oldest || t.lastUsed < oldest.lastUsed) oldest = t
      }
      if (oldest) this.dropTile(oldest.key, oldest)
    }
  }

  private startBake(level: number, tx: number, ty: number): void {
    const s = 2 ** level
    const w = TILE_PX / s
    let ids: number[] = []
    // Seuil très bas : les traits sub-pixel restent visibles (rendus en un
    // quad chacun) — sinon un dézoom extrême blanchit tout le nuage.
    this.index.query(tx * w, ty * w, (tx + 1) * w, (ty + 1) * w, 0.05 / s, (id) => {
      ids.push(id)
    })
    // Au-delà du plafond : sous-échantillonnage UNIFORME (1 sur N) — jamais
    // de troncature spatiale (leçon : les « escaliers » blancs du quadtree).
    if (ids.length > MAX_STROKES_PER_TILE) {
      const stride = Math.ceil(ids.length / MAX_STROKES_PER_TILE)
      const sampled: number[] = []
      for (let i = 0; i < ids.length; i += stride) sampled.push(ids[i]!)
      ids = sampled
    }
    ids.sort((a, b) => a - b) // ordre de création = ordre d'empilement
    this.job = { key: `${level}:${tx}:${ty}`, level, tx, ty, ids, cursor: 0, byColor: new Map() }
  }

  private processBake(): void {
    const job = this.job!
    const s = 2 ** job.level
    const w = TILE_PX / s
    const ox = job.tx * w
    const oy = job.ty * w
    let budget = BAKE_BUDGET
    while (budget > 0 && job.cursor < job.ids.length) {
      const rec = this.strokes[job.ids[job.cursor]!]!
      job.cursor++
      budget -= this.appendStroke(job, rec, ox, oy, s)
    }
    if (job.cursor >= job.ids.length) this.finishBake(job)
  }

  /** Ruban simplifié en pixels de tuile. Retourne le nombre de quads émis. */
  private appendStroke(job: BakeJob, rec: StrokeRec, ox: number, oy: number, s: number): number {
    const sc = s / rec.drawZoom
    const bx = (rec.originX - ox) * s
    const by = (rec.originY - oy) * s
    const half = Math.max(rec.brush.size * sc, 0.9) / 2
    // clef de lot = couleur résolue (opacité pré-mélangée vers le papier)
    const key = rec.alpha < 1 ? mixToPaper(rec.color, Math.round(rec.alpha * 20) / 20) : rec.color
    let batch = job.byColor.get(key)
    if (!batch) {
      batch = { pos: [], idx: [] }
      job.byColor.set(key, batch)
    }
    const pos = batch.pos
    const idx = batch.idx

    // Trait quasi sub-pixel à cette échelle : un seul quad sur sa bbox —
    // 10× moins de géométrie et le nuage lointain reste dense.
    const appSize = rec.wSize * s
    if (appSize < 2.5) {
      const cx = ((rec.wx0 + rec.wx1) / 2 - ox) * s
      const cy = ((rec.wy0 + rec.wy1) / 2 - oy) * s
      const h = Math.max(appSize, 0.9) / 2
      const v = pos.length / 2
      pos.push(cx - h, cy - h, cx + h, cy - h, cx - h, cy + h, cx + h, cy + h)
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
      return 1
    }

    const pts = rec.points
    const n = pts.length / 3
    let quads = 0
    let px = bx + pts[0]! * sc
    let py = by + pts[1]! * sc
    if (n === 1) {
      const v = pos.length / 2
      pos.push(px - half, py - half, px + half, py - half, px - half, py + half, px + half, py + half)
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
      return 1
    }
    for (let i = 1; i < n; i++) {
      const cx = bx + pts[i * 3]! * sc
      const cy = by + pts[i * 3 + 1]! * sc
      const dx = cx - px
      const dy = cy - py
      const len = Math.hypot(dx, dy)
      if (len > 1e-6) {
        const nx = (-dy / len) * half
        const ny = (dx / len) * half
        // quad étiré d'un demi-rayon aux deux bouts : couvre les joints
        const ex = (dx / len) * half
        const ey = (dy / len) * half
        const v = pos.length / 2
        pos.push(
          px - ex + nx, py - ey + ny,
          px - ex - nx, py - ey - ny,
          cx + ex + nx, cy + ey + ny,
          cx + ex - nx, cy + ey - ny,
        )
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
        quads++
      }
      px = cx
      py = cy
    }
    return Math.max(1, quads)
  }

  private finishBake(job: BakeJob): void {
    this.job = null
    const container = new Container()
    for (const [color, batch] of job.byColor) {
      if (batch.idx.length === 0) continue
      const mesh = new MeshSimple({
        texture: this.textureFor(color),
        vertices: Float32Array.from(batch.pos),
        uvs: new Float32Array(batch.pos.length),
        indices: Uint32Array.from(batch.idx),
      })
      mesh.autoUpdate = false
      container.addChild(mesh)
    }
    const texture = RenderTexture.create({ width: TILE_PX, height: TILE_PX })
    this.renderer.render({ container, target: texture, clear: true })
    container.destroy({ children: true })
    const sprite = new Sprite(texture)
    sprite.visible = false
    sprite.zIndex = job.level // les tuiles fines par-dessus les grossières
    this.layer.addChild(sprite)
    this.tiles.set(job.key, {
      key: job.key,
      level: job.level,
      tx: job.tx,
      ty: job.ty,
      texture,
      sprite,
      lastUsed: this.clock,
    })
  }
}
