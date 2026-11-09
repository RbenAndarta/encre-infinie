/**
 * BANC — LES LIGNES D'ALIGNEMENT D'UNE SÉLECTION EN ZOOM PROFOND (constat A9
 * de l'atelier, `docs/atelier/constats.md` ; P0 du comparatif, zone 3).
 *
 * Le constat : `ouvrirSnapBoite` interrogeait l'index de la RACINE avec les
 * bornes de vue de la RACINE, et rangeait les bords des traits trouvés à côté
 * d'une boîte de sélection exprimée dans les unités de SON nœud — la même
 * classe que A1 (la gomme, leçon n°162). Le seuil (`SNAP_BOITE_PX / zoom de la
 * racine`) et les guides (projetés par `worldToScreenX/Y`, donc depuis la
 * racine) portaient la même confusion.
 *
 * ═══════════════ CE QU'IL MESURE, ET POURQUOI CE PROTOCOLE-LÀ ═══════════════
 *
 * LE MÊME DÉCOR, LES MÊMES GESTES D'ÉCRAN, À CHAQUE PALIER : un trait vertical
 * A, un horizontal B, un court vertical S qu'on sélectionne d'un tap puis qu'on
 * glisse à 2,5 px de A (bord gauche de S contre bord droit de A) et à 2 px de B
 * (bas de S contre haut de B). Paliers : ×1 et ×10⁶ (racine), ×10¹² (étage 1)
 * et ×10²⁰ (étage 2), plus un décor À CHEVAL sur deux nœuds (A tracé à la
 * racine à ×3·10⁹, B et S nés dans l'étage 1 après un zoom ×2) — le cas « j'ai
 * dessiné, j'ai zoomé, je continue » qui fait vivre deux nœuds sous les yeux.
 * Décor 3 (scénario de la garde d'A9) : la SÉLECTION vit dans un nœud ANCÊTRE
 * de la caméra — A et S à la racine (×3·10⁹), bascule dans l'étage 1
 * (×4,5·10⁹), B dans l'étage 1 : les lignes de B descendent d'un étage, les
 * guides remontent la chaîne ; le coût `table.chaine()` y est relevé en note.
 * Décor 4 : l'aimant BASCULÉ pointe posée (défaut soupçonné par la garde
 * d'A9, MESURÉ INATTEIGNABLE : la barre refuse la bascule pendant un geste) —
 * le contrat « indicateur = état effectif, pas de recul, accroché si et
 * seulement si l'aimant est effectif » est gardé quel que soit le mécanisme.
 *
 * TOUT SE DÉRIVE DU DOCUMENT (n°48) : les lignes attendues sont les bbox des
 * traits vivants, dans les unités de LEUR nœud, projetées à l'écran par la
 * triade du rendu (`noeudVersEcran`, jamais `worldToScreenX` qui part de la
 * racine). La correction attendue est rejouée côté banc (même règle que
 * `corrigerAxe` : jaunes d'abord, plus petite distance sous 6 px), et la
 * géométrie du décor est une PRÉMISSE : l'accrochage visé doit être le seul
 * sous le seuil, avec au moins un pixel de marge sur le suivant.
 *
 * LES ORACLES, par palier :
 *  1. le NOMBRE de lignes bleues = celui du document (2 voisins × 3 lignes) ;
 *  2. les lignes ELLES-MÊMES, projetées à l'écran, = celles du document, et les
 *     jaunes ∈ { centre de la vue, axes du canvas } — AUCUN fantôme ;
 *  3. pendant le glissement, le guide allumé est BLEU et tombe sur la ligne
 *     attendue (px écran) ;
 *  4. au lâcher, le DOCUMENT : bord gauche de S = bord droit de A, bas de S =
 *     haut de B, à 0,05 px près ;
 *  5. transposition : les lignes vues à ×10⁶, ×10¹², ×10²⁰ sont celles de ×1.
 * Contre-preuve à chaque palier : le même glissement ⌥ maintenu (accrochage
 * suspendu) laisse S à 2,5 px de A — l'oracle 4 DOIT tomber dessus, sans quoi
 * il ne distinguerait pas « accroché » de « posé là par la pointe ».
 *
 * ⚠️ Les oracles 2 et 5 lisent les listes de candidats que `accrochage()` ne
 * publie que depuis le correctif A9 : sur un build qui ne les a pas, ils sont
 * déclarés NON JOUÉS (instrument absent), jamais comptés verts ni rouges.
 *
 * ⚠️ SANS `?seed=` — un semis pose des traits dans le décor. Le contexte
 * Playwright fournit une IndexedDB VIERGE et ÉPHÉMÈRE, sur un port qui n'est
 * pas celui de Reda : son document n'est jamais touché.
 *
 *   ENCRE_URL=http://localhost:5244 npm run banc:snap-profond
 *   ENCRE_URL=http://localhost:5244 BANC_QUERY='?legacy=1' npm run banc:snap-profond
 */

import { bitsModif, frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, etat, obstacle, reglerMagnetisme, reglerTaille } from './pilote.mjs'

const W = 1280
const H = 800

/** `SNAP_BOITE_PX_DEFAUT` de `main.ts` — le seuil d'accrochage de la boîte, px
 * écran, à la Distance d'usine (contexte neuf : aucune Distance réglée). */
const TOL_PX = 6
/** Écart visé entre le bord de S et la ligne qu'il doit attraper, px écran. */
const ECART_X = 2.5
const ECART_Y = 2
/** Marge exigée entre l'accrochage visé et le SUIVANT (prémisse du décor) : un
 * décor où deux lignes se disputent le même pixel ne dirait rien de la
 * correction, seulement de l'ordre de parcours. */
const MARGE_PX = 1
/** Tolérance de position, px écran. L'accrochage pose le bord SUR la ligne (au
 * dernier bit près, en unités du nœud) ; l'écart libre vaut 2,5 px. */
