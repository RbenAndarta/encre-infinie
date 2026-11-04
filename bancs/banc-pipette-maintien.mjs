/**
 * BANC « PIPETTE AU MAINTIEN » (Calques T11d) — `docs/ui-procreate/2-calques-
 * couleurs.md` § C : « Appui long sur le canevas = option `Pipette au maintien`
 * des préférences, éteinte par défaut ».
 *
 * Par la vraie souris de Chrome headless et un vrai stylet CDP, lu au DOCUMENT
 * (`__encre.strokes`, `__encre.history`), au MODÈLE (la couleur courante, sur la
 * pastille de la barre) et à la sonde de la loupe (`__encre.pipette().armee`) :
 *  (R) les réglages : interrupteur ÉTEINT d'usine, délai 500 ms ;
 *  (E) ÉTEINTE (usine) : tenir la brosse immobile 900 ms POSE un point, la
 *      couleur ne change pas, la loupe ne paraît jamais ;
 *  (A) ALLUMÉE, souris : posé sur le papier, tenu immobile → après le délai la
 *      loupe paraît, le point naissant s'efface (aucun trait, aucun pas) ; la
 *      pointe glisse sur le trait bleu, relâché = la couleur devient le bleu ;
 *      un posé qui BOUGE avant le délai reste un trait ; un tap bref reste un
 *      point ; Échap pendant le maintien : loupe partie, rien de prélevé,
 *      aucun trait au relâché ;
 *  (S) ALLUMÉE, STYLET tenu (il parle même immobile) : même prélèvement ;
 *  (G) la gomme tenue n'ouvre pas la pipette.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : « couleur prélevée » lue
 * AVANT le relâché ; « aucun trait » lu sur le maintien préférence éteinte.
 *
 * ROUGE SUR LA BASE (4cb40f3) : la préférence n'existe pas, le maintien pose un
 * point.
 *
 *   ( export ENCRE_URL=http://127.0.0.1:4294/; node bancs/banc-pipette-maintien.mjs )
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-pipette-maintien')
if (new URL(BASE).port === '7331') throw new Error('banc-pipette-maintien : port protégé')
const W = 1320
const H = 840
const BLEU_Y = 400
const PAPIER = [640, 220]
const ENCRE = [640, BLEU_Y]

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

const etat = (page) =>
  page.evaluate(() => {
    const X = window.__encre
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
    const hex = m ? '#' + [m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('') : null
    const vivants = X.strokes.filter((t) => !t.deleted)
    return {
      couleur: hex,
      traits: vivants.length,
      dernier: vivants.at(-1)?.color ?? null,
      histo: X.history.done.length,
      loupe: X.pipette().armee,
    }
  })
const ecart = (a, b) => {
  if (a === null || b === null) return 999
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const x = p(a), y = p(b)
  return Math.max(...x.map((v, i) => Math.abs(v - y[i])))
}

/** Un trait BLEU épais, puis la couleur courante ROUGE : de l'encre à viser. */
async function scene(page, cdp) {
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 60)
  await page.keyboard.press('3')
  const pts = segment(300, BLEU_Y, 1000, BLEU_Y, 30, 0.9)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
  const bleu = (await etat(page)).dernier
  await page.keyboard.press('2')
  await frame(page, 2)
  const rouge = (await etat(page)).couleur
  if (bleu === null || rouge === null || ecart(bleu, rouge) < 60) throw new Error(`prémisse : bleu ${bleu} / rouge ${rouge}`)
  return { bleu, rouge }
}

/** Tenir la souris : posé en `a`, `ms` immobile, puis (option) glisser vers `b`, relâché. */
async function tenirSouris(page, a, ms, o = {}) {
  await page.mouse.move(a[0], a[1])
  await page.mouse.down()
  if (o.bougerAvant) await page.mouse.move(a[0] + o.bougerAvant, a[1], { steps: 5 })
  await page.waitForTimeout(ms)
  await frame(page, 2)
  const pendant = await etat(page)
  if (o.b) {
    await page.mouse.move(o.b[0], o.b[1], { steps: 8 })
    await frame(page, 2)
  }
  const avantLacher = await etat(page)
  if (o.avantLacher) await o.avantLacher()
  await page.mouse.up()
  await page.waitForTimeout(80)
  await frame(page, 2)
  return { pendant, avantLacher, apres: await etat(page) }
}

