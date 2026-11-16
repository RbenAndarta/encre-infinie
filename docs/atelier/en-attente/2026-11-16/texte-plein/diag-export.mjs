/**
 * BANC DE L'ÉTENDUE DU DESSIN EN ZOOM PROFOND (A116-0b).
 *
 * LE DÉFAUT : `bboxEncreVisible` unissait les bornes `wx0…wy1` de tous les traits
 * telles quelles, alors qu'elles sont dans les unités de LEUR nœud (leçon n°50).
 * Un dessin fait au fond (nœud ≠ 0) était cadré à côté par ses TROIS lecteurs :
 *  - le REJEU vidéo (`etendue`) — une vidéo vide ;
 *  - la touche F (« Ajuster à l'écran ») — un cadrage dans le vide ;
 *  - l'EXPORT « tout le dessin » (`rectangleCadre('tout')`) — une image vide.
 *
 * LA SCÈNE : un document VIDE (aucun semis), la caméra à l'origine, plongée de
 * `étage` × (×5·10⁹) — un nœud par plongée —, puis un pinceau sombre et un
 * surligneur orange qui le croisent. Une scène MIXTE (un trait à la racine, un
 * au nœud 1) garde la non-régression du cas courant.
 *
 * LES TROIS MESURES, lues sur ce qui sort (jamais sur une structure) — pixels
 * d'encre sombre (r, g, b < 90) et orange :
 *  - F : la caméra est d'abord éloignée (×10⁻³ : l'encre tombe sous le pixel),
 *    puis `f`, puis 2 s de glissement ; relevé `gl.readPixels` après le rendu ;
 *  - export « tout » : le PNG de l'exporteur (`exportPixel`) ;
 *  - rejeu : l'image capturée pendant la queue (`gl.readPixels` après le rendu).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT node bancs/banc-etendue-noeuds.mjs
 * (`ETENDUE_ETAGES=1,2,3` pour choisir les étages ; défaut 1,2,3.)
 */

import { frame, geste, jouer, ouvrir, segment } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/texte-plein/bancs/harnais.mjs'
import { choisirOutil, reglerTaille } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/texte-plein/bancs/pilote.mjs'

const XG = 640
const Y_AXE = 400
const ETAGES = (process.env.ETENDUE_ETAGES ?? '1,2,3').split(',').map(Number)

const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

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

/** Caméra à l'origine, ×1, puis `etages` plongées de ×5·10⁹ (une bascule chacune). */
async function plonger(page, etages) {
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
  for (let e = 0; e < etages; e++) {
    for (let k = 0; k < 4; k++) await zoomer(page, XG, Y_AXE, 100)
    await zoomer(page, XG, Y_AXE, 50)
  }
}

async function tracerCroix(page, cdp) {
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
}

/** Compte, dans un tampon RGBA, l'encre sombre et l'orange. */
const COMPTER = `(px) => {
  let sombre = 0, orange = 0
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2]
    if (r < 90 && g < 90 && b < 90) sombre++
    else if (r > 180 && r - b > 60 && g > 110) orange++
  }
  return { sombre, orange }
}`

/** Le canvas tel qu'il vient d'être rendu (`gl.readPixels` dans le ticker, après
 * le rendu) — `quand` : prédicat évalué à chaque frame (défaut : la prochaine). */
async function releverEcran(page, quand = null) {
  await page.evaluate(([compter, q]) => {
    const X = window.__encre
    const gl = X.app.renderer.gl
    const f = (0, eval)(compter)
    const pred = q === null ? () => true : (0, eval)(q)
    X.__releve = null
    const releve = () => {
      if (!pred(X)) return
      const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px)
      X.__releve = f(px)
      X.app.ticker.remove(releve)
    }
    X.app.ticker.add(releve, undefined, -100)
  }, [COMPTER, quand])
}
const lireReleve = (page) => page.evaluate(() => window.__encre.__releve)

async function mesurerF(page) {
  await zoomer(page, XG, Y_AXE, 1e-3)
  await releverEcran(page)
  await dodo(page, 200)
  const loin = await lireReleve(page)
  await touche(page, 'f')
  await dodo(page, 2000)
  await releverEcran(page)
  await dodo(page, 200)
  const apres = await lireReleve(page)
  const cam = await page.evaluate(() => window.__encre.etageCam())
  return { loin, apres, node: cam.node, zoomTotal: cam.zoomTotal }
}

async function mesurerExport(page) {
  return page.evaluate(async (compter) => {
    const E = window.__encre
    const b = await E.exporter({ cadre: 'tout', telecharger: false })
    if (!b.ok) return { refus: b.raison ?? b.erreur ?? 'refusé' }
    const t = E.exportTaille()
    const px = new Uint8Array(t.w * t.h * 4)
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) px.set(E.exportPixel(x, y), (y * t.w + x) * 4)
    return { w: t.w, h: t.h, ...(0, eval)(compter)(px) }
  }, COMPTER)
}

async function mesurerRejeu(page) {
  await releverEcran(page, `(X) => { const p = X.rejeuProgres(); return p !== null && p.actif && p.traits >= p.total }`)
  const dem = await page.evaluate(() => window.__encre.rejouer(2, false))
  let fini = false
  for (let i = 0; i < 120 && !fini; i++) {
    await dodo(page, 250)
    fini = await page.evaluate(() => window.__encre.rejeuProgres()?.actif === false)
  }
  await dodo(page, 300)
  return { demarre: dem?.ok ?? dem, image: await lireReleve(page) }
}

const present = (m) => m !== null && m !== undefined && m.sombre >= 200 && m.orange >= 200


const { page, cdp, fermer } = await ouvrir({ query: '' })
try {
  await plonger(page, 0)
  await tracerCroix(page, cdp)
  const ecran = async () => { const b = await page.screenshot({ clip: { x: 636, y: 240, width: 1, height: 1 } }); return page.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = 1; c.height = 1; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [...x.getImageData(0, 0, 1, 1).data] }, b.toString('base64')) }
  console.log('ecran 1 calque', JSON.stringify(await ecran()))
  console.log('export vue (1 calque)', JSON.stringify(await page.evaluate(async () => { const E = window.__encre; await E.exporter({ cadre: 'vue', telecharger: false }); return [E.exportPixel(636, 240), E.exportPixel(636, 396), E.exportPixel(1000, 396)] })))
  console.log('export png octets', JSON.stringify(await page.evaluate(async () => { const E = window.__encre; const r = await E.exporter({ cadre: 'vue', telecharger: false }); return Object.keys(r) })))
  await page.evaluate(() => window.encre.appeler('calques.creer', { nom: 'b' }))
  await dodo(page, 500)
  console.log('ecran 2 calques', JSON.stringify(await ecran()))
  const h = await page.evaluate(async () => { const E = window.__encre; await E.exporter({ cadre: 'vue', telecharger: false }); return E.exportPixel(636, 240) })
  console.log('export vue (2 calques)', JSON.stringify(h))
} finally { await fermer() }
