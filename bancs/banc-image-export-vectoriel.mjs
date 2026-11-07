/**
 * BANC DES PHOTOS DANS LE SVG (calque-image, tranche T7b-1 ;
 * `docs/calque-image/spec.md` § 4.6, § 9 T7 ; conception : t7b-conception.md).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Avant T7b, une photo était COMPTÉE par le devis vectoriel puis ANNONCÉE absente :
 * le SVG sortait sans elle. Une photo est désormais écrite à SA place dans la pile
 * de son calque, octets d'origine embarqués, orientation dans la matrice.
 *
 * ═══════════════════ CE QU'IL MESURE (headless, Chrome caché) ═══════════════════
 *
 * Fenêtre 1 280 × 800, vue ×1. Les fichiers sont rastérisés PAR CHROME (le SVG
 * chargé comme image puis peint dans une toile) et comparés à l'export PNG du même
 * cadre (`exporterPhotos`, le vrai composite) :
 *  S. SVG ≡ PNG : une photo opaque en dégradé, tournée de 30° et ×1,5, dans un
 *     calque à 70 % en Multiplier, un trait rouge PLUS ANCIEN dessous et un bleu
 *     PLUS RÉCENT dessus — écart moyen ≤ 4/255 sur la boîte de la photo, et aux
 *     deux croisements l'ordre de l'écran (rouge caché, bleu visible).
 *  J. JPEG AU BIT : le JPEG d'orientation 6 embarqué ≡ l'original octet pour
 *     octet, hors les deux octets de la valeur d'orientation, qui valent 1.
 *  O. ORIENTATION : ce JPEG (3 × 2 blocs de couleur, affiché 16 × 24) agrandi ×10 —
 *     les six blocs du SVG rastérisé sont où le PNG (l'écran) les montre.
 *  W. TRANSCODÉE : une photo WebP (faite par la page, alpha à 50 % sur sa moitié
 *     droite) au-dessus d'un trait — le SVG la porte en PNG (encodé dans le Worker),
 *     et SVG ≡ PNG ≤ 4/255 (un PNG écrit prémultiplié assombrirait la moitié
 *     translucide).
 *  X. DÉFORMÉE : une photo à homographie (Distort) — le SVG porte une définition
 *     rastérisée (`d…`), le devis le dit, et SVG ≡ PNG ≤ 4/255 dans le quad.
 *  XT. DÉFORMÉE À TRANSPARENCE : la même perspective sur une photo détourée posée
 *     sur un trait — le trait se voit à travers, SVG ≡ PNG ≤ 4/255.
 *  R. CAMÉRA TOURNÉE (« vue » à 20°) : la photo de S, SVG ≡ PNG ≤ 4/255.
 *  F. ZOOM PROFOND (×10⁵ et ×10⁷, garde, majeur) : un bord net de photo (filtre
 *     Net) près du centre de la vue — une matrice de cette étendue serait fausse en
 *     float32 chez le lecteur ; la photo est rastérisée, et le bord du SVG tombe au
 *     px de celui du PNG. (Chrome compose plus finement que float32 : à ×10⁵ la
 *     matrice brute ne lui coûte qu'un px — la contre-preuve se joue à ×10⁷.)
 *  T. JAMAIS SOUS LA POINTE (garde, bloquant) : un export lancé (une photo déformée
 *     à rastériser, une WebP à transcoder, préparation retardée), puis 2 s de TRACÉ
 *     en vrais événements : aucun bloc synchrone lourd (rastérisation, écriture)
 *     pendant le tracé ; la plus longue frame du tracé est relevée.
 *  U. DÉFINITION PARTAGÉE : la même photo posée deux fois → une seule `<image>`
 *     dans `<defs>`, deux `<use>`.
 *  P. PROFONDE : une photo insérée à ×10¹² (nœud 1, insertion T5) → absente du
 *     SVG, et le devis le DIT (« Photos profondes absentes »).
 *  D. DEVIS ≡ FICHIER : une photo JPEG et une PNG — la taille annoncée tient la taille
 *     écrite à ±10 % ; avec une WebP (transcodée : l'annonce est une estimation, le
 *     fichier en porte la taille réelle) — à ±50 %, et le budget de l'écrivain lit
 *     la taille RÉELLE.
 * Contre-preuves (`__encre.imageSabotage`) : `svgSansOrientation` (O tombe),
 * `svgSansPatchExif` (J tombe), `distortAffine` (X tombe), `svgSansBasculeF32` (F
 * tombe), `svgSansRepos` (T tombe).
 * Témoin : `ENCRE_URL_TEMOIN` (5aca450, sans T7b) — S, J, O, W, X, U, D ROUGES.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-image-export-vectoriel.mjs
 */
