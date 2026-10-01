/**
 * BANC « UN TRAIT TRANSLUCIDE GARDE SON OPACITÉ AU ZOOM » (constat de Reda du
 * 01/10, captures 11 → 16 : le grand marqueur gris, gommé, vire au NOIR plein
 * — `#1e1e1e`, son encre sans alpha — au cran qui suit ×748, et le reste à tous
 * les zooms plus profonds ; le petit bleu translucide, lui, ne bouge pas).
 *
 * LA CAUSE ÉPINGLÉE (bissectée, 0fa5d4e — la LOUPE, phase 1 du zoom profond,
 * 2026-08-19). Passé le seuil `LOUPE_A_HAUT` (A = 8,4·10⁵ px écran, d'où « le
 * GRAND trait d'abord » : A croît avec la distance de son ancre à la caméra), un
 * trait quitte le champ de chunks pour un mesh individuel qui porte son opacité
 * EN DIRECT (`mesh.alpha`) et TESTE la profondeur sans l'écrire. Or un ruban
 * tessellé en quads + un disque à chaque point empile une dizaine de primitives
 * par pixel : rien ne les dédoublonnant, `1 − (1 − α)ⁿ` RE-SATURE l'encre.
 * Mesuré au témoin : surligneur 45 % → 0,447 au champ ; sous loupe 0,83 à 0,91
 * au corps du trait (0,95 avant A38, le défaut n'est pas né là) et 0,995 à 1,000
 * à ses croisements ; le parent de 0fa5d4e rend 0,447 à tous les zooms. La gomme
 * n'y est pour rien (même défaut sans elle, en chemin direct et en `?legacy=1`) :
 * elle rend seulement le document composite, et le grand trait passe sous loupe
 * avant les petits.
 *
 * ═══ LES SESSIONS ═══
 *  M. LA MATRICE, par mode (`ENCRE_OPACITE_MODES`, défaut les trois) :
 *     direct (un calque neutre), composite (un second calque, vide, sous les
 *     traits ; le composite PAR LA GOMME est celui de la session R), `?legacy=1`. Dans chaque mode, deux documents —
 *     traits NEUFS (géométrie v2, A38) et traits « v1 » (le champ
 *     `echantillonnage` retiré de la brosse, donc tessellés v1 à la loupe) — de
 *     quatre traits translucides, un par brosse : Stylo 50 %, Surligneur 45 %,
 *     Pinceau souple 40 %, Plume calligraphique 50 %. Chaque trait : une
 *     approche à départ LENT (leçon n°59), une BOUCLE (un vrai auto-croisement,
 *     à ~107°), une sortie. Deux sondes par trait, dérivées du DOCUMENT à chaque
 *     plongée (leçon n°46) : un point de la ligne centrale loin de tout, et le
 *     croisement de la boucle. Plongée par crans ×1 → ×10¹², écrêtée à la butée
 *     du document (10¹¹ ici ; seuil de loupe et étage compris), puis RETOUR
 *     ×100 et ×1 (hystérésis de sortie : l'état du
 *     trait ne doit pas rester corrompu). Oracle : `|α − α(×1, centre)| ≤ TOL`
 *     au centre ET au croisement, à TOUS les crans.
 *  R. LE SCÉNARIO DE REDA (composite) : un surligneur sombre, une gomme pixel qui
 *     le MORD en partie (la bande est gardée), un Stylo OPAQUE bleu posé sur la
 *     morsure. Trois zones — marqueur seul, marqueur gommé, opaque sur la gomme —
 *     comparées à ×1 à chaque cran, puis au retour.
 *  T. LE TÉMOIN (`ENCRE_URL_TEMOIN`, le build d'avant) : le scénario R et la
 *     matrice réduite (direct, v2) y sont rejoués en CONTRE-PREUVE — ils DOIVENT
 *     tomber au premier cran sous loupe. Sans témoin : NON JOUÉ (code 3).
 *
 * L'ORACLE EST LA CAPTURE D'ÉCRAN (le framebuffer présenté), jamais
 * `extract.pixels`, qui re-rend sans profondeur (leçon n°160). Fond de référence :
 * le papier du DOCUMENT (`stack.background.color`, leçon n°131). Chaque mesure
 * attend le fondu de naissance en millisecondes RÉELLES (leçons n°41/46).
 *
 * TOLÉRANCE NOMMÉE : `TOL` = 0,03 d'alpha (≈ 7/255 sur l'encre sombre), pour les
 * quatre brosses — grain compris : le Pinceau souple (grain 0,1) a été mesuré à
 * 0,000 d'écart sur toute la plongée, une tolérance élargie « pour le grain »
 * n'aurait rien acheté (leçon n°125). Le pire écart mesuré sur la cure vaut
 * 0,005 ; la re-saturation du témoin, +0,4 à +0,5.
 *
 * Usage : `ENCRE_URL=http://127.0.0.1:55xx/ [ENCRE_URL_TEMOIN=…] [ENCRE_OPACITE_MODES=direct,composite,legacy] node bancs/banc-opacite-zoom.mjs`
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger, reglerOpacite, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE) throw new Error('ENCRE_URL obligatoire (jamais 5173 ni 4180)')
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const MODES = (process.env.ENCRE_OPACITE_MODES ?? 'direct,composite,legacy').split(',').filter(Boolean)
const W = 1280
const H = 800

/* ─────────────── la géométrie d'essai, ANNONCÉE avant toute mesure ─────────────── */

