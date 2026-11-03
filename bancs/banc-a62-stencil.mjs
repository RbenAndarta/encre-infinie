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
 * ═══ B3 — LES MESHES INDIVIDUELS (même scène) ═══
 *  G · GLISSEMENT de la diagonale seule (+40 px, posé tenu) : la sonde décalée
 *      reste bleue PENDANT le geste, et après le relâché ;
 *  L · LOUPE ×2·10⁶ centrée sur la sonde : le pixel central reste bleu ;
 *  A · APERÇU DE DÉCOUPE (lasso à cheval sur la diagonale, découpe en attente) :
 *      la sonde reste bleue ;
 *  V · la VIGNETTE du calque fusionné : moins de vert qu'avec le fichier SANS
 *      plancher (le débord n'y reparaît pas — l'extraction de Pixi n'a pas de
 *      stencil, la cible gardée si) ;
 *  P · la PIPETTE sur le calque actif (⌥⇧) à la sonde : bleu ;
 *  E · aucun marqueur ne FUIT : même compte avant et après les gestes ;
 *  D · une seconde scène où la diagonale est un trait DOUX (Aérographe) sous
 *      verrou : sonde bleue avec la clef, verte sans (contre-preuve).
 *  `BANC_LEGACY=1` : tout se rejoue en `?legacy=1` (aucun champ : tout est mesh
 *  individuel) ; S3 y lit l'encadrement dans le conteneur des meshes ; V n'y est
 *  pas joué (le legacy n'extrait aucune vignette, avant comme après B3).
 *
 * Usage : `ENCRE_URL=http://127.0.0.1:42xx/ node bancs/banc-a62-stencil.mjs`
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerOpacite, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE) throw new Error('ENCRE_URL obligatoire (jamais 5173 ni 4180)')
const LEGACY = process.env.BANC_LEGACY === '1'
const QUERY = LEGACY ? '?legacy=1' : ''
const W = 1280
const H = 800
const FEN = { x: 380, y: 250, width: 520, height: 310 }
const BARRES = [[400, 330, 880, 330], [400, 470, 880, 470]]
const ORANGES = [[520, 270, 520, 540], [760, 270, 760, 540]]
const DIAGONALE = [430, 520, 860, 300]
/** La diagonale croise la barre du haut LOIN des verticales : là, M n'a pas d'encre. */
const SONDE = [801, 330]
/** Le TÉMOIN positif (garde B5) : la diagonale sur la verticale orange de droite
 * (x 760 → y ≈ 351,2) — le trait verrouillé doit y être peint. */
const SONDE_V = [760, 351]
/** Le trait natif de S4 : sur la barre du haut, hors des verticales et de la diagonale. */
const NATIF = [600, 330, 700, 330]
const SONDE_NATIF = [650, 330]
/** Section B : deux bandes de gomme pixel qui passent par la SONDE et MORDENT
 * chacune la verticale orange de droite (x = 760) — une bande qui ne mord
 * aucune encre de son calque n'est pas gardée (1er jet du banc : 1 bande sur 2). */
const BANDES = [[748, 290, 830, 352], [740, 380, 830, 300]]
const TITRE_GOMME_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'
const TAILLE = 25
/** Section F : le dézoom du champ lointain (tuiles) — la barre y fait encore ~7 px. */
const ZOOM_LOIN = 0.3
const FONDU_MS = 450
const SEUIL_PX = 8
const PX_LISSAGE = 32
const MOY_LISSAGE = 0.02

const E = (page, fn, arg) => page.evaluate(fn, arg)

/** La gomme en mode PIXEL (même chemin que banc:gomme-regle). */
async function gommePixel(page) {
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_GOMME_PIXEL}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
  return E(page, () => window.__encre.tools.eraserMode)
}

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
    // La fusion réelle (A40) pose aussi le plancher des GOMMES de la source :
    // elles ne mordent plus que l'encre venue avec elles (section B).
    if (avecPlancher && s.erase === true) s.plancher = bas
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
  const conteneurs = [sc.chunks.layer, sc.meshes, ...[...sc.eres.values()].flatMap((g) => g.root.children)]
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

/** Les marqueurs de stencil de toute la scène du calque verrouillé (fuites). */
const nMarqueurs = (page) => E(page, () => {
  const L = window.__encre.layers
  let n = 0
  const v = (c) => { for (const e of c.children) { if (e.renderPipeId === 'customRender') n++; else v(e) } }
  for (const sc of L.scenes) v(sc.root)
  return n
})
/** Le vert d'une vignette : pixels verts de la toile de la rangée du calque `id`. */
const vertVignette = (page, id) => E(page, (x) => {
  const L = window.__encre.layers
  const rang = L.orderIndex(x)
  const cv = document.querySelector(`#calques .rangée[data-stack="${rang}"]:not(.groupe) canvas`)
  if (!cv) return null
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
  let n = 0
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128 && d[i + 1] > d[i] + 40 && d[i + 1] > d[i + 2] + 30) n++
  return n
}, id)
/** La pipette sur le CALQUE ACTIF (⌥⇧ tenus) au point écran. */
async function pipette(page, [x, y]) {
  await page.mouse.move(x, y)
  await page.keyboard.down('Alt')
  await page.keyboard.down('Shift')
  await page.mouse.move(x + 1, y)
  await page.mouse.move(x, y)
  await frame(page, 4)
  const hex = await E(page, () => window.__encre.pipette().hex)
  await page.keyboard.up('Shift')
  await page.keyboard.up('Alt')
  await frame(page, 2)
  return hex
}
const natureHex = (h) => (typeof h === 'string' && h.length === 7 ? nature([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))) : 'rien')

