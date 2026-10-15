/**
 * BANC DES EXPORTS VECTORIELS ZOOMÉS — les décimales du fichier (2026-10-15).
 *
 * Le défaut, trouvé en mesurant les finitions d'export : deux causes cumulées,
 * dans `vectoriel.ts`, rendaient le PDF et le SVG FAUX dès que le dessin y est
 * agrandi (`k = échelle d'export / drawZoom du trait` ≥ 10) :
 *  1. `decimalesPour` était RENVERSÉE (`⌈log₁₀(10 / k)⌉`) : elle retirait des
 *     décimales quand on zoomait — plus aucune à k = 10, un rayon de 8,16 px
 *     écrit 8 ;
 *  2. `num`, à 0 décimale, retirait les zéros de queue d'un ENTIER (160 écrit
 *     « 16 », 800 « 8 ») — d'où aussi un devis PDF qui lisait « Page 128 × 8 pt ».
 * Il suffisait d'exporter « Vue actuelle » zoomée ×10 sur de l'encre dessinée
 * à ×1. La même classe vivait hors du fichier : `lienDeLaVue` (`reperes.ts`)
 * écrivait 100000000000,4 « 1 ».
 *
 * ─────────────────────────────── L'ORACLE ──────────────────────────────────
 *
 * L'image de l'APP (export PNG du même cadre), comme `banc:pdf-union` : un
 * pixel INTÉRIEUR (voisinage 5 × 5 tout encre) que le lecteur rend papier est
 * un TROU ; un pixel de PAPIER FRANC (voisinage 5 × 5 tout papier) que le
 * lecteur encre est un EXCÈS. Lecteurs réels : Quartz (`sips`) et poppler pour
 * le PDF, Quartz et un Chrome séparé pour le SVG.
 *
 * ⚠️ AU FOND DU ZOOM, l'oracle se choisit : à ×10⁶, un disque de l'écran est un
 * polygone d'au plus 96 côtés dont la flèche se compte en MILLIERS de pixels —
 * un bord COURBE n'y est pas une vérité. Les scènes ×1000 et ×10⁶ zooment donc
 * sur le FLANC DROIT d'un trait à pression constante : le bord y est le côté
 * d'un quad, exact à l'écran comme dans le fichier.
 *
 * ─────────────────────────────── LES SCÈNES ──────────────────────────────────
 *  A · « vue » ×10 — dessiné à ×1 (k = 10) : Pinceau, Stylo en boucle, Marqueur.
 *  B · « vue » ×1000 — sur le flanc d'un trait de Pinceau (k = 1000).
 *  C · « vue » ×10⁶ — le même flanc (k = 10⁶).
 *  D · « tout le dessin » — traits dessinés à ×0,01 (k = 100).
 *  E · témoin k = 0,1 — dessiné à ×10, exporté « tout le dessin » (échelle 1) :
 *      0 décimale au correctif, là où l'ancien retrait de zéros mordrait. Lu à
 *      1024 px (la boîte agrandie ~×10) : à 1:1, un trait de 5 px n'a pas
 *      d'intérieur à mesurer, et une bande de traits jointifs CACHE les
 *      distorsions de chacun sous ses voisins (mesuré : contre-preuve muette).
 * Puis : le texte du devis (« Page 1280 × 800 pt »), sa CROISSANCE avec k contre
 * celle du fichier réel, et le lien de vue entre 1e11 et 1e12.
 *
 * ⊘ CONTRE-PREUVES par `__encre.exportDecimalesSabotage` : `formule-inverse`
 * (les décimales d'avant) doit rougir A ; `zeros-entiers` (l'ancien retrait)
 * doit rougir E.
 *
 * Headless OBLIGATOIRE ; `ENCRE_URL` obligatoire. Sorties : `ENCRE_SORTIES`.
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, recharger, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE) throw new Error('ENCRE_URL obligatoire (servir l’app à part : jamais 5173 ni 4180)')
const SORTIES = process.env.ENCRE_SORTIES ?? fileURLToPath(new URL('./sorties/export-zoom/', import.meta.url))
mkdirSync(SORTIES, { recursive: true })

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const W = 1280
const H = 800
/** Trous et excès admis, chacun en part de ce que l'app montre (encre / papier).
 * 0,02 % et non 0,5 % : un fichier juste rend 0 px d'écart dans tous les
 * lecteurs (mesuré), et l'ancienne formule SEULE (avec `num` corrigé) ne coûte
 * que 0,06 à 0,15 % — un seuil de 0,5 % la laissait passer (contre-preuve
 * complaisante au premier passage). */
