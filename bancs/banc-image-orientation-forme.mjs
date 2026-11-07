/**
 * BANC A96 — LA FORME DE L'ÉTIQUETTE D'ORIENTATION (calque-image ; constat A96,
 * trouvé par T7b-2).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * L'analyse de l'import (`entete()` du Worker) lisait la valeur de l'étiquette
 * EXIF 0x0112 SANS en vérifier la forme (type, compte) ; Chrome, lui, ne
 * l'applique que sous la forme du standard (SHORT, une valeur). Une étiquette
 * SHORT à DEUX valeurs : Chrome n'oriente pas, la fiche disait 6 — et l'export
 * vectoriel, lisant la fiche, croyait la photo tournée (le PDF la passait par
 * les pixels faute d'accord entre le SOF et le plan ; le SVG la transcodait).
 * Le patch d'orientation de l'export (T7b-1) avait, lui, SA règle de forme :
 * deux lectures, deux règles (leçon n°66).
 *
 * ═══════════════════ CE QU'IL MESURE (headless, Chrome caché) ═══════════════════
 *
 * L'ORACLE est Chrome lui-même : `createImageBitmap(…, { imageOrientation:
 * 'from-image' })` sur les mêmes octets — tourné (16 × 24) ou non (24 × 16).
 * Quatre JPEG d'orientation 6 (3 × 2 blocs), l'étiquette sous quatre formes :
 *  F1. SHORT × 1, gros-boutiste (le standard) ;
 *  F2. SHORT × 1, petit-boutiste (le standard) ;
 *  F3. SHORT × 2 (hors standard) ;
 *  F4. LONG × 1, petit-boutiste (hors standard ; la valeur lue comme SHORT
 *      donnerait 6) ;
 *  F5. SHORT × 1 DERRIÈRE 300 Ko d'autres segments (au-delà des 256 Kio que
 *      l'analyse lisait ; le patch, lui, allait à 4 Mio : une même portée, A96) ;
 *  F6. DEUX APP1 Exif, 6 puis 3 : la découverte commune retient le PREMIER — et
 *      Chrome aussi (l'oracle le dit ; sinon la règle s'alignerait sur lui) ;
 *  F7. des octets 0xFF de REMPLISSAGE devant le SOF et le SOS (un seul itérateur
 *      de segments, garde A96 passe 2) : à l'export, PDF en DCT d'origine, SVG
 *      embarquant le JPEG patché.
 * Pour chacun :
 *  - la FICHE de l'import dit ce que Chrome applique (6 s'il tourne, 1 sinon) ;
 * Pour F3 (le cas du constat), à l'export :
 *  - le PDF porte le JPEG d'ORIGINE en `/DCTDecode`, octet pour octet ;
 *  - le SVG embarque le JPEG d'origine (`data:image/jpeg`), pas un PNG transcodé ;
 *  - SVG rastérisé par Chrome ≡ PNG (l'écran) aux six blocs.
 * Contre-preuve : `__encre.images.orientationFormeLibre` (l'analyse sans règle de
 * forme) — la fiche d'un F3 redit 6.
 * Témoin : `ENCRE_URL_TEMOIN` (f317ee0, avant A96) — F3 et F4 ROUGES (fiche 6),
 * F3 export ROUGE (pixels / PNG).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-image-orientation-forme.mjs
 */
import { frame, jouer, ouvrir } from './harnais.mjs'
import { COULEURS, jpegBlocs } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-orientation-forme — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/* ─────────────── les JPEG, ANNONCÉS avant toute mesure ─────────────── */

