/**
 * BANC — LE LASSO EN ZOOM PROFOND (constats A42 et A52 de l'atelier,
 * `docs/atelier/constats.md`).
 *
 * Les deux constats :
 *  - A52 (BLOQUANT) : un lasso relâché à ×10¹² puis un zoom vers ×10¹⁸ faisait
 *    TOMBER LA PAGE (« Target crashed »). CAUSE MESURÉE : la frontière de
 *    sélection se trace en tirets, un `moveTo`/`lineTo` tous les 10 px de sa
 *    longueur À L'ÉCRAN, sans rognage — la longueur croît comme le zoom
 *    (×10² → 13 052 instructions, ×10⁴ → 1,3 million et 594 Mo de tas, ×10⁵ →
 *    13 millions et 4,7 Go). À la racine comme au fond ; le chemin ouvert n'y
 *    était pour rien (Échap guérissait parce qu'il vide la sélection).
 *  - A42 (MAJEUR) : le lasso à main levée était INERTE à ×10²⁰. CAUSE MESURÉE :
 *    le chemin rangé en unités de RACINE — à ×10²⁰ près de x ≈ 460, l'aller-
 *    retour écran → racine → écran ramène tous les sommets au CENTRE de la vue
 *    (352 px d'écart), polygone dégénéré, 0 candidat.
 *
 * ═══════════════ CE QU'IL MESURE, ET POURQUOI CE PROTOCOLE-LÀ ═══════════════
 *
 * LE MÊME DÉCOR, LE MÊME LASSO D'ÉCRAN, À CHAQUE PALIER : un trait A enfermé,
 * un trait B À CHEVAL sur le bord gauche du lasso. Paliers ×1 et ×10⁶ (racine),
 * ×10¹² (étage 1), ×10²⁰ (étage 2), plus un décor À CHEVAL sur deux nœuds (A à
 * la racine à ×3·10⁹, B né dans l'étage 1 après un zoom ×2).
 *
 * TOUT SE DÉRIVE DU DOCUMENT (n°48) : le lasso attendu à l'écran est le lasso
 * tracé, rangé par le BANC dans les unités du nœud de A (`ecranVersNoeud`) au
 * moment du geste, puis reprojeté depuis ce nœud (`noeudVersEcran`, la triade
 * du rendu de l'encre) — il suit l'encre par construction. La frontière
 * AFFICHÉE est lue dans les instructions du Graphics du lasso (`sonde`), pas
 * dans l'état qui les a produites.
 *
 * LES ORACLES :
 *  (b) à chaque palier, le lasso prend A ENTIER et met B en découpe, avec la
 *      même part prise qu'à ×1 (`decoupeEnAttente().pris`, ± 1,5 %) ; le
 *      RECTANGLE et le POLYGONAL (trois taps) prennent A, et leur frontière
 *      suit l'encre comme celle du lasso ;
 *  (c) la frontière affichée SUIT L'ENCRE au demi-pixel : chaque bout de tiret
 *      est à ≤ 0,5 px du lasso attendu, et les tirets couvrent sa partie visible
 *      (rapport longueur tracée / longueur visible dans le motif du style, 3/10
 *      pour un chemin ouvert) — au repos, après un PAN, après un ZOOM ×40 sur son
 *      bord droit, et au retour ;
 *  (a) A52 : lasso relâché OUVERT à ×10¹², puis balayage CONTINU (×2 par pas)
 *      jusqu'à ×10²⁰ et retour, l'ancre loin du lasso (le geste du constat)
 *      puis SUR son bord (la frontière traverse l'écran à chaque pas) ; et le
 *      même à la RACINE (lasso à ×1, balayage jusqu'à ×10⁹) : la page vit, le
 *      Graphics du lasso reste sous `INSTR_MAX` instructions, sans coordonnée
 *      non finie ni au-delà de `TRACE_BORNE_PX`, le tas JS (CDP) ne dérive pas
 *      de plus de `TAS_MAX_MO`, et au retour le chemin est toujours ouvert,
 *      juste (c), la sélection inchangée. Un dézoom au-dessus du nœud du lasso
 *      (×10⁸) : la frontière disparaît PROPREMENT (0 instruction, page vivante).
 *  (d) ×1 IDENTIQUE AU BIT (`ENCRE_TEMOIN=<url du témoin>`) sur `?seed=8000` :
 *      lasso à main levée, halo du Feather, polygonal à 3 taps, dézoom ×0,5 —
 *      sélection, tracé du lasso (instructions) et image (empreinte des pixels
 *      du composite) égaux entre le témoin et ce build.
 *
 * Contre-preuves : l'oracle (c) doit TOMBER sur un lasso attendu décalé de 3 px
 * (à chaque palier) ; la sonde doit VOIR la frontière (non vide après le lasso,
 * vide après Échap — prémisse) ; l'empreinte (d) doit changer avec le Feather.
 *
 * ⚠️ GARDE DU BANC CONTRE L'EXPLOSION (A52 sur un build fautif) : un balayage
 * s'ARRÊTE dès que le tas dépasse `TAS_ARRET_MO` ou qu'une instruction de plus
 * de `INSTR_ARRET` s'accumule — le cas est alors KO, et le navigateur est fermé
 * avant de faire tomber la machine (HEAD atteint 4,7 Go à ×10¹⁶).
 *
 * ⚠️ SANS `?seed=` pour les décors (un semis pose des traits dans le décor) :
 * IndexedDB VIERGE et ÉPHÉMÈRE du contexte Playwright, sur un port qui n'est
 * pas celui de Reda — son document n'est jamais touché.
 *
 *   ENCRE_URL=http://localhost:5342 ENCRE_TEMOIN=http://localhost:5341 npm run banc:lasso-profond
 *   ENCRE_URL=http://localhost:5342 BANC_QUERY='?legacy=1' npm run banc:lasso-profond
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, etat, obstacle, reglerTaille } from './pilote.mjs'

const W = 1280
const H = 800
/** `BANC_QUERY=?legacy=1` rejoue le banc sur le moteur par mesh individuel
 * (leçon n°27). Jamais `?seed=` : le semis tomberait dans le décor. */
