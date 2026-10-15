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
 * celle du fichier réel (F ; F′ : le devis EXACT des traits écrits à la
 * fenêtre, B59-bis), et le lien de vue entre 1e11 et 1e12 (G).
 *  I · le GROS document : 250 000 points dont 2 500 traits croisent la vue à
 *      ×1000 — le devis d'avant refusait l'export, le fichier tient (B59-bis) ;
 *      à froid, le devis rend la main vite, LARGE, et finit exact en tâches
 *      courtes ; elles CÈDENT au geste (60 déplacements), une panne ne bloque
 *      pas l'export suivant, une panne permanente rend UNE erreur sans boucler,
 *      un double clic n'écrit qu'un fichier.
 *  J · la COUPE de la gomme vue à ×10⁶ sur son bout tranché : la fenêtre pleine
 *      ne s'y déclenche pas (B59-bis).
 *  K · des traits COURBES à ×10, ×100, ×1000 (écrits entiers) et ×10⁶ (à la
 *      fenêtre) : le devis n'est jamais SOUS le fichier, alors que la spline du
 *      fichier se subdivise avec k (B59-quater).
 *  L · le devis PDF ne SAUTE pas de ×1 à ×1,01 (`?seed=8000`), et ne refuse
 *      pas à tort un PDF de 8 à 24 Mo vu zoomé (B59-quater).
 *  M · le panneau OUVERT suit une pose qui change pendant le compte : il finit
 *      sur le devis de la nouvelle pose, puis plus aucune tâche (B59-quater).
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
 * les neuf cas de H, `ancre-seule` (le seul critère de l'ancre) aussi. Sur I :
 * `__encre.exportDevisSabotage` (le devis d'avant) doit refuser l'export, et
 * `fenetre-pleine` (la fenêtre couverte écrite primitive par primitive) faire
 * grossir le fichier. Sur K : `exportDevisSabotage` doit retomber sous le
 * fichier à ×100. Sur L : `exportDevisFluxBrut` (le flux brut, ~×3) doit faire
 * sauter le devis à ×1,01 et refuser le PDF de 8 à 24 Mo. Sur J : `pleine-avant-coupe` (la couverture jugée avant
 * les plans de coupe) doit encrer l'encoche. Et `exportDevisSansGarde` (la
 * garde du geste ôtée) doit faire travailler le devis sous le geste.
 * Tout crochet est remis à sa valeur par défaut dans un `finally` ; changer
 * de mode vide la mémoire du devis (`devisGeneration`), sans quoi le banc lirait
 * un compte périmé.
 *
 * Headless OBLIGATOIRE ; `ENCRE_URL` obligatoire. Sorties : `ENCRE_SORTIES`.
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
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
     * Une étoile de 24 petits RAYONS (12 px) partis du centre reste dans le cadre
     * jusqu'à ×1000, l'ancre de chacun (son départ) y reste près du centre et son
     * étendue écrite sous 16 cadres : aucun n'est recalé ni découpé (B59, ses deux
     * critères), le fichier les écrit ENTIERS. Jusqu'à B59-quater, on comparait
     * des CROISSANCES (k = 10 et 1000 contre k = 1) : le devis y suivait le poids
     * des décimales. Depuis, un trait à k > 1 est compté EXACTEMENT (sa spline se
     * subdivise avec k, cf. K) quand celui de k = 1 reste au coefficient du semis
     * (qui surestime ces rayons courts d'environ ×1,8) : les deux rapports ne se
     * comparent plus. La croissance est NOTÉE ; le cas juge le devis contre le
     * fichier, comme K — SVG dans [géométrie ; ×1,05 du fichier], PDF dans
     * [×0,9 ; ×1,15] du fichier compressé, l'en-tête majoré à 2 Ko comme en I.
     *
     * F′ · l'étoile de 24 DIAMÈTRES, ancrés à 250 px du centre : à ×1000, chacun
     * est recalé et découpé à la fenêtre du cadre, et le fichier fond. Avant
     * B59-bis, le devis comptait encore tous leurs points (×84 en PDF, ×29 en
     * SVG) — et un devis au-dessus du budget REFUSE l'export. Il compte désormais
     * ces traits EXACTEMENT : jamais SOUS le fichier (hors son en-tête fixe, que
     * le devis n'a jamais compté), et au plus ×2 en SVG. Le PDF compte son flux
     * AVANT compression, un majorant : son écart est CHIFFRÉ, pas borné à ×2. */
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
    /** Le flux de contenu (objet 4) du PDF, DÉCOMPRESSÉ : c'est lui que le devis
     * compte, trait par trait, quand il compte exactement (`octetsTraitPdf`). */
    const fluxBrut = (b64) => {
      const u = Buffer.from(b64, 'base64')
      const t = u.toString('latin1')
      const o = t.indexOf('4 0 obj')
      const L = Number(/\/Length (\d+)/.exec(t.slice(o))[1])
      const d = t.indexOf('stream\n', o) + 7
      return inflateSync(u.subarray(d, d + L)).length
    }
    const mesure = async () => {
      const m = await page.evaluate(async () => {
        const E = window.__encre
        // Le compte exact peut se poursuivre en tâches : on l'ATTEND, comme un export.
        E.svgPlan('vue')
        E.pdfPlan('vue')
        if (typeof E.devisAttendre === 'function') await E.devisAttendre()
        const p = await E.pdfOctets('vue', true)
        const svg = E.svgTexte('vue', true)
        // Les lignes de GROUPE (un `<g>` par calque non vide) : de l'en-tête, pas
        // des traits — le devis ne les a jamais comptées.
        const groupes = svg.split('\n').filter((l) => l.startsWith('<g ') || l === '</g>').reduce((a, l) => a + l.length + 1, 0)
        return { devisPdf: E.pdfPlan('vue').octets, pdf: p.octets, b64: p.b64, devisSvg: E.svgPlan('vue').octets, svg: svg.length, groupes, traits: E.svgPlan('vue').traits, zoom: E.camera.zoom }
      })
      return { ...m, flux: fluxBrut(m.b64) }
    }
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
        // L'EN-TÊTE fixe du fichier (déclarations, fond, groupe) : la même vue,
        // téléportée là où il n'y a pas d'encre. Le devis ne l'a jamais compté.
        const entete = { svg: 0, pdf: 0 }
        if (etoile === 'F′') {
          const vide = await page.evaluate(async (z) => {
            const E = window.__encre
            E.teleporter(0, 1e7, 1e7, z)
            const p = await E.pdfOctets('vue', true)
            return { svg: E.svgTexte('vue', true).length, pdf: p.octets, traits: E.svgPlan('vue').traits }
          }, mk.zoom)
          entete.svg = vide.svg + mk.groupes
          entete.pdf = vide.pdf
          j.note(`F′ · en-tête : un fichier sans encre, SVG ${vide.svg} o (+ ${mk.groupes} o de groupe de calque), PDF ${vide.pdf} o (${vide.traits} trait)`)
        }
        for (const f of ['pdf', 'svg']) {
          const devis = mk[`devis${f === 'pdf' ? 'Pdf' : 'Svg'}`] / m1[`devis${f === 'pdf' ? 'Pdf' : 'Svg'}`]
          const reel = mk[f] / m1[f]
          if (etoile === 'F') {
            const devisK = mk[`devis${f === 'pdf' ? 'Pdf' : 'Svg'}`]
            const ref = f === 'pdf' ? mk.pdf : mk.svg
            const [bas, haut] = f === 'pdf' ? [0.9, 1.15] : [1, 1.05]
            j.cas(`F · devis ${f.toUpperCase()} à k = ${k} — ${f === 'pdf' ? 'il estime le fichier compressé' : 'jamais SOUS le fichier'} (B59-quater)`,
              `devis ∈ [×${bas} (fichier − 2 Ko) ; ×${haut} fichier] · mêmes traits`,
              `devis ≈ ${Math.round(devisK)} o · fichier ${ref} o${f === 'pdf' ? ` (flux brut ${mk.flux} o)` : ''} · devis/fichier ×${(devisK / ref).toFixed(2)} · croissance : devis ×${devis.toFixed(2)}, fichier ×${reel.toFixed(2)} · traits ${m1.traits} → ${mk.traits}`,
              mk.traits === m1.traits && devisK >= bas * (ref - 2048) && devisK <= haut * ref)
          } else {
            const devisK = mk[`devis${f === 'pdf' ? 'Pdf' : 'Svg'}`]
            const geo = mk[f] - entete[f]
            const plafond = f === 'svg' ? 2 : Infinity
            j.cas(`F′ · devis ${f.toUpperCase()} à k = ${k}, traits recalés — jamais SOUS le fichier${f === 'svg' ? ', au plus ×2' : ''} (B59-bis)`,
              `devis ≥ fichier − en-tête (${entete[f]} o)${f === 'svg' ? ' · devis ≤ 2 × fichier' : ''} · mêmes traits`,
              `devis ≈ ${Math.round(devisK)} o · fichier ${mk[f]} o (géométrie ${geo} o) · devis/fichier ×${(devisK / mk[f]).toFixed(2)} · traits ${m1.traits} → ${mk.traits}`,
              mk.traits === m1.traits && devisK >= geo && devisK <= plafond * mk[f])
          }
        }
      }
    }

    /* ─── K · TRAITS COURBES : le devis jamais SOUS le fichier (B59-quater) ───
     * La spline du fichier se SUBDIVISE avec k : `centerlineFor` lisse à la
     * qualité √k, et un virage du Stylo s'écrit à ×100 en trois à sept fois plus
     * de sous-points qu'à ×1. Le devis d'avant comptait les points de la MAIN
     * (coefficient mesuré à k = 1, plus le poids des décimales) : sous le fichier
     * dès ×10 (×0,62), à ×0,22 à ×100 (mesuré sur la base, trois boucles au
     * Stylo) — et un devis sous le fichier ne protège plus du budget. Deux
     * boucles et une vague, au Stylo et au Pinceau, regardées sur leur encre à
     * ×10, ×100 et ×1000 — écrites ENTIÈRES, aucune recalée (ancres et étendue
     * écrite sous 16 cadres) —, puis à ×10⁶, recalées et écrites à la fenêtre
     * (B59-bis). Une fois le compte fini : SVG compté exactement (devis ≥
     * fichier − en-tête, ≤ ×1,05 du fichier) ; PDF ESTIMÉ sur son bloc exact
     * ramené par la compression du calibrage (`COMPRESSION_FLUX`, pdf.ts), dans
     * [×0,9 ; ×1,15] du fichier compressé — la grandeur du coefficient à k = 1,
     * pour que le devis ne saute pas au passage de k = 1 à k > 1 (cf. L).
     * ⊘ `exportDevisSabotage` (le devis d'avant) doit retomber sous le fichier à
     * ×100. */
    if (veut('K')) {
      await neuf(page)
      const vague = (x0, y, L, amp, n = 60) => {
        const out = []
        for (let i = 0; i <= n; i++) out.push([x0 + (i / n) * L, y + amp * Math.sin((i / n) * 6 * Math.PI), 0.7])
        return out
      }
      await trait(page, cdp, 'stylo', 6, boucle(640, 400, 7))
      await trait(page, cdp, 'pinceau', 8, boucle(646, 404, 5))
      await trait(page, cdp, 'stylo', 4, vague(632, 398, 14, 3))
      const mesureK = async () => {
        const m = await page.evaluate(async () => {
          const E = window.__encre
          // Le compte exact se poursuit en tâches : on l'ATTEND, comme un export.
          E.svgPlan('vue')
          E.pdfPlan('vue')
          if (typeof E.devisAttendre === 'function') await E.devisAttendre()
          const s = E.svgPlan('vue')
          const p = E.pdfPlan('vue')
          const pdf = await E.pdfOctets('vue', true)
          const svg = E.svgTexte('vue', true)
          const groupes = svg.split('\n').filter((l) => l.startsWith('<g ') || l === '</g>').reduce((a, l) => a + l.length + 1, 0)
          return { devisSvg: s.octets, largeSvg: s.large, devisPdf: p.octets, largePdf: p.large, traits: s.traits, svg: svg.length, groupes, pdf: pdf.octets, b64: pdf.b64, zoom: E.camera.zoom }
        })
        return { ...m, flux: fluxBrut(m.b64) }
      }
      const mesures = []
      let sab = null
      // Sur l'encre du haut de la première boucle (son départ, en (640, 393)).
      for (const [k, fois] of [[10, 1], [100, 1], [1000, 1], [1e6, 3]]) {
        await zoomer(page, 640, 393, 10, fois)
        const an = await ancres()
        const recale = k === 1e6
        const mk = await mesureK()
        j.cas(`K · prémisse à ×${k === 1e6 ? '10⁶' : k}`, `${recale ? 'tout recalé (ancre ou étendue écrite au-delà de 16 cadres)' : `ancres et étendue écrite à moins de ${LOIN} px (rien de recalé)`} · de l'encre dans la vue`,
          `zoom ${mk.zoom.toPrecision(4)} · ${mk.traits} trait(s) dans le cadre · ancres à ${an.min.toFixed(0)} … ${an.max.toFixed(0)} px · étendue ≤ ${an.etendue.toFixed(0)} px`,
          Math.abs(mk.zoom / k - 1) < 1e-6 && mk.traits >= 1 && (recale ? an.min > LOIN || an.etendue > LOIN : an.max < LOIN && an.etendue < LOIN))
        mesures.push([k, mk])
        if (k === 100) {
          if (await page.evaluate(() => typeof window.__encre.exportDevisSabotage === 'function')) {
            await page.evaluate(() => window.__encre.exportDevisSabotage(true))
            sab = await mesureK().finally(() => page.evaluate(() => window.__encre.exportDevisSabotage(false)))
          }
        }
      }
      // L'EN-TÊTE fixe du fichier, comme en F′ : la même vue, téléportée là où il
      // n'y a pas d'encre. Le devis ne l'a jamais compté.
      const vide = await page.evaluate(async (z) => {
        const E = window.__encre
        E.teleporter(0, 1e7, 1e7, z)
        const p = await E.pdfOctets('vue', true)
        return { svg: E.svgTexte('vue', true).length, pdf: p.octets, b64: p.b64 }
      }, 1e6)
      const fluxVide = fluxBrut(vide.b64)
      j.note(`K · en-tête : un fichier sans encre, SVG ${vide.svg} o, PDF ${vide.pdf} o (flux ${fluxVide} o)`)
      const juge = (nom, mk, o = {}) => {
        const geoSvg = mk.svg - vide.svg - mk.groupes
        j.cas(`${nom} · SVG — le devis n’est pas SOUS le fichier`, o.cp ? 'doit tomber' : `compte fini · devis ≥ fichier − en-tête (${vide.svg + mk.groupes} o) · devis ≤ ×1,05 du fichier`,
          `devis ≈ ${Math.round(mk.devisSvg)} o${mk.largeSvg ? ' (LARGE)' : ''} · fichier ${mk.svg} o (géométrie ${geoSvg} o) · devis/fichier ×${(mk.devisSvg / mk.svg).toFixed(2)}`,
          !mk.largeSvg && mk.devisSvg >= geoSvg && mk.devisSvg <= 1.05 * mk.svg, o.cp ? { contrePreuve: true } : {})
        // Le PDF : le devis ESTIME le fichier compressé (bloc exact ÷ la
        // compression du calibrage, `COMPRESSION_FLUX`) — jugé contre la
        // géométrie du fichier, à ±1 Ko près quand elle est minuscule.
        const geoPdf = mk.pdf - vide.pdf
        const rPdf = mk.devisPdf / geoPdf
        j.cas(`${nom} · PDF — le devis estime le fichier compressé`, o.cp ? 'doit tomber' : `compte fini · devis/(fichier − en-tête ${vide.pdf} o) ∈ [0,9 ; 1,15], ou à 1 Ko près`,
          `devis ≈ ${Math.round(mk.devisPdf)} o${mk.largePdf ? ' (LARGE)' : ''} · fichier ${mk.pdf} o (géométrie ${geoPdf} o) · devis/géométrie ×${rPdf.toFixed(2)} · flux brut ${mk.flux} o`,
          !mk.largePdf && ((rPdf >= 0.9 && rPdf <= 1.15) || Math.abs(mk.devisPdf - geoPdf) <= 1024), o.cp ? { contrePreuve: true } : {})
      }
      for (const [k, mk] of mesures) juge(`K · ×${k === 1e6 ? '10⁶' : k}`, mk)
      if (sab !== null) juge('K · ×100 · contre-preuve « devis d’avant »', sab, { cp: true })
      else j.nonJoue('K · contre-preuve « devis d’avant »', 'build sans `__encre.exportDevisSabotage`')
    }

    /* ─── L · LE DEVIS NE SAUTE PAS À k = 1, ET NE REFUSE PAS À TORT (B59-quater) ───
     * Le coefficient du devis (k ≤ 1) estime le fichier COMPRESSÉ ; le compte
     * exact (k > 1) doit rester dans la même grandeur. Compter le flux BRUT
     * (~×3 le fichier) faisait sauter le devis PDF d'autant entre ×1 et ×1,01,
     * et REFUSAIT un PDF de 8 à 24 Mo vu zoomé.
     *  L1 · `?seed=8000` (dessiné à ×1) vu à ×1 (coefficient), ×1,01 et ×2
     *       (compte exact) : devis/fichier dans [0,85 ; 1,2], et de ×1 à ×1,01
     *       le rapport bouge de moins de ×1,2.
     *  L2 · `?seed=100000` réduit à 7 000 traits portés à drawZoom 0,5 (k = 2 en
     *       « tout le dessin ») : un PDF de 8 à 24 Mo. Le devis l'accepte, le
     *       fichier tient le budget, devis/fichier dans [0,9 ; 1,15].
     * ⊘ `exportDevisFluxBrut` (le flux brut d'avant) : L1 doit sauter, L2 refuser. */
    if (veut('L')) {
      const lireL = (cadre) => page.evaluate(async (cadre) => {
        const E = window.__encre
        E.svgPlan(cadre)
        E.pdfPlan(cadre)
        await E.devisAttendre()
        const s = E.svgPlan(cadre)
        const p = E.pdfPlan(cadre)
        const pdf = cadre === 'vue' ? (await E.pdfOctets(cadre, true)).octets : null
        return { devisSvg: s.octets, devisPdf: p.octets, large: s.large || p.large, refusPdf: p.refus, traits: s.traits, svg: cadre === 'vue' ? E.svgTexte(cadre, true).length : null, pdf, zoom: E.camera.zoom }
      }, cadre)
      await recharger(page, { query: '?seed=8000' })
      await frame(page, 3)
      const L1 = []
      for (const f of [1, 1.01, 2 / 1.01]) {
        await page.evaluate((f) => window.__encre.camera.zoomAtDirect(640, 400, f), f)
        await frame(page, 2)
        L1.push(await lireL('vue'))
      }
      let L1sab = null
      if (await page.evaluate(() => typeof window.__encre.exportDevisFluxBrut === 'function')) {
        await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 1.01 / 2))
        await page.evaluate(() => window.__encre.exportDevisFluxBrut(true))
        L1sab = await lireL('vue').finally(() => page.evaluate(() => window.__encre.exportDevisFluxBrut(false)))
      }
      j.cas('L1 · prémisse', '?seed=8000 dessiné à ×1 · de l’encre aux trois zooms', L1.map((m) => `×${m.zoom.toFixed(2)} : ${m.traits} traits`).join(' · '),
        Math.abs(L1[0].zoom - 1) < 1e-9 && Math.abs(L1[2].zoom - 2) < 1e-9 && L1.every((m) => m.traits >= 5))
      for (const f of ['svg', 'pdf']) {
        const r = L1.map((m) => m[`devis${f === 'pdf' ? 'Pdf' : 'Svg'}`] / m[f])
        j.cas(`L1 · ${f.toUpperCase()} — le devis suit le fichier de ×1 à ×1,01 à ×2, sans saut`, 'devis/fichier ∈ [0,85 ; 1,2] aux trois zooms · ×1 → ×1,01 : rapport ×[0,83 ; 1,2] · compte fini',
          `devis/fichier ×${r.map((x) => x.toFixed(2)).join(' → ×')} (fichiers ${L1.map((m) => m[f]).join(' / ')} o)`,
          L1.every((m) => !m.large) && r.every((x) => x >= 0.85 && x <= 1.2) && r[1] / r[0] >= 0.83 && r[1] / r[0] <= 1.2)
      }
      if (L1sab !== null) {
        const r0 = L1[0].devisPdf / L1[0].pdf
        const r1 = L1sab.devisPdf / L1sab.pdf
        j.cas('L1 · contre-preuve « flux brut » — pas de saut de ×1 à ×1,01', 'doit tomber', `devis/fichier ×${r0.toFixed(2)} → ×${r1.toFixed(2)}`,
          r1 / r0 >= 0.83 && r1 / r0 <= 1.2, { contrePreuve: true })
      } else j.nonJoue('L1 · contre-preuve « flux brut »', 'build sans `__encre.exportDevisFluxBrut`')

      await recharger(page, { query: '?seed=100000' })
      await frame(page, 3)
      const NL = 7000
      const prep = await page.evaluate((NL) => {
        const E = window.__encre
        const v = E.strokes.filter((s) => !s.deleted && !s.erase && s.forme === undefined)
        // Les 7 000 premiers, comme dessinés DÉZOOMÉS (×0,5) : « tout le dessin »
        // les écrit à k = 2, spline subdivisée. Le reste sort du document.
        v.forEach((s, i) => { if (i < NL) s.drawZoom = 0.5; else s.deleted = true })
        return { avant: v.length, gardes: Math.min(NL, v.length) }
      }, NL)
      const plan2 = await lireL('tout')
      const exp = await page.evaluate(() => window.__encre.pdfExporter('tout', true))
      const fichier = exp.octets
      j.cas('L2 · prémisse', `${NL} traits à k = 2 · un PDF entre 8 et 24 Mo`, `${prep.gardes} traits gardés sur ${prep.avant} · ${plan2.traits} dans le cadre · fichier ${(fichier / 1048576).toFixed(1)} Mo`,
        plan2.traits === NL && fichier >= 8 * 1048576 && fichier <= 24 * 1048576)
      j.cas('L2 · PDF de 8 à 24 Mo vu zoomé — pas de refus, le devis estime le fichier', 'compte fini · pas de refus (devis puis écrivain) · devis/fichier ∈ [0,9 ; 1,15]',
        `refus ${plan2.refusPdf === null ? 'aucun' : `« ${plan2.refusPdf.slice(0, 50)}… »`} · export ${exp.ok ? 'écrit' : `refusé (${exp.refus?.slice(0, 40)})`} · devis ${(plan2.devisPdf / 1048576).toFixed(2)} Mo · fichier ${(fichier / 1048576).toFixed(2)} Mo · ×${(plan2.devisPdf / fichier).toFixed(2)}`,
        !plan2.large && plan2.refusPdf === null && exp.ok && plan2.devisPdf / fichier >= 0.9 && plan2.devisPdf / fichier <= 1.15)
      if (await page.evaluate(() => typeof window.__encre.exportDevisFluxBrut === 'function')) {
        await page.evaluate(() => window.__encre.exportDevisFluxBrut(true))
        const sab = await lireL('tout').finally(() => page.evaluate(() => window.__encre.exportDevisFluxBrut(false)))
        j.cas('L2 · contre-preuve « flux brut » — pas de refus', 'doit tomber', `devis ${(sab.devisPdf / 1048576).toFixed(1)} Mo · refus ${sab.refusPdf === null ? 'aucun' : 'OUI'}`,
          sab.refusPdf === null, { contrePreuve: true })
      } else j.nonJoue('L2 · contre-preuve « flux brut »', 'build sans `__encre.exportDevisFluxBrut`')
    }

    /* ─── M · LE PANNEAU OUVERT SUIT UNE POSE QUI CHANGE PENDANT LE COMPTE (B59-quater) ───
     * Le compte exact se poursuit en tâches ; si la pose change entre deux, la
     * tâche ABANDONNE (sa mémoire garde ce qui est fait). Le panneau ouvert lisait
     * alors « Calcul du devis… » de l'ancienne pose jusqu'au prochain réglage —
     * désormais sur toute scène zoomée avec des courbes. L'abandon relit le devis
     * (panneau ouvert, hors geste) : il repart de la nouvelle pose et finit.
     * Puis, la pose immobile, plus AUCUNE tâche (pas de boucle sans événement).
     * Le budget du devis est mis à 0 le temps du cas : tout passe en tâches. */
    if (veut('M')) {
      await neuf(page)
      const vague = (x0, y, L, amp, n = 60) => {
        const out = []
        for (let i = 0; i <= n; i++) out.push([x0 + (i / n) * L, y + amp * Math.sin((i / n) * 6 * Math.PI), 0.7])
        return out
      }
      await trait(page, cdp, 'stylo', 6, boucle(640, 400, 7))
      await trait(page, cdp, 'pinceau', 8, boucle(646, 404, 5))
      await trait(page, cdp, 'stylo', 4, vague(632, 398, 14, 3))
      await zoomer(page, 640, 393, 10, 2)
      if (!(await page.evaluate(() => document.getElementById('actions').classList.contains('ouvert')))) await page.click('#btn-actions')
      const r = await page.evaluate(async () => {
        const E = window.__encre
        const ouvert = document.getElementById('actions').classList.contains('ouvert')
        E.exportDevisBudget(0)
        try {
          // Le devis du panneau, à froid : tout en attente, le compte part en tâches…
          document.getElementById('exp-cadre').value = 'vue'
          const f = document.getElementById('exp-format')
          f.value = 'svg'
          f.dispatchEvent(new Event('change'))
          const avant = document.getElementById('exp-lecture').textContent
          // … et la pose change AVANT la première tâche : elle abandonne.
          E.camera.zoomAtDirect(640, 393, 1.001)
          await new Promise((res) => setTimeout(res, 800))
          const apres = document.getElementById('exp-lecture').textContent
          const n0 = E.devisJournal().length
          await new Promise((res) => setTimeout(res, 1000))
          const repos = E.devisJournal().length - n0
          return { ouvert, avant, apres, repos, enCours: E.devisEnCours() }
        } finally {
          E.exportDevisBudget(2)
        }
      })
      j.cas('M · prémisse', 'panneau ouvert · SVG « Vue actuelle » · devis à froid « Calcul du devis… »', `ouvert ${r.ouvert} · avant « ${r.avant.replace(/\s+/g, ' ').slice(0, 60)} »`,
        r.ouvert && /Calcul du devis/.test(r.avant))
      j.cas('M · la pose change pendant le compte — le panneau finit sur le devis de la nouvelle pose', 'plus de « Calcul du devis… » · un devis chiffré · compte arrêté · 0 tâche en 1 s de repos',
        `après « ${r.apres.replace(/\s+/g, ' ').slice(0, 60)} » · en cours ${r.enCours} · ${r.repos} tâche(s) au repos`,
        !/Calcul du devis/.test(r.apres) && /estimés/.test(r.apres) && !r.enCours && r.repos === 0)
      await page.keyboard.press('Escape')
    }

    /* ─── I · LE GROS DOCUMENT au fond du zoom (B59-bis) ───
     * 2 500 traits de 100 points (250 000 points) qui passent TOUS par le centre
     * de la vue, regardée à ×1000 : chacun y est recalé et écrit à la fenêtre,
     * qui tombe dans son encre — un rectangle par trait. Le devis d'avant
     * comptait leurs 250 000 points (56 Mo de SVG, 42 Mo de PDF) : il REFUSAIT
     * l'export (budgets de 48 et 24 Mo) d'un fichier qui tient en quelques
     * centaines de Ko. Le devis exact l'accepte, et le fichier tient.
     * ⊘ `exportDevisSabotage` (le devis d'avant) doit refuser ; `fenetre-pleine`
     * (la fenêtre couverte écrite primitive par primitive) doit faire grossir le
     * fichier au-delà de 300 o par trait. */
    if (veut('I')) {
      await neuf(page)
      const NT = 2500
      const NP = 100
      const pose = await page.evaluate(async ([NT, NP]) => {
        let points = 0
        let refus = 0
        for (let i = 0; i < NT; i++) {
          const a = (i / NT) * Math.PI
          const dx = Math.cos(a) * 235
          const dy = Math.sin(a) * 235
          const pts = []
          for (let k = 0; k < NP; k++) {
            const u = k / (NP - 1)
            pts.push([500 - dx + 2 * dx * u, 312.5 - dy + 2 * dy * u, 0.6])
          }
          const r = await window.encre.appeler('dessin.trait', {
            cadre: { type: 'vue' },
            points: pts,
            profil: { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false },
            couleur: '#202020',
            opacite: 1,
          })
          if (r.ok) points += window.__encre.strokes[r.sortie.id].points.length / 3
          else refus++
        }
        return { points, refus }
      }, [NT, NP])
      await zoomer(page, 640, 400, 10, 3)
      const plan = () => page.evaluate(() => {
        const E = window.__encre
        const t0 = performance.now()
        const s = E.svgPlan('vue')
        const ms = performance.now() - t0
        const p = E.pdfPlan('vue')
        return { traits: s.traits, devisSvg: s.octets, refusSvg: s.refus, largeSvg: s.large, calculSvg: s.calcul, devisPdf: p.octets, refusPdf: p.refus, largePdf: p.large, ms }
      })
      // À FROID : le devis rend la main dans son budget, en ESTIMATION LARGE, sans
      // refuser sur son majorant ; le compte exact se poursuit en tâches courtes.
      // DEUX SEUILS, et c'est la propriété réelle (arbitrage du 15/10) : la
      // PREMIÈRE tâche de la session paie la compilation du code (JIT, ~8-10 ms
      // mesurés) — un accroc d'environ une frame, une fois, à l'ouverture d'un
      // panneau, jamais sous un tracé ; toute tâche SUIVANTE, pose neuve
      // comprise, tient la frame (≤ 16 ms).
      const froid = await plan()
      j.cas('I · à froid, première tâche de la session (JIT compris) — vite, large, sans refuser', '≤ 32 ms · estimation large · pas de refus',
        `${froid.ms.toFixed(1)} ms · large ${froid.largeSvg} · calcul ${froid.calculSvg} · refus ${froid.refusSvg === null ? 'aucun' : 'OUI'} · majorant ≈ ${Math.round(froid.devisSvg)} o`,
        froid.ms <= 32 && froid.largeSvg === true && froid.refusSvg === null && froid.refusPdf === null)
      if (await page.evaluate(() => typeof window.__encre.devisAttendre === 'function')) {
        await page.evaluate(() => window.__encre.devisAttendre())
        // Une POSE NEUVE : la mémoire ne vaut plus, le compte repart à froid — le
        // code, lui, est compilé.
        await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 1.0001))
        await frame(page, 2)
        const neuve = await plan()
        j.cas('I · à froid, pose neuve — la tâche tient la frame', '≤ 16 ms · estimation large · pas de refus',
          `${neuve.ms.toFixed(1)} ms · large ${neuve.largeSvg} · refus ${neuve.refusSvg === null ? 'aucun' : 'OUI'}`,
          neuve.ms <= 16 && neuve.largeSvg === true && neuve.refusSvg === null && neuve.refusPdf === null)
      } else j.nonJoue('I · à froid, pose neuve', 'build sans `__encre.devisAttendre` (antérieur à B59-bis)')
      if (await page.evaluate(() => typeof window.__encre.devisEnCours === 'function')) {
        // Panneau fermé, le compte se SUSPEND faute de demandeur : le banc l'attend
        // comme un export l'attendrait.
        await page.evaluate(() => window.__encre.devisAttendre())
        const tranches = await page.evaluate(() => window.__encre.devisTranches())
        j.cas('I · le compte exact, poursuivi en tâches courtes', 'aucune tâche > 16 ms', `${tranches.length} tâches · la plus longue ${Math.max(...tranches).toFixed(1)} ms`,
          tranches.length > 0 && Math.max(...tranches) <= 16)
      } else j.nonJoue('I · le compte exact, poursuivi en tâches courtes', 'build sans `__encre.devisEnCours` (antérieur à B59-bis)')
      const pl = await plan()
      j.cas('I · prémisse', `≥ 200 000 points posés, ${NT} traits dans la vue à ×1000`, `${pose.points} points (${pose.refus} refus de pose) · ${pl.traits} traits dans le cadre`,
        pose.points >= 200000 && pose.refus === 0 && pl.traits === NT)
      // Le devis se recalcule à chaque réglage du panneau : la SECONDE fois, la
      // caméra n'ayant pas bougé, il relit sa mémoire (`octetsALaFenetre`).
      const pl2 = await plan()
      j.note(`I · devis SVG final (exact) en ${pl.ms.toFixed(1)} ms, large ${pl.largeSvg} — ${NT} traits écrits à la fenêtre`)
      j.cas('I · le devis recalculé, la vue n’ayant pas bougé', '≤ 30 ms · même devis', `${pl2.ms.toFixed(1)} ms · devis ${Math.round(pl2.devisSvg)} o`, pl2.ms <= 30 && pl2.devisSvg === pl.devisSvg)
      const fichiers = await page.evaluate(async () => {
        const E = window.__encre
        const t0 = performance.now()
        const svg = E.svgTexte('vue', true).length
        const t1 = performance.now()
        const p = await E.pdfOctets('vue', true)
        return { svg, pdf: p.octets, msSvg: t1 - t0 }
      })
      j.note(`I · SVG écrit en ${fichiers.msSvg.toFixed(0)} ms`)
      for (const f of ['svg', 'pdf']) {
        const devis = pl[f === 'svg' ? 'devisSvg' : 'devisPdf']
        const refus = pl[f === 'svg' ? 'refusSvg' : 'refusPdf']
        j.cas(`I · ${f.toUpperCase()} — le devis ACCEPTE, le fichier tient, jamais sous le devis`, 'pas de refus · fichier ≤ budget · devis ≥ fichier − 2 Ko d’en-tête',
          `refus ${refus === null ? 'aucun' : `« ${refus.slice(0, 60)}… »`} · devis ≈ ${Math.round(devis)} o, ${pl[f === 'svg' ? 'largeSvg' : 'largePdf'] ? 'LARGE' : 'exact'} · fichier ${fichiers[f]} o (${(fichiers[f] / NT).toFixed(0)} o par trait)`,
          refus === null && !pl[f === 'svg' ? 'largeSvg' : 'largePdf'] && fichiers[f] <= (f === 'svg' ? 48 : 24) * 1024 * 1024 && devis >= fichiers[f] - 2048)
      }
      j.cas('I · SVG — un rectangle par trait (la fenêtre pleine)', '≤ 300 o par trait', `${(fichiers.svg / NT).toFixed(0)} o par trait`, fichiers.svg / NT <= 300)
      const aDevis = await page.evaluate(() => typeof window.__encre.exportDevisSabotage === 'function')
      if (aDevis) {
        await page.evaluate(() => window.__encre.exportDevisSabotage(true))
        const sab = await plan().finally(() => page.evaluate(() => window.__encre.exportDevisSabotage(false)))
        j.cas('I · contre-preuve « devis d’avant » — l’export est accepté', 'doit tomber',
          `SVG devis ≈ ${Math.round(sab.devisSvg)} o, refus ${sab.refusSvg === null ? 'aucun' : 'oui'} · PDF devis ≈ ${Math.round(sab.devisPdf)} o, refus ${sab.refusPdf === null ? 'aucun' : 'oui'}`,
          sab.refusSvg === null && sab.refusPdf === null, { contrePreuve: true })
        await page.evaluate(() => window.__encre.exportOriginesSabotage('fenetre-pleine'))
        const gros = await page.evaluate(() => window.__encre.svgTexte('vue', true).length).finally(() => page.evaluate(() => window.__encre.exportOriginesSabotage('aucun')))
        j.cas('I · contre-preuve « fenetre-pleine » — un rectangle par trait', 'doit tomber', `${(gros / NT).toFixed(0)} o par trait`, gros / NT <= 300, { contrePreuve: true })
      } else {
        j.nonJoue('I · contre-preuve « devis d’avant »', 'build sans `__encre.exportDevisSabotage`')
        j.nonJoue('I · contre-preuve « fenetre-pleine »', 'build sans `__encre.exportDevisSabotage`')
      }

      /* LE COMPTE CÈDE AU GESTE (garde de B59-bis, règle n°1) : un compte à froid
       * en cours, puis un tracé de 60 déplacements — aucune tâche du devis ne
       * travaille sous le geste, et ce qu'il en reste (la garde) dure ≤ 1 ms.
       * ⊘ `exportDevisSansGarde` : les tâches travaillent sous le geste. */
      const aGarde = await page.evaluate(() => typeof window.__encre.exportDevisSansGarde === 'function')
      const sousGeste = async (sansGarde) => {
        // Une pose neuve : la mémoire ne vaut plus, le compte repart à froid.
        await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 1.0001))
        await frame(page, 2)
        await choisirOutil(page, 'pinceau')
        try {
          // Le compte démarre AU POSÉ du geste (un écouteur d'un coup) : sans quoi
          // il finirait avant que le geste commence (~0,3 s de travail).
          await page.evaluate((sg) => {
            const E = window.__encre
            E.exportDevisSansGarde(sg)
            window.__bancDevis = new Promise((fini) => {
              window.addEventListener('pointerdown', () => setTimeout(() => {
                E.svgPlan('vue')
                E.devisAttendre().then(fini)
              }, 0), { once: true, capture: true })
            })
          }, sansGarde)
          const pts = []
          for (let k = 0; k < 60; k++) pts.push([300 + k * 8, 300 + 40 * Math.sin(k / 6), 0.6])
          const t0 = await page.evaluate(() => performance.now())
          await geste(cdp, pts, { type: 'pen' })
          const t1 = await page.evaluate(() => performance.now())
          await page.evaluate(() => window.__bancDevis)
          const jr = await page.evaluate(([a, b]) => window.__encre.devisJournal().filter((e) => e.geste && e.t >= a && e.t <= b), [t0, t1])
          return { n: jr.length, travail: jr.filter((e) => e.travail).length, max: jr.length ? Math.max(...jr.map((e) => e.ms)) : 0, ms: t1 - t0 }
        } finally {
          await page.evaluate(() => window.__encre.exportDevisSansGarde(false))
        }
      }
      if (aGarde) {
        const g = await sousGeste(false)
        j.cas('I · le compte cède au geste (60 déplacements, compte à froid en cours)', '0 tâche qui travaille sous le geste · la plus longue ≤ 1 ms',
          `${g.travail} tâche(s) au travail sur ${g.n} sous le geste (${g.ms.toFixed(0)} ms de geste) · la plus longue ${g.max.toFixed(2)} ms`,
          g.travail === 0 && g.max <= 1)
        const sg = await sousGeste(true)
        j.cas('I · contre-preuve « sans garde » — aucune tâche sous le geste', 'doit tomber',
          `${sg.travail} tâche(s) au travail sous le geste · la plus longue ${sg.max.toFixed(2)} ms`, sg.travail === 0, { contrePreuve: true })

        /* UNE PANNE NE BLOQUE PAS L'EXPORT SUIVANT : la tâche lève (crochet
         * `exportDevisPanne`), l'attente est libérée, et l'export du panneau part. */
        await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 1.0001))
        await frame(page, 2)
        const panne = await page.evaluate(async () => {
          const E = window.__encre
          const avant = E.exportsVectoriels()
          E.svgPlan('vue')
          E.exportDevisPanne()
          await E.devisAttendre()
          const libre = !E.devisEnCours()
          E.exportVectorielPanneau('vue', true, 'svg')
          return { avant, libre }
        }).finally(() => page.evaluate(() => window.__encre.exportDevisPanne(false)))
        const parti = await page.waitForFunction((a) => window.__encre.exportsVectoriels() > a, panne.avant, { timeout: 60000 }).then(() => true, () => false)
        j.cas('I · une panne du compte ne bloque pas l’export suivant', 'attente libérée · l’export part', `libérée ${panne.libre} · export ${parti ? 'parti' : 'BLOQUÉ'}`, panne.libre && parti)

        /* UNE PANNE PERMANENTE (un trait dont le compte lève toujours, le fichier
         * compris) : l'export attendu ne boucle pas — il passe par le compte
         * exact de l'écrivain, et l'erreur remonte UNE fois. */
        await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 1.0001))
        await frame(page, 2)
        const perm = await page.evaluate(async () => {
          const E = window.__encre
          const avant = { echecs: E.exportsEchecs(), appels: E.exportsAppels(), fichiers: E.exportsVectoriels() }
          E.exportDevisPanne('toujours')
          E.exportVectorielPanneau('vue', true, 'svg')
          await new Promise((r) => setTimeout(r, 4000))
          return {
            echecs: E.exportsEchecs() - avant.echecs,
            appels: E.exportsAppels() - avant.appels,
            fichiers: E.exportsVectoriels() - avant.fichiers,
            enCours: E.devisEnCours(),
          }
        }).finally(() => page.evaluate(() => window.__encre.exportDevisPanne(false)))
        j.cas('I · une panne PERMANENTE du compte — une erreur, pas de boucle', '1 échec · ≤ 2 passages par le bouton · 0 fichier · compte arrêté',
          `${perm.echecs} échec(s) · ${perm.appels} passage(s) · ${perm.fichiers} fichier · compte ${perm.enCours ? 'EN COURS' : 'arrêté'}`,
          perm.echecs === 1 && perm.appels <= 2 && perm.fichiers === 0 && !perm.enCours)

        /* UN DOUBLE CLIC PENDANT LE CALCUL : un seul fichier. */
        await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 1.0001))
        await frame(page, 2)
        const avant = await page.evaluate(() => {
          const E = window.__encre
          const a = E.exportsVectoriels()
          E.exportVectorielPanneau('vue', true, 'svg')
          E.exportVectorielPanneau('vue', true, 'svg')
          return a
        })
        await page.waitForFunction((a) => window.__encre.exportsVectoriels() > a, avant, { timeout: 60000 }).catch(() => {})
        await page.waitForTimeout(1500)
        const apres = await page.evaluate(() => window.__encre.exportsVectoriels())
        j.cas('I · double clic sur « Exporter » pendant le calcul', 'un seul fichier', `${apres - avant} fichier(s)`, apres - avant === 1)
      } else {
        j.nonJoue('I · le compte cède au geste', 'build sans `__encre.exportDevisSansGarde`')
        j.nonJoue('I · une panne du compte', 'build sans `__encre.exportDevisPanne`')
        j.nonJoue('I · une panne PERMANENTE du compte', 'build sans `__encre.exportDevisPanne`')
        j.nonJoue('I · double clic', 'build sans `__encre.exportVectorielPanneau`')
      }
    }

    /* ─── J · LA COUPE DE LA GOMME au fond du zoom (B59-bis, fenêtre pleine) ───
     * Un trait de Pinceau coupé par la gomme pixel ronde ; vue à ×10⁶ sur le BOUT
     * TRANCHÉ du morceau de gauche (son dernier point de ligne centrale, sur son
     * plan de coupe) : d'un côté l'encre, de l'autre l'encoche. Le bord y est le
     * PLAN, droit, exact à l'écran comme dans le fichier. La fenêtre pleine ne
     * doit pas s'y déclencher : le disque du bout, tranché, ne la couvre plus.
     * ⊘ `pleine-avant-coupe` (la couverture jugée avant la coupe) : le disque
     * entier la couvre, le trait n'écrit que la fenêtre, l'encoche s'encre. */
    if (veut('J')) {
      await neuf(page)
      await trait(page, cdp, 'pinceau', 24, segment(300, 400, 980, 400, 80, 0.9))
      await choisirOutil(page, 'gomme')
      await reglerTaille(page, 30)
      await geste(cdp, segment(640, 300, 640, 500, 30, 0.6), { type: 'pen' })
      await page.waitForTimeout(600)
      await frame(page, 4)
      const bout = await page.evaluate(() => {
        const E = window.__encre
        const m = E.strokes.filter((s) => !s.deleted && !s.erase && s.brush.capEnd === false)
          .map((s) => ({ s, c: E.centerline(s.id) }))
          .filter(({ s, c }) => s.originX + c.x[c.x.length - 1] / s.drawZoom < E.camera.screenToWorld(640, 400)[0])
        if (m.length !== 1) return { n: m.length }
        const { s, c } = m[0]
        const i = c.x.length - 1
        const wx = s.originX + c.x[i] / s.drawZoom
        const wy = s.originY + c.y[i] / s.drawZoom
        return { n: 1, x: E.camera.worldToScreenX(wx, wy), y: E.camera.worldToScreenY(wx, wy), mode: E.tools.eraserMode }
      })
      if (bout.n !== 1) j.cas('J · prémisse', 'un morceau à bout coupé à gauche de la gomme', `${bout.n} morceau(x)`, false)
      else {
        await zoomer(page, bout.x, bout.y, 10, 6)
        const z = await zoomTotal(page)
        j.cas('J · prémisse', 'gomme pixel, zoom 10^6, le bout tranché à l’écran', `gomme ${bout.mode} · zoom ${z.toExponential(3)} · bout (${bout.x.toFixed(1)}, ${bout.y.toFixed(1)})`,
          bout.mode === 'pixel' && Math.abs(Math.log10(z) - 6) < 1e-6 && bout.x > 0 && bout.x < W)
        const e = await exporter(page, 'vue')
        await lire(j, 'J · la coupe de la gomme à ×10⁶', join(SORTIES, 'J'), e)
        // `pleine-avant-coupe` n'existe qu'avec la fenêtre pleine (B59-bis), dont
        // `exportDevisSabotage` est le témoin : sur un build d'avant, rien à saboter.
        const aCp = await page.evaluate(() => typeof window.__encre.exportDevisSabotage === 'function')
        if (aCp) {
          await page.evaluate(() => window.__encre.exportOriginesSabotage('pleine-avant-coupe'))
          const sab = await exporter(page, 'vue').finally(() => page.evaluate(() => window.__encre.exportOriginesSabotage('aucun')))
          await lire(j, 'J · contre-preuve « pleine-avant-coupe »', join(SORTIES, 'J-pleine-avant-coupe'), sab, { cp: true, lecteurs: ['PDF · Quartz', 'SVG · Chrome'] })
        } else j.nonJoue('J · contre-preuve « pleine-avant-coupe »', 'build sans la fenêtre pleine (antérieur à B59-bis)')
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
        // L'étendue écrite, comme `etendueEcrite` (main.ts) la lit : la boîte des
        // centres autour de l'ancre, plus le rayon.
        let etendue = 0
        for (let i = 0; i < t.x.length; i++) etendue = Math.max(etendue, Math.abs(t.x[i]), Math.abs(t.y[i]))
        etendue += rayon
        const rec = P.recalerPresDuCadre(t, W, H, etendue)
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
          const sab = P.recalerPresDuCadre(t, W, H, etendue)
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
