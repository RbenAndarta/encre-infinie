/**
 * BANC DE LA RÉSIDENCE DES IMAGES (calque-image, tranche T3b ;
 * `docs/calque-image/spec.md` § 3.5-3.8, § 9 T3).
 *
 * Ce que T3b promet, et ce que ce banc mesure, HEADLESS (le GPU y est logiciel :
 * les millisecondes sont celles du CPU de la page, INDICATIVES pour le GPU de
 * l'Air — le coût réel d'une bande et de `generateMipmap` se rejoue en Chrome
 * visible) :
 *  G. LE GEL : l'arrivée d'un niveau 4 096² au repos, pendant un PAN continu (la
 *     molette, de vraies entrées), pendant un TRACÉ (pointe posée). Le travail de
 *     téléversement d'une frame (sonde) ≤ 2 ms ; une bande au plus par frame
 *     pendant le tracé ; des bandes POSÉES pendant le pan, la bascule après ; la
 *     plus long TICK de téléversement (rendu de Pixi compris) comparé à sa
 *     médiane et au témoin (téléversement entier par Pixi). Garde T3b : un
 *     décodage arrivé SOUS la pointe n'alloue rien tant qu'elle est posée (B1) ;
 *     le SURVOL (souris sans bouton) ne retient pas la bascule (m5).
 *  E. LA CAPTURE (garde T3b, passe 2) : document rechargé, image hors de la vue,
 *     deux exports sans l'afficher — le 1er la nomme absente, le 2e la contient,
 *     y compris ticker GELÉ entre les deux (onglet masqué : captures API/MCP).
 *  A. L'ABANDON (garde T3b, m2) : l'image meurt (⌘Z) avec son 4 096 au décodeur
 *     ou en bandes — file vide, réserve rendue, octets CPU lâchés ; ⇧⌘Z la rend.
 *     Mort et renaissance dans la MÊME tâche : rien n'est abandonné.
 *  B. LE BUDGET : 10 images 4 096² visitées l'une après l'autre en zoom — octets
 *     GPU des niveaux ≤ 160 Mo à CHAQUE frame (pic relevé par la sonde), la
 *     première revisitée s'affiche aussitôt par sa VIGNETTE (pixel ≠ papier,
 *     jamais de trou) puis REMONTE ; 2 s immobiles → 0 décodage, 0 bande.
 *  L. LA BOUCLE (n°33) : deux 4 096² VISIBLES ensemble (ils ne tiennent pas à
 *     deux dans le budget) — l'un monte, l'autre est BORNÉ ; 2 s immobiles → 0
 *     décodage, 0 éviction, et 0 passage par le budget (borne mémorisée, m4).
 *  C. LA COPIE CPU : aucun niveau > 256 ne tient d'octets après sa bascule ; les
 *     octets CPU tenus = ceux des vignettes.
 *  X. LE CONTEXTE PERDU (`WEBGL_lose_context`) avec un 4 096 résident :
 *     restauré, l'image redescend à sa vignette (jamais blanche), le préchauffage
 *     des mipmaps est REFAIT (compteur), le 4 096 remonte par les bandes, pixels
 *     ≤ 1/255 de l'avant, zéro erreur console.
 * Chaque promesse a sa CONTRE-PREUVE par sabotage (`__encre.imageSabotage`) :
 * `sansBandes` (gel), `sansBudget` (octets), `evincerVisibles` (boucle),
 * `garderCopieCpu` (CPU), `allouerEnTrait` (allocation sous la pointe),
 * `garderMortes` (abandon), `abandonImmediat` (renaissance),
 * `captureSansVignette` et `captureSansMontrer` (capture).
 *
 * Témoin : `ENCRE_URL_TEMOIN` (HEAD sans la tranche) — G et B y sont joués et
 * doivent y être ROUGES (gel à l'arrivée, octets sans budget).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] [PHASES=GEABLCX] node bancs/banc-image-residence.mjs
 */
import { frame, geste, jouer, ouvrir, relacher } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const PHASES = process.env.PHASES ?? 'GEABLCX'
const W = 1280
const H = 800
const BUDGET = 160e6
const MAX_TELEVERSEMENT_MS = 2
/**
 * L'EXCÈS du plus long TICK de téléversement (bande, mipmaps, bascule — et la
 * frame suivante) sur la médiane des ticks de la même mesure (headless,
 * INDICATIF : le CPU de la page, rendu de Pixi compris, pas le GPU) — pas du plus
 * long tick tout court : un pan à la molette a ses propres pointes, qui ne sont
 * pas à mettre au compte des images. La durée de frame (rAF) est notée à côté :
 * le headless cadence à ~17 ms et n'y montre presque rien. Mesuré sur cette
 * machine (tick médian ~0,3 ms) : patch ≤ 1,3 ms d'excès, témoin T3a (texture
 * entière par Pixi) ~18 ms, sabotage `sansBandes` ~11 ms.
 */
const MAX_EXCES_MS = 4

/* ───────────────────── les images, ANNONCÉES avant toute mesure ───────────────────── */

/** Une 4 096² opaque, DIFFÉRENTE par `k` (une empreinte chacune) : rampes par
 * blocs de 16 texels, décalées par k — jamais blanche (papier) nulle part. */
const cache4k = new Map()
function img4k(k) {
  if (!cache4k.has(k)) {
    cache4k.set(k, png(4096, 4096, (x, y) => [...texel4k(k, x, y), 255], { alpha: false }))
  }
  return cache4k.get(k)
}
/** Le texel (x, y) de la 4 096² n° k — l'ORACLE de la fidélité, sans le moteur. */
const texel4k = (k, x, y) => [40 + (((x >> 4) + 37 * k) % 160), 40 + (((y >> 4) + 91 * k) % 160), 40 + ((17 * k + ((x ^ y) >> 6)) % 160)]
/** 600 × 600 unités de monde à ×1, centrée en (cx, cy). */
const S = 600 / 4096
const matrice = (cx, cy) => [S, 0, cx - 300, 0, S, cy - 300, 0, 0, 1]

/* ─────────────────────────────── outillage ─────────────────────────────── */

const b64 = (buf) => buf.toString('base64')
const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 4)
}
const importer = (page, buf, nom) => page.evaluate(([b, n]) => window.__encre.images.importer(b, n, 'image/png'), [b64(buf), nom])
const poser = (page, o) => page.evaluate((p) => window.__encre.poserImage(p), o)
const sabotage = (page, o) => page.evaluate((s) => Object.assign(window.__encre.imageSabotage, s), o)
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))

async function capturer(page, x0, y0, w, h) {
  const p = await page.screenshot({ clip: { x: x0, y: y0, width: w, height: h } })
  const s = await page.evaluate(async (b) => {
    const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob())
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    const g = c.getContext('2d')
    g.drawImage(bmp, 0, 0)
    const d = g.getImageData(0, 0, bmp.width, bmp.height).data
    let t = ''
    for (let i = 0; i < d.length; i += 8192) t += String.fromCharCode(...d.subarray(i, i + 8192))
    return btoa(t)
  }, p.toString('base64'))
  return { px: Buffer.from(s, 'base64') }
}
async function patch(page, x, y) {
  const c = await capturer(page, Math.round(x) - 2, Math.round(y) - 2, 5, 5)
  const s = [0, 0, 0]
  for (let k = 0; k < c.px.length; k += 4) { s[0] += c.px[k]; s[1] += c.px[k + 1]; s[2] += c.px[k + 2] }
  return s.map((v) => Math.round(v / 25))
}

