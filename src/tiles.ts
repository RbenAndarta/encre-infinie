import { Container, Graphics, MeshSimple, RenderTexture, Sprite, Texture, type Renderer, type Shader } from 'pixi.js'
import { grainMeshEncre, grainMeshRepereEchelle, grainMeshShader } from './grain'
import type { StrokeRec } from './types'
import type { SpatialIndex, SpatialCursor } from './spatial'
import type { Camera } from './camera'
import { sortIdsByLayerThenOrder } from './order'

/**
 * Champ lointain en tuiles raster (le « secret » des millions de traits) :
 * quand la vue contient trop de traits pour des meshes individuels, on rend
 * des tuiles 512² par niveau de zoom (pyramide façon carte), cuites à la
 * demande avec un budget par frame, cachées en LRU. Les traits y sont rendus
 * en rubans simplifiés — à ces échelles un trait fait quelques pixels.
 *
 * Tranche D (continuum de LOD, docs/moteur-millions.md §2.6) : les tuiles
 * sont OPAQUES (fond papier) et servent de base raster sous les chunks
 * vectoriels. Toute tuile manquante est couverte par sa relève HIÉRARCHIQUE
 * (ancêtre le plus proche, descendants directs) — jamais par une tuile
 * arbitraire — et toute apparition/retrait est FONDUE. Une zone froide se
 * charge donc comme une mise au point (net remplace flou), sans flash.
 */

const TILE_PX = 512
const MAX_TILES = 128
/**
 * Suréchantillonnage Retina : le niveau de la pyramide est décalé pour
 * qu'un texel de tuile ≈ un pixel MACHINE (et plus un pixel CSS) — sans ça,
 * la base raster est floue/crénelée ×2 sur l'écran cible.
 */
const TILE_OVERSAMPLE = Math.min(2, Math.max(1, Math.round(globalThis.devicePixelRatio || 1)))
/** Segments (quads) ajoutés à la cuisson par frame (vue globale réactive). */
const BAKE_BUDGET = 8000
/** Items de quadtree visités par frame pendant la phase de collecte. */
const COLLECT_BUDGET = 30000
/** Traits max par tuile (les plus petits sont déjà filtrés par minWorldSize). */
const MAX_STROKES_PER_TILE = 60000
/**
 * Relève par ANCÊTRE bornée à 2 niveaux (×4) : au-delà, la tuile agrandie
 * (sous-échantillonnée + compensée en largeur) montre des traits qui
 * n'existent pas à cette échelle — les « traits parasites » de Reda.
 * Mieux vaut le papier + l'émergence des chunks (validée) qu'un mensonge.
 */
const MAX_ANCESTOR_LEVELS = 2
/**
 * Relève par DESCENDANTS jusqu'à 8 niveaux : contenu réel PLUS fin que la
 * vue (jamais de fantôme), en patchwork pendant la cuisson du dézoom.
 */
const MAX_DESCENDANT_LEVELS = 8
/** Fondus des tuiles — jamais d'apparition/retrait binaire. */
const FADE_IN_MS = 150
const FADE_OUT_MS = 220

interface Tile {
  key: string
  level: number
  tx: number
  ty: number
  texture: RenderTexture
  sprite: Sprite
  lastUsed: number
  /** Opacité courante du fondu (0 → 1 voulu, → 0 retiré). */
  alpha: number
}

/** Lot de géométrie par couleur : typed arrays à croissance ×2 — jamais de
 * number[] géant ni de conversion massive en fin de cuisson (pointes GC). */
interface ColorBatch {
  pos: Float32Array
  posN: number
  idx: Uint32Array
  idxN: number
  /** GRAIN (8.9) : l'intensité de la brosse dont ce lot est fait. Elle entre
   * dans la CLEF du lot, parce qu'elle change la texture : sans elle, un trait
   * grainé et un trait lisse de même couleur atterriraient dans le même mesh et
   * le second hériterait de la matière du premier. */
  grain: number
}

