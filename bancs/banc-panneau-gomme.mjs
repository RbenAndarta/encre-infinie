/**
 * BANC DU PANNEAU DE LA GOMME (bloc 7, TG) — sous la gomme, la bibliothèque
 * devient SON panneau : titre « Gomme », pastille et pointe sur la Gomme seule,
 * aucune carte de brosse (un tap n'y fait plus quitter la gomme), un bandeau
 * « Pixel | Trait entier » + le résumé « portée · échelle › » qui ouvre le
 * Studio sur sa section Gomme, où Portée et Échelle vivent désormais
 * (`docs/ui-procreate/1-brosses-studio-gomme.md` § C).
 *
 * Par les vrais contrôles, Chrome headless, lu AU RENDU et au DOCUMENT :
 *  (T) TITRE — « Gomme » sous la gomme, « Bibliothèque » sous une brosse ;
 *  (P) PASTILLE — panneau ouvert sous la gomme : la Gomme seule porte `.ouvert`,
 *      la Brosse n'est ni ouverte ni active, la pointe vise la Gomme ; un
 *      changement d'outil panneau ouvert (`p`, `e`) la déplace ;
 *  (C) PIÈGE — CHAQUE bouton visible du panneau, tapé à la souris, laisse
 *      l'outil sur la gomme ; la carte Gomme est seule de son rayon (« Gomme »,
 *      ouvert), active, son trait peint, et la retoucher ouvre le Studio.
 *      Depuis la bibliothèque PARTAGÉE (bloc 7, gomme comme Procreate), les
 *      familles de brosses se montrent aussi sous la gomme : une carte y donne
 *      sa forme à la gomme sans changer d'outil (`banc:gomme-bibliotheque`) ;
 *  (S) SEGMENTÉ — « Trait entier » puis « Pixel », choisis au bandeau, agissent
 *      sur le DOCUMENT : le même coup de gomme retire le trait entier, puis
 *      n'efface qu'au passage (le trait reste vivant, son bout reste encré) ;
 *  (R) RÉSUMÉ — il ouvre le Studio sur la section Gomme même quand le Studio
 *      avait été laissé ailleurs, ferme le panneau, et reflète Portée et
 *      Échelle réglées au Studio ;
 *  (E) ÉCHELLE ATTÉNUÉE sous « Pixel » — au Studio (rangée `hors-outil`,
 *      opacité 0,45, boutons inertes : un clic ne change rien) et dans le
 *      résumé ; pleine sous « Trait entier » ;
 *  (A) ANNULER du Studio rend portée et échelle ;
 *  (X) SORTIES — Échap, un tap sur la toile (qui ne gomme rien), un second tap
 *      sur la Gomme : panneau fermé, aucune pastille laissée ;
 *  (K) PERSISTANCE — portée, échelle ET mode (persisté depuis le bloc 7, gomme
 *      comme Procreate) reviennent au rechargement (résumé, Studio, segmenté) ;
 *  (F) FONCTIONS GARDÉES — taille de la gomme (barre latérale), Mémoire au
 *      Studio › Propriétés, pipette (carré) ;
 *  (D) DOIGT — `#btn-doigt` n'est pas rendu (déjà masqué avant TG) ;
 *  (G) PASSAGES brosse ↔ gomme — le segmenté juste quand le mode a changé hors
 *      gomme ; l'Échelle atténuée ne se change pas au clic (garde `disabled`) ;
 *      un menu de carte ou un appui long en cours ne survit pas au passage ;
 *      une carte de brosse atteinte au clavier (Tab/↓) et validée (Entrée) ne
 *      fait pas quitter la gomme ; le focus est rendu à la carte Gomme puis à
 *      la carte active ; au retour, vignettes peintes ;
 *  (H) HAUTEUR — 1320×840 et 1470×800 : le panneau tient, bandeau ≈ 44 px.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : le titre lu sous une
 * brosse ; la pastille lue sous une brosse ; un tap sur une carte inactive
 * sous une brosse change bien l'outil ; l'effet « trait entier » attendu sous
 * « Pixel » ; le résumé lu contre l'état opposé ; l'atténuation lue sous
 * « Trait entier » ; le panneau poussé hors de la fenêtre.
 *
 * ROUGE SUR LA BASE (2e62763) : titre « Bibliothèque », Brosse allumée, cartes
 * de brosses tapables, pas de bandeau, Portée/Échelle dans le popover.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296/ npm run banc:panneau-gomme
 *   ENCRE_CAPTURES=dossier …   captures (panneau aux deux tailles, Studio)
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { mkdirSync } from 'node:fs'
import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-panneau-gomme')
if (new URL(BASE).port === '7331') throw new Error('banc-panneau-gomme : port protégé')
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })
const MARGE = 8
const TITRE_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'
const TITRE_TRAIT = 'Retire le trait entier touché (gomme vectorielle)'

/* ─────────────────────────── outillage ─────────────────────────── */

const rendu = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    return el !== null && el.getClientRects().length > 0
  }, sel)
const panneauOuvert = (page) => page.evaluate(() => document.getElementById('brosses')?.classList.contains('ouvert') ?? false)
const studioOuvert = (page) => page.evaluate(() => document.getElementById('studio')?.classList.contains('ouvert') ?? false)