const EPS_PX = 0.05
/** `BANC_QUERY=?legacy=1` rejoue le banc sur le moteur par mesh individuel : la
 * construction des lignes ne dépend pas du moteur de rendu, et c'est ce qu'on
 * vérifie (leçon n°27). Jamais `?seed=` : le semis tomberait dans le décor. */
const QUERY = process.env.BANC_QUERY ?? ''

/** Le décor, en px d'écran — IDENTIQUE à chaque palier. */
const TRAIT_A = segment(300, 150, 300, 330, 24, 0.5)
const TRAIT_B = segment(380, 650, 560, 650, 24, 0.5)
const TRAIT_S = segment(900, 450, 900, 550, 16, 0.5)
/** Le point d'écran vers lequel on zoome entre deux paliers : VIDE au palier
 * d'avant (à 800 px de A), donc le décor précédent part à ~10⁶× plus loin. */
const ANCRE_ZOOM = [1100, 150]

/* ─────────────────────────────── outillage ─────────────────────────────── */

const dodo = async (page, ms = 350) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** Pose le zoom TOTAL visé autour d'un point d'écran — `zoomAtDirect`, l'écrivain
 * du pincement, le seul qui exerce la bascule d'étage (une par frame : on
 * attend). Même idiome que `banc:naissance-profonde`. */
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

/** Les traits VIVANTS du document (n°48) : id, nœud, calque, bbox locale. */
const vivants = (page) =>
  page.evaluate(() =>
    window.__encre.strokes
      .filter((s) => !s.deleted)
      .map((s) => ({ id: s.id, nd: s.nd ?? 0, layerId: s.layerId, erase: s.erase === true })),
  )

async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) return gene
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 350)
  return null
}

/**
 * LE DOCUMENT VU DE L'ÉCRAN — chaque trait vivant, sa bbox projetée en px ÉCRAN
 * depuis SON nœud (`noeudVersEcran`, la triade du rendu), et la précision de ce
 * nœud à l'endroit regardé (`ulp(centre de la vue) × zoom du nœud`). Plus les
 * jaunes attendus : le centre de la vue et les axes du canvas (le point (0, 0)
 * de la RACINE, projeté par la frontière `worldToScreenX/Y`, qui est faite pour
 * lui). Tout est recalculé à chaque appel : aucune sonde d'écran mémorisée (n°46).
 */
const docEcran = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const c = E.camera
    const w = c.viewW
    const h = c.viewH
    const traits = []
    for (const s of E.strokes) {
      if (s.deleted) continue
      const nd = s.nd ?? 0
      // Centre de la vue dans les unités du nœud : faux ⇒ nœud hors de la
      // chaîne de la caméra (encre invisible, jamais candidate).
      if (!c.ecranVersNoeud(w / 2, h / 2, nd)) {
        traits.push({ id: s.id, nd, joignable: false })
        continue
      }
      const vcx = c.ptX
      const vcy = c.ptY
      const precisionPx = Math.max(Math.abs(vcx), Math.abs(vcy)) * 2 ** -52 * c.vueZoom
      c.noeudVersEcran(s.wx0, vcy, nd)
      const x0 = c.ecrX
      c.noeudVersEcran(s.wx1, vcy, nd)
      const x1 = c.ecrX
      c.noeudVersEcran(vcx, s.wy0, nd)
      const y0 = c.ecrY
      c.noeudVersEcran(vcx, s.wy1, nd)
      const y1 = c.ecrY
      traits.push({ id: s.id, nd, joignable: true, layerId: s.layerId, erase: s.erase === true, x0, x1, y0, y1, precisionPx })
    }
    return {
      traits,
      actif: E.state().actif,
      axeX: c.worldToScreenX(0, c.y),
      axeY: c.worldToScreenY(c.x, 0),
      w,
      h,
    }
  })

/** Une valeur dans les unités du nœud `nd`, projetée à l'écran (X puis Y). */
const projeter = (page, nd, xs, ys) =>
  page.evaluate(
    ([n, lx, ly]) => {
      const c = window.__encre.camera
      if (!c.ecranVersNoeud(c.viewW / 2, c.viewH / 2, n)) return null
      const vcx = c.ptX
      const vcy = c.ptY
      const X = lx.map((v) => (c.noeudVersEcran(v, vcy, n) ? c.ecrX : NaN))
      const Y = ly.map((v) => (c.noeudVersEcran(vcx, v, n) ? c.ecrY : NaN))
      return { X, Y }
    },
    [nd, xs, ys],
  )

/**
 * LES LIGNES ATTENDUES — les voisins de S (vivants, pas de gomme, calque actif,
 * dans la chaîne de la caméra, bbox À L'ÉCRAN), trois lignes par axe et par
 * voisin. Un voisin d'un AUTRE nœud que S dont la précision dépasse le
 * demi-pixel ne compte pas (règle du correctif, la même que les bandes sœurs) :
 * le banc l'annonce, et ses décors restent dans le régime précis.
 */
function lignesAttendues(doc, idS) {
  const S = doc.traits.find((t) => t.id === idS)
  const voisins = doc.traits.filter(
    (t) =>
      t.id !== idS &&
      t.joignable &&
      !t.erase &&
      t.layerId === doc.actif &&
      t.x0 <= doc.w &&
      t.x1 >= 0 &&
      t.y0 <= doc.h &&
      t.y1 >= 0 &&
      (t.nd === S.nd || t.precisionPx < 0.5),
  )
  const X = []
  const Y = []
  for (const t of voisins) {
    X.push(t.x0, (t.x0 + t.x1) / 2, t.x1)
    Y.push(t.y0, (t.y0 + t.y1) / 2, t.y1)
  }
  return {
    S,
    voisins,
    X: X.sort((a, b) => a - b),
    Y: Y.sort((a, b) => a - b),
    jaunesX: [doc.w / 2, doc.axeX],
    jaunesY: [doc.h / 2, doc.axeY],
  }
}

