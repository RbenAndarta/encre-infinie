/**
 * BANC « LE VERROU ALPHA GARDE SON DOMAINE APRÈS LA FUSION » (A62, chantier B, B2).
 *
 * LE DÉFAUT ÉPINGLÉ (A62). Un trait posé sous Verrou alpha ne dépose son encre
 * que là où SON calque en a. Versé dans un autre calque, son domaine devenait
 * l'encre du fusionné : il débordait sur l'encre du dessous — la sonde (801, 330),
 * bleue (barre du dessous, sans orange), virait au vert.
 *
 * LA CURE (B2, les chunks) : le plancher de verrou (B1) dit le domaine d'origine
 * — l'encre d'`order` ≥ plancher ; chaque ère écrit son rang dans le stencil, le
 * chunk verrouillé ne peint que là où l'étiquette atteint le rang de son plancher
 * (`stencilere.ts`). B2 couvre le CHAMP DE CHUNKS (vue proche) ; la loupe et le
 * glissement (meshes individuels) sont B3, le champ lointain B4.
 *
 * ═══ LA SCÈNE (document persistant, profil neuf) ═══
 *  T : deux barres bleues. M : deux verticales orange, Verrou alpha, une
 *  diagonale verte posée SOUS le verrou — elle ne se voit que sur l'orange.
 *  RÉFÉRENCE = cette capture (deux calques). Puis le `.encre` est RÉÉCRIT comme
 *  la fusion de B6 l'écrira : les traits de M passent dans T, la diagonale porte
 *  `plancherVerrou` = le plus petit `order` de M, M disparaît. Importé.
 *
 * ═══ CE QU'IL PROUVE ═══
 *  S1 · fusionné AVEC le plancher : rendu = la référence (au lissage près), sonde
 *       BLEUE — rouge sur b34b3b6 (la sonde vire au vert) ;
 *  S2 · CONTRE-PREUVE : le même fichier SANS la clef — la sonde VIRE au vert
 *       (le débordement A62 est visible par l'oracle) ;
 *  S3 · zoom ×2 puis retour (recuisson du chunk verrouillé) : sonde bleue, et les
 *       MARQUEURS ENCADRENT le chunk verrouillé dans son conteneur d'ère (TESTER
 *       juste avant, ENCRE juste après, triés par zIndex) ;
 *  S4 · un trait NATIF posé ensuite sous Verrou alpha (plancher 0) peint sur
 *       toute l'encre du calque (la barre bleue), ⌘Z l'ôte, ⇧⌘Z le rend ;
 *  S5 · l'état GL après la frame : stencil éteint, masque plein — CONTRE-PREUVE :
 *       le filet sauté (`filetSabote`) le laisse sale.
 *
 * Usage : `ENCRE_URL=http://127.0.0.1:42xx/ node bancs/banc-a62-stencil.mjs`
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerOpacite, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE) throw new Error('ENCRE_URL obligatoire (jamais 5173 ni 4180)')
const W = 1280
const H = 800
const FEN = { x: 380, y: 250, width: 520, height: 310 }
const BARRES = [[400, 330, 880, 330], [400, 470, 880, 470]]
const ORANGES = [[520, 270, 520, 540], [760, 270, 760, 540]]
const DIAGONALE = [430, 520, 860, 300]
/** La diagonale croise la barre du haut LOIN des verticales : là, M n'a pas d'encre. */
const SONDE = [801, 330]
/** Le trait natif de S4 : sur la barre du haut, hors des verticales et de la diagonale. */
const NATIF = [600, 330, 700, 330]
const SONDE_NATIF = [650, 330]
const TAILLE = 25
const FONDU_MS = 450
const SEUIL_PX = 8
const PX_LISSAGE = 32
const MOY_LISSAGE = 0.02

const E = (page, fn, arg) => page.evaluate(fn, arg)

async function tracer(page, cdp, [x0, y0, x1, y1]) {
  const pts = segment(x0, y0, x1, y1, 24, 0.5)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
}
async function touche(page, k) {
  await E(page, () => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}
async function capture(page, cdp) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1240, y: 780, button: 'none', buttons: 0, pointerType: 'mouse' })
  await page.waitForTimeout(FONDU_MS)
  await frame(page, 4)
  const png = await page.screenshot({ type: 'png', clip: FEN })
  const b64 = await page.evaluate(async ([src, w, h]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, w, h)
    const d = ctx.getImageData(0, 0, w, h).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000))
    return btoa(s)
  }, [png.toString('base64'), FEN.width, FEN.height])
  return Buffer.from(b64, 'base64')
}
function ecart(a, b) {
  let max = 0, somme = 0, px = 0
  for (let i = 0; i < a.length; i += 4) {
    let m = 0
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a[i + c] - b[i + c])
      somme += d
      if (d > m) m = d
    }
    if (m > max) max = m
    if (m > SEUIL_PX) px++
  }
  return { max, moy: Math.round((somme / ((a.length / 4) * 3)) * 1000) / 1000, px }
}
const auLissage = (e) => e.px <= PX_LISSAGE && e.moy <= MOY_LISSAGE
const fmt = (e) => `max ${e.max}/255 · moy ${e.moy}/255 · ${e.px} px changés`
function pixel(cap, [x, y]) {
  const i = ((y - FEN.y) * FEN.width + (x - FEN.x)) * 4
  return [cap[i], cap[i + 1], cap[i + 2]]
}
/** `bleu`, `vert`, `orange`, `papier` ou `autre` — des ENCRES, pas des nuances. */
function nature([r, g, b]) {
  if (Math.abs(r - 0xf7) + Math.abs(g - 0xf5) + Math.abs(b - 0xf0) <= 30) return 'papier'
  if (b > r + 60 && b > g + 30) return 'bleu'
  if (g > r + 40 && g > b + 30) return 'vert'
  if (r > b + 60) return 'orange'
  return 'autre'
}

