/**
 * BANC DES PHOTOS DANS LE PDF (calque-image, tranche T7b-2 ;
 * `docs/calque-image/spec.md` § 4.6, § 9 T7 ; conception : t7b2-conception.md).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Avant T7b-2, le PDF sautait les photos (le devis les disait absentes). Une photo
 * y est désormais un XObject image, à SA place dans la pile de son calque : un
 * JPEG en `/DCTDecode` (octets d'origine, orientation remise à 1, la rotation dans
 * la matrice), le reste en pixels dégonflés (`/FlateDecode`, l'alpha en `/SMask`).
 *
 * ═══════════════════ CE QU'IL MESURE (headless, Chrome caché) ═══════════════════
 *
 * Fenêtre 1 280 × 800, vue ×1 : la page fait 1 280 × 800 pt, rastérisée à 72 dpi
 * par POPPLER (`pdftoppm`, sans gestion de couleur : DeviceRGB = sRGB) et comparée
 * à l'export PNG du même cadre (`exporterPhotos`, le vrai composite). Quartz
 * (`sips`) relit les mêmes fichiers : son écart est RELEVÉ (il convertit la couleur
 * par son profil générique — le seuil ne porte que sur poppler).
 * Le fichier est relu EN NODE (table `xref`, longueurs, inflation zlib), sans rien
 * emprunter au module qui l'a écrit.
 *  S. PDF ≡ PNG : une photo opaque en dégradé, tournée de 30° et ×1,5, dans un
 *     calque Normal, un trait rouge PLUS ANCIEN dessous et un bleu PLUS RÉCENT
 *     dessus — écart moyen ≤ 4/255 sur sa boîte, l'ordre de l'écran aux croisements.
 *  M. CALQUE À 70 % EN MULTIPLIER : la photo seule — ≤ 4/255 sur sa boîte (l'état
 *     graphique du calque : `/ca`, `/BM`).
 *  J. JPEG AU BIT : le flux `/DCTDecode` ≡ l'original d'orientation 6 octet pour
 *     octet, hors la valeur d'orientation (= 1) ; `/DeviceRGB`, 24 × 16.
 *  G. JPEG EN NIVEAUX DE GRIS : `/DeviceGray`, flux ≡ l'original au bit, PDF ≡ PNG.
 *  O. ORIENTATION 6 : les six blocs du PDF rastérisé où le PNG les montre.
 *  A. ALPHA : une WebP (moitié droite à 50 %) sur un trait — écrite en pixels avec
 *     un `/SMask`, PDF ≡ PNG ≤ 4/255 (une couleur prémultipliée assombrirait la
 *     moitié translucide).
 *  X. DÉFORMÉE : rastérisée (l'XObject a les dimensions de sa boîte, pas de la
 *     photo), dite au devis, PDF ≡ PNG dans le quad.
 *  U. PARTAGÉE : la même photo deux fois → UN XObject image, deux `Do`.
 *  D. DEVIS ≡ FICHIER : JPEG + PNG + PNG détouré — le budget de l'ÉCRIVAIN lit le
 *     fichier à ±10 % ; le panneau (estimation sans décoder) est RELEVÉ.
 *  R. TRÈS GRAND PNG : 3 000 × 3 000 de bruit (incompressible) posé ×0,25 — le PDF
 *     sort, la photo RÉDUITE (≤ 2 × 750 px de côté), et le devis le dit.
 *  K. CMJN : un JPEG à 4 composantes et un trait — le PDF sort SANS lui, le trait
 *     dedans, et le refus le NOMME.
 *  T. JAMAIS SOUS LA POINTE : 2 s de tracé pendant la préparation (une photo
 *     déformée) — aucun bloc lourd sous la pointe, frame max ≤ 50 ms.
 *  P. PROFONDE : une photo insérée à ×10¹² → absente du PDF, et DITE.
 *  Z. STRUCTURE : pour CHAQUE fichier du banc, `xref` (20 octets/entrée, offsets),
 *     longueurs de flux, inflation des flux Flate aux tailles attendues (RVB w·h·3,
 *     masque w·h).
 * Contre-preuves (`__encre.imageSabotage`) : `pdfReencode` (J tombe),
 * `svgSansOrientation` (O tombe), `smaskPremultiplie` (A tombe), `distortAffine`
 * (X tombe), `pdfSansReduction` (R tombe : refus de budget), `svgSansRepos` (T tombe).
 * Témoin : `ENCRE_URL_TEMOIN` (la pointe avec T7b-1) — S, M, J, G, O, A, X, U, R, K ROUGES.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-image-export-pdf.mjs
 * Sorties : `ENCRE_SORTIES` (sinon `bancs/sorties/image-export-pdf/`).
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import { frame, jouer, ouvrir } from './harnais.mjs'
import { jpegBlocs, jpegOrientation, png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-export-pdf — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const SORTIES = process.env.ENCRE_SORTIES ?? fileURLToPath(new URL('./sorties/image-export-pdf/', import.meta.url))
mkdirSync(SORTIES, { recursive: true })
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/* ─────────────── les photos, ANNONCÉES avant toute mesure ─────────────── */

/** S/M : 256 × 192, dégradé doux (aucune arête : le rééchantillonnage n'y change rien). */
const IMG_S = png(256, 192, (x, y) => [40 + Math.round((180 * x) / 255), 60 + Math.round((150 * y) / 191), 150, 255], { alpha: false })
/** O/J : le JPEG d'orientation 6 (24 × 16 stockés, 16 × 24 affichés). */
const IMG_O = jpegOrientation(6)
/** G : un JPEG en niveaux de gris, 2 × 2 blocs (16 × 16). */
const IMG_G = jpegBlocs(2, 2, (i, j) => [50 + 90 * i + 60 * j], { composantes: 1 })
/** K : un JPEG CMJN (Adobe), 2 × 2 blocs. */
const IMG_K = jpegBlocs(2, 2, (i, j) => [255 - 200 * i, 255, 255 - 200 * j, 255], { composantes: 4 })
/** U : 64², une couleur. */
const IMG_U = png(64, 64, () => [200, 120, 60, 255], { alpha: false })
/** D : un PNG de 200² en dégradé, et un disque détouré. */
const IMG_D = png(200, 200, (x, y) => [x, y, (x + y) >> 1, 255], { alpha: false })
const IMG_DISQUE = png(200, 200, (x, y) => (Math.hypot(x + 0.5 - 100, y + 0.5 - 100) < 80 ? [230, 140, 30, 255] : [0, 0, 0, 0]))
/** R : 3 000² de BRUIT (graine fixe) — incompressible : ~27 Mo de pixels. */
const IMG_R = (() => {
  let g = 0x2545f491
  const alea = () => {
    g ^= g << 13
    g ^= g >>> 17
    g ^= g << 5
    return g & 255
  }
  return png(3000, 3000, () => [alea(), alea(), alea()], { alpha: false })
})()

/* ───────────────────────────── outillage ───────────────────────────── */

