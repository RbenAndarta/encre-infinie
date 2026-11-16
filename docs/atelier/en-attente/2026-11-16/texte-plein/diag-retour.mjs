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
 * CONTRE-PREUVE : `__encre.etendueSabotage` (l'étendue forcée à la racine, le
 * palier d'avant) — aux étages ≥ 2, le rejeu (et F loin de l'origine) retombent.
 * ROUGE CONNU : l'export « tout » aux étages ≥ 2 (A116-0c, l'export dans un nœud).
 * Et après chaque rejeu, la vue doit être celle d'avant (pose LOCALE restaurée).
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

const api = (page, nom, e) => page.evaluate(([n, x]) => window.encre.appeler(n, x), [nom, e])

/**
 * Caméra à l'origine, ×1, puis `etages` plongées de ×5·10⁹ (une bascule chacune).
 * LA BUTÉE DU ZOOM (constat n°22) se règle sur l'encre la plus profonde du
 * document : sans encre à l'étage k, on ne descend pas au-delà de k + 1. Chaque
 * étage intermédiaire reçoit donc une « marche » — un court trait sur un calque
 * à part, MASQUÉ à la fin : `bboxEncreVisible` ne lit que les calques visibles,
 * le dessin cadré est donc bien « de l'encre seulement au fond ».
 */
async function plonger(page, cdp, etages, loin = 0) {
  await page.evaluate((L) => {
    const c = window.__encre.camera
    c.stopGlide()
    c.zoomAtDirect(640, 400, 1 / c.tzoom)
    c.x = L
    c.y = L
    c.tx = L
    c.ty = L
  }, loin)
  await dodo(page, 250)
  let marche = null
  for (let e = 0; e < etages; e++) {
    if (e >= 1) {
      if (marche === null) {
        const r = await api(page, 'calques.creer', { nom: 'marche' })
        if (!r.ok) throw new Error(`calque « marche » refusé : ${JSON.stringify(r)}`)
        marche = r.sortie.id
        await api(page, 'calques.modifier', { id: marche, actif: true })
      }
      await outil(page, 'pinceau')
      await touche(page, '1')
      await geste(cdp, segment(600, 650, 700, 650, 10, 0.9), { type: 'pen' })
      await dodo(page, 200)
    }
    for (let k = 0; k < 4; k++) await zoomer(page, XG, Y_AXE, 100)
    await zoomer(page, XG, Y_AXE, 50)
  }
  if (marche !== null) {
    await api(page, 'calques.modifier', { id: 0, actif: true })
    await api(page, 'calques.modifier', { id: marche, visible: false })
    await dodo(page, 200)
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
// « orange » = toute TEINTE ni papier ni sombre : le banc juge le CADRAGE, pas la
// fidélité de couleur (l'export d'un document à un calque rend le surligneur
// terne — défaut séparé, signalé à part).
const COMPTER = `(px) => {
  let sombre = 0, orange = 0
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2]
    if (r < 90 && g < 90 && b < 90) sombre++
    else if (Math.abs(r - 247) + Math.abs(g - 245) + Math.abs(b - 240) > 40) orange++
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
  const depart = await page.evaluate(() => window.__encre.camera.poseLocale())
  await touche(page, 'f')
  await dodo(page, 2000)
  await releverEcran(page)
  await dodo(page, 200)
  const apres = await lireReleve(page)
  const cam = await page.evaluate(() => window.__encre.etageCam())
  return { loin, apres, node: cam.node, zoomTotal: cam.zoomTotal, depart }
}
/** Re-taper F : le RETOUR à la vue d'où l'on venait (même nœud, même pose locale). */
async function mesurerRetourF(page, depart) {
  await touche(page, 'f')
  await dodo(page, 2000)
  const p = await page.evaluate(() => window.__encre.camera.poseLocale())
  const ok = p.nd === depart.nd && Math.abs(p.tz - depart.tz) <= 1e-9 * depart.tz &&
    Math.abs(p.tx - depart.tx) * depart.tz <= 0.1 && Math.abs(p.ty - depart.ty) * depart.tz <= 0.1
  return { depart: { nd: depart.nd, x: depart.tx, y: depart.ty, z: depart.tz }, arrivee: { nd: p.nd, x: p.tx, y: p.ty, z: p.tz }, ok }
}
/** F PENDANT un vol : un second F 120 ms après le premier — il n'est pas un
 * « retour » (le vol n'est pas arrivé), il recadre ; le dessin finit à l'écran. */
async function mesurerFPendantVol(page) {
  await zoomer(page, XG, Y_AXE, 1e-3)
  await touche(page, 'f')
  await page.waitForTimeout(120)
  const enVol = await page.evaluate(() => window.__encre.camera.volActif)
  await touche(page, 'f')
  await dodo(page, 2500)
  await releverEcran(page)
  await dodo(page, 200)
  return { enVol, apres: await lireReleve(page) }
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
  const avant = await page.evaluate(() => window.__encre.camera.poseLocale())
  await releverEcran(page, `(X) => { const p = X.rejeuProgres(); return p !== null && p.actif && p.traits >= p.total }`)
  const dem = await page.evaluate(() => window.__encre.rejouer(2, false))
  let fini = false
  for (let i = 0; i < 120 && !fini; i++) {
    await dodo(page, 250)
    fini = await page.evaluate(() => window.__encre.rejeuProgres()?.actif === false)
  }
  await dodo(page, 300)
  const apres = await page.evaluate(() => window.__encre.camera.poseLocale())
  return { demarre: dem?.ok ?? dem, image: await lireReleve(page), vue: { avant, apres } }
}
/** La vue d'après le rejeu est celle d'avant : même nœud, même zoom local à
 * 10⁻⁹ près, et un centre à moins d'un DIXIÈME DE PIXEL (écart × zoom local) —
 * la tolérance de ce que l'œil verrait, pas celle d'un arrondi. */
const memeVue = (v) => v.avant.nd === v.apres.nd &&
  Math.abs(v.avant.z - v.apres.z) <= 1e-9 * v.avant.z &&
  Math.abs(v.avant.x - v.apres.x) * v.avant.z <= 0.1 && Math.abs(v.avant.y - v.apres.y) * v.avant.z <= 0.1

const present = (m) => m !== null && m !== undefined && m.sombre >= 200 && m.orange >= 200


const { page, cdp, fermer } = await ouvrir({ query: '' })
try {
  await plonger(page, cdp, 1)
  await tracerCroix(page, cdp)
  await zoomer(page, XG, Y_AXE, 1e-3)
  await touche(page, 'f')
  const cible = await page.evaluate(() => window.__encre.camera.volCible())
  const traces = []
  for (let k = 0; k < 12; k++) { await page.waitForTimeout(200); traces.push(await page.evaluate(() => { const c = window.__encre.camera; return { vol: c.volActif, p: c.poseLocale() } })) }
  console.log(JSON.stringify({ cible, fin: traces[traces.length - 1], milieu: traces[3] }))
} finally { await fermer() }