/** APP1 Exif minimal : IFD0 = { 0x0112 : `type` × `compte`, valeur 6 }. */
function app1(petit, type, compte, valeur = 6) {
  const tiff = Buffer.alloc(26)
  const u16 = (v, o) => (petit ? tiff.writeUInt16LE(v, o) : tiff.writeUInt16BE(v, o))
  const u32 = (v, o) => (petit ? tiff.writeUInt32LE(v, o) : tiff.writeUInt32BE(v, o))
  tiff.write(petit ? 'II' : 'MM', 0, 'latin1')
  u16(42, 2)
  u32(8, 4)
  u16(1, 8)
  u16(0x0112, 10)
  u16(type, 12)
  u32(compte, 14)
  if (type === 4) u32(valeur, 18)
  else {
    u16(valeur, 18)
    if (compte === 2) u16(valeur, 20)
  }
  u32(0, 22)
  const corps = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff])
  const tete = Buffer.from([0xff, 0xe1, 0, 0])
  tete.writeUInt16BE(corps.length + 2, 2)
  return Buffer.concat([tete, corps])
}
/** Le JPEG d'orientation de `images-synthetiques`, son APP1 remplacé. */
function jpeg(petit, type, compte, decale = 0) {
  const base = jpegBlocs(3, 2, (i, j) => COULEURS[(i + 3 * j + decale) % COULEURS.length])
  return Buffer.concat([base.subarray(0, 2), app1(petit, type, compte), base.subarray(2)])
}
/** Un segment APP3 de bourrage, `n` octets de corps. */
function bourrage(n) {
  const tete = Buffer.from([0xff, 0xe3, 0, 0])
  tete.writeUInt16BE(n + 2, 2)
  return Buffer.concat([tete, Buffer.alloc(n, 0x5a)])
}
/** F5 : l'APP1 standard DERRIÈRE 300 Ko d'autres segments (au-delà de 256 Kio). */
function jpegLoin() {
  const base = jpegBlocs(3, 2, (i, j) => COULEURS[i + 3 * j])
  return Buffer.concat([base.subarray(0, 2), ...Array.from({ length: 5 }, () => bourrage(60000)), app1(false, 3, 1), base.subarray(2)])
}
/** F6 : DEUX APP1 Exif standard — 6 puis 3. */
function jpegDeux() {
  const base = jpegBlocs(3, 2, (i, j) => COULEURS[i + 3 * j])
  return Buffer.concat([base.subarray(0, 2), app1(false, 3, 1, 6), app1(true, 3, 1, 3), base.subarray(2)])
}
/** F7 : l'APP1 standard (6), et des octets 0xFF de REMPLISSAGE devant le SOF et
 * devant le SOS — que le décodeur saute. */
function jpegRemplissage() {
  const base = jpeg(false, 3, 1, 2)
  const avant = (buf, m) => {
    for (let k = 2; k + 1 < buf.length; k++) if (buf[k] === 0xff && buf[k + 1] === m) return Buffer.concat([buf.subarray(0, k), Buffer.from([0xff, 0xff, 0xff]), buf.subarray(k)])
    throw new Error('marqueur introuvable')
  }
  return avant(avant(base, 0xc0), 0xda)
}
const FORMES = [
  { nom: 'F1 · SHORT × 1, gros-boutiste', buf: jpeg(false, 3, 1) },
  { nom: 'F2 · SHORT × 1, petit-boutiste', buf: jpeg(true, 3, 1) },
  { nom: 'F3 · SHORT × 2', buf: jpeg(false, 3, 2) },
  { nom: 'F4 · LONG × 1, petit-boutiste', buf: jpeg(true, 4, 1) },
  { nom: 'F5 · SHORT × 1 derrière 300 Ko de segments', buf: jpegLoin() },
  { nom: 'F6 · deux APP1 Exif (6 puis 3)', buf: jpegDeux() },
  { nom: 'F7 · remplissage 0xFF devant le SOF et le SOS', buf: jpegRemplissage() },
]

/* ───────────────────────────── outillage ───────────────────────────── */

const b64 = (buf) => buf.toString('base64')
const appeler = (page, nom, entree) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
async function exiger(page, nom, entree) {
  const r = await appeler(page, nom, entree)
  if (!r.ok) throw new Error(`${nom} : ${JSON.stringify(r.erreur)}`)
  return r.sortie
}
const vue = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])
const ecr = (x, y) => [640 + (x - 500), 400 + (y - 400)]
async function calqueSeul(page, nom) {
  const l = await exiger(page, 'calques.lister', {})
  for (const c of l.calques ?? []) if (c.visible !== false) await exiger(page, 'calques.modifier', { id: c.id, visible: false })
  const id = (await exiger(page, 'calques.creer', { nom, auDessusDe: l.actif })).id
  await exiger(page, 'calques.modifier', { id, actif: true, visible: true })
  return id
}
/** Ce que CHROME applique : les dimensions du bitmap orienté. */
const chromeTourne = (page, buf) =>
  page.evaluate(async (b) => {
    const bin = atob(b)
    const u = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    const bm = await createImageBitmap(new Blob([u], { type: 'image/jpeg' }), { imageOrientation: 'from-image' })
    const r = { w: bm.width, h: bm.height }
    bm.close()
    return r
  }, b64(buf))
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
      return p.map(([x, y]) => Array.from(g.getImageData(Math.round(x), Math.round(y), 1, 1).data))
    } finally {
      URL.revokeObjectURL(url)
    }
  }, [texte, pts, W, H])
