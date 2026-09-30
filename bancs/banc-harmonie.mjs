/**
 * BANC DE L'HARMONIE DU TRAIT — la main de l'artiste, rejouée (constats A37 et
 * A38 de l'atelier ; RÈGLE N°1 : dessiner doit être un plaisir).
 *
 * Reda, mot pour mot : « la pointe fait des formes qui sont saccadées en fin de
 * tracé avec la pression, ce n'est pas harmonieux » (A37) ; « une pression et
 * une stabilisation harmonieuses, pas de saccade sur les arrondis » (A38).
 *
 * ═══ CE QU'IL REJOUE ═══
 *
 * Des gestes de MAIN au stylet, par CDP (`pointerType: 'pen'`, `force`), partis
 * en rafale à leur heure sans attendre leur accusé (leçon n°169) : la
 * cinématique de l'atelier (`bancs/atelier/poste.mjs`, RECOPIÉE — ce fichier
 * ouvre un Chrome à l'import) — vitesse en cloche, ralenti dans les courbes,
 * 240 Hz, 900 à 2 200 px/s — et une pression qui MONTE à la pose (0,1 → 0,62 en
 * 45 ms), tient, puis RETOMBE à 0 au lever (en 25 ms « rapide », en 120 ms
 * « lent »), le DERNIER événement à pression 0 comme un vrai stylet. « Glisse » :
 * trois événements de plus à pression 0 avant le relâché. Formes : droite, arc
 * de rayon 300, cercle de rayon 20, demi-tour de rayon 80, S, spirale, zigzag
 * doux. Brosses : les onze à fuseaux, le Stylo technique et le Marqueur (sans
 * pression : témoins), le Surligneur (pression SANS fuseau : la fin la plus
 * exposée, rien ne la pince).
 *
 * ═══ CE QU'IL MESURE — trait FINI et RUBAN VIF frame par frame (n°166) ═══
 *
 *  (A37-a) SAISIE : un échantillon à pression NULLE n'injecte pas de largeur (son
 *          3ᵉ canal rangé ne dépasse pas celui du précédent de plus de 5 %, la
 *          part d'une vitesse → taille d'usine) ; et sur une brosse NEUTRE — dont
 *          le canal est la pression — le canal ne remonte pas après le pic.
 *  (A37-b) RAYON : les rayons des sous-points — ceux dont la géométrie émet ses
 *          disques — ne remontent pas en fin de trait, sur le trait fini puis sur
 *          chaque frame du ruban vif (4 points par frame à 60 Hz d'écran, 2 à
 *          120 Hz, toutes les phases). Absolu sur une brosse neutre ; sur une
 *          brosse à vitesse → taille, au-delà de la référence sans injection
 *          (la main qui freine au lever élargit la Plume : c'est son réglage).
 *  (A37-c) AU PIXEL : le bord RÉEL de l'encre (lancer de rayon EXACT contre les
 *          triangles, pas de raster, tous les 0,25 px) — ni montée de la
 *          demi-largeur, ni CRAN (creux de plus de 0,1 px sous la corde de ±1 px)
 *          en fin de trait de plus que la même encre sans la pression du lever
 *          (`sansInjection`), trait fini et frames du ruban vif.
 *  (A37-d) PINCEAU DE MASQUE des Ajustements (le troisième geste qui peint à la
 *          pression) : le rayon de ses traits de masque ne remonte pas au lever
 *          — contre-preuve sur le témoin, où le même geste doit le montrer.
 *  (A38-1) CRANS hors de la zone de fin (départ, arrondis).
 *  (A38-3) CORDE DE DÉPART : premier segment de la ligne centrale, écart du geste
 *          à cette corde, encre posée EN ARRIÈRE du point de pose au-delà du
 *          disque (ou de l'embout plat) de pose.
 *          (A38-1 et A38-3 sur les gestes OUVERTS : un geste presque fermé repasse
 *          près de sa pose, et sa fin y serait lue comme du départ.)
 *  (A38-4) CADENCE : le même geste échantillonné à 60, 120, 240 Hz et à 240 Hz
 *          irrégulier doit donner la même forme à ε près (écart moyen du bord).
 *          En Node, entrée MODÉLISÉE (pression tenue au lever) : la question est
 *          celle du lissage, pas de la saisie. La coalescence irrégulière, elle,
 *          ne change pas le trait fini (tous les échantillons coalescés sont
 *          ingérés) : elle ne change que le découpage en frames du ruban vif,
 *          que (A37-b) balaie déjà.
 *  Les trois (A38-·) sont des ROUGES CONNUS (`dette: 'A38'`) : ils disent la
 *  propriété voulue et le chiffre de l'arbre, sans rendre le banc rouge d'un
 *  défaut déjà nommé (harnais, 4ᵉ état) — et ils CRIERONT le jour où la tranche
 *  A38 les soldera.
 *
 * ═══ LE TÉMOIN (`BANC_TEMOIN_URL`) ═══
 *
 * Les mêmes gestes sur un second serveur (la base) : les POSITIONS rangées
 * identiques AU BIT partout ; sur les brosses neutres (le canal d'une brosse à
 * vitesse → taille dépend de l'horodatage, qui n'est pas celui de l'autre
 * navigateur), le canal identique AU BIT hors des échantillons à pression nulle,
 * la pression précédente rangée à chacun d'eux, l'encre de l'arbre INCLUSE dans
 * celle du témoin et les pixels qui diffèrent au BOUT du trait seulement. Sans
 * témoin, ces cas sont déclarés NON JOUÉS (sortie 3).
 *
 *     ENCRE_URL=http://localhost:<arbre> BANC_TEMOIN_URL=http://localhost:<base> \
 *       npm run banc:harmonie
 *     BANC_QUERY='?seed=1&legacy=1' …    (défaut ?seed=1 ; ?seed=8000 = dense)
 *
 * ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance : sans lui le banc écrirait dans
 * l'IndexedDB du document de Reda. Le banc REFUSE de partir sans.
 */

import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { frame, jouer, ouvrir } from './harnais.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const URL_ARBRE = process.env.ENCRE_URL ?? 'http://localhost:5173'
const URL_TEMOIN = process.env.BANC_TEMOIN_URL ?? null
const SEMIS = process.env.BANC_QUERY ?? '?seed=1'
if (!/[?&]seed=[1-9]/.test(SEMIS)) throw new Error(`BANC_QUERY « ${SEMIS} » sans ?seed=N (N ≥ 1) : la persistance resterait branchée`)

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

const W = 1280
const H = 800
const HZ = 240
const P_POSE = 0.1
const P_PLATEAU = 0.62
const MONTEE_MS = 45
const DESCENTE_MS = { rapide: 25, lent: 120 }
/** Remontée tolérée des RAYONS de sous-points (px de dessin) : l'arrondi f32. */
const TOL_RAYON = 0.01
/** Montée tolérée de la demi-largeur MESURÉE en fin de trait au-delà de celle de
 * la référence sans injection (px) — cf. `sansInjection`. */
const TOL_PIXEL = 0.05
/** Un CRAN : le bord passe de plus de `SEUIL_CRAN` px sous sa corde de ±`L_CRAN`. */
const SEUIL_CRAN = 0.1
const L_CRAN = 1
const DS = 0.25
/** (A38-4) écart moyen du bord toléré entre deux cadences, px. */
const EPS_CADENCE = 0.25
/** (A38-3) la corde de départ ne doit pas dépasser le pas brut local ×1,5 (et 3 px) ; l'encre
 * en arrière du point de pose, pas plus de 0,25 px au-delà du disque (ou de l'embout) de pose. */
const CORDE_MIN = 3
const DEBORD_MAX = 0.25

/* ───────────────────── les brosses, lues dans tools.ts ───────────────────── */

function brosses() {
  const src = readFileSync(join(RACINE, 'src/tools.ts'), 'utf8')
  const debut = src.indexOf('const BRUSHES: Record<BrushKind, BrushDef> = {')
  if (debut < 0) throw new Error('tools.ts : table BRUSHES introuvable')
  const fin = src.indexOf('\n}\n', debut)
  const out = []
  for (const l of src.slice(debut, fin).split('\n')) {
    const m = /^\s+(\w+): (\{.*\}),?\s*$/.exec(l)
    if (m) out.push({ kind: m[1], ...Function(`return ${m[2]}`)() })
  }
  return out.filter((d) => d.taperStart > 0 || d.taperEnd > 0 || ['tech', 'marqueur', 'highlight'].includes(d.kind))
}
/**
 * La VITESSE → TAILLE d'usine de chaque brosse (`src/dynamics.ts`, table `USINE`).
 * Non nulle, elle MULTIPLIE le 3ᵉ canal rangé par un facteur de vitesse : ce canal
 * n'est plus la pression envoyée, et il peut bouger quand la main freine au lever
 * sans que la pression y soit pour rien.
 */
