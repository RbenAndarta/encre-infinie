/**
 * BANC DE CLASSE — TOUS LES OVERLAYS D'OUTIL SOUS LA GARDE DU TRACÉ, DE ×1 À
 * ×10³⁰⁸ (constat A53 de l'atelier, leçon n°179 : « au 3ᵉ trou de la classe, un
 * banc qui balaie tous les overlays actifs »).
 *
 * LA CLASSE : un tracé d'outil dont la géométrie CROÎT AVEC LE ZOOM. Trois trous
 * déjà : la frontière du lasso (A52, 13 millions d'instructions et la page qui
 * tombe), l'ardoise du masque d'effet (A53 : des disques de rayon `r × zoom`,
 * +368 Mo et 1,5 s par frame à ×10⁶, une boucle sans fin au zoom infini), le
 * cadre de sélection (5,5·10¹¹ px à ×10²⁰, un bord qui s'effondre en f32). Le
 * banc ne teste pas UN overlay : il met TOUS ceux qu'on peut allumer ensemble à
 * l'écran, balaie le zoom de ×1 jusqu'au mur du f64 (~10³⁰⁸) et retour, et
 * borne CHAQUE Graphics.
 *
 * ═══════════════ CE QU'IL MESURE, ET POURQUOI CE PROTOCOLE-LÀ ═══════════════
 *
 * L'ÉCHELLE D'ABORD : le plafond de zoom se dérive de l'encre (`RATIO_MAX` × le
 * drawZoom le plus fin), donc ×10³⁰⁸ n'est joignable que sur un document qui a
 * de l'encre jusque-là. Le banc la pose comme une main : un petit trait à ×1,
 * un zoom ×10¹⁰, un petit trait, et ainsi de suite jusqu'à ×10³⁰⁰ — puis il
 * revient à ×1. Ces « échelons » sont loin de la scène (hors de vue, sous le
 * pixel à ×1).
 *
 * TROIS SCÈNES, chacune dans sa page et sur sa propre échelle (un posé en mode
 * texte ne sélectionne rien, et un défaut ne doit pas en cacher un autre — sur
 * HEAD, l'ardoise arrête tout à ×10⁷ et la grille de guides FIGE la page) :
 *  A. une SÉLECTION au lasso (frontière, chemin ouvert, cadre, poignées, halo du
 *     Feather) + une GRILLE de guides, panneau ouvert (ses nœuds) ;
 *  B. une BOÎTE DE TEXTE en composition + un guide de SYMÉTRIE ;
 *  C. un MASQUE D'EFFET peint (flou + « Peindre le masque »).
 * Chaque scène est balayée deux fois : ancre au CENTRE, puis ancre sur un BORD
 * (la frontière du lasso, le coin de la boîte, le bord du masque — ce qui
 * traverse l'écran à chaque pas) avec le canevas TOURNÉ de 30°. ×10 par pas
 * jusqu'à ×10¹², ×10⁸ ensuite, jusqu'au mur et retour.
 *
 * À CHAQUE PAS, pour CHAQUE Graphics d'outil (les six du `stage` — guides,
 * texte, sélection, lasso, lame, gomme — et l'ardoise du masque) : nombre
 * d'instructions de chemin ≤ `INSTR_MAX`, plus grande coordonnée (rayon de
 * disque compris : c'est lui qui explosait) ≤ `BORNE_PX`, aucune non finie ;
 * la page vit ; le tas JS (CDP) ne dérive pas de plus de `TAS_MAX_MO`. Au
 * retour : la scène est intacte (sélection, composition).
 *
 * ET TROIS PREUVES FONCTIONNELLES, parce qu'une garde qui cache tout serait
 * verte aussi :
 *  - le MASQUE AU PIXEL : la texture de couverture lue à la GPU, comparée à la
 *    couverture ATTENDUE du document (distance aux traits du masque, `fxMasque`,
 *    projetés), à ×1, ×40, ×10³ et ×10⁶ (le disque devient son arc visible) ;
 *  - le TEXTE À ×10²⁰ : la boîte s'ouvre sous le posé — et au centre de la vue
 *    par la voie de secours « Ajouter » —, suit l'encre au pan, et « Terminé »
 *    pose les traits dans le nœud de la caméra, là où la boîte les montrait ;
 *  - (d) ×1 IDENTIQUE AU BIT (`ENCRE_TEMOIN=<url>`) : les deux scènes, leurs
 *    tracés et l'image, témoin contre ce build.
 *
 * Contre-preuves : la sonde doit VOIR un Graphics planté hors garde (un disque à
 * 2·10⁹ px) ; l'oracle du masque doit tomber sur un masque attendu décalé de
 * 6 px ; l'empreinte (d) doit changer avec le Feather.
 *
 * ⚠️ GARDE DU BANC : un balayage s'ARRÊTE dès que le tas dépasse `TAS_ARRET_MO`
 * ou qu'un Graphics dépasse `INSTR_ARRET` — le cas est KO et le navigateur
 * fermé, sans aller au plantage (l'Air 8 Go est le plancher).
 *
 * ⚠️ SANS `?seed=` : IndexedDB VIERGE et ÉPHÉMÈRE du contexte Playwright, sur
 * un port qui n'est pas celui de Reda.
 *
 *   ENCRE_URL=http://localhost:5342 ENCRE_TEMOIN=http://localhost:5341 npm run banc:overlays-zoom
 *   ENCRE_URL=http://localhost:5342 BANC_QUERY='?legacy=1' npm run banc:overlays-zoom
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, etat, obstacle, reglerTaille } from './pilote.mjs'
import { appuyerGuides, appuyerTexte } from './barre-pilote.mjs'

const W = 1280
const H = 800
const QUERY = process.env.BANC_QUERY ?? ''
const TEMOIN = process.env.ENCRE_TEMOIN ?? null
/** `BANC_PARTIES=C,masque` ne joue que ces parties (scènes A, B, C ; preuves
 * `masque`, `texte`, `bit`) — pour rejouer un sabotage sans les huit minutes
 * du banc entier. Absent : tout. */
const PARTIES = process.env.BANC_PARTIES ? process.env.BANC_PARTIES.split(',') : null
const joue = (partie) => PARTIES === null || PARTIES.includes(partie)
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'

