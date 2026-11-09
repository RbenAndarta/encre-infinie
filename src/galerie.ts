import { fermerBulles, poserLectures } from './panneau-ui'
import {
  BASE_DEFAUT, SecoursSansSource, ecrireSecours, infoSecours, oublierSecours,
  promouvoirSecours, restaurerSecours, sousVerrouEcriture, type InfoSecours,
} from './persist'
import { enregistrerPanneauPlein, fermerPanneauxPleins } from './panneaux'
import { closeQuick } from './quickmenu'

/**
 * VAGUE 7, TRANCHE 4 — MULTI-DOCUMENT ET GALERIE (docs/vague7-tranches.md,
 * rangée 7.4 et décision D).
 *
 * ───────────────────────── CE QUI EST EN JEU ─────────────────────────
 *
 * C'est la tranche la plus RISQUÉE de la vague, et le risque est historique et
 * pas théorique : la leçon n°36 a déjà coûté un vrai trait à Reda en touchant
 * exactement cette zone (des ids renumérotés au chargement contre des clefs
 * éparses en base, un trait neuf qui en écrase un ancien, en silence).
 *
 * Trois mitigations, prises AVANT d'écrire une ligne :
 *
 *  1. **Une base IndexedDB PAR DOCUMENT** (décision D-i), et le document actuel
 *     est ADOPTÉ TEL QUEL : son nom de base entre dans l'index, et c'est tout.
 *     Zéro enregistrement réécrit, zéro `keyPath` changé, zéro migration. La
 *     variante « clefs composites `[docId, id]` » aurait imposé de réécrire
 *     TOUTES les données de Reda pour un bénéfice nul — c'est-à-dire de rejouer
 *     volontairement l'opération de la leçon n°36.
 *  2. **Le filet .encre existe** (7.2 écrite, 7.3 relue) : « sauvegarder une
 *     copie complète avant une opération structurelle » est un appel de
 *     fonction, et cette copie a déjà été prouvée relisible.
 *  3. **L'index de galerie n'est jamais un gardien.** S'il est illisible, la
 *     Galerie se dégrade ; le DOCUMENT, lui, s'ouvre quand même sur sa base par
 *     défaut. Un index est un catalogue : il ne doit pas pouvoir empêcher
 *     d'accéder à ce qu'il catalogue.
 *
 * ───────────────────── LA BASCULE, ET SON PIÈGE ─────────────────────
 *
 * L'écriture du document est DÉBOUNCÉE de 800 ms (c'est ce qui la tient hors du
 * chemin chaud). Au moment où l'on quitte un document, les 800 dernières
 * millisecondes de dessin ne sont donc PAS sur le disque. L'ordre ci-dessous
 * n'est pas décoratif :
 *
 *   vignette du partant → copie .encre de sécurité → `flushNow` ATTENDU →
 *   fermeture de la base → ouverture de l'autre → teardown + chargement →
 *   index mis à jour
 *
 * Si l'ouverture échoue, la base précédente est rouverte et le document en
 * mémoire n'a pas été touché : on ne perd pas A parce que B n'a pas voulu.
 *
 * ─────────────── DIVERGENCE ASSUMÉE AVEC LA DOCTRINE 7.3 ───────────────
 *
 * En 7.3, la copie de sécurité se TÉLÉCHARGE : un fichier étranger va remplacer
 * le document, l'utilisateur doit repartir avec sa copie sur le disque. Ici, la
 * bascule est une NAVIGATION INTERNE : le document quitté n'est pas détruit, il
 * reste dans sa propre base, à un clic. Déverser un fichier dans le dossier
 * Téléchargements à chaque changement de document serait du bruit, pas une
 * sûreté. La copie est donc gardée EN MÉMOIRE pour la session
 * (`__encre.encreCopie()` la rend, elle est donc observable au banc). La
 * SUPPRESSION, elle, détruit pour de bon — et c'est justement pour ça qu'elle
 * est refusée sur le document ouvert et confirmée en deux temps sur les autres.
 */

/** Une entrée de l'index. C'est le CATALOGUE : la vérité du contenu vit dans la
 * base désignée par `base`, jamais ici. */
export interface DocEntree {
  id: string
  nom: string
  /** Nom de la base IndexedDB. `BASE_DEFAUT` pour le document adopté. */
  base: string
  cree: number
  /** Dernière écriture RÉELLE connue (`Persistence.lastWriteAt`), 0 si jamais. */
  modifie: number
  /** dataURL ~256 px, ou `null` — jamais une vignette vide « par défaut » : une
   * vignette absente ne dit RIEN du contenu (leçons n°43/48). */
  vignette: string | null
  /** Non nul = entrée que la Galerie AFFICHE mais ne peut PAS ouvrir, avec la
   * raison. On ne jette pas une ligne abîmée en silence : l'utilisateur doit
   * pouvoir la voir et la supprimer (leçon n°80). */
  illisible?: string
  /** Défaut qui n'empêche PAS d'ouvrir mais change ce qu'on a le droit de faire
   * (aujourd'hui : deux entrées sur la même base). Distinct d'`illisible` — les
   * confondre ferait qu'un index abîmé ouvrirait un AUTRE document que le
   * dernier au démarrage, ce qui est bien pire que la ligne en trop. */
  alerte?: string
  /** La même alerte en une ligne courte, visible sur la carte (toucher et clavier compris). */
  alerteCourt?: string
}

export interface GalerieHote {
  gesteActif(): boolean
  /**
   * BASCULE MOTEUR : vide les écritures en attente de la base courante, la
   * ferme, ouvre `base` et la charge dans le moteur. En cas d'échec, la base
   * PRÉCÉDENTE est rouverte et le document en mémoire reste intact.
   */
  changerBase(base: string): Promise<{ ok: boolean; erreur: string | null; traits: number; calques: number }>
  /** Vide la file débouncée de la base courante et attend le disque. */
  viderEcritures(): Promise<void>
  /** Copie .encre du document courant, gardée EN MÉMOIRE. Rend son nom, ou
   * `null` si le document est vide ; jette si l'écriture échoue. */
  copieSecurite(): Promise<string | null>
  /** Vignette du document courant à `cote` px de plus grand côté, ou `null`
   * (garder la dernière bonne — leçon n°48). */
  vignette(cote: number): string | null
  /** Horodatage de la dernière écriture réelle de la base courante. */
  derniereEcriture(): number
  /** Traits vivants du document courant — vérité DOCUMENT (leçon n°48). */
  traits(): number
  /** Le navigateur a-t-il promis de garder nos bases ? `null` = on ne sait pas. */
  stockagePersistant(): boolean | null
  toast(msg: string): void
  /** Fait place nette : un panneau plein ferme aussi les compagnons flottants. */
  fermerPopovers(): void
  /**
   * LE REFUS D'OUVERTURE, comme l'Aide (`aideRefusee`) : une composition de
   * texte ou un ajustement en cours vivent SOUS la Galerie — le texte consomme
   * les touches en capture (les lettres s'inséraient dans un bloc caché, Échap
   * le posait sans qu'on le voie). Rend le message du refus, ou `null`.
   */
  refusOuverture(): string | null
}

const GAL_DB = 'encre-galerie'
const GAL_VERSION = 1
/** Vignette : 256 px de plus grand côté, JPEG. ~10 à 25 Ko par document — vingt
 * documents tiennent dans un demi-mégaoctet d'index. */
const VIGNETTE_COTE = 256
const NOM_MAX = 40

// ------------------------------------------------------------- état du module

let db: IDBDatabase | null = null
let entrees: DocEntree[] = []
let courantId: string | null = null
/** Ce que la relecture de l'index a trouvé d'abîmé — NOMMÉ dans le panneau. */
let alertesIndex: string[] = []
/** L'index a-t-il pu s'ouvrir ? Faux = la Galerie se dégrade, le document non. */
let indexVivant = false

let el: HTMLDivElement | null = null
let grilleEl: HTMLElement | null = null
let compteEl: HTMLElement | null = null
let noteEl: HTMLElement | null = null
let secoursEl: HTMLElement | null = null
let btnGalerie: HTMLButtonElement | null = null
let hote: GalerieHote | null = null
let ouvert = false
/**
 * ÉTAT TRANSITOIRE de bascule (leçon n°49). Il verrouille TOUTES les commandes
 * du panneau — ouvrir, créer, dupliquer, supprimer — parce qu'elles finissent
 * toutes par toucher une base pendant qu'une autre s'ouvre. Il retombe dans un
 * `finally`, donc sur les trois sorties : succès, échec, exception.
 */
let occupe = false
/** Suppression armée (deux temps, doctrine des palettes de la vague 5) : la
 * carte dit « Confirmer », et rien ne part sur un clic distrait. */
let supprArmee: string | null = null
/** Le document dont le menu « ⋯ » est OUVERT (Galerie plein écran), ou `null`.
 * Survit aux `rendre()` (un armement de suppression redessine la grille : le menu
 * doit rester là pour montrer « Confirmer ») ; retombe à `null` sur CHAQUE sortie :
 * ⋯ retapé, clic ailleurs dans la Galerie, Échap, une commande du menu, la
 * fermeture de la Galerie. */
let menuOuvert: string | null = null
let supprTimer: ReturnType<typeof setTimeout> | null = null
/**
 * A27b — CE QU'ON SAIT DE LA RÉSERVE DE SECOURS, en cache d'INTERFACE.
 *
 * `infoSecours()` rouvre la base de secours à chaque appel : elle se lit à des
 * MOMENTS (ouverture du panneau, chaque sortie de `supprimerDoc`, destruction
 * tardive, restauration, rejet), jamais depuis `rendre()`, qui reconstruit la
 * grille à chaque geste du panneau. Une lecture de base par rendu serait le
 * travail répété que ce dépôt refuse partout ailleurs.
 */
