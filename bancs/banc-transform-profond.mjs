/**
 * BANC — LES TRANSFORMATIONS D'UNE SÉLECTION EN ZOOM PROFOND (dettes B13 et
 * B16 de `docs/dettes-zoom-phase2.md` ; P0 de la feuille de route, mandat de
 * Reda : « les outils de transformation en zoom profond »).
 *
 * Le défaut : les instruments de la boîte de sélection — le cadre et ses
 * poignées (`drawSelectionBox`, `handlePositions`), la bulle d'angle
 * (`showXformAngle`), « Recentrer » (`recentrerSelection` → `fitTo`),
 * l'aperçu d'une découpe au lasso (`layoutPreviewOf`) et le mesh d'un trait
 * pendant un geste de poignée (`layoutStrokeXform`) — projetaient depuis la
 * RACINE des grandeurs qui sont dans les unités du NŒUD des traits
 * sélectionnés. En profondeur : cadre et poignées à ~10¹⁴ px, donc ni rotation
 * ni échelle ; « Recentrer » qui envoie la caméra à 2³² de sa place ; et une
 * découpe au lasso qui remplace le trait par un aperçu posé hors de l'écran —
 * l'ENCRE DISPARAÎT.
 *
 * ═══════════════ CE QU'IL MESURE, ET POURQUOI CE PROTOCOLE-LÀ ═══════════════
 *
 * LE MÊME DÉCOR, LES MÊMES GESTES D'ÉCRAN, À CHAQUE PALIER : un trait vertical
 * T (la cible des poignées) et un horizontal C (la cible du lasso). Paliers :
 * ×1 et ×10⁶ (racine), ×10¹² (étage 1), ×10²⁰ (étage 2) ; puis trois décors de
 * nœuds — À CHEVAL (de l'encre à la racine, T et C dans l'étage 1 : la sélection
 * vit dans UN nœud, l'écran en montre deux), ANCÊTRE (T et C dans l'étage 1, la
 * caméra descendue dans l'étage 2 : la boîte se projette par la chaîne, et
 * « Recentrer » saute d'étage) et ANCÊTRE RACINE (T et C à la racine, caméra
 * dans l'étage 1 : le chemin d'avant, qui doit rester vert sur HEAD).
 *
 * TOUT SE DÉRIVE DU DOCUMENT (n°48) : la place attendue du cadre est la bbox du
 * trait projetée depuis SON nœud par la triade du rendu (`noeudVersEcran`,
 * jamais `worldToScreenX`, qui part de la racine) ; l'angle et l'échelle se
 * mesurent sur les POINTS du trait, dans ses unités ; « l'encre est là » se
 * prouve au PIXEL (`__encre.pick`, le composite à l'écran), après de vraies
 * millisecondes (le fondu court sur l'horloge réelle, n°41/46).
 *
 * LES ORACLES, par palier :
 *  1. les poignées (`__encre.poignees()`, ce que le moteur hit-teste) sont là
 *     où le document met la boîte, à 0,5 px ; et on les VOIT : le nœud bleu de
 *     droite et le vert de rotation, au pixel ;
 *  2. rotation par la poignée verte : +30° mesurés sur le document, longueur
 *     inchangée ; PENDANT le geste la bulle d'angle est au-dessus du haut
 *     tourné de la boîte et l'encre suit la matrice (pixels, le mesh posé par
 *     `layoutStrokeXform`) ;
 *  3. ⌘Z / ⇧⌘Z (n°41) : annuler rend le document au BIT et l'encre à sa place
 *     (l'endroit tourné redevient papier), rétablir rend l'image tournée
 *     IDENTIQUE au pixel ;
 *  4. échelle par le coin : ×1,5 mesuré sur le document, ⌘Z / ⇧⌘Z au bit ;
 *  5. découpe au lasso de C : l'APERÇU est visible à sa place (les deux parts,
 *     au pixel — c'est B16) ; le morceau intérieur se SAISIT et se glisse, les
 *     deux morceaux restent visibles, chacun à sa place ; ⌘Z rend C entier au
 *     pixel, ⇧⌘Z les morceaux au pixel ;
 *  6. découpe puis ROTATION par la poignée (le geste qui passe par
 *     `startXform` sur une sélection faite de la seule découpe en attente) :
 *     le morceau intérieur tourne de +30°, l'extérieur ne bouge pas ;
 *  7. « Recentrer » : T au centre de la fenêtre, à la hauteur utile (marge de
 *     5 %), encre visible ;
 *  8. (décor à cheval) une sélection À CHEVAL sur deux nœuds (⌘A) : ni cadre ni
 *     poignées ; l'état est DIT À LA FORMATION (le toast de ⌘A le porte) et
 *     TENU (les contrôles de la boîte grisés, leur raison en titre) ; un
 *     contrôle grisé n'agit pas (cliqué au pointeur) ; un tap sur un trait le
 *     prend seul, avec son cadre, sans qu'aucun toast dise le contraire ;
 *  9. (décor ancêtre racine) la même sélection qui PERD son seul trait de
 *     l'autre nœud par ⌘Z : la boîte revient et la barre redevient active ;
 * 10. (×10¹²) la MOLETTE sous une poignée tenue, jusqu'à remonter au-dessus du
 *     nœud de T : le geste est abandonné et le dit, ni bulle périmée ni encre
 *     figée, et le relâché ne commet rien.
 * Contre-preuves : l'oracle de poignées doit TOMBER sur une boîte décalée de
 * 3 px, et l'oracle d'angle lu sur C, que le geste n'a pas touché — deux
 * contre-preuves qui tombent sur HEAD comme sur le correctif (une rotation
 * « attendue nulle » passait sur HEAD, où rien ne tourne : banc complaisant au
 * premier run).
 *
 * MESURÉ (tranche B13 + B16, 30/09, bases 49d184a et 2148999, chiffres
 * identiques) : HEAD 129 OK · 47 KO (×1 et ×10⁶ verts ; ancêtre racine vert
 * sauf le cas 9) ; premier jet (toast au posé, sans abandon) 184 OK · 8 KO
 * (cas 8, 9 et 10) ; correctif 192 OK · 0 KO · 14 contre-preuves · 2 non joués
 * (A42), idem en `?legacy=1`. Depuis A42/A52 (lasso dans les unités du nœud de
 * la caméra, `banc:lasso-profond`), la découpe au lasso se JOUE aussi à ×10²⁰
 * et dans l'étage 2 : base 5082b01 202 OK · 1 KO (la découpe à ×10²⁰), correctif
 * A42 210 OK · 0 KO · 14 contre-preuves.
 *
 * A105 (09/11) : la barre Sélection à deux étages (+31 px) atteint le BOUT de
 * l'échelle des décors ancêtre — la prémisse « tout le chemin libre » tombait
 * (179 OK · 5 KO) alors que la poignée était libre. Le glissé d'une poignée
 * exige désormais sa poignée libre (`obstacleGlisse`) et l'ARRIVÉE est un
 * oracle (la poignée tirée n'est pas couverte) : sur 42a793b, 214 OK · 3 KO
 * (molette ×10¹², anciens) · 16 contre-preuves.
 *
 * Le banc referme le chemin (Échap) après tout lasso — il le faisait contre le
 * plantage d'A52 (un chemin ouvert puis un zoom vers ×10¹⁸), corrigé depuis ;
 * la sortie reste la sienne.
 *
 * ⚠️ Un geste qui n'a RIEN écrit (HEAD en profondeur) n'est pas suivi de son
 * ⌘Z : annuler déferait le DÉCOR (la naissance de C) et contaminerait les cas
 * suivants — ces ⌘Z/⇧⌘Z sont déclarés NON JOUÉS, l'échec du geste étant déjà
 * compté par l'oracle du document.
 *
 * Coût (notes, pas oracles — le chiffre que la garde d'A9 demandait de voir) :
 * appels à `camera.table.chaine()` par frame au repos, sélection vivante moins
 * sélection vide — zéro attendu dans le cas courant (sélection dans le nœud de
 * la caméra), une poignée par frame quand la sélection vit dans un ANCÊTRE.
 *
 * La sélection d'un trait se fait au TAP à tous les paliers (il vise par
 * `noeudsActifs()`) ; la découpe, au lasso — le lasso était INERTE à ×10²⁰ et
 * dans l'étage 2 jusqu'à A42.
 *
 * ⚠️ SANS `?seed=` — un semis pose des traits dans le décor. Le contexte
 * Playwright fournit une IndexedDB VIERGE et ÉPHÉMÈRE, sur un port qui n'est
 * pas celui de Reda : son document n'est jamais touché.
 *
 *   ENCRE_URL=http://localhost:5252 npm run banc:transform-profond
 *   ENCRE_URL=http://localhost:5252 BANC_QUERY='?legacy=1' npm run banc:transform-profond
 */

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, cliquerBarreSelection, contour, etat, obstacle, reglerMagnetisme, reglerTaille } from './pilote.mjs'

