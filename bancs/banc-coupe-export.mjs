/**
 * BANC DE L'EXPORT VECTORIEL DES MORCEAUX DE COUPE EXACTE (tranche « 4-export »,
 * `docs/conception-coupe-exacte.md` § 6 et § 9-4).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Un morceau de coupe exacte porte la recette INTACTE de son parent et une RÉGION
 * qui borne ce qu'on en voit (stencil à l'écran). Avant la tranche, le SVG et le PDF
 * écrivaient la recette seule : chaque morceau sortait en trait parent ENTIER (le
 * bouton du panneau refusait donc tout export vectoriel dès qu'un morceau existait ;
 * les chemins de banc `svgTexte`/`pdfOctets`, eux, écrivaient l'encre fantôme).
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 * Gestes RÉELS (CDP) sous `?seed=1&coupe=exacte` ; à chaque étape, l'export « Vue
 * actuelle » en PNG (le rendu de l'app, stencil compris — l'oracle), en SVG et en
 * PDF ; les deux fichiers RASTÉRISÉS (PDF · Quartz, SVG · Quartz, SVG · Chrome) et
 * comparés au PNG par la mesure de `banc:export-profond` (trous et excès à 2 px des
 * bords près, ≤ 0,02 %). On lit le FICHIER, jamais une structure de rendu.
 *  (P) prémisses sur le DOCUMENT : morceaux à région vivants, chaînes, calques, nœud ;
 *  (F) ×1, lasso en BIAIS sur deux traits, ⇧↓ — « déplacé » ;
 *      ×1, le morceau déplacé repris par un second lasso et ⇧↑ — « remis » (sa couture
 *      est relevée, à titre d'information : deux bords anticrénelés qui se recouvrent) ;
 *      ×1, un lasso en biais qui RECOUPE un morceau (chaîne ≥ 2), ⇧→ — « recoupé » ;
 *      ×1, ⌘C (copie vers un calque neuf), la copie reprise au lasso, ⇧↑ — « copié » ;
 *      ×10¹², même scène dans un étage PROFOND (nd ≥ 1 ; A94 : l'origine d'un trait de
 *      nœud se lit dans son nœud) — « profond » ;
 *      ×1, le même document, canevas TOURNÉ de 30° (la matrice porte `rotate`) ;
 *      ×10³ sur un bord de coupe : le trait s'écrit À LA FENÊTRE (B59), son contour
 *      est découpé par elle (prémisse lue dans le fichier) ;
 *      ×35, coupe EN PLACE par l'API : le contour du « dedans », découpé par la
 *      fenêtre, est VIDE — le morceau ne s'écrit pas (prémisse : un seul clipPath) ;
 *  (M) le devis SVG MAJORE l'écrêtage écrit (octets lus dans le fichier contre
 *      `sommetsRegions` × 12 de l'inventaire exact) ;
 *  (B) le bouton du panneau exporte (SVG puis PDF) au lieu de refuser ;
 *  (D) le devis du panneau se calcule, sans refus (NON discriminant : le compte des
 *      sommets de région, `sommetsRegions`, n'est pas exposé — dette du banc).
 * CONTRE-PREUVES : `regionExportSabotage({ sansRegion: true })` — la région ignorée à
 * l'écriture, chaque morceau en parent entier : (F) DOIT tomber (×1 « déplacé ») ;
 * `regionExportSabotage({ sansFenetre: true })` — la région non découpée par la
 * fenêtre : les prémisses ×10³ et ×35 DOIVENT tomber. Sur les PIXELS, à ×10³, les
 * lecteurs tiennent encore un contour non découpé : relevé en information, sans
 * verdict (l'utilité de la découpe en PRÉCISION n'est pas prouvée à ce zoom).
 * Témoin : le build d'AVANT (`ENCRE_URL` sur lui) — (F) déplacé/recoupé/copié/profond
 * et (B) rouges ; « remis » peut y rester vert (le dedans remis sur le dehors refait le
 * parent, par construction).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ node bancs/banc-coupe-export.mjs
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, reglerTaille } from './pilote.mjs'

process.env.ENCRE_HEADED = '0'
const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:coupe-export — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const SORTIES = process.env.ENCRE_SORTIES ?? fileURLToPath(new URL('./sorties/coupe-export/', import.meta.url))
mkdirSync(SORTIES, { recursive: true })

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const W = 1280
const H = 800
/** Trous et excès admis (la règle de `banc:export-zoom` / `banc:export-profond`). */
const SEUIL = 0.0002
const SEUIL_ENCRE = 40
const MARGE = 3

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

