/**
 * BANC DU DÉGRADÉ DANS LE CHAMP LOINTAIN (tranche G2a, `docs/degrade/spec.md`
 * § 3.6 et § 8 ; le modèle est `banc:image-lointain`, calque-image T4).
 *
 * ═══ LE DÉFAUT QU'IL ÉPINGLE ═══
 * Avant G2a, quand le champ lointain couvre la vue (vue dense), la tuile cuit un
 * aplat dégradé dans son LOT, à plat, UNI au premier arrêt (`appendAplat`) : en
 * dézoomant sur une peinture, le dégradé devient un aplat uni — la première
 * chose que Reda verrait.
 *
 * ═══ LA SCÈNE ═══
 * Une PEINTURE DENSE (`PEINTURE_N` traits, 8 000 par défaut — 24 000 pour le
 * plein banc de la spec —, couleurs toutes distinctes, sur 4 calques en BAS,
 * celle d'A30/A31 au caractère près), puis, au-dessus, des PAVÉS de couleur
 * CONNUE (aucun point de mesure ne tombe sur la peinture) et :
 *  A — un dégradé LINÉAIRE OPAQUE (#c03030 → #3030c0) sur le pavé bleu, et une
 *      bande de GOMME pixel (vrai geste) dans son calque, plus récente que lui ;
 *  B — un dégradé TRANSLUCIDE (#ffd000 → #00d0ff, 0,6 → 0,3) dans un calque
 *      ÉCRÊTÉ sur le pavé vert, qui le déborde au-dessus d'un pavé rouge ;
 *  C — un dégradé VERROUILLÉ (fusion d'un écrêté, le chemin de production de
 *      G1b-2 : #e0e020 → #20e0e0) sur un pavé orange, qu'il déborde au-dessus d'un
 *      pavé gris ;
 *  P — huit PETITS dégradés (6 × 6, < 16 px de tuile) sur un pavé clair ;
 *  Q — QUARANTE dégradés de 18 × 18 dans UNE tuile (le plafond de 32 passes).
 *
 * ═══ LES PHASES ═══
 *  1. PREMIÈRE VUE ×1 (dense) : couverture, et les dégradés en tuile ≡ l'oracle ;
 *     2 s immobiles = 0 cuisson (n°33).
 *  2. LOIN = PRÈS : chaque point à ×1 (tuiles) et à ×8 (de près), au même point
 *     monde (moyenne 5 × 5), contre l'oracle f64 : A (t = 0,2 · 0,5 · 0,8), la
 *     gomme (le bleu), B dans sa base (c·a + (1 − a)·vert), B hors de sa base (le
 *     rouge : l'écrêtage), C sur l'encre (c(t)), C hors de l'encre (le gris).
 *  3. LA BASCULE de près → tuiles, MÊME caméra, frames pilotées : sur tout A (hors
 *     de la bande), écart moyen ≤ 2/255 (leçon n°14).
 *  4. LE DÉZOOM ×1 → ×10⁻³ : le centre de A (c(0,5), aussi sa MOYENNE — le petit
 *     en couleur moyenne garde la même valeur) lu à CHAQUE frame tant qu'il fait
 *     ≥ 6 px : aucun trou, aucun flash (planche-contact, n°32).
 *  5. L'INVALIDATION (L10) : la peinture de A changée À LA VUE DENSE → la tuile
 *     montre la nouvelle (et ⌘Z l'ancienne) une fois recuite.
 *  6. LES PETITS : moyenne de chacun ≈ c(0,5) ; aucune passe hors lot pour eux.
 *  7. LE PLAFOND : 40 dégradés dans une tuile → au plus 32 passes de dégradé par
 *     tuile, le surplus en couleur moyenne et COMPTÉ ; au plus 2 passes hors lot
 *     par frame (budget PARTAGÉ avec les images).
 *  9. LA MOYENNE SUIT LA GÉOMÉTRIE (garde G2a) : un petit dégradé 12 × 4 TOURNÉ de
 *     90° (`objets.modifier`, même peinture, anneaux réécrits) — sa couleur en tuile
 *     = la moyenne recalculée sur la géométrie NEUVE lue au document (et non plus
 *     c(0,5)) ; contre-preuve `moyenneParPeinture` (le cache d'avant).
 *  P. LE PREMIER DÉZOOM À CACHE FROID (garde G2a, RÈGLE N°1) : page neuve, grain de sel
 *     dans les sources (aucun cache ne répond), peinture dense, UN dégradé posé caméra
 *     ailleurs (la compilation EN ARRIÈRE-PLAN part à sa naissance) : à la pose, 0
 *     tâche > 50 ms ; au dézoom, la cuisson ≤ 10 ms ; le repli A′ chiffré en note ;
 *     contre-preuve
 *     `sabotageDegradeSansPrechauffage` (mesuré sans : 94 à 214 ms, la première
 *     liaison du programme de cuisson).
 *  8. CONTRE-PREUVES (`__encre.tiles.sabotageDegrades`) : `tuileSansDegrade`
 *     (l'uni revient), `tuileSansStencil` (B déborde sa base, C son encre),
 *     `tuileSansProfondeur` (la gomme ne mord plus A en tuile), `tuileSansPlafond`.
 * ROUGE SUR HEAD (G1b-2) : l'uni du premier arrêt en tuile — 1, 2, 3, 4, 6 tombent.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [PEINTURE_N=24000] [PHASES=12345678]
 *         node bancs/banc-degrade-lointain.mjs
 */
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:degrade-lointain — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const N = Number(process.env.PEINTURE_N ?? 8000)
const PHASES = process.env.PHASES ?? '123456789P'
const joue = (k) => PHASES.includes(String(k))
const W = 1280
const H = 800
const LOT = 64
const CADRE = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
const TOL = 4

