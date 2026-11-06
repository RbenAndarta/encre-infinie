/**
 * BANC DE LA RÈGLE DE LA GOMME (tranche 4c) — « au relâché, jamais MOINS effacé
 * que l'aperçu ».
 *
 * ═══ POURQUOI UNE MATRICE ET PAS UN SIXIÈME CAS ═══
 *
 * Trois trous en une nuit sur le même mécanisme (A11 : la morsure partielle
 * d'une encre ANCÊTRE qui revient ; C : la bande posée DANS l'encre entre deux
 * sous-points, à fort grossissement ; A13 : l'embout qui EFFLEURE le bord d'un
 * trait épais, ruban T2 dégénéré). Chacun avait son cas vert ailleurs. La règle
 * se tient donc sur le PRODUIT des axes qui les ont fait naître : grossissement
 * × repère × forme du geste — pas sur un geste de reproduction de plus.
 *
 * ═══ LA MÉTRIQUE EST UNE MÉTRIQUE DE FORME (leçon n°161) ═══
 *
 * Trois masques d'encre dans la même fenêtre, par la MÊME capture (le seul
 * instrument qui voie l'aperçu, n°160) : AVANT, PENDANT (geste laissé en cours),
 * APRÈS (relâché). `effacé-pendant = avant ∧ ¬pendant`, `effacé-après = avant ∧
 * ¬après`. Deux assertions, tolérance de FORME annoncée **2 px** (distance de
 * Tchebychev) et **3 px** de résidu isolé (l'anticrénelage d'un bord) :
 *  - **effacé-après ⊇ effacé-pendant** : tout pixel que l'aperçu effaçait à plus
 *    de 2 px de son bord reste effacé (« manque ») ;
 *  - **rien d'effacé hors de la bande** : tout pixel effacé après est à moins de
 *    2 px de ce que l'aperçu effaçait (« excès »).
 * Un total d'encre aurait menti (le frôlement « fidèle à 86-92 % » de la n°161
 * retirait la bonne quantité au mauvais endroit).
 *
 * ⚠️ L'ANNEAU DU CURSEUR de gomme est dessiné sous la pointe : un disque autour
 * du DERNIER point du geste est retiré des trois masques, au même endroit.
 *
 * ═══ LES AXES ═══
 *
 *  - M ∈ {1, 10, 100, 10⁴} : grossissement entre le tracé et le geste. Le trait
 *    est au Stylo technique (largeur constante) dont la taille est choisie pour
 *    que la largeur AFFICHÉE reste traversable quand elle peut l'être ;
 *  - repère : l'encre du MÊME nœud que la gomme, ou d'un nœud ANCÊTRE (tracée à
 *    la racine juste sous 2³², le grossissement ×1,05·M fait basculer la
 *    caméra dans un nœud) ;
 *  - geste : traversée pleine, morsure partielle (un V qui descend jusqu'à
 *    l'axe), bande à l'intérieur de l'encre, embout qui effleure le bord.
 *
 * Plus deux cas hors matrice : **X**, l'encre d'un ancêtre en RÉGIME EXACT
 * (l'« uni » à ×10¹⁵, qu'on ne sait pas découper — la bande doit la tenir), et
 * **P**, la précision insuffisante d'une bande sœur (elle n'est pas posée, et le
 * bilan le DIT). Et une contre-preuve : ⌘Z ramène l'encre, la métrique doit
 * tomber.
 *
 * ⚠️ DEUX CELLULES SONT GÉOMÉTRIQUEMENT IMPOSSIBLES, et elles sont DÉCLARÉES
 * (non jouées) plutôt que sautées : M = 10⁴ × traversée pleine. La brosse la plus
 * fine fait 1 px de dessin, donc 10⁴ px affichés — aucun geste ne la traverse
 * dans une fenêtre de 1 280 px.
 *
 * ⚠️ `?seed=1` : persistance coupée, le document de Reda n'est jamais touché.
 *
 * ⚠️ « LOIN DE L'ORIGINE » NE TIENT PAS À LA RACINE, et c'est MESURÉ : au-delà de
 * `|x|·zoom ≈ 10¹²`, l'origine flottante rebase le monde de la racine (la caméra
 * repasse à x = 0 et l'encre est translatée). La précision d'une bande sœur de
 * RACINE est donc toujours bonne ; celle d'un NŒUD, qui ne se rebase pas, se
 * dégrade si l'on s'y est déplacé loin. C'est ce que le cas P construit.
 */

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

const W = 1280
const H = 800
/** L'abscisse du geste, et l'ordonnée de l'axe du trait (pivot des zooms). */
const XG = 640
const Y_AXE = 400
/** Le point de départ du décor (la racine le rebasera, cf. l'en-tête). */
const LOIN = 5e3
/** Le cas de précision : on se déplace de 10⁶ unités DANS le nœud 1, qui ne se
 * rebase pas — vu depuis le nœud 2, `ulp(10⁶) · 4,4·10⁹ ≈ 1 px`, au-dessus du
 * demi-pixel exigé d'une bande sœur. */
const ECART_NOEUD_P = 1e6
/** Tolérance de FORME, en px écran (distance de Tchebychev), et résidu isolé. */
const TOL_PX = 2
const RESIDU = 3
/** Les trois refus « frontière » (round 3) : un nom par mécanisme, jamais un seul
 * pour trois défauts distincts (n°64). Écrits en toutes lettres, comme au moteur. */
const REFUS_FRONTIERE = {
  transition: 'frontière de découpe partielle (transition)',
  bissection: 'frontière de découpe (jeu de bissection, pas lâche)',
  lisere: 'frontière de découpe (liseré toléré)',
}
/** L'aperçu doit creuser au moins ceci dans la fenêtre : sans morsure, la
 * cellule ne teste rien (garde de prémisse, n°101). */
const MORSURE_MIN = 30
/** Couleur : écart par canal toléré autour de l'encre du trait. */
const TOL_COULEUR = 40
/** Juste sous `2³² ≈ 4,295·10⁹` : le trait ancêtre naît à la racine, et
 * `×1,05·M` fait basculer. */
const Z_SOUS_BORD = 4.2e9
const MARGE_BASCULE = 1.05

