// DIAGNOSTIC — un tracé lent au fond du zoom sur beaucoup de traits. Rien n'est corrigé.
import { writeFileSync } from 'node:fs'
import { frame, geste, jouer, ouvrir } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/.claude/worktrees/cache/bancs/harnais.mjs'
import { choisirOutil } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/.claude/worktrees/cache/bancs/pilote.mjs'
const URL = process.env.ENCRE_URL
const CAS = JSON.parse(process.env.CAS ?? '[[2500,3,"etoile"]]')
const PROFIL = process.env.PROFIL === '1'
await jouer('diag', async (j) => {
  const res = []
  for (const [N, fois, forme] of CAS) {
    const { page, cdp, fermer } = await ouvrir({ base: URL, query: '?seed=1', w: Number(process.env.LW ?? 1280), h: Number(process.env.LH ?? 800), ...(process.env.LDPR ? { dpr: Number(process.env.LDPR) } : {}), init: () => {
      // Compteurs WebGL : appels de dessin et indices, par frame.
      window.__gl = { appels: 0, indices: 0, fbo: 0, clear: 0 }
      for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
        const de = C.prototype.drawElements
        C.prototype.drawElements = function (m, n, t, o) { window.__gl.appels++; window.__gl.indices += n; return de.call(this, m, n, t, o) }
        const dei = C.prototype.drawElementsInstanced
        if (dei) C.prototype.drawElementsInstanced = function (m, n, t, o, k) { window.__gl.appels++; window.__gl.indices += n * k; return dei.call(this, m, n, t, o, k) }
        const da = C.prototype.drawArrays
        C.prototype.drawArrays = function (m, f, n) { window.__gl.appels++; window.__gl.indices += n; return da.call(this, m, f, n) }
        const bf = C.prototype.bindFramebuffer
        C.prototype.bindFramebuffer = function (t, f) { window.__gl.fbo++; return bf.call(this, t, f) }
        const cl = C.prototype.clear
        C.prototype.clear = function (b) { window.__gl.clear++; return cl.call(this, b) }
      }
    } })
    const gpu = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const e = c?.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?' })
    await page.evaluate(async ([N, forme]) => {
      for (const s of window.__encre.strokes) s.deleted = true
      let g = 7; const al = () => ((g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
      for (let i = 0; i < N; i++) {
        const a = forme === 'etoile' ? (i / N) * Math.PI : al() * Math.PI
        const cx = forme === 'etoile' ? 500 : 100 + al() * 800, cy = forme === 'etoile' ? 312.5 : 60 + al() * 500
        const dx = Math.cos(a) * 235, dy = Math.sin(a) * 235
        const pts = []; for (let k = 0; k < 100; k++) { const u = k / 99; pts.push([cx - dx + 2 * dx * u, cy - dy + 2 * dy * u, 0.6]) }
        await window.encre.appeler('dessin.trait', { cadre: { type: 'vue' }, points: pts, profil: { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false }, couleur: '#202020', opacite: 1 })
      }
    }, [N, forme])
    // Le CENTRE de l'étoile à l'écran (le milieu du premier trait), quelle que soit la taille de la vue.
    const [cx, cy] = await page.evaluate(() => { const E = window.__encre; const s = E.strokes.filter((t) => !t.deleted).at(-1); const c = E.centerline(s.id); const i = Math.floor(c.x.length / 2); const wx = s.originX + c.x[i] / s.drawZoom, wy = s.originY + c.y[i] / s.drawZoom; return [E.camera.worldToScreenX(wx, wy), E.camera.worldToScreenY(wx, wy)] })
    for (let i = 0; i < fois; i++) { await page.evaluate(([x, y]) => window.__encre.camera.zoomAtDirect(x, y, 10), [cx, cy]); await frame(page, 2) }
    await frame(page, 30)
    // Frames AU REPOS : intervalles de rAF et maxima de perf().
    const repos = await page.evaluate(() => new Promise((r) => { const E = window.__encre; E.perf(); const g0 = { ...window.__gl }; const t = []; let n = 0; const f = (x) => { t.push(x); if (++n < 20) requestAnimationFrame(f); else { const g = window.__gl; const k = n; r({ dt: t.slice(1).map((v, i) => v - t[i]), perf: E.perf(), gl: { appels: (g.appels - g0.appels) / k, indices: (g.indices - g0.indices) / k, fbo: (g.fbo - g0.fbo) / k, clear: (g.clear - g0.clear) / k } }) } }; requestAnimationFrame(f) }))
    await choisirOutil(page, 'pinceau')
    // Pendant le GESTE : rAF enregistré dans la page, durée de chaque événement.
    await page.evaluate(() => { const E = window.__encre; E.perf(); window.__diag = { t: [], on: true }; const f = (x) => { window.__diag.t.push(x); if (window.__diag.on) requestAnimationFrame(f) }; requestAnimationFrame(f) })
    if (PROFIL) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start') }
    const pts = []; for (let k = 0; k < Number(process.env.NPTS ?? 60); k++) pts.push([300 + k * 8, 300 + 40 * Math.sin(k / 6), 0.6])
    const t0 = Date.now(); await geste(cdp, pts, { type: 'pen' }); const dur = Date.now() - t0
    let prof = null
    if (PROFIL) { prof = (await cdp.send('Profiler.stop')).profile }
    await frame(page, 2)
    const g = await page.evaluate(() => { window.__diag.on = false; const t = window.__diag.t; return { dt: t.slice(1).map((v, i) => v - t[i]), perf: window.__encre.perf() } })
    const st = (a) => { const s = [...a].sort((x, y) => x - y); return a.length ? { n: a.length, med: +s[Math.floor(s.length / 2)].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), max: +s[s.length - 1].toFixed(1) } : null }
    const r = { N, zoom: 10 ** fois, forme, gpu, reposFrame: st(repos.dt), reposPerf: repos.perf, reposGl: repos.gl, gesteMs: dur, gesteFrame: st(g.dt), gestePerf: g.perf }
    if (prof) {
      // Temps PROPRE par fonction (échantillons).
      const parId = new Map(prof.nodes.map((n) => [n.id, n]))
      const self = new Map()
      const dts = prof.timeDeltas
      prof.samples.forEach((id, i) => { const n = parId.get(id); const k = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber}`; self.set(k, (self.get(k) ?? 0) + (dts[i] ?? 0) / 1000) })
      const tot = [...self.values()].reduce((a, b) => a + b, 0)
      r.profil = { totalMs: Math.round(tot), haut: [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => `${k} ${v.toFixed(0)} ms`) }
      writeFileSync(`${process.env.SORTIE ?? '.'}/profil-${N}-${fois}-${forme}.cpuprofile`, JSON.stringify(prof))
    }
    res.push(r)
    console.log(JSON.stringify(r))
    await fermer()
  }
  j.note('fini')
})
