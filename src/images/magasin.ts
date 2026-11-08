/**
 * LE MAGASIN D'IMAGES (calque-image, T1 ; spec § 5) — les ORIGINAUX importés,
 * rangés UNE fois sous leur EMPREINTE (SHA-256 des octets d'origine) dans le
 * magasin `images` de la base du document. Aucun objet du document ici (T2),
 * aucun rendu (T3) : les DONNÉES d'une image, comme les points sont celles d'un
 * trait.
 *
 * ─── Ce que fait un import (`importer`) ───
 *  1. empreinte des octets (`crypto.subtle`, hors chemin chaud : un import est un
 *     geste d'interface) — l'anti-pattern « hash du document dans la boucle de
 *     dessin » n'est pas concerné : on hache UN fichier, une fois ;
 *  2. déjà connu (index, ou import du même fichier en vol) → le même original,
 *     rien d'écrit (dé-duplication) ;
 *  3. décodage dans le Worker (`decodeur.worker.ts`) : taille orientée, `opaque`,
 *     vignette ; illisible → refus NOMMÉ, rien d'écrit ;
 *  4. place sur le disque (`navigator.storage.estimate`) AVANT toute écriture —
 *     et avant la montée de la base : un refus chiffré ne laisse rien derrière
 *     lui, pas même une base passée en v2 pour rien ;
 *  5. écriture dans SA transaction (`Persistence.ecrireOriginal`, qui monte la
 *     base en v2 à la première image) ; l'index n'apprend l'original qu'une fois
 *     le disque d'accord — jamais deux espaces sans ré-alignement (leçon n°36).
 *
 * Base qui n'écrit pas (mode semis, lecture seule) : l'original reste en MÉMOIRE
 * pour la session, comme les traits de ces onglets-là.
 *
 * ─── Le jeton de document ───
 * `charger` (ouverture, bascule de Galerie) change le document sous les pieds
 * d'un import en vol : son résultat appartient au document qui l'a DEMANDÉ. Le
 * jeton le refuse au lieu de l'indexer chez le suivant (leçon n°49 : toute sortie
 * de l'état transitoire « import en vol » est couverte — succès, refus, bascule).
 */
import { USAGE_CALQUE, type FicheImage, type ImageStockee, type Persistence } from '../persist'
import type { DemandeDecodeur, ReponseDecodeur } from './decodeur.worker'
import { empreinteDisponible, empreinteOctets } from './empreinte'

/** Un original de plus de 100 Mo est refusé avant toute lecture (spec § 1.5). */
const TAILLE_MAX = 100 * 1048576
/** Marge laissée au disque au-delà de l'original et de sa vignette. */
const MARGE_DISQUE = 1048576
/**
 * L'ÉCHÉANCE D'UNE DEMANDE AU DÉCODEUR (garde T1) — un Worker qui ne répond plus
 * (plantage muet, décodeur du navigateur figé) laissait l'import EN VOL pour
 * toujours : la promesse ne se réglait jamais (n°187). Très au-delà d'un décodage
 * sain (48 Mpx ≈ 1 s sur l'Air, T0) ; à l'échéance, le Worker est TERMINÉ, chaque
 * demande en attente reçoit son refus, et l'import suivant en crée un neuf.
 */
const ECHEANCE_DECODEUR_MS = 60_000

export type ResultatImport =
  | { ok: true; img: string; w: number; h: number; opaque: boolean; orientation: number; type: string; deja: boolean }
  | { ok: false; raison: string }

/** Un original prêt pour le `.encre` (la région des originaux, spec § 5.5). */
export interface OriginalPourEncre {
  img: string
  type: string
  w: number
  h: number
  orientation: number
  opaque: boolean
  nom: string
  usages: string[]
  octets: Blob
}

const mo = (n: number): string => (n / 1048576).toFixed(1).replace('.', ',')
/** Une taille dite à l'utilisateur : en Ko sous le Mo (« 0,0 Mo » ne dirait rien). */
const taille = (n: number): string => (n < 1048576 ? `${Math.ceil(n / 1024)} Ko` : `${mo(n)} Mo`)

/** Une demande au Worker, avant que le client ne lui donne son numéro. */
type SansId<D> = D extends { id: number } ? Omit<D, 'id'> : never

