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
 *
 *   ENCRE_URL=… node bancs/atelier/visite-ui.mjs [dossier-de-sortie] --studio
 *
 * `--studio` (tranche UI-1, 02/10) : la visite du BRUSH STUDIO seul, SECTION PAR SECTION, sur quatre outils —
 * une brosse lisse (Stylo), une grainée (Fusain), la Gomme (sa section à elle) et l'Aérographe (`?labo=1`, trait
 * doux : ses curseurs d'opacité n'existent que pour lui). Une section plus haute que sa colonne est capturée en
 * plusieurs vues (`-2`, `-3`…) : chaque réglage doit apparaître au moins une fois.
 */
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ouvrirPreferences, PAGES_PREFS } from '../prefs-pilote.mjs'
import { ouvrirGuides, ouvrirPellicule, ouvrirReperes, ouvrirStudio, ouvrirTexte } from '../barre-pilote.mjs'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const URL = process.env.ENCRE_URL ?? 'http://127.0.0.1:4199'
const ARGS = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const STUDIO = process.argv.includes('--studio')
const PREFS = process.argv.includes('--prefs') || process.argv.includes('--t1a')
const T1B = process.argv.includes('--t1b')
const SORTIE = ARGS[0] ?? '.atelier/ui-encre'
mkdirSync(SORTIE, { recursive: true })

/** Nom de fichier sans accents ni espaces. */
const slug = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase()

/** T1 : deux cadrages, mêmes gestes sur la base et sur la livraison.
 * --t1a / --prefs : accueil et quatre sous-pages ; --t1b : les surfaces de
 * prose. Les erreurs de capture sont un échec, jamais un vert silencieux.
 */
if (PREFS || T1B) {
  if (new globalThis.URL(URL).port !== '4199') throw new Error('visite T1 : seul le port 4199 est autorisé')
  const nav = await chromium.launch({ executablePath: CHROME, headless: true })
  const rapport = []
  const pages = PREFS
    ? ['accueil', ...PAGES_PREFS].map((section) => ({ nom: 'preferences-' + section, ouvrir: (p) => ouvrirPreferences(p, section) }))
    : [
        ...['partager', 'info', 'aide'].map((tab) => ({ nom: 'actions-' + tab, ouvrir: async (p) => { await p.click('#btn-actions'); await p.click('#hub-tab-' + tab) } })),
        { nom: 'aide', ouvrir: (p) => p.keyboard.press('?') },
        ...[['ajustements', '#btn-ajust'], ['reperes', ouvrirPellicule], ['guides', ouvrirGuides], ['texte', ouvrirTexte], ['galerie', '#btn-galerie']].map(([nom, bouton]) => ({ nom, seed: nom !== 'galerie', ouvrir: (p) => typeof bouton === 'function' ? bouton(p) : p.click(bouton) })),
      ]
  try {
    for (const [width, height] of [[1320, 840], [1470, 800]]) {
      const context = await nav.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })
      const page = await context.newPage()
      page.setDefaultTimeout(4000)
      for (const P of pages) {
        const row = { page: P.nom, width, height, captures: [], erreur: null }
        try {
          await page.goto(URL + '/' + (P.seed === false ? '' : '?seed=1'), { waitUntil: 'load' })
          await page.waitForFunction(() => window.__encre, null, { timeout: 20000 })
          await P.ouvrir(page)
          await page.waitForTimeout(300)
          const cible = await page.evaluate(() => {
            const ouvertes = [...document.querySelectorAll('.ouvert')].filter((e) => e.getClientRects().length)
            return ouvertes.map((e) => e.id)
          })
          if (!cible.length) throw new Error('aucune surface ouverte')
          const path = join(SORTIE, `${width}x${height}-${P.nom}.png`)
          await page.screenshot({ path }); row.captures.push(path)
          // État bas : les textes déplacés et les dernières commandes doivent
          // apparaître aussi, sans faire défiler la page entière.
          const corps = await page.evaluate(() => [...document.querySelectorAll('.ouvert .panneau-corps,.ouvert .hub-vue.actif,.ouvert .aide-corps')]
            .filter((e) => e.getClientRects().length && e.scrollHeight > e.clientHeight + 1).map((e) => e.id).filter(Boolean))
          for (const id of corps) {
            await page.locator('#' + id).evaluate((e) => { e.scrollTop = e.scrollHeight })
            await page.waitForTimeout(100)
            const pathBas = join(SORTIE, `${width}x${height}-${P.nom}-bas-${id}.png`)
            await page.screenshot({ path: pathBas }); row.captures.push(pathBas)
          }
        } catch (e) { row.erreur = String(e).split('\n')[0]; process.exitCode = 1 }
        rapport.push(row)
        console.log(`${width}×${height}`, P.nom, row.captures.length, row.erreur ?? 'OK')
      }
      await context.close()
    }
  } finally {
    writeFileSync(join(SORTIE, 'visite-t1.json'), JSON.stringify(rapport, null, 2))
    await nav.close()
  }
  process.exit(process.exitCode ?? 0)
}

