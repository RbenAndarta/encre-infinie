/**
 * BANC DU PANNEAU C3 DU DÉGRADÉ (tranche G3c-1, `docs/degrade/spec.md` § 5.2) — la
 * FORME (Linéaire, Radial, Angulaire), l'ÉTENDUE (Prolonger, Répéter, Miroir) et
 * INVERSER, choisis pendant la séance.
 *
 * L'ORACLE est le DOCUMENT : après Terminé, la peinture de l'aplat né (forme,
 * étendue, ordre des couleurs) ; et la COULEUR attendue en un point de l'écran est
 * calculée par le module pur (`__encre.degrade.tAuPoint` + `evaluer`) sur CETTE
 * peinture, au point ramené dans les px de dessin de l'aplat. On la compare au pixel
 * de l'APERÇU (capturé avant Terminé) et de l'aplat POSÉ (après) — moyenne 3 × 3,
 * tolérance 4/255 (tramage ±½ LSB).
 *
 * ═══ LES CAS ═══
 *  P. Le panneau : visible avec le mode (ses huit boutons), caché mode fermé.
 *  F. Pour chaque combinaison jouée (linéaire × prolonger/répéter/miroir, radial ×
 *     répéter, angulaire × prolonger) : la peinture posée porte la forme et l'étendue
 *     choisies EN SÉANCE ; l'aperçu et l'aplat posé ont la couleur de l'oracle en
 *     trois points choisis pour séparer les formes et les étendues.
 *  I. Inverser : les couleurs de la peinture sont échangées (courante en t = 1) ; au
 *     point A, l'aperçu montre la couleur PRÉCÉDENTE.
 *  O. L'overlay du radial trace le CERCLE de rayon |AB| (emprise ≥ 2|AB| de large) ;
 *     O′ : vu à ×10⁴ sur son bord (r ≈ 2·10⁶ px), seul l'arc visible, BORNÉ.
 *  M. Les choix SURVIVENT à Terminé (la séance suivante les reprend, le panneau le dit).
 * GARDE DE G3c-1 :
 *  S. Une SÉLECTION et le mode ouvert : la barre de sélection et sa pastille CACHÉES, le
 *     panneau visible ; la pellicule ouverte : panneau et pellicule DISJOINTS ; le mode
 *     fermé : la barre revient.
 *  Z. Le cercle à ×10⁹ sur son bord : l'arc tracé (la loi des cosinus le perdait) ; la
 *     sonde `degradeCercle` aux bornes du f64 (r et centre ~10³⁰⁰) : aucun NaN, emprise finie.
 *  K. Le FOCUS : après un clic sur Inverser (ou Radial), Espace tenu puis relâché ne
 *     re-clique pas le bouton.
 *  Contre-preuves de la garde : `cercleCosinus` (Z tombe), `sansClasse` (S tombe),
 *  `sansBlur` (K tombe) — `__encre.sabotageDegradeG3c1`.
 * CONTRE-PREUVE `sabotageDegradePanneauApercu` : l'aperçu ignore le panneau (la pose
 *     le suit) — l'écart au pixel le voit.
 * ROUGE SUR HEAD (G3b) : pas de panneau, tout dégradé est linéaire et prolongé.
 *
 *   ENCRE_URL=http://localhost:4290/ npm run banc:degrade-panneau
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const W = 1280
const H = 800
const TOL = 4

const dodo = async (page, ms = 250) => {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}
const droite = (x0, y0, x1, y1, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0.5])
const etat = (page) => page.evaluate(() => window.__encre.degradeGeste())

/** La moyenne 3 × 3 autour du pixel ÉCRAN (x, y), lue sur une CAPTURE. */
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
const ecartRvb = (p, q) => Math.max(...p.map((v, k) => Math.abs(v - q[k])))

/** Le dernier aplat dégradé du document. */
const dernier = (page) => page.evaluate(() => {
  const s = [...window.__encre.strokes].reverse().find((x) => !x.deleted && x.forme === 'aplat' && x.peinture.genre === 'degrade')
  return s === undefined ? null : { id: s.id, peinture: JSON.parse(JSON.stringify(s.peinture)) }
})

