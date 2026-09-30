/**
 * BANC U11 — LA BARRE DE SÉLECTION NE VOLE PLUS LE GESTE (feuille de route
 * § P6 ; étude 4 § 2.1 « Anti-vol du geste », tableau § 6 n°4 ; `docs/atelier/
 * ux.md` U11 : « elle recouvre le bas du dessin dès qu'on prend la sélection ;
 * un lasso qui y commence clique ses boutons »).
 *
 * La spec : pendant tout geste commencé sur la toile, la barre passe
 * `pointer-events: none` + opacité 0,35 ; si la boîte de la sélection ou la
 * pointe du geste entre dans la bande basse, la barre se replie en pastille
 * 44×44 « S ▴ » collée au bord bas, un clic la rouvre, la fin de la sélection
 * (Échap) la fait disparaître. Précisée par la garde : la barre ne se replie
 * que pour ce qu'elle COUVRE (bande × son emprise horizontale), la pastille ne
 * se pose jamais sur la boîte, le bord a une hystérésis, et un simple tap
 * n'assombrit pas la barre (le fondu attend 100 ms).
 *
 * ─────────────────────────── CE QUI EST MESURÉ ───────────────────────────
 *
 *  (a) UN TRAIT commencé sur la toile qui descend sous la barre : pendant le
 *      geste la barre s'efface et laisse passer (elle ne peut plus rien
 *      prendre) ; un SECOND pointeur posé sur « Annuler Échap » — la paume, un
 *      doigt — n'annule plus le trait en cours (mesuré sur HEAD : l'encre déjà
 *      posée disparaissait) ; relâché au-dessus de « Supprimer », rien n'est
 *      déclenché ; le DOM de la barre n'est écrit qu'aux transitions, jamais par
 *      mouvement de la pointe (compteur de mutations sur un trait qui entre,
 *      sort et rentre dans la bande).
 *  (b) UN GLISSÉ DE SÉLECTION et UNE POIGNÉE qui passent sous la barre : même
 *      effacement, un second pointeur sur l'onglet « Rectangle » ne change plus
 *      le mode au milieu du geste (mesuré sur HEAD : il le changeait), relâché
 *      au-dessus de la barre rien n'est déclenché et la sélection a suivi.
 *  (c) UNE SÉLECTION DANS LA BANDE BASSE : barre repliée en pastille, et l'encre
 *      sélectionnée n'est plus MASQUÉE (ce qu'on trouve sous le centre du trait
 *      est la toile, plus un bouton) ; un clic sur la pastille rouvre la barre,
 *      qui reste ouverte ; Échap (fin de la sélection) fait disparaître la
 *      pastille ; une sélection qu'on sort de la bande rend la barre d'elle-même.
 *  (d) HORS GESTE, la barre reste entière : opaque, touchable, ses boutons
 *      agissent (onglet de mode, booléen armé). Un TAP ne l'assombrit pas.
 *  (f) LA PASTILLE NE COUVRE AUCUNE POIGNÉE : après « Recentrer » sur des
 *      traits de CINQ formes (rapport largeur / hauteur 0,5 · 1 · 1,41 · 2 ·
 *      2,5 — le 1,41 est le cas de la contre-garde : cadre ~1 015 × 720 dont les
 *      trois colonnes de poignées couvraient les trois places fixes du premier
 *      jet), et après une sélection glissée au centre de la bande, ce qu'on
 *      trouve sous les poignées s, se, sw et le nœud jaune est la TOILE ; un
 *      glissé posé sur la poignée basse met à l'échelle (il ne rouvre pas la
 *      barre).
 *  (g) À CÔTÉ DE LA BARRE, RIEN NE SE REPLIE : une sélection dans la bande mais
 *      dans un coin bas (gauche, droit), et une pointe qui y passe.
 *  (h) HYSTÉRÉSIS : une boîte poussée au pixel (flèches) juste sous la barre la
 *      replie ; remontée de 5 px elle la laisse repliée, de 15 px elle la rend.
 *  (e) CONTRE-PREUVES : la barre n'est pas atténuée hors geste, une sélection au
 *      milieu de l'écran ne replie rien, et le toucher qui sert d'instrument
 *      CHANGE bien le mode quand aucun geste n'est en cours — sans elle, « mode
 *      inchangé » ne prouverait rien.
 *
 * Tout passe par des événements DE CONFIANCE (CDP) : la pointe par
 * `Input.dispatchMouseEvent` (capture de pointeur réelle), le second pointeur
 * par `Input.dispatchTouchEvent`. Le document se lit sur `strokes[]` (leçon
 * n°48), la barre sur son style CALCULÉ et son rectangle (ce qui rend, pas la
 * classe seule). Chaque scénario pose ses traits sur un CALQUE NEUF : ⌘A et le
 * lasso ne prennent alors que ce que le banc a posé, en épars comme en dense.
 *
 *   ENCRE_URL=http://localhost:5372 npm run banc:u11
 *   BANC_QUERY='?seed=8000' …   BANC_QUERY='?seed=1&legacy=1' …
 */

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { bougerPointe, choisirOutil, cliquerBarreSelection, etat, obstacle, recharger } from './pilote.mjs'

const W = 1280, H = 800
const QUERY = process.env.BANC_QUERY ?? '?seed=1'