const QUERY = process.env.BANC_QUERY ?? ''
/** URL du TÉMOIN pour l'A/B au bit (d). Absent : (d) est déclaré NON JOUÉ. */
const TEMOIN = process.env.ENCRE_TEMOIN ?? null
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'

/** Le décor, en px d'écran — IDENTIQUE à chaque palier. */
const TRAIT_A = segment(900, 450, 900, 550, 16, 0.5)
const TRAIT_B = segment(760, 580, 900, 580, 20, 0.5)
/** Le lasso à main levée : A dedans, B à cheval sur son bord gauche (x = 840). */
const LASSO = contour([[840, 400], [960, 400], [960, 620], [840, 620], [840, 400]], 12)
/** Le point de son bord DROIT, pour les zooms qui gardent la frontière à l'écran. */
const BORD_DROIT = [960, 510]
/** Le point d'écran vers lequel on zoome entre deux paliers : VIDE au palier
 * d'avant, donc le décor précédent part à ~10⁶× plus loin. */
const ANCRE_ZOOM = [1100, 150]
/** Tolérance de position de la frontière, px écran. */
const EPS_PX = 0.5
/** Rapport longueur tracée / longueur visible d'une frontière PROVISOIRE (chemin
 * ouvert) : tiret 3 px, blanc 7 px (`dessinerFrontiere`). */
const MOTIF_PROVISOIRE = [0.2, 0.42]
/** `TRACE_MARGE_PX` / `TRACE_BORNE_PX` de `main.ts` — la fenêtre élargie où la
 * frontière se trace, et la coordonnée que le Graphics ne doit jamais dépasser. */
const MARGE_PX = 64
const TRACE_BORNE_PX = 1e6
/** Instructions de chemin tolérées dans le Graphics du lasso : une frontière
 * qui traverse l'écran en tirets en compte quelques centaines ; HEAD en posait
 * 13 millions à ×10⁶ de son tracé. */
const INSTR_MAX = 4000
/** Dérive tolérée du tas JS pendant un balayage, en Mo. */
const TAS_MAX_MO = 150
/** Garde du banc : au-delà, on arrête le balayage (et on le compte KO). */
const TAS_ARRET_MO = 900
const INSTR_ARRET = 400000
/** Coût toléré d'une reconstruction de la frontière, ms. */
const RECONSTRUCTION_MAX_MS = 30

/* ─────────────────────────────── outillage ─────────────────────────────── */

const dodo = async (page, ms = 350) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** Pose le zoom TOTAL visé autour d'un point d'écran — `zoomAtDirect`, l'écrivain
 * du pincement, le seul qui exerce la bascule d'étage (une par frame : on
 * attend). Même idiome que `banc:snap-profond`. */
const poserZoom = async (page, z, [px, py], ms = 400) => {
  await page.evaluate(
    ([zz, x, y]) => {
      const c = window.__encre.camera
      c.zoomAtDirect(x, y, zz / c.tzoom)
    },
    [z, px, py],
  )
  await dodo(page, ms)
}
const zoomPar = async (page, f, [px, py], ms = 150) => {
  await page.evaluate(([ff, x, y]) => window.__encre.camera.zoomAtDirect(x, y, ff), [f, px, py])
  await dodo(page, ms)
}
const panPx = async (page, dx, dy) => {
  await page.evaluate(([a, b]) => window.__encre.camera.panDirect(a, b), [dx, dy])
  await dodo(page, 250)
}

const etageCam = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    return { ...E.etageCam(), zoomTotal: E.camera.zoom }
  })

/** Les traits VIVANTS du document (n°48). */
const vivants = (page) =>
  page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => ({ id: s.id, nd: s.nd ?? 0 })))

async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) return gene
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 350)
  return null
}

async function outilLasso(page) {
  if ((await etat(page)).outilModele !== 'lasso') await choisirOutil(page, 'selection')
  if ((await page.evaluate(() => window.__encre.tools.selMode)) !== 'lasso') await choisirModeSelection(page, 'lasso')
}

/** UN Échap (il vide la sélection et referme le chemin ; sur une sélection
 * déjà vide il QUITTE l'outil — d'où le retour au lasso), jamais deux : le
 * second sortirait de l'outil et le geste suivant tracerait un trait. */
async function deselectionner(page) {
  await page.keyboard.press('Escape')
  await dodo(page, 300)
  await outilLasso(page)
}

/**
 * LA SONDE DU TRACÉ — ce que le Graphics du LASSO contient, lu dans ses
 * instructions : trouvé par son NOM (`__encre.surcouches().lasso`) depuis A81,
 * qui range les surcouches dans un groupe de rendu à elles ; sur un arbre
 * d'avant A81 (témoin), il est le troisième en partant de la fin du `stage`
 * (`selGfx, lassoGfx, cutGfx, eraserGfx`) — une référence posée en DESSUS s'y
 * intercalerait, ces décors n'en ont pas. Sa justesse est une PRÉMISSE du banc
 * (elle voit la frontière après un lasso, plus rien après Échap).
 */
