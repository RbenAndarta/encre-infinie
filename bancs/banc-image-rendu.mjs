/**
 * BANC DU RENDU DE PRÈS DES IMAGES (calque-image, tranche T3a ;
 * `docs/calque-image/spec.md` § 3.3, § 4.1, § 9 T3).
 *
 * L'ORACLE EST LA CAPTURE D'ÉCRAN (ce que voit l'artiste), confrontée à un RENDU
 * DE RÉFÉRENCE CPU en f64 calculé ICI, en Node, depuis les texels CONNUS d'images
 * synthétiques (`images-synthetiques.mjs`) et la pose de la caméra lue dans la
 * page (`camera.poserVue(0)` : la vue que toute l'encre du nœud reçoit). Le banc
 * n'utilise AUCUNE fonction du rendu des images : il refait la projection
 * écran → monde → texel à part (la forme, pas une quantité — n°133).
 *
 * ═══ LES PHASES ═══
 *  N. Filtre NET, zoom autour d'un BORD DE TEXEL (u = 33) : fidélité à l'oracle
 *     (≤ 2/255 hors bande d'antialiasing) et bord de texel ≤ 0,5 px à ×1, ×10,
 *     ×10³, ×10⁶, ×10¹² ; canevas tourné de 30° à ×10⁶ ; contre-preuve : régime
 *     matériel FORCÉ à ×10⁶ → le bord tombe.
 *  L. Filtre LISSE : fidélité au bilinéaire de référence aux cinq zooms ; BORD
 *     D'IMAGE ≤ 0,5 px à ×1, ×10⁶, ×10¹² ; réduction ×0,05 (régime matériel à
 *     mipmaps : couleur moyenne) ; Distort projectif (m₆, m₇ ≠ 0) à ×1 et ×10³.
 *  O. ORDRE dans UN calque (le chemin qui serait direct) : composite exigé ; une
 *     encre opaque plus ancienne passe sous l'image, un surligneur et un stylo
 *     plus récents par-dessus, une gomme pixel plus récente la troue ; ≡ avec un
 *     second calque ; 24 paires d'`order` CONSÉCUTIFS (n°42) ; image à
 *     TRANSPARENCE entre deux surligneurs (la coupure du flux), tenue après un
 *     aller-retour de zoom (n°66) ; annuler → blanc → rétablir identique au
 *     pixel après le fondu (n°41) ; contre-preuve : sans coupure, le surligneur
 *     plus ancien passe par-dessus l'image.
 *  C. CONTEXTE PERDU (`WEBGL_lose_context`) → restauré : pixels ≤ 1/255, zéro
 *     erreur console.
 *  G. `?legacy=1` : l'image à sa place d'ordre parmi les meshes.
 *  R. LES GARDES DE LA RÉSIDENCE ET DE LA PLACE (garde T3a) : (B1) un niveau qui
 *     ÉCHOUE n'est jamais redemandé — le compteur de décodages reste constant sur
 *     2 s ; (B2) une image à alpha qui entre et sort 10 fois de la vue ne fend le
 *     flux qu'une fois ; (B3) un niveau 4 096 arrivé PENDANT un tracé attend le
 *     relâché — aucune frame > 25 ms pendant le tracé (headless, indicatif), la
 *     bascule après. Chacun avec sa contre-preuve (l'ancien comportement, saboté).
 *  K. COÛT (headless, indicatif) : passe CPU des images au pan avec 3 photos plein
 *     écran parmi 20 calques ; plus longue frame à l'arrivée d'un niveau 4 096.
 *
 * Témoin : `ENCRE_URL_TEMOIN` (HEAD sans la tranche) — l'image n'y est JAMAIS
 * rendue : la phase O y est jouée en CONTRE-PREUVE (« rien n'est rendu »).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] [PHASES=NLOCGK] node bancs/banc-image-rendu.mjs
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const PHASES = process.env.PHASES ?? 'NLOCGKR'
const W = 1280
const H = 800

/* ───────────────────── les images, ANNONCÉES avant toute mesure ───────────────────── */

/** 64 × 48 texels opaques : rouge et vert en rampes, BLEU en damier (0/255) — deux
 * texels voisins diffèrent toujours de 255 sur le bleu : un bord de texel se lit. */
const NW = 64
const NH = 48
const texelN = (x, y) => {
  x = Math.min(NW - 1, Math.max(0, x))
  y = Math.min(NH - 1, Math.max(0, y))
  return [(x * 37 + y * 11) & 255, (y * 29 + x * 3) & 255, ((x + y) & 1) * 255]
}
const IMG_N = png(NW, NH, (x, y) => [...texelN(x, y), 255], { alpha: false })
/** 8 px de dessin par texel, centrée sur l'origine : [−256, 256] × [−192, 192]. */
const M_N = [8, 0, -256, 0, 8, -192, 0, 0, 1]
/** Le même original sous un DISTORT projectif. */
const M_P = [8, 0, -256, 0, 8, -192, 0.0006, 0.0003, 1]
/** Uniforme opaque (vert) et uniforme à 50 % (bleu), 4 × 4. */
const VERT = [40, 170, 60]
const IMG_U = png(4, 4, () => [...VERT, 255], { alpha: false })
const BLEU = [20, 40, 220]
const A_BLEU = 128
const IMG_A = png(4, 4, () => [...BLEU, A_BLEU], { alpha: true })
/** Le bord de texel visé (u = 33, v = 24,5) et le bord d'image (u = 0), en monde. */
const PT_BORD_TEXEL = [8 * 33 - 256, 8 * 24.5 - 192]
const PT_BORD_IMAGE = [-256, 8 * 24.5 - 192]
const ZOOMS = [['×1', 1], ['×10', 10], ['×10³', 1e3], ['×10⁶', 1e6], ['×10¹²', 1e12]]

/* ─────────────────────────────── outillage ─────────────────────────────── */

const b64 = (buf) => buf.toString('base64')
const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 4)
}
const importer = (page, buf, nom, type = 'image/png') =>
  page.evaluate(([b, n, t]) => window.__encre.images.importer(b, n, t), [b64(buf), nom, type])
const poser = (page, o) => page.evaluate((p) => window.__encre.poserImage(p), o)
const rendu = (page) => page.evaluate(() => (typeof window.__encre.imagesRendu === 'function' ? window.__encre.imagesRendu() : null))
const vue = (page, nd = 0) =>
  page.evaluate((n) => {
    const c = window.__encre.camera
    if (!c.poserVue(n)) return null
    return { x: c.vueX, y: c.vueY, z: c.vueZoom, cos: c.cosA, sin: c.sinA, W: c.viewW, H: c.viewH, node: c.node }
  }, nd)
const versEcran = (page, x, y) =>
  page.evaluate(([a, b]) => {
    const c = window.__encre.camera
    return c.noeudVersEcran(a, b, 0) ? [c.ecrX, c.ecrY] : null
  }, [x, y])
/** Décale la vue d'une fraction de px (le bord visé ne tombe plus sur la grille
 * des pixels : un franchissement exactement entre deux pixels ne prouverait rien). */