const b64 = (buf) => buf.toString('base64')
const appeler = (page, nom, entree) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
async function exiger(page, nom, entree) {
  const r = await appeler(page, nom, entree)
  if (!r.ok) throw new Error(`${nom} : ${JSON.stringify(r.erreur)}`)
  return r.sortie
}
const importer = (page, buf, nom, type = 'image/png') => page.evaluate(([b, n, t]) => window.__encre.images.importer(b, n, t), [b64(buf), nom, type])
async function poserPhoto(page, buf, nom, calque, m, type = 'image/png', filtre = undefined) {
  const r = await importer(page, buf, nom, type)
  if (!r.ok) throw new Error('import refusé : ' + r.raison)
  const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: r.img, m, calque, ...(filtre ? { filtre } : {}) })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  return { id: p.id, img: r.img }
}
const vue = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])
const sabotage = (page, o) => page.evaluate((s) => Object.assign(window.__encre.imageSabotage, s), o)
/** Monde → écran (= page du PDF) pour la vue ×1 centrée en (500, 400). */
const ecr = (x, y) => [640 + (x - 500), 400 + (y - 400)]
/** Une matrice texel → monde : rotation `deg`, échelle `k`, le texel (cu, cv) en (cx, cy). */
function placement(deg, k, cu, cv, cx, cy) {
  const r = (deg * Math.PI) / 180
  const a = k * Math.cos(r)
  const b = -k * Math.sin(r)
  const c = k * Math.sin(r)
  const d = k * Math.cos(r)
  return [a, b, cx - (a * cu + b * cv), c, d, cy - (c * cu + d * cv), 0, 0, 1]
}

async function calqueSeul(page, nom, opts = {}) {
  const l = await exiger(page, 'calques.lister', {})
  for (const c of l.calques ?? []) if (c.visible !== false) await exiger(page, 'calques.modifier', { id: c.id, visible: false })
  const id = (await exiger(page, 'calques.creer', { nom, auDessusDe: l.actif })).id
  await exiger(page, 'calques.modifier', { id, actif: true, visible: true, ...opts })
  return id
}
const trait = (page, calque, d, couleur, taille = 24) =>
  exiger(page, 'dessin.chemins', { cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }, calqueId: calque, chemins: [{ d, brosse: 'tech', taille, couleur, opacite: 1 }] })

/** Le PDF du cadre, par le chemin du bouton (témoin : le chemin d'avant, sans photo). */
async function pdfDe(page, cadre = 'vue') {
  const r = await page.evaluate(async (c) => {
    const E = window.__encre
    if (E.pdfOctetsPhotos) return await E.pdfOctetsPhotos(c, true)
    const o = await E.pdfOctets(c, true)
    return { refus: null, octets: o?.octets ?? 0, b64: o?.b64 ?? null, devisEcrivain: 0, avertissements: E.pdfPlan(c).avertissements }
  }, cadre)
  return { ...r, buf: r.b64 === null ? null : Buffer.from(r.b64, 'base64') }
}

/** Le PNG de la vue (le vrai composite), aux points demandés. */
async function pixelsPng(page, pts) {
  return page.evaluate(async (p) => {
    const E = window.__encre
    const d = { cadre: 'vue', taille: 1, format: 'png', fond: true, qualite: 0.92, telecharger: false }
    const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
    if (!b.ok) return null
    return p.map(([x, y]) => E.exportPixel(x, y))
  }, pts)
}

/* ──────────────────── le fichier, relu en Node ──────────────────── */

/** Les objets du PDF par la table `xref` (et les défauts de structure relevés). */
function lirePdf(buf) {
  const txt = buf.toString('latin1')
  const erreurs = []
  const sx = txt.lastIndexOf('startxref')
  const debut = parseInt(txt.slice(sx + 9).trim(), 10)
  const m = /^xref\n0 (\d+)\n/.exec(txt.slice(debut))
  if (m === null) return { objets: new Map(), erreurs: ['xref introuvable'] }
  const n = +m[1]
  let p = debut + m[0].length
  const offsets = []
  for (let i = 0; i < n; i++) {
    const e = txt.slice(p, p + 20)
    p += 20
    if (!/^\d{10} \d{5} [nf] \n$/.test(e)) erreurs.push(`entrée ${i} de la xref`)
    offsets.push(parseInt(e.slice(0, 10), 10))
  }
  const objets = new Map()
  for (let i = 1; i < n; i++) {
    const tete = `${i} 0 obj\n`
    const o = offsets[i]
    if (!txt.startsWith(tete, o)) {
      erreurs.push(`offset de l'objet ${i}`)
      continue
    }
    const d = o + tete.length
    const fs = txt.indexOf('\nstream\n', d)
    const fe = txt.indexOf('\nendobj', d)
    if (fs >= 0 && fs < fe) {
      const dict = txt.slice(d, fs)
      const len = +(/\/Length (\d+)/.exec(dict)?.[1] ?? -1)
      const s0 = fs + 8
      if (len < 0 || !txt.startsWith('\nendstream', s0 + len)) erreurs.push(`longueur du flux ${i}`)
      objets.set(i, { dict, flux: buf.subarray(s0, s0 + Math.max(0, len)) })
    } else objets.set(i, { dict: txt.slice(d, fe), flux: null })
  }
  return { objets, erreurs }
}

const entier = (dict, cle) => +(new RegExp(`/${cle} (\\d+)`).exec(dict)?.[1] ?? -1)
/** Les XObjects image (masques compris) et le flux de contenu (objet 4), dégonflé. */
function imagesDe(pdf) {
  const images = []
  for (const [id, o] of pdf.objets) {
    if (!/\/Subtype \/Image/.test(o.dict)) continue
    images.push({ id, dict: o.dict, flux: o.flux, w: entier(o.dict, 'Width'), h: entier(o.dict, 'Height'), smask: entier(o.dict, 'SMask') })
  }
  const masques = new Set(images.filter((i) => i.smask > 0).map((i) => i.smask))
  const c = pdf.objets.get(4)
  let contenu = ''
  try {
    contenu = c?.flux ? zlib.inflateSync(c.flux).toString('latin1') : ''
  } catch {
    contenu = ''
  }
  return { photos: images.filter((i) => !masques.has(i.id)), masques: images.filter((i) => masques.has(i.id)), contenu }
}

/** La STRUCTURE d'un fichier : xref, longueurs, flux Flate gonflés à la bonne taille. */
const structures = []
function noterStructure(nom, buf) {
  const pdf = lirePdf(buf)
  const err = [...pdf.erreurs]
  for (const [id, o] of pdf.objets) {
    if (o.flux === null || !/\/FlateDecode/.test(o.dict)) continue
    let brut
    try {
      brut = zlib.inflateSync(o.flux)
    } catch {
      err.push(`flux ${id} ne se gonfle pas`)
      continue
    }
    if (/\/Subtype \/Image/.test(o.dict)) {
      const n = entier(o.dict, 'Width') * entier(o.dict, 'Height') * (/\/DeviceGray/.test(o.dict) ? 1 : 3)
      if (brut.length !== n) err.push(`image ${id} : ${brut.length} octets au lieu de ${n}`)
    }
  }
  structures.push({ nom, erreurs: err })
}

