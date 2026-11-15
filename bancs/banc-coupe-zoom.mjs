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
 * SEUIL DE LA LOUPE : chaque mesure publie `A` (= `aChamp` : écart max de l'origine du
 * morceau au centre de vue, × zoom). Jusqu'à f64-a, un morceau à région n'avait pas de
 * loupe et les mesures au-delà du seuil (10⁵) étaient relevées sans verdict ; elles sont
 * jugées depuis (cf. plus bas).
 * Un ÉTAGE PROFOND (×10¹², nd ≥ 1) refait la scène, zooms ×50 et ×500 relatifs.
 *
 * ═══ f64-a — LA POSITION DU BORD DE COUPE AU ZOOM PROFOND ═══
 * Depuis f64-a, un morceau prend une LOUPE au-delà du seuil, et son éventail est ramené
 * dans le repère ancré (`regionAncree`). Les sondes au-delà du seuil sont donc JUGÉES
 * (seul le régime d'arête, `zoomₐ` ≥ 2⁴⁷, resterait en information — non atteint ici).
 * Et pour CHAQUE morceau, racine et étage profond, le point du bord de coupe est lu sur
 * le CONTOUR DU DOCUMENT (l'arête de `region.poly` qui coupe la ligne du trait, `y = 0`
 * local), la vue zoomée ×10⁴ à ×10⁸ ANCRÉE sur lui : 20 px écran de part et d'autre, le
 * long de la normale, l'encre du morceau d'un côté, le papier de l'autre ; retour à ×1
 * au pixel. CONTRE-PREUVE : `regionsLoupeSabotage(true)` (l'éventail non recalé) — la
 * position à ×10⁶ DOIT tomber.
 *
 * ═══ GARDE f64-a ═══
 *  - GLISSER un morceau sous loupe (×10⁵, posé dans son bout, 10 pas de 20 px) : AUCUNE
 *    pose ni retessellation de loupe pendant le geste, jamais une frame sans encre sous
 *    la pointe, et au relâché le bord de coupe (contour du document) à sa nouvelle place.
 *    CP : `regionsLoupeSabotage({ retirerAuGlisse, sansGelGeste })` — le code d'avant la
 *    garde, puis chaque moitié du remède (ancre translatée ; gel de `refreshVisible`)
 *    retirée seule : chacune rougit.
 *  - LES FLÈCHES (⇧→ × 6) sur le même morceau : même contrat pendant la salve (0 pose,
 *    0 rendu, 0 retessellation), UN recalage à sa fin, bord à sa place. CP :
 *    `{ sansGelGeste: true }` — une retessellation par flèche.
 *  - UN MORCEAU VIDE DANS SA FENÊTRE : le « dedans » descendu, vu ×10⁵ à 10 px de dessin
 *    à gauche de son bord (sur la ligne de son parent, hors de sa région) : loupe posée,
 *    mesh non dessiné, PAPIER à l'écran. CP : `{ videCommeNul: true }` — le parent
 *    entier s'y dessine.
 *  - OSCILLATION au bord de la vue : la vue posée sur le bord gauche de la boîte visible du
 *    « dedans », puis 10 allers-retours d'un demi-écran dehors / dedans : au plus une pose,
 *    aucun rendu, puis 30 frames immobiles sans travail de loupe (n°33). CP : `{
 *    sortieSurVisible: true }` (la sortie jugée sur l'encre visible, comme l'entrée).
 * CONTRE-PREUVE : `regionsMontageSabotage(true)` (l'ancienne marge) — les sondes de BORD
 * à ×50 et au-delà DOIVENT tomber (papier).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ node bancs/banc-coupe-zoom.mjs
 */
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { bougerPointe, choisirModeSelection, choisirOutil, contour, reglerTaille } from './pilote.mjs'

process.env.ENCRE_HEADED = '0'
const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:coupe-zoom — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const ZOOMS = [2, 10, 50, 500, 2000, 20000]
const ZOOMS_BORD = [1e4, 1e5, 1e6, 1e7, 1e8]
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

/**
 * LE POINT DU BORD DE COUPE d'un morceau, lu sur le CONTOUR DU DOCUMENT : l'arête de son
 * maillon qui coupe la ligne du trait (`y = 0` local, le trait est horizontal depuis son
 * origine) au plus petit `x > 0` — l'arête gauche du lasso, à ~30 px de dessin de
 * l'origine — ou, `droite`, au plus grand : l'arête droite, à ~210 px (l'erreur f32
 * d'un rendu non ancré y est ~7 fois plus grande : la sonde la plus discriminante). En px écran à la pose
 * courante (nœud du morceau), avec la normale unitaire tournée vers la GAUCHE (le bout du
 * trait : le côté du « dehors »).
 */
const bordDe = (page, id, droite = false) => page.evaluate(([i, dr]) => {
  const E = window.__encre
  const s = E.strokes[i]
  const c = E.camera
  const p = s.region.poly
  const n = p.length / 2
  let b = null
  for (let k = 0; k < n; k++) {
    const ax = p[2 * k]
    const ay = p[2 * k + 1]
    const bx = p[2 * ((k + 1) % n)]
    const by = p[2 * ((k + 1) % n) + 1]
    if (ay > 0 === by > 0) continue
    const x = ax + ((bx - ax) * ay) / (ay - by)
    if (x > 0 && (b === null || (dr ? x > b.x : x < b.x))) b = { x, ex: bx - ax, ey: by - ay }
  }
  if (b === null) return null
  const wx = s.originX + b.x / s.drawZoom
  const wy = s.originY
  let sx
  let sy
  if ((s.nd ?? 0) === 0) {
    sx = c.worldToScreenX(wx, wy)
    sy = c.worldToScreenY(wx, wy)
  } else {
    if (!c.noeudVersEcran(wx, wy, s.nd)) return null
    sx = c.ecrX
    sy = c.ecrY
  }
  const l = Math.hypot(b.ex, b.ey)
  let nx = b.ey / l
  let ny = -b.ex / l
  if (nx > 0) {
    nx = -nx
    ny = -ny
  }
  return { sx, sy, nx, ny, lx: b.x }
}, [id, droite])

/** La POSITION du bord d'un morceau, zoomée ×10⁴ à ×10⁸ ancrée sur le point de bord :
 * 20 px écran de part et d'autre le long de la normale — l'encre du côté du morceau, le
 * papier de l'autre. `gauche` : le morceau est à gauche du bord (le « dehors »). */
async function seriePosition(j, page, nom, piece, id, gauche, zooms, base, papier, dRef, ref, o = {}) {
  const b = await bordDe(page, id, o.droite === true)
  if (b === null) {
    j.cas(`(P) ${nom} · ${piece} · point du bord de coupe sur le contour`, 'trouvé', 'introuvable', false)
    return
  }
  const lire = async (x, y) => {
    const X = Math.round(x)
    const Y = Math.round(y)
    const img = await capture(page, { x: X - 2, y: Y - 2, width: 5, height: 5 })
    return couverture(img, X, Y, papier, dRef, X - 2, Y - 2)
  }
  const sg = gauche ? 1 : -1
  for (const z of zooms) {
    await zoomer(page, b.sx, b.sy, base * z)
    const enc = await lire(b.sx + sg * 20 * b.nx, b.sy + sg * 20 * b.ny)
    const pap = await lire(b.sx - sg * 20 * b.nx, b.sy - sg * 20 * b.ny)
    const a = await aDe(page, id)
    const loupe = await page.evaluate((i) => window.__encre.strokes[i].loupe === true, id)
    const juste = enc >= 0.9 && pap <= 0.1
    const libelle = `${nom} · ${piece} · POSITION du bord ${o.droite ? 'DROIT' : 'gauche'} de la coupe · ×${z.toExponential(0)}`
    const obtenu = `encre (côté morceau) ${enc.toFixed(3)} · papier (autre côté) ${pap.toFixed(3)} · A = ${a === null ? '?' : a.toExponential(1)} · loupe ${loupe}`
    if (o.cp) j.cas(`CP · ${libelle} — éventail non recalé`, 'encre ≥ 0,9 du côté du morceau ET papier ≤ 0,1 de l’autre', obtenu, juste, { contrePreuve: true })
    else j.cas(libelle, 'encre ≥ 0,9 du côté du morceau ET papier ≤ 0,1 de l’autre (20 px écran)', obtenu, juste)
  }
  await zoomer(page, b.sx, b.sy, base)
  if (o.cp) return
  const apres = await capture(page)
  let diff = 0
  for (let y = 70; y < H - 10; y++) for (let x = 70; x < W - 10; x++) {
    const i = (y * W + x) * 4
    if (Math.max(Math.abs(apres.px[i] - ref.px[i]), Math.abs(apres.px[i + 1] - ref.px[i + 1]), Math.abs(apres.px[i + 2] - ref.px[i + 2])) > 40) diff++
  }
  j.cas(`${nom} · ${piece} · POSITION ${o.droite ? 'DROITE' : 'gauche'} · retour à ×1 : l’écran d’avant le zoom`, '0 pixel à plus de 40 d’écart', `${diff} px`, diff === 0)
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
    if (o.cp && z >= 50 && sd.nom.includes('BORD')) j.cas(`CP · ${libelle} — ancienne marge`, 'encre ≥ 0,9', obtenu, juste, { contrePreuve: true })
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
    // f64-a — la POSITION du bord de coupe, ×10⁴ à ×10⁸, dans chaque morceau.
    await seriePosition(j, page, 'racine', 'dehors', dehors.id, true, ZOOMS_BORD, 1, papier, dRef, ref)
    await seriePosition(j, page, 'racine', 'dedans', dedans.id, false, ZOOMS_BORD, 1, papier, dRef, ref)
    await seriePosition(j, page, 'racine', 'dehors', dehors.id, false, ZOOMS_BORD, 1, papier, dRef, ref, { droite: true })
    await seriePosition(j, page, 'racine', 'dedans', dedans.id, true, ZOOMS_BORD, 1, papier, dRef, ref, { droite: true })
    // CONTRE-PREUVE : l'éventail NON recalé sous loupe — la position tombe.
    await page.evaluate(() => window.__encre.regionsLoupeSabotage?.(true))
    try {
      await seriePosition(j, page, 'racine', 'dehors', dehors.id, true, [1e6], 1, papier, dRef, ref, { cp: true })
      await seriePosition(j, page, 'racine', 'dehors', dehors.id, false, [1e6], 1, papier, dRef, ref, { cp: true, droite: true })
    } finally {
      await page.evaluate(() => window.__encre.regionsLoupeSabotage?.(false))
      await dodo(page, 400)
    }

    // ═══ GARDE f64-a — GLISSER un morceau SOUS LOUPE (majeur) ═══
    const sonde = () => page.evaluate(() => { const R = window.__encre.reancrage(); return { poses: R.poses, retess: R.retess + R.retessFenetre, rendus: R.rendus } })
    // Le morceau SÉLECTIONNÉ est teinté (surbrillance de sélection) : pendant le geste,
    // « de l'encre sous la pointe » = la couleur lue sous la pointe juste après le clic
    // (à 40 près), jamais le papier.
    const rgb = async (x, y) => {
      const X = Math.round(x)
      const Y = Math.round(y)
      const img = await capture(page, { x: X - 2, y: Y - 2, width: 5, height: 5 })
      const i = (2 * img.w + 2) * 4
      return [img.px[i], img.px[i + 1], img.px[i + 2]]
    }
    const ecart = (a, b) => Math.max(...[0, 1, 2].map((k) => Math.abs(a[k] - b[k])))
    const lire1 = async (x, y) => {
      const X = Math.round(x)
      const Y = Math.round(y)
      const img = await capture(page, { x: X - 2, y: Y - 2, width: 5, height: 5 })
      return couverture(img, X, Y, papier, dRef, X - 2, Y - 2)
    }
    const glisser = async (cp, fleches = false) => {
      // la vue ×10⁵ ancrée sur le BORD gauche de la coupe du « dehors » ; la pointe se pose
      // 20 px dans le morceau et glisse de 10 × 6 px vers la droite (le bord reste à l'écran)
      const b0 = await bordDe(page, dehors.id)
      await zoomer(page, b0.sx, b0.sy, 1e5)
      const b = await bordDe(page, dehors.id)
      const P = { x: Math.round(b.sx + 20 * b.nx), y: Math.round(b.sy + 20 * b.ny) }
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await geste(cdp, [[P.x, P.y], [P.x, P.y]], { type: 'pen' })
      await dodo(page, 400)
      const teinte = await rgb(P.x, P.y)
      const pre = await page.evaluate((i) => ({ sel: window.__encre.selectionIds?.() ?? [], loupe: window.__encre.strokes[i].loupe === true }), dehors.id)
      const nom = cp ? `CP · racine · GLISSER sous loupe — ${cp}` : fleches ? 'racine · FLÈCHES (⇧→ × 6) sur un morceau sous loupe (×10⁵)' : 'racine · GLISSER un morceau sous loupe (×10⁵)'
      if (!cp && !fleches) j.cas('(P) racine · glisser : le « dehors » est sous loupe, sélectionné seul (clic), teinté sous la pointe', 'loupe vraie, sélection = [dehors], teinte ≠ papier',
        JSON.stringify({ ...pre, teinte }), pre.loupe && pre.sel.length === 1 && pre.sel[0] === dehors.id && ecart(teinte, papier) > 60)
      const c0 = await sonde()
      let sansEncre = 0
      const vus = []
      if (fleches) {
        // la salve de flèches : 6 × 10 px écran, l'encre relue sous la place d'origine
        // décalée d'autant (le point du morceau qui était sous la pointe)
        await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
        for (let k = 1; k <= 6; k++) {
          await page.keyboard.press('Shift+ArrowRight')
          await frame(page, 2)
          const c = await rgb(P.x + 10 * k, P.y)
          if (ecart(c, teinte) > 40) { sansEncre++; vus.push(c) }
        }
      } else {
        await geste(cdp, [[P.x, P.y]], { type: 'pen', sansRelache: true })
        for (let k = 1; k <= 10; k++) {
          await bougerPointe(cdp, P.x + 6 * k, P.y)
          await frame(page, 2)
          const c = await rgb(P.x + 6 * k, P.y)
          if (ecart(c, teinte) > 40) { sansEncre++; vus.push(c) }
        }
      }
      const c1 = await sonde()
      if (!fleches) await relacher(cdp, P.x + 60, P.y)
      await dodo(page, 700)
      const c2 = await sonde()
      const pendant = { poses: c1.poses - c0.poses, retess: c1.retess - c0.retess, rendus: c1.rendus - c0.rendus, framesSansEncre: sansEncre, vus: vus.slice(0, 2) }
      if (cp) j.cas(nom, 'doit tomber : 0 pose, 0 rendu, 0 retessellation pendant le geste', JSON.stringify(pendant), pendant.poses === 0 && pendant.rendus === 0 && pendant.retess === 0, { contrePreuve: true })
      else {
        if (fleches) {
          j.cas(nom + ' : aucun travail de loupe PENDANT la salve, jamais une frame sans encre', '0 pose, 0 rendu, 0 retessellation, 0 frame sans encre (6 pas)', JSON.stringify(pendant),
            pendant.poses === 0 && pendant.rendus === 0 && pendant.retess === 0 && sansEncre === 0)
          // la salve se referme seule (500 ms sans flèche, `endNudge`) : la passe d'après
          // recale la loupe, une fois
          const fin = { poses: c2.poses - c1.poses, rendus: c2.rendus - c1.rendus, retess: c2.retess - c1.retess }
          // (l'ancre translatée de 60 px écran a quitté sa grille : le recalage est DÛ —
          // 0 dirait que la passe de fin n'a pas eu lieu, `endSelectionDrag`)
          j.cas('racine · flèches : à la FIN de la salve, la loupe se recale UNE fois', '0 pose, 0 rendu, 1 retessellation', JSON.stringify(fin),
            fin.poses === 0 && fin.rendus === 0 && fin.retess === 1)
        } else j.cas(nom + ' : aucun travail de loupe PENDANT le geste, jamais une frame sans encre sous la pointe', '0 pose, 0 rendu, 0 retessellation, 0 frame sans encre (10 pas de 6 px)', JSON.stringify(pendant),
          pendant.poses === 0 && pendant.rendus === 0 && pendant.retess === 0 && sansEncre === 0)
        // AU RELÂCHÉ (sélection encore teintée) : le bord du DOCUMENT a avancé de 60 px, et
        // l'écran le dit — teinte côté morceau, pas de teinte de l'autre côté
        const b1 = await bordDe(page, dehors.id)
        const tIn = await rgb(b1.sx + 20 * b1.nx, b1.sy + 20 * b1.ny)
        const tOut = await rgb(b1.sx - 20 * b1.nx, b1.sy - 20 * b1.ny)
        j.cas((fleches ? 'racine · flèches : APRÈS LA SALVE' : 'racine · glisser : AU RELÂCHÉ') + ', le bord de coupe a suivi la pointe (document) et l’écran le montre', 'Δbord = 60 ± 1 px, teinte à 20 px côté morceau, pas de l’autre',
          JSON.stringify({ dBord: +(b1.sx - b.sx).toFixed(2), tIn, tOut }), Math.abs(b1.sx - b.sx - 60) <= 1 && ecart(tIn, teinte) <= 40 && ecart(tOut, teinte) > 40)
        // VALIDÉ puis désélectionné : encre / papier vrais de part et d'autre du bord
        await page.keyboard.press('Enter')
        await dodo(page, 500)
        for (let i = 0; i < 3; i++) { if ((await page.evaluate(() => (window.__encre.selectionIds?.() ?? []).length)) === 0) break; await page.keyboard.press('Escape'); await frame(page, 2) }
        await dodo(page, 500)
        const c3 = await sonde()
        const apres = { poses: c3.poses - c1.poses, retess: c3.retess - c1.retess, auRelache: { poses: c2.poses - c1.poses, retess: c2.retess - c1.retess } }
        j.cas((fleches ? 'racine · flèches' : 'racine · glisser : relâché') + ' puis validé, la loupe se recale UNE fois, dès la fin du geste', '0 pose ; 1 retessellation à la fin du geste, aucune de plus à la validation', JSON.stringify(apres),
          apres.poses === 0 && apres.retess === 1 && apres.auRelache.retess === 1)
        const b2 = await bordDe(page, dehors.id)
        const enc = await lire1(b2.sx + 20 * b2.nx, b2.sy + 20 * b2.ny)
        const pap = await lire1(b2.sx - 20 * b2.nx, b2.sy - 20 * b2.ny)
        j.cas((fleches ? 'racine · flèches' : 'racine · glisser') + ' : validé, le bord de coupe est à sa nouvelle place (20 px de part et d’autre)', 'Δbord = 60 ± 1 px, encre ≥ 0,9 côté morceau, papier ≤ 0,1 de l’autre',
          JSON.stringify({ dBord: +(b2.sx - b.sx).toFixed(2), enc: +enc.toFixed(3), pap: +pap.toFixed(3) }), Math.abs(b2.sx - b.sx - 60) <= 1 && enc >= 0.9 && pap <= 0.1)
      }
      for (let i = 0; i < 3; i++) { if ((await page.evaluate(() => (window.__encre.selectionIds?.() ?? []).length)) === 0) break; await page.keyboard.press('Escape'); await frame(page, 2) }
      await zoomer(page, b.sx, b.sy, 1)
      await dodo(page, 400)
    }
    await glisser(false)
    await glisser(false, true)
    // CONTRE-PREUVES : le code d'avant la garde (loupe rendue au glissé, pas de gel), puis
    // chacune des deux moitiés du remède retirée seule — chacune DOIT rougir.
    for (const [cp, sab, fleches] of [
      ['code d’avant la garde (loupe rendue, pas de gel)', { retirerAuGlisse: true, sansGelGeste: true }],
      ['ancre NON translatée (loupe rendue au premier pas)', { retirerAuGlisse: true }],
      ['refreshVisible NON gelé (l’ancre translatée se recale)', { sansGelGeste: true }],
      ['FLÈCHES, refreshVisible NON gelé pendant la salve', { sansGelGeste: true }, true],
    ]) {
      await page.evaluate((o) => window.__encre.regionsLoupeSabotage?.(o), sab)
      try {
        await glisser(cp, fleches === true)
      } finally {
        await page.evaluate(() => window.__encre.regionsLoupeSabotage?.({}))
        await dodo(page, 400)
      }
    }

    // ═══ GARDE f64-a — UN MORCEAU VIDE DANS SA FENÊTRE (mineur 3) ═══
    const vide = async (cp) => {
      // le « dedans » descendu : sa ligne à y = 340, son bord gauche à x ≈ 330,5 ; à 10 px
      // de dessin à gauche, sur la ligne de son PARENT mais hors de sa région
      const Q = { x: 320, y: 340 }
      const v0 = await page.evaluate(() => window.__encre.regions().videsLoupe ?? 0)
      await zoomer(page, Q.x, Q.y, 1e5)
      const r = await page.evaluate(([i, v]) => {
        const E = window.__encre
        const s = E.strokes[i]
        return { loupe: s.loupe === true, rendu: s.mesh ? s.mesh.renderable !== false : null, videsLoupe: (E.regions().videsLoupe ?? 0) - v }
      }, [dedans.id, v0])
      const img = await capture(page, { x: Q.x - 2, y: Q.y - 2, width: 5, height: 5 })
      const c = couverture(img, Q.x, Q.y, papier, dRef, Q.x - 2, Q.y - 2)
      if (cp) j.cas('CP · racine · morceau VIDE dans sa fenêtre dessiné sans test', 'doit tomber : papier ≤ 0,1', `couverture ${c.toFixed(3)} · ${JSON.stringify(r)}`, c <= 0.1, { contrePreuve: true })
      else j.cas('racine · morceau VIDE dans sa fenêtre (×10⁵, hors de sa région, sur la ligne de son parent)', 'loupe posée, mesh non dessiné, vides +≥1, papier ≤ 0,1 à l’écran',
        `couverture ${c.toFixed(3)} · ${JSON.stringify(r)}`, r.loupe && r.rendu === false && r.videsLoupe >= 1 && c <= 0.1)
      await zoomer(page, Q.x, Q.y, 1)
      await dodo(page, 400)
    }
    await vide(false)
    await page.evaluate(() => window.__encre.regionsLoupeSabotage?.({ videCommeNul: true }))
    try {
      await vide(true)
    } finally {
      await page.evaluate(() => window.__encre.regionsLoupeSabotage?.({}))
      await dodo(page, 400)
    }

    // ═══ GARDE f64-a — OSCILLATION au bord de la vue (mineur 3, n°33) ═══
    const osciller = async (cp) => {
      // la vue ×10⁵ CENTRÉE sur le bord gauche de la boîte VISIBLE du « dedans » (sur sa
      // ligne) ; un demi-écran plus 10 % de pan la fait sortir de la vue, pas de la marge
      const B = await page.evaluate((i) => {
        const E = window.__encre
        const s = E.strokes[i]
        const c = E.camera
        return { x: c.worldToScreenX(s.wx0, s.originY), y: c.worldToScreenY(s.wx0, s.originY) }
      }, dedans.id)
      await zoomer(page, B.x, B.y, 1e5)
      // le SENS du pan qui pousse la boîte visible hors de la vue (son bord gauche passé
      // à droite de l'écran), lu puis défait avant de compter
      const bordX = () => page.evaluate((i) => { const E = window.__encre; const s = E.strokes[i]; return E.camera.worldToScreenX(s.wx0, s.originY) }, dedans.id)
      // centrer le bord (le zoom l'a gardé à son x de ×1), sens lu sur la caméra
      const bx = await bordX()
      await page.evaluate((d) => window.__encre.camera.panDirect(d, 0), W / 2 - bx)
      if (Math.abs((await bordX()) - W / 2) > 2) await page.evaluate((d) => window.__encre.camera.panDirect(d, 0), -2 * (W / 2 - bx))
      await frame(page, 6)
      await page.evaluate(() => window.__encre.camera.panDirect(0.6 * window.innerWidth, 0))
      const sg = (await bordX()) > W ? 1 : -1
      await page.evaluate(() => window.__encre.camera.panDirect(-0.6 * window.innerWidth, 0))
      await frame(page, 6)
      const d0 = await sonde()
      const loupe0 = await page.evaluate((i) => window.__encre.strokes[i].loupe === true, dedans.id)
      let hors = 0
      for (let k = 0; k < 10; k++) {
        await page.evaluate((v) => window.__encre.camera.panDirect(v * 0.6 * window.innerWidth, 0), k % 2 === 0 ? sg : -sg)
        await frame(page, 3)
        if (k % 2 === 0 && (await bordX()) > W + 32) hors++
      }
      const d1 = await sonde()
      await frame(page, 30)
      const d2 = await sonde()
      const r = { loupe0, horsDeVue: hors, pendant: { poses: d1.poses - d0.poses, rendus: d1.rendus - d0.rendus }, immobile: { poses: d2.poses - d1.poses, rendus: d2.rendus - d1.rendus, retess: d2.retess - d1.retess } }
      const stable = loupe0 && hors === 5 && r.pendant.poses <= 1 && r.pendant.rendus === 0 && r.immobile.poses === 0 && r.immobile.rendus === 0 && r.immobile.retess === 0
      if (cp) j.cas('CP · racine · OSCILLATION au bord de la vue — sortie jugée sur la vue même (sans la bande d’un écran)', 'doit tomber : une pose et un rendu par passage', JSON.stringify(r), stable, { contrePreuve: true })
      else j.cas('racine · OSCILLATION au bord de la vue : 10 allers-retours d’un demi-écran sur le bord de la boîte visible',
        'loupe posée au départ, boîte visible hors de la vue 5 fois ; pendant : ≤ 1 pose, 0 rendu ; puis 30 frames immobiles : 0 pose, 0 rendu, 0 retessellation', JSON.stringify(r), stable)
      if (!cp) {
        // ... et la loupe ne TIENT pas sa place au-delà de la bande : trois écrans plus
        // loin (même zoom), elle est rendue (les 24 places du plafond, `plafond-pan`)
        await page.evaluate((v) => window.__encre.camera.panDirect(v * 3 * window.innerWidth, 0), sg)
        await dodo(page, 400)
        const d3 = await sonde()
        const loin = { loupe: await page.evaluate((i) => window.__encre.strokes[i].loupe === true, dedans.id), rendus: d3.rendus - d2.rendus }
        j.cas('racine · OSCILLATION : trois écrans plus loin, la loupe du morceau quitté est rendue (elle ne tient pas une place du plafond)', 'loupe fausse, 1 rendu',
          JSON.stringify(loin), !loin.loupe && loin.rendus === 1)
        await page.evaluate((v) => window.__encre.camera.panDirect(v * 3 * window.innerWidth, 0), -sg)
        await dodo(page, 400)
      }
      await zoomer(page, B.x, B.y, 1)
      await dodo(page, 400)
    }
    await osciller(false)
    await page.evaluate(() => window.__encre.regionsLoupeSabotage?.({ sortieSurVisible: true }))
    try {
      await osciller(true)
    } finally {
      await page.evaluate(() => window.__encre.regionsLoupeSabotage?.({}))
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
    await seriePosition(j, page, 'profond', 'dehors', p.dehors.id, true, ZOOMS_BORD, zP, papier, dRef, refP)
    await seriePosition(j, page, 'profond', 'dedans', p.dedans.id, false, ZOOMS_BORD, zP, papier, dRef, refP)
    await seriePosition(j, page, 'profond', 'dehors', p.dehors.id, false, ZOOMS_BORD, zP, papier, dRef, refP, { droite: true })
    await seriePosition(j, page, 'profond', 'dedans', p.dedans.id, true, ZOOMS_BORD, zP, papier, dRef, refP, { droite: true })

    j.cas('aucune erreur de page', '0 pageerror', erreurs.length, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