/** Amène le point MONDE (wx, wy) au centre de l'écran, au zoom absolu `z`. */
async function viser(page, wx, wy, z) {
  await page.evaluate(([x, y, zz]) => {
    const c = window.__encre.camera
    c.zoomAtDirect(640, 400, 1 / c.tzoom)
    if (!c.noeudVersEcran(x, y, 0)) throw new Error('point injoignable')
    // `panDirect` déplace la VUE (le contenu file à l'opposé).
    c.panDirect(c.ecrX - 640, c.ecrY - 400)
    c.zoomAtDirect(640, 400, zz / c.tzoom)
    if (!c.noeudVersEcran(x, y, 0) || Math.abs(c.ecrX - 640) > 1 || Math.abs(c.ecrY - 400) > 1) throw new Error('visée manquée')
  }, [wx, wy, z])
  await frame(page, 2)
}

/**
 * LE MONITEUR DE FRAMES, dans la page : à chaque rAF (APRÈS le ticker de Pixi,
 * enregistré avant lui), le TRAVAIL du tick (durée de `app.ticker.update` :
 * toutes nos passes ET le rendu de Pixi, où le témoin T3a téléverse le niveau
 * entier), la durée de frame (écart entre deux rAF, notée), la sonde de
 * la résidence (lue, donc ses maxima remis à 0 : une lecture par frame = une
 * valeur par frame), et l'état par empreinte. `window.__mon.lire()` rend les
 * maxima depuis le dernier `raz()`.
 */
async function moniteur(page) {
  await page.evaluate(() => {
    const E = window.__encre
    const m = {
      actif: true,
      raz() {
        Object.assign(m, { frames: 0, dts: [], dtMax: 0, dtMaxTele: 0, framesTele: 0, travaux: [], travailMaxTele: 0, travailMax: 0, teleMax: 0, finalMax: 0, bandesMaxFrame: 0, bandeMax: 0, allocMax: 0, picMax: 0, cote: {}, coteMax: {}, ligneMax: {}, octetsGpuMax: 0,
          framesTrace: 0, bandesMaxTrace: 0, horsTrace: [], traceAvant: false })
        m.r0 = E.imagesRendu().residence
      },
      etat: () => E.imagesRendu().residence,
    }
    window.__mon = m
    m.raz()
    const tk = E.app.ticker
    const maj = tk.update.bind(tk)
    m.travail = 0
    tk.update = (t) => {
      const a = performance.now()
      maj(t)
      m.travail = performance.now() - a
    }
    let prev = performance.now()
    const boucle = () => {
      const now = performance.now()
      const dt = now - prev
      prev = now
      const r = E.imagesRendu().residence
      if (r !== null) {
        m.frames++
        // UNE FRAME DE TÉLÉVERSEMENT : la sonde y a compté du travail (T3b), ou
        // une bascule y a eu lieu (le témoin T3a : Pixi téléverse le niveau
        // entier au rendu de la frame de la bascule) — ELLE ET LA SUIVANTE : le
        // GPU travaille après l'envoi, son retard tombe sur la frame d'après.
        const ici = (r.televersementMaxMs ?? 0) > 0 || (m.basculesAvant !== undefined && r.bascules > m.basculesAvant)
        const tele = ici || m.teleAvant === true
        m.teleAvant = ici
        m.basculesAvant = r.bascules
        if (m.frames > 1) {
          if (dt > m.dtMax) m.dtMax = dt
          if (m.dts.length < 4000) m.dts.push(dt)
          if (m.travaux.length < 4000) m.travaux.push(m.travail)
          if (m.travail > m.travailMax) m.travailMax = m.travail
          if (tele) {
            m.framesTele++
            if (dt > m.dtMaxTele) m.dtMaxTele = dt
            if (m.travail > m.travailMaxTele) m.travailMaxTele = m.travail
          }
        }
        m.teleMax = Math.max(m.teleMax, r.televersementMaxMs ?? NaN)
        m.finalMax = Math.max(m.finalMax, r.finalMaxMs ?? NaN)
        m.bandesMaxFrame = Math.max(m.bandesMaxFrame, r.bandesMaxFrame ?? NaN)
        // L'INVARIANT « ≤ 1 bande par frame EN TRACÉ » se juge sur les frames DU
        // tracé, et seulement elles : le ruban vif visible à CETTE lecture et à la
        // précédente — le tick lu entre les deux a donc tourné pointe posée.
        // `bandesMaxFrame` seul couvrait aussi les frames d'avant le pointerdown
        // (le moniteur est remis à zéro AVANT le geste) : en navigation, 2 bandes
        // par frame sont permises (`OCTETS_FRAME`), d'où un rouge intermittent,
        // témoin compris.
        const trace = E.stack.live != null && E.stack.live.visible === true
        const bf = r.bandesMaxFrame ?? 0
        if (trace && m.traceAvant) {
          m.framesTrace++
          if (bf > m.bandesMaxTrace) m.bandesMaxTrace = bf
        } else if (bf > 0 && m.horsTrace.length < 16) m.horsTrace.push(bf)
        m.traceAvant = trace
        m.bandeMax = Math.max(m.bandeMax, r.bandeMaxMs ?? NaN)
        m.allocMax = Math.max(m.allocMax, r.allocationMaxMs ?? NaN)
        // Témoin (T3a) : pas de pic des niveaux — ses octets GPU, vignettes comprises.
        m.picMax = Math.max(m.picMax, r.octetsNiveauxPic ?? r.octetsGpu)
        m.octetsGpuMax = Math.max(m.octetsGpuMax, r.octetsGpu)
        for (const n of r.niveaux) {
          m.cote[n.img] = n.cote
          m.coteMax[n.img] = Math.max(m.coteMax[n.img] ?? 0, n.cote)
          m.ligneMax[n.img] = Math.max(m.ligneMax[n.img] ?? 0, n.ligne ?? 0)
        }
        m.dernier = r
      }
      if (m.actif) requestAnimationFrame(boucle)
    }
    requestAnimationFrame(boucle)
  })
}
const lireMon = (page) => page.evaluate(() => {
  const m = window.__mon
  const med = (xs) => {
    const t = [...xs].sort((a, b) => a - b)
    return t.length > 0 ? t[Math.floor(t.length / 2)] : 0
  }
  const p50 = med(m.dts)
  const t50 = med(m.travaux)
  return {
    frames: m.frames, dtMax: +m.dtMax.toFixed(1), p50: +p50.toFixed(1), excesFrame: m.framesTele > 0 ? +(m.dtMaxTele - p50).toFixed(1) : 0,
    framesTele: m.framesTele, travail50: +t50.toFixed(1), travailMax: +m.travailMax.toFixed(1),
    exces: m.framesTele > 0 ? +(m.travailMaxTele - t50).toFixed(1) : 0, teleMax: +m.teleMax.toFixed(2), finalMax: +m.finalMax.toFixed(2), bandesMaxFrame: m.bandesMaxFrame,
    bandeMax: +m.bandeMax.toFixed(2), allocMax: +m.allocMax.toFixed(2),
    picMax: m.picMax, octetsGpuMax: m.octetsGpuMax, cote: m.cote, coteMax: m.coteMax, ligneMax: m.ligneMax,
    framesTrace: m.framesTrace, bandesMaxTrace: m.bandesMaxTrace, horsTrace: m.horsTrace.slice(),
  }
})
const razMon = (page) => page.evaluate(() => window.__mon.raz())
/** Attend (rAF) que `pred(etatResidence)` soit vrai — le moniteur continue de tourner. */
async function attendre(page, pred, timeout = 30000) {
  try {
    await page.waitForFunction((p) => {
      const r = window.__mon?.dernier
      return r !== undefined && r !== null && new Function('r', 'return ' + p)(r)
    }, pred, { timeout, polling: 'raf' })
  } catch (e) {
    // Le DERNIER état vu, pour nommer ce qui n'est pas venu.
    const r = await page.evaluate(() => {
      const d = window.__mon?.dernier
      return d && { enAttente: d.enAttente, frame: d.frame, niveaux: d.niveaux.map((n) => [n.cote, n.demande, n.voulu, n.attente, n.ligne]) }
    })
    throw new Error(`${e.message} — attendu : ${pred} — vu : ${JSON.stringify(r)}`)
  }
}
/** La résidence tranquille : rien en route, rien qui attend. */
const TRANQUILLE = `r.enAttente === 0 && r.niveaux.every((n) => n.demande === 0)`

