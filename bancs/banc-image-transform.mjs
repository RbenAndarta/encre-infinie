/**
 * BANC DE LA TRANSFORMATION D'UNE PHOTO (calque-image, tranche T6 ;
 * `docs/calque-image/spec.md` § 1.4, § 2.2-2.3, § 9 T6).
 *
 * Mesuré par de VRAIS gestes et les vrais boutons de la barre (headless) :
 *  N. JAMAIS DE PHOTOCOPIE DE PHOTOCOPIE : 50 transformations successives
 *     (48 × « ↻ 45° », 2 × « Retourner H » : la transformation nette est
 *     l'identité) — la photo à l'écran ≡ celle d'avant (≤ 1/255), la matrice à
 *     1e−9 près ; 50 ⌘Z la rendent AU BIT, 50 ⇧⌘Z rendent l'après AU BIT.
 *  X. DISTORT ≡ L'ORACLE : le coin tiré par le vrai geste ; chaque pixel de la
 *     photo à l'écran ≡ l'oracle CPU f64 (pixel → monde → px de dessin → inverse
 *     de l'homographie → le texel de la texture analytique), ≤ 2/255 hors liseré.
 *  A. AJUSTER À L'ÉCRAN et TAILLE RÉELLE, à ×1 et à ×10¹² (photo insérée par T5,
 *     dans le nœud du regard) : Magnétisme éteint → la photo couvre la vue aux
 *     quatre bords (≤ 1 px) ; allumé → proportions gardées, deux bords touchés,
 *     centrée ; Taille réelle → 1 texel = 1 px machine (±1e−3) ; ⌘Z au bit.
 *  I. INTERPOLATION : Lisse → Net au bouton, libellé suivi, ⌘Z au bit.
 *  P. LA PIOCHE SENSIBLE À LA TRANSPARENCE : un trait sous un coin TRANSPARENT d'une
 *     photo détourée — le tap là prend le TRAIT ; au centre opaque, la photo.
 *  L. LE LASSO : un petit lasso autour du SEUL centre prend la photo entière ; un
 *     lasso sur un coin (sans le centre, < 50 % de l'aire) ne la prend pas.
 *  V. LE VERROU DE CALQUE : un tap sur la photo d'un calque verrouillé ne prend
 *     rien et le DIT (déjà vrai avant T6 — garde du calque actif au posé : ce cas
 *     garde l'acquis, comme N et X, que T2/T3 tenaient déjà).
 *  A92. LA BARRE ROUVERTE TIENT : pendant les 50 taps de N, la boîte entre dans la
 *     bande basse et en sort à chaque ↻45° — rouverte UNE fois à la pastille, la
 *     barre ne se replie plus sous le doigt (≤ 1 dépliage) ; aucun clic de barre
 *     n'est rejoué (un rejeu masquait le défaut : il est compté comme un échec).
 * Contre-preuves : `__encre.imageSabotage` (`piocheOpaque`, `lassoCoinsSeuls`),
 * `__encre.barreSabotage.loquetFrame` (l'ancien loquet d'une frame).
 * Témoin : `ENCRE_URL_TEMOIN` — cd0407e (sans T6) pour T6, e10bd01 pour A92 — ROUGE.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-image-transform.mjs
 */
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, cliquerBarreSelection, contour, obstacle, reglerAccrochage } from './pilote.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-transform — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/* ─────────────── les photos, ANNONCÉES avant toute mesure ─────────────── */

