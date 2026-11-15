import { ouvrir, frame, geste, segment, relacher } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/ct3/bancs/harnais.mjs'
const SP = '/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-endless-paper/a41bcdbb-87dc-422e-94d5-1c303d2587d5/scratchpad/ct3/petit2'
const couvre = (page, id) => page.evaluate((id) => {
  const e = document.getElementById(id)
  if (!e || e.hidden || !e.getClientRects().length || getComputedStyle(e).display === 'none' || getComputedStyle(e).opacity === '0') return null
  const r = e.getBoundingClientRect()
  const bs = [...document.querySelectorAll('#topbar button, #sous-barre button')].filter((b) => b.getClientRects().length && b.getBoundingClientRect().width > 0)
  const sous = bs.filter((b) => { const q = b.getBoundingClientRect(); return Math.min(q.right, r.right) - Math.max(q.left, r.left) > 1 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 1 }).map((b) => b.id)
  return { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], texte: e.textContent.trim().slice(0, 50), couvre: sous, pe: getComputedStyle(e).pointerEvents, z: getComputedStyle(e).zIndex }
}, id)
for (const [w, h] of [[320, 568], [375, 667], [768, 1024], [1200, 800]]) {
  const { page, cdp, fermer } = await ouvrir({ base: process.env.ENCRE_URL, w, h, query: '?seed=1' })
  try {
    await frame(page, 2)
    // HUD de vue : un zoom au pincement de trackpad (⌃ + molette)
    await page.mouse.move(w * 0.6, h * 0.5)
    await page.keyboard.down('Control')
    for (let k = 0; k < 4; k++) { await page.mouse.wheel(0, -40); await frame(page, 1) }
    await page.keyboard.up('Control')
    await frame(page, 2)
    const hud = await couvre(page, 'vue-hud')
    if (w === 320 && hud) await page.screenshot({ path: `${SP}/hud-320.png`, clip: { x: 0, y: 0, width: 320, height: 60 } })
    // QuickShape : un trait tenu immobile
    const pts = segment(w * 0.4, h * 0.6, w * 0.8, h * 0.62, 16, 0.6)
    await geste(cdp, pts, { type: 'pen', sansRelache: true })
    const d = pts[pts.length - 1]
    for (let k = 0; k < 10; k++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: d[0], y: d[1], button: 'left', buttons: 1, pointerType: 'pen', force: 0.6 }); await page.waitForTimeout(90) }
    await frame(page, 2)
    const qs = await couvre(page, 'qs-indic')
    if (w === 320 && qs) await page.screenshot({ path: `${SP}/qs-320.png`, clip: { x: 0, y: 0, width: 320, height: 60 } })
    await relacher(cdp, d[0], d[1])
    await frame(page, 2)
    console.log(`${w}×${h} · vue-hud ${JSON.stringify(hud)} · qs-indic ${JSON.stringify(qs)}`)
  } finally { await fermer() }
}
