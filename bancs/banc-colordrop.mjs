/**
 * BANC DU GESTE DU POT DE PEINTURE (ColorDrop, tranche T4 — `docs/remplissage/spec.md`).
 *
 * Le geste est JOUÉ, jamais simulé : appui sur la pastille `#btn-couleur` par un
 * pointeur de confiance (CDP), glisser à cadence de main (un mouvement toutes les
 * 16 ms), relâché dans une forme fermée tracée par le même pointeur. L'aplat se
 * lit au DOCUMENT (`__encre.aplat`, `strokes[]` — leçon n°48), l'image à la
 * CAPTURE d'écran (le framebuffer présenté — leçon n°85).
 *
 * ═══ L'ORACLE DE LA FRONTIÈRE (spec § 4, T4) ═══ Trois couleurs : le PAPIER du
 * document (`stack.background.color`, jamais un coin d'écran — leçon n°131),
 * l'ENCRE du contour, le REMPLISSAGE. Chaque pixel est décomposé en
 * `α·papier + β·remplissage + γ·encre` (moindres carrés, α + β + γ = 1) — un
 * mélange d'encre et de remplissage au liseré d'antialiasing n'a PAS de papier,
 * un liseré de papier en a. Sur la MÊME vue avant et après le dépôt :
 *  - PAPIER : aucun pixel du dedans (plus près du centre que la ligne médiane du
 *    contour) qui montrait du papier avant (α > 0,05) n'en montre après
 *    (α ≤ 0,08) — « aucun pixel de papier entre l'aplat et son contour » ;
 *  - LARGEUR : la masse d'encre de la vue (Σγ) ne bouge pas de plus de ±0,5 % —
 *    « la largeur de la ligne intacte » : l'aplat passe SOUS elle ;
 * à ×1, ×100 et ×10⁴ du zoom du geste — les deux derniers CENTRÉS sur le bord
 * intérieur du contour (relu à ×1 puis affiné à ×100 : la prémisse « le bord est
 * dans la vue » est assertée).
 *
 * ═══ LES SESSIONS ═══
 *  A. Un calque (chemin direct) : un tap ouvre/ferme la palette sans rien poser ;
 *     le dépôt pose UN aplat (UN pas d'undo, nommé, sous son contour) ; les deux
 *     oracles à ×1/×100/×10⁴ ; frame p95 ≤ 8,33 ms pendant le glisser ; ⌘Z / ⇧⌘Z ;
 *     rechargement (la base persiste l'aplat) ; CONTRE-PREUVE : frontière
 *     sabotée au bord (`sansMediane`) → du papier à ×100.
 *  B. Une FUITE (contour ouvert) : rien n'est posé, un toast le dit. La goutte
 *     posée SUR la ligne la recolore (un pas d'undo).
 *  C. Graine sur un APLAT : même zone → l'aplat est RECOLORÉ (pas d'objet de
 *     plus) ; la zone coupée en deux par une ligne → la SOUS-ZONE seule.
 *  D. Un aplat existant fait BARRIÈRE (anneau autour de lui) ; CONTRE-PREUVE :
 *     lot sans les aplats (`sansAplats`) → la zone le traverse.
 *  E. Vue DENSE (`?seed=100000`) : à ×0,3 (~10 000 traits) le lot se construit
 *     par TRANCHES ≤ 8,33 ms de fil principal, frame p95 ≤ 8,33 ms pendant le
 *     glisser, la goutte posée sur du PAPIER pose UN aplat, réponse ≤ 8,33 ms ;
 *     à ×0,1 (> 20 000 traits) le refus est ANNONCÉ (spec R4).
 *  F. `?legacy=1` : dépôt et oracles à ×1 / ×100.
 *  G. NŒUD PROFOND : le contour vit dans le nœud ANCÊTRE, le geste se fait dans
 *     l'étage en dessous (lot composé en f64) ; oracles à ×1 / ×100 relatifs.
 *  H. `?pression=v1` arrive au Worker (T0 § 6).
 *  I. REMPLISSAGES IMBRIQUÉS sous le MÊME contour (garde de T4, le bloquant) : à
 *     chaque niveau une ligne retranche une bande de la dernière zone remplie,
 *     et la goutte tombe dans la zone restante — qui touche toujours le contour
 *     (un carré d'un trait), dont l'`order` borne le créneau par le haut pendant
 *     que l'aplat précédent le resserre par le bas. 5 puis 10 niveaux : le pixel à la graine est la
 *     couleur posée, l'escalier des couleurs est lisible bande par bande, les
 *     lignes restent par-dessus ; ⌘Z ×19 puis ⇧⌘Z ×19 rendent chaque état AU
 *     PIXEL ; le rechargement rend le dernier (les `order` ouverts sont persistés).
 *  J. FUSION GOMMÉE (A40) : une bande à plancher passe sur le contour du calque
 *     du dessous sans le mordre à l'écran — le masque ne doit pas l'ouvrir
 *     (fuite) ; un remplissage imbriqué qui exigerait d'ouvrir la place sous un
 *     plancher est REFUSÉ, et dit.
 *  K. ÉPOQUE : le document est remplacé (import `.encre`, même contenu, même
 *     signature par ailleurs) pendant que la zone est au Worker — rien n'est posé.
 *  L. DÉLAI : un Worker qui ne répond pas (graine retenue par le banc) — le geste
 *     se referme seul, le dit, et le geste suivant remplit.
 *  M. T4 × A69 : un remplissage qui OUVRE LA PLACE pendant qu'un translucide est
 *     SOUS LOUPE (seuils abaissés par l'URL) et qu'un autre GLISSE (le glissement
 *     commence entre le relâché de la goutte et la pose, graine retenue par le
 *     banc). Le trait sous loupe dont l'`order` monte, celui qui reste sous le
 *     seuil, le glissé et leurs croisements avec un translucide resté au champ
 *     gardent opacité et place AU PIXEL avant/après l'ouverture (la place : le
 *     croisement glissé × champ dit lequel est dessus) ; le glissé porte la
 *     profondeur de son NOUVEL `order`, les coupures hors champ suivent, les
 *     coupures RENDUES sont aux valeurs d'après (b) ; ⌘Z / ⇧⌘Z au pixel. Rejouée
 *     sous deux sabotages qui DOIVENT faire tomber leur cas : la porte retirée
 *     (`sansPorte`, de l'app) et le décalage des coupures rendues retiré
 *     (`sansRemap`, du banc).
 *  N. (b) en comportement : une coupure RENDUE en attente de `recoller` au moment
 *     du décalage (deux ⌘Z dans le même intervalle de frames) — la fente qu'elle
 *     séparait est recollée ; `sansRemap` DOIT tomber (4 chunks au lieu de 2).
 *  P. UN GROS DOCUMENT PERSISTÉ (100 000 traits relus du disque, sans `?seed=`) :
 *     une ouverture de place sur tout le document — réponse du Worker ≤ 8,33 ms,
 *     écriture en TRANCHES (aucune tâche > 8 ms), rechargement juste, ATOMICITÉ
 *     d'une ouverture coupée au milieu de son écriture ; l'oracle d'atomicité
 *     mis en échec par un décalage à moitié écrit dans la base (contre-preuve).
 *  Q. COMPACTION (`?compact=1`) d'un document à remplissages fractionnaires : le
 *     trait suivant prend un `order` neuf, le disque suit.
 *  R. L'ATTENTE (relâché → zone) : la vue devenue trop dense, des frames gelées
 *     (le délai ne court qu'à l'envoi), la vue qui bouge sur une goutte posée sur
 *     une ligne, un rejeu demandé, la pastille rappuyée (elle ouvre la palette,
 *     sans abandonner — T6b), le calque verrouillé ou
 *     masqué — chacun pendant le calcul.
 *  S. L'ÉCRITURE EN TRANCHES sous la main (garde T4 passe 2, les quatre points) :
 *     S1 une activité SOUTENUE (tracés, gomme au trait entier sur des objets en
 *     file, ⌘Z) pendant 16 s, sur l'écriture d'une ouverture de place de tout un
 *     document de 100 000 objets : le premier trait neuf est COMMITÉ avant la fin
 *     (la famine : chaque marque rendait le vol) ; S2 remplissage + ⌘Z + ⇧⌘Z en
 *     < 800 ms : un seul `put` par objet ; S3 une marque d'un objet en file en
 *     plein `flushNow` (seul, puis par une bascule de document) : quand il
 *     résout, ce qui le précédait est sur le disque, rien n'est perdu ; S4 un export PNG pendant l'attente de la
 *     zone : la goutte n'est pas dans l'image ; S5 un trait commencé pendant
 *     l'attente : la zone attend sa fin, puis le remplissage est refusé, dit.
 *  U. (T7) LE CALQUE DE RÉFÉRENCE : menu et badge ; cas 1 (cible sous la
 *     référence) — un aplat sur la cible, frontière cachée de ×1 à ×10⁴ ; la
 *     référence masquée compte (Q6) ; un pas d'annulation ; relu au rechargement ;
 *     cas 3 (cible au-dessus) — l'aplat au bord, un message ; une ligne de la
 *     référence n'est ni recolorée ni remplie.
 *  V. (T9b) PROFONDEUR ET ÉTAGES : V1 un contour À CHEVAL sur deux étages (une
 *     moitié à la racine, l'autre dans l'étage) — l'aplat les borde toutes deux, à
 *     ×1 et ×100, sous les deux ; contre-preuve sans médiane. V2 né à la racine à
 *     ×2·10⁹, jugé à ×2·10¹¹ dans l'étage. V3 né dans l'étage près de son plancher,
 *     puis la remontée à la racine : rouge connu A97 (le contour lui-même y
 *     disparaît — nœuds descendants inactifs, hors ColorDrop).
 *  Z. `earcut` est déclaré au `package.json`, à la plage de `pixi.js` (Node).
 *
 * ROUGE sur le témoin (base sans T4) : aucun aplat. Headless OBLIGATOIRE ;
 * `ENCRE_URL` obligatoire (le harnais refuse 5173 et 4180). `COLORDROP_SESSIONS`
 * (ex. `IJKL`) joue un sous-ensemble ; absent, toutes.
 */

import fs from 'node:fs'
import { createRequire } from 'node:module'
import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { champHexCouleurs, choisirOutil, obstacle, reglerOpacite, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
const W = 1280
const H = 800
const FILL = '#1f6fd6'
const FILL2 = '#d6531f'
/** L'encre des contours : un noir franc, loin du papier ET des deux remplissages. */
const ENCRE = '#1c1c1e'
/** Les sessions jouées (`COLORDROP_SESSIONS=IJKL`) ; absent, toutes. */
const SESSIONS = process.env.COLORDROP_SESSIONS ?? null
const joue = (s) => SESSIONS === null || SESSIONS.includes(s)
/** Session I : dix couleurs franches, loin du papier, de l'encre et entre elles —
 * et assez CLAIRES : la goutte du niveau suivant tombe sur l'aplat d'avant, dont
 * la couleur devient la graine (spec § 1.8), et un brun ou un indigo sombres
 * passent sous le seuil de 40 % face à l'encre presque noire des lignes (mesuré
 * au premier jet : fuite aux niveaux 8 et 9). */
const FILLS = ['#1f6fd6', '#d6531f', '#2a9d3a', '#8e44ad', '#e0b000', '#00a3a3', '#c2185b', '#ff8a65', '#7cb342', '#4fc3f7']
/** Session I : un CARRÉ (un seul trait fermé, px écran) et l'abscisse des neuf
 * lignes qui en retranchent chacune une bande de 40 px à DROITE. La zone restante
 * garde ≤ 92 % de la précédente — sous les 95 % où la goutte RECOLORE l'aplat au
 * lieu d'en poser un autre (spec § 1.8 ; le premier jet du banc, des bandes de
 * 30 px sur un cercle, recolorait au niveau 1). 30 px libres entre deux lignes
 * de 10 : assez pour y sonder la couleur du niveau resté au-dessus. */
const CARRE = { x0: 390, y0: 170, x1: 890, y1: 670 }
const CY = 420
const LIGNES = [850, 810, 770, 730, 690, 650, 610, 570, 530]
const GRAINE = [450, CY]
/**
 * Session M (T4 × A69) — la vue de travail est la pose de départ (×1, centre
 * (640, 400) écran). Seuils de loupe ABAISSÉS par l'URL (`nombreDUrl`, comme la
 * session L de `banc:opacite-zoom`) : un trait dont l'ancre est à plus de 600 px
 * écran du centre passe sous loupe à ×1. T′ et T sont tracés la caméra DÉCALÉE
 * de 700 px (ancre à ~1 240 px du centre de la vue de travail) ; U, G, le carré,
 * la ligne et les aplats ont leur ancre (ou leur boîte) à < 470 px : au champ.
 * L'ordre de création : T′ < carré < T < U < G < [aplat 0] < ligne. Le niveau 1
 * remplit sous le carré avec un créneau ]aplat 0 ; carré[ trop étroit : la place
 * s'ouvre au seuil du carré, T, U, G et la ligne montent de 2, T′ reste.
 */
const M_QUERY = '?loupeHaut=600&loupeBas=200'
const M_DECALAGE = 700
const M_CARRE = { x0: 700, y0: 250, x1: 1100, y1: 650 }
const M_LIGNE = 1060
const M_GRAINE = [760, 450]
const M_YTP = 330
const M_YT = 470
const M_XU = 300
const M_YG = 400
/** Le glissement de G (pointe posée sur G, loin de U) : 24 px vers le bas. */
const M_POINTE = [170, M_YG]
const M_DY = 24
const M_COUL = { tp: '#d62828', t: '#2a9d3a', u: '#1f6fd6', g: '#e07020' }
/** Les sondes (px écran de la vue de travail ; G une fois glissé) : à ≥ 50 px de
 * la pointe tenue, hors du cadre de sélection (vérifié), hors des deux carrés. */
const M_SONDES = {
  corpsTp: [420, M_YTP],
  croixTpU: [M_XU, M_YTP],
  corpsT: [420, M_YT],
  croixTU: [M_XU, M_YT],
  corpsU: [M_XU, 370],
  corpsG: [230, M_YG + M_DY],
  croixGU: [M_XU, M_YG + M_DY],
}
/** Tolérance des égalités « au pixel » de la session M (la même que `ecartImages`). */
const M_TOL = 6
/** Le carré de la main, d'un trait, refermé en dépassant son départ. */
function carre({ x0, y0, x1, y1 }, parCote = 30) {
  const coins = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
  const pts = []
  for (let c = 0; c < 4; c++) {
    const [ax, ay] = coins[c]
    const [bx, by] = coins[c + 1]
    for (let i = 0; i < parCote; i++) pts.push([ax + ((bx - ax) * i) / parCote, ay + ((by - ay) * i) / parCote, 0.5])
  }
  for (let i = 0; i <= 6; i++) pts.push([x0 + (40 * i) / 6, y0, 0.5])
  return pts
}

/* ─────────────────────────────── l'instrument ─────────────────────────────── */

function decoderPng(buf) {
  // Le décodeur de `banc-aplat-rendu.mjs`, recopié (ce banc-là joue au chargement
  // de son module : l'importer rejouerait ses cas).
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('capture : ce n’est pas un PNG')
  let o = 8
  let w = 0
  let h = 0
  let prof = 0
  let type = 0
  let entrelace = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') {
      w = d.readUInt32BE(0)
      h = d.readUInt32BE(4)
      prof = d[8]
      type = d[9]
      entrelace = d[12]
    } else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
  }
  if (prof !== 8 || entrelace !== 0 || (type !== 6 && type !== 2)) {
    throw new Error(`capture : PNG non géré (profondeur ${prof}, type ${type}, entrelacement ${entrelace})`)
  }
  const bpp = type === 6 ? 4 : 3
  const brut = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * bpp)
  let p = 0
  for (let y = 0; y < h; y++) {
    const filtre = brut[p++]
    const lig = y * w * bpp
    const prec = (y - 1) * w * bpp
    for (let i = 0; i < w * bpp; i++) {
      const x = brut[p + i]
      const a = i >= bpp ? out[lig + i - bpp] : 0
      const b = y > 0 ? out[prec + i] : 0
      const c = i >= bpp && y > 0 ? out[prec + i - bpp] : 0
      let v
      if (filtre === 0) v = x
      else if (filtre === 1) v = x + a
      else if (filtre === 2) v = x + b
      else if (filtre === 3) v = x + ((a + b) >> 1)
      else {
        const pa = Math.abs(b - c)
        const pb = Math.abs(a - c)
        const pc = Math.abs(a + b - 2 * c)
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
      }
      out[lig + i] = v & 255
    }
    p += w * bpp
  }
  return { w, h, bpp, px: out }
}

const capture = async (page) => decoderPng(await page.screenshot({ type: 'png' }))
const rgb = (hex) => {
  const v = parseInt(hex.replace('#', ''), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))

/** La décomposition barycentrique `c = α·P + β·F + γ·K` (moindres carrés). */
function decomposeur(P, F, K) {
  const u = [P[0] - K[0], P[1] - K[1], P[2] - K[2]]
  const v = [F[0] - K[0], F[1] - K[1], F[2] - K[2]]
  const uu = u[0] * u[0] + u[1] * u[1] + u[2] * u[2]
  const uv = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
  const vv = v[0] * v[0] + v[1] * v[1] + v[2] * v[2]
  const det = uu * vv - uv * uv
  return (r, g, b) => {
    const w0 = r - K[0]
    const w1 = g - K[1]
    const w2 = b - K[2]
    const wu = w0 * u[0] + w1 * u[1] + w2 * u[2]
    const wv = w0 * v[0] + w1 * v[1] + w2 * v[2]
    const a = (wu * vv - wv * uv) / det
    const be = (wv * uu - wu * uv) / det
    return [a, be, 1 - a - be]
  }
}

/** La vue telle que la caméra la rend : l'affine écran (centre de pixel) → monde
 * du nœud `nd`, et le masque d'interface (blocs dont `elementFromPoint` n'est pas
 * le canvas, dilatés d'un bloc). Le masque est relevé UNE fois par page (64 000
 * `elementFromPoint`) : l'interface ne bouge pas pendant une session, le toast
 * est rendu invisible (`cacherToast`). */
const masquesUi = new WeakMap()
async function vueDe(page, nd, pas = 4) {
  const v = await page.evaluate(([n, p, avecUi]) => {
    const c = window.__encre.camera
    const loc = (x, y) => {
      c.ecranVersNoeud(x, y, n)
      return [c.ptX, c.ptY]
    }
    const p0 = loc(0, 0)
    const px = loc(1000, 0)
    const py = loc(0, 1000)
    const affine = { p0, ax: [(px[0] - p0[0]) / 1000, (px[1] - p0[1]) / 1000], ay: [(py[0] - p0[0]) / 1000, (py[1] - p0[1]) / 1000] }
    if (!avecUi) return affine
    const cv = window.__encre.app.canvas
    const lw = Math.ceil(window.innerWidth / p)
    const lh = Math.ceil(window.innerHeight / p)
    const brut = []
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) brut.push(document.elementFromPoint(x * p + p / 2, y * p + p / 2) === cv ? 1 : 0)
    const ui = brut.map((v, k) => {
      if (!v) return 0
      const bx = k % lw
      const by = Math.floor(k / lw)
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = bx + dx
          const y = by + dy
          if (x >= 0 && y >= 0 && x < lw && y < lh && !brut[y * lw + x]) return 0
        }
      }
      return 1
    })
    return { ...affine, pasUi: p, largeurUi: lw, ui }
  }, [nd, pas, !masquesUi.has(page)])
  if (!masquesUi.has(page)) masquesUi.set(page, { pasUi: v.pasUi, largeurUi: v.largeurUi, ui: v.ui })
  return { ...v, ...masquesUi.get(page) }
}

/** Le contour au DOCUMENT : centre et rayons de sa ligne centrale, dans son nœud.
 * Le centre est celui de la BOÎTE des points (le cercle fait 1,05 tour : une
 * moyenne des points pencherait vers le recouvrement). */
function contourDe(page, id) {
  return page.evaluate((i) => {
    const s = window.__encre.strokes[i]
    const n = s.points.length / 3
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (let k = 0; k < n; k++) {
      const x = s.originX + s.points[3 * k] / s.drawZoom
      const y = s.originY + s.points[3 * k + 1] / s.drawZoom
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    let rmin = Infinity
    let rmoy = 0
    for (let k = 0; k < n; k++) {
      const d = Math.hypot(s.originX + s.points[3 * k] / s.drawZoom - cx, s.originY + s.points[3 * k + 1] / s.drawZoom - cy)
      rmin = Math.min(rmin, d)
      rmoy += d / n
    }
    return { id: i, nd: s.nd ?? 0, cx, cy, rmin, rmoy, couleur: s.color, order: s.order, drawZoom: s.drawZoom }
  }, id)
}

/**
 * L'ORACLE, sur une MÊME vue avant/après (cf. l'en-tête). `geo` : le contour
 * (`contourDe`) ; le « dedans » est le disque de rayon `rmin` (la ligne centrale
 * la plus proche du centre) — il contient le bord intérieur de l'encre.
 */
function comparer(av, ap, vue, geo, cols, vueAp = vue) {
  const dec = decomposeur(cols.P, cols.F, cols.K)
  let papier = 0
  let exemple = null
  let zone = 0
  let betaZone = 0
  let masseAv = 0
  let masseAp = 0
  let encreAv = 0
  let papierAv = 0
  let vus = 0
  for (let y = 0; y < av.h; y++) {
    for (let x = 0; x < av.w; x++) {
      // l'interface AVANT comme APRÈS (un toast paraît au ⌘Z) n'est pas l'image
      const u = Math.floor(y / vue.pasUi) * vue.largeurUi + Math.floor(x / vue.pasUi)
      if (!vue.ui[u] || !vueAp.ui[u]) continue
      vus++
      const i = (y * av.w + x) * av.bpp
      const [aA, , gA] = dec(av.px[i], av.px[i + 1], av.px[i + 2])
      const [aP, bP, gP] = dec(ap.px[i], ap.px[i + 1], ap.px[i + 2])
      masseAv += Math.min(1, Math.max(0, gA))
      masseAp += Math.min(1, Math.max(0, gP))
      if (gA > 0.5) encreAv++
      if (aA > 0.5) papierAv++
      const wx = vue.p0[0] + (x + 0.5) * vue.ax[0] + (y + 0.5) * vue.ay[0]
      const wy = vue.p0[1] + (x + 0.5) * vue.ax[1] + (y + 0.5) * vue.ay[1]
      if (Math.hypot(wx - geo.cx, wy - geo.cy) >= geo.rmin) continue
      if (aA > 0.5) {
        zone++
        betaZone += bP
      }
      if (aA > 0.05 && aP > 0.08) {
        papier++
        if (exemple === null) exemple = { x, y, avant: [av.px[i], av.px[i + 1], av.px[i + 2]], apres: [ap.px[i], ap.px[i + 1], ap.px[i + 2]], alpha: +aP.toFixed(3) }
      }
    }
  }
  const ecart = masseAv > 0 ? (masseAp - masseAv) / masseAv : Infinity
  return { papier, exemple, zone, remplie: zone > 0 ? betaZone / zone : 0, masseAv: Math.round(masseAv), masseAp: Math.round(masseAp), ecart, encreAv, papierAv, vus }
}
const fmtC = (c) =>
  `papier ${c.papier}${c.exemple ? ` (1er ${JSON.stringify(c.exemple)})` : ''} · zone ${c.zone} px remplie à ${(c.remplie * 100).toFixed(1)} % · ` +
  `encre Σγ ${c.masseAv} → ${c.masseAp} (${(c.ecart * 100).toFixed(3)} %)`
const okC = (c) => c.papier === 0 && Math.abs(c.ecart) <= 0.005 && c.zone > 0 && c.remplie > 0.9

/** Le toast est une pilule SOMBRE sans `pointer-events` : `elementFromPoint` ne la
 * voit pas, et l'oracle la compterait comme de l'encre (mesuré : +36 % de masse
 * d'encre après ⌘Z). Elle est rendue INVISIBLE aux captures — sa classe et son
 * texte, que le banc lit, ne changent pas. */
// La pastille « Continuer à remplir » (T6a) est une pilule sombre de la même
// famille, qui paraît 2 s après chaque remplissage : même traitement (elle ne
// bouge pas plus que le toast le document que les oracles lisent).
const cacherToast = (page) => page.addStyleTag({ content: '#toast, #pastille-continuer { visibility: hidden !important; }' })

/** Pose la caméra et laisse le rendu se poser (frames, puis ms RÉELLES — n°41). */
async function viser(page, nd, x, y, zoom) {
  const r = await page.evaluate(([n, xx, yy, z]) => window.__encre.teleporter(n, xx, yy, z), [nd, x, y, zoom])
  await frame(page, 8)
  await page.waitForTimeout(350)
  await frame(page, 6)
  return r
}

/** Le bord INTÉRIEUR du contour le long du RAYON d'angle `theta` (radians, repère
 * du nœud du contour) : en partant du centre, la première transition γ ≥ 0,5
 * après du papier, lue sur une capture (échantillons au demi-pixel, interface
 * écartée), rendue en unités du nœud de la CAMÉRA `ndCam` — celui où l'on vise
 * (n°50 : le contour peut vivre dans un nœud ancêtre). `null` sans transition. */
async function bordInterieur(page, geo, cols, ndCam, theta) {
  const img = await capture(page)
  const v = await vueDe(page, geo.nd)
  const dec = decomposeur(cols.P, cols.F, cols.K)
  const [C, D] = await page.evaluate(([n, x, y, dx, dy]) => {
    const c = window.__encre.camera
    c.noeudVersEcran(x, y, n)
    const a = [c.ecrX, c.ecrY]
    c.noeudVersEcran(x + dx, y + dy, n)
    return [a, [c.ecrX, c.ecrY]]
  }, [geo.nd, geo.cx, geo.cy, geo.rmin * Math.cos(theta), geo.rmin * Math.sin(theta)])
  const L = Math.hypot(D[0] - C[0], D[1] - C[1])
  const u = [(D[0] - C[0]) / L, (D[1] - C[1]) / L]
  // l'entrée et la sortie du rayon dans l'écran (méthode des dalles)
  let t0 = 0
  let t1 = Infinity
  for (const [c, d, max] of [[C[0], u[0], img.w - 1], [C[1], u[1], img.h - 1]]) {
    if (Math.abs(d) < 1e-12) {
      if (c < 0 || c > max) return null
      continue
    }
    const a = (0 - c) / d
    const b = (max - c) / d
    t0 = Math.max(t0, Math.min(a, b))
    t1 = Math.min(t1, Math.max(a, b))
  }
  if (!(t0 < t1)) return null
  let papierVu = false
  let gPrec = null
  let tPrec = 0
  for (let t = t0; t <= t1; t += 0.5) {
    const x = Math.floor(C[0] + t * u[0])
    const y = Math.floor(C[1] + t * u[1])
    if (x < 0 || y < 0 || x >= img.w || y >= img.h || !v.ui[Math.floor(y / v.pasUi) * v.largeurUi + Math.floor(x / v.pasUi)]) {
      gPrec = null
      continue
    }
    const i = (y * img.w + x) * img.bpp
    const [a, , g] = dec(img.px[i], img.px[i + 1], img.px[i + 2])
    if (a > 0.5) papierVu = true
    if (papierVu && g >= 0.5) {
      const tb = gPrec === null ? t : tPrec + ((0.5 - gPrec) / Math.max(1e-6, g - gPrec)) * (t - tPrec)
      return page.evaluate(([n, ex, ey]) => {
        const c = window.__encre.camera
        c.ecranVersNoeud(ex, ey, n)
        return [c.ptX, c.ptY]
      }, [ndCam, C[0] + tb * u[0], C[1] + tb * u[1]])
    }
    gPrec = g
    tPrec = t
  }
  return null
}

/** LE GESTE : appui sur la pastille, glisser à cadence de main vers `(tx, ty)`,
 * maintien `tenir` ms, relâché. Mesure les frames (callbacks rAF) du glisser. */
async function deposer(page, cdp, tx, ty, { pas = 36, tenir = 350, type = 'mouse' } = {}) {
  const bt = await page.evaluate(() => {
    const r = document.getElementById('btn-couleur').getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: type }
  await page.evaluate(() => {
    window.__cdFrames.length = 0
    window.__cdMesure = true
  })
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: bt[0], y: bt[1] })
  for (let i = 1; i <= pas; i++) {
    const u = i / pas
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: bt[0] + (tx - bt[0]) * u, y: bt[1] + (ty - bt[1]) * u })
    await attendre(16)
  }
  const t0 = Date.now()
  let pendant = null
  while (Date.now() - t0 < tenir) {
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: tx + ((Date.now() / 16) % 2 < 1 ? 0.5 : 0), y: ty })
    await attendre(16)
  }
  pendant = await page.evaluate(() => (typeof window.__encre.colorDrop === 'function' ? window.__encre.colorDrop() : null))
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: tx, y: ty })
  const frames = await page.evaluate(() => {
    window.__cdMesure = false
    return window.__cdFrames.slice()
  })
  return { frames, pendant }
}
/** LE GESTE, avec un crochet JUSTE AVANT le relâché (session R) : la pointe est
 * sur la cible, la goutte la suit — `avant(page)` peut bouger la caméra, arrêter
 * le ticker… — puis le relâché. */
async function deposerAvec(page, cdp, tx, ty, avant) {
  const bt = await page.evaluate(() => {
    const r = document.getElementById('btn-couleur').getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: bt[0], y: bt[1] })
  for (let i = 1; i <= 30; i++) {
    const u = i / 30
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: bt[0] + (tx - bt[0]) * u, y: bt[1] + (ty - bt[1]) * u })
    await attendre(16)
  }
  await avant(page)
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: tx, y: ty })
}
const p95 = (v) => {
  if (v.length === 0) return NaN
  const s = [...v].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(0.95 * s.length))]
}

/** Attend que la pose du Worker soit revenue (le compte de poses, ou la fin du
 * geste), 12 s au plus — la machine partagée peut être très chargée (charge > 50
 * relevée le 01/10) : le délai ne coûte rien quand la pose revient tôt. */
async function attendrePose(page) {
  for (let k = 0; k < 240; k++) {
    const g = await page.evaluate(() => (typeof window.__encre.colorDrop === 'function' ? window.__encre.colorDrop().geste : null))
    if (g === null) break
    await attendre(50)
  }
  await frame(page, 6)
  await page.waitForTimeout(250)
  await frame(page, 4)
}

/** Le relevé du rAF, posé AVANT les scripts de l'app : la durée de chaque
 * callback d'image (le travail JS d'une frame). */
