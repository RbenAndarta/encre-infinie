// Relevé des surfaces flottantes aux petits écrans : hors fenêtre, sous les barres.
import { ouvrir, frame, geste, segment } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/ct3/bancs/harnais.mjs'
const TAILLES = [[320, 568], [375, 667], [414, 896], [768, 1024], [820, 1180], [1024, 768], [1180, 820]]
const mesure = (page, ids) => page.evaluate((ids) => {
  const W = innerWidth, H = innerHeight
  const vu = (e) => e !== null && e.getClientRects().length > 0 && e.getBoundingClientRect().width > 0
  const tb = document.getElementById('topbar').getBoundingClientRect()
  const sb = document.getElementById('sous-barre')
  const sbr = vu(sb) ? sb.getBoundingClientRect() : null
  const out = []
  for (const id of ids) {
    const e = document.getElementById(id)
    if (!vu(e)) continue
    const r = e.getBoundingClientRect()
    const d = []
    if (r.left < -0.5) d.push(`gauche ${Math.round(r.left)}`)
    if (r.right > W + 0.5) d.push(`droite +${Math.round(r.right - W)}`)
    if (r.top < -0.5) d.push(`haut ${Math.round(r.top)}`)
    if (r.bottom > H + 0.5) d.push(`bas +${Math.round(r.bottom - H)}`)
    if (id !== 'topbar' && r.top < tb.bottom - 0.5 && r.bottom > tb.top) d.push(`sous la barre haute de ${Math.round(tb.bottom - r.top)}`)
    if (sbr && id !== 'sous-barre' && r.top < sbr.bottom - 0.5 && r.bottom > sbr.top && r.left < sbr.right && r.right > sbr.left) d.push(`chevauche la sous-barre`)
    out.push(`${id}[${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}]${d.length ? ' ⚠ ' + d.join(', ') : ''}`)
  }
  return out
}, ids)

for (const [w, h] of TAILLES) {
  const { page, cdp, fermer, erreurs } = await ouvrir({ base: process.env.ENCRE_URL, w, h, query: '?seed=1' })
  const lignes = []
  try {
    await frame(page, 2)
    const palier = await page.evaluate(() => document.getElementById('topbar').dataset.barre ?? '?')
    lignes.push(...(await mesure(page, ['sidebar', 'curseur-taille', 'curseur-opacite'])))
    // un trait (pour la sélection et l'ajustement)
    await geste(cdp, segment(w * 0.45, h * 0.4, w * 0.8, h * 0.6, 20, 0.7), { type: 'pen' })
    await frame(page, 2)
    // toast
    await page.mouse.move(w * 0.6, h * 0.7)
    await page.keyboard.press('k'); await frame(page, 2)
    lignes.push(...(await mesure(page, ['toast'])))
    await page.keyboard.press('k'); await frame(page, 2)
    const modifier = async () => { if (palier === 'repliee' && (await page.evaluate(() => document.getElementById('sous-barre').hidden))) { await page.click('#btn-modifier'); await frame(page, 2) } }
    for (const [bouton, panneau, viaSous] of [['btn-brosse', 'brosses', false], ['btn-calques', 'calques', false], ['btn-couleur', 'palette', false], ['btn-actions', 'actions', true], ['btn-ajust', 'ajust', true], ['btn-reperes', 'pellicule', true]]) {
      if (viaSous) await modifier()
      await page.click('#' + bouton); await frame(page, 3)
      lignes.push(...(await mesure(page, [panneau, 'sous-barre'])))
      await page.keyboard.press('Escape'); await frame(page, 2)
      await page.keyboard.press('Escape'); await frame(page, 2)
    }
    // barre d'ajustement
    await modifier()
    await page.click('#btn-ajust'); await frame(page, 2)
    await page.click('#ajust-hsb'); await frame(page, 3)
    lignes.push(...(await mesure(page, ['ajust-barre', 'sous-barre', 'toast'])))
    await page.keyboard.press('Escape'); await frame(page, 2)
    await page.keyboard.press('Escape'); await frame(page, 2)
    // barre de sélection
    await page.mouse.move(w * 0.6, h * 0.7)
    await page.keyboard.press('Meta+A'); await frame(page, 3)
    lignes.push(...(await mesure(page, ['selection-bar', 'sel-pastille'])))
    await page.keyboard.press('Escape'); await frame(page, 2)
    // QuickMenu (tap de q)
    await page.keyboard.press('q'); await frame(page, 3)
    lignes.push(...(await mesure(page, ['quickmenu'])))
    await page.keyboard.press('Escape'); await frame(page, 2)
    console.log(`── ${w}×${h} (${palier})${erreurs.length ? ' ERREURS ' + erreurs.slice(0, 2) : ''}\n  ` + lignes.join('\n  '))
  } catch (e) {
    console.log(`── ${w}×${h} EXCEPTION ${String(e.message).split('\n')[0]}\n  ` + lignes.join('\n  '))
  } finally {
    await fermer()
  }
}