const SEUIL = 0.0002
const SEUIL_ENCRE = 40
const MARGE = 3

/* ─────────────────────────────── les lecteurs ─────────────────────────────── */

const aPoppler = (() => {
  try { execFileSync('/usr/bin/env', ['which', 'pdftoppm'], { stdio: 'pipe' }); return true } catch { return false }
})()

/** sips à la taille de l'image de l'app (`-z hauteur largeur`). */
function sips(entree, sortie, w, h) {
  execFileSync('/usr/bin/sips', ['-s', 'format', 'png', '-z', String(h), String(w), entree, '--out', sortie], { stdio: 'pipe' })
  return readFileSync(sortie)
}

function poppler(entree, prefixe, w, h) {
  execFileSync('/usr/bin/env', ['pdftoppm', '-scale-to-x', String(w), '-scale-to-y', String(h), '-png', '-singlefile', entree, prefixe], { stdio: 'pipe' })
  return readFileSync(`${prefixe}.png`)
}

let aux = null
async function auxPage(w, h) {
  if (aux === null) {
    const nav = await chromium.launch({ executablePath: CHROME, headless: true })
    aux = { nav, pages: new Map() }
  }
  const cle = `${w}x${h}`
  if (!aux.pages.has(cle)) {
    const ctx = await aux.nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
    aux.pages.set(cle, await ctx.newPage())
  }
  return aux.pages.get(cle)
}

/** Le SVG nu dans un Chrome séparé, posé à la taille de l'image de l'app. */
async function chromeSvg(texte, sortie, w, h) {
  const p = await auxPage(w, h)
  const b64 = Buffer.from(texte, 'utf8').toString('base64')
  await p.setContent(`<html><body style="margin:0;background:#fff"><img style="display:block;width:${w}px;height:${h}px" src="data:image/svg+xml;base64,${b64}"></body></html>`)
  await p.waitForFunction(() => document.images[0]?.complete === true)
  const png = await p.screenshot({ clip: { x: 0, y: 0, width: w, height: h } })
  writeFileSync(sortie, png)
  return png
}

async function rgba(png) {
  const p = await auxPage(W, H)
  const r = await p.evaluate(async (b64) => {
    const bin = atob(b64)
    const u = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    const bmp = await createImageBitmap(new Blob([u], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    c.getContext('2d').drawImage(bmp, 0, 0)
    const d = c.getContext('2d').getImageData(0, 0, bmp.width, bmp.height).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000))
    return { w: bmp.width, h: bmp.height, b64: btoa(s) }
  }, png.toString('base64'))
  return { w: r.w, h: r.h, px: Buffer.from(r.b64, 'base64') }
}

/* ─────────────────────────────── la mesure ─────────────────────────────── */

const ecart = (px, i, p) => Math.max(Math.abs(px[i] - p[0]), Math.abs(px[i + 1] - p[1]), Math.abs(px[i + 2] - p[2]))

/** Trous et excès d'un rendu face à l'image de l'app, mêmes dimensions. Le
 * papier de chaque image se lit à son coin. */
function mesurer(app, rendu) {
  const w = app.w
  const h = app.h
  const pa = [app.px[0], app.px[1], app.px[2]]
  const pr = [rendu.px[0], rendu.px[1], rendu.px[2]]
  const dA = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) dA[i] = ecart(app.px, i * 4, pa)
  let interieur = 0
  let trous = 0
  let papier = 0
  let exces = 0
  for (let y = MARGE; y < h - MARGE; y++) for (let x = MARGE; x < w - MARGE; x++) {
    let mn = Infinity
    let mx = 0
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const v = dA[(y + dy) * w + x + dx]
      if (v < mn) mn = v
      if (v > mx) mx = v
    }
    const dR = ecart(rendu.px, (y * w + x) * 4, pr)
    if (mn >= SEUIL_ENCRE) {
      interieur++
      if (dR < 0.5 * dA[y * w + x]) trous++
    } else if (mx < 10) {
      papier++
      if (dR >= SEUIL_ENCRE) exces++
    }
  }
  return { interieur, trous, papier, exces, tTrous: interieur ? trous / interieur : 1, tExces: papier ? exces / papier : 1 }
}