/** La gomme ACTIVE, son panneau ouvert (second tap, le geste Procreate). */
async function ouvrirPanneauGomme(page) {
  if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') {
    await page.click('#btn-gomme')
    await page.waitForTimeout(120)
  }
  for (let i = 0; i < 3 && !(await panneauOuvert(page)); i++) {
    await page.click('#btn-gomme')
    await page.waitForTimeout(150)
  }
  if (!(await panneauOuvert(page))) throw new Error('le panneau de la gomme ne s’ouvre pas')
  await frame(page, 2)
}
async function fermerPanneau(page) {
  if (await panneauOuvert(page)) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(120)
  }
}
async function terminerStudio(page) {
  if (await studioOuvert(page)) {
    await page.click('#studio-fermer')
    await page.waitForTimeout(150)
  }
}

/** Ce que le panneau montre, lu au rendu. */
const lirePanneau = (page) =>
  page.evaluate(() => {
    const vu = (e) => e !== null && e.getClientRects().length > 0
    const p = document.getElementById('brosses')
    const boite = (e) => {
      if (!vu(e)) return null
      const r = e.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }
    }
    const pointe = parseFloat(getComputedStyle(p).getPropertyValue('--pointe-x'))
    const pb = p.getBoundingClientRect()
    const centre = (id) => {
      const r = document.getElementById(id).getBoundingClientRect()
      return r.x + r.width / 2
    }
    return {
      ouvert: p.classList.contains('ouvert'),
      titre: document.getElementById('bib-titre')?.textContent ?? null,
      outil: window.__encre.tools.tool,
      brosseOuverte: document.getElementById('btn-brosse').classList.contains('ouvert'),
      brosseActive: document.getElementById('btn-brosse').classList.contains('actif'),
      gommeOuverte: document.getElementById('btn-gomme').classList.contains('ouvert'),
      // La pointe (16 px de large) : son milieu, en px écran, contre le milieu des boutons.
      pointeX: Number.isFinite(pointe) ? pb.x + pointe + 8 : null,
      gommeX: centre('btn-gomme'),
      brosseX: centre('btn-brosse'),
      cartesBrosse: [...p.querySelectorAll('.grille button')].filter(vu).length,
      famillesBrosse: [...p.querySelectorAll('[role="tab"]')].filter(vu).length,
      carteGomme: vu(document.getElementById('bib-carte-gomme')),
      carteGommeActive: document.getElementById('bib-carte-gomme')?.classList.contains('actif') ?? false,
      bandeau: boite(document.getElementById('bib-gomme-bandeau')),
      resume: (document.getElementById('bib-studio-gomme')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      panneau: boite(p),
      carte: boite(document.getElementById('bib-carte-gomme')),
      page: document.scrollingElement.scrollTop,
    }
  })

/** L'encre de la toile de la carte Gomme (pixels d'alpha ≥ 40). */
const encreCarteGomme = (page) =>
  page.evaluate(() => {
    const c = document.querySelector('#bib-carte-gomme canvas')
    if (!c || c.width < 1 || c.height < 1) return 0
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let i = 3; i < d.length; i += 4) if (d[i] >= 40) n++
    return n
  })

/** Section qui jette = un KO nommé (la base n'a pas les contrôles), pas la fin du banc. */
async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

const vivants = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.id))
const pick = (page, x, y) => page.evaluate(([x, y]) => window.__encre.pick(x, y), [x, y])
/** De l'ENCRE au composite : un pixel couvert et sombre (le papier n'est pas
 * dans la scène, `pick` y rend un alpha nul). */
const encre = (px) => px[3] > 0 && px[0] < 160 && px[1] < 160 && px[2] < 160

/** Un trait horizontal au pinceau ; rend son id. */
async function tracer(page, cdp, y) {
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 14)
  const avant = await vivants(page)
  const pts = segment(300, y, 900, y, 30, 0.85)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
  const nes = (await vivants(page)).filter((i) => !avant.includes(i))
  if (nes.length !== 1) throw new Error(`prémisse : ${nes.length} trait(s) créé(s) au lieu d'un`)
  return nes[0]
}

/** Choisit le mode AU BANDEAU (le contrôle sous test), panneau ouvert puis refermé
 * par le même bouton. Rend le mode lu au modèle. */
async function modeAuBandeau(page, titre) {
  await ouvrirPanneauGomme(page)
  const sel = `#bib-gomme-bandeau button[title="${titre}"]`
  if (!(await rendu(page, sel))) throw new Error('segmenté du bandeau absent')
  await page.click(sel)
  await page.waitForTimeout(100)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
  return page.evaluate(() => window.__encre.tools.eraserMode)
}