let secoursConnu: InfoSecours | null = null
/**
 * Le rejet de la copie est armé DANS `supprArmee`, sous cette clef, plutôt que
 * dans un second drapeau : ses sorties (second clic, minuterie de 4 s,
 * fermeture du panneau, n'importe quelle autre commande du panneau) sont déjà
 * écrites et déjà honorées par `desarmerSuppr`. Aucun identifiant de document
 * ne peut valoir `@secours` — `nouvelId()` les fait tous commencer par `d` —
 * donc aucune carte ne peut se croire armée à sa place.
 */
const CLEF_JET = '@secours'

// ------------------------------------------------------------ index (base à part)

function ouvrirIndex(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(GAL_DB, GAL_VERSION)
    req.onupgradeneeded = () => {
      const d = req.result
      if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs', { keyPath: 'id' })
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error as Error)
  })
}

/** Une transaction d'écriture, attendue jusqu'à son `complete` : la Galerie ne
 * doit jamais dire « renommé » avant que le disque l'ait accepté. */
function ecrireIndex(fn: (docs: IDBObjectStore, meta: IDBObjectStore) => void): Promise<void> {
  const d = db
  if (!d) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const tx = d.transaction(['docs', 'meta'], 'readwrite')
    fn(tx.objectStore('docs'), tx.objectStore('meta'))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error as Error)
    tx.onabort = () => reject(tx.error as Error)
  })
}

const texte = (v: unknown, defaut: string): string =>
  typeof v === 'string' && v.trim().length > 0 ? v.trim().slice(0, NOM_MAX) : defaut
const horodate = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0

/**
 * RELECTURE DÉFENSIVE de l'index (leçon n°80, et la même discipline que
 * `lireEncre`). Un index abîmé ne doit ni faire disparaître des documents ni
 * empêcher la Galerie de s'ouvrir : chaque défaut est NOMMÉ, et l'entrée reste
 * visible dès qu'elle a un `id` — c'est la seule façon pour l'utilisateur de la
 * supprimer lui-même.
 *
 * Le seul défaut qui fasse écarter une ligne pour de bon est l'absence d'`id` :
 * sans clef, on ne peut ni l'afficher de façon stable, ni l'effacer, ni la
 * corriger. Il est compté et annoncé.
 */
function valider(brut: unknown[]): { liste: DocEntree[]; alertes: string[] } {
  const alertes: string[] = []
  const liste: DocEntree[] = []
  let sansId = 0
  const vues = new Set<string>()
  const bases = new Map<string, string>()
  for (const b of brut) {
    if (b === null || typeof b !== 'object') {
      sansId++
      continue
    }
    const r = b as Record<string, unknown>
    if (typeof r.id !== 'string' || r.id.length === 0) {
      sansId++
      continue
    }
    if (vues.has(r.id)) {
      alertes.push(`deux entrées portent l'identifiant « ${r.id} » — la seconde est ignorée`)
      continue
    }
    vues.add(r.id)
    const e: DocEntree = {
      id: r.id,
      nom: texte(r.nom, 'Sans nom'),
      base: typeof r.base === 'string' && r.base.length > 0 ? r.base : '',
      cree: horodate(r.cree),
      modifie: horodate(r.modifie),
      // Une vignette n'est acceptée que si c'est vraiment une image en ligne :
      // n'importe quelle chaîne posée dans un `src` serait une requête sortante
      // (ou pire) déclenchée par un index abîmé.
      vignette:
        typeof r.vignette === 'string' && r.vignette.startsWith('data:image/') ? r.vignette : null,
    }
    if (e.base === '') {
      e.illisible = 'aucune base associée — ce document ne peut pas être ouvert'
    } else {
      const jumeau = bases.get(e.base)
      if (jumeau !== undefined) {
        // Deux entrées sur la même base : elles s'ouvrent toutes les deux (sur
        // le même document), mais en supprimer une effacerait l'autre — la
        // suppression ne touchera donc que le catalogue (cf. `supprimerDoc`).
        e.alerte = `partage sa base avec « ${jumeau} » — supprimer ne retirera que cette ligne`
        e.alerteCourt = `Base partagée avec « ${jumeau} »`
        alertes.push(`« ${e.nom} » et « ${jumeau} » désignent la même base « ${e.base} »`)
      } else {
        bases.set(e.base, e.nom)
      }
    }
    liste.push(e)
  }
  if (sansId > 0) alertes.push(`${sansId} entrée(s) sans identifiant lisible — ignorées`)
  // Les plus récemment modifiés d'abord ; à défaut de date, les plus récemment
  // créés. Un document jamais enregistré ne tombe donc pas au fond de la grille.
  liste.sort((a, b) => (b.modifie || b.cree) - (a.modifie || a.cree))
  return { liste, alertes }
}

function nouvelId(): string {
  return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

function nomBasePour(id: string): string {
  return `encre-doc-${id}`
}

/**
 * OUVERTURE AU DÉMARRAGE — rend la base à charger, et rien d'autre.
 *
 * ADOPTION : si l'index est vide (premier lancement après la 7.4), on inscrit
 * le document existant sous `BASE_DEFAUT` et il devient le document n°1. Aucune
 * donnée n'est lue, copiée ni réécrite — l'inscription porte sur un NOM.
 *
 * Ne jette JAMAIS : un index illisible rend `BASE_DEFAUT` avec sa raison. Le
 * catalogue ne garde pas la porte du magasin.
 */
export async function ouvrirGalerieAuDemarrage(): Promise<{
  base: string
  id: string | null
  degrade: string | null
}> {
  try {
    db = await ouvrirIndex()
    indexVivant = true
    const lu = await new Promise<{ brut: unknown[]; courant: unknown }>((resolve, reject) => {
      const tx = db!.transaction(['docs', 'meta'], 'readonly')
      const req = tx.objectStore('docs').getAll()
      const cur = tx.objectStore('meta').get('courant')
      tx.oncomplete = () => resolve({ brut: (req.result as unknown[]) ?? [], courant: cur.result })
      tx.onerror = () => reject(tx.error as Error)
    })
    const { liste, alertes } = valider(lu.brut)
    entrees = liste
    alertesIndex = alertes
    if (entrees.length === 0) {
      const adopte: DocEntree = {
        id: nouvelId(),
        nom: 'Mon canvas',
        base: BASE_DEFAUT,
        cree: Date.now(),
        modifie: 0,
        vignette: null,
      }
      entrees = [adopte]
      courantId = adopte.id
      await ecrireIndex((docs, meta) => {
        docs.put(adopte)
        meta.put(adopte.id, 'courant')
      })
      console.log(`[encre] galerie : document existant adopté tel quel (base « ${BASE_DEFAUT} »)`)
      return { base: BASE_DEFAUT, id: adopte.id, degrade: null }
    }
    const demande = typeof lu.courant === 'string' ? lu.courant : null
    // Le document DEMANDÉ d'abord, et « ouvrable » veut dire « a une base » —
    // rien d'autre. Un défaut de catalogue (deux lignes sur la même base) ne
    // doit pas faire rouvrir la session sur un autre dessin que le dernier.
    const cible =
      entrees.find((e) => e.id === demande && e.illisible === undefined) ??
      entrees.find((e) => e.illisible === undefined) ??
      null
    if (cible === null) {
      return {
        base: BASE_DEFAUT,
        id: null,
        degrade: "aucune entrée de galerie n'est ouvrable — le document par défaut est chargé",
      }
    }
    courantId = cible.id
    if (cible.id !== demande) await ecrireIndex((_docs, meta) => meta.put(cible.id, 'courant'))
    return { base: cible.base, id: cible.id, degrade: null }
  } catch (err) {
    indexVivant = false
    db = null
    entrees = []
    courantId = null
    const raison = err instanceof Error ? err.message : String(err)
    alertesIndex = [`index de galerie indisponible (${raison})`]
    return { base: BASE_DEFAUT, id: null, degrade: raison }
  }
}

// --------------------------------------------------------- bases de documents

/**
 * COPIE D'UNE BASE, enregistrement par enregistrement (Dupliquer).
 *
 * POURQUOI PAS LE FILET .encre, qui est pourtant le chemin prouvé de 7.2/7.3 :
 * parce qu'ici il ne serait pas un chemin de COPIE. `documentPourEncre()` lit le
 * moteur, donc il ne sait écrire que le document OUVERT ; dupliquer un autre
 * document imposerait de le charger d'abord (donc de détruire la session en
 * cours puis de la recharger), ou d'écrire un second sérialiseur EncreDoc →
 * IndexedDB qui n'existe pas. Et surtout, le .encre n'est pas une copie fidèle :
 * il EXCLUT la corbeille et RÉÉCRIT les ids en 0..N−1 (c'est sa qualité de
 * format d'échange). Une duplication doit rendre une base dont les
 * enregistrements sont IDENTIQUES à ceux de la source — c'est ce qui se prouve
 * au banc, et ce qui garantit qu'un document dupliqué se rouvre exactement comme
 * son original.
 *
 * Le filet .encre garde son rôle là où il est un filet : avant une bascule.
 */
async function copierBase(src: string, dst: string): Promise<number> {
  /**
   * ⚠️ LA SOURCE S'OUVRE À LA VERSION QU'ELLE A, ET SES MAGASINS S'ÉNUMÈRENT
   * (pot de peinture, T2 — le défaut que `calque-image/spec.md` § 5.4 nommait).
   * Ouverte au numéro fixe 1, une base passée en v2 par son premier aplat
   * refusait de se dupliquer (`VersionError`) ; nommés en dur, `strokes` et
   * `meta` auraient laissé derrière eux, EN SILENCE, tout magasin que le format
   * gagne (les originaux d'images). La copie de secours fait déjà les deux
   * (`ecrireSecours`) ; la duplication, désormais, aussi.
   */
  const source = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(src)
    // Une base qui n'existe pas serait CRÉÉE vide par `open` : on refuse plutôt
    // que de dupliquer un document fantôme.
    let creee = false
    req.onupgradeneeded = () => {
      creee = true
    }
    req.onsuccess = () => {
      if (creee) {
        req.result.close()
        indexedDB.deleteDatabase(src)
        reject(new Error("la base de ce document est introuvable"))
        return
      }
      resolve(req.result)
    }
    req.onerror = () => reject(req.error as Error)
  })
  const version = source.version
  /** Chaque magasin : sa forme (pour le recréer à l'identique) et ses paires
   * clef/valeur — la clef n'est reposée que pour les magasins à clef EXTERNE. */
  const magasins: Array<{
    nom: string
    keyPath: string | string[] | null
    autoIncrement: boolean
    paires: Array<{ clef: IDBValidKey; valeur: unknown }>
  }> = []
  try {
    await new Promise<void>((resolve, reject) => {
      const noms = Array.from(source.objectStoreNames)
      if (noms.length === 0) {
        resolve()
        return
      }
      const tx = source.transaction(noms, 'readonly')
      for (const nom of noms) {
        const st = tx.objectStore(nom)
        const m = { nom, keyPath: st.keyPath, autoIncrement: st.autoIncrement, paires: [] as Array<{ clef: IDBValidKey; valeur: unknown }> }
        magasins.push(m)
        st.openCursor().onsuccess = (ev) => {
          const cur = (ev.target as IDBRequest<IDBCursorWithValue>).result
          if (cur) {
            m.paires.push({ clef: cur.primaryKey, valeur: cur.value })
            cur.continue()
          }
        }
      }
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error as Error)
    })
  } finally {
    source.close()
  }
  const cible = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(dst, version)
    req.onupgradeneeded = () => {
      const d = req.result
      for (const m of magasins) {
        if (!d.objectStoreNames.contains(m.nom)) {
          d.createObjectStore(m.nom, { keyPath: m.keyPath, autoIncrement: m.autoIncrement })
        }
      }
      // Les deux magasins de TOUT document, même si la source les avait perdus :
      // la copie doit s'ouvrir comme un document (`openDb` les crée de même).
      if (!d.objectStoreNames.contains('strokes')) d.createObjectStore('strokes', { keyPath: 'id' })
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error as Error)
  })
  try {
    await new Promise<void>((resolve, reject) => {
      if (magasins.length === 0) {
        resolve()
        return
      }
      const tx = cible.transaction(magasins.map((m) => m.nom), 'readwrite')
      for (const m of magasins) {
        const st = tx.objectStore(m.nom)
        for (const p of m.paires) {
          if (m.keyPath === null) st.put(p.valeur, p.clef)
          else st.put(p.valeur)
        }
      }
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error as Error)
      tx.onabort = () => reject(tx.error as Error)
    })
  } finally {
    cible.close()
  }
  return magasins.find((m) => m.nom === 'strokes')?.paires.length ?? 0
}

