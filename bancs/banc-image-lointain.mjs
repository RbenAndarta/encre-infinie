/**
 * BANC DE L'IMAGE DANS LE CHAMP LOINTAIN (calque-image, tranche T4 ;
 * `docs/calque-image/spec.md` § 4.3, § 4.4, § 9 T4).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Avant T4, quand le champ lointain couvre la vue (vue dense, `stack.chunksCaches`),
 * la maille de l'image était RETIRÉE et la cuisson des tuiles ignorait les images :
 * la photo DISPARAISSAIT en vue dense — la première chose que Reda verrait en
 * dézoomant sur une peinture.
 *
 * ═══════════════════ CE QU'IL MESURE (headless, Chrome caché) ═══════════════════
 *
 * Une PEINTURE DENSE (le document d'A30/A31 : `PEINTURE_N` = 24 000 gros traits de
 * couleurs toutes distinctes, sur 4 calques, posés par `dessin.chemins`), et, au-
 * dessus, trois zones à photo synthétique, chacune sur un aplat de couleur CONNUE :
 *  A — une photo OPAQUE 1 024 × 768 (dégradés + un plateau central uni), et une
 *      bande de GOMME pixel (vrai geste) dans son calque, plus récente qu'elle ;
 *  B — une photo à TRANSPARENCE (disque opaque, anneau à α 96/255, dehors vide)
 *      dans la BASE d'un écrêtage, un trait orange dans l'écrêté au-dessus ;
 *  C — une photo opaque dans un calque sous ALPHA LOCK, un trait verrouillé
 *      (vrai geste) qui la déborde.
 * Phases :
 *  1. PREMIÈRE VUE : les photos posées caméra AILLEURS (aucun niveau), puis ×1 sur
 *     la peinture (vue dense) — chaque frame suivie (moniteur après le rendu) :
 *     plateau de A visible à la fin, la couverture ne RETOMBE jamais une fois
 *     acquise (recuisson douce, pas de trou), au moins une recuisson douce faite,
 *     aucune image écrite plus petite que son niveau résident, puis 2 s immobiles
 *     = 0 cuisson, 0 décodage, 0 image écrite (leçon n°33).
 *  2. LOIN = PRÈS : chaque point de mesure à ×1 (tuiles) et à ×8 (chunks et
 *     maille), au même point MONDE (mode d'un carré de 6 px) : plateau de A, sous
 *     la gomme (l'aplat sous la photo, pas la photo), disque de B sous l'orange,
 *     B hors image et B transparent (l'aplat, pas d'orange), disque de B hors du
 *     trait (la photo), C sous le trait verrouillé (sa couleur, lue au document),
 *     hors de la photo (l'aplat), C hors du trait (la photo).
 *  3. LA BASCULE chunks → tuiles, MÊME caméra : tuiles vidées caméra ailleurs,
 *     retour à ×1, frames PILOTÉES (`ticker.update`) jusqu'à la couverture ; la
 *     dernière frame proche et la première frame en tuiles, comparées sur toute
 *     la photo A (hors liseré de 3 px et hors de la bande de gomme) : écart moyen
 *     ≤ 2/255 (leçon n°14).
 *  4. LE DÉZOOM ×1 → ×10⁻³ : un cran de ×0,88 par frame, le plateau de A au centre
 *     de l'écran lu à CHAQUE frame tant qu'il fait ≥ 6 px : aucune frame où il
 *     manque (planche-contact au pixel, leçon n°32) ; puis 2 s immobiles = 0
 *     cuisson, 0 décodage.
 *  5. LA VIGNETTE du calque d'une photo posée en vue dense, puis en vue claire —
 *     sa part non vide. En vue claire : A91, le cadre lit les bornes des images
 *     (contre-preuve `vignetteSansImages`). En vue dense : DETTE NOMMÉE (rouge
 *     connu) — toute vignette est figée en champ lointain (`updateThumbs`).
 *  6. CONTRE-PREUVES (`__encre.imageSabotage`, build testé seulement) :
 *     `tuileSansImage` (le plateau manque en tuile), `tuileSansMarque` (écrêté et
 *     Alpha Lock faux en tuile), `tuileSansProfondeur` (la gomme ne mord plus la
 *     photo en tuile), `tuileSansRecuisson` (une photo neuve reste absente de la
 *     tuile), `tuileRecuissonDure` (la couverture retombe à l'arrivée d'un niveau).
 *
 * Témoin : `ENCRE_URL_TEMOIN` (c95eeff, sans T4) — phases 1 à 4 y sont jouées et
 * doivent y être ROUGES (la photo disparaît en vue dense).
 *
 * A100 : aucune « boucle de rétroaction » GL de toute la séance (console, tout type —
 * Chrome les écrit en avertissement) ; `LOINTAIN_FREIN=6` freine le CPU (CDP) dès le
 * document posé : la charge sous laquelle la vue proche restait papier.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] [PEINTURE_N=24000]
 *         [LOINTAIN_QUERY='?seed=1&legacy=1'] [LOINTAIN_FREIN=6] node bancs/banc-image-lointain.mjs
 */
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const FREIN = Number(process.env.LOINTAIN_FREIN ?? 0)
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-lointain — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const N = Number(process.env.PEINTURE_N ?? 24000)
/** `LOINTAIN_QUERY='?seed=1&legacy=1'` : le moteur de secours (meshes individuels). */
const QUERY = process.env.LOINTAIN_QUERY ?? '?seed=1'
const LEGACY = /[?&]legacy=1\b/.test(QUERY)
const W = 1280
const H = 800
const LOT = 64
const CADRE = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
/** Tuile et chunks DOIVENT coïncider sur un aplat ou un plateau uni. */
const TOL = 3

const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const b64 = (buf) => buf.toString('base64')
const ecartMax = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
const txt = (c) => `(${c.join(',')})`
const rgbDe = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/* ───────────────────── les photos, ANNONCÉES avant toute mesure ───────────────────── */

/** Plateau uni de A (texels [341, 683[ × [256, 512[), loin des aplats et de la peinture. */
const PLATEAU = [200, 90, 40]
/** A : 1 024 × 768 opaque — dégradés lisses, plateau central uni. */
const texelA = (x, y) => (x >= 341 && x < 683 && y >= 256 && y < 512
  ? PLATEAU
  : [Math.round(40 + (160 * x) / 1023), Math.round(60 + (150 * y) / 767), Math.round(150 + 70 * Math.sin(x / 80) * Math.cos(y / 60))])