/** La règle de `corrigerAxe`, rejouée en px écran : jaunes d'abord, plus petite
 * distance STRICTEMENT sous le seuil. Rend aussi la seconde meilleure distance
 * (sur une AUTRE ligne), pour la marge de la prémisse. */
function accrochageAttendu(bleues, jaunes, p0, pc, p1) {
  let best = TOL_PX
  let corr = 0
  let ligne = NaN
  let jaune = false
  const toutes = []
  for (let src = 0; src < 2; src++) {
    const arr = src === 0 ? jaunes : bleues
    for (const v of arr) {
      for (const p of [p0, pc, p1]) {
        const d = v - p
        const a = Math.abs(d)
        toutes.push({ a, v })
        if (a < best) {
          best = a
          corr = d
          ligne = v
          jaune = src === 0
        }
      }
    }
  }
  const second = toutes.filter((t) => Math.abs(t.v - ligne) > 1e-9).reduce((m, t) => Math.min(m, t.a), Infinity)
  return { corr, ligne, jaune, best: Number.isNaN(ligne) ? Infinity : best, second }
}

/** Glisse la sélection : posé SANS modificateur (⌥ au posé est la pipette),
 * huit mouvements PORTANT ⌥ si demandé, et la pointe reste POSÉE — l'appelant
 * lit les guides puis relâche. */
async function glisser(cdp, x0, y0, x1, y1, alt) {
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: x0, y: y0, force: 0.5, modifiers: 0 })
  const m = bitsModif({ alt })
  for (let i = 1; i <= 8; i++) {
    const u = i / 8
    await cdp.send('Input.dispatchMouseEvent', {
      ...commun,
      type: 'mouseMoved',
      x: x0 + (x1 - x0) * u,
      y: y0 + (y1 - y0) * u,
      force: 0.5,
      modifiers: m,
    })
  }
}

const accrochage = (page) => page.evaluate(() => window.__encre.accrochage())

const ecartMax = (a, b) => {
  if (a.length !== b.length) return Infinity
  let m = 0
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]))
  return m
}
const r2 = (v) => (Number.isFinite(v) ? +v.toFixed(3) : String(v))

/* ─────────────────────────────── un décor ─────────────────────────────── */

const TRAITS = { A: TRAIT_A, B: TRAIT_B, S: TRAIT_S }

/** Trace les traits demandés (parmi A, B, S, dans cet ordre) là où regarde la
 * caméra, et rend leurs ids — ou `null` après avoir dit pourquoi. Tous doivent
 * NAÎTRE dans le nœud de la caméra. */
async function planterDecor(page, cdp, j, nom, { etage, traits = ['A', 'B', 'S'] }) {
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
  const plan = traits.map((n) => [n, TRAITS[n]])
  const obs = []
  for (const [, pts] of plan) obs.push(await tracer(page, cdp, pts))
  const neufs = (await vivants(page)).filter((t) => !avant.has(t.id))
  const gene = obs.find((o) => o !== null) ?? null
  const ok = gene === null && neufs.length === plan.length && neufs.every((t) => t.nd === cam.node && !t.erase)
  j.cas(
    `${nom} · prémisse — ${plan.map(([n]) => n).join(', ')} NAISSENT dans le nœud de la caméra`,
    `${plan.length} traits neufs, tous à nd = ${cam.node}`,
    gene !== null ? `OBSTACLE : ${gene}` : `${neufs.length} neuf(s) · nd ${JSON.stringify(neufs.map((t) => t.nd))}`,
    ok,
  )
  if (!ok) return null
  const ids = {}
  plan.forEach(([n], i) => (ids[n] = neufs[i].id))
  return ids
}

/**
 * Sélectionne S d'un TAP sur son encre, dérive la géométrie attendue du
 * document, et rend ce dont les glissements ont besoin — ou `null`.
 *
 * Un tap, pas un lasso : le lasso à main levée passe par un chemin rangé en
 * unités de RACINE (`chemin`, `cheminVersEcran`), qui s'effondre quand
 * `ulp(x racine) × zoom` dépasse le pixel — mesuré INERTE à ×10²⁰ sur ce décor
 * (sélection 0, sur HEAD comme après A9 : défaut préexistant, signalé à part).
 * Le tap vise par `noeudsActifs()` + `indexFor(nd)` et marche à tout palier.
 */