const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const ecartMax = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
const txt = (c) => `(${c.map((v) => Math.round(v)).join(',')})`
const rgbDe = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/* ───────────────────── les peintures et les pavés, ANNONCÉS ───────────────────── */

const C = { bleu: '#3d7fd9', vert: '#3daa55', rouge: '#d94f3d', orange: '#e8892b', gris: '#808080', clair: '#e8e8e8' }
const lin = (c0, c1, L, a0 = 1, a1 = 1) => ({
  genre: 'degrade', forme: 'lineaire', repere: [L, 0, 0, L, 0, 0], etendue: 'prolonger', espace: 'srgb', role: 'peindre',
  couleurs: [{ t: 0, hex: c0 }, { t: 1, hex: c1 }], opacites: a0 === 1 && a1 === 1 ? [{ t: 0, a: 1 }] : [{ t: 0, a: a0 }, { t: 1, a: a1 }],
})
/** Les rectangles MONDE des dégradés (x0, y0, x1, y1). */
const RA = [100, 100, 400, 345]
const RB = [450, 150, 950, 350]
const RC = [0, 500, 400, 800]
const PA = lin('#c03030', '#3030c0', RA[2] - RA[0])
const PA2 = lin('#20a020', '#a0a020', RA[2] - RA[0])
const PB = lin('#ffd000', '#00d0ff', RB[2] - RB[0], 0.6, 0.3)
const PC = lin('#e0e020', '#20e0e0', RC[2] - RC[0])
const PP = (L) => lin('#ff0000', '#0000ff', L)
/** L'oracle f64 d'un dégradé linéaire le long de x (sRGB) : couleur et opacité. */
function oracle(p, r, x) {
  const t = Math.min(1, Math.max(0, (x - r[0]) / (r[2] - r[0])))
  const c0 = rgbDe(p.couleurs[0].hex)
  const c1 = rgbDe(p.couleurs[1].hex)
  const a = p.opacites.length === 1 ? p.opacites[0].a : p.opacites[0].a + (p.opacites[1].a - p.opacites[0].a) * t
  return { c: c0.map((v, k) => v + (c1[k] - v) * t), a }
}
const sur = (o, fond) => o.c.map((v, k) => v * o.a + (1 - o.a) * fond[k])

/** Un trait droit épais (Stylo technique, opaque) ; des pavés qui couvrent [x0, x1] × [y0, y1]. */
const aplat = (x0, x1, y, taille, couleur) => ({ d: `M ${x0} ${y} L ${x1} ${y}`, brosse: 'tech', taille, couleur, opacite: 1 })
const pave = (x0, x1, y0, y1, couleur) => {
  const out = []
  for (let y = y0 + 20; y <= y1 - 10; y += 40) out.push(aplat(x0 + 30, x1 - 30, y, 60, couleur))
  return out
}
const BANDE = { x0: 130, x1: 260, y: 290, r: 15 }
/** Points de mesure MONDE et leur attendu (fonction de l'oracle). */
const POINTS = {
  'A t=0,2': [160, 220, () => oracle(PA, RA, 160).c],
  'A t=0,5': [250, 220, () => oracle(PA, RA, 250).c],
  'A t=0,8': [340, 220, () => oracle(PA, RA, 340).c],
  'A sous la gomme': [200, 290, () => rgbDe(C.bleu)],
  'B dans sa base': [700, 250, () => sur(oracle(PB, RB, 700), rgbDe(C.vert))],
  'B hors de sa base': [470, 250, () => rgbDe(C.rouge)],
  'C sur l’encre': [200, 650, () => oracle(PC, RC, 200).c],
  'C hors de l’encre': [15, 650, () => rgbDe(C.gris)],
}
const PETITS = Array.from({ length: 8 }, (_, k) => [620 + 30 * k, 640])
const QUARANTE = Array.from({ length: 40 }, (_, k) => [610 + 26 * (k % 10), 520 + 26 * Math.floor(k / 10)])

/* ───────────────────────────── outillage ───────────────────────────── */

const appeler = (page, nom, entree, ms = 30000) =>
  page.evaluate(
    ([n, e, t]) => Promise.race([window.encre.appeler(n, e), new Promise((r) => setTimeout(() => r({ ok: false, erreur: { code: 'delai', message: `${n} : > ${t} ms` } }), t))]),
    [nom, entree, ms],
  )
async function exiger(page, nom, entree) {
  const r = await appeler(page, nom, entree)
  if (!r.ok) throw new Error(`${nom} : ${JSON.stringify(r.erreur)}`)
  return r.sortie
}
const pose = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])
const ecran = (page, wx, wy) => page.evaluate(([x, y]) => { const c = window.__encre.camera; return [c.worldToScreenX(x, y), c.worldToScreenY(x, y)] }, [wx, wy])
/** Un dégradé : un aplat rectangulaire MONDE (drawZoom 1) dans le calque, puis sa peinture. */
async function degrade(page, calque, r, p) {
  const id = await page.evaluate(([cal, rr, q]) => {
    const E = window.__encre
    const a = E.poserAplat({ anneaux: [0, 0, rr[2] - rr[0], 0, rr[2] - rr[0], rr[3] - rr[1], 0, rr[3] - rr[1]], debuts: [0, 4], ox: rr[0], oy: rr[1], drawZoom: 1, couleur: '#808080', calque: cal })
    if (!a.ok) return 'aplat : ' + a.raison
    const d = E.poserDegrade(a.id, q)
    return d.ok ? a.id : 'peinture : ' + d.raison
  }, [calque, r, p])
  if (typeof id === 'string') throw new Error(id)
  return id
}
/** Moyenne 5 × 5 autour d'un point ÉCRAN, par capture. */
async function moyenneEcran(page, sx, sy, n = 5) {
  const buf = await page.screenshot({ type: 'png', clip: { x: Math.round(sx) - (n >> 1), y: Math.round(sy) - (n >> 1), width: n, height: n } })
  return page.evaluate(async (b) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    const s = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2] }
    const k = d.length / 4
    return s.map((v) => v / k)
  }, buf.toString('base64'))
}
const couleurEn = async (page, wx, wy, n = 5) => moyenneEcran(page, ...(await ecran(page, wx, wy)), n)
async function attendreCouverture(page, ms = 30000) {
  const fin = Date.now() + ms
  while (Date.now() < fin) {
    if (await page.evaluate(() => window.__encre.stack.chunksCaches && window.__encre.tiles.coverageComplete)) {
      await dodo(300)
      await frame(page, 4)
      return true
    }
    await dodo(100)
  }
  return false
}
const compteurs = (page) => page.evaluate(() => {
  const T = window.__encre.tiles
  return { cuissons: T.cuissons, degradesCuits: T.degradesCuits ?? null, degradesMoyens: T.degradesMoyens ?? null }
})
const sabotage = (page, o) => page.evaluate((s) => {
  const T = window.__encre.tiles
  if (T.sabotageDegrades === undefined) return false
  Object.assign(T.sabotageDegrades, s)
  return true
}, o)
const NEUTRE = { tuileSansDegrade: false, tuileSansStencil: false, tuileSansProfondeur: false, tuileSansPlafond: false, moyenneParPeinture: false }

