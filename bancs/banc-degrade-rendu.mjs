/**
 * BANC DU RENDU DU DÉGRADÉ, DE PRÈS ET OPAQUE (tranche G1a-1, `docs/degrade/spec.md` § 8).
 *
 * L'ORACLE EST UNE RÉFÉRENCE f64 ÉCRITE ICI, à part du module et du shader : pour
 * chaque pixel de la fenêtre de mesure, son CENTRE est ramené de l'écran au repère
 * de l'aplat par l'inverse EXACT de `camera.worldToScreenX/Y` (pose lue dans la
 * page), puis t et la couleur sont calculés en f64. L'écran est la capture
 * (ce que l'artiste voit), décodée dans la page. Critères (spec § 8) : chaque
 * pixel ≤ 2/255, chaque bloc 4 × 4 en moyenne ≤ 0,5/255 (le tramage ±½ LSB
 * s'y annule). Les pixels qu'une DISCONTINUITÉ traverse (arrêt dur, bord de
 * période, couture de l'angulaire — leur antialiasing sur un pixel) sont exclus
 * de ce critère et jugés à part : la position de l'arrêt dur à ≤ 0,5 px.
 *
 * ═══ LES PHASES ═══
 *  O. Oracle : linéaire sRGB à arrêt dur, radial OKLab répété, angulaire sRGB
 *     (couture) — à ×1, à ×10³, canevas tourné de 30°, et en `?legacy=1`.
 *  S. L'arrêt dur à ≤ 0,5 px de sa place analytique (×1, ×10³).
 *  Z. Au-delà du régime direct (|AB| à l'écran > 2²⁰ px) : rendu UNI au premier
 *     arrêt, NOMMÉ (sonde), jamais faux ni NaN ; retour au dégradé en dézoomant.
 *  P. 24 paires d'`order` consécutifs dégradé / aplat uni opaque : le plus
 *     récent passe dessus (profondeur de la bande opaque).
 *  G. Gomme pixel : une bande plus RÉCENTE troue le dégradé (papier), une plus
 *     ANCIENNE est sans effet.
 *  U. ⌘Z → l'aplat uni revient, ⇧⌘Z → le dégradé revient, sans fondu (les
 *     deux mesures, à la frame et après 500 ms réelles, égales).
 *  T. Sélection : rendu uni à la teinte, puis le dégradé à la désélection.
 *  C. Un calque (chemin qui serait direct) ≡ deux : le composite est exigé.
 *  H. Corpus sans dégradé (`ENCRE_URL_TEMOIN`) : `?seed=8000` au pixel.
 *
 * CONTRE-PREUVE : `sabotageDegradeAuChamp` (le dégradé reste au champ, uni) —
 * l'oracle de O doit tomber. ROUGE SUR HEAD : le rendu n'existe pas (uni).
 *
 *   ENCRE_URL=http://localhost:4293/ ENCRE_URL_TEMOIN=http://localhost:4292/ npm run banc:degrade-rendu
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const W = 1280
const H = 800
/** La fenêtre de mesure (px écran) : loin des barres et des panneaux. */
const FEN = { x: 360, y: 180, width: 560, height: 440 }
const TOL_PIXEL = 2
const TOL_BLOC = 0.5
/** Un pixel dont un voisin diffère de plus que ceci (sur 255) est traversé par une discontinuité. */
const SAUT = 12

/* ─────────────── les peintures d'essai, ANNONCÉES avant toute mesure ─────────────── */

/** Une zone bien plus grande que la vue : aucun bord d'aplat dans la fenêtre. */
const ZONE = [-6000, -6000, 6000, -6000, 6000, 6000, -6000, 6000]
const LIN = {
  genre: 'degrade', forme: 'lineaire', repere: [600, 150, -150, 600, -300, -100], etendue: 'prolonger', espace: 'srgb', role: 'peindre',
  couleurs: [{ t: 0, hex: '#d03020' }, { t: 0.5, hex: '#20b040' }, { t: 0.5, hex: '#2040d0' }, { t: 1, hex: '#f0e0a0' }],
  opacites: [{ t: 0, a: 1 }],
}
const RAD = {
  genre: 'degrade', forme: 'radial', repere: [260, 0, 0, 260, 40, -30], etendue: 'repeter', espace: 'oklab', role: 'peindre',
  couleurs: [{ t: 0.1, hex: '#2a4bd7' }, { t: 0.9, hex: '#f2d43c' }],
  opacites: [{ t: 0, a: 1 }],
}
const ANG = {
  genre: 'degrade', forme: 'angulaire', repere: [200, 40, -40, 200, 30, 20], etendue: 'prolonger', espace: 'srgb', role: 'peindre',
  couleurs: [{ t: 0, hex: '#e04040' }, { t: 0.35, hex: '#40c0a0' }, { t: 0.7, hex: '#4040e0' }, { t: 1, hex: '#e0c040' }],
  opacites: [{ t: 0, a: 1 }],
}

/* ─────────────── LA RÉFÉRENCE f64, écrite À PART du module et du shader ─────────────── */