const IMG_A = png(1024, 768, (x, y) => [...texelA(x, y), 255], { alpha: false })
/** B : 512² à transparence — disque opaque cyan (r < 200), anneau α 96 (r < 226), vide dehors. */
const CYAN = [60, 200, 220]
const IMG_B = png(512, 512, (x, y) => {
  const r = Math.hypot(x + 0.5 - 256, y + 0.5 - 256)
  return r < 200 ? [...CYAN, 255] : r < 226 ? [...CYAN, 96] : [0, 0, 0, 0]
})
/** C : 512² opaque, violet uni. */
const VIOLET = [150, 60, 160]
const IMG_C = png(512, 512, () => [...VIOLET, 255], { alpha: false })
/** D : 1 024 × 1 024 opaque, posée APRÈS la peinture (aucun niveau à la première vue). */
const IMG_D = png(1024, 1024, (x, y) => (x >= 341 && x < 683 && y >= 341 && y < 683 ? [...PLATEAU, 255] : [90, Math.round(80 + x / 8), Math.round(200 - y / 8), 255]), { alpha: false })
const RECT_D = { x0: 640, y0: 470 }
/** Le centre du plateau de D (monde). */
const PLATEAU_D = [790, 620]
/** Photos NEUVES des contre-preuves : une empreinte chacune (k), un plateau uni. */
const imgNeuve = (k) => png(256, 256, (x, y) => (x > 64 && x < 192 && y > 64 && y < 192 ? [...PLATEAU, 255] : [20 + k, 160, 90, 255]), { alpha: false })

const C = { bleu: '#3d7fd9', vert: '#3daa55', rouge: '#d94f3d', orange: '#e8892b' }
/** Un aplat = un trait droit épais (Stylo technique, opaque). */
const aplat = (x0, x1, y, taille, couleur) => ({ d: `M ${x0} ${y} L ${x1} ${y}`, brosse: 'tech', taille, couleur, opacite: 1 })
/** Plusieurs aplats empilés qui couvrent [x0, x1] × [y0, y1] (bouts ronds au-delà). */
const pave = (x0, x1, y0, y1, couleur) => {
  const out = []
  for (let y = y0 + 20; y <= y1 - 10; y += 40) out.push(aplat(x0 + 30, x1 - 30, y, 60, couleur))
  return out
}

/** Points de mesure MONDE — dans l'ordre de la phase 2. */
const POINTS = {
  plateauA: [250, 212], // centre du plateau : texels (512, 384) → (100 + 512·S, 100 + 384·S)
  bandeA: [200, 290], // sous la bande de gomme (y 290, x 130..260) — l'aplat bleu
  disqueOrangeB: [700, 250], // disque de B sous le trait orange de l'écrêté
  horsImageB: [540, 250], // trait orange HORS de l'image B : l'aplat vert
  transparentB: [560, 250], // trait orange dans le rectangle de B, hors de l'anneau : vert
  disqueB: [700, 170], // disque de B hors du trait : cyan
  verrouC: [200, 650], // trait verrouillé sur la photo C : sa couleur
  horsC: [75, 650], // trait verrouillé hors de C : l'aplat rouge
  violetC: [200, 600], // C hors du trait : violet
}
const ATTENDU = {
  plateauA: PLATEAU, bandeA: rgbDe(C.bleu), disqueOrangeB: rgbDe(C.orange), horsImageB: rgbDe(C.vert),
  transparentB: rgbDe(C.vert), disqueB: CYAN, verrouC: null, horsC: rgbDe(C.rouge), violetC: VIOLET,
}
/** Photo A : texel → monde. */
const SA = 300 / 1024
const RECT_A = { x0: 100, y0: 100, x1: 100 + 1024 * SA, y1: 100 + 768 * SA }
/** La bande de gomme dans A, et son emprise à exclure de la bascule (rayon 15 + marge). */
const BANDE = { x0: 130, x1: 260, y: 290, r: 15 }

/* ───────────────────────────── outillage ───────────────────────────── */

const appeler = (page, nom, entree, ms = 30000) =>
  page.evaluate(
    ([n, e, t]) =>
      Promise.race([
        window.encre.appeler(n, e),
        new Promise((r) => setTimeout(() => r({ ok: false, erreur: { code: 'delai', message: `${n} : > ${t} ms` } }), t)),
      ]),
    [nom, entree, ms],
  )
async function exiger(page, nom, entree) {
  const r = await appeler(page, nom, entree)
  if (!r.ok) throw new Error(`${nom} : ${JSON.stringify(r.erreur)}`)
  return r.sortie
}
const importer = (page, buf, nom) => page.evaluate(([b, n]) => window.__encre.images.importer(b, n, 'image/png'), [b64(buf), nom])
async function poserPhoto(page, buf, nom, calque, x0, y0, largeur) {
  const r = await importer(page, buf, nom)
  if (!r.ok) throw new Error('import refusé : ' + r.raison)
  const w = r.w ?? r.fiche?.w
  const s = largeur / (w ?? 512)
  const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: r.img, m: [s, 0, x0, 0, s, y0, 0, 0, 1], calque })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  return p.id
}
const pose = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])
const ecran = (page, wx, wy) =>
  page.evaluate(([x, y]) => {
    const c = window.__encre.camera
    return [c.worldToScreenX(x, y), c.worldToScreenY(x, y)]
  }, [wx, wy])

/** Pixels d'une zone ÉCRAN, par capture (ce que voit l'utilisateur). */
async function pixels(page, clip) {
  const buf = await page.screenshot({ type: 'png', clip })
  return page.evaluate(async (b) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    return Array.from(ctx.getImageData(0, 0, cv.width, cv.height).data)
  }, buf.toString('base64'))
}
function mode(px) {
  const n = new Map()
  for (let i = 0; i < px.length; i += 4) {
    const k = `${px[i]},${px[i + 1]},${px[i + 2]}`
    n.set(k, (n.get(k) ?? 0) + 1)
  }
  let best = ''
  let m = -1
  for (const [k, v] of n) if (v > m) { m = v; best = k }
  return best.split(',').map(Number)
}
async function couleurEn(page, wx, wy) {
  const [sx, sy] = await ecran(page, wx, wy)
  return mode(await pixels(page, { x: Math.round(sx) - 3, y: Math.round(sy) - 3, width: 6, height: 6 }))
}

/** Attend (ms RÉELLES) la couverture complète du champ lointain, fondus finis. */
async function attendreCouverture(page, ms = 30000) {
  const fin = Date.now() + ms
  while (Date.now() < fin) {
    const ok = await page.evaluate(() => window.__encre.stack.chunksCaches && window.__encre.tiles.coverageComplete)
    if (ok) {
      await dodo(300)
      await frame(page, 4)
      return true
    }
    await dodo(100)
  }
  return false
}

