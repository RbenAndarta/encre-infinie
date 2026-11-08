/**
 * BANC DE image-T8a — DÉSATURER / ATTÉNUER UNE PHOTO (calque-image ;
 * `docs/calque-image/spec.md` § 7.1 et § 10, décisions du 08/11).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * La « photo pâle » du calque de mise en place n'existait pas : rien ne désature ni
 * n'atténue une photo, et l'ajustement de couleur d'un calque la refuse. image-T8a
 * pose deux réglages NON DESTRUCTIFS par photo, cochables, un pas d'annulation
 * chacun, relus au rendu (de près, en tuile, en vignette, à l'export) :
 *  - Désaturer : la luminance Rec. 709 (0,2126 R + 0,7152 G + 0,0722 B), celle de
 *    `ajust.ts` ;
 *  - Atténuer : 60 % vers le PAPIER du document, relu au rendu.
 *
 * ═══════════════════ CE QU'IL MESURE (headless, Chrome caché) ═══════════════════
 *
 * Session A (`?seed=1`, ×1) — une photo 8 × 6 texels de couleurs connues, insérée
 * par le geste (T5), sélectionnée :
 *  G. LE GESTE : « Désaturer » puis « Atténuer » dans la barre de la photo — les
 *     boutons se cochent (`aria-pressed`), la photo porte les deux réglages.
 *  D. ÉCRAN ≡ ORACLE aux centres de 6 texels intérieurs (±2/255) : désaturée +
 *     atténuée, puis atténuée seule, puis désaturée seule.
 *  U. ⌘Z / ⇧⌘Z : chaque pas rend l'état d'avant, pixels compris ; à la fin du ⌘Z,
 *     la photo est NEUTRE (aucun réglage) et ses pixels ceux de l'original.
 *  E. EXPORTS de la photo désaturée + atténuée : PNG ≡ oracle ; SVG rastérisé par
 *     Chrome ≡ oracle (un `feColorMatrix` en sRGB) ; PDF rastérisé par poppler ≡
 *     oracle, et un JPEG désaturé y passe par les PIXELS (`/FlateDecode`, pas de
 *     `/DCTDecode` qui le montrerait en couleur).
 *  V. VIGNETTE du calque : grise après Désaturer.
 * Session B (`?seed=8000`, vue dense, champ lointain) :
 *  T. TUILE : la photo désaturée dans le champ lointain ≡ oracle, et pendant le
 *     changement AUCUNE frame intermédiaire (ni fondu ni trou) : chaque frame lue
 *     vaut l'ancienne couleur ou la nouvelle.
 * Session C (base réelle, sans `?seed`) :
 *  P. PERSISTANCE : quatre photos, les quatre combinaisons des deux booléens (n°80),
 *     relues après rechargement ; une photo neutre n'a PAS de clef `couleur` sur le
 *     disque (une base sans réglage s'écrit comme avant).
 *  F. `.encre` : exporté, réimporté — les quatre combinaisons relues.
 * Contre-preuves (`__encre.imageSabotage`) : `couleurSansTuile` (T tombe),
 * `couleurSansPersistance` (P tombe), `couleurSansExportSvg` (E SVG tombe).
 * Témoin : `ENCRE_URL_TEMOIN` (da1522e, avant image-T8a) — ROUGE (aucun bouton).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-image-couleur.mjs
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import { frame, jouer, ouvrir } from './harnais.mjs'
import { cliquerBarreSelection } from './pilote.mjs'
import { jpegBlocs, png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-couleur — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const SORTIES = process.env.ENCRE_SORTIES ?? fileURLToPath(new URL('./sorties/image-couleur/', import.meta.url))
mkdirSync(SORTIES, { recursive: true })
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/* ─────────────── la photo et l'oracle, ANNONCÉS avant toute mesure ─────────────── */

/** 8 × 6 BLOCS de 16 × 16 texels, une couleur franche par bloc : au centre d'un
 * bloc, aucun lissage (écran, tuile, lecteurs PDF et SVG) ne mêle deux couleurs. */