/** Le client du Worker : UNE demande à la fois (deux bitmaps de 48 Mpx décodés
 * ensemble tiendraient 400 Mo), dans l'ordre d'arrivée. */
class Decodeur {
  private readonly w: Worker
  private n = 0
  private readonly attente = new Map<number, (r: ReponseDecodeur) => void>()
  private file: Promise<unknown> = Promise.resolve()
  mort = false

  constructor() {
    this.w = new Worker(new URL('./decodeur.worker.ts', import.meta.url), { type: 'module' })
    this.w.onmessage = (ev: MessageEvent<ReponseDecodeur>) => {
      const f = this.attente.get(ev.data.id)
      this.attente.delete(ev.data.id)
      f?.(ev.data)
    }
    // Un Worker qui ne démarre pas (script introuvable) ou qui meurt : chaque
    // demande en attente reçoit sa réponse — aucune promesse ne pend (n°187).
    this.w.onerror = (ev) => {
      ev.preventDefault()
      this.abandonner(`le décodeur d’images s’est arrêté (${ev.message || 'erreur'})`)
    }
  }

  /** LE DÉCODEUR EST PERDU (erreur, échéance) : terminé, chaque demande en
   * attente reçoit son refus, et le magasin en recréera un au prochain import. */
  private abandonner(raison: string): void {
    this.mort = true
    this.w.terminate()
    for (const [id, f] of this.attente) f({ id, ok: false, raison })
    this.attente.clear()
  }

  demander(q: SansId<DemandeDecodeur>): Promise<ReponseDecodeur> {
    const suite = this.file.then(
      () =>
        new Promise<ReponseDecodeur>((resolve) => {
          const id = ++this.n
          if (this.mort) {
            resolve({ id, ok: false, raison: 'le décodeur d’images s’est arrêté' })
            return
          }
          const echeance = setTimeout(
            () => this.abandonner(`le décodeur d’images ne répond plus depuis ${ECHEANCE_DECODEUR_MS / 1000} s`),
            ECHEANCE_DECODEUR_MS,
          )
          this.attente.set(id, (r) => {
            clearTimeout(echeance)
            resolve(r)
          })
          this.w.postMessage({ ...q, id })
        }),
    )
    this.file = suite
    return suite
  }
}

/** Refus de place : chiffré, ou `null` si la place suffit ou ne se dit pas. Le
 * besoin annoncé COMPREND la marge : « il faut 1,1 Mo, il en reste 0,8 » ne
 * doit jamais se lire comme un refus qui aurait eu la place. */
async function placeRefusee(besoin: number): Promise<string | null> {
  if (typeof navigator === 'undefined' || navigator.storage?.estimate === undefined) return null
  const e = await navigator.storage.estimate().catch(() => null)
  if (e === null || e.quota === undefined || e.usage === undefined) return null
  const reste = Math.max(0, e.quota - e.usage)
  if (reste >= besoin + MARGE_DISQUE) return null
  return `il faut ${taille(besoin + MARGE_DISQUE)}, il en reste ${taille(reste)} — libère de l’espace disque, puis réessaie`
}

export class MagasinImages {
  /** L'index du document OUVERT : empreinte → fiche (jamais les octets). */
  private index = new Map<string, FicheImage>()
  /** Les originaux d'une session qui n'écrit pas (semis, lecture seule). */
  private memoire = new Map<string, ImageStockee>()
  /** Les imports en vol, par empreinte : le même fichier deux fois = une pose. */
  private enVol = new Map<string, Promise<ResultatImport>>()
  /** CONTRE-PREUVE de banc (A96, `banc:image-orientation-forme`) : l'analyse lit
   * l'étiquette d'orientation sans règle de forme (la lecture d'avant). Hors
   * production : seul `__encre.images` l'écrit. */
  orientationFormeLibre = false
  /** Le document courant, incrémenté à chaque `charger`. */
  private jeton = 0
  private decodeur: Decodeur | null = null

  constructor(private readonly persist: Persistence) {}

  /** LE DOCUMENT CHANGE (ouverture, bascule) : son index remplace l'ancien. */
  charger(fiches: readonly FicheImage[]): void {
    this.jeton++
    this.index = new Map(fiches.map((f) => [f.img, f]))
    this.memoire.clear()
    this.enVol.clear()
  }

  fiche(img: string): FicheImage | null {
    return this.index.get(img) ?? null
  }