/** LA BARRE, telle que l'écran la rend — style calculé et rectangle. */
const lireBarre = (page) =>
  page.evaluate(() => {
    const bar = document.getElementById('selection-bar')
    const p = document.getElementById('sel-pastille')
    const cs = getComputedStyle(bar)
    const r = bar.getBoundingClientRect()
    const pr = p === null ? null : p.getBoundingClientRect()
    const pcs = p === null ? null : getComputedStyle(p)
    return {
      vue: cs.display !== 'none' && r.width > 0 && r.height > 0,
      opacite: +cs.opacity,
      pe: cs.pointerEvents,
      repliee: bar.classList.contains('repliee'),
      pastille: pr !== null && pcs.display !== 'none' && pr.width > 0 && pr.height > 0,
      pastilleRect: pr === null ? null : [Math.round(pr.left), Math.round(pr.top), Math.round(pr.width), Math.round(pr.height)],
      pastilleOp: pcs === null ? null : +pcs.opacity,
      pastillePe: pcs === null ? null : pcs.pointerEvents,
      pastilleTexte: p === null ? null : p.textContent.trim(),
    }
  })

/** Centre ÉCRAN d'un élément RENDU, ou `null`. */
const centre = (page, id) =>
  page.evaluate((i) => {
    const el = document.getElementById(i)
    if (el === null) return null
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) return null
    return [r.left + r.width / 2, r.top + r.height / 2]
  }, id)

/** Le fondu de la barre attend 100 ms puis dure 120 ms (la feuille) : toute
 * mesure d'opacité PENDANT un geste attend de vraies millisecondes (leçon n°46 :
 * une transition court sur l'horloge réelle, pas sur des frames pilotées). */
const fondu = async (page) => {
  await page.waitForTimeout(320)
  await frame(page, 2)
}

/** Ce qu'il y a sous chaque poignée du BAS du cadre (et le nœud jaune). Un
 * élément de la barre de sélection est préfixé `BARRE:`, la pastille se nomme
 * `PASTILLE` : ce sont les deux voleurs que ce banc juge. */
const sousPoignees = (page) =>
  page.evaluate(() => {
    const p = window.__encre.poignees()
    if (p === null) return null
    const out = {}
    for (const k of ['s', 'se', 'sw', 'boxrot']) {
      const [x, y] = p[k]
      const e = document.elementFromPoint(Math.round(x), Math.round(y))
      out[k] = e === null
        ? 'hors-fenêtre'
        : e.id === 'sel-pastille'
          ? 'PASTILLE'
          : (e.closest('#selection-bar') !== null ? 'BARRE:' : '') + e.tagName + (e.id ? '#' + e.id : '')
    }
    return out
  })
/** Toutes les poignées du bas sur la toile (ou hors de la fenêtre). */
const toutSurToile = (o) => o !== null && Object.values(o).every((v) => v === 'CANVAS' || v === 'hors-fenêtre')
/** Aucune poignée du bas sous la BARRE ni sous la PASTILLE — ce qu'U11 garantit.
 * Un autre panneau peut, lui, en couvrir une (la barre latérale couvre le coin
 * sw d'un cadre recentré en pleine largeur, à x 40 : autre sujet, signalé). */
const ni_barre_ni_pastille = (o) => o !== null && Object.values(o).every((v) => v !== 'PASTILLE' && !v.startsWith('BARRE:'))

/** Ce que le navigateur trouve sous un point (le hit-test de la main). */
const sous = (page, x, y) =>
  page.evaluate(([px, py]) => {
    const e = document.elementFromPoint(px, py)
    return e === null ? null : e.tagName + (e.id ? '#' + e.id : '')
  }, [x, y])

/** Tout ce qu'un bouton de la barre pourrait avoir changé — la SIGNATURE que
 * « aucun bouton déclenché » compare avant/après. */
const signature = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const cls = (id, c) => document.getElementById(id)?.classList.contains(c) === true
    return {
      outil: E.tools.tool,
      mode: E.tools.selMode,
      barre: E.tools.selBarre,
      add: cls('btn-sel-bool-add', 'actif'),
      remove: cls('btn-sel-bool-remove', 'actif'),
      inter: cls('btn-sel-bool-inter', 'actif'),
      magnet: E.accrochage().magnetisme,
      plus: cls('sel-plus', 'ouvert'),
      reglages: cls('sel-reglages', 'ouvert'),
    }
  })
const memeSignature = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** Un SECOND pointeur : un doigt (ou la paume) posé puis levé. */
async function toucher(cdp, x, y) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 7 }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

/** La pointe DÉJÀ posée continue son chemin — des mouvements seuls, jamais un
 * second posé (`geste` en ferait un). */
async function continuer(cdp, pts) {
  for (const [x, y] of pts) await bougerPointe(cdp, x, y)
}

/** Boîte ÉCRAN d'un trait du document (ses bornes monde projetées). */
const boiteTrait = (page, id) =>
  page.evaluate((i) => {
    const E = window.__encre
    const s = E.strokes[i]
    if (s === undefined || s.deleted) return null
    const x0 = E.camera.worldToScreenX(s.wx0, s.wy0)
    const y0 = E.camera.worldToScreenY(s.wx0, s.wy0)
    const x1 = E.camera.worldToScreenX(s.wx1, s.wy1)
    const y1 = E.camera.worldToScreenY(s.wx1, s.wy1)
    return [Math.round(Math.min(x0, x1)), Math.round(Math.min(y0, y1)), Math.round(Math.max(x0, x1)), Math.round(Math.max(y0, y1))]
  }, id)