function ensureBatch(b: ColorBatch, quads: number): void {
  const needPos = b.posN + quads * 8
  if (needPos > b.pos.length) {
    let cap = b.pos.length
    while (cap < needPos) cap *= 2
    const np = new Float32Array(cap)
    np.set(b.pos.subarray(0, b.posN))
    b.pos = np
  }
  const needIdx = b.idxN + quads * 6
  if (needIdx > b.idx.length) {
    let cap = b.idx.length
    while (cap < needIdx) cap *= 2
    const ni = new Uint32Array(cap)
    ni.set(b.idx.subarray(0, b.idxN))
    b.idx = ni
  }
}

function pushQuad(
  b: ColorBatch,
  x0: number, y0: number, x1: number, y1: number,
  x2: number, y2: number, x3: number, y3: number,
): void {
  const v = b.posN / 2
  const p = b.pos
  let n = b.posN
  p[n++] = x0; p[n++] = y0
  p[n++] = x1; p[n++] = y1
  p[n++] = x2; p[n++] = y2
  p[n++] = x3; p[n++] = y3
  b.posN = n
  const idx = b.idx
  let m = b.idxN
  idx[m++] = v; idx[m++] = v + 1; idx[m++] = v + 2
  idx[m++] = v + 1; idx[m++] = v + 3; idx[m++] = v + 2
  b.idxN = m
}

/**
 * Approximation de l'opacité dans les tuiles : couleur pré-mélangée vers le
 * FOND de canvas (papier par défaut). Exact au-dessus du fond, approché
 * au-dessus d'encre — mais la teinte ne SAUTE plus quand la vue bascule
 * meshes ↔ tuiles. `bg` = fond en entier 0xrrggbb.
 */
function mixToBg(hex: string, alpha: number, bg: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m || alpha >= 1) return hex
  const v = parseInt(m[1]!, 16)
  const mix = (c: number, p: number) => Math.round(c * alpha + p * (1 - alpha))
  const r = mix((v >> 16) & 255, (bg >> 16) & 255)
  const g = mix((v >> 8) & 255, (bg >> 8) & 255)
  const b = mix(v & 255, bg & 255)
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
}

interface BakeJob {
  key: string
  level: number
  tx: number
  ty: number
  /** Phase 1 : collecte incrémentale des ids (curseur quadtree résumable) —
   * jamais une pointe de ~100 ms sur un nuage d'un million de traits. */
  collect: SpatialCursor | null
  ids: number[]
  cursor: number
  byColor: Map<string, ColorBatch>
  /** Compensation de largeur (√stride) quand la tuile est sous-échantillonnée :
   * la masse d'encre perçue reste constante d'un niveau à l'autre. */
  widthBoost: number
  /** Phase 3 : rendu INCRÉMENTAL — un lot de couleur par frame vers la
   * texture (clear:false), sinon le rendu final d'un coup coûte 20-45 ms. */
  texture: RenderTexture | null
  renderQueue: Array<[string, ColorBatch]> | null
}

export class TileField {
  readonly layer = new Container()
  /** Vrai quand toutes les tuiles du niveau courant sont cuites et affichées. */
  coverageComplete = true
  /**
   * Tuiles CUITES depuis le chargement (vague 9, T1). Jumeau de
   * `Persistence.traitsEcrits`, et pour la même question : « une structure a-t-
   * elle MÉMORISÉ une couleur depuis cet instant ? » Une tuile fige la couleur
   * qu'elle a lue au moment de sa cuisson ; un aperçu d'ajustement, qui promet
   * de ne toucher ni au disque ni aux tuiles, doit pouvoir constater qu'une
   * cuisson est tombée pendant qu'il vivait — sinon l'annulation laisserait
   * dans le champ lointain des couleurs que le document n'a plus.
   *
   * Un compteur et non un journal : on teste l'EFFET, pas les causes.
   */
  cuissons = 0
  private tiles = new Map<string, Tile>()
  private job: BakeJob | null = null
  private clock = 0

