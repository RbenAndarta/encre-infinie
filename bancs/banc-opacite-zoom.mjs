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
 *     traits ; le composite PAR LA GOMME est celui de la session R), `?legacy=1`.
 *     Dans chaque mode, deux documents —
 *     traits NEUFS (géométrie v2, A38) et traits « v1 » (le champ
 *     `echantillonnage` retiré de la brosse, donc tessellés v1 à la loupe) — de
 *     quatre traits translucides, un par brosse : Stylo 50 %, Surligneur 45 %,
 *     Pinceau souple 40 %, Plume calligraphique 50 %. Chaque trait : une
 *     approche à départ LENT (leçon n°59), une BOUCLE (un vrai auto-croisement,
 *     à ~107°), une sortie. Deux sondes par trait, dérivées du DOCUMENT à chaque
 *     plongée (leçon n°46) : un point de la ligne centrale loin de tout, et le
 *     croisement de la boucle. Plongée par crans ×1 → ×10¹², écrêtée à la butée
 *     du document (10¹¹ ici ; seuil de loupe et étage compris), puis RETOUR
 *     ×100 et ×1 (hystérésis de sortie : l'état du trait ne doit pas rester
 *     corrompu). Oracle : `|α − α(×1, centre)| ≤ TOL`
 *     au centre ET au croisement, à TOUS les crans.
 *  R. LE SCÉNARIO DE REDA (composite) : un surligneur sombre, une gomme pixel qui
 *     le MORD en partie (la bande est gardée), un Stylo OPAQUE bleu posé sur la
 *     morsure. Trois zones — marqueur seul, marqueur gommé, opaque sur la gomme —
 *     comparées à ×1 à chaque cran, puis au retour.
 *  C. (A69) ANCIEN SOUS LOUPE × RÉCENT AU CHAMP, par mode : un trait ancien,
 *     long (il passe sous loupe le premier), croisé par un ou deux plus récents,
 *     courts (ils restent au champ jusqu'à ×3·10⁴) — opaque × translucide,
 *     translucide × translucide, et TROIS translucides dont le mesh de loupe tombe
 *     au milieu de la plage d'un chunk du flux. Prémisses : le régime MIXTE est
 *     atteint ; pour les trois translucides, ils partagent UN chunk à ×1 (garde
 *     C4 : sans elle, rien n'était à fendre — mesuré, chunks distincts). Oracle :
 *     le croisement est celui de ×1 à tous les crans et au retour.
 *  G. (A69) LE GLISSEMENT d'une multi-sélection translucide, par mode : S (mordu
 *     par une gomme pixel en composite), S2, et hors sélection O (plus ancien),
 *     P, N et Q (plus récents), O, S, S2 et P dans le même chunk du flux (prémisse
 *     de FORME). Oracle : pointe TENUE ≡ relâché au pixel (corps, trou,
 *     croisements), puis ⌘Z ≡ avant. P (garde C4) est RECOPIÉ par la fente dans
 *     une entrée neuve (prémisse de forme, aucune bascule de recuisson jusqu'à la
 *     fin des sondes) : son corps et son croisement avec Q, plus récent (AC3 : la
 *     profondeur recopiée), pointe tenue ≡ avant, ses croisements avec S et S2
 *     pointe tenue ≡ relâché — `recopier` saboté (indices, ou profondeur non
 *     copiée) le fait tomber (mesuré).
 *  F. (garde B1, C5) LE RELÂCHÉ D'UNE SÉLECTION ENTRELACÉE : recuissons jusqu'à
 *     convergence, flux recollé, transitoire au pixel ; octets des fragments.
 *  L. (garde C1) UNE SORTIE DE LOUPE pendant qu'une autre loupe tient sa
 *     coupure : le trait rentré au champ n'est jamais dessiné après elle.
 *  A. (garde C2) ARRANGER PENDANT UNE SALVE DE FLÈCHES : garde la prémisse qui
 *     rend ce chemin inatteignable au clavier (⌘ referme la salve).
 *  T. LE TÉMOIN (`ENCRE_URL_TEMOIN`, le build d'avant A69) : C (trois
 *     translucides, direct) et G (composite) y sont rejoués en CONTRE-PREUVE —
 *     ils DOIVENT tomber. Sans témoin : NON JOUÉ (code 3).
 *  `ENCRE_OPACITE_SESSIONS=R,C,G,F,L,A,M` (défaut : toutes) pour itérer.
 *
 * DEUX SABOTAGES, joués à part (rapport A69), situent ce que chaque session
 * prouve : la fente neutralisée (`fendreTout` sort aussitôt) fait tomber G — à ×1
 * rien ne recuit le flux pendant le geste ; les coupures neutralisées dans le
 * routage et la recuisson font tomber C (trois translucides) — la recuisson de
 * LOD qui accompagne le zoom recollerait le chunk sous le mesh de loupe.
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
 * Usage : `ENCRE_URL=http://127.0.0.1:55xx/ [ENCRE_URL_TEMOIN=…] [ENCRE_OPACITE_MODES=direct,composite,legacy] [ENCRE_OPACITE_SESSIONS=R,C,G,M] node bancs/banc-opacite-zoom.mjs`
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, outilCourant, ouvrir, refermerApresTuile, relacher, segment } from './harnais.mjs'
import { choisirOutil, contour, etat, obstacle, recharger, reglerOpacite, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE) throw new Error('ENCRE_URL obligatoire (jamais 5173 ni 4180)')
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const MODES = (process.env.ENCRE_OPACITE_MODES ?? 'direct,composite,legacy').split(',').filter(Boolean)
/** Les sessions à jouer (`ENCRE_OPACITE_SESSIONS`, défaut toutes) — pour itérer. */
const SESSIONS = new Set((process.env.ENCRE_OPACITE_SESSIONS ?? 'R,C,G,F,V,L,A,M').split(',').filter(Boolean))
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
async function plonger(page, cdp, cible, base, crans = CRANS, retours = RETOURS) {
  const out = []
  let premier = true
  for (const z of [...crans, ...retours]) {
    const etat = await poser(page, cible, z, premier, base)
    premier = false
    out.push({ z, retour: out.length >= crans.length, etat, px: await sonde(page, cdp) })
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
  const avant = await outilCourant(page)
  await page.click(`#brosses .grille button[title="${titre.replace(/"/g, '\\"')}"]`)
  await page.waitForTimeout(80)
  // UI-2 : la tuile ACTIVE ouvre le Studio PLEIN ÉCRAN — Échap le referme.
  await refermerApresTuile(page, avant)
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
async function documentNeuf(page, mode, extra = '') {
  await recharger(page, { query: (mode === 'legacy' ? '?seed=1&legacy=1' : '?seed=1') + extra })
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

/* ─────────────────────────── la session C (A69) ─────────────────────────── */

/**
 * LES CROISEMENTS « ANCIEN SOUS LOUPE × RÉCENT AU CHAMP » (garde A68, constat
 * A69). Le trait ANCIEN est long, son ancre (premier point) loin à gauche : il
 * passe sous loupe le premier. Les plus récents sont courts, verticaux, leur
 * ancre près de la sonde : ils restent au champ jusqu'à ×3·10⁴. Entre les deux
 * (×10³ à ×10⁴), le régime MIXTE — celui du défaut — est atteint, et c'est une
 * prémisse assertée. Le troisième cas pose un translucide PLUS ANCIEN encore
 * (`dessous`) dans le même chunk du flux : le mesh de loupe tombe AU MILIEU de
 * la plage du chunk, qui doit être FENDU (`ChunkField.fendre`) — sans quoi le
 * plus ancien, dessiné avec le plus récent, passerait PAR-DESSUS le trait sous
 * loupe ou serait rejeté sous lui.
 */
const CROIX = [
  {
    nom: 'opaque ancien (Stylo noir) × Surligneur 45 % récent',
    dessous: null,
    ancien: { titre: 'Stylo (p)', touche: '1', taille: 12, opacite: 1 },
    recent: { titre: 'Surligneur (h)', touche: '3', taille: 30, opacite: 0.45 },
  },
  {
    nom: 'Surligneur 45 % ancien × Stylo 50 % récent',
    dessous: null,
    ancien: { titre: 'Surligneur (h)', touche: '1', taille: 30, opacite: 0.45 },
    recent: { titre: 'Stylo (p)', touche: '3', taille: 12, opacite: 0.5 },
  },
  {
    nom: 'TROIS translucides — Surligneur 45 % orange (le plus ancien) × Surligneur 45 % sous loupe × Stylo 50 % bleu (le plus récent) : chunk à FENDRE',
    dessous: { titre: 'Surligneur (h)', touche: '5', taille: 30, opacite: 0.45 },
    ancien: { titre: 'Surligneur (h)', touche: '1', taille: 30, opacite: 0.45 },
    recent: { titre: 'Stylo (p)', touche: '3', taille: 12, opacite: 0.5 },
    // SEIZE points (et non 61, 3 138 indices à eux seuls) : l'ancien partage le
    // chunk du plus ancien et du récent (prémisse de forme) — sinon rien n'est à
    // fendre. Surligneur de 30 px : la sonde (x = 1 050) reste dans son corps.
    pointsAncien: 16,
  },
]
/** Les crans de la session C : le régime mixte vit entre ×10³ et ×10⁴. */
const CRANS_C = [1, 6, 100, 1e3, 3e3, 1e4, 3e4, 1e5, 1e6]
/** La sonde de la session C (px écran à ×1) : le bout droit du trait ancien. */
const C_SONDE = [1050, 400]

/** Règle la brosse `b` (titre exact, couleur de palette, taille, opacité). */
async function brosse(page, b) {
  await choisirBrosse(page, b.titre)
  await touche(page, b.touche)
  await reglerTaille(page, b.taille)
  await reglerOpacite(page, b.opacite)
}

/** Un trait vertical court à x = 1050, départ lent, qui passe par la sonde. */
const verticale = () => Array.from({ length: 21 }, (_, k) => [C_SONDE[0], 340 + 120 * (k / 20) ** 2, 0.6])

async function scenarioCroix(page, cdp, mode, cas) {
  const { base } = await documentNeuf(page, mode)
  if (mode === 'composite') await E(page, () => window.__encre.layerHooks.onAdd())
  const recents = []
  if (cas.dessous !== null) {
    await brosse(page, cas.dessous)
    await tracer(page, cdp, verticale())
    recents.push((await dernierTrait(page)).id)
  }
  await brosse(page, cas.ancien)
  // Long, départ lent, ancre loin à gauche → loupe tôt. 61 points, sauf pour le
  // cas à fendre (`pointsAncien`, cf. CROIX).
  const na = cas.pointsAncien ?? 61
  await tracer(page, cdp, Array.from({ length: na }, (_, k) => [100 + 1000 * (k / (na - 1)) ** 2, C_SONDE[1], 0.6]))
  const ancien = await dernierTrait(page)
  await brosse(page, cas.recent)
  await tracer(page, cdp, verticale())
  recents.push((await dernierTrait(page)).id)
  // PRÉMISSE DE FORME (garde A69, C4) : le plus ancien, l'ancien et le récent
  // partagent UN chunk du flux à ×1 — sinon le mesh de loupe ne tombe au milieu
  // d'aucune plage et rien n'est à fendre. Lue sur l'état interne du champ
  // (OBSERVATION) ; sans objet en `?legacy=1` (aucun champ).
  const memeChunk = cas.dessous === null ? null : await E(page, (ids) => {
    const X = window.__encre
    const f = X.stack.fieldFor(X.layers.activeId, 0)
    const e = ids.map((id) => f.byStroke.get(id)?.entry ?? null)
    return e[0] !== null && e.every((x) => x === e[0])
  }, [recents[0], ancien.id, recents[1]])
  const cible = await E(page, ([id, sx, sy]) => {
    const X = window.__encre
    const s = X.strokes[id]
    const [wx, wy] = X.camera.screenToWorld(sx, sy)
    return { id, i: 0, dx: wx - (s.originX + s.points[0] / s.drawZoom), dy: wy - (s.originY + s.points[1] / s.drawZoom) }
  }, [ancien.id, ...C_SONDE])
  const rel = await plonger(page, cdp, cible, base, CRANS_C)
  const composite = await E(page, () => window.__encre.stack.composite === true)
  // Le régime MIXTE : l'ancien sous loupe, AUCUN des autres.
  const mixte = rel.filter((m) => !m.retour && m.etat.loupes.includes(ancien.id) && !recents.some((id) => m.etat.loupes.includes(id)))
  return { rel, mixte, composite, memeChunk }
}

/* ─────────────────────────── la session G (A69) ─────────────────────────── */

/**
 * LE GLISSEMENT D'UNE MULTI-SÉLECTION TRANSLUCIDE (constat A69 (b), et la moitié
 * « glissement » de (a)). S (Surligneur 45 %, encre) et S2 (Surligneur 45 %,
 * vert) horizontaux, S MORDU par une gomme pixel partielle (bande gardée), tous
 * trois pris au lasso ; hors de la sélection, O (Surligneur 45 %, rouge),
 * vertical, PLUS ANCIEN que tous, et N (Stylo 50 %, orange), vertical, PLUS
 * RÉCENT que tous — O et N partagent le chunk du flux, dont la plage ENJAMBE
 * l'`order` de S et de S2 : c'est le cas qui exige de FENDRE le chunk (à ×1 rien
 * ne le recuit pendant le geste). Le glissement (8 étapes) amène S sur O et sous
 * N, S2 sous N.
 *
 * L'ORACLE est la propriété mesurée le 02/08 et promise par l'arbitrage : « le
 * transitoire du geste est identique au pixel à l'état final relâché ». Pointe
 * TENUE, puis relâchée sans bouger : corps de S et de S2 (opacité — le 0,45 →
 * 0,83 de (b)), le TROU de la gomme (gardé pendant le geste — la condition de
 * l'arbitrage), les croisements S × N et S2 × N (N, plus récent, glace S : (a)).
 * Puis ⌘Z rend les pixels d'avant le geste (sélection teintée des deux côtés).
 * Les sondes restent à ≥ 50 px de la pointe tenue (rien ne la dessine, mais rien
 * ne le garantit non plus).
 */
const G_DX = 0
const G_DY = 150
/** S et S2 : horizontaux, 100 px (x ∈ [420, 520]) ; O et N : verticaux, y ∈ [420, 520].
 * Courts EXPRÈS : O, S, S2 et P doivent tenir dans UN chunk du flux (2 048 sommets,
 * 4 096 indices) — mesuré : O 978 indices, S et S2 à 31 points 1 518 chacun, il
 * ne restait que 82 indices et P partait seul ; à 16 points, N y entre aussi. */
const G_S = 300
const G_S2 = 340
const G_O = 485
const G_N = 515
/** Le REMPLISSAGE : deux longs traits, en bas, tracés EN PREMIER — ils remplissent
 * le premier chunk du flux, si bien que O, S, S2 et N partagent le SUIVANT. Sans
 * eux, O tombait dans un autre chunk que S et le banc ne fendait rien (mesuré :
 * vert sur un build où `fendre` est neutralisé). */
const G_REMPLISSAGE = [[150, 1050, 700], [700, 1000, 620]]
/** La gomme (taille 20) entre par le haut et s'arrête dans l'épaisseur de S
 * (taille 30, y ∈ [285, 315]) : morsure partielle, bande gardée. */
const G_GOMME = [430, 240, 430, 298]
/** La pointe : posée sur S2, loin des sondes. */
const G_POINTE = [425, G_S2]
/** Les sondes APRÈS le glissement (px écran) ; avant : y − G_DY. */
const G_SONDES = {
  corpsS: [455, G_S + G_DY],
  corpsS2: [455, G_S2 + G_DY],
  trou: [430, 292 + G_DY],
  croixO: [G_O, G_S + G_DY],
  croixN: [G_N, G_S + G_DY],
  croixO2: [G_O, G_S2 + G_DY],
  croixN2: [G_N, G_S2 + G_DY],
}
/**
 * P (garde A69, C4) : un translucide HORS sélection, PLUS RÉCENT que S et S2,
 * dans le MÊME chunk du flux qu'eux et O. Au départ du geste, la fente coupe ce
 * chunk à S et à S2 : O reste, P part dans un chunk NEUF par COPIE de ses
 * sommets (`Chunk.recopier`, `televerser`, `clearSlots`, transform recopié,
 * `byStroke`) — le seul chemin de la fente que G n'exerçait pas (il ne faisait
 * que resserrer). Stylo 50 % de 6 px, vertical, x = 447 : entre le trou (bande
 * de 20 px à x = 430) et le corps de S sondé à 455, à gauche de O (470-500).
 * Ses sondes sont IMMOBILES (P ne glisse pas) : son corps, et ses croisements
 * avec S et S2 une fois glissés.
 */
const G_P = 447
/** Q (garde A69 v2, AC3) : un Stylo 50 % PLUS RÉCENT que P, tracé en DERNIER,
 * horizontal, qui croise le corps de P à y = 412, loin de S et S2 (x ∈ [441,
 * 461], à gauche de O). Sans lui, P et N n'étaient croisés que par des traits
 * plus ANCIENS : la profondeur recopiée par `recopier` n'était jugée par aucun
 * oracle — un `dep` non copié (profondeur nulle, devant tout) passait vert. Avec
 * lui, P recopié sans sa profondeur rejetterait Q au croisement. */
const G_Q = 412
const G_SONDES_P = {
  // y = 400 et non 420 : pendant le geste, le bord HAUT de la boîte de sélection
  // passe à y = 420 (mesuré) — une sonde sur le trait du cadre.
  corpsP: [G_P, 400],
  croixPQ: [G_P, G_Q],
  croixSP: [G_P, G_S + G_DY],
  croixS2P: [G_P, G_S2 + G_DY],
}

/** La moyenne RVB de 3×3 px autour de chaque point, SANS bouger la pointe (elle
 * est tenue pendant le glissement : la bouger déplacerait la sélection). */
async function sondesSansPointe(page, points) {
  await page.waitForTimeout(FONDU_MS)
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
const avantGlisse = () => Object.fromEntries(Object.entries(G_SONDES).map(([k, [x, y]]) => [k, [x - G_DX, y - G_DY]]))
const ecartSondes = (a, b) => Math.max(...Object.keys(a).map((k) => Math.max(...a[k].map((v, c) => Math.abs(v - b[k][c])))))
const fmtSondes = (o) => Object.entries(o).map(([k, v]) => `${k} ${v.join(',')}`).join(' · ')

async function scenarioGlisse(page, cdp, mode) {
  await documentNeuf(page, mode)
  const avecGomme = mode === 'composite'
  // SEIZE points (et non 31, 1 518 indices chacun) : O, S, S2 et P doivent tenir
  // dans UN chunk du flux (4 096 indices) — P y compris (garde A69, C4).
  const horiz = (y) => Array.from({ length: 16 }, (_, k) => [420 + 100 * (k / 15) ** 2, y, 0.6])
  const vert = (x) => Array.from({ length: 21 }, (_, k) => [x, 420 + 100 * (k / 20) ** 2, 0.6])
  await brosse(page, { titre: 'Surligneur (h)', touche: '2', taille: 30, opacite: 0.45 })
  for (const [x0, x1, y] of G_REMPLISSAGE) {
    await tracer(page, cdp, Array.from({ length: 61 }, (_, k) => [x0 + (x1 - x0) * (k / 60) ** 2, y, 0.6]))
  }
  await tracer(page, cdp, vert(G_O))
  await brosse(page, { titre: 'Surligneur (h)', touche: '1', taille: 30, opacite: 0.45 })
  await tracer(page, cdp, horiz(G_S))
  await brosse(page, { titre: 'Surligneur (h)', touche: '4', taille: 30, opacite: 0.45 })
  await tracer(page, cdp, horiz(G_S2))
  // P : plus récent que S2, hors sélection (il commence à y = 380), même chunk.
  await brosse(page, { titre: 'Stylo (p)', touche: '3', taille: 6, opacite: 0.5 })
  await tracer(page, cdp, Array.from({ length: 8 }, (_, k) => [G_P, 390 + 140 * (k / 7) ** 2, 0.6]))
  if (avecGomme) {
    await choisirOutil(page, 'gomme')
    await reglerTaille(page, 20)
    await tracer(page, cdp, segment(...G_GOMME, 16, 0.6))
  }
  await brosse(page, { titre: 'Stylo (p)', touche: '5', taille: 12, opacite: 0.5 })
  await tracer(page, cdp, vert(G_N))
  // Q : le plus récent de tous, il croise P (AC3).
  await brosse(page, { titre: 'Stylo (p)', touche: '6', taille: 6, opacite: 0.5 })
  await tracer(page, cdp, Array.from({ length: 8 }, (_, k) => [441 + 20 * (k / 7) ** 2, G_Q, 0.6]))
  // `?seed=1` pose UN trait de semis (id 0), loin de la scène, et le remplissage
  // en ajoute deux : ni l'un ni les autres ne sont comptés.
  const doc = await E(page, () => ({
    composite: window.__encre.stack.composite === true,
    bandes: window.__encre.strokes.filter((t) => !t.deleted && t.erase).length,
    encres: window.__encre.strokes.filter((t) => !t.deleted && !t.erase && t.id > 0).length - 2,
  }))
  /**
   * PRÉMISSE DE FORME : le chunk du flux qui porte S porte aussi O, PLUS ANCIEN et
   * hors sélection, et sa plage DÉPASSE l'`order` de S (S2 y est aussi). Sans
   * fente, ce chunk se dessinerait APRÈS le mesh de S (à l'`order` de S2) et O,
   * dessiné après S, serait rejeté sous lui — c'est ce que la fente (`fendre`)
   * corrige, et ce que le banc doit donc exercer (mesuré : rouge sur un build où
   * elle est neutralisée). P (C4) aussi : il est RECOPIÉ par la fente.
   * Lu sur l'état interne du champ (OBSERVATION, comme `etat()` : rien n'y est
   * commandé).
   */
  const enjambe = await E(page, () => {
    const X = window.__encre
    const ids = X.strokes.filter((t) => !t.deleted && !t.erase && t.id > 0).map((t) => t.id)
    // Dans l'ordre du tracé : remplissage ×2, O, S, S2, P, N, Q.
    const s = ids[3]
    const s2 = ids[4]
    const pId = ids[5]
    const f = X.stack.fieldFor(X.layers.activeId, 0)
    // OBSERVATION (comme `etat()`) : le chunk de P avant le geste, et les
    // bascules de recuisson, comptées sur l'instance — rien n'est commandé.
    const proto = Object.getPrototypeOf(f)
    const g = { f, pId, eAvant: f.byStroke.get(pId)?.entry ?? null, bascules: 0 }
    f.stepRebake = function (d) {
      proto.stepRebake.call(this, d)
      if (this.job === null) g.bascules++
    }
    window.__bancG = g
    for (const [k, list] of f.entries) {
      if (!k.endsWith('T')) continue
      for (const e of list) {
        const dans = [...e.slots.keys()]
        if (!dans.includes(s)) continue
        const o = X.strokes[s].order
        return { enjambe: dans.some((id) => X.strokes[id].order < o) && e.lastOrder > o && dans.includes(s2), pDedans: dans.includes(pId) }
      }
    }
    return { enjambe: false, pDedans: false }
  })
  // Le lasso : S, S2 et la bande — ni O ni N (ils commencent à y = 420).
  await choisirOutil(page, 'selection')
  const lp = contour([[395, 225], [565, 225], [565, 375], [395, 375], [395, 225]], 14)
  const g = await obstacle(page, lp)
  if (g !== null) throw new Error(`le lasso ne va pas au canvas : ${g}`)
  await geste(cdp, lp, { type: 'pen' })
  await frame(page, 3)
  const sel = (await etat(page)).selection
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: W - 8, y: H - 8, button: 'none', buttons: 0, pointerType: 'mouse' })
  const avant = await sondesSansPointe(page, avantGlisse())
  const avantP = await sondesSansPointe(page, { corpsP: G_SONDES_P.corpsP, croixPQ: G_SONDES_P.croixPQ })
  const chemin = segment(G_POINTE[0], G_POINTE[1], G_POINTE[0] + G_DX, G_POINTE[1] + G_DY, 8, 0.6)
  await geste(cdp, chemin, { type: 'pen', sansRelache: true })
  await frame(page, 3)
  const glisses = await E(page, () => window.__encre.strokes.filter((t) => !t.deleted && t.dragging).length)
  // La FORME de la fente (C4) : P a quitté le chunk qu'il partageait avec S pour
  // une entrée NEUVE (la copie), et ce chunk-là vit encore (O y est resté).
  const fente = await E(page, () => {
    const g = window.__bancG
    const e = g.f.byStroke.get(g.pId)?.entry ?? null
    g.eFente = e
    return { neuve: e !== null && e !== g.eAvant && !e.dead, avantVivant: g.eAvant !== null && !g.eAvant.dead && g.eAvant.slots.size > 0, bascules: g.bascules }
  })
  const sondesG = [...Object.values(G_SONDES), ...Object.values(G_SONDES_P)]
  // LA BOÎTE DE SÉLECTION est dessinée dans le canvas, pointe tenue comme au
  // relâché : aucune sonde à ≤ 12 px d'une poignée ni à ≤ 3 px d'un trait du cadre.
  const surCadre = (pg) => {
    if (pg === null) return 0
    const [x0, y0] = pg.nw
    const [x1, y1] = pg.se
    return sondesG.filter(([x, y]) =>
      Object.values(pg).some(([hx, hy]) => Math.max(Math.abs(hx - x), Math.abs(hy - y)) <= 12) ||
      ((Math.abs(y - y0) <= 3 || Math.abs(y - y1) <= 3) && x >= x0 - 3 && x <= x1 + 3) ||
      ((Math.abs(x - x0) <= 3 || Math.abs(x - x1) <= 3) && y >= y0 - 3 && y <= y1 + 3)).length
  }
  const cadrePendant = surCadre(await E(page, () => window.__encre.poignees()))
  const genePendant = await obstacle(page, sondesG)
  const pendant = await sondesSansPointe(page, G_SONDES)
  const pendantP = await sondesSansPointe(page, G_SONDES_P)
  // Aucune recuisson n'a basculé pendant les sondes : P est encore rendu par la
  // COPIE de la fente, pas par un chunk recuit (sinon le cas ne prouverait rien
  // de `recopier`).
  const copieSondee = await E(page, () => {
    const g = window.__bancG
    return { meme: g.f.byStroke.get(g.pId)?.entry === g.eFente, bascules: g.bascules }
  })
  await relacher(cdp, G_POINTE[0] + G_DX, G_POINTE[1] + G_DY)
  await frame(page, 4)
  const geneApres = await obstacle(page, sondesG)
  const sousPoignee = cadrePendant + surCadre(await E(page, () => window.__encre.poignees()))
  const apres = await sondesSansPointe(page, G_SONDES)
  const apresP = await sondesSansPointe(page, G_SONDES_P)
  await touche(page, 'Meta+z')
  await frame(page, 4)
  const annule = await sondesSansPointe(page, avantGlisse())
  await touche(page, 'Escape')
  return { doc, sel, glisses, avant, pendant, apres, annule, avecGomme, enjambe, fente, copieSondee, avantP, pendantP, apresP, genePendant, geneApres, sousPoignee }
}

/* ─────────────────────── la session F (A69, garde B1 · C5) ─────────────────────── */

/**
 * LA CONVERGENCE APRÈS LE RELÂCHÉ D'UNE SÉLECTION ENTRELACÉE (garde A69, B1), et
 * le COÛT DE LA FENTE au départ du geste (C5).
 *
 * `paires` paires A_i / B_i tracées EN ALTERNANCE (A0, B0, A1, B1… : leurs
 * `order` s'entrelacent dans le flux), même brosse translucide : A_i court et
 * horizontal (rangée haute), B_i vertical (rangée basse), même abscisse. Le
 * lasso (un PEIGNE, une dent par rangée de A) prend les A — un trait sur deux du
 * flux ; le glissement les pose sur les B : chaque A_i croise B_i, PLUS RÉCENT,
 * qui le glace.
 *
 * Au départ du geste : la fente (`fendreTout`, chronométrée sur l'instance du
 * champ), le nombre de chunks du flux et leurs octets (sommets 22 o, indices
 * 4 o — CPU, autant côté GPU), le plus long intervalle de rAF. Au relâché : les
 * recuissons OUVERTES jusqu'à convergence (`pickRebake`, compté sur l'instance
 * — OBSERVATION, rien n'est commandé), le flux après, et au PIXEL le
 * transitoire : des clichés des croisements jusqu'à convergence, comparés au
 * DERNIER (l'état convergé) — la durée pendant laquelle un croisement diffère
 * de son état final (un A dessiné après un B plus récent est rejeté sous lui,
 * ou le passe, selon la profondeur). Les poignées de la boîte, dessinées dans le
 * canvas après le relâché, sont statiques : elles s'annulent dans cette
 * comparaison ; elles sont EXCLUES de « pointe tenue ≡ relâché » (rien ne les
 * dessine pendant le geste).
 */
const STYLO_F = { titre: 'Stylo (p)', touche: '1', taille: 8, opacite: 0.5 }
const F_CAS = [
  // A : 10 px de long, B : 16 px ; DY 34 et rangées de 64 px laissent 6 px entre
  // une dent du lasso et le B le plus proche (rayon 4 compris).
  { nom: '160 translucides (Stylo 50 %), 80 glissés (un sur deux)', paires: 80, parRang: 40, brosse: STYLO_F, la: 10, lb: 16, pas: 26, dy: 34, rang: 64, dent: 12 },
  { nom: 'lasso réaliste — 40 surligneurs 45 %, 20 glissés', paires: 20, parRang: 10, brosse: { titre: 'Surligneur (h)', touche: '1', taille: 30, opacite: 0.45 }, la: 60, lb: 80, pas: 100, dy: 100, rang: 200, dent: 25 },
  { nom: 'charge — 1 000 translucides (Stylo 50 %), 500 glissés', paires: 500, parRang: 50, brosse: STYLO_F, la: 10, lb: 16, pas: 22, dy: 34, rang: 64, dent: 12 },
]
/** À droite de la barre latérale (x ∈ [8, 50]) : le dos du peigne y passe à x ∈ [60, 80]. */
const F_X0 = 110
const F_YA = 100
/** Recuissons du relâché jusqu'à convergence : la base en fait une par chunk
 * enjambé (la bulle préexistante) ; A69 non corrigé, une par FRAGMENT. */
const F_JOBS_MAX = 4
/** Le transitoire au pixel, borne LÂCHE (horloge headless) : mesuré 2,8 s sur
 * A69 non corrigé à 1 000 traits, 0,5 s sur la base (la bulle préexistante),
 * ≤ 0,1 s corrigé. */
const F_TRANSITOIRE_MS = 300

const fRangees = (cas) => Math.ceil(cas.paires / cas.parRang)
const fPos = (cas, i) => {
  const r = Math.floor(i / cas.parRang)
  const ya = F_YA + r * cas.rang
  return { x: F_X0 + (i % cas.parRang) * cas.pas, ya, yb: ya + cas.dy }
}

/** Les croisements (x_i, yb), en UN cliché pour toutes les rangées. */
async function fCroisements(page, cas) {
  const y0 = F_YA + cas.dy
  const h = (fRangees(cas) - 1) * cas.rang + 1
  const img = decoderPng(await page.screenshot({ type: 'png', clip: { x: 0, y: y0, width: W, height: h } }))
  const out = []
  for (let i = 0; i < cas.paires; i++) {
    const p = fPos(cas, i)
    out.push([0, 1, 2].map((c) => img.px[((p.yb - y0) * img.w + p.x) * img.bpp + c]))
  }
  return out
}
const fEcart = (a, b, garder = () => true) => {
  let n = 0
  let pire = 0
  for (let i = 0; i < a.length; i++) {
    if (!garder(i)) continue
    const e = Math.max(...a[i].map((v, c) => Math.abs(v - b[i][c])))
    if (e > TOL_RVB) n++
    if (e > pire) pire = e
  }
  return { n, pire }
}

/** Instrumente le champ du calque actif (OBSERVATION) : recuissons ouvertes,
 * bascules, fentes chronométrées, frames calmes, intervalles de rAF. Défensif :
 * le témoin n'a pas de fente. */
const fInstrumenter = (page) => E(page, () => {
  const X = window.__encre
  const f = X.stack.fieldFor(X.layers.activeId, 0)
  const proto = Object.getPrototypeOf(f)
  const w = { ouverts: 0, bascules: 0, fin: 0, tailles: [], fentes: 0, fenteMax: 0, calme: 0, raf: [] }
  f.pickRebake = function (cam) {
    const r = proto.pickRebake.call(this, cam)
    if (r) {
      w.ouverts++
      w.tailles.push(this.job.ids.length)
    }
    return r
  }
  f.stepRebake = function (d) {
    proto.stepRebake.call(this, d)
    if (this.job === null) {
      w.bascules++
      w.fin = performance.now()
    }
  }
  if (typeof proto.fendreTout === 'function') {
    f.fendreTout = function () {
      const t = performance.now()
      proto.fendreTout.call(this)
      const d = performance.now() - t
      if (d > 0.05) {
        w.fentes++
        if (d > w.fenteMax) w.fenteMax = d
      }
    }
  }
  let t = performance.now()
  const boucle = () => {
    const n = performance.now()
    w.raf.push(n - t)
    t = n
    w.calme = f.job === null ? w.calme + 1 : 0
    if (w.raf.length < 20000) requestAnimationFrame(boucle)
  }
  requestAnimationFrame(boucle)
  window.__bancF = { f, w }
})
const fFlux = (page) => E(page, () => {
  const { f } = window.__bancF
  let n = 0
  let octets = 0
  for (const [k, l] of f.entries) {
    if (!k.endsWith('T')) continue
    for (const e of l) {
      n++
      octets += e.chunk.vertexCapacity * 22 + e.chunk.indexCapacity * 4
    }
  }
  return { n, octets }
})

/** Le document de F (et de V) : les paires entrelacées, puis le lasso en peigne sur les A. */
async function fPreparer(page, cdp, mode, cas) {
  await documentNeuf(page, mode)
  // UNE encre pour tous (une touche de palette entre deux traits coûterait deux
  // frames chacune) : A et B se distinguent par leur place, pas leur couleur.
  await brosse(page, cas.brosse)
  // EN ALTERNANCE : A0, B0, A1, B1… — les `order` s'entrelacent. Départ lent
  // (leçon n°59) sur les deux.
  const lent = (n) => Array.from({ length: n + 1 }, (_, k) => (k / n) ** 2)
  for (let i = 0; i < cas.paires; i++) {
    const p = fPos(cas, i)
    await geste(cdp, lent(6).map((u) => [p.x - cas.la / 2 + cas.la * u, p.ya, 0.6]), { type: 'pen' })
    await geste(cdp, lent(8).map((u) => [p.x, p.yb - cas.lb / 2 + cas.lb * u, 0.6]), { type: 'pen' })
  }
  await frame(page, 4)
  const traits = await E(page, () => window.__encre.strokes.filter((t) => !t.deleted && !t.erase && t.id > 0).length)
  // Le lasso : un PEIGNE, une dent par rangée de A, le dos à gauche (x ∈ [60, 80]).
  const xd = F_X0 + (cas.parRang - 1) * cas.pas + cas.la / 2 + 30
  const n = fRangees(cas)
  const som = [[60, F_YA - cas.dent]]
  for (let r = 0; r < n; r++) {
    const y = F_YA + r * cas.rang
    som.push([xd, y - cas.dent], [xd, y + cas.dent])
    if (r < n - 1) som.push([80, y + cas.dent], [80, y + cas.rang - cas.dent])
  }
  som.push([60, F_YA + (n - 1) * cas.rang + cas.dent], [60, F_YA - cas.dent])
  await choisirOutil(page, 'selection')
  const lp = contour(som, 14)
  const gl = await obstacle(page, lp)
  if (gl !== null) throw new Error(`le lasso ne va pas au canvas : ${gl}`)
  await geste(cdp, lp, { type: 'pen' })
  await frame(page, 3)
  const sel = (await etat(page)).selection
  const croix = Array.from({ length: cas.paires }, (_, i) => fPos(cas, i))
  const gene = await obstacle(page, croix.map((p) => [p.x, p.yb]))
  return { traits, sel, croix, gene }
}

async function scenarioFentes(page, cdp, mode, cas) {
  const { traits, sel, croix, gene } = await fPreparer(page, cdp, mode, cas)
  await fInstrumenter(page)
  const avant = await fFlux(page)
  // Le geste : la pointe sur A0, 8 pas jusqu'à B0, TENUE.
  const p0 = fPos(cas, 0)
  const k0 = await E(page, () => window.__bancF.w.raf.length)
  await geste(cdp, segment(p0.x, p0.ya, p0.x, p0.yb, 8, 0.6), { type: 'pen', sansRelache: true })
  await frame(page, 4)
  const depart = await E(page, ([k]) => {
    const { w } = window.__bancF
    const iv = w.raf.slice(k)
    return {
      fentes: w.fentes,
      fenteMax: w.fenteMax,
      rafMax: iv.length ? Math.max(...iv) : 0,
      glisses: window.__encre.strokes.filter((t) => !t.deleted && t.dragging).length,
    }
  }, [k0])
  const pendantFlux = await fFlux(page)
  await page.waitForTimeout(FONDU_MS)
  const pendant = await fCroisements(page, cas)
  // LE RELÂCHÉ, puis des clichés jusqu'à convergence (20 frames sans recuisson).
  // Les compteurs repartent de zéro AVANT : la première recuisson s'ouvre à la
  // frame qui suit le relâché, parfois avant qu'un `evaluate` n'arrive.
  await E(page, () => {
    const { w } = window.__bancF
    w.ouverts = 0
    w.bascules = 0
    w.tailles = []
    w.calme = 0
    w.t0 = performance.now()
  })
  await relacher(cdp, p0.x, p0.yb)
  const t0 = Date.now()
  const clichés = []
  let converge = false
  while (Date.now() - t0 < 30000) {
    clichés.push({ ms: Date.now() - t0, px: await fCroisements(page, cas) })
    if (await E(page, () => window.__bancF.w.calme >= 20)) {
      converge = true
      break
    }
  }
  await frame(page, 2)
  const final = await fCroisements(page, cas)
  const conv = await E(page, () => {
    const { w } = window.__bancF
    return { ouverts: w.ouverts, bascules: w.bascules, ms: w.bascules > 0 ? Math.round(w.fin - w.t0) : 0, tailles: w.tailles.slice(0, 6) }
  })
  const apresFlux = await fFlux(page)
  // Les croisements sous une poignée de la boîte (dessinée APRÈS le relâché).
  const poignees = Object.values((await E(page, () => window.__encre.poignees())) ?? {})
  const libre = (i) => poignees.every(([hx, hy]) => Math.max(Math.abs(hx - croix[i].x), Math.abs(hy - croix[i].yb)) > 18)
  // Le transitoire : le dernier cliché qui diffère de l'état convergé.
  let transitoire = 0
  for (const c of clichés) if (fEcart(c.px, final).n > 0) transitoire = c.ms
  const premier = fEcart(clichés[0].px, final)
  const tenue = fEcart(pendant, final, libre)
  const libres = croix.filter((_, i) => libre(i)).length
  await touche(page, 'Escape')
  return { traits, sel, gene, avant, depart, pendantFlux, conv, converge, apresFlux, clichés: clichés.length, premier, premierMs: clichés[0].ms, transitoire, tenue, libres }
}

/* ─────────────────────── la session V (A69, garde v2 AC1) ─────────────────────── */

/**
 * LE COÛT PENDANT LE GLISSEMENT (garde A69 v2, AC1). La fente laisse k fragments
 * — k draw calls de plus par frame, pendant tout le geste, en plus des k meshes
 * glissés. F tient la pointe immobile ; ici elle BOUGE : le document de F (k = 80
 * et k = 500 translucides entrelacés), la pointe posée sur A0, 12 px d'amorce, une
 * demi-seconde de stabilisation (le pic du départ — la fente, la tessellation des
 * glissés — est EXCLU, jugé acceptable), puis 60 `pointermove` espacés de 16 ms
 * (un aller-retour de 30 px). La page relève les intervalles de rAF pendant ces
 * 60 pas ; trois glissements par document (relâché et convergence entre deux),
 * médiane des p50 et des p95. Contre le TÉMOIN (qui ne fend rien), même
 * headless, même document : le RELATIF suffit (rendu logiciel, Air chargé — la
 * valeur absolue ne décrit pas la machine de Reda). Seuils de la garde : rien de
 * mesurable à k = 80, ≤ +2 ms au p95 à k = 500.
 */
const V_CAS = [F_CAS[0], F_CAS[2]]
const V_PAS = 60
const V_REPS = 3
const quantile = (xs, q) => {
  const t = [...xs].sort((u, v) => u - v)
  return t.length === 0 ? NaN : t[Math.min(t.length - 1, Math.floor(q * t.length))]
}
const mediane = (xs) => quantile(xs, 0.5)

async function mesurerGlisse(page, cdp, mode, cas) {
  const prep = await fPreparer(page, cdp, mode, cas)
  await E(page, () => {
    const X = window.__encre
    const f = X.stack.fieldFor(X.layers.activeId, 0)
    const v = { on: false, iv: [], rendu: [], acc: 0, calme: 0, f }
    // Le temps CPU de `renderer.render` par frame (soumission des draw calls) :
    // l'intervalle de rAF est plafonné par la vsync et ne voit un coût que s'il
    // fait rater une frame ; celui-ci croît avec le nombre de draw calls.
    // Enveloppé sur l'INSTANCE (OBSERVATION), toutes passes de la frame sommées.
    const r = X.app.renderer
    const rendre = Object.getPrototypeOf(r).render
    r.render = function (...a) {
      const t0 = performance.now()
      const out = rendre.apply(this, a)
      v.acc += performance.now() - t0
      return out
    }
    let t = performance.now()
    const boucle = () => {
      const n = performance.now()
      if (v.on) {
        v.iv.push(n - t)
        v.rendu.push(v.acc)
      }
      v.acc = 0
      t = n
      v.calme = f.job === null ? v.calme + 1 : 0
      requestAnimationFrame(boucle)
    }
    requestAnimationFrame(boucle)
    window.__bancV = v
  })
  const p0 = fPos(cas, 0)
  const reps = []
  for (let rep = 0; rep < V_REPS; rep++) {
    // A0 a glissé de 12 px à chaque répétition (aller-retour revenu à +12). Douze
    // et non cinq : sous le seuil de vrai déplacement, le glissement ne démarre
    // pas (mesuré : 0 glissé) et la fente tomberait DANS la mesure.
    const y0 = p0.ya + 12 * rep
    await geste(cdp, segment(p0.x, y0, p0.x, y0 + 12, 6, 0.6), { type: 'pen', sansRelache: true })
    await page.waitForTimeout(600)
    const flux = await E(page, () => {
      const { f } = window.__bancV
      let n = 0
      let vis = 0
      for (const [k, l] of f.entries) {
        if (!k.endsWith('T')) continue
        for (const e of l) {
          n++
          if (e.chunk.mesh.visible) vis++
        }
      }
      return { chunks: n, visibles: vis, glisses: window.__encre.strokes.filter((t) => !t.deleted && t.dragging).length }
    })
    await E(page, () => {
      window.__bancV.iv = []
      window.__bancV.rendu = []
      window.__bancV.on = true
    })
    for (let k = 1; k <= V_PAS; k++) {
      const y = y0 + 12 + (k <= V_PAS / 2 ? k : V_PAS - k)
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p0.x, y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
      await page.waitForTimeout(16)
    }
    const { iv, rendu } = await E(page, () => {
      window.__bancV.on = false
      return { iv: window.__bancV.iv.slice(1), rendu: window.__bancV.rendu.slice(1) }
    })
    await relacher(cdp, p0.x, y0 + 12)
    await E(page, async () => {
      const v = window.__bancV
      v.calme = 0
      for (let k = 0; k < 900 && v.calme < 20; k++) await new Promise((r) => requestAnimationFrame(r))
    })
    reps.push({ p50: quantile(iv, 0.5), p95: quantile(iv, 0.95), r50: quantile(rendu, 0.5), r95: quantile(rendu, 0.95), n: iv.length, flux })
  }
  await touche(page, 'Escape')
  return { prep, reps, p50: mediane(reps.map((r) => r.p50)), p95: mediane(reps.map((r) => r.p95)), r50: mediane(reps.map((r) => r.r50)), r95: mediane(reps.map((r) => r.r95)) }
}

/* ─────────────────────── la session L (A69, garde C1) ─────────────────────── */

/**
 * UNE SORTIE DE LOUPE PENDANT QU'UNE AUTRE LOUPE TIENT SA COUPURE (garde A69, C1).
 *
 * X (Stylo 50 %, vertical, ancre à 100 px du croisement) est PLUS ANCIEN que B
 * (Surligneur 45 %, horizontal, ancre à 950 px) ; R, de petits
 * Stylo 50 % plus récents que tout (soixante), ancres à moins de 75 px : ils restent au
 * champ et forment la TÊTE du flux. Seuils de loupe ABAISSÉS par l'URL
 * (`loupeHaut=600`, `loupeBas=200`, le réglage de `nombreDUrl`) : X doit rentrer
 * au champ à un zoom FAIBLE, où sa géométrie TIENT dans la tête — à ×500, elle
 * est tessellée trop fine, ouvre un chunk à elle, à son propre `order`, et le
 * cas ne se pose pas (mesuré). Plongée à ×8 sur le croisement X × B : X et B
 * sous loupe, aucun R. Puis ×2,1 (X encore sous loupe), et UN cran à ×1,9 : X
 * rend sa loupe (A = 190 < 200) et rentre au champ — dans la TÊTE, qui enjambe
 * la coupure de B, qui garde la sienne (A = 1 805) sans se recaler. Sans fente à l'insertion, X est dessiné APRÈS le
 * mesh de B, plus récent, et rejeté sous lui au croisement jusqu'à la recuisson
 * de la tête.
 *
 * Mesure, à CHAQUE frame des 30 qui suivent le retour : X est-il dessiné après
 * le mesh de B (zIndex de son chunk contre celui du mesh, même conteneur) ? Lu
 * sur l'état du champ — OBSERVATION. Et au pixel : le croisement au premier
 * cliché ≡ le croisement convergé.
 */
const L_CROIX = [1050, 400]

async function scenarioSortieLoupe(page, cdp, mode) {
  const { base } = await documentNeuf(page, mode, '&loupeHaut=600&loupeBas=200')
  if (mode === 'composite') await E(page, () => window.__encre.layerHooks.onAdd())
  await brosse(page, { titre: 'Stylo (p)', touche: '3', taille: 12, opacite: 0.5 })
  await tracer(page, cdp, Array.from({ length: 21 }, (_, k) => [L_CROIX[0], 300 + 200 * (k / 20) ** 2, 0.6]))
  const x = await dernierTrait(page)
  await brosse(page, { titre: 'Surligneur (h)', touche: '1', taille: 30, opacite: 0.45 })
  await tracer(page, cdp, Array.from({ length: 61 }, (_, k) => [100 + 1000 * (k / 60) ** 2, L_CROIX[1], 0.6]))
  const b = await dernierTrait(page)
  // R : 10 × 6 petits traits à droite du croisement, hors de lui (|dx|, |dy| < 75).
  // SOIXANTE : à cent, la tête recuite à ×8 n'avait plus les indices de X
  // (mesuré : 7 200 + 1 014 > 8 192) et X ouvrait un chunk à lui.
  await brosse(page, { titre: 'Stylo (p)', touche: '5', taille: 4, opacite: 0.5 })
  for (let i = 0; i < 60; i++) {
    const rx = L_CROIX[0] + 20 + (i % 10) * 5
    const ry = L_CROIX[1] - 60 + Math.floor(i / 10) * 12
    await geste(cdp, [0, 1, 2, 3].map((k) => [rx + k, ry, 0.6]), { type: 'pen' })
  }
  await frame(page, 4)
  const cible = await E(page, ([id, sx, sy]) => {
    const X = window.__encre
    const s = X.strokes[id]
    const [wx, wy] = X.camera.screenToWorld(sx, sy)
    return { id, i: 0, dx: wx - (s.originX + s.points[0] / s.drawZoom), dy: wy - (s.originY + s.points[1] / s.drawZoom) }
  }, [x.id, ...L_CROIX])
  const plonge = await poser(page, cible, 8, true, base)
  // Le champ AU REPOS : une recuisson en cours exclut la tête du routage d'`add`
  // (son instantané), et X ouvrirait un chunk à lui.
  const auRepos = () => E(page, async () => {
    const X = window.__encre
    const f = X.stack.fieldFor(X.layers.activeId, 0)
    let calme = 0
    for (let k = 0; k < 600 && calme < 10; k++) {
      await new Promise((r) => requestAnimationFrame(r))
      calme = f.job === null ? calme + 1 : 0
    }
  })
  await auRepos()
  // Juste AU-DESSUS du seuil de sortie de X (A = 210 > 200) : B se recale ICI,
  // au grand pas. Le cran suivant (×1,9) garde la même grille d'ancre pour B
  // (2^⌈log₂(1 280 / zoom)⌉ = 1 024 aux deux) : B ne se recale PAS, et seule
  // l'insertion de X décide de sa place — un saut ×8 → ×1,5 recalait B dans la
  // même frame, et la fente de B rangeait X par accident (mesuré).
  const avantSeuil = await poser(page, cible, 2.1, false, base)
  await auRepos()
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: W - 8, y: H - 8, button: 'none', buttons: 0, pointerType: 'mouse' })
  // Le retour d'UN coup ; les 30 frames qui suivent sont relevées PAR LA PAGE
  // (rAF), pendant que le banc prend le premier cliché sans attendre.
  const zoom = await E(page, ([xId, bId]) => {
    const X = window.__encre
    const cam = X.camera
    const f = X.stack.fieldFor(X.layers.activeId, 0)
    // LA RECUISSON SUSPENDUE pendant l'observation (sur l'INSTANCE du champ, rendue
    // après) : libre, elle répare la tête dans la frame même (61 traits à ×1,5) et
    // masque la place donnée à l'insertion — ce que ne garantit ni une tête
    // lourde, ni un VOL entre repères (A36), où `maintain` est coupé de bout en
    // bout. Le banc mesure la PLACE, pas la vitesse de la réparation (leçon n°44 :
    // figer le travail de fond pour voir un transitoire).
    f.maintain = () => {}
    // LE ROUTAGE, relevé À L'INSERTION (garde A69 v2, AC2) : une fente réussie
    // laisse X seul dans son entrée, exactement comme si X avait ouvert un chunk à
    // lui — l'oracle ci-dessous ne distinguerait pas les deux. On relève donc,
    // au retour même d'`add` et avant toute fente, l'entrée où X est tombé : une
    // tête PEUPLÉE dont la plage dépasse son `order` (le cas C1), ou non.
    const proto = Object.getPrototypeOf(f)
    window.__bancLRoute = null
    f.add = function (s, geo, detail, fade) {
      proto.add.call(this, s, geo, detail, fade)
      if (s.id === xId && window.__bancLRoute === null) {
        const e = this.byStroke.get(xId)?.entry
        window.__bancLRoute = e === undefined ? { n: 0, lastOrder: -1, xOrder: s.order } : { n: e.slots.size, lastOrder: e.lastOrder, xOrder: s.order }
      }
    }
    cam.zoomAtDirect(cam.viewW / 2, cam.viewH / 2, 1.9 / cam.zoom)
    const frames = []
    window.__bancL = frames
    const releve = () => {
      const sx = X.strokes[xId]
      const sb = X.strokes[bId]
      const loc = f.byStroke.get(xId)
      const zx = loc ? loc.entry.chunk.mesh.zIndex : null
      const zb = sb.mesh !== null && sb.loupe ? sb.mesh.zIndex : null
      frames.push({ xLoupe: sx.loupe, bLoupe: sb.loupe, apres: zx !== null && zb !== null && loc.entry.chunk.mesh.parent === sb.mesh.parent && zx > zb,
        place: loc ? `X dans [${loc.entry.firstOrder}..${loc.entry.lastOrder}] (${loc.entry.slots.size} traits)` : 'X hors champ' })
      if (frames.length < 30) requestAnimationFrame(releve)
      else {
        delete f.maintain
        delete f.add
      }
    }
    requestAnimationFrame(releve)
    return cam.zoom
  }, [x.id, b.id])
  const img = decoderPng(await page.screenshot({ type: 'png', clip: { x: W / 2 - 1, y: H / 2 - 1, width: 3, height: 3 } }))
  const premier = [0, 1, 2].map((c) => Math.round([...Array(9).keys()].reduce((t, i) => t + img.px[i * img.bpp + c], 0) / 9))
  await page.waitForFunction(() => window.__bancL.length >= 30, null, { timeout: 20000 })
  const obs = { zoom, frames: await E(page, () => window.__bancL), route: await E(page, () => window.__bancLRoute) }
  await page.waitForTimeout(1500)
  const final = await sonde(page, cdp)
  const loupesPlonge = { x: plonge.loupes.includes(x.id), b: plonge.loupes.includes(b.id), autres: plonge.loupes.length,
    xSeuil: avantSeuil.loupes.includes(x.id), bSeuil: avantSeuil.loupes.includes(b.id) }
  return { plonge, loupesPlonge, obs, premier, final }
}

