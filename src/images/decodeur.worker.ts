/**
 * LE DÉCODEUR D'ORIGINAUX (calque-image, T1 ; spec § 3.5) — un Worker, hors du
 * fil principal : le décodage d'une photo de 12 Mpx coûte ~100 ms et celui de
 * 48 Mpx ~400 ms sur l'Air (mesuré en T0), jamais dans le chemin pointeur → pixel.
 *
 * Ce qu'il rend à l'import : le genre reconnu aux OCTETS (jamais à l'extension),
 * la taille ORIENTÉE, l'orientation EXIF d'origine, `opaque` (tout JPEG ; sinon
 * un balayage de l'alpha), et la vignette PNG de 256 px de côté au plus.
 *
 * ⚠️ LEÇON N°170 — AUCUN canevas par image. UN seul `OffscreenCanvas` pour toute
 * la vie du Worker, en 2D LOGICIELLE (`willReadFrequently`), redimensionné au
 * besoin. Deux `ImageBitmap` vivants au plus (l'image, sa vignette), fermés dès
 * qu'ils ont servi.
 *
 * Orientation : `imageOrientation: 'from-image'` EXPLICITE (T0 : Chrome 154
 * applique l'EXIF aussi par défaut et sous `'none'`, déprécié — on ne s'y fie
 * pas). Couleur : `colorSpaceConversion: 'default'` (un original Display P3 est
 * rendu en sRGB, le canevas de l'app l'est).
 */

import { cuiseur } from '../ajust-pur'
import type { OpPhoto } from '../types'
import { PIXELS_LOURD } from './lourd'
import { enteteJpeg, orientationJpeg, sofJpeg } from './orientation'

/** Ce que le fil principal demande. `texel` : la couleur d'UN texel de l'image
 * orientée (banc ; la pioche fine de T6 lira la même chose). `niveau` (T3) : un
 * NIVEAU d'affichage — l'image orientée réduite à `lw × lh`, en octets RVBA
 * PRÉMULTIPLIÉS (ce que le mélange de la cible attend, spec § 6.2) — CUIT par
 * `ops` si la photo est ajustée (image-T8b). */
export type DemandeDecodeur =
  | { id: number; quoi: 'analyser'; blob: Blob; formeLibre?: boolean }
  | { id: number; quoi: 'texel'; blob: Blob; x: number; y: number; lourd?: boolean }
  | { id: number; quoi: 'niveau'; blob: Blob; lw: number; lh: number; ops?: readonly OpPhoto[]; jeton?: number; lourd?: boolean }
  /** image-T8b : la cuisson `jeton` est ANNULÉE — sans réponse ; vérifiée avant de
   * cuire et entre deux bandes de la cuisson. */
  | { id: number; quoi: 'annuler'; jeton: number }
  /** image-T8b (garde, passe 2) : le SÉMAPHORE du décodage lourd est accordé à
   * l'analyse `id`, qui l'a demandé (`lourd`) — sans réponse. */
  | { id: number; quoi: 'feu' }
  | { id: number; quoi: 'png'; blob: Blob; lw: number; lh: number; lourd?: boolean }
  | { id: number; quoi: 'flate'; blob: Blob; lw: number; lh: number; premultiplie: boolean; matrice?: number[]; lourd?: boolean }

export type ReponseDecodeur =
  | { id: number; ok: true; quoi: 'analyser'; type: string; w: number; h: number; orientation: number; opaque: boolean; vignette: Blob }
  | { id: number; ok: true; quoi: 'texel'; rgba: [number, number, number, number] }
  | { id: number; ok: true; quoi: 'niveau'; lw: number; lh: number; rgba: ArrayBuffer; cuissonMs: number }
  | { id: number; ok: true; quoi: 'png'; lw: number; lh: number; png: Blob }
  | { id: number; ok: true; quoi: 'flate'; lw: number; lh: number; rvb: Blob; alpha: Blob | null }
  /** image-T8b : une bande de cuisson de plus — le Worker est vivant (l'échéance du
   * client mesure son SILENCE, pas la durée d'une cuisson). */
  | { id: number; ok: true; quoi: 'progres' }
  /** image-T8b (garde, passe 2) : l'analyse `id` va ouvrir un original LOURD (≥
   * `PIXELS_LOURD`, ou illisible à l'en-tête) — elle attend `feu`. */
  | { id: number; ok: true; quoi: 'lourd' }
  /** Le décodage LOURD de `id` est fini — le bitmap original fermé, les octets
   * extraits : le client rend le sémaphore TOUT DE SUITE (une cuisson qui suit ne
   * le tient pas). `t0`-`t1` : sa durée (horloge absolue, ms), la sonde du banc. */
  | { id: number; ok: true; quoi: 'lourd-libre'; t0: number; t1: number }
  | { id: number; ok: false; raison: string; annulee?: true }

