/**
 * BANC BARRE DU HAUT (TB, bloc 7) — « barre du haut = celle de Procreate »
 * (décision de Reda du 05/10, `docs/ui-procreate/5-audit-captures-reda-05-10.md`
 * § 4 point 1).
 *
 * Ce qui est prouvé, au RENDU et sur l'ÉTAT (leçon n°83), à 1320×840 et à
 * 1470×800 :
 *
 *  1. L'ORDRE EXACT des boutons RENDUS de la barre : à gauche Galerie · Actions
 *     · Ajustements · Sélection · Transformation, le filet, Repères ; à droite
 *     Brosse · Gomme · Calques · Couleur (le Doigt reste masqué).
 *  2. L'ABSENCE de Guides, Texte, Ciseaux et Cutter dans la barre (ni par id,
 *     ni par un `title` qui les nommerait).
 *  3. Actions : six onglets dans l'ordre de Procreate — Ajouter · Toile ·
 *     Partager · Préférences · Information · Aide —, tous visibles en entier,
 *     et le panneau tient dans l'écran sur Ajouter et sur Toile.
 *  4. Actions › Ajouter › « Ajouter du texte » ARME l'outil Texte (panneau
 *     ouvert, posé armé, Actions refermé) ; Échap en sort.
 *  5. Actions › Toile › « Guide de dessin » ALLUME le guide (état du document)
 *     et l'interrupteur, et inversement ; un guide allumé AILLEURS (API, comme
 *     un document rechargé) allume l'interrupteur. « Modifier le guide » ouvre
 *     le panneau Guides, posé sous la clé d'Actions.
 *  6. Ciseaux et Cutter : dans la barre de Sélection, ils s'activent, la barre
 *     reste sous eux, aucun mode n'est allumé avec eux, et un mode ramène au
 *     lasso.
 *  7. Les raccourcis p · b · t · h · e · s · v mènent aux mêmes outils (t reste
 *     le Stylo technique : il n'ouvre pas le Texte).
 *
 * Contre-preuves (leçon n°95) : un faux `#btn-guides` glissé dans la barre DOIT
 * faire tomber l'oracle d'absence ; un interrupteur forcé allumé sans guide
 * DOIT faire tomber l'oracle de l'indicateur ; Repères déplacé en tête DOIT
 * faire tomber l'oracle d'ordre.
 *
 * Rouge sur la base 511ecde (seize boutons, quatre onglets), vert sur la TB.
 *
 *   ENCRE_URL=http://127.0.0.1:4262 npm run banc:barre-haut
 */

import { frame, jouer, ouvrir } from './harnais.mjs'

const QUERY = '?seed=300'
const TAILLES = [[1320, 840], [1470, 800]]

const GAUCHE = ['btn-galerie', 'btn-actions', 'btn-ajust', 'btn-selection', 'btn-transform', 'btn-reperes']
const DROITE = ['btn-brosse', 'btn-gomme', 'btn-calques', 'btn-couleur']
const PARTIS = ['btn-guides', 'btn-texte', 'btn-ciseaux', 'btn-cutter']
const ONGLETS = ['Ajouter', 'Toile', 'Partager', 'Préférences', 'Information', 'Aide']

const attendre = (page, ms) => page.waitForTimeout(ms)
const ouvertP = (page, id) => page.evaluate((i) => document.getElementById(i)?.classList.contains('ouvert') === true, id)
const existe = (page, sel) => page.evaluate((s) => document.querySelector(s) !== null, sel)

/** Les boutons RENDUS de la barre, triés par x, de part et d'autre du « ••• ». */
const releve = (page) => page.evaluate(() => {
  const bar = document.getElementById('topbar')
  const m = document.getElementById('btn-masquer').getBoundingClientRect()
  const vus = [...bar.querySelectorAll('button')]
    .filter((b) => b.id !== 'btn-masquer')
    .map((b) => ({ id: b.id, r: b.getBoundingClientRect() }))
    .filter((o) => o.r.width > 0 && o.r.height > 0)
    .sort((a, b) => a.r.left - b.r.left)
  const filets = [...bar.querySelectorAll('.zone.gauche .sep')].map((s) => s.getBoundingClientRect().left)
  return {
    gauche: vus.filter((o) => o.r.right <= m.left).map((o) => o.id),
    droite: vus.filter((o) => o.r.left >= m.right).map((o) => o.id),
    x: Object.fromEntries(vus.map((o) => [o.id, Math.round(o.r.left + o.r.width / 2)])),
    filets: filets.map(Math.round),
  }
})