/** Compteurs de convergence : cuissons, images écrites, décodages, recuissons douces. */
const compteurs = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const r = E.imagesRendu().residence
    return {
      cuissons: E.tiles.cuissons,
      imagesCuites: E.tiles.imagesCuites ?? null,
      rafraichissements: E.tiles.rafraichissements ?? null,
      decodages: r?.decodages ?? 0,
      bandes: r?.bandes ?? 0,
      bascules: r?.bascules ?? 0,
    }
  })

/**
 * LE MONITEUR (dans la page) : `ticker.update` enveloppé — après le rendu de la
 * frame, la couverture, les cuissons et la couleur des points ÉCRAN demandés
 * (lus au tampon GL, pas à une capture : la frame même).
 */
async function moniteur(page) {
  await page.evaluate(() => {
    const E = window.__encre
    const gl = E.gl
    const tk = E.app.ticker
    const maj = tk.update.bind(tk)
    const px = new Uint8Array(4)
    const m = { actif: false, points: [], frames: [] }
    window.__mon = m
    tk.update = (t) => {
      maj(t)
      if (!m.actif) return
      const H = gl.drawingBufferHeight
      const k = gl.drawingBufferWidth / E.app.renderer.screen.width
      const pts = []
      for (const [x, y] of m.points) {
        gl.readPixels(Math.round(x * k), H - 1 - Math.round(y * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
        pts.push([px[0], px[1], px[2]])
      }
      if (m.frames.length < 6000) {
        m.frames.push({ couvert: E.stack.chunksCaches, couv: E.tiles.coverageComplete, cuissons: E.tiles.cuissons, zoom: E.camera.zoom, pts })
      }
    }
  })
}

/**
 * LA PREMIÈRE COUVERTURE SANS RÉPONSE DU DÉCODEUR : frames PILOTÉES d'affilée, sans
 * rendre la main à la boucle d'événements — les décodages demandés (Worker) ne
 * peuvent pas répondre avant que les tuiles ne couvrent. C'est le cas que T4 doit
 * tenir sans trou : une tuile cuite AVANT l'arrivée du niveau d'une image, puis
 * recuite à son arrivée. Rend la couleur lue au tampon GL, à la frame couverte,
 * aux points ÉCRAN demandés. L'horloge du ticker est rendue au présent (sinon
 * Pixi ne rend plus rien tant que le temps réel n'a pas rattrapé le simulé).
 * `tuiles` (points MONDE, facultatif — dette de la garde T7a, passe 5) : les frames
 * pilotées continuent tant que chacun n'est pas sous une tuile VISIBLE — la tuile
 * de la photo est alors cuite AVANT toute réponse du décodeur, et la contre-preuve
 * `tuileSansRecuisson` lit toujours CETTE tuile (plus d'« inconcluant »).
 */
const couvrirSansReponse = (page, points, max = 4000, tuiles = []) =>
  page.evaluate(([pts, mx, vue, tu]) => {
    const E = window.__encre
    const app = E.app
    const gl = E.gl
    app.ticker.stop()
    // La pose dans la MÊME tâche : aucune frame du ticker entre elle et la boucle.
    E.teleporter(0, vue[0], vue[1], vue[2])
    let t = performance.now()
    let i = 0
    const px = new Uint8Array(4)
    const lus = []
    const sousTuile = ([x, y]) => {
      for (const tl of E.tiles.tiles.values()) {
        const w = 512 / 2 ** tl.level
        if (tl.sprite.visible && Math.floor(x / w) === tl.tx && Math.floor(y / w) === tl.ty) return true
      }
      return false
    }
    try {
      for (; i < mx && !(E.stack.chunksCaches && tu.every(sousTuile)); i++) {
        t += 1000 / 60
        app.ticker.update(t)
      }
      const H = gl.drawingBufferHeight
      const k = gl.drawingBufferWidth / app.renderer.screen.width
      for (const [x, y] of pts) {
        gl.readPixels(Math.round(x * k), H - 1 - Math.round(y * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
        lus.push([px[0], px[1], px[2]])
      }
    } finally {
      app.ticker.lastTime = performance.now()
      app.ticker.start()
    }
    return { frames: i, couvert: E.stack.chunksCaches, tuiles: tu.every(sousTuile), lus }
  }, [points, max, VUE, tuiles])

/** Monde → écran pour la vue `VUE` (×1 centrée en (500, 400), fenêtre 1 280 × 800). */
const ecranVue = ([x, y]) => [640 + (x - 500), 400 + (y - 400)]

/* ───────────────────────────── la scène ───────────────────────────── */

async function scene(page, cdp) {
  // Les 4 calques de peinture d'abord (en BAS), vides : la peinture vient en dernier.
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
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.dessousA, chemins: pave(80, 420, 80, 345, C.bleu) })
  ids.photoA = await calque('Photo A')
  ids.dessousB = await calque('Dessous B')
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.dessousB, chemins: pave(500, 900, 80, 420, C.vert) })
  ids.baseB = await calque('Base photo B')
  ids.ecreteB = await calque('Écrêté B')
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.ecreteB, chemins: [aplat(520, 880, 250, 40, C.orange)] })
  ids.dessousC = await calque('Dessous C')
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.dessousC, chemins: pave(30, 370, 530, 770, C.rouge) })
  ids.photoC = await calque('Photo C')
  // Les photos, caméra AILLEURS : aucun niveau demandé avant la première vue.
  const photos = {
    A: await poserPhoto(page, IMG_A, 'A.png', ids.photoA, RECT_A.x0, RECT_A.y0, 300),
    B: await poserPhoto(page, IMG_B, 'B.png', ids.baseB, 550, 100, 300),
    C: await poserPhoto(page, IMG_C, 'C.png', ids.photoC, 100, 550, 200),
  }
  await page.evaluate((id) => window.__encre.layerHooks.onClip(id), ids.ecreteB)

  // ─── LES GESTES (gomme, Alpha Lock), à ×3, vue claire, AVANT la peinture ───
  const tracer = async (pts) => {
    const gene = await obstacle(page, pts)
    if (gene !== null) throw new Error(`geste masqué : ${gene}`)
    await geste(cdp, pts)
    await frame(page, 3)
  }
  const segMonde = async (wx0, wx1, wy, n = 40) => {
    const [a, y] = await ecran(page, wx0, wy)
    const [b] = await ecran(page, wx1, wy)
    return segment(a, y, b, y, n, 0.6)
  }
  await pose(page, 200, 300, 1)
  await frame(page, 4)
  await choisirOutil(page, 'gomme')
  const modeGomme = await page.evaluate(() => window.__encre.tools.eraserMode)
  await reglerTaille(page, 2 * BANDE.r)
  await exiger(page, 'calques.modifier', { id: ids.photoA, actif: true })
  await tracer(await segMonde(BANDE.x0, BANDE.x1, BANDE.y))
  await pose(page, 200, 650, 1)
  await frame(page, 4)
  await page.evaluate((id) => window.__encre.layerHooks.onAlphaLock(id), ids.photoC)
  await exiger(page, 'calques.modifier', { id: ids.photoC, actif: true })
  await choisirOutil(page, 'technique')
  await reglerTaille(page, 30)
  // La couleur du trait verrouillé : celle de l'outil (aucune façade ne la pose) —
  // relue sur le DOCUMENT et prise pour attendu (leçon n°48).
  await tracer(await segMonde(50, 350, 650))

  // ─── LA PEINTURE, caméra ailleurs ───
  await pose(page, 5e5, 5e5, 1)
  const doc = peindre(N, 2029)
  for (let k = 0; k < 4; k++) {
    const part = doc.filter((_, i) => i % 4 === k)
    for (let i = 0; i < part.length; i += LOT) {
      await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: peinture[k], chemins: part.slice(i, i + LOT) })
    }
  }
  // D : une photo NEUVE posée APRÈS la peinture, caméra ailleurs — aucun niveau
  // avant la première vue dense (la vignette, puis le niveau haut, arriveront
  // PENDANT que les tuiles la couvrent : la recuisson douce).
  ids.photoD = await calque('Photo D')
  photos.D = await poserPhoto(page, IMG_D, 'D.png', ids.photoD, RECT_D.x0, RECT_D.y0, 300)
  const lu = await page.evaluate(([idsJ, ph]) => {
    const E = window.__encre
    const I = JSON.parse(idsJ)
    const v = E.strokes.filter((s) => !s.deleted)
    const bandes = v.filter((s) => s.erase && s.layerId === I.photoA)
    const verrous = v.filter((s) => !s.erase && s.alphaLocked && s.layerId === I.photoC)
    const img = (id) => E.image(id)
    return {
      traits: v.length,
      images: E.imagesRendu().vivantes,
      niveauD: E.imagesRendu().residence?.niveaux.find((n) => n.img === E.image(ph.D).img)?.cote ?? 0,
      bandes: bandes.map((s) => ({ order: s.order, wx0: Math.round(s.wx0), wx1: Math.round(s.wx1) })),
      ordreA: img(ph.A).order,
      verrous: verrous.map((s) => ({ color: s.color, wx0: Math.round(s.wx0), wx1: Math.round(s.wx1) })),
      ecrete: E.stack.isClipped(I.ecreteB),
      base: E.stack.clipBaseRec(I.ecreteB)?.id ?? null,
    }
  }, [JSON.stringify(ids), photos])
  return { ids, photos, peinture, lu, modeGomme }
}