/** N : dégradé + damier de 8 texels — un rééchantillonnage s'y verrait tout de suite. */
const texelN = (x, y) => [40 + Math.round((180 * x) / 255), 40 + Math.round((150 * y) / 191), (((x >> 3) + (y >> 3)) & 1) === 1 ? 200 : 60]
const IMG_N = png(256, 192, (x, y) => [...texelN(x, y), 255], { alpha: false })
/** X : la texture ANALYTIQUE de l'oracle (linéaire : l'interpolation bilinéaire y est exacte). */
const formuleX = (u, v) => [30 + 0.6 * u, 40 + 0.8 * v, 100 + 0.3 * (u + v)]
const IMG_X = png(256, 192, (x, y) => [...formuleX(x, y).map(Math.round), 255], { alpha: false })
/** A : 400 × 300, une couleur. */
const IMG_A = png(400, 300, () => [90, 140, 200, 255], { alpha: false })
/** P : 200² détourée — disque opaque (r < 70), transparente ailleurs. */
const IMG_P = png(200, 200, (x, y) => (Math.hypot(x + 0.5 - 100, y + 0.5 - 100) < 70 ? [220, 120, 40, 255] : [0, 0, 0, 0]))

/* ───────────────────────────── outillage ───────────────────────────── */

const b64 = (buf) => buf.toString('base64')
const api = (page, nom, entree = {}) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
const importer = (page, buf, nom) => page.evaluate(([b, n]) => window.__encre.images.importer(b, n, 'image/png'), [b64(buf), nom])
const poser = (page, o) => page.evaluate((p) => window.__encre.poserImage(p), o)
const image = (page, id) => page.evaluate((i) => window.__encre.image(i), id)
const sabotage = (page, o) => page.evaluate((s) => Object.assign(window.__encre.imageSabotage, s), o)
const toastLu = (page) => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
const viderToast = (page) => page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.textContent = '' })
const selection = async (page) => {
  const r = await api(page, 'document.selection')
  return r?.ok === true ? r.sortie.ids : []
}
const bits = (m) => Buffer.from(Float64Array.from(m).buffer).toString('hex')
const vue = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])
const ecran = (page, wx, wy) =>
  page.evaluate(([x, y]) => [window.__encre.camera.worldToScreenX(x, y), window.__encre.camera.worldToScreenY(x, y)], [wx, wy])

/** Les coins ÉCRAN d'une image (son nœud ramené à l'écran par la caméra). */
const coinsEcran = (page, id) =>
  page.evaluate((i) => {
    const E = window.__encre
    const s = E.image(i)
    const c = E.camera
    return [[0, 0], [s.w, 0], [s.w, s.h], [0, s.h]].map(([u, v]) => {
      const m = s.m
      const q = m[6] * u + m[7] * v + m[8]
      const x = s.originX + (m[0] * u + m[1] * v + m[2]) / q / s.drawZoom
      const y = s.originY + (m[3] * u + m[4] * v + m[5]) / q / s.drawZoom
      c.noeudVersEcran(x, y, s.nd)
      return [c.ecrX, c.ecrY]
    })
  }, id)

async function pixels(page, x, y, w, h) {
  const b = await page.screenshot({ clip: { x, y, width: w, height: h } })
  return page.evaluate(async (s) => {
    const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob())
    const cv = new OffscreenCanvas(bmp.width, bmp.height)
    const g = cv.getContext('2d')
    g.drawImage(bmp, 0, 0)
    return Array.from(g.getImageData(0, 0, bmp.width, bmp.height).data)
  }, b.toString('base64'))
}