/** Un coup de gomme vertical qui croise le trait à x = 330. */
async function gommer(page, cdp, y) {
  const pts = segment(330, y - 40, 330, y + 40, 20, 0.85)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`la gomme ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 6)
}

/** Clique un segment du Studio par son libellé exact (section affichée). */
async function segmentStudio(page, texte) {
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll('#studio-reglages button')].find((x) => x.textContent.trim() === t && x.getClientRects().length > 0)
    if (!b) return false
    b.setAttribute('data-banc-seg', t)
    return true
  }, texte)
  if (!ok) throw new Error(`segment « ${texte} » absent du Studio`)
  await page.click(`[data-banc-seg="${texte}"]`, { force: true })
  await page.waitForTimeout(100)
}

/** Ce que la section Gomme du Studio montre de l'échelle, au rendu. */
const lireEchelleStudio = (page) =>
  page.evaluate(() => {
    const b = document.getElementById('btn-gomme-echelle-cette')
    const dansStudio = b !== null && b.closest('#studio') !== null
    const rangee = b?.closest('.reglage') ?? null
    return {
      dansStudio,
      rendu: b !== null && b.getClientRects().length > 0,
      retrait: rangee?.classList.contains('hors-outil') ?? null,
      opacite: rangee === null ? null : Number(getComputedStyle(rangee).opacity),
      inertes: rangee === null ? null : [...rangee.querySelectorAll('button')].every((x) => x.disabled),
      section: document.querySelector('#studio-sections [aria-selected="true"]')?.dataset.section ?? null,
    }
  })

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('PANNEAU DE LA GOMME (bloc 7, TG)', async (j) => {
  /* ───────── (T) (P) (C) (H) — deux tailles ───────── */
  for (const [w, h] of [[1320, 840], [1470, 800]]) {
    const s = await ouvrir({ base: BASE, w, h, query: '?seed=1' })
    const { page, erreurs } = s
    const tag = `${w}×${h}`
    try {
      await section(j, `(T)(P)(H) ${tag}`, async () => {
        await ouvrirPanneauGomme(page)
        const e = await lirePanneau(page)
        j.cas(`(T) ${tag} — sous la gomme, le panneau s'appelle « Gomme »`, 'Gomme', e.titre, e.titre === 'Gomme')
        j.cas(`(P) ${tag} — la Gomme SEULE porte la pastille ; la Brosse ni ouverte ni active ; la pointe vise la Gomme`,
          'gomme ouverte · brosse éteinte · |pointe − gomme| ≤ 6 px',
          { gomme: e.gommeOuverte, brosseOuverte: e.brosseOuverte, brosseActive: e.brosseActive, pointe: e.pointeX, gomme_x: e.gommeX },
          e.gommeOuverte && !e.brosseOuverte && !e.brosseActive && e.pointeX !== null && Math.abs(e.pointeX - e.gommeX) <= 6)
        const dedans = e.panneau !== null && e.panneau.x >= MARGE - 0.5 && e.panneau.y >= 0 && e.panneau.r <= w - MARGE + 0.5 && e.panneau.b <= h - MARGE + 0.5
        j.cas(`(H) ${tag} — le panneau tient dans la fenêtre, bandeau de ~44 px, carte Gomme entière dedans, page immobile`,
          `dans ${w}×${h} · bandeau 40-48 px · carte dans le panneau`, { panneau: e.panneau, bandeau: e.bandeau?.h ?? null, carte: e.carte },
          dedans && e.bandeau !== null && e.bandeau.h >= 40 && e.bandeau.h <= 48 && e.carte !== null && e.carte.b <= e.panneau.b + 0.5 && e.page === 0)
        if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/panneau-gomme-${w}x${h}.png` })
        if (w === 1320) {
          await page.evaluate(() => { document.getElementById('brosses').style.top = `${innerHeight - 60}px` })
          const cp = await lirePanneau(page)
          j.cas('(H) contre-preuve — le panneau poussé vers le bas sort de la fenêtre', 'doit tomber', cp.panneau,
            cp.panneau !== null && cp.panneau.b <= h - MARGE + 0.5, { contrePreuve: true })
          await page.evaluate(() => { document.getElementById('brosses').style.top = '' })
        }
        await fermerPanneau(page)
      })
    } finally {
      if (erreurs.length) j.cas(`${tag} — aucune erreur de page`, '0', erreurs.slice(0, 2).join(' | '), false)
      await s.fermer()
    }
  }

  const s = await ouvrir({ base: BASE, w: 1320, h: 840, query: '?seed=1' })
  const { page, cdp, erreurs } = s
  try {
    await section(j, '(T)(P) contre-preuves et changement d’outil', async () => {
      await choisirOutil(page, 'stylo')
      for (let i = 0; i < 3 && !(await panneauOuvert(page)); i++) {
        await page.click('#btn-brosse')
        await page.waitForTimeout(150)
      }
      const b = await lirePanneau(page)
      j.cas('(T) contre-preuve — le titre lu sous une brosse n’est pas « Gomme »', 'doit tomber', b.titre, b.titre === 'Gomme', { contrePreuve: true })
      j.cas('(P) contre-preuve — sous une brosse, la Gomme ne porte pas la pastille', 'doit tomber',
        { gomme: b.gommeOuverte, brosse: b.brosseOuverte }, b.gommeOuverte && !b.brosseOuverte, { contrePreuve: true })
      // Panneau ouvert, l'outil change au clavier : la pastille et la pointe suivent.
      await page.keyboard.press('e')
      await page.waitForTimeout(250)
      await frame(page, 2)
      const g = await lirePanneau(page)
      await page.keyboard.press('p')
      await page.waitForTimeout(250)
      await frame(page, 2)
      const p2 = await lirePanneau(page)
      j.cas('(P) panneau ouvert, `e` puis `p` : la pastille, la pointe et le titre suivent l’outil (Gomme, puis Brosse)',
        'e → gomme seule, « Gomme » · p → brosse seule, « Bibliothèque »',
        { e: [g.ouvert, g.gommeOuverte, g.brosseOuverte, g.titre, Math.round(g.pointeX - g.gommeX)], p: [p2.ouvert, p2.gommeOuverte, p2.brosseOuverte, p2.titre, Math.round(p2.pointeX - p2.brosseX)] },
        g.ouvert && g.gommeOuverte && !g.brosseOuverte && g.titre === 'Gomme' && Math.abs(g.pointeX - g.gommeX) <= 6 &&
          p2.ouvert && !p2.gommeOuverte && p2.brosseOuverte && p2.titre === 'Bibliothèque' && Math.abs(p2.pointeX - p2.brosseX) <= 6)
      // Contre-preuve du piège : sous une brosse, un tap sur une carte inactive CHANGE l'outil
      // — la mesure « l'outil n'a pas bougé » sait donc dire non.
      await page.click('#brosses .grille button[title="Stylo bille"]')
      await page.waitForTimeout(200)
      const apres = await page.evaluate(() => window.__encre.tools.tool)
      j.cas('(C) contre-preuve — sous une brosse, un tap sur une carte inactive change bien l’outil', 'doit tomber', apres, apres === 'pen', { contrePreuve: true })
      await page.click('#brosses .grille button[title="Stylo (p)"]')
      await page.waitForTimeout(120)
      await fermerPanneau(page)
    })

    await section(j, '(C)', async () => {
      await ouvrirPanneauGomme(page)
      const e = await lirePanneau(page)
      await page.waitForTimeout(200)
      const encre = await encreCarteGomme(page)
      // Bloc 7 (gomme comme Procreate) : les familles de brosses se montrent sous
      // la gomme ; le rayon « Gomme » ouvert ne montre QUE la carte Gomme.
      j.cas('(C) sous la gomme : le rayon « Gomme » ouvert, la carte Gomme seule de la liste, active, son trait peint ; les familles de brosses à côté',
        '1 carte (Gomme) · ≥ 5 familles · carte Gomme active · encre > 0',
        { cartesBrosse: e.cartesBrosse, famillesBrosse: e.famillesBrosse, carteGomme: e.carteGomme, active: e.carteGommeActive, encre },
        e.cartesBrosse === 1 && e.famillesBrosse >= 5 && e.carteGomme && e.carteGommeActive && encre > 0)
      // CHAQUE bouton visible du panneau, tapé à la souris : l'outil reste la gomme.
      // Énumérés à NEUF avant chaque tap (le i-ème bouton visible du moment) : un
      // tap peut changer ce qui se montre (une famille cache les cartes d'une
      // autre), et une liste figée sauterait justement les cartes.
      const quittes = []
      const lus = []
      for (let i = 0; i < 12; i++) {
        await ouvrirPanneauGomme(page)
        const nom = await page.evaluate((i) => {
          const bs = [...document.querySelectorAll('#brosses button')].filter((x) => x.getClientRects().length > 0)
          for (const b of document.querySelectorAll('[data-banc-tap]')) b.removeAttribute('data-banc-tap')
          const b = bs[i]
          if (b === undefined) return null
          b.setAttribute('data-banc-tap', '1')
          return (b.title || b.textContent).trim().slice(0, 40)
        }, i)
        if (nom === null) break
        const sel = '#brosses [data-banc-tap="1"]'
        await page.click(sel)
        await page.waitForTimeout(200)
        const t = await page.evaluate(() => window.__encre.tools.tool)
        lus.push(nom)
        if (t !== 'eraser') {
          quittes.push(`${nom} → ${t}`)
          await page.click('#btn-gomme')
          await page.waitForTimeout(120)
        }
        await terminerStudio(page)
      }
      j.cas('(C) PIÈGE RETIRÉ — chaque bouton visible du panneau (12 au plus), tapé : l’outil reste la gomme',
        '0 sortie', quittes.length ? quittes.slice(0, 3).join(' | ') : `0 / ${lus.length} (${lus.join(', ')})`,
        quittes.length === 0 && lus.length >= 3)
      // Retoucher la carte active = le Studio (convention de TL). Les taps ont pu
      // ouvrir une famille et donner une forme à la gomme : la carte Gomme est
      // rendue active, son rayon rouvert.
      await page.evaluate(() => window.__encre.tools.setEraserBrush?.(null))
      await ouvrirPanneauGomme(page)
      if (await rendu(page, '#bib-rayon-gomme')) {
        await page.click('#bib-rayon-gomme')
        await page.waitForTimeout(120)
      }
      if (!(await rendu(page, '#bib-carte-gomme'))) throw new Error('carte Gomme absente')
      await page.click('#bib-carte-gomme')
      await page.waitForTimeout(250)
      const st = await page.evaluate(() => ({ studio: document.getElementById('studio').classList.contains('ouvert'), outil: window.__encre.tools.tool }))
      j.cas('(C) un tap sur la carte Gomme ouvre le Studio de la gomme', 'Studio ouvert · eraser', st, st.studio && st.outil === 'eraser')
      if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/studio-depuis-carte.png` })
      await terminerStudio(page)
      // Remise du mode (les taps du bandeau ont pu le changer).
      await page.evaluate(() => window.__encre.tools.setEraserMode('pixel'))
    })

    await section(j, '(S)', async () => {
      const a = await tracer(page, cdp, 300)
      const mT = await modeAuBandeau(page, TITRE_TRAIT)
      await gommer(page, cdp, 300)
      const v1 = await vivants(page)
      const boutA = await pick(page, 850, 300)
      j.cas('(S) « Trait entier » choisi AU BANDEAU : le coup de gomme RETIRE le trait entier (document, et plus d’encre au bout)',
        'mode stroke · trait mort · bout sans encre', { mode: mT, vivant: v1.includes(a), bout: boutA }, mT === 'stroke' && !v1.includes(a) && !encre(boutA))
      const b = await tracer(page, cdp, 500)
      const mP = await modeAuBandeau(page, TITRE_PIXEL)
      const premisse = await pick(page, 330, 500)
      if (!encre(premisse)) throw new Error(`prémisse : pas d'encre au croisement avant la gomme (${premisse})`)
      await gommer(page, cdp, 500)
      // La gomme pixel DÉCOUPE le trait (gomme destructive) : son id peut mourir
      // au profit de morceaux — la vérité est l'encre, au croisement et au bout.
      const croise = await pick(page, 330, 500)
      const bout = await pick(page, 850, 500)
      const avantB = await pick(page, 600, 500)
      j.cas('(S) « Pixel » choisi AU BANDEAU : le trait n’est effacé qu’AU PASSAGE (rien sous la gomme, encre au milieu et au bout)',
        'mode pixel · croisement sans encre · milieu et bout encrés', { mode: mP, trait: b, croise, milieu: avantB, bout },
        mP === 'pixel' && !encre(croise) && encre(avantB) && encre(bout))
      j.cas('(S) contre-preuve — sous « Pixel », l’effet « trait entier » (plus d’encre au bout) est attendu', 'doit tomber', { bout }, !encre(bout), { contrePreuve: true })
    })

    await section(j, '(R)(E)(A)', async () => {
      // Le Studio laissé AILLEURS que sur la section Gomme.
      await ouvrirPanneauGomme(page)
      await page.click('#bib-carte-gomme')
      await page.waitForTimeout(250)
      await page.click('#studio-sections [data-section="stabilisation"]')
      await page.waitForTimeout(100)
      await terminerStudio(page)
      await ouvrirPanneauGomme(page)
      await page.click('#bib-studio-gomme')
      await page.waitForTimeout(250)
      const r = await page.evaluate(() => ({
        studio: document.getElementById('studio').classList.contains('ouvert'),
        section: document.querySelector('#studio-sections [aria-selected="true"]')?.dataset.section ?? null,
        panneau: document.getElementById('brosses').classList.contains('ouvert'),
      }))
      j.cas('(R) le résumé ouvre le Studio SUR LA SECTION GOMME (laissé sur Stabilisation), et ferme le panneau',
        'Studio ouvert · section gomme · panneau fermé', r, r.studio && r.section === 'gomme' && !r.panneau)
      if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/studio-section-gomme-pixel.png` })

      // (E) sous Pixel : l'échelle atténuée et inerte.
      const e0 = await lireEchelleStudio(page)
      const ech0 = await page.evaluate(() => window.__encre.tools.eraserEchelle)
      await page.click('#btn-gomme-echelle-cette', { force: true }).catch(() => {})
      await page.waitForTimeout(100)
      const ech1 = await page.evaluate(() => window.__encre.tools.eraserEchelle)
      j.cas('(E) Studio › Gomme, sous « Pixel » : l’Échelle est ATTÉNUÉE (0,45) et inerte — un clic ne change rien',
        'dans le Studio · hors-outil · 0,45 · boutons inertes · modèle inchangé', { ...e0, avant: ech0, apres: ech1 },
        e0.dansStudio && e0.rendu && e0.retrait === true && Math.abs(e0.opacite - 0.45) < 0.01 && e0.inertes === true && ech0 === ech1)

      // Trait entier, puis Tous les calques et Cette échelle — au Studio.
      await segmentStudio(page, 'Trait entier')
      const e1 = await lireEchelleStudio(page)
      j.cas('(E) sous « Trait entier », l’Échelle est pleine et vivante', 'opacité 1 · boutons actifs', e1,
        e1.retrait === false && e1.opacite === 1 && e1.inertes === false)
      j.cas('(E) contre-preuve — sous « Trait entier », l’atténuation est attendue', 'doit tomber', e1, e1.retrait === true && e1.inertes === true, { contrePreuve: true })
      await segmentStudio(page, 'Tous les calques')
      await page.click('#btn-gomme-echelle-cette')
      await page.waitForTimeout(100)
      const m = await page.evaluate(() => ({ tous: window.__encre.tools.eraserAllLayers, cette: window.__encre.tools.eraserEchelle, mode: window.__encre.tools.eraserMode }))
      j.cas('(R) Studio › Gomme : Portée « Tous les calques » et Échelle « Cette échelle » RÈGLENT le modèle', 'tous · cette · stroke', m,
        m.tous === true && m.cette === true && m.mode === 'stroke')
      if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/studio-section-gomme-trait.png` })
      await terminerStudio(page)
      await ouvrirPanneauGomme(page)
      const p1 = await lirePanneau(page)
      j.cas('(R) le résumé du panneau REFLÈTE le Studio', 'Tous les calques · cette échelle ›', p1.resume, p1.resume === 'Tous les calques · cette échelle ›')
      if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/panneau-gomme-tous-cette.png` })
      j.cas('(R) contre-preuve — le résumé lu contre l’état opposé', 'doit tomber', p1.resume, p1.resume === 'Calque actif · toutes échelles ›', { contrePreuve: true })
      // (E) le résumé atténue l'échelle sous Pixel, pas sous Trait entier.
      const att = () => page.evaluate(() => {
        const sp = document.querySelector('#bib-studio-gomme span:nth-child(3)')
        return sp === null ? null : Number(getComputedStyle(sp).opacity)
      })
      const oTrait = await att()
      await page.click(`#bib-gomme-bandeau button[title="${TITRE_PIXEL}"]`)
      await page.waitForTimeout(100)
      const oPixel = await att()
      j.cas('(E) le résumé atténue l’échelle sous « Pixel » (0,45), pas sous « Trait entier »', 'trait 1 · pixel 0,45', { oTrait, oPixel },
        oTrait === 1 && oPixel !== null && Math.abs(oPixel - 0.45) < 0.01)
      await fermerPanneau(page)

      // (A) Annuler du Studio rend portée et échelle.
      await ouvrirPanneauGomme(page)
      await page.click('#bib-studio-gomme')
      await page.waitForTimeout(250)
      await segmentStudio(page, 'Trait entier')
      await segmentStudio(page, 'Calque actif')
      await page.click('#btn-gomme-echelle-toutes')
      await page.waitForTimeout(80)
      const mid = await page.evaluate(() => ({ tous: window.__encre.tools.eraserAllLayers, cette: window.__encre.tools.eraserEchelle }))
      await page.click('#studio-annuler')
      await page.waitForTimeout(150)
      const fin = await page.evaluate(() => ({ tous: window.__encre.tools.eraserAllLayers, cette: window.__encre.tools.eraserEchelle, mode: window.__encre.tools.eraserMode }))
      j.cas('(A) « Annuler » du Studio rend la portée et l’échelle de l’ouverture', 'pendant actif/toutes → rendu tous/cette · pixel',
        { mid, fin }, mid.tous === false && mid.cette === false && fin.tous === true && fin.cette === true && fin.mode === 'pixel')
    })

    /* ───────── (G) LES PASSAGES brosse ↔ gomme (correctifs de garde TG) ─────────
     * Une section par cas : sur la base, l'exception de l'un ne tait pas les autres. */
    const outil = () => page.evaluate(() => window.__encre.tools.tool)
    const menuOuvert = () => page.evaluate(() => document.getElementById('bib-menu')?.hidden === false)
    const flou = () => page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined))
    const panneauBrosse = async () => {
      await fermerPanneau(page)
      await choisirOutil(page, 'stylo')
      for (let i = 0; i < 3 && !(await panneauOuvert(page)); i++) {
        await page.click('#btn-brosse')
        await page.waitForTimeout(150)
      }
      if (!(await panneauOuvert(page))) throw new Error('la bibliothèque ne s’ouvre pas')
      await frame(page, 2)
    }

    // (e) Le mode passé à « trait » HORS gomme (API) : le segmenté le dit dès le premier passage.
    await section(j, '(G-e)', async () => {
      await fermerPanneau(page)
      await choisirOutil(page, 'stylo')
      await page.evaluate(() => window.__encre.tools.setEraserMode('stroke'))
      await flou()
      await page.keyboard.press('e')
      await page.waitForTimeout(150)
      await ouvrirPanneauGomme(page)
      const seg = await page.evaluate(() => {
        const bs = [...document.querySelectorAll('#bib-gomme-bandeau .segmente button')]
        return bs.map((b) => ({ t: b.textContent.trim(), presse: b.getAttribute('aria-pressed'), fond: getComputedStyle(b).backgroundColor }))
      })
      const tr = seg.find((x) => x.t === 'Trait entier')
      const px = seg.find((x) => x.t === 'Pixel')
      j.cas('(G-e) mode passé à « trait » hors gomme, puis `e` : « Trait entier » allumé (attribut ET fond), « Pixel » éteint',
        'Trait entier pressé, fond ≠ Pixel · Pixel non pressé', seg,
        tr !== undefined && px !== undefined && tr.presse === 'true' && px.presse === 'false' && tr.fond !== px.fond)
      await page.evaluate(() => window.__encre.tools.setEraserMode('pixel'))
      await fermerPanneau(page)
    })

    // (garde disabled) Sous « Pixel », un clic sur « Cette échelle » atténuée ne change RIEN — là où vit la rangée.
    await section(j, '(G) garde disabled', async () => {
      await ouvrirPanneauGomme(page)
      const auStudio = await page.evaluate(() => document.getElementById('btn-gomme-echelle-cette')?.closest('#studio') != null)
      if (auStudio) {
        await page.click('#bib-studio-gomme')
        await page.waitForTimeout(250)
      }
      const e0 = await page.evaluate(() => ({ cette: window.__encre.tools.eraserEchelle, dis: document.getElementById('btn-gomme-echelle-cette')?.disabled ?? null }))
      await page.click('#btn-gomme-echelle-cette', { force: true })
      await page.waitForTimeout(120)
      const e1 = await page.evaluate(() => window.__encre.tools.eraserEchelle)
      j.cas('(G) sous « Pixel », un clic sur l’Échelle atténuée (bouton `disabled`) ne la change pas',
        'désactivé · modèle inchangé', { ...e0, apres: e1, auStudio }, e0.dis === true && e1 === e0.cette)
      // L'état d'avant rendu (la section (K) relit celui que (A) a laissé).
      await page.evaluate((v) => window.__encre.tools.setEraserEchelle(v), e0.cette)
      await terminerStudio(page)
      await fermerPanneau(page)
    })

    // Le pilote : `choisirOutil` vers une brosse, panneau de la GOMME ouvert (ses cartes cachées).
    await section(j, '(G) pilote', async () => {
      await ouvrirPanneauGomme(page)
      const t = await choisirOutil(page, 'pinceau')
      const st = await studioOuvert(page)
      j.cas('(G) pilote — `choisirOutil(pinceau)` panneau de la gomme ouvert : le pinceau, Studio fermé', 'paint · Studio fermé', { t, studio: st }, t === 'paint' && !st)
      await choisirOutil(page, 'stylo')
    })

    // (a) Menu de carte ouvert, puis l'outil passe à la gomme (clavier) : le menu se ferme.
    await section(j, '(G-a)', async () => {
      await panneauBrosse()
      await page.click('#brosses .grille button.actif', { button: 'right' })
      await page.waitForTimeout(150)
      const ouvertAvant = await menuOuvert()
      await flou()
      await page.keyboard.press('e')
      await page.waitForTimeout(200)
      const ouvertApres = await menuOuvert()
      j.cas('(G-a) menu d’une carte ouvert, puis `e` : le menu se ferme avec le passage à la gomme',
        'ouvert avant · fermé après · eraser', { ouvertAvant, ouvertApres, outil: await outil() },
        ouvertAvant && !ouvertApres && (await outil()) === 'eraser')
    })

    // (f) Appui long EN COURS sur une carte, puis passage à la gomme : aucun menu ne naît.
    await section(j, '(G-f)', async () => {
      await panneauBrosse()
      const r = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#brosses .grille button')].find((x) => x.getClientRects().length > 0 && !x.classList.contains('actif'))
        if (!b) return null
        const q = b.getBoundingClientRect()
        return { x: q.x + q.width / 2, y: q.y + q.height / 2 }
      })
      if (r === null) throw new Error('aucune carte inactive visible')
      await flou()
      await page.mouse.move(r.x, r.y)
      await page.mouse.down()
      await page.waitForTimeout(80)
      await page.keyboard.press('e')
      await page.waitForTimeout(650)
      const pendant = await menuOuvert()
      await page.mouse.up()
      await page.waitForTimeout(200)
      const fin = { pendant, apres: await menuOuvert(), outil: await outil() }
      j.cas('(G-f) appui long en cours sur une carte, puis `e` : aucun menu ne s’ouvre, l’outil reste la gomme',
        'aucun menu · eraser', fin, !fin.pendant && !fin.apres && fin.outil === 'eraser')
    })

    // (b) Sous la gomme, une carte de brosse atteinte au clavier et validée ne
    // fait pas quitter la gomme. Avant le bloc 7, aucune carte de brosse n'était
    // atteignable sous la gomme (TG) ; depuis la bibliothèque partagée, elles le
    // sont — c'est le piège qui ne doit pas revenir, au clavier cette fois.
    await section(j, '(G-b)', async () => {
      await ouvrirPanneauGomme(page)
      await page.click('#bib-rayon-encrage')
      await page.waitForTimeout(120)
      await page.evaluate(() => document.getElementById('bib-rayon-encrage')?.focus())
      const vus = []
      for (const k of ['ArrowRight', 'ArrowDown', 'Enter', 'ArrowDown', 'Enter']) {
        await page.keyboard.press(k)
        await page.waitForTimeout(80)
        vus.push(await page.evaluate(() => {
          const a = document.activeElement
          const c = a?.closest('#brosses .grille') ? 'CARTE:' + a.title : a?.id || a?.tagName
          return `${c}/${window.__encre.tools.tool}`
        }))
      }
      const fin = await page.evaluate(() => ({ outil: window.__encre.tools.tool, brosse: window.__encre.tools.eraserBrush ?? null }))
      j.cas('(G-b) sous la gomme, une carte de brosse atteinte au clavier (→ ↓) et validée (Entrée) : l’outil reste la gomme',
        '≥ 1 « CARTE: » · toujours eraser · une forme choisie', `${vus.join(' › ')} · brosse ${fin.brosse}`,
        vus.some((v) => String(v).startsWith('CARTE:')) && vus.every((v) => String(v).endsWith('/eraser')) && fin.outil === 'eraser' && fin.brosse !== null)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(120)
    })

    // (d) Le focus rendu au passage, panneau ouvert, au clavier.
    await section(j, '(G-d)(G-c)', async () => {
      // La gomme sur sa carte Gomme, son rayon montré (bloc 7) : c'est là que le
      // focus doit tomber au passage.
      await fermerPanneau(page)
      await page.evaluate(() => window.__encre.tools.setEraserBrush?.(null))
      await ouvrirPanneauGomme(page)
      if (await rendu(page, '#bib-rayon-gomme')) await page.click('#bib-rayon-gomme')
      await panneauBrosse()
      await page.evaluate(() => document.querySelector('#brosses .grille button.actif')?.focus())
      const f0 = await page.evaluate(() => document.activeElement?.classList.contains('actif') && document.activeElement.closest('.grille') !== null)
      await page.keyboard.press('e')
      await page.waitForTimeout(200)
      const f1 = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName)
      await page.keyboard.press('p')
      await page.waitForTimeout(200)
      await frame(page, 2)
      const f2 = await page.evaluate(() => {
        const a = document.activeElement
        return { carte: a?.closest('#brosses .grille') !== null && a?.classList.contains('actif'), titre: a?.title ?? a?.tagName }
      })
      j.cas('(G-d) focus sur la carte active, `e` → focus sur la carte Gomme ; `p` → focus sur la carte de la brosse active',
        'bib-carte-gomme · puis carte active', { f0, f1, f2 }, f0 && f1 === 'bib-carte-gomme' && f2.carte === true)

      // (c) Retour à la brosse : ses cartes se montrent, leurs vignettes sont peintes.
      await page.waitForTimeout(250)
      await frame(page, 2)
      const encres = () => page.evaluate(() => [...document.querySelectorAll('#brosses .grille button')].filter((b) => b.getClientRects().length > 0).map((b) => {
        const c = b.querySelector('canvas')
        if (!c || c.width < 1) return 0
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        let n = 0
        for (let i = 3; i < d.length; i += 4) if (d[i] >= 40) n++
        return n
      }))
      const e = await encres()
      j.cas('(G-c) après `p`, les cartes des brosses se montrent et toutes leurs vignettes portent de l’encre', '≥ 1 carte · encre > 0 partout', e,
        e.length > 0 && e.every((n) => n > 0))
      await page.evaluate(() => {
        const c = [...document.querySelectorAll('#brosses .grille button')].find((b) => b.getClientRects().length > 0)?.querySelector('canvas')
        c?.getContext('2d').clearRect(0, 0, c.width, c.height)
      })
      const cp = await encres()
      j.cas('(G-c) contre-preuve — une vignette vidée à la main est vue', 'doit tomber', cp, cp.length > 0 && cp.every((n) => n > 0), { contrePreuve: true })
      await fermerPanneau(page)
      await choisirOutil(page, 'gomme')
    })

    await section(j, '(K)', async () => {
      // Portée « tous » et échelle « cette » sont posées (ci-dessus) ; le mode passe à Trait entier.
      await modeAuBandeau(page, TITRE_TRAIT)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 2)
      await ouvrirPanneauGomme(page)
      const p = await lirePanneau(page)
      const m = await page.evaluate(() => ({ tous: window.__encre.tools.eraserAllLayers, cette: window.__encre.tools.eraserEchelle, mode: window.__encre.tools.eraserMode }))
      await page.click('#bib-studio-gomme')
      await page.waitForTimeout(250)
      const presse = await page.evaluate(() => {
        const t = [...document.querySelectorAll('#studio-reglages button')].find((x) => x.textContent.trim() === 'Tous les calques')
        return { tous: t?.getAttribute('aria-pressed') ?? null, cette: document.getElementById('btn-gomme-echelle-cette')?.getAttribute('aria-pressed') ?? null }
      })
      // Le mode est PERSISTÉ depuis le bloc 7 (gomme comme Procreate) : « Trait entier » revient.
      j.cas('(K) au rechargement, portée, échelle et mode reviennent — au modèle, au résumé, au Studio',
        'tous · cette · résumé · segments allumés · stroke', { m, resume: p.resume, presse },
        m.tous && m.cette && p.resume === 'Tous les calques · cette échelle ›' && presse.tous === 'true' && presse.cette === 'true' && m.mode === 'stroke')
      await terminerStudio(page)
      // Rangé : les défauts rendus (le profil est neuf, mais le banc range ce qu'il a posé).
      await page.evaluate(() => { window.__encre.tools.setEraserAllLayers(false); window.__encre.tools.setEraserEchelle(false); window.__encre.tools.setEraserMode('pixel') })
    })

    await section(j, '(X)', async () => {
      const sorties = {}
      const eteint = async () => {
        const e = await lirePanneau(page)
        return !e.ouvert && !e.gommeOuverte && !e.brosseOuverte
      }
      await ouvrirPanneauGomme(page)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      sorties.echap = await eteint()
      await ouvrirPanneauGomme(page)
      const avant = await vivants(page)
      const nb = await page.evaluate(() => window.__encre.strokes.length)
      await page.mouse.click(500, 650)
      await page.waitForTimeout(200)
      await frame(page, 2)
      sorties.toile = await eteint()
      const rien = (await vivants(page)).length === avant.length && (await page.evaluate(() => window.__encre.strokes.length)) === nb
      await ouvrirPanneauGomme(page)
      await page.click('#btn-gomme')
      await page.waitForTimeout(150)
      sorties.retap = await eteint()
      const outil = await page.evaluate(() => window.__encre.tools.tool)
      j.cas('(X) Échap, un tap sur la toile (qui ne gomme rien) et un second tap sur la Gomme ferment le panneau, sans pastille laissée',
        'les trois fermés · document inchangé · toujours la gomme', { ...sorties, rien, outil },
        sorties.echap && sorties.toile && sorties.retap && rien && outil === 'eraser')
    })

    await section(j, '(D)', async () => {
      const doigt = await page.evaluate(() => {
        const d = document.getElementById('btn-doigt')
        return d === null ? 'absent' : d.getClientRects().length > 0 ? 'rendu' : 'masqué'
      })
      j.cas('(D) le Doigt n’est pas rendu (masqué tant que l’estompe n’existe pas — déjà le cas avant TG)', 'masqué ou absent', doigt, doigt !== 'rendu')
    })

    await section(j, '(F)', async () => {
      await ouvrirPanneauGomme(page)
      await fermerPanneau(page)
      const t0 = await page.evaluate(() => window.__encre.tools.eraserSize)
      const v = t0 >= 40 ? 20 : 48
      await page.evaluate((v) => {
        const c = document.getElementById('curseur-taille')
        c.value = String(v)
        c.dispatchEvent(new Event('input', { bubbles: true }))
        c.dispatchEvent(new Event('change', { bubbles: true }))
      }, v)
      const t1 = await page.evaluate(() => window.__encre.tools.eraserSize)
      await ouvrirPanneauGomme(page)
      // La porte du Studio de la gomme qui existe des DEUX côtés (rangée avant, résumé après).
      await page.click('#bib-studio-gomme')
      await page.waitForTimeout(250)
      await page.click('#studio-sections [data-section="proprietes"]')
      await page.waitForTimeout(100)
      const memoire = await page.evaluate(() =>
        [...document.querySelectorAll('#studio-section-proprietes button')].some((b) => /^(Enregistrer|Rappeler)/.test(b.textContent.trim()) && b.getClientRects().length > 0))
      await terminerStudio(page)
      await page.click('#btn-modify')
      await page.waitForTimeout(120)
      const pip = await page.evaluate(() => document.getElementById('btn-modify').getAttribute('aria-pressed'))
      await page.keyboard.press('Escape')
      await page.waitForTimeout(120)
      const pip2 = await page.evaluate(() => document.getElementById('btn-modify').getAttribute('aria-pressed'))
      j.cas('(F) sous la gomme, rien de perdu : la taille par la barre latérale, la Mémoire au Studio › Propriétés, la pipette au carré',
        `taille ${v} · mémoire · pipette armée puis rendue`, { t0, t1, memoire, pip, pip2 }, t1 === v && memoire && pip === 'true' && pip2 === 'false')
    })
  } finally {
    if (erreurs.length) j.cas('aucune erreur de page', '0', erreurs.slice(0, 2).join(' | '), false)
    else j.cas('aucune erreur de page', '0', 0, true)
    await s.fermer()
  }
})