/**
 * `deleteDatabase`, avec ses deux issues nommées. Une base tenue par un autre
 * onglet BLOQUE : on ne fait pas semblant d'avoir supprimé.
 *
 * ⚠️ `ok: false` NE VEUT PAS DIRE « rien n'a été détruit ». Sur `blocked` comme
 * sur le délai de 3 s, la requête reste VIVANTE : elle aboutira quand la
 * connexion adverse se fermera, peut-être une seconde plus tard, peut-être
 * jamais. `surSuccesTardif` est le rappel de ce moment-là — sans lui, la
 * destruction arrivait en silence, après que l'appelant a conclu au refus.
 */
function supprimerBase(
  nom: string,
  surSuccesTardif?: () => void,
): Promise<{ ok: boolean; erreur: string | null }> {
  return new Promise((resolve) => {
    let fini = false
    const rendre = (r: { ok: boolean; erreur: string | null }): void => {
      if (fini) return
      fini = true
      resolve(r)
    }
    const req = indexedDB.deleteDatabase(nom)
    req.onsuccess = () => {
      if (fini) {
        // Le refus a déjà été rapporté et la base vient de mourir quand même :
        // c'est LE cas où le document a besoin de son filet.
        surSuccesTardif?.()
        return
      }
      rendre({ ok: true, erreur: null })
    }
    req.onerror = () => rendre({ ok: false, erreur: String(req.error?.message ?? 'refus de la base') })
    req.onblocked = () => {
      // Pas une erreur en soi : la suppression se fera quand la connexion
      // adverse se fermera. Mais on ne peut pas l'AFFIRMER maintenant.
      rendre({
        ok: false,
        erreur: 'une autre fenêtre garde ce document ouvert — fermez-la puis réessayez',
      })
    }
    setTimeout(
      () => rendre({ ok: false, erreur: "la base n'a pas répondu (3 s)" }),
      3000,
    )
  })
}

// -------------------------------------------------------------------- panneau

function jour(ms: number): string {
  if (ms === 0) return '—'
  const d = new Date(ms)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/**
 * LA DATE, EN RELATIF (T11) — « il y a 2 h » plutôt que « 06/09/2026 13:45 ».
 *
 * Ce que la ligne de secours doit faire comprendre d'un coup d'œil, ce n'est
 * pas QUAND la copie a été prise mais si elle est FRAÎCHE : on la lit après un
 * accident, et « il y a 2 min » répond à la seule question qu'on se pose.
 *
 * ⚠️ L'ABSOLU N'EST PAS PERDU — il passe au `title` (l'arbitrage 2.4.6 reproche
 * au relatif de « vieillir à l'écran », et c'est vrai : la ligne n'est
 * recalculée qu'au rendu du panneau). Les deux grandeurs coexistent donc, le
 * relatif pour l'œil, l'absolu pour qui a besoin d'un horaire. Arrondis au plus
 * proche, jamais tronqués : « il y a 1 h » pour 59 min est plus juste que
 * « il y a 0 h ».
 */
function depuis(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000))
  if (s < 45) return 'à l’instant'
  const m = Math.round(s / 60)
  if (m < 60) return `il y a ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `il y a ${h} h`
  const j = Math.round(h / 24)
  return `il y a ${j} jour${j > 1 ? 's' : ''}`
}

/** Referme le menu « ⋯ » ouvert SANS redessiner la grille : un `pointerdown`
 * ailleurs qui reconstruirait les cartes détacherait la cible du clic qui suit
 * (un tap sur un nom ne renommerait plus). Un armement de suppression tombe avec
 * lui — le menu caché ne doit pas rouvrir sur « Confirmer » (le ⋯ suivant
 * redessine de toute façon). */
function fermerMenu(): boolean {
  if (menuOuvert === null) return false
  menuOuvert = null
  desarmerSuppr(false)
  for (const c of grilleEl?.querySelectorAll<HTMLElement>('.gal-carte.menu-ouvert') ?? []) {
    c.classList.remove('menu-ouvert')
    c.querySelector('.gal-plus')?.setAttribute('aria-expanded', 'false')
  }
  return true
}

function desarmerSuppr(redessiner = true): void {
  if (supprTimer !== null) clearTimeout(supprTimer)
  supprTimer = null
  if (supprArmee === null) return
  supprArmee = null
  if (redessiner) rendre()
}

/** La Galerie est-elle ouverte ? Le miroir, sans lecture du DOM — c'est la
 * garde clavier du registre (`panneauPleinGardeClavier`). */
export function galerieOuverte(): boolean {
  return ouvert
}

/** `sortie` : l'utilisateur QUITTE la Galerie (Retour au dessin, Échap, clic
 * dehors) — le focus revient alors au bouton Galerie. Faux quand un autre
 * panneau lui fait place (Aide, Studio) ou qu'un document s'ouvre : le focus
 * n'a pas à revenir sur un bouton que l'on n'a pas visé. */
export function closeGalerie(sortie = false): boolean {
  if (!ouvert || el === null) return false
  /**
   * PENDANT UNE BASCULE, LE PANNEAU EST UN ÉCRAN, et c'est ce qui protège le
   * document : son filet de clic dehors avale les `pointerdown` en phase de
   * CAPTURE, donc tant qu'il est ouvert aucun geste ne peut démarrer sur le
   * canvas. Le refermer au milieu du changement rendrait la pointe active
   * pendant qu'on démonte le document sous elle (`viderDocument` entre deux
   * `await`) — un trait commencé dans A finirait dans B.
   *
   * Il rend quand même VRAI : la touche Échap est bel et bien consommée, elle
   * ne doit pas aller désélectionner derrière. La bascule dure le temps qu'elle
   * dure et le panneau se referme tout seul quand elle réussit.
   */
  if (occupe) return true
  fermerBulles(el)
  // Le focus était DANS la Galerie (clavier) et l'on en SORT : il revient au
  // bouton qui l'a ouverte, pas dans le vide d'un écran qui disparaît.
  const focusDedans = sortie && el.contains(document.activeElement)
  ouvert = false
  menuOuvert = null
  el.classList.remove('ouvert')
  document.body.classList.remove('galerie-ouverte')
  btnGalerie?.classList.remove('actif')
  desarmerSuppr(false)
  if (focusDedans) btnGalerie?.focus({ preventScroll: true })
  return true
}

export function toggleGalerie(): void {
  if (el === null || hote === null) return
  if (closeGalerie()) return
  const refus = hote.refusOuverture()
  if (refus !== null) {
    hote.toast(refus)
    return
  }
  fermerPanneauxPleins()
  closeQuick()
  hote.fermerPopovers()
  ouvert = true
  menuOuvert = null
  el.classList.add('ouvert')
  // Le toast passe au-dessus d'elle (index.html, `body.galerie-ouverte #toast`).
  document.body.classList.add('galerie-ouverte')
  btnGalerie?.classList.add('actif')
  rendre()
  // Le focus ENTRE dans la Galerie (`tabindex="-1"` sur la coquille) : Tab y
  // parcourt les vignettes, et rien de la barre cachée dessous ne le reçoit.
  el.focus({ preventScroll: true })
  // La vignette du document courant se rafraîchit à l'OUVERTURE, jamais par
  // frame : c'est un moment de repos (pas de geste, panneau plein). Elle est
  // asynchrone du point de vue de l'affichage — la grille est déjà là, elle se
  // redessine quand l'image arrive.
  void rafraichirCourant()
  // La réserve se relit à l'OUVERTURE, une fois, et jamais par rendu : la ligne
  // apparaît quand la lecture revient, exactement comme la vignette du courant.
  void relireSecours().then(() => {
    if (ouvert) rendre()
  })
}

