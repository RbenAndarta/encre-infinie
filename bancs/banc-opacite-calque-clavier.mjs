/**
 * BANC « L'OPACITÉ DE CALQUE AU CLAVIER S'ANNULE AU BON CRAN » (A86).
 *
 * Le curseur d'opacité du popover de fusion ne mémorisait sa valeur de départ
 * (`opFrom`) qu'au `pointerdown`. Au clavier, chaque flèche émet `input` puis
 * `change` : la 2ᵉ flèche committait une entrée d'annulation partant de la
 * valeur PÉRIMÉE (1 par défaut), et ⌘Z sautait au lieu de rendre le cran
 * d'avant.
 *
 * Lecture : le curseur du popover rouvert (`refreshBlendPop` le pose depuis le
 * modèle du calque) — jamais un pixel.
 *
 * Témoin : sur la base (8e1fc07), K2 (⌘Z rend 95 %) rougit ; K1, K3 et P
 * (glissé au pointeur) y sont verts.
 *
 *     ENCRE_URL=http://127.0.0.1:<port> npm run banc:opacite-calque-clavier
 */

import { jouer, ouvrir } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'
const SEMIS = '?seed=1'
const CURSEUR = '#blend-pop input[type=range]'

async function recharger(page) {
  await page.goto(BASE + '/' + SEMIS, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__encre)
}

/** Ouvre le popover de fusion du premier calque (panneau Calques ouvert si besoin). */
async function ouvrirPop(page) {
  if (!(await page.locator('#calques .blend').first().isVisible())) await page.click('#btn-calques')
  await page.locator('#calques .blend').first().click()
  await page.waitForSelector(CURSEUR, { state: 'visible' })
}

/** Opacité du MODÈLE lue par le popover rouvert (re-taper la lettre le ferme, la re-taper le rouvre). */
async function lireOpacite(page) {
  const ouvert = await page.evaluate(() => document.getElementById('blend-pop').style.display === 'flex')
  if (ouvert) await page.locator('#calques .blend').first().click()
  await ouvrirPop(page)
  return page.evaluate((sel) => Number(document.querySelector(sel).value), CURSEUR)
}

async function annuler(page) {
  // ⌘Z au clavier, comme l'artiste ; le curseur quitte le focus d'abord
  // (`dansUnChamp` laisserait la touche au champ).
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press('ControlOrMeta+z')
  await page.waitForTimeout(50)
}

await jouer('opacité de calque au clavier, annulation au bon cran (A86)', async (j) => {
  for (const [w, h] of [[1320, 840], [1470, 800]]) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: SEMIS, w, h })
    try {
      /* ── K : deux flèches, puis deux ⌘Z ── */
      {
        await recharger(page)
        await ouvrirPop(page)
        const depart = await page.evaluate((sel) => Number(document.querySelector(sel).value), CURSEUR)
        j.cas(`${w} · prémisse : calque à 100 %`, '1', depart, depart === 1)
        await page.focus(CURSEUR)
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('ArrowLeft')
        const apresFleches = await lireOpacite(page)
        j.cas(`${w} · K1 · deux flèches : 90 %`, '0.9', apresFleches, Math.abs(apresFleches - 0.9) < 1e-9)
        await annuler(page)
        const u1 = await lireOpacite(page)
        j.cas(`${w} · K2 · ⌘Z rend le cran d'avant (95 %)`, '0.95', u1, Math.abs(u1 - 0.95) < 1e-9)
        await annuler(page)
        const u2 = await lireOpacite(page)
        j.cas(`${w} · K3 · 2ᵉ ⌘Z rend 100 %`, '1', u2, Math.abs(u2 - 1) < 1e-9)
        // K4 : ⌘Z pendant que le curseur garde le focus (le cas réel).
        await page.focus(CURSEUR)
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('ControlOrMeta+z')
        await page.waitForTimeout(50)
        const u3 = await lireOpacite(page)
        j.cas(`${w} · K4 · ⌘Z focus sur le curseur : 95 %`, '0.95', u3, Math.abs(u3 - 0.95) < 1e-9)
      }
      /* ── CP : la lecture voit bien une annulation fausse ── */
      {
        await recharger(page)
        await ouvrirPop(page)
        await page.focus(CURSEUR)
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('ArrowLeft')
        await annuler(page)
        await annuler(page)
        const v = await lireOpacite(page)
        j.cas(`${w} · CP · après deux ⌘Z, la lecture « 95 % » doit tomber`, '0.95', v, Math.abs(v - 0.95) < 1e-9, { contrePreuve: true })
      }
      /* ── P : glissé au pointeur, inchangé ── */
      {
        await recharger(page)
        await ouvrirPop(page)
        const r = await page.locator(CURSEUR).boundingBox()
        const y = r.y + r.height / 2
        await page.mouse.move(r.x + r.width - 2, y)
        await page.mouse.down()
        await page.mouse.move(r.x + r.width * 0.5, y, { steps: 6 })
        await page.mouse.up()
        const glisse = await lireOpacite(page)
        j.cas(`${w} · P1 · glissé : opacité baissée`, '< 1', glisse, glisse < 1)
        await annuler(page)
        const u = await lireOpacite(page)
        j.cas(`${w} · P2 · ⌘Z d'un glissé rend 100 % en un pas`, '1', u, Math.abs(u - 1) < 1e-9)
      }
      j.cas(`${w} · erreurs console`, '0', erreurs.length, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