/** La scène : T (barres bleues), M (verticales orange, Verrou alpha, diagonale
 * verte sous le verrou — `doux` : à l'Aérographe). Rend T, M et la référence. */
async function construire(page, cdp, doux) {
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
  if (doux) {
    await choisirOutil(page, 'aerographe')
    await reglerTaille(page, 40)
  }
  await touche(page, '4')
  await tracer(page, cdp, DIAGONALE)
  if (doux) await choisirOutil(page, 'technique')
  return { T, M, ref: await capture(page, cdp) }
}

await jouer(`BANC « LE VERROU ALPHA GARDE SON DOMAINE » (A62, B2 chunks + B3 meshes individuels + B4 tuiles + B5 export/rejeu + B4 bis rangs denses${LEGACY ? ', LEGACY' : ''})`, async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query: QUERY })
  try {
    const { T, M, ref } = await construire(page, cdp, false)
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
    await page.click('#btn-calques')
    await page.waitForTimeout(1500)
    await frame(page, 10)
    const vertSans = await vertVignette(page, await E(page, () => window.__encre.layers.activeId))
    await page.click('#btn-calques')
    await frame(page, 4)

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

    await touche(page, 'Meta+z') // le trait natif de S4 s'en va : la scène de S1

    /* ═══ B3 ═══ */
    const marques0 = await nMarqueurs(page)
    const fusionne = await E(page, () => window.__encre.layers.activeId)

    /* V — la vignette */
    await page.click('#btn-calques')
    await page.waitForTimeout(1500)
    await frame(page, 10)
    const vertAvec = await vertVignette(page, fusionne)
    await page.click('#btn-calques')
    await frame(page, 4)
    // Le legacy n'a pas de champ : `contentBounds` y est nul et la vignette
    // n'est jamais extraite (comportement d'avant B3, inchangé).
    if (LEGACY) j.nonJoue('V · la VIGNETTE du fusionné n’a plus le débord', `legacy : aucune vignette extraite (vert ${vertAvec} / ${vertSans})`)
    else j.cas('V · la VIGNETTE du fusionné n’a plus le débord : moins de vert qu’avec le fichier sans plancher', 'avec < 0,8 × sans',
      { avec: vertAvec, sans: vertSans }, vertAvec !== null && vertSans !== null && vertSans > 0 && vertAvec < 0.8 * vertSans)

    /* P — la pipette sur le calque actif */
    const hex = await pipette(page, SONDE)
    j.cas('P · la PIPETTE (calque actif, ⌥⇧) à la sonde lit du BLEU', 'bleu', { hex, nature: natureHex(hex) }, natureHex(hex) === 'bleu')

    /* G — le glissement de la diagonale seule */
    const DX = 40
    await choisirOutil(page, 'selection')
    await geste(cdp, [[650, 407, 0.5], [650, 407, 0.5]], { type: 'pen' })
    await frame(page, 3)
    await choisirOutil(page, 'transform')
    const centre = await E(page, () => { const p = window.__encre.poignees(); return p === null ? null : [(p.nw[0] + p.se[0]) / 2, (p.nw[1] + p.se[1]) / 2] })
    const SONDE_G = [SONDE[0] + DX, SONDE[1]]
    if (centre !== null) {
      const dep = [Math.round(centre[0]), Math.round(centre[1])]
      await geste(cdp, segment(dep[0], dep[1], dep[0] + DX, dep[1], 8, 0.6), { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const pendant = await capture(page, cdp)
      const marquesPendant = await nMarqueurs(page)
      await relacher(cdp, dep[0] + DX, dep[1])
      await frame(page, 4)
      const lache = await capture(page, cdp)
      j.cas('G · GLISSEMENT de la diagonale (+40 px) : la sonde décalée reste BLEUE pendant le geste et après', 'bleu · bleu',
        { pendant: nature(pixel(pendant, SONDE_G)), lache: nature(pixel(lache, SONDE_G)), marquesPendant },
        nature(pixel(pendant, SONDE_G)) === 'bleu' && nature(pixel(lache, SONDE_G)) === 'bleu')
      await touche(page, 'Meta+z')
      await frame(page, 4)
      // Le même glissement une SECONDE fois : la tête posée au premier (le
      // conteneur de meshes de l'ère, né du geste) est permanente ; rien d'autre
      // ne doit s'accumuler d'un geste à l'autre.
      const marquesG1 = await nMarqueurs(page)
      await geste(cdp, segment(dep[0], dep[1], dep[0] + DX, dep[1], 8, 0.6), { type: 'pen' })
      await frame(page, 4)
      await touche(page, 'Meta+z')
      await frame(page, 4)
      const marquesG2 = await nMarqueurs(page)
      j.cas('G · un second glissement n’ajoute AUCUN marqueur (pas d’accumulation par geste)', 'égal', { premier: marquesG1, second: marquesG2 }, marquesG1 === marquesG2)
    } else j.cas('G · GLISSEMENT : boîte de sélection lisible', 'poignées', centre, false)
    await touche(page, 'Escape')
    await choisirOutil(page, 'technique')
    const marquesG = await nMarqueurs(page)

    /* A — l'aperçu de découpe (lasso à cheval) */
    await choisirOutil(page, 'selection')
    const boucle = [[785, 305], [835, 305], [835, 355], [785, 355], [785, 305]]
    const pts = []
    for (let k = 0; k < boucle.length - 1; k++) {
      const [a, b] = [boucle[k], boucle[k + 1]]
      for (let t = 0; t < 6; t++) pts.push([a[0] + ((b[0] - a[0]) * t) / 6, a[1] + ((b[1] - a[1]) * t) / 6, 0.5])
    }
    pts.push([785, 305, 0.5])
    await geste(cdp, pts, { type: 'pen' })
    await frame(page, 4)
    const attente = await E(page, () => window.__encre.decoupeEnAttente())
    const apercu = await capture(page, cdp)
    j.cas('A · APERÇU DE DÉCOUPE (lasso à cheval sur la diagonale) : la sonde reste BLEUE', 'découpe en attente · bleu',
      { attente: Array.isArray(attente) ? attente.length : attente, sonde: nature(pixel(apercu, SONDE)) }, nature(pixel(apercu, SONDE)) === 'bleu')
    await touche(page, 'Escape')
    await choisirOutil(page, 'technique')

    /* L — la loupe */
    const [wx, wy] = await E(page, ([x, y]) => window.__encre.camera.screenToWorld(x, y), SONDE)
    await E(page, ([x, y]) => { const c = window.__encre.camera; c.x = c.tx = x; c.y = c.ty = y; c.zoom = c.tzoom = 2e6; c.dirty = true }, [wx, wy])
    await frame(page, 14)
    const loupe = await page.screenshot({ type: 'png', clip: { x: W / 2 - 2, y: H / 2 - 2, width: 4, height: 4 } })
    const nLoupes = await E(page, () => window.__encre.strokes.filter((s) => !s.deleted && s.loupe).length)
    const centrePx = await E(page, async (src) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode()
      const cv = document.createElement('canvas'); cv.width = 4; cv.height = 4
      const c = cv.getContext('2d'); c.drawImage(img, 0, 0); return [...c.getImageData(2, 2, 1, 1).data].slice(0, 3)
    }, loupe.toString('base64'))
    await E(page, () => { const c = window.__encre.camera; c.x = c.tx = 0; c.y = c.ty = 0; c.zoom = c.tzoom = 1; c.dirty = true })
    await frame(page, 8)
    j.cas('L · LOUPE ×2·10⁶ centrée sur la sonde : le pixel central reste BLEU', 'bleu · loupes > 0', { centre: nature(centrePx), loupes: nLoupes },
      nature(centrePx) === 'bleu' && nLoupes > 0)

    /* E — l'état GL et les fuites */
    await frame(page, 6)
    const gF = await glEtat(page)
    const marques1 = await nMarqueurs(page)
    j.cas('E · après aperçu de découpe et loupe : état GL propre, et AUCUN marqueur n’a fui', `propre · ${marquesG} marqueurs (après G)`,
      { gl: gF, debut: marques0, apresG: marquesG, fin: marques1 }, gF.test === false && (gF.masque & 0xff) === 0xff && marques1 === marquesG && marquesG - marques0 <= 2)

    j.cas('aucune erreur de page', '0', erreurs.slice(0, 3), erreurs.length === 0)
  } finally {
    await fermer()
  }

  /* X — l'EXPORT PNG de la vue, et R — le REJEU (A62 B5). Même scène, fusionnée
   * sans puis avec le plancher. L'export rend les racines dans sa propre cible
   * (depth+stencil, `exporter.ts`) ; le rejeu filme la toile vivante, ses champs
   * TROQUÉS contre des champs neufs (`rejeuDebut`). */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query: QUERY })
    try {
      const { T, M } = await construire(page, cdp, false)
      await E(page, () => window.__encre.encreExporter(false))
      const b64 = await E(page, () => window.__encre.encreOctets())
      const exportSonde = async () => {
        const b = await E(page, () => { const r = window.__encre.exporter({ cadre: 'vue', taille: 1 }); return { ok: r.ok, refus: r.refus } })
        const t = await E(page, () => window.__encre.exportTaille())
        if (!b.ok || t === null) return { ok: b.ok, refus: b.refus, sonde: null }
        const k = t.w / W
        const px = await E(page, ([x, y]) => window.__encre.exportPixel(x, y), [SONDE[0] * k, SONDE[1] * k])
        // TÉMOIN POSITIF (garde B5) : la diagonale sur la verticale orange — le
        // trait verrouillé doit y être PEINT, sinon un export qui le perdrait
        // passerait au bleu de la sonde.
        const pt = await E(page, ([x, y]) => window.__encre.exportPixel(x, y), [SONDE_V[0] * k, SONDE_V[1] * k])
        return { ok: true, sonde: px === null ? null : nature(px.slice(0, 3)), temoin: pt === null ? null : nature(pt.slice(0, 3)) }
      }
      /* Le rejeu RECADRE la caméra sur le dessin : une capture à un point fixe de
       * l'écran ne vise plus la sonde (1er jet du banc : « papier » partout,
       * pris sur une image recadrée). La sonde se lit donc DANS la page, à chaque
       * image, après le rendu (priorité basse du ticker), au framebuffer, à la
       * position écran de son point MONDE par la caméra du moment. On garde les
       * images où tous les traits sont rejoués, fondu écoulé (ms RÉELLES). */
      /* L'export « TOUT LE DESSIN » (garde B5) : un autre pilotage que la vue
       * (viewport à l'aspect du cadre, `fitTo`, drainage — exporter.ts) qui
       * change montage et LOD, et en legacy démonte/remonte les meshes. La sonde
       * n'a pas de position simple dans l'image : on COMPTE le vert de l'image
       * (grille d'un pixel sur deux) — sans plancher, la diagonale peint aussi
       * sur les deux barres bleues ; avec, seulement sur les verticales. */
      const exportToutVert = async () => {
        const b = await E(page, () => { const r = window.__encre.exporter({ cadre: 'tout', taille: 512 }); return { ok: r.ok, refus: r.refus } })
        const t = await E(page, () => window.__encre.exportTaille())
        if (!b.ok || t === null) return { ok: b.ok, refus: b.refus, vert: null }
        const vert = await E(page, ([w, h]) => {
          let n = 0
          for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
            const p = window.__encre.exportPixel(x, y)
            if (p && p[1] > p[0] + 40 && p[1] > p[2] + 40) n++
          }
          return n
        }, [t.w, t.h])
        return { ok: true, w: t.w, h: t.h, vert }
      }
      const rejeuSonde = async () => {
        if (LEGACY) return { demarre: false, nonJoue: true }
        const monde = await E(page, ([[x, y], [u, v]]) => [...window.__encre.camera.screenToWorld(x, y), ...window.__encre.camera.screenToWorld(u, v)], [SONDE, SONDE_V])
        await E(page, ([x, y, u, v]) => {
          const app = window.__encre.app
          const gl = app.renderer.gl
          const dpr = app.renderer.resolution
          const px = new Uint8Array(4)
          const pt = new Uint8Array(4)
          window.__sondeRejeu = []
          window.__sondeRejeuFn = () => {
            const p = window.__encre.rejeuProgres()
            if (p?.actif !== true || p.traits < p.total) return
            const cam = window.__encre.camera
            gl.bindFramebuffer(gl.FRAMEBUFFER, null)
            gl.readPixels(Math.round(cam.worldToScreenX(x, y) * dpr), Math.round(gl.drawingBufferHeight - 1 - cam.worldToScreenY(x, y) * dpr), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
            gl.readPixels(Math.round(cam.worldToScreenX(u, v) * dpr), Math.round(gl.drawingBufferHeight - 1 - cam.worldToScreenY(u, v) * dpr), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pt)
            window.__sondeRejeu.push([performance.now(), px[0], px[1], px[2], pt[0], pt[1], pt[2]])
          }
          app.ticker.add(window.__sondeRejeuFn, null, -1000)
        }, monde)
        const dem = await E(page, () => window.__encre.rejouer(2, false))
        for (let k = 0; k < 400 && dem?.ok === true; k++) {
          const p = await E(page, () => window.__encre.rejeuProgres())
          if (p?.actif !== true) break
          await page.waitForTimeout(25)
        }
        const rel = await E(page, () => { window.__encre.app.ticker.remove(window.__sondeRejeuFn); return window.__sondeRejeu })
        await frame(page, 8)
        const t0 = rel.length > 0 ? rel[0][0] : 0
        const garde = rel.filter((r) => r[0] - t0 >= FONDU_MS)
        const unique = (ns) => {
          const c = {}
          for (const n of ns) c[n] = (c[n] ?? 0) + 1
          return { c, seule: Object.keys(c).length === 1 ? Object.keys(c)[0] : 'mêlé' }
        }
        const s1 = unique(garde.map((r) => nature([r[1], r[2], r[3]])))
        const s2 = unique(garde.map((r) => nature([r[4], r[5], r[6]])))
        return { demarre: dem?.ok === true, images: garde.length, compte: s1.c, temoins: s2.c, sonde: garde.length >= 5 ? s1.seule : null, temoin: garde.length >= 5 ? s2.seule : null }
      }
      await E(page, (b) => window.__encre.encreImporter(b), fusionner(b64, T, M, false))
      await frame(page, 6)
      const xs = await exportSonde()
      j.cas('CONTRE-PREUVE — EXPORT PNG, fusionné SANS plancher : la sonde lue « pas verte »', 'pas vert (doit tomber sur du vert LU)', xs, xs.sonde !== 'vert', { contrePreuve: true })
      const ts = await exportToutVert()
      const rs = await rejeuSonde()
      if (!LEGACY) j.cas('CONTRE-PREUVE — REJEU, fusionné SANS plancher : la sonde lue « pas verte » à chaque image', 'pas vert (doit tomber sur du vert LU)', rs, rs.sonde !== 'vert', { contrePreuve: true })
      await E(page, (b) => window.__encre.encreImporter(b), fusionner(b64, T, M, true))
      await frame(page, 6)
      const xa = await exportSonde()
      j.cas('X · EXPORT PNG de la vue, fusionné AVEC le plancher : la sonde reste BLEUE et le trait verrouillé est PEINT sur l’orange (témoin vert)', 'export ok · bleu · témoin vert', xa, xa.ok === true && xa.sonde === 'bleu' && xa.temoin === 'vert')
      const ta = await exportToutVert()
      j.cas('X · EXPORT PNG « tout le dessin », fusionné AVEC le plancher : bien moins de vert que sans (le vert ne déborde plus sur les barres)', 'export ok · 0,2 × sans < vert avec < 0,55 × sans (ni débord ni trait perdu ; géométrie ≈ 0,35-0,45)',
        { avec: ta, sans: ts }, ta.ok === true && ts.ok === true && ts.vert > 0 && ta.vert > 0.2 * ts.vert && ta.vert < 0.55 * ts.vert)
      const ra = await rejeuSonde()
      if (LEGACY) j.nonJoue('R · REJEU', 'legacy : le rejeu n’existe qu’au moteur chunké (il ne démarre pas)')
      else j.cas('R · REJEU, fusionné AVEC le plancher : à chaque image du dessin COMPLET (≥ 5, fondu écoulé), la sonde est BLEUE et le témoin VERT (trait verrouillé peint)', 'rejeu démarré · ≥ 5 images · sonde bleue · témoin vert', ra,
        ra.demarre && ra.sonde === 'bleu' && ra.temoin === 'vert')
      const gX = await glEtat(page)
      j.cas('X/R · état GL propre', 'propre', gX, gX.test === false && (gX.masque & 0xff) === 0xff)
      j.cas('X/R · aucune erreur de page', '0', erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* B — DEUX BANDES À PLANCHER sous LOUPE (garde B3, bloquant 1). En zoom
   * profond, les bandes visibles vont dans `dragEraseHostFor`, un conteneur NON
   * trié : encadrée là, la 1re bande posait une ENCRE (rang de l'ère) devant la
   * 2e, qui MARQUAIT alors son empreinte — le TESTER du trait verrouillé passait
   * dessus, sur l'encre de l'ère d'avant. Les deux bandes passent par la sonde,
   * plus ANCIENNES que la diagonale (elles ne la mordent pas). */
  if (LEGACY) j.nonJoue('B · deux bandes à plancher sous LOUPE', 'legacy : ni loupe ni conteneur de bandes glissées (dragErase)')
  else {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query: QUERY })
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
      const mode = await gommePixel(page)
      await reglerTaille(page, TAILLE)
      for (const b of BANDES) await tracer(page, cdp, b)
      await choisirOutil(page, 'technique')
      await reglerTaille(page, TAILLE)
      await E(page, (id) => window.__encre.layerHooks.onAlphaLock(id), M)
      await touche(page, '4')
      await tracer(page, cdp, DIAGONALE)
      const ref = await capture(page, cdp)
      await E(page, () => window.__encre.encreExporter(false))
      const b64 = await E(page, () => window.__encre.encreOctets())
      await E(page, (b) => window.__encre.encreImporter(b), fusionner(b64, T, M, true))
      await frame(page, 6)
      const avec = await capture(page, cdp)
      const pre = await E(page, () => {
        const v = window.__encre.strokes.filter((s) => !s.deleted)
        return {
          bandes: v.filter((s) => s.erase && (s.plancher ?? 0) > 0).length,
          verrou: v.filter((s) => s.alphaLocked && (s.plancherVerrou ?? 0) > 0).length,
        }
      })
      j.cas('B · prémisse : gomme PIXEL, deux bandes à plancher et la diagonale verrouillée relues ; la sonde est BLEUE à ×1 (référence et fusionné)', 'pixel · 2 · 1 · bleu · bleu',
        { mode, ...pre, ref: nature(pixel(ref, SONDE)), fusionne: nature(pixel(avec, SONDE)) },
        mode === 'pixel' && pre.bandes === 2 && pre.verrou === 1 && nature(pixel(ref, SONDE)) === 'bleu' && nature(pixel(avec, SONDE)) === 'bleu')
      const [wx, wy] = await E(page, ([x, y]) => window.__encre.camera.screenToWorld(x, y), SONDE)
      await E(page, ([x, y]) => { const c = window.__encre.camera; c.x = c.tx = x; c.y = c.ty = y; c.zoom = c.tzoom = 2e6; c.dirty = true }, [wx, wy])
      await frame(page, 14)
      const shot = await page.screenshot({ type: 'png', clip: { x: W / 2 - 2, y: H / 2 - 2, width: 4, height: 4 } })
      const bandesLoupe = await E(page, () => window.__encre.strokes.filter((s) => !s.deleted && s.erase && s.loupe).length)
      const centre = await E(page, async (src) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode()
        const cv = document.createElement('canvas'); cv.width = 4; cv.height = 4
        const c = cv.getContext('2d'); c.drawImage(img, 0, 0); return [...c.getImageData(2, 2, 1, 1).data].slice(0, 3)
      }, shot.toString('base64'))
      j.cas('B · LOUPE ×2·10⁶ sur la sonde, DEUX bandes à plancher sous loupe : le pixel central reste BLEU (garde de NON-RÉGRESSION : vert aussi avant le correctif, Pixi trie ce conteneur implicitement)', 'bleu · 2 bandes en loupe',
        { centre: nature(centre), bandesLoupe }, nature(centre) === 'bleu' && bandesLoupe === 2)
      // La STRUCTURE (garde B3, 2e passe) : le conteneur des bandes d'une ère tient
      // ses bandes et sa SEULE tête — aucun marqueur entre deux bandes, quel que soit
      // le tri (implicite chez Pixi 8.19 dès un zIndex non nul : ne pas en dépendre).
      const struct = await E(page, () => {
        const L = window.__encre.layers
        const out = []
        for (const sc of L.scenes) for (const g of sc.eres.values()) {
          if (!g.dragErase) continue
          const k = [...g.dragErase.children]
          out.push({ bandes: k.filter((e) => e.renderPipeId !== 'customRender').length, marqueurs: k.filter((e) => e.renderPipeId === 'customRender').length })
        }
        return out
      })
      const cible = struct.find((x) => x.bandes >= 2)
      j.cas('B · STRUCTURE : le conteneur des bandes de l’ère tient ses 2 bandes et sa SEULE tête (aucun encadrement de bande)', '2 bandes · 1 marqueur',
        struct, cible !== undefined && cible.marqueurs === 1)
      await E(page, () => { const c = window.__encre.camera; c.x = c.tx = 0; c.y = c.ty = 0; c.zoom = c.tzoom = 1; c.dirty = true })
      await frame(page, 8)
      const gB = await glEtat(page)
      j.cas('B · état GL propre', 'propre', gB, gB.test === false && (gB.masque & 0xff) === 0xff)
      j.cas('B · aucune erreur de page', '0', erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* F — le CHAMP LOINTAIN (tuiles, A62 B4). 100 000 traits de fond (calque du
   * dessous) font basculer la vue en tuiles au dézoom ; la sonde est centrée,
   * ×ZOOM_LOIN. Sans B4, la tuile peignait le trait verrouillé sur TOUTE l'encre
   * du calque fusionné (l'ancien `BIT_PROPRE`) : le vert débordait sur la barre. */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query: (QUERY ? QUERY + '&' : '?') + 'seed=100000' })
    try {
      await frame(page, 4)
      const { T, M } = await construire(page, cdp, false)
      const [wx, wy] = await E(page, ([x, y]) => window.__encre.camera.screenToWorld(x, y), SONDE)
      await E(page, () => window.__encre.encreExporter(false))
      const b64 = await E(page, () => window.__encre.encreOctets())
      const loin = async () => {
        await E(page, ([x, y, z]) => { const c = window.__encre.camera; c.x = c.tx = x; c.y = c.ty = y; c.zoom = c.tzoom = z; c.dirty = true }, [wx, wy, ZOOM_LOIN])
        await frame(page, 30)
        await page.waitForFunction(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete, null, { timeout: 90000 }).catch(() => {})
        await page.waitForTimeout(1200) // fondu d'apparition des tuiles : ms RÉELLES (leçon n°41)
        await frame(page, 10)
        const far = await E(page, () => window.__encre.state().farMode)
        const cap = await capture(page, cdp)
        await E(page, () => { const c = window.__encre.camera; c.x = c.tx = 0; c.y = c.ty = 0; c.zoom = c.tzoom = 1; c.dirty = true })
        await frame(page, 10)
        return { far, sonde: nature(pixel(cap, [W / 2, H / 2])) }
      }
      await E(page, (b) => window.__encre.encreImporter(b), fusionner(b64, T, M, false))
      await frame(page, 6)
      const sansF = await loin()
      j.cas('CONTRE-PREUVE — CHAMP LOINTAIN, fusionné SANS plancher : la sonde lue « bleue »', 'bleu (doit tomber)', sansF,
        sansF.far && sansF.sonde === 'bleu', { contrePreuve: true })
      await E(page, (b) => window.__encre.encreImporter(b), fusionner(b64, T, M, true))
      await frame(page, 6)
      const avecF = await loin()
      j.cas(`F · CHAMP LOINTAIN (tuiles, ×${ZOOM_LOIN}) : fusionné AVEC le plancher, la sonde reste BLEUE`, 'farMode · bleu', avecF,
        avecF.far && avecF.sonde === 'bleu')
      const gF = await glEtat(page)
      j.cas('F · état GL propre', 'propre', gF, gF.test === false && (gF.masque & 0xff) === 0xff)
      j.cas('F · aucune erreur de page', '0', erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* T — LES RANGS DENSES de la tuile (A62 B4 bis, garde B6). Une fusion ANNULÉE
   * laisse son plancher au tableau du calque (jusqu'au compactage) : ces
   * FANTÔMES, sans objet, usaient des étiquettes (7 bits) et faisaient plafonner,
   * donc CONFONDRE, deux ères réelles. Sonde directe de la cuisson
   * (`tiles.gommesEnTete`, comme banc:gomme-fusion F) sur la scène fusionnée :
   * 200 planchers fantômes sous l'ère des oranges, et la diagonale verrouillée
   * mise dans SA propre ère au-dessus (plancher = son order : domaine VIDE). Son
   * seuil doit rester AU-DESSUS de l'étiquette des oranges. */
  if (LEGACY) j.nonJoue('T · rangs denses de la tuile', 'legacy : même cuisson de tuile que le chunké, jouée une fois')
  else {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query: QUERY })
    try {
      const { T, M } = await construire(page, cdp, false)
      await E(page, () => window.__encre.encreExporter(false))
      const b64 = await E(page, () => window.__encre.encreOctets())
      await E(page, (b) => window.__encre.encreImporter(b), fusionner(b64, T, M, true))
      await frame(page, 6)
      const r = await E(page, () => {
        const X = window.__encre
        const L = X.layers
        const tuiles = X.tiles
        if (typeof tuiles.gommesEnTete !== 'function') return { absent: true }
        const lid = X.strokes.find((s) => !s.deleted && s.alphaLocked && !s.erase)?.layerId
        const traits = X.strokes.filter((s) => !s.deleted && s.layerId === lid).sort((a, b) => a.order - b.order)
        const diag = traits.find((s) => s.alphaLocked && !s.erase)
        const pvA = diag.plancherVerrou ?? 0
        const avantA = traits.filter((s) => s.order < pvA)
        const oranges = traits.filter((s) => s !== diag && s.order >= pvA)
        const pl = L.planchersDe(lid)
        const basHaut = Math.max(...avantA.map((s) => s.order))
        // 200 fantômes dans ]dernier trait d'avant, pvA[ : aucun objet n'y vit.
        const fantomes = []
        for (let k = 1; k <= 200; k++) fantomes.push(basHaut + ((pvA - basHaut) * k) / 201)
        pl.splice(0, pl.length, ...[...pl, ...fantomes, diag.order].sort((a, b) => a - b).filter((v, i, t) => i === 0 || v !== t[i - 1]))
        diag.plancherVerrou = diag.order
        const job = { ids: traits.map((s) => s.id), prof: null, etat: null }
        tuiles.gommesEnTete(job)
        if (job.etat === null) return { etatNul: true }
        const etiquette = new Map()
        for (let k = 0; k < job.ids.length; k++) etiquette.set(job.ids[k], { regime: job.etat[k] & 7, etiq: (job.etat[k] >> 5) & 0x7f })
        return {
          planchers: pl.length,
          barres: avantA.map((s) => etiquette.get(s.id)),
          oranges: oranges.map((s) => etiquette.get(s.id)),
          diag: etiquette.get(diag.id),
        }
      })
      const okT = r && !r.absent && !r.etatNul && r.oranges.length > 0 && r.diag.regime === 4 && r.diag.etiq >= 1 &&
        [...r.oranges, ...r.barres].every((o) => o.regime === 2 && r.diag.etiq > o.etiq)
      j.cas('T · 200 planchers FANTÔMES sous l’ère des oranges : le seuil de la diagonale (sa propre ère, domaine VIDE) reste AU-DESSUS de l’étiquette de toute encre (oranges, barres)',
        'seuil diag > étiq. de toute encre', r, okT)
      j.cas('T · aucune erreur de page', '0', erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
    /* T2 — fantômes INTERCALÉS (garde B4 bis) : un fantôme entre deux traits
     * vivants les met dans deux ères, toutes deux présentes. 130 traits du semis,
     * un fantôme entre chaque paire : 130 ères présentes. Le dernier trait devient
     * verrouillé dans sa propre ère (domaine vide) ; un rang par ère, même dense,
     * plafonnait tout à 127 et le confondait avec l'encre des ères 126 et plus. */
    {
      const s2 = await ouvrir({ base: URL_TESTE, w: W, h: H, query: '?seed=200' })
      try {
        await frame(s2.page, 4)
        const r2 = await E(s2.page, () => {
          const X = window.__encre
          const tuiles = X.tiles
          if (typeof tuiles.gommesEnTete !== 'function') return { absent: true }
          const lid = X.strokes.find((s) => !s.deleted && !s.erase)?.layerId
          const traits = X.strokes.filter((s) => !s.deleted && !s.erase && s.layerId === lid).sort((a, b) => a.order - b.order).slice(0, 130)
          if (traits.length < 130) return { trop: traits.length }
          const pl = X.layers.planchersDe(lid)
          const fantomes = []
          for (let k = 1; k < traits.length; k++) fantomes.push((traits[k - 1].order + traits[k].order) / 2)
          const verrou = traits[traits.length - 1]
          // Un second verrouillé au plancher AU MILIEU des ères (garde B4 bis) :
          // l'encre au-dessus de son plancher doit l'atteindre, celle en dessous non.
          const milieu = traits[traits.length - 2]
          const pMilieu = traits[65].order
          pl.splice(0, pl.length, ...[...pl, ...fantomes, verrou.order, pMilieu].sort((a, b) => a - b).filter((v, i, t) => i === 0 || v !== t[i - 1]))
          verrou.alphaLocked = true
          verrou.plancherVerrou = verrou.order
          milieu.alphaLocked = true
          milieu.plancherVerrou = pMilieu
          const job = { ids: traits.map((s) => s.id), prof: null, etat: null }
          tuiles.gommesEnTete(job)
          if (job.etat === null) return { etatNul: true }
          let maxEncre = -1, nEncre = 0, seuil = -1, seuilMilieu = -1
          const encre = new Map()
          for (let k = 0; k < job.ids.length; k++) {
            const reg = job.etat[k] & 7
            const et = (job.etat[k] >> 5) & 0x7f
            if (job.ids[k] === verrou.id) seuil = reg === 4 ? et : -2
            else if (job.ids[k] === milieu.id) seuilMilieu = reg === 4 ? et : -2
            else if (reg === 2) { nEncre++; encre.set(job.ids[k], et); if (et > maxEncre) maxEncre = et }
          }
          let dessus = 0, dessous = 0, fautes = 0
          for (const t of traits) {
            if (!encre.has(t.id)) continue
            const et = encre.get(t.id)
            if (t.order >= pMilieu) { dessus++; if (et < seuilMilieu) fautes++ } else { dessous++; if (et >= seuilMilieu) fautes++ }
          }
          return { planchers: pl.length, encre: nEncre, maxEncre, seuil, seuilMilieu, dessus, dessous, fautes }
        })
        j.cas('T2 · 129 fantômes INTERCALÉS entre 130 ères d’encre vivante : le seuil du verrouillé (domaine vide) reste AU-DESSUS de toute encre',
          'seuil > max étiquette d’encre', r2, r2 && !r2.absent && !r2.etatNul && r2.encre === 128 && r2.seuil >= 1 && r2.seuil > r2.maxEncre)
        j.cas('T2 · un verrouillé au plancher AU MILIEU des 130 ères : toute encre au-dessus de son plancher l’atteint, toute encre en dessous non',
          '0 faute · encre des deux côtés', r2, r2 && !r2.absent && r2.seuilMilieu >= 1 && r2.dessus > 0 && r2.dessous > 0 && r2.fautes === 0)
        j.cas('T2 · aucune erreur de page', '0', s2.erreurs.slice(0, 3), s2.erreurs.length === 0)
      } finally {
        await s2.fermer()
      }
    }
  }

  /* D — le trait DOUX sous verrou (Aérographe) */
  {
    // `labo=1` : l'Aérographe est une brosse expérimentale (D1), hors de la grille sans lui.
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query: (QUERY ? QUERY + '&' : '?') + 'labo=1' })
    try {
      const { T, M, ref } = await construire(page, cdp, true)
      const doux = await E(page, () => window.__encre.strokes.some((s) => !s.deleted && s.alphaLocked && s.brush?.couverture !== undefined))
      j.cas('D · prémisse : la diagonale est un trait DOUX sous verrou, la sonde de la référence est bleue', 'doux · bleu',
        { doux, sonde: nature(pixel(ref, SONDE)) }, doux && nature(pixel(ref, SONDE)) === 'bleu')
      await E(page, () => window.__encre.encreExporter(false))
      const b64 = await E(page, () => window.__encre.encreOctets())
      await E(page, (b) => window.__encre.encreImporter(b), fusionner(b64, T, M, false))
      await frame(page, 6)
      const sansD = await capture(page, cdp)
      j.cas('CONTRE-PREUVE — DOUX fusionné sans plancher, la sonde lue « bleue »', 'bleu (doit tomber)', nature(pixel(sansD, SONDE)),
        nature(pixel(sansD, SONDE)) === 'bleu', { contrePreuve: true })
      await E(page, (b) => window.__encre.encreImporter(b), fusionner(b64, T, M, true))
      await frame(page, 6)
      const avecD = await capture(page, cdp)
      j.cas('D · DOUX fusionné AVEC le plancher : la sonde reste BLEUE', 'bleu', nature(pixel(avecD, SONDE)), nature(pixel(avecD, SONDE)) === 'bleu')
      const gD = await glEtat(page)
      j.cas('D · état GL propre', 'propre', gD, gD.test === false && (gD.masque & 0xff) === 0xff)
      j.cas('D · aucune erreur de page', '0', erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
