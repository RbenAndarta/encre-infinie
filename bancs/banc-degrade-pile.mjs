/**
 * BANC DE LA CROIX ET DE LA PILE LOCALE DU DÉGRADÉ (tranche G3c-2, `docs/degrade/spec.md`
 * § 5.3, étapes 8, 9 et « ⌘Z pendant la séance »).
 *
 * L'ORACLE est la SÉANCE (A, B dans le nœud, lus par `degradeGeste().seance`), le
 * panneau (sa forme) et le DOCUMENT : l'historique (`history.done`) et les objets ne
 * bougent QU'À Terminé — la pile locale n'écrit JAMAIS dans l'historique (décision du
 * lead).
 *
 * ═══ LES CAS ═══
 *  T. Un TAP (< 8 px) hors des poignées en séance ouvre la CROIX à l'endroit du tap ; la
 *     séance ne bouge pas (pas de retrace).
 *  R. Un glisser (> 8 px) hors des poignées RETRACE toujours (Q4) : A au posé, B au relâché.
 *  P. LA PILE : trois retouches (glisser B, forme → Radial, retrace) puis ⌘Z × 4 — chaque
 *     ⌘Z défait la DERNIÈRE (la retrace, puis la forme, puis B), le quatrième ANNULE la
 *     séance ; l'historique du document et ses objets n'ont pas bougé.
 *  C. LA CROIX : Défaire (= ⌘Z) ; Réinitialiser (A et B du premier tracé, puis Défaire le
 *     reprend) ; Aperçu maintenu (caché tant qu'on appuie) ; Annuler (rien au document) ;
 *     Terminé (UN pas). Échap la ferme ; fermer le mode la ferme (leçon n°49).
 * CONTRE-PREUVE `sabotageDegradePileHistorique` : chaque retouche pousse un pas vide
 *     dans l'historique — « la pile n'écrit jamais » tombe.
 * GARDE DE G3c-2 :
 *  X. `pointercancel` n'est PAS un relâché : un posé indécis annulé n'ouvre pas la croix
 *     (séance immobile) ; une poignée tirée puis annulée REVIENT, rien n'est empilé.
 *     Contre-preuve `sabotageDegradeCancelCommeLacher` (l'ancien câblage) : la poignée reste.
 *  H. HORS DE PORTÉE : une séance née à ×10²⁰, une retouche, le dézoom à ×1 (son nœud n'est
 *     plus joignable), Défaire, puis Terminé : un toast le DIT, la séance reste ouverte, le
 *     document n'a pas bougé.
 * v4 (passe 2 de la garde) :
 *  X(c). Une séance NÉE d'un posé, pointercancel au premier glisser : rien ne reste ;
 *     X entier rejoué sous `sabotageDegradeCancelCommeLacher`, marqué contre-preuve.
 *  H′. Le Terminé IMPOSÉ hors de portée : « n'a pas été posé », le mode fermé.
 *  H CP. `sabotageDegradePoserToujoursVrai` : la séance finit hors de portée — H tombe.
 *  V. Calque verrouillé à un Terminé EXPLICITE : dit, la séance gardée ; le cadenas ouvert,
 *     Terminé pose (décision du lead).
 *  RT. Une retouche empilée avant le rite d'origine, défaite après : B revient (la pile
 *     est translatée avec la séance) ; contre-preuve `sabotageDegradeSansTranslation`.
 * ROUGE SUR HEAD (G3c-1) : pas de croix ; ⌘Z en séance annule tout ; un tap retrace.
 *
 *   ENCRE_URL=http://localhost:4290/ npm run banc:degrade-pile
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
const etat = (page) => page.evaluate(() => window.__encre.degradeGeste())
const doc = (page) => page.evaluate(() => ({ pas: window.__encre.history.done.length, objets: window.__encre.strokes.filter((s) => !s.deleted).length }))
/** A et B de la séance, à l'écran. */
const ecranAB = (page) => page.evaluate(() => {
  const s = window.__encre.degradeGeste().seance
  if (s === null) return null
  const c = window.__encre.camera
  c.noeudVersEcran(s.ax, s.ay, s.nd)
  const A = [c.ecrX, c.ecrY]
  c.noeudVersEcran(s.bx, s.by, s.nd)
  return { A, B: [c.ecrX, c.ecrY] }
})
const ecart = (p, q) => (p === null || q === null ? Infinity : Math.hypot(p[0] - q[0], p[1] - q[1]))
const proche = (ab, A, B) => ab !== null && ecart(ab.A, A) <= TOL && ecart(ab.B, B) <= TOL
const croix = (page) => page.evaluate(() => {
  const c = document.getElementById('degrade-croix')
  if (c === null || c.hidden) return null
  const r = c.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }
})
/** Un bouton de la croix : absent (HEAD), le cas tombe sur son oracle. */
async function croixTaper(page, nom) {
  const b = await page.$(`#degrade-croix-${nom}:not([hidden])`)
  if (b !== null) await b.click()
  await dodo(page)
}
const forme = (page) => page.evaluate(() => ['lineaire', 'radial', 'angulaire'].find((k) => document.getElementById(`degrade-${k}`)?.getAttribute('aria-pressed') === 'true') ?? null)