/** Met à jour l'entrée du document COURANT : vignette et date d'écriture
 * réelle. Ne remplace jamais une bonne vignette par rien (leçon n°48). */
async function rafraichirCourant(): Promise<boolean> {
  if (!indexVivant || hote === null || courantId === null) return false
  const e = entrees.find((x) => x.id === courantId)
  if (!e) return false
  if (hote.gesteActif()) return false
  const vig = hote.vignette(VIGNETTE_COTE)
  const modifie = hote.derniereEcriture()
  if (vig === null && modifie <= e.modifie) return false
  if (vig !== null) e.vignette = vig
  if (modifie > e.modifie) e.modifie = modifie
  try {
    await ecrireIndex((docs) => docs.put({ ...e }))
  } catch (err) {
    console.warn('[encre] galerie : index non écrit', err)
    return false
  }
  if (ouvert) rendre()
  return true
}

function carte(e: DocEntree): HTMLElement {
  const c = document.createElement('div')
  c.className = 'gal-carte'
  c.dataset.doc = e.id
  const estCourant = e.id === courantId
  if (estCourant) c.classList.add('courant')
  if (e.illisible !== undefined || e.alerte !== undefined) c.classList.add('abime')
  if (menuOuvert === e.id) c.classList.add('menu-ouvert')

  const vig = document.createElement('div')
  vig.className = 'gal-vig'
  if (e.vignette !== null) {
    const img = document.createElement('img')
    img.src = e.vignette
    img.alt = ''
    vig.appendChild(img)
  } else {
    const vide = document.createElement('span')
    vide.className = 'gal-sans-vig'
    // « Pas d'aperçu » et pas « vide » : une vignette absente ne prouve rien sur
    // le contenu (leçon n°48 — la vacuité se prouve sur le document).
    vide.textContent = 'pas d’aperçu'
    vig.appendChild(vide)
  }
  // Taper la vignette ouvre, comme dans la galerie de Procreate — et ⏎ ou Espace
  // au clavier (la vignette prend le focus). « Ouvrir » reste NOMMÉ dans le menu
  // « ⋯ » : une cible cliquable qui ne se voit pas n'est pas une commande.
  if (!estCourant && e.illisible === undefined) {
    vig.title = `Ouvrir « ${e.nom} »`
    vig.tabIndex = 0
    vig.setAttribute('role', 'button')
    vig.setAttribute('aria-label', `Ouvrir « ${e.nom} »`)
    vig.addEventListener('click', () => void ouvrirDoc(e))
    vig.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return
      ev.preventDefault()
      ev.stopPropagation()
      void ouvrirDoc(e)
    })
  }
  c.appendChild(vig)

  // LE MENU « ⋯ » (étude UI 3 § 5) : les commandes d'un document, au lieu de trois
  // boutons sous chaque carte. Il porte son état (`aria-expanded`, classe de la
  // carte) et se referme par toutes les sorties (cf. `menuOuvert`).
  const plus = document.createElement('button')
  plus.className = 'gal-plus'
  plus.textContent = '⋯'
  plus.title = `Commandes de « ${e.nom} »`
  plus.setAttribute('aria-label', `Commandes de « ${e.nom} »`)
  plus.setAttribute('aria-haspopup', 'menu')
  plus.setAttribute('aria-expanded', String(menuOuvert === e.id))
  plus.disabled = occupe
  plus.addEventListener('pointerdown', (ev) => ev.stopPropagation())
  plus.addEventListener('click', () => {
    desarmerSuppr(false)
    menuOuvert = menuOuvert === e.id ? null : e.id
    rendre()
    // Ouvert : le focus va à la première commande (clavier) ; refermé : il reste
    // sur ⋯, redessiné.
    const carteNeuve = grilleEl?.querySelector<HTMLElement>(`.gal-carte[data-doc="${CSS.escape(e.id)}"]`)
    const cible = menuOuvert === e.id ? carteNeuve?.querySelector<HTMLButtonElement>('.gal-boutons button:not(:disabled)') : carteNeuve?.querySelector<HTMLButtonElement>('.gal-plus')
    cible?.focus({ preventScroll: true })
  })
  c.appendChild(plus)

  const nom = document.createElement('div')
  nom.className = 'gal-nom'
  nom.textContent = e.nom
  nom.title = 'Cliquer pour renommer'
  const renommer = (): void => {
    if (occupe) return
    const input = document.createElement('input')
    input.type = 'text'
    input.value = e.nom
    input.maxLength = NOM_MAX
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation()
      if (ev.key === 'Enter') input.blur()
      if (ev.key === 'Escape') {
        input.value = e.nom
        input.blur()
      }
    })
    input.addEventListener('pointerdown', (ev) => ev.stopPropagation())
    input.addEventListener('blur', () => {
      const v = input.value.trim().slice(0, NOM_MAX)
      if (v.length > 0 && v !== e.nom) void renommerDoc(e, v)
      else rendre()
    })
    nom.replaceWith(input)
    input.focus()
    input.select()
  }
  // Taper le NOM renomme, comme chez Procreate (le double-clic d'avant y mène aussi).
  nom.addEventListener('click', renommer)
  c.appendChild(nom)

  const meta = document.createElement('div')
  meta.className = 'gal-meta'
  meta.title = `Modifié : ${jour(e.modifie)}`
  // La date RELATIVE (« il y a 2 h », celle de la copie de secours) ; l'absolue
  // reste au `title`.
  poserLectures(meta, [
    ...(estCourant ? [`Ouvert · ${hote?.traits() ?? 0} traits`] : []),
    e.modifie === 0 ? 'Modifié : —' : `Modifié ${depuis(e.modifie)}`,
  ])
  c.appendChild(meta)

  for (const msg of [e.illisible, e.alerte]) {
    if (msg === undefined) continue
    const mal = document.createElement('div')
    mal.className = 'gal-alerte'
    // La CAUSE reste lisible sur la carte (un `title` seul est invisible au
    // toucher et au clavier) ; la phrase complète reste en infobulle et dans l'Aide.
    mal.textContent = msg === e.illisible ? '⚠ Illisible · aucune base associée' : `⚠ ${e.alerteCourt ?? 'Base partagée'}`
    mal.title = msg
    mal.setAttribute('role', 'alert')
    c.appendChild(mal)
  }

  // Les commandes du menu « ⋯ ». ⚠️ `.gal-boutons` et l'ORDRE (Supprimer en
  // DERNIER) sont lus par banc:secours — ils restent.
  const boutons = document.createElement('div')
  boutons.className = 'gal-boutons'
  boutons.setAttribute('role', 'menu')
  const bouton = (
    texteBouton: string,
    titre: string,
    actif: boolean,
    action: () => void,
  ): HTMLButtonElement => {
    const b = document.createElement('button')
    b.textContent = texteBouton
    b.title = titre
    b.setAttribute('role', 'menuitem')
    b.disabled = !actif || occupe
    b.addEventListener('pointerdown', (ev) => ev.stopPropagation())
    b.addEventListener('click', action)
    boutons.appendChild(b)
    return b
  }
  bouton(
    estCourant ? 'Ouvert' : 'Ouvrir',
    estCourant
      ? 'Ce document est déjà ouvert'
      : 'Ouvrir ce document (le document courant est enregistré avant)',
    !estCourant && e.illisible === undefined,
    () => {
      menuOuvert = null
      void ouvrirDoc(e)
    },
  )
  bouton('Renommer', 'Renommer ce document', true, () => {
    menuOuvert = null
    rendre()
    // le NOM de la carte redessinée passe en saisie, comme un tap sur le nom
    grilleEl?.querySelector<HTMLElement>(`.gal-carte[data-doc="${CSS.escape(e.id)}"] .gal-nom`)?.click()
  })
  bouton(
    'Dupliquer',
    'Créer une copie indépendante de ce document',
    e.illisible === undefined,
    () => {
      menuOuvert = null
      void dupliquerDoc(e)
    },
  )
  const arme = supprArmee === e.id
  const sup = bouton(
    arme ? 'Confirmer' : 'Supprimer',
    estCourant
      ? "Impossible : c'est le document ouvert — ouvrez un autre document d'abord"
      : arme
        ? 'Un second clic supprime définitivement ce document'
        : 'Supprimer ce document — un second clic confirmera',
    !estCourant,
    () => {
      if (supprArmee === e.id) {
        desarmerSuppr(false)
        menuOuvert = null
        void supprimerDoc(e)
        return
      }
      desarmerSuppr(false)
      supprArmee = e.id
      supprTimer = setTimeout(() => desarmerSuppr(), 4000)
      hote?.toast(`Supprimer « ${e.nom} » définitivement ? Cliquez « Confirmer »`)
      rendre()
    },
  )
  if (arme) sup.classList.add('arme')
  c.appendChild(boutons)
  return c
}