const decaler = async (page, dx, dy) => {
  await page.evaluate(([a, b]) => { window.__encre.camera.panDirect(a, b) }, [dx, dy])
  await dodo(page, 200)
}
const zoomer = async (page, px, py, z) => {
  await page.evaluate(([a, b, zz]) => {
    const c = window.__encre.camera
    c.zoomAtDirect(a, b, zz / c.tzoom)
  }, [px, py, z])
  await dodo(page, 500)
}
/** Une région de la capture d'écran, en RVBA (Buffer) — pixel (i, j) = centre CSS (x0 + i + ½, y0 + j + ½). */
async function capturer(page, x0, y0, w, h) {
  const png = await page.screenshot({ clip: { x: x0, y: y0, width: w, height: h } })
  const s = await page.evaluate(async (b) => {
    const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob())
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    const g = c.getContext('2d')
    g.drawImage(bmp, 0, 0)
    const d = g.getImageData(0, 0, bmp.width, bmp.height).data
    let t = ''
    for (let i = 0; i < d.length; i += 8192) t += String.fromCharCode(...d.subarray(i, i + 8192))
    return btoa(t)
  }, png.toString('base64'))
  const px = Buffer.from(s, 'base64')
  return { x0, y0, w, h, px, at: (i, j) => [px[(j * w + i) * 4], px[(j * w + i) * 4 + 1], px[(j * w + i) * 4 + 2]] }
}
/** La couleur moyenne d'un carré de 5 × 5 px centré en (x, y). */
async function patch(page, x, y) {
  const c = await capturer(page, Math.round(x) - 2, Math.round(y) - 2, 5, 5)
  const s = [0, 0, 0]
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const p = c.at(i, j); s[0] += p[0]; s[1] += p[1]; s[2] += p[2] }
  return s.map((v) => Math.round(v / 25))
}
/** Le CŒUR d'un trait horizontal : le pixel le plus sombre de la colonne x, de
 * y − 5 à y + 5 (un carré de 5 px y mêlerait le bord antialiasé et son fond). */
async function coeur(page, x, y) {
  const c = await capturer(page, Math.round(x), Math.round(y) - 5, 1, 11)
  let best = null
  for (let j = 0; j < 11; j++) {
    const p = c.at(0, j)
    if (best === null || p[0] + p[1] + p[2] < best[0] + best[1] + best[2]) best = p
  }
  return best
}
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))

/* ─────────────────────────── l'oracle CPU (f64) ─────────────────────────── */

/** Le texel d'ORIGINAL sous le centre d'un pixel CSS (px, py) — la projection
 * inverse de `Camera.ecranVersNoeud`, puis de `m` (homographie résolue en 2 × 2). */
function texelSous(v, im, px, py) {
  const ax = px - v.W / 2
  const ay = py - v.H / 2
  const X = v.x + (ax * v.cos + ay * v.sin) / v.z
  const Y = v.y + (ay * v.cos - ax * v.sin) / v.z
  const dx = (X - im.ox) * im.dz
  const dy = (Y - im.oy) * im.dz
  const m = im.m
  const a = m[0] - dx * m[6]
  const b = m[1] - dx * m[7]
  const c = m[3] - dy * m[6]
  const d = m[4] - dy * m[7]
  const e = dx * m[8] - m[2]
  const f = dy * m[8] - m[5]
  const det = a * d - b * c
  return [(e * d - b * f) / det, (a * f - e * c) / det]
}
const melange = (p, q, t) => [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * t)
function bilineaire(u, v) {
  const s = u - 0.5
  const t = v - 0.5
  const i = Math.floor(s)
  const j = Math.floor(t)
  const fx = s - i
  const fy = t - j
  return melange(melange(texelN(i, j), texelN(i + 1, j), fx), melange(texelN(i, j + 1), texelN(i + 1, j + 1), fx), fy)
}
/** Catmull-Rom (le Bicubique du shader), borné à [0, 255]. */
function bicubique(u, v) {
  const s = u - 0.5
  const t = v - 0.5
  const i = Math.floor(s)
  const j = Math.floor(t)
  const fx = s - i
  const fy = t - j
  const w = (f) => [f * (-0.5 + f * (1 - 0.5 * f)), 1 + f * f * (-2.5 + 1.5 * f), f * (0.5 + f * (2 - 1.5 * f)), f * f * (-0.5 + 0.5 * f)]
  const wx = w(fx)
  const wy = w(fy)
  const c = [0, 0, 0]
  for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) {
    const tx = texelN(i + a - 1, j + b - 1)
    for (let k = 0; k < 3; k++) c[k] += tx[k] * wx[a] * wy[b]
  }
  return c.map((x) => Math.min(255, Math.max(0, x)))
}
/** px de la vue par texel d'original, autour d'un point (différence finie sur 1 px). */
function pxParTexel(v, im, px, py) {
  const [u0, v0] = texelSous(v, im, px, py)
  const [u1, v1] = texelSous(v, im, px + 1, py)
  const [u2, v2] = texelSous(v, im, px, py + 1)
  return 1 / Math.max(Math.hypot(u1 - u0, v1 - v0), Math.hypot(u2 - u0, v2 - v0))
}

/**
 * FIDÉLITÉ — chaque pixel (un sur deux) d'une région, comparé à l'oracle du filtre.
 * Écartés : la bande d'antialiasing de 1,5 px au bord de l'image et, en Net, celle
 * de 1 px autour d'un bord de texel (le lissage voulu du filtre).
 */
async function fidelite(page, im, filtre, cx, cy, w = 160, h = 100) {
  const v = await vue(page)
  const x0 = Math.round(cx - w / 2)
  const y0 = Math.round(cy - h / 2)
  const cap = await capturer(page, x0, y0, w, h)
  const ppt = pxParTexel(v, im, cx, cy)
  let n = 0
  let max = 0
  let pire = null
  for (let j = 0; j < h; j += 2) {
    for (let i = 0; i < w; i += 2) {
      const px = x0 + i + 0.5
      const py = y0 + j + 0.5
      const [u, t] = texelSous(v, im, px, py)
      const marge = 1.5 / ppt
      if (!(u > marge && t > marge && u < NW - marge && t < NH - marge)) continue
      let att
      if (filtre === 'net') {
        if (Math.abs(u - Math.round(u)) * ppt < 1 || Math.abs(t - Math.round(t)) * ppt < 1) continue
        att = texelN(Math.floor(u), Math.floor(t))
      } else att = filtre === 'bicubique' ? bicubique(u, t) : bilineaire(u, t)
      const e = ecart(cap.at(i, j), att)
      n++
      if (e > max) {
        max = e
        pire = { px: [px, py], vu: cap.at(i, j), attendu: att.map((x) => Math.round(x)) }
      }
    }
  }
  return { n, max, pire, pxParTexel: +ppt.toPrecision(3) }
}

/**
 * BORD DE TEXEL — sur trois rangées autour de (cx, cy) : là où l'oracle fait
 * franchir un entier à `u` entre deux centres de pixel, le franchissement à 127,5
 * du BLEU (damier 0/255) mesuré dans la capture, interpolé au sous-pixel. Rend le
 * plus grand écart (px) et le nombre de bords appariés.
 */
async function bordTexel(page, im, cx, cy, demi = 40) {
  const v = await vue(page)
  const x0 = Math.round(cx - demi)
  const y0 = Math.round(cy) - 1
  const cap = await capturer(page, x0, y0, 2 * demi, 3)
  let max = 0
  let n = 0
  const details = []
  for (let j = 0; j < 3; j++) {
    const py = y0 + j + 0.5
    for (let i = 0; i + 1 < 2 * demi; i++) {
      const [ua] = texelSous(v, im, x0 + i + 0.5, py)
      const [ub] = texelSous(v, im, x0 + i + 1.5, py)
      if (Math.floor(ua) === Math.floor(ub)) continue
      const k = Math.max(Math.floor(ua), Math.floor(ub))
      const xs = x0 + i + 0.5 + (k - ua) / (ub - ua)
      // Le franchissement mesuré le plus proche, sur toute la rangée (un bord
      // introuvable dans la fenêtre = écart infini, « null » au rapport).
      let best = Infinity
      for (let q = 0; q < 2 * demi - 1; q++) {
        const ba = cap.at(q, j)[2] - 127.5
        const bb = cap.at(q + 1, j)[2] - 127.5
        if (ba === 0 || ba * bb < 0) {
          const xm = x0 + q + 0.5 + (ba === 0 ? 0 : ba / (ba - bb))
          if (Math.abs(xm - xs) < Math.abs(best)) best = xm - xs
        }
      }
      n++
      const e = Math.abs(best)
      if (e > max) max = e
      if (details.length < 3) details.push({ attendu: +xs.toFixed(3), ecart: Number.isFinite(best) ? +best.toFixed(3) : null })
    }
  }
  return { n, max: n === 0 ? Infinity : max, details }
}

