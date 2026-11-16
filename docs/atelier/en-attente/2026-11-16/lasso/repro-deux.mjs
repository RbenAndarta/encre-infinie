// Deux tags superposés, lasso à main levée — le lasso exact prend-il les DEUX ?
// usage : ENCRE_URL=… node repro-deux.mjs <dossier> <nom> <variante: direct|apres-coupe>
const R = '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/bancs/'
const { frame, geste, ouvrir } = await import(R + 'harnais.mjs')
const { choisirModeSelection, choisirOutil, reglerTaille } = await import(R + 'pilote.mjs')
const OUT = process.argv[2], NOM = process.argv[3], VAR = process.argv[4] ?? 'direct'
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const poly = (sommets, pas = 5) => { const o = []; for (let i = 0; i + 1 < sommets.length; i++) { const [x0, y0] = sommets[i], [x1, y1] = sommets[i + 1]; const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / pas)); for (let k = 0; k < n; k++) o.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, 0.35 + 0.6 * Math.abs(Math.sin((o.length) / 9))]) } o.push([...sommets[sommets.length - 1], 0.6]); return o }
const s = await ouvrir({ base: process.env.ENCRE_URL, w: 1280, h: 800, query: '?seed=1&coupe=exacte', dpr: 2 })
const { page: p, cdp } = s
const sonde = async (quoi) => console.log(NOM, quoi, JSON.stringify(await p.evaluate(() => ({ sel: window.__encre.selection?.size ?? null, regions: window.__encre.regions?.() }))))
await frame(p, 6)
await p.evaluate(() => window.__encre.teleporter(0, 90000, 90000, 1))
await frame(p, 6)
await choisirOutil(p, 'pinceau'); await reglerTaille(p, 24)
// tag A : UN long trait en zigzag (haut-gauche)
const tagA = [[260, 250], [400, 470], [330, 230], [480, 450], [420, 260], [560, 480], [500, 250], [640, 470], [300, 520], [700, 540]]
// tag B : UN long trait posé DESSUS, plus large
const tagB = [[340, 300], [520, 560], [450, 280], [640, 560], [560, 300], [760, 580], [680, 280], [880, 560], [820, 300], [960, 580], [380, 620], [1000, 640]]
const lasso = () => geste(cdp, poly([[230, 420], [240, 250], [330, 200], [470, 205], [480, 420], [470, 600], [350, 660], [230, 640], [230, 430]], 7), { type: 'pen' })
await geste(cdp, poly(tagA), { type: 'pen' }); await frame(p, 4)
if (VAR === 'apres-coupe') {
  await choisirOutil(p, 'selection'); await choisirModeSelection(p, 'lasso')
  await lasso(); await dodo(500); await frame(p, 6)
  await sonde('1re coupe')
  await p.screenshot({ path: `${OUT}/${NOM}-0-premiere.png` })
  for (let i = 0; i < 4; i++) await p.keyboard.press('Shift+ArrowUp')
  await p.keyboard.press('Enter'); await dodo(400); await frame(p, 6)
  await sonde('validée')
  await choisirOutil(p, 'pinceau')
}
await geste(cdp, poly(tagB), { type: 'pen' }); await frame(p, 4)
await dodo(400); await frame(p, 4)
await p.screenshot({ path: `${OUT}/${NOM}-1-dessin.png` })
await choisirOutil(p, 'selection'); const mode = await choisirModeSelection(p, 'lasso')
await lasso(); await dodo(600); await frame(p, 6)
await sonde('lasso sur les deux (' + mode + ')')
await p.screenshot({ path: `${OUT}/${NOM}-2-selection.png` })
for (let i = 0; i < 16; i++) await p.keyboard.press('Shift+ArrowUp')
await dodo(500); await frame(p, 6)
await sonde('déplacée')
await p.screenshot({ path: `${OUT}/${NOM}-3-deplacee.png` })
await s.fermer()