/** Côté de la vignette, en px (spec § 3.5 ; ~200 Ko au pire en PNG). */
const VIGNETTE = 256
/** Plafond annoncé par l'en-tête, AVANT décodage (spec § 1.5). */
const PIXELS_MAX = 200_000_000
/** Lignes balayées à la fois pour l'alpha : la mémoire tenue reste `w × 128 × 4`. */
const BANDE = 128
/** Texels cuits entre deux vérifications d'annulation (image-T8b) : ~50-150 ms de
 * cuisson au pire cas sur l'Air — la latence d'une annulation. */
const TEXELS_BANDE_CUISSON = 1 << 19

/** Les cuissons ANNULÉES par le client (`annuler`), oubliées à la fin de la leur. */
const annulees = new Set<number>()
/** Rendre la main au Worker (ses messages `annuler` passent) entre deux bandes. */
const ceder = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0))

/** L'horloge ABSOLUE (ms) — comparable d'un Worker à l'autre, pour la sonde. */
const maintenant = (): number => performance.timeOrigin + performance.now()
/** Les décodages LOURDS en cours, par demande : leur début. */
const debutsLourds = new Map<number, number>()
/**
 * LE DÉCODAGE LOURD DE `id` EST FINI (garde T8b-1, passe 3) : appelé juste après la
 * fermeture du bitmap original (et de sa réduction), et de nouveau dans le
 * `finally` de chaque demande — erreurs et annulations comprises. Idempotent :
 * `lourd-libre` n'est posté qu'une fois.
 */
function libererLourd(id: number): void {
  const t0 = debutsLourds.get(id)
  if (t0 === undefined) return
  debutsLourds.delete(id)
  portee.postMessage({ id, ok: true, quoi: 'lourd-libre', t0, t1: maintenant() })
}
/** Les analyses qui attendent le sémaphore du client (`feu`). */
const feux = new Map<number, () => void>()
/** L'analyse `id` demande le sémaphore du décodage lourd, et l'attend. */
function attendreFeu(id: number): Promise<void> {
  return new Promise((ok) => {
    feux.set(id, ok)
    portee.postMessage({ id, ok: true, quoi: 'lourd' })
  })
}

/** Le canevas du Worker ramené à 1 × 1 (garde T8b-1, passe 2) : après une cuisson,
 * ses 64 Mo d'un 4 096² ne restent pas tenus jusqu'à la demande suivante. */
function reduireCanevas(): void {
  if (canevas !== null) {
    canevas.width = 1
    canevas.height = 1
  }
}

// `lib` du projet = DOM : le Worker est typé à la main, au minimum dont il se sert.
const portee = self as unknown as {
  onmessage: ((ev: MessageEvent<DemandeDecodeur>) => void) | null
  postMessage(m: ReponseDecodeur, transfert?: Transferable[]): void
}

let canevas: OffscreenCanvas | null = null
function dessin(w: number, h: number): OffscreenCanvasRenderingContext2D {
  if (canevas === null) canevas = new OffscreenCanvas(w, h)
  if (canevas.width !== w) canevas.width = w
  if (canevas.height !== h) canevas.height = h
  const c = canevas.getContext('2d', { willReadFrequently: true })
  if (c === null) throw new Error('canevas 2D indisponible dans le décodeur')
  return c
}

/** Le genre aux OCTETS (signatures), ou `null`. */
function genre(o: Uint8Array): string | null {
  const a = (i: number, s: string): boolean => {
    for (let k = 0; k < s.length; k++) if (o[i + k] !== s.charCodeAt(k)) return false
    return true
  }
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return 'image/jpeg'
  if (o[0] === 0x89 && a(1, 'PNG')) return 'image/png'
  if (a(0, 'GIF8')) return 'image/gif'
  if (a(0, 'RIFF') && a(8, 'WEBP')) return 'image/webp'
  if (a(0, 'BM')) return 'image/bmp'
  if (a(4, 'ftyp')) {
    if (a(8, 'avif') || a(8, 'avis')) return 'image/avif'
    if (a(8, 'heic') || a(8, 'heix') || a(8, 'mif1') || a(8, 'msf1') || a(8, 'hevc')) return 'image/heic'
  }
  return null
}