function vitesseUsine() {
  const src = readFileSync(join(RACINE, 'src/dynamics.ts'), 'utf8')
  const debut = src.indexOf('const USINE: Record<CleDyn, number> = {')
  if (debut < 0) throw new Error('dynamics.ts : table USINE introuvable')
  const fin = src.indexOf('\n}\n', debut)
  const out = {}
  for (const l of src.slice(debut, fin).split('\n')) {
    const m = /^\s+(\w+): (-?[\d.]+),?\s*$/.exec(l)
    if (m) out[m[1]] = Number(m[2])
  }
  return out
}
/** `makeBrush` au stylet, réglages d'usine (cf. `banc-ruban-vif`), puis
 * `tessOptionsFor` d'un trait rangé à son zoom de dessin — pour la partie Node. */
function optionsRangees(d) {
  return {
    size: d.def, thinning: d.defPressure ? d.thinning : 0, streamline: d.defStreamline,
    simulatePressure: false, taperStart: d.taperStart * d.def, taperEnd: d.taperEnd * d.def,
    taperTip: d.defTaperTip, tip: d.defTip, grain: d.defOpacity >= 1 ? d.defGrain : 0,
    minRadius: 0.35, detail: 1, radiusScale: 1, netCut: d.defOpacity >= 1,
  }
}

/* ─────────────────────────────── les gestes ─────────────────────────────── */

/** Chemins en px de VIEWPORT, finement échantillonnés (la cinématique les rééchantillonne). */
function chemin(forme) {
  const N = 720
  const out = []
  const arcDe = (cx, cy, R, a0, a1) => {
    for (let i = 0; i <= N; i++) { const a = a0 + ((a1 - a0) * i) / N; out.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]) }
  }
  const deg = Math.PI / 180
  if (forme === 'droite' || forme === 'glisse') {
    const y = forme === 'droite' ? 300 : 200
    for (let i = 0; i <= N; i++) out.push([420 + (320 * i) / N, y])
  } else if (forme === 'arc R300') arcDe(640, 760, 300, -115 * deg, -65 * deg)
  else if (forme === 'cercle R20') arcDe(520, 560, 20, 90 * deg, 420 * deg)
  else if (forme === 'demi-tour R80') arcDe(820, 540, 80, 180 * deg, 360 * deg)
  else if (forme === 'S') {
    const R = 60
    for (let i = 0; i <= N; i++) { const a = Math.PI * (i / N); out.push([400 + R - R * Math.cos(a), 420 - R * Math.sin(a)]) }
    for (let i = 1; i <= N; i++) { const a = Math.PI * (i / N); out.push([400 + 3 * R - R * Math.cos(a), 420 + R * Math.sin(a)]) }
  } else if (forme === 'spirale') {
    for (let i = 0; i <= 2 * N; i++) { const u = i / (2 * N); const a = u * 4 * Math.PI; const R = 20 + 90 * u; out.push([760 + R * Math.cos(a), 380 + R * Math.sin(a)]) }
  } else if (forme === 'zigzag doux') {
    for (let i = 0; i <= N; i++) { const u = i / N; out.push([380 + 520 * u, 660 + 30 * Math.sin(u * 6 * Math.PI)]) }
  } else throw new Error(`forme inconnue : ${forme}`)
  return out
}
/** Formes × vitesse (px/s) × lever — 900 à 2 200 px/s, la plage d'une main. */
const GESTES = [
  { forme: 'droite', vitesse: 2200, lever: 'rapide' },
  { forme: 'arc R300', vitesse: 1800, lever: 'lent' },
  { forme: 'cercle R20', vitesse: 900, lever: 'rapide' },
  { forme: 'demi-tour R80', vitesse: 1500, lever: 'lent' },
  { forme: 'S', vitesse: 1600, lever: 'rapide' },
  { forme: 'spirale', vitesse: 1400, lever: 'lent' },
  { forme: 'zigzag doux', vitesse: 2000, lever: 'rapide' },
  { forme: 'glisse', vitesse: 1500, lever: 'rapide', zeros: 3 },
]

/**
 * LA CINÉMATIQUE D'UNE MAIN — recopiée de `bancs/atelier/poste.mjs` (même
 * formule : cloche en espace, loi des deux tiers, vitesse moyenne `vitesse`),
 * aux instants `temps(duree)` au lieu d'un pas fixe : c'est ce qui permet de
 * rejouer le MÊME geste à 60, 120, 240 Hz et à cadence irrégulière (A38-4).
 */
function cinematique(pts, { vitesse, temps }) {
  const n = pts.length
  const L = new Float64Array(n)
  for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  const total = L[n - 1]
  const kappa = new Float64Array(n)
  for (let i = 1; i + 1 < n; i++) {
    const ax = pts[i][0] - pts[i - 1][0], ay = pts[i][1] - pts[i - 1][1]
    const bx = pts[i + 1][0] - pts[i][0], by = pts[i + 1][1] - pts[i][1]
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by)
    if (la < 1e-6 || lb < 1e-6) continue
    const ang = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb))))
    kappa[i] = ang / ((la + lb) / 2)
  }
  const kl = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0
    for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) { s += kappa[j]; c++ }
    kl[i] = s / c
  }
  const vrel = (i) => {
    const x = L[i] / total
    const cloche = 0.12 + 0.88 * Math.pow(Math.sin(Math.PI * x), 0.7)
    return cloche / Math.cbrt(1 + kl[i] * 40)
  }
  const T = new Float64Array(n)
  for (let i = 1; i < n; i++) T[i] = T[i - 1] + (L[i] - L[i - 1]) / ((vrel(i) + vrel(i - 1)) / 2)
  const duree = (total / vitesse) * 1000
  const k = duree / T[n - 1]
  const out = []
  let j = 1
  for (const t of temps(duree)) {
    const tr = t / k
    while (j < n - 1 && T[j] < tr) j++
    const u = T[j] > T[j - 1] ? (tr - T[j - 1]) / (T[j] - T[j - 1]) : 1
    out.push({ x: pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * u, y: pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * u, t })
  }
  out.push({ x: pts[n - 1][0], y: pts[n - 1][1], t: duree })
  return { ech: out, duree }
}
/** Instants à `hz`, réguliers — la boucle de `poste.mjs`. */
const reguliers = (hz) => (duree) => { const o = []; for (let t = 0; t < duree; t += 1000 / hz) o.push(t); return o }
/** Instants à `hz` avec une gigue déterministe de ±35 % du pas (la gigue d'un
 * pilote USB), toujours croissants. */
const irreguliers = (hz) => (duree) => {
  let g = 20260930
  const alea = () => ((g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const o = [0]
  for (let k = 1; k * (1000 / hz) < duree; k++) o.push(k * (1000 / hz) + (alea() - 0.5) * 0.7 * (1000 / hz))
  return o
}

/** Pression d'un stylet à l'instant `t` : montée, plateau, retombée à 0 au lever. Quantifiée au 1/4096. */
function pression(t, duree, lever) {
  const desc = DESCENTE_MS[lever]
  let p = P_PLATEAU
  if (t < MONTEE_MS) p = P_POSE + (P_PLATEAU - P_POSE) * Math.sin((Math.PI / 2) * (t / MONTEE_MS))
  const r = duree - t
  if (r < desc) p = Math.min(p, P_PLATEAU * Math.sin((Math.PI / 2) * Math.max(0, r / desc)))
  return Math.round(Math.max(0, p) * 4096) / 4096
}

/**
 * Le geste complet : échantillons `{x, y, p, t}`, et `iPic` — le DERNIER indice
 * où la pression envoyée atteint son maximum. À partir de lui elle ne fait que
 * retomber : c'est là que commence la zone de fin. (Pas au début de la retombée :
 * sur un geste court, elle commence pendant que la montée du posé court encore,
 * et la pression y MONTE — mesuré au premier jet du banc, 0,06 de « remontée »
 * qui était celle de la main.)
 */
function preparer(g, temps = reguliers(HZ)) {
  const { ech, duree } = cinematique(chemin(g.forme), { vitesse: g.vitesse, temps })
  const pts = ech.map((e) => ({ x: e.x, y: e.y, p: pression(e.t, duree, g.lever), t: e.t }))
  pts[pts.length - 1].p = 0
  for (let z = 1; z < (g.zeros ?? 1); z++) {
    const d = pts[pts.length - 1]
    pts.push({ x: d.x + 0.3, y: d.y, p: 0, t: d.t + 1000 / HZ })
  }
  let iPic = 0
  for (let i = 0; i < pts.length; i++) if (pts[i].p >= pts[iPic].p) iPic = i
  return { pts, iPic, duree }
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
/** Le geste par CDP : posé, mouvements partis À LEUR HEURE sans attendre leur accusé, relâché. */
async function tracer(cdp, pts) {
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', modifiers: 0 }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: pts[0].x, y: pts[0].y, force: pts[0].p })
  const t0 = performance.now()
  const envois = []
  for (let i = 1; i < pts.length; i++) {
    const attente = t0 + pts[i].t - performance.now()
    if (attente > 0.5) await dormir(attente)
    envois.push(cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: pts[i].x, y: pts[i].y, force: pts[i].p }))
  }
  await Promise.all(envois)
  const d = pts[pts.length - 1]
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: d.x, y: d.y, force: 0 })
}

/* ───────────────────────── le navigateur ───────────────────────── */

const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, sel)