const GRANDISSEMENTS = [1, 10, 100, 1e4]
/** Les traversées obliques : [angle avec l'axe du trait (°), taille du Stylo
 * technique, nombre de points du tracé]. Denses (~2,4 px) aux trois angles et
 * deux tailles, plus une LÂCHE (~20 px) — la garde (round 1) a mesuré que la
 * frontière partielle refusait presque toutes les obliques réelles. */
/** Round 2 de la garde : le PAS du trait. Sur un tracé LÂCHE (15 px), le lissage
 * de la ligne centrale arrondit chaque sommet depuis le milieu du segment voisin :
 * une frontière partielle y porte jusqu'à un demi-segment d'erreur (7,5 px) — la
 * découpe doit céder la place à la bande. Sur un tracé DENSE, elle reste.
 * [angle, taille, nombre de points, dab ?]. Rayons ~4 et ~8 (Stylo technique 9
 * et 17). Le dab : une gomme de `E_DAB` posée sur l'axe. */
const E_DAB = 60
const PAS_LACHE = [
  [85, 9, 72, false],
  [85, 17, 72, false],
  [90, 9, 72, true],
  [90, 17, 72, true],
  [85, 9, 450, false],
  [85, 17, 450, false],
  [90, 9, 450, true],
  [90, 17, 450, true],
]
const OBLIQUES = [
  [85, 3, 450],
  [80, 3, 450],
  [70, 3, 450],
  [85, 11, 450],
  [80, 11, 450],
  [70, 11, 450],
  [80, 11, 54],
]
const NOEUDS = ['même nœud', 'ancêtre']
const GESTES = ['pleine', 'partielle', 'intérieur', 'effleure']

/** Taille de Stylo technique par grossissement (pas de 2, min 1) : largeur
 * affichée ≈ taille × M. */
const TAILLE_TRAIT = { 1: 25, 10: 11, 100: 1, 10000: 1 }

/* ─────────────────────────────── outillage ─────────────────────────────── */

const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

const TITRE_GOMME_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'
async function gommePixel(page) {
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_GOMME_PIXEL}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
  return page.evaluate(() => window.__encre.tools.eraserMode)
}

/** Zoom ×`f` vers un point d'écran, sans geste, puis attente de la bascule
 * (une par frame). */
async function zoomer(page, x, y, f) {
  await page.evaluate(
    ([a, b, ff]) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(a, b, ff)
    },
    [x, y, f],
  )
  await dodo(page, 250)
  for (let i = 0; i < 30; i++) {
    const e = await page.evaluate(() => window.__encre.etageCam())
    if (e.zoomLocal < 2 ** 32 && e.zoomLocal >= 2 ** -4) break
    await frame(page, 4)
  }
}

/**
 * LE MASQUE D'ENCRE d'un rectangle, par la CAPTURE — une chaîne de `0`/`1`, un
 * caractère par px écran (la capture peut être en 2×, on lit le pixel
 * correspondant, le contrat de `banc-gomme-destructive`).
 */
async function masque(page, hex, [x0, y0, x1, y1]) {
  const buf = await page.screenshot({ type: 'png', clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } })
  return page.evaluate(
    async ([b64, hx, w, h, tol]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data
      const v = parseInt(hx.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const k = cv.width / w
      let s = ''
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (Math.min(cv.height - 1, Math.round(y * k)) * cv.width + Math.min(cv.width - 1, Math.round(x * k))) * 4
          let m = 0
          for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(d[i + c] - enc[c]))
          s += m <= tol ? '1' : '0'
        }
      }
      return s
    },
    [buf.toString('base64'), hex, x1 - x0, y1 - y0, TOL_COULEUR],
  )
}

/** Le premier et le dernier rang d'encre de la colonne `XG`, dans l'export
 * (le DOCUMENT, sans curseur) — −1 si le bord est hors de l'écran utile. */
const bords = (page, hex) =>
  page.evaluate(
    async ([hx, x, tol]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return { haut: -1, bas: -1 }
      const v = parseInt(hx.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const encre = (y) => {
        const p = E.exportPixel(x, y)
        return p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol
      }
      let haut = -1
      let bas = -1
      for (let y = 70; y < 790; y++) {
        if (encre(y)) {
          if (haut < 0) haut = y
          bas = y
        }
      }
      // Un bord COLLÉ à la fenêtre utile n'est pas un bord : l'encre continue.
      return { haut: haut <= 70 ? -1 : haut, bas: bas >= 789 ? -1 : bas }
    },
    [hex, XG, TOL_COULEUR],
  )

/**
 * LA MÉTRIQUE DE FORME, en node : `manque` = pixels effacés par l'aperçu à plus
 * de `TOL_PX` de son bord et REVENUS après ; `exces` = pixels effacés après à
 * plus de `TOL_PX` de ce que l'aperçu effaçait. `exclu(x, y)` retire le disque
 * de l'anneau du curseur.
 */
function forme(avant, pendant, apres, w, h, exclu) {
  const at = (s, x, y) => x >= 0 && y >= 0 && x < w && y < h && s.charCodeAt(y * w + x) === 49
  const effP = new Uint8Array(w * h)
  const effA = new Uint8Array(w * h)
  let nP = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (exclu(x, y) || !at(avant, x, y)) continue
      if (!at(pendant, x, y)) {
        effP[y * w + x] = 1
        nP++
      }
      if (!at(apres, x, y)) effA[y * w + x] = 1
    }
  }
  const voisin = (m, x, y, v) => {
    for (let dy = -TOL_PX; dy <= TOL_PX; dy++) {
      for (let dx = -TOL_PX; dx <= TOL_PX; dx++) {
        const xx = x + dx
        const yy = y + dy
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue
        if ((m[yy * w + xx] === 1) === v) return true
      }
    }
    return false
  }
  let manque = 0
  let exces = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (exclu(x, y)) continue
      const i = y * w + x
      // Érodé : effacé pendant, et AUCUN voisin non effacé à ±TOL (hors exclusion
      // et hors papier : un voisin sans encre avant n'est pas un bord de bande).
      if (effP[i] === 1 && effA[i] === 0) {
        let interieur = true
        for (let dy = -TOL_PX; dy <= TOL_PX && interieur; dy++) {
          for (let dx = -TOL_PX; dx <= TOL_PX; dx++) {
            const xx = x + dx
            const yy = y + dy
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue
            if (at(avant, xx, yy) && !exclu(xx, yy) && effP[yy * w + xx] === 0) {
              interieur = false
              break
            }
          }
        }
        if (interieur) manque++
      }
      if (effA[i] === 1 && !voisin(effP, x, y, true)) exces++
    }
  }
  return { effaceP: nP, manque, exces }
}

