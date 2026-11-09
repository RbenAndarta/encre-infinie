/**
 * BANC UI P0 (suite) — les quatre défauts d'interface restés du lot P0
 * (`docs/atelier/feuille-de-route-finalisation.md` § P6 ; étude 4 § 6 n°2 et n°5).
 *
 *  1. FOCUS ET FRAPPE (A27, U1, U2). Une composition de texte vit, le focus est
 *     resté sur le curseur Taille du panneau : les lettres doivent aller au BLOC
 *     (et pas aux raccourcis : X permutait les couleurs, E prenait la gomme, `[`
 *     changeait la taille, ⌘Z défaisait un trait d'avant) ; un clic dans la boîte
 *     rend le clavier à la composition (les flèches bougent le curseur de texte,
 *     plus le curseur Taille). Dans un champ de SAISIE du DOM (le champ
 *     hexadécimal) Espace s'écrit (le pan la confisquait), aucune lettre ne
 *     change d'outil, rien ne vole le focus ; Échap SORT du champ, le second
 *     Échap ferme le sélecteur.
 *  1 bis. LA SAISIE QU'ON QUITTE (les deux blocages de la garde) : une saisie
 *     restée focalisée pendant qu'on redessine est quittée au posé sur la toile
 *     (Espace + glisser panne, ne pose pas de trait) ; Échap ABANDONNE une
 *     saisie partielle (rien d'écrit), un menu déroulant et une case compris.
 *  2. LA CONSIGNE DU FLOU DE MOUVEMENT (A26). À l'entrée, un toast « Glisse dans
 *     le sens de la traînée : la longueur règle la course », et la ligne d'aide
 *     de la carte dit le geste 2D, plus « glisse horizontalement ». Le Flou
 *     gaussien garde sa phrase. Les trois infobulles de la barre (Ajustements,
 *     Guides, Actions) — corrigées en 5952c4c — restent justes.
 *  3. LE CLAVIER DES MENUS. Entrée et Espace sur un bouton focalisé par Tab
 *     l'activent — entrées du menu Ajustements, clé et onglets du Hub Actions,
 *     menu du calque —, EXACTEMENT une fois (une bascule change une fois, la
 *     rafale d'Annuler fait un pas), jamais un bouton qu'on ne peut pas toucher
 *     (couvert), et le focus clavier se voit (anneau à l'accent du thème). Un
 *     bouton CLIQUÉ ne prend pas Espace (le pan), et toucher la toile rend le
 *     clavier.
 *  4. LE PINCEMENT. Un pincement de trackpad (Chrome le livre en `wheel` +
 *     `ctrlKey`) au-dessus d'un panneau ou de la barre ne zoome ni la PAGE
 *     (`visualViewport.scale`) ni la caméra ; au-dessus de la toile il zoome la
 *     caméra comme avant ; le glissé à deux doigts défile toujours un panneau.
 *
 * Tout passe par des événements DE CONFIANCE (CDP : clavier, souris, pincement
 * synthétisé par `Input.synthesizePinchGesture`) — un `KeyboardEvent` fabriqué en
 * page ne déclenche ni activation native ni zoom de page, il ne prouverait rien.
 * Une page NEUVE par défaut : un zoom de page ou une composition laissés par un
 * cas ne doivent pas fausser le suivant.
 *
 *   ENCRE_URL=http://localhost:5322 npm run banc:ui-p0b
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { champHexCouleurs, choisirOutil, detacherCouleurs, etat } from './pilote.mjs'
import { ouvrirPreferences, reglerCurseurPreference } from './prefs-pilote.mjs'
import { appuyerTexte, ouvrirPellicule, ouvrirReperes, ouvrirStyleTexte } from './barre-pilote.mjs'

const W = 1320, H = 840
const QUERY = process.env.BANC_QUERY ?? '?seed=300'
const CONSIGNE = 'Glissez dans le sens de la traînée : la longueur règle la course'

/** Focus CLAVIER sur un élément : une vraie frappe d'abord (la modalité clavier
 * de Chrome), puis le focus demandé visible. Rend ce que la page en dit.
 *
 * Le focus courant est d'abord RELÂCHÉ : un bouton déjà focalisé (cliqué à la
 * souris) ne rejoue pas de `focusin` quand on le refocalise, et c'est au
 * `focusin` que l'app relève la modalité (`suivreLeFocus`). Sans ce relâché, le
 * banc croirait tester un focus clavier sur un focus souris. */
async function focusClavier(page, sel) {
  await page.keyboard.press('Shift')
  return page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return { ok: false, raison: 'absent' }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    el.focus({ focusVisible: true })
    return { ok: document.activeElement === el && el.matches(':focus-visible'), actif: document.activeElement?.id ?? document.activeElement?.tagName }
  }, sel)
}

const ouvert = (page, id) => page.evaluate((i) => document.getElementById(i)?.classList.contains('ouvert') === true, id)
const pastille = (page) => page.evaluate(() => getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
const actifId = (page) => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName || null)
const composition = (page) => page.evaluate(() => {
  const c = window.__encre.texte().composition
  return c === null ? null : { texte: c.texte, caret: c.caret }
})
/** Le toast RÉELLEMENT montré (classe et opacité rendue), et son texte. */
const toast = (page) => page.evaluate(() => {
  const t = document.getElementById('toast')
  return { vu: t.classList.contains('visible') && Number(getComputedStyle(t).opacity) > 0.99, texte: t.textContent }
})

/** Une composition neuve « AB », le focus posé sur le curseur Taille du panneau
 * Texte — l'état exact du constat A27 (« poser, régler la taille, taper »). */
async function compositionSurCurseur(page) {
  await page.evaluate(async () => {
    const E = window.__encre
    if (E.texteEnCours()) E.texteOps.annuler()
    await E.texteOps.pretes()
    E.texteOps.reset()
  })
  if (!(await ouvert(page, 'texte'))) {
    await appuyerTexte(page)
    await page.waitForTimeout(150)
  }
  // Le bloc se pose À DROITE du panneau Texte, jamais dessous. Il était à 560 px
  // en dur : depuis P6 le panneau s'ancre sous le bloc Encre de la barre
  // (310 → 612 px), et le centre de la boîte tombait sur son curseur Taille —
  // le clic « dans la boîte » du cas 1d cliquait le panneau (mesuré :
  // `elementFromPoint` = `tx-taille`). Dérivé du panneau RENDU, pas d'un chiffre.
  const x = await page.evaluate(() => Math.round(document.getElementById('texte').getBoundingClientRect().right) + 120)
  await page.evaluate((px) => {
    const E = window.__encre
    E.texteOps.ouvrir(E.camera.screenToWorld(px, 420)[0], E.camera.screenToWorld(px, 420)[1])
    E.texteOps.taper('AB')
  }, x)
  await frame(page, 2)
  // Le curseur Taille vit dans la feuille Style, FERMÉE par défaut depuis le
  // compagnon (arbitrage (A) du lead) : « Aa Style » l'ouvre, puis le même focus.
  await ouvrirStyleTexte(page)
  await page.focus('#tx-taille')
  return page.evaluate(() => ({
    vivante: window.__encre.texteEnCours() === true,
    focus: document.activeElement?.id,
    taille: +document.getElementById('tx-taille').value,
  }))
}

