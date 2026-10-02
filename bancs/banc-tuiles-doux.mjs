/**
 * BANC DES TUILES DE CALQUE (moteur de brosses, tranche D3′a) — les critères du
 * § 6 ter de `docs/moteur-brosses/spec.md`, déclinés pour D3′a
 * (`docs/moteur-brosses/d3-decoupe.md`). Chrome 154 HEADLESS rend par le VRAI
 * GPU (ANGLE Metal) : le temps se mesure par RENDU PUIS RELECTURE D'UN PIXEL
 * (`gl.finish()` ne bloque pas, le timer query ment — rapport du spike D0′).
 *
 *  (R) REMPLISSAGE : 50 grands traits doux (dpr 2, 2 880 × 1 800) — p95 d'une
 *      frame < 8 ms au repos ET au pan, tuiles cuites ; le sas (tuiles coupées,
 *      le rendu de D1) reste au-delà : c'est le rouge que la tranche fait tomber.
 *  (K) CONVERGENCE (n°33) : au repos convergé, 200 frames sans une cuisson, un
 *      abandon ou une invalidation ; un trait doux de plus → quelques cuissons,
 *      puis plus rien.
 *  (K′) LE PLAFOND (garde de D3′a, n°33 ; `BANC_SEUL=K2`) : un calque à ×1,6 (la
 *      vue tient sous 64 tuiles, vue + anneau non) puis deux calques à ×1,4 et
 *      ×1,01 (la vue seule dépasse) — convergence, puis 300 frames de repos sans
 *      une cuisson, jamais plus de 64 textures ; à ×1,6 la vue entière en tuiles,
 *      de même après un trait doux de plus et un pan ; saturé, le sas au même coût.
 *  (B) BASCULE mesh → tuile au palier (×1, dpr 2) : écart moyen ≤ 1/255 sur toute
 *      la vue, et la PLANCHE-CONTACT d'un relâché (chaque frame jusqu'à
 *      l'absorption) ne s'écarte jamais de l'image finale — ni trou, ni flash.
 *  (U) ANNULER → BLANC → RÉTABLIR (n°41) : blanc = la page vide au pixel, rétabli
 *      = l'image d'avant au pixel.
 *  (P) 24 PAIRES d'`order` consécutifs (doux / surligneur / stylo) qui se
 *      croisent : au croisement, tuiles = sas à 2/255 ; le croisement d'une paire
 *      JUMELLE à l'ordre inversé en diffère (le cas voit l'ordre).
 *  (C) COUTURE d'un ruban SOUS LE MASQUE, chiffrée à ×1, ×1,4 et ×6 — c'est le
 *      prix nommé du § 6 ter, un gate de Reda : mesurée, pas jugée.
 *  (S) SÉLECTION : les tuiles se cachent, le sas reprend l'image par le chemin
 *      direct (un calque) ; désélection : les tuiles reviennent.
 *  (E) EXPORT : rendu par le sas (une tuile ne vaut que pour l'écran) ; l'écran
 *      retrouve ses tuiles après.
 *  (Q) CANEVAS TOURNÉ (30°) : tuiles montrées, doux absorbés, écart chiffré.
 *  (L) `?legacy=1` : le gestionnaire reste inerte.
 *  (N) DOCUMENT REMPLACÉ (Galerie, « nouveau ») après des tuiles montrées : les
 *      champs partent, le composite exigé est rendu (le suivant, sans doux, au bit).
 *  (T) TÉMOIN SANS TRAIT DOUX : `?seed=3000` identique au pixel et au même coût
 *      que HEAD (`ENCRE_URL_TEMOIN`), et le gestionnaire n'y touche à rien.
 *
 * COMPOSITE ÉGAL pour (P), (C), (Q) : un 2e calque vide. Le chemin DIRECT de
 * HEAD a deux écarts PRÉEXISTANTS que ce banc ne doit pas imputer aux tuiles —
 * aux bords d'un opaque récent posé sur un doux (144 px > 32/255 en ajoutant un
 * calque, mesuré sur HEAD), et l'encre opaque plus ancienne qu'un doux PERDUE
 * (le mesh doux finit la frame à `depthMask` faux, leçon n°173 ; corrigé depuis
 * par `c717d75`, leçon n°196 — le composite égal reste pour le premier écart).
 *
 * CONTRE-PREUVES : le sas doit être rouge ; une image à un trait près doit
 * différer ; la paire jumelle doit différer ; un rétabli comparé à l'avant-
 * dernier état doit différer.
 *
 *     ENCRE_URL=http://localhost:5510/ ENCRE_URL_TEMOIN=http://localhost:5511/ npm run banc:tuiles-doux
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const SEUL = process.env.BANC_SEUL?.split(',') ?? null
const joue = (k) => SEUL === null || SEUL.includes(k)
const W = 1440
const H = 900
const SERIES = Number(process.env.ENCRE_SERIES ?? 3)
const N = Number(process.env.ENCRE_FRAMES ?? 120)

/** Les outils de mesure, DANS la page : une capture plein cadre pèse 20 Mo, on ne
 * la fait jamais voyager. Coordonnées des rectangles en px CSS (haut-gauche). */