const pct = (v) => `${(v * 100).toFixed(2)} %`

/** RGBA brut → PNG, pour REGARDER l'image de l'app à côté des rendus. */
async function versPng(img) {
  const p = await auxPage(W, H)
  const b64 = await p.evaluate(async ([w, h, px]) => {
    const bin = atob(px)
    const d = new Uint8ClampedArray(bin.length)
    for (let i = 0; i < bin.length; i++) d[i] = bin.charCodeAt(i)
    const c = new OffscreenCanvas(w, h)
    c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0)
    const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())
    let s = ''
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
    return btoa(s)
  }, [img.w, img.h, img.px.toString('base64')])
  return Buffer.from(b64, 'base64')
}

/** `ENCRE_SCENES=AE` ne joue que les scènes A et E (débogage). */
const veut = (L) => !process.env.ENCRE_SCENES || process.env.ENCRE_SCENES.includes(L)

/* ─────────────────────────────── le pilotage ─────────────────────────────── */

async function neuf(page) {
  await recharger(page, { query: '?seed=1' })
  await choisirOutil(page, 'selection')
  await page.keyboard.press('Meta+a')
  await page.waitForTimeout(150)
  await page.keyboard.press('Delete')
  await page.waitForTimeout(150)
}

async function trait(page, cdp, outil, taille, pts) {
  await choisirOutil(page, outil)
  await reglerTaille(page, taille)
  await geste(cdp, pts, { type: 'pen' })
  await page.waitForTimeout(60)
}

const zoomer = async (page, x, y, f, fois) => {
  for (let i = 0; i < fois; i++) {
    await page.evaluate(([a, b, c]) => window.__encre.camera.zoomAtDirect(a, b, c), [x, y, f])
    await frame(page, 2)
  }
}

function boucle(cx, cy, r, n = 60) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2.2
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), 0.7])
  }
  return out
}

/** Le point ÉCRAN du flanc HAUT du dernier trait, au milieu de sa ligne
 * centrale : le bord d'un quad, droit et exact. */
const flanc = (page) => page.evaluate(() => {
  const E = window.__encre
  const vivants = E.strokes.filter((s) => !s.deleted && !s.erase)
  const s = vivants[vivants.length - 1]
  const c = E.centerline(s.id)
  const i = Math.floor(c.x.length / 2)
  const wx = s.originX + c.x[i] / s.drawZoom
  const wy = s.originY + (c.y[i] - c.r[i]) / s.drawZoom
  return [E.camera.worldToScreenX(wx, wy), E.camera.worldToScreenY(wx, wy)]
})

/** Le PNG de l'app, plein format, et les deux fichiers du même cadre. */
async function exporter(page, cadre) {
  const r = await page.evaluate(async (cadre) => {
    const E = window.__encre
    const b = await E.exporter({ cadre, telecharger: false, ...(cadre === 'tout' ? { taille: 1024 } : {}) })
    if (!b.ok) return null
    const t = E.exportTaille()
    const px = new Uint8Array(t.w * t.h * 4)
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) px.set(E.exportPixel(x, y), (y * t.w + x) * 4)
    let s = ''
    for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode(...px.subarray(i, i + 0x8000))
    const p = await E.pdfOctets(cadre, true)
    return { w: t.w, h: t.h, png: btoa(s), pdf: p?.b64 ?? null, svg: E.svgTexte(cadre, true) }
  }, cadre)
  if (r === null || r.pdf === null || r.svg === null) return null
  return { app: { w: r.w, h: r.h, px: Buffer.from(r.png, 'base64') }, pdf: Buffer.from(r.pdf, 'base64'), svg: r.svg }
}

