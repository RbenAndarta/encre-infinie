/**
 * BANC DU CACHE DE SCÈNE PENDANT UN TRACÉ (docs/atelier/diag-trace-lent.md).
 *
 * ═══ LE DÉFAUT ═══
 *
 * En zone dense, chaque frame repeignait chaque trait visible : un trait qui
 * couvre l'écran coûte un plein écran de fragments × MSAA. En Retina, la frame
 * dépasse 16,7 ms dès ~50 traits couvrant la vue — et pendant un tracé, la
 * caméra est figée, la scène sous la pointe ne bouge pas : travail refait pour
 * rien. Le correctif rend le contenu UNE fois dans un RT (chemin direct), puis
 * chaque frame de tracé = ce sprite + le ruban vif.
 *
 * ═══ CE QU'IL PROUVE ═══
 *
 *  (F) LA FRAME DE TRACÉ DENSE : étoile de N traits couvrant la vue, zoom
 *      ×10^k, dpr 1 et 2. Compteurs WebGL posés avant l'app : indices dessinés
 *      par frame, pointe posée, contre la frame au repos. Verdict : la frame de
 *      tracé dessine ≤ 10 % des indices du repos — ROUGE sur l'arbre d'avant
 *      (il redessine tout). Le temps de frame (intervalles de rAF, headless,
 *      machine partagée) est une NOTE, jamais un verdict.
 *  (I) L'IDENTITÉ : la frame cachée, lue dans le tampon juste après la passe
 *      de Pixi, contre LA MÊME frame rendue sans cache (`app.render()` après le
 *      retrait) — même état, même ruban (`lireDouble`). Le CONTENU caché doit
 *      être la vérité au bit ; avec le ruban, l'écart doit rester confiné aux
 *      pixels que le ruban touche (arêtes MSAA croisées, cf. `lireDouble`).
 *      Pointe posée et en mouvement, ×1, ×10 et ×1000, dpr 1 et 2, encre
 *      opaque et translucide.
 *  (V) L'INVALIDATION, pointe posée, chaque écrivain de la scène : la frame
 *      d'après est identique à la vérité, et le cache a été reconstruit (ou
 *      refusé) — recoloration d'un trait (chunk), retrait d'un trait, un chunk
 *      masqué directement (seule l'empreinte le voit), caméra, couleur du
 *      papier, opacité du calque (bascule composite), visibilité du calque,
 *      redimensionnement, perte puis restauration du contexte.
 *      CONTRE-PREUVE : `saboter` fige le cache — la recoloration, le chunk
 *      masqué et la caméra DOIVENT alors faire tomber l'identité.
 *  (R) LE RELÂCHÉ : plus de pose après le lâcher, le trait est dans la scène,
 *      et la frame est la vérité.
 *  (S) LES RT À LA TAILLE DE L'ÉCRAN (garde B1) : composite une fois à une
 *      petite fenêtre, retour au direct, fenêtre agrandie, un tracé (le cache
 *      redimensionne son RT), retour au composite — l'encre posée hors de
 *      l'ancienne fenêtre doit être là. CONTRE-PREUVE : l'ancien témoin unique
 *      (`saboterRedim`) DOIT perdre cette encre.
 *  (E) UNE EXCEPTION DANS LA PASSE DE RENDU pendant un tracé (garde B2) : le
 *      retrait de `LOW − 1` est sauté ; à la minuterie qui suit, la scène ne
 *      doit plus être posée (sprite détaché, contenu dessinable). CONTRE-
 *      PREUVE : le filet sans retrait (`saboterFilet`) DOIT la laisser posée.
 *  (M) MESURES (notes) : la passe de construction (GPU fini, `gl.finish`) au
 *      PREMIER tracé de la session, au suivant, et après un redimensionnement,
 *      à la taille de l'Air (1470×956, dpr 2) ; le coût CPU de la décision par
 *      frame de tracé (`cacheTrace`), sur `?seed=100000` comme sur l'étoile.
 *  (N) SI `ENCRE_TEMOIN` : la frame au REPOS du build contre celle du témoin
 *      (arbre d'avant), même scène par l'API, APRÈS un tracé annulé (⌘Z) — le
 *      calque est alors passé par la passe de cache — direct, puis composite.
 *      Attendu : identiques au bit (le repos ne passe jamais par le cache).
 *
 *     ENCRE_URL=http://127.0.0.1:4192/ [ENCRE_TEMOIN=http://127.0.0.1:4191/] npm run banc:cache-scene
 */

import { frame, geste, jouer, ouvrir, relacher } from './harnais.mjs'
import { choisirOutil, reglerOpacite, verrouEpaisseur } from './pilote.mjs'

