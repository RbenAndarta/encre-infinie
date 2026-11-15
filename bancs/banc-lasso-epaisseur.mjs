/**
 * BANC DU LASSO DANS L'ÉPAISSEUR — un lasso (ou un rectangle) posé EN PLEINE ENCRE, sans
 * croiser la ligne centrale du trait ni entourer un de ses points, prend l'encre qu'il
 * entoure : « la sélection, grande ou petite, sélectionne tout sans distinction » (Reda).
 *
 * Né du signalement de Reda du 15/11 : zoomé à ×2 500 dans un trait large, un grand lasso
 * prenait, un petit ne prenait RIEN. Le lasso ne lisait l'encre qu'à ses points (sections
 * transverses AUX points) et à sa ligne centrale ; entre deux sections, rien. Le juge lit
 * maintenant le BORD du lasso dans l'encre (passe 3 de `jugerCorps`), et la porte « hors
 * de portée » raisonne sur la boîte de l'encre, pas sur ses points.
 *
 *  A. ×1, trait large : petit rectangle dans l'épaisseur, sous la ligne centrale — pris
 *     au pixel (teinte dedans, rien dehors), puis déplacé : un trou à sa place ;
 *  B. le même en MAIN LEVÉE (petite patate) ;
 *  C. ×2 500, la vue ENTIÈRE dans l'encre (le cas de Reda) : petit rectangle — pris ;
 *  D. trait à points ÉLOIGNÉS (300 px) : rectangle dans l'épaisseur, loin de tout point ;
 *  E. un MORCEAU déjà coupé : petit rectangle dans son épaisseur — pris ;
 *  N. non-régression : rectangle à 3 px du trait, sans le toucher — rien n'est pris ;
 *     rectangle qui entoure tout le trait — pris entier.
 *  CP. `regionsSabotage({ sansBordLasso })` : C doit retomber à « rien n'est pris ».
 *
 * Mesure au pixel sur la capture, headless.
 *
 *     ENCRE_URL=http://localhost:4295 node bancs/banc-lasso-epaisseur.mjs
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, reglerTaille } from './pilote.mjs'

const W = 1280
const H = 800
const DPR = 2
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
/** Le glisser d'un coin à l'autre (Rectangle), densifié : deux points seuls seraient un tap. */
const glisse = (x0, y0, x1, y1) => segment(x0, y0, x1, y1, 14, 0.5)

/** Compte, dans une boîte (px CSS), l'encre NOIRE, la TEINTE de sélection et le reste. */
async function lire(page, x0, y0, x1, y1) {
  const png = await page.screenshot()
  return page.evaluate(async ({ b64, x0, y0, x1, y1, dpr }) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const bmp = await createImageBitmap(new Blob([bin], { type: 'image/png' }))
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    const x = c.getContext('2d')
    x.drawImage(bmp, 0, 0)
    const w = Math.max(1, Math.round((x1 - x0) * dpr))
    const h = Math.max(1, Math.round((y1 - y0) * dpr))
    const d = x.getImageData(Math.round(x0 * dpr), Math.round(y0 * dpr), w, h).data
    let noir = 0, teinte = 0
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2]
      if (r < 60 && g < 60 && b < 60) noir++
      else if (r > 55 && r < 95 && g > 125 && g < 165 && b > 160 && b < 195) teinte++
    }
    return { noir, teinte, total: w * h }
  }, { b64: png.toString('base64'), x0, y0, x1, y1, dpr: DPR })
}
/** L'étendue verticale de l'encre noire sur la colonne `x` (px CSS), autour de `y` —
 * une seule capture, lue par demi-pixel CSS. */
async function corps(page, x, y) {
  const png = await page.screenshot()
  return page.evaluate(async ({ b64, x, y, dpr }) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const bmp = await createImageBitmap(new Blob([bin], { type: 'image/png' }))
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    const g = c.getContext('2d')
    g.drawImage(bmp, 0, 0)
    const y0 = (y - 80) * dpr
    const d = g.getImageData(x * dpr, y0, 1, 160 * dpr).data
    const noir = (k) => d[k * 4] < 60 && d[k * 4 + 1] < 60 && d[k * 4 + 2] < 60
    let h = 80 * dpr
    let b = 80 * dpr
    if (!noir(h)) return { haut: y, bas: y }
    while (h > 0 && noir(h - 1)) h--
    while (b < 160 * dpr - 1 && noir(b + 1)) b++
    return { haut: Math.ceil((y0 + h) / dpr), bas: Math.floor((y0 + b + 1) / dpr) }
  }, { b64: png.toString('base64'), x, y, dpr: DPR })
}
/** La zone de dessin, hors barres et hors panneau de sélection. */
const VUE = [120, 100, 1260, 590]

