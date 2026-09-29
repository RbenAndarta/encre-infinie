/**
 * BANC UI P0 — les défauts VISIBLES relevés par l'étude UI/UX du 30/09
 * (`docs/ui-procreate/4-…` point 1 et § P0, `3-…` § P0, `1-…` § P0 Doigt).
 *
 * Quatre défauts, et chacun se prouve au RENDU (leçon n°83 : l'état se voit au
 * rendu, jamais dans une classe qu'on croit posée) :
 *
 *  1. Le menu Ajustements s'affichait en texte courant (« Balance des couleurs
 *     Inverser Courbes » sur une ligne) : `#ajust .pop-action` n'avait aucune
 *     règle. Mesuré : chaque entrée est une RANGÉE (display block/flex, hauteur
 *     ≥ 32 px, seule sur sa ligne, pleine largeur) et le menu reste JOIGNABLE
 *     (il tient dans la fenêtre, ou il défile — un bas injoignable est un état
 *     sans sortie).
 *  2. Le titre de la clé Actions annonçait « partager (export PNG / JPEG) » :
 *     il doit nommer les onglets RÉELS du hub (lus dans le DOM, jamais
 *     réénumérés — leçon n°79) et rester court.
 *  3. Le Doigt « à venir » était un bouton mort visible : il est MASQUÉ, mais
 *     reste dans le DOM (id conservé), et ses voisins de barre ne bougent pas
 *     d'état (Brosse et Gomme visibles, raccourcis b/e intacts).
 *  4. Le toast et la carte d'ajustement tombaient au même endroit (`top: 52px`
 *     tous deux) : quand les deux sont montrés, AUCUN recouvrement — dans les
 *     deux ordres (toast émis carte ouverte ; toast déjà là quand la carte
 *     s'ouvre), et sur la carte la plus haute (Courbes, Carte de dégradé). Le
 *     toast REVIENT dans sa voie quand la carte se ferme.
 *
 * Deux contre-preuves (leçon n°95) : un toast remis de force à 52 px carte
 * ouverte DOIT être vu en recouvrement ; des entrées de menu remises en ligne
 * par une feuille sabot DOIVENT faire tomber la mesure des rangées.
 *
 *   ENCRE_URL=http://localhost:5192 npm run banc:ui-p0
 */

import { jouer, ouvrir } from './harnais.mjs'

// La fenêtre de Reda (MacBook Air, machine plancher) : c'est là que le menu en
// rangées doit tenir ou défiler, et que la carte la plus haute laisse de la
// place au toast.
const W = 1320, H = 840
const QUERY = process.env.BANC_QUERY ?? '?seed=300'

/** Le toast fond en 0,18 s (`transition: opacity 0.18s`) : on lit après. */
const FONDU_MS = 300

/** Rectangle d'un élément, `null` s'il n'est pas rendu. */
const rect = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s)
  if (el === null) return null
  const r = el.getBoundingClientRect()
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }
}, sel)

/** Aire commune de deux rectangles (0 = aucun recouvrement). */
function recouvrement(a, b) {
  if (a === null || b === null) return 0
  const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left)
  const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
  return dx > 0 && dy > 0 ? Math.round(dx * dy) : 0
}

/** Le toast est-il RÉELLEMENT montré (classe ET opacité rendue) ? */
const toastMontre = (page) => page.evaluate(() => {
  const t = document.getElementById('toast')
  return t.classList.contains('visible') && Number(getComputedStyle(t).opacity) > 0.99
})

/** L'état toast/carte au rendu, d'un seul relevé. */
async function releveToastCarte(page) {
  const carte = await page.evaluate(() => document.getElementById('ajust-barre').classList.contains('ouvert'))
  const t = await rect(page, '#toast')
  const c = await rect(page, '#ajust-barre')
  return {
    carte,
    toast: await toastMontre(page),
    texte: await page.evaluate(() => document.getElementById('toast').textContent.slice(0, 40)),
    tToast: t === null ? null : Math.round(t.top),
    bToast: t === null ? null : Math.round(t.bottom),
    bCarte: c === null ? null : Math.round(c.bottom),
    aire: recouvrement(t, c),
  }
}