/**
 * UNE CELLULE : décor neuf, trait tracé à `Z0`, grossi ×`F` vers un pivot, geste
 * de gomme, trois masques. Rend la mesure ou `{ impossible: raison }`.
 */
async function cellule(page, cdp, M, noeud, g) {
  const loin = LOIN
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  const ancetre = noeud === 'ancêtre'
  const z0 = ancetre ? Z_SOUS_BORD / M : 1
  const F = ancetre ? M * MARGE_BASCULE : M
  // Décor : la caméra LOIN, à ×1, puis au zoom de tracé `z0` (pivot = le point
  // de l'axe, à l'écran (XG, Y_AXE)).
  await page.evaluate(
    ([L, z, px, py]) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(px, py, 1 / c.tzoom)
      c.x = L
      c.y = L
      c.tx = L
      c.ty = L
      c.zoomAtDirect(px, py, z / c.tzoom)
    },
    [loin, z0, XG, Y_AXE],
  )
  await dodo(page, 250)
  await choisirOutil(page, 'technique')
  const taille = await reglerTaille(page, TAILLE_TRAIT[M])
  // DENSE (450 points, ~2,4 px) — le tracé d'un stylet : sous le grossissement,
  // la gomme contient encore des points (M ≤ 10), donc T1 voit ses sections et T2
  // bissecte ses frontières — c'est là que vit l'embout qui effleure (A13). Plus
  // haut, les points s'écartent de M × 2,4 px et la bande tombe ENTRE eux (C).
  const tracé = segment(100, Y_AXE, 1180, Y_AXE, 450, 0.9)
  const obsT = await obstacle(page, tracé)
  if (obsT !== null) return { impossible: `tracé gêné : ${obsT}` }
  await geste(cdp, tracé, { type: 'pen' })
  await dodo(page, 300)
  const t = await page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
    const s = v[v.length - 1]
    return { id: s.id, nd: s.nd ?? 0, hex: `#${(s.color >>> 0).toString(16).padStart(6, '0')}` }
  })
  const nœudAvant = (await page.evaluate(() => window.__encre.etageCam())).node
  // Le grossissement. Les gestes qui visent le BORD le recentrent en deux temps
  // quand le trait ne tient plus à l'écran (F > 10³) : ×F/100 vers l'axe (le
  // trait fait ~100 px, ses bords sont visibles), mesure du bord, puis ×100 vers
  // lui — un pivot mesuré à ±0,5 px ne fait plus que ±50 px d'écart.
  const auBord = g === 'partielle' || g === 'effleure'
  if (auBord && F > 1000) {
    await zoomer(page, XG, Y_AXE, F / 100)
    const b0 = await bords(page, t.hex)
    if (b0.haut < 0) return { impossible: `bord introuvable avant le dernier ×100 (${JSON.stringify(b0)})` }
    await zoomer(page, XG, b0.haut + 0.5, 100)
  } else if (F !== 1) {
    await zoomer(page, XG, Y_AXE, F)
  }
  const cam = await page.evaluate(() => {
    const e = window.__encre.etageCam()
    return { node: e.node, etage: e.etage, zl: e.zoomLocal }
  })
  const b = await bords(page, t.hex)
  const E = M === 1 && g !== 'pleine' ? 10 : 40
  const r = E / 2
  let pts
  if (g === 'pleine') {
    if (b.haut < 0 || b.bas < 0) return { impossible: `les deux bords doivent être à l’écran (${JSON.stringify(b)})` }
    pts = segment(XG, b.haut - E - 20, XG, b.bas + E + 20, 30, 0.9)
  } else if (g === 'partielle') {
    if (b.haut < 0) return { impossible: `bord haut hors de l’écran (${JSON.stringify(b)})` }
    const fond = b.haut + Math.min(b.bas < 0 ? 200 : (b.bas - b.haut) / 2, 200)
    pts = [...segment(XG - 40, b.haut - E - 20, XG, fond, 15, 0.9), ...segment(XG, fond, XG + 40, b.haut - E - 20, 15, 0.9).slice(1)]
  } else if (g === 'intérieur') {
    // La bande DANS l'encre, sans toucher un bord : l'axe, et une marge de 10 px.
    const haut = b.haut < 0 ? 70 : b.haut
    const bas = b.bas < 0 ? 790 : b.bas
    const yc = (haut + bas) / 2
    if (bas - haut < E + 8) return { impossible: `trait trop étroit pour une bande intérieure (${bas - haut} px)` }
    pts = segment(XG - 60, yc, XG + 60, yc, 20, 0.9)
  } else {
    // EFFLEURE : l'embout de DÉPART déborde le bord haut de 8 px seulement, puis
    // le geste traverse (ou plonge de 250 px si le bord bas est hors écran).
    if (b.haut < 0) return { impossible: `bord haut hors de l’écran (${JSON.stringify(b)})` }
    const fin = b.bas < 0 ? b.haut + 250 : b.bas + E + 20
    pts = segment(XG, b.haut + r - 8, XG, fin, 30, 0.9)
  }
  // Fenêtre : la boîte du geste, élargie de la gomme, bornée à l'écran utile.
  let fx0 = Infinity
  let fy0 = Infinity
  let fx1 = -Infinity
  let fy1 = -Infinity
  for (const [x, y] of pts) {
    fx0 = Math.min(fx0, x)
    fy0 = Math.min(fy0, y)
    fx1 = Math.max(fx1, x)
    fy1 = Math.max(fy1, y)
  }
  const fen = [
    Math.max(10, Math.floor(fx0 - r - 12)),
    Math.max(70, Math.floor(fy0 - r - 12)),
    Math.min(W - 10, Math.ceil(fx1 + r + 12)),
    Math.min(H - 10, Math.ceil(fy1 + r + 12)),
  ]
  const obsG = await obstacle(page, pts)
  if (obsG !== null) return { impossible: `geste gêné : ${obsG}` }
  const mode = await gommePixel(page)
  await reglerTaille(page, E)
  const avant = await masque(page, t.hex, fen)
  await geste(cdp, pts, { type: 'pen', sansRelache: true })
  await frame(page, 3)
  const pendant = await masque(page, t.hex, fen)
  const dernier = pts[pts.length - 1]
  await relacher(cdp, dernier[0], dernier[1], 'pen')
  await dodo(page, 700)
  const apres = await masque(page, t.hex, fen)
  const bilan = await page.evaluate(() => window.__encre.gomme())
  const doc = await page.evaluate((id) => {
    const E = window.__encre
    const v = E.strokes.filter((s) => !s.deleted)
    return {
      parent: v.some((s) => s.id === id),
      bandes: v.filter((s) => s.erase).map((s) => s.nd ?? 0),
      morceaux: v.filter((s) => s.id > id && !s.erase).map((s) => s.nd ?? 0),
    }
  }, t.id)
  const w = fen[2] - fen[0]
  const h = fen[3] - fen[1]
  const ex = dernier[0] - fen[0]
  const ey = dernier[1] - fen[1]
  const R2 = (r + 8) * (r + 8)
  const exclu = (x, y) => (x - ex) * (x - ex) + (y - ey) * (y - ey) <= R2
  const f = forme(avant, pendant, apres, w, h, exclu)
  return { M, noeud, g, taille, E, nœudAvant, cam, t, b, mode, fen, f, bilan, doc, avant, pendant, w, h, exclu }
}