/** Les quatre lecteurs d'un export, contre l'image de l'app. */
async function lire(j, nom, base, e, o = {}) {
  writeFileSync(`${base}.pdf`, e.pdf)
  writeFileSync(`${base}.svg`, e.svg)
  writeFileSync(`${base}.app.png`, await versPng(e.app))
  const { w, h } = e.app
  const lecteurs = [
    ['PDF · Quartz', () => sips(`${base}.pdf`, `${base}.pdf.sips.png`, w, h)],
    ...(aPoppler ? [['PDF · poppler', () => poppler(`${base}.pdf`, `${base}.pdf.poppler`, w, h)]] : []),
    ['SVG · Quartz', () => sips(`${base}.svg`, `${base}.svg.sips.png`, w, h)],
    ['SVG · Chrome', () => chromeSvg(e.svg, `${base}.svg.chrome.png`, w, h)],
  ].filter(([n]) => o.lecteurs === undefined || o.lecteurs.includes(n))
  for (const [nomL, rendre] of lecteurs) {
    const opt = o.cp ? { contrePreuve: true } : {}
    const nonFiable = o.nonFiables?.[nomL]
    if (nonFiable !== undefined) {
      await rendre()
      j.nonJoue(`${nom} · ${nomL}`, nonFiable)
      continue
    }
    const img = await rgba(await rendre())
    if (img.w !== w || img.h !== h) {
      j.cas(`${nom} · ${nomL} · taille`, `${w}×${h}`, `${img.w}×${img.h}`, false, opt)
      continue
    }
    const m = mesurer(e.app, img)
    j.cas(`${nom} · ${nomL} — le fichier est l’image de l’app`, o.cp ? 'doit tomber' : `trous ≤ ${pct(SEUIL)} · excès ≤ ${pct(SEUIL)} (≥ 2 000 px d’encre et de papier)`,
      `trous ${pct(m.tTrous)} (${m.trous}/${m.interieur}) · excès ${pct(m.tExces)} (${m.exces}/${m.papier})`,
      m.interieur >= 2000 && m.papier >= 2000 && m.tTrous <= SEUIL && m.tExces <= SEUIL, opt)
  }
}

const zoomTotal = (page) => page.evaluate(() => window.__encre.camera.zoom)