async function nouvelle(base, query = '') {
  const s = await ouvrir({ base, w: W, h: H, query })
  const consoleErreurs = []
  s.page.on('console', (m) => { if (m.type() === 'error') consoleErreurs.push(m.text()) })
  s.consoleErreurs = consoleErreurs
  await dodo(s.page, 400)
  s.papier = await patch(s.page, 1150, 700)
  return s
}

/** Importe et pose la 4 096² n° k centrée en (cx, cy) ; rend son empreinte. */
async function poser4k(page, k, cx, cy) {
  const r = await importer(page, img4k(k), `quatre-k-${k}.png`)
  if (!r.ok) throw new Error('import refusé : ' + r.raison)
  const p = await poser(page, { img: r.img, m: matrice(cx, cy), filtre: 'lisse' })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  return r.img
}

/* ─────────────────────────────── G — le gel ─────────────────────────────── */

/** Une session : la 4 096² posée et convergée à ×1, puis le zoom qui demande le 4 096. */
async function preparerGel(base, sab = {}) {
  const s = await nouvelle(base)
  await moniteur(s.page)
  await sabotage(s.page, sab)
  const img = await poser4k(s.page, 0, 0, 0)
  await attendre(s.page, `${TRANQUILLE} && r.niveaux.length === 1 && r.niveaux[0].cote >= 256`)
  await dodo(s.page, 800)
  await razMon(s.page)
  return { s, img }
}

/**
 * FIDÉLITÉ du niveau posé par bandes : le centre de blocs 16 × 16 texels (une
 * couleur par bloc, ~19 px à ×8) comparé à l'oracle — trois blocs par ligne, sur
 * trois LIGNES de bandes différentes (la bande fait 64 lignes d'un 4 096).
 */
async function fidelite4k(page, k = 0, cx = 0, cy = 0) {
  let max = 0
  const vus = []
  for (const by of [124, 128, 133]) {
    for (const bx of [126, 128, 130]) {
      const tx = 16 * bx + 8
      const ty = 16 * by + 8
      const e = await page.evaluate(([x, y]) => {
        const c = window.__encre.camera
        return c.noeudVersEcran(x, y, 0) ? [c.ecrX, c.ecrY] : null
      }, [cx - 300 + S * tx, cy - 300 + S * ty])
      const v = await patch(page, e[0], e[1])
      const o = texel4k(k, tx, ty)
      max = Math.max(max, ecart(v, o))
      vus.push({ tx, ty, v, o })
    }
  }
  return { max, vus: vus.slice(0, 2) }
}

async function gelRepos(base, sab = {}) {
  const { s, img } = await preparerGel(base, sab)
  try {
    await s.page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 8))
    await attendre(s.page, `r.niveaux[0].cote === 4096`, 40000)
    await dodo(s.page, 300)
    const m = await lireMon(s.page)
    const fid = await fidelite4k(s.page)
    return { ...m, coteMax: m.coteMax[img], cote: m.cote[img], erreurs: s.consoleErreurs.length, fid }
  } finally {
    await s.fermer()
  }
}

async function gelPan(base) {
  const { s, img } = await preparerGel(base)
  const { page, cdp } = s
  try {
    await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 8))
    // 6 s de PAN à la molette (de vraies entrées : `derniereEntreeMs` suit), va-et-vient.
    const t0 = Date.now()
    let k = 0
    while (Date.now() - t0 < 6000) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: k++ % 2 ? 30 : -30, deltaY: 0 })
      await new Promise((r) => setTimeout(r, 40))
    }
    const pendant = await lireMon(page)
    await razMon(page)
    await attendre(page, `r.niveaux[0].cote === 4096`, 20000)
    const apres = await lireMon(page)
    return {
      pendant: { ...pendant, coteMax: pendant.coteMax[img], ligneMax: pendant.ligneMax[img], cote: undefined, ligneMaxTous: undefined },
      apres: { dtMax: apres.dtMax, exces: apres.exces, travailMax: apres.travailMax, teleMax: apres.teleMax, finalMax: apres.finalMax, cote: apres.cote[img] },
    }
  } finally {
    await s.fermer()
  }
}

/**
 * UN TRACÉ PENDANT L'ARRIVÉE DU 4 096. `quand` :
 *  - 'arrivee' : la pointe est posée AVANT le zoom — le décodage tombe pendant le
 *    tracé : ni allocation ni bande tant qu'elle est posée (garde T3b, B1) ;
 *  - 'commence' : le remplissage a déjà commencé (ligne ≥ 64) quand la pointe se
 *    pose — une bande au plus par frame, et il avance.
 */
