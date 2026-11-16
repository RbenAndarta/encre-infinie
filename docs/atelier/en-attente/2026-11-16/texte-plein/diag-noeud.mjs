/**
 * BANC DU REJEU AUX CHAMPS DE NŒUD (A116-0).
 *
 * LE SUSPECT : `rejeuMonter` range chaque trait dans `stack.fieldFor(s.layerId,
 * s.nd)`, mais `stack.rejeuDebut` ne troque que le champ RACINE de chaque calque
 * contre un champ neuf ; les champs de NŒUD (`chunksParNoeud`) sont seulement
 * ÉTEINTS. Un trait tracé au-delà de la bascule de nœud (nd ≠ 0) serait donc
 * remonté dans le champ de nœud VIVANT, caché — absent de la vidéo — et, sans garde
 * `has()`, inséré une SECONDE fois dans ce champ, qui revient après le rejeu.
 *
 * TROIS QUESTIONS, sur un document VIDE (aucun semis : l'étendue du rejeu est
 * celle des deux traits du nœud, sinon ils y seraient sous-pixel) où l'on trace,
 * au nœud 1, un pinceau OPAQUE et un surligneur TRANSLUCIDE qui le croise :
 *  (a) PRÉSENCE DANS LA VIDÉO — l'image que le rejeu capture (lue par
 *      `gl.readPixels` dans le ticker, APRÈS le rendu, comme la capture du rejeu)
 *      pendant la queue : encre sombre ET orange comptées ;
 *  (b) LA TOILE AVANT / APRÈS le rejeu, au pixel (croisement, pinceau seul,
 *      surligneur seul) — un doublon translucide se verrait au surligneur ;
 *  (c) LE CHAMP DE NŒUD VIVANT : nombre de créneaux (`slots`) avant / après, et
 *      l'entrée de chaque trait.
 * TÉMOIN DE L'INSTRUMENT : la même scène tracée à la RACINE (nd 0), où le rejeu
 * marche — (a) doit y compter l'encre, sinon (a) ne prouve rien.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT node bancs/banc-rejeu-noeuds.mjs
 */

import { frame, geste, jouer, ouvrir, segment } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/texte-plein/bancs/harnais.mjs'
import { choisirOutil, reglerTaille } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/texte-plein/bancs/pilote.mjs'

const XG = 640
const Y_AXE = 400

const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** Zoom ×`f` vers un point d'écran, puis attente de la bascule d'étage (cf. `banc:ordre-champs`). */
async function zoomer(page, x, y, f) {
  await page.evaluate(([a, b, ff]) => {
    const c = window.__encre.camera
    c.stopGlide()
    c.zoomAtDirect(a, b, ff)
  }, [x, y, f])
  await dodo(page, 250)
  for (let i = 0; i < 30; i++) {
    const e = await page.evaluate(() => window.__encre.etageCam())
    if (e.zoomLocal < 2 ** 32 && e.zoomLocal >= 2 ** -4) break
    await frame(page, 4)
  }
}

/** L'outil, lissage nul (les points rangés sont les points envoyés — cf. `banc:ordre-champs`). */
async function outil(page, nom) {
  await choisirOutil(page, nom)
  const lu = await page.evaluate(() => {
    const T = window.__encre.tools
    T.setFacet('streamline', 0)
    return T.brushParams().streamline
  })
  if (lu !== 0) throw new Error(`lissage de « ${nom} » : ${lu} au lieu de 0`)
}

async function touche(page, k) {
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}

/** Couleur moyenne [r, g, b] d'un carré d'écran 8 × 8. */
async function couleur(page, x, y) {
  const buf = await page.screenshot({ type: 'png', clip: { x, y, width: 8, height: 8 } })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    const m = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) m[c] += d[i + c]
    return m.map((v) => Math.round(v / (d.length / 4)))
  }, buf.toString('base64'))
}
const ecart = (u, v) => Math.max(...u.map((x, c) => Math.abs(x - v[c])))

/** Le champ du nœud `nd` du calque actif, tel qu'il VIT (jamais créé ici). */
const lireChamp = (page, nd) => page.evaluate((n) => {
  const X = window.__encre
  const f = X.stack.champExistant(X.layers.activeId, n)
  if (f === null) return null
  let slots = 0
  let indices = 0
  for (const l of f.entries.values()) for (const e of l) if (!e.dead) { slots += e.slots.size; indices += e.chunk.usedIdx }
  const v = X.strokes.filter((s) => !s.deleted && !s.erase)
  return { slots, indices, entrees: v.map((s) => (f.byStroke.get(s.id) ? 1 : 0)) }
}, nd)

/**
 * La scène : document vide, caméra à l'origine, ×1 ; `profond` → ×5·10⁹ (nœud 1).
 * Un pinceau sombre horizontal, puis un surligneur orange vertical qui le croise.
 */
