/**
 * BANC DE LA GOMME FACE AU CORPS DES TAPS (A28) — gomme, gomme à fuseaux,
 * Simplifier, lasso partiel et lame, sur des traits COURTS dont le trait fini
 * porte l'échantillon de plateau.
 *
 * ═══ LE DÉFAUT QU'IL ÉPINGLE (garde du 30/09) ═══
 *
 * Le corps d'un tap fini est une paire doublée de rayon plein sur une corde de
 * ~0,75 px, entre deux bouts de rayon nul. Tout ce qui découpe ne voit que l'AXE
 * et des sections PERPENDICULAIRES à lui (T1/T2), ou le contour de bande qu'on en
 * tire : le disque, qui déborde très largement les deux bouts, leur est invisible.
 * Mesuré sur le 3e jet sans filet : une gomme en travers de la corde AVALAIT la
 * touche entière (Fusain 20 : 12 angles sur 36, 154 px² hors bande perdus) ; une
 * gomme à FUSEAUX coupait une fente de 1 à 2 px là où la bande gardée efface un
 * disque ; « Simplifier » supprimait la paire (rayon max 3,72 → 0).
 *
 * ═══ LA CHAÎNE REJOUÉE — ET POURQUOI ELLE N'EST PAS UNE FICTION ═══
 *
 * `planifierGomme` vit dans `main.ts` (navigateur). Ses décisions géométriques,
 * elles, sont toutes des fonctions de `transverse.ts` ; ce banc les appelle DANS
 * L'ORDRE de `planifierGomme` (T1, filets, T2, frontière), en repère unique
 * (zoom 1 : px écran = px de dessin). La prémisse P1 relit `main.ts` et rougit si
 * cet ordre a bougé. Même doctrine pour la lame : `cutBakedByLine` y est répliqué
 * ligne pour ligne, sous la prémisse P2.
 *
 * ═══ LA MÉTRIQUE : LA FORME, PAS LE TOTAL (n°122, n°161) ═══
 *
 * Attendu = encre de la touche HORS de la bande FINIE (ce qu'une bande gardée
 * laisse, au pixel). Obtenu = ce que la décision rend : refus → l'attendu
 * (la bande tient l'aperçu par construction) ; rien → la touche intacte ; avalé →
 * rien ; découpe → les morceaux tessellés. On compte l'encre RONGÉE (attendue,
 * absente) et REBOUCHÉE (présente sous la bande), au-delà de 2 px du bord de la
 * bande — la tolérance d'une frontière de découpe (`TOL_FRONTIERE_PX`), celle que
 * le moteur s'autorise déjà. Grille au quart de pixel.
 *
 * ═══ LE LASSO, LA LAME ET LES CISEAUX : LA PAIRE SEULE (garde du 30/09, 2e passe) ═══
 *
 * Leur filet ne se lève que sur la PAIRE doublée du plateau : le départ bombé
 * d'un trait effilé ORDINAIRE déborde aussi (préexistant, constat A39), et un
 * filet large y refusait des coupes justes de HEAD. (e) rejoue la matrice de la
 * garde sur des traits ordinaires (0 levée, baké ≡ HEAD au bit) ; (f) réplique
 * `couperAuxCiseaux` sur la paire (P4) : chaque morceau prend son jumeau, sinon
 * le morceau d'après part d'un segment NUL et garde un bout rond.
 *
 *     npm run banc:gomme-plateau
 */

import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { jouer } from './harnais.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = process.env.BANC_BASE ?? '8fe0580'
/** La tolérance d'une frontière, en px écran (`TOL_FRONTIERE_PX`, main.ts). */
const TOL = 2
/** Encre fautive admise, en px² au-delà de la marge de 2 px : le bruit de la
 * grille au quart de pixel (quelques cellules), jamais un morceau de touche. */
const EPS_PX2 = 2
const H = 0.25
const PRESSION = 0.7

/* ─────────────────────────────── modules ─────────────────────────────── */

async function bâtir() {
  const tmp = mkdtempSync(join(tmpdir(), 'banc-gomme-plateau-'))
  writeFileSync(join(tmp, 'base.ts'), execFileSync('git', ['show', `${BASE}:src/tessellate.ts`], { cwd: RACINE, encoding: 'utf8', maxBuffer: 1 << 24 }))
  const esbuild = await import('esbuild')
  const M = {}
  for (const [nom, e] of [['A', join(RACINE, 'src/tessellate.ts')], ['T', join(RACINE, 'src/transverse.ts')], ['B', join(tmp, 'base.ts')]]) {
    await esbuild.build({
      entryPoints: [e], bundle: true, format: 'esm', platform: 'node', outfile: join(tmp, `${nom}.mjs`),
      logLevel: 'warning', absWorkingDir: RACINE, nodePaths: [join(RACINE, 'node_modules')],
    })
    M[nom] = await import(join(tmp, `${nom}.mjs`))
  }
  return M
}

/* ─────────────────────────────── brosses ─────────────────────────────── */

function brosses() {
  const src = readFileSync(join(RACINE, 'src/tools.ts'), 'utf8')
  const debut = src.indexOf('const BRUSHES: Record<BrushKind, BrushDef> = {')
  const out = {}
  for (const l of src.slice(debut, src.indexOf('\n}\n', debut)).split('\n')) {
    const m = /^\s+(\w+): (\{.*\}),?\s*$/.exec(l)
    if (m) out[m[1]] = Function(`return ${m[2]}`)()
  }
  return out
}
const opts = (d, t) => ({
  size: t, thinning: d.defPressure ? d.thinning : 0, streamline: d.defStreamline, simulatePressure: false,
  taperStart: d.taperStart * t, taperEnd: d.taperEnd * t, taperTip: d.defTaperTip, tip: d.defTip, grain: 0,
})
/** La gomme d'usine (`defaultsEraser`, tools.ts) : pression, pas de fuseau. */
const gomme = (taille, fuseaux = [0, 0]) => ({
  size: taille, thinning: 0.3, streamline: 0.3, simulatePressure: false,
  taperStart: fuseaux[0] * taille, taperEnd: fuseaux[1] * taille, taperTip: 0, tip: 'round',
})