/**
 * LE CAS P — un ancêtre NON racine dont les coordonnées sont grandes : racine →
 * nœud 1 (×1,05 au-dessus de 4,2·10⁹), un petit trait de plafond (la butée du
 * document ne s'ouvre que sous de l'encre), 10⁶ unités de déplacement DANS le
 * nœud 1, le trait à ×4,2·10⁸ local, puis ×10,5 : la caméra passe au nœud 2 et le
 * trait est l'encre d'un ancêtre dont la bande sœur serait posée à ~1 px près.
 */
async function celluleP(page, cdp) {
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  await page.evaluate(
    ([px, py]) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(px, py, 4.2e9 / c.tzoom)
    },
    [XG, Y_AXE],
  )
  await dodo(page, 250)
  await zoomer(page, XG, Y_AXE, MARGE_BASCULE)
  await choisirOutil(page, 'technique')
  await reglerTaille(page, 11)
  await geste(cdp, segment(120, 720, 220, 720, 10, 0.9), { type: 'pen' })
  await dodo(page, 250)
  const zl = (await page.evaluate(() => window.__encre.etageCam())).zoomLocal
  await page.evaluate(
    (d) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.panDirect(d, 0)
    },
    ECART_NOEUD_P * zl,
  )
  await dodo(page, 250)
  await zoomer(page, XG, Y_AXE, 4.2e8 / zl)
  const tracé = segment(100, Y_AXE, 1180, Y_AXE, 450, 0.9)
  await geste(cdp, tracé, { type: 'pen' })
  await dodo(page, 300)
  const t = await page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
    const s = v[v.length - 1]
    return { id: s.id, nd: s.nd ?? 0, ox: s.originX, hex: `#${(s.color >>> 0).toString(16).padStart(6, '0')}` }
  })
  await zoomer(page, XG, Y_AXE, 10 * MARGE_BASCULE)
  const cam = await page.evaluate(() => window.__encre.etageCam().node)
  const b = await bords(page, t.hex)
  if (b.haut < 0) return { impossible: `bord haut hors de l’écran (${JSON.stringify(b)})` }
  const E = 40
  const fond = b.haut + Math.min(b.bas < 0 ? 200 : (b.bas - b.haut) / 2, 200)
  const pts = [...segment(XG - 40, b.haut - E - 20, XG, fond, 15, 0.9), ...segment(XG, fond, XG + 40, b.haut - E - 20, 15, 0.9).slice(1)]
  await gommePixel(page)
  await reglerTaille(page, E)
  // La forme aussi, À TITRE D'INFORMATION (non assertée) : sans bande sœur,
  // l'encre de l'ancêtre ne tient que si le champ du nœud de la gomme est rendu
  // avant le sien — un ordre entre champs que rien ne garantissait (`fieldFor`) ;
  // depuis A89b (champs de nœud hébergés), toutes les bandes du calque précèdent
  // toute encre : la forme y devrait tenir, sans que le cas l'asserte.
  const fen = [XG - 80, Math.max(70, b.haut - E - 40), XG + 80, Math.min(H - 10, fond + E)]
  const avant = await masque(page, t.hex, fen)
  await geste(cdp, pts, { type: 'pen', sansRelache: true })
  await frame(page, 3)
  const pendant = await masque(page, t.hex, fen)
  const dernier = pts[pts.length - 1]
  await relacher(cdp, dernier[0], dernier[1], 'pen')
  await dodo(page, 700)
  const apres = await masque(page, t.hex, fen)
  const w = fen[2] - fen[0]
  const h = fen[3] - fen[1]
  const ex = dernier[0] - fen[0]
  const ey = dernier[1] - fen[1]
  const f = forme(avant, pendant, apres, w, h, (x, y) => (x - ex) ** 2 + (y - ey) ** 2 <= (E / 2 + 8) ** 2)
  const bilan = await page.evaluate(() => window.__encre.gomme())
  const bandes = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.erase).map((s) => s.nd ?? 0))
  return { t, cam, bilan, bandes, f }
}

/**
 * LE CAS X — l'encre d'un ancêtre en RÉGIME EXACT (arête, « uni »). Un trait
 * épais au Pinceau à la racine, puis une plongée DANS son encre jusqu'à ×10¹⁵
 * (un petit trait de plafond à ×10¹⁰ ouvre la butée) : zoomₐ > 2⁴⁸, la caméra
 * est au nœud 1, l'écran entier est l'uni de ce trait, rendu par son arête. On
 * ne sait pas le découper ; la bande doit rester, et TENIR cette encre. La
 * fenêtre est large, pour que l'excès se mesure hors de la bande.
 */