/**
 * RELIT LA RÉSERVE SUR LE DISQUE et met le cache à jour. Ne redessine rien :
 * chaque appelant sait quand il redessine, et un rendu de plus par lecture en
 * ferait deux par suppression.
 *
 * UNE LECTURE QUI ÉCHOUE NE REMET PAS LE CACHE À `null` : « il n'y a pas de
 * copie » et « je n'ai pas pu savoir » ne sont pas la même chose (leçon n°48).
 * On garde la dernière bonne valeur, comme les vignettes, et on NOMME l'échec.
 */
async function relireSecours(): Promise<void> {
  try {
    secoursConnu = await infoSecours()
  } catch (err) {
    console.warn('[encre] galerie : la réserve de secours est illisible — dernière valeur connue gardée', err)
  }
}

/**
 * LA LIGNE « COPIE DE SECOURS ». Elle n'apparaît QUE s'il y a une copie : une
 * ligne « aucune copie » permanente serait du bruit pour une fonction qui ne
 * sert qu'après un accident. Elle NOMME le document et sa date — « une copie
 * existe » ne dirait pas laquelle — et chacun de ses deux boutons annonce ce
 * qu'il fait.
 *
 * ————— HABILLAGE (T11, constat C.8 de Reda : « on ne sait pas s'il y en a
 * plusieurs, et niveau UX/UI c'est pas très beau ») —————
 *
 * LA PREMIÈRE MOITIÉ DE SA PLAINTE EST UNE QUESTION DE FAIT, et la réponse est
 * « UNE SEULE » : `persist.ts` ne publie qu'une fiche (`FICHE_COURANT`), et une
 * copie neuve écrase l'emplacement que la fiche courante n'occupe pas avant de
 * la remplacer (`FICHE_ATTENTE` n'est jamais visible d'`infoSecours`). Rien
 * dans l'interface ne le disait : « une copie de secours » laissait croire à
 * une réserve qui s'empile, donc à un filet qu'on n'a pas. La ligne l'ÉCRIT
 * maintenant, en toutes lettres — c'est un fait sur la sûreté d'un geste
 * destructeur, pas une décoration.
 *
 * LA SECONDE EST UNE QUESTION DE MATÉRIAU : une phrase nue entre deux boutons
 * au milieu d'une planche de cartes. Elle prend donc la livrée des cartes —
 * un cadre d'aperçu (un glyphe, faute de vignette : une copie brute « ne SAIT
 * pas ce qu'elle contient », cf. `persist.ts`), un titre, le nom en gras, la
 * méta en petit — sans devenir une carte pour autant : elle reste une BANDE en
 * tête de panneau, parce que ce n'est pas un document de plus mais un
 * avertissement sur le dernier qu'on a détruit.
 */
function rendreSecours(): void {
  const zone = secoursEl
  if (zone === null) return
  zone.textContent = ''
  const c = secoursConnu
  zone.hidden = c === null
  if (c === null) return
  const vig = document.createElement('div')
  vig.className = 'gal-secours-vig'
  vig.textContent = '⟲'
  vig.setAttribute('aria-hidden', 'true')
  zone.appendChild(vig)
  const txt = document.createElement('div')
  txt.className = 'gal-secours-txt'
  const titre = document.createElement('div')
  titre.className = 'gal-secours-titre'
  titre.textContent = 'Copie de secours'
  const ligneNom = document.createElement('div')
  const gras = document.createElement('strong')
  gras.textContent = `« ${c.nom} »`
  ligneNom.appendChild(gras)
  /**
   * DES ENREGISTREMENTS, ET ON LE DIT. `InfoSecours.traits` compte les
   * enregistrements du store `strokes`, les effacés compris (le chargement les
   * purge) : écrire « 42 traits » promettrait un document que la restauration
   * ne rendra pas forcément (leçon n°48 — un compte de réserve et un compte de
   * document ne sont pas la même grandeur).
   */
  const meta = document.createElement('span')
  meta.className = 'gal-secours-meta'
  meta.textContent =
    ` · ${c.traits} enregistrement${c.traits > 1 ? 's' : ''} (gommages compris) · `
  ligneNom.appendChild(meta)
  const quand = document.createElement('span')
  quand.className = 'gal-secours-meta'
  quand.textContent = depuis(c.quand)
  quand.title = `Copiée le ${jour(c.quand)}`
  ligneNom.appendChild(quand)
  const regle = document.createElement('div')
  regle.className = 'gal-secours-regle'
  regle.textContent =
    '⚠ Prochaine suppression : remplace le dernier secours'
  regle.setAttribute('role', 'alert')
  txt.append(titre, ligneNom, regle)
  zone.appendChild(txt)
  const bouton = (libelle: string, titre: string, action: () => void): HTMLButtonElement => {
    const b = document.createElement('button')
    b.textContent = libelle
    b.title = titre
    b.disabled = occupe
    b.addEventListener('pointerdown', (ev) => ev.stopPropagation())
    b.addEventListener('click', action)
    zone.appendChild(b)
    return b
  }
  bouton(
    'Restaurer dans un nouveau document',
    `Recréer « ${c.nom} » comme un document NEUF — la copie de secours est gardée`,
    () => void restaurerCopie(),
  )
  const arme = supprArmee === CLEF_JET
  const jeter = bouton(
    arme ? 'Confirmer' : 'Jeter',
    arme
      ? 'Un second clic efface définitivement cette copie'
      : 'Effacer la copie de secours — un second clic confirmera',
    () => {
      if (supprArmee === CLEF_JET) {
        desarmerSuppr(false)
        void jeterCopie()
        return
      }
      desarmerSuppr(false)
      supprArmee = CLEF_JET
      supprTimer = setTimeout(() => desarmerSuppr(), 4000)
      hote?.toast(`Jeter la copie de secours de « ${c.nom} » ? Cliquez « Confirmer » — elle sera perdue`)
      rendre()
    },
  )
  if (arme) jeter.classList.add('arme')
}

function rendre(): void {
  if (grilleEl === null || compteEl === null || noteEl === null) return
  // Cette nouvelle porte respecte le même verrou que les commandes de carte.
  for (const b of el?.querySelectorAll<HTMLButtonElement>('[data-ui-info],[data-ui-aide]') ?? []) {
    if (b.disabled !== occupe) b.disabled = occupe
  }
  rendreSecours()
  grilleEl.textContent = ''
  for (const e of entrees) grilleEl.appendChild(carte(e))
  compteEl.textContent = occupe
    ? 'changement de document…'
    : `${entrees.length} document${entrees.length > 1 ? 's' : ''}`
  const lignes = ['Exportez régulièrement une copie en .encre.']
  if (!indexVivant) {
    lignes.push('⚠ Index de Galerie indisponible', '⚠ Changements du catalogue non enregistrés')
  }
  if (hote?.stockagePersistant() === false) {
    lignes.push('⚠ Stockage non garanti', '⚠ Le navigateur peut les effacer')
  }
  if (alertesIndex.length > 0 && indexVivant) lignes.push(`⚠ Index : ${alertesIndex.length} anomalie(s) · voir l’Aide`)
  poserLectures(noteEl, lignes)
  const details = document.getElementById('gal-details-index')
  if (details !== null) details.textContent = alertesIndex.join('\n')

}

// ------------------------------------------------------------------ opérations

/** Verrou commun des quatre commandes : un geste en cours, une bascule déjà
 * lancée, ou un index mort. Chacune NOMME son refus (règle UX de Reda). */
function refuse(quoi: string): boolean {
  if (hote === null) return true
  if (occupe) {
    hote.toast('Un changement de document est déjà en cours')
    return true
  }
  if (hote.gesteActif()) {
    hote.toast(`Terminez le geste avant de ${quoi}`)
    return true
  }
  if (!indexVivant) {
    hote.toast(`Index de galerie indisponible — impossible de ${quoi}`)
    return true
  }
  return false
}

async function renommerDoc(e: DocEntree, nom: string): Promise<void> {
  if (!indexVivant) {
    hote?.toast('Index de galerie indisponible — le nom ne sera pas retenu')
    rendre()
    return
  }
  const avant = e.nom
  e.nom = nom
  try {
    await ecrireIndex((docs) => docs.put({ ...e }))
    hote?.toast(`Document renommé « ${nom} »`)
  } catch (err) {
    e.nom = avant
    hote?.toast(`Renommage impossible — ${err instanceof Error ? err.message : String(err)}`)
  }
  rendre()
}

/**
 * LA BASCULE. L'ordre des six étapes EST la garantie ; le commentaire de tête
 * du module l'explique en entier. Ici on se contente de le suivre, et de dire
 * ce que chaque étape protège.
 */