/* ───────────────────────────── rastérisation ───────────────────────────── */

function grille(pts, marge) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]) }
  x0 -= marge; y0 -= marge; x1 += marge; y1 += marge
  return { x0, y0, W: Math.ceil((x1 - x0) / H) + 1, H: Math.ceil((y1 - y0) / H) + 1 }
}
function raster(geos, g, m = new Uint8Array(g.W * g.H)) {
  for (const geo of geos) {
    const P = geo.positions, I = geo.indices
    for (let t = 0; t < geo.indexCount; t += 3) {
      const ax = P[2 * I[t]], ay = P[2 * I[t] + 1], bx = P[2 * I[t + 1]], by = P[2 * I[t + 1] + 1], cx = P[2 * I[t + 2]], cy = P[2 * I[t + 2] + 1]
      const a2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
      if (a2 === 0) continue
      const sg = a2 > 0 ? 1 : -1
      const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - g.x0) / H - 0.5)), i1 = Math.min(g.W - 1, Math.floor((Math.max(ax, bx, cx) - g.x0) / H - 0.5))
      const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - g.y0) / H - 0.5)), j1 = Math.min(g.H - 1, Math.floor((Math.max(ay, by, cy) - g.y0) / H - 0.5))
      for (let jj = j0; jj <= j1; jj++) {
        const py = g.y0 + (jj + 0.5) * H
        for (let ii = i0; ii <= i1; ii++) {
          const px = g.x0 + (ii + 0.5) * H
          if (sg * ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) >= 0 && sg * ((cx - bx) * (py - by) - (cy - by) * (px - bx)) >= 0 &&
            sg * ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) >= 0) m[jj * g.W + ii] = 1
        }
      }
    }
  }
  return m
}
/** Distance (px) de chaque cellule à la cellule la plus proche où `m` vaut `val`
 * (transformée exacte de Felzenszwalb). */
function distance(m, g, val) {
  const INF = 1e20, W = g.W, Hh = g.H
  const d = new Float64Array(W * Hh)
  for (let k = 0; k < m.length; k++) d[k] = m[k] === val ? 0 : INF
  const L = Math.max(W, Hh)
  const f = new Float64Array(L), dd = new Float64Array(L), v = new Int32Array(L), z = new Float64Array(L + 1)
  const passe = (len) => {
    let k = 0
    v[0] = 0; z[0] = -INF; z[1] = INF
    for (let q = 1; q < len; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]) }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF
    }
    k = 0
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; dd[q] = (q - v[k]) * (q - v[k]) + f[v[k]] }
  }
  for (let x = 0; x < W; x++) { for (let y = 0; y < Hh; y++) f[y] = d[y * W + x]; passe(Hh); for (let y = 0; y < Hh; y++) d[y * W + x] = dd[y] }
  for (let y = 0; y < Hh; y++) { for (let x = 0; x < W; x++) f[x] = d[y * W + x]; passe(W); for (let x = 0; x < W; x++) d[y * W + x] = Math.sqrt(dd[x]) * H }
  return d
}
/** Les deux cartes de distance au bord d'une bande — une fois par bande. */
const cartes = (bande, g) => ({ bande, hors: distance(bande, g, 1), dans: distance(bande, g, 0) })
/** Encre rongée + rebouchée, en px², au-delà de `TOL` px du bord de la bande. */
function forme(touche, c, obtenu) {
  const { bande, hors: horsBande, dans: dansBande } = c
  let ronge = 0, rebouche = 0
  for (let k = 0; k < touche.length; k++) {
    if (touche[k] && !bande[k] && !obtenu[k] && horsBande[k] > TOL) ronge++
    if (obtenu[k] && bande[k] && dansBande[k] > TOL) rebouche++
  }
  return { ronge: ronge * H * H, rebouche: rebouche * H * H }
}
const copie = (g) => ({ positions: g.positions.slice(0, g.vertexCount * 2), indices: g.indices.slice(0, g.indexCount), vertexCount: g.vertexCount, indexCount: g.indexCount })
/** Index du premier point de la paire doublée (jumeau juste après), −1 sinon. */
function paire(b) {
  for (let i = 1; i + 1 < b.length / 3; i++) if (b[i * 3] === b[i * 3 + 3] && b[i * 3 + 1] === b[i * 3 + 4]) return i
  return -1
}
/** Le débord du point `i` au-delà du bout le plus exposé (cf. `debordEn`). */
function debord(b, i) {
  const n = b.length / 3, x = b[i * 3], y = b[i * 3 + 1], r = b[i * 3 + 2], k = (n - 1) * 3
  return Math.max(r - Math.hypot(x - b[0], y - b[1]) - b[2], r - Math.hypot(x - b[k], y - b[k + 1]) - b[k + 2])
}

/* ──────────────────────── la chaîne de planifierGomme ──────────────────────── */

/**
 * La décision d'UN trait sous UNE bande, dans l'ordre de `planifierGomme`.
 * `filet = false` rejoue la chaîne d'avant le filet (contre-preuve).
 */
function planifier(M, cible, bandeBaked, filet) {
  const { T } = M
  let rB = 0
  for (let i = 2; i < bandeBaked.length; i += 3) rB = Math.max(rB, bandeBaked[i])
  const poly = T.contourDeBande(bandeBaked)
  const bandeDebordante = filet && T.debordDesBouts(bandeBaked) > TOL
  const sections = T.sectionsTransverses(cible, poly)
  const mord = sections.some((s) => s.length > 0)
  const aveugle = T.bandeInvisibleAT1(cible, sections, poly, rB, { reste: 1e7 })
  const infidele = T.morsurePartielleInfidele(cible, sections, poly, true, true)
  const dansEncre = !mord && !aveugle && infidele === null && T.sommetDansEncre(cible, poly)
  const debordant = filet && T.disqueDebordantEntame(cible, poly, true, TOL)
  if (!mord && !aveugle && infidele === null && !dansEncre && !debordant) return { issue: 'rien' }
  if (bandeDebordante) return { issue: 'refus', cause: 'bande à fuseaux' }
  if (aveugle) return { issue: 'refus', cause: 'aveugle' }
  if (dansEncre) return { issue: 'refus', cause: 'dans l’encre' }
  if (infidele === 'embout') return { issue: 'refus', cause: 'embout' }
  if (debordant) return { issue: 'refus', cause: 'disque débordant' }
  if (infidele === 'partielle') return { issue: 'refus', cause: 'partielle' }
  const rubans = T.rubansDepuisSections(cible, sections, true, true, undefined, undefined, poly, true)
  const survivants = rubans.filter((r) => !r.inside)
  let fen = 0
  for (const r of survivants) fen = Math.max(fen, r.frontiereFenetre ?? 0)
  if (fen > TOL) return { issue: 'refus', cause: 'frontière' }
  if (survivants.length === 0) return { issue: 'avalé' }
  return { issue: 'découpe', survivants }
}

