/**
 * BANC DU GLISSER DE POIGNÉE SUR UNE PLANCHE DENSE (tranche G3c-3, `docs/degrade/spec.md`
 * § 8, ligne G3 : « p95 ≤ 8,33 ms en glissant une poignée sur le document dense »).
 *
 * L'INSTRUMENT est celui de `banc-couverture-charge.mjs` : dans la page, N frames
 * pilotées (`app.ticker.update`), chacune fermée par un `readPixels` (le GPU fini), le
 * temps mesuré par frame. Chaque frame de la série « glisser » reçoit d'abord UN
 * `pointermove` (synthétique, sur `window`, le porteur de la saisie : ce que le module
 * écoute) qui déplace B de quelques px — la cadence de la main, une note par frame.
 *
 * ═══ LES MESURES (?seed=8000, un calque, vue de travail) ═══
 *  R. REPOS : la séance ouverte, rien ne bouge — p95 de la frame (la référence).
 *  G. GLISSER B : p95 de la frame ; le COÛT PROPRE = p95(G) − p95(R).
 *  V. Le bloc « vue sale » du ticker (`refreshVisible` & co, `perf().refresh`) : glisser
 *     une poignée ne bouge PAS la vue — il ne doit pas le déclencher à chaque frame.
 * CONTRE-PREUVE `sabotageDegradeApercuSalit` : l'aperçu marque la vue sale à chaque
 *     frame (le câblage de G3a) — V tombe.
 * EN HEADLESS le rendu est logiciel : le p95 TOTAL n'est pas celui de l'Air (noté, pas
 * jugé) ; le verdict porte sur le coût PROPRE et sur V. `ENCRE_HEADED=1` (vrai GPU,
 * fenêtre au premier plan) juge aussi le p95 total ≤ 8,33 ms.
 *
 *   ENCRE_URL=http://localhost:4290/ npm run banc:degrade-dense
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const W = 1280
const H = 800
const N = 90
const SERIES = 3
const REEL = process.env.ENCRE_HEADED === '1'

const dodo = async (page, ms = 250) => {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}
const droite = (x0, y0, x1, y1, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0.5])
const stats = (t) => {
  const s = [...t].sort((a, b) => a - b)
  const q = (p) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2)
  return { n: s.length, p50: q(0.5), p95: q(0.95), max: +s[s.length - 1].toFixed(2) }
}

/** N frames pilotées ; `glisser` : un pointermove du porteur avant chaque frame. Rend les
 * temps et le pire `perf().refresh` (le bloc « vue sale » + `degradeFrame`). */
const chrono = (page, glisser, B) =>
  page.evaluate(({ n, glisser, B }) => {
    const E = window.__encre
    const gl = E.gl
    const px = new Uint8Array(4)
    const pid = E.degradeGeste().pointeur
    const t = []
    E.perf()
    // Les écritures `camera.dirty = true` comptées SANS toucher au code : la propriété est
    // enveloppée le temps de la série (getter/setter sur l'instance), puis rendue.
    let sales = 0
    const cam = E.camera
    let val = cam.dirty
    Object.defineProperty(cam, 'dirty', { configurable: true, get: () => val, set: (v) => { if (v === true && k >= 10) sales++; val = v } })
    let k = 0
    for (k = 0; k < n + 10; k++) {
      if (glisser && pid !== undefined && pid !== -1) {
        const x = B[0] + 40 * Math.sin(k / 6)
        const y = B[1] + 25 * Math.cos(k / 7)
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: pid, clientX: x, clientY: y, buttons: 1, bubbles: true }))
      }
      const a = performance.now()
      E.app.ticker.update(performance.now())
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      t.push(performance.now() - a)
    }
    delete cam.dirty
    cam.dirty = val
    return { t: t.slice(10), refresh: E.perf().refresh, sales, pid }
  }, { n: N, glisser, B })

