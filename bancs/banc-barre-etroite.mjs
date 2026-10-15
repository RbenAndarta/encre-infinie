/**
 * BANC DE LA BARRE DU HAUT À PETITE LARGEUR (bloc 7) — trois paliers décidés
 * par la mesure (`src/barre-etroite.ts`) : `pleine` (le « ••• » centré tient),
 * `en-ligne` (il se range dans le flux), `repliee` (Galerie + « Modifier » +
 * outils de peinture ; le reste dans une sous-barre).
 *
 * Par les vrais contrôles (CDP), Chrome headless, lu AU RENDU (rects) :
 *  (L) LARGEURS — 320, 375, 414, 480, 600, 768, 790, 820, 1200 × main droite et
 *      miroir gaucher × texte 100 et 160 % : aucun bouton de la barre hors de la
 *      fenêtre, aucun chevauchement, aucun bouton tronqué ; au palier `repliee`,
 *      la sous-barre ouverte tient elle aussi ; chaque fonction de la barre est
 *      ATTEIGNABLE (rendue dans la barre, ou dans la sous-barre ouverte) ; le
 *      palier choisi est le plus large qui tient (oracle : la mesure du banc,
 *      disposition pleine) ;
 *  (M) « MODIFIER » — glyphe au trait, `aria-label` « Modifier », il ouvre et
 *      ferme la sous-barre (pastille `.ouvert`, `aria-expanded`) ;
 *  (A) Actions ouvert depuis la sous-barre : posé SOUS son bouton, pointe vers
 *      lui ;
 *  (S) la Sélection armée depuis la sous-barre, puis la sous-barre fermée :
 *      « Modifier » porte la pastille bleue (état caché signalé) ;
 *  (E) Échap : Actions ouvert, le premier ne ferme que lui, le second la
 *      sous-barre ;
 *  (R) retour à 1200 : barre pleine, boutons rendus à la zone gauche dans leur
 *      ordre, « Modifier » et sous-barre cachés ;
 *  (X) la VRAIE préférence « Taille du texte » à 790 px fait passer de `pleine`
 *      à `en-ligne` ;
 *  (O) une chose à la fois : « Modifier » ferme le panneau ouvert (rien ne
 *      couvre la sous-barre), un panneau de peinture ouvert la referme ;
 *  (F) plein écran pris depuis la sous-barre puis quitté : palier inchangé ;
 *  (T) un trait : 0 mesure, 0 bascule (`__encre.barre`) ;
 *  (B) BARRE LATÉRALE, sous-barre ouverte (320 × 568, 375 × 667, 414 × 896) :
 *      sous la sous-barre et dans la fenêtre, le curseur de Taille atteignable
 *      sur toute sa course et chaque contrôle sous son centre ; refermée, la
 *      pose d'origine au pixel ;
 *  (Q) ÉCHAP NE FAIT QU'UNE CHOSE : sélection active (⌘A) + sous-barre
 *      ouverte, le premier quitte la sélection (sous-barre gardée), le deuxième
 *      ferme la sous-barre (outil gardé) ; plein écran + sous-barre : Échap ne
 *      quitte que le plein écran ;
 *  (P) un panneau ancré sur un bouton déplacé (Actions) se FERME au passage
 *      vers `repliee` comme au retour : aucun panneau orphelin ;
 *  (C) compagnon Couleurs détaché + sous-barre ouverte : Échap ne ferme QUE la
 *      sous-barre, le suivant le compagnon ;
 *  (J) un AJUSTEMENT en cours : « Modifier » (fermer, rouvrir) ne le touche
 *      pas — sa barre reste, la pastille le signale — et Échap l'annule seul.
 *
 * CONTRE-PREUVES : un bouton poussé hors de la fenêtre, lu « dans la fenêtre » ;
 * la pastille de « Modifier » retirée, lue « signalé » ; un redimensionnement lu
 * « 0 mesure » (la sonde vit) ; l'ordre des boutons rendus permuté, lu « dans
 * leur ordre » ; les variables de la barre latérale retirées, lue « curseur de
 * Taille atteignable ».
 *
 * ROUGE SUR LA BASE (6b1fff6) : outils de peinture hors fenêtre sous 600 px,
 * « ••• » sur Ajustements/Sélection/Transformation jusqu'à 775 px, pas de
 * « Modifier ».
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296/ npm run banc:barre-etroite
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { detacherCouleurs, obstacle } from './pilote.mjs'
import { reglerCurseurPreference } from './prefs-pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-barre-etroite')
if (new URL(BASE).port === '7331') throw new Error('banc-barre-etroite : port protégé')
const H = 800
const LARGEURS = [320, 375, 414, 480, 600, 768, 790, 820, 1200]

/** Les fonctions de la barre haute (le Doigt, masqué tant qu'il n'existe pas, à part). */
const FONCTIONS = ['btn-galerie', 'btn-actions', 'btn-ajust', 'btn-selection', 'btn-transform', 'btn-reperes', 'btn-masquer', 'btn-brosse', 'btn-gomme', 'btn-calques', 'btn-couleur']
const ORDRE_GAUCHE = ['btn-galerie', 'btn-modifier', 'btn-actions', 'btn-ajust', 'btn-selection', 'btn-transform', 'sep-reperes', 'btn-reperes']