/** Choisit une brosse par la VRAIE bibliothèque (motif de `banc-tap-effile`). */
async function choisirBrosse(page, titre) {
  for (let i = 0; i < 3 && !(await visible(page, '#brosses')); i++) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  if (!(await visible(page, '#brosses'))) throw new Error('la bibliothèque de brosses ne s’ouvre pas')
  await page.click(`#brosses .grille button[title="${titre}"]`)
  await page.waitForTimeout(80)
  await page.click('#btn-brosse')
  await page.waitForTimeout(120)
  await frame(page, 2)
  return page.evaluate(() => ({ tool: window.__encre.tools.tool, ouverte: document.getElementById('brosses').classList.contains('ouvert') }))
}
/** Recharge SUR LE SERVEUR DONNÉ — `pilote.recharger` lit l'URL figée à l'import
 * (le piège que décrit `harnais.ouvrir`), il ne sait pas recharger un témoin. */
async function recharger(page, base) {
  await page.goto(base + SEMIS, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  await frame(page, 2)
}
async function masque(page, pts) {
  const k = Math.min(pts.length, 12)
  const ech = []
  for (let i = 0; i < k; i++) { const p = pts[Math.round((i * (pts.length - 1)) / Math.max(1, k - 1))]; ech.push([Math.round(p.x), Math.round(p.y)]) }
  return page.evaluate((liste) => {
    for (const [x, y] of liste) {
      const el = document.elementFromPoint(x, y)
      if (el === null || el.tagName !== 'CANVAS') return `(${x}, ${y}) : ${el === null ? 'hors fenêtre' : el.tagName + (el.id ? '#' + el.id : '')}`
    }
    return null
  }, ech)
}
const nbTraits = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
/** Le dernier trait vivant : points RANGÉS, brosse rangée (celle du ruban vif),
 * options de `tessOptionsFor` reconstruites (motif de `banc-tap-effile`, la
 * prémisse Node ≡ navigateur dit si c'est fidèle) et `tessGeo`. */
const releve = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const vifs = E.strokes.filter((s) => !s.deleted)
    const s = vifs[vifs.length - 1]
    let mult = 1
    let detail = Math.min(Math.max(E.camera.zoom / s.drawZoom, 1), 1e6)
    if (s.thicknessLocked) {
      mult = s.drawZoom / E.camera.zoom
      if (!(mult >= 1e-9)) mult = 1e-9
      else if (mult > 1e9) mult = 1e9
      detail = 1
    }
    const opts = { ...s.brush, minRadius: 0.35, detail, radiusScale: mult, netCut: s.alpha >= 1 }
    const g = E.tessGeo(s.id)
    return { id: s.id, points: Array.from(s.points), brush: s.brush, opts, geo: g.pos }
  })

/** Empreinte FNV-1a du `main.ts` que le serveur SERT — pour savoir quel code on
 * a mesuré (leçon n°118 : une sortie décrit une version). */
const empreinteServie = (page) =>
  page.evaluate(async () => {
    const txt = await (await fetch('/src/main.ts')).text()
    let h = 0x811c9dc5
    for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
    return { fnv: h.toString(16), pressionDe: txt.includes('pressionDe('), taille: txt.length }
  })

/** Joue les huit gestes pour chaque brosse sur un serveur ; rend le corpus. */
async function corpusDe(j, base, BR, etiquette) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H, base })
  const corpus = []
  try {
    const e = await empreinteServie(page)
    j.note(`${etiquette} ${base}${SEMIS} — main.ts servi fnv ${e.fnv} (${e.taille} car.), lecteur de pression unique : ${e.pressionDe ? 'OUI' : 'non'}`)
    for (const d of BR) {
      await recharger(page, base)
      const ch = await choisirBrosse(page, d.title)
      if (ch.tool !== d.kind || ch.ouverte) {
        j.cas(`${etiquette} ${d.title} · prémisse : brosse choisie, bibliothèque refermée`, d.kind, `${ch.tool}, ouverte=${ch.ouverte}`, false)
        continue
      }
      for (const g of GESTES) {
        const { pts, iPic } = preparer(g)
        const gene = await masque(page, pts)
        if (gene !== null) throw new Error(`${d.title} / ${g.forme} : tracé masqué — ${gene}`)
        const avant = await nbTraits(page)
        await tracer(cdp, pts)
        await frame(page, 3)
        if ((await nbTraits(page)) !== avant + 1) {
          j.cas(`${etiquette} ${d.title} · ${g.forme} : prémisse, UN trait posé`, avant + 1, await nbTraits(page), false)
          continue
        }
        corpus.push({ kind: d.kind, titre: d.title, geste: g, envoye: pts, iPic, ...(await releve(page)) })
      }
    }
    corpus.etat = await etatSortie(page, cdp)
    corpus.masque = await masqueLever(page, cdp, base)
    corpus.erreurs = erreurs.slice()
  } finally {
    await fermer()
  }
  return corpus
}

/**
 * ÉTAT TRANSITOIRE (leçon n°49) — la pression TENUE ne doit pas survivre à son
 * geste. Un trait levé à pression quasi nulle, puis un geste ANNULÉ par Échap
 * après une pression nulle, puis un posé à pression NULLE : le premier point
 * rangé de ce dernier doit valoir 0,5 (le repli d'un stylet qui n'a encore rien
 * dit), jamais une pression d'un geste précédent. Au Pinceau (b) : sans vitesse
 * → taille d'usine, le canal rangé EST la pression (cf. `vitesseUsine`).
 */
async function etatSortie(page, cdp) {
  await choisirBrosse(page, 'Pinceau (b)')
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', modifiers: 0 }
  const envoyer = (type, x, y, force, o = {}) => cdp.send('Input.dispatchMouseEvent', { ...commun, type, x, y, force, ...o })
  // 1. un trait levé à 0,02 puis 0
  await envoyer('mousePressed', 420, 120, 0.6)
  for (let i = 1; i <= 20; i++) await envoyer('mouseMoved', 420 + 8 * i, 120, i < 19 ? 0.6 : i === 19 ? 0.02 : 0)
  await envoyer('mouseReleased', 580, 120, 0, { buttons: 0 })
  await frame(page, 2)
  // 2. un geste annulé par Échap, après une pression nulle
  await envoyer('mousePressed', 420, 150, 0.03)
  for (let i = 1; i <= 10; i++) await envoyer('mouseMoved', 420 + 8 * i, 150, i < 10 ? 0.03 : 0)
  await page.keyboard.press('Escape')
  await envoyer('mouseReleased', 500, 150, 0, { buttons: 0 })
  await frame(page, 2)
  // 3. un posé à pression NULLE, puis une vraie pression
  const avant = await nbTraits(page)
  await envoyer('mousePressed', 420, 180, 0)
  for (let i = 1; i <= 20; i++) await envoyer('mouseMoved', 420 + 8 * i, 180, 0.7)
  await envoyer('mouseReleased', 580, 180, 0, { buttons: 0 })
  await frame(page, 2)
  const apres = await nbTraits(page)
  const r = await releve(page)
  return { traits: apres - avant, premier: r.points[2], second: r.points[5] }
}

/**
 * LE PINCEAU DE MASQUE DES AJUSTEMENTS (Flou, sous-mode Peindre) — le TROISIÈME
 * geste qui peint à la pression. Son rayon suit la pression par paliers (un
 * `MasqueTrait` neuf à chaque palier franchi), et il n'accepte un point qu'au-delà
 * de 2 px du précédent : le geste est donc posé à pas de 6 px, pression qui monte,
 * tient, retombe à 0,03, puis un DERNIER événement à pression nulle 6 px plus
 * loin, comme un stylet qu'on lève. Rend les rayons des traits de masque NEUFS
 * (unités monde, dans l'ordre) — ils ne doivent pas remonter après le pic.
 */
async function masqueLever(page, cdp, base) {
  await recharger(page, base)
  const etat = await page.evaluate(() => {
    const E = window.__encre
    E.ajustOuvrir('blur')
    E.ajustSousMode('peindre')
    const s = E.ajust()
    return { actif: s.actif, voie: s.voie, sousMode: s.sousMode, avant: E.fxMasque().length }
  })
  const P = [0.2, 0.35, 0.5, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.03, 0]
  const pts = P.map((p, i) => ({ x: 420 + 6 * i, y: 460, p }))
  const gene = await masque(page, pts)
  if (!etat.actif || etat.voie !== 'R' || etat.sousMode !== 'peindre' || gene !== null) {
    await page.evaluate(() => window.__encre.ajustAnnuler())
    return { premisse: false, etat, gene, r: [] }
  }
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', modifiers: 0 }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: pts[0].x, y: pts[0].y, force: pts[0].p })
  for (let i = 1; i < pts.length; i++) {
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: pts[i].x, y: pts[i].y, force: pts[i].p })
  }
  const d = pts[pts.length - 1]
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: d.x, y: d.y, force: 0 })
  await frame(page, 2)
  const r = await page.evaluate((n) => window.__encre.fxMasque().slice(n).map((t) => t.r), etat.avant)
  await page.evaluate(() => window.__encre.ajustAnnuler())
  return { premisse: true, etat, gene, r }
}

/* ───────────────────── le tessellateur, dans Node ───────────────────── */

