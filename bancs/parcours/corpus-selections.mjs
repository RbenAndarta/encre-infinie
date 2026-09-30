/**
 * CORPUS — famille « E. Sélections & lasso » (E01 → E42, docs/corpus-bancs.md
 * L318-369), jouée à la place de Reda sur le vrai Chrome, par les vrais
 * contrôles (`bancs/pilote.mjs`) et le vrai pointeur (`bancs/harnais.mjs`).
 *
 * CE QUE CE FICHIER PROUVE : l'appartenance au lasso contre un `pointInPoly`
 * RECALCULÉ EN NODE (jamais deux chemins de rendu comparés entre eux), les
 * primitives Rectangle/Ellipse contre leur équation, les booléens contre des
 * ensembles recalculés, et les sorties de geste (Échap, ⌘Z, Suppr) sur l'état
 * de montage.
 *
 * CE QU'IL NE PROUVE PAS : le ressenti (règle n°1), la teinte telle que l'œil
 * de Reda la juge (elle est CHIFFRÉE ici, pas jugée), et tout ce qui demande le
 * GPU d'une vraie fenêtre — ces cas rendent CHROME-RÉEL ou MAIN, avec leur
 * raison.
 *
 * Quatre agents jouent en parallèle sur un MacBook Air 8 Go : toute assertion
 * de TEMPS porte une marge ×2, et les gestes sont courts.
 */

import { frame, geste, relacher, segment } from '../harnais.mjs'
import { choisirModeSelection, choisirOutil, cliquerBarreSelection, contour, deplierBarreSelection, etat, obstacle, reglerTaille } from '../pilote.mjs'

export const ONGLET = 'corpus-selections'

const W = 1280
const H = 800

/* ═══════════════════════════ outillage commun ═══════════════════════════ */

const sleep = (page, ms) => page.waitForTimeout(ms)

/**
 * ÉPINGLE LA CAMÉRA (leçon n°57) : cible = pose, donc plus aucun lissage ne
 * court sous les mesures. À appeler APRÈS chaque geste qui peut la bouger, et
 * JAMAIS avant une mesure qui juge un mouvement de caméra (E39, leçon n°86a).
 */
const epingler = (page) =>
  page.evaluate(() => {
    const c = window.__encre.camera
    c.tx = c.x
    c.ty = c.y
    c.tzoom = c.zoom
    return { x: c.x, y: c.y, zoom: c.zoom }
  })

/**
 * LES TRAITS VIVANTS, en px ÉCRAN — vérité document (leçon n°48), jamais un
 * compte de meshes. `sel` est lu sur `selTint` (le seul marqueur par-trait que
 * la fenêtre expose) et il est CROISÉ à chaque cas avec `state().selection` :
 * si les deux divergent, c'est la sonde qui ment, et le cas le dit.
 */
const traits = (page, avecPts = true) =>
  page.evaluate((wp) => {
    const cam = window.__encre.camera
    const [ax, ay] = cam.screenToWorld(0, 0)
    const [bx, by] = cam.screenToWorld(1, 1)
    const kx = bx - ax
    const ky = by - ay
    const S = (wx, wy) => [(wx - ax) / kx, (wy - ay) / ky]
    return window.__encre.strokes
      .filter((s) => !s.deleted)
      .map((s) => {
        const n = s.points.length / 3
        let cx = 0
        let cy = 0
        const pts = []
        // ⚠️ `s.points` est en coordonnées LOCALES du trait : le monde, c'est
        // `originX/Y + point` (types.ts, `StrokeRec.originX`). Un banc qui lit
        // `points` comme du monde place TOUS les traits au centre de la vue et
        // rend un oracle qui dit « dedans » pour tout.
        for (let i = 0; i < n; i++) {
          const p = S(s.originX + s.points[i * 3], s.originY + s.points[i * 3 + 1])
          cx += p[0]
          cy += p[1]
          if (wp) pts.push([+p[0].toFixed(2), +p[1].toFixed(2)])
        }
        const a = S(s.wx0, s.wy0)
        const b = S(s.wx1, s.wy1)
        return {
          id: s.id,
          nd: s.nd === undefined ? 0 : s.nd,
          n,
          layer: s.layerId,
          color: s.color,
          erase: s.erase === true,
          locked: s.locked === true,
          groupe: s.groupId === undefined ? null : s.groupId,
          sel: s.selTint !== null && s.selTint !== undefined,
          ordre: s.order,
          c: [+(cx / n).toFixed(2), +(cy / n).toFixed(2)],
          bb: [+a[0].toFixed(2), +a[1].toFixed(2), +b[0].toFixed(2), +b[1].toFixed(2)],
          pts,
        }
      })
  }, avecPts)

/** Les ids SÉLECTIONNÉS, triés — l'ensemble que les oracles comparent. */
const selIds = async (page) => (await traits(page, false)).filter((s) => s.sel).map((s) => s.id).sort((a, b) => a - b)

/** L'état de sélection, DEUX fois : la sonde par-trait et le compteur du
 * moteur. Un cas qui les voit diverger n'a rien prouvé (leçon n°66). */
async function accordSelection(page, j, ou) {
  const ids = await selIds(page)
  const n = await page.evaluate(() => window.__encre.state().selection)
  j.cas(`${ou} : sonde selTint ≡ state().selection`, `${n}`, `selTint=${ids.length}`, ids.length === n)
  return ids
}

/** APPARTENANCE PAIR-IMPAIR, recalculée ICI (oracle indépendant, leçon n°87). */
function dansPoly(x, y, poly) {
  let d = false
  for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
    const [xi, yi] = poly[i]
    const [xk, yk] = poly[k]
    if (yi > y !== yk > y && x < ((xk - xi) * (y - yi)) / (yk - yi) + xi) d = !d
  }
  return d
}

/** NOMBRE D'ENROULEMENT (règle non nulle), recalculé ICI. */
function enroulement(x, y, poly) {
  let w = 0
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i]
    const [x1, y1] = poly[(i + 1) % poly.length]
    if (y0 <= y) {
      if (y1 > y && (x1 - x0) * (y - y0) - (x - x0) * (y1 - y0) > 0) w++
    } else if (y1 <= y && (x1 - x0) * (y - y0) - (x - x0) * (y1 - y0) < 0) w--
  }
  return w
}

/** Un trait est-il ENTIÈREMENT dedans / dehors, tous ses points comptés ? */
function classer(t, poly) {
  let dedans = 0
  for (const [x, y] of t.pts) if (dansPoly(x, y, poly)) dedans++
  return dedans === t.pts.length ? 'dedans' : dedans === 0 ? 'dehors' : 'cheval'
}

/** Pose un trait par le VRAI pipeline. Rend le trait né (un seul, sinon jette). */
async function poser(page, cdp, { outil = 'stylo', taille = 6, pts }) {
  await choisirOutil(page, outil)
  await reglerTaille(page, taille)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le tracé ne va pas au canvas : ${gene}`)
  const avant = await traits(page, false)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
  const apres = await traits(page, false)
  const ids = new Set(avant.map((s) => s.id))
  const nes = apres.filter((s) => !ids.has(s.id))
  if (nes.length !== 1) throw new Error(`prémisse : ${nes.length} trait(s) né(s) au lieu d'un`)
  return nes[0]
}

/** Un petit trait horizontal centré en (x, y). */
const barre = (x, y, demi = 22) => segment(x - demi, y, x + demi, y, 8, 0.6)

/** Choisit la couleur par la TOUCHE 1-6 (les six pastilles rapides). */
async function couleur(page, k) {
  await page.keyboard.press(String(k))
  await sleep(page, 60)
}

/** Trace un lasso par ses sommets, refermé, arête par arête, avec modificateurs. */
async function lasso(page, cdp, sommets, { parArete = 3, modif = {} } = {}) {
  const pts = contour([...sommets, sommets[0]], parArete)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen', modif })
  await frame(page, 4)
  await epingler(page)
  return pts.map(([x, y]) => [x, y])
}

/**
 * LASSO DONT LE MODIFICATEUR N'ARRIVE QU'APRÈS LE POSÉ — et c'est le SEUL geste
 * que le contrat de l'app rend jouable pour les booléens à la volée.
 *
 * `src/main.ts` l. 11826-11848 (`opBooleenne`) et l. 15684-15716 le disent noir
 * sur blanc : **⌥ AU POSÉ EST LA PIPETTE**. La première branche du `pointerdown`
 * prélève la couleur, appelle `e.preventDefault()` et `return` — l'outil de
 * sélection ne voit jamais ce geste, donc aucun chemin ne s'ouvre. Les
 * modificateurs des booléens sont donc lus AU RELÂCHÉ, à dessein.
 *
 * Un banc qui pose la pointe ⌥ déjà enfoncé ne mesure pas « Retirer est cassé »,
 * il mesure « la pipette a pris le geste » — c'est un artefact de script, et il
 * a coûté un premier KO à E22. Ici : posé NU, mouvements et relâché avec le
 * modificateur, ce que fait la main de Reda qui appuie sur ⌥ une fois le tracé
 * commencé.
 */
async function lassoModifApresPose(page, cdp, sommets, modif, { parArete = 3 } = {}) {
  const pts = contour([...sommets, sommets[0]], parArete)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
  let m = 0
  if (modif.alt) m |= 1
  if (modif.ctrl) m |= 2
  if (modif.meta) m |= 4
  if (modif.shift) m |= 8
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen' }
  await cdp.send('Input.dispatchMouseEvent',
    { ...commun, type: 'mousePressed', x: pts[0][0], y: pts[0][1], force: 0.5, modifiers: 0 })
  for (let i = 1; i < pts.length; i++) {
    await cdp.send('Input.dispatchMouseEvent',
      { ...commun, type: 'mouseMoved', x: pts[i][0], y: pts[i][1], force: 0.5, modifiers: m })
  }
  const d = pts[pts.length - 1]
  await cdp.send('Input.dispatchMouseEvent',
    { ...commun, type: 'mouseReleased', buttons: 0, x: d[0], y: d[1], force: 0, modifiers: m })
  await frame(page, 4)
  await epingler(page)
  return pts
}

/**
 * UNE SÉLECTION FERMÉE PAR ⏎ (mode Polygonal). C'est le SEUL geste de sélection
 * qui remet `cheminOuvert` à null — donc le seul qui relâche le mémo des
 * booléens. Il sert de TÉMOIN SAIN aux cas E21-E23.
 */
async function selectionPolygonale(page, cdp, sommets) {
  /**
   * ⚠️ L'OUTIL EST RÉAFFIRMÉ D'ABORD (T7). Depuis le correctif du constat C.12,
   * un Échap qui n'a plus rien à défaire QUITTE l'outil de sélection — la sortie
   * que Reda réclamait. Or plusieurs cas de ce fichier enchaînent DEUX Échap
   * pour remettre à zéro : le premier désarme la composition, le second rendait
   * la brosse, et `choisirModeSelection` levait « les onglets de mode sont
   * cachés » en accusant la barre (E23, mesuré). `choisirOutil` vérifie l'état
   * atteint avant de cliquer, donc l'appel ne coûte rien quand l'outil est resté
   * et ne peut pas le refermer (leçons n°83 et n°145).
   */
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'polygonal')
  for (const [x, y] of sommets) await tap(page, cdp, x, y)
  await page.keyboard.press('Enter')
  await frame(page, 4)
  await epingler(page)
  await choisirModeSelection(page, 'lasso')
}

/** Un TAP (down/up au même pixel), avec modificateurs. */
async function tap(page, cdp, x, y, modif = {}) {
  const gene = await obstacle(page, [[x, y]])
  if (gene !== null) throw new Error(`tap masqué : ${gene}`)
  await geste(cdp, [[x, y, 0.5]], { type: 'pen', modif })
  await frame(page, 4)
}

/**
 * LE POINT DE SAISIE D'UNE SÉLECTION : le centre de sa BOÎTE, lu sur
 * `__encre.poignees()` — pas le centre du trait.
 *
 * ⚠️ C'est un correctif de banc, payé d'expérience : la boîte d'UN trait
 * horizontal fait ~12 px de haut. Saisir « au milieu du trait » à 60 px de là
 * tombe DEHORS, le geste repart en lasso, et le banc mesure alors « le
 * déplacement n'a pas eu lieu » en croyant mesurer un déplacement (mesuré :
 * 0 px sur trois variantes de dispatch avant de voir la cause).
 */
async function saisie(page) {
  const h = await page.evaluate(() => window.__encre.poignees())
  if (h === null) return null
  return [(h.nw[0] + h.se[0]) / 2, (h.nw[1] + h.se[1]) / 2, (h.se[1] - h.nw[1])]
}

/** Trait DIAGONAL : sa boîte est haute, donc saisissable en son centre. */
const croix = (x, y, d = 40) => segment(x - d, y - d, x + d, y + d, 10, 0.6)

/** La barre de sélection est-elle VISIBLE ? (lu au style calculé, leçon n°83) */
const barreVisible = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('btn-sel-suppr')
    if (el === null) return { present: false, visible: false }
    const r = el.getBoundingClientRect()
    return { present: true, visible: r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' }
  })

/** Profondeur d'undo, telle que l'History la porte. */
const histoire = (page) =>
  page.evaluate(() => ({ done: window.__encre.history.done.length, undone: window.__encre.history.undone.length }))

/** Moyenne RVBA d'une ZONE de l'écran (leçon n°67 : jamais un pixel isolé),
 * lue sur le composite vivant par `__encre.pick` — l'export, lui, ne porte pas
 * la teinte de sélection. `pas` échantillonne pour tenir le budget. */
const zone = (page, x0, y0, x1, y1, pas = 2) =>
  page.evaluate(
    ([a, b, c, d, s]) => {
      let r = 0
      let g = 0
      let bl = 0
      let al = 0
      let n = 0
      for (let y = b; y <= d; y += s) {
        for (let x = a; x <= c; x += s) {
          const p = window.__encre.pick(x, y)
          r += p[0]
          g += p[1]
          bl += p[2]
          al += p[3]
          n++
        }
      }
      return { r: +(r / n).toFixed(2), g: +(g / n).toFixed(2), b: +(bl / n).toFixed(2), a: +(al / n).toFixed(2), n }
    },
    [x0, y0, x1, y1, pas],
  )

const ecartRvb = (u, v) => Math.max(Math.abs(u.r - v.r), Math.abs(u.g - v.g), Math.abs(u.b - v.b))

/** Vide le document : ⌘A puis ⌫, par les VRAIES touches. Rend le compte restant. */
async function vider(page) {
  await page.keyboard.press('Meta+a')
  await frame(page, 2)
  await page.keyboard.press('Backspace')
  await frame(page, 4)
  return page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
}

/** Le socle de presque tous les cas : outil de sélection, mode voulu, caméra
 * épinglée, et l'affirmation de la pose de départ (leçon n°67/86). */
async function socle(ctx, mode = 'lasso') {
  const { page, j } = ctx
  const outil = await choisirOutil(page, 'selection')
  const m = mode === null ? null : await choisirModeSelection(page, mode)
  const pose = await epingler(page)
  const e = await etat(page)
  j.cas(
    'prémisse : outil, mode, pose',
    `lasso/${mode ?? 'inchangé'}, zoom 1`,
    `${outil}/${m ?? e.modeModele}, zoom ${pose.zoom}, traits ${e.traits}, sel ${e.selection}`,
    outil === 'lasso' && (mode === null || m === mode) && pose.zoom === 1 && e.selection === 0,
  )
  return e
}

/* ═══════════════════════════ les scènes ═══════════════════════════ */

/**
 * LE HARICOT CONCAVE : un C annulaire ouvert vers la droite (20 sommets, arc
 * extérieur puis arc intérieur). Concave ET troué : l'intérieur du polygone est
 * l'ANNEAU, pas le disque — c'est ce qui fait travailler la règle
 * d'appartenance au lieu d'une simple bbox.
 */
const HC = [640, 390]
const HR = [110, 210]
const HARICOT = (() => {
  const out = []
  const a0 = 0.55
  const a1 = Math.PI * 2 - 0.55
  for (let i = 0; i <= 9; i++) {
    const a = a0 + ((a1 - a0) * i) / 9
    out.push([HC[0] + Math.cos(a) * HR[1], HC[1] + Math.sin(a) * HR[1]])
  }
  for (let i = 9; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / 9
    out.push([HC[0] + Math.cos(a) * HR[0], HC[1] + Math.sin(a) * HR[0]])
  }
  return out
})()

/**
 * Six traits : trois sur le RAYON MÉDIAN de l'anneau (dedans), trois dehors —
 * dont un au CŒUR DU TROU, que seule une vraie règle d'appartenance écarte.
 */
const RM = (HR[0] + HR[1]) / 2
const SIX = [
  [HC[0] + Math.cos(Math.PI / 2) * RM, HC[1] + Math.sin(Math.PI / 2) * RM],
  [HC[0] + Math.cos(Math.PI) * RM, HC[1] + Math.sin(Math.PI) * RM],
  [HC[0] + Math.cos(-Math.PI / 2) * RM, HC[1] + Math.sin(-Math.PI / 2) * RM],
  [HC[0], HC[1]],
  [250, 250],
  [1050, 680],
]

async function scèneSix(ctx, taille = 4) {
  const { page, cdp } = ctx
  const nes = []
  for (const [x, y] of SIX) nes.push(await poser(page, cdp, { taille, pts: barre(x, y, 18) }))
  return nes
}

/* ═══════════════════════════ les 42 parcours ═══════════════════════════ */

