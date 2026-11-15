/**
 * BANC DU ZOOM DANS UN MORCEAU DE COUPE EXACTE (15/11) — « un morceau à région
 * disparaît quand on zoome sur sa largeur ».
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * `refreshVisible` monte les verrouillés et les morceaux à région par la même boucle,
 * et les cullait avec la même marge : `brush.size / zoom` — le rayon ÉCRAN constant
 * d'un trait à épaisseur verrouillée. Un morceau à région a sa taille en px de DESSIN
 * (n°50) : zoomé dans sa largeur, à plus de `size / zoom` de sa ligne, il était
 * DÉMONTÉ, et l'écran montrait le papier dans l'encre (mesuré : Pinceau 32, ×50).
 * C'est le geste de Reda : couper, puis zoomer dans le trait.
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 * Geste RÉEL (CDP) sous `?seed=1&coupe=exacte` : un Pinceau 32 horizontal, un lasso
 * en biais près de son DÉPART, ⇧↓ ×4 (le « dedans » descend de 40 px), Échap. Puis,
 * pour chaque SONDE, la vue est zoomée ×2, ×10, ×50, ×500, ×2 000, ANCRÉE sur la sonde
 * (elle reste au même pixel d'écran), et le pixel de la sonde est lu À L'ÉCRAN
 * (capture du canvas, fondu passé), en couverture rapportée au PAPIER DU DOCUMENT et
 * à l'encre du trait (n°131, n°48) :
 *  - dans CHAQUE morceau (le dehors resté, le dedans descendu) : le BORD de l'épaisseur
 *    (2 px dans l'encre, mesuré à ×1), le CŒUR (milieu de l'épaisseur), et la LIGNE DE
 *    COUPE (3 px dans le morceau, contre le bord du lasso) → encre ≥ 0,9 ;
 *  - au-dessus du bord (3 px dans le papier) → papier ≤ 0,1 (la garde de l'instrument :
 *    il voit le papier là où il n'y a pas d'encre) ;
 *  - retour à ×1 après chaque série : l'écran est celui d'avant le zoom (aucun pixel
 *    à plus de 40 de différence, hors barres d'interface).
 * SEUIL DE LA LOUPE : un morceau à région n'a pas de loupe (dette f64, cas 7 de
 * `banc:coupe-exacte`). Chaque mesure calcule `A` (= `aChamp` : écart max de l'origine
 * du morceau au centre de vue, × zoom) ; au-delà de 9·10⁴ (le seuil est 10⁵), la
 * mesure est relevée EN INFORMATION, sans verdict.
 * Un ÉTAGE PROFOND (×10¹², nd ≥ 1) refait la scène, zooms ×50 et ×500 relatifs.
 * CONTRE-PREUVE : `regionsMontageSabotage(true)` (l'ancienne marge) — les sondes de BORD
 * à ×50 et au-delà DOIVENT tomber (papier).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ node bancs/banc-coupe-zoom.mjs
 */
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, reglerTaille } from './pilote.mjs'

process.env.ENCRE_HEADED = '0'
const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:coupe-zoom — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const ZOOMS = [2, 10, 50, 500, 2000, 20000]
const A_MAX = 9e4
/** Le trait part de x = 300 ; l'arête gauche du lasso coupe sa ligne (y = 300) à
 * x ≈ 330,5 — tout près de l'origine, pour que les sondes tiennent sous la loupe. */
const L = [[300, 220], [480, 220], [640, 640], [460, 640]]
const DY = 40

const dodo = async (page, ms = 400) => {
  await page.waitForTimeout(ms)
  await frame(page, 6)
}

async function capture(page, clip = { x: 0, y: 0, width: W, height: H }) {
  const b64 = (await page.screenshot({ clip })).toString('base64')
  const r = await page.evaluate(async (b) => {
    const bin = atob(b)
    const u = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    const bmp = await createImageBitmap(new Blob([u], { type: 'image/png' }), { colorSpaceConversion: 'none' })
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    c.getContext('2d').drawImage(bmp, 0, 0)
    const d = c.getContext('2d').getImageData(0, 0, bmp.width, bmp.height).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000))
    return { w: bmp.width, h: bmp.height, b64: btoa(s) }
  }, b64)
  return { w: r.w, h: r.h, px: Buffer.from(r.b64, 'base64') }
}