/* ───────────────────────────── la scène ───────────────────────────── */

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const couleurDistincte = (i, sel) => '#' + ((Math.imul(i + sel, 0x9e3779b1) & 0xffffff) >>> 0).toString(16).padStart(6, '0')
function peindre(n, graine) {
  const r = mulberry32(graine)
  const out = []
  for (let i = 0; i < n; i++) {
    let x = 30 + r() * 940
    let y = 30 + r() * 940
    let a = r() * Math.PI * 2
    const len = 20 + r() * 100
    const k = 3 + Math.floor(r() * 4)
    const pts = []
    for (let q = 0; q < k; q++) {
      pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`)
      a += (r() - 0.5) * 0.9
      x = Math.min(995, Math.max(5, x + (Math.cos(a) * len) / (k - 1)))
      y = Math.min(995, Math.max(5, y + (Math.sin(a) * len) / (k - 1)))
    }
    const brosse = r() < 0.6 ? 'paint' : 'tech'
    const taille = brosse === 'paint' ? 4 + r() * 28 : 4 + r() * 21
    out.push({ d: 'M ' + pts.join(' L '), brosse, taille: +taille.toFixed(1), couleur: couleurDistincte(i, 1), opacite: 1 })
  }
  return out
}

async function scene(page, cdp) {
  const peinture = [(await exiger(page, 'calques.lister', {})).actif]
  for (let k = 1; k < 4; k++) peinture.push((await exiger(page, 'calques.creer', { nom: `peinture ${k + 1}`, auDessusDe: peinture[k - 1] })).id)
  let dessous = peinture[3]
  const calque = async (nom) => {
    const r = await exiger(page, 'calques.creer', { nom, auDessusDe: dessous })
    dessous = r.id
    return r.id
  }
  await pose(page, 5e5, 5e5, 1)
  const ids = {}
  ids.dessousA = await calque('Dessous A')
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.dessousA, chemins: pave(80, 420, 80, 365, C.bleu) })
  ids.A = await calque('Dégradé A')
  const dA = await degrade(page, ids.A, RA, PA)
  ids.fondB = await calque('Fond B')
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.fondB, chemins: pave(430, 970, 130, 370, C.rouge) })
  ids.dessousB = await calque('Dessous B')
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.dessousB, chemins: pave(500, 900, 80, 420, C.vert) })
  ids.B = await calque('Écrêté B')
  const dB = await degrade(page, ids.B, RB, PB)
  await page.evaluate((id) => window.__encre.layerHooks.onClip(id), ids.B)
  ids.fondC = await calque('Fond C')
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.fondC, chemins: pave(0, 400, 480, 820, C.gris) })
  ids.dessousC = await calque('Dessous C')
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.dessousC, chemins: pave(30, 370, 530, 770, C.orange) })
  const hC = await calque('H C')
  await degrade(page, hC, RC, PC)
  await page.evaluate((id) => window.__encre.layerHooks.onClip(id), hC)
  await page.evaluate((id) => window.__encre.layerHooks.onMergeDown(id), hC)
  dessous = ids.dessousC
  ids.fondP = await calque('Fond P')
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.fondP, chemins: pave(590, 910, 500, 680, C.clair) })
  ids.P = await calque('Petits')
  const petits = []
  for (const [x, y] of PETITS) petits.push(await degrade(page, ids.P, [x, y, x + 6, y + 6], PP(6)))
  ids.Q = await calque('Quarante')
  const quarante = []
  for (const [x, y] of QUARANTE) quarante.push(await degrade(page, ids.Q, [x, y, x + 18, y + 18], PP(18)))

  // ─── LA GOMME (vrai geste), à ×1, vue claire, dans le calque de A ───
  await pose(page, 250, 250, 1)
  await frame(page, 4)
  await choisirOutil(page, 'gomme')
  const modeGomme = await page.evaluate(() => window.__encre.tools.eraserMode)
  await reglerTaille(page, 2 * BANDE.r)
  await exiger(page, 'calques.modifier', { id: ids.A, actif: true })
  const [a, yb] = await ecran(page, BANDE.x0, BANDE.y)
  const [b] = await ecran(page, BANDE.x1, BANDE.y)
  const pts = segment(a, yb, b, yb, 40, 0.6)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`geste masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)

  // ─── LA PEINTURE, caméra ailleurs ───
  await pose(page, 5e5, 5e5, 1)
  const doc = peindre(N, 2029)
  for (let k = 0; k < 4; k++) {
    const part = doc.filter((_, i) => i % 4 === k)
    for (let i = 0; i < part.length; i += LOT) await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: peinture[k], chemins: part.slice(i, i + LOT) })
  }
  const lu = await page.evaluate(([ia, ib, ic]) => {
    const E = window.__encre
    const v = E.strokes.filter((s) => !s.deleted)
    const C = v.find((s) => s.forme === 'aplat' && s.layerId === ic && s.alphaLocked)
    return {
      traits: v.length,
      degrades: v.filter((s) => s.forme === 'aplat' && s.peinture.genre === 'degrade').length,
      bandes: v.filter((s) => s.erase && s.layerId === ia).length,
      ecrete: E.stack.isClipped(ib),
      verrouille: C !== undefined,
      idC: C === undefined ? null : C.id,
    }
  }, [ids.A, ids.B, ids.dessousC])
  return { ids, lu, modeGomme, dA, dB, petits, quarante }
}