/** Ce que rend la décision, rastérisé — cf. l'en-tête. */
function obtenu(M, dec, cibleBaked, brosse, toucheR, bandeR, g) {
  if (dec.issue === 'refus') {
    const m = new Uint8Array(g.W * g.H)
    for (let k = 0; k < m.length; k++) m[k] = toucheR[k] && !bandeR[k] ? 1 : 0
    return m
  }
  if (dec.issue === 'rien') return toucheR
  if (dec.issue === 'avalé') return new Uint8Array(g.W * g.H)
  const bb = M.A.bakedBrush(brosse)
  return raster(dec.survivants.map((r) => copie(M.A.tessellateStroke(r.points,
    { ...bb, capStart: r.capStart, capEnd: r.capEnd, netCut: true, cutStartDir: r.dirStart, cutEndDir: r.dirEnd }))), g)
}

/** Une bande droite de `L` px par (cx, cy), à l'angle `a`, décalée de `off`. */
function bandePoints(cx, cy, a, off, L = 60, pas = 2) {
  const nx = -Math.sin(a), ny = Math.cos(a), pts = []
  for (let t = -L / 2; t <= L / 2; t += pas) pts.push([cx + t * Math.cos(a) + off * nx, cy + t * Math.sin(a) + off * ny, PRESSION])
  return pts
}

/* ──────────────────────── la lame, répliquée (P2) ──────────────────────── */