function instrumenterFrames() {
  // S12 : le `put` de la clef notée au `localStorage` jettera UNE fois, dès le
  // chargement (la compaction du boot), puis la marque est effacée.
  window.__cdJetteCleUne = null
  try {
    const k = localStorage.getItem('cdJetteCle')
    if (k !== null) {
      localStorage.removeItem('cdJetteCle')
      window.__cdJetteCleUne = Number(k)
    }
  } catch {
    // stockage indisponible : rien d'armé
  }
  const raf = window.requestAnimationFrame.bind(window)
  window.__cdFrames = []
  window.__cdMesure = false
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      const t0 = performance.now()
      cb(t)
      if (window.__cdMesure) window.__cdFrames.push(performance.now() - t0)
    })
  // LE WORKER RETENU (sessions K, L et M) — par le BANC, au `postMessage`, et non
  // par un sabotage de l'app : le même instrument joue sur le témoin. `__cdGraine`
  // = 'muet' : la graine du relâché n'arrive jamais ; un nombre : elle arrive
  // après autant de ms ; 'retenue' : elle part quand le banc appelle
  // `__cdLacherGraine()` (session M : un glissement commence ENTRE le relâché et
  // la pose) ; `null` : rien ne change.
  // LES ÉCRITURES SUR LE DISQUE (session P) — OBSERVATION : la durée de chaque
  // tâche qui émet des `put` dans `strokes` (du premier au bout de la tâche), et
  // leur nombre. Et la COUPURE simulée (`__cdCoupure = { apres }`) : la
  // transaction qui porte le `apres`-ième `put` est rendue à la fin de sa tâche
  // (comme une base qui lâche au milieu d'une écriture), puis toute transaction
  // neuve est refusée — rien ne peut plus s'écrire jusqu'au rechargement.
  // Session S : les `put` PAR OBJET (`parId`, le dédoublonnage) et les objets
  // d'une transaction COMMITÉE (`__cdCommis`, l'événement `complete` de SA
  // transaction) — « arrivé au disque » se lit là, jamais par une lecture d'une
  // seconde connexion, qui attendrait la fin de l'écriture en vol et rendrait
  // le verdict APRÈS coup.
  const disque = { taches: [], actif: false, n: 0, t0: 0, parId: new Map(), abandons: [], commits: [] }
  window.__cdDisque = disque
  window.__cdCoupure = null
  const commis = new Set()
  window.__cdCommis = commis
  const parTx = new WeakMap()
  // LES ENREGISTREMENTS QUI JETTENT (session S, garde T4 passe 3) — par le
  // BANC : `__cdJetteMeta` = la clé d'une méta dont le PROCHAIN `put` jette (une
  // fois) ; `__cdJetteId` = l'id d'un objet dont CHAQUE `put` jette.
  // `__cdJetteMetaToujours` : la clé d'une méta dont CHAQUE `put` jette ;
  // `__cdJetteTout` : un nom d'erreur que CHAQUE `put` de trait jette (une
  // exception systématique qui n'est celle d'aucun objet — S10). L'objet qui
  // jette pour de vrai (S8) l'est par son instantané (une brosse non clonable).
  window.__cdJetteMeta = null
  window.__cdJetteMetaToujours = null
  window.__cdJetteTout = null
  const put = IDBObjectStore.prototype.put
  IDBObjectStore.prototype.put = function (...a) {
    if (this.name === 'meta' && window.__cdJetteMeta !== null && a[1] === window.__cdJetteMeta) {
      window.__cdJetteMeta = null
      throw new DOMException('méta refusée par le banc', 'DataCloneError')
    }
    if (this.name === 'meta' && window.__cdJetteMetaToujours !== null && a[1] === window.__cdJetteMetaToujours) {
      throw new DOMException('méta refusée par le banc', 'DataCloneError')
    }
    if (this.name === 'strokes') {
      const id = a[0] !== null && typeof a[0] === 'object' ? a[0].id : undefined
      if (window.__cdJetteTout !== null) {
        window.__cdJetes = (window.__cdJetes ?? 0) + 1
        throw new DOMException('base refusée par le banc', window.__cdJetteTout)
      }
      if (typeof id === 'number' && window.__cdJetteCleUne === id) {
        window.__cdJetteCleUne = null
        throw new DOMException(`objet #${id} refusé par le banc`, 'DataCloneError')
      }
      // S11 « strict » : le moteur que le spec décrit — une erreur de clonage
      // laisse la transaction INACTIVE pour le reste de la tâche (`__cdStrict`).
      if (this.transaction.__inactif === true) throw new DOMException('transaction inactive (simulée, spec strict)', 'TransactionInactiveError')
      let requete
      try {
        requete = put.apply(this, a)
      } catch (err) {
        if (err?.name === 'DataCloneError') window.__cdClonesRefuses = (window.__cdClonesRefuses ?? 0) + 1
        if (window.__cdStrict === true && err?.name === 'DataCloneError') {
          const t = this.transaction
          t.__inactif = true
          queueMicrotask(() => {
            t.__inactif = false
          })
        }
        throw err
      }
      // LE `put` D'ABORD (ci-dessus) : un `put` qui jette (clonage refusé) n'est
      // PAS une écriture — le compter, c'était déclarer commité un objet refusé
      // (mesuré au premier jet de S8 : B « commité » alors que son `put` avait jeté).
      if (typeof id === 'number') {
        disque.parId.set(id, (disque.parId.get(id) ?? 0) + 1)
        const tx = this.transaction
        let l = parTx.get(tx)
        if (l === undefined) {
          l = []
          parTx.set(tx, l)
          tx.addEventListener('complete', () => {
            for (const k of l) commis.add(k)
            disque.commits.push(performance.now())
          })
          tx.addEventListener('abort', () => disque.abandons.push(performance.now()))
        }
        l.push(id)
      }
      if (!disque.actif) {
        disque.actif = true
        disque.t0 = performance.now()
        disque.n = 0
        queueMicrotask(() => {
          disque.taches.push({ ms: performance.now() - disque.t0, n: disque.n })
          disque.actif = false
        })
      }
      disque.n++
      // S18 : la base REND chaque transaction jusqu'à l'échéance (quota plein simulé)
      if (window.__cdRendreJusqua !== undefined && performance.now() < window.__cdRendreJusqua) {
        const t = this.transaction
        if (t.__rendue !== true) {
          t.__rendue = true
          queueMicrotask(() => {
            try {
              t.abort()
            } catch {
              // déjà finie
            }
          })
        }
      }
      const c = window.__cdCoupure
      // `siRedite` : la coupure tombe au premier objet écrit une DEUXIÈME fois
      // (remis en queue) — session S7.
      if (c !== null && !c.faite && (c.siRedite === true ? (disque.parId.get(id) ?? 0) >= 2 : ++c.vus >= c.apres)) {
        c.faite = true
        c.commits = disque.commits.length
        let tot = 0
        for (const v of disque.parId.values()) tot += v
        c.puts = tot
        c.id = id
        const tx = this.transaction
        queueMicrotask(() => {
          try {
            tx.abort()
          } catch {
            c.echec = true
          }
        })
      }
      return requete
    }
    return put.apply(this, a)
  }
  // S14 : la MONTÉE de la base vers la v2 échoue (`__cdRefuserMontee`) — l'ouverture
  // à la version 2 est déformée en version 0, qui jette : `refuserMontee`, et la
  // base rouverte reste en v1 (le cas d'une autre fenêtre d'un build antérieur).
  const ouvrirIdb = IDBFactory.prototype.open
  IDBFactory.prototype.open = function (nom, version) {
    if (window.__cdRefuserMontee === true && version === 2) return ouvrirIdb.call(this, nom, 0)
    return version === undefined ? ouvrirIdb.call(this, nom) : ouvrirIdb.call(this, nom, version)
  }
  const compter = IDBObjectStore.prototype.count
  IDBObjectStore.prototype.count = function (...a) {
    if (this.transaction.__inactif === true) throw new DOMException('transaction inactive (simulée, spec strict)', 'TransactionInactiveError')
    return compter.apply(this, a)
  }
  const transaction = IDBDatabase.prototype.transaction
  IDBDatabase.prototype.transaction = function (...a) {
    const c = window.__cdCoupure
    // `unique` : la base « lâche » une transaction, puis remarche (session S7)
    if (c !== null && c.faite && c.unique !== true) throw new DOMException('coupure simulée par le banc', 'InvalidStateError')
    return transaction.apply(this, a)
  }
  window.__cdGraine = null
  window.__cdRetenue = null
  const poster = Worker.prototype.postMessage
  window.__cdLacherGraine = () => {
    const r = window.__cdRetenue
    window.__cdRetenue = null
    if (r !== null) poster.call(r.w, r.m, r.t)
    return r !== null
  }
  Worker.prototype.postMessage = function (m, t) {
    const r = window.__cdGraine
    if (r !== null && m !== null && typeof m === 'object' && m.type === 'graine') {
      if (r === 'muet') return
      if (r === 'retenue') {
        window.__cdRetenue = { w: this, m, t }
        return
      }
      setTimeout(() => poster.call(this, m, t), r)
      return
    }
    return poster.call(this, m, t)
  }
}

/** Capture d'un état POSÉ : la pointe écartée (son anneau ne doit pas compter),
 * le fondu fini en ms RÉELLES (n°41, n°47). */
async function captureStable(page, cdp) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1240, y: 780, button: 'none', buttons: 0, pointerType: 'mouse' })
  await frame(page, 4)
  await page.waitForTimeout(450)
  await frame(page, 4)
  return capture(page)
}

/** Session M : la moyenne RVB de 3×3 px autour de chaque sonde, SANS bouger la
 * pointe (elle peut être tenue : la bouger déplacerait le glissé) — le fondu
 * attendu en ms RÉELLES (n°41). Le relevé de `banc:opacite-zoom` (session G). */
async function sondesSansPointeM(page, points) {
  await page.waitForTimeout(450)
  await frame(page, 3)
  const out = {}
  for (const [nom, [x, y]] of Object.entries(points)) {
    const img = decoderPng(await page.screenshot({ type: 'png', clip: { x: x - 1, y: y - 1, width: 3, height: 3 } }))
    const s = [0, 0, 0]
    for (let i = 0; i < 9; i++) for (let c = 0; c < 3; c++) s[c] += img.px[i * img.bpp + c]
    out[nom] = s.map((v) => Math.round(v / 9))
  }
  return out
}

/** L'écart entre deux captures entières, sur le seul CANVAS (interface écartée) :
 * les pixels dont un canal s'écarte de plus de 6/255, le pire écart, le premier. */
function ecartImages(a, b, vue) {
  let px = 0
  let max = 0
  let premier = null
  for (let y = 0; y < a.h; y++) {
    for (let x = 0; x < a.w; x++) {
      if (!vue.ui[Math.floor(y / vue.pasUi) * vue.largeurUi + Math.floor(x / vue.pasUi)]) continue
      const i = (y * a.w + x) * a.bpp
      const m = Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2]))
      if (m > max) max = m
      if (m > 6) {
        px++
        if (premier === null) premier = { x, y, attendu: [a.px[i], a.px[i + 1], a.px[i + 2]], lu: [b.px[i], b.px[i + 1], b.px[i + 2]] }
      }
    }
  }
  return { px, max, premier }
}
const fmtE = (e) => `${e.px} px > 6/255 (max ${e.max})${e.premier ? ` · 1er ${JSON.stringify(e.premier)}` : ''}`

/** ⌘Z / ⇧⌘Z au CLAVIER, focus rendu au document d'abord. */
async function touche(page, k) {
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 3)
}

/** Les sondes de l'escalier de la session I après le niveau `K` : la bande du
 * niveau j < K est celle que sa ligne j+1 a laissée à droite ; le niveau K est à
 * sa graine. */
function sondesEscalier(K) {
  const out = []
  for (let j = 0; j <= K; j++) {
    const x = j < K ? ((j === 0 ? CARRE.x1 : LIGNES[j - 1]) + LIGNES[j]) / 2 : GRAINE[0]
    out.push({ j, x, y: CY })
  }
  return out
}

/** Les `order` du document, relus : le contour, les lignes, les aplats vivants.
 * Le contour est l'encre la plus ANCIENNE (les lignes viennent après lui) — pas
 * un id retenu : le rechargement compacte les ids dans l'ordre des `order`, et
 * l'id 0 y devient le premier aplat. */
const releveOrdres = (page) => page.evaluate(() => {
  const vivants = window.__encre.strokes.filter((s) => !s.deleted)
  const encre = vivants.filter((s) => s.forme === undefined).map((s) => s.order).sort((a, b) => a - b)
  return {
    contour: encre[0],
    lignes: encre.slice(1),
    aplats: vivants.filter((s) => s.forme === 'aplat').map((s) => s.order).sort((a, b) => a - b),
  }
})

/** L'invariant d'empilement de la session I, relu au DOCUMENT : les aplats
 * montent avec le niveau, restent SOUS le contour et sous chaque ligne, et deux
 * objets qui se recouvrent sont à ≥ 0,6 unité d'`order` (4 quanta D24, n°42). */
function invariantImbrique(o) {
  const a = o.aplats
  let ecartMin = Infinity
  for (let k = 1; k < a.length; k++) ecartMin = Math.min(ecartMin, a[k] - a[k - 1])
  const haut = Math.min(o.contour, ...o.lignes)
  const sous = a.every((v) => v < o.contour) && a.every((v) => v < haut)
  ecartMin = Math.min(ecartMin, haut - a[a.length - 1])
  return { ok: sous && ecartMin >= 0.6 && a.every((v) => v >= 0), ecartMin, sous }
}

/** Un `.encre` (base64) réécrit avec le drapeau « calque de référence » sur TOUS
 * ses calques — le fichier abîmé ou hostile de la garde T7. Rend aussi le nombre
 * de drapeaux écrits et l'id du premier calque du fichier. */
function encreDeuxReferences(b64) {
  const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
  const len = brut.readUInt32LE(8)
  const man = JSON.parse(brut.toString('utf8', 12, 12 + len))
  for (const l of man.layers) l.encrage = true
  let json = Buffer.from(JSON.stringify(man), 'utf8')
  json = Buffer.concat([json, Buffer.alloc((4 - ((12 + json.length) % 4)) % 4, 0x20)])
  const tete = Buffer.from(brut.subarray(0, 12))
  tete.writeUInt32LE(json.length, 8)
  return {
    b64: zlib.gzipSync(Buffer.concat([tete, json, brut.subarray(12 + len)])).toString('base64'),
    drapeaux: man.layers.length,
    premier: man.layers[0]?.id,
  }
}

/** Le cercle de la main : 1,05 tour (il se referme sur lui-même). */
function cercle(cx, cy, R, n = 96, tours = 1.05) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2 * tours
    pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a), 0.5])
  }
  return pts
}

/** La couleur courante, par la palette (le champ hexadécimal) : un tap ouvre,
 * Entrée applique, un tap referme. Rend l'état d'ouverture vu à chaque tap. */
async function choisirCouleur(page, hex) {
  const estOuverte = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
  // la palette peut être restée ouverte (témoin : elle s'ouvre à l'APPUI, un
  // glisser l'y laisse) — l'état atteint est vérifié, pas supposé (leçon n°83)
  if (await estOuverte()) {
    await page.click('#btn-couleur')
    await frame(page, 2)
  }
  await page.click('#btn-couleur')
  await frame(page, 2)
  const ouverte = await estOuverte()
  if (ouverte) {
    // le champ hexadécimal a quitté l'en-tête pour l'onglet Valeur (bloc 7,
    // Couleurs T3) : l'aide partagée du pilote le trouve dans les deux arbres
    const sel = await champHexCouleurs(page)
    if (sel === null) throw new Error('choisirCouleur : aucun champ hexadécimal rendu dans le panneau Couleurs')
    const champ = page.locator(sel).first()
    await champ.fill(hex)
    await champ.press('Enter')
    await page.evaluate(() => document.activeElement?.blur())
    await page.click('#btn-couleur')
    await frame(page, 2)
  }
  const fermee = !(await estOuverte())
  return { ouverte, fermee }
}

const nbObjets = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
const dernierAplat = (page) =>
  page.evaluate(() => {
    const S = window.__encre.strokes
    for (let i = S.length - 1; i >= 0; i--) if (S[i].forme === 'aplat') return typeof window.__encre.aplat === 'function' ? window.__encre.aplat(i) : { id: i }
    return null
  })
const papierDe = (page) => page.evaluate(() => window.__encre.stack.background.color)
const sonde = (page) => page.evaluate(() => (typeof window.__encre.colorDrop === 'function' ? window.__encre.colorDrop() : null))
const toastVu = (page) => page.evaluate(() => {
  const t = document.getElementById('toast')
  return t !== null && t.classList.contains('visible') ? t.textContent : ''
})
const pointDans = (a, x, y) => {
  let dedans = false
  for (let k = 0; k + 1 < a.debuts.length; k++) {
    for (let i = a.debuts[k], j = a.debuts[k + 1] - 1; i < a.debuts[k + 1]; j = i++) {
      const xi = a.anneaux[i * 2]
      const yi = a.anneaux[i * 2 + 1]
      const xj = a.anneaux[j * 2]
      const yj = a.anneaux[j * 2 + 1]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans
    }
  }
  return dedans
}
/** Un point MONDE (nœud de l'aplat) → repère local de l'aplat. */
const versAplat = (a, x, y) => [(x - a.originX) * a.drawZoom, (y - a.originY) * a.drawZoom]
const pixelEcran = (img, x, y) => {
  const i = (Math.round(y) * img.w + Math.round(x)) * img.bpp
  return [img.px[i], img.px[i + 1], img.px[i + 2]]
}
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))

/** Huit rayons (radians) : le bord est jugé tout autour, pas en un point — une
 * frontière qui tombe juste à 0° et ouvre un liseré à 45° ne doit pas passer. */
const ANGLES = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (k * Math.PI) / 4 + 0.13)

/**
 * LES VUES AVANT : celle du geste, puis pour chaque zoom > 1 et chaque rayon, une
 * vue CENTRÉE sur le bord intérieur (relu à ×1, affiné au zoom même — la
 * précision suit le zoom). Rejouées à l'identique après le dépôt.
 */
async function vuesAvant(page, geo, cols, zooms, poseGeste) {
  const vues = [{ z: 1, angle: null, pose: poseGeste, av: await capture(page), vue: await vueDe(page, geo.nd) }]
  for (const theta of ANGLES) {
    await viser(page, poseGeste.nd, poseGeste.x, poseGeste.y, poseGeste.zoom)
    let bord = await bordInterieur(page, geo, cols, poseGeste.nd, theta)
    for (const z of zooms) {
      if (z === 1 || bord === null) continue
      await viser(page, poseGeste.nd, bord[0], bord[1], poseGeste.zoom * z)
      const b2 = await bordInterieur(page, geo, cols, poseGeste.nd, theta)
      if (b2 !== null) {
        bord = b2
        await viser(page, poseGeste.nd, bord[0], bord[1], poseGeste.zoom * z)
      }
      vues.push({ z, angle: theta, pose: { nd: poseGeste.nd, x: bord[0], y: bord[1], zoom: poseGeste.zoom * z }, av: await capture(page), vue: await vueDe(page, geo.nd) })
    }
  }
  await viser(page, poseGeste.nd, poseGeste.x, poseGeste.y, poseGeste.zoom)
  return vues
}

/** Les vues après, agrégées PAR ZOOM : un cas par zoom, tous rayons confondus. */
async function jugerVues(j, page, nom, geo, cols, vues, o = {}) {
  const parZoom = new Map()
  for (const v of vues) {
    await viser(page, v.pose.nd, v.pose.x, v.pose.y, v.pose.zoom)
    const c = comparer(v.av, await capture(page), v.vue, geo, cols, await vueDe(page, geo.nd))
    const premisse = v.z === 1 || (c.encreAv > 0.05 * c.vus && c.papierAv > 0.05 * c.vus)
    if (!parZoom.has(v.z)) parZoom.set(v.z, [])
    parZoom.get(v.z).push({ c, premisse, angle: v.angle })
  }
  const out = new Map()
  for (const [z, l] of parZoom) {
    const papier = l.reduce((t, e) => t + e.c.papier, 0)
    const pire = l.reduce((m, e) => (Math.abs(e.c.ecart) > Math.abs(m) ? e.c.ecart : m), 0)
    const remplie = Math.min(...l.map((e) => e.c.remplie))
    const premisses = l.filter((e) => e.premisse).length
    const premier = l.find((e) => e.c.papier > 0)
    const attendu = z === 1 ? 1 : ANGLES.length
    const ok = papier === 0 && Math.abs(pire) <= 0.005 && remplie > 0.9 && premisses === attendu && l.length === attendu
    out.set(z, { papier, pire, remplie, ok })
    const texte = `${l.length} vue(s) · papier ${papier}${premier ? ` (rayon ${premier.angle?.toFixed(2)} : ${fmtC(premier.c)})` : ''} · pire Δ encre ${(pire * 100).toFixed(3)} % · remplie ≥ ${(remplie * 100).toFixed(1)} % · bord dans la vue ${premisses}/${l.length}`
    if (o.contrePreuve) {
      j.cas(`contre-preuve · ${nom} · ×${z} : aucun pixel de papier entre l’aplat et son contour`, 'il en trouve', texte, papier === 0, { contrePreuve: true })
    } else {
      j.cas(`${nom} · ×${z} : aucun pixel de papier entre l’aplat et son contour, largeur de ligne intacte (±0,5 %)${z > 1 ? `, ${ANGLES.length} rayons, vues centrées sur le bord intérieur` : ''}`,
        'papier 0 · |Δ encre| ≤ 0,5 % · zone remplie · bord dans chaque vue', texte, ok)
    }
  }
  return out
}

/**
 * LA SÉQUENCE « UN CONTOUR, UN DÉPÔT, TROIS ZOOMS » (A, F, G) : les vues avant
 * sont prises AVANT le dépôt et rejouées à l'identique après. `zooms` relatifs au
 * zoom du geste.
 */
