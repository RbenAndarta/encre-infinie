/**
 * BANC DU RENDU DE L'APLAT (pot de peinture, tranche T3).
 *
 * ⚠️ CE QU'IL MESURE, ET OÙ IL LE LIT. L'oracle est ANALYTIQUE et écrit À PART :
 * pour chaque pixel de la CAPTURE D'ÉCRAN (le framebuffer que Chrome présente,
 * pas un extract du stage — leçon n°85 et constat n°23), le centre du pixel est
 * ramené dans le repère local de l'aplat par l'affine écran → nœud que la
 * caméra rend (`ecranVersNoeud`, relue au moment de la mesure — n°46), et la
 * règle PAIR-IMPAIR sur les anneaux du DOCUMENT dit « dedans » ou « dehors ».
 * Deux grandeurs, et c'est la FORME qu'elles mesurent (leçon n°133) :
 *  - FAUX : les pixels à plus de `marge` px écran de tout bord dont la couleur
 *    contredit l'oracle (aplat attendu, autre chose vu — ou l'inverse). Zéro
 *    exigé : un trou manquant, une facette, une fente entre triangles, un bord
 *    déplacé de plus d'un pixel y rougissent tous ;
 *  - AIRE : la couverture mesurée par FRACTION de couleur (papier → aplat,
 *    antialiasing compris) contre le nombre de centres de pixels dedans,
 *    à ±0,5 %.
 * La référence de fond est le PAPIER DU DOCUMENT (`stack.background.color`),
 * jamais un coin d'écran (leçon n°131). Les pixels couverts par l'interface
 * (`elementFromPoint` ≠ le canvas) sont écartés.
 *
 * ═══ LES SESSIONS ═══
 *  A. Un aplat à trou, document à UN calque neutre (chemin DIRECT) : ×1, ×10³,
 *     ×10⁵ au coin d'ORIGINE (la loupe se pose sur le sommet le plus lointain),
 *     ×10⁹ ; une seule triangulation pour tout ; PNG ≡ écran ; vignette ;
 *     annuler → blanc → rétablir identique (leçon n°41).
 *  B. L'ordre avec les traits (profondeur = `order`, flux translucide) : traits
 *     opaques et translucides plus anciens et plus récents, en direct PUIS en
 *     composite, à ×1, sous loupe de l'aplat seule (×5 000), à ×10⁹ ; une gomme
 *     pixel plus récente le troue, un aplat plus récent que la gomme ne l'est pas.
 *  C. Dans un ÉTAGE : un aplat posé à ×5·10¹⁰ (nœud ≠ 0), vu à ×10⁶ de plus.
 *  D. En TUILES (champ lointain, `?seed=8000`, ×0,02) et, à pose égale, en chunks.
 *  E. `?legacy=1` : l'aplat en mesh individuel, ordre peintre, loupe à ×10⁹.
 *  F. Le GLISSER : huit étapes, l'aplat suit la pointe sans fondu, et revient au
 *     champ au relâché sans clignoter (leçon n°47).
 *  G. Le COMPTE d'aplats vivants que lisent les tuiles (garde T3) : huit aplats
 *     dans `?seed=800000`, dont les tuiles sont ÉCHANTILLONNÉES « 1 sur 4 » à
 *     ×0,02 — entiers à la pose, absents après ⌘Z ×8, entiers après ⇧⌘Z ×8 ;
 *     le compte confronté au document à chaque porte (copie et suppression de
 *     calque comprises). G′ : import d'un `.encre` et rechargement.
 *  H. Un aplat que la triangulation ne sait pas remplir (sommets alignés) n'est
 *     pas remis en file à chaque frame d'un pan.
 *
 * ROUGE sur le témoin (T2 : l'aplat est au document, rien ne le rend).
 * CONTRE-PREUVE n°1 (hors code) : l'oracle rejoué sur une géométrie décalée de
 * 3 px de dessin doit trouver des faux. Les sabotages du code se jouent à part
 * (crochet des tuiles qui rend toujours 0, résurrection qui oublie le compte :
 * G rougit ; le patch T3 d'avant la correction : H rougit).
 *
 * Headless OBLIGATOIRE ; `ENCRE_URL` obligatoire (le harnais refuse 5173 et 4180).
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, relacher } from './harnais.mjs'
import { bougerPointe, choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
const W = 1280
const H = 800

/* ─────────────── la géométrie d'essai, ANNONCÉE avant toute mesure ─────────────── */

/** Aplat A : 400 × 300 px de dessin, percé d'un trou de 100 × 100 — monde
 * [−200, 200] × [−150, 150], trou [−50, 50]², bande de 100 px de chaque côté. */
const A = {
  anneaux: [0, 0, 400, 0, 400, 300, 0, 300, 150, 100, 250, 100, 250, 200, 150, 200],
  debuts: [0, 4, 8],
  ox: -200,
  oy: -150,
  couleur: '#1f6fd6',
}
/** Aplat de l'étage, posé « ici » (px d'écran du moment, centrés sur la vue). */
const D = {
  anneaux: [-300, -200, 300, -200, 300, 200, -300, 200, -100, -100, 100, -100, 100, 100, -100, 100],
  debuts: [0, 4, 8],
  couleur: '#c21fd6',
}
/** Aplat des tuiles : 8 000 × 6 000 monde, trou de 3 000², loin du semis (±9 000). */
const T = {
  anneaux: [0, 0, 8000, 0, 8000, 6000, 0, 6000, 2500, 1500, 5500, 1500, 5500, 4500, 2500, 4500],
  debuts: [0, 4, 8],
  ox: 16000,
  oy: -3000,
  couleur: '#c21fd6',
}

/* ─────────────────────────────── l'instrument ─────────────────────────────── */

