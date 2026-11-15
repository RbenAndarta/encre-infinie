import { ouvrir, frame } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/ct3/bancs/harnais.mjs'
const { page, fermer } = await ouvrir({ base: 'http://127.0.0.1:4296/', w: 320, h: 568, query: '?seed=1' })
try {
  await page.mouse.move(200, 300)
  await page.keyboard.down('Control'); await page.mouse.wheel(0, -40); await page.keyboard.up('Control')
  const t0 = Date.now(); let vu = 0
  while (Date.now() - t0 < 4000) { const v = await page.evaluate(() => { const e = document.getElementById('vue-hud'); return !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).opacity !== '0' }); if (v) vu = Date.now() - t0; await page.waitForTimeout(50) }
  console.log('vue-hud visible jusqu’à ~', vu, 'ms après le dernier cran')
  // un clic sur la Gomme pendant que le HUD est visible
  await page.keyboard.down('Control'); await page.mouse.wheel(0, -40); await page.keyboard.up('Control'); await frame(page, 1)
  await page.click('#btn-gomme', { force: true }); await frame(page, 2)
  console.log('outil après clic sous le HUD :', await page.evaluate(() => window.__encre.tools.tool))
} finally { await fermer() }
