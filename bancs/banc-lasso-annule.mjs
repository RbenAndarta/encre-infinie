/**
 * BANC DU LASSO ANNULÉ — un lasso qu'on abandonne (Échap, changement d'outil) ne doit
 * RIEN changer à l'écran : le document n'a pas bougé.
 *
 * Né du signalement de Reda du 15/11 (« la découpe est parfaite mais prend seulement le
 * premier trait ») : sous `?coupe=exacte`, un MORCEAU à région mis en attente par un
 * second lasso puis annulé retournait au champ de chunks — qui ne connaît pas son
 * pochoir — et le trait PARENT reparaissait tout entier. De l'encre FANTÔME : absente du
 * document, donc qu'aucun lasso ne prend. `restorePreviewParent` n'avait pas la porte du
 * montage (`aRegion`, `loupe`).
 *
 *  A. morceau à région, recoupe en attente, ÉCHAP : la place de la moitié partie reste
 *     vide, et l'encre de la vue est celle d'avant le second lasso ;
 *  B. le même, annulé par un CHANGEMENT D'OUTIL ;
 *  C. après l'annulation, un lasso autour de la place vide ne trouve RIEN à prendre ;
 *  D. trait ORDINAIRE à cheval (jamais coupé), Échap : écran inchangé (non-régression) ;
 *  E. ZOOM PROFOND (trait sous loupe, coupe classique), Échap : écran inchangé.
 *     ⚠️ NON-RÉGRESSION seulement : ce cas passait AVANT le correctif (la loupe est
 *     probablement rendue par le balayage des orphelins avant l'Échap, garde du 15/11) —
 *     il ne prouve pas la condition `!s.loupe` de `restorePreviewParent`, juste par
 *     lecture (l'ancre survit à `unmountStroke`).
 *
 * Mesure au pixel sur la capture (encre noire), headless.
 *
 *     ENCRE_URL=http://localhost:4295 node bancs/banc-lasso-annule.mjs
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, reglerTaille } from './pilote.mjs'

const W = 1280
const H = 800
const DPR = 2
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const rect = (x0, y0, x1, y1) => [
  ...segment(x0, y0, x1, y0, 20), ...segment(x1, y0, x1, y1, 20), ...segment(x1, y1, x0, y1, 20), ...segment(x0, y1, x0, y0, 20),
]

/** Pixels d'encre NOIRE dans une boîte (px CSS) de la capture. */
async function noir(page, x0, y0, x1, y1) {
  const png = await page.screenshot()
  return page.evaluate(async ({ b64, x0, y0, x1, y1, dpr }) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const bmp = await createImageBitmap(new Blob([bin], { type: 'image/png' }))
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    const x = c.getContext('2d')
    x.drawImage(bmp, 0, 0)
    const d = x.getImageData(x0 * dpr, y0 * dpr, (x1 - x0) * dpr, (y1 - y0) * dpr).data
    let n = 0
    for (let i = 0; i < d.length; i += 4) if (d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60) n++
    return n
  }, { b64: png.toString('base64'), x0, y0, x1, y1, dpr: DPR })
}
/** La zone de dessin, hors barres (haut, gauche) et hors panneau de sélection (bas). */
const VUE = [120, 100, 1260, 590]

async function outilLasso(page) {
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  await frame(page, 3)
}
async function trait(page, cdp, x) {
  await page.evaluate((x) => window.__encre.teleporter(0, x, 90000, 1), x)
  await frame(page, 6)
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 24)
  await geste(cdp, segment(300, 300, 900, 300, 80, 0.7), { type: 'pen' })
  await frame(page, 6)
}
/** Coupe la moitié gauche (x < 600) et la descend de 120 px : deux morceaux à région. */
async function couperEtDescendre(page, cdp) {
  await outilLasso(page)
  await geste(cdp, rect(240, 240, 600, 360), { type: 'pen' })
  await dodo(300)
  await frame(page, 4)
  for (let i = 0; i < 12; i++) await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Escape')
  await dodo(300)
  await frame(page, 6)
}
const regions = (page) => page.evaluate(() => { const r = window.__encre.regions(); return { vivants: r.vivants, coupes: r.coupes } })