async function gelTrace(base, quand, sab = {}) {
  const { s, img } = await preparerGel(base, sab)
  const { page, cdp } = s
  try {
    await choisirOutil(page, 'stylo')
    const pts = []
    for (let i = 0; i <= 8; i++) pts.push([200 + i * 8, 700])
    // UN TRAIT D'ÉCHAUFFEMENT, hors mesure : le PREMIER trait de la session paie
    // la mise en route de son champ (~15 ms headless, mesuré) au relâché — sans
    // lui, ce coût tomberait dans la frame où le niveau commence ses bandes.
    await geste(cdp, pts.map(([x, y]) => [x, y - 60]), { type: 'mouse' })
    await dodo(page, 400)
    const pas0 = await page.evaluate(() => window.__encre.history.done.length)
    if (quand === 'commence') {
      await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 8))
      await attendre(page, `r.niveaux[0].ligne >= 64`, 30000)
    }
    await razMon(page)
    const r0 = await page.evaluate(() => window.__mon.dernier)
    await geste(cdp, pts, { type: 'mouse', sansRelache: true })
    if (quand === 'arrivee') await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 8))
    // 5 s de tracé tenu, la pointe qui bouge un peu (le tracé reste vivant).
    const t0 = Date.now()
    let k = 0
    while (Date.now() - t0 < 5000) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 264 + (k++ % 2) * 4, y: 700, button: 'left', buttons: 1, pointerType: 'mouse' })
      await new Promise((r) => setTimeout(r, 50))
    }
    const pendant = await lireMon(page)
    const r1 = await page.evaluate(() => window.__mon.dernier)
    // PRÉMISSE : la pointe était posée — aucun pas d'historique avant le relâché, un après.
    const pasPendant = await page.evaluate(() => window.__encre.history.done.length)
    await relacher(cdp, 268, 700, 'mouse')
    await frame(page, 2)
    const dessine = pasPendant === pas0 && (await page.evaluate(() => window.__encre.history.done.length)) === pas0 + 1
    await razMon(page)
    await attendre(page, `r.niveaux[0].cote === 4096`, 20000)
    const apres = await lireMon(page)
    return {
      pendant: {
        frames: pendant.frames, dtMax: pendant.dtMax, exces: pendant.exces, travail50: pendant.travail50, excesFrame: pendant.excesFrame, framesTele: pendant.framesTele,
        teleMax: pendant.teleMax, bandesMaxFrame: pendant.bandesMaxFrame, framesTrace: pendant.framesTrace, bandesMaxTrace: pendant.bandesMaxTrace,
        horsTrace: pendant.horsTrace, coteMax: pendant.coteMax[img], ligneDebut: r0.niveaux[0].ligne, ligneMax: pendant.ligneMax[img],
        allocations: (r1.allocations ?? NaN) - (r0.allocations ?? 0), arrive: r1.niveaux[0].attente, dessine,
      },
      apres: { dtMax: apres.dtMax, exces: apres.exces, travailMax: apres.travailMax, teleMax: apres.teleMax, finalMax: apres.finalMax, cote: apres.cote[img] },
    }
  } finally {
    await s.fermer()
  }
}

/** LE SURVOL (garde T3b, m5) : la souris bouge SANS bouton pendant 6 s après le
 * zoom — le 4 096 doit basculer quand même (le survol n'est pas un geste). */
async function gelSurvol(base) {
  const { s, img } = await preparerGel(base)
  const { page, cdp } = s
  try {
    await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 8))
    const t0 = Date.now()
    let k = 0
    while (Date.now() - t0 < 6000) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 600 + (k++ % 20) * 4, y: 420, button: 'none', buttons: 0, pointerType: 'mouse' })
      await new Promise((r) => setTimeout(r, 30))
    }
    const m = await lireMon(page)
    return { coteMax: m.coteMax[img], frames: m.frames }
  } finally {
    await s.fermer()
  }
}

async function phaseG(j) {
  const r = await gelRepos(URL_TESTE)
  j.cas('G · repos : le 4 096 arrive', 'côté 4 096', r.cote, r.cote === 4096)
  j.cas('G · repos : le niveau posé par BANDES est fidèle (9 blocs sur 3 bandes ≡ oracle)', '≤ 2/255', r.fid, r.fid.max <= 2)
  j.cas('G · repos : travail de téléversement d’une frame (sonde, CPU)', `≤ ${MAX_TELEVERSEMENT_MS} ms`, { teleMax: r.teleMax, finalMax: r.finalMax, bandeMax: r.bandeMax, allocMax: r.allocMax, bandesMaxFrame: r.bandesMaxFrame }, r.teleMax <= MAX_TELEVERSEMENT_MS)
  j.cas('G · repos : excès du plus long tick de téléversement sur la médiane pendant l’arrivée (headless, INDICATIF)', `≤ ${MAX_EXCES_MS} ms`, { exces: r.exces, travail50: r.travail50, travailMax: r.travailMax, framesTele: r.framesTele, excesFrame: r.excesFrame, dtMax: r.dtMax }, r.exces <= MAX_EXCES_MS)
  j.cas('G · repos : zéro erreur console', 0, r.erreurs, r.erreurs === 0)
  const p = await gelPan(URL_TESTE)
  j.cas('G · pan continu : des BANDES posées pendant la navigation, la bascule attend le repos', 'ligneMax > 0, côté < 4 096', p.pendant,
    p.pendant.ligneMax > 0 && p.pendant.coteMax < 4096)
  j.cas('G · pan continu : travail de téléversement d’une frame (sonde, CPU)', `≤ ${MAX_TELEVERSEMENT_MS} ms`, p.pendant.teleMax, p.pendant.teleMax <= MAX_TELEVERSEMENT_MS)
  j.cas('G · pan continu : excès du plus long tick de téléversement (headless, INDICATIF)', `≤ ${MAX_EXCES_MS} ms`, { exces: p.pendant.exces, travail50: p.pendant.travail50, travailMax: p.pendant.travailMax, framesTele: p.pendant.framesTele, excesFrame: p.pendant.excesFrame }, p.pendant.exces <= MAX_EXCES_MS)
  j.cas('G · pan continu : bascule au 4 096 une fois au repos, sans gel', `côté 4 096, excès ≤ ${MAX_EXCES_MS} ms`, p.apres, p.apres.cote === 4096 && p.apres.exces <= MAX_EXCES_MS)
  const a = await gelTrace(URL_TESTE, 'arrivee')
  j.cas('G · tracé (décodage arrivé sous la pointe) : prémisse — la pointe était posée, le niveau est arrivé', 'vrai, attente 4 096', { dessine: a.pendant.dessine, arrive: a.pendant.arrive },
    a.pendant.dessine === true && a.pendant.arrive === 4096)
  j.cas('G · tracé (décodage arrivé sous la pointe) : AUCUNE allocation ni bande tant que la pointe est posée (B1)', '0 allocation, ligne 0, côté < 4 096', a.pendant,
    a.pendant.allocations === 0 && a.pendant.ligneMax === 0 && a.pendant.coteMax < 4096)
  j.cas('G · tracé (décodage arrivé sous la pointe) : bascule au 4 096 après le relâché, sans gel', `côté 4 096, excès ≤ ${MAX_EXCES_MS} ms`, a.apres, a.apres.cote === 4096 && a.apres.exces <= MAX_EXCES_MS)
  const ca = await gelTrace(URL_TESTE, 'arrivee', { allouerEnTrait: true })
  j.cas('G · SABOTAGE allocation pendant le tracé : aucune allocation sous la pointe', '0 allocation', { allocations: ca.pendant.allocations, ligneMax: ca.pendant.ligneMax }, ca.pendant.allocations === 0, { contrePreuve: true })
  const t = await gelTrace(URL_TESTE, 'commence')
  j.cas('G · tracé (remplissage commencé) : prémisse — la pointe était posée, des lignes déjà posées', 'vrai, ligne ≥ 64', { dessine: t.pendant.dessine, ligneDebut: t.pendant.ligneDebut },
    t.pendant.dessine === true && t.pendant.ligneDebut >= 64)
  j.cas('G · tracé (remplissage commencé) : au plus UNE bande par frame DU TRACÉ, le remplissage avance, pas de bascule', '≤ 1 bande/frame tracée (≥ 50 frames), ligneMax > ligneDebut, côté < 4 096', t.pendant,
    t.pendant.framesTrace >= 50 && t.pendant.bandesMaxTrace <= 1 && t.pendant.ligneMax > t.pendant.ligneDebut && t.pendant.coteMax < 4096 && t.pendant.allocations === 0)
  // CONTRE-PREUVE de l'instrument : le régime de tracé ignoré (`basculeEnTrait` :
  // la passe le juge navigation ou repos), les frames tracées DOIVENT voir 2 bandes.
  const tb = await gelTrace(URL_TESTE, 'commence', { basculeEnTrait: true })
  j.cas('G · SABOTAGE régime de tracé ignoré : au plus UNE bande par frame du tracé', '≤ 1', { framesTrace: tb.pendant.framesTrace, bandesMaxTrace: tb.pendant.bandesMaxTrace },
    tb.pendant.bandesMaxTrace <= 1, { contrePreuve: true })
  j.cas('G · tracé : travail de téléversement d’une frame (sonde, CPU)', `≤ ${MAX_TELEVERSEMENT_MS} ms`, { commence: t.pendant.teleMax, arrivee: a.pendant.teleMax }, Math.max(t.pendant.teleMax || 0, a.pendant.teleMax || 0) <= MAX_TELEVERSEMENT_MS)
  j.cas('G · tracé : excès du plus long tick de téléversement (headless, INDICATIF)', `≤ ${MAX_EXCES_MS} ms`, { exces: t.pendant.exces, travail50: t.pendant.travail50, framesTele: t.pendant.framesTele, excesFrame: t.pendant.excesFrame }, t.pendant.exces <= MAX_EXCES_MS)
  j.cas('G · tracé (remplissage commencé) : bascule au 4 096 après le relâché, sans gel', `côté 4 096, excès ≤ ${MAX_EXCES_MS} ms`, t.apres, t.apres.cote === 4096 && t.apres.exces <= MAX_EXCES_MS)
  const sv = await gelSurvol(URL_TESTE)
  j.cas('G · survol (souris SANS bouton, 6 s) : le 4 096 bascule quand même (m5)', 'côté 4 096 pendant le survol', sv, sv.coteMax === 4096)
  const c = await gelRepos(URL_TESTE, { sansBandes: true })
  j.cas('G · SABOTAGE niveau entier en une frame : travail de téléversement ≤ 2 ms', `≤ ${MAX_TELEVERSEMENT_MS} ms`, { teleMax: c.teleMax, dtMax: c.dtMax }, c.teleMax <= MAX_TELEVERSEMENT_MS, { contrePreuve: true })
  j.cas('G · SABOTAGE niveau entier en une frame : excès du plus long tick de téléversement', `≤ ${MAX_EXCES_MS} ms`, { exces: c.exces, travail50: c.travail50, framesTele: c.framesTele, excesFrame: c.excesFrame, dtMax: c.dtMax }, c.exces <= MAX_EXCES_MS, { contrePreuve: true })
  if (URL_TEMOIN) {
    const w = await gelRepos(URL_TEMOIN)
    const ws = await gelSurvol(URL_TEMOIN)
    j.cas('G · TÉMOIN (T3a : le survol comptait comme une entrée) : le 4 096 bascule pendant le survol', 'côté 4 096', ws, ws.coteMax === 4096, { contrePreuve: true })
    j.cas('G · TÉMOIN (T3a, téléversement entier par Pixi) : excès du plus long tick de téléversement à l’arrivée du 4 096', `≤ ${MAX_EXCES_MS} ms`, { exces: w.exces, travail50: w.travail50, framesTele: w.framesTele, excesFrame: w.excesFrame, dtMax: w.dtMax, cote: w.cote }, w.exces <= MAX_EXCES_MS, { contrePreuve: true })
  }
}

