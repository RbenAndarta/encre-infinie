const R = '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/bancs/'
const { frame, geste, ouvrir } = await import(R + 'harnais.mjs')
const { choisirModeSelection, choisirOutil, reglerTaille } = await import(R + 'pilote.mjs')
const OUT = process.argv[2], NOM = process.argv[3], Q = process.argv[4] ?? ''
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
// polyligne densifiée
const poly = (sommets, pas = 6) => { const o = []; for (let i = 0; i + 1 < sommets.length; i++) { const [x0, y0] = sommets[i], [x1, y1] = sommets[i + 1]; const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / pas)); for (let k = 0; k < n; k++) o.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, 0.35 + 0.6 * Math.abs(Math.sin((o.length) / 9))]) } o.push([...sommets[sommets.length - 1], 0.6]); return o }
const s = await ouvrir({ base: process.env.ENCRE_URL, w: 1280, h: 800, query: '?seed=1' + Q, dpr: 2 })
const { page: p, cdp } = s
await frame(p, 6)
await p.evaluate(() => window.__encre.teleporter(0, 90000, 90000, 1)) // loin de l'encre du seed
await frame(p, 6)
await choisirOutil(p, 'pinceau'); const t = await reglerTaille(p, 34)
const traits = [
  [[230, 290], [380, 480], [330, 250], [470, 430], [400, 300], [560, 470], [470, 280], [600, 440]],
  [[240, 370], [360, 460], [520, 380], [640, 470], [760, 300], [820, 480], [900, 260]],
  [[520, 270], [640, 440], [600, 250], [760, 450], [700, 240], [880, 470]],
  [[250, 440], [420, 500], [640, 490], [860, 500]],
]
for (const tr of traits) { await geste(cdp, poly(tr), { type: 'pen' }); await frame(p, 4) }
await dodo(500); await frame(p, 4)
await p.screenshot({ path: `${OUT}/${NOM}-0-dessin.png` })
await choisirOutil(p, 'selection'); const mode = await choisirModeSelection(p, 'ellipse')
await geste(cdp, poly([[215, 215], [575, 470]], 12), { type: 'pen' })
await dodo(600); await frame(p, 6)
await p.screenshot({ path: `${OUT}/${NOM}-1-selection.png` })
// déplacer la sélection aux flèches : 14 × ⇧→ puis lire
for (let i = 0; i < 16; i++) await p.keyboard.press('Shift+ArrowUp')
await dodo(500); await frame(p, 6)
await p.screenshot({ path: `${OUT}/${NOM}-2-deplacee.png` })
console.log(NOM, JSON.stringify({ t, mode, sel: await p.evaluate(() => window.__encre.selection?.size ?? null) }))
await s.fermer()