/** Ce qui, dans la barre, désigne un outil parti : par id ou par infobulle. */
const partisDansBarre = (page) => page.evaluate((ids) => {
  const bar = document.getElementById('topbar')
  const parId = ids.filter((id) => bar.querySelector('#' + id) !== null)
  const parTitre = [...bar.querySelectorAll('button')]
    .filter((b) => /^(Guides|Texte|Ciseaux|Cutter)\b/.test(b.title))
    .map((b) => b.id || b.title.slice(0, 20))
  return [...parId, ...parTitre]
}, PARTIS)

/** L'interrupteur dit-il l'état du DOCUMENT (guide allumé ou non) ? */
const indicateurGuide = (page) => page.evaluate(() => {
  const inter = document.getElementById('act-guide')
  return { case: inter === null ? null : inter.checked, actif: window.__encre.guides().etat.mode !== 'aucun', mode: window.__encre.guides().etat.mode }
})
const indicateurJuste = (i) => i.case !== null && i.case === i.actif

async function ongletActions(page, onglet) {
  if (!(await ouvertP(page, 'actions'))) await page.click('#btn-actions')
  await attendre(page, 120)
  if (!(await existe(page, '#hub-tab-' + onglet))) return false
  await page.click('#hub-tab-' + onglet)
  await attendre(page, 150)
  return true
}

/** Le panneau Actions tient-il dans la fenêtre (bord à bord, 0 px dehors) ? */
const actionsDansEcran = (page) => page.evaluate(() => {
  const r = document.getElementById('actions').getBoundingClientRect()
  return { haut: Math.round(r.top), bas: Math.round(r.bottom), gauche: Math.round(r.left), droite: Math.round(r.right), H: innerHeight, W: innerWidth, dedans: r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth }
})