async function pourDesigner(page) {
  if ((await page.evaluate(() => window.__encre.state().selection)) > 0) {
    await page.keyboard.press('Escape')
    await frame(page, 3)
  }
  await choisirOutil(page, 'selection')
}
async function tap(page, cdp, sx, sy) {
  const gene = await obstacle(page, [[sx, sy]])
  if (gene !== null) throw new Error(`tap bloqué : ${gene}`)
  await geste(cdp, [[sx, sy, 0.5]], { type: 'pen' })
  await frame(page, 4)
}
async function lasso(page, cdp, pts) {
  const chemin = contour([...pts, pts[0]], 10)
  const gene = await obstacle(page, chemin)
  if (gene !== null) throw new Error(`lasso bloqué : ${gene}`)
  await geste(cdp, chemin, { type: 'pen' })
  await frame(page, 6)
}
/** Un bouton de la barre de Transformation — `false` s'il n'existe pas (témoin). */
let erreurBouton = ''
/** Barre trouvée REPLIÉE avant un clic (la pastille a dû la rouvrir) — A92. */
let depliages = 0
/** Clics de barre ratés : AUCUN rejeu dans ce banc (A92 — un rejeu masquait le repli). */
let clicsRates = 0
const barreRepliee = (page) => page.evaluate(() => document.getElementById('selection-bar')?.classList.contains('repliee') === true)
async function bouton(page, id) {
  if ((await page.$(`#${id}`)) === null) {
    erreurBouton = `${id} absent du DOM`
    return false
  }
  // Le TOAST peut recouvrir la pastille de la barre repliée (anti-vol : une photo
  // aux 2/3 de la vue passe sous la barre) — « Zoom maximal atteint » à ×10¹²,
  // mesuré : le clic de Playwright attend alors 30 s. La main, elle, attend la fin
  // du toast ; le banc l'éteint.
  await page.evaluate(() => document.getElementById('toast')?.classList.remove('visible'))
  if (await barreRepliee(page)) depliages++
  // UN SEUL ESSAI (A92) : la barre rouverte par la pastille ne se replie plus
  // sous le doigt — un clic raté est un échec, compté, jamais rejoué.
  page.setDefaultTimeout(5000)
  try {
    await cliquerBarreSelection(page, id)
    await frame(page, 3)
    return true
  } catch (e) {
    clicsRates++
    const sur = await page.evaluate((k) => {
      const b = document.getElementById(k)
      const r = b.getBoundingClientRect()
      const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      const pop = [...document.querySelectorAll('.popover.ouvert')].map((p) => p.id)
      return { rect: [r.x, r.y, r.width, r.height].map(Math.round), sur: el ? el.id || el.className || el.tagName : null, pop, outil: window.__encre.tools.tool, barre: window.__encre.tools.selBarre, sel: window.__encre.state().selection, toast: document.getElementById("toast")?.textContent, bar: document.getElementById("sel-transform")?.getBoundingClientRect().height, deux: window.__encre.tools.barreSelection?.() }
    }, id)
    const journal = String(e?.message ?? e).split('\n').filter((l) => /intercept|visible|stable|enabled|waiting for|locator/.test(l)).slice(0, 5).join(' | ')
    erreurBouton = `${id} : ${String(e?.message ?? e).split('\n')[0]} · ${journal} · ${JSON.stringify(sur)}`
    return false
  } finally {
    page.setDefaultTimeout(30000)
  }
}

/* ───────────────────────────── les phases ───────────────────────────── */