const W = 1280
const H = 800
/** `BANC_QUERY=?legacy=1` rejoue le banc sur le moteur par mesh individuel
 * (leçon n°27). Jamais `?seed=` : le semis tomberait dans le décor. */
const QUERY = process.env.BANC_QUERY ?? ''

/** Le décor, en px d'écran — IDENTIQUE à chaque palier. */
const TRAIT_T = segment(560, 260, 560, 440, 24, 0.5)
const TRAIT_C = segment(700, 350, 1000, 350, 30, 0.5)
/** Un trait témoin de RACINE pour les décors à cheval (loin de T et C). */
const TRAIT_A = segment(300, 150, 300, 330, 24, 0.5)
/** Le point d'écran vers lequel on zoome entre deux paliers : VIDE au palier
 * d'avant, donc le décor précédent part à ~10⁶× plus loin. */
const ANCRE_ZOOM = [1100, 150]
/** Tolérance de position des instruments, px écran. */
const EPS_PX = 0.5
/** Tolérance d'angle (degrés) et d'échelle (relative), sur le DOCUMENT. */
const EPS_DEG = 0.05
const EPS_ECHELLE = 1e-4
/** Ce que les poignées jouent. */
const ANGLE = Math.PI / 6
const ECHELLE = 1.5
/** Glissé du morceau découpé, px écran. */
const GLISSE_Y = 80
/** `ROT_OFFSET` / `BOXROT_OFFSET` de `main.ts` — les nœuds vert et jaune, px
 * écran au-delà du bord haut / bas. */
const ROT_OFFSET = 28
/** `FIT_MARGE` de `main.ts` : 5 % du plus petit côté, de chaque côté. */
const MARGE_FIT = Math.min(W, H) * 0.05
/** Écart au papier (max des canaux) au-delà duquel un pixel est de l'ENCRE. */
const ENCRE_MIN = 40
/** Couleurs des nœuds de la boîte (theme.ts `ACCENT_GPU`, main.ts `XROT_GREEN`). */
const BLEU = [0x0a, 0x84, 0xff]
const VERT = [0x34, 0xc7, 0x59]

/* ─────────────────────────────── outillage ─────────────────────────────── */

const dodo = async (page, ms = 350) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** Pose le zoom TOTAL visé autour d'un point d'écran — `zoomAtDirect`, le seul
 * écrivain qui exerce la bascule d'étage (une par frame : on attend). */
const poserZoom = async (page, z, [px, py]) => {
  await page.evaluate(
    ([zz, x, y]) => {
      const c = window.__encre.camera
      c.zoomAtDirect(x, y, zz / c.tzoom)
    },
    [z, px, py],
  )
  await dodo(page, 400)
}

const etageCam = (page) => page.evaluate(() => window.__encre.etageCam())

const vivants = (page) =>
  page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => ({ id: s.id, nd: s.nd ?? 0, erase: s.erase === true })))

async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) return gene
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 350)
  return null
}

/**
 * UN TRAIT VU DE L'ÉCRAN — sa bbox et ses deux bouts, projetés depuis SON nœud
 * par la triade du rendu. `joignable: false` = nœud hors de la chaîne de la
 * caméra. Recalculé à chaque appel : aucune sonde d'écran mémorisée (n°46).
 */
const traitEcran = (page, id) =>
  page.evaluate((i) => {
    const E = window.__encre
    const c = E.camera
    const s = E.strokes[i]
    const nd = s.nd ?? 0
    const pt = (wx, wy) => (c.noeudVersEcran(wx, wy, nd) ? [c.ecrX, c.ecrY] : null)
    const n = s.points.length / 3
    const a = pt(s.originX + s.points[0] / s.drawZoom, s.originY + s.points[1] / s.drawZoom)
    const b = pt(s.originX + s.points[(n - 1) * 3] / s.drawZoom, s.originY + s.points[(n - 1) * 3 + 1] / s.drawZoom)
    const nw = pt(s.wx0, s.wy0)
    const se = pt(s.wx1, s.wy1)
    if (a === null || b === null || nw === null || se === null) return { id: i, nd, joignable: false }
    return { id: i, nd, joignable: true, deleted: s.deleted, a, b, x0: nw[0], y0: nw[1], x1: se[0], y1: se[1] }
  }, id)

/** Direction (degrés) et longueur du trait, du premier au dernier point, DANS
 * SES UNITÉS — la vérité du document, sans passer par l'écran. */
const geoDoc = (page, id) =>
  page.evaluate((i) => {
    const s = window.__encre.strokes[i]
    const n = s.points.length / 3
    const ax = s.originX + s.points[0] / s.drawZoom
    const ay = s.originY + s.points[1] / s.drawZoom
    const bx = s.originX + s.points[(n - 1) * 3] / s.drawZoom
    const by = s.originY + s.points[(n - 1) * 3 + 1] / s.drawZoom
    return { deleted: s.deleted, nd: s.nd ?? 0, ang: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI, long: Math.hypot(bx - ax, by - ay) }
  }, id)

/** EMPREINTE du document vivant, AU BIT : ids, nœuds, origines, drawZoom et
 * les octets des points. Deux empreintes égales = le même document. */
const empreinte = (page) =>
  page.evaluate(() => {
    let h = 2166136261
    const mix = (v) => {
      h = Math.imul(h ^ v, 16777619) >>> 0
    }
    const f64 = new Float64Array(1)
    const u32 = new Uint32Array(f64.buffer)
    const f = (x) => {
      f64[0] = x
      mix(u32[0])
      mix(u32[1])
    }
    let n = 0
    for (const s of window.__encre.strokes) {
      if (s.deleted) continue
      n++
      mix(s.id)
      mix(s.nd ?? 0)
      f(s.originX)
      f(s.originY)
      f(s.drawZoom)
      const p = s.points
      if (p instanceof Float32Array) {
        const u = new Uint32Array(p.buffer, p.byteOffset, p.length)
        for (let k = 0; k < u.length; k++) mix(u[k])
      } else for (const v of p) f(v)
    }
    return `${n}:${h.toString(16)}`
  })

/** Pixels du COMPOSITE à l'écran (`__encre.pick`), px entiers. En chemin
 * DIRECT (un calque) le papier y est TRANSPARENT (0,0,0,0) et l'encre sombre
 * du thème (28,28,30,255) : l'écart se lit donc sur les QUATRE canaux — sur la
 * couleur seule, l'encre et le papier ne diffèrent que de 30. */
const pixels = (page, pts) => page.evaluate((l) => l.map(([x, y]) => window.__encre.pick(Math.round(x), Math.round(y))), pts)
const ecart = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2]))
const ecart4 = (p, q) => Math.max(ecart(p, q), Math.abs(p[3] - q[3]))
const estEncre = (p, papier) => ecart4(p, papier) >= ENCRE_MIN
const memesPixels = (a, b) => a.length === b.length && a.every((p, i) => p.every((v, k) => v === b[i][k]))
const rgb = (p) => `(${p.join(',')})`

/** Les boîtes À L'ÉCRAN des traits vivants, par id — la géométrie qu'on voit. */
const boitesVivantes = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const c = E.camera
    const out = []
    for (const s of E.strokes) {
      if (s.deleted) continue
      const nd = s.nd ?? 0
      if (!c.noeudVersEcran(s.wx0, s.wy0, nd)) {
        out.push([s.id, NaN, NaN, NaN, NaN])
        continue
      }
      const x0 = c.ecrX
      const y0 = c.ecrY
      c.noeudVersEcran(s.wx1, s.wy1, nd)
      out.push([s.id, x0, y0, c.ecrX, c.ecrY])
    }
    return out
  })
const ecartBoites = (a, b) => {
  if (a.length !== b.length) return Infinity
  let m = 0
  for (let i = 0; i < a.length; i++) {
    if (a[i][0] !== b[i][0]) return Infinity
    for (let k = 1; k < 5; k++) {
      const d = Math.abs(a[i][k] - b[i][k])
      m = Number.isNaN(d) ? Infinity : Math.max(m, d)
    }
  }
  return m
}

const toastLu = (page) =>
  page.evaluate(() => {
    const t = document.getElementById('toast')
    return { texte: t.textContent ?? '', visible: t.classList.contains('visible') }
  })
const bulleLue = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('xform-angle')
    return { visible: el.style.display === 'block', left: parseFloat(el.style.left), top: parseFloat(el.style.top), texte: el.textContent ?? '' }
  })
const poignees = (page) => page.evaluate(() => window.__encre.poignees())
const selection = (page) => page.evaluate(() => window.__encre.selectionIds())

/** Rotation d'un point d'écran autour de `c` (angle 0 du canevas : l'écran est
 * une similitude du nœud, les angles s'y conservent). */