/** `TRACE_BORNE_PX` de `src/trace.ts` — aucune coordonnée (ni aucun rayon) d'un
 * Graphics d'outil ne la dépasse. */
const BORNE_PX = 1e6
/** Instructions de chemin tolérées PAR Graphics : ce qui se voit à l'écran,
 * jamais ce que le zoom a grossi (une grille pleine vue en compte des
 * centaines, un contour de texte quelques centaines). */
const INSTR_MAX = 10000
const TAS_MAX_MO = 150
const TAS_ARRET_MO = 300
const INSTR_ARRET = 200000
/** Le trajet : ×10 par pas jusqu'à ×10¹² — c'est là qu'un tracé qui croît avec
 * le zoom est encore VISIBLE et lourd (l'ardoise de HEAD y passe de 0,3 à
 * 368 Mo) —, puis ×10⁸ par pas (sous 2³², une bascule d'étage au plus par pas)
 * jusqu'au mur, et le même chemin en sens inverse. */
const PAS_FIN = 10
const ZOOM_FIN = 1e12
const PAS = 1e8
const ZOOM_HAUT = 1e308
/** Délai d'une interaction avec la page, ms : au-delà, elle est FIGÉE (une
 * boucle qui ne s'arrête plus — la grille de guides de HEAD, mesurée). */
const DELAI_MS = 20000
/** L'ancre des échelons : loin de la scène, dans un coin libre. */
const COIN = [1150, 690]
/** Les noms des Graphics d'outil (`guidesOverlay, texteOverlay, selGfx,
 * lassoGfx, cutGfx, eraserGfx`, et depuis A117 `texteCorpsOverlay`,
 * `texteCurseurOverlay`) : depuis A81, lus PAR NOM dans `__encre.surcouches()`
 * (`CLES`) — le groupe porte aussi d'autres surcouches (le dégradé, G3a) ; sur un
 * arbre d'avant A81 (témoin), les derniers du `stage` — une image de référence
 * posée DESSUS s'y intercalerait : ces scènes n'en ont pas, et la prémisse le
 * vérifie (tous les Graphics trouvés). ⚠️ Un arbre d'avant A117 n'a pas les deux
 * Graphics du corps et du curseur : la prémisse y rougit, par construction. */
const NOMS = ['guides', 'texte', 'sélection', 'lasso', 'lame', 'gomme', 'texte-corps', 'texte-curseur']
/**
 * LEURS CLEFS dans `__encre.surcouches()` — les sondes lisent PAR NOM, plus jamais par
 * rang depuis la fin du groupe (garde de G3a, leçon n°66) : le Graphics du dégradé,
 * ajouté en dernier, avait fait glisser les six sondes d'un cran — celle du texte
 * lisait la sélection (écart infini), les cinq autres mesuraient leur voisin, vertes
 * et aveugles. Le rang ne sert plus qu'à un arbre d'AVANT A81 (sans `surcouches`).
 */
// A117 : le texte vit en TROIS Graphics — la boîte (`texte`), le corps des glyphes
// (`texteCorps`, transform = caméra dans la garde du tracé, écran rogné au-delà)
// et le curseur (`texteCurseur`) ; les trois sont sondés, rien n'échappe à la garde.
const CLES = ['guides', 'texte', 'selection', 'lasso', 'lame', 'gomme', 'texteCorps', 'texteCurseur']

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Une promesse, ou l'échec « page figée » après `DELAI_MS`. */
const avecDelai = (p, quoi) =>
  Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error(`PAGE FIGÉE (${quoi} sans réponse après ${DELAI_MS / 1000} s)`)), DELAI_MS))])
const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 4)
}
const zoomPar = async (page, f, [x, y], ms = 150) => {
  await page.evaluate(([ff, a, b]) => window.__encre.camera.zoomAtDirect(a, b, ff), [f, x, y])
  await dodo(page, ms)
}
const camEtat = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    return { zoom: E.camera.zoom, etage: E.etageCam().etage, node: E.camera.node }
  })
async function tasMo(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics')
  const m = metrics.find((x) => x.name === 'JSHeapUsedSize')
  return m ? m.value / 1e6 : NaN
}

/**
 * LA SONDE — ce que chaque Graphics d'outil contient, lu dans ses instructions
 * (pas dans l'état qui les a produites). Les six du `stage` et l'ardoise du
 * masque (`stack.masqueArdoise`, hors `stage` : elle rend dans une texture).
 * `maxAbs` porte TOUTES les données numériques des instructions — coordonnées,
 * rayons, tableaux d'un `poly`.
 */
const sonde = (page) =>
  page.evaluate(([noms, cles]) => {
    const E = window.__encre
    const mesurer = (g) => {
      const ins = g?.context?.instructions
      if (!Array.isArray(ins)) return null
      let instructions = 0
      let nonFinis = 0
      let maxAbs = 0
      const lire = (v) => {
        if (typeof v === 'number') {
          if (!Number.isFinite(v)) nonFinis++
          else if (Math.abs(v) > maxAbs) maxAbs = Math.abs(v)
        } else if (Array.isArray(v) || ArrayBuffer.isView(v)) for (const u of v) lire(u)
        else if (v !== null && typeof v === 'object' && Array.isArray(v.points)) lire(v.points)
      }
      for (const i of ins) {
        for (const p of i.data?.path?.instructions ?? []) {
          instructions++
          for (const d of p.data) {
            if (typeof d === 'number' || Array.isArray(d) || ArrayBuffer.isView(d)) lire(d)
          }
        }
      }
      return { instructions, nonFinis, maxAbs }
    }
    const S = typeof E.surcouches === 'function' ? E.surcouches() : null
    const ch = E.app.stage.children
    const out = {}
    let trouves = 0
    for (let k = 0; k < noms.length; k++) {
      // PAR NOM ; et un Graphics (`circle` + instructions), sinon « non trouvé ».
      const g = S !== null ? S[cles[k]] : ch[ch.length - noms.length + k]
      const m = typeof g?.circle === 'function' ? mesurer(g) : null
      if (m !== null) trouves++
      out[noms[k]] = m
    }
    out.ardoise = E.stack.masqueArdoise ? mesurer(E.stack.masqueArdoise.gfx) : null
    return { trouves, g: out }
  }, [NOMS, CLES])