  fiches(): FicheImage[] {
    return [...this.index.values()]
  }

  private decodeurVivant(): Decodeur {
    if (this.decodeur === null || this.decodeur.mort) this.decodeur = new Decodeur()
    return this.decodeur
  }

  /**
   * IMPORTE un fichier : l'original rangé (ou retrouvé) sous son empreinte, ou un
   * refus NOMMÉ — et alors RIEN n'a été écrit.
   */
  async importer(fichier: Blob, nom: string): Promise<ResultatImport> {
    if (fichier.size > TAILLE_MAX) {
      return { ok: false, raison: `« ${nom} » pèse ${mo(fichier.size)} Mo : 100 Mo au plus` }
    }
    if (!empreinteDisponible()) {
      return { ok: false, raison: 'ce navigateur refuse de calculer l’empreinte d’une image hors d’une adresse sûre (https ou localhost)' }
    }
    const jeton = this.jeton
    let img: string
    try {
      img = await empreinteOctets(await fichier.arrayBuffer())
    } catch (err) {
      return { ok: false, raison: `« ${nom} » est illisible (${err instanceof Error ? err.message : String(err)})` }
    }
    if (jeton !== this.jeton) return { ok: false, raison: 'le document a changé pendant l’import — l’image n’a pas été posée' }
    const connue = this.index.get(img)
    if (connue !== undefined) return { ok: true, ...resultat(connue), deja: true }
    const vol = this.enVol.get(img)
    if (vol !== undefined) return vol.then((r) => (r.ok ? { ...r, deja: true } : r))
    const p = this.poser(fichier, nom, img, jeton, this.persist.base)
    this.enVol.set(img, p)
    try {
      return await p
    } finally {
      if (this.enVol.get(img) === p) this.enVol.delete(img)
    }
  }

  private async poser(fichier: Blob, nom: string, img: string, jeton: number, base: string): Promise<ResultatImport> {
    const a = await this.decodeurVivant().demander({ quoi: 'analyser', blob: fichier, ...(this.orientationFormeLibre ? { formeLibre: true } : {}) })
    if (!a.ok) return { ok: false, raison: `« ${nom} » : ${a.raison}` }
    if (a.quoi !== 'analyser') return { ok: false, raison: 'réponse inattendue du décodeur' }
    if (jeton !== this.jeton) return { ok: false, raison: 'le document a changé pendant l’import — l’image n’a pas été posée' }
    const rec: ImageStockee = {
      img,
      type: a.type,
      octets: fichier,
      w: a.w,
      h: a.h,
      orientation: a.orientation,
      opaque: a.opaque,
      nom,
      vignette: a.vignette,
      // La famille de ce qui le désignera : un objet image de calque (T2). C'est
      // elle qui permet à un build de le purger — ou de le GARDER s'il ne la
      // connaît pas (`persist.ts`, `USAGES_CONNUS`).
      usages: [USAGE_CALQUE],
    }
    if (this.persist.enabled) {
      const refus = await placeRefusee(fichier.size + a.vignette.size)
      if (refus !== null) return { ok: false, raison: refus }
      try {
        await this.persist.ecrireOriginal(rec, base)
      } catch (err) {
        return { ok: false, raison: err instanceof Error ? err.message : String(err) }
      }
    } else this.memoire.set(img, rec)
    if (jeton !== this.jeton) return { ok: false, raison: 'le document a changé pendant l’import — l’image n’a pas été posée' }
    const f: FicheImage = {
      img, type: a.type, w: a.w, h: a.h, orientation: a.orientation, opaque: a.opaque, nom, usages: rec.usages, taille: fichier.size,
    }
    this.index.set(img, f)
    return { ok: true, ...resultat(f), deja: false }
  }

  /** L'original complet (octets et vignette), du disque ou de la mémoire. */
  async lire(img: string): Promise<ImageStockee | null> {
    if (!this.index.has(img)) return null
    return this.memoire.get(img) ?? (await this.persist.lireOriginal(img))
  }

