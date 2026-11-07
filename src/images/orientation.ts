/**
 * L'ORIENTATION EXIF À L'EXPORT (calque-image T7b, spec § 4.6 et § 6.2).
 *
 * L'app décode une photo ORIENTÉE (`imageOrientation: 'from-image'`) : ses `w`/`h`
 * et sa matrice `m` parlent du texel ORIENTÉ. Un fichier exporté, lui, embarque
 * les octets d'ORIGINE — rangés dans l'ordre du capteur. Deux façons de les
 * remettre droits divergeraient d'un lecteur à l'autre : certains appliquent
 * l'EXIF, d'autres non. On écarte donc l'ambiguïté des deux côtés :
 *  - l'octet d'orientation de la COPIE est mis à 1 (`patcherOrientationJpeg`, un
 *    patch en place de l'étiquette 0x0112 de l'IFD0, sans ré-encodage) ;
 *  - la rotation passe dans la MATRICE de placement (`matriceOrientation`).
 */

/** `[a, b, c, d, e, f]` : `x = a·u + c·v + e`, `y = b·u + d·v + f` (Y en bas). */
export type Affine = [number, number, number, number, number, number]

/** Les dimensions des OCTETS (non orientées) d'une image orientée `w × h`. */
export function dimensionsBrutes(orientation: number, w: number, h: number): [number, number] {
  return orientation >= 5 && orientation <= 8 ? [h, w] : [w, h]
}

/**
 * Le pixel des OCTETS `(u, v)` ∈ [0, lw] × [0, lh] → le texel ORIENTÉ `(x, y)` ∈
 * [0, w] × [0, h] — les huit valeurs de l'étiquette 0x0112 (« ce qu'il faut faire
 * aux octets pour les afficher »). Exactes : des quarts de tour et des miroirs.
 */
export function matriceOrientation(orientation: number, lw: number, lh: number): Affine {
  switch (orientation) {
    case 2: return [-1, 0, 0, 1, lw, 0] // miroir horizontal
    case 3: return [-1, 0, 0, -1, lw, lh] // demi-tour
    case 4: return [1, 0, 0, -1, 0, lh] // miroir vertical
    case 5: return [0, 1, 1, 0, 0, 0] // transposée
    case 6: return [0, 1, -1, 0, lh, 0] // quart de tour horaire
    case 7: return [0, -1, -1, 0, lh, lw] // transverse
    case 8: return [0, -1, 1, 0, 0, lw] // quart de tour antihoraire
    default: return [1, 0, 0, 1, 0, 0]
  }
}

/** `p · q` : appliquer `q`, puis `p`. */
export function composerAffine(p: Affine, q: Affine): Affine {
  return [
    p[0] * q[0] + p[2] * q[1],
    p[1] * q[0] + p[3] * q[1],
    p[0] * q[2] + p[2] * q[3],
    p[1] * q[2] + p[3] * q[3],
    p[0] * q[4] + p[2] * q[5] + p[4],
    p[1] * q[4] + p[3] * q[5] + p[5],
  ]
}

/**
 * L'EN-TÊTE D'UN JPEG, ORIENTATION REMISE À 1 — `tete` est le DÉBUT du fichier
 * (assez pour contenir ses segments jusqu'au début du flux, SOS). Rend la copie
 * de ces seuls octets d'en-tête (jusqu'à SOS exclu), l'offset de SOS dans le
 * fichier, et si l'étiquette 0x0112 de l'IFD0 a été TROUVÉE et réécrite
 * (SHORT, une valeur — deux octets, rien d'autre). Le flux compressé n'est JAMAIS
 * copié (garde T7b-1 : un original de 100 Mo) : l'appelant recolle
 * `blob.slice(sos)` derrière. `sos` à −1 : SOS pas dans `tete` (en-tête plus long,
 * ou fichier malformé) — à relire plus long, ou à transcoder.
 */
export function patcherOrientationJpeg(tete: Uint8Array): { entete: Uint8Array; sos: number; patche: boolean } {
  const sos = sosJpeg(tete)
  if (sos < 0) return { entete: new Uint8Array(0), sos: -1, patche: false }
  const o = tete.slice(0, sos)
  // LE segment que le décodeur lit (A96) — et lui seul est réécrit.
  const s = segmentExif(o)
  return { entete: o, sos, patche: s !== null && patcherTiff(o, s.t, s.fin) }
}

/**
 * LA PORTÉE DE LECTURE de l'en-tête d'un JPEG (A96) — la même pour l'analyse de
 * l'import et pour le patch de l'export : relu par paliers, jusqu'à 4 Mio, tant
 * que le SOS (début du flux) n'est pas atteint. Au-delà, l'en-tête est jugé sans
 * étiquette (orientation 1 ; à l'export, la photo passe par les pixels).
 */
export const PALIERS_ENTETE_JPEG = [65536, 1 << 20, 4 << 20] as const