/** BORD D'IMAGE — le franchissement papier ↔ image (u = 0) sur trois rangées. */
async function bordImage(page, im, cx, cy, papier, demi = 30) {
  const v = await vue(page)
  const x0 = Math.round(cx - demi)
  const y0 = Math.round(cy) - 1
  const cap = await capturer(page, x0, y0, 2 * demi, 3)
  let max = 0
  let n = 0
  const details = []
  for (let j = 0; j < 3; j++) {
    const py = y0 + j + 0.5
    let xs = null
    for (let i = 0; i + 1 < 2 * demi; i++) {
      const [ua] = texelSous(v, im, x0 + i + 0.5, py)
      const [ub] = texelSous(v, im, x0 + i + 1.5, py)
      if ((ua < 0) !== (ub < 0)) xs = x0 + i + 0.5 + (0 - ua) / (ub - ua)
    }
    if (xs === null) continue
    // Le bleu de l'image près du bord (texel 0, rangée v) et celui du papier.
    const [, t] = texelSous(v, im, xs + 6, py)
    const bImg = bilineaire(0.5, t)[2]
    const seuil = (papier[2] + bImg) / 2
    let best = Infinity
    for (let q = 0; q + 1 < 2 * demi; q++) {
      const ba = cap.at(q, j)[2] - seuil
      const bb = cap.at(q + 1, j)[2] - seuil
      if (ba === 0 || ba * bb < 0) {
        const xm = x0 + q + 0.5 + (ba === 0 ? 0 : ba / (ba - bb))
        if (Math.abs(xm - xs) < Math.abs(best)) best = xm - xs
      }
    }
    n++
    if (Math.abs(best) > max) max = Math.abs(best)
    details.push({ attendu: +xs.toFixed(3), ecart: Number.isFinite(best) ? +best.toFixed(3) : null })
  }
  return { n, max: n === 0 ? Infinity : max, details }
}

/* ─────────────────────────────── les sessions ─────────────────────────────── */

async function nouvelle(base, query = '') {
  const s = await ouvrir({ base, w: W, h: H, query })
  const consoleErreurs = []
  s.page.on('console', (m) => { if (m.type() === 'error') consoleErreurs.push(m.text()) })
  s.consoleErreurs = consoleErreurs
  await dodo(s.page, 400)
  s.papier = await patch(s.page, 1150, 700)
  return s
}

/** Pose l'image N (filtre donné) et attend son niveau. */
async function poserN(page, filtre, m = M_N, ox = 0, oy = 0) {
  const r = await importer(page, IMG_N, 'damier.png')
  if (!r.ok) throw new Error('import refusé : ' + r.raison)
  const p = await poser(page, { img: r.img, m, ox, oy, drawZoom: 1, filtre })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  await dodo(page, 700)
  return { id: p.id, img: r.img, m, ox, oy, dz: 1 }
}

async function phaseN(j) {
  const s = await nouvelle(URL_TESTE)
  const { page } = s
  const im = await poserN(page, 'net')
  const r0 = await rendu(page)
  j.cas('N · prémisse : l’image est rangée au champ, opaque, en régime ancré à ×1 (8 px par texel)',
    'rangée champ, ancre, non transparente', r0?.mailles?.[0],
    r0?.mailles?.[0]?.rangee === 'champ' && r0.mailles[0].ancre === true && r0.mailles[0].transparente === false)
  const e = await versEcran(page, ...PT_BORD_TEXEL)
  for (const [nom, z] of ZOOMS) {
    await zoomer(page, e[0], e[1], z)
    const c = await versEcran(page, ...PT_BORD_TEXEL)
    const f = await fidelite(page, im, 'net', c[0], c[1])
    j.cas(`N · fidélité Net à ${nom}`, '≤ 2/255 sur ≥ 200 px', f, f.n >= 200 && f.max <= 2)
    await decaler(page, 0.37, 0.21)
    const c2 = await versEcran(page, ...PT_BORD_TEXEL)
    const b = await bordTexel(page, im, c2[0], c2[1])
    j.cas(`N · bord de texel à ${nom} (décalé de 0,37 px)`, '≤ 0,5 px', b, b.n > 0 && b.max <= 0.5)
    await decaler(page, -0.37, -0.21)
  }
  // Canevas tourné de 30° à ×10⁶.
  await zoomer(page, e[0], e[1], 1e6)
  await page.evaluate(() => window.__encre.camera.setAngle(Math.PI / 6))
  await dodo(page, 400)
  {
    const c = await versEcran(page, ...PT_BORD_TEXEL)
    const f = await fidelite(page, im, 'net', c[0], c[1])
    j.cas('N · fidélité Net à ×10⁶, canevas tourné de 30°', '≤ 2/255', f, f.n >= 200 && f.max <= 2)
    const b = await bordTexel(page, im, c[0], c[1])
    j.cas('N · bord de texel à ×10⁶, canevas tourné de 30°', '≤ 0,5 px', b, b.n > 0 && b.max <= 0.5)
  }
  await page.evaluate(() => window.__encre.camera.setAngle(0))
  await dodo(page, 300)
  // Contre-preuve : le régime matériel forcé à ×10⁶.
  {
    await page.evaluate(() => { window.__encre.imageSabotage.materiel = true; window.__encre.camera.dirty = true })
    await dodo(page, 300)
    const c = await versEcran(page, ...PT_BORD_TEXEL)
    const b = await bordTexel(page, im, c[0], c[1])
    j.cas('N · SABOTAGE régime matériel forcé à ×10⁶ : le bord de texel tient', '≤ 0,5 px', b, b.n > 0 && b.max <= 0.5, { contrePreuve: true })
    await page.evaluate(() => { window.__encre.imageSabotage.materiel = false; window.__encre.camera.dirty = true })
  }
  j.cas('N · aucune erreur console', '[]', s.consoleErreurs.slice(0, 3), s.consoleErreurs.length === 0)
  await s.fermer()
}

