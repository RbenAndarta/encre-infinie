/**
 * BANC DE L'EXPORT VECTORIEL D'UN TRAIT PROFOND (constats A94 / A87, 09/11).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * L'export SVG/PDF plaçait chaque trait par `rp.mapX/mapY(s.originX, s.originY)`,
 * qui lisent l'origine comme une coordonnée de RACINE, et le mettait à l'échelle
 * `camera.zoom / drawZoom` (zoom composé de racine) — `traitVectoriel` et
 * `rayonMaxEcrit` aussi. Un trait né dans un nœud profond (`nd ≠ 0`, origine en
 * unités de SON nœud, ×2³² par étage) sortait donc décalé et à la mauvaise échelle,
 * sans un mot ; le devis avait le même défaut.
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 * Deux traits posés à ×1 (témoin de racine), ×10¹² et ×10²⁰ — un Pinceau LIBRE et
 * un Pinceau à épaisseur VERROUILLÉE (le rayon : `rayonMaxEcrit` sous le verrou) —,
 * puis l'export « Vue actuelle » de ce cadre :
 *  (P) prémisse : les traits naissent au nœud attendu (étage ≥ 1 au fond) ;
 *  (F) le PDF (Quartz) et le SVG (Chrome, Quartz) RASTÉRISÉS sont l'image de l'app
 *      (export PNG du même cadre) : trous et excès ≤ 0,02 % — la géométrie à sa
 *      place ET le rayon (un rayon faux creuse ou déborde le bord) ;
 *  (D) le devis compte les deux traits et ne dit aucun « trait profond absent » ;
 *  (R) un cadre de RACINE (« Tout le dessin ») ne sait pas placer un trait profond :
 *      le devis le DIT (« Traits profonds absents · 2 »).
 * Contre-preuves (chacune doit faire tomber (F) au fond) : `imageSabotage.
 * vectorielEnRacine` (la POSE d'avant : origine et échelle de racine, le tri hors
 * cadre restant juste) et `vectorielRayonRacine` (le RAYON d'avant seul : sous le
 * verrou, `tessOptionsFor(s, camera.zoom)` écrase le rayon).
 * Témoin : le build d'avant (`ENCRE_URL` sur lui) — (F), (D), (R) rouges au fond.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ node bancs/banc-export-profond.mjs
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:export-profond — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const SORTIES = process.env.ENCRE_SORTIES ?? fileURLToPath(new URL('./sorties/export-profond/', import.meta.url))
mkdirSync(SORTIES, { recursive: true })

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const W = 1280
const H = 800
/** Trous et excès admis (la règle de `banc:export-zoom`, mesurée : un fichier juste
 * rend 0 px d'écart). */
const SEUIL = 0.0002
const SEUIL_ENCRE = 40
const MARGE = 3
const ZOOMS = [['×1', 1], ['×10¹²', 1e12], ['×10²⁰', 1e20]]

/* ─────────────────────────────── les lecteurs ─────────────────────────────── */

function sips(entree, sortie, w, h) {
  execFileSync('/usr/bin/sips', ['-s', 'format', 'png', '-z', String(h), String(w), entree, '--out', sortie], { stdio: 'pipe' })
  return readFileSync(sortie)
}

let aux = null
async function auxPage(w, h) {
  if (aux === null) aux = { nav: await chromium.launch({ executablePath: CHROME, headless: true }), pages: new Map() }
  const cle = `${w}x${h}`
  if (!aux.pages.has(cle)) {
    const ctx = await aux.nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
    aux.pages.set(cle, await ctx.newPage())
  }
  return aux.pages.get(cle)
}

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

const ecart = (px, i, p) => Math.max(Math.abs(px[i] - p[0]), Math.abs(px[i + 1] - p[1]), Math.abs(px[i + 2] - p[2]))

/** Trous et excès d'un rendu face à l'image de l'app (la mesure de `banc:export-zoom`). */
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
const pct = (v) => `${(v * 100).toFixed(3)} %`

/** Le PNG de l'app et les deux fichiers du cadre « vue ». */
async function exporter(page) {
  const r = await page.evaluate(async () => {
    const E = window.__encre
    const b = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return null
    const t = E.exportTaille()
    const px = new Uint8Array(t.w * t.h * 4)
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) px.set(E.exportPixel(x, y), (y * t.w + x) * 4)
    let s = ''
    for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode(...px.subarray(i, i + 0x8000))
    const p = await E.pdfOctets('vue', true)
    return { w: t.w, h: t.h, png: btoa(s), pdf: p?.b64 ?? null, svg: E.svgTexte('vue', true) }
  })
  if (r === null || r.pdf === null || r.svg === null) return null
  return { app: { w: r.w, h: r.h, px: Buffer.from(r.png, 'base64') }, pdf: Buffer.from(r.pdf, 'base64'), svg: r.svg }
}

