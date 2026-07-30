import type { BrushOptions } from './tessellate'
import type { LayerGroup, LayerRec } from './layers'

/**
 * Persistance locale SIMPLE (IndexedDB), entièrement hors du chemin chaud :
 * les traits modifiés sont marqués sales, l'écriture est débouncée (800 ms
 * d'accalmie). Format versionné par enregistrement. La caméra est sauvée à
 * part (meta) pour rouvrir le canvas là où on l'a laissé. Vague 3 : la
 * pile de calques vit dans meta['layers'] et chaque trait porte son
 * layerId (v:2 ; les v:1 chargés vont au calque du bas). v:3 ajoute `order`
 * (moteur-ordre) : l'empilement ne se déduit plus de l'id.
 */

const DB_NAME = 'encre-infinie'
const DB_VERSION = 1

export interface SavedStroke {
  v: 1 | 2 | 3
  id: number
  /**
   * ORDRE D'EMPILEMENT (moteur-ordre, v:3) — absent avant : on retombe alors
   * sur l'`id` ENREGISTRÉ, qui portait l'ordre à lui seul jusqu'ici.
   *
   * Il DOIT être persisté séparément : au chargement les ids sont compactés
   * (leçon n°36) et un `order` re-dérivé du nouvel id perdrait l'empilement
   * d'un document contenant des traits découpés. Et il ne doit surtout PAS
   * être recompacté au chargement — ce serait muter le document, la moitié
   * de la leçon n°36 qui ne s'applique QU'aux ids.
   */
  order?: number
  /** Calque d'appartenance (absent sur les v:1 → calque du bas). */
  layerId?: number
  /**
   * GROUPE DE TRAITS (vague 6, T14) — absent avant, et absent sur l'immense
   * majorité des traits ensuite : un trait non groupé n'écrit pas la clef.
   * Aucun changement de `v` : un champ OPTIONNEL ajouté à un schéma qui en a
   * déjà quatre ne casse aucun lecteur, et un enregistrement v:3 écrit hier se
   * relit à l'identique (leçon n°80 — la relecture est défensive, champ par
   * champ, et un `groupId` invalide est NOMMÉ puis ignoré, jamais fatal).
   */
  groupId?: number
  /** Trait de gomme pixel (absent avant la vague 3B → false). */
  erase?: boolean
  /** Trait tracé sous Alpha Lock (absent avant la 3B.2 → false). */
  alock?: boolean
  ox: number
  oy: number
  drawZoom: number
  brush: BrushOptions
  color: string
  /** Verrou d'ÉPAISSEUR (Thickness Lock). La clef garde son nom d'origine :
   * elle est écrite dans les documents depuis l'étape 5, et la renommer les
   * ferait tous rouvrir sans leur verrou. En mémoire le champ s'appelle
   * `thicknessLocked` depuis la T15 (collision de vocabulaire) — la traduction
   * se fait aux deux frontières, snapshot et relecture. */
  locked: boolean
  /** Verrou d'OBJET (T15) — absent avant, et absent tant qu'il vaut faux. */
  objLock?: boolean
  alpha: number
  deleted: boolean
  /** triplets x, y, pression (px de dessin, relatifs au premier point). */
  points: Float32Array
}

export interface SavedCamera {
  x: number
  y: number
  zoom: number
}

/** Fond de canvas (3B.2) — meta 'background'. */
export interface SavedBackground {
  color: string
  visible: boolean
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('strokes')) db.createObjectStore('strokes', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error as Error)
  })
}

export class Persistence {
  private db: IDBDatabase | null = null
  private dirty = new Set<number>()
  private cameraDirty: SavedCamera | null = null
  private layersDirty: LayerRec[] | null = null
  private groupsDirty: LayerGroup[] | null = null
  private backgroundDirty: SavedBackground | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  /** Désactivée en mode semis (?seed=) : canvas de test, pas de sauvegarde. */
  enabled = true

  constructor(private snapshot: (id: number) => SavedStroke | null) {}