/** Les lecteurs : poppler (le juge) et Quartz (relevé). */
const aPoppler = (() => {
  try {
    execFileSync('/usr/bin/env', ['which', 'pdftoppm'], { stdio: 'pipe' })
    return true
  } catch {
    return false
  }
})()
function rasteriser(buf, nom) {
  const base = join(SORTIES, nom)
  writeFileSync(`${base}.pdf`, buf)
  const out = {}
  if (aPoppler) {
    execFileSync('/usr/bin/env', ['pdftoppm', '-r', '72', '-png', '-singlefile', `${base}.pdf`, `${base}-poppler`], { stdio: 'pipe' })
    out.poppler = decoderPng(readFileSync(`${base}-poppler.png`))
  }
  try {
    execFileSync('/usr/bin/sips', ['-s', 'format', 'png', `${base}.pdf`, '--out', `${base}-quartz.png`], { stdio: 'pipe' })
    out.quartz = decoderPng(readFileSync(`${base}-quartz.png`))
  } catch {
    out.quartz = null
  }
  return out
}
const lire = (img, pts) => (img ? pts.map(([x, y]) => {
  const i = (Math.round(y) * img.w + Math.round(x)) * img.bpp
  return [img.px[i], img.px[i + 1], img.px[i + 2], 255]
}) : null)

function decoderPng(buf) {
  // Le décodeur de `banc-aplat-rendu.mjs`, recopié (profondeur 8, types 2 et 6).
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('ce n’est pas un PNG')
  let o = 8
  let w = 0
  let h = 0
  let prof = 0
  let type = 0
  let entrelace = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') {
      w = d.readUInt32BE(0)
      h = d.readUInt32BE(4)
      prof = d[8]
      type = d[9]
      entrelace = d[12]
    } else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
  }
  if (prof !== 8 || entrelace !== 0 || (type !== 6 && type !== 2)) throw new Error(`PNG non géré (${prof}, ${type}, ${entrelace})`)
  const bpp = type === 6 ? 4 : 3
  const brut = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * bpp)
  let p = 0
  for (let y = 0; y < h; y++) {
    const filtre = brut[p++]
    const lig = y * w * bpp
    const prec = (y - 1) * w * bpp
    for (let i = 0; i < w * bpp; i++) {
      const x = brut[p + i]
      const a = i >= bpp ? out[lig + i - bpp] : 0
      const b = y > 0 ? out[prec + i] : 0
      const c = i >= bpp && y > 0 ? out[prec + i - bpp] : 0
      let v
      if (filtre === 0) v = x
      else if (filtre === 1) v = x + a
      else if (filtre === 2) v = x + b
      else if (filtre === 3) v = x + ((a + b) >> 1)
      else {
        const pa = Math.abs(b - c)
        const pb = Math.abs(a - c)
        const pc = Math.abs(a + b - 2 * c)
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
      }
      out[lig + i] = v & 255
    }
    p += w * bpp
  }
  return { w, h, bpp, px: out }
}

const grille = (x0, y0, x1, y1, pas) => {
  const pts = []
  for (let y = y0; y <= y1; y += pas) for (let x = x0; x <= x1; x += pas) pts.push([x, y])
  return pts
}
function ecartMoyen(a, b) {
  if (a === null || b === null || a.length !== b.length) return 255
  let s = 0
  for (let i = 0; i < a.length; i++) s += (Math.abs(a[i][0] - b[i][0]) + Math.abs(a[i][1] - b[i][1]) + Math.abs(a[i][2] - b[i][2])) / 3
  return s / a.length
}
const proche = (a, c, t = 30) => a !== null && a !== undefined && Math.max(...c.map((v, i) => Math.abs(a[i] - v))) <= t
const r2 = (v) => +v.toFixed(2)

/** PDF ≡ PNG sur `pts` : écarts poppler (juge) et Quartz (relevé), et le fichier. */
async function comparer(page, nom, pts) {
  const pdf = await pdfDe(page)
  const b = await pixelsPng(page, pts)
  if (pdf.buf === null) return { pdf, ecart: 255, quartz: null, imgs: null }
  noterStructure(nom, pdf.buf)
  const r = rasteriser(pdf.buf, nom)
  return {
    pdf,
    ecart: r2(ecartMoyen(lire(r.poppler, pts), b)),
    quartz: r.quartz ? r2(ecartMoyen(lire(r.quartz, pts), b)) : null,
    imgs: imagesDe(lirePdf(pdf.buf)),
    a: lire(r.poppler, pts),
    b,
  }
}

/* ───────────────────────────── les phases ───────────────────────────── */

async function phaseS(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'S')
  await trait(page, calque, 'M 380 330 L 620 330', '#d02020')
  await poserPhoto(page, IMG_S, 'S.png', calque, placement(30, 1.5, 128, 96, 500, 400))
  await trait(page, calque, 'M 380 470 L 620 470', '#2040d0')
  await dodo(400)
  await frame(page, 6)
  const [cx0, cy0] = ecr(330, 250)
  const [cx1, cy1] = ecr(670, 550)
  const pts = grille(cx0, cy0, cx1, cy1, 9)
  const croisements = [ecr(500, 330), ecr(500, 470)]
  const c = await comparer(page, `${tag}-S`, [...pts, ...croisements])
  const n = c.imgs?.photos.length ?? 0
  const e = r2(ecartMoyen(c.a?.slice(0, pts.length) ?? null, c.b?.slice(0, pts.length) ?? null))
  j.cas(`${tag} · S · PDF ≡ PNG : photo tournée ×1,5 entre deux traits — écart moyen sur sa boîte (poppler ; Quartz relevé)`, '1 XObject · ≤ 4/255',
    { refus: c.pdf.refus, xobjets: n, poppler: e, quartz: c.quartz }, n === 1 && e <= 4)
  const k = pts.length
  j.cas(`${tag} · S · l'ORDRE dans le fichier : le trait plus ancien sous la photo, le plus récent dessus`, 'PDF ≈ PNG aux deux croisements',
    { pdf: [c.a?.[k]?.slice(0, 3), c.a?.[k + 1]?.slice(0, 3)], png: [c.b?.[k]?.slice(0, 3), c.b?.[k + 1]?.slice(0, 3)] },
    proche(c.a?.[k], c.b?.[k] ?? [0, 0, 0], 12) && proche(c.a?.[k + 1], c.b?.[k + 1] ?? [0, 0, 0], 12))
}

async function phaseM(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'M', { opacite: 0.7, fusion: 'multiply' })
  await poserPhoto(page, IMG_S, 'M.png', calque, placement(-20, 1.4, 128, 96, 500, 400))
  await dodo(400)
  await frame(page, 6)
  const [x0, y0] = ecr(360, 290)
  const [x1, y1] = ecr(640, 510)
  const c = await comparer(page, `${tag}-M`, grille(x0, y0, x1, y1, 9))
  const dict = c.pdf.buf === null ? '' : [...lirePdf(c.pdf.buf).objets.values()].map((o) => o.dict).join('\n')
  const etat = /\/ca 0\.7 \/BM \/Multiply/.test(dict)
  j.cas(`${tag} · M · calque à 70 % en Multiplier : l'état graphique du calque sur la photo, PDF ≡ PNG`, '/ca 0.7 /BM /Multiply · ≤ 4/255',
    { etat, poppler: c.ecart, quartz: c.quartz }, etat && (c.imgs?.photos.length ?? 0) === 1 && c.ecart <= 4)
}

