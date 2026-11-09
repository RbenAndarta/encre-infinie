/**
 * BANC — LA BARRE TRANSFORMATION À DEUX ÉTAGES ET SES RÉGLAGES D'ACCROCHAGE
 * (étude UI 4 § 3.1, ligne 11).
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 *  E. LES ÉTAGES (1280 × 800, « deux », sous V avec une sélection) : à l'étage 1,
 *     l'angle, le segmenté « Libre | Uniforme | Distorsion » (Uniforme actif par
 *     défaut), Annuler et Valider, sur UNE rangée, Annuler AVANT Valider dans le
 *     DOM (l'ordre du Tab) ; à l'étage 2, sous elle, les
 *     actions dans l'ordre Accrochage · Miroir H · Miroir V · Pivoter 45° ·
 *     Ajuster · Réinitialiser · Recentrer ; les actions photo absentes sans photo.
 *  O. LE POPOVER « Réglages » : un vrai clic sur Accrochage l'OUVRE ; Échap, un
 *     tap sur la toile hors de la boîte, la bascule sous S et la fin de la
 *     sélection (Valider) le FERMENT — jamais d'état sans sortie.
 *  I. INDÉPENDANCE : Magnétisme seul, Accrochage seul ; le bouton est allumé tant
 *     que l'un des deux l'est.
 *  D. LA DISTANCE EST LE SEUIL APPLIQUÉ : la boîte glissée à ~20 px du centre de
 *     la vue s'y ACCROCHE (guide jaune) avec 30 px, et reste libre avec 6 px.
 *     Accrochage ÉTEINT, le retour à la place d'origine (C5 : un morceau coupé au
 *     lasso, rappelé à sa place) garde le seuil d'usine (6 px) quelle que soit la
 *     Distance : réglée à 50, un morceau ramené à 30 px de sa place y reste.
 *  P. PERSISTANCE relue après rechargement, les DEUX valeurs de chaque booléen
 *     (n°80) et la distance ; MIGRATION de l'aimant unique : ancien « 1 » → les
 *     deux allumés, ancien « 0 » ou absent → éteints ; distance illisible → 6 ;
 *     ancien « 1 » puis Magnétisme seul éteint → au rechargement, Accrochage
 *     TOUJOURS allumé (la migration s'écrit) ; le curseur n'écrit qu'au `change`.
 *  T. PETIT ÉCRAN (390 × 844) : la barre tient dans la fenêtre, toutes les
 *     actions atteignables.
 * Contre-preuve : `__encre.accrochageDistanceSabotage.distanceFigee` (le seuil
 * figé à 6 px d'avant) — D doit TOMBER.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ node bancs/banc-accrochage-reglages.mjs
 */
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, reglerAccrochage } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:accrochage-reglages — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const ETAGE2 = ['btn-sel-magnet', 'btn-sel-fliph', 'btn-sel-flipv', 'btn-sel-rot45', 'btn-sel-ajuster', 'btn-sel-reset', 'btn-sel-recentrer']
const PHOTO = ['btn-sel-taille-reelle', 'btn-sel-interpolation', 'btn-sel-desaturer', 'btn-sel-attenuer']
const attendre = (page, ms) => page.waitForTimeout(ms)

/** Un trait loin du centre, sélectionné, barre Transformation (V). */
async function selectionnerSousV(page, cdp, w, h) {
  // Le document du semis porte un trait LOIN : ⌘A le prendrait aussi, et la boîte
  // couvrirait tout. On vide d'abord (le `neuf` de banc:export-zoom).
  await page.keyboard.press('Meta+a')
  await attendre(page, 120)
  await page.keyboard.press('Delete')
  await attendre(page, 120)
  await choisirOutil(page, 'pinceau')
  await geste(cdp, segment(w * 0.2, h * 0.22, w * 0.32, h * 0.28, 20), { type: 'pen' })
  await frame(page, 3)
  await page.keyboard.press('Meta+a')
  await frame(page, 3)
  await page.keyboard.press('v')
  await frame(page, 4)
}
const pop = (page) => page.evaluate(() => document.getElementById('sel-accrochage')?.classList.contains('ouvert') === true)
const etatAcc = (page) => page.evaluate(() => {
  const a = window.__encre.accrochage()
  const b = document.getElementById('btn-sel-magnet')
  return { magnetisme: a.magnetisme, accrochage: a.accrochageBoite, distance: a.seuilBoitePx, bouton: b?.classList.contains('actif') === true }
})