const BASE = process.env.ENCRE_URL
const TEMOIN = process.env.ENCRE_TEMOIN ?? null
/** `BANC_SEUL=F,I` : ne jouer que ces sections. */
const SEUL = process.env.BANC_SEUL?.split(',') ?? null
const joue = (k) => SEUL === null || SEUL.includes(k)
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))

/** Compteurs WebGL, posés AVANT le moindre script de l'app. */
function compteursGl() {
  window.__gl = { appels: 0, indices: 0 }
  for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
    const de = C.prototype.drawElements
    C.prototype.drawElements = function (m, n, t, o) { window.__gl.appels++; window.__gl.indices += n; return de.call(this, m, n, t, o) }
    const da = C.prototype.drawArrays
    C.prototype.drawArrays = function (m, f, n) { window.__gl.appels++; window.__gl.indices += n; return da.call(this, m, f, n) }
  }
}

async function ouvrirScene(url, { n, fois, dpr, translucides = true, w = 1280, h = 800 }) {
  const o = await ouvrir({ base: url, query: '?seed=1', w, h, dpr, init: compteursGl })
  await o.page.evaluate(async ([N, tr]) => {
    for (const s of window.__encre.strokes) s.deleted = true
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI
      const dx = Math.cos(a) * 235
      const dy = Math.sin(a) * 235
      const pts = []
      for (let k = 0; k < 100; k++) {
        const u = k / 99
        pts.push([500 - dx + 2 * dx * u, 312.5 - dy + 2 * dy * u, 0.6])
      }
      await window.encre.appeler('dessin.trait', {
        cadre: { type: 'vue' },
        points: pts,
        profil: { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false },
        couleur: i % 3 ? '#202020' : '#c03030',
        opacite: tr && i % 4 === 0 ? 0.5 : 1,
      })
    }
  }, [n, translucides])
  // Le centre de l'étoile, re-dérivé du MONDE (leçon n°46).
  const [cx, cy] = await o.page.evaluate(() => {
    const E = window.__encre
    const s = E.strokes.filter((t) => !t.deleted).at(-1)
    const c = E.centerline(s.id)
    const i = Math.floor(c.x.length / 2)
    const wx = s.originX + c.x[i] / s.drawZoom
    const wy = s.originY + c.y[i] / s.drawZoom
    return [E.camera.worldToScreenX(wx, wy), E.camera.worldToScreenY(wx, wy)]
  })
  for (let i = 0; i < fois; i++) {
    await o.page.evaluate(([x, y]) => window.__encre.camera.zoomAtDirect(x, y, 10), [cx, cy])
    await frame(o.page, 2)
  }
  await frame(o.page, 30)
  // Fondus de naissance et recuissons : de VRAIES millisecondes (leçon n°46).
  await attendre(400)
  await frame(o.page, 10)
  await choisirOutil(o.page, 'pinceau')
  return o
}

/**
 * La frame cachée contre la même frame sans cache, lues DANS la frame : juste
 * après la passe de Pixi (priorité LOW, ajoutée après elle) — A, l'écran avec
 * cache — puis, le cache retiré (LOW − 1), trois rendus de vérité (UTILITY) :
 *  B = `app.render()` de la scène hors cache, ruban compris ;
 *  C = la même, ruban MASQUÉ ;
 *  D = le sprite du cache SEUL, sur le papier (un sprite neuf, même texture,
 *      même retournement — celui de la pile n'est pas touché).
 * Deux questions séparées :
 *  - `contenu` : D contre C — le contenu caché doit être la vérité AU BIT ;
 *  - `ruban`   : A contre B — un sprite résolu n'a plus les échantillons MSAA
 *    du contenu, donc là où une arête du ruban croise une arête du contenu, la
 *    moyenne diffère d'un échantillon. L'écart doit être CONFINÉ aux pixels que
 *    le ruban touche (B ≠ C) : `horsRuban` = 0. « Touche » est vu par la
 *    vérité, et un ruban TRANSLUCIDE sombre sur de l'encre sombre ne la change
 *    pas d'un niveau là où il passe : le mélange (moyenne puis mélange, contre
 *    mélange puis moyenne) y arrondit à 1/255 près. D'où `horsRuban` ne compte
 *    que les écarts > 1 ; `horsRubanMax` rend le pire écart hors ruban.
 */