  async init(): Promise<{
    strokes: SavedStroke[]
    camera: SavedCamera | null
    layers: LayerRec[] | null
    groups: LayerGroup[] | null
    background: SavedBackground | null
  }> {
    this.db = await openDb()
    const db = this.db
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['strokes', 'meta'], 'readwrite')
      const out: SavedStroke[] = []
      const purge: number[] = []
      const store = tx.objectStore('strokes')
      store.openCursor().onsuccess = (ev) => {
        const cur = (ev.target as IDBRequest<IDBCursorWithValue>).result
        if (cur) {
          const rec = cur.value as SavedStroke
          if (rec.deleted) purge.push(rec.id)
          else out.push(rec)
          cur.continue()
        }
      }
      const camReq = tx.objectStore('meta').get('camera')
      const layersReq = tx.objectStore('meta').get('layers')
      const groupsReq = tx.objectStore('meta').get('groups')
      const bgReq = tx.objectStore('meta').get('background')
      tx.oncomplete = () => {
        // Purge des traits effacés (l'undo ne survit pas à la session).
        if (purge.length > 0) {
          const tx2 = db.transaction('strokes', 'readwrite')
          for (const id of purge) tx2.objectStore('strokes').delete(id)
        }
        // Tri par ORDRE d'empilement, pas par id (moteur-ordre) : l'ordre
        // d'itération ici FIXE les nouveaux ids, et on veut que les ids
        // compactés suivent la pile. Sur un document sans découpe c'est
        // rigoureusement le même tri (`order` absent → l'id enregistré), donc
        // bit-identique ; sur un document découpé, trier par id donnerait des
        // ids dont l'ordre contredit l'empilement — un piège dormant pour
        // toute lecture qui croirait encore les deux alignés.
        out.sort((a, b) => (a.order ?? a.id) - (b.order ?? b.id) || a.id - b.id)
        resolve({
          strokes: out,
          camera: (camReq.result as SavedCamera | undefined) ?? null,
          layers: (layersReq.result as LayerRec[] | undefined) ?? null,
          groups: (groupsReq.result as LayerGroup[] | undefined) ?? null,
          background: (bgReq.result as SavedBackground | undefined) ?? null,
        })
      }
      tx.onerror = () => reject(tx.error as Error)
    })
  }

  markDirty(id: number): void {
    if (!this.enabled) return
    this.dirty.add(id)
    this.schedule()
  }

  /** Marque SANS reprogrammer l'écriture — pour les lots (déplacement d'une
   * sélection) : appeler `schedulePending()` une seule fois après la boucle.
   * Sinon c'est un clearTimeout+setTimeout par trait ET par frame, soit des
   * centaines de milliers d'opérations de timer par seconde sur une grosse
   * sélection glissée. */
  markDirtyQuiet(id: number): void {
    if (!this.enabled) return
    this.dirty.add(id)
  }

  schedulePending(): void {
    if (!this.enabled) return
    this.schedule()
  }

  markCamera(cam: SavedCamera): void {
    if (!this.enabled) return
    this.cameraDirty = cam
    this.schedule()
  }

  /** Pile de calques (ordonnée bas → haut) — copie défensive. */
  markLayers(layers: readonly LayerRec[]): void {
    if (!this.enabled) return
    this.layersDirty = layers.map((l) => ({ ...l }))
    this.schedule()
  }

  /** Groupes de calques (3D) — copie défensive, meta 'groups'. */
  markGroups(groups: LayerGroup[]): void {
    if (!this.enabled) return
    this.groupsDirty = groups.map((g) => ({ ...g }))
    this.schedule()
  }

  /** Fond de canvas — copie défensive. */
  markBackground(bg: SavedBackground): void {
    if (!this.enabled) return
    this.backgroundDirty = { ...bg }
    this.schedule()
  }

  /**
   * Ré-aligne la base sur les ids de session après renumérotation. Au
   * chargement, les traits sont re-numérotés 0..N-1 alors que la base garde
   * les anciens ids ÉPARS (trous laissés par les purges) : sans compaction,
   * le prochain trait dessiné prend l'id N et son écriture ÉCRASE
   * silencieusement l'ancien enregistrement qui occupait cette clef —
   * perte de données réelle (leçon n°36). Une seule transaction : tout est
   * réécrit sous les nouveaux ids, puis les anciennes clefs ≥ N supprimées.
   */
  compact(count: number, oldIds: number[]): void {
    if (!this.db || !this.enabled) return
    const tx = this.db.transaction('strokes', 'readwrite')
    const store = tx.objectStore('strokes')
    for (let i = 0; i < count; i++) {
      const snap = this.snapshot(i)
      if (snap) store.put(snap)
    }
    for (const id of oldIds) {
      if (id >= count) store.delete(id)
    }
  }

  private schedule(): void {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      this.flush()
    }, 800)
  }

  private flush(): void {
    if (
      !this.db ||
      (!this.dirty.size &&
        !this.cameraDirty &&
        !this.layersDirty &&
        !this.groupsDirty &&
        !this.backgroundDirty)
    )
      return
    const tx = this.db.transaction(['strokes', 'meta'], 'readwrite')
    const store = tx.objectStore('strokes')
    for (const id of this.dirty) {
      const snap = this.snapshot(id)
      if (snap) store.put(snap)
    }
    this.dirty.clear()
    if (this.cameraDirty) {
      tx.objectStore('meta').put(this.cameraDirty, 'camera')
      this.cameraDirty = null
    }
    if (this.layersDirty) {
      tx.objectStore('meta').put(this.layersDirty, 'layers')
      this.layersDirty = null
    }
    if (this.groupsDirty) {
      tx.objectStore('meta').put(this.groupsDirty, 'groups')
      this.groupsDirty = null
    }
    if (this.backgroundDirty) {
      tx.objectStore('meta').put(this.backgroundDirty, 'background')
      this.backgroundDirty = null
    }
  }
}