await jouer('banc:accrochage-reglages — barre Transformation à deux étages et réglages d’accrochage', async (j) => {
  const s = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
  const { page, cdp } = s
  try {
    await frame(page, 4)
    await page.evaluate(() => {
      for (const k of ['encre-magnetisme-v1', 'encre-magnetisme-v2', 'encre-accrochage-boite-v1', 'encre-accrochage-distance-v1']) localStorage.removeItem(k)
    })
    await page.reload()
    await page.waitForFunction(() => window.__encre)
    await frame(page, 4)
    await selectionnerSousV(page, cdp, W, H)

    /* ══ E · les étages ══ */
    const geo = await page.evaluate(([e2, ph]) => {
      const b = document.getElementById('selection-bar')
      const r = (id) => {
        const el = document.getElementById(id)
        const q = el?.getBoundingClientRect()
        return el === null || q === undefined || el.getClientRects().length === 0 ? null : { x: q.left, y: q.top, b: q.bottom }
      }
      const seg = document.querySelector('#sel-transform .sel-segment')
      const segR = seg?.getBoundingClientRect()
      return {
        barres: b.dataset.barres, vue: b.dataset.vue,
        angle: r('sel-angle-lab'), segment: segR ? { x: segR.left, y: segR.top, b: segR.bottom } : null,
        annuler: r('btn-sel-annuler'), valider: r('btn-sel-valider'),
        tabAnnulerAvant: (document.getElementById('btn-sel-annuler').compareDocumentPosition(document.getElementById('btn-sel-valider')) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
        ordreSeg: [...(seg?.querySelectorAll('button') ?? [])].map((x) => x.id),
        actif: [...(seg?.querySelectorAll('button.actif') ?? [])].map((x) => x.id),
        e2: e2.map(r), photo: ph.map(r),
      }
    }, [ETAGE2, PHOTO])
    const rangee1 = geo.angle && geo.segment && geo.annuler && geo.valider &&
      Math.max(geo.angle.y, geo.segment.y, geo.annuler.y, geo.valider.y) < Math.min(geo.angle.b, geo.segment.b, geo.annuler.b, geo.valider.b)
    j.cas('E · étage 1 : angle · segmenté · Annuler · Valider sur UNE rangée (« deux », sous V)', 'deux · transform · même rangée',
      { barres: geo.barres, vue: geo.vue, angle: geo.angle, segment: geo.segment, valider: geo.valider }, geo.barres === 'deux' && geo.vue === 'transform' && !!rangee1)
    j.cas('E · ordre du Tab (WCAG 2.4.3) : Annuler précède Valider dans le DOM, comme à l’écran', 'Annuler avant Valider · Annuler à gauche',
      { tabAnnulerAvant: geo.tabAnnulerAvant, annuler: geo.annuler, valider: geo.valider }, geo.tabAnnulerAvant && geo.annuler.x < geo.valider.x)
    j.cas('E · segmenté dans l’ordre de Procreate, Uniforme actif par défaut', 'Libre | Uniforme | Distorsion · Uniforme',
      { ordre: geo.ordreSeg, actif: geo.actif },
      JSON.stringify(geo.ordreSeg) === JSON.stringify(['btn-xform-freeform', 'btn-xform-uniform', 'btn-xform-distort']) && JSON.stringify(geo.actif) === '["btn-xform-uniform"]')
    const e2ok = geo.e2.every((q) => q !== null) && rangee1 && geo.e2.every((q) => q.y >= Math.max(geo.segment.b, geo.valider.b) - 0.5) &&
      geo.e2.every((q, i) => i === 0 || (q.y === geo.e2[i - 1].y ? q.x > geo.e2[i - 1].x : q.y > geo.e2[i - 1].y))
    j.cas('E · étage 2 sous l’étage 1, dans l’ordre Accrochage · Miroir H · Miroir V · Pivoter 45° · Ajuster · Réinitialiser · Recentrer ; aucune action photo sans photo',
      'ordre · sous l’étage 1 · photo absentes', { e2: geo.e2, photo: geo.photo }, !!e2ok && geo.photo.every((q) => q === null))

    /* ══ O · le popover et ses sorties ══ */
    await page.click('#btn-sel-magnet')
    await frame(page, 3)
    const o1 = await pop(page)
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const o2 = await pop(page)
    j.cas('O · un vrai clic sur Accrochage OUVRE les réglages ; Échap les FERME', 'ouvert · fermé', { o1, o2 }, o1 && !o2)
    // Échap a pu aussi quitter la sélection (la famille de popovers ne l'avale
    // pas) : la barre Transformation suit la sélection, on la refait.
    const reprendre = async () => {
      const vue = await page.evaluate(() => document.getElementById('selection-bar').dataset.vue)
      const visible = await page.evaluate(() => (document.getElementById('btn-sel-magnet')?.getClientRects().length ?? 0) > 0)
      if (vue === 'transform' && visible) return
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      if ((await page.evaluate(() => document.getElementById('selection-bar').dataset.vue)) !== 'transform') await page.click('#btn-transform')
      await frame(page, 4)
    }
    await reprendre()
    await page.click('#btn-sel-magnet')
    await frame(page, 3)
    const o3 = await pop(page)
    await page.mouse.click(W * 0.85, H * 0.15)
    await frame(page, 3)
    const o4 = await pop(page)
    j.cas('O · un tap sur la toile hors de la boîte FERME les réglages', 'ouvert · fermé', { o3, o4 }, o3 && !o4)
    // (le tap a pu vider la sélection : on la refait)
    await reprendre()
    await page.click('#btn-sel-magnet')
    await frame(page, 3)
    const o5 = await pop(page)
    // la pastille S de la barre (le chemin de la souris ; V retapé au clavier
    // n'atteint pas la toile tant que le popover a le focus)
    await page.click('#btn-selection')
    await frame(page, 4)
    const o6 = await pop(page)
    const vue6 = await page.evaluate(() => document.getElementById('selection-bar').dataset.vue)
    j.cas('O · la bascule sous S (pastille S) FERME les réglages', 'ouvert · fermé · vue selection', { o5, o6, vue6 }, o5 && !o6 && vue6 === 'selection')
    await reprendre()
    await page.click('#btn-sel-magnet')
    await frame(page, 3)
    const o7 = await pop(page)
    await page.click('#btn-sel-valider')
    await frame(page, 4)
    const o8 = await page.evaluate(() => ({ ouvert: document.getElementById('sel-accrochage').classList.contains('ouvert'), vue: document.getElementById('selection-bar').dataset.vue }))
    j.cas('O · la fin de la sélection (Valider) FERME les réglages', 'ouvert · fermé', { o7, o8 }, o7 && !o8.ouvert)

    /* ══ I · indépendance ══ */
    await reprendre()
    const i1 = await reglerAccrochage(page, { magnetisme: true, accrochage: false })
    const e1 = await etatAcc(page)
    const i2 = await reglerAccrochage(page, { magnetisme: false, accrochage: true })
    const e2 = await etatAcc(page)
    const i3 = await reglerAccrochage(page, { magnetisme: false, accrochage: false })
    const e3 = await etatAcc(page)
    j.cas('I · Magnétisme seul, Accrochage seul, aucun : réglages indépendants, bouton allumé si l’un l’est', 'm·¬a·allumé · ¬m·a·allumé · ¬m·¬a·éteint',
      { e1, e2, e3 }, i1.ok && i2.ok && i3.ok && e1.magnetisme && !e1.accrochage && e1.bouton && !e2.magnetisme && e2.accrochage && e2.bouton && !e3.magnetisme && !e3.accrochage && !e3.bouton)

    /* ══ D · la distance est le seuil appliqué ══ */
    const glisser = async () => {
      const p = await page.evaluate(() => window.__encre.poignees())
      const c = [(p.nw[0] + p.se[0]) / 2, (p.nw[1] + p.se[1]) / 2]
      const cible = [W / 2 + 20, H / 2 + 14]
      await geste(cdp, segment(c[0], c[1], cible[0], cible[1], 24), { type: 'pen', sansRelache: true })
      await attendre(page, 150)
      const r = await page.evaluate(() => {
        const a = window.__encre.accrochage()
        const q = window.__encre.poignees()
        return { guideX: a.guideX, seuil: a.seuilApplique, cx: (q.nw[0] + q.se[0]) / 2 }
      })
      await relacher(cdp, cible[0], cible[1])
      await frame(page, 3)
      await page.keyboard.press('Meta+z')
      await frame(page, 3)
      return r
    }
    await reglerAccrochage(page, { accrochage: true, distance: 30 })
    const d30 = await glisser()
    await reglerAccrochage(page, { distance: 6 })
    const d6 = await glisser()
    j.cas('D · Distance 30 px : la boîte à ~20 px du centre s’y ACCROCHE (guide jaune) ; 6 px : elle reste libre', `30 : centre à ${W / 2} ± 0,5 · 6 : libre`,
      { d30, d6 }, d30.seuil === 30 && d30.guideX !== null && Math.abs(d30.cx - W / 2) <= 0.5 && d6.seuil === 6 && d6.guideX === null && Math.abs(d6.cx - W / 2) > 5)
    await reglerAccrochage(page, { distance: 30 })
    await page.evaluate(() => { window.__encre.accrochageDistanceSabotage.distanceFigee = true })
    try {
      const dS = await glisser()
      j.cas('CP · distanceFigee : Distance 30 px, la boîte s’accroche', 'doit tomber', dS, dS.guideX !== null && Math.abs(dS.cx - W / 2) <= 0.5, { contrePreuve: true })
    } finally {
      await page.evaluate(() => { window.__encre.accrochageDistanceSabotage.distanceFigee = false })
    }

    /* ══ P · persistance et migration ══ */
    const recharger = async () => {
      await page.reload()
      await page.waitForFunction(() => window.__encre)
      await frame(page, 4)
      return etatAcc(page)
    }
    await reglerAccrochage(page, { magnetisme: true, accrochage: false, distance: 17 })
    const p1 = await recharger()
    await reglerAccrochage(page, { magnetisme: false, accrochage: true, distance: 42 })
    const p2 = await recharger()
    j.cas('P · relu après rechargement, les deux valeurs de chaque réglage et la distance', 'm·¬a·17 puis ¬m·a·42',
      { p1, p2 }, p1.magnetisme && !p1.accrochage && p1.distance === 17 && !p2.magnetisme && p2.accrochage && p2.distance === 42)
    const migrer = async (ancien, dist) => {
      await page.evaluate(([v, d]) => {
        for (const k of ['encre-magnetisme-v2', 'encre-accrochage-boite-v1', 'encre-accrochage-distance-v1']) localStorage.removeItem(k)
        if (v === null) localStorage.removeItem('encre-magnetisme-v1')
        else localStorage.setItem('encre-magnetisme-v1', v)
        if (d !== null) localStorage.setItem('encre-accrochage-distance-v1', d)
      }, [ancien, dist])
      return recharger()
    }
    const m1 = await migrer('1', null)
    const m0 = await migrer('0', null)
    const mA = await migrer(null, 'abc')
    j.cas('P · migration de l’aimant unique : « 1 » → les deux allumés ; « 0 » et absent → éteints ; distance illisible → 6', '1 : m·a · 0 : ¬m·¬a · absent : ¬m·¬a·6',
      { m1, m0, mA }, m1.magnetisme && m1.accrochage && m1.distance === 6 && !m0.magnetisme && !m0.accrochage && !mA.magnetisme && !mA.accrochage && mA.distance === 6)
    // La migration doit s'ÉCRIRE : sinon la première bascule n'écrit que sa clef,
    // et au rechargement l'autre réglage retombe éteint sans qu'on l'ait touché.
    await migrer('1', null)
    await reglerAccrochage(page, { magnetisme: false })
    const mB = await recharger()
    j.cas('P · ancien « 1 », Magnétisme seul éteint, rechargement : Accrochage TOUJOURS allumé', '¬m · a',
      mB, !mB.magnetisme && mB.accrochage)
    // Le curseur : `input` règle (lecture vivante), seul `change` écrit au disque.
    const ecrit = await page.evaluate(() => {
      const d = document.getElementById('sel-acc-dist')
      const lu = () => localStorage.getItem('encre-accrochage-distance-v1')
      const avant = lu()
      d.value = '33'
      d.dispatchEvent(new Event('input', { bubbles: true }))
      const apresInput = lu()
      const vivant = window.__encre.accrochage().seuilBoitePx
      d.dispatchEvent(new Event('change', { bubbles: true }))
      return { avant, apresInput, vivant, apresChange: lu() }
    })
    j.cas('P · curseur Distance : `input` règle sans écrire, `change` écrit', 'vivant 33 · disque inchangé à l’input · « 33 » au change',
      ecrit, ecrit.vivant === 33 && ecrit.apresInput === ecrit.avant && ecrit.apresChange === '33')
  } finally {
    await page.evaluate(() => {
      for (const k of ['encre-magnetisme-v1', 'encre-magnetisme-v2', 'encre-accrochage-boite-v1', 'encre-accrochage-distance-v1']) localStorage.removeItem(k)
    }).catch(() => {})
    await s.fermer()
  }

  /* ══ D · accrochage ÉTEINT : la place d'origine garde le seuil d'usine ══ */
  // Un MORCEAU coupé au lasso (la lignée : seul cas où la place d'origine
  // rappelle), poussé à +200 px (au-delà de 3 × 50 : armé même au seuil 50), puis
  // ramené à +30 px de sa place. Seuil 6 : il y reste ; seuil 50 (la Distance,
  // l'ancien comportement) : il est rappelé à sa place, écart 0.
  const o = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
  try {
    const pg = o.page
    await frame(pg, 4)
    await pg.keyboard.press('Meta+a')
    await attendre(pg, 120)
    await pg.keyboard.press('Delete')
    await attendre(pg, 120)
    await choisirOutil(pg, 'pinceau')
    await geste(o.cdp, segment(300, 400, 980, 400, 40), { type: 'pen' })
    await frame(pg, 3)
    await choisirOutil(pg, 'selection')
    await choisirModeSelection(pg, 'lasso')
    const cercle = Array.from({ length: 41 }, (_, i) => [640 + 110 * Math.cos((i / 40) * 2 * Math.PI), 400 + 110 * Math.sin((i / 40) * 2 * Math.PI)])
    await geste(o.cdp, cercle, { type: 'pen' })
    await frame(pg, 4)
    await pg.keyboard.press('v')
    await frame(pg, 4)
    const r = await reglerAccrochage(pg, { accrochage: false, distance: 50 })
    const centre = async () => pg.evaluate(() => {
      const q = window.__encre.poignees()
      return q === null ? null : { cx: (q.nw[0] + q.se[0]) / 2, cy: (q.nw[1] + q.se[1]) / 2, seuil: window.__encre.accrochage().seuilApplique }
    })
    const c0 = await centre()
    if (c0 === null) throw new Error('D origine : aucune boîte après le lasso')
    // La boîte d'un trait horizontal est basse (≈ 24 px) : son centre tombe dans
    // la zone des poignées n/s (une mise à l'échelle). On la prend 60 px à
    // gauche du centre, dans la boîte et loin de toute poignée.
    const PRISE = 60
    await geste(o.cdp, segment(c0.cx - PRISE, c0.cy, c0.cx - PRISE + 200, c0.cy, 24), { type: 'pen' })
    await frame(pg, 4)
    const c1 = await centre()
    await geste(o.cdp, segment(c1.cx - PRISE, c1.cy, c1.cx - PRISE - 170, c1.cy, 24), { type: 'pen', sansRelache: true })
    await attendre(pg, 150)
    const c2 = await centre()
    await relacher(o.cdp, c1.cx - PRISE - 170, c1.cy)
    await frame(pg, 3)
    const ecart = c2.cx - c0.cx
    j.cas('D · Accrochage ÉTEINT, Distance 50 : un morceau ramené à 30 px de sa place y RESTE (le rappel garde le seuil d’usine, 6 px)', 'aller +200 · écart 30 ± 1 · seuil 6',
      { reglage: r.etat, aller: c1.cx - c0.cx, ecart, seuil: c2.seuil }, r.ok && Math.abs(c1.cx - c0.cx - 200) <= 1 && Math.abs(ecart - 30) <= 1 && c2.seuil === 6)
  } finally {
    await o.page.evaluate(() => {
      for (const k of ['encre-magnetisme-v1', 'encre-magnetisme-v2', 'encre-accrochage-boite-v1', 'encre-accrochage-distance-v1']) localStorage.removeItem(k)
    }).catch(() => {})
    await o.fermer()
  }

  /* ══ T · petit écran ══ */
  const t = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: 390, h: 844 })
  try {
    await frame(t.page, 4)
    await selectionnerSousV(t.page, t.cdp, 390, 844)
    const g = await t.page.evaluate((ids) => {
      const b = document.getElementById('selection-bar').getBoundingClientRect()
      const dedans = (id) => {
        const r = document.getElementById(id)?.getBoundingClientRect()
        return r !== undefined && r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight
      }
      return { barre: { l: b.left, r: b.right, t: b.top, b: b.bottom }, actions: ids.map(dedans), valider: dedans('btn-sel-valider'), segment: dedans('btn-xform-distort') }
    }, ETAGE2)
    j.cas('T · 390 × 844 : la barre tient dans la fenêtre, toutes les actions atteignables', 'dedans · 7/7 · Valider · segmenté',
      g, g.barre.l >= 0 && g.barre.r <= 390 && g.barre.b <= 844 && g.actions.every(Boolean) && g.valider && g.segment)
  } finally {
    await t.fermer()
  }
})