const tourner = (c, p, t) => [c[0] + (p[0] - c[0]) * Math.cos(t) - (p[1] - c[1]) * Math.sin(t), c[1] + (p[0] - c[0]) * Math.sin(t) + (p[1] - c[1]) * Math.cos(t)]
const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
const r2 = (v) => (Number.isFinite(v) ? +v.toFixed(3) : String(v))
const pt2 = (p) => (p === null || p === undefined ? 'null' : `(${r2(p[0])}, ${r2(p[1])})`)
const surEcran = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H

/**
 * VIDE LA SÉLECTION (Échap) et REVIENT à l'outil de sélection, mode lasso :
 * Échap sans sélection peut QUITTER l'outil (motif Procreate) — le tap suivant
 * DESSINERAIT alors un point au lieu de sélectionner (mesuré au premier run :
 * sélection vide, et ⌘A ramassait le point). Même garde que
 * `banc:snap-profond` : on LIT l'outil au lieu de supposer l'effet de la touche.
 */
async function deselectionner(page) {
  await page.keyboard.press('Escape')
  await dodo(page, 400)
  if ((await etat(page)).outilModele !== 'lasso') await choisirOutil(page, 'selection')
  if ((await page.evaluate(() => window.__encre.tools.selMode)) !== 'lasso') await choisirModeSelection(page, 'lasso')
}
async function annuler(page) {
  await page.keyboard.press('Meta+z')
  await dodo(page, 400)
  await deselectionner(page)
}
async function retablir(page) {
  await page.keyboard.down('Meta')
  await page.keyboard.down('Shift')
  await page.keyboard.press('z')
  await page.keyboard.up('Shift')
  await page.keyboard.up('Meta')
  await dodo(page, 400)
  await deselectionner(page)
}

/**
 * INSTRUMENT DE COÛT (repris de `banc:snap-profond`) : compte les appels à
 * `camera.table.chaine()` — l'allocation que la projection par un nœud AUTRE
 * que celui de la caméra paie. Notes, pas oracles.
 */
const armerCompteurChaine = (page) =>
  page.evaluate(() => {
    if (window.__chaine) return
    const t = window.__encre.camera.table
    const orig = t.chaine
    window.__chaine = { n: 0 }
    t.chaine = function (a, b) {
      window.__chaine.n++
      return orig.call(this, a, b)
    }
  })
const chaineParFrame = async (page, nb = 20) => {
  const a = await page.evaluate(() => window.__chaine.n)
  await frame(page, nb)
  const b = await page.evaluate(() => window.__chaine.n)
  return (b - a) / nb
}

/* ─────────────────────────────── un décor ─────────────────────────────── */

const TRAITS = { T: TRAIT_T, C: TRAIT_C, A: TRAIT_A }

/** Trace les traits demandés là où regarde la caméra, et rend leurs ids — ou
 * `null` après avoir dit pourquoi. Tous doivent NAÎTRE dans le nœud de la caméra. */
async function planterDecor(page, cdp, j, nom, { etage, traits = ['T', 'C'] }) {
  const cam = await etageCam(page)
  const camOk = cam.etage === etage
  j.cas(
    `${nom} · prémisse — la caméra est à l'étage ${etage}`,
    `étage ${etage}`,
    `node ${cam.node} · étage ${cam.etage} · zoom total ${cam.zoomTotal.toExponential(3)} · zoom local ${cam.zoomLocal.toExponential(3)}`,
    camOk,
  )
  if (!camOk) return null
  const avant = new Set((await vivants(page)).map((t) => t.id))
  await choisirOutil(page, 'technique')
  await reglerTaille(page, 9)
  const obs = []
  for (const n of traits) obs.push(await tracer(page, cdp, TRAITS[n]))
  const neufs = (await vivants(page)).filter((t) => !avant.has(t.id))
  const gene = obs.find((o) => o !== null) ?? null
  const ok = gene === null && neufs.length === traits.length && neufs.every((t) => t.nd === cam.node && !t.erase)
  j.cas(
    `${nom} · prémisse — ${traits.join(', ')} NAISSENT dans le nœud de la caméra`,
    `${traits.length} traits neufs, tous à nd = ${cam.node}`,
    gene !== null ? `OBSTACLE : ${gene}` : `${neufs.length} neuf(s) · nd ${JSON.stringify(neufs.map((t) => t.nd))}`,
    ok,
  )
  if (!ok) return null
  const ids = {}
  traits.forEach((n, i) => (ids[n] = neufs[i].id))
  return ids
}

/**
 * LA PRÉMISSE D'UN GLISSÉ DE POIGNÉE (A105). Son DÉPART — la poignée — doit
 * être libre ; le reste du chemin peut passer sous la barre de sélection : le
 * posé sur la poignée CAPTURE le pointeur (`surface.setPointerCapture`, main.ts,
 * avant `startXform`), si bien que tout le glissé va au canvas quoi qu'il
 * survole ; `.geste` (posée par le ticker, une frame après) et le repli de
 * l'anti-vol (U11) ne servent qu'à l'œil. Exiger tout le chemin libre AVANT le
 * geste confondait une barre que la pointe va traverser avec une barre qui
 * prend la pointe : à deux étages
 * (ac60850, +31 px), la barre atteint le BOUT de l'échelle du décor ancêtre,
 * pas sa poignée. Ce que la barre ne doit jamais faire — couvrir la poignée
 * tirée — est mesuré APRÈS le geste, à son point d'arrivée.
 */
async function obstacleGlisse(page, pts) {
  const depart = await obstacle(page, [pts[0]])
  if (depart !== null) return depart
  const k = Math.min(pts.length, 12)
  const echantillon = []
  for (let i = 0; i < k; i++) echantillon.push(pts[Math.round((i * (pts.length - 1)) / Math.max(1, k - 1))])
  return page.evaluate((liste) => {
    for (const [x, y] of liste) {
      const el = document.elementFromPoint(x, y)
      if (el === null) return `(${x}, ${y}) : hors fenêtre`
      if (el.tagName !== 'CANVAS' && el.closest('#selection-bar') === null) {
        return `(${x}, ${y}) : ${el.tagName}${el.id ? '#' + el.id : ''} couvre le canvas`
      }
    }
    return null
  }, echantillon.map(([x, y]) => [Math.round(x), Math.round(y)]))
}

/** Sélectionne un trait d'un TAP sur son encre (le tap vise par
 * `noeudsActifs()` et marche à tout palier). */
async function tapSur(page, cdp, j, nom, id, p) {
  await deselectionner(page)
  const g = await tracer(page, cdp, [[p[0], p[1], 0.5]])
  const ids = await selection(page)
  const ok = g === null && ids.length === 1 && ids[0] === id
  j.cas(`${nom} — le trait est seul sélectionné (tap sur son encre)`, `sélection = [${id}]`, g !== null ? `OBSTACLE : ${g}` : `sélection ${JSON.stringify(ids)}`, ok)
  return ok
}

/**
 * LES ORACLES D'UN PALIER, sur les traits `idT` et `idC` déjà posés.
 * `lasso: false` déclare la découpe NON JOUÉE (A42).
 */
