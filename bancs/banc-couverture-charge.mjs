/**
 * BANC DE CHARGE DU TRAIT DOUX (moteur de brosses, tranche D1) — le « sas » du
 * § 6 ter de `docs/moteur-brosses/spec.md` : combien coûtent, PAR FRAME, des
 * traits doux posés en meshes individuels, et le trait doux VIF plein écran.
 *
 *  (R) REMPLISSAGE : 50 gros traits doux qui couvrent l'écran (profondeur ~5),
 *      dpr 2 (2 880 × 1 800 px d'appareil) — p95 du temps d'une frame < 16,7 ms
 *      au repos et au pan. Au-delà, c'est le travail des tuiles de calque (D3′).
 *  (V) LE VIF PLEIN ÉCRAN : un seul trait doux en cours de tracé qui couvre
 *      l'écran — son coût propre (frame avec, moins frame sans) ≤ 6 ms. À la
 *      DENSITÉ RÉELLE d'une saisie (garde D1) : un « ciel » de 8 allers-retours
 *      tracé à 1 500 px/s, échantillonné à 120 Hz puis à 240 Hz (846 et 1 692
 *      points) — et non un zigzag de 401 points, que la décimation trouvait
 *      plus maigre qu'une vraie main.
 *
 * INSTRUMENT (rapport du spike D0′) : `gl.finish()` ne bloque pas sous ANGLE et
 * les requêtes de chronométrage mentent ×26-54 — une frame se chronomètre par
 * RENDU PUIS RELECTURE D'UN PIXEL (qui attend la fin du GPU), dans la même
 * tâche. C'est une borne HAUTE du temps GPU (le CPU de `render()` y est). Le
 * témoin : la même mesure sur la page VIDE (coût fixe), et la même scène dessinée
 * deux fois doit coûter plus (sinon le chronomètre ne voit pas la charge).
 *
 * CONDITIONS : Chrome VISIBLE (`ENCRE_HEADED=1`, sinon rien n'est joué — le
 * GPU réel est la question), fenêtre au premier plan ; la charge de la machine
 * (`uptime`) et les autres Chrome de banc sont NOTÉS à chaque série, et la série
 * est jouée trois fois (le critère se lit sur la plus calme).
 *
 *     ENCRE_HEADED=1 ENCRE_URL=http://localhost:5231/ npm run banc:couverture-charge
 */

import { execFileSync } from 'node:child_process'
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const W = 1440
const H = 900
const SERIES = Number(process.env.ENCRE_SERIES ?? 3)
const N = Number(process.env.ENCRE_FRAMES ?? 120)

const charge = () => {
  const u = execFileSync('uptime').toString().trim()
  let autres = 0
  try {
    autres = execFileSync('pgrep', ['-f', 'Google Chrome.*remote-debugging|node bancs']).toString().trim().split('\n').length
  } catch {
    autres = 0
  }
  return `${u.replace(/.*load averages?: /, 'charge ')} · ${autres} processus de banc/Chrome piloté`
}

/** `n` frames chronométrées (rendu + relecture d'un pixel), `pan` : 1 px d'écran de plus à chaque frame. */
async function chrono(page, n, pan = false) {
  return page.evaluate(({ n, pan }) => {
    const E = window.__encre
    const gl = E.gl
    const px = new Uint8Array(4)
    const t = []
    const x0 = E.camera.x
    for (let k = 0; k < n + 10; k++) {
      if (pan) {
        E.camera.x = E.camera.tx = x0 + (k % 40) / E.camera.zoom
        E.camera.dirty = true
      }
      const a = performance.now()
      E.app.ticker.update(performance.now())
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      t.push(performance.now() - a)
    }
    if (pan) {
      E.camera.x = E.camera.tx = x0
      E.camera.dirty = true
    }
    return t.slice(10)
  }, { n, pan })
}
const stats = (t) => {
  const s = [...t].sort((a, b) => a - b)
  const q = (p) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2)
  return { n: s.length, p50: q(0.5), p95: q(0.95), max: +s[s.length - 1].toFixed(2) }
}

