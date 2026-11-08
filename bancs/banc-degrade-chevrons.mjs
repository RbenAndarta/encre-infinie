/**
 * BANC DES CHEVRONS DU DÉGRADÉ (tranche G3c-3, `docs/degrade/spec.md` § 5.6) — une
 * poignée HORS de la vue se signale par un chevron au bord, dans sa direction ; un tap
 * dessus CADRE A et B (un vol de la caméra), la séance continue.
 *
 * L'ORACLE : la sonde du geste (`degradeGeste().chevrons`, la position écran de chaque
 * chevron tracé) et la SÉANCE (A, B dans leur nœud, projetés à l'écran).
 *
 * ═══ LES CAS ═══
 *  0. A et B dans la vue : AUCUN chevron.
 *  1. Un pan pousse B hors de la vue (à droite) : un chevron pour B, au bord droit,
 *     rentré, sur la demi-droite du centre de la vue vers B ; aucun pour A.
 *  2. Un tap sur le chevron : un VOL ; à son arrivée, A et B sont DANS la vue, la séance
 *     continue (A et B inchangés dans leur nœud), plus aucun chevron.
 *  3. ×10⁶ autour de A (B à ~10⁸ px) : le chevron de B reste sur le bord (borné), l'overlay
 *     reste dans la vue élargie ; le tap ramène A et B dans la vue.
 *  4. Un SECOND pointeur (un doigt) pendant que le stylet tire B ne lui prend rien : B
 *     suit le stylet, sa retouche est empilée avec son état d'AVANT (⌘Z le rend), pas de
 *     croix (garde de G3c-3 : `pointeur !== -1` avant `avantSaisie`).
 *  5. La garde n'est jamais CAPTANTE : saisie de B, `blur` de la fenêtre (le relâché ne
 *     viendra pas) → la saisie est rendue, le posé suivant est pris ; contre-preuve
 *     `sabotageDegradeBlurSansAbandon`.
 *  6. Un posé souris pendant une saisie souris (relâché perdu) abandonne l'ancienne.
 * CONTRE-PREUVE `sabotageDegradeChevronSurPoignee` : le chevron posé sur la poignée
 *     (non borné) sort de la vue à ×10⁶.
 * ROUGE SUR HEAD (G3c-2) : aucun chevron.
 *
 *   ENCRE_URL=http://localhost:4290/ npm run banc:degrade-chevrons
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const W = 1280
const H = 800

const dodo = async (page, ms = 250) => {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}
const droite = (x0, y0, x1, y1, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0.5])
const etat = (page) => page.evaluate(() => window.__encre.degradeGeste())
const ecranAB = (page) => page.evaluate(() => {
  const s = window.__encre.degradeGeste().seance
  if (s === null) return null
  const c = window.__encre.camera
  c.noeudVersEcran(s.ax, s.ay, s.nd)
  const A = [c.ecrX, c.ecrY]
  c.noeudVersEcran(s.bx, s.by, s.nd)
  return { A, B: [c.ecrX, c.ecrY], s }
})
const dansVue = (p) => p !== null && p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H
/** Attendre la fin du vol (borné). */
async function attendreVol(page) {
  for (let i = 0; i < 60; i++) {
    if (!(await page.evaluate(() => window.__encre.camera.volActif))) return true
    await dodo(page, 100)
  }
  return false
}

const A0 = [400, 300]
const B0 = [700, 400]