import { frame, jouer, ouvrir } from './harnais.mjs'
import { jpegOrientation, COULEURS, png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-export-vectoriel — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/* ─────────────── les photos, ANNONCÉES avant toute mesure ─────────────── */

/** S : 256 × 192, dégradé doux (aucune arête : le rééchantillonnage n'y change rien). */
const IMG_S = png(256, 192, (x, y) => [40 + Math.round((180 * x) / 255), 60 + Math.round((150 * y) / 191), 150, 255], { alpha: false })
/** O/J : le JPEG d'orientation 6 (24 × 16 stockés, 16 × 24 affichés). */
const IMG_O = jpegOrientation(6)
/** U : 64², une couleur. */
const IMG_U = png(64, 64, () => [200, 120, 60, 255], { alpha: false })
/** D : un PNG de 200² en dégradé (le devis lit sa taille de fichier). */
const IMG_D = png(200, 200, (x, y) => [x, y, (x + y) >> 1, 255], { alpha: false })

/* ───────────────────────────── outillage ───────────────────────────── */

const b64 = (buf) => buf.toString('base64')
const appeler = (page, nom, entree) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
async function exiger(page, nom, entree) {
  const r = await appeler(page, nom, entree)
  if (!r.ok) throw new Error(`${nom} : ${JSON.stringify(r.erreur)}`)
  return r.sortie
}
const importer = (page, buf, nom, type = 'image/png') => page.evaluate(([b, n, t]) => window.__encre.images.importer(b, n, t), [b64(buf), nom, type])
async function poserPhoto(page, buf, nom, calque, m, type = 'image/png', filtre = undefined) {
  const r = await importer(page, buf, nom, type)
  if (!r.ok) throw new Error('import refusé : ' + r.raison)
  const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: r.img, m, calque, ...(filtre ? { filtre } : {}) })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  return { id: p.id, img: r.img }
}
const vue = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])
const sabotage = (page, o) => page.evaluate((s) => Object.assign(window.__encre.imageSabotage, s), o)
/** Monde → écran pour la vue ×1 centrée en (500, 400). */
const ecr = (x, y) => [640 + (x - 500), 400 + (y - 400)]
/** Une matrice texel → monde : rotation `deg`, échelle `k`, le texel (cu, cv) en (cx, cy). */
function placement(deg, k, cu, cv, cx, cy) {
  const r = (deg * Math.PI) / 180
  const a = k * Math.cos(r)
  const b = -k * Math.sin(r)
  const c = k * Math.sin(r)
  const d = k * Math.cos(r)
  return [a, b, cx - (a * cu + b * cv), c, d, cy - (c * cu + d * cv), 0, 0, 1]
}

async function calqueSeul(page, nom, opts = {}) {
  const l = await exiger(page, 'calques.lister', {})
  for (const c of l.calques ?? []) if (c.visible !== false) await exiger(page, 'calques.modifier', { id: c.id, visible: false })
  const id = (await exiger(page, 'calques.creer', { nom, auDessusDe: l.actif })).id
  await exiger(page, 'calques.modifier', { id, actif: true, visible: true, ...opts })
  return id
}

/** Le SVG du cadre, par le chemin du bouton (témoin : le chemin d'avant). */
const svgDe = (page, cadre = 'vue') =>
  page.evaluate(async (c) => {
    const E = window.__encre
    if (E.svgTextePhotos) return await E.svgTextePhotos(c, true)
    return { refus: null, texte: E.svgTexte(c, true) }
  }, cadre)

/** Le SVG RASTÉRISÉ PAR CHROME, aux points demandés (px de la vue). */
const pixelsSvg = (page, texte, pts) =>
  page.evaluate(async ([t, p, w, h]) => {
    const url = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }))
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = w
      cv.height = h
      const g = cv.getContext('2d', { willReadFrequently: true })
      g.drawImage(img, 0, 0, w, h)
      return p.map(([x, y]) => Array.from(g.getImageData(Math.round(x), Math.round(y), 1, 1).data))
    } finally {
      URL.revokeObjectURL(url)
    }
  }, [texte, pts, W, H])