const ref = (() => {
  const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255)
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
  const enc = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)
  const versLab = ([r, g, b]) => {
    const [R, G, B] = [lin(r), lin(g), lin(b)]
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
  }
  const depuisLab = ([L, a, b]) => {
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3)
    const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3)
    const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3)
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
      .map((c) => enc(Math.min(1, Math.max(0, c))))
  }
  const piste = (arrets, t, val) => {
    if (!(t >= arrets[0].t)) return val(arrets[0])
    let i = arrets.length - 1
    while (arrets[i].t > t) i--
    if (i === arrets.length - 1) return val(arrets[i])
    const w = (t - arrets[i].t) / (arrets[i + 1].t - arrets[i].t)
    const a = val(arrets[i])
    const b = val(arrets[i + 1])
    return a.map((v, k) => (1 - w) * v + w * b[k])
  }
  const etendre = (e, t) => (e === 'repeter' ? ((t % 1) + 1) % 1 : e === 'miroir' ? (((t % 2) + 2) % 2 > 1 ? 2 - (((t % 2) + 2) % 2) : ((t % 2) + 2) % 2) : t)
  const couleur = (p, tb) => {
    const t = etendre(p.etendue, tb)
    return p.espace === 'oklab' ? depuisLab(piste(p.couleurs, t, (c) => versLab(hex(c.hex)))) : piste(p.couleurs, t, (c) => hex(c.hex))
  }
  const tAu = (p, x, y) => {
    const [a, b, c, d, e, f] = p.repere
    const det = a * d - c * b
    const X = x - e
    const Y = y - f
    const u = (X * d - c * Y) / det
    const v = (a * Y - b * X) / det
    if (p.forme === 'lineaire') return u
    if (p.forme === 'radial') return Math.sqrt(u * u + v * v)
    const th = Math.atan2(v, u) / (2 * Math.PI)
    return th < 0 ? th + 1 : th
  }
  return { couleur, tAu }
})()

/* ─────────────────────────────── outillage ─────────────────────────────── */

const dodo = async (page, ms = 300) => {
  await page.waitForTimeout(ms)
  await frame(page, 6)
}