async function phaseN(j, page, cdp, tag) {
  await vue(page, 500, 400, 1)
  const r = await importer(page, IMG_N, 'N.png')
  const p = await poser(page, { img: r.img, m: [1.5, 0, -192, 0, 1.5, -144, 0, 0, 1], ox: 500, oy: 400, drawZoom: 1 })
  await dodo(600)
  await frame(page, 4)
  const zone = [640 - 186, 400 - 140, 372, 280]
  const avant = await pixels(page, ...zone)
  const i0 = await image(page, p.id)
  await pourDesigner(page)
  await tap(page, cdp, 640, 400)
  const sel = await selection(page)
  const pas0 = await page.evaluate(() => window.__encre.history.done.length)
  let ok = sel.includes(p.id)
  // A92 : le cadre de 384 × 288 au centre ENTRE dans la bande à 45° et en SORT à
  // 0° — chaque ↻45° le fait aller et venir. Rouverte une fois par la pastille,
  // la barre doit tenir les 50 taps.
  const d0 = depliages
  for (let k = 0; k < 50 && ok; k++) ok = await bouton(page, k === 24 || k === 49 ? 'btn-sel-fliph' : 'btn-sel-rot45')
  const nDepl = depliages - d0
  const i1 = await image(page, p.id)
  const pas1 = await page.evaluate(() => window.__encre.history.done.length)
  await page.keyboard.press('Escape')
  await dodo(400)
  await frame(page, 4)
  const apres = await pixels(page, ...zone)
  let pire = 0
  for (let k = 0; k < avant.length; k += 4) for (let c = 0; c < 3; c++) pire = Math.max(pire, Math.abs(avant[k + c] - apres[k + c]))
  const dm = Math.max(...i1.m.map((v, k) => Math.abs(v / i1.m[8] - i0.m[k] / i0.m[8])), Math.abs(i1.originX - i0.originX), Math.abs(i1.originY - i0.originY))
  j.cas(`${tag} · A92 · la barre rouverte UNE fois à la pastille tient les 50 taps (la boîte sort de la bande et y revient à chaque ↻45°)`, '≤ 1 dépliage',
    { depliages: nDepl, boutons: ok }, ok && nDepl <= 1)
  j.cas(`${tag} · N · 50 transformations (48 × ↻45°, 2 × Retourner H) ≡ l'identité : pixels ≤ 1/255, matrice à 1e−9`, '≤ 1 · < 1e−9 · 50 pas',
    { selection: sel, boutons: ok, pire, dm: +dm.toExponential(2), pas: pas1 - pas0 }, ok && pire <= 1 && dm < 1e-9 && pas1 - pas0 === 50)
  for (let k = 0; k < 50; k++) await page.keyboard.press('Meta+z')
  await frame(page, 3)
  const i2 = await image(page, p.id)
  for (let k = 0; k < 50; k++) await page.keyboard.press('Meta+Shift+z')
  await frame(page, 3)
  const i3 = await image(page, p.id)
  j.cas(`${tag} · N · 50 ⌘Z rendent la photo AU BIT, 50 ⇧⌘Z l'après AU BIT`, 'au bit · au bit',
    { annule: bits(i2.m) === bits(i0.m) && i2.originX === i0.originX && i2.drawZoom === i0.drawZoom, retabli: bits(i3.m) === bits(i1.m) && i3.originX === i1.originX },
    ok && bits(i2.m) === bits(i0.m) && i2.originX === i0.originX && i2.originY === i0.originY && i2.drawZoom === i0.drawZoom &&
      bits(i3.m) === bits(i1.m) && i3.originX === i1.originX && i3.originY === i1.originY)
  await api(page, 'historique.annuler')
}

/** CONTRE-PREUVE A92 : l'ancienne règle (`loquetFrame`) — le loquet tombe à la
 * première frame où la boîte est sortie de la bande, et le ↻45° suivant replie la
 * barre : il faut la rouvrir un tap sur deux. */
async function phaseLoquetCP(j, page, cdp) {
  await vue(page, 500, 400, 1)
  const r = await importer(page, IMG_N, 'N-cp.png')
  const p = await poser(page, { img: r.img, m: [1.5, 0, -192, 0, 1.5, -144, 0, 0, 1], ox: 500, oy: 400, drawZoom: 1 })
  await dodo(300)
  await frame(page, 4)
  await page.evaluate(() => { window.__encre.barreSabotage.loquetFrame = true })
  await pourDesigner(page)
  await tap(page, cdp, 640, 400)
  const d0 = depliages
  let ok = true
  for (let k = 0; k < 8 && ok; k++) ok = await bouton(page, 'btn-sel-rot45')
  const n = depliages - d0
  await page.evaluate(() => { window.__encre.barreSabotage.loquetFrame = false })
  await page.keyboard.press('Escape')
  await frame(page, 3)
  j.cas('CP · loquetFrame : la barre rouverte une fois tient 8 ↻45°', '≤ 1 dépliage', { depliages: n, boutons: ok }, ok && n <= 1, { contrePreuve: true })
  void p
}