async function bâtir() {
  const tmp = mkdtempSync(join(tmpdir(), 'banc-harmonie-'))
  const esbuild = await import('esbuild')
  await esbuild.build({
    entryPoints: [join(RACINE, 'src/tessellate.ts')], bundle: true, format: 'esm', platform: 'node',
    outfile: join(tmp, 'tess.mjs'), logLevel: 'warning', absWorkingDir: RACINE,
    nodePaths: [join(RACINE, 'node_modules')],
  })
  return import(join(tmp, 'tess.mjs'))
}
function geo(T, pts, o, vif = false) {
  const g = T.tessellateStroke(pts, o, vif)
  return { pos: Float64Array.from(g.positions.subarray(0, g.vertexCount * 2)), idx: Uint32Array.from(g.indices.subarray(0, g.indexCount)) }
}
function memes(a, b) {
  if (a.length !== b.length) return false
  for (let k = 0; k < a.length; k++) if (!Object.is(a[k], b[k])) return false
  return true
}

/* ───────────────── lancer de rayon EXACT contre les triangles ───────────────── */

/** Grille des triangles (cellules de 4 px) : chaque requête ne teste que ses voisins. */
function grille(g) {
  const C = 4
  const cel = new Map()
  const nT = g.idx.length / 3
  for (let t = 0; t < nT; t++) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (let k = 0; k < 3; k++) {
      const v = g.idx[3 * t + k]
      const x = g.pos[2 * v], y = g.pos[2 * v + 1]
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
    }
    for (let cy = Math.floor(y0 / C); cy <= Math.floor(y1 / C); cy++) {
      for (let cx = Math.floor(x0 / C); cx <= Math.floor(x1 / C); cx++) {
        const k = cx + ',' + cy
        let l = cel.get(k)
        if (!l) cel.set(k, (l = []))
        l.push(t)
      }
    }
  }
  return { g, C, cel, vu: new Uint32Array(nT), tour: 0 }
}
/**
 * Étendue CONTIGUË de l'encre depuis (x, y) le long de (nx, ny), jusqu'à `max` :
 * intervalle paramétrique exact de la demi-droite dans chaque triangle voisin
 * (trois demi-plans), puis union depuis t = 0. `-1` si (x, y) n'est pas dans
 * l'encre.
 */
function etendue(G, x, y, nx, ny, max) {
  const { g, C, cel, vu } = G
  G.tour++
  const iv = []
  const xa = Math.min(x, x + nx * max), xb = Math.max(x, x + nx * max)
  const ya = Math.min(y, y + ny * max), yb = Math.max(y, y + ny * max)
  for (let cy = Math.floor(ya / C); cy <= Math.floor(yb / C); cy++) {
    for (let cx = Math.floor(xa / C); cx <= Math.floor(xb / C); cx++) {
      const l = cel.get(cx + ',' + cy)
      if (!l) continue
      for (const t of l) {
        if (vu[t] === G.tour) continue
        vu[t] = G.tour
        const a = g.idx[3 * t], b = g.idx[3 * t + 1], c = g.idx[3 * t + 2]
        const P = [[g.pos[2 * a], g.pos[2 * a + 1]], [g.pos[2 * b], g.pos[2 * b + 1]], [g.pos[2 * c], g.pos[2 * c + 1]]]
        const aire = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0])
        if (aire === 0) continue
        const sg = aire > 0 ? 1 : -1
        let lo = 0, hi = max
        for (let k = 0; k < 3 && lo <= hi; k++) {
          const e0 = P[k], e1 = P[(k + 1) % 3]
          const ex = e1[0] - e0[0], ey = e1[1] - e0[1]
          const al = sg * (ex * (y - e0[1]) - ey * (x - e0[0]))
          const be = sg * (ex * ny - ey * nx)
          if (be === 0) { if (al < 0) hi = -1 } else if (be > 0) lo = Math.max(lo, -al / be)
          else hi = Math.min(hi, -al / be)
        }
        if (lo <= hi) iv.push([lo, hi])
      }
    }
  }
  if (!iv.some(([lo, hi]) => lo <= 1e-9 && hi >= 0)) return -1
  let cur = 0
  for (let bouge = true; bouge;) {
    bouge = false
    for (const [lo, hi] of iv) if (lo <= cur + 1e-7 && hi > cur + 1e-9) { cur = hi; bouge = true }
  }
  return cur
}

/** Arcs cumulés d'une ligne centrale. */
function arcs(cl) {
  const a = [0]
  for (let i = 1; i < cl.x.length; i++) a.push(a[i - 1] + Math.hypot(cl.x[i] - cl.x[i - 1], cl.y[i] - cl.y[i - 1]))
  return a
}
/** Longueur du geste RANGÉ depuis l'indice `i0` (triplets). */
function arcBrut(p, i0, n = p.length / 3) {
  let L = 0
  for (let i = Math.max(1, i0 + 1); i < n; i++) L += Math.hypot(p[3 * i] - p[3 * i - 3], p[3 * i + 1] - p[3 * i - 2])
  return L
}
/** Remontée maximale d'une suite : max_j (v_j − min_{i≤j} v_i). */
function remontee(v) {
  let mn = Infinity, max = 0
  for (const x of v) { if (x < mn) mn = x; if (x - mn > max) max = x - mn }
  return max
}
/**
 * LA ZONE DE FIN : les sous-points dont l'arc tombe dans la longueur que la main
 * a parcourue pendant la retombée de pression, à partir du PIC de rayon cherché
 * dans la première moitié de cette zone — un geste plus court que sa retombée
 * n'y fait pas entrer la montée du départ, et une queue de poisson plus haute que
 * le plateau ne devient pas le pic (elle se masquerait elle-même).
 */
function zoneFin(cl, longueurDescente) {
  const a = arcs(cl)
  const n = a.length
  const zDeb = a[n - 1] - longueurDescente
  const zMil = (Math.max(zDeb, 0) + a[n - 1]) / 2
  let i0 = -1
  for (let i = 0; i < n; i++) if (a[i] >= zDeb && a[i] <= zMil && (i0 < 0 || cl.r[i] > cl.r[i0])) i0 = i
  return { i0: i0 < 0 ? n - 1 : i0, a, zDeb }
}
/**
 * LE BORD le long de la ligne centrale : à chaque abscisse (pas `DS`), l'étendue
 * de l'encre des deux côtés, par lancer de rayon exact. `depuis` : n'échantillonne
 * qu'au-delà de cet arc (la zone de fin des frames du ruban vif).
 */
function bord(G, cl, depuis = -Infinity) {
  let rmax = 0
  for (const r of cl.r) if (r > rmax) rmax = r
  const out = { s: [], g: [], d: [] }
  let s0 = 0
  for (let i = 0; i + 1 < cl.x.length; i++) {
    const ax = cl.x[i], ay = cl.y[i], bx = cl.x[i + 1], by = cl.y[i + 1]
    const L = Math.hypot(bx - ax, by - ay)
    if (L < 1e-6) continue
    const ux = (bx - ax) / L, uy = (by - ay) / L
    for (let t = Math.ceil(s0 / DS) * DS - s0; t < L; t += DS) {
      if (s0 + t < depuis) continue
      const x = ax + ux * t, y = ay + uy * t
      out.s.push(s0 + t)
      out.g.push(etendue(G, x, y, -uy, ux, rmax * 3 + 2))
      out.d.push(etendue(G, x, y, uy, -ux, rmax * 3 + 2))
    }
    s0 += L
  }
  return out
}
/** CRANS d'un bord : suites de creux de plus de `SEUIL_CRAN` sous la corde de ±`L_CRAN`, sur
 * les échantillons d'arc ≥ `a` et < `b`. Rend `{ nb, max }`. */
function crans(B, a = -Infinity, b = Infinity) {
  const k = Math.round(L_CRAN / DS)
  let nb = 0, max = 0
  for (const v of [B.g, B.d]) {
    let dans = false
    for (let i = k; i + k < v.length; i++) {
      if (B.s[i] < a || B.s[i] >= b || v[i - k] < 0 || v[i] < 0 || v[i + k] < 0 ||
        Math.abs(B.s[i + k] - B.s[i - k] - 2 * L_CRAN) > 1e-6) { dans = false; continue }
      const dd = (v[i - k] + v[i + k]) / 2 - v[i]
      if (dd > max) max = dd
      if (dd > SEUIL_CRAN) { if (!dans) nb++; dans = true } else dans = false
    }
  }
  return { nb, max }
}
/** Raster binaire (centres de cellule) — pour l'inclusion au témoin et la cadence. */
function raster(g, x0, y0, Wc, Hc, h) {
  const m = new Uint8Array(Wc * Hc)
  for (let t = 0; t < g.idx.length; t += 3) {
    const ax = g.pos[2 * g.idx[t]], ay = g.pos[2 * g.idx[t] + 1]
    const bx = g.pos[2 * g.idx[t + 1]], by = g.pos[2 * g.idx[t + 1] + 1]
    const cx = g.pos[2 * g.idx[t + 2]], cy = g.pos[2 * g.idx[t + 2] + 1]
    const a2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (a2 === 0) continue
    const sg = a2 > 0 ? 1 : -1
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / h - 0.5))
    const i1 = Math.min(Wc - 1, Math.floor((Math.max(ax, bx, cx) - x0) / h - 0.5))
    const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - y0) / h - 0.5))
    const j1 = Math.min(Hc - 1, Math.floor((Math.max(ay, by, cy) - y0) / h - 0.5))
    for (let jj = j0; jj <= j1; jj++) {
      const py = y0 + (jj + 0.5) * h
      for (let ii = i0; ii <= i1; ii++) {
        const px = x0 + (ii + 0.5) * h
        if (sg * ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) >= 0 &&
          sg * ((cx - bx) * (py - by) - (cy - by) * (px - bx)) >= 0 &&
          sg * ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) >= 0) m[jj * Wc + ii] = 1
      }
    }
  }
  return m
}
function boite(...gs) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const g of gs) for (let i = 0; i < g.pos.length; i += 2) {
    if (g.pos[i] < x0) x0 = g.pos[i]; if (g.pos[i] > x1) x1 = g.pos[i]
    if (g.pos[i + 1] < y0) y0 = g.pos[i + 1]; if (g.pos[i + 1] > y1) y1 = g.pos[i + 1]
  }
  return { x0: x0 - 2, y0: y0 - 2, x1: x1 + 2, y1: y1 + 2 }
}