/** Le pire d'un Graphics sur le balayage. */
function cumuler(pire, s) {
  for (const [nom, m] of Object.entries(s.g)) {
    if (m === null) continue
    const p = (pire[nom] ??= { instructions: 0, maxAbs: 0, nonFinis: 0 })
    if (m.instructions > p.instructions) p.instructions = m.instructions
    if (m.maxAbs > p.maxAbs) p.maxAbs = m.maxAbs
    p.nonFinis += m.nonFinis
  }
}

async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) return gene
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 250)
  return null
}

/**
 * L'ÉCHELLE D'ENCRE jusqu'à ×10³⁰⁰ (voir l'en-tête), puis le retour à ×1. Rend
 * le zoom le plus profond atteint.
 */
async function poserEchelons(page, cdp, n = 30) {
  await choisirOutil(page, 'technique')
  await reglerTaille(page, 3)
  const [ax, ay] = COIN
  let profond = 1
  for (let k = 0; k <= n; k++) {
    const g = await tracer(page, cdp, segment(ax - 30, ay - 14, ax - 22, ay - 14, 4, 0.5))
    if (g !== null) throw new Error(`échelon ${k} : ${g}`)
    if (k === n) break
    await zoomPar(page, 1e10, COIN, 250)
    profond = (await camEtat(page)).zoom
  }
  await page.evaluate(([a, b]) => window.__encre.camera.zoomAtDirect(a, b, 1 / window.__encre.camera.zoom), COIN)
  await dodo(page, 1500)
  return profond
}

/**
 * UN BALAYAGE : ×PAS par pas jusqu'à `ZOOM_HAUT`, puis retour au zoom de
 * départ, autour d'`ancre`. Rend le pire de chaque Graphics, ou l'arrêt.
 */
async function balayer(page, cdp, ancre) {
  let crash = false
  page.once('crash', () => (crash = true))
  const tas0 = await tasMo(cdp)
  const z0 = (await camEtat(page)).zoom
  const pire = {}
  let pireTas = tas0
  let etageMax = 0
  let zMax = z0
  let arret = null
  let pas = 0
  let trouvesMin = Infinity
  try {
    const aller = []
    let z = z0
    while (z * PAS_FIN <= ZOOM_FIN) {
      aller.push(PAS_FIN)
      z *= PAS_FIN
    }
    while (z * PAS <= ZOOM_HAUT) {
      aller.push(PAS)
      z *= PAS
    }
    // Le dernier pas jusqu'au mur lui-même.
    if (ZOOM_HAUT / z > 1) aller.push(ZOOM_HAUT / z)
    const trajet = [...aller, ...[...aller].reverse().map((f) => 1 / f)]
    for (const f of trajet) {
      pas++
      await avecDelai(zoomPar(page, f, ancre, 100), `le zoom ×${f.toExponential(0)}`)
      const s = await avecDelai(sonde(page), 'la sonde')
      const t = await tasMo(cdp)
      const c = await avecDelai(camEtat(page), 'la caméra')
      if (s.trouves < trouvesMin) trouvesMin = s.trouves
      if (c.etage > etageMax) etageMax = c.etage
      if (c.zoom > zMax) zMax = c.zoom
      if (t > pireTas) pireTas = t
      cumuler(pire, s)
      const lourd = Object.values(s.g).some((m) => m !== null && m.instructions > INSTR_ARRET)
      if (t - tas0 > TAS_ARRET_MO || lourd) {
        arret = `garde du banc au pas ${pas} (zoom ${c.zoom.toExponential(1)}) : tas +${(t - tas0).toFixed(0)} Mo${lourd ? ', un Graphics au-delà de ' + INSTR_ARRET + ' instructions' : ''}`
        break
      }
    }
    // Le retour exact au zoom de départ (les facteurs ×10⁸ ne se composent pas
    // au bit).
    if (arret === null) {
      await avecDelai(page.evaluate(([a, b, zz]) => window.__encre.camera.zoomAtDirect(a, b, zz / window.__encre.camera.zoom), [ancre[0], ancre[1], z0]), 'le retour')
      await avecDelai(dodo(page, 600), 'le retour')
    }
  } catch (e) {
    arret = `${crash ? 'PAGE TOMBÉE' : 'exception'} au pas ${pas} (${String(e?.message ?? e).slice(0, 90)})`
  }
  return { pire, tas0, pireTas, etageMax, zMax, arret, pas, trouvesMin, crash }
}

/** Les oracles d'un balayage. */
function juger(j, nom, b) {
  const cas = j.cas.bind(j)
  cas(`${nom} · la page vit tout le balayage (×1 → ${ZOOM_HAUT.toExponential(0)} → ×1)`, 'vivante, balayage complet', b.arret ?? `vivante · ${b.pas} pas · zoom max ${b.zMax.toExponential(2)} · étage max ${b.etageMax}`, b.arret === null && !b.crash)
  if (b.arret !== null) return false
  cas(`${nom} · prémisse — le balayage atteint le mur du f64 (≥ 10³⁰⁷, étage ≥ 31)`, '≥ 1e307 · étage ≥ 31', `${b.zMax.toExponential(2)} · étage ${b.etageMax}`, b.zMax >= 1e307 && b.etageMax >= 31)
  cas(`${nom} · prémisse — la sonde trouve les ${NOMS.length} Graphics d'outil à chaque pas`, String(NOMS.length), String(b.trouvesMin), b.trouvesMin === NOMS.length)
  for (const [g, p] of Object.entries(b.pire)) {
    cas(
      `${nom} · garde du tracé — ${g}`,
      `≤ ${INSTR_MAX} instr · |coord| ≤ ${BORNE_PX.toExponential(0)} · 0 non fini`,
      `pire : ${p.instructions} instr · |coord| ${p.maxAbs.toExponential(2)} · ${p.nonFinis} non fini(s)`,
      p.instructions <= INSTR_MAX && p.maxAbs <= BORNE_PX && p.nonFinis === 0,
    )
  }
  cas(`${nom} · le tas JS ne dérive pas`, `≤ +${TAS_MAX_MO} Mo`, `départ ${b.tas0.toFixed(0)} Mo · pire ${b.pireTas.toFixed(0)} Mo (+${(b.pireTas - b.tas0).toFixed(0)})`, b.pireTas - b.tas0 <= TAS_MAX_MO)
  return true
}