async function jouerPalier(page, cdp, j, nom, { idT, idC, lasso, cout = false }) {
  const cas = j.cas.bind(j)
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  await deselectionner(page)
  const papier = (await pixels(page, [[1200, 560]]))[0]
  const T0 = await traitEcran(page, idT)
  if (!T0.joignable) {
    cas(`${nom} · prémisse — T est joignable depuis la caméra`, 'nœud dans la chaîne', `nd ${T0.nd} injoignable`, false)
    return
  }
  const c = [(T0.x0 + T0.x1) / 2, (T0.y0 + T0.y1) / 2]
  const P1 = lerp(T0.a, T0.b, 0.2) // une sonde sur l'axe de T, côté haut
  const P1r = tourner(c, P1, ANGLE)
  const pxT0 = await pixels(page, [P1, P1r])
  cas(
    `${nom} · prémisse — l'encre de T est sous la sonde, l'endroit tourné est du papier`,
    `encre ${rgb(papier)} ≠ ; papier`,
    `sonde ${rgb(pxT0[0])} · tournée ${rgb(pxT0[1])} · papier ${rgb(papier)}`,
    estEncre(pxT0[0], papier) && !estEncre(pxT0[1], papier),
  )
  const E0 = await empreinte(page)
  const g0 = await geoDoc(page, idT)
  const gC0 = await geoDoc(page, idC)
  const tap = lerp(T0.a, T0.b, 0.25)

  /* ── 1. le cadre et les poignées, À L'ÉCRAN ── */
  if (!(await tapSur(page, cdp, j, `${nom} · prémisse`, idT, tap))) return
  const att = {
    nw: [T0.x0, T0.y0],
    se: [T0.x1, T0.y1],
    n: [c[0], T0.y0],
    e: [T0.x1, c[1]],
    rotate: [c[0], T0.y0 - ROT_OFFSET],
  }
  const p = await poignees(page)
  const erreurPoignees = (decalage) =>
    p === null ? Infinity : Math.max(...Object.keys(att).map((k) => Math.hypot(p[k][0] - att[k][0] - decalage, p[k][1] - att[k][1])))
  cas(
    `${nom} · cadre — les poignées sont là où le document met la boîte`,
    `nw ${pt2(att.nw)} · se ${pt2(att.se)} · rotation ${pt2(att.rotate)} (± ${EPS_PX} px)`,
    p === null ? 'aucune poignée (null)' : `nw ${pt2(p.nw)} · se ${pt2(p.se)} · rotation ${pt2(p.rotate)} · écart max ${r2(erreurPoignees(0))} px`,
    erreurPoignees(0) < EPS_PX,
  )
  j.cas(
    `${nom} · cadre — l'oracle doit TOMBER sur une boîte décalée de 3 px`,
    `écart < ${EPS_PX} px`,
    `écart ${r2(erreurPoignees(3))} px`,
    erreurPoignees(3) < EPS_PX,
    { contrePreuve: true },
  )
  const pxNoeuds = await pixels(page, [att.e, att.rotate])
  cas(
    `${nom} · cadre — on VOIT le nœud bleu de droite et le vert de rotation (pixels)`,
    `bleu ${rgb(BLEU)} et vert ${rgb(VERT)} (± 24)`,
    `droite ${rgb(pxNoeuds[0])} · rotation ${rgb(pxNoeuds[1])}`,
    ecart(pxNoeuds[0], BLEU) <= 24 && ecart(pxNoeuds[1], VERT) <= 24,
  )
  if (cout) {
    const avec = await chaineParFrame(page)
    await deselectionner(page)
    const sans = await chaineParFrame(page)
    j.note(`${nom} · coût : table.chaine() par frame au repos — sélection vivante ${avec}, sélection vide ${sans}, part de la boîte ${r2(avec - sans)}`)
    if (!(await tapSur(page, cdp, j, `${nom} · prémisse (reprise)`, idT, tap))) return
  }

  /* ── 2. rotation par la poignée verte (bulle, encre qui suit, document) ── */
  const arc = []
  for (let k = 0; k <= 12; k++) arc.push([...tourner(c, att.rotate, (ANGLE * k) / 12), 0.5])
  const geneRot = await obstacle(page, arc)
  if (geneRot !== null) {
    cas(`${nom} · rotation — prémisse : le geste est sur le canvas`, 'aucun obstacle', geneRot, false)
    return
  }
  await geste(cdp, arc, { sansRelache: true })
  await frame(page, 3)
  await dodo(page, 150)
  const bulle = await bulleLue(page)
  const nR = tourner(c, att.n, ANGLE)
  const bulleAtt = [nR[0], nR[1] - 40]
  cas(
    `${nom} · rotation — la bulle d'angle est au-dessus du haut TOURNÉ de la boîte`,
    `« 30° » à ${pt2(bulleAtt)} (± ${EPS_PX} px)`,
    `${bulle.visible ? 'visible' : 'cachée'} « ${bulle.texte} » à ${pt2([bulle.left, bulle.top])}`,
    bulle.visible && bulle.texte === '30°' && Math.hypot(bulle.left - bulleAtt[0], bulle.top - bulleAtt[1]) < EPS_PX,
  )
  const pxVol = await pixels(page, [P1r, P1])
  cas(
    `${nom} · rotation — PENDANT le geste l'encre suit la matrice (pixels)`,
    'encre à l’endroit tourné, papier à l’ancien',
    `tourné ${rgb(pxVol[0])} · ancien ${rgb(pxVol[1])}`,
    estEncre(pxVol[0], papier) && !estEncre(pxVol[1], papier),
  )
  const fin = arc[arc.length - 1]
  await relacher(cdp, fin[0], fin[1], 'pen')
  await dodo(page, 400)
  const gR = await geoDoc(page, idT)
  const dAng = gR.ang - g0.ang
  cas(
    `${nom} · rotation — le DOCUMENT a tourné de +30°, longueur inchangée`,
    `Δ angle 30° (± ${EPS_DEG}) · longueur ×1 (± 1e-6)`,
    `Δ angle ${r2(dAng)}° · longueur ×${(gR.long / g0.long).toPrecision(9)}`,
    Math.abs(dAng - 30) < EPS_DEG && Math.abs(gR.long / g0.long - 1) < 1e-6,
  )
  // Contre-preuve : le MÊME instrument, lu sur C (que rien n'a touché), doit
  // dire non — sur HEAD comme sur le correctif.
  const dAngC = (await geoDoc(page, idC)).ang - gC0.ang
  j.cas(`${nom} · rotation — l'oracle doit TOMBER sur C, que le geste n'a pas touché`, `Δ angle 30° (± ${EPS_DEG})`, `Δ angle de C ${r2(dAngC)}°`, Math.abs(dAngC - 30) < EPS_DEG, {
    contrePreuve: true,
  })
  await deselectionner(page)
  const Erot = await empreinte(page)
  const pxRot = await pixels(page, [P1, P1r])

  /* ── 3. ⌘Z → blanc → ⇧⌘Z (n°41) ── */
  // Un geste qui n'a rien écrit n'a rien à annuler : ⌘Z déferait le DÉCOR (la
  // naissance de C) et contaminerait tout ce qui suit. Son échec est déjà
  // compté par l'oracle du document juste au-dessus.
  if (Erot === E0) {
    j.nonJoue(`${nom} · ⌘Z / ⇧⌘Z de la rotation`, 'la rotation n’a rien écrit dans le document — annuler déferait le décor')
  } else {
    await annuler(page)
    const Eu = await empreinte(page)
    const pxU = await pixels(page, [P1, P1r])
    cas(
      `${nom} · ⌘Z — le document revient AU BIT, l'endroit tourné redevient papier`,
      `empreinte ${E0} ; encre à la sonde, papier à l’endroit tourné`,
      `empreinte ${Eu} · sonde ${rgb(pxU[0])} · tourné ${rgb(pxU[1])}`,
      Eu === E0 && estEncre(pxU[0], papier) && !estEncre(pxU[1], papier),
    )
    await retablir(page)
    const Er = await empreinte(page)
    const pxR = await pixels(page, [P1, P1r])
    cas(
      `${nom} · ⇧⌘Z — la rotation revient au BIT, et au PIXEL`,
      `empreinte ${Erot} · pixels ${pxRot.map(rgb).join(' ')}`,
      `empreinte ${Er} · pixels ${pxR.map(rgb).join(' ')}`,
      Er === Erot && memesPixels(pxR, pxRot),
    )
    await annuler(page)
  }

  /* ── 4. échelle par le coin se ── */
  if (!(await tapSur(page, cdp, j, `${nom} · échelle · prémisse`, idT, tap))) return
  const bout = lerp(att.nw, att.se, ECHELLE)
  const cheminEch = segment(att.se[0], att.se[1], bout[0], bout[1], 12, 0.5)
  const geneEch = await obstacleGlisse(page, cheminEch)
  if (geneEch !== null) {
    cas(`${nom} · échelle — prémisse : la poignée est sur le canvas, le chemin aussi (ou sous la barre, qui s'efface au geste)`, 'aucun obstacle', geneEch, false)
    return
  }
  await geste(cdp, cheminEch)
  await dodo(page, 400)
  // `elementFromPoint` ignore un élément en `pointer-events: none` : une barre
  // restée `.geste` après le relâché couvrirait la poignée sans qu'il la voie.
  const geneBout = await obstacle(page, [bout])
  const gesteColle = await page.evaluate(() => document.getElementById('selection-bar').classList.contains('geste'))
  cas(
    `${nom} · échelle — la poignée tirée n'est pas couverte à l'arrivée (la barre lui cède la place, et n'est plus en geste)`,
    'aucun obstacle · barre hors geste',
    `${geneBout ?? 'aucun obstacle'} · ${gesteColle ? 'barre ENCORE en geste' : 'barre hors geste'}`,
    geneBout === null && !gesteColle,
  )
  // Contre-preuve : la barre DÉPLIÉE de force (le temps d'une lecture, dans la
  // même tâche — le ticker ne la voit pas) doit couvrir ce point quand il est
  // dans sa bande ; sinon l'oracle ci-dessus ne verrait pas une barre qui ne
  // se replie plus. Hors de la bande (×1, ×10⁶), rien à contre-prouver.
  const forcee = await page.evaluate(([x, y]) => {
    const b = document.getElementById('selection-bar')
    const r0 = b.classList.contains('repliee')
    b.classList.remove('repliee')
    const r = b.getBoundingClientRect()
    const dans = y >= r.top && y <= r.bottom && x >= r.left && x <= r.right
    const el = document.elementFromPoint(x, y)
    if (r0) b.classList.add('repliee')
    return { dans, couvre: el !== null && el.closest('#selection-bar') !== null }
  }, [Math.round(bout[0]), Math.round(bout[1])])
  if (forcee.dans) {
    j.cas(`${nom} · échelle — la barre dépliée de force COUVRE la poignée tirée (l'oracle d'arrivée la verrait)`, 'doit tomber : point libre',
      JSON.stringify(forcee), !forcee.couvre, { contrePreuve: true })
  }
  const gE = await geoDoc(page, idT)
  cas(
    `${nom} · échelle — le DOCUMENT a grandi de ×${ECHELLE}, sans tourner`,
    `longueur ×${ECHELLE} (± ${EPS_ECHELLE}) · Δ angle 0 (± ${EPS_DEG})`,
    `longueur ×${(gE.long / g0.long).toPrecision(7)} · Δ angle ${r2(gE.ang - g0.ang)}°`,
    Math.abs(gE.long / g0.long - ECHELLE) < EPS_ECHELLE && Math.abs(gE.ang - g0.ang) < EPS_DEG,
  )
  await deselectionner(page)
  const Eech = await empreinte(page)
  if (Eech === E0) {
    j.nonJoue(`${nom} · ⌘Z / ⇧⌘Z de l'échelle`, 'l’échelle n’a rien écrit dans le document — annuler déferait le décor')
  } else {
    await annuler(page)
    const Eeu = await empreinte(page)
    await retablir(page)
    const Eer = await empreinte(page)
    cas(`${nom} · échelle — ⌘Z puis ⇧⌘Z au BIT`, `⌘Z ${E0} · ⇧⌘Z ${Eech}`, `⌘Z ${Eeu} · ⇧⌘Z ${Eer}`, Eeu === E0 && Eer === Eech)
    await annuler(page)
  }

  /* ── 5 et 6. la découpe au lasso de C (B16) ── */
  if (!lasso) {
    j.nonJoue(`${nom} · découpe au lasso (aperçu, morceaux, ⌘Z/⇧⌘Z, rotation de la découpe)`, 'lasso à main levée INERTE à ce zoom (constat A42, hors tranche) — la sélection y passe par le tap')
  } else {
    await jouerDecoupe(page, cdp, j, nom, { idC, papier, E0 })
  }

  /* ── 7. « Recentrer » ── */
  if (!(await tapSur(page, cdp, j, `${nom} · recentrer · prémisse`, idT, tap))) return
  const pose = await page.evaluate(() => window.__encre.camera.poseLocale())
  await cliquerBarreSelection(page, 'btn-sel-recentrer')
  await dodo(page, 900)
  const T1 = await traitEcran(page, idT)
  const toast = await toastLu(page)
  const hUtile = H - 2 * MARGE_FIT
  const centre = T1.joignable ? [(T1.x0 + T1.x1) / 2, (T1.y0 + T1.y1) / 2] : null
  const pxC = T1.joignable ? await pixels(page, [lerp(T1.a, T1.b, 0.5)]) : [[0, 0, 0, 0]]
  cas(
    `${nom} · recentrer — T au centre de la fenêtre, à la hauteur utile, encre visible`,
    `centre (${W / 2}, ${H / 2}) ± 1 px · hauteur ${hUtile} ± 1 px · encre au milieu de T`,
    T1.joignable
      ? `centre ${pt2(centre)} · hauteur ${r2(T1.y1 - T1.y0)} · milieu ${rgb(pxC[0])} · toast « ${toast.texte} »`
      : `T INJOIGNABLE depuis la caméra (nd ${T1.nd}) · toast « ${toast.texte} »`,
    T1.joignable && Math.hypot(centre[0] - W / 2, centre[1] - H / 2) < 1 && Math.abs(T1.y1 - T1.y0 - hUtile) < 1 && estEncre(pxC[0], papier),
  )
  // Retour à la pose d'avant (rien du banc ne dépend du cadrage obtenu).
  await page.evaluate((po) => {
    const cam = window.__encre.camera
    cam.stopGlide()
    cam.restaurerPose(po)
    cam.dirty = true
  }, pose)
  await deselectionner(page)
  const Tback = await traitEcran(page, idT)
  cas(
    `${nom} · prémisse — la pose restaurée remet T à sa place`,
    `bbox ${pt2([T0.x0, T0.y0])} (± ${EPS_PX})`,
    Tback.joignable ? `bbox ${pt2([Tback.x0, Tback.y0])}` : 'T injoignable',
    Tback.joignable && Math.hypot(Tback.x0 - T0.x0, Tback.y0 - T0.y0) < EPS_PX,
  )
}