const sonde = (page, max = 20000) =>
  page.evaluate((m) => {
    const E = window.__encre
    const ch = E.app.stage.children
    const g = typeof E.surcouches === 'function' ? E.surcouches().lasso : ch[ch.length - 3]
    const ins = g?.context?.instructions
    if (!Array.isArray(ins)) return null
    let instructions = 0
    let cercles = 0
    let nonFinis = 0
    let maxAbs = 0
    const segments = []
    const lire = (v) => {
      if (typeof v === 'number') {
        if (!Number.isFinite(v)) nonFinis++
        else if (Math.abs(v) > maxAbs) maxAbs = Math.abs(v)
      } else if (Array.isArray(v)) for (const u of v) lire(u)
    }
    for (const i of ins) {
      const chemin = i.data?.path?.instructions
      if (!chemin) continue
      let px = NaN
      let py = NaN
      for (const p of chemin) {
        instructions++
        if (p.action === 'circle') cercles++
        for (let k = 0; k < p.data.length && k < 3; k++) lire(p.data[k])
        if (p.action === 'moveTo') {
          px = p.data[0]
          py = p.data[1]
        } else if (p.action === 'lineTo') {
          if (segments.length < m) segments.push([px, py, p.data[0], p.data[1]])
          px = p.data[0]
          py = p.data[1]
        }
      }
    }
    return { instructions, cercles, nonFinis, maxAbs, segments }
  }, max)

/** Les points d'écran `pts`, rangés dans les unités du nœud `nd` (le banc, pas
 * l'app : `ecranVersNoeud` de la caméra, à la pose de CET instant). */
const versNoeud = (page, pts, nd) =>
  page.evaluate(
    ([l, n]) => {
      const c = window.__encre.camera
      const out = []
      for (const [x, y] of l) {
        if (!c.ecranVersNoeud(x, y, n)) return null
        out.push([c.ptX, c.ptY])
      }
      return out
    },
    [pts.map(([x, y]) => [x, y]), nd],
  )
/** Le lasso attendu à l'écran : ses sommets depuis le nœud `nd` (la triade du
 * rendu de l'encre). `null` si le nœud est injoignable. */
const attendu = (page, ref, nd) =>
  page.evaluate(
    ([l, n]) => {
      const c = window.__encre.camera
      const out = []
      for (const [x, y] of l) {
        if (!c.noeudVersEcran(x, y, n)) return null
        out.push([c.ecrX, c.ecrY])
      }
      return out
    },
    [ref, nd],
  )

/** Distance d'un point au polygone FERMÉ `poly` (bords seulement). */
function distPoly(x, y, poly) {
  let best = Infinity
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i]
    const [bx, by] = poly[(i + 1) % poly.length]
    const dx = bx - ax
    const dy = by - ay
    const l2 = dx * dx + dy * dy
    let t = l2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy))
    if (d < best) best = d
  }
  return best
}
/** Longueur d'un segment à l'intérieur d'un rectangle (Liang-Barsky). */
function longueurDans(ax, ay, bx, by, [x0, y0, x1, y1]) {
  const dx = bx - ax
  const dy = by - ay
  let u0 = 0
  let u1 = 1
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
    if (p === 0) {
      if (q < 0) return 0
      continue
    }
    const r = q / p
    if (p < 0) u0 = Math.max(u0, r)
    else u1 = Math.min(u1, r)
  }
  return u1 > u0 ? (u1 - u0) * Math.hypot(dx, dy) : 0
}
/** La partie VISIBLE du lasso attendu — dans la fenêtre élargie de la marge
 * du tracé (c'est là que les tirets ont le droit d'être). */
function perimetreVisible(poly) {
  const r = [-MARGE_PX, -MARGE_PX, W + MARGE_PX, H + MARGE_PX]
  let l = 0
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i]
    const [bx, by] = poly[(i + 1) % poly.length]
    l += longueurDans(ax, ay, bx, by, r)
  }
  return l
}

/**
 * (c) LA FRONTIÈRE AFFICHÉE SUIT-ELLE L'ENCRE ? — chaque bout de tiret à
 * ≤ `EPS_PX` du lasso attendu, et la longueur tracée dans le motif du style.
 * Rend la mesure ; le verdict est à l'appelant (la contre-preuve inverse).
 */
function suit(s, poly, motif = MOTIF_PROVISOIRE) {
  if (s === null) return { ok: false, txt: 'sonde absente' }
  if (poly === null) return { ok: false, txt: 'lasso attendu injoignable' }
  let pire = 0
  let long = 0
  for (const [x0, y0, x1, y1] of s.segments) {
    const d = Math.max(distPoly(x0, y0, poly), distPoly(x1, y1, poly))
    if (!(d <= pire)) pire = d
    long += Math.hypot(x1 - x0, y1 - y0)
  }
  const vis = perimetreVisible(poly)
  const rapport = vis > 0 ? long / vis : NaN
  const ok = s.segments.length > 0 && pire <= EPS_PX && rapport >= motif[0] && rapport <= motif[1]
  return { ok, pire, rapport, txt: `${s.segments.length} tirets · écart max ${pire.toExponential(2)} px · tracé/visible ${Number.isFinite(rapport) ? rapport.toFixed(3) : rapport}` }
}

/** Le tas JS (CDP, octets exacts), en Mo. */
async function tasMo(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics')
  const m = metrics.find((x) => x.name === 'JSHeapUsedSize')
  return m ? m.value / 1e6 : NaN
}

/** La garde du tracé tient-elle ? (A52) */
function dansLaGarde(s) {
  return s !== null && s.instructions <= INSTR_MAX && s.nonFinis === 0 && s.maxAbs <= TRACE_BORNE_PX
}
const resumeSonde = (s) => (s === null ? 'sonde absente' : `${s.instructions} instr · ${s.cercles} cercles · max |coord| ${s.maxAbs.toExponential(2)} · non finis ${s.nonFinis}`)