async function lireDouble(page) {
  return page.evaluate(() => new Promise((res) => {
    const E = window.__encre
    const gl = E.gl
    const app = E.app
    const W = gl.drawingBufferWidth
    const H = gl.drawingBufferHeight
    const lire = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      const px = new Uint8Array(W * H * 4)
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px)
      return px
    }
    const diff = (a, b, i) => Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]))
    const poses = () => E.cacheTrace?.stats().poses ?? 0
    let avant = 0
    let a = null
    let pose = false
    app.ticker.addOnce(() => { avant = poses() }, null, 50)
    app.ticker.addOnce(() => { pose = poses() > avant; a = lire() }, null, -25)
    app.ticker.addOnce(() => {
      app.render()
      const b = lire()
      // Gardées pour `sautAuLacher` : la dernière frame cachée et sa vérité.
      window.__dernier = { a, b }
      const live = E.stack.live
      const vis = live.visible
      live.visible = false
      app.render()
      const c = lire()
      live.visible = vis
      let d = null
      const cs = E.stack.cacheSprite
      if (pose && cs) {
        const sp = new cs.constructor(cs.texture)
        sp.scale.y = -1
        sp.y = app.renderer.screen.height
        app.renderer.render({ container: sp, clear: true })
        d = lire()
        sp.destroy()
        app.render()
      }
      let ruban = 0
      let max = 0
      let horsRuban = 0
      let horsRubanMax = 0
      let contenu = 0
      let touche = 0
      for (let i = 0; i < a.length; i += 4) {
        const t = diff(b, c, i) > 0
        if (t) touche++
        const e = diff(a, b, i)
        if (e) {
          ruban++
          if (e > max) max = e
          if (!t) {
            if (e > 1) horsRuban++
            if (e > horsRubanMax) horsRubanMax = e
          }
        }
        if (d !== null && diff(d, c, i)) contenu++
      }
      res({ pose, contenu: d === null ? null : contenu, ruban, max, horsRuban, horsRubanMax, touche })
    }, null, -50)
  }))
}

/** L'identité attendue d'une frame cachée (cf. `lireDouble`). */
const identite = (r) => r.pose && r.contenu === 0 && r.horsRuban === 0
/** L'identité d'une frame NON cachée : l'écran est la vérité, ruban compris. */
const verite = (r) => !r.pose && r.ruban === 0

/**
 * LE SAUT AU LÂCHER : la frame d'après le relâché (R) contre la dernière frame
 * de geste lue par `lireDouble` — telle qu'affichée avec cache (A) et telle que
 * la vérité l'aurait affichée (B), mises de côté dans `__fin`. Le relâché fait DÉJÀ sauter des pixels sans
 * cache (le ruban devient un trait cuit : `sautVerite`) ; ce que le cache y
 * AJOUTE, ce sont les pixels où A ≠ R alors que B = R (`ajoute`), c'est-à-dire
 * exactement l'écart du ruban de la dernière frame, qui disparaît au relâché.
 */
async function sautAuLacher(page) {
  return page.evaluate(() => {
    const E = window.__encre
    const gl = E.gl
    const W = gl.drawingBufferWidth
    const H = gl.drawingBufferHeight
    E.app.render()
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    const r = new Uint8Array(W * H * 4)
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, r)
    const { a, b } = window.__fin
    const diff = (x, y, i) => Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2]))
    let sautCache = 0
    let sautVerite = 0
    let ajoute = 0
    let ajouteMax = 0
    for (let i = 0; i < r.length; i += 4) {
      const ea = diff(a, r, i)
      const eb = diff(b, r, i)
      if (ea) sautCache++
      if (eb) sautVerite++
      if (ea && !eb) {
        ajoute++
        if (ea > ajouteMax) ajouteMax = ea
      }
    }
    window.__fin = null
    return { sautVerite, sautCache, ajoute, ajouteMax }
  })
}

const stats = (page) => page.evaluate(() => window.__encre.cacheTrace?.stats() ?? null)

/** Un geste, pointe gardée posée, au milieu de la vue. */
async function poser(cdp, page, n = 24) {
  const pts = []
  for (let k = 0; k < n; k++) pts.push([300 + k * 9, 330 + 40 * Math.sin(k / 5), 0.6])
  await geste(cdp, pts, { type: 'pen', sansRelache: true })
  await frame(page, 4)
  return pts
}

/** Fait avancer la pointe (posée) de quelques points. */
async function avancer(cdp, page, depuis, n = 6) {
  const [x0, y0] = depuis.at(-1)
  for (let k = 1; k <= n; k++) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', x: x0 + k * 7, y: y0 + k * 3, button: 'left', buttons: 1, pointerType: 'pen', force: 0.6,
    })
    depuis.push([x0 + k * 7, y0 + k * 3, 0.6])
  }
  await frame(page, 3)
}