/** Le PNG de la vue (le vrai composite), aux mêmes points. */
async function pixelsPng(page, pts) {
  return page.evaluate(async (p) => {
    const E = window.__encre
    const d = { cadre: 'vue', taille: 1, format: 'png', fond: true, qualite: 0.92, telecharger: false }
    const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
    if (!b.ok) return null
    return p.map(([x, y]) => E.exportPixel(x, y))
  }, pts)
}

const grille = (x0, y0, x1, y1, pas) => {
  const pts = []
  for (let y = y0; y <= y1; y += pas) for (let x = x0; x <= x1; x += pas) pts.push([x, y])
  return pts
}
function ecartMoyen(a, b) {
  if (a === null || b === null || a.length !== b.length) return 255
  let s = 0
  for (let i = 0; i < a.length; i++) s += (Math.abs(a[i][0] - b[i][0]) + Math.abs(a[i][1] - b[i][1]) + Math.abs(a[i][2] - b[i][2])) / 3
  return s / a.length
}
const proche = (a, c, t = 30) => a !== null && a !== undefined && Math.max(...c.map((v, i) => Math.abs(a[i] - v))) <= t

/* ───────────────────────────── les phases ───────────────────────────── */

async function phaseS(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'S', { opacite: 0.7, fusion: 'multiply' })
  const cadre = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
  await exiger(page, 'dessin.chemins', { cadre, calqueId: calque, chemins: [{ d: 'M 380 330 L 620 330', brosse: 'tech', taille: 24, couleur: '#d02020', opacite: 1 }] })
  await poserPhoto(page, IMG_S, 'S.png', calque, placement(30, 1.5, 128, 96, 500, 400))
  await exiger(page, 'dessin.chemins', { cadre, calqueId: calque, chemins: [{ d: 'M 380 470 L 620 470', brosse: 'tech', taille: 24, couleur: '#2040d0', opacite: 1 }] })
  await dodo(400)
  await frame(page, 6)
  const svg = await svgDe(page)
  const [cx0, cy0] = ecr(330, 250)
  const [cx1, cy1] = ecr(670, 550)
  const pts = grille(cx0, cy0, cx1, cy1, 9)
  const croisements = [ecr(500, 330), ecr(500, 470)]
  const a = svg.texte === null ? null : await pixelsSvg(page, svg.texte, [...pts, ...croisements])
  const b = await pixelsPng(page, [...pts, ...croisements])
  const e = ecartMoyen(a?.slice(0, pts.length) ?? null, b?.slice(0, pts.length) ?? null)
  const nImages = svg.texte === null ? 0 : (svg.texte.match(/<image /g) ?? []).length
  j.cas(`${tag} · S · SVG ≡ PNG : photo tournée ×1,5 dans un calque à 70 % Multiplier, entre deux traits — écart moyen sur sa boîte`, '1 photo · ≤ 4/255',
    { refus: svg.refus, images: nImages, ecart: +e.toFixed(2), points: pts.length }, nImages === 1 && e <= 4)
  const [rs, bs] = [a?.[pts.length], a?.[pts.length + 1]]
  const [rp, bp] = [b?.[pts.length], b?.[pts.length + 1]]
  j.cas(`${tag} · S · l'ORDRE dans le fichier : le trait plus ancien sous la photo, le plus récent dessus (comme l'écran)`, 'SVG ≈ PNG aux deux croisements',
    { svg: [rs?.slice(0, 3), bs?.slice(0, 3)], png: [rp?.slice(0, 3), bp?.slice(0, 3)] }, proche(rs, rp ?? [0, 0, 0], 12) && proche(bs, bp ?? [0, 0, 0], 12))
}