/** Pose A puis B dans le nœud de la caméra, prémisses comprises. */
async function planter(page, cdp, j, nom, { etage, traits = [['A', TRAIT_A], ['B', TRAIT_B]] }) {
  const cam = await etageCam(page)
  const camOk = etage === null || cam.etage === etage
  j.cas(
    `${nom} · prémisse — la caméra est à l'étage ${etage}`,
    `étage ${etage}`,
    `node ${cam.node} · étage ${cam.etage} · zoom total ${cam.zoomTotal.toExponential(3)}`,
    camOk,
  )
  if (!camOk) return null
  const ids = {}
  await choisirOutil(page, 'technique')
  await reglerTaille(page, 9)
  for (const [n, pts] of traits) {
    const avant = new Set((await vivants(page)).map((t) => t.id))
    const gene = await tracer(page, cdp, pts)
    const neufs = (await vivants(page)).filter((t) => !avant.has(t.id))
    const ok = gene === null && neufs.length === 1 && neufs[0].nd === cam.node
    j.cas(`${nom} · prémisse — ${n} naît dans le nœud de la caméra`, `1 trait neuf, nd = ${cam.node}`, gene !== null ? `OBSTACLE : ${gene}` : `${neufs.length} neuf(s) · nd ${JSON.stringify(neufs.map((t) => t.nd))}`, ok)
    if (!ok) return null
    ids[n] = neufs[0]
  }
  return ids
}

/** Le lasso du décor : rendu du geste, sa référence DOCUMENT (dans le nœud de A),
 * la sélection et la découpe. */
async function lasser(page, cdp, j, nom, ids) {
  await outilLasso(page)
  await deselectionner(page)
  const pret = await etat(page)
  j.cas(`${nom} · prémisse — outil Lasso, rien de sélectionné, aucun chemin`, 'lasso · 0 · null', `${pret.outilModele}/${pret.modeModele} · ${pret.selection} · ${pret.chemin}`, pret.outilModele === 'lasso' && pret.modeModele === 'lasso' && pret.selection === 0 && pret.chemin === null)
  const ref = await versNoeud(page, LASSO, ids.A.nd)
  const gene = await tracer(page, cdp, LASSO)
  await dodo(page, 300)
  const sel = await page.evaluate(() => window.__encre.selectionIds())
  const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
  const e = await etat(page)
  return { gene, ref, sel, att, chemin: e.chemin }
}

/**
 * LES ORACLES D'UN PALIER (b, c) sur A et B déjà posés. `prisRef` = la part de
 * B prise à ×1 (null au premier palier, qui la fixe).
 */
async function jouerPalier(page, cdp, j, nom, ids, prisRef) {
  const cas = j.cas.bind(j)
  const r = await lasser(page, cdp, j, nom, ids)
  if (r.gene !== null) {
    cas(`${nom} · le lasso atteint le canvas`, 'aucun obstacle', `OBSTACLE : ${r.gene}`, false)
    return prisRef
  }
  // (b) — la sélection et la découpe, comme à ×1.
  cas(`${nom} · (b) le lasso prend A ENTIER`, `sélection = [${ids.A.id}]`, `sélection ${JSON.stringify(r.sel)}`, r.sel.length === 1 && r.sel[0] === ids.A.id)
  const dB = r.att.find((d) => d.id === ids.B.id)
  const pris = dB && Array.isArray(dB.pris) ? dB.pris : null
  const part = pris === null ? NaN : pris.reduce((a, v, i) => (i % 2 === 1 ? a + v - pris[i - 1] : a), 0)
  cas(
    `${nom} · (b) B est DÉCOUPÉ par le bord du lasso`,
    prisRef === null ? '1 découpe en attente (B), part prise entre 35 et 50 %' : `1 découpe en attente (B), part prise ${prisRef.toFixed(2)} % ± 1,5`,
    `${r.att.length} découpe(s) · B ${dB ? `pris ${JSON.stringify(pris)} → ${part.toFixed(2)} %` : 'absent'}`,
    r.att.length === 1 && dB !== undefined && (prisRef === null ? part >= 35 && part <= 50 : Math.abs(part - prisRef) <= 1.5),
  )
  cas(`${nom} · le chemin reste OUVERT au relâché`, 'chemin ouvert', `chemin ${JSON.stringify(r.chemin)}`, r.chemin !== null && r.chemin >= 3)
  // Prémisse de la sonde : elle voit la frontière.
  const s0 = await sonde(page)
  cas(`${nom} · prémisse — la sonde VOIT la frontière`, 'des tirets', resumeSonde(s0), s0 !== null && s0.segments.length > 0)
  // (c) — au repos.
  const nd = ids.A.nd
  const p0 = await attendu(page, r.ref, nd)
  const c0 = suit(s0, p0)
  cas(`${nom} · (c) au repos, la frontière suit l'encre`, `≤ ${EPS_PX} px, motif ${MOTIF_PROVISOIRE.join('–')}`, c0.txt, c0.ok)
  // Contre-preuve : le même tracé contre un lasso décalé de 3 px.
  const decale = p0 === null ? null : p0.map(([x, y]) => [x + 3, y])
  cas(`${nom} · (c) contre-preuve — lasso attendu décalé de 3 px`, 'doit tomber', suit(s0, decale).txt, suit(s0, decale).ok, { contrePreuve: true })
  // (c) — après un PAN.
  await panPx(page, 37, -23)
  const c1 = suit(await sonde(page), await attendu(page, r.ref, nd))
  cas(`${nom} · (c) après un pan, la frontière suit l'encre`, `≤ ${EPS_PX} px`, c1.txt, c1.ok)
  // (c) — après un ZOOM ×40 sur son bord droit (il traverse l'écran).
  // Le milieu du bord droit (sommet 18 du contour), là où il est APRÈS le pan.
  const p1 = await attendu(page, r.ref, nd)
  const bord = p1 === null ? BORD_DROIT : p1[18]
  await zoomPar(page, 40, bord, 400)
  const s2 = await sonde(page)
  const c2 = suit(s2, await attendu(page, r.ref, nd))
  cas(`${nom} · (c) après un zoom ×40 sur le bord, la frontière suit l'encre`, `≤ ${EPS_PX} px`, c2.txt, c2.ok)
  cas(`${nom} · (a) après le zoom ×40, la garde du tracé tient`, `≤ ${INSTR_MAX} instr, |coord| ≤ ${TRACE_BORNE_PX}, 0 non fini`, resumeSonde(s2), dansLaGarde(s2))
  // (c) — retour.
  await zoomPar(page, 1 / 40, bord, 400)
  await panPx(page, -37, 23)
  const c3 = suit(await sonde(page), await attendu(page, r.ref, nd))
  cas(`${nom} · (c) au retour, la frontière suit l'encre`, `≤ ${EPS_PX} px`, c3.txt, c3.ok)
  // Sortie : Échap vide la sélection ET la frontière (prémisse de la sonde).
  await deselectionner(page)
  const s4 = await sonde(page)
  cas(`${nom} · prémisse — Échap vide le Graphics du lasso`, '0 instruction', resumeSonde(s4), s4 !== null && s4.instructions === 0)
  return prisRef === null ? part : prisRef
}