/** Les doigts tactiles par CDP (`banc-gestes-interrompus.mjs`) ; `annuler` = touchCancel
 * (le protocole n'accepte AUCUN contact) — le `pointercancel` réel. */
function main(cdp) {
  const doigts = new Map()
  const envoyer = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...doigts.values()] })
  return {
    async poser(id, x, y) {
      doigts.set(id, { x, y, id })
      await envoyer('touchStart')
    },
    async bouger(id, x, y) {
      doigts.set(id, { x, y, id })
      await envoyer('touchMove')
    },
    async annuler() {
      doigts.clear()
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    },
  }
}
/** Une croix restée ouverte (contre-preuve) se referme, pour ne pas fausser le cas suivant. */
async function page_fermerCroix(page) {
  if ((await croix(page)) !== null) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(120)
  }
}
const toastTexte = (page) => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
/** Zoom par paliers vers le centre (la bascule d'étage a le temps de se faire), dans les
 * deux sens. */
async function zoomerCentre(page, f) {
  let reste = f
  while (reste > 1.0000001 || reste < 0.9999999) {
    const pas = reste > 1 ? Math.min(100, reste) : Math.max(0.01, reste)
    await page.evaluate((k) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(c.viewW / 2, c.viewH / 2, k) }, pas)
    reste /= pas
    await dodo(page, 120)
    for (let i = 0; i < 30; i++) {
      const e = await page.evaluate(() => window.__encre.etageCam())
      if (e.zoomLocal < 2 ** 32 && e.zoomLocal >= 2 ** -4) break
      await frame(page, 4)
    }
  }
}

const A0 = [400, 300]
const B0 = [700, 400]