/** La couleur que la peinture de l'aplat `id` donne aux points ÉCRAN `pts` (rgb 0-255), par le module pur. */
const oracle = (page, id, pts) => page.evaluate(([i, ps]) => {
  const E = window.__encre
  const s = E.strokes[i]
  const c = E.camera
  const loc = []
  for (const [x, y] of ps) {
    c.ecranVersNoeud(x, y, s.nd ?? 0)
    loc.push((c.ptX - s.originX) * s.drawZoom, (c.ptY - s.originY) * s.drawZoom)
  }
  const t = E.degrade.tAuPoint(s.peinture, loc)
  if (!t.ok) return null
  const v = E.degrade.evaluer(s.peinture, t.valeurs)
  if (!v.ok) return null
  return { t: t.valeurs, rgb: v.valeurs.map((q) => [q[0] * 255, q[1] * 255, q[2] * 255]) }
}, [id, pts])

const panneau = (page) => page.evaluate(() => {
  const p = document.getElementById('degrade-panneau')
  const ids = ['lineaire', 'radial', 'angulaire', 'prolonger', 'repeter', 'miroir']
  return {
    existe: p !== null,
    visible: p !== null && !p.hidden && p.getBoundingClientRect().height > 0,
    boutons: ids.map((k) => document.getElementById(`degrade-${k}`) !== null).filter(Boolean).length + (document.getElementById('degrade-inverser') !== null ? 1 : 0),
    choix: ids.filter((k) => document.getElementById(`degrade-${k}`)?.getAttribute('aria-pressed') === 'true'),
    inverse: document.getElementById('degrade-inverser')?.getAttribute('aria-pressed') === 'true',
  }
})
/** Un bouton du panneau : absent (HEAD), le cas tombe sur son oracle, pas sur un délai. */
async function taper(page, id) {
  const b = await page.$(`#${id}`)
  if (b !== null) await b.click()
  await dodo(page)
}

const A = [400, 300]
const B = [600, 300]
/** Trois points de mesure, loin de la ligne A→B, des poignées et du cercle de rayon |AB| : ils séparent
 * les formes et les étendues (linéaire t = 1,25 / 0,15 / −0,75). JAMAIS sur un t ENTIER : Répéter y
 * SAUTE d'un bout de la piste à l'autre, et le pixel mesuré serait une moitié de saut (mesuré :
 * le point (400, 550), sur la perpendiculaire en A, t = 0 pile, donnait 73/255 d'écart). */
const POINTS = [[650, 360], [430, 550], [250, 300]]