/** Les crans de la plongée (zoom TOTAL). ×10³ : le cran de Reda (×748 juste,
 * le suivant noir) ; ×10⁴ : la loupe est posée pour ces traits ; ×10⁶ et au-delà :
 * étages (nœuds) et loupe profonde. Le dernier est ÉCRÊTÉ par la butée du
 * document (10¹¹ pour des traits tracés à ×1) : le relevé dit le zoom effectif. */
const CRANS = [1, 2, 6, 20, 100, 1e3, 1e4, 1e6, 1e9, 1e12]
/** Le retour : par crans de ÷4, comme une molette — l'hystérésis de sortie de la
 * loupe (`LOUPE_A_BAS`) est traversée à la main, pas sautée. */
const RETOURS = [100, 1]
/** Le fondu de naissance court en ms RÉELLES (leçon n°47) : on l'attend. */
const FONDU_MS = 450
const TOL = 0.03
/** Les rangées de la matrice (lignes de base, px écran à ×1). */
const RANGEES = [250, 420, 590, 760]
/** La boucle : x = X0 + A·t + B·sin t, y = y0 − B·(1 − cos t), t ∈ [0, 2π] — elle
 * se recoupe à t ≈ 1,414 et 4,869 (angle ≈ 107°). */
const X0 = 560
const A = 30
const B = 45
/** Les quatre brosses translucides : titre exact de la bibliothèque, opacité,
 * taille, tolérance. */
const BROSSES = [
  { titre: 'Stylo (p)', opacite: 0.5, taille: 12, tol: TOL },
  { titre: 'Surligneur (h)', opacite: 0.45, taille: 30, tol: TOL },
  { titre: 'Pinceau souple', opacite: 0.4, taille: 24, tol: TOL },
  { titre: 'Plume calligraphique', opacite: 0.5, taille: 20, tol: TOL },
]

/** Le tracé d'une rangée : approche à départ lent, boucle, sortie. */
function traceBoucle(y0) {
  const pts = []
  for (let i = 0; i <= 30; i++) {
    const u = i / 30
    pts.push([300 + (X0 - 300) * u * u, y0, 0.6])
  }
  for (let i = 1; i <= 60; i++) {
    const t = (2 * Math.PI * i) / 60
    pts.push([X0 + A * t + B * Math.sin(t), y0 - B * (1 - Math.cos(t)), 0.6])
  }
  const x1 = X0 + 2 * Math.PI * A
  for (let i = 1; i <= 25; i++) pts.push([x1 + ((1000 - x1) * i) / 25, y0, 0.6])
  return pts
}

/* ─────────────────────────────── l'instrument ─────────────────────────────── */

function decoderPng(buf) {
  // Le décodeur de `banc-aplat-rendu.mjs`, recopié (ce banc-là joue au
  // chargement de son module : l'importer rejouerait ses cas).
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('capture : ce n’est pas un PNG')
  let o = 8
  let w = 0
  let h = 0
  let type = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') {
      w = d.readUInt32BE(0)
      h = d.readUInt32BE(4)
      type = d[9]
    } else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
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

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** La moyenne RVB d'un carré de 3×3 px au CENTRE de l'écran, pointe écartée,
 * fondu fini. */
