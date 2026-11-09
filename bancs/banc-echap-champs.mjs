/**
 * BANC ÉCHAP & CHAMPS — un contrôle qui se règle n'est pas un champ qui se saisit
 * (KO V9 de la campagne de finalisation, 2026-09-02).
 *
 * Le prédicat `dansUnChamp` (src/champs.ts) est PARTAGÉ par main.ts, tools.ts et
 * palette.ts ; texte.ts garde son prédicat large pour les caractères mais
 * prend l'étroit pour Échap. Ce banc joue les trois polarités que la garde a
 * nommées :
 *   1. focus sur un curseur `range` de la sidebar → les touches d'ÉTAT passent
 *      (`e` = gomme, `f` = cadrer) ;
 *   2. focus dans un champ de SAISIE (renommage de calque) → RIEN ne passe
 *      (`e`, `f`, Échap restent au champ) ;
 *   3. composition de texte vivante, focus sur `#tx-taille` (range du panneau
 *      Texte) → Échap POSE le bloc (l'éditeur le prend) et le panneau reste
 *      cohérent — avant la seconde garde, main.ts fermait le panneau pendant
 *      que la composition survivait.
 *
 *   ENCRE_URL=http://localhost:5174 npm run banc:echap
 */
import { frame, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil, etat } from './pilote.mjs'
import { appuyerTexte, ouvrirStyleTexte } from './barre-pilote.mjs'

const W = 1280, H = 800

await jouer('BANC ÉCHAP & CHAMPS — les touches d’état sous un curseur, jamais dans une saisie', async (j) => {
  const s = await ouvrir({ query: '?seed=1', w: W, h: H })
  const { page } = s
  try {
    /* 1 · curseur range focalisé : e et f passent */
    await choisirOutil(page, 'stylo')
    await page.focus('#curseur-taille')
    const focus1 = await page.evaluate(() => document.activeElement?.id)
    j.cas('prémisse · le focus est sur le curseur de taille', 'curseur-taille', focus1, focus1 === 'curseur-taille')
    await page.keyboard.press('e')
    await frame(page, 2)
    const e1 = await etat(page)
    j.cas('1 · `e` sous un curseur focalisé prend la GOMME (jumeau tools.ts)', 'gomme', `${e1.outil} / ${e1.outilModele}`, e1.outil === 'gomme' && e1.outilModele === 'eraser')
    const avantF = await page.evaluate(() => [window.__encre.camera.tx, window.__encre.camera.tzoom])
    await page.evaluate(() => { const c = window.__encre.camera; c.tx = 5000; c.x = 5000; c.dirty = true })
    await frame(page, 2)
    await page.keyboard.press('f')
    await frame(page, 4)
    const apresF = await page.evaluate(() => [window.__encre.camera.tx, window.__encre.camera.tzoom])
    j.cas('1 · `f` sous un curseur focalisé CADRE l’encre', 'tx revenu près de 0', `tx ${apresF[0].toFixed(0)} (était 5000, départ ${avantF[0].toFixed(0)})`, Math.abs(apresF[0]) < 2000)
    await page.keyboard.press('ArrowRight')
    await frame(page, 1)
    const t2 = await page.evaluate(() => +document.getElementById('curseur-taille').value)
    j.note(`flèche → sur le curseur focalisé : taille ${t2} (le curseur garde ses flèches)`)

    /* 2 · champ de saisie : rien ne passe */
    await choisirOutil(page, 'stylo')
    await page.click('#btn-calques')
    await page.waitForTimeout(150)
    // Un `input[type=text]` posé dans la page : le prédicat ne regarde que la
    // cible (tag + type), les champs de l'app (renommage de calque, hex, angle)
    // se comportent à l'identique — et celui-ci ne dépend d'aucun geste d'ouverture.
    const champ = await page.evaluate(() => {
      const el = document.createElement('input'); el.type = 'text'; el.id = 'banc-saisie'
      document.body.appendChild(el); el.focus(); return document.activeElement?.id ?? null
    })
    if (champ !== 'banc-saisie') {
      j.nonJoue('2 · champ de saisie', 'impossible de focaliser un input texte — à monter')
    } else {
      await page.keyboard.press('e')
      await frame(page, 2)
      const e2 = await etat(page)
      j.cas('2 · `e` dans un champ de SAISIE ne change PAS l’outil', 'brosse', `${e2.outil} (champ ${champ})`, e2.outil === 'brosse')
      await page.keyboard.press('Escape')
      await frame(page, 2)
    }
    await page.evaluate(() => { document.getElementById('banc-saisie')?.remove(); document.activeElement?.blur?.() })
    await page.keyboard.press('Escape')
    await frame(page, 2)

    /* 3 · texte : Échap avec focus sur #tx-taille pose le bloc */
    const traits0 = (await etat(page)).traits
    // Le panneau Texte s'ouvre par son bouton de barre (l'outil Texte) ; la
    // composition, elle, naît de `texteOps.ouvrir` (le tap sur le canvas).
    await appuyerTexte(page)
    await page.waitForTimeout(150)
    await page.evaluate(async () => {
      const E = window.__encre
      await E.texteOps.pretes()
      E.texteOps.reset()
      E.texteOps.ouvrir(400, 400)
      E.texteOps.taper('AB')
    })
    await frame(page, 2)
    const vivante = await page.evaluate(() => window.__encre.texteEnCours() === true)
    j.cas('prémisse · une composition de texte est vivante', 'oui', String(vivante), vivante)
    // Le curseur Taille vit dans la feuille Style, FERMÉE par défaut depuis le
    // compagnon (arbitrage (A) du lead) : « Aa Style » l'ouvre, puis le même focus.
    await ouvrirStyleTexte(page)
    const ouvertAvant = await page.evaluate(() => document.getElementById('texte')?.classList.contains('ouvert') === true)
    await page.focus('#tx-taille')
    const focus3 = await page.evaluate(() => document.activeElement?.id)
    j.cas('prémisse · panneau Texte ouvert, focus sur #tx-taille', 'ouvert, tx-taille', `${ouvertAvant}, ${focus3}`, ouvertAvant && focus3 === 'tx-taille')
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const apres = await page.evaluate(() => ({
      composition: window.__encre.texteEnCours() === true,
      panneau: document.getElementById('texte')?.classList.contains('ouvert') === true,
    }))
    const traits1 = (await etat(page)).traits
    j.cas('3 · Échap (focus sur un range du panneau Texte) POSE le bloc — l’éditeur le prend', 'composition finie, traits + contours de A et B (≥ 2)', `composition ${apres.composition} · traits ${traits0}→${traits1}`, !apres.composition && traits1 >= traits0 + 2)
    j.cas('3 · …et le panneau Texte n’a PAS été fermé sous la composition par main.ts', 'panneau tel qu’avant Échap', `ouvert ${apres.panneau} (avant ${ouvertAvant})`, apres.panneau === ouvertAvant)
    j.cas('contre-preuve · Échap n’aurait rien posé', 'doit tomber : traits inchangés', `${traits0}→${traits1}`, traits1 === traits0, { contrePreuve: true })
    j.cas('aucune erreur de page', 0, s.erreurs.length, s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
})