/**
 * Trous et excès d'un rendu face à l'image de l'app (la mesure de `banc:export-zoom`),
 * plus la COUTURE (information) : les pixels d'encre pleine (à 2 px de tout bord) que
 * le fichier rend à moins de 90 % de la noirceur de l'app — sous le seuil d'un trou.
 * La référence est le PAPIER DU DOCUMENT (n°131), jamais un coin de l'image : au cas
 * ×10³, le coin est DANS l'encre (et, sur un fichier faux, tout est encre).
 */
function mesurer(app, rendu, ref) {
  const w = app.w
  const h = app.h
  const pa = ref
  const pr = ref
  const dA = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) dA[i] = ecart(app.px, i * 4, pa)
  let interieur = 0
  let trous = 0
  let couture = 0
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
      else if (dR < 0.9 * dA[y * w + x]) couture++
    } else if (mx < 10) {
      papier++
      if (dR >= SEUIL_ENCRE) exces++
    }
  }
  return { interieur, trous, couture, papier, exces, tTrous: interieur ? trous / interieur : 1, tExces: papier ? exces / papier : 1 }
}
const pct = (v) => `${(v * 100).toFixed(3)} %`

/** Le PNG de l'app et les deux fichiers du cadre « vue » (chemins de banc = la source
 * du bouton, sans téléchargement). */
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
    const m = /^#?([0-9a-f]{6})$/i.exec(E.stack.background.color)
    const v = m === null ? 0 : parseInt(m[1], 16)
    return { w: t.w, h: t.h, png: btoa(s), pdf: p?.b64 ?? null, svg: E.svgTexte('vue', true), papier: [(v >> 16) & 255, (v >> 8) & 255, v & 255] }
  })
  if (r === null || r.pdf === null || r.svg === null) return null
  return { app: { w: r.w, h: r.h, px: Buffer.from(r.png, 'base64') }, pdf: Buffer.from(r.pdf, 'base64'), svg: r.svg, papier: r.papier }
}

async function lire(j, nom, base, e, o = {}) {
  writeFileSync(`${base}.pdf`, e.pdf)
  writeFileSync(`${base}.svg`, e.svg)
  writeFileSync(`${base}.app.rgba`, e.app.px)
  const { w, h } = e.app
  const lecteurs = [
    ['PDF · Quartz', () => sips(`${base}.pdf`, `${base}.pdf.sips.png`, w, h)],
    ['SVG · Quartz', () => sips(`${base}.svg`, `${base}.svg.sips.png`, w, h)],
    ['SVG · Chrome', () => chromeSvg(e.svg, `${base}.svg.chrome.png`, w, h)],
  ].filter(([n]) => o.lecteurs === undefined || o.lecteurs.includes(n))
  for (const [nomL, rendre] of lecteurs) {
    const opt = o.cp ? { contrePreuve: true } : {}
    const info = o.info === true
    const img = await rgba(await rendre())
    if (img.w !== w || img.h !== h) {
      j.cas(`${nom} · ${nomL} · taille`, `${w}×${h}`, `${img.w}×${img.h}`, false, opt)
      continue
    }
    const m = mesurer(e.app, img, e.papier)
    const juste = m.interieur >= 2000 && m.papier >= 2000 && m.tTrous <= SEUIL && m.tExces <= SEUIL
    j.cas(`${nom} · ${nomL} — ${info ? 'INFORMATION, sans verdict' : 'le fichier est l’image de l’app'}`, `trous ≤ ${pct(SEUIL)} · excès ≤ ${pct(SEUIL)} (≥ 2 000 px d’encre)`,
      `trous ${pct(m.tTrous)} (${m.trous}/${m.interieur}) · excès ${pct(m.tExces)} (${m.exces}/${m.papier}) · couture (info) ${m.couture} px${info ? ` · juste : ${juste}` : ''}`,
      info ? true : juste, opt)
  }
}