async function sonde(page, cdp) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: W - 8, y: H - 8, button: 'none', buttons: 0, pointerType: 'mouse' })
  await page.waitForTimeout(FONDU_MS)
  await frame(page, 3)
  const img = decoderPng(await page.screenshot({ type: 'png', clip: { x: W / 2 - 1, y: H / 2 - 1, width: 3, height: 3 } }))
  const s = [0, 0, 0]
  const n = img.w * img.h
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) s[c] += img.px[i * img.bpp + c]
  return s.map((v) => Math.round(v / n))
}

/** L'alpha EFFECTIF d'une encre sur le papier : projection du pixel sur le
 * segment papier → encre, les trois canaux pondérés par leur écart (un canal où
 * l'encre ≈ le papier ne dit rien et ne doit pas peser). */
function alphaDe(px, encre, papier) {
  let num = 0
  let den = 0
  for (let c = 0; c < 3; c++) {
    const d = papier[c] - encre[c]
    num += (papier[c] - px[c]) * d
    den += d * d
  }
  return Math.round((num / den) * 1000) / 1000
}

/**
 * POSE LA CAMÉRA au zoom TOTAL `z`, la cible au centre de l'écran.
 * `depart` : repartir de la pose de base (×1) d'abord — sinon on continue
 * depuis la pose courante (plongée ou retour par crans de ×4 / ÷4, deux frames
 * par cran, comme une molette rapide). Rend l'état du trait observé.
 */
async function poser(page, cible, z, depart, base) {
  return page.evaluate(async ([c, z, depart, base]) => {
    const E = window.__encre
    const cam = E.camera
    const raf = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    if (depart) {
      cam.restaurerPose(base)
      await raf()
      // LA CIBLE, dérivée du DOCUMENT maintenant (n°46) : le point `i` de la
      // ligne centrale du trait `id`, ou le milieu des points `i` et `j` (le
      // croisement), plus un décalage `dx, dy` — en unités de la racine (les
      // traits du banc sont tracés à ×1, nœud 0). Un rebasage de l'origine
      // flottante déplace le trait et la cible ensemble.
      const s = E.strokes[c.id]
      const px = (k) => s.originX + s.points[3 * k] / s.drawZoom
      const py = (k) => s.originY + s.points[3 * k + 1] / s.drawZoom
      const wx = (c.j === undefined ? px(c.i) : (px(c.i) + px(c.j)) / 2) + (c.dx ?? 0)
      const wy = (c.j === undefined ? py(c.i) : (py(c.i) + py(c.j)) / 2) + (c.dy ?? 0)
      cam.panDirect((wx - cam.x) * cam.zoom, (wy - cam.y) * cam.zoom)
      await raf()
    }
    // La BUTÉE du document (`plafondZoom`, dérivé de l'encre) écrête le cran :
    // un trait tracé à ×1 n'autorise pas ×10¹² (mesuré : 10¹¹). Le relevé porte
    // le zoom EFFECTIF, jamais le zoom demandé.
    const cible = Math.min(z, cam.buteeEffective)
    for (let k = 0; k < 80; k++) {
      const f = cible / cam.zoom
      if (Math.abs(Math.log(f)) < 1e-9) break
      const avant = cam.zoom
      cam.zoomAtDirect(cam.viewW / 2, cam.viewH / 2, f > 1 ? Math.min(f, 4) : Math.max(f, 0.25))
      await raf()
      if (cam.zoom === avant) break // un mur qui refuse (domaine f64) : pas d'insistance
    }
    for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r))
    const loupes = E.strokes.filter((t) => !t.deleted && t.loupe).map((t) => t.id)
    return { zoom: cam.zoom, etage: E.etageCam().etage, loupe: !!E.strokes[c.id].loupe, loupes, composite: E.stack.composite === true }
  }, [cible, z, depart, base])
}

/** La plongée complète sur une cible : un relevé par cran, puis le retour. */
async function plonger(page, cdp, cible, base) {
  const out = []
  let premier = true
  for (const z of [...CRANS, ...RETOURS]) {
    const etat = await poser(page, cible, z, premier, base)
    premier = false
    out.push({ z, retour: out.length >= CRANS.length, etat, px: await sonde(page, cdp) })
  }
  return out
}

const E = (page, fn, arg) => page.evaluate(fn, arg)