/** O + J : le JPEG d'orientation 6, ×10, au centre de la vue. */
async function phaseO(j, page, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? `O-${Object.keys(sab)[0]}` : 'O')
  await poserPhoto(page, IMG_O, sab ? `O-${Object.keys(sab)[0]}.jpg` : 'O.jpg', calque, [10, 0, 420, 0, 10, 280, 0, 0, 1], 'image/jpeg')
  await dodo(400)
  await frame(page, 6)
  const centres = []
  for (let r = 0; r < 3; r++) for (let col = 0; col < 2; col++) centres.push(ecr(420 + 40 + 80 * col, 280 + 40 + 80 * r))
  if (sab) await sabotage(page, sab)
  let c
  try {
    c = await comparer(page, `${tag}-O${sab ? '-cp' : ''}`, centres)
  } finally {
    if (sab) await sabotage(page, { svgSansOrientation: false, pdfReencode: false })
  }
  const ok = c.a !== null && c.b !== null && centres.every((_, i) => proche(c.a[i], c.b[i], 20))
  const dct = c.imgs?.photos.find((i) => /\/DCTDecode/.test(i.dict)) ?? null
  let diff = -1
  let valeur = null
  if (dct !== null && dct.flux.length === IMG_O.length) {
    diff = 0
    for (let i = 0; i < IMG_O.length; i++) if (dct.flux[i] !== IMG_O[i]) diff++
    const o = 2 + 4 + 6 + 18
    valeur = (dct.flux[o] << 8) | dct.flux[o + 1]
  }
  const jOk = dct !== null && diff >= 0 && diff <= 2 && valeur === 1 && /\/DeviceRGB/.test(dct.dict) && dct.w === 24 && dct.h === 16
  if (sab?.svgSansOrientation) {
    j.cas('CP · svgSansOrientation : les blocs du JPEG orienté où l\'écran les montre', '6/6', { blocs: ok }, ok, { contrePreuve: true })
    return
  }
  if (sab?.pdfReencode) {
    j.cas('CP · pdfReencode : le flux /DCTDecode ≡ l\'original', '≤ 2 octets', { dct: dct !== null, diff }, jOk, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · O · JPEG orientation 6, ×10 : les six blocs du PDF rastérisé où le PNG (l'écran) les montre`, '6/6',
    { pdf: c.a?.map((p) => p.slice(0, 3)), png: c.b?.map((p) => p?.slice(0, 3)) }, ok)
  j.cas(`${tag} · J · le flux /DCTDecode ≡ l'original octet pour octet, hors la valeur d'orientation (= 1) ; /DeviceRGB 24 × 16`, '≤ 2 octets · orientation 1',
    { flux: dct?.flux.length ?? null, original: IMG_O.length, diff, valeur, dims: dct ? [dct.w, dct.h] : null }, jOk)
}

/** G : un JPEG en niveaux de gris → /DeviceGray, au bit. */
async function phaseG(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'G')
  await poserPhoto(page, IMG_G, 'G.jpg', calque, [10, 0, 420, 0, 10, 320, 0, 0, 1], 'image/jpeg')
  await dodo(400)
  await frame(page, 6)
  const centres = []
  for (let r = 0; r < 2; r++) for (let col = 0; col < 2; col++) centres.push(ecr(420 + 40 + 80 * col, 320 + 40 + 80 * r))
  const c = await comparer(page, `${tag}-G`, centres)
  const dct = c.imgs?.photos.find((i) => /\/DCTDecode/.test(i.dict)) ?? null
  const bit = dct !== null && Buffer.compare(dct.flux, IMG_G) === 0
  const gris = dct !== null && /\/DeviceGray/.test(dct.dict)
  const ok = c.a !== null && c.b !== null && centres.every((_, i) => proche(c.a[i], c.b[i], 12))
  j.cas(`${tag} · G · un JPEG en niveaux de gris : /DeviceGray, flux ≡ l'original au bit, PDF ≡ PNG aux quatre blocs`, 'gris · au bit · 4/4',
    { gris, bit, pdf: c.a?.map((p) => p[0]), png: c.b?.map((p) => p?.[0]) }, gris && bit && ok)
}

/** A : une WebP (moitié droite à 50 %) sur un trait — pixels + /SMask. */
async function phaseA(j, page, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? 'A-cp' : 'A')
  await trait(page, calque, 'M 400 400 L 600 400', '#20a040', 40)
  const webp = await page.evaluate(async (k) => {
    const cv = new OffscreenCanvas(160, 120)
    const g = cv.getContext('2d')
    g.fillStyle = `rgb(${200 - k}, 60, 160)`
    g.fillRect(0, 0, 80, 120)
    g.fillStyle = 'rgba(40, 60, 220, 0.5)'
    g.fillRect(80, 0, 80, 120)
    const b = await cv.convertToBlob({ type: 'image/webp', quality: 1 })
    const a = new Uint8Array(await b.arrayBuffer())
    let s = ''
    for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000))
    return btoa(s)
  }, sab ? 7 : 0)
  await poserPhoto(page, Buffer.from(webp, 'base64'), sab ? 'A2.webp' : 'A.webp', calque, [1.5, 0, 380, 0, 1.5, 310, 0, 0, 1], 'image/webp')
  await dodo(400)
  await frame(page, 6)
  if (sab) await sabotage(page, sab)
  let c
  try {
    const [x0, y0] = ecr(386, 316)
    const [x1, y1] = ecr(614, 484)
    c = await comparer(page, `${tag}-A${sab ? '-cp' : ''}`, grille(x0, y0, x1, y1, 7))
  } finally {
    if (sab) await sabotage(page, { smaskPremultiplie: false })
  }
  const ph = c.imgs?.photos[0] ?? null
  const smask = ph !== null && ph.smask > 0 && /\/FlateDecode/.test(ph.dict) && (c.imgs?.masques.length ?? 0) === 1
  if (sab) {
    j.cas('CP · smaskPremultiplie : la WebP à 50 % ≡ PNG', '≤ 4/255', { ecart: c.ecart }, c.ecart <= 4, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · A · une WebP (moitié à 50 %) sur un trait : écrite en pixels avec un /SMask, PDF ≡ PNG`, 'Flate + SMask · ≤ 4/255',
    { smask, dims: ph ? [ph.w, ph.h] : null, poppler: c.ecart, quartz: c.quartz }, smask && c.ecart <= 4)
}

/** X : une photo DÉFORMÉE (homographie), rastérisée. */
async function phaseX(j, page, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? 'X-cp' : 'X')
  const m = [1.6, 0.3, 300, 0, 1.6, 260, 0, 0.0016, 1]
  await poserPhoto(page, IMG_S, sab ? 'X2.png' : 'X.png', calque, m)
  await dodo(400)
  await frame(page, 6)
  const pts = []
  for (let s = 0; s <= 1; s += 0.1) {
    for (let t = 0; t <= 1; t += 0.1) {
      const u = 256 * (0.15 + 0.7 * s)
      const v = 192 * (0.15 + 0.7 * t)
      const q = m[6] * u + m[7] * v + m[8]
      pts.push(ecr((m[0] * u + m[1] * v + m[2]) / q, (m[3] * u + m[4] * v + m[5]) / q))
    }
  }
  if (sab) await sabotage(page, sab)
  let c
  let plan
  try {
    c = await comparer(page, `${tag}-X${sab ? '-cp' : ''}`, pts)
    plan = await page.evaluate(() => window.__encre.pdfPlan('vue'))
  } finally {
    if (sab) await sabotage(page, { distortAffine: false })
  }
  const ph = c.imgs?.photos[0] ?? null
  const raster = ph !== null && !(ph.w === 256 && ph.h === 192)
  const dit = (plan.avertissements ?? []).some((x) => /DÉFORMÉE/.test(x))
  if (sab) {
    j.cas('CP · distortAffine : la photo déformée du PDF ≡ PNG', '≤ 4/255', { raster, ecart: c.ecart }, c.ecart <= 4, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · X · une photo DÉFORMÉE : rastérisée (XObject aux dimensions de sa boîte), dite au devis, PDF ≡ PNG dans le quad`, 'raster · dit · ≤ 4/255',
    { raster, dims: ph ? [ph.w, ph.h] : null, dit, poppler: c.ecart, quartz: c.quartz }, raster && dit && c.ecart <= 4)
}