await jouer('BANC DU GLISSER DE POIGNÉE SUR PLANCHE DENSE (G3c-3)', async (j) => {
  const o = await ouvrir({ base: URL_TESTE, query: '?seed=8000&labo=1', w: W, h: H })
  const { page, cdp } = o
  try {
    await dodo(page, 1500)
    const n = await page.evaluate(() => window.__encre.strokes.length)
    j.note(`planche : ${n} objets · ${REEL ? 'CHROME RÉEL' : 'headless (rendu logiciel)'}`)
    await page.keyboard.press('g')
    await dodo(page)
    const A = [300, 300]
    const B = [900, 500]
    // La séance, et B SAISI (pointe tenue) — le module suit le porteur sur `window`.
    await geste(cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen', sansRelache: true })
    await dodo(page)
    const e0 = await page.evaluate(() => window.__encre.degradeGeste())
    j.cas('prémisse : une séance, B saisi par un porteur connu', 'séance · saisie B · porteur ≥ 0', { mode: e0.mode, saisie: e0.saisie, pointeur: e0.pointeur },
      e0.mode === 'seance' && e0.saisie === 'B' && typeof e0.pointeur === 'number' && e0.pointeur >= 0)
    const mesurer = async (sabotage) => {
      await page.evaluate((on) => window.__encre.sabotageDegradeApercuSalit?.(on), sabotage)
      const R = []
      const G = []
      for (let s = 0; s < SERIES; s++) {
        R.push(await chrono(page, false, B))
        G.push(await chrono(page, true, B))
      }
      await page.evaluate(() => window.__encre.sabotageDegradeApercuSalit?.(false))
      return { R: R.map((r) => ({ ...stats(r.t), refresh: +r.refresh.toFixed(2), sales: r.sales })), G: G.map((g) => ({ ...stats(g.t), refresh: +g.refresh.toFixed(2), sales: g.sales })) }
    }
    const m = await mesurer(false)
    const propre = m.G.map((g, k) => +(g.p95 - m.R[k].p95).toFixed(2))
    j.note(`REPOS ${JSON.stringify(m.R)}`)
    j.note(`GLISSER ${JSON.stringify(m.G)}`)
    j.cas('G · glisser B sur la planche dense : COÛT PROPRE (p95 glisser − p95 repos), série la plus calme', '≤ 2 ms', propre, Math.min(...propre) <= 2)
    const salesG = Math.min(...m.G.map((g) => g.sales))
    j.cas('V · glisser une poignée ne marque PAS la vue sale (le bloc `refreshVisible` ne tourne pas à chaque frame)', `≤ 2 frames « sales » sur ${N}`, { sales: m.G.map((g) => g.sales) }, salesG <= 2)
    if (REEL) {
      const p95 = Math.min(...m.G.map((g) => g.p95))
      j.cas('G · CHROME RÉEL : p95 TOTAL d’une frame en glissant B', '≤ 8,33 ms', p95, p95 <= 8.33)
    } else j.nonJoue('G · p95 TOTAL ≤ 8,33 ms', 'headless : rendu logiciel — relancer avec ENCRE_HEADED=1, fenêtre au premier plan')
    // CONTRE-PREUVE : l'aperçu qui salit la vue à chaque frame.
    const c = await mesurer(true)
    const salesC = Math.min(...c.G.map((g) => g.sales))
    const propreC = c.G.map((g, k) => +(g.p95 - c.R[k].p95).toFixed(2))
    j.note(`CONTRE-PREUVE (vue salie) : GLISSER ${JSON.stringify(c.G)} · coût propre ${JSON.stringify(propreC)}`)
    j.cas('CP · l’aperçu qui SALIT la vue à chaque frame (sabotage) : glisser ne la salit pas', 'doit tomber', { sales: c.G.map((g) => g.sales), propre: propreC }, salesC <= 2, { contrePreuve: true })
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: B[0], y: B[1], button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
    await dodo(page)
    j.cas('aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
  } finally {
    await o.fermer()
  }
})
