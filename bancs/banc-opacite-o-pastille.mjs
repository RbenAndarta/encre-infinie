/**
 * BANC « O TENU = OPACITÉ DU CALQUE » ET « APPUI LONG SUR LA PASTILLE »
 * (Calques T11b) — `docs/ui-procreate/2-calques-couleurs.md` § A5 (raccourci
 * d'opacité) et § B10 (pastille de la barre haute).
 *
 * Par la vraie souris et le vrai clavier de Chrome headless, lu au DOCUMENT
 * (`__encre.stack` : opacité du calque ; `__encre.history` ; `__encre.strokes`)
 * et AU RENDU (barre `#opacite-o`, pastille `#pastille-couleur`, panneau) :
 *  (O) `o` tenu : la barre paraît (« 100 % ») ; posé + glisser de −100 px =
 *      −25 % EN DIRECT (opacité 0,75 au document, barre « 75 % », aucun pas
 *      d'historique, aucun trait) ; relâché = UN pas ; ⌘Z rend 100 % ; Échap
 *      pendant le glisser = rendu, aucun pas ; bornes 0 et 100 % ; `o` relâché :
 *      barre partie ; `o` dans une saisie : rien ; sans `o` le même geste DESSINE ;
 *  (P) pastille : tenir 500 ms = couleur précédente (la plus récente de
 *      l'History ≠ courante), SANS ouvrir le panneau, message ; tenir encore =
 *      retour (aller-retour) ; le trait suivant porte la couleur reprise ;
 *      taper = ouvre puis ferme le panneau (au relâché) ; un maintien qui glisse
 *      hors de 8 px n'est pas un maintien ; History vide : message, rien ne change.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : « aucun trait » lu sur un
 * glisser SANS `o` ; « panneau fermé » lu après un TAP ; « couleur reprise » lue
 * avant le maintien.
 *
 * ROUGE SUR LA BASE (54959c2) : `o` ne fait rien (le glisser dessine) ; la
 * pastille ouvre le panneau au posé, le maintien ne reprend rien.
 *
 *   ( export ENCRE_URL=http://127.0.0.1:4282/; node bancs/banc-opacite-o-pastille.mjs )
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, jouer, ouvrir, refuserPortProtege } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-opacite-o-pastille')
if (new URL(BASE).port === '7331') throw new Error('banc-opacite-o-pastille : port protégé')
const W = 1320
const H = 840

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
    const s = X.stack
    const l = s.layers().find((x) => x.id === s.activeId)
    const b = document.getElementById('opacite-o')
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
    const hex = m ? '#' + [m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('') : null
    const vivants = X.strokes.filter((t) => !t.deleted)
    return {
      op: l ? Math.round(l.opacity * 100) / 100 : null,
      histo: X.history.done.length,
      traits: vivants.length,
      dernier: vivants.at(-1)?.color ?? null,
      barre: b !== null && getComputedStyle(b).display !== 'none',
      barreVal: b?.querySelector('.val')?.textContent ?? null,
      couleur: hex,
      palette: document.getElementById('palette').classList.contains('ouvert'),
      toast: document.getElementById('toast')?.textContent ?? '',
    }
  })

/** Un glisser réel (souris) de (x, y) à (x + dx, y), en `steps`. */
async function glisser(page, x, y, dx, o = {}) {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + (o.dy ?? 0), { steps: o.steps ?? 10 })
  await frame(page, 1)
  const pendant = await etat(page)
  if (o.avantLacher) await o.avantLacher()
  await page.mouse.up()
  await page.waitForTimeout(80)
  await frame(page, 1)
  return pendant
}

const toileSous = (page, x, y) => page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.tagName === 'CANVAS', [x, y])