/* ───────────────────────────── les phases ───────────────────────────── */

const VUE = [500, 400, 1]
const ZOOM_PRES = 8

async function phase1(j, page) {
  await pose(page, ...VUE)
  const couvert = await attendreCouverture(page, 45000)
  j.cas('1 · prémisse : vue dense ×1 couverte (tuiles seules)', 'couvert', couvert ? 'couvert' : 'NON couvert', couvert)
  const lus = {}
  for (const [k, [x, y, f]] of Object.entries(POINTS)) {
    const v = await couleurEn(page, x, y)
    lus[k] = { lu: txt(v), att: txt(f()), ok: ecartMax(v, f()) <= TOL }
  }
  j.cas('1 · en vue dense, les dégradés EN TUILE ≡ l’oracle (A rampe et gomme, B écrêté, C verrouillé)', `≤ ${TOL}/255 en chaque point`, lus, Object.values(lus).every((x) => x.ok))
  await dodo(800)
  const a = await compteurs(page)
  await dodo(2000)
  const b = await compteurs(page)
  j.cas('1 · 2 s immobiles en vue dense : 0 cuisson, 0 dégradé cuit (n°33)', '0 · 0',
    `${b.cuissons - a.cuissons} · ${b.degradesCuits === null ? '—' : b.degradesCuits - a.degradesCuits}`, b.cuissons === a.cuissons && b.degradesCuits === a.degradesCuits)
}

async function phase2(j, page) {
  await pose(page, ...VUE)
  await attendreCouverture(page)
  const loin = {}
  for (const [k, [x, y]] of Object.entries(POINTS)) loin[k] = await couleurEn(page, x, y)
  const pres = {}
  for (const [k, [x, y]] of Object.entries(POINTS)) {
    await pose(page, x, y, ZOOM_PRES)
    await frame(page, 6)
    await dodo(500)
    await frame(page, 4)
    pres[k] = await couleurEn(page, x, y)
  }
  const far = await page.evaluate(() => window.__encre.stack.chunksCaches)
  j.cas(`2 · prémisse : ×${ZOOM_PRES} n’est PAS en tuiles (la référence proche)`, 'chunks', far ? 'tuiles' : 'chunks', !far)
  for (const [k, [, , f]] of Object.entries(POINTS)) {
    j.cas(`2 · ${k} : PRÈS = oracle`, txt(f()), txt(pres[k]), ecartMax(pres[k], f()) <= TOL)
    j.cas(`2 · ${k} : LOIN (tuile ×1) = PRÈS`, txt(pres[k]), txt(loin[k]), ecartMax(loin[k], pres[k]) <= TOL)
  }
  await pose(page, ...VUE)
  await attendreCouverture(page)
}

async function phase3(j, page) {
  await pose(page, 5e5, 5e5, 1)
  await frame(page, 4)
  await page.evaluate(() => window.__encre.tiles.clear())
  await pose(page, ...VUE)
  const R = { x0: 640 + RA[0] - 500 + 3, y0: 400 + RA[1] - 400 + 3, x1: 640 + RA[2] - 500 - 3, y1: 400 + RA[3] - 400 - 3 }
  const B = { x0: 640 + BANDE.x0 - 500 - BANDE.r - 4, x1: 640 + BANDE.x1 - 500 + BANDE.r + 4, y0: BANDE.y - BANDE.r - 4, y1: BANDE.y + BANDE.r + 4 }
  const r = await page.evaluate(async ([R, B]) => {
    const E = window.__encre
    const gl = E.gl
    const app = E.app
    const k = gl.drawingBufferWidth / app.renderer.screen.width
    const w = R.x1 - R.x0
    const h = R.y1 - R.y0
    const lire = () => {
      const GH = gl.drawingBufferHeight
      const buf = new Uint8Array(Math.round(w * k) * Math.round(h * k) * 4)
      gl.readPixels(Math.round(R.x0 * k), GH - Math.round(R.y1 * k), Math.round(w * k), Math.round(h * k), gl.RGBA, gl.UNSIGNED_BYTE, buf)
      return buf
    }
    app.ticker.stop()
    let t = performance.now()
    let avant = null
    let apres = null
    let frames = 0
    try {
      for (; frames < 1500 && apres === null; frames++) {
        t += 1000 / 60
        app.ticker.update(t)
        const buf = lire()
        if (E.stack.chunksCaches) apres = buf
        else avant = buf
        await new Promise((r) => setTimeout(r, 2))
      }
    } finally {
      app.ticker.lastTime = performance.now()
      app.ticker.start()
    }
    if (avant === null || apres === null) return { frames, avant: avant !== null, apres: apres !== null }
    const W2 = Math.round(w * k)
    const H2 = Math.round(h * k)
    let somme = 0
    let n = 0
    let pire = 0
    for (let yy = 0; yy < H2; yy++) {
      for (let xx = 0; xx < W2; xx++) {
        const cx = R.x0 + xx / k
        const cy = R.y1 - (yy + 1) / k
        if (cx >= B.x0 && cx <= B.x1 && cy >= B.y0 && cy <= B.y1) continue
        const o = (yy * W2 + xx) * 4
        let d = 0
        for (let c = 0; c < 3; c++) {
          const e = Math.abs(avant[o + c] - apres[o + c])
          d += e
          if (e > pire) pire = e
        }
        somme += d / 3
        n++
      }
    }
    return { frames, n, moyenne: somme / n, pire }
  }, [R, B])
  if (r.n === undefined) {
    j.cas('3 · bascule de près → tuiles captée', 'une frame avant, une après', JSON.stringify(r), false)
    return
  }
  j.cas('3 · bascule de près → tuiles sur le dégradé A, même caméra (n°14)', 'écart moyen ≤ 2/255',
    `moyenne ${r.moyenne.toFixed(2)} · pire ${r.pire} · ${r.n} px · bascule à la frame ${r.frames}`, r.moyenne <= 2)
  await attendreCouverture(page)
}