/** La découpe au lasso de C, puis la découpe tournée par la poignée. */
async function jouerDecoupe(page, cdp, j, nom, { idC, papier, E0 }) {
  const cas = j.cas.bind(j)
  const C0 = await traitEcran(page, idC)
  if (!C0.joignable) {
    cas(`${nom} · découpe — prémisse : C est joignable`, 'nœud dans la chaîne', `nd ${C0.nd} injoignable`, false)
    return
  }
  const cy = C0.a[1]
  const xc = lerp(C0.a, C0.b, 0.5)[0]
  const poly = contour([[xc, cy - 50], [C0.b[0] + 60, cy - 50], [C0.b[0] + 60, cy + 50], [xc, cy + 50], [xc, cy - 50]], 16)
  const dehors = lerp(C0.a, C0.b, 0.2)
  const dedans = lerp(C0.a, C0.b, 0.8)
  const dedansGlisse = [dedans[0], dedans[1] + GLISSE_Y]
  const sondes = [dehors, dedans, dedansGlisse]
  const px0 = await pixels(page, sondes)
  const Ec0 = await empreinte(page)
  const ok0 = estEncre(px0[0], papier) && estEncre(px0[1], papier) && !estEncre(px0[2], papier)
  cas(
    `${nom} · découpe — prémisse : C est à sa place, rien sous le glissé`,
    'encre, encre, papier',
    px0.map(rgb).join(' '),
    ok0,
  )
  if (!ok0) return
  const lasser = async () => {
    await deselectionner(page)
    const g = await tracer(page, cdp, poly)
    const e = await etat(page)
    return { g, e }
  }

  /* ── 5. l'aperçu, puis les morceaux glissés ── */
  const l1 = await lasser()
  const armee = l1.g === null && l1.e.enAttente === 1
  cas(
    `${nom} · découpe — le lasso arme UNE découpe en attente`,
    'enAttente 1',
    l1.g !== null ? `OBSTACLE : ${l1.g}` : `enAttente ${l1.e.enAttente} · sélection ${l1.e.selection}`,
    armee,
  )
  if (!armee) return
  const pxA = await pixels(page, [dehors, dedans])
  cas(
    `${nom} · découpe — l'APERÇU est visible à sa place (B16 : sans lui, l'encre disparaît)`,
    'encre dehors ET dedans',
    `dehors ${rgb(pxA[0])} · dedans ${rgb(pxA[1])}`,
    estEncre(pxA[0], papier) && estEncre(pxA[1], papier),
  )
  const avantIds = new Set((await vivants(page)).map((t) => t.id))
  const glisse = segment(dedans[0], dedans[1], dedansGlisse[0], dedansGlisse[1], 8, 0.5)
  const geneG = await obstacle(page, glisse)
  if (geneG !== null) {
    cas(`${nom} · découpe — prémisse : le glissé est sur le canvas`, 'aucun obstacle', geneG, false)
    return
  }
  await geste(cdp, glisse)
  await dodo(page, 400)
  const apres = await vivants(page)
  const neufs = apres.filter((t) => !avantIds.has(t.id))
  const cMort = !apres.some((t) => t.id === idC)
  await deselectionner(page)
  const pxCut = await pixels(page, sondes)
  const Ecut = await empreinte(page)
  cas(
    `${nom} · découpe — le morceau SAISI glisse, les deux restent visibles chacun à sa place`,
    `C remplacé par 2 morceaux ; encre dehors, papier dedans, encre ${GLISSE_Y} px plus bas`,
    `C ${cMort ? 'remplacé' : 'ENTIER'} · ${neufs.length} morceau(x) · ${pxCut.map(rgb).join(' ')}`,
    cMort && neufs.length === 2 && estEncre(pxCut[0], papier) && !estEncre(pxCut[1], papier) && estEncre(pxCut[2], papier),
  )
  if (!cMort) {
    j.nonJoue(`${nom} · découpe — ⌘Z / ⇧⌘Z du glissé`, 'le glissé n’a rien écrit dans le document — annuler déferait le décor')
  } else {
    const boitesCut = await boitesVivantes(page)
    await annuler(page)
    const Eu = await empreinte(page)
    const pxU = await pixels(page, sondes)
    cas(
      `${nom} · découpe — ⌘Z rend C ENTIER, au bit et au pixel`,
      `empreinte ${Ec0} · pixels ${px0.map(rgb).join(' ')}`,
      `empreinte ${Eu} · pixels ${pxU.map(rgb).join(' ')}`,
      Eu === Ec0 && memesPixels(pxU, px0),
    )
    await retablir(page)
    const Er = await empreinte(page)
    const pxR = await pixels(page, sondes)
    // ⚠️ PAS « au bit » pour le document, et c'est une propriété du GLISSÉ,
    // pas de ce correctif : pendant le geste l'origine reçoit ses deltas UN PAR
    // `pointermove` (arrondi à chaque pas), le rétablissement les rejoue d'un
    // seul (`moveStrokes` du total) — même somme, autre arrondi dès que les
    // deltas ne sont plus des entiers (mesuré sur HEAD, décor « ancêtre
    // racine » : empreinte différente, pixels identiques). Le critère de la
    // leçon n°41 est le PIXEL ; la géométrie se lit au millième de pixel.
    const boitesR = await boitesVivantes(page)
    const dBoites = ecartBoites(boitesR, boitesCut)
    cas(
      `${nom} · découpe — ⇧⌘Z rend les morceaux, au pixel (et leur géométrie au millième de px)`,
      `pixels ${pxCut.map(rgb).join(' ')} · ${boitesCut.length} traits, boîtes à 1e-3 px`,
      `pixels ${pxR.map(rgb).join(' ')} · ${boitesR.length} traits, écart ${dBoites.toExponential(2)} px · empreinte ${Er === Ecut ? 'identique' : 'différente'}`,
      memesPixels(pxR, pxCut) && dBoites < 1e-3,
    )
    await annuler(page)
  }

  /* ── 6. la découpe TOURNÉE par la poignée (sélection = la seule découpe) ── */
  const l2 = await lasser()
  if (l2.g !== null || l2.e.enAttente !== 1 || l2.e.selection !== 0) {
    cas(`${nom} · découpe tournée — prémisse : la sélection n'est QUE la découpe en attente`, 'enAttente 1 · sélection 0', `enAttente ${l2.e.enAttente} · sélection ${l2.e.selection}`, false)
    return
  }
  // La poignée LÀ OÙ LE MOTEUR LA MET (leçon n°66) — ou, si le moteur la pose
  // hors de l'écran, là où la boîte des tronçons devrait être : c'est ce
  // qu'une main viserait, et le geste doit alors échouer à la saisir.
  const q = await poignees(page)
  const qOk = q !== null && surEcran(q.rotate) && surEcran(q.nw) && surEcran(q.se)
  const cB = qOk ? lerp(q.nw, q.se, 0.5) : [(xc + C0.b[0]) / 2, cy]
  const rot = qOk ? q.rotate : [cB[0], cy - (C0.y1 - C0.y0) / 2 - ROT_OFFSET]
  j.note(`${nom} · découpe tournée : poignée ${qOk ? 'du moteur' : 'ESTIMÉE (le moteur la pose hors écran)'} à ${pt2(rot)}, pivot ${pt2(cB)}`)
  const arc = []
  for (let k = 0; k <= 12; k++) arc.push([...tourner(cB, rot, (ANGLE * k) / 12), 0.5])
  const geneR = await obstacle(page, arc)
  if (geneR !== null) {
    cas(`${nom} · découpe tournée — prémisse : le geste est sur le canvas`, 'aucun obstacle', geneR, false)
    return
  }
  const avant2 = new Set((await vivants(page)).map((t) => t.id))
  await geste(cdp, arc)
  await dodo(page, 400)
  const apres2 = await vivants(page)
  const morceaux = apres2.filter((t) => !avant2.has(t.id))
  const geos = []
  for (const m of morceaux) geos.push({ id: m.id, ...(await geoDoc(page, m.id)), ecran: await traitEcran(page, m.id) })
  // Le morceau INTÉRIEUR est celui dont le milieu est à droite de la coupe.
  const interieur = geos.find((g) => g.ecran.joignable && (g.ecran.a[0] + g.ecran.b[0]) / 2 > xc)
  const exterieur = geos.find((g) => g !== interieur)
  const angC = (await geoDoc(page, idC)).ang
  cas(
    `${nom} · découpe tournée — le morceau intérieur a tourné de +30°, l'extérieur n'a pas bougé`,
    `2 morceaux ; intérieur Δ angle 30° (± ${EPS_DEG}) ; extérieur Δ 0 et son bout gauche à ${pt2(C0.a)} (± ${EPS_PX})`,
    morceaux.length !== 2 || !interieur || !exterieur || !exterieur.ecran.joignable
      ? `${morceaux.length} morceau(x) neuf(s)`
      : `intérieur Δ ${r2(interieur.ang - angC)}° · extérieur Δ ${r2(exterieur.ang - angC)}°, bout ${pt2(exterieur.ecran.a)}`,
    morceaux.length === 2 &&
      !!interieur &&
      !!exterieur &&
      exterieur.ecran.joignable &&
      Math.abs(interieur.ang - angC - 30) < EPS_DEG &&
      Math.abs(exterieur.ang - angC) < EPS_DEG &&
      Math.hypot(exterieur.ecran.a[0] - C0.a[0], exterieur.ecran.a[1] - C0.a[1]) < EPS_PX,
  )
  await deselectionner(page)
  // Rien de matérialisé = rien à annuler (⌘Z déferait le décor).
  if (morceaux.length > 0) await annuler(page)
  const Eu2 = await empreinte(page)
  cas(`${nom} · découpe tournée — ${morceaux.length > 0 ? '⌘Z rend' : 'le geste raté laisse'} C entier au bit`, `empreinte ${Ec0}`, `empreinte ${Eu2}`, Eu2 === Ec0)
  // Rien d'autre du palier ne doit avoir bougé : le document est celui du départ.
  cas(`${nom} · découpe — le palier rend le document du départ au bit`, `empreinte ${E0}`, `empreinte ${Eu2}`, Eu2 === E0)
}