async function phaseL(j) {
  const s = await nouvelle(URL_TESTE)
  const { page } = s
  const im = await poserN(page, 'lisse')
  const e = await versEcran(page, ...PT_BORD_TEXEL)
  for (const [nom, z] of ZOOMS) {
    await zoomer(page, e[0], e[1], z)
    const c = await versEcran(page, ...PT_BORD_TEXEL)
    const f = await fidelite(page, im, 'lisse', c[0], c[1])
    j.cas(`L · fidélité Lisse (bilinéaire) à ${nom}`, '≤ 2/255 sur ≥ 200 px', f, f.n >= 200 && f.max <= 2)
  }
  await zoomer(page, e[0], e[1], 1)
  // Bord d'IMAGE (u = 0).
  const bi = await versEcran(page, ...PT_BORD_IMAGE)
  for (const [nom, z] of [['×1', 1], ['×10⁶', 1e6], ['×10¹²', 1e12]]) {
    await zoomer(page, bi[0], bi[1], z)
    await decaler(page, 0.37, 0.21)
    const c = await versEcran(page, ...PT_BORD_IMAGE)
    const b = await bordImage(page, im, c[0], c[1], s.papier)
    j.cas(`L · bord d’image à ${nom} (décalé de 0,37 px)`, '≤ 0,5 px', b, b.n > 0 && b.max <= 0.5)
    await decaler(page, -0.37, -0.21)
  }
  await zoomer(page, bi[0], bi[1], 1)
  // Réduction ×0,05 : régime matériel, couleur moyenne de l'image.
  {
    await zoomer(page, 640, 400, 0.05)
    const c = await versEcran(page, 0, 0)
    const r = await rendu(page)
    // L'oracle : la moyenne des texels SOUS le carré de 5 × 5 px mesuré (son
    // empreinte dans l'image), pas celle de l'image entière — les rampes rouge
    // et verte rebouclent, la moyenne locale n'est pas la globale.
    const v = await vue(page)
    const [ua, va] = texelSous(v, im, Math.round(c[0]) - 2, Math.round(c[1]) - 2)
    const [ub, vb] = texelSous(v, im, Math.round(c[0]) + 3, Math.round(c[1]) + 3)
    const moy = [0, 0, 0]
    let nt = 0
    for (let y = Math.ceil(va - 0.5); y + 0.5 <= vb; y++) for (let x = Math.ceil(ua - 0.5); x + 0.5 <= ub; x++) {
      const t = texelN(x, y)
      moy[0] += t[0]; moy[1] += t[1]; moy[2] += t[2]; nt++
    }
    const att = moy.map((q) => q / nt)
    const vu = await patch(page, c[0], c[1])
    j.cas('L · réduction ×0,05 : régime MATÉRIEL (mipmaps)', 'ancre = false', r?.mailles?.[0]?.ancre, r?.mailles?.[0]?.ancre === false)
    j.cas('L · réduction ×0,05 : couleur moyenne sous un carré de 5 px', '≤ 12/255 de la moyenne des texels de son empreinte', { vu, attendu: att.map(Math.round), texels: nt }, nt > 50 && ecart(vu, att) <= 12)
    await zoomer(page, 640, 400, 1)
  }
  // Distort projectif, posé ailleurs (x + 4000).
  {
    await page.evaluate(() => { const c = window.__encre.camera; c.x = c.tx = 4000; c.y = c.ty = 0; c.dirty = true })
    await dodo(page, 300)
    const imP = await poserN(page, 'lisse', M_P, 4000, 0)
    const c0 = await versEcran(page, 4000 + 40, 20)
    const f1 = await fidelite(page, imP, 'lisse', c0[0], c0[1], 200, 140)
    j.cas('L · Distort projectif à ×1 : fidélité au bilinéaire', '≤ 2/255 sur ≥ 200 px', f1, f1.n >= 200 && f1.max <= 2)
    await zoomer(page, c0[0], c0[1], 1e3)
    const c1 = await versEcran(page, 4000 + 40, 20)
    const f2 = await fidelite(page, imP, 'lisse', c1[0], c1[1])
    j.cas('L · Distort projectif à ×10³ : fidélité au bilinéaire', '≤ 2/255 sur ≥ 200 px', f2, f2.n >= 200 && f2.max <= 2)
  }
  // Bicubique (Catmull-Rom), posé ailleurs (x + 8000), à ×10 et ×10⁶.
  {
    await zoomer(page, 640, 400, 1)
    await page.evaluate(() => { const c = window.__encre.camera; c.x = c.tx = 8000; c.y = c.ty = 0; c.dirty = true })
    await dodo(page, 300)
    const imB = await poserN(page, 'bicubique', M_N, 8000, 0)
    const e0 = await versEcran(page, 8000 + PT_BORD_TEXEL[0], PT_BORD_TEXEL[1])
    for (const [nom, z] of [['×10', 10], ['×10⁶', 1e6]]) {
      await zoomer(page, e0[0], e0[1], z)
      const c = await versEcran(page, 8000 + PT_BORD_TEXEL[0], PT_BORD_TEXEL[1])
      const f = await fidelite(page, imB, 'bicubique', c[0], c[1])
      j.cas(`L · fidélité Bicubique (Catmull-Rom) à ${nom}`, '≤ 2/255 sur ≥ 200 px', f, f.n >= 200 && f.max <= 2)
    }
  }
  j.cas('L · aucune erreur console', '[]', s.consoleErreurs.slice(0, 3), s.consoleErreurs.length === 0)
  await s.fermer()
}

/** Un trait de stylo / surligneur / gomme, droit, à cadence de main. */
function droite(x0, y0, x1, y1, n = 30) {
  const p = []
  for (let i = 0; i <= n; i++) p.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0.6])
  return p
}
const monde = (page, px, py) =>
  page.evaluate(([a, b]) => {
    const c = window.__encre.camera
    return c.ecranVersNoeud(a, b, 0) ? [c.ptX, c.ptY] : null
  }, [px, py])
/** Pose une image de 4 × 4 texels couvrant le rectangle d'écran (x0, y0, x1, y1), à ×1. */
async function poserRect(page, img, x0, y0, x1, y1, sabotage = false) {
  const [ox, oy] = await monde(page, x0, y0)
  const p = await poser(page, { img, m: [(x1 - x0) / 4, 0, 0, 0, (y1 - y0) / 4, 0, 0, 0, 1], ox, oy, drawZoom: 1 })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  return p.id
}

/**
 * La phase d'ORDRE. `temoin` : le build sans la tranche — les cas d'image y sont
 * des CONTRE-PREUVES (l'image n'est pas rendue, ils doivent tomber).
 */
