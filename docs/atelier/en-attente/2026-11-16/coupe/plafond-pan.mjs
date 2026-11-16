// PLAFOND DES LOUPES (LOUPE_MAX = 24) avec des morceaux à région : N traits superposés,
// coupés par UN lasso en biais, le dedans descendu ; vue ×10⁶ / ×10⁷ ancrée sur le bord
// DROIT de la coupe (lu sur le contour du document) ; on lit les loupes posées (sonde
// `reancrage`), les morceaux visibles sans loupe, et l'écran 20 px de part et d'autre.
const R = '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/coupe-v1/bancs/'
const { frame, geste, ouvrir, segment } = await import(R + 'harnais.mjs')
const { choisirModeSelection, choisirOutil, contour, reglerTaille } = await import(R + 'pilote.mjs')
process.env.ENCRE_HEADED = '0'
const N = Number(process.argv[2] ?? 30)
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const { page: p, cdp, fermer } = await ouvrir({ base: process.env.ENCRE_URL, query: '?seed=1&coupe=exacte', w: 1280, h: 800 })
await frame(p, 4)
await p.evaluate(() => window.__encre.teleporter(0, 90000, 90000, 1)); await dodo(400); await frame(p, 4)
const papier = await p.evaluate(() => { const v = parseInt(window.__encre.stack.background.color.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255] })
await choisirOutil(p, 'pinceau'); await reglerTaille(p, 32)
for (let k = 0; k < N; k++) { await geste(cdp, segment(300, 300, 950, 300, 40, 0.6), { type: 'pen' }); await frame(p, 2) }
await dodo(500)
await choisirOutil(p, 'selection'); await choisirModeSelection(p, 'lasso')
const L = [[300, 220], [480, 220], [640, 640], [460, 640]]
await geste(cdp, contour([...L, L[0]], 12), { type: 'pen' }); await frame(p, 3)
await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
for (let i = 0; i < 4; i++) await p.keyboard.press('Shift+ArrowDown')
await frame(p, 3)
for (let i = 0; i < 3; i++) { if ((await p.evaluate(() => (window.__encre.selectionIds?.() ?? []).length)) === 0) break; await p.keyboard.press('Escape'); await frame(p, 2) }
await dodo(900)
const doc = await p.evaluate(() => { const v = window.__encre.strokes.filter((s) => !s.deleted && s.forme === undefined); return { traits: v.length, morceaux: v.filter((s) => s.region).length, dehors: v.filter((s) => s.region && !s.region.dedans).map((s) => s.id) } })
// le bord DROIT du premier dehors
const bordD = (i) => p.evaluate((i) => {
  const E = window.__encre, s = E.strokes[i], c = E.camera, P = s.region.poly, n = P.length / 2
  let best = null
  for (let k = 0; k < n; k++) { const ax = P[2 * k], ay = P[2 * k + 1], bx = P[2 * ((k + 1) % n)], by = P[2 * ((k + 1) % n) + 1]; if (ay > 0 === by > 0) continue; const x = ax + ((bx - ax) * ay) / (ay - by); if (x > 0 && (best === null || x > best.x)) best = { x, ex: bx - ax, ey: by - ay } }
  const wx = s.originX + best.x / s.drawZoom, wy = s.originY, l = Math.hypot(best.ex, best.ey)
  let nx = best.ey / l, ny = -best.ex / l; if (nx > 0) { nx = -nx; ny = -ny }
  return { sx: c.worldToScreenX(wx, wy), sy: c.worldToScreenY(wx, wy), nx, ny }
}, i)
const dedans0 = await p.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.region && s.region.dedans)[0].id)
const lire = async (x, y) => {
  const X = Math.round(x), Y = Math.round(y)
  const b64 = (await p.screenshot({ clip: { x: X - 1, y: Y - 1, width: 3, height: 3 } })).toString('base64')
  return p.evaluate(async ([bb, pap]) => {
    const bin = atob(bb); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    const bmp = await createImageBitmap(new Blob([u], { type: 'image/png' })); const c = new OffscreenCanvas(3, 3); c.getContext('2d').drawImage(bmp, 0, 0)
    const d = c.getContext('2d').getImageData(1, 1, 1, 1).data
    return Math.max(Math.abs(d[0] - pap[0]), Math.abs(d[1] - pap[1]), Math.abs(d[2] - pap[2]))
  }, [b64, papier])
}
const res = { N, doc: { traits: doc.traits, morceaux: doc.morceaux }, mesures: [] }
const ZP = Number(process.argv[3] ?? 1e6)
const lireLoupes = () => p.evaluate((ids) => {
    const E = window.__encre, R = E.reancrage()
    const avec = new Set(R.ids)
    const montes = ids.filter((i) => E.strokes[i].mesh)
    const dedans = E.strokes.filter((s) => !s.deleted && s.region && s.region.dedans).map((s) => s.id)
    return { loupes: R.ids.length, plafondAtteint: R.plafondAtteint, dehorsMontes: montes.length, dehorsSansLoupe: montes.filter((i) => !avec.has(i)).length, dedansAvecLoupe: dedans.filter((i) => avec.has(i)).length }
  }, doc.dehors)