/** ⌘Z / couleur au CLAVIER (le vrai raccourci), focus rendu au document d'abord. */
async function touche(page, k) {
  await E(page, () => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}

/** Choisit une brosse par sa tuile de la bibliothèque (titre EXACT) — le
 * helper de `banc-brosses.mjs`, recopié pour les brosses que `pilote` ne nomme
 * pas. */
async function choisirBrosse(page, titre) {
  const ouvert = () =>
    page.evaluate(() => {
      const el = document.getElementById('brosses')
      if (el === null) return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    })
  for (let i = 0; i < 3 && !(await ouvert()); i++) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  if (!(await ouvert())) throw new Error('la bibliothèque ne s’ouvre pas')
  await page.click(`#brosses .grille button[title="${titre.replace(/"/g, '\\"')}"]`)
  await page.waitForTimeout(80)
  await page.click('#btn-brosse')
  await page.waitForTimeout(120)
  await frame(page, 2)
}

/** Pose un geste DE CONFIANCE, en vérifiant que rien ne le masque. */
async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
}

/** Le dernier trait d'encre posé (id, couleur, alpha). */
const dernierTrait = (page) => E(page, () => {
  const s = window.__encre.strokes.filter((t) => !t.deleted && !t.erase).at(-1)
  return { id: s.id, couleur: s.color, alpha: s.alpha }
})

/** Les deux sondes d'un trait de la matrice : le point de l'approche le plus
 * proche de (470, y0) à ×1, et la paire de points la plus proche entre deux
 * passages de la boucle (le croisement). Lues sur le document. */
const ciblesDe = (page, id, y0) => E(page, ([id, y0]) => {
  const X = window.__encre
  const s = X.strokes[id]
  const n = s.points.length / 3
  const wx = (k) => s.originX + s.points[3 * k] / s.drawZoom
  const wy = (k) => s.originY + s.points[3 * k + 1] / s.drawZoom
  const [ax, ay] = X.camera.screenToWorld(470, y0)
  let centre = 0
  let dc = Infinity
  for (let k = 0; k < n; k++) {
    const d = Math.hypot(wx(k) - ax, wy(k) - ay)
    if (d < dc) { dc = d; centre = k }
  }
  // Le croisement : deux points d'index éloignés (≥ 8) mais proches en monde,
  // tous deux AU-DESSUS de la ligne de base (dans la boucle).
  const [, by] = X.camera.screenToWorld(0, y0 - 20)
  let ci = -1
  let cj = -1
  let dx = Infinity
  for (let i = 0; i < n; i++) {
    if (wy(i) > by) continue
    for (let k = i + 8; k < n; k++) {
      if (wy(k) > by) continue
      const d = Math.hypot(wx(i) - wx(k), wy(i) - wy(k))
      if (d < dx) { dx = d; ci = i; cj = k }
    }
  }
  return { centre: { id, i: centre }, croisement: { id, i: ci, j: cj }, ecartCroisement: dx }
}, [id, y0])

/** Ouvre un document neuf dans `mode` ; rend la pose de base et le papier. */
async function documentNeuf(page, mode) {
  await recharger(page, { query: mode === 'legacy' ? '?seed=1&legacy=1' : '?seed=1' })
  await frame(page, 4)
  return E(page, () => ({ base: window.__encre.camera.poseLocale(), papier: window.__encre.stack.background.color }))
}

const fmtA = (v) => v.toFixed(3)

/* ─────────────────────────────── la matrice ─────────────────────────────── */

/**
 * UN DOCUMENT DE LA MATRICE : les quatre traits, puis la plongée sur chaque
 * sonde. Rend, par trait, la liste des relevés — le journal est tenu par
 * l'appelant (le témoin rejoue la même chose en contre-preuve).
 */