async function phaseO(j, base, temoin) {
  const cp = temoin ? { contrePreuve: true } : {}
  const T = temoin ? 'TÉMOIN · ' : ''
  const s = await nouvelle(base)
  const { page, cdp } = s
  const u = await importer(page, IMG_U, 'vert.png')
  // 1. Encre opaque PLUS ANCIENNE, image opaque, puis surligneur, stylo, gomme.
  await choisirOutil(page, 'stylo')
  await geste(cdp, droite(300, 300, 980, 300), { type: 'mouse' })
  await dodo(page, 200)
  await poserRect(page, u.img, 400, 250, 880, 550)
  await dodo(page, 500)
  const rc = await rendu(page)
  if (!temoin) j.cas('O · un calque, une image : le COMPOSITE est exigé (profondeur)', 'composite', rc?.composite, rc?.composite === true)
  await choisirOutil(page, 'surligneur')
  await geste(cdp, droite(500, 200, 500, 600), { type: 'mouse' })
  await choisirOutil(page, 'stylo')
  await geste(cdp, droite(300, 450, 980, 450), { type: 'mouse' })
  await choisirOutil(page, 'gomme')
  await geste(cdp, droite(780, 200, 780, 600), { type: 'mouse' })
  await dodo(page, 500)
  const A_papier = await coeur(page, 340, 300)
  const B_papier = await coeur(page, 340, 450)
  const S_papier = await patch(page, 500, 220)
  const AI = await patch(page, 620, 300)
  const SI = await patch(page, 500, 380)
  const BI = await coeur(page, 620, 450)
  const GI = await patch(page, 780, 380)
  const GAI = await patch(page, 780, 300)
  const GV = await patch(page, 845, 380)
  j.cas(`${T}O · encre opaque PLUS ANCIENNE sous l’image`, `≈ image ${VERT}`, { AI, A_papier }, ecart(AI, VERT) <= 6, cp)
  j.cas(`${T}O · surligneur PLUS RÉCENT glace l’image`, '≠ image et ≠ surligneur sur papier (> 15)', { SI, S_papier },
    ecart(SI, VERT) > 15 && ecart(SI, S_papier) > 15 && ecart(SI, s.papier) > 15, cp)
  const BV = await patch(page, 620, 480)
  j.cas(`${T}O · stylo PLUS RÉCENT par-dessus l’image (et l’image autour)`, `cœur ≈ stylo sur papier, ≈ ${VERT} à côté`, { BI, B_papier, BV },
    ecart(BI, B_papier) <= 6 && ecart(B_papier, VERT) > 60 && ecart(BV, VERT) <= 6, cp)
  j.cas(`${T}O · gomme pixel PLUS RÉCENTE troue l’image (et l’encre), l’image reste autour`, `≈ papier ${s.papier} dans la bande, ≈ ${VERT} à côté`, { GI, GAI, GV },
    ecart(GI, s.papier) <= 6 && ecart(GAI, s.papier) <= 6 && ecart(GV, VERT) <= 6, cp)
  // ≡ avec un second calque (au-dessus, vide).
  if (!temoin) {
    const avant = await capturer(page, 380, 230, 520, 340)
    await page.evaluate(() => window.encre.appeler('calques.creer', { nom: 'Vide' }))
    await dodo(page, 400)
    const apres = await capturer(page, 380, 230, 520, 340)
    let max = 0
    for (let k = 0; k < avant.px.length; k += 4) max = Math.max(max, Math.abs(avant.px[k] - apres.px[k]), Math.abs(avant.px[k + 1] - apres.px[k + 1]), Math.abs(avant.px[k + 2] - apres.px[k + 2]))
    j.cas('O · un calque ≡ deux calques (même pixel)', '≤ 1/255', max, max <= 1)
  }
  // 2. 24 paires d'`order` CONSÉCUTIFS, dans une zone neuve.
  await page.evaluate(() => { const c = window.__encre.camera; c.y = c.ty = c.y + 2000; c.dirty = true })
  await dodo(page, 300)
  if (!temoin) {
    // Le stylo dessine dans le calque ACTIF : le second calque est vide, on
    // revient au calque de l'image (le premier).
    await page.evaluate(() => window.encre.appeler('calques.modifier', { id: window.__encre.stack.layers()[0].id, actif: true }))
  }
  await choisirOutil(page, 'stylo')
  const res = []
  for (let k = 0; k < 24; k++) {
    const cx = 160 + (k % 6) * 170
    const cy = 150 + Math.floor(k / 6) * 150
    if (k % 2 === 0) {
      await poserRect(page, u.img, cx - 40, cy - 30, cx + 40, cy + 30)
      await dodo(page, 60)
      await geste(cdp, droite(cx - 60, cy, cx + 60, cy, 16), { type: 'mouse' })
    } else {
      await geste(cdp, droite(cx - 60, cy, cx + 60, cy, 16), { type: 'mouse' })
      await poserRect(page, u.img, cx - 40, cy - 30, cx + 40, cy + 30)
    }
  }
  await dodo(page, 800)
  const encre = await coeur(page, 160 - 50, 150)
  for (let k = 0; k < 24; k++) {
    const cx = 160 + (k % 6) * 170
    const cy = 150 + Math.floor(k / 6) * 150
    // Trait plus récent : son cœur, comme sur le papier ; image plus récente : le vert pur.
    res.push(k % 2 === 0 ? ecart(await coeur(page, cx, cy), encre) <= 8 : ecart(await patch(page, cx, cy), VERT) <= 8)
  }
  j.cas(`${T}O · 24 paires d’order consécutifs : le plus récent devant, à chaque croisement`, '24/24', `${res.filter(Boolean).length}/24`, res.every(Boolean), cp)
  // 3. Image à TRANSPARENCE entre deux surligneurs.
  await page.evaluate(() => { const c = window.__encre.camera; c.y = c.ty = c.y + 2000; c.dirty = true })
  await dodo(page, 300)
  const a = await importer(page, IMG_A, 'bleu50.png')
  await choisirOutil(page, 'surligneur')
  await geste(cdp, droite(500, 150, 500, 650), { type: 'mouse' })
  await dodo(page, 200)
  await poserRect(page, a.img, 400, 250, 700, 550)
  await dodo(page, 500)
  await geste(cdp, droite(300, 400, 800, 400), { type: 'mouse' })
  await dodo(page, 500)
  const mesureT = async () => {
    const P = await patch(page, 1100, 650)
    const S1 = await patch(page, 500, 180)
    const S2 = await patch(page, 760, 400)
    const I = await patch(page, 640, 300)
    const S1I = await patch(page, 500, 300)
    const S2I = await patch(page, 640, 400)
    const k = 1 - A_BLEU / 255
    const sousS1 = [0, 1, 2].map((c) => I[c] + k * (S1[c] - P[c]))
    const sousS2 = [0, 1, 2].map((c) => I[c] + k * (S2[c] - P[c]))
    return { P, S1, S2, I, S1I, S2I, sousS1: sousS1.map(Math.round), sousS2: sousS2.map(Math.round) }
  }
  const t1 = await mesureT()
  const rT = await rendu(page)
  if (!temoin) {
    const mT = rT?.mailles?.find((x) => x.transparente)
    j.cas('O · image à transparence : rangée dans le FLUX avec sa coupure', 'transparente, coupure', mT, mT?.transparente === true && mT.coupure === true && mT.rangee === 'champ')
  }
  j.cas(`${T}O · image à 50 % PAR-DESSUS le surligneur plus ancien`, 'S1∩I ≈ I sur S1 (≤ 5)', t1, ecart(t1.S1I, t1.sousS1) <= 5 && ecart(t1.I, t1.P) > 30, cp)
  j.cas(`${T}O · surligneur plus récent PAR-DESSUS l’image à 50 %`, 'S2∩I loin de « I sur S2 » (> 8)', t1, ecart(t1.S2I, t1.sousS2) > 8 && ecart(t1.I, t1.P) > 30, cp)
  // Aller-retour de zoom (recuisson, n°66).
  await zoomer(page, 640, 400, 4)
  await zoomer(page, 640, 400, 1)
  await dodo(page, 600)
  const t2 = await mesureT()
  j.cas(`${T}O · après un aller-retour de zoom ×4, l’ordre tient`, 'S1∩I ≈ I sur S1 ; S2∩I loin de I sur S2', { S1I: t2.S1I, sousS1: t2.sousS1, S2I: t2.S2I },
    ecart(t2.S1I, t2.sousS1) <= 5 && ecart(t2.S2I, t2.sousS2) > 8 && ecart(t2.I, t2.P) > 30, cp)
  // 4. Annuler → blanc → rétablir, au pixel après le fondu.
  if (!temoin) {
    const avant = await capturer(page, 300, 150, 520, 500)
    for (let k = 0; k < 3; k++) { await page.keyboard.press('Meta+z'); await frame(page, 2) }
    await dodo(page, 400)
    const blanc = await capturer(page, 300, 150, 520, 500)
    let maxBlanc = 0
    for (let k = 0; k < blanc.px.length; k += 4) maxBlanc = Math.max(maxBlanc, ecart([blanc.px[k], blanc.px[k + 1], blanc.px[k + 2]], s.papier))
    for (let k = 0; k < 3; k++) { await page.keyboard.press('Meta+Shift+z'); await frame(page, 2) }
    await dodo(page, 600)
    const apres = await capturer(page, 300, 150, 520, 500)
    let max = 0
    let n = 0
    for (let k = 0; k < avant.px.length; k += 4) {
      const e = Math.max(Math.abs(avant.px[k] - apres.px[k]), Math.abs(avant.px[k + 1] - apres.px[k + 1]), Math.abs(avant.px[k + 2] - apres.px[k + 2]))
      if (e > max) max = e
      if (e > 2) n++
    }
    j.cas('O · ⌘Z ×3 → blanc (papier partout)', '≤ 3/255 du papier', maxBlanc, maxBlanc <= 3)
    j.cas('O · ⇧⌘Z ×3 → identique au pixel après le fondu', '0 pixel > 2/255', { max, n }, n === 0)
    j.cas('O · aucune erreur console', '[]', s.consoleErreurs.slice(0, 3), s.consoleErreurs.length === 0)
  }
  await s.fermer()
  if (temoin) return
  // 5. CONTRE-PREUVE : sans coupure du flux, le surligneur plus ancien passe dessus.
  {
    const s2 = await nouvelle(base)
    const p2 = s2.page
    await p2.evaluate(() => { window.__encre.imageSabotage.sansCoupure = true })
    const a2 = await importer(p2, IMG_A, 'bleu50.png')
    await choisirOutil(p2, 'surligneur')
    await geste(s2.cdp, droite(500, 150, 500, 650), { type: 'mouse' })
    await dodo(p2, 200)
    await poserRect(p2, a2.img, 400, 250, 700, 550)
    await dodo(p2, 500)
    await geste(s2.cdp, droite(300, 400, 800, 400), { type: 'mouse' })
    await dodo(p2, 500)
    const P = await patch(p2, 1100, 650)
    const S1 = await patch(p2, 500, 180)
    const I = await patch(p2, 640, 300)
    const S1I = await patch(p2, 500, 300)
    const k = 1 - A_BLEU / 255
    const sousS1 = [0, 1, 2].map((c) => Math.round(I[c] + k * (S1[c] - P[c])))
    j.cas('O · SABOTAGE sans coupure du flux : l’image reste par-dessus le surligneur plus ancien', 'S1∩I ≈ I sur S1 (≤ 5)', { S1I, sousS1 }, ecart(S1I, sousS1) <= 5, { contrePreuve: true })
    await s2.fermer()
  }
}