async function preparerGlisse(page, cdp, j, nom, { idA, idB, idS }) {
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  const doc0 = await docEcran(page)
  const S0 = doc0.traits.find((t) => t.id === idS)
  const tapX = (S0.x0 + S0.x1) / 2
  const tapY = S0.y0 + (S0.y1 - S0.y0) / 4
  const selectionner = async () => {
    const g = await tracer(page, cdp, [[tapX, tapY, 0.5]])
    const ids = await page.evaluate(() => window.__encre.selectionIds())
    return { g, ids }
  }
  const sel1 = await selectionner()
  const sel1Ok = sel1.g === null && sel1.ids.length === 1 && sel1.ids[0] === idS
  j.cas(
    `${nom} · prémisse — S seul est sélectionné (tap sur son encre)`,
    `sélection = [${idS}]`,
    sel1.g !== null ? `OBSTACLE : ${sel1.g}` : `sélection ${JSON.stringify(sel1.ids)}`,
    sel1Ok,
  )
  if (!sel1Ok) return null

  const L = lignesAttendues(doc0, idS)
  const A = doc0.traits.find((t) => t.id === idA)
  const B = doc0.traits.find((t) => t.id === idB)
  // La pointe va de S0 vers : bord gauche de S à 2,5 px à droite du bord droit
  // de A, bas de S à 2 px au-dessus du haut de B.
  const dx = A.x1 + ECART_X - S0.x0
  const dy = B.y0 - ECART_Y - S0.y1
  const libre = { x0: S0.x0 + dx, x1: S0.x1 + dx, y0: S0.y0 + dy, y1: S0.y1 + dy }
  const attX = accrochageAttendu(L.X, L.jaunesX, libre.x0, (libre.x0 + libre.x1) / 2, libre.x1)
  const attY = accrochageAttendu(L.Y, L.jaunesY, libre.y0, (libre.y0 + libre.y1) / 2, libre.y1)
  const geoOk =
    L.voisins.length === 2 &&
    !attX.jaune &&
    Math.abs(attX.ligne - A.x1) < 1e-6 &&
    attX.second >= attX.best + MARGE_PX &&
    !attY.jaune &&
    Math.abs(attY.ligne - B.y0) < 1e-6 &&
    attY.second >= attY.best + MARGE_PX
  j.cas(
    `${nom} · prémisse — le décor ne laisse qu'UN accrochage par axe`,
    `2 voisins à l'écran ; X : bord de S → bord droit de A à ${ECART_X} px, suivant ≥ +${MARGE_PX} px ; Y : bas de S → haut de B à ${ECART_Y} px`,
    `voisins ${L.voisins.map((t) => `${t.id}@nd${t.nd}`).join(', ')} · X ${r2(attX.best)} (suivant ${r2(attX.second)}) · Y ${r2(attY.best)} (suivant ${r2(attY.second)}) · précision des voisins ${L.voisins.map((t) => t.precisionPx.toExponential(1)).join(' / ')} px`,
    geoOk,
  )
  if (!geoOk) return null
  // Le POSÉ au quart haut de S, pas en son centre : S n'a que 9 px de large,
  // et son centre est à 4,5 px des nœuds latéraux de la boîte (`HANDLE_HIT` =
  // 12 px) — un posé là SAISIT une poignée et TRANSFORME au lieu de glisser
  // (mesuré au premier run : S étiré de 225 px à ×1, `requetesBoite` 0). Au
  // quart, le nœud le plus proche est à ~27 px.
  const cx0 = tapX
  const cy0 = tapY
  const geneGlisse = await obstacle(page, segment(cx0, cy0, cx0 + dx, cy0 + dy, 8, 0.5))
  if (geneGlisse !== null) {
    j.cas(`${nom} · prémisse — le glissement est sur le canvas`, 'aucun obstacle', geneGlisse, false)
    return null
  }
  const S = async () => (await docEcran(page)).traits.find((t) => t.id === idS)
  /** ⌘Z, puis resélection de S : la sélection d'avant l'annulation peut lui
   * survivre, on la vide (Échap) pour que le tap SÉLECTIONNE au lieu de saisir
   * la boîte. Rend vrai si S est revenu à sa place et est seul sélectionné. */
  const annulerEtReprendre = async () => {
    await page.keyboard.press('Meta+z')
    await dodo(page, 300)
    const Sret = await S()
    await page.keyboard.press('Escape')
    await dodo(page, 200)
    if ((await etat(page)).outilModele !== 'lasso') await choisirOutil(page, 'selection')
    const sel = await selectionner()
    return {
      ok:
        Math.abs(Sret.x0 - S0.x0) < EPS_PX &&
        Math.abs(Sret.y1 - S0.y1) < EPS_PX &&
        sel.g === null &&
        sel.ids.length === 1 &&
        sel.ids[0] === idS,
      texte: `ΔX ${r2(Sret.x0 - S0.x0)} · ΔY ${r2(Sret.y1 - S0.y1)} · sélection ${JSON.stringify(sel.ids)}${sel.g ? ` · OBSTACLE ${sel.g}` : ''}`,
    }
  }
  return { doc0, L, A, B, S0, dx, dy, cx0, cy0, S, annulerEtReprendre }
}

/**
 * Joue les deux glissements d'un décor : ⌥ (contre-preuve), ⌘Z, puis
 * aimanté — et rend ce que le palier suivant compare (transposition).
 */