/** La capture de la fenêtre de mesure, RGBA brut, décodée dans la page. */
async function capture(page) {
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

/** La pose de la caméra (racine), lue dans la page. */
const pose = (page) => page.evaluate(() => {
  const c = window.__encre.camera
  return { x: c.x, y: c.y, z: c.zoom, cos: c.cosA, sin: c.sinA, w: c.viewW, h: c.viewH }
})

/** Le centre d'un pixel de la fenêtre → px de DESSIN d'un aplat (origine, drawZoom). */
function versLocal(cam, ap, px, py) {
  const dx = FEN.x + px + 0.5 - cam.w / 2
  const dy = FEN.y + py + 0.5 - cam.h / 2
  const wx = cam.x + (dx * cam.cos + dy * cam.sin) / cam.z
  const wy = cam.y + (-dx * cam.sin + dy * cam.cos) / cam.z
  return [(wx - ap.ox) * ap.dz, (wy - ap.oy) * ap.dz]
}

/** L'oracle sur toute la fenêtre : couleurs attendues (×255) et masque des discontinuités. */
function oracle(cam, ap, p) {
  const n = FEN.width * FEN.height
  const att = new Float64Array(n * 3)
  // Le voisinage déborde d'UN pixel de la fenêtre : un pixel du bord voisin d'une
  // discontinuité juste dehors est masqué comme les autres.
  const ext = (x, y) => {
    const [lx, ly] = versLocal(cam, ap, x, y)
    return ref.couleur(p, ref.tAu(p, lx, ly)).map((v) => v * 255)
  }
  for (let y = 0; y < FEN.height; y++) for (let x = 0; x < FEN.width; x++) {
    const c = ext(x, y)
    for (let k = 0; k < 3; k++) att[(y * FEN.width + x) * 3 + k] = c[k]
  }
  const lire = (x, y) => (x >= 0 && y >= 0 && x < FEN.width && y < FEN.height
    ? [0, 1, 2].map((k) => att[(y * FEN.width + x) * 3 + k])
    : ext(x, y))
  const masque = new Uint8Array(n)
  for (let y = 0; y < FEN.height; y++) for (let x = 0; x < FEN.width; x++) {
    const i = y * FEN.width + x
    for (const [vx, vy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const v = lire(x + vx, y + vy)
      for (let k = 0; k < 3; k++) if (Math.abs(att[i * 3 + k] - v[k]) > SAUT) masque[i] = 1
    }
  }
  return { att, masque }
}

/** Écart de l'écran à l'oracle : pire pixel, pire bloc 4 × 4, part masquée. */
function ecart(rgba, o) {
  let pire = 0
  let ou = null
  let masques = 0
  for (let i = 0; i < FEN.width * FEN.height; i++) {
    if (o.masque[i]) { masques++; continue }
    for (let k = 0; k < 3; k++) {
      const d = Math.abs(rgba[i * 4 + k] - o.att[i * 3 + k])
      if (d > pire) { pire = d; ou = `(${i % FEN.width}, ${Math.floor(i / FEN.width)}) canal ${k} : ${rgba[i * 4 + k]} au lieu de ${o.att[i * 3 + k].toFixed(2)}` }
    }
  }
  let pireBloc = 0
  for (let by = 0; by + 4 <= FEN.height; by += 4) for (let bx = 0; bx + 4 <= FEN.width; bx += 4) {
    let plein = true
    const s = [0, 0, 0]
    const r = [0, 0, 0]
    for (let y = by; y < by + 4 && plein; y++) for (let x = bx; x < bx + 4; x++) {
      const i = y * FEN.width + x
      if (o.masque[i]) { plein = false; break }
      for (let k = 0; k < 3; k++) { s[k] += rgba[i * 4 + k]; r[k] += o.att[i * 3 + k] }
    }
    if (!plein) continue
    for (let k = 0; k < 3; k++) pireBloc = Math.max(pireBloc, Math.abs(s[k] - r[k]) / 16)
  }
  return { pire, pireBloc, ou, masques: masques / (FEN.width * FEN.height) }
}
const fmt = (e) => `pixel ${e.pire.toFixed(2)} · bloc ${e.pireBloc.toFixed(3)} · masqué ${(100 * e.masques).toFixed(1)} %${e.pire > TOL_PIXEL ? ` (${e.ou})` : ''}`
const tenu = (e) => e.pire <= TOL_PIXEL && e.pireBloc <= TOL_BLOC && e.masques < 0.2

/** Page neuve : `?seed=1` (persistance coupée), caméra posée, un aplat-zone dégradé. */
async function scene(page, p, { query = '?seed=1', angle = 0, sabotage = false } = {}) {
  await page.goto(URL_TESTE + query, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
  await frame(page, 6)
  if (sabotage) await page.evaluate(() => window.__encre.sabotageDegradeAuChamp(true))
  const id = await page.evaluate((an) => {
    const E = window.__encre
    const c = E.camera
    c.stopGlide()
    c.zoomAtDirect(c.viewW / 2, c.viewH / 2, 1 / c.tzoom)
    c.x = c.tx = 0
    c.y = c.ty = 0
    const r = E.poserAplat({ anneaux: an, debuts: [0, 4], ox: 0, oy: 0, drawZoom: 1, couleur: '#808080' })
    return r.ok ? r.id : null
  }, ZONE)
  if (id === null) throw new Error('aplat-zone refusé')
  if (angle !== 0) await page.evaluate((a) => window.__encre.setAngle(a), angle)
  if (p !== null) {
    const r = await page.evaluate(([i, q]) => window.__encre.poserDegrade(i, q), [id, p])
    if (!r.ok) throw new Error(`poserDegrade refusé : ${r.raison}`)
  }
  await dodo(page, 300)
  return id
}

/** Zoom ×f vers un point MONDE (ramené au centre de la fenêtre de mesure). */
async function zoomerVers(page, wx, wy, f) {
  await page.evaluate(([x, y, ff, fx, fy]) => {
    const c = window.__encre.camera
    c.stopGlide()
    // Le point visé au CENTRE de la fenêtre de mesure, puis le zoom autour de lui.
    c.x = c.tx = x
    c.y = c.ty = y
    c.zoomAtDirect(fx, fy, ff)
  }, [wx, wy, f, FEN.x + FEN.width / 2, FEN.y + FEN.height / 2])
  await dodo(page, 400)
}

/** L'abscisse (px, à 1/100) où la ligne `y` de la capture croise la mi-hauteur du canal `k` entre `a` et `b`. */
function croisement(rgba, y, k, a, b) {
  const mi = (a + b) / 2
  for (let x = 0; x + 1 < FEN.width; x++) {
    const v0 = rgba[(y * FEN.width + x) * 4 + k]
    const v1 = rgba[(y * FEN.width + x + 1) * 4 + k]
    if ((v0 - mi) * (v1 - mi) <= 0 && v0 !== v1) return x + 0.5 + (mi - v0) / (v1 - v0)
  }
  return null
}
/** La même abscisse, analytique : où t = 0,5 sur la ligne `y` (bissection en f64). */
function croisementAnalytique(cam, ap, p, y) {
  let lo = 0
  let hi = FEN.width - 1
  const tx = (x) => {
    const dx = FEN.x + x - cam.w / 2
    const dy = FEN.y + y + 0.5 - cam.h / 2
    const wx = cam.x + (dx * cam.cos + dy * cam.sin) / cam.z
    const wy = cam.y + (-dx * cam.sin + dy * cam.cos) / cam.z
    return ref.tAu(p, (wx - ap.ox) * ap.dz, (wy - ap.oy) * ap.dz) - 0.5
  }
  if (tx(lo) * tx(hi) > 0) return null
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2
    if (tx(lo) * tx(m) <= 0) hi = m
    else lo = m
  }
  return (lo + hi) / 2
}

const AP = { ox: 0, oy: 0, dz: 1 }
const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
const pixelEn = (rgba, x, y) => [0, 1, 2].map((k) => rgba[(y * FEN.width + x) * 4 + k])
const proche = (a, b, tol = 3) => a.every((v, k) => Math.abs(v - b[k]) <= tol)

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU RENDU DU DÉGRADÉ, DE PRÈS ET OPAQUE (G1a-1)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
  try {
    const crochets = await page.evaluate(() => typeof window.__encre.degradeRendu === 'function' && typeof window.__encre.poserDegrade === 'function')
    j.cas('prémisse · le rendu du dégradé existe (`__encre.degradeRendu`, `__encre.poserDegrade`)', 'présents', crochets ? 'présents' : 'ABSENTS', crochets)
    if (!crochets) return

    /* ── O / S. l'oracle, à ×1, à ×10³, tourné, legacy ── */
    const juger = async (nom, p, opts = {}, zoom = null) => {
      const id = await scene(page, p, opts)
      if (zoom !== null) await zoomerVers(page, zoom.x, zoom.y, zoom.f)
      const cam = await pose(page)
      const e = ecart(await capture(page), oracle(cam, AP, p))
      const etat = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
      j.cas(`O · ${nom} : l’écran ≡ l’oracle f64`, `pixel ≤ ${TOL_PIXEL}/255 · bloc ≤ ${TOL_BLOC}/255 · masqué < 20 % · au mesh, non uni`,
        `${fmt(e)} · ${JSON.stringify(etat)}`, tenu(e) && etat?.maillage === true && etat.uni === false)
      return { id, cam }
    }
    await juger('linéaire sRGB, arrêt dur, ×1', LIN)
    {
      const cam = await pose(page)
      const rgba = await capture(page)
      // L'arrêt vert → bleu : canal bleu (2), de 0x40 à 0xd0.
      let pire = 0
      let vus = 0
      for (const y of [40, 140, 240, 340]) {
        const mesure = croisement(rgba, y, 2, 0x40, 0xd0)
        const analytique = croisementAnalytique(cam, AP, LIN, y)
        if (mesure === null || analytique === null) continue
        vus++
        pire = Math.max(pire, Math.abs(mesure - analytique))
      }
      j.cas('S · l’arrêt dur est à sa place analytique, ×1', '4 lignes · écart ≤ 0,5 px', `${vus} ligne(s) · écart max ${pire.toFixed(3)} px`, vus === 4 && pire <= 0.5)
    }
    await juger('radial OKLab répété, ×1', RAD)
    await juger('angulaire sRGB (couture), ×1', ANG)
    await juger('linéaire sRGB, canevas tourné de 30°, ×1', LIN, { angle: Math.PI / 6 })
    await juger('linéaire sRGB, ×10³ sur l’arrêt dur', LIN, {}, { x: 0, y: -25, f: 1000 })
    {
      const cam = await pose(page)
      const rgba = await capture(page)
      let pire = 0
      let vus = 0
      for (const y of [40, 140, 240, 340]) {
        const mesure = croisement(rgba, y, 2, 0x40, 0xd0)
        const analytique = croisementAnalytique(cam, AP, LIN, y)
        if (mesure === null || analytique === null) continue
        vus++
        pire = Math.max(pire, Math.abs(mesure - analytique))
      }
      j.cas('S · l’arrêt dur est à sa place analytique, ×10³', '4 lignes · écart ≤ 0,5 px', `${vus} ligne(s) · écart max ${pire.toFixed(3)} px`, vus === 4 && pire <= 0.5)
      // L'ENTRÉE EN LOUPE, dite (garde G1a-1) : à ×10³, la zone de 12 000 px de dessin
      // est ré-ancrée — le cas ci-dessus a donc bien été joué SOUS loupe, au mesh du dégradé.
      const etL = await page.evaluate(() => {
        const E = window.__encre
        const s = E.strokes.find((x) => !x.deleted && x.forme === 'aplat')
        return s === undefined ? null : E.degradeEtat(s.id)
      })
      j.cas('L · ×10³ : l’aplat dégradé est ENTRÉ en loupe, toujours au mesh du dégradé', 'loupe · maillage · non uni',
        JSON.stringify(etL), etL?.loupe === true && etL?.maillage === true && etL?.uni === false)
    }
    await juger('angulaire sRGB, ×10³ près du centre', ANG, {}, { x: 30.12, y: 20.08, f: 1000 })
    await juger('linéaire sRGB, `?legacy=1`', LIN, { query: '?seed=1&legacy=1' })

    /* ── Z. au-delà du régime direct : uni, nommé ── */
    {
      const id = await scene(page, LIN)
      const h0 = (await page.evaluate(() => window.__encre.degradeRendu())).horsRegime
      // |AB| = 618 px de dessin : ×10⁴ le porte à 6·10⁶ px d'écran (> 2²⁰).
      await zoomerVers(page, -200, -50, 1e4)
      const rg = await page.evaluate(() => window.__encre.degradeRendu())
      const et = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
      const rgba = await capture(page)
      const centre = pixelEn(rgba, FEN.width / 2, FEN.height / 2)
      j.cas('Z · au-delà du régime direct (|AB| à l’écran > 2²⁰ px) : rendu UNI au premier arrêt, COMPTÉ, jamais faux ni NaN',
        'uni · horsRegime +1 · le centre au premier arrêt #d03020 à ±3', `uni ${et?.uni} · horsRegime ${h0} → ${rg.horsRegime} · centre ${centre.join(',')}`,
        et?.uni === true && rg.horsRegime === h0 + 1 && proche(centre, rgb('#d03020')))
      await zoomerVers(page, 0, 0, 1e-4)
      const cam = await pose(page)
      const e = ecart(await capture(page), oracle(cam, AP, LIN))
      const et2 = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
      j.cas('Z · revenu dans le régime direct : le dégradé revient, conforme à l’oracle', 'non uni · oracle tenu', `uni ${et2?.uni} · ${fmt(e)}`, et2?.uni === false && tenu(e))
      // LA SORTIE DE LOUPE, dite : revenu à ×1, l'aplat a quitté la loupe et vit sur
      // le mesh du dégradé hors loupe (ni au champ, ni sur le mesh ordinaire).
      j.cas('L · revenu à ×1 : l’aplat est SORTI de la loupe, au mesh du dégradé', 'hors loupe · maillage · hors champ',
        JSON.stringify(et2), et2?.loupe === false && et2?.maillage === true && et2?.auChamp === false)
    }

    /* ── R. pas de reconstruction par la dérive de zoom hors loupe (garde G1a-1) ── */
    {
      await page.goto(URL_TESTE + '?seed=1', { waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
      await frame(page, 6)
      const id = await page.evaluate((q) => {
        const E = window.__encre
        const r = E.poserAplat({ anneaux: [-300, -200, 300, -200, 300, 200, -300, 200], debuts: [0, 4], ox: 0, oy: 0, drawZoom: 1, couleur: '#808080' })
        E.poserDegrade(r.id, q)
        return r.id
      }, LIN)
      await dodo(page, 300)
      const c0 = (await page.evaluate(() => window.__encre.degradeRendu())).construits
      let loupes = 0
      for (let k = 0; k < 6; k++) {
        await page.evaluate(() => {
          const c = window.__encre.camera
          c.stopGlide()
          c.zoomAtDirect(c.viewW / 2, c.viewH / 2, Math.pow(10, 1 / 6))
        })
        await dodo(page, 200)
        if ((await page.evaluate((i) => window.__encre.degradeEtat(i), id))?.loupe) loupes++
      }
      const c1 = (await page.evaluate(() => window.__encre.degradeRendu())).construits
      const z = await page.evaluate(() => window.__encre.camera.zoom)
      j.cas('R · zoom de ×1 à ×10 hors loupe : le mesh du dégradé n’est JAMAIS reconstruit (dérives de ×1,35 comprises)',
        '0 reconstruction · jamais en loupe', `construits ${c0} → ${c1} · zoom ×${z.toFixed(2)} · pas en loupe ${loupes}/6`, c1 === c0 && loupes === 0 && z > 9.9)
    }

    /* ── A. le RITE d'origine flottante avec un dégradé monté (garde G1a-1) ── */
    {
      await page.goto(URL_TESTE + '?seed=1', { waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
      await frame(page, 6)
      const err0 = erreurs.length
      // Un dégradé posé à 10¹⁰ de l'origine, monté, puis un zoom ×200 sur lui : le
      // produit |centre| × zoom (2·10¹²) passe le seuil du rite (10¹²).
      const L = 1e10
      const id = await page.evaluate(([q, x]) => {
        const E = window.__encre
        const c = E.camera
        c.stopGlide()
        c.x = c.tx = x
        c.y = c.ty = 0
        const r = E.poserAplat({ anneaux: [-6000, -6000, 6000, -6000, 6000, 6000, -6000, 6000], debuts: [0, 4], ox: x, oy: 0, drawZoom: 1, couleur: '#808080' })
        E.poserDegrade(r.id, q)
        return r.id
      }, [LIN, L])
      await dodo(page, 300)
      const r0 = await page.evaluate(() => window.__encre.rebasages())
      const monte = (await page.evaluate((i) => window.__encre.degradeEtat(i), id))?.maillage
      for (let k = 0; k < 4 && (await page.evaluate(() => window.__encre.rebasages())) === r0; k++) {
        await page.evaluate(() => {
          const c = window.__encre.camera
          c.stopGlide()
          c.zoomAtDirect(c.viewW / 2, c.viewH / 2, 4)
        })
        await dodo(page, 300)
      }
      const r1 = await page.evaluate(() => window.__encre.rebasages())
      await dodo(page, 300)
      const et = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
      const cam = await pose(page)
      const e = ecart(await capture(page), oracle(cam, { ox: et.originX, oy: et.originY, dz: et.drawZoom }, LIN))
      j.cas('A · un dégradé MONTÉ traverse le rite d’origine flottante (|x| = 10¹⁰, zoom ×256) : 0 erreur de page, oracle tenu après le rite',
        'monté · rite +1 · 0 pageerror · origine rebasée · oracle tenu',
        `monté ${monte} · rites ${r0} → ${r1} · erreurs ${erreurs.length - err0}${erreurs.length > err0 ? ` (${erreurs[err0].slice(0, 80)})` : ''} · origine ${et?.originX?.toExponential(3)} · ${fmt(e)}`,
        monte === true && r1 > r0 && erreurs.length === err0 && Math.abs(et.originX) < L / 2 && tenu(e))
    }

    /* ── P. 24 paires d'order consécutifs dégradé / uni opaque ── */
    {
      await scene(page, null)
      const resultats = await page.evaluate(() => {
        const E = window.__encre
        const out = []
        for (let k = 0; k < 24; k++) {
          const cx = -480 + (k % 6) * 190
          const cy = -240 + Math.floor(k / 6) * 160
          const D = { anneaux: [-60, -50, 60, -50, 60, 50, -60, 50], debuts: [0, 4], ox: cx - 30, oy: cy, drawZoom: 1, couleur: '#808080' }
          const U = { anneaux: [-60, -50, 60, -50, 60, 50, -60, 50], debuts: [0, 4], ox: cx + 30, oy: cy, drawZoom: 1, couleur: '#1e1e1e' }
          const peindre = (id) => E.poserDegrade(id, { genre: 'degrade', forme: 'lineaire', repere: [120, 0, 0, 120, -60, 0], etendue: 'prolonger', espace: 'srgb', role: 'peindre', couleurs: [{ t: 0, hex: '#ff8000' }, { t: 1, hex: '#00c0ff' }], opacites: [{ t: 0, a: 1 }] })
          if (k % 2 === 0) {
            const d = E.poserAplat(D)
            peindre(d.id)
            E.poserAplat(U)
          } else {
            E.poserAplat(U)
            const d = E.poserAplat(D)
            peindre(d.id)
          }
          out.push({ k, cx, cy, recent: k % 2 === 0 ? 'uni' : 'degrade' })
        }
        return out
      })
      await dodo(page, 400)
      const png = await page.screenshot({ type: 'png' })
      const lus = await page.evaluate(async ([b64, pts]) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + b64
        await img.decode()
        const cv = document.createElement('canvas')
        cv.width = img.width
        cv.height = img.height
        const ctx = cv.getContext('2d')
        ctx.drawImage(img, 0, 0)
        const c = window.__encre.camera
        return pts.map(([x, y]) => {
          const d = ctx.getImageData(Math.round(c.worldToScreenX(x, y)), Math.round(c.worldToScreenY(x, y)), 1, 1).data
          return [d[0], d[1], d[2]]
        })
      }, [png.toString('base64'), resultats.map((r) => [r.cx, r.cy])])
      // Au centre de la paire (recouvrement) : t du dégradé = (30 + 60) / 120 = 0,75.
      const attenduDeg = ref.couleur({ etendue: 'prolonger', espace: 'srgb', couleurs: [{ t: 0, hex: '#ff8000' }, { t: 1, hex: '#00c0ff' }] }, 0.75).map((v) => v * 255)
      let bons = 0
      const fautes = []
      resultats.forEach((r, i) => {
        const ok = r.recent === 'uni' ? proche(lus[i], rgb('#1e1e1e')) : proche(lus[i], attenduDeg, 4)
        if (ok) bons++
        else fautes.push(`#${r.k} (${r.recent} récent) lu ${lus[i].join(',')}`)
      })
      j.cas('P · 24 paires d’`order` consécutifs dégradé / aplat uni opaque : le plus RÉCENT passe dessus',
        '24/24', `${bons}/24${fautes.length ? ` — ${fautes.slice(0, 3).join(' ; ')}` : ''}`, bons === 24)
    }

    /* ── G. gomme pixel : plus récente troue, plus ancienne sans effet ── */
    {
      await scene(page, null)
      const papier = await page.evaluate(() => window.__encre.stack.background.color)
      const papierRgb = typeof papier === 'number' ? [(papier >> 16) & 255, (papier >> 8) & 255, papier & 255] : rgb(papier)
      const gommer = async (wy) => {
        await choisirOutil(page, 'gomme')
        const [x0, y0, x1, y1] = await page.evaluate(([a, b, c]) => {
          const C = window.__encre.camera
          return [C.worldToScreenX(a, b), C.worldToScreenY(a, b), C.worldToScreenX(c, b), C.worldToScreenY(c, b)]
        }, [-250, wy, 250])
        const pts = segment(x0, y0, x1, y1, 30, 0.8)
        const gene = await obstacle(page, pts)
        if (gene !== null) throw new Error(`gomme masquée : ${gene}`)
        await geste(cdp, pts, { type: 'pen' })
        await dodo(page, 300)
      }
      const peint = { genre: 'degrade', forme: 'lineaire', repere: [400, 0, 0, 400, -200, 0], etendue: 'prolonger', espace: 'srgb', role: 'peindre', couleurs: [{ t: 0, hex: '#ff8000' }, { t: 1, hex: '#00c0ff' }], opacites: [{ t: 0, a: 1 }] }
      // ANCIENNE : un aplat uni sous la bande, gommé, PUIS le dégradé posé dessus.
      await page.evaluate(() => window.__encre.poserAplat({ anneaux: [-200, -60, 200, -60, 200, 60, -200, 60], debuts: [0, 4], ox: 0, oy: -120, drawZoom: 1, couleur: '#303030' }))
      await gommer(-120)
      const dA = await page.evaluate(() => window.__encre.poserAplat({ anneaux: [-200, -60, 200, -60, 200, 60, -200, 60], debuts: [0, 4], ox: 0, oy: -120, drawZoom: 1, couleur: '#808080' }))
      await page.evaluate(([i, p]) => window.__encre.poserDegrade(i, p), [dA.id, peint])
      // RÉCENTE : le dégradé d'abord, la bande ensuite.
      const dB = await page.evaluate(() => window.__encre.poserAplat({ anneaux: [-200, -60, 200, -60, 200, 60, -200, 60], debuts: [0, 4], ox: 0, oy: 120, drawZoom: 1, couleur: '#808080' }))
      await page.evaluate(([i, p]) => window.__encre.poserDegrade(i, p), [dB.id, peint])
      await gommer(120)
      await dodo(page, 400)
      const png = await page.screenshot({ type: 'png' })
      const lus = await page.evaluate(async ([b64, pts]) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + b64
        await img.decode()
        const cv = document.createElement('canvas')
        cv.width = img.width
        cv.height = img.height
        const ctx = cv.getContext('2d')
        ctx.drawImage(img, 0, 0)
        const c = window.__encre.camera
        return pts.map(([x, y]) => {
          const d = ctx.getImageData(Math.round(c.worldToScreenX(x, y)), Math.round(c.worldToScreenY(x, y)), 1, 1).data
          return [d[0], d[1], d[2]]
        })
      }, [png.toString('base64'), [[0, -120], [0, 120]]])
      const milieu = ref.couleur(peint, 0.5).map((v) => v * 255)
      j.cas('G · une bande de gomme pixel PLUS ANCIENNE que le dégradé est sans effet sur lui',
        `le dégradé à t = 0,5 (${milieu.map((v) => v.toFixed(0)).join(',')})`, `lu ${lus[0].join(',')}`, proche(lus[0], milieu, 4))
      j.cas('G · une bande PLUS RÉCENTE le troue : le papier', `papier ${papierRgb.join(',')}`, `lu ${lus[1].join(',')}`, proche(lus[1], papierRgb, 4))
    }

    /* ── U. ⌘Z / ⇧⌘Z sans fondu ── */
    {
      const id = await scene(page, LIN)
      const cam = await pose(page)
      const o = oracle(cam, AP, LIN)
      await page.evaluate(() => window.encre.appeler('historique.annuler', {}))
      await frame(page, 2)
      const a1 = await capture(page)
      await page.waitForTimeout(500)
      const a2 = await capture(page)
      const uni = rgb('#808080')
      const centreA = pixelEn(a1, FEN.width / 2, FEN.height / 2)
      j.cas('U · ⌘Z : l’aplat redevient UNI tout de suite, sans fondu (frame suivante ≡ 500 ms après)',
        `centre ${uni.join(',')} · les deux captures égales`, `centre ${centreA.join(',')} · ${Buffer.compare(a1, a2) === 0 ? 'égales' : 'DIFFÉRENTES'} · ${JSON.stringify(await page.evaluate((i) => window.__encre.degradeEtat(i), id))}`,
        proche(centreA, uni) && Buffer.compare(a1, a2) === 0)
      await page.evaluate(() => window.encre.appeler('historique.retablir', {}))
      await frame(page, 2)
      const r1 = await capture(page)
      await page.waitForTimeout(500)
      const r2 = await capture(page)
      const e = ecart(r1, o)
      j.cas('U · ⇧⌘Z : le dégradé revient tout de suite, conforme à l’oracle, sans fondu',
        'oracle tenu à la frame suivante · les deux captures égales', `${fmt(e)} · ${Buffer.compare(r1, r2) === 0 ? 'égales' : 'DIFFÉRENTES'}`, tenu(e) && Buffer.compare(r1, r2) === 0)
    }

    /* ── T. teinte de sélection ── */
    {
      const id = await scene(page, LIN)
      await choisirOutil(page, 'selection')
      const [sx, sy] = await page.evaluate(() => [window.__encre.camera.worldToScreenX(-200, 0), window.__encre.camera.worldToScreenY(-200, 0)])
      await geste(cdp, [[sx, sy, 0.5]], { type: 'pen' })
      await dodo(page, 300)
      const sel = await page.evaluate(() => window.__encre.state().selection)
      const etS = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
      await page.keyboard.press('Escape')
      await dodo(page, 300)
      const etD = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
      const cam = await pose(page)
      const e = ecart(await capture(page), oracle(cam, AP, LIN))
      j.cas('T · sélectionné : rendu uni à la teinte ; désélectionné : le dégradé, conforme à l’oracle',
        'sélection 1 · uni pendant · non uni après · oracle tenu', `sélection ${sel} · uni ${etS?.uni} → ${etD?.uni} · ${fmt(e)}`,
        sel === 1 && etS?.uni === true && etD?.uni === false && tenu(e))
    }

    /* ── C. un calque ≡ deux (le composite est exigé) ── */
    {
      await scene(page, LIN)
      const c1 = await capture(page)
      const comp1 = await page.evaluate(() => window.__encre.state().composite)
      await page.evaluate(() => {
        const E = window.__encre
        const actif = E.stack.activeId
        E.layerHooks.onAdd()
        E.stack.setActive?.(actif)
      })
      await dodo(page, 300)
      const c2 = await capture(page)
      let pire = 0
      for (let i = 0; i < c1.length; i += 4) for (let k = 0; k < 3; k++) pire = Math.max(pire, Math.abs(c1[i + k] - c2[i + k]))
      j.cas('C · un calque (le chemin direct, sans le dégradé) ≡ deux calques : composite EXIGÉ, même image',
        'composite vrai à un calque · écart ≤ 1/255', `composite ${comp1} · écart ${pire}`, comp1 === true && pire <= 1)
    }

    /* ── contre-preuve : le dégradé laissé au champ (uni) ── */
    {
      await scene(page, LIN, { sabotage: true })
      const cam = await pose(page)
      const e = ecart(await capture(page), oracle(cam, AP, LIN))
      j.cas('contre-preuve · sabotage « dégradé laissé au champ » : l’écran ≡ l’oracle', 'oracle tenu', fmt(e), tenu(e), { contrePreuve: true })
    }

    /* ── coût, informatif ── */
    {
      await scene(page, LIN)
      const ms = await page.evaluate(async () => {
        const t0 = performance.now()
        for (let i = 0; i < 30; i++) await new Promise((r) => requestAnimationFrame(r))
        return (performance.now() - t0) / 30
      })
      j.note(`coût · frame moyenne avec un dégradé plein écran (headless, rendu logiciel — indicatif seulement) : ${ms.toFixed(2)} ms`)
      /**
       * LE COMPOSITE EXIGÉ (garde G1a-1, mineur 3) : dès qu'un dégradé EXISTE, même
       * hors vue, le calque est composé dans sa cible. `?seed=8000` (un calque, vue
       * dense), pan continu de 120 frames : p95 de l'intervalle de frame et CPU de
       * composition (`perf().compose`), SANS puis AVEC un dégradé loin hors vue.
       * Headless (rendu logiciel) : ordre de grandeur seulement, la décision se
       * prend avant G3 sur la mesure de Reda.
       */
      const mesurer = async (avecDegrade) => {
        await page.goto(URL_TESTE + '?seed=8000', { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
        await frame(page, 30)
        await page.waitForTimeout(1200)
        if (avecDegrade) {
          await page.evaluate((q) => {
            const E = window.__encre
            const r = E.poserAplat({ anneaux: [0, 0, 100, 0, 100, 100, 0, 100], debuts: [0, 4], ox: 1e7, oy: 1e7, drawZoom: 1, couleur: '#808080' })
            E.poserDegrade(r.id, q)
          }, LIN)
          await frame(page, 10)
        }
        return page.evaluate(async () => {
          const E = window.__encre
          E.perf()
          const d = []
          let t = performance.now()
          for (let i = 0; i < 120; i++) {
            E.camera.tx += 3
            E.camera.x += 3
            E.camera.dirty = true
            await new Promise((r) => requestAnimationFrame(r))
            const n = performance.now()
            d.push(n - t)
            t = n
          }
          d.sort((a, b) => a - b)
          return { p95: d[Math.floor(d.length * 0.95)], compose: E.perf().compose, composite: E.state().composite }
        })
      }
      const sans = await mesurer(false)
      const avec = await mesurer(true)
      j.note(`coût du composite exigé · \`?seed=8000\`, un calque, pan de 120 frames (headless, indicatif) : SANS dégradé p95 ${sans.p95.toFixed(2)} ms, compose ${sans.compose.toFixed(1)} ms CPU, composite ${sans.composite} · AVEC un dégradé hors vue p95 ${avec.p95.toFixed(2)} ms, compose ${avec.compose.toFixed(1)} ms CPU, composite ${avec.composite}`)
    }

    const sg = await page.evaluate(() => window.__encre.sondeGrain?.() ?? null)
    j.cas('aucune écriture de grain tombée sur un shader sans groupe (`sondeGrain.sansGroupe`, garde G1a-1)', '0',
      JSON.stringify(sg), sg !== null && sg.sansGroupe === 0)
    j.cas('aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }

  /* ── H. corpus sans dégradé ── */
  if (URL_TEMOIN === null) {
    j.nonJoue('H · témoin ≡ patch sur `?seed=8000`', 'ENCRE_URL_TEMOIN absent')
  } else {
    const lire = async (url) => {
      const o = await ouvrir({ base: url, query: '?seed=8000', w: W, h: H })
      try {
        await frame(o.page, 30)
        await o.page.waitForTimeout(1200)
        await frame(o.page, 10)
        return await o.page.screenshot({ type: 'png' })
      } finally {
        await o.fermer()
      }
    }
    const t = await lire(URL_TEMOIN)
    const p = await lire(URL_TESTE)
    j.cas('H · `?seed=8000` : l’écran du patch est celui du témoin AU PIXEL', 'captures identiques', Buffer.compare(t, p) === 0 ? 'identiques' : 'DIFFÉRENTES', Buffer.compare(t, p) === 0)
  }
})