/* ─────────────────────────────── B — le budget ─────────────────────────────── */

async function budget(base, n, sab = {}) {
  const s = await nouvelle(base)
  const { page } = s
  try {
    await moniteur(page)
    await sabotage(page, sab)
    const imgs = []
    for (let k = 0; k < n; k++) imgs.push(await poser4k(page, k, k * 2000, 0))
    await viser(page, (n - 1) * 1000, 0, 0.05)
    await attendre(page, `${TRANQUILLE} && r.niveaux.length === ${n} && r.niveaux.every((x) => x.cote >= 256)`, 60000)
    await razMon(page)
    const visites = []
    for (let k = 0; k < n; k++) {
      await viser(page, k * 2000, 0, 8)
      await attendre(page, `${TRANQUILLE} && r.niveaux.find((x) => x.img === ${JSON.stringify(imgs[k])}).cote === 4096`, 40000)
      const r = await page.evaluate(() => window.__mon.dernier)
      visites.push({ k, octetsNiveaux: r.octetsNiveaux ?? r.octetsGpu, evictions: r.evictions ?? null })
    }
    const parcours = await lireMon(page)
    // LA REVISITE de la première : sa vignette tout de suite, puis le 4 096.
    await razMon(page)
    await viser(page, 0, 0, 8)
    const tot = await page.evaluate(([i]) => window.__mon.dernier.niveaux.find((x) => x.img === i).cote, [imgs[0]])
    const vu = await patch(page, 640, 400)
    await attendre(page, `${TRANQUILLE} && r.niveaux.find((x) => x.img === ${JSON.stringify(imgs[0])}).cote === 4096`, 40000)
    const revisite = await lireMon(page)
    // CONVERGENCE : 2 s immobiles.
    await dodo(page, 500)
    const a = await page.evaluate(() => window.__mon.dernier)
    await page.evaluate(() => new Promise((r) => setTimeout(r, 2000)))
    await frame(page, 4)
    const b = await page.evaluate(() => window.__mon.dernier)
    const etat = b
    return {
      visites, picParcours: parcours.picMax, picRevisite: revisite.picMax, coteRevisiteImmediate: tot, vu, papier: s.papier,
      coteRevisite: revisite.cote[imgs[0]],
      convergence: { decodages: b.decodages - a.decodages, bandes: (b.bandes ?? 0) - (a.bandes ?? 0), evictions: (b.evictions ?? 0) - (a.evictions ?? 0) },
      evictions: etat.evictions ?? null, octetsCpu: etat.octetsCpu ?? null,
      hauts: etat.niveaux.filter((x) => x.cote > 256).map((x) => ({ cote: x.cote, copieCpu: x.copieCpu })),
      erreurs: s.consoleErreurs.length,
    }
  } finally {
    await s.fermer()
  }
}

let resultatBudget = null
async function phaseB(j) {
  const r = await budget(URL_TESTE, 10)
  resultatBudget = r
  j.cas('B · 10 images 4 096² visitées : octets GPU des niveaux ≤ 160 Mo à chaque frame (pic)', `≤ ${BUDGET}`, { pic: r.picParcours, visites: r.visites.map((v) => v.octetsNiveaux) }, r.picParcours <= BUDGET)
  j.cas('B · des images ont été ÉVINCÉES (le budget a servi)', '≥ 8', r.evictions, r.evictions >= 8)
  j.cas('B · revisite : l’image évincée s’affiche aussitôt par sa VIGNETTE (jamais de trou)', 'côté 256, pixel ≠ papier', { cote: r.coteRevisiteImmediate, vu: r.vu, papier: r.papier },
    r.coteRevisiteImmediate === 256 && ecart(r.vu, r.papier) > 30)
  j.cas('B · revisite : elle REMONTE au 4 096, pic ≤ 160 Mo', 'côté 4 096', { cote: r.coteRevisite, pic: r.picRevisite }, r.coteRevisite === 4096 && r.picRevisite <= BUDGET)
  j.cas('B · convergence : 2 s immobiles = 0 décodage, 0 bande, 0 éviction', '0 / 0 / 0', r.convergence,
    r.convergence.decodages === 0 && r.convergence.bandes === 0 && r.convergence.evictions === 0)
  j.cas('B · zéro erreur console', 0, r.erreurs, r.erreurs === 0)
  const c = await budget(URL_TESTE, 3, { sansBudget: true })
  j.cas('B · SABOTAGE budget ignoré : pic ≤ 160 Mo', `≤ ${BUDGET}`, c.picParcours, c.picParcours <= BUDGET, { contrePreuve: true })
  if (URL_TEMOIN) {
    const w = await budget(URL_TEMOIN, 3)
    j.cas('B · TÉMOIN (T3a, sans budget) : 3 images 4 096² visitées, octets GPU ≤ 160 Mo', `≤ ${BUDGET}`, w.picParcours, w.picParcours <= BUDGET, { contrePreuve: true })
  }
}