  constructor(
    private renderer: Renderer,
    private index: SpatialIndex<StrokeRec>,
    private strokes: StrokeRec[],
    /** `#rrggbb` → teinte `0xrrggbb` (`teinteDe`, main.ts) : un lot de couleur
     * se peint en TEINTE sur `Texture.WHITE`, jamais sur une texture par couleur
     * (constat A30 — une IOSurface par texture de canvas, 16 384 au plus). */
    private teinteFor: (color: string) => number,
    /** Vague 3 : les tuiles cuisent le document À PLAT — ordre (calque,
     * id), calques masqués sautés, opacité de calque pré-mélangée. Les
     * blend modes sont approximés en Normal dans le champ lointain
     * (documenté, docs/vague3-calques.md §1.7). */
    private layerInfo: { order(layerId: number): number; alpha(layerId: number): number },
  ) {
    this.layer.sortableChildren = true
  }

  /** Lié une fois pour toutes : le tri d'empilement le reçoit à chaque cuisson
   * de tuile, on ne veut pas d'une closure neuve par cuisson. */
  private layerOrderOf = (layerId: number): number => this.layerInfo.order(layerId)

  /** Fond de canvas des tuiles (3B.2) : les cuissons futures l'utilisent —
   * l'appelant fait `clear()` pour recuire l'existant. Un fond MASQUÉ garde
   * sa couleur dans le champ lointain (approximation documentée : pas de
   * damier raster à cette échelle). */
  private bgHex = '#f7f5f0'
  private bgInt = 0xf7f5f0
  setBackground(hex: string): void {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
    if (!m) return
    this.bgHex = '#' + m[1]!.toLowerCase()
    this.bgInt = parseInt(m[1]!, 16)
  }

  private static levelFor(zoom: number): number {
    return Math.max(-48, Math.min(48, Math.ceil(Math.log2(zoom * TILE_OVERSAMPLE))))
  }

  /**
   * COMPTEUR D'INVALIDATIONS — la sonde qui compte, elle, à tous les coups.
   *
   * `jobsAbandonnes` ne monte que si une cuisson était EN VOL au moment de
   * l'appel : à vue claire il reste à zéro, et un instrument qui répond zéro
   * quel que soit le défaut ne mesure rien. Celui-ci compte les APPELS, c'est-
   * à-dire exactement la grandeur en cause — un par trait ou un par pas.
   */
  invalidations = 0

  /** Invalide les tuiles touchées par une bbox monde (nouveau trait). */
  invalidate(wx0: number, wy0: number, wx1: number, wy1: number): void {
    this.invalidations++
    for (const [key, t] of this.tiles) {
      const s = 2 ** t.level
      const w = TILE_PX / s
      if (t.tx * w <= wx1 && (t.tx + 1) * w >= wx0 && t.ty * w <= wy1 && (t.ty + 1) * w >= wy0) {
        this.dropTile(key, t)
      }
    }
    this.abandonJob() // au pire on recuit, c'est rare
  }

  /** Origine flottante déplacée : la grille monde a changé, tout recuit. */
  clear(): void {
    for (const [key, t] of this.tiles) this.dropTile(key, t)
    this.abandonJob()
  }

  /**
   * COMPTEUR DE CUISSONS TUÉES — une sonde, lue par le banc de la façade.
   *
   * Il existe parce que le défaut qu'il mesure est INVISIBLE autrement :
   * `invalidate` abandonne le job en cours, donc un appel par trait sur un lot
   * découpé relance puis retue la cuisson à chaque frame et aucune tuile ne
   * finit — sans erreur, sans frame perdue, juste une zone qui reste vide.
   * Une règle non comptée n'est qu'une intention (leçon n°104).
   */
  jobsAbandonnes = 0

  /** Abandonne le job de cuisson en libérant sa texture éventuelle. */
  private abandonJob(): void {
    if (!this.job) return
    this.jobsAbandonnes++
    this.job.texture?.destroy(true)
    this.job = null
  }

  private dropTile(key: string, t: Tile): void {
    this.layer.removeChild(t.sprite)
    t.sprite.destroy()
    t.texture.destroy(true)
    this.tiles.delete(key)
  }