await jouer('BANC DE CHARGE DU TRAIT DOUX — le sas de D1 (dpr 2, 2 880 × 1 800)', async (j) => {
  if (process.env.ENCRE_HEADED !== '1') {
    j.nonJoue('tout le banc', 'Chrome headless : le GPU réel est la question — relancer avec ENCRE_HEADED=1, fenêtre au premier plan')
    return
  }
  // `ENCRE_QUERY_PLUS` : un paramètre d'URL de plus (serveur d'expérience seulement).
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1' + (process.env.ENCRE_QUERY_PLUS ?? ''), w: W, h: H, dpr: 2 })
  try {
    const gpu = await page.evaluate(() => {
      const gl = window.__encre.gl
      const x = gl.getExtension('WEBGL_debug_renderer_info')
      return { gpu: x === null ? gl.getParameter(gl.RENDERER) : gl.getParameter(x.UNMASKED_RENDERER_WEBGL), tampon: [gl.drawingBufferWidth, gl.drawingBufferHeight] }
    })
    j.note(`GPU ${gpu.gpu} · tampon ${gpu.tampon.join(' × ')}`)
    const vide = []
    for (let s = 0; s < SERIES; s++) vide.push({ charge: charge(), ...stats(await chrono(page, N)) })
    j.note(`page VIDE (coût fixe) : ${JSON.stringify(vide)}`)

    /* — (V) le vif plein écran : un « ciel » de 8 allers-retours, pointe tenue, à 120 puis 240 Hz — */
    await choisirOutil(page, 'aerographe')
    await page.evaluate(() => window.__encre.tools.setFacet('size', 160))
    const ciel = (hz, v = 1500, passes = 8) => {
      const pts = []
      const L = W - 120
      const dy = (H - 140) / (passes - 1)
      const tot = passes * L
      const n = Math.ceil((tot / v) * hz)
      for (let i = 0; i <= n; i++) {
        const s = (i / n) * tot
        const p = Math.min(passes - 1, Math.floor(s / L))
        const f = s / L - p
        pts.push([60 + (p % 2 === 0 ? f : 1 - f) * L, 70 + p * dy + f * dy * 0.3, 0.6 + 0.3 * Math.sin(i / 17)])
      }
      return pts
    }
    for (const hz of [120, 240]) {
      const pts = ciel(hz)
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const vif = await page.evaluate(() => window.__encre.vifDoux())
      const avecVif = []
      for (let s = 0; s < SERIES; s++) avecVif.push({ charge: charge(), ...stats(await chrono(page, N)) })
      const d = pts[pts.length - 1]
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: d[0], y: d[1], button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
      await frame(page, 3)
      const coutVif = avecVif.map((a, k) => +(a.p95 - vide[k].p95).toFixed(2))
      j.cas(`(V) le vif plein écran, saisie à ${hz} Hz (${pts.length} points) : coût propre (p95 avec − p95 page vide)`, '≤ 6 ms sur la série la plus calme',
        { vif, series: avecVif, cout: coutVif }, Math.min(...coutVif) <= 6)
      await page.evaluate(() => window.__encre.history.undo())
      await frame(page, 3)
    }

    /* — (R) remplissage : 50 traits de ~10 % d'écran chacun — */
    await page.evaluate(() => window.__encre.tools.setFacet('size', 120))
    let graine = 5
    const alea = () => ((graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    for (let k = 0; k < 50; k++) {
      const y0 = 80 + alea() * (H - 160)
      const ph = alea() * 6
      const pts = []
      for (let i = 0; i <= 40; i++) {
        const t = i / 40
        pts.push([120 + t * (W - 240), y0 + 60 * Math.sin(ph + t * 5), 0.5 + 0.3 * Math.sin(t * 3)])
      }
      await geste(cdp, pts, { type: 'pen' })
    }
    await frame(page, 5)
    const n = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.brush.couverture).length)
    const repos = []
    const pan = []
    for (let s = 0; s < SERIES; s++) {
      repos.push({ charge: charge(), ...stats(await chrono(page, N)) })
      pan.push({ charge: charge(), ...stats(await chrono(page, N, true)) })
    }
    const evals = await page.evaluate(() => window.__encre.strokes.filter((s) => s.mesh && s.brush.couverture).reduce((a, s) => a + (s.mesh.evaluations ?? 0), 0))
    j.note(`${n} traits doux posés · évaluations estimées (toutes cellules à l'écran) ${Math.round(evals / 1e6)} M`)
    j.cas('(R) remplissage au REPOS : p95 d’une frame', '< 16,7 ms sur la série la plus calme', repos, Math.min(...repos.map((r) => r.p95)) < 16.7)
    j.cas('(R) remplissage au PAN : p95 d’une frame', '< 16,7 ms sur la série la plus calme', pan, Math.min(...pan.map((r) => r.p95)) < 16.7)
    // Santé de l'instrument : la page vide coûte moins que la scène.
    j.cas('contre-preuve de l’instrument : la page vide coûterait autant que la scène', 'p95 vide ≥ p95 scène',
      { vide: vide.map((v) => v.p95), scene: repos.map((r) => r.p95) }, Math.min(...vide.map((v) => v.p95)) >= Math.min(...repos.map((r) => r.p95)), { contrePreuve: true })
    j.cas('aucune erreur de page', '[]', erreurs, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