/** Les contrôles de la barre qui transforment D'APRÈS la boîte (`CONTROLES_BOITE`
 * de `main.ts`), et leur état tel que la barre le MONTRE : grisé ? quel titre ? */
const CONTROLES = ['btn-sel-fliph', 'btn-sel-flipv', 'btn-sel-rot45', 'btn-sel-recentrer', 'sel-angle']
const controles = (page) =>
  page.evaluate(
    (ids) =>
      ids.map((id) => {
        const el = document.getElementById(id)
        return el === null ? { id, absent: true } : { id, grise: el.disabled, titre: el.title }
      }),
    CONTROLES,
  )
const tousGrises = (cs) => cs.every((c) => !c.absent && c.grise && /à cheval/.test(c.titre))
const aucunGrise = (cs) => cs.every((c) => !c.absent && !c.grise && !/à cheval/.test(c.titre))
const resumeControles = (cs) => cs.map((c) => `${c.id.replace(/^(btn-sel-|sel-)/, '')}:${c.absent ? 'ABSENT' : c.grise ? 'grisé' : 'actif'}`).join(' ')

/** TOUS les toasts écrits depuis l'armement (le toast est un SLOT : lire
 * `#toast` après coup ne dirait que le dernier). `textContent =` remplace le
 * nœud texte, donc même une réécriture à l'identique est comptée. */
const armerToasts = (page) =>
  page.evaluate(() => {
    if (window.__toasts) return
    window.__toasts = []
    const el = document.getElementById('toast')
    new MutationObserver(() => window.__toasts.push(el.textContent ?? '')).observe(el, { childList: true, characterData: true, subtree: true })
  })
const nToasts = (page) => page.evaluate(() => window.__toasts.length)
const toastsDepuis = (page, k) => page.evaluate((n) => window.__toasts.slice(n), k)

/** Un clic au POINTEUR (CDP) au centre d'un contrôle — `page.click` attendrait
 * qu'il soit actif, et c'est justement ce qu'on veut voir échouer. `null` si
 * le contrôle n'est pas à l'écran. */
async function cliquerAuPointeur(page, cdp, id) {
  const r = await page.evaluate((i) => {
    const b = document.getElementById(i)?.getBoundingClientRect()
    return b && b.width > 0 && b.height > 0 ? [b.x + b.width / 2, b.y + b.height / 2] : null
  }, id)
  if (r === null) return null
  const commun = { x: r[0], y: r[1], button: 'left', clickCount: 1, pointerType: 'mouse' }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', buttons: 1 })
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0 })
  return r
}

/**
 * LA SÉLECTION À CHEVAL (⌘A sur un décor à deux nœuds) — la décision de la
 * tranche, telle que la garde l'a tranchée : pas de boîte (ses bornes
 * mêleraient deux unités), donc ni cadre ni poignées ; l'état est DIT À LA
 * FORMATION (le toast de ⌘A le porte) et TENU tant qu'il dure (les contrôles
 * de la boîte GRISÉS, leur raison en `title`) ; un contrôle grisé n'agit pas ;
 * et un tap sur un trait le prend seul, avec son cadre, SANS qu'aucun toast
 * vienne dire le contraire (le premier jet disait « ni cadre ni poignées » à
 * CHAQUE posé, y compris celui qui en rendait un — refusé par la garde).
 */