/* ─────────────────────── les mesures d'un trait ─────────────────────── */

/**
 * Tout ce qui se mesure sur UN trait rangé : saisie, trait fini (rayons, pixel,
 * crans), ruban vif frame par frame, corde de départ.
 */
/**
 * LA RÉFÉRENCE SANS INJECTION : les mêmes points, où le canal d'un échantillon
 * à pression NULLE est borné par celui de l'échantillon précédent (× `marge`,
 * cf. `margeDe`) — « une pression nulle n'élargit pas ». Elle ne diffère du trait QUE là : ce que le
 * bord de la zone de fin a de plus qu'elle (crans, montée de la demi-largeur) est
 * donc imputable à la pression du lever, et le reste — facettes des disques,
 * virages serrés, coude de la corde de départ (A38), vitesse → taille d'une
 * brosse qui en a une — s'annule entre les deux.
 *
 * ⚠️ POURQUOI UNE DIFFÉRENCE ET PAS UN SEUIL ABSOLU : mesuré au premier jet, la
 * demi-largeur aux sous-points est l'ENVELOPPE des disques voisins (8,65 px pour
 * un rayon de 8,24 : le disque précédent déborde), et ses facettes font du bruit
 * jusqu'à la flèche du polygone (0,38 px pour un rayon de 11) ; une tolérance de
 * cette taille avalait la queue de poisson d'un embout PLAT, qui ne monte que de
 * 0,33 px au dernier sous-point (le quad y est prolongé, pas le disque).
 */
function sansInjection(pts, zeros, marge) {
  const r = pts.slice()
  for (let i = 1; i < r.length / 3; i++) if (zeros[i] && r[3 * i + 2] > r[3 * i - 1] * marge) r[3 * i + 2] = r[3 * i - 1] * marge
  return r
}
/**
 * La MARGE de la référence : ×1 sur une brosse neutre (le canal y est la
 * pression, un échantillon nul doit valoir exactement le précédent) ; ×1,05 sur
 * une brosse à vitesse → taille, la tolérance d'A37-a — son canal porte aussi le
 * facteur de vitesse du DERNIER échantillon, qui bouge avec l'horodatage : mesuré
 * en dense (`?seed=8000`, machine chargée), le Fusain dépassait la référence
 * stricte de 0,08 px pour cette seule raison.
 */
const margeDe = (neutre) => (neutre ? 1 : 1.05)
/**
 * LE DÉPASSEMENT VERS L'AVANT, au-delà du dernier sous-point : pour chaque
 * décalage latéral `y` (pas `DS`), l'étendue de l'encre le long de la tangente de
 * fin. C'est là que se loge la queue de poisson d'un embout PLAT : le dernier quad
 * y est prolongé d'un rayon, et une LANGUETTE rectangulaire sort du bout rond que
 * dessinait un disque plus ancien — mesuré au Fusain « glisse », 4 px de languette
 * pendant que la demi-largeur le long de la ligne centrale, dominée par ce disque,
 * ne montait pas d'un centième. `-1` : pas d'encre à ce décalage.
 */
function devant(G, cl, rmax) {
  const n = cl.x.length
  let k = n - 2
  while (k > 0 && Math.hypot(cl.x[n - 1] - cl.x[k], cl.y[n - 1] - cl.y[k]) < 0.5) k--
  const L = k >= 0 ? Math.hypot(cl.x[n - 1] - cl.x[k], cl.y[n - 1] - cl.y[k]) : 0
  if (L < 1e-6) return []
  const ux = (cl.x[n - 1] - cl.x[k]) / L, uy = (cl.y[n - 1] - cl.y[k]) / L
  const out = []
  for (let y = -(rmax + 1); y <= rmax + 1; y += DS) out.push(etendue(G, cl.x[n - 1] - uy * y, cl.y[n - 1] + ux * y, ux, uy, 3 * rmax + 2))
  return out
}
/**
 * La ZONE DE FIN d'un préfixe (trait fini ou frame du ruban vif) : ses crans, la
 * MONTÉE de sa demi-largeur échantillonnée tous les `DS` px (lancer de rayon
 * exact, deux côtés), son DÉPASSEMENT vers l'avant, et ce qu'ils ont de plus que
 * la référence sans injection (la ligne centrale est la même des deux côtés : la
 * référence ne change que des rayons).
 */
function finDe(T, pts, o, iPic, zeros, vif, marge) {
  const un = (p) => {
    const cl = T.centerlineFor(p, o)
    const z = zoneFin(cl, arcBrut(p, iPic))
    const debut = z.a[z.i0]
    const G = grille(geo(T, p, o, vif))
    const B = bord(G, cl, debut - 2 * L_CRAN)
    const c = crans(B, debut)
    const w = []
    for (let i = 0; i < B.s.length; i++) if (B.s[i] >= debut && B.g[i] >= 0 && B.d[i] >= 0) w.push((B.g[i] + B.d[i]) / 2)
    return { crans: c.nb, max: c.max, montee: remontee(w), G, cl }
  }
  const a = un(pts)
  const r = un(sansInjection(pts, zeros, marge))
  // la MÊME grille latérale des deux côtés : le rayon max des deux lignes
  let R = 0
  for (const v of [...a.cl.r, ...r.cl.r]) if (v > R) R = v
  const da = devant(a.G, a.cl, R), dr = devant(r.G, r.cl, R)
  let depasse = 0
  for (let i = 0; i < da.length; i++) {
    if (da[i] < 0) continue
    const d = da[i] - Math.max(0, dr[i] ?? -1)
    if (d > depasse) depasse = d
  }
  // Le creux, en PROFONDEUR et pas en nombre : une queue de poisson sur un virage
  // approfondit un cran qui existait déjà (Feutre, cercle R20 : 0,20 → 0,52 px,
  // trois crans des deux côtés) — un décompte ne le verrait pas.
  return {
    crans: a.crans, max: a.max, creuxPression: Math.max(0, a.max - r.max),
    pixel: Math.max(a.montee - r.montee, depasse), monteeRef: r.montee,
  }
}