  /** `allowAncestors` : la relève par ancêtre agrandi n'est légitime qu'en
   * mode dense — près de la frontière, ses traits sub-pixel cuits en
   * mini-carrés (plancher 0,9 px) agrandis ×2-4 deviennent de petits traits
   * fantômes qui s'évanouissent au fondu (retour Reda, zoom à froid). */
  update(camera: Camera, active: boolean, allowAncestors: boolean, allowBake: boolean, dtMs: number): void {
    this.clock++

    // --- sélection : les tuiles qui participent au continuum cette frame ---
    const wanted = new Set<string>()
    let bestWanted: { level: number; tx: number; ty: number; d: number } | null = null
    let absent = 0 // tuiles du niveau courant jamais cuites (candidates)
    let notReady = 0 // absentes OU pas finies d'apparaître (fondu en cours)

    if (active) {
      const L = TileField.levelFor(camera.zoom)
      const s = 2 ** L
      const w = TILE_PX / s
      // Le rectangle MONDE de la vue vient de la caméra (T22) : sous rotation,
      // c'est l'AABB du quad, donc plus de tuiles demandées aux coins — la
      // grille qui suit ne change pas d'une ligne, elle en couvre juste plus.
      const [wx0, wy0, wx1, wy1] = camera.viewWorldBounds()
      const tx0 = Math.floor(wx0 / w)
      const ty0 = Math.floor(wy0 / w)
      const tx1 = Math.floor(wx1 / w)
      const ty1 = Math.floor(wy1 / w)

      // Relève hiérarchique : l'ancêtre CUIT le plus proche (flou mais
      // stable). Remplace l'ancien scan « toute tuile qui intersecte la
      // vue », dont la sélection instable faisait surgir/disparaître des
      // fantômes (les « traits parasites » de Reda).
      const wantAncestor = (tx: number, ty: number): void => {
        if (!allowAncestors) return
        for (let up = 1; up <= MAX_ANCESTOR_LEVELS; up++) {
          const k = 2 ** up
          const ak = `${L - up}:${Math.floor(tx / k)}:${Math.floor(ty / k)}`
          const anc = this.tiles.get(ak)
          if (anc) {
            wanted.add(ak)
            anc.lastUsed = this.clock
            return
          }
        }
      }

      if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) <= 120) {
        const missing = new Set<string>()
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const key = `${L}:${tx}:${ty}`
            const tile = this.tiles.get(key)
            if (tile) {
              wanted.add(key)
              tile.lastUsed = this.clock
              if (tile.alpha < 1) {
                // apparition en cours : garder l'ancêtre dessous → fondu croisé
                notReady++
                wantAncestor(tx, ty)
              }
              continue
            }
            absent++
            notReady++
            missing.add(`${tx}:${ty}`)
            wantAncestor(tx, ty)
            // Candidate à la cuisson, la plus proche du centre d'abord.
            const dcx = (tx + 0.5) * w - camera.x
            const dcy = (ty + 0.5) * w - camera.y
            const d = dcx * dcx + dcy * dcy
            if (!bestWanted || d < bestWanted.d) bestWanted = { level: L, tx, ty, d }
          }
        }
        // Dézoom : les DESCENDANTS directs d'une tuile manquante (ce qu'on
        // voyait il y a un instant) restent en patchwork sur leur ancêtre.
        if (missing.size > 0) {
          for (const [key, t] of this.tiles) {
            const dl = t.level - L
            if (dl <= 0 || dl > MAX_DESCENDANT_LEVELS || wanted.has(key)) continue
            const k = 2 ** dl
            if (missing.has(`${Math.floor(t.tx / k)}:${Math.floor(t.ty / k)}`)) {
              wanted.add(key)
              t.lastUsed = this.clock
            }
          }
        }
        this.coverageComplete = notReady === 0
      } else {
        // Grille trop vaste (fenêtre géante) : pas de tuilage possible — le
        // signaler comme couverture incomplète garde les chunks affichés au
        // lieu d'un écran vide.
        this.coverageComplete = false
      }

      // Cuisson incrémentale (accélérée tant que des tuiles manquent :
      // c'est la phase où l'utilisateur attend la couverture) — bornée par
      // un budget TEMPS : jamais de saccade imputable à la cuisson.
      if (allowBake) {
        // Un zoom rapide traverse plusieurs niveaux : abandonner le job d'un
        // niveau périmé, sinon les cuissons obsolètes se sérialisent et
        // affament le niveau courant (couverture qui « n'arrive jamais »).
        if (this.job && this.job.level !== L) this.abandonJob()
        if (!this.job && bestWanted) this.startBake(bestWanted.level, bestWanted.tx, bestWanted.ty)
        const t0 = performance.now()
        if (this.job) this.processBake()
        while (this.job && absent > 1 && performance.now() - t0 < 3) this.processBake()
      }
    }

    // --- fondus + placement : le continuum remplace la bascule binaire ---
    for (const [key, t] of this.tiles) {
      const target = wanted.has(key) ? 1 : 0
      if (t.alpha < target) t.alpha = Math.min(1, t.alpha + dtMs / FADE_IN_MS)
      else if (t.alpha > target) t.alpha = Math.max(0, t.alpha - dtMs / FADE_OUT_MS)
      t.sprite.alpha = t.alpha
      const vis = t.alpha > 0
      t.sprite.visible = vis
      if (vis) {
        const ts = 2 ** t.level
        const tw = TILE_PX / ts
        // Le sprite est ancré à son coin haut-gauche MONDE : sa rotation propre
        // pivote donc autour du point qu'on vient de placer, et la tuile se
        // pose exactement sur l'encre qu'elle remplace (T22).
        const sx = camera.worldToScreenX(t.tx * tw, t.ty * tw)
        const sy = camera.worldToScreenY(t.tx * tw, t.ty * tw)
        t.sprite.position.set(sx, sy)
        t.sprite.scale.set(camera.zoom / ts)
        t.sprite.rotation = camera.angle
      }
    }

    // Éviction LRU (jamais une tuile encore visible, même en fondu).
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
    // Seuil très bas : les traits sub-pixel restent visibles (rendus en un
    // quad chacun) — sinon un dézoom extrême blanchit tout le nuage.
    this.job = {
      key: `${level}:${tx}:${ty}`,
      level,
      tx,
      ty,
      collect: this.index.queryStart(tx * w, ty * w, (tx + 1) * w, (ty + 1) * w, 0.05 / s),
      ids: [],
      cursor: 0,
      byColor: new Map(),
      widthBoost: 1,
      texture: null,
      renderQueue: null,
    }
  }

  private processBake(): void {
    const job = this.job!
    // Phase 1 : collecte incrémentale (budgétée) puis échantillonnage + tri.
    if (job.collect) {
      const ids = job.ids
      if (!this.index.queryStep(job.collect, COLLECT_BUDGET, (id) => ids.push(id))) return
      job.collect = null
      // Au-delà du plafond : sous-échantillonnage UNIFORME (1 sur N) — jamais
      // de troncature spatiale (leçon : les « escaliers » blancs du quadtree).
      if (ids.length > MAX_STROKES_PER_TILE) {
        const stride = Math.ceil(ids.length / MAX_STROKES_PER_TILE)
        const sampled: number[] = []
        for (let i = 0; i < ids.length; i += stride) sampled.push(ids[i]!)
        job.ids = sampled
        // 1 trait sur N dessiné → chaque trait ×√N plus large : la densité
        // d'encre perçue ne saute plus d'un niveau de la pyramide à l'autre.
        job.widthBoost = Math.sqrt(stride)
      }
      // Ordre d'empilement À PLAT : d'abord le calque (bas → haut), puis
      // l'`order` du trait — l'empilement inter-calques prime.
      // MOTEUR-ORDRE (Temps 2) : l'`id` n'est PLUS la clé de tri (il le restait
      // en Temps 1, bit-identique tant que `order === id`) — un morceau découpé
      // porte un `order` fractionnaire hérité du parent et un `id` neuf, donc
      // trier par id le mé-ordonnerait en champ lointain. Tri par base sur
      // permutation d'indices (src/order.ts) : pas de comparateur (~1 M
      // d'appels sur une tuile dense), pas d'allocation. Coût vs le tri natif
      // entier qu'il remplace : au pire +5 µs sur une tuile quasi vide (0,17 %
      // du budget de cuisson), gain net dès n ≈ 500, ×2,2 à 60 000. Tableau
      // complet et protocole dans src/order.ts.
      sortIdsByLayerThenOrder(job.ids, this.strokes, this.layerOrderOf)
      return // le tri suffit pour cette passe — les quads attendront la suivante
    }
    // Phase 3 : rendu incrémental — un lot de couleur par appel.
    if (job.renderQueue) {
      const next = job.renderQueue.shift()
      if (next) {
        const [cle, batch] = next
        if (batch.idxN > 0) {
          /**
           * GRAIN dans le champ LOINTAIN (8.9) — troisième et dernier chemin
           * `MeshSimple`, et le plus important à ne pas oublier : `farMode` se
           * décide sur la DENSITÉ, pas sur le zoom (`MAX_MOUNTED`), si bien
           * qu'un document chargé bascule en tuiles à un zoom où le grain est
           * parfaitement visible. L'omettre y ferait redevenir l'encre lisse
           * quand la vue bascule — c'est la leçon n°14 (« tout mode de rendu
           * doit produire la MÊME couleur perçue »), et la n°31 juste à côté.
           *
           * Les sommets du lot sont en px de TUILE : le passage au monde est
           * l'homothétie `local / s + origine`, connue pour toute la tuile. Une
           * MATRICE par lot, écrite ici, et rien du tout par sommet.
           */
          const mesh = new MeshSimple({
            texture: Texture.WHITE,
            vertices: batch.pos.subarray(0, batch.posN),
            uvs: new Float32Array(batch.posN),
            indices: batch.idx.subarray(0, batch.idxN),
          })
          let sh: Shader | null = null
          /**
           * LA COULEUR DU LOT EST SA TEINTE (A30). Le mesh est la RACINE de la
           * passe, et une propriété de racine peut être ignorée (leçon n°38 :
           * le `blendMode`) — pas la teinte : `RenderGroupSystem.render` passe
           * `worldColorAlpha` de la racine (sa `localColor`, donc `tint`) en
           * `uWorldColorAlpha`, que le pipe Mesh ET le batcher multiplient
           * (lu au source de Pixi 8.19, puis mesuré au pixel contre l'ancienne
           * texture unie par `banc:peinture-dense`). Un lot GRAINÉ garde la
           * teinte blanche : son shader porte la couleur en uniforme et
           * multiplie lui aussi par `uWorldColorAlpha`. (Même test `> 0` que
           * la clef du lot : sans grain, la clef EST la couleur.)
           */
          if (batch.grain > 0) {
            const sT = 2 ** job.level
            const wT = TILE_PX / sT
            sh = grainMeshShader()
            grainMeshRepereEchelle(sh, 1 / sT, job.tx * wT, job.ty * wT)
            grainMeshEncre(sh, cle.slice(0, cle.indexOf('|')), batch.grain)
            ;(mesh as unknown as { shader: Shader | null }).shader = sh
          } else mesh.tint = this.teinteFor(cle)
          mesh.autoUpdate = false
          this.renderer.render({ container: mesh, target: job.texture!, clear: false })
          mesh.destroy()
          // Le shader meurt AVEC son mesh : son `BindGroup` a posé deux
          // écouteurs sur la texture de grain PARTAGÉE, et une tuile en cuit un
          // lot par couleur, à chaque recuisson (cf. `detruireMeshGrain` dans
          // main.ts, même règle).
          sh?.destroy()
        }
      }
      if (job.renderQueue.length === 0) this.finishBake(job)
      return
    }
    // Phase 2 : génération des quads, budgétée.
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
    if (job.cursor >= job.ids.length) {
      // fond OPAQUE tout de suite (la pyramide se recouvre proprement,
      // sans fantômes par transparence), puis un lot de couleur par frame
      job.texture = RenderTexture.create({ width: TILE_PX, height: TILE_PX })
      const bg = new Graphics().rect(0, 0, TILE_PX, TILE_PX).fill(this.bgInt)
      this.renderer.render({ container: bg, target: job.texture, clear: true })
      bg.destroy()
      job.renderQueue = [...job.byColor]
    }
  }

  /** Ruban simplifié en pixels de tuile. Retourne le nombre de quads émis. */
  private appendStroke(job: BakeJob, rec: StrokeRec, ox: number, oy: number, s: number): number {
    // Parent d'une découpe EN ATTENTE : il a quitté le champ de chunks et son
    // rendu est assuré par ses meshes d'aperçu (tronçons pris atténués). Le
    // cuire ENTIER le repeindrait à pleine couleur SOUS son propre aperçu —
    // en champ lointain, la sélection ne se verrait plus (pendant exact de la
    // leçon n°45). Même règle que `deleted`, que l'index spatial exclut déjà.
    if (rec.previewSplit) return 0
    // calque masqué : le trait n'existe pas dans le champ lointain
    const layerAlpha = this.layerInfo.alpha(rec.layerId)
    if (layerAlpha <= 0) return 0
    const sc = s / rec.drawZoom
    const bx = (rec.originX - ox) * s
    const by = (rec.originY - oy) * s
    const half = (Math.max(rec.brush.size * sc, 0.9) / 2) * job.widthBoost
    // clef de lot = couleur résolue (opacité trait × calque pré-mélangée
    // vers le fond). Gomme pixel : ruban couleur du FOND (approximation à
    // plat du champ lointain — cohérente avec les blends approximés Normal).
    const eff = rec.alpha * layerAlpha
    const couleur = rec.erase
      ? this.bgHex
      : eff < 1
        ? mixToBg(rec.color, Math.round(eff * 20) / 20, this.bgInt)
        : rec.color
    // La gomme n'est jamais grainée (sa géométrie sculpte la profondeur).
    const grain = rec.erase ? 0 : (rec.brush.grain ?? 0)
    const key = grain > 0 ? `${couleur}|${grain}` : couleur
    let batch = job.byColor.get(key)
    if (!batch) {
      batch = { pos: new Float32Array(1 << 12), posN: 0, idx: new Uint32Array(1 << 12), idxN: 0, grain }
      job.byColor.set(key, batch)
    }

    // Trait quasi sub-pixel à cette échelle : un seul quad sur sa bbox —
    // 10× moins de géométrie et le nuage lointain reste dense.
    const appSize = rec.wSize * s
    if (appSize < 2.5) {
      const cx = ((rec.wx0 + rec.wx1) / 2 - ox) * s
      const cy = ((rec.wy0 + rec.wy1) / 2 - oy) * s
      const h = (Math.max(appSize, 0.9) / 2) * job.widthBoost
      ensureBatch(batch, 1)
      pushQuad(batch, cx - h, cy - h, cx + h, cy - h, cx - h, cy + h, cx + h, cy + h)
      return 1
    }

    const pts = rec.points
    const n = pts.length / 3
    let quads = 0
    let px = bx + pts[0]! * sc
    let py = by + pts[1]! * sc
    if (n === 1) {
      ensureBatch(batch, 1)
      pushQuad(batch, px - half, py - half, px + half, py - half, px - half, py + half, px + half, py + half)
      return 1
    }
    ensureBatch(batch, n - 1)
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
        pushQuad(
          batch,
          px - ex + nx, py - ey + ny,
          px - ex - nx, py - ey - ny,
          cx + ex + nx, cy + ey + ny,
          cx + ex - nx, cy + ey - ny,
        )
        quads++
      }
      px = cx
      py = cy
    }
    return Math.max(1, quads)
  }

  /** Phase finale : la texture est complète, on l'installe dans la pyramide. */
  private finishBake(job: BakeJob): void {
    this.job = null
    this.cuissons++
    const texture = job.texture!
    const sprite = new Sprite(texture)
    sprite.visible = false
    sprite.alpha = 0 // naît invisible : le fondu d'apparition fait le reste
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
      alpha: 0,
    })
  }
}