async function phaseX(j, page, cdp, tag) {
  await vue(page, 2000, 400, 1)
  const r = await importer(page, IMG_X, 'X.png')
  const p = await poser(page, { img: r.img, m: [1.5, 0, -192, 0, 1.5, -144, 0, 0, 1], ox: 2000, oy: 400, drawZoom: 1 })
  await dodo(500)
  await pourDesigner(page)
  await tap(page, cdp, 640, 400)
  await cliquerBarreSelection(page, 'btn-xform-distort')
  await frame(page, 3)
  const nw = await page.evaluate(() => window.__encre.poignees()?.nw ?? null)
  if (nw === null) {
    j.cas(`${tag} · X · Distort : poignée nw`, 'présente', 'absente', false)
    return
  }
  await geste(cdp, segment(nw[0], nw[1], nw[0] + 60, nw[1] + 35, 12, 0.5))
  await frame(page, 5)
  await page.keyboard.press('Escape')
  await dodo(600)
  await frame(page, 4)
  const im = await image(page, p.id)
  const cam = await page.evaluate(() => ({ x: window.__encre.camera.x, y: window.__encre.camera.y, z: window.__encre.camera.zoom }))
  const zone = [640 - 200, 400 - 160, 400, 320]
  const px = await pixels(page, ...zone)
  // L'ORACLE : centre de pixel → monde → px de dessin → texel (inverse de m) → formule.
  const m = im.m
  const det = m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6])
  const inv = [
    (m[4] * m[8] - m[5] * m[7]) / det, (m[2] * m[7] - m[1] * m[8]) / det, (m[1] * m[5] - m[2] * m[4]) / det,
    (m[5] * m[6] - m[3] * m[8]) / det, (m[0] * m[8] - m[2] * m[6]) / det, (m[2] * m[3] - m[0] * m[5]) / det,
    (m[3] * m[7] - m[4] * m[6]) / det, (m[1] * m[6] - m[0] * m[7]) / det, (m[0] * m[4] - m[1] * m[3]) / det,
  ]
  let n = 0
  let pire = 0
  for (let yy = 0; yy < zone[3]; yy++) {
    for (let xx = 0; xx < zone[2]; xx++) {
      const sx = zone[0] + xx + 0.5
      const sy = zone[1] + yy + 0.5
      const wx = cam.x + (sx - W / 2) / cam.z
      const wy = cam.y + (sy - H / 2) / cam.z
      const lx = (wx - im.originX) * im.drawZoom
      const ly = (wy - im.originY) * im.drawZoom
      const q = inv[6] * lx + inv[7] * ly + inv[8]
      const u = (inv[0] * lx + inv[1] * ly + inv[2]) / q
      const v = (inv[3] * lx + inv[4] * ly + inv[5]) / q
      if (!(u > 2 && v > 2 && u < im.w - 2 && v < im.h - 2)) continue
      const o = formuleX(u - 0.5, v - 0.5)
      const k = (yy * zone[2] + xx) * 4
      for (let c = 0; c < 3; c++) pire = Math.max(pire, Math.abs(px[k + c] - o[c]))
      n++
    }
  }
  j.cas(`${tag} · X · Distort (vrai geste) : chaque pixel de la photo ≡ l'oracle d'homographie CPU f64, hors liseré`, '≤ 2/255 · m projective',
    { pixels: n, pire, projective: m[6] !== 0 || m[7] !== 0 }, n > 20000 && pire <= 2 && (m[6] !== 0 || m[7] !== 0))
}

/** Une photo insérée par T5 (l'entrée cachée du menu), sélectionnée, barre Transformation. */
async function inserer(page, nom) {
  if ((await page.$('#act-image-fichier-entree')) === null) return null
  const n0 = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'image').length)
  await page.setInputFiles('#act-image-fichier-entree', [{ name: nom, mimeType: 'image/png', buffer: IMG_A }])
  for (let k = 0; k < 80; k++) {
    const ids = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'image').map((s) => s.id))
    if (ids.length > n0) {
      // La photo neuve, aux 2/3 de la vue, passe sous la barre : l'anti-vol la
      // replie à la frame SUIVANTE (sélection neuve, loquet à faux — voulu). Le
      // banc lit l'état de la barre APRÈS ce repli, comme l'œil qui va cliquer.
      await frame(page, 4)
      return ids.at(-1)
    }
    await dodo(100)
  }
  return null
}

