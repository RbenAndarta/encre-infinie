// RELEVÉ A39 (30/09, implémenteur A28) — réplique HORS navigateur du lasso
// (`selectByLasso` : sections transverses → rubans, sinon `clipBakedByPoly`) et de
// la lame (`cutBakedByLine`), sur les traits ORDINAIRES (sans paire) de la matrice
// de la garde : 11 brosses à fuseaux × tailles × stylet/souris × droite/courbe ×
// 150/1 000 px/s × 360/60 px, bord ou lame à s ∈ {0…50} px du départ, angles
// {0, ±30, 60}. Mesure : encre du trait baké entier absente de TOUS les morceaux,
// au-delà de 2 px du bord de coupe, grille au ¼ px. Repère unique (zoom 1).
// ⚠️ Réplique, pas le moteur : le soupçon « chemin transverse » (constats, A39)
// en vient et peut en être un artefact. ~5 min ; SANS_LAME=1 pour le lasso seul.
//
//     node docs/atelier/a39-releve.mjs
import { readFileSync, mkdtempSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
const R = join(dirname(fileURLToPath(import.meta.url)), '../..')
const esbuild = await import(join(R, 'node_modules/esbuild/lib/main.js'))
const tmp = mkdtempSync(join(tmpdir(), 'diag-e-'))
const M = {}
for (const [nom, e] of [['A', join(R, 'src/tessellate.ts')], ['T', join(R, 'src/transverse.ts')]]) {
  await esbuild.build({ entryPoints: [e], bundle: true, format: 'esm', platform: 'node', outfile: join(tmp, `${nom}.mjs`), logLevel: 'warning', absWorkingDir: R, nodePaths: [join(R, 'node_modules')] })
  M[nom] = await import(join(tmp, `${nom}.mjs`))
}
const { A, T } = M
const src = readFileSync(join(R, 'src/tools.ts'), 'utf8')
const debut = src.indexOf('const BRUSHES: Record<BrushKind, BrushDef> = {')
const BR = {}
for (const l of src.slice(debut, src.indexOf('\n}\n', debut)).split('\n')) { const m = /^\s+(\w+): (\{.*\}),?\s*$/.exec(l); if (m) BR[m[1]] = Function(`return ${m[2]}`)() }
const PRESSION = 0.7, TOL = 2
const opts = (d, t) => ({ size: t, thinning: d.defPressure ? d.thinning : 0, streamline: d.defStreamline, simulatePressure: false, taperStart: d.taperStart * t, taperEnd: d.taperEnd * t, taperTip: d.defTaperTip, tip: d.defTip, grain: 0 })
const eGeste = (forme, v, L, stylet) => {
  const a = v / 0.06, arc = (t) => (t < 0.06 ? 0.5 * a * t * t : 0.5 * v * 0.06 + v * (t - 0.06)), out = []
  for (let i = 0; ; i++) { const s = Math.min(L, arc(i / 120)); let x, y
    if (forme === 'courbe') { const R = 140, th = s / R; x = 200 + R * Math.sin(th); y = 400 - R * (1 - Math.cos(th)) } else { x = 200 + s; y = 400 }
    out.push([x, y, stylet ? PRESSION : 0.5]); if (s >= L) break }
  return out
}
function paire(b) { for (let i = 1; i + 1 < b.length / 3; i++) if (b[i * 3] === b[i * 3 + 3] && b[i * 3 + 1] === b[i * 3 + 4]) return i; return -1 }
function debord(b, i) { const n = b.length / 3, x = b[i * 3], y = b[i * 3 + 1], r = b[i * 3 + 2], k = (n - 1) * 3
  return Math.max(r - Math.hypot(x - b[0], y - b[1]) - b[2], r - Math.hypot(x - b[k], y - b[k + 1]) - b[k + 2]) }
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
const copie = (g) => ({ positions: g.positions.slice(0, g.vertexCount * 2), indices: g.indices.slice(0, g.indexCount), vertexCount: g.vertexCount, indexCount: g.indexCount })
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

const H = 0.25
const SANS_LAME = process.env.SANS_LAME === '1'
const MORSURE_MIN_PX = 1
function segPoly(ax, ay, bx, by, poly) { // t des croisements du segment avec les arêtes du polygone fermé
  const out = [], rx = bx - ax, ry = by - ay, m = poly.length / 2
  for (let k = 0; k < m; k++) {
    const cx = poly[k * 2], cy = poly[k * 2 + 1], sx = poly[((k + 1) % m) * 2] - cx, sy = poly[((k + 1) % m) * 2 + 1] - cy
    const den = rx * sy - ry * sx
    if (den === 0) continue
    const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den
    if (t > 1e-7 && t < 1 - 1e-7 && u >= 0 && u < 1) out.push(t)
  }
  return out.sort((a, b) => a - b)
}
function clip(baked, poly) {
  const n = baked.length / 3, runs = []
  const bp = [baked[0], baked[1], baked[2]]
  for (let i = 1; i < n; i++) {
    const ax = baked[(i - 1) * 3], ay = baked[(i - 1) * 3 + 1], ar = baked[(i - 1) * 3 + 2], bx = baked[i * 3], by = baked[i * 3 + 1], br = baked[i * 3 + 2]
    for (const t of segPoly(ax, ay, bx, by, poly)) bp.push(ax + (bx - ax) * t, ay + (by - ay) * t, ar + (br - ar) * t)
    bp.push(bx, by, br)
  }
  const m = bp.length / 3
  let run = [bp[0], bp[1], bp[2]], runIn = T.pointInPoly((bp[0] + bp[3]) / 2, (bp[1] + bp[4]) / 2, poly), capStart = true
  for (let k = 1; k < m; k++) {
    const x = bp[k * 3], y = bp[k * 3 + 1], r = bp[k * 3 + 2], px = bp[(k - 1) * 3], py = bp[(k - 1) * 3 + 1]
    const midIn = T.pointInPoly((px + x) / 2, (py + y) / 2, poly)
    if (midIn === runIn) run.push(x, y, r)
    else {
      if (run.length >= 6) runs.push({ points: Float32Array.from(run), inside: runIn, capStart, capEnd: false })
      run = [px, py, bp[(k - 1) * 3 + 2], x, y, r]; runIn = midIn; capStart = false
    }
  }
  if (run.length >= 6) runs.push({ points: Float32Array.from(run), inside: runIn, capStart, capEnd: true })
  return runs
}
function decoupeUtile(runs) {
  for (const r of runs) { if (r.inside) continue; const p = r.points; if (p.length < 6) continue
    let arc = 0; for (let i = 3; i < p.length; i += 3) arc += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2])
    let seuil = 0; if (!r.capStart && p[2] > seuil) seuil = p[2]; if (!r.capEnd && p[p.length - 1] > seuil) seuil = p[p.length - 1]
    if (arc > seuil) return true }
  return false
}
function mordLaLargeur(baked, sections) {
  for (let i = 0; i < sections.length; i++) { const sec = sections[i]; if (sec.length === 0) continue
    let pris = 0; for (let k = 0; k + 1 < sec.length; k += 2) pris += sec[k + 1] - sec[k]
    const rE = baked[i * 3 + 2]; if (pris * rE > MORSURE_MIN_PX && (2 - pris) * rE > MORSURE_MIN_PX) return true }
  return false
}
function decoupeTransverseUtile(rubans) {
  let a = false, b = false
  for (const r of rubans) { const v = T.largeurHorsEmbouts(r) > MORSURE_MIN_PX; if (r.inside) a ||= v; else b ||= v }
  return a && b
}
/** Le lasso de `selectByLasso` sur un trait d'origine (repère unique, sc = 1). */
function lasso(pts, baked, poly) {
  let anyIn = false, anyOut = false
  for (const p of pts) (T.pointInPoly(p[0], p[1], poly) ? (anyIn = true) : (anyOut = true))
  const sections = T.sectionsTransverses(baked, poly)
  if (mordLaLargeur(baked, sections)) {
    const rubans = T.rubansDepuisSections(baked, sections, true, true, undefined, undefined, poly)
    if (decoupeTransverseUtile(rubans)) return { issue: 'transverse', pieces: rubans }
  }
  if (!anyIn) return { issue: 'rien', pieces: [] }
  if (!anyOut) return { issue: 'entier', pieces: null }
  const runs = clip(baked, poly)
  if (runs.length < 2 || !runs.some((r) => r.inside)) return { issue: 'entier', pieces: null }
  if (!decoupeUtile(runs)) return { issue: 'entier', pieces: null }
  return { issue: 'longitudinale', pieces: runs }
}
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0 }
const par = {}, issues = {}, parIssue = {}, parIS = {}, tousIS = {}
let coupes = 0, fautives = 0, pire = { v: 0 }
const fautLame = {}; let lameCoupes = 0, lameFautives = 0, pireL = { v: 0 }
for (const [kind, d] of Object.entries(BR)) {
  if (!(d.taperStart > 0 || d.taperEnd > 0)) continue
  for (const taille of [...new Set([d.def, Math.min(30, d.max)])]) for (const stylet of [true, false]) {
    if (!stylet && !d.defPressure) continue
    const o = { ...opts(d, taille), simulatePressure: d.defPressure ? !stylet : false }
    const bb = { ...A.bakedBrush(o), netCut: true }
    for (const forme of ['droite', 'courbe']) for (const v of [150, 1000]) for (const L of [360, 60]) {
      const pts = eGeste(forme, v, L, stylet)
      const baked = A.bakeRadius(pts, o)
      if (paire(baked) >= 0) continue // les traits COURTS à paire : hors de ce relevé (le filet les garde)
      const g = grille(pts, taille + 4)
      const O = raster([copie(A.tessellateStroke(baked, { ...bb, capStart: true, capEnd: true }))], g) // la référence : le trait BAKÉ entier (même chemin que les morceaux)
      const cum = [0]
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
      const enS = (s) => { let i = 1; while (i < pts.length - 1 && cum[i] < s) i++; const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)
        return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f, Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0])] }
      for (const s of [0, 2, 5, 8, 12, 18, 25, 35, 50]) for (const da of [0, 30, -30, 60]) {
        const [x, y, a] = enS(s), ab = a + Math.PI / 2 + (da * Math.PI) / 180, ux = Math.cos(ab), uy = Math.sin(ab), nx = -uy, ny = ux
        // Demi-plan côté FIN du trait (nx, ny orienté dans le sens du tracé à da = 0).
        const poly = [x - 1000 * ux, y - 1000 * uy, x + 1000 * ux, y + 1000 * uy, x + 1000 * ux + 1000 * nx, y + 1000 * uy + 1000 * ny, x - 1000 * ux + 1000 * nx, y - 1000 * uy + 1000 * ny]
        const dist = (px, py) => (px - x) * nx + (py - y) * ny // > 0 = dedans
        const mesure = (pieces, dedansDe) => {
          const M = new Uint8Array(g.W * g.H), MI = new Uint8Array(g.W * g.H)
          for (const r of pieces) {
            const geo = copie(A.tessellateStroke(r.points, { ...bb, capStart: r.capStart, capEnd: r.capEnd, cutStartDir: r.dirStart, cutEndDir: r.dirEnd }))
            raster([geo], g, M); if (dedansDe(r)) raster([geo], g, MI)
          }
          let perte = 0, travers = 0
          for (let jj = 0; jj < g.H; jj++) for (let ii = 0; ii < g.W; ii++) {
            const k = jj * g.W + ii, dd = dist(g.x0 + (ii + 0.5) * H, g.y0 + (jj + 0.5) * H)
            if (Math.abs(dd) <= TOL) continue
            if (O[k] && !M[k]) perte++
            if (MI[k] && dd < 0) travers++
            if (M[k] && !MI[k] && dd > 0) travers++
          }
          return { perte: perte * H * H, travers: travers * H * H }
        }
        const lz = lasso(pts, baked, poly)
        issues[lz.issue] = (issues[lz.issue] ?? 0) + 1
        if (lz.pieces && lz.pieces.length >= 2) {
          coupes++
          const m = mesure(lz.pieces, (r) => r.inside)
          const f = m.perte
          if (f > 2) { fautives++; (par[s] ??= []).push(f); (parIssue[lz.issue] ??= []).push(f); ((parIS[lz.issue] ??= {})[s] ??= []).push(f) }
          ((tousIS[lz.issue] ??= {})[s] ??= []).push(f)
          if (f > pire.v) pire = { v: f, cfg: `${kind} ${taille} ${stylet ? 'stylet' : 'souris'} ${forme} v${v} L${L} s${s} ${da}° ${lz.issue} perte ${m.perte.toFixed(0)} travers ${m.travers.toFixed(0)}` }
        }
        // La lame, même mesure (côté « après » = dedans).
        const line = [x - 200 * ux, y - 200 * uy, x + 200 * ux, y + 200 * uy]
        const pl = SANS_LAME ? [] : cutBakedByLineReplique(T, baked, line)
        if (pl.length >= 2) {
          lameCoupes++
          const m = mesure(pl, (r) => { const p = r.points, k = Math.floor(p.length / 6) * 3; return dist(p[k], p[k + 1]) > 0 })
          const f = m.perte
          if (f > 2) { lameFautives++; (fautLame[s] ??= []).push(f) }
          if (f > pireL.v) pireL = { v: f, cfg: `${kind} ${taille} ${stylet ? 'stylet' : 'souris'} ${forme} v${v} L${L} s${s} ${da}° perte ${m.perte.toFixed(0)} travers ${m.travers.toFixed(0)}` }
        }
      }
    }
  }
}
console.log('LASSO issues', issues, 'coupes', coupes, 'fautives (> 2 px² au-delà de 2 px du bord)', fautives)
for (const s of Object.keys(par).sort((a, b) => a - b)) console.log(`  s=${s}: ${par[s].length} fautives, médiane ${med(par[s]).toFixed(0)} px², max ${Math.max(...par[s]).toFixed(0)} px²`)
console.log('  pire', pire.v.toFixed(0), pire.cfg)
for (const k in parIssue) console.log('  chemin', k, parIssue[k].length, 'fautives, médiane', med(parIssue[k]).toFixed(0))
console.log('LAME coupes', lameCoupes, 'fautives', lameFautives)
for (const s of Object.keys(fautLame).sort((a, b) => a - b)) console.log(`  s=${s}: ${fautLame[s].length} fautives, médiane ${med(fautLame[s]).toFixed(0)} px², max ${Math.max(...fautLame[s]).toFixed(0)} px²`)
console.log('  pire', pireL.v.toFixed(0), pireL.cfg)

for (const k in tousIS) for (const s of Object.keys(tousIS[k]).sort((a, b) => a - b)) {
  const f = parIS[k]?.[s] ?? []
  console.log(`  ${k} s=${s}: ${f.length}/${tousIS[k][s].length} fautives, médiane ${med(f).toFixed(0)} px², max ${f.length ? Math.max(...f).toFixed(0) : 0} px²`)
}