function ouvrirEncre(b64) {
  const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
  const n = brut.readUInt32LE(8)
  return { tete: brut.subarray(0, 8), man: JSON.parse(brut.subarray(12, 12 + n).toString('utf8')), reste: brut.subarray(12 + n) }
}
function fermerEncre({ tete, man, reste }) {
  let json = Buffer.from(JSON.stringify(man), 'utf8')
  const bourre = (4 - ((12 + json.length) % 4)) % 4
  if (bourre > 0) json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
  const lg = Buffer.alloc(4)
  lg.writeUInt32LE(json.length, 0)
  return zlib.gzipSync(Buffer.concat([tete, lg, json, reste])).toString('base64')
}
/** La fusion de M dans T telle que B6 l'écrira, réécrite dans le manifeste. */
function fusionner(b64, T, M, avecPlancher) {
  const f = ouvrirEncre(b64)
  f.man = structuredClone(f.man)
  const deM = f.man.strokes.filter((s) => s.layerId === M)
  const bas = Math.min(...deM.map((s) => s.order))
  for (const s of deM) {
    s.layerId = T
    if (avecPlancher && s.alock === true && s.erase !== true) s.plancherVerrou = bas
  }
  f.man.layers = f.man.layers.filter((l) => l.id !== M)
  f.man.version = Math.max(2, f.man.version)
  return fermerEncre(f)
}
const glEtat = (page) => E(page, () => {
  const gl = window.__encre.app.renderer.gl
  return { test: gl.isEnabled(gl.STENCIL_TEST), masque: gl.getParameter(gl.STENCIL_WRITEMASK) }
})

/** L'ordre, trié par zIndex, du conteneur d'ère où vit le chunk verrouillé : les
 * marqueurs doivent l'ENCADRER (TESTER juste avant, ENCRE juste après). */
const encadrement = (page) => E(page, () => {
  const L = window.__encre.layers
  const sc = L.scenes.find((x) => L.planchersVerrouDe?.(x.rec.id).length > 0)
  if (!sc) return { trouve: false }
  const conteneurs = [sc.chunks.layer, ...[...sc.eres.values()].flatMap((g) => g.root.children)]
  for (const c of conteneurs) {
    const k = [...c.children].map((e, i) => ({ e, i })).sort((a, b) => a.e.zIndex - b.e.zIndex || a.i - b.i).map((x) => x.e)
    const j = k.findIndex((e) => e.blendMode === 'alpha-lock')
    if (j < 0) continue
    const avant = k[j - 1]
    const apres = k[j + 1]
    return {
      trouve: true,
      avant: avant?.renderPipeId ?? null,
      apres: apres?.renderPipeId ?? null,
      marqueurs: k.filter((e) => e.renderPipeId === 'customRender').length,
      enfants: k.length,
    }
  }
  return { trouve: false }
})