/**
 * Ce que dit l'en-tête : taille ANNONCÉE (non orientée) et orientation EXIF.
 * PNG, JPEG, GIF, BMP et WebP (VP8, VP8L, VP8X) se lisent ici ; AVIF et HEIC
 * (boîtes ISO imbriquées) non — leur taille se juge APRÈS décodage (`analyser`).
 */
function entete(o: Uint8Array, type: string, formeLibre = false): { w: number; h: number; orientation: number } | null {
  const u16le = (i: number): number => o[i]! | (o[i + 1]! << 8)
  const u24le = (i: number): number => o[i]! | (o[i + 1]! << 8) | (o[i + 2]! << 16)
  if (type === 'image/png' && o.length >= 24) {
    const u32 = (i: number): number => ((o[i]! << 24) >>> 0) + (o[i + 1]! << 16) + (o[i + 2]! << 8) + o[i + 3]!
    return { w: u32(16), h: u32(20), orientation: 1 }
  }
  if (type === 'image/gif' && o.length >= 10) return { w: u16le(6), h: u16le(8), orientation: 1 }
  if (type === 'image/bmp' && o.length >= 26) {
    const i32 = (i: number): number => (o[i]! | (o[i + 1]! << 8) | (o[i + 2]! << 16) | (o[i + 3]! << 24))
    return { w: Math.abs(i32(18)), h: Math.abs(i32(22)), orientation: 1 }
  }
  if (type === 'image/webp' && o.length >= 30) {
    const fourcc = String.fromCharCode(o[12]!, o[13]!, o[14]!, o[15]!)
    if (fourcc === 'VP8X') return { w: 1 + u24le(24), h: 1 + u24le(27), orientation: 1 }
    if (fourcc === 'VP8 ') return { w: u16le(26) & 0x3fff, h: u16le(28) & 0x3fff, orientation: 1 }
    if (fourcc === 'VP8L' && o[20] === 0x2f) {
      const b = o[21]! | (o[22]! << 8) | (o[23]! << 16) | (o[24]! << 24)
      return { w: 1 + (b & 0x3fff), h: 1 + ((b >>> 14) & 0x3fff), orientation: 1 }
    }
    return null
  }
  if (type !== 'image/jpeg') return null
  // L'ORIENTATION par LA lecture partagée avec le patch de l'export (A96) : le
  // premier APP1 « Exif\0\0 », l'étiquette de forme standard — ce que le décodeur
  // du navigateur applique.
  const orientation = orientationJpeg(o, formeLibre)
  // Les dimensions annoncées : le SOF, par le MÊME itérateur de segments (A96).
  const sof = sofJpeg(o)
  return sof === null ? null : { w: sof.w, h: sof.h, orientation }
}

/** Un texel à α < 255 existe-t-il ? Balayage par bandes, arrêt au premier. */
function aDeLaTransparence(bm: ImageBitmap): boolean {
  const w = bm.width
  for (let y = 0; y < bm.height; y += BANDE) {
    const h = Math.min(BANDE, bm.height - y)
    const c = dessin(w, BANDE)
    c.clearRect(0, 0, w, BANDE)
    c.drawImage(bm, 0, -y)
    const d = c.getImageData(0, 0, w, h).data
    for (let k = 3; k < d.length; k += 4) if (d[k]! < 255) return true
  }
  return false
}