/** U : la même photo deux fois → un XObject, deux `Do`. */
async function phaseU(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'U')
  await poserPhoto(page, IMG_U, 'U.png', calque, [2, 0, 300, 0, 2, 300, 0, 0, 1])
  await poserPhoto(page, IMG_U, 'U.png', calque, [2, 0, 560, 0, 2, 380, 0, 0, 1])
  await dodo(300)
  const pdf = await pdfDe(page)
  const im = pdf.buf === null ? null : imagesDe(lirePdf(pdf.buf))
  if (pdf.buf !== null) noterStructure(`${tag}-U`, pdf.buf)
  const x = im?.photos.length ?? 0
  const dos = im === null ? 0 : (im.contenu.match(/ Do\b/g) ?? []).length
  j.cas(`${tag} · U · la même photo posée deux fois : UN XObject image, deux Do`, '1 · 2', { xobjets: x, do: dos }, x === 1 && dos === 2)
}

/** D : devis ≡ fichier — JPEG + PNG + PNG détouré. */
async function phaseD(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'D')
  await poserPhoto(page, IMG_D, 'D.png', calque, [1, 0, 300, 0, 1, 250, 0, 0, 1])
  await poserPhoto(page, IMG_O, 'D.jpg', calque, [8, 0, 560, 0, 8, 250, 0, 0, 1], 'image/jpeg')
  await poserPhoto(page, IMG_DISQUE, 'D-disque.png', calque, [1, 0, 300, 0, 1, 470, 0, 0, 1])
  await dodo(300)
  const plan = await page.evaluate(() => window.__encre.pdfPlan('vue'))
  const pdf = await pdfDe(page)
  if (pdf.buf !== null) noterStructure(`${tag}-D`, pdf.buf)
  const fichier = pdf.buf?.length ?? 0
  const re = fichier > 0 ? pdf.devisEcrivain / fichier : 0
  const rp = fichier > 0 ? plan.octets / fichier : 0
  j.cas(`${tag} · D · devis ≡ fichier (JPEG + PNG + PNG détouré) : le budget de l'ÉCRIVAIN lit la taille réelle (±10 %) ; le panneau est relevé`, '0,9 ≤ écrivain / fichier ≤ 1,1 · « Photos : 3 »',
    { panneau: Math.round(plan.octets), rapportPanneau: +rp.toFixed(3), ecrivain: Math.round(pdf.devisEcrivain), fichier, rapport: +re.toFixed(3), lecture: plan.lecturesUi?.find((l) => /Photos/.test(l)) ?? null },
    re >= 0.9 && re <= 1.1 && (plan.lecturesUi ?? []).some((l) => /Photos : 3/.test(l)))
}