/** Centre ÉCRAN de la boîte de texte, dérivé du monde (leçon n°46). */
const centreBoite = (page) => page.evaluate(() => {
  const E = window.__encre
  const c = E.texte().composition
  const hD = Math.max(c.hauteur, E.texte().etat.taille)
  const wx = c.bx + c.bl / 2
  const wy = c.by + hD / 2 / c.zoomBase
  return [E.camera.worldToScreenX(wx, wy), E.camera.worldToScreenY(wx, wy)]
})

await jouer('BANC UI P0 (suite) — focus et frappe, flou de mouvement, clavier des menus, pincement', async (j) => {
  /* ═══════════════ 1. FOCUS ET FRAPPE ═══════════════ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await page.waitForTimeout(500)
      // Un trait À DÉFAIRE, pour que ⌘Z ait quelque chose à défaire à tort.
      await choisirOutil(page, 'stylo')
      await geste(cdp, segment(200, 700, 420, 640, 24), { type: 'pen' })
      await page.waitForTimeout(300)
      const traits0 = (await etat(page)).traits

      // 1a — les lettres de RACCOURCI vont au bloc.
      const p1 = await compositionSurCurseur(page)
      j.cas('prémisse 1 · composition « AB » vivante, focus sur #tx-taille', 'vivante · tx-taille', p1, p1.vivante && p1.focus === 'tx-taille')
      const avant = { pastille: await pastille(page), e: await etat(page) }
      for (const k of ['x', 'e', 'c', 'k', '[']) await page.keyboard.press(k)
      await frame(page, 2)
      const apres = { pastille: await pastille(page), e: await etat(page), c: await composition(page), pal: await ouvert(page, 'palette') }
      j.cas('1a · x e c k [ tapés, focus sur le curseur Taille : tout va au BLOC',
        'texte « ABxeck[ » · pastille, outil, verrou, taille inchangés · sélecteur fermé',
        { texte: apres.c?.texte, pastille: [avant.pastille, apres.pastille], outil: apres.e.outilModele, verrou: [avant.e.verrou, apres.e.verrou], taille: [avant.e.taille, apres.e.taille], palette: apres.pal },
        apres.c?.texte === 'ABxeck[' && apres.pastille === avant.pastille && apres.e.outilModele === avant.e.outilModele &&
          apres.e.verrou === avant.e.verrou && apres.e.taille === avant.e.taille && !apres.pal)

      // 1b — Espace et Retour arrière vont au bloc.
      await compositionSurCurseur(page)
      await page.keyboard.press(' ')
      const avecEspace = await composition(page)
      await page.keyboard.press('Backspace')
      await page.keyboard.press('Backspace')
      const apresRetour = await composition(page)
      j.cas('1b · Espace puis deux Retour arrière (focus sur le curseur) : « AB » → « AB  » → « A »',
        '« AB » + espace, puis « A »', { espace: avecEspace?.texte, retour: apresRetour?.texte },
        avecEspace?.texte === 'AB ' && apresRetour?.texte === 'A')

      // 1c — ⌘Z ne défait pas un trait d'AVANT sous le bloc.
      await compositionSurCurseur(page)
      await page.keyboard.press('Meta+z')
      await frame(page, 2)
      const t1c = (await etat(page)).traits
      const c1c = await composition(page)
      j.cas('1c · ⌘Z pendant la composition (focus sur le curseur) : AUCUN trait défait, le bloc vit',
        `traits = ${traits0} · composition « AB »`, { traits: t1c, composition: c1c?.texte ?? null },
        t1c === traits0 && c1c?.texte === 'AB')

      // 1d — un clic DANS la boîte rend le clavier à la composition.
      await compositionSurCurseur(page)
      const [bx, by] = await centreBoite(page)
      await geste(cdp, [[bx, by]], { type: 'mouse' })
      await frame(page, 2)
      const focus1d = await actifId(page)
      const c1d0 = await composition(page)
      const taille1d0 = await page.evaluate(() => +document.getElementById('tx-taille').value)
      await page.keyboard.press('ArrowLeft')
      await frame(page, 1)
      const c1d1 = await composition(page)
      const taille1d1 = await page.evaluate(() => +document.getElementById('tx-taille').value)
      j.cas('1d · clic dans la boîte : le curseur Taille rend le focus, ← bouge le curseur de TEXTE',
        'focus ≠ tx-taille · caret −1 · taille inchangée',
        { focus: focus1d, caret: [c1d0?.caret, c1d1?.caret], taille: [taille1d0, taille1d1] },
        focus1d !== 'tx-taille' && c1d0 !== null && c1d1 !== null && c1d1.caret === c1d0.caret - 1 && taille1d1 === taille1d0)
      // CONTRE-PREUVE : le même relevé AVANT le clic (focus encore sur le curseur)
      // doit être vu comme « focus pris » — sinon l'instrument ne sait pas le dire.
      await compositionSurCurseur(page)
      const focusAvantClic = await actifId(page)
      j.cas('1d′ · sans clic dans la boîte, le focus est ENCORE sur le curseur (le relevé sait le voir)',
        'focus ≠ tx-taille', { focus: focusAvantClic }, focusAvantClic !== 'tx-taille', { contrePreuve: true })

      // 1i — un bouton du panneau CLIQUÉ à la souris (Chrome lui donne le focus)
      // ne prend pas l'Espace de la frappe : « Réinitialiser » cliqué, la taille
      // remise à 80, puis Espace → l'espace va au bloc et la taille reste 80 (un
      // bouton ré-activé l'aurait remise à 64).
      await compositionSurCurseur(page)
      await page.click('#tx-reset')
      await page.waitForTimeout(100)
      const f1i = await page.evaluate(() => ({ id: document.activeElement?.id, fv: document.activeElement?.matches(':focus-visible') }))
      await page.evaluate(() => window.__encre.texteOps.taille(80))
      await page.keyboard.press(' ')
      await page.waitForTimeout(100)
      const r1i = { texte: (await composition(page))?.texte, taille: await page.evaluate(() => window.__encre.texte().etat.taille) }
      j.cas('1i · « Réinitialiser » cliqué à la souris puis Espace : l’espace va au BLOC, le bouton ne se rejoue pas',
        'texte « AB  » · taille 80', { focus: f1i, ...r1i }, r1i.texte === 'AB ' && r1i.taille === 80)

      // 1e — Échap (focus sur le curseur) pose toujours le bloc (V9, non-régression).
      await compositionSurCurseur(page)
      const tAvant1e = (await etat(page)).traits
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const vivante1e = await page.evaluate(() => window.__encre.texteEnCours())
      const tApres1e = (await etat(page)).traits
      j.cas('1e · Échap (focus sur le curseur) POSE le bloc (non-régression V9)',
        'composition finie · traits + contours de A et B', { vivante: vivante1e, traits: [tAvant1e, tApres1e] },
        !vivante1e && tApres1e >= tAvant1e + 2)
      // Nettoyage : le texte posé repart par ⌘Z (focus rendu au document).
      await page.evaluate(() => document.activeElement?.blur?.())
      await page.keyboard.press('Meta+z')
      await frame(page, 2)
      if (await ouvert(page, 'texte')) await appuyerTexte(page)
      await page.waitForTimeout(150)

      // 1f — le champ hexadécimal du sélecteur : Espace s'écrit, les lettres ne
      // changent rien, le focus reste.
      await choisirOutil(page, 'stylo')
      await page.click('#btn-couleur')
      await page.waitForTimeout(200)
      // Le champ vit dans l'en-tête sur les arbres d'avant le bloc 7 (Couleurs
      // T3), dans l'onglet Valeur depuis : `champHexCouleurs` le rend visible.
      const hexSel = await champHexCouleurs(page)
      const hexVu = hexSel !== null
      if (!hexVu) {
        j.nonJoue('1f · champ hexadécimal', 'aucun champ hexadécimal rendu (en-tête ni onglet Valeur) — vérifier la vue du panneau Couleur')
      } else {
        await page.click(hexSel, { clickCount: 3 })
        await page.keyboard.press('Backspace')
        const e1f0 = await etat(page)
        const dbg0 = await page.evaluate(() => document.getElementById('debug')?.style.display ?? null)
        await page.keyboard.type('be cd', { delay: 20 })
        await frame(page, 2)
        const r1f = await page.evaluate((s) => ({ valeur: document.querySelector(s).value, focus: document.activeElement === document.querySelector(s) }), hexSel)
        const e1f1 = await etat(page)
        const dbg1 = await page.evaluate(() => document.getElementById('debug')?.style.display ?? null)
        const pal1f = await ouvert(page, 'palette')
        j.cas('1f · « be cd » tapé dans le champ hexadécimal : l’espace s’écrit, aucune lettre ne pilote, le focus reste',
          'valeur « be cd » · focus au champ · outil inchangé · sélecteur ouvert · debug inchangé',
          { ...r1f, outil: [e1f0.outilModele, e1f1.outilModele], palette: pal1f, debug: [dbg0, dbg1] },
          r1f.valeur === 'be cd' && r1f.focus && e1f1.outilModele === e1f0.outilModele && pal1f && dbg1 === dbg0)

        // 1g — Échap SORT du champ ; le second Échap ferme le sélecteur.
        await page.keyboard.press('Escape')
        await frame(page, 2)
        const g1 = { focus: await page.evaluate((s) => document.activeElement === document.querySelector(s), hexSel), palette: await ouvert(page, 'palette') }
        await page.keyboard.press('Escape')
        await frame(page, 2)
        const g2 = { palette: await ouvert(page, 'palette') }
        j.cas('1g · Échap dans le champ hexadécimal : le 1er quitte le champ (sélecteur ouvert), le 2e ferme le sélecteur',
          '1er : focus quitté, ouvert · 2e : fermé', { premier: g1, second: g2 },
          !g1.focus && g1.palette && !g2.palette)
      }

      // 1h — un renommage de calque (non-régression) : l'espace et les lettres
      // restent au champ.
      await page.click('#btn-calques')
      await page.waitForTimeout(200)
      await page.dblclick('#calques .rangée .nom')
      await page.waitForTimeout(150)
      const renom = await page.evaluate(() => document.activeElement?.tagName === 'INPUT')
      if (!renom) {
        j.nonJoue('1h · renommage de calque', 'le double-clic sur le nom n’a pas ouvert de champ')
      } else {
        await page.keyboard.press('Meta+a')
        await page.keyboard.type('a e b', { delay: 20 })
        const v1h = await page.evaluate(() => document.activeElement?.value ?? null)
        const e1h = await etat(page)
        j.cas('1h · renommage de calque : « a e b » s’écrit, l’outil ne change pas (non-régression)',
          'valeur « a e b » · outil stylo', { valeur: v1h, outil: e1h.outilModele }, v1h === 'a e b' && e1h.outilModele === 'pen')
        await page.keyboard.press('Escape')
        await page.waitForTimeout(100)
      }
      j.cas('1 · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════ 1 bis. LA SAISIE QU'ON QUITTE (garde du lot P0, trois blocages) ═══════════
   *
   * (a) ENTRÉE VALIDE ET QUITTE : un code hexadécimal validé par Entrée, puis
   *     TOUT DE SUITE Espace + glisser. Entrée validait sans rendre le focus :
   *     l'Espace pressé AVANT le posé allait au champ (une espace tapée) et le
   *     glissé posait un trait. Mesuré par la garde : panneau détaché, pan 0 et
   *     +1 trait ; panneau ancré, pan 0, geste perdu, deux `change`. Attendu, les
   *     DEUX présentations : un seul `change` (la couleur est prise), focus
   *     rendu, un PAN, aucun trait, champ intact.
   * (a′) FOCUS FANTÔME : une saisie EN COURS (sans Entrée) puis un trait sur la
   *     toile — le posé quitte le champ ; Espace + glisser panne ensuite, et les
   *     lettres d'outil sont revenues.
   * (b) ÉCHAP ABANDONNE : « 12 » tapé dans Teinte puis Échap — rien d'écrit.
   *     Le premier jet quittait le champ par `blur`, donc son `change` VALIDAIT
   *     la saisie partielle. Un menu déroulant et une case suivent la même règle.
   */
  /** Ouvre le sélecteur (DÉTACHÉ ou ancré) et rend le champ hexadécimal visible
   * de son en-tête, ses `change` comptés. */
  const champHex = async (page, detache) => {
    await choisirOutil(page, 'stylo')
    await page.click('#btn-couleur')
    await page.waitForTimeout(200)
    if (detache) {
      await detacherCouleurs(page)
      await page.waitForTimeout(300)
    }
    const sel = await champHexCouleurs(page)
    return page.evaluate((sel) => {
      const el = sel === null ? null : [...document.querySelectorAll(sel)].find((e) => e.getBoundingClientRect().width > 0)
      if (!el) return null
      el.id = el.id || 'banc-hex'
      window.__changesHex = 0
      el.addEventListener('change', () => { window.__changesHex++ })
      const r = el.getBoundingClientRect()
      return { id: el.id, x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }, sel)
  }
  const ecranOrigine = (page) => page.evaluate(() => { const c = window.__encre.camera; return [c.worldToScreenX(0, 0), c.worldToScreenY(0, 0)] })
  /** Espace tenu + glisser sur la toile : le pan (px écran de l'origine) et les traits posés. */
  const espaceGlisser = async (page, cdp) => {
    const t0 = (await etat(page)).traits
    const c0 = await ecranOrigine(page)
    await page.keyboard.down(' ')
    await geste(cdp, [[500, 500], [540, 520], [580, 540], [620, 560]], { type: 'mouse' })
    await frame(page, 3)
    await page.keyboard.up(' ')
    const c1 = await ecranOrigine(page)
    return { pan: Math.round(c1[0] - c0[0]), traits: (await etat(page)).traits - t0 }
  }
  for (const detache of [true, false]) {
    const nom = detache ? 'détaché' : 'ancré'
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await page.waitForTimeout(500)
      const hex = await champHex(page, detache)
      if (hex === null) {
        j.nonJoue(`1j · Entrée puis Espace + glisser (${nom})`, 'le champ hexadécimal de l’en-tête du sélecteur n’est pas rendu')
      } else {
        await page.mouse.click(hex.x, hex.y, { clickCount: 3 })
        await page.keyboard.type('00ff00')
        await page.keyboard.press('Enter')
        await frame(page, 2)
        const apresEntree = {
          focus: await actifId(page),
          valeur: await page.evaluate((i) => document.getElementById(i).value, hex.id),
          pastille: await pastille(page),
        }
        const eg = await espaceGlisser(page, cdp)
        const valeurApres = await page.evaluate((i) => document.getElementById(i).value, hex.id)
        const changes = await page.evaluate(() => window.__changesHex)
        j.cas(`1j · hexadécimal « 00ff00 » + Entrée puis TOUT DE SUITE Espace + glisser (${nom}) : pris, quitté, PAN, 0 trait`,
          'focus rendu · 1 change · pastille verte · pan > 100 px · 0 trait · champ intact',
          { ...apresEntree, pan: eg.pan, traits: eg.traits, valeurApres, changes },
          apresEntree.focus !== hex.id && changes === 1 && apresEntree.pastille === 'rgb(0, 255, 0)' &&
            eg.pan > 100 && eg.traits === 0 && valeurApres === apresEntree.valeur)
      }
      j.cas(`1j · aucune erreur de page (${nom})`, 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await page.waitForTimeout(500)
      const hex = await champHex(page, true)
      if (hex === null) {
        j.nonJoue('1j″ · focus fantôme', 'le champ hexadécimal du panneau détaché n’est pas rendu')
      } else {
        await page.mouse.click(hex.x, hex.y, { clickCount: 3 })
        await page.keyboard.type('00ff00')
        const focusAvant = await actifId(page)
        const obstacle = await page.evaluate(() => { const e = document.elementFromPoint(300, 620); return e?.tagName ?? null })
        await geste(cdp, [[250, 600], [300, 620], [350, 640], [400, 650]], { type: 'mouse' })
        await frame(page, 3)
        await page.waitForTimeout(50)
        const focusApresTrait = await actifId(page)
        const eg = await espaceGlisser(page, cdp)
        j.cas('1j″ · saisie en cours dans l’hexadécimal (détaché), un trait, puis Espace + glisser : le trait QUITTE le champ, puis PAN, 0 trait',
          `focus sur le champ avant · quitté au trait · pan > 100 px · 0 trait`,
          { focusAvant, sous: obstacle, focusApresTrait, pan: eg.pan, traits: eg.traits },
          focusAvant === hex.id && obstacle === 'CANVAS' && focusApresTrait !== hex.id && eg.pan > 100 && eg.traits === 0)
        await page.keyboard.press('e')
        await frame(page, 1)
        const outil = (await etat(page)).outilModele
        j.cas('1j‴ · …et les lettres d’outil sont revenues : `e` prend la gomme', 'eraser', outil, outil === 'eraser')
      }
      j.cas('1 bis (a′) · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
  // Une page NEUVE pour (b) : le panneau Couleur détaché par (a) se souvient de
  // sa fenêtre, et la vue Valeur doit s'ouvrir dans son dock ordinaire.
  {
    const { page, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await page.waitForTimeout(500)
      await choisirOutil(page, 'stylo')
      await page.click('#btn-couleur')
      await page.waitForTimeout(200)

      // (b) — « 12 » dans Teinte, Échap : rien d'écrit.
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('#palette .cc-onglets button')].find((x) => x.textContent.trim().startsWith('Valeur'))
        b?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
        b?.click()
      })
      await frame(page, 2)
      const teinte = await page.evaluate(() => {
        const el = [...document.querySelectorAll('#palette .cc-num')].find((e) => e.getBoundingClientRect().width > 0)
        if (!el) return null
        el.id = el.id || 'banc-teinte'
        const r = el.getBoundingClientRect()
        return { id: el.id, x: r.x + r.width / 2, y: r.y + r.height / 2, valeur: el.value }
      })
      if (teinte === null) {
        j.nonJoue('1k · Échap abandonne', 'aucun champ numérique visible dans la vue Valeur du sélecteur')
      } else {
        const p0 = await pastille(page)
        await page.mouse.click(teinte.x, teinte.y, { clickCount: 3 })
        await page.keyboard.type('12')
        await page.keyboard.press('Escape')
        await frame(page, 2)
        const r1k = {
          pastille: [p0, await pastille(page)],
          focus: await actifId(page),
          valeur: [teinte.valeur, await page.evaluate((i) => document.getElementById(i).value, teinte.id)],
          palette: await ouvert(page, 'palette'),
        }
        j.cas('1k · « 12 » tapé dans Teinte puis Échap : rien d’écrit, champ remis, champ quitté, sélecteur ouvert',
          'pastille inchangée · valeur d’entrée remise · focus quitté · sélecteur ouvert', r1k,
          r1k.pastille[0] === r1k.pastille[1] && r1k.valeur[0] === r1k.valeur[1] && r1k.focus !== teinte.id && r1k.palette)
        // CONTRE-PREUVE : « 12 » puis Entrée ÉCRIT la teinte — le relevé de la
        // pastille sait voir une écriture.
        await page.mouse.click(teinte.x, teinte.y, { clickCount: 3 })
        await page.keyboard.type('12')
        await page.keyboard.press('Enter')
        await frame(page, 2)
        const p2 = await pastille(page)
        j.cas('1k′ · « 12 » puis Entrée : « pastille inchangée » TOMBE (la teinte est écrite)', 'pastille inchangée',
          { avant: p0, apres: p2 }, p2 === p0, { contrePreuve: true })
        // Échap juste APRÈS une validation par Entrée : le champ garde la valeur
        // validée (pas celle d'avant le focus), rien d'autre n'est écrit.
        const v2 = await page.evaluate((i) => document.getElementById(i).value, teinte.id)
        await page.keyboard.press('Escape')
        await frame(page, 2)
        const r1k2 = { valeur: [v2, await page.evaluate((i) => document.getElementById(i).value, teinte.id)], pastille: [p2, await pastille(page)] }
        j.cas('1k″ · Échap après Entrée : le champ garde la valeur VALIDÉE, la pastille ne bouge plus', 'valeur et pastille inchangées', r1k2,
          r1k2.valeur[0] === r1k2.valeur[1] && r1k2.pastille[0] === r1k2.pastille[1])
      }
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)

      // (b′) — un menu déroulant et une case : Échap ne change rien.
      await page.click('#btn-actions')
      await page.waitForTimeout(150)
      await page.click('#hub-tab-partager')
      await page.waitForTimeout(150)
      // T3b : le `<select>` est caché derrière son menu ; c'est la liste OUVERTE
      // (une ligne plus loin au clavier) qui doit rendre Échap sans rien
      // écrire — et sans fermer le panneau. La base garde son `<select>` natif.
      // TL : la liste visée est CELLE DES MENUS (`.ui-menu-liste`) — la
      // bibliothèque de brosses porte aussi une `listbox` (ses cartes).
      if (await page.locator('#exp-format-menu').count()) {
        await page.click('#exp-format-menu')
        await page.keyboard.press('ArrowDown')
        const sel0 = await page.evaluate(() => ({ valeur: document.getElementById('exp-format').value, focus: document.activeElement?.getAttribute('role') === 'listbox' }))
        await page.keyboard.press('Escape')
        await frame(page, 1)
        const sel1 = await page.evaluate(() => ({
          valeur: document.getElementById('exp-format').value,
          liste: document.querySelector('.ui-menu-liste[role="listbox"]:not([hidden])') !== null,
          panneau: document.getElementById('actions').classList.contains('ouvert'),
          focus: document.activeElement?.id,
        }))
        j.cas('1l · menu ouvert, Échap : valeur inchangée, menu seul fermé, focus rendu', 'valeur identique · liste fermée · panneau ouvert · focus sur la rangée', { avant: sel0, apres: sel1 },
          sel0.focus && sel1.valeur === sel0.valeur && !sel1.liste && sel1.panneau && sel1.focus === 'exp-format-menu')
      } else {
        const sel0 = await page.evaluate(() => {
          const s = document.getElementById('exp-format')
          s.focus()
          return { valeur: s.value, focus: document.activeElement === s }
        })
        await page.keyboard.press('Escape')
        await frame(page, 1)
        const sel1 = await page.evaluate(() => ({ valeur: document.getElementById('exp-format').value, focus: document.activeElement?.id === 'exp-format' }))
        j.cas('1l · menu déroulant focalisé, Échap : valeur inchangée, champ quitté', 'valeur identique · focus quitté', { avant: sel0, apres: sel1 },
          sel0.focus && sel1.valeur === sel0.valeur && !sel1.focus)
      }
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      await page.click('#btn-calques')
      await page.waitForTimeout(200)
      const case0 = await page.evaluate(() => {
        const c = document.querySelector('#calques .rangée input[type="checkbox"]')
        if (!c) return null
        c.id = c.id || 'banc-case'
        c.focus()
        return { coche: c.checked, focus: document.activeElement === c }
      })
      if (case0 === null) {
        j.nonJoue('1m · case', 'aucune case à cocher dans la rangée du calque')
      } else {
        await page.keyboard.press('Escape')
        await frame(page, 1)
        const case1 = await page.evaluate(() => document.getElementById('banc-case')?.checked ?? null)
        j.cas('1m · case focalisée (visibilité du calque), Échap : la case ne bascule pas', `cochée = ${case0.coche}`, { avant: case0, apres: case1 },
          case0.focus && case1 === case0.coche)
      }
      j.cas('1 bis · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════════ 2. LE FLOU DE MOUVEMENT ═══════════════ */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await page.waitForTimeout(500)
      await page.click('#btn-ajust')
      await page.waitForTimeout(150)
      await page.click('#ajust-motion')
      // Le toast fond en 0,18 s — mesuré 0,98 d'opacité à 300 ms en headless : on
      // lit à 600 ms, bien avant sa sortie (2,4 s).
      await page.waitForTimeout(600)
      const t2a = await toast(page)
      const aide2 = await page.evaluate(() => document.getElementById('ajust-aide')?.textContent ?? '')
      const actif2 = await page.evaluate(() => window.__encre.ajust().actif)
      j.cas('2a · entrée dans le Flou de mouvement : le toast dit le geste 2D',
        `montré · « ${CONSIGNE} »`, { actif: actif2, ...t2a }, actif2 && t2a.vu && t2a.texte === CONSIGNE)
      const mouvementCourt = aide2.startsWith('Glisser : traînée')
      const mouvementBase = aide2.startsWith('Glisse dans le sens de la traînée')
      j.cas('2b · la carte nomme le geste propre au flou de mouvement',
        'libellé court sur le patch, ou consigne complète sur la base', aide2,
        mouvementCourt || mouvementBase)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)
      // La phrase longue est maintenant dans l’Aide. On l’ouvre par la vraie
      // porte du menu Ajustements ; le libellé court reste, lui, dans la barre.
      let aideComplete = aide2
      if (mouvementCourt) {
        await page.click('#btn-ajust')
        await page.locator('#ajust [aria-controls="aj-menu-bulle"]').click()
        await page.locator('#aj-menu-bulle [data-ui-aide="aide-ajustements"]').click()
        await page.locator('#aide-ajustements').scrollIntoViewIfNeeded()
        aideComplete = await page.locator('#aide-ajustements').innerText()
      }
      const mouvements = aideComplete.split('Pour le flou de mouvement,')[1] ?? ''
      const conseilAjustement = aideComplete.split('Pour le flou de mouvement,')[0] ?? ''
      const detailsPatch = mouvements.includes('sens de la traînée') && /longueur règle la course/.test(mouvements) && !mouvements.includes('horizontalement') && /Glissez? horizontalement/.test(conseilAjustement)
      const detailsBase = mouvementBase && /sens de la traînée/.test(aide2) && /longueur règle la course/.test(aide2)
      j.cas('2b · le détail du geste reste complet à son emplacement', 'consigne complète sur la base, ou déplacement vers l’Aide sur le patch', { aide: aide2, aideComplete },
        mouvementCourt ? detailsPatch : detailsBase)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(200)
      // 2c — le Flou gaussien garde sa phrase et n'annonce pas de geste 2D.
      await page.click('#btn-ajust')
      await page.waitForTimeout(150)
      await page.click('#ajust-blur')
      await page.waitForTimeout(600)
      const t2c = await toast(page)
      const aide2c = await page.evaluate(() => document.getElementById('ajust-aide')?.textContent ?? '')
      const ligneGaussienne = (s) => s === 'Glisser : régler · Échap : annuler' || s.startsWith('Glisse horizontalement')
      const gaussienJuste = (s, toastTexte) => ligneGaussienne(s) && toastTexte !== CONSIGNE
      j.cas('2c · Flou gaussien : lecture de réglage conservée, sans geste 2D',
        'libellé neutre sur le patch, aide horizontale sur la base ; toast ≠ consigne 2D', { aide: aide2c, toast: t2c.texte },
        gaussienJuste(aide2c, t2c.texte))
      // CONTRE-PREUVE active : si la ligne du Flou gaussien reprend le signal
      // réservé au mouvement, son propre contrôle doit le rejeter.
      const aideAvantCP = await page.locator('#ajust-aide').textContent()
      await page.locator('#ajust-aide').evaluate((e) => { e.textContent = 'Glisser : traînée · Échap : annuler' })
      try {
        const sabot = await page.locator('#ajust-aide').textContent()
        j.cas('2c′ · CP le Flou gaussien ne porte pas le signal de traînée', 'le libellé gaussien est neutre', { aide: sabot, toast: t2c.texte }, gaussienJuste(sabot ?? '', t2c.texte), { contrePreuve: true })
      } finally { await page.locator('#ajust-aide').evaluate((e, s) => { e.textContent = s }, aideAvantCP) }
      await page.keyboard.press('Escape')
      await page.waitForTimeout(200)
      // 2d — les trois infobulles de la barre (5952c4c) restent justes.
      const titres = await page.evaluate(() => ({
        ajust: document.getElementById('btn-ajust').title,
        // TB : la porte des Guides est « Modifier le guide » (Actions › Toile).
        guides: (document.getElementById('btn-guides') ?? document.getElementById('act-guide-modifier')).title,
        actions: document.getElementById('btn-actions').title,
      }))
      j.cas('2d · infobulles de la barre : Ajustements nomme les flous, Guides la grille et la perspective, Actions ses onglets',
        'ajust ∋ flous · guides ∋ grille, perspective · actions ∋ partager, préférences', titres,
        /flou/i.test(titres.ajust) && !/teinte, saturation/i.test(titres.ajust) &&
          /grille/i.test(titres.guides) && /perspective/i.test(titres.guides) &&
          /partager/i.test(titres.actions) && /préférences/i.test(titres.actions))
      j.cas('2 · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════════ 3. LE CLAVIER DES MENUS ═══════════════ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await page.waitForTimeout(500)
      // 3a — la clé Ajustements, puis une entrée du menu, à Entrée.
      const f3a = await focusClavier(page, '#btn-ajust')
      j.cas('prémisse 3 · focus CLAVIER sur #btn-ajust (:focus-visible)', 'vrai', f3a, f3a.ok)
      await page.keyboard.press('Enter')
      await page.waitForTimeout(150)
      const menu3a = await ouvert(page, 'ajust')
      j.cas('3a · Entrée sur la clé Ajustements (focus clavier) : le menu s’ouvre', 'menu ouvert', menu3a, menu3a)
      const f3b = await focusClavier(page, '#ajust-hsb')
      // L'anneau de focus se mesure AVANT l'activation : l'entrée ouverte ferme
      // le menu, et un bouton masqué perd son focus.
      const anneau = await page.evaluate(() => {
        const sonde = document.createElement('div')
        sonde.style.color = 'var(--accent)'
        document.body.appendChild(sonde)
        const accent = getComputedStyle(sonde).color
        sonde.remove()
        const el = document.getElementById('ajust-hsb')
        const cs = getComputedStyle(el)
        return { style: cs.outlineStyle, largeur: cs.outlineWidth, couleur: cs.outlineColor, accent, fv: el.matches(':focus-visible') }
      })
      j.cas('3c · le focus clavier se VOIT : anneau plein de 2 px à l’accent du thème',
        'solid · 2px · couleur = --accent', anneau,
        anneau.fv && anneau.style === 'solid' && anneau.largeur === '2px' && anneau.couleur === anneau.accent)
      await page.keyboard.press('Enter')
      await page.waitForTimeout(200)
      const a3b = await page.evaluate(() => window.__encre.ajust())
      j.cas('3b · Entrée sur l’entrée « Teinte, saturation, luminosité » : l’ajustement s’ouvre',
        'focus clavier · ajustement actif', { focus: f3b.ok, actif: a3b.actif }, f3b.ok && a3b.actif === true)
      await page.keyboard.press('Escape') // ferme l'ajustement (annuler)
      await page.waitForTimeout(250)

      // 3d — Espace sur une entrée : même effet qu'Entrée.
      await focusClavier(page, '#btn-ajust')
      await page.keyboard.press(' ')
      await page.waitForTimeout(150)
      await focusClavier(page, '#ajust-blur')
      await page.keyboard.press(' ')
      await page.waitForTimeout(200)
      const a3d = await page.evaluate(() => ({ ...window.__encre.ajust() }))
      j.cas('3d · Espace sur la clé puis sur « Flou gaussien » : l’ajustement s’ouvre', 'actif', a3d.actif, a3d.actif === true)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(250)

      // 3e — le Hub Actions : la clé, puis l'onglet Préférences.
      await focusClavier(page, '#btn-actions')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(150)
      const hub = await ouvert(page, 'actions')
      await focusClavier(page, '#hub-tab-prefs')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(150)
      const onglet = await page.evaluate(() => document.getElementById('hub-tab-prefs')?.getAttribute('aria-selected'))
      j.cas('3e · Hub Actions au clavier : Entrée ouvre le hub, puis l’onglet Préférences',
        'hub ouvert · aria-selected = true', { hub, onglet }, hub && onglet === 'true')
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)

      // 3f — le menu du calque (clic droit), entrée « Dupliquer » à Entrée.
      await page.click('#btn-calques')
      await page.waitForTimeout(200)
      await page.click('#calques .rangée', { button: 'right' })
      await page.waitForTimeout(150)
      const n0 = await page.evaluate(() => window.__encre.stack.layers().length)
      const dup = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#calque-menu button')].find((x) => x.textContent.trim() === 'Dupliquer')
        if (!b) return false
        b.id = 'banc-dupliquer'
        return getComputedStyle(document.getElementById('calque-menu')).display !== 'none'
      })
      if (!dup) {
        j.nonJoue('3f · menu du calque', 'le clic droit sur la rangée n’a pas montré « Dupliquer »')
      } else {
        await focusClavier(page, '#banc-dupliquer')
        await page.keyboard.press('Enter')
        await page.waitForTimeout(200)
        const n1 = await page.evaluate(() => window.__encre.stack.layers().length)
        j.cas('3f · menu du calque : Entrée sur « Dupliquer » duplique (une fois)', `${n0} → ${n0 + 1}`, `${n0} → ${n1}`, n1 === n0 + 1)
      }
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)

      // 3g — EXACTEMENT une fois : une bascule (verrou d'épaisseur) à Espace.
      const v0 = (await etat(page)).verrou
      await focusClavier(page, '#btn-epaisseur')
      await page.keyboard.press(' ')
      await page.waitForTimeout(150)
      const v1 = (await etat(page)).verrou
      j.cas('3g · Espace sur le verrou d’épaisseur (focus clavier) : il bascule UNE fois', `${v0} → ${!v0}`, `${v0} → ${v1}`, v1 === !v0)
      await page.keyboard.press(' ')
      await page.waitForTimeout(150)
      const v2 = (await etat(page)).verrou
      j.cas('3g′ · second Espace : retour à l’état de départ', `→ ${v0}`, `→ ${v2}`, v2 === v0)

      // 3h — la rafale d'Annuler : un pas, pas une rafale.
      await page.evaluate(() => document.activeElement?.blur?.())
      await choisirOutil(page, 'stylo')
      for (let i = 0; i < 3; i++) {
        await geste(cdp, segment(300 + i * 40, 600, 360 + i * 40, 700, 20), { type: 'pen' })
        await page.waitForTimeout(80)
      }
      await page.waitForTimeout(200)
      const u0 = (await etat(page)).traits
      await focusClavier(page, '#btn-undo')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(900) // au-delà de l'amorçage de la rafale (350 ms + période)
      const u1 = (await etat(page)).traits
      j.cas('3h · Entrée sur Annuler (focus clavier) : UN pas, pas de rafale (900 ms plus tard)', `${u0} → ${u0 - 1}`, `${u0} → ${u1}`, u1 === u0 - 1)

      // 3i — un bouton CLIQUÉ (à la souris) ne prend pas Espace : c'est le pan.
      // TP1 : le panneau Repères s'ouvre par la pellicule et son ⚙ (barre-pilote).
      // TP2 : panneau retiré — « poser un repère » est le « + » de la pellicule,
      // câblé comme l'ancien bouton (Espace reste au pan).
      await ouvrirPellicule(page)
      await page.waitForTimeout(200)
      const POSER = (await page.evaluate(() => document.getElementById('rep-ajouter') !== null)) ? '#rep-ajouter' : '#pel-ajouter'
      if (POSER === '#rep-ajouter') await ouvrirReperes(page)
      const r0 = await page.evaluate(() => window.__encre.reperes().reperes.length)
      await page.click(POSER)
      await page.waitForTimeout(150)
      const r1 = await page.evaluate(() => window.__encre.reperes().reperes.length)
      const f3i = await page.evaluate(() => ({ id: document.activeElement?.id, fv: document.activeElement?.matches(':focus-visible') }))
      await page.keyboard.press(' ')
      await page.waitForTimeout(150)
      const r2 = await page.evaluate(() => window.__encre.reperes().reperes.length)
      j.cas(`3i · « ${POSER === '#rep-ajouter' ? 'Enregistrer la vue' : '+ de la pellicule'} » CLIQUÉ puis Espace : rien de plus (Espace reste le pan)`,
        `clic ${r0}→${r0 + 1} · Espace sans effet`, { clic: [r0, r1], espace: r2, focus: f3i }, r1 === r0 + 1 && r2 === r1)

      // 3j — COUVERT : un bouton qu'un tap ne peut pas toucher ne s'active pas.
      await focusClavier(page, POSER)
      await page.evaluate(() => {
        const v = document.createElement('div')
        v.id = 'banc-voile'
        v.style.cssText = 'position:fixed;inset:0;z-index:99999;background:transparent'
        document.body.appendChild(v)
      })
      await page.keyboard.press('Enter')
      await page.waitForTimeout(150)
      const r3 = await page.evaluate(() => window.__encre.reperes().reperes.length)
      await page.evaluate(() => document.getElementById('banc-voile')?.remove())
      j.cas('3j · bouton focalisé mais COUVERT (voile) : Entrée ne l’active pas', `reste ${r2}`, r3, r3 === r2)
      // Le même, découvert : il s'active (le relevé sait voir une activation).
      await focusClavier(page, POSER)
      await page.keyboard.press('Enter')
      await page.waitForTimeout(150)
      const r4 = await page.evaluate(() => window.__encre.reperes().reperes.length)
      j.cas('3j′ · le même bouton découvert : Entrée l’active UNE fois (clic natif avalé, tap rejoué)', `${r3} → ${r3 + 1}`, `${r3} → ${r4}`, r4 === r3 + 1)

      // 3k — toucher la toile rend le clavier : le bouton focalisé au clavier
      // n'a plus l'Espace.
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      const v3 = (await etat(page)).verrou
      await focusClavier(page, '#btn-epaisseur')
      await geste(cdp, segment(700, 300, 760, 340, 12), { type: 'pen' })
      await page.waitForTimeout(120)
      const f3k = await actifId(page)
      await page.keyboard.press(' ')
      await page.waitForTimeout(150)
      const v4 = (await etat(page)).verrou
      j.cas('3k · focus clavier sur le verrou, trait sur la toile, puis Espace : le verrou ne bouge pas',
        'focus rendu (≠ btn-epaisseur) · verrou inchangé', { focus: f3k, verrou: [v3, v4] }, f3k !== 'btn-epaisseur' && v4 === v3)
      // CONTRE-PREUVE : un vrai tap sur le verrou le bascule — le relevé du 3k
      // (« verrou inchangé ») sait voir une activation.
      await page.click('#btn-epaisseur')
      await page.waitForTimeout(150)
      const v5 = (await etat(page)).verrou
      j.cas('3k′ · après un tap SOURIS sur le verrou, « verrou inchangé » TOMBE', 'verrou inchangé', { verrou: [v4, v5] }, v5 === v4, { contrePreuve: true })
      j.cas('3 · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════════ 4. LE PINCEMENT ═══════════════ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await page.waitForTimeout(500)
      const vue = () => page.evaluate(() => ({ vv: +visualViewport.scale.toFixed(4), zoom: +window.__encre.camera.tzoom.toFixed(6) }))
      const pincer = async (x, y) => {
        await cdp.send('Input.synthesizePinchGesture', { x, y, scaleFactor: 1.8, relativeSpeed: 800, gestureSourceType: 'mouse' })
        await page.waitForTimeout(300)
      }
      // L'ORDRE COMPTE : un zoom de PAGE laissé par un cas fausserait les suivants
      // (sur l'arbre nu, c'est exactement ce que fait le pincement sur un panneau).
      // D'abord la toile et le défilement, les panneaux ensuite, et chaque
      // mesure de page se lit en RELATIF (avant / après son propre pincement).
      // 4c — au-dessus de la toile : le zoom de la caméra, inchangé.
      const sousToile = await page.evaluate(() => document.elementFromPoint(660, 520)?.tagName)
      const c0 = await vue()
      await pincer(660, 520)
      await page.waitForTimeout(300)
      const c1 = await vue()
      j.cas('4c · pincement au-dessus de la toile : la CAMÉRA zoome (×1,05 au moins), pas la page',
        'sous la pointe : CANVAS · zoom caméra ↑ · visualViewport inchangé', { sous: sousToile, avant: c0, apres: c1 },
        sousToile === 'CANVAS' && c1.zoom > c0.zoom * 1.05 && c1.vv === c0.vv)
      // CONTRE-PREUVE (prémisse) : le pincement synthétisé arrive bien — sur la
      // toile, « caméra immobile » doit tomber.
      j.cas('4c′ · « la caméra n’a pas bougé » après le pincement sur la toile TOMBE (le pincement arrive)',
        'zoom inchangé', { avant: c0.zoom, apres: c1.zoom }, c1.zoom === c0.zoom, { contrePreuve: true })
      // 4d — le glissé à deux doigts (molette sans ctrl) défile toujours un panneau.
      // L'accueil de T1a tient à présent sans ascenseur. Le vrai réglage du
      // texte à 160 %, puis la sous-page des gestes, créent un décor débordant
      // sur T1a ; le pilote garde les contrôles à plat sur la base.
      const texteAvant = await page.locator('#pref-echelle').inputValue()
      const viewportAvant = page.viewportSize()
      try {
        await reglerCurseurPreference(page, 'pref-echelle', 1.6)
        await ouvrirPreferences(page, 'gestes')
        // À 840 px de haut, Gestes tient même à 160 %. Cette seule scène
        // utilise une fenêtre plus basse : les vrais contrôles débordent.
        await page.setViewportSize({ ...viewportAvant, height: 600 })
        await frame(page, 3)
        // La VUE active défile depuis T2 ; repli sur le Hub ancien. Revenir en
        // haut fait partie du décor, la molette de confiance reste l'oracle.
        const d0 = await page.evaluate(() => {
          const a = document.querySelector('#actions .hub-vue.actif.panneau-corps') ?? document.getElementById('actions')
          a.scrollTop = 0
          const b = a.getBoundingClientRect()
          return { haut: a.scrollTop, defile: a.scrollHeight > a.clientHeight + 1, client: a.clientHeight, contenu: a.scrollHeight, fenetre: innerHeight, texte: document.getElementById('pref-echelle').value, x: b.left + b.width / 2, y: b.top + b.height / 2 }
        })
        for (let i = 0; i < 4; i++) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: d0.x, y: d0.y, deltaX: 0, deltaY: 120 })
        await page.waitForTimeout(300)
        const d1 = await page.evaluate(() => (document.querySelector('#actions .hub-vue.actif.panneau-corps') ?? document.getElementById('actions')).scrollTop)
        const z1 = await vue()
        j.cas('4d · molette sans ctrl au-dessus du Hub : le panneau DÉFILE, la caméra ne bouge pas (non-régression)',
          'décor débordant à 160 % · scrollTop ↑ · zoom inchangé', { decor: d0, scrollTop: [d0.haut, d1], zoom: z1.zoom }, d0.defile && d0.texte === '1.6' && d1 > d0.haut && z1.zoom === c1.zoom)
      } finally {
        try {
          await reglerCurseurPreference(page, 'pref-echelle', Number(texteAvant))
          if (await ouvert(page, 'actions')) await page.click('#btn-actions')
        } finally { await page.setViewportSize(viewportAvant) }
      }
      await page.waitForTimeout(150)
      // 4a — au-dessus du panneau Calques.
      await page.click('#btn-calques')
      await page.waitForTimeout(200)
      const rc = await page.evaluate(() => { const b = document.getElementById('calques').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] })
      const a0 = await vue()
      await pincer(rc[0], rc[1])
      const a1 = await vue()
      j.cas('4a · pincement au-dessus du panneau Calques : ni la page ni la caméra ne zooment',
        'visualViewport et zoom caméra inchangés', { avant: a0, apres: a1 }, a1.vv === a0.vv && a1.zoom === a0.zoom)
      // 4b — au-dessus de la barre haute.
      const rb = await page.evaluate(() => { const b = document.getElementById('btn-reperes').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] })
      const b0 = await vue()
      await pincer(rb[0], rb[1])
      const b1 = await vue()
      j.cas('4b · pincement au-dessus de la barre haute : ni la page ni la caméra ne zooment',
        'visualViewport et zoom caméra inchangés', { avant: b0, apres: b1 }, b1.vv === b0.vv && b1.zoom === b0.zoom)
      j.cas('4 · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