/* ─────────────────────────────── E — la capture ─────────────────────────────── */

/**
 * UNE IMAGE JAMAIS AFFICHÉE ET DEUX EXPORTS (garde T3b, passe 2 — la pose de
 * capture ne fait aucun travail de résidence, m3) : le document est RECHARGÉ avec
 * l'image hors de la vue, puis deux exports « tout le dessin » sans jamais
 * l'afficher. Le premier la rend ABSENTE et la sonde le NOMME ; il demande sa
 * vignette, le second la contient.
 */
const COULEUR_E = [200, 60, 60]
async function capture(base, sab = {}, tickerGele = false) {
  const s = await nouvelle(base)
  const { page } = s
  try {
    const r = await importer(page, png(512, 512, () => [...COULEUR_E, 255], { alpha: false }), 'rouge.png')
    if (!r.ok) throw new Error('import refusé : ' + r.raison)
    const p = await poser(page, { img: r.img, m: [600 / 512, 0, 50000 - 300, 0, 600 / 512, -300, 0, 0, 1], filtre: 'lisse' })
    if (!p.ok) throw new Error('pose refusée : ' + p.raison)
    // L'autosave (800 ms) écrit le document, puis on le RECHARGE.
    await page.evaluate(() => new Promise((q) => setTimeout(q, 2500)))
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null && window.__encre.imagesRendu().vivantes === 1, null, { timeout: 20000 })
    await sabotage(page, sab)
    await dodo(page, 800)
    const avant = await page.evaluate(() => {
      const x = window.__encre.imagesRendu()
      return { vivantes: x.vivantes, cote: x.residence?.niveaux?.[0]?.cote ?? 0, rangee: x.mailles[0]?.rangee ?? null }
    })
    const exporter = async () => {
      const e = await page.evaluate(() => {
        const o = window.__encre.exporter({ cadre: 'tout' })
        const t = window.__encre.exportTaille()
        const px = t ? window.__encre.exportPixel(t.w / 2, t.h / 2) : null
        const x = window.__encre.imagesRendu()
        return { ok: o.ok, refus: o.refus ?? null, taille: t, px, absentes: x.derniereCaptureAbsentes, cumul: x.captureAbsentes }
      })
      return e
    }
    const e1 = await exporter()
    let gel = null
    if (tickerGele) {
      // L'ONGLET MASQUÉ, simulé : le ticker ARRÊTÉ entre les deux captures (rAF
      // gelé), et l'arrivée de la vignette attendue par la sonde (minuterie, pas
      // rAF). Aucune frame ne la montre : seule la pose de capture le peut.
      await page.evaluate(() => window.__encre.app.ticker.stop())
      const t0 = Date.now()
      await page.waitForFunction(() => window.__encre.imagesRendu().residence.niveaux[0].attente === 256, null, { timeout: 20000, polling: 50 })
      gel = { arriveeMs: Date.now() - t0, cote: await page.evaluate(() => window.__encre.imagesRendu().residence.niveaux[0].cote) }
    } else await dodo(page, 1500)
    const e2 = await exporter()
    if (tickerGele) await page.evaluate(() => window.__encre.app.ticker.start())
    return { avant, e1, e2, gel, erreurs: s.consoleErreurs.length, id: p.id }
  } finally {
    await s.fermer()
  }
}

async function phaseE(j) {
  const r = await capture(URL_TESTE)
  j.cas('E · prémisse : rechargée HORS de la vue, l’image n’a jamais eu de niveau', '1 vivante, côté 0, non rangée', r.avant, r.avant.vivantes === 1 && r.avant.cote === 0 && r.avant.rangee === null)
  j.cas('E · 1er export : la sonde NOMME l’image absente', `absentes [${r.id}]`, r.e1, r.e1.ok === true && r.e1.absentes.length === 1 && r.e1.absentes[0] === r.id)
  j.cas('E · 2e export (image toujours jamais affichée) : elle y est, au moins par sa vignette', `centre ≈ ${COULEUR_E}, aucune absente`, r.e2,
    r.e2.ok === true && r.e2.px !== null && ecart(r.e2.px, COULEUR_E) <= 6 && r.e2.absentes.length === 0)
  j.cas('E · zéro erreur console', 0, r.erreurs, r.erreurs === 0)
  const c = await capture(URL_TESTE, { captureSansVignette: true })
  j.cas('E · SABOTAGE la capture ne demande pas la vignette : le 2e export la contient', `centre ≈ ${COULEUR_E}`, c.e2,
    c.e2.ok === true && c.e2.px !== null && ecart(c.e2.px, COULEUR_E) <= 6, { contrePreuve: true })
  const g = await capture(URL_TESTE, {}, true)
  j.cas('E · ticker GELÉ (onglet masqué) : prémisse — la vignette est arrivée sans être montrée', 'attente 256, côté 0', g.gel, g.gel !== null && g.gel.cote === 0)
  j.cas('E · ticker GELÉ : le 2e export la contient (la capture montre les vignettes arrivées)', `centre ≈ ${COULEUR_E}, aucune absente`, g.e2,
    g.e2.ok === true && g.e2.px !== null && ecart(g.e2.px, COULEUR_E) <= 6 && g.e2.absentes.length === 0 && g.erreurs === 0)
  const gc = await capture(URL_TESTE, { captureSansMontrer: true }, true)
  j.cas('E · SABOTAGE ticker gelé, la capture ne montre pas les vignettes arrivées : le 2e export la contient', `centre ≈ ${COULEUR_E}`, { px: gc.e2.px, absentes: gc.e2.absentes },
    gc.e2.ok === true && gc.e2.px !== null && ecart(gc.e2.px, COULEUR_E) <= 6, { contrePreuve: true })
}

/* ─────────────────────────────── A — l'abandon ─────────────────────────────── */

/**
 * L'IMAGE MEURT (⌘Z de sa pose) pendant que son 4 096 est en route (garde T3b,
 * m2). `quand` : 'decodage' (au Worker) ou 'bandes' (texture en remplissage).
 * Le remplissage est abandonné — octets CPU lâchés, réserve rendue, file vide —
 * et le niveau AFFICHÉ reste ; ⇧⌘Z la rend, et le 4 096 revient.
 */