const BLOC = 16
const couleurTexel = (x, y) => [30 + 28 * x, 40 + 35 * y, 220 - 18 * x - 10 * y]
const IMG = png(8 * BLOC, 6 * BLOC, (x, y) => [...couleurTexel(Math.floor(x / BLOC), Math.floor(y / BLOC)), 255], { alpha: false })
/** Un JPEG de 2 × 2 blocs francs (la photo du PDF « par les pixels »). */
const JPG = jpegBlocs(2, 2, (i, j) => [[200, 40, 40], [40, 160, 60], [40, 60, 210], [220, 200, 40]][i + 2 * j])
/** Les blocs lus : intérieurs (loin des poignées de la boîte). */
const LUS = [[2, 2], [3, 2], [4, 2], [5, 2], [2, 3], [5, 3]]

const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
/** L'oracle : désaturer (Rec. 709) puis atténuer (60 % vers le papier). */
function oracle(c, desature, attenue, papier) {
  let r = c
  if (desature) {
    const l = luma(c)
    r = [l, l, l]
  }
  if (attenue) r = r.map((v, i) => 0.4 * v + 0.6 * papier[i])
  return r.map((v) => Math.round(v))
}
const hexRgb = (h) => {
  const v = parseInt(h.replace('#', ''), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

/* ───────────────────────────── outillage ───────────────────────────── */

const b64 = (buf) => buf.toString('base64')
const sabotage = (page, o) => page.evaluate((s) => Object.assign(window.__encre.imageSabotage, s), o)
const image = (page, id) => page.evaluate((i) => window.__encre.image(i), id)
const vue = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])
const proches = (a, b, t = 2) => a != null && b != null && a.every((_, i) => Math.abs(a[i] - b[i]) <= t)

async function inserer(page, buf, nom, type) {
  const n0 = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'image').length)
  await page.setInputFiles('#act-image-fichier-entree', [{ name: nom, mimeType: type, buffer: buf }])
  for (let k = 0; k < 80; k++) {
    const ids = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'image').map((s) => s.id))
    if (ids.length > n0) {
      await frame(page, 4)
      return ids.at(-1)
    }
    await dodo(100)
  }
  return null
}
async function bouton(page, id) {
  if ((await page.$(`#${id}`)) === null) return `${id} absent du DOM`
  await page.evaluate(() => document.getElementById('toast')?.classList.remove('visible'))
  page.setDefaultTimeout(5000)
  try {
    await cliquerBarreSelection(page, id)
    await frame(page, 3)
    return true
  } catch (e) {
    return String(e?.message ?? e).split('\n')[0]
  } finally {
    page.setDefaultTimeout(30000)
  }
}
const coche = (page, id) => page.evaluate((k) => document.getElementById(k)?.getAttribute('aria-pressed') ?? null, id)
/** Le centre ÉCRAN du bloc (x, y) de la photo `id`. */
const centreTexel = (page, id, x, y) =>
  page.evaluate(([i, u0, v0, B]) => {
    const E = window.__encre
    const im = E.image(i)
    const m = im.m
    const u = u0 * B + B / 2
    const v = v0 * B + B / 2
    const q = m[6] * u + m[7] * v + m[8]
    const wx = im.originX + (m[0] * u + m[1] * v + m[2]) / q / im.drawZoom
    const wy = im.originY + (m[3] * u + m[4] * v + m[5]) / q / im.drawZoom
    return [E.camera.worldToScreenX(wx, wy), E.camera.worldToScreenY(wx, wy)]
  }, [id, x, y, BLOC])
/** La couleur ÉCRAN (mode d'un carré de 6 px) en ces points. */
async function ecranEn(page, pts) {
  const out = []
  for (const [x, y] of pts) {
    const buf = await page.screenshot({ type: 'png', clip: { x: Math.round(x) - 3, y: Math.round(y) - 3, width: 6, height: 6 } })
    out.push(await page.evaluate(async (b) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const g = cv.getContext('2d', { willReadFrequently: true })
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, cv.width, cv.height).data
      const n = new Map()
      for (let i = 0; i < d.length; i += 4) {
        const k = `${d[i]},${d[i + 1]},${d[i + 2]}`
        n.set(k, (n.get(k) ?? 0) + 1)
      }
      let best = ''
      let m = -1
      for (const [k, v] of n) if (v > m) { m = v; best = k }
      return best.split(',').map(Number)
    }, buf.toString('base64')))
  }
  return out
}
async function pixelsPng(page, pts) {
  return page.evaluate(async (p) => {
    const E = window.__encre
    const d = { cadre: 'vue', taille: 1, format: 'png', fond: true, qualite: 0.92, telecharger: false }
    const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
    if (!b.ok) return null
    return p.map(([x, y]) => E.exportPixel(x, y).slice(0, 3))
  }, pts)
}
const pixelsSvg = (page, texte, pts) =>
  page.evaluate(async ([t, p, w, h]) => {
    const url = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }))
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = w
      cv.height = h
      const g = cv.getContext('2d', { willReadFrequently: true })
      g.drawImage(img, 0, 0, w, h)
      return p.map(([x, y]) => Array.from(g.getImageData(Math.round(x), Math.round(y), 1, 1).data).slice(0, 3))
    } finally {
      URL.revokeObjectURL(url)
    }
  }, [texte, pts, W, H])