async function mesurerFrames(page, cdp, pts) {
  // Au repos : 20 frames de rAF et leurs compteurs.
  const repos = await page.evaluate(() => new Promise((r) => {
    const g0 = { ...window.__gl }
    const t = []
    let n = 0
    const f = (x) => {
      t.push(x)
      if (++n < 20) requestAnimationFrame(f)
      else r({ dt: t.slice(1).map((v, i) => v - t[i]), indices: (window.__gl.indices - g0.indices) / n, appels: (window.__gl.appels - g0.appels) / n })
    }
    requestAnimationFrame(f)
  }))
  // Pendant le geste : rAF enregistré en page, compteurs sur la pointe posée.
  await page.evaluate(() => {
    window.__diag = { t: [], on: true }
    const f = (x) => { window.__diag.t.push(x); if (window.__diag.on) requestAnimationFrame(f) }
    requestAnimationFrame(f)
  })
  const t0 = Date.now()
  await geste(cdp, pts, { type: 'pen', sansRelache: true })
  const duree = Date.now() - t0
  await frame(page, 3)
  const pointe = await page.evaluate(() => new Promise((r) => {
    window.__diag.on = false
    const dt = window.__diag.t.slice(1).map((v, i) => v - window.__diag.t[i])
    const g0 = { ...window.__gl }
    let n = 0
    const f = () => {
      if (++n < 10) requestAnimationFrame(f)
      else r({ dt, indices: (window.__gl.indices - g0.indices) / n, appels: (window.__gl.appels - g0.appels) / n })
    }
    requestAnimationFrame(f)
  }))
  await relacher(cdp, pts.at(-1)[0], pts.at(-1)[1])
  await frame(page, 3)
  return { repos, pointe, duree }
}

const med = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return s.length ? +s[Math.floor(s.length / 2)].toFixed(1) : null
}