async function jouerGlisse(page, cdp, j, nom, ids, reference) {
  const cas = j.cas.bind(j)
  const g = await preparerGlisse(page, cdp, j, nom, ids)
  if (g === null) return null
  const { L, A, B, S0, dx, dy, cx0, cy0 } = g

  /* ── 1. contre-preuve : ⌥ maintenu, la boîte suit la pointe ── */
  await glisser(cdp, cx0, cy0, cx0 + dx, cy0 + dy, true)
  await frame(page, 2)
  const accAlt = await accrochage(page)
  await relacher(cdp, cx0 + dx, cy0 + dy, 'pen')
  await dodo(page, 300)
  const Salt = await g.S()
  cas(
    `${nom} · ⌥ — aucun guide, et S reste là où la pointe l'a posé`,
    `guides éteints ; bord gauche de S à ${ECART_X} px du bord droit de A (± ${EPS_PX})`,
    `guides ${JSON.stringify([accAlt.guideX, accAlt.guideY])} · écart X ${r2(Salt.x0 - A.x1)} px · écart Y ${r2(B.y0 - Salt.y1)} px`,
    accAlt.guideX === null && accAlt.guideY === null && Math.abs(Salt.x0 - A.x1 - ECART_X) < EPS_PX,
  )
  j.cas(
    `${nom} · ⌥ — l'oracle « accroché » doit TOMBER sur un glissement libre`,
    `bord gauche de S = bord droit de A (± ${EPS_PX} px)`,
    `écart ${r2(Salt.x0 - A.x1)} px`,
    Math.abs(Salt.x0 - A.x1) < EPS_PX && Math.abs(B.y0 - Salt.y1) < EPS_PX,
    { contrePreuve: true },
  )
  const retour = await g.annulerEtReprendre()
  cas(
    `${nom} · prémisse — ⌘Z ramène S, qui est resélectionné`,
    `S à sa place d'origine (± 0,05 px), sélection = [${ids.idS}]`,
    retour.texte,
    retour.ok,
  )
  if (!retour.ok) return null

  /* ── 2. le glissement aimanté ── */
  await page.evaluate(() => window.__encre.accrochageReset())
  if (ids.mesurerChaine) await page.evaluate(() => window.__chaine.parMove.splice(0))
  await glisser(cdp, cx0, cy0, cx0 + dx, cy0 + dy, false)
  await frame(page, 2)
  const acc = await accrochage(page)
  if (ids.mesurerChaine) {
    const m = await page.evaluate(() => window.__chaine.parMove.splice(0))
    const f = await chaineParFrame(page)
    j.note(`${nom} · coût : table.chaine() par pointermove aimanté ${JSON.stringify(m)} · par frame, guides allumés ${f}`)
  }
  await relacher(cdp, cx0 + dx, cy0 + dy, 'pen')
  await dodo(page, 300)
  if (ids.mesurerChaine) j.note(`${nom} · coût : table.chaine() par frame au repos, sélection vivante ${await chaineParFrame(page)}`)
  const Sfin = await g.S()

  cas(
    `${nom} · candidats — autant de lignes bleues que le document en montre`,
    `[${L.X.length}, ${L.Y.length}] (2 voisins × 3 lignes par axe)`,
    `[${acc.lignesBleues.join(', ')}] · requêtes ${acc.requetesBoite} · traits vus ${acc.scanItems}`,
    acc.lignesBleues[0] === L.X.length && acc.lignesBleues[1] === L.Y.length,
  )

  const instrument = Array.isArray(acc.bleuesX) && typeof acc.noeud === 'number'
  let vus = null
  if (!instrument) {
    j.nonJoue(`${nom} · candidats — les BONS, et aucun fantôme`, 'instrument absent : `accrochage()` ne publie pas les listes (build antérieur au correctif A9)')
  } else {
    const pb = await projeter(page, acc.noeud, acc.bleuesX, acc.bleuesY)
    const pj = await projeter(page, acc.noeud, acc.jaunesX, acc.jaunesY)
    if (pb === null || pj === null) {
      cas(`${nom} · candidats — les BONS, et aucun fantôme`, `nœud ${S0.nd}, joignable`, `nœud publié ${acc.noeud} INJOIGNABLE`, false)
      return null
    }
    const bx = [...pb.X].sort((a, b) => a - b)
    const by = [...pb.Y].sort((a, b) => a - b)
    const eBleu = Math.max(ecartMax(bx, L.X), ecartMax(by, L.Y))
    // Une jaune est juste si elle tombe sur le centre de la vue ou sur l'axe du
    // canvas. L'axe peut être à 10¹⁵ px : l'écart s'y juge en RELATIF.
    const surUne = (v, cibles) => cibles.some((c) => Math.abs(v - c) <= Math.max(EPS_PX, Math.abs(c) * 1e-9))
    const jx = pj.X.filter(Number.isFinite)
    const jy = pj.Y.filter(Number.isFinite)
    const fantomes = [...jx.filter((v) => !surUne(v, L.jaunesX)), ...jy.filter((v) => !surUne(v, L.jaunesY))]
    const centreVu = jx.some((v) => Math.abs(v - W / 2) < EPS_PX) && jy.some((v) => Math.abs(v - H / 2) < EPS_PX)
    vus = { bx, by }
    cas(
      `${nom} · candidats — les BONS (bords et centres des voisins), aucun fantôme`,
      `nœud ${S0.nd} ; bleues = lignes du document à ${EPS_PX} px ; jaunes ∈ {centre de la vue, axes du canvas}, centre présent`,
      `nœud ${acc.noeud} · écart bleu max ${r2(eBleu)} px · jaunes X ${JSON.stringify(jx.map(r2))} Y ${JSON.stringify(jy.map(r2))} · fantômes ${fantomes.length}`,
      acc.noeud === S0.nd && eBleu < EPS_PX && fantomes.length === 0 && centreVu,
    )
  }

  const pg = await projeter(page, S0.nd, acc.guideX ? [acc.guideX.v] : [], acc.guideY ? [acc.guideY.v] : [])
  const gx = acc.guideX && pg ? pg.X[0] : null
  const gy = acc.guideY && pg ? pg.Y[0] : null
  cas(
    `${nom} · guide X — BLEU, sur le bord droit de A`,
    `bleu à x = ${r2(A.x1)} px (± ${EPS_PX})`,
    acc.guideX === null ? 'aucun guide' : `${acc.guideX.jaune ? 'JAUNE' : 'bleu'} à x = ${r2(gx)} px`,
    acc.guideX !== null && acc.guideX.jaune === false && gx !== null && Math.abs(gx - A.x1) < EPS_PX,
  )
  cas(
    `${nom} · guide Y — BLEU, sur le haut de B`,
    `bleu à y = ${r2(B.y0)} px (± ${EPS_PX})`,
    acc.guideY === null ? 'aucun guide' : `${acc.guideY.jaune ? 'JAUNE' : 'bleu'} à y = ${r2(gy)} px`,
    acc.guideY !== null && acc.guideY.jaune === false && gy !== null && Math.abs(gy - B.y0) < EPS_PX,
  )
  cas(
    `${nom} · au lâcher — S est ACCROCHÉ (document)`,
    `bord gauche de S = bord droit de A et bas de S = haut de B, ± ${EPS_PX} px (libre : ${ECART_X} et ${ECART_Y} px)`,
    `écart X ${r2(Sfin.x0 - A.x1)} px · écart Y ${r2(B.y0 - Sfin.y1)} px`,
    Math.abs(Sfin.x0 - A.x1) < EPS_PX && Math.abs(B.y0 - Sfin.y1) < EPS_PX,
  )

  if (reference !== null) {
    const eDecor = Math.max(ecartMax(L.X, reference.X), ecartMax(L.Y, reference.Y))
    cas(
      `${nom} · prémisse — le décor est celui de ×1, transposé`,
      'mêmes lignes à l\'écran qu\'à ×1, à 0,5 px près',
      `écart max ${r2(eDecor)} px`,
      eDecor < 0.5,
    )
    if (vus !== null && reference.vus !== null) {
      const eVus = Math.max(ecartMax(vus.bx, reference.vus.bx), ecartMax(vus.by, reference.vus.by))
      cas(
        `${nom} · candidats — ceux de ×1, transposés`,
        'mêmes lignes bleues à l\'écran qu\'à ×1, à 0,5 px près',
        `écart max ${r2(eVus)} px`,
        eVus < 0.5,
      )
    }
  }

  // Sortie propre : sélection vidée avant le zoom suivant.
  await page.keyboard.press('Escape')
  await dodo(page, 200)
  return { X: L.X, Y: L.Y, vus }
}

