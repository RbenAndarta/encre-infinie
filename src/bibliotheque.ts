/**
 * LA BIBLIOTHÈQUE VIVANTE (moteur de brosses, L1) — les brosses PERSO sur le
 * disque, et la liste des brosses récentes. DOM pur, hors chemin chaud : lue au
 * démarrage, écrite aux gestes de la bibliothèque (dupliquer, renommer,
 * supprimer) et aux points de REPOS d'un réglage — jamais par frame ni par point.
 *
 * UNE BASE À PART (`encre-brosses`), et c'est la décision de la tranche : une
 * brosse n'appartient à aucun document (chez Procreate, la bibliothèque est celle
 * de l'application). Rangée dans la base d'un document, elle aurait suivi la
 * Galerie (copie, suppression), le `.encre` et la montée de version paresseuse
 * des genres (ColorDrop T2) ; ici, un document — base comme fichier — reste
 * identique à l'octet, qu'on ait des brosses perso ou non. Et la base n'est CRÉÉE
 * qu'à la première brosse perso : une installation qui n'en a pas n'en voit pas.
 *
 * Ce module ne connaît pas la FORME des réglages (le `Preset` de `tools.ts`) :
 * il range une enveloppe et la relit défensivement ; les réglages, eux, sont
 * validés par `tools.ts` avec la règle de la mémoire de brosse (`relirePreset`) —
 * une seule règle pour tout ce qui relit un réglage (leçon n°60).
 */

import type { BrushKind, IdPerso } from './types'

/** Le nom de la base — une donnée du format, comme `BASE_DEFAUT`. */
export const BASE_BROSSES = 'encre-brosses'
const VERSION = 1
const MAGASIN = 'brosses'
/** Les brosses récentes (Procreate : le set « Recent », 8 au plus) — un réglage
 * d'INTERFACE, donc `localStorage`, comme le mode de sélection. */
const LS_RECENTES = 'encre-brosses-recentes-v1'
export const RECENTES_N = 8
/** Longueur maximale d'un nom de brosse (celle d'une zone de sélection). */
export const NOM_BROSSE_MAX = 40

/**
 * UNE BROSSE PERSO, telle que le disque la porte — l'enveloppe de `.encrebrosse`
 * (spec § 3.3), réduite à ce que L1 sait faire. `R` = la forme des réglages : un
 * `Preset` de `tools.ts` en mémoire, `unknown` à la relecture (avant validation).
 *
 * - `moteur` : la brosse d'usine dont elle descend — bornes de taille, réponse à
 *   la pression, ruban ou couverture. Immuable (on ne change pas de moteur, on
 *   duplique une autre brosse).
 * - `reglages` : l'état COURANT (le Studio l'édite) ; `retour` : le POINT DE
 *   RETOUR, l'état à la création — « Réinitialiser » y ramène, jamais à l'usine
 *   du moteur (ce serait défaire la brosse elle-même).
 * - `memoires` : ses quatre emplacements de mémoire (Brush Size Memory).
 */
export interface BrosseDef<R = unknown> {
  format: 'encre-brosse'
  version: 1
  id: IdPerso
  nom: string
  famille: string
  moteur: BrushKind
  /** Horodatage de création (ms) — l'ordre d'affichage dans sa famille. */
  creee: number
  reglages: R
  retour: R
  memoires: Array<R | null>
}

/** Le nom NORMALISÉ — celui qui sera rangé et affiché ; vide = refus de l'appelant. */
export function nomBrosseNormalise(nom: string): string {
  return nom.replace(/\s+/g, ' ').trim().slice(0, NOM_BROSSE_MAX)
}

/** Un identifiant neuf, qu'aucune brosse connue ne porte. */
export function nouvelIdPerso(pris: (id: IdPerso) => boolean): IdPerso {
  for (;;) {
    const id: IdPerso = `perso-${Date.now().toString(36)}-${Math.floor(Math.random() * 36 ** 4).toString(36)}`
    if (!pris(id)) return id
  }
}

/**
 * RELECTURE DÉFENSIVE de l'enveloppe (leçon n°80) : chaque champ est vérifié,
 * rien n'est accepté sur parole. Rend la raison du refus — NOMMÉE par l'appelant,
 * jamais un rejet muet : une brosse qu'on ne peut pas relire est une brosse que
 * l'utilisateur doit savoir perdue. Le contenu des réglages (`reglages`,
 * `retour`, `memoires`) n'est PAS validé ici (cf. l'en-tête du module).
 */
export function relireEnveloppe(brut: unknown, moteurConnu: (m: string) => m is BrushKind): BrosseDef | string {
  if (brut === null || typeof brut !== 'object') return 'enregistrement illisible'
  const r = brut as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id.startsWith('perso-')) return 'identifiant absent ou invalide'
  if (r.format !== 'encre-brosse') return `« ${r.id} » : format inconnu`
  if (r.version !== 1) return `« ${r.id} » : écrite par une version plus récente de l’application`
  if (typeof r.moteur !== 'string' || !moteurConnu(r.moteur)) return `« ${r.id} » : brosse d’origine inconnue (${String(r.moteur)})`
  const nom = typeof r.nom === 'string' ? nomBrosseNormalise(r.nom) : ''
  return {
    format: 'encre-brosse',
    version: 1,
    id: r.id as IdPerso,
    nom: nom.length > 0 ? nom : 'Brosse sans nom',
    famille: typeof r.famille === 'string' ? r.famille : '',
    moteur: r.moteur,
    creee: typeof r.creee === 'number' && Number.isFinite(r.creee) ? r.creee : 0,
    reglages: r.reglages,
    retour: r.retour,
    memoires: Array.isArray(r.memoires) ? r.memoires : [],
  }
}

