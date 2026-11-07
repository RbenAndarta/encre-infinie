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

/** Ce que le fil principal demande. `texel` : la couleur d'UN texel de l'image
 * orientée (banc ; la pioche fine de T6 lira la même chose). `niveau` (T3) : un
 * NIVEAU d'affichage — l'image orientée réduite à `lw × lh`, en octets RVBA
 * PRÉMULTIPLIÉS (ce que le mélange de la cible attend, spec § 6.2). */
export type DemandeDecodeur =
  | { id: number; quoi: 'analyser'; blob: Blob }
  | { id: number; quoi: 'texel'; blob: Blob; x: number; y: number }
  | { id: number; quoi: 'niveau'; blob: Blob; lw: number; lh: number }
  | { id: number; quoi: 'png'; blob: Blob; lw: number; lh: number }
  | { id: number; quoi: 'flate'; blob: Blob; lw: number; lh: number; premultiplie: boolean }

export type ReponseDecodeur =
  | { id: number; ok: true; quoi: 'analyser'; type: string; w: number; h: number; orientation: number; opaque: boolean; vignette: Blob }
  | { id: number; ok: true; quoi: 'texel'; rgba: [number, number, number, number] }
  | { id: number; ok: true; quoi: 'niveau'; lw: number; lh: number; rgba: ArrayBuffer }
  | { id: number; ok: true; quoi: 'png'; lw: number; lh: number; png: Blob }
  | { id: number; ok: true; quoi: 'flate'; lw: number; lh: number; rvb: Blob; alpha: Blob | null }
  | { id: number; ok: false; raison: string }

/** Côté de la vignette, en px (spec § 3.5 ; ~200 Ko au pire en PNG). */
const VIGNETTE = 256
/** Plafond annoncé par l'en-tête, AVANT décodage (spec § 1.5). */
const PIXELS_MAX = 200_000_000
/** Lignes balayées à la fois pour l'alpha : la mémoire tenue reste `w × 128 × 4`. */
const BANDE = 128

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

/** L'orientation d'un segment APP1 « Exif » (TIFF, IFD0, étiquette 0x0112) ; 1 sinon. */
function orientationTiff(o: Uint8Array, d: number, fin: number): number {
  if (d + 8 > fin) return 1
  const le = o[d] === 0x49 && o[d + 1] === 0x49
  if (!le && !(o[d] === 0x4d && o[d + 1] === 0x4d)) return 1
  const u16 = (i: number): number => (le ? o[i]! | (o[i + 1]! << 8) : (o[i]! << 8) | o[i + 1]!)
  const u32 = (i: number): number => (le ? u16(i) + u16(i + 2) * 65536 : u16(i) * 65536 + u16(i + 2))
  const ifd = d + u32(d + 4)
  if (ifd + 2 > fin) return 1
  const n = u16(ifd)
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12
    if (e + 12 > fin) return 1
    if (u16(e) === 0x0112) {
      const v = u16(e + 8)
      return v >= 1 && v <= 8 ? v : 1
    }
  }
  return 1
}

/**
 * Ce que dit l'en-tête : taille ANNONCÉE (non orientée) et orientation EXIF.
 * PNG, JPEG, GIF, BMP et WebP (VP8, VP8L, VP8X) se lisent ici ; AVIF et HEIC
 * (boîtes ISO imbriquées) non — leur taille se juge APRÈS décodage (`analyser`).
 */
function entete(o: Uint8Array, type: string): { w: number; h: number; orientation: number } | null {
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
  let orientation = 1
  let i = 2
  while (i + 4 <= o.length) {
    if (o[i] !== 0xff) return null
    const m = o[i + 1]!
    if (m === 0xff) { i++; continue }
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue }
    const len = (o[i + 2]! << 8) | o[i + 3]!
    if (m === 0xe1 && i + 10 <= o.length && o[i + 4] === 0x45 && o[i + 5] === 0x78 && o[i + 6] === 0x69 && o[i + 7] === 0x66) {
      orientation = orientationTiff(o, i + 10, Math.min(o.length, i + 2 + len))
    }
    // SOF0-SOF15 hors DHT (C4), JPG (C8) et DAC (CC) : hauteur puis largeur.
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc && i + 9 <= o.length) {
      return { h: (o[i + 5]! << 8) | o[i + 6]!, w: (o[i + 7]! << 8) | o[i + 8]!, orientation }
    }
    if (m === 0xda) return null
    i += 2 + len
  }
  return null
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