/** L'en-tête d'un JPEG lu à la portée commune ; `deja` : un début déjà lu. */
export async function enteteJpeg(blob: Blob, deja: Uint8Array | null = null): Promise<Uint8Array> {
  let tete = deja ?? new Uint8Array(0)
  for (const palier of PALIERS_ENTETE_JPEG) {
    if (tete.length > 0 && (sosJpeg(tete) >= 0 || tete.length >= blob.size)) break
    if (palier <= tete.length) continue
    tete = new Uint8Array(await blob.slice(0, palier).arrayBuffer())
  }
  return tete
}

/** L'offset du SOS dans `tete`, ou −1 (pas un JPEG, en-tête plus long, malformé). */
export function sosJpeg(tete: Uint8Array): number {
  if (tete.length < 4 || tete[0] !== 0xff || tete[1] !== 0xd8) return -1
  return parcourirJpeg(tete, () => false)
}

/** Un segment de l'en-tête d'un JPEG : son marqueur, l'offset de son 0xFF, le
 * début de son corps (après la longueur) et sa fin (exclue, bornée à l'en-tête). */
export interface SegmentJpeg {
  m: number
  i: number
  corps: number
  fin: number
}

/**
 * L'ITÉRATEUR DE SEGMENTS d'un en-tête JPEG (A96, garde passe 2 : n°66 jusqu'au
 * bout) — le SEUL : la découverte du segment Exif, le SOS, le SOF et le profil ICC
 * passent tous par lui, avec la même lecture que le décodeur. Les octets 0xFF de
 * REMPLISSAGE sont sautés ; les marqueurs sans longueur (SOI, TEM, RST0-7) aussi ;
 * arrêt sur SOS (rend son offset), sur EOI, sur une longueur < 2 ou un en-tête
 * tronqué (−1). `visite` rend vrai pour s'arrêter là (−1).
 */
export function parcourirJpeg(tete: Uint8Array, visite: (s: SegmentJpeg) => boolean): number {
  let i = 2
  while (i + 4 <= tete.length && tete[i] === 0xff) {
    const m = tete[i + 1]!
    if (m === 0xff) {
      i++
      continue
    }
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) {
      i += 2
      continue
    }
    if (m === 0xda) return i
    if (m === 0xd9) return -1
    const len = (tete[i + 2]! << 8) | tete[i + 3]!
    if (len < 2) return -1
    if (visite({ m, i, corps: i + 4, fin: Math.min(tete.length, i + 2 + len) })) return -1
    i += 2 + len
  }
  return -1
}

/**
 * LE SEGMENT APP1 « Exif » RETENU (A96) — la découverte, une seule, partagée par
 * l'analyse de l'import et par le patch de l'export : le PREMIER APP1 dont la
 * signature est EXACTEMENT « Exif\0\0 », avant SOS — celui que le décodeur du
 * navigateur lit (mesuré, `banc:image-orientation-forme`, deux APP1). Rend le
 * début de son TIFF et sa fin (exclue).
 */
export function segmentExif(tete: Uint8Array): { t: number; fin: number } | null {
  let r: { t: number; fin: number } | null = null
  parcourirJpeg(tete, ({ m, corps: seg, fin }) => {
    if (m !== 0xe1 || fin - seg < 6) return false
    if (tete[seg] !== 0x45 || tete[seg + 1] !== 0x78 || tete[seg + 2] !== 0x69 || tete[seg + 3] !== 0x66 || tete[seg + 4] !== 0 || tete[seg + 5] !== 0) return false
    r = { t: seg + 6, fin }
    return true
  })
  return r
}

/** L'orientation que le décodeur applique à ce JPEG (A96) : le segment retenu, son
 * étiquette de forme standard, une valeur de 1 à 8 ; 1 sinon. */
export function orientationJpeg(tete: Uint8Array, formeLibre = false): number {
  const s = segmentExif(tete)
  const e = s === null ? null : etiquetteOrientation(tete, s.t, s.fin, formeLibre)
  return e !== null && e.valeur >= 1 && e.valeur <= 8 ? e.valeur : 1
}

function patcherTiff(o: Uint8Array, t: number, fin: number): boolean {
  // LA lecture partagée avec l'import (A96) : une étiquette d'une autre forme que
  // le standard n'est ni appliquée par le décodeur ni réécrite ici.
  const e = etiquetteOrientation(o, t, fin)
  if (e === null) return false
  if (e.petit) {
    o[e.position] = 1
    o[e.position + 1] = 0
  } else {
    o[e.position] = 0
    o[e.position + 1] = 1
  }
  return true
}

/**
 * L'ÉTIQUETTE D'ORIENTATION (0x0112) de l'IFD0 d'un en-tête TIFF qui commence à
 * `t` (fin exclue à `fin`) — LA lecture, une seule, partagée par l'analyse de
 * l'import (`decodeur.worker.ts`) et le patch de l'export (`patcherTiff`) :
 * constat A96, deux lectures avaient deux règles (leçon n°66). La règle est celle
 * du décodeur du navigateur : seule la forme du STANDARD compte — SHORT (type 3),
 * UNE valeur, cadrée en tête du champ valeur. Toute autre forme (SHORT × 2,
 * LONG…) est IGNORÉE (`null` : orientation 1), comme Chrome l'ignore (mesuré,
 * `banc:image-orientation-forme`). Rend la position de la valeur (deux octets),
 * sa valeur brute, et le boutisme.
 */