const dernierId = (page) => page.evaluate(() => window.__encre.strokes.length - 1)

/** Un lasso rectangulaire FERMÉ, échantillonné arête par arête. */
function lasso(x0, y0, x1, y1, n = 10) {
  const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0 + 4]]
  const out = []
  for (let i = 1; i < c.length; i++) {
    for (let k = 0; k <= n; k++) {
      out.push([c[i - 1][0] + ((c[i][0] - c[i - 1][0]) * k) / n, c[i - 1][1] + ((c[i][1] - c[i - 1][1]) * k) / n, 0.5])
    }
  }
  return out
}

/** Une page neuve, un calque neuf ACTIF, un trait témoin — rend son id. */
async function decor(page, cdp, pts) {
  await page.waitForTimeout(300)
  await page.evaluate(() => window.__encre.layerHooks.onAdd())
  await frame(page, 2)
  await choisirOutil(page, 'stylo')
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`témoin masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
  return dernierId(page)
}

/** Compteur des écritures du DOM de la barre (classe et style — l'abscisse de
 * la pastille en est un —, sur la barre et la pastille) : `armer` le remet à
 * zéro, `lire` rend le compte. */
const armerMutations = (page) =>
  page.evaluate(() => {
    window.__u11mut = 0
    window.__u11obs?.disconnect()
    const obs = new MutationObserver((l) => { window.__u11mut += l.length })
    for (const id of ['selection-bar', 'sel-pastille']) {
      const el = document.getElementById(id)
      if (el !== null) obs.observe(el, { attributes: true, attributeFilter: ['class', 'style'] })
    }
    window.__u11obs = obs
  })
const lireMutations = (page) => page.evaluate(() => window.__u11mut)

await jouer('BANC U11 — la barre de sélection ne vole plus le geste', async (j) => {
  /* ═══════════════ (a) LE TRAIT QUI DESCEND SOUS LA BARRE ═══════════════ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      const t1 = await decor(page, cdp, segment(520, 400, 760, 400, 24, 0.6))
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      const e0 = await etat(page)
      const b0 = await lireBarre(page)
      j.cas('prémisse a · ⌘A sur le calque neuf : 1 trait pris, la barre est là, entière',
        'sélection 1 · barre vue · opacité 1', { selection: e0.selection, vue: b0.vue, opacite: b0.opacite, repliee: b0.repliee },
        e0.selection === 1 && b0.vue && b0.opacite === 1 && !b0.repliee)
      // (e1) CONTRE-PREUVE : hors geste, rien n'atténue la barre.
      j.cas('e1 · hors geste, la barre est atténuée (≤ 0,5)', 'opacité ≤ 0,5', { opacite: b0.opacite, pe: b0.pe },
        b0.opacite <= 0.5, { contrePreuve: true })

      const annuler = await centre(page, 'btn-sel-annuler')
      const suppr = await centre(page, 'btn-sel-suppr')
      if (annuler === null || suppr === null) throw new Error('« Annuler Échap » ou « Supprimer » absent de la barre')
      const sig0 = await signature(page)
      const traits0 = e0.traits

      // Le trait part du milieu et descend — la pointe reste AU-DESSUS de la
      // bande pour cette première mesure.
      await geste(cdp, segment(400, 470, 560, 600, 16, 0.5), { sansRelache: true })
      await fondu(page)
      const b1 = await lireBarre(page)
      const sousAnnuler = await sous(page, annuler[0], annuler[1])
      j.cas('a1 · pendant le trait, la barre s’efface (0,35) et laisse passer la main',
        'opacité 0,35 · pointer-events none · sous « Annuler » = la toile',
        { opacite: b1.opacite, pe: b1.pe, sous: sousAnnuler },
        Math.abs(b1.opacite - 0.35) < 0.01 && b1.pe === 'none' && sousAnnuler === 'CANVAS')

      // Un SECOND pointeur sur « Annuler Échap » (la paume) : sur HEAD, il
      // rejouait Échap et l'encre déjà posée disparaissait.
      await toucher(cdp, annuler[0], annuler[1])
      await frame(page, 2)
      // La pointe continue, entre dans la bande, et se relâche sur « Supprimer ».
      await continuer(cdp, segment(560, 600, suppr[0], suppr[1], 12, 0.5).slice(1))
      await fondu(page)
      const b2 = await lireBarre(page)
      j.cas('c0 · la pointe entre dans la bande basse : la barre se replie en pastille « S ▴ », elle aussi effacée',
        'barre repliée · pastille vue, 0,35, pointer-events none',
        { repliee: b2.repliee, vue: b2.vue, pastille: b2.pastille, op: b2.pastilleOp, pe: b2.pastillePe, texte: b2.pastilleTexte },
        b2.repliee && !b2.vue && b2.pastille && Math.abs(b2.pastilleOp - 0.35) < 0.01 && b2.pastillePe === 'none' && b2.pastilleTexte === 'S ▴')
      await relacher(cdp, suppr[0], suppr[1])
      await frame(page, 3)
      const e1 = await etat(page)
      const boite = e1.traits === traits0 + 1 ? await boiteTrait(page, await dernierId(page)) : null
      j.cas('a2 · un second pointeur posé sur « Annuler Échap » pendant le trait ne l’annule pas : le trait va du posé au relâché',
        `traits ${traits0 + 1} · boîte du trait de y ≤ 480 à y ≥ ${Math.round(suppr[1]) - 12}`,
        { traits: e1.traits, boite },
        e1.traits === traits0 + 1 && boite !== null && boite[1] <= 480 && boite[3] >= suppr[1] - 12)
      const sig1 = await signature(page)
      j.cas('a3 · relâché au-dessus de « Supprimer » : aucun bouton déclenché (témoin et sélection intacts, signature inchangée)',
        'témoin présent · sélection 1 · signature identique',
        { temoin: (await boiteTrait(page, t1)) !== null, selection: e1.selection, sig: memeSignature(sig0, sig1) ? '=' : [sig0, sig1] },
        (await boiteTrait(page, t1)) !== null && e1.selection === 1 && memeSignature(sig0, sig1))
      const b3 = await lireBarre(page)
      j.cas('a4 · après le trait, la bande est libre : la barre revient d’elle-même, entière',
        'barre vue · opacité 1 · pointer-events auto · pas de pastille',
        { vue: b3.vue, opacite: b3.opacite, pe: b3.pe, pastille: b3.pastille },
        b3.vue && b3.opacite === 1 && b3.pe === 'auto' && !b3.pastille)

      // (a5) LE DOM N'EST ÉCRIT QU'AUX TRANSITIONS : 60 mouvements, dont un
      // aller-retour dans la bande, pour au plus quatre écritures (effacée,
      // repliée, dépliée, rendue) — et aucune bascule quand la pointe ressort.
      await armerMutations(page)
      const zigzag = [
        ...segment(400, 470, 460, 560, 20, 0.5),
        ...segment(460, 560, 500, 760, 20, 0.5).slice(1),
        ...segment(500, 760, 540, 560, 10, 0.5).slice(1),
        ...segment(540, 560, 580, 760, 10, 0.5).slice(1),
      ]
      await geste(cdp, zigzag.slice(0, 21), { sansRelache: true })
      await frame(page, 2)
      await continuer(cdp, zigzag.slice(21))
      await frame(page, 2)
      const bMilieu = await lireBarre(page)
      await relacher(cdp, 580, 760)
      await frame(page, 3)
      const nMut = await lireMutations(page)
      j.cas('a5 · 60 mouvements (dont un aller-retour dans la bande) : la barre n’est écrite qu’aux transitions',
        '≤ 4 écritures · repliée tout du long une fois entrée', { ecritures: nMut, replieeAuRetour: bMilieu.repliee },
        nMut <= 4 && bMilieu.repliee)
      j.cas('erreurs de page (a)', 'aucune', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════ (b) LE GLISSÉ DE SÉLECTION, (c) LA PASTILLE, (d) L'USAGE ═══════════ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      // Témoin OBLIQUE (boîte 240 × 120) : le posé au centre de la boîte tombe à
      // 60 px de toute poignée — sur un trait plat, le centre EST la poignée du
      // bas (à 6 px, sous le rayon d'accroche) et le glissé devenait une échelle.
      const t1 = await decor(page, cdp, segment(520, 340, 760, 460, 24, 0.6))
      await choisirOutil(page, 'selection')
      await geste(cdp, lasso(480, 300, 800, 500))
      await frame(page, 3)
      const e0 = await etat(page)
      const b0 = await lireBarre(page)
      j.cas('prémisse b · un lasso prend le témoin au milieu de l’écran',
        'sélection 1 · barre vue', { selection: e0.selection, vue: b0.vue }, e0.selection === 1 && b0.vue)
      // (e2) CONTRE-PREUVE : une sélection au MILIEU de l'écran ne replie rien.
      j.cas('e2 · une sélection au milieu de l’écran replie la barre', 'barre repliée', { repliee: b0.repliee, pastille: b0.pastille },
        b0.repliee || b0.pastille, { contrePreuve: true })

      const rect = await centre(page, 'btn-sel-mode-rect')
      if (rect === null) throw new Error('onglet « Rectangle » absent')
      const sig0 = await signature(page)
      const avant = await boiteTrait(page, t1)
      // Le glissé part du centre du témoin et descend.
      await geste(cdp, segment(640, 400, 640, 560, 12, 0.5), { sansRelache: true })
      await fondu(page)
      const b1 = await lireBarre(page)
      const sousRect = await sous(page, rect[0], rect[1])
      j.cas('b1 · pendant le glissé de la sélection, la barre s’efface et laisse passer',
        'opacité 0,35 · pointer-events none · sous « Rectangle » = la toile',
        { opacite: b1.opacite, pe: b1.pe, sous: sousRect },
        Math.abs(b1.opacite - 0.35) < 0.01 && b1.pe === 'none' && sousRect === 'CANVAS')
      await toucher(cdp, rect[0], rect[1])
      await frame(page, 2)
      const modeMilieu = await page.evaluate(() => window.__encre.tools.selMode)
      j.cas('b2 · un second pointeur sur « Rectangle » pendant le glissé : le mode ne change pas',
        'mode lasso', { mode: modeMilieu }, modeMilieu === sig0.mode)
      await continuer(cdp, segment(640, 560, 640, 730, 12, 0.5).slice(1))
      await relacher(cdp, 640, 730)
      await frame(page, 3)
      const apres = await boiteTrait(page, t1)
      const sig1 = await signature(page)
      const dy = apres === null || avant === null ? null : Math.round((apres[1] + apres[3]) / 2 - (avant[1] + avant[3]) / 2)
      j.cas('b3 · relâché au-dessus de la barre : aucun bouton déclenché, la sélection a suivi la pointe (+330 px)',
        'signature identique · témoin déplacé de +330 ± 3 px · sélection 1',
        { dy, sig: memeSignature(sig0, sig1) ? '=' : [sig0, sig1], selection: (await etat(page)).selection },
        dy !== null && Math.abs(dy - 330) <= 3 && memeSignature(sig0, sig1) && (await etat(page)).selection === 1)

      // (c) La sélection est maintenant DANS la bande basse. La pastille, effacée
      // pendant le glissé, revient à 1 en 120 ms : on attend son retour.
      await fondu(page)
      const b2 = await lireBarre(page)
      const cy = apres === null ? 730 : (apres[1] + apres[3]) / 2
      const cx = apres === null ? 640 : (apres[0] + apres[2]) / 2
      const sousTrait = await sous(page, cx, cy)
      const sousP1 = await sousPoignees(page)
      j.cas('c1 · sélection posée au centre de la bande : barre repliée, ni l’encre ni les poignées du bas ne sont masquées',
        'barre repliée · pastille vue · sous le trait, sous s / se / sw / nœud jaune = la toile',
        { repliee: b2.repliee, vue: b2.vue, pastille: b2.pastille, sous: sousTrait, poignees: sousP1 },
        b2.repliee && !b2.vue && b2.pastille && sousTrait === 'CANVAS' && toutSurToile(sousP1))
      const pr = b2.pastilleRect
      const hors = apres !== null && pr !== null && (pr[0] + pr[2] < apres[0] - 12 || pr[0] > apres[2] + 12)
      j.cas('c2 · la pastille : 44 × 44, collée au bord bas, HORS de la boîte, « S ▴ », pleine hors geste',
        '44×44 · bas ≥ 780 · hors de [x0 − 12, x1 + 12] · opacité 1 · touchable',
        { rect: pr, boite: apres, texte: b2.pastilleTexte, op: b2.pastilleOp, pe: b2.pastillePe },
        pr !== null && pr[2] === 44 && pr[3] === 44 && pr[1] + pr[3] >= H - 20 && hors &&
          b2.pastilleTexte === 'S ▴' && b2.pastilleOp === 1 && b2.pastillePe === 'auto')

      // Un clic sur la pastille ROUVRE la barre — et elle reste ouverte.
      const past = await centre(page, 'sel-pastille')
      if (past !== null) {
        await page.mouse.click(past[0], past[1])
        await frame(page, 3)
      }
      await page.waitForTimeout(400)
      await frame(page, 2)
      const b3 = await lireBarre(page)
      j.cas('c3 · un clic sur la pastille rouvre la barre, qui RESTE ouverte (sélection toujours dans la bande)',
        'barre vue, entière · plus de pastille',
        { clic: past !== null, vue: b3.vue, repliee: b3.repliee, pastille: b3.pastille, opacite: b3.opacite },
        past !== null && b3.vue && !b3.repliee && !b3.pastille && b3.opacite === 1)

      // (d) La barre rouverte agit : un onglet de mode, un booléen.
      await page.click('#btn-sel-mode-rect')
      await frame(page, 2)
      const modeD = await page.evaluate(() => window.__encre.tools.selMode)
      await page.click('#btn-sel-mode-lasso')
      await frame(page, 2)
      await page.click('#btn-sel-bool-add')
      await frame(page, 2)
      const addD = (await signature(page)).add
      await page.click('#btn-sel-bool-add')
      await frame(page, 2)
      const addD2 = (await signature(page)).add
      j.cas('d1 · hors geste, les boutons de la barre agissent (onglet « Rectangle », « Ajouter » armé puis désarmé)',
        'mode rect · Ajouter armé puis désarmé', { mode: modeD, add: [addD, addD2] },
        modeD === 'rect' && addD === true && addD2 === false)

      // (c) Échap met fin à la sélection : la pastille n'a plus de raison d'être.
      await page.keyboard.press('Escape')
      await page.waitForTimeout(140)
      await frame(page, 3)
      const e4 = await etat(page)
      const b4 = await lireBarre(page)
      j.cas('c4 · Échap (fin de la sélection) : aucune pastille, la barre des modes est entière',
        'sélection 0 · pas de pastille · barre vue, non repliée',
        { selection: e4.selection, pastille: b4.pastille, vue: b4.vue, repliee: b4.repliee },
        e4.selection === 0 && !b4.pastille && b4.vue && !b4.repliee)

      // (c8) Même sortie depuis l'état REPLIÉ : un lasso tracé dans la bande
      // autour du témoin (la pointe y entre, la sélection y naît), puis Échap.
      await geste(cdp, lasso(480, 640, 800, 790))
      await frame(page, 3)
      const e5 = await etat(page)
      const b5 = await lireBarre(page)
      j.cas('c8 · un lasso tracé dans la bande : la sélection y naît, la barre est repliée',
        'sélection 1 · barre repliée · pastille vue', { selection: e5.selection, repliee: b5.repliee, pastille: b5.pastille },
        e5.selection === 1 && b5.repliee && b5.pastille)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(140)
      await frame(page, 3)
      const e6 = await etat(page)
      const b6 = await lireBarre(page)
      j.cas('c9 · Échap depuis la barre REPLIÉE : la sélection meurt, la pastille aussi, la barre des modes revient',
        'sélection 0 · pas de pastille · barre vue, non repliée',
        { selection: e6.selection, pastille: b6.pastille, vue: b6.vue, repliee: b6.repliee },
        e6.selection === 0 && !b6.pastille && b6.vue && !b6.repliee)
      j.cas('erreurs de page (b)', 'aucune', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════ (b) LA POIGNÉE, (c) ENTRER ET SORTIR DE LA BANDE, (e3) L'INSTRUMENT ═══════════ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      // Un témoin OBLIQUE : une boîte de 240 × 120, pas une ligne de 12 px de
      // haut (une échelle uniforme sur un cadre plat part à l'infini).
      const t1 = await decor(page, cdp, segment(520, 340, 760, 460, 24, 0.6))
      await choisirOutil(page, 'selection')
      await geste(cdp, lasso(480, 300, 800, 500))
      await frame(page, 3)
      const rect = await centre(page, 'btn-sel-mode-rect')
      if (rect === null) throw new Error('onglet « Rectangle » absent')
      const sig0 = await signature(page)
      const avant = await boiteTrait(page, t1)
      const p = await page.evaluate(() => window.__encre.poignees())
      if (p === null) throw new Error('aucune poignée')
      const [hx, hy] = p.se
      // Le coin bas-droit descend vers la barre, et le relâché tombe dessus.
      await geste(cdp, segment(hx, hy, 900, 560, 12, 0.5), { sansRelache: true })
      await fondu(page)
      const b1 = await lireBarre(page)
      j.cas('b4 · pendant le glissé d’une poignée, la barre s’efface et laisse passer',
        'opacité 0,35 · pointer-events none', { opacite: b1.opacite, pe: b1.pe },
        Math.abs(b1.opacite - 0.35) < 0.01 && b1.pe === 'none')
      await toucher(cdp, rect[0], rect[1])
      await frame(page, 2)
      const modeMilieu = await page.evaluate(() => window.__encre.tools.selMode)
      j.cas('b5 · un second pointeur sur « Rectangle » pendant la poignée : le mode ne change pas',
        'mode lasso', { mode: modeMilieu }, modeMilieu === sig0.mode)
      await continuer(cdp, segment(900, 560, 900, 770, 12, 0.5).slice(1))
      await relacher(cdp, 900, 770)
      await frame(page, 3)
      const apres = await boiteTrait(page, t1)
      const sig1 = await signature(page)
      j.cas('b6 · relâché au-dessus de la barre : aucun bouton déclenché, la poignée a mis le témoin à l’échelle',
        'signature identique · témoin plus large qu’avant (+ 100 px au moins)',
        { avant, apres, sig: memeSignature(sig0, sig1) ? '=' : [sig0, sig1] },
        avant !== null && apres !== null && apres[2] - apres[0] > avant[2] - avant[0] + 100 && memeSignature(sig0, sig1))

      // (c) On POSE la sélection dans la bande (son bas à y 760), puis on l'en
      // SORT (son nœud jaune à y 450) : repliée, puis rendue d'elle-même.
      const q = await page.evaluate(() => window.__encre.poignees())
      if (q === null) throw new Error('plus de poignées après l’échelle')
      const cx = (q.w[0] + q.e[0]) / 2
      const cy = (q.n[1] + q.s[1]) / 2
      const bas = Math.round(760 - q.s[1])
      await geste(cdp, segment(cx, cy, cx, cy + bas, 12, 0.5))
      await frame(page, 3)
      const b2 = await lireBarre(page)
      j.cas('c5 · la sélection posée dans la bande (bas du cadre à y 760) : barre repliée', 'repliée · pastille vue',
        { repliee: b2.repliee, pastille: b2.pastille, vue: b2.vue }, b2.repliee && b2.pastille && !b2.vue)
      const q2 = await page.evaluate(() => window.__encre.poignees())
      const haut = q2 === null ? -300 : Math.round(450 - q2.boxrot[1])
      await geste(cdp, segment(cx, cy + bas, cx, cy + bas + haut, 12, 0.5))
      await frame(page, 3)
      const b3 = await lireBarre(page)
      const e3 = await etat(page)
      j.cas('c6 · la sélection sortie de la bande (nœud jaune à y 450) : la barre revient d’elle-même, entière',
        'sélection 1 · barre vue · pas de pastille · opacité 1',
        { selection: e3.selection, vue: b3.vue, pastille: b3.pastille, opacite: b3.opacite },
        e3.selection === 1 && b3.vue && !b3.pastille && b3.opacite === 1)

      // (e3) CONTRE-PREUVE DE L'INSTRUMENT : hors geste, le même toucher sur
      // « Rectangle » CHANGE le mode. Sans elle, b2/b5 ne prouveraient rien.
      const rect2 = await centre(page, 'btn-sel-mode-rect')
      if (rect2 !== null) await toucher(cdp, rect2[0], rect2[1])
      await frame(page, 2)
      const modeHors = await page.evaluate(() => window.__encre.tools.selMode)
      j.cas('e3 · hors geste, un toucher sur « Rectangle » laisse le mode inchangé', 'mode lasso', { mode: modeHors },
        modeHors === 'lasso', { contrePreuve: true })

      // (c7) UNE BOÎTE QUI DÉBORDE SOUS L'ÉCRAN traverse la bande sans y être
      // posée — ⌘A sur un document plus grand que la vue : la barre RESTE (on
      // vient de sélectionner pour s'en servir). Zoom avant au-dessus de la boîte,
      // qui grandit et passe sous le bord bas.
      await page.keyboard.press('Escape')
      await page.waitForTimeout(140)
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      await page.mouse.move(640, 150)
      for (let i = 0; i < 5; i++) {
        await page.mouse.wheel(0, -120)
        await page.waitForTimeout(40)
      }
      await page.waitForTimeout(700)
      await frame(page, 3)
      const q3 = await page.evaluate(() => window.__encre.poignees())
      const b7 = await lireBarre(page)
      const sel7 = (await etat(page)).selection
      j.cas('c7 · ⌘A puis zoom : la boîte traverse la bande et déborde sous l’écran — la barre RESTE, entière',
        'sélection 1 · bord bas du cadre > 800 et haut < 800 · barre vue, non repliée',
        { selection: sel7, cadre: q3 === null ? null : [Math.round(q3.n[1]), Math.round(q3.s[1])], vue: b7.vue, repliee: b7.repliee },
        sel7 === 1 && q3 !== null && q3.s[1] > H && q3.n[1] < H && b7.vue && !b7.repliee)
      j.cas('erreurs de page (poignée)', 'aucune', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════ (f) « RECENTRER » : LA PASTILLE NE COUVRE AUCUNE POIGNÉE ═══════════ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      // CINQ FORMES de trait oblique (largeur / hauteur), chacune prise d'un tap
      // puis recentrée : le cadre remplit 720 px de haut OU 1 200 de large, et
      // ses trois colonnes de poignées du bas se posent chaque fois ailleurs. Le
      // 1,41 est le cas de la contre-garde (cadre ~1 015 × 720 : sw, s et se
      // tombaient sur les trois places fixes du premier jet).
      for (const r of [0.5, 1, 1.41, 2, 2.5]) {
        await recharger(page, { query: QUERY })
        const hT = 140
        const wT = Math.round(hT * r)
        await decor(page, cdp, segment(640 - wT / 2, 190, 640 + wT / 2, 190 + hT, 24, 0.6))
        await choisirOutil(page, 'selection')
        await geste(cdp, [[640, 190 + hT / 2, 0.5]])
        await frame(page, 3)
        await cliquerBarreSelection(page, 'btn-sel-recentrer')
        await page.waitForTimeout(1200)
        await frame(page, 4)
        const p = await page.evaluate(() => window.__encre.poignees())
        const b0 = await lireBarre(page)
        const sousP = await sousPoignees(page)
        const cadre = p === null ? null : [Math.round(p.sw[0]), Math.round(p.n[1]), Math.round(p.se[0]), Math.round(p.s[1])]
        const nom = r === 1.41
          ? 'f3 · « Recentrer » d’un paysage 1,41 (cadre ~1 015 × 720, le cas de la contre-garde)'
          : `f1 · « Recentrer » d’un trait de rapport ${String(r).replace('.', ',')}`
        // Le 1,41 exige la TOILE partout ; les autres formes, qu'aucune poignée ne
        // soit sous la barre ni sous la pastille (un cadre recentré en pleine
        // largeur pose son coin sw sous la barre LATÉRALE — hors sujet U11).
        j.cas(`${nom} : ni la barre ni la pastille sur s / se / sw / nœud jaune${r === 1.41 ? ' (toile partout)' : ''}`,
          r === 1.41 ? '4 × CANVAS · barre repliée, pastille vue' : 'aucune poignée sous la barre ni la pastille',
          { cadre, repliee: b0.repliee, pastilleRect: b0.pastilleRect, poignees: sousP },
          r === 1.41 ? toutSurToile(sousP) && b0.repliee && b0.pastille : ni_barre_ni_pastille(sousP))
        if (r === 1 && p !== null) {
          const h0 = p.s[1] - p.n[1]
          await geste(cdp, segment(p.s[0], p.s[1], p.s[0], p.s[1] - 60, 10, 0.5))
          await frame(page, 4)
          const q = await page.evaluate(() => window.__encre.poignees())
          const h1 = q === null ? null : q.s[1] - q.n[1]
          j.cas('f2 · un glissé posé sur la poignée basse met la boîte à l’échelle (il ne rouvre pas la barre)',
            'hauteur du cadre −60 ± 3 px', { hauteur: [Math.round(h0), h1 === null ? null : Math.round(h1)] },
            h1 !== null && Math.abs(h0 - 60 - h1) <= 3)
        }
      }
      j.cas('erreurs de page (recentrer)', 'aucune', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════ (g) À CÔTÉ DE LA BARRE, RIEN NE SE REPLIE ═══════════ */
  for (const [nom, x0, x1] of [['coin bas-gauche', 90, 220], ['coin bas-droit', 1060, 1200]]) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await decor(page, cdp, segment(x0, 700, x1, 730, 16, 0.6))
      await choisirOutil(page, 'selection')
      await frame(page, 3)
      // Un lasso AUTOUR du trait : la pointe passe dans la bande, à côté de la
      // barre. Mesure au milieu du geste, puis au relâché.
      const l = lasso(x0 - 30, 670, x1 + 30, 760)
      await geste(cdp, l.slice(0, 25), { sansRelache: true })
      await fondu(page)
      const bMilieu = await lireBarre(page)
      await continuer(cdp, l.slice(25))
      await relacher(cdp, l[l.length - 1][0], l[l.length - 1][1])
      await frame(page, 4)
      await page.waitForTimeout(200)
      const e = await etat(page)
      const b = await lireBarre(page)
      j.cas(`g1 · ${nom} : la pointe passe dans la bande À CÔTÉ de la barre — effacée, pas repliée`,
        'pas repliée · opacité 0,35 pendant le geste', { repliee: bMilieu.repliee, opacite: bMilieu.opacite, pe: bMilieu.pe },
        !bMilieu.repliee && Math.abs(bMilieu.opacite - 0.35) < 0.01 && bMilieu.pe === 'none')
      j.cas(`g2 · ${nom} : la sélection posée dans la bande À CÔTÉ de la barre la laisse entière`,
        'sélection 1 · barre vue, non repliée, opacité 1 · pas de pastille',
        { selection: e.selection, vue: b.vue, repliee: b.repliee, opacite: b.opacite, pastille: b.pastille },
        e.selection === 1 && b.vue && !b.repliee && b.opacite === 1 && !b.pastille)
      if (nom === 'coin bas-gauche') {
        // CONTRE-PREUVE, sur la même mesure : « une sélection dans la bande replie
        // la barre, où qu'elle soit » — c'était le premier jet, et elle doit tomber.
        j.cas('e4 · une sélection dans la bande, à côté de la barre, la replie', 'barre repliée', { repliee: b.repliee },
          b.repliee === true, { contrePreuve: true })
      }
      j.cas(`erreurs de page (${nom})`, 'aucune', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════ (h) HYSTÉRÉSIS AU PIXEL, (d) UN TAP N'ASSOMBRIT PAS ═══════════ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      const t1 = await decor(page, cdp, segment(560, 300, 720, 380, 24, 0.6))
      await choisirOutil(page, 'selection')
      await geste(cdp, lasso(520, 260, 760, 420))
      await frame(page, 4)
      await page.waitForTimeout(200)
      // Le seuil se DÉRIVE de l'écran : bord haut de la barre dépliée (ou la bande
      // de 120 px si elle est plus basse), contre le nœud jaune du cadre.
      const g = await page.evaluate(() => {
        const r = document.getElementById('selection-bar').getBoundingClientRect()
        const p = window.__encre.poignees()
        return { haut: Math.min(r.top, window.innerHeight - 120), jaune: p === null ? null : p.boxrot[1] }
      })
      const pousser = async (touche, n) => {
        for (let i = 0; i < n; i++) await page.keyboard.press(touche)
        await page.waitForTimeout(80)
        await frame(page, 3)
      }
      const nudge = async (dy) => {
        const dix = Math.floor(Math.abs(dy) / 10)
        const un = Math.abs(dy) - 10 * dix
        const t = dy > 0 ? 'ArrowDown' : 'ArrowUp'
        await pousser(`Shift+${t}`, dix)
        await pousser(t, un)
      }
      const jaune = async () => page.evaluate(() => window.__encre.poignees()?.boxrot[1] ?? null)
      let ok = g.jaune !== null
      let d1 = null, d2 = null, d3 = null
      if (ok) {
        await nudge(Math.round(g.haut + 3 - g.jaune)) // nœud jaune 3 px SOUS le bord de la barre
        d1 = { jaune: await jaune(), repliee: (await lireBarre(page)).repliee }
        await nudge(-5) // 2 px au-dessus : dans l'hystérésis
        d2 = { jaune: await jaune(), repliee: (await lireBarre(page)).repliee }
        await nudge(-10) // 12 px au-dessus : au-delà
        d3 = { jaune: await jaune(), repliee: (await lireBarre(page)).repliee }
      }
      j.cas('h1 · poussée aux flèches, le nœud jaune 3 px sous le bord de la barre : repliée',
        `seuil ${Math.round(g.haut)} · repliée`, { seuil: g.haut, ...d1 }, ok && d1.repliee === true)
      j.cas('h2 · remontée de 5 px (2 px au-dessus du bord) : TOUJOURS repliée (hystérésis de 10 px)',
        'repliée', d2, ok && d2.repliee === true)
      j.cas('h3 · remontée de 10 px de plus (12 px au-dessus du bord) : la barre revient',
        'pas repliée', d3, ok && d3.repliee === false)

      // (d) UN TAP n'assombrit pas la barre : posé, deux frames, lecture — le fondu
      // attend 100 ms ; `pointer-events: none`, lui, est immédiat.
      await page.evaluate(() => {
        document.querySelector('#app canvas').addEventListener('pointerdown', () => { window.__u11t = performance.now() }, { capture: true, once: true })
      })
      await geste(cdp, [[640, 200, 0.5]], { sansRelache: true })
      await frame(page, 2)
      const tap = await page.evaluate(() => {
        const cs = getComputedStyle(document.getElementById('selection-bar'))
        return { ms: Math.round(performance.now() - window.__u11t), opacite: +cs.opacity, pe: cs.pointerEvents }
      })
      await relacher(cdp, 640, 200)
      await frame(page, 3)
      if (tap.ms > 90) {
        j.nonJoue('d2 · un tap n’assombrit pas la barre', `machine trop lente pour ce chronomètre : ${tap.ms} ms entre le posé et la lecture (> 90) — rejouer au calme`)
      } else {
        j.cas('d2 · un tap n’assombrit pas la barre (fondu retardé de 100 ms) ; elle cesse de prendre les pointeurs dès le posé',
          'opacité 1 · pointer-events none', tap, tap.opacite > 0.99 && tap.pe === 'none')
      }
      j.cas('prémisse h · le témoin est toujours là', 'présent', (await boiteTrait(page, t1)) !== null, (await boiteTrait(page, t1)) !== null)
      j.cas('erreurs de page (hystérésis)', 'aucune', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