await jouer('BANC DE LA CROIX ET DE LA PILE LOCALE DU DÉGRADÉ (G3c-2)', async (j) => {
  const o = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
  const { page, cdp } = o
  try {
    await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 0; c.y = c.ty = 0 })
    await page.keyboard.press('g')
    await dodo(page)
    const d0 = await doc(page)

    /* ── T. un tap hors des poignées ouvre la croix ── */
    await geste(cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
    await dodo(page)
    await geste(cdp, [[900, 600, 0.5], [902, 601, 0.5]], { type: 'pen' })
    await dodo(page)
    const cx = await croix(page)
    const abT = await ecranAB(page)
    j.cas('T · un tap (< 8 px) hors des poignées ouvre la CROIX au tap ; la séance ne bouge pas', 'croix près du tap · A, B inchangés',
      { croix: cx, A: abT?.A, B: abT?.B }, cx !== null && Math.hypot(cx.x - 900, cx.y - 600) <= Math.max(cx.w, cx.h) && proche(abT, A0, B0))
    await page.keyboard.press('Escape')
    await dodo(page)
    const e1 = await etat(page)
    j.cas('T · Échap ferme la CROIX d’abord, la séance reste', 'croix fermée · séance', { croix: await croix(page), mode: e1.mode }, (await croix(page)) === null && e1.mode === 'seance')

    /* ── R. un glisser hors des poignées retrace ── */
    await geste(cdp, droite(300, 500, 800, 650), { type: 'pen' })
    await dodo(page)
    const abR = await ecranAB(page)
    j.cas('R · un glisser (> 8 px) hors des poignées RETRACE (Q4) : A au posé, B au relâché', 'A (300, 500) · B (800, 650) ±0,5', abR, proche(abR, [300, 500], [800, 650]) && (await croix(page)) === null)
    await page.keyboard.press('Escape') // annule la séance
    await dodo(page)

    /* ── P. la pile locale ── */
    await geste(cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
    await dodo(page)
    // 1. glisser B
    await geste(cdp, droite(B0[0], B0[1], 760, 460, 12), { type: 'pen' })
    await dodo(page)
    // 2. la forme → radial
    await page.click('#degrade-radial').catch(() => {})
    await dodo(page)
    // 3. une retrace
    await geste(cdp, droite(200, 600, 500, 700), { type: 'pen' })
    await dodo(page)
    const dP = await doc(page)
    const pas = []
    for (let k = 0; k < 4; k++) {
      await page.keyboard.press('Meta+z')
      await dodo(page)
      pas.push({ mode: (await etat(page)).mode, ab: await ecranAB(page), forme: await forme(page) })
    }
    const dP2 = await doc(page)
    const okPile =
      proche(pas[0].ab, A0, [760, 460]) && pas[0].forme === 'radial' &&
      proche(pas[1].ab, A0, [760, 460]) && pas[1].forme === 'lineaire' &&
      proche(pas[2].ab, A0, B0) &&
      pas[3].mode === 'ouvert'
    j.cas('P · la PILE : ⌘Z défait la retrace, puis la forme, puis B, et le quatrième ANNULE la séance',
      'retrace défaite · linéaire · B rendu · séance annulée', pas.map((p) => ({ mode: p.mode, A: p.ab?.A?.map((v) => +v.toFixed(1)), B: p.ab?.B?.map((v) => +v.toFixed(1)), forme: p.forme })), okPile)
    j.cas('P · la pile n’écrit JAMAIS dans l’historique : pas et objets du document inchangés', `${d0.pas} pas · ${d0.objets} objets`, { avant: d0, pendant: dP, apres: dP2 },
      dP.pas === d0.pas && dP2.pas === d0.pas && dP.objets === d0.objets && dP2.objets === d0.objets)

    /* ── C. la croix : Défaire, Réinitialiser, Aperçu maintenu, Annuler, Terminé ── */
    await geste(cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
    await dodo(page)
    await geste(cdp, droite(B0[0], B0[1], 760, 460, 12), { type: 'pen' })
    await dodo(page)
    const tap = async () => {
      await geste(cdp, [[1000, 650, 0.5]], { type: 'pen' })
      await dodo(page)
    }
    await tap()
    await croixTaper(page, 'defaire')
    const abD = await ecranAB(page)
    j.cas('C · Défaire (croix) = ⌘Z : B revient, la croix se ferme', 'B (700, 400) · croix fermée', { B: abD?.B, croix: await croix(page) }, proche(abD, A0, B0) && (await croix(page)) === null)
    await geste(cdp, droite(B0[0], B0[1], 760, 460, 12), { type: 'pen' })
    await dodo(page)
    await tap()
    await croixTaper(page, 'reinitialiser')
    const abZ = await ecranAB(page)
    await tap()
    await croixTaper(page, 'defaire')
    const abZ2 = await ecranAB(page)
    j.cas('C · Réinitialiser : A et B du PREMIER tracé ; Défaire reprend l’état d’avant', 'B (700, 400) puis (760, 460)', { reinit: abZ?.B, defait: abZ2?.B },
      proche(abZ, A0, B0) && proche(abZ2, A0, [760, 460]))
    // Aperçu maintenu : appuyer cache l'aperçu, relâcher le rend.
    await tap()
    const bm = await page.$('#degrade-croix-maintenu:not([hidden])')
    let maint = null
    if (bm !== null) {
      const r = await bm.boundingBox()
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2)
      await page.mouse.down()
      await dodo(page, 150)
      const pendant = (await etat(page)).apercu?.visible ?? null
      await page.mouse.up()
      await dodo(page, 150)
      maint = { pendant, apres: (await etat(page)).apercu?.visible ?? null }
    }
    j.cas('C · Aperçu maintenu : caché tant qu’on appuie, rendu au relâché', 'pendant caché · après visible', maint, maint !== null && maint.pendant === false && maint.apres === true)
    // Annuler : rien au document.
    if ((await croix(page)) === null) await tap()
    await croixTaper(page, 'annuler')
    const eA = await etat(page)
    const dA = await doc(page)
    j.cas('C · Annuler (croix) : la séance disparaît, rien au document', `ouvert · ${d0.pas} pas`, { mode: eA.mode, doc: dA }, eA.mode === 'ouvert' && dA.pas === d0.pas && dA.objets === d0.objets)
    // Terminé : UN pas.
    await geste(cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
    await dodo(page)
    await tap()
    await croixTaper(page, 'termine')
    const dT = await doc(page)
    j.cas('C · Terminé (croix) : l’aplat naît, UN pas d’historique', `+1 pas · +1 objet`, { avant: d0, apres: dT }, dT.pas === d0.pas + 1 && dT.objets === d0.objets + 1)

    /* ── C′. fermer le mode ferme la croix (leçon n°49) ── */
    await geste(cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
    await dodo(page)
    await tap()
    const ouverte = (await croix(page)) !== null
    await choisirOutil(page, 'gomme')
    await dodo(page)
    j.cas('C′ · changer d’outil (Terminé implicite) ferme la croix avec le mode', 'croix vue · puis fermée · mode fermé', { ouverte, apres: await croix(page), mode: (await etat(page)).mode },
      ouverte && (await croix(page)) === null && (await etat(page)).mode === 'ferme')
    /* ── CP. la pile qui écrirait dans l'historique (sabotage) tombe ── */
    await page.keyboard.press('g')
    await dodo(page)
    await page.evaluate(() => window.__encre.sabotageDegradePileHistorique?.(true))
    const dC0 = await doc(page)
    await geste(cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
    await dodo(page)
    await geste(cdp, droite(B0[0], B0[1], 760, 460, 12), { type: 'pen' })
    await dodo(page)
    const dC1 = await doc(page)
    await page.evaluate(() => window.__encre.sabotageDegradePileHistorique?.(false))
    j.cas('CP · une pile qui écrirait dans l’historique (sabotage) : pas du document inchangés après une retouche', 'doit tomber', { avant: dC0.pas, apres: dC1.pas },
      dC1.pas === dC0.pas, { contrePreuve: true })
    await page.keyboard.press('Escape')
    await dodo(page)
    j.cas('aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
  } finally {
    await o.fermer()
  }

  /* ── X. pointercancel : ni croix, ni poignée appliquée (et sa contre-preuve) ── */
  for (const sabotage of [false, true]) {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      if (sabotage) await p.page.evaluate(() => window.__encre.sabotageDegradeCancelCommeLacher?.(true))
      const m = main(p.cdp)
      await p.page.keyboard.press('g')
      await dodo(p.page)
      await geste(p.cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(p.page)
      const cp = sabotage ? 'CP · pointercancel traité comme un relâché · ' : ''
      const opt = sabotage ? { contrePreuve: true } : {}
      // (a) un posé indécis, annulé
      await m.poser(1, 1000, 650)
      await dodo(p.page)
      await m.annuler()
      await dodo(p.page)
      const ab = await ecranAB(p.page)
      const e = await etat(p.page)
      j.cas(`${cp}X · un posé indécis puis \`pointercancel\` : PAS de croix, la séance immobile, rien d’empilé`, 'croix fermée · A, B inchangés · pile 0',
        { croix: await croix(p.page), A: ab?.A, B: ab?.B, pile: e.pile }, (await croix(p.page)) === null && proche(ab, A0, B0) && e.pile === 0 && e.mode === 'seance', opt)
      await page_fermerCroix(p.page)
      // (b) une poignée tirée, annulée
      await m.poser(2, B0[0], B0[1])
      for (let i = 1; i <= 6; i++) await m.bouger(2, B0[0] + 12 * i, B0[1] + 8 * i)
      await dodo(p.page)
      const pendant = await ecranAB(p.page)
      await m.annuler()
      await dodo(p.page)
      const ab2 = await ecranAB(p.page)
      const e2 = await etat(p.page)
      j.cas(`${cp}X · une poignée tirée puis \`pointercancel\` : elle REVIENT à sa place, rien d’empilé`,
        'B bougé pendant · B rendu (700, 400) · pile 0', { pendant: pendant?.B?.map((v) => +v.toFixed(1)), apres: ab2?.B?.map((v) => +v.toFixed(1)), pile: e2.pile },
        pendant !== null && ecart(pendant.B, B0) > 5 && proche(ab2, A0, B0) && e2.pile === 0, opt)
      // (c) une séance NÉE d'un posé, annulée au premier glisser : rien ne reste.
      await p.page.keyboard.press('Escape') // la séance d'avant s'en va (mode ouvert)
      await dodo(p.page)
      const comp0 = await p.page.evaluate(() => window.__encre.stack.isComposite)
      await m.poser(3, 500, 550)
      for (let i = 1; i <= 6; i++) await m.bouger(3, 500 + 25 * i, 550 + 10 * i)
      await dodo(p.page)
      const nee = (await etat(p.page)).mode
      await m.annuler()
      await dodo(p.page)
      const e3 = await etat(p.page)
      const comp1 = await p.page.evaluate(() => window.__encre.stack.isComposite)
      j.cas(`${cp}X · une séance NÉE d’un posé, \`pointercancel\` au premier glisser : plus de séance, pile 0, croix fermée, composite rendu`,
        'séance pendant · ouvert après · pile 0 · croix fermée · composite d’avant', { pendant: nee, mode: e3.mode, pile: e3.pile, croix: await croix(p.page), comp0, comp1 },
        nee === 'seance' && e3.mode === 'ouvert' && e3.pile === 0 && (await croix(p.page)) === null && comp1 === comp0, opt)
      if (!sabotage) j.cas('X · aucune erreur de page', '0', p.erreurs.slice(0, 3).join(' | ') || '0', p.erreurs.length === 0)
    } finally {
      await p.fermer()
    }
  }

  /* ── RT. une retouche de la pile À TRAVERS le rite d'origine (et sa contre-preuve) ── */
  for (const sabotage of [false, true]) {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      if (sabotage) await p.page.evaluate(() => window.__encre.sabotageDegradeSansTranslation?.(true))
      await p.page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 5e6; c.y = c.ty = -3e5 })
      await dodo(p.page)
      await p.page.keyboard.press('g')
      await dodo(p.page)
      await geste(p.cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(p.page)
      await geste(p.cdp, droite(B0[0], B0[1], 760, 460, 12), { type: 'pen' })
      await dodo(p.page)
      const r0 = await p.page.evaluate(() => window.__encre.rebasages())
      for (const f of [10, 10, 10, 10, 10, 10, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]) {
        await p.page.evaluate(([x, y, k]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, k) }, [A0[0], A0[1], f])
        await dodo(p.page, 120)
      }
      const r1 = await p.page.evaluate(() => window.__encre.rebasages())
      await p.page.keyboard.press('Meta+z')
      await dodo(p.page)
      const ab = await ecranAB(p.page)
      const e = await etat(p.page)
      j.cas(`${sabotage ? 'CP · séance non translatée · ' : ''}RT · une retouche empilée AVANT le rite, défaite APRÈS : B revient à sa place d’avant (la pile translatée)`,
        '≥ 1 rite · B (700, 400) ±0,5 · A (400, 300) · pile 0', { rites: r1 - r0, A: ab?.A, B: ab?.B, pile: e.pile },
        r1 - r0 >= 1 && proche(ab, A0, B0) && e.pile === 0, sabotage ? { contrePreuve: true } : {})
    } finally {
      await p.fermer()
    }
  }

  /* ── H′. le Terminé IMPOSÉ hors de portée (changer d'outil) : dit, le mode se ferme ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 12345.678; c.y = c.ty = -9876.5 })
      await zoomerCentre(p.page, 1e10)
      await p.page.evaluate(() => window.__encre.poserAplat({ anneaux: [3000, 3000, 3004, 3000, 3004, 3004], debuts: [0, 3], couleur: '#808080', ici: true }))
      await zoomerCentre(p.page, 1e10)
      await p.page.keyboard.press('g')
      await dodo(p.page)
      await geste(p.cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(p.page)
      const d0 = await doc(p.page)
      await zoomerCentre(p.page, 1e-20)
      await p.page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.textContent = '' })
      await choisirOutil(p.page, 'gomme')
      await dodo(p.page, 300)
      const e = await etat(p.page)
      const t = await toastTexte(p.page)
      const d1 = await doc(p.page)
      j.cas('H′ · Terminé IMPOSÉ hors de portée (changer d’outil) : « n’a pas été posé », le mode fermé, le document inchangé', 'toast · fermé · pas et objets inchangés',
        { toast: t, mode: e.mode, avant: d0, apres: d1 }, /n.a pas été posé/.test(t) && e.mode === 'ferme' && d1.pas === d0.pas && d1.objets === d0.objets)
    } finally {
      await p.fermer()
    }
  }

  /* ── V. le calque verrouillé à Terminé : la séance gardée, le cadenas, puis Terminé pose ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.page.keyboard.press('g')
      await dodo(p.page)
      await geste(p.cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(p.page)
      const d0 = await doc(p.page)
      await p.page.evaluate(() => window.__encre.layerHooks.onLayerLock(window.__encre.stack.activeId))
      await p.page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.textContent = '' })
      await p.page.keyboard.press('Enter')
      await dodo(p.page, 300)
      const e1 = await etat(p.page)
      const t = await toastTexte(p.page)
      const d1 = await doc(p.page)
      j.cas('V · calque verrouillé, Terminé EXPLICITE : le refus est dit, la séance RESTE ouverte, rien au document', 'toast « verrouillé » · séance · document inchangé',
        { toast: t, mode: e1.mode, avant: d0, apres: d1 }, /verrouill/.test(t) && e1.mode === 'seance' && d1.pas === d0.pas && d1.objets === d0.objets)
      await p.page.evaluate(() => window.__encre.layerHooks.onLayerLock(window.__encre.stack.activeId))
      await p.page.keyboard.press('Enter')
      await dodo(p.page, 300)
      const d2 = await doc(p.page)
      j.cas('V · le cadenas ouvert, Terminé pose : UN pas, un objet', '+1 pas · +1 objet', { avant: d0, apres: d2 }, d2.pas === d0.pas + 1 && d2.objets === d0.objets + 1)
    } finally {
      await p.fermer()
    }
  }

  /* ── H. Terminé hors de portée de la vue : dit, la séance reste ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 12345.678; c.y = c.ty = -9876.5 })
      await zoomerCentre(p.page, 1e10)
      // Le témoin minuscule relève le plafond de zoom (le motif de `banc-degrade-geste`).
      await p.page.evaluate(() => window.__encre.poserAplat({ anneaux: [3000, 3000, 3004, 3000, 3004, 3004], debuts: [0, 3], couleur: '#808080', ici: true }))
      await zoomerCentre(p.page, 1e10)
      const nd0 = await p.page.evaluate(() => window.__encre.camera.node)
      await p.page.keyboard.press('g')
      await dodo(p.page)
      await geste(p.cdp, droite(A0[0], A0[1], B0[0], B0[1]), { type: 'pen' })
      await dodo(p.page)
      await geste(p.cdp, droite(B0[0], B0[1], 760, 460, 12), { type: 'pen' })
      await dodo(p.page)
      const pile1 = (await etat(p.page)).pile
      const d0 = await doc(p.page)
      await zoomerCentre(p.page, 1e-20)
      const nd1 = await p.page.evaluate(() => window.__encre.camera.node)
      const joignable = await p.page.evaluate(() => { const s = window.__encre.degradeGeste().seance; return s === null ? null : window.__encre.camera.poserVue(s.nd) })
      await p.page.keyboard.press('Meta+z')
      await dodo(p.page)
      const e1 = await etat(p.page)
      await p.page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.textContent = '' })
      await p.page.keyboard.press('Enter')
      await dodo(p.page, 300)
      const e2 = await etat(p.page)
      const t = await toastTexte(p.page)
      const d1 = await doc(p.page)
      j.cas('H · prémisse : la séance née dans un nœud profond, une retouche empilée ; au dézoom, son nœud n’est plus joignable', 'nœud ≠ 0 · pile 1 · injoignable',
        { nd0, nd1, pile1, joignable }, nd0 !== 0 && pile1 === 1 && joignable === false)
      j.cas('H · Défaire hors de portée : la retouche est rendue (pile vide), la séance reste', 'pile 0 · séance', { pile: e1.pile, mode: e1.mode }, e1.pile === 0 && e1.mode === 'seance')
      j.cas('H · Terminé hors de portée : un toast le DIT, la séance RESTE ouverte, le document n’a pas bougé', 'toast « hors de portée » · séance · pas et objets inchangés',
        { toast: t, mode: e2.mode, avant: d0, apres: d1 }, /hors de port/i.test(t) && e2.mode === 'seance' && d1.pas === d0.pas && d1.objets === d0.objets)
      // CONTRE-PREUVE : `poser` qui rend toujours vrai — la séance finit hors de portée.
      await p.page.evaluate(() => window.__encre.sabotageDegradePoserToujoursVrai?.(true))
      await p.page.keyboard.press('Enter')
      await dodo(p.page, 300)
      const eC = await etat(p.page)
      await p.page.evaluate(() => window.__encre.sabotageDegradePoserToujoursVrai?.(false))
      j.cas('CP · `poser` qui rend toujours vrai (sabotage) : Terminé hors de portée garde la séance', 'doit tomber', eC.mode, eC.mode === 'seance', { contrePreuve: true })
      j.cas('H · aucune erreur de page', '0', p.erreurs.slice(0, 3).join(' | ') || '0', p.erreurs.length === 0)
    } finally {
      await p.fermer()
    }
  }
})