async function analyser(id: number, blob: Blob, formeLibre = false): Promise<ReponseDecodeur> {
  let tete: Uint8Array = new Uint8Array(await blob.slice(0, 256 * 1024).arrayBuffer())
  const type = genre(tete)
  if (type === null) return { id, ok: false, raison: 'ce n’est pas une image que ce navigateur sait lire' }
  // Un JPEG : la MÊME portée que le patch de l'export (A96) — relu jusqu'à 4 Mio
  // tant que le SOS n'est pas atteint (une étiquette derrière un gros profil ICC).
  if (type === 'image/jpeg') tete = await enteteJpeg(blob, tete)
  const e = entete(tete, type, formeLibre)
  if (e !== null && e.w * e.h > PIXELS_MAX) {
    return { id, ok: false, raison: `${Math.round((e.w * e.h) / 1e6)} Mpx annoncés : 200 Mpx au plus` }
  }
  // LOURD (image-T8b, garde passe 2) — ou de taille inconnue à l'en-tête : le
  // sémaphore du client d'abord, jamais deux ouvertures géantes à la fois.
  if (e === null || e.w * e.h >= PIXELS_LOURD) {
    await attendreFeu(id)
    debutsLourds.set(id, maintenant())
  }
  let bm: ImageBitmap
  try {
    bm = await createImageBitmap(blob, { imageOrientation: 'from-image', colorSpaceConversion: 'default' })
  } catch {
    const fmt = type.slice(6).toUpperCase()
    return { id, ok: false, raison: `ce navigateur ne sait pas lire ce ${fmt} — exportez-la en JPEG ou PNG` }
  }
  let vig: ImageBitmap | null = null
  try {
    const w = bm.width
    const h = bm.height
    // Le plafond, JUGÉ APRÈS DÉCODAGE pour ce que l'en-tête n'a pas dit (AVIF,
    // HEIC, un en-tête menteur) : rien n'est rangé au-delà, même décodé.
    if (w * h > PIXELS_MAX) return { id, ok: false, raison: `${Math.round((w * h) / 1e6)} Mpx : 200 Mpx au plus` }
    // Un JPEG n'a pas de canal alpha : opaque par construction, sans balayage.
    const opaque = type === 'image/jpeg' ? true : !aDeLaTransparence(bm)
    const s = Math.min(1, VIGNETTE / Math.max(w, h))
    const vw = Math.max(1, Math.round(w * s))
    const vh = Math.max(1, Math.round(h * s))
    // Réduite DEPUIS le bitmap décodé (pas un second décodage de l'original).
    vig = await createImageBitmap(bm, { resizeWidth: vw, resizeHeight: vh, resizeQuality: 'high' })
    bm.close()
    libererLourd(id)
    const c = dessin(vw, vh)
    c.clearRect(0, 0, vw, vh)
    c.drawImage(vig, 0, 0)
    vig.close()
    vig = null
    const vignette = await canevas!.convertToBlob({ type: 'image/png' })
    return { id, ok: true, quoi: 'analyser', type, w, h, orientation: e?.orientation ?? 1, opaque, vignette }
  } finally {
    bm.close()
    vig?.close()
    libererLourd(id)
  }
}

async function texel(id: number, blob: Blob, x: number, y: number): Promise<ReponseDecodeur> {
  const bm = await createImageBitmap(blob, { imageOrientation: 'from-image', colorSpaceConversion: 'default' })
  try {
    const c = dessin(1, 1)
    c.clearRect(0, 0, 1, 1)
    c.drawImage(bm, -x, -y)
    const d = c.getImageData(0, 0, 1, 1).data
    return { id, ok: true, quoi: 'texel', rgba: [d[0]!, d[1]!, d[2]!, d[3]!] }
  } finally {
    bm.close()
    libererLourd(id)
  }
}

/**
 * UN NIVEAU D'AFFICHAGE (calque-image T3 ; spec § 3.4-3.6). L'original décodé
 * UNE fois, réduit DEPUIS le bitmap décodé (T0 § 8-2 : la réduction au décodage
 * est plus lente et plus gourmande sur Chrome), dessiné dans LE canevas du Worker
 * (leçon n°170 : aucun canevas par image), lu en octets puis PRÉMULTIPLIÉ ici —
 * `getImageData` rend de l'alpha droit, et un bilinéaire sur de l'alpha droit
 * frange de noir le bord d'un PNG détouré. Les octets partent en TRANSFERT (zéro
 * copie) : c'est la source « octets » de T0, la seule mesurée sans surface
 * système (20 000 textures sans perte de contexte, journal A30).
 *
 * LES AJUSTEMENTS (image-T8b, spec § 1.4) : une photo ajustée a ses niveaux CUITS
 * ici, sur l'alpha DROIT, avant la prémultiplication — la liste `ops` texel par
 * texel, par les formules mêmes de l'encre (`ajust-pur.ts`) : exacte au bit, hors
 * du fil principal, une fois par niveau et par liste. Le temps de cuisson est
 * rendu (`cuissonMs`), pour le banc.
 */