/** Ouvre un ajustement par le VRAI chemin : bouton de barre, puis entrée du menu. */
async function ouvrirAjustement(page, effet) {
  await page.click('#btn-ajust')
  await page.waitForTimeout(150)
  await page.click(`#ajust-${effet}`)
  await page.waitForTimeout(FONDU_MS)
  return page.evaluate(() => window.__encre.ajust().actif)
}

/** Mesure des entrées du menu Ajustements, menu OUVERT. */
const mesureMenu = (page) => page.evaluate(() => {
  const pop = document.getElementById('ajust')
  const cs = getComputedStyle(pop)
  const interieur = pop.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
  const entrees = [...pop.querySelectorAll('.pop-action')].map((b) => {
    const r = b.getBoundingClientRect()
    return { id: b.id, display: getComputedStyle(b).display, top: r.top, bottom: r.bottom, h: r.height, w: r.width }
  })
  let seuleSurSaLigne = true
  for (let i = 1; i < entrees.length; i++) {
    if (entrees[i].top < entrees[i - 1].bottom - 0.5) seuleSurSaLigne = false
  }
  const pr = pop.getBoundingClientRect()
  return {
    n: entrees.length,
    displays: [...new Set(entrees.map((e) => e.display))],
    hMin: Math.round(Math.min(...entrees.map((e) => e.h)) * 10) / 10,
    largeurMin: Math.round(Math.min(...entrees.map((e) => e.w) ) / interieur * 100) / 100,
    seuleSurSaLigne,
    popBas: Math.round(pr.bottom),
    fenetre: innerHeight,
    defile: pop.scrollHeight > pop.clientHeight + 1,
    overflowY: cs.overflowY,
  }
})

const sontDesRangees = (m) =>
  m.n === 14 && m.displays.every((d) => d === 'block' || d === 'flex') && m.hMin >= 32 &&
  m.seuleSurSaLigne && m.largeurMin >= 0.95

