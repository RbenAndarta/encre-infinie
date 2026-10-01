// SONDE (bug n°2 soupçonné, hors périmètre A75) : après un trait LISSE court
// (ruban en lot), la 1re frame du trait GRAINÉ suivant passe-t-elle par le lot
// (drapeau `batched` périmé) — donc sans le shader de grain ?
// Le harnais du dépôt, relatif à CE fichier (l'ancien chemin visait le worktree
// d'A75, supprimé depuis).
const { ouvrir, geste, frame, relacher } = await import(new URL('../../../bancs/harnais.mjs', import.meta.url).href)
const { recharger } = await import(new URL('../../../bancs/pilote.mjs', import.meta.url).href)
const { page, cdp, fermer, erreurs } = await ouvrir({ query: '?seed=1', base: process.env.ENCRE_URL, w: 1000, h: 700 })
await recharger(page, { query: '?seed=1' })
async function brosse(titre) {
  const ouverte = () => page.evaluate(() => { const e = document.querySelector('#brosses'); return e !== null && e.getBoundingClientRect().width > 0 })
  for (let i = 0; i < 3 && !(await ouverte()); i++) { await page.click('#btn-brosse'); await page.waitForTimeout(120) }
  await page.click(`#brosses .grille button[title="${titre}"]`)
  await page.waitForTimeout(80)
  await page.click('#btn-brosse')
  await page.waitForTimeout(120)
  await frame(page, 2)
}
const etat = () => page.evaluate(() => {
  const E = window.__encre
  const montes = new Set(E.strokes.map((s) => s.mesh).filter((m) => m !== null))
  let vif = null
  const pile = [E.app.stage]
  while (pile.length) {
    const n = pile.pop()
    if (n.geometry?.attributes?.aUV !== undefined && !n.state.depthTest && !montes.has(n) && (n.shader === null || n.shader?.resources?.grainMesh !== undefined)) vif = n
    if (n.children) pile.push(...n.children)
  }
  if (vif === null) return { erreur: 'ruban introuvable' }
  const md = vif._gpuData?.[E.app.renderer.uid]?.meshData
  return { sommets: vif.geometry.positions.length / 2, batchedReel: vif.batched, batchedPipe: md?.batched ?? null, shader: vif.shader === null ? 'standard' : 'grain', visible: vif.visible }
})
for (const titreLisse of ['Traceur technique', 'Stylo (p)']) {
  await brosse(titreLisse)
  // Un TAP : deux points à 1 px — le ruban reste sous 100 sommets, donc en lot.
  await geste(cdp, [[500, 300, 0.5], [501, 300, 0.5]], { type: 'pen' })
  await frame(page, 4)
  const apresTap = await etat()
  await brosse('Fusain')
  await page.evaluate(() => window.__encre.app.ticker.stop())
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 600, y: 400, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 606, y: 401, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
  const f1 = await page.evaluate(() => {
    const E = window.__encre
    E.app.ticker.update(performance.now())
    const gl = E.gl
    const px = new Uint8Array(4)
    gl.readPixels(603, gl.drawingBufferHeight - 400, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    return [...px]
  })
  const e1 = await etat()
  const f2 = await page.evaluate(() => {
    const E = window.__encre
    E.app.ticker.update(performance.now() + 16)
    const gl = E.gl
    const px = new Uint8Array(4)
    gl.readPixels(603, gl.drawingBufferHeight - 400, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    return [...px]
  })
  const e2 = await etat()
  await page.evaluate(() => window.__encre.app.ticker.start())
  await relacher(cdp, 606, 401)
  await frame(page, 4)
  console.log(JSON.stringify({ apres: titreLisse, apresTap, frame1: { px: f1, ...e1 }, frame2: { px: f2, ...e2 } }))
}
console.log('erreurs', erreurs)
await fermer()
