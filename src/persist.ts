import type { BrushOptions } from './tessellate'

/**
 * Persistance locale SIMPLE (IndexedDB), entièrement hors du chemin chaud :
 * les traits modifiés sont marqués sales, l'écriture est débouncée (800 ms
 * d'accalmie). Format versionné par enregistrement. La caméra est sauvée à
 * part (meta) pour rouvrir le canvas là où on l'a laissé.
 */

const DB_NAME = 'encre-infinie'
const DB_VERSION = 1

export interface SavedStroke {
  v: 1
  id: number
  ox: number
  oy: number
  drawZoom: number
  brush: BrushOptions
  color: string
  locked: boolean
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
  private timer: ReturnType<typeof setTimeout> | null = null
  /** Désactivée en mode semis (?seed=) : canvas de test, pas de sauvegarde. */
  enabled = true

  constructor(private snapshot: (id: number) => SavedStroke | null) {}

  async init(): Promise<{ strokes: SavedStroke[]; camera: SavedCamera | null }> {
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
      tx.oncomplete = () => {
        // Purge des traits effacés (l'undo ne survit pas à la session).
        if (purge.length > 0) {
          const tx2 = db.transaction('strokes', 'readwrite')
          for (const id of purge) tx2.objectStore('strokes').delete(id)
        }
        out.sort((a, b) => a.id - b.id)
        resolve({ strokes: out, camera: (camReq.result as SavedCamera | undefined) ?? null })
      }
      tx.onerror = () => reject(tx.error as Error)
    })
  }

  markDirty(id: number): void {
    if (!this.enabled) return
    this.dirty.add(id)
    this.schedule()
  }

  markCamera(cam: SavedCamera): void {
    if (!this.enabled) return
    this.cameraDirty = cam
    this.schedule()
  }

  private schedule(): void {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      this.flush()
    }, 800)
  }

  private flush(): void {
    if (!this.db || (!this.dirty.size && !this.cameraDirty)) return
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
  }
}