async function scene(page, cdp, profond) {
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.stopGlide()
    c.zoomAtDirect(640, 400, 1 / c.tzoom)
    c.x = 0
    c.y = 0
    c.tx = 0
    c.ty = 0
  })
  await dodo(page, 250)
  if (profond) {
    for (let k = 0; k < 4; k++) await zoomer(page, XG, Y_AXE, 100)
    await zoomer(page, XG, Y_AXE, 50)
  }
  await outil(page, 'pinceau')
  await touche(page, '1')
  await reglerTaille(page, 30)
  await geste(cdp, segment(200, Y_AXE, 1100, Y_AXE, 45, 0.9), { type: 'pen' })
  await dodo(page, 300)
  await outil(page, 'surligneur')
  await touche(page, '5')
  await reglerTaille(page, 30)
  await geste(cdp, segment(XG, 150, XG, 650, 30, 0.9), { type: 'pen' })
  await dodo(page, 600)
  return page.evaluate(() => {
    const X = window.__encre
    return {
      node: X.etageCam().node,
      traits: X.strokes.filter((s) => !s.deleted && !s.erase).map((s) => ({ nd: s.nd ?? 0, alpha: s.alpha })),
    }
  })
}

/** Les trois sondes de la toile : croisement, pinceau seul, surligneur seul. */
const sondes = async (page) => [await couleur(page, XG - 4, Y_AXE - 4), await couleur(page, 1000, Y_AXE - 4), await couleur(page, XG - 4, 250)]

/**
 * LE REJEU, et ce qu'il CAPTURE : un relevé `gl.readPixels` posé dans le ticker
 * après le rendu (priorité sous `UTILITY`), relu pendant la QUEUE (tout est
 * remonté, l'image finale est tenue). Compte des pixels d'encre sombre et des
 * pixels orange.
 */
async function rejouer(page) {
  await page.evaluate(() => {
    const X = window.__encre
    const gl = X.app.renderer.gl
    X.__releveRejeu = null
    const releve = () => {
      const p = X.rejeuProgres()
      if (p === null || !p.actif || p.traits < p.total) return
      const w = gl.drawingBufferWidth
      const h = gl.drawingBufferHeight
      const px = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
      let sombre = 0
      let orange = 0
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i], g = px[i + 1], b = px[i + 2]
        if (r < 90 && g < 90 && b < 90) sombre++
        else if (r > 180 && r - b > 60 && g > 110) orange++
      }
      X.__releveRejeu = { sombre, orange, w, h }
      X.app.ticker.remove(releve)
    }
    X.app.ticker.add(releve, undefined, -100)
  })
  const dem = await page.evaluate(() => window.__encre.rejouer(2, false))
  let bilan = null
  for (let i = 0; i < 120 && bilan === null; i++) {
    await dodo(page, 250)
    bilan = await page.evaluate(() => {
      const b = window.__encre.rejeuBilan()
      return b === null ? null : { ok: b.ok, images: b.images, traits: b.traits, refus: b.refus ?? null }
    })
  }
  await dodo(page, 400)
  const releve = await page.evaluate(() => window.__encre.__releveRejeu)
  return { demarre: dem?.ok ?? dem, bilan, releve }
}


const { page, cdp, fermer } = await ouvrir({ query: '' })
try {
  await scene(page, cdp, true)
  const info0 = await page.evaluate(() => { const X = window.__encre; return { strokes: X.strokes.map((s) => ({ nd: s.nd, wx: [s.wx0, s.wy0, s.wx1, s.wy1], ox: s.originX, dz: s.drawZoom })), cam: X.etageCam() } })
  console.log(JSON.stringify(info0))
  await page.evaluate(() => window.__encre.rejouer(3, false))
  await dodo(page, 3500)
  // Cadrage CORRIGÉ à la main : l'étendue des traits du nœud 1 ramenée en unités de racine.
  await page.evaluate(() => {
    const X = window.__encre, c = X.camera
    const n = c.table.get(1)
    const k = 2 ** -32
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const s of X.strokes) { x0 = Math.min(x0, n.ox + s.wx0 * k); x1 = Math.max(x1, n.ox + s.wx1 * k); y0 = Math.min(y0, n.oy + s.wy0 * k); y1 = Math.max(y1, n.oy + s.wy1 * k) }
    c.fitTo(x0, y0, x1, y1, 40); c.x = c.tx; c.y = c.ty; c.zoom = c.tzoom
    X.__cadre = [x0, y0, x1, y1, c.node, c.zoom]
  })
  await dodo(page, 300)
  const info = await page.evaluate(() => {
    const X = window.__encre
    const sc = X.stack.byId.get(X.layers.activeId)
    const c = X.camera
    const champs = [...sc.chunksParNoeud].map(([nd, f]) => {
      let n = 0; for (const l of f.entries.values()) for (const e of l) n += e.slots.size
      return { nd, slots: n, vis: f.layer.visible, parent: !!f.layer.parent }
    })
    let nr = 0; for (const l of sc.chunks.entries.values()) for (const e of l) nr += e.slots.size
    return { cadre: X.__cadre, prog: X.rejeuProgres(), cam: { node: c.node, x: c.x, y: c.y, zoom: c.zoom }, champs, racineSlots: nr }
  })
  console.log(JSON.stringify(info))
  await page.screenshot({ path: '/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-Encre-infinie/2d7e4223-2943-4fba-8bbb-09992b62e570/scratchpad/texte-plein/a116/diag/queue.png' })
} finally { await fermer() }