/** R : un PNG 3 000² de bruit, posé ×0,25 — réduit pour tenir le budget. */
async function phaseR(j, page, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? 'R-cp' : 'R')
  if (sab === null) await poserPhoto(page, IMG_R, 'R.png', calque, [0.25, 0, 125, 0, 0.25, 25, 0, 0, 1])
  else await page.evaluate(([c]) => {
    // La MÊME photo (déjà importée), reposée dans le calque de la contre-preuve.
    const E = window.__encre
    const s = E.strokes.find((x) => !x.deleted && x.forme === 'image' && x.w === 3000)
    return E.poserImage({ img: s.img, m: [0.25, 0, 125, 0, 0.25, 25, 0, 0, 1], calque: c })
  }, [calque])
  await dodo(400)
  await frame(page, 4)
  if (sab) await sabotage(page, sab)
  let pdf
  let plan
  try {
    plan = await page.evaluate(() => window.__encre.pdfPlan('vue'))
    pdf = await pdfDe(page)
  } finally {
    if (sab) await sabotage(page, { pdfSansReduction: false })
  }
  const im = pdf.buf === null ? null : imagesDe(lirePdf(pdf.buf))
  if (pdf.buf !== null) noterStructure(`${tag}-R${sab ? '-cp' : ''}`, pdf.buf)
  const ph = im?.photos[0] ?? null
  const cote = ph === null ? 0 : Math.max(ph.w, ph.h)
  const dit = (plan.avertissements ?? []).some((x) => /réduite/.test(x) && /R\.png/.test(x))
  const ok = pdf.refus === null && ph !== null && cote > 0 && cote <= 1500 && dit
  if (sab) {
    j.cas('CP · pdfSansReduction : le PDF du PNG de bruit sort, réduit', 'écrit · ≤ 1 500 px', { refus: pdf.refus, cote }, ok, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · R · un PNG 3 000² de bruit posé ×0,25 : le PDF sort, la photo RÉDUITE au double de la densité du cadre, et dite`, 'écrit · ≤ 1 500 px · dit',
    { refus: pdf.refus, cote, octets: pdf.buf?.length ?? 0, dit, lecture: plan.lecturesUi?.find((l) => /réduites/.test(l)) ?? null }, ok)
}

/** K : un JPEG CMJN et un trait — le PDF sort sans lui, et le nomme. */
async function phaseK(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'K')
  await trait(page, calque, 'M 380 400 L 620 400', '#d02020')
  let pose = true
  try {
    await poserPhoto(page, IMG_K, 'K.jpg', calque, [8, 0, 440, 0, 8, 300, 0, 0, 1], 'image/jpeg')
  } catch (e) {
    pose = String(e.message ?? e)
  }
  await dodo(300)
  const pdf = await pdfDe(page)
  const im = pdf.buf === null ? null : imagesDe(lirePdf(pdf.buf))
  if (pdf.buf !== null) noterStructure(`${tag}-K`, pdf.buf)
  const nomme = (pdf.avertissements ?? []).some((x) => /K\.jpg/.test(x) && /CMJN/.test(x))
  const trait1 = im !== null && / f\b|\nf\n/.test(im.contenu)
  j.cas(`${tag} · K · un JPEG en CMJN et un trait : le PDF sort SANS la photo, le trait dedans, et le refus la NOMME`, 'écrit · 0 XObject · trait · nommé',
    { pose, refus: pdf.refus, xobjets: im?.photos.length ?? null, trait: trait1, nomme }, pose === true && pdf.refus === null && im?.photos.length === 0 && trait1 && nomme)
}

/** T : un tracé PENDANT la préparation — aucun bloc lourd sous la pointe. */
async function phaseT(j, page, cdp, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? 'T-cp' : 'T')
  await poserPhoto(page, IMG_S, sab ? 'T2.png' : 'T.png', calque, [1.6, 0.3, 300, 0, 1.6, 260, 0, 0.0016, 1])
  await dodo(400)
  await frame(page, 6)
  await sabotage(page, { retardPreparation: 500, ...(sab ?? {}) })
  let r
  try {
    await page.evaluate(() => {
      const E = window.__encre
      window.__frames = { max: 0, actif: false, der: 0 }
      const f = window.__frames
      const tic = (t) => {
        if (f.actif && f.der > 0) f.max = Math.max(f.max, t - f.der)
        f.der = t
        if (f.actif || f.der === t) requestAnimationFrame(tic)
      }
      requestAnimationFrame(tic)
      window.__pdfEnCours = E.pdfOctetsPhotos ? E.pdfOctetsPhotos('vue', true) : E.pdfOctets('vue', true).then((o) => ({ refus: null, b64: o?.b64 ?? null }))
    })
    const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', modifiers: 0, force: 0.5 }
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: 200, y: 600 })
    const tDebut = await page.evaluate(() => { window.__frames.actif = true; return performance.now() })
    for (let i = 0; i < 80; i++) {
      await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: 200 + (i % 40) * 10, y: 600 + Math.floor(i / 40) * 30 })
      await dodo(25)
    }
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, force: 0, x: 590, y: 630 })
    const tFin = await page.evaluate(() => { window.__frames.actif = false; return performance.now() })
    r = await page.evaluate(async ([a, z]) => {
      const out = await window.__pdfEnCours
      const blocs = window.__encre.svgSonde ? window.__encre.svgSonde().blocs.filter((b) => b.t1 >= a) : []
      const sous = blocs.filter((b) => b.t0 < z && b.t1 > a)
      return {
        ok: out.b64 !== null, refus: out.refus, blocs: blocs.map((b) => `${b.quoi}@${Math.round(b.t0 - z)}ms`),
        sousLaPointe: sous.length, frameMax: Math.round(window.__frames.max),
      }
    }, [tDebut, tFin])
  } finally {
    await sabotage(page, { retardPreparation: 0, svgSansRepos: false })
  }
  const tenu = r.ok && r.blocs.length >= 2 && r.sousLaPointe === 0 && r.frameMax <= 50
  if (sab) {
    j.cas('CP · svgSansRepos : aucun bloc lourd pendant le tracé (PDF)', '0 sous la pointe', r, tenu, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · T · 2 s de tracé pendant la préparation du PDF : rastérisation et écriture APRÈS le relâché (frame max relevée)`, '≥ 2 blocs · 0 sous la pointe · frame max ≤ 50 ms', r, tenu)
}

/** P : une photo insérée à ×10¹² (nœud 1, insertion T5) — absente, et dite. */
async function phaseP(j, page, tag) {
  await calqueSeul(page, 'P')
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.zoomAtDirect(640, 400, 1e12 / c.tzoom)
  })
  await frame(page, 4)
  const nd = await page.evaluate(() => window.__encre.camera.node)
  await page.setInputFiles('#act-image-fichier-entree', [{ name: 'P.png', mimeType: 'image/png', buffer: IMG_U }])
  for (let k = 0; k < 60; k++) {
    if (await page.evaluate(() => window.__encre.strokes.some((s) => !s.deleted && s.forme === 'image' && (s.nd ?? 0) !== 0))) break
    await dodo(100)
  }
  await page.keyboard.press('Escape')
  await frame(page, 3)
  const plan = await page.evaluate(() => window.__encre.pdfPlan('vue'))
  const pdf = await pdfDe(page)
  const im = pdf.buf === null ? null : imagesDe(lirePdf(pdf.buf))
  const dit = (plan.avertissements ?? []).some((x) => /étage PROFOND/.test(x))
  j.cas(`${tag} · P · une photo d'un nœud profond (nœud ${nd}) : absente du PDF, et DITE au devis`, '0 XObject · dit', { refus: pdf.refus, xobjets: im?.photos.length ?? null, dit },
    (im === null || im.photos.length === 0) && dit)
}

/**
 * B : LA DÉCISION DE LA PRÉPARATION TIENT (garde T7b-2, majeur). Un PNG de bruit
 * dont le devis tient JUSTE sous le budget (pas de réduction), puis un trait
 * tracé PENDANT la préparation, qui ferait basculer la décision : le PDF porte
 * la photo telle que préparée (pleine taille). Contre-preuve
 * `exportRecalculePlans` (l'écriture recalcule) : la photo manque — et le FILET
 * la dit (« posée ou modifiée pendant la préparation — absente »), jamais en silence.
 */
/** Le zigzag, en chemins de 20 segments (l'API refuse un chemin de plus de
 * 4 096 points d'échantillonnage). */
const ZIGZAG = Array.from({ length: 8 }, (_, c) => {
  const p = [`M ${120 + 100 * c} 640`]
  for (let k = 1; k <= 20; k++) p.push(`L ${120 + 100 * c + 5 * k} ${k % 2 ? 700 : 640}`)
  return p.join(' ')
})
const zigzag = (page, calque) =>
  exiger(page, 'dessin.chemins', {
    cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }, calqueId: calque,
    chemins: ZIGZAG.map((d) => ({ d, brosse: 'tech', taille: 4, couleur: '#303030', opacite: 1 })),
  })