async function abandon(base, quand, sab = {}) {
  const { s, img } = await preparerGel(base, sab)
  const { page } = s
  try {
    await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 8))
    if (quand === 'bandes') await attendre(page, `r.niveaux[0].ligne >= 64`, 30000)
    else await attendre(page, `r.niveaux[0].demande === 4096`, 10000)
    const r0 = await page.evaluate(() => window.__mon.dernier)
    await page.keyboard.press('Meta+z')
    // Le décodage en vol a le temps d'arriver (et d'être jeté).
    await page.evaluate(() => new Promise((r) => setTimeout(r, 2500)))
    await frame(page, 3)
    const vivantes = await page.evaluate(() => window.__encre.imagesRendu().vivantes)
    const r1 = await page.evaluate(() => window.__encre.imagesRendu().residence)
    const mort = {
      vivantes, quand, ligneAvant: r0.niveaux[0].ligne, demandeAvant: r0.niveaux[0].demande,
      enAttente: r1.enAttente, octetsCpu: r1.octetsCpu, octetsReserves: r1.octetsReserves, octetsNiveaux: r1.octetsNiveaux,
      abandons: r1.abandons ?? null, coteAffiche: r1.niveaux[0].cote,
    }
    await page.keyboard.press('Meta+Shift+z')
    await frame(page, 3)
    const revenue = await page.evaluate(() => window.__encre.imagesRendu().vivantes)
    let cote = null
    try {
      await attendre(page, `r.niveaux[0].cote === 4096`, 30000)
      cote = 4096
    } catch {
      cote = (await page.evaluate(() => window.__mon.dernier)).niveaux[0].cote
    }
    return { mort, revenue, cote, erreurs: s.consoleErreurs.length, img }
  } finally {
    await s.fermer()
  }
}

/**
 * MORT + RENAISSANCE DE LA MÊME EMPREINTE DANS LA MÊME TÂCHE (⌘Z puis ⇧⌘Z
 * groupés, la forme de tout transfert « retirer puis rajouter ») en plein
 * remplissage (garde T3b, passe 2) : l'abandon est DIFFÉRÉ à la passe, qui voit
 * l'image vivante — rien n'est jeté, le remplissage continue.
 */
async function renaissance(base, sab = {}) {
  const { s, img } = await preparerGel(base, sab)
  const { page } = s
  try {
    await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 8))
    await attendre(page, `r.niveaux[0].ligne >= 64`, 30000)
    const r0 = await page.evaluate(() => window.__mon.dernier)
    const ops = await page.evaluate(() => {
      const h = window.__encre.history
      const u = h.undo()
      const v = h.redo()
      return { undo: u?.type ?? null, redo: v?.type ?? null, vivantes: window.__encre.imagesRendu().vivantes }
    })
    let cote = null
    try {
      await attendre(page, `r.niveaux[0].cote === 4096`, 30000)
      cote = 4096
    } catch { cote = (await page.evaluate(() => window.__mon.dernier)).niveaux[0].cote }
    const r1 = await page.evaluate(() => window.__mon.dernier)
    return {
      ops, ligneAvant: r0.niveaux[0].ligne, cote, abandons: (r1.abandons ?? NaN) - (r0.abandons ?? 0),
      decodages: r1.decodages - r0.decodages, allocations: (r1.allocations ?? NaN) - (r0.allocations ?? 0), erreurs: s.consoleErreurs.length, img,
    }
  } finally {
    await s.fermer()
  }
}

async function phaseA(j) {
  const rn = await renaissance(URL_TESTE)
  j.cas('A · ⌘Z+⇧⌘Z dans la même tâche en plein remplissage : prémisse — mort puis renaissance', 'add/add, 1 vivante, ligne ≥ 64', rn,
    rn.ops.undo === 'add' && rn.ops.redo === 'add' && rn.ops.vivantes === 1 && rn.ligneAvant >= 64)
  j.cas('A · ⌘Z+⇧⌘Z dans la même tâche : RIEN n’est abandonné, le remplissage continue jusqu’au 4 096', '0 abandon, 0 décodage, 0 allocation, côté 4 096', rn,
    rn.abandons === 0 && rn.decodages === 0 && rn.allocations === 0 && rn.cote === 4096 && rn.erreurs === 0)
  const rc = await renaissance(URL_TESTE, { abandonImmediat: true })
  j.cas('A · SABOTAGE abandon dans la tâche de la mort : rien n’est abandonné', '0 abandon', { abandons: rc.abandons, decodages: rc.decodages }, rc.abandons === 0 && rc.decodages === 0, { contrePreuve: true })
  // Une vignette 256² au plus reste tenue en CPU.
  const vignette = 256 * 256 * 4
  for (const quand of ['decodage', 'bandes']) {
    const r = await abandon(URL_TESTE, quand)
    j.cas(`A · ${quand} : prémisse — l’image est morte (⌘Z) avec son 4 096 en route`, '0 vivante', r.mort,
      r.mort.vivantes === 0 && (quand === 'decodage' ? r.mort.demandeAvant === 4096 : r.mort.ligneAvant >= 64))
    j.cas(`A · ${quand} : remplissage ABANDONNÉ — file vide, réserve rendue, octets CPU = la vignette`, `enAttente 0, réserve 0, CPU ≤ ${vignette}`, r.mort,
      r.mort.enAttente === 0 && r.mort.octetsReserves === 0 && r.mort.octetsCpu <= vignette && r.mort.abandons >= 1)
    j.cas(`A · ${quand} : ⇧⌘Z la rend, et son 4 096 revient`, 'vivante, côté 4 096', { revenue: r.revenue, cote: r.cote }, r.revenue === 1 && r.cote === 4096)
    j.cas(`A · ${quand} : zéro erreur console`, 0, r.erreurs, r.erreurs === 0)
  }
  const c = await abandon(URL_TESTE, 'bandes', { garderMortes: true })
  j.cas('A · SABOTAGE remplissage d’une morte gardé : octets CPU = la vignette', `≤ ${vignette}`, { octetsCpu: c.mort.octetsCpu, enAttente: c.mort.enAttente }, c.mort.octetsCpu <= vignette && c.mort.enAttente === 0, { contrePreuve: true })
}

/* ─────────────────────────────── L — la boucle ─────────────────────────────── */

async function boucle(base, sab = {}) {
  const s = await nouvelle(base)
  const { page } = s
  try {
    await moniteur(page)
    await sabotage(page, sab)
    // Deux 4 096² CÔTE À CÔTE, la couture au centre : visibles ensemble au zoom 8.
    const a = await poser4k(page, 0, -300, 0)
    const b = await poser4k(page, 1, 300, 0)
    await attendre(page, `${TRANQUILLE} && r.niveaux.length === 2 && r.niveaux.every((x) => x.cote >= 256)`)
    await viser(page, 0, 0, 8)
    // Convergence (ou non) : 12 s au plus.
    try {
      await attendre(page, `${TRANQUILLE}`, 12000)
    } catch { /* la boucle ne converge pas : mesuré ci-dessous */ }
    await page.evaluate(() => new Promise((r) => setTimeout(r, 1500)))
    const r0 = await page.evaluate(() => window.__mon.dernier)
    await page.evaluate(() => new Promise((r) => setTimeout(r, 2000)))
    await frame(page, 4)
    const r1 = await page.evaluate(() => window.__mon.dernier)
    const cotes = [a, b].map((i) => r1.niveaux.find((x) => x.img === i).cote).sort((x, y) => y - x)
    return {
      cotes, decodages: r1.decodages - r0.decodages, evictions: r1.evictions - r0.evictions, bornees: r1.demandesBornees,
      logements: (r1.logements ?? NaN) - (r0.logements ?? 0),
      octets: r1.octetsNiveaux,
    }
  } finally {
    await s.fermer()
  }
}

