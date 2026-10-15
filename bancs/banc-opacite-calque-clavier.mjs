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
        // LE CRAN se lit au curseur (5 % jusqu'à T4, 1 % depuis T5 — spec A5) :
        // la propriété jugée est « ⌘Z rend le cran d'avant », pas sa taille.
        const pas = await page.evaluate((sel) => Number(document.querySelector(sel).step), CURSEUR)
        const pct = (v) => `${Math.round(v * 100)} %`
        // …mais la spec A5 fixe le cran à 1 % : on l'asserte EN DUR, en plus.
        j.cas(`${w} · spec A5 · cran du curseur = 1 %`, '0.01', pas, pas === 0.01)
        await page.focus(CURSEUR)
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('ArrowLeft')
        const apresFleches = await lireOpacite(page)
        j.cas(`${w} · K1 · deux flèches : ${pct(1 - 2 * pas)} (cran ${pct(pas)})`, String(1 - 2 * pas), apresFleches, Math.abs(apresFleches - (1 - 2 * pas)) < 1e-9)
        await annuler(page)
        const u1 = await lireOpacite(page)
        j.cas(`${w} · K2 · ⌘Z rend le cran d'avant (${pct(1 - pas)})`, String(1 - pas), u1, Math.abs(u1 - (1 - pas)) < 1e-9)
        await annuler(page)
        const u2 = await lireOpacite(page)
        j.cas(`${w} · K3 · 2ᵉ ⌘Z rend 100 %`, '1', u2, Math.abs(u2 - 1) < 1e-9)
        // K4 : ⌘Z pendant que le curseur garde le focus (le cas réel).
        await page.focus(CURSEUR)
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('ControlOrMeta+z')
        await page.waitForTimeout(50)
        // L'annulation reconstruit le panneau (le bloc sort puis revient) : le
        // focus doit RESTER au curseur, sinon la flèche suivante part ailleurs.
        const focusGarde = await page.evaluate((sel) => document.activeElement === document.querySelector(sel), CURSEUR)
        j.cas(`${w} · K4 · après ⌘Z, le focus reste au curseur`, 'true', focusGarde, focusGarde)
        const u3 = await lireOpacite(page)
        j.cas(`${w} · K4 · ⌘Z focus sur le curseur : ${pct(1 - pas)}`, String(1 - pas), u3, Math.abs(u3 - (1 - pas)) < 1e-9)
      }
      /* ── CP : la lecture voit bien une annulation fausse ── */
      {
        await recharger(page)
        await ouvrirPop(page)
        const pasCp = await page.evaluate((sel) => Number(document.querySelector(sel).step), CURSEUR)
        await page.focus(CURSEUR)
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('ArrowLeft')
        await annuler(page)
        await annuler(page)
        const v = await lireOpacite(page)
        j.cas(`${w} · CP · après deux ⌘Z, la lecture « un cran sous 100 % » doit tomber`, String(1 - pasCp), v, Math.abs(v - (1 - pasCp)) < 1e-9, { contrePreuve: true })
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