const etatB = { d: 0, img: null, w: 0 }
function bruit(w, h) {
  let g = 0x1f123bb5
  const alea = () => {
    g ^= g << 13
    g ^= g >>> 17
    g ^= g << 5
    return g & 255
  }
  return png(w, h, () => [alea(), alea(), alea()], { alpha: false })
}
async function phaseB(j, page, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const plan = () => page.evaluate(() => window.__encre.pdfPlan('vue'))
  if (etatB.img === null) {
    // ÉTALONNAGE : le poids du zigzag au devis, dans un calque qu'on masque ensuite.
    const cal = await calqueSeul(page, 'B-étalon')
    const avant = (await plan()).octets
    await zigzag(page, cal)
    await dodo(200)
    etatB.d = (await plan()).octets - avant
    await exiger(page, 'calques.modifier', { id: cal, visible: false })
    // Le PNG dont l'estimation tombe à d/2 SOUS le budget (taille × 1,3 + 300).
    const BUDGET = 24 * 1024 * 1024
    const cible = (BUDGET - etatB.d / 2 - 300) / 1.3
    const W2 = 2400
    let h = Math.round(cible / (3 * W2 + 1))
    let img = bruit(W2, h)
    h += Math.round((cible - img.length) / (3 * W2 + 1))
    img = bruit(W2, h)
    const r = await importer(page, img, 'B.png')
    if (!r.ok) throw new Error('import refusé : ' + r.raison)
    etatB.img = r.img
    etatB.w = W2
  }
  const calque = await calqueSeul(page, sab ? 'B-cp' : 'B')
  const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: etatB.img, m: [0.2, 0, 260, 0, 0.2, 100, 0, 0, 1], calque })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  await dodo(300)
  await frame(page, 4)
  const p0 = await plan()
  const premisse0 = p0.refus === null && !(p0.avertissements ?? []).some((x) => /réduite/.test(x))
  await sabotage(page, { retardPreparation: 1500, ...(sab ?? {}) })
  let pdf
  let p1
  try {
    await page.evaluate(() => { window.__pdfB = window.__encre.pdfOctetsPhotos ? window.__encre.pdfOctetsPhotos('vue', true) : null })
    await dodo(200)
    await zigzag(page, calque)
    p1 = await plan()
    const r = await page.evaluate(async () => (window.__pdfB === null ? null : await window.__pdfB))
    pdf = r === null ? await pdfDe(page) : { ...r, buf: r.b64 === null ? null : Buffer.from(r.b64, 'base64') }
  } finally {
    await sabotage(page, { retardPreparation: 0, exportRecalculePlans: false })
  }
  const premisse1 = (p1.avertissements ?? []).some((x) => /réduite/.test(x))
  const im = pdf.buf === null ? null : imagesDe(lirePdf(pdf.buf))
  if (pdf.buf !== null) noterStructure(`${tag}-B${sab ? '-cp' : ''}`, pdf.buf)
  const ph = im?.photos[0] ?? null
  const presente = ph !== null && ph.w === etatB.w
  const dit = (pdf.avertissements ?? []).some((x) => /pendant la préparation — absente/.test(x))
  const mesure = { premisse: { avant: premisse0, basculeApresTrait: premisse1, zigzag: etatB.d }, refus: pdf.refus, xobjet: ph ? [ph.w, ph.h] : null, dit }
  if (sab) {
    j.cas('CP · exportRecalculePlans : la photo préparée est dans le PDF', 'présente', mesure, presente, { contrePreuve: true })
    j.cas(`${tag} · B · FILET : sous la contre-preuve, la photo qui manque est DITE (« modifiée pendant la préparation — absente »), jamais en silence`, 'dit', mesure, premisse0 && premisse1 && !presente && dit)
    return
  }
  j.cas(`${tag} · B · un trait tracé PENDANT la préparation fait basculer le devis au-delà du budget : le PDF porte la photo TELLE QUE PRÉPARÉE`, 'prémisses · présente pleine taille · rien de dit absent',
    mesure, premisse0 && premisse1 && pdf.refus === null && presente && !dit)
}

/**
 * I : LE PROFIL ICC (garde T7b-2, mineur 1). Un JPEG portant le profil Display P3
 * en DEUX segments APP2 → `/ColorSpace [/ICCBased n 0 R]`, le profil ≡ l'original
 * à l'octet, `/N 3`, le flux DCT ≡ le JPEG ; un profil INCOMPLET (1 segment sur
 * 2) → la photo passe par les pixels. Contre-preuve `pdfSansIcc`.
 */
const P3 = (() => {
  try {
    return readFileSync('/System/Library/ColorSync/Profiles/Display P3.icc')
  } catch {
    return null
  }
})()
async function phaseI(j, page, tag, sab = null) {
  if (P3 === null) {
    j.nonJoue(`${tag} · I · profil ICC`, 'Display P3.icc absent de ce système')
    return
  }
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? 'I-cp' : 'I')
  const jpeg = jpegBlocs(2, 2, (i, k) => [200 - 80 * i, 60 + 70 * k, 90], { icc: P3, iccMorceaux: 2 })
  await poserPhoto(page, jpeg, sab ? 'I2.jpg' : 'I.jpg', calque, [10, 0, 420, 0, 10, 320, 0, 0, 1], 'image/jpeg')
  await dodo(300)
  if (sab) await sabotage(page, sab)
  let pdf
  try {
    pdf = await pdfDe(page)
  } finally {
    if (sab) await sabotage(page, { pdfSansIcc: false })
  }
  const lu = pdf.buf === null ? null : lirePdf(pdf.buf)
  if (pdf.buf !== null) noterStructure(`${tag}-I${sab ? '-cp' : ''}`, pdf.buf)
  const im = lu === null ? null : imagesDe(lu)
  const dct = im?.photos.find((x) => /\/DCTDecode/.test(x.dict)) ?? null
  const n = dct === null ? -1 : +(/\/ICCBased (\d+) 0 R/.exec(dct.dict)?.[1] ?? -1)
  const prof = n > 0 ? lu.objets.get(n) : null
  const memeProfil = prof !== null && prof !== undefined && prof.flux !== null && Buffer.compare(prof.flux, P3) === 0
  const ok = dct !== null && n > 0 && memeProfil && /\/N 3/.test(prof.dict) && Buffer.compare(dct.flux, jpeg) === 0
  let lisible = true
  if (pdf.buf !== null) {
    try {
      rasteriser(pdf.buf, `${tag}-I${sab ? '-cp' : ''}`)
    } catch {
      lisible = false
    }
  }
  if (sab) {
    j.cas('CP · pdfSansIcc : le profil ICC du JPEG est dans le PDF', '/ICCBased', { iccBased: n > 0 }, ok, { contrePreuve: true })
    return
  }
  // Display P3 est un profil ICC v4 (octet 8) : l'en-tête passe en 1.7.
  const version = pdf.buf === null ? null : pdf.buf.subarray(0, 8).toString('latin1')
  j.cas(`${tag} · I · un JPEG au profil Display P3 v4 (2 segments APP2) : /ICCBased, profil ≡ l'original à l'octet, /N 3, flux DCT ≡ le JPEG, en-tête %PDF-1.7`, '/ICCBased · profil identique · lisible · 1.7',
    { dct: dct !== null, iccBased: n, memeProfil, lisible, version, v: P3[8] }, ok && lisible && version === '%PDF-1.7')
  // Un profil v2 (Adobe RGB 1998) : l'en-tête reste 1.4.
  const v2 = (() => {
    try {
      return readFileSync('/System/Library/ColorSync/Profiles/AdobeRGB1998.icc')
    } catch {
      return null
    }
  })()
  if (v2 !== null) {
    const calqueV2 = await calqueSeul(page, 'I-v2')
    const jv2 = jpegBlocs(2, 2, (i, k) => [200 - 80 * i, 60 + 70 * k, 90], { icc: v2 })
    await poserPhoto(page, jv2, 'I-v2.jpg', calqueV2, [10, 0, 420, 0, 10, 320, 0, 0, 1], 'image/jpeg')
    await dodo(300)
    const pv2 = await pdfDe(page)
    if (pv2.buf !== null) noterStructure(`${tag}-I-v2`, pv2.buf)
    const verV2 = pv2.buf === null ? null : pv2.buf.subarray(0, 8).toString('latin1')
    j.cas(`${tag} · I · un profil ICC v2 (Adobe RGB 1998) : /ICCBased, et l'en-tête reste %PDF-1.4`, '/ICCBased · 1.4',
      { version: verV2, v: v2[8], iccBased: pv2.buf !== null && /ICCBased/.test(pv2.buf.toString('latin1')) }, verV2 === '%PDF-1.4' && pv2.buf !== null && /ICCBased/.test(pv2.buf.toString('latin1')))
  }
  // Le profil INCOMPLET : par les pixels.
  const calque2 = await calqueSeul(page, 'I-incomplet')
  const casse = jpegBlocs(2, 2, (i, k) => [200 - 80 * i, 60 + 70 * k, 90], { icc: P3, iccMorceaux: 2, iccSeulement: [1] })
  await poserPhoto(page, casse, 'I-casse.jpg', calque2, [10, 0, 420, 0, 10, 320, 0, 0, 1], 'image/jpeg')
  await dodo(300)
  const pdf2 = await pdfDe(page)
  if (pdf2.buf !== null) noterStructure(`${tag}-I-incomplet`, pdf2.buf)
  const im2 = pdf2.buf === null ? null : imagesDe(lirePdf(pdf2.buf))
  const ph2 = im2?.photos[0] ?? null
  j.cas(`${tag} · I · un profil ICC INCOMPLET (1 segment sur 2) : la photo passe par les pixels, jamais un profil faux`, 'Flate · pas de /ICCBased',
    { xobjet: ph2?.dict.match(/\/Filter \/\w+/)?.[0] ?? null }, ph2 !== null && /\/FlateDecode/.test(ph2.dict) && !/ICCBased/.test(ph2.dict))
}