async function outilSelection(page, mode) {
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, mode)
  await frame(page, 3)
}
async function trait(page, cdp, x, pts = segment(300, 300, 900, 300, 80, 0.7)) {
  await page.evaluate((x) => window.__encre.teleporter(0, x, 90000, 1), x)
  await frame(page, 6)
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 30)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 6)
}
const poser = async (page, cdp, pts) => {
  await geste(cdp, pts, { type: 'pen' })
  await dodo(350)
  await frame(page, 6)
}
const lacher = async (page) => {
  await page.keyboard.press('Escape')
  await dodo(250)
  await frame(page, 6)
}

/** Le verdict d'un lasso rectangulaire [x0,x1]×[y0,y1] posé dans l'encre : la teinte
 * remplit le rectangle (érodé de 2 px), rien de noir dedans, aucune teinte dans la vue
 * hors du rectangle (dilaté de 3 px). */
async function prisAuPixel(page, x0, y0, x1, y1) {
  const dedans = await lire(page, x0 + 2, y0 + 2, x1 - 2, y1 - 2)
  const vue = await lire(page, ...VUE)
  const autour = await lire(page, x0 - 3, y0 - 3, x1 + 3, y1 + 3)
  return {
    dedans,
    teinteDehors: vue.teinte - autour.teinte,
    ok: dedans.teinte >= dedans.total * 0.97 && dedans.noir === 0 && vue.teinte - autour.teinte <= 4,
  }
}

