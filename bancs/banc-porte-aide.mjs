/**
 * BANC « LA PORTE DE L'AIDE EST COMMUNE » (A85, leçon n°209).
 *
 * Sous un réglage d'Ajustement actif, la touche `?` ouvrait l'Aide sans passer
 * par la porte des bulles ⓘ : le premier Échap annulait alors le RÉGLAGE (il
 * passe avant les panneaux pleins) et laissait l'Aide ouverte. Le travail de
 * l'artiste était perdu pour fermer une aide.
 *
 * Ce banc lit l'état (`__encre.ajust()`, `__encre.texte()`), la classe `ouvert`
 * de `#aide` et le texte du toast — jamais un pixel.
 *
 * Témoin : sur la base (199dc21), A1, A2 et B (bouton sous réglage) rougissent ; N1-N3 (neutres) y sont
 * verts à l'identique.
 *
 *     ENCRE_URL=http://127.0.0.1:<port> npm run banc:porte-aide
 */

import { jouer, ouvrir } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'
const SEMIS = '?seed=1'

const etat = (page) => page.evaluate(() => ({
  aide: document.getElementById('aide').classList.contains('ouvert'),
  ajust: window.__encre.ajust().actif,
  reglage: JSON.stringify(window.__encre.ajust().reglage),
  texte: window.__encre.texte().actif,
  compo: window.__encre.texte().composition?.texte ?? null,
  toast: document.getElementById('toast').textContent ?? '',
}))

async function recharger(page) {
  await page.goto(BASE + '/' + SEMIS, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__encre)
}

/** Un réglage HSB réellement MODIFIÉ (teinte ≠ 0) par un glissé sur la toile. */
async function reglageModifie(page) {
  await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
  await page.mouse.move(700, 500)
  await page.mouse.down()
  await page.mouse.move(800, 500, { steps: 8 })
  await page.mouse.up()
  return etat(page)
}

await jouer('porte de l’Aide commune (A85)', async (j) => {
  for (const [w, h] of [[1320, 840], [1470, 800]]) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: SEMIS, w, h })
    try {
      /* ── A1-A2 : `?` sous un réglage modifié ── */
      {
        await recharger(page)
        const avant = await reglageModifie(page)
        j.cas(`${w} · prémisse : réglage actif et modifié`, 'ajust actif, teinte ≠ 0', avant,
          avant.ajust && JSON.parse(avant.reglage).h !== 0)
        await page.keyboard.press('?')
        const apres = await etat(page)
        j.cas(`${w} · A1 · « ? » sous réglage : Aide fermée, refus dit`, 'Aide fermée · toast « Appliquez ou annulez le réglage »',
          apres, !apres.aide && /Appliquez? ou annulez? le réglage/.test(apres.toast))
        await page.keyboard.press('Escape')
        const fin = await etat(page)
        // Échap annule le réglage : c'est sa fonction quand l'Aide n'est PAS
        // ouverte. Le défaut était qu'il le fasse en croyant fermer l'Aide.
        j.cas(`${w} · A2 · après « ? » puis Échap : rien ne reste ouvert derrière`, 'Aide fermée',
          fin, !fin.aide)
      }

      /* ── A3 : le réglage survit à « ? » (le cœur du défaut) ── */
      {
        await recharger(page)
        const avant = await reglageModifie(page)
        await page.keyboard.press('?')
        const apres = await etat(page)
        j.cas(`${w} · A3 · « ? » ne touche ni au réglage ni à l’effet`, 'ajust actif, réglage identique',
          { avant: avant.reglage, apres: apres.reglage, actif: apres.ajust },
          apres.ajust && apres.reglage === avant.reglage)
      }

      /* ── CP : l'oracle sait voir le dommage ── */
      {
        // Aide forcée ouverte par le DOM, comme l'ancien chemin `?` : Échap doit
        // alors annuler le réglage en laissant l'Aide ouverte, et A2 tomber.
        await recharger(page)
        await reglageModifie(page)
        await page.evaluate(() => document.getElementById('aide').classList.add('ouvert'))
        await page.keyboard.press('Escape')
        const fin = await etat(page)
        j.cas(`${w} · CP · Aide forcée ouverte puis Échap`, 'Aide fermée ET réglage gardé', fin,
          !fin.aide && fin.ajust, { contrePreuve: true })
      }

      /* ── B1-B2 : le bouton Aide du hub, sous réglage puis sous texte ── */
      // Le bouton vit dans le hub, caché pendant un réglage : on déclenche son
      // vrai listener (`pointerdown`), comme un tap périmé.
      for (const mode of ['réglage', 'texte']) {
        await recharger(page)
        if (mode === 'réglage') await reglageModifie(page)
        else await page.evaluate(() => { window.__encre.texteOps.ouvrir(450, 420); window.__encre.texteOps.taper('preuve') })
        const avant = await etat(page)
        await page.evaluate(() => document.getElementById('aide-ouvrir')
          .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })))
        const e = await etat(page)
        const refus = mode === 'réglage' ? /Appliquez? ou annulez? le réglage/ : /Posez? ou annulez? le texte/
        j.cas(`${w} · B · bouton Aide sous ${mode} : refus dit, état gardé`, 'Aide fermée · toast · réglage/texte identiques',
          e, !e.aide && refus.test(e.toast) && e.reglage === avant.reglage && e.compo === avant.compo && e.ajust === avant.ajust && e.texte === avant.texte)
      }

      /* ── B3 : Aide déjà ouverte, réglage ouvert ensuite : « ? » la ferme ── */
      {
        await recharger(page)
        await page.keyboard.press('?')
        await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
        const pre = await etat(page)
        if (!pre.aide) j.note(`${w} · B3 non joué : ouvrir un réglage referme déjà l’Aide (${JSON.stringify(pre)})`)
        else {
          await page.keyboard.press('?')
          const e = await etat(page)
          j.cas(`${w} · B3 · Aide ouverte sous réglage : « ? » la ferme toujours`, 'Aide fermée, réglage actif', e, !e.aide && e.ajust)
        }
      }

      /* ── N1 : sans réglage, `?` ouvre puis referme l'Aide ── */
      {
        await recharger(page)
        await page.keyboard.press('?')
        const ouverte = await etat(page)
        await page.keyboard.press('?')
        const fermee = await etat(page)
        j.cas(`${w} · N1 · « ? » ouvre puis ferme l’Aide`, 'ouverte puis fermée', { o: ouverte.aide, f: fermee.aide },
          ouverte.aide && !fermee.aide)
      }

      /* ── N2 : en texte, `?` s'écrit (la composition le prend) ── */
      {
        await recharger(page)
        await page.evaluate(() => { window.__encre.texteOps.ouvrir(450, 420); window.__encre.texteOps.taper('preuve') })
        await page.keyboard.press('?')
        const e = await etat(page)
        j.cas(`${w} · N2 · « ? » en texte : caractère tapé, Aide fermée`, 'composition « preuve? »', e,
          e.texte && e.compo === 'preuve?' && !e.aide)
      }

      /* ── N3 : Échap sous réglage, sans Aide : annule comme avant ── */
      {
        await recharger(page)
        await reglageModifie(page)
        await page.keyboard.press('Escape')
        const e = await etat(page)
        j.cas(`${w} · N3 · Échap sous réglage annule le réglage`, 'ajust inactif, Aide fermée', e, !e.ajust && !e.aide)
      }

      j.cas(`${w} · aucune erreur de page`, '0', erreurs.length ? erreurs.join(' / ').slice(0, 200) : '0', erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