/** Un maintien réel sur la pastille : posé, `ms` immobile (ou décalé de `dx`), relâché. */
async function tenirPastille(page, ms = 650, dx = 0) {
  const r = await page.evaluate(() => {
    const b = document.getElementById('btn-couleur').getBoundingClientRect()
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
  })
  await page.mouse.move(r.x, r.y)
  await page.mouse.down()
  if (dx !== 0) await page.mouse.move(r.x + dx, r.y, { steps: 4 })
  await page.waitForTimeout(ms)
  const pendant = await etat(page)
  if (dx !== 0) await page.mouse.move(r.x, r.y, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(120)
  return pendant
}

await jouer('O TENU = OPACITÉ DU CALQUE, APPUI LONG SUR LA PASTILLE (T11b)', async (j) => {
  /* ───────── 1. O tenu + glisser ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '1. O + glisser', async () => {
        const P = [700, 430]
        if (!(await toileSous(page, P[0], P[1]))) throw new Error('prémisse : pas de toile sous le point')
        const e0 = await etat(page)
        if (e0.op !== 1) throw new Error(`prémisse : opacité ${e0.op}`)
        await page.keyboard.down('o')
        await page.waitForTimeout(40)
        const arme = await etat(page)
        j.cas('(O) o TENU : la barre « Opacité du calque » paraît, à 100 %', 'barre · « 100 % »', { barre: arme.barre, val: arme.barreVal },
          arme.barre && arme.barreVal === '100 %')
        const pendant = await glisser(page, P[0], P[1], -100)
        const e1 = await etat(page)
        j.cas('(O) glisser de −100 px : −25 % EN DIRECT (document 0,75, barre « 75 % »), aucun pas, aucun trait', 'op 0,75 · « 75 % » · histo = · traits =',
          { op: pendant.op, val: pendant.barreVal, histo: pendant.histo - e0.histo, traits: pendant.traits - e0.traits },
          pendant.op === 0.75 && pendant.barreVal === '75 %' && pendant.histo === e0.histo && pendant.traits === e0.traits)
        j.cas('(O) le relâché ENGAGE : 0,75, UN pas d’historique, toujours aucun trait', 'op 0,75 · +1 pas · traits =',
          { op: e1.op, histo: e1.histo - e0.histo, traits: e1.traits - e0.traits },
          e1.op === 0.75 && e1.histo === e0.histo + 1 && e1.traits === e0.traits)
        // Échap pendant un glisser : rendu.
        await glisser(page, P[0], P[1], -80, { avantLacher: () => page.keyboard.press('Escape') })
        const e2 = await etat(page)
        j.cas('(O) Échap pendant le glisser : l’opacité d’avant RENDUE (0,75), aucun pas', 'op 0,75 · histo =', { op: e2.op, histo: e2.histo - e1.histo },
          e2.op === 0.75 && e2.histo === e1.histo)
        // Bornes.
        await glisser(page, P[0], P[1], 300)
        const haut = await etat(page)
        await glisser(page, P[0] + 200, P[1], -600)
        const bas = await etat(page)
        j.cas('(O) bornes : +300 px plafonne à 100 %, −600 px plancher à 0 %', '1 puis 0', { haut: haut.op, bas: bas.op, val: bas.barreVal }, haut.op === 1 && bas.op === 0 && bas.barreVal === '0 %')
        await page.keyboard.up('o')
        await page.waitForTimeout(40)
        const lache = await etat(page)
        j.cas('(O) o relâché : la barre part', 'barre cachée', lache.barre, lache.barre === false)
        // ⌘Z ×3 : 0 → 1 → 0,75 → 1.
        for (let i = 0; i < 3; i++) await page.keyboard.press('Meta+z')
        await page.waitForTimeout(80)
        const e3 = await etat(page)
        j.cas('(O) ⌘Z ×3 défait les trois réglages (retour à 100 %)', 'op 1', e3.op, e3.op === 1)
        // ⌘Z PENDANT le glisser : refusé (sinon le relâché partirait d'un « avant » périmé).
        await page.keyboard.down('o')
        const z0 = await etat(page)
        await page.mouse.move(P[0], P[1])
        await page.mouse.down()
        await page.mouse.move(P[0] - 40, P[1], { steps: 5 })
        await page.keyboard.press('Meta+z')
        await page.waitForTimeout(60)
        const zPendant = await etat(page)
        await page.mouse.up()
        await page.keyboard.up('o')
        await page.waitForTimeout(60)
        const z1 = await etat(page)
        await page.keyboard.press('Meta+z')
        await page.waitForTimeout(60)
        const z2 = await etat(page)
        j.cas('(O) ⌘Z PENDANT le glisser : refusé et dit ; le relâché engage UN pas, que ⌘Z défait ensuite', 'histo = pendant · toast · +1 · retour à 1',
          { pendant: zPendant.histo - z0.histo, toast: zPendant.toast, apres: z1.histo - z0.histo, op: z1.op, defait: z2.op },
          zPendant.histo === z0.histo && /réglage d’opacité/.test(zPendant.toast) && z1.histo === z0.histo + 1 && z1.op === 0.9 && z2.op === 1)
        // ⌘ enfoncé pendant que o est tenu : o DÉSARMÉ (macOS perd son keyup).
        await page.keyboard.down('o')
        await page.keyboard.down('Meta')
        await page.keyboard.up('Meta')
        await page.waitForTimeout(40)
        const desarme = await etat(page)
        const d0 = await etat(page)
        await glisser(page, P[0], P[1] + 100, -60)
        const d1 = await etat(page)
        await page.keyboard.up('o')
        j.cas('(O) ⌘ enfoncé pendant que o est tenu : o DÉSARMÉ (barre partie, le glisser suivant dessine)', 'barre cachée · +1 trait · op =',
          { barre: desarme.barre, traits: d1.traits - d0.traits, op: d1.op },
          desarme.barre === false && d1.traits === d0.traits + 1 && d1.op === d0.op)
        await page.keyboard.press('Meta+z')
        await page.waitForTimeout(60)
        // Sans o : le même glisser DESSINE.
        const e4 = await etat(page)
        await glisser(page, P[0], P[1] + 60, -100)
        const e5 = await etat(page)
        j.cas('CONTRE-PREUVE — « aucun trait » lu sur un glisser SANS o', 'traits =', e5.traits - e4.traits, e5.traits === e4.traits, { contrePreuve: true })
        j.cas('(O) sans o, le glisser dessine et l’opacité ne bouge pas', '+1 trait · op 1', { traits: e5.traits - e4.traits, op: e5.op }, e5.traits === e4.traits + 1 && e5.op === 1)
        // o dans une saisie : rien.
        await page.evaluate(() => {
          const i = document.createElement('input')
          i.id = 'banc-saisie'
          i.style.cssText = 'position:fixed;left:10px;bottom:10px'
          document.body.appendChild(i)
          i.focus()
        })
        await page.keyboard.down('o')
        await page.waitForTimeout(40)
        const saisie = await etat(page)
        await page.keyboard.up('o')
        const tape = await page.evaluate(() => document.getElementById('banc-saisie').value)
        j.cas('(O) o tapé dans une SAISIE : la lettre s’écrit, aucune barre', 'valeur « o » · pas de barre', { tape, barre: saisie.barre }, tape === 'o' && !saisie.barre)
      })
      j.cas('1 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 2. appui long sur la pastille ───────── */
  {
    const HIST = ['#aa2200', '#0055cc']
    const { page, erreurs, fermer } = await ouvrir({
      base: BASE,
      w: W,
      h: H,
      query: '?seed=1',
      init: (h) => {
        try {
          localStorage.setItem('encre-couleur-history-v1', JSON.stringify(h))
        } catch {}
      },
      initArg: HIST,
    })
    try {
      await section(j, '2. pastille', async () => {
        const e0 = await etat(page)
        if (e0.couleur === null || HIST.includes(e0.couleur)) throw new Error(`prémisse : couleur de départ ${e0.couleur}`)
        j.cas('CONTRE-PREUVE — « couleur reprise » lue AVANT le maintien', HIST[0], e0.couleur, e0.couleur === HIST[0], { contrePreuve: true })
        const pendant = await tenirPastille(page)
        const e1 = await etat(page)
        j.cas('(P) tenir 500 ms : la couleur PRÉCÉDENTE (la plus récente de l’History), panneau FERMÉ, message', `${HIST[0]} · fermé · « Couleur précédente reprise »`,
          { couleur: e1.couleur, palette: e1.palette, pendant: pendant.palette, toast: e1.toast },
          e1.couleur === HIST[0] && !e1.palette && !pendant.palette && /Couleur précédente reprise/.test(e1.toast))
        await tenirPastille(page)
        const e2 = await etat(page)
        j.cas('(P) tenir encore : ALLER-RETOUR, la couleur quittée revient', e0.couleur, e2.couleur, e2.couleur === e0.couleur && !e2.palette)
        await tenirPastille(page)
        const e3 = await etat(page)
        // Le trait suivant porte la couleur reprise.
        const avant = await etat(page)
        await page.mouse.move(600, 420)
        await page.mouse.down()
        await page.mouse.move(700, 440, { steps: 8 })
        await page.mouse.up()
        await page.waitForTimeout(80)
        const e4 = await etat(page)
        j.cas('(P) le trait suivant porte la couleur reprise (au document)', HIST[0], { couleur: e3.couleur, trait: e4.dernier, n: e4.traits - avant.traits },
          e3.couleur === HIST[0] && e4.traits === avant.traits + 1 && String(e4.dernier).toLowerCase() === HIST[0])
        // Taper = ouvre (au relâché), re-taper = ferme.
        await page.click('#btn-couleur')
        await page.waitForTimeout(120)
        const t1 = await etat(page)
        j.cas('CONTRE-PREUVE — « panneau fermé » lu après un TAP', 'fermé', t1.palette, t1.palette === false, { contrePreuve: true })
        await page.click('#btn-couleur')
        await page.waitForTimeout(120)
        const t2 = await etat(page)
        j.cas('(P) taper ouvre le panneau, re-taper le ferme ; aucune couleur changée', 'ouvert · fermé · couleur =', { t1: t1.palette, t2: t2.palette, couleur: t2.couleur },
          t1.palette === true && t2.palette === false && t2.couleur === e4.couleur)
        // Un maintien qui GLISSE (> 8 px) : pas de reprise ; relâché sur la pastille = tap.
        const c0 = await etat(page)
        await tenirPastille(page, 650, 14)
        const c1 = await etat(page)
        j.cas('(P) maintien qui glisse de 14 px : AUCUNE reprise, le relâché sur la pastille reste un tap (panneau ouvert)', 'couleur = · panneau ouvert', { couleur: c1.couleur, palette: c1.palette },
          c1.couleur === c0.couleur && c1.palette === true)
        await page.click('#btn-couleur')
        await page.waitForTimeout(100)
        // Au CLAVIER (tap rejoué par Entrée) : toujours un tap.
        await page.focus('#btn-couleur')
        await page.keyboard.press('Enter')
        await page.waitForTimeout(120)
        const k1 = await etat(page)
        j.cas('(P) au CLAVIER (Entrée sur la pastille) : un tap, le panneau s’ouvre', 'ouvert', k1.palette, k1.palette === true)
      })
      j.cas('2 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 3. History vide ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1', init: () => { try { localStorage.removeItem('encre-couleur-history-v1') } catch {} } })
    try {
      await section(j, '3. History vide', async () => {
        const e0 = await etat(page)
        await tenirPastille(page)
        const e1 = await etat(page)
        j.cas('(P) History VIDE : rien ne change, panneau fermé, un message le dit', 'couleur = · fermé · « Pas de couleur précédente »', { couleur: e1.couleur, palette: e1.palette, toast: e1.toast },
          e1.couleur === e0.couleur && !e1.palette && /Pas de couleur précédente/.test(e1.toast))
      })
      j.cas('3 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