await jouer('LASSO ANNULÉ — l’écran d’avant, toujours', async (j) => {
  const s = await ouvrir({ w: W, h: H, query: '?seed=1&coupe=exacte', dpr: DPR })
  const { page, cdp } = s
  try {
    await frame(page, 6)

    // ——— A. morceau à région, recoupe en attente, ÉCHAP ———
    await trait(page, cdp, 90000)
    await couperEtDescendre(page, cdp)
    const rA = await regions(page)
    j.cas('A. prémisse : la coupe a posé deux morceaux à région', '2 vivants', rA, rA.vivants === 2)
    const placeA = await noir(page, 320, 280, 580, 320)
    const vueA = await noir(page, ...VUE)
    j.cas('A. prémisse : la moitié partie a quitté sa place', '0 px', placeA, placeA === 0)
    await outilLasso(page)
    await geste(cdp, rect(700, 240, 800, 360), { type: 'pen' })
    await dodo(300)
    await frame(page, 4)
    await page.keyboard.press('Escape')
    await dodo(400)
    await frame(page, 8)
    const placeA2 = await noir(page, 320, 280, 580, 320)
    const vueA2 = await noir(page, ...VUE)
    j.cas('A. Échap sur une recoupe en attente : la place vide le RESTE (pas d’encre fantôme)', '0 px', placeA2, placeA2 === 0)
    j.cas('A. … et l’encre de la vue est celle d’avant le second lasso', `${vueA} px (± 40)`, vueA2, Math.abs(vueA2 - vueA) <= 40)
    const rA2 = await regions(page)
    j.cas('A. … sans rien couper', rA, rA2, rA2.vivants === rA.vivants && rA2.coupes === rA.coupes)

    // ——— C. un lasso autour de la place vide ne prend rien ———
    await outilLasso(page)
    await geste(cdp, rect(330, 270, 570, 330), { type: 'pen' })
    await dodo(300)
    await frame(page, 4)
    const prisC = await page.evaluate(() => window.__encre.api?.document?.selection?.()?.ids?.length ?? null).catch(() => null)
    const placeC = await noir(page, 340, 282, 560, 318)
    j.cas('C. lasso autour de la place vide : aucune encre noire dedans', '0 px', { noir: placeC, pris: prisC }, placeC === 0)
    await page.keyboard.press('Escape')
    await frame(page, 4)

    // ——— B. le même, annulé par un changement d'outil ———
    await trait(page, cdp, 96000)
    await couperEtDescendre(page, cdp)
    const vueB = await noir(page, ...VUE)
    await outilLasso(page)
    await geste(cdp, rect(700, 240, 800, 360), { type: 'pen' })
    await dodo(300)
    await frame(page, 4)
    await choisirOutil(page, 'pinceau')
    await dodo(400)
    await frame(page, 8)
    const placeB = await noir(page, 320, 280, 580, 320)
    const vueB2 = await noir(page, ...VUE)
    j.cas('B. changement d’outil sur une recoupe en attente : pas d’encre fantôme', '0 px', placeB, placeB === 0)
    j.cas('B. … et l’encre de la vue est celle d’avant', `${vueB} px (± 40)`, vueB2, Math.abs(vueB2 - vueB) <= 40)

    // ——— CONTRE-PREUVE : la porte d'avant le correctif (le morceau retourne au champ) ———
    await trait(page, cdp, 99000)
    await couperEtDescendre(page, cdp)
    await page.evaluate(() => window.__encre.regionsSabotage({ annuleAuChamp: true }))
    try {
      await outilLasso(page)
      await geste(cdp, rect(700, 240, 800, 360), { type: 'pen' })
      await dodo(300)
      await frame(page, 4)
      await page.keyboard.press('Escape')
      await dodo(400)
      await frame(page, 8)
      const placeCP = await noir(page, 320, 280, 580, 320)
      j.cas('CP. morceau remis AU CHAMP à l’annulation (sabotage) : la place vide le reste', '0 px', placeCP, placeCP === 0, { contrePreuve: true })
    } finally {
      await page.evaluate(() => window.__encre.regionsSabotage({}))
    }

    // ——— D. trait ordinaire à cheval, Échap (non-régression) ———
    await trait(page, cdp, 102000)
    const vueD = await noir(page, ...VUE)
    await outilLasso(page)
    await geste(cdp, rect(240, 240, 600, 360), { type: 'pen' })
    await dodo(300)
    await frame(page, 4)
    await page.keyboard.press('Escape')
    await dodo(400)
    await frame(page, 8)
    const vueD2 = await noir(page, ...VUE)
    j.cas('D. trait ordinaire à cheval, Échap : écran inchangé', `${vueD} px (± 40)`, vueD2, vueD > 1000 && Math.abs(vueD2 - vueD) <= 40)

    // ——— E. zoom profond : trait sous loupe, coupe classique, Échap ———
    await trait(page, cdp, 108000)
    // Le bord BAS de l'encre, par bissection à ×2·10⁵ (le pixel du centre de la vue).
    const Z = 2e5
    const xm = 108000 - W / 2 + 600
    let dedans = 90000 - H / 2 + 300
    let dehors = dedans + 40
    const centreNoir = async (y) => {
      await page.evaluate(({ x, y, z }) => window.__encre.teleporter(0, x, y, z), { x: xm, y, z: Z })
      await dodo(120)
      await frame(page, 6)
      return (await noir(page, W / 2 - 2, H / 2 - 2, W / 2 + 2, H / 2 + 2)) > 8
    }
    for (let i = 0; i < 26; i++) {
      const m = (dedans + dehors) / 2
      if (await centreNoir(m)) dedans = m
      else dehors = m
    }
    await centreNoir((dedans + dehors) / 2)
    await dodo(300)
    await frame(page, 8)
    const vueE = await noir(page, ...VUE)
    const pleine = (VUE[2] - VUE[0]) * (VUE[3] - VUE[1]) * DPR * DPR
    j.cas('E. prémisse : la vue profonde montre un BORD d’encre (ni vide ni pleine)', `entre 10 % et 90 % de ${pleine} px`, vueE, vueE > pleine * 0.1 && vueE < pleine * 0.9)
    await outilLasso(page)
    await geste(cdp, rect(400, 250, 800, 550), { type: 'pen' })
    await dodo(300)
    await frame(page, 4)
    await page.keyboard.press('Escape')
    await dodo(500)
    await frame(page, 10)
    const vueE2 = await noir(page, ...VUE)
    j.cas('E. zoom profond (trait sous loupe), lasso à cheval puis Échap : écran inchangé', `${vueE} px (± 0,5 %)`, vueE2, Math.abs(vueE2 - vueE) <= pleine * 0.005)
  } finally {
    await s.fermer()
  }
})