async function phaseL(j) {
  const r = await boucle(URL_TESTE)
  j.cas('L · deux 4 096² visibles ensemble : l’une monte, l’autre est BORNÉE (pas d’éviction d’une visible)', '[4 096, < 4 096], ≤ 160 Mo', r,
    r.cotes[0] === 4096 && r.cotes[1] < 4096 && r.cotes[1] > 256 && r.octets <= BUDGET && r.bornees > 0)
  j.cas('L · 2 s immobiles : 0 décodage, 0 éviction', '0 / 0', { decodages: r.decodages, evictions: r.evictions }, r.decodages === 0 && r.evictions === 0)
  j.cas('L · 2 s immobiles : la borne est MÉMORISÉE — 0 passage par le budget (m4)', '0 logement', r.logements, r.logements === 0)
  const c = await boucle(URL_TESTE, { evincerVisibles: true })
  j.cas('L · SABOTAGE éviction des visibles : 2 s immobiles = 0 décodage', '0', { decodages: c.decodages, evictions: c.evictions, cotes: c.cotes }, c.decodages === 0 && c.evictions === 0, { contrePreuve: true })
}

/* ─────────────────────────────── C — la copie CPU ─────────────────────────────── */

async function phaseC(j) {
  const r = resultatBudget ?? (await budget(URL_TESTE, 2))
  // 10 vignettes 256² au plus : 10 × 256 × 256 × 4.
  const vignettes = 10 * 256 * 256 * 4
  j.cas('C · aucun niveau > 256 ne tient d’octets CPU après la bascule', 'copieCpu faux partout', r.hauts, r.hauts.length > 0 && r.hauts.every((x) => x.copieCpu === false))
  j.cas('C · octets CPU tenus = ceux des vignettes', `≤ ${vignettes}`, r.octetsCpu, r.octetsCpu !== null && r.octetsCpu <= vignettes)
  const s = await nouvelle(URL_TESTE)
  try {
    await moniteur(s.page)
    await sabotage(s.page, { garderCopieCpu: true })
    await poser4k(s.page, 0, 0, 0)
    await attendre(s.page, `${TRANQUILLE} && r.niveaux[0].cote >= 256`)
    await s.page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 8))
    await attendre(s.page, `${TRANQUILLE} && r.niveaux[0].cote === 4096`, 40000)
    const e = await s.page.evaluate(() => window.__mon.dernier)
    j.cas('C · SABOTAGE copie gardée : octets CPU = ceux des vignettes', `≤ ${vignettes}`, { octetsCpu: e.octetsCpu, copieCpu: e.niveaux[0].copieCpu }, e.octetsCpu <= vignettes && e.niveaux[0].copieCpu === false, { contrePreuve: true })
  } finally {
    await s.fermer()
  }
}

/* ─────────────────────────────── X — le contexte perdu ─────────────────────────────── */

async function phaseX(j) {
  const s = await nouvelle(URL_TESTE)
  const { page } = s
  try {
    await moniteur(page)
    await poser4k(page, 0, 0, 0)
    await attendre(page, `${TRANQUILLE} && r.niveaux[0].cote >= 256`)
    await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 8))
    await attendre(page, `${TRANQUILLE} && r.niveaux[0].cote === 4096`, 40000)
    await dodo(page, 500)
    const pre0 = await page.evaluate(() => window.__encre.imagesRendu().prechauffages)
    const avant = await capturer(page, 440, 250, 400, 300)
    const perte = await page.evaluate(async () => {
      const gl = document.querySelector('#app canvas').getContext('webgl2')
      const ext = gl?.getExtension('WEBGL_lose_context')
      if (!ext) return { etat: 'extension absente' }
      const perdu = new Promise((r) => gl.canvas.addEventListener('webglcontextlost', () => r(true), { once: true }))
      const rendu = new Promise((r) => gl.canvas.addEventListener('webglcontextrestored', () => r(true), { once: true }))
      ext.loseContext()
      await perdu
      await new Promise((r) => setTimeout(r, 300))
      ext.restoreContext()
      await rendu
      // L'état JUSTE après la restauration (même tâche que les écouteurs).
      const e = window.__encre.imagesRendu().residence.niveaux[0]
      return { etat: 'restauré', coteJuste: e.cote, vignette: e.vignette }
    })
    await frame(page, 3)
    const vuJuste = await patch(page, 640, 400)
    await attendre(page, `${TRANQUILLE} && r.niveaux[0].cote === 4096`, 40000)
    await dodo(page, 800)
    const pre1 = await page.evaluate(() => window.__encre.imagesRendu().prechauffages)
    const apres = await capturer(page, 440, 250, 400, 300)
    let max = 0
    for (let k = 0; k < avant.px.length; k += 4) max = Math.max(max, Math.abs(avant.px[k] - apres.px[k]), Math.abs(avant.px[k + 1] - apres.px[k + 1]), Math.abs(avant.px[k + 2] - apres.px[k + 2]))
    j.cas('X · contexte perdu puis restauré', 'restauré', perte.etat, perte.etat === 'restauré')
    j.cas('X · juste après : le 4 096 OUBLIÉ, l’image sur sa vignette (jamais blanche)', 'côté 256, pixel ≠ papier', { ...perte, vuJuste, papier: s.papier },
      perte.coteJuste === 256 && ecart(vuJuste, s.papier) > 30)
    j.cas('X · préchauffage des mipmaps REFAIT pour le nouveau contexte', `${pre0} → ${pre0 + 1}`, { pre0, pre1 }, pre0 === 1 && pre1 === 2)
    j.cas('X · le 4 096 remonte (bandes), pixels ≤ 1/255 de l’avant', '≤ 1', max, max <= 1)
    j.cas('X · zéro erreur console (dont « program not valid »)', '[]', s.consoleErreurs.slice(0, 5), s.consoleErreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

await jouer('banc:image-residence — bandes, budget et copie CPU des niveaux d’image (calque-image T3b)', async (j) => {
  if (!URL_TESTE) throw new Error('ENCRE_URL manquant')
  if (PHASES.includes('G')) await phaseG(j)
  if (PHASES.includes('E')) await phaseE(j)
  if (PHASES.includes('A')) await phaseA(j)
  if (PHASES.includes('B')) await phaseB(j)
  if (PHASES.includes('L')) await phaseL(j)
  if (PHASES.includes('C')) await phaseC(j)
  if (PHASES.includes('X')) await phaseX(j)
  if (!URL_TEMOIN) j.nonJoue('G/B · témoins', 'ENCRE_URL_TEMOIN absent — servir HEAD sans la tranche et le passer')
  j.nonJoue('G · coût GPU réel d’une bande de 1 Mio et de generateMipmap 4 096² (≤ 2 / ≤ 3 ms)', 'GPU logiciel en headless — à jouer en Chrome VISIBLE sur l’Air (ENCRE_HEADED=1)')
})