function decoderPng(buf) {
  // Le décodeur de `banc-zoom-profond.mjs`, recopié (ce banc-là joue au chargement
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
const pixel = (img, x, y) => {
  const i = (Math.round(y) * img.w + Math.round(x)) * img.bpp
  return [img.px[i], img.px[i + 1], img.px[i + 2]]
}
const rgb = (hex) => {
  const v = parseInt(hex.replace('#', ''), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
const melange = (src, dst, a) => [0, 1, 2].map((k) => src[k] * a + dst[k] * (1 - a))
/**
 * `vu` est-il un mélange de `src` SUR `dst` — pour UNE opacité commune aux trois
 * canaux, dans ]0,2 ; 0,98[ ? C'est la question « ce translucide glace-t-il
 * l'aplat, ou le papier ? », posée sans présumer de l'opacité EFFECTIVE : le mesh
 * d'un trait sous loupe porte son opacité en direct et s'auto-recouvre à ses
 * jointures (leçons n°60-61 — un arbitrage nommé du TRAIT, antérieur à T3).
 */
const glaceSur = (vu, src, dst) => {
  const al = [0, 1, 2].filter((k) => Math.abs(src[k] - dst[k]) > 40).map((k) => (vu[k] - dst[k]) / (src[k] - dst[k]))
  if (al.length === 0) return false
  const a = al.reduce((t, v) => t + v, 0) / al.length
  return a > 0.2 && a < 0.98 && al.every((v) => Math.abs(v - a) < 0.04) && ecart(vu, melange(src, dst, a)) <= 4
}

/**
 * LA VUE DE L'APLAT, relue DANS la page : l'affine écran (centre de pixel) →
 * repère local de l'aplat (px de dessin), le masque d'interface par blocs de
 * `pas` px, la géométrie du document et le papier.
 */
function vueDe(page, id, pas = 4) {
  return page.evaluate(([i, p]) => {
    const E = window.__encre
    const s = E.strokes[i]
    const c = E.camera
    const nd = s.nd ?? 0
    const loc = (x, y) => {
      c.ecranVersNoeud(x, y, nd)
      return [(c.ptX - s.originX) * s.drawZoom, (c.ptY - s.originY) * s.drawZoom]
    }
    const p0 = loc(0, 0)
    const px = loc(1000, 0)
    const py = loc(0, 1000)
    const cv = E.app.canvas
    // Le masque d'interface, DILATÉ d'un bloc : un bloc n'est gardé que si lui et
    // ses huit voisins sont le canvas — les ombres et les liserés de l'interface
    // débordent de la boîte que `elementFromPoint` connaît.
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
    return {
      p0,
      ax: [(px[0] - p0[0]) / 1000, (px[1] - p0[1]) / 1000],
      ay: [(py[0] - p0[0]) / 1000, (py[1] - p0[1]) / 1000],
      anneaux: Array.from(s.anneaux),
      debuts: Array.from(s.debutsAnneaux),
      papier: E.stack.background.color,
      pasUi: p,
      largeurUi: lw,
      ui,
    }
  }, [id, pas])
}

function dansAnneaux(x, y, a, d) {
  let dedans = false
  for (let k = 0; k + 1 < d.length; k++) {
    for (let i = d[k], j = d[k + 1] - 1; i < d[k + 1]; j = i++) {
      const xi = a[i * 2]
      const yi = a[i * 2 + 1]
      const xj = a[j * 2]
      const yj = a[j * 2 + 1]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans
    }
  }
  return dedans
}
function distBord(x, y, a, d) {
  let best = Infinity
  for (let k = 0; k + 1 < d.length; k++) {
    for (let i = d[k], j = d[k + 1] - 1; i < d[k + 1]; j = i++) {
      const ax = a[j * 2]
      const ay = a[j * 2 + 1]
      const vx = a[i * 2] - ax
      const vy = a[i * 2 + 1] - ay
      const l2 = vx * vx + vy * vy
      let t = l2 > 0 ? ((x - ax) * vx + (y - ay) * vy) / l2 : 0
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const dx = x - (ax + vx * t)
      const dy = y - (ay + vy * t)
      best = Math.min(best, dx * dx + dy * dy)
    }
  }
  return Math.sqrt(best)
}

/**
 * L'ORACLE. `region` (px écran) restreint la mesure ; `decalage` (px de dessin)
 * déplace la géométrie attendue — la contre-preuve n°1. `exterieur` : 'papier'
 * (dehors doit être le papier) ou 'libre' (dehors ne doit juste pas être l'aplat).
 */
function oracle(img, vue, couleur, { marge = 1.5, region = null, decalage = 0, exterieur = 'papier', tol = 10 } = {}) {
  const Ac = rgb(couleur)
  const Pc = rgb(vue.papier)
  const a = vue.anneaux.map((v, i) => (i % 2 === 0 ? v + decalage : v))
  const d = vue.debuts
  const k = 1 / Math.hypot(vue.ax[0], vue.ax[1]) // px écran par px de dessin
  // L'axe de plus fort contraste papier ↔ aplat : la fraction de couverture s'y lit.
  let axe = 0
  for (let c = 1; c < 3; c++) if (Math.abs(Ac[c] - Pc[c]) > Math.abs(Ac[axe] - Pc[axe])) axe = c
  const [x0, y0, x1, y1] = region ?? [0, 0, img.w, img.h]
  let attendu = 0
  let mesure = 0
  let faux = 0
  let exemple = null
  let vus = 0
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(img.h, Math.ceil(y1)); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(img.w, Math.ceil(x1)); x++) {
      if (!vue.ui[Math.floor(y / vue.pasUi) * vue.largeurUi + Math.floor(x / vue.pasUi)]) continue
      vus++
      const lx = vue.p0[0] + (x + 0.5) * vue.ax[0] + (y + 0.5) * vue.ay[0]
      const ly = vue.p0[1] + (x + 0.5) * vue.ax[1] + (y + 0.5) * vue.ay[1]
      const dedans = dansAnneaux(lx, ly, a, d)
      const p = pixel(img, x, y)
      if (dedans) attendu++
      const f = (p[axe] - Pc[axe]) / (Ac[axe] - Pc[axe])
      mesure += f < 0 ? 0 : f > 1 ? 1 : f
      if (distBord(lx, ly, a, d) * k <= marge) continue
      const estA = ecart(p, Ac) <= tol
      const mauvais = dedans ? !estA : exterieur === 'papier' ? ecart(p, Pc) > tol : estA
      if (mauvais) {
        faux++
        if (exemple === null) exemple = { x, y, dedans, vu: p }
      }
    }
  }
  const aireRel = attendu > 0 ? (mesure - attendu) / attendu : mesure > 0 ? Infinity : 0
  return { attendu, mesure: Math.round(mesure), aireRel, faux, exemple, vus }
}
const fmtO = (o) =>
  `faux ${o.faux}${o.exemple ? ` (1er en ${o.exemple.x},${o.exemple.y} ${o.exemple.dedans ? 'dedans' : 'dehors'} vu ${o.exemple.vu})` : ''} · aire ${o.mesure}/${o.attendu} (${(o.aireRel * 100).toFixed(3)} %) · ${o.vus} px vus`
const okO = (o) => o.faux === 0 && Math.abs(o.aireRel) <= 0.005 && o.attendu > 0

/* ─────────────────────────────── les gestes ─────────────────────────────── */

const poser = (page, o) =>
  page.evaluate((x) => (typeof window.__encre.poserAplat === 'function' ? window.__encre.poserAplat(x) : { ok: false, raison: 'crochet absent' }), o)
const route = (page, id) =>
  page.evaluate((i) => {
    const a = typeof window.__encre.aplat === 'function' ? window.__encre.aplat(i) : null
    return a === null ? null : { loupe: a.loupe ?? null, auChamp: a.auChamp ?? null, mesh: a.mesh, dragging: a.dragging, nd: a.nd, drawZoom: a.drawZoom }
  }, id)
const api = (page, nom, entree = {}) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])

/** Pose la caméra (nœud, centre local, zoom local) et laisse le rendu se poser :
 * frames, puis des millisecondes RÉELLES (fondu de naissance, leçon n°41). */
async function viser(page, nd, x, y, zoom) {
  const r = await page.evaluate(([n, xx, yy, z]) => window.__encre.teleporter(n, xx, yy, z), [nd, x, y, zoom])
  await frame(page, 8)
  await page.waitForTimeout(350)
  await frame(page, 6)
  return r
}
/** Un point MONDE (nœud `nd`) → écran, relu à chaque appel (n°46). */
const ecran = (page, nd, x, y) =>
  page.evaluate(([n, xx, yy]) => {
    const c = window.__encre.camera
    if (!c.noeudVersEcran(xx, yy, n)) return null
    return [c.ecrX, c.ecrY]
  }, [nd, x, y])

