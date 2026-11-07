/**
 * IMAGES SYNTHÉTIQUES DE BANC (calque-image, T0/T1) — PNG et JPEG construits
 * octet par octet, ici, en Node. AUCUNE image du web dans le dépôt : l'oracle
 * d'un banc doit être une entrée dont on connaît CHAQUE texel, et un fichier
 * trouvé ailleurs n'en est pas une.
 *
 * ─── PNG ─── signature, IHDR, IDAT (`zlib.deflateSync` des lignes filtrées 0),
 * IEND ; RGBA (type 6) ou RGB (type 2) ; `iCCP` optionnel (profil ICC joint,
 * pour la conversion de couleur de T0).
 *
 * ─── JPEG ─── un encodeur BASELINE minimal, 4:4:4, réservé aux images faites
 * de BLOCS 8 × 8 UNIFORMES : la DCT d'un bloc uniforme n'a qu'un coefficient
 * (DC = 8·(v − 128)), la table de quantification vaut 1 partout, donc le
 * décodeur rend la valeur EXACTE de chaque composante (au ±1 près de la
 * conversion YCbCr → RVB). Tables de Huffman : DC = celle de luminance de
 * l'annexe K (codes canoniques recalculés depuis BITS, comme le fait un
 * décodeur) ; AC = UN seul symbole, la fin de bloc (EOB), code « 0 ».
 * L'orientation EXIF s'écrit À LA MAIN : un segment APP1 « Exif » dont l'IFD0
 * porte la seule étiquette 0x0112.
 */
import zlib from 'node:zlib'

/* ─────────────────────────────── PNG ─────────────────────────────── */

function chunk(type, data) {
  const t = Buffer.from(type, 'latin1')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([t, data])) >>> 0, 0)
  return Buffer.concat([len, t, data, crc])
}

/**
 * @param {number} w
 * @param {number} h
 * @param {(x: number, y: number) => [number, number, number, number]} pixel RVBA 0-255
 * @param {{ alpha?: boolean, icc?: Buffer | null }} [o] `alpha: false` = type 2 (RVB)
 */
export function png(w, h, pixel, { alpha = true, icc = null } = {}) {
  const cp = alpha ? 4 : 3
  const brut = Buffer.alloc(h * (1 + w * cp))
  for (let y = 0; y < h; y++) {
    const o = y * (1 + w * cp)
    brut[o] = 0 // filtre « aucun »
    for (let x = 0; x < w; x++) {
      const p = pixel(x, y)
      for (let c = 0; c < cp; c++) brut[o + 1 + x * cp + c] = p[c]
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = alpha ? 6 : 2
  const morceaux = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr)]
  if (icc !== null) {
    morceaux.push(chunk('iCCP', Buffer.concat([Buffer.from('ICC\0\0', 'latin1'), zlib.deflateSync(icc)])))
  }
  morceaux.push(chunk('IDAT', zlib.deflateSync(brut)), chunk('IEND', Buffer.alloc(0)))
  return Buffer.concat(morceaux)
}

/* ─────────────────────────────── JPEG ─────────────────────────────── */

/** BITS/HUFFVAL de la table DC de luminance (annexe K.3, table K.3). */
const DC_BITS = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0]
const DC_VALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
/** La table AC : un seul symbole, EOB (0x00), code de longueur 1. */
const AC_BITS = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
const AC_VALS = [0]

/** Codes canoniques depuis BITS/HUFFVAL — la procédure de l'annexe C. */
function codesCanoniques(bits, vals) {
  const codes = new Map()
  let code = 0
  let k = 0
  for (let l = 1; l <= 16; l++) {
    for (let i = 0; i < bits[l - 1]; i++) codes.set(vals[k++], { code, l })
    code = (code + bits[l - 1]) << 1
  }
  return codes
}

function segment(marqueur, corps) {
  const tete = Buffer.alloc(4)
  tete[0] = 0xff
  tete[1] = marqueur
  tete.writeUInt16BE(corps.length + 2, 2)
  return Buffer.concat([tete, corps])
}

/** APP1 Exif minimal : TIFF gros-boutiste, IFD0 = { Orientation (0x0112) }. */
export function app1Orientation(orientation) {
  const tiff = Buffer.alloc(26)
  tiff.write('MM', 0, 'latin1')
  tiff.writeUInt16BE(42, 2)
  tiff.writeUInt32BE(8, 4) // IFD0 à l'octet 8
  tiff.writeUInt16BE(1, 8) // une entrée
  tiff.writeUInt16BE(0x0112, 10) // Orientation
  tiff.writeUInt16BE(3, 12) // SHORT
  tiff.writeUInt32BE(1, 14) // une valeur
  tiff.writeUInt16BE(orientation, 18) // la valeur, cadrée à gauche
  tiff.writeUInt32BE(0, 22) // pas d'IFD suivant
  return segment(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]))
}

/** RVB → YCbCr (JFIF), arrondis entiers. */
function ycc([r, g, b]) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v)))
  return [
    c(0.299 * r + 0.587 * g + 0.114 * b),
    c(-0.168736 * r - 0.331264 * g + 0.5 * b + 128),
    c(0.5 * r - 0.418688 * g - 0.081312 * b + 128),
  ]
}