/* ─────────────────────── la session A (A69, garde C2) ─────────────────────── */

/**
 * ARRANGER PENDANT UNE SALVE DE FLÈCHES (garde A69, C2) — et pourquoi, AUJOURD'HUI,
 * ce chemin n'existe pas au clavier.
 *
 * T (Surligneur 45 %, horizontal, ancien) croisé par S (Stylo 50 %, vertical,
 * récent). S sélectionné d'un TAP hors de T (un lasso le prendrait à cheval et
 * découperait T) ; une flèche ouvre la salve — S QUITTE le champ pour son mesh.
 * Si ⌘[ arrivait PENDANT la salve, le mesh de S changerait de place
 * (`rangerMesh`) et devrait changer de profondeur avec elle
 * (`replacerApresOrdre`) — sinon il écrirait celle de son ancien rang, devant T,
 * et T serait rejeté au croisement.
 *
 * MESURÉ (01/10) : la touche ⌘ SEULE referme la salve (« toute autre touche »,
 * `main.ts`) avant que `[` n'arrive ; les autres écrivains d'`order` sont refusés
 * pendant un geste (`gestureActive`, `pasEnGlissement` de l'API) ou n'ont lieu
 * qu'au chargement (compaction). La session GARDE cette prémisse : le jour où ⌘
 * ne refermera plus la salve, son premier cas tombe, et l'oracle au pixel juge
 * alors le vrai chemin. Le correctif reste dans la porte (C3), pour ColorDrop T4.
 */