function mesurer(T, c, neutre) {
  const pts = Float32Array.from(c.points)
  const N = pts.length / 3
  const o = c.opts
  const m = {}
  // (A37-a) saisie. Brosse NEUTRE (canal = pression) : le canal ne remonte pas
  // après le pic. TOUTES : un échantillon à pression nulle n'injecte pas de
  // largeur — rapport à l'échantillon précédent (la vitesse → taille d'une brosse
  // qui en a une le fait bouger de quelques %, la queue de poisson de ×10 et plus).
  const canal = []
  for (let i = c.iPic; i < N; i++) canal.push(pts[3 * i + 2])
  m.saisie = neutre ? remontee(canal) : 0
  m.zeroRapport = 0
  for (let i = 1; i < N; i++) {
    if (c.envoye[i].p !== 0) continue
    const q = pts[3 * i + 2] / pts[3 * i - 1]
    if (q > m.zeroRapport) m.zeroRapport = q
  }
  // (A37-b/c) trait fini
  const zeros = c.envoye.map((e) => e.p === 0)
  /**
   * La REMONTÉE du rayon en fin de trait. Brosse NEUTRE : absolue — rien d'autre
   * que la pression n'y bouge le rayon. Brosse à vitesse → taille : ce qu'elle a
   * de PLUS que la référence sans injection (même attribution qu'au pixel) — la
   * main qui freine au lever élargit la Plume d'encrage (−0,2) de quelques
   * centièmes de px, c'est son réglage, pas la pression (mesuré : 0,01 px sur
   * une frame de spirale). L'absolue est rapportée à côté.
   */
  const remonteeFin = (p, oo) => {
    const clx = T.centerlineFor(p, oo)
    const zx = zoneFin(clx, arcBrut(p, c.iPic))
    return remontee(Array.from(clx.r).slice(zx.i0))
  }
  const rayonDe = (p, oo) => {
    const a = remonteeFin(p, oo)
    return { absolue: a, pression: neutre ? a : Math.max(0, a - remonteeFin(sansInjection(p, zeros, margeDe(neutre)), oo)) }
  }
  const cl = T.centerlineFor(pts, o)
  const g = geo(T, pts, o)
  const G = grille(g)
  const z = zoneFin(cl, arcBrut(pts, c.iPic))
  const rf = rayonDe(pts, o)
  m.rayon = rf.pression
  m.rayonAbsolu = rf.absolue
  const ff = finDe(T, pts, o, c.iPic, zeros, false, margeDe(neutre))
  m.pixel = ff.pixel
  m.monteeRef = ff.monteeRef
  m.cransFin = ff.crans
  m.cransFinMax = ff.max
  m.creuxPression = ff.creuxPression
  const ch = crans(bord(G, cl), -Infinity, z.a[z.i0])
  m.cransHors = ch.nb
  m.cransHorsMax = ch.max
  m.arc = z.a[z.a.length - 1]
  // Un geste PRESQUE FERMÉ (bouts à moins de trois tailles : le cercle R20) repasse
  // près de sa pose — l'encre de sa FIN y serait comptée comme crans ou débord du
  // DÉPART (mesuré au premier jet : la queue de poisson du Stylo lue en « 7,1 px
  // d'encre en arrière de la pose »). Il sort donc des mesures A38 de départ.
  m.presqueFerme = Math.hypot(pts[3 * (N - 1)] - pts[0], pts[3 * (N - 1) + 1] - pts[1]) < 3 * o.size
  // Ruban VIF : chaque frame dont le préfixe dépasse le pic, 60 et 120 Hz d'écran
  const ov = c.brush
  m.vifRayon = 0
  m.vifRayonAbsolu = 0
  m.vifCreuxPression = 0
  m.vifPixel = 0
  m.vifFrames = 0
  m.vifSautees = 0
  for (const k of [4, 2]) {
    for (let phase = 0; phase < k; phase++) {
      for (let f = 0; ; f++) {
        const nv = Math.min(N, 1 + phase + k * f)
        if (nv - 1 > c.iPic && nv >= 2) {
          const pre = pts.subarray(0, nv * 3)
          // la ligne centrale de `centerlineFor` est celle du trait FINI : elle ne
          // décrit la frame que si l'échantillon du plateau (A28) n'y est pas
          if (!memes(geo(T, pre, ov, true).pos, geo(T, pre, ov, false).pos)) m.vifSautees++
          else {
            m.vifFrames++
            const rv = rayonDe(pre, ov)
            if (rv.pression > m.vifRayon) m.vifRayon = rv.pression
            if (rv.absolue > m.vifRayonAbsolu) m.vifRayonAbsolu = rv.absolue
            if (k === 4) {
              const fv = finDe(T, pre, ov, c.iPic, zeros, true, margeDe(neutre))
              if (fv.creuxPression > m.vifCreuxPression) m.vifCreuxPression = fv.creuxPression
              if (fv.pixel > m.vifPixel) m.vifPixel = fv.pixel
            }
          }
        }
        if (nv === N) break
      }
    }
  }
  // (A38-3) corde de départ
  const prof = T.bakeRadius(pts, o)
  m.corde = Math.hypot(prof[3] - prof[0], prof[4] - prof[1])
  let pas = 0
  for (let i = 1; i < Math.min(N, 6); i++) pas = Math.max(pas, Math.hypot(pts[3 * i] - pts[3 * i - 3], pts[3 * i + 1] - pts[3 * i - 2]))
  m.pasBrut = pas
  let ecart = 0, s = 0
  const vx = prof[3] - prof[0], vy = prof[4] - prof[1], L2 = vx * vx + vy * vy
  for (let i = 1; i < N && s <= m.corde * 1.5; i++) {
    s += Math.hypot(pts[3 * i] - pts[3 * i - 3], pts[3 * i + 1] - pts[3 * i - 2])
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((pts[3 * i] - prof[0]) * vx + (pts[3 * i + 1] - prof[1]) * vy) / L2)) : 0
    if (t < 1) ecart = Math.max(ecart, Math.hypot(pts[3 * i] - prof[0] - vx * t, pts[3 * i + 1] - prof[1] - vy * t))
  }
  m.ecartCorde = ecart
  // encre en ARRIÈRE du point de pose, au-delà du disque (ou de l'embout plat) de pose
  let u = null
  for (let i = 1; i < N; i++) {
    const L = Math.hypot(pts[3 * i] - pts[0], pts[3 * i + 1] - pts[1])
    if (L >= 3) { u = [(pts[3 * i] - pts[0]) / L, (pts[3 * i + 1] - pts[1]) / L]; break }
  }
  let deb = 0
  if (u) for (let i = 0; i < g.pos.length; i += 2) {
    if (Math.hypot(g.pos[i] - pts[0], g.pos[i + 1] - pts[1]) > 1.5 * o.size) continue
    deb = Math.max(deb, -((g.pos[i] - pts[0]) * u[0] + (g.pos[i + 1] - pts[1]) * u[1]))
  }
  m.debord = Math.max(0, deb - cl.r[0])
  return m
}

/** (A38-4) écart moyen du bord entre deux géométries : aire de la différence symétrique / 2L. */
function ecartMoyen(a, b, L, h = 0.25) {
  const bb = boite(a, b)
  const Wc = Math.ceil((bb.x1 - bb.x0) / h), Hc = Math.ceil((bb.y1 - bb.y0) / h)
  const ra = raster(a, bb.x0, bb.y0, Wc, Hc, h), rb = raster(b, bb.x0, bb.y0, Wc, Hc, h)
  let x = 0
  for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) x++
  return (x * h * h) / (2 * L)
}
/** Un geste synthétique, ingéré comme par l'app (pression nulle d'un stylet TENUE), rangé. */
function rangeSynthetique(g, temps) {
  const { pts } = preparer(g, temps)
  let tenue = 0.5
  const out = new Float32Array(pts.length * 3)
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].p !== 0) tenue = pts[i].p
    out[3 * i] = pts[i].x - pts[0].x
    out[3 * i + 1] = pts[i].y - pts[0].y
    out[3 * i + 2] = tenue
  }
  return out
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

const f2 = (v) => (v < 0 ? '—' : v.toFixed(2))