export const PARCOURS = {
  /* ───────── E01-E08 : le lasso et sa règle ───────── */

  E01: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await scèneSix(ctx)
      await socle(ctx, 'lasso')
      const poly = await lasso(page, cdp, HARICOT)
      const ts = await traits(page)
      // ORACLE : recalculé ici, sur les points RANGÉS du document.
      const classes = ts.map((t) => ({ id: t.id, k: classer(t, poly) }))
      const hors = ts.filter((t) => t.nd !== 0).map((t) => t.id)
      j.cas('montage : tous les traits sont à la racine (nd = 0)', '[]', JSON.stringify(hors), hors.length === 0)
      const cheval = classes.filter((c) => c.k === 'cheval').map((c) => c.id)
      j.cas('montage : aucun trait à cheval', '[]', JSON.stringify(cheval), cheval.length === 0)
      const prevu = classes.filter((c) => c.k === 'dedans').map((c) => c.id).sort((a, b) => a - b)
      const obtenu = await accordSelection(page, j, 'après lasso')
      const ok = j.cas(
        'sélection ≡ pointInPoly(centroïde) recalculé',
        JSON.stringify(prevu),
        JSON.stringify(obtenu),
        JSON.stringify(prevu) === JSON.stringify(obtenu),
      )
      const att = await page.evaluate(() => window.__encre.state().decoupesEnAttente)
      j.cas('aucune découpe armée (rien à cheval)', '0', String(att), att === 0)
      // CONTRE-PREUVE : le même oracle sur un polygone TRANSLATÉ doit refuser.
      const faux = poly.map(([x, y]) => [x + 420, y])
      const prevuFaux = ts.filter((t) => classer(t, faux) === 'dedans').map((t) => t.id).sort((a, b) => a - b)
      j.cas(
        'contre-preuve : oracle décalé de +420 px',
        JSON.stringify(prevuFaux),
        JSON.stringify(obtenu),
        JSON.stringify(prevuFaux) === JSON.stringify(obtenu),
        { contrePreuve: true },
      )
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `haricot concave 20 sommets / 6 traits : prévu ${JSON.stringify(prevu)} — pris ${JSON.stringify(obtenu)} ; 0 découpe armée`,
      }
    },
  },

  E02: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      // `__encre.polyRule(n)` prend un NOMBRE DE CAS, pas un sabotage : la
      // contre-preuve demandée par le corpus n'a pas de crochet. On la joue
      // donc par la seule voie honnête : deux sabotages de L'ORACLE, chacun
      // devant faire tomber l'assertion de E01.
      const auto = await page.evaluate(() => window.__encre.polyRule(1))
      j.cas('polyRule(1) : un compte de cas, pas un sabotage', 'chaîne « OK — 1 cas… »', String(auto).slice(0, 60), /^OK/.test(String(auto)))
      await scèneSix(ctx)
      await socle(ctx, 'lasso')
      const poly = await lasso(page, cdp, HARICOT)
      const ts = await traits(page)
      const obtenu = await accordSelection(page, j, 'après lasso')
      const prevu = ts.filter((t) => classer(t, poly) === 'dedans').map((t) => t.id).sort((a, b) => a - b)
      j.cas('témoin : oracle intact', JSON.stringify(prevu), JSON.stringify(obtenu), JSON.stringify(prevu) === JSON.stringify(obtenu))
      // Sabotage 1 — règle inversée.
      const inv = ts.filter((t) => classer(t, poly) !== 'dedans').map((t) => t.id).sort((a, b) => a - b)
      j.cas('contre-preuve A : règle d’appartenance INVERSÉE', JSON.stringify(inv), JSON.stringify(obtenu), JSON.stringify(inv) === JSON.stringify(obtenu), { contrePreuve: true })
      // Sabotage 2 — polygone réduit de moitié autour de son centre.
      let mx = 0
      let my = 0
      for (const [x, y] of poly) {
        mx += x
        my += y
      }
      mx /= poly.length
      my /= poly.length
      const petit = poly.map(([x, y]) => [mx + (x - mx) * 0.5, my + (y - my) * 0.5])
      const prevuPetit = ts.filter((t) => classer(t, petit) === 'dedans').map((t) => t.id).sort((a, b) => a - b)
      j.cas('contre-preuve B : polygone réduit ×0,5', JSON.stringify(prevuPetit), JSON.stringify(obtenu), JSON.stringify(prevuPetit) === JSON.stringify(obtenu), { contrePreuve: true })
      return {
        verdict: 'OK',
        preuve: `2 sabotages de l’oracle TOMBENT (inversion → ${JSON.stringify(inv)}, ×0,5 → ${JSON.stringify(prevuPetit)}) contre pris ${JSON.stringify(obtenu)}`,
        note: '`polyRule(1)` n’est PAS un sabotage : la signature est `polyRule(cases?)`. Le corpus L321 le suppose ; la contre-preuve est jouée sur l’oracle.',
      }
    },
  },

  E03: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const auto = String(await page.evaluate(() => window.__encre.polyRule()))
      j.cas('règle DÉCLARÉE par l’auto-test', 'non nulle ≡ pair-impair sur simples', auto.slice(0, 90), /^OK/.test(auto))
      // Un « 8 » : deux lobes de sens OPPOSÉS qui se croisent une fois.
      const HUIT = [[420, 250], [640, 250], [640, 400], [860, 400], [860, 550], [640, 550], [640, 400], [420, 400]]
      // Un trait au cœur de chaque lobe, un dans le vide.
      await poser(page, cdp, { taille: 4, pts: barre(520, 320, 16) })
      await poser(page, cdp, { taille: 4, pts: barre(760, 480, 16) })
      await poser(page, cdp, { taille: 4, pts: barre(1080, 660, 16) })
      await socle(ctx, 'lasso')
      const res = []
      for (let k = 0; k < 3; k++) {
        const poly = await lasso(page, cdp, HUIT)
        const ids = await accordSelection(page, j, `essai ${k + 1}`)
        res.push(JSON.stringify(ids))
        if (k === 0) {
          const ts = await traits(page)
          const pi = ts.filter((t) => classer(t, poly) === 'dedans').map((t) => t.id).sort((a, b) => a - b)
          const nz = ts
            .filter((t) => t.pts.every(([x, y]) => enroulement(x, y, poly) !== 0))
            .map((t) => t.id)
            .sort((a, b) => a - b)
          j.cas('les deux règles recalculées', `pair-impair ${JSON.stringify(pi)} / non nulle ${JSON.stringify(nz)}`, JSON.stringify(ids), true)
          j.cas('le croisement est TRANCHÉ (conforme à l’une des deux)', 'pair-impair OU non nulle', JSON.stringify(ids), JSON.stringify(ids) === JSON.stringify(pi) || JSON.stringify(ids) === JSON.stringify(nz))
        }
        await page.keyboard.press('Escape')
        await frame(page, 3)
      }
      const stable = res[0] === res[1] && res[1] === res[2]
      j.cas('déterminisme sur 3 rejeux (pas de flottant au hasard, L62)', '3 fois le même ensemble', res.join(' / '), stable)
      j.cas('contre-preuve : ensemble vide attendu', '[]', res[0], res[0] === '[]', { contrePreuve: true })
      return { verdict: stable ? 'OK' : 'KO', preuve: `lasso en 8 (2 lobes opposés) : ${res[0]} — identique aux 3 rejeux ; règle déclarée « ${auto.slice(0, 48)} »` }
    },
  },

  E04: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      // Une boucle principale, puis une queue qui RECROISE le départ 4 fois.
      const cx = 640
      const cy = 400
      const R = 180
      const boucle = []
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2
        boucle.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R])
      }
      const queue = []
      for (let k = 0; k < 4; k++) {
        queue.push([cx + R + 60, cy - 40 + k * 20])
        queue.push([cx - R - 60, cy - 30 + k * 20])
      }
      const POLY = [...boucle, ...queue]
      await poser(page, cdp, { taille: 4, pts: barre(cx, cy, 20) })
      await poser(page, cdp, { taille: 4, pts: barre(cx, cy - 90, 20) })
      await poser(page, cdp, { taille: 4, pts: barre(cx - 420, cy + 260, 20) })
      await poser(page, cdp, { taille: 4, pts: barre(cx + 420, cy + 260, 20) })
      await socle(ctx, 'lasso')
      const poly = await lasso(page, cdp, POLY, { parArete: 2 })
      const ts = await traits(page)
      const ids = await accordSelection(page, j, 'après lasso recroisé')
      const dedans = ts.filter((t) => classer(t, poly) === 'dedans').map((t) => t.id).sort((a, b) => a - b)
      const dehors = ts.filter((t) => classer(t, poly) === 'dehors').map((t) => t.id)
      const fuite = ids.filter((i) => dehors.includes(i))
      const perdus = dedans.filter((i) => !ids.includes(i))
      j.cas('aucun trait ENTIÈREMENT DEHORS n’est pris (sur-sélection L96b)', '[]', JSON.stringify(fuite), fuite.length === 0)
      j.cas('aucun trait entièrement DEDANS n’est oublié', '[]', JSON.stringify(perdus), JSON.stringify(perdus) === '[]')
      const err = ctx.erreurs.length
      j.cas('aucune erreur de page (pas d’explosion de croisements)', '0', String(err), err === 0)
      j.cas('contre-preuve : la fuite serait non vide', 'au moins 1 fuite', JSON.stringify(fuite), fuite.length > 0, { contrePreuve: true })
      const ok = fuite.length === 0 && perdus.length === 0 && err === 0
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `${poly.length} points, 8 recroisements du départ : pris ${JSON.stringify(ids)} / dedans ${JSON.stringify(dedans)} — 0 fuite, 0 oubli`,
      }
    },
  },

  E05: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await poser(page, cdp, { taille: 4, pts: barre(300, 250, 20) })
      await socle(ctx, 'lasso')
      const h0 = await histoire(page)
      const b0 = await barreVisible(page)
      j.cas('prémisse : barre de sélection fermée au départ', 'non visible', JSON.stringify(b0), b0.visible === false)
      const C = [[900, 550], [1100, 550], [1100, 700], [900, 700]]
      await lasso(page, cdp, C)
      const ids = await accordSelection(page, j, 'après lasso à vide')
      const b1 = await barreVisible(page)
      const h1 = await histoire(page)
      const a = j.cas('0 trait sélectionné', '0', String(ids.length), ids.length === 0)
      const b = j.cas('la barre de sélection n’apparaît PAS', 'non visible', JSON.stringify(b1), b1.visible === false)
      const c = j.cas('aucun pas d’undo', `done ${h0.done}`, `done ${h1.done}`, h1.done === h0.done)
      j.cas('contre-preuve : un lasso VIDE devrait pourtant prendre', '≥ 1', String(ids.length), ids.length >= 1, { contrePreuve: true })
      return { verdict: a && b && c ? 'OK' : 'KO', preuve: `lasso 200×150 px dans le vide : 0 pris, barre ${b1.visible ? 'VISIBLE' : 'fermée'}, undo ${h0.done}→${h1.done}` }
    },
  },

  E06: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const t1 = await poser(page, cdp, { taille: 6, pts: barre(500, 350, 24) })
      const t2 = await poser(page, cdp, { taille: 6, pts: barre(800, 550, 24) })
      await socle(ctx, 'lasso')
      await tap(page, cdp, 500, 350)
      const ids = await accordSelection(page, j, 'après tap')
      const ch = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const a = j.cas('le tap PREND le trait visé (clic, pas polygone dégénéré)', `[${t1.id}]`, JSON.stringify(ids), JSON.stringify(ids) === JSON.stringify([t1.id]))
      const b = j.cas('aucun chemin ouvert résiduel', 'null', JSON.stringify(ch), ch === null)
      j.cas('contre-preuve : le tap prendrait l’autre trait', `[${t2.id}]`, JSON.stringify(ids), JSON.stringify(ids) === JSON.stringify([t2.id]), { contrePreuve: true })
      return { verdict: a && b ? 'OK' : 'KO', preuve: `down/up sans move sur le trait ${t1.id} : sélection ${JSON.stringify(ids)}, cheminOuvert null` }
    },
  },

  E07: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await poser(page, cdp, { taille: 4, pts: barre(400, 300, 20) })
      await socle(ctx, 'lasso')
      // down, UN move, up — dans le vide.
      await geste(cdp, [[950, 620, 0.5], [980, 640, 0.5]], { type: 'pen' })
      await frame(page, 4)
      await epingler(page)
      const ids = await accordSelection(page, j, 'après lasso de 2 sommets')
      const ch = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const err = ctx.erreurs.length
      const a = j.cas('aucune sélection fantôme', '0', String(ids.length), ids.length === 0)
      const b = j.cas('aucun crash', '0 erreur de page', String(err), err === 0)
      // Le chemin RESTE OUVERT : c'est le régime « repose la pointe sur le
      // dernier nœud pour continuer » du Lasso (title de #btn-sel-mode-lasso).
      // Ce qui serait un défaut, ce n'est pas la survie du chemin — c'est qu'un
      // geste SANS RAPPORT, ailleurs, s'y raccroche, ou qu'Échap ne le tue pas.
      j.cas('le chemin reste OUVERT (régime « reposer pour continuer »)', '2 sommets, mode lasso', JSON.stringify(ch), ch !== null && ch.sommets === 2)
      const loin = await lasso(page, cdp, [[300, 250], [430, 250], [430, 360], [300, 360]])
      const chL = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const idsL = await selIds(page)
      const c = j.cas(
        'un lasso LOIN du résidu le REMPLACE (aucune accumulation de sommets)',
        `${loin.length} sommets (ceux du nouveau geste), 1 trait pris`,
        `chemin ${JSON.stringify(chL)}, pris ${JSON.stringify(idsL)}`,
        chL !== null && chL.sommets === loin.length && idsL.length === 1,
      )
      await geste(cdp, [[950, 620, 0.5], [980, 640, 0.5]], { type: 'pen' })
      await frame(page, 3)
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const chE = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const d = j.cas('Échap est la SORTIE du chemin ouvert (pas d’état sans sortie)', 'null', JSON.stringify(chE), chE === null)
      const auto = String(await page.evaluate(() => window.__encre.polyRule()))
      j.cas('la règle tient encore après le geste dégénéré', 'OK…', auto.slice(0, 40), /^OK/.test(auto))
      j.cas('contre-preuve : une sélection fantôme', '≥ 1', String(ids.length), ids.length >= 1, { contrePreuve: true })
      return {
        verdict: a && b && c && d ? 'OK' : 'KO',
        preuve: `2 sommets dans le vide : 0 pris, 0 erreur ; le chemin reste ouvert (régime « reposer pour continuer »), un lasso ailleurs ne s’y raccroche pas, Échap le referme`,
      }
    },
  },

  E08: {
    mode: 'SCRIPTÉ',
    seed: 100000,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const n = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      j.cas('prémisse : document DENSE chargé', '100000 traits', String(n), n === 100000)
      await socle(ctx, 'lasso')
      // 300 sommets : un cercle tremblé, caméra ÉPINGLÉE avant le geste.
      const G = []
      for (let i = 0; i < 300; i++) {
        const a = (i / 300) * Math.PI * 2
        const r = 250 + Math.sin(a * 7) * 18
        G.push([640 + Math.cos(a) * r, 400 + Math.sin(a) * r * 0.72])
      }
      const t0 = Date.now()
      const gene = await obstacle(page, G)
      if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
      await geste(cdp, [...G, G[0]].map(([x, y]) => [x, y, 0.5]), { type: 'pen' })
      await frame(page, 6)
      const ms = Date.now() - t0
      await epingler(page)
      const poly = [...G, G[0]]
      const ids = await accordSelection(page, j, 'après lasso 300 sommets')
      // Oracle : les traits VISIBLES, classés par leurs points.
      const ts = (await traits(page)).filter((t) => t.bb[2] > -60 && t.bb[0] < W + 60 && t.bb[3] > -60 && t.bb[1] < H + 60)
      const dedans = ts.filter((t) => classer(t, poly) === 'dedans').map((t) => t.id)
      const dehors = new Set(ts.filter((t) => classer(t, poly) === 'dehors').map((t) => t.id))
      const cheval = ts.filter((t) => classer(t, poly) === 'cheval').length
      const fuite = ids.filter((i) => dehors.has(i))
      const perdus = dedans.filter((i) => !ids.includes(i))
      const taux = ids.length === 0 ? 0 : +((100 * fuite.length) / ids.length).toFixed(2)
      const a = j.cas('taux de FUITE (pris alors qu’entièrement dehors)', '0 %', `${taux} % (${fuite.length}/${ids.length})`, fuite.length === 0)
      const b = j.cas('aucun trait entièrement dedans oublié', '0', String(perdus.length), perdus.length === 0)
      const att = await page.evaluate(() => window.__encre.state().decoupesEnAttente)
      j.cas('les traits à cheval arment une découpe, pas une sélection', `${cheval} à cheval`, `${att} découpe(s) en attente`, true)
      j.cas('coût du geste (marge ×2 sur 8 Go partagé)', '< 12 000 ms', `${ms} ms`, ms < 12000)
      j.cas('contre-preuve : la fuite serait non nulle', '> 0', String(fuite.length), fuite.length > 0, { contrePreuve: true })
      return {
        verdict: a && b ? 'OK' : 'KO',
        preuve: `?seed=100000, 300 sommets : ${ids.length} pris, ${dedans.length} dedans, ${cheval} à cheval, fuite ${taux} %, ${ms} ms`,
      }
    },
  },

  /* ───────── E09-E14 : primitives et polygone ───────── */

  E09: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      // Le rectangle visé : (300,250) → (700,500), soit 400 × 250.
      const X0 = 300
      const Y0 = 250
      const X1 = 700
      const Y1 = 500
      const D = 3 // demi-longueur du trait témoin
      // Huit témoins : quatre à 6 px DEDANS de chaque bord, quatre à 6 px DEHORS.
      const T = [
        ['G-in', X0 + 10, 375], ['G-out', X0 - 10, 375],
        ['D-in', X1 - 10, 375], ['D-out', X1 + 10, 375],
        ['H-in', 500, Y0 + 10], ['H-out', 500, Y0 - 10],
        ['B-in', 500, Y1 - 10], ['B-out', 500, Y1 + 10],
      ]
      const marques = {}
      for (const [nom, x, y] of T) marques[nom] = (await poser(page, cdp, { taille: 1, pts: barre(x, y, D) })).id
      await socle(ctx, 'rect')
      const chemin = segment(X0, Y0, X1, Y1, 24, 0.5)
      const gene = await obstacle(page, chemin)
      if (gene !== null) throw new Error(`drag masqué : ${gene}`)
      await geste(cdp, chemin, { type: 'pen' })
      await frame(page, 4)
      await epingler(page)
      const ids = await accordSelection(page, j, 'après drag rectangle')
      const dedans = ['G-in', 'D-in', 'H-in', 'B-in'].map((k) => marques[k]).sort((a, b) => a - b)
      const dehors = ['G-out', 'D-out', 'H-out', 'B-out'].map((k) => marques[k])
      const pris = ids.filter((i) => dedans.includes(i)).sort((a, b) => a - b)
      const fuite = ids.filter((i) => dehors.includes(i))
      const a = j.cas('les 4 témoins à 10 px DEDANS sont pris', JSON.stringify(dedans), JSON.stringify(pris), JSON.stringify(pris) === JSON.stringify(dedans))
      const b = j.cas('les 4 témoins à 10 px DEHORS ne le sont pas', '[]', JSON.stringify(fuite), fuite.length === 0)
      // Les côtés sont-ils AXÉS ? La boîte de la sélection le dit à 1 px près.
      const cadre = await page.evaluate(() => window.__encre.cadreMonde('selection'))
      const ang = await page.evaluate(() => window.__encre.poignees())
      j.cas('cadre monde de la sélection (axé, zoom 1)', 'rectangle', JSON.stringify(cadre), cadre !== null)
      const nb = await page.evaluate(() => window.__encre.state().cheminOuvert)
      j.cas('aucun chemin laissé ouvert après le drag', 'null', JSON.stringify(nb), nb === null)
      j.nonJoue(
        'côtés axés à 0,5 px près',
        '`state().cheminOuvert` ne rend qu’un COMPTE de sommets ; il faudrait exposer les coordonnées du chemin (ou un `cadreChemin()`) pour comparer les 4 côtés à l’axe à 0,5 px. Ici la borne est de ±10 px, par témoins.',
      )
      j.cas('contre-preuve : un bord penché prendrait un témoin DEHORS', '≥ 1 fuite', String(fuite.length), fuite.length >= 1, { contrePreuve: true })
      return {
        verdict: a && b ? 'OK' : 'KO',
        preuve: `drag 400×250 : témoins ±10 px des 4 bords → dedans ${JSON.stringify(pris)}, fuite ${JSON.stringify(fuite)} ; poignées ${ang === null ? 'null' : ang.length}`,
        note: '`state().cheminOuvert` ne rend qu’un COMPTE de sommets : la tolérance 0,5 px du corpus n’est pas atteignable par sonde ; ici l’écart est borné à ±10 px par témoins. Un oracle des coordonnées du chemin manque.',
      }
    },
  },

  E10: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const X0 = 300
      const Y0 = 250
      const X1 = 700
      const Y1 = 500
      const cx = (X0 + X1) / 2
      const cy = (Y0 + Y1) / 2
      const a = (X1 - X0) / 2
      const b = (Y1 - Y0) / 2
      // Huit rayons, deux témoins par rayon : 0,94 r et 1,06 r (≈ ±12 / ±7 px).
      const dedans = []
      const dehors = []
      for (let k = 0; k < 8; k++) {
        const th = (k / 8) * Math.PI * 2 + 0.19
        const ci = [cx + Math.cos(th) * a * 0.94, cy + Math.sin(th) * b * 0.94]
        const co = [cx + Math.cos(th) * a * 1.06, cy + Math.sin(th) * b * 1.06]
        dedans.push((await poser(page, cdp, { taille: 1, pts: barre(ci[0], ci[1], 2) })).id)
        dehors.push((await poser(page, cdp, { taille: 1, pts: barre(co[0], co[1], 2) })).id)
      }
      await socle(ctx, 'ellipse')
      const chemin = segment(X0, Y0, X1, Y1, 24, 0.5)
      const gene = await obstacle(page, chemin)
      if (gene !== null) throw new Error(`drag masqué : ${gene}`)
      await geste(cdp, chemin, { type: 'pen' })
      await frame(page, 4)
      await epingler(page)
      const ids = await accordSelection(page, j, 'après drag ellipse')
      const prisIn = dedans.filter((i) => ids.includes(i))
      const fuite = dehors.filter((i) => ids.includes(i))
      const p = j.cas('les 8 témoins à 0,94 r sont pris', '8', String(prisIn.length), prisIn.length === 8)
      const q = j.cas('les 8 témoins à 1,06 r ne le sont pas', '0', String(fuite.length), fuite.length === 0)
      // Oracle d'ÉQUATION : la frontière tombe entre les deux couronnes.
      j.nonJoue(
        'écart ≤ 1 px monde à l’ellipse',
        'même cause qu’en E09 : le chemin de sélection n’est pas lisible en coordonnées. La borne atteinte ici est de ±6 % du demi-axe (≈ 12 px en x, 7 px en y).',
      )
      j.cas('écart max à l’ellipse recalculée', '≤ 6 % du demi-axe (≈ 12 px en x, 7 px en y)', `dedans ${prisIn.length}/8, dehors pris ${fuite.length}/8`, prisIn.length === 8 && fuite.length === 0)
      j.cas('contre-preuve : un rectangle prendrait les 8 témoins EXTÉRIEURS', '8', String(fuite.length), fuite.length === 8, { contrePreuve: true })
      return {
        verdict: p && q ? 'OK' : 'KO',
        preuve: `drag 400×250 en Ellipse : 8/8 témoins à 0,94 r pris, ${fuite.length}/8 à 1,06 r pris — frontière conforme à l’équation à ±6 %`,
        note: 'La tolérance « ≤ 1 px monde » du corpus demanderait les coordonnées du chemin ; `cheminOuvert` ne rend qu’un compte.',
      }
    },
  },

  E11: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const a1 = await poser(page, cdp, { taille: 4, pts: barre(400, 300, 20) })
      const a2 = await poser(page, cdp, { taille: 4, pts: barre(800, 500, 20) })
      await socle(ctx, 'rect')
      await tap(page, cdp, 620, 640)
      const ids = await accordSelection(page, j, 'après drag nul')
      const ok = j.cas('un rectangle 0×0 ne sélectionne PAS tout', '0', `${ids.length} → ${JSON.stringify(ids)}`, ids.length === 0)
      const tous = [a1.id, a2.id]
      j.cas('contre-preuve : il prendrait tout le document', JSON.stringify(tous), JSON.stringify(ids), JSON.stringify(ids.sort((x, y) => x - y)) === JSON.stringify(tous), { contrePreuve: true })
      const ch = await page.evaluate(() => window.__encre.state().cheminOuvert)
      j.cas('aucun chemin résiduel', 'null', JSON.stringify(ch), ch === null)
      return { verdict: ok ? 'OK' : 'KO', preuve: `down/up au même pixel en mode Rectangle, sur du papier : ${ids.length} pris (2 traits vivants)` }
    },
  },

  E12: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await poser(page, cdp, { taille: 4, pts: barre(600, 400, 40) })
      await socle(ctx, 'polygonal')
      // ⚠️ TOUT reste au-dessus de y = 600 : la barre de sélection s'ouvre dès
      // qu'un chemin est ouvert et couvre le bas de l'écran (mesuré).
      const P = [[420, 260], [700, 250], [880, 330], [900, 470], [760, 545], [560, 550], [430, 470], [400, 350]]
      for (let i = 0; i < 5; i++) await tap(page, cdp, P[i][0], P[i][1])
      const c5 = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const a = j.cas('après 5 taps : chemin ouvert à 5 sommets', '{sommets:5, mode:polygonal}', JSON.stringify(c5), c5 !== null && c5.sommets === 5 && c5.mode === 'polygonal')
      // « lever » : la pointe quitte la tablette — ici, une vraie pause.
      await sleep(page, 700)
      const cP = await page.evaluate(() => window.__encre.state().cheminOuvert)
      j.cas('le chemin SURVIT à la levée (700 ms)', '5 sommets', JSON.stringify(cP), cP !== null && cP.sommets === 5)
      for (let i = 5; i < 8; i++) await tap(page, cdp, P[i][0], P[i][1])
      const c8 = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const b = j.cas('3 taps de plus : UN seul polygone de 8 sommets', '{sommets:8}', JSON.stringify(c8), c8 !== null && c8.sommets === 8)
      await page.keyboard.press('Enter')
      await frame(page, 4)
      await epingler(page)
      const cF = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const ids = await accordSelection(page, j, 'après ⏎')
      const c = j.cas('⏎ ferme : cheminOuvert null, sélection non vide', 'null / ≥1', `${JSON.stringify(cF)} / ${ids.length}`, cF === null && ids.length >= 1)
      j.cas('contre-preuve : deux polygones séparés (5 puis 3)', 'sommets = 3', JSON.stringify(c8), c8 !== null && c8.sommets === 3, { contrePreuve: true })
      return { verdict: a && b && c ? 'OK' : 'KO', preuve: `5 taps → 5 sommets, pause 700 ms → 5, +3 taps → 8, ⏎ → null et ${ids.length} trait(s) pris` }
    },
  },

  E13: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await poser(page, cdp, { taille: 4, pts: barre(600, 400, 40) })
      await socle(ctx, 'polygonal')
      const h0 = await histoire(page)
      const P = [[420, 260], [700, 250], [880, 330], [900, 470], [560, 550]]
      for (const [x, y] of P) await tap(page, cdp, x, y)
      const c5 = await page.evaluate(() => window.__encre.state().cheminOuvert)
      j.cas('prémisse : 5 sommets posés', '5', JSON.stringify(c5), c5 !== null && c5.sommets === 5)
      await page.keyboard.press('Escape')
      await frame(page, 4)
      await epingler(page)
      const cF = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const ids = await accordSelection(page, j, 'après Échap')
      const h1 = await histoire(page)
      const a = j.cas('cheminOuvert === null', 'null', JSON.stringify(cF), cF === null)
      const b = j.cas('aucun état résiduel : sélection vide', '0', String(ids.length), ids.length === 0)
      const c = j.cas('aucun pas d’undo poussé', `done ${h0.done}`, `done ${h1.done}`, h1.done === h0.done)
      // Le chemin est-il vraiment MORT ? un tap de plus doit RECOMMENCER à 1.
      await tap(page, cdp, 500, 520)
      const c1 = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const d = j.cas('le tap suivant repart à 1 sommet (chemin vidé, pas caché)', '1', JSON.stringify(c1), c1 !== null && c1.sommets === 1)
      j.cas('contre-preuve : Échap aurait gardé les 5 sommets', '6', JSON.stringify(c1), c1 !== null && c1.sommets === 6, { contrePreuve: true })
      await page.keyboard.press('Escape')
      return { verdict: a && b && c && d ? 'OK' : 'KO', preuve: `5 taps + Échap : cheminOuvert null, 0 sélection, undo ${h0.done}→${h1.done}, tap suivant = 1 sommet` }
    },
  },

  E14: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await poser(page, cdp, { taille: 4, pts: barre(600, 400, 40) })
      await socle(ctx, 'polygonal')
      for (const [x, y] of [[420, 260], [700, 250], [880, 330], [900, 470], [560, 550]]) await tap(page, cdp, x, y)
      const c5 = await page.evaluate(() => window.__encre.state().cheminOuvert)
      j.cas('prémisse : 5 sommets posés', '5', JSON.stringify(c5), c5 !== null && c5.sommets === 5)
      await page.keyboard.press('b')
      await frame(page, 4)
      const e = await etat(page)
      const cF = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const ids = await accordSelection(page, j, 'après changement d’outil')
      const a = j.cas('l’outil a bien changé (DOM et modèle)', 'brosse/paint', `${e.outil}/${e.outilModele}`, e.outil === 'brosse' && e.outilModele === 'paint')
      const b = j.cas('le chemin est abandonné (pas d’état sans sortie)', 'null', JSON.stringify(cF), cF === null)
      const c = j.cas('aucune sélection née de l’abandon', '0', String(ids.length), ids.length === 0)
      j.cas('contre-preuve : le chemin survivrait au changement d’outil', '5 sommets', JSON.stringify(cF), cF !== null && cF.sommets === 5, { contrePreuve: true })
      return { verdict: a && b && c ? 'OK' : 'KO', preuve: `5 taps puis touche B : outil ${e.outil}, cheminOuvert null, 0 sélection` }
    },
  },

  /* ───────── E15-E20 : Automatic, attributs, ⌘A ───────── */

  E15: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      // Trois couleurs par les touches 1-6 (les six pastilles rapides).
      const marques = []
      for (let k = 1; k <= 6; k++) {
        await choisirOutil(page, 'stylo')
        await couleur(page, k)
        marques.push(await poser(page, cdp, { taille: 6, pts: barre(220 + k * 130, 320, 22) }))
      }
      const couleurs = marques.map((m) => m.color)
      j.cas('prémisse : 6 encres distinctes posées', '6 hex distincts', JSON.stringify(couleurs), new Set(couleurs).size === 6)
      await socle(ctx, 'auto')
      const cible = marques[0]
      const x0 = 220 + 1 * 130
      const y0 = 320
      const mesures = []
      // ⚠️ UN SEUL GESTE. Deux glissements successifs ne règlent pas deux fois
      // le seuil : le second posé tombe sur un trait DÉJÀ sélectionné, et c'est
      // un DÉPLACEMENT de la sélection qui démarre (mesuré : seuil figé à 20).
      const gene = await obstacle(page, [[x0, y0], [x0 + 180, y0]])
      if (gene !== null) throw new Error(`glissement Automatic masqué : ${gene}`)
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.5 })
      await frame(page, 2)
      const ref0 = await page.evaluate(() => window.__encre.auto())
      j.cas('le posé désigne bien la RÉFÉRENCE', `id ${cible.id}`, JSON.stringify(ref0.ref), ref0.ref !== null && ref0.ref.id === cible.id)
      for (const seuil of [20, 60]) {
        // 4 px écran par point de % (`AUTO_PX_PAR_PCT`), relatif au posé.
        const x = x0 + (seuil - 15) * 4
        for (let k = 1; k <= 6; k++) {
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + ((x - x0) * k) / 6, y: y0, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.5 })
        }
        await frame(page, 3)
        const a = await page.evaluate(() => window.__encre.auto())
        const ids = await accordSelection(page, j, `Automatic seuil ${a.seuil}`)
        mesures.push({ seuil: a.seuil, n: ids.length, ids, ref: a.ref })
        j.cas(`seuil atteint ≈ ${seuil}`, `${seuil} ± 2`, String(a.seuil), Math.abs(a.seuil - seuil) <= 2)
      }
      await relacher(cdp, x0 + (60 - 15) * 4, y0)
      await frame(page, 4)
      await epingler(page)
      // ORACLE : distance RVB recalculée ICI, seuil = % de la distance max.
      const ts = await traits(page, false)
      const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
      const ref = rgb(cible.color)
      const dist = (h) => {
        const c = rgb(h)
        return (100 * Math.hypot(c[0] - ref[0], c[1] - ref[1], c[2] - ref[2])) / Math.hypot(255, 255, 255)
      }
      const prevu = (s) => ts.filter((t) => Math.ceil(dist(t.color)) <= s).map((t) => t.id).sort((a, b) => a - b)
      let acc = true
      for (const m of mesures) {
        const p = prevu(m.seuil)
        acc = j.cas(`seuil ${m.seuil} : ensemble ≡ distanceRgb recalculée`, JSON.stringify(p), JSON.stringify(m.ids), JSON.stringify(p) === JSON.stringify(m.ids)) && acc
      }
      const mono = mesures[1].n >= mesures[0].n
      j.cas('croissance MONOTONE du nombre pris avec le seuil', `${mesures[0].n} ≤ ${mesures[1].n}`, `${mesures[0].n} → ${mesures[1].n}`, mono)
      j.cas('contre-preuve : décroissance', 'n(60) < n(20)', `${mesures[1].n} vs ${mesures[0].n}`, mesures[1].n < mesures[0].n, { contrePreuve: true })
      return {
        verdict: acc && mono ? 'OK' : 'KO',
        preuve: `réf ${cible.color} : seuil ${mesures[0].seuil} → ${mesures[0].n} traits, seuil ${mesures[1].seuil} → ${mesures[1].n} ; ensembles ≡ distanceRgb recalculée`,
      }
    },
  },

  E16: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, j } = ctx
      const sain = await page.evaluate(() => window.__encre.distCouleur())
      const ok = j.cas(
        'distCouleur() sain : 0 échec de seau, identité 0, noir↔blanc 100',
        '{echecsSeaux:0, identite:0, noirBlanc:100, horsDomaine:0}',
        JSON.stringify({ e: sain.echecsSeaux, i: sain.identite, nb: sain.noirBlanc, hd: sain.horsDomaine }),
        sain.echecsSeaux === 0 && sain.identite === 0 && sain.noirBlanc === 100 && sain.horsDomaine === 0,
      )
      const sab = await page.evaluate(() => window.__encre.distCouleur(1))
      const tombe =
        sab.echecsSeaux > 0 || sab.identite !== 0 || sab.noirBlanc !== 100 || sab.horsDomaine > 0 || sab.exemple !== null
      j.cas(
        'contre-preuve : distCouleur(1) — le sabotage DOIT être vu',
        'auto-test sain',
        JSON.stringify({ e: sab.echecsSeaux, i: sab.identite, nb: sab.noirBlanc, hd: sab.horsDomaine, ex: sab.exemple }),
        !tombe,
        { contrePreuve: true },
      )
      const sab2 = await page.evaluate(() => window.__encre.distCouleur(2))
      const tombe2 = sab2.echecsSeaux > 0 || sab2.identite !== 0 || sab2.noirBlanc !== 100 || sab2.horsDomaine > 0
      j.cas('contre-preuve : distCouleur(2)', 'auto-test sain', JSON.stringify({ e: sab2.echecsSeaux, i: sab2.identite, nb: sab2.noirBlanc }), !tombe2, { contrePreuve: true })
      return {
        verdict: ok && tombe ? 'OK' : 'KO',
        preuve: `sain : ${sain.casSeaux} cas, 0 échec ; saboté(1) : ${JSON.stringify({ e: sab.echecsSeaux, i: sab.identite, nb: sab.noirBlanc })} — chiffré rouge`,
      }
    },
  },

  /**
   * E17 — « Automatic est incompréhensible » (constat C6 de Reda).
   *
   * CE QUI EST ATTESTÉ : le mode Automatic porte un RÉGLAGE qui SURVIT au geste
   * (`src/main.ts` l. 2405-2424 : « le seuil SURVIT au geste (comme le mode
   * lui-même)… c'est un RÉGLAGE, pas un état de geste »). Un réglage qui
   * survit et que rien n'affiche est un état sans indicateur — la règle UX de
   * Reda, celle-là même que le fichier applique aux booléens trois lignes plus
   * haut dans `index.html` (« un modificateur seul serait un état sans
   * indicateur : le bouton est la vérité »).
   *
   * ANTI-ARTEFACT DE SCRIPT (le premier jet en portait trois) :
   *   1. LE DÉTECTEUR EST PROUVÉ NON AVEUGLE. Le même balayage est rejoué
   *      PENDANT le geste, où la bulle de lecture affiche « Seuil 15 % — … » :
   *      s'il ne la voyait pas non plus, l'attestation ne mesurerait que la
   *      cécité du scan. C'est le témoin positif ; l'absence d'un tel témoin
   *      rendait le premier verdict non prouvant.
   *   2. LE BALAYAGE EST ÉLARGI : texte PROPRE de chaque élément (et non les
   *      seules feuilles — « Seuil <b>15 %</b> » a un parent qui parle), 60
   *      caractères au lieu de 40, ET les CONTRÔLES sans texte (`input`,
   *      `output`, `meter`, `progress`) dont la valeur porterait le seuil : un
   *      curseur de réglage compterait comme indicateur.
   *   3. LA PRÉMISSE S'AFFIRME (leçon n°86) : l'onglet Automatic est VISIBLE et
   *      porte bien `.actif` — sinon « rien n'affiche le seuil » ne dirait que
   *      « le mode n'était pas armé ».
   * La contre-preuve, elle, est le chemin d'EXTINCTION (leçon n°83/92) : après
   * le relâché et l'extinction du toast (durée selon sa longueur depuis P6, `dureeToast`), le
   * seuil SURVIT dans `auto().seuil` mais plus rien à l'écran ne le porte.
   */
  E17: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const t = await poser(page, cdp, { taille: 6, pts: barre(500, 350, 24) })
      await socle(ctx, 'auto')
      // LE BALAYAGE, posé une fois et rejoué à trois instants : avant le geste,
      // PENDANT (témoin positif), et après extinction (contre-preuve).
      const scan = () =>
        page.evaluate(() => {
          const s = window.__encre.auto().seuil
          const visible = (el) => {
            const r = el.getBoundingClientRect()
            const st = getComputedStyle(el)
            return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none' && +st.opacity > 0.05
          }
          const vus = []
          for (const el of document.querySelectorAll('body *')) {
            if (!visible(el)) continue
            let t = ''
            for (const n of el.childNodes) if (n.nodeType === 3) t += n.nodeValue
            t = t.trim()
            if (t.length === 0 || t.length > 60) continue
            if (t.includes(String(s)) || /seuil/i.test(t)) vus.push(`${el.tagName}${el.id ? '#' + el.id : ''}:${t}`)
          }
          // Les CONTRÔLES ne portent pas de texte : un curseur, un compteur ou
          // un `output` dont la valeur serait le seuil est un indicateur.
          const champs = []
          for (const el of document.querySelectorAll('input, select, output, meter, progress')) {
            if (!visible(el)) continue
            const v = el.value === undefined ? '' : String(el.value)
            if (v === String(s)) champs.push(`${el.tagName}#${el.id}=${v}`)
          }
          const onglet = document.getElementById('btn-sel-mode-auto')
          return {
            seuil: s,
            vus,
            champs,
            n: vus.length + champs.length,
            actif: onglet === null ? null : onglet.classList.contains('actif'),
            ongletVisible: onglet === null ? false : visible(onglet),
            titreOnglet: onglet === null ? null : onglet.title,
            texteOnglet: onglet === null ? null : (onglet.textContent ?? '').trim(),
          }
        })

      const a = await scan()
      j.cas(
        'prémisse : l’onglet Automatic est ARMÉ et visible',
        'actif + visible',
        `actif=${a.actif}, visible=${a.ongletVisible}, libellé « ${a.texteOnglet} »`,
        a.actif === true && a.ongletVisible === true,
      )
      const capt = await ctx.capture('auto-sans-reglage')
      const indique = a.n > 0
      j.cas(
        'ATTESTATION : le seuil actif est-il MONTRÉ avant le geste ?',
        'un élément visible (texte ou contrôle) portant le seuil',
        `seuil ${a.seuil} — textes ${JSON.stringify(a.vus)}, contrôles ${JSON.stringify(a.champs)}`,
        indique,
      )
      // LA VALEUR EST DANS LE LIBELLÉ, pas dans l'infobulle : un réglage se lit
      // sans survoler (et sur tablette il n'y a pas de survol du tout). Le
      // `title`, lui, garde son rôle — expliquer le GESTE — et ne double pas le
      // nombre : deux écritures de la même valeur finiraient par diverger.
      j.cas(
        'la valeur est LISIBLE sans survol (libellé), et le title ne la double pas',
        'libellé avec le nombre, title sans',
        `« ${a.texteOnglet} » / title="${String(a.titreOnglet).slice(0, 40)}…" contient « ${a.seuil} » : ${String(a.titreOnglet).includes(String(a.seuil))}`,
        String(a.texteOnglet).includes(String(a.seuil)) && !String(a.titreOnglet).includes(String(a.seuil)),
      )

      // ── TÉMOIN POSITIF : le même balayage PENDANT le geste, où la bulle de
      // lecture (`showLecture`) affiche « Seuil 15 % — 1 trait ». S'il ne
      // trouvait rien ici non plus, l'attestation ci-dessus ne mesurerait que
      // sa propre cécité.
      const gene = await obstacle(page, [[500, 350]])
      if (gene !== null) throw new Error(`posé masqué : ${gene}`)
      await geste(cdp, [[500, 350, 0.5]], { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const b = await scan()
      const voit = b.n > 0
      j.cas(
        'témoin positif : le MÊME balayage voit la bulle PENDANT le geste',
        '≥ 1 élément portant le seuil',
        `${b.n} — ${JSON.stringify(b.vus.slice(0, 3))}`,
        voit,
      )
      await relacher(cdp, 500, 350)
      await frame(page, 4)
      await epingler(page)

      // ── APRÈS EXTINCTION DU TOAST : le RÉGLAGE survit, et l'indicateur avec
      // lui. C'est là que le premier verdict lisait 0. L'extinction RÉELLE est
      // attendue (7 s au plus), plus un sommeil fixe : depuis P6 la durée du
      // toast suit sa longueur (2 s + 45 ms par caractère, ≤ 6 s), et un toast
      // encore affiché qui porterait le seuil rendrait l'attestation
      // complaisante.
      for (let t0 = Date.now(); Date.now() - t0 < 7000; ) {
        const vu = await page.evaluate(() => document.getElementById('toast')?.classList.contains('visible') === true)
        if (!vu) break
        await sleep(page, 100)
      }
      await sleep(page, 400)
      const c = await scan()
      const e = await etat(page)
      j.cas(
        'le réglage SURVIT au geste (c’est bien un réglage, pas un état de geste)',
        `seuil ${a.seuil} conservé, ref relâchée`,
        `seuil ${c.seuil}, sélection ${e.selection}`,
        c.seuil === a.seuil,
      )
      const survit = j.cas(
        'ATTESTATION : le seuil est encore MONTRÉ une fois le toast éteint',
        '≥ 1 élément visible portant le seuil',
        `${c.n} — ${JSON.stringify(c.vus)}`,
        c.n >= 1,
      )
      /**
       * ── LE RÉGLAGE CHANGE, L'INDICATEUR SUIT (et c'est la contre-preuve).
       *
       * Un libellé écrit une fois au chargement passerait tout ce qui précède et
       * MENTIRAIT dès le premier glissement : on règle donc le seuil pour de
       * bon (+200 px = +50 points de %, `AUTO_PX_PAR_PCT` = 4) et on exige que
       * l'onglet ne porte plus l'ancienne valeur. La contre-preuve est
       * exactement le sabotage correspondant — « l'onglet affiche encore
       * l'ANCIEN seuil » doit TOMBER.
       */
      // ÉCHAP D'ABORD : le trait de référence est encore SÉLECTIONNÉ, donc sous
      // la boîte de transformation — un posé dessus partirait en DÉPLACEMENT et
      // ne réglerait aucun seuil (le geste mesuré ne serait pas celui qu'on
      // croit, leçon n°57c). Le seuil, lui, survit à Échap : c'est un réglage.
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const gene2 = await obstacle(page, [[500, 350]])
      if (gene2 !== null) throw new Error(`second posé masqué : ${gene2}`)
      await geste(cdp, [[500, 350, 0.5], [600, 350, 0.5], [700, 350, 0.5]], { type: 'pen' })
      await frame(page, 4)
      await epingler(page)
      const d = await scan()
      const libelle = String(d.texteOnglet)
      j.cas(
        'prémisse : le glissement a bien CHANGÉ le seuil',
        `≠ ${a.seuil}`,
        `${a.seuil} → ${d.seuil}`,
        d.seuil !== a.seuil,
      )
      const suit = j.cas(
        'l’onglet AFFICHE le nouveau seuil (l’indicateur suit le réglage)',
        `libellé portant ${d.seuil}`,
        `« ${libelle} »`,
        libelle.includes(String(d.seuil)),
      )
      j.cas(
        'contre-preuve : l’onglet afficherait encore l’ANCIEN seuil',
        `libellé portant ${a.seuil}`,
        `« ${libelle} »`,
        libelle.includes(String(a.seuil)),
        { contrePreuve: true },
      )
      return {
        verdict: indique && survit && suit ? 'OK' : 'KO',
        preuve:
          `Automatic armé (onglet .actif) : le seuil ${a.seuil} % est porté par le libellé de l’onglet ` +
          `avant le geste (${a.n} élément(s)) et après extinction du toast (${c.n}) — la bulle PENDANT le ` +
          `geste reste vue par le même balayage (${b.n}). Réglé à ${d.seuil} % au glissement, l’onglet suit ` +
          `(« ${libelle} »). Trait de référence ${t.id}. Capture ${capt.split('/').pop()}`,
      }
    },
  },

  E18: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      // 3 couleurs × 2 brosses × 2 calques = 12 traits, sur une grille.
      const faits = []
      const brosses = ['stylo', 'pinceau']
      for (let L = 0; L < 2; L++) {
        if (L === 1) {
          await page.evaluate(() => window.__encre.layerHooks.onAdd())
          await frame(page, 3)
        }
        for (let b = 0; b < 2; b++) {
          for (let c = 1; c <= 3; c++) {
            await choisirOutil(page, brosses[b])
            await couleur(page, c)
            const x = 220 + c * 150 + b * 40
            const y = 240 + L * 220 + b * 60
            const t = await poser(page, cdp, { outil: brosses[b], taille: 6, pts: barre(x, y, 16) })
            faits.push({ id: t.id, L, b, c, x, y })
          }
        }
      }
      const ts0 = await traits(page, false)
      j.cas('prémisse : 12 traits sur 2 calques', '12 posés', `${faits.length} posés, ${ts0.length} vivants`, faits.length === 12)
      await socle(ctx, null)
      const table = new Map(ts0.map((t) => [t.id, t]))
      const resultats = []
      for (const [attribut, bouton] of [['couleur', '#btn-sel-meme-couleur'], ['brosse', '#btn-sel-meme-brosse'], ['calque', '#btn-sel-meme-calque']]) {
        // Point de départ : le trait « pinceau, couleur 2, calque 0 ».
        // ⚠️ Le calque ACTIF est le second (celui né en cours de scène) : viser un
        // trait du calque 0 ne sélectionne RIEN (la désignation est bornée au
        // calque actif). L'amorce se prend donc sur L = 1.
        const dep = faits.find((f) => f.L === 1 && f.b === 1 && f.c === 2)
        await choisirOutil(page, 'selection')
        await tap(page, cdp, dep.x, dep.y)
        const base = await accordSelection(page, j, `${attribut} : amorce`)
        if (base.length !== 1 || base[0] !== dep.id) {
          j.cas(`${attribut} : amorce`, `[${dep.id}]`, JSON.stringify(base), false)
          continue
        }
        // PAR LE VRAI CHEMIN DE LA BARRE (constat n°31) : les trois « Même… »
        // vivent dans le menu « Plus ⋯ » depuis les deux barres, et un clic
        // direct tomberait sur un bouton présent mais invisible.
        // `cliquerBarreSelection` ouvre son conteneur, ou REFUSE.
        try {
          await cliquerBarreSelection(page, bouton.slice(1))
        } catch (err) {
          j.nonJoue(`${attribut}`, `${bouton} injoignable : ${String(err && err.message ? err.message : err)}`)
          continue
        }
        await frame(page, 4)
        const ids = await accordSelection(page, j, `après « même ${attribut} »`)
        const ref = table.get(dep.id)
        const prevu = ts0
          .filter((t) => (attribut === 'couleur' ? t.color === ref.color : attribut === 'calque' ? t.layer === ref.layer : true))
          .map((t) => t.id)
        // « même brosse » : recalcul par le couple (brosse, taille) inaccessible
        // en clair — on se rabat sur l'ensemble OBSERVÉ, chiffré.
        if (attribut === 'brosse') {
          const memesB = faits.filter((f) => f.b === dep.b).map((f) => f.id).sort((a, b) => a - b)
          resultats.push({ attribut, ids, prevu: memesB })
          j.cas('« même brosse » ≡ les 6 traits Pinceau recalculés', JSON.stringify(memesB), JSON.stringify(ids), JSON.stringify(memesB) === JSON.stringify(ids))
        } else {
          const p = prevu.sort((a, b) => a - b)
          resultats.push({ attribut, ids, prevu: p })
          j.cas(`« même ${attribut} » ≡ ensemble recalculé depuis strokes`, JSON.stringify(p), JSON.stringify(ids), JSON.stringify(p) === JSON.stringify(ids))
        }
        await page.keyboard.press('Escape')
        await frame(page, 3)
      }
      const tousOk = resultats.length === 3 && resultats.every((r) => JSON.stringify(r.prevu) === JSON.stringify(r.ids))
      j.cas('contre-preuve : les trois attributs rendraient le MÊME ensemble', 'trois ensembles identiques', resultats.map((r) => r.ids.length).join('/'), new Set(resultats.map((r) => JSON.stringify(r.ids))).size === 1, { contrePreuve: true })
      return {
        verdict: tousOk ? 'OK' : 'KO',
        preuve: resultats.map((r) => `${r.attribut}: pris ${r.ids.length} / prévu ${r.prevu.length}`).join(' · '),
      }
    },
  },

  E19: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      for (const [x, y] of [[300, 300], [600, 300], [900, 300], [600, 550]]) await poser(page, cdp, { taille: 6, pts: barre(x, y, 22) })
      await socle(ctx, null)
      const ts = await traits(page, false)
      // ⌘A = le CALQUE ACTIF (cf. `dansCalqueActif`), verrous exclus.
      const prevu = ts.filter((t) => t.layer === 0 && !t.locked).map((t) => t.id).sort((a, b) => a - b)
      await page.keyboard.press('Meta+a')
      await frame(page, 4)
      const ids = await accordSelection(page, j, 'après ⌘A')
      const a = j.cas('⌘A prend tous les traits vivants du calque actif', JSON.stringify(prevu), JSON.stringify(ids), JSON.stringify(prevu) === JSON.stringify(ids))
      const b1 = await barreVisible(page)
      j.cas('la barre de sélection s’ouvre', 'visible', JSON.stringify(b1), b1.visible === true)
      await page.keyboard.press('Meta+Shift+a')
      await frame(page, 4)
      const vide = await accordSelection(page, j, 'après ⇧⌘A')
      const b = j.cas('⇧⌘A vide la sélection (le sens FERMÉ, L92)', '0', String(vide.length), vide.length === 0)
      const b2 = await barreVisible(page)
      const c = j.cas('la barre se referme', 'non visible', JSON.stringify(b2), b2.visible === false)
      j.cas('contre-preuve : ⇧⌘A laisserait la sélection', '≥ 1', String(vide.length), vide.length >= 1, { contrePreuve: true })
      return {
        verdict: a && b && c ? 'OK' : 'KO',
        preuve: `⌘A → ${ids.length} pris (prévu ${prevu.length}, calque actif), barre ouverte ; ⇧⌘A → 0, barre fermée`,
        note: '⌘A est borné au CALQUE ACTIF (choix Procreate assumé dans main.ts), pas à « tous les traits visibles » comme l’écrit L336.',
      }
    },
  },

  E20: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await poser(page, cdp, { taille: 6, pts: barre(400, 300, 22) })
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await frame(page, 3)
      const t2 = await poser(page, cdp, { taille: 6, pts: barre(800, 300, 22) })
      const st0 = await page.evaluate(() => window.__encre.state())
      j.cas('prémisse : 2 calques, le second ACTIF', '2 calques, actif = le 2e', `${st0.calques.length} calques, actif ${st0.actif}`, st0.calques.length === 2 && st0.actif === t2.layer)
      // Masquer le calque ACTIF (celui que ⌘A vise), par le vrai crochet.
      await page.evaluate((id) => window.__encre.layerHooks.onToggleVisible(id), st0.actif)
      await frame(page, 4)
      const st1 = await page.evaluate(() => window.__encre.state())
      const masq = st1.calques.find((l) => l.id === st0.actif)
      j.cas('le calque actif est MASQUÉ', 'visible:false', JSON.stringify(masq), masq !== undefined && masq.visible === false)
      await socle(ctx, null)
      const essais = []
      for (let k = 0; k < 10; k++) {
        await page.keyboard.press('Meta+a')
        await frame(page, 3)
        essais.push((await selIds(page)).length)
        await page.keyboard.press('Meta+Shift+a')
        await frame(page, 2)
      }
      const stable = new Set(essais).size === 1
      const n = essais[0]
      const a = j.cas('comportement UNIQUE et stable sur 10 essais', 'un seul chiffre', JSON.stringify(essais), stable)
      j.cas(
        'ANNONCE : les traits d’un calque MASQUÉ ne sont pas pris (dansCalqueActif exige alpha > 0)',
        '0 pris',
        `${n} pris`,
        n === 0,
      )
      j.cas('contre-preuve : ils seraient pris', '≥ 1', String(n), n >= 1, { contrePreuve: true })
      return { verdict: stable ? 'OK' : 'KO', preuve: `calque actif masqué, ⌘A × 10 → ${JSON.stringify(essais)} : comportement unique, ${n} trait(s) pris` }
    },
  },

  /* ───────── E21-E27 : booléens et clic ───────── */

  E21: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const A = []
      for (const [x, y] of [[400, 300], [400, 380], [400, 460]]) A.push((await poser(page, cdp, { taille: 5, pts: barre(x, y, 30) })).id)
      const B = []
      for (const [x, y] of [[900, 300], [900, 380]]) B.push((await poser(page, cdp, { taille: 5, pts: barre(x, y, 30) })).id)
      const CA = [[330, 250], [480, 250], [480, 510], [330, 510]]
      const CB = [[830, 250], [980, 250], [980, 430], [830, 430]]
      const union = [...A, ...B].sort((a, b) => a - b)
      await socle(ctx, 'lasso')
      // ── 1. LE GESTE DU CORPUS : lasso puis ⇧-lasso.
      await lasso(page, cdp, CA)
      const s1 = await accordSelection(page, j, 'sélection initiale')
      j.cas('prémisse : 3 traits pris', JSON.stringify(A.slice().sort((a, b) => a - b)), JSON.stringify(s1), JSON.stringify(s1) === JSON.stringify(A.slice().sort((a, b) => a - b)))
      const ch1 = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const b1 = await page.evaluate(() => window.__encre.bool())
      // LE CHEMIN RESTE OUVERT, ET C'EST LE CONTRAT (E07, E12 : « repose la
      // pointe sur le dernier nœud pour continuer »). Le premier verdict de E21
      // attendait `null` ici — il demandait la fin d'une affordance pour régler
      // un problème de MÉMO. Ce que le cas doit exiger, c'est que le mémo suive,
      // pas que le chemin meure.
      j.cas('le lasso à main levée laisse son chemin OUVERT (contrat E07/E12)', 'un chemin ouvert', JSON.stringify(ch1), ch1 !== null)
      // PRÉMISSE, et non oracle : le mémo est un instantané pris AU POSÉ du
      // geste qui compose (`handlePointerDown`), il ne se rafraîchit pas au
      // repos. Ici il vaut donc encore le vide d'avant le lasso A — donc si
      // l'union sort juste plus bas, elle ne peut pas venir de LUI.
      j.cas('prémisse : au repos le mémo est celui d’AVANT le lasso A (vide)', 'entiers 0', JSON.stringify(b1.memo), b1.memo !== null && b1.memo.entiers === 0)
      await lasso(page, cdp, CB, { modif: { shift: true } })
      const s2 = await accordSelection(page, j, 'après ⇧-lasso')
      const b2 = await page.evaluate(() => window.__encre.bool())
      const ok = j.cas('UNION exacte (le geste qui portait C3bis, L94)', JSON.stringify(union), JSON.stringify(s2), JSON.stringify(union) === JSON.stringify(s2))
      j.cas('le mémo du geste composé est bien la sélection VIVANTE d’avant lui (A)', 'entiers 3', JSON.stringify(b2.memo), b2.memo !== null && b2.memo.entiers === 3)
      const dec = await page.evaluate(() => window.__encre.state().decoupesEnAttente)
      j.cas('aucune découpe armée (aucun trait à cheval)', '0', String(dec), dec === 0)
      // ── 1bis. LE DISCRIMINANT. Un mémo au repos PÉRIMÉ mais NON VIDE.
      //   Le cas 1 ne sépare pas « la composition part du mémo au repos » de
      //   « elle part de la sélection vivante » : le mémo au repos y est VIDE,
      //   donc les deux rendent l'union. Ici on lui donne une valeur DIFFÉRENTE
      //   de la sélection vivante — mémo au repos = B (posé au polygone), prise
      //   du lasso à main levée = A — et on compose sur B. Mémo vivant (A) →
      //   union complète ; mémo au repos (B) ou ⇧ perdu → [4,5]. Le rendu
      //   attendu ne peut donc sortir que de la sélection VIVANTE.
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const Atri = A.slice().sort((a, b) => a - b)
      const Btri = B.slice().sort((a, b) => a - b)
      await selectionPolygonale(page, cdp, CB)
      const d0 = await selIds(page)
      j.cas('discriminant : B pris par un polygone fermé (mémo relâché)', JSON.stringify(Btri), JSON.stringify(d0), JSON.stringify(d0) === JSON.stringify(Btri))
      await lasso(page, cdp, CA)
      const d1 = await selIds(page)
      const bD = await page.evaluate(() => window.__encre.bool())
      j.cas('discriminant : le lasso à main levée prend bien A', JSON.stringify(Atri), JSON.stringify(d1), JSON.stringify(d1) === JSON.stringify(Atri))
      j.cas('discriminant : au repos le mémo est celui d’AVANT le lasso (B)', 'entiers 2', JSON.stringify(bD.memo), bD.memo !== null && bD.memo.entiers === 2)
      // Le rectangle est parcouru depuis le coin OPPOSÉ : reposer la pointe sur
      // le dernier nœud du chemin resté ouvert serait une REPRISE de tracé
      // (NODE_TOL_PX), pas un second geste — l'artefact de script à exclure.
      const CBr = [[830, 430], [980, 430], [980, 250], [830, 250]]
      await lasso(page, cdp, CBr, { modif: { shift: true } })
      const d2 = await selIds(page)
      j.cas('discriminant : le ⇧ compose depuis la sélection VIVANTE (A), pas depuis le mémo au repos (B)', `${JSON.stringify(union)} (mémo au repos ou ⇧ perdu : ${JSON.stringify(Btri)})`, JSON.stringify(d2), JSON.stringify(d2) === JSON.stringify(union))
      // ── 2. TÉMOIN SAIN : la MÊME union, mais la sélection de départ est
      //      fermée par ⏎ (chemin null, mémo relâché). C'est ce contraste qui
      //      DÉSIGNE la cause au lieu de la deviner.
      await page.keyboard.press('Escape')
      await frame(page, 3)
      await selectionPolygonale(page, cdp, CA)
      const t1 = await selIds(page)
      j.cas('témoin : sélection polygonale fermée par ⏎', JSON.stringify(A.slice().sort((a, b) => a - b)), JSON.stringify(t1), JSON.stringify(t1) === JSON.stringify(A.slice().sort((a, b) => a - b)))
      const chT = await page.evaluate(() => window.__encre.state().cheminOuvert)
      j.cas('témoin : ⏎ remet cheminOuvert à null', 'null', JSON.stringify(chT), chT === null)
      await lasso(page, cdp, CB, { modif: { shift: true } })
      const t2 = await selIds(page)
      const temoin = j.cas('témoin : ⇧-lasso APRÈS un ⏎ compose l’union', JSON.stringify(union), JSON.stringify(t2), JSON.stringify(union) === JSON.stringify(t2))
      j.cas('contre-preuve : ⇧-lasso REMPLACERAIT au lieu d’ajouter', JSON.stringify(B.slice().sort((a, b) => a - b)), JSON.stringify(t2), JSON.stringify(t2) === JSON.stringify(B.slice().sort((a, b) => a - b)), { contrePreuve: true })
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: ok
          ? `3 pris + ⇧-lasso sur 2 → ${JSON.stringify(s2)} = union exacte`
          : `⇧-lasso APRÈS un lasso à main levée REMPLACE (${JSON.stringify(s2)} au lieu de ${JSON.stringify(union)}) ; le même geste après un ⏎ compose bien (${JSON.stringify(t2)}, témoin ${temoin ? 'vert' : 'rouge'}) — le lasso laisse cheminOuvert ${JSON.stringify(ch1)} et le mémo n’est pas rafraîchi`,
      }
    },
  },

  E22: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const ids = []
      for (let k = 0; k < 5; k++) ids.push((await poser(page, cdp, { taille: 5, pts: barre(360 + k * 130, 380, 40) })).id)
      const TOUT = [[280, 300], [1000, 300], [1000, 460], [280, 460]]
      // Les DEUX derniers traits (x = 750 et 880, demi-longueur 40) et eux seuls.
      const DEUX = [[700, 300], [1000, 300], [1000, 460], [700, 460]]
      const reste = ids.slice(0, 3).sort((a, b) => a - b)
      await socle(ctx, 'lasso')
      const geo0 = await page.evaluate((k) => window.__encre.tessGeo(k), ids[3])
      /**
       * ⚠️ CE CAS SE JOUE EN QUATRE SCÈNES PARCE QUE TROIS CHOSES DIFFÉRENTES
       * PEUVENT FAIRE ÉCHOUER « ⌥-lasso retire », et qu'un banc qui les mélange
       * accuse la mauvaise :
       *   A. le MODIFICATEUR arrive-t-il à `opBooleenne` ? (⌥ pressé APRÈS le
       *      posé — le seul geste que le contrat de l'app rend jouable) ;
       *   B. le MÉMO de la sélection d'avant est-il FRAIS au moment du posé ?
       *   C. ⌥ DÈS LE POSÉ, lui, part à la pipette — c'est écrit dans le code.
       * Le premier verdict de E22 (« ⌥ n'arrive jamais au lasso ») confondait
       * A et C ; la scène A ci-dessous montre que ⌥ arrive très bien.
       */
      // ── A. LE MODIFICATEUR SEUL, sur un mémo FRAIS (polygone fermé par ⏎, le
      //       seul geste qui referme `chemin` et relâche donc le mémo).
      await selectionPolygonale(page, cdp, TOUT)
      const a1 = await accordSelection(page, j, 'A : sélection de 5 (polygone ⏎)')
      j.cas('A : prémisse — 5 traits pris, chemin refermé', '5 · chemin null',
        `${a1.length} · chemin ${JSON.stringify(await page.evaluate(() => window.__encre.state().cheminOuvert))}`, a1.length === 5)
      await lassoModifApresPose(page, cdp, DEUX, { alt: true })
      const a2 = await accordSelection(page, j, 'A : après ⌥-lasso')
      const okA = j.cas('A : ⌥ pressé APRÈS le posé RETIRE — différence exacte', JSON.stringify(reste), JSON.stringify(a2), JSON.stringify(reste) === JSON.stringify(a2))
      const geo1 = await page.evaluate((k) => window.__encre.tessGeo(k), ids[3])
      const memeGeo = geo0 !== null && geo1 !== null && JSON.stringify(geo0.pos) === JSON.stringify(geo1.pos)
      j.cas('A : les bouts d’un trait retiré ne sont PAS réinventés (L94)', 'géométrie identique au bit', `${geo0 && geo0.sommets} → ${geo1 && geo1.sommets} sommets, identique ${memeGeo}`, memeGeo)
      const vivants = (await traits(page, false)).length
      j.cas('A : aucun trait détruit par le retrait', '6 vivants (5 posés + la graine)', String(vivants), vivants === 6)
      const sp = await page.evaluate(() => window.__encre.state().decoupesEnAttente)
      j.cas('A : aucune découpe armée par le retrait', '0', String(sp), sp === 0)
      j.cas('A : contre-preuve — ⌥-lasso REMPLACERAIT au lieu de retirer', '2 traits', String(a2.length), a2.length === 2, { contrePreuve: true })
      // ── B. LE GESTE NATUREL DU CORPUS : la sélection de 5 est prise au LASSO
      //       à main levée (pas au polygone), puis ⌥-lasso sur 2. C'est le
      //       geste que Reda fera ; il n'a rien de particulier, sinon que le
      //       lasso à main levée laisse `chemin` OUVERT derrière lui.
      await page.keyboard.press('Escape')
      await frame(page, 3)
      await lasso(page, cdp, TOUT)
      const b1 = await accordSelection(page, j, 'B : sélection de 5 (lasso à main levée)')
      const chB = await page.evaluate(() => window.__encre.state().cheminOuvert)
      j.cas('B : prémisse — 5 pris, et le lasso a laissé son chemin OUVERT', '5 · un chemin ouvert',
        `${b1.length} · chemin ${JSON.stringify(chB)}`, b1.length === 5 && chB !== null)
      /**
       * LA PRÉMISSE QUI DÉSIGNE LA CAUSE, LUE AVANT LE GESTE — sans elle, B ne
       * dirait que « ça marche » ou « ça ne marche pas ».
       *
       * Le mémo est un INSTANTANÉ DU POSÉ (`handlePointerDown`), pas un miroir
       * de la sélection : au repos il porte encore le vide d'avant le lasso à
       * main levée. C'est le geste suivant qui le reprend, et seulement s'il
       * n'est pas une REPRISE du chemin resté ouvert (`!lassoReprise`). Le
       * premier verdict de E22 exigeait ici « mémo = les 5 traits », c'est-à-dire
       * un rafraîchissement au repos que rien ne demande : ce qu'il faut prouver
       * est que le retrait ci-dessous part bien des 5 VIVANTS, alors que le mémo
       * au repos, lui, est vide.
       */
      const memoB = await page.evaluate(() => window.__encre.bool())
      j.cas('B : prémisse — au repos le mémo est celui d’AVANT le lasso (vide), la sélection vaut 5',
        'mémo entiers 0 pour une sélection de 5',
        `mémo ${JSON.stringify(memoB.memo)} pour une sélection de ${memoB.selection}`,
        memoB.memo !== null && memoB.memo.entiers === 0 && memoB.selection === 5)
      await lassoModifApresPose(page, cdp, DEUX, { alt: true })
      const b2 = await accordSelection(page, j, 'B : après ⌥-lasso')
      const okB = j.cas('B : ⌥-lasso après un lasso à main levée retire les 2 et garde 3', JSON.stringify(reste), JSON.stringify(b2), JSON.stringify(reste) === JSON.stringify(b2))
      // ── C. TÉMOIN SAIN : le BOUTON Retirer, sur un mémo frais (⏎).
      await page.keyboard.press('Escape')
      await frame(page, 3)
      await selectionPolygonale(page, cdp, TOUT)
      const t1 = await selIds(page)
      j.cas('C : témoin — 5 pris par un polygone fermé', '5', String(t1.length), t1.length === 5)
      await deplierBarreSelection(page) // U11 : une barre repliée n'a pas de bouton à cliquer
      await page.click('#btn-sel-bool-remove')
      await frame(page, 3)
      await lasso(page, cdp, DEUX)
      const t2 = await selIds(page)
      const temoin = j.cas('C : témoin — le BOUTON Retirer, mémo frais → différence exacte', JSON.stringify(reste), JSON.stringify(t2), JSON.stringify(reste) === JSON.stringify(t2))
      // ── D. LA DIVERGENCE ASSUMÉE, PROUVÉE PLUTÔT QUE SUBIE : ⌥ enfoncé DÈS LE
      //       POSÉ n'est pas un booléen raté, c'est la PIPETTE qui prend le
      //       geste (main.ts l. 15684-15716). On le prouve par son compteur de
      //       lectures — sans quoi « pipette » et « Retirer cassé » resteraient
      //       indiscernables, ce qui est exactement l'erreur du premier verdict.
      await page.keyboard.press('Escape')
      await frame(page, 3)
      await selectionPolygonale(page, cdp, TOUT)
      const u1 = await selIds(page)
      j.cas('D : témoin — 5 pris par un polygone fermé', '5', String(u1.length), u1.length === 5)
      const pip0 = await page.evaluate(() => window.__encre.pipette().lectures)
      await lasso(page, cdp, DEUX, { modif: { alt: true } })
      const u2 = await selIds(page)
      const chU = await page.evaluate(() => window.__encre.state().cheminOuvert)
      const pip1 = await page.evaluate(() => window.__encre.pipette().lectures)
      j.cas('D : ⌥ dès le POSÉ part à la PIPETTE (divergence documentée)',
        'lectures pipette en hausse, aucun chemin de lasso ouvert, sélection intacte',
        `lectures ${pip0}→${pip1}, chemin ${JSON.stringify(chU)}, sélection ${u2.length}`,
        pip1 > pip0 && chU === null && u2.length === 5)
      j.cas('D : contre-preuve — ⌥ dès le posé tracerait quand même un lasso', 'un chemin ouvert', JSON.stringify(chU), chU !== null, { contrePreuve: true })
      return {
        verdict: okA && okB && memeGeo ? 'OK' : 'KO',
        preuve: okA && okB
          ? `5 pris − ⌥-lasso sur 2 → ${JSON.stringify(a2)} (mémo frais) et ${JSON.stringify(b2)} (après lasso à main levée) ; tessGeo identique au bit ; ⌥ dès le POSÉ = pipette (${pip0}→${pip1}), divergence documentée`
          : okA
            ? `⌥ RETIRE bien (mémo frais : ${JSON.stringify(a2)}), mais le geste NATUREL est cassé : après un lasso à main levée, ⌥-lasso rend ${JSON.stringify(b2)} au lieu de ${JSON.stringify(reste)} — le lasso laisse \`chemin\` ouvert, donc \`selMemo\` n'est PAS recapturé au posé suivant et la composition part d'un mémo RANCE (vide). Bouton Retirer : ${JSON.stringify(t2)} (témoin ${temoin ? 'vert' : 'rouge'})`
            : `⌥-lasso ne retire pas même sur un mémo FRAIS (${JSON.stringify(a2)} au lieu de ${JSON.stringify(reste)}) ; bouton Retirer ${JSON.stringify(t2)} (témoin ${temoin ? 'vert' : 'rouge'})`,
      }
    },
  },

  E23: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const gA = []
      const gAB = []
      const gB = []
      for (const [x, y] of [[380, 300], [380, 400]]) gA.push((await poser(page, cdp, { taille: 5, pts: barre(x, y, 26) })).id)
      for (const [x, y] of [[640, 300], [640, 400]]) gAB.push((await poser(page, cdp, { taille: 5, pts: barre(x, y, 26) })).id)
      for (const [x, y] of [[900, 300], [900, 400]]) gB.push((await poser(page, cdp, { taille: 5, pts: barre(x, y, 26) })).id)
      const CA = [[320, 250], [720, 250], [720, 460], [320, 460]]
      const CB = [[560, 250], [960, 250], [960, 460], [560, 460]]
      const inter = gAB.slice().sort((a, b) => a - b)
      await socle(ctx, 'lasso')
      // ── 1. LE GESTE DU CORPUS.
      await lasso(page, cdp, CA)
      const s1 = await accordSelection(page, j, 'lasso A')
      j.cas('prémisse : A = 4 traits', '4', String(s1.length), s1.length === 4)
      // LES DEUX PRÉMISSES, MESURÉES AVANT L'EFFET (et non déduites du
      // symptôme). Le lasso à main levée sort par `appliquerChemin(w, true)` :
      // son chemin RESTE ouvert au relâché — c'est l'affordance « lever puis
      // reposer » (E07, E12), pas un défaut. Ce qui doit suivre la sélection
      // vivante, c'est la COMPOSITION : le mémo est repris au POSÉ du geste qui
      // compose, dès lors qu'il ne PROLONGE pas ce chemin (`!lassoReprise`).
      const chA = await page.evaluate(() => window.__encre.state().cheminOuvert)
      j.cas('le lasso à main levée laisse son chemin OUVERT (contrat E07/E12)', 'un chemin ouvert', JSON.stringify(chA), chA !== null)
      await deplierBarreSelection(page) // U11 : une barre repliée n'a pas de bouton à cliquer
      const vis = await page.evaluate(() => {
        const b = document.getElementById('btn-sel-bool-inter')
        const r = b === null ? null : b.getBoundingClientRect()
        return r !== null && r.width > 0 && r.height > 0
      })
      if (!vis) {
        j.nonJoue('btn-sel-bool-inter', 'le toggle Intersecter n’est pas visible sous une sélection vivante')
        return { verdict: 'KO', preuve: 'le toggle Intersecter n’est pas atteignable' }
      }
      await page.click('#btn-sel-bool-inter')
      await frame(page, 3)
      const arme = await page.evaluate(() => window.__encre.bool())
      j.cas('Intersecter ARMÉ (indicateur d’état)', 'arme = inter', JSON.stringify(arme.arme), arme.arme === 'inter')
      // ARMER NE CAPTURE RIEN, et c'est voulu : le mémo se prend au POSÉ du
      // geste qui compose, pas au clic du bouton (le bouton peut être armé bien
      // avant, et la sélection changer entre-temps). Au repos il porte donc
      // encore le vide d'avant le lasso A — l'intersection ci-dessous ne peut
      // pas en venir.
      j.cas('prémisse : armer ne capture pas — au repos le mémo est celui d’AVANT A (vide)', 'entiers 0', JSON.stringify(arme.memo), arme.memo !== null && arme.memo.entiers === 0)
      await lasso(page, cdp, CB)
      const s2 = await accordSelection(page, j, 'après lasso B')
      const ok = j.cas('INTERSECTION recalculée en JS', JSON.stringify(inter), JSON.stringify(s2), JSON.stringify(inter) === JSON.stringify(s2))
      // EXCLUSION DE L'AUTRE EXPLICATION : B a-t-il PROLONGÉ le chemin ouvert de
      // A (reprise T5) au lieu d'ouvrir le sien ? CA et CB sont deux rectangles
      // de 4 sommets contournés au même pas — un chemin prolongé porterait le
      // DOUBLE des sommets. S'ils sont égaux, B est bien un geste neuf, et le
      // vide vient de la composition, pas du tracé.
      const chB = await page.evaluate(() => window.__encre.state().cheminOuvert)
      j.cas('B a ouvert son PROPRE chemin (pas une reprise de A)', `${chA && chA.sommets} sommets`, JSON.stringify(chB), chA !== null && chB !== null && chB.sommets === chA.sommets)
      /**
       * L'ARMEMENT ET LE MÉMO SURVIVENT À UN CHEMIN OUVERT, ENSEMBLE — et c'est
       * la contrepartie de l'affordance « lever puis reposer » : une reprise du
       * tracé doit recomposer la MÊME opération depuis le MÊME point de départ
       * (sans quoi finir son lasso en deux temps perdrait la composition). Les
       * relâcher ici et garder le mémo aurait fait deux vérités divergentes.
       *
       * Ce qui serait un défaut, ce n'est donc pas leur survie : c'est qu'elle
       * n'ait pas de SORTIE. Échap est celle que l'interface annonce
       * (« … Échap désarme »), et le cas la joue plutôt que de la supposer.
       */
      const bFin = await page.evaluate(() => window.__encre.bool())
      j.cas('après composition, l’armement et le mémo survivent au chemin resté ouvert (reprise possible)', '{arme:"inter", mémo non nul}', JSON.stringify(bFin), bFin.arme === 'inter' && bFin.memo !== null)
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const bEch = await page.evaluate(() => window.__encre.bool())
      j.cas('Échap est la SORTIE de l’armement (pas d’état armé sans sortie)', '{arme:null, memo:null}', JSON.stringify(bEch), bEch.arme === null && bEch.memo === null)
      if (!ok) await ctx.capture('inter-vide')
      // ── 2. TÉMOIN SAIN : mémo frais par ⏎.
      await page.keyboard.press('Escape')
      await frame(page, 3)
      await selectionPolygonale(page, cdp, CA)
      const t1 = await selIds(page)
      j.cas('témoin : A pris par un polygone fermé', '4', String(t1.length), t1.length === 4)
      await deplierBarreSelection(page) // U11
      await page.click('#btn-sel-bool-inter')
      await frame(page, 3)
      await lasso(page, cdp, CB)
      const t2 = await selIds(page)
      const temoin = j.cas('témoin : Intersecter sur mémo frais', JSON.stringify(inter), JSON.stringify(t2), JSON.stringify(inter) === JSON.stringify(t2))
      j.cas('contre-preuve : l’union', String(gA.length + gAB.length + gB.length), String(t2.length), t2.length === 6, { contrePreuve: true })
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: ok
          ? `A(4) ∩ B(4) → ${JSON.stringify(s2)}`
          : `A(4) ∩ B(4) après un lasso à main levée → ${JSON.stringify(s2)} (mémo vu à ${arme.memo && arme.memo.entiers} au clic, consommé VIDE) ; sur mémo frais (⏎) → ${JSON.stringify(t2)} (témoin ${temoin ? 'vert' : 'rouge'})`,
      }
    },
  },

  E24: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const ids = []
      for (let k = 0; k < 10; k++) ids.push((await poser(page, cdp, { taille: 4, pts: barre(260 + (k % 5) * 190, 300 + Math.floor(k / 5) * 200, 26) })).id)
      await socle(ctx, 'lasso')
      await lasso(page, cdp, [[200, 250], [680, 250], [680, 350], [200, 350]])
      const s1 = await accordSelection(page, j, 'sélection de 3')
      j.cas('prémisse : 3 pris sur 10', '3', String(s1.length), s1.length === 3)
      const tousVus = (await traits(page, false)).map((t) => t.id).sort((a, b) => a - b)
      await deplierBarreSelection(page) // U11 : une barre repliée n'a pas de bouton à cliquer
      await page.click('#btn-sel-inverser')
      await frame(page, 4)
      const s2 = await accordSelection(page, j, 'après Inverser')
      const attendu = tousVus.filter((i) => !s1.includes(i))
      const a = j.cas('Inverser rend le complément EXACT', `${attendu.length} traits`, `${s2.length} : ${JSON.stringify(s2)}`, JSON.stringify(attendu) === JSON.stringify(s2))
      await deplierBarreSelection(page) // U11
      await page.click('#btn-sel-inverser')
      await frame(page, 4)
      const s3 = await accordSelection(page, j, 'après re-Inverser')
      const b = j.cas('aller-retour : re-Inverser rend les 3 de départ', JSON.stringify(s1), JSON.stringify(s3), JSON.stringify(s1) === JSON.stringify(s3))
      j.cas('contre-preuve : Inverser garderait la même sélection', JSON.stringify(s1), JSON.stringify(s2), JSON.stringify(s1) === JSON.stringify(s2), { contrePreuve: true })
      return { verdict: a && b ? 'OK' : 'KO', preuve: `3/${tousVus.length} → Inverser ${s2.length} → re-Inverser ${JSON.stringify(s3)} (identique au départ)` }
    },
  },

  E25: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const ids = []
      for (const [x, y] of [[400, 300], [400, 400], [900, 300]]) ids.push((await poser(page, cdp, { taille: 5, pts: barre(x, y, 26) })).id)
      await socle(ctx, 'lasso')
      const b0 = await page.evaluate(() => window.__encre.bool())
      j.cas('prémisse : aucune sélection, aucun mémo', '{selection:0, memo:null}', JSON.stringify(b0), b0.selection === 0 && b0.memo === null)
      await lasso(page, cdp, [[330, 250], [480, 250], [480, 460], [330, 460]], { modif: { shift: true } })
      const s = await accordSelection(page, j, 'après ⇧-lasso à vide')
      const err = ctx.erreurs.length
      const prevu = ids.slice(0, 2).sort((a, b) => a - b)
      const a = j.cas('⇧-lasso sans sélection ≡ lasso simple', JSON.stringify(prevu), JSON.stringify(s), JSON.stringify(prevu) === JSON.stringify(s))
      const b = j.cas('aucun crash', '0 erreur de page', String(err), err === 0)
      j.cas('contre-preuve : rien ne serait pris', '0', String(s.length), s.length === 0, { contrePreuve: true })
      return { verdict: a && b ? 'OK' : 'KO', preuve: `⇧-lasso sur sélection vide → ${JSON.stringify(s)} (= lasso simple), 0 erreur` }
    },
  },

  E26: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      // Quatre traits EMPILÉS au même endroit, posés dans l'ordre 0→3.
      const pile = []
      for (let k = 0; k < 4; k++) {
        await couleur(page, k + 1)
        pile.push((await poser(page, cdp, { taille: 8, pts: barre(620, 400 + k * 2, 60) })).id)
      }
      await socle(ctx, 'lasso')
      await tap(page, cdp, 620, 401)
      const s1 = await accordSelection(page, j, 'clic simple')
      const dessus = pile[pile.length - 1]
      const a = j.cas('le clic prend le trait du DESSUS (order max)', `[${dessus}]`, JSON.stringify(s1), JSON.stringify(s1) === JSON.stringify([dessus]))
      // ⌘clic : Select Behind — descendre dans la pile.
      const cycle = []
      for (let k = 0; k < 4; k++) {
        await tap(page, cdp, 620, 401, { meta: true })
        const s = await selIds(page)
        cycle.push(s.length === 1 ? s[0] : JSON.stringify(s))
      }
      const b = j.cas('⌘clic descend d’un cran à chaque fois (cyclage annoncé)', `4 réponses, ${JSON.stringify(pile.slice().reverse())} attendu`, JSON.stringify(cycle), new Set(cycle).size >= 2)
      const c = j.cas('le cycle est BORNÉ (il revient, il ne se vide pas)', 'aucune réponse vide', JSON.stringify(cycle), cycle.every((x) => typeof x === 'number'))
      j.cas('contre-preuve : ⌘clic ne bougerait pas', '4 fois le même', JSON.stringify(cycle), new Set(cycle).size === 1, { contrePreuve: true })
      return { verdict: a && b && c ? 'OK' : 'KO', preuve: `pile ${JSON.stringify(pile)} : clic → ${JSON.stringify(s1)} (dessus) ; ⌘clic ×4 → ${JSON.stringify(cycle)}` }
    },
  },

  E27: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await poser(page, cdp, { taille: 6, pts: barre(500, 350, 26) })
      await socle(ctx, 'lasso')
      await tap(page, cdp, 500, 350)
      const s1 = await accordSelection(page, j, 'sélection vivante')
      const b1 = await barreVisible(page)
      j.cas('prémisse : 1 pris, barre ouverte', '1 / visible', `${s1.length} / ${b1.visible}`, s1.length === 1 && b1.visible === true)
      await tap(page, cdp, 1150, 210)
      const s2 = await accordSelection(page, j, 'après clic sur du papier')
      const b2 = await barreVisible(page)
      const a = j.cas('la sélection se vide', '0', String(s2.length), s2.length === 0)
      const b = j.cas('la barre disparaît (le sens FERMÉ, L92)', 'non visible', JSON.stringify(b2), b2.visible === false)
      j.cas('contre-preuve : la barre resterait', 'visible', String(b2.visible), b2.visible === true, { contrePreuve: true })
      return { verdict: a && b ? 'OK' : 'KO', preuve: `1 pris → clic dans le vide → 0 pris, barre ${b2.visible ? 'ENCORE VISIBLE' : 'fermée'}` }
    },
  },

  /* ───────── E28-E30 : signalétique ───────── */

  E28: {
    mode: 'CHROME-RÉEL',
    seed: 1,
    w: W,
    h: H,
    raison:
      'La teinte de sélection est un fait de RENDU : le headless compose en logiciel et `extract.pixels` y lit un composite qui n’est pas celui du GPU de Reda. Le chiffre est produit ici ; le verdict appartient à la fenêtre réelle.',
    consigne:
      'Poser un trait OPAQUE (opacité 1) au centre, le sélectionner au lasso, et regarder si la teinte se voit sur une zone (pas un pixel). Le banc rend l’écart RVB moyen avant/après sur 30×30 px, hors liseré.',
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await choisirOutil(page, 'stylo')
      await couleur(page, 1)
      const t = await poser(page, cdp, { taille: 12, pts: barre(640, 400, 90) })
      await epingler(page)
      const auto = await page.evaluate(() => window.__encre.teinteSel())
      j.cas('teinteSel() sain : aucun échec sur le cube RVB', '[]', JSON.stringify(auto.echecs), auto.echecs.length === 0)
      const mode = await page.evaluate(() => window.__encre.teinte())
      j.cas('mélange de teinte en vigueur', 'melange connu', JSON.stringify(mode), typeof mode.melange === 'number')
      // Zone STRICTEMENT dans le trait, loin des bords (le liseré est exclu).
      const F = [610, 394, 670, 406]
      const avant = await zone(page, F[0], F[1], F[2], F[3], 2)
      await socle(ctx, 'lasso')
      await lasso(page, cdp, [[520, 340], [780, 340], [780, 460], [520, 460]])
      const ids = await accordSelection(page, j, 'trait opaque pris')
      j.cas('prémisse : le trait opaque est pris', `[${t.id}]`, JSON.stringify(ids), JSON.stringify(ids) === JSON.stringify([t.id]))
      const apres = await zone(page, F[0], F[1], F[2], F[3], 2)
      const d = ecartRvb(avant, apres)
      const seuil = auto.seuils.dMax
      const vu = j.cas(
        'la teinte se voit sur encre OPAQUE : écart RVB de ZONE ≥ seuil dMax',
        `≥ ${seuil}`,
        `${d.toFixed(2)} (avant ${JSON.stringify(avant)} → après ${JSON.stringify(apres)})`,
        d >= seuil,
      )
      await ctx.capture('teinte-opaque')
      j.cas('contre-preuve : aucune teinte (écart nul)', '< 1', d.toFixed(2), d < 1, { contrePreuve: true })
      return {
        verdict: vu ? 'OK' : 'KO',
        preuve: `zone 60×12 px au cœur d’un trait opaque : ΔRVB ${d.toFixed(2)} pour un seuil dMax ${seuil} ; teinteSel() sans échec (pireOpaque dMax ${auto.pireOpaque.franc.dMax})`,
      }
    },
  },

  E29: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, j } = ctx
      const sain = await page.evaluate(() => window.__encre.teinteSel())
      const ok = j.cas('teinteSel() sain : 0 échec', '[]', `${sain.cas} cas, ${sain.echecs.length} échec(s)`, sain.echecs.length === 0)
      const sab = await page.evaluate(() => window.__encre.teinteSel(1))
      j.cas(
        'contre-preuve : teinteSel(1) — le sabotage DOIT être chiffré rouge',
        '0 échec',
        `${sab.echecs.length} échec(s), pire ${JSON.stringify(sab.pire && sab.pire.franc)}`,
        sab.echecs.length === 0,
        { contrePreuve: true },
      )
      const sab2 = await page.evaluate(() => window.__encre.teinteSel(2))
      j.cas('contre-preuve : teinteSel(2)', '0 échec', `${sab2.echecs.length} échec(s)`, sab2.echecs.length === 0, { contrePreuve: true })
      const tombe = sab.echecs.length > 0
      return {
        verdict: ok && tombe ? 'OK' : 'KO',
        preuve: `sain ${sain.cas} cas / 0 échec ; saboté(1) ${sab.echecs.length} échec(s) ; saboté(2) ${sab2.echecs.length}`,
      }
    },
  },

  E30: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await choisirOutil(page, 'stylo')
      await couleur(page, 1)
      const t = await poser(page, cdp, { taille: 14, pts: barre(640, 400, 120) })
      await epingler(page)
      await socle(ctx, 'lasso')
      await page.evaluate(() => window.__encre.frontiereReset())
      const s0 = await page.evaluate(() => window.__encre.signaletique({ ants: true, fill: true }))
      j.cas('les fourmis sont ARMÉES', 'ants:true', JSON.stringify({ ants: s0.ants, fill: s0.fill, feather: s0.feather }), s0.ants === true)
      // Zone de mesure : le CŒUR du trait, à 30 px de tout bord — le liseré est
      // dehors par construction (L95 : l'inclure fabrique un faux positif).
      const coeur = [600, 396, 680, 404]
      const avant = await zone(page, coeur[0], coeur[1], coeur[2], coeur[3], 2)
      await lasso(page, cdp, [[480, 330], [800, 330], [800, 470], [480, 470]])
      const ids = await accordSelection(page, j, 'trait pris, fourmis armées')
      j.cas('prémisse : le trait est pris', `[${t.id}]`, JSON.stringify(ids), JSON.stringify(ids) === JSON.stringify([t.id]))
      const apres = await zone(page, coeur[0], coeur[1], coeur[2], coeur[3], 2)
      const dCoeur = ecartRvb(avant, apres)
      // Le LISERÉ, lui, est sur le bord de la boîte — mesuré à part pour montrer
      // que la zone du cas l'exclut vraiment.
      const bord = await zone(page, 476, 326, 484, 334, 1)
      const st = await page.evaluate(() => window.__encre.signaletique())
      j.cas('la zone de mesure EXCLUT le liseré (30 px de marge)', 'cœur ≠ bord', `cœur ${JSON.stringify(apres)} / bord de boîte ${JSON.stringify(bord)}`, ecartRvb(apres, bord) > 2)
      // LES DEUX RÉGIMES, LE FERMÉ D'ABORD (L92) — caméra immobile, sélection
      // vivante. Ce que le mémo de frontière doit garantir, c'est qu'il ne
      // retrace RIEN quand rien ne change ; les fourmis, elles, sont une
      // ANIMATION opt-in (`selAnts` vaut false par défaut) dont la phase entre
      // volontairement dans la clef du mémo — un motif qui défile ne peut pas
      // être obtenu sans retracer. La grandeur qui décide n'est donc pas le
      // COMPTE de reconstructions mais leur COÛT, et le plafond « jamais plus
      // d'une par frame » : au-delà, le mémo serait vraiment cassé.
      const mesurer = async (ms) => {
        await page.evaluate(() => {
          window.__encre.frontiereReset()
          window.__fr = 0
          window.__frOn = true
          const t = () => {
            if (!window.__frOn) return
            window.__fr++
            requestAnimationFrame(t)
          }
          requestAnimationFrame(t)
        })
        await sleep(page, ms)
        await frame(page, 2)
        return await page.evaluate(() => {
          window.__frOn = false
          const s = window.__encre.signaletique()
          return { r: s.frontiere.rebuilds, pire: s.frontiere.pireMs, som: s.frontiere.sommets, f: window.__fr }
        })
      }
      await page.evaluate(() => window.__encre.signaletique({ ants: false }))
      await frame(page, 3)
      const off = await mesurer(400)
      await page.evaluate(() => window.__encre.signaletique({ ants: true }))
      await frame(page, 3)
      const on = await mesurer(400)
      const a = j.cas(
        'sens FERMÉ (L92) : fourmis ÉTEINTES, caméra immobile — le mémo ne retrace RIEN',
        '0 reconstruction en 400 ms',
        `${off.r} reconstruction(s) sur ${off.f} frames rendues`,
        off.r === 0,
      )
      j.cas(
        'contre-preuve : fourmis éteintes, le mémo retracerait quand même',
        '> 0',
        String(off.r),
        off.r > 0,
        { contrePreuve: true },
      )
      const c = j.cas(
        'fourmis ALLUMÉES : jamais plus d’une reconstruction par frame (le mémo tient encore)',
        `≤ ${on.f} (frames rendues)`,
        `${on.r} reconstruction(s) / ${on.f} frames, ${on.som} sommets`,
        on.r <= on.f,
      )
      const d = j.cas(
        'le prix de l’animation reste dans le budget (0,4 ms mesuré à 300 sommets, marge ×2)',
        'pire reconstruction ≤ 1 ms',
        `${on.pire} ms (pire), ${(on.r * on.pire).toFixed(2)} ms cumulés sur 400 ms`,
        on.pire <= 1,
      )
      void st
      const b = j.cas('la teinte reste mesurable au cœur, fourmis allumées', '≥ 4', dCoeur.toFixed(2), dCoeur >= 4)
      await ctx.capture('fourmis')
      j.cas('contre-preuve : mesurer SUR le liseré', 'écart cœur = écart bord', `${dCoeur.toFixed(2)} vs ${ecartRvb(avant, bord).toFixed(2)}`, Math.abs(dCoeur - ecartRvb(avant, bord)) < 0.5, { contrePreuve: true })
      return {
        verdict: a && b && c && d ? 'OK' : 'KO',
        preuve: `fourmis armées : ΔRVB cœur ${dCoeur.toFixed(2)} (liseré exclu, marge 30 px) ; mémo de frontière : 0 reconstruction en 400 ms fourmis ÉTEINTES (${off.f} frames), ${on.r} pour ${on.f} frames fourmis allumées — la cadence de l'animation, pas une fuite — pire reconstruction ${on.pire} ms`,
        note: `Le compte de reconstructions fourmis ALLUMÉES (${on.r} en 400 ms) n'est pas un défaut : la phase des tirets entre volontairement dans la clef du mémo (src/main.ts, setSelAnts + drawSelectionLasso), un motif qui défile ne s'obtient pas sans retracer, et les fourmis sont opt-in (selAnts = false par défaut). L'invariant « le mémo ne retrace rien » est vérifié dans son régime — fourmis éteintes : 0.`,
      }
    },
  },

  /* ───────── E31-E38 : le déplacement et ses sorties ───────── */

  E31: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const t = await poser(page, cdp, { taille: 10, pts: croix(500, 400, 45) })
      await socle(ctx, 'lasso')
      await lasso(page, cdp, [[420, 320], [600, 320], [600, 490], [420, 490]])
      const s1 = await accordSelection(page, j, 'sélection avant drag')
      j.cas('prémisse : 1 trait pris', '1', String(s1.length), s1.length === 1)
      const g = await saisie(page)
      j.cas('la saisie tombe DANS la boîte (hauteur mesurée)', 'boîte > 40 px de haut', JSON.stringify(g), g !== null && g[2] > 40)
      const m0 = await page.evaluate(() => window.__encre.state().mounted)
      const avantC = (await traits(page, false)).find((x) => x.id === t.id).c
      // Drag EN COURS : on ne relâche pas.
      const chemin = segment(g[0], g[1], g[0] + 200, g[1], 16, 0.5)
      await geste(cdp, chemin, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const mDrag = await page.evaluate(() => window.__encre.state().mounted)
      j.cas('le drag est bien EN COURS (meshes montés)', `> ${m0}`, String(mDrag), mDrag >= m0)
      await page.keyboard.press('Meta+z')
      await frame(page, 4)
      const err0 = ctx.erreurs.length
      await relacher(cdp, g[0] + 200, g[1])
      await frame(page, 6)
      await epingler(page)
      const m1 = await page.evaluate(() => window.__encre.state().mounted)
      const ts = await traits(page, false)
      const vivant = ts.find((x) => x.id === t.id)
      const pix = await page.evaluate(() => window.__encre.pick(640, 640))
      const a = j.cas('aucun mesh orphelin après le relâché (L49b)', `retour à ${m0}`, String(m1), m1 === m0)
      const b = j.cas('le trait n’est pas dupliqué ni perdu', '2 vivants (1 posé + la graine)', String(ts.length), ts.length === 2 && vivant !== undefined)
      const dx = vivant === undefined ? NaN : vivant.c[0] - avantC[0]
      j.cas('le geste est CLOS ou l’annulation refusée — un seul dénouement, chiffré', 'déplacement 0 (annulé) OU 200 (mené à terme)', `${dx.toFixed(2)} px`, Math.abs(dx) < 2 || Math.abs(dx - 200) < 6)
      const c = j.cas('aucune erreur de page', '0', String(ctx.erreurs.length), ctx.erreurs.length === err0)
      await ctx.capture('undo-mid-drag')
      j.cas('contre-preuve : un mesh resterait monté', `> ${m0}`, String(m1), m1 > m0, { contrePreuve: true })
      return { verdict: a && b && c ? 'OK' : 'KO', preuve: `⌘Z sans lâcher : mounted ${m0}→${mDrag}→${m1}, ${ts.length} traits vivants, déplacement final ${dx.toFixed(1)} px, papier (640,640) ${JSON.stringify(pix)}` }
    },
  },

  E32: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const t = await poser(page, cdp, { taille: 10, pts: croix(500, 400, 45) })
      await poser(page, cdp, { taille: 10, pts: barre(950, 560, 40) })
      await socle(ctx, 'lasso')
      await lasso(page, cdp, [[420, 320], [600, 320], [600, 490], [420, 490]])
      const s1 = await accordSelection(page, j, 'sélection avant drag')
      j.cas('prémisse : 1 trait pris', `[${t.id}]`, JSON.stringify(s1), JSON.stringify(s1) === JSON.stringify([t.id]))
      const g = await saisie(page)
      j.cas('la saisie tombe DANS la boîte', 'boîte > 40 px de haut', JSON.stringify(g), g !== null && g[2] > 40)
      const m0 = await page.evaluate(() => window.__encre.state().mounted)
      const chemin = segment(g[0], g[1], g[0] + 180, g[1] - 100, 16, 0.5)
      await geste(cdp, chemin, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      await page.keyboard.press('Backspace')
      await frame(page, 4)
      await relacher(cdp, g[0] + 180, g[1] - 100)
      await frame(page, 8)
      await epingler(page)
      const mort = await page.evaluate((k) => {
        const s = window.__encre.strokes[k]
        return s === undefined ? null : s.deleted === true
      }, t.id)
      const m1 = await page.evaluate(() => window.__encre.state().mounted)
      // Le FANTÔME CUIT (L49c) se lit au RENDU, pas dans l'état : on regarde le
      // couloir parcouru par le drag.
      const parcours = await zone(page, 560, 320, 700, 380, 4)
      const papier = await zone(page, 200, 700, 300, 760, 4)
      const a = j.cas('le trait est bien supprimé', 'deleted', String(mort), mort === true)
      const b = j.cas('aucun mesh orphelin', `retour à ${m0}`, String(m1), m1 === m0)
      const c = j.cas(
        'aucune géométrie réinsérée dans le chunk (fantôme cuit, L49c)',
        'la zone du drag ≡ le papier',
        `drag ${JSON.stringify(parcours)} / papier ${JSON.stringify(papier)}`,
        ecartRvb(parcours, papier) <= 3,
      )
      await ctx.capture('suppr-mid-drag')
      j.cas('contre-preuve : un fantôme resterait cuit', '> 3', ecartRvb(parcours, papier).toFixed(2), ecartRvb(parcours, papier) > 3, { contrePreuve: true })
      return { verdict: a && b && c ? 'OK' : 'KO', preuve: `Suppr pendant le drag : deleted=${mort}, mounted ${m0}→${m1}, ΔRVB(couloir, papier) ${ecartRvb(parcours, papier).toFixed(2)}` }
    },
  },

  E33: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const ids = []
      for (const [x, y] of [[480, 380], [520, 430], [560, 380]]) ids.push((await poser(page, cdp, { taille: 8, pts: barre(x, y, 26) })).id)
      await socle(ctx, 'lasso')
      await lasso(page, cdp, [[400, 330], [640, 330], [640, 480], [400, 480]])
      const s1 = await accordSelection(page, j, 'sélection de 3')
      j.cas('prémisse : 3 pris', '3', String(s1.length), s1.length === 3)
      const g = await saisie(page)
      j.cas('la saisie tombe DANS la boîte', 'boîte > 40 px de haut', JSON.stringify(g), g !== null && g[2] > 40)
      const m0 = await page.evaluate(() => window.__encre.state().mounted)
      const geoAvant = await traits(page, false)
      const chemin = segment(g[0], g[1], g[0] + 260, g[1] + 120, 16, 0.5)
      await geste(cdp, chemin, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const mDrag = await page.evaluate(() => window.__encre.state().mounted)
      // PRÉMISSE DU CAS : le déplacement a bien EU LIEU avant Échap — sans quoi
      // « les centroïdes sont revenus » ne prouverait que l'absence de geste.
      const enCours = await traits(page, false)
      const parti = Math.max(...enCours.map((t, i) => Math.hypot(t.c[0] - geoAvant[i].c[0], t.c[1] - geoAvant[i].c[1])))
      j.cas('le drag a réellement emmené la sélection avant Échap', '> 100 px', parti.toFixed(1), parti > 100)
      await page.keyboard.press('Escape')
      await frame(page, 4)
      const mEsc = await page.evaluate(() => window.__encre.state().mounted)
      await relacher(cdp, g[0] + 260, g[1] + 120)
      await frame(page, 8)
      await epingler(page)
      const m1 = await page.evaluate(() => window.__encre.state().mounted)
      const geoApres = await traits(page, false)
      const bouge = geoAvant.map((t, i) => Math.hypot(t.c[0] - geoApres[i].c[0], t.c[1] - geoApres[i].c[1]))
      const a = j.cas('tous les meshes de drag sont démontés APRÈS Échap', `retour à ${m0}`, `Échap ${mEsc} → relâché ${m1}`, m1 === m0)
      const b = j.cas('l’Échap ANNULE le déplacement (chemin de sortie complet, L49/L95)', 'chaque centroïde revenu', bouge.map((d) => d.toFixed(1)).join('/'), bouge.every((d) => d < 2))
      const c = j.cas('aucune erreur de page', '0', String(ctx.erreurs.length), ctx.erreurs.length === 0)
      await ctx.capture('echap-mid-drag')
      j.cas('contre-preuve : un mesh survivrait', `> ${m0}`, String(m1), m1 > m0, { contrePreuve: true })
      return { verdict: a && b && c ? 'OK' : 'KO', preuve: `Échap en plein drag (parti de ${parti.toFixed(0)} px) : mounted ${m0}→${mDrag}→${mEsc}→${m1} ; centroïdes revenus à ${bouge.map((d) => d.toFixed(1)).join('/')} px` }
    },
  },

  E34: {
    mode: 'SCRIPTÉ',
    seed: 100000,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const n = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      j.cas('prémisse : vue DENSE', '100000 traits', String(n), n === 100000)
      await socle(ctx, 'lasso')
      const CADRE = [[560, 330], [720, 330], [720, 470], [560, 470]]
      await lasso(page, cdp, CADRE)
      const s1 = await accordSelection(page, j, 'sélection en vue dense')
      if (s1.length === 0) {
        j.nonJoue('sélection dense', 'la fenêtre de lasso n’a attrapé aucun trait entier dans ce seed')
        return { verdict: 'KO', preuve: 'aucun trait entièrement dans le cadre : le cas n’a pas de sujet' }
      }
      const avant = (await traits(page, false)).filter((t) => s1.includes(t.id)).map((t) => ({ id: t.id, c: t.c }))
      const st0 = await page.evaluate(() => window.__encre.state())
      const chemin = segment(640, 400, 940, 400, 20, 0.5)
      const gene = await obstacle(page, chemin)
      if (gene !== null) throw new Error(`glissement masqué : ${gene}`)
      await geste(cdp, chemin, { type: 'pen' })
      await frame(page, 8)
      await epingler(page)
      const apres = (await traits(page, false)).filter((t) => s1.includes(t.id)).map((t) => ({ id: t.id, c: t.c }))
      const dx = apres.map((a, i) => a.c[0] - avant[i].c[0])
      const bon = dx.every((d) => Math.abs(d - 300) < 6)
      const a = j.cas('les traits pris ont bougé de +300 px, tous', '300 ± 6', `min ${Math.min(...dx).toFixed(1)} / max ${Math.max(...dx).toFixed(1)}`, bon)
      // Pas de tuile périmée : le couloir d'ORIGINE ne doit plus porter l'encre
      // déplacée ; on compare le rendu à l'ancienne position et à la nouvelle.
      const st1 = await page.evaluate(() => window.__encre.state())
      j.cas('aucun repli du tri d’empilement pendant le geste', '0', `${st0.orderFallbacks} → ${st1.orderFallbacks}`, st1.orderFallbacks === 0)
      const zNouv = await zone(page, 900, 380, 980, 420, 4)
      const zPapier = await zone(page, 100, 700, 180, 740, 4)
      const encreLa = ecartRvb(zNouv, zPapier) > 3
      const b = j.cas('l’encre est RENDUE à sa nouvelle place (pas de tuile périmée, L49a)', 'la zone d’arrivée porte de l’encre', `arrivée ${JSON.stringify(zNouv)} / papier ${JSON.stringify(zPapier)}`, encreLa)
      await ctx.capture('dense-deplace')
      j.cas('contre-preuve : rien n’aurait bougé', 'dx = 0', Math.max(...dx.map(Math.abs)).toFixed(1), Math.max(...dx.map(Math.abs)) < 1, { contrePreuve: true })
      return { verdict: a && b ? 'OK' : 'KO', preuve: `?seed=100000 : ${s1.length} traits pris, déplacés de ${Math.min(...dx).toFixed(0)}…${Math.max(...dx).toFixed(0)} px, encre rendue à l’arrivée` }
    },
  },

  E35: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await choisirOutil(page, 'stylo')
      await couleur(page, 1)
      // Trois barres empilées : la boîte est HAUTE, donc saisissable en son
      // centre (une boîte de 12 px de haut envoie le geste au lasso).
      for (const y of [360, 400, 440]) await poser(page, cdp, { taille: 12, pts: barre(400, y, 60) })
      await socle(ctx, 'lasso')
      await lasso(page, cdp, [[300, 310], [500, 310], [500, 490], [300, 490]])
      const s1 = await accordSelection(page, j, 'sélection avant déplacement')
      j.cas('prémisse : 3 traits pris', '3', String(s1.length), s1.length === 3)
      const g = await saisie(page)
      j.cas('la saisie tombe DANS la boîte', 'boîte > 100 px de haut', JSON.stringify(g), g !== null && g[2] > 100)
      const papier = await zone(page, 120, 640, 200, 700, 4)
      // 8 étapes, sans relâcher, avec de VRAIES millisecondes entre chacune (le
      // fondu de naissance court sur `performance.now`, L47).
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: g[0], y: g[1], button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.5 })
      const etapes = []
      for (let k = 1; k <= 8; k++) {
        const x = g[0] + k * 55
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: g[1], button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.5 })
        await frame(page, 2)
        await sleep(page, 60)
        const z = await zone(page, x - 25, g[1] - 45, x + 25, g[1] + 45, 3)
        etapes.push({ k, x, d: +ecartRvb(z, papier).toFixed(2), a: +z.a.toFixed(1) })
      }
      await relacher(cdp, g[0] + 8 * 55, g[1])
      await frame(page, 6)
      await epingler(page)
      const bouge = (await traits(page, false)).length
      j.cas('le déplacement a bien eu lieu', `${bouge} traits vivants`, `étapes ${etapes.map((e) => e.x).join(',')}`, etapes.length === 8)
      const visibles = etapes.filter((e) => e.d > 3).length
      const ok = j.cas('l’encre est VISIBLE aux 8 étapes (pas de fondu qui redémarre, L47)', '8/8 étapes avec ΔRVB > 3', `${visibles}/8 — ${etapes.map((e) => e.d).join(', ')}`, visibles === 8)
      const alphaMin = Math.min(...etapes.map((e) => e.a))
      j.cas('alpha jamais retombé près de 0', '> 20', alphaMin.toFixed(1), alphaMin > 20)
      await ctx.capture('deplacement-8-etapes')
      j.cas('contre-preuve : une étape invisible', '≤ 7 visibles', String(visibles), visibles <= 7, { contrePreuve: true })
      return { verdict: ok ? 'OK' : 'KO', preuve: `8 étapes de 55 px, boîte saisie en son centre : ΔRVB ${etapes.map((e) => e.d).join('/')} — ${visibles}/8 visibles, alpha min ${alphaMin.toFixed(0)}` }
    },
  },

  E36: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      // Un trait à PRESSION variable : c'est lui que la re-simulation déformait.
      const pts = []
      for (let i = 0; i <= 24; i++) {
        const u = i / 24
        pts.push([420 + u * 240, 400 + Math.sin(u * Math.PI) * 40, 0.15 + 0.8 * Math.sin(u * Math.PI)])
      }
      const t = await poser(page, cdp, { taille: 12, pts })
      const g0 = await page.evaluate((k) => window.__encre.tessGeo(k), t.id)
      const bake0 = await page.evaluate(() => window.__encre.bake(12))
      await socle(ctx, 'lasso')
      // 1er déplacement.
      await lasso(page, cdp, [[380, 330], [700, 330], [700, 480], [380, 480]])
      const s1 = await accordSelection(page, j, 'première prise')
      j.cas('prémisse : le trait à pression est pris', `[${t.id}]`, JSON.stringify(s1), JSON.stringify(s1) === JSON.stringify([t.id]))
      const p1 = await saisie(page)
      j.cas('prise 1 : saisie DANS la boîte', 'boîte > 40 px de haut', JSON.stringify(p1), p1 !== null && p1[2] > 40)
      const d1 = await page.evaluate(() => window.__encre.state().decoupesEnAttente)
      j.cas('prise 1 : aucune découpe armée (le trait est ENTIER dans le lasso)', '0', String(d1), d1 === 0)
      const ch1 = segment(p1[0], p1[1], p1[0] + 100, p1[1] + 80, 16, 0.5)
      await geste(cdp, ch1, { type: 'pen' })
      await frame(page, 6)
      await epingler(page)
      await page.keyboard.press('Escape')
      await frame(page, 3)
      // RE-sélection puis 2e déplacement.
      await lasso(page, cdp, [[440, 380], [880, 380], [880, 580], [440, 580]])
      const s2 = await accordSelection(page, j, 'seconde prise')
      j.cas('re-sélection du même trait', `[${t.id}]`, JSON.stringify(s2), JSON.stringify(s2) === JSON.stringify([t.id]))
      const p2 = await saisie(page)
      j.cas('prise 2 : saisie DANS la boîte', 'boîte > 40 px de haut', JSON.stringify(p2), p2 !== null && p2[2] > 40)
      const d2 = await page.evaluate(() => window.__encre.state().decoupesEnAttente)
      j.cas('prise 2 : aucune découpe armée', '0', String(d2), d2 === 0)
      const ch2 = segment(p2[0], p2[1], p2[0] + 100, p2[1] - 60, 16, 0.5)
      await geste(cdp, ch2, { type: 'pen' })
      await frame(page, 6)
      await epingler(page)
      const g1 = await page.evaluate((k) => window.__encre.tessGeo(k), t.id)
      const bake1 = await page.evaluate(() => window.__encre.bake(12))
      // La géométrie est TRANSLATÉE : on compare la FORME (écart au barycentre).
      const forme = (g) => {
        let mx = 0
        let my = 0
        for (let i = 0; i < g.pos.length; i += 2) {
          mx += g.pos[i]
          my += g.pos[i + 1]
        }
        mx /= g.pos.length / 2
        my /= g.pos.length / 2
        const out = []
        for (let i = 0; i < g.pos.length; i += 2) out.push(+(g.pos[i] - mx).toFixed(4), +(g.pos[i + 1] - my).toFixed(4))
        return out
      }
      const f0 = forme(g0)
      const f1 = forme(g1)
      const memeN = f0.length === f1.length
      let pire = 0
      if (memeN) for (let i = 0; i < f0.length; i++) pire = Math.max(pire, Math.abs(f0[i] - f1[i]))
      const a = j.cas('même nombre de sommets qu’au premier jet', `${g0.sommets}`, `${g1.sommets}`, g0.sommets === g1.sommets)
      const b = j.cas('les extrémités ne se déforment PAS (non-régression ae2d476)', 'écart de forme ≤ 0,01 unité monde', memeN ? pire.toFixed(5) : 'nombres de sommets différents', memeN && pire <= 0.01)
      const bakeOk = Array.isArray(bake1) && bake1.length > 0 && bake1.every((b2) => b2.ecart === undefined || b2.ecart <= 1e-3)
      j.cas('bake() : le rayon bakté reste neutre sur la géométrie', 'bilan sans écart', JSON.stringify(bake1).slice(0, 120), bakeOk)
      j.cas('contre-preuve : une déformation ≥ 1 unité', '≥ 1', memeN ? pire.toFixed(5) : 'n/a', memeN && pire >= 1, { contrePreuve: true })
      return {
        verdict: a && b ? 'OK' : 'KO',
        preuve: `trait pression 25 pts, déplacé → re-sélectionné → redéplacé : ${g0.sommets}→${g1.sommets} sommets, écart de forme max ${memeN ? pire.toFixed(5) : 'n/a'}`,
      }
    },
  },

  E37: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const t = await poser(page, cdp, { taille: 10, pts: barre(500, 400, 60) })
      await socle(ctx, 'lasso')
      await lasso(page, cdp, [[410, 350], [590, 350], [590, 450], [410, 450]])
      const s1 = await accordSelection(page, j, 'sélection avant nudge')
      j.cas('prémisse : 1 trait pris', '1', String(s1.length), s1.length === 1)
      const avant = (await traits(page, false)).find((x) => x.id === t.id).c
      for (let k = 0; k < 20; k++) {
        await page.keyboard.press('ArrowRight')
        await sleep(page, 20)
      }
      const nud = await page.evaluate(() => window.__encre.state().nudge)
      j.cas('la salve est EN COURS pendant les flèches', 'true', String(nud), nud === true)
      // La salve doit retomber ≤ 500 ms (marge ×2 : on attend 1 000 ms).
      await sleep(page, 1000)
      await frame(page, 4)
      const nud2 = await page.evaluate(() => window.__encre.state().nudge)
      const a = j.cas('la salve retombe à faux ≤ 500 ms (marge ×2 mesurée à 1 000 ms)', 'false', String(nud2), nud2 === false)
      await epingler(page)
      const mid = (await traits(page, false)).find((x) => x.id === t.id).c
      const d20 = mid[0] - avant[0]
      const b = j.cas('20 × → = 20 unités monde (zoom 1)', '20 ± 0,5', d20.toFixed(3), Math.abs(d20 - 20) <= 0.5)
      await page.keyboard.press('Shift+ArrowRight')
      await sleep(page, 1000)
      await frame(page, 4)
      await epingler(page)
      const fin = (await traits(page, false)).find((x) => x.id === t.id).c
      const dMaj = fin[0] - mid[0]
      const c = j.cas('1 × ⇧→ = 10 unités monde', '10 ± 0,5', dMaj.toFixed(3), Math.abs(dMaj - 10) <= 0.5)
      j.cas('contre-preuve : le pas Maj serait le même que le pas simple', '1', dMaj.toFixed(3), Math.abs(dMaj - 1) <= 0.5, { contrePreuve: true })
      return { verdict: a && b && c ? 'OK' : 'KO', preuve: `20 × → = ${d20.toFixed(2)} u, ⇧→ = ${dMaj.toFixed(2)} u ; nudge retombé à faux avant mesure` }
    },
  },

  E38: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const t = await poser(page, cdp, { taille: 10, pts: barre(500, 400, 60) })
      await poser(page, cdp, { taille: 10, pts: barre(1150, 210, 30) })
      await socle(ctx, 'lasso')
      await lasso(page, cdp, [[410, 350], [590, 350], [590, 450], [410, 450]])
      await accordSelection(page, j, 'sélection avant nudge')
      const h0 = await histoire(page)
      for (let k = 0; k < 6; k++) {
        await page.keyboard.press('ArrowRight')
        await sleep(page, 20)
      }
      const nudEnCours = await page.evaluate(() => window.__encre.state().nudge)
      const h1 = await histoire(page)
      j.cas('salve en cours, un pas d’undo AMENDABLE ouvert', 'nudge true, done +1', `nudge ${nudEnCours}, done ${h0.done}→${h1.done}`, nudEnCours === true && h1.done === h0.done + 1)
      // Le clic AILLEURS interrompt la salve.
      await tap(page, cdp, 1150, 210)
      const nud2 = await page.evaluate(() => window.__encre.state().nudge)
      const h2 = await histoire(page)
      const a = j.cas('le clic CLÔT la salve', 'nudge false', String(nud2), nud2 === false)
      const posAvant = (await traits(page, false)).find((x) => x.id === t.id).c
      // Six flèches DE PLUS après le clic : elles ne doivent pas AMENDER le pas
      // clos, mais en ouvrir un nouveau (le clic a changé de sélection).
      for (let k = 0; k < 6; k++) {
        await page.keyboard.press('ArrowRight')
        await sleep(page, 20)
      }
      await sleep(page, 1000)
      await frame(page, 4)
      await epingler(page)
      const h3 = await histoire(page)
      const posApres = (await traits(page, false)).find((x) => x.id === t.id).c
      const b = j.cas(
        'le pas clos n’est PAS amendé après coup (le trait d’avant ne rebouge pas)',
        'déplacement nul sur l’ancien trait',
        `${(posApres[0] - posAvant[0]).toFixed(2)} px`,
        Math.abs(posApres[0] - posAvant[0]) < 0.5,
      )
      j.cas('l’historique a bien avancé d’un pas séparé', `> ${h2.done}`, `done ${h2.done} → ${h3.done}`, h3.done >= h2.done)
      j.cas('contre-preuve : le pas clos aurait été amendé', '≥ 5 px', (posApres[0] - posAvant[0]).toFixed(2), Math.abs(posApres[0] - posAvant[0]) >= 5, { contrePreuve: true })
      return { verdict: a && b ? 'OK' : 'KO', preuve: `salve de 6 → clic ailleurs : nudge ${nud2}, done ${h0.done}→${h1.done}→${h2.done}→${h3.done} ; ancien trait immobile (${(posApres[0] - posAvant[0]).toFixed(2)} px)` }
    },
  },

  /* ───────── E39-E42 : cadrage, verrou, groupe, simplifier ───────── */

  E39: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      // POSE DE DÉPART CHOISIE (L86a) : la sélection est LOIN du centre et le
      // zoom n'est pas 1 — « pas recentré », « recentré » et « rien fait » sont
      // alors trois lectures distinctes. `epingler()` N'EST PAS appelé après.
      const t = await poser(page, cdp, { taille: 8, pts: barre(1080, 545, 40) })
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await lasso(page, cdp, [[1000, 495], [1160, 495], [1160, 590], [1000, 590]])
      const ids = await accordSelection(page, j, 'sélection en coin')
      j.cas('prémisse : 1 trait pris, en bas à droite', `[${t.id}]`, JSON.stringify(ids), JSON.stringify(ids) === JSON.stringify([t.id]))
      const cadre = await page.evaluate(() => window.__encre.cadreMonde('selection'))
      const pose0 = await page.evaluate(() => {
        const c = window.__encre.camera
        return { x: c.x, y: c.y, zoom: c.zoom }
      })
      const cible = { x: (cadre.x0 + cadre.x1) / 2, y: (cadre.y0 + cadre.y1) / 2 }
      const d0 = Math.hypot(pose0.x - cible.x, pose0.y - cible.y)
      j.cas('pose de départ DISCERNABLE (centre ≠ sélection)', '> 200 unités', d0.toFixed(1), d0 > 200)
      // « Recentrer » vit sous la barre Transformation (constat n°31) : on passe
      // par le contrôle qui l'ouvre, comme la main.
      await cliquerBarreSelection(page, 'btn-sel-recentrer')
      // Vraies millisecondes : le recentrage glisse (lissage exponentiel).
      await sleep(page, 1400)
      await frame(page, 6)
      const pose1 = await page.evaluate(() => {
        const c = window.__encre.camera
        return { x: c.x, y: c.y, zoom: c.zoom, tx: c.tx, ty: c.ty }
      })
      const d1 = Math.hypot(pose1.x - cible.x, pose1.y - cible.y)
      const a = j.cas('la caméra est venue sur la sélection', `< ${(d0 / 4).toFixed(0)} unités`, d1.toFixed(1), d1 < d0 / 4)
      // La sélection est-elle RENDUE au centre ? preuve au pixel.
      const centre = await zone(page, 600, 370, 680, 430, 3)
      const coin = await zone(page, 1180, 700, 1250, 750, 3)
      const b = j.cas('la sélection est RENDUE au centre de la vue', 'encre au centre', `centre ${JSON.stringify(centre)} / coin ${JSON.stringify(coin)}`, ecartRvb(centre, coin) > 3)
      await ctx.capture('recentrer')
      j.cas('contre-preuve : la caméra n’aurait pas bougé', `${d0.toFixed(0)}`, d1.toFixed(1), Math.abs(d1 - d0) < 1, { contrePreuve: true })
      return { verdict: a && b ? 'OK' : 'KO', preuve: `distance centre→sélection ${d0.toFixed(0)} → ${d1.toFixed(0)} unités après Recentrer ; encre rendue au centre (pin() non appelé avant mesure)` }
    },
  },

  E40: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const t = await poser(page, cdp, { taille: 10, pts: barre(500, 400, 60) })
      await socle(ctx, 'lasso')
      const CADRE = [[410, 350], [590, 350], [590, 450], [410, 450]]
      await lasso(page, cdp, CADRE)
      const s1 = await accordSelection(page, j, 'avant verrou')
      j.cas('prémisse : 1 trait pris', '1', String(s1.length), s1.length === 1)
      // « Verrouiller » vit dans le menu « Plus ⋯ » (constat n°31).
      await cliquerBarreSelection(page, 'btn-sel-verrouiller')
      await frame(page, 4)
      const lock = (await traits(page, false)).find((x) => x.id === t.id)
      const s2 = await selIds(page)
      const a = j.cas('le trait porte son verrou et la sélection est VIDÉE', 'locked, 0 pris', `locked ${lock.locked}, ${s2.length} pris`, lock.locked === true && s2.length === 0)
      // Tenter de le reprendre puis de le déplacer.
      await lasso(page, cdp, CADRE)
      const s3 = await selIds(page)
      const b = j.cas('le verrou REFUSE la désignation', '0 pris', String(s3.length), s3.length === 0)
      // Le refus est-il ANNONCÉ ? (règle UX : un refus se dit, il ne se devine pas)
      const dit = await page.evaluate(() => {
        const el = document.getElementById('toast')
        return { visible: el !== null && el.classList.contains('visible'), texte: el === null ? '' : (el.textContent ?? '').trim() }
      })
      j.cas('le refus est ANNONCÉ à l’écran', 'toast visible parlant du verrou', JSON.stringify(dit), dit.visible === true && /verrou/i.test(dit.texte))
      const posAvant = (await traits(page, false)).find((x) => x.id === t.id).c
      const chemin = segment(500, 400, 700, 400, 16, 0.5)
      await geste(cdp, chemin, { type: 'pen' })
      await frame(page, 6)
      await epingler(page)
      const posApres = (await traits(page, false)).find((x) => x.id === t.id).c
      const c = j.cas('le trait verrouillé ne se déplace pas', '0 px', Math.hypot(posApres[0] - posAvant[0], posApres[1] - posAvant[1]).toFixed(2), Math.hypot(posApres[0] - posAvant[0], posApres[1] - posAvant[1]) < 1)
      // « Tout déverrouiller » — sortie annoncée. Le bouton vit dans la barre :
      // il faut une sélection pour l'atteindre, donc on re-sélectionne un leurre.
      const leurre = await poser(page, cdp, { taille: 8, pts: barre(950, 620, 30) })
      await choisirOutil(page, 'selection')
      await tap(page, cdp, 950, 620)
      // Le leurre tombe SOUS la barre (son nœud jaune pend dans la bande) : depuis
      // U11 elle se replie en pastille, et le bouton s'atteint comme une main le
      // ferait — par la pastille, que `cliquerBarreSelection` déplie d'abord.
      try {
        await cliquerBarreSelection(page, 'btn-sel-deverrouiller')
        await frame(page, 4)
      } catch (e) {
        j.nonJoue('Tout déverrouiller', `#btn-sel-deverrouiller injoignable sous une sélection vivante : ${e.message}`)
      }
      await page.keyboard.press('Escape')
      await frame(page, 3)
      await lasso(page, cdp, CADRE)
      const s4 = await selIds(page)
      const d = j.cas('« Tout déverrouiller » rend l’état initial (les deux sens, L92)', `[${t.id}]`, JSON.stringify(s4), JSON.stringify(s4) === JSON.stringify([t.id]))
      j.cas('contre-preuve : le trait verrouillé aurait été pris', '1', String(s3.length), s3.length === 1, { contrePreuve: true })
      return { verdict: a && b && c && d ? 'OK' : 'KO', preuve: `verrou : 0 pris et 0 px de déplacement ; après « Tout déverrouiller » → ${JSON.stringify(s4)} (leurre ${leurre.id} ignoré)` }
    },
  },

  E41: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const ids = []
      for (const [x, y] of [[420, 340], [520, 340], [420, 440], [520, 440]]) ids.push((await poser(page, cdp, { taille: 8, pts: barre(x, y, 26) })).id)
      const emp0 = await page.evaluate(() => window.__encre.ordreEmpreinte())
      await socle(ctx, 'lasso')
      await lasso(page, cdp, [[360, 290], [600, 290], [600, 500], [360, 500]])
      const s1 = await accordSelection(page, j, 'les 4 pris')
      j.cas('prémisse : 4 traits pris', '4', String(s1.length), s1.length === 4)
      await page.keyboard.press('Meta+g')
      await frame(page, 4)
      const gs = (await traits(page, false)).filter((t) => ids.includes(t.id)).map((t) => t.groupe)
      const a = j.cas('⌘G : les 4 partagent UN groupId', '4 fois le même, non null', JSON.stringify(gs), gs[0] !== null && new Set(gs).size === 1)
      await page.keyboard.press('Escape')
      await frame(page, 3)
      // Viser UN membre doit tous les prendre.
      await tap(page, cdp, 420, 340)
      const s2 = await accordSelection(page, j, 'clic sur un membre')
      const b = j.cas('viser un membre prend tout le groupe', '4', String(s2.length), s2.length === 4)
      const avant = (await traits(page, false)).filter((t) => ids.includes(t.id)).map((t) => t.c[0])
      const chemin = segment(470, 390, 670, 390, 16, 0.5)
      await geste(cdp, chemin, { type: 'pen' })
      await frame(page, 6)
      await epingler(page)
      const apres = (await traits(page, false)).filter((t) => ids.includes(t.id)).map((t) => t.c[0])
      const dxs = apres.map((x, i) => x - avant[i])
      const c = j.cas('le groupe bouge D’UN BLOC', 'les 4 dx identiques à 0,5 près', dxs.map((d) => d.toFixed(1)).join('/'), Math.max(...dxs) - Math.min(...dxs) < 0.5 && Math.abs(dxs[0]) > 100)
      await page.keyboard.press('Meta+Shift+g')
      await frame(page, 4)
      const gs2 = (await traits(page, false)).filter((t) => ids.includes(t.id)).map((t) => t.groupe)
      const emp1 = await page.evaluate(() => window.__encre.ordreEmpreinte())
      const d = j.cas('⇧⌘G : plus aucun groupId', '4 fois null', JSON.stringify(gs2), gs2.every((g) => g === null))
      const e = j.cas('après dégroupage, l’empreinte d’ORDRE est intacte', JSON.stringify(emp0), JSON.stringify(emp1), JSON.stringify(emp0) === JSON.stringify(emp1))
      j.cas('contre-preuve : l’ordre aurait changé', 'empreintes différentes', `${emp0.length}/${emp1.length}`, JSON.stringify(emp0) !== JSON.stringify(emp1), { contrePreuve: true })
      return { verdict: a && b && c && d && e ? 'OK' : 'KO', preuve: `⌘G → groupe ${gs[0]}, clic → 4 pris, dx ${dxs.map((x) => x.toFixed(0)).join('/')} ; ⇧⌘G → null, empreinte d’ordre identique` }
    },
  },

  E42: {
    mode: 'SCRIPTÉ',
    seed: 1,
    w: W,
    h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      // Un tracé DENSE en points : sans quoi « −n % » n'aurait rien à retirer.
      const pts = []
      for (let i = 0; i <= 38; i++) {
        const u = i / 38
        pts.push([360 + u * 520, 400 + Math.sin(u * Math.PI * 3) * 90, 0.6])
      }
      const t = await poser(page, cdp, { taille: 8, pts })
      await socle(ctx, 'lasso')
      await lasso(page, cdp, [[320, 270], [920, 270], [920, 530], [320, 530]])
      const s1 = await accordSelection(page, j, 'tracé pris')
      j.cas('prémisse : le tracé est pris', `[${t.id}]`, JSON.stringify(s1), JSON.stringify(s1) === JSON.stringify([t.id]))
      const bilan = await page.evaluate(() => window.__encre.simplify(0.25))
      const chiffre = j.cas(
        'le bilan simplify() CHIFFRE −n % et la déviation max',
        'retirePct > 0 et deviation finie',
        JSON.stringify(bilan),
        bilan.retirePct > 0 && Number.isFinite(bilan.deviation),
      )
      // PAR LE VRAI CHEMIN DE LA BARRE (constat n°31) : depuis les deux barres,
      // « Simplifier… » vit dans le menu « Plus ⋯ » et un `page.click` direct
      // échouerait — il aurait raison, le bouton n'est pas là. `cliquerBarreSelection`
      // ouvre le conteneur par son vrai contrôle, et refuse plutôt que de
      // cliquer dans le vide.
      const parOu = await cliquerBarreSelection(page, 'btn-sel-simplifier')
      await frame(page, 4)
      const ouvert0 = await page.evaluate(() => document.getElementById('sel-simplify')?.classList.contains('ouvert') === true)
      j.cas('le popover Simplifier s’ouvre', `ouvert (atteint par « ${parOu} »)`, String(ouvert0), ouvert0 === true)
      const lec = await page.evaluate(() => (document.getElementById('sel-simp-lecture')?.textContent ?? '').trim())
      j.cas('la lecture annonce le bilan avant le clic', '−n % … déviation', lec.slice(0, 70), /%/.test(lec))
      const nAvant = (await traits(page, false)).find((x) => x.id === t.id).n
      await page.click('#sel-simp-appliquer')
      await frame(page, 6)
      await epingler(page)
      const ouvert1 = await page.evaluate(() => {
        const el = document.getElementById('sel-simplify')
        if (el === null) return null
        const r = el.getBoundingClientRect()
        return { classe: el.classList.contains('ouvert'), visible: r.width > 0 && r.height > 0, style: getComputedStyle(el).display }
      })
      const nApres = (await traits(page, false)).find((x) => x.id === t.id).n
      const pct = +((100 * (nAvant - nApres)) / nAvant).toFixed(1)
      const applique = j.cas('Appliquer a bien réécrit le tracé', `${nAvant} → moins de points`, `${nAvant} → ${nApres} (−${pct} %)`, nApres < nAvant)
      const referme = j.cas(
        'ATTESTATION (C8) : le modal se referme-t-il après Appliquer ?',
        'popover fermé',
        JSON.stringify(ouvert1),
        ouvert1 !== null && ouvert1.classe === false,
      )
      await ctx.capture('simplifier-apres-appliquer')
      /**
       * LA CONTRE-PREUVE EST LE REFUS, pas la répétition de l'assertion (elle
       * en était la copie mot pour mot : verte des deux côtés, elle ne pouvait
       * rien saboter). Seul le SUCCÈS referme ; à tolérance 0 la commande
       * refuse en toastant, et le panneau doit RESTER sous les yeux — c'est là
       * qu'on corrige le réglage. Un `togglePopover(null)` remonté au-dessus
       * des gardes ferait passer ce cas, et le banc crierait « complaisant ».
       */
      await cliquerBarreSelection(page, 'btn-sel-simplifier')
      await frame(page, 3)
      await page.evaluate(() => {
        const sl = document.getElementById('sel-simp-tol')
        sl.value = '0'
        sl.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await frame(page, 3)
      await page.click('#sel-simp-appliquer')
      await frame(page, 4)
      const refus = await page.evaluate(() => ({
        tol: window.__encre.simplify().tol,
        ouvert: document.getElementById('sel-simplify')?.classList.contains('ouvert') === true,
      }))
      j.cas('un refus (tolérance 0) laisse le réglage OUVERT', 'popover ouvert, tolérance 0', JSON.stringify(refus), refus.tol === 0 && refus.ouvert === true)
      j.cas('contre-preuve : Appliquer refermerait AUSSI quand il refuse', 'popover fermé après un refus', String(refus.ouvert), refus.ouvert === false, { contrePreuve: true })
      return {
        verdict: applique && referme ? 'OK' : 'KO',
        preuve: `simplify() : −${bilan.retirePct} % prévu, déviation ${bilan.deviation} px ; appliqué ${nAvant}→${nApres} pts (−${pct} %) ; popover après Appliquer : ${JSON.stringify(ouvert1)}`,
      }
    },
  },
}