/** Un palier du décor 1 : A, B, S tracés dans le nœud de la caméra. */
async function palier(page, cdp, j, nom, etage, reference) {
  const ids = await planterDecor(page, cdp, j, nom, { etage })
  return ids === null ? null : jouerGlisse(page, cdp, j, nom, { idA: ids.A, idB: ids.B, idS: ids.S }, reference)
}

/**
 * INSTRUMENT DE COÛT (décor 3, repris de la garde d'A9) : compte les appels à
 * `camera.table.chaine()` — la seule allocation que le correctif ajoute, quand
 * la sélection vit dans un nœud AUTRE que celui de la caméra. Par
 * `pointermove` (entre un écouteur en capture et un en bulle sur `window`) et
 * par frame. Des notes, pas des oracles : c'est le chiffre que la garde a
 * demandé de voir, pas une borne que le correctif promet.
 */
const armerCompteurChaine = (page) =>
  page.evaluate(() => {
    if (window.__chaine) return
    const t = window.__encre.camera.table
    const orig = t.chaine
    window.__chaine = { n: 0, parMove: [] }
    t.chaine = function (a, b) {
      window.__chaine.n++
      return orig.call(this, a, b)
    }
    let avant = 0
    window.addEventListener('pointermove', () => (avant = window.__chaine.n), true)
    window.addEventListener('pointermove', () => window.__chaine.parMove.push(window.__chaine.n - avant), false)
  })
const chaineParFrame = async (page, nb = 20) => {
  const a = await page.evaluate(() => window.__chaine.n)
  await frame(page, nb)
  const b = await page.evaluate(() => window.__chaine.n)
  return (b - a) / nb
}

/**
 * L'AIMANT BASCULÉ EN PLEIN GLISSÉ (décor 4) — le défaut soupçonné par la garde
 * d'A9 (un magnétisme changé pointe posée ferait tourner `corrigerSnapBoite`
 * sans `ouvrirSnapBoite` : la boîte reculerait de tout le chemin fait, ou le
 * dernier guide resterait allumé) n'est PAS ATTEIGNABLE : le seul écrivain du
 * magnétisme, le bouton de la barre, passe par la table verrouillée par
 * `gestureActive()`. Mesuré ici : la bascule tentée pointe posée est REFUSÉE,
 * sur HEAD comme après A9 — donc pas de cas rouge possible sur HEAD.
 *
 * Ce décor garde le CONTRAT, quel que soit le mécanisme qui le tient (le verrou
 * d'aujourd'hui, ou une bascule immédiate demain) : après une bascule tentée
 * pointe posée,
 *  (1) l'indicateur du bouton dit l'état EFFECTIF du magnétisme ;
 *  (2) la boîte ne recule pas : au mouvement suivant, elle est là où l'état
 *      effectif la met (rejoué côté banc) ;
 *  (3) au bout, elle s'accroche SI ET SEULEMENT SI l'aimant est effectivement
 *      allumé, guides compris ;
 *  (4) ⌘Z la rend à sa place d'origine.
 * Qui retirerait le verrou sans ouvrir ni fermer la boîte ferait tomber (2)
 * et (3). Le bouton est basculé par `reglerMagnetisme` (le `pointerdown` que
 * son écouteur attend), la pointe restant POSÉE entre deux `mouseMoved`.
 */