/** Couverture moyenne d'un carré 3×3 centré sur (x, y), papier = 0, encre = 1. */
function couverture(img, x, y, papier, dRef, ox = 0, oy = 0) {
  let s = 0
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const i = ((y - oy + dy) * img.w + (x - ox + dx)) * 4
    s += Math.min(1, Math.max(...[0, 1, 2].map((k) => Math.abs(img.px[i + k] - papier[k]))) / dRef)
  }
  return s / 9
}

/** Le bord haut et le bord bas de l'encre dans la colonne x (seuil 0,5), à ×1. */
function bords(img, x, y0, papier, dRef) {
  let haut = -1
  let bas = -1
  for (let y = y0 - 40; y <= y0 + 40; y++) {
    const i = (y * img.w + x) * 4
    const c = Math.max(...[0, 1, 2].map((k) => Math.abs(img.px[i + k] - papier[k]))) / dRef
    if (c > 0.5) {
      if (haut < 0) haut = y
      bas = y
    }
  }
  return { haut, bas }
}

async function zoomer(page, x, y, z) {
  await page.evaluate(([px, py, zz]) => {
    const c = window.__encre.camera
    c.zoomAtDirect(px, py, zz / c.tzoom)
  }, [x, y, z])
  await dodo(page, 500)
}

/** `aChamp` du morceau à la vue courante (cf. `main.ts` : écart max de l'origine au
 * centre de vue, dans le nœud du morceau, × zoom du nœud). */
const aDe = (page, id) => page.evaluate((i) => {
  const E = window.__encre
  const s = E.strokes[i]
  const c = E.camera
  if (!c.poserVue(s.nd ?? 0)) return null
  return Math.max(Math.abs(s.originX - c.vueX), Math.abs(s.originY - c.vueY)) * c.vueZoom
}, id)

/** Une scène : trait, lasso en biais, ⇧↓, Échap. Rend les deux morceaux. */
async function scene(page, cdp, j, nom) {
  const n0 = await page.evaluate(() => window.__encre.strokes.length)
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 32)
  await geste(cdp, segment(300, 300, 950, 300, 40, 0.6), { type: 'pen' })
  await dodo(page, 500)
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  await geste(cdp, contour([...L, L[0]], 12), { type: 'pen' })
  await frame(page, 3)
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  for (let i = 0; i < DY / 10; i++) await page.keyboard.press('Shift+ArrowDown')
  await frame(page, 3)
  for (let i = 0; i < 3; i++) {
    if ((await page.evaluate(() => (window.__encre.selectionIds?.() ?? []).length)) === 0) break
    await page.keyboard.press('Escape')
    await frame(page, 2)
  }
  await dodo(page, 900)
  const m = await page.evaluate((n) => window.__encre.strokes.slice(n)
    .filter((s) => !s.deleted && s.forme === undefined && s.region !== undefined)
    .map((s) => ({ id: s.id, dedans: s.region.dedans, nd: s.nd ?? 0 })), n0)
  const dehors = m.find((s) => !s.dedans)
  const dedans = m.find((s) => s.dedans)
  j.cas(`(P) ${nom} · le lasso en biais coupe le trait PAR RÉGION (geste réel)`, 'un dehors et un dedans à région', JSON.stringify(m),
    m.length === 2 && dehors !== undefined && dedans !== undefined)
  return { dehors, dedans }
}