function decoderPng(buf) {
  let o = 8
  let w = 0
  let h = 0
  let type = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') {
      w = d.readUInt32BE(0)
      h = d.readUInt32BE(4)
      type = d[9]
    } else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
  }
  const bpp = type === 6 ? 4 : 3
  const brut = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * bpp)
  let p = 0
  for (let y = 0; y < h; y++) {
    const f = brut[p++]
    const lig = y * w * bpp
    const prec = (y - 1) * w * bpp
    for (let i = 0; i < w * bpp; i++) {
      const x = brut[p + i]
      const a = i >= bpp ? out[lig + i - bpp] : 0
      const b = y > 0 ? out[prec + i] : 0
      const c = i >= bpp && y > 0 ? out[prec + i - bpp] : 0
      let v
      if (f === 0) v = x
      else if (f === 1) v = x + a
      else if (f === 2) v = x + b
      else if (f === 3) v = x + ((a + b) >> 1)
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
function pixelsPdf(buf, nom, pts) {
  const base = join(SORTIES, nom)
  writeFileSync(`${base}.pdf`, buf)
  try {
    execFileSync('/usr/bin/env', ['pdftoppm', '-r', '72', '-png', '-singlefile', `${base}.pdf`, base], { stdio: 'pipe' })
  } catch {
    return null
  }
  const im = decoderPng(readFileSync(`${base}.png`))
  return pts.map(([x, y]) => {
    const i = (Math.round(y) * im.w + Math.round(x)) * im.bpp
    return [im.px[i], im.px[i + 1], im.px[i + 2]]
  })
}

/* ───────────────────────────── session A ───────────────────────────── */

async function sessionA(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page } = s
  const erreurs = []
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    await frame(page, 6)
    await vue(page, 500, 400, 1)
    const papier = hexRgb(await page.evaluate(() => window.__encre.stack.background.color))
    const id = await inserer(page, IMG, 'couleur.png', 'image/png')
    if (id === null) throw new Error('insertion impossible')
    // G : le geste.
    const g1 = await bouton(page, 'btn-sel-desaturer')
    const c1 = await coche(page, 'btn-sel-desaturer')
    const g2 = await bouton(page, 'btn-sel-attenuer')
    const c2 = await coche(page, 'btn-sel-attenuer')
    const im = await image(page, id)
    j.cas(`${tag} · G · « Désaturer » puis « Atténuer » dans la barre de la photo : boutons cochés, la photo porte les deux réglages`, 'cochés · {désaturée, atténuée}',
      { desaturer: g1, coche1: c1, attenuer: g2, coche2: c2, couleur: im?.couleur ?? null },
      g1 === true && g2 === true && c1 === 'true' && c2 === 'true' && im?.couleur?.desature === true && im?.couleur?.attenue === true)
    await page.keyboard.press('Escape')
    await frame(page, 4)
    const pts = []
    for (const [x, y] of LUS) pts.push(await centreTexel(page, id, x, y))
    const attendu = (d, a) => LUS.map(([x, y]) => oracle(couleurTexel(x, y), d, a, papier))
    const lire = async () => ecranEn(page, pts)
    const da = await lire()
    j.cas(`${tag} · D · désaturée + atténuée : l'écran ≡ l'oracle (Rec. 709 puis 60 % vers le papier) aux 6 texels`, '±2/255',
      { ecran: da, oracle: attendu(true, true) }, da.every((c, i) => proches(c, attendu(true, true)[i])))
    // E : les exports, sur cet état.
    const png1 = await pixelsPng(page, pts)
    j.cas(`${tag} · E · PNG de la photo désaturée + atténuée ≡ l'oracle`, '±2/255', { png: png1 }, png1 !== null && png1.every((c, i) => proches(c, attendu(true, true)[i])))
    const exportSvg = async () => {
      const svg = await page.evaluate(async () => (window.__encre.svgTextePhotos ? await window.__encre.svgTextePhotos('vue', true) : { texte: window.__encre.svgTexte('vue', true) }))
      return svg.texte === null ? null : pixelsSvg(page, svg.texte, pts)
    }
    const sv = await exportSvg()
    j.cas(`${tag} · E · SVG (rastérisé par Chrome) de la photo désaturée + atténuée ≡ l'oracle`, '±2/255', { svg: sv }, sv !== null && sv.every((c, i) => proches(c, attendu(true, true)[i])))
    if (!temoin) {
      await sabotage(page, { couleurSansExportSvg: true })
      let cp
      try {
        cp = await exportSvg()
      } finally {
        await sabotage(page, { couleurSansExportSvg: false })
      }
      j.cas('CP · couleurSansExportSvg : le SVG ≡ l\'oracle', '±2/255', { svg: cp }, cp !== null && cp.every((c, i) => proches(c, attendu(true, true)[i])), { contrePreuve: true })
    }
    const pdf = await page.evaluate(async () => (window.__encre.pdfOctetsPhotos ? await window.__encre.pdfOctetsPhotos('vue', true) : null))
    const pp = pdf?.b64 ? pixelsPdf(Buffer.from(pdf.b64, 'base64'), `${tag}-A`, pts) : null
    j.cas(`${tag} · E · PDF (poppler) de la photo désaturée + atténuée ≡ l'oracle`, '±2/255', { pdf: pp, refus: pdf?.refus ?? null }, pp !== null && pp.every((c, i) => proches(c, attendu(true, true)[i])))
    // D : les autres combinaisons, par l'historique (⌘Z rend l'état d'avant).
    await page.keyboard.press('Meta+z')
    await frame(page, 6)
    const dSeule = await lire()
    const imU1 = await image(page, id)
    await page.keyboard.press('Meta+z')
    await frame(page, 6)
    const neutre = await lire()
    const imU2 = await image(page, id)
    await page.keyboard.press('Meta+Shift+z')
    await frame(page, 6)
    const dRedo = await lire()
    j.cas(`${tag} · U · ⌘Z : désaturée seule (pixels ≡ oracle), puis NEUTRE (pixels ≡ l'original, plus de réglage) ; ⇧⌘Z : désaturée`, 'oracle à chaque pas',
      { apres1: imU1?.couleur ?? null, apres2: imU2?.couleur ?? null },
      dSeule.every((c, i) => proches(c, attendu(true, false)[i])) && imU1?.couleur?.desature === true && imU1?.couleur?.attenue !== true &&
        neutre.every((c, i) => proches(c, attendu(false, false)[i])) && (imU2?.couleur ?? null) === null &&
        dRedo.every((c, i) => proches(c, attendu(true, false)[i])))
    // V : la vignette, grise.
    await dodo(1200)
    const vig = await page.evaluate(() => {
      const cv = document.querySelector('.actif .vignette canvas')
      if (!cv) return null
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
      let n = 0
      let ecart = 0
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 200) continue
        n++
        ecart += Math.abs(d[i] - d[i + 1]) + Math.abs(d[i + 1] - d[i + 2])
      }
      return n === 0 ? null : +(ecart / n).toFixed(2)
    })
    j.cas(`${tag} · V · la vignette du calque est GRISE après Désaturer`, 'écart moyen R−G−B ≤ 4', { ecart: vig }, vig !== null && vig <= 4)
    // E : un JPEG désaturé passe par les PIXELS dans le PDF.
    await page.keyboard.press('Escape')
    const idJ = await inserer(page, JPG, 'couleur.jpg', 'image/jpeg')
    const gJ = idJ === null ? 'insertion' : await bouton(page, 'btn-sel-desaturer')
    await page.keyboard.press('Escape')
    await frame(page, 4)
    const pdfJ = await page.evaluate(async () => (window.__encre.pdfOctetsPhotos ? await window.__encre.pdfOctetsPhotos('vue', true) : null))
    const txt = pdfJ?.b64 ? Buffer.from(pdfJ.b64, 'base64').toString('latin1') : ''
    j.cas(`${tag} · E · un JPEG désaturé : écrit en PIXELS dans le PDF (aucun /DCTDecode qui le montrerait en couleur)`, 'pas de DCT · Flate',
      { bouton: gJ, dct: /\/DCTDecode/.test(txt), flate: /\/Subtype \/Image[^>]*\/FlateDecode|\/FlateDecode[^>]*\/Subtype \/Image/.test(txt) },
      gJ === true && !/\/DCTDecode/.test(txt) && /\/Subtype \/Image/.test(txt))
    // W : la vignette d'un calque à photo ATTÉNUÉE suit le changement de papier.
    const vignetteMoy = () => page.evaluate(() => {
      const cv = document.querySelector('.actif .vignette canvas')
      if (!cv) return null
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
      let n = 0
      let t = 0
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 200) continue
        n++
        t += (d[i] + d[i + 1] + d[i + 2]) / 3
      }
      return n === 0 ? null : +(t / n).toFixed(1)
    })
    const papierW = async (sab) => {
      const papier0 = await page.evaluate(() => window.__encre.stack.background.color)
      // La JPEG : son calque est l'ACTIF (inséré en dernier), celui dont la vignette est lue.
      await page.evaluate((i) => window.__encre.couleurPhotos?.([i], { desature: false, attenue: true }), idJ)
      await dodo(1200)
      const v0 = await vignetteMoy()
      if (sab) await sabotage(page, sab)
      let v1
      try {
        await page.evaluate(() => window.__encre.papierPoser?.('#202020'))
        await dodo(1500)
        v1 = await vignetteMoy()
      } finally {
        if (sab) await sabotage(page, { papierSansVignette: false })
        await page.evaluate((h) => window.__encre.papierPoser?.(h), papier0)
        await dodo(800)
      }
      return { avant: v0, apres: v1 }
    }
    const w = await papierW(null)
    j.cas(`${tag} · W · papier passé au sombre : la vignette du calque à photo ATTÉNUÉE suit (elle s'assombrit)`, 'baisse ≥ 30', w, w.avant !== null && w.apres !== null && w.avant - w.apres >= 30)
    if (!temoin) {
      const wc = await papierW({ papierSansVignette: true })
      j.cas('CP · papierSansVignette : la vignette suit le papier', 'baisse ≥ 30', wc, wc.avant !== null && wc.apres !== null && wc.avant - wc.apres >= 30, { contrePreuve: true })
    }
    // M : un réglage coché PENDANT la préparation du PDF — la photo est DITE absente,
    // jamais écrite à l'ancien réglage (le filet de T7b-2, signature de la photo).
    const pendant = async (sab) => {
      await page.evaluate((i) => window.__encre.couleurPhotos?.([i], null), id)
      await sabotage(page, { retardPreparation: 1200, ...(sab ?? {}) })
      try {
        await page.evaluate(() => { window.__pdfM = window.__encre.pdfOctetsPhotos ? window.__encre.pdfOctetsPhotos('vue', true) : Promise.resolve(null) })
        await dodo(300)
        await page.evaluate((i) => window.__encre.couleurPhotos?.([i], { desature: true, attenue: false }), id)
        const r = await page.evaluate(async () => {
          const o = await window.__pdfM
          return o === null ? null : { refus: o.refus, avert: o.avertissements, b64: o.b64 }
        })
        const txt = r?.b64 ? Buffer.from(r.b64, 'base64').toString('latin1') : ''
        return {
          refus: r?.refus ?? null,
          dite: (r?.avert ?? []).some((x) => /pendant la préparation — absente/.test(x)),
          images: (txt.match(/\/Subtype \/Image/g) ?? []).length,
        }
      } finally {
        await sabotage(page, { retardPreparation: 0, signatureSansCouleur: false })
      }
    }
    const mm = await pendant(null)
    // Deux photos dans la vue (la PNG réglée pendant la préparation, la JPEG) : la
    // JPEG reste écrite, la PNG est dite absente.
    j.cas(`${tag} · M · Désaturer coché PENDANT la préparation du PDF : la photo est DITE absente (« modifiée pendant la préparation »), pas écrite à l'ancien réglage`, 'dite · une seule image écrite',
      mm, mm.refus === null && mm.dite && mm.images === 1)
    if (!temoin) {
      const mc = await pendant({ signatureSansCouleur: true })
      j.cas('CP · signatureSansCouleur : la photo modifiée pendant la préparation est dite absente', 'dite', mc, mc.refus === null && mc.dite && mc.images === 1, { contrePreuve: true })
    }
    j.cas(`${tag} · A · console sans erreur`, '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── session B ───────────────────────────── */

async function attendreCouverture(page, ms = 30000) {
  const fin = Date.now() + ms
  while (Date.now() < fin) {
    if (await page.evaluate(() => window.__encre.stack.chunksCaches && window.__encre.tiles.coverageComplete)) {
      await dodo(300)
      await frame(page, 4)
      return true
    }
    await dodo(100)
  }
  return false
}

async function sessionB(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=8000' })
  const { page } = s
  try {
    await frame(page, 6)
    const r = await page.evaluate(([b]) => window.__encre.images.importer(b, 'tuile.png', 'image/png'), [b64(IMG)])
    if (!r.ok) throw new Error('import refusé : ' + r.raison)
    const lid = await page.evaluate(() => window.encre.appeler('calques.creer', { nom: 'Photo tuile' }).then((x) => x.sortie.id))
    // Le document de `?seed=8000` couvre ±9 000 unités ; le champ lointain y est
    // engagé à ×0,05 (mesuré). 8 × 6 blocs de 1 600 unités (100 par texel), centrés
    // en (0, 0) : un bloc fait 80 px à ×0,05.
    const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: r.img, m: [100, 0, -6400, 0, 100, -4800, 0, 0, 1], calque: lid })
    if (!p.ok) throw new Error('pose refusée : ' + p.raison)
    const papier = hexRgb(await page.evaluate(() => window.__encre.stack.background.color))
    const tour = async (sab) => {
      await vue(page, 0, 0, 0.05)
      const couvert = await attendreCouverture(page)
      const [x, y] = await centreTexel(page, p.id, 3, 2)
      const avant = (await ecranEn(page, [[x, y]]))[0]
      if (sab) await sabotage(page, sab)
      // Le FILM : la couleur au point, à chaque frame, pendant 1,5 s après le réglage.
      await page.evaluate(([px, py]) => {
        const E = window.__encre
        const gl = E.gl
        window.__film = []
        const k = gl.drawingBufferWidth / E.app.renderer.screen.width
        const lit = () => {
          const b = new Uint8Array(4)
          gl.readPixels(Math.round(px * k), gl.drawingBufferHeight - 1 - Math.round(py * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b)
          window.__film.push([b[0], b[1], b[2]])
        }
        E.app.ticker.add(lit, null, -1000)
        window.__arreterFilm = () => E.app.ticker.remove(lit)
      }, [x, y])
      let pose = 'absent'
      try {
        pose = await page.evaluate((i) => (typeof window.__encre.couleurPhotos === 'function' ? window.__encre.couleurPhotos([i], { desature: true, attenue: false }) : 'absent'), p.id)
        await dodo(1500)
        await frame(page, 4)
      } finally {
        if (sab) await sabotage(page, { couleurSansTuile: false })
      }
      const film = await page.evaluate(() => {
        window.__arreterFilm?.()
        return window.__film
      })
      const apres = (await ecranEn(page, [[x, y]]))[0]
      const nouveau = oracle(couleurTexel(3, 2), true, false, papier)
      const ancien = oracle(couleurTexel(3, 2), false, false, papier)
      const intermediaires = film.filter((c) => !proches(c, nouveau, 3) && !proches(c, ancien, 3)).length
      // Rendre la photo neutre pour le tour suivant.
      await page.evaluate((i) => window.__encre.couleurPhotos?.([i], null), p.id)
      await dodo(800)
      return { couvert, avant, apres, nouveau, frames: film.length, intermediaires, pose }
    }
    const t = await tour(null)
    j.cas(`${tag} · T · vue dense (champ lointain) : la photo désaturée ≡ l'oracle, et aucune frame intermédiaire pendant le changement`, 'tuiles · ≡ oracle · 0 frame intermédiaire',
      t, t.couvert && t.pose !== 'absent' && proches(t.apres, t.nouveau, 3) && t.intermediaires === 0 && t.frames > 20)
    if (!temoin) {
      const c = await tour({ couleurSansTuile: true })
      j.cas('CP · couleurSansTuile : la photo désaturée ≡ l\'oracle en tuile', '≡ oracle', { apres: c.apres, nouveau: c.nouveau }, proches(c.apres, c.nouveau, 3), { contrePreuve: true })
    }
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── session C ───────────────────────────── */

const COMBOS = [null, { desature: true, attenue: false }, { desature: false, attenue: true }, { desature: true, attenue: true }]
const nomCombo = (c) => (c === null ? 'neutre' : `${c.desature ? 'D' : '-'}${c.attenue ? 'A' : '-'}`)
const memeCouleur = (a, b) => (a ?? null) === null ? (b ?? null) === null : (b ?? null) !== null && a.desature === b.desature && a.attenue === b.attenue

async function sessionC(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H })
  const { page } = s
  try {
    await frame(page, 6)
    const poses = async () => {
      const ids = []
      for (let k = 0; k < 4; k++) {
        const r = await page.evaluate(([b, n]) => window.__encre.images.importer(b, n, 'image/png'), [b64(png(4, 4, () => [40 * k + 20, 90, 200 - 30 * k, 255], { alpha: false })), `P${k}.png`])
        const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: r.img, m: [10, 0, 100 * k, 0, 10, 0, 0, 0, 1] })
        ids.push(p.id)
        if (COMBOS[k] !== null) await page.evaluate(([i, c]) => window.__encre.couleurPhotos?.([i], c), [p.id, COMBOS[k]])
      }
      return ids
    }
    const relus = async (ids) => {
      const out = []
      for (const i of ids) out.push((await image(page, i))?.couleur ?? null)
      return out
    }
    const recharger = async () => {
      await page.evaluate(() => window.__encre.flushEcritures())
      await dodo(1200)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 6)
    }
    const ids = await poses()
    await recharger()
    const r1 = await relus(ids)
    const brut = await page.evaluate(async (liste) => {
      const db = await new Promise((res, rej) => {
        const q = indexedDB.open('encre-infinie')
        q.onsuccess = () => res(q.result)
        q.onerror = () => rej(q.error)
      })
      try {
        const tx = db.transaction('strokes', 'readonly')
        const st = tx.objectStore('strokes')
        const out = []
        for (const i of liste) out.push(await new Promise((res) => { const g = st.get(i); g.onsuccess = () => res(g.result ? Object.prototype.hasOwnProperty.call(g.result, 'couleur') : null) }))
        return out
      } finally {
        db.close()
      }
    }, ids)
    j.cas(`${tag} · P · les 4 combinaisons (neutre, D, A, DA) relues après rechargement ; la photo NEUTRE n'a pas de clef « couleur » sur le disque`, 'neutre D- -A DA · clef absente sur la neutre',
      { relu: r1.map(nomCombo), clef: brut }, r1.every((c, k) => memeCouleur(c, COMBOS[k])) && brut[0] === false && brut.slice(1).every((x) => x === true))
    // F : `.encre`.
    const ex = await page.evaluate(async () => {
      const r = await window.__encre.encreExporter(false)
      return { ok: r?.ok ?? false, b64: window.__encre.encreOctets() }
    })
    let r2 = null
    if (ex.b64) {
      await page.evaluate((b) => window.__encre.encreImporter(b), ex.b64)
      await frame(page, 6)
      const apres = await page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted && x.forme === 'image').map((x) => x.id))
      r2 = []
      for (const i of apres) r2.push((await image(page, i))?.couleur ?? null)
    }
    j.cas(`${tag} · F · .encre exporté puis réimporté : les 4 combinaisons relues`, 'neutre D- -A DA', { relu: r2?.map(nomCombo) ?? null },
      r2 !== null && r2.length === 4 && r2.every((c, k) => memeCouleur(c, COMBOS[k])))
    if (!temoin) {
      await sabotage(page, { couleurSansPersistance: true })
      let ids2
      try {
        ids2 = await poses()
        await page.evaluate(() => window.__encre.flushEcritures())
        await dodo(1200)
      } finally {
        await sabotage(page, { couleurSansPersistance: false })
      }
      await recharger()
      const r3 = await relus(ids2)
      j.cas('CP · couleurSansPersistance : les 4 combinaisons relues', 'neutre D- -A DA', { relu: r3.map(nomCombo) }, r3.every((c, k) => memeCouleur(c, COMBOS[k])), { contrePreuve: true })
    }
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── l'exécution ───────────────────────────── */

async function jouerSur(j, base, tag, temoin) {
  await sessionA(j, base, tag, temoin)
  await sessionB(j, base, tag, temoin)
  await sessionC(j, base, tag, temoin)
}

await jouer('banc:image-couleur — image-T8a, Désaturer / Atténuer une photo', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', false)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-couleur — TÉMOIN (doit être ROUGE)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', true)
  })
}
