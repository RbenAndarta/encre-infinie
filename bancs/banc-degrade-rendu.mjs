/**
 * BANC DU RENDU DU DÉGRADÉ OPAQUE, DE PRÈS ET EN ZOOM PROFOND (tranches G1a-1 et
 * G1a-2, `docs/degrade/spec.md` § 8).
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
 *  Z. Au-delà du régime direct (|AB| à l'écran > 2²⁰ px) : régime ANCRÉ (G1a-2),
 *     compté, conforme à l'oracle ; retour au régime direct en dézoomant.
 *  D. Le ZOOM PROFOND (G1a-2) : ×10⁹ et ×10¹² (aplat de la racine), ×5·10¹⁶
 *     (aplat d'un étage vu ×10⁶ plus près), ×10²⁰ (aplat posé à ×10¹⁴, nœud
 *     profond) — oracle tenu, arrêt dur à ≤ 0,5 px, zoom atteint vérifié (le
 *     plafond de zoom est relevé par un aplat témoin hors de la fenêtre) ; le
 *     CENTRE d'un angulaire à ×10⁹ (tour complet) ; trop d'arrêts dans la vue
 *     ancrée → repli UNI nommé. LIMITE NOMMÉE : au-delà de ~10¹⁶ RELATIF à son
 *     nœud, la GÉOMÉTRIE d'un aplat est vide (`geoEcran`, dette T9 du pot de
 *     peinture) — le centre d'un angulaire vu depuis un nœud à > 48 bits attend
 *     cette dette, pas le dégradé.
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
 * CONTRE-PREUVES : `sabotageDegradeAuChamp` (le dégradé reste au champ, uni) —
 * l'oracle de O doit tomber ; `sabotageDegradeAncrage` (l'ancrage coupé, le
 * régime direct à tout zoom) — l'arrêt dur de D à ×10⁹ doit quitter sa place.
 * ROUGE SUR HEAD : le rendu n'existe pas (uni) ; sur G1a-1, Z et D (uni hors régime).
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

/** Les mêmes, CENTRÉES sur l'origine de l'aplat (le centre de l'écran à la pose) :
 * l'arrêt dur de LIN0 et le centre d'ANG0 y passent, et y restent sous le zoom. */
const LIN0 = { ...LIN, repere: [600, 150, -150, 600, -300, -75] }
const ANG0 = { ...ANG, repere: [200, 40, -40, 200, 0, 0] }
/** DOUZE arrêts en grappe (1,1·10⁻⁶ de large) contre t = 1, en MIROIR, et t = 1
 * au centre de l'écran : vus à ×10⁵, la grappe et son reflet tiennent dans la vue —
 * vingt-quatre arrêts dépliés, plus que les seize places du régime ancré. (En
 * répétition, une vue ne peut pas en tenir plus de seize : chaque arrêt est
 * près d'un bord de période ou de l'autre, pas des deux.) */