/** O + J : le JPEG d'orientation 6, ×10, au centre de la vue. */
async function phaseO(j, page, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? `O-${Object.keys(sab)[0]}` : 'O')
  // Affichée 16 × 24, ×10 : 160 × 240 centrée en (500, 400).
  await poserPhoto(page, IMG_O, 'O.jpg', calque, [10, 0, 420, 0, 10, 280, 0, 0, 1], 'image/jpeg')
  await dodo(400)
  await frame(page, 6)
  if (sab) await sabotage(page, sab)
  let svg
  try {
    svg = await svgDe(page)
  } finally {
    if (sab) await sabotage(page, { svgSansOrientation: false, svgSansPatchExif: false })
  }
  // Les six blocs AFFICHÉS : 2 colonnes × 3 rangées de 80 × 80 px.
  const centres = []
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) centres.push(ecr(420 + 40 + 80 * c, 280 + 40 + 80 * r))
  const a = svg.texte === null ? null : await pixelsSvg(page, svg.texte, centres)
  const b = await pixelsPng(page, centres)
  const ok = a !== null && b !== null && centres.every((_, i) => proche(a[i], b[i], 20))
  // Les octets embarqués, lus dans le fichier.
  const m = svg.texte === null ? null : /xlink:href="data:image\/jpeg;base64,([^"]+)"/.exec(svg.texte)
  const emb = m === null ? null : Buffer.from(m[1], 'base64')
  let diff = -1
  let valeur = null
  if (emb !== null && emb.length === IMG_O.length) {
    diff = 0
    for (let i = 0; i < emb.length; i++) if (emb[i] !== IMG_O[i]) diff++
    // L'orientation : APP1 juste après SOI ; valeur à 2 (FFD8) + 4 (FFE1 + longueur) + 6 (Exif) + 18.
    const o = 2 + 4 + 6 + 18
    valeur = (emb[o] << 8) | emb[o + 1]
  }
  const jOk = emb !== null && diff >= 0 && diff <= 2 && valeur === 1
  if (sab?.svgSansOrientation) {
    j.cas('CP · svgSansOrientation : les blocs du JPEG orienté où l\'écran les montre', '6/6', { blocs: ok }, ok, { contrePreuve: true })
    return
  }
  if (sab?.svgSansPatchExif) {
    j.cas('CP · svgSansPatchExif : l\'octet d\'orientation embarqué vaut 1', '1', { valeur, diff }, jOk, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · O · JPEG orientation 6, ×10 : les six blocs du SVG rastérisé où le PNG (l'écran) les montre`, '6/6',
    { svg: a?.map((p) => p.slice(0, 3)), png: b?.map((p) => p?.slice(0, 3)) }, ok)
  j.cas(`${tag} · J · le JPEG embarqué ≡ l'original octet pour octet, hors la valeur d'orientation (= 1)`, '≤ 2 octets · orientation 1',
    { embarque: emb?.length ?? null, original: IMG_O.length, diff, valeur }, jOk)
}

/** W : une photo WebP (alpha 50 % à droite), transcodée en PNG. */
async function phaseW(j, page, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? 'W-cp' : 'W')
  const cadre = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
  await exiger(page, 'dessin.chemins', { cadre, calqueId: calque, chemins: [{ d: 'M 400 400 L 600 400', brosse: 'tech', taille: 40, couleur: '#20a040', opacite: 1 }] })
  const webp = await page.evaluate(async (k) => {
    const cv = new OffscreenCanvas(160, 120)
    const g = cv.getContext('2d')
    g.fillStyle = `rgb(${200 - k}, 60, 160)`
    g.fillRect(0, 0, 80, 120)
    g.fillStyle = 'rgba(40, 60, 220, 0.5)'
    g.fillRect(80, 0, 80, 120)
    const b = await cv.convertToBlob({ type: 'image/webp', quality: 1 })
    const a = new Uint8Array(await b.arrayBuffer())
    let s = ''
    for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000))
    return btoa(s)
  }, sab ? 7 : 0)
  await poserPhoto(page, Buffer.from(webp, 'base64'), 'W.webp', calque, [1.5, 0, 380, 0, 1.5, 310, 0, 0, 1], 'image/webp')
  await dodo(400)
  await frame(page, 6)
  if (sab) await sabotage(page, sab)
  let svg
  try {
    svg = await svgDe(page)
  } finally {
    if (sab) await sabotage(page, sab)
  }
  const [x0, y0] = ecr(386, 316)
  const [x1, y1] = ecr(614, 484)
  const pts = grille(x0, y0, x1, y1, 7)
  const a = svg.texte === null ? null : await pixelsSvg(page, svg.texte, pts)
  const b = await pixelsPng(page, pts)
  const e = ecartMoyen(a, b)
  const transcodee = svg.texte !== null && /<image [^>]*data:image\/png;base64/.test(svg.texte) && !/data:image\/webp/.test(svg.texte)
  if (sab) {
    j.cas('CP · transcodePremultiplie : la WebP transcodée ≡ PNG', '≤ 4/255', { ecart: +e.toFixed(2) }, e <= 4, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · W · une photo WebP (moitié à 50 %) sur un trait : transcodée en PNG, SVG ≡ PNG`, 'PNG · ≤ 4/255', { transcodee, ecart: +e.toFixed(2) }, transcodee && e <= 4)
}

/** X : une photo DÉFORMÉE (homographie), rastérisée. */
async function phaseX(j, page, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? 'X-cp' : 'X')
  // Une perspective douce : le haut plus étroit que le bas.
  const m = [1.6, 0.3, 300, 0, 1.6, 260, 0, 0.0016, 1]
  await poserPhoto(page, IMG_S, 'X.png', calque, m)
  await dodo(400)
  await frame(page, 6)
  if (sab) await sabotage(page, sab)
  let svg
  let plan
  try {
    svg = await svgDe(page)
    plan = await page.evaluate(() => window.__encre.svgPlan('vue'))
  } finally {
    if (sab) await sabotage(page, { distortAffine: false })
  }
  // L'intérieur du quad : ses quatre coins, ramenés vers le centre de 15 %.
  const coins = [[0, 0], [256, 0], [256, 192], [0, 192]].map(([u, v]) => {
    const q = m[6] * u + m[7] * v + m[8]
    return [(m[0] * u + m[1] * v + m[2]) / q, (m[3] * u + m[4] * v + m[5]) / q]
  })
  const cx = coins.reduce((s, p) => s + p[0], 0) / 4
  const cy = coins.reduce((s, p) => s + p[1], 0) / 4
  const pts = []
  for (let s = 0; s <= 1; s += 0.1) {
    for (let t = 0; t <= 1; t += 0.1) {
      const u = 256 * (0.15 + 0.7 * s)
      const v = 192 * (0.15 + 0.7 * t)
      const q = m[6] * u + m[7] * v + m[8]
      pts.push(ecr((m[0] * u + m[1] * v + m[2]) / q, (m[3] * u + m[4] * v + m[5]) / q))
    }
  }
  void cx
  void cy
  const a = svg.texte === null ? null : await pixelsSvg(page, svg.texte, pts)
  const b = await pixelsPng(page, pts)
  const e = ecartMoyen(a, b)
  const raster = svg.texte !== null && /<image id="d\d+"/.test(svg.texte)
  const dit = (plan.avertissements ?? []).some((x) => /DÉFORMÉE/.test(x))
  if (sab) {
    j.cas('CP · distortAffine : la photo déformée du SVG ≡ PNG', '≤ 4/255', { raster, ecart: +e.toFixed(2) }, e <= 4, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · X · une photo DÉFORMÉE : rastérisée dans le SVG, dite au devis, SVG ≡ PNG dans le quad`, 'raster · dit · ≤ 4/255', { raster, dit, ecart: +e.toFixed(2) }, raster && dit && e <= 4)
}