async function phaseA(j, page, tag) {
  for (const [z, nomZ] of [[1, '×1'], [1e12, '×10¹²']]) {
    await vue(page, 500, -3000, 1)
    if (z !== 1) {
      await page.evaluate((zz) => {
        const c = window.__encre.camera
        c.zoomAtDirect(640, 400, zz / c.tzoom)
      }, z)
      await frame(page, 4)
    }
    const noeud = await page.evaluate(() => window.__encre.camera.node)
    const id = await inserer(page, `Ajuster ${nomZ}.png`)
    if (id === null) {
      j.cas(`${tag} · A · ${nomZ} : une photo insérée`, 'une', 'aucune', false)
      continue
    }
    const i0 = await image(page, id)
    // Magnétisme ÉTEINT : aux quatre bords.
    const okA = await bouton(page, 'btn-sel-ajuster')
    const c1 = await coinsEcran(page, id)
    const e1 = Math.max(Math.abs(Math.min(...c1.map((p) => p[0]))), Math.abs(Math.max(...c1.map((p) => p[0])) - W), Math.abs(Math.min(...c1.map((p) => p[1]))), Math.abs(Math.max(...c1.map((p) => p[1])) - H))
    j.cas(`${tag} · A · ${nomZ} (nœud ${noeud}) : Ajuster à l'écran, Magnétisme éteint → les quatre bords de la vue`, '≤ 1 px', { bouton: okA || erreurBouton, ecart: +e1.toFixed(3) }, okA && e1 <= 1)
    // Magnétisme ALLUMÉ : proportions gardées, centrée, deux bords.
    await page.keyboard.press('Meta+z')
    await frame(page, 2)
    // Le Magnétisme se règle dans les réglages d'accrochage (étude UI 4 § 3.1) :
    // `btn-sel-magnet` ouvre le popover, l'interrupteur porte le réglage.
    const magOn = await reglerAccrochage(page, { magnetisme: true })
    const okB = magOn.ok && (await bouton(page, 'btn-sel-ajuster'))
    await reglerAccrochage(page, { magnetisme: false })
    const c2 = await coinsEcran(page, id)
    const lw = c2[1][0] - c2[0][0]
    const lh = c2[3][1] - c2[0][1]
    const cx = (c2[0][0] + c2[2][0]) / 2
    const cy = (c2[0][1] + c2[2][1]) / 2
    j.cas(`${tag} · A · ${nomZ} : Ajuster, Magnétisme allumé → proportions gardées, deux bords, centrée`, '4:3 · max(w/W, h/H) = 1 · centre ≤ 1 px',
      { bouton: okB, taille: [+lw.toFixed(2), +lh.toFixed(2)], centre: [+cx.toFixed(2), +cy.toFixed(2)] },
      okB && Math.abs(lw / lh - 4 / 3) < 1e-3 && Math.abs(Math.max(lw / W, lh / H) - 1) <= 1 / H && Math.hypot(cx - W / 2, cy - H / 2) <= 1)
    // Taille réelle : 1 texel = 1 px machine.
    await page.keyboard.press('Meta+z')
    await frame(page, 2)
    const okC = await bouton(page, 'btn-sel-taille-reelle')
    const c3 = await coinsEcran(page, id)
    const ppt = Math.hypot(c3[1][0] - c3[0][0], c3[1][1] - c3[0][1]) / i0.w
    const dpr = await page.evaluate(() => window.__encre.app.renderer.resolution)
    j.cas(`${tag} · A · ${nomZ} : Taille réelle → 1 texel = 1 px machine`, `${1 / dpr} px de la vue par texel ±1e−3`, { bouton: okC, ppt: +ppt.toFixed(5) }, okC && Math.abs(ppt - 1 / dpr) < 1e-3)
    await page.keyboard.press('Meta+z')
    await frame(page, 2)
    const i4 = await image(page, id)
    j.cas(`${tag} · A · ${nomZ} : ⌘Z de Taille réelle rend la photo AU BIT`, 'au bit', bits(i4.m) === bits(i0.m) && i4.originX === i0.originX && i4.drawZoom === i0.drawZoom,
      bits(i4.m) === bits(i0.m) && i4.originX === i0.originX && i4.originY === i0.originY && i4.drawZoom === i0.drawZoom)
    if (z === 1) {
      // INTERPOLATION
      const okI = await bouton(page, 'btn-sel-interpolation')
      const f1 = (await image(page, id)).filtre
      const lib = await page.evaluate(() => document.getElementById('btn-sel-interpolation')?.textContent ?? '')
      await page.keyboard.press('Meta+z')
      await frame(page, 2)
      const f2 = (await image(page, id)).filtre
      j.cas(`${tag} · I · Interpolation : Lisse → Net au bouton (libellé suivi), ⌘Z rend Lisse`, 'net · « Net » · lisse', { bouton: okI, f1, lib, f2 },
        okI && f1 === 'net' && /Net/.test(lib) && f2 === 'lisse')
    }
    await page.keyboard.press('Escape')
    await page.keyboard.press('Meta+z') // l'insertion
    await frame(page, 3)
  }
  await vue(page, 500, 400, 1)
}