await jouer('PIPETTE AU MAINTIEN (T11d)', async (j) => {
  /* ───────── (R) + (E) préférence éteinte (usine) ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '(R) réglages', async () => {
        const r = await page.evaluate(() => {
          const i = document.getElementById('pref-pipette-maintien')
          const d = document.getElementById('pref-pipette-delai')
          return { existe: i !== null, coche: i?.checked ?? null, delai: d?.value ?? null, val: document.getElementById('pref-pipette-delai-val')?.textContent ?? null }
        })
        j.cas('(R) « Pipette au maintien » dans les Préférences, ÉTEINTE d’usine, délai 500 ms', 'présente · éteinte · 500', r,
          r.existe && r.coche === false && r.delai === '500' && r.val === '500 ms')
      })
      await section(j, '(E) éteinte', async () => {
        const { rouge } = await scene(page, cdp)
        const e0 = await etat(page)
        const t = await tenirSouris(page, PAPIER, 900)
        j.cas('(E) éteinte : tenir 900 ms immobile POSE un point, couleur inchangée, jamais de loupe', '+1 trait · rouge · loupe non',
          { traits: t.apres.traits - e0.traits, couleur: t.apres.couleur, loupe: t.pendant.loupe },
          t.apres.traits === e0.traits + 1 && t.apres.couleur === rouge && t.pendant.loupe === false)
        j.cas('CONTRE-PREUVE — « aucun trait » lu sur le maintien, préférence éteinte', 'doit tomber : traits =', t.apres.traits - e0.traits,
          t.apres.traits === e0.traits, { contrePreuve: true })
      })
      j.cas('(R)(E) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── (A) (S) (G) préférence allumée ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({
      base: BASE, w: W, h: H, query: '?seed=1',
      init: () => { try { localStorage.setItem('encre-prefs-v1', JSON.stringify({ v: 1, pipetteMaintien: 'actif' })) } catch {} },
    })
    try {
      let couleurs = null
      await section(j, '(A) souris', async () => {
        couleurs = await scene(page, cdp)
        const { bleu, rouge } = couleurs
        const e0 = await etat(page)
        // Posé sur le PAPIER, tenu, puis glissé sur le trait bleu : la loupe suit.
        const t = await tenirSouris(page, PAPIER, 750, { b: ENCRE })
        j.cas('(A) tenu immobile 750 ms : la loupe paraît, le point naissant s’efface (aucun trait, aucun pas)', 'loupe · traits = · histo =',
          { loupe: t.pendant.loupe, traits: t.pendant.traits - e0.traits, histo: t.pendant.histo - e0.histo },
          t.pendant.loupe === true && t.pendant.traits === e0.traits && t.pendant.histo === e0.histo)
        j.cas('CONTRE-PREUVE — « couleur prélevée » lue AVANT le relâché', 'doit tomber : bleu', t.avantLacher.couleur,
          ecart(t.avantLacher.couleur, bleu) <= 10, { contrePreuve: true })
        j.cas('(A) glissé sur le trait bleu puis relâché : la couleur devient le BLEU, loupe partie, aucun trait, aucun pas', `≈ ${bleu} · loupe non · traits = · histo =`,
          { couleur: t.apres.couleur, loupe: t.apres.loupe, traits: t.apres.traits - e0.traits, histo: t.apres.histo - e0.histo },
          ecart(t.apres.couleur, bleu) <= 10 && t.apres.loupe === false && t.apres.traits === e0.traits && t.apres.histo === e0.histo)
        // Retour au rouge pour les cas suivants.
        await page.keyboard.press('2')
        await frame(page, 2)
        const e1 = await etat(page)
        const b = await tenirSouris(page, [640, 250], 750, { bougerAvant: 24 })
        j.cas('(A) un posé qui BOUGE (24 px) avant le délai reste un TRAIT, couleur inchangée', '+1 trait · rouge · loupe non',
          { traits: b.apres.traits - e1.traits, couleur: b.apres.couleur, loupe: b.pendant.loupe },
          b.apres.traits === e1.traits + 1 && b.apres.couleur === rouge && b.pendant.loupe === false)
        // Un trait qui REVIENT pile sur son point de pose puis s'arrête : il a
        // bougé, il reste un trait (garde T11d — l'ancre seule ne le prouvait pas).
        const eR = await etat(page)
        await page.mouse.move(500, 260)
        await page.mouse.down()
        await page.mouse.move(580, 260, { steps: 6 })
        await page.mouse.move(500, 260, { steps: 6 })
        await page.waitForTimeout(750)
        await frame(page, 2)
        const retourPendant = await etat(page)
        await page.mouse.up()
        await page.waitForTimeout(80)
        await frame(page, 2)
        const retour = await etat(page)
        j.cas('(A) un trait revenu PILE sur son point de pose puis tenu reste un TRAIT (pas de pipette)', '+1 trait · rouge · loupe non',
          { traits: retour.traits - eR.traits, couleur: retour.couleur, loupe: retourPendant.loupe },
          retour.traits === eR.traits + 1 && retour.couleur === rouge && retourPendant.loupe === false)
        // Relâché AU-DESSUS de l'interface (la barre latérale) : rien de prélevé.
        const barre = await page.evaluate(() => {
          const el = [...document.querySelectorAll('#sidebar button, #barre-laterale button, aside button')].find((b) => b.getClientRects().length > 0)
          if (!el) return null
          const r = el.getBoundingClientRect()
          return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]
        })
        if (barre === null) throw new Error('prémisse : aucun bouton de barre latérale visible')
        const eU = await etat(page)
        const ui = await tenirSouris(page, PAPIER, 750, { b: barre })
        j.cas('(A) relâché au-dessus de la barre latérale : rien de prélevé, loupe partie, aucun trait', 'rouge · loupe non · traits =',
          { couleur: ui.apres.couleur, loupe: ui.apres.loupe, pendant: ui.pendant.loupe, traits: ui.apres.traits - eU.traits, barre },
          ui.pendant.loupe === true && ui.apres.couleur === rouge && ui.apres.loupe === false && ui.apres.traits === eU.traits)
        const e2 = await etat(page)
        const tap = await tenirSouris(page, [700, 200], 90)
        j.cas('(A) un tap bref (90 ms) reste un POINT', '+1 trait · rouge', { traits: tap.apres.traits - e2.traits, couleur: tap.apres.couleur },
          tap.apres.traits === e2.traits + 1 && tap.apres.couleur === rouge)
        const e3 = await etat(page)
        const ech = await tenirSouris(page, ENCRE, 750, { avantLacher: () => page.keyboard.press('Escape') })
        j.cas('(A) Échap pendant le maintien : loupe partie, rien de prélevé, aucun trait au relâché', 'loupe non · rouge · traits =',
          { loupe: ech.apres.loupe, couleur: ech.apres.couleur, traits: ech.apres.traits - e3.traits, pendant: ech.pendant.loupe },
          ech.pendant.loupe === true && ech.apres.loupe === false && ech.apres.couleur === rouge && ech.apres.traits === e3.traits)
      })

      await section(j, '(S) stylet', async () => {
        const { bleu } = couleurs
        await page.keyboard.press('2')
        await frame(page, 2)
        const e0 = await etat(page)
        // Un stylet TENU parle : un `pointermove` immobile toutes les 30 ms.
        const [x, y] = ENCRE
        const ev = (type, buttons) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, pointerType: 'pen', force: 0.5 })
        await ev('mousePressed', 1)
        for (let i = 0; i < 25; i++) {
          await ev('mouseMoved', 1)
          await page.waitForTimeout(30)
        }
        await frame(page, 2)
        const pendant = await etat(page)
        await ev('mouseReleased', 0)
        await page.waitForTimeout(80)
        await frame(page, 2)
        const apres = await etat(page)
        j.cas('(S) stylet tenu immobile sur le bleu : loupe pendant, BLEU au relâché, aucun trait', `loupe · ≈ ${bleu} · traits =`,
          { loupe: pendant.loupe, couleur: apres.couleur, traits: apres.traits - e0.traits },
          pendant.loupe === true && ecart(apres.couleur, bleu) <= 10 && apres.traits === e0.traits)
      })

      await section(j, '(G) gomme', async () => {
        await choisirOutil(page, 'gomme')
        await page.keyboard.press('2')
        await frame(page, 2)
        const e0 = await etat(page)
        const g = await tenirSouris(page, [900, 220], 750)
        j.cas('(G) la gomme tenue n’ouvre pas la pipette, la couleur ne change pas', 'loupe non · couleur =',
          { loupe: g.pendant.loupe, couleur: g.apres.couleur, avant: e0.couleur },
          g.pendant.loupe === false && g.apres.couleur === e0.couleur)
      })
      j.cas('(A)(S)(G) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