async function documentMatrice(page, cdp, mode, generation, brosses = BROSSES) {
  const { base, papier } = await documentNeuf(page, mode)
  // COMPOSITE : un second calque, ajouté AVANT de tracer (les traits vont dans
  // le calque du dessus, le dessous reste vide). Une gomme qui ne mord rien ne
  // le forcerait pas — sa bande n'est pas gardée ; le composite PAR LA GOMME est
  // celui du scénario R.
  if (mode === 'composite') await E(page, () => window.__encre.layerHooks.onAdd())
  const traits = []
  for (let r = 0; r < brosses.length; r++) {
    const b = brosses[r]
    await choisirBrosse(page, b.titre)
    await touche(page, '1')
    await reglerTaille(page, b.taille)
    await reglerOpacite(page, b.opacite)
    await tracer(page, cdp, traceBoucle(RANGEES[r]))
    traits.push({ brosse: b, trait: await dernierTrait(page), y0: RANGEES[r] })
  }
  if (generation === 'v1') {
    // « Trait ancien » : la brosse sans `echantillonnage` est celle d'avant A38 ;
    // la loupe tessèle depuis `s.brush` à chaque pose, donc en v1.
    await E(page, (ids) => {
      for (const id of ids) delete window.__encre.strokes[id].brush.echantillonnage
    }, traits.map((t) => t.trait.id))
  }
  const doc = await E(page, () => ({
    composite: window.__encre.stack.composite === true,
    gen: window.__encre.strokes.filter((t) => !t.deleted && !t.erase && t.alpha < 1).map((t) => t.brush.echantillonnage ?? 1),
  }))
  // Les cibles se lisent TOUTES à la pose de base, avant la première plongée :
  // `ciblesDe` passe par `screenToWorld`, que chaque plongée déplace.
  for (const t of traits) t.cibles = await ciblesDe(page, t.trait.id, t.y0)
  for (const t of traits) {
    t.centre = await plonger(page, cdp, t.cibles.centre, base)
    t.croisement = await plonger(page, cdp, t.cibles.croisement, base)
  }
  return { traits, papier, doc }
}

/** Le verdict d'un trait : la référence (×1 au centre) et le pire écart, sur
 * les deux sondes, aux crans de la plongée PUIS au retour. */
function verdictTrait(t, papier) {
  const encre = rgb(t.trait.couleur)
  const fond = rgb(papier)
  const ref = alphaDe(t.centre[0].px, encre, fond)
  const lignes = []
  let pire = 0
  let pireOu = ''
  for (const [nom, rel] of [['centre', t.centre], ['croisement', t.croisement]]) {
    for (const m of rel) {
      const a = alphaDe(m.px, encre, fond)
      const e = Math.abs(a - ref)
      lignes.push(`${nom}${m.retour ? '↩' : ''}×${m.etat.zoom.toExponential(0)}${m.etat.loupe ? 'ᴸ' : ''}=${fmtA(a)}`)
      if (e > pire) {
        pire = e
        pireOu = `${nom}${m.retour ? ' (retour)' : ''} ×${m.etat.zoom.toExponential(0)}${m.etat.loupe ? ' sous loupe' : ''}`
      }
    }
  }
  const loupe = t.centre.some((m) => m.etat.loupe) && t.croisement.some((m) => m.etat.loupe)
  const sortie = !t.centre.at(-1).etat.loupe
  const etages = Math.max(...t.centre.map((m) => m.etat.etage))
  const zMax = Math.max(...t.centre.map((m) => m.etat.zoom))
  return { ref, pire, pireOu, lignes, loupe, sortie, etages, zMax, ok: pire <= t.brosse.tol }
}

/* ─────────────────────────────── le scénario R ─────────────────────────────── */

/** Les trois zones du scénario de Reda, à ×1 (px écran). */
const R_Y = 420
/** La gomme (taille 20) entre par le haut et s'arrête à 18 px sous le bord
 * supérieur du marqueur (taille 40) : elle n'en ressort pas — morsure PARTIELLE. */
const R_GOMME = [640, 360, 640, 418]
/** L'opaque (Stylo 8 px) traverse la morsure, sous le bord supérieur. */
const R_OPAQUE = [600, 406, 680, 406]
const R_SONDES = {
  marqueur: [440, R_Y],
  gomme: [640, 421],
  opaque: [640, 406],
}