await jouer('BANC DES CHEVRONS DU DÉGRADÉ (G3c-3)', async (j) => {
  const o = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
  const { page, cdp } = o
  try {
    await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 0; c.y = c.ty = 0 })
    await page.keyboard.press('g')
    await dodo(page)
    await geste(cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
    await dodo(page)
    const e0 = await etat(page)
    j.cas('0 · A et B dans la vue : aucun chevron', '[null, null]', e0.chevrons ?? 'sonde absente', Array.isArray(e0.chevrons) && e0.chevrons[0] === null && e0.chevrons[1] === null)

    /* ── 1. B poussé hors de la vue ── */
    await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.panDirect(-700, 0) })
    await dodo(page)
    const e1 = await etat(page)
    const ab1 = await ecranAB(page)
    const ch = e1.chevrons?.[1] ?? null
    // Sur la demi-droite du centre vers B : l'angle du chevron = l'angle de B (±2°).
    const angle = (p) => Math.atan2(p[1] - H / 2, p[0] - W / 2)
    const okDir = ch !== null && ab1 !== null && Math.abs(angle(ch) - angle(ab1.B)) <= (2 * Math.PI) / 180
    j.cas('1 · B hors de la vue (à droite) : un chevron pour B au bord droit, rentré, dans la direction de B ; aucun pour A',
      'chevron B à x ≈ W − 28 · direction ±2° · A sans chevron', { A: ab1?.A, B: ab1?.B, chevrons: e1.chevrons },
      !dansVue(ab1?.B ?? null) && dansVue(ab1?.A ?? null) && ch !== null && Math.abs(ch[0] - (W - 28)) <= 1 && okDir && e1.chevrons?.[0] === null)

    /* ── 2. le tap sur le chevron cadre A et B ── */
    const s1 = ab1?.s ?? null
    if (ch !== null) await geste(cdp, [[ch[0], ch[1], 0.5]], { type: 'pen' })
    await dodo(page, 200)
    const vol = await attendreVol(page)
    await dodo(page)
    const ab2 = await ecranAB(page)
    const e2 = await etat(page)
    const memes = s1 !== null && ab2 !== null && ab2.s.ax === s1.ax && ab2.s.ay === s1.ay && ab2.s.bx === s1.bx && ab2.s.by === s1.by && ab2.s.nd === s1.nd
    j.cas('2 · tap sur le chevron : un VOL, puis A et B DANS la vue, la séance continue (A, B inchangés dans leur nœud), plus de chevron',
      'vol fini · A, B dans la vue · séance · A, B au bit · chevrons nuls', { vol, A: ab2?.A, B: ab2?.B, mode: e2.mode, memes, chevrons: e2.chevrons },
      vol && dansVue(ab2?.A ?? null) && dansVue(ab2?.B ?? null) && e2.mode === 'seance' && memes && e2.chevrons?.[0] === null && e2.chevrons?.[1] === null)

    /* ── 3. ×10⁶ autour de A : B à ~10⁸ px ── */
    const abA = await ecranAB(page)
    for (let i = 0; i < 3; i++) {
      await page.evaluate(([x, y]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, 100) }, abA.A)
      await dodo(page, 150)
    }
    const e3 = await etat(page)
    const ab3 = await ecranAB(page)
    const chB = e3.chevrons?.[1] ?? null
    const ov = e3.overlay
    j.cas('3 · ×10⁶ autour de A (B à ~10⁸ px) : le chevron de B sur le bord, l’overlay borné à la vue élargie',
      'chevron B dans la vue · overlay dans [−64, W+64]', { B: ab3?.B?.map((v) => v.toExponential(2)), chevron: chB, overlay: ov },
      chB !== null && dansVue(chB) && ov !== null && ov.x0 >= -64 && ov.y0 >= -64 && ov.x1 <= W + 64 && ov.y1 <= H + 64)
    if (chB !== null) await geste(cdp, [[chB[0], chB[1], 0.5]], { type: 'pen' })
    await dodo(page, 200)
    const vol3 = await attendreVol(page)
    await dodo(page)
    const ab4 = await ecranAB(page)
    j.cas('3 · le tap ramène A et B dans la vue', 'vol fini · A, B dans la vue', { vol: vol3, A: ab4?.A, B: ab4?.B }, vol3 && dansVue(ab4?.A ?? null) && dansVue(ab4?.B ?? null))
    // CONTRE-PREUVE : le chevron posé SUR la poignée (non borné) — il sort de la vue.
    await page.evaluate(() => window.__encre.sabotageDegradeChevronSurPoignee?.(true))
    const abC = await ecranAB(page)
    for (let i = 0; i < 3; i++) {
      await page.evaluate(([x, y]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, 100) }, abC.A)
      await dodo(page, 150)
    }
    const chC = (await etat(page)).chevrons?.[1] ?? null
    await page.evaluate(() => window.__encre.sabotageDegradeChevronSurPoignee?.(false))
    j.cas('CP · le chevron posé SUR la poignée (sabotage) : il reste dans la vue', 'doit tomber', chC, chC !== null && dansVue(chC), { contrePreuve: true })
    j.cas('aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
  } finally {
    await o.fermer()
  }

  /* ── 4. un SECOND pointeur pendant une saisie ne lui prend rien (garde de G3c-3) ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      await p.page.keyboard.press('g')
      await dodo(p.page)
      await geste(p.cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(p.page)
      // Le stylet tire B (pointe tenue)…
      await geste(p.cdp, droite(B0[0], B0[1], 760, 460, 12), { type: 'pen', sansRelache: true })
      await dodo(p.page)
      // …un doigt se pose et se lève ailleurs (un seul contact : la navigation ne le prend pas).
      await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 1000, y: 650, id: 7 }] })
      await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await dodo(p.page)
      // …le stylet se relève : sa retouche est empilée avec son état d'AVANT.
      await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 760, y: 460, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
      await dodo(p.page)
      const apres = await ecranAB(p.page)
      const e1 = await etat(p.page)
      await p.page.keyboard.press('Meta+z')
      await dodo(p.page)
      const defait = await ecranAB(p.page)
      const croixOuverte = await p.page.evaluate(() => { const c = document.getElementById('degrade-croix'); return c !== null && !c.hidden })
      j.cas('4 · un second pointeur pendant la saisie de B ne lui prend rien : B au relâché du stylet, une retouche empilée, ⌘Z rend B, pas de croix',
        'B (760, 460) · pile 1 · ⌘Z → B (700, 400) · croix fermée', { B: apres?.B, pile: e1.pile, defait: defait?.B, croix: croixOuverte },
        apres !== null && Math.hypot(apres.B[0] - 760, apres.B[1] - 460) <= 0.5 && e1.pile === 1 && defait !== null && Math.hypot(defait.B[0] - B0[0], defait.B[1] - B0[1]) <= 0.5 && !croixOuverte)
    } finally {
      await p.fermer()
    }
  }

  /* ── 5. la garde n'est jamais CAPTANTE : le `blur` de la fenêtre abandonne la saisie (et sa contre-preuve) ── */
  for (const sabotage of [false, true]) {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      if (sabotage) await p.page.evaluate(() => window.__encre.sabotageDegradeBlurSansAbandon?.(true))
      await p.page.keyboard.press('g')
      await dodo(p.page)
      await geste(p.cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(p.page)
      // Le stylet tire B… et la fenêtre perd le focus : le relâché ne viendra jamais.
      await geste(p.cdp, droite(B0[0], B0[1], 760, 460, 12), { type: 'pen', sansRelache: true })
      await dodo(p.page)
      await p.page.evaluate(() => window.dispatchEvent(new Event('blur')))
      await dodo(p.page)
      const rendu = await ecranAB(p.page)
      // Un posé ensuite (un doigt, tap hors des poignées) : il doit être PRIS — la croix s'ouvre.
      await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 1000, y: 650, id: 9 }] })
      await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await dodo(p.page)
      const croixOuverte = await p.page.evaluate(() => { const c = document.getElementById('degrade-croix'); return c !== null && !c.hidden })
      j.cas(`${sabotage ? 'CP · blur sans abandon · ' : ''}5 · saisie de B puis \`blur\` : la saisie est RENDUE (B revient), et le posé suivant est PRIS (la croix s’ouvre)`,
        'B (700, 400) · croix ouverte', { B: rendu?.B, croix: croixOuverte },
        rendu !== null && Math.hypot(rendu.B[0] - B0[0], rendu.B[1] - B0[1]) <= 0.5 && croixOuverte, sabotage ? { contrePreuve: true } : {})
    } finally {
      await p.fermer()
    }
  }

  /* ── 6. un posé SOURIS alors que la saisie est à la souris : l'ancienne est abandonnée, le posé pris ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.page.keyboard.press('g')
      await dodo(p.page)
      await geste(p.cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(p.page)
      // Des événements souris SYNTHÉTIQUES (le seul moyen de perdre un relâché) : saisie de B,
      // déplacement, puis un NOUVEAU posé souris sans relâché entre les deux.
      const r = await p.page.evaluate(([b, cible]) => {
        const surface = document.elementFromPoint(b[0], b[1])
        const ev = (t, x, y, cible2) => (cible2 ?? surface).dispatchEvent(new PointerEvent(t, { pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: t === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }))
        ev('pointerdown', b[0], b[1])
        ev('pointermove', b[0] + 40, b[1] + 30, window)
        // Une frame pilotée : la poignée suit la note du pointeur (`degradeFrame`).
        window.__encre.app.ticker.update(performance.now())
        const g = window.__encre.degradeGeste()
        const saisie = g.saisie
        const c = window.__encre.camera
        c.noeudVersEcran(g.seance.bx, g.seance.by, g.seance.nd)
        const bouge = [c.ecrX, c.ecrY]
        ev('pointerdown', cible[0], cible[1])
        ev('pointerup', cible[0], cible[1], window)
        return { saisie, bouge, tag: surface?.tagName ?? null }
      }, [B0, [1000, 650]])
      await dodo(p.page)
      const ab = await ecranAB(p.page)
      const croixOuverte = await p.page.evaluate(() => { const c = document.getElementById('degrade-croix'); return c !== null && !c.hidden })
      j.cas('6 · un posé souris pendant une saisie souris (relâché perdu) : l’ancienne saisie abandonnée (B revient), le nouveau posé pris (tap → croix)',
        'saisie B prise · B tiré · B rendu (700, 400) · croix ouverte', { ...r, B: ab?.B, croix: croixOuverte },
        r.saisie === 'B' && Math.hypot(r.bouge[0] - B0[0], r.bouge[1] - B0[1]) > 20 && ab !== null && Math.hypot(ab.B[0] - B0[0], ab.B[1] - B0[1]) <= 0.5 && croixOuverte)
    } finally {
      await p.fermer()
    }
  }
})
