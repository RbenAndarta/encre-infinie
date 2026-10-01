// Complément de flash.mjs : la couleur du PAPIER et celle d'un trait Fusain
// établi (pointe posée, frames normales), au même endroit du tampon.
// Le harnais du dépôt, relatif à CE fichier (l'ancien chemin visait le worktree
// d'A75, supprimé depuis).
const { ouvrir, geste, frame, relacher } = await import(new URL('../../../bancs/harnais.mjs', import.meta.url).href)
const { recharger } = await import(new URL('../../../bancs/pilote.mjs', import.meta.url).href)
const { page, cdp, fermer } = await ouvrir({ query: '?seed=1', base: process.env.ENCRE_URL, w: 1000, h: 700 })
await recharger(page, { query: '?seed=1' })
const lire = (x, y) => page.evaluate(([x, y]) => {
  const E = window.__encre
  E.app.render()
  const gl = E.gl
  const px = new Uint8Array(4)
  gl.readPixels(x, gl.drawingBufferHeight - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
  return [...px]
}, [x, y])
console.log('papier (603,400) avant tout trait', JSON.stringify(await lire(603, 400)))
const ouverte = () => page.evaluate(() => { const e = document.querySelector('#brosses'); return e !== null && e.getBoundingClientRect().width > 0 })
for (let i = 0; i < 3 && !(await ouverte()); i++) { await page.click('#btn-brosse'); await page.waitForTimeout(120) }
await page.click('#brosses .grille button[title="Fusain"]')
await page.waitForTimeout(80)
await page.click('#btn-brosse')
await page.waitForTimeout(120)
const pts = []
for (let i = 0; i <= 20; i++) pts.push([500 + 10 * i, 400, 0.6])
await geste(cdp, pts, { type: 'pen', sansRelache: true })
await frame(page, 4)
console.log('fusain établi (603,400), pointe posée', JSON.stringify(await lire(603, 400)))
await relacher(cdp, 700, 400)
await fermer()