/* ─────────────────────────── la base ─────────────────────────── */

/** La connexion, ouverte à la première demande et gardée. `null` = à ouvrir. */
let connexion: Promise<IDBDatabase> | null = null

/**
 * OUVRE la base, BORNÉE à 10 s (leçon n°187 : une ouverture bloquée par un autre
 * onglet met en file toute ouverture suivante, sans `blocked` — une ouverture
 * saine prend ~1 ms). Rend la main à toute montée d'un autre onglet
 * (`onversionchange` → fermeture) au lieu de la bloquer à son tour.
 */
function ouvrir(): Promise<IDBDatabase> {
  if (connexion !== null) return connexion
  const p = new Promise<IDBDatabase>((resolve, reject) => {
    let fini = false
    const borne = setTimeout(() => {
      if (fini) return
      fini = true
      reject(new Error('la base des brosses ne répond pas (10 s) — un autre onglet la tient peut-être'))
    }, 10000)
    const req = indexedDB.open(BASE_BROSSES, VERSION)
    req.onupgradeneeded = () => {
      const d = req.result
      if (!d.objectStoreNames.contains(MAGASIN)) d.createObjectStore(MAGASIN, { keyPath: 'id' })
    }
    req.onsuccess = () => {
      const d = req.result
      d.onversionchange = () => {
        d.close()
        if (connexion === p) connexion = null
      }
      if (fini) {
        d.close()
        return
      }
      fini = true
      clearTimeout(borne)
      resolve(d)
    }
    req.onerror = () => {
      if (fini) return
      fini = true
      clearTimeout(borne)
      reject(req.error ?? new Error('ouverture de la base des brosses refusée'))
    }
  })
  connexion = p
  // Un échec n'est pas gardé : la prochaine demande retente.
  p.catch(() => {
    if (connexion === p) connexion = null
  })
  return p
}

/**
 * Toutes les brosses perso, BRUTES (à relire par `relireEnveloppe`). Une
 * installation sans brosse perso n'a pas de base : on ne la crée pas pour la lire
 * (`indexedDB.databases`, là où il existe ; ailleurs l'ouverture la crée vide,
 * sans conséquence).
 */
export async function chargerBrosses(): Promise<unknown[]> {
  if (typeof indexedDB === 'undefined') return []
  if (typeof indexedDB.databases === 'function') {
    const bases = await indexedDB.databases()
    if (!bases.some((b) => b.name === BASE_BROSSES)) return []
  }
  const d = await ouvrir()
  return new Promise<unknown[]>((resolve, reject) => {
    const tx = d.transaction(MAGASIN, 'readonly')
    const q = tx.objectStore(MAGASIN).getAll()
    tx.oncomplete = () => resolve(q.result as unknown[])
    tx.onerror = () => reject(tx.error ?? new Error('lecture de la base des brosses refusée'))
    tx.onabort = () => reject(tx.error ?? new Error('lecture de la base des brosses avortée'))
  })
}

/** Une écriture, attendue jusqu'à son `complete` — l'appelant ne dit jamais
 * « enregistrée » avant que le disque l'ait acceptée (leçon n°167). */
function ecrire(fn: (m: IDBObjectStore) => void): Promise<void> {
  return ouvrir().then(
    (d) =>
      new Promise<void>((resolve, reject) => {
        const tx = d.transaction(MAGASIN, 'readwrite')
        fn(tx.objectStore(MAGASIN))
        /**
         * VALIDÉE SANS ATTENDRE LA FIN DE LA TÂCHE — la doctrine d'`ecrireMaintenant`
         * (persist.ts). Sans elle, l'écriture lancée par `visibilitychange` /
         * `pagehide` au rechargement (F5, « Recharger » d'A30/A57) mourait avec le
         * document avant l'auto-validation : le dernier réglage d'une brosse perso
         * était PERDU (garde L1 : 0 sur 5). La requête est unique et déjà posée —
         * rien ne s'enchaîne dans un `onsuccess` —, donc `commit()` vient bien
         * APRÈS la dernière requête (leçon n°163).
         */
        tx.commit()
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error ?? new Error('écriture de la base des brosses refusée'))
        tx.onabort = () => reject(tx.error ?? new Error('écriture de la base des brosses avortée'))
      }),
  )
}

export function ecrireBrosse(def: BrosseDef): Promise<void> {
  return ecrire((m) => m.put(def))
}

export function effacerBrosse(id: IdPerso): Promise<void> {
  return ecrire((m) => m.delete(id))
}

/* ─────────────────────────── les récentes ─────────────────────────── */

/** Relecture DÉFENSIVE : des chaînes, sans doublon, huit au plus. Les identifiants
 * inconnus sont GARDÉS ici (une brosse perso n'est connue qu'après le chargement
 * asynchrone de la base) ; c'est l'appelant qui purge, une fois la base lue. */
export function lireRecentes(): string[] {
  try {
    const brut = localStorage.getItem(LS_RECENTES)
    if (brut === null) return []
    const o = JSON.parse(brut) as unknown
    if (!Array.isArray(o)) return []
    const out: string[] = []
    for (const x of o) if (typeof x === 'string' && !out.includes(x) && out.length < RECENTES_N) out.push(x)
    return out
  } catch {
    return []
  }
}

export function ecrireRecentes(ids: readonly string[]): void {
  try {
    localStorage.setItem(LS_RECENTES, JSON.stringify(ids.slice(0, RECENTES_N)))
  } catch {
    // navigation privée, quota : la liste vit le temps de la session
  }
}