async function installer(page) {
  await page.evaluate(() => {
    const E = window.__encre
    const d3 = (window.__d3 = { caps: new Map() })
    d3.tick = (n = 1) => {
      for (let i = 0; i < n; i++) E.app.ticker.update(performance.now())
    }
    d3.cap = (nom) => {
      E.app.ticker.update(performance.now())
      const gl = E.gl
      const w = gl.drawingBufferWidth
      const h = gl.drawingBufferHeight
      const px = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
      d3.caps.set(nom, { px, w, h })
      return { w, h }
    }
    /** Écart de deux captures sur un rectangle CSS (tout le cadre par défaut). */
    d3.cmp = (a, b, r = null) => {
      const A = d3.caps.get(a)
      const B = d3.caps.get(b)
      const k = A.w / window.innerWidth
      const x0 = r === null ? 0 : Math.max(0, Math.floor(r.x0 * k))
      const x1 = r === null ? A.w : Math.min(A.w, Math.ceil(r.x1 * k))
      const y0 = r === null ? 0 : Math.max(0, Math.floor(r.y0 * k))
      const y1 = r === null ? A.h : Math.min(A.h, Math.ceil(r.y1 * k))
      let somme = 0
      let max = 0
      let n2 = 0
      let n32 = 0
      let n = 0
      for (let y = y0; y < y1; y++) {
        const gy = A.h - 1 - y
        for (let x = x0; x < x1; x++) {
          const p = (gy * A.w + x) * 4
          let m = 0
          for (let c = 0; c < 3; c++) {
            const d = Math.abs(A.px[p + c] - B.px[p + c])
            somme += d
            if (d > m) m = d
          }
          if (m > max) max = m
          if (m > 2) n2++
          if (m > 32) n32++
          n++
        }
      }
      return { moyenne: +(somme / (3 * n)).toFixed(4), max, n2, n32, n }
    }
    /** Pixel (rgb) d'une capture, en px CSS. */
    d3.px = (nom, x, y) => {
      const A = d3.caps.get(nom)
      const k = A.w / window.innerWidth
      const gx = Math.round(x * k)
      const gy = A.h - 1 - Math.round(y * k)
      const p = (gy * A.w + gx) * 4
      return [A.px[p], A.px[p + 1], A.px[p + 2]]
    }
    /** Empreinte FNV-1a d'une capture (comparaison entre deux pages). */
    d3.empreinte = (nom) => {
      const A = d3.caps.get(nom)
      let h = 0x811c9dc5
      for (let i = 0; i < A.px.length; i++) {
        h ^= A.px[i]
        h = Math.imul(h, 0x01000193)
      }
      return (h >>> 0).toString(16)
    }
    /** Pompe des frames jusqu'à la convergence des tuiles (aucun travail, aucun
     * balayage dû) ; rend le nombre de frames et l'état. Le repos d'invalidation
     * (`REPOS_MS`, 250 ms) court sur l'horloge RÉELLE (leçons n°41/46) : sur une
     * scène légère, 200 frames pompées tiennent en 3 ms — la boucle ATTEND donc
     * de vraies millisecondes tant que le repos n'est pas écoulé. */
    d3.converger = async (max = 3000) => {
      let e = null
      const t0 = performance.now()
      for (let i = 0; i < max; i++) {
        E.app.ticker.update(performance.now())
        e = E.tuilesCalque()
        // Portes fermées (aucun trait doux, sélection…) : rien à cuire, c'est convergé.
        if (i > 3 && (!e.ouvert || (e.travail === null && !e.aBalayer))) return { frames: i, ms: Math.round(performance.now() - t0), e }
        if (e.travail === null && e.reposMs < 260) await new Promise((r) => setTimeout(r, 20))
        if (performance.now() - t0 > 20000) break
      }
      return { frames: max, ms: Math.round(performance.now() - t0), e }
    }
    d3.chrono = (n, pan) => {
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
        E.app.ticker.update(performance.now())
      }
      const s = t.slice(10).sort((a, b) => a - b)
      const q = (p) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2)
      return { p50: q(0.5), p95: q(0.95), max: +s[s.length - 1].toFixed(2) }
    }
    /** Épingle la caméra (leçon n°57). */
    d3.epingler = () => {
      const c = E.camera
      c.tx = c.x
      c.ty = c.y
      c.tzoom = c.zoom
      c.dirty = true
    }
  })
}

const chronoSeries = async (page, pan) => {
  const r = []
  for (let s = 0; s < SERIES; s++) r.push(await page.evaluate(({ n, pan }) => window.__d3.chrono(n, pan), { n: N, pan }))
  return r
}
const p95min = (r) => Math.min(...r.map((x) => x.p95))
const etat = (page) => page.evaluate(() => window.__encre.tuilesCalque())
const converger = (page) => page.evaluate(() => window.__d3.converger())
const cap = (page, nom) => page.evaluate((n) => window.__d3.cap(n), nom)
const cmp = (page, a, b, r = null) => page.evaluate(({ a, b, r }) => window.__d3.cmp(a, b, r), { a, b, r })
const tuiles = (page, on) => page.evaluate((v) => window.__encre.tuilesCalque(v), on)

/** La scène du remplissage (le banc de charge de D1) : 50 traits de ~10 % d'écran. */
async function remplissage(page, cdp, graineDepart = 5) {
  await choisirOutil(page, 'aerographe')
  await page.evaluate(() => window.__encre.tools.setFacet('size', 120))
  let graine = graineDepart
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
  await frame(page, 3)
}

/** Une pastille de la palette (cf. `banc-couverture-geste.mjs`). */
async function choisirPastille(page, index) {
  const ouverte = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
  for (let i = 0; i < 3 && !(await ouverte()); i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(150)
  }
  const info = await page.evaluate((k) => {
    let bs = [...document.querySelectorAll('#palette .pastilles button')]
    if (bs.length === 0) bs = [...document.querySelectorAll('.pastilles button')]
    const b = bs[k]
    if (!b) return null
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, index)
  if (info === null) throw new Error(`pastille ${index} absente`)
  await page.mouse.click(info.x, info.y)
  await page.waitForTimeout(100)
  for (let i = 0; i < 3 && (await ouverte()); i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(150)
  }
}

/** La pastille la plus CLAIRE de la palette : un trait neuf posé sur la scène
 * (sombre) du remplissage doit se VOIR — sinon la planche-contact et sa
 * contre-preuve comparent deux images pareilles par construction. */
async function choisirPastilleClaire(page) {
  const ouverte = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
  for (let i = 0; i < 3 && !(await ouverte()); i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(150)
  }
  const k = await page.evaluate(() => {
    let bs = [...document.querySelectorAll('#palette .pastilles button')]
    if (bs.length === 0) bs = [...document.querySelectorAll('.pastilles button')]
    let best = -1
    let lum = -1
    bs.forEach((b, i) => {
      const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(b).backgroundColor)
      if (!m) return
      const l = 0.2126 * +m[1] + 0.7152 * +m[2] + 0.0722 * +m[3]
      if (l > lum && l < 250) {
        lum = l
        best = i
      }
    })
    return best
  })
  for (let i = 0; i < 3 && (await ouverte()); i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(150)
  }
  if (k < 0) throw new Error('aucune pastille lisible')
  await choisirPastille(page, k)
  return k
}

const charge = async () => {
  const { execFileSync } = await import('node:child_process')
  return execFileSync('uptime').toString().trim().replace(/.*load averages?: /, 'charge ')
}