await jouer('BANC « LE VERROU ALPHA GARDE SON DOMAINE » (A62, B2 — chunks)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query: '' })
  try {
    await choisirOutil(page, 'technique')
    await reglerTaille(page, TAILLE)
    await reglerOpacite(page, 1)
    await E(page, () => window.__encre.layerHooks.onAdd())
    const T = await E(page, () => window.__encre.layers.activeId)
    await touche(page, '3')
    for (const b of BARRES) await tracer(page, cdp, b)
    await E(page, () => window.__encre.layerHooks.onAdd())
    const M = await E(page, () => window.__encre.layers.activeId)
    await touche(page, '5')
    for (const o of ORANGES) await tracer(page, cdp, o)
    await E(page, (id) => window.__encre.layerHooks.onAlphaLock(id), M)
    await touche(page, '4')
    await tracer(page, cdp, DIAGONALE)
    const ref = await capture(page, cdp)
    j.cas('prémisse : la référence (deux calques) — la sonde est BLEUE, le vert ne se voit que sur l’orange', 'bleu',
      nature(pixel(ref, SONDE)), nature(pixel(ref, SONDE)) === 'bleu')

    await E(page, () => window.__encre.encreExporter(false))
    const b64 = await E(page, () => window.__encre.encreOctets())

    /* S2 — CONTRE-PREUVE : sans la clef */
    await E(page, (b) => window.__encre.encreImporter(b), fusionner(b64, T, M, false))
    await frame(page, 6)
    const sans = await capture(page, cdp)
    j.cas('CONTRE-PREUVE — fusionné SANS plancher, la sonde lue « bleue »', 'bleu (doit tomber)',
      nature(pixel(sans, SONDE)), nature(pixel(sans, SONDE)) === 'bleu', { contrePreuve: true })

    /* S1 — avec la clef */
    const im = await E(page, (b) => window.__encre.encreImporter(b), fusionner(b64, T, M, true))
    await frame(page, 6)
    const avec = await capture(page, cdp)
    const e1 = ecart(ref, avec)
    const pv = await E(page, () => window.__encre.strokes.filter((s) => !s.deleted && s.alphaLocked).map((s) => s.plancherVerrou ?? null))
    j.cas('S1 · fusionné AVEC le plancher : la sonde reste BLEUE (le vert ne déborde pas sur la barre)', 'bleu · plancher relu',
      { import: im?.ok, pv, sonde: nature(pixel(avec, SONDE)) }, im?.ok === true && pv.length === 1 && pv[0] !== null && nature(pixel(avec, SONDE)) === 'bleu')
    j.cas('S1 · …et le rendu est celui de la référence à deux calques, au lissage près', `≤ ${PX_LISSAGE} px`, fmt(e1), auLissage(e1))

    /* S5 — l'état GL, et sa contre-preuve */
    const g = await glEtat(page)
    j.cas('S5 · après la frame : stencil éteint, masque plein', 'test faux · masque plein', g, g.test === false && (g.masque & 0xff) === 0xff)
    await E(page, () => { window.__encre.layers.filetSabote = true; window.__encre.camera.dirty = true })
    await frame(page, 3)
    const gs = await glEtat(page)
    await E(page, () => { window.__encre.layers.filetSabote = false; window.__encre.camera.dirty = true })
    await frame(page, 3)
    j.cas('CONTRE-PREUVE — filet sauté (`filetSabote`), l’état lu « propre »', 'propre (doit tomber)', gs, gs.test === false && (gs.masque & 0xff) === 0xff, { contrePreuve: true })
    const gr = await glEtat(page)
    j.cas('S5 · filet rendu : l’état redevient propre', 'test faux · masque plein', gr, gr.test === false && (gr.masque & 0xff) === 0xff)

    /* S3 — zoom ×2 puis retour : recuisson, encadrement */
    await E(page, () => { const c = window.__encre.camera; c.tzoom = c.zoom * 2; c.dirty = true })
    await page.waitForTimeout(1200)
    await frame(page, 20)
    await E(page, () => { const c = window.__encre.camera; c.tzoom = c.zoom / 2; c.dirty = true })
    await page.waitForTimeout(1200)
    await frame(page, 20)
    const zoome = await capture(page, cdp)
    const enc = await encadrement(page)
    j.cas('S3 · zoom ×2 puis retour (recuisson) : la sonde reste bleue', 'bleu', nature(pixel(zoome, SONDE)), nature(pixel(zoome, SONDE)) === 'bleu')
    j.cas('S3 · les marqueurs ENCADRENT le chunk verrouillé dans son conteneur d’ère (triés par zIndex)', 'customRender · chunk · customRender',
      enc, enc.trouve && enc.avant === 'customRender' && enc.apres === 'customRender')

    /* S4 — un trait natif sous Verrou alpha (plancher 0) */
    const actif = await E(page, () => window.__encre.layers.activeId)
    const verrouActif = await E(page, (id) => window.__encre.layers.layers().find((l) => l.id === id)?.alphaLock === true, actif)
    if (!verrouActif) await E(page, (id) => window.__encre.layerHooks.onAlphaLock(id), actif)
    await touche(page, '4')
    await tracer(page, cdp, NATIF)
    const natif = await capture(page, cdp)
    j.cas('S4 · un trait NATIF sous Verrou alpha (plancher 0) peint sur toute l’encre du calque (la barre bleue)', 'vert',
      nature(pixel(natif, SONDE_NATIF)), nature(pixel(natif, SONDE_NATIF)) === 'vert')
    await touche(page, 'Meta+z')
    const annule = await capture(page, cdp)
    await touche(page, 'Meta+Shift+z')
    const retabli = await capture(page, cdp)
    j.cas('S4 · ⌘Z l’ôte (bleu), ⇧⌘Z le rend (vert) ; la sonde du plancher reste bleue', 'bleu · vert · bleu',
      [nature(pixel(annule, SONDE_NATIF)), nature(pixel(retabli, SONDE_NATIF)), nature(pixel(retabli, SONDE))],
      nature(pixel(annule, SONDE_NATIF)) === 'bleu' && nature(pixel(retabli, SONDE_NATIF)) === 'vert' && nature(pixel(retabli, SONDE)) === 'bleu')

    j.cas('aucune erreur de page', '0', erreurs.slice(0, 3), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