/**
 * (M) LE DEVIS MAJORE L'ÉCRÊTAGE ÉCRIT (garde 4-export, mineur 1) : les octets que
 * l'écrêtage ajoute au SVG — chaque ligne de morceau moins la même ligne sans région,
 * reconstruite depuis le fichier — contre `sommetsRegions` × 12 octets (le coefficient
 * SVG, `OCTETS_PAR_SOMMET`) de l'inventaire EXACT de l'écrivain.
 */
async function majoration(j, page, nom, svg) {
  const re = /^<g transform="([^"]*)">((?:<clipPath id="r\d+"><path clip-rule="evenodd" d="[^"]*"\/><\/clipPath>)+)((?:<g clip-path="url\(#r\d+\)">)+)<path ([^>]*?) d="([^"]*)"\/>((?:<\/g>)+)<\/g>$/
  let ecrit = 0
  let lignes = 0
  for (const l of svg.split('\n')) {
    const m = re.exec(l)
    if (m === null) continue
    lignes++
    ecrit += Buffer.byteLength(l + '\n') - Buffer.byteLength(`<path transform="${m[1]}" ${m[4]} d="${m[5]}"/>\n`)
  }
  const inv = await page.evaluate(() => window.__encre.vectorielInventaire?.('vue', 'svg'))
  const devis = (inv?.sommetsRegions ?? 0) * 12
  j.cas(`(M) ${nom} · le devis SVG MAJORE l’écrêtage écrit`, 'devis ≥ octets écrits, sur ≥ 1 morceau',
    JSON.stringify({ morceaux: lignes, ecrit, devis, rapport: ecrit > 0 ? +(devis / ecrit).toFixed(2) : null }), lignes >= 1 && devis >= ecrit)
}

/* ─────────────────────────────── les gestes ─────────────────────────────── */

const dodo = async (page, ms = 400) => {
  await page.waitForTimeout(ms)
  await frame(page, 6)
}

async function deselectionner(page) {
  for (let i = 0; i < 3; i++) {
    const n = await page.evaluate(() => (window.__encre.selectionIds?.() ?? []).length)
    if (n === 0) break
    await page.keyboard.press('Escape')
    await frame(page, 2)
  }
}

/** Lasso (polygone écran) puis `n` pressions de `touche` (⇧ + flèche), puis désélection. */
async function lassoPuis(page, cdp, L, touche, n) {
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  await geste(cdp, contour([...L, L[0]], 12), { type: 'pen' })
  await frame(page, 3)
  const pris = await page.evaluate(() => ({ attente: window.__encre.decoupeEnAttente().length, sel: (window.__encre.selectionIds?.() ?? []).length }))
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  for (let i = 0; i < n; i++) await page.keyboard.press(touche)
  await frame(page, 3)
  return pris
}

/** Le DOCUMENT (n°48) : les morceaux à région vivants, leurs chaînes, calques, nœuds. */
const doc = (page) => page.evaluate(() => {
  const vivants = window.__encre.strokes.filter((s) => !s.deleted && s.forme === undefined && !s.erase)
  const morceaux = vivants.filter((s) => s.region !== undefined)
  const chaine = (r) => { let n = 0; for (let m = r; m !== undefined; m = m.suite) n++; return n }
  return {
    traits: vivants.length,
    morceaux: morceaux.length,
    chaines: morceaux.map((s) => chaine(s.region)).sort(),
    calques: [...new Set(morceaux.map((s) => s.layerId))].length,
    nd: [...new Set(morceaux.map((s) => s.nd ?? 0))],
  }
})

async function tracer(page, cdp, taille, x0, y0, x1, y1) {
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, taille)
  await geste(cdp, segment(x0, y0, x1, y1, 40, 0.6), { type: 'pen' })
  await dodo(page, 500)
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

/** Deux traits, un lasso en BIAIS qui les coupe tous deux, ⇧↓ ×4 (40 px). */
const L_BIAIS = [[520, 220], [700, 220], [860, 640], [680, 640]]
/** Autour du morceau de T1 descendu de 40 px (T1 : y = 300, Pinceau 32) — rien d'autre. */
const L_REMIS = [[500, 322], [800, 322], [800, 372], [500, 372]]
/** En biais sur T2 (et son morceau déplacé) : une RECOUPE. */
const L_RECOUPE = [[640, 400], [900, 400], [980, 720], [720, 720]]
/** Autour d'une partie de T1 (le dehors de gauche, coupé à nouveau) : la copie. */
const L_COPIE = [[300, 250], [470, 250], [430, 350], [260, 350]]