/** La peinture d'A30/A31 (`banc-peinture-dense.mjs`), au caractère près. */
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

/* ───────────────────────────── les phases ───────────────────────────── */

/** La référence PROCHE : à ×8, la vue (160 × 100 unités) porte ~400 des 24 000
 * traits, sous le seuil de la vue dense (3 500) — chunks et maille. */
const ZOOM_PRES = 8

/** Centre de l'écran sur le monde (500, 400) à ×1 : la grille des tuiles tombe sur les px. */
const VUE = [500, 400, 1]

async function phasePremiereVue(j, page, tag, photos) {
  const avant = await compteurs(page)
  const [px, py] = POINTS.plateauA
  await page.evaluate(([x, y]) => {
    const m = window.__mon
    m.frames = []
    m.points = [[640 + (x - 500), 400 + (y - 400)]]
    m.actif = true
  }, [px, py])
  await page.evaluate((d) => window.__mon.points.push(d), ecranVue(PLATEAU_D))
  const c0 = await couvrirSansReponse(page, [ecranVue(PLATEAU_D)])
  j.cas(`${tag} · 1 · prémisse : première couverture AVANT toute réponse du décodeur — la photo D n'y est pas encore`,
    'couvert, D absente (le cas de la recuisson)', `${c0.frames} frames · couvert ${c0.couvert} · D ${txt(c0.lus[0])}`,
    c0.couvert && ecartMax(c0.lus[0], PLATEAU) > 20)
  // Convergence : couverture, puis plus aucune cuisson ni décodage pendant 1,5 s.
  const fin = Date.now() + 45000
  let stable = 0
  let prec = await compteurs(page)
  while (Date.now() < fin && stable < 1500) {
    await dodo(250)
    const c = await compteurs(page)
    const couvert = await page.evaluate(() => window.__encre.stack.chunksCaches)
    stable = couvert && c.cuissons === prec.cuissons && c.decodages === prec.decodages && c.bascules === prec.bascules ? stable + 250 : 0
    prec = c
  }
  const film = await page.evaluate(() => {
    const m = window.__mon
    m.actif = false
    return m.frames.map((f) => ({ couvert: f.couvert, c: f.pts[0], d: f.pts[1] }))
  })
  const premiere = film.findIndex((f) => f.couvert)
  // La photo D, absente de la première couverture : combien de frames (pilotées
  // comprises) avant qu'elle n'apparaisse dans la tuile (garde T4, 2 : recuite en
  // PRIORITÉ, comme une tuile manquante).
  const apparitionD = film.findIndex((f) => f.d !== undefined && ecartMax(f.d, PLATEAU) <= TOL)
  let retombees = 0
  for (let i = premiere + 1; premiere >= 0 && i < film.length; i++) if (film[i - 1].couvert && !film[i].couvert) retombees++
  const fin1 = await compteurs(page)
  const plateau = await couleurEn(page, px, py)
  const plateauD = await couleurEn(page, ...PLATEAU_D)
  j.cas(`${tag} · 1 · la photo D, SANS niveau à la première vue, est dans la vue dense à la convergence`, `≈ ${txt(PLATEAU)} ± ${TOL}`, txt(plateauD), ecartMax(plateauD, PLATEAU) <= TOL)
  j.cas(`${tag} · 1 · D apparaît dans la tuile (frame du film, première couverture à la frame ${c0.frames})`, 'apparue',
    `frame ${apparitionD} / ${film.length}`, apparitionD >= 0)
  j.cas(`${tag} · 1 · vue dense couverte après la première vue`, 'chunks cachés (tuiles seules)', `première frame couverte ${premiere} / ${film.length}`, premiere >= 0)
  j.cas(`${tag} · 1 · la PHOTO est dans la vue dense (plateau de A, ×1)`, `≈ ${txt(PLATEAU)} ± ${TOL}`, txt(plateau), ecartMax(plateau, PLATEAU) <= TOL)
  j.cas(`${tag} · 1 · la couverture ne RETOMBE jamais une fois acquise (arrivées des niveaux comprises)`, '0 retombée',
    `${retombees} retombée(s) · ${fin1.rafraichissements === null ? 'témoin' : `${fin1.rafraichissements - avant.rafraichissements} recuisson(s) douce(s)`} · ${fin1.bascules - avant.bascules} bascule(s) de niveau`, retombees === 0)
  if (fin1.rafraichissements !== null) {
    j.cas(`${tag} · 1 · l'arrivée d'un niveau a fait recuire en place`, '≥ 1 recuisson douce', fin1.rafraichissements - avant.rafraichissements,
      fin1.rafraichissements - avant.rafraichissements >= 1)
    const sous = await page.evaluate(() => {
      const E = window.__encre
      const res = E.imagesRendu().residence
      const cote = new Map()
      for (const n of res?.niveaux ?? []) cote.set(n.img, n.cote)
      const out = []
      for (const [id, c] of E.tiles.imagesEnSousDensite ?? []) {
        const im = E.image(id)
        if (im !== null && !im.deleted && c < (cote.get(im.img) ?? 0)) out.push({ id, ecrit: c, resident: cote.get(im.img) })
      }
      return out
    })
    j.cas(`${tag} · 1 · aucune image écrite en tuile plus petite que son niveau résident`, '[]', JSON.stringify(sous), sous.length === 0)
  }
  // 2 s IMMOBILES : rien ne se ré-arme (n°33).
  const a = await compteurs(page)
  await dodo(2000)
  const b = await compteurs(page)
  j.cas(`${tag} · 1 · 2 s immobiles en vue dense : 0 cuisson, 0 décodage, 0 image écrite`, '0 · 0 · 0',
    `${b.cuissons - a.cuissons} · ${b.decodages - a.decodages} · ${b.imagesCuites === null ? '—' : b.imagesCuites - a.imagesCuites}`,
    b.cuissons === a.cuissons && b.decodages === a.decodages && b.imagesCuites === a.imagesCuites)
  void photos
}