/* ───────────────────────── les pièces des scènes ───────────────────────── */

/** Quatre traits d'encre au centre (le sujet de la sélection et du masque). */
async function poserEncre(page, cdp, j, nom) {
  await choisirOutil(page, 'technique')
  await reglerTaille(page, 9)
  const avant = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
  for (const y of [360, 410, 460, 510]) {
    const g = await tracer(page, cdp, segment(520, y, 760, y, 24, 0.5))
    if (g !== null) throw new Error(`${nom} : encre masquée (${g})`)
  }
  const apres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
  j.cas(`${nom} · prémisse — quatre traits d'encre`, '4 neufs', String(apres - avant), apres - avant === 4)
}

/** Un FLOU sur le calque et son MASQUE PEINT, par le vrai pinceau de masque. */
async function poserMasque(page, cdp, j, nom) {
  await page.evaluate(() => {
    const E = window.__encre
    E.ajustOuvrir('blur')
    E.ajustRegler({ rayon: 6 })
    E.ajustSousMode('peindre')
  })
  await dodo(page, 200)
  for (const y of [380, 440]) {
    await geste(cdp, segment(540, y, 740, y, 30, 0.5), { type: 'pen' })
    await frame(page, 2)
  }
  await page.evaluate(() => window.__encre.ajustAppliquer())
  await dodo(page, 400)
  const m = await page.evaluate(() => ({ traits: window.__encre.fxMasque().length, fx: window.__encre.fxDoc().length }))
  j.cas(`${nom} · prémisse — un flou et son masque peint`, '1 calque à effet, 2 traits de masque', JSON.stringify(m), m.fx === 1 && m.traits === 2)
}

/** Lasso ouvert autour du 2ᵉ trait + halo du Feather : frontière, chemin,
 * cadre, poignées. */
const LASSO = contour([[500, 390], [780, 390], [780, 430], [500, 430], [500, 390]], 12)
async function poserSelection(page, cdp, j, nom) {
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  const g = await tracer(page, cdp, LASSO)
  await page.evaluate(() => window.__encre.signaletique({ feather: 12 }))
  await dodo(page, 300)
  const e = await etat(page)
  j.cas(`${nom} · prémisse — sélection au lasso, chemin ouvert, Feather`, 'sélection 1 · chemin ouvert', g ?? `sélection ${e.selection} · chemin ${e.chemin}`, g === null && e.selection === 1 && e.chemin !== null)
  return e
}

/* ───────────────────────── les preuves fonctionnelles ───────────────────────── */

/**
 * LA COUVERTURE DU MASQUE, relue à la GPU, contre celle du DOCUMENT.
 *
 * Rasterisée MAINTENANT par la fonction de l'ardoise elle-même, avec les
 * arguments de `layers.ts` (projection de la caméra, zoom composé, taille de la
 * vue) : le compositeur ne l'appelle que si la passe d'effet a produit quelque
 * chose, et un flou saturé au fond n'en produit plus — relire la dernière
 * texture mesurerait un autre zoom. L'attendu : distance du point d'écran aux
 * traits du masque projetés, contre le rayon projeté ; la bande de ±1,5 px au
 * bord est laissée hors mesure (antialias, flèche d'arc). `decale` décale
 * l'attendu VERTICALEMENT (contre-preuve : le bord du masque traverse la vue à
 * l'horizontale).
 */
const couverture = (page, decale) =>
  page.evaluate((dec) => {
    const E = window.__encre
    const c = E.camera
    const a = E.stack.masqueArdoise
    if (!a) return null
    const traits = E.fxMasque()
    const w = c.viewW
    const h = c.viewH
    a.couverture(E.app.renderer, traits, 1e9 + Math.random(), w, h, 1, (wx, wy) => [c.worldToScreenX(wx, wy), c.worldToScreenY(wx, wy)], c.zoom)
    const px = E.app.renderer.extract.pixels({ target: a.tex, resolution: 1 })
    const segs = traits.map((t) => {
      const p = []
      for (let i = 0; i < t.pts.length; i += 2) p.push([c.worldToScreenX(t.pts[i], t.pts[i + 1]), c.worldToScreenY(t.pts[i], t.pts[i + 1]) + dec])
      return { p, r: Math.max(0.75, t.r * c.zoom) }
    })
    const dist = (x, y, p) => {
      let best = Infinity
      for (let i = 0; i < p.length; i++) {
        const [ax, ay] = p[i]
        const [bx, by] = p[Math.min(i + 1, p.length - 1)]
        const dx = bx - ax
        const dy = by - ay
        const l2 = dx * dx + dy * dy
        let u = l2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0
        u = u < 0 ? 0 : u > 1 ? 1 : u
        const d = Math.hypot(x - (ax + u * dx), y - (ay + u * dy))
        if (d < best) best = d
      }
      return best
    }
    const out = { attendus: 0, faux: 0, dedans: 0, dehors: 0, exemples: [] }
    for (let gy = 0; gy < 20; gy++) {
      for (let gx = 0; gx < 32; gx++) {
        const x = (gx + 0.5) * (w / 32)
        const y = (gy + 0.5) * (h / 20)
        let marge = Infinity
        for (const sg of segs) {
          const m = dist(x, y, sg.p) - sg.r
          if (m < marge) marge = m
        }
        if (Math.abs(marge) < 1.5) continue
        const attendu = marge < 0
        const i = (Math.floor(y) * px.width + Math.floor(x)) * 4
        const vu = px.pixels[i] > 127
        out.attendus++
        if (attendu) out.dedans++
        else out.dehors++
        if (attendu !== vu) {
          out.faux++
          if (out.exemples.length < 3) out.exemples.push([Math.round(x), Math.round(y), attendu ? 'peint' : 'nu', px.pixels[i]])
        }
      }
    }
    return out
  }, decale)