function cutBakedByLineReplique(T, baked, line) {
  const n = baked.length / 3
  const pieces = []
  if (n < 2) return pieces
  let run = [baked[0], baked[1], baked[2]]
  let capStart = true, dirStart
  for (let i = 1; i < n; i++) {
    const ax = baked[(i - 1) * 3], ay = baked[(i - 1) * 3 + 1], ar = baked[(i - 1) * 3 + 2]
    const bx = baked[i * 3], by = baked[i * 3 + 1], br = baked[i * 3 + 2]
    const cr = []
    const rx = bx - ax, ry = by - ay
    for (let k = 1; k < line.length / 2; k++) {
      const cx = line[(k - 1) * 2], cy = line[(k - 1) * 2 + 1], sx = line[k * 2] - cx, sy = line[k * 2 + 1] - cy
      const den = rx * sy - ry * sx
      if (den === 0) continue
      const t = ((cx - ax) * sy - (cy - ay) * sx) / den
      const u = ((cx - ax) * ry - (cy - ay) * rx) / den
      if (t > 1e-7 && t < 1 - 1e-7 && u >= 0 && u < 1) cr.push([t, k])
    }
    cr.sort((p, q) => p[0] - q[0])
    for (const [t, k] of cr) {
      const cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t, rr = ar + (br - ar) * t
      const ex = line[k * 2] - line[(k - 1) * 2], ey = line[k * 2 + 1] - line[(k - 1) * 2 + 1], eL = Math.hypot(ex, ey)
      let plan
      if (eL > 1e-9) {
        const nx = -ey / eL, ny = ex / eL
        if (T.planFaisable(nx, ny, rx, ry, rr, Math.hypot(rx, ry))) plan = nx * rx + ny * ry > 0 ? [nx, ny] : [-nx, -ny]
      }
      run.push(cx, cy, rr)
      if (run.length >= 6) pieces.push({ points: Float32Array.from(run), capStart, capEnd: false, dirStart, dirEnd: plan })
      run = [cx, cy, rr]
      capStart = false
      dirStart = plan
    }
    run.push(bx, by, br)
  }
  if (run.length >= 6) pieces.push({ points: Float32Array.from(run), capStart, capEnd: true, dirStart, dirEnd: undefined })
  return pieces
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('GOMME, SIMPLIFIER, LASSO ET LAME FACE AU CORPS DES TAPS (A28)', async (j) => {
  const t0 = Date.now()
  const M = await bâtir()
  const { A, T, B } = M
  const BR = brosses()
  const main = readFileSync(join(RACINE, 'src/main.ts'), 'utf8')

  /* ── prémisses : l'ordre de planifierGomme, la lame, les filets câblés ── */
  const pg = main.slice(main.indexOf('function planifierGomme('), main.indexOf('function appliquerGomme('))
  const jalons = ['debordDesBouts(bandeBaked) > TOL_FRONTIERE_PX', 'sectionsTransverses(baked, local)', 'bandeInvisibleAT1(baked, sections, local',
    'morsurePartielleInfidele(', 'sommetDansEncre(baked, local)', 'disqueDebordantEntame(baked, local, true,', 'if (bandeDebordante)',
    "plan.refus = 'bande plus fine que le pas du trait'", "plan.refus = 'embout rond mordu en partie'",
    "plan.refus = 'disque intérieur débordant un bout, mordu en partie'", "plan.refus = 'morsure partielle (la découpe n’est exacte que sur une traversée pleine)'",
    'rubansDepuisSections(', 'if (erreurPx > TOL_FRONTIERE_PX)', 'if (survivants.length === 0)']
  const pos = jalons.map((x) => pg.indexOf(x))
  const ordre = pos.every((p, i) => p >= 0 && (i === 0 || p > pos[i - 1]))
  j.cas('P1 · prémisse : `planifierGomme` suit l’ordre que ce banc rejoue (T1, filets, T2, frontière)', 'jalons présents et ordonnés',
    ordre ? 'ordonnés' : `A BOUGÉ — ${jalons.filter((_, i) => pos[i] < 0).join(' ; ') || 'ordre changé'}`, ordre)
  const cl = main.slice(main.indexOf('function cutBakedByLine('), main.indexOf('function cutBakedByLine(') + 5000)
  const lameOk = cl.includes('segLineCrossings(ax, ay, bx, by, lineLocal)') && cl.includes('const cr = ar + (br - ar) * t') &&
    cl.includes('planDeLame(lineLocal, segLineIs[c]!, bx - ax, by - ay, cr, Math.hypot(bx - ax, by - ay))') &&
    main.includes('if (!planFaisable(nx, ny, stx, sty, rayon, pas)) return undefined') &&
    main.includes('if (disqueDebordantEntame(bakedL, lineLocal, false, TOL_FRONTIERE_PX / sc, true)) {\n      if (!s.erase) plateaux++\n      continue')
  j.cas('P2 · prémisse : la lame (`cutBakedByLine`, `planDeLame`) est celle que ce banc réplique, et son filet est câblé', 'relu', lameOk ? 'relu' : 'A BOUGÉ', lameOk)
  const lassoOk = main.includes('if (disqueDebordantEntame(baked, polyLocal, true, TOL_FRONTIERE_PX / sc, true)) {')
  j.cas('P3 · prémisse : le filet du lasso partiel est câblé, sur la PAIRE seule (repli « pris entier / rien »)', 'relu', lassoOk ? 'relu' : 'ABSENT', lassoOk)
  const ci = main.slice(main.indexOf('function couperAuxCiseaux('), main.indexOf('function coupeAvant('))
  const ciseauxOk = ci.includes('if (sommet + 1 < n && jumeau(sommet, sommet + 1)) sommetApres = sommet + 1') &&
    ci.includes('else if (sommet > 0 && jumeau(sommet, sommet - 1)) sommetAvant = sommet - 1') &&
    ci.includes('coupeAvant(baked, bestSeg, sommetAvant, cx, cy, cr)') && ci.includes('coupeApres(baked, bestSeg, sommetApres, cx, cy, cr)') &&
    ci.includes('const EPS_SOMMET = 1e-4') && ci.includes('if (!(arcAvant > cr) || !(arcApres > cr)) {')
  j.cas('P4 · prémisse : les Ciseaux sont ceux que ce banc réplique (projection, sommet, garde d’arc, jumeaux)', 'relu', ciseauxOk ? 'relu' : 'A BOUGÉ', ciseauxOk)

  /* ── (a) la gomme d'usine en travers de touches finies ── */
  const CIBLES = [['pinceauSouple', 14], ['pinceauSouple', 30], ['fusain', 20], ['pen', 6], ['plume', 20], ['paint', 30]]
  const TOUCHES = [
    ['tap', [[100, 100, PRESSION]]],
    ['touche 4 px', [[98, 100, PRESSION], [100, 100, PRESSION], [102, 100, PRESSION]]],
    ['touche 12 px', [[94, 100, PRESSION], [97, 100, PRESSION], [100, 100, PRESSION], [103, 100, PRESSION], [106, 100, PRESSION]]],
  ]
  const resA = { avec: [], sans: [] }
  const issues = {}
  for (const [kind, taille] of CIBLES) {
    const brosse = opts(BR[kind], taille)
    for (const [nomT, pts] of TOUCHES) {
      const cible = A.bakeRadius(pts, brosse)
      let rC = 0
      for (let i = 2; i < cible.length; i += 3) rC = Math.max(rC, cible[i])
      const g = grille(pts, rC + 18)
      const toucheR = raster([copie(A.tessellateStroke(pts, brosse))], g)
      for (const tg of [6, 14, 30]) {
        const gb = gomme(tg)
        for (let deg = 0; deg < 180; deg += 5) for (const off of [-0.6, -0.3, 0, 0.3, 0.6]) {
          const bp = bandePoints(100, 100, (deg * Math.PI) / 180, off * rC)
          const bandeBaked = A.bakeRadius(bp, gb)
          const bandeR = raster([copie(A.tessellateStroke(bp, gb))], g)
          const cb = cartes(bandeR, g)
          for (const [cle, filet] of [['avec', true], ['sans', false]]) {
            const dec = planifier(M, cible, bandeBaked, filet)
            const f = forme(toucheR, cb, obtenu(M, dec, cible, brosse, toucheR, bandeR, g))
            resA[cle].push({ cfg: `${kind} ${taille} · ${nomT} · gomme ${tg} · ${deg}° · décalage ${off} r`, issue: dec.issue, cause: dec.cause, err: f.ronge + f.rebouche, ...f })
            if (filet) { const k = dec.issue + (dec.cause ? ` (${dec.cause})` : ''); issues[k] = (issues[k] ?? 0) + 1 }
          }
        }
      }
    }
  }
  const pire = (l) => l.reduce((m, x) => (x.err > m.err ? x : m), l[0])
  const kos = (l) => l.filter((x) => x.err > EPS_PX2)
  const pA = pire(resA.avec)
  j.cas(`(a) gomme d’usine en travers d’une touche finie (${resA.avec.length} gestes : 36 angles × 5 décalages × 3 gommes × 18 touches) : encre rongée + rebouchée au-delà de 2 px du bord de la bande`,
    `≤ ${EPS_PX2} px² partout`, `${kos(resA.avec).length} au-delà — pire ${pA.err.toFixed(1)} px² (${pA.cfg}, ${pA.issue})`, kos(resA.avec).length === 0)
  j.note(`(a) issues avec le filet : ${Object.entries(issues).map(([k, n]) => `${k} ${n}`).join(' · ')}`)
  const pS = pire(resA.sans)
  const avalesFaux = resA.sans.filter((x) => x.issue === 'avalé' && x.err > EPS_PX2)
  j.cas('contre-preuve (a) : la même chaîne SANS le filet tiendrait la forme', `≤ ${EPS_PX2} px² partout`,
    `${kos(resA.sans).length} au-delà (dont ${avalesFaux.length} touches AVALÉES) — pire ${pS.err.toFixed(1)} px² (${pS.cfg}, ${pS.issue})`,
    kos(resA.sans).length === 0, { contrePreuve: true })

  /* ── (b) une touche de gomme à FUSEAUX en travers d'une ligne de Stylo ── */
  const stylo = opts(BR.pen, 6)
  const resB = { avec: [], sans: [] }
  for (const pas of [2, 1, 0.5]) {
    const lp = []
    for (let x = 100; x <= 220; x += pas) lp.push([x, 100, PRESSION])
    const cible = A.bakeRadius(lp, stylo)
    const g = grille([[140, 70], [180, 130]], 4)
    const toucheR = raster([copie(A.tessellateStroke(lp, stylo))], g)
    for (const fus of [[0.5, 1], [0.3, 0.6], [1, 2]]) {
      const gb = gomme(14, fus)
      for (const d of [0.6, 1.5, 3, 5, 8, 12]) for (const deg of [0, 60, 90]) {
        const a = (deg * Math.PI) / 180
        const bp = [[160 - (d / 2) * Math.cos(a), 100 - (d / 2) * Math.sin(a), PRESSION], [160 + (d / 2) * Math.cos(a), 100 + (d / 2) * Math.sin(a), PRESSION]]
        const bandeBaked = A.bakeRadius(bp, gb)
        const bandeR = raster([copie(A.tessellateStroke(bp, gb))], g)
        const cb = cartes(bandeR, g)
        for (const [cle, filet] of [['avec', true], ['sans', false]]) {
          const dec = planifier(M, cible, bandeBaked, filet)
          const f = forme(toucheR, cb, obtenu(M, dec, cible, stylo, toucheR, bandeR, g))
          resB[cle].push({ cfg: `ligne pas ${pas} · gomme 14 fuseaux ${fus.join('/')} · touche ${d} px à ${deg}°`, issue: dec.issue, cause: dec.cause, err: f.ronge + f.rebouche, ...f })
        }
      }
    }
  }
  const pB = pire(resB.avec)
  j.cas(`(b) touche de gomme à fuseaux en travers d’une ligne (${resB.avec.length} gestes) : découpé ⊇ bande FINIE (rien de rebouché), sinon refus`,
    `≤ ${EPS_PX2} px² partout`, `${kos(resB.avec).length} au-delà — pire ${pB.err.toFixed(1)} px² (${pB.cfg}, ${pB.issue}${pB.cause ? ' · ' + pB.cause : ''})`, kos(resB.avec).length === 0)
  const pBs = pire(resB.sans)
  j.cas('contre-preuve (b) : sans le filet, la fente découpée contiendrait la bande finie', `≤ ${EPS_PX2} px² partout`,
    `${kos(resB.sans).length} au-delà — pire ${pBs.err.toFixed(1)} px² rebouchés (${pBs.cfg}, ${pBs.issue})`, kos(resB.sans).length === 0, { contrePreuve: true })

  /* ── (c) Simplifier garde le corps ── */
  const rRendu = (pts, bb) => { const c = A.centerlineFor(pts, bb); let m = 0; for (const r of c.r) m = Math.max(m, r); return m }
  const resC = []
  for (const [kind, taille] of [['pen', 6], ['pinceauSouple', 14], ['fusain', 20]]) {
    const brosse = opts(BR[kind], taille)
    const bb = A.bakedBrush(brosse)
    for (const [nom, pts] of [['tap', [[100, 100, PRESSION]]], ['touche 6 px', [[100, 100, PRESSION], [103, 100, PRESSION], [106, 100, PRESSION]]],
      ['jeté 40 px', [[100, 100, PRESSION], [113, 100, PRESSION], [126, 100, PRESSION], [140, 100, PRESSION]]]]) {
      const baked = A.bakeRadius(pts, brosse)
      const r0 = rRendu(baked, bb)
      for (const tol of [0.25, 0.5, 1, 2]) {
        const a = A.simplifyBaked(baked, tol).points, b = B.simplifyBaked(baked, tol).points
        resC.push({ cfg: `${kind} ${taille} · ${nom} · tolérance ${tol}`, ra: rRendu(a, bb) / r0, rb: rRendu(b, bb) / r0 })
      }
    }
  }
  const pC = resC.reduce((m, x) => (x.ra < m.ra ? x : m), resC[0])
  j.cas(`(c) Simplifier garde le corps d’une touche : rayon max RENDU après / avant (${resC.length} cas)`, '≥ 0,98',
    `pire ${pC.ra.toFixed(3)} (${pC.cfg})`, pC.ra >= 0.98)
  const pCb = resC.reduce((m, x) => (x.rb < m.rb ? x : m), resC[0])
  j.cas('contre-preuve (c) : le Simplifier d’avant (Douglas-Peucker sur x, y seuls) garderait le corps', '≥ 0,98',
    `pire ${pCb.rb.toFixed(3)} (${pCb.cfg})`, pCb.rb >= 0.98, { contrePreuve: true })
  // Ce que le critère de rayon coûte à un trait ORDINAIRE : dense, pression variable.
  const lp = []
  for (let i = 0; i <= 180; i++) lp.push([100 + 2 * i, 100 + 20 * Math.sin(i / 15), 0.3 + 0.6 * Math.abs(Math.sin(i / 11))])
  const bo = A.bakeRadius(lp, opts(BR.pen, 6))
  for (const tol of [0.5, 1]) {
    j.note(`Simplifier, trait ordinaire de 180 points à pression variable, tolérance ${tol} : ${bo.length / 3} → ${A.simplifyBaked(bo, tol).points.length / 3} points (avant la tranche : ${B.simplifyBaked(bo, tol).points.length / 3})`)
  }

  /* ── (d) lasso partiel et lame sur un gros tap et une touche courte ── */
  const resD = { lasso: [], lame: [], perteLameSans: [], perteLassoSans: [] }
  for (const [kind, taille, nomT, pts] of [['pinceauSouple', 30, 'tap', TOUCHES[0][1]], ['fusain', 20, 'tap', TOUCHES[0][1]],
    ['pinceauSouple', 30, 'touche 12 px', TOUCHES[2][1]], ['fusain', 20, 'touche 4 px', TOUCHES[1][1]]]) {
    const brosse = opts(BR[kind], taille)
    const cible = A.bakeRadius(pts, brosse)
    const q = paire(cible)
    if (q < 0) throw new Error(`${kind} ${taille} ${nomT} : pas de paire de plateau`)
    const qx = cible[q * 3], qy = cible[q * 3 + 1], rC = cible[q * 3 + 2]
    const debQ = debord(cible, q)
    const g = grille(pts, rC + 6)
    const toucheR = raster([copie(A.tessellateStroke(pts, brosse))], g)
    const bb = A.bakedBrush(brosse)
    for (let deg = 0; deg < 180; deg += 5) for (const off of [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2]) {
      const a = (deg * Math.PI) / 180, nx = -Math.sin(a), ny = Math.cos(a)
      const ox = qx + off * rC * nx, oy = qy + off * rC * ny
      // Le bord du lasso passe par (ox, oy) le long de a ; le lasso couvre le côté +n.
      const L = 400
      const poly = [ox - L * Math.cos(a), oy - L * Math.sin(a), ox + L * Math.cos(a), oy + L * Math.sin(a),
        ox + L * Math.cos(a) + L * nx, oy + L * Math.sin(a) + L * ny, ox - L * Math.cos(a) + L * nx, oy - L * Math.sin(a) + L * ny]
      const line = [ox - L * Math.cos(a), oy - L * Math.sin(a), ox + L * Math.cos(a), oy + L * Math.sin(a)]
      // Le bord entre de plus de 2 px dans le disque de la paire, et ce disque
      // déborde un bout de plus de 2 px : le filet DOIT se lever.
      const entre = Math.abs(off) * rC < rC - TOL && debQ > TOL
      const loin = Math.abs(off) * rC > rC + 1
      const dLasso = T.disqueDebordantEntame(cible, poly, true, TOL, true)
      const dLame = T.disqueDebordantEntame(cible, line, false, TOL, true)
      resD.lasso.push({ ok: entre ? dLasso : loin ? !dLasso : true, cfg: `${kind} ${taille} ${nomT} · ${deg}° · ${off} r`, dLasso, entre })
      resD.lame.push({ ok: entre ? dLame : loin ? !dLame : true, cfg: `${kind} ${taille} ${nomT} · ${deg}° · ${off} r`, dLame, entre })
      // SANS le filet — ce que la lame faisait : trancher la CORDE (~0,7 px, d'où
      // des lames qui passent à quelques dixièmes de px du corps), puis tesseller
      // les morceaux avec leur plan de coupe. Attendu : toute l'encre reste.
      if (off === 0 && nomT === 'tap') {
        for (const dq of [-0.2, -0.1, 0.1, 0.2]) {
          const lq = [qx + dq * nx - L * Math.cos(a), qy + dq * ny - L * Math.sin(a), qx + dq * nx + L * Math.cos(a), qy + dq * ny + L * Math.sin(a)]
          const pieces = cutBakedByLineReplique(T, cible, lq)
          if (pieces.length < 2) continue
          const got = raster(pieces.map((p) => copie(A.tessellateStroke(p.points, { ...bb, capStart: p.capStart, capEnd: p.capEnd, netCut: true, cutStartDir: p.dirStart, cutEndDir: p.dirEnd }))), g)
          let perdu = 0, aire = 0
          for (let k = 0; k < toucheR.length; k++) { aire += toucheR[k]; if (toucheR[k] && !got[k]) perdu++ }
          resD.perteLameSans.push({ cfg: `${kind} ${taille} · ${deg}° · à ${dq} px de la paire`, frac: perdu / aire })
          if (!T.disqueDebordantEntame(cible, lq, false, TOL, true)) resD.lame.push({ ok: false, cfg: `${kind} ${taille} · ${deg}° · lame par la corde NON refusée` })
        }
      }
      // SANS le filet — ce que le lasso faisait : la chaîne T1/T2 du lasso.
      const sections = T.sectionsTransverses(cible, poly)
      if (sections.some((s) => s.length > 0)) {
        const rubans = T.rubansDepuisSections(cible, sections, true, true, undefined, undefined, poly)
        const pris = raster(rubans.filter((r) => r.inside).map((r) => copie(A.tessellateStroke(r.points, { ...bb, capStart: r.capStart, capEnd: r.capEnd, netCut: true, cutStartDir: r.dirStart, cutEndDir: r.dirEnd }))), g)
        const lassoR = new Uint8Array(g.W * g.H)
        for (let jj = 0; jj < g.H; jj++) for (let ii = 0; ii < g.W; ii++) lassoR[jj * g.W + ii] = T.pointInPoly(g.x0 + (ii + 0.5) * H, g.y0 + (jj + 0.5) * H, poly) ? 1 : 0
        let attendu = 0, faux = 0
        for (let k = 0; k < toucheR.length; k++) { const att = toucheR[k] && lassoR[k]; attendu += att; if (att !== (pris[k] ? 1 : 0) && toucheR[k]) faux++ }
        resD.perteLassoSans.push({ cfg: `${kind} ${taille} · ${deg}° · ${off} r`, frac: faux / Math.max(1, attendu) })
      }
    }
  }
  const nKo = (l) => l.filter((x) => !x.ok)
  j.cas(`(d) lasso : le filet de PAIRE se lève dès que le bord entre de plus de 2 px dans le corps d’un tap ou d’une touche courte, et pas au large (${resD.lasso.length} bords)`, '0 écart',
    `${nKo(resD.lasso).length} écart(s)${nKo(resD.lasso).length ? ' — ' + nKo(resD.lasso).slice(0, 3).map((x) => x.cfg).join(' ; ') : ''}`, nKo(resD.lasso).length === 0)
  j.cas(`(d) lame : même décision pour une lame qui traverse le corps (${resD.lame.length} lames)`, '0 écart',
    `${nKo(resD.lame).length} écart(s)${nKo(resD.lame).length ? ' — ' + nKo(resD.lame).slice(0, 3).map((x) => x.cfg).join(' ; ') : ''}`, nKo(resD.lame).length === 0)
  const pl = resD.perteLameSans.reduce((m, x) => (x.frac > m.frac ? x : m), { frac: 0, cfg: '—' })
  j.cas('contre-preuve (d) : SANS le filet, la lame qui tranche la corde d’un tap garderait toute son encre', 'perte ≤ 2 %',
    `${resD.perteLameSans.length} lames tranchent la corde · pire perte ${(100 * pl.frac).toFixed(0)} % de la touche (${pl.cfg})`, pl.frac <= 0.02, { contrePreuve: true })
  const plo = resD.perteLassoSans.reduce((m, x) => (x.frac > m.frac ? x : m), { frac: 0, cfg: '—' })
  j.note(`sans le filet, le lasso qui entame un tap prenait une autre forme que celle du lasso : ${resD.perteLassoSans.length} bords, pire ${(100 * plo.frac).toFixed(0)} % de l’encre attendue fausse (${plo.cfg})`)

  /* ── (e) les traits ORDINAIRES : le lasso et la lame gardent le chemin de HEAD ── */
  // La matrice de la garde (30/09) : 11 brosses à fuseaux × 2 tailles × stylet et
  // souris × droite et courbe × 150 et 1 000 px/s × 360 et 60 px, coupes à s ≤ 50 px
  // du départ — là où le départ bombé déborde (A39).
  const eGeste = (forme, v, L, stylet) => {
    const a = v / 0.06, arc = (t) => (t < 0.06 ? 0.5 * a * t * t : 0.5 * v * 0.06 + v * (t - 0.06)), out = []
    for (let i = 0; ; i++) {
      const s = Math.min(L, arc(i / 120))
      let x, y
      if (forme === 'courbe') { const R = 140, th = s / R; x = 200 + R * Math.sin(th); y = 400 - R * (1 - Math.cos(th)) } else { x = 200 + s; y = 400 }
      out.push([x, y, stylet ? PRESSION : 0.5])
      if (s >= L) break
    }
    return out
  }
  const resE = { traits: 0, avecPaire: 0, sansPaire: 0, bakeIdentique: 0, filetPaire: 0, filetLarge: 0, filetPaireSurPaire: 0, coupes: 0 }
  for (const [kind, d] of Object.entries(BR)) {
    if (!(d.taperStart > 0 || d.taperEnd > 0)) continue
    for (const taille of [...new Set([d.def, Math.min(30, d.max)])]) for (const stylet of [true, false]) {
      if (!stylet && !d.defPressure) continue
      const o = { ...opts(d, taille), simulatePressure: d.defPressure ? !stylet : false }
      for (const forme of ['droite', 'courbe']) for (const v of [150, 1000]) for (const L of [360, 60]) {
        const pts = eGeste(forme, v, L, stylet)
        const cible = A.bakeRadius(pts, o)
        const aPaire = paire(cible) >= 0
        resE.traits++
        if (aPaire) resE.avecPaire++
        else {
          resE.sansPaire++
          const b = B.bakeRadius(pts, o)
          if (b.length === cible.length && b.every((x, k) => Object.is(x, cible[k]))) resE.bakeIdentique++
        }
        const cum = [0]
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
        const enS = (s) => {
          let i = 1
          while (i < pts.length - 1 && cum[i] < s) i++
          const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)
          return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f, Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0])]
        }
        for (const s of [0, 2, 5, 8, 12, 18, 25, 35, 50]) for (const da of [0, 30, -30, 60]) {
          const [x, y, a] = enS(s), ab = a + Math.PI / 2 + (da * Math.PI) / 180, ux = Math.cos(ab), uy = Math.sin(ab), nx = -uy, ny = ux
          const poly = [x - 1000 * ux, y - 1000 * uy, x + 1000 * ux, y + 1000 * uy, x + 1000 * ux + 1000 * nx, y + 1000 * uy + 1000 * ny, x - 1000 * ux + 1000 * nx, y - 1000 * uy + 1000 * ny]
          const line = [x - 200 * ux, y - 200 * uy, x + 200 * ux, y + 200 * uy]
          for (const [f, fermee] of [[poly, true], [line, false]]) {
            resE.coupes++
            const p = T.disqueDebordantEntame(cible, f, fermee, TOL, true)
            if (p) { if (aPaire) resE.filetPaireSurPaire++; else resE.filetPaire++ }
            if (T.disqueDebordantEntame(cible, f, fermee, TOL)) resE.filetLarge++
          }
        }
      }
    }
  }
  j.cas(`(e) traits ordinaires (sans paire) : le filet du lasso et de la lame ne se lève JAMAIS — chemin de HEAD (${resE.sansPaire} traits, bords et lames à s ≤ 50 px du départ)`,
    '0 levée · baké ≡ HEAD au bit', `${resE.filetPaire} levée(s) · baké ≡ HEAD ${resE.bakeIdentique}/${resE.sansPaire}`, resE.filetPaire === 0 && resE.bakeIdentique === resE.sansPaire)
  j.note(`(e) ${resE.traits} traits de la matrice de la garde, dont ${resE.avecPaire} COURTS qui portent la paire (le filet s'y lève ${resE.filetPaireSurPaire} fois sur leurs coupes) ; le filet LARGE (tout disque débordant, retiré du lasso et de la lame) se levait ${resE.filetLarge} fois sur ${resE.coupes} coupes`)

  /* ── (f) les Ciseaux sur la paire ── */
  // Réplique de `couperAuxCiseaux` (P4) : projection sur la polyligne bakée,
  // sommet de coupure, garde d'arc, puis les deux morceaux.
  const ciseaux = (baked, lx, ly, jumeaux) => {
    const n = baked.length / 3
    let bestSeg = 0, bestT = 0, bestD2 = Infinity
    for (let i = 1; i < n; i++) {
      const ax = baked[(i - 1) * 3], ay = baked[(i - 1) * 3 + 1], vx = baked[i * 3] - ax, vy = baked[i * 3 + 1] - ay
      const len2 = vx * vx + vy * vy
      let t = len2 > 0 ? ((lx - ax) * vx + (ly - ay) * vy) / len2 : 0
      if (t < 0) t = 0
      else if (t > 1) t = 1
      const dx = lx - (ax + vx * t), dy = ly - (ay + vy * t), d2 = dx * dx + dy * dy
      if (d2 < bestD2) { bestD2 = d2; bestSeg = i; bestT = t }
    }
    const ax = baked[(bestSeg - 1) * 3], ay = baked[(bestSeg - 1) * 3 + 1], ar = baked[(bestSeg - 1) * 3 + 2]
    const bx = baked[bestSeg * 3], by = baked[bestSeg * 3 + 1], br = baked[bestSeg * 3 + 2]
    const cx = ax + (bx - ax) * bestT, cy = ay + (by - ay) * bestT, cr = ar + (br - ar) * bestT
    const surA = Math.hypot(cx - ax, cy - ay) < 1e-4, surB = Math.hypot(cx - bx, cy - by) < 1e-4
    const sommet = surA ? bestSeg - 1 : surB ? bestSeg : -1
    let sA = sommet, sB = sommet
    const jum = (i, j2) => baked[i * 3] === baked[j2 * 3] && baked[i * 3 + 1] === baked[j2 * 3 + 1]
    if (jumeaux && sommet >= 0) {
      if (sommet + 1 < n && jum(sommet, sommet + 1)) sB = sommet + 1
      else if (sommet > 0 && jum(sommet, sommet - 1)) sA = sommet - 1
    }
    let arcAvant = 0
    for (let i = 1; i < bestSeg; i++) arcAvant += Math.hypot(baked[i * 3] - baked[(i - 1) * 3], baked[i * 3 + 1] - baked[(i - 1) * 3 + 1])
    arcAvant += Math.hypot(cx - ax, cy - ay)
    let arcApres = Math.hypot(bx - cx, by - cy)
    for (let i = bestSeg + 1; i < n; i++) arcApres += Math.hypot(baked[i * 3] - baked[(i - 1) * 3], baked[i * 3 + 1] - baked[(i - 1) * 3 + 1])
    if (!(arcAvant > cr) || !(arcApres > cr)) return null
    const avant = sA >= 0 ? baked.slice(0, (sA + 1) * 3) : Float32Array.from([...baked.subarray(0, bestSeg * 3), cx, cy, cr])
    const apres = sB >= 0 ? baked.slice(sB * 3) : Float32Array.from([cx, cy, cr, ...baked.subarray(bestSeg * 3)])
    return { avant, apres, cx, cy, sommet }
  }
  const resF = { avec: [], sans: [], refusees: 0 }
  for (const [kind, taille] of [['pen', 6], ['plume', 6], ['bille', 8], ['crayon', 4], ['pinceauSouple', 14], ['plume', 20]]) {
    const brosse = opts(BR[kind], taille)
    const bb = A.bakedBrush(brosse)
    for (const [nomT, pts] of [['touche 12 px', TOUCHES[2][1]], ['jeté 40 px', [[100, 100, PRESSION], [113, 100, PRESSION], [126, 100, PRESSION], [140, 100, PRESSION]]]]) {
      const baked = A.bakeRadius(pts, brosse)
      const q = paire(baked)
      if (q < 0) continue
      const qx = baked[q * 3], qy = baked[q * 3 + 1], rQ = baked[q * 3 + 2]
      // L'axe du trait à la paire, et sa normale.
      const tx0 = qx - baked[(q - 1) * 3], ty0 = qy - baked[(q - 1) * 3 + 1], tl = Math.hypot(tx0, ty0), tx = tx0 / tl, ty = ty0 / tl
      const g = grille([[qx - rQ, qy - rQ], [qx + rQ, qy + rQ]], rQ + 4)
      for (const dn of [-0.6, -0.3, 0, 0.3, 0.6]) {
        for (const [cle, jumeaux] of [['avec', true], ['sans', false]]) {
          const c = ciseaux(baked, qx - ty * dn * rQ, qy + tx * dn * rQ, jumeaux)
          if (c === null) { if (jumeaux) resF.refusees++; continue }
          const mA = raster([copie(A.tessellateStroke(c.avant, { ...bb, capStart: true, capEnd: false, netCut: true }))], g)
          const mB = raster([copie(A.tessellateStroke(c.apres, { ...bb, capStart: false, capEnd: true, netCut: true }))], g)
          // Encre de chaque morceau passée de l'AUTRE côté du plan de coupure, au-delà d'1 px.
          let fuite = 0
          for (let jj = 0; jj < g.H; jj++) for (let ii = 0; ii < g.W; ii++) {
            const k = jj * g.W + ii, u = (g.x0 + (ii + 0.5) * H - c.cx) * tx + (g.y0 + (jj + 0.5) * H - c.cy) * ty
            if ((mA[k] && u > 1) || (mB[k] && u < -1)) fuite++
          }
          resF[cle].push({ cfg: `${kind} ${taille} · ${nomT} · visée à ${dn} r de l’axe`, fuite: fuite * H * H, surPaire: c.sommet >= 0 })
        }
      }
    }
  }
  const pF = resF.avec.reduce((m, x) => (x.fuite > m.fuite ? x : m), resF.avec[0])
  j.cas(`(f) Ciseaux sur la paire d’une touche : chaque morceau s’arrête au plan de coupure (${resF.avec.length} coupes, ${resF.avec.filter((x) => x.surPaire).length} tombées sur la paire)`,
    `≤ ${EPS_PX2} px² passés de l’autre côté`, `pire ${pF.fuite.toFixed(1)} px² (${pF.cfg})`, pF.fuite <= EPS_PX2 && resF.avec.some((x) => x.surPaire))
  const pFs = resF.sans.reduce((m, x) => (x.fuite > m.fuite ? x : m), resF.sans[0])
  j.cas('contre-preuve (f) : en coupant au premier jumeau (règle d’avant), le morceau d’après s’arrêterait au plan', `≤ ${EPS_PX2} px²`,
    `pire ${pFs.fuite.toFixed(1)} px² (${pFs.cfg}) — bout ROND`, pFs.fuite <= EPS_PX2, { contrePreuve: true })
  j.note(`(f) visées refusées par le garde d’arc (« trop près du bout ») : ${resF.refusees}`)
  j.note(`${((Date.now() - t0) / 1000).toFixed(0)} s`)
})