/** Ce que montre la barre (et la sous-barre si elle est ouverte). */
const lire = (page) =>
  page.evaluate((fonctions) => {
    const W = innerWidth
    const vu = (e) => e !== null && e.getClientRects().length > 0 && e.getBoundingClientRect().width > 0
    const bs = [...document.querySelectorAll('#topbar button')].filter(vu)
    const info = bs.map((b) => { const q = b.getBoundingClientRect(); return { id: b.id, l: q.left, r: q.right, t: q.top, b: q.bottom, tronque: b.scrollWidth > b.clientWidth + 1 } })
    const hors = info.filter((x) => x.l < -0.5 || x.r > W + 0.5).map((x) => `${x.id}[${Math.round(x.l)},${Math.round(x.r)}]`)
    const sup = []
    for (let i = 0; i < info.length; i++) for (let k = i + 1; k < info.length; k++) {
      const a = info[i], c = info[k]
      if (Math.min(a.r, c.r) - Math.max(a.l, c.l) > 0.5 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 0.5) sup.push(`${a.id}×${c.id}`)
    }
    const barre = document.getElementById('topbar')
    const sous = document.getElementById('sous-barre')
    return {
      W,
      palier: barre.dataset.barre ?? null,
      hors, sup,
      tronques: info.filter((x) => x.tronque).map((x) => x.id),
      atteignables: fonctions.filter((id) => vu(document.getElementById(id))),
      modifier: vu(document.getElementById('btn-modifier')),
      sousOuverte: sous !== null && vu(sous),
    }
  }, FONCTIONS)

/** L'ORACLE DU PALIER, mesuré par le banc lui-même dans la disposition pleine
 * (le banc rend les boutons à la zone gauche dans un CLONE de la barre). */
