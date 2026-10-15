// Coût du marqueur de stencil à 100 000 traits (2 calques → composite). Chaque
// mesure : 120 frames où la caméra glisse d'1 px par frame (compose à chaque frame).
const H = '/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/.claude/worktrees/ct2/bancs/'
const { ouvrir, frame, geste, segment } = await import(H + 'harnais.mjs')
const { page, cdp, erreurs, fermer } = await ouvrir({ base: process.argv[2], w: 1320, h: 840, query: '?seed=100000' })
const E = (f, a) => page.evaluate(f, a)
// La composition seule, chronométrée À LA FIN DU GPU (gl.finish) : 60 appels
// directs de `stack.compose(camera)` entre deux frames, la caméra immobile.
const mesurer = () => E(async () => {
  const X = window.__encre
  const gl = X.app.renderer.gl
  const t = []
  for (let i = 0; i < 60; i++) {
    gl.finish()
    const t0 = performance.now()
    X.stack.compose(X.camera)
    gl.finish()
    t.push(performance.now() - t0)
    if (i % 10 === 9) await new Promise((r) => requestAnimationFrame(r))
  }
  const s = [...t].sort((x, y) => x - y)
  return { med: +s[30].toFixed(2), p90: +s[54].toFixed(2), min: +s[0].toFixed(2), joues: window.__spikeJoues?.n ?? 0 }
})
try {
  await frame(page, 30)
  await E(() => window.__encre.layerHooks.onAdd())
  await geste(cdp, segment(300, 300, 900, 500, 20, 0.8), { type: 'pen' })
  await page.waitForTimeout(1500); await frame(page, 30)
  const zoom = Number(process.argv[3] ?? 1)
  await E((z) => { const c = window.__encre.camera; c.tzoom = c.zoom * z; c.zoom = c.zoom * z; c.dirty = true }, zoom)
  await page.waitForTimeout(4000); await frame(page, 60)
  console.log('zoom ×' + zoom, 'farMode', await E(() => window.__encre.stack.farMode))
  const meshes = await E(() => { let n = 0; const v = (c) => { for (const e of c.children) { if (e.constructor.name.includes('Mesh') || e.geometry) n++; else v(e) } }; for (const sc of window.__encre.stack.scenes) v(sc.root); return n })
  console.log('meshes dans les racines :', meshes, '· composite', await E(() => window.__encre.stack.isComposite))
  for (const tour of [1, 2]) {
    console.log(`T${tour} sans marqueur         `, JSON.stringify(await mesurer()))
    console.log(`T${tour} 2 marqueurs/calque    `, JSON.stringify(await E(() => window.__spikeB0.marquer(false))), JSON.stringify(await mesurer()))
    await E(() => window.__spikeB0.demarquer())
    console.log(`T${tour} 1 marqueur PAR MESH   `, JSON.stringify(await E(() => window.__spikeB0.marquer(true))), JSON.stringify(await mesurer()))
    await E(() => window.__spikeB0.demarquer())
  }
  console.log('test d’ordre après coup :', JSON.stringify(await E(() => window.__spikeB0.test('base'))))
  console.log('erreurs', JSON.stringify(erreurs.slice(0, 3)))
} finally { await fermer() }