await jouer('BANC UI P0 — menu Ajustements en rangées, titre d’Actions, Doigt masqué, toast hors de la carte', async (j) => {
  const { page, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
  try {
    await page.waitForTimeout(600)

    /* ── 1. LE MENU AJUSTEMENTS EN RANGÉES ── */
    await page.click('#btn-ajust')
    await page.waitForTimeout(200)
    const menuOuvert = await page.evaluate(() => document.getElementById('ajust').classList.contains('ouvert'))
    const m = await mesureMenu(page)
    j.cas('1a · menu Ajustements : 14 entrées en RANGÉES (block/flex, ≥ 32 px, une par ligne, pleine largeur)',
      '14 · block|flex · h ≥ 32 · seule sur sa ligne · largeur ≥ 95 %',
      { ouvert: menuOuvert, n: m.n, displays: m.displays, hMin: m.hMin, seule: m.seuleSurSaLigne, largeur: m.largeurMin },
      menuOuvert && sontDesRangees(m))
    j.cas('1b · menu Ajustements JOIGNABLE : tient dans la fenêtre, ou défile',
      `bas ≤ ${H} et (pas de débord, ou overflow-y auto|scroll)`,
      { bas: m.popBas, fenetre: m.fenetre, defile: m.defile, overflowY: m.overflowY },
      m.popBas <= m.fenetre && (!m.defile || m.overflowY === 'auto' || m.overflowY === 'scroll'))

    // CONTRE-PREUVE : des entrées remises EN LIGNE par une feuille sabot doivent
    // faire tomber la mesure — sinon elle ne sait pas dire « texte courant ».
    await page.evaluate(() => {
      const s = document.createElement('style')
      s.id = 'sabot-ui-p0'
      s.textContent = '#ajust .pop-action{display:inline !important;width:auto !important;min-height:0 !important;height:auto !important;padding:0 !important;margin:0 !important}'
      document.head.appendChild(s)
    })
    const mSabot = await mesureMenu(page)
    await page.evaluate(() => document.getElementById('sabot-ui-p0')?.remove())
    j.cas('1c · entrées remises en ligne (sabot) : la mesure des rangées TOMBE',
      'rangées = faux', { displays: mSabot.displays, hMin: mSabot.hMin, seule: mSabot.seuleSurSaLigne },
      sontDesRangees(mSabot), { contrePreuve: true })

    // 1d — le séparateur des deux moitiés : un filet de la couleur du THÈME
    // (`--separateur`, lu par une sonde et non recopié), pas le `<hr>` par défaut
    // du navigateur (gris, liseré double en relief, 2 px).
    const sep = await page.evaluate(() => {
      const hr = document.querySelector('#ajust .exp-sep')
      if (hr === null) return null
      const sonde = document.createElement('div')
      sonde.style.color = 'var(--separateur)'
      document.getElementById('ajust').appendChild(sonde)
      const theme = getComputedStyle(sonde).color
      sonde.remove()
      const cs = getComputedStyle(hr)
      return {
        h: hr.getBoundingClientRect().height,
        haut: cs.borderTopColor,
        bas: cs.borderBottomWidth,
        theme,
      }
    })
    j.cas('1d · séparateur du menu : un filet ≤ 2 px à la couleur du thème, sans liseré bas',
      'h ≤ 2 · border-top = --separateur · border-bottom 0', sep,
      sep !== null && sep.h <= 2 && sep.haut === sep.theme && sep.bas === '0px')

    // 1e — aucune apostrophe manquante dans les infobulles du menu et de la carte
    // (« pixels d écran », « l encre »…). Le détecteur : une lettre élidable
    // seule (d, l, n, s, j, m, t, c, qu) suivie d'une espace et d'une voyelle.
    const ELISION = /(^|[\s«(—])(?:[dlnsjmtc]|qu) [aeiouyéèêàâîôûh]/i
    const titres = await page.evaluate(() =>
      [...document.querySelectorAll('#ajust [title], #ajust-barre [title]')].map((e) => e.title))
    const fautifs = titres.filter((t) => ELISION.test(t))
    j.cas('1e · infobulles du menu Ajustements et de sa carte : aucune apostrophe manquante',
      `0 fautif sur ${titres.length}`, { fautifs }, titres.length > 0 && fautifs.length === 0)
    // CONTRE-PREUVE : le détecteur doit VOIR une élision manquante connue.
    j.cas('1f · « rayon en pixels d écran » (sabot) : le détecteur la VOIT',
      'aucune élision manquante', 'pixels d écran', !ELISION.test('pixels d écran'), { contrePreuve: true })
    await page.click('#btn-ajust') // referme le menu par son bouton
    await page.waitForTimeout(150)

    /* ── 2. LE TITRE D'ACTIONS ── */
    const act = await page.evaluate(() => ({
      titre: document.getElementById('btn-actions').title,
      onglets: [...document.querySelectorAll('#actions [role="tab"]')].map((t) => t.textContent.trim().toLowerCase()),
    }))
    const titreBas = act.titre.toLowerCase()
    const manque = act.onglets.filter((o) => !titreBas.includes(o))
    j.cas('2 · titre de la clé Actions : nomme les onglets réels du hub, court, plus d’« export PNG / JPEG »',
      `contient ${act.onglets.join(', ')} · ≤ 80 car. · sans « PNG / JPEG »`,
      { titre: act.titre, manque },
      manque.length === 0 && act.titre.length <= 80 && !act.titre.includes('PNG / JPEG'))

    /* ── 3. LE DOIGT MASQUÉ, SES VOISINS INTACTS ── */
    const doigt = await page.evaluate(() => {
      const d = document.getElementById('btn-doigt')
      const vu = (id) => {
        const r = document.getElementById(id).getBoundingClientRect()
        return r.width > 0 && r.height > 0 ? { l: Math.round(r.left), r: Math.round(r.right) } : null
      }
      return {
        present: d !== null,
        rendu: d === null ? null : d.getBoundingClientRect().width > 0 || getComputedStyle(d).display !== 'none',
        brosse: vu('btn-brosse'),
        gomme: vu('btn-gomme'),
      }
    })
    j.cas('3a · Doigt : présent dans le DOM, NON rendu',
      'présent, non rendu', { present: doigt.present, rendu: doigt.rendu }, doigt.present && doigt.rendu === false)
    j.cas('3b · Brosse et Gomme toujours visibles, sans chevauchement',
      'deux boutons rendus, disjoints', { brosse: doigt.brosse, gomme: doigt.gomme },
      doigt.brosse !== null && doigt.gomme !== null && (doigt.brosse.r <= doigt.gomme.l || doigt.gomme.r <= doigt.brosse.l))
    await page.keyboard.press('e')
    await page.waitForTimeout(120)
    const eGomme = await page.evaluate(() => document.getElementById('btn-gomme').classList.contains('actif'))
    await page.keyboard.press('b')
    await page.waitForTimeout(120)
    const bBrosse = await page.evaluate(() => document.getElementById('btn-brosse').classList.contains('actif'))
    j.cas('3c · raccourcis de la zone intacts : e → Gomme, b → Brosse',
      'gomme puis brosse allumées', { e: eGomme, b: bBrosse }, eGomme && bBrosse)

    /* ── 4. LE TOAST HORS DE LA CARTE D'AJUSTEMENT ── */
    // 4a — toast émis CARTE OUVERTE (le vrai déclencheur : retaper la baguette).
    const hsb = await ouvrirAjustement(page, 'hsb')
    await page.click('#btn-ajust') // « Ajustement en cours — Appliquer, Annuler ou Échap »
    await page.waitForTimeout(FONDU_MS)
    const r4a = await releveToastCarte(page)
    j.cas('4a · Teinte ouverte, baguette retapée : le toast est MONTRÉ et ne recouvre pas la carte',
      'carte ouverte · toast montré · aire commune 0',
      { hsb, ...r4a }, hsb && r4a.carte && r4a.toast && r4a.aire === 0)

    // CONTRE-PREUVE : le toast remis de force dans la voie haute (52 px) doit
    // être vu EN RECOUVREMENT — sinon l'instrument ne sait pas dire « dessus ».
    const avantSabot = await page.evaluate(() => document.getElementById('toast').style.top)
    await page.evaluate(() => { document.getElementById('toast').style.top = '52px' })
    const rSabot = await releveToastCarte(page)
    await page.evaluate((v) => { document.getElementById('toast').style.top = v }, avantSabot)
    j.cas('4b · toast forcé à 52 px carte ouverte (sabot) : le recouvrement est VU',
      'aire commune 0', { aire: rSabot.aire }, rSabot.aire === 0, { contrePreuve: true })

    await page.keyboard.press('Escape') // ferme la carte (annule)
    await page.waitForTimeout(FONDU_MS)

    // 4c — l'ordre INVERSE : un toast déjà affiché quand la carte (la plus haute :
    // Courbes) s'ouvre. ⇧R sur un canevas droit parle (« déjà droit »).
    await page.keyboard.press('Shift+R')
    await page.waitForTimeout(120)
    const curves = await ouvrirAjustement(page, 'curves')
    const r4c = await releveToastCarte(page)
    j.cas('4c · toast déjà montré quand Courbes s’ouvre : il ne recouvre pas la carte',
      'carte ouverte · toast montré · aire commune 0',
      { curves, ...r4c }, curves && r4c.carte && r4c.toast && r4c.aire === 0)

    // 4d — sur les deux cartes les plus hautes, le toast émis reste DANS la fenêtre.
    for (const effet of ['curves', 'gradient']) {
      if (effet !== 'curves') {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(FONDU_MS)
        await ouvrirAjustement(page, effet)
      }
      await page.click('#btn-ajust')
      await page.waitForTimeout(FONDU_MS)
      const r = await releveToastCarte(page)
      j.cas(`4d · ${effet} ouvert, baguette retapée : toast montré, hors de la carte, dans la fenêtre`,
        `aire 0 · bas du toast ≤ ${H}`, r, r.carte && r.toast && r.aire === 0 && r.bToast !== null && r.bToast <= H)
    }

    // 4e — la carte fermée, le toast REVIENT dans sa voie (52 px sous la barre).
    await page.keyboard.press('Escape')
    await page.waitForTimeout(FONDU_MS)
    await page.keyboard.press('Shift+R')
    await page.waitForTimeout(FONDU_MS)
    const r4e = await releveToastCarte(page)
    j.cas('4e · carte fermée : le toast est de retour dans la voie haute (≈ 52 px)',
      'carte fermée · toast montré · haut ∈ [48, 56]', r4e,
      !r4e.carte && r4e.toast && r4e.tToast !== null && r4e.tToast >= 48 && r4e.tToast <= 56)

    /* ── 5. ZÉRO ERREUR DE PAGE ── */
    j.cas('5 · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