async function lire(j, nom, base, e, o = {}) {
  writeFileSync(`${base}.pdf`, e.pdf)
  writeFileSync(`${base}.svg`, e.svg)
  const { w, h } = e.app
  const lecteurs = [
    ['PDF · Quartz', () => sips(`${base}.pdf`, `${base}.pdf.sips.png`, w, h)],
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
    j.cas(`${nom} · ${nomL} — le fichier est l’image de l’app (place et rayon)`, `trous ≤ ${pct(SEUIL)} · excès ≤ ${pct(SEUIL)} (≥ 2 000 px d’encre)`,
      `trous ${pct(m.tTrous)} (${m.trous}/${m.interieur}) · excès ${pct(m.tExces)} (${m.exces}/${m.papier})`,
      m.interieur >= 2000 && m.papier >= 2000 && m.tTrous <= SEUIL && m.tExces <= SEUIL, opt)
  }
}

/* ─────────────────────────────── la scène ─────────────────────────────── */

const dodo = async (page, ms = 300) => {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}

async function verrou(page, on) {
  const a = await page.evaluate(() => document.getElementById('btn-epaisseur')?.getAttribute('aria-pressed'))
  if ((a === 'true') !== on) {
    await page.mouse.move(640, 700)
    await page.keyboard.press('k')
  }
  await dodo(page, 100)
}

await jouer('banc:export-profond — l’export vectoriel d’un trait profond (A94 / A87)', async (j) => {
  const { page, cdp, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
  const saboter = (cle, v) => page.evaluate(([k, x]) => { window.__encre.imageSabotage[k] = x }, [cle, v])
  try {
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 14)
    for (const [nom, z] of ZOOMS) {
      // Une zone vierge à chaque zoom : le trait du zoom d'avant, vu de plus près,
      // couvrirait l'écran (un pan de 3 000 px, comme `banc:verrou-profond`).
      await page.evaluate(([zz]) => {
        const c = window.__encre.camera
        c.panDirect(3000, 0)
        c.zoomAtDirect(640, 400, zz / c.tzoom)
      }, [z])
      await dodo(page, 500)
      const n0 = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      await geste(cdp, segment(420, 340, 860, 380, 40, 0.6), { type: 'pen' })
      await verrou(page, true)
      await geste(cdp, segment(420, 460, 860, 430, 40, 0.6), { type: 'pen' })
      await verrou(page, false)
      await dodo(page, 500)
      const d = await page.evaluate((n) => window.__encre.strokes.filter((s) => !s.deleted).slice(n).map((s) => ({ nd: s.nd ?? 0, verrou: !!s.thicknessLocked })), n0)
      const profond = z > 1e9
      j.cas(`${nom} · (P) deux traits (libre, verrouillé) nés au nœud attendu`, profond ? 'nd ≥ 1 · libre, verrouillé' : 'nd 0 · libre, verrouillé', d,
        d.length === 2 && d[0].verrou === false && d[1].verrou === true && d.every((x) => (profond ? x.nd >= 1 : x.nd === 0)))
      const e = await exporter(page)
      if (e === null) {
        j.cas(`${nom} · export`, 'PNG, PDF et SVG', 'refusé', false)
        continue
      }
      const base = join(SORTIES, nom.replace(/[^\w]/g, '_'))
      await lire(j, `${nom} · (F)`, base, e)
      const plan = await page.evaluate(() => {
        const E = window.__encre
        const s = E.svgPlan('vue')
        const t = E.svgPlan('tout')
        return { traits: s.traits, lecture: s.lecturesUi.join(' | '), tout: t.lecturesUi.join(' | ') }
      })
      j.cas(`${nom} · (D) le devis « Vue actuelle » compte les deux traits, aucun « profond absent »`, '≥ 2 traits · pas de « Traits profonds absents »', plan,
        plan.traits >= 2 && !plan.lecture.includes('Traits profonds absents'))
      if (profond) {
        j.cas(`${nom} · (R) cadre de racine « Tout le dessin » : le devis DIT les traits profonds absents`, '« Traits profonds absents · … »', plan.tout,
          /Traits profonds absents · \d/.test(plan.tout))
        for (const [cle, quoi] of [['vectorielEnRacine', 'la pose en racine'], ['vectorielRayonRacine', 'le rayon en racine']]) {
          await saboter(cle, true)
          const s = await exporter(page).finally(() => saboter(cle, false))
          if (s === null) j.cas(`CP · ${nom} · ${cle} — export`, 'doit tomber', 'refusé', false, { contrePreuve: true })
          else await lire(j, `CP · ${nom} · ${cle} (${quoi})`, `${base}-${cle}`, s, { cp: true, lecteurs: ['PDF · Quartz', 'SVG · Chrome'] })
        }
      }
    }
  } finally {
    await fermer()
    if (aux !== null) await aux.nav.close()
  }
})