async function basculer(base: string, cible: DocEntree | null, quoi: string): Promise<boolean> {
  const h = hote
  if (h === null) return false
  occupe = true
  rendre()
  try {
    // 1. La vignette du document QU'ON QUITTE, tant qu'il est encore chargé.
    await rafraichirCourant()
    // 2. Le filet : une copie .encre complète, EN MÉMOIRE (cf. divergence en
    //    tête de module). Un échec ici ANNULE la bascule — sans filet, on ne
    //    touche pas à la persistance (doctrine 7.3, mur n°7).
    try {
      await h.copieSecurite()
    } catch (err) {
      h.toast(
        `La copie de sécurité a échoué — ${quoi} annulé, votre document est intact (${err instanceof Error ? err.message : String(err)})`,
      )
      return false
    }
    // 3-5. Écritures en attente vidées, base fermée, autre base ouverte et
    //      chargée. Tout est dans `changerBase` : l'échec y rouvre la base
    //      précédente, donc on n'a jamais un moteur sans base.
    const bilan = await h.changerBase(base)
    if (!bilan.ok) {
      h.toast(`Ouverture impossible — ${bilan.erreur ?? 'raison inconnue'}. Vous êtes resté sur votre document.`)
      return false
    }
    // 6. L'index suit seulement MAINTENANT : il ne doit jamais désigner comme
    //    courant un document qui n'a pas réussi à s'ouvrir.
    courantId = cible?.id ?? null
    if (indexVivant && courantId !== null) {
      const id = courantId
      try {
        await ecrireIndex((_docs, meta) => meta.put(id, 'courant'))
      } catch (err) {
        console.warn('[encre] galerie : document courant non enregistré', err)
      }
    }
    h.toast(
      `« ${cible?.nom ?? 'Document'} » ouvert — ${bilan.traits} trait${bilan.traits > 1 ? 's' : ''}, ${bilan.calques} calque${bilan.calques > 1 ? 's' : ''}`,
    )
    return true
  } finally {
    occupe = false
    rendre()
  }
}

async function ouvrirDoc(e: DocEntree): Promise<void> {
  if (refuse('changer de document')) return
  if (e.id === courantId) return
  if (e.illisible !== undefined) {
    hote?.toast(`« ${e.nom} » : ${e.illisible}`)
    return
  }
  desarmerSuppr(false)
  if (await basculer(e.base, e, 'le changement de document')) {
    // Le panneau se referme sur le canvas qu'on vient d'ouvrir : c'est la
    // réponse visible du geste (leçon n°64 — un succès structurel doit se voir).
    closeGalerie()
  }
}

async function nouveauDoc(): Promise<void> {
  if (refuse('créer un document')) return
  desarmerSuppr(false)
  const e: DocEntree = {
    id: nouvelId(),
    nom: `Canvas ${entrees.length + 1}`,
    base: '',
    cree: Date.now(),
    modifie: 0,
    vignette: null,
  }
  e.base = nomBasePour(e.id)
  // L'entrée entre dans l'index AVANT la bascule : si la page mourait entre les
  // deux, on aurait un document vide de trop (visible, supprimable) plutôt
  // qu'une base orpheline que rien ne catalogue.
  try {
    await ecrireIndex((docs) => docs.put({ ...e }))
  } catch (err) {
    hote?.toast(`Création impossible — ${err instanceof Error ? err.message : String(err)}`)
    return
  }
  entrees.unshift(e)
  if (await basculer(e.base, e, 'la création')) {
    closeGalerie()
    return
  }
  // La bascule a échoué : l'entrée ne doit pas rester à désigner une base qui
  // n'a jamais été ouverte. On la retire — l'utilisateur voit un refus, pas un
  // document fantôme de plus à chaque tentative.
  entrees = entrees.filter((x) => x.id !== e.id)
  try {
    await ecrireIndex((docs) => docs.delete(e.id))
  } catch (err) {
    console.warn('[encre] galerie : entrée neuve non retirée', err)
  }
  rendre()
}

async function dupliquerDoc(source: DocEntree): Promise<void> {
  if (refuse('dupliquer un document')) return
  desarmerSuppr(false)
  occupe = true
  rendre()
  try {
    // Si c'est le document OUVERT qu'on copie, ses 800 dernières millisecondes
    // sont encore en mémoire : la copie doit voir le disque à jour, sinon elle
    // naît en retard sur son original.
    if (source.id === courantId) await hote?.viderEcritures()
    const e: DocEntree = {
      id: nouvelId(),
      nom: `${source.nom} copie`.slice(0, NOM_MAX),
      base: '',
      cree: Date.now(),
      modifie: Date.now(),
      vignette: source.vignette,
    }
    e.base = nomBasePour(e.id)
    const traits = await copierBase(source.base, e.base)
    await ecrireIndex((docs) => docs.put({ ...e }))
    entrees.unshift(e)
    hote?.toast(`« ${e.nom} » créé — ${traits} enregistrement${traits > 1 ? 's' : ''} copiés`)
  } catch (err) {
    hote?.toast(`Duplication impossible — ${err instanceof Error ? err.message : String(err)}`)
  } finally {
    occupe = false
    rendre()
  }
}

/**
 * LA DESTRUCTION QUI ABOUTIT APRÈS COUP. `supprimerBase` a rapporté un refus
 * (`blocked`, ou 3 s sans réponse), l'utilisateur a lu « Suppression
 * impossible », puis la fenêtre adverse s'est fermée et la base est morte pour
 * de bon. Le document n'existe plus : la copie gardée en attente est PUBLIÉE,
 * l'entrée quitte le catalogue, et le geste s'annonce — sans quoi la
 * destruction se ferait en silence, sur un panneau qui affiche encore la carte
 * d'un document détruit.
 *
 * LE DOCUMENT ROUVERT ENTRE-TEMPS (A27b, arbitrage G3 tranché) : la copie est
 * PUBLIÉE quand même, et on le DIT. La plateforme met la réouverture EN FILE
 * derrière la destruction en vol : quand ce rappel tire, la base rouverte a été
 * recréée VIDE, et la copie en attente est tout ce qui reste de l'ancien
 * contenu. La refuser en silence — ce que faisait la Task 7 — jetait le filet
 * au seul instant où il servait. L'entrée du catalogue, elle, RESTE : elle
 * désigne le document ouvert, et la retirer laisserait le moteur sur un
 * document que plus rien ne catalogue.
 */
async function succesTardif(e: DocEntree, enAttente: boolean): Promise<void> {
  const rouvert = e.id === courantId
  let copiePrise = false
  if (enAttente) {
    try {
      await promouvoirSecours(e.base)
      copiePrise = true
    } catch (err) {
      console.warn(`[encre] galerie : la copie tardive de « ${e.nom} » n’a pas pu être publiée`, err)
    }
  }
  if (!rouvert) {
    try {
      await ecrireIndex((docs) => docs.delete(e.id))
    } catch (err) {
      console.warn(`[encre] galerie : « ${e.nom} » détruit, entrée non retirée du catalogue`, err)
    }
    entrees = entrees.filter((x) => x.id !== e.id)
  }
  // CE RAPPEL TIRE À UN INSTANT QUE PERSONNE NE CHOISIT — peut-être pendant un
  // trait. `rendre()` reconstruit toute la grille, une vignette par document, et
  // `relireSecours` rouvre une base : on ne les paye que si le panneau est
  // OUVERT (motif de `rafraichirCourant`). Fermé, la grille sera recalculée à la
  // prochaine ouverture, qui relit aussi la réserve.
  if (ouvert) await relireSecours()
  if (ouvert) rendre()
  const fin = copiePrise
    ? 'une copie de secours est gardée'
    : 'aucune copie de secours n’a pu être gardée'
  hote?.toast(
    rouvert
      ? `« ${e.nom} » a finalement été détruit après le refus — ${fin}${copiePrise ? ', restaure-la depuis la Galerie' : ''}`
      : `« ${e.nom} » supprimé tardivement — ${fin}`,
  )
}

