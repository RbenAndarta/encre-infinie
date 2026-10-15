import { ouvrir, frame, geste, segment } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/.claude/worktrees/ct3/bancs/harnais.mjs'
const SP = '/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/ct3/petit2'
const tag = process.env.TAG ?? 'x'
for (const [w, h] of [[320, 568], [375, 667], [414, 896], [768, 1024], [1024, 768], [1200, 800], [1470, 900]]) {
  const { page, cdp, fermer } = await ouvrir({ base: process.env.ENCRE_URL, w, h, query: '?seed=1' })
  try {
    await geste(cdp, segment(w * 0.45, h * 0.35, w * 0.8, h * 0.55, 20, 0.7), { type: 'pen' }); await frame(page, 2)
    await page.mouse.move(w * 0.6, h * 0.6)
    await page.keyboard.press('Meta+A'); await frame(page, 3)
    const sel = await page.evaluate(() => { const r = document.getElementById('selection-bar').getBoundingClientRect(); return `sélection [${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}]` })
    if (w === 320 || w === 1200) await page.screenshot({ path: `${SP}/${tag}-sel-${w}.png` })
    await page.keyboard.press('Escape'); await frame(page, 2)
    // pellicule
    if (await page.evaluate(() => document.getElementById('topbar').dataset.barre === 'repliee')) { await page.click('#btn-modifier'); await frame(page, 2) }
    await page.click('#btn-reperes'); await frame(page, 3)
    if (await page.evaluate(() => document.getElementById('topbar').dataset.barre === 'repliee' && !document.getElementById('sous-barre').hidden)) { await page.click('#btn-modifier'); await frame(page, 2) }
    const pel = await page.evaluate(() => {
      const p = document.getElementById('pellicule').getBoundingClientRect()
      const s = document.getElementById('sidebar').getBoundingClientRect()
      const couverts = [...document.getElementById('sidebar').querySelectorAll('button, input')].filter((e) => {
        if (!e.getClientRects().length) return false
        const q = e.getBoundingClientRect(); const x = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)
        return x === null || !e.contains(x)
      }).map((e) => e.id || e.title.slice(0, 12))
      return `pellicule top ${Math.round(p.top)} · barre latérale ${Math.round(s.top)}-${Math.round(s.bottom)} · couverts [${couverts}]`
    })
    console.log(`${w}×${h} · ${sel} · ${pel}`)
  } finally { await fermer() }
}
