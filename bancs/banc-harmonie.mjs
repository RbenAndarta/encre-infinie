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
 *  (A38-1a) CRANS DU DÉPART (les `3 × taille` premiers px d'arc) : le coude de
 *          la corde de l'ancien échantillonnage (A38a), et les crans du CONTOUR
 *          sur la rampe du fuseau (A38b : quads tangents, raccords de disque).
 *  (A38-1b) CRANS DES ARRONDIS (entre le départ et la zone de fin) : les marches
 *          entre les coins des quads, posés sur le CERCLE, et le POLYGONE du
 *          disque — à l'extérieur de chaque virage (A38b).
 *          Les deux se mesurent avec des rayons à normale CONTINUE (cf. `bord`),
 *          et se jugent contre le TÉMOIN : sous lui en nombre ET en creux, sur les
 *          mêmes gestes. Le décompte absolu est rapporté à côté.
 *  (A38-3) CORDE DE DÉPART : premier segment de la ligne centrale, écart du geste
 *          à cette corde, encre posée EN ARRIÈRE du point de pose au-delà du
 *          disque (ou de l'embout plat) de pose. Embout rond (A38-3b, le bulbe
 *          d'A39) : au-delà du disque de pose ET du MODÈLE — le même tracé vingt
 *          fois plus fin, dont la rampe de fuseau peut elle-même déborder (brosse
 *          au fuseau plus raide que 45°, rapportée à part).
 *          (A38-1 et A38-3 sur les gestes OUVERTS : un geste presque fermé repasse
 *          près de sa pose, et sa fin y serait lue comme du départ.)
 *  (A38-4) CADENCE, en Node : le même geste échantillonné à 60, 120 Hz et à
 *          240 Hz irrégulier, contre 240 Hz régulier — écart moyen du bord. Le
 *          seuil est ATTEIGNABLE (leçon n°48) : il se mesure au-dessus d'un
 *          PLANCHER, le même écart pour le même geste sans aucun lissage — ce que
 *          l'échantillonnage n'a pas vu (une courbe prise à 60 Hz a des cordes plus
 *          longues), aucun filtre ne le rend. Entrée MODÉLISÉE (pression tenue au
 *          lever, lissage de la saisie par `lisserPas`) : la question est celle du
 *          lissage. La coalescence irrégulière, elle, ne change pas le trait fini
 *          (tous les échantillons coalescés sont ingérés) : elle ne change que le
 *          découpage en frames du ruban vif, que (A37-b) balaie déjà.
 *  (A38-5) ENCRE SOUS LA POINTE, en Node : à chaque frame du ruban vif (60 Hz
 *          d'écran), la distance de la pointe à l'encre la plus proche — sur les
 *          100 premières ms et sur tout le trait. Nouvel échantillonnage contre
 *          ancien, sur la MÊME main : jamais plus loin (« latence inchangée ou
 *          meilleure »).
 *  Les cas A38 portent sur les traits NEUFS (version 2) ; le corpus de l'ancien
 *  échantillonnage se mesure en jouant le banc sur un serveur de la base.
 *
 * ═══ LE TÉMOIN (`BANC_TEMOIN_URL`) ═══
 *
 * Les mêmes gestes sur un second serveur (la base). Ce qu'on y compare dépend de
 * ce que les deux servent (lu dans leur `main.ts`) :
 *  - MÊME échantillonnage des deux côtés (le cadre d'A37) : les POSITIONS rangées
 *    identiques AU BIT partout ; sur les brosses neutres (le canal d'une brosse à
 *    vitesse → taille dépend de l'horodatage, qui n'est pas celui de l'autre
 *    navigateur), le canal identique AU BIT hors des échantillons à pression
 *    nulle, la pression précédente rangée à chacun d'eux, l'encre de l'arbre
 *    INCLUSE dans celle du témoin et les pixels qui diffèrent au BOUT seulement ;
 *  - témoin à l'ANCIEN échantillonnage, arbre au nouveau (A38a) : les positions
 *    rangées DIFFÈRENT par construction (lissées à la saisie) — on vérifie que
 *    le témoin montre bien la corde de départ que l'arbre n'a plus (contre-preuve
 *    de l'instrument A38-3 sur de vrais traits de navigateur) ;
 *  - témoin sans le lecteur de pression unique (avant A37) : la contre-preuve du
 *    pinceau de masque (A37-d).
 * Sans témoin, ces cas sont déclarés NON JOUÉS (sortie 3).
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
import { frame, jouer, outilCourant, ouvrir, refermerApresTuile, taperCarte } from './harnais.mjs'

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

/**
 * Le CORPS d'une table littérale `const NOM: Record<…> = { … }` d'un source.
 * L'ancre est le NOM de la table, pas son type : `Record<CleDyn, …>` devenu
 * `Record<CleUsine, …>` (5472663, L1) avait cassé ce banc en silence pendant que
 * la table restait là. Une ancre qui disparaît (table renommée, déplacée) ou qui
 * revient deux fois LÈVE — jamais un repli sur une table vide.
 */
function corpsDeTable(src, nom, fichier) {
  const re = new RegExp(`^const ${nom}\\s*:\\s*Record<[^\\n]*>\\s*=\\s*\\{$`, 'gm')
  const ancres = [...src.matchAll(re)]
  if (ancres.length !== 1) throw new Error(`${fichier} : table ${nom} introuvable (${ancres.length} ancre(s) « const ${nom}: Record<…> = { »)`)
  const debut = ancres[0].index
  const fin = src.indexOf('\n}\n', debut)
  if (fin < 0) throw new Error(`${fichier} : table ${nom} sans fin de bloc`)
  return src.slice(debut, fin)
}

function brosses() {
  const src = readFileSync(join(RACINE, 'src/tools.ts'), 'utf8')
  const out = []
  for (const l of corpsDeTable(src, 'BRUSHES', 'tools.ts').split('\n')) {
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
function vitesseUsine(src = readFileSync(join(RACINE, 'src/dynamics.ts'), 'utf8')) {
  const out = {}
  for (const l of corpsDeTable(src, 'USINE', 'dynamics.ts').split('\n')) {
    const m = /^\s+(\w+): (-?[\d.]+),?\s*$/.exec(l)
    if (m) out[m[1]] = Number(m[2])
  }
  return out
}
/** `makeBrush` au stylet, réglages d'usine (cf. `banc-ruban-vif`), puis
 * `tessOptionsFor` d'un trait rangé à son zoom de dessin — pour la partie Node.
 * `v2` : l'échantillonnage des traits NEUFS de la main (A38a). */
function optionsRangees(d, v2 = false) {
  const o = {
    size: d.def, thinning: d.defPressure ? d.thinning : 0, streamline: d.defStreamline,
    simulatePressure: false, taperStart: d.taperStart * d.def, taperEnd: d.taperEnd * d.def,
    taperTip: d.defTaperTip, tip: d.defTip, grain: d.defOpacity >= 1 ? d.defGrain : 0,
    minRadius: 0.35, detail: 1, radiusScale: 1, netCut: d.defOpacity >= 1,
  }
  if (v2) o.echantillonnage = 2
  return o
}
/** Les mêmes, SANS les options d'un trait rangé : ce que le ruban vif reçoit (`liveBrush`). */
const optionsVives = (o) => {
  const { minRadius: _m, detail: _d, radiusScale: _r, netCut: _n, ...vif } = o
  return vif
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
  // Heure PRÉVUE de chaque échantillon (`timestamp` CDP), pas celle de son
  // arrivée : la saisie v2 lisse sur l'horodatage (cf. `horodatage`, harnais).
  const T0 = Date.now() / 1000
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: pts[0].x, y: pts[0].y, force: pts[0].p, timestamp: T0 })
  const t0 = performance.now()
  const envois = []
  for (let i = 1; i < pts.length; i++) {
    const attente = t0 + pts[i].t - performance.now()
    if (attente > 0.5) await dormir(attente)
    envois.push(cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: pts[i].x, y: pts[i].y, force: pts[i].p, timestamp: T0 + pts[i].t / 1000 }))
  }
  await Promise.all(envois)
  const d = pts[pts.length - 1]
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: d.x, y: d.y, force: 0, timestamp: T0 + d.t / 1000 })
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
  const avant = await outilCourant(page)
  await taperCarte(page, titre)
  await page.waitForTimeout(80)
  // UI-2 : la tuile ACTIVE ouvre le Studio PLEIN ÉCRAN — Échap le referme.
  await refermerApresTuile(page, avant)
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
    return { fnv: h.toString(16), pressionDe: txt.includes('pressionDe('), v2: txt.includes('echantillonnage: 2'), taille: txt.length }
  })