await jouer('LASSO DANS L’ÉPAISSEUR — grande ou petite, la sélection prend ce qu’elle entoure', async (j) => {
  const s = await ouvrir({ w: W, h: H, query: '?seed=1&coupe=exacte', dpr: DPR })
  const { page, cdp } = s
  try {
    await frame(page, 6)

    // ——— A. ×1 : petit rectangle dans l'épaisseur ———
    await trait(page, cdp, 90000)
    const c = await corps(page, 600, 300)
    const milieu = (c.haut + c.bas) / 2
    j.cas('A. prémisse : le trait est large (≥ 16 px) et sa ligne centrale est connue', '≥ 16 px', c, c.bas - c.haut >= 16)
    // sous la ligne centrale : de milieu + 2 à bas − 2
    const ay0 = Math.round(milieu + 2)
    const ay1 = c.bas - 2
    await outilSelection(page, 'rect')
    await poser(page, cdp, glisse(560, ay0, 640, ay1))
    const a = await prisAuPixel(page, 560, ay0, 640, ay1)
    j.cas('A. ×1, rectangle dans l’épaisseur (sans croiser la ligne centrale) : pris au pixel', 'teinte ≥ 97 %, 0 noir dedans, 0 teinte dehors', a, a.ok)
    for (let i = 0; i < 12; i++) await page.keyboard.press('Shift+ArrowDown')
    await lacher(page)
    const trou = await lire(page, 562, ay0 + 2, 638, ay1 - 2)
    const parti = await lire(page, 562, ay0 + 122, 638, ay1 + 118)
    j.cas('A. … déplacé de 120 px : un trou à sa place, l’encre arrivée', '0 noir à la place · noir ≥ 90 % à l’arrivée', { trou: trou.noir, arrive: parti.noir, total: parti.total }, trou.noir === 0 && parti.noir >= parti.total * 0.9)

    // ——— B. main levée ———
    await trait(page, cdp, 96000)
    await outilSelection(page, 'lasso')
    const my = (ay0 + ay1) / 2
    const ry = (ay1 - ay0) / 2
    const patate = []
    for (let k = 0; k <= 40; k++) { const t = (k / 40) * 2 * Math.PI; patate.push([700 + 30 * Math.cos(t), my + ry * Math.sin(t), 0.5]) }
    await poser(page, cdp, patate)
    const b = await lire(page, 685, my - 1, 715, my + 1)
    const bVue = await lire(page, ...VUE)
    j.cas('B. ×1, main levée dans l’épaisseur : l’encre du cœur de la patate est prise', 'teinte ≥ 97 % au cœur, teinte de la vue ≤ aire de la patate', { coeur: b, vue: bVue.teinte },
      b.teinte >= b.total * 0.97 && bVue.teinte <= Math.PI * 30 * ry * DPR * DPR * 1.1)
    await lacher(page)

    // ——— C. ×2 500, la vue entière dans l'encre (le cas de Reda) ———
    // La vue reste à moins de 40 px de dessin de l'ORIGINE du trait : au-delà, le trait
    // passe sous loupe et la coupe exacte est refusée (zoom profond, dette f64 — A110).
    await trait(page, cdp, 99000)
    const c2 = await corps(page, 322, 300)
    const m2 = (c2.haut + c2.bas) / 2
    j.cas('C. prémisse : à 22 px de son départ le trait est large (≥ 12 px)', '≥ 12 px', c2, c2.bas - c2.haut >= 12)
    const xm = 99000 - W / 2 + 322
    const ym = 90000 - H / 2 + m2 + (c2.bas - m2) / 2
    await page.evaluate(({ x, y }) => window.__encre.teleporter(0, x, y, 2500), { x: xm, y: ym })
    await dodo(400)
    await frame(page, 10)
    const plein = await lire(page, ...VUE)
    j.cas('C. prémisse : à ×2 500 la vue est ENTIÈREMENT dans l’encre', '≥ 99 % de noir', plein, plein.noir >= plein.total * 0.99)
    // CONTRE-PREUVE d'abord : sans la lecture du bord du lasso dans l'encre, rien n'est pris.
    await page.evaluate(() => window.__encre.regionsSabotage({ sansBordLasso: true }))
    try {
      await outilSelection(page, 'rect')
      await poser(page, cdp, glisse(500, 250, 640, 380))
      const cp = await prisAuPixel(page, 500, 250, 640, 380)
      j.cas('CP. sans la lecture du bord du lasso dans l’encre : le petit rectangle est pris', 'teinte ≥ 97 %', cp, cp.ok, { contrePreuve: true })
      await lacher(page)
    } finally {
      await page.evaluate(() => window.__encre.regionsSabotage({}))
    }
    await outilSelection(page, 'rect')
    await poser(page, cdp, glisse(500, 250, 640, 380))
    const cc = await prisAuPixel(page, 500, 250, 640, 380)
    j.cas('C. ×2 500, petit rectangle en pleine encre : pris au pixel', 'teinte ≥ 97 %, 0 noir dedans, 0 teinte dehors', cc, cc.ok)
    await lacher(page)
    await outilSelection(page, 'lasso')
    const patateC = []
    for (let k = 0; k <= 40; k++) { const t = (k / 40) * 2 * Math.PI; patateC.push([800 + 40 * Math.cos(t), 320 + 50 * Math.sin(t), 0.5]) }
    await poser(page, cdp, patateC)
    const cl = await lire(page, 780, 290, 820, 350)
    const clVue = await lire(page, ...VUE)
    j.cas('C. ×2 500, petite patate à main levée en pleine encre : prise', 'teinte ≥ 97 % au cœur, teinte de la vue ≤ aire de la patate', { coeur: cl, vue: clVue.teinte },
      cl.teinte >= cl.total * 0.97 && clVue.teinte <= Math.PI * 40 * 50 * DPR * DPR * 1.1)
    await lacher(page)

    // ——— D. ligne à deux points éloignés ———
    await trait(page, cdp, 102000, [[300, 300, 1], [600, 300, 1], [900, 300, 1]])
    const d0 = await corps(page, 450, 300)
    const dm = (d0.haut + d0.bas) / 2
    j.cas('D. prémisse : la ligne à trois points éloignés est large (≥ 12 px)', '≥ 12 px', d0, d0.bas - d0.haut >= 12)
    const dy0 = Math.round(dm + 2)
    const dy1 = d0.bas - 2
    await outilSelection(page, 'rect')
    await poser(page, cdp, glisse(420, dy0, 480, dy1))
    const d = await prisAuPixel(page, 420, dy0, 480, dy1)
    j.cas('D. points éloignés (300 px) : rectangle dans l’épaisseur, à 120 px de tout point — pris au pixel', 'teinte ≥ 97 %, 0 noir dedans, 0 teinte dehors', d, d.ok)
    await lacher(page)

    // ——— E. un morceau déjà coupé ———
    await trait(page, cdp, 105000)
    await outilSelection(page, 'rect')
    await poser(page, cdp, glisse(240, 240, 500, 360))
    for (let i = 0; i < 12; i++) await page.keyboard.press('Shift+ArrowDown')
    await lacher(page)
    const rE = await page.evaluate(() => window.__encre.regions().vivants)
    j.cas('E. prémisse : le trait est coupé en morceaux à région', '≥ 2 vivants', rE, rE >= 2)
    await outilSelection(page, 'rect')
    await poser(page, cdp, glisse(660, ay0, 740, ay1))
    const e = await prisAuPixel(page, 660, ay0, 740, ay1)
    j.cas('E. morceau déjà coupé : rectangle dans son épaisseur — pris au pixel', 'teinte ≥ 97 %, 0 noir dedans, 0 teinte dehors', e, e.ok)
    await lacher(page)

    // ——— N. non-régression ———
    await trait(page, cdp, 108000)
    const n0 = await corps(page, 600, 300)
    await outilSelection(page, 'rect')
    await poser(page, cdp, glisse(560, n0.bas + 3, 640, n0.bas + 40))
    const nVue = await lire(page, ...VUE)
    j.cas('N. rectangle à 3 px du trait, sans le toucher : rien n’est pris', '0 teinte', nVue.teinte, nVue.teinte === 0)
    await lacher(page)
    const avant = await lire(page, ...VUE)
    await outilSelection(page, 'rect')
    await poser(page, cdp, glisse(220, 220, 980, 380))
    const tout = await lire(page, ...VUE)
    j.cas('N. rectangle qui entoure tout le trait : pris ENTIER', `teinte ≈ ${avant.noir} px (± 2 %), 0 noir`, tout, tout.noir === 0 && Math.abs(tout.teinte - avant.noir) <= avant.noir * 0.02)
    await lacher(page)
  } finally {
    await s.fermer()
  }
})