async function jouerCheval(page, cdp, j, nom, { idT, attendus }) {
  const cas = j.cas.bind(j)
  await armerToasts(page)
  await deselectionner(page)
  const k0 = await nToasts(page)
  await page.keyboard.press('Meta+a')
  await dodo(page, 300)
  const ids = await selection(page)
  const nds = await page.evaluate((l) => [...new Set(l.map((i) => window.__encre.strokes[i].nd ?? 0))], ids)
  const premisse = ids.length === attendus && nds.length === 2
  cas(`${nom} · prémisse — ⌘A prend une sélection sur DEUX nœuds`, `${attendus} traits, 2 nœuds`, `${ids.length} traits · nœuds ${JSON.stringify(nds)}`, premisse)
  if (!premisse) return
  const tf = await toastsDepuis(page, k0)
  cas(
    `${nom} · à cheval — la FORMATION le dit : UN toast, qui compte les traits ET dit « ni cadre ni poignées »`,
    '1 toast « Tout sélectionner — … · à cheval sur deux profondeurs : ni cadre ni poignées »',
    JSON.stringify(tf),
    tf.length === 1 && /^Tout sélectionner/.test(tf[0]) && /à cheval sur deux profondeurs : ni cadre ni poignées/.test(tf[0]),
  )
  const c1 = await controles(page)
  cas(
    `${nom} · à cheval — les contrôles de la boîte sont GRISÉS, leur raison en titre (indicateur persistant)`,
    `${CONTROLES.length} grisés, titre « à cheval »`,
    resumeControles(c1),
    tousGrises(c1),
  )
  const p = await poignees(page)
  cas(`${nom} · à cheval — ni cadre ni poignées (pas de boîte à deux unités)`, 'poignées null', p === null ? 'null' : `nw ${pt2(p.nw)} · se ${pt2(p.se)}`, p === null)
  // Un contrôle grisé N'AGIT PAS — Retourner H et Recentrer, sous la barre V où
  // ils vivent, au pointeur (le banc ne présume pas de ce que le navigateur
  // fait d'un pointeur sur un bouton désactivé : il mesure).
  await choisirOutil(page, 'transform')
  await dodo(page, 200)
  const E1 = await empreinte(page)
  const pose1 = await page.evaluate(() => JSON.stringify(window.__encre.camera.poseLocale()))
  const sel1 = await selection(page)
  const vises = []
  for (const id of ['btn-sel-fliph', 'btn-sel-recentrer']) vises.push(await cliquerAuPointeur(page, cdp, id))
  await dodo(page, 700)
  const E2 = await empreinte(page)
  const pose2 = await page.evaluate(() => JSON.stringify(window.__encre.camera.poseLocale()))
  cas(
    `${nom} · à cheval — un contrôle grisé n'agit pas (Retourner H, Recentrer, cliqués au pointeur)`,
    'document au bit, caméra au bit',
    `cliqués ${JSON.stringify(vises.map((v) => (v === null ? 'HORS ÉCRAN' : pt2(v))))} · document ${E2 === E1 ? 'identique' : 'CHANGÉ'} · caméra ${pose2 === pose1 ? 'identique' : 'DÉPLACÉE'}`,
    vises.every((v) => v !== null) && E2 === E1 && pose2 === pose1,
  )
  if (pose2 !== pose1) {
    await page.evaluate((po) => {
      const cam = window.__encre.camera
      cam.stopGlide()
      cam.restaurerPose(JSON.parse(po))
      cam.dirty = true
    }, pose1)
    await dodo(page, 300)
  }
  await choisirOutil(page, 'selection')
  await dodo(page, 200)
  const sel2 = await selection(page)
  if (JSON.stringify(sel2) !== JSON.stringify(sel1)) {
    j.note(`${nom} · à cheval : le retour à la barre S a changé la sélection (${sel1.length} → ${sel2.length}) — ⌘A rejoué`)
    await page.keyboard.press('Meta+a')
    await dodo(page, 300)
  }
  // Le tap sur un trait : il le prend SEUL, avec son cadre — et aucun toast ne
  // doit dire « ni cadre ni poignées » pendant qu'un cadre apparaît.
  const T = await traitEcran(page, idT)
  if (!T.joignable) {
    cas(`${nom} · à cheval — prémisse : T est joignable pour le tap`, 'nœud dans la chaîne', `nd ${T.nd} injoignable`, false)
    return
  }
  const tap = lerp(T.a, T.b, 0.25)
  const k1 = await nToasts(page)
  const geneTap = await tracer(page, cdp, [[tap[0], tap[1], 0.5]])
  const t2 = await toastsDepuis(page, k1)
  const ids2 = await selection(page)
  const p2 = await poignees(page)
  cas(
    `${nom} · à cheval — un tap prend T SEUL, avec son cadre, et AUCUN toast ne dit le contraire`,
    `sélection [${idT}] · poignées à l'écran · aucun toast « à cheval »`,
    geneTap !== null ? `OBSTACLE : ${geneTap}` : `sélection ${JSON.stringify(ids2)} · poignées ${p2 === null ? 'null' : pt2(p2.nw)} · toasts ${JSON.stringify(t2)}`,
    geneTap === null && ids2.length === 1 && ids2[0] === idT && p2 !== null && surEcran(p2.nw) && t2.every((t) => !/à cheval/.test(t)),
  )
  const c2 = await controles(page)
  cas(`${nom} · à cheval — la barre redevient active, titres d'origine rendus`, 'aucun contrôle grisé ni titre « à cheval »', resumeControles(c2), aucunGrise(c2))
  await deselectionner(page)
}

/**
 * UNE SÉLECTION À CHEVAL QUI PERD SON SEUL TRAIT DE L'AUTRE NŒUD SANS PASSER
 * PAR LA BARRE (garde de B13) — ⌘A, puis ⌘Z sur la naissance du trait X de
 * l'étage de la caméra : `removeStroke` ne resynchronise la barre que quand la
 * sélection se VIDE, et il en reste deux traits. La boîte redevient réelle ;
 * les contrôles doivent redevenir actifs (le grisé est tenu à chaque frame).
 */
async function jouerChevalPerdu(page, cdp, j, nom, { idsRacine }) {
  const cas = j.cas.bind(j)
  await deselectionner(page)
  const avant = new Set((await vivants(page)).map((t) => t.id))
  await choisirOutil(page, 'technique')
  const g = await tracer(page, cdp, segment(900, 600, 1000, 600, 16, 0.5))
  const X = (await vivants(page)).filter((t) => !avant.has(t.id))
  const cam = await etageCam(page)
  const ok = g === null && X.length === 1 && X[0].nd === cam.node && cam.node !== 0
  cas(`${nom} · prémisse — X naît dans l'étage de la caméra, les autres à la racine`, `1 trait à nd ${cam.node} ≠ 0`, g !== null ? `OBSTACLE : ${g}` : JSON.stringify(X), ok)
  if (!ok) return
  await choisirOutil(page, 'selection')
  await page.keyboard.press('Meta+a')
  await dodo(page, 300)
  const c1 = await controles(page)
  const s1 = await selection(page)
  cas(`${nom} · prémisse — ⌘A : sélection à cheval, contrôles grisés`, `${idsRacine.length + 1} traits, grisés`, `${s1.length} traits · ${resumeControles(c1)}`, s1.length === idsRacine.length + 1 && tousGrises(c1))
  await page.keyboard.press('Meta+z')
  await dodo(page, 400)
  const s2 = await selection(page)
  const c2 = await controles(page)
  const p2 = await poignees(page)
  cas(
    `${nom} · ⌘Z retire X de la sélection : la boîte revient ET la barre redevient active`,
    `sélection ${JSON.stringify(idsRacine)} · poignées à l'écran · aucun contrôle grisé`,
    `sélection ${JSON.stringify(s2)} · poignées ${p2 === null ? 'null' : pt2(p2.nw)} · ${resumeControles(c2)}`,
    JSON.stringify([...s2].sort((a, b) => a - b)) === JSON.stringify([...idsRacine].sort((a, b) => a - b)) && p2 !== null && surEcran(p2.nw) && aucunGrise(c2),
  )
  await deselectionner(page)
}

/**
 * LA MOLETTE PENDANT UNE POIGNÉE (garde de B13/B16) — `isDrawing` n'inclut pas
 * `xforming`, donc la molette zoome sous une poignée tenue. Une trentaine de
 * crans vers l'arrière font remonter la caméra AU-DESSUS du nœud de T : la
 * boîte n'a plus de repère. Attendu : le geste est ABANDONNÉ et le dit, la
 * bulle d'angle disparaît, l'encre ne reste pas FIGÉE à sa dernière place
 * d'écran, et le relâché ne commet RIEN (document au bit). Le premier jet
 * laissait le mesh figé, la bulle périmée, et commettait la rotation au
 * relâché.
 */