/** Les sondes, mesurées sur l'écran à ×1 : bord, cœur, coupe (encre) et papier. */
function sondes(ref, papier, dRef) {
  // dehors : le bout gauche (x 300 → 330), sur la ligne y = 300 ; dedans : descendu de
  // 40 px, sa ligne de coupe à x ≈ 330,5 sur y = 340.
  const out = []
  const bD = bords(ref, 316, 300, papier, dRef)
  const bI = bords(ref, 338, 340, papier, dRef)
  out.push({ nom: 'dehors · BORD', piece: 'dehors', x: 316, y: bD.haut + 2, encre: true })
  out.push({ nom: 'dehors · CŒUR', piece: 'dehors', x: 316, y: Math.round((bD.haut + bD.bas) / 2), encre: true })
  out.push({ nom: 'dehors · COUPE', piece: 'dehors', x: 327, y: 300, encre: true })
  out.push({ nom: 'dehors · PAPIER au-dessus du bord', piece: 'dehors', x: 316, y: bD.haut - 3, encre: false })
  out.push({ nom: 'dedans · BORD', piece: 'dedans', x: 338, y: bI.haut + 2, encre: true })
  out.push({ nom: 'dedans · CŒUR', piece: 'dedans', x: 338, y: Math.round((bI.haut + bI.bas) / 2), encre: true })
  out.push({ nom: 'dedans · COUPE', piece: 'dedans', x: 334, y: 340, encre: true })
  out.push({ nom: 'dedans · PAPIER au-dessus du bord', piece: 'dedans', x: 338, y: bI.haut - 3, encre: false })
  return { out, bD, bI }
}

/** Une série de zooms ancrée sur une sonde, puis le retour à ×1 comparé à `ref`. */
async function serie(j, page, nom, sd, ids, zooms, base, papier, dRef, ref, o = {}) {
  for (const z of zooms) {
    await zoomer(page, sd.x, sd.y, base * z)
    const a = await aDe(page, ids[sd.piece])
    const img = await capture(page, { x: sd.x - 2, y: sd.y - 2, width: 5, height: 5 })
    const c = couverture(img, sd.x, sd.y, papier, dRef, sd.x - 2, sd.y - 2)
    const juste = sd.encre ? c >= 0.9 : c <= 0.1
    const libelle = `${nom} · ${sd.nom} · ×${z}`
    const obtenu = `couverture ${c.toFixed(3)} · A = ${a === null ? '?' : Math.round(a)}`
    if (a === null || a > A_MAX) j.cas(`${libelle} — AU-DELÀ du seuil de la loupe (information, sans verdict)`, sd.encre ? 'encre ≥ 0,9' : 'papier ≤ 0,1', `${obtenu} · ${juste ? 'juste' : 'FAUX'}`, true)
    else if (o.cp && z >= 50 && sd.nom.includes('BORD')) j.cas(`CP · ${libelle} — ancienne marge`, 'encre ≥ 0,9', obtenu, juste, { contrePreuve: true })
    else if (!o.cp) j.cas(libelle, sd.encre ? 'encre ≥ 0,9' : 'papier ≤ 0,1', obtenu, juste)
  }
  await zoomer(page, sd.x, sd.y, base)
  if (o.cp) return
  const apres = await capture(page)
  let diff = 0
  for (let y = 70; y < H - 10; y++) for (let x = 70; x < W - 10; x++) {
    const i = (y * W + x) * 4
    if (Math.max(Math.abs(apres.px[i] - ref.px[i]), Math.abs(apres.px[i + 1] - ref.px[i + 1]), Math.abs(apres.px[i + 2] - ref.px[i + 2])) > 40) diff++
  }
  if (diff > 0 && process.env.CZ_PNG) {
    const { writeFileSync } = await import('node:fs')
    const b64 = (await page.screenshot()).toString('base64')
    writeFileSync(`${process.env.CZ_PNG}/${nom}-${sd.nom.replace(/[^\w]/g, '_')}-retour.png`, Buffer.from(b64, 'base64'))
    j.cas('(info) pose au retour', '—', JSON.stringify(await page.evaluate(() => { const c = window.__encre.camera; return { node: c.node, zoom: c.zoom, tzoom: c.tzoom, x: c.x, y: c.y } })), true)
  }
  j.cas(`${nom} · ${sd.nom} · retour à ×1 : l’écran d’avant le zoom`, '0 pixel à plus de 40 d’écart', `${diff} px`, diff === 0)
}

