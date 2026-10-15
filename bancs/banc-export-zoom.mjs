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
 *  B · « vue » ×1000 — sur le flanc d'un trait de Pinceau (k = 1000), à trois
 *      positions du trait (trois jeux de nombres dans le fichier).
 *  C · « vue » ×10⁶ — le même flanc (k = 10⁶), aux trois mêmes positions. Chrome
 *      y est un lecteur comme les autres depuis B59 (origine recalée près du
 *      cadre, primitives découpées à sa fenêtre) : il ne l'était pas avant.
 *  D · « tout le dessin » — traits dessinés à ×0,01 (k = 100).
 *  E · témoin k = 0,1 — dessiné à ×10, exporté « tout le dessin » (échelle 1) :
 *      0 décimale au correctif, là où l'ancien retrait de zéros mordrait. Lu à
 *      1024 px (la boîte agrandie ~×10) : à 1:1, un trait de 5 px n'a pas
 *      d'intérieur à mesurer, et une bande de traits jointifs CACHE les
 *      distorsions de chacun sous ses voisins (mesuré : contre-preuve muette).
 * Puis : le texte du devis (« Page 1280 × 800 pt »), sa CROISSANCE avec k contre
 * celle du fichier réel (F ; F′ chiffre la surestimation d'un trait recalé,
 * B59-bis), et le lien de vue entre 1e11 et 1e12 (G).
 *  H · l'ANCRE SUR LE FLANC, ×10⁴ à ×10⁶, joué EN NODE sur le producteur et les
 *      écrivains compilés depuis `src/` : le second critère de B59 (l'étendue
 *      écrite, pas seulement l'ancre). Son oracle est la géométrie du trait
 *      rastérisée en double, pas l'app.
 *
 * ⊘ CONTRE-PREUVES par `__encre.exportDecimalesSabotage` : `formule-inverse`
 * (les décimales d'avant) doit rougir A ; `zeros-entiers` (l'ancien retrait)
 * doit rougir E. Par `__encre.exportOriginesSabotage` (B59), lues par Chrome sur
 * les six positions de B et C : `sans-recalage` (le fichier d'avant) et
 * `sans-fenetre` (le recalage seul) doivent chacune en rougir au moins une ; sur
 * les neuf cas de H, `ancre-seule` (le seul critère de l'ancre) aussi.
 *
 * Headless OBLIGATOIRE ; `ENCRE_URL` obligatoire. Sorties : `ENCRE_SORTIES`.
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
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
  // Le long de la NORMALE locale, pas « y − r » : sur un trait incliné de 0,013,
  // viser y − r manquait le bord de ~2 000 px de page à ×10⁶ (mesuré, prémisse
  // fausse au premier passage : l'app n'avait plus d'encre dans le cadre).
  const i = Math.floor(c.x.length / 2)
  const tx = c.x[i + 1] - c.x[i - 1]
  const ty = c.y[i + 1] - c.y[i - 1]
  const L = Math.hypot(tx, ty)
  // Normale du côté « haut » de l'écran (y décroissant).
  let nx = ty / L
  let ny = -tx / L
  if (ny > 0) { nx = -nx; ny = -ny }
  const wx = s.originX + (c.x[i] + nx * c.r[i]) / s.drawZoom
  const wy = s.originY + (c.y[i] + ny * c.r[i]) / s.drawZoom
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
    /* CHROME EST UN ORACLE ICI DEPUIS B59, et c'est ce qu'on prouve. Avant, dès
     * ×1000, le fichier écrivait `translate(-3,4e5 …) scale(1000)` (×10⁶ : -3,4e8
     * et 1e6) pour des coordonnées locales de quelques unités ; Skia compose en
     * float32, et le rendu, DÉTERMINISTE pour un fichier donné, dépendait des
     * nombres exacts : juste, 4 % d'encre en trop, ou la page entière noire selon
     * la position du trait (mesuré, trois rendus par fichier). Et à ×10⁶, aux
     * positions 2 et 3, Quartz et poppler aussi (bord déplacé de ~27 px, 10 à 18 %
     * d'excès) : l'unique position d'avant les disait justes. L'origine locale de
     * chaque trait est désormais recalée près du cadre (`recalerPresDuCadre`), et
     * ses primitives découpées à une fenêtre autour du cadre — le recalage SEUL
     * laissait encore une page noire à ×10⁶ (un disque de 10⁷ unités de rayon).
     * TROIS POSITIONS par zoom, donc trois jeux de nombres : un défaut qui va et
     * vient avec la position ne passe pas entre les mailles d'un seul essai. */
    const POSITIONS = [
      segment(300, 400, 980, 400, 80, 0.7),
      segment(150, 250, 1100, 262, 90, 0.7),
      segment(420, 640, 860, 628, 60, 0.7),
    ]
    /** Les deux CONTRE-PREUVES, rendues par Chrome seul et AGRÉGÉES : chacune
     * doit faire tomber au moins une des six positions. */
    const CP = { 'sans-recalage': [], 'sans-fenetre': [] }
    const aOrigines = await page.evaluate(() => typeof window.__encre.exportOriginesSabotage === 'function')
    for (const [nom, fois] of [['B · « vue » ×1000', 3], ['C · « vue » ×10⁶', 6]]) {
      if (!veut(nom[0])) continue
      for (let ip = 0; ip < POSITIONS.length; ip++) {
        const nomP = `${nom} · position ${ip + 1}`
        await neuf(page)
        await trait(page, cdp, 'pinceau', 24, POSITIONS[ip])
        const [fx, fy] = await flanc(page)
        await zoomer(page, fx, fy, 10, fois)
        const z = await zoomTotal(page)
        j.cas(`${nomP} · prémisse`, `zoom 10^${fois}, flanc à l’écran`, `zoom ${z.toExponential(3)} · flanc (${fx.toFixed(1)}, ${fy.toFixed(1)})`,
          Math.abs(Math.log10(z) - fois) < 1e-6 && fx > 0 && fx < W && fy > 0 && fy < H)
        const e = await exporter(page, 'vue')
        const tr = /translate\(([^)]*)\) scale\(([^)]*)\)/.exec(e.svg)
        j.note(`${nomP} : transform du SVG = translate(${tr?.[1]}) scale(${tr?.[2]})`)
        await lire(j, nomP, join(SORTIES, `${nom[0]}${ip + 1}`), e)
        for (const mode of aOrigines ? Object.keys(CP) : []) {
          await page.evaluate((m) => window.__encre.exportOriginesSabotage(m), mode)
          const sab = await exporter(page, 'vue').finally(() => page.evaluate(() => window.__encre.exportOriginesSabotage('aucun')))
          writeFileSync(join(SORTIES, `${nom[0]}${ip + 1}-${mode}.svg`), sab.svg)
          const img = await rgba(await chromeSvg(sab.svg, join(SORTIES, `${nom[0]}${ip + 1}-${mode}.svg.chrome.png`), sab.app.w, sab.app.h))
          CP[mode].push({ nomP, m: mesurer(sab.app, img) })
        }
      }
    }
    for (const [mode, res] of Object.entries(CP)) {
      if (res.length > 0) {
        const faux = res.filter(({ m }) => !(m.tTrous <= SEUIL && m.tExces <= SEUIL))
        j.cas(`B/C · contre-preuve « ${mode} » — Chrome peint juste à toutes les positions`, 'doit tomber',
          `${faux.length} / ${res.length} positions fausses : ${res.map(({ nomP, m }) => `${nomP.replace(/ · position /, '#')} trous ${pct(m.tTrous)} excès ${pct(m.tExces)}`).join(' ; ')}`,
          faux.length === 0, { contrePreuve: true })
      } else if (veut('B') || veut('C')) j.nonJoue(`B/C · contre-preuve « ${mode} »`, 'build sans `__encre.exportOriginesSabotage`')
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
     * entre pas. Une étoile de 24 petits RAYONS (12 px) partis du centre reste
     * dans le cadre jusqu'à ×1000, l'ancre de chacun (son départ) y reste près du
     * centre et son étendue écrite sous 16 cadres : aucun n'est recalé ni découpé
     * (B59, ses deux critères), le fichier les écrit ENTIERS.
     *
     * F′ · l'étoile de 24 DIAMÈTRES, ancrés à 250 px du centre : à ×1000, chacun
     * est recalé et découpé à la fenêtre du cadre, et le fichier fond, alors que
     * le devis compte encore tous les points (dette B59-bis). Le cas CHIFFRE la
     * surestimation ; il n'exige que la direction sûre — jamais SOUS le fichier.
     * ⚠️ Elle n'est pas bénigne : un devis au-dessus du budget REFUSE l'export. */
    const ancres = () => page.evaluate(() => {
      const E = window.__encre
      const vivants = E.strokes.filter((s) => !s.deleted)
      const d = vivants.map((s) =>
        Math.max(Math.abs(E.camera.worldToScreenX(s.originX, s.originY) - 640), Math.abs(E.camera.worldToScreenY(s.originX, s.originY) - 400)))
      // L'étendue ÉCRITE, `k · (|x| + r)` (le second critère de B59), en px de page.
      const e = vivants.map((s) => {
        const c = E.centerline(s.id)
        let m = 0
        for (let i = 0; i < c.x.length; i++) m = Math.max(m, Math.max(Math.abs(c.x[i]), Math.abs(c.y[i])) + c.r[i])
        return (m * E.camera.zoom) / s.drawZoom
      })
      return { min: Math.min(...d), max: Math.max(...d), etendue: Math.max(...e) }
    })
    const mesure = () => page.evaluate(async () => {
      const E = window.__encre
      const p = await E.pdfOctets('vue', true)
      return { devisPdf: E.pdfPlan('vue').octets, pdf: p.octets, devisSvg: E.svgPlan('vue').octets, svg: E.svgTexte('vue', true).length, traits: E.svgPlan('vue').traits }
    })
    /** L'ancre est « loin » au-delà de 16 cadres (`RECALAGE_SEUIL` de `vectoriel.ts`). */
    const LOIN = 16 * W
    for (const etoile of ['F', 'F′']) {
      if (!veut('F')) break
      await neuf(page)
      for (let i = 0; i < 24; i++) {
        const a = etoile === 'F' ? (i / 24) * 2 * Math.PI : (i / 24) * Math.PI
        const dx = Math.cos(a) * (etoile === 'F' ? 12 : 250)
        const dy = Math.sin(a) * (etoile === 'F' ? 12 : 250)
        await trait(page, cdp, 'stylo', 6, etoile === 'F' ? segment(640, 400, 640 + dx, 400 + dy, 40, 0.7) : segment(640 - dx, 400 - dy, 640 + dx, 400 + dy, 40, 0.7))
      }
      const m1 = await mesure()
      for (const [k, fois] of etoile === 'F' ? [[10, 1], [1000, 2]] : [[1000, 3]]) {
        await zoomer(page, 640, 400, 10, fois)
        const an = await ancres()
        j.cas(`${etoile} · prémisse à k = ${k}`, etoile === 'F' ? `ancres et étendue écrite à moins de ${LOIN} px (rien de recalé)` : `toutes les ancres à plus de ${LOIN} px du centre (tout recalé)`,
          `ancres à ${an.min.toFixed(1)} … ${an.max.toFixed(1)} px · étendue ≤ ${an.etendue.toFixed(0)} px`, etoile === 'F' ? an.max < LOIN && an.etendue < LOIN : an.min > LOIN)
        const mk = await mesure()
        for (const f of ['pdf', 'svg']) {
          const devis = mk[`devis${f === 'pdf' ? 'Pdf' : 'Svg'}`] / m1[`devis${f === 'pdf' ? 'Pdf' : 'Svg'}`]
          const reel = mk[f] / m1[f]
          if (etoile === 'F') {
            j.cas(`F · devis ${f.toUpperCase()} à k = ${k} — il grandit comme le fichier`, 'croissance du devis / croissance réelle ∈ [0,8 ; 1,25] · mêmes traits',
              `devis ×${devis.toFixed(2)} · fichier ×${reel.toFixed(2)} · traits ${m1.traits} → ${mk.traits}`,
              mk.traits === m1.traits && devis / reel >= 0.8 && devis / reel <= 1.25)
          } else {
            const devisK = mk[`devis${f === 'pdf' ? 'Pdf' : 'Svg'}`]
            j.cas(`F′ · devis ${f.toUpperCase()} à k = ${k}, traits recalés — jamais SOUS le fichier (B59-bis : il le surestime)`, 'croissance du devis / croissance réelle ≥ 0,8 · mêmes traits',
              `devis ×${devis.toFixed(2)} · fichier ×${reel.toFixed(2)} · SURESTIMATION ×${(devis / reel).toFixed(1)} (devis ≈ ${Math.round(devisK)} o, fichier ${mk[f]} o) · traits ${m1.traits} → ${mk.traits}`,
              mk.traits === m1.traits && devis / reel >= 0.8)
          }
        }
      }
    }

    /* ─── H · l'ancre PRÈS du cadre, de grosses primitives quand même ───
     * Le cas que le seul critère de l'ancre (à 16 cadres) laissait passer (garde
     * de B59) : un trait de 24 px dessiné à ×1, vu à ×10⁵ et ×10⁶ sur son flanc,
     * avec son ANCRE SUR CE FLANC — dans la page. `T` est petit, mais le fichier
     * écrirait des disques de 10⁶-10⁷ px de rayon et des centres jusqu'à 4·10⁸ px.
     * Dans l'app, l'ancre d'un trait est son départ, noyé sous son premier disque :
     * le cas n'y naît pas tel quel (un morceau, un import le peuvent). Il se joue
     * donc EN NODE, sur le producteur et les deux écrivains du fichier, compilés
     * depuis `src/`, et lu par les mêmes lecteurs réels.
     * L'ORACLE n'est pas l'app ici : c'est la géométrie du trait elle-même,
     * rastérisée EN DOUBLE (centres des pixels, disques exacts, polygones) — tout
     * écart d'un lecteur est donc un défaut de précision du fichier.
     * ⊘ Contre-preuve `ancre-seule` (le seul critère de l'ancre) : agrégée, elle
     * doit faire tomber au moins un cas. */
    if (veut('H')) {
      const mod = join(SORTIES, 'H-producteur.mjs')
      await build({
        stdin: {
          contents: "export { emettreContour, recalerPresDuCadre, saboterOrigines } from './vectoriel'\nexport { ecrireSvg } from './svg'\nexport { ecrirePdf } from './pdf'\n",
          resolveDir: fileURLToPath(new URL('../src/', import.meta.url)),
          loader: 'ts',
        },
        bundle: true,
        format: 'esm',
        platform: 'node',
        outfile: mod,
        logLevel: 'warning',
      })
      const P = await import(pathToFileURL(mod).href)
      const inv = { traits: 1, pointsBruts: 801, pointsPonderes: 801, gommes: 0, alphaLock: 0, ecretes: [], doux: 0, aplats: 0, images: 0, blendsPerdus: [], opacitesGroupe: [] }
      /** Le trait : 801 sous-points d'un en un, rayon 12, de pente `pente`, dont
       * le flanc HAUT passe par l'origine locale (l'ancre). */
      const leTrait = (pente, k, fx, fy, pas, rayon) => {
        const n = Math.floor(800 / pas) + 1
        const x = new Float64Array(n)
        const y = new Float64Array(n)
        const r = new Float64Array(n).fill(rayon)
        const c = rayon * Math.sqrt(1 + pente * pente)
        for (let i = 0; i < n; i++) {
          x[i] = (i - Math.floor(n / 2)) * pas
          y[i] = pente * x[i] + c
        }
        return { x, y, r, tx: fx, ty: fy, deg: 0, k, couleur: '#000000', alpha: 1 }
      }
      /** La géométrie EN DOUBLE : encre au centre de chaque pixel. */
      const oracle = (t) => {
        const px = new Uint8Array(W * H)
        const ligne = (yy, x0, x1) => {
          const a = Math.max(0, Math.ceil(x0 - 0.5))
          const b = Math.min(W - 1, Math.floor(x1 - 0.5))
          for (let x = a; x <= b; x++) px[yy * W + x] = 1
        }
        P.emettreContour(t, {
          disque: (cx, cy, r) => {
            const X = t.tx + t.k * cx
            const Y = t.ty + t.k * cy
            const R = t.k * r
            for (let yy = 0; yy < H; yy++) {
              const a = Math.abs(yy + 0.5 - Y)
              if (a > R) continue
              const d = Math.sqrt((R - a) * (R + a))
              ligne(yy, X - d, X + d)
            }
          },
          quad: (ax, ay, bx, by, cx, cy, dx, dy) => {
            const P4 = [[ax, ay], [bx, by], [cx, cy], [dx, dy]].map(([u, v]) => [t.tx + t.k * u, t.ty + t.k * v])
            for (let yy = 0; yy < H; yy++) {
              const yc = yy + 0.5
              let lo = Infinity
              let hi = -Infinity
              for (let e = 0; e < 4; e++) {
                const [u0, v0] = P4[e]
                const [u1, v1] = P4[(e + 1) % 4]
                if ((v0 - yc) * (v1 - yc) > 0 || v0 === v1) continue
                const xc = u0 + ((yc - v0) / (v1 - v0)) * (u1 - u0)
                if (xc < lo) lo = xc
                if (xc > hi) hi = xc
              }
              if (lo <= hi) ligne(yy, lo, hi)
            }
          },
        })
        return px
      }
      /** Trous et excès d'un lecteur face à l'oracle (voisinages 5 × 5, comme `mesurer`). */
      const face = (orc, img) => {
        let interieur = 0
        let trous = 0
        let papier = 0
        let exces = 0
        const encre = (x, y) => { const i = (y * W + x) * 4; return img.px[i] + img.px[i + 1] + img.px[i + 2] < 384 }
        for (let y = MARGE; y < H - MARGE; y++) for (let x = MARGE; x < W - MARGE; x++) {
          let n = 0
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) n += orc[(y + dy) * W + x + dx]
          if (n === 25) { interieur++; if (!encre(x, y)) trous++ } else if (n === 0) { papier++; if (encre(x, y)) exces++ }
        }
        return { interieur, trous, papier, exces, tTrous: interieur ? trous / interieur : 1, tExces: papier ? exces / papier : 1 }
      }
      const lecteursH = async (base, src) => {
        writeFileSync(`${base}.svg`, P.ecrireSvg(src))
        writeFileSync(`${base}.pdf`, await P.ecrirePdf(src))
        return [
          ['PDF · Quartz', () => sips(`${base}.pdf`, `${base}.pdf.sips.png`, W, H)],
          ...(aPoppler ? [['PDF · poppler', () => poppler(`${base}.pdf`, `${base}.pdf.poppler`, W, H)]] : []),
          ['SVG · Quartz', () => sips(`${base}.svg`, `${base}.svg.sips.png`, W, H)],
          ['SVG · Chrome', () => chromeSvg(readFileSync(`${base}.svg`, 'utf8'), `${base}.svg.chrome.png`, W, H)],
        ]
      }
      const ancreSeule = []
      // Le rayon de 15,84 (le Pinceau à 24 px) n'est pas un hasard : un arc SVG
      // de ce rayon local sous `scale(k)` est peint faux par Chrome dès k ≈ 100,
      // et noircit la page à ×10⁵ (mesuré, disque seul) ; 12 ne l'est pas.
      const CAS_H = [[0, 640, 400, 1, 15.8400002], [0.013, 300, 250, 10.6, 15.8400002], [-0.027, 1000, 600, 10.6, 20.5]]
      for (const k of [1e4, 1e5, 1e6]) for (let ip = 0; ip < CAS_H.length; ip++) {
        const [pente, fx, fy, pas, rayon] = CAS_H[ip]
        const nomP = `H · ancre sur le flanc, ×${k === 1e4 ? '10⁴' : k === 1e5 ? '10⁵' : '10⁶'} · position ${ip + 1}`
        const t = leTrait(pente, k, fx, fy, pas, rayon)
        const orc = oracle(t)
        let nEncre = 0
        for (let i = 0; i < orc.length; i++) nEncre += orc[i]
        const src = (tr) => ({ w: W, h: H, fond: '#ffffff', calques: [{ nom: 'H', opacite: 1, blend: 'normal', traits: [tr] }], inventaire: inv, titre: 'H', build: 'banc' })
        const rec = P.recalerPresDuCadre(t, W, H)
        j.cas(`${nomP} · prémisse`, `ancre à moins de ${16 * W} px du centre, primitives à plus · encre et papier dans la page`,
          `ancre (${fx}, ${fy}) · étendue ${(k * (400 + rayon)).toExponential(1)} px · encre ${(nEncre / orc.length * 100).toFixed(1)} %`,
          Math.abs(fx - W / 2) < 16 * W && Math.abs(fy - H / 2) < 16 * W && k * (400 + rayon) > 16 * W && nEncre > 0.1 * orc.length && nEncre < 0.9 * orc.length)
        j.note(`${nomP} : recalé ${rec.fenetre !== undefined ? 'oui' : 'NON'}, translate(${rec.tx.toFixed(2)} ${rec.ty.toFixed(2)})`)
        for (const [nomL, rendre] of await lecteursH(join(SORTIES, `H${ip + 1}-${Math.log10(k)}`), src(rec))) {
          const m = face(orc, await rgba(await rendre()))
          j.cas(`${nomP} · ${nomL} — le fichier est la géométrie du trait`, `trous ≤ ${pct(SEUIL)} · excès ≤ ${pct(SEUIL)} (≥ 2 000 px d’encre et de papier)`,
            `trous ${pct(m.tTrous)} (${m.trous}/${m.interieur}) · excès ${pct(m.tExces)} (${m.exces}/${m.papier})`,
            m.interieur >= 2000 && m.papier >= 2000 && m.tTrous <= SEUIL && m.tExces <= SEUIL)
        }
        P.saboterOrigines('ancre-seule')
        try {
          const sab = P.recalerPresDuCadre(t, W, H)
          for (const [nomL, rendre] of await lecteursH(join(SORTIES, `H${ip + 1}-${Math.log10(k)}-ancre-seule`), src(sab))) {
            ancreSeule.push({ nom: `${nomP.replace(/ · position /, '#')} ${nomL}`, m: face(orc, await rgba(await rendre())) })
          }
        } finally {
          P.saboterOrigines('aucun')
        }
      }
      const faux = ancreSeule.filter(({ m }) => !(m.tTrous <= SEUIL && m.tExces <= SEUIL))
      j.cas('H · contre-preuve « ancre-seule » — tous les lecteurs justes partout', 'doit tomber',
        `${faux.length} / ${ancreSeule.length} lectures fausses${faux.length ? ' : ' + faux.slice(0, 6).map(({ nom, m }) => `${nom} trous ${pct(m.tTrous)} excès ${pct(m.tExces)}`).join(' ; ') : ''}`,
        faux.length === 0, { contrePreuve: true })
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