/** Le corps de la suppression, inchangé — appelé SOUS le verrou d'écriture. */
async function detruireDoc(e: DocEntree): Promise<void> {
  /** Une copie de secours a-t-elle été prise pour CETTE suppression ? Une
   * variable locale, et pas un état de module : elle ne survit pas à l'appel,
   * donc aucune sortie de geste n'a à la remettre à faux. Elle ne sert qu'à
   * dire la vérité dans le toast — « supprimé » ne dit pas la même chose selon
   * qu'il reste une copie ou non. */
  let copiePrise = false
  try {
    if (e.base !== '') {
      /**
       * A27 — LA COPIE AVANT LA DESTRUCTION, et c'est le seul geste de cette
       * application qui détruise un document pour de bon. La bascule prend déjà
       * une copie depuis la 7.4 (en mémoire de session, ce qui suffit là où
       * rien n'est détruit) ; la suppression, elle, appelait `deleteDatabase`
       * sans rien laisser derrière — le mur n°7 de la vague 7, et la leçon n°36
       * a déjà coûté un trait à Reda.
       *
       * Un ÉCHEC DE COPIE ANNULE LA SUPPRESSION. C'est l'ordre qui fait la
       * garantie : détruire d'abord et copier ensuite serait une copie de ce
       * qui n'existe plus, et copier « au mieux » sans vérifier serait une
       * promesse qu'on ne tient pas.
       *
       * L'EXCEPTION, et elle est nommée : une base ABSENTE n'est pas un échec
       * de copie, c'est une absence de sujet. Refuser d'y toucher enfermerait
       * l'utilisateur avec une ligne fantôme qu'aucun geste ne peut plus
       * retirer. On supprime alors le catalogue, et on le DIT.
       */
      let enAttente = false
      try {
        await ecrireSecours(e.base, e.nom)
        enAttente = true
      } catch (err) {
        if (!(err instanceof SecoursSansSource)) {
          // LE REFUS DIT SA SORTIE. Le cas le plus probable est le disque plein
          // (la réserve occupe jusqu'à deux fois le document pendant la copie) :
          // la ligne « Copie de secours », en haut de ce panneau, jette la copie
          // déjà en réserve et rend sa place. Un refus sans issue enfermerait
          // l'utilisateur avec un document qu'il ne peut plus supprimer.
          hote?.toast(
            `Suppression annulée — la copie de secours a échoué (${err instanceof Error ? err.message : String(err)})` +
              ` — jetez la copie déjà en réserve (ligne « Copie de secours », en haut) pour faire de la place`,
          )
          return
        }
        console.warn(`[encre] galerie : « ${e.nom} » supprimé sans copie —`, err)
      }
      const r = await supprimerBase(e.base, () => {
        void succesTardif(e, enAttente)
      })
      if (!r.ok) {
        /**
         * LA COPIE EST GARDÉE, et c'est le correctif : la plateforme NE
         * GARANTIT PAS que rien n'a été détruit. Sur `blocked` comme sur le
         * délai, la requête reste vivante et la base peut mourir une seconde
         * plus tard — jeter la copie ici, c'est désarmer le filet juste avant
         * le moment où il sert. Elle ne coûte rien : `infoSecours` ne lit que
         * la fiche publiée, donc une attente qui ne sera jamais promue reste
         * invisible, et le prochain `ecrireSecours` vide son emplacement.
         */
        hote?.toast(`Suppression impossible — ${r.erreur ?? 'raison inconnue'}`)
        return
      }
      if (enAttente) {
        // La base n'existe plus : la copie devient la réserve. Un échec de
        // publication laisse le document détruit sans filet — il se DIT, mais
        // il ne peut plus rien annuler.
        try {
          await promouvoirSecours(e.base)
          copiePrise = true
        } catch (err) {
          console.warn(`[encre] galerie : la copie de « ${e.nom} » n’a pas pu être publiée`, err)
        }
      }
    }
    await ecrireIndex((docs) => docs.delete(e.id))
    entrees = entrees.filter((x) => x.id !== e.id)
    hote?.toast(
      copiePrise
        ? `« ${e.nom} » supprimé — une copie de secours est gardée jusqu’à la prochaine suppression`
        : `« ${e.nom} » supprimé — aucune copie de secours n’a pu être gardée`,
    )
  } catch (err) {
    hote?.toast(`Suppression impossible — ${err instanceof Error ? err.message : String(err)}`)
  }
}

/**
 * SUPPRESSION — refusée sur le document OUVERT, et c'est un choix.
 *
 * L'alternative (basculer d'abord, supprimer ensuite) enchaîne deux opérations
 * structurelles dont la seconde est irréversible, et elle oblige le programme à
 * répondre tout seul à « basculer vers lequel ? ». Le refus, lui, est à un clic
 * d'être levé par l'utilisateur (ouvre un autre document, puis supprime), il ne
 * devine rien, et il rend IMPOSSIBLE par construction l'état « aucun document ».
 * Il colle en plus à la plateforme : `deleteDatabase` sur une connexion ouverte
 * BLOQUE.
 */
async function supprimerDoc(e: DocEntree): Promise<void> {
  // `rendre()` sur CHAQUE sortie anticipée (garde, round 2) : le clic
  // « Confirmer » a déjà désarmé la carte SANS redessiner (`desarmerSuppr(false)`,
  // qui compte sur nous) — sans ce redessin ici, la carte reste affichée
  // « Confirmer »/`arme` alors qu'elle est désarmée en mémoire (indicateur qui
  // ment), et un clic dessus la RÉARME au lieu de confirmer quoi que ce soit.
  if (refuse('supprimer un document')) {
    rendre()
    return
  }
  if (e.id === courantId) {
    hote?.toast(`« ${e.nom} » est le document ouvert — ouvrez-en un autre avant de le supprimer`)
    rendre()
    return
  }
  if (e.alerte !== undefined) {
    // Base PARTAGÉE : effacer la base emporterait le document de l'autre ligne.
    // On ne retire que la ligne, et on le DIT — un « supprimé » qui laisse la
    // base en place doit s'annoncer, sinon le compte ne tombera jamais juste.
    try {
      await ecrireIndex((docs) => docs.delete(e.id))
      entrees = entrees.filter((x) => x.id !== e.id)
      hote?.toast(`« ${e.nom} » retiré du catalogue — sa base est partagée, elle est laissée intacte`)
    } catch (err) {
      hote?.toast(`Suppression impossible — ${err instanceof Error ? err.message : String(err)}`)
    }
    rendre()
    return
  }
  /**
   * MESSAGE FAUX (garde, round 1) : si le document OUVERT dans cet onglet
   * partage la MÊME base que `e` (deux entrées d'index sur une base abîmée —
   * une seule porte `alerte`, l'autre peut être celle qu'on tente de
   * supprimer), le verrou d'écriture est déjà tenu par CET onglet ; tenter de
   * le reprendre échouerait et annoncerait « ouvert dans un autre onglet »,
   * ce qui serait faux : il est ouvert ICI. Sortir AVANT `occupe = true`.
   */
  const ouvert = entrees.find((x) => x.id === courantId)
  if (ouvert !== undefined && ouvert.base === e.base && e.base !== '') {
    hote?.toast(`« ${e.nom} » partage sa base avec le document ouvert — ouvrez un autre document d'abord`)
    rendre()
    return
  }
  occupe = true
  rendre()
  try {
    // Base vide = rien à verrouiller (entrée sans base) : chemin d'avant.
    const libre = e.base === '' ? (await detruireDoc(e), true) : await sousVerrouEcriture(e.base, () => detruireDoc(e))
    if (!libre) {
      hote?.toast(`« ${e.nom} » est ouvert dans un autre onglet — fermez-le, puis réessayez`)
    }
  } catch (err) {
    // ÉCHEC MUET (garde, round 1) : si `navigator.locks.request` REJETTE (API
    // refusée par le navigateur, ex. `SecurityError`), `detruireDoc` n'a pas
    // tourné — rien n'a été détruit, mais sans ce `catch` l'exception sortait
    // en silence (l'appelant fait `void supprimerDoc(e)`). Un geste destructif
    // qui échoue doit se DIRE, jamais se taire.
    hote?.toast(`Suppression impossible — ${err instanceof Error ? err.message : String(err)}`)
  } finally {
    // DANS LE `finally`, donc sur TOUTES les sorties : le cache de la ligne de
    // secours ne doit jamais survivre d'un geste au suivant.
    await relireSecours()
    occupe = false
    rendre()
  }
}

/**
 * RESTAURER — la copie repart dans un document NEUF, et c'est le seul geste
 * possible : la base d'origine a été détruite, la réécrire sous son nom ferait
 * croire à un retour en arrière alors que c'est une COPIE qui revient. Le
 * document restauré entre au catalogue et attend dans la grille ; on ne bascule
 * pas dessus, parce qu'une restauration et un changement de document sont deux
 * opérations structurelles et qu'on n'en enchaîne pas deux sur un clic.
 *
 * LA COPIE N'EST PAS JETÉE. Une restauration qui consommerait le filet ferait
 * du premier essai le seul ; c'est « Jeter », explicite et en deux temps, qui
 * vide la réserve.
 */
async function restaurerCopie(): Promise<void> {
  if (refuse('restaurer la copie de secours')) return
  const c = secoursConnu
  if (c === null) return
  desarmerSuppr(false)
  occupe = true
  rendre()
  const e: DocEntree = {
    id: nouvelId(),
    nom: `${c.nom} (restauré)`.slice(0, NOM_MAX),
    base: '',
    cree: Date.now(),
    modifie: Date.now(),
    vignette: null,
  }
  e.base = nomBasePour(e.id)
  /** La base a-t-elle été ÉCRITE ? Elle décide du nettoyage : `restaurerSecours`
   * efface elle-même la base qu'elle n'a pas su remplir, donc n'effacer que si
   * elle a RÉUSSI — sinon on détruirait deux fois, ou pire, une base qu'un autre
   * appel vient de créer sous le même nom. */
  let ecrite = false
  try {
    // La base D'ABORD, le catalogue ENSUITE : une entrée qui désignerait une
    // base que la restauration n'a pas pu écrire serait une ligne fantôme de
    // plus (le motif inverse de `nouveauDoc`, où c'est la bascule qui décide).
    const { traits } = await restaurerSecours(e.base)
    ecrite = true
    await ecrireIndex((docs) => docs.put({ ...e }))
    entrees.unshift(e)
    hote?.toast(
      `« ${e.nom} » restauré — ${traits} enregistrement${traits > 1 ? 's' : ''} ; la copie de secours est gardée`,
    )
  } catch (err) {
    /**
     * PAS D'ORPHELINE. Si la restauration a réussi et que c'est le CATALOGUE qui
     * a refusé (son cas d'échec le plus probable est le quota, celui-là même
     * qu'on essaie de libérer), la base est sur le disque et plus rien ne la
     * désigne : aucun geste de l'interface ne peut la retrouver, et chaque
     * nouvel essai en créerait une de plus. On l'efface, en écoutant les TROIS
     * issues ; et si l'effacement échoue à son tour, on la NOMME dans le toast
     * plutôt que dans une console que personne ne lit (motif de `restaurerSecours`).
     */
    let suite = ''
    if (ecrite) {
      const dite = `la base « ${e.base} », restaurée mais NON cataloguée,`
      await new Promise<void>((fini) => {
        const sup = indexedDB.deleteDatabase(e.base)
        sup.onsuccess = () => fini()
        sup.onerror = () => {
          suite = ` (et ${dite} n’a pas pu être effacée)`
          fini()
        }
        sup.onblocked = () => {
          suite = ` (et ${dite} est restée : une autre fenêtre la tient)`
          fini()
        }
      })
      if (suite !== '') console.warn(`[encre] galerie : restauration ratée${suite}`)
    }
    hote?.toast(`Restauration impossible — ${err instanceof Error ? err.message : String(err)}${suite}`)
  } finally {
    await relireSecours()
    occupe = false
    rendre()
  }
}

