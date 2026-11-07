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
  if (tete.length < 4 || tete[0] !== 0xff || tete[1] !== 0xd8) return { entete: new Uint8Array(0), sos: -1, patche: false }
  let i = 2
  let sos = -1
  while (i + 4 <= tete.length && tete[i] === 0xff) {
    const marqueur = tete[i + 1]!
    if (marqueur === 0xda) {
      sos = i
      break
    }
    if (marqueur === 0xd9) break
    const len = (tete[i + 2]! << 8) | tete[i + 3]!
    if (len < 2) break
    i += 2 + len
  }
  if (sos < 0) return { entete: new Uint8Array(0), sos: -1, patche: false }
  const o = tete.slice(0, sos)
  let patche = false
  i = 2
  while (i + 4 <= o.length) {
    const marqueur = o[i + 1]!
    const len = (o[i + 2]! << 8) | o[i + 3]!
    const seg = i + 4
    const fin = Math.min(o.length, i + 2 + len)
    if (marqueur === 0xe1 && fin - seg >= 14 && o[seg] === 0x45 && o[seg + 1] === 0x78 && o[seg + 2] === 0x69 && o[seg + 3] === 0x66 && o[seg + 4] === 0 && o[seg + 5] === 0) {
      patche = patcherTiff(o, seg + 6, fin) || patche
    }
    i += 2 + len
  }
  return { entete: o, sos, patche }
}

function patcherTiff(o: Uint8Array, t: number, fin: number): boolean {
  const le = o[t] === 0x49 && o[t + 1] === 0x49
  if (!le && !(o[t] === 0x4d && o[t + 1] === 0x4d)) return false
  const u16 = (p: number): number => (le ? o[p]! | (o[p + 1]! << 8) : (o[p]! << 8) | o[p + 1]!)
  const u32 = (p: number): number => (le ? (u16(p) | (u16(p + 2) << 16)) >>> 0 : ((u16(p) << 16) | u16(p + 2)) >>> 0)
  const ifd = t + u32(t + 4)
  if (ifd + 2 > fin) return false
  const n = u16(ifd)
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + 12 * k
    if (e + 12 > fin) return false
    if (u16(e) !== 0x0112) continue
    // Seule la forme du standard est réécrite : SHORT (type 3), une valeur, cadrée
    // en tête du champ valeur. Une autre forme n'est PAS touchée (patche = faux :
    // l'appelant transcode, plutôt que de laisser une double orientation).
    if (u16(e + 2) !== 3 || u32(e + 4) !== 1) return false
    const v = e + 8
    if (le) {
      o[v] = 1
      o[v + 1] = 0
    } else {
      o[v] = 0
      o[v + 1] = 1
    }
    return true
  }
  return false
}