const LINC = {
  ...LIN0, repere: [600, 150, -150, 600, -600, -150], etendue: 'miroir',
  couleurs: Array.from({ length: 12 }, (_, k) => ({ t: 1 - k * 1e-7, hex: k % 2 ? '#20b040' : '#d03020' })),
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

/** La pose de la caméra dans le NŒUD `nd` (`poserVue`), lue dans la page — les
 * unités où vivent l'origine et les anneaux de l'aplat. */
const poseNoeud = (page, nd) => page.evaluate((n) => {
  const c = window.__encre.camera
  if (!c.poserVue(n)) return null
  return { x: c.vueX, y: c.vueY, z: c.vueZoom, cos: c.cosA, sin: c.sinA, w: c.viewW, h: c.viewH, zoomTotal: window.__encre.etageCam().zoomTotal }
}, nd)

/** Zoom ×f autour du CENTRE de l'écran, par pas ≤ ×100, en laissant la caméra
 * basculer d'étage entre deux pas (cf. `banc-ordre-champs`). */
async function zoomerCentre(page, f) {
  let reste = f
  while (reste > 1.0000001) {
    const pas = Math.min(100, reste)
    await page.evaluate((k) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(c.viewW / 2, c.viewH / 2, k)
    }, pas)
    reste /= pas
    await dodo(page, 120)
    for (let i = 0; i < 30; i++) {
      const e = await page.evaluate(() => window.__encre.etageCam())
      if (e.zoomLocal < 2 ** 32 && e.zoomLocal >= 2 ** -4) break
      await frame(page, 4)
    }
  }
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

    /* ── Z. au-delà du régime direct : ANCRÉ (G1a-2), conforme ── */
    {
      const id = await scene(page, LIN)
      const a0 = (await page.evaluate(() => window.__encre.degradeRendu())).ancrages
      // |AB| = 618 px de dessin : ×10⁴ le porte à 6·10⁶ px d'écran (> 2²⁰).
      await zoomerVers(page, -200, -50, 1e4)
      const rg = await page.evaluate(() => window.__encre.degradeRendu())
      const et = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
      const camZ = await pose(page)
      const eZ = ecart(await capture(page), oracle(camZ, AP, LIN))
      j.cas('Z · au-delà du régime direct (|AB| à l’écran > 2²⁰ px) : régime ANCRÉ, COMPTÉ, conforme à l’oracle',
        'ancré · ancrages ≥ +1 · non uni · oracle tenu', `régime ${et?.regime} · ancrages ${a0} → ${rg.ancrages} · uni ${et?.uni} · ${fmt(eZ)}`,
        // « au moins un » : les compteurs sont des ÉVÉNEMENTS par aplat (cf. `sondeDegrade`).
        et?.regime === 'ancre' && rg.ancrages >= a0 + 1 && et?.uni === false && tenu(eZ))
      await zoomerVers(page, 0, 0, 1e-4)
      const cam = await pose(page)
      const e = ecart(await capture(page), oracle(cam, AP, LIN))
      const et2 = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
      j.cas('Z · revenu dans le régime direct : direct, conforme à l’oracle', 'direct · non uni · oracle tenu', `régime ${et2?.regime} · uni ${et2?.uni} · ${fmt(e)}`,
        et2?.regime === 'direct' && et2?.uni === false && tenu(e))
      // LA SORTIE DE LOUPE, dite : revenu à ×1, l'aplat a quitté la loupe et vit sur
      // le mesh du dégradé hors loupe (ni au champ, ni sur le mesh ordinaire).
      j.cas('L · revenu à ×1 : l’aplat est SORTI de la loupe, au mesh du dégradé', 'hors loupe · maillage · hors champ',
        JSON.stringify(et2), et2?.loupe === false && et2?.maillage === true && et2?.auChamp === false)
    }

    /* ── D. le ZOOM PROFOND (G1a-2) : ×10⁹, ×10¹², un étage, ×10²⁰ ── */
    {
      /**
       * LE PLAFOND DE ZOOM suit l'encre la plus profonde du document (`majPlafondZoom` :
       * `RATIO_MAX × maxDrawZoom`, 10¹¹ pour un document posé à ×1). Au-delà, un
       * aplat TÉMOIN minuscule, posé à ×10¹⁰ loin hors de la fenêtre de mesure, le
       * relève — sans lui, la caméra s'arrêterait en butée et le cas mentirait sur
       * son zoom (le zoom atteint est vérifié, ci-dessous).
       */
      const releverPlafond = () => page.evaluate(() => window.__encre.poserAplat({ anneaux: [3000, 3000, 3004, 3000, 3004, 3004], debuts: [0, 3], couleur: '#808080', ici: true }))
      const profond = async (nom, p, { zoomAvant = 1, zoomApres, stop = true, sabotage = false, angle = 0 }) => {
        await page.goto(URL_TESTE + '?seed=1', { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
        await frame(page, 6)
        if (sabotage) await page.evaluate(() => window.__encre.sabotageDegradeAncrage(true))
        await page.evaluate(() => {
          const c = window.__encre.camera
          c.stopGlide()
          c.x = c.tx = 0
          c.y = c.ty = 0
        })
        let releve = false
        if (zoomAvant > 1e10) {
          await zoomerCentre(page, 1e10)
          await releverPlafond()
          releve = true
          await zoomerCentre(page, zoomAvant / 1e10)
        } else await zoomerCentre(page, zoomAvant)
        // L'aplat naît DANS LE NŒUD DU REGARD, en px d'écran du moment (`ici`) : son
        // repère local est celui de l'écran à la pose, son centre au centre.
        const id = await page.evaluate((z) => {
          const r = window.__encre.poserAplat({ anneaux: z, debuts: [0, 4], couleur: '#808080', ici: true })
          return r.ok ? r.id : null
        }, ZONE.map((v) => v / 2))
        if (id === null) throw new Error(`${nom} : aplat refusé`)
        const r = await page.evaluate(([i, q]) => window.__encre.poserDegrade(i, q), [id, p])
        if (!r.ok) throw new Error(`${nom} : ${r.raison}`)
        if (angle !== 0) await page.evaluate((a) => window.__encre.setAngle(a), angle)
        if (!releve && zoomAvant * zoomApres > 1e10) {
          const k = 1e10 / zoomAvant
          await zoomerCentre(page, k)
          await releverPlafond()
          await zoomerCentre(page, zoomApres / k)
        } else await zoomerCentre(page, zoomApres)
        await dodo(page, 400)
        const et = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
        const cam = await poseNoeud(page, et.nd)
        const ap = { ox: et.originX, oy: et.originY, dz: et.drawZoom }
        const rgba = await capture(page)
        const e = ecart(rgba, oracle(cam, ap, p))
        let pire = 0
        let vus = 0
        if (stop) {
          for (const y of [40, 140, 240, 340]) {
            const mesure = croisement(rgba, y, 2, 0x40, 0xd0)
            const analytique = croisementAnalytique(cam, ap, p, y)
            if (mesure === null || analytique === null) continue
            vus++
            pire = Math.max(pire, Math.abs(mesure - analytique))
          }
        }
        return { id, e, et, pire, vus, zoom: cam.zoomTotal, zoomJuste: Math.abs(Math.log10(cam.zoomTotal / (zoomAvant * zoomApres))) < 0.01 }
      }
      for (const [nom, p, o] of [
        ['×10⁹, aplat de la racine posé à ×1', LIN0, { zoomApres: 1e9 }],
        ['×10¹², aplat de la racine posé à ×1 (caméra dans un étage)', LIN0, { zoomApres: 1e12 }],
        ['×5·10¹⁶ : aplat posé à ×5·10¹⁰ (nœud ≠ 0), vu ×10⁶ plus près', LIN0, { zoomAvant: 5e10, zoomApres: 1e6 }],
        ['×10²⁰ : aplat posé à ×10¹⁴ (nœud profond), vu ×10⁶ plus près', LIN0, { zoomAvant: 1e14, zoomApres: 1e6 }],
        ['×10⁹, canevas TOURNÉ de 30° (garde G1a-2)', LIN0, { zoomApres: 1e9, angle: Math.PI / 6 }],
      ]) {
        const r = await profond(nom, p, o)
        j.cas(`D · ${nom} : ancré, l’écran ≡ l’oracle f64, l’arrêt dur à ≤ 0,5 px`,
          `ancré · non uni · pixel ≤ ${TOL_PIXEL} · bloc ≤ ${TOL_BLOC} · 4 lignes, arrêt ≤ 0,5 px`,
          `zoom ${r.zoom?.toExponential(2)} (atteint ${r.zoomJuste}) · nœud ${r.et?.nd} · loupe ${r.et?.loupe} · régime ${r.et?.regime} · uni ${r.et?.uni} · ${fmt(r.e)} · arrêt ${r.vus} ligne(s), ${r.pire.toFixed(3)} px`,
          r.zoomJuste && r.et?.regime === 'ancre' && r.et?.uni === false && tenu(r.e) && r.vus === 4 && r.pire <= 0.5)
      }
      {
        const r = await profond('angulaire', ANG0, { zoomApres: 1e9, stop: false })
        j.cas('D · le CENTRE d’un angulaire posé à ×1, vu à ×10⁹ : le tour complet, ancré, conforme à l’oracle',
          `ancré · non uni · pixel ≤ ${TOL_PIXEL} · bloc ≤ ${TOL_BLOC}`, `régime ${r.et?.regime} · uni ${r.et?.uni} · ${fmt(r.e)}`,
          r.et?.regime === 'ancre' && r.et?.uni === false && tenu(r.e))
      }
      {
        const d0 = (await page.evaluate(() => window.__encre.degradeRendu())).debordements
        const r = await profond('débordement', LINC, { zoomApres: 1e5, stop: false })
        const d1 = (await page.evaluate(() => window.__encre.degradeRendu())).debordements
        j.cas('D · trop d’arrêts dans la vue ancrée (12 arrêts en grappe + les bords de période > 16 places) : repli UNI au premier arrêt, NOMMÉ',
          'ancré · uni · débordements +1', `régime ${r.et?.regime} · uni ${r.et?.uni} · débordements ${d0} → ${d1}`,
          r.et?.regime === 'ancre' && r.et?.uni === true && d1 >= 1)
        // LE RETOUR DU DÉBORDEMENT (garde G1a-2) : ×10³ plus près, la vue ne tient
        // plus que quelques arrêts — ancré, non uni ; puis ×10⁻⁶ (×100) : direct.
        // Le compteur ne bouge plus (une bascule, un compte).
        await zoomerCentre(page, 1e3)
        await dodo(page, 300)
        const eP = await page.evaluate((i) => window.__encre.degradeEtat(i), r.id)
        const dP = (await page.evaluate(() => window.__encre.degradeRendu())).debordements
        await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(c.viewW / 2, c.viewH / 2, 1e-6) })
        await dodo(page, 400)
        const eL = await page.evaluate((i) => window.__encre.degradeEtat(i), r.id)
        const dL = (await page.evaluate(() => window.__encre.degradeRendu())).debordements
        j.cas('D · retour du débordement : ×10³ plus près → ancré NON uni ; dézoomé à ×100 → direct non uni ; le compteur ne bouge plus',
          'ancré non uni · direct non uni · compteur stable', `${eP?.regime}/${eP?.uni} → ${eL?.regime}/${eL?.uni} · débordements ${d1} → ${dP} → ${dL}`,
          eP?.regime === 'ancre' && eP?.uni === false && eL?.regime === 'direct' && eL?.uni === false && dP === d1 && dL === d1)
      }
      /* ── M. la mémoire du régime est PAR APLAT, pas par peinture (partagée) ── */
      {
        await page.goto(URL_TESTE + '?seed=1', { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
        await frame(page, 6)
        const AB0 = Math.hypot(600, 150)
        const ids = await page.evaluate((q) => {
          const E = window.__encre
          const c = E.camera
          c.stopGlide()
          c.x = c.tx = 0
          c.y = c.ty = 0
          const r = E.poserAplat({ anneaux: [-6000, -6000, 6000, -6000, 6000, 6000, -6000, 6000], debuts: [0, 4], ox: 0, oy: 0, drawZoom: 1, couleur: '#808080' })
          E.poserDegrade(r.id, q)
          // La COPIE par le copieur de genre (dupliquer le calque) : la peinture est la
          // MÊME référence que celle de l'original.
          E.layerHooks.onDuplicate(E.strokes[r.id].layerId)
          const copie = E.strokes.filter((s) => !s.deleted && s.forme === 'aplat').map((s) => s.id).find((i) => i !== r.id)
          return { o: r.id, c: copie, partagee: E.strokes[copie]?.peinture === E.strokes[r.id].peinture }
        }, LIN0)
        // La copie réduite ×10⁻³ (façade) : à la même vue, elle est en régime DIRECT
        // quand l'original est ANCRÉ.
        await page.evaluate((c) => window.encre.appeler('objets.nommer', { ids: [c], nom: 'copie' }), ids.c)
        // Sans centre donné, la façade réduit autour du CENTRE de l'objet (0, 0) : la
        // copie reste sous les yeux.
        await page.evaluate(() => window.encre.appeler('objets.modifier', { nom: 'copie', echelle: { k: 1e-3 } }))
        await zoomerCentre(page, 2 ** 20.5 / AB0)
        await dodo(page, 300)
        const e1 = await page.evaluate(([o, c]) => [window.__encre.degradeEtat(o), window.__encre.degradeEtat(c)], [ids.o, ids.c])
        // Dans la bande d'hystérésis (2¹⁹·⁵), puis l'original REFAIT (un déplacement
        // infime réécrit sa géométrie, son mesh se reconstruit) : il doit RESTER ancré,
        // quoi que la copie — directe — ait écrit entre-temps.
        await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(c.viewW / 2, c.viewH / 2, 0.5) })
        await dodo(page, 300)
        const b0 = (await page.evaluate(() => window.__encre.degradeRendu())).construits
        await page.evaluate((o) => window.encre.appeler('objets.nommer', { ids: [o], nom: 'original' }), ids.o)
        await page.evaluate(() => window.encre.appeler('objets.modifier', { nom: 'original', deplacer: { dx: 1e-3, dy: 0 } }))
        await dodo(page, 400)
        const b1 = (await page.evaluate(() => window.__encre.degradeRendu())).construits
        const e2 = await page.evaluate(([o, c]) => [window.__encre.degradeEtat(o), window.__encre.degradeEtat(c)], [ids.o, ids.c])
        j.cas('M · deux aplats à la MÊME peinture (copie), l’un ancré, l’autre direct : chacun garde SON régime ; l’original refait dans la bande d’hystérésis reste ancré',
          'peinture partagée · original ancré, copie directe · original refait (construits +) toujours ancré, non uni',
          `partagée ${ids.partagee} · ${e1[0]?.regime}/${e1[1]?.regime} · construits ${b0} → ${b1} · après : ${e2[0]?.regime}/${e2[1]?.regime} · uni ${e2[0]?.uni}`,
          ids.partagee === true && e1[0]?.regime === 'ancre' && e1[1]?.regime === 'direct' && b1 > b0 &&
            e2[0]?.regime === 'ancre' && e2[0]?.uni === false && e2[1]?.regime === 'direct')
      }

      /* ── X. un dégradé ancré pendant un geste de transformation, sans teinte ── */
      /**
       * Deux gestes de l'outil Transformer, `selFill` coupé (le dégradé reste RENDU
       * pendant le geste), à ×10⁹, chaque frame jugée contre l'oracle évalué dans le
       * repère du mesh TEL QU'IL EST POSÉ (sa position, son échelle, sa rotation) :
       *  - X1, le geste de la garde : la poignée sud-est tirée jusqu'à ×1,5, sur un
       *    aplat de 500 px ;
       *  - X2 : l'aplat plus grand que la vue, déplacé de 960 px par le même outil —
       *    des arrêts serrés (un tous les 2·10⁻⁴) entrent dans la fenêtre de mesure.
       * ⚠️ AUCUN DES DEUX NE DISCRIMINE le code d'avant (mesuré : verts sur lui aussi),
       * et la raison est écrite : le dépliage ancré couvre TOUTE la vue, donc un aplat
       * plus petit qu'elle (le seul dont les poignées soient à l'écran) ne montre
       * jamais une région de t neuve sous une mise à l'échelle ; et le déplacement
       * passe par le chemin du glisser (`moveStrokes` → `layoutStroke`), qui reposait
       * déjà. Le défaut que la garde a lu — la pose d'avant pendant une échelle ou une
       * rotation d'un aplat PLUS GRAND que la vue — n'est atteignable que poignées hors
       * de l'écran ; ces deux cas gardent le contrat (aucune frame fausse pendant le
       * geste), pas la régression.
       */
      const REPX = {
        // t = ½ au centre de l'aplat (l'écran à la pose) ; douze arrêts DANS [0, 1]
        // (la normalisation borne t — un arrêt hors de [0, 1] y serait ramené au bord).
        genre: 'degrade', forme: 'lineaire', repere: [2 ** 21, 0, 0, 2 ** 21, -(2 ** 20), 0], etendue: 'repeter', espace: 'srgb', role: 'peindre',
        couleurs: Array.from({ length: 12 }, (_, k) => ({ t: 0.5 - 1.1e-3 + k * 2e-4, hex: k % 2 ? '#2040d0' : '#d03020' })), opacites: [{ t: 0, a: 1 }],
      }
      const gesteX = async (nom, demi, chemin) => {
        await page.goto(URL_TESTE + '?seed=1', { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
        await frame(page, 6)
        await page.evaluate(() => {
          window.__encre.signaletique({ fill: false })
          const c = window.__encre.camera
          c.stopGlide()
          c.x = c.tx = 0
          c.y = c.ty = 0
        })
        await zoomerCentre(page, 1e9)
        const id = await page.evaluate(([q, d]) => {
          const E = window.__encre
          const r = E.poserAplat({ anneaux: [-d, -d, d, -d, d, d, -d, d], debuts: [0, 4], couleur: '#808080', ici: true })
          E.poserDegrade(r.id, q)
          return r.id
        }, [REPX, demi])
        await dodo(page, 300)
        await choisirOutil(page, 'selection')
        await geste(cdp, [[W / 2, H / 2, 0.5]], { type: 'pen' })
        await dodo(page, 200)
        await choisirOutil(page, 'transform')
        await dodo(page, 200)
        const pg = await page.evaluate(() => window.__encre.poignees())
        const et0 = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
        let fausses = 0
        let vus = 0
        const nota = []
        const pts = pg === null ? null : chemin(pg)
        if (pts !== null) {
          const env = (type, x, y, b) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: b, clickCount: 1, pointerType: 'pen', force: 0.5 })
          await env('mousePressed', pts[0][0], pts[0][1], 1)
          for (let k = 1; k < pts.length; k++) {
            await env('mouseMoved', pts[k][0], pts[k][1], 1)
            await frame(page, 2)
            const et = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
            const rgba = await capture(page)
            const [mx, my, sx, sy, rot] = et.pose
            const cs = Math.cos(rot)
            const sn = Math.sin(rot)
            let faux = 0
            let tous = 0
            for (let y = 0; y < FEN.height; y += 2) for (let x = 0; x < FEN.width; x += 2) {
              const qx = FEN.x + x + 0.5 - mx
              const qy = FEN.y + y + 0.5 - my
              const lx = (qx * cs + qy * sn) / sx
              const ly = (-qx * sn + qy * cs) / sy
              const marge = 3 / Math.abs(sx)
              if (Math.abs(lx) > demi - marge || Math.abs(ly) > demi - marge) continue
              // Les arrêts DURS (bords de période, arrêts serrés) : leurs pixels sont exclus.
              const t = ref.tAu(REPX, lx, ly)
              const tt = ((t % 1) + 1) % 1
              if (Math.min(Math.abs(tt), Math.abs(1 - tt), ...REPX.couleurs.map((c) => Math.abs(tt - c.t))) * 2 ** 21 * Math.abs(sx) < 3) continue
              const att = ref.couleur(REPX, t).map((v) => v * 255)
              const i = y * FEN.width + x
              const lu = [rgba[4 * i], rgba[4 * i + 1], rgba[4 * i + 2]]
              tous++
              if (lu.every((v, c) => Math.abs(v - att[c]) <= TOL_PIXEL)) continue
              if (et.uni && proche(lu, rgb('#d03020'), 2)) continue
              faux++
            }
            vus++
            if (faux > 0) fausses++
            nota.push(`${faux}/${tous}${et.uni ? 'U' : ''}@×${sx.toFixed(2)}`)
          }
          await env('mouseReleased', pts.at(-1)[0], pts.at(-1)[1], 0)
          await dodo(page, 300)
        }
        const etF = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
        await page.keyboard.press('Escape')
        await frame(page, 2)
        // Le réglage est PERSISTÉ (`sauverReglagesSel`) : rendu à son défaut, sinon les
        // cas suivants (la teinte de sélection, T) le subiraient.
        await page.evaluate(() => window.__encre.signaletique({ fill: true }))
        j.cas(`X · selFill coupé, dégradé RÉPÉTÉ ancré à ×10⁹, ${nom} : aucune frame du geste hors de l’oracle (ou de l’uni annoncé) ; relâché, ancré et non uni`,
          'poignées · ancré au départ · 10 frames · 0 frame fausse · après : ancré, non uni',
          `poignées ${pg !== null} · départ ${et0?.regime} · ${vus} frames · ${fausses} fausse(s) · ${nota.join(' ')} · après ${etF?.regime}/${etF?.uni}`,
          pg !== null && et0?.regime === 'ancre' && vus === 10 && fausses === 0 && etF?.regime === 'ancre' && etF?.uni === false)
      }
      await gesteX('poignée sud-est tirée jusqu’à ×1,5 (aplat de 500 px)', 250, (pg) => {
        const [x0, y0] = pg.se
        const [px0, py0] = pg.nw
        return Array.from({ length: 11 }, (_, k) => [px0 + (x0 - px0) * (1 + 0.05 * k), py0 + (y0 - py0) * (1 + 0.05 * k)])
      })
      await gesteX('aplat plus grand que la vue DÉPLACÉ de 960 px', 5000,
        () => Array.from({ length: 11 }, (_, k) => [1120 - 96 * k, H / 2]))

      /* ── X3. un geste NON UNIFORME INTERROMPU (blur) : la pose d'avant, sans attendre la caméra ── */
      {
        await page.goto(URL_TESTE + '?seed=1', { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
        await frame(page, 6)
        await page.evaluate(() => {
          window.__encre.signaletique({ fill: false })
          const c = window.__encre.camera
          c.stopGlide()
          c.x = c.tx = 0
          c.y = c.ty = 0
        })
        await zoomerCentre(page, 1e9)
        const id = await page.evaluate((q) => {
          const E = window.__encre
          const r = E.poserAplat({ anneaux: [-250, -250, 250, -250, 250, 250, -250, 250], debuts: [0, 4], couleur: '#808080', ici: true })
          E.poserDegrade(r.id, q)
          return r.id
        }, REPX)
        await dodo(page, 300)
        await choisirOutil(page, 'selection')
        await geste(cdp, [[W / 2, H / 2, 0.5]], { type: 'pen' })
        await dodo(page, 200)
        await choisirOutil(page, 'transform')
        await dodo(page, 200)
        const et0 = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
        const pg = await page.evaluate(() => window.__encre.poignees())
        const env = (type, x, y, b) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: b, clickCount: 1, pointerType: 'pen', force: 0.5 })
        let pendant = null
        if (pg !== null) {
          // La poignée EST tirée seule : une échelle NON uniforme (uni pendant le geste).
          await env('mousePressed', pg.e[0], pg.e[1], 1)
          for (let k = 1; k <= 5; k++) {
            await env('mouseMoved', pg.e[0] + 30 * k, pg.e[1], 1)
            await frame(page, 2)
          }
          pendant = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
          // L'INTERRUPTION par la porte de production (`window.blur` → `abortGestures`
          // → `cancelXform`), sans bouger la caméra.
          await page.evaluate(() => window.dispatchEvent(new Event('blur')))
          await frame(page, 4)
        }
        const apres = await page.evaluate((i) => window.__encre.degradeEtat(i), id)
        if (pg !== null) await env('mouseReleased', pg.e[0] + 150, pg.e[1], 0)
        await page.keyboard.press('Escape')
        await frame(page, 2)
        await page.evaluate(() => window.__encre.signaletique({ fill: true }))
        const memePose = apres?.pose !== undefined && et0?.pose !== undefined && apres.pose.every((v, k) => Math.abs(v - et0.pose[k]) <= 1e-6)
        j.cas('X · un geste NON uniforme INTERROMPU (blur → abortGestures), caméra immobile : le dégradé revient à la pose d’AVANT, non uni, à la frame suivante',
          'pendant : uni, pose changée · après : pose d’avant, non uni',
          `poignées ${pg !== null} · pendant uni ${pendant?.uni} échelle ${pendant?.pose?.[2]?.toFixed(3)}/${pendant?.pose?.[3]?.toFixed(3)} · après uni ${apres?.uni} · pose d’avant ${memePose}`,
          pg !== null && pendant?.uni === true && pendant.pose[2] !== pendant.pose[3] && apres?.uni === false && memePose)
      }

      /* ── planche-contact autour du seuil : jamais faux, hystérésis ×2 ── */
      {
        // |AB| = hypot(600, 150) px de dessin ; départ à 2¹⁹·⁴⁵, pas de 2⁰·¹ : aucune
        // frame ne tombe PILE sur un seuil (2¹⁹ ou 2²⁰).
        const AB0 = Math.hypot(600, 150)
        const r = await profond('seuil', LIN0, { zoomApres: 2 ** 19.45 / AB0, stop: false })
        const vues = []
        let fausses = 0
        const marche = async (k) => {
          await page.evaluate((f) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(c.viewW / 2, c.viewH / 2, f) }, k)
          await frame(page, 3)
          const et = await page.evaluate((i) => window.__encre.degradeEtat(i), r.id)
          const cam = await poseNoeud(page, et.nd)
          const e = ecart(await capture(page), oracle(cam, { ox: et.originX, oy: et.originY, dz: et.drawZoom }, LIN0))
          const ab = Math.log2(AB0 * cam.z / et.drawZoom)
          if (!tenu(e)) fausses++
          vues.push(`${ab.toFixed(2)}:${et.regime === 'ancre' ? 'A' : 'D'}${tenu(e) ? '' : '!'}`)
          return { et, ab }
        }
        const montee = []
        for (let k = 0; k < 20; k++) montee.push(await marche(2 ** 0.1))
        const descente = []
        for (let k = 0; k < 20; k++) descente.push(await marche(2 ** -0.1))
        // Montée : direct jusqu'à 2²⁰, ancré au-delà. Descente : ancré tant que > 2¹⁹.
        const hysteresis = montee.every((v) => (v.ab <= 20 ? v.et.regime === 'direct' : v.et.regime === 'ancre')) &&
          descente.every((v) => (v.ab >= 19 ? v.et.regime === 'ancre' : v.et.regime === 'direct'))
        j.cas('D · planche-contact de 40 frames autour du seuil (|AB| à l’écran de 2¹⁹·⁴⁵ à 2²¹·⁴⁵ et retour) : chaque frame ≡ l’oracle ; ancré au-delà de 2²⁰, direct de nouveau sous 2¹⁹ seulement',
          '0 frame fausse · hystérésis ×2', `${fausses} fausse(s) · ${vues.join(' ')}`, fausses === 0 && hysteresis)
      }

      /* ── plafond de loupe : un dégradé non ré-ancré, uni et compté, jamais faux ── */
      {
        await page.goto(URL_TESTE + '?seed=1', { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
        await frame(page, 6)
        const ids = await page.evaluate((q) => {
          const E = window.__encre
          const c = E.camera
          c.stopGlide()
          c.x = c.tx = 0
          c.y = c.ty = 0
          const out = []
          // 25 aplats dégradés qui couvrent tous la vue, d'origines LOIN d'elle
          // (5 000 px de dessin) : un sommet non ré-ancré y est en f32 à 5 000.
          for (let k = 0; k < 25; k++) {
            const ox = 5000 + 10 * k
            const r = E.poserAplat({ anneaux: [-6000, -6000, 6000, -6000, 6000, 6000, -6000, 6000], debuts: [0, 4], ox, oy: 0, drawZoom: 1, couleur: '#808080' })
            E.poserDegrade(r.id, { ...q, repere: [600, 150, -150, 600, -300 - ox, -75] })
            out.push(r.id)
          }
          return out
        }, LIN0)
        const i0 = (await page.evaluate(() => window.__encre.degradeRendu())).imprecis
        await zoomerCentre(page, 1e9)
        await dodo(page, 600)
        const etats = await page.evaluate((l) => l.map((i) => window.__encre.degradeEtat(i)), ids)
        const i1 = (await page.evaluate(() => window.__encre.degradeRendu())).imprecis
        const sans = etats.filter((x) => !x.loupe)
        const coherents = etats.every((x) => (x.loupe ? x.uni === false : x.uni === true))
        const haut = etats[etats.length - 1]
        const cam = await poseNoeud(page, 0)
        const rgba = await capture(page)
        // Les 25 dégradés sont le MÊME champ de couleur dans le monde (t = ½ en (0, 0),
        // même repère) : l'oracle de l'un est celui de tous. Chaque pixel non masqué
        // est donc soit ce dégradé (à ≤ 2/255), soit l'uni du premier arrêt d'un
        // non ré-ancré — rien d'autre : jamais une couleur fausse. (Le non ré-ancré
        // peut aussi ne rien poser : ses sommets f32 sont à 10¹³ px d'écran.)
        const o = oracle(cam, { ox: 0, oy: 0, dz: 1 }, { ...LIN0, repere: [600, 150, -150, 600, -300, -75] })
        const uniC = rgb('#d03020')
        let faux = 0
        let unis = 0
        for (let i = 0; i < FEN.width * FEN.height; i++) {
          if (o.masque[i]) continue
          const lu = [rgba[4 * i], rgba[4 * i + 1], rgba[4 * i + 2]]
          if (proche(lu, uniC, 2)) unis++
          else if (!lu.every((v, k) => Math.abs(v - o.att[3 * i + k]) <= TOL_PIXEL)) faux++
        }
        j.cas('D · PLAFOND DE LOUPE (25 dégradés, 24 loupes) à ×10⁹ : chaque dégradé NON ré-ancré se rend UNI et COMPTÉ (`imprecis`), chaque ré-ancré est juste ; l’écran n’est jamais faux',
          '≥ 1 sans loupe · sans loupe ⇔ uni · imprecis +n · 0 pixel ni dégradé ni uni',
          `${sans.length} sans loupe · cohérents ${coherents} · imprecis ${i0} → ${i1} · le plus récent ${haut.loupe ? 'en loupe' : 'sans loupe'} · pixels unis ${unis}, faux ${faux}`,
          sans.length >= 1 && coherents && i1 >= i0 + sans.length && faux === 0)
      }

      {
        const r = await profond('sabotage', LIN0, { zoomApres: 1e9, sabotage: true })
        j.cas('contre-preuve · sabotage « ancrage coupé » à ×10⁹ : l’arrêt dur à ≤ 0,5 px de sa place',
          '4 lignes, ≤ 0,5 px', `régime ${r.et?.regime} · ${r.vus} ligne(s) · ${r.pire.toFixed(1)} px · ${fmt(r.e)}`,
          r.vus === 4 && r.pire <= 0.5 && tenu(r.e), { contrePreuve: true })
      }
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
