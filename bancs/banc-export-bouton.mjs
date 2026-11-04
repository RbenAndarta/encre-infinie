// BANC A35 — le bouton « Exporter le document (.encre) » ferme-t-il le navigateur ?
// Constat A35 (29/09, Chrome 154 piloté, après 70 min de rendu lourd et de pertes de contexte A30) : le
// navigateur s'était fermé au clic. Rejoué le 04/11 sur Chrome 156 dans quatre variantes, NON reproduit.
// Ce banc reste pour le rejouer à chaque version de Chrome. Sortie : « VERDICT : … ».
// Variantes : pw-intercepte (Playwright, acceptDownloads true), pw-refuse (acceptDownloads false),
// cdp-brut (Chrome lancé à la main, CDP par WebSocket, aucun Playwright, téléchargement vers un dossier).
// Usage : ENCRE_URL=http://127.0.0.1:PORT/ node bancs/banc-export-bouton.mjs <variante> <traits | nombre d'exports>
import { chromium } from 'playwright-core'
import { refuserPortProtege } from './harnais.mjs'
import { spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const URL_APP = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(URL_APP, 'banc-export-bouton')
const ICI = process.env.ENCRE_SCRATCH ?? fileURLToPath(new URL('./sorties/', import.meta.url))
const [variante = 'pw-intercepte', nTxt = '25000'] = process.argv.slice(2)
const N = Number(nTxt)
const t0 = Date.now()
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)} s]`, ...a)

// Le clic passe par le VRAI bouton (handler de l'app), après l'avoir rendu cliquable.
const CLIQUER = `(() => { const b = document.getElementById('exp-encre'); if (!b) return 'pas de bouton'; b.click(); return 'cliqué' })()`
const ETAT = `JSON.stringify({ traits: window.__encre ? window.__encre.strokes.filter(s => !s.deleted).length : -1, toast: (document.getElementById('toast') || {}).textContent || '' })`

// Le document de la séance 1 (24 596 traits, 25 calques) — hors dépôt (`.atelier/`).
const FICHIER = process.env.ENCRE_FICHIER ?? fileURLToPath(new URL('../.atelier/seance-1/atelier-seance-1-final.encre', import.meta.url))

async function playwrightFichier(fois) {
  const nav = await chromium.launch({ executablePath: CHROME, headless: process.env.ENCRE_HEADED !== '1' })
  let ferme = false
  nav.on('disconnected', () => { ferme = true; log('NAVIGATEUR DÉCONNECTÉ') })
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true })
  const page = await ctx.newPage()
  page.on('crash', () => log('PAGE PLANTÉE (crash)'))
  page.on('download', async (d) => {
    log('téléchargement annoncé :', d.suggestedFilename())
    try { const p = await d.path(); log('téléchargement fini :', statSync(p).size, 'octets') } catch (e) { log('téléchargement en échec :', String(e).slice(0, 200)) }
  })
  await page.goto(URL_APP, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 120000 })
  log('app prête', await page.evaluate(ETAT))
  await page.setInputFiles('#exp-fichier', FICHIER)
  await page.waitForFunction(() => window.__encre.strokes.filter((s) => !s.deleted).length > 1000, null, { timeout: 180000 })
  await new Promise((r) => setTimeout(r, 3000))
  log('importé', await page.evaluate(ETAT), 'calques', await page.evaluate(() => window.__encre.state().calques.length))
  for (let k = 0; k < fois && !ferme; k++) {
    log(`export ${k + 1}/${fois} :`, await page.evaluate(CLIQUER))
    for (let i = 0; i < 12 && !ferme; i++) await new Promise((r) => setTimeout(r, 1000))
    if (!ferme) log('vivant', await page.evaluate(ETAT).catch((e) => 'évaluation impossible : ' + String(e).slice(0, 120)))
  }
  log(ferme ? 'VERDICT : navigateur FERMÉ' : `VERDICT : navigateur vivant après ${fois} exports`)
  if (!ferme) await nav.close()
}

async function playwright(accepter) {
  const nav = await chromium.launch({ executablePath: CHROME, headless: true })
  let ferme = false
  nav.on('disconnected', () => { ferme = true; log('NAVIGATEUR DÉCONNECTÉ') })
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: accepter })
  const page = await ctx.newPage()
  page.on('crash', () => log('PAGE PLANTÉE (crash)'))
  page.on('close', () => log('page fermée'))
  page.on('download', async (d) => {
    log('téléchargement annoncé :', d.suggestedFilename())
    try { const p = await d.path(); log('téléchargement fini :', p, statSync(p).size, 'octets') } catch (e) { log('téléchargement en échec :', String(e).slice(0, 200)) }
  })
  await page.goto(URL_APP + `?seed=${N}`, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 120000 })
  log('app prête', await page.evaluate(ETAT))
  log(await page.evaluate(CLIQUER))
  for (let i = 0; i < 30 && !ferme; i++) {
    await new Promise((r) => setTimeout(r, 1000))
    if (i % 5 === 4) log('vivant', await page.evaluate(ETAT).catch((e) => 'évaluation impossible : ' + String(e).slice(0, 120)))
  }
  log(ferme ? 'VERDICT : navigateur FERMÉ' : 'VERDICT : navigateur vivant après 30 s')
  if (!ferme) await nav.close()
}

async function cdpBrut() {
  const profil = mkdtempSync(join(ICI, 'profil-'))
  const dl = mkdtempSync(join(ICI, 'dl-'))
  const port = 9333
  const ch = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  let mort = null
  ch.on('exit', (code, sig) => { mort = { code, sig }; log('PROCESSUS CHROME TERMINÉ', code, sig) })
  let wsUrl = null
  for (let i = 0; i < 50 && !wsUrl; i++) {
    await new Promise((r) => setTimeout(r, 200))
    try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); wsUrl = (await r.json()).webSocketDebuggerUrl } catch {}
  }
  const ws = new WebSocket(wsUrl)
  await new Promise((r) => ws.addEventListener('open', r, { once: true }))
  let id = 0
  const attente = new Map()
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data)
    if (d.id && attente.has(d.id)) { attente.get(d.id)(d); attente.delete(d.id) }
    if (d.method === 'Browser.downloadWillBegin') log('téléchargement annoncé :', d.params.suggestedFilename)
    if (d.method === 'Browser.downloadProgress' && d.params.state !== 'inProgress') log('téléchargement', d.params.state, d.params.receivedBytes, 'octets')
    if (d.method === 'Inspector.targetCrashed') log('PAGE PLANTÉE (targetCrashed)')
  })
  ws.addEventListener('close', () => log('WebSocket CDP fermée'))
  const envoyer = (method, params = {}, sessionId) => new Promise((r) => { const i = ++id; attente.set(i, r); ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) })) })
  await envoyer('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl, eventsEnabled: true })
  const { result: { targetId } } = await envoyer('Target.createTarget', { url: 'about:blank' })
  const { result: { sessionId } } = await envoyer('Target.attachToTarget', { targetId, flatten: true })
  await envoyer('Page.enable', {}, sessionId)
  await envoyer('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId)
  await envoyer('Page.navigate', { url: URL_APP + `?seed=${N}` }, sessionId)
  const evaluer = async (expr) => { const r = await envoyer('Runtime.evaluate', { expression: expr, returnByValue: true }, sessionId); return r.result?.result?.value }
  for (let i = 0; i < 240; i++) { await new Promise((r) => setTimeout(r, 500)); if (await evaluer('typeof window.__encre === "object" && window.__encre !== null')) break }
  log('app prête', await evaluer(ETAT))
  log(await evaluer(CLIQUER))
  for (let i = 0; i < 30 && !mort; i++) {
    await new Promise((r) => setTimeout(r, 1000))
    if (i % 5 === 4) log('vivant', await evaluer(ETAT))
  }
  const fichiers = readdirSync(dl).map((f) => `${f} (${statSync(join(dl, f)).size} o)`)
  log('dossier de téléchargement :', fichiers.join(', ') || '(vide)')
  log(mort ? 'VERDICT : Chrome TERMINÉ' : 'VERDICT : Chrome vivant après 30 s')
  if (!mort) ch.kill()
  await new Promise((r) => setTimeout(r, 500))
  rmSync(profil, { recursive: true, force: true })
  rmSync(dl, { recursive: true, force: true })
}

log('variante', variante, 'traits', N)
if (variante === 'pw-intercepte') await playwright(true)
else if (variante === 'pw-refuse') await playwright(false)
else if (variante === 'cdp-brut') await cdpBrut()
else if (variante === 'pw-fichier') await playwrightFichier(N)
process.exit(0)