async function celluleExacte(page, cdp) {
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  await page.evaluate(
    ([L, px, py]) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(px, py, 1 / c.tzoom)
      c.x = L
      c.y = L
      c.tx = L
      c.ty = L
    },
    [LOIN, XG, Y_AXE],
  )
  await dodo(page, 250)
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 30)
  await geste(cdp, segment(200, Y_AXE, 1100, Y_AXE, 45, 0.9), { type: 'pen' })
  await dodo(page, 300)
  const t = await page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
    const s = v[v.length - 1]
    return { id: s.id, nd: s.nd ?? 0, hex: `#${(s.color >>> 0).toString(16).padStart(6, '0')}` }
  })
  for (let k = 0; k < 5; k++) await zoomer(page, XG, Y_AXE, 100)
  await geste(cdp, segment(100, 700, 200, 700, 6, 0.9), { type: 'pen' })
  await dodo(page, 250)
  for (let k = 0; k < 5; k++) await zoomer(page, XG, Y_AXE, 10)
  const cam = await page.evaluate(() => {
    const e = window.__encre.etageCam()
    return { node: e.node, zoomTotal: e.zoomTotal, aretes: window.__encre.reancrage().aretes }
  })
  const E = 40
  const pts = segment(XG, 250, XG, 580, 25, 0.9)
  const fen = [340, 120, 940, 700]
  await gommePixel(page)
  await reglerTaille(page, E)
  const avant = await masque(page, t.hex, fen)
  await geste(cdp, pts, { type: 'pen', sansRelache: true })
  await frame(page, 3)
  const pendant = await masque(page, t.hex, fen)
  const dernier = pts[pts.length - 1]
  await relacher(cdp, dernier[0], dernier[1], 'pen')
  await dodo(page, 700)
  const apres = await masque(page, t.hex, fen)
  const w = fen[2] - fen[0]
  const h = fen[3] - fen[1]
  const ex = dernier[0] - fen[0]
  const ey = dernier[1] - fen[1]
  const f = forme(avant, pendant, apres, w, h, (x, y) => (x - ex) ** 2 + (y - ey) ** 2 <= (E / 2 + 8) ** 2)
  const bilan = await page.evaluate(() => window.__encre.gomme())
  return { t, cam, f, bilan }
}

/**
 * X BIS (A89b, garde du 05/11 ; soldé par l'hébergement des champs de nœud,
 * `banc:ordre-champs`) — L'ORDRE d'une arête face à un translucide PLUS
 * RÉCENT de son ancêtre qui n'est PAS en arête. Racine : un Pinceau de 30 px à
 * ×1 (l'encre ancienne) ; à ×10⁶ (toujours le nœud 0), un Surligneur vertical
 * qui le traverse (récent ; à ×10¹⁵ son zoomₐ n'est que 10⁹ : loupe f64, pas
 * arête) ; plongée à ×10¹⁵ au croisement. L'écran entier est alors « surligneur
 * sur pinceau » : un point loin de l'interface doit être SOMBRE (le glacis sur
 * l'encre), jamais clair (le surligneur sur le PAPIER = l'arête rejetée).
 */
async function celluleXbis(page, cdp) {
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  await page.evaluate(
    ([L, px, py]) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(px, py, 1 / c.tzoom)
      c.x = L
      c.y = L
      c.tx = L
      c.ty = L
    },
    [LOIN, XG, Y_AXE],
  )
  await dodo(page, 250)
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 30)
  await geste(cdp, segment(200, Y_AXE, 1100, Y_AXE, 45, 0.9), { type: 'pen' })
  await dodo(page, 300)
  for (let k = 0; k < 3; k++) await zoomer(page, XG, Y_AXE, 100)
  await choisirOutil(page, 'surligneur')
  await geste(cdp, segment(XG, 150, XG, 650, 30, 0.9), { type: 'pen' })
  await dodo(page, 300)
  const traits = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && !s.erase).slice(-2).map((s) => ({ nd: s.nd ?? 0, alpha: s.alpha })))
  for (let k = 0; k < 2; k++) await zoomer(page, XG, Y_AXE, 100)
  for (let k = 0; k < 5; k++) await zoomer(page, XG, Y_AXE, 10)
  await dodo(page, 500)
  const cam = await page.evaluate(() => {
    const e = window.__encre.etageCam()
    return { node: e.node, zoomTotal: e.zoomTotal, aretes: window.__encre.reancrage().aretes }
  })
  const buf = await page.screenshot({ type: 'png', clip: { x: 900, y: 380, width: 8, height: 8 } })
  const lum = await page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    let s = 0
    for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    return Math.round(s / (d.length / 4))
  }, buf.toString('base64'))
  return { traits, cam, lum }
}

/**
 * LES TRAVERSÉES OBLIQUES (round 1 de la garde, B1) — le geste réel n'est jamais
 * exactement perpendiculaire au trait. Racine, ×1, Stylo technique de `taille`
 * px, `n` points, gomme de 40 px en ligne droite qui traverse le trait à
 * `theta` degrés de son axe (90° = perpendiculaire), avec de la marge des deux
 * côtés. Même métrique de FORME que la matrice, et le MÉCANISME au bilan.
 */
async function celluleOblique(page, cdp, theta, taille, n, dab = false) {
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  await page.evaluate(
    ([L, px, py]) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(px, py, 1 / c.tzoom)
      c.x = L
      c.y = L
      c.tx = L
      c.ty = L
    },
    [LOIN, XG, Y_AXE],
  )
  await dodo(page, 250)
  await choisirOutil(page, 'technique')
  const t0 = await reglerTaille(page, taille)
  await geste(cdp, segment(100, Y_AXE, 1180, Y_AXE, n, 0.9), { type: 'pen' })
  await dodo(page, 300)
  const t = await page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
    const s = v[v.length - 1]
    return { id: s.id, hex: `#${(s.color >>> 0).toString(16).padStart(6, '0')}` }
  })
  const b = await bords(page, t.hex)
  // Un DAB : une gomme large posée presque sur place, centrée sur l'axe — son
  // bord est un ARC qui traverse toute la largeur du trait.
  const E = dab ? E_DAB : 40
  const rad = (theta * Math.PI) / 180
  const demi = ((b.bas - b.haut) / 2 + E + 40) / Math.sin(rad)
  const dx = dab ? 2.5 : Math.cos(rad) * demi
  const dy = dab ? 0 : Math.sin(rad) * demi
  const pts = dab ? segment(XG - dx, Y_AXE, XG + dx, Y_AXE, 4, 0.9) : segment(XG - dx, Y_AXE - dy, XG + dx, Y_AXE + dy, 30, 0.9)
  const fen = dab
    ? [XG - E, Math.max(70, b.haut - 30), XG + E, Math.min(H - 10, b.bas + 30)]
    : [XG - Math.ceil(Math.abs(dx)) - 40, Math.max(70, b.haut - 30), XG + Math.ceil(Math.abs(dx)) + 40, Math.min(H - 10, b.bas + 30)]
  await gommePixel(page)
  await reglerTaille(page, E)
  const avant = await masque(page, t.hex, fen)
  await geste(cdp, pts, { type: 'pen', sansRelache: true })
  await frame(page, 3)
  const pendant = await masque(page, t.hex, fen)
  const dernier = pts[pts.length - 1]
  await relacher(cdp, dernier[0], dernier[1], 'pen')
  await dodo(page, 700)
  const apres = await masque(page, t.hex, fen)
  const w = fen[2] - fen[0]
  const h = fen[3] - fen[1]
  const ex = dernier[0] - fen[0]
  const ey = dernier[1] - fen[1]
  // L'anneau du curseur : un DISQUE autour du dernier point pour un geste qui
  // finit loin du trait ; pour un DAB il est SUR le bord de l'entaille, donc on
  // retire l'ANNEAU (rayon de la gomme ± 4 px) et on garde le cœur et le dehors.
  const exclu = dab
    ? (x, y) => Math.abs(Math.hypot(x - ex, y - ey) - E / 2) <= 4
    : (x, y) => (x - ex) ** 2 + (y - ey) ** 2 <= (E / 2 + 8) ** 2
  const f = forme(avant, pendant, apres, w, h, exclu)
  const bilan = await page.evaluate(() => window.__encre.gomme())
  return { theta, taille: t0, n, b, f, bilan, dab }
}