async function phaseC(j) {
  const s = await nouvelle(URL_TESTE)
  const { page } = s
  const im = await poserN(page, 'lisse')
  const e = await versEcran(page, ...PT_BORD_TEXEL)
  await zoomer(page, e[0], e[1], 10)
  const avant = await capturer(page, 440, 250, 400, 300)
  const f0 = await fidelite(page, im, 'lisse', e[0], e[1])
  const perte = await page.evaluate(async () => {
    const gl = document.querySelector('#app canvas').getContext('webgl2')
    const ext = gl?.getExtension('WEBGL_lose_context')
    if (!ext) return 'extension absente'
    const perdu = new Promise((r) => gl.canvas.addEventListener('webglcontextlost', () => r(true), { once: true }))
    const rendu = new Promise((r) => gl.canvas.addEventListener('webglcontextrestored', () => r(true), { once: true }))
    ext.loseContext()
    await perdu
    await new Promise((r) => setTimeout(r, 300))
    ext.restoreContext()
    await rendu
    return 'restauré'
  })
  await dodo(page, 1500)
  const apres = await capturer(page, 440, 250, 400, 300)
  let max = 0
  for (let k = 0; k < avant.px.length; k += 4) max = Math.max(max, Math.abs(avant.px[k] - apres.px[k]), Math.abs(avant.px[k + 1] - apres.px[k + 1]), Math.abs(avant.px[k + 2] - apres.px[k + 2]))
  j.cas('C · prémisse : l’image est rendue et fidèle avant la perte', '≤ 2/255', f0, f0.n >= 200 && f0.max <= 2)
  j.cas('C · contexte perdu puis restauré', 'restauré', perte, perte === 'restauré')
  j.cas('C · pixels après restauration', '≤ 1/255', max, max <= 1)
  j.cas('C · zéro erreur console', '[]', s.consoleErreurs.slice(0, 5), s.consoleErreurs.length === 0)
  await s.fermer()
}

async function phaseG(j) {
  const s = await nouvelle(URL_TESTE, '?legacy=1')
  const { page, cdp } = s
  const u = await importer(page, IMG_U, 'vert.png')
  await choisirOutil(page, 'stylo')
  await geste(cdp, droite(300, 300, 980, 300), { type: 'mouse' })
  await dodo(page, 200)
  await poserRect(page, u.img, 400, 250, 880, 550)
  await dodo(page, 500)
  await geste(cdp, droite(300, 450, 980, 450), { type: 'mouse' })
  await dodo(page, 500)
  const AI = await patch(page, 620, 300)
  const BI = await coeur(page, 620, 450)
  const B_papier = await coeur(page, 340, 450)
  const r = await rendu(page)
  j.cas('G · legacy : l’image rangée parmi les meshes, sans profondeur', 'rangée autre, depthTest faux', r?.mailles?.[0],
    r?.mailles?.[0]?.rangee === 'autre' && r.mailles[0].depthTest === false)
  j.cas('G · legacy : encre plus ancienne sous l’image', `≈ ${VERT}`, AI, ecart(AI, VERT) <= 6)
  j.cas('G · legacy : stylo plus récent par-dessus l’image', '≈ stylo sur papier', { BI, B_papier }, ecart(BI, B_papier) <= 6 && ecart(B_papier, VERT) > 60)
  await s.fermer()
}