/** La boîte de texte d'après la COMPOSITION (son nœud, ses unités), à l'écran. */
const boiteTexte = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const c = E.texte().composition
    if (c === null) return null
    const cam = E.camera
    const nd = c.nd ?? 0
    const pt = (x, y) => (cam.noeudVersEcran(x, y, nd) ? [cam.ecrX, cam.ecrY] : null)
    return { nd, hg: pt(c.bx, c.by), hd: pt(c.bx + c.bl, c.by) }
  })

/** Le tracé RÉEL de l'overlay de texte : distance de son sommet le plus proche
 * au point donné. */
const ecartAuTraceTexte = (page, pt) =>
  page.evaluate(([x, y]) => {
    const E = window.__encre
    // PAR NOM (cf. `CLES`) ; le rang ne vaut que pour un arbre d'avant A81.
    const g = typeof E.surcouches === 'function' ? E.surcouches().texte : E.app.stage.children[E.app.stage.children.length - 5]
    let best = Infinity
    for (const i of g.context.instructions) {
      for (const p of i.data?.path?.instructions ?? []) {
        if (p.action !== 'moveTo' && p.action !== 'lineTo') continue
        const d = Math.hypot(p.data[0] - x, p.data[1] - y)
        if (d < best) best = d
      }
    }
    return best
  }, pt)

/** Les traits nés depuis l'indice `n0` : leurs nœuds et leur emprise à l'écran,
 * chacun projeté depuis SON nœud. */
const tracesPoses = (page, n0) =>
  page.evaluate((debut) => {
    const E = window.__encre
    const c = E.camera
    const out = { n: 0, nds: new Set(), x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }
    for (const s of E.strokes.slice(debut)) {
      if (s.deleted) continue
      out.n++
      out.nds.add(s.nd ?? 0)
      for (const [x, y] of [[s.wx0, s.wy0], [s.wx1, s.wy1]]) {
        if (!c.noeudVersEcran(x, y, s.nd ?? 0)) continue
        out.x0 = Math.min(out.x0, c.ecrX)
        out.x1 = Math.max(out.x1, c.ecrX)
        out.y0 = Math.min(out.y0, c.ecrY)
        out.y1 = Math.max(out.y1, c.ecrY)
      }
    }
    return { ...out, nds: [...out.nds] }
  }, n0)