/**
 * LES DEUX AUTRES FORMES DE L'OUTIL, même décor, même palier : le RECTANGLE
 * (marquee, frontière finale : tiret 6, blanc 4) et le POLYGONAL (trois taps,
 * chemin ouvert). Ils passent par la même frontière (`selectByLasso`) et, pour
 * le polygonal, par le même chemin (`finirTapDeSelection`) — A42 les tenait
 * tous deux à la racine.
 */
const RECT = [[850, 420], [950, 560]]
const TRIANGLE = [[900, 410], [990, 590], [810, 590]]
const MOTIF_FINAL = [0.5, 0.7]
async function jouerFormes(page, cdp, j, nom, ids) {
  const cas = j.cas.bind(j)
  const nd = ids.A.nd
  // Rectangle : un glissé d'un coin à l'autre.
  await deselectionner(page)
  await choisirModeSelection(page, 'rect')
  const coins = [RECT[0], [RECT[1][0], RECT[0][1]], RECT[1], [RECT[0][0], RECT[1][1]]]
  const refR = await versNoeud(page, coins, nd)
  const gR = await tracer(page, cdp, segment(RECT[0][0], RECT[0][1], RECT[1][0], RECT[1][1], 16, 0.5))
  await dodo(page, 300)
  const selR = await page.evaluate(() => window.__encre.selectionIds())
  cas(`${nom} · rectangle — il prend A`, `sélection = [${ids.A.id}]`, gR !== null ? `OBSTACLE : ${gR}` : `sélection ${JSON.stringify(selR)}`, gR === null && selR.length === 1 && selR[0] === ids.A.id)
  const cR = suit(await sonde(page), await attendu(page, refR, nd), MOTIF_FINAL)
  cas(`${nom} · rectangle — sa frontière suit l'encre`, `≤ ${EPS_PX} px, motif ${MOTIF_FINAL.join('–')}`, cR.txt, cR.ok)
  // Polygonal : trois taps.
  await deselectionner(page)
  await choisirModeSelection(page, 'polygonal')
  const refP = await versNoeud(page, TRIANGLE, nd)
  let gP = null
  for (const [x, y] of TRIANGLE) {
    gP = gP ?? (await tracer(page, cdp, [[x, y, 0.5]]))
  }
  await dodo(page, 300)
  const selP = await page.evaluate(() => window.__encre.selectionIds())
  const eP = await etat(page)
  cas(`${nom} · polygonal (3 taps) — il prend A, chemin ouvert à 3 sommets`, `sélection = [${ids.A.id}] · chemin 3`, gP !== null ? `OBSTACLE : ${gP}` : `sélection ${JSON.stringify(selP)} · chemin ${eP.chemin}`, gP === null && selP.length === 1 && selP[0] === ids.A.id && eP.chemin === 3)
  const cP = suit(await sonde(page), await attendu(page, refP, nd))
  cas(`${nom} · polygonal — sa frontière suit l'encre`, `≤ ${EPS_PX} px, motif ${MOTIF_PROVISOIRE.join('–')}`, cP.txt, cP.ok)
  await deselectionner(page)
  await choisirModeSelection(page, 'lasso')
}

/**
 * (a) UN BALAYAGE CONTINU du zoom, ×2 par pas, de `z0` à `z1` puis retour, autour
 * d'`ancre` (px écran). À chaque pas : page vivante, garde du tracé, tas, coût de
 * reconstruction ; et si `suivre`, la frontière suit l'encre (c). Rend `false`
 * si le balayage a dû s'arrêter (plantage ou garde du banc).
 */