// 1) la vue ×ZP sur le bord droit du DEDANS (les dedans prennent les loupes)
const bi = await bordD(dedans0)
for (const z of [1e4, 1e5, ZP]) { await p.evaluate(([x, y, zz]) => { const c = window.__encre.camera; c.zoomAtDirect(x, y, zz / c.tzoom) }, [bi.sx, bi.sy, z]); await dodo(500); await frame(p, 6) }
res.surDedans = await lireLoupes()
// 2) PAN (même zoom) jusqu'au bord droit du DEHORS, ramené au même point de l'écran
for (let k = 0; k < 3; k++) { const bd = await bordD(doc.dehors[0]); console.error('pan', k, JSON.stringify({ bi, bd }), JSON.stringify(await p.evaluate(() => { const c = window.__encre.camera; return { node: c.node, zoom: c.zoom, tzoom: c.tzoom } }))); await p.evaluate(([dx, dy]) => window.__encre.camera.panDirect(dx, dy), [bd.sx - bi.sx, bd.sy - bi.sy]); await frame(p, 4) }
await dodo(700); await frame(p, 8)
const b = await bordD(doc.dehors[0])
for (const z of [ZP]) {
  const r = await lireLoupes()
  // TOUTE la vue contre le demi-plan attendu (le trait couvre la vue : encre à droite du
  // bord droit, papier à gauche), bande de 2 px exclue
  const b64 = (await p.screenshot()).toString('base64')
  const vue = await p.evaluate(async ([bb, pap, bx, by, nx, ny]) => {
    const bin = atob(bb); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    const bmp = await createImageBitmap(new Blob([u], { type: 'image/png' })); const c = new OffscreenCanvas(bmp.width, bmp.height); c.getContext('2d').drawImage(bmp, 0, 0)
    const d = c.getContext('2d').getImageData(0, 0, bmp.width, bmp.height).data
    let encreSurPapier = 0, papierSurEncre = 0, total = 0
    for (let y = 70; y < 760; y++) for (let x = 70; x < 1200; x++) {
      const t = (x + 0.5 - bx) * nx + (y + 0.5 - by) * ny // > 0 : côté du trou (papier attendu)
      if (Math.abs(t) < 2) continue
      const i = (y * bmp.width + x) * 4
      const e = Math.max(Math.abs(d[i] - pap[0]), Math.abs(d[i + 1] - pap[1]), Math.abs(d[i + 2] - pap[2]))
      total++
      if (t > 0 && e >= 40) encreSurPapier++
      if (t < 0 && e < 150) papierSurEncre++
    }
    return { total, encreSurPapier, papierSurEncre }
  }, [b64, papier, b.sx, b.sy, b.nx, b.ny])
  // le dehors est à DROITE du bord droit : encre à −n (droite), papier à +n (gauche, le trou)
  const encre = await lire(b.sx - 20 * b.nx, b.sy - 20 * b.ny)
  const pap = await lire(b.sx + 20 * b.nx, b.sy + 20 * b.ny)
  res.mesures.push({ zoom: z, ...r, vue, ecartEncre: encre, ecartPapierCote: pap })
}
console.log(JSON.stringify(res))
await fermer()