async function niveau(
  id: number, blob: Blob, lw: number, lh: number, ops: readonly OpPhoto[] | undefined, jeton: number | undefined,
): Promise<ReponseDecodeur> {
  // ANNULÉE (image-T8b, garde) : la liste a été remplacée — vérifié avant le
  // décodage, avant la cuisson et entre deux bandes, jamais une cuisson menée au
  // bout pour personne.
  const annulee = (): boolean => jeton !== undefined && annulees.has(jeton)
  const refus: ReponseDecodeur = { id, ok: false, raison: 'cuisson annulée', annulee: true }
  let bm: ImageBitmap | null = null
  let red: ImageBitmap | null = null
  try {
    if (annulee()) return refus
    bm = await createImageBitmap(blob, { imageOrientation: 'from-image', colorSpaceConversion: 'default' })
    const source = bm.width === lw && bm.height === lh
      ? bm
      : (red = await createImageBitmap(bm, { resizeWidth: lw, resizeHeight: lh, resizeQuality: 'high' }))
    const c = dessin(lw, lh)
    c.clearRect(0, 0, lw, lh)
    c.drawImage(source, 0, 0)
    const d = c.getImageData(0, 0, lw, lh).data
    // EXTRAIT : l'original et sa réduction sont fermés, le sémaphore rendu — la
    // cuisson qui suit ne travaille que sur les octets du niveau.
    bm.close()
    red?.close()
    bm = null
    red = null
    libererLourd(id)
    let cuissonMs = 0
    if (ops !== undefined && ops.length > 0) {
      if (annulee()) return refus
      const cuire = cuiseur(ops)
      const pas = Math.max(1, Math.floor(TEXELS_BANDE_CUISSON / lw)) * lw * 4
      for (let k = 0; k < d.length; k += pas) {
        const t0 = performance.now()
        cuire(d, k, Math.min(d.length, k + pas))
        cuissonMs += performance.now() - t0
        if (k + pas >= d.length) break
        portee.postMessage({ id, ok: true, quoi: 'progres' })
        await ceder()
        if (annulee()) return refus
      }
    }
    for (let k = 0; k < d.length; k += 4) {
      const a = d[k + 3]!
      if (a === 255) continue
      d[k] = Math.round((d[k]! * a) / 255)
      d[k + 1] = Math.round((d[k + 1]! * a) / 255)
      d[k + 2] = Math.round((d[k + 2]! * a) / 255)
    }
    return { id, ok: true, quoi: 'niveau', lw, lh, rgba: d.buffer as ArrayBuffer, cuissonMs }
  } finally {
    bm?.close()
    red?.close()
    libererLourd(id)
    // Le jeton est oublié sur TOUS les chemins (garde T8b-1, passe 2, mineur 1).
    if (jeton !== undefined) annulees.delete(jeton)
    if (ops !== undefined && ops.length > 0) reduireCanevas()
  }
}

/**
 * L'IMAGE ORIENTÉE, `lw × lh`, EN PNG (calque-image T7b — l'export vectoriel d'un
 * WebP, d'un AVIF, d'un PNG à orientation EXIF…). Tout ici, hors du fil principal
 * (garde T7b-1, bloquant) : décodage, réduction, et l'encodage PNG
 * (`convertToBlob`), qui porte l'alpha DROIT du canevas — pas de dé-prémultiplication
 * à faire, ni ici ni au fil principal.
 */
async function png(id: number, blob: Blob, lw: number, lh: number): Promise<ReponseDecodeur> {
  const bm = await createImageBitmap(blob, { imageOrientation: 'from-image', colorSpaceConversion: 'default' })
  let red: ImageBitmap | null = null
  try {
    const source = bm.width === lw && bm.height === lh
      ? bm
      : (red = await createImageBitmap(bm, { resizeWidth: lw, resizeHeight: lh, resizeQuality: 'high' }))
    const c = dessin(lw, lh)
    c.clearRect(0, 0, lw, lh)
    c.drawImage(source, 0, 0)
    // Dessiné : l'original fermé, le sémaphore rendu avant l'encodage PNG.
    bm.close()
    red?.close()
    red = null
    libererLourd(id)
    const sortie = await canevas!.convertToBlob({ type: 'image/png' })
    return { id, ok: true, quoi: 'png', lw, lh, png: sortie }
  } finally {
    bm.close()
    red?.close()
    libererLourd(id)
  }
}

/** `/FlateDecode` attend le format zlib : `deflate`, jamais `gzip`. Rendu en
 * BLOB : le fil principal n'en recopie jamais les octets (le fichier final
 * assemble des Blobs). */