async function phase4(j, page) {
  const cx = (RA[0] + RA[2]) / 2
  const cy = 200
  await pose(page, cx, cy, 1)
  await attendreCouverture(page)
  const att = oracle(PA, RA, cx).c
  const r = await page.evaluate(async () => {
    const E = window.__encre
    const gl = E.gl
    const app = E.app
    const cam = E.camera
    const px = new Uint8Array(4)
    const frames = []
    const tk = app.ticker
    const maj = tk.update.bind(tk)
    tk.update = (t) => {
      maj(t)
      const k = gl.drawingBufferWidth / app.renderer.screen.width
      gl.readPixels(Math.round(640 * k), gl.drawingBufferHeight - 1 - Math.round(400 * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      frames.push({ z: cam.zoom, c: [px[0], px[1], px[2]], couvert: E.stack.chunksCaches })
    }
    const raf = () => new Promise((r) => requestAnimationFrame(() => r()))
    try {
      for (let i = 0; cam.zoom > 1e-3 && i < 200; i++) {
        cam.zoomAtDirect(640, 400, 0.88)
        await raf()
        if (i % 6 === 5) for (let k = 0; k < 120 && !E.stack.chunksCaches; k++) await raf()
      }
      await raf()
      await raf()
    } finally {
      tk.update = maj
    }
    return { frames, zoom: cam.zoom }
  })
  let lues = 0
  const mauvaises = []
  // A fait 300 unités de large et 245 de haut : présent à l'écran tant que 245 · z ≥ 6.
  for (const f of r.frames) {
    if ((RA[3] - RA[1]) * f.z < 6) continue
    lues++
    if (ecartMax(f.c, att) > 12) mauvaises.push({ z: +f.z.toPrecision(3), c: txt(f.c), couvert: f.couvert })
  }
  const couvertes = r.frames.filter((f) => f.couvert && (RA[3] - RA[1]) * f.z >= 6).length
  j.cas('4 · dézoom ×1 → ×10⁻³ : le centre de A = c(0,5) à CHAQUE frame où il fait ≥ 6 px (aucun trou, aucun flash, l’uni jamais)',
    `0 frame mauvaise · ≈ ${txt(att)} ± 12`, `${mauvaises.length} / ${lues} lues (${couvertes} en tuiles) → ×${r.zoom.toExponential(1)}${mauvaises.length ? ' · ' + JSON.stringify(mauvaises.slice(0, 4)) : ''}`,
    lues >= 20 && couvertes >= 5 && mauvaises.length === 0)
  await dodo(1500)
  const a = await compteurs(page)
  await dodo(2000)
  const b = await compteurs(page)
  j.cas('4 · 2 s immobiles à ×10⁻³ : 0 cuisson', '0', b.cuissons - a.cuissons, b.cuissons === a.cuissons)
}

async function phase5(j, page, dA) {
  await pose(page, ...VUE)
  await attendreCouverture(page)
  const [x, y] = POINTS['A t=0,5']
  const q = await page.evaluate(([i, p]) => window.__encre.poserDegrade(i, p), [dA, PA2])
  await dodo(600)
  await attendreCouverture(page)
  await dodo(1500)
  await frame(page, 4)
  const v = await couleurEn(page, x, y)
  const att = oracle(PA2, RA, x).c
  j.cas('5 · la peinture de A changée À LA VUE DENSE : la tuile montre la NOUVELLE (L10)', `≈ ${txt(att)}`, txt(v), q.ok && ecartMax(v, att) <= TOL)
  await page.keyboard.press('Meta+z')
  await dodo(600)
  await attendreCouverture(page)
  await dodo(1500)
  await frame(page, 4)
  const v2 = await couleurEn(page, x, y)
  const att2 = oracle(PA, RA, x).c
  j.cas('5 · ⌘Z à la vue dense : l’ancienne peinture revient en tuile', `≈ ${txt(att2)}`, txt(v2), ecartMax(v2, att2) <= TOL)
}

async function phase6(j, page) {
  await pose(page, ...VUE)
  await attendreCouverture(page)
  const att = oracle(PP(6), [0, 0, 6, 0], 3).c
  const lus = []
  for (const [x, y] of PETITS) {
    // Le centre du petit, 4 × 4 px (le liseré antialiasé exclu).
    const [sx, sy] = await ecran(page, x + 3, y + 3)
    const v = await moyenneEcran(page, sx, sy, 4)
    lus.push({ lu: txt(v), ok: ecartMax(v, att) <= 6 })
  }
  j.cas('6 · les PETITS (6 × 6, < 16 px de tuile) : à leur couleur MOYENNE, pas au premier arrêt', `≈ ${txt(att)} ± 6`, lus, lus.every((x) => x.ok))
}

const PASSES_TUILE = 32
const PASSES_FRAME = 2
async function phase7(j, page) {
  const mesurer = async (sans) => {
    await sabotage(page, { ...NEUTRE, tuileSansPlafond: sans })
    await pose(page, ...VUE)
    await page.evaluate(() => {
      const T = window.__encre.tiles
      T.clear()
      T.passesImageMax = 0
      if ('passesDegradeTuileMax' in T) T.passesDegradeTuileMax = 0
    })
    const a = await compteurs(page)
    await attendreCouverture(page)
    const b = await compteurs(page)
    const T = await page.evaluate(() => ({ frame: window.__encre.tiles.passesImageMax, tuile: window.__encre.tiles.passesDegradeTuileMax ?? null }))
    await sabotage(page, NEUTRE)
    return { ...T, cuits: b.degradesCuits === null ? null : b.degradesCuits - a.degradesCuits, moyens: b.degradesMoyens === null ? null : b.degradesMoyens - a.degradesMoyens }
  }
  const r = await mesurer(false)
  j.cas(`7 · 40 dégradés dans une tuile : au plus ${PASSES_TUILE} passes par tuile, le surplus en couleur moyenne et COMPTÉ`,
    `tuile ≤ ${PASSES_TUILE} · moyens ≥ 8 (8 petits + le surplus)`, r, r.tuile !== null && r.tuile <= PASSES_TUILE && r.moyens !== null && r.moyens >= 16)
  j.cas(`7 · au plus ${PASSES_FRAME} passes hors lot par frame (budget PARTAGÉ avec les images)`, `≤ ${PASSES_FRAME}, ≥ 1`, r, r.frame <= PASSES_FRAME && r.frame >= 1)
  const premier = await couleurEn(page, QUARANTE[0][0] + 4, QUARANTE[0][1] + 9, 3)
  const attP = oracle(PP(18), [0, 0, 18, 0], 4).c
  j.cas('7 · le premier des quarante est EXACT (passe hors lot)', `≈ ${txt(attP)} ± 8`, txt(premier), ecartMax(premier, attP) <= 8)
  const cp = await mesurer(true)
  j.cas(`CP · tuileSansPlafond : au plus ${PASSES_TUILE} passes de dégradé par tuile`, `≤ ${PASSES_TUILE}`, cp, cp.tuile !== null && cp.tuile <= PASSES_TUILE, { contrePreuve: true })
}

async function phase8(j, page) {
  const recuire = async () => {
    await page.evaluate(() => window.__encre.tiles.clear())
    await attendreCouverture(page)
    await dodo(800)
  }
  await pose(page, ...VUE)
  const P = POINTS
  const cas = async (nom, s, cle) => {
    const ok = await sabotage(page, { ...NEUTRE, ...s })
    if (!ok) {
      j.cas(`CP · ${nom} : le sabotage existe (\`tiles.sabotageDegrades\`)`, 'présent', 'ABSENT', false)
      return
    }
    await recuire()
    const [x, y, f] = P[cle]
    const v = await couleurEn(page, x, y)
    j.cas(`CP · ${nom} : ${cle} en tuile`, txt(f()), txt(v), ecartMax(v, f()) <= TOL, { contrePreuve: true })
  }
  await cas('tuileSansDegrade', { tuileSansDegrade: true }, 'A t=0,8')
  await cas('tuileSansStencil', { tuileSansStencil: true }, 'B hors de sa base')
  await cas('tuileSansStencil', { tuileSansStencil: true }, 'C hors de l’encre')
  await cas('tuileSansProfondeur', { tuileSansProfondeur: true }, 'A sous la gomme')
  await sabotage(page, NEUTRE)
  await recuire()
}

/** La moyenne f64 (opaque) d'un dégradé LINÉAIRE le long de x sur la zone d'un aplat
 * à un anneau, lue au DOCUMENT (`__encre.aplat`) — grille 64 × 64, pair-impair. */
function moyenneDoc(ap) {
  const a = ap.anneaux
  const xs = a.filter((_, i) => i % 2 === 0)
  const ys = a.filter((_, i) => i % 2 === 1)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [L, , , , e] = ap.peinture.repere
  const c0 = rgbDe(ap.peinture.couleurs[0].hex)
  const c1 = rgbDe(ap.peinture.couleurs[1].hex)
  const s = [0, 0, 0]
  let n = 0
  for (let j = 0; j < 64; j++) {
    for (let i = 0; i < 64; i++) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / 64
      const y = y0 + ((j + 0.5) * (y1 - y0)) / 64
      let dedans = false
      for (let q = 0, r = xs.length - 1; q < xs.length; r = q++) {
        if (ys[q] > y !== ys[r] > y && x < ((xs[r] - xs[q]) * (y - ys[q])) / (ys[r] - ys[q]) + xs[q]) dedans = !dedans
      }
      if (!dedans) continue
      const t = Math.min(1, Math.max(0, (x - e) / L))
      for (let k = 0; k < 3; k++) s[k] += c0[k] + (c1[k] - c0[k]) * t
      n++
    }
  }
  return s.map((v) => v / n)
}

async function phase9(j, page, ids) {
  const id = await degrade(page, ids.P, [868, 660, 880, 664], PP(12))
  const mesurer = async () => {
    await page.evaluate(() => window.__encre.tiles.clear())
    await attendreCouverture(page)
    await dodo(800)
    const ap = await page.evaluate((i) => window.__encre.aplat(i), id)
    const w = await page.evaluate((i) => { const s = window.__encre.strokes[i]; return [(s.wx0 + s.wx1) / 2, (s.wy0 + s.wy1) / 2] }, id)
    return { lu: await couleurEn(page, w[0], w[1], 2), att: moyenneDoc(ap) }
  }
  await pose(page, ...VUE)
  const avant = await mesurer()
  await page.evaluate((i) => window.encre.appeler('objets.nommer', { ids: [i], nom: 'petit-tourne' }), id)
  const q = await page.evaluate(() => window.encre.appeler('objets.modifier', { nom: 'petit-tourne', rotation: 90 }))
  await dodo(400)
  const apres = await mesurer()
  j.cas('9 · prémisse : la rotation change la moyenne attendue (lue au document)', `écart > 20 entre ${txt(avant.att)} et l’attendu neuf`,
    { ok: q.ok, avant: txt(avant.att), apres: txt(apres.att) }, q.ok && ecartMax(avant.att, apres.att) > 20)
  j.cas('9 · avant la rotation : le petit à sa moyenne', `≈ ${txt(avant.att)} ± 6`, txt(avant.lu), ecartMax(avant.lu, avant.att) <= 6)
  j.cas('9 · tourné de 90° à peinture égale : la moyenne SUIT la géométrie neuve', `≈ ${txt(apres.att)} ± 6`, txt(apres.lu), ecartMax(apres.lu, apres.att) <= 6)
  // Contre-preuve : le cache d'avant (par peinture seule) garde la couleur d'avant.
  // Retour à la géométrie d'avant, cuite SANS sabotage (le cache tient sa moyenne),
  // puis le sabotage et la rotation : la tuile doit garder la couleur d'avant.
  await page.evaluate(() => window.encre.appeler('objets.modifier', { nom: 'petit-tourne', rotation: -90 }))
  await dodo(300)
  await page.evaluate(() => window.__encre.tiles.clear())
  await attendreCouverture(page)
  await dodo(400)
  if (await sabotage(page, { ...NEUTRE, moyenneParPeinture: true })) {
    await page.evaluate(() => window.encre.appeler('objets.modifier', { nom: 'petit-tourne', rotation: 90 }))
    await dodo(300)
    const cp = await mesurer()
    j.cas('CP · moyenneParPeinture : tourné, la moyenne suit', `≈ ${txt(cp.att)} ± 6`, txt(cp.lu), ecartMax(cp.lu, cp.att) <= 6, { contrePreuve: true })
    await sabotage(page, NEUTRE)
  } else j.cas('CP · moyenneParPeinture : le sabotage existe', 'présent', 'ABSENT', false)
}

/**
 * LE PREMIER DÉZOOM À CACHE FROID. Page neuve, et un GRAIN DE SEL unique dans le
 * source des programmes du dégradé (`__encreNonceShader`, posé avant le chargement) :
 * aucun cache — ni celui du navigateur, ni celui du pilote Metal, qui survit d'un
 * lancement à l'autre — ne répond, la compilation est la PREMIÈRE. `mode` :
 * 'fond' (B, la compilation en arrière-plan), 'rendu' (A′, le préchauffage par le
 * rendu, au repos), 'sans' (la contre-preuve). Deux fenêtres mesurées :
 *  - la POSE : de la naissance du dégradé à la fin du préchauffage (au plus 4 s),
 *    caméra immobile — toute tâche longue y est le préchauffage (`longtask`), et le
 *    plus long écart entre deux frames (le processus GPU qui compile peut retarder
 *    les frames sans bloquer la page) ;
 *  - le DÉZOOM : la vue dense, la cuisson du dégradé chronométrée dans sa frame.
 */
async function premierDezoom(mode) {
  const o = await ouvrir({ base: URL_TESTE, w: W, h: H, query: '?seed=1', init: (n) => { window.__encreNonceShader = n }, initArg: Math.random() })
  const { page } = o
  try {
    await dodo(1000)
    if (mode === 'sans') await page.evaluate(() => window.__encre.sabotageDegradeSansPrechauffage(true))
    if (mode === 'rendu') await page.evaluate(() => window.__encre.sabotageDegradeChauffeParRendu(true))
    await pose(page, 5e5, 5e5, 1)
    const doc = peindre(N, 2029)
    for (let i = 0; i < doc.length; i += LOT) await exiger(page, 'dessin.chemins', { cadre: CADRE, chemins: doc.slice(i, i + LOT) })
    await dodo(1500)
    await page.evaluate(() => {
      const L = (window.__longues = [])
      new PerformanceObserver((l) => { for (const e of l.getEntries()) L.push({ t: e.startTime, ms: e.duration }) }).observe({ entryTypes: ['longtask'] })
    })
    const pose0 = await page.evaluate(() => performance.now())
    await degrade(page, (await exiger(page, 'calques.lister', {})).actif, RA, PA)
    const chauffe = await page.evaluate(async (t0) => {
      const E = window.__encre
      let ecartMax = 0
      let t = performance.now()
      while (performance.now() - t0 < 4000 && E.degradeRendu().prechauffages < 1) {
        await new Promise((r) => requestAnimationFrame(r))
        const u = performance.now()
        ecartMax = Math.max(ecartMax, u - t)
        t = u
      }
      // Une seconde de plus : la frame d'après la fin du préchauffage compte aussi.
      const t1 = performance.now()
      while (performance.now() - t1 < 1000) {
        await new Promise((r) => requestAnimationFrame(r))
        const u = performance.now()
        ecartMax = Math.max(ecartMax, u - t)
        t = u
      }
      const longues = window.__longues.filter((x) => x.t >= t0).map((x) => +x.ms.toFixed(1))
      return { fait: E.degradeRendu().prechauffages, dureeMs: +(t1 - t0).toFixed(0), longues, ecartFrameMax: +ecartMax.toFixed(1) }
    }, pose0)
    const r = await page.evaluate(async () => {
      const E = window.__encre
      const T = E.tiles
      const P = Object.getPrototypeOf(T)
      const f = P.cuireDegrade
      let dansFrame = 0
      const parFrame = []
      P.cuireDegrade = function (...a) {
        const t = performance.now()
        try {
          return f.apply(this, a)
        } finally {
          dansFrame += performance.now() - t
        }
      }
      const tk = E.app.ticker
      const maj = tk.update.bind(tk)
      tk.update = (t) => {
        dansFrame = 0
        const a = performance.now()
        maj(t)
        parFrame.push({ frame: performance.now() - a, cuisson: dansFrame })
      }
      try {
        E.teleporter(0, 500, 400, 1)
        const t0 = performance.now()
        while (performance.now() - t0 < 5000) await new Promise((res) => requestAnimationFrame(res))
      } finally {
        tk.update = maj
        P.cuireDegrade = f
      }
      const avecCuisson = parFrame.filter((x) => x.cuisson > 0)
      return {
        cuissonMax: +Math.max(0, ...avecCuisson.map((x) => x.cuisson)).toFixed(1),
        frameDeCuissonMax: +Math.max(0, ...avecCuisson.map((x) => x.frame)).toFixed(1),
        framesAvecCuisson: avecCuisson.length,
        couvert: E.stack.chunksCaches,
      }
    })
    return { mode, pose: chauffe, dezoom: r, erreurs: o.erreurs.length }
  } finally {
    await o.fermer()
  }
}

/** À cache FROID (grain de sel), la première cuisson coûte 127 à 207 ms sans
 * préchauffage, ~30 ms après la compilation en arrière-plan (la liaison de Pixi et
 * l'état de pipeline restent : dette nommée), 0,5 ms une fois le programme lié.
 * Le critère est celui de la RÈGLE N°1 : 50 ms par frame. */
const CUISSON_MAX_MS = 50
async function phaseP(j) {
  const b = await premierDezoom('fond')
  j.cas(`P · B, cache FROID : la compilation en ARRIÈRE-PLAN — aucune tâche > 50 ms ni frame retardée de plus de 50 ms à la pose ; au dézoom, la frame de la première cuisson ≤ ${CUISSON_MAX_MS} ms`,
    `compilé · 0 tâche longue à la pose · écart de frame ≤ 50 ms · frame de cuisson ≤ ${CUISSON_MAX_MS} ms`, b,
    b.pose.fait >= 1 && b.pose.longues.length === 0 && b.pose.ecartFrameMax <= 50 && b.dezoom.framesAvecCuisson >= 1 &&
      b.dezoom.frameDeCuissonMax <= CUISSON_MAX_MS && b.dezoom.couvert && b.erreurs === 0)
  j.note(`P · B : la première cuisson elle-même ${b.dezoom.cuissonMax} ms (froide : 127-207 ; liée : 0,5) — la liaison de Pixi reste, dette nommée`)
  const a = await premierDezoom('rendu')
  j.note(`P · A′ (repli sans l'extension), cache FROID : tâches longues à la pose ${JSON.stringify(a.pose.longues)}, écart de frame max ${a.pose.ecartFrameMax} ms ; au dézoom, cuisson ${a.dezoom.cuissonMax} ms`)
  const c = await premierDezoom('sans')
  j.cas(`CP · sans préchauffage, cache FROID : la frame de la première cuisson ≤ ${CUISSON_MAX_MS} ms`, `frame de cuisson ≤ ${CUISSON_MAX_MS} ms`, c,
    c.dezoom.framesAvecCuisson >= 1 && c.dezoom.frameDeCuissonMax <= CUISSON_MAX_MS, { contrePreuve: true })
}

/* ───────────────────────────── l'exécution ───────────────────────────── */

await jouer('banc:degrade-lointain — le dégradé dans le champ lointain (G2a)', async (j) => {
  // Le PREMIER dézoom d'abord : il veut des pages NEUVES (aucun programme lié).
  if (joue('P')) await phaseP(j)
  const s = await ouvrir({ base: URL_TESTE, w: W, h: H, query: '?seed=1' })
  const { page, cdp } = s
  const consoleErreurs = []
  page.on('console', (m) => { if (m.type() === 'error') consoleErreurs.push(m.text()) })
  try {
    const t0 = Date.now()
    const sc = await scene(page, cdp)
    const L = sc.lu
    j.cas('prémisse · document posé', `≥ ${N} traits, 50 dégradés, une bande de gomme dans A, B écrêté, C verrouillé`,
      `${JSON.stringify({ ...L, modeGomme: sc.modeGomme })} · ${((Date.now() - t0) / 1000).toFixed(0)} s`,
      L.traits >= N && L.degrades === 3 + 8 + 40 && L.bandes === 1 && L.ecrete && L.verrouille && sc.modeGomme === 'pixel')
    const filet = async (quoi) => {
      const f = await page.evaluate(() => window.__encre.filet())
      j.cas(`${quoi} : aucune exception dans une frame (filet du ticker)`, '0', `${f.n}${f.dernier ? ' · ' + f.dernier : ''}`, f.n === 0)
    }
    if (joue(1)) await phase1(j, page)
    if (joue(2)) await phase2(j, page)
    if (joue(3)) await phase3(j, page)
    if (joue(4)) await phase4(j, page)
    await filet('1-4')
    if (joue(5)) await phase5(j, page, sc.dA)
    if (joue(6)) await phase6(j, page)
    if (joue(7)) await phase7(j, page)
    if (joue(8)) await phase8(j, page)
    if (joue(9)) await phase9(j, page, sc.ids)
    await filet('5-8')
  } finally {
    j.cas('console sans erreur', '0', consoleErreurs.length ? consoleErreurs.slice(0, 3).join(' | ') : '0', consoleErreurs.length === 0)
    await s.fermer()
  }
})