async function scenarioReda(page, cdp) {
  const { base, papier } = await documentNeuf(page, 'composite')
  await choisirBrosse(page, 'Surligneur (h)')
  await touche(page, '1')
  await reglerTaille(page, 40)
  await reglerOpacite(page, 0.45)
  // Départ LENT (leçon n°59) : l'espacement croît comme u².
  await tracer(page, cdp, Array.from({ length: 41 }, (_, k) => [300 + 700 * (k / 40) ** 2, R_Y, 0.6]))
  const marqueur = await dernierTrait(page)
  await choisirOutil(page, 'gomme')
  await reglerTaille(page, 20)
  // Morsure PARTIELLE : la gomme entre par le haut et s'arrête au milieu de
  // l'épaisseur — la bande est GARDÉE (règle unique de la n°161).
  await tracer(page, cdp, segment(...R_GOMME, 16, 0.6))
  await choisirOutil(page, 'stylo')
  await touche(page, '3')
  await reglerTaille(page, 8)
  await reglerOpacite(page, 1)
  await tracer(page, cdp, segment(...R_OPAQUE, 16, 0.6))
  const opaque = await dernierTrait(page)
  const doc = await E(page, () => ({
    composite: window.__encre.stack.composite === true,
    bandes: window.__encre.strokes.filter((t) => !t.deleted && t.erase).length,
    encres: window.__encre.strokes.filter((t) => !t.deleted && !t.erase).length,
  }))
  // Les cibles en MONDE à ×1 (aucun rebasage n'a encore eu lieu) : un point de
  // la ligne centrale du marqueur, et les deux points d'écran des autres zones
  // rapportés au marqueur — re-dérivés du trait à chaque plongée.
  const cibles = {}
  for (const [nom, [sx, sy]] of Object.entries(R_SONDES)) {
    cibles[nom] = await E(page, ([id, sx, sy]) => {
      const X = window.__encre
      const s = X.strokes[id]
      const [wx, wy] = X.camera.screenToWorld(sx, sy)
      // Le point 0 du marqueur sert d'ANCRE : la cible est un décalage de lui,
      // donc elle suit un éventuel rebasage de l'origine comme le trait.
      return { id, i: 0, dx: wx - (s.originX + s.points[0] / s.drawZoom), dy: wy - (s.originY + s.points[1] / s.drawZoom) }
    }, [marqueur.id, sx, sy])
  }
  const releves = {}
  for (const [nom, c] of Object.entries(cibles)) releves[nom] = await plonger(page, cdp, c, base)
  return { releves, papier, doc, marqueur, opaque }
}