const A_CROIX = [640, 400]

async function scenarioArranger(page, cdp, mode) {
  await documentNeuf(page, mode)
  if (mode === 'composite') await E(page, () => window.__encre.layerHooks.onAdd())
  await brosse(page, { titre: 'Surligneur (h)', touche: '1', taille: 30, opacite: 0.45 })
  await tracer(page, cdp, Array.from({ length: 31 }, (_, k) => [400 + 480 * (k / 30) ** 2, A_CROIX[1], 0.6]))
  const t = await dernierTrait(page)
  await brosse(page, { titre: 'Stylo (p)', touche: '3', taille: 12, opacite: 0.5 })
  await tracer(page, cdp, Array.from({ length: 21 }, (_, k) => [A_CROIX[0], 320 + 160 * (k / 20) ** 2, 0.6]))
  const sTrait = await dernierTrait(page)
  await choisirOutil(page, 'selection')
  await geste(cdp, [[A_CROIX[0], 340, 0.6]], { type: 'pen' })
  await frame(page, 3)
  const sel = await E(page, () => window.__encre.state().selection)
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: W - 8, y: H - 8, button: 'none', buttons: 0, pointerType: 'mouse' })
  const glisse = (id) => E(page, (i) => window.__encre.strokes[i].dragging === true, id)
  // La salve : UNE flèche (1 px écran à droite), puis ⌘[ — sans attendre.
  await E(page, () => document.activeElement?.blur())
  await page.keyboard.press('ArrowRight')
  const salve = await glisse(sTrait.id)
  await page.keyboard.down('Meta')
  const apresMeta = await glisse(sTrait.id)
  await page.keyboard.press('BracketLeft')
  const etatSalve = await E(page, ([sId, tId]) => {
    const X = window.__encre
    const s = X.strokes[sId]
    const uDepth = s.mesh?.shader?.resources?.grainMesh?.uniforms?.uDepth ?? null
    return { glisse: s.dragging === true, sOrder: s.order, tOrder: X.strokes[tId].order, uDepth, attendu: 1 - (s.order + 1) * 8e-7 }
  }, [sTrait.id, t.id])
  await page.keyboard.up('Meta')
  await frame(page, 2)
  const pixel = async () => {
    const img = decoderPng(await page.screenshot({ type: 'png', clip: { x: A_CROIX[0], y: A_CROIX[1] - 1, width: 3, height: 3 } }))
    return [0, 1, 2].map((c) => Math.round([...Array(9).keys()].reduce((v, i) => v + img.px[i * img.bpp + c], 0) / 9))
  }
  const pendant = await pixel()
  // Après la salve (500 ms) : S rendu au champ à son nouveau rang.
  await page.waitForTimeout(900)
  await frame(page, 4)
  const final = await pixel()
  await touche(page, 'Escape')
  return { sel, salve, apresMeta, etatSalve, pendant, final }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC « UN TRAIT TRANSLUCIDE GARDE SON OPACITÉ AU ZOOM » (constat Reda 01/10)', async (j) => {
  j.note(`build testé ${URL_TESTE} · témoin ${URL_TEMOIN ?? '—'} · modes ${MODES.join(', ')}`)
  const { page, cdp, fermer, erreurs } = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
  try {
    /* ═════ SESSION R — le scénario de Reda (composite, gomme, opaque) ═════ */
    if (SESSIONS.has('R')) {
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

    /* ═════ SESSION C — ancien sous loupe × récent au champ (A69) ═════ */
    for (const mode of SESSIONS.has('C') ? MODES : []) {
      for (const cas of CROIX) {
        const c = await scenarioCroix(page, cdp, mode, cas)
        j.cas(`C[${mode}] · ${cas.nom} — prémisse : régime MIXTE atteint (l'ancien sous loupe, aucun des récents)`,
          `≥ 1 cran mixte · composite ${mode === 'composite'}`,
          `crans mixtes ${c.mixte.map((m) => '×' + m.etat.zoom.toExponential(0)).join(' ') || 'aucun'} · composite ${c.composite}`,
          c.mixte.length >= 1 && c.composite === (mode === 'composite'))
        if (c.memeChunk !== null && mode !== 'legacy') {
          j.cas(`C[${mode}] · ${cas.nom} — prémisse de forme : le plus ancien, l'ancien et le récent dans UN chunk du flux à ×1`,
            'un chunk', c.memeChunk ? 'un chunk' : 'chunks distincts', c.memeChunk)
        }
        const v = verdictZone(c.rel, TOL_RVB)
        j.cas(`C[${mode}] · ${cas.nom} — le croisement est celui de ×1 à tous les crans et au retour`, `≤ ${TOL_RVB}/255`,
          `pire ${v.pire} (${v.pireOu}) · ${v.lignes.join(' ')}`, v.ok)
      }
    }

    /* ═════ SESSION G — glissement d'une multi-sélection translucide (A69) ═════ */
    for (const mode of SESSIONS.has('G') ? MODES : []) {
      const gl = await scenarioGlisse(page, cdp, mode)
      j.cas(`G[${mode}] · prémisse : ${gl.avecGomme ? 'composite, une bande gardée, ' : ''}6 encres ; S, S2${gl.avecGomme ? ' et la bande' : ''} sélectionnés et EN GLISSEMENT pointe tenue (ni O, ni P, ni N, ni Q)`,
        `${gl.avecGomme ? 'composite · 1 bande · ' : ''}6 encres · sélection ${gl.avecGomme ? 3 : 2} · glissés ${mode === 'legacy' ? 0 : gl.avecGomme ? 3 : 2}`,
        `${JSON.stringify(gl.doc)} · sélection ${gl.sel} · glissés ${gl.glisses}`,
        gl.doc.encres === 6 && gl.doc.bandes === (gl.avecGomme ? 1 : 0) && gl.doc.composite === gl.avecGomme &&
          gl.sel === (gl.avecGomme ? 3 : 2) && gl.glisses === (mode === 'legacy' ? 0 : gl.avecGomme ? 3 : 2))
      j.cas(`G[${mode}] · prémisse : les sondes sont sur le CANVAS et loin de la boîte de sélection (poignées et traits du cadre), pointe tenue et relâché`,
        'libres · 0 sur le cadre', `${gl.genePendant ?? 'libres'} · ${gl.geneApres ?? 'libres'} · ${gl.sousPoignee} sur le cadre`,
        gl.genePendant === null && gl.geneApres === null && gl.sousPoignee === 0)
      if (mode !== 'legacy') {
        j.cas(`G[${mode}] · prémisse de forme : le chunk du flux de S porte O (plus ancien), S2 et P (plus récents) — sans fente, O passerait après S`,
          'enjambé · P dedans', `${gl.enjambe.enjambe ? 'enjambé' : 'non'} · ${gl.enjambe.pDedans ? 'P dedans' : 'P ailleurs'}`, gl.enjambe.enjambe && gl.enjambe.pDedans)
        j.cas(`G[${mode}] · prémisse de forme (C4) : la fente a RECOPIÉ P dans une entrée neuve, le chunk d'origine vit encore, et aucune recuisson n'a basculé jusqu'à la fin des sondes`,
          'entrée neuve · origine vivante · même entrée sondée · 0 bascule',
          `${gl.fente.neuve ? 'entrée neuve' : 'PAS d’entrée neuve'} · ${gl.fente.avantVivant ? 'origine vivante' : 'origine morte'} · ${gl.copieSondee.meme ? 'même entrée sondée' : 'entrée REMPLACÉE'} · ${gl.copieSondee.bascules} bascule(s)`,
          gl.fente.neuve && gl.fente.avantVivant && gl.copieSondee.meme && gl.copieSondee.bascules === 0)
      }
      {
        const eCorps = ecartSondes({ corpsP: gl.pendantP.corpsP, croixPQ: gl.pendantP.croixPQ }, gl.avantP)
        const eCroix = ecartSondes(gl.pendantP, gl.apresP)
        j.cas(`G[${mode}] · C4/AC3 — P, hors sélection et ${mode === 'legacy' ? 'resté tel quel' : 'RECOPIÉ par la fente'} : corps et croisement avec Q (plus récent) pointe tenue ≡ avant le geste, croisements S×P et S2×P pointe tenue ≡ relâché`,
          `≤ ${TOL_RVB}/255`,
          `corps et P×Q ${eCorps} (avant ${fmtSondes(gl.avantP)} | tenue corpsP ${gl.pendantP.corpsP.join(',')} · croixPQ ${gl.pendantP.croixPQ.join(',')}) · croisements ${eCroix} · tenue ${fmtSondes(gl.pendantP)} | relâché ${fmtSondes(gl.apresP)}`,
          eCorps <= TOL_RVB && eCroix <= TOL_RVB)
      }
      if (gl.avecGomme) {
        const fond = rgb(await E(page, () => window.__encre.stack.background.color))
        const papierTrou = Math.max(...gl.apres.trou.map((v, c) => Math.abs(v - fond[c])))
        j.cas(`G[${mode}] · prémisse : la morsure est un TROU (papier) au relâché`, '≤ 12/255 du papier', `${gl.apres.trou.join(',')} (écart ${papierTrou})`, papierTrou <= 12)
      }
      const e = ecartSondes(gl.pendant, gl.apres)
      j.cas(`G[${mode}] · pointe TENUE ≡ relâché, au pixel (corps S et S2, ${gl.avecGomme ? 'trou de gomme, ' : ''}croisements avec N plus récent et O plus ancien)`, `≤ ${TOL_RVB}/255`,
        `écart ${e} · pendant ${fmtSondes(gl.pendant)} | relâché ${fmtSondes(gl.apres)}`, e <= TOL_RVB)
      const eZ = ecartSondes(gl.annule, gl.avant)
      j.cas(`G[${mode}] · ⌘Z rend les pixels d'avant le glissement`, `≤ ${TOL_RVB}/255`,
        `écart ${eZ} · avant ${fmtSondes(gl.avant)} | ⌘Z ${fmtSondes(gl.annule)}`, eZ <= TOL_RVB)
    }

    /* ═════ SESSION F — convergence après le relâché d'une sélection entrelacée (garde A69, B1 · C5) ═════ */
    for (const mode of SESSIONS.has('F') ? MODES.filter((m) => m !== 'legacy') : []) {
      for (const cas of F_CAS) {
        const r = await scenarioFentes(page, cdp, mode, cas)
        j.cas(`F[${mode}] · ${cas.nom} — prémisse : ${2 * cas.paires} traits, ${cas.paires} sélectionnés et EN GLISSEMENT, croisements sur le canvas`,
          `${2 * cas.paires} · ${cas.paires} · ${cas.paires} · libres`,
          `${r.traits} · ${r.sel} · ${r.depart.glisses} · ${r.gene ?? 'libres'}`,
          r.traits === 2 * cas.paires && r.sel === cas.paires && r.depart.glisses === cas.paires && r.gene === null)
        j.cas(`F[${mode}] · ${cas.nom} — pointe TENUE ≡ convergé, aux croisements hors poignées`,
          `0 croisement > ${TOL_RVB}/255 (sur ≥ ${Math.ceil(cas.paires / 2)} libres)`,
          `${r.tenue.n} (pire ${r.tenue.pire}) sur ${r.libres} libres`,
          r.tenue.n === 0 && r.libres >= Math.ceil(cas.paires / 2))
        const fragments = r.pendantFlux.n - r.avant.n
        const parFragment = fragments > 0 ? Math.round((r.pendantFlux.octets - r.avant.octets) / fragments) : 0
        // La DURÉE se relève sans seuil : en headless (rendu logiciel, Air chargé)
        // elle ne décrit pas la machine de Reda ; les OCTETS, eux, sont exacts.
        j.cas(`F[${mode}] · ${cas.nom} — C5 : fragments taillés au plus juste (la durée de la fente est relevée)`,
          `< 61 440 o par fragment (l'ancien plancher)`,
          `fente la plus longue ${r.depart.fenteMax.toFixed(2)} ms (${r.depart.fentes} passe(s) > 0,05 ms) · flux ${r.avant.n} → ${r.pendantFlux.n} chunks (+${fragments}), ${(r.avant.octets / 1024).toFixed(0)} → ${(r.pendantFlux.octets / 1024).toFixed(0)} Ko (${parFragment} o par fragment) · rAF max au départ ${r.depart.rafMax.toFixed(1)} ms`,
          fragments === 0 || parFragment < 61440)
        j.cas(`F[${mode}] · ${cas.nom} — B1 : recuissons du relâché jusqu'à convergence, flux recollé`,
          `≤ ${F_JOBS_MAX} · convergé · flux ≤ ${r.avant.n + 2} chunks`,
          `${r.conv.ouverts} ouverte(s), ${r.conv.bascules} bascule(s), dernière à +${r.conv.ms} ms (tailles ${r.conv.tailles.join(',')}) · ${r.converge ? 'convergé' : 'PAS convergé en 30 s'} · flux ${r.avant.n} → ${r.pendantFlux.n} → ${r.apresFlux.n} chunks`,
          r.converge && r.conv.ouverts <= F_JOBS_MAX && r.apresFlux.n <= r.avant.n + 2)
        j.cas(`F[${mode}] · ${cas.nom} — B1 au pixel : le transitoire du relâché (croisements ≠ leur état convergé) s'éteint vite`,
          `≤ ${F_TRANSITOIRE_MS} ms`,
          `${r.premier.n}/${cas.paires} croisements ≠ final au 1er cliché (+${r.premierMs} ms, pire ${r.premier.pire}) · dernier cliché ≠ final à +${r.transitoire} ms · ${r.clichés} clichés`,
          r.converge && r.transitoire <= F_TRANSITOIRE_MS)
      }
    }

    /* ═════ SESSION V — le coût PENDANT le glissement (garde A69 v2, AC1) ═════ */
    if (SESSIONS.has('V')) {
      const mode = MODES.includes('direct') ? 'direct' : MODES[0]
      // ALTERNÉ (ABAB, garde A69 v3) : testé puis témoin à CHAQUE document, pour
      // qu'une dérive de charge de l'Air pèse sur les deux côtés et non sur un seul.
      const teste = []
      let temoin = null
      const t = URL_TEMOIN !== null ? await ouvrir({ base: URL_TEMOIN, query: '?seed=1', w: W, h: H }) : null
      try {
        if (t !== null) temoin = []
        for (const cas of V_CAS) {
          teste.push(await mesurerGlisse(page, cdp, mode, cas))
          if (t !== null) temoin.push(await mesurerGlisse(t.page, t.cdp, mode, cas))
        }
      } finally {
        if (t !== null) await t.fermer()
      }
      const fmtV = (m) => `rAF p50 ${m.p50.toFixed(1)} · p95 ${m.p95.toFixed(1)} ms (${m.reps.map((r) => `${r.p50.toFixed(1)}/${r.p95.toFixed(1)}`).join(' ')}) · render p50 ${m.r50.toFixed(2)} · p95 ${m.r95.toFixed(2)} ms ; ${m.reps[0].n} frames ; flux ${m.reps[0].flux.chunks} chunks dont ${m.reps[0].flux.visibles} visibles, ${m.reps[0].flux.glisses} glissés`
      V_CAS.forEach((cas, i) => {
        const m = teste[i]
        const k = cas.paires
        j.cas(`V[${mode}] · k = ${k} — prémisse : ${2 * k} traits, ${k} sélectionnés et EN GLISSEMENT pendant les ${V_PAS} pas`,
          `${2 * k} · ${k} · ${k}`, `${m.prep.traits} · ${m.prep.sel} · ${m.reps.map((r) => r.flux.glisses).join('/')}`,
          m.prep.traits === 2 * k && m.prep.sel === k && m.reps.every((r) => r.flux.glisses === k))
        if (temoin === null) {
          j.nonJoue(`V[${mode}] · k = ${k} — intervalle de rAF pendant le glissement, contre le témoin`, `ENCRE_URL_TEMOIN absent — relevé seul : ${fmtV(m)}`)
          return
        }
        const t = temoin[i]
        const d95 = m.p95 - t.p95
        const d50 = m.p50 - t.p50
        const dr95 = m.r95 - t.r95
        // L'ORACLE juge le temps CPU de `renderer.render` (garde A69 v3) : l'intervalle
        // de rAF est plafonné par la vsync et ne voit aucun surcoût sous ~14 ms par
        // frame (à k = 500, Δp95 rAF négatif avec 414 draw calls de plus = du bruit).
        // k = 80 : « rien de mesurable » = deux pas de l'horloge (performance.now est
        // arrondie à 0,1 ms) ; k = 500 : le seuil de la garde, +2 ms.
        const seuilRender = k <= 80 ? 0.2 : 2
        j.cas(`V[${mode}] · k = ${k} — temps de RENDU PENDANT le glissement (60 pas), contre le témoin (alterné)`,
          `Δrender p95 ≤ +${seuilRender} ms${k <= 80 ? ' (rien de mesurable)' : ''}`,
          `Δrender p95 ${dr95 >= 0 ? '+' : ''}${dr95.toFixed(2)} ms · testé ${fmtV(m)} | témoin ${fmtV(t)}`,
          dr95 <= seuilRender)
        // Critère SECONDAIRE : aucune frame perdue (l'intervalle de rAF ne bouge pas).
        const seuilRaf = k <= 80 ? 1 : 2
        j.cas(`V[${mode}] · k = ${k} — aucune frame perdue pendant le glissement (intervalle de rAF), contre le témoin`,
          `Δp95 ≤ +${seuilRaf} ms`,
          `Δp50 ${d50 >= 0 ? '+' : ''}${d50.toFixed(1)} · Δp95 ${d95 >= 0 ? '+' : ''}${d95.toFixed(1)} ms`,
          d95 <= seuilRaf)
      })
    }

    /* ═════ SESSION L — sortie de loupe pendant qu'une autre loupe tient sa coupure (garde A69, C1) ═════ */
    for (const mode of SESSIONS.has('L') ? MODES.filter((m) => m !== 'legacy') : []) {
      const l = await scenarioSortieLoupe(page, cdp, mode)
      const premiere = l.obs.frames[0]
      j.cas(`L[${mode}] · prémisse : à ×8 (seuils abaissés), X et B sous loupe et AUCUN R ; encore tous deux à ×2,1 ; au cran ×1,9, X rend sa loupe, B garde la sienne`,
        'X ᴸ · B ᴸ · 2 loupes · ×2,1 : X ᴸ B ᴸ · X sorti · B gardé',
        `${l.loupesPlonge.x ? 'X ᴸ' : 'X champ'} · ${l.loupesPlonge.b ? 'B ᴸ' : 'B champ'} · ${l.loupesPlonge.autres} loupe(s) · ×2,1 : ${l.loupesPlonge.xSeuil ? 'X ᴸ' : 'X champ'} ${l.loupesPlonge.bSeuil ? 'B ᴸ' : 'B champ'} · ${premiere.xLoupe ? 'X encore ᴸ' : 'X sorti'} · ${premiere.bLoupe ? 'B gardé' : 'B rendu'} (×${l.obs.zoom.toFixed(2)})`,
        l.loupesPlonge.x && l.loupesPlonge.b && l.loupesPlonge.autres === 2 && l.loupesPlonge.xSeuil && l.loupesPlonge.bSeuil && !premiere.xLoupe && premiere.bLoupe)
      const rt = l.obs.route
      j.cas(`L[${mode}] · prémisse de routage (AC2), relevée au retour d'add, avant toute fente : X est rangé dans une tête PEUPLÉE dont la plage dépasse son order`,
        'traits > 1 · lastOrder > order de X',
        rt === null ? 'X jamais inséré' : `${rt.n} trait(s) · lastOrder ${rt.lastOrder} / order de X ${rt.xOrder}`,
        rt !== null && rt.n > 1 && rt.lastOrder > rt.xOrder)
      const n = l.obs.frames.filter((fr) => fr.apres).length
      j.cas(`L[${mode}] · C1 : X, rentré au champ, n'est JAMAIS dessiné après le mesh de B (plus récent) — 30 frames après le retour`,
        '0 frame', `${n} frame(s) sur 30 (${l.obs.frames.map((fr) => (fr.apres ? '✗' : '·')).join('')}) · 1re frame : ${premiere.place}`, n === 0)
      const e = Math.max(...l.premier.map((v, c) => Math.abs(v - l.final[c])))
      j.cas(`L[${mode}] · C1 au pixel : le croisement X × B au premier cliché ≡ convergé`, `≤ ${TOL_RVB}/255`,
        `écart ${e} · premier ${l.premier.join(',')} | convergé ${l.final.join(',')}`, e <= TOL_RVB)
    }

    /* ═════ SESSION A — Arranger pendant une salve de flèches (garde A69, C2) ═════ */
    for (const mode of SESSIONS.has('A') ? MODES.filter((m) => m !== 'legacy') : []) {
      const r = await scenarioArranger(page, cdp, mode)
      const es = r.etatSalve
      j.cas(`A[${mode}] · prémisse : S seul sélectionné, la flèche ouvre la salve, ⌘[ le passe SOUS T`,
        'sélection 1 · salve ouverte · order S < order T',
        `sélection ${r.sel} · ${r.salve ? 'salve ouverte' : 'PAS de salve'} · S ${es.sOrder} / T ${es.tOrder}`,
        r.sel === 1 && r.salve && es.sOrder < es.tOrder)
      j.cas(`A[${mode}] · C2 inatteignable au clavier : la touche ⌘ SEULE referme la salve (S rendu au champ avant que [ n'arrive)`,
        'salve refermée par ⌘', r.apresMeta ? 'salve ENCORE ouverte sous ⌘ — C2 devient atteignable' : 'salve refermée par ⌘', !r.apresMeta)
      // Les deux oracles du VRAI chemin, joués seulement s'il existe (salve encore
      // ouverte sous ⌘[). Salve refermée, S est démonté par Arranger HORS geste
      // et remonté par la file, avec le fondu de naissance : la sonde juste après
      // ⌘[ lirait ce fondu (81/255 mesuré, témoin compris — signalé, pas d'A69).
      if (es.glisse) {
        j.cas(`A[${mode}] · C2 : le mesh de S porte la profondeur de son NOUVEL order`,
          `uDepth = depthFor(${es.sOrder})`, `${es.uDepth} (attendu ${es.attendu})`,
          es.uDepth !== null && Math.abs(es.uDepth - es.attendu) < 1e-9)
        const e = Math.max(...r.pendant.map((v, c) => Math.abs(v - r.final[c])))
        j.cas(`A[${mode}] · C2 au pixel : le croisement S × T sous la salve ≡ après la salve (T glace S)`, `≤ ${TOL_RVB}/255`,
          `écart ${e} · sous la salve ${r.pendant.join(',')} | après ${r.final.join(',')}`, e <= TOL_RVB)
      }
    }

    /* ═════ SESSION M — la matrice ═════ */
    for (const mode of SESSIONS.has('M') ? MODES : []) {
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
  // Le témoin est le build d'AVANT A69 (580c735 ou plus ancien) : le croisement à
  // trois translucides et le glissement y DOIVENT tomber. (Les contre-preuves
  // d'A68 — le marqueur de Reda, la matrice — tombaient sur le build d'avant
  // A68 ; elles sont vertes sur 580c735, où ce banc a été étendu : leur rouge
  // est consigné au commit d'A68.)
  if (URL_TEMOIN === null) {
    j.nonJoue('T · témoin (le build d’avant) : croisement et glissement DOIVENT y tomber', 'ENCRE_URL_TEMOIN absent — servir l’arbre de base à part et le passer')
    return
  }
  const t = await ouvrir({ base: URL_TEMOIN, query: '?seed=1', w: W, h: H })
  try {
    const c = await scenarioCroix(t.page, t.cdp, 'direct', CROIX[2])
    const v = verdictZone(c.rel, TOL_RVB)
    j.cas(`CP · témoin : ${CROIX[2].nom} — croisement identique à ×1`, `≤ ${TOL_RVB}/255`,
      `pire ${v.pire} (${v.pireOu}) · ${v.lignes.join(' ')}`, v.ok, { contrePreuve: true })
    const gl = await scenarioGlisse(t.page, t.cdp, 'composite')
    const e = ecartSondes(gl.pendant, gl.apres)
    j.cas('CP · témoin : glissement composite, pointe tenue ≡ relâché', `≤ ${TOL_RVB}/255`,
      `écart ${e} · pendant ${fmtSondes(gl.pendant)} | relâché ${fmtSondes(gl.apres)}`, e <= TOL_RVB, { contrePreuve: true })
  } finally {
    await t.fermer()
  }
})