async function analyser(id: number, blob: Blob): Promise<ReponseDecodeur> {
  const tete = new Uint8Array(await blob.slice(0, 256 * 1024).arrayBuffer())
  const type = genre(tete)
  if (type === null) return { id, ok: false, raison: 'ce n’est pas une image que ce navigateur sait lire' }
  const e = entete(tete, type)
  if (e !== null && e.w * e.h > PIXELS_MAX) {
    return { id, ok: false, raison: `${Math.round((e.w * e.h) / 1e6)} Mpx annoncés : 200 Mpx au plus` }
  }
  let bm: ImageBitmap
  try {
    bm = await createImageBitmap(blob, { imageOrientation: 'from-image', colorSpaceConversion: 'default' })
  } catch {
    const fmt = type.slice(6).toUpperCase()
    return { id, ok: false, raison: `ce navigateur ne sait pas lire ce ${fmt} — exporte-la en JPEG ou PNG` }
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
 */
async function niveau(id: number, blob: Blob, lw: number, lh: number): Promise<ReponseDecodeur> {
  const bm = await createImageBitmap(blob, { imageOrientation: 'from-image', colorSpaceConversion: 'default' })
  let red: ImageBitmap | null = null
  try {
    const source = bm.width === lw && bm.height === lh
      ? bm
      : (red = await createImageBitmap(bm, { resizeWidth: lw, resizeHeight: lh, resizeQuality: 'high' }))
    const c = dessin(lw, lh)
    c.clearRect(0, 0, lw, lh)
    c.drawImage(source, 0, 0)
    const d = c.getImageData(0, 0, lw, lh).data
    for (let k = 0; k < d.length; k += 4) {
      const a = d[k + 3]!
      if (a === 255) continue
      d[k] = Math.round((d[k]! * a) / 255)
      d[k + 1] = Math.round((d[k + 1]! * a) / 255)
      d[k + 2] = Math.round((d[k + 2]! * a) / 255)
    }
    return { id, ok: true, quoi: 'niveau', lw, lh, rgba: d.buffer as ArrayBuffer }
  } finally {
    bm.close()
    red?.close()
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
    const sortie = await canevas!.convertToBlob({ type: 'image/png' })
    return { id, ok: true, quoi: 'png', lw, lh, png: sortie }
  } finally {
    bm.close()
    red?.close()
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
async function flate(id: number, blob: Blob, lw: number, lh: number, premultiplie: boolean): Promise<ReponseDecodeur> {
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
  }
  const n = lw * lh
  const rvb = new Uint8Array(n * 3)
  const alpha = new Uint8Array(n)
  let transparent = false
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
  const r =
    q.quoi === 'analyser'
      ? analyser(q.id, q.blob)
      : q.quoi === 'niveau'
        ? niveau(q.id, q.blob, q.lw, q.lh)
        : q.quoi === 'png'
          ? png(q.id, q.blob, q.lw, q.lh)
          : q.quoi === 'flate'
            ? flate(q.id, q.blob, q.lw, q.lh, q.premultiplie)
            : texel(q.id, q.blob, q.x, q.y)
  r.then(
    (rep) => portee.postMessage(rep, rep.ok && rep.quoi === 'niveau' ? [rep.rgba] : []),
    (err: unknown) => portee.postMessage({ id: q.id, ok: false, raison: `décodage impossible (${err instanceof Error ? err.message : String(err)})` }),
  )
}