async function phaseK(j) {
  const s = await nouvelle(URL_TESTE)
  const { page } = s
  // 20 calques dont 3 portent une photo plein écran (512 × 384 texels).
  const grand = png(512, 384, (x, y) => [x & 255, y & 255, (x ^ y) & 255, 255], { alpha: false })
  const r = await importer(page, grand, 'grand.png')
  for (let k = 0; k < 19; k++) await page.evaluate((n) => window.encre.appeler('calques.creer', { nom: 'C' + n }), k)
  const ids = await page.evaluate(() => window.__encre.stack.layers().map((l) => l.id))
  for (const k of [2, 9, 16]) {
    const p = await poser(page, { img: r.img, m: [2.6, 0, -666, 0, 2.6, -500, 0, 0, 1], calque: ids[k], filtre: 'lisse' })
    if (!p.ok) throw new Error(p.raison)
  }
  await dodo(page, 800)
  await rendu(page) // remet la sonde à zéro
  const t = await page.evaluate(async () => {
    const c = window.__encre.camera
    const dts = []
    const passes = []
    let prev = performance.now()
    for (let i = 0; i < 90; i++) {
      c.panDirect(3, 1)
      await new Promise((r) => requestAnimationFrame(r))
      const now = performance.now()
      dts.push(now - prev)
      prev = now
      passes.push(window.__encre.imagesRendu().passeMaxMs)
    }
    dts.sort((a, b) => a - b)
    passes.sort((a, b) => a - b)
    return {
      frames: { p50: +dts[45].toFixed(1), p95: +dts[85].toFixed(1), max: +dts[89].toFixed(1) },
      passe: { p50: +passes[45].toFixed(2), p95: +passes[85].toFixed(2), max: +passes[89].toFixed(2) },
    }
  })
  const rk = await rendu(page)
  // Le p95 et non le max : `performance.now()` est grenu à 0,1 ms en headless, et une
  // pause du ramasse-miettes tombe où elle veut.
  j.cas('K · passe CPU des images au pan (3 photos plein écran, 20 calques), p95 par frame', '≤ 0,3 ms', t.passe, t.passe.p95 <= 0.3)
  j.note(`K · frames au pan (headless, rAF, INDICATIF — le GPU de la passe se mesure en Chrome visible) : ${JSON.stringify(t.frames)}`)
  j.note(`K · résidence : ${JSON.stringify({ entrees: rk.residence.entrees, octetsGpu: rk.residence.octetsGpu, decodages: rk.residence.decodages })}`)
  await s.fermer()
  // L'arrivée d'un niveau 4 096 : la plus longue frame pendant qu'on zoome dessus.
  const s2 = await nouvelle(URL_TESTE)
  const p2 = s2.page
  const g4 = png(4096, 3072, (x, y) => [(x >> 4) & 255, (y >> 4) & 255, 128, 255], { alpha: false })
  const r4 = await importer(p2, g4, 'grand4096.png')
  const q = await poser(p2, { img: r4.img, m: [0.15, 0, -307.2, 0, 0.15, -230.4, 0, 0, 1], filtre: 'lisse' })
  if (!q.ok) throw new Error(q.raison)
  await dodo(p2, 800)
  const arrivee = await p2.evaluate(async () => {
    const c = window.__encre.camera
    c.zoomAtDirect(640, 400, 8)
    const dts = []
    let prev = performance.now()
    const t0 = prev
    let cote = 0
    while (performance.now() - t0 < 4000) {
      await new Promise((r) => requestAnimationFrame(r))
      const now = performance.now()
      dts.push(now - prev)
      prev = now
      const e = window.__encre.imagesRendu().residence.niveaux[0]
      cote = e.cote
      if (cote >= 4096 && dts.length > 30) break
    }
    return { cote, max: +Math.max(...dts).toFixed(1), frames: dts.length }
  })
  j.cas('K · le niveau 4 096 arrive quand on zoome sur une photo de 4 096 × 3 072', 'côté 4 096', arrivee.cote, arrivee.cote === 4096)
  j.note(`K · plus longue frame pendant l'arrivée du niveau 4 096 : ${arrivee.max} ms sur ${arrivee.frames} frames (T3b : par bandes ≤ 2 ms/frame — mesuré par banc:image-residence)`)
  j.cas('K · aucune erreur console', '[]', s2.consoleErreurs.slice(0, 3), s2.consoleErreurs.length === 0)
  await s2.fermer()
}

/** (B1) Un niveau qui échoue : décodages sur 2 s après l'échec. */
async function b1(sansPlafond) {
  const s = await nouvelle(URL_TESTE)
  const { page } = s
  await page.evaluate((sp) => { window.__encre.imageSabotage.echecNiveau = 512; window.__encre.imageSabotage.sansPlafond = sp }, sansPlafond)
  const g = png(1024, 768, (x, y) => [x & 255, y & 255, 90, 255], { alpha: false })
  const r = await importer(page, g, 'echec.png')
  const p = await poser(page, { img: r.img, m: [1, 0, -512, 0, 1, -384, 0, 0, 1] })
  if (!p.ok) throw new Error(p.raison)
  await dodo(page, 1200)
  const a = (await rendu(page)).residence
  await page.evaluate(async () => {
    const c = window.__encre.camera
    for (let i = 0; i < 60; i++) { c.panDirect(i % 2 ? 1 : -1, 0); await new Promise((q) => setTimeout(q, 33)) }
  })
  const b = (await rendu(page)).residence
  await s.fermer()
  return { avant: a.decodages, apres: b.decodages, echecs: b.echecs, cote: b.niveaux[0].cote, plafond: b.niveaux[0].plafond }
}

/** (B2) Une image à alpha entre et sort 10 fois de la vue. */
async function b2(detacher) {
  const s = await nouvelle(URL_TESTE)
  const { page, cdp } = s
  await page.evaluate((d) => { window.__encre.imageSabotage.detacherHorsVue = d }, detacher)
  const a = await importer(page, IMG_A, 'bleu50.png')
  await choisirOutil(page, 'surligneur')
  await geste(cdp, droite(500, 150, 500, 650), { type: 'mouse' })
  await poserRect(page, a.img, 400, 250, 700, 550)
  await dodo(page, 500)
  await geste(cdp, droite(300, 400, 800, 400), { type: 'mouse' })
  await dodo(page, 400)
  const r0 = await rendu(page)
  for (let k = 0; k < 10; k++) {
    await page.evaluate(() => window.__encre.camera.panDirect(2500, 0))
    await frame(page, 3)
    await page.evaluate(() => window.__encre.camera.panDirect(-2500, 0))
    await frame(page, 3)
  }
  await dodo(page, 300)
  const r1 = await rendu(page)
  const vu = await patch(page, 640, 300)
  await s.fermer()
  return { fentes: r1.fentes - r0.fentes, relaches: r1.relaches - r0.relaches, rangements: r1.rangements - r0.rangements, coupure: r1.mailles[0].coupure, rangee: r1.mailles[0].rangee, vu }
}

/** (B3) Le niveau 4 096 arrive pendant un tracé. */
async function b3(basculeEnTrait) {
  const s = await nouvelle(URL_TESTE)
  try {
    return await b3Corps(s, basculeEnTrait)
  } finally {
    await s.fermer()
  }
}
async function b3Corps(s, basculeEnTrait) {
  const { page, cdp } = s
  await page.evaluate((b) => { window.__encre.imageSabotage.basculeEnTrait = b }, basculeEnTrait)
  const g4 = png(4096, 3072, (x, y) => [(x >> 4) & 255, (y >> 4) & 255, 128, 255], { alpha: false })
  const r4 = await importer(page, g4, 'grand4096.png')
  const q = await poser(page, { img: r4.img, m: [0.15, 0, -307.2, 0, 0.15, -230.4, 0, 0, 1], filtre: 'lisse' })
  if (!q.ok) throw new Error(q.raison)
  await page.waitForFunction(() => {
    const e = window.__encre.imagesRendu().residence
    const n = e?.niveaux?.[0]
    return n !== undefined && n.cote >= 1024 && e.enAttente === 0 && n.demande === 0
  }, null, { timeout: 30000 })
  await dodo(page, 300)
  await choisirOutil(page, 'stylo')
  // La pointe POSÉE (tracé en cours), puis le zoom qui demande le niveau 4 096.
  await geste(cdp, droite(200, 700, 260, 700, 8), { type: 'mouse', sansRelache: true })
  const pendant = await page.evaluate(async () => {
    const E = window.__encre
    E.camera.zoomAtDirect(640, 400, 8)
    const dts = []
    let prev = performance.now()
    const t0 = prev
    let attenteVue = 0
    let coteMax = 0
    while (performance.now() - t0 < 4000) {
      await new Promise((r) => requestAnimationFrame(r))
      const now = performance.now()
      dts.push(now - prev)
      prev = now
      const e = E.imagesRendu().residence
      if (e.enAttente > attenteVue) attenteVue = e.enAttente
      if (e.niveaux[0].cote > coteMax) coteMax = e.niveaux[0].cote
    }
    dts.sort((a, b) => a - b)
    return { coteMax, attenteVue, max: +dts[dts.length - 1].toFixed(1), p95: +dts[Math.floor(dts.length * 0.95)].toFixed(1), frames: dts.length, dessine: E.state().drawing ?? null }
  })
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 260, y: 700, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })
  const apres = await page.evaluate(async () => {
    const E = window.__encre
    for (let i = 0; i < 120; i++) {
      await new Promise((r) => requestAnimationFrame(r))
      if (E.imagesRendu().residence.niveaux[0].cote === 4096) return { cote: 4096, frames: i + 1 }
    }
    return { cote: E.imagesRendu().residence.niveaux[0].cote, frames: 120 }
  })
  return { pendant, apres }
}

