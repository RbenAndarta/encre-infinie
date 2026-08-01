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
 *
 * VAGUE 7, T4 — MULTI-DOCUMENT. Le schéma ne bouge PAS d'un octet : c'est la
 * BASE qui se dédouble (une base IndexedDB par document, décision D du plan).
 * Cette classe apprend donc trois choses, et rien d'autre : ouvrir une base
 * NOMMÉE, vider sa file débouncée à la demande (`flushNow`), et se fermer
 * (`close`). Le document actuel garde `BASE_DEFAUT` — il est adopté tel quel,
 * aucun de ses enregistrements n'est réécrit (leçon n°36 : une réécriture d'ids
 * en masse a déjà coûté un trait à Reda, et ici il n'y a aucune raison d'en
 * payer une).
 */

/** La base du document HISTORIQUE. La Galerie l'adopte telle quelle comme
 * document n°1 : ce nom est donc une donnée du format, pas un détail. */
export const BASE_DEFAUT = 'encre-infinie'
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

function openDb(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, DB_VERSION)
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
  /**
   * Enregistrements de TRAIT réellement écrits depuis le chargement (vague 9,
   * T1). Un compteur, pas un journal : il répond à « le disque a-t-il pu
   * recevoir quelque chose depuis cet instant ? », qui est la question de
   * l'aperçu d'un ajustement — il promet de ne rien écrire, et il doit pouvoir
   * le PROUVER plutôt qu'énumérer les causes qui écrivent à sa place (rebasage
   * de l'origine flottante, file débouncée déjà pleine à l'ouverture…). Une
   * énumération oublie ; un compteur, non.
   */
  traitsEcrits = 0
  private cameraDirty: SavedCamera | null = null
  private layersDirty: LayerRec[] | null = null
  private groupsDirty: LayerGroup[] | null = null
  private backgroundDirty: SavedBackground | null = null
  /** Repères spatiaux (7.5) — meta 'bookmarks'. Opaque ici : c'est
   * `reperes.ts` qui en connaît la forme, et qui la valide à la relecture. */
  private bookmarksDirty: unknown = null
  /**
   * Guides de dessin (8.1) — meta 'guides'. Opaque ici pour la même raison que
   * les repères : la forme et sa validation vivent dans `guides.ts`, avec le
   * modèle qu'elles protègent.
   *
   * DEUX champs, comme le texte : `guidesEnregistrement()` rend `undefined`
   * quand aucun guide n'est allumé, et ce `undefined` VEUT DIRE « efface la
   * clef ». Un garde qui teste la VALEUR le prenait pour « rien à faire » —
   * mesuré : allumer la symétrie, l'éteindre, recharger, elle REVENAIT.
   */
  private guidesDirty: unknown = null
  private guidesSale = false
  /** Réglages de TEXTE (8.7) — meta 'texte'. Opaque ici pour la même raison que
   * les repères et les guides : la forme et sa validation vivent dans
   * `texte.ts`, avec le modèle qu'elles protègent. Même paire que les guides,
   * et pour la même raison : `undefined` = « efface la clef ». */
  private texteDirty: unknown = null
  private texteSale = false
  private timer: ReturnType<typeof setTimeout> | null = null
  /** Désactivée en mode semis (?seed=) : canvas de test, pas de sauvegarde. */
  enabled = true
  /** Base OUVERTE (T4). Lue par la Galerie pour refuser de supprimer le
   * document qu'on est en train de dessiner. */
  base = BASE_DEFAUT
  /**
   * Horodatage de la dernière écriture RÉELLE sur le disque (0 = jamais).
   *
   * C'est la seule grandeur du programme qui dise quand la base a changé, et la
   * Galerie s'en sert pour dater ses entrées : une date prise au moment où la
   * Galerie écrit son index dirait « modifié quand j'ai regardé », ce qui est
   * faux et invérifiable (leçon n°78).
   */
  lastWriteAt = 0

  constructor(private snapshot: (id: number) => SavedStroke | null) {}

  /**
   * Ouvre `base` et rend tout ce qu'elle contient. Le nom par défaut est celui
   * du document historique : un appelant qui l'ignore obtient exactement le
   * comportement d'avant la 7.4, à l'octet près.
   */
  async init(base = BASE_DEFAUT): Promise<{
    strokes: SavedStroke[]
    camera: SavedCamera | null
    layers: LayerRec[] | null
    groups: LayerGroup[] | null
    background: SavedBackground | null
    /**
     * REPÈRES (7.5) — rendus BRUTS, volontairement : leur validation vit dans
     * `reperes.ts`, avec le modèle qu'elle protège. Une clef de meta neuve est
     * purement additive — un document écrit avant la 7.5 n'en a pas, il se
     * relit sans elle, et son enregistrement par trait reste v:3.
     */
    bookmarks: unknown
    /** GUIDES (8.1) — rendus BRUTS pour la même raison : leur validation vit
     * dans `guides.ts`. Clef de meta neuve, purement additive : un document
     * écrit avant la 8.1 n'en a pas, il se relit sans elle. */
    guides: unknown
    /** TEXTE (8.7) — idem : validation dans `texte.ts`, clef purement additive
     * (et jamais écrite tant que les réglages sont ceux de l'usine). */
    texte: unknown
    /** GRAIN (8.9) — taille du motif, réglage de document. Clef additive. */
    grain: unknown
  }> {
    this.db = await openDb(base)
    this.base = base
    // La date d'écriture appartient à la BASE, pas à la session : la garder en
    // changeant de document ferait dater le nouveau des travaux de l'ancien.
    this.lastWriteAt = 0
    /**
     * LES FILES DÉBOUNCÉES SE VIDENT ICI (relevé par la garde de la 7.4).
     *
     * Le minuteur de 800 ms ne porte AUCUNE identité de base : ce qu'il finira
     * par écrire, il l'écrira dans la base courante au moment où il tire. Or
     * `close()` puis `await init(autre)` laissent une fenêtre d'attente pendant
     * laquelle le document PRÉCÉDENT est encore à l'écran et vivant — un
     * `markCamera` du ticker (`main.ts`, sous `camera.dirty`) y déposerait la
     * pose de l'ANCIEN document, qui s'écrirait 800 ms plus tard dans la base du
     * NOUVEAU.
     *
     * Le vidage est APRÈS l'ouverture, et c'est le point : on jette ce qui a été
     * marqué PENDANT l'attente. Placé avant, il aurait laissé passer exactement
     * le cas qu'il vise. Un minuteur armé pendant l'attente devient inoffensif
     * de lui-même — `flush()` sort tôt sur des files vides.
     *
     * La règle est vraie indépendamment du minutage, et c'est ce qui la rend
     * sûre : ouvrir une base, c'est déclarer que rien de ce qu'on a en mémoire
     * ne la concerne encore.
     */
    this.dirty.clear()
    this.cameraDirty = null
    this.layersDirty = null
    this.groupsDirty = null
    this.backgroundDirty = null
    this.bookmarksDirty = null
    this.guidesDirty = null
    this.guidesSale = false
    this.texteDirty = null
    this.texteSale = false
    this.grainDirty = null
    this.grainSale = false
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
      const bmReq = tx.objectStore('meta').get('bookmarks')
      const gdReq = tx.objectStore('meta').get('guides')
      const txReq = tx.objectStore('meta').get('texte')
      const grReq = tx.objectStore('meta').get('grain')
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
          bookmarks: bmReq.result ?? null,
          guides: gdReq.result ?? null,
          texte: txReq.result ?? null,
          grain: grReq.result ?? null,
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

  /** Repères spatiaux (7.5). L'appelant rend un état DÉJÀ copié (`etatReperes`
   * clone ses tableaux) : pas de seconde copie ici, elle serait sans effet sur
   * un objet qu'on ne partage avec personne. */
  /**
   * `object` et non `unknown`, et c'est la garde qui empêche le défaut des
   * guides de renaître ici.
   *
   * Les repères n'ont PAS de sémantique d'effacement : `etatReperes()` rend
   * toujours un enregistrement, vide au pire (`{ reperes: [], dossiers: [],
   * nextId: 0 }`), et l'écrire dit exactement la vérité. Le garde par la valeur
   * est donc juste pour cette file-ci — mais il ne le resterait pas si
   * quelqu'un lui faisait rendre `undefined` un jour. Le type le refuse
   * désormais : l'auteur devra choisir la paire valeur + drapeau des guides et
   * du texte, délibérément, au lieu de perdre une écriture en silence.
   *
   * Même raisonnement pour `markCamera`, `markLayers`, `markGroups` et
   * `markBackground` : leurs paramètres sont déjà des types concrets non
   * optionnels, donc `undefined` n'y compile pas.
   */
  markBookmarks(v: object): void {
    if (!this.enabled) return
    this.bookmarksDirty = v
    this.schedule()
  }

  /** Guides de dessin (8.1). L'appelant rend un état DÉJÀ copié (`etatGuides`
   * étale son objet) : pas de seconde copie ici. */
  /** `undefined` = « aucun guide sur ce document » : la clef est EFFACÉE, pas
   * laissée en place (cf. `guidesSale`). */
  markGuides(v: unknown): void {
    if (!this.enabled) return
    this.guidesDirty = v ?? null
    this.guidesSale = true
    this.schedule()
  }

  /** GRAIN (8.9) — meta 'grain' : la TAILLE du motif, réglage de DOCUMENT.
   * Même paire valeur + drapeau que les guides et le texte : `undefined` veut
   * dire « valeur d'usine, efface la clef ». */
  private grainDirty: unknown = null
  private grainSale = false
  markGrain(v: unknown): void {
    if (!this.enabled) return
    this.grainDirty = v ?? null
    this.grainSale = true
    this.schedule()
  }

  /** `undefined` = « ces réglages sont ceux de l'usine » : la clef est EFFACÉE,
   * pas laissée en place (cf. `texteSale`). */
  markTexte(v: unknown): void {
    if (!this.enabled) return
    this.texteDirty = v ?? null
    this.texteSale = true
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

  /**
   * ÉCRIT TOUT DE SUITE, et rend la main quand le disque a confirmé (T4).
   *
   * C'EST LE PIÈGE DE LA TRANCHE. L'écriture est débouncée de 800 ms — c'est ce
   * qui la tient hors du chemin chaud — donc, à l'instant où l'on quitte un
   * document, les 800 dernières millisecondes de dessin ne sont PAS sur le
   * disque : elles vivent dans `dirty` et dans un `setTimeout` qu'on s'apprête à
   * rendre inatteignable en fermant la base. Un trait posé juste avant une
   * bascule disparaîtrait, en silence, exactement comme la leçon n°36.
   *
   * La promesse attendue par `close()` est ATTENDUE, pas supposée : la
   * transaction est réputée terminée à son événement `complete`, et c'est lui
   * qu'on attend. `db.close()` laisse bien finir les transactions en cours (le
   * spec le garantit), mais « ça finira » et « c'est fini » ne sont pas la même
   * affirmation quand la suite consiste à ouvrir une AUTRE base.
   */
  flushNow(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    const tx = this.flush()
    if (tx === null) return Promise.resolve()
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve()
      // Un échec d'écriture ne bloque pas la bascule : il se voit, il ne se
      // pend pas. L'appelant a déjà pris sa copie .encre — c'est elle le filet,
      // pas cette promesse.
      tx.onerror = () => {
        console.warn('[encre] écriture finale refusée par la base', tx.error)
        resolve()
      }
      tx.onabort = () => resolve()
    })
  }

  /**
   * Ferme la base (T4) — après `flushNow`, jamais à sa place. Une écriture
   * programmée qui survivrait à la fermeture irait chercher une base qui n'est
   * plus là : on désarme le minuteur ici aussi, c'est la sortie de cet état
   * transitoire-là (leçon n°49).
   */
  close(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    this.db?.close()
    this.db = null
  }

  /** Rend la transaction lancée (ou `null` : rien à écrire), pour que
   * `flushNow` puisse en attendre la fin. Le chemin débouncé l'ignore. */
  private flush(): IDBTransaction | null {
    if (
      !this.db ||
      (!this.dirty.size &&
        !this.cameraDirty &&
        !this.layersDirty &&
        !this.groupsDirty &&
        !this.backgroundDirty &&
        !this.bookmarksDirty &&
        // `guidesSale` / `texteSale` et non la valeur : elle peut légitimement
        // être `null` (« efface la clef »), et un garde qui teste la valeur
        // laisserait cette écriture-là dormir. Trouvé au banc — les réglages
        // n'atteignaient le disque QUE lorsqu'autre chose était sale par
        // hasard, ce qui est le pire des symptômes : intermittent.
        !this.guidesSale &&
        !this.texteSale &&
        !this.grainSale)
    )
      return null
    this.lastWriteAt = Date.now()
    const tx = this.db.transaction(['strokes', 'meta'], 'readwrite')
    const store = tx.objectStore('strokes')
    for (const id of this.dirty) {
      const snap = this.snapshot(id)
      if (snap) {
        store.put(snap)
        this.traitsEcrits++
      }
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
    if (this.bookmarksDirty) {
      tx.objectStore('meta').put(this.bookmarksDirty, 'bookmarks')
      this.bookmarksDirty = null
    }
    if (this.guidesSale) {
      if (this.guidesDirty === null) tx.objectStore('meta').delete('guides')
      else tx.objectStore('meta').put(this.guidesDirty, 'guides')
      this.guidesDirty = null
      this.guidesSale = false
    }
    if (this.texteSale) {
      if (this.texteDirty === null) tx.objectStore('meta').delete('texte')
      else tx.objectStore('meta').put(this.texteDirty, 'texte')
      this.texteDirty = null
      this.texteSale = false
    }
    if (this.grainSale) {
      if (this.grainDirty === null) tx.objectStore('meta').delete('grain')
      else tx.objectStore('meta').put(this.grainDirty, 'grain')
      this.grainDirty = null
      this.grainSale = false
    }
    return tx
  }
}