async function balayer(page, cdp, j, nom, { z0, z1, ancre, ref, nd, suivre, etat0, etageVise }) {
  const cas = j.cas.bind(j)
  let crash = false
  page.once('crash', () => (crash = true))
  const tas0 = await tasMo(cdp)
  let pireTas = tas0
  let pireInstr = 0
  let pireMax = 0
  let nonFinis = 0
  let pireMs = 0
  let pireEcart = 0
  let pireRapport = [Infinity, -Infinity]
  let pasSuivis = 0
  let pasVides = 0
  let etageMax = 0
  let arret = null
  const pas = Math.round(Math.log2(z1 / z0))
  const trajet = [...Array(pas).fill(2), ...Array(pas).fill(0.5)]
  let k = 0
  try {
    await page.evaluate(() => window.__encre.frontiereReset())
    for (const f of trajet) {
      k++
      await zoomPar(page, f, ancre, 120)
      const s = await sonde(page)
      const t = await tasMo(cdp)
      const ms = (await page.evaluate(() => window.__encre.signaletique().frontiere)).pireMs
      const et = (await etageCam(page)).etage
      if (et > etageMax) etageMax = et
      if (t > pireTas) pireTas = t
      if (ms > pireMs) pireMs = ms
      if (s !== null) {
        if (s.instructions > pireInstr) pireInstr = s.instructions
        if (s.maxAbs > pireMax) pireMax = s.maxAbs
        nonFinis += s.nonFinis
      }
      if (suivre) {
        const c = suit(s, await attendu(page, ref, nd))
        if (c.ok) pasSuivis++
        else if (s !== null && s.segments.length === 0) pasVides++
        if (Number.isFinite(c.pire) && c.pire > pireEcart) pireEcart = c.pire
        if (Number.isFinite(c.rapport)) pireRapport = [Math.min(pireRapport[0], c.rapport), Math.max(pireRapport[1], c.rapport)]
      }
      if (t - tas0 > TAS_ARRET_MO || (s !== null && s.instructions > INSTR_ARRET)) {
        arret = `garde du banc au pas ${k} : tas +${(t - tas0).toFixed(0)} Mo, ${s?.instructions} instructions`
        break
      }
    }
  } catch (e) {
    arret = `${crash ? 'PAGE TOMBÉE' : 'exception'} au pas ${k} (${String(e?.message ?? e).slice(0, 80)})`
  }
  cas(`${nom} · (a) la page vit tout le balayage (${pas} pas ×2 aller, ${pas} retour)`, 'vivante, balayage complet', arret ?? `vivante · ${trajet.length} pas · étage max ${etageMax}`, arret === null && !crash)
  if (arret !== null) return false
  // Le titre promet un palier : il se PROUVE (leçon n°109).
  cas(`${nom} · prémisse — le balayage atteint l'étage ${etageVise}`, `étage max ${etageVise}`, `étage max ${etageMax}`, etageMax === etageVise)
  cas(`${nom} · (a) la garde du tracé tient à chaque pas`, `≤ ${INSTR_MAX} instr, |coord| ≤ ${TRACE_BORNE_PX}, 0 non fini`, `pire : ${pireInstr} instr · max |coord| ${pireMax.toExponential(2)} · non finis ${nonFinis}`, pireInstr <= INSTR_MAX && pireMax <= TRACE_BORNE_PX && nonFinis === 0)
  cas(`${nom} · (a) le tas JS ne dérive pas`, `≤ +${TAS_MAX_MO} Mo`, `départ ${tas0.toFixed(0)} Mo · pire ${pireTas.toFixed(0)} Mo (+${(pireTas - tas0).toFixed(0)})`, pireTas - tas0 <= TAS_MAX_MO)
  cas(`${nom} · (a) une reconstruction de la frontière reste bornée`, `≤ ${RECONSTRUCTION_MAX_MS} ms`, `pire ${pireMs} ms`, pireMs <= RECONSTRUCTION_MAX_MS)
  if (suivre) {
    cas(
      `${nom} · (c) à CHAQUE pas, la frontière (à l'écran) suit l'encre`,
      `${trajet.length} pas suivis`,
      `${pasSuivis} suivis · ${pasVides} vides · écart max ${pireEcart.toExponential(2)} px · tracé/visible ${pireRapport.map((v) => v.toFixed(3)).join('–')}`,
      pasSuivis === trajet.length,
    )
  }
  // Au retour : le chemin, la sélection, la frontière juste.
  const e1 = await etat(page)
  const sel1 = await page.evaluate(() => window.__encre.selectionIds())
  cas(`${nom} · au retour, le chemin est toujours ouvert et la sélection inchangée`, `chemin ${etat0.chemin} · sélection ${JSON.stringify(etat0.sel)} · ${etat0.enAttente} découpe(s)`, `chemin ${e1.chemin} · sélection ${JSON.stringify(sel1)} · ${e1.enAttente} découpe(s)`, e1.chemin === etat0.chemin && JSON.stringify(sel1) === JSON.stringify(etat0.sel) && e1.enAttente === etat0.enAttente)
  const c = suit(await sonde(page), await attendu(page, ref, nd))
  cas(`${nom} · au retour, la frontière suit l'encre`, `≤ ${EPS_PX} px`, c.txt, c.ok)
  return true
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC — le lasso en zoom profond (A42 · A52)', async (j) => {
  /* ══ Décor 1 : un nœud par palier, ×1 → ×10⁶ → ×10¹² → ×10²⁰ ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      let prisRef = null
      for (const [nom, z, etage] of [
        ['×1', 1, 0],
        ['×10⁶', 1e6, 0],
        ['×10¹²', 1e12, 1],
        ['×10²⁰', 1e20, 2],
      ]) {
        if (z !== 1) await poserZoom(page, z, ANCRE_ZOOM)
        const ids = await planter(page, cdp, j, nom, { etage })
        if (ids === null) {
          j.nonJoue(`paliers à partir de ${nom}`, `le palier ${nom} n’a pas planté son décor`)
          break
        }
        prisRef = await jouerPalier(page, cdp, j, nom, ids, prisRef)
        await jouerFormes(page, cdp, j, nom, ids)
      }
      j.cas('décor 1 · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ Décor 2 : À CHEVAL — A à la racine (×3·10⁹), B né dans l'étage 1 ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await poserZoom(page, 3e9, ANCRE_ZOOM)
      const a = await planter(page, cdp, j, 'à cheval (racine)', { etage: 0, traits: [['A', segment(900, 470, 900, 530, 12, 0.5)]] })
      if (a !== null) {
        // ×2 autour du centre de A : il double sur place, et la caméra descend.
        await poserZoom(page, 6e9, [900, 500], 600)
        const b = await planter(page, cdp, j, 'à cheval (étage 1)', { etage: 1, traits: [['B', TRAIT_B]] })
        if (b !== null) {
          const ids = { A: a.A, B: b.B }
          j.cas('à cheval · prémisse — A et B vivent dans DEUX nœuds', 'nd(A) ≠ nd(B)', `nd A ${ids.A.nd} · nd B ${ids.B.nd}`, ids.A.nd !== ids.B.nd)
          await jouerPalier(page, cdp, j, 'à cheval', ids, null)
        }
      }
      j.cas('décor 2 · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ Décor 3 : A52 — lasso OUVERT à ×10¹², balayages ×10¹² ↔ ×10²⁰ ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await cdp.send('Performance.enable')
      await poserZoom(page, 1e6, ANCRE_ZOOM)
      // Un trait à ×10⁶ d'abord : le plafond de zoom se dérive de l'encre
      // (`RATIO_MAX` × le drawZoom le plus fin) — sur un document vide, il
      // arrêterait la caméra à ×10¹¹.
      const t0 = await planter(page, cdp, j, 'A52 (encre de départ)', { etage: 0, traits: [['T0', segment(300, 150, 300, 250, 12, 0.5)]] })
      await poserZoom(page, 1e12, ANCRE_ZOOM)
      const cam0 = await etageCam(page)
      j.cas('A52 · prémisse — le lasso se pose bien à ×10¹²', 'zoom total 1e12 (± 1 %)', `zoom total ${cam0.zoomTotal.toExponential(3)}`, t0 !== null && Math.abs(cam0.zoomTotal / 1e12 - 1) < 0.01)
      const ids = await planter(page, cdp, j, 'A52 ×10¹²', { etage: 1 })
      if (ids !== null) {
        const r = await lasser(page, cdp, j, 'A52 ×10¹²', ids)
        const e0 = await etat(page)
        const etat0 = { chemin: e0.chemin, sel: r.sel, enAttente: e0.enAttente }
        j.cas('A52 ×10¹² · prémisse — lasso relâché, chemin OUVERT, frontière tracée', 'chemin ouvert, A pris', `chemin ${e0.chemin} · sélection ${JSON.stringify(r.sel)} · ${resumeSonde(await sonde(page))}`, e0.chemin !== null && r.sel.length === 1)
        const vivant = await balayer(page, cdp, j, 'A52 ×10¹² → ×10²⁰, ancre LOIN du lasso', { z0: 1e12, z1: 1e20, ancre: ANCRE_ZOOM, ref: r.ref, nd: ids.A.nd, suivre: false, etat0, etageVise: 2 })
        if (vivant) {
          await balayer(page, cdp, j, 'A52 ×10¹² → ×10²⁰, ancre SUR le bord du lasso', { z0: 1e12, z1: 1e20, ancre: BORD_DROIT, ref: r.ref, nd: ids.A.nd, suivre: true, etat0, etageVise: 2 })
          // Dézoom AU-DESSUS du nœud du lasso : injoignable, la frontière et le
          // chemin disparaissent PROPREMENT (rien n'est tracé, rien ne tombe).
          let crash = false
          page.once('crash', () => (crash = true))
          try {
            await poserZoom(page, 1e8, ANCRE_ZOOM, 600)
            const cam = await etageCam(page)
            const s = await sonde(page)
            const joignable = (await attendu(page, r.ref, ids.A.nd)) !== null
            j.cas(
              'A52 · dézoom à ×10⁸, au-dessus du nœud du lasso : tracé caché proprement',
              'nœud du lasso injoignable, 0 instruction, page vivante',
              `étage ${cam.etage} · nœud ${joignable ? 'JOIGNABLE' : 'injoignable'} · ${resumeSonde(s)}`,
              !crash && !joignable && s !== null && s.instructions === 0,
            )
            // Et le RETOUR à ×10¹² : que la caméra retrouve ou non le même nœud
            // dépend de la table, pas du lasso — une note, pas un oracle.
            await poserZoom(page, 1e12, ANCRE_ZOOM, 600)
            const retour = (await attendu(page, r.ref, ids.A.nd)) !== null
            const e2 = await etat(page)
            j.note(`A52 · retour à ×10¹² après le dézoom : nœud du lasso ${retour ? 'rejoint' : 'NON rejoint'} · chemin ${e2.chemin} · sélection ${e2.selection} · ${resumeSonde(await sonde(page))}`)
            // Chemin INJOIGNABLE puis un posé de l'outil en Polygonal (où tout
            // posé prolonge) : il est ABANDONNÉ au posé, et le tap en ouvre un
            // neuf — jamais prolongé depuis un repère qu'on ne sait plus projeter.
            await poserZoom(page, 1e8, ANCRE_ZOOM, 600)
            const avantTap = await etat(page)
            await choisirModeSelection(page, 'polygonal')
            const gT = await tracer(page, cdp, [[300, 300, 0.5]])
            const e3 = await etat(page)
            j.cas(
              'A52 · chemin injoignable : le posé suivant (Polygonal) l’abandonne et en ouvre un neuf',
              `avant : chemin ${avantTap.chemin} injoignable · après : chemin à 1 sommet`,
              gT !== null ? `OBSTACLE : ${gT}` : `avant ${avantTap.chemin} · après ${e3.chemin} · ${resumeSonde(await sonde(page))}`,
              gT === null && avantTap.chemin !== null && avantTap.chemin > 1 && e3.chemin === 1,
            )
            await deselectionner(page)
          } catch (e) {
            j.cas('A52 · dézoom à ×10⁸, au-dessus du nœud du lasso : tracé caché proprement', 'page vivante', `${crash ? 'PAGE TOMBÉE' : 'exception'} : ${String(e?.message ?? e).slice(0, 80)}`, false)
          }
        }
      }
      j.cas('décor 3 · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } catch (e) {
      j.cas('décor 3 · déroulé', 'sans exception', String(e?.message ?? e).slice(0, 120), false)
    } finally {
      await fermer()
    }
  }

  /* ══ Décor 3b : A52 À LA RACINE — lasso à ×1, balayage ×1 ↔ ×10⁹ ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await cdp.send('Performance.enable')
      const ids = await planter(page, cdp, j, 'A52 racine', { etage: 0 })
      if (ids !== null) {
        const r = await lasser(page, cdp, j, 'A52 racine', ids)
        const e0 = await etat(page)
        const etat0 = { chemin: e0.chemin, sel: r.sel, enAttente: e0.enAttente }
        await balayer(page, cdp, j, 'A52 racine ×1 → ×10⁹, ancre SUR le bord du lasso', { z0: 1, z1: 1e9, ancre: BORD_DROIT, ref: r.ref, nd: ids.A.nd, suivre: true, etat0, etageVise: 0 })
      }
      j.cas('décor 3b · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } catch (e) {
      j.cas('décor 3b · déroulé', 'sans exception', String(e?.message ?? e).slice(0, 120), false)
    } finally {
      await fermer()
    }
  }

  /* ══ Décor 4 : (d) ×1 IDENTIQUE AU BIT, témoin contre ce build, ?seed=8000 ══ */
  if (TEMOIN === null) {
    j.nonJoue('(d) ×1 identique au bit sur ?seed=8000', 'témoin absent — ENCRE_TEMOIN=<url du build de HEAD servi à part>')
  } else {
    const query = '?seed=8000' + (QUERY.startsWith('?') ? '&' + QUERY.slice(1) : QUERY)
    const image = (page) =>
      page.evaluate(() => {
        const E = window.__encre
        const px = E.app.renderer.extract.pixels({ target: E.app.stage }).pixels
        let h = 2166136261
        for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 16777619) >>> 0
        return h.toString(16)
      })
    const releve = async (page) => {
      const s = await sonde(page, 100000)
      const e = await etat(page)
      return {
        sel: await page.evaluate(() => window.__encre.selectionIds()),
        enAttente: e.enAttente,
        chemin: e.chemin,
        trace: s === null ? null : { n: s.instructions, c: s.cercles, seg: s.segments },
        image: await image(page),
      }
    }
    const LASSO2 = contour([[520, 260], [760, 280], [740, 520], [540, 500], [520, 260]], 16)
    const scenario = async (base) => {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query, base, w: W, h: H })
      const r = {}
      try {
        await dodo(page, 1500)
        await outilLasso(page)
        await geste(cdp, LASSO2, { type: 'pen' })
        await dodo(page, 1200)
        r.lasso = await releve(page)
        await page.evaluate(() => window.__encre.signaletique({ feather: 12 }))
        await dodo(page, 600)
        r.feather = await releve(page)
        await page.evaluate(() => window.__encre.signaletique({ feather: 0 }))
        await deselectionner(page)
        await choisirModeSelection(page, 'polygonal')
        for (const [x, y] of [[560, 300], [720, 320], [640, 480]]) {
          await geste(cdp, [[x, y, 0.5]], { type: 'pen' })
          await dodo(page, 250)
        }
        await dodo(page, 1000)
        r.polygonal = await releve(page)
        await poserZoom(page, 0.5, [640, 400], 1500)
        r.dezoom = await releve(page)
        r.erreurs = erreurs.length
      } finally {
        await fermer()
      }
      return r
    }
    const a = await scenario(TEMOIN)
    const b = await scenario(BASE)
    for (const k of ['lasso', 'feather', 'polygonal', 'dezoom']) {
      const ja = JSON.stringify(a[k])
      const jb = JSON.stringify(b[k])
      const res = (r) => (r ? `sél ${r.sel.length} · ${r.enAttente} découpe(s) · chemin ${r.chemin} · tracé ${r.trace?.n} instr · image ${r.image}` : 'absent')
      j.cas(`(d) ${k} — témoin et build identiques AU BIT (sélection, tracé, image)`, res(a[k]), res(b[k]) + (ja === jb ? '' : ' — DIFFÈRE'), ja === jb && a[k] !== undefined)
    }
    j.cas('(d) contre-preuve — le Feather change le tracé et l’image', 'doit tomber', `image ${b.lasso?.image} → ${b.feather?.image}`, JSON.stringify(b.lasso) === JSON.stringify(b.feather), { contrePreuve: true })
    j.cas('(d) aucune erreur de page', '0 / 0', `${a.erreurs} / ${b.erreurs}`, a.erreurs === 0 && b.erreurs === 0)
  }
})