/** (d) — tout ce que les Graphics d'outil contiennent, et l'image du composite. */
const releveBit = (page) =>
  page.evaluate(([noms, cles]) => {
    const E = window.__encre
    const S = typeof E.surcouches === 'function' ? E.surcouches() : null
    const ch = E.app.stage.children
    const dump = (g) =>
      (g?.context?.instructions ?? []).map((i) => [
        i.action,
        (i.data?.path?.instructions ?? []).map((p) => [p.action, ...p.data.filter((d) => typeof d === 'number' || Array.isArray(d))]),
      ])
    const out = {}
    noms.forEach((n, k) => (out[n] = JSON.stringify(dump(S !== null ? S[cles[k]] : ch[ch.length - noms.length + k]))))
    out.ardoise = JSON.stringify(dump(E.stack.masqueArdoise?.gfx))
    const px = E.app.renderer.extract.pixels({ target: E.app.stage }).pixels
    let h = 2166136261
    for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 16777619) >>> 0
    out.image = h.toString(16)
    return out
  }, [NOMS, CLES])

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC — overlays d’outil sous la garde du tracé, ×1 → ×10³⁰⁸ (A53)', async (j) => {
  /* ══ Contre-preuve de la SONDE : elle voit un Graphics planté hors garde ══ */
  {
    const { page, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      const s = await page.evaluate(() => {
        const E = window.__encre
        // Un disque à 2·10⁹ px dans le Graphics de la LAME (vide au repos), pris PAR NOM.
        const g = typeof E.surcouches === 'function' ? E.surcouches().lame : E.app.stage.children[E.app.stage.children.length - 2]
        g.circle(2e9, 10, 5).fill(0xff0000)
        return null
      })
      void s
      const m = (await sonde(page)).g.lame
      j.cas('contre-preuve — la sonde voit un disque planté à 2·10⁹ px', 'doit tomber', m === null ? 'sonde absente' : `|coord| ${m.maxAbs.toExponential(2)}`, m !== null && m.maxAbs <= BORNE_PX, { contrePreuve: true })
    } finally {
      await fermer()
    }
  }

  /* ══ Les sondes lisent PAR NOM : une surcouche factice en FIN de groupe ne les fait pas glisser ══ */
  {
    const { page, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      const avant = await sonde(page)
      const noms = await page.evaluate((cles) => {
        const S = typeof window.__encre.surcouches === 'function' ? window.__encre.surcouches() : null
        return S === null ? null : cles.map((c) => (typeof S[c]?.circle === 'function' && Array.isArray(S[c]?.context?.instructions) ? 'Graphics' : String(S[c])))
      }, CLES)
      j.cas('prémisse — chaque nom attendu est trouvé dans `__encre.surcouches()`, et c’est un Graphics', CLES.map((c) => `${c}: Graphics`).join(' · '),
        noms === null ? '`surcouches` absent' : CLES.map((c, k) => `${c}: ${noms[k]}`).join(' · '), noms !== null && noms.every((n) => n === 'Graphics'))
      // Une surcouche FACTICE ajoutée en fin de groupe, un disque à 2·10⁹ px dedans.
      await page.evaluate(() => {
        const S = window.__encre.surcouches()
        const g = new S.lame.constructor()
        g.circle(2e9, 10, 5).fill(0xff0000)
        g.label = 'factice'
        S.groupe.addChild(g)
      })
      const apres = await sonde(page)
      const memes = NOMS.every((n) => JSON.stringify(apres.g[n]) === JSON.stringify(avant.g[n]))
      j.cas('une surcouche factice en FIN de groupe ne fait glisser aucune sonde (lecture par nom)', `${NOMS.length} sondes inchangées, aucune ne voit le disque factice`,
        NOMS.map((n) => `${n} ${apres.g[n]?.maxAbs?.toExponential(1) ?? '∅'}`).join(' · '), memes && apres.trouves === NOMS.length)
      // CONTRE-PREUVE : l'ancienne lecture par RANG depuis la fin glisse sur la factice.
      const parRang = await page.evaluate((n) => {
        const ch = window.__encre.surcouches().groupe.children
        const g = ch[ch.length - 1] // l'ancienne sonde « gomme » = le dernier du groupe
        let maxAbs = 0
        for (const i of g.context.instructions) for (const p of i.data?.path?.instructions ?? []) for (const d of p.data) if (typeof d === 'number') maxAbs = Math.max(maxAbs, Math.abs(d))
        return { maxAbs, n }
      }, NOMS.length)
      j.cas('contre-preuve — la lecture par RANG depuis la fin (l’ancienne sonde « gomme ») lit la factice', 'doit tomber', `|coord| ${parRang.maxAbs.toExponential(2)}`, parRang.maxAbs <= BORNE_PX, { contrePreuve: true })
    } finally {
      await fermer()
    }
  }

  /* ══ Les balayages : trois scènes, une page (et une échelle) chacune ══
   *
   * A. sélection au lasso (frontière, chemin ouvert, cadre, poignées, halo du
   *    Feather) + grille de guides, panneau ouvert (ses nœuds) ;
   * B. boîte de texte en composition + guide de symétrie ;
   * C. masque d'effet peint (l'ardoise).
   * Séparées, et chacune dans SA page, pour qu'un défaut n'en cache pas un
   * autre : sur HEAD l'ardoise arrête le balayage à ×10⁷ (+818 Mo, mesuré), et la
   * grille de guides FIGE la page. Chacune est balayée deux fois : ancre au
   * CENTRE, puis ancre sur un BORD avec le canevas TOURNÉ de 30°.
   */
  const SCENES = [
    {
      nom: 'A',
      bord: [780, 410],
      poser: async (page, cdp) => {
        const sel = await poserSelection(page, cdp, j, 'A')
        await page.evaluate(() => {
          const E = window.__encre
          E.guidesOps.mode('grille', { x: E.camera.x, y: E.camera.y })
        })
        await appuyerGuides(page)
        await dodo(page, 300)
        const gd = await page.evaluate(() => window.__encre.guides())
        j.cas('A · prémisse — grille de guides, panneau ouvert', 'mode grille, panneau ouvert', JSON.stringify({ mode: gd.etat.mode, panneau: gd.panneauOuvert, lignes: gd.lignes }), gd.etat.mode === 'grille' && gd.panneauOuvert === true && gd.lignes > 0)
        return async (page, nom) => {
          const e = await etat(page)
          j.cas(`${nom} · au retour, la sélection est intacte`, `sélection ${sel.selection} · chemin ${sel.chemin}`, `sélection ${e.selection} · chemin ${e.chemin}`, e.selection === sel.selection && e.chemin === sel.chemin)
        }
      },
    },
    {
      nom: 'B',
      bord: [560, 600],
      poser: async (page, cdp) => {
        await page.evaluate(() => {
          const E = window.__encre
          E.guidesOps.mode('symetrie', { x: E.camera.x, y: E.camera.y })
        })
        await page.evaluate(() => window.__encre.texteOps.pretes())
        await appuyerTexte(page)
        await dodo(page, 200)
        await geste(cdp, [[560, 600, 0.5]], { type: 'pen' })
        await dodo(page, 200)
        await page.evaluate(() => window.__encre.texteOps.taper('Encre'))
        await dodo(page, 300)
        const t0 = await page.evaluate(() => window.__encre.texte())
        j.cas('B · prémisse — une boîte de texte en composition', 'composition « Encre »', t0.composition === null ? 'aucune' : `« ${t0.composition.texte} »`, t0.composition !== null && t0.composition.texte === 'Encre')
        return async (page, nom) => {
          const t = await page.evaluate(() => window.__encre.texte())
          j.cas(`${nom} · au retour, la composition est intacte`, '« Encre »', t.composition === null ? 'aucune' : `« ${t.composition.texte} »`, t.composition !== null && t.composition.texte === 'Encre')
        }
      },
    },
    {
      nom: 'C',
      bord: null, // dérivé du masque posé (son bord haut)
      poser: async (page, cdp) => {
        await poserMasque(page, cdp, j, 'C')
        return async (page, nom) => {
          const m = await page.evaluate(() => window.__encre.fxMasque().length)
          j.cas(`${nom} · au retour, le masque est intact`, '2 traits', String(m), m === 2)
        }
      },
    },
  ]
  for (const sc of SCENES) {
    if (!joue(sc.nom)) continue
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await cdp.send('Performance.enable')
      const profond = await poserEchelons(page, cdp)
      const c0 = await camEtat(page)
      j.cas(`${sc.nom} · prémisse — échelons posés jusqu’à ×10³⁰⁰, retour à ×1`, 'profond ≥ 1e300, retour ×1 à la racine', `profond ${profond.toExponential(2)} · retour ${c0.zoom.toExponential(3)} étage ${c0.etage}`, profond >= 1e299 && Math.abs(c0.zoom - 1) < 1e-6 && c0.etage === 0)
      await poserEncre(page, cdp, j, sc.nom)
      const intacte = await sc.poser(page, cdp)
      const bord = sc.bord ?? (await page.evaluate(() => {
        const E = window.__encre
        const t = E.fxMasque()[0]
        const k = Math.floor(t.pts.length / 4) * 2
        const c = E.camera
        return [c.worldToScreenX(t.pts[k], t.pts[k + 1]), c.worldToScreenY(t.pts[k], t.pts[k + 1]) - t.r * c.zoom]
      }))
      for (const [nom, ancre, angle] of [
        [`${sc.nom} · ancre au centre`, [W / 2, H / 2], 0],
        [`${sc.nom} · ancre sur un bord, canevas tourné de 30°`, bord, Math.PI / 6],
      ]) {
        await page.evaluate((a) => window.__encre.camera.setAngle(a), angle)
        await dodo(page, 300)
        const b = await balayer(page, cdp, ancre)
        if (!juger(j, nom, b)) break
        await intacte(page, nom)
      }
      j.cas(`${sc.nom} · aucune erreur de page`, '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
    } catch (e) {
      j.cas(`${sc.nom} · déroulé`, 'sans exception', String(e?.message ?? e).slice(0, 160), false)
    } finally {
      await fermer()
    }
  }

  /* ══ Preuve 1 : LE MASQUE AU PIXEL — la couverture lue à la GPU contre le document ══ */
  if (joue('masque')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await poserEncre(page, cdp, j, 'masque')
      await poserMasque(page, cdp, j, 'masque')
      // L'ancre : le bord HAUT du premier trait de masque, au milieu — dérivée du
      // document (ses points et son rayon, projetés), jamais d'un pixel supposé.
      const ancre = await page.evaluate(() => {
        const E = window.__encre
        const t = E.fxMasque()[0]
        const k = Math.floor(t.pts.length / 4) * 2
        const c = E.camera
        return [c.worldToScreenX(t.pts[k], t.pts[k + 1]), c.worldToScreenY(t.pts[k], t.pts[k + 1]) - t.r * c.zoom]
      })
      let zCourant = 1
      for (const z of [1, 40, 1e3, 1e6]) {
        if (z !== zCourant) await zoomPar(page, z / zCourant, ancre, 300)
        zCourant = z
        const lu = await couverture(page, 0)
        j.cas(
          `masque ×${z} · la couverture à la GPU = celle du document`,
          '0 point faux (dedans ET dehors mesurés)',
          lu === null ? 'ardoise absente' : `${lu.faux} faux sur ${lu.attendus} (${lu.dedans} dedans, ${lu.dehors} dehors)${lu.exemples.length ? ' · ' + JSON.stringify(lu.exemples) : ''}`,
          lu !== null && lu.dedans > 0 && lu.dehors > 0 && lu.faux === 0,
        )
        if (z === 40) {
          // Contre-preuve : le même relevé contre un masque attendu décalé de
          // 60 px écran (plus de deux rangées de la grille de sondes) doit tomber.
          const cp = await couverture(page, 60)
          j.cas('masque · contre-preuve — contre un masque attendu décalé de 60 px', 'doit tomber', cp === null ? 'ardoise absente' : `${cp.faux} faux sur ${cp.attendus}`, cp !== null && cp.faux === 0, { contrePreuve: true })
        }
      }
      j.cas('masque · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
    } catch (e) {
      j.cas('masque · déroulé', 'sans exception', String(e?.message ?? e).slice(0, 160), false)
    } finally {
      await fermer()
    }
  }

  /* ══ Preuve 2 : LE TEXTE À ×10²⁰ — la boîte sous le posé, qui suit l'encre, et
   *    des traits posés dans le nœud de la caméra, là où elle les montrait ══ */
  if (joue('texte')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await poserEchelons(page, cdp, 3)
      // Vers un point À CÔTÉ du centre : le centre de la vue part vers x racine
      // ≈ 460, là où l'ulp de la racine vaut 5,7·10⁶ px à ×10²⁰ (le décor du
      // constat A42) — au centre exact, la racine tiendrait encore le pixel.
      await zoomPar(page, 1e20, [1100, 150], 800)
      const cam = await camEtat(page)
      j.cas('texte ×10²⁰ · prémisse — la caméra est à l’étage 2', 'étage 2', `étage ${cam.etage} · zoom ${cam.zoom.toExponential(2)}`, cam.etage === 2)
      await page.evaluate(() => window.__encre.texteOps.pretes())
      await appuyerTexte(page)
      await dodo(page, 200)
      const TAP = [820, 520]
      await geste(cdp, [[TAP[0], TAP[1], 0.5]], { type: 'pen' })
      await dodo(page, 200)
      await page.evaluate(() => window.__encre.texteOps.taper('AB'))
      await dodo(page, 300)
      const b0 = await boiteTexte(page)
      j.cas('texte ×10²⁰ · la boîte naît dans le nœud de la caméra, son bord gauche sous le posé', `nd = ${cam.node}, bord gauche à x = ${TAP[0]} (± 0,5 px)`, b0 === null ? 'aucune composition' : `nd ${b0.nd} · bord gauche ${b0.hg === null ? 'injoignable' : b0.hg[0].toFixed(3)}`, b0 !== null && b0.nd === cam.node && b0.hg !== null && Math.abs(b0.hg[0] - TAP[0]) <= 0.5)
      const d0 = b0?.hg ? await ecartAuTraceTexte(page, b0.hg) : Infinity
      j.cas('texte ×10²⁰ · l’overlay trace la boîte là où la composition la met', 'un sommet du tracé à ≤ 0,5 px du coin', `écart ${d0.toExponential(2)} px`, d0 <= 0.5)
      await page.evaluate(() => window.__encre.camera.panDirect(37, -23))
      await dodo(page, 300)
      const b1 = await boiteTexte(page)
      const d1 = b1?.hg ? await ecartAuTraceTexte(page, b1.hg) : Infinity
      const bouge = b0?.hg && b1?.hg ? Math.hypot(b1.hg[0] - b0.hg[0], b1.hg[1] - b0.hg[1]) : NaN
      j.cas('texte ×10²⁰ · après un pan de 44 px, la boîte suit et l’overlay aussi', 'coin déplacé de 43,6 px ± 0,5 · tracé à ≤ 0,5 px', `déplacé ${Number.isFinite(bouge) ? bouge.toFixed(3) : bouge} px · écart du tracé ${d1.toExponential(2)} px`, Math.abs(bouge - Math.hypot(37, 23)) <= 0.5 && d1 <= 0.5)
      // « Terminé » : les traits naissent dans le nœud de la boîte, DANS la boîte.
      const avant = await page.evaluate(() => window.__encre.strokes.length)
      await page.evaluate(() => window.__encre.texteOps.poser())
      await dodo(page, 400)
      const poses = await tracesPoses(page, avant)
      const dansBoite = b1?.hg && b1?.hd && poses.x0 >= b1.hg[0] - 2 && poses.x1 <= b1.hd[0] + 2 && poses.x1 - poses.x0 > 5
      j.cas(
        'texte ×10²⁰ · « Terminé » pose les traits dans le nœud de la boîte, là où elle les montrait',
        `traits à nd ${b1?.nd} · x dans [${b1?.hg?.[0].toFixed(1)}, ${b1?.hd?.[0].toFixed(1)}] ± 2 px`,
        `${poses.n} traits · nd ${JSON.stringify(poses.nds)} · x [${poses.x0.toFixed(1)}, ${poses.x1.toFixed(1)}] · y [${poses.y0.toFixed(1)}, ${poses.y1.toFixed(1)}]`,
        poses.n > 0 && poses.nds.length === 1 && poses.nds[0] === b1?.nd && dansBoite === true,
      )
      /* ── La VOIE DE SECOURS « Ajouter » (`#tx-ajouter`) : la boîte au centre de la
       *    vue, dans le nœud de la caméra, 460 px de large — et ses traits posés
       *    dedans. La porte que la garde d'A53 a trouvée encore à la racine
       *    (boîte de largeur nulle, six traits au centre de l'écran). ── */
      const panneau = await page.evaluate(() => {
        const el = document.getElementById('tx-ajouter')
        if (el === null) return 'absent'
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.height > 0 ? 'visible' : 'caché'
      })
      if (panneau !== 'visible') {
        await appuyerTexte(page)
        await dodo(page, 200)
      }
      await page.click('#tx-ajouter')
      await dodo(page, 200)
      await page.evaluate(() => window.__encre.texteOps.taper('CD'))
      await dodo(page, 300)
      const camB = await camEtat(page)
      const b2 = await boiteTexte(page)
      const largeur = b2?.hg && b2?.hd ? Math.hypot(b2.hd[0] - b2.hg[0], b2.hd[1] - b2.hg[1]) : NaN
      const centreX = b2?.hg && b2?.hd ? (b2.hg[0] + b2.hd[0]) / 2 : NaN
      j.cas(
        'texte ×10²⁰ · « Ajouter » ouvre la boîte au centre de la vue, dans le nœud de la caméra',
        `nd = ${camB.node} · 460 px de large (± 0,5) · centrée en x = ${W / 2} (± 0,5)`,
        b2 === null ? 'aucune composition' : `nd ${b2.nd} · largeur ${Number.isFinite(largeur) ? largeur.toFixed(3) : largeur} px · centre x ${Number.isFinite(centreX) ? centreX.toFixed(3) : centreX}`,
        b2 !== null && b2.nd === camB.node && Math.abs(largeur - 460) <= 0.5 && Math.abs(centreX - W / 2) <= 0.5,
      )
      const avantB = await page.evaluate(() => window.__encre.strokes.length)
      await page.evaluate(() => window.__encre.texteOps.poser())
      await dodo(page, 400)
      const posesB = await tracesPoses(page, avantB)
      const dansB = b2?.hg && b2?.hd && posesB.x0 >= b2.hg[0] - 2 && posesB.x1 <= b2.hd[0] + 2 && posesB.x1 - posesB.x0 > 5
      j.cas(
        'texte ×10²⁰ · « Ajouter » puis « Terminé » : les traits dans le nœud de la boîte, dedans',
        `traits à nd ${b2?.nd} · x dans la boîte ± 2 px`,
        `${posesB.n} traits · nd ${JSON.stringify(posesB.nds)} · x [${posesB.x0.toFixed(1)}, ${posesB.x1.toFixed(1)}]`,
        posesB.n > 0 && posesB.nds.length === 1 && posesB.nds[0] === b2?.nd && dansB === true,
      )
      j.cas('texte ×10²⁰ · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
    } catch (e) {
      j.cas('texte ×10²⁰ · déroulé', 'sans exception', String(e?.message ?? e).slice(0, 160), false)
    } finally {
      await fermer()
    }
  }

  /* ══ (d) ×1 IDENTIQUE AU BIT — les overlays des deux scènes, témoin contre ce build ══ */
  if (!joue('bit')) {
    // partie non demandée (`BANC_PARTIES`)
  } else if (TEMOIN === null) {
    j.nonJoue('(d) ×1 identique au bit', 'témoin absent — ENCRE_TEMOIN=<url du build de HEAD servi à part>')
  } else {
    const scenario = async (base) => {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, base, w: W, h: H })
      const r = {}
      const jNul = { cas: () => true, note: () => {} }
      try {
        await poserEncre(page, cdp, jNul, 'ab')
        await poserMasque(page, cdp, jNul, 'ab')
        await poserSelection(page, cdp, jNul, 'ab')
        await page.evaluate(() => {
          const E = window.__encre
          E.guidesOps.mode('grille', { x: E.camera.x, y: E.camera.y })
        })
        await appuyerGuides(page)
        await dodo(page, 1200)
        r.sceneA = await releveBit(page)
        await zoomPar(page, 40, [W / 2, H / 2], 1200)
        r.sceneA40 = await releveBit(page)
        await zoomPar(page, 1 / 40, [W / 2, H / 2], 600)
        await page.keyboard.press('Escape')
        await dodo(page, 300)
        await appuyerGuides(page)
        await dodo(page, 200)
        await page.evaluate(() => window.__encre.texteOps.pretes())
        await appuyerTexte(page)
        await dodo(page, 200)
        await geste(cdp, [[560, 600, 0.5]], { type: 'pen' })
        await page.evaluate(() => window.__encre.texteOps.taper('Encre'))
        await dodo(page, 1200)
        r.sceneB = await releveBit(page)
        r.erreurs = erreurs.length
      } finally {
        await fermer()
      }
      return r
    }
    const a = await scenario(TEMOIN)
    const b = await scenario(BASE)
    for (const k of ['sceneA', 'sceneA40', 'sceneB']) {
      const diff = a[k] && b[k] ? Object.keys(a[k]).filter((n) => a[k][n] !== b[k][n]) : ['absent']
      j.cas(`(d) ${k} — témoin et build identiques AU BIT (tracés des Graphics d'outil, image)`, 'aucun écart', diff.length === 0 ? `identiques · image ${b[k].image}` : `écarts : ${diff.join(', ')}`, diff.length === 0)
    }
    j.cas('(d) contre-preuve — ×40 change les tracés et l’image', 'doit tomber', `image ${b.sceneA?.image} → ${b.sceneA40?.image}`, JSON.stringify(b.sceneA) === JSON.stringify(b.sceneA40), { contrePreuve: true })
    j.cas('(d) aucune erreur de page', '0 / 0', `${a.erreurs} / ${b.erreurs}`, a.erreurs === 0 && b.erreurs === 0)
  }
})