async function phaseLoinPres(j, page, tag) {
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
  const far3 = await page.evaluate(() => window.__encre.stack.chunksCaches)
  j.cas(`${tag} · 2 · prémisse : ×${ZOOM_PRES} n'est PAS en tuiles (la référence proche)`, 'chunks', far3 ? 'tuiles' : 'chunks', !far3)
  for (const k of Object.keys(POINTS)) {
    // `?legacy=1` n'a pas de gomme pixel DE PRÈS (aucune profondeur, bande inerte —
    // la limite que `banc:tuiles-calques` déclare déjà) : la référence proche
    // n'existe pas sous la bande. La tuile y est mesurée contre l'attendu.
    if (LEGACY && k === 'bandeA') {
      j.nonJoue(`${tag} · 2 · ${k} : PRÈS (legacy)`, 'gomme pixel inerte de près sous ?legacy=1')
      j.cas(`${tag} · 2 · ${k} : LOIN (tuile ×1) = attendu (legacy)`, txt(ATTENDU[k]), txt(loin[k]), ecartMax(loin[k], ATTENDU[k]) <= TOL)
      continue
    }
    j.cas(`${tag} · 2 · ${k} : PRÈS = attendu`, txt(ATTENDU[k]), txt(pres[k]), ecartMax(pres[k], ATTENDU[k]) <= TOL)
    j.cas(`${tag} · 2 · ${k} : LOIN (tuile ×1) = PRÈS`, txt(pres[k]), txt(loin[k]), ecartMax(loin[k], pres[k]) <= TOL)
  }
  await pose(page, ...VUE)
  await attendreCouverture(page)
  return loin
}

/** La photo A à l'écran (px CSS, vue ×1 de `VUE`), hors liseré de 3 px. */
const rectEcranA = () => ({
  x0: Math.ceil(640 + RECT_A.x0 - 500) + 3, y0: Math.ceil(400 + RECT_A.y0 - 400) + 3,
  x1: Math.floor(640 + RECT_A.x1 - 500) - 3, y1: Math.floor(400 + RECT_A.y1 - 400) - 3,
})

async function phaseBascule(j, page, tag) {
  await pose(page, 5e5, 5e5, 1)
  await frame(page, 4)
  await page.evaluate(() => window.__encre.tiles.clear())
  await pose(page, ...VUE)
  const R = rectEcranA()
  const B = { x0: 640 + BANDE.x0 - 500 - BANDE.r - 4, x1: 640 + BANDE.x1 - 500 + BANDE.r + 4, y0: 400 + BANDE.y - 400 - BANDE.r - 4, y1: 400 + BANDE.y - 400 + BANDE.r + 4 }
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
        // Le Worker de décodage répond en macrotâches.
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
    let papierAvant = 0
    const bg = /^#?([0-9a-f]{6})$/i.exec(E.layers.background.color)
    const v = parseInt(bg[1], 16)
    const P = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
    for (let yy = 0; yy < H2; yy++) {
      for (let xx = 0; xx < W2; xx++) {
        const cx = R.x0 + xx / k
        const cy = R.y1 - (yy + 1) / k // lignes GL : de bas en haut
        if (cx >= B.x0 && cx <= B.x1 && cy >= B.y0 && cy <= B.y1) continue
        const o = (yy * W2 + xx) * 4
        let d = 0
        for (let c = 0; c < 3; c++) {
          const e = Math.abs(avant[o + c] - apres[o + c])
          d += e
          if (e > pire) pire = e
        }
        if (Math.abs(avant[o] - P[0]) <= 2 && Math.abs(avant[o + 1] - P[1]) <= 2 && Math.abs(avant[o + 2] - P[2]) <= 2) papierAvant++
        somme += d / 3
        n++
      }
    }
    return { frames, n, moyenne: somme / n, pire, papierAvant }
  }, [R, B])
  if (r.n === undefined) {
    j.cas(`${tag} · 3 · bascule chunks → tuiles captée`, 'une frame avant, une après', JSON.stringify(r), false)
    return
  }
  j.cas(`${tag} · 3 · prémisse : avant la bascule, la photo est rendue de près (pas du papier)`, '< 1 % de papier', `${r.papierAvant} / ${r.n} px`, r.papierAvant < r.n / 100)
  j.cas(`${tag} · 3 · bascule chunks → tuiles sur la photo A, même caméra (n°14)`, 'écart moyen ≤ 2/255',
    `moyenne ${r.moyenne.toFixed(2)} · pire ${r.pire} · ${r.n} px · bascule à la frame ${r.frames}`, r.moyenne <= 2)
  await attendreCouverture(page)
}