/**
 * JETER — la SORTIE de la réserve, et elle est irréversible : deux temps, comme
 * la suppression d'un document (c'est la dernière copie d'un document déjà
 * détruit).
 *
 * Elle ne passe PAS par `refuse()` : celui-ci exige un index de galerie vivant,
 * or jeter la réserve n'écrit pas une ligne de catalogue. Un index mort
 * interdirait la seule sortie d'un état — exactement ce que la règle UX de Reda
 * refuse, et c'est aussi ce qu'on propose quand le disque est plein. Mais ne pas
 * appeler `refuse()` n'autorise pas à lâcher ses DEUX AUTRES verrous : le filet
 * de `pointerdown` du panneau empêche un geste de DÉMARRER, pas d'être DÉJÀ en
 * cours quand le panneau s'ouvre (stylet dans une main, trackpad dans l'autre —
 * la machine de Reda). Vider une base et reconstruire deux fois la grille
 * pendant que le trait doit rester sous la pointe est exactement l'interdit.
 */
async function jeterCopie(): Promise<void> {
  if (hote === null || occupe) return
  if (hote.gesteActif()) {
    hote.toast('Terminez le geste avant de jeter la copie de secours')
    return
  }
  const c = secoursConnu
  if (c === null) return
  occupe = true
  rendre()
  try {
    await oublierSecours()
    hote.toast(`Copie de secours de « ${c.nom} » jetée — sa place est rendue`)
  } catch (err) {
    hote.toast(`Rejet impossible — ${err instanceof Error ? err.message : String(err)}`)
  } finally {
    await relireSecours()
    occupe = false
    rendre()
  }
}

// ---------------------------------------------------------------- installation

export function installGalerie(h: GalerieHote): void {
  hote = h
  el = document.getElementById('galerie') as HTMLDivElement | null
  grilleEl = document.getElementById('gal-grille')
  compteEl = document.getElementById('gal-compte')
  noteEl = document.getElementById('gal-note')
  // La ligne de secours n'est pas un gardien : absente du DOM, la Galerie
  // s'ouvre quand même (`rendreSecours` sort tout de suite).
  secoursEl = document.getElementById('gal-secours')
  btnGalerie = document.getElementById('btn-galerie') as HTMLButtonElement | null
  if (el === null || grilleEl === null || compteEl === null || noteEl === null || btnGalerie === null) {
    console.warn('[encre] Galerie : coquille absente du DOM')
    return
  }
  enregistrerPanneauPlein(closeGalerie, galerieOuverte)
  btnGalerie.disabled = false
  btnGalerie.title = 'Galerie — vos documents (ouvrir, créer, dupliquer)'
  // Même câblage que les autres boutons de la barre haute : `stopPropagation`
  // parce qu'un tap d'interface ne doit jamais atteindre les filets
  // `window.pointer*` de main.ts (leçon n°70).
  btnGalerie.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    toggleGalerie()
  })
  document.getElementById('gal-fermer')?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    closeGalerie(true)
  })
  document.getElementById('gal-nouveau')?.addEventListener('click', () => void nouveauDoc())
  // Un appui AILLEURS dans la Galerie referme le menu « ⋯ » ouvert (les boutons
  // du menu et le ⋯ lui-même arrêtent leur `pointerdown`, ils n'arrivent pas ici).
  el.addEventListener('pointerdown', () => {
    fermerMenu()
  })
  /**
   * LE CLAVIER DE LA GALERIE PLEIN ÉCRAN, en CAPTURE et seulement ouverte (une
   * comparaison quand elle est fermée — c'est-à-dire pendant qu'on dessine) :
   *  - Échap referme d'abord le menu « ⋯ » (le focus revient à son ⋯) ; le
   *    second Échap, laissé passer, referme la Galerie : c'est la garde clavier
   *    de main.ts (`panneauPleinGardeClavier`), AVANT le dégradé et tout mode
   *    caché dessous. Ici, aucun `stopPropagation` hors de ce menu : Entrée et
   *    Espace d'une vignette, l'Échap du renommage ont leurs propres écouteurs ;
   *  - Tab tourne DANS la Galerie : elle couvre tout, rien de ce qui est dessous
   *    ne doit recevoir le focus.
   */
  document.addEventListener(
    'keydown',
    (ev) => {
      if (!ouvert || el === null) return
      if (ev.key === 'Escape' && menuOuvert !== null) {
        const id = menuOuvert
        fermerMenu()
        grilleEl?.querySelector<HTMLElement>(`.gal-carte[data-doc="${CSS.escape(id)}"] .gal-plus`)?.focus({ preventScroll: true })
        ev.preventDefault()
        ev.stopPropagation()
        return
      }
      if (ev.key !== 'Tab') return
      const cibles = [...el.querySelectorAll<HTMLElement>('button, input, [tabindex="0"]')].filter(
        (x) => !(x as HTMLButtonElement).disabled && x.getClientRects().length > 0,
      )
      if (cibles.length === 0) return
      const i = cibles.indexOf(document.activeElement as HTMLElement)
      const suivant = ev.shiftKey ? (i <= 0 ? cibles.length - 1 : i - 1) : i === -1 || i === cibles.length - 1 ? 0 : i + 1
      ev.preventDefault()
      cibles[suivant]!.focus()
    },
    true,
  )
  /**
   * Clic DEHORS = fermer, et RIEN d'autre : en phase de CAPTURE, avec arrêt de
   * propagation, pour que ce clic-là ne dépose pas un trait sous le panneau
   * qu'il vient de refermer (même filet que l'aide-mémoire et le Studio). Le
   * early-return sur le booléen de module garde le posé d'un trait à exactement
   * une comparaison quand la Galerie est fermée — c'est-à-dire toujours,
   * pendant qu'on dessine.
   *
   * C'est aussi ce filet qui fait le SECOND TAP du bouton Galerie (même
   * mécanique que « modifier » pour le Studio) : le bouton est « dehors », donc
   * le clic ferme ici et n'atteint jamais `toggleGalerie`, qui rouvrirait.
   */
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (!ouvert || el === null) return
      if (el.contains(ev.target as Node)) return
      ev.stopPropagation()
      ev.preventDefault()
      closeGalerie(true)
    },
    true,
  )
}

/** La Galerie n'a pas pu s'installer (mode banc `?seed=`, ou persistance
 * indisponible) : le bouton reste éteint et DIT pourquoi, plutôt que d'être un
 * bouton mort (règle UX de Reda — les refus s'annoncent). */
export function galerieIndisponible(raison: string): void {
  const b = document.getElementById('btn-galerie') as HTMLButtonElement | null
  if (b === null) return
  b.disabled = true
  b.title = `Galerie indisponible — ${raison}`
}

// --------------------------------------------------------------------- banc

/** Lecture d'état pour le banc et pour le gate. Une VUE, jamais un second
 * état : tout ce qu'elle rend est lu là où l'application le lit. */
export function galerieEtat(): {
  indexVivant: boolean
  courant: string | null
  occupe: boolean
  ouvert: boolean
  alertes: string[]
  docs: Array<{
    id: string
    nom: string
    base: string
    modifie: number
    vignette: number
    illisible: string | null
    alerte: string | null
  }>
} {
  return {
    indexVivant,
    courant: courantId,
    occupe,
    ouvert,
    alertes: [...alertesIndex],
    docs: entrees.map((e) => ({
      id: e.id,
      nom: e.nom,
      base: e.base,
      modifie: e.modifie,
      // La LONGUEUR de la vignette, pas la vignette : un banc qui imprimerait
      // 20 dataURL en console noierait tout le reste.
      vignette: e.vignette === null ? 0 : e.vignette.length,
      illisible: e.illisible ?? null,
      alerte: e.alerte ?? null,
    })),
  }
}

/** Les quatre commandes, par le MÊME chemin que les boutons (jamais un second :
 * un banc qui appellerait les primitives prouverait quelque chose que
 * l'utilisateur ne peut pas déclencher). */
export const galerieBanc = {
  ouvrir: (id: string): Promise<void> => {
    const e = entrees.find((x) => x.id === id)
    return e ? ouvrirDoc(e) : Promise.resolve()
  },
  nouveau: (): Promise<void> => nouveauDoc(),
  dupliquer: (id: string): Promise<void> => {
    const e = entrees.find((x) => x.id === id)
    return e ? dupliquerDoc(e) : Promise.resolve()
  },
  supprimer: (id: string): Promise<void> => {
    const e = entrees.find((x) => x.id === id)
    return e ? supprimerDoc(e) : Promise.resolve()
  },
  renommer: (id: string, nom: string): Promise<void> => {
    const e = entrees.find((x) => x.id === id)
    return e ? renommerDoc(e, nom) : Promise.resolve()
  },
  rafraichir: (): Promise<boolean> => rafraichirCourant(),
  /** Panneau ouvert/fermé par le banc, sans passer par un `pointerdown`
   * synthétique (leçon n°22 : Chrome arrondit les coordonnées). */
  panneau: (): void => toggleGalerie(),
}