async function sequenceOracle(j, page, cdp, nom, geo, cible, zooms, poseGeste) {
  const papier = await papierDe(page)
  const cols = { P: rgb(papier), F: rgb(FILL), K: rgb(geo.couleur) }
  const vues = await vuesAvant(page, geo, cols, zooms, poseGeste)
  const n0 = await nbObjets(page)
  const { frames, pendant } = await deposer(page, cdp, cible[0], cible[1])
  await attendrePose(page)
  const n1 = await nbObjets(page)
  const a = await dernierAplat(page)
  const sd = await sonde(page)
  // l'`order` du contour relu APRÈS la pose : ouvrir un créneau le fait monter
  const oContour = await page.evaluate((i) => window.__encre.strokes[i].order, geo.id)
  j.cas(`${nom} · le dépôt pose UN aplat (au document), de la couleur de la goutte, SOUS son contour (order < contour)`,
    '+1 objet · aplat · couleur · order < contour',
    `+${n1 - n0} · ${a === null ? 'aucun aplat' : `aplat ${a.id} ${a.color} order ${a.order} (contour ${oContour}, avant ${geo.order})`} · ${sd?.bilan ?? '—'}`,
    n1 - n0 === 1 && a !== null && a.color === FILL && a.order < oContour)
  j.note(`${nom} · aperçu pendant le maintien : ${JSON.stringify(pendant && { geste: pendant.geste, apercu: pendant.apercuVisible, goutte: pendant.goutteVisible, lotMs: +pendant.lotMs.toFixed(2), carteMs: +pendant.carteMs.toFixed(1) })}`)
  await jugerVues(j, page, nom, geo, cols, vues)
  await viser(page, poseGeste.nd, poseGeste.x, poseGeste.y, poseGeste.zoom)
  return { frames, pendant, aplat: a, vues, cols }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU GESTE DU POT DE PEINTURE (ColorDrop, T4)', async (j) => {
  j.note(`build testé ${URL_TESTE}`)

  /* ═════ Z — `earcut` déclaré (Node, sans navigateur) ═════ */
  if (joue('Z')) {
    // `COLORDROP_PACKAGE` : le `package.json` d'un autre arbre (le témoin)
    const nous = JSON.parse(fs.readFileSync(process.env.COLORDROP_PACKAGE ?? new URL('../package.json', import.meta.url), 'utf8')).dependencies ?? {}
    // `pixi.js` n'exporte pas son `package.json` : on remonte de son entrée
    const entree = createRequire(import.meta.url).resolve('pixi.js')
    const racinePixi = entree.slice(0, entree.lastIndexOf('/node_modules/pixi.js/') + '/node_modules/pixi.js/'.length)
    const pixi = JSON.parse(fs.readFileSync(`${racinePixi}package.json`, 'utf8')).dependencies ?? {}
    j.cas('Z · `earcut` (importé par le Worker) est une dépendance DÉCLARÉE, à la plage que `pixi.js` déclare',
      `earcut ${pixi.earcut}`, `earcut ${nous.earcut ?? 'absent'} (pixi.js : ${pixi.earcut})`,
      nous.earcut !== undefined && nous.earcut === pixi.earcut)
  }

  /* ═════ SESSION A — un calque, chemin direct ═════ */
  if (joue('A')) sessionA: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      const consoleEncre = []
      page.on('console', (m) => { if (/pot de peinture/.test(m.text())) consoleEncre.push(m.text()) })
      await reglerTaille(page, 10)
      // A0 — le TAP : la palette s'ouvre au relâché, se referme au second, rien n'est posé
      const n00 = await nbObjets(page)
      const cc = await choisirCouleur(page, ENCRE)
      const geste0 = (await sonde(page))?.geste ?? null
      j.cas('A0 · un tap sur la pastille ouvre la palette, un second la referme — aucun objet posé, aucun geste resté levé',
        'ouverte · fermée · +0 · geste null', `${JSON.stringify(cc)} · +${(await nbObjets(page)) - n00} · geste ${JSON.stringify(geste0)}`,
        cc.ouverte && cc.fermee && (await nbObjets(page)) === n00 && geste0 === null)

      await geste(cdp, cercle(640, 430, 150), { type: 'mouse' })
      await frame(page, 6)
      await choisirCouleur(page, FILL)
      const idC = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      const geo = await contourDe(page, idC)
      const poseGeste = await page.evaluate(() => {
        const c = window.__encre.camera
        return { nd: c.node, x: c.x, y: c.y, zoom: c.zoom }
      })
      const r = await sequenceOracle(j, page, cdp, 'A', geo, [640, 430], [1, 100, 1e4], poseGeste)
      // FRAMES pendant le glisser
      const sd = await sonde(page)
      /**
       * LA RÉPONSE DU WORKER AU FIL PRINCIPAL — son coût PROPRE (dette de banc,
       * 07/11). La sonde mesure le temps MUR autour du seul gestionnaire de
       * message (`recevoirColorDrop`) : sous charge, une préemption du fil par le
       * système s'y ajoute (13,8 puis 20,2 ms relevés, 1,5 ms au calme). Aucune
       * API ne donne le temps CPU d'un fil de page ; le seuil (8,33 ms) n'est PAS
       * relâché : le geste est REJOUÉ (⌘Z puis le même dépôt, même vue, même
       * document) et l'on garde le MINIMUM des pires réponses de chaque dépôt —
       * une préemption ne frappe pas tous les dépôts, le coût propre, si. C'est
       * dit dans la ligne. La contre-preuve alourdit CHAQUE réponse de 20 ms
       * (sabotage `reponseLourdeMs`) : le minimum DOIT rougir.
       */
      const DEPOTS_REPONSE = 5
      const reponses = [sd?.reponseMaxMs ?? Infinity]
      // la PRÉMISSE du minimum : chaque dépôt rejoué a retiré le précédent et
      // reposé LE MÊME aplat (mêmes anneaux, même boîte, même couleur) — sinon
      // le minimum compare des réponses à des calculs différents
      const reference = await dernierAplat(page)
      const signature = (a) => a === null ? null : { anneaux: a.anneaux.length, debuts: a.debuts.length, color: a.color, boite: [a.wx0, a.wy0, a.wx1, a.wy1] }
      const memeAplat = (a, b) => a !== null && b !== null && a.anneaux === b.anneaux && a.debuts === b.debuts && a.color === b.color &&
        a.boite.every((v, k) => Math.abs(v - b.boite[k]) <= 1e-6 * Math.max(1, Math.abs(b.boite[k])))
      const redepots = []
      const rejouerDepot = async () => {
        const avant = await dernierAplat(page)
        const n0 = await nbObjets(page)
        await page.evaluate(() => document.activeElement?.blur())
        await page.keyboard.press('Meta+z')
        await frame(page, 4)
        const retire = avant !== null && (await page.evaluate((i) => window.__encre.strokes[i].deleted, avant.id)) === true
        await page.evaluate(() => window.__encre.colorDrop(true))
        await deposer(page, cdp, 640, 430)
        await attendrePose(page)
        const apres = await dernierAplat(page)
        redepots.push({
          ok: retire && (await nbObjets(page)) === n0 && apres !== null && apres.id !== avant?.id && apres.deleted === false &&
            memeAplat(signature(apres), signature(reference)),
          dit: `retiré ${retire} · ${n0} → ${await nbObjets(page)} vivants · ${JSON.stringify(signature(apres))}`,
        })
        return (await sonde(page))?.reponseMaxMs ?? Infinity
      }
      for (let k = 1; k < DEPOTS_REPONSE; k++) reponses.push(await rejouerDepot())
      j.cas(`A · prémisse du redépôt · chacun des ${DEPOTS_REPONSE - 1} dépôts rejoués (⌘Z puis la même goutte) a retiré le précédent et reposé LE MÊME aplat`,
        `${DEPOTS_REPONSE - 1} × retiré · même nombre d’objets vivants · mêmes anneaux, boîte, couleur`,
        `réf. ${JSON.stringify(signature(reference))} · ${redepots.map((d) => d.dit).join(' | ')}`,
        reference !== null && redepots.length === DEPOTS_REPONSE - 1 && redepots.every((d) => d.ok))
      const reponseMin = Math.min(...reponses)
      j.cas('A · frame p95 ≤ 8,33 ms pendant le glisser (callbacks d’image), lot ≤ 8,33 ms, réponse du Worker ≤ 8,33 ms au fil principal (coût propre : la MOINDRE des pires réponses de 5 dépôts identiques)',
        'p95 ≤ 8,33 · lot ≤ 8,33 · réponse ≤ 8,33',
        `${r.frames.length} frames · p95 ${p95(r.frames).toFixed(2)} ms · max ${Math.max(...r.frames).toFixed(2)} · lot ${sd?.lotMs?.toFixed(2)} ms · réponse min ${reponseMin.toFixed(2)} ms (pires par dépôt : ${reponses.map((x) => x.toFixed(1)).join(' / ')})`,
        r.frames.length >= 20 && p95(r.frames) <= 8.33 && (sd?.lotMs ?? Infinity) <= 8.33 && reponseMin <= 8.33)
      // CONTRE-PREUVE : chaque réponse alourdie de 20 ms — le même oracle DOIT tomber
      const sabRep = await page.evaluate(() => (typeof window.__encre.colorDropSabotage === 'function' ? window.__encre.colorDropSabotage({ reponseLourdeMs: 20 }) : null))
      if (sabRep !== null && 'reponseLourdeMs' in sabRep) {
        // le sabotage est RENDU quoi qu'il arrive : une exception le laisserait à
        // 20 ms pour toute la suite de la session
        const lourdes = []
        try {
          lourdes.push(await rejouerDepot(), await rejouerDepot())
        } finally {
          await page.evaluate(() => window.__encre.colorDropSabotage({}))
        }
        j.cas('A · contre-preuve : chaque réponse alourdie de 20 ms (sabotage) — l’oracle « la moindre réponse ≤ 8,33 ms »', 'réponse min ≤ 8,33',
          `réponse min ${Math.min(...lourdes).toFixed(2)} ms (${lourdes.map((x) => x.toFixed(1)).join(' / ')})`, Math.min(...lourdes) <= 8.33, { contrePreuve: true })
        // un dépôt SAIN pour la suite de la session (la même scène qu'avant)
        await rejouerDepot()
      } else j.nonJoue('contre-preuve de la réponse lourde', 'sabotage `reponseLourdeMs` absent (témoin)')
      // l'aplat de la suite est le DERNIER posé (les dépôts rejoués ont remplacé le premier)
      r.aplat = await dernierAplat(page)
      j.cas('A · l’aperçu (zone teintée) et la goutte sont à l’écran pendant le maintien', 'aperçu · goutte',
        JSON.stringify(r.pendant && { apercu: r.pendant.apercuVisible, goutte: r.pendant.goutteVisible, geste: r.pendant.geste }),
        r.pendant?.apercuVisible === true && r.pendant?.goutteVisible === true)

      // ⌘Z / ⇧⌘Z — UN pas, nommé
      if (r.aplat !== null) {
        const idA = r.aplat.id
        await page.evaluate(() => document.activeElement?.blur())
        await page.keyboard.press('Meta+z')
        await frame(page, 6)
        // le contour par SON id (les dépôts rejoués de la réponse ont intercalé des
        // aplats effacés : `idA − 1` n'est plus lui)
        const apresUndo = await page.evaluate(([i, c]) => ({ aplat: window.__encre.strokes[i].deleted, contour: window.__encre.strokes[c]?.deleted }), [idA, idC])
        const toastUndo = await toastVu(page)
        await page.keyboard.press('Meta+Shift+z')
        await frame(page, 6)
        await page.waitForTimeout(250)
        const apresRedo = await page.evaluate((i) => window.__encre.strokes[i].deleted, idA)
        j.cas('A · ⌘Z retire l’aplat (et lui seul), en UN pas nommé « Remplissage » ; ⇧⌘Z le rend',
          'aplat effacé · contour intact · « Remplissage » · rétabli',
          `${JSON.stringify(apresUndo)} · toast « ${toastUndo} » · rétabli ${!apresRedo}`,
          apresUndo.aplat === true && apresUndo.contour === false && /Remplissage/.test(toastUndo) && apresRedo === false)
        const av = r.vues[0]
        await viser(page, av.pose.nd, av.pose.x, av.pose.y, av.pose.zoom)
        const cR = comparer(av.av, await capture(page), av.vue, geo, r.cols, await vueDe(page, geo.nd))
        j.cas('A · après ⌘Z puis ⇧⌘Z, l’oracle ×1 tient toujours (sans fondu ni trou)', 'papier 0 · ±0,5 %', fmtC(cR), okC(cR))

        // CONTRE-PREUVE — la frontière sabotée au BORD de l'encre (sans médiane).
        // AVANT le rechargement : l'historique ne lui survit pas (leçon n°37), et un
        // ⌘Z sans effet laisserait l'aplat sain en place — la contre-preuve aurait
        // jugé l'aplat SAIN, complaisante (mesuré au premier jet). La prémisse
        // (l'aplat saboté est neuf, du remplissage) est assertée.
        await page.evaluate(() => document.activeElement?.blur())
        await page.keyboard.press('Meta+z')
        await frame(page, 4)
        const retire = await page.evaluate((i) => window.__encre.strokes[i].deleted, idA)
        const sab = await page.evaluate(() => (typeof window.__encre.colorDropSabotage === 'function' ? window.__encre.colorDropSabotage({ sansMediane: true }) : null))
        let aplatRelu = r.aplat
        if (sab !== null) {
          await viser(page, poseGeste.nd, poseGeste.x, poseGeste.y, poseGeste.zoom)
          await deposer(page, cdp, 640, 430)
          await attendrePose(page)
          await page.evaluate(() => window.__encre.colorDropSabotage({}))
          const aS = await dernierAplat(page)
          j.cas('prémisse de la contre-preuve · l’aplat sain retiré, l’aplat SABOTÉ posé à sa place, de la couleur du remplissage',
            `sain retiré · aplat neuf ${FILL}`, `sain retiré ${retire} · ${aS === null || aS.deleted ? 'aucun' : `aplat ${aS.id} ${aS.color}`}`,
            retire && aS !== null && !aS.deleted && aS.id !== idA && aS.color === FILL)
          const vS = r.vues.filter((v) => v.z === 1 || v.z === 100)
          await jugerVues(j, page, 'frontière posée au BORD de l’encre (sans médiane)', geo, r.cols, vS, { contrePreuve: true })
          // l'aplat saboté retiré, un aplat SAIN reposé : c'est lui que le
          // rechargement doit rendre
          await page.evaluate(() => document.activeElement?.blur())
          await page.keyboard.press('Meta+z')
          await frame(page, 4)
          await viser(page, poseGeste.nd, poseGeste.x, poseGeste.y, poseGeste.zoom)
          await deposer(page, cdp, 640, 430)
          await attendrePose(page)
          aplatRelu = await dernierAplat(page)
          // PRÉMISSE NOMMÉE (dette de banc, 07/11) : sous charge (≥ 15), ce
          // redépôt a raté une fois — et le rechargement disait alors « aucun
          // aplat relu », un faux KO qui accusait la persistance. On vérifie
          // qu'il a POSÉ ; sinon la session s'arrête ici, sur cette prémisse.
          const repose = aplatRelu !== null && !aplatRelu.deleted && aplatRelu.color === FILL && aS !== null && aplatRelu.id !== aS.id
          j.cas('prémisse du rechargement · l’aplat SAIN reposé après la contre-preuve (un aplat neuf, vivant, de la couleur du remplissage)',
            `aplat neuf ${FILL}`, aplatRelu === null ? `aucun · ${(await sonde(page))?.bilan ?? '—'}` : `aplat ${aplatRelu.id} ${aplatRelu.color}${aplatRelu.deleted ? ' (effacé)' : ''} (saboté ${aS?.id})`,
            repose)
          if (!repose) break sessionA
        } else j.nonJoue('contre-preuve sans médiane', 'crochet `colorDropSabotage` absent (témoin)')

        // RECHARGEMENT — la base a monté au v2 dès la pose
        await page.evaluate(() => window.__encre.flushEcritures?.())
        await page.waitForTimeout(300)
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await cacherToast(page)
        await frame(page, 8)
        await page.waitForTimeout(500)
        const relu = await dernierAplat(page)
        j.cas('A · rechargé : l’aplat est relu du disque, mêmes anneaux, même couleur, toujours SOUS son contour',
          'aplat · anneaux identiques · couleur · order < contour',
          relu === null || aplatRelu === null ? 'aucun aplat relu' : `aplat ${relu.id} ${relu.color} · ${relu.anneaux.length / 2} sommets (posé ${aplatRelu.anneaux.length / 2}) · order ${relu.order}`,
          relu !== null && aplatRelu !== null && relu.color === FILL && relu.anneaux.length === aplatRelu.anneaux.length &&
            relu.anneaux.every((v, k) => v === aplatRelu.anneaux[k]) && relu.order < (await page.evaluate(() => Math.min(...window.__encre.strokes.filter((s) => s.forme === undefined && !s.deleted).map((s) => s.order)))))
        await viser(page, av.pose.nd, av.pose.x, av.pose.y, av.pose.zoom)
        const cRel = comparer(av.av, await capture(page), av.vue, geo, r.cols, await vueDe(page, geo.nd))
        j.cas('A · rechargé, ×1 : l’oracle tient (l’ordre relu met toujours l’aplat sous son contour)', 'papier 0 · ±0,5 %', fmtC(cRel), okC(cRel))
      }
      j.cas('A · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      j.note(`A · console : ${consoleEncre.slice(-3).join(' ⏎ ')}`)
    } catch (e) {
      // une session qui casse ne tait pas les suivantes (le témoin rouge doit
      // rougir partout, pas à la première exception)
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION B — une FUITE ═════ */
  if (joue('B')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      // un « C » : trois quarts de cercle, ouvert à droite
      await geste(cdp, cercle(640, 430, 150, 72, 0.72), { type: 'mouse' })
      await frame(page, 6)
      await choisirCouleur(page, FILL)
      const n0 = await nbObjets(page)
      await deposer(page, cdp, 600, 430)
      await attendrePose(page)
      const t = await toastVu(page)
      const n1 = await nbObjets(page)
      j.cas('B · zone ouverte (fuite) : rien n’est posé, et un toast le dit', '+0 · toast « non fermée »',
        `+${n1 - n0} · « ${t} »`, n1 === n0 && /non fermée/.test(t))
      // la goutte posée SUR la ligne (sa ligne centrale, à 130°, loin des bouts
      // effilés) : la ligne est
      // RECOLORÉE (spec § 1.8), aucun objet de plus, un pas `recolor`
      const idL = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      const avantL = await page.evaluate((i) => window.__encre.strokes[i].color, idL)
      const aL = (130 * Math.PI) / 180
      await deposer(page, cdp, 640 + 150 * Math.cos(aL), 430 + 150 * Math.sin(aL))
      await attendrePose(page)
      const apresL = await page.evaluate((i) => window.__encre.strokes[i].color, idL)
      const n2 = await nbObjets(page)
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('Meta+z')
      await frame(page, 4)
      const annuleL = await page.evaluate((i) => window.__encre.strokes[i].color, idL)
      j.cas('B · goutte posée SUR une ligne : la ligne est recolorée (un pas, ⌘Z le défait), rien d’autre n’est posé',
        `${ENCRE} → ${FILL} · +0 · ⌘Z → ${ENCRE}`, `${avantL} → ${apresL} · +${n2 - n1} · ⌘Z → ${annuleL}`,
        avantL === ENCRE && apresL === FILL && n2 === n1 && annuleL === ENCRE)
      j.cas('B · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      // une session qui casse ne tait pas les suivantes (le témoin rouge doit
      // rougir partout, pas à la première exception)
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION C — graine sur un APLAT : recoloré, puis sous-zone ═════ */
  if (joue('C')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, cercle(640, 430, 150), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, FILL)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const a0 = await dernierAplat(page)
      await choisirCouleur(page, FILL2)
      const n0 = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const n1 = await nbObjets(page)
      const a1 = a0 === null ? null : await page.evaluate((i) => window.__encre.aplat(i), a0.id)
      j.cas('C1 · goutte sur un aplat dont la zone n’a pas changé : il est RECOLORÉ, aucun objet de plus',
        '+0 · même aplat · nouvelle couleur', `+${n1 - n0} · ${a1 === null ? '—' : `aplat ${a1.id} ${a1.color} (était ${a0.color})`}`,
        n1 === n0 && a1 !== null && a1.color === FILL2)
      await page.keyboard.press('Meta+z')
      await frame(page, 4)
      const aU = a0 === null ? null : await page.evaluate((i) => window.__encre.aplat(i), a0.id)
      j.cas('C1 · ⌘Z rend sa couleur d’avant (un pas `recolor`)', FILL, aU?.color ?? '—', aU?.color === FILL)
      // une ligne coupe le cercle en deux : la goutte sur la moitié gauche ne remplit qu'elle
      await choisirCouleur(page, ENCRE)
      await geste(cdp, segment(640, 250, 640, 610, 48), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, FILL2)
      const n2 = await nbObjets(page)
      await deposer(page, cdp, 560, 430)
      await attendrePose(page)
      const n3 = await nbObjets(page)
      const a2 = await dernierAplat(page)
      await frame(page, 4)
      const img = await capture(page)
      const g = rgb(FILL2)
      const b = rgb(FILL)
      const pg = pixelEcran(img, 560, 430)
      const pd = pixelEcran(img, 720, 430)
      const info = a2 === null ? null : await page.evaluate(() => {
        const c = window.__encre.camera
        c.ecranVersNoeud(720, 430, c.node)
        const d = [c.ptX, c.ptY]
        c.ecranVersNoeud(560, 430, c.node)
        return { droite: d, gauche: [c.ptX, c.ptY] }
      })
      const gaucheDedans = a2 !== null && info !== null && pointDans(a2, ...versAplat(a2, ...info.gauche))
      const droiteDedans = a2 !== null && info !== null && pointDans(a2, ...versAplat(a2, ...info.droite))
      j.cas('C2 · la zone coupée par une ligne : la goutte sur la moitié gauche pose un aplat de la SOUS-ZONE (gauche oui, droite non), au-dessus de l’ancien',
        '+1 · gauche dedans · droite dehors · pixels', `+${n3 - n2} · gauche ${gaucheDedans} · droite ${droiteDedans} · écran gauche ${pg} droite ${pd}`,
        n3 - n2 === 1 && gaucheDedans && !droiteDedans && ecart(pg, g) <= 8 && ecart(pd, b) <= 8)
      j.cas('C · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      // une session qui casse ne tait pas les suivantes (le témoin rouge doit
      // rougir partout, pas à la première exception)
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION D — un aplat existant fait BARRIÈRE ═════ */
  for (const saboter of joue('D') ? [false, true] : []) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      // Q : un carré de 120 px au centre de la vue, posé par le crochet de banc (le
      // jumeau de naissance de production, `addAplat`), AVANT le contour
      const Q = '#2aa84a'
      const pq = await page.evaluate((c) => (typeof window.__encre.poserAplat === 'function'
        ? window.__encre.poserAplat({ anneaux: [-60, -50, 60, -50, 60, 70, -60, 70], couleur: c, ici: true })
        : { ok: false }), Q)
      await choisirCouleur(page, ENCRE)
      // la vue est centrée : le carré occupe [580, 700] × [350, 470] à l'écran
      await geste(cdp, cercle(640, 410, 190), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, FILL)
      if (saboter) await page.evaluate(() => window.__encre.colorDropSabotage?.({ sansAplats: true }))
      await deposer(page, cdp, 640, 250)
      await attendrePose(page)
      if (saboter) await page.evaluate(() => window.__encre.colorDropSabotage?.({}))
      const a = await dernierAplat(page)
      const qCentre = await page.evaluate(() => {
        const c = window.__encre.camera
        c.ecranVersNoeud(640, 410, c.node)
        return [c.ptX, c.ptY]
      })
      const neuf = a !== null && pq.ok === true && a.id !== pq.id ? a : null
      const couvreQ = neuf !== null && pointDans(neuf, ...versAplat(neuf, ...qCentre))
      await frame(page, 4)
      const img = await capture(page)
      const pQ = pixelEcran(img, 640, 410)
      const pAnneau = pixelEcran(img, 640, 270)
      const ok = neuf !== null && !couvreQ && neuf.debuts.length >= 3 && ecart(pQ, rgb(Q)) <= 8 && ecart(pAnneau, rgb(FILL)) <= 8
      j.cas(saboter
        ? 'contre-preuve · lot SANS les aplats existants : la zone ne s’arrête plus à l’aplat'
        : 'D · un aplat existant fait BARRIÈRE : la zone est l’anneau autour de lui (un trou à sa place), il reste visible',
      saboter ? 'la zone le traverse' : 'trou · centre de Q non couvert · Q visible · anneau rempli',
      `prémisse Q ${JSON.stringify(pq)} · ${neuf === null ? 'aucun aplat neuf' : `${neuf.debuts.length - 1} anneau(x)`} · couvre Q ${couvreQ} · écran Q ${pQ} anneau ${pAnneau}`,
      ok, saboter ? { contrePreuve: true } : {})
      if (!saboter) j.cas('D · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      // une session qui casse ne tait pas les suivantes (le témoin rouge doit
      // rougir partout, pas à la première exception)
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION E — vue DENSE (?seed=100000) ═════ */
  if (joue('E')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=100000', w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 10)
      // E1 — ×0,3 : ~10 000 traits dans la vue et sa marge, sous le plafond
      await viser(page, 0, 0, 0, 0.3)
      await page.waitForTimeout(800)
      // LA GRAINE sur du PAPIER (contre-garde de T4) : un point dont le disque de
      // 5 px n'a que le papier du document, le plus près du centre — sinon la
      // goutte tombe sur un trait et le recolore, et E1 ne pose RIEN (premier jet :
      // « aucune pose · +0 », la réponse jugée sur un geste qui n'ouvrait rien).
      const papierE = rgb(await papierDe(page))
      const imgE = await capture(page)
      const vueE = await vueDe(page, 0)
      const estPapier = (x, y) => {
        if (x < 0 || y < 0 || x >= imgE.w || y >= imgE.h) return false
        if (!vueE.ui[Math.floor(y / vueE.pasUi) * vueE.largeurUi + Math.floor(x / vueE.pasUi)]) return false
        const i = (y * imgE.w + x) * imgE.bpp
        return Math.abs(imgE.px[i] - papierE[0]) <= 6 && Math.abs(imgE.px[i + 1] - papierE[1]) <= 6 && Math.abs(imgE.px[i + 2] - papierE[2]) <= 6
      }
      const libre = (x, y) => {
        for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (dx * dx + dy * dy <= 25 && !estPapier(x + dx, y + dy)) return false
        return true
      }
      let graineE = null
      for (let rr = 0; rr <= 300 && graineE === null; rr += 2) {
        for (let a = 0; a < 64 && graineE === null; a++) {
          const x = Math.round(640 + rr * Math.cos((a / 64) * 2 * Math.PI))
          const y = Math.round(430 + rr * Math.sin((a / 64) * 2 * Math.PI))
          if (libre(x, y)) graineE = [x, y]
        }
      }
      if (graineE === null) throw new Error('E1 : aucun point de papier libre près du centre')
      const n0 = await nbObjets(page)
      const r = await deposer(page, cdp, graineE[0], graineE[1], { tenir: 700 })
      await attendrePose(page)
      const sd = await sonde(page)
      const posesE = (await nbObjets(page)) - n0
      j.cas('E1 · vue dense (?seed=100000, ×0,3) : le lot se construit PAR TRANCHES ≤ 8,33 ms de fil principal (brosses dédupliquées), frame p95 ≤ 8,33 ms pendant le glisser, UN aplat posé, réponse ≤ 8,33 ms',
        'tranche max ≤ 8,33 · ≥ 2 tranches · > 5 000 objets · p95 ≤ 8,33 · +1 aplat · réponse ≤ 8,33',
        `${sd?.objets} objets · ${sd?.points} points · ${sd?.brosses} brosse(s) · lot ${sd?.lotMs?.toFixed(1)} ms en ${sd?.lotTranches} tranche(s), max ${sd?.lotTrancheMaxMs?.toFixed(2)} ms · ` +
          `carte ${sd?.carteMs?.toFixed(0)} ms au Worker · ${r.frames.length} frames p95 ${p95(r.frames).toFixed(2)} ms max ${r.frames.length ? Math.max(...r.frames).toFixed(2) : '—'} · réponse max ${sd?.reponseMaxMs?.toFixed(2)} ms · graine ${graineE} · ${sd?.bilan || 'aucune pose'} · +${posesE}`,
        (sd?.lotTrancheMaxMs ?? Infinity) <= 8.33 && (sd?.lotTranches ?? 0) >= 2 && (sd?.objets ?? 0) > 5000 &&
          r.frames.length >= 20 && p95(r.frames) <= 8.33 && posesE === 1 && (sd?.poses ?? 0) >= 1 && (sd?.reponseMaxMs ?? Infinity) <= 8.33)
      // E2 — ×0,1 : plus de 20 000 traits — refus ANNONCÉ, rien de posé, aucun gel
      await viser(page, 0, 0, 0, 0.1)
      await page.waitForTimeout(800)
      const n1 = await nbObjets(page)
      const r2 = await deposer(page, cdp, 640, 430, { tenir: 400 })
      await attendrePose(page)
      const t = await page.evaluate(() => document.getElementById('toast').textContent)
      const sd2 = await sonde(page)
      j.cas('E2 · vue trop dense (×0,1, > 20 000 traits) : refus ANNONCÉ, rien de posé, aucune frame au-delà de 8,33 ms au p95',
        '+0 · toast « Trop d’encre » · p95 ≤ 8,33',
        `+${(await nbObjets(page)) - n1} · « ${t} » · ${sd2?.objets} objets comptés · ${r2.frames.length} frames p95 ${p95(r2.frames).toFixed(2)} max ${r2.frames.length ? Math.max(...r2.frames).toFixed(2) : '—'}`,
        (await nbObjets(page)) === n1 && /Trop d’encre/.test(t) && p95(r2.frames) <= 8.33)
      j.cas('E · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      // une session qui casse ne tait pas les suivantes (le témoin rouge doit
      // rougir partout, pas à la première exception)
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION F — ?legacy=1 ═════ */
  if (joue('F')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?legacy=1', w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, cercle(640, 430, 150), { type: 'mouse' })
      await frame(page, 6)
      await choisirCouleur(page, FILL)
      const idC = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      const geo = await contourDe(page, idC)
      const pose = await page.evaluate(() => {
        const c = window.__encre.camera
        return { nd: c.node, x: c.x, y: c.y, zoom: c.zoom }
      })
      await sequenceOracle(j, page, cdp, 'F (legacy)', geo, [640, 430], [1, 100], pose)
      j.cas('F · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      // une session qui casse ne tait pas les suivantes (le témoin rouge doit
      // rougir partout, pas à la première exception)
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION G — NŒUD PROFOND : le contour dans l'ANCÊTRE ═════ */
  if (joue('G')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      // à la racine, à ×2·10⁹ (sous le seuil d'étage 2³²) autour d'un point quelconque
      await viser(page, 0, 1234.56789, -987.654321, 2e9)
      await geste(cdp, cercle(640, 430, 60), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, FILL)
      const idC = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      // ×2,5 au centre du cercle : la caméra plonge d'un étage, le cercle reste dans la racine
      await page.evaluate(() => {
        const c = window.__encre.camera
        c.zoomAtDirect(640, 430, 2.5)
      })
      await frame(page, 8)
      await page.waitForTimeout(350)
      const cam = await page.evaluate(() => window.__encre.etageCam())
      const geo = await contourDe(page, idC)
      j.cas('G · prémisse : la caméra est dans un ÉTAGE, le contour dans le nœud ancêtre (la racine)', 'caméra ≠ 0 · contour 0',
        `caméra ${cam.node} · contour ${geo.nd}`, cam.node !== 0 && geo.nd === 0)
      const pose = await page.evaluate(() => {
        const c = window.__encre.camera
        c.poserVue(c.node)
        return { nd: c.node, x: c.vueX, y: c.vueY, zoom: c.vueZoom }
      })
      const c0 = await page.evaluate(([x, y]) => {
        const c = window.__encre.camera
        c.noeudVersEcran(x, y, 0)
        return [c.ecrX, c.ecrY]
      }, [geo.cx, geo.cy])
      const r = await sequenceOracle(j, page, cdp, 'G (étage)', geo, c0, [1, 100], pose)
      j.cas('G · l’aplat naît dans le nœud du REGARD (l’étage), pas dans celui du contour', `nœud ${cam.node}`,
        `nœud ${r.aplat?.nd}`, r.aplat !== null && r.aplat.nd === cam.node)
      j.cas('G · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      // une session qui casse ne tait pas les suivantes (le témoin rouge doit
      // rougir partout, pas à la première exception)
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION V — PROFONDEUR ET ÉTAGES (ColorDrop T9b, banc d'exploration) ═════ */
  if (joue('V')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      const arc = (cx, cy, R, a0, a1, n = 60) => {
        const pts = []
        for (let i = 0; i <= n; i++) {
          const a = a0 + ((a1 - a0) * i) / n
          pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a), 0.5])
        }
        return pts
      }
      const ecranVersNoeud = (x, y, nd) => page.evaluate(([a, b, n]) => {
        const c = window.__encre.camera
        c.ecranVersNoeud(a, b, n)
        return [c.ptX, c.ptY]
      }, [x, y, nd])
      const poseCourante = () => page.evaluate(() => {
        const c = window.__encre.camera
        c.poserVue(c.node)
        return { nd: c.node, x: c.vueX, y: c.vueY, zoom: c.vueZoom }
      })

      // V1 — UN CONTOUR À CHEVAL SUR DEUX ÉTAGES : une moitié tracée à la racine
      // (×2·10⁹), l'autre après la plongée dans l'étage (×2,5 au centre) — le lot
      // multi-nœuds doit voir les deux, l'aplat les border toutes deux
      await choisirCouleur(page, ENCRE)
      await viser(page, 0, 4321.123, -876.5, 2e9)
      const centreRacine = await ecranVersNoeud(640, 430, 0)
      await geste(cdp, arc(640, 430, 60, -0.15, Math.PI + 0.15), { type: 'mouse' })
      await frame(page, 4)
      const idBas = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 430, 2.5))
      await frame(page, 8)
      await page.waitForTimeout(350)
      await geste(cdp, arc(640, 430, 150, Math.PI - 0.15, 2 * Math.PI + 0.15), { type: 'mouse' })
      await frame(page, 4)
      const idHaut = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      const nds = await page.evaluate(([a, b]) => [window.__encre.strokes[a].nd ?? 0, window.__encre.strokes[b].nd ?? 0], [idBas, idHaut])
      j.cas('V1 · prémisse : le contour est fait de DEUX traits de deux étages (racine, puis l’étage du regard)', 'nœuds 0 et ≠ 0',
        JSON.stringify(nds), nds[0] === 0 && nds[1] !== 0)
      await choisirCouleur(page, FILL)
      // le contour de l'oracle : le cercle entier, centre et rayon lus en racine
      const g0 = await contourDe(page, idBas)
      const geoV1 = { ...g0, cx: centreRacine[0], cy: centreRacine[1], rmin: 60 / 2e9, rmoy: 60 / 2e9 }
      const poseV1 = await poseCourante()
      const rV1 = await sequenceOracle(j, page, cdp, 'V1 (à cheval sur deux étages)', geoV1, [640, 430], [1, 100], poseV1)
      const oHaut = await page.evaluate((i) => window.__encre.strokes[i].order, idHaut)
      j.cas('V1 · l’aplat passe SOUS les deux moitiés (order < celui de chacune)', 'order < les deux',
        `aplat ${rV1.aplat?.order} · moitiés ${g0.order} / ${oHaut}`, rV1.aplat !== null && rV1.aplat.order < oHaut)
      // CONTRE-PREUVE : la frontière au BORD de l'encre (sabotage `sansMediane`) —
      // l'oracle de T4, joué à cheval sur les deux étages, DOIT trouver du papier
      await touche(page, 'Meta+z')
      const sabV1 = await page.evaluate(() => (typeof window.__encre.colorDropSabotage === 'function' ? window.__encre.colorDropSabotage({ sansMediane: true }) : null))
      if (sabV1 !== null) {
        try {
          await viser(page, poseV1.nd, poseV1.x, poseV1.y, poseV1.zoom)
          await deposer(page, cdp, 640, 430)
          await attendrePose(page)
        } finally {
          await page.evaluate(() => window.__encre.colorDropSabotage({}))
        }
        await jugerVues(j, page, 'V1 · frontière au BORD (sans médiane), à cheval sur deux étages', geoV1, rV1.cols, rV1.vues, { contrePreuve: true })
        await touche(page, 'Meta+z')
      } else j.nonJoue('contre-preuve de V1', 'sabotage `sansMediane` absent')

      // V2 — NÉ À LA RACINE juste sous le seuil d'étage (×2·10⁹), JUGÉ au-delà
      // (×2·10¹¹, la caméra a plongé) : les oracles de T4 de part et d'autre
      await choisirCouleur(page, ENCRE)
      await viser(page, 0, -2222.25, 3333.5, 2e9)
      await geste(cdp, cercle(640, 430, 80), { type: 'mouse' })
      await frame(page, 4)
      const idV2 = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      await choisirCouleur(page, FILL)
      const geoV2 = await contourDe(page, idV2)
      const poseV2 = await poseCourante()
      const rV2 = await sequenceOracle(j, page, cdp, 'V2 (né à la racine ×2·10⁹, vu dans l’étage)', geoV2, [640, 430], [1, 100], poseV2)
      await viser(page, poseV2.nd, poseV2.x, poseV2.y, poseV2.zoom * 100)
      const ndV2 = await page.evaluate(() => window.__encre.camera.node)
      j.cas('V2 · prémisse : la vue ×100 est DANS l’étage (la caméra a plongé), l’aplat dans la racine', 'caméra ≠ 0 · aplat 0',
        `caméra ${ndV2} · aplat ${rV2.aplat?.nd}`, ndV2 !== 0 && rV2.aplat?.nd === 0)

      // V3 — NÉ DANS L'ÉTAGE, VU APRÈS LA REMONTÉE : contour et aplat posés dans
      // l'étage tout près de son plancher (hystérésis : ×3·10⁸ après ×5·10⁹), puis
      // un dézoom ×0,8 fait remonter la caméra à la racine — l'oracle y est rejoué
      await viser(page, 0, 7777.5, 1111.25, 2e9)
      await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 430, 2.5))
      await frame(page, 8)
      await page.waitForTimeout(350)
      await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 430, 3e8 / window.__encre.camera.zoom))
      await frame(page, 8)
      await page.waitForTimeout(350)
      const camV3 = await page.evaluate(() => window.__encre.etageCam())
      await choisirCouleur(page, ENCRE)
      await geste(cdp, cercle(640, 430, 110), { type: 'mouse' })
      await frame(page, 4)
      const idV3 = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      await choisirCouleur(page, FILL)
      const geoV3 = await contourDe(page, idV3)
      const poseV3 = await poseCourante()
      // la vue d'APRÈS la remontée, prise AVANT le dépôt (même pose, même capture)
      await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 430, 0.8))
      await frame(page, 8)
      await page.waitForTimeout(350)
      const poseRemontee = await poseCourante()
      const papier = await papierDe(page)
      const colsV3 = { P: rgb(papier), F: rgb(FILL), K: rgb(geoV3.couleur) }
      const vuesRemontee = await vuesAvant(page, geoV3, colsV3, [1], poseRemontee)
      await viser(page, poseV3.nd, poseV3.x, poseV3.y, poseV3.zoom)
      const rV3 = await sequenceOracle(j, page, cdp, 'V3 (né dans l’étage)', geoV3, [640, 430], [1, 100], poseV3)
      j.cas('V3 · prémisse : contour et aplat nés dans l’ÉTAGE, la vue d’après dézoom est remontée à la RACINE', 'contour ≠ 0 · aplat ≠ 0 · vue 0',
        `étage ${camV3.node} · contour ${geoV3.nd} · aplat ${rV3.aplat?.nd} · vue ${poseRemontee.nd}`,
        camV3.node !== 0 && geoV3.nd !== 0 && rV3.aplat?.nd === geoV3.nd && poseRemontee.nd === 0)
      // LA REMONTÉE (constat A97, préexistant, hors ColorDrop) : à la racine, les
      // nœuds DESCENDANTS ne sont pas actifs (`noeudsActifs` = la caméra et ses
      // ancêtres) — le CONTOUR lui-même, né dans l'étage, disparaît au dézoom qui
      // fait remonter (88 px à l'écran une frame avant). Le cas asserte la
      // réparation (rouge connu) ; l'oracle de l'aplat n'est joué que si le
      // contour se voit, sans quoi il ne mesurerait rien.
      const v0 = vuesRemontee[0]
      const cRem = comparer(v0.av, v0.av, v0.vue, geoV3, colsV3, v0.vue)
      j.cas('V3 · le CONTOUR né dans l’étage se voit encore après le dézoom qui fait remonter la caméra à la racine', `encre > 1 % des px vus`,
        `${cRem.encreAv} px d’encre sur ${cRem.vus}`, cRem.encreAv > 0.01 * cRem.vus, { dette: 'A97' })
      if (cRem.encreAv > 0.01 * cRem.vus) await jugerVues(j, page, 'V3 (vu de la racine après la remontée)', geoV3, colsV3, vuesRemontee)
      else j.note('V3 · oracle de l’aplat vu de la racine NON JOUÉ : son contour n’y est pas rendu (A97)')
      j.cas('V · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION H — ?pression=v1 arrive au Worker ═════ */
  if (joue('H')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?pression=v1', w: W, h: H, init: instrumenterFrames })
    try {
      await frame(page, 6)
      await deposer(page, cdp, 640, 430, { pas: 12, tenir: 400 })
      await attendrePose(page)
      const sd = await sonde(page)
      j.cas('H · `?pression=v1` est recopié dans l’URL du Worker (tessellate.ts l’y lit)', 'requête du Worker ∋ pression=v1',
        `« ${sd?.requete ?? '—'} »`, /pression=v1/.test(sd?.requete ?? ''))
      j.cas('H · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      // une session qui casse ne tait pas les suivantes (le témoin rouge doit
      // rougir partout, pas à la première exception)
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }


  /* ═════ SESSION I — remplissages IMBRIQUÉS sous le MÊME contour (garde de T4) ═════ */
  if (joue('I')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      // la pose ÉPINGLÉE (n°57) : la même au rechargement, au bit
      const pose = await page.evaluate(() => {
        const c = window.__encre.camera
        return { nd: c.node, x: c.x, y: c.y, zoom: c.zoom }
      })
      await viser(page, pose.nd, pose.x, pose.y, pose.zoom)
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, carre(CARRE), { type: 'mouse' })
      const vue = await vueDe(page, 0)
      const etats = [{ nom: 'contour', img: await captureStable(page, cdp) }]
      const toastsVus = []
      for (let k = 0; k <= LIGNES.length; k++) {
        if (k > 0) {
          // la ligne k retranche une bande de 40 px à DROITE de la zone remplie
          const x = LIGNES[k - 1]
          await choisirCouleur(page, ENCRE)
          await geste(cdp, segment(x, CARRE.y0 - 14, x, CARRE.y1 + 14, 48), { type: 'mouse' })
          etats.push({ nom: `ligne ${k}`, img: await captureStable(page, cdp) })
        }
        await choisirCouleur(page, FILLS[k])
        const n0 = await nbObjets(page)
        // la graine, toujours dans la zone RESTANTE, qui touche le carré à gauche
        await deposer(page, cdp, GRAINE[0], GRAINE[1])
        await attendrePose(page)
        const t = await toastVu(page)
        if (t !== '') toastsVus.push(`niveau ${k} : « ${t} »`)
        const img = await captureStable(page, cdp)
        etats.push({ nom: `remplissage ${k}`, img })
        const sd = await sonde(page)
        const a = await dernierAplat(page)
        const vu = pixelEcran(img, GRAINE[0], GRAINE[1])
        j.cas(`I · niveau ${k} : l’aplat imbriqué est posé ET VISIBLE — le pixel à la graine est sa couleur`,
          `+1 · ${FILLS[k]} à l’écran`,
          `+${(await nbObjets(page)) - n0} · ${a === null ? 'aucun aplat' : `aplat ${a.id} order ${a.order}`} · écran ${vu} (écart ${ecart(vu, rgb(FILLS[k]))}) · ${sd?.bilan?.split(' · ').slice(1, 3).join(' · ') ?? '—'}`,
          (await nbObjets(page)) - n0 === 1 && ecart(vu, rgb(FILLS[k])) <= 12)
        if (k === 4 || k === LIGNES.length) {
          const lus = sondesEscalier(k).map((p) => ({ ...p, lu: pixelEcran(img, p.x, p.y) }))
          const faux = lus.filter((p) => ecart(p.lu, rgb(FILLS[p.j])) > 12)
          const lignes = [CARRE.x0, ...LIGNES.slice(0, k)].map((x) => pixelEcran(img, x, CY))
          const lignesFaussees = lignes.filter((p) => ecart(p, rgb(ENCRE)) > 40)
          const inv = invariantImbrique(await releveOrdres(page))
          j.cas(`I · ${k + 1} niveaux : l’escalier des couleurs est lisible bande par bande, le contour et les ${k} lignes restent PAR-DESSUS`,
            `${k + 1} bandes à leur couleur · ${k + 1} lignes à l’encre · aplats sous les lignes, écarts ≥ 0,6`,
            `${k + 1 - faux.length}/${k + 1} bandes${faux.length ? ` (1re fausse : niveau ${faux[0].j} lu ${faux[0].lu})` : ''} · ${lignes.length - lignesFaussees.length}/${lignes.length} lignes · écart d’order min ${inv.ecartMin.toFixed(4)} · sous ${inv.sous}`,
            faux.length === 0 && lignesFaussees.length === 0 && inv.ok)
        }
      }
      j.note(`I · toasts pendant les poses : ${toastsVus.length ? toastsVus.join(' ⏎ ') : 'aucun'}`)
      const avantRecharge = await releveOrdres(page)
      // ⌘Z ×19 : chaque état d'avant, AU PIXEL ; ⇧⌘Z ×19 : chaque état d'après
      let pireU = null
      let fauxU = 0
      for (let i = etats.length - 1; i >= 1; i--) {
        await touche(page, 'Meta+z')
        const e = ecartImages(etats[i - 1].img, await captureStable(page, cdp), vue)
        if (e.px > 0) fauxU++
        if (pireU === null || e.px > pireU.e.px) pireU = { nom: etats[i - 1].nom, e }
      }
      j.cas(`I · ⌘Z ×${etats.length - 1} : chaque pas rend l’état d’avant AU PIXEL (remplissages, places ouvertes, lignes)`,
        '0 pas faux', `${fauxU} pas faux · pire « ${pireU?.nom} » : ${pireU ? fmtE(pireU.e) : '—'}`, fauxU === 0)
      let pireR = null
      let fauxR = 0
      for (let i = 1; i < etats.length; i++) {
        await touche(page, 'Meta+Shift+z')
        const e = ecartImages(etats[i].img, await captureStable(page, cdp), vue)
        if (e.px > 0) fauxR++
        if (pireR === null || e.px > pireR.e.px) pireR = { nom: etats[i].nom, e }
      }
      j.cas(`I · ⇧⌘Z ×${etats.length - 1} : chaque pas rend l’état d’après AU PIXEL`,
        '0 pas faux', `${fauxR} pas faux · pire « ${pireR?.nom} » : ${pireR ? fmtE(pireR.e) : '—'}`, fauxR === 0)
      const apresRedo = await releveOrdres(page)
      const memes = (a, b) => a.contour === b.contour && a.aplats.length === b.aplats.length && a.aplats.every((v, k) => v === b.aplats[k]) &&
        a.lignes.length === b.lignes.length && a.lignes.every((v, k) => v === b.lignes[k])
      j.cas('I · après ⌘Z puis ⇧⌘Z, les `order` sont ceux de la pose AU BIT (valeurs rendues, pas recalculées)',
        'identiques', `contour ${avantRecharge.contour} → ${apresRedo.contour} · aplats ${avantRecharge.aplats.join(', ')} → ${apresRedo.aplats.join(', ')}`,
        memes(avantRecharge, apresRedo))
      // RECHARGEMENT — les `order` décalés sont persistés
      await page.evaluate(() => window.__encre.flushEcritures?.())
      await page.waitForTimeout(400)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await cacherToast(page)
      await frame(page, 8)
      await viser(page, pose.nd, pose.x, pose.y, pose.zoom)
      const eRel = ecartImages(etats[etats.length - 1].img, await captureStable(page, cdp), await vueDe(page, 0))
      const relu = await releveOrdres(page)
      j.cas('I · rechargé : le dessin est le même AU PIXEL, et les `order` relus sont ceux de la session',
        '0 px · order identiques', `${fmtE(eRel)} · contour ${relu.contour} · aplats ${relu.aplats.join(', ')}`,
        eRel.px === 0 && memes(avantRecharge, relu))
      const st = await page.evaluate(() => window.__encre.state?.())
      j.cas('I · aucun `order` négatif ni hors contrat : le tri des tuiles ne s’est jamais replié', 'orderFallbacks 0 · tous ≥ 0',
        `orderFallbacks ${st?.orderFallbacks ?? '—'} · min ${Math.min(relu.contour, ...relu.aplats, ...relu.lignes)}`,
        (st?.orderFallbacks ?? 0) === 0 && Math.min(relu.contour, ...relu.aplats, ...relu.lignes) >= 0)
      j.cas('I · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION J — FUSION GOMMÉE : une bande à plancher passe sur le contour ═════ */
  if (joue('J')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      // un trait témoin d'abord : le contour n'est pas l'encre la plus ancienne,
      // le remplissage simple n'a pas à ouvrir de place
      await geste(cdp, segment(160, 700, 240, 700, 12), { type: 'mouse' })
      await geste(cdp, cercle(640, 430, 150), { type: 'mouse' })
      await frame(page, 4)
      // LE DESSUS : une verticale orange, et une gomme qui passe sur le contour du
      // dessous (autre calque : elle ne le mord pas) et MORD l'orange en partie —
      // la morsure partielle garde la bande (cf. banc:gomme-fusion)
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      const haut = await page.evaluate(() => window.__encre.layers.activeId)
      await reglerTaille(page, 25)
      await choisirCouleur(page, '#e07020')
      await geste(cdp, segment(420, 350, 420, 510, 24), { type: 'mouse' })
      await choisirOutil(page, 'gomme')
      await reglerTaille(page, 25)
      await geste(cdp, segment(515, 430, 440, 430, 24), { type: 'mouse' })
      await frame(page, 4)
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 10)
      const fusionne = await page.evaluate((id) => {
        const X = window.__encre
        X.layerHooks.onMergeDown(id)
        return !X.layers.layers().some((l) => l.id === id)
      }, haut)
      await frame(page, 6)
      await page.waitForTimeout(450)
      await frame(page, 4)
      const bandes = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.erase).map((s) => ({ order: s.order, plancher: s.plancher ?? null })))
      const sousBande = pixelEcran(await captureStable(page, cdp), 490, 430)
      j.cas('J · prémisse : la fusion a eu lieu, la bande porte un PLANCHER, et à l’écran le contour du dessous est INTACT sous elle',
        'fusionné · plancher · encre sous la bande', `fusionné ${fusionne} · bandes ${JSON.stringify(bandes)} · écran (490, 430) ${sousBande}`,
        fusionne && bandes.length > 0 && bandes.every((b) => b.plancher !== null) && ecart(sousBande, rgb(ENCRE)) <= 60)
      await choisirCouleur(page, FILL)
      const n0 = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const t = await toastVu(page)
      const a = await dernierAplat(page)
      const centre = pixelEcran(await captureStable(page, cdp), 640, 430)
      j.cas('J · la bande à plancher n’OUVRE pas le contour au masque : la zone est fermée, l’aplat posé (pas de fuite)',
        `+1 · ${FILL} · pas de toast de fuite`, `+${(await nbObjets(page)) - n0} · ${a === null ? 'aucun aplat' : `aplat ${a.color} order ${a.order}`} · centre ${centre} · « ${t} »`,
        (await nbObjets(page)) - n0 === 1 && a !== null && a.color === FILL && ecart(centre, rgb(FILL)) <= 12 && !/non fermée/.test(t))
      // UNE LIGNE coupe le cercle, la goutte tombe dans la moitié gauche : le
      // créneau sous le contour est trop étroit, et l'ouvrir déplacerait le plancher
      await choisirCouleur(page, ENCRE)
      await geste(cdp, segment(640, 266, 640, 594, 40), { type: 'mouse' })
      await choisirCouleur(page, FILL2)
      const n1 = await nbObjets(page)
      await deposer(page, cdp, 560, 430)
      await attendrePose(page)
      const t2 = await toastVu(page)
      const gauche = pixelEcran(await captureStable(page, cdp), 560, 430)
      j.cas('J · remplissage imbriqué qui exigerait d’ouvrir la place sous un plancher : REFUSÉ, et dit — rien n’est posé',
        '+0 · toast « Zone trop imbriquée »', `+${(await nbObjets(page)) - n1} · « ${t2} » · écran gauche ${gauche}`,
        (await nbObjets(page)) === n1 && /Zone trop imbriquée/.test(t2))
      j.cas('J · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION K — ÉPOQUE : le document remplacé pendant le calcul ═════ */
  if (joue('K')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, cercle(640, 430, 150), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, FILL)
      // le MÊME document, réimporté : historique vidé (sommet nul), même compte
      // d'objets, même calque, même base — seule l'époque le distingue
      const b64 = (await page.evaluate(() => window.__encre.images.encre([]))).b64
      const signature = () => page.evaluate(() => {
        const X = window.__encre
        return { n: X.strokes.length, top: X.history.top() === null, calque: X.layers.activeId, base: X.ecriture().base }
      })
      await page.evaluate((b) => window.__encre.encreImporter(b), b64)
      await frame(page, 6)
      await page.waitForTimeout(300)
      const s0 = await signature()
      const n0 = await nbObjets(page)
      // la graine retenue 1,5 s par le banc : le réimport passe PENDANT le calcul
      await page.evaluate(() => {
        window.__cdGraine = 1500
      })
      await deposer(page, cdp, 640, 430, { pas: 16, tenir: 200 })
      const imp = await page.evaluate((b) => window.__encre.encreImporter(b), b64)
      const s1 = await signature()
      await attendrePose(page)
      await page.waitForTimeout(1600)
      await attendrePose(page)
      await page.evaluate(() => {
        window.__cdGraine = null
      })
      const t = await toastVu(page)
      const geste1 = (await sonde(page))?.geste ?? null
      const premisse = imp?.ok === true && s0.n === s1.n && s0.top && s1.top && s0.calque === s1.calque && s0.base === s1.base
      j.cas('K · prémisse : le réimport a eu lieu PENDANT le calcul, et la signature d’avant l’époque y est AVEUGLE (même compte, sommet nul, même calque, même base)',
        'réimport ok · signatures égales hors jeton', `réimport ${imp?.ok} · avant ${JSON.stringify(s0)} · après ${JSON.stringify(s1)}`, premisse)
      j.cas('K · le document remplacé pendant le calcul : rien n’est posé, et c’est dit',
        '+0 · toast « Le dessin a changé » · geste refermé', `+${(await nbObjets(page)) - n0} · « ${t} » · geste ${JSON.stringify(geste1)}`,
        (await nbObjets(page)) === n0 && /a changé pendant le calcul/.test(t) && geste1 === null)
      j.cas('K · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION L — DÉLAI : un Worker qui ne répond pas ═════ */
  if (joue('L')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, cercle(640, 430, 150), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, FILL)
      // le délai de production (30 s) raccourci à 1,5 s par la sonde ; la graine
      // retenue par le BANC — le Worker ne répondra jamais
      const sab = await page.evaluate(() => window.__encre.colorDropSabotage?.({ delaiMs: 1500 }) ?? null)
      await page.evaluate(() => {
        window.__cdGraine = 'muet'
      })
      const n0 = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      const pendant = (await sonde(page))?.geste ?? null
      await frame(page, 4)
      await page.waitForTimeout(2600)
      await frame(page, 6)
      const sd = await sonde(page)
      const t = await toastVu(page)
      j.cas('L · sans réponse du calcul, l’attente se referme d’ELLE-MÊME (délai) et le dit — goutte retirée, rien posé',
        'attente puis geste null · goutte cachée · toast « pas répondu » · +0',
        `pendant ${JSON.stringify(pendant)} · délai ${JSON.stringify(sab?.delaiMs ?? null)} · après ${JSON.stringify(sd?.geste ?? null)} · goutte ${sd?.goutteVisible} · « ${t} » · +${(await nbObjets(page)) - n0}`,
        pendant?.phase === 'attente' && sd?.geste === null && sd?.goutteVisible === false && /pas répondu/.test(t) && (await nbObjets(page)) === n0)
      // le geste suivant remplit : le Worker arrêté est recréé
      await page.evaluate(() => {
        window.__cdGraine = null
      })
      const n1 = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const a = await dernierAplat(page)
      const sd2 = await sonde(page)
      j.cas('L · le geste SUIVANT remplit (le calcul en arrière-plan est recréé)', `+1 · ${FILL}`,
        `+${(await nbObjets(page)) - n1} · ${a === null ? 'aucun aplat' : `aplat ${a.color}`} · Worker mort ${sd2?.workerMort} · geste ${JSON.stringify(sd2?.geste ?? null)} · « ${await toastVu(page)} »`,
        (await nbObjets(page)) - n1 === 1 && a !== null && a.color === FILL)
      await page.evaluate(() => window.__encre.colorDropSabotage?.({}))
      j.cas('L · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION M — T4 × A69 : la place s'ouvre sous une LOUPE et pendant un GLISSEMENT ═════ */
  // Jouée TROIS fois : saine, puis sous chacun de ses deux sabotages, qui DOIVENT
  // faire tomber leur cas — la porte d'A69 retirée (`sansPorte`, de l'app : le
  // glissé passe sous U), et le décalage des coupures rendues retiré (`sansRemap`,
  // du banc : `decalerOrdres` enveloppé sur l'INSTANCE du champ rend aux
  // `relachees` leurs valeurs d'avant).
  for (const sabotage of joue('M') ? [null, 'sansPorte', 'sansRemap'] : []) {
    const tag = sabotage === null ? 'M' : `M[${sabotage}]`
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: M_QUERY, w: W, h: H, init: instrumenterFrames })
    try {
      if (sabotage === 'sansPorte') await page.evaluate(() => window.__encre.colorDropSabotage({ sansPorte: true }))
      await cacherToast(page)
      await frame(page, 6)
      // Ni teinte ni fourmis sur la sélection : le glissé se lit à SA couleur, et
      // une frontière animée ne fausse pas les égalités au pixel.
      await page.evaluate(() => window.__encre.signaletique({ fill: false, ants: false }))
      const pose = await page.evaluate(() => {
        const c = window.__encre.camera
        return { nd: c.node, x: c.x, y: c.y, zoom: c.zoom }
      })
      const travail = () => viser(page, pose.nd, pose.x, pose.y, pose.zoom)
      const decalee = () => viser(page, pose.nd, pose.x - M_DECALAGE / pose.zoom, pose.y, pose.zoom)
      const tracerM = async (pts) => {
        const g = await obstacle(page, pts)
        if (g !== null) throw new Error(`tracé masqué : ${g}`)
        await geste(cdp, pts, { type: 'mouse' })
        await frame(page, 3)
        return page.evaluate(() => window.__encre.strokes.length - 1)
      }
      await travail()
      // T′ — le plus ANCIEN, long, ancre hors champ : sous loupe, SOUS le seuil
      await decalee()
      await reglerTaille(page, 24)
      await reglerOpacite(page, 0.5)
      await choisirCouleur(page, M_COUL.tp)
      const idTp = await tracerM(segment(100, M_YTP, 1220, M_YTP, 56))
      // le CARRÉ (opaque) : l'encre du bord, dont l'`order` borne le créneau
      await travail()
      await reglerTaille(page, 10)
      await reglerOpacite(page, 1)
      await choisirCouleur(page, ENCRE)
      const idC = await tracerM(carre(M_CARRE))
      // T — long, ancre hors champ : sous loupe, AU-DESSUS du seuil (il montera)
      await decalee()
      await reglerTaille(page, 24)
      await reglerOpacite(page, 0.5)
      await choisirCouleur(page, M_COUL.t)
      const idT = await tracerM(segment(100, M_YT, 1220, M_YT, 56))
      // U — au champ, plus RÉCENT que T′ et T : il les glace ; G — au champ, plus
      // récent que U : une fois glissé, il passe DESSUS
      await travail()
      await reglerTaille(page, 16)
      await choisirCouleur(page, M_COUL.u)
      const idU = await tracerM(segment(M_XU, 280, M_XU, 520, 30))
      await choisirCouleur(page, M_COUL.g)
      const idG = await tracerM(segment(140, M_YG, 360, M_YG, 30))
      await reglerOpacite(page, 1)
      await frame(page, 6)
      await page.waitForTimeout(350)
      const etatM = () => page.evaluate(([tp, c, t, u, g]) => {
        const S = window.__encre.strokes
        const lu = (i) => {
          const s = S[i]
          return {
            order: s.order,
            loupe: s.loupe === true,
            dragging: s.dragging === true,
            uDepth: s.mesh?.shader?.resources?.grainMesh?.uniforms?.uDepth ?? null,
          }
        }
        return { tp: lu(tp), c: lu(c), t: lu(t), u: lu(u), g: lu(g) }
      }, [idTp, idC, idT, idU, idG])
      const e0 = await etatM()
      j.cas(`${tag} · prémisse : T′ et T SOUS LOUPE (ancre hors champ, seuils abaissés), U, G et le carré au champ ; ordre T′ < carré < T < U < G`,
        'T′ ᴸ · T ᴸ · U, G, carré au champ · ordre croissant',
        `T′ ${e0.tp.order}${e0.tp.loupe ? 'ᴸ' : ''} · carré ${e0.c.order}${e0.c.loupe ? 'ᴸ' : ''} · T ${e0.t.order}${e0.t.loupe ? 'ᴸ' : ''} · U ${e0.u.order}${e0.u.loupe ? 'ᴸ' : ''} · G ${e0.g.order}${e0.g.loupe ? 'ᴸ' : ''}`,
        e0.tp.loupe && e0.t.loupe && !e0.u.loupe && !e0.g.loupe && !e0.c.loupe &&
          e0.tp.order < e0.c.order && e0.c.order < e0.t.order && e0.t.order < e0.u.order && e0.u.order < e0.g.order)
      // NIVEAU 0 : le créneau ]−∞ ; carré[ est assez large, rien ne s'ouvre
      await choisirCouleur(page, FILL)
      await deposer(page, cdp, M_GRAINE[0], M_GRAINE[1])
      await attendrePose(page)
      const a0 = await dernierAplat(page)
      const sd0 = await sonde(page)
      j.cas(`${tag} · niveau 0 : l’aplat est posé sous le carré SANS ouvrir la place`, '+1 aplat · order < carré · pas de place ouverte',
        `${a0 === null ? 'aucun aplat' : `aplat ${a0.id} order ${a0.order}`} · ${sd0?.bilan ?? '—'}`,
        a0 !== null && a0.order < e0.c.order && !/OUVERTE/.test(sd0?.bilan ?? ''))
      // la LIGNE qui retranche une bande à droite : la zone restante touche le
      // carré ET l'aplat 0 — créneau ]aplat 0 ; carré[ trop étroit au niveau 1
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      await tracerM(segment(M_LIGNE, M_CARRE.y0 - 14, M_LIGNE, M_CARRE.y1 + 14, 48))
      await choisirCouleur(page, FILL2)
      // L'ÉTAT D'INTERFACE des captures entières est le même partout : outil de
      // sélection ouvert puis Échap ×2 (le premier lève la sélection, le second
      // range la barre de l'outil — mesuré : sans lui, 15 684 px d'écart en bas
      // de l'écran entre une capture faite après UN Échap et une après deux)
      const etatImage = async () => {
        await touche(page, 'Escape')
        await touche(page, 'Escape')
        return captureStable(page, cdp)
      }
      await choisirOutil(page, 'selection')
      const vue = await vueDe(page, 0)
      const refPre = await etatImage()
      await choisirOutil(page, 'selection')
      // G sélectionné d'un TAP (un lasso couperait U, qui le croise)
      await geste(cdp, [[M_POINTE[0], M_POINTE[1], 0.6]], { type: 'pen' })
      await frame(page, 3)
      const sel = await page.evaluate(() => window.__encre.state().selection)
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: W - 8, y: H - 8, button: 'none', buttons: 0, pointerType: 'mouse' })
      // LA GOUTTE relâchée, la graine RETENUE par le banc : la zone n'est pas encore
      // calculée quand le glissement commence
      await page.evaluate(() => {
        window.__cdGraine = 'retenue'
      })
      await deposer(page, cdp, M_GRAINE[0], M_GRAINE[1])
      let retenue = false
      for (let k = 0; k < 60 && !retenue; k++) {
        retenue = await page.evaluate(() => window.__cdRetenue !== null)
        if (!retenue) await attendre(50)
      }
      const phase = (await sonde(page))?.geste?.phase ?? null
      // LE GLISSEMENT de G, pointe TENUE
      await geste(cdp, segment(M_POINTE[0], M_POINTE[1], M_POINTE[0], M_POINTE[1] + M_DY, 8, 0.6), { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const e1 = await etatM()
      j.cas(`${tag} · prémisse : la goutte attend sa zone (graine retenue) pendant que G, seul sélectionné, GLISSE pointe tenue`,
        'attente · graine retenue · sélection 1 · G glisse, ni U ni T',
        `${phase} · retenue ${retenue} · sélection ${sel} · G ${e1.g.dragging ? 'glisse' : 'immobile'} · U ${e1.u.dragging} · T ${e1.t.dragging}`,
        phase === 'attente' && retenue && sel === 1 && e1.g.dragging && !e1.u.dragging && !e1.t.dragging)
      // LE CADRE de la sélection est dessiné dans le canvas : aucune sonde à ≤ 12 px
      // d'une poignée ni à ≤ 3 px d'un trait du cadre
      const surCadre = (pg) => {
        if (pg === null) return 0
        const [x0, y0] = pg.nw
        const [x1, y1] = pg.se
        return Object.values(M_SONDES).filter(([x, y]) =>
          Object.values(pg).some(([hx, hy]) => Math.max(Math.abs(hx - x), Math.abs(hy - y)) <= 12) ||
          ((Math.abs(y - y0) <= 3 || Math.abs(y - y1) <= 3) && x >= x0 - 3 && x <= x1 + 3) ||
          ((Math.abs(x - x0) <= 3 || Math.abs(x - x1) <= 3) && y >= y0 - 3 && y <= y1 + 3)).length
      }
      const cadre = surCadre(await page.evaluate(() => window.__encre.poignees()))
      const gene = await obstacle(page, Object.values(M_SONDES))
      j.cas(`${tag} · prémisse : les sondes sont sur le CANVAS, loin du cadre de sélection et de ses poignées`, 'libres · 0 sur le cadre',
        `${gene ?? 'libres'} · ${cadre} sur le cadre`, gene === null && cadre === 0)
      const avant = await sondesSansPointeM(page, M_SONDES)
      // L'OBSERVATION du champ (rien n'y est commandé) : les coupures rendues au
      // moment du décalage, ce que `recoller` en marque, les recuissons qui suivent
      await page.evaluate((sansRemap) => {
        const X = window.__encre
        const f = X.stack.fieldFor(X.layers.activeId, 0)
        const proto = Object.getPrototypeOf(f)
        const o = { decalages: [], recollages: [], bascules: 0, f }
        window.__bancM = o
        f.decalerOrdres = function (seuil, delta) {
          const rel = [...this.relachees]
          proto.decalerOrdres.call(this, seuil, delta)
          // SABOTAGE (contre-preuve) : les coupures rendues gardent leurs valeurs
          // d'AVANT le décalage — le comportement d'avant le correctif (b).
          if (sansRemap) this.relachees.splice(0, this.relachees.length, ...rel)
          o.decalages.push({ seuil, delta, relachees: rel, relacheesApres: [...this.relachees], coupes: [...this.coupesHors], hors: [...this.horsChamp.entries()] })
        }
        f.recoller = function () {
          const r = [...this.relachees]
          const avantM = new Set()
          for (const list of this.entries.values()) for (const e of list) if (e.disordered) avantM.add(e)
          proto.recoller.call(this)
          let marques = 0
          for (const list of this.entries.values()) for (const e of list) if (e.disordered && !avantM.has(e)) marques++
          o.recollages.push({ relachees: r, coupes: [...this.coupesHors], marques })
        }
        f.stepRebake = function (d) {
          proto.stepRebake.call(this, d)
          if (this.job === null) o.bascules++
        }
      }, sabotage === 'sansRemap')
      const fluxM = () => page.evaluate(() => {
        const f = window.__bancM.f
        let n = 0
        for (const [k, list] of f.entries) if (k.endsWith('T')) for (const e of list) if (!e.dead && e.slots.size > 0) n++
        return n
      })
      const fluxAvant = await fluxM()
      // LA POSE : la graine part (et la seconde, celle de la graine posée sur
      // l'aplat 0, passe sans être retenue)
      const lachee = await page.evaluate(() => {
        window.__cdGraine = null
        return window.__cdLacherGraine()
      })
      await attendrePose(page)
      const sd1 = await sonde(page)
      const e2 = await etatM()
      const apres = await sondesSansPointeM(page, M_SONDES)
      const decal = await page.evaluate(() => window.__bancM.decalages.map(({ seuil, delta, relachees, relacheesApres, coupes, hors }) => ({ seuil, delta, relachees, relacheesApres, coupes, hors })))
      j.cas(`${tag} · prémisse : la pose a OUVERT la place PENDANT le glissement — T, U et G montés de 2, T′ resté, T′ et T toujours sous loupe, G toujours glissé`,
        'place OUVERTE · T, U, G +2 · T′ = · loupes · glisse',
        `graine lâchée ${lachee} · ${sd1?.bilan ?? '—'} · T′ ${e0.tp.order}→${e2.tp.order} · T ${e0.t.order}→${e2.t.order} · U ${e0.u.order}→${e2.u.order} · G ${e0.g.order}→${e2.g.order} · loupes T′ ${e2.tp.loupe} T ${e2.t.loupe} · G glisse ${e2.g.dragging}`,
        lachee && /OUVERTE/.test(sd1?.bilan ?? '') && e2.t.order === e0.t.order + 2 && e2.u.order === e0.u.order + 2 &&
          e2.g.order === e0.g.order + 2 && e2.tp.order === e0.tp.order && e2.tp.loupe && e2.t.loupe && e2.g.dragging)
      // LES COUPURES RENDUES (A69) suivent le décalage (correctif b) : celles que la
      // porte vient de rendre en déplaçant une coupure (T, G : leurs anciennes
      // places) sont, APRÈS `decalerOrdres`, les coupures qu'ils tiennent — et
      // `recoller` n'y voit rien à recoller. Sans le correctif, elles restent aux
      // valeurs d'avant, prises pour des places rendues.
      const dR = (await page.evaluate(() => window.__bancM.decalages))[0] ?? null
      const remapOk = dR !== null && dR.relachees.length > 0 && dR.relacheesApres.every((v) => dR.coupes.includes(v))
      if (sabotage !== 'sansPorte') j.cas(`${sabotage === 'sansRemap' ? 'contre-preuve · ' : ''}${tag} · (b) les coupures rendues sont, après le décalage, aux valeurs d'APRÈS — chacune est une coupure tenue`,
        'rendues ⊂ tenues', dR === null ? 'aucun décalage observé' : `rendues ${JSON.stringify(dR.relachees)} → ${JSON.stringify(dR.relacheesApres)} · tenues ${JSON.stringify(dR.coupes)}`,
        remapOk, sabotage === 'sansRemap' ? { contrePreuve: true } : undefined)
      if (sabotage === 'sansRemap') continue
      const ecartM = (a, b, cles) => Math.max(...cles.map((k) => Math.max(...a[k].map((v, c) => Math.abs(v - b[k][c])))))
      const fmtM = (o, cles) => cles.map((k) => `${k} ${o[k].join(',')}`).join(' · ')
      if (sabotage === null) {
        const depthFor = (o) => Math.max(1e-4, 1 - (o + 1) * 8e-7)
        const pres = (u, o) => u !== null && Math.abs(u - depthFor(o)) < 1e-9
        j.cas(`${tag} · la porte d’A69 : le mesh du glissé et celui de la loupe montée portent la profondeur de leur NOUVEL order, celle de T′ n’a pas bougé`,
          'uDepth = depthFor(order) ×3',
          `G ${e2.g.uDepth} (attendu ${depthFor(e2.g.order)}) · T ${e2.t.uDepth} (attendu ${depthFor(e2.t.order)}) · T′ ${e2.tp.uDepth} (attendu ${depthFor(e2.tp.order)})`,
          pres(e2.g.uDepth, e2.g.order) && pres(e2.t.uDepth, e2.t.order) && pres(e2.tp.uDepth, e2.tp.order))
        const d = decal[0] ?? null
        const coupesAttendues = [e2.tp.order, e2.t.order, e2.g.order].sort((a, b) => a - b)
        const coupesOk = d !== null && d.coupes.length === 3 && d.coupes.every((v, k) => v === coupesAttendues[k]) &&
          d.hors.every(([id, o]) => (id === idG ? o === e2.g.order : id === idT ? o === e2.t.order : id === idTp ? o === e2.tp.order : false))
        j.cas(`${tag} · les coupures hors champ d’A69 suivent leur trait (par la porte, AVANT le décalage des chunks) : celles de T′, T et G à leurs order courants`,
          `coupures ${coupesAttendues.join(', ')}`,
          d === null ? 'aucun décalage observé' : `coupures ${d.coupes.join(', ')} · hors champ ${JSON.stringify(d.hors)}`, coupesOk)
        const clesLoupe = ['corpsTp', 'croixTpU', 'corpsT', 'croixTU', 'corpsU']
        const eLoupe = ecartM(avant, apres, clesLoupe)
        j.cas(`${tag} · SOUS LOUPE : T′ (resté) et T (monté), leurs croisements avec U (au champ, plus récent) gardent opacité et place AU PIXEL avant/après l’ouverture`,
          `≤ ${M_TOL}/255`, `écart ${eLoupe} · avant ${fmtM(avant, clesLoupe)} | après ${fmtM(apres, clesLoupe)}`, eLoupe <= M_TOL)
        const clesG = ['corpsG', 'croixGU']
        const eG = ecartM(avant, apres, clesG)
        j.cas(`${tag} · GLISSÉ : le corps de G et son croisement avec U (G plus récent, DESSUS) gardent opacité et place AU PIXEL avant/après l’ouverture, pointe tenue`,
          `≤ ${M_TOL}/255`, `écart ${eG} · avant ${fmtM(avant, clesG)} | après ${fmtM(apres, clesG)}`, eG <= M_TOL)
      }
      // LA PLACE, jugée sans référence : au croisement, G (orange) sur U (bleu)
      // s'écrit ½·g + ¼·u + ¼·papier, U sur G ½·u + ¼·g + ¼·papier.
      const P = rgb(await papierDe(page))
      const g = rgb(M_COUL.g)
      const u = rgb(M_COUL.u)
      const gSurU = [0, 1, 2].map((c) => 0.5 * g[c] + 0.25 * u[c] + 0.25 * P[c])
      const uSurG = [0, 1, 2].map((c) => 0.5 * u[c] + 0.25 * g[c] + 0.25 * P[c])
      const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
      const lu = apres.croixGU
      j.cas(`${sabotage === 'sansPorte' ? 'contre-preuve · ' : ''}${tag} · GLISSÉ, la place sans référence : après l’ouverture, le croisement G × U est « G sur U », pas « U sur G »`,
        `plus près de ${gSurU.map(Math.round)} que de ${uSurG.map(Math.round)}`,
        `${lu.join(',')} · distances ${dist(lu, gSurU).toFixed(1)} / ${dist(lu, uSurG).toFixed(1)}`, dist(lu, gSurU) < dist(lu, uSurG),
        sabotage === 'sansPorte' ? { contrePreuve: true } : undefined)
      if (sabotage === 'sansPorte') continue
      // LE RELÂCHÉ : G rentre au champ à son nouvel order — pointe tenue ≡ relâché
      await relacher(cdp, M_POINTE[0], M_POINTE[1] + M_DY)
      await frame(page, 4)
      const relache = await sondesSansPointeM(page, M_SONDES)
      const eRel = ecartM(apres, relache, Object.keys(M_SONDES))
      j.cas(`${tag} · relâché : G rentré au champ à son nouvel order — pointe tenue ≡ relâché AU PIXEL, sur toutes les sondes`,
        `≤ ${M_TOL}/255`, `écart ${eRel} · relâché ${fmtM(relache, Object.keys(M_SONDES))}`, eRel <= M_TOL)
      // ⌘Z / ⇧⌘Z AU PIXEL, image entière (même état d'interface : `etatImage`)
      const relImg = await etatImage()
      await touche(page, 'Meta+z')
      const u1 = await etatImage()
      await touche(page, 'Meta+z')
      const u2 = await etatImage()
      const eU2 = ecartImages(refPre, u2, vue)
      const eOrdresU = await etatM()
      await touche(page, 'Meta+Shift+z')
      const r1 = await etatImage()
      await touche(page, 'Meta+Shift+z')
      const r2 = await etatImage()
      const eR1 = ecartImages(u1, r1, vue)
      const eR2 = ecartImages(relImg, r2, vue)
      const eOrdresR = await etatM()
      j.cas(`${tag} · ⌘Z ×2 (le glissement, puis le remplissage et sa place) rend l’état d’avant AU PIXEL, et les order d’avant`,
        '0 px · order rendus', `${fmtE(eU2)} · T ${eOrdresU.t.order} U ${eOrdresU.u.order} G ${eOrdresU.g.order} (avant ${e0.t.order} ${e0.u.order} ${e0.g.order})`,
        eU2.px === 0 && eOrdresU.t.order === e0.t.order && eOrdresU.u.order === e0.u.order && eOrdresU.g.order === e0.g.order)
      j.cas(`${tag} · ⇧⌘Z ×2 rend chaque état d’après AU PIXEL (remplissage, puis glissement)`, '0 px ×2',
        `remplissage ${fmtE(eR1)} · glissement ${fmtE(eR2)} · T ${eOrdresR.t.order} U ${eOrdresR.u.order} G ${eOrdresR.g.order}`,
        eR1.px === 0 && eR2.px === 0 && eOrdresR.t.order === e2.t.order && eOrdresR.g.order === e2.g.order)
      // LE RELEVÉ (sans seuil) : les coupures RENDUES que le décalage a trouvées,
      // celles que `recoller` a jugées, ce qu'il a marqué, les recuissons qui ont
      // suivi, et le flux une fois convergé
      await page.waitForTimeout(1500)
      await frame(page, 6)
      const obs = await page.evaluate(() => ({ recollages: window.__bancM.recollages, bascules: window.__bancM.bascules }))
      const fluxApres = await fluxM()
      j.note(`${tag} · relevé : décalage(s) ${JSON.stringify(decal.map(({ seuil, delta, relachees, relacheesApres, coupes }) => ({ seuil, delta, relachees, relacheesApres, coupes })))} · recoller ${JSON.stringify(obs.recollages)} · ${obs.bascules} recuisson(s) basculée(s) · flux ${fluxAvant} → ${fluxApres} chunks`)
      j.cas(`${tag} · aucune erreur de page`, '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION N — (b) : une coupure RENDUE en attente au moment du décalage ═════ */
  // Le carré opaque (0), Fa (1), L (2), Fb (3), M (4, ancre lointaine : sous
  // loupe), Fc (5) — translucides courts, un seul flux. Remplissage du carré : la
  // place s'ouvre au seuil 0, tout monte de 2. L est glissé LOIN (il passe sous
  // loupe et coupe le flux entre Fa et Fb). Puis ⌘Z (le glissement : L rend sa
  // loupe ET sa coupure) et ⌘Z (le remplissage : le créneau se referme) DANS LE
  // MÊME INTERVALLE DE FRAMES (ticker arrêté) : la coupure de L attend `recoller`
  // au moment du décalage. Elle doit être jugée à sa place d'APRÈS — sinon la fente
  // Fa | Fb n'est jamais recollée (mesuré au premier jet : 4 chunks au lieu de 2).
  // Jouée deux fois : saine, puis `sansRemap` (le banc rend aux `relachees` leurs
  // valeurs d'avant), qui DOIT tomber.
  for (const sabotage of joue('N') ? [null, 'sansRemap'] : []) {
    const tag = sabotage === null ? 'N' : `N[${sabotage}]`
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?loupeHaut=300&loupeBas=250', w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await page.evaluate(() => window.__encre.signaletique({ fill: false, ants: false }))
      const pose = await page.evaluate(() => {
        const c = window.__encre.camera
        return { nd: c.node, x: c.x, y: c.y, zoom: c.zoom }
      })
      const dernier = () => page.evaluate(() => window.__encre.strokes.length - 1)
      const ids = {}
      await reglerTaille(page, 10)
      await reglerOpacite(page, 1)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, carre({ x0: 560, y0: 320, x1: 720, y1: 480 }, 20), { type: 'mouse' })
      await frame(page, 3)
      ids.carre = await dernier()
      await reglerOpacite(page, 0.5)
      await reglerTaille(page, 8)
      await choisirCouleur(page, M_COUL.u)
      const vert = (x) => segment(x, 250, x, 300, 10)
      await geste(cdp, vert(450), { type: 'mouse' })
      ids.fa = await dernier()
      // L : horizontal court, ancre (420, 560) — au champ (à < 250 px du centre)
      await geste(cdp, segment(420, 560, 470, 560, 10), { type: 'mouse' })
      ids.l = await dernier()
      await geste(cdp, vert(470), { type: 'mouse' })
      ids.fb = await dernier()
      // M : tracé la caméra décalée de 700 px — ancre à ~1 000 px du centre (loupe)
      await viser(page, pose.nd, pose.x - 700 / pose.zoom, pose.y, pose.zoom)
      await geste(cdp, segment(100, 250, 1190, 250, 40), { type: 'mouse' })
      ids.m = await dernier()
      await viser(page, pose.nd, pose.x, pose.y, pose.zoom)
      await geste(cdp, vert(490), { type: 'mouse' })
      ids.fc = await dernier()
      await frame(page, 10)
      await page.waitForTimeout(400)
      await reglerOpacite(page, 1)
      await choisirCouleur(page, FILL)
      await deposer(page, cdp, 640, 400)
      await attendrePose(page)
      const bilan = (await sonde(page))?.bilan ?? ''
      // L glissé LOIN (+600 px : ancre à 1 020, à 380 px du centre > 300 : loupe)
      await choisirOutil(page, 'selection')
      await geste(cdp, [[430, 560, 0.6]], { type: 'pen' })
      await frame(page, 3)
      const sel = await page.evaluate(() => window.__encre.state().selection)
      await geste(cdp, segment(430, 560, 1030, 560, 20, 0.6), { type: 'pen' })
      await frame(page, 10)
      await page.waitForTimeout(800)
      await frame(page, 10)
      await touche(page, 'Escape')
      await frame(page, 4)
      await page.evaluate((sansRemap) => {
        const X = window.__encre
        const f = X.stack.fieldFor(X.layers.activeId, 0)
        const proto = Object.getPrototypeOf(f)
        const o = { f, decalages: [] }
        window.__bancN = o
        f.decalerOrdres = function (seuil, delta) {
          const rel = [...this.relachees]
          proto.decalerOrdres.call(this, seuil, delta)
          if (sansRemap) this.relachees.splice(0, this.relachees.length, ...rel)
          o.decalages.push({ seuil, delta, relachees: rel, apres: [...this.relachees], coupes: [...this.coupesHors] })
        }
      }, sabotage === 'sansRemap')
      const flux = () => page.evaluate(() => {
        const f = window.__bancN.f
        const out = []
        for (const [k, list] of f.entries) if (k.endsWith('T')) for (const e of list) if (!e.dead && e.slots.size > 0) out.push([...e.slots.keys()].map((id) => window.__encre.strokes[id].order).sort((a, b) => a - b))
        return out.sort((a, b) => a[0] - b[0])
      })
      const etatN = () => page.evaluate((I) => Object.fromEntries(Object.entries(I).map(([k, i]) => [k, { order: window.__encre.strokes[i].order, loupe: window.__encre.strokes[i].loupe === true }])), ids)
      const avantZ = await etatN()
      const fluxAvant = await flux()
      j.cas(`${tag} · prémisse : place OUVERTE au remplissage, L glissé loin est SOUS LOUPE (il coupe le flux entre Fa et Fb), M sous loupe, Fa, Fb, Fc au champ`,
        'OUVERTE · sélection 1 · L ᴸ · M ᴸ · Fa Fb séparés',
        `${/OUVERTE/.test(bilan) ? 'OUVERTE' : bilan} · sélection ${sel} · ${JSON.stringify(avantZ)} · flux ${JSON.stringify(fluxAvant)}`,
        /OUVERTE/.test(bilan) && sel === 1 && avantZ.l.loupe && avantZ.m.loupe && !avantZ.fa.loupe && !avantZ.fb.loupe &&
          !fluxAvant.some((c) => c.includes(avantZ.fa.order) && c.includes(avantZ.fb.order)))
      // LES DEUX ⌘Z DANS LE MÊME INTERVALLE DE FRAMES
      await page.evaluate(() => window.__encre.app.ticker.stop())
      await touche(page, 'Meta+z')
      await touche(page, 'Meta+z')
      const juste = await etatN()
      const dN = (await page.evaluate(() => window.__bancN.decalages))[0] ?? null
      await page.evaluate(() => window.__encre.app.ticker.start())
      await frame(page, 20)
      await page.waitForTimeout(2500)
      await frame(page, 10)
      const fluxFin = await flux()
      const ensemble = fluxFin.some((c) => c.includes(juste.fa.order) && c.includes(juste.l.order) && c.includes(juste.fb.order))
      j.cas(`${tag} · prémisse : les deux ⌘Z ont rendu L au champ et refermé le créneau, et la coupure de L ATTENDAIT recoller au décalage`,
        'L au champ · order rendus · une coupure rendue en attente',
        `${JSON.stringify(juste)} · décalage ${JSON.stringify(dN)}`,
        dN !== null && !juste.l.loupe && juste.carre.order === avantZ.carre.order - 2 && dN.relachees.includes(avantZ.l.order))
      j.cas(`${sabotage === 'sansRemap' ? 'contre-preuve · ' : ''}${tag} · (b) convergé : la fente Fa | Fb est RECOLLÉE — Fa, L et Fb dans UN chunk du flux`,
        'Fa, L, Fb ensemble', `flux ${JSON.stringify(fluxFin)} (${fluxFin.length} chunks)`, ensemble,
        sabotage === 'sansRemap' ? { contrePreuve: true } : undefined)
      if (sabotage === null) j.cas(`${tag} · aucune erreur de page`, '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas(`exception de session ${tag}`, 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION P — une OUVERTURE DE PLACE sur un GROS document PERSISTÉ ═════ */
  // (contre-garde de T4, point 1) Un semis de N traits (100 000 par défaut,
  // `COLORDROP_P_N`) exporté en `.encre`, importé dans un profil VIERGE sans
  // `?seed=` — la persistance est ouverte — puis RECHARGÉ : un document relu du
  // disque, comme celui de Reda. Un cercle tracé dans un coin vide, passé à
  // l'ARRIÈRE-PLAN (⌘⇧[) : il devient l'objet le plus ancien, et le remplissage de
  // son intérieur ouvre la place au seuil 0 — tout le document monte de 2, et tout
  // est réécrit sur le disque. Mesuré : la réponse du Worker au fil principal,
  // chaque tâche d'écriture (`__cdDisque`), le rechargement ; puis l'ATOMICITÉ —
  // le ⌘Z (qui réécrit tout dans l'autre sens) coupé au milieu de son écriture,
  // rechargé : l'empilement relu est celui d'avant le ⌘Z, jamais un mélange.
  if (joue('P')) {
    const N = Number(process.env.COLORDROP_P_N ?? 100000)
    let b64 = null
    {
      const a = await ouvrir({ base: URL_TESTE, query: `?seed=${N}`, w: W, h: H })
      try {
        await frame(a.page, 4)
        await a.page.evaluate(() => window.__encre.encreExporter(false))
        b64 = await a.page.evaluate(() => window.__encre.encreOctets())
      } finally {
        await a.fermer()
      }
    }
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      const recharge = async () => {
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 90000 })
        await cacherToast(page)
        await frame(page, 6)
      }
      /** L'empilement du document, réduit à une empreinte : (calque, order,
       * origine) de chaque objet vivant, trié — les ids sont renumérotés au
       * rechargement, les order et les positions non. */
      const empreinte = () => page.evaluate(() => {
        const S = window.__encre.strokes.filter((t) => !t.deleted)
        const l = S.map((t) => `${t.layerId}|${t.order}|${t.originX}|${t.originY}`).sort()
        let h = 2166136261
        for (const x of l) for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619)
        return { n: l.length, h: h >>> 0, aplats: S.filter((t) => t.forme === 'aplat').map((t) => t.order) }
      })
      await cacherToast(page)
      const imp = await page.evaluate((b) => window.__encre.encreImporter(b), b64)
      await page.evaluate(() => window.__encre.flushEcritures())
      await recharge()
      const relu = await page.evaluate(() => ({ n: window.__encre.strokes.filter((t) => !t.deleted).length, persistance: window.__encre.ecriture().enabled }))
      // le coin VIDE (aucune boîte de trait à moins de h px de monde)
      const coin = await page.evaluate(() => {
        const S = window.__encre.strokes
        for (const h of [40, 25, 15]) {
          for (let gy = -8500; gy <= 8500; gy += 97) {
            for (let gx = -8500; gx <= 8500; gx += 101) {
              let libre = true
              for (const t of S) {
                if (t.wx1 > gx - h && t.wx0 < gx + h && t.wy1 > gy - h && t.wy0 < gy + h) {
                  libre = false
                  break
                }
              }
              if (libre) return { x: gx, y: gy, h }
            }
          }
        }
        return null
      })
      if (coin === null) throw new Error('aucun coin vide dans le semis')
      await viser(page, 0, coin.x, coin.y, 130 / (0.65 * coin.h))
      await reglerTaille(page, 8)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, cercle(640, 400, 130), { type: 'mouse' })
      await frame(page, 4)
      const idC = await page.evaluate(() => window.__encre.strokes.length - 1)
      await choisirOutil(page, 'selection')
      await geste(cdp, [[770, 400, 0.6]], { type: 'pen' })
      await frame(page, 3)
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('Meta+Shift+BracketLeft')
      await frame(page, 3)
      await touche(page, 'Escape')
      await touche(page, 'Escape')
      const ord = await page.evaluate((i) => {
        let min = Infinity
        for (const t of window.__encre.strokes) if (t.order < min) min = t.order
        return { cercle: window.__encre.strokes[i].order, min }
      }, idC)
      await page.evaluate(() => window.__encre.flushEcritures())
      await page.waitForTimeout(1200)
      await page.evaluate(() => window.__encre.flushEcritures())
      j.cas(`P · prémisse : ${N} traits importés, RELUS DU DISQUE (persistance ouverte), le cercle est l'objet le plus ancien`,
        `${N} · persistance · cercle = min`, `import ${imp?.ok} · relus ${relu.n} · persistance ${relu.persistance} · cercle ${ord.cercle} (min ${ord.min}) · coin ${JSON.stringify(coin)}`,
        imp?.ok === true && relu.n === N && relu.persistance === true && ord.cercle === ord.min)
      // l'écriture débouncée : jusqu'à 1,5 s sans nouvelle tâche (30 s au plus)
      const attendreEcritures = async () => {
        let vu = -1
        let calme = Date.now()
        const t0 = Date.now()
        while (Date.now() - t0 < 30000) {
          const n = await page.evaluate(() => window.__cdDisque.taches.length)
          if (n !== vu) {
            vu = n
            calme = Date.now()
          }
          if (vu > 0 && Date.now() - calme > 1500) break
          await attendre(100)
        }
      }
      // L'OUVERTURE
      await choisirCouleur(page, FILL)
      await page.evaluate(() => {
        window.__cdDisque.taches.length = 0
      })
      // `COLORDROP_PROFIL=1` : le profil CPU du dépôt (diagnostic, sans verdict)
      if (process.env.COLORDROP_PROFIL === '1') {
        await cdp.send('Profiler.enable')
        await cdp.send('Profiler.setSamplingInterval', { interval: 50 })
        await cdp.send('Profiler.start')
      }
      await deposer(page, cdp, 640, 400)
      await attendrePose(page)
      if (process.env.COLORDROP_PROFIL === '1') {
        const { profile } = await cdp.send('Profiler.stop')
        const parId = new Map(profile.nodes.map((n) => [n.id, n]))
        const compte = new Map()
        for (let i = 0; i < profile.samples.length; i++) {
          const n = parId.get(profile.samples[i])
          const k = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop().split('?')[0]}:${n.callFrame.lineNumber + 1}`
          compte.set(k, (compte.get(k) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000)
        }
        j.note(`P · profil : ${[...compte.entries()].filter(([k]) => !/^\((idle|program)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${v.toFixed(1)} ${k}`).join(' · ')}`)
      }
      const sd = await sonde(page)
      await attendreEcritures()
      const ec = await page.evaluate(() => {
        const t = window.__cdDisque.taches
        return { taches: t.length, puts: t.reduce((a, x) => a + x.n, 0), pire: t.length ? Math.max(...t.map((x) => x.ms)) : 0 }
      })
      const ouverts = Number((sd?.bilan ?? '').match(/place OUVERTE : (\d+)/)?.[1] ?? 0)
      j.cas('P · prémisse : la pose a OUVERT la place sur tout le document', `≥ ${N} objets montés`, sd?.bilan ?? '—', ouverts >= N)
      j.cas('P · l’écriture de l’ouverture part en TRANCHES : aucune tâche d’écriture au-delà de 8 ms',
        `pire tâche ≤ 8 ms · ≥ ${N} écritures`, `${ec.taches} tâche(s), ${ec.puts} écritures · pire ${ec.pire.toFixed(2)} ms`,
        ec.pire <= 8 && ec.puts >= N)
      // LA RÉPONSE, cinq fois (⌘Z puis le même remplissage, la même ouverture) :
      // son coût PROPRE (dette de banc du 07/11, la règle de la session A). La
      // sonde mesure le temps MUR du gestionnaire de message : sous charge, une
      // préemption du fil s'y ajoute (14 à 30 ms relevés sur l'Air partagé,
      // charge 12 à 20). Le seuil (8,33 ms) n'est PAS relâché : on garde le
      // MINIMUM des pires réponses des cinq dépôts — une préemption ne frappe pas
      // tous les dépôts, le coût propre, si. Toutes sont dites. Puis les ⌘Z / ⇧⌘Z
      // eux-mêmes (le même décalage, aller et retour), chronométrés dans la page.
      const DEPOTS_P = 5
      const reponses = [{ ms: sd?.reponseMaxMs ?? Infinity, ouverture: sd?.ouvertureMs ?? Infinity, type: sd?.reponseMaxType }]
      // la PRÉMISSE du minimum : chaque dépôt rejoué a retiré le précédent et
      // reposé LE MÊME aplat, en rouvrant la place sur tout le document — sinon
      // le minimum compare des réponses à des calculs différents
      const reference = await dernierAplat(page)
      const signature = (a) => a === null ? null : { anneaux: a.anneaux.length, debuts: a.debuts.length, color: a.color, order: a.order }
      const redepots = []
      const rejouerDepot = async () => {
        const avant = await dernierAplat(page)
        await touche(page, 'Meta+z')
        const retire = avant !== null && (await page.evaluate((i) => window.__encre.strokes[i].deleted, avant.id)) === true
        await page.evaluate(() => window.__encre.colorDrop(true))
        await deposer(page, cdp, 640, 400)
        await attendrePose(page)
        const s2 = await sonde(page)
        const apres = await dernierAplat(page)
        const rouverts = Number((s2?.bilan ?? '').match(/place OUVERTE : (\d+)/)?.[1] ?? 0)
        redepots.push({
          ok: retire && apres !== null && apres.id !== avant?.id && apres.deleted === false && rouverts >= N &&
            JSON.stringify(signature(apres)) === JSON.stringify(signature(reference)),
          dit: `retiré ${retire} · ${rouverts} rouverts · ${JSON.stringify(signature(apres))}`,
        })
        return { ms: s2?.reponseMaxMs ?? Infinity, ouverture: s2?.ouvertureMs ?? Infinity, type: s2?.reponseMaxType }
      }
      for (let k = 1; k < DEPOTS_P; k++) reponses.push(await rejouerDepot())
      j.cas(`P · prémisse du redépôt · chacun des ${DEPOTS_P - 1} dépôts rejoués (⌘Z puis la même goutte) a retiré le précédent, rouvert la place sur tout le document et reposé LE MÊME aplat`,
        `${DEPOTS_P - 1} × retiré · ≥ ${N} rouverts · mêmes anneaux, couleur, order`,
        `réf. ${JSON.stringify(signature(reference))} · ${redepots.map((d) => d.dit).join(' | ')}`,
        reference !== null && redepots.length === DEPOTS_P - 1 && redepots.every((d) => d.ok))
      const med = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
      const rMin = Math.min(...reponses.map((x) => x.ms))
      // MESURE DÉCLARÉE (décision du lead, 07/11) et non assertion : même au
      // calme, le minimum reste au-dessus du budget (9,2 à 9,5 ms relevés —
      // l'ouverture de place seule en coûte 8,6 à 12) : un dépassement RÉEL,
      // nommé en dette au plan (l'ouverture hors du gestionnaire de message ou
      // en tranches). Le chiffre est publié avec son verdict écrit d'avance ;
      // la prémisse du redépôt et la contre-preuve restent des cas.
      j.note(`⚑ DÉCLARÉ · P · la réponse du Worker (ouverture de ${ouverts} objets + pose) au fil principal, coût propre (la MOINDRE des pires réponses de ${DEPOTS_P} dépôts identiques) — ` +
        `budget (8,33 ms) NON TENU — dette : ouverture de place sur 100 000 objets · ` +
        `min ${rMin.toFixed(2)} ms · médiane ${med(reponses.map((x) => x.ms)).toFixed(2)} · ${reponses.map((x) => `${x.ms.toFixed(2)} (dont l’ouverture ${x.ouverture.toFixed(2)}, « ${x.type} »)`).join(' · ')}`)
      // CONTRE-PREUVE : chaque réponse alourdie de 20 ms (sabotage) — le même
      // oracle DOIT tomber ; le sabotage est rendu quoi qu'il arrive
      const sabRep = await page.evaluate(() => (typeof window.__encre.colorDropSabotage === 'function' ? window.__encre.colorDropSabotage({ reponseLourdeMs: 20 }) : null))
      if (sabRep !== null && 'reponseLourdeMs' in sabRep) {
        const lourdes = []
        try {
          lourdes.push(await rejouerDepot(), await rejouerDepot())
        } finally {
          await page.evaluate(() => window.__encre.colorDropSabotage({}))
        }
        const lMin = Math.min(...lourdes.map((x) => x.ms))
        j.cas('P · contre-preuve : chaque réponse alourdie de 20 ms (sabotage) — l’oracle « la moindre réponse ≤ 8,33 ms »', 'réponse min ≤ 8,33',
          `réponse min ${lMin.toFixed(2)} ms (${lourdes.map((x) => x.ms.toFixed(1)).join(' / ')})`, lMin <= 8.33, { contrePreuve: true })
        // un dépôt SAIN pour la suite de la session (la même scène qu'avant)
        await rejouerDepot()
      } else j.nonJoue('contre-preuve de la réponse lourde (P)', 'sabotage `reponseLourdeMs` absent (témoin)')
      const zs = await page.evaluate(() => {
        const H = window.__encre.history
        const out = []
        for (let k = 0; k < 10; k++) {
          let t0 = performance.now()
          H.undo()
          out.push(performance.now() - t0)
          t0 = performance.now()
          H.redo()
          out.push(performance.now() - t0)
        }
        return out
      })
      j.cas(`P · ⌘Z / ⇧⌘Z du remplissage (le décalage de ${ouverts} objets dans les deux sens) : la tâche tient dans une frame — médiane de vingt`,
        '≤ 8,33 ms', `médiane ${med(zs).toFixed(2)} ms · max ${Math.max(...zs).toFixed(2)} ms · ${zs.map((x) => x.toFixed(1)).join(' ')}`,
        med(zs) <= 8.33)
      // LA FRAME QUI SUIT un ⌘Z / ⇧⌘Z (garde T4 passe 2, « à mesurer ») : les
      // profondeurs réécrites EN PLACE sont téléversées au rendu suivant
      // (`flushDepths` de chaque chunk touché) — relevé, sans verdict : le
      // headless rend en logiciel, le chiffre de l'Air se lit au gate.
      const suivantes = await page.evaluate(async () => {
        const out = []
        for (const sens of ['undo', 'redo']) {
          window.__cdFrames.length = 0
          window.__cdMesure = true
          window.__encre.history[sens]()
          for (let k = 0; k < 6; k++) await new Promise((r) => requestAnimationFrame(r))
          window.__cdMesure = false
          out.push(Math.max(...window.__cdFrames))
        }
        return out
      })
      j.note(`P · frame la plus longue des 6 qui suivent un ⌘Z / un ⇧⌘Z de l’ouverture (${ouverts} objets) : ${suivantes.map((x) => `${x.toFixed(1)} ms`).join(' / ')} (headless, rendu logiciel — indicatif)`)
      await attendreEcritures()
      // RECHARGEMENT
      const avantR = await empreinte()
      await page.evaluate(() => window.__encre.flushEcritures())
      await recharge()
      const apresR = await empreinte()
      j.cas('P · rechargé : l’empilement relu est celui de la session (même empreinte), l’aplat présent',
        'empreinte identique · 1 aplat', `${JSON.stringify(avantR)} → ${JSON.stringify(apresR)}`,
        avantR.n === apresR.n && avantR.h === apresR.h && apresR.aplats.length === 1)
      // L'ATOMICITÉ — une SECONDE ouverture, coupée au milieu de son écriture. Deux
      // lignes dans le cercle : la première retranche une bande, le remplissage de
      // la partie gauche (graine sur l'aplat) se loge SOUS le cercle sans ouvrir ;
      // la seconde ligne, et le remplissage de la partie la plus à gauche, posé
      // au-dessus du précédent et sous le cercle : le créneau est trop étroit, la
      // place s'ouvre au seuil du cercle — tout le semis monte de 2. Sa transaction
      // est rendue après N/3 écritures (`__cdCoupure`), plus rien ne s'écrit, et
      // l'on recharge : l'empilement relu doit être celui d'AVANT ce remplissage.
      await reglerTaille(page, 8)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, segment(700, 250, 700, 550, 30), { type: 'mouse' })
      await choisirCouleur(page, FILL2)
      await deposer(page, cdp, 600, 400)
      await attendrePose(page)
      const bilan2 = (await sonde(page))?.bilan ?? ''
      await choisirCouleur(page, ENCRE)
      await geste(cdp, segment(580, 250, 580, 550, 30), { type: 'mouse' })
      await attendreEcritures()
      await page.evaluate(() => window.__encre.flushEcritures())
      const avantCoupure = await empreinte()
      const apres = Math.floor(N / 3)
      await page.evaluate((k) => {
        window.__cdCoupure = { apres: k, vus: 0, faite: false, echec: false }
      }, apres)
      await choisirCouleur(page, FILL)
      await deposer(page, cdp, 545, 400)
      await attendrePose(page)
      const bilan3 = (await sonde(page))?.bilan ?? ''
      const t0 = Date.now()
      let coupe = null
      while (Date.now() - t0 < 20000) {
        coupe = await page.evaluate(() => window.__cdCoupure)
        if (coupe.faite) break
        await attendre(100)
      }
      await page.waitForTimeout(500)
      const enMemoire = await empreinte()
      await recharge()
      const apresCoupure = await empreinte()
      const ouverts3 = Number(bilan3.match(/place OUVERTE : (\d+)/)?.[1] ?? 0)
      j.cas(`P · prémisse de l’atomicité : le 1er remplissage imbriqué se loge sans ouvrir, le 2nd OUVRE la place sur tout le semis, et son écriture est COUPÉE au milieu (après ${apres} écritures)`,
        `sans ouvrir · ouvre ≥ ${N} · empilement changé en mémoire · coupure faite`,
        `« ${bilan2.split(' · ').slice(0, 2).join(' · ')} » · « ${bilan3.split(' · ').slice(0, 3).join(' · ')} » · mémoire ${JSON.stringify(enMemoire)} · coupure ${JSON.stringify(coupe)}`,
        !/OUVERTE/.test(bilan2) && ouverts3 >= N && enMemoire.h !== avantCoupure.h && coupe?.faite === true && coupe?.echec === false)
      j.cas('P · ATOMICITÉ : rechargé après la coupure, l’empilement est celui d’AVANT le remplissage coupé — aucun objet à moitié décalé',
        'empreinte = celle d’avant', `${JSON.stringify(apresCoupure)} (avant ${JSON.stringify(avantCoupure)})`,
        apresCoupure.n === avantCoupure.n && apresCoupure.h === avantCoupure.h)
      // CONTRE-PREUVE DE L'ORACLE : un décalage À MOITIÉ ÉCRIT, posé directement
      // dans la base (une seconde connexion : un objet sur deux d'`order` ≥ 2 monte
      // de 2, comme une écriture en plusieurs transactions coupée au milieu) — au
      // rechargement, l'empreinte DOIT différer de celle d'avant.
      const ecrits = await page.evaluate(async () => {
        const db = await new Promise((r, e) => {
          const q = indexedDB.open(window.__encre.ecriture().base)
          q.onsuccess = () => r(q.result)
          q.onerror = () => e(q.error)
        })
        const tx = db.transaction('strokes', 'readwrite')
        const st = tx.objectStore('strokes')
        const tous = await new Promise((r) => {
          const q = st.getAll()
          q.onsuccess = () => r(q.result)
        })
        let k = 0
        let n = 0
        for (const rec of tous) {
          if (rec.order >= 2 && k++ % 2 === 0) {
            rec.order += 2
            st.put(rec)
            n++
          }
        }
        await new Promise((r) => (tx.oncomplete = r))
        db.close()
        return n
      })
      await recharge()
      const melange = await empreinte()
      j.cas('contre-preuve · P · l’oracle d’atomicité, devant un décalage À MOITIÉ écrit : « l’empilement est celui d’avant »',
        'empreinte = celle d’avant', `${ecrits} objets décalés sur le disque · ${JSON.stringify(melange)} (avant ${JSON.stringify(avantCoupure)})`,
        melange.n === avantCoupure.n && melange.h === avantCoupure.h, { contrePreuve: true })
      j.cas('P · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session P', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION Q — COMPACTION d'un document à remplissages fractionnaires ═════ */
  // (contre-garde de T4, point 5) Un trait témoin (0), le cercle A (1) rempli SANS
  // ouvrir (aplat ≈ 0,4), le cercle B (2) rempli sans ouvrir (aplat ≈ 1,4) : cinq
  // valeurs d'`order` distinctes pour un compteur de document à 3. Rechargé avec
  // `?compact=1` (la MÊME décision que le chargement au-delà de 600 000 unités) :
  // la compaction réécrit les cinq valeurs en 0…4. Avant le correctif, la branche
  // « rien de gagné » (gain −2) remettait le compteur à 3 sans persister ni
  // reconstruire — le trait suivant prenait l'`order` 3, celui de l'aplat B.
  if (joue('Q')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      const recharge = async (query) => {
        await page.goto(URL_TESTE + query, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 30000 })
        await cacherToast(page)
        await frame(page, 6)
      }
      const ordres = () => page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).map((t) => ({ order: t.order, aplat: t.forme === 'aplat' })))
      const empreinte = () => page.evaluate(() =>
        window.__encre.strokes.filter((t) => !t.deleted).map((t) => `${t.layerId}|${t.order}|${t.originX}|${t.originY}`).sort().join(';'))
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, segment(160, 700, 240, 700, 12), { type: 'mouse' })
      await geste(cdp, cercle(400, 430, 120), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, FILL)
      await deposer(page, cdp, 400, 430)
      await attendrePose(page)
      const bA = (await sonde(page))?.bilan ?? ''
      await choisirCouleur(page, ENCRE)
      await geste(cdp, cercle(880, 430, 120), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, FILL2)
      await deposer(page, cdp, 880, 430)
      await attendrePose(page)
      const bB = (await sonde(page))?.bilan ?? ''
      const o0 = await ordres()
      const frac = o0.filter((x) => !Number.isInteger(x.order)).length
      j.cas('Q · prémisse : deux remplissages posés SANS ouvrir la place — des order fractionnaires qui n’ont consommé aucune unité',
        '2 aplats · 2 order fractionnaires · pas de place ouverte',
        `${JSON.stringify(o0)} · « ${bA.split(' · ').slice(0, 2).join(' · ')} » · « ${bB.split(' · ').slice(0, 2).join(' · ')} »`,
        o0.filter((x) => x.aplat).length === 2 && frac === 2 && !/OUVERTE/.test(bA + bB))
      await page.evaluate(() => window.__encre.flushEcritures())
      await recharge('?compact=1')
      const o1 = await ordres()
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, segment(600, 720, 700, 720, 12), { type: 'mouse' })
      await frame(page, 4)
      const o2 = await ordres()
      const neuf = o2[o2.length - 1]?.order
      const valeurs = o2.map((x) => x.order)
      const partages = valeurs.length - new Set(valeurs).size
      j.cas('Q · compacté au chargement (?compact=1), le trait SUIVANT prend un order neuf, au-dessus de tout — aucun order partagé',
        'order neuf > tous · 0 partagé', `compacté ${JSON.stringify(o1.map((x) => x.order))} · trait neuf ${neuf} · partagés ${partages}`,
        partages === 0 && valeurs.every((v) => v <= neuf) && valeurs.filter((v) => v === neuf).length === 1)
      const e1 = await empreinte()
      await page.evaluate(() => window.__encre.flushEcritures())
      await recharge('')
      const e2 = await empreinte()
      j.cas('Q · rechargé (sans ?compact) : l’empilement relu est celui de la session — le disque a suivi la compaction',
        'empreinte identique', e1 === e2 ? 'identique' : `session ${e1} | relu ${e2}`, e1 === e2)
      j.cas('Q · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session Q', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION R — L'ATTENTE (relâché → zone) : ce qui peut arriver pendant le calcul ═════ */
  // (contre-garde de T4, points 2, 3, 4 et notes) Entre le relâché et la réponse
  // du Worker, le clavier, la caméra et les calques sont libres : chaque cas fait
  // arriver l'un d'eux PENDANT l'attente, et la réponse doit en tenir compte.
  if (joue('R')) {
    /* R1 / R2 — le lot RECOMMENCÉ au relâché (caméra bougée pendant le glisser),
     * sur `?seed=100000`, le ticker arrêté juste avant le relâché : le lot n'en
     * fait qu'une tranche, le reste attend les frames. Le délai d'abandon est
     * raccourci à 1,5 s (`delaiMs`). */
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=100000', w: W, h: H, init: instrumenterFrames })
      try {
        await cacherToast(page)
        await frame(page, 10)
        await viser(page, 0, 0, 0, 1)
        await page.evaluate(() => window.__encre.colorDropSabotage({ delaiMs: 1500 }))
        // R1 — vue TROP DENSE (×0,1) : le refus tombe PENDANT l'attente
        await deposerAvec(page, cdp, 640, 430, (p) => p.evaluate(() => {
          window.__encre.teleporter(0, 0, 0, 0.1)
          window.__encre.app.ticker.stop()
        }))
        const r1Phase = (await sonde(page))?.geste?.phase ?? null
        await page.evaluate(() => window.__encre.app.ticker.start())
        await page.waitForTimeout(2200)
        await frame(page, 4)
        const r1 = { geste: (await sonde(page))?.geste ?? null, toast: await toastVu(page), goutte: (await sonde(page))?.goutteVisible }
        j.cas('R1 · (point 2) la vue devient TROP DENSE pendant l’attente (lot recommencé au relâché) : le geste se referme AUSSITÔT et dit « Trop d’encre » — jamais « n’a pas répondu »',
          'attente · puis geste null · toast « Trop d’encre » · goutte cachée', `${r1Phase} · ${JSON.stringify(r1)}`,
          r1Phase === 'attente' && r1.geste === null && /Trop d’encre/.test(r1.toast) && r1.goutte === false)
        // R2 — vue dense SOUS le plafond (×0,3), rAF gelé : le lot ne finit pas ;
        // le délai ne court pas tant que la graine n'est pas partie
        await viser(page, 0, 0, 0, 1)
        await page.waitForTimeout(300)
        await deposerAvec(page, cdp, 640, 430, (p) => p.evaluate(() => {
          window.__encre.teleporter(0, 0, 0, 0.3)
          window.__encre.app.ticker.stop()
        }))
        await page.waitForTimeout(2200)
        const r2Gele = { geste: (await sonde(page))?.geste ?? null, toast: await toastVu(page) }
        await page.evaluate(() => window.__encre.app.ticker.start())
        await attendrePose(page)
        const r2Fin = { geste: (await sonde(page))?.geste ?? null, toast: await toastVu(page) }
        j.cas('R2 · (point 2) lot encore en construction, frames GELÉES 2,2 s (délai 1,5 s) : la goutte attend sans être déclarée morte, puis le geste se termine normalement',
          'toujours en attente, pas de « n’a pas répondu » · puis geste null, toujours pas de « n’a pas répondu »',
          `gelé ${JSON.stringify(r2Gele)} · fin ${JSON.stringify(r2Fin)}`,
          r2Gele.geste?.phase === 'attente' && !/pas répondu/.test(r2Gele.toast) && r2Fin.geste === null && !/pas répondu/.test(r2Fin.toast))
        await page.evaluate(() => window.__encre.colorDropSabotage({}))
        j.cas('R1-R2 · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      } catch (e) {
        j.cas('exception de session R1-R2', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }
    /* R3 → R7 — la graine RETENUE par le banc, puis lâchée après l'événement. */
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      try {
        await cacherToast(page)
        await frame(page, 6)
        const pose = await page.evaluate(() => {
          const c = window.__encre.camera
          return { nd: c.node, x: c.x, y: c.y, zoom: c.zoom }
        })
        const retenir = () => page.evaluate(() => {
          window.__cdGraine = 'retenue'
        })
        const lacher = async () => {
          await page.evaluate(() => {
            window.__cdGraine = null
            return window.__cdLacherGraine()
          })
          await attendrePose(page)
        }
        const couleurs = (ids) => page.evaluate((I) => I.map((i) => window.__encre.strokes[i].color), ids)
        await reglerTaille(page, 10)
        await choisirCouleur(page, ENCRE)
        // R3 — deux lignes ; la goutte sur L1 ; la vue glisse de 300 px pendant le
        // calcul : L2 est désormais sous la goutte
        await geste(cdp, segment(500, 300, 500, 560, 30), { type: 'mouse' })
        await geste(cdp, segment(800, 300, 800, 560, 30), { type: 'mouse' })
        await frame(page, 4)
        const idL2 = await page.evaluate(() => window.__encre.strokes.length - 1)
        const idL1 = idL2 - 1
        await choisirCouleur(page, FILL)
        await retenir()
        await deposer(page, cdp, 500, 430)
        await viser(page, pose.nd, pose.x + 300 / pose.zoom, pose.y, pose.zoom)
        await lacher()
        const r3 = { couleurs: await couleurs([idL1, idL2]), toast: await toastVu(page) }
        j.cas('R3 · (point 3) la vue bouge pendant le calcul d’une goutte posée sur une ligne : RIEN n’est recoloré (ni L1 ni l’autre ligne passée sous la goutte), et c’est dit',
          `L1 ${ENCRE} · L2 ${ENCRE} · toast « La vue a bougé »`, JSON.stringify(r3),
          r3.couleurs[0] === ENCRE && r3.couleurs[1] === ENCRE && /La vue a bougé/.test(r3.toast))
        await viser(page, pose.nd, pose.x, pose.y, pose.zoom)
        // une zone fermée pour R4 → R7
        await choisirCouleur(page, ENCRE)
        await geste(cdp, cercle(650, 430, 110), { type: 'mouse' })
        await frame(page, 4)
        await choisirCouleur(page, FILL2)
        // R4 — un REJEU lancé pendant l'attente est refusé ; la pose suit
        await retenir()
        await deposer(page, cdp, 650, 430)
        const rejeu = await page.evaluate(() => window.__encre.rejouer(1, false))
        if (rejeu?.ok === true) await page.evaluate(() => window.__encre.rejeuAnnuler())
        const n4 = await nbObjets(page)
        await lacher()
        const n4b = await nbObjets(page)
        j.cas('R4 · (point 4) un rejeu demandé PENDANT l’attente est refusé (« Terminez le geste »), et le remplissage se pose ensuite',
          'refus du rejeu · +1', `rejeu ${JSON.stringify(rejeu && { ok: rejeu.ok, refus: rejeu.refus })} · +${n4b - n4}`,
          rejeu?.ok === false && /Terminez le geste/.test(rejeu?.refus ?? '') && n4b - n4 === 1)
        await touche(page, 'Meta+z')
        await frame(page, 4)
        // R5 — un nouvel appui sur la pastille pendant l'attente : il OUVRE la
        // palette et n'abandonne plus le remplissage (garde T6b passe 3 : c'est le
        // geste pour changer de couleur en « Continuer à remplir »)
        await retenir()
        await deposer(page, cdp, 650, 430)
        const n5 = await nbObjets(page)
        await page.click('#btn-couleur')
        await frame(page, 2)
        const r5 = {
          palette: await page.evaluate(() => document.getElementById('palette').classList.contains('ouvert')),
          phase: (await sonde(page))?.geste?.phase ?? null,
        }
        await lacher()
        const n5b = await nbObjets(page)
        if (await page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))) {
          await page.click('#btn-couleur')
          await frame(page, 2)
        }
        j.cas('R5 · rappuyer sur la pastille pendant l’attente OUVRE la palette et laisse le remplissage se poser (il n’est plus abandonné)',
          'palette ouverte · toujours en attente · +1', `${JSON.stringify(r5)} · +${n5b - n5}`,
          r5.palette === true && r5.phase === 'attente' && n5b - n5 === 1)
        await touche(page, 'Meta+z')
        await frame(page, 4)
        // R6 — le calque VERROUILLÉ pendant l'attente
        await retenir()
        await deposer(page, cdp, 650, 430)
        const n6 = await nbObjets(page)
        await page.evaluate(() => window.__encre.layers.setLocked(window.__encre.layers.activeId, true))
        await lacher()
        const r6 = { toast: await toastVu(page), plus: (await nbObjets(page)) - n6 }
        await page.evaluate(() => window.__encre.layers.setLocked(window.__encre.layers.activeId, false))
        j.cas('R6 · (note) le calque verrouillé PENDANT l’attente : rien n’est posé, et c’est dit', '+0 · toast « verrouillé »', JSON.stringify(r6),
          r6.plus === 0 && /verrouillé/.test(r6.toast))
        // R7 — le calque MASQUÉ pendant l'attente
        await retenir()
        await deposer(page, cdp, 650, 430)
        const n7 = await nbObjets(page)
        await page.evaluate(() => window.__encre.layers.setVisible(window.__encre.layers.activeId, false))
        await lacher()
        const r7 = { toast: await toastVu(page), plus: (await nbObjets(page)) - n7 }
        await page.evaluate(() => window.__encre.layers.setVisible(window.__encre.layers.activeId, true))
        j.cas('R7 · (note) le calque masqué PENDANT l’attente : rien n’est posé, et c’est dit', '+0 · toast « masqué »', JSON.stringify(r7),
          r7.plus === 0 && /masqué/.test(r7.toast))
        j.cas('R3-R7 · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      } catch (e) {
        j.cas('exception de session R3-R7', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }
  }

  /* ═════ SESSION S — l'ÉCRITURE EN TRANCHES sous la main (garde T4 passe 2) ═════ */
  // Les quatre points de la garde, joués. S1 et S3 chacun sur un semis PERSISTÉ
  // neuf — S1 à 100 000 objets (`COLORDROP_S1_N` : la réécriture de tout le
  // document y dure ~10 s au pas d'IndexedDB, la fenêtre où la famine mord), S3
  // à 30 000 (`COLORDROP_S_N`, ~3 s) —, S2 et S4 sur une page neuve.
  if (joue('S')) {
    const N1 = Number(process.env.COLORDROP_S1_N ?? 100000)
    const N = Number(process.env.COLORDROP_S_N ?? 30000)
    /** Le semis de `n` traits, exporté en `.encre` (une page à `?seed=`). */
    const semis = async (n) => {
      const a = await ouvrir({ base: URL_TESTE, query: `?seed=${n}`, w: W, h: H })
      try {
        await frame(a.page, 4)
        await a.page.evaluate(() => window.__encre.encreExporter(false))
        return await a.page.evaluate(() => window.__encre.encreOctets())
      } finally {
        await a.fermer()
      }
    }
    /** L'empilement du document, réduit à une empreinte (cf. P) — en page, pour
     * pouvoir la prendre AU MILIEU d'un `evaluate`. */
    const EMPREINTE = `(() => {
      const S = window.__encre.strokes.filter((t) => !t.deleted)
      const l = S.map((t) => t.layerId + '|' + t.order + '|' + t.originX + '|' + t.originY).sort()
      let h = 2166136261
      for (const x of l) for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619)
      return { n: l.length, h: h >>> 0, aplats: S.filter((t) => t.forme === 'aplat').length }
    })()`
    /** UN SEMIS PERSISTÉ : importé dans un profil vierge, rechargé (relu du
     * disque), un cercle tracé dans un coin vide et passé à l'ARRIÈRE-PLAN — son
     * remplissage ouvrira la place au seuil 0, sur TOUT le document. */
    const preparerSemis = async (b64) => {
      const o = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      const { page, cdp } = o
      const recharge = async () => {
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 90000 })
        await cacherToast(page)
        await frame(page, 6)
      }
      await cacherToast(page)
      const imp = await page.evaluate((b) => window.__encre.encreImporter(b), b64)
      await page.evaluate(() => window.__encre.flushEcritures())
      await recharge()
      const coin = await page.evaluate(() => {
        const S = window.__encre.strokes
        for (const h of [40, 25, 15]) {
          for (let gy = -8500; gy <= 8500; gy += 97) {
            for (let gx = -8500; gx <= 8500; gx += 101) {
              let libre = true
              for (const t of S) {
                if (t.wx1 > gx - h && t.wx0 < gx + h && t.wy1 > gy - h && t.wy0 < gy + h) {
                  libre = false
                  break
                }
              }
              if (libre) return { x: gx, y: gy, h }
            }
          }
        }
        return null
      })
      if (coin === null) throw new Error('aucun coin vide dans le semis')
      const zoomCoin = 130 / (0.65 * coin.h)
      await viser(page, 0, coin.x, coin.y, zoomCoin)
      await reglerTaille(page, 8)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, cercle(640, 400, 130), { type: 'mouse' })
      await frame(page, 4)
      await choisirOutil(page, 'selection')
      await geste(cdp, [[770, 400, 0.6]], { type: 'pen' })
      await frame(page, 3)
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('Meta+Shift+BracketLeft')
      await frame(page, 3)
      await touche(page, 'Escape')
      await touche(page, 'Escape')
      await choisirOutil(page, 'stylo')
      return { ...o, recharge, imp, coin, zoomCoin, base: await page.evaluate(() => window.__encre.ecriture().base) }
    }
    /** Plus aucune tâche d'écriture depuis 1,5 s (30 s au plus). */
    const attendreEcritures = async (page) => {
      let vu = -1
      let calme = Date.now()
      const t0 = Date.now()
      while (Date.now() - t0 < 30000) {
        const n = await page.evaluate(() => window.__cdDisque.taches.length)
        if (n !== vu) {
          vu = n
          calme = Date.now()
        }
        if (Date.now() - calme > 1500) break
        await attendre(100)
      }
    }
    const ouvre = (bilan) => Number(bilan.match(/place OUVERTE : (\d+)/)?.[1] ?? 0)
    /** Les cas joués (`COLORDROP_S_CAS=25`) ; absent, tous. */
    const casS = (c) => (process.env.COLORDROP_S_CAS ?? '1234567890ACDEFGHIJ').includes(c)

    /* S1 — (point 1, PRIORITAIRE) LA FAMINE. Le remplissage ouvre la place sur
     * tout le document ; dès que son écriture est en vol, SEIZE secondes
     * d'activité : un trait neuf, un passage de la gomme (trait entier) sur
     * l'encre du semis à l'écran — des objets EN FILE —, ⌘Z (la gomme annulée).
     * Au bout des 16 s, sans attendre : le PREMIER trait neuf est-il dans une
     * transaction COMMITÉE ? Seize et non cinq : la réécriture de 100 000 objets
     * va au pas de la BASE (~10 s, activité comprise) — une fenêtre plus courte
     * jugerait le débit d'IndexedDB, pas la famine ; et à 30 000 objets (~3 s),
     * la gomme ne retombe pas assez souvent sur un objet en file pour affamer le
     * premier jet (mesuré : commité à 6,2 s). L'instant du premier commit est
     * relevé, pour le dire. Sur le premier jet (chaque marque d'un objet en file
     * rendait le vol), les transactions sont RENDUES à chaque passage de la gomme
     * sur un objet en file, et rien n'est commité tant qu'elle repasse : l'oracle
     * compte ces transactions rendues (zéro attendu), puis attend le premier
     * trait au disque (60 s au plus) — sous une charge machine de 30 à 50, la base
     * seule a dépassé 16 s. */
    if (casS('1')) {
      let o = null
      try {
        o = await preparerSemis(await semis(N1))
        const { page, cdp, erreurs } = o
        await choisirCouleur(page, FILL)
        await page.evaluate(() => {
          window.__cdDisque.taches.length = 0
        })
        await deposer(page, cdp, 640, 400)
        await attendrePose(page)
        const bilan = (await sonde(page))?.bilan ?? ''
        // l'écriture débouncée part 800 ms après la pose : on l'attend
        const enVol = await page.evaluate(async () => {
          const d = window.__cdDisque
          const t0 = performance.now()
          while (performance.now() - t0 < 5000) {
            if (d.taches.length > 0) return performance.now() - t0
            await new Promise((r) => setTimeout(r, 0))
          }
          return -1
        })
        // la vue s'ouvre ×4 plus large : l'encre du semis (en file) y est à portée
        // de la gomme ; les traits neufs naissent en bas à droite, hors de ses passages
        await viser(page, 0, o.coin.x, o.coin.y, o.zoomCoin / 4)
        await page.evaluate(() => window.__encre.tools.setEraserMode('stroke'))
        await choisirCouleur(page, ENCRE)
        await page.evaluate(() => {
          window.__cdDisque.abandons.length = 0
        })
        const neufs = []
        let gommes = 0
        const tAct = Date.now()
        let k = 0
        let tCommis = -1
        while (Date.now() - tAct < 16000) {
          if (tCommis < 0 && neufs.length > 0 && (await page.evaluate((i) => window.__cdCommis.has(i), neufs[0]))) tCommis = Date.now() - tAct
          await choisirOutil(page, 'stylo')
          const y = 700 + 6 * (k % 10)
          await geste(cdp, segment(900, y, 1200, y, 8), { type: 'pen' })
          neufs.push(await page.evaluate(() => window.__encre.strokes.length - 1))
          await choisirOutil(page, 'gomme')
          const avantG = await page.evaluate(() => window.__encre.strokes.filter((t) => t.deleted).length)
          await geste(cdp, segment(20, 60 + 75 * (k % 8), 1260, 60 + 75 * (k % 8), 24), { type: 'pen' })
          gommes += (await page.evaluate(() => window.__encre.strokes.filter((t) => t.deleted).length)) - avantG
          await touche(page, 'Meta+z')
          k++
        }
        const commis = await page.evaluate((I) => I.map((i) => window.__cdCommis.has(i)), neufs)
        const abandons = await page.evaluate(() => window.__cdDisque.abandons.length)
        // puis, l'activité finie : le premier trait arrive-t-il au disque, et quand ?
        const tFin = Date.now()
        let arrive = commis[0] === true
        while (!arrive && Date.now() - tFin < 60000) {
          await attendre(200)
          arrive = await page.evaluate((i) => window.__cdCommis.has(i), neufs[0])
        }
        const apresMs = Date.now() - tFin
        j.cas(`S1 · prémisse : ${N1} traits relus du disque, le remplissage OUVRE la place sur tout le document, son écriture est EN VOL au début de l’activité, la gomme touche des objets du semis`,
          `import · ouverte ≥ ${N1} · vol · gomme > 0`,
          `import ${o.imp?.ok} · « ${bilan.split(' · ').slice(0, 3).join(' · ')} » · vol après ${Math.round(enVol)} ms · ${k} cycles · ${gommes} objet(s) gommé(s)`,
          o.imp?.ok === true && ouvre(bilan) >= N1 && enVol >= 0 && gommes > 0)
        // L'ORACLE est le MÉCANISME, pas le débit : sous une charge machine de 30
        // à 50 (mesurée pendant les bancs), la base seule met plus de 16 s à
        // réécrire 100 000 objets — « commité avant la fin » jugerait IndexedDB.
        // La famine, elle, a une signature qui ne dépend d'aucune horloge : des
        // transactions RENDUES pendant l'activité. Zéro, et le trait arrive.
        j.cas('S1 · (point 1) seize secondes d’activité soutenue sur une écriture en vol : AUCUNE transaction rendue pendant l’activité, et le premier trait neuf arrive au disque — l’écriture n’est jamais affamée',
          '0 transaction rendue · trait n°1 commité',
          `${abandons} transaction(s) rendue(s) · ${commis.filter(Boolean).length}/${neufs.length} trait(s) commité(s) à 16 s${tCommis >= 0 ? ` (1er vu commité à ${tCommis} ms)` : ''} · 1er ${arrive ? `commité (${apresMs} ms après l’activité)` : 'JAMAIS (60 s)'}`,
          abandons === 0 && arrive)
        await attendreEcritures(page)
        await page.evaluate(() => window.__encre.flushEcritures())
        const avantR = await page.evaluate(EMPREINTE)
        await o.recharge()
        const apresR = await page.evaluate(EMPREINTE)
        j.cas('S1 · rechargé après l’activité : le document relu est celui de la session', 'empreinte identique',
          `${JSON.stringify(avantR)} → ${JSON.stringify(apresR)}`, avantR.n === apresR.n && avantR.h === apresR.h)
        j.cas('S1 · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      } catch (e) {
        j.cas('exception de session S1', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await o?.fermer()
      }
    }

    /* S3 — (point 3) `flushNow` NE RÉSOUT QU'UNE FOIS ÉCRIT, et la BASCULE DE
     * DOCUMENT n'y perd rien. Le remplissage écrit (E0).
     *  S3a — dans la MÊME tâche (aucune écriture débouncée ne peut partir entre
     *  les deux) : son ⌘Z (tout le document à réécrire, en file), puis
     *  `flushEcritures` (= `flushNow`, ce qu'attend la bascule) ; dès le premier
     *  `put`, un ⌘Z de plus (l'Arrière-plan : il marque le cercle, dernier de la
     *  file). Quand la promesse résout, le DISQUE (relu par une seconde
     *  connexion) porte-t-il le premier ⌘Z ? Sur le premier jet, la marque
     *  rendait l'écriture en tranches de `flushNow`, dont la promesse résolvait
     *  sur l'`abort` comme sur un succès.
     *  S3b — la même chose par la Galerie : ⇧⌘Z ×2 (E1), un document neuf créé
     *  AUSSITÔT, un ⌘Z dès le premier `put` (E2) ; le document rouvert porte E1
     *  ou E2 (la marque faite PENDANT la bascule peut être jetée par `init`, par
     *  conception et comme avant T4), jamais l'état d'avant les ⇧⌘Z. */
    if (casS('3')) {
      let o = null
      try {
        o = await preparerSemis(await semis(N))
        const { page, cdp, erreurs } = o
        await choisirCouleur(page, FILL)
        await deposer(page, cdp, 640, 400)
        await attendrePose(page)
        const bilan = (await sonde(page))?.bilan ?? ''
        await page.evaluate(() => window.__encre.flushEcritures())
        await attendreEcritures(page)
        const E0 = await page.evaluate(EMPREINTE)
        const s3a = await page.evaluate(async () => {
          const E = window.__encre
          const d = window.__cdDisque
          const somme = () => {
            let n = 0
            for (const v of d.parId.values()) n += v
            return n
          }
          const o0 = E.strokes[5].order
          E.history.undo()
          const o1 = E.strokes[5].order
          const n0 = somme()
          const ecrit = E.flushEcritures()
          let marque = false
          const t0 = performance.now()
          while (performance.now() - t0 < 10000) {
            if (somme() > n0) {
              E.history.undo()
              marque = true
              break
            }
            await new Promise((r) => setTimeout(r, 0))
          }
          const o2 = E.strokes[5].order
          await ecrit
          const db = await new Promise((r, e) => {
            const q = indexedDB.open(E.ecriture().base)
            q.onsuccess = () => r(q.result)
            q.onerror = () => e(q.error)
          })
          const lu = await new Promise((r) => {
            const q = db.transaction('strokes', 'readonly').objectStore('strokes').get(5)
            q.onsuccess = () => r(q.result)
          })
          db.close()
          return { o0, o1, o2, disque: lu?.order ?? null, marque }
        })
        j.cas('S3a · prémisse : le remplissage a ouvert la place et est écrit ; le ⌘Z change l’order de l’objet témoin ; la marque est tombée PENDANT l’écriture de `flushNow`',
          `ouverte ≥ ${N} · o0 ≠ o1 · marque`, `« ${bilan.split(' · ').slice(0, 2).join(' · ')} » · ${JSON.stringify(s3a)}`,
          ouvre(bilan) >= N && s3a.o0 !== s3a.o1 && s3a.marque)
        j.cas('S3a · (point 3) quand `flushNow` résout, le disque porte le ⌘Z qui l’a précédé — jamais une promesse tenue sur une écriture rendue',
          `disque = o1 (${s3a.o1}) ou o2`, `disque ${s3a.disque} (o0 ${s3a.o0} · o1 ${s3a.o1} · o2 ${s3a.o2})`,
          s3a.disque === s3a.o1 || (s3a.disque === s3a.o2 && s3a.o2 !== s3a.o0))
        await attendreEcritures(page)
        await page.evaluate(() => window.__encre.flushEcritures())
        const s3 = await page.evaluate(async (EMP) => {
          const d = window.__cdDisque
          const somme = () => {
            let n = 0
            for (const v of d.parId.values()) n += v
            return n
          }
          const avant = (0, eval)(EMP)
          window.__encre.history.redo()
          window.__encre.history.redo()
          const E1 = (0, eval)(EMP)
          const n0 = somme()
          const bascule = window.__encre.galerieOps.nouveau()
          let E2 = null
          const t0 = performance.now()
          while (performance.now() - t0 < 10000) {
            if (somme() > n0) {
              window.__encre.history.undo()
              E2 = (0, eval)(EMP)
              break
            }
            await new Promise((r) => setTimeout(r, 0))
          }
          await bascule
          return { avant, E1, E2, base: window.__encre.ecriture().base }
        }, EMPREINTE)
        const docs = await page.evaluate(() => window.__encre.galerie())
        const entree = (docs?.docs ?? []).find((e) => e.base === o.base) ?? null
        if (entree !== null) await page.evaluate((id) => window.__encre.galerieOps.ouvrir(id), entree.id)
        await frame(page, 6)
        const rouvert = await page.evaluate(() => window.__encre.ecriture().base)
        const E3 = await page.evaluate(EMPREINTE)
        const egal = (a, b) => a !== null && b !== null && a.n === b.n && a.h === b.h
        j.cas('S3b · prémisse : les ⇧⌘Z rendent le remplissage (E1 = E0), la bascule est partie, la marque est tombée PENDANT son écriture, le document d’origine est rouvert',
          'E1 = E0 ≠ avant · base neuve · marque · rouvert',
          `${JSON.stringify({ avant: s3.avant, E1: s3.E1, E2: s3.E2, base: s3.base })} · rouvert ${rouvert} (origine ${o.base})`,
          egal(s3.E1, E0) && !egal(s3.avant, s3.E1) && s3.base !== o.base && s3.E2 !== null && rouvert === o.base)
        j.cas('S3b · (point 3) rouvert, le document porte les ⇧⌘Z qui PRÉCÉDAIENT la bascule — rien de ce qui était en file n’est perdu',
          'empreinte = E1 (ou E2, la marque de la bascule comprise)',
          `${JSON.stringify(E3)} — ${egal(E3, s3.E1) ? 'E1' : egal(E3, s3.E2) ? 'E2' : egal(E3, s3.avant) ? 'l’état d’avant : les ⇧⌘Z PERDUS' : 'aucun des trois'}`,
          egal(E3, s3.E1) || egal(E3, s3.E2))
        j.cas('S3 · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      } catch (e) {
        j.cas('exception de session S3', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await o?.fermer()
      }
    }

    /* S6 et S8 — (garde T4 passe 3) LES ENREGISTREMENTS QUI JETTENT, sur une page
     * neuve. S6 : la méta `bookmarks` jette UNE fois, à la dernière tranche —
     * caméra et calques, déjà pris par la tranche, sont rendus à leurs files et
     * l'écriture est relancée : rechargé, tout est là. S8 : un objet dont chaque
     * `put` jette — écarté, nommé, compté ; les autres arrivent au disque. */
    if (casS('6') || casS('8') || casS('A') || casS('0')) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      const consoleS = []
      page.on('console', (m) => consoleS.push(m.text()))
      const sabotees = (e) => /refusée par le banc|refusé par le banc|could not be cloned|DataCloneError|InvalidStateError/.test(e)
      try {
        await cacherToast(page)
        await frame(page, 6)
        await reglerTaille(page, 10)
        await choisirCouleur(page, ENCRE)
        await geste(cdp, segment(300, 300, 600, 320, 20), { type: 'mouse' })
        await page.evaluate(() => window.__encre.flushEcritures())
        await page.waitForTimeout(1000)
        if (casS('6')) {
          const pose0 = await page.evaluate(() => ({ x: window.__encre.camera.x, y: window.__encre.camera.y, zoom: window.__encre.camera.zoom }))
          await page.evaluate(() => {
            window.__cdJetteMeta = 'bookmarks'
          })
          await viser(page, 0, pose0.x + 300 / pose0.zoom, pose0.y, pose0.zoom)
          // un calque CRÉÉ par la façade (le chemin qui persiste la pile), un repère
          await page.evaluate(async () => {
            await window.encre.appeler('calques.creer', { nom: 'Calque S6' })
            window.__encre.reperesOps.ajouter('Repère S6')
          })
          const visee = await page.evaluate(() => ({ x: window.__encre.camera.x, y: window.__encre.camera.y }))
          await page.waitForTimeout(3000)
          const jete = await page.evaluate(() => window.__cdJetteMeta === null)
          await page.reload({ waitUntil: 'load' })
          await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
          await cacherToast(page)
          await frame(page, 6)
          const relu = await page.evaluate(() => ({
            calques: window.__encre.layers.layers().map((l) => l.name),
            x: window.__encre.camera.x,
            y: window.__encre.camera.y,
            reperes: window.__encre.reperes().reperes.map((r) => r.nom),
          }))
          j.cas('S6 · prémisse : la méta `bookmarks` a jeté à la dernière tranche', 'jetée', String(jete), jete)
          j.cas('S6 · (passe 3) une méta qui jette à la dernière tranche : caméra, calque créé et repère sont relus après rechargement',
            `calque « Calque S6 » · caméra x ${visee.x.toFixed(2)} · repère « Repère S6 »`, JSON.stringify(relu),
            relu.calques.includes('Calque S6') && Math.abs(relu.x - visee.x) < 1e-6 && Math.abs(relu.y - visee.y) < 1e-6 && relu.reperes.includes('Repère S6'))
        }
        /** Le bandeau tel que l'utilisateur le VOIT (`#sans-sauvegarde`, n°93). */
        const bandeauVu = () => page.evaluate(() => {
          const el = document.getElementById('sans-sauvegarde')
          return el !== null && el.hidden === false ? (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) : ''
        })
        if (casS('8')) {
          /* S8 — un objet dont l'instantané ne se CLONE pas (un champ portant une
           * fonction : le `put` jette `DataCloneError` pour de vrai). Refusé —
           * gardé en file, dit (console, bandeau), compté — et les autres partent.
           * La brosse rendue clonable, la marque suivante l'écrit. */
          const e0 = await page.evaluate(() => window.__encre.ecriture().objetsRefuses ?? 0)
          await geste(cdp, segment(300, 450, 600, 470, 20), { type: 'mouse' })
          const idA = await page.evaluate(() => window.__encre.strokes.length - 1)
          await geste(cdp, segment(300, 520, 600, 540, 20), { type: 'mouse' })
          const idB = idA + 1
          // `groupId` (copié tel quel par l'instantané, lu par personne au rendu)
          // devient une fonction : le clonage structuré la refuse. La brosse ne
          // convenait pas — réécrite par l'app, le `put` repassait au premier
          // essai suivant (mesuré au premier jet).
          await page.evaluate((b) => {
            const t = window.__encre.strokes[b]
            t.__groupeSain = t.groupId
            t.groupId = () => 0
          }, idB)
          await geste(cdp, segment(300, 590, 600, 610, 20), { type: 'mouse' })
          const idC = idB + 1
          await page.waitForTimeout(3000)
          const s8 = await page.evaluate(([a, b, c]) => ({
            A: window.__cdCommis.has(a), B: window.__cdCommis.has(b), C: window.__cdCommis.has(c),
            refuses: window.__encre.ecriture().objetsRefuses ?? 0,
          }), [idA, idB, idC])
          const bandeau8 = await bandeauVu()
          const nomme = consoleS.some((t) => t.includes(`objet #${idB}`) && /refusé/.test(t))
          j.cas('S8 · (passes 3-4) un objet dont l’instantané ne se clone pas : REFUSÉ (gardé en file, nommé, compté, bandeau), les autres arrivent au disque sans attendre une marque',
            `A et C commités · B non · refusés +1 · console « objet #${idB} … refusé » · bandeau`,
            `${JSON.stringify(s8)} (avant ${e0}) · nommé ${nomme} · bandeau « ${bandeau8} »`,
            s8.A && s8.C && !s8.B && s8.refuses === e0 + 1 && nomme && bandeau8 !== '')
          await page.evaluate((b) => {
            const t = window.__encre.strokes[b]
            t.groupId = t.__groupeSain
            delete t.__groupeSain
          }, idB)
          await geste(cdp, segment(300, 660, 600, 680, 20), { type: 'mouse' })
          await page.waitForTimeout(2500)
          const repris8 = { B: await page.evaluate((b) => window.__cdCommis.has(b), idB), bandeau: await bandeauVu() }
          j.cas('S8 · rendu clonable, l’objet refusé GARDÉ en file part à l’écriture suivante, et le bandeau se lève', 'B commité · bandeau levé',
            JSON.stringify(repris8), repris8.B && repris8.bandeau === '')
        }
        if (casS('A')) {
          /* S6 bis — (passe 4, bloquant 1) une méta qui jette À CHAQUE essai : le
           * dessin part quand même. Trois traits, puis rechargement : ils sont là,
           * et le bandeau a parlé. */
          const n0 = await page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).length)
          await page.evaluate(() => {
            window.__cdJetteMetaToujours = 'bookmarks'
            window.__encre.reperesOps.ajouter('Repère S6 bis')
          })
          for (let i = 0; i < 3; i++) await geste(cdp, segment(700, 300 + 60 * i, 1000, 320 + 60 * i, 20), { type: 'mouse' })
          await page.waitForTimeout(3000)
          const bandeauA = await bandeauVu()
          const ids = await page.evaluate(() => window.__encre.strokes.slice(-3).map((t) => t.id))
          const commisA = await page.evaluate((I) => I.map((i) => window.__cdCommis.has(i)), ids)
          await page.reload({ waitUntil: 'load' })
          await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
          await cacherToast(page)
          await frame(page, 6)
          const relusA = await page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).length)
          j.cas('S6 bis · (passe 4) une méta qui jette À CHAQUE essai : les 3 traits tracés ensuite sont commités et relus, et le bandeau a parlé',
            `3 commités · ${n0 + 3} objets relus · bandeau`, `commités ${JSON.stringify(commisA)} · relus ${relusA} · bandeau « ${bandeauA} »`,
            commisA.every(Boolean) && relusA === n0 + 3 && bandeauA !== '')
        }
        if (casS('0')) {
          /* S10 — (passe 4, bloquant 2) une exception SYSTÉMATIQUE qui n'est celle
           * d'aucun objet (chaque `put` de trait jette `InvalidStateError`, 4 s) :
           * aucun objet écarté, aucune relance en boucle, le bandeau parle ; la base
           * revenue, la marque suivante écrit TOUT — rechargé, rien n'est perdu. */
          const n0 = await page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).length)
          const r0 = await page.evaluate(() => window.__encre.ecriture().objetsRefuses ?? 0)
          await page.evaluate(() => {
            window.__cdJetteTout = 'InvalidStateError'
            window.__cdJetes = 0
          })
          for (let i = 0; i < 3; i++) await geste(cdp, segment(150 + 40 * i, 200, 150 + 40 * i, 500, 20), { type: 'mouse' })
          await page.waitForTimeout(4000)
          const pendant = {
            bandeau: await bandeauVu(),
            refuses: (await page.evaluate(() => window.__encre.ecriture().objetsRefuses ?? 0)) - r0,
            essais: await page.evaluate(() => window.__cdJetes),
          }
          await page.evaluate(() => {
            window.__cdJetteTout = null
          })
          await geste(cdp, segment(400, 700, 700, 720, 20), { type: 'mouse' })
          await page.waitForTimeout(2500)
          await page.reload({ waitUntil: 'load' })
          await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
          await cacherToast(page)
          await frame(page, 6)
          const relus10 = await page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).length)
          j.cas('S10 · (passe 4) une exception systématique hors objet : AUCUN objet refusé ni écarté, pas de relance en boucle (≤ 3 `put` tentés en 4 s : un par écriture), le bandeau parle',
            '0 refusé · essais ≤ 3 · bandeau', JSON.stringify(pendant),
            pendant.refuses === 0 && pendant.essais >= 1 && pendant.essais <= 3 && pendant.bandeau !== '')
          j.cas('S10 · la base revenue, la marque suivante écrit tout : rechargé, les 4 traits sont là — rien de perdu en cascade',
            `${n0 + 4} objets relus`, String(relus10), relus10 === n0 + 4)
        }
        const autres = erreurs.filter((e) => !sabotees(e))
        j.cas('S6/S8 · aucune erreur de page hors des sabotages', '0', String(autres.length ? autres.join(' | ').slice(0, 300) : 0), autres.length === 0)
      } catch (e) {
        j.cas('exception de session S6/S8', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }

    /* S7 — (garde T4 passe 3, bloquant 2) UN APLAT RETENU, PUIS LA BASE QUI LÂCHE
     * EN PLEIN VOL. Le semis persisté (100 000 objets, base v1) : ⌘Z de
     * l'Arrière-plan — tout le document à réécrire, en tranches. En vol, un aplat
     * est posé (crochet) : il entre dans la file, et face à la base v1 il est
     * RETENU (consommé par le curseur sans être écrit ; la montée part à côté).
     * Puis un nouvel « Arrière-plan » remet en queue, APRÈS l'aplat, tout ce
     * qui était déjà écrit (~50 000 objets), et la base rend la transaction au premier objet réécrit
     * (`siRedite`, une fois). Prémisse : aucun commit entre la pose et la coupure
     * (au premier jet du banc, l'Arrière-plan tombait dans un vol SUIVANT, et le
     * témoin passait).
     * Après la montée, l'écriture reprend : rechargé, l'aplat DOIT être là. */
    if (casS('7')) {
      let o = null
      try {
        o = await preparerSemis(await semis(N1))
        const { page, cdp, erreurs } = o
        await page.evaluate(() => window.__encre.flushEcritures())
        await attendreEcritures(page)
        const version0 = await page.evaluate(async () => {
          const db = await new Promise((r, e) => {
            const q = indexedDB.open(window.__encre.ecriture().base)
            q.onsuccess = () => r(q.result)
            q.onerror = () => e(q.error)
          })
          const v = db.version
          db.close()
          return v
        })
        const s7 = await page.evaluate(async () => {
          const E = window.__encre
          const d = window.__cdDisque
          const somme = () => {
            let n = 0
            for (const v of d.parId.values()) n += v
            return n
          }
          // « réécrit » se compte depuis CE vol : l'import et l'Arrière-plan ont
          // déjà écrit chaque objet (au premier jet, la coupure tombait AVANT
          // l'aplat, sur n'importe quel objet — témoin et patch verts)
          d.parId.clear()
          const n0 = somme()
          E.history.undo()
          const t0 = performance.now()
          while (performance.now() - t0 < 10000 && somme() <= n0) await new Promise((r) => setTimeout(r, 0))
          const r = E.poserAplat({ anneaux: [0, 0, 60, 0, 60, 60, 0, 60], ici: true, couleur: '#2a9d3a' })
          // l'Arrière-plan tombe dans CE vol (aucun commit entre-temps — prémisse
          // relevée), quand la moitié du document est écrite : ce qu'il remet en
          // queue (~50 000 objets) passe APRÈS l'aplat, et la coupure tombe dans
          // une tranche qui n'est PAS la dernière (sinon les retenus rejoignent
          // `dirty` dans la même tâche, et le témoin passe — mesuré)
          const t1 = performance.now()
          while (performance.now() - t1 < 30000 && somme() - n0 < 50000) await new Promise((res) => setTimeout(res, 0))
          return { aplat: r.ok ? r.id : -1, ecrits: somme() - n0, commits: d.commits.length }
        })
        // l'« Arrière-plan » de nouveau : le cercle sélectionné, ⌘⇧[ — TOUT le
        // document change d'`order` (le cercle passe sous l'objet le plus ancien).
        // Le « Premier plan » ne bougeait que le cercle (au premier jet du banc :
        // un seul objet remis en queue, la coupure tombait dans la DERNIÈRE
        // tranche, et le témoin passait).
        await page.evaluate(() => {
          window.__cdCoupure = { siRedite: true, unique: true, vus: 0, faite: false, echec: false }
        })
        await choisirOutil(page, 'selection')
        await geste(cdp, [[770, 400, 0.6]], { type: 'pen' })
        await frame(page, 2)
        await page.evaluate(() => document.activeElement?.blur())
        await page.keyboard.press('Meta+Shift+BracketLeft')
        const t2 = Date.now()
        let coupe = null
        while (Date.now() - t2 < 20000) {
          coupe = await page.evaluate(() => window.__cdCoupure)
          if (coupe.faite) break
          await attendre(100)
        }
        const avantCoupure = await page.evaluate((a) => window.__cdDisque.parId.get(a) ?? 0, s7.aplat)
        const commitsCoupure = coupe?.commits ?? -1
        await touche(page, 'Escape')
        await touche(page, 'Escape')
        await page.waitForTimeout(2500)
        await page.evaluate(() => window.__encre.flushEcritures())
        await attendreEcritures(page)
        await page.evaluate(() => window.__encre.flushEcritures())
        await o.recharge()
        const relu = await page.evaluate(() => window.__encre.strokes.filter((t) => t.forme === 'aplat' && !t.deleted).length)
        j.cas('S7 · prémisse : base v1, l’aplat posé PENDANT l’écriture en tranches et retenu (jamais écrit avant la coupure), la base a rendu la transaction au premier objet réécrit',
          'v1 · aplat posé · 0 put · coupure faite DANS le même vol (aucun commit entre la pose et la coupure)',
          `v${version0} · aplat #${s7.aplat} (${s7.ecrits} écrits à l’Arrière-plan) · ${avantCoupure} put · commits ${s7.commits} → ${commitsCoupure} · coupure ${JSON.stringify(coupe)}`,
          version0 === 1 && s7.aplat >= 0 && avantCoupure === 0 && coupe?.faite === true && coupe?.echec === false && commitsCoupure === s7.commits)
        j.cas('S7 · (passe 3, bloquant 2) rechargé après la coupure et la montée : l’aplat RETENU est sur le disque', '1 aplat relu', String(relu), relu === 1)
        const autres = erreurs.filter((e) => !/coupure simulée/.test(e))
        j.cas('S7 · aucune erreur de page', '0', String(autres.length ? autres.join(' | ').slice(0, 300) : 0), autres.length === 0)
      } catch (e) {
        j.cas('exception de session S7', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await o?.fermer()
      }
    }

    /* S11 — (garde T4 passe 5, P1) UN REFUS PUIS UN OBJET VALIDE DANS LA MÊME
     * TRANCHE : A (non clonable) puis B (valide), dans la même écriture. Attendu :
     * la transaction se commite, B est relu par une seconde connexion, un seul
     * refus. Joué deux fois : Chromium tel quel, puis le moteur « strict » du spec
     * (`__cdStrict` : une erreur de clonage laisse la transaction inactive pour le
     * reste de la tâche — WebKit n'est pas installé ici, il n'a pas pu être joué). */
    if (casS('C')) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      try {
        await cacherToast(page)
        await frame(page, 6)
        await reglerTaille(page, 10)
        await choisirCouleur(page, ENCRE)
        await page.evaluate(() => window.__encre.flushEcritures())
        for (const strict of [false, true]) {
          const nom = strict ? 'S11 strict' : 'S11'
          await page.evaluate((st) => {
            window.__cdStrict = st
          }, strict)
          const r0 = await page.evaluate(() => window.__encre.ecriture().objetsRefuses ?? 0)
          const y = strict ? 500 : 300
          await geste(cdp, segment(300, y, 600, y + 10, 12), { type: 'mouse' })
          const idA = await page.evaluate(() => window.__encre.strokes.length - 1)
          await page.evaluate((a) => {
            const t = window.__encre.strokes[a]
            t.__groupeSain = t.groupId
            t.groupId = () => 0
          }, idA)
          await geste(cdp, segment(300, y + 60, 600, y + 70, 12), { type: 'mouse' })
          const idB = idA + 1
          await page.waitForTimeout(2500)
          const r = await page.evaluate(async ([a, b]) => {
            const db = await new Promise((res, rej) => {
              const q = indexedDB.open(window.__encre.ecriture().base)
              q.onsuccess = () => res(q.result)
              q.onerror = () => rej(q.error)
            })
            const lit = (k) => new Promise((res) => {
              const q = db.transaction('strokes', 'readonly').objectStore('strokes').get(k)
              q.onsuccess = () => res(q.result !== undefined)
            })
            const out = { A: await lit(a), B: await lit(b) }
            db.close()
            return { ...out, refuses: window.__encre.ecriture().objetsRefuses ?? 0, commisB: window.__cdCommis.has(b) }
          }, [idA, idB])
          j.cas(`${nom} · (passe 5, P1) un objet non clonable PUIS un objet valide dans la même écriture : la transaction se commite, l’objet valide est relu sur le disque, un seul refus`,
            'B sur le disque · A non · refusés +1', `${JSON.stringify(r)} (refusés avant ${r0})`,
            r.B && r.commisB && !r.A && r.refuses === r0 + 1)
          await page.evaluate((a) => {
            const t = window.__encre.strokes[a]
            t.groupId = t.__groupeSain
            delete t.__groupeSain
            window.__cdStrict = false
          }, idA)
        }
        const autres = erreurs.filter((e) => !/could not be cloned|DataCloneError|inactive/.test(e))
        j.cas('S11 · aucune erreur de page hors des sabotages', '0', String(autres.length ? autres.join(' | ').slice(0, 300) : 0), autres.length === 0)
      } catch (e) {
        j.cas('exception de session S11', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }

    /* S13 — (garde T4 passe 6) LE MOTEUR STRICT, deux refusés, une bascule.
     * Phase 1 : deux objets non clonables puis un valide, dans la même écriture —
     * la suite part TOUT DE SUITE en transaction neuve, sans minuteur : le valide
     * est commité, et en 3 s de calme AUCUNE tentative de plus sur les refusés
     * (le premier jet relançait [b,a] → [a,b]… toutes les 800 ms, n°33).
     * Phase 2 : cent traits (façade) et un repère (une méta), puis la Galerie crée
     * un document AUSSITÔT (`flushNow`) : rouvert, les cent traits et le repère
     * sont là — `flushNow` a attendu la fin de la CHAÎNE —, et les deux refusés
     * sont annoncés « non enregistrés ». */
    if (casS('E')) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      const consoleE = []
      page.on('console', (m) => consoleE.push(m.text()))
      try {
        await cacherToast(page)
        await frame(page, 6)
        await reglerTaille(page, 10)
        await choisirCouleur(page, ENCRE)
        const baseDoc = await page.evaluate(() => window.__encre.ecriture().base)
        await page.evaluate(() => window.__encre.flushEcritures())
        await page.evaluate(() => {
          window.__cdStrict = true
        })
        const ids = []
        for (let i = 0; i < 3; i++) {
          await geste(cdp, segment(300, 200 + 80 * i, 700, 210 + 80 * i, 12), { type: 'mouse' })
          const id = await page.evaluate(() => window.__encre.strokes.length - 1)
          ids.push(id)
          if (i < 2) {
            await page.evaluate((k) => {
              window.__encre.strokes[k].groupId = () => 0
            }, id)
          }
        }
        await page.waitForTimeout(2500)
        const c0 = await page.evaluate(() => window.__cdClonesRefuses ?? 0)
        await page.waitForTimeout(3000)
        const c1 = await page.evaluate(() => window.__cdClonesRefuses ?? 0)
        const valide = await page.evaluate((k) => window.__cdCommis.has(k), ids[2])
        j.cas('S13 · (passe 6) moteur strict, deux refusés puis un valide : le valide est commité, et AUCUNE tentative de plus en 3 s de calme (pas de relance en boucle)',
          'valide commité · 0 tentative en 3 s', `valide ${valide} · tentatives de clonage refusées : ${c0} puis ${c1}`,
          valide && c0 >= 2 && c1 === c0)
        // Phase 1 bis — SEULS les deux refusés en file : la gomme (trait entier)
        // passe sur eux, et sur eux seuls. Le premier jet les relançait l'un
        // l'autre ([b,a] → [a,b]…) toutes les 800 ms.
        await page.evaluate(() => window.__encre.tools.setEraserMode('stroke'))
        await choisirOutil(page, 'gomme')
        await geste(cdp, segment(500, 190, 500, 300, 8), { type: 'pen' })
        await choisirOutil(page, 'stylo')
        const effacesE = await page.evaluate((I) => I.map((k) => window.__encre.strokes[k].deleted), ids)
        await page.waitForTimeout(1500)
        const c2 = await page.evaluate(() => window.__cdClonesRefuses ?? 0)
        await page.waitForTimeout(3200)
        const c3 = await page.evaluate(() => window.__cdClonesRefuses ?? 0)
        j.cas('S13 · (passe 6) seuls les deux refusés en file (gommés) : au plus une tentative chacun, puis PLUS RIEN en 3 s — jamais une relance mutuelle',
          'a, b gommés · c non · tentatives stables', `gommés ${JSON.stringify(effacesE)} · tentatives ${c1} → ${c2} → ${c3}`,
          effacesE[0] === true && effacesE[1] === true && effacesE[2] === false && c2 > c1 && c3 === c2)
        // les deux refusés rendus à la vie (⌘Z de la gomme), toujours non clonables
        await touche(page, 'Meta+z')
        // Phase 2
        const s13 = await page.evaluate(async () => {
          const E = window.encre
          const avant = window.__encre.strokes.length
          for (let i = 0; i < 100; i++) {
            const r = await E.appeler('dessin.trait', {
              cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000, nd: 0 },
              points: [[100 + 7 * i, 600, 0.5], [130 + 7 * i, 700, 0.5]],
              profil: { size: 4, thinning: 0, streamline: 0, simulatePressure: false },
              couleur: '#1f6fd6',
              opacite: 1,
            })
            if (!r.ok) return { erreur: r.erreur?.message ?? 'refus' }
          }
          window.__encre.reperesOps.ajouter('Repère S13')
          const neufs = window.__encre.strokes.length - avant
          await window.__encre.galerieOps.nouveau()
          return { neufs, base: window.__encre.ecriture().base }
        })
        const docs = await page.evaluate(() => window.__encre.galerie())
        const entree = (docs?.docs ?? []).find((e) => e.base === baseDoc) ?? null
        if (entree !== null) await page.evaluate((id) => window.__encre.galerieOps.ouvrir(id), entree.id)
        await frame(page, 6)
        const rouvert = await page.evaluate(() => ({
          base: window.__encre.ecriture().base,
          vivants: window.__encre.strokes.filter((t) => !t.deleted).length,
          reperes: window.__encre.reperes().reperes.map((r) => r.nom),
        }))
        const annonce = consoleE.some((t) => /2 objet\(s\) refusé\(s\) par la base restent NON enregistrés/.test(t))
        j.cas('S13 · prémisse : cent traits posés par la façade, la bascule est partie, le document d’origine rouvert', '100 · base neuve · rouvert',
          `${JSON.stringify(s13)} · rouvert ${rouvert.base} (origine ${baseDoc})`, s13.neufs === 100 && s13.base !== baseDoc && rouvert.base === baseDoc)
        j.cas('S13 · (passe 6) bascule sous moteur strict : les cent traits ET le repère sont relus (fin de la CHAÎNE attendue), les deux refusés annoncés « non enregistrés »',
          '101 traits (1 valide + 100) · repère · annonce', `${rouvert.vivants} traits · repères ${JSON.stringify(rouvert.reperes)} · annonce ${annonce}`,
          rouvert.vivants === 101 && rouvert.reperes.includes('Repère S13') && annonce)
        const autres = erreurs.filter((e) => !/could not be cloned|DataCloneError|inactive/.test(e))
        j.cas('S13 · aucune erreur de page hors des sabotages', '0', String(autres.length ? autres.join(' | ').slice(0, 300) : 0), autres.length === 0)
      } catch (e) {
        j.cas('exception de session S13', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }

    /* S14 — (garde T4 passe 7, bloquant 1) UNE BASE RESTÉE EN V1 (montée refusée)
     * ET UNE BASCULE DE GALERIE. Un trait, un aplat (la montée part et ÉCHOUE :
     * la base rouverte reste en v1, l'aplat retenu à chaque écriture), un second
     * trait, puis un document neuf. Attendu : la bascule RÉSOUT en temps borné
     * (au premier jet, `flushNow` se rappelait sans fin : l'aplat retenu comptait
     * comme « à écrire »), l'aplat retenu est annoncé, les deux traits sont relus. */
    if (casS('F')) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      const consoleF = []
      page.on('console', (m) => consoleF.push(m.text()))
      try {
        await cacherToast(page)
        await frame(page, 6)
        await reglerTaille(page, 10)
        await choisirCouleur(page, ENCRE)
        const baseDoc = await page.evaluate(() => window.__encre.ecriture().base)
        await geste(cdp, segment(300, 300, 700, 310, 12), { type: 'mouse' })
        await page.evaluate(() => window.__encre.flushEcritures())
        await page.evaluate(() => {
          window.__cdRefuserMontee = true
          window.__encre.poserAplat({ anneaux: [0, 0, 80, 0, 80, 80, 0, 80], ici: true, couleur: '#2a9d3a' })
        })
        await page.waitForTimeout(1500)
        await geste(cdp, segment(300, 500, 700, 510, 12), { type: 'mouse' })
        const refusee = consoleF.some((t) => /n’a pas pu passer au format v2/.test(t))
        const s14 = await page.evaluate(async () => {
          const t0 = performance.now()
          const issue = await Promise.race([
            window.__encre.galerieOps.nouveau().then(() => 'résolue'),
            new Promise((r) => setTimeout(() => r('SUSPENDUE'), 15000)),
          ])
          return { issue, ms: Math.round(performance.now() - t0), base: window.__encre.ecriture().base }
        })
        const annonce = consoleF.some((t) => /attendent une base à jour/.test(t))
        let relus = null
        if (s14.issue === 'résolue') {
          const docs = await page.evaluate(() => window.__encre.galerie())
          const entree = (docs?.docs ?? []).find((e) => e.base === baseDoc) ?? null
          if (entree !== null) await page.evaluate((id) => window.__encre.galerieOps.ouvrir(id), entree.id)
          await frame(page, 6)
          relus = await page.evaluate(() => ({
            base: window.__encre.ecriture().base,
            traits: window.__encre.strokes.filter((t) => !t.deleted && t.forme === undefined).length,
          }))
        }
        j.cas('S14 · prémisse : la montée de la base a ÉCHOUÉ (refusée, base restée en v1) avec un aplat en session', 'montée refusée', String(refusee), refusee)
        j.cas('S14 · (passe 7) bascule de Galerie sur une base restée en v1 : RÉSOLUE en temps borné, l’aplat retenu ANNONCÉ, les deux traits relus',
          'résolue < 15 s · annonce « base à jour » · 2 traits', `${JSON.stringify(s14)} · annonce ${annonce} · relus ${JSON.stringify(relus)}`,
          s14.issue === 'résolue' && annonce && relus !== null && relus.base === baseDoc && relus.traits === 2)
        const autres = erreurs.filter((e) => !/version|TypeError: Failed to execute 'open'/.test(e))
        j.cas('S14 · aucune erreur de page hors du sabotage', '0', String(autres.length ? autres.join(' | ').slice(0, 300) : 0), autres.length === 0)
      } catch (e) {
        j.cas('exception de session S14', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }

    /* S15 — (garde T4 passe 7, bloquant 2) MOTEUR STRICT, REFUS SYSTÉMATIQUE sur
     * un gros document (`COLORDROP_S15_N`, 100 000 par défaut) : tous les objets
     * non clonables, tout le document remis en file (⌘Z de l'Arrière-plan).
     * Attendu : aucune pile dépassée, temps borné, la série s'arrête au plafond et
     * le DIT (« écriture interrompue »). Au premier jet : une récursion de
     * profondeur n, en O(n²). */
    if (casS('G')) {
      let o = null
      try {
        const N15 = Number(process.env.COLORDROP_S15_N ?? 100000)
        o = await preparerSemis(await semis(N15))
        const { page, erreurs } = o
        const consoleG = []
        page.on('console', (m) => consoleG.push(m.text()))
        await page.evaluate(() => window.__encre.flushEcritures())
        await attendreEcritures(page)
        const s15 = await page.evaluate(async () => {
          for (const t of window.__encre.strokes) t.groupId = () => 0
          window.__cdStrict = true
          window.__cdClonesRefuses = 0
          const t0 = performance.now()
          window.__encre.history.undo()
          return { t0 }
        })
        const tDebut = Date.now()
        let annonce = false
        while (Date.now() - tDebut < 90000) {
          annonce = consoleG.some((t) => /écriture interrompue/.test(t))
          if (annonce) break
          await attendre(200)
        }
        const ms = Date.now() - tDebut
        const essais = await page.evaluate(() => window.__cdClonesRefuses ?? 0)
        const pile = erreurs.some((e) => /RangeError|Maximum call stack/.test(e))
        j.cas(`S15 · (passe 7) moteur strict, ${N15} objets tous refusés : la série s'arrête au plafond et le DIT, en temps borné, sans pile dépassée`,
          'annonce « écriture interrompue » · < 30 s · pas de RangeError · ≤ 10 tentatives', `annonce ${annonce} en ${ms} ms · ${essais} tentative(s) de clonage refusée(s) · pile ${pile}`,
          annonce && ms < 30000 && !pile && essais <= 10)
        const autres = erreurs.filter((e) => !/could not be cloned|DataCloneError|inactive/.test(e))
        j.cas('S15 · aucune erreur de page hors des sabotages', '0', String(autres.length ? autres.join(' | ').slice(0, 300) : 0), autres.length === 0)
      } catch (e) {
        j.cas('exception de session S15', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await o?.fermer()
      }
    }

    /* S16 — (garde T4 passe 8) LE MÊME PLAFOND SOUS CHROMIUM : tous les objets
     * non clonables (2 000, `COLORDROP_S16_N`), moteur tel quel. Attendu : la
     * série s'arrête au plafond et le DIT, en temps borné, avec un nombre de
     * tentatives borné. Au premier jet : une tranche accrochée à `count(0)` par
     * objet refusé — 2 000 tentatives. */
    if (casS('H')) {
      let o = null
      try {
        const N16 = Number(process.env.COLORDROP_S16_N ?? 2000)
        o = await preparerSemis(await semis(N16))
        const { page, erreurs } = o
        const consoleH = []
        page.on('console', (m) => consoleH.push(m.text()))
        await page.evaluate(() => window.__encre.flushEcritures())
        await attendreEcritures(page)
        await page.evaluate(() => {
          for (const t of window.__encre.strokes) t.groupId = () => 0
          window.__cdStrict = false
          window.__cdClonesRefuses = 0
          window.__encre.history.undo()
        })
        const tDebut = Date.now()
        let annonce = false
        while (Date.now() - tDebut < 60000) {
          annonce = consoleH.some((t) => /écriture interrompue/.test(t))
          if (annonce) break
          await attendre(200)
        }
        const ms = Date.now() - tDebut
        await page.waitForTimeout(2000)
        const essais = await page.evaluate(() => window.__cdClonesRefuses ?? 0)
        j.cas(`S16 · (passe 8) Chromium, ${N16} objets tous refusés : la série s'arrête au plafond et le DIT, en temps borné, tentatives bornées`,
          'annonce « écriture interrompue » · < 15 s · ≤ 10 tentatives (2 s après comprises)', `annonce ${annonce} en ${ms} ms · ${essais} tentative(s) de clonage refusée(s)`,
          annonce && ms < 15000 && essais <= 10)
        const autres = erreurs.filter((e) => !/could not be cloned|DataCloneError/.test(e))
        j.cas('S16 · aucune erreur de page hors des sabotages', '0', String(autres.length ? autres.join(' | ').slice(0, 300) : 0), autres.length === 0)
      } catch (e) {
        j.cas('exception de session S16', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await o?.fermer()
      }
    }

    /* S17 et S18 — (garde T4 passe 8) une page neuve, Chromium tel quel.
     * S17 : la série appartient à UNE écriture. Un objet empoisonné (non clonable)
     * retouché quatre fois seul (gomme puis ⌘Z, une écriture chacune), puis
     * retouché encore, un trait et un repère, et une bascule de Galerie AUSSITÔT :
     * rouvert, le trait et le repère sont là. Au premier jet, le compteur survivait
     * aux écritures : plafond atteint, l'écriture de la bascule s'arrêtait au
     * premier refus, trait et métas perdus.
     * S18 : la base rend CHAQUE transaction pendant 10 s (quota plein simulé) :
     * au plus 3 relances automatiques, « la base refuse durablement » dit, puis la
     * place revenue, la marque suivante écrit tout. */
    if (casS('I') || casS('J')) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      const consoleI = []
      page.on('console', (m) => consoleI.push(m.text()))
      try {
        await cacherToast(page)
        await frame(page, 6)
        await reglerTaille(page, 10)
        await choisirCouleur(page, ENCRE)
        if (casS('I')) {
          const baseDoc = await page.evaluate(() => window.__encre.ecriture().base)
          await geste(cdp, segment(300, 150, 700, 160, 12), { type: 'mouse' })
          const idP = await page.evaluate(() => window.__encre.strokes.length - 1)
          await page.evaluate((k) => {
            window.__encre.strokes[k].groupId = () => 0
          }, idP)
          await page.evaluate(() => window.__encre.tools.setEraserMode('stroke'))
          const retoucher = async () => {
            await choisirOutil(page, 'gomme')
            await geste(cdp, segment(500, 120, 500, 190, 8), { type: 'pen' })
            await touche(page, 'Meta+z')
          }
          // QUATRE et non cinq : le premier jet remettait la série à 0 en
          // atteignant le plafond — c'est la CINQUIÈME écriture (celle de la
          // bascule) qui doit le toucher, pour que le témoin puisse tomber
          // (mesuré : cinq retouches, le témoin passait).
          for (let k = 0; k < 4; k++) {
            await retoucher()
            await page.waitForTimeout(1300)
          }
          const refusAvant = await page.evaluate(() => window.__cdClonesRefuses ?? 0)
          await choisirOutil(page, 'stylo')
          // LA CINQUIÈME ÉCRITURE, d'un seul tenant (aucun débounce ne peut la
          // couper — au premier jet, la retouche partait seule, touchait le
          // plafond et le remettait à 0) : la retouche du refusé EN TÊTE de file
          // (⇧⌘Z puis ⌘Z de la gomme), un trait (façade), un repère, la bascule.
          const s17 = await page.evaluate(async (p) => {
            const E = window.__encre
            E.history.redo()
            E.history.undo()
            const r = await window.encre.appeler('dessin.trait', {
              cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000, nd: 0 },
              points: [[300, 500, 0.5], [700, 510, 0.5]],
              profil: { size: 6, thinning: 0, streamline: 0, simulatePressure: false },
              couleur: '#1c1c1e',
              opacite: 1,
            })
            E.reperesOps.ajouter('Repère S17')
            const vivantP = !E.strokes[p].deleted
            await E.galerieOps.nouveau()
            return { vivantP, trait: r.ok === true, base: E.ecriture().base }
          }, idP)
          const docs = await page.evaluate(() => window.__encre.galerie())
          const entree = (docs?.docs ?? []).find((e) => e.base === baseDoc) ?? null
          if (entree !== null) await page.evaluate((id) => window.__encre.galerieOps.ouvrir(id), entree.id)
          await frame(page, 6)
          const rouvert = await page.evaluate(() => ({
            base: window.__encre.ecriture().base,
            traits: window.__encre.strokes.filter((t) => !t.deleted).length,
            reperes: window.__encre.reperes().reperes.map((r) => r.nom),
          }))
          j.cas('S17 · prémisse : l’objet empoisonné retouché seul quatre fois (≥ 4 refus), toujours vivant à la bascule, le document d’origine rouvert',
            '≥ 4 refus · vivant · rouvert', `${refusAvant} refus · ${JSON.stringify(s17)} · rouvert ${rouvert.base}`,
            refusAvant >= 4 && s17.vivantP && s17.trait && s17.base !== baseDoc && rouvert.base === baseDoc)
          j.cas('S17 · (passe 8) la série appartient à UNE écriture : après quatre écritures du seul refusé, la bascule écrit le trait ET le repère',
            '1 trait (le refusé n’est pas au disque) · repère', JSON.stringify(rouvert), rouvert.traits === 1 && rouvert.reperes.includes('Repère S17'))
        }
        if (casS('J')) {
          await choisirOutil(page, 'stylo')
          await geste(cdp, segment(300, 650, 700, 660, 12), { type: 'mouse' })
          const idA = await page.evaluate(() => {
            window.__cdRendreJusqua = performance.now() + 10000
            window.__cdDisque.abandons.length = 0
            return window.__encre.strokes.length - 1
          })
          await page.waitForTimeout(10500)
          const pendant = {
            rendues: await page.evaluate(() => window.__cdDisque.abandons.length),
            dit: consoleI.some((t) => /la base refuse durablement/.test(t)),
          }
          await geste(cdp, segment(300, 720, 700, 730, 12), { type: 'mouse' })
          const idB = idA + 1
          await page.waitForTimeout(2500)
          const apres = await page.evaluate(([a, b]) => ({ A: window.__cdCommis.has(a), B: window.__cdCommis.has(b) }), [idA, idB])
          j.cas('S18 · (passe 8) la base rend chaque transaction pendant 10 s : au plus 4 essais (le premier + 3 relances), « la base refuse durablement » dit',
            '≤ 4 transactions rendues · annonce', JSON.stringify(pendant), pendant.rendues >= 2 && pendant.rendues <= 4 && pendant.dit)
          j.cas('S18 · la place revenue, la marque suivante écrit TOUT (le trait d’avant compris)', 'A et B commités', JSON.stringify(apres), apres.A && apres.B)
        }
        const autres = erreurs.filter((e) => !/could not be cloned|DataCloneError|AbortError/.test(e))
        j.cas('S17/S18 · aucune erreur de page hors des sabotages', '0', String(autres.length ? autres.join(' | ').slice(0, 300) : 0), autres.length === 0)
      } catch (e) {
        j.cas('exception de session S17/S18', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }

    /* S12 — (garde T4 passe 5, hors diff, même classe) LA COMPACTION DU
     * CHARGEMENT, un `put` qui jette en route. Cinq traits, le deuxième gommé
     * (trait entier) : au rechargement, les ids sont renumérotés et la base est
     * compactée. Le `put` de la clef 2 jette (une fois). Attendu : rien de
     * commité à moitié — la compaction est rendue et c'est DIT (bandeau) ; le
     * rechargement suivant compacte pour de bon : 4 traits, clefs [0, 1, 2, 3]
     * exactement (n°36 : aucune clef au-delà de `count`). */
    if (casS('D')) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      try {
        await cacherToast(page)
        await frame(page, 6)
        await reglerTaille(page, 10)
        await choisirCouleur(page, ENCRE)
        for (let i = 0; i < 5; i++) await geste(cdp, segment(300, 150 + 100 * i, 900, 150 + 100 * i, 20), { type: 'mouse' })
        await page.evaluate(() => window.__encre.tools.setEraserMode('stroke'))
        await choisirOutil(page, 'gomme')
        await geste(cdp, segment(600, 220, 600, 280, 8), { type: 'pen' })
        await frame(page, 4)
        const effaces = await page.evaluate(() => window.__encre.strokes.filter((t) => t.deleted).map((t) => t.id))
        await page.evaluate(() => window.__encre.flushEcritures())
        await page.evaluate(() => localStorage.setItem('cdJetteCle', '2'))
        const recharger = async () => {
          await page.reload({ waitUntil: 'load' })
          await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
          await frame(page, 6)
          await page.waitForTimeout(600)
        }
        await recharger()
        const apresSabot = await page.evaluate(() => {
          const el = document.getElementById('sans-sauvegarde')
          return {
            jete: window.__cdJetteCleUne === null,
            bandeau: el !== null && el.hidden === false ? (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 100) : '',
            vivants: window.__encre.strokes.filter((t) => !t.deleted).length,
          }
        })
        await recharger()
        const final = await page.evaluate(async () => {
          const db = await new Promise((res, rej) => {
            const q = indexedDB.open(window.__encre.ecriture().base)
            q.onsuccess = () => res(q.result)
            q.onerror = () => rej(q.error)
          })
          const cles = await new Promise((res) => {
            const q = db.transaction('strokes', 'readonly').objectStore('strokes').getAllKeys()
            q.onsuccess = () => res(q.result)
          })
          db.close()
          return { cles, vivants: window.__encre.strokes.filter((t) => !t.deleted).length }
        })
        j.cas('S12 · prémisse : un trait gommé (ids renumérotés au chargement), le `put` de la clef 2 a jeté pendant la compaction', '1 effacé · jeté',
          `effacés ${JSON.stringify(effaces)} · ${JSON.stringify(apresSabot)}`, effaces.length === 1 && apresSabot.jete)
        j.cas('S12 · (passe 5) la compaction qui jette est rendue ET DITE (bandeau), jamais commitée à moitié', 'bandeau · 4 traits en mémoire',
          JSON.stringify(apresSabot), apresSabot.bandeau !== '' && apresSabot.vivants === 4)
        j.cas('S12 · rechargé ensuite : 4 traits, et la base porte EXACTEMENT les clefs [0, 1, 2, 3] (aucune au-delà de `count`)', '4 · [0,1,2,3]',
          JSON.stringify(final), final.vivants === 4 && JSON.stringify(final.cles) === '[0,1,2,3]')
        const autres = erreurs.filter((e) => !/refusé par le banc|DataCloneError/.test(e))
        j.cas('S12 · aucune erreur de page hors du sabotage', '0', String(autres.length ? autres.join(' | ').slice(0, 300) : 0), autres.length === 0)
      } catch (e) {
        j.cas('exception de session S12', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }

    /* S2 et S4 — une page neuve : un cercle (le plus ancien : son remplissage ouvre
     * la place) et cinq traits à côté. */
    if (casS('2') || casS('4') || casS('5') || casS('9')) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      try {
        await cacherToast(page)
        await frame(page, 6)
        await reglerTaille(page, 10)
        await choisirCouleur(page, ENCRE)
        await geste(cdp, cercle(500, 430, 140), { type: 'mouse' })
        for (let i = 0; i < 5; i++) await geste(cdp, segment(800, 250 + 70 * i, 1100, 250 + 70 * i, 20), { type: 'mouse' })
        await frame(page, 4)
        await page.evaluate(() => window.__encre.flushEcritures())
        await page.waitForTimeout(1200)
        /* S2 — (point 2) LES DOUBLONS : remplissage, ⌘Z, ⇧⌘Z en moins de 800 ms
         * d'écart (chaque marque relance le débounce : une seule écriture) — un
         * seul `put` par objet. */
        await choisirCouleur(page, FILL)
        await page.evaluate(() => {
          window.__cdDisque.parId.clear()
        })
        await deposer(page, cdp, 500, 430)
        for (let k = 0; k < 120; k++) {
          if ((await sonde(page))?.geste === null) break
          await attendre(25)
        }
        const bilan = (await sonde(page))?.bilan ?? ''
        await page.evaluate(() => document.activeElement?.blur())
        await page.keyboard.press('Meta+z')
        await page.keyboard.press('Meta+Shift+z')
        await page.waitForTimeout(1500)
        await page.evaluate(() => window.__encre.flushEcritures())
        await page.waitForTimeout(300)
        const s2 = await page.evaluate(() => {
          const m = window.__cdDisque.parId
          let max = 0
          let doubles = 0
          for (const v of m.values()) {
            if (v > max) max = v
            if (v > 1) doubles++
          }
          return { objets: m.size, max, doubles }
        })
        j.cas('S2 · prémisse : le remplissage a OUVERT la place (les six objets du document montent)', 'place OUVERTE : 6',
          bilan.split(' · ').slice(0, 3).join(' · '), Number(bilan.match(/place OUVERTE : (\d+)/)?.[1] ?? 0) === 6)
        j.cas('S2 · (point 2) remplissage + ⌘Z + ⇧⌘Z en moins de 800 ms : UN seul `put` par objet', 'max 1 put par objet',
          JSON.stringify(s2), s2.objets >= 7 && s2.max === 1)
        // (passe 3, mineur) l'historique porte une ouverture de place : la
        // recompaction en session REFUSE (son seuil d'`order` est absolu)
        const cmp = await page.evaluate(() => window.__encre.compressOrders(false))
        j.cas('S2 · (passe 3) recompacter les `order` en session, l’historique portant une ouverture de place : REFUSÉ, et nommé', 'refus « ouvert la place »',
          JSON.stringify(cmp), typeof cmp?.refus === 'string' && /ouvert la place/.test(cmp.refus))

        /* S4 — (point 4) L'EXPORT PENDANT L'ATTENTE : la graine retenue, la goutte
         * posée sur le papier au cœur du cercle ; un export PNG de la vue — la
         * goutte n'y est pas (le pixel du point chaud = celui d'un export sans
         * geste), alors que l'écran la montre. */
        await touche(page, 'Meta+z')
        await choisirCouleur(page, FILL2)
        const P = [500, 430]
        const exporterPx = () => page.evaluate(([x, y]) => {
          const r = window.__encre.exporter({ cadre: 'vue', taille: 1 })
          const t = window.__encre.exportTaille()
          const k = t === null ? 1 : t.w / window.innerWidth
          return { ok: r?.ok !== false, px: window.__encre.exportPixel(Math.round(x * k), Math.round(y * k)), k }
        }, P)
        const temoin = await exporterPx()
        await page.evaluate(() => {
          window.__cdGraine = 'retenue'
        })
        await deposer(page, cdp, P[0], P[1])
        await frame(page, 3)
        const phase = (await sonde(page))?.geste?.phase ?? null
        const ecran = pixelEcran(await capture(page), P[0], P[1])
        const pendant = await exporterPx()
        await page.evaluate(() => {
          window.__cdGraine = null
          window.__cdLacherGraine()
        })
        await attendrePose(page)
        const f2 = rgb(FILL2)
        const pxE = pendant.px === null || pendant.px === undefined ? null : [pendant.px[0], pendant.px[1], pendant.px[2]]
        const pxT = temoin.px === null || temoin.px === undefined ? null : [temoin.px[0], temoin.px[1], temoin.px[2]]
        j.cas('S4 · prémisse : en attente de la zone, la goutte est À L’ÉCRAN au point chaud', `phase attente · écran ≈ ${FILL2}`,
          `phase ${phase} · écran ${JSON.stringify(ecran)}`, phase === 'attente' && ecart(ecran, f2) <= 40)
        j.cas('S4 · (point 4) un export PNG pendant l’attente ne capture pas la goutte : le point chaud y est le pixel d’un export sans geste',
          'pixel = témoin', `pendant ${JSON.stringify(pxE)} · témoin ${JSON.stringify(pxT)} · échelle ${pendant.k}`,
          pxE !== null && pxT !== null && ecart(pxE, pxT) <= 6)

        /* S5 — (note) UN TRAIT COMMENCÉ PENDANT L'ATTENTE : la graine retenue, une
         * zone fermée neuve, un trait posé ailleurs et TENU quand la zone arrive —
         * elle attend la fin du trait (aucun aplat posé en plein trait), puis le
         * trait posé rend le remplissage caduque, et c'est dit. Avant : posé ou
         * refusé selon la course. */
        await choisirCouleur(page, ENCRE)
        await geste(cdp, cercle(1000, 680, 70), { type: 'mouse' })
        await frame(page, 4)
        await choisirCouleur(page, FILL)
        const aplats = () => page.evaluate(() => window.__encre.strokes.filter((t) => t.forme === 'aplat' && !t.deleted).length)
        const a0 = await aplats()
        await page.evaluate(() => {
          window.__cdGraine = 'retenue'
        })
        await deposer(page, cdp, 1000, 680)
        const pen = { pointerType: 'pen', button: 'left', buttons: 1, clickCount: 1, force: 0.6 }
        await cdp.send('Input.dispatchMouseEvent', { ...pen, type: 'mousePressed', x: 150, y: 150 })
        for (let i = 1; i <= 8; i++) {
          await cdp.send('Input.dispatchMouseEvent', { ...pen, type: 'mouseMoved', x: 150 + 20 * i, y: 150 + 5 * i })
          await attendre(16)
        }
        await page.evaluate(() => {
          window.__cdGraine = null
          window.__cdLacherGraine()
        })
        await page.waitForTimeout(800)
        await frame(page, 4)
        const pendantTrait = { aplats: (await aplats()) - a0, phase: (await sonde(page))?.geste?.phase ?? null }
        await cdp.send('Input.dispatchMouseEvent', { ...pen, type: 'mouseReleased', buttons: 0, x: 310, y: 190 })
        await attendrePose(page)
        const apresTrait = { aplats: (await aplats()) - a0, geste: (await sonde(page))?.geste ?? null, toast: await toastVu(page) }
        j.cas('S5 · (note) la zone arrivée PENDANT un trait commencé dans l’attente attend sa fin — aucun aplat posé en plein trait',
          '+0 aplat · phase attente', JSON.stringify(pendantTrait), pendantTrait.aplats === 0 && pendantTrait.phase === 'attente')
        j.cas('S5 · le trait posé rend le remplissage caduque : rien n’est posé, et c’est dit', '+0 aplat · geste fini · toast « a changé »',
          JSON.stringify(apresTrait), apresTrait.aplats === 0 && apresTrait.geste === null && /a changé/.test(apresTrait.toast))
        /* S9 — (passe 3) LE PLAFOND DE LA RETENUE : un trait qui ne finit pas
         * (pointe tenue 11 s) — la goutte grise n'attend pas sans fin : au-delà
         * de 10 s le remplissage est abandonné, et c'est dit. */
        if (casS('9')) {
          const a9 = await aplats()
          await page.evaluate(() => {
            window.__cdGraine = 'retenue'
          })
          await deposer(page, cdp, 1000, 680)
          await cdp.send('Input.dispatchMouseEvent', { ...pen, type: 'mousePressed', x: 150, y: 250 })
          await cdp.send('Input.dispatchMouseEvent', { ...pen, type: 'mouseMoved', x: 170, y: 255 })
          await page.evaluate(() => {
            window.__cdGraine = null
            window.__cdLacherGraine()
          })
          await page.waitForTimeout(3000)
          const a3s = (await sonde(page))?.geste?.phase ?? null
          const tAtt = Date.now()
          let fini = null
          while (Date.now() - tAtt < 12000) {
            await cdp.send('Input.dispatchMouseEvent', { ...pen, type: 'mouseMoved', x: 170 + ((Date.now() / 50) % 20), y: 255 })
            const gg = await sonde(page)
            if (gg?.geste === null) {
              fini = { apresMs: 3000 + Date.now() - tAtt, toast: await toastVu(page) }
              break
            }
            await attendre(100)
          }
          await page.waitForTimeout(300)
          const toastTenu = await toastVu(page)
          await cdp.send('Input.dispatchMouseEvent', { ...pen, type: 'mouseReleased', buttons: 0, x: 190, y: 255 })
          await frame(page, 4)
          const toastRelache = await toastVu(page)
          j.cas('S9 · (passes 3-4) une zone retenue sous un trait qui ne finit pas : abandonnée entre 10 et 12,5 s, rien posé ; le toast attend le RELÂCHÉ (aucun DOM sous la pointe), puis le dit',
            'attente à 3 s · fin ∈ [10 ; 12,5] s · pointe tenue : pas de toast · relâché : « attendait » · +0 aplat',
            `attente à 3 s : ${a3s} · ${JSON.stringify(fini)} · tenu « ${toastTenu} » · relâché « ${toastRelache} » · +${(await aplats()) - a9} aplat`,
            a3s === 'attente' && fini !== null && fini.apresMs >= 9900 && fini.apresMs <= 12500 && !/attendait la fin du trait/.test(toastTenu) &&
              /attendait la fin du trait/.test(toastRelache) && (await aplats()) === a9)
        }
        j.cas('S2/S4/S5 · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      } catch (e) {
        j.cas('exception de session S2/S4', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }
  }

  /* ═════ SESSION U — LE CALQUE DE RÉFÉRENCE (T7, spec § 1.6, § 3.2 cas 1 et 3) ═════ */
  if (joue('U')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      const etat = () => page.evaluate(() => {
        const L = window.__encre.layers
        return { actif: L.activeId, calques: L.layers().map((l) => ({ id: l.id, encrage: l.encrage === true, visible: l.visible })) }
      })
      // la scène : « Couleurs » (le calque de départ, 0) DESSOUS, « Encrage » (1) dessus
      const bas = await page.evaluate(() => window.__encre.layers.activeId)
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      const haut = await page.evaluate(() => window.__encre.layers.activeId)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, cercle(640, 430, 150), { type: 'mouse' })
      await frame(page, 4)
      const idC = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      const geo = await contourDe(page, idC)
      // U1 — le MENU du calque : « Calque de référence », et le badge « Réf. »
      const ouvertCalques = () => page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
      for (let i = 0; i < 3 && !(await ouvertCalques()); i++) {
        await page.click('#btn-calques')
        await page.waitForTimeout(150)
      }
      const idxHaut = await page.evaluate((id) => window.__encre.layers.orderIndex(id), haut)
      await page.click(`#calques .rangée[data-stack="${idxHaut}"] .nom`, { button: 'right' })
      await page.waitForTimeout(150)
      const item = await page.evaluate(() => {
        const m = document.getElementById('calque-menu')
        const b = m === null ? undefined : [...m.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Calque de référence'))
        if (b === undefined) return null
        const r = b.getBoundingClientRect()
        return [r.x + r.width / 2, r.y + r.height / 2]
      })
      if (item !== null) await page.mouse.click(item[0], item[1])
      await frame(page, 4)
      const e1 = await etat(page)
      const badge = await page.evaluate((i) => document.querySelector(`#calques .rangée[data-stack="${i}"] [data-etat="encrage"]`)?.textContent ?? null, idxHaut)
      j.cas('U1 · le menu du calque « Calque de référence » le POSE sur « Encrage » ; la rangée porte le badge « Réf. »',
        'item · encrage sur le calque du haut · badge « Réf. »', `item ${item !== null} · ${JSON.stringify(e1.calques)} · badge « ${badge} »`,
        item !== null && e1.calques.find((l) => l.id === haut)?.encrage === true && e1.calques.filter((l) => l.encrage).length === 1 && badge === 'Réf.')
      // la CIBLE : le calque du dessous
      await page.evaluate((id) => window.__encre.layerHooks.onActivate(id), bas)
      await frame(page, 3)
      await page.click('#btn-calques').catch(() => {})
      await frame(page, 2)
      await choisirCouleur(page, FILL)
      const poseGeste = await page.evaluate(() => {
        const c = window.__encre.camera
        return { nd: c.node, x: c.x, y: c.y, zoom: c.zoom }
      })
      // U2 — CAS 1 (la cible SOUS la référence) : l'aplat naît sur la cible, les
      // lignes de la référence le bornent — frontière cachée de ×1 à ×10⁴
      const papier = await papierDe(page)
      const cols = { P: rgb(papier), F: rgb(FILL), K: rgb(geo.couleur) }
      const vues = await vuesAvant(page, geo, cols, [1, 100, 1e4], poseGeste)
      const n2 = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const a2 = await dernierAplat(page)
      j.cas('U2 · cas 1 : la goutte, le calque « Couleurs » actif, pose UN aplat SUR « Couleurs », borné par les lignes du calque de référence',
        `+1 · aplat ${FILL} · calque ${bas}`, `+${(await nbObjets(page)) - n2} · ${a2 === null ? 'aucun' : `aplat ${a2.id} ${a2.color} calque ${await page.evaluate((i) => window.__encre.strokes[i].layerId, a2.id)}`} · ${(await sonde(page))?.bilan ?? '—'}`,
        (await nbObjets(page)) - n2 === 1 && a2 !== null && a2.color === FILL && (await page.evaluate((i) => window.__encre.strokes[i].layerId, a2.id)) === bas)
      await jugerVues(j, page, 'U2 (cible sous la référence)', geo, cols, vues)
      await viser(page, poseGeste.nd, poseGeste.x, poseGeste.y, poseGeste.zoom)
      await touche(page, 'Meta+z')
      // U3 — la référence MASQUÉE compte toujours (Q6)
      await page.evaluate((id) => window.__encre.layerHooks.onToggleVisible(id), haut)
      await frame(page, 4)
      const n3 = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const a3 = await dernierAplat(page)
      const info3 = a3 === null ? null : await page.evaluate(() => {
        const c = window.__encre.camera
        c.ecranVersNoeud(640, 430, c.node)
        const d = [c.ptX, c.ptY]
        c.ecranVersNoeud(640, 700, c.node)
        return { dedans: d, dehors: [c.ptX, c.ptY] }
      })
      const dedans3 = a3 !== null && pointDans(a3, ...versAplat(a3, ...info3.dedans))
      const dehors3 = a3 !== null && pointDans(a3, ...versAplat(a3, ...info3.dehors))
      j.cas('U3 · la référence MASQUÉE compte encore (Q6) : l’aplat est le disque, pas la vue entière',
        '+1 · dedans · pas dehors', `visible ${(await etat(page)).calques.find((l) => l.id === haut)?.visible} · +${(await nbObjets(page)) - n3} · dedans ${dedans3} · dehors ${dehors3}`,
        (await nbObjets(page)) - n3 === 1 && dedans3 && !dehors3)
      await touche(page, 'Meta+z')
      await page.evaluate((id) => window.__encre.layerHooks.onToggleVisible(id), haut)
      await frame(page, 4)
      // U4 — un pas d'annulation : défaire / refaire le calque de référence
      await page.evaluate((id) => window.__encre.layerHooks.onEncrage(id), haut)
      const sans = (await etat(page)).calques.some((l) => l.encrage)
      await touche(page, 'Meta+z')
      const rendu = (await etat(page)).calques.find((l) => l.id === haut)?.encrage
      await touche(page, 'Meta+Shift+z')
      const reote = (await etat(page)).calques.some((l) => l.encrage)
      await touche(page, 'Meta+z')
      const remis = (await etat(page)).calques.find((l) => l.id === haut)?.encrage
      j.cas('U4 · décocher puis ⌘Z / ⇧⌘Z / ⌘Z : le calque de référence suit l’historique (un pas)', 'ôté · rendu · ôté · rendu',
        `${!sans ? 'ôté' : 'resté'} · ${rendu ? 'rendu' : '—'} · ${!reote ? 'ôté' : 'resté'} · ${remis ? 'rendu' : '—'}`, !sans && rendu === true && !reote && remis === true)
      // CONTRE-PREUVE : sans calque de référence, le même dépôt sur « Couleurs »
      // (vide) n'a rien pour le borner — l'oracle de U2 (+1) DOIT tomber
      await page.evaluate((id) => window.__encre.layerHooks.onEncrage(id), haut)
      await frame(page, 3)
      const ncp = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      j.cas('U · l’oracle de U2 (« +1 aplat ») sans calque de référence (la cible vide : la zone fuit)', '+1', `+${(await nbObjets(page)) - ncp}`,
        (await nbObjets(page)) - ncp === 1, { contrePreuve: true })
      await touche(page, 'Meta+z') // le calque de référence rendu
      // U5 — persistance : rechargé, le calque de référence est relu
      await page.evaluate(() => window.__encre.flushEcritures?.())
      await page.waitForTimeout(300)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await cacherToast(page)
      await frame(page, 8)
      const e5 = await etat(page)
      j.cas('U5 · rechargé : le calque de référence est RELU du disque', `encrage sur ${haut}`, JSON.stringify(e5.calques),
        e5.calques.find((l) => l.id === haut)?.encrage === true && e5.calques.filter((l) => l.encrage).length === 1)
      // U5 bis — l'aller-retour `.encre` (export puis import) : le drapeau est ÉCRIT
      // et RELU (leçon n°80 — l'import relit les champs un par un)
      const b64 = await page.evaluate(async () => { await window.__encre.encreExporter(false); return window.__encre.encreOctets() })
      // le drapeau ÔTÉ de la page avant l'import : seul le FICHIER peut le rendre
      await page.evaluate(() => window.__encre.stack.setEncrage(null))
      const avantImport = (await etat(page)).calques.some((l) => l.encrage)
      await page.evaluate(async (b) => { await window.__encre.encreImporter(b) }, b64)
      await frame(page, 6)
      await page.waitForTimeout(300)
      const e5b = await etat(page)
      j.cas('U5 · l’aller-retour .encre (export puis import) rend le calque de référence', `encrage sur ${haut}`, JSON.stringify(e5b.calques),
        !avantImport && e5b.calques.find((l) => l.id === haut)?.encrage === true && e5b.calques.filter((l) => l.encrage).length === 1)
      // U5 ter — DEUX DRAPEAUX (garde T7, mineur 2) : un `.encre` abîmé ou hostile
      // qui en porte deux, puis un disque qui en porte deux — UN SEUL est gardé,
      // le premier, et la rangée n'a qu'un badge « Réf. »
      const badges = async () => {
        for (let i = 0; i < 3 && !(await ouvertCalques()); i++) {
          await page.click('#btn-calques')
          await page.waitForTimeout(150)
        }
        return page.evaluate(() => document.querySelectorAll('#calques [data-etat="encrage"]').length)
      }
      const double = encreDeuxReferences(b64)
      await page.evaluate(async (b) => { await window.__encre.encreImporter(b) }, double.b64)
      await frame(page, 6)
      await page.waitForTimeout(300)
      const e5t = await etat(page)
      const b5t = await badges()
      j.cas('U5 ter · un .encre à DEUX calques de référence : un seul est relu, le premier du fichier, et un seul badge « Réf. »',
        `fichier ${double.drapeaux} drapeaux · encrage sur ${double.premier} seul · 1 badge`, `fichier ${double.drapeaux} · ${JSON.stringify(e5t.calques)} · ${b5t} badge(s)`,
        double.drapeaux === 2 && e5t.calques.filter((l) => l.encrage).length === 1 && e5t.calques.find((l) => l.id === double.premier)?.encrage === true && b5t === 1)
      // le DISQUE : deux drapeaux écrits en contournant `setEncrage`, puis rechargé
      const warnsRef = []
      page.on('console', (m) => { if (/second calque de référence/.test(m.text())) warnsRef.push(m.text()) })
      const drapeauxDisque = () => page.evaluate(async () => {
        const db = await new Promise((r, e) => {
          const q = indexedDB.open(window.__encre.ecriture().base)
          q.onsuccess = () => r(q.result)
          q.onerror = () => e(q.error)
        })
        const layers = await new Promise((r, e) => {
          const q = db.transaction('meta').objectStore('meta').get('layers')
          q.onsuccess = () => r(q.result)
          q.onerror = () => e(q.error)
        })
        db.close()
        return Array.isArray(layers) ? layers.filter((l) => l.encrage === true).map((l) => l.id) : null
      })
      await page.evaluate(() => { for (const l of window.__encre.layers.layers()) l.encrage = true })
      await page.evaluate((id) => { window.__encre.layerHooks.onToggleVisible(id); window.__encre.layerHooks.onToggleVisible(id) }, bas)
      await page.evaluate(() => window.__encre.flushEcritures?.())
      await page.waitForTimeout(300)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await cacherToast(page)
      await frame(page, 8)
      const e5d = await etat(page)
      const b5d = await badges()
      const premierPile = e5d.calques[0]?.id
      j.cas('U5 ter · un DISQUE à deux calques de référence : rechargé, un seul reste, le premier de la pile, et un seul badge « Réf. »',
        `encrage sur ${premierPile} seul · 1 badge`, `${JSON.stringify(e5d.calques)} · ${b5d} badge(s)`,
        e5d.calques.filter((l) => l.encrage).length === 1 && e5d.calques[0]?.encrage === true && b5d === 1)
      // RÉPARÉ UNE FOIS : le chargement a réécrit les calques — au second
      // rechargement, plus d'avertissement, et un seul drapeau AU DISQUE
      const warns1 = warnsRef.length
      await page.evaluate(() => window.__encre.flushEcritures?.())
      await page.waitForTimeout(300)
      const disque1 = await drapeauxDisque()
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await cacherToast(page)
      await frame(page, 8)
      const e5r = await etat(page)
      const disque2 = await drapeauxDisque()
      j.cas('U5 ter · le disque RÉPARÉ une fois : au second rechargement, plus d’avertissement, un seul drapeau au disque (le premier de la pile)',
        `1 avertissement puis 0 · disque [${premierPile}] · encrage sur ${premierPile} seul`,
        `avertissements ${warns1} puis ${warnsRef.length - warns1} · disque ${JSON.stringify(disque1)} → ${JSON.stringify(disque2)} · ${JSON.stringify(e5r.calques)}`,
        warns1 === 1 && warnsRef.length === warns1 && JSON.stringify(disque2) === JSON.stringify([premierPile]) &&
          e5r.calques.filter((l) => l.encrage).length === 1 && e5r.calques[0]?.encrage === true)
      // l'état de la suite : « Encrage » est la référence, panneau refermé
      await page.evaluate(async (b) => { await window.__encre.encreImporter(b) }, b64)
      await frame(page, 6)
      await page.waitForTimeout(300)
      if (await ouvertCalques()) await page.click('#btn-calques').catch(() => {})
      await frame(page, 2)
      // U6 — CAS 3 (la cible AU-DESSUS de la référence) : l'aplat s'arrête au BORD,
      // et un message le dit, une fois
      await page.evaluate((id) => window.__encre.layerHooks.onActivate(id), haut)
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      const dessus = await page.evaluate(() => window.__encre.layers.activeId)
      await frame(page, 3)
      await choisirCouleur(page, FILL)
      await page.evaluate(() => { window.__cdToastsU = []; const t = document.getElementById('toast'); new MutationObserver(() => { if (t.classList.contains('visible')) window.__cdToastsU.push(t.textContent) }).observe(t, { attributes: true, childList: true, characterData: true, subtree: true }) })
      const pose6 = await page.evaluate(() => {
        const c = window.__encre.camera
        return { nd: c.node, x: c.x, y: c.y, zoom: c.zoom }
      })
      const vues6 = await vuesAvant(page, geo, cols, [1], pose6)
      const n6 = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const a6 = await dernierAplat(page)
      // l'aplat AU-DESSUS de la ligne s'arrête à son BORD : à ×1, la ligne garde
      // sa largeur — une frontière MÉDIANE posée par-dessus en couvrirait la moitié
      // intérieure (Σγ ≈ −50 %). Le bord, lui, laisse un liseré d'antialiasing (la
      // spec le dit : juste « au zoom du geste seulement ») — l'oracle strict de
      // T4 (papier 0, ±0,5 %) n'est PAS celui de ce cas : ±5 % d'encre, mesuré.
      await viser(page, vues6[0].pose.nd, vues6[0].pose.x, vues6[0].pose.y, vues6[0].pose.zoom)
      const c6 = comparer(vues6[0].av, await capture(page), vues6[0].vue, geo, cols, await vueDe(page, geo.nd))
      j.cas('U6 · cas 3, ×1 : la ligne de la référence garde sa largeur (l’aplat s’arrête au BORD, pas à la médiane) — encre à ±5 %, zone remplie',
        '|Δ encre| ≤ 5 % · remplie > 90 %', fmtC(c6), Math.abs(c6.ecart) <= 0.05 && c6.remplie > 0.9)
      // CONTRE-PREUVE : la frontière MÉDIANE rendue au cas 3 (sabotage) — la même
      // mesure DOIT tomber (la moitié intérieure de la ligne sous l'aplat)
      const sabMed = await page.evaluate(() => window.__encre.colorDropSabotage({ medianeDessus: true }))
      if (sabMed.medianeDessus === true) {
        await viser(page, pose6.nd, pose6.x, pose6.y, pose6.zoom)
        await touche(page, 'Meta+z')
        await deposer(page, cdp, 640, 430)
        await attendrePose(page)
        await page.evaluate(() => window.__encre.colorDropSabotage({}))
        await viser(page, vues6[0].pose.nd, vues6[0].pose.x, vues6[0].pose.y, vues6[0].pose.zoom)
        const c6s = comparer(vues6[0].av, await capture(page), vues6[0].vue, geo, cols, await vueDe(page, geo.nd))
        j.cas('U6 · contre-preuve : frontière MÉDIANE au cas 3 (sabotage) — l’oracle « encre à ±5 % »', '|Δ encre| ≤ 5 %', fmtC(c6s),
          Math.abs(c6s.ecart) <= 0.05 && c6s.remplie > 0.9, { contrePreuve: true })
        await touche(page, 'Meta+z')
        await viser(page, pose6.nd, pose6.x, pose6.y, pose6.zoom)
        await deposer(page, cdp, 640, 430)
        await attendrePose(page)
      } else j.nonJoue('contre-preuve de la médiane au cas 3', 'sabotage `medianeDessus` absent')
      await viser(page, pose6.nd, pose6.x, pose6.y, pose6.zoom)
      const t6 = await page.evaluate(() => window.__cdToastsU)
      j.cas('U6 · cas 3 : la cible AU-DESSUS de la référence — UN aplat sur elle, et le message « Placez le calque de couleur sous l’encrage… »',
        `+1 · calque ${dessus} · message`, `+${(await nbObjets(page)) - n6} · calque ${a6 === null ? '—' : await page.evaluate((i) => window.__encre.strokes[i].layerId, a6.id)} · ${JSON.stringify(t6)}`,
        (await nbObjets(page)) - n6 === 1 && a6 !== null && (await page.evaluate((i) => window.__encre.strokes[i].layerId, a6.id)) === dessus && t6.some((t) => /sous l’encrage/.test(t)))
      // U7 — la goutte sur une LIGNE de la référence : refusée, dite (la référence
      // n'est pas le calque qu'on remplit)
      const n7 = await nbObjets(page)
      const couleurLigne = await page.evaluate((i) => window.__encre.strokes[i].color, idC)
      await deposer(page, cdp, 640 + 150, 430)
      await attendrePose(page)
      const t7 = await page.evaluate(() => window.__cdToastsU)
      j.cas('U7 · la goutte sur une LIGNE du calque de référence : rien n’est posé ni recoloré, et c’est dit',
        `+0 · ligne ${ENCRE} · message`, `+${(await nbObjets(page)) - n7} · ligne ${await page.evaluate((i) => window.__encre.strokes[i].color, idC)} · ${JSON.stringify(t7.slice(-1))}`,
        (await nbObjets(page)) === n7 && couleurLigne === ENCRE && (await page.evaluate((i) => window.__encre.strokes[i].color, idC)) === ENCRE && t7.some((t) => /calque de référence/.test(t)))
      // U7 bis — LA SECONDE GOUTTE AU CAS 3 (la cible AU-DESSUS de la référence,
      // frontière au BORD, sans médiane) : l'aplat de la cible est RECOLORÉ
      await viser(page, pose6.nd, pose6.x, pose6.y, pose6.zoom)
      const a7b = await dernierAplat(page)
      const surDessus = a7b !== null && (await page.evaluate((i) => window.__encre.strokes[i].layerId, a7b.id)) === dessus
      await choisirCouleur(page, FILL2)
      const n7b = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const c7b = a7b === null ? null : await page.evaluate((i) => window.__encre.strokes[i].color, a7b.id)
      j.cas('U7 bis · cas 3 : la SECONDE goutte dans la même zone (cible au-dessus de la référence, frontière au bord) RECOLORE l’aplat, aucun objet de plus',
        `aplat sur ${dessus} · +0 · ${FILL2}`, `aplat ${a7b?.id ?? '—'} sur le calque du dessus ${surDessus} · +${(await nbObjets(page)) - n7b} · ${c7b} · ${(await sonde(page))?.bilan ?? '—'}`,
        surDessus && (await nbObjets(page)) === n7b && c7b === FILL2)
      await touche(page, 'Meta+z')
      // U8 — LA SECONDE GOUTTE (décision du 07/11) : sur « Couleurs », une goutte
      // dans la zone déjà remplie RECOLORE son aplat (les aplats de la cible sont au
      // lot comme CIBLES, jamais comme barrières) — aucun objet de plus
      await page.evaluate((id) => window.__encre.layerHooks.onActivate(id), bas)
      await frame(page, 3)
      await viser(page, poseGeste.nd, poseGeste.x, poseGeste.y, poseGeste.zoom)
      await choisirCouleur(page, FILL)
      const n8 = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const a8 = await dernierAplat(page)
      const calqueDe = (i) => page.evaluate((k) => window.__encre.strokes[k].layerId, i)
      j.cas('U8 · prémisse : une première goutte sur « Couleurs » pose UN aplat sur lui', `+1 · ${FILL} · calque ${bas}`,
        `+${(await nbObjets(page)) - n8} · ${a8 === null ? 'aucun' : `aplat ${a8.id} ${a8.color} calque ${await calqueDe(a8.id)}`}`,
        (await nbObjets(page)) - n8 === 1 && a8 !== null && a8.color === FILL && (await calqueDe(a8.id)) === bas)
      await choisirCouleur(page, FILL2)
      const n8b = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const couleur8 = a8 === null ? null : await page.evaluate((i) => window.__encre.strokes[i].color, a8.id)
      j.cas('U8 · la SECONDE goutte dans la même zone, avec un calque de référence : l’aplat de « Couleurs » est RECOLORÉ, aucun objet de plus',
        `+0 · aplat ${FILL2}`, `+${(await nbObjets(page)) - n8b} · aplat ${couleur8} · ${(await sonde(page))?.bilan ?? '—'}`,
        (await nbObjets(page)) === n8b && couleur8 === FILL2)
      // CONTRE-PREUVE : sans les aplats au lot (sabotage `sansAplats`), la cible
      // n'est plus reconnue — l'oracle « +0 recoloré » DOIT tomber
      await touche(page, 'Meta+z')
      const sabA = await page.evaluate(() => window.__encre.colorDropSabotage({ sansAplats: true }))
      if (sabA.sansAplats === true) {
        await choisirCouleur(page, FILL2)
        const n8c = await nbObjets(page)
        await deposer(page, cdp, 640, 430)
        await attendrePose(page)
        await page.evaluate(() => window.__encre.colorDropSabotage({}))
        const c8c = a8 === null ? null : await page.evaluate((i) => window.__encre.strokes[i].color, a8.id)
        j.cas('U8 · contre-preuve : la cible ignorée (sabotage `sansAplats`) — l’oracle « +0, recoloré »', `+0 · aplat ${FILL2}`,
          `+${(await nbObjets(page)) - n8c} · aplat ${c8c}`, (await nbObjets(page)) === n8c && c8c === FILL2, { contrePreuve: true })
        await touche(page, 'Meta+z')
      } else j.nonJoue('contre-preuve de la seconde goutte', 'sabotage `sansAplats` absent')
      // U8 bis — la zone CHANGÉE : une ligne de la référence coupe le disque ; la
      // goutte sur la moitié gauche pose un aplat NEUF (la sous-zone), l'ancien
      // garde sa couleur — le Worker juge, il ne recolore pas à l'aveugle
      await page.evaluate((id) => window.__encre.layerHooks.onActivate(id), haut)
      await frame(page, 3)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, segment(640, 250, 640, 610, 48), { type: 'mouse' })
      await frame(page, 4)
      const idCoupe = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      const coupeSurRef = (await calqueDe(idCoupe)) === haut
      await page.evaluate((id) => window.__encre.layerHooks.onActivate(id), bas)
      await frame(page, 3)
      await choisirCouleur(page, FILL2)
      const n8d = await nbObjets(page)
      await deposer(page, cdp, 560, 430)
      await attendrePose(page)
      const a8d = await dernierAplat(page)
      const c8d = a8 === null ? null : await page.evaluate((i) => window.__encre.strokes[i].color, a8.id)
      j.cas('U8 bis · une ligne de la référence coupe la zone : la goutte à gauche pose un aplat NEUF sur « Couleurs », l’ancien garde sa couleur',
        `coupe sur la référence · +1 · neuf ${FILL2} · ancien ${FILL}`,
        `coupe sur ${await calqueDe(idCoupe)} · +${(await nbObjets(page)) - n8d} · neuf ${a8d === null ? '—' : `${a8d.id} ${a8d.color}`} · ancien ${c8d}`,
        coupeSurRef && (await nbObjets(page)) - n8d === 1 && a8d !== null && a8 !== null && a8d.id !== a8.id && a8d.color === FILL2 && c8d === FILL &&
          (await calqueDe(a8d.id)) === bas)
      await touche(page, 'Meta+z') // l'aplat neuf
      await touche(page, 'Meta+z') // la ligne de coupe
      // U9 — DUPLIQUER le calque de référence : la copie ne l'est PAS (un seul par
      // document, décision du 07/11)
      const avant9 = await etat(page)
      await page.evaluate((id) => window.__encre.layerHooks.onDuplicate(id), haut)
      await frame(page, 3)
      const e9 = await etat(page)
      const copie = e9.calques.find((l) => !avant9.calques.some((m) => m.id === l.id))
      j.cas('U9 · dupliquer le calque de référence : la copie est un calque ordinaire, l’original reste la référence',
        `copie · encrage seulement sur ${haut}`, `copie ${copie?.id ?? '—'} · ${JSON.stringify(e9.calques)}`,
        copie !== undefined && copie.encrage === false && e9.calques.find((l) => l.id === haut)?.encrage === true && e9.calques.filter((l) => l.encrage).length === 1)
      await touche(page, 'Meta+z')
      // U10 — FUSIONNER VERS LE BAS la référence dans « Couleurs » : le fusionné
      // RESTE la référence ; ⌘Z rend le drapeau au calque du haut, ⇧⌘Z au fusionné
      const avant10 = await etat(page)
      await page.evaluate((id) => window.__encre.layerHooks.onMergeDown(id), haut)
      await frame(page, 4)
      const e10 = await etat(page)
      await touche(page, 'Meta+z')
      const e10u = await etat(page)
      await touche(page, 'Meta+Shift+z')
      const e10r = await etat(page)
      const seul = (e, id) => e.calques.find((l) => l.id === id)?.encrage === true && e.calques.filter((l) => l.encrage).length === 1
      j.cas('U10 · fusionner vers le bas le calque de référence : le fusionné EST la référence ; ⌘Z la rend au calque du haut, ⇧⌘Z au fusionné',
        `haut parti · réf. ${bas} · ⌘Z réf. ${haut} · ⇧⌘Z réf. ${bas}`,
        `${JSON.stringify(e10.calques)} · ⌘Z ${JSON.stringify(e10u.calques)} · ⇧⌘Z ${JSON.stringify(e10r.calques)}`,
        avant10.calques.some((l) => l.id === haut) && !e10.calques.some((l) => l.id === haut) && seul(e10, bas) && seul(e10u, haut) && seul(e10r, bas))
      // U11 — LA CIBLE HORS DU LOT (garde T7, mineur 1) : « Couleurs » porte assez
      // d'aplats pour dépasser `LOT_MAX_POINTS` s'ils comptaient au lot (130 ×
      // 20 000 sommets, dans un coin de la vue) ; la seconde goutte recolore quand
      // même — le lot ne lit que la référence, l'aplat visé part à part
      await touche(page, 'Meta+z') // la fusion défaite : « Encrage » redevient la référence
      await viser(page, poseGeste.nd, poseGeste.x, poseGeste.y, poseGeste.zoom)
      await page.evaluate((id) => window.__encre.layerHooks.onActivate(id), bas)
      await frame(page, 3)
      const lourds = await page.evaluate((calque) => {
        const n = 20000
        const anneaux = new Array(2 * n)
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2
          anneaux[2 * i] = -480 + 30 * Math.cos(a)
          anneaux[2 * i + 1] = -300 + 30 * Math.sin(a)
        }
        let ok = 0
        for (let k = 0; k < 130; k++) if (window.__encre.poserAplat({ anneaux, couleur: '#2a9d3a', calque, ici: true }).ok) ok++
        return { ok, points: ok * n }
      }, bas)
      await frame(page, 6)
      // l'aplat de la zone : le plus ancien aplat vivant de « Couleurs » (U8)
      const a11 = await page.evaluate((c) => {
        const S = window.__encre.strokes
        for (let i = 0; i < S.length; i++) if (S[i].forme === 'aplat' && !S[i].deleted && S[i].layerId === c) return { id: i, color: S[i].color }
        return null
      }, bas)
      await page.evaluate(() => { window.__cdToastsU = [] })
      await choisirCouleur(page, FILL2)
      const n11 = await nbObjets(page)
      await deposer(page, cdp, 640, 430)
      await attendrePose(page)
      const c11 = a11 === null ? null : await page.evaluate((i) => window.__encre.strokes[i].color, a11.id)
      const t11 = await page.evaluate(() => window.__cdToastsU)
      j.cas('U11 · « Couleurs » chargé d’aplats (au-delà de LOT_MAX_POINTS s’ils comptaient) : la seconde goutte RECOLORE, sans refus « trop dense »',
        `130 aplats · ≥ 2 500 001 sommets · +0 · ${FILL2} · pas de « Trop d’encre »`,
        `${lourds.ok} aplats · ${lourds.points} sommets · aplat ${a11?.id ?? '—'} (${a11?.color ?? '—'}) · +${(await nbObjets(page)) - n11} · ${c11} · toasts ${JSON.stringify(t11)}`,
        lourds.ok === 130 && lourds.points > 2_500_000 && a11 !== null && (await nbObjets(page)) === n11 && c11 === FILL2 && !t11.some((t) => /Trop d’encre/.test(t)))
      j.cas('U · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }
})