  /** Les originaux à écrire dans un `.encre` — ceux de l'index, dans l'ordre
   * demandé, sans doublon. Un original introuvable est NOMMÉ, jamais inventé. */
  async pourEncre(imgs: Iterable<string>): Promise<{ originaux: OriginalPourEncre[]; absents: string[] }> {
    const originaux: OriginalPourEncre[] = []
    const absents: string[] = []
    const vus = new Set<string>()
    for (const img of imgs) {
      if (vus.has(img)) continue
      vus.add(img)
      const r = await this.lire(img)
      if (r === null) absents.push(img)
      else {
        originaux.push({
          img: r.img, type: r.type, w: r.w, h: r.h, orientation: r.orientation, opaque: r.opaque, nom: r.nom,
          usages: Array.isArray(r.usages) ? r.usages : [], octets: r.octets,
        })
      }
    }
    return { originaux, absents }
  }

  /**
   * UN NIVEAU D'AFFICHAGE de l'image orientée (T3) : `lw × lh` texels RVBA
   * PRÉMULTIPLIÉS, décodés dans le Worker — depuis la VIGNETTE rangée (≤ 256 px,
   * un PNG de quelques Ko : l'image s'affiche vite, jamais de trou) ou depuis
   * l'ORIGINAL. `null` : original introuvable, ou le document a changé pendant
   * le décodage (son jeton, comme l'import : le niveau appartient au document qui
   * l'a demandé). Une demande à la fois, derrière les imports (la file du Worker).
   */
  async niveau(img: string, lw: number, lh: number, depuisVignette: boolean): Promise<{ lw: number; lh: number; rgba: Uint8Array } | null> {
    const jeton = this.jeton
    const r = await this.lire(img)
    if (r === null || jeton !== this.jeton) return null
    const t = await this.decodeurVivant().demander({ quoi: 'niveau', blob: depuisVignette ? r.vignette : r.octets, lw, lh })
    if (jeton !== this.jeton || !t.ok || t.quoi !== 'niveau') return null
    return { lw: t.lw, lh: t.lh, rgba: new Uint8Array(t.rgba) }
  }

  /** L'image ORIENTÉE `lw × lh` en PNG, faite dans le Worker (export vectoriel,
   * T7b) — `null` : original introuvable, document changé, décodage refusé. */
  async png(img: string, lw: number, lh: number): Promise<Blob | null> {
    const jeton = this.jeton
    const r = await this.lire(img)
    if (r === null || jeton !== this.jeton) return null
    const t = await this.decodeurVivant().demander({ quoi: 'png', blob: r.octets, lw, lh })
    if (jeton !== this.jeton || !t.ok || t.quoi !== 'png') return null
    return t.png
  }

  /** L'image ORIENTÉE `lw × lh` en pixels DÉGONFLÉS pour le PDF (T7b-2) : RVB et,
   * s'il y a de la transparence, l'alpha à part — faits dans le Worker. Depuis
   * l'original (`img`) ou depuis un Blob déjà rendu (une photo rastérisée).
   * `null` : original introuvable, document changé, décodage refusé. */
  async flate(
    source: string | Blob,
    lw: number,
    lh: number,
    premultiplie = false,
    /** La matrice de couleur 4 × 5 (image-T8a, `matriceCouleur`) — `null` : aucune. */
    matrice: readonly number[] | null = null,
  ): Promise<{ rvb: Blob; alpha: Blob | null } | null> {
    const jeton = this.jeton
    let blob: Blob
    if (typeof source === 'string') {
      const r = await this.lire(source)
      if (r === null || jeton !== this.jeton) return null
      blob = r.octets
    } else blob = source
    const t = await this.decodeurVivant().demander({ quoi: 'flate', blob, lw, lh, premultiplie, ...(matrice === null ? {} : { matrice: [...matrice] }) })
    if (jeton !== this.jeton || !t.ok || t.quoi !== 'flate') return null
    return { rvb: t.rvb, alpha: t.alpha }
  }

  /** La couleur d'UN texel de l'image orientée (banc ; pioche fine de T6). */
  async texel(img: string, x: number, y: number): Promise<[number, number, number, number] | null> {
    const r = await this.lire(img)
    if (r === null) return null
    const t = await this.decodeurVivant().demander({ quoi: 'texel', blob: r.octets, x, y })
    return t.ok && t.quoi === 'texel' ? t.rgba : null
  }
}

function resultat(f: FicheImage): { img: string; w: number; h: number; opaque: boolean; orientation: number; type: string } {
  return { img: f.img, w: f.w, h: f.h, opaque: f.opaque, orientation: f.orientation, type: f.type }
}