/**
 * E : UNE ÉTIQUETTE D'ORIENTATION NON STANDARD (garde T7b-2, mineur 2). Un JPEG
 * d'orientation 6 dont l'étiquette n'a pas la forme du standard (SHORT, DEUX
 * valeurs) : Chrome l'IGNORE (mesuré : l'écran montre l'image non tournée) alors
 * que l'analyse de l'import la lit (constat signalé, hors de cette tranche). Le
 * PDF ne doit montrer QUE ce que montre l'écran : jamais une seconde rotation —
 * ici les dimensions du SOF contredisent le plan, la photo passe par les pixels.
 * (Le cas « Chrome oriente mais le patch ne prend pas » n'a pas d'entrée connue :
 * le patch accepte exactement la forme que le décodeur honore.)
 */
async function phaseE(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'E')
  const jpeg = Buffer.from(IMG_O)
  // L'IFD0 : SOI (2) + APP1 (4) + « Exif\0\0 » (6) → TIFF ; le compte à TIFF + 14.
  jpeg.writeUInt32BE(2, 2 + 4 + 6 + 14)
  await poserPhoto(page, jpeg, 'E.jpg', calque, [10, 0, 420, 0, 10, 280, 0, 0, 1], 'image/jpeg')
  await dodo(400)
  await frame(page, 6)
  const centres = []
  for (let r = 0; r < 3; r++) for (let col = 0; col < 2; col++) centres.push(ecr(420 + 40 + 80 * col, 280 + 40 + 80 * r))
  const c = await comparer(page, `${tag}-E`, centres)
  const dct = c.imgs?.photos.find((i) => /\/DCTDecode/.test(i.dict)) ?? null
  const bit = dct !== null && Buffer.compare(dct.flux, jpeg) === 0
  const ok = c.a !== null && c.b !== null && centres.every((_, i) => proche(c.a[i], c.b[i], 20))
  const nPhotos = c.imgs?.photos.length ?? 0
  j.cas(`${tag} · E · JPEG à étiquette d'orientation NON STANDARD (ignorée par Chrome) : le PDF montre ce que montre l'écran, aux six blocs`, '1 photo · 6/6',
    { dct: dct !== null, bit, photos: nPhotos, pdf: c.a?.map((p) => p.slice(0, 3)), png: c.b?.map((p) => p?.slice(0, 3)) }, nPhotos === 1 && ok)
}

/* ───────────────────────────── l'exécution ───────────────────────────── */

async function jouerSur(j, base, tag, temoin) {
  structures.length = 0
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page, cdp } = s
  const erreurs = []
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    await frame(page, 6)
    if (!aPoppler) j.nonJoue(`${tag} · lecteur poppler`, 'pdftoppm absent — les écarts au PNG ne se jugent pas')
    await phaseS(j, page, tag)
    await phaseM(j, page, tag)
    await phaseO(j, page, tag)
    await phaseG(j, page, tag)
    await phaseA(j, page, tag)
    await phaseX(j, page, tag)
    await phaseU(j, page, tag)
    await phaseD(j, page, tag)
    await phaseR(j, page, tag)
    await phaseK(j, page, tag)
    await phaseT(j, page, cdp, tag)
    await phaseI(j, page, tag)
    await phaseE(j, page, tag)
    await phaseB(j, page, tag)
    if (!temoin) {
      await phaseO(j, page, tag, { pdfReencode: true })
      await phaseO(j, page, tag, { svgSansOrientation: true })
      await phaseA(j, page, tag, { smaskPremultiplie: true })
      await phaseX(j, page, tag, { distortAffine: true })
      await phaseR(j, page, tag, { pdfSansReduction: true })
      await phaseT(j, page, cdp, tag, { svgSansRepos: true })
      await phaseI(j, page, tag, { pdfSansIcc: true })
      await phaseB(j, page, tag, { exportRecalculePlans: true })
    }
    await phaseP(j, page, tag)
    const mal = structures.filter((x) => x.erreurs.length > 0)
    j.cas(`${tag} · Z · STRUCTURE de chaque fichier (xref, longueurs, flux Flate gonflés à w·h·3 et w·h)`, `${structures.length} fichiers sans défaut`,
      mal.length === 0 ? `${structures.length} fichiers` : mal.slice(0, 3), structures.length > 0 && mal.length === 0)
    j.cas(`${tag} · console sans erreur`, '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

await jouer('banc:image-export-pdf — les photos dans le PDF (T7b-2)', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', false)
  j.note(`fichiers et rendus : ${SORTIES}`)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-export-pdf — TÉMOIN (doit être ROUGE)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', true)
  })
}