/**
 * B3 — UNE BANDE SŒUR NE VA QU'À UN ANCÊTRE DONT L'ENCRE EST MORDUE. Un « L »
 * tracé à la racine (sa bbox couvre la gomme, son encre n'y passe pas), bascule
 * ×1,05 dans un nœud, un trait épais dans CE nœud, puis un V qui ne mord que sa
 * moitié haute : le geste est refusé (morsure partielle). L'ancêtre n'a qu'un
 * candidat de BBOX — il ne doit PAS recevoir de bande.
 */
async function celluleB3(page, cdp) {
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  await page.evaluate(
    ([px, py, z]) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(px, py, z / c.tzoom)
    },
    [XG, Y_AXE, Z_SOUS_BORD],
  )
  await dodo(page, 250)
  await choisirOutil(page, 'technique')
  await reglerTaille(page, 5)
  // Le L : haut puis droite — sa bbox englobe le centre de l'écran, pas son encre.
  const L = [...segment(100, 200, 1180, 200, 60, 0.9), ...segment(1180, 200, 1180, 700, 30, 0.9).slice(1)]
  await geste(cdp, L, { type: 'pen' })
  await dodo(page, 300)
  await zoomer(page, XG, Y_AXE, MARGE_BASCULE)
  await reglerTaille(page, 25)
  await geste(cdp, segment(100, Y_AXE, 1180, Y_AXE, 450, 0.9), { type: 'pen' })
  await dodo(page, 300)
  const cam = await page.evaluate(() => window.__encre.etageCam().node)
  const E = 20
  const pts = [...segment(XG - 30, Y_AXE - 40, XG, Y_AXE, 12, 0.9), ...segment(XG, Y_AXE, XG + 30, Y_AXE - 40, 12, 0.9).slice(1)]
  await gommePixel(page)
  await reglerTaille(page, E)
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 700)
  const bilan = await page.evaluate(() => window.__encre.gomme())
  const bandes = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.erase).map((s) => s.nd ?? 0))
  const encre = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && !s.erase).map((s) => s.nd ?? 0))
  return { cam, bilan, bandes, encre }
}

/**
 * S1 — UNE BANDE GARDÉE QUI DEVIENT LOUPE. Trait épais à la racine, gomme qui
 * FRÔLE son bord haut sur toute sa longueur (refus → bande gardée), puis ×10³
 * vers un point à 10³ px du premier point de la bande : elle passe en loupe
 * (A ≈ 10⁶ px). Deux pivots : dans la bande AU-DESSUS de l'encre (le papier doit
 * rester papier — pas un mesh NOIR) et dans la bande SUR l'encre (le trou doit
 * tenir). Mesuré avant le correctif : écran entier noir.
 */
async function celluleS1(page, cdp, yPivot) {
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  await page.evaluate(
    ([L, px, py]) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(px, py, 1 / c.tzoom)
      c.x = L
      c.y = L
      c.tx = L
      c.ty = L
    },
    [LOIN, XG, Y_AXE],
  )
  await dodo(page, 250)
  await choisirOutil(page, 'technique')
  await reglerTaille(page, 25)
  await geste(cdp, segment(100, Y_AXE, 1180, Y_AXE, 450, 0.9), { type: 'pen' })
  await dodo(page, 300)
  const hex = await page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
    return `#${(v[v.length - 1].color >>> 0).toString(16).padStart(6, '0')}`
  })
  await gommePixel(page)
  await reglerTaille(page, 20)
  await geste(cdp, segment(100, Y_AXE - 10, 1180, Y_AXE - 10, 60, 0.9), { type: 'pen' })
  await dodo(page, 600)
  const bilan = await page.evaluate(() => window.__encre.gomme())
  // Un outil sans anneau sous la mesure.
  await choisirOutil(page, 'technique')
  await zoomer(page, 1100, yPivot, 1000)
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.panDirect(1, 0)
    c.panDirect(-1, 0)
  })
  await dodo(page, 500)
  const bande = await page.evaluate(() => {
    const b = window.__encre.strokes.filter((x) => !x.deleted && x.erase).pop()
    return b === undefined ? null : { loupe: b.loupe === true, mesh: b.mesh !== null }
  })
  const centre = await masque(page, hex, [XG - 40, Y_AXE - 40, XG + 40, Y_AXE + 40])
  let encre = 0
  for (let k = 0; k < centre.length; k++) if (centre.charCodeAt(k) === 49) encre++
  return { bilan, bande, encre, aire: centre.length }
}