/** XT : une photo DÉFORMÉE à TRANSPARENCE (disque opaque, dehors vide) sur un trait. */
const IMG_XT = png(200, 200, (x, y) => (Math.hypot(x + 0.5 - 100, y + 0.5 - 100) < 80 ? [230, 140, 30, 255] : [0, 0, 0, 0]))
async function phaseXT(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'XT')
  const cadre = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
  await exiger(page, 'dessin.chemins', { cadre, calqueId: calque, chemins: [{ d: 'M 330 400 L 670 400', brosse: 'tech', taille: 30, couleur: '#2050c0', opacite: 1 }] })
  const m = [1.6, 0.3, 340, 0, 1.6, 250, 0, 0.0016, 1]
  await poserPhoto(page, IMG_XT, 'XT.png', calque, m)
  await dodo(400)
  await frame(page, 6)
  const svg = await svgDe(page)
  const [x0, y0] = ecr(340, 260)
  const [x1, y1] = ecr(660, 560)
  const pts = grille(x0, y0, x1, y1, 8)
  const a = svg.texte === null ? null : await pixelsSvg(page, svg.texte, pts)
  const b = await pixelsPng(page, pts)
  const e = ecartMoyen(a, b)
  j.cas(`${tag} · XT · une photo DÉFORMÉE à TRANSPARENCE sur un trait : SVG ≡ PNG (le trait vu à travers)`, '≤ 4/255', { ecart: +e.toFixed(2), points: pts.length }, svg.texte !== null && e <= 4)
}