async function deflate(u: Uint8Array): Promise<Blob> {
  const flux = new Blob([u as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Response(flux).blob()
}

/**
 * L'IMAGE ORIENTÉE, `lw × lh`, EN PIXELS DÉGONFLÉS POUR LE PDF (calque-image
 * T7b-2) : RVB 8 bits (`/DeviceRGB`), et l'alpha à part (`/SMask`, `/DeviceGray`)
 * s'il existe un texel non opaque — `null` sinon. Couleur DROITE (`getImageData`
 * la rend telle) : le PDF compose l'alpha du masque lui-même, une couleur
 * prémultipliée y serait assombrie deux fois (frange noire au bord d'un détouré).
 * Tout ici, hors du fil principal : décodage, réduction, séparation, compression.
 */
async function flate(id: number, blob: Blob, lw: number, lh: number, premultiplie: boolean, matrice: number[] | null): Promise<ReponseDecodeur> {
  const bm = await createImageBitmap(blob, { imageOrientation: 'from-image', colorSpaceConversion: 'default' })
  let red: ImageBitmap | null = null
  let d: Uint8ClampedArray
  try {
    const source = bm.width === lw && bm.height === lh
      ? bm
      : (red = await createImageBitmap(bm, { resizeWidth: lw, resizeHeight: lh, resizeQuality: 'high' }))
    const c = dessin(lw, lh)
    c.clearRect(0, 0, lw, lh)
    c.drawImage(source, 0, 0)
    d = c.getImageData(0, 0, lw, lh).data
  } finally {
    bm.close()
    red?.close()
    libererLourd(id)
  }
  const n = lw * lh
  const rvb = new Uint8Array(n * 3)
  const alpha = new Uint8Array(n)
  let transparent = false
  // DÉSATURER / ATTÉNUER (image-T8a) : la matrice 4 × 5 du `feColorMatrix`, sur la
  // couleur DROITE 0..1 — la même algèbre que le shader de l'écran.
  if (matrice !== null) {
    for (let j = 0; j < d.length; j += 4) {
      const r = d[j]! / 255
      const g = d[j + 1]! / 255
      const b = d[j + 2]! / 255
      for (let c = 0; c < 3; c++) {
        const o = 5 * c
        d[j + c] = Math.round(255 * (matrice[o]! * r + matrice[o + 1]! * g + matrice[o + 2]! * b + matrice[o + 4]!))
      }
    }
  }
  for (let k = 0, j = 0; k < n; k++, j += 4) {
    const a = d[j + 3]!
    alpha[k] = a
    if (a !== 255) transparent = true
    if (premultiplie && a !== 255) {
      // CONTRE-PREUVE de banc (`smaskPremultiplie`) : la couleur prémultipliée.
      rvb[3 * k] = Math.round((d[j]! * a) / 255)
      rvb[3 * k + 1] = Math.round((d[j + 1]! * a) / 255)
      rvb[3 * k + 2] = Math.round((d[j + 2]! * a) / 255)
    } else {
      rvb[3 * k] = d[j]!
      rvb[3 * k + 1] = d[j + 1]!
      rvb[3 * k + 2] = d[j + 2]!
    }
  }
  return { id, ok: true, quoi: 'flate', lw, lh, rvb: await deflate(rvb), alpha: transparent ? await deflate(alpha) : null }
}

portee.onmessage = (ev) => {
  const q = ev.data
  if (q.quoi === 'annuler') {
    annulees.add(q.jeton)
    return
  }
  if (q.quoi === 'feu') {
    feux.get(q.id)?.()
    feux.delete(q.id)
    return
  }
  // Un décodage que le client sait LOURD a déjà son sémaphore : il commence ici.
  if ('lourd' in q && q.lourd === true) debutsLourds.set(q.id, maintenant())
  const r =
    q.quoi === 'analyser'
      ? analyser(q.id, q.blob, q.formeLibre === true)
      : q.quoi === 'niveau'
        ? niveau(q.id, q.blob, q.lw, q.lh, q.ops, q.jeton)
        : q.quoi === 'png'
          ? png(q.id, q.blob, q.lw, q.lh)
          : q.quoi === 'flate'
            ? flate(q.id, q.blob, q.lw, q.lh, q.premultiplie, q.matrice ?? null)
            : texel(q.id, q.blob, q.x, q.y)
  // Le filet : un décodage lourd que sa fonction n'aurait pas libéré l'est avant la
  // réponse (le client ne rend de toute façon qu'une fois).
  const sonde = (): void => libererLourd(q.id)
  r.then(
    (rep) => {
      sonde()
      portee.postMessage(rep, rep.ok && rep.quoi === 'niveau' ? [rep.rgba] : [])
    },
    (err: unknown) => {
      sonde()
      portee.postMessage({ id: q.id, ok: false, raison: `décodage impossible (${err instanceof Error ? err.message : String(err)})` })
    },
  )
}