const resume = (c) =>
  `effacé pendant ${c.f.effaceP} px · manque ${c.f.manque} · excès ${c.f.exces} · ` +
  `node ${c.nœudAvant}→${c.cam.node} · trait nd ${c.t.nd} · bords ${c.b.haut}/${c.b.bas} · ` +
  `${c.bilan.materialisee ? `découpe (coupes ${c.bilan.coupes})` : `bande (${c.bilan.refus})`} · ` +
  `bandes nd ${JSON.stringify(c.doc.bandes)}` +
  (c.bilan.soeursNoeuds !== undefined ? ` · sœurs de nœud ${c.bilan.soeursNoeuds}` : '')

await jouer('BANC DE LA RÈGLE DE LA GOMME (4c) — jamais moins effacé que l’aperçu', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H })
  try {
    let contrePreuveJouee = false
    /**
     * LES OBLIQUES — la forme d'abord (jamais moins ni plus effacé que l'aperçu),
     * et le mécanisme ensuite : une découpe n'est autorisée que si l'erreur de sa
     * frontière, annoncée au bilan en px écran, tient dans la tolérance.
     */
    let obliquesFinesDecoupees = 0
    for (const [theta, taille, n] of OBLIQUES) {
      const o = await celluleOblique(page, cdp, theta, taille, n)
      const err = typeof o.bilan.erreurFrontierePx === 'number' ? o.bilan.erreurFrontierePx : null
      // LE MÉCANISME, cohérent avec la mesure que le moteur PUBLIE : une découpe
      // n'a qu'une erreur de frontière ≤ tolérance et aucun liseré ; un refus
      // « liseré » lève `lisereTolere` ; les deux autres refus « frontière » ont
      // une erreur > tolérance ; les autres refus (T1) ne dépendent pas d'elle.
      const coherent =
        err !== null &&
        (o.bilan.materialisee
          ? err <= TOL_PX && o.bilan.lisereTolere === false
          : o.bilan.refus === REFUS_FRONTIERE.lisere
            ? o.bilan.lisereTolere === true
            : o.bilan.refus === REFUS_FRONTIERE.transition || o.bilan.refus === REFUS_FRONTIERE.bissection
              ? err > TOL_PX
              : true)
      if (taille <= 3 && n >= 450 && o.bilan.materialisee) obliquesFinesDecoupees++
      j.cas(
        `oblique ${theta}° · trait ${o.taille} px · ${n} points`,
        `aperçu qui mord ; manque ≤ ${RESIDU} et excès ≤ ${RESIDU} ; découpe ⇔ erreur de frontière ≤ ${TOL_PX} px (publiée au bilan)`,
        `bords ${o.b.haut}/${o.b.bas} · effacé pendant ${o.f.effaceP} px · manque ${o.f.manque} · excès ${o.f.exces} · ${o.bilan.materialisee ? `découpe (coupes ${o.bilan.coupes})` : `bande (${o.bilan.refus})`} · erreur de frontière ${err === null ? 'NON PUBLIÉE' : err.toFixed(2) + ' px'}`,
        o.f.effaceP >= MORSURE_MIN && o.f.manque <= RESIDU && o.f.exces <= RESIDU && coherent,
      )
    }
    /**
     * LE PAS LÂCHE (round 2) : la forme d'abord, puis le mécanisme — sur 72 points
     * (15 px de pas), une frontière partielle est une BANDE ; sur 450 points, une
     * découpe n'a d'erreur de frontière que ≤ tolérance (ou T1 refuse avant).
     */
    for (const [theta, taille, n, dab] of PAS_LACHE) {
      const o = await celluleOblique(page, cdp, theta, taille, n, dab)
      const err = typeof o.bilan.erreurFrontierePx === 'number' ? o.bilan.erreurFrontierePx : null
      const lache = n < 100
      const mecanisme = lache
        ? o.bilan.materialisee === false && o.bilan.refus === REFUS_FRONTIERE.transition && err > TOL_PX
        : err !== null && (o.bilan.materialisee ? err <= TOL_PX && o.bilan.lisereTolere === false : true)
      j.cas(
        `pas ${lache ? 'LÂCHE (15 px)' : 'dense'} · ${dab ? `dab ${E_DAB} px` : `oblique ${theta}°`} · trait ${o.taille} px`,
        `aperçu qui mord ; manque ≤ ${RESIDU} et excès ≤ ${RESIDU} ; ${lache ? 'BANDE, cause « transition » (demi-segment > 2 px)' : `découpe ⇔ erreur ≤ ${TOL_PX} px`}`,
        `bords ${o.b.haut}/${o.b.bas} · effacé pendant ${o.f.effaceP} px · manque ${o.f.manque} · excès ${o.f.exces} · ${o.bilan.materialisee ? `découpe (coupes ${o.bilan.coupes})` : `bande (${o.bilan.refus})`} · erreur de frontière ${err === null ? 'NON PUBLIÉE' : err.toFixed(2) + ' px'}`,
        o.f.effaceP >= MORSURE_MIN && o.f.manque <= RESIDU && o.f.exces <= RESIDU && mecanisme,
      )
    }
    // B1 lui-même : refuser TOUTE frontière partielle refusait les obliques fines
    // et denses que la découpe rendait juste (manque 0, excès 0 sur 1797fe0).
    j.cas(
      'les obliques FINES et DENSES ne sont pas toutes refusées (B1)',
      'au moins une découpe parmi les trois obliques du trait de 3 px à 450 points',
      `${obliquesFinesDecoupees} découpe(s) sur 3`,
      obliquesFinesDecoupees >= 1,
    )
    if (process.env.ENCRE_REGLE === 'obliques') return
    for (const M of GRANDISSEMENTS) {
      for (const noeud of NOEUDS) {
        for (const g of GESTES) {
          const nom = `M=${M} · ${noeud} · ${g}`
          const c = await cellule(page, cdp, M, noeud, g)
          if (c.impossible !== undefined) {
            j.nonJoue(nom, `géométriquement impossible : ${c.impossible}`)
            continue
          }
          const premisse =
            c.mode === 'pixel' &&
            c.f.effaceP >= MORSURE_MIN &&
            (noeud === 'ancêtre' ? c.cam.node !== 0 && c.t.nd === 0 : c.cam.node === c.t.nd)
          j.cas(
            nom,
            `aperçu qui mord (≥ ${MORSURE_MIN} px), repère ${noeud === 'ancêtre' ? 'ANCÊTRE (caméra dans un nœud, trait à la racine)' : 'identique'} ; manque ≤ ${RESIDU} et excès ≤ ${RESIDU} (tol. ${TOL_PX} px)`,
            resume(c),
            premisse && c.f.manque <= RESIDU && c.f.exces <= RESIDU,
          )
          /**
           * CONTRE-PREUVE — la métrique sait-elle dire « l'encre est revenue » ?
           * Sur la première cellule jouée qui passe, ⌘Z RAMÈNE l'encre : la même
           * métrique, appliquée à (avant, pendant, après-⌘Z), DOIT tomber.
           */
          if (!contrePreuveJouee && c.f.effaceP >= MORSURE_MIN) {
            contrePreuveJouee = true
            await page.keyboard.press('Meta+z')
            await dodo(page, 500)
            const ramene = await masque(page, c.t.hex, c.fen)
            const f2 = forme(c.avant, c.pendant, ramene, c.w, c.h, c.exclu)
            j.cas(
              `CP · ${nom} puis ⌘Z : l’encre REVIENT, la métrique doit le voir`,
              `manque > ${RESIDU}`,
              `manque ${f2.manque} · excès ${f2.exces}`,
              f2.manque <= RESIDU,
              { contrePreuve: true },
            )
          }
        }
      }
    }
    /**
     * P — LA PRÉCISION INSUFFISANTE SE DIT. Décor à 10⁷ : au bord de la bascule,
     * `ulp(x)·zoom` de la racine vaut ~8 px, une bande sœur y serait posée à côté
     * de l'aperçu. Elle n'est PAS posée, et le bilan le NOMME : pas d'encre qui
     * revient en silence.
     */
    const p = await celluleP(page, cdp)
    if (p.impossible !== undefined) j.nonJoue('P · précision insuffisante', p.impossible)
    else
      j.cas(
        'P · précision insuffisante (ancêtre à 10⁶ unités de son origine) : la bande sœur n’y est pas posée, et le bilan le DIT',
        `trait à nd 1 (origine ≥ 5·10⁵), caméra au nœud 2 ; refus non nul, \`noeudsImprecis\` ≥ 1, aucune bande à nd ${p.t?.nd}`,
        `trait nd ${p.t.nd} (origine ${p.t.ox.toExponential(2)}) · caméra ${p.cam} · bandes nd ${JSON.stringify(p.bandes)} · bilan ${JSON.stringify(p.bilan)} · forme (info) effacé ${p.f.effaceP} px, manque ${p.f.manque}, excès ${p.f.exces}`,
        p.t.nd === 1 &&
          Math.abs(p.t.ox) >= 5e5 &&
          p.cam !== 1 &&
          p.bilan.refus !== null &&
          (p.bilan.noeudsImprecis ?? 0) >= 1 &&
          !p.bandes.includes(p.t.nd),
      )
    const b3 = await celluleB3(page, cdp)
    j.cas(
      'B3 · un ancêtre qui n’a qu’un candidat de BBOX ne reçoit PAS de bande sœur',
      'geste refusé, caméra dans un nœud, encre à nd 0 et au nœud ; bandes seulement au nœud de la gomme',
      `caméra ${b3.cam} · encre nd ${JSON.stringify(b3.encre)} · bandes nd ${JSON.stringify(b3.bandes)} · bilan ${JSON.stringify(b3.bilan)}`,
      b3.cam !== 0 &&
        b3.encre.includes(0) &&
        b3.bilan.refus !== null &&
        b3.bandes.length >= 1 &&
        b3.bandes.every((nd) => nd === b3.cam),
    )
    for (const [nom, y] of [['au-dessus de l’encre (papier dans la bande)', Y_AXE - 16], ['sur l’encre sous la bande (le trou)', Y_AXE - 8]]) {
      const s1 = await celluleS1(page, cdp, y)
      j.cas(
        `S1 · une bande gardée devenue LOUPE ne peint pas et tient son trou — pivot ${nom}`,
        'bande refusée puis en loupe ; aucune encre dans les 80 × 80 px du centre',
        `bilan ${s1.bilan.materialisee ? 'découpe' : `bande (${s1.bilan.refus})`} · bande ${JSON.stringify(s1.bande)} · encre au centre ${s1.encre}/${s1.aire}`,
        s1.bilan.materialisee === false && s1.bande !== null && s1.bande.loupe === true && s1.encre === 0,
      )
    }
    const x = await celluleExacte(page, cdp)
    j.cas(
      'X · encre d’un ancêtre en RÉGIME EXACT (uni, ×10¹⁵) : la bande reste et la TIENT',
      `trait à nd 0, caméra hors racine, ≥ 1 arête active, aperçu qui mord (≥ ${MORSURE_MIN} px) ; refus « régime exact » ; manque ≤ ${RESIDU} et excès ≤ ${RESIDU}`,
      `trait nd ${x.t.nd} · caméra ${x.cam.node} (zoom ${x.cam.zoomTotal.toExponential(1)}, arêtes ${x.cam.aretes}) · effacé pendant ${x.f.effaceP} px · manque ${x.f.manque} · excès ${x.f.exces} · bilan ${JSON.stringify(x.bilan)}`,
      x.t.nd === 0 &&
        x.cam.node !== 0 &&
        x.cam.aretes >= 1 &&
        x.f.effaceP >= MORSURE_MIN &&
        typeof x.bilan.refus === 'string' &&
        x.bilan.refus.includes('régime exact') &&
        x.f.manque <= RESIDU &&
        x.f.exces <= RESIDU,
    )
    const xb = await celluleXbis(page, cdp)
    j.cas(
      'prémisse · X bis · pinceau ancien et surligneur récent à la racine, caméra en arête',
      'deux traits nd 0, le second translucide ; caméra hors racine, ≥ 1 arête',
      `${JSON.stringify(xb.traits)} · caméra ${xb.cam.node} (zoom ${xb.cam.zoomTotal.toExponential(1)}, arêtes ${xb.cam.aretes})`,
      xb.traits.length === 2 && xb.traits.every((s) => s.nd === 0) && xb.traits[1].alpha < 1 && xb.cam.node !== 0 && xb.cam.aretes >= 1,
    )
    j.cas(
      'X bis · arête ancienne sous un surligneur récent de l’ancêtre (loupe f64) : le glacis, pas le papier',
      'luminance moyenne ≤ 100 (surligneur sur l’encre)',
      `luminance ${xb.lum}`,
      xb.lum <= 100,
    )
    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