/** R : la caméra TOURNÉE de 20° — « vue actuelle » écrit la rotation. */
async function phaseR(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'R')
  await poserPhoto(page, IMG_S, 'R.png', calque, placement(10, 1.4, 128, 96, 500, 400))
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.setAngle(20 * Math.PI / 180)
    c.dirty = true
  })
  await dodo(400)
  await frame(page, 8)
  let svg
  let a
  let b
  const pts = grille(500, 260, 780, 540, 9)
  try {
    svg = await svgDe(page)
    a = svg.texte === null ? null : await pixelsSvg(page, svg.texte, pts)
    b = await pixelsPng(page, pts)
  } finally {
    await page.evaluate(() => {
      const c = window.__encre.camera
      c.setAngle(0)
      c.dirty = true
    })
    await frame(page, 4)
  }
  const e = ecartMoyen(a, b)
  const nImages = svg.texte === null ? 0 : (svg.texte.match(/<image /g) ?? []).length
  j.cas(`${tag} · R · caméra TOURNÉE de 20° (« vue actuelle ») : SVG ≡ PNG sur la photo`, '1 photo · ≤ 4/255', { images: nImages, ecart: +e.toFixed(2) }, nImages === 1 && e <= 4)
}

/** F : ×10⁵ sur un bord net de photo — la matrice d'un `<use>` y serait fausse en float32. */
const IMG_F = png(256, 64, (x) => (x < 128 ? [30, 30, 30, 255] : [240, 240, 240, 255]), { alpha: false })
async function phaseF(j, page, tag, sab = null, zoom = 1e5) {
  const calque = await calqueSeul(page, sab ? 'F-cp' : `F${zoom}`)
  const X = sab ? 3000 : zoom === 1e5 ? 1000 : 2000
  // Filtre NET : au ×10⁵, un texel fait 10⁵ px — le lissage bilinéaire étalerait le
  // bord sur toute la vue ; le plus proche voisin le garde net, au px.
  await poserPhoto(page, IMG_F, sab ? 'F2.png' : `F${zoom}.png`, calque, [1, 0, X, 0, 1, 380, 0, 0, 1], 'image/png', 'net')
  // Le bord (texel 128) au centre de la vue, 10 px à gauche du centre.
  await vue(page, X + 128 + 10 / zoom, 412, zoom)
  await dodo(500)
  await frame(page, 8)
  if (sab) await sabotage(page, sab)
  let svg
  try {
    svg = await svgDe(page)
  } finally {
    if (sab) await sabotage(page, { svgSansBasculeF32: false })
  }
  const ligne = []
  for (let x = 600; x <= 680; x++) ligne.push([x, 400])
  const a = svg.texte === null ? null : await pixelsSvg(page, svg.texte, ligne)
  const b = await pixelsPng(page, ligne)
  const bord = (px) => {
    if (px === null) return null
    for (let i = 1; i < px.length; i++) if (px[i - 1][0] < 135 && px[i][0] >= 135) return 600 + i
    return null
  }
  const bs = bord(a)
  const bp = bord(b)
  const raster = svg.texte !== null && /<image id="d\d+"/.test(svg.texte)
  const ok = bs !== null && bp !== null && Math.abs(bs - bp) <= 1
  await vue(page, 500, 400, 1)
  await frame(page, 4)
  const z = zoom === 1e5 ? '×10⁵' : '×10⁷'
  if (sab) {
    j.cas(`CP · svgSansBasculeF32 : à ${z}, le bord du SVG au px de celui du PNG`, '≤ 1 px', { svg: bs, png: bp, raster }, ok, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · F · ${z} sur un bord net : la photo rastérisée (petite matrice), son bord au px de celui du PNG`, 'raster · ≤ 1 px', { svg: bs, png: bp, raster }, raster && ok)
}

/** T : un tracé PENDANT la préparation — aucun bloc lourd sous la pointe. */
async function phaseT(j, page, cdp, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? 'T-cp' : 'T')
  await poserPhoto(page, IMG_S, sab ? 'T2.png' : 'T.png', calque, [1.6, 0.3, 300, 0, 1.6, 260, 0, 0.0016, 1])
  await dodo(400)
  await frame(page, 6)
  await sabotage(page, { retardPreparation: 500, ...(sab ?? {}) })
  let r
  try {
    await page.evaluate(() => {
      const E = window.__encre
      window.__frames = { max: 0, actif: false, der: 0 }
      const f = window.__frames
      const tic = (t) => {
        if (f.actif && f.der > 0) f.max = Math.max(f.max, t - f.der)
        f.der = t
        if (f.actif || f.der === t) requestAnimationFrame(tic)
      }
      requestAnimationFrame(tic)
      window.__svgEnCours = E.svgTextePhotos ? E.svgTextePhotos('vue', true) : Promise.resolve({ refus: null, texte: E.svgTexte('vue', true) })
    })
    const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', modifiers: 0, force: 0.5 }
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: 200, y: 600 })
    const tDebut = await page.evaluate(() => { window.__frames.actif = true; return performance.now() })
    for (let i = 0; i < 80; i++) {
      await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: 200 + (i % 40) * 10, y: 600 + Math.floor(i / 40) * 30 })
      await dodo(25)
    }
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, force: 0, x: 590, y: 630 })
    const tFin = await page.evaluate(() => { window.__frames.actif = false; return performance.now() })
    r = await page.evaluate(async ([a, z]) => {
      const out = await window.__svgEnCours
      const blocs = window.__encre.svgSonde ? window.__encre.svgSonde().blocs.filter((b) => b.t1 >= a) : []
      const sous = blocs.filter((b) => b.t0 < z && b.t1 > a)
      return {
        ok: out.texte !== null, refus: out.refus, blocs: blocs.map((b) => `${b.quoi}@${Math.round(b.t0 - z)}ms`),
        sousLaPointe: sous.length, frameMax: Math.round(window.__frames.max),
      }
    }, [tDebut, tFin])
  } finally {
    await sabotage(page, { retardPreparation: 0, svgSansRepos: false })
  }
  const tenu = r.ok && r.blocs.length >= 2 && r.sousLaPointe === 0 && r.frameMax <= 50
  if (sab) {
    j.cas('CP · svgSansRepos : aucun bloc lourd pendant le tracé', '0 sous la pointe', r, tenu, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · T · 2 s de tracé pendant la préparation : rastérisation et écriture APRÈS le relâché (frame max relevée)`, '≥ 2 blocs · 0 sous la pointe · frame max ≤ 50 ms', r, tenu)
}

/** U : la même photo deux fois → une définition, deux `<use>`. */
async function phaseU(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'U')
  await poserPhoto(page, IMG_U, 'U.png', calque, [2, 0, 300, 0, 2, 300, 0, 0, 1])
  await poserPhoto(page, IMG_U, 'U.png', calque, [2, 0, 560, 0, 2, 380, 0, 0, 1])
  await dodo(300)
  const svg = await svgDe(page)
  const images = svg.texte === null ? 0 : (svg.texte.match(/<image /g) ?? []).length
  const uses = svg.texte === null ? 0 : (svg.texte.match(/<use /g) ?? []).length
  j.cas(`${tag} · U · la même photo posée deux fois : UNE définition, deux <use>`, '1 · 2', { images, uses }, images === 1 && uses === 2)
}

