/**
 * BANC DU RITE D'ORIGINE FLOTTANTE PENDANT UNE SÉANCE DE DÉGRADÉ (correctif de G3a,
 * garde de G3c-3) — le rite (`camera.rebaseAppliquer`) translate le monde de la RACINE ;
 * une séance née à la racine doit être translatée avec lui (`translaterSeanceDegrade`).
 *
 * LE SCÉNARIO : la caméra à x = 5·10⁶ (racine), une séance A → B, puis un zoom AUTOUR DE A
 * jusqu'à ×10⁶ — `|centre| × zoom` franchit 10¹², le rite tourne (compté par
 * `__encre.rebasages`) —, puis le dézoom inverse, toujours autour de A.
 *
 * ═══ LES CAS ═══
 *  0. Prémisse : au moins un rite pendant la séance, la séance à la racine.
 *  1. A reste sous le point de zoom (±0,5 px) pendant et après ; au retour, B aussi.
 *  2. Terminé : l'aplat posé est SOUS l'aperçu — son A et son B à ±0,5 px, et le pixel
 *     de l'aplat posé égal à celui de l'aperçu (±4/255) ; ⌘Z le retire.
 *  3. La cible « Dans la sélection » à la racine (zone FIXE, relative à l'origine `ox/oy` de
 *     l'hôte) à travers le rite : l'aplat posé a la zone de la frontière d'AVANT le rite
 *     (±1 px), A et B à ±0,5 px. (La frontière AFFICHÉE, elle, n'est pas translatée par le
 *     rite : dette préexistante écrite à `selectByLasso` — l'oracle est son relevé d'avant.)
 *  4. Une frontière de racine qu'un rite a décalée (elle n'est pas un détenteur) : la
 *     prendre pour zone est REFUSÉ nommément (« retracez-la »), le bouton grisé le dit.
 * CONTRE-PREUVES `sabotageDegradeSansTranslation` (1 et 3) et `sabotageDegradeSautOxOy` (3).
 * CONTRE-PREUVE `sabotageDegradeSansTranslation` : la séance n'est pas translatée — A
 *     saute au premier rite.
 * ROUGE SUR HEAD (1cb98e3) : A saute.
 *
 *   ENCRE_URL=http://localhost:4291/ npm run banc:degrade-rite
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const W = 1280
const H = 800
const TOL = 0.5

const dodo = async (page, ms = 250) => {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}
const droite = (x0, y0, x1, y1, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0.5])
const ecart = (p, q) => (p === null || q === null ? Infinity : Math.hypot(p[0] - q[0], p[1] - q[1]))
const ecranAB = (page) => page.evaluate(() => {
  const s = window.__encre.degradeGeste().seance
  if (s === null) return null
  const c = window.__encre.camera
  c.noeudVersEcran(s.ax, s.ay, s.nd)
  const A = [c.ecrX, c.ecrY]
  c.noeudVersEcran(s.bx, s.by, s.nd)
  return { A, B: [c.ecrX, c.ecrY], nd: s.nd }
})
/** Le dernier aplat dégradé : A et B projetés à l'écran. */
const posé = (page) => page.evaluate(() => {
  const E = window.__encre
  const s = [...E.strokes].reverse().find((x) => !x.deleted && x.forme === 'aplat' && x.peinture.genre === 'degrade')
  if (s === undefined) return null
  const [a, b, , , e, f] = s.peinture.repere
  const c = E.camera
  const nd = s.nd ?? 0
  c.noeudVersEcran(s.originX + e / s.drawZoom, s.originY + f / s.drawZoom, nd)
  const A = [c.ecrX, c.ecrY]
  c.noeudVersEcran(s.originX + (e + a) / s.drawZoom, s.originY + (f + b) / s.drawZoom, nd)
  return { id: s.id, A, B: [c.ecrX, c.ecrY] }
})
async function pixel(page, x, y) {
  const cap = await page.screenshot({ type: 'png', clip: { x: x - 2, y: y - 2, width: 5, height: 5 } })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = 5
    cv.height = 5
    const ctx = cv.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(1, 1, 3, 3).data
    const s = [0, 0, 0]
    for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) s[k] += d[4 * i + k]
    return s.map((v) => v / 9)
  }, cap.toString('base64'))
}

const A0 = [400, 300]
const B0 = [800, 450]
/** Zoom autour de A par paliers de ×10, puis le retour : le rite tourne au passage. */
async function allerRetour(page) {
  for (const f of [10, 10, 10, 10, 10, 10, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]) {
    await page.evaluate(([x, y, k]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, k) }, [A0[0], A0[1], f])
    await dodo(page, 120)
  }
}