await jouer('BANC BARRE DU HAUT (TB) — barre de Procreate, Texte et Guides dans Actions, Ciseaux et Cutter dans la Sélection', async (j) => {
  for (const [W, H] of TAILLES) {
    const T = `${W}×${H}`
    const { page, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await attendre(page, 500)

      /* ══ 1. L'ORDRE ══ */
      const rel = await releve(page)
      j.cas(`${T} · 1a · à gauche, de gauche à droite : Galerie · Actions · Ajustements · Sélection · Transformation · Repères`,
        GAUCHE.join(' · '), rel.gauche.join(' · '), rel.gauche.join() === GAUCHE.join())
      const xT = rel.x['btn-transform'], xR = rel.x['btn-reperes']
      j.cas(`${T} · 1b · un seul filet, entre Transformation et Repères`, 'x(Transformation) < filet < x(Repères)',
        { transform: xT, filets: rel.filets, reperes: xR }, rel.filets.length === 1 && xT < rel.filets[0] && rel.filets[0] < xR)
      j.cas(`${T} · 1c · à droite : Brosse · Gomme · Calques · Couleur (Doigt masqué)`,
        DROITE.join(' · '), rel.droite.join(' · '), rel.droite.join() === DROITE.join())

      /* ══ 2. L'ABSENCE ══ */
      const partis = await partisDansBarre(page)
      j.cas(`${T} · 2a · ni Guides, ni Texte, ni Ciseaux, ni Cutter dans la barre du haut`, 'aucun', partis, partis.length === 0)

      // CONTRE-PREUVE (une taille suffit) : un faux bouton Guides dans la barre.
      if (W === 1320) {
        await page.evaluate(() => {
          const b = document.createElement('button')
          b.id = 'btn-guides'
          b.title = 'Guides de dessin'
          b.dataset.sabot = '1'
          document.querySelector('#topbar .zone.gauche').appendChild(b)
        })
        const sabot = await partisDansBarre(page)
        j.cas(`${T} · CP · un faux #btn-guides glissé dans la barre : l’oracle d’absence le voit`, 'aucun', sabot, sabot.length === 0, { contrePreuve: true })
        await page.evaluate(() => document.querySelector('[data-sabot]')?.remove())
        // CONTRE-PREUVE d'ordre : Repères en tête.
        await page.evaluate(() => {
          const z = document.querySelector('#topbar .zone.gauche')
          const r = document.getElementById('btn-reperes')
          window.__tbSuivant = r.nextSibling
          z.insertBefore(r, z.firstChild)
        })
        const relS = await releve(page)
        j.cas(`${T} · CP · Repères déplacé en tête : l’oracle d’ordre le voit`, GAUCHE.join(' · '), relS.gauche.join(' · '), relS.gauche.join() === GAUCHE.join(), { contrePreuve: true })
        await page.evaluate(() => {
          const z = document.querySelector('#topbar .zone.gauche')
          z.insertBefore(document.getElementById('btn-reperes'), window.__tbSuivant)
          delete window.__tbSuivant
        })
        const relR = await releve(page)
        if (relR.gauche.join() !== rel.gauche.join()) throw new Error('contre-preuve d’ordre : la barre n’a pas été rendue telle quelle')
      }

      /* ══ 3. LES ONGLETS D'ACTIONS ══ */
      await page.click('#btn-actions')
      await attendre(page, 200)
      const onglets = await page.evaluate(() => {
        const hub = document.getElementById('actions').getBoundingClientRect()
        return [...document.querySelectorAll('#actions > .hub-onglets [role="tab"]')].map((t) => {
          const r = t.getBoundingClientRect()
          const s = t.scrollWidth <= t.clientWidth + 1
          return { texte: t.textContent.trim(), entier: r.width > 0 && r.left >= hub.left && r.right <= hub.right && r.right <= innerWidth && s, x: Math.round(r.left), y: Math.round(r.top) }
        })
      })
      const ordreO = onglets.map((o) => o.texte)
      j.cas(`${T} · 3a · six onglets dans l’ordre de Procreate`, ONGLETS.join(' · '), ordreO.join(' · '), ordreO.join() === ONGLETS.join())
      const coupes = onglets.filter((o) => !o.entier).map((o) => o.texte)
      j.cas(`${T} · 3b · chaque onglet est visible EN ENTIER dans le panneau (rien derrière un défilement)`, 'aucun coupé', coupes, onglets.length === 6 && coupes.length === 0)
      await page.keyboard.press('Escape')
      await attendre(page, 150)

      /* ══ 4. AJOUTER › AJOUTER DU TEXTE ══ */
      const okA = await ongletActions(page, 'ajouter')
      const dansA = okA ? await actionsDansEcran(page) : null
      j.cas(`${T} · 4a · Actions › Ajouter tient dans l’écran`, 'panneau dedans', dansA, okA && dansA.dedans)
      const rangeeA = okA ? await page.evaluate(() => {
        const b = document.getElementById('act-texte')
        return b === null ? null : { texte: b.textContent.replace(/\s+/g, ' ').trim(), vu: b.getClientRects().length > 0 }
      }) : null
      j.cas(`${T} · 4b · la rangée « Ajouter du texte » est là`, 'Ajouter du texte ›', rangeeA, rangeeA !== null && rangeeA.vu && rangeeA.texte.startsWith('Ajouter du texte'))
      if (rangeeA !== null && rangeeA.vu) {
        await page.click('#act-texte')
        await attendre(page, 200)
      }
      const tx = await page.evaluate(() => ({ ...(({ arme, panneauOuvert, actif }) => ({ arme, panneauOuvert, actif }))(window.__encre.texte()), actions: document.getElementById('actions').classList.contains('ouvert'), texteOuvert: document.getElementById('texte').classList.contains('ouvert') }))
      j.cas(`${T} · 4c · « Ajouter du texte » arme l’outil Texte (panneau ouvert, posé armé, Actions refermé)`,
        'arme · panneau · Actions fermé · aucun bloc', tx, tx.arme && tx.texteOuvert && !tx.actions && !tx.actif)
      // 4d — LA SURFACE DU MODE ARMÉ. Avant le compagnon (étude UI 4 § 5.1), c'était
      // le popover `#texte`, posé sous la clé d'Actions ; il ne se montre plus que
      // comme feuille Style en saisie. Le même fait — l'outil armé se VOIT, sous la
      // barre, sans couvrir Actions — se mesure sur le compagnon, en haut au centre.
      const ancreT = await page.evaluate(() => {
        const barre = document.getElementById('topbar').getBoundingClientRect()
        const c = document.getElementById('tx-compagnon')
        const r = c.getBoundingClientRect()
        const a = document.getElementById('btn-actions').getBoundingClientRect()
        const colonne = document.getElementById('texte').getClientRects().length > 0
        return {
          compagnon: [Math.round(r.left), Math.round(r.top), Math.round(r.width)],
          centre: Math.round(r.left + r.width / 2 - innerWidth / 2),
          sousBarre: !c.hidden && r.width > 0 && r.top >= barre.bottom - 1,
          libreActions: !(r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top),
          colonne,
        }
      })
      j.cas(`${T} · 4d · le compagnon du Texte se pose sous la barre, au centre, sans couvrir Actions (la colonne de style reste cachée)`,
        'visible · sous la barre · centré ±1 · Actions libre · colonne cachée', ancreT,
        ancreT.sousBarre && Math.abs(ancreT.centre) <= 1 && ancreT.libreActions && !ancreT.colonne)
      await page.keyboard.press('Escape')
      await attendre(page, 200)
      const txS = await page.evaluate(() => ({ arme: window.__encre.texte().arme, texteOuvert: document.getElementById('texte').classList.contains('ouvert') }))
      j.cas(`${T} · 4e · Échap sort de l’outil Texte (panneau fermé, plus armé)`, 'désarmé', txS, !txS.arme && !txS.texteOuvert)

      /* ══ 5. TOILE › GUIDE DE DESSIN ══ */
      const okT = await ongletActions(page, 'toile')
      const dansT = okT ? await actionsDansEcran(page) : null
      j.cas(`${T} · 5a · Actions › Toile tient dans l’écran`, 'panneau dedans', dansT, okT && dansT.dedans)
      const inter = await page.evaluate(() => {
        const i = document.getElementById('act-guide')
        return i === null ? null : { switch: i.getAttribute('role') === 'switch', vu: i.getClientRects().length > 0, libelle: i.closest('label')?.textContent.replace(/\s+/g, ' ').trim() ?? null }
      })
      j.cas(`${T} · 5b · l’interrupteur « Guide de dessin » est là (role=switch)`, 'Guide de dessin', inter, inter !== null && inter.switch && inter.vu && inter.libelle === 'Guide de dessin')
      const i0 = await indicateurGuide(page)
      if (inter !== null && inter.vu) {
        await page.click('#act-guide')
        await attendre(page, 150)
      }
      const i1 = await indicateurGuide(page)
      j.cas(`${T} · 5c · l’interrupteur ALLUME le guide (document) et s’allume`, 'éteint → allumé, case cochée', { avant: i0, apres: i1 },
        i0.case === false && !i0.actif && i1.case === true && i1.actif)
      if (inter !== null && inter.vu) {
        await page.click('#act-guide')
        await attendre(page, 150)
      }
      const i2 = await indicateurGuide(page)
      j.cas(`${T} · 5d · un second appui ÉTEINT le guide et l’interrupteur`, 'mode aucun, case décochée', i2, i2.case === false && !i2.actif)
      // L'inverse : un guide allumé hors du panneau (API = le document).
      await page.keyboard.press('Escape')
      await attendre(page, 150)
      await page.evaluate(() => { const E = window.__encre; E.guidesOps.mode('symetrie', { x: E.camera.x, y: E.camera.y }) })
      await frame(page, 2)
      await ongletActions(page, 'toile')
      const i3 = await indicateurGuide(page)
      j.cas(`${T} · 5e · un guide allumé ailleurs (document) allume l’interrupteur`, 'symétrie, case cochée', i3, i3.mode === 'symetrie' && indicateurJuste(i3))
      if (W === 1320 && i3.case !== null) {
        // CONTRE-PREUVE : la case forcée à l'inverse du document doit être VUE.
        await page.evaluate(() => { const i = document.getElementById('act-guide'); i.checked = !i.checked })
        const iS = await indicateurGuide(page)
        j.cas(`${T} · CP · interrupteur forcé à l’inverse du guide : l’oracle de l’indicateur le voit`, 'case = guide', iS, indicateurJuste(iS), { contrePreuve: true })
        await page.evaluate(() => { const i = document.getElementById('act-guide'); i.checked = !i.checked })
      }
      await page.evaluate(() => window.__encre.guidesOps.mode('aucun'))
      await frame(page, 2)
      const i4 = await indicateurGuide(page)
      j.cas(`${T} · 5f · éteint ailleurs : l’interrupteur s’éteint`, 'aucun, case décochée', i4, i4.mode === 'aucun' && indicateurJuste(i4))

      // « Modifier le guide » ouvre le panneau Guides, sous la clé d'Actions.
      const okM = await existe(page, '#act-guide-modifier')
      if (okM) {
        if (!(await ouvertP(page, 'actions'))) await ongletActions(page, 'toile')
        await page.click('#act-guide-modifier')
        await attendre(page, 200)
      }
      const gd = await page.evaluate(() => {
        const a = document.getElementById('btn-actions').getBoundingClientRect()
        const p = document.getElementById('guides').getBoundingClientRect()
        const x = a.left + a.width / 2
        return { guides: document.getElementById('guides').classList.contains('ouvert'), actions: document.getElementById('actions').classList.contains('ouvert'), dessous: p.width > 0 && x >= p.left + 8 && x <= p.right - 8 && p.top >= a.bottom - 1, dedans: p.bottom <= innerHeight && p.right <= innerWidth }
      })
      j.cas(`${T} · 5g · « Modifier le guide » ouvre le panneau Guides, sous la clé d’Actions, dans l’écran`, 'Guides ouvert, Actions fermé, posé dessous',
        gd, okM && gd.guides && !gd.actions && gd.dessous && gd.dedans)
      await page.keyboard.press('Escape')
      await attendre(page, 150)

      /* ══ 6. CISEAUX ET CUTTER DANS LA BARRE DE SÉLECTION ══ */
      await page.click('#btn-selection')
      await attendre(page, 200)
      const dansSel = await page.evaluate(() => ['btn-ciseaux', 'btn-cutter'].map((id) => {
        const b = document.getElementById(id)
        return { id, sousSelection: b !== null && b.closest('#selection-bar') !== null, vu: b !== null && b.getClientRects().length > 0 }
      }))
      j.cas(`${T} · 6a · Ciseaux et Cutter sont dans la barre de Sélection, visibles sous S`, 'les deux', dansSel, dansSel.every((d) => d.sousSelection && d.vu))
      const coupe = async (id) => {
        if (await page.locator('#' + id).isVisible()) await page.click('#' + id)
        await attendre(page, 150)
        return page.evaluate((i) => ({
          tool: window.__encre.tools.tool,
          actif: document.getElementById(i)?.classList.contains('actif') === true,
          barre: getComputedStyle(document.getElementById('selection-bar')).display !== 'none' && document.getElementById(i)?.getClientRects().length > 0,
          modesAllumes: [...document.querySelectorAll('#sel-modes [id^="btn-sel-mode-"].actif')].map((b) => b.id),
        }), id)
      }
      const c1 = await coupe('btn-ciseaux')
      j.cas(`${T} · 6b · Ciseaux s’active : outil scissors, onglet allumé, barre restée, aucun mode allumé`, 'scissors', c1,
        c1.tool === 'scissors' && c1.actif && c1.barre && c1.modesAllumes.length === 0)
      const c2 = await coupe('btn-cutter')
      j.cas(`${T} · 6c · Cutter s’active : outil cut, onglet allumé, barre restée, aucun mode allumé`, 'cut', c2,
        c2.tool === 'cut' && c2.actif && c2.barre && c2.modesAllumes.length === 0)
      const modeAvant = await page.evaluate(() => window.__encre.tools.selMode)
      const cible = modeAvant === 'rect' ? 'ellipse' : 'rect'
      if (await page.locator('#btn-sel-mode-' + cible).isVisible()) await page.click('#btn-sel-mode-' + cible)
      await attendre(page, 150)
      const retour = await page.evaluate((m) => ({ tool: window.__encre.tools.tool, mode: window.__encre.tools.selMode, modeAllume: document.getElementById('btn-sel-mode-' + m)?.classList.contains('actif') === true, cutter: document.getElementById('btn-cutter')?.classList.contains('actif') === true }), cible)
      j.cas(`${T} · 6d · sous le Cutter, un onglet de mode ramène au lasso, dans ce mode`, `lasso · ${cible}`, retour,
        retour.tool === 'lasso' && retour.mode === cible && retour.modeAllume && !retour.cutter)
      await page.click('#btn-sel-mode-' + modeAvant).catch(() => {})
      await attendre(page, 100)
      // 6e — garde TB : sous la coupe, les booléens n'ont aucun geste à composer.
      // Un « Retirer » armé sous le lasso tombe en passant aux Ciseaux, et les
      // trois booléens sont grisés tant que la coupe dure ; ils reviennent au lasso.
      const bools = () => page.evaluate(() => ['add', 'remove', 'inter'].map((op) => {
        const b = document.getElementById('btn-sel-bool-' + op)
        return { op, vu: b !== null && b.getClientRects().length > 0, grise: b?.disabled === true, arme: b?.classList.contains('actif') === true }
      }))
      if (await page.locator('#btn-sel-bool-remove').isVisible()) await page.click('#btn-sel-bool-remove')
      await attendre(page, 100)
      const b0 = await bools()
      if (await page.locator('#btn-ciseaux').isVisible()) await page.click('#btn-ciseaux')
      await attendre(page, 150)
      const b1 = await bools()
      await page.click('#btn-sel-mode-' + modeAvant).catch(() => {})
      await attendre(page, 150)
      const b2 = await bools()
      j.cas(`${T} · 6e · sous les Ciseaux, les booléens sont grisés et « Retirer » armé tombe ; au lasso ils reviennent`,
        'armé → grisés, aucun armé → actifs', { lasso: b0, ciseaux: b1, retour: b2 },
        b0.find((b) => b.op === 'remove')?.arme === true && b1.every((b) => b.grise && !b.arme) && b2.every((b) => b.vu && !b.grise && !b.arme))

      /* ══ 7. LES RACCOURCIS ══ */
      await page.mouse.move(Math.round(W / 2), Math.round(H / 2))
      const touches = {}
      for (const k of ['p', 'b', 't', 'h', 'e', 's', 'v']) {
        await page.keyboard.press(k)
        await frame(page, 2)
        touches[k] = await page.evaluate(() => ({ tool: window.__encre.tools.tool, barre: window.__encre.tools.selBarre, texte: document.getElementById('texte').classList.contains('ouvert'), guides: document.getElementById('guides').classList.contains('ouvert') }))
      }
      const attendu = { p: 'pen', b: 'paint', t: 'tech', h: 'highlight', e: 'eraser', s: 'lasso', v: 'lasso' }
      const faux = Object.entries(touches).filter(([k, v]) => v.tool !== attendu[k] || v.texte || v.guides).map(([k]) => k)
      j.cas(`${T} · 7 · p b t h e s v mènent aux mêmes outils (t = Stylo technique, aucun panneau Texte/Guides)`,
        'pen paint tech highlight eraser lasso/selection lasso/transform', touches,
        faux.length === 0 && touches.s.barre === 'selection' && touches.v.barre === 'transform')
      await page.keyboard.press('b')
      await frame(page, 2)

      j.cas(`${T} · aucune erreur de page`, 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