/** Joue les huit gestes pour chaque brosse sur un serveur ; rend le corpus. */
async function corpusDe(j, base, BR, etiquette) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H, base })
  const corpus = []
  try {
    const e = await empreinteServie(page)
    corpus.servi = e
    j.note(`${etiquette} ${base}${SEMIS} — main.ts servi fnv ${e.fnv} (${e.taille} car.), lecteur de pression unique : ${e.pressionDe ? 'OUI' : 'non'}, ` +
      `échantillonnage des traits de la main : ${e.v2 ? 'version 2 (A38a)' : 'ancien'}`)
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

/** `remplacements` : une VARIANTE de l'arbre (contre-preuve), compilée d'une copie
 * — jamais l'arbre lui-même. Chaque motif doit exister, sinon la variante ne
 * prouverait plus rien. */
async function bâtir(remplacements = []) {
  const tmp = mkdtempSync(join(tmpdir(), 'banc-harmonie-'))
  const esbuild = await import('esbuild')
  let entree = join(RACINE, 'src/tessellate.ts')
  if (remplacements.length) {
    let src = readFileSync(entree, 'utf8')
    for (const [a, b] of remplacements) {
      if (!src.includes(a)) throw new Error(`variante du tessellateur : motif introuvable « ${a} »`)
      src = src.split(a).join(b)
    }
    entree = join(tmp, 'variante.ts')
    writeFileSync(entree, src)
  }
  await esbuild.build({
    entryPoints: [entree], bundle: true, format: 'esm', platform: 'node',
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
 *
 * `lisse` — des rayons à normale CONTINUE (A38), interpolée le long de chaque
 * segment entre les tangentes CENTRÉES de ses deux sous-points, au lieu de la
 * normale du segment. ⚠️ La normale par segment SAUTE de l'angle du virage à
 * chaque sous-point : elle ne regarde jamais l'arc qui relie deux quads à
 * l'extérieur d'un virage — exactement là où le polygone du disque creusait ses
 * marches (mesuré sur les mêmes points : 1 860 crans d'arrondis à normale
 * continue sur le contour d'avant, 19 vus par la normale par segment) — et, à
 * l'intérieur, elle traverse le quad suivant de biais et lit une bosse qui
 * n'existe pas (`r / cos δ`), dont le pied comptait pour un cran. A37 garde la
 * normale par segment : ses critères comparent deux encres à l'instrument égal,
 * et ils ont été rendus ainsi.
 */
function bord(G, cl, depuis = -Infinity, lisse = false) {
  let rmax = 0
  for (const r of cl.r) if (r > rmax) rmax = r
  const n = cl.x.length
  const tx = lisse ? new Float64Array(n) : null, ty = lisse ? new Float64Array(n) : null
  if (lisse) {
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1)
      const dx = cl.x[b] - cl.x[a], dy = cl.y[b] - cl.y[a], L = Math.hypot(dx, dy) || 1
      tx[i] = dx / L
      ty[i] = dy / L
    }
  }
  const out = { s: [], g: [], d: [] }
  let s0 = 0
  for (let i = 0; i + 1 < n; i++) {
    const ax = cl.x[i], ay = cl.y[i], bx = cl.x[i + 1], by = cl.y[i + 1]
    const L = Math.hypot(bx - ax, by - ay)
    if (L < 1e-6) continue
    const ux = (bx - ax) / L, uy = (by - ay) / L
    for (let t = Math.ceil(s0 / DS) * DS - s0; t < L; t += DS) {
      if (s0 + t < depuis) continue
      const x = ax + ux * t, y = ay + uy * t
      let vx = ux, vy = uy
      if (lisse) {
        const f = t / L
        vx = tx[i] * (1 - f) + tx[i + 1] * f
        vy = ty[i] * (1 - f) + ty[i + 1] * f
        const lv = Math.hypot(vx, vy) || 1
        vx /= lv
        vy /= lv
      }
      out.s.push(s0 + t)
      out.g.push(etendue(G, x, y, -vy, vx, rmax * 3 + 2))
      out.d.push(etendue(G, x, y, vy, -vx, rmax * 3 + 2))
    }
    s0 += L
  }
  return out
}
/** (A38-1) Crans du départ et des arrondis d'un tracé, rayons à normale continue. */
function cransA38(T, pts, o, iPic) {
  const cl = T.centerlineFor(pts, o)
  const Bh = bord(grille(geo(T, pts, o)), cl, -Infinity, true)
  const z = zoneFin(cl, arcBrut(pts, iPic))
  const depart = Math.min(3 * o.size, z.a[z.i0])
  const cd = crans(Bh, -Infinity, depart)
  const ca = crans(Bh, depart, z.a[z.i0])
  return { cransDepart: cd.nb, cransDepartMax: cd.max, cransArrondis: ca.nb, cransArrondisMax: ca.max }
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
/**
 * LA LIGNE CENTRALE D'UNE FRAME : celle du ruban VIF (`ligneCentraleDans(…, vif)`,
 * copiée — ce sont des vues sur les tampons du module) ou celle du trait fini.
 *
 * ⚠️ POURQUOI PLUS `centerlineFor` SEUL : il rend la ligne du trait FINI, et le
 * banc SAUTAIT les frames où celle du ruban vif en diffère (l'échantillon du
 * plateau A28, le fuseau de départ fixe du ruban vif v2). Sauter n'est sûr que
 * tant que ces frames sont rares : sous le remède (a′) d'A38 (refusé depuis par
 * la garde), la rampe de départ bornée d'une boucle presque fermée différait
 * elle aussi, et la contre-preuve de la queue de poisson au cercle R20 est
 * devenue complaisante — toutes ses frames sautées, rien de mesuré. Chaque
 * frame se mesure donc sur SA ligne, et le nombre de celles qui diffèrent du
 * trait fini est imprimé.
 */
function ligneDe(T, p, o, vif) {
  if (!vif || typeof T.ligneCentraleDans !== 'function') return T.centerlineFor(p, o)
  const v = T.ligneCentraleDans(p, o, true, { n: 0, x: null, y: null, r: null })
  return { x: Float64Array.from(v.x.subarray(0, v.n)), y: Float64Array.from(v.y.subarray(0, v.n)), r: Float64Array.from(v.r.subarray(0, v.n)) }
}

function finDe(T, pts, o, iPic, zeros, vif, marge) {
  const un = (p) => {
    const cl = ligneDe(T, p, o, vif)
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
  const remonteeFin = (p, oo, vif = false) => {
    const clx = ligneDe(T, p, oo, vif)
    const zx = zoneFin(clx, arcBrut(p, c.iPic))
    return remontee(Array.from(clx.r).slice(zx.i0))
  }
  const rayonDe = (p, oo, vif = false) => {
    const a = remonteeFin(p, oo, vif)
    return { absolue: a, pression: neutre ? a : Math.max(0, a - remonteeFin(sansInjection(p, zeros, margeDe(neutre)), oo, vif)) }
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
  // Hors de la zone de fin : le DÉPART (les `3 × taille` premiers px d'arc, où
  // l'ancien échantillonnage posait sa corde) et les ARRONDIS au-delà.
  const Bh = bord(G, cl, -Infinity, true)
  const depart = Math.min(3 * o.size, z.a[z.i0])
  const cd = crans(Bh, -Infinity, depart)
  const ca = crans(Bh, depart, z.a[z.i0])
  m.cransDepart = cd.nb
  m.cransDepartMax = cd.max
  m.cransArrondis = ca.nb
  m.cransArrondisMax = ca.max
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
          // Chaque frame sur SA ligne centrale (cf. `ligneDe`) ; on compte celles
          // où le ruban vif diffère du trait fini (plateau A28, fuseau de départ
          // fixe du ruban vif v2), pour le dire.
          if (!memes(geo(T, pre, ov, true).pos, geo(T, pre, ov, false).pos)) m.vifSautees++
          m.vifFrames++
          const rv = rayonDe(pre, ov, true)
          if (rv.pression > m.vifRayon) m.vifRayon = rv.pression
          if (rv.absolue > m.vifRayonAbsolu) m.vifRayonAbsolu = rv.absolue
          if (k === 4) {
            const fv = finDe(T, pre, ov, c.iPic, zeros, true, margeDe(neutre))
            if (fv.creuxPression > m.vifCreuxPression) m.vifCreuxPression = fv.creuxPression
            if (fv.pixel > m.vifPixel) m.vifPixel = fv.pixel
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
  const u = directionPose(pts)
  const deb = u ? encreArriere(T, pts, o, u, g, cl) : 0
  m.debord = Math.max(0, deb - cl.r[0])
  // … et au-delà du MODÈLE : le même tracé vingt fois plus fin (cf. `densifier`)
  m.rampeModele = 0
  m.debordModele = m.debord
  if (u) {
    const fin = encreArriere(T, densifier(pts), { ...o, echantillonnage: 2 }, u)
    m.rampeModele = Math.max(0, fin - cl.r[0])
    m.debordModele = Math.max(0, deb - Math.max(fin, cl.r[0]))
  }
  m.embout = o.tip === 'flat' ? 'plat' : 'rond'
  return m
}

/** (A38-3) direction du départ : de la pose au premier point rangé à 3 px ou plus. */
function directionPose(pts) {
  for (let i = 1; i < pts.length / 3; i++) {
    const L = Math.hypot(pts[3 * i] - pts[0], pts[3 * i + 1] - pts[1])
    if (L >= 3) return [(pts[3 * i] - pts[0]) / L, (pts[3 * i + 1] - pts[1]) / L]
  }
  return null
}
/**
 * (A38-3) L'encre la plus en ARRIÈRE de la pose (px, le long de `−u`). Seule
 * l'encre du DÉPART compte : un sommet est retenu s'il est proche de la pose ET
 * si le sous-point le plus proche de lui est dans les `2 × taille` premiers px
 * d'arc. Mesuré au premier jet sur une spirale : son tour suivant repasse à moins
 * de `1,5 × taille` de la pose, et comptait 8,8 px de « débord » qui n'avaient
 * rien à voir avec le départ.
 */
function encreArriere(T, pts, o, u, g = geo(T, pts, o), cl = T.centerlineFor(pts, o)) {
  const arcsCl = arcs(cl)
  let deb = 0
  for (let i = 0; i < g.pos.length; i += 2) {
    const vx = g.pos[i], vy = g.pos[i + 1]
    if (Math.hypot(vx - pts[0], vy - pts[1]) > 1.5 * o.size) continue
    let kmin = 0, dmin = Infinity
    for (let k = 0; k < cl.x.length; k++) {
      const dd = Math.hypot(vx - cl.x[k], vy - cl.y[k])
      if (dd < dmin) { dmin = dd; kmin = k }
    }
    if (arcsCl[kmin] > 2 * o.size) continue
    deb = Math.max(deb, -((vx - pts[0]) * u[0] + (vy - pts[1]) * u[1]))
  }
  return deb
}
/**
 * (A38-3b) Le MÊME tracé, `k` fois plus fin (position et canal interpolés en
 * ligne droite entre deux points rangés), rendu au NOUVEL échantillonnage : la
 * limite continue du modèle — des disques au rayon de la longueur VRAIE, posés
 * sur le chemin saisi. L'encre qu'un trait a en arrière de la pose AU-DELÀ de ce
 * tracé-là, c'est son échantillonnage qui l'a posée (le bulbe d'A39 : un disque
 * intérieur au rayon d'une longueur parcourue gonflée) ; celle que le tracé fin
 * a lui-même au-delà du disque de pose, c'est la forme de la BROSSE — un fuseau
 * de départ qui monte plus vite que 45° (Feutre : 2,7 px de fuseau pour un rayon
 * de 4,5), qu'aucun échantillonnage ne doit ni poser ni retirer.
 */
function densifier(pts, k = 20) {
  const n = pts.length / 3
  const out = new Float32Array(Math.max(1, (n - 1) * k + 1) * 3)
  let j = 0
  for (let i = 0; i < n; i++) {
    const pas = i + 1 < n ? k : 1
    for (let s = 0; s < pas; s++) {
      const t = s / k
      for (let c = 0; c < 3; c++) out[j++] = pts[3 * i + c] + (i + 1 < n ? (pts[3 * i + 3 + c] - pts[3 * i + c]) * t : 0)
    }
  }
  return out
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
/**
 * Un geste synthétique, ingéré comme par l'app (pression nulle d'un stylet
 * TENUE, `pressionDe`), rangé. `tau` : la constante de temps du lissage à la
 * saisie (A38a, `lisserPas` de l'ARBRE — la même fonction que `ingerer`) ; 0 =
 * la main telle quelle (ancien échantillonnage, ou plancher « sans lissage »).
 * Rend aussi `brut` (la main, relative au premier point) et `t` (ms), pour
 * l'écart pointe → encre (A38-5).
 */
function rangeSynthetique(T, g, temps, tau = 0) {
  const { pts } = preparer(g, temps)
  let tenue = 0.5
  const e = tau > 0 ? T.nouvelEtatLissage() : null
  const out = new Float32Array(pts.length * 3)
  const brut = new Float64Array(pts.length * 2)
  const t = new Float64Array(pts.length)
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].p !== 0) tenue = pts[i].p
    let x = pts[i].x
    let y = pts[i].y
    if (e) {
      T.lisserPas(e, x, y, pts[i].t, tau)
      x = e.x
      y = e.y
    }
    out[3 * i] = x - pts[0].x
    out[3 * i + 1] = y - pts[0].y
    out[3 * i + 2] = tenue
    brut[2 * i] = pts[i].x - pts[0].x
    brut[2 * i + 1] = pts[i].y - pts[0].y
    t[i] = pts[i].t
  }
  out.brut = brut
  out.t = t
  return out
}

/**
 * (A38-5) ÉCART POINTE → ENCRE sur le ruban vif, 60 Hz d'écran (4 échantillons
 * de 240 Hz par frame) : à chaque frame, la distance de la pointe (échantillon
 * BRUT le plus récent) à la cellule d'encre la plus proche du ruban, raster au
 * quart de px dans une fenêtre de ±30 px autour de la pointe. Une frame SANS
 * encre compte pour le chemin parcouru depuis la pose (on ne peut pas attendre
 * d'encre avant la pose ; au-delà, chaque px parcouru sans encre en manque) —
 * pas pour un plafond arbitraire, qui pesait plus que tout le reste de la
 * moyenne (mesuré au premier jet : un point de 0,5 px à la frame 0 contre rien).
 * Rend la moyenne sur les frames des 100 premières ms, et sur tout le trait.
 */
function ecartPointe(T, pts, o) {
  const N = pts.length / 3
  const h = 0.25, R = 30, C = Math.ceil((2 * R) / h)
  let sDebut = 0, nDebut = 0, sTout = 0, nTout = 0
  for (let f = 0; ; f++) {
    const nv = Math.min(N, 1 + 4 * f)
    const tx = pts.brut[2 * (nv - 1)], ty = pts.brut[2 * (nv - 1) + 1]
    const m = raster(geo(T, pts.subarray(0, nv * 3), o, true), tx - R, ty - R, C, C, h)
    let best = Math.min(R, Math.hypot(tx - pts.brut[0], ty - pts.brut[1]))
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
      if (!m[j * C + i]) continue
      const d = Math.hypot(tx - R + (i + 0.5) * h - tx, ty - R + (j + 0.5) * h - ty)
      if (d < best) best = d
    }
    sTout += best; nTout++
    if (pts.t[nv - 1] <= 100) { sDebut += best; nDebut++ }
    if (nv === N) break
  }
  return { debut: nDebut ? sDebut / nDebut : 0, tout: sTout / nTout }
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
  // La table lue doit couvrir CHAQUE brosse jouée : une clé manquante rendrait
  // `undefined`, ni nulle ni non nulle, et viderait les prémisses ci-dessous.
  const sansUsine = BR.filter((d) => typeof VU[d.kind] !== 'number').map((d) => d.kind)
  j.cas('prémisse : la table USINE de dynamics.ts couvre chaque brosse jouée', '0 manquante', sansUsine.length ? sansUsine : '0 manquante', sansUsine.length === 0)
  // CONTRE-PREUVE : la même lecture sur un source où la table a été renommée
  // doit LEVER (l'ancre disparue rougit, elle ne rend pas une table vide).
  {
    const src = readFileSync(join(RACINE, 'src/dynamics.ts'), 'utf8')
    let leve = false
    try { vitesseUsine(src.replace(/^const USINE\b/m, 'const USINE_RENOMMEE')) } catch { leve = true }
    j.cas('CONTRE-PREUVE — table USINE renommée, lue « trouvée »', 'trouvée', leve ? 'levée' : 'trouvée', !leve, { contrePreuve: true })
  }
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
      `(dont ${xs.reduce((a, x) => a + x.m.vifSautees, 0)} où le ruban vif diffère du trait fini — plateau A28, fuseau de départ fixe du ruban vif v2 —, mesurées sur leur propre ligne)`,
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
    j.note(`${d.title} · A38-1 crans du départ ${xo.reduce((a, x) => a + x.m.cransDepart, 0)} (creux max ${pire(xo, 'cransDepartMax')}), ` +
      `des arrondis ${xo.reduce((a, x) => a + x.m.cransArrondis, 0)} (${((100 * xo.reduce((a, x) => a + x.m.cransArrondis, 0)) / arcTot).toFixed(1)}/100 px, ` +
      `creux max ${pire(xo, 'cransArrondisMax')}) · A38-3 corde ${pire(xo, 'corde')} (pas brut ≤ ${f2(max(xo, 'pasBrut'))}), écart ${pire(xo, 'ecartCorde')}, ` +
      `débord ${pire(xo, 'debord')} (au-delà du modèle ${pire(xo, 'debordModele')}) — hors ${xs.length - xo.length} geste(s) presque fermé(s)`)
  }
  /* ── (A38-1, A38-3) une ligne chacune, sur tout le corpus OUVERT ── */
  const v2 = corpus.servi.v2
  const quels = v2 ? 'traits NEUFS (échantillonnage v2)' : 'traits de l’ANCIEN échantillonnage'
  const MO = M.filter((x) => !x.m.presqueFerme)
  /**
   * ⚠️ LES CRANS SONT DU CONTOUR, PAS DE L'ÉCHANTILLONNAGE — mesuré au premier jet
   * d'A38a : sur la rampe du fuseau, chaque jonction de quads PERPENDICULAIRES
   * laisse un cran (≈ r·θ²/2) ; à l'extérieur de chaque virage, la marche entre
   * un coin de quad (sur le cercle) et le polygone du disque. A38b : quads
   * TANGENTS, raccords de disque, disques emboîtés omis (`tessellate.ts`).
   * Jugés contre le TÉMOIN (plus bas), sur les mêmes gestes ; ici, le décompte.
   * Ce qui en reste, relevé au premier jet d'A38b : au DÉPART, la pointe
   * (s ≈ 1 px) d'une rampe qui s'ACCÉLÈRE — la pression monte pendant que la
   * pointe se pose, et la corde de ±1 px passe au-dessus d'un bord lisse et
   * convexe (un creux de courbure, pas de marche) ; dans les arrondis, rien.
   */
  const cransDepart = MO.filter((x) => x.m.cransDepart > 0)
  const cransArr = MO.filter((x) => x.m.cransArrondis > 0)
  j.note(`A38-1 décompte (${quels}, normale continue) : départ ${cransDepart.length}/${MO.length} traits, ${MO.reduce((a, x) => a + x.m.cransDepart, 0)} crans, creux max ${pire(MO, 'cransDepartMax')} · ` +
    `arrondis ${cransArr.length}/${MO.length} traits, ${MO.reduce((a, x) => a + x.m.cransArrondis, 0)} crans, creux max ${pire(MO, 'cransArrondisMax')}`)
  /**
   * CONTRE-PREUVE DE L'INSTRUMENT : les MÊMES points, rendus par le contour
   * d'AVANT (quads perpendiculaires, polygone sans raccord, disques emboîtés
   * émis — la variante qui éteint `tangentes`) doivent montrer leurs crans
   * d'arrondis. Sinon un A38-1b vert ne dirait rien.
   */
  if (v2) {
    const Tavant = await bâtir([['const tangentes = opts.echantillonnage === 2', 'const tangentes = false']])
    let nA = 0, maxA = 0, trA = 0
    for (const x of MO) {
      const k = cransA38(Tavant, Float32Array.from(x.c.points), x.c.opts, x.c.iPic)
      nA += k.cransArrondis
      if (k.cransArrondis) trA++
      if (k.cransArrondisMax > maxA) maxA = k.cransArrondisMax
    }
    j.cas('contre-preuve : le contour d’AVANT (quads perpendiculaires, sans raccord) sur les MÊMES points passerait A38-1b (normale continue)', '> 0 cran',
      `${trA}/${MO.length} traits, ${nA} crans, creux max ${f2(maxA)}`, nA === 0, { contrePreuve: true })
  }
  const cordes = MO.filter((x) => !(x.m.corde <= Math.max(CORDE_MIN, 1.5 * x.m.pasBrut)))
  j.cas(`A38-3a corde de départ ≤ max(${CORDE_MIN} px, 1,5 × pas brut), toutes brosses, gestes ouverts — ${quels}`, '0 trait',
    `${cordes.length}/${MO.length} traits — corde ${pire(MO, 'corde')}`, cordes.length === 0)
  /**
   * Le BULBE, c'est de l'encre que le modèle n'a pas : on mesure donc au-delà du
   * disque de pose ET du même tracé vingt fois plus fin (`densifier`). Mesuré au
   * premier jet, sur le seul disque de pose : le Feutre à pointe souple sortait
   * à 0,29-0,40 px sur trois gestes — le sommet fautif sur le disque de POSE, le
   * chemin tourné de 4° au plus, et son tracé fin débordait autant (0,33-0,45) :
   * la rampe de sa brosse, que l'ancien échantillonnage étalait sur sa corde.
   */
  const ronds = MO.filter((x) => x.m.embout === 'rond')
  const debRonds = ronds.filter((x) => x.m.debordModele > DEBORD_MAX)
  j.cas(`A38-3b le BULBE (A39) : encre en arrière de la pose ≤ ${DEBORD_MAX} px au-delà du disque de pose et du MODÈLE (le même tracé vingt fois plus fin), embouts RONDS, gestes ouverts — ${quels}`, '0 trait',
    `${debRonds.length}/${ronds.length} traits — ${pire(ronds, 'debordModele')} (au-delà du seul disque de pose : ${pire(ronds, 'debord')})`, debRonds.length === 0)
  /**
   * LA RAMPE DE DÉPART BORNÉE (`r(s) ≤ r₀ + s`, `buildProfile`, version 2) : sur
   * un départ DROIT, aucun disque ne s'étend derrière celui de la pose — c'est ce
   * qu'elle garantit, et c'est jugé ici au seul disque (ou cap) de pose, sans
   * l'excuse du modèle. Sur un départ COURBE (spirale, crochet), la longueur
   * parcourue dépasse l'avancée le long de la direction de pose : le tracé tourne,
   * et un disque de la rampe peut passer légèrement derrière sans que la brosse
   * déborde — ce que rapporte la note, et que juge le cas « au-delà du modèle ».
   */
  const droits = (xs) => xs.filter((x) => x.c.geste.forme === 'droite' || x.c.geste.forme === 'glisse')
  const debDroitsRonds = droits(ronds).filter((x) => x.m.debord > DEBORD_MAX)
  j.cas(`A38-3b départs DROITS : encre en arrière de la pose ≤ ${DEBORD_MAX} px au-delà du disque de pose (la rampe bornée), embouts RONDS — ${quels}`, '0 trait',
    `${debDroitsRonds.length}/${droits(ronds).length} traits — ${pire(droits(ronds), 'debord')}`, debDroitsRonds.length === 0)
  const courbesDeb = MO.filter((x) => x.m.debord > DEBORD_MAX)
  j.note(`A38-3 au-delà du SEUL disque (ou cap) de pose, tous départs — ` +
    (courbesDeb.length === 0 ? 'aucun trait' : `${courbesDeb.length}/${MO.length} traits : ` +
      courbesDeb.map((x) => `${x.c.titre}, ${x.c.geste.forme} ${f2(x.m.debord)} (modèle ${f2(x.m.rampeModele)})`).join(' · ')))
  /**
   * Embout PLAT : le cap carré de la pose s'étend d'un rayon de pose en arrière.
   * Au premier jet d'A38a, les disques RONDS de la rampe — rayon qui monte avec
   * le fuseau (Fusain) ou la pression du posé (Surligneur, Marqueur) — le
   * débordaient (11/35 traits, 1,92 px) ; la rampe bornée les ramène derrière
   * lui. Mêmes deux lectures qu'au rond : départs droits au seul cap, tous
   * départs au-delà du modèle.
   */
  const plats = MO.filter((x) => x.m.embout === 'plat')
  const debDroitsPlats = droits(plats).filter((x) => x.m.debord > DEBORD_MAX)
  j.cas(`A38-3c départs DROITS : encre en arrière de la pose ≤ ${DEBORD_MAX} px au-delà du cap de pose (la rampe bornée), embouts PLATS — ${quels}`, '0 trait',
    `${debDroitsPlats.length}/${droits(plats).length} traits — ${pire(droits(plats), 'debord')}`, debDroitsPlats.length === 0)
  const debPlats = plats.filter((x) => x.m.debordModele > DEBORD_MAX)
  j.cas(`A38-3c encre en arrière de la pose ≤ ${DEBORD_MAX} px au-delà du cap de pose et du MODÈLE, embouts PLATS, gestes ouverts — ${quels}`, '0 trait',
    `${debPlats.length}/${plats.length} traits — ${pire(plats, 'debordModele')} (au-delà du seul cap : ${pire(plats, 'debord')})`, debPlats.length === 0)

  /* ── (A38-4) cadence, en Node : nouveau et ancien échantillonnage, et le plancher ── */
  const CADENCES = [['60 Hz', reguliers(60)], ['120 Hz', reguliers(120)], ['240 Hz irrégulier', irreguliers(240)]]
  const cad = Object.fromEntries(CADENCES.map(([nom]) => [nom, { pire: -Infinity, ou: '', ancien: 0 }]))
  for (const d of BR) {
    const o1 = optionsRangees(d)
    const o2 = optionsRangees(d, true)
    const tau = T.tauLissage(d.defStreamline)
    const parBr = []
    for (const g of GESTES.slice(0, 5)) {
      const r2 = rangeSynthetique(T, g, reguliers(240), tau)
      const ref2 = geo(T, r2, o2)
      const L = arcs(T.centerlineFor(r2, o2)).at(-1)
      const ref0 = geo(T, rangeSynthetique(T, g, reguliers(240), 0), o2)
      const ref1 = geo(T, rangeSynthetique(T, g, reguliers(240), 0), o1)
      for (const [nom, temps] of CADENCES) {
        const e2 = ecartMoyen(ref2, geo(T, rangeSynthetique(T, g, temps, tau), o2), L)
        const e0 = ecartMoyen(ref0, geo(T, rangeSynthetique(T, g, temps, 0), o2), L)
        const e1 = ecartMoyen(ref1, geo(T, rangeSynthetique(T, g, temps, 0), o1), L)
        const c = cad[nom]
        if (e2 - e0 > c.pire) { c.pire = e2 - e0; c.ou = `${d.title}, ${g.forme} : ${f2(e2)} px pour un plancher de ${f2(e0)}` }
        if (e1 > c.ancien) c.ancien = e1
        parBr.push({ nom, d2: e2 - e0 })
      }
    }
    j.note(`${d.title} · A38-4 au-dessus du plancher : ` + CADENCES.map(([nom]) =>
      `${nom} ${f2(Math.max(0, ...parBr.filter((x) => x.nom === nom).map((x) => x.d2)))} px`).join(', '))
  }
  const dire4 = (nom) => `${f2(Math.max(0, cad[nom].pire))} px (${cad[nom].ou}) — ancien échantillonnage : jusqu’à ${f2(cad[nom].ancien)} px`
  j.cas('A38-4a le même geste à 240 Hz IRRÉGULIER (±35 % de gigue) donne la forme du 240 Hz régulier, à EPS près au-dessus du plancher — nouvel échantillonnage, toutes brosses',
    `≤ ${EPS_CADENCE} px`, dire4('240 Hz irrégulier'), cad['240 Hz irrégulier'].pire <= EPS_CADENCE)
  j.cas('A38-4b le même geste à 120 Hz donne la forme du 240 Hz, à EPS près au-dessus du plancher — nouvel échantillonnage, toutes brosses',
    `≤ ${EPS_CADENCE} px`, dire4('120 Hz'), cad['120 Hz'].pire <= EPS_CADENCE)
  /**
   * 60 Hz : LE PRIX D'UN FILTRE QUI N'INVENTE PAS DE TRAJECTOIRE (A38a). Le
   * lissage suppose la main rectiligne entre deux échantillons ; sur une courbe
   * serrée prise à 60 Hz (17 ms entre deux points), la ligne en retard tombe à
   * l'intérieur de la corde. Un maintien d'ORDRE 2 (parabole des trois derniers
   * échantillons) ramenait ce reste sous 0,20 px — mais une parabole extrapole :
   * mesuré sur des hachures nerveuses, l'encre DÉPASSAIT le rebroussement vrai de
   * 1,24 px à 60 Hz, 0,61 à 120 Hz, 0,13 à 240 Hz, là où l'ordre 1 (moyenne
   * convexe) ne dépasse jamais. Rouge CONNU, à arbitrer (cf. le rapport d'A38a).
   */
  j.cas('A38-4c le même geste à 60 Hz donne la forme du 240 Hz, à EPS près au-dessus du plancher — nouvel échantillonnage, toutes brosses',
    `≤ ${EPS_CADENCE} px`, dire4('60 Hz'), cad['60 Hz'].pire <= EPS_CADENCE, { dette: 'A38a-60Hz' })

  /* ── (A38-5) encre sous la pointe, en Node : même main, deux échantillonnages ── */
  let latPire = -Infinity, latOu = ''
  for (const d of BR) {
    const o1 = optionsVives(optionsRangees(d))
    const o2 = optionsVives(optionsRangees(d, true))
    const tau = T.tauLissage(d.defStreamline)
    let sD1 = 0, sD2 = 0, sT1 = 0, sT2 = 0
    for (const g of GESTES) {
      const a = ecartPointe(T, rangeSynthetique(T, g, reguliers(240), 0), o1)
      const b = ecartPointe(T, rangeSynthetique(T, g, reguliers(240), tau), o2)
      sD1 += a.debut; sD2 += b.debut; sT1 += a.tout; sT2 += b.tout
    }
    const n = GESTES.length
    const pd = sD2 / n - sD1 / n, pt = sT2 / n - sT1 / n
    j.note(`${d.title} · A38-5 écart pointe → encre (moyenne) : 100 premières ms ${f2(sD1 / n)} → ${f2(sD2 / n)} px, tout le trait ${f2(sT1 / n)} → ${f2(sT2 / n)} px`)
    const pireD = Math.max(pd, pt)
    if (pireD > latPire) { latPire = pireD; latOu = `${d.title} : départ ${f2(sD1 / n)} → ${f2(sD2 / n)}, tout ${f2(sT1 / n)} → ${f2(sT2 / n)}` }
  }
  j.cas('A38-5 l’encre du ruban vif n’est jamais plus loin de la pointe qu’avec l’ancien échantillonnage (100 premières ms et tout le trait, 60 Hz d’écran), toutes brosses',
    `≤ ancien + ${EPS_CADENCE} px`, `pire écart ajouté ${f2(Math.max(0, latPire))} px (${latOu})`, latPire <= EPS_CADENCE)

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
  // ⚠️ Le Surligneur sur « glisse » et non plus sur « droite » (A38a) : en
  // échantillonnage v2, le dernier échantillon d'une droite arrive souvent au
  // MÊME instant que le précédent — le lissage ne le déplace pas, l'échantillonneur
  // l'écarte comme point confondu, et sa pression n'est jamais lue. La queue de
  // poisson réinjectée y était donc invisible par construction (contre-preuve
  // passée « complaisante » au premier jet d'A38a) ; « glisse » porte trois
  // échantillons nuls qui AVANCENT.
  for (const [kind, forme] of [['highlight', 'glisse'], ['fusain', 'glisse'], ['feutre', 'cercle R20']]) {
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
    const o = optionsRangees(d, true)
    const a = rangeSynthetique(T, GESTES[0], reguliers(240), T.tauLissage(d.defStreamline))
    const b = a.slice()
    for (let i = 0; i < b.length; i += 3) b[i + 1] += 1
    const e1 = ecartMoyen(geo(T, a, o), geo(T, b, o), arcs(T.centerlineFor(a, o)).at(-1))
    j.cas('contre-preuve : l’écart de cadence ne verrait pas un trait décalé de 1 px', `> ${EPS_CADENCE} px`, `${f2(e1)} px`, e1 <= EPS_CADENCE, { contrePreuve: true })
    /**
     * L'ANCIEN ÉCHANTILLONNAGE, sur la même main en Node : les mesures de départ
     * doivent y voir la corde et son coude (A38-1a, A38-3) — sans quoi leur vert
     * sur les traits neufs ne dirait rien.
     */
    const g = GESTES[0]
    const { pts: envoye, iPic } = preparer(g)
    const brut = rangeSynthetique(T, g, reguliers(240), 0)
    const o1 = optionsRangees(d)
    const m1 = mesurer(T, { points: Array.from(brut), opts: o1, brush: optionsVives(o1), envoye, iPic, geste: g, kind: d.kind }, VU[d.kind] === 0)
    j.cas(`contre-preuve : sur l’ANCIEN échantillonnage (${d.title}, ${g.forme}, en Node), A38-1a et A38-3 ne verraient ni coude ni corde`,
      `crans du départ > 0 ou corde > ${CORDE_MIN} px`, `${m1.cransDepart} crans (creux ${f2(m1.cransDepartMax)}), corde ${f2(m1.corde)} px`,
      m1.cransDepart === 0 && m1.corde <= Math.max(CORDE_MIN, 1.5 * m1.pasBrut), { contrePreuve: true })
    /**
     * A38-3b doit VOIR un bulbe : le profil v2 du même trait, dont les deux disques
     * à une demi-taille de la pose reçoivent le rayon d'une longueur parcourue
     * gonflée (ce que faisait l'ancien début de `getStrokePoints`) et débordent la
     * pose d'1 px. Deux, pas un : la ligne centrale passe par les MILIEUX des
     * paires, un seul disque gonflé y est moyenné avec ses voisins (mesuré au
     * premier jet : 8,36 rendu 7,00, rien derrière la pose). Rendu tel quel
     * (`bakedRadius`), il doit dépasser le modèle.
     */
    const prof = T.bakeRadius(a, o)
    let kb = 1
    while (kb + 2 < prof.length / 3 && Math.hypot(prof[3 * kb] - prof[0], prof[3 * kb + 1] - prof[1]) < o.size / 2) kb++
    const bulbe = prof.slice()
    for (const k of [kb, kb + 1]) bulbe[3 * k + 2] = Math.hypot(prof[3 * k] - prof[0], prof[3 * k + 1] - prof[1]) + prof[2] + 1
    const ub = directionPose(a)
    const surModele = encreArriere(T, bulbe, { ...o, bakedRadius: true }, ub) - Math.max(encreArriere(T, densifier(a), o, ub), prof[2])
    j.cas(`contre-preuve : A38-3b ne verrait pas un BULBE (${d.title}, ${g.forme} : les deux disques à une demi-taille de la pose, au rayon qui déborde la pose d’1 px)`,
      `> ${DEBORD_MAX} px`, `${f2(surModele)} px au-delà du modèle`, surModele <= DEBORD_MAX, { contrePreuve: true })
    // A38-5 : un lissage dix fois plus long doit éloigner l'encre de la pointe.
    const o2 = optionsVives(optionsRangees(d, true))
    const tau = T.tauLissage(d.defStreamline)
    const lent = ecartPointe(T, rangeSynthetique(T, g, reguliers(240), 10 * tau), o2)
    const juste = ecartPointe(T, rangeSynthetique(T, g, reguliers(240), tau), o2)
    j.cas('contre-preuve : un lissage dix fois plus long passerait A38-5 (l’encre ne s’éloignerait pas de la pointe)', `> ${EPS_CADENCE} px de plus`,
      `tout le trait ${f2(juste.tout)} → ${f2(lent.tout)} px`, lent.tout - juste.tout <= EPS_CADENCE, { contrePreuve: true })
  }

  /* ── le témoin ── */
  if (URL_TEMOIN === null) {
    j.nonJoue('A38-1a/1b crans du départ et des arrondis sous le TÉMOIN', 'BANC_TEMOIN_URL absent')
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
    const memeEchantillonnage = tem.servi.v2 === corpus.servi.v2
    /**
     * (A38-1) LES CRANS DU TÉMOIN, mêmes gestes, même instrument (normale
     * continue) : l'arbre doit être SOUS lui en nombre ET en creux, au départ
     * comme dans les arrondis. Ses traits sont rendus par ce tessellateur-ci, à
     * leurs options (l'ancien échantillonnage y passe par le chemin d'avant, au
     * bit — c'est la géométrie que le témoin montre).
     */
    {
      const TO = tem.filter((c) => {
        const p = c.points, n = p.length / 3
        return Math.hypot(p[3 * (n - 1)] - p[0], p[3 * (n - 1) + 1] - p[1]) >= 3 * c.opts.size
      })
      let dT = 0, aT = 0, dMaxT = 0, aMaxT = 0
      for (const c of TO) {
        const k = cransA38(T, Float32Array.from(c.points), c.opts, c.iPic)
        dT += k.cransDepart
        aT += k.cransArrondis
        if (k.cransDepartMax > dMaxT) dMaxT = k.cransDepartMax
        if (k.cransArrondisMax > aMaxT) aMaxT = k.cransArrondisMax
      }
      const dA = MO.reduce((a, x) => a + x.m.cransDepart, 0), aA = MO.reduce((a, x) => a + x.m.cransArrondis, 0)
      const dMaxA = max(MO, 'cransDepartMax'), aMaxA = max(MO, 'cransArrondisMax')
      j.cas(`A38-1a crans du DÉPART sous le TÉMOIN en nombre ET en creux (mêmes gestes, normale continue) — ${quels}`, `≤ ${dT} crans · creux ≤ ${f2(dMaxT)}`,
        `${dA} crans (${MO.length} traits) · creux max ${f2(dMaxA)} — témoin ${dT} (${TO.length} traits), creux max ${f2(dMaxT)}`, dA <= dT && dMaxA <= dMaxT)
      j.cas(`A38-1b crans des ARRONDIS sous le TÉMOIN en nombre ET en creux (mêmes gestes, normale continue) — ${quels}`, `≤ ${aT} crans · creux ≤ ${f2(aMaxT)}`,
        `${aA} crans · creux max ${f2(aMaxA)} — témoin ${aT}, creux max ${f2(aMaxT)}`, aA <= aT && aMaxA <= aMaxT)
    }
    let positions = 0, horsZero = 0, zeros = 0, tenus = 0, inclus = 0, bout = 0, n = 0, nN = 0
    const fautes = []
    for (const c of memeEchantillonnage ? corpus : []) {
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
    if (memeEchantillonnage) {
      j.cas('témoin : POSITIONS rangées identiques AU BIT, toutes brosses', `${corpus.length}/${corpus.length}`,
        `${positions}/${n}${fautes.length ? ' — ' + fautes.slice(0, 4).join(', ') : ''}`, positions === corpus.length && n === corpus.length)
      j.cas('témoin : CANAL rangé identique AU BIT hors des échantillons à pression nulle (brosses neutres)', `${nN}/${nN}`,
        `${horsZero}/${nN}`, horsZero === nN && nN > 0)
      j.cas('témoin : l’arbre range à chaque échantillon nul la pression du précédent (brosses neutres)', `${zeros}/${zeros}`,
        `${tenus}/${zeros}`, tenus === zeros && zeros > 0)
      j.cas('témoin : l’encre de l’arbre est INCLUSE dans celle du témoin — le correctif ne fait que retirer (brosses neutres)', `${nN}/${nN}`, `${inclus}/${nN}`, inclus === nN && nN > 0)
      j.cas('témoin : les pixels qui diffèrent sont tous au BOUT du trait, ≤ 2 × rayon max + 3 px du dernier point (brosses neutres)', `${nN}/${nN}`, `${bout}/${nN}`, bout === nN && nN > 0)
    } else {
      /**
       * TÉMOIN À L'ANCIEN ÉCHANTILLONNAGE, ARBRE AU NOUVEAU (A38a) : les positions
       * rangées diffèrent par construction (lissées à la saisie), les égalités
       * d'A37 ne s'appliquent pas. Le témoin sert alors de contre-preuve : sur de
       * VRAIS traits de navigateur de l'ancien échantillonnage, la mesure de la
       * corde de départ (A38-3) doit voir ce que l'arbre n'a plus.
       */
      j.note(`témoin à l’échantillonnage ${tem.servi.v2 ? 'v2' : 'ancien'}, arbre au ${corpus.servi.v2 ? 'v2' : 'ancien'} : positions lissées à la saisie d’un côté seulement, les égalités d’A37 ne s’appliquent pas`)
      let cordesT = 0, ouvertsT = 0, pireT = 0, bulbesT = 0, rondsT = 0, pireBulbeT = 0, ouBulbeT = ''
      for (const c of tem) {
        const p = Float32Array.from(c.points)
        const N = p.length / 3
        if (Math.hypot(p[3 * (N - 1)] - p[0], p[3 * (N - 1) + 1] - p[1]) < 3 * c.opts.size) continue
        ouvertsT++
        const prof = T.bakeRadius(p, c.opts)
        const corde = Math.hypot(prof[3] - prof[0], prof[4] - prof[1])
        let pas = 0
        for (let i = 1; i < Math.min(N, 6); i++) pas = Math.max(pas, Math.hypot(p[3 * i] - p[3 * i - 3], p[3 * i + 1] - p[3 * i - 2]))
        if (corde > Math.max(CORDE_MIN, 1.5 * pas)) cordesT++
        if (corde > pireT) pireT = corde
        // (A38-3b) le bulbe, au-delà du modèle, sur les embouts ronds
        const u = directionPose(p)
        if (c.opts.tip === 'flat' || !u) continue
        rondsT++
        const cl = T.centerlineFor(p, c.opts)
        const sur = encreArriere(T, p, c.opts, u, geo(T, p, c.opts), cl) -
          Math.max(encreArriere(T, densifier(p), { ...c.opts, echantillonnage: 2 }, u), cl.r[0])
        if (sur > DEBORD_MAX) bulbesT++
        if (sur > pireBulbeT) { pireBulbeT = sur; ouBulbeT = `${c.titre}, ${c.geste.forme}` }
      }
      j.cas('contre-preuve : sur le TÉMOIN (ancien échantillonnage, vrais traits de navigateur), A38-3 ne verrait aucune corde de départ',
        `> 0 trait sur ${ouvertsT}`, `${cordesT}/${ouvertsT} traits, corde jusqu’à ${f2(pireT)} px`, cordesT === 0, { contrePreuve: true })
      j.cas('contre-preuve : sur le TÉMOIN, A38-3b ne verrait aucun BULBE (encre en arrière de la pose au-delà du modèle, embouts ronds)',
        `> 0 trait sur ${rondsT}`, `${bulbesT}/${rondsT} traits, jusqu’à ${f2(pireBulbeT)} px (${ouBulbeT})`, bulbesT === 0, { contrePreuve: true })
    }
    if (!tem.servi.pressionDe) {
      j.cas('contre-preuve : sur le TÉMOIN, le pinceau de masque ne remonterait pas au lever (le même geste doit y montrer le repli 0,5)',
        'remontée > 0', dire(tem.masque), !tem.masque.premisse || apresPic(tem.masque.r) === 0, { contrePreuve: true })
    } else {
      j.note(`témoin postérieur à A37 (lecteur de pression unique) : son pinceau de masque ne remonte plus — ${dire(tem.masque)} ; la contre-preuve A37-d ne s’y joue pas`)
    }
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