const palierAttendu = (page) =>
  page.evaluate(() => {
    const barre = document.getElementById('topbar')
    const clone = barre.cloneNode(true)
    // Les `id` restent (la feuille les vise) : le clone vit le temps de cette
    // fonction synchrone, après l'original dans le document.
    clone.removeAttribute('data-barre')
    clone.style.visibility = 'hidden'
    clone.style.pointerEvents = 'none'
    document.body.appendChild(clone)
    const zg = clone.querySelector('.zone.gauche')
    const zd = clone.querySelector('.zone.droite')
    const sous = clone.querySelector('[role="toolbar"]')
    const masquer = clone.querySelector('.voile-ui')
    // les boutons repliés reviennent dans la zone gauche ; « Modifier » se cache
    if (sous !== null) for (const e of [...sous.children]) if (!e.classList.contains('voile-ui')) zg.appendChild(e)
    clone.insertBefore(masquer, zd)
    const mod = zg.querySelector('[aria-label="Modifier"]')
    if (mod !== null) mod.hidden = true
    const s = getComputedStyle(clone)
    const pg = parseFloat(s.paddingLeft), pd = parseFloat(s.paddingRight)
    const g = zg.getBoundingClientRect().width, d = zd.getBoundingClientRect().width, m = masquer.getBoundingClientRect().width
    const w = clone.clientWidth
    clone.remove()
    if (Math.max(g + pg, d + pd) + m / 2 + 8 <= w / 2) return 'pleine'
    if (pg + g + 8 + m + 8 + d + pd <= w) return 'en-ligne'
    return 'repliee'
  })

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}
const largeur = async (page, w) => {
  await page.setViewportSize({ width: w, height: H })
  await frame(page, 3)
}

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('BARRE DU HAUT À PETITE LARGEUR — trois paliers par la mesure', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: 1200, h: H, query: '?seed=1' })
  try {
    await section(j, 'L. largeurs', async () => {
      for (const echelle of ['1', '1.6']) {
        for (const main of ['droite', 'gauche']) {
          await page.evaluate(({ e, m }) => {
            document.documentElement.style.setProperty('--echelle-texte', e)
            if (m === 'gauche') document.documentElement.dataset.main = 'gauche'
            else delete document.documentElement.dataset.main
          }, { e: echelle, m: main })
          for (const w of LARGEURS) {
            await largeur(page, w)
            const r = await lire(page)
            const attendu = await palierAttendu(page)
            let ouverte = null
            if (r.palier === 'repliee') {
              await page.click('#btn-modifier')
              await frame(page, 2)
              ouverte = await lire(page)
              await page.click('#btn-modifier')
              await frame(page, 2)
            }
            const atteint = new Set([...r.atteignables, ...(ouverte?.atteignables ?? [])])
            const manque = FONCTIONS.filter((id) => !atteint.has(id))
            const nom = `(L) ${w} px · main ${main} · texte ${Math.round(Number(echelle) * 100)} %`
            j.cas(`${nom} : palier ${attendu}, rien hors fenêtre, ni chevauché, ni tronqué ; tout atteignable`, `${attendu} · — · — · — · 11/11`,
              { palier: r.palier, hors: r.hors, sup: r.sup, tronques: r.tronques, sousBarre: ouverte && { hors: ouverte.hors, sup: ouverte.sup }, manque },
              r.palier === attendu && r.hors.length === 0 && r.sup.length === 0 && r.tronques.length === 0 && manque.length === 0 &&
                (ouverte === null || (ouverte.hors.length === 0 && ouverte.sup.length === 0 && ouverte.sousOuverte)) && r.modifier === (r.palier === 'repliee'))
          }
        }
      }
      await page.evaluate(() => {
        document.documentElement.style.setProperty('--echelle-texte', '1')
        delete document.documentElement.dataset.main
      })
      // CONTRE-PREUVE : un bouton poussé hors de la fenêtre, lu « dans la fenêtre ».
      await largeur(page, 375)
      await page.evaluate(() => { document.getElementById('btn-couleur').style.transform = 'translateX(80px)' })
      const sab = await lire(page)
      j.cas('CONTRE-PREUVE — la Couleur poussée de 80 px, lue « rien hors fenêtre »', '—', sab.hors, sab.hors.length === 0, { contrePreuve: true })
      await page.evaluate(() => { document.getElementById('btn-couleur').style.transform = '' })
    })

    await section(j, 'M. Modifier', async () => {
      await largeur(page, 375)
      const m0 = await page.evaluate(() => {
        const b = document.getElementById('btn-modifier')
        return { label: b.getAttribute('aria-label'), titre: b.title, svg: b.querySelector('svg path') !== null, texte: b.textContent.trim(), exp: b.getAttribute('aria-expanded') }
      })
      await page.click('#btn-modifier')
      await frame(page, 2)
      const m1 = await page.evaluate(() => ({ ouvert: document.getElementById('btn-modifier').classList.contains('ouvert'), exp: document.getElementById('btn-modifier').getAttribute('aria-expanded'), sous: !document.getElementById('sous-barre').hidden }))
      await page.click('#btn-modifier')
      await frame(page, 2)
      const m2 = await page.evaluate(() => ({ ouvert: document.getElementById('btn-modifier').classList.contains('ouvert'), sous: !document.getElementById('sous-barre').hidden }))
      j.cas('(M) « Modifier » : glyphe au trait sans texte, aria-label et infobulle ; il ouvre (pastille, expanded) puis ferme la sous-barre', 'Modifier · glyphe · ouvre · ferme',
        { m0, m1, m2 }, m0.label === 'Modifier' && /^Modifier/.test(m0.titre) && m0.svg && m0.texte === '' && m0.exp === 'false' && m1.ouvert && m1.exp === 'true' && m1.sous && !m2.ouvert && !m2.sous)
    })

    await section(j, 'A. Actions depuis la sous-barre', async () => {
      await page.click('#btn-modifier')
      await frame(page, 2)
      await page.click('#btn-actions')
      await frame(page, 3)
      const a = await page.evaluate(() => {
        const p = document.getElementById('actions').getBoundingClientRect()
        const b = document.getElementById('btn-actions').getBoundingClientRect()
        const s = document.getElementById('sous-barre').getBoundingClientRect()
        return { ouvert: document.getElementById('actions').classList.contains('ouvert'), haut: p.top, basBouton: b.bottom, basSous: s.bottom, pointe: document.getElementById('actions').dataset.pointe ?? null, dansFenetre: p.left >= 0 && p.right <= innerWidth }
      })
      j.cas('(A) Actions s’ouvre SOUS son bouton de la sous-barre, pointe vers lui, dans la fenêtre', 'ouvert · sous · pointe', a,
        a.ouvert && a.haut >= a.basSous - 0.5 && a.pointe !== null && a.dansFenetre)
      // (E) Échap : Actions d'abord, la sous-barre ensuite
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const e1 = await page.evaluate(() => ({ actions: document.getElementById('actions').classList.contains('ouvert'), sous: !document.getElementById('sous-barre').hidden }))
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const e2 = await page.evaluate(() => ({ sous: !document.getElementById('sous-barre').hidden, modifier: document.getElementById('btn-modifier').classList.contains('ouvert') }))
      j.cas('(E) Échap : le premier ferme Actions SEUL, le second la sous-barre', 'Actions fermé, sous-barre ouverte · puis fermée', { e1, e2 },
        !e1.actions && e1.sous && !e2.sous && !e2.modifier)
    })

    await section(j, 'S. état caché signalé', async () => {
      const lireSigne = () => page.evaluate(() => {
        const b = document.getElementById('btn-modifier')
        const a = getComputedStyle(b, '::after')
        return { classe: b.classList.contains('signe'), contenu: a.content, fond: a.backgroundColor, w: parseFloat(a.width) }
      })
      const s0 = await lireSigne()
      await page.click('#btn-modifier')
      await frame(page, 2)
      await page.click('#btn-selection')
      await frame(page, 2)
      const armee = await page.evaluate(() => document.getElementById('btn-selection').classList.contains('actif') || document.getElementById('btn-selection').classList.contains('ouvert'))
      const ouvertSigne = await lireSigne()
      await page.click('#btn-modifier')
      await frame(page, 2)
      const s1 = await lireSigne()
      j.cas('(S) PRÉMISSE — la Sélection s’arme depuis la sous-barre ; sous-barre ouverte, pas de pastille (le bouton se voit)', 'armée · sans pastille', { armee, ouvert: ouvertSigne.classe }, armee && !ouvertSigne.classe)
      j.cas('(S) sous-barre fermée, Sélection armée : « Modifier » porte la pastille bleue', `avant : aucune · après : pastille 8 px accent`, { s0, s1 },
        !s0.classe && s1.classe && s1.contenu !== 'none' && proche(s1.w, 8) && s1.fond === 'rgb(10, 132, 255)')
      await page.evaluate(() => document.getElementById('btn-modifier').classList.remove('signe'))
      const sab = await lireSigne()
      j.cas('CONTRE-PREUVE — pastille retirée du DOM, lue « signalé »', 'pastille', sab, sab.classe && sab.contenu !== 'none', { contrePreuve: true })
      // sortir de la sélection : Échap (aucun panneau ouvert, sous-barre fermée)
      await page.keyboard.press('b')
      await frame(page, 2)
      const s2 = await lireSigne()
      j.cas('(S) la Sélection quittée (B) : la pastille s’éteint', 'aucune', s2, !s2.classe)
    })

    await section(j, 'T. un trait ne mesure rien', async () => {
      const avant = await page.evaluate(() => ({ ...window.__encre.barre }))
      const pts = segment(130, 300, 330, 560, 24, 0.7)
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 3)
      const apres = await page.evaluate(() => ({ ...window.__encre.barre }))
      const traits = await page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).length)
      j.cas('(T) un trait à 375 px : 0 mesure, 0 bascule de la barre', '+0 · +0', { avant, apres, traits }, traits > 0 && apres.mesures === avant.mesures && apres.bascules === avant.bascules)
      await largeur(page, 380)
      const vit = await page.evaluate(() => ({ ...window.__encre.barre }))
      j.cas('CONTRE-PREUVE — un redimensionnement, lu « 0 mesure »', `${apres.mesures}`, vit.mesures, typeof vit.mesures === 'number' && vit.mesures === apres.mesures, { contrePreuve: true })
    })

    await section(j, 'Q. Échap ne fait qu’une chose', async () => {
      await largeur(page, 375)
      const ouverte = () => page.evaluate(() => !document.getElementById('sous-barre').hidden)
      if (!(await ouverte())) await page.click('#btn-modifier')
      await frame(page, 2)
      await page.mouse.move(200, 400)
      await page.keyboard.press('Meta+A')
      await frame(page, 2)
      const etat = () => page.evaluate(() => ({ sel: window.__encre.selectionIds().length, sous: !document.getElementById('sous-barre').hidden, outil: window.__encre.tools.tool }))
      const e0 = await etat()
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const e1 = await etat()
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const e2 = await etat()
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const e3 = await etat()
      j.cas('(Q) PRÉMISSE — ⌘A sous-barre ouverte : une sélection, la sous-barre reste', 'sélection · ouverte', e0, e0.sel > 0 && e0.sous)
      // ⌘A garde l'outil courant : après la sous-barre, la touche n'a plus rien
      // à défaire (Échap 3 ne change rien).
      j.cas('(Q) Échap 1 quitte la SÉLECTION seule (sous-barre gardée), Échap 2 ferme la SOUS-BARRE seule, Échap 3 ne change rien', '0·ouverte · 0·fermée·même outil · idem',
        { e1, e2, e3 }, e0.sel > 0 && e1.sel === 0 && e1.sous && !e2.sous && e2.outil === e0.outil && JSON.stringify(e3) === JSON.stringify(e2))
      // plein écran : Échap le quitte, la sous-barre reste
      await page.click('#btn-modifier')
      await frame(page, 2)
      await page.keyboard.press('Shift+F')
      await frame(page, 2)
      const plein = await page.evaluate(() => document.documentElement.dataset.pleinEcran === '1')
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const apres = await page.evaluate(() => ({ plein: document.documentElement.dataset.pleinEcran === '1', sous: !document.getElementById('sous-barre').hidden }))
      j.cas('(Q) plein écran + sous-barre ouverte : Échap quitte le plein écran SEUL', 'quitté · ouverte', { entre: plein, ...apres }, plein && !apres.plein && apres.sous)
      await page.keyboard.press('Escape')
      await frame(page, 2)
    })

    await section(j, 'P. panneau ancré au changement de palier', async () => {
      const orphelins = () => page.evaluate(() => [...document.querySelectorAll('.popover.ouvert, #pellicule.ouvert')].filter((e) => !e.classList.contains('detache')).map((e) => e.id))
      if (await page.evaluate(() => !document.getElementById('sous-barre').hidden)) await page.click('#btn-modifier')
      await largeur(page, 1200)
      await page.click('#btn-actions')
      await frame(page, 2)
      const avant = await orphelins()
      await largeur(page, 375)
      const apres = await orphelins()
      j.cas('(P) Actions ouvert à 1200, passage à 375 (repliée) : Actions fermé, aucun panneau orphelin', '[actions] → []', { avant, apres }, avant.includes('actions') && apres.length === 0)
      await page.click('#btn-modifier')
      await frame(page, 2)
      await page.click('#btn-actions')
      await frame(page, 2)
      const avant2 = await orphelins()
      await largeur(page, 1200)
      const apres2 = await orphelins()
      j.cas('(P) Actions ouvert depuis la sous-barre à 375, retour à 1200 : Actions fermé', '[actions] → []', { avant: avant2, apres: apres2 }, avant2.includes('actions') && apres2.length === 0)
      await largeur(page, 375)
    })

    await section(j, 'C. compagnon détaché et Échap', async () => {
      await largeur(page, 375)
      if (await page.evaluate(() => !document.getElementById('sous-barre').hidden)) await page.click('#btn-modifier')
      const ouvert = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
      for (let i = 0; i < 3 && !(await ouvert()); i++) {
        await page.click('#btn-couleur')
        await page.waitForTimeout(120)
      }
      await detacherCouleurs(page)
      await frame(page, 3)
      const etat = () => page.evaluate(() => ({
        compagnon: document.getElementById('couleur-fenetre')?.contains(document.getElementById('selecteur-couleur')) === true && document.getElementById('palette').classList.contains('ouvert'),
        sous: !document.getElementById('sous-barre').hidden,
      }))
      await page.click('#btn-modifier')
      await frame(page, 2)
      const c0 = await etat()
      await page.mouse.move(200, 500)
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const c1 = await etat()
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const c2 = await etat()
      j.cas('(C) PRÉMISSE — compagnon détaché ouvert ET sous-barre ouverte', 'compagnon · sous-barre', c0, c0.compagnon && c0.sous)
      j.cas('(C) Échap 1 ferme la SOUS-BARRE seule (compagnon gardé), Échap 2 ferme le compagnon', 'compagnon·fermée · fermé', { c1, c2 }, c1.compagnon && !c1.sous && !c2.compagnon)
      // Rattacher le panneau (le détachement se souvient) : la suite du banc
      // ouvre Couleur dans son dock. Le bouton de la barre du compagnon le
      // rattache, comme dans banc-prose.
      await page.click('#btn-couleur')
      await frame(page, 2)
      if (await page.locator('#couleur-fenetre .cf-barre button').isVisible()) await page.click('#couleur-fenetre .cf-barre button')
      await frame(page, 2)
      if (await ouvert()) await page.click('#btn-couleur')
      await frame(page, 2)
    })

    await section(j, 'J. ajustement en cours', async () => {
      await largeur(page, 375)
      const ouverte = () => page.evaluate(() => !document.getElementById('sous-barre').hidden)
      if (!(await ouverte())) await page.click('#btn-modifier')
      await frame(page, 2)
      await page.click('#btn-ajust')
      await frame(page, 2)
      await page.click('#ajust-hsb')
      await frame(page, 3)
      const etat = () => page.evaluate(() => ({
        barre: document.getElementById('ajust-barre').classList.contains('ouvert'),
        bouton: document.getElementById('btn-ajust').classList.contains('actif'),
        sous: !document.getElementById('sous-barre').hidden,
        signe: document.getElementById('btn-modifier').classList.contains('signe'),
      }))
      const a0 = await etat()
      await page.click('#btn-modifier')
      await frame(page, 2)
      const a1 = await etat()
      await page.click('#btn-modifier')
      await frame(page, 2)
      const a2 = await etat()
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const a3 = await etat()
      const toast = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      j.cas('(J) PRÉMISSE — Teinte/Saturation ouvert depuis la sous-barre : l’ajustement vit (sa barre, son bouton allumé)', 'barre · actif', a0, a0.barre && a0.bouton)
      j.cas('(J) « Modifier » ferme puis rouvre la sous-barre : l’ajustement CONTINUE (barre gardée), la pastille le signale sous-barre fermée', 'vit · pastille · vit',
        { a1, a2 }, a1.barre && a1.bouton && !a1.sous && a1.signe && a2.barre && a2.sous && !a2.signe)
      j.cas('(J) Échap ANNULE l’ajustement (et le dit), la sous-barre reste ouverte', 'annulé · ouverte', { a3, toast }, !a3.barre && a3.sous && /annulé/i.test(toast))
      await page.keyboard.press('Escape')
      await frame(page, 2)
    })

    await section(j, 'B. barre latérale sous la sous-barre', async () => {
      const lireLat = () => page.evaluate(() => {
        const s = document.getElementById('sidebar').getBoundingClientRect()
        const sb = document.getElementById('sous-barre').getBoundingClientRect()
        const t = document.getElementById('curseur-taille')
        const r = t.getBoundingClientRect()
        const course = []
        for (let k = 0; k <= 8; k++) {
          const y = r.top + 2 + (r.height - 4) * (k / 8)
          const e = document.elementFromPoint(r.left + r.width / 2, y)
          course.push(e === t)
        }
        const controles = [...document.getElementById('sidebar').children].filter((e) => e.getClientRects().length > 0 && e.id !== '').map((e) => {
          const q = e.getBoundingClientRect()
          const x = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)
          return { id: e.id, ok: x !== null && e.contains(x) }
        })
        return { haut: s.top, bas: s.bottom, sousBas: sb.bottom, H: innerHeight, course, taille: r.height, couverts: controles.filter((c) => !c.ok).map((c) => c.id) }
      })
      for (const [w, h] of [[320, 568], [375, 667], [414, 896]]) {
        await page.setViewportSize({ width: w, height: h })
        await frame(page, 3)
        if (await page.evaluate(() => !document.getElementById('sous-barre').hidden)) await page.click('#btn-modifier')
        await frame(page, 2)
        const ferme0 = await page.evaluate(() => document.getElementById('sidebar').getBoundingClientRect().toJSON())
        await page.click('#btn-modifier')
        await frame(page, 2)
        const o = await lireLat()
        j.cas(`(B) ${w} × ${h}, sous-barre ouverte : barre latérale sous elle et dans la fenêtre, Taille atteignable sur toute sa course, aucun contrôle couvert`, 'sous · dedans · 9/9 · 0',
          o, o.haut >= o.sousBas && o.bas <= o.H && o.course.every(Boolean) && o.couverts.length === 0)
        if (w === 320) {
          await page.evaluate(() => { const s = document.getElementById('sidebar'); s.dataset.banc = [s.style.getPropertyValue('--sous-barre-decalage'), s.style.getPropertyValue('--sous-barre-plafond')].join('|'); s.style.removeProperty('--sous-barre-decalage'); s.style.removeProperty('--sous-barre-plafond') })
          await frame(page, 2)
          const sab = await lireLat()
          j.cas('CONTRE-PREUVE — variables de la barre latérale retirées, lue « Taille atteignable sur toute sa course »', '9/9', sab.course, sab.course.every(Boolean) && sab.haut >= sab.sousBas, { contrePreuve: true })
          await page.evaluate(() => { const s = document.getElementById('sidebar'); const [d, p] = s.dataset.banc.split('|'); s.style.setProperty('--sous-barre-decalage', d); s.style.setProperty('--sous-barre-plafond', p); delete s.dataset.banc })
        }
        await page.click('#btn-modifier')
        await frame(page, 2)
        const ferme1 = await page.evaluate(() => document.getElementById('sidebar').getBoundingClientRect().toJSON())
        j.cas(`(B) ${w} × ${h}, sous-barre refermée : la barre latérale reprend sa pose au pixel`, JSON.stringify([ferme0.top, ferme0.bottom]), [ferme1.top, ferme1.bottom],
          ferme1.top === ferme0.top && ferme1.bottom === ferme0.bottom && ferme1.left === ferme0.left)
      }
      await page.setViewportSize({ width: 375, height: H })
      await frame(page, 3)
    })

    await section(j, 'R. retour à la pleine largeur', async () => {
      await largeur(page, 375)
      await page.click('#btn-modifier')
      await frame(page, 2)
      await largeur(page, 1200)
      const r = await page.evaluate(() => ({
        palier: document.getElementById('topbar').dataset.barre,
        ordre: [...document.querySelector('#topbar .zone.gauche').children].map((e) => e.id),
        modifier: document.getElementById('btn-modifier').hidden,
        sous: document.getElementById('sous-barre').hidden,
        masquerEntre: document.getElementById('btn-masquer').parentElement.id === 'topbar' && document.getElementById('btn-masquer').nextElementSibling?.classList.contains('droite') === true,
      }))
      j.cas('(R) 375 (sous-barre ouverte) → 1200 : barre pleine, boutons rendus dans leur ordre, « ••• » entre les zones, Modifier et sous-barre cachés', `pleine · ${ORDRE_GAUCHE.join(',')}`, r,
        r.palier === 'pleine' && JSON.stringify(r.ordre) === JSON.stringify(ORDRE_GAUCHE) && r.modifier && r.sous && r.masquerEntre)
      // CONTRE-PREUVE : l'ordre lu sur une zone permutée par le banc.
      const sab = await page.evaluate(() => { const z = document.querySelector('#topbar .zone.gauche'); const c = [...z.children].map((e) => e.id); [c[2], c[3]] = [c[3], c[2]]; return c })
      j.cas('CONTRE-PREUVE — ordre permuté, lu « dans leur ordre »', ORDRE_GAUCHE.join(','), sab, JSON.stringify(sab) === JSON.stringify(ORDRE_GAUCHE), { contrePreuve: true })
    })

    await section(j, 'X. la vraie préférence de texte', async () => {
      await largeur(page, 790)
      const p0 = await page.evaluate(() => document.getElementById('topbar').dataset.barre)
      // `reglerCurseurPreference` ouvre lui-même Actions › Préférences.
      await reglerCurseurPreference(page, 'pref-echelle', 1.6)
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const p1 = await page.evaluate(() => document.getElementById('topbar').dataset.barre)
      const r = await lire(page)
      j.cas('(X) 790 px : texte 100 % → `pleine`, la préférence à 160 % → `en-ligne`, rien ne chevauche', 'pleine → en-ligne', { p0, p1, sup: r.sup, hors: r.hors },
        p0 === 'pleine' && p1 === 'en-ligne' && r.sup.length === 0 && r.hors.length === 0)
      await reglerCurseurPreference(page, 'pref-echelle', 1)
      await page.keyboard.press('Escape')
      await frame(page, 2)
    })

    await section(j, 'O. une chose à la fois', async () => {
      await largeur(page, 375)
      if (await page.evaluate(() => !document.getElementById('sous-barre').hidden)) await page.click('#btn-modifier')
      await page.click('#btn-couleur')
      await frame(page, 2)
      const couleur0 = await page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
      await page.click('#btn-modifier')
      await frame(page, 3)
      const o = await page.evaluate(() => ({
        couleur: document.getElementById('palette').classList.contains('ouvert'),
        sous: !document.getElementById('sous-barre').hidden,
        // chaque bouton de la sous-barre est-il le premier élément sous son centre ?
        couverts: [...document.querySelectorAll('#sous-barre > button')].filter((b) => {
          const r = b.getBoundingClientRect()
          const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          return e === null || !b.contains(e)
        }).map((b) => b.id),
      }))
      j.cas('(O) panneau Couleur ouvert, « Modifier » : le panneau se ferme, la sous-barre s’ouvre et rien ne la couvre', 'Couleur fermé · sous-barre · 0 couvert', { couleur0, ...o },
        couleur0 && !o.couleur && o.sous && o.couverts.length === 0)
      await page.click('#btn-calques')
      await frame(page, 2)
      const o2 = await page.evaluate(() => ({ calques: document.getElementById('calques').classList.contains('ouvert'), sous: !document.getElementById('sous-barre').hidden }))
      j.cas('(O) sous-barre ouverte, Calques ouvert : la sous-barre se referme', 'Calques · sous-barre fermée', o2, o2.calques && !o2.sous)
      await page.click('#btn-calques')
      await frame(page, 2)
    })

    await section(j, 'F. plein écran depuis la sous-barre', async () => {
      await largeur(page, 375)
      await page.click('#btn-modifier')
      await frame(page, 2)
      await page.click('#btn-masquer')
      await frame(page, 3)
      const plein = await page.evaluate(() => document.documentElement.dataset.pleinEcran === '1')
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const r = await page.evaluate(() => ({
        plein: document.documentElement.dataset.pleinEcran === '1',
        palier: document.getElementById('topbar').dataset.barre,
        dansSous: document.getElementById('btn-actions').parentElement.id,
      }))
      const l = await lire(page)
      j.cas('(F) plein écran pris depuis la sous-barre, quitté par Échap : la barre revient repliée, rien hors fenêtre', 'plein · quitté · repliee · sous-barre', { entre: plein, ...r, hors: l.hors },
        plein && !r.plein && r.palier === 'repliee' && r.dansSous === 'sous-barre' && l.hors.length === 0)
    })

    j.cas('aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
  } finally {
    await fermer()
  }
})

function proche(a, b, tol = 0.6) {
  return typeof a === 'number' && Math.abs(a - b) <= tol
}