await jouer('banc:coupe-export — l’export SVG/PDF des morceaux de coupe exacte (tranche 4-export)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=1&coupe=exacte', w: W, h: H })
  try {
    await frame(page, 4)
    // ═══ ×1 ═══ (`?seed=1` pose déjà un trait : on compte ceux qu'on ajoute)
    const semis = (await doc(page)).traits
    await tracer(page, cdp, 32, 300, 300, 950, 300)
    await tracer(page, cdp, 20, 330, 470, 950, 600)
    const p0 = await doc(page)
    j.cas('(P) ×1 · deux traits de plus, aucun morceau', `${semis} + 2 traits, 0 morceau`, JSON.stringify(p0), p0.traits === semis + 2 && p0.morceaux === 0)

    const a1 = await lassoPuis(page, cdp, L_BIAIS, 'Shift+ArrowDown', 4)
    await deselectionner(page)
    await dodo(page, 600)
    const p1 = await doc(page)
    j.cas('(P) ×1 · le lasso en biais coupe les deux traits PAR RÉGION', '≥ 4 morceaux à région, chaînes de 1', JSON.stringify({ a1, ...p1 }),
      p1.morceaux >= 4 && p1.chaines.every((c) => c === 1))
    const e1 = await exporter(page)
    if (e1 === null) j.cas('×1 déplacé · export', 'PNG, PDF et SVG', 'refusé', false)
    else {
      await lire(j, '(F) ×1 déplacé', join(SORTIES, 'x1-deplace'), e1)
      await majoration(j, page, '×1 déplacé', e1.svg)
    }

    // Le canevas TOURNÉ de 30° (garde 4-export, mineur 5) : la matrice porte `rotate`.
    const angle = await page.evaluate(() => { window.__encre.setAngle(Math.PI / 6); return window.__encre.camera.angle })
    await dodo(page, 500)
    const eR = await exporter(page)
    if (eR === null) j.cas('×1 déplacé, tourné · export', 'PNG, PDF et SVG', 'refusé', false)
    else {
      j.cas('(P) ×1 · canevas tourné de 30°, le fichier porte la rotation', 'angle 0,5236 rad ; « rotate(30 » dans le SVG', JSON.stringify({ angle, rotate: /rotate\(30\b/.test(eR.svg) }),
        Math.abs(angle - Math.PI / 6) < 1e-9 && /rotate\(30\b/.test(eR.svg))
      await lire(j, '(F) ×1 déplacé, canevas tourné de 30°', join(SORTIES, 'x1-deplace-30deg'), eR)
    }
    await page.evaluate(() => window.__encre.setAngle(0))
    await dodo(page, 500)

    // CONTRE-PREUVE : la région ignorée à l'écriture.
    await page.evaluate(() => window.__encre.regionExportSabotage?.({ sansRegion: true }))
    const cp = await exporter(page).finally(() => page.evaluate(() => window.__encre.regionExportSabotage?.({})))
    if (cp === null) j.cas('CP · ×1 déplacé, région ignorée · export', 'doit tomber', 'refusé', false, { contrePreuve: true })
    else await lire(j, 'CP · ×1 déplacé, région ignorée', join(SORTIES, 'x1-deplace-cp'), cp, { cp: true, lecteurs: ['PDF · Quartz', 'SVG · Chrome'] })

    // (D) le devis compte l'écrêtage.
    const plan = await page.evaluate(() => {
      const E = window.__encre
      return { svg: E.svgPlan('vue').octets, pdf: E.pdfPlan('vue').octets, lecture: E.svgPlan('vue').lecturesUi.join(' | ') }
    })
    j.cas('(D) ×1 · le devis compte les morceaux, sans refus', 'octets du devis > 0, sans refus', JSON.stringify(plan),
      plan.svg > 0 && plan.pdf > 0 && !/Budget dépassé|Aucune encre/.test(plan.lecture))

    // « remis » : le morceau de T1 descendu, repris par un second lasso, remonte.
    const a2 = await lassoPuis(page, cdp, L_REMIS, 'Shift+ArrowUp', 4)
    await deselectionner(page)
    await dodo(page, 600)
    const p2 = await doc(page)
    j.cas('(P) ×1 · remis : le second lasso a pris le morceau descendu', 'sélection ou attente ≥ 1, morceaux toujours là', JSON.stringify({ a2, ...p2 }),
      a2.sel + a2.attente >= 1 && p2.morceaux >= 4)
    const e2 = await exporter(page)
    if (e2 === null) j.cas('×1 remis · export', 'PNG, PDF et SVG', 'refusé', false)
    else await lire(j, '(F) ×1 remis', join(SORTIES, 'x1-remis'), e2)

    // « recoupé » : un lasso en biais sur T2 et son morceau déplacé.
    const a3 = await lassoPuis(page, cdp, L_RECOUPE, 'Shift+ArrowRight', 4)
    await deselectionner(page)
    await dodo(page, 600)
    const p3 = await doc(page)
    j.cas('(P) ×1 · recoupe : un morceau porte une chaîne de 2 maillons', 'une chaîne ≥ 2', JSON.stringify({ a3, ...p3 }),
      p3.chaines.some((c) => c >= 2))
    const e3 = await exporter(page)
    if (e3 === null) j.cas('×1 recoupé · export', 'PNG, PDF et SVG', 'refusé', false)
    else {
      await lire(j, '(F) ×1 recoupé', join(SORTIES, 'x1-recoupe'), e3)
      await majoration(j, page, '×1 recoupé', e3.svg)
    }

    // « copié » : ⌘C vers un calque neuf, la copie reprise au lasso et remontée.
    await lassoPuis(page, cdp, L_COPIE, 'Shift+ArrowLeft', 0)
    await page.keyboard.press('Meta+c')
    await dodo(page, 500)
    const a4 = await lassoPuis(page, cdp, L_COPIE, 'Shift+ArrowUp', 6)
    await deselectionner(page)
    await dodo(page, 600)
    const p4 = await doc(page)
    j.cas('(P) ×1 · copie : des morceaux à région vivent dans deux calques', 'calques ≥ 2', JSON.stringify({ a4, ...p4 }), p4.calques >= 2)
    const e4 = await exporter(page)
    if (e4 === null) j.cas('×1 copié · export', 'PNG, PDF et SVG', 'refusé', false)
    else {
      await lire(j, '(F) ×1 copié', join(SORTIES, 'x1-copie'), e4)
      await majoration(j, page, '×1 copié', e4.svg)
    }

    // (B) le bouton du panneau : il exporte au lieu de refuser.
    for (const format of ['svg', 'pdf']) {
      const b = await page.evaluate(async (f) => {
        const E = window.__encre
        const avant = E.exportsVectoriels()
        E.exportVectorielPanneau('vue', true, f)
        for (let i = 0; i < 40 && E.exportsVectoriels() === avant; i++) await new Promise((r) => setTimeout(r, 100))
        return { avant, apres: E.exportsVectoriels(), toast: document.getElementById('toast')?.textContent ?? '' }
      }, format)
      j.cas(`(B) ×1 · le bouton exporte le ${format.toUpperCase()} (plus de refus des morceaux)`, 'un fichier de plus, aucun « ne s’exportent pas »', JSON.stringify(b),
        b.apres === b.avant + 1 && !/ne s’exportent pas/.test(b.toast))
    }

    // ═══ ×10³ sur un bord de coupe — le régime B59 « à la fenêtre » ═══
    // Une zone vierge, un trait, le lasso en biais, ⇧↓ ; puis ×1 000 centré sur le
    // bord gauche du trou (x = 550,5 à y = 300 : l'arête gauche du lasso). Le trait
    // y dépasse 16 cadres : il s'écrit recalé et fenêtré, et son contour est DÉCOUPÉ
    // par la fenêtre (`regionRecalee`) — prémisse lue dans le FICHIER : les nombres
    // de ses `<clipPath>` restent de la taille de la fenêtre (px de dessin).
    await page.evaluate(() => window.__encre.camera.panDirect(2500, 0))
    await dodo(page, 500)
    const n3 = await page.evaluate(() => window.__encre.strokes.length)
    await tracer(page, cdp, 32, 300, 300, 950, 300)
    await lassoPuis(page, cdp, L_BIAIS, 'Shift+ArrowDown', 4)
    await deselectionner(page)
    await dodo(page, 600)
    const p6 = await page.evaluate((n) => window.__encre.strokes.slice(n).filter((s) => !s.deleted && s.region !== undefined).length, n3)
    await page.evaluate(() => {
      const c = window.__encre.camera
      c.zoomAtDirect(550.5, 300, 1000 / c.tzoom)
    })
    await dodo(page, 800)
    const e6 = await exporter(page)
    if (e6 === null) j.cas('×10³ · export', 'PNG, PDF et SVG', 'refusé', false)
    else {
      const clips = [...e6.svg.matchAll(/<clipPath id="r\d+"><path clip-rule="evenodd" d="([^"]*)"/g)].map((m) => m[1])
      const maxAbs = Math.max(0, ...clips.flatMap((d) => (d.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map((v) => Math.abs(Number(v)))))
      j.cas('(P) ×10³ · morceaux à région, contours écrits À LA FENÊTRE (nombres de la taille de la fenêtre)', '≥ 2 morceaux ; ≥ 1 clipPath ; |coordonnée| < 10 px de dessin',
        JSON.stringify({ morceaux: p6, clips: clips.length, maxAbs }), p6 >= 2 && clips.length >= 1 && maxAbs < 10)
      await lire(j, '(F) ×10³ bord de coupe (fenêtre)', join(SORTIES, 'x1e3-fenetre'), e6)
      // CONTRE-PREUVE (garde 4-export, mineur 5) : la région NON découpée par la fenêtre.
      // Elle tombe sur la prémisse (les nombres du contour redeviennent ceux du lasso) ;
      // sur les PIXELS, à ×10³ les lecteurs f32 tiennent encore un contour de quelques
      // 10⁵ unités de page — on le relève en information, sans verdict.
      await page.evaluate(() => window.__encre.regionExportSabotage?.({ sansFenetre: true }))
      const e6s = await exporter(page).finally(() => page.evaluate(() => window.__encre.regionExportSabotage?.({})))
      if (e6s !== null) {
        const clipsS = [...e6s.svg.matchAll(/<clipPath id="r\d+"><path clip-rule="evenodd" d="([^"]*)"/g)].map((m) => m[1])
        const maxS = Math.max(0, ...clipsS.flatMap((d) => (d.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map((v) => Math.abs(Number(v)))))
        j.cas('CP · ×10³ · région NON découpée par la fenêtre : ses nombres sortent de la fenêtre', 'doit tomber : |coordonnée| < 10', JSON.stringify({ clips: clipsS.length, maxAbs: maxS }),
          maxS < 10, { contrePreuve: true })
        await lire(j, 'CP · ×10³ sans découpe par la fenêtre', join(SORTIES, 'x1e3-fenetre-cp'), e6s, { info: true, lecteurs: ['PDF · Quartz', 'SVG · Chrome'] })
      }
    }
    await page.evaluate(() => {
      const c = window.__encre.camera
      c.zoomAtDirect(640, 400, 1 / c.tzoom)
    })
    await dodo(page, 500)

    // ═══ ×35 — un « dedans » dont la région tombe HORS de la fenêtre (garde 4-export, mineur 5) ═══
    // Coupe EN PLACE par l'API (aucun déplacement : les deux morceaux se superposent au
    // parent), Pinceau 16, puis ×35 centré SUR la ligne du trait, 25 px à gauche du
    // lasso. Le trait est écrit à la fenêtre ; la boîte du « dedans » (marge d'une taille
    // de brosse) touche la vue, mais son contour découpé par la fenêtre est VIDE : il ne
    // s'écrit pas (`emettreRegion` rend faux). Prémisse lue dans le FICHIER : un seul
    // `<clipPath>` (le dehors) ; sans la découpe (contre-preuve), le dedans écrit le sien.
    // Centré sur la ligne, et pas sur le bord : le MONTAGE des morceaux à région culle
    // avec la marge des verrouillés (`brush.size / zoom`, px ÉCRAN, alors qu'un morceau
    // l'a en px de DESSIN) — vue sur le bord à ×50, l'APP n'affiche plus le morceau
    // (défaut préexistant, signalé, hors de ce diff).
    await page.evaluate(() => window.__encre.camera.panDirect(2500, 0))
    await dodo(page, 500)
    const n7 = await page.evaluate(() => window.__encre.strokes.length)
    await tracer(page, cdp, 16, 300, 300, 950, 300)
    const c7 = await page.evaluate(([n, L]) => {
      const E = window.__encre
      const id = E.strokes.slice(n).find((s) => !s.deleted && s.forme === undefined)?.id
      return id === undefined ? { ok: false, refus: 'pas de trait' } : E.coupeExacte(id, L.flat())
    }, [n7, L_BIAIS])
    await dodo(page, 500)
    await page.evaluate(() => {
      const c = window.__encre.camera
      c.zoomAtDirect(520, 300, 35 / c.tzoom)
    })
    await dodo(page, 800)
    const e7 = await exporter(page)
    const nClips = (svg) => [...svg.matchAll(/<clipPath id="r\d+">/g)].length
    if (e7 === null) j.cas('×35 · export', 'PNG, PDF et SVG', 'refusé', false)
    else {
      j.cas('(P) ×35 · coupe en place, le « dedans » hors fenêtre ne s’écrit pas', 'coupe ok ; 1 seul clipPath (le dehors)', JSON.stringify({ c7, clips: nClips(e7.svg) }),
        c7.ok === true && nClips(e7.svg) === 1)
      await lire(j, '(F) ×35 dedans hors fenêtre', join(SORTIES, 'x35-dedans-vide'), e7)
      await page.evaluate(() => window.__encre.regionExportSabotage?.({ sansFenetre: true }))
      const e7s = await exporter(page).finally(() => page.evaluate(() => window.__encre.regionExportSabotage?.({})))
      if (e7s !== null) {
        j.cas('CP · ×35 · sans découpe, le « dedans » écrit son clipPath', 'doit tomber : 1 seul clipPath', JSON.stringify({ clips: nClips(e7s.svg) }),
          nClips(e7s.svg) === 1, { contrePreuve: true })
      }
    }
    await page.evaluate(() => {
      const c = window.__encre.camera
      c.zoomAtDirect(640, 400, 1 / c.tzoom)
    })
    await dodo(page, 500)

    // ═══ ×10¹² — un étage PROFOND ═══
    await page.evaluate(() => {
      const c = window.__encre.camera
      c.panDirect(4000, 0)
      c.zoomAtDirect(640, 400, 1e12 / c.tzoom)
    })
    await dodo(page, 600)
    const n0 = await page.evaluate(() => window.__encre.strokes.length)
    await tracer(page, cdp, 32, 300, 300, 950, 300)
    await tracer(page, cdp, 20, 330, 470, 950, 600)
    await lassoPuis(page, cdp, L_BIAIS, 'Shift+ArrowDown', 4)
    await deselectionner(page)
    await dodo(page, 600)
    const p5 = await page.evaluate((n) => {
      const neufs = window.__encre.strokes.slice(n).filter((s) => !s.deleted && s.forme === undefined)
      return { neufs: neufs.length, morceaux: neufs.filter((s) => s.region !== undefined).length, nd: [...new Set(neufs.map((s) => s.nd ?? 0))] }
    }, n0)
    j.cas('(P) ×10¹² · les morceaux naissent PAR RÉGION dans un nœud profond', '≥ 4 morceaux à région, nd ≥ 1', JSON.stringify(p5),
      p5.morceaux >= 4 && p5.nd.every((x) => x >= 1))
    const e5 = await exporter(page)
    if (e5 === null) j.cas('×10¹² · export', 'PNG, PDF et SVG', 'refusé', false)
    else await lire(j, '(F) ×10¹² profond', join(SORTIES, 'x1e12-profond'), e5)

    j.cas('aucune erreur de page', '0 pageerror', erreurs.length, erreurs.length === 0)
  } finally {
    await fermer()
    if (aux !== null) await aux.nav.close()
  }
})