await jouer('banc:coupe-zoom — un morceau de coupe exacte reste à l’écran quand on zoome dans sa largeur', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=1&coupe=exacte', w: W, h: H })
  try {
    await frame(page, 6)
    await page.evaluate(() => window.__encre.teleporter(0, 90000, 90000, 1))
    await dodo(page, 400)
    const papier = await page.evaluate(() => { const v = parseInt(window.__encre.stack.background.color.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255] })

    // ═══ RACINE ═══
    const { dehors, dedans } = await scene(page, cdp, j, 'racine')
    const encre = await page.evaluate((i) => { const v = parseInt(window.__encre.strokes[i].color.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255] }, dehors.id)
    const dRef = Math.max(...[0, 1, 2].map((k) => Math.abs(encre[k] - papier[k])))
    const ref = await capture(page)
    const { out, bD, bI } = sondes(ref, papier, dRef)
    j.cas('(P) racine · les épaisseurs se lisent à ×1 (bords mesurés à l’écran)', 'dehors et dedans : bord haut < bord bas, ≥ 10 px',
      JSON.stringify({ dehors: bD, dedans: bI }), bD.haut > 0 && bD.bas - bD.haut >= 10 && bI.haut > 0 && bI.bas - bI.haut >= 10)
    const ids = { dehors: dehors.id, dedans: dedans.id }
    for (const sd of out) {
      // La sonde se lit d'abord à ×1 : la prémisse de chaque série.
      const img = await capture(page, { x: sd.x - 2, y: sd.y - 2, width: 5, height: 5 })
      const c = couverture(img, sd.x, sd.y, papier, dRef, sd.x - 2, sd.y - 2)
      j.cas(`(P) racine · ${sd.nom} · ×1`, sd.encre ? 'encre ≥ 0,9' : 'papier ≤ 0,1', `couverture ${c.toFixed(3)}`, sd.encre ? c >= 0.9 : c <= 0.1)
      await serie(j, page, 'racine', sd, ids, ZOOMS, 1, papier, dRef, ref)
    }
    // CONTRE-PREUVE : l'ancienne marge — les sondes de BORD tombent à ×50 et au-delà.
    await page.evaluate(() => window.__encre.regionsMontageSabotage?.(true))
    try {
      for (const sd of out.filter((x) => x.nom.includes('BORD'))) await serie(j, page, 'racine', sd, ids, [50, 500], 1, papier, dRef, ref, { cp: true })
    } finally {
      await page.evaluate(() => window.__encre.regionsMontageSabotage?.(false))
      await dodo(page, 400)
    }

    // ═══ ÉTAGE PROFOND (×10¹², nd ≥ 1) ═══
    await page.evaluate(() => {
      const c = window.__encre.camera
      c.panDirect(4000, 0)
      c.zoomAtDirect(640, 400, 1e12 / c.tzoom)
    })
    await dodo(page, 600)
    const p = await scene(page, cdp, j, 'profond')
    const nds = [p.dehors?.nd, p.dedans?.nd]
    j.cas('(P) profond · les deux morceaux vivent dans un nœud (nd ≥ 1)', 'nd ≥ 1', JSON.stringify(nds), nds.every((x) => x >= 1))
    const refP = await capture(page)
    if (process.env.CZ_PNG) {
      const { writeFileSync } = await import('node:fs')
      writeFileSync(`${process.env.CZ_PNG}/profond-ref.png`, await page.screenshot())
      j.cas('(info) profond · pose de référence', '—', JSON.stringify(await page.evaluate(() => { const c = window.__encre.camera; return { node: c.node, zoom: c.zoom, tzoom: c.tzoom, x: c.x, y: c.y } })), true)
    }
    const sp = sondes(refP, papier, dRef)
    j.cas('(P) profond · les épaisseurs se lisent', 'bords mesurés', JSON.stringify({ dehors: sp.bD, dedans: sp.bI }),
      sp.bD.haut > 0 && sp.bD.bas - sp.bD.haut >= 10 && sp.bI.haut > 0 && sp.bI.bas - sp.bI.haut >= 10)
    const idsP = { dehors: p.dehors.id, dedans: p.dedans.id }
    // La base est le zoom LU à la référence (un seul `zoomAtDirect` vers 10¹² peut
    // s'arrêter plus haut : relevé à 10¹¹) — jamais le zoom demandé.
    const zP = await page.evaluate(() => window.__encre.camera.tzoom)
    j.cas('(P) profond · zoom de référence (lu)', '≥ 10⁹', zP, zP >= 1e9)
    for (const sd of sp.out.filter((x) => x.encre)) await serie(j, page, 'profond', sd, idsP, [50, 500], zP, papier, dRef, refP)

    j.cas('aucune erreur de page', '0 pageerror', erreurs.length, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