/** Le verdict d'une zone du scénario : écart RVB max au pixel de ×1. */
function verdictZone(rel, tolRvb) {
  const ref = rel[0].px
  let pire = 0
  let pireOu = ''
  const lignes = []
  for (const m of rel) {
    const e = Math.max(...m.px.map((v, c) => Math.abs(v - ref[c])))
    lignes.push(`${m.retour ? '↩' : ''}×${m.etat.zoom.toExponential(0)}${m.etat.loupes.length ? 'ᴸ' + m.etat.loupes.join('+') : ''}=${m.px.join(',')}`)
    if (e > pire) {
      pire = e
      pireOu = `${m.retour ? 'retour ' : ''}×${m.etat.zoom.toExponential(0)}`
    }
  }
  return { ref, pire, pireOu, lignes, ok: pire <= tolRvb }
}
/** ≈ `TOL` exprimée en RVB sur l'encre sombre (0,03 × ~220). */
const TOL_RVB = 7

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC « UN TRAIT TRANSLUCIDE GARDE SON OPACITÉ AU ZOOM » (constat Reda 01/10)', async (j) => {
  j.note(`build testé ${URL_TESTE} · témoin ${URL_TEMOIN ?? '—'} · modes ${MODES.join(', ')}`)
  const { page, cdp, fermer, erreurs } = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
  try {
    /* ═════ SESSION R — le scénario de Reda (composite, gomme, opaque) ═════ */
    {
      const r = await scenarioReda(page, cdp)
      const fond = rgb(r.papier)
      const aM = alphaDe(r.releves.marqueur[0].px, rgb(r.marqueur.couleur), fond)
      const aG = alphaDe(r.releves.gomme[0].px, rgb(r.marqueur.couleur), fond)
      j.cas('R0 · prémisse : composite, une bande GARDÉE, deux encres ; la morsure ouvre le marqueur à ×1',
        'composite · 1 bande · 2 encres · α(gommé) < 0,1 ≪ α(marqueur)',
        `${JSON.stringify(r.doc)} · α marqueur ${fmtA(aM)} · α gommé ${fmtA(aG)}`,
        r.doc.composite && r.doc.bandes === 1 && r.doc.encres >= 2 && aG < 0.1 && aM > 0.3)
      const loupeVue = r.releves.marqueur.some((m) => m.etat.loupes.includes(r.marqueur.id))
      j.cas('R0 · prémisse : le marqueur passe SOUS LOUPE pendant la plongée', 'loupe posée',
        loupeVue ? 'oui' : 'jamais', loupeVue)
      for (const nom of ['marqueur', 'gomme', 'opaque']) {
        const v = verdictZone(r.releves[nom], TOL_RVB)
        j.cas(`R · zone « ${nom} » identique à ×1 à tous les crans et au retour`, `≤ ${TOL_RVB}/255`,
          `pire ${v.pire} (${v.pireOu}) · ${v.lignes.join(' ')}`, v.ok)
      }
      // CONTRE-PREUVE D'INSTRUMENT : la sonde distingue le marqueur de sa morsure.
      j.cas('CP · la sonde distingue la morsure du marqueur (α gommé ≈ α marqueur ?)', `|Δα| ≤ ${TOL}`,
        `${fmtA(aG)} vs ${fmtA(aM)}`, Math.abs(aG - aM) <= TOL, { contrePreuve: true })
    }

    /* ═════ SESSION M — la matrice ═════ */
    for (const mode of MODES) {
      for (const generation of ['v2', 'v1']) {
        const m = await documentMatrice(page, cdp, mode, generation)
        const attenduComposite = mode === 'composite'
        j.cas(`M[${mode}·${generation}] · prémisse : mode de composition et génération des traits`,
          `composite ${attenduComposite} · génération ${generation === 'v1' ? 1 : 2}`,
          JSON.stringify(m.doc),
          m.doc.composite === attenduComposite && m.doc.gen.every((g) => g === (generation === 'v1' ? 1 : 2)))
        for (const t of m.traits) {
          const v = verdictTrait(t, m.papier)
          j.cas(`M[${mode}·${generation}] · ${t.brosse.titre} ${Math.round(t.brosse.opacite * 100)} % — prémisse : loupe posée au centre ET au croisement, rendue au retour, un étage franchi, ×10¹⁰ atteint`,
            'loupe vue · sortie au retour · étage ≥ 1 · zoom ≥ 1e10', `loupe ${v.loupe} · sortie ${v.sortie} · étage max ${v.etages} · zoom max ${v.zMax.toExponential(1)} · écart croisement ${t.cibles.ecartCroisement.toFixed(2)} px`,
            v.loupe && v.sortie && v.etages >= 1 && v.zMax >= 1e10)
          j.cas(`M[${mode}·${generation}] · ${t.brosse.titre} ${Math.round(t.brosse.opacite * 100)} % — α au centre et au croisement = α(×1), ×1 → butée du document → retour`,
            `|Δα| ≤ ${t.brosse.tol} (réf ${fmtA(v.ref)})`, `pire ${fmtA(v.pire)} (${v.pireOu}) · ${v.lignes.join(' ')}`, v.ok)
        }
      }
    }
    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }

  /* ═════ SESSION T — le témoin, en CONTRE-PREUVE ═════ */
  if (URL_TEMOIN === null) {
    j.nonJoue('T · témoin (le build d’avant) : la plongée DOIT y tomber sous loupe', 'ENCRE_URL_TEMOIN absent — servir l’arbre de base à part et le passer')
    return
  }
  const t = await ouvrir({ base: URL_TEMOIN, query: '?seed=1', w: W, h: H })
  try {
    const r = await scenarioReda(t.page, t.cdp)
    const v = verdictZone(r.releves.marqueur, TOL_RVB)
    j.cas('CP · témoin : le marqueur de Reda reste identique à ×1 à tous les crans', `≤ ${TOL_RVB}/255`,
      `pire ${v.pire} (${v.pireOu}) · ${v.lignes.join(' ')}`, v.ok, { contrePreuve: true })
    const m = await documentMatrice(t.page, t.cdp, 'direct', 'v2', [BROSSES[1]])
    const vt = verdictTrait(m.traits[0], m.papier)
    j.cas('CP · témoin : Surligneur 45 % (direct, v2) garde son α sous loupe', `|Δα| ≤ ${TOL}`,
      `pire ${fmtA(vt.pire)} (${vt.pireOu}) · ${vt.lignes.join(' ')}`, vt.ok, { contrePreuve: true })
  } finally {
    await t.fermer()
  }
})