/** D : devis ≡ fichier, pour une JPEG, une PNG et une WebP. */
async function phaseD(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'D')
  await poserPhoto(page, IMG_D, 'D.png', calque, [1, 0, 300, 0, 1, 250, 0, 0, 1])
  await poserPhoto(page, IMG_O, 'D.jpg', calque, [8, 0, 560, 0, 8, 250, 0, 0, 1], 'image/jpeg')
  await dodo(300)
  const sansWebp = await page.evaluate(() => window.__encre.svgPlan('vue'))
  const svg0 = await svgDe(page)
  const ecrit0 = svg0.texte === null ? 0 : new TextEncoder().encode(svg0.texte).length
  const r0 = ecrit0 > 0 ? sansWebp.octets / ecrit0 : 0
  j.cas(`${tag} · D · devis ≡ fichier : une PNG et une JPEG — la taille annoncée tient la taille écrite à ±10 %`, '0,9 ≤ devis / fichier ≤ 1,1',
    { devis: Math.round(sansWebp.octets), fichier: ecrit0, rapport: +r0.toFixed(3), lecture: sansWebp.lecturesUi?.find((l) => /Photos/.test(l)) ?? null },
    r0 >= 0.9 && r0 <= 1.1 && (sansWebp.lecturesUi ?? []).some((l) => /Photos : 2/.test(l)))
  const webp = await page.evaluate(async () => {
    const cv = new OffscreenCanvas(300, 200)
    const g = cv.getContext('2d')
    const gr = g.createLinearGradient(0, 0, 300, 200)
    gr.addColorStop(0, '#c03030')
    gr.addColorStop(1, '#3060c0')
    g.fillStyle = gr
    g.fillRect(0, 0, 300, 200)
    const b = await cv.convertToBlob({ type: 'image/webp', quality: 0.9 })
    const a = new Uint8Array(await b.arrayBuffer())
    let s = ''
    for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000))
    return btoa(s)
  })
  await poserPhoto(page, Buffer.from(webp, 'base64'), 'D.webp', calque, [1, 0, 300, 0, 1, 470, 0, 0, 1], 'image/webp')
  await dodo(300)
  const plan = await page.evaluate(() => window.__encre.svgPlan('vue'))
  const svg = await svgDe(page)
  const ecrit = svg.texte === null ? 0 : new TextEncoder().encode(svg.texte).length
  const ecrivain = svg.devisEcrivain ?? 0
  const re = ecrit > 0 ? ecrivain / ecrit : 0
  j.cas(`${tag} · D · avec une WebP (transcodée) : le budget de l'ÉCRIVAIN lit la taille RÉELLE (±10 %) ; le panneau annonce une estimation`, '0,9 ≤ écrivain / fichier ≤ 1,1',
    { panneau: Math.round(plan.octets), ecrivain: Math.round(ecrivain), fichier: ecrit, rapport: +re.toFixed(3), lecture: plan.lecturesUi?.find((l) => /Photos/.test(l)) ?? null },
    re >= 0.9 && re <= 1.1 && (plan.lecturesUi ?? []).some((l) => /Photos : 3/.test(l)))
}