async function phaseDezoom(j, page, tag) {
  const [px, py] = POINTS.plateauA
  await pose(page, px, py, 1)
  await attendreCouverture(page)
  const r = await page.evaluate(async ([P]) => {
    const E = window.__encre
    const m = window.__mon
    m.frames = []
    m.points = [[640, 400]]
    m.actif = true
    const cam = E.camera
    // Le plateau fait 100 unités de monde de côté (texels 341..683 × S).
    const pas = []
    const raf = () => new Promise((r) => requestAnimationFrame(() => r()))
    for (let i = 0; cam.zoom > 1e-3 && i < 200; i++) {
      cam.zoomAtDirect(640, 400, 0.88)
      await raf()
      pas.push(cam.zoom)
      // Un PALIER tous les 6 crans : la vue s'arrête, les tuiles la couvrent —
      // la bascule vers les tuiles, et le départ suivant, sont dans le film.
      if (i % 6 === 5) for (let k = 0; k < 120 && !E.stack.chunksCaches; k++) await raf()
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
    m.actif = false
    return { frames: m.frames.map((f) => ({ z: f.zoom, c: f.pts[0], couvert: f.couvert })), pas: pas.length, zoom: cam.zoom, P }
  }, [PLATEAU])
  let lues = 0
  const mauvaises = []
  for (const f of r.frames) {
    if (100 * f.z < 6) continue
    lues++
    if (ecartMax(f.c, PLATEAU) > 12) mauvaises.push({ z: +f.z.toPrecision(3), c: txt(f.c), couvert: f.couvert })
  }
  const couvertes = r.frames.filter((f) => f.couvert && 100 * f.z >= 6).length
  j.cas(`${tag} · 4 · dézoom ×1 → ×10⁻³ : le plateau de A présent à CHAQUE frame où il fait ≥ 6 px (aucun trou, aucun flash)`,
    '0 frame mauvaise', `${mauvaises.length} / ${lues} lues (${couvertes} en tuiles) · ${r.pas} crans → ×${r.zoom.toExponential(1)}${mauvaises.length ? ' · ' + JSON.stringify(mauvaises.slice(0, 4)) : ''}`,
    lues >= 20 && couvertes >= 5 && mauvaises.length === 0)
  await dodo(1500)
  const a = await compteurs(page)
  await dodo(2000)
  const b = await compteurs(page)
  j.cas(`${tag} · 4 · 2 s immobiles à ×10⁻³ : 0 cuisson, 0 décodage`, '0 · 0', `${b.cuissons - a.cuissons} · ${b.decodages - a.decodages}`,
    b.cuissons === a.cuissons && b.decodages === a.decodages)
}

/** Lit la vignette jusqu'à ce qu'elle montre du contenu, au plus `ms` RÉELLES. */
async function attendreVignette(lire, ms = 15000) {
  const fin = Date.now() + ms
  let v = await lire()
  while (Date.now() < fin && !(v.part !== null && v.part >= 0.1)) {
    await dodo(300)
    v = await lire()
  }
  return { ...v, attenteMs: ms - Math.max(0, fin - Date.now()) }
}

async function phaseVignette(j, page, tag) {
  await pose(page, ...VUE)
  await attendreCouverture(page)
  const id = (await exiger(page, 'calques.creer', { nom: 'Photo vignette' })).id
  await exiger(page, 'calques.modifier', { id, actif: true })
  await poserPhoto(page, imgNeuve(90), 'vignette.png', id, 600, 600, 250)
  const lire = () => page.evaluate((lid) => {
    const E = window.__encre
    const cvs = [...document.querySelectorAll('.actif .vignette canvas')]
    let n = 0
    let tot = 0
    for (const cv of cvs.slice(0, 1)) {
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
      for (let i = 0; i < d.length; i += 4) {
        tot++
        if (d[i + 3] > 200) n++
      }
    }
    return { canvas: cvs.length, part: tot ? +(n / tot).toFixed(3) : null, couvert: E.stack.chunksCaches, actif: E.stack.activeId === lid }
  }, id)
  await dodo(1800)
  await frame(page, 6)
  const v = await lire()
  j.cas(`${tag} · 5 · la VIGNETTE du calque d'une photo posée EN VUE DENSE n'est pas vide`, 'part ≥ 10 %', JSON.stringify(v),
    v.part !== null && v.part >= 0.1, { dette: 'T4-vignette-dense (vignettes figées en champ lointain, `updateThumbs`)' })
  // La même vignette, une fois la vue CLAIRE (×8 sur la photo) : sépare « figée en
  // champ lointain » d'un défaut de la vignette elle-même (hors T4).
  await pose(page, 725, 725, ZOOM_PRES)
  // UNE vignette par 400 ms, en ROTATION sur tous les calques sales (une quinzaine
  // ici, dont les calques de peinture en intérim) : la sienne vient à son tour.
  const v2 = await attendreVignette(lire)
  // A91 (06/11) : vide sur 5c1ef12 et avant — le cadre des vignettes ne lisait
  // que les bornes des CHUNKS, une photo n'en a pas (`LayerStack.bornesHorsChamp`).
  j.cas(`${tag} · 5 · la même vignette en vue CLAIRE (×${ZOOM_PRES} sur la photo) n'est pas vide (A91)`, 'part ≥ 10 %', JSON.stringify(v2),
    v2.part !== null && v2.part >= 0.1)
  if (tag !== 'patch') return
  // CONTRE-PREUVE : le cadre sans les images — une photo neuve dans un calque neuf,
  // vue claire, sa vignette reste vide.
  await page.evaluate(() => Object.assign(window.__encre.imageSabotage, { vignetteSansImages: true }))
  const id2 = (await exiger(page, 'calques.creer', { nom: 'Photo vignette 2' })).id
  await exiger(page, 'calques.modifier', { id: id2, actif: true })
  await poserPhoto(page, imgNeuve(91), 'vignette2.png', id2, 600, 600, 250)
  const v3 = await attendreVignette(() => page.evaluate((lid) => {
    const cvs = [...document.querySelectorAll('.actif .vignette canvas')]
    let n = 0
    let tot = 0
    for (const cv of cvs.slice(0, 1)) {
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
      for (let i = 0; i < d.length; i += 4) {
        tot++
        if (d[i + 3] > 200) n++
      }
    }
    return { part: tot ? +(n / tot).toFixed(3) : null, actif: window.__encre.stack.activeId === lid }
  }, id2))
  await page.evaluate(() => Object.assign(window.__encre.imageSabotage, { vignetteSansImages: false }))
  j.cas('CP · vignetteSansImages : la vignette d’un calque photo en vue claire n’est pas vide', 'part ≥ 10 %', JSON.stringify(v3),
    v3.actif && v3.part !== null && v3.part >= 0.1, { contrePreuve: true })
}

/**
 * LE PLAFOND DES PASSES D'IMAGE (garde T4, 1) : vingt photos dans UNE tuile, en
 * vue dense, tuiles vidées — au plus `PASSES_MAX` passes d'image par frame de
 * cuisson (`tiles.passesImageMax`), la boucle accélérée comprise. Contre-preuve :
 * `tuileSansPlafond`.
 */
const PASSES_MAX = 2
async function phasePlafond(j, page, ids) {
  await pose(page, 5e5, 5e5, 1)
  const lid = (await exiger(page, 'calques.creer', { nom: 'Vingt photos', auDessusDe: ids.photoC })).id
  for (let k = 0; k < 20; k++) {
    await poserPhoto(page, imgNeuve(50), 'vingt.png', lid, 410 + (k % 5) * 22, 410 + Math.floor(k / 5) * 22, 18)
  }
  // Leurs niveaux d'abord (vue claire), pour que la tuile les ÉCRIVE.
  await pose(page, 465, 455, ZOOM_PRES)
  await dodo(1500)
  await frame(page, 4)
  const mesurer = async (sansPlafond) => {
    await page.evaluate((sp) => Object.assign(window.__encre.imageSabotage, { tuileSansPlafond: sp }), sansPlafond)
    await pose(page, ...VUE)
    await page.evaluate(() => {
      const T = window.__encre.tiles
      T.clear()
      T.passesImageMax = 0
    })
    const a = await compteurs(page)
    await attendreCouverture(page)
    const b = await compteurs(page)
    const max = await page.evaluate(() => window.__encre.tiles.passesImageMax)
    await page.evaluate(() => Object.assign(window.__encre.imageSabotage, { tuileSansPlafond: false }))
    return { max, ecrites: b.imagesCuites - a.imagesCuites }
  }
  const r = await mesurer(false)
  j.cas(`patch · 7 · une tuile de 20 photos : au plus ${PASSES_MAX} passes d'image par frame de cuisson`, `≤ ${PASSES_MAX}, ≥ 20 images écrites`,
    `max ${r.max} · ${r.ecrites} images écrites`, r.max <= PASSES_MAX && r.max >= 1 && r.ecrites >= 20)
  const v = await couleurEn(page, 410 + 9, 410 + 9)
  j.cas('patch · 7 · les photos plafonnées sont bien dans la tuile (la première)', `≈ ${txt(PLATEAU)}`, txt(v), ecartMax(v, PLATEAU) <= TOL)
  const cp = await mesurer(true)
  j.cas(`CP · tuileSansPlafond : au plus ${PASSES_MAX} passes d'image par frame`, `≤ ${PASSES_MAX}`, `max ${cp.max} · ${cp.ecrites} images écrites`,
    cp.max <= PASSES_MAX, { contrePreuve: true })
}

async function phaseContrePreuves(j, page, ids) {
  const sabot = (o) => page.evaluate((s) => Object.assign(window.__encre.imageSabotage, s), o)
  const neutre = { tuileSansImage: false, tuileSansMarque: false, tuileSansProfondeur: false, tuileSansRecuisson: false, tuileRecuissonDure: false }
  const recuire = async () => {
    await page.evaluate(() => window.__encre.tiles.clear())
    await attendreCouverture(page)
  }
  await pose(page, ...VUE)
  // tuileSansImage
  await sabot({ ...neutre, tuileSansImage: true })
  await recuire()
  const p0 = await couleurEn(page, ...POINTS.plateauA)
  j.cas('CP · tuileSansImage : le plateau de A en tuile', txt(PLATEAU), txt(p0), ecartMax(p0, PLATEAU) <= TOL, { contrePreuve: true })
  // tuileSansMarque
  await sabot({ ...neutre, tuileSansMarque: true })
  await recuire()
  const o = await couleurEn(page, ...POINTS.disqueOrangeB)
  const jn = await couleurEn(page, ...POINTS.verrouC)
  j.cas('CP · tuileSansMarque : l’écrêté sur la photo B en tuile', txt(ATTENDU.disqueOrangeB), txt(o), ecartMax(o, ATTENDU.disqueOrangeB) <= TOL, { contrePreuve: true })
  j.cas('CP · tuileSansMarque : l’Alpha Lock sur la photo C en tuile', txt(ATTENDU.verrouC), txt(jn), ecartMax(jn, ATTENDU.verrouC) <= TOL, { contrePreuve: true })
  // tuileSansProfondeur
  await sabot({ ...neutre, tuileSansProfondeur: true })
  await recuire()
  const g = await couleurEn(page, ...POINTS.bandeA)
  j.cas('CP · tuileSansProfondeur : la gomme mord la photo A en tuile', txt(ATTENDU.bandeA), txt(g), ecartMax(g, ATTENDU.bandeA) <= TOL, { contrePreuve: true })
  await sabot(neutre)
  await recuire()

  // Les deux sabotages de l'ARRIVÉE : une photo NEUVE (aucun niveau), posée caméra
  // ailleurs dans un calque neuf, puis la vue dense.
  let k = 0
  const neuve = async () => {
    k++
    await pose(page, 5e5, 5e5, 1)
    const lid = (await exiger(page, 'calques.creer', { nom: `Neuve ${k}`, auDessusDe: ids.photoC })).id
    // Une place CHACUNE : une photo neuve d'avant, au même plateau, mentirait.
    const x0 = 850 + 150 * (k - 1)
    await poserPhoto(page, imgNeuve(k), `neuve${k}.png`, lid, x0, 150, 200)
    await frame(page, 3)
    return [x0 + 100, 250] // centre de son plateau
  }
  // tuileSansRecuisson : la photo neuve reste ABSENTE de la tuile
  await sabot({ ...neutre, tuileSansRecuisson: true })
  const c1 = await neuve()
  const p1 = await couvrirSansReponse(page, [ecranVue(c1)], 4000, [c1])
  j.cas('CP · prémisse : la photo neuve absente de la PREMIÈRE couverture, sa tuile déjà cuite', 'absente · tuile', `${txt(p1.lus[0])} · tuile ${p1.tuiles}`,
    ecartMax(p1.lus[0], PLATEAU) > 20 && p1.tuiles)
  // GARDE DE PRÉMISSE (garde T7a, passe 5) : la tuile qui porte le centre de la
  // photo est relevée ici (l'objet, sa texture) avec les évictions de capture.
  // Si elle a été REMPLACÉE avant la lecture par un autre chemin (une capture qui
  // l'évince, puis l'écran qui la recuit), la contre-preuve ne prouve rien : elle
  // est dite INCONCLUANTE, jamais « passée ».
  const tuileDe = () =>
    page.evaluate(([x, y]) => {
      const T = window.__encre.tiles
      // La plus FINE qui contient le point — visible d'abord ; à défaut (entre
      // deux frames, un fondu), la plus fine présente au cache.
      let best = null
      let bestVue = false
      for (const t of T.tiles.values()) {
        const w = 512 / 2 ** t.level
        if (Math.floor(x / w) !== t.tx || Math.floor(y / w) !== t.ty) continue
        const vue = t.sprite.visible
        if (best === null || (vue && !bestVue) || (vue === bestVue && t.level > best.level)) {
          best = t
          bestVue = vue
        }
      }
      window.__tuilePremisse ??= new Map()
      const jeton = best === null ? null : `${best.key}#${(window.__tuilePremisse.get(best) ?? window.__tuilePremisse.set(best, window.__tuilePremisse.size + 1).get(best))}`
      const tex = best === null ? null : (window.__tuilePremisse.get(best.texture) ?? window.__tuilePremisse.set(best.texture, 1000 + window.__tuilePremisse.size).get(best.texture))
      return { jeton, tex, evictionsCapture: T.evictionsCapture ?? 0 }
    }, c1)
  const avantV1 = await tuileDe()
  await attendreCouverture(page)
  await dodo(2500)
  const v1 = await couleurEn(page, ...c1)
  const apresV1 = await tuileDe()
  const remplacee = avantV1.jeton === null || avantV1.jeton !== apresV1.jeton || avantV1.tex !== apresV1.tex || apresV1.evictionsCapture !== avantV1.evictionsCapture
  if (remplacee) {
    j.nonJoue('CP · tuileSansRecuisson : une photo neuve apparaît dans la vue dense',
      `INCONCLUANT — la tuile de la photo a été remplacée entre la première couverture et la lecture (${JSON.stringify({ avant: avantV1, apres: apresV1 })})`)
  } else {
    j.cas('CP · tuileSansRecuisson : une photo neuve apparaît dans la vue dense', txt(PLATEAU), txt(v1), ecartMax(v1, PLATEAU) <= TOL, { contrePreuve: true })
  }
  // tuileRecuissonDure : la couverture RETOMBE à l'arrivée
  await sabot({ ...neutre, tuileRecuissonDure: true })
  const c2 = await neuve()
  await page.evaluate(() => {
    const m = window.__mon
    m.frames = []
    m.points = []
    m.actif = true
  })
  const p2 = await couvrirSansReponse(page, [ecranVue(c2)])
  j.cas('CP · prémisse : la photo neuve absente de la PREMIÈRE couverture (bis)', 'absente', txt(p2.lus[0]), ecartMax(p2.lus[0], PLATEAU) > 20)
  await attendreCouverture(page)
  await dodo(2500)
  const film = await page.evaluate(() => {
    const m = window.__mon
    m.actif = false
    return m.frames.map((f) => f.couvert)
  })
  const prem = film.indexOf(true)
  let ret = 0
  for (let i = prem + 1; prem >= 0 && i < film.length; i++) if (film[i - 1] && !film[i]) ret++
  j.cas('CP · tuileRecuissonDure : la couverture ne retombe pas à l’arrivée d’un niveau', '0 retombée', `${ret} retombée(s) / ${film.length} frames`, ret === 0, { contrePreuve: true })
  await sabot(neutre)
}

/* ───────────────────────────── l'exécution ───────────────────────────── */

async function jouerSur(j, base, tag, complet) {
  const s = await ouvrir({ base, w: W, h: H, query: QUERY })
  const { page, cdp } = s
  const consoleErreurs = []
  page.on('console', (m) => { if (m.type() === 'error') consoleErreurs.push(m.text()) })
  const boucles = []
  page.on('console', (m) => { if (/feedback loop/i.test(m.text())) boucles.push(m.text()) })
  if (process.env.ENCRE_LIVE === '1') page.on('pageerror', (e) => console.error('PAGEERROR', (e.stack || String(e)).split('\n').slice(0, 6).join(' ⏎ ')))
  try {
    await moniteur(page)
    const t0 = Date.now()
    const sc = await scene(page, cdp)
    const L = sc.lu
    j.cas(`${tag} · prémisse · document posé`, `≥ ${N} traits, 4 images (D sans niveau), gomme et verrou posés, écrêté sur la base B`,
      `${JSON.stringify({ ...L, modeGomme: sc.modeGomme })} · ${((Date.now() - t0) / 1000).toFixed(0)} s`,
      L.traits >= N && L.images === 4 && L.niveauD === 0 && L.bandes.length === 1 && L.bandes[0].order > L.ordreA && L.verrous.length >= 1 &&
        ecartMax(rgbDe(L.verrous[0].color), VIOLET) > 40 && ecartMax(rgbDe(L.verrous[0].color), rgbDe(C.rouge)) > 40 && L.ecrete && L.base === sc.ids.baseB && sc.modeGomme === 'pixel')
    if (L.verrous.length >= 1) ATTENDU.verrouC = rgbDe(L.verrous[0].color)
    if (FREIN > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: FREIN })
    const filet = async (quoi) => {
      const f = await page.evaluate(() => window.__encre.filet())
      j.cas(`${tag} · ${quoi} : aucune exception dans une frame (filet du ticker)`, '0', `${f.n}${f.dernier ? ' · ' + f.dernier : ''}`, f.n === 0)
    }
    await phasePremiereVue(j, page, tag, sc.photos)
    await filet('1')
    await phaseLoinPres(j, page, tag)
    await phaseBascule(j, page, tag)
    await filet('3')
    await phaseDezoom(j, page, tag)
    await filet('4')
    // La vignette (A91) se joue AUSSI sur le témoin : il doit y tomber en vue claire.
    await phaseVignette(j, page, tag)
    if (complet) {
      await phasePlafond(j, page, sc.ids)
      await phaseContrePreuves(j, page, sc.ids)
      await filet('6')
    }
  } finally {
    j.cas(`${tag} · A100 · GL : aucune boucle de rétroaction cible ↔ texture liée${FREIN > 1 ? ` (CPU freiné ×${FREIN})` : ''}`, '0', boucles.length ? `${boucles.length} · ${boucles[0].slice(0, 140)}` : '0', boucles.length === 0)
    if (complet) j.cas(`${tag} · console sans erreur`, '0', consoleErreurs.length ? consoleErreurs.slice(0, 3).join(' | ') : '0', consoleErreurs.length === 0)
    await s.fermer()
  }
}

await jouer('banc:image-lointain — l’image dans le champ lointain (T4)', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', true)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-lointain — TÉMOIN (doit être ROUGE : la photo disparaît en vue dense)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', false)
  })
}