await jouer('BANC DU PANNEAU C3 DU DÉGRADÉ (G3c-1)', async (j) => {
  const o = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
  const { page, cdp } = o
  try {
    await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 0; c.y = c.ty = 0 })
    await dodo(page)
    /* ── P. le panneau ── */
    const p0 = await panneau(page)
    await page.keyboard.press('g')
    await dodo(page)
    const p1 = await panneau(page)
    j.cas('P · le panneau C3 : caché mode fermé, visible mode ouvert, ses sept boutons', 'fermé caché · ouvert visible · 7 boutons',
      { ferme: p0.visible, ouvert: p1.visible, boutons: p1.boutons }, p0.visible === false && p1.visible === true && p1.boutons === 7)

    /* ── F. les combinaisons ── */
    const combos = [['lineaire', 'prolonger'], ['lineaire', 'repeter'], ['lineaire', 'miroir'], ['radial', 'repeter'], ['angulaire', 'prolonger']]
    for (const [forme, etendue] of combos) {
      await geste(cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
      await dodo(page)
      await taper(page, `degrade-${forme}`)
      await taper(page, `degrade-${etendue}`)
      const apercu = []
      for (const [x, y] of POINTS) apercu.push(await pixel(page, x, y))
      await page.keyboard.press('Enter')
      await dodo(page, 400)
      const d = await dernier(page)
      const pose = []
      for (const [x, y] of POINTS) pose.push(await pixel(page, x, y))
      const or = d === null ? null : await oracle(page, d.id, POINTS)
      const ea = or === null ? Infinity : Math.max(...apercu.map((q, k) => ecartRvb(q, or.rgb[k])))
      const ep = or === null ? Infinity : Math.max(...pose.map((q, k) => ecartRvb(q, or.rgb[k])))
      j.cas(`F · ${forme} × ${etendue} : la peinture posée le porte, l’aperçu et l’aplat posé ont la couleur de l’oracle (3 points)`,
        `${forme} · ${etendue} · aperçu ≤ ${TOL} · posé ≤ ${TOL}`,
        { forme: d?.peinture.forme, etendue: d?.peinture.etendue, t: or?.t.map((t) => +t.toFixed(3)), ecartApercu: +ea.toFixed(1), ecartPose: +ep.toFixed(1) },
        d?.peinture.forme === forme && d?.peinture.etendue === etendue && ea <= TOL && ep <= TOL)
    }

    /* ── M. les choix survivent à Terminé ── */
    const pm = await panneau(page)
    j.cas('M · les choix survivent à Terminé : le panneau dit encore angulaire × prolonger', 'angulaire · prolonger', pm.choix, pm.choix.includes('angulaire') && pm.choix.includes('prolonger'))

    /* ── O. l'overlay du radial : le cercle ── */
    await taper(page, 'degrade-radial')
    await geste(cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
    await dodo(page)
    const ov = (await etat(page)).overlay
    j.cas('O · radial : l’overlay trace le CERCLE de rayon |AB| autour de A', `x ∈ [${A[0] - 200}, ${A[0] + 200}] ± 15 · y ∈ [${A[1] - 200}, ${A[1] + 200}] ± 15`, ov,
      ov !== null && Math.abs(ov.x0 - (A[0] - 200)) <= 15 && Math.abs(ov.x1 - (A[0] + 200)) <= 15 && Math.abs(ov.y0 - (A[1] - 200)) <= 15 && Math.abs(ov.y1 - (A[1] + 200)) <= 15)
    // O′. Le cercle GRAND (×10⁴ autour de B, qui est sur le cercle : r ≈ 2·10⁶ px) : seul
    // l'arc visible se trace, l'emprise reste dans la vue élargie, rien de non fini.
    for (let i = 0; i < 2; i++) {
      await page.evaluate(([x, y]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, 100) }, B)
      await dodo(page, 150)
    }
    const ovG = (await etat(page)).overlay
    j.cas('O′ · radial vu à ×10⁴ sur son bord (r ≈ 2·10⁶ px) : l’arc se trace, BORNÉ à la vue élargie', 'tracé · x ∈ [−64, W+64] · y ∈ [−64, H+64]', ovG,
      ovG !== null && [ovG.x0, ovG.y0, ovG.x1, ovG.y1].every(Number.isFinite) && ovG.x0 >= -64 && ovG.y0 >= -64 && ovG.x1 <= W + 64 && ovG.y1 <= H + 64)
    for (let i = 0; i < 2; i++) {
      await page.evaluate(([x, y]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, 0.01) }, B)
      await dodo(page, 150)
    }
    await page.keyboard.press('Escape')
    await dodo(page)

    /* ── I. inverser ── */
    await taper(page, 'degrade-lineaire')
    await taper(page, 'degrade-prolonger')
    await geste(cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
    await dodo(page)
    await taper(page, 'degrade-inverser')
    const pi = await panneau(page)
    const auA = await pixel(page, A[0] - 60, A[1] + 60)
    await page.keyboard.press('Enter')
    await dodo(page, 400)
    const d = await dernier(page)
    const or = d === null ? null : await oracle(page, d.id, [[A[0] - 60, A[1] + 60]])
    const prec = await page.evaluate(() => {
      const s = [...window.__encre.strokes].reverse().find((x) => !x.deleted && x.forme === 'aplat' && x.peinture.genre === 'degrade')
      return s === undefined ? null : s.peinture.couleurs.map((c) => c.hex)
    })
    const avant = await page.evaluate(() => {
      const s = window.__encre.strokes.filter((x) => !x.deleted && x.forme === 'aplat' && x.peinture.genre === 'degrade')
      const ref = s[s.length - 2]
      return ref === undefined ? null : ref.peinture.couleurs.map((c) => c.hex)
    })
    j.cas('I · Inverser : les couleurs sont échangées (t = 0 ↔ t = 1), le panneau le dit, l’aperçu près de A a la couleur de l’oracle',
      'inversé · couleurs = celles d’avant, échangées · aperçu ≤ 4', { inverse: pi.inverse, couleurs: prec, avant, ecart: or === null ? null : +ecartRvb(auA, or.rgb[0]).toFixed(1) },
      pi.inverse === true && prec !== null && avant !== null && prec[0] === avant[1] && prec[1] === avant[0] && or !== null && ecartRvb(auA, or.rgb[0]) <= TOL)

    /* ── CP. contre-preuve : l'aperçu qui ignore le panneau tombe au pixel ── */
    await page.evaluate(() => window.__encre.sabotageDegradePanneauApercu?.(true))
    await taper(page, 'degrade-inverser') // revient à l'ordre courant → précédente
    await taper(page, 'degrade-radial')
    await taper(page, 'degrade-repeter')
    await geste(cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
    await dodo(page)
    const apercuCP = []
    for (const [x, y] of POINTS) apercuCP.push(await pixel(page, x, y))
    await page.keyboard.press('Enter')
    await dodo(page, 400)
    await page.evaluate(() => window.__encre.sabotageDegradePanneauApercu?.(false))
    const dCP = await dernier(page)
    const orCP = dCP === null ? null : await oracle(page, dCP.id, POINTS)
    const eCP = orCP === null ? Infinity : Math.max(...apercuCP.map((q, k) => ecartRvb(q, orCP.rgb[k])))
    j.cas('CP · l’aperçu qui IGNORE le panneau (sabotage) : radial × répéter, l’aperçu à la couleur de l’oracle', 'doit tomber',
      { forme: dCP?.peinture.forme, ecartApercu: +eCP.toFixed(1) }, dCP?.peinture.forme === 'radial' && eCP <= TOL, { contrePreuve: true })

    /* ── P′. fermé : le panneau disparaît ── */
    await page.keyboard.press('Escape')
    await dodo(page)
    const pf = await panneau(page)
    j.cas('P′ · Échap sans séance ferme le mode : le panneau disparaît', 'caché', pf.visible, pf.visible === false)
    j.cas('aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
  } finally {
    await o.fermer()
  }

  /* ── S. la barre de sélection cachée en mode, la pellicule disjointe ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 0; c.y = c.ty = 0 })
      await p.page.evaluate(() => window.__encre.poserAplat({ anneaux: [-100, -60, 100, -60, 100, 60, -100, 60], ici: true, couleur: '#5a6b7c' }))
      await dodo(p.page)
      await choisirOutil(p.page, 'lasso')
      const poly = [[440, 280], [840, 290], [830, 520], [450, 510]]
      const pts = []
      for (let k = 0; k <= 4; k++) {
        const [x0, y0] = poly[k % 4]
        const [x1, y1] = poly[(k + 1) % 4]
        for (let i = 0; i < 12; i++) pts.push([x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * i) / 12, 0.5])
      }
      await geste(p.cdp, pts, { type: 'pen' })
      await dodo(p.page, 400)
      const vu = (sel) => p.page.evaluate((q) => { const e = document.querySelector(q); if (e === null) return null; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 ? { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } : null }, sel)
      const barre0 = (await vu('#selection-bar')) ?? (await vu('#sel-pastille'))
      await p.page.keyboard.press('g')
      await dodo(p.page)
      const barre1 = await vu('#selection-bar')
      const pastille1 = await vu('#sel-pastille')
      const pan1 = await vu('#degrade-panneau')
      const sel = await p.page.evaluate(() => window.__encre.state().selection)
      j.cas('S · une sélection, le mode ouvert : barre de sélection et pastille CACHÉES, panneau visible, la sélection gardée',
        'barre vue avant · cachées en mode · panneau visible · sélection ≥ 1', { avant: barre0 !== null, barre: barre1, pastille: pastille1, panneau: pan1 !== null, sel },
        barre0 !== null && barre1 === null && pastille1 === null && pan1 !== null && sel >= 1)
      // La pellicule ouverte : le panneau monte, les deux rectangles sont disjoints.
      if (!(await p.page.evaluate(() => document.getElementById('pellicule')?.classList.contains('ouvert') === true))) await p.page.click('#btn-reperes').catch(() => {})
      await dodo(p.page, 300)
      const pel = await vu('#pellicule')
      const pan2 = await vu('#degrade-panneau')
      const disjoints = pel !== null && pan2 !== null && (pan2.y1 <= pel.y0 || pan2.y0 >= pel.y1 || pan2.x1 <= pel.x0 || pan2.x0 >= pel.x1)
      j.cas('S · la pellicule ouverte : le panneau et la pellicule sont DISJOINTS', 'pellicule ouverte · rectangles disjoints', { pellicule: pel, panneau: pan2 }, disjoints)
      if (pel !== null) await p.page.click('#btn-reperes').catch(() => {})
      await dodo(p.page, 300)
      await p.page.keyboard.press('Escape')
      await dodo(p.page)
      const barre3 = (await vu('#selection-bar')) ?? (await vu('#sel-pastille'))
      j.cas('S · le mode fermé : la barre de sélection (ou sa pastille) REVIENT', 'visible', barre3, barre3 !== null)
      await p.page.evaluate(() => window.__encre.sabotageDegradeG3c1?.('sansClasse', true))
      await p.page.keyboard.press('g')
      await dodo(p.page)
      const barreCP = (await vu('#selection-bar')) ?? (await vu('#sel-pastille'))
      j.cas('CP · sans la classe `degrade-ouvert` (sabotage) : la barre de sélection cachée en mode', 'doit tomber', barreCP, barreCP === null, { contrePreuve: true })
      await p.page.evaluate(() => window.__encre.sabotageDegradeG3c1?.('sansClasse', false))
    } finally {
      await p.fermer()
    }
  }

  /* ── Z. le cercle aux grands rayons ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 0; c.y = c.ty = 0 })
      await p.page.keyboard.press('g')
      await dodo(p.page)
      await taper(p.page, 'degrade-radial')
      await geste(p.cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
      await dodo(p.page)
      // ×10⁹ autour de B (sur le cercle) : r ≈ 2·10¹¹ px.
      for (let i = 0; i < 5; i++) {
        await p.page.evaluate(([x, y, k]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, k) }, [B[0], B[1], i === 4 ? 10 : 100])
        await dodo(p.page, 150)
      }
      const z = await p.page.evaluate(() => window.__encre.camera.zoom)
      const ov = (await etat(p.page)).overlay
      // Le cercle de CETTE séance (A et B projetés), tracé par la sonde : ses sommets posés
      // doivent couvrir la hauteur de la vue — un arc dégénéré (φ arrondi à 0) n'en couvre rien.
      const mesurerArc = () => p.page.evaluate(() => {
        const E = window.__encre
        const s = E.degradeGeste().seance
        if (s === null || typeof E.degradeCercle !== 'function') return null
        const c = E.camera
        c.noeudVersEcran(s.ax, s.ay, s.nd)
        const a = [c.ecrX, c.ecrY]
        c.noeudVersEcran(s.bx, s.by, s.nd)
        return { r: Math.hypot(c.ecrX - a[0], c.ecrY - a[1]), ...E.degradeCercle(a[0], a[1], Math.hypot(c.ecrX - a[0], c.ecrY - a[1])) }
      })
      const arc = await mesurerArc()
      const arcCouvre = (q) => q !== null && q.pose !== null && q.pose.y1 - q.pose.y0 >= 0.8 * H
      j.cas(`Z · radial à ×${z.toExponential(1)} sur son bord (r ≈ ${arc?.r?.toExponential(1)} px) : l’ARC est tracé et couvre la vue (la loi des cosinus le perdait), borné`,
        'sommets sur ≥ 80 % de la hauteur · overlay dans la vue élargie', { pose: arc?.pose, overlay: ov },
        z >= 5e8 && arcCouvre(arc) && ov !== null && ov.x0 >= -64 && ov.y0 >= -64 && ov.x1 <= W + 64 && ov.y1 <= H + 64)
      await p.page.evaluate(() => window.__encre.sabotageDegradeG3c1?.('cercleCosinus', true))
      const arcCP = await mesurerArc()
      await p.page.evaluate(() => window.__encre.sabotageDegradeG3c1?.('cercleCosinus', false))
      j.cas('CP · l’ancienne loi des cosinus (sabotage) : l’arc couvre la vue', 'doit tomber', arcCP?.pose ?? null, arcCouvre(arcCP), { contrePreuve: true })
      const bornes = await p.page.evaluate(() => {
        const S = window.__encre.degradeCercle
        if (typeof S !== 'function') return null
        return [
          S(640 - 1e300, 400, 1e300),
          S(-1e300, -1e300, 1.5e300),
          S(1e308, 400, 1.7e308),
          S(640, 400 + 3e15, 3e15),
          S(640, 400 + 1e17, 1e17),
        ]
      })
      j.cas('Z · la sonde du cercle aux bornes du f64 (centres et rayons ~10³⁰⁰, 10³⁰⁸, 3·10¹⁵) : aucun NaN, coordonnées bornées, emprise finie',
        '0 non fini · |coord| ≤ 1e6 · emprise finie', bornes,
        bornes !== null && bornes.every((b) => b.nonFinis === 0 && b.maxAbs <= 1e6 && (b.boite === null || Object.values(b.boite).every(Number.isFinite))))
      j.cas('Z · au-delà de 2⁵² (r = 10¹⁷, l’ulp dépasse le pixel) : RIEN n’est tracé, jamais un arc faux ; 3·10¹⁵ trace encore', '10¹⁷ : rien · 3·10¹⁵ : tracé',
        bornes?.slice(3).map((b) => b.trace), bornes !== null && bornes[3].trace === true && bornes[4].trace === false && bornes[4].instructions === 0)
      j.cas('Z · aucune erreur de page', '0', p.erreurs.slice(0, 3).join(' | ') || '0', p.erreurs.length === 0)
    } finally {
      await p.fermer()
    }
  }

  /* ── K. le focus ne reste pas sur un bouton du panneau ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.page.keyboard.press('g')
      await dodo(p.page)
      const avant = (await panneau(p.page)).inverse
      await taper(p.page, 'degrade-inverser')
      const apresClic = (await panneau(p.page)).inverse
      await p.page.keyboard.down('Space')
      await dodo(p.page, 200)
      await p.page.keyboard.up('Space')
      await dodo(p.page)
      const apresEspace = (await panneau(p.page)).inverse
      await taper(p.page, 'degrade-radial')
      await p.page.keyboard.down('Space')
      await dodo(p.page, 200)
      await p.page.keyboard.up('Space')
      await dodo(p.page)
      const focus = await p.page.evaluate(() => document.activeElement?.id ?? '')
      j.cas('K · après un clic sur Inverser, Espace tenu puis relâché ne re-clique pas le bouton ; le focus a quitté le panneau',
        'inversé par le clic · inchangé par Espace · focus hors du panneau', { avant, apresClic, apresEspace, focus },
        avant === false && apresClic === true && apresEspace === true && !focus.startsWith('degrade-'))
      await p.page.evaluate(() => window.__encre.sabotageDegradeG3c1?.('sansBlur', true))
      await taper(p.page, 'degrade-miroir')
      const focusCP = await p.page.evaluate(() => document.activeElement?.id ?? '')
      await p.page.evaluate(() => window.__encre.sabotageDegradeG3c1?.('sansBlur', false))
      j.cas('CP · sans le `blur()` (sabotage) : le focus a quitté le panneau après un clic', 'doit tomber', focusCP, !focusCP.startsWith('degrade-'), { contrePreuve: true })
    } finally {
      await p.fermer()
    }
  }
})