async function phaseP(j, page, cdp, tag, sab = false) {
  const X = sab ? 3500 : 3000
  await vue(page, X, 400, 1)
  await sabotage(page, { piocheOpaque: sab })
  // Un trait épais, puis la photo détourée PAR-DESSUS, dans le même calque.
  // Cadre de 1 000 × 1 000 : une unité de chemin = une unité de monde, origine X − 500.
  const tr = await api(page, 'dessin.chemins', { cadre: { type: 'boite', x: X - 500, y: 0, w: 1000, h: 1000 }, chemins: [{ d: 'M 360 270 L 600 270', brosse: 'tech', taille: 30, couleur: '#2a6f3f', opacite: 1 }] })
  const r = await importer(page, IMG_P, 'P.png')
  const p = await poser(page, { img: r.img, m: [1.5, 0, -150, 0, 1.5, -150, 0, 0, 1], ox: X, oy: 400, drawZoom: 1 })
  await dodo(800)
  await frame(page, 4)
  // Le coin haut-gauche de la photo (transparent : à 184 unités du centre, le disque
  // en fait 105) passe sur le trait : (X − 130, 270) monde.
  const [sx, sy] = await ecran(page, X - 130, 270)
  await pourDesigner(page)
  await tap(page, cdp, sx, sy)
  const sel1 = await selection(page)
  await pourDesigner(page)
  await tap(page, cdp, 640, 400)
  const sel2 = await selection(page)
  await pourDesigner(page)
  await sabotage(page, { piocheOpaque: false })
  const trId = tr?.sortie?.ids?.[0]
  if (sab) {
    j.cas('CP · piocheOpaque : le tap sur un coin transparent prend le trait dessous', `[${trId}]`, sel1, sel1.includes(trId) && !sel1.includes(p.id), { contrePreuve: true })
    return
  }
  j.cas(`${tag} · P · pioche : sur un coin TRANSPARENT, le trait dessous ; au centre opaque, la photo`, `[${trId}] · [${p.id}]`, { coin: sel1, centre: sel2 },
    sel1.includes(trId) && !sel1.includes(p.id) && sel2.includes(p.id))
  return p.id
}