if (STUDIO) {
  const OUTILS = [
    { nom: 'stylo', query: '?seed=300', brosse: 'pen' },
    { nom: 'fusain', query: '?seed=300', brosse: 'fusain' },
    { nom: 'gomme', query: '?seed=300', gomme: true },
    { nom: 'aerographe', query: '?seed=300&labo=1', brosse: 'aerographe' },
  ]
  const nav = await chromium.launch({ executablePath: CHROME, headless: true })
  const rapport = []
  try {
    const page = await (await nav.newContext({ viewport: { width: 1320, height: 840 }, deviceScaleFactor: 2 })).newPage()
    for (const O of OUTILS) {
      const ligne = { outil: O.nom, captures: [], erreur: null }
      try {
        await page.goto(URL + '/' + O.query, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 30000 })
        await page.waitForTimeout(1200)
        if (O.gomme) await page.click('#btn-gomme', { timeout: 3000 })
        else {
          const ok = await page.evaluate((b) => window.__encre.tools.choisirBrosse(b), O.brosse)
          if (!ok) throw new Error(`brosse ${O.brosse} introuvable`)
        }
        await page.waitForTimeout(300)
        // TL2 : le carré est la pipette — le Studio s'ouvre par sa porte.
        if (!(await ouvrirStudio(page))) throw new Error('le Studio ne s’ouvre pas par sa porte')
        await page.waitForTimeout(400)
        const sections = await page.$$eval('#studio-sections button', (bs) =>
          bs.map((b, i) => ({ i, nom: b.textContent.trim(), vu: b.getBoundingClientRect().width > 0 })).filter((s) => s.vu))
        for (const s of sections) {
          await page.evaluate((i) => {
            const b = document.querySelectorAll('#studio-sections button')[i]
            const r = b.getBoundingClientRect()
            b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + 4, clientY: r.y + 4 }))
          }, s.i)
          await page.waitForTimeout(250)
          // Vue par vue : la colonne défile, la capture suit.
          const { haut, vue } = await page.evaluate(() => {
            const c = document.getElementById('studio-reglages')
            c.scrollTop = 0
            return { haut: c.scrollHeight, vue: c.clientHeight }
          })
          const n = haut <= vue ? 1 : 1 + Math.ceil((haut - vue) / Math.max(1, vue - 24))
          for (let k = 0; k < n; k++) {
            await page.evaluate((y) => { document.getElementById('studio-reglages').scrollTop = y }, k * (vue - 24))
            await page.waitForTimeout(120)
            const f = join(SORTIE, `studio-${O.nom}-${slug(s.nom)}${k > 0 ? `-${k + 1}` : ''}.png`)
            await page.locator('#studio').screenshot({ path: f })
            ligne.captures.push(f)
          }
        }
      } catch (e) {
        ligne.erreur = String(e).split('\n')[0].slice(0, 200)
      }
      rapport.push(ligne)
      console.log('studio', O.nom, ligne.captures.length, 'capture(s)', ligne.erreur ?? '')
    }
  } finally {
    writeFileSync(join(SORTIE, 'visite-studio.json'), JSON.stringify(rapport, null, 1))
    await nav.close()
  }
  process.exit(0)
}

const PAGES = [
  { nom: '00-ecran-principal' },
  { nom: '01-bibliotheque-brosses', bouton: '#btn-brosse' },
  { nom: '02-brush-studio', ouvrir: ouvrirStudio },
  { nom: '03-gomme', bouton: '#btn-gomme', double: true },
  { nom: '04-calques', bouton: '#btn-calques' },
  { nom: '05-couleur', bouton: '#btn-couleur' },
  { nom: '06-actions', bouton: '#btn-actions' },
  { nom: '07-ajustements', bouton: '#btn-ajust' },
  { nom: '08-selection', bouton: '#btn-selection' },
  { nom: '09-transformation', bouton: '#btn-transform' },
  { nom: '10-galerie', bouton: '#btn-galerie' },
  // TP1 : l'icône ouvre la pellicule ; la gestion, par son ⚙ (barre-pilote.mjs).
  { nom: '11-reperes', bouton: '#btn-reperes' },
  { nom: '11b-reperes-gestion', ouvrir: ouvrirReperes },
  // TB : Guides et Texte s'ouvrent depuis Actions (barre-pilote.mjs).
  { nom: '12-guides', ouvrir: ouvrirGuides },
  { nom: '13-texte', ouvrir: ouvrirTexte },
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
      if (P.ouvrir) {
        await P.ouvrir(page)
        await page.waitForTimeout(400)
      } else if (P.bouton) {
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
