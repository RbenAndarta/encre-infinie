/**
 * VISITE DE L'INTERFACE — une capture de chaque page et de chaque onglet (atelier, 30/09).
 *
 * Reda : « les pages de bibliothèques qu'on a sont ridicules… toutes les pages [de Procreate] pour comprendre
 * l'UI et l'UX et avoir quelque chose de similaire ». Cet outil photographie NOS pages, pour les comparer image
 * contre image aux captures du manuel Procreate (`docs/procreate-handbook/photos/`), et refaire la même visite
 * APRÈS chaque refonte (avant / après).
 *
 *   ENCRE_URL=http://localhost:4181 node bancs/atelier/visite-ui.mjs [dossier-de-sortie]
 *
 * Headless suffit (des panneaux DOM, pas de rendu lourd) ; `?seed=300` = un document de 300 traits, sans
 * persistance. Chaque page : ouvrir par son bouton, capturer, puis chaque onglet visible (`[role="tab"]`), puis
 * refermer (Échap, puis le bouton si le panneau reste ouvert). Une page qui échoue est notée, jamais bloquante.
 */
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const URL = process.env.ENCRE_URL ?? 'http://localhost:4181'
const SORTIE = process.argv[2] ?? '.atelier/ui-encre'
mkdirSync(SORTIE, { recursive: true })

const PAGES = [
  { nom: '00-ecran-principal' },
  { nom: '01-bibliotheque-brosses', bouton: '#btn-brosse' },
  { nom: '02-brush-studio', bouton: '#btn-modify' },
  { nom: '03-gomme', bouton: '#btn-gomme', double: true },
  { nom: '04-calques', bouton: '#btn-calques' },
  { nom: '05-couleur', bouton: '#btn-couleur' },
  { nom: '06-actions', bouton: '#btn-actions' },
  { nom: '07-ajustements', bouton: '#btn-ajust' },
  { nom: '08-selection', bouton: '#btn-selection' },
  { nom: '09-transformation', bouton: '#btn-transform' },
  { nom: '10-galerie', bouton: '#btn-galerie' },
  { nom: '11-reperes', bouton: '#btn-reperes' },
  { nom: '12-guides', bouton: '#btn-guides' },
  { nom: '13-texte', bouton: '#btn-texte' },
]

const nav = await chromium.launch({ executablePath: CHROME, headless: true })
const rapport = []
try {
  const page = await (await nav.newContext({ viewport: { width: 1320, height: 840 }, deviceScaleFactor: 2 })).newPage()
  await page.goto(URL + '/?seed=300', { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  for (const P of PAGES) {
    const ligne = { page: P.nom, captures: [], erreur: null }
    try {
      if (P.bouton) {
        await page.click(P.bouton, { timeout: 3000 })
        await page.waitForTimeout(400)
        if (P.double) { await page.click(P.bouton, { timeout: 3000 }); await page.waitForTimeout(400) }
      }
      const f = join(SORTIE, `${P.nom}.png`)
      await page.screenshot({ path: f })
      ligne.captures.push(f)
      // Onglets visibles du panneau ouvert.
      const onglets = await page.$$eval('[role="tab"]', (els) => els
        .map((e, i) => ({ i, texte: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30), vu: e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' }))
        .filter((o) => o.vu))
      for (const o of onglets) {
        const tous = await page.$$('[role="tab"]')
        await tous[o.i].click({ timeout: 2000 }).catch(() => {})
        await page.waitForTimeout(300)
        const nomO = o.texte.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || `onglet-${o.i}`
        const fo = join(SORTIE, `${P.nom}--${nomO}.png`)
        await page.screenshot({ path: fo })
        ligne.captures.push(fo)
      }
    } catch (e) {
      ligne.erreur = String(e).split('\n')[0].slice(0, 200)
    }
    // Refermer : Échap, puis le bouton si quelque chose de modal reste ouvert.
    await page.keyboard.press('Escape').catch(() => {})
    await page.waitForTimeout(250)
    if (P.bouton) {
      const encore = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"], .ouvert')].some((e) => e.getBoundingClientRect().width > 0))
      if (encore) { await page.click(P.bouton, { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(250) }
      await page.keyboard.press('Escape').catch(() => {})
    }
    rapport.push(ligne)
    console.log(P.nom, ligne.captures.length, 'capture(s)', ligne.erreur ?? '')
  }
} finally {
  writeFileSync(join(SORTIE, 'visite.json'), JSON.stringify(rapport, null, 1))
  await nav.close()
}