async function phaseL(j, page, cdp, tag, sab = false) {
  const X = sab ? 5000 : 4500
  await vue(page, X, 400, 1)
  await sabotage(page, { lassoCoinsSeuls: sab })
  const r = await importer(page, IMG_A, 'L.png')
  const p = await poser(page, { img: r.img, m: [1, 0, -200, 0, 1, -150, 0, 0, 1], ox: X, oy: 400, drawZoom: 1 })
  await dodo(400)
  await pourDesigner(page)
  // Autour du SEUL centre : 60 × 60 px (3 % de l'aire).
  await lasso(page, cdp, [[610, 370], [670, 370], [670, 430], [610, 430]])
  const selC = await selection(page)
  await pourDesigner(page)
  // Sur le coin haut-gauche, sans le centre : 150 × 100 px (12 % de l'aire), débordant.
  await lasso(page, cdp, [[420, 230], [590, 230], [590, 340], [420, 340]])
  const selK = await selection(page)
  await pourDesigner(page)
  await sabotage(page, { lassoCoinsSeuls: false })
  if (sab) {
    j.cas('CP · lassoCoinsSeuls : un lasso autour du seul centre prend la photo', `contient ${p.id}`, selC, selC.includes(p.id), { contrePreuve: true })
    return
  }
  j.cas(`${tag} · L · lasso : autour du SEUL centre → la photo entière ; sur un coin (< 50 %, sans centre) → rien`, `[${p.id}] · []`, { centre: selC, coin: selK },
    selC.includes(p.id) && !selK.includes(p.id))
}

async function phaseV(j, page, cdp, tag, idP) {
  if (idP === undefined) return
  const s = await image(page, idP)
  await vue(page, 3000, 400, 1)
  await page.evaluate((l) => window.__encre.layerHooks.onLayerLock(l), s.layerId)
  await pourDesigner(page)
  await viderToast(page)
  await tap(page, cdp, 640, 400)
  const sel = await selection(page)
  const t = await toastLu(page)
  await page.evaluate((l) => window.__encre.layerHooks.onLayerLock(l), s.layerId)
  j.cas(`${tag} · V · tap sur la photo d'un calque VERROUILLÉ : rien de pris, et c'est dit`, '[] · « est verrouillé »', { selection: sel, toast: t },
    sel.length === 0 && /est verrouillé/.test(t))
}

/* ───────────────────────────── l'exécution ───────────────────────────── */

async function jouerSur(j, base, tag, temoin) {
  depliages = 0
  clicsRates = 0
  // `BANC_COUPE=exacte` : le même banc sous le drapeau de la coupe exacte (le lasso des
  // photos de T6 y croise les attentes par région).
  const s = await ouvrir({ base, w: W, h: H, query: process.env.BANC_COUPE === 'exacte' ? '?seed=1&coupe=exacte' : '?seed=1' })
  const { page, cdp } = s
  const erreurs = []
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
  try {
    await frame(page, 6)
    await phaseN(j, page, cdp, tag)
    await phaseX(j, page, cdp, tag)
    await phaseA(j, page, tag)
    const idP = await phaseP(j, page, cdp, tag)
    await phaseL(j, page, cdp, tag)
    await phaseV(j, page, cdp, tag, idP)
    if (temoin) j.cas(`${tag} · A92 · aucun clic de barre raté, SANS rejeu`, '0', clicsRates, clicsRates === 0)
    if (!temoin) {
      await phaseP(j, page, cdp, tag, true)
      await phaseL(j, page, cdp, tag, true)
      j.cas(`${tag} · console sans erreur`, '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
      await phaseLoquetCP(j, page, cdp)
      j.cas(`${tag} · A92 · aucun clic de barre raté, SANS rejeu`, '0', clicsRates, clicsRates === 0)
    }
  } finally {
    await s.fermer()
  }
}

await jouer('banc:image-transform — transformer une photo (T6)', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', false)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-transform — TÉMOIN (doit être ROUGE)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', true)
  })
}