async function cheminApi(page, pts, couleur, opacite, taille = 16) {
  // Cadre de 1 000 unités = 1 000 px monde, coin haut-gauche (−500, −500).
  const d = `M ${pts[0][0] + 500} ${pts[0][1] + 500} L ${pts[1][0] + 500} ${pts[1][1] + 500}`
  const r = await api(page, 'dessin.chemins', {
    cadre: { type: 'boite', x: -500, y: -500, w: 1000, h: 1000, nd: 0 },
    chemins: [{ d, brosse: 'tech', taille, couleur, opacite }],
  })
  await frame(page, 4)
  const id = await page.evaluate(() => window.__encre.strokes.length - 1)
  return { ok: r?.ok === true, id }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU RENDU DE L’APLAT (pot de peinture, T3)', async (j) => {
  const bundles = await fetch(new URL('/__bundles', URL_TESTE)).then((r) => r.json()).catch(() => null)
  j.note(`build testé ${URL_TESTE} · bundles servis ${JSON.stringify(bundles)}`)

  /* ═════ SESSION A — un aplat à trou, UN calque neutre (chemin direct) ═════ */
  sessionA: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const pose = await poser(page, A)
      const direct = await page.evaluate(() => window.__encre.state().composite === false)
      j.cas('prémisse · l’aplat A est posé, document à un calque neutre (chemin DIRECT)', 'pose ok · composite faux',
        `pose ${JSON.stringify(pose)} · composite ${!direct}`, pose.ok === true && direct)
      if (pose.ok !== true) break sessionA
      const id = pose.id

      // A1 — ×1, l'aplat entier
      await viser(page, 0, 0, 0, 1)
      const img1 = await capture(page)
      const v1 = await vueDe(page, id)
      const o1 = oracle(img1, v1, A.couleur)
      const r1 = await route(page, id)
      j.cas('A1 · ×1 : la zone est rendue, trou compris — zéro pixel faux hors du liseré d’antialiasing, aire à ±0,5 %',
        'faux 0 · |aire| ≤ 0,5 %', `${fmtO(o1)} · route ${JSON.stringify(r1)}`, okO(o1))
      const [hx, hy] = (await ecran(page, 0, 0, 0)) ?? [0, 0]
      const trou = pixel(img1, hx, hy)
      j.cas('A1 · le TROU est présent : son centre est le papier du document, au pixel', `papier ${v1.papier}`,
        `vu ${trou}`, ecart(trou, rgb(v1.papier)) <= 2)
      const cp1 = oracle(img1, v1, A.couleur, { decalage: 3 })
      j.cas('contre-preuve n°1 · l’oracle rejoué sur la géométrie décalée de 3 px de dessin ne trouve aucun faux',
        'il en trouve', `${cp1.faux} faux`, cp1.faux === 0, { contrePreuve: true })

      // A2 — ×10³ au coin du trou
      await viser(page, 0, -50, -50, 1e3)
      const o2 = oracle(await capture(page), await vueDe(page, id), A.couleur)
      j.cas('A2 · ×10³ au coin du trou : bords droits et à leur place (faux 0, aire ±0,5 %)', 'faux 0',
        `${fmtO(o2)} · route ${JSON.stringify(await route(page, id))}`, okO(o2))

      // A3 — ×2,345·10⁵ au coin d'ORIGINE d'un second aplat, G, d'origine NON
      // ronde et loin de l'ancre de sa cellule : l'origine est sous la caméra,
      // les sommets lointains et l'ancre de cellule ne le sont pas — la loupe
      // doit se poser (`aChamp` lit le sommet le plus lointain). Des nombres
      // ronds ici rendraient le f32 EXACT par hasard (1 848 × 10⁵ l'est) : la
      // quantification ne se montre que sur des valeurs quelconques.
      const G = { ...A, ox: 1900.321, oy: -1300.123 }
      const poseG = await poser(page, G)
      await viser(page, 0, G.ox, G.oy, 2.345e5)
      const r3 = poseG.ok === true ? await route(page, poseG.id) : null
      const o3 = poseG.ok === true ? oracle(await capture(page), await vueDe(page, poseG.id), A.couleur) : null
      j.cas('A3 · ×2,3·10⁵ au coin d’ORIGINE (origine quelconque) : la loupe se pose (sommet le plus lointain), le coin est juste',
        'loupe · faux 0', `route ${JSON.stringify(r3)} · ${o3 ? fmtO(o3) : '—'}`, r3?.loupe === true && o3 !== null && okO(o3))
      if (poseG.ok === true) await api(page, 'historique.annuler') // G retiré : A redevient seul (A5-A7)

      // A4 — ×10⁹ au coin du trou : loupe + clip
      await viser(page, 0, -50, -50, 1e9)
      const r4 = await route(page, id)
      const o4 = oracle(await capture(page), await vueDe(page, id), A.couleur)
      j.cas('A4 · ×10⁹ au coin du trou : loupe ancrée et clippée, bords droits à leur place',
        'loupe · faux 0 · aire ±0,5 %', `route ${JSON.stringify(r4)} · ${fmtO(o4)}`, r4?.loupe === true && okO(o4))
      const tri = await page.evaluate(() => (typeof window.__encre.aplatRendu === 'function' ? window.__encre.aplatRendu() : null))
      j.cas('A4 · UNE triangulation par aplat (A et G) pour tous ces chemins (champ, loupe, ré-ancrages) : le cache tient',
        '2 · 0 échec', JSON.stringify(tri), tri?.triangulations === 2 && tri?.echecs === 0)

      // A5 — PNG ≡ écran, à ×1
      await viser(page, 0, 0, 0, 1)
      const imgE = await capture(page)
      const vE = await vueDe(page, id, 8)
      const exp = await page.evaluate(() => window.__encre.exporter({ cadre: 'vue', taille: 1 }))
      await page.waitForTimeout(300)
      const grille = []
      for (let y = 40; y < H - 40; y += 7) for (let x = 60; x < W - 20; x += 7) grille.push([x, y])
      const pxExport = await page.evaluate((g) => g.map(([x, y]) => window.__encre.exportPixel(x, y)), grille)
      let pire = 0
      let compares = 0
      const kE = 1 / Math.hypot(vE.ax[0], vE.ax[1])
      for (let n = 0; n < grille.length; n++) {
        const [x, y] = grille[n]
        if (!vE.ui[Math.floor(y / vE.pasUi) * vE.largeurUi + Math.floor(x / vE.pasUi)]) continue
        const lx = vE.p0[0] + (x + 0.5) * vE.ax[0] + (y + 0.5) * vE.ay[0]
        const ly = vE.p0[1] + (x + 0.5) * vE.ax[1] + (y + 0.5) * vE.ay[1]
        if (distBord(lx, ly, vE.anneaux, vE.debuts) * kE <= 1.5) continue
        const e = pxExport[n]
        if (!Array.isArray(e) && !(e && typeof e === 'object')) continue
        const ev = Array.isArray(e) ? e : [e.r, e.g, e.b]
        pire = Math.max(pire, ecart(ev, pixel(imgE, x, y)))
        compares++
      }
      j.cas('A5 · export PNG ≡ écran : mêmes pixels hors du liseré, aplat et trou compris',
        'écart ≤ 3/255', `export ${JSON.stringify(exp?.ok ?? exp)} · ${compares} points · pire écart ${pire}`,
        compares > 500 && pire <= 3)

      // A6 — la vignette du calque montre l'aplat
      await page.waitForTimeout(900)
      await frame(page, 10)
      await page.waitForTimeout(400)
      const vig = await page.evaluate((hex) => {
        const cv = document.querySelector('.vignette canvas')
        if (!cv) return null
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
        const v = parseInt(hex.slice(1), 16)
        const c = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
        let n = 0
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] > 200 && Math.abs(d[i] - c[0]) <= 12 && Math.abs(d[i + 1] - c[1]) <= 12 && Math.abs(d[i + 2] - c[2]) <= 12) n++
        }
        return { part: n / (d.length / 4), w: cv.width, h: cv.height }
      }, A.couleur)
      j.cas('A6 · la VIGNETTE du calque montre l’aplat (sa couleur couvre une part de la miniature)',
        'part ≥ 10 %', JSON.stringify(vig), vig !== null && vig.part >= 0.1)

      // A7 — annuler → blanc → rétablir, identique (leçon n°41)
      const avant = await capture(page)
      await api(page, 'historique.annuler')
      await frame(page, 6)
      await page.waitForTimeout(350)
      await frame(page, 4)
      const blanc = await capture(page)
      const vB = await vueDe(page, id)
      const oB = oracle(blanc, vB, A.couleur, { decalage: 0 })
      await api(page, 'historique.retablir')
      await frame(page, 6)
      await page.waitForTimeout(400)
      await frame(page, 6)
      const apres = await capture(page)
      let differents = 0
      for (let i = 0; i < avant.px.length; i += avant.bpp * 3) if (Math.abs(avant.px[i] - apres.px[i]) > 1) differents++
      j.cas('A7 · ⌘Z → plus un pixel de l’aplat ; ⇧⌘Z → l’écran d’avant, identique',
        'aire annulée 0 · écart 0', `aire après ⌘Z ${oB.mesure}/${oB.attendu} · pixels différents après ⇧⌘Z ${differents}`,
        oB.mesure <= oB.attendu * 0.002 && differents === 0)
      // A8 — une ÉTOILE concave à trou TRIANGULAIRE : des bords OBLIQUES (partiels
      // au pixel, donc une aire qui se mesure vraiment), des coutures de
      // triangulation en diagonale (une fente s'y verrait), à un zoom non entier.
      const etoile = { anneaux: [], debuts: [0, 10, 13], ox: 330, oy: -40, couleur: '#1f6fd6' }
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? 160 : 70
        const t = (k * Math.PI) / 5 - Math.PI / 2 + 0.13
        etoile.anneaux.push(r * Math.cos(t), r * Math.sin(t))
      }
      etoile.anneaux.push(-30, -20, 34, 6, -12, 38)
      await api(page, 'historique.annuler') // l'aplat A s'efface : l'étoile est seule
      const poseE = await poser(page, etoile)
      if (poseE.ok === true) {
        await viser(page, 0, 330, -40, 1.37)
        const oS1 = oracle(await capture(page), await vueDe(page, poseE.id), etoile.couleur)
        j.cas('A8 · une étoile concave à trou triangulaire, ×1,37 : bords obliques et coutures justes, aire ±0,5 %',
          'faux 0 · |aire| ≤ 0,5 %', fmtO(oS1), okO(oS1))
        // Un sommet RENTRANT de l'étoile (k = 3), vu à ×3·10⁷ : deux bords
        // obliques qui s'y croisent, sous loupe.
        const t3 = (3 * Math.PI) / 5 - Math.PI / 2 + 0.13
        await viser(page, 0, 330 + 70 * Math.cos(t3), -40 + 70 * Math.sin(t3), 3e7)
        const rS = await route(page, poseE.id)
        const oS2 = oracle(await capture(page), await vueDe(page, poseE.id), etoile.couleur)
        j.cas('A8 · ×3·10⁷ sur un sommet RENTRANT : loupe, les deux bords obliques à leur place',
          'loupe · faux 0', `route ${JSON.stringify(rS)} · ${fmtO(oS2)}`, rS?.loupe === true && okO(oS2))
      } else j.cas('A8 · l’étoile se pose', 'ok', JSON.stringify(poseE), false)
      // A9 — le DEVIS vectoriel : l'aplat se voit, l'export SVG/PDF ne l'écrit pas
      // encore (T8) — il le DIT, au lieu de le perdre en silence.
      const devisSeul = await page.evaluate(() => (typeof window.__encre.svgPlan === 'function' ? window.__encre.svgPlan('tout') : null))
      await cheminApi(page, [[200, 300], [400, 300]], '#111111', 1, 8)
      const devisMixte = await page.evaluate(() => (typeof window.__encre.pdfPlan === 'function' ? window.__encre.pdfPlan('tout') : null))
      j.cas('A9 · le devis SVG/PDF NOMME les aplats qu’il n’écrit pas (refus s’il n’y a qu’eux, avertissement sinon)',
        'refus « aplats » · avertissement « aplat »',
        `seul : ${String(devisSeul?.refus).slice(0, 90)} · mixte : ${JSON.stringify((devisMixte?.avertissements ?? []).filter((a) => /aplat/.test(a))).slice(0, 140)}`,
        /aplats/.test(devisSeul?.refus ?? '') && (devisMixte?.avertissements ?? []).some((a) => /aplat/.test(a)))
      j.cas('A · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 200) : 0), erreurs.length === 0)
      void cdp
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION B — l'ordre avec les traits, direct puis composite, la gomme ═════ */
  sessionB: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      // Plus ANCIENS que l'aplat : un opaque noir (y −130), un translucide rouge (y −90).
      const vieuxOp = await cheminApi(page, [[-190, -130], [190, -130]], '#111111', 1)
      const vieuxTr = await cheminApi(page, [[-190, -90], [190, -90]], '#d62728', 0.5)
      const pose = await poser(page, A)
      // Plus RÉCENTS : un opaque noir (y 70), un translucide rouge (y 110).
      const neufOp = await cheminApi(page, [[-190, 70], [190, 70]], '#111111', 1)
      const neufTr = await cheminApi(page, [[-190, 110], [190, 110]], '#d62728', 0.5)
      const okDecor = pose.ok === true && vieuxOp.ok && vieuxTr.ok && neufOp.ok && neufTr.ok
      j.cas('prémisse · deux traits plus anciens et deux plus récents que l’aplat, opaques et translucides',
        'cinq objets posés', JSON.stringify({ pose: pose.ok, vieuxOp, vieuxTr, neufOp, neufTr }), okDecor)
      if (!okDecor) break sessionB
      const Ac = rgb(A.couleur)
      const noir = rgb('#111111')
      const glace = melange(rgb('#d62728'), Ac, 0.5)
      /** Les quatre sondes, au MÊME x (−150, dans la bande gauche de l'aplat). */
      const attendus = [
        ['plus ancien opaque → caché', -130, Ac],
        ['plus ancien translucide → caché', -90, Ac],
        ['plus récent opaque → dessus', 70, noir],
        ['plus récent translucide → glace l’aplat', 110, glace],
      ]
      // `glaceLibre` : sous loupe du TRAIT, le translucide récent doit glacer
      // l'APLAT (et non le papier) — à son opacité effective (cf. `glaceSur`).
      const sonder = async (etiquette, zoom, cond = null, glaceLibre = false) => {
        const res = []
        for (const [nom, y, att] of attendus) {
          if (zoom > 1) await viser(page, 0, -150, y, zoom)
          const img = await capture(page)
          const p = await ecran(page, 0, -150, y)
          const vu = p === null ? null : pixel(img, p[0], p[1])
          const ok = vu !== null && (glaceLibre && att === glace ? glaceSur(vu, rgb('#d62728'), Ac) : ecart(vu, att) <= 4)
          res.push({ nom, vu, att: att.map(Math.round), ok })
        }
        const ok = res.every((r) => r.ok)
        j.cas(`${etiquette} : ${attendus.map((a) => a[0]).join(' · ')}`, 'écart ≤ 4/255 aux quatre sondes',
          res.map((r) => `${r.nom} vu ${r.vu} / ${r.att}`).join(' · ') + (cond ? ` · ${cond}` : ''), ok)
        return res
      }
      await viser(page, 0, 0, 0, 1)
      const direct = await page.evaluate(() => window.__encre.state().composite === false)
      const bDirect = await sonder(`B1 · ×1, chemin DIRECT (composite ${!direct})`, 1)
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await frame(page, 6)
      await page.waitForTimeout(300)
      const comp = await page.evaluate(() => window.__encre.state().composite === true)
      const bComp = await sonder(`B2 · ×1, chemin COMPOSITE (un calque vide de plus, composite ${comp})`, 1)
      let egal = direct && comp
      for (let i = 0; i < bDirect.length; i++) if (bDirect[i].vu === null || bComp[i].vu === null || ecart(bDirect[i].vu, bComp[i].vu) > 2) egal = false
      j.cas('B2 · un calque (direct) ≡ deux (composite) : les quatre sondes à ±2/255', '≡', JSON.stringify({ direct, comp }), egal)
      // B3 — ×5 000 : l'aplat (vaste) passe en loupe, les traits (ancrés près de la vue) restent au champ
      const etat5k = async () => page.evaluate(([ia, it]) => {
        const E = window.__encre
        const s = E.strokes[it]
        return { aplat: E.aplat(ia), traitAuChamp: E.stack.fieldFor(s.layerId, s.nd ?? 0).has(it) }
      }, [pose.id, neufTr.id])
      const res5k = await sonder('B3 · ×5 000 (aplat SOUS LOUPE, traits au champ)', 5000)
      const e5 = await etat5k()
      j.cas('B3 · prémisse : à ×5 000 l’aplat est sous loupe et le translucide plus récent au champ',
        'loupe · trait au champ', `loupe ${e5.aplat?.loupe} · trait au champ ${e5.traitAuChamp}`,
        e5.aplat?.loupe === true && e5.traitAuChamp === true)
      void res5k
      await sonder('B4 · ×10⁹ (tout sous loupe ; le translucide glace l’aplat, à l’opacité effective de sa loupe)', 1e9, null, true)
      // B5 — une gomme pixel PLUS RÉCENTE troue l'aplat (bande gardée : l'aplat ne se découpe pas).
      // Sur le calque de l'aplat — B2 en a ajouté un, devenu l'actif.
      await viser(page, 0, 0, 0, 1)
      await page.evaluate((i) => window.__encre.layerHooks.onActivate(window.__encre.strokes[i].layerId), pose.id)
      await frame(page, 2)
      await choisirOutil(page, 'gomme')
      await reglerTaille(page, 20)
      const g0 = await ecran(page, 0, 120, -145)
      const g1 = await ecran(page, 0, 120, 145)
      const pts = []
      for (let i = 0; i <= 24; i++) pts.push([g0[0] + ((g1[0] - g0[0]) * i) / 24, g0[1] + ((g1[1] - g0[1]) * i) / 24, 0.7])
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`gomme masquée : ${gene}`)
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 8)
      await page.waitForTimeout(400)
      await frame(page, 4)
      const bilan = await page.evaluate(() => (typeof window.__encre.gomme === 'function' ? window.__encre.gomme() : null))
      const imgG = await capture(page)
      const papier = rgb(await page.evaluate(() => window.__encre.stack.background.color))
      const sondesG = []
      for (const y of [-30, 30, -140 + 20]) {
        const p = await ecran(page, 0, 120, y)
        sondesG.push(pixel(imgG, p[0], p[1]))
      }
      const pBande = await ecran(page, 0, 160, 30)
      const intact = pixel(imgG, pBande[0], pBande[1])
      j.cas('B5 · une gomme pixel PLUS RÉCENTE troue l’aplat là où elle passe, et seulement là',
        'papier sous la bande · aplat à côté', `sous la bande ${JSON.stringify(sondesG)} · à côté ${intact} · refus ${String(bilan?.refus ?? bilan?.plan?.refus ?? '?').slice(0, 60)}`,
        sondesG.every((p) => ecart(p, papier) <= 6) && ecart(intact, Ac) <= 4)
      // B6 — un aplat PLUS RÉCENT que la gomme n'est pas troué
      await choisirOutil(page, 'stylo')
      const C = { anneaux: [0, 0, 60, 0, 60, 60, 0, 60], debuts: [0, 4], ox: 90, oy: -30, couleur: '#2e9245' }
      const poseC = await poser(page, C)
      await frame(page, 6)
      await page.waitForTimeout(300)
      const imgC = await capture(page)
      const pC = await ecran(page, 0, 120, 0)
      const vuC = pixel(imgC, pC[0], pC[1])
      j.cas('B6 · un aplat PLUS RÉCENT que la gomme la couvre (une gomme n’entame que plus ancien qu’elle)',
        '#2e9245 au milieu de la bande', `pose ${poseC.ok} · vu ${vuC}`, poseC.ok === true && ecart(vuC, rgb('#2e9245')) <= 4)
      j.cas('B · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 200) : 0), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION C — dans un ÉTAGE : posé à ×5·10¹⁰, vu à ×10⁶ de plus ═════ */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      await page.evaluate(() => {
        const c = window.__encre.camera
        c.zoomAtDirect(c.viewW / 2, c.viewH / 2, 5e10 / c.tzoom)
      })
      await frame(page, 8)
      await page.waitForTimeout(300)
      const cam = await page.evaluate(() => window.__encre.etageCam())
      const pose = await poser(page, { ...D, ici: true })
      const r0 = pose.ok ? await route(page, pose.id) : null
      j.cas('prémisse · la caméra a plongé d’un étage, l’aplat y est né (nœud ≠ 0)',
        'node ≠ 0 · aplat au même nœud', `node ${cam.node} · étage ${cam.etage} · pose ${JSON.stringify(pose)} · route ${JSON.stringify(r0)}`,
        cam.node !== 0 && pose.ok === true && r0?.nd === cam.node)
      if (pose.ok === true && r0 !== null) {
        const nd = r0.nd
        const info = await page.evaluate((i) => { const s = window.__encre.strokes[i]; return { ox: s.originX, oy: s.originY, dz: s.drawZoom } }, pose.id)
        await viser(page, nd, info.ox, info.oy, info.dz)
        const oC1 = oracle(await capture(page), await vueDe(page, pose.id), D.couleur)
        j.cas('C1 · dans l’étage, à son zoom de naissance : zone et trou justes', 'faux 0 · aire ±0,5 %', fmtO(oC1), okO(oC1))
        // Le coin du trou : (−100, −100) px de dessin → unités du nœud.
        const cx = info.ox - 100 / info.dz
        const cy = info.oy - 100 / info.dz
        await viser(page, nd, cx, cy, info.dz * 1e6)
        const rC = await route(page, pose.id)
        const oC2 = oracle(await capture(page), await vueDe(page, pose.id), D.couleur)
        j.cas('C2 · dans l’étage, ×10⁶ au coin du trou : loupe, bords droits à leur place',
          'loupe · faux 0', `route ${JSON.stringify(rC)} · ${fmtO(oC2)}`, rC?.loupe === true && okO(oC2))
      }
      j.cas('C · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 200) : 0), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION D — en TUILES (champ lointain) et, à pose égale, en chunks ═════ */
  for (const [etiquette, query, attenduFar] of [['D1 · en TUILES (?seed=8000, ×0,02)', '?seed=8000', true], ['D2 · en CHUNKS (document seul, ×0,02)', '', false]]) {
    const { page, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query, w: W, h: H })
    try {
      await frame(page, 8)
      const pose = await poser(page, T)
      await viser(page, 0, 12000, 0, 0.02)
      let st = null
      for (let i = 0; i < 80; i++) {
        st = await page.evaluate(() => ({ far: window.__encre.state().farMode, couvert: window.__encre.tiles.coverageComplete, queue: window.__encre.state().queue }))
        if ((attenduFar ? st.couvert : true) && st.queue === 0 && i > 3) break
        await frame(page, 6)
        await page.waitForTimeout(120)
      }
      await page.waitForTimeout(500)
      await frame(page, 6)
      const img = await capture(page)
      const v = await vueDe(page, pose.id)
      // La région : la boîte de l'aplat à l'écran, élargie de 12 px — hors du semis.
      const b0 = await ecran(page, 0, T.ox, T.oy)
      const b1 = await ecran(page, 0, T.ox + 8000, T.oy + 6000)
      const reg = b0 && b1 ? [b0[0] - 12, b0[1] - 12, b1[0] + 12, b1[1] + 12] : null
      const o = oracle(img, v, T.couleur, { marge: 2.5, region: reg })
      j.cas(`${etiquette} : zone et trou justes, aire ±0,5 %`, `champ lointain ${attenduFar} · faux 0`,
        `pose ${pose.ok} · far ${st?.far} · tuiles couvrantes ${st?.couvert} · ${fmtO(o)}`,
        pose.ok === true && st?.far === attenduFar && okO(o) && erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION E — `?legacy=1` : l'aplat en mesh individuel ═════ */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?legacy=1', w: W, h: H })
    try {
      await frame(page, 6)
      const vieux = await cheminApi(page, [[-190, -130], [190, -130]], '#111111', 1)
      const pose = await poser(page, A)
      const neuf = await cheminApi(page, [[-190, 70], [190, 70]], '#111111', 1)
      if (pose.ok === true) {
        await viser(page, 0, 0, 0, 1)
        const img = await capture(page)
        const v = await vueDe(page, pose.id)
        const pv = await ecran(page, 0, -150, -130)
        const pn = await ecran(page, 0, -150, 70)
        const vuV = pixel(img, pv[0], pv[1])
        const vuN = pixel(img, pn[0], pn[1])
        // L'oracle hors des deux traits : on masque leur bande (±12 px écran).
        const oE = oracle(img, { ...v, ui: v.ui.map((u, k) => {
          const y = Math.floor(k / v.largeurUi) * v.pasUi
          return Math.abs(y - pv[1]) < 14 || Math.abs(y - pn[1]) < 14 ? 0 : u
        }) }, A.couleur)
        j.cas('E1 · ?legacy=1, ×1 : zone et trou justes ; l’ancien trait sous l’aplat, le récent dessus (ordre peintre)',
          'faux 0 · ancien = aplat · récent = noir', `${fmtO(oE)} · ancien ${vuV} · récent ${vuN} · traits ${vieux.ok}/${neuf.ok}`,
          okO(oE) && ecart(vuV, rgb(A.couleur)) <= 4 && ecart(vuN, rgb('#111111')) <= 4)
        await viser(page, 0, -50, -50, 1e9)
        const r = await route(page, pose.id)
        const o9 = oracle(await capture(page), await vueDe(page, pose.id), A.couleur)
        j.cas('E2 · ?legacy=1, ×10⁹ au coin du trou : loupe, bords à leur place', 'loupe · faux 0',
          `route ${JSON.stringify(r)} · ${fmtO(o9)}`, r?.loupe === true && okO(o9))
      } else {
        j.cas('E · ?legacy=1 : l’aplat se pose', 'pose ok', JSON.stringify(pose), false)
      }
      j.cas('E · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 200) : 0), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION F — le GLISSER : huit étapes, sans fondu, retour sans clignoter ═════ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const pose = await poser(page, A)
      await viser(page, 0, 0, 0, 1)
      const papier = rgb(await page.evaluate(() => window.__encre.stack.background.color))
      // Désigner l'aplat : un tap dans sa bande, outil de sélection.
      const t = await choisirOutil(page, 'selection')
      const pT = await ecran(page, 0, -150, 0)
      await geste(cdp, [[pT[0], pT[1], 0.5]], { type: 'pen' })
      await frame(page, 4)
      const sel = await page.evaluate(() => window.encre.appeler('document.selection', {}))
      await choisirOutil(page, 'transform')
      await frame(page, 3)
      const p = await page.evaluate(() => window.__encre.poignees())
      const okSel = pose.ok === true && t === 'lasso' && sel?.ok === true && sel.sortie.ids.includes(pose.id) && p !== null
      j.cas('prémisse · l’aplat est sélectionné, la boîte de transformation posée', 'sélection [A] · poignées',
        JSON.stringify({ pose: pose.ok, outil: t, sel: sel?.sortie?.ids, poignees: p !== null }), okSel)
      if (okSel) {
        const cx = (p.nw[0] + p.se[0]) / 2
        const cy = (p.nw[1] + p.se[1]) / 2
        const gene = await obstacle(page, [[cx, cy], [cx + 96, cy]])
        if (gene !== null) throw new Error(`glisser masqué : ${gene}`)
        await geste(cdp, [[cx, cy, 0.5]], { type: 'pen', sansRelache: true })
        // Le point témoin : le bord GAUCHE de la bande (monde −195, −100), qui
        // quitte sa place à la première étape, et le même point une fois déplacé
        // (hors de la rangée des poignées, dont la médiane gauche est à y 0).
        const e0 = await ecran(page, 0, -195, -100)
        const etapes = []
        for (let k = 1; k <= 8; k++) {
          await bougerPointe(cdp, cx + 12 * k, cy)
          await frame(page, 2)
          const img = await capture(page)
          const ici = pixel(img, e0[0] + 12 * k, e0[1])
          const quitte = pixel(img, e0[0] + 1, e0[1])
          const r = await route(page, pose.id)
          etapes.push({ k, suit: ecart(ici, papier) > 30, quitte: k >= 1 ? ecart(quitte, papier) <= 6 : true, dragging: r?.dragging, mesh: r?.mesh })
        }
        await relacher(cdp, cx + 96, cy)
        await frame(page, 1)
        const imgR = await capture(page)
        const suitR = ecart(pixel(imgR, e0[0] + 96, e0[1]), papier) > 30
        await frame(page, 6)
        await page.waitForTimeout(400)
        const rR = await route(page, pose.id)
        j.cas('F · pendant les HUIT étapes du glisser, l’aplat suit la pointe (mesh du geste) et libère sa place',
          '8 × suit · 8 × libère · dragging', etapes.map((e) => `${e.k}:${e.suit ? 'suit' : 'PAPIER'}/${e.quitte ? 'libre' : 'ENCORE'}/${e.dragging ? 'g' : '-'}`).join(' '),
          etapes.every((e) => e.suit && e.quitte && e.dragging === true && e.mesh === true))
        j.cas('F · au relâché, la frame d’après le montre DÉJÀ à sa place (aucun fondu), puis il rentre au champ',
          'présent à +1 frame · au champ', `+1 frame ${suitR ? 'présent' : 'ABSENT'} · route ${JSON.stringify(rR)}`,
          suitR && rR?.auChamp === true && rR?.dragging === false)
      }
      j.cas('F · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 200) : 0), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION G — le COMPTE d'aplats vivants, et des TUILES ÉCHANTILLONNÉES ═════ */
  // `?seed=800000` : quatre tuiles de 200 000 traits à ×0,02, cuites « 1 sur 4 ».
  // Huit aplats posés DANS le nuage, sur un calque à eux : chacun doit être dans
  // sa tuile ENTIER (jamais écarté par l'échantillonnage), à toutes les portes
  // qui font varier le compte que les tuiles lisent — pose, ⌘Z, ⇧⌘Z, copie de
  // calque, suppression de calque. Le compte se confronte au DOCUMENT (n°48).
  {
    const { page, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=800000', w: W, h: H })
    try {
      await page.waitForFunction(() => window.__encre?.strokes?.length >= 800000, null, { timeout: 120000 })
      await frame(page, 8)
      const cal = await api(page, 'calques.creer', { nom: 'aplats' })
      const lid = cal?.sortie?.id ?? null
      const Z = (k) => ({
        anneaux: [0, 0, 1200, 0, 1200, 1200, 0, 1200, 400, 400, 800, 400, 800, 800, 400, 800],
        debuts: [0, 4, 8],
        ox: -7000 + (k % 4) * 3500,
        oy: k < 4 ? -7000 : 2000,
        couleur: '#00c8e6',
        calque: lid,
      })
      const poses = []
      for (let k = 0; k < 8; k++) poses.push(await poser(page, Z(k)))
      /** Le compte que lisent les tuiles, contre le document (`strokes[]`). */
      const compte = () => page.evaluate(() => {
        const E = window.__encre
        let doc = 0
        for (const s of E.strokes) if (s.forme !== undefined && !s.deleted) doc++
        return { vivants: typeof E.aplatRendu === 'function' ? (E.aplatRendu().vivants ?? null) : null, doc }
      })
      const sondes = () => page.evaluate(() => ({ e: window.__encre.tiles.echantillonnees ?? null, a: window.__encre.tiles.aplatsCollectes ?? null }))
      /** Champ lointain COUVERT, puis le fondu des tuiles en ms RÉELLES (n°41). */
      // ⚠️ Des frames D'ABORD : `invalidate` ne remet pas la couverture à faux
      // (choix de la garde A56), seule la passe suivante de `tiles.update` la
      // recompte — lue tout de suite après un ⌘Z, elle serait celle d'avant.
      const couvrir = async () => {
        await frame(page, 3)
        for (let i = 0; i < 200; i++) {
          if (await page.evaluate(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete)) break
          await frame(page, 4)
        }
        await page.waitForTimeout(450)
        await frame(page, 6)
      }
      const papier = rgb(await page.evaluate(() => window.__encre.stack.background.color))
      /** Combien des huit aplats la vue montre ENTIERS : deux sondes dans la bande
       * (couleur de l'aplat à 12/255), et le TROU qui n'en est pas. `papier` : les
       * sondes de bande qui voient le PAPIER — zéro exigé quand les aplats sont
       * absents, sinon « aucun aplat » pourrait être une vue sans tuile. */
      const visibles = async () => {
        const img = await capture(page)
        const A = rgb('#00c8e6')
        let vus = 0
        let trous = 0
        let nus = 0
        const detail = []
        for (let k = 0; k < 8; k++) {
          const z = Z(k)
          const g = await ecran(page, 0, z.ox + 200, z.oy + 600)
          const d = await ecran(page, 0, z.ox + 1000, z.oy + 600)
          const t = await ecran(page, 0, z.ox + 600, z.oy + 600)
          const pg = pixel(img, g[0], g[1])
          const pd = pixel(img, d[0], d[1])
          const bande = ecart(pg, A) <= 12 && ecart(pd, A) <= 12
          const trou = ecart(pixel(img, t[0], t[1]), A) > 40
          if (bande) vus++
          if (trou) trous++
          if (ecart(pg, papier) <= 6) nus++
          if (ecart(pd, papier) <= 6) nus++
          detail.push(bande ? (trou ? 'o' : 'X') : '.')
        }
        return { vus, trous, nus, motif: detail.join('') }
      }
      const c0 = await compte()
      j.cas('prémisse · huit aplats posés dans le nuage de 800 000 traits (calque à eux) ; compte = document',
        'pose ×8 · vivants 8 = document 8', `calque ${lid} · poses ${poses.filter((p) => p.ok === true).length}/8 · ${JSON.stringify(c0)}`,
        lid !== null && poses.every((p) => p.ok === true) && c0.vivants === 8 && c0.doc === 8)

      // G1 — ×0,02 : tuiles échantillonnées, les huit aplats y sont ENTIERS.
      const s0 = await sondes()
      await viser(page, 0, 0, 0, 0.02)
      await couvrir()
      const s1 = await sondes()
      const v1 = await visibles()
      j.cas('G1 · ×0,02 : tuiles ÉCHANTILLONNÉES 1 sur N, les huit aplats y sont entiers (bande pleine, trou ouvert)',
        'échantillonnées > 0 · aplats collectés ≥ 8 · 8/8 vus · 8 trous',
        `échantillonnées +${s1.e - s0.e} · aplats collectés +${s1.a - s0.a} · ${v1.vus}/8 vus · ${v1.trous} trous · ${v1.motif}`,
        s1.e - s0.e > 0 && s1.a - s0.a >= 8 && v1.vus === 8 && v1.trous === 8)

      // G2 — ⌘Z ×8 : le compte retombe à 0 avec le document, les tuiles recuites
      // n'en montrent plus un pixel — et la collecte est celle d'avant (0 aplat lu).
      for (let k = 0; k < 8; k++) await api(page, 'historique.annuler')
      const c2 = await compte()
      const s2a = await sondes()
      await couvrir()
      const s2 = await sondes()
      const v2 = await visibles()
      j.cas('G2 · ⌘Z ×8 : vivants 0 = document 0 ; les tuiles recuites (échantillonnées) n’en montrent plus aucun — et SONT là (pas de papier nu)',
        'vivants 0 = doc 0 · 0/8 vus · 0 sonde sur le papier · aplats collectés +0',
        `${JSON.stringify(c2)} · échantillonnées +${s2.e - s2a.e} · aplats collectés +${s2.a - s2a.a} · ${v2.vus}/8 vus · ${v2.nus}/16 sondes sur le papier · ${v2.motif}`,
        c2.vivants === 0 && c2.doc === 0 && v2.vus === 0 && v2.nus === 0 && s2.e - s2a.e > 0 && s2.a - s2a.a === 0)
      // La sonde de papier SAIT voir le papier : hors du nuage (±9 000), il l'est.
      {
        const img = await capture(page)
        let nus = 0
        for (const [x, y] of [[12000, 12000], [-12000, 12000], [12000, -12000]]) {
          const p = await ecran(page, 0, x, y)
          if (ecart(pixel(img, p[0], p[1]), papier) <= 6) nus++
        }
        j.cas('contre-preuve · G2 · hors du nuage, la sonde de papier ne voit pas le papier', '0/3', `${nus}/3 sur le papier`,
          nus === 0, { contrePreuve: true })
      }

      // G3 — ⇧⌘Z ×8 : le compte remonte, les huit reviennent entiers.
      for (let k = 0; k < 8; k++) await api(page, 'historique.retablir')
      const c3 = await compte()
      await couvrir()
      const v3 = await visibles()
      j.cas('G3 · ⇧⌘Z ×8 : vivants 8 = document 8 ; les huit aplats reviennent entiers dans les tuiles échantillonnées',
        'vivants 8 = doc 8 · 8/8 vus · 8 trous', `${JSON.stringify(c3)} · ${v3.vus}/8 vus · ${v3.trous} trous · ${v3.motif}`,
        c3.vivants === 8 && c3.doc === 8 && v3.vus === 8 && v3.trous === 8)

      // G4 — la COPIE de calque (copieur par genre → `addAplat`), sa suppression, ⌘Z.
      await page.evaluate((l) => window.__encre.layerHooks.onDuplicate(l), lid)
      await frame(page, 4)
      const c4 = await compte()
      const copie = await page.evaluate(() => window.__encre.stack.activeId)
      const sup = await api(page, 'calques.supprimer', { id: copie })
      await frame(page, 4)
      const c5 = await compte()
      await api(page, 'historique.annuler')
      await frame(page, 4)
      const c6 = await compte()
      await couvrir()
      const v6 = await visibles()
      j.cas('G4 · calque dupliqué → 16 ; copie supprimée → 8 ; ⌘Z → 16 : le compte suit le document à chaque porte, les aplats restent entiers',
        '16 · 8 · 16 (= document) · 8/8 vus',
        `dupliqué ${JSON.stringify(c4)} · supprimé (${copie}, ${sup?.ok}) ${JSON.stringify(c5)} · ⌘Z ${JSON.stringify(c6)} · ${v6.vus}/8 vus`,
        c4.vivants === 16 && c4.doc === 16 && copie !== lid && sup?.ok === true && c5.vivants === 8 && c5.doc === 8 &&
          c6.vivants === 16 && c6.doc === 16 && v6.vus === 8)
      j.cas('G · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 200) : 0), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION G′ — le compte à l'IMPORT d'un `.encre` et au RECHARGEMENT ═════ */
  // Deux portes qui REMPLACENT le document (`viderDocument` puis `addAplat`) : le
  // compte doit repartir de zéro, pas s'ajouter à l'ancien.
  {
    const { page, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const compte = () => page.evaluate(() => {
        const E = window.__encre
        let doc = 0
        for (const s of E.strokes) if (s.forme !== undefined && !s.deleted) doc++
        return { vivants: typeof E.aplatRendu === 'function' ? (E.aplatRendu().vivants ?? null) : null, doc }
      })
      // Le trait D'ABORD : le ⌘Z qui suit l'export doit retirer un APLAT.
      const trait = await cheminApi(page, [[-190, -130], [190, -130]], '#111111', 1)
      const poses = []
      for (let k = 0; k < 3; k++) poses.push(await poser(page, { ...A, ox: -200 + k * 600 }))
      const c0 = await compte()
      const exp = await page.evaluate(async () => {
        const r = await window.__encre.encreExporter(false)
        return { ok: r?.ok === true, b64: window.__encre.encreOctets() }
      })
      await api(page, 'historique.annuler')
      const c1 = await compte()
      const imp = exp.b64 === null ? null : await page.evaluate((b) => window.__encre.encreImporter(b), exp.b64)
      await frame(page, 6)
      const c2 = await compte()
      j.cas('G′1 · 3 aplats + 1 trait, export `.encre`, ⌘Z (2), import : le compte REPART de zéro (3 = document, pas 5)',
        '3 · 2 · 3 (= document)', `poses ${poses.filter((p) => p.ok === true).length}/3 · trait ${trait.ok} · ${JSON.stringify(c0)} · ⌘Z ${JSON.stringify(c1)} · export ${exp.ok} · import ${imp?.ok} ${JSON.stringify(c2)}`,
        c0.vivants === 3 && c0.doc === 3 && c1.vivants === 2 && c1.doc === 2 && imp?.ok === true && c2.vivants === 3 && c2.doc === 3)
      await page.evaluate(() => window.__encre.flushEcritures())
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 10)
      const c3 = await compte()
      j.cas('G′2 · rechargement : le compte relu du disque est celui du document (3)', 'vivants 3 = doc 3', JSON.stringify(c3),
        c3.vivants === 3 && c3.doc === 3)
      j.cas('G′ · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 200) : 0), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION H — un aplat que la triangulation ne sait pas remplir ═════ */
  // Trois sommets ALIGNÉS : géométrie valide au document, aire nulle — `earcut`
  // ne rend aucun triangle, l'aplat n'a rien à dessiner (dit une fois à la
  // console). Il ne doit pas être remis en file à chaque mouvement de caméra :
  // un montage vide par frame, et sa vignette touchée pour rien (leçon n°33).
  {
    const { page, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const pose = await poser(page, { anneaux: [0, 0, 200, 0, 400, 0], debuts: [0, 3], ox: 0, oy: 0, couleur: '#c21fd6' })
      await viser(page, 0, 200, 0, 1)
      const lid = await page.evaluate((i) => window.__encre.strokes[i]?.layerId ?? null, pose.id)
      const avant = await page.evaluate(() => (typeof window.__encre.aplatRendu === 'function' ? window.__encre.aplatRendu() : null))
      // L'espion : les `touch` de SON calque pendant un pan pur de 12 frames.
      await page.evaluate((l) => {
        const st = window.__encre.stack
        const orig = st.touch.bind(st)
        window.__touchesBanc = 0
        st.touch = (id) => {
          if (id === l) window.__touchesBanc++
          return orig(id)
        }
      }, lid)
      for (let k = 0; k < 12; k++) {
        await page.evaluate(() => { const c = window.__encre.camera; c.tx += 6; c.dirty = true })
        await frame(page, 1)
      }
      const touches = await page.evaluate(() => window.__touchesBanc)
      const apres = await page.evaluate(() => (typeof window.__encre.aplatRendu === 'function' ? window.__encre.aplatRendu() : null))
      const r = await route(page, pose.id)
      j.cas('H · aplat sans triangle (3 sommets alignés) : jamais remis en file pendant un pan de 12 frames, nommé UNE fois',
        'touch 0 · 1 échec · aucune triangulation de plus · ni mesh ni champ',
        `pose ${pose.ok} · touch ${touches} · sonde avant ${JSON.stringify(avant)} après ${JSON.stringify(apres)} · route ${JSON.stringify(r)}`,
        pose.ok === true && touches === 0 && apres?.echecs === 1 && apres?.triangulations === avant?.triangulations &&
          r?.mesh === false && r?.auChamp === false)
      j.cas('H · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 200) : 0), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