async function pixelsPng(page, pts) {
  return page.evaluate(async (p) => {
    const E = window.__encre
    const d = { cadre: 'vue', taille: 1, format: 'png', fond: true, qualite: 0.92, telecharger: false }
    const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
    if (!b.ok) return null
    return p.map(([x, y]) => E.exportPixel(x, y))
  }, pts)
}
const proche = (a, c, t = 20) => a != null && c != null && Math.max(...c.slice(0, 3).map((v, i) => Math.abs(a[i] - v))) <= t
/** Le flux `/DCTDecode` d'un PDF (relu en Node, par la longueur de son dictionnaire). */
function fluxDct(buf) {
  const txt = buf.toString('latin1')
  const m = /\/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/.exec(txt)
  if (m === null) return null
  const o = m.index + m[0].length
  return buf.subarray(o, o + +m[1])
}

/* ───────────────────────────── les phases ───────────────────────────── */

async function jouerSur(j, base, tag) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page } = s
  const erreurs = []
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    await frame(page, 6)
    const imgs = []
    for (const f of FORMES) {
      const c = await chromeTourne(page, f.buf)
      // Tourné d'un quart (6) ou non ; F6 : non tourné = Chrome a retenu le SECOND
      // (3, un demi-tour, mêmes dimensions) — l'oracle dit lequel.
      const attendu = c.w === 16 && c.h === 24 ? 6 : f.nom.startsWith('F6') ? 3 : 1
      const r = await page.evaluate(([b, n]) => window.__encre.images.importer(b, n, 'image/jpeg'), [b64(f.buf), `${f.nom}.jpg`])
      imgs.push(r.ok ? r.img : null)
      j.cas(`${tag} · ${f.nom} : la fiche dit ce que Chrome applique`, `orientation ${attendu} (Chrome : ${c.w} × ${c.h})`,
        { fiche: r.ok ? r.orientation : r.raison, ficheDims: r.ok ? [r.w, r.h] : null }, r.ok && r.orientation === attendu && r.w === c.w && r.h === c.h)
    }
    // F3 À L'EXPORT : ×10, au centre de la vue.
    await vue(page, 500, 400, 1)
    const calque = await calqueSeul(page, 'F3')
    const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: imgs[2], m: [10, 0, 380, 0, 10, 320, 0, 0, 1], calque })
    if (!p.ok) throw new Error('pose refusée : ' + p.raison)
    await dodo(400)
    await frame(page, 6)
    const pdf = await page.evaluate(async () => {
      const E = window.__encre
      return E.pdfOctetsPhotos ? await E.pdfOctetsPhotos('vue', true) : null
    })
    const buf = pdf?.b64 ? Buffer.from(pdf.b64, 'base64') : null
    const dct = buf === null ? null : fluxDct(buf)
    const bit = dct !== null && Buffer.compare(dct, FORMES[2].buf) === 0
    j.cas(`${tag} · F3 · PDF : le JPEG d'ORIGINE en /DCTDecode, octet pour octet`, 'DCT · au bit', { dct: dct !== null, bit, refus: pdf?.refus ?? null }, bit)
    const svg = await page.evaluate(async () => {
      const E = window.__encre
      return E.svgTextePhotos ? await E.svgTextePhotos('vue', true) : { texte: E.svgTexte('vue', true) }
    })
    const jpegEmb = svg.texte !== null && /xlink:href="data:image\/jpeg;base64,/.test(svg.texte)
    // Six blocs, 80 × 80 à l'écran (la photo NON tournée : 24 × 16 texels ×10).
    const centres = []
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) centres.push(ecr(380 + 40 + 80 * c, 320 + 40 + 80 * r))
    const a = svg.texte === null ? null : await pixelsSvg(page, svg.texte, centres)
    const b = await pixelsPng(page, centres)
    const ok = a !== null && b !== null && centres.every((_, i) => proche(a[i], b[i]))
    j.cas(`${tag} · F3 · SVG : le JPEG d'origine embarqué (pas un PNG transcodé), et SVG ≡ l'écran aux six blocs`, 'image/jpeg · 6/6',
      { jpeg: jpegEmb, svg: a?.map((x) => x.slice(0, 3)), png: b?.map((x) => x?.slice(0, 3)) }, jpegEmb && ok)
    // CONTRE-PREUVE (`orientationFormeLibre` : la lecture d'avant, sans règle de
    // forme) — un AUTRE JPEG F3 (couleurs décalées : une autre empreinte).
    if (await page.evaluate(() => typeof window.__encre.images.orientationFormeLibre === 'function')) {
      const cp = jpeg(false, 3, 2, 1)
      await page.evaluate(() => window.__encre.images.orientationFormeLibre(true))
      let r
      try {
        r = await page.evaluate(([b]) => window.__encre.images.importer(b, 'F3-cp.jpg', 'image/jpeg'), [b64(cp)])
      } finally {
        await page.evaluate(() => window.__encre.images.orientationFormeLibre(false))
      }
      j.cas('CP · orientationFormeLibre : la fiche du JPEG F3 dit ce que Chrome applique', 'orientation 1', { fiche: r.ok ? r.orientation : r.raison }, r.ok && r.orientation === 1, { contrePreuve: true })
    }
    // F7 À L'EXPORT : SOS et SOF trouvés malgré le remplissage — le JPEG d'origine
    // en DCT (seuls les 2 octets de la valeur d'orientation diffèrent, = 1), et
    // embarqué dans le SVG (patché, pas transcodé).
    {
      const c7 = await calqueSeul(page, 'F7')
      const p7 = await page.evaluate((o) => window.__encre.poserImage(o), { img: imgs[6], m: [10, 0, 420, 0, 10, 280, 0, 0, 1], calque: c7 })
      if (!p7.ok) throw new Error('pose refusée : ' + p7.raison)
      await dodo(400)
      await frame(page, 6)
      const pdf7 = await page.evaluate(async () => (window.__encre.pdfOctetsPhotos ? await window.__encre.pdfOctetsPhotos('vue', true) : null))
      const d7 = pdf7?.b64 ? fluxDct(Buffer.from(pdf7.b64, 'base64')) : null
      const orig = FORMES[6].buf
      let diff = -1
      if (d7 !== null && d7.length === orig.length) {
        diff = 0
        for (let k = 0; k < orig.length; k++) if (d7[k] !== orig[k]) diff++
      }
      const valeur = d7 === null ? null : (d7[30] << 8) | d7[31]
      j.cas(`${tag} · F7 · PDF : malgré le remplissage, le JPEG d'origine en /DCTDecode (hors la valeur d'orientation, = 1)`, 'DCT · ≤ 2 octets · orientation 1',
        { dct: d7 !== null, diff, valeur }, d7 !== null && diff >= 0 && diff <= 2 && valeur === 1)
      const svg7 = await page.evaluate(async () => (window.__encre.svgTextePhotos ? await window.__encre.svgTextePhotos('vue', true) : { texte: null }))
      const m7 = svg7.texte === null ? null : /xlink:href="data:image\/jpeg;base64,([^"]+)"/.exec(svg7.texte)
      const emb = m7 === null ? null : Buffer.from(m7[1], 'base64')
      const c = []
      for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) c.push(ecr(420 + 40 + 80 * k, 280 + 40 + 80 * r))
      const a = svg7.texte === null ? null : await pixelsSvg(page, svg7.texte, c)
      const b = await pixelsPng(page, c)
      const ok = a !== null && b !== null && c.every((_, i) => proche(a[i], b[i]))
      j.cas(`${tag} · F7 · SVG : le JPEG d'origine embarqué (patché), SVG ≡ l'écran aux six blocs`, 'image/jpeg · 6/6',
        { jpeg: emb !== null, taille: emb?.length ?? null, original: orig.length, svg: a?.map((x) => x.slice(0, 3)), png: b?.map((x) => x?.slice(0, 3)) }, emb !== null && emb.length === orig.length && ok)
    }
    // F6 : le PREMIER APP1 est celui que Chrome retient (sinon la règle commune
    // s'alignerait sur lui, et ce cas le dirait).
    const c6 = await chromeTourne(page, FORMES[5].buf)
    j.cas(`${tag} · F6 · deux APP1 Exif : Chrome retient le PREMIER — la règle commune aussi`, 'Chrome tourné (16 × 24)', c6, c6.w === 16 && c6.h === 24)
    j.cas(`${tag} · console sans erreur`, '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

await jouer('banc:image-orientation-forme — A96, la forme de l’étiquette d’orientation', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch')
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-orientation-forme — TÉMOIN (doit être ROUGE)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin')
  })
}