await jouer('BANC DES TUILES DE CALQUE (D3′a)', async (j) => {
  /* ───────────── (R) (K) (B) (U) (S) (E) — la scène du remplissage ───────────── */
  if (joue('R') || joue('B') || joue('U') || joue('K') || joue('S') || joue('E')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H, dpr: 2 })
    try {
      await installer(page)
      j.note(`${await charge()} · GPU ${await page.evaluate(() => { const gl = window.__encre.gl; const x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?' })}`)
      await page.evaluate(() => window.__d3.tick(3))
      await cap(page, 'blanc0')
      // Le coût FIXE de l'instrument (rendu + relecture d'un pixel, page vide,
      // chemin direct) : la part de chaque p95 qui n'est pas la scène.
      const vide = await chronoSeries(page, false)
      j.note(`page VIDE (coût fixe de l'instrument) : ${JSON.stringify(vide)}`)
      await remplissage(page, cdp)
      await page.evaluate(() => window.__d3.epingler())

      /* (R) le sas d'abord (tuiles coupées), puis les tuiles convergées */
      await tuiles(page, false)
      await page.evaluate(() => window.__d3.tick(5))
      const sas = { repos: await chronoSeries(page, false), pan: await chronoSeries(page, true), composite: (await etat(page)).composite }
      await tuiles(page, true)
      const conv = await converger(page)
      j.note(`convergence : ${conv.frames} frames · ${JSON.stringify(conv.e)}`)
      const til = { repos: await chronoSeries(page, false), pan: await chronoSeries(page, true) }
      const e1 = await etat(page)
      if (joue('R')) {
        j.note(`${await charge()}`)
        j.cas('(R) tuiles cuites : les 50 traits doux sont absorbés', 'absorbés 50, non absorbés 0, tuiles montrées > 0, composite',
          { absorbes: e1.absorbes, nonAbsorbes: e1.nonAbsorbes, montrees: e1.montrees, composite: e1.composite }, e1.absorbes === 50 && e1.nonAbsorbes === 0 && e1.montrees > 0 && e1.composite === true)
        j.cas('(R) remplissage au REPOS, tuiles : p95 d’une frame', '< 8 ms sur la série la plus calme', til.repos, p95min(til.repos) < 8)
        j.cas('(R) remplissage au PAN, tuiles : p95 d’une frame', '< 8 ms sur la série la plus calme', til.pan, p95min(til.pan) < 8)
        j.cas('(R) contre-preuve : le SAS (tuiles coupées, rendu de D1) tiendrait aussi les 8 ms', 'doit tomber : p95 sas < 8 ms',
          sas, Math.min(p95min(sas.repos), p95min(sas.pan)) < 8, { contrePreuve: true })
        j.cas('(R) le sas se rend par le chemin d’avant (direct, un calque) quand aucune tuile n’est montrée', 'composite faux', sas.composite, sas.composite === false)
      }

      /* (K) convergence : rien ne repart au repos */
      if (joue('K')) {
        const avant = await etat(page)
        await page.evaluate(() => window.__d3.tick(200))
        const apres = await etat(page)
        const d = (k) => apres[k] - avant[k]
        j.cas('(K) repos convergé : 200 frames sans cuisson, abandon ni invalidation', '0 · 0 · 0, aucun travail',
          { cuissons: d('cuissons'), abandons: d('abandons'), invalidations: d('invalidations'), travail: apres.travail, anomalies: apres.anomalies },
          d('cuissons') === 0 && d('abandons') === 0 && d('invalidations') === 0 && apres.travail === null && apres.anomalies === 0)
      }

      /* (B) bascule mesh → tuile, au palier ×1 (dpr 2 : L = 1, un texel = un pixel) */
      if (joue('B')) {
        await cap(page, 'tuiles')
        await tuiles(page, false)
        await page.evaluate(() => window.__d3.tick(3))
        await cap(page, 'sas')
        await tuiles(page, true)
        await page.evaluate(() => window.__d3.tick(3))
        const c = await cmp(page, 'tuiles', 'sas')
        j.cas('(B) bascule au palier : écart MOYEN tuile / sas sur toute la vue', '≤ 1/255 (et le pire nommé)', c, c.moyenne <= 1)
        // Le relâché d'un trait doux de plus, CLAIR sur la scène sombre : chaque
        // frame jusqu'à l'absorption, contre l'image finale (ni trou ni flash), et
        // contre le sas de l'état final.
        const k = await choisirPastilleClaire(page)
        j.note(`trait neuf à la pastille ${k}`)
        await geste(cdp, segment(200, 300, 1240, 620, 40, 0.7), { type: 'pen' })
        const planche = await page.evaluate(() => {
          const d3 = window.__d3
          const E = window.__encre
          const frames = []
          for (let i = 0; i < 400; i++) {
            d3.cap(`f${i}`)
            const e = E.tuilesCalque()
            frames.push({ i, montrees: e.montrees, nonAbsorbes: e.nonAbsorbes, travail: e.travail !== null })
            if (i > 3 && e.travail === null && !e.aBalayer) break
          }
          return frames
        })
        await cap(page, 'final')
        let pire = { moyenne: 0, max: 0, n32: 0 }
        let pireI = -1
        for (const f of planche) {
          const c2 = await cmp(page, `f${f.i}`, 'final')
          if (c2.moyenne > pire.moyenne || c2.n32 > pire.n32) {
            pire = c2
            pireI = f.i
          }
        }
        await page.evaluate((n) => { for (let i = 0; i < n; i++) window.__d3.caps.delete(`f${i}`) }, planche.length)
        j.note(`planche-contact : ${planche.length} frames (de « mesh » à « absorbé » : ${planche[0]?.nonAbsorbes} → ${planche[planche.length - 1]?.nonAbsorbes})`)
        j.cas('(B) planche-contact du relâché : aucune frame ne s’écarte de l’image finale', 'pire frame : moyenne ≤ 1/255, aucun pixel > 32/255',
          { pire, frame: pireI, frames: planche.length }, pire.moyenne <= 1 && pire.n32 === 0)
        await tuiles(page, false)
        await page.evaluate(() => window.__d3.tick(3))
        await cap(page, 'sasFinal')
        await tuiles(page, true)
        await page.evaluate(() => window.__d3.converger())
        const c3 = await cmp(page, 'final', 'sasFinal')
        j.cas('(B) après absorption du trait neuf : tuile / sas', '≤ 1/255 de moyenne', c3, c3.moyenne <= 1)
        // Contre-preuve d'instrument : la même comparaison contre l'image d'AVANT
        // le trait neuf doit voir l'écart.
        const c4 = await cmp(page, 'final', 'tuiles')
        j.cas('(B) contre-preuve : l’image à un trait près serait « identique »', 'doit tomber : moyenne ≤ 1/255 et aucun pixel > 32',
          c4, c4.moyenne <= 1 && c4.n32 === 0, { contrePreuve: true })
      }

      /* (U) annuler → blanc → rétablir (n°41) */
      if (joue('U')) {
        await page.evaluate(() => window.__d3.converger())
        await cap(page, 'A')
        const n = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        await page.evaluate(() => window.__encre.history.undo())
        await page.evaluate(() => window.__d3.converger())
        await cap(page, 'Amoins1')
        j.note(`(U) ${n} traits : premier ⌘Z fait, la suite`)
        for (let i = 1; i < n; i++) await page.evaluate(() => window.__encre.history.undo())
        j.note(`(U) tout annulé : ${JSON.stringify(await page.evaluate(() => window.__d3.converger()))}`)
        await page.waitForTimeout(300)
        await cap(page, 'vide')
        const cv = await cmp(page, 'vide', 'blanc0')
        const eV = await etat(page)
        j.cas('(U) tout annulé : la page vide au pixel, et le chemin direct rendu', 'max 0, composite faux', { ...cv, traits: n, composite: eV.composite }, cv.max === 0 && eV.composite === false)
        for (let i = 0; i < n; i++) await page.evaluate(() => window.__encre.history.redo())
        await page.evaluate(() => window.__d3.tick(3))
        await page.waitForTimeout(400) // fondus de naissance : millisecondes RÉELLES (n°41)
        j.note(`(U) tout rétabli : ${JSON.stringify(await page.evaluate(() => window.__d3.converger()))}`)
        await cap(page, 'B')
        const cb = await cmp(page, 'B', 'A')
        const eB = await etat(page)
        j.cas('(U) tout rétabli : l’image d’avant au pixel', 'max 0, tuiles montrées, tout absorbé', { ...cb, montrees: eB.montrees, nonAbsorbes: eB.nonAbsorbes }, cb.max === 0 && eB.montrees > 0 && eB.nonAbsorbes === 0)
        const cc = await cmp(page, 'B', 'Amoins1')
        j.cas('(U) contre-preuve : le rétabli contre l’avant-dernier état', 'doit tomber : max 0', cc, cc.max === 0, { contrePreuve: true })
      }

      /* (S) sélection : le sas reprend, par le chemin direct ; puis les tuiles reviennent */
      if (joue('S')) {
        await page.evaluate(() => window.__d3.converger())
        await cap(page, 'avantSel')
        await page.keyboard.press('Meta+a')
        await page.evaluate(() => window.__d3.tick(3))
        const eS = await etat(page)
        j.cas('(S) une sélection masque les tuiles : sas, chemin direct', 'montrées 0, absorbés 0, composite faux',
          { montrees: eS.montrees, absorbes: eS.absorbes, composite: eS.composite }, eS.montrees === 0 && eS.absorbes === 0 && eS.composite === false)
        await page.keyboard.press('Escape')
        await page.evaluate(() => window.__d3.tick(3))
        const conv2 = await converger(page)
        await cap(page, 'apresSel')
        const cs = await cmp(page, 'apresSel', 'avantSel')
        j.cas('(S) désélection : les tuiles reviennent, l’image d’avant', 'montrées > 0, tout absorbé, max ≤ 1', { ...cs, montrees: conv2.e.montrees, nonAbsorbes: conv2.e.nonAbsorbes },
          conv2.e.montrees > 0 && conv2.e.nonAbsorbes === 0 && cs.max <= 1)
      }

      /* (E) export : par le sas ; l'écran retrouve ses tuiles */
      if (joue('E')) {
        await page.evaluate(() => window.__d3.converger())
        await cap(page, 'ecranE')
        j.note('(E) export…')
        j.note(`(E) export : ${JSON.stringify(await page.evaluate(async () => { const r = await window.__encre.exporter({ cadre: 'vue', taille: 1 }); return r && typeof r === 'object' ? Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v !== 'object')) : r }))}`)
        // `exportPixel` lit l'IMAGE exportée (px d'appareil à dpr 2) ; la grille est en px CSS.
        const k = await page.evaluate(() => window.__encre.exportTaille().w / innerWidth)
        let pire = 0
        let pireDecale = 0
        let n = 0
        for (let y = 120; y <= 780; y += 37) {
          for (let x = 140; x <= 1300; x += 53) {
            const e = await page.evaluate(({ x, y }) => window.__encre.exportPixel(x, y), { x: x * k, y: y * k })
            if (e === null) continue
            const s = await page.evaluate(({ x, y }) => window.__d3.px('ecranE', x, y), { x, y })
            const s2 = await page.evaluate(({ x, y }) => window.__d3.px('ecranE', x, y), { x: x + 23, y: y + 17 })
            n++
            pire = Math.max(pire, ...[0, 1, 2].map((c) => Math.abs(e[c] - s[c])))
            pireDecale = Math.max(pireDecale, ...[0, 1, 2].map((c) => Math.abs(e[c] - s2[c])))
          }
        }
        const eE = await page.evaluate(() => { window.__d3.tick(3); return window.__encre.tuilesCalque() })
        j.cas('(E) export pendant que les tuiles sont montrées : pixel exporté = pixel de l’écran', '≤ 3/255 sur la grille, tuiles revenues après',
          { pire, n, k, montrees: eE.montrees, suspendu: eE.suspendu }, n > 100 && pire <= 3 && eE.montrees > 0 && eE.suspendu === false)
        j.cas('(E) contre-preuve : l’export comparé à l’écran DÉCALÉ de (23, 17) px', 'doit tomber : ≤ 3/255', { pireDecale, n }, pireDecale <= 3, { contrePreuve: true })
      }
      j.cas('aucune erreur de page (scène du remplissage)', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────────── (K′) le PLAFOND de tuiles (garde de D3′a, n°33) ───────────── */
  // BLOQUANT de la garde : dès que vue + anneau demandaient plus de `MAX_TUILES`
  // (64), la tuile d'anneau cuite partait à l'éviction de la même frame, était
  // redemandée, recuite… (×1,4 : 430 cuissons en 431 frames ; ×1,01 : ~55/s sans
  // fin, 72 textures). Deux régimes, niveau 2 (tuiles de 128 unités) :
  //  - UN calque à ×1,6 : la VUE tient sous le plafond, vue + anneau non — les
  //    tuiles de la vue naissent toutes (doux absorbés), l'anneau prend ce qui
  //    reste, puis plus rien ; de même après un trait doux de plus et un pan ;
  //  - DEUX calques à ×1,4 et ×1,01 : la vue seule dépasse le plafond — aucune
  //    tuile (le sas, la frame de HEAD), aucune cuisson, au même coût que le sas.
  // Les PRÉMISSES se mesurent hors du gestionnaire : les cases (calque, tuile)
  // que touchent les bbox des traits doux, dans la vue et dans la vue + anneau.
  if (joue('K2')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H, dpr: 2 })
    try {
      await installer(page)
      await remplissage(page, cdp)
      const premier = await page.evaluate(() => window.__encre.stack.activeId)
      /** Demande géométrique (oracle hors gestionnaire) au niveau `⌈log₂(zoom·dpr)⌉`. */
      const demande = () => page.evaluate(() => {
        const E = window.__encre
        const c = E.camera
        const L = Math.ceil(Math.log2(c.zoom * E.app.renderer.resolution) - 1e-6)
        const w = 512 / 2 ** L
        const [vx0, vy0, vx1, vy1] = c.viewWorldBounds(2 / c.zoom)
        const compter = (m) => {
          const gx0 = Math.floor(vx0 / w) - m
          const gy0 = Math.floor(vy0 / w) - m
          const gx1 = Math.floor(vx1 / w) + m
          const gy1 = Math.floor(vy1 / w) + m
          const cases = new Set()
          for (const s of E.strokes) {
            if (s.deleted || s.forme !== undefined || s.brush.couverture === undefined) continue
            for (let ty = Math.max(gy0, Math.floor(s.wy0 / w)); ty <= Math.min(gy1, Math.floor(s.wy1 / w)); ty++) {
              for (let tx = Math.max(gx0, Math.floor(s.wx0 / w)); tx <= Math.min(gx1, Math.floor(s.wx1 / w)); tx++) cases.add(`${s.layerId}:${tx}:${ty}`)
            }
          }
          return cases.size
        }
        return { niveau: L, vue: compter(0), vueAnneau: compter(1) }
      })
      /** `n` frames de repos, l'état relevé à CHAQUE frame : cuissons et abandons
       * de la fenêtre, et le PIRE nombre de textures. */
      const repos = (n) => page.evaluate((n) => {
        const E = window.__encre
        const a = E.tuilesCalque()
        let texMax = a.textures
        for (let i = 0; i < n; i++) {
          E.app.ticker.update(performance.now())
          const e = E.tuilesCalque()
          if (e.textures > texMax) texMax = e.textures
        }
        const b = E.tuilesCalque()
        return {
          cuissons: b.cuissons - a.cuissons, abandons: b.abandons - a.abandons, texMax, textures: b.textures, travail: b.travail,
          montrees: b.montrees, absorbes: b.absorbes, nonAbsorbes: b.nonAbsorbes, saturee: b.saturee, sansPlace: b.sansPlace, evictions: b.evictions,
        }
      }, n)
      const viser = (z, dx = 0) => page.evaluate(({ z, dx }) => {
        const E = window.__encre
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
        for (const s of E.strokes) {
          if (s.deleted) continue
          x0 = Math.min(x0, s.wx0); y0 = Math.min(y0, s.wy0); x1 = Math.max(x1, s.wx1); y1 = Math.max(y1, s.wy1)
        }
        const c = E.camera
        c.x = c.tx = (x0 + x1) / 2 + dx
        c.y = c.ty = (y0 + y1) / 2
        c.zoom = c.tzoom = z
        c.dirty = true
        window.__d3.tick(3)
      }, { z, dx })
      const resume = (e) => ({ travail: e.travail, aBalayer: e.aBalayer, cuissons: e.cuissons, textures: e.textures, montrees: e.montrees, saturee: e.saturee, demandeVue: e.demandeVue, sansPlace: e.sansPlace, evictions: e.evictions })

      /* — UN calque à ×1,6 : la vue tient, vue + anneau non — */
      await viser(1.6)
      const d16 = await demande()
      j.cas('(K′) un calque à ×1,6 : la vue tient sous le plafond, vue + anneau non (prémisse)', 'vue ≤ 64 < vue + anneau', d16, d16.vue <= 64 && d16.vueAnneau > 64)
      const c16 = await converger(page)
      const r16 = await repos(300)
      j.note(`(K′) ×1,6 : convergence ${c16.frames} frames / ${c16.ms} ms · ${JSON.stringify(resume(c16.e))}`)
      j.cas('(K′) un calque à ×1,6 : converge, puis 300 frames de repos sans une cuisson', 'convergé · 0 cuisson · 0 abandon',
        { convergeEn: c16.frames, ...r16 }, c16.e.travail === null && c16.e.aBalayer === false && r16.cuissons === 0 && r16.abandons === 0 && r16.travail === null)
      j.cas('(K′) un calque à ×1,6 : textures ≤ plafond à chaque frame, la vue entière en tuiles', '≤ 64, tuiles montrées, les 50 doux absorbés',
        r16, r16.texMax <= 64 && r16.montrees > 0 && r16.absorbes === 50 && r16.nonAbsorbes === 0)
      // APRÈS CONVERGENCE + 1 TRAIT (n°33) : quelques cuissons, puis plus rien.
      const avantTrait = await etat(page)
      const nAvant = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      await geste(cdp, segment(300, 250, 1150, 700, 40, 0.7), { type: 'pen' })
      await page.evaluate(() => window.__d3.epingler())
      const nApres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      j.cas('(K′) le trait doux de plus est posé (prémisse)', '+1 trait', { avant: nAvant, apres: nApres }, nApres === nAvant + 1)
      const c1 = await converger(page)
      const r1 = await repos(300)
      j.note(`(K′) +1 trait doux à ×1,6 : convergence ${c1.frames} frames · cuissons ${c1.e.cuissons - avantTrait.cuissons} · ${JSON.stringify(resume(c1.e))}`)
      j.cas('(K′) +1 trait doux : reconverge, puis 300 frames sans une cuisson', 'convergé · 0 cuisson · textures ≤ 64 · tout absorbé',
        { convergeEn: c1.frames, ...r1 }, c1.e.travail === null && c1.e.aBalayer === false && r1.cuissons === 0 && r1.texMax <= 64 && r1.nonAbsorbes === 0)
      // Contre-preuve d'instrument : la reconvergence d'un trait neuf CUIT — un
      // compteur immobile rendrait les « 0 cuisson » de ce banc vides de sens.
      j.cas('(K′) contre-preuve : la reconvergence du trait neuf n’aurait cuit aucune tuile', 'doit tomber : 0 cuisson pendant la reconvergence',
        { cuissons: c1.e.cuissons - avantTrait.cuissons }, c1.e.cuissons - avantTrait.cuissons === 0, { contrePreuve: true })
      // PAN de trois tuiles : la grille change, les tuiles sorties de la vue cèdent
      // leur place aux nouvelles — puis plus rien.
      const avantPan = await etat(page)
      await viser(1.6, 3 * 128)
      const c2 = await converger(page)
      const r2 = await repos(300)
      j.note(`(K′) pan de 3 tuiles à ×1,6 : convergence ${c2.frames} frames · cuissons ${c2.e.cuissons - avantPan.cuissons} · évictions ${c2.e.evictions - avantPan.evictions} · ${JSON.stringify(resume(c2.e))}`)
      j.cas('(K′) pan de trois tuiles : reconverge, puis 300 frames sans une cuisson', 'convergé · 0 cuisson · textures ≤ 64 · tuiles montrées',
        { convergeEn: c2.frames, ...r2 }, c2.e.travail === null && c2.e.aBalayer === false && r2.cuissons === 0 && r2.texMax <= 64 && r2.montrees > 0)

      /* — DEUX calques à ×1,4 et ×1,01 : la vue seule dépasse le plafond — */
      await page.evaluate(() => window.__encre.stack.addLayer()) // le nouveau calque devient l'actif
      // Graine 43 : aucun départ de geste sur une barre d'outils (la graine 11 en
      // posait un sur « Actions », dont le panneau mangeait la suite des gestes).
      await viser(1)
      await remplissage(page, cdp, 43)
      await page.evaluate((id) => window.__encre.stack.setActive(id), premier)
      const parCalque = await page.evaluate(() => { const n = {}; for (const s of window.__encre.strokes) if (!s.deleted) n[s.layerId] = (n[s.layerId] ?? 0) + 1; return Object.values(n) })
      j.cas('(K′) scène : deux calques de traits doux (prémisse)', '[51, 50]', parCalque, parCalque.length === 2 && parCalque[0] === 51 && parCalque[1] === 50)
      for (const z of [1.4, 1.01]) {
        await viser(z)
        const dem = await demande()
        j.cas(`(K′) ×${z}, deux calques : la vue seule dépasse le plafond (prémisse)`, 'vue > 64 cases (calque, tuile)', dem, dem.vue > 64)
        const conv = await converger(page)
        // 120 frames et non 300 : une frame de cette scène au sas coûte 40 à 120 ms
        // sous charge, et la boucle d'avant cuisait à CHAQUE frame (300 en 300).
        const r = await repos(120)
        j.note(`(K′) ×${z} : convergence ${conv.frames} frames / ${conv.ms} ms · ${JSON.stringify(resume(conv.e))}`)
        j.cas(`(K′) ×${z}, deux calques : converge, puis 120 frames de repos sans une cuisson`, 'convergé · 0 cuisson · 0 abandon',
          { convergeEn: conv.frames, ...r }, conv.e.travail === null && conv.e.aBalayer === false && r.cuissons === 0 && r.abandons === 0 && r.travail === null)
        // Saturée, la frame EST celle du sas : rien de montré, rien d'absorbé, aucun
        // composite exigé par les tuiles (deux calques : le composite est celui de la pile).
        j.cas(`(K′) ×${z}, deux calques : textures ≤ plafond à chaque frame, et le sas (rien de montré ni d’absorbé)`, '≤ 64 · saturée · 0 montrée · 0 absorbé',
          r, r.texMax <= 64 && r.saturee === true && r.montrees === 0 && r.absorbes === 0)
        if (z === 1.01) {
          // Le coût, CHIFFRÉ et non jugé : l'Air chauffe au fil des séries (dérive
          // mesurée de +60 % en six séries sur HEAD), d'où l'alternance T S T S ; et
          // des séries COURTES (40 frames) : saturée, une frame de cette scène coûte
          // 40 à 120 ms sous charge — 130 frames × 8 séries dépassaient le budget.
          const mesures = []
          for (const on of [true, false, true, false]) {
            await tuiles(page, on)
            await page.evaluate(() => window.__d3.tick(5))
            mesures.push({ tuiles: on, repos: await page.evaluate(() => window.__d3.chrono(40, false)) })
          }
          await tuiles(page, true)
          await converger(page)
          j.note(`(K′) ×1,01 saturé — coût alterné tuiles / sas : ${JSON.stringify(mesures)}`)
        }
      }
      j.cas('aucune erreur de page (plafond)', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────────── (P) 24 paires d'order consécutifs ───────────── */
  if (joue('P')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H, dpr: 2 })
    try {
      await installer(page)
      // À COMPOSITE ÉGAL (un 2e calque vide, le calque actif reste le premier) :
      // le chemin direct a son propre écart, préexistant, aux bords d'un opaque
      // RÉCENT posé sur un doux (profondeur testée par pixel et non par
      // échantillon dans le tampon de la page — mesuré sur HEAD : 144 px > 32/255
      // en ajoutant un calque). Ici on mesure la TUILE, pas le changement de mode.
      await page.evaluate(() => { const E = window.__encre; const a = E.stack.activeId; E.stack.addLayer(); E.stack.setActive(a) })
      // Le genre de chaque trait d'une paire : D doux, S surligneur, O stylo opaque.
      const combos = [['D', 'D'], ['D', 'S'], ['S', 'D'], ['D', 'O'], ['O', 'D'], ['S', 'O']]
      const outil = { D: 'aerographe', S: 'surligneur', O: 'stylo' }
      const taille = { D: 60, S: 30, O: 12 }
      const pastille = { D: 1, S: 3, O: 5 }
      let courant = null
      const poser = async (g, pts) => {
        if (courant !== g) {
          await choisirOutil(page, outil[g])
          await page.evaluate((t) => window.__encre.tools.setFacet('size', t), taille[g])
          await choisirPastille(page, pastille[g])
          courant = g
        }
        await geste(cdp, pts, { type: 'pen' })
      }
      // 6 × 4 cases de 220 × 190, plus une rangée de jumelles (ordre inversé).
      const croix = []
      for (let k = 0; k < 24; k++) {
        const cx = 140 + (k % 6) * 220
        const cy = 110 + Math.floor(k / 6) * 170
        const [a, b] = combos[k % 6]
        await poser(a, segment(cx - 70, cy - 55, cx + 70, cy + 55, 24, 0.7))
        await poser(b, segment(cx - 70, cy + 55, cx + 70, cy - 55, 24, 0.7))
        croix.push({ k, cx, cy, a, b })
      }
      // Une JUMELLE à l'ordre inversé pour chaque combinaison mixte : le croisement doit en différer.
      const jumelles = []
      for (let k = 1; k < 6; k++) {
        const cx = 140 + k * 220
        const cy = 800
        const [a, b] = combos[k]
        await poser(b, segment(cx - 70, cy + 55, cx + 70, cy - 55, 24, 0.7))
        await poser(a, segment(cx - 70, cy - 55, cx + 70, cy + 55, 24, 0.7))
        jumelles.push({ k, cx, cy, a, b })
      }
      await page.evaluate(() => window.__d3.epingler())
      const conv = await converger(page)
      await cap(page, 'tuilesP')
      await tuiles(page, false)
      await page.evaluate(() => window.__d3.tick(3))
      await cap(page, 'sasP')
      await tuiles(page, true)
      await page.evaluate(() => window.__d3.tick(3))
      const ordres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.order))
      const consecutifs = ordres.every((o, i) => i === 0 || o === ordres[i - 1] + 1)
      j.note(`paires : ${ordres.length} traits, convergence ${conv.frames} frames, ${JSON.stringify({ montrees: conv.e.montrees, absorbes: conv.e.absorbes, nonAbsorbes: conv.e.nonAbsorbes })}`)
      let fausses = []
      let pireCroix = 0
      for (const c of croix) {
        // 3 × 3 pixels autour du croisement (px CSS) : le pire canal.
        let pire = 0
        for (const dy of [-1, 0, 1]) {
          for (const dx of [-1, 0, 1]) {
            const t = await page.evaluate(({ x, y }) => window.__d3.px('tuilesP', x, y), { x: c.cx + dx, y: c.cy + dy })
            const s = await page.evaluate(({ x, y }) => window.__d3.px('sasP', x, y), { x: c.cx + dx, y: c.cy + dy })
            pire = Math.max(pire, ...[0, 1, 2].map((q) => Math.abs(t[q] - s[q])))
          }
        }
        pireCroix = Math.max(pireCroix, pire)
        if (pire > 2) fausses.push({ k: c.k, combo: `${c.a}${c.b}`, pire })
      }
      const cg = await cmp(page, 'tuilesP', 'sasP')
      if (process.env.D3_DIAG === '1') {
        const pts = await page.evaluate(() => {
          const d3 = window.__d3
          const A = d3.caps.get('tuilesP')
          const B = d3.caps.get('sasP')
          const out = []
          for (let gy = 0; gy < A.h; gy++) for (let x = 0; x < A.w; x++) {
            const p = (gy * A.w + x) * 4
            let m = 0
            for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(A.px[p + c] - B.px[p + c]))
            if (m > 32) out.push([x / 2, (A.h - 1 - gy) / 2, m, [A.px[p], A.px[p + 1], A.px[p + 2]], [B.px[p], B.px[p + 1], B.px[p + 2]]])
          }
          return out
        })
        j.note(`diag > 32 : ${pts.length} — ${JSON.stringify(pts.slice(0, 40))}`)
        j.note(`tuiles montrées : ${JSON.stringify(await page.evaluate(() => window.__encre.tuilesCalqueMontrees()))}`)
      }
      j.cas('(P) 24 paires d’order consécutifs : croisement tuiles = sas', 'les 24 à ≤ 2/255, orders consécutifs, tout absorbé',
        { fausses, pireCroix, consecutifs, nonAbsorbes: conv.e.nonAbsorbes, global: cg }, fausses.length === 0 && consecutifs && conv.e.nonAbsorbes === 0)
      j.cas('(P) toute la vue, à composite égal : tuiles / sas', '≤ 1/255 de moyenne, aucun pixel > 32/255', cg, cg.moyenne <= 1 && cg.n32 === 0)
      // Contre-preuve : la jumelle (ordre inversé) a un croisement DIFFÉRENT de l'original.
      let pareilles = 0
      const ecarts = []
      for (const jm of jumelles) {
        const o = await page.evaluate(({ x, y }) => window.__d3.px('sasP', x, y), { x: jm.cx, y: 110 + Math.floor(jm.k / 6) * 170 })
        const t = await page.evaluate(({ x, y }) => window.__d3.px('tuilesP', x, y), { x: jm.cx, y: jm.cy })
        const e = Math.max(...[0, 1, 2].map((q) => Math.abs(o[q] - t[q])))
        ecarts.push({ combo: `${jm.a}${jm.b}`, e })
        if (e <= 2) pareilles++
      }
      j.cas('(P) contre-preuve : les croisements à l’ordre inversé seraient pareils', 'doit tomber : toutes les jumelles ≤ 2/255 de l’original',
        ecarts, pareilles === jumelles.length, { contrePreuve: true })
      j.cas('aucune erreur de page (paires)', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────────── (C) couture d'un ruban sous le masque ───────────── */
  if (joue('C')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H, dpr: 2 })
    try {
      await installer(page)
      // À COMPOSITE ÉGAL (2e calque vide) : le chemin DIRECT de HEAD perd l'encre
      // opaque plus ancienne qu'un trait doux posé (le mesh doux finit la frame à
      // `depthMask` faux, le clear de profondeur suivant ne vide rien — leçon
      // n°173 ; défaut PRÉEXISTANT de D1, signalé au rapport). Sa référence y
      // serait fausse ; le composite, lui, remet le masque avant chaque calque.
      await page.evaluate(() => { const E = window.__encre; const a = E.stack.activeId; E.stack.addLayer(); E.stack.setActive(a) })
      await choisirOutil(page, 'stylo')
      await page.evaluate(() => window.__encre.tools.setFacet('size', 4))
      await geste(cdp, segment(100, 452, 1340, 448, 60, 0.6), { type: 'pen' })
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => window.__encre.tools.setFacet('size', 120))
      await geste(cdp, segment(720, 200, 728, 700, 40, 0.6), { type: 'pen' })
      await page.evaluate(() => window.__d3.epingler())
      const g = await page.evaluate(() => {
        const s = window.__encre.strokes.filter((t) => !t.deleted)
        return { ligne: { x0: s[0].wx0, y0: s[0].wy0, x1: s[0].wx1, y1: s[0].wy1 }, doux: { x0: s[1].wx0, y0: s[1].wy0, x1: s[1].wx1, y1: s[1].wy1 } }
      })
      const mesures = {}
      // ×1 ALIGNÉ (un texel tombe sur un pixel d'appareil : la caméra sur un
      // demi-px monde), ×1 DÉCALÉ (+0,27 px d'appareil), ×1,4 et ×6 (entre deux
      // paliers : la tuile est réduite ×1,43 et ×1,33).
      const poses = [['×1', 1, 0], ['×1 décalé', 1, 0.137], ['×1.4', 1.4, null], ['×6', 6, null]]
      for (const [nom, z, decale] of poses) {
        // Caméra centrée sur le croisement, zoom posé et épinglé.
        await page.evaluate(({ z, g, decale }) => {
          const c = window.__encre.camera
          const cx = (g.doux.x0 + g.doux.x1) / 2
          const cy = (g.ligne.y0 + g.ligne.y1) / 2
          c.x = c.tx = decale === null ? cx : Math.round(cx * 2) / 2 + decale
          c.y = c.ty = decale === null ? cy : Math.round(cy * 2) / 2
          c.zoom = c.tzoom = z
          c.dirty = true
        }, { z, g, decale })
        await page.evaluate(() => window.__d3.tick(5))
        const conv = await converger(page)
        await cap(page, `cT${nom}`)
        await tuiles(page, false)
        await page.evaluate(() => window.__d3.tick(3))
        await cap(page, `cS${nom}`)
        await tuiles(page, true)
        await page.evaluate(() => window.__d3.tick(3))
        // La bande du ruban — sa bbox d'encre à l'écran, ± 4 px CSS : ses BORDS y
        // sont, quelle que soit sa largeur à ce zoom — DANS la bbox du trait doux,
        // puis hors d'elle.
        const r = await page.evaluate(({ g }) => {
          const c = window.__encre.camera
          const sx = (x) => c.worldToScreenX(x, 0)
          const sy = (y) => c.worldToScreenY(0, y)
          const y0 = sy(g.ligne.y0) - 4
          const y1 = sy(g.ligne.y1) + 4
          return { dedans: { x0: Math.max(0, sx(g.doux.x0)), x1: Math.min(innerWidth, sx(g.doux.x1)), y0, y1 }, dehors: { x0: 20, x1: Math.max(21, sx(g.doux.x0) - 20), y0, y1 } }
        }, { g })
        const dedans = await cmp(page, `cT${nom}`, `cS${nom}`, r.dedans)
        const dehors = r.dehors.x1 - r.dehors.x0 > 4 ? await cmp(page, `cT${nom}`, `cS${nom}`, r.dehors) : null
        mesures[nom] = { niveau: conv.e.niveau, montrees: conv.e.montrees, sousMasque: dedans, horsMasque: dehors }
      }
      j.note(`couture (ruban de 4 px sous le masque, tuile − sas) : ${JSON.stringify(mesures)}`)
      j.cas('(C) couture au palier ×1 ALIGNÉ : le ruban sous le masque = le ruban vectoriel', '≤ 1/255 de moyenne, aucun pixel > 32/255', mesures['×1'].sousMasque, mesures['×1'].sousMasque.moyenne <= 1 && mesures['×1'].sousMasque.n32 === 0)
      j.cas('(C) hors du masque, rien ne bouge (les quatre poses)', 'max 0',
        Object.fromEntries(Object.entries(mesures).map(([k, v]) => [k, v.horsMasque])), Object.values(mesures).every((v) => v.horsMasque === null || v.horsMasque.max === 0))
      j.cas('(C) couture chiffrée à ×1 décalé, ×1,4 et ×6 (gate Reda : mesurée, pas jugée)', 'mesurée, tuiles montrées',
        { '×1 décalé': mesures['×1 décalé'], '×1,4': mesures['×1.4'], '×6': mesures['×6'] }, mesures['×1 décalé'].montrees > 0 && mesures['×1.4'].montrees > 0 && mesures['×6'].montrees > 0)
      // Contre-preuve d'instrument : entre deux paliers la tuile est RÉDUITE
      // (bilinéaire) — l'instrument doit voir le raster sous le masque.
      j.cas('(C) contre-preuve : à ×1,4 le ruban sous le masque serait identique au vectoriel', 'doit tomber : max 0',
        mesures['×1.4'].sousMasque, mesures['×1.4'].sousMasque.max === 0, { contrePreuve: true })
      j.cas('aucune erreur de page (couture)', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────────── (Q) canevas tourné · (L) moteur legacy ───────────── */
  if (joue('Q')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H, dpr: 2 })
    try {
      await installer(page)
      // À composite égal (cf. (P)) : on mesure la tuile tournée, pas le mode.
      await page.evaluate(() => { const E = window.__encre; const a = E.stack.activeId; E.stack.addLayer(); E.stack.setActive(a) })
      await choisirOutil(page, 'stylo')
      await page.evaluate(() => window.__encre.tools.setFacet('size', 8))
      await geste(cdp, segment(200, 300, 1240, 600, 40, 0.6), { type: 'pen' })
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => window.__encre.tools.setFacet('size', 140))
      await geste(cdp, segment(300, 650, 1100, 250, 40, 0.6), { type: 'pen' })
      await geste(cdp, segment(400, 200, 900, 700, 40, 0.6), { type: 'pen' })
      await page.evaluate(() => { const c = window.__encre.camera; c.setAngle(Math.PI / 6); c.dirty = true; window.__d3.epingler() })
      const conv = await converger(page)
      await cap(page, 'qT')
      await tuiles(page, false)
      await page.evaluate(() => window.__d3.tick(3))
      await cap(page, 'qS')
      await tuiles(page, true)
      await page.evaluate(() => window.__d3.tick(3))
      const c = await cmp(page, 'qT', 'qS')
      j.cas('(Q) canevas tourné de 30° : tuiles montrées et tous les doux absorbés', 'montrées > 0, non absorbés 0',
        { montrees: conv.e.montrees, absorbes: conv.e.absorbes, nonAbsorbes: conv.e.nonAbsorbes }, conv.e.montrees > 0 && conv.e.nonAbsorbes === 0)
      j.cas('(Q) canevas tourné : tuiles / sas (rééchantillonnage d’une tuile tournée — chiffré)', '≤ 1/255 de moyenne', c, c.moyenne <= 1)
      j.cas('aucune erreur de page (rotation)', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
  if (joue('L')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1&legacy=1', w: W, h: H, dpr: 2 })
    try {
      await installer(page)
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => window.__encre.tools.setFacet('size', 120))
      await geste(cdp, segment(300, 400, 1100, 450, 40, 0.6), { type: 'pen' })
      await page.evaluate(() => window.__d3.tick(30))
      const e = await etat(page)
      j.cas('(L) `?legacy=1` : le gestionnaire reste inerte (aucun champ, rien de montré ni cuit)', 'champs 0, cuissons 0, portes fermées',
        e, e.champs === 0 && e.cuissons === 0 && e.ouvert === false && e.douxVivants === 1)
      j.cas('aucune erreur de page (legacy)', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────────── (N) document remplacé : le composite exigé est rendu ───────────── */
  if (joue('N')) {
    // Sans `?seed=` : la Galerie (et sa base) ne vit qu'avec la persistance.
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?labo=1', w: W, h: H, dpr: 2 })
    try {
      await installer(page)
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => window.__encre.tools.setFacet('size', 120))
      for (let k = 0; k < 6; k++) await geste(cdp, segment(150, 150 + k * 110, 1290, 200 + k * 100, 40, 0.6), { type: 'pen' })
      await page.evaluate(() => window.__d3.epingler())
      const avant = (await converger(page)).e
      await page.evaluate(() => window.__encre.galerieOps.nouveau())
      await page.evaluate(() => window.__d3.tick(10))
      const apres = await etat(page)
      j.cas('(N) un document neuf après des tuiles montrées : plus rien d’exigé ni de gardé', 'avant : montrées, composite · après : champs 0, composite faux, aucun doux',
        { avant: { montrees: avant.montrees, composite: avant.composite }, apres: { champs: apres.champs, composite: apres.composite, douxVivants: apres.douxVivants, montrees: apres.montrees } },
        avant.montrees > 0 && avant.composite === true && apres.champs === 0 && apres.composite === false && apres.douxVivants === 0)
      j.cas('aucune erreur de page (document neuf)', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────────── (T) témoin sans trait doux, contre HEAD ───────────── */
  if (joue('T')) {
    if (TEMOIN === null) {
      j.nonJoue('(T) témoin sans trait doux contre HEAD', 'ENCRE_URL_TEMOIN absent — servir HEAD à part (Vite à cacheDir privé) et le passer')
    } else {
      const mesurer = async (base) => {
        const { page, erreurs, fermer } = await ouvrir({ base, query: '?seed=3000', w: W, h: H, dpr: 2 })
        try {
          await installer(page)
          await page.evaluate(() => window.__d3.epingler())
          await page.evaluate(() => window.__d3.tick(10))
          await page.waitForTimeout(600)
          await page.evaluate(() => window.__d3.tick(10))
          await cap(page, 't')
          const emp = await page.evaluate(() => window.__d3.empreinte('t'))
          // L'empreinte de la même vue à un px de pan : elle doit différer.
          const empDecale = await page.evaluate(() => {
            const c = window.__encre.camera
            c.x = c.tx = c.x + 1 / c.zoom
            c.dirty = true
            window.__d3.tick(3)
            window.__d3.cap('t1')
            const e = window.__d3.empreinte('t1')
            c.x = c.tx = c.x - 1 / c.zoom
            c.dirty = true
            window.__d3.tick(3)
            return e
          })
          const repos = await chronoSeries(page, false)
          const pan = await chronoSeries(page, true)
          const tc = await page.evaluate(() => (typeof window.__encre.tuilesCalque === 'function' ? window.__encre.tuilesCalque() : null))
          return { emp, empDecale, repos, pan, tc, erreurs }
        } finally {
          await fermer()
        }
      }
      const tem = await mesurer(TEMOIN)
      const pat = await mesurer(BASE)
      const tem2 = await mesurer(TEMOIN)
      j.cas('(T) document sans trait doux : identique au pixel à HEAD', 'même empreinte (et HEAD stable d’une ouverture à l’autre)',
        { patch: pat.emp, head: tem.emp, head2: tem2.emp }, pat.emp === tem.emp && tem.emp === tem2.emp)
      j.cas('(T) contre-preuve : la vue à un px de pan aurait la même empreinte', 'doit tomber : empreintes égales',
        { vue: pat.emp, decalee: pat.empDecale }, pat.emp === pat.empDecale, { contrePreuve: true })
      j.cas('(T) le gestionnaire n’y touche à rien', 'aucun champ, aucun trait doux, composite faux',
        pat.tc, pat.tc !== null && pat.tc.champs === 0 && pat.tc.douxVivants === 0 && pat.tc.cuissons === 0)
      const pRepos = p95min(pat.repos)
      const hRepos = Math.min(p95min(tem.repos), p95min(tem2.repos))
      const pPan = p95min(pat.pan)
      const hPan = Math.min(p95min(tem.pan), p95min(tem2.pan))
      j.cas('(T) même coût que HEAD (p95, série la plus calme ; bruit de la machine : +15 % + 0,5 ms)', 'patch ≤ HEAD × 1,15 + 0,5',
        { patch: { repos: pat.repos, pan: pat.pan }, head: { repos: [...tem.repos, ...tem2.repos], pan: [...tem.pan, ...tem2.pan] } },
        pRepos <= hRepos * 1.15 + 0.5 && pPan <= hPan * 1.15 + 0.5)
      j.cas('aucune erreur de page (témoin)', '[]', [...pat.erreurs, ...tem.erreurs], pat.erreurs.length === 0 && tem.erreurs.length === 0)
    }
  }
})