/** (B3-bis) Le niveau 4 096 arrive pendant un zoom à la MOLETTE continu. */
async function b4(basculeEnNavigation) {
  const s = await nouvelle(URL_TESTE)
  try {
    const { page, cdp } = s
    await page.evaluate((b) => { window.__encre.imageSabotage.basculeEnNavigation = b }, basculeEnNavigation)
    const g4 = png(4096, 3072, (x, y) => [(x >> 4) & 255, (y >> 4) & 255, 128, 255], { alpha: false })
    const r4 = await importer(page, g4, 'grand4096.png')
    const q = await poser(page, { img: r4.img, m: [0.15, 0, -307.2, 0, 0.15, -230.4, 0, 0, 1], filtre: 'lisse' })
    if (!q.ok) throw new Error(q.raison)
    await page.waitForFunction(() => {
      const e = window.__encre.imagesRendu().residence
      const n = e?.niveaux?.[0]
      return n !== undefined && n.cote >= 1024 && e.enAttente === 0 && n.demande === 0
    }, null, { timeout: 30000 })
    await dodo(page, 300)
    // Le zoom qui demande le 4 096, puis 4 s de molette continue (va-et-vient).
    await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 6))
    const mesure = page.evaluate(async () => {
      const E = window.__encre
      const t0 = performance.now()
      let coteMax = 0
      let attenteVue = 0
      while (performance.now() - t0 < 3800) {
        await new Promise((r) => requestAnimationFrame(r))
        const e = E.imagesRendu().residence
        if (e.enAttente > attenteVue) attenteVue = e.enAttente
        if (e.niveaux[0].cote > coteMax) coteMax = e.niveaux[0].cote
      }
      return { coteMax, attenteVue }
    })
    const t0 = Date.now()
    let k = 0
    while (Date.now() - t0 < 4000) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: k++ % 2 ? 12 : -12 })
      await new Promise((r) => setTimeout(r, 40))
    }
    const pendant = await mesure
    const apres = await page.evaluate(async () => {
      const E = window.__encre
      for (let i = 0; i < 180; i++) {
        await new Promise((r) => requestAnimationFrame(r))
        if (E.imagesRendu().residence.niveaux[0].cote === 4096) return { cote: 4096, frames: i + 1 }
      }
      return { cote: E.imagesRendu().residence.niveaux[0].cote, frames: 180 }
    })
    return { pendant, apres }
  } finally {
    await s.fermer()
  }
}

async function phaseR(j) {
  const v1 = await b1(false)
  // 1 024 échoue → plafond 1 024 → le 512 (jamais essayé) est tenté, échoue →
  // plafond 512 → rien de plus : 2 échecs, puis plus aucun décodage.
  j.cas('R · B1 : un niveau qui ÉCHOUE n’est jamais redemandé, le niveau dessous est ESSAYÉ (décodages constants sur 2 s)', 'avant = après, 2 échecs (1 024 puis 512), plafond 512', v1,
    v1.apres === v1.avant && v1.echecs === 2 && v1.plafond === 512 && v1.cote === 256)
  const c1 = await b1(true)
  j.cas('R · B1 SABOTAGE sans plafond : les décodages restent constants', 'avant = après', c1, c1.apres === c1.avant, { contrePreuve: true })
  const v2 = await b2(false)
  j.cas('R · B2 : 10 entrées/sorties de la vue — aucune fente du flux après la première', '0 fente, 0 relâche, coupure tenue, image revenue au champ',
    v2, v2.fentes === 0 && v2.relaches === 0 && v2.coupure === true && v2.rangee === 'champ' && ecart(v2.vu, [133, 142, 230]) <= 6)
  const c2 = await b2(true)
  j.cas('R · B2 SABOTAGE coupure rendue hors vue : aucune fente après la première', '0 fente', c2, c2.fentes === 0, { contrePreuve: true })
  const v3 = await b3(false)
  j.cas('R · B3 : le niveau 4 096 arrivé PENDANT un tracé attend (reste 1 024, file non vide)', 'coteMax < 4 096, attente ≥ 1', v3.pendant,
    v3.pendant.coteMax < 4096 && v3.pendant.attenteVue >= 1)
  j.cas('R · B3 : aucune frame > 25 ms pendant le tracé (headless, INDICATIF)', '≤ 25 ms', v3.pendant, v3.pendant.max <= 25)
  j.cas('R · B3 : bascule au niveau 4 096 après le relâché', 'côté 4 096', v3.apres, v3.apres.cote === 4096)
  const c3 = await b3(true)
  j.cas('R · B3 SABOTAGE bascule en plein trait : le niveau 4 096 attend le relâché', 'coteMax < 4 096', c3.pendant, c3.pendant.coteMax < 4096, { contrePreuve: true })
  j.note(`R · B3 sabotage — plus longue frame pendant le tracé : ${c3.pendant.max} ms (p95 ${c3.pendant.p95})`)
  const v4 = await b4(false)
  j.cas('R · B3-bis : le niveau 4 096 arrivé pendant un ZOOM À LA MOLETTE continu attend (reste < 4 096, file non vide)', 'coteMax < 4 096, attente ≥ 1', v4.pendant,
    v4.pendant.coteMax < 4096 && v4.pendant.attenteVue >= 1)
  j.cas('R · B3-bis : bascule au 4 096 une fois la caméra au repos', 'côté 4 096', v4.apres, v4.apres.cote === 4096)
  const c4 = await b4(true)
  j.cas('R · B3-bis SABOTAGE bascule en navigation : le 4 096 attend la fin de la molette', 'coteMax < 4 096', c4.pendant, c4.pendant.coteMax < 4096, { contrePreuve: true })
}

await jouer('banc:image-rendu — le rendu de près des images (calque-image T3a)', async (j) => {
  if (!URL_TESTE) throw new Error('ENCRE_URL manquant')
  if (PHASES.includes('N')) await phaseN(j)
  if (PHASES.includes('L')) await phaseL(j)
  if (PHASES.includes('O')) {
    await phaseO(j, URL_TESTE, false)
    if (URL_TEMOIN) await phaseO(j, URL_TEMOIN, true)
    else j.nonJoue('O · témoin « rien n’est rendu »', 'ENCRE_URL_TEMOIN absent — servir HEAD sans la tranche et le passer')
  }
  if (PHASES.includes('C')) await phaseC(j)
  if (PHASES.includes('G')) await phaseG(j)
  if (PHASES.includes('K')) await phaseK(j)
  if (PHASES.includes('R')) await phaseR(j)
  j.nonJoue('O · deux NŒUDS d’un même calque (réserve § 2.3)', 'le crochet `poserImage` ne pose qu’à la racine (nd 0) — à chiffrer quand le geste (T5) posera dans le nœud du regard')
  j.nonJoue('K · passe d’image plein écran ≤ 1,5 ms GPU, téléversement ≤ 2 ms/frame, ≤ 160 Mo pour 10 photos 12 Mpx', 'GPU en Chrome VISIBLE sur l’Air (fenêtre occluse = GPU faux) ; bandes et budget : `banc:image-residence` (T3b)')
  j.nonJoue('L · photo MANQUANTE (damier)', 'aucun chemin de banc ne pose une image sans original (le crochet le refuse) — à jouer par un document dont le magasin a perdu l’original')
})