/**
 * Un JPEG de `bx × by` blocs de 8 × 8 pixels UNIFORMES.
 * @param {number} bx blocs en largeur
 * @param {number} by blocs en hauteur
 * @param {(i: number, j: number) => number[]} couleur RVB du bloc (i, j) — ou, si
 *   `composantes` vaut 1 ou 4 (T7b-2), ses valeurs BRUTES : [gris], ou [C, M, J, N]
 *   à la manière d'Adobe (APP14, transformée 0 : valeurs inversées, 255 = pas d'encre)
 * @param {{ orientation?: number | null, composantes?: 1 | 3 | 4, icc?: Buffer | null, iccMorceaux?: number, iccSeulement?: number[] | null }} [o]
 *   `icc` (T7b-2) : un profil ICC porté en APP2 « ICC_PROFILE », coupé en
 *   `iccMorceaux` segments numérotés n/N ; `iccSeulement` n'écrit que ces numéros
 *   (une séquence INCOMPLÈTE, pour le cas mal formé).
 */
export function jpegBlocs(bx, by, couleur, { orientation = null, composantes = 3, icc = null, iccMorceaux = 1, iccSeulement = null } = {}) {
  const w = bx * 8
  const h = by * 8
  const dc = codesCanoniques(DC_BITS, DC_VALS)
  const ac = codesCanoniques(AC_BITS, AC_VALS)
  // Écrivain de bits, avec bourrage 0xFF → 0xFF 0x00.
  const sortie = []
  let acc = 0
  let n = 0
  const ecrire = (code, l) => {
    for (let i = l - 1; i >= 0; i--) {
      acc = (acc << 1) | ((code >> i) & 1)
      n++
      if (n === 8) {
        sortie.push(acc)
        if (acc === 0xff) sortie.push(0)
        acc = 0
        n = 0
      }
    }
  }
  const nc = composantes
  const pred = new Array(nc).fill(0)
  for (let j = 0; j < by; j++) {
    for (let i = 0; i < bx; i++) {
      const c = nc === 3 ? ycc(couleur(i, j)) : couleur(i, j)
      for (let k = 0; k < nc; k++) {
        const v = 8 * (c[k] - 128)
        const diff = v - pred[k]
        pred[k] = v
        const cat = diff === 0 ? 0 : Math.floor(Math.log2(Math.abs(diff))) + 1
        const cd = dc.get(cat)
        ecrire(cd.code, cd.l)
        if (cat > 0) ecrire(diff > 0 ? diff : diff + (1 << cat) - 1, cat)
        const eob = ac.get(0)
        ecrire(eob.code, eob.l)
      }
    }
  }
  if (n > 0) ecrire((1 << (8 - n)) - 1, 8 - n) // remplissage par des 1
  const dqt = Buffer.concat([Buffer.from([0x00]), Buffer.alloc(64, 1)])
  const sof = Buffer.alloc(6 + 3 * nc)
  sof[0] = 8
  sof.writeUInt16BE(h, 1)
  sof.writeUInt16BE(w, 3)
  sof[5] = nc
  for (let k = 0; k < nc; k++) {
    sof[6 + 3 * k] = k + 1
    sof[7 + 3 * k] = 0x11
    sof[8 + 3 * k] = 0
  }
  const dht = Buffer.concat([
    Buffer.from([0x00]), Buffer.from(DC_BITS), Buffer.from(DC_VALS),
    Buffer.from([0x10]), Buffer.from(AC_BITS), Buffer.from(AC_VALS),
  ])
  const sos = Buffer.from([nc, ...Array.from({ length: nc }, (_, k) => [k + 1, 0x00]).flat(), 0, 63, 0])
  // CMJN : le marqueur Adobe (APP14, transformée 0) que les décodeurs attendent.
  const adobe = nc === 4 ? [segment(0xee, Buffer.concat([Buffer.from('Adobe', 'latin1'), Buffer.from([0, 100, 0, 0, 0, 0, 0])]))] : []
  const app2 = []
  if (icc !== null) {
    const pas = Math.ceil(icc.length / iccMorceaux)
    for (let k = 0; k < iccMorceaux; k++) {
      if (iccSeulement !== null && !iccSeulement.includes(k + 1)) continue
      const corps = Buffer.concat([Buffer.from('ICC_PROFILE\0', 'latin1'), Buffer.from([k + 1, iccMorceaux]), icc.subarray(k * pas, (k + 1) * pas)])
      app2.push(segment(0xe2, corps))
    }
  }
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    ...(orientation === null ? [] : [app1Orientation(orientation)]),
    ...app2,
    ...adobe,
    segment(0xdb, dqt),
    segment(0xc0, sof),
    segment(0xc4, dht),
    segment(0xda, sos),
    Buffer.from(sortie),
    Buffer.from([0xff, 0xd9]),
  ])
}

/* ─────────────────────── le jeu d'essai, ANNONCÉ ─────────────────────── */

/** Six couleurs bien séparées (au moins 100 d'écart sur une composante). */
export const COULEURS = [
  [220, 40, 40], [40, 180, 60], [40, 60, 220],
  [230, 210, 40], [200, 40, 200], [40, 200, 200],
]

/**
 * Le JPEG d'ORIENTATION : 3 × 2 blocs (24 × 16 px stockés), une couleur par
 * bloc, rangées en lecture (i + 3j). Orientation 6 (« tourner de 90° dans le
 * sens horaire pour afficher ») : l'image AFFICHÉE fait 16 × 24, et son texel
 * (0, 0) est le texel STOCKÉ (0, 15) — le coin bas-gauche, bloc (0, 1) =
 * COULEURS[3]. Sans orientation (ou ignorée), le texel (0, 0) est COULEURS[0].
 */
export function jpegOrientation(orientation) {
  return jpegBlocs(3, 2, (i, j) => COULEURS[i + 3 * j], { orientation })
}