async function jouerBascule(page, cdp, j, nom, ids) {
  const cas = j.cas.bind(j)
  const g = await preparerGlisse(page, cdp, j, nom, ids)
  if (g === null) return
  const { A, B, S0, dx, dy, cx0, cy0 } = g
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' }
  const bouger = (u, plusX = 0) =>
    cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: cx0 + dx * u + plusX, y: cy0 + dy * u, force: 0.5, modifiers: 0 })
  /** L'état EFFECTIF (modèle) et ce que le bouton MONTRE (classe + aria). */
  const aimant = () =>
    page.evaluate(() => {
      const b = document.getElementById('btn-sel-magnet')
      const r = b?.getBoundingClientRect()
      return {
        // l'ACCROCHAGE de la boîte (depuis la scission de l'aimant, étude UI 4
        // § 3.1) : c'est lui qui aligne le glissement ; le bouton est allumé
        // tant que l'un des deux réglages l'est, et `reglerMagnetisme` règle les deux.
        effectif: window.__encre.accrochage().accrochageBoite,
        montre: b !== null && b.classList.contains('actif') && b.getAttribute('aria-pressed') === 'true',
        visible: r !== undefined && r.width > 0 && r.height > 0,
      }
    })
  /** Où la boîte DOIT être après le mouvement `u` (fraction du chemin, `plusX`
   * px de plus), selon l'état EFFECTIF : libre, plus la correction que
   * `corrigerAxe` ferait sur les lignes du document si l'aimant est allumé. */
  const prevu = (u, allume, plusX = 0) => {
    const x0 = S0.x0 + dx * u + plusX
    const x1 = S0.x1 + dx * u + plusX
    const y0 = S0.y0 + dy * u
    const y1 = S0.y1 + dy * u
    if (!allume) return { x0, y1 }
    const ax = accrochageAttendu(g.L.X, g.L.jaunesX, x0, (x0 + x1) / 2, x1)
    const ay = accrochageAttendu(g.L.Y, g.L.jaunesY, y0, (y0 + y1) / 2, y1)
    return { x0: x0 + ax.corr, y1: y1 + ay.corr }
  }
  const pres = (s, p) => Math.abs(s.x0 - p.x0) < EPS_PX && Math.abs(s.y1 - p.y1) < EPS_PX

  /* ── ALLUMER, pointe posée à mi-chemin ── */
  const eteint = await reglerMagnetisme(page, false)
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: cx0, y: cy0, force: 0.5, modifiers: 0 })
  for (let i = 1; i <= 4; i++) await bouger(i / 8)
  await frame(page, 2)
  const Smi = await g.S()
  await reglerMagnetisme(page, true)
  await frame(page, 2)
  const etatOn = await aimant()
  const Sbascule = await g.S()
  await bouger(5 / 8)
  await frame(page, 2)
  const S5 = await g.S()
  for (let i = 6; i <= 8; i++) await bouger(i / 8)
  await frame(page, 2)
  const accOn = await accrochage(page)
  const Sbout = await g.S()
  await relacher(cdp, cx0 + dx, cy0 + dy, 'pen')
  await dodo(page, 300)
  const apresOn = await aimant()
  j.note(
    `${nom} · allumer pointe posée : magnétisme effectif ${etatOn.effectif} (bouton ${etatOn.visible ? 'visible' : 'caché'} sous l'outil Sélection) — après le relâché ${apresOn.effectif}`,
  )
  cas(
    `${nom} · ALLUMER pointe posée — prémisse : aimant éteint au posé, S suit la pointe`,
    `éteint ; à mi-chemin, bord gauche de S à ${r2(S0.x0 + dx / 2)} px`,
    `éteint ${eteint.ok} · x ${r2(Smi.x0)}`,
    eteint.ok && pres(Smi, prevu(4 / 8, false)),
  )
  cas(
    `${nom} · ALLUMER pointe posée — le bouton dit l'état EFFECTIF`,
    'classe/aria du bouton = magnétisme du modèle',
    JSON.stringify(etatOn),
    etatOn.montre === etatOn.effectif,
  )
  const p5 = prevu(5 / 8, etatOn.effectif)
  cas(
    `${nom} · ALLUMER pointe posée — la boîte ne RECULE pas (bascule puis mouvement suivant)`,
    `bord gauche de S à ${r2(S0.x0 + dx / 2)} puis ${r2(p5.x0)} px, bas à ${r2(p5.y1)} px (± ${EPS_PX})`,
    `${r2(Sbascule.x0)} puis ${r2(S5.x0)} px, bas ${r2(S5.y1)} px`,
    pres(Sbascule, prevu(4 / 8, false)) && pres(S5, p5),
  )
  const accroche = Math.abs(Sbout.x0 - A.x1) < EPS_PX && Math.abs(B.y0 - Sbout.y1) < EPS_PX
  const guides = accOn.guideX !== null && accOn.guideY !== null
  cas(
    `${nom} · ALLUMER pointe posée — au bout, accroché SI ET SEULEMENT SI l'aimant est effectif`,
    `effectif ${etatOn.effectif} ⇒ ${etatOn.effectif ? 'accroché, guides allumés' : `libre (${ECART_X} px de A), aucun guide`}`,
    `écart X ${r2(Sbout.x0 - A.x1)} · Y ${r2(B.y0 - Sbout.y1)} · guides ${JSON.stringify([accOn.guideX, accOn.guideY])}`,
    etatOn.effectif ? accroche && guides : pres(Sbout, prevu(1, false)) && accOn.guideX === null && accOn.guideY === null,
  )
  const r1 = await g.annulerEtReprendre()
  cas(`${nom} · ALLUMER pointe posée — ⌘Z rend S à sa place d'origine`, 'ΔX 0 · ΔY 0, S resélectionné', r1.texte, r1.ok)
  if (!r1.ok) return

  /* ── ÉTEINDRE, pointe posée au bout (accrochée) ── */
  const rallume = await reglerMagnetisme(page, true)
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: cx0, y: cy0, force: 0.5, modifiers: 0 })
  for (let i = 1; i <= 8; i++) await bouger(i / 8)
  await frame(page, 2)
  const accAvant = await accrochage(page)
  const Scolle = await g.S()
  await reglerMagnetisme(page, false)
  await frame(page, 2)
  const etatOff = await aimant()
  const accApres = await accrochage(page)
  const Sapres = await g.S()
  // Dix pixels de plus vers la droite : la boîte suit l'état effectif.
  await bouger(1, 10)
  await frame(page, 2)
  const Ssuit = await g.S()
  await relacher(cdp, cx0 + dx + 10, cy0 + dy, 'pen')
  await dodo(page, 300)
  cas(
    `${nom} · ÉTEINDRE pointe posée — prémisse : aimanté au bout`,
    'allumé, guides allumés, S accroché',
    `allumé ${rallume.ok} · guides ${accAvant.guideX !== null}/${accAvant.guideY !== null} · écart X ${r2(Scolle.x0 - A.x1)}`,
    rallume.ok && accAvant.guideX !== null && accAvant.guideY !== null && Math.abs(Scolle.x0 - A.x1) < EPS_PX,
  )
  cas(
    `${nom} · ÉTEINDRE pointe posée — le bouton dit l'état EFFECTIF`,
    'classe/aria du bouton = magnétisme du modèle',
    JSON.stringify(etatOff),
    etatOff.montre === etatOff.effectif,
  )
  const pSuit = prevu(1, etatOff.effectif, 10)
  cas(
    `${nom} · ÉTEINDRE pointe posée — guides et boîte suivent l'état EFFECTIF`,
    `effectif ${etatOff.effectif} ⇒ ${etatOff.effectif ? 'guides allumés, S accroché puis à la position aimantée +10 px' : 'guides éteints, S sous la pointe puis +10 px'}`,
    `guides ${JSON.stringify([accApres.guideX, accApres.guideY])} · écart X ${r2(Sapres.x0 - A.x1)} puis ${r2(Ssuit.x0 - A.x1)} px`,
    etatOff.effectif
      ? accApres.guideX !== null && Math.abs(Sapres.x0 - A.x1) < EPS_PX && pres(Ssuit, pSuit)
      : accApres.guideX === null && accApres.guideY === null && pres(Sapres, prevu(1, false)) && pres(Ssuit, pSuit),
  )
  const r2b = await g.annulerEtReprendre()
  cas(`${nom} · ÉTEINDRE pointe posée — ⌘Z rend S à sa place d'origine`, 'ΔX 0 · ΔY 0, S resélectionné', r2b.texte, r2b.ok)
  await page.keyboard.press('Escape')
  await dodo(page, 200)
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC — lignes d’alignement d’une sélection en zoom profond (A9)', async (j) => {
  /* ══ Décor 1 : un nœud par palier, ×1 → ×10⁶ → ×10¹² → ×10²⁰ ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      const mag = await reglerMagnetisme(page, true)
      j.cas('prémisse — le magnétisme est ARMÉ (par son bouton)', 'magnetisme vrai', JSON.stringify(mag), mag.ok)
      const ref = await palier(page, cdp, j, '×1', 0, null)
      if (ref === null) {
        j.nonJoue('×10⁶, ×10¹², ×10²⁰', 'le palier ×1 n’a pas planté son décor')
      } else {
        for (const [nom, z, etage] of [['×10⁶', 1e6, 0], ['×10¹²', 1e12, 1], ['×10²⁰', 1e20, 2]]) {
          await poserZoom(page, z, ANCRE_ZOOM)
          const r = await palier(page, cdp, j, nom, etage, ref)
          if (r === null) {
            j.nonJoue(`paliers après ${nom}`, `le palier ${nom} n’a pas planté son décor`)
            break
          }
        }
      }
      j.cas('aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await reglerMagnetisme(page, false)
      await fermer()
    }
  }

  /* ══ Décor 2 : À CHEVAL — A à la racine (×3·10⁹), B et S dans l'étage 1 ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      const mag = await reglerMagnetisme(page, true)
      j.cas('à cheval · prémisse — le magnétisme est ARMÉ', 'magnetisme vrai', JSON.stringify(mag), mag.ok)
      await poserZoom(page, 3e9, [W / 2, H / 2])
      const idsA = await planterDecor(page, cdp, j, 'à cheval (racine)', { etage: 0, traits: ['A'] })
      if (idsA !== null) {
        // ×2 autour du centre de A : A reste à l'écran (deux fois plus grand),
        // la caméra BASCULE dans l'étage 1 — B et S y naîtront.
        await poserZoom(page, 6e9, [300, 240])
        const idsBS = await planterDecor(page, cdp, j, 'à cheval', { etage: 1, traits: ['B', 'S'] })
        if (idsBS !== null) await jouerGlisse(page, cdp, j, 'à cheval', { idA: idsA.A, idB: idsBS.B, idS: idsBS.S }, null)
      } else {
        j.nonJoue('à cheval · glissés', 'A n’a pas été posé à la racine')
      }
      j.cas('à cheval · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await reglerMagnetisme(page, false)
      await fermer()
    }
  }

  /* ══ Décor 3 (garde d'A9) : la SÉLECTION dans un nœud ANCÊTRE de la caméra —
   * A et S à la racine (×3·10⁹), bascule dans l'étage 1 (×4,5·10⁹), B dans
   * l'étage 1. S glisse à la racine pendant que la caméra est dans l'étage 1 :
   * A est du MÊME nœud que S (chemin direct), B d'un nœud DESCENDANT (k = 2⁻³²),
   * et les guides se projettent par la chaîne. ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      const mag = await reglerMagnetisme(page, true)
      j.cas('ancêtre · prémisse — le magnétisme est ARMÉ', 'magnetisme vrai', JSON.stringify(mag), mag.ok)
      await poserZoom(page, 3e9, [W / 2, H / 2])
      const idsAS = await planterDecor(page, cdp, j, 'ancêtre (racine)', { etage: 0, traits: ['A', 'S'] })
      if (idsAS !== null) {
        // ×1,5 autour du centre de l'écran : la caméra BASCULE dans l'étage 1,
        // A et S restent à la racine — B y naîtra.
        await poserZoom(page, 4.5e9, [W / 2, H / 2])
        const idsB = await planterDecor(page, cdp, j, 'ancêtre', { etage: 1, traits: ['B'] })
        if (idsB !== null) {
          await armerCompteurChaine(page)
          await jouerGlisse(page, cdp, j, 'ancêtre', { idA: idsAS.A, idB: idsB.B, idS: idsAS.S, mesurerChaine: true }, null)
        }
      } else {
        j.nonJoue('ancêtre · glissés', 'A et S n’ont pas été posés à la racine')
      }
      j.cas('ancêtre · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await reglerMagnetisme(page, false)
      await fermer()
    }
  }

  /* ══ Décor 4 : l'aimant BASCULÉ pointe posée (contrat, garde d'A9) ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      const ids = await planterDecor(page, cdp, j, 'bascule', { etage: 0 })
      if (ids !== null) await jouerBascule(page, cdp, j, 'bascule', { idA: ids.A, idB: ids.B, idS: ids.S })
      j.cas('bascule · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
    } finally {
      await reglerMagnetisme(page, false)
      await fermer()
    }
  }
})