async function jouerMoletteEnVol(page, cdp, j, nom, { idT }) {
  const cas = j.cas.bind(j)
  await armerToasts(page)
  await deselectionner(page)
  const pose = await page.evaluate(() => window.__encre.camera.poseLocale())
  const T0 = await traitEcran(page, idT)
  if (!T0.joignable || !(await tapSur(page, cdp, j, `${nom} · molette · prémisse`, idT, lerp(T0.a, T0.b, 0.25)))) return
  const E0 = await empreinte(page)
  const c = [(T0.x0 + T0.x1) / 2, (T0.y0 + T0.y1) / 2]
  const rot = [c[0], T0.y0 - ROT_OFFSET]
  const arc = []
  for (let k = 0; k <= 6; k++) arc.push([...tourner(c, rot, (ANGLE / 2) * (k / 6)), 0.5])
  const gene = await obstacle(page, arc)
  if (gene !== null) {
    cas(`${nom} · molette — prémisse : le geste est sur le canvas`, 'aucun obstacle', gene, false)
    return
  }
  const P1r = tourner(c, lerp(T0.a, T0.b, 0.2), ANGLE / 2)
  await geste(cdp, arc, { sansRelache: true })
  await frame(page, 3)
  await dodo(page, 150)
  const b0 = await bulleLue(page)
  const px0 = (await pixels(page, [P1r]))[0]
  const papier = (await pixels(page, [[1200, 560]]))[0]
  const enVol = b0.visible && b0.texte === '15°' && estEncre(px0, papier)
  cas(`${nom} · molette — prémisse : la rotation est EN VOL (bulle « 15° », encre tournée)`, 'bulle « 15° » · encre à l’endroit tourné', `bulle ${b0.visible ? `« ${b0.texte} »` : 'cachée'} · ${rgb(px0)}`, enVol)
  if (!enVol) {
    // Sur HEAD la poignée ne mord pas : le geste est parti en LASSO, dont le
    // chemin reste OUVERT au relâché — il faut le refermer (Échap) avant la
    // suite. Mesuré : laissé ouvert, le zoom ×10²⁰ du palier suivant fait
    // tomber la page (« Target crashed »), sur HEAD — noté au rapport.
    await relacher(cdp, arc[arc.length - 1][0], arc[arc.length - 1][1], 'pen')
    await deselectionner(page)
    return
  }
  const k0 = await nToasts(page)
  const fin = arc[arc.length - 1]
  for (let i = 0; i < 30; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: fin[0], y: fin[1], deltaX: 0, deltaY: 200, modifiers: 0 })
  }
  await dodo(page, 1200)
  const cam = await etageCam(page)
  const b1 = await bulleLue(page)
  const px1 = (await pixels(page, [P1r]))[0]
  const t1 = await toastsDepuis(page, k0)
  const nd = (await traitEcran(page, idT)).nd
  cas(`${nom} · molette — prémisse : la caméra est remontée AU-DESSUS du nœud de T`, `étage < ${nd}`, `étage ${cam.etage}`, cam.etage < nd)
  cas(
    `${nom} · molette — le geste est ABANDONNÉ et le dit ; ni bulle périmée, ni encre figée à l'écran`,
    'toast « Transformation annulée — la vue a quitté… » · bulle cachée · papier à l’ancienne place de l’encre',
    `toasts ${JSON.stringify(t1)} · bulle ${b1.visible ? `VISIBLE « ${b1.texte} »` : 'cachée'} · ${rgb(px1)}`,
    t1.some((t) => /Transformation annulée — la vue a quitté/.test(t)) && !b1.visible && !estEncre(px1, papier),
  )
  await relacher(cdp, fin[0], fin[1], 'pen')
  await dodo(page, 400)
  const E1 = await empreinte(page)
  cas(`${nom} · molette — le relâché ne commet RIEN : document au bit`, `empreinte ${E0}`, `empreinte ${E1}`, E1 === E0)
  await page.evaluate((po) => {
    const cm = window.__encre.camera
    cm.stopGlide()
    cm.restaurerPose(po)
    cm.dirty = true
  }, pose)
  await deselectionner(page)
  const T1 = await traitEcran(page, idT)
  cas(
    `${nom} · molette — prémisse : la pose restaurée remet T à sa place`,
    `bbox ${pt2([T0.x0, T0.y0])} (± ${EPS_PX})`,
    T1.joignable ? `bbox ${pt2([T1.x0, T1.y0])}` : 'T injoignable',
    T1.joignable && Math.hypot(T1.x0 - T0.x0, T1.y0 - T0.y0) < EPS_PX,
  )
  // Un geste qui aurait COMMIS malgré tout (premier jet) est défait, pour ne
  // pas contaminer le palier suivant.
  if (E1 !== E0) await annuler(page)
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC — transformations d’une sélection en zoom profond (B13, B16)', async (j) => {
  /* ══ Décor 1 : un nœud par palier, ×1 → ×10⁶ → ×10¹² → ×10²⁰ ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await reglerMagnetisme(page, false)
      await armerCompteurChaine(page)
      for (const [nom, z, etage, lasso] of [
        ['×1', 1, 0, true],
        ['×10⁶', 1e6, 0, true],
        ['×10¹²', 1e12, 1, true],
        ['×10²⁰', 1e20, 2, true],
      ]) {
        if (z !== 1) await poserZoom(page, z, ANCRE_ZOOM)
        const ids = await planterDecor(page, cdp, j, nom, { etage })
        if (ids === null) {
          j.nonJoue(`paliers à partir de ${nom}`, `le palier ${nom} n’a pas planté son décor`)
          break
        }
        await jouerPalier(page, cdp, j, nom, { idT: ids.T, idC: ids.C, lasso, cout: nom === '×10¹²' })
        if (nom === '×10¹²') await jouerMoletteEnVol(page, cdp, j, nom, { idT: ids.T })
      }
      j.cas('aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ Décor 2 : À CHEVAL — A à la racine (×3·10⁹), T et C dans l'étage 1 ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await reglerMagnetisme(page, false)
      await poserZoom(page, 3e9, [W / 2, H / 2])
      const idsA = await planterDecor(page, cdp, j, 'à cheval (racine)', { etage: 0, traits: ['A'] })
      if (idsA !== null) {
        // ×2 autour de A : A reste à l'écran, la caméra BASCULE dans l'étage 1.
        await poserZoom(page, 6e9, [300, 240])
        const ids = await planterDecor(page, cdp, j, 'à cheval', { etage: 1 })
        if (ids !== null) {
          await jouerPalier(page, cdp, j, 'à cheval', { idT: ids.T, idC: ids.C, lasso: true })
          await jouerCheval(page, cdp, j, 'à cheval', { idT: ids.T, attendus: 3 })
        }
      } else {
        j.nonJoue('à cheval · oracles', 'A n’a pas été posé à la racine')
      }
      j.cas('à cheval · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ Décor 3 : ANCÊTRE — T et C dans l'étage 1 (zoom local ~3·10⁹), la
   * caméra descendue dans l'étage 2 (×1,5). La boîte se projette par la chaîne
   * et « Recentrer » saute d'étage. Un trait témoin H d'abord, loin du décor :
   * sans encre, le plafond du document (10¹¹ × le zoom de dessin le plus fin)
   * refuserait la descente. ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await reglerMagnetisme(page, false)
      await armerCompteurChaine(page)
      await poserZoom(page, 1e10, [W / 2, H / 2])
      const idsH = await planterDecor(page, cdp, j, 'ancêtre (témoin)', { etage: 1, traits: ['A'] })
      if (idsH !== null) {
        await poserZoom(page, 2 ** 32 * 3e9, ANCRE_ZOOM)
        const ids = await planterDecor(page, cdp, j, 'ancêtre (décor)', { etage: 1 })
        if (ids !== null) {
          await poserZoom(page, 2 ** 32 * 4.5e9, [W / 2, H / 2])
          const cam = await etageCam(page)
          j.cas('ancêtre · prémisse — la caméra est descendue dans l’étage 2', 'étage 2', `étage ${cam.etage}`, cam.etage === 2)
          if (cam.etage === 2) await jouerPalier(page, cdp, j, 'ancêtre', { idT: ids.T, idC: ids.C, lasso: true, cout: true })
        }
      }
      j.cas('ancêtre · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ Décor 4 : ANCÊTRE RACINE — T et C à la racine (×3·10⁹), la caméra dans
   * l'étage 1 (×1,5). Le chemin d'avant (`fitTo`, sélection de racine) : il
   * doit rester vert sur HEAD comme sur le correctif. ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await reglerMagnetisme(page, false)
      await poserZoom(page, 3e9, [W / 2, H / 2])
      const ids = await planterDecor(page, cdp, j, 'ancêtre racine (décor)', { etage: 0 })
      if (ids !== null) {
        await poserZoom(page, 4.5e9, [W / 2, H / 2])
        const cam = await etageCam(page)
        j.cas('ancêtre racine · prémisse — la caméra est dans l’étage 1', 'étage 1', `étage ${cam.etage}`, cam.etage === 1)
        if (cam.etage === 1) {
          await jouerPalier(page, cdp, j, 'ancêtre racine', { idT: ids.T, idC: ids.C, lasso: true })
          await jouerChevalPerdu(page, cdp, j, 'ancêtre racine', { idsRacine: [ids.T, ids.C] })
        }
      }
      j.cas('ancêtre racine · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