await jouer('cache de scène pendant un tracé', async (j) => {
  // ───────────── (F) la frame de tracé dense ─────────────
  if (joue('F')) {
    for (const [n, fois, dpr] of [[250, 3, 2], [250, 3, 1], [2500, 0, 2]]) {
      const { page, cdp, fermer } = await ouvrirScene(BASE, { n, fois, dpr })
      try {
        const pts = []
        for (let k = 0; k < 40; k++) pts.push([300 + k * 8, 300 + 40 * Math.sin(k / 6), 0.6])
        const m = await mesurerFrames(page, cdp, pts)
        const ratio = m.pointe.indices / Math.max(1, m.repos.indices)
        j.note(`N=${n} ×10^${fois} dpr ${dpr} : repos ${Math.round(m.repos.indices)} indices / ${m.repos.appels.toFixed(0)} appels, frame méd ${med(m.repos.dt)} ms · pointe ${Math.round(m.pointe.indices)} indices / ${m.pointe.appels.toFixed(0)} appels · geste ${m.duree} ms, frame méd ${med(m.pointe.dt)} ms`)
        j.cas(`F N=${n} ×10^${fois} dpr ${dpr} : indices de la frame de tracé / repos`, '≤ 0,10', +ratio.toFixed(4), ratio <= 0.1)
      } finally {
        await fermer()
      }
    }
  }

  // ───────────── (I) l'identité, (V) l'invalidation, (R) le relâché ─────────────
  // ×1 et ×10 : l'étoile entière ou ses rayons — des arêtes partout, du papier
  // entre elles. ×1000 : la vue est DANS l'encre (le trait du dessus couvre
  // tout l'écran) — un décor où une image périmée ne se verrait pas, gardé
  // pour l'identité seulement, jamais pour l'invalidation.
  const decors = [
    { nom: '×1 dpr 1', n: 400, fois: 0, dpr: 1, V: true },
    { nom: '×1 dpr 2', n: 400, fois: 0, dpr: 2, V: false },
    { nom: '×10 dpr 2', n: 250, fois: 1, dpr: 2, V: false },
    { nom: '×1000 dpr 2', n: 250, fois: 3, dpr: 2, V: false },
  ]
  for (const d of decors) {
    if (!joue('I') && !(d.V && joue('V'))) continue
    const { page, cdp, fermer, erreurs } = await ouvrirScene(BASE, d)
    try {
      if ((await stats(page)) === null) {
        j.nonJoue(`I/V ${d.nom}`, 'build sans `__encre.cacheTrace` (arbre d’avant)')
        continue
      }
      const pts = await poser(cdp, page)
      let r = await lireDouble(page)
      j.cas(`I ${d.nom} : pointe posée — contenu au bit, écart confiné au ruban`, 'posé, contenu 0, horsRuban 0', r, identite(r))
      await avancer(cdp, page, pts)
      r = await lireDouble(page)
      j.cas(`I ${d.nom} : pointe en mouvement — contenu au bit, écart confiné au ruban`, 'posé, contenu 0, horsRuban 0', r, identite(r))

      if (d.V && joue('V')) {
        /** Une écriture pendant le geste : la frame d'après doit être la vérité. */
        const ecrire = async (nom, fn, o = {}) => {
          const s0 = await stats(page)
          await page.evaluate(fn)
          await frame(page, 2)
          if (o.attendreFondu) {
            await attendre(300)
            await frame(page, 3)
          }
          const rr = await lireDouble(page)
          const s1 = await stats(page)
          const reconstruit = s1.constructions > s0.constructions
          const attendu = o.refuse ? 'non posé, écran = vérité' : 'reconstruit, posé, contenu 0, horsRuban 0'
          const bon = o.refuse ? verite(rr) : reconstruit && identite(rr)
          j.cas(`V ${nom}`, attendu, { ...rr, reconstruit }, bon)
          await avancer(cdp, page, pts, 2)
        }
        const sc = 'window.__encre.stack.scenes[0]'
        // Le trait du DESSUS (le dernier de l'API : le ruban en cours n'est pas
        // encore un trait) — sa couleur se voit partout où il passe.
        const dessus = (k) => `window.__encre.strokes.filter((t) => !t.deleted).at(${-1 - k})`
        await ecrire('recoloration du trait du dessus (chunk)', new Function(`const s = ${dessus(0)}; ${sc}.chunks.recolor(s.id, '#00a0ff', 1)`))
        await ecrire('retrait d’un trait du champ', new Function(`const s = ${dessus(1)}; ${sc}.chunks.remove(s.id)`))
        // `layout` réécrit la visibilité des chunks à chaque frame, pas leur alpha :
        // seule l'EMPREINTE voit ce changement-ci.
        await ecrire('alpha d’un chunk écrit directement (empreinte seule)', new Function(`const l = ${sc}.chunks.layer; const m = l.children.filter((c) => c.visible).at(-1); m.alpha = 0.3`))
        await ecrire('caméra (zoom ×1,02 au centre)', () => window.__encre.camera.zoomAtDirect(640, 400, 1.02), { attendreFondu: true })
        await ecrire('couleur du papier', () => { window.__encre.app.renderer.background.color = 0xeee8d8 })
        await ecrire('visibilité du calque (masqué)', () => window.__encre.stack.setVisible(window.__encre.stack.activeId, false), { refuse: true })
        await ecrire('visibilité du calque (rendu)', () => window.__encre.stack.setVisible(window.__encre.stack.activeId, true))
        await ecrire('opacité du calque 0,6 (composite)', () => window.__encre.stack.setOpacity(window.__encre.stack.activeId, 0.6), { refuse: true })
        await ecrire('opacité du calque 1 (retour au direct)', () => window.__encre.stack.setOpacity(window.__encre.stack.activeId, 1))
        await ecrire('ajout d’un trait en fondu (montage)', new Function(`
          const E = window.__encre; const s = E.strokes.filter((t) => !t.deleted)[11]
          ${sc}.chunks.remove(s.id); ${sc}.chunks.add(s, E.stack.tessellate(s, 1), 1, true)`), { attendreFondu: true })
        // Redimensionnement : la vue change de taille, pointe posée.
        {
          const s0 = await stats(page)
          await page.setViewportSize({ width: 1180, height: 760 })
          await frame(page, 4)
          const rr = await lireDouble(page)
          const s1 = await stats(page)
          j.cas('V redimensionnement de la fenêtre', 'reconstruit, posé, contenu 0, horsRuban 0', { ...rr, reconstruit: s1.constructions > s0.constructions },
            s1.constructions > s0.constructions && identite(rr))
          await avancer(cdp, page, pts, 2)
        }
        // Contexte perdu puis restauré, pointe posée.
        {
          const s0 = await stats(page)
          await page.evaluate(async () => {
            const ext = window.__encre.gl.getExtension('WEBGL_lose_context')
            ext.loseContext()
            await new Promise((r) => setTimeout(r, 300))
            ext.restoreContext()
            await new Promise((r) => setTimeout(r, 600))
          })
          await frame(page, 6)
          await attendre(300)
          await frame(page, 3)
          const rr = await lireDouble(page)
          const s1 = await stats(page)
          const reconstruit = s1.constructions > s0.constructions
          j.cas('V perte puis restauration du contexte', 'posé ⇒ reconstruit et identité ; sinon vérité', { ...rr, reconstruit },
            rr.pose ? reconstruit && identite(rr) : verite(rr))
        }

        // CONTRE-PREUVES : le cache figé sur sa construction.
        await page.evaluate(() => window.__encre.cacheTrace.saboter(true))
        for (const [nom, fn] of [
          ['recoloration du trait du dessus', new Function(`const s = ${dessus(2)}; ${sc}.chunks.recolor(s.id, '#ff00a0', 1)`)],
          ['alpha d’un chunk', new Function(`const l = ${sc}.chunks.layer; const m = l.children.filter((c) => c.visible).at(-2); m.alpha = 0.2`)],
          ['caméra', () => window.__encre.camera.zoomAtDirect(640, 400, 1.05)],
        ]) {
          await page.evaluate(fn)
          await frame(page, 2)
          const rr = await lireDouble(page)
          j.cas(`V saboté : ${nom}`, 'posé, contenu 0, horsRuban 0', rr, identite(rr), { contrePreuve: true })
        }
        await page.evaluate(() => window.__encre.cacheTrace.saboter(false))
      }

      // (R) le relâché : la dernière frame de geste, la PREMIÈRE frame d'après
      // (pas de pose : le geste est fini), puis le saut, fondus passés.
      const derniere = await lireDouble(page)
      await page.evaluate(() => { window.__fin = window.__dernier })
      await relacher(cdp, pts.at(-1)[0], pts.at(-1)[1])
      const premiere = await lireDouble(page)
      j.cas(`R ${d.nom} : 1re frame après le lâcher — plus de pose, écran = vérité`, 'non posé, 0 px', premiere, verite(premiere))
      await frame(page, 3)
      await attendre(300)
      await frame(page, 3)
      const saut = await sautAuLacher(page)
      j.cas(`R ${d.nom} : saut au lâcher ajouté par le cache ⊆ écart du ruban de la dernière frame`, `≤ ${derniere.ruban} px`, saut,
        derniere.pose && saut.ajoute <= derniere.ruban)
      const s0 = await stats(page)
      const rr = await lireDouble(page)
      const s1 = await stats(page)
      j.cas(`R ${d.nom} : après le lâcher, plus de pose, écran = vérité`, 'non posé, 0 px', rr, verite(rr) && s1.poses === s0.poses)

      if (d.V && joue('V')) {
        // Pinceau TRANSLUCIDE : le ruban passe par son filtre d'opacité, au-dessus
        // du sprite au lieu du contenu.
        const op = await page.evaluate(() => { const e = document.querySelector('#curseur-opacite'); return { min: +e.min, max: +e.max } })
        await reglerOpacite(page, (op.min + op.max) / 2)
        let p2 = await poser(cdp, page)
        let r2 = await lireDouble(page)
        j.cas('I pinceau à mi-opacité — contenu au bit, écart confiné au ruban', 'posé, contenu 0, horsRuban 0', r2, identite(r2))
        await relacher(cdp, p2.at(-1)[0], p2.at(-1)[1])
        await frame(page, 3)
        await reglerOpacite(page, op.max)
        // Une VUE ÉTRANGÈRE dans le contenu (trait à épaisseur verrouillée : un
        // mesh individuel, pas un chunk) : la tranche 1 refuse le cache.
        await verrouEpaisseur(page, true)
        await geste(cdp, [[620, 560, 0.6], [680, 575, 0.6], [740, 560, 0.6], [800, 580, 0.6]], { type: 'pen' })
        await frame(page, 3)
        await verrouEpaisseur(page, false)
        await attendre(300)
        await frame(page, 3)
        const st0 = await stats(page)
        p2 = await poser(cdp, page)
        r2 = await lireDouble(page)
        const st1 = await stats(page)
        j.cas('V trait à épaisseur verrouillée dans la vue : cache refusé, écran = vérité', 'refusé, non posé, 0 px', { ...r2, refus: st1.refus - st0.refus },
          st1.refus > st0.refus && verite(r2))
        await relacher(cdp, p2.at(-1)[0], p2.at(-1)[1])
        await frame(page, 3)
      }
      j.cas(`R ${d.nom} : aucune exception de page`, 0, erreurs.length, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  // ───────────── (S) les RT à la taille de l'écran (garde B1) ─────────────
  if (joue('S')) {
    for (const sabote of [false, true]) {
      const { page, cdp, fermer } = await ouvrirScene(BASE, { n: 60, fois: 0, dpr: 1, w: 1000, h: 650 })
      try {
        if ((await stats(page)) === null) {
          j.nonJoue('S', 'build sans `__encre.cacheTrace` (arbre d’avant)')
          continue
        }
        await page.evaluate((v) => window.__encre.cacheTrace.saboterRedim(v), sabote)
        const op = (v) => page.evaluate((x) => window.__encre.stack.setOpacity(window.__encre.stack.activeId, x), v)
        // Composite une fois à 1000×650 : accumulateurs à cette taille.
        await op(0.6)
        await frame(page, 4)
        await op(1)
        await frame(page, 3)
        await page.setViewportSize({ width: 1280, height: 800 })
        await frame(page, 6)
        // Un tracé HORS de l'ancienne fenêtre (x > 1000, y > 650), en chemin direct.
        const s0 = await stats(page)
        const pts = []
        for (let k = 0; k < 20; k++) pts.push([1040 + k * 9, 690 + 30 * Math.sin(k / 4), 0.6])
        await geste(cdp, pts, { type: 'pen' })
        await frame(page, 3)
        await attendre(300)
        await frame(page, 3)
        const s1 = await stats(page)
        const encreHors = () => page.evaluate(() => {
          const E = window.__encre
          const gl = E.gl
          E.app.render()
          gl.bindFramebuffer(gl.FRAMEBUFFER, null)
          const W = gl.drawingBufferWidth
          const H = gl.drawingBufferHeight
          const px = new Uint8Array(W * H * 4)
          gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px)
          let n = 0
          for (let y = 0; y < H - 650; y++) {
            for (let x = 1000; x < W; x++) {
              const i = (y * W + x) * 4 // ligne 0 = BAS de l'écran
              if (247 - px[i] > 40) n++
            }
          }
          return n
        })
        const direct = await encreHors()
        await op(0.6)
        await frame(page, 4)
        const comp = await encreHors()
        const m = { construit: s1.constructions > s0.constructions, encreDirect: direct, encreComposite: comp }
        j.cas(`S composite → direct → agrandi → tracé → composite : l'encre hors de l'ancienne fenêtre${sabote ? ' (SABOTÉ)' : ''}`,
          'construit ; composite ≥ 50 % du direct (opacité 0,6)', m,
          m.construit && direct > 200 && comp >= direct * 0.5, sabote ? { contrePreuve: true } : {})
      } finally {
        await fermer()
      }
    }
  }

  // ───────────── (E) une exception dans la passe de rendu (garde B2) ─────────────
  if (joue('E')) {
    for (const sabote of [false, true]) {
      const { page, cdp, fermer } = await ouvrirScene(BASE, { n: 120, fois: 0, dpr: 1 })
      try {
        if ((await stats(page)) === null) {
          j.nonJoue('E', 'build sans `__encre.cacheTrace` (arbre d’avant)')
          continue
        }
        await page.evaluate((v) => window.__encre.cacheTrace.saboterFilet(v), sabote)
        const pts = await poser(cdp, page)
        const r = await page.evaluate(() => new Promise((res) => {
          const E = window.__encre
          const R = E.app.renderer
          const orig = R.render
          // La passe du STAGE de la prochaine frame lève APRÈS avoir dessiné :
          // la pose est faite, le retrait de LOW − 1 sera sauté.
          R.render = function (o) {
            const out = orig.call(this, o)
            if (o && o.container === E.app.stage) {
              R.render = orig
              setTimeout(() => {
                const st = E.stack
                const sc = st.scenes[0]
                res({
                  pose: st.cachePose,
                  spriteAccroche: st.cacheSprite?.parent != null,
                  contenuMasque: sc.root.children.filter((c) => !c.renderable).length,
                  filet: E.filet?.n ?? null,
                })
              }, 0)
              throw new Error('banc cache-scene : exception injectée dans la passe de rendu')
            }
            return out
          }
        }))
        const bon = !r.pose && !r.spriteAccroche && r.contenuMasque === 0
        j.cas(`E exception dans la passe pendant un tracé : à la minuterie suivante, la scène n'est plus posée${sabote ? ' (SABOTÉ)' : ''}`,
          'non posée, sprite détaché, 0 contenu masqué', r, bon, sabote ? { contrePreuve: true } : {})
        await page.evaluate(() => window.__encre.cacheTrace.saboterFilet(false))
        await relacher(cdp, pts.at(-1)[0], pts.at(-1)[1])
        await frame(page, 3)
      } finally {
        await fermer()
      }
    }
  }

  // ───────────── (M) mesures : construction et décision par frame ─────────────
  if (joue('M')) {
    const chrono = (page) => page.evaluate(() => {
      const E = window.__encre
      const st = E.stack
      const gl = E.gl
      // Enveloppé UNE fois par page ; les appels suivants remettent à zéro.
      if (window.__chrono) {
        window.__chrono = { constr: [], decision: [] }
        return
      }
      window.__chrono = { constr: [], decision: [] }
      const c0 = st.construireCache
      st.construireCache = function (sc) {
        gl.finish()
        const t = performance.now()
        c0.call(this, sc)
        gl.finish()
        window.__chrono.constr.push(+(performance.now() - t).toFixed(2))
      }
      const d0 = st.cacheTrace
      st.cacheTrace = function (cam, v) {
        const t = performance.now()
        d0.call(this, cam, v)
        if (v) window.__chrono.decision.push(performance.now() - t)
      }
    })
    const lireChrono = (page) => page.evaluate(() => {
      const c = window.__chrono
      const d = [...c.decision].sort((a, b) => a - b)
      // `performance.now` est grainé à 0,1 ms hors isolation : une médiane à 0
      // veut dire « sous le grain ».
      return { constructions: c.constr, decisionMed: d.length ? +d[Math.floor(d.length / 2)].toFixed(3) : null, decisionMax: d.length ? +d.at(-1).toFixed(3) : null, frames: d.length }
    })
    {
      const { page, cdp, fermer } = await ouvrirScene(BASE, { n: 250, fois: 0, dpr: 2, w: 1470, h: 956 })
      try {
        if ((await stats(page)) === null) {
          j.nonJoue('M', 'build sans `__encre.cacheTrace` (arbre d’avant)')
        } else {
          await chrono(page)
          for (const etape of ['1er tracé de la session', '2e tracé']) {
            const p = await poser(cdp, page)
            await relacher(cdp, p.at(-1)[0], p.at(-1)[1])
            await frame(page, 3)
            await attendre(300)
            j.note(`M Air 1470×956 dpr 2, étoile 250 : ${etape} → ${JSON.stringify(await lireChrono(page))}`)
            await chrono(page)
          }
          await page.setViewportSize({ width: 1400, height: 900 })
          await frame(page, 6)
          const p = await poser(cdp, page)
          await relacher(cdp, p.at(-1)[0], p.at(-1)[1])
          await frame(page, 3)
          j.note(`M après redimensionnement (1400×900) → ${JSON.stringify(await lireChrono(page))}`)
        }
      } finally {
        await fermer()
      }
    }
    {
      const o = await ouvrir({ base: BASE, query: '?seed=100000', w: 1280, h: 800 })
      try {
        await frame(o.page, 30)
        await attendre(1500)
        await frame(o.page, 10)
        await choisirOutil(o.page, 'pinceau')
        if ((await stats(o.page)) !== null) {
          await chrono(o.page)
          const s0 = await stats(o.page)
          const p = await poser(o.cdp, o.page, 40)
          await avancer(o.cdp, o.page, p, 20)
          await relacher(o.cdp, p.at(-1)[0], p.at(-1)[1])
          await frame(o.page, 3)
          const s1 = await stats(o.page)
          const mode = await o.page.evaluate(() => ({ composite: window.__encre.stack.isComposite, traits: window.__encre.strokes.length }))
          j.note(`M ?seed=100000 (${JSON.stringify(mode)}) : ${JSON.stringify(await lireChrono(o.page))} · constructions +${s1.constructions - s0.constructions}, poses +${s1.poses - s0.poses}, refus +${s1.refus - s0.refus}, attentes +${s1.attentes - s0.attentes}`)
        }
      } finally {
        await o.fermer()
      }
    }
  }

  // ───────────── (N) le repos, build contre témoin ─────────────
  if (TEMOIN !== null && joue('N')) {
    for (const composite of [false, true]) {
      const lires = []
      for (const url of [TEMOIN, BASE]) {
        const { page, cdp, fermer } = await ouvrirScene(url, { n: 120, fois: 0, dpr: 1 })
        try {
          // Un tracé (la passe de cache rend le calque, qui devient groupe de
          // rendu pour de bon), relâché, puis annulé : la scène est revenue.
          const p = await poser(cdp, page)
          await relacher(cdp, p.at(-1)[0], p.at(-1)[1])
          await frame(page, 3)
          await page.keyboard.press('Meta+z')
          await frame(page, 3)
          await attendre(400)
          await frame(page, 3)
          if (composite) {
            await page.evaluate(() => window.__encre.stack.setOpacity(window.__encre.stack.activeId, 0.8))
            await frame(page, 4)
          }
          lires.push(await page.evaluate(() => {
            const E = window.__encre
            const vivants = E.strokes.filter((t) => !t.deleted).length
            const gl = E.gl
            E.app.render()
            gl.bindFramebuffer(gl.FRAMEBUFFER, null)
            const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
            gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px)
            let h = 0
            let encre = 0
            for (let i = 0; i < px.length; i += 4) {
              h = (Math.imul(h ^ (px[i] | (px[i + 1] << 8) | (px[i + 2] << 16)), 16777619) >>> 0)
              if (px[i] < 200) encre++
            }
            return { h, encre, vivants }
          }))
        } finally {
          await fermer()
        }
      }
      j.cas(`N repos ${composite ? 'composite' : 'direct'}, après un tracé annulé : build = témoin`, lires[0], lires[1],
        lires[0].h === lires[1].h && lires[0].vivants === 120 && lires[1].vivants === 120 && lires[0].encre > 1000 && lires[0].encre < 900000)
    }
  }
})