await jouer('banc:export-zoom — les décimales des exports vectoriels, peints par des lecteurs réels', async (j) => {
  const { page, cdp, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
  const aSabotage = await page.evaluate(() => typeof window.__encre.exportDecimalesSabotage === 'function')
  const saboter = (m) => page.evaluate((x) => window.__encre.exportDecimalesSabotage(x), m)
  try {
    /* ─── A · « vue » ×10 ─── */
    if (veut('A')) {
    await neuf(page)
    await trait(page, cdp, 'pinceau', 12, segment(560, 385, 720, 385, 50, 0.7))
    await trait(page, cdp, 'stylo', 8, boucle(600, 420, 15))
    await trait(page, cdp, 'marqueur', 10, segment(580, 432, 700, 432, 40, 0.7))
    await zoomer(page, 640, 405, 10, 1)
    {
      const z = await zoomTotal(page)
      j.cas('A · prémisse', 'zoom 10, 3 traits', `zoom ${z} · ${await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)} traits`, Math.abs(z - 10) < 1e-6)
      const e = await exporter(page, 'vue')
      await lire(j, 'A · « vue » ×10', join(SORTIES, 'A'), e)
      // Le TEXTE du devis : la page se lit en points entiers, sans zéro mangé.
      const plan = await page.evaluate(() => window.__encre.pdfPlan('vue'))
      j.cas('A · devis PDF — « Page 1280 × 800 pt »', 'la ligne de lecture contient « Page 1280 × 800 pt »',
        (/Page [^(]*pt/.exec(plan.lecture) ?? ['(absent)'])[0], plan.lecture.includes('Page 1280 × 800 pt'))
      if (aSabotage) {
        await saboter('formule-inverse')
        const s = await exporter(page, 'vue').finally(() => saboter('aucun'))
        await lire(j, 'A · contre-preuve « formule-inverse »', join(SORTIES, 'A-formule-inverse'), s, { cp: true, lecteurs: ['PDF · Quartz', 'SVG · Chrome'] })
      } else j.nonJoue('A · contre-preuve « formule-inverse »', 'build sans `__encre.exportDecimalesSabotage`')
    }
    }

    /* ─── B, C · « vue » ×1000 et ×10⁶ sur le flanc d'un trait ─── */
    /* ⚠️ CHROME N'EST PAS UN ORACLE ICI, et c'est mesuré : dès ×1000, le fichier
     * écrit `translate(-3,4e5 …) scale(1000)` (×10⁶ : -3,4e8 et 1e6) pour des
     * coordonnées locales de quelques unités, et Skia compose en float32. Le
     * rendu est DÉTERMINISTE pour un fichier donné (trois rendus identiques)
     * mais dépend des nombres exacts : selon la position du trait, juste, 4 %
     * d'encre en trop, ou la page entière noire. Quartz, qui compose en double,
     * le peint juste. Ces cas sont donc déclarés NON JOUÉS (code 3), ni verts ni
     * rouges connus — une dette qui va et vient se dirait « soldée » à tort. Le
     * remède (rebaser l'origine locale de chaque trait près du cadre) : B59. */
    const B59 = 'Chrome (Skia, float32) ne peint pas fidèlement un SVG à grands nombres de transformation — dette B59'
    for (const [nom, fois, nonFiables] of [['B · « vue » ×1000', 3, { 'SVG · Chrome': B59 }], ['C · « vue » ×10⁶', 6, { 'SVG · Chrome': B59 }]]) {
      if (!veut(nom[0])) continue
      await neuf(page)
      await trait(page, cdp, 'pinceau', 24, segment(300, 400, 980, 400, 80, 0.7))
      const [fx, fy] = await flanc(page)
      await zoomer(page, fx, fy, 10, fois)
      const z = await zoomTotal(page)
      j.cas(`${nom} · prémisse`, `zoom 10^${fois}, flanc à l’écran`, `zoom ${z.toExponential(3)} · flanc (${fx.toFixed(1)}, ${fy.toFixed(1)})`,
        Math.abs(Math.log10(z) - fois) < 1e-6 && fx > 0 && fx < W && fy > 0 && fy < H)
      const e = await exporter(page, 'vue')
      await lire(j, nom, join(SORTIES, nom[0]), e, { nonFiables })
    }

    /* ─── D · « tout le dessin », traits dessinés à ×0,01 ─── */
    if (veut('D')) {
    await neuf(page)
    await zoomer(page, 640, 400, 0.1, 2)
    await trait(page, cdp, 'pinceau', 24, segment(300, 300, 980, 330, 60, 0.7))
    await trait(page, cdp, 'marqueur', 30, segment(300, 500, 980, 520, 40, 0.7))
    await trait(page, cdp, 'stylo', 12, boucle(640, 410, 60))
    {
      const z = await zoomTotal(page)
      const dz = await page.evaluate(() => [...new Set(window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.drawZoom))])
      j.cas('D · prémisse', 'traits dessinés à ×0,01', `zoom ${z} · drawZoom ${JSON.stringify(dz)}`, dz.length === 1 && Math.abs(dz[0] - 0.01) < 1e-9)
      const e = await exporter(page, 'tout')
      await lire(j, 'D · « tout le dessin » (k = 100)', join(SORTIES, 'D'), e)
    }
    }

    /* ─── E · témoin k = 0,1 : dessiné à ×10, exporté à ×1 ─── */
    if (veut('E')) {
    await neuf(page)
    await zoomer(page, 640, 400, 10, 1)
    // Deux BANDES de huit traits jointifs : à k = 0,1, un trait seul ne fait que
    // 5 px de large et n'a presque pas d'intérieur sous l'érosion (238 px au
    // premier passage — la contre-preuve n'y tombait que faute de matière).
    // Les bandes sont SÉPARÉES de ~10 px : à 1,2 px d'écart (premier jet), le
    // liseré entre elles basculait de part et d'autre du seuil pour 0,05 px
    // d'arrondi — la cible annoncée (0,1 unité de sortie) — et le banc mesurait
    // la fragilité de sa scène, pas le fichier.
    for (let i = 0; i < 8; i++) await trait(page, cdp, 'marqueur', 50, segment(150, 150 + i * 27, 1130, 150 + i * 27, 40, 0.7))
    for (let i = 0; i < 8; i++) await trait(page, cdp, 'fusain', 60, segment(150, 500 + i * 27, 1130, 500 + i * 27, 40, 0.7))
    {
      const dz = await page.evaluate(() => [...new Set(window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.drawZoom))])
      j.cas('E · prémisse', 'traits dessinés à ×10 (k = 0,1 en « tout le dessin »)', `drawZoom ${JSON.stringify(dz)}`, dz.length === 1 && Math.abs(dz[0] - 10) < 1e-9)
      const e = await exporter(page, 'tout')
      await lire(j, 'E · témoin k = 0,1 (« tout le dessin »)', join(SORTIES, 'E'), e)
      if (aSabotage) {
        await saboter('zeros-entiers')
        const s = await exporter(page, 'tout').finally(() => saboter('aucun'))
        await lire(j, 'E · contre-preuve « zeros-entiers »', join(SORTIES, 'E-zeros-entiers'), s, { cp: true, lecteurs: ['PDF · Quartz', 'SVG · Chrome'] })
      } else j.nonJoue('E · contre-preuve « zeros-entiers »', 'build sans `__encre.exportDecimalesSabotage`')
    }
    }

    /* ─── F · le devis SUIT le fichier quand k grandit ───
     * On compare des CROISSANCES (k = 10 et 1000 contre k = 1, même document,
     * mêmes traits dans le cadre) : le coefficient du devis, mesuré au semis, n'y
     * entre pas. Une étoile de 24 traits qui passent tous par le centre reste
     * entière dans le cadre jusqu'à ×1000. */
    if (veut('F')) {
    await neuf(page)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI
      const dx = Math.cos(a) * 250
      const dy = Math.sin(a) * 250
      await trait(page, cdp, 'stylo', 6, segment(640 - dx, 400 - dy, 640 + dx, 400 + dy, 40, 0.7))
    }
    {
      const mesure = () => page.evaluate(async () => {
        const E = window.__encre
        const p = await E.pdfOctets('vue', true)
        return { devisPdf: E.pdfPlan('vue').octets, pdf: p.octets, devisSvg: E.svgPlan('vue').octets, svg: E.svgTexte('vue', true).length, traits: E.svgPlan('vue').traits }
      })
      const m1 = await mesure()
      for (const [k, fois] of [[10, 1], [1000, 2]]) {
        await zoomer(page, 640, 400, 10, fois)
        const mk = await mesure()
        for (const f of ['pdf', 'svg']) {
          const devis = mk[`devis${f === 'pdf' ? 'Pdf' : 'Svg'}`] / m1[`devis${f === 'pdf' ? 'Pdf' : 'Svg'}`]
          const reel = mk[f] / m1[f]
          j.cas(`F · devis ${f.toUpperCase()} à k = ${k} — il grandit comme le fichier`, 'croissance du devis / croissance réelle ∈ [0,8 ; 1,25] · mêmes traits',
            `devis ×${devis.toFixed(2)} · fichier ×${reel.toFixed(2)} · traits ${m1.traits} → ${mk.traits}`,
            mk.traits === m1.traits && devis / reel >= 0.8 && devis / reel <= 1.25)
        }
      }
    }
    }

    /* ─── G · le lien de vue entre 1e11 et 1e12 ─── */
    for (const x of veut('G') ? [100000000000.4, 250000000000.25, 999999999990.5] : []) {
      const r = await page.evaluate((x) => {
        const E = window.__encre
        E.teleporter(0, x, 12.5, 1)
        const lien = E.reperesOps.lienVue()
        const m = /#v=([^,]+),([^,]+),([^,]+)/.exec(lien ?? '')
        return { lien, lu: m === null ? null : Number(m[1]) }
      }, x)
      j.cas(`G · lien de vue à x = ${x}`, 'x relu à moins d’une unité', `${r.lien?.replace(/^.*#/, '#')} → ${r.lu}`, r.lu !== null && Math.abs(r.lu - x) < 1)
    }
    j.note(`fichiers et rendus : ${SORTIES}`)
  } finally {
    await fermer()
    if (aux !== null) await aux.nav.close()
  }
})