export function etiquetteOrientation(
  o: Uint8Array,
  t: number,
  fin: number,
  formeLibre = false,
): { position: number; valeur: number; petit: boolean } | null {
  if (t + 8 > fin) return null
  const petit = o[t] === 0x49 && o[t + 1] === 0x49
  if (!petit && !(o[t] === 0x4d && o[t + 1] === 0x4d)) return null
  const u16 = (p: number): number => (petit ? o[p]! | (o[p + 1]! << 8) : (o[p]! << 8) | o[p + 1]!)
  const u32 = (p: number): number => (petit ? (u16(p) | (u16(p + 2) << 16)) >>> 0 : ((u16(p) << 16) | u16(p + 2)) >>> 0)
  const ifd = t + u32(t + 4)
  if (ifd + 2 > fin) return null
  const n = u16(ifd)
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + 12 * k
    if (e + 12 > fin) return null
    if (u16(e) !== 0x0112) continue
    // `formeLibre` : CONTRE-PREUVE de banc (A96) — la lecture d'avant, sans règle de forme.
    if (!formeLibre && (u16(e + 2) !== 3 || u32(e + 4) !== 1)) return null
    return { position: e + 8, valeur: u16(e + 8), petit }
  }
  return null
}

/**
 * CE QUE LE PDF DOIT SAVOIR D'UN JPEG pour l'écrire tel quel en `/DCTDecode`
 * (T7b-2) — lu dans le SOF de l'en-tête `entete` (jusqu'à SOS) : ses dimensions,
 * son nombre de COMPOSANTES (1 → `/DeviceGray`, 3 → `/DeviceRGB`, 4 → CMJN),
 * et s'il est d'une forme que tout lecteur décode (SOF0-2 : séquentiel,
 * étendu, progressif — Huffman, 8 bits). `null` : SOF introuvable.
 */
export function sofJpeg(entete: Uint8Array): { w: number; h: number; composantes: number; lisible: boolean } | null {
  let sof: { w: number; h: number; composantes: number; lisible: boolean } | null = null
  parcourirJpeg(entete, ({ m, corps }) => {
    if (m < 0xc0 || m > 0xcf || m === 0xc4 || m === 0xc8 || m === 0xcc) return false
    if (corps + 6 <= entete.length) {
      sof = {
        h: (entete[corps + 1]! << 8) | entete[corps + 2]!,
        w: (entete[corps + 3]! << 8) | entete[corps + 4]!,
        composantes: entete[corps + 5]!,
        lisible: m <= 0xc2 && entete[corps]! === 8,
      }
    }
    return true
  })
  return sof
}

/**
 * LE PROFIL ICC d'un JPEG (T7b-2, garde mineur 1) — les segments APP2
 * « ICC_PROFILE\0 » de l'en-tête `entete` (jusqu'à SOS), réassemblés dans
 * l'ordre de leur numéro de séquence n/N. `null` : aucun profil ; `'malforme'` :
 * séquence incomplète ou incohérente, ou longueur annoncée par le profil (ses
 * 4 premiers octets) différente de celle assemblée — l'appelant passe alors par
 * les pixels (convertis en sRGB par le décodeur), jamais par un profil faux.
 */
export function profilIccJpeg(entete: Uint8Array): Uint8Array | null | 'malforme' {
  const morceaux = new Map<number, Uint8Array>()
  let total = -1
  let malforme = false
  parcourirJpeg(entete, ({ m, corps: d, fin }) => {
    if (m !== 0xe2 || fin - d < 14) return false
    let sig = ''
    for (let k = 0; k < 12; k++) sig += String.fromCharCode(entete[d + k]!)
    if (sig !== 'ICC_PROFILE\0') return false
    const n = entete[d + 12]!
    const nTotal = entete[d + 13]!
    if (n < 1 || nTotal < 1 || n > nTotal || (total >= 0 && total !== nTotal) || morceaux.has(n)) {
      malforme = true
      return true
    }
    total = nTotal
    morceaux.set(n, entete.subarray(d + 14, fin))
    return false
  })
  if (malforme) return 'malforme'
  if (total < 0) return null
  if (morceaux.size !== total) return 'malforme'
  let taille = 0
  for (const b of morceaux.values()) taille += b.length
  const profil = new Uint8Array(taille)
  let o = 0
  for (let n = 1; n <= total; n++) {
    profil.set(morceaux.get(n)!, o)
    o += morceaux.get(n)!.length
  }
  if (taille < 128) return 'malforme'
  const annonce = ((profil[0]! << 24) >>> 0) + (profil[1]! << 16) + (profil[2]! << 8) + profil[3]!
  return annonce === taille ? profil : 'malforme'
}

/** L'espace de couleur que déclare un profil ICC (octets 16-19 : « RGB », « GRAY »…). */
export function espaceIcc(profil: Uint8Array): string {
  return String.fromCharCode(profil[16]!, profil[17]!, profil[18]!, profil[19]!).trim()
}