/** P : une photo insérée à ×10¹² (nœud 1, insertion T5) — absente, et dite. */
async function phaseP(j, page, tag) {
  await calqueSeul(page, 'P')
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.zoomAtDirect(640, 400, 1e12 / c.tzoom)
  })
  await frame(page, 4)
  const nd = await page.evaluate(() => window.__encre.camera.node)
  if ((await page.$('#act-image-fichier-entree')) === null) {
    j.nonJoue(`${tag} · P · photo profonde`, 'pas d\'insertion T5 dans ce build')
    return
  }
  await page.setInputFiles('#act-image-fichier-entree', [{ name: 'P.png', mimeType: 'image/png', buffer: IMG_U }])
  for (let k = 0; k < 60; k++) {
    if (await page.evaluate(() => window.__encre.strokes.some((s) => !s.deleted && s.forme === 'image' && (s.nd ?? 0) !== 0))) break
    await dodo(100)
  }
  await page.keyboard.press('Escape')
  await frame(page, 3)
  const plan = await page.evaluate(() => window.__encre.svgPlan('vue'))
  const svg = await svgDe(page)
  const images = svg.texte === null ? 0 : (svg.texte.match(/<image /g) ?? []).length
  const dit = (plan.avertissements ?? []).some((x) => /étage PROFOND/.test(x))
  j.cas(`${tag} · P · une photo d'un nœud profond (nœud ${nd}) : absente du SVG, et DITE au devis`, '0 image · dit', { images, dit }, images === 0 && dit)
}

/* ───────────────────────────── l'exécution ───────────────────────────── */

async function jouerSur(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page, cdp } = s
  const erreurs = []
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    await frame(page, 6)
    await phaseS(j, page, tag)
    await phaseO(j, page, tag)
    await phaseW(j, page, tag)
    await phaseX(j, page, tag)
    await phaseXT(j, page, tag)
    await phaseR(j, page, tag)
    await phaseF(j, page, tag)
    await phaseF(j, page, tag, null, 1e7)
    await phaseT(j, page, cdp, tag)
    await phaseU(j, page, tag)
    await phaseD(j, page, tag)
    if (!temoin) {
      await phaseO(j, page, tag, { svgSansOrientation: true })
      await phaseO(j, page, tag, { svgSansPatchExif: true })
      await phaseX(j, page, tag, { distortAffine: true })
      // Chrome compose la matrice d'un `<use>` plus finement que float32 : à ×10⁵ le
      // défaut n'y fait qu'un px (mesuré) — la contre-preuve se joue à ×10⁷, où il
      // devient visible même chez lui (les lecteurs float32, eux, le montrent dès ×10⁵).
      await phaseF(j, page, tag, { svgSansBasculeF32: true }, 1e7)
      await phaseT(j, page, cdp, tag, { svgSansRepos: true })
    }
    await phaseP(j, page, tag)
    j.cas(`${tag} · console sans erreur`, '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

await jouer('banc:image-export-vectoriel — les photos dans le SVG (T7b-1)', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', false)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-export-vectoriel — TÉMOIN (doit être ROUGE)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', true)
  })
}
void COULEURS