await jouer('HARMONIE DU TRAIT — fin de trait à la pression (A37), départ et arrondis (A38)', async (j) => {
  const T = await bâtir()
  const BR = brosses()
  j.note(`brosses : ${BR.map((d) => d.title).join(', ')} — ${GESTES.length} gestes chacune`)
  const corpus = await corpusDe(j, URL_ARBRE, BR, 'ARBRE')

  /* ── prémisses ── */
  let fideles = 0
  const infideles = []
  for (const c of corpus) {
    const n = geo(T, Float32Array.from(c.points), c.opts)
    if (memes(Array.from(n.pos, Math.fround), c.geo)) fideles++
    else infideles.push(`${c.titre}/${c.geste.forme}`)
  }
  j.cas('prémisse : Node reproduit tessGeo du navigateur AU BIT, trait par trait', `${corpus.length}/${BR.length * GESTES.length}`,
    `${fideles}/${corpus.length}${infideles.length ? ' — ' + infideles.slice(0, 4).join(', ') : ''}`,
    fideles === corpus.length && corpus.length === BR.length * GESTES.length)
  const comptes = corpus.filter((c) => c.points.length / 3 !== c.envoye.length)
  j.cas('prémisse : chaque échantillon envoyé est RANGÉ (un point par événement, coalescés compris)', '0 écart',
    comptes.length ? comptes.slice(0, 3).map((c) => `${c.titre}/${c.geste.forme} ${c.points.length / 3}≠${c.envoye.length}`).join(', ') : '0 écart',
    comptes.length === 0)
  const VU = vitesseUsine()
  const neutres = corpus.filter((c) => VU[c.kind] === 0)
  const plateau = neutres.filter((c) => {
    const i = Math.floor(c.envoye.length / 2)
    return c.points[3 * i + 2] !== Math.fround(c.envoye[i].p)
  })
  j.cas('prémisse : la FORCE de CDP arrive au 3ᵉ canal (point du milieu = pression envoyée, en f32 — brosses sans vitesse → taille d’usine)',
    `0 écart sur ${neutres.length}`, plateau.length ? plateau.slice(0, 3).map((c) => `${c.titre}/${c.geste.forme}`).join(', ') : `0 écart sur ${neutres.length}`,
    plateau.length === 0 && neutres.length > 0)
  j.note(`vitesse → taille d’usine NON nulle (canal rangé modulé par la vitesse) : ${BR.filter((d) => VU[d.kind] !== 0).map((d) => `${d.title} ${VU[d.kind]}`).join(', ')}`)

  /* ── les mesures, brosse par brosse ── */
  const M = corpus.map((c) => ({ c, m: mesurer(T, c, VU[c.kind] === 0) }))
  const parBrosse = (kind) => M.filter((x) => x.c.kind === kind)
  const max = (xs, k) => xs.reduce((a, x) => Math.max(a, x.m[k]), 0)
  const pire = (xs, k) => { const x = xs.reduce((a, x) => (a === null || x.m[k] > a.m[k] ? x : a), null); return x ? `${f2(x.m[k])} (${x.c.geste.forme})` : '—' }
  for (const d of BR) {
    const xs = parBrosse(d.kind)
    if (xs.length === 0) continue
    if (VU[d.kind] === 0) {
      j.cas(`${d.title} · A37-a saisie : le canal rangé ne remonte pas après le pic de pression`, 'remontée 0',
        pire(xs, 'saisie'), max(xs, 'saisie') === 0)
    }
    j.cas(`${d.title} · A37-a saisie : un échantillon à pression NULLE n’injecte pas de largeur (canal ≤ 1,05 × le précédent)`, '≤ 1,05',
      pire(xs, 'zeroRapport'), max(xs, 'zeroRapport') <= 1.05)
    const quoi = VU[d.kind] === 0 ? 'le RAYON ne remonte pas en fin de trait' : 'le RAYON ne remonte pas en fin de trait plus que sans la pression du lever'
    j.cas(`${d.title} · A37-b trait fini : ${quoi}`, `≤ ${TOL_RAYON} px`,
      `${pire(xs, 'rayon')}${VU[d.kind] === 0 ? '' : ` (absolue, vitesse → taille comprise : ${pire(xs, 'rayonAbsolu')})`}`, max(xs, 'rayon') <= TOL_RAYON)
    j.cas(`${d.title} · A37-b ruban vif, frame par frame (60 et 120 Hz d'écran) : ${quoi}`, `≤ ${TOL_RAYON} px`,
      `${pire(xs, 'vifRayon')}${VU[d.kind] === 0 ? '' : ` (absolue : ${pire(xs, 'vifRayonAbsolu')})`} sur ${xs.reduce((a, x) => a + x.m.vifFrames, 0)} frames ` +
      `(${xs.reduce((a, x) => a + x.m.vifSautees, 0)} à plateau A28, non mesurées)`,
      max(xs, 'vifRayon') <= TOL_RAYON)
    j.cas(`${d.title} · A37-c au pixel : la demi-largeur de l'encre ne monte pas en fin de trait plus que sans la pression du lever — trait fini ; ruban vif à 60 Hz`,
      `≤ ${TOL_PIXEL} px · ≤ ${TOL_PIXEL} px`, `${pire(xs, 'pixel')} · ${pire(xs, 'vifPixel')} (montée propre aux facettes et virages : ${pire(xs, 'monteeRef')})`,
      max(xs, 'pixel') <= TOL_PIXEL && max(xs, 'vifPixel') <= TOL_PIXEL)
    j.cas(`${d.title} · A37-c aucun CREUX de fin plus profond que sans la pression du lever — trait fini ; ruban vif à 60 Hz`,
      `≤ ${TOL_PIXEL} px · ≤ ${TOL_PIXEL} px`,
      `${pire(xs, 'creuxPression')} · ${pire(xs, 'vifCreuxPression')} (crans de fin au total : ${xs.reduce((a, x) => a + x.m.cransFin, 0)}, creux max ${pire(xs, 'cransFinMax')})`,
      max(xs, 'creuxPression') <= TOL_PIXEL && max(xs, 'vifCreuxPression') <= TOL_PIXEL)
    const xo = xs.filter((x) => !x.m.presqueFerme)
    const arcTot = xo.reduce((a, x) => a + x.m.arc, 0)
    j.note(`${d.title} · A38-1 crans hors de la zone de fin : ${xo.reduce((a, x) => a + x.m.cransHors, 0)} ` +
      `(${((100 * xo.reduce((a, x) => a + x.m.cransHors, 0)) / arcTot).toFixed(1)}/100 px, creux max ${pire(xo, 'cransHorsMax')}) · ` +
      `A38-3 corde ${pire(xo, 'corde')} (pas brut ≤ ${f2(max(xo, 'pasBrut'))}), écart ${pire(xo, 'ecartCorde')}, débord ${pire(xo, 'debord')}` +
      ` — hors ${xs.length - xo.length} geste(s) presque fermé(s)`)
  }
  /* ── (A38-1, A38-3) une ligne chacune, sur tout le corpus OUVERT : la dette ne
   * se solde qu'une fois soldée pour TOUTES les brosses ── */
  const MO = M.filter((x) => !x.m.presqueFerme)
  const cransHors = MO.filter((x) => x.m.cransHors > 0)
  j.cas('A38-1 aucun CRAN hors de la zone de fin (départ, arrondis), toutes brosses, gestes ouverts', '0 trait',
    `${cransHors.length}/${MO.length} traits, ${MO.reduce((a, x) => a + x.m.cransHors, 0)} crans, creux max ${pire(MO, 'cransHorsMax')}`,
    cransHors.length === 0, { dette: 'A38' })
  const cordes = MO.filter((x) => !(x.m.corde <= Math.max(CORDE_MIN, 1.5 * x.m.pasBrut) && x.m.debord <= DEBORD_MAX))
  j.cas(`A38-3 corde de départ ≤ max(${CORDE_MIN} px, 1,5 × pas brut) et encre en arrière de la pose ≤ ${DEBORD_MAX} px, toutes brosses, gestes ouverts`, '0 trait',
    `${cordes.length}/${MO.length} traits — corde ${pire(MO, 'corde')}, débord ${pire(MO, 'debord')}`,
    cordes.length === 0, { dette: 'A38' })

  /* ── (A38-4) cadence, en Node ── */
  let cadencePire = 0, cadenceOu = ''
  for (const d of BR) {
    const o = optionsRangees(d)
    let pireC = 0, ou = ''
    for (const g of GESTES.slice(0, 5)) {
      const ref = geo(T, rangeSynthetique(g, reguliers(240)), o)
      const L = arcs(T.centerlineFor(rangeSynthetique(g, reguliers(240)), o)).at(-1)
      for (const [nom, temps] of [['60 Hz', reguliers(60)], ['120 Hz', reguliers(120)], ['240 Hz irrégulier', irreguliers(240)]]) {
        const e = ecartMoyen(ref, geo(T, rangeSynthetique(g, temps), o), L)
        if (e > pireC) { pireC = e; ou = `${g.forme}, ${nom}` }
      }
    }
    j.note(`${d.title} · A38-4 écart moyen du bord entre cadences : ${f2(pireC)} px (${ou})`)
    if (pireC > cadencePire) { cadencePire = pireC; cadenceOu = `${d.title}, ${ou}` }
  }
  j.cas('A38-4 le même geste à 60/120/240 Hz et à 240 Hz irrégulier donne la même forme, toutes brosses',
    `écart moyen du bord ≤ ${EPS_CADENCE} px`, `${f2(cadencePire)} px (${cadenceOu})`, cadencePire <= EPS_CADENCE, { dette: 'A38' })

  /* ── état transitoire ── */
  const e = corpus.etat
  j.cas('état transitoire : après un trait levé à 0,02 et un geste ANNULÉ (Échap) à pression nulle, un posé à pression nulle range 0,5',
    '1 trait · 0,5 puis 0,7', `${e.traits} trait · ${e.premier} puis ${Math.fround(e.second).toFixed(3)}`,
    e.traits === 1 && e.premier === 0.5 && Math.abs(e.second - 0.7) < 1e-6)

  /* ── le pinceau de masque des Ajustements ── */
  const apresPic = (r) => { let k = 0; for (let i = 0; i < r.length; i++) if (r[i] > r[k]) k = i; return remontee(r.slice(k)) }
  const dire = (mq) => (mq.premisse ? `${mq.r.length} traits, rayons ${mq.r.map((v) => v.toFixed(2)).join(' ')} — remontée ${f2(apresPic(mq.r))}`
    : `prémisse fausse : ${JSON.stringify(mq.etat)}, obstacle ${mq.gene}`)
  const mq = corpus.masque
  j.cas('pinceau de masque des Ajustements (Flou, Peindre) : le rayon des traits de masque ne remonte pas au lever (dernier événement à pression nulle)',
    '≥ 2 traits · remontée 0', dire(mq), mq.premisse && mq.r.length >= 2 && apresPic(mq.r) === 0)

  /* ── contre-preuves d'instrument ── */
  // Le `|| 0.5` d'avant, réinjecté aux échantillons nuls de traits de l'ARBRE :
  // chaque critère d'A37 doit le voir, un par un, sur les trois formes qu'il prend
  // — nœud papillon d'un embout plat sans fuseau (Surligneur), languette d'un
  // embout plat effilé qui glisse (Fusain), bouton d'un bout rond sur un virage
  // (Feutre : le seul des trois qui creuse un CRAN).
  for (const [kind, forme] of [['highlight', 'droite'], ['fusain', 'glisse'], ['feutre', 'cercle R20']]) {
    const src = corpus.find((c) => c.kind === kind && c.geste.forme === forme)
    if (!src) continue
    const sab = { ...src, points: src.points.slice() }
    const N = sab.points.length / 3
    for (let i = 1; i < N; i++) if (sab.envoye[i].p === 0) sab.points[3 * i + 2] = 0.5
    const ms = mesurer(T, sab, VU[kind] === 0)
    const qui = `${src.titre}, ${forme}`
    j.cas(`contre-preuve : la queue de poisson réinjectée (${qui}) passerait la saisie, le rayon, le pixel et les creux de fin`, 'tout à zéro',
      `rapport ${f2(ms.zeroRapport)}, rayon ${f2(ms.rayon)} · ${f2(ms.vifRayon)}, pixel ${f2(ms.pixel)} · ${f2(ms.vifPixel)}, creux ${f2(ms.creuxPression)} · ${f2(ms.vifCreuxPression)}`,
      ms.saisie === 0 && ms.zeroRapport <= 1.05 && ms.rayon <= TOL_RAYON && ms.vifRayon <= TOL_RAYON && ms.pixel <= TOL_PIXEL &&
        ms.vifPixel <= TOL_PIXEL && ms.creuxPression <= TOL_PIXEL && ms.vifCreuxPression <= TOL_PIXEL, { contrePreuve: true })
    j.cas(`contre-preuve (un à un) : ${qui} — le rapport des échantillons nuls ne la verrait pas`, '> 1,05',
      f2(ms.zeroRapport), ms.zeroRapport <= 1.05, { contrePreuve: true })
    j.cas(`contre-preuve (un à un) : ${qui} — le rayon, trait fini puis ruban vif, ne la verrait pas`, `> ${TOL_RAYON} px`,
      `${f2(ms.rayon)} · ${f2(ms.vifRayon)}`, ms.rayon <= TOL_RAYON || ms.vifRayon <= TOL_RAYON, { contrePreuve: true })
    j.cas(`contre-preuve (un à un) : ${qui} — le pixel, trait fini puis ruban vif, ne la verrait pas`, `> ${TOL_PIXEL} px`,
      `${f2(ms.pixel)} · ${f2(ms.vifPixel)}`, ms.pixel <= TOL_PIXEL || ms.vifPixel <= TOL_PIXEL, { contrePreuve: true })
    if (kind === 'feutre') {
      j.cas(`contre-preuve (un à un) : ${qui} — le creux de fin, trait fini puis ruban vif, ne la verrait pas`, `> ${TOL_PIXEL} px`,
        `${f2(ms.creuxPression)} · ${f2(ms.vifCreuxPression)}`, ms.creuxPression <= TOL_PIXEL || ms.vifCreuxPression <= TOL_PIXEL, { contrePreuve: true })
    }
  }
  const c0 = corpus[0]
  const g0 = geo(T, Float32Array.from(c0.points), c0.opts)
  const nudge = Array.from(g0.pos, Math.fround)
  nudge[1] = Math.fround(nudge[1] + Math.abs(nudge[1]) * 2 ** -20 + 1e-6)
  j.cas('contre-preuve : le comparateur Node ≡ navigateur tiendrait pour égales deux géométries dont UN sommet diffère', 'égales',
    memes(nudge, c0.geo) ? 'égales' : 'différentes', memes(nudge, c0.geo), { contrePreuve: true })
  {
    const d = BR.find((b) => b.kind === 'pinceauSouple') ?? BR[0]
    const o = optionsRangees(d)
    const a = rangeSynthetique(GESTES[0], reguliers(240))
    const b = a.slice()
    for (let i = 0; i < b.length; i += 3) b[i + 1] += 1
    const e1 = ecartMoyen(geo(T, a, o), geo(T, b, o), arcs(T.centerlineFor(a, o)).at(-1))
    j.cas('contre-preuve : l’écart de cadence ne verrait pas un trait décalé de 1 px', `> ${EPS_CADENCE} px`, `${f2(e1)} px`, e1 <= EPS_CADENCE, { contrePreuve: true })
  }

  /* ── le témoin ── */
  if (URL_TEMOIN === null) {
    j.nonJoue('témoin : points rangés identiques au bit hors pression nulle, encre incluse, différence au bout seulement',
      'BANC_TEMOIN_URL absent — servir la base sur un second port et le passer')
  } else {
    /**
     * ⚠️ LE CANAL SE COMPARE SUR LES BROSSES NEUTRES SEULEMENT. Une brosse à
     * vitesse → taille d'usine range `pression × facteur de vitesse`, et la vitesse
     * vient de l'HORODATAGE des événements, qui n'est pas celui de l'autre
     * navigateur (mesuré au premier jet : 56 traits sur 112 différaient hors des
     * échantillons nuls, tous à dynamique). Les POSITIONS, elles, se comparent
     * partout.
     */
    const tem = await corpusDe(j, URL_TEMOIN, BR, 'TÉMOIN')
    let positions = 0, horsZero = 0, zeros = 0, tenus = 0, inclus = 0, bout = 0, n = 0, nN = 0
    const fautes = []
    for (const c of corpus) {
      const t = tem.find((x) => x.kind === c.kind && x.geste.forme === c.geste.forme)
      if (!t || t.points.length !== c.points.length) { fautes.push(`${c.titre}/${c.geste.forme} : longueurs`); continue }
      n++
      const neutre = VU[c.kind] === 0
      let okPos = true, okCanal = true
      for (let i = 0; i < c.envoye.length; i++) {
        const z = c.envoye[i].p === 0
        for (let k = 0; k < 3; k++) {
          if (!Object.is(c.points[3 * i + k], t.points[3 * i + k])) {
            if (k < 2) okPos = false
            else if (!z) okCanal = false
          }
        }
        if (z && i > 0 && neutre) { zeros++; if (c.points[3 * i + 2] === c.points[3 * i - 1]) tenus++ }
      }
      if (okPos) positions++
      else fautes.push(`${c.titre}/${c.geste.forme} (positions)`)
      if (!neutre) continue
      nN++
      if (okCanal) horsZero++
      else fautes.push(`${c.titre}/${c.geste.forme} (canal)`)
      // l'encre : incluse dans celle du témoin, différente au BOUT seulement
      const ga = geo(T, Float32Array.from(c.points), c.opts), gb = geo(T, Float32Array.from(t.points), t.opts)
      const h = 0.25
      const bb = boite(ga, gb)
      const Wc = Math.ceil((bb.x1 - bb.x0) / h), Hc = Math.ceil((bb.y1 - bb.y0) / h)
      const ra = raster(ga, bb.x0, bb.y0, Wc, Hc, h), rb = raster(gb, bb.x0, bb.y0, Wc, Hc, h)
      const N = c.points.length / 3
      const ex = c.points[3 * (N - 1)], ey = c.points[3 * (N - 1) + 1]
      const cl = T.centerlineFor(Float32Array.from(t.points), t.opts)
      const rayonBout = 2 * Math.max(...cl.r) + 3 + (c.geste.zeros ?? 1) * 0.3
      let horsInclus = 0, loin = 0
      for (let jj = 0; jj < Hc; jj++) for (let ii = 0; ii < Wc; ii++) {
        const k = jj * Wc + ii
        if (ra[k] && !rb[k]) horsInclus++
        if (ra[k] !== rb[k] && Math.hypot(bb.x0 + (ii + 0.5) * h - ex, bb.y0 + (jj + 0.5) * h - ey) > rayonBout) loin++
      }
      if (horsInclus === 0) inclus++
      if (loin === 0) bout++
    }
    j.cas('témoin : POSITIONS rangées identiques AU BIT, toutes brosses', `${corpus.length}/${corpus.length}`,
      `${positions}/${n}${fautes.length ? ' — ' + fautes.slice(0, 4).join(', ') : ''}`, positions === corpus.length && n === corpus.length)
    j.cas('témoin : CANAL rangé identique AU BIT hors des échantillons à pression nulle (brosses neutres)', `${nN}/${nN}`,
      `${horsZero}/${nN}`, horsZero === nN && nN > 0)
    j.cas('témoin : l’arbre range à chaque échantillon nul la pression du précédent (brosses neutres)', `${zeros}/${zeros}`,
      `${tenus}/${zeros}`, tenus === zeros && zeros > 0)
    j.cas('témoin : l’encre de l’arbre est INCLUSE dans celle du témoin — le correctif ne fait que retirer (brosses neutres)', `${nN}/${nN}`, `${inclus}/${nN}`, inclus === nN && nN > 0)
    j.cas('témoin : les pixels qui diffèrent sont tous au BOUT du trait, ≤ 2 × rayon max + 3 px du dernier point (brosses neutres)', `${nN}/${nN}`, `${bout}/${nN}`, bout === nN && nN > 0)
    j.cas('contre-preuve : sur le TÉMOIN, le pinceau de masque ne remonterait pas au lever (le même geste doit y montrer le repli 0,5)',
      'remontée > 0', dire(tem.masque), !tem.masque.premisse || apresPic(tem.masque.r) === 0, { contrePreuve: true })
    j.cas('témoin : aucune erreur de page', '0', tem.erreurs.length ? tem.erreurs.join(' / ').slice(0, 200) : '0', tem.erreurs.length === 0)
  }

  mkdirSync(join(RACINE, 'bancs/sorties'), { recursive: true })
  writeFileSync(join(RACINE, 'bancs/sorties/harmonie-corpus.json'),
    JSON.stringify({
      url: URL_ARBRE, query: SEMIS,
      mesures: M.map((x) => ({ brosse: x.c.titre, kind: x.c.kind, geste: x.c.geste, iPic: x.c.iPic, envoye: x.c.envoye.map((e) => e.p),
        points: x.c.points, opts: x.c.opts, brush: x.c.brush, ...x.m })),
    }))
  j.note('mesures détaillées → bancs/sorties/harmonie-corpus.json')
  j.cas('aucune erreur de page', '0', corpus.erreurs.length ? corpus.erreurs.join(' / ').slice(0, 200) : '0', corpus.erreurs.length === 0)
})