// UN SEUL `jouer` (le pied du harnais exige au moins une contre-preuve PAR bilan) : la
// contre-preuve est la seconde passe de la même boucle.
await jouer('BANC DU RITE PENDANT UNE SÉANCE DE DÉGRADÉ', async (j) => {
  for (const sabotage of [false, true]) {
    const o = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    const { page, cdp } = o
    try {
      if (sabotage) await page.evaluate(() => window.__encre.sabotageDegradeSansTranslation?.(true))
      await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 5e6; c.y = c.ty = -3e5 })
      await dodo(page)
      await page.keyboard.press('g')
      await dodo(page)
      await geste(cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(page)
      const r0 = await page.evaluate(() => window.__encre.rebasages())
      // Zoom autour de A, par paliers de ×10, jusqu'à ×10⁶ : chaque palier laisse tourner le ticker (le rite).
      let pire = 0
      for (let k = 0; k < 6; k++) {
        await page.evaluate(([x, y]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, 10) }, A0)
        await dodo(page, 120)
        const ab = await ecranAB(page)
        pire = Math.max(pire, ecart(ab?.A ?? null, A0))
      }
      const r1 = await page.evaluate(() => window.__encre.rebasages())
      const nd = (await ecranAB(page))?.nd
      for (let k = 0; k < 6; k++) {
        await page.evaluate(([x, y]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, 0.1) }, A0)
        await dodo(page, 120)
        const ab = await ecranAB(page)
        pire = Math.max(pire, ecart(ab?.A ?? null, A0))
      }
      const ab2 = await ecranAB(page)
      const nom = (t) => (sabotage ? `CP · séance non translatée · ${t}` : t)
      const opt = sabotage ? { contrePreuve: true } : {}
      if (!sabotage) j.cas('0 · prémisse : le rite tourne pendant la séance, née à la racine', '≥ 1 rite · nd 0', { rites: r1 - r0, nd }, r1 - r0 >= 1 && nd === 0)
      j.cas(nom('1 · A reste sous le point de zoom à travers le rite (±0,5 px), et B revient à sa place au retour'), 'A ±0,5 pendant et après · B ±0,5 au retour',
        { pireA: pire, A: ab2?.A, B: ab2?.B }, pire <= TOL && ecart(ab2?.B ?? null, B0) <= TOL, opt)
      if (!sabotage) {
        const P = [600, 520]
        const avant = await pixel(page, P[0], P[1])
        const n0 = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        await page.keyboard.press('Enter')
        await dodo(page, 400)
        const d = await posé(page)
        const apres = await pixel(page, P[0], P[1])
        const ecPix = Math.max(...avant.map((v, k) => Math.abs(v - apres[k])))
        j.cas('2 · Terminé : l’aplat posé est SOUS l’aperçu — A et B à ±0,5 px, le pixel posé = celui de l’aperçu (±4/255)', 'A, B ±0,5 · pixel ±4',
          { A: d?.A, B: d?.B, avant, apres }, d !== null && ecart(d.A, A0) <= TOL && ecart(d.B, B0) <= TOL && ecPix <= 4)
        await page.keyboard.press('Escape')
        await page.keyboard.press('Meta+z')
        await dodo(page, 300)
        const n1 = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        j.cas('2 · ⌘Z retire l’aplat', `${n0} objets`, n1, n1 === n0)
        j.cas('aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
      }
    } finally {
      await o.fermer()
    }
  }

  /* ── 3. la cible Sélection à la racine, à travers le rite (et ses deux contre-preuves) ── */
  for (const sabotage of [null, 'sansTranslation', 'sautOxOy']) {
    const o = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    const { page, cdp } = o
    try {
      if (sabotage === 'sansTranslation') await page.evaluate(() => window.__encre.sabotageDegradeSansTranslation?.(true))
      if (sabotage === 'sautOxOy') await page.evaluate(() => window.__encre.sabotageDegradeSautOxOy?.(true))
      await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 5e6; c.y = c.ty = -3e5 })
      await dodo(page)
      // Une forme sous le lasso : la sélection porte une FRONTIÈRE.
      await page.evaluate(() => window.__encre.poserAplat({ anneaux: [-150, -60, 150, -60, 150, 60, -150, 60], ici: true, couleur: '#5a6b7c' }))
      await dodo(page)
      await choisirOutil(page, 'lasso')
      const poly = [[300, 220], [900, 240], [880, 600], [320, 580]]
      const pts = []
      for (let k = 0; k <= 4; k++) {
        const [x0, y0] = poly[k % 4]
        const [x1, y1] = poly[(k + 1) % 4]
        for (let i = 0; i < 12; i++) pts.push([x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * i) / 12, 0.5])
      }
      await geste(cdp, pts, { type: 'pen' })
      await dodo(page, 400)
      const fr = await page.evaluate(() => window.__encre.selectionFrontiere?.() ?? null)
      await page.keyboard.press('g')
      await dodo(page)
      await geste(cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(page)
      const cible = (await page.evaluate(() => window.__encre.degradeGeste().cible?.effective)) ?? null
      const r0 = await page.evaluate(() => window.__encre.rebasages())
      await allerRetour(page)
      const r1 = await page.evaluate(() => window.__encre.rebasages())
      // L'APERÇU ≡ LA ZONE : dedans teinté, dehors (dans la vue, hors de la frontière) le papier.
      const papier = await page.evaluate(() => { const c = window.__encre.stack.background.color; return typeof c === 'number' ? [(c >> 16) & 255, (c >> 8) & 255, c & 255] : [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)) })
      const IN = [620, 430]
      const OUT = [150, 720]
      const avantIn = await pixel(page, IN[0], IN[1])
      const avantOut = await pixel(page, OUT[0], OUT[1])
      await page.keyboard.press('Enter')
      await dodo(page, 400)
      const apresIn = await pixel(page, IN[0], IN[1])
      const ec = (p, q) => Math.max(...p.map((v, k) => Math.abs(v - q[k])))
      const d = await page.evaluate(() => {
        const E = window.__encre
        const s = [...E.strokes].reverse().find((x) => !x.deleted && x.forme === 'aplat' && x.peinture.genre === 'degrade')
        if (s === undefined) return null
        const c = E.camera
        const nd = s.nd ?? 0
        const coins = []
        for (let k = 0; k < s.anneaux.length; k += 2) {
          c.noeudVersEcran(s.originX + s.anneaux[k] / s.drawZoom, s.originY + s.anneaux[k + 1] / s.drawZoom, nd)
          coins.push([c.ecrX, c.ecrY])
        }
        const [a, b, , , e, f] = s.peinture.repere
        c.noeudVersEcran(s.originX + e / s.drawZoom, s.originY + f / s.drawZoom, nd)
        const A = [c.ecrX, c.ecrY]
        c.noeudVersEcran(s.originX + (e + a) / s.drawZoom, s.originY + (f + b) / s.drawZoom, nd)
        return { coins, A, B: [c.ecrX, c.ecrY] }
      })
      let pireZone = Infinity
      if (d !== null && fr !== null && fr.ecran !== null && fr.ecran.length === d.coins.length) {
        pireZone = 0
        for (let k = 0; k < d.coins.length; k++) pireZone = Math.max(pireZone, ecart(d.coins[k], fr.ecran[k]))
      }
      if (sabotage === null) j.cas('3 · prémisse : la cible est la sélection, à la racine ; le rite tourne', 'selection · nd 0 · ≥ 1 rite', { cible, nd: fr?.nd, rites: r1 - r0 }, cible === 'selection' && fr?.nd === 0 && r1 - r0 >= 1)
      const nom = sabotage === 'sansTranslation' ? 'CP · séance non translatée · ' : sabotage === 'sautOxOy' ? 'CP · origine de la zone non décalée · ' : ''
      j.cas(`${nom}3 · cible Sélection à travers le rite : aperçu ≡ zone (dedans teinté, dehors le papier), Terminé ≡ aperçu au pixel, la zone posée = la frontière d’avant (±1 px), A et B ±0,5 px`,
        'dedans ≠ papier · dehors = papier · posé = aperçu (±4) · zone ±1 · A, B ±0,5',
        { avantIn, avantOut, apresIn, papier, pireZone, A: d?.A, B: d?.B },
        ec(avantIn, papier) > 20 && ec(avantOut, papier) <= 3 && ec(apresIn, avantIn) <= 4 && pireZone <= 1 && d !== null && ecart(d.A, A0) <= TOL && ecart(d.B, B0) <= TOL,
        sabotage !== null ? { contrePreuve: true } : {})
      if (sabotage === null) j.cas('3 · aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
    } finally {
      await o.fermer()
    }
  }

  /* ── 4. une frontière qu'un rite a décalée : la prendre pour zone est REFUSÉ, dit ── */
  {
    const o = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    const { page, cdp } = o
    try {
      await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 5e6; c.y = c.ty = -3e5 })
      await dodo(page)
      await page.evaluate(() => window.__encre.poserAplat({ anneaux: [-150, -60, 150, -60, 150, 60, -150, 60], ici: true, couleur: '#5a6b7c' }))
      await dodo(page)
      await choisirOutil(page, 'lasso')
      const poly = [[300, 220], [900, 240], [880, 600], [320, 580]]
      const pts = []
      for (let k = 0; k <= 4; k++) {
        const [x0, y0] = poly[k % 4]
        const [x1, y1] = poly[(k + 1) % 4]
        for (let i = 0; i < 12; i++) pts.push([x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * i) / 12, 0.5])
      }
      await geste(cdp, pts, { type: 'pen' })
      await dodo(page, 400)
      const r0 = await page.evaluate(() => window.__encre.rebasages())
      await allerRetour(page)
      const r1 = await page.evaluate(() => window.__encre.rebasages())
      await page.keyboard.press('g')
      await dodo(page)
      const bouton = await page.evaluate(() => { const b = document.getElementById('degrade-cible-selection'); return b === null ? null : { actif: !b.disabled, titre: b.title } })
      await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.textContent = '' })
      await geste(cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(page)
      const t = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      const mode = await page.evaluate(() => window.__encre.degradeGeste().mode)
      j.cas('4 · une frontière décalée par un rite : « Sélection » grisée avec la raison, et l’appui REFUSÉ nommément, sans séance',
        '≥ 1 rite · bouton grisé « recentrage » · toast « recentrage » · pas de séance', { rites: r1 - r0, bouton, toast: t, mode },
        r1 - r0 >= 1 && bouton !== null && !bouton.actif && /recentrage/.test(bouton.titre) && /recentrage/.test(t) && mode !== 'seance')
    } finally {
      await o.fermer()
    }
  }
})
