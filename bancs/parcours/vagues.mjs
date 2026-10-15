/**
 * PARCOURS — onglet « vagues » du pupitre de gate (V4 → V10).
 *
 * Sept dossiers de gate (~7 h humaines). On ne rejoue PAS les dossiers : pour
 * chaque vague, le parcours-témoin de 5 à 8 gestes que le pupitre décrit, rendu
 * OK/KO sur ce qui est MESURABLE (état `window.__encre`, DOM des vrais
 * contrôles) + une capture regardée. Le ressenti pur est noté « ressenti à
 * Reda » dans la note, jamais converti en verdict.
 *
 * Règles tenues ici : tout en `?seed=N` (N ≥ 1), gestes courts (≤ 40 points),
 * aucune écriture hors de ce fichier, toute assertion de temps prend ×2 de
 * marge (neuf agents en parallèle sur le MacBook Air).
 */

import { reglerApparencePreference, reglerMainPreference, reglerCurseurPreference } from '../prefs-pilote.mjs'
import { appuyerGuides, appuyerTexte } from '../barre-pilote.mjs'
export const ONGLET = 'vagues'

/* ───────────────────────────── outillage ───────────────────────────── */

/** Une ondulation échantillonnée (n ≤ 40) avec une pression qui varie : deux
 * canaux non corrélés, comme le banc QuickShape. */
function onde(x0, x1, y, amp = 40, n = 32, periodes = 2) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    out.push([
      x0 + (x1 - x0) * u,
      y + amp * Math.sin(2 * Math.PI * periodes * u),
      0.25 + 0.3 * (1 + Math.sin(2 * Math.PI * 3 * u)),
    ])
  }
  return out
}

const vivants = (page) =>
  page.evaluate(() =>
    window.__encre.strokes
      .filter((s) => !s.deleted)
      .map((s) => ({ id: s.id, color: s.color, n: s.points.length / 3, ox: s.originX, oy: s.originY, erase: s.erase === true })),
  )

/** Les points du dernier trait vivant, en triplets plats. */
const dernier = (page) =>
  page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted)
    if (v.length === 0) return null
    const s = v[v.length - 1]
    return { id: s.id, color: s.color, pts: Array.from(s.points), ox: s.originX, oy: s.originY }
  })

/** Étendue de pression et écart max à la corde (px de dessin) d'un triplet plat. */
function geometrie(pts) {
  const n = pts.length / 3
  let pmin = Infinity, pmax = -Infinity
  for (let i = 0; i < n; i++) { const p = pts[i * 3 + 2]; if (p < pmin) pmin = p; if (p > pmax) pmax = p }
  const x0 = pts[0], y0 = pts[1], x1 = pts[(n - 1) * 3], y1 = pts[(n - 1) * 3 + 1]
  const L = Math.hypot(x1 - x0, y1 - y0) || 1
  let ecart = 0
  for (let i = 0; i < n; i++) {
    const x = pts[i * 3], y = pts[i * 3 + 1]
    const d = Math.abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / L
    if (d > ecart) ecart = d
  }
  return { n, pression: +(pmax - pmin).toFixed(3), ecartCorde: +ecart.toFixed(2) }
}

async function molette(cdp, x, y, deltaY) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY, pointerType: 'mouse' })
}

/** Maintien de la pointe (tremblement d'1 px) — c'est ce qui arme QuickShape. */
async function maintenir(cdp, x, y, ms) {
  const t0 = Date.now()
  for (let i = 0; Date.now() - t0 < ms; i++) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', x: x + (i % 2), y, force: 0.5,
    })
    await new Promise((r) => setTimeout(r, 15))
  }
}

async function attendre(page, fn, ms = 8000, pas = 100) {
  const t0 = Date.now()
  let v = await page.evaluate(fn)
  while (!v && Date.now() - t0 < ms) {
    await page.waitForTimeout(pas)
    v = await page.evaluate(fn)
  }
  return v
}

/** Un tracé au canvas : garde de prémisse (obstacle) puis geste de confiance. */
async function tracer(ctx, pts, o = {}) {
  const g = await ctx.pilote.obstacle(ctx.page, pts)
  if (g !== null) throw new Error(`geste masqué : ${g}`)
  await ctx.harnais.geste(ctx.cdp, pts, { type: 'pen', ...o })
  await ctx.harnais.frame(ctx.page, 4)
}

const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, sel)

const nbTraits = async (ctx) => (await ctx.pilote.etat(ctx.page)).traits

/* ───────────────────────────── les parcours ───────────────────────────── */

/** Depuis N32, le premier posé sur le canvas REFERME un panneau ouvert (et est
 * consommé) : on ferme le panneau Guides AVANT chaque trait et on le rouvre AVANT
 * chaque bouton `#gd-*` — dette d'instrument, pas un défaut de l'app. */
async function guidesPanneau(page, ouvert) {
  const est = await page.evaluate(() => document.getElementById('guides')?.classList.contains('ouvert') === true)
  if (est !== ouvert) { await appuyerGuides(page); await page.waitForTimeout(150) }
}

export const PARCOURS = {
  /**
   * V4 — sensation & entrée pro. Prouve : le neutre (trait à pression variable,
   * ⌘Z/⇧⌘Z, zoom molette vers le curseur), QuickShape à 1 000 ms (bougé :
   * 14c7041), ⌘Z qui abandonne un chemin de sélection ouvert (802e1e9).
   * Ne prouve PAS : la latence sous la pointe, l'inertie, la Wacom — ressenti.
   */
  V4: {
    seed: 1,
    async jouer(ctx) {
      const { page, cdp, j, pilote, harnais } = ctx
      const outil = await pilote.choisirOutil(page, 'stylo')
      j.cas('outil', 'pen', outil, outil === 'pen')
      const t0 = await nbTraits(ctx)

      // 1. Le neutre : un trait ondulé, pression variable → +1 trait, pression portée.
      await tracer(ctx, onde(360, 760, 300, 40, 32))
      const d1 = await dernier(page)
      const g1 = d1 === null ? null : geometrie(d1.pts)
      j.cas('neutre · trait posé', `${t0 + 1} traits, pression étendue > 0,2, ondulation > 20 px`, { traits: await nbTraits(ctx), ...g1 },
        (await nbTraits(ctx)) === t0 + 1 && g1 !== null && g1.pression > 0.2 && g1.ecartCorde > 20)

      // 2. ⌘Z / ⇧⌘Z.
      await page.keyboard.press('Meta+z'); await harnais.frame(page, 3)
      const apresUndo = await nbTraits(ctx)
      await page.keyboard.press('Shift+Meta+z'); await harnais.frame(page, 3)
      const apresRedo = await nbTraits(ctx)
      j.cas('⌘Z puis ⇧⌘Z', `${t0} puis ${t0 + 1}`, { apresUndo, apresRedo }, apresUndo === t0 && apresRedo === t0 + 1)

      // 3. Zoom molette vers le curseur : le zoom monte, le point sous le curseur ne bouge pas.
      const avantZ = await page.evaluate(() => {
        const c = window.__encre.camera
        return { zoom: c.zoom, wx: c.screenToWorld(900, 500)[0] }
      })
      for (let i = 0; i < 6; i++) await molette(cdp, 900, 500, -120)
      await page.waitForTimeout(400); await harnais.frame(page, 6)
      const apresZ = await page.evaluate(() => {
        const c = window.__encre.camera
        return { zoom: c.zoom, wx: c.screenToWorld(900, 500)[0] }
      })
      const ancre = avantZ.wx === null || apresZ.wx === null ? 'sonde absente' : Math.abs(apresZ.wx - avantZ.wx)
      j.cas('zoom molette vers le curseur', 'zoom ×>1,5, point sous le curseur fixe (< 2 unités monde)',
        { zoomAvant: avantZ.zoom, zoomApres: apresZ.zoom, deriveMonde: ancre },
        apresZ.zoom > avantZ.zoom * 1.5 && (ancre === 'sonde absente' || ancre < 2))
      for (let i = 0; i < 6; i++) await molette(cdp, 900, 500, 120)
      await page.waitForTimeout(400); await harnais.frame(page, 6)

      // 4. QuickShape : ondulation puis maintien 1 360 ms (1 000 ms × 1,36) → ligne parfaite.
      const t1 = await nbTraits(ctx)
      // Une ligne TREMBLÉE (±6 px), pas une sinusoïde : QuickShape reconnaît une
      // ondulation à deux périodes comme polyligne, ce qui est juste.
      const qs = onde(360, 760, 520, 6, 30, 3)
      const gene = await pilote.obstacle(page, qs)
      if (gene !== null) throw new Error(`QuickShape masqué : ${gene}`)
      await harnais.geste(cdp, qs, { type: 'pen', sansRelache: true })
      await maintenir(cdp, 760, 520, 1360)
      const verrou = await page.evaluate(() => window.__encre.quickShapeVerrou())
      const forme = await page.evaluate(() => window.__encre.quickShapeVu())
      await harnais.relacher(cdp, 760, 520)
      await harnais.frame(page, 4)
      const d2 = await dernier(page)
      const g2 = d2 === null ? null : geometrie(d2.pts)
      j.cas('QuickShape 1 000 ms · ondulation tenue → ligne', 'verrou vrai, forme line, écart à la corde < 2 px',
        { verrou, forme, traits: await nbTraits(ctx), ...g2 },
        verrou === true && forme === 'line' && (await nbTraits(ctx)) === t1 + 1 && g2 !== null && g2.ecartCorde < 2)
      await ctx.capture('quickshape')

      // CONTRE-PREUVE : la même ondulation SANS maintien ne cristallise pas.
      await tracer(ctx, onde(360, 760, 640, 6, 30, 3))
      const d3 = await dernier(page)
      const g3 = d3 === null ? null : geometrie(d3.pts)
      j.cas('CP · sans maintien, le tremblé reste tremblé', 'écart à la corde < 2 px (doit tomber)',
        g3, g3 !== null && g3.ecartCorde < 2, { contrePreuve: true })

      // 5. ⌘Z abandonne un chemin de sélection ouvert (802e1e9).
      const t2 = await nbTraits(ctx)
      await pilote.choisirOutil(page, 'selection')
      const mode = await pilote.choisirModeSelection(page, 'polygonal')
      await harnais.geste(cdp, [[300, 200, 0.5], [301, 200, 0.5]], { type: 'pen' })
      await harnais.frame(page, 2)
      await harnais.geste(cdp, [[500, 200, 0.5], [501, 200, 0.5]], { type: 'pen' })
      await harnais.frame(page, 2)
      const ouvert = (await pilote.etat(page)).chemin
      await page.keyboard.press('Meta+z'); await harnais.frame(page, 3)
      const e = await pilote.etat(page)
      const toastZ = await page.evaluate(() => document.getElementById('toast')?.textContent?.trim() ?? '')
      // D.7.1 : ⌘Z abandonne le chemin ET dépile un pas (c'est le contrat de 802e1e9 :
      // « seulement si quelque chose se dépile vraiment ») — sans toast « Sélection fermée ».
      j.cas('D.7.1 · ⌘Z abandonne le chemin polygonal ouvert et dépile UN pas', 'chemin 2 → null, traits −1, sélection 0, pas de « Sélection fermée »',
        { mode, ouvert, apres: e.chemin, traits: e.traits, avant: t2, selection: e.selection, toast: toastZ.slice(0, 60) },
        mode === 'polygonal' && ouvert === 2 && e.chemin === null && e.traits === t2 - 1 && e.selection === 0 && !/Sélection fermée/.test(toastZ))
      await page.keyboard.press('Escape')
      // D.7.2 : sur une PILE VIDE (document rechargé), le chemin survit à ⌘Z.
      await pilote.recharger(page, { query: ctx.query })
      await pilote.choisirOutil(page, 'selection')
      await pilote.choisirModeSelection(page, 'polygonal')
      await harnais.geste(cdp, [[300, 200, 0.5], [301, 200, 0.5]], { type: 'pen' })
      await harnais.frame(page, 2)
      await harnais.geste(cdp, [[500, 200, 0.5], [501, 200, 0.5]], { type: 'pen' })
      await harnais.frame(page, 2)
      const peutDepiler = await page.evaluate(() => window.__encre.history.canUndo())
      await page.keyboard.press('Meta+z'); await harnais.frame(page, 3)
      const e5 = await pilote.etat(page)
      j.cas('D.7.2 · ⌘Z sur pile vide : le chemin SURVIT', 'canUndo faux, chemin 2 sommets encore là', { peutDepiler, chemin: e5.chemin }, peutDepiler === false && e5.chemin === 2)
      await page.keyboard.press('Escape')

      return {
        verdict: 'OK',
        preuve: `trait ${g1?.n} pts pression ${g1?.pression} ; ⌘Z/⇧⌘Z ${t0}→${apresUndo}→${apresRedo} ; zoom ×${(apresZ.zoom / avantZ.zoom).toFixed(1)} ; QuickShape écart ${g2?.ecartCorde} px ; ⌘Z abandonne le chemin (D.7.1) et l’épargne sur pile vide (D.7.2)`,
        note: 'Ressenti à Reda : latence sous la pointe, inertie τ=320 ms, pression Wacom, scrub 3 doigts. Paume (d926bcf) non rejouée ici (banc-paume la garde).',
      }
    },
  },

  /**
   * V5 — couleurs avancées. Prouve : le neutre (trait de la couleur restaurée),
   * le sélecteur qui s'ouvre par son bouton, l'hexa saisi qui devient la couleur
   * du trait suivant, la pipette alt+clic qui relit cette couleur, et les
   * auto-tests couleur (aller-retour, dynamique, palettes, thèmes) avec leur
   * sabotage. Ne prouve PAS : Pression → secondaire (Wacom), la loupe au vrai GPU.
   */
  V5: {
    seed: 1,
    async jouer(ctx) {
      const { page, cdp, j, pilote, harnais } = ctx
      await pilote.choisirOutil(page, 'stylo')
      const t0 = await nbTraits(ctx)

      // 1. Neutre : un trait porte la couleur courante.
      await tracer(ctx, harnais.segment(360, 260, 760, 300, 24, 0.6))
      const d1 = await dernier(page)
      j.cas('neutre · couleur du trait = couleur courante', /^#[0-9a-f]{6}$/, d1?.color, /^#[0-9a-f]{6}$/i.test(d1?.color ?? ''))

      // 2. Le sélecteur s'ouvre par sa pastille.
      await page.click('#btn-couleur'); await page.waitForTimeout(150)
      const ouvert = await visible(page, '#palette')
      j.cas('sélecteur ouvert par #btn-couleur', true, ouvert, ouvert)
      await ctx.capture('selecteur')

      // 3. Hexa saisi + Entrée → la couleur du prochain trait.
      const CIBLE = '#e63946'
      // L'hexadécimal vivait dans l'en-tête ; depuis le bloc 7 (Couleurs T3) il
      // vit dans l'onglet Valeur — `champHexCouleurs` le rend visible.
      const sel = await pilote.champHexCouleurs(page)
      const champ = sel === null ? null : await page.$(sel)
      if (champ === null) throw new Error('champ hexa introuvable dans #palette')
      await champ.click({ clickCount: 3 })
      await champ.type(CIBLE)
      await page.keyboard.press('Enter'); await page.waitForTimeout(120)
      await page.click('#btn-couleur'); await page.waitForTimeout(150)
      const ferme = !(await visible(page, '#palette'))
      j.cas('sélecteur refermé par le même bouton', true, ferme, ferme)
      await tracer(ctx, harnais.segment(360, 380, 760, 420, 24, 0.6))
      const d2 = await dernier(page)
      j.cas('hexa saisi → couleur du trait', CIBLE, d2?.color, d2?.color === CIBLE)

      // 4. Pipette alt+clic sur le trait NOIR d'avant → la couleur courante redevient la sienne.
      await page.evaluate(() => window.__encre.pipetteReset())
      await harnais.geste(cdp, [[560, 280, 0.6], [560.4, 280, 0.6]], { type: 'pen', modif: { alt: true } })
      await harnais.frame(page, 4)
      const pip = await page.evaluate(() => window.__encre.pipette())
      await tracer(ctx, harnais.segment(360, 500, 760, 540, 24, 0.6))
      const d3 = await dernier(page)
      j.cas('pipette alt+clic relit la couleur du trait visé', d1?.color, { lectures: pip.lectures, hex: pip.hex, traitSuivant: d3?.color },
        pip.lectures >= 1 && d3?.color === d1?.color)

      // 5. Auto-tests couleur, et leur sabotage.
      const auto = await page.evaluate(() => ({
        roundTrip: window.__encre.colorRoundTrip(),
        dyn: window.__encre.colorDyn(),
        dynSabote: window.__encre.colorDyn(1),
        palettes: window.__encre.palettesMigration(),
        themes: window.__encre.themes(),
        themesSabote: window.__encre.themes(1),
      }))
      const echecs = (r) => (r && typeof r === 'object' ? r.echecs ?? r.ko ?? (r.ok === false ? 1 : 0) : 1)
      j.cas('auto-tests couleur (aller-retour, dynamique, palettes, thèmes)', '0 échec chacun',
        { roundTrip: auto.roundTrip, dyn: echecs(auto.dyn), palettes: echecs(auto.palettes), themes: echecs(auto.themes) },
        echecs(auto.roundTrip) === 0 && echecs(auto.dyn) === 0 && echecs(auto.palettes) === 0 && echecs(auto.themes) === 0)
      j.cas('CP · thèmes sabotés', '0 échec (doit tomber)', echecs(auto.themesSabote), echecs(auto.themesSabote) === 0, { contrePreuve: true })

      const traits = await nbTraits(ctx)
      return {
        verdict: 'OK',
        preuve: `sélecteur ouvert/fermé ; hexa ${CIBLE} → trait ${d2?.color} ; pipette ${pip.lectures} lecture → ${d3?.color} ; auto-tests 0 échec ; ${traits - t0} traits posés`,
        note: 'Ressenti à Reda : Pression → secondaire (Wacom), loupe de pipette au vrai GPU, arbitrage Q7 (remplissage).',
      }
    },
  },

  /**
   * V6 — sélections & transform. Prouve : lasso autour d'un trait (sélection 1,
   * teinte visible en capture), glissement (originX/Y bougent), Échap (0),
   * lasso À CHEVAL (découpe en attente sans mutation, puis matérialisée par le
   * glissement), ⌘Z qui ramène le compte, transport monde↔écran au bit.
   * Ne prouve PAS : la teinte discret/franc (arbitrage), la rotation tactile.
   */
  V6: {
    seed: 1,
    async jouer(ctx) {
      const { page, cdp, j, pilote, harnais } = ctx
      await pilote.choisirOutil(page, 'pinceau')
      const taille = await pilote.reglerTaille(page, 30)
      j.cas('taille de pinceau', 30, taille, taille >= 20)
      const t0 = await nbTraits(ctx)
      await tracer(ctx, harnais.segment(420, 400, 900, 400, 24, 0.9))
      const avant = (await vivants(page)).at(-1)

      // 1. Lasso simple autour → sélection 1.
      await pilote.choisirOutil(page, 'selection')
      await pilote.choisirModeSelection(page, 'lasso')
      await tracer(ctx, pilote.contour([[380, 340], [940, 340], [940, 460], [380, 460], [380, 340]], 10))
      const e1 = await pilote.etat(page)
      j.cas('lasso autour du trait', 'sélection 1, 0 découpe en attente', { selection: e1.selection, enAttente: e1.enAttente }, e1.selection === 1 && e1.enAttente === 0)
      await ctx.capture('selection')

      // 2. Glissement de la sélection vers le haut.
      await tracer(ctx, harnais.segment(660, 400, 660, 250, 20, 0.7))
      const apres = (await vivants(page)).find((s) => s.id === avant.id)
      const dy = apres ? apres.oy - avant.oy : NaN
      j.cas('glisser la sélection', 'originY monte (|dy| > 50 unités)', { dy: +dy.toFixed(1), traits: (await vivants(page)).length }, Math.abs(dy) > 50)

      // 3. Échap → sélection 0, encre inchangée en compte.
      await page.keyboard.press('Escape'); await harnais.frame(page, 4)
      const e2 = await pilote.etat(page)
      j.cas('Échap', 'sélection 0', e2.selection, e2.selection === 0)

      // 4. Lasso À CHEVAL : mord la moitié basse du trait déplacé (y≈250) → découpe en attente, aucune mutation.
      const t1 = await nbTraits(ctx)
      const total1 = await page.evaluate(() => window.__encre.strokes.length)
      await tracer(ctx, pilote.contour([[380, 250], [940, 250], [940, 330], [380, 330], [380, 250]], 10))
      const e3 = await pilote.etat(page)
      const total2 = await page.evaluate(() => window.__encre.strokes.length)
      // `selection` compte les traits ENTIERS pris ; un demi-trait n'est qu'une découpe en attente.
      j.cas('lasso à cheval → découpe EN ATTENTE, rien muté', 'enAttente ≥ 1, strokes.length inchangé',
        { enAttente: e3.enAttente, selection: e3.selection, total1, total2 }, e3.enAttente >= 1 && total1 === total2)
      // 5. Le glissement matérialise la découpe : des morceaux apparaissent.
      await tracer(ctx, harnais.segment(660, 290, 660, 600, 20, 0.7))
      const e4 = await pilote.etat(page)
      j.cas('glisser matérialise la découpe', 'enAttente 0, traits > avant', { enAttente: e4.enAttente, traits: e4.traits, avant: t1 }, e4.enAttente === 0 && e4.traits > t1)
      await ctx.capture('decoupe')
      await page.keyboard.press('Escape'); await harnais.frame(page, 4)

      // 6. ⌘Z (jusqu'à 3) ramène le compte d'avant la découpe.
      let k = 0, tr = await nbTraits(ctx)
      while (tr !== t1 && k < 3) { await page.keyboard.press('Meta+z'); await harnais.frame(page, 3); tr = await nbTraits(ctx); k++ }
      j.cas('⌘Z ramène le compte d’avant la découpe', t1, { traits: tr, pas: k }, tr === t1)

      // 7. Transport monde↔écran du lasso au bit, et teinte de sélection (auto-test + sabotage).
      const tp = await page.evaluate(() => window.__encre.transportTest())
      j.cas('transport monde↔écran (polyToStrokeLocal)', 'ok, pire ≤ 1e-6', tp, tp.ok === true)
      const ts = await page.evaluate(() => [window.__encre.teinteSel(), window.__encre.teinteSel(1)])
      const ech = (r) => (Array.isArray(r?.echecs) ? r.echecs.length : r?.echecs ?? r?.ko ?? 0)
      j.cas('teinte de sélection · auto-test', '0 échec', { cas: ts[0].cas, pire: ts[0].pire, echecs: ech(ts[0]) }, ech(ts[0]) === 0)
      j.cas('CP · teinte de sélection sabotée', '0 échec (doit tomber)', ech(ts[1]), ech(ts[1]) === 0, { contrePreuve: true })

      return {
        verdict: 'OK',
        preuve: `lasso → sél 1 ; glisser dy ${dy.toFixed(0)} ; Échap 0 ; à cheval : ${e3.enAttente} en attente sans mutation → ${e4.traits - t1} morceau(x) ; ⌘Z ×${k} → ${tr} ; transport ok`,
        note: 'Ressenti à Reda : teinte discret/franc (arbitrage 2 de la v6), rotation au pincement (tactile), sensation du glissement. Capture « selection » : encre teintée bleue à regarder.',
      }
    },
  },

  /**
   * V7 — galerie, format natif, exports. Prouve : export PNG de la vue (taille,
   * pixel d'encre vs papier), export « tout », aller-retour .encre bit-identique
   * (empreinte galerieDoc), refus ANNONCÉ de la Galerie en ?seed=. Ne prouve
   * PAS : le point 4 de la Galerie (persistance IndexedDB — interdit en seed),
   * la lecture des fichiers dans Illustrator/Inkscape.
   */
  V7: {
    seed: 1,
    async jouer(ctx) {
      const { page, j, pilote, harnais } = ctx
      await pilote.choisirOutil(page, 'pinceau')
      await pilote.reglerTaille(page, 30)
      await tracer(ctx, harnais.segment(400, 400, 880, 400, 24, 0.9))
      const traits = await nbTraits(ctx)

      // 1. Export PNG de la vue : taille = fenêtre × résolution, encre là où elle doit être.
      const ex = await page.evaluate(() => {
        const b = window.__encre.exporter({ cadre: 'vue', format: 'png' })
        return { ...b, encre: window.__encre.exportPixel(640, 400), papier: window.__encre.exportPixel(640, 120), ecran: window.__encre.pose().ecran }
      })
      const lum = (p) => (Array.isArray(p) ? (p[0] + p[1] + p[2]) / 3 : typeof p === 'object' && p ? (p.r + p.g + p.b) / 3 : NaN)
      j.cas('export PNG · vue', 'ok, w×h = écran, pixel d’encre plus sombre que le papier',
        { ok: ex.ok, refus: ex.refus, w: ex.w, h: ex.h, ecran: ex.ecran, encre: ex.encre, papier: ex.papier, ms: ex.ms },
        ex.ok === true && ex.w === Math.round(ex.ecran[0] * ex.ecran[2]) && ex.h === Math.round(ex.ecran[1] * ex.ecran[2]) && lum(ex.encre) < lum(ex.papier) - 60)
      // 2. Export « tout » (cadre du dessin).
      const tout = await page.evaluate(() => window.__encre.exporter({ cadre: 'tout', format: 'png' }))
      j.cas('export PNG · tout le dessin', 'ok, côté max ≤ 8192, > 0', { ok: tout.ok, w: tout.w, h: tout.h, refus: tout.refus }, tout.ok === true && tout.w > 0 && tout.h > 0 && Math.max(tout.w, tout.h) <= 8192)
      const jpeg = await page.evaluate(() => window.__encre.exporter({ cadre: 'vue', format: 'jpeg' }))
      j.cas('export JPEG · vue', 'ok', { ok: jpeg.ok, refus: jpeg.refus }, jpeg.ok === true)

      // 3. Aller-retour .encre : exporter, dessiner par-dessus, importer → même empreinte.
      const ar = await page.evaluate(async () => {
        const E = window.__encre
        const avant = E.galerieDoc()
        const exp = await E.encreExporter(false)
        const b64 = E.encreOctets()
        return { avant, exp, b64 }
      })
      j.cas('.encre exporté', 'ok, traits = vivants, octets > 0', { ok: ar.exp.ok, traits: ar.exp.traits, octets: ar.exp.octets, refus: ar.exp.refus }, ar.exp.ok === true && ar.exp.traits === traits && ar.exp.octets > 0)
      await tracer(ctx, harnais.segment(400, 560, 880, 600, 24, 0.9))
      const milieu = await page.evaluate(() => window.__encre.galerieDoc())
      const imp = await page.evaluate(async (b64) => {
        const r = await window.__encre.encreImporter(b64)
        return { r, apres: window.__encre.galerieDoc(), traits: window.__encre.strokes.filter((s) => !s.deleted).length }
      }, ar.b64)
      const emp = (v) => JSON.stringify(v)
      j.cas('.encre importé → document bit-identique', 'ok, empreinte = avant, ≠ milieu', { ok: imp.r.ok, refus: imp.r.refus, traits: imp.traits, avant: ar.avant, milieu, apres: imp.apres },
        imp.r.ok === true && emp(imp.apres) === emp(ar.avant) && emp(milieu) !== emp(ar.avant) && imp.traits === traits)
      await ctx.capture('apres-import')
      await page.waitForTimeout(1500); await harnais.frame(page, 6)
      await ctx.capture('apres-import-1500ms')
      const px = await page.evaluate(() => { window.__encre.exporter({ cadre: 'vue', format: 'png' }); return { encre: window.__encre.exportPixel(640, 400), papier: window.__encre.exportPixel(640, 120) } })
      j.cas('trait importé rendu plein après 1,5 s', 'pixel d’encre sombre (< papier − 60)', px, lum(px.encre) < lum(px.papier) - 60)

      // 4. Galerie en ?seed= : le bouton est éteint ET dit pourquoi (règle UX).
      const gal = await page.evaluate(() => {
        const b = document.getElementById('btn-galerie')
        return { disabled: b?.disabled ?? null, title: b?.title ?? null, etat: window.__encre.galerie(), ecriture: window.__encre.ecriture().enabled }
      })
      j.cas('galerie en ?seed= — refus annoncé', 'bouton désactivé, titre « indisponible », persistance off',
        { disabled: gal.disabled, title: gal.title, indexVivant: gal.etat.indexVivant, ecriture: gal.ecriture },
        gal.disabled === true && /indisponible/i.test(gal.title ?? '') && gal.ecriture === false)

      // CONTRE-PREUVE : un côté demandé au-delà du plafond (8192) doit être REFUSÉ, en le disant.
      const sab = await page.evaluate(() => { const b = window.__encre.exporter({ cadre: 'tout', format: 'png', taille: 100000 }); return { ok: b.ok, refus: b.refus } })
      j.cas('CP · export à 100 000 px de côté', 'ok (doit tomber)', sab, sab.ok === true, { contrePreuve: true })

      return {
        verdict: 'OK',
        preuve: `PNG vue ${ex.w}×${ex.h} encre/papier ${lum(ex.encre).toFixed(0)}/${lum(ex.papier).toFixed(0)} ; tout ${tout.w}×${tout.h} ; .encre ${ar.exp.octets} o aller-retour bit-identique ; galerie refusée en seed avec raison`,
        note: 'À Reda : le point 4 de la Galerie (trait posé < 1 s avant de changer de document) touche IndexedDB de SON document — injouable en ?seed=, à faire sur son canvas. SVG/PDF non ouverts dans Illustrator ici.',
      }
    },
  },

  /**
   * V8 — texte & guides. Prouve : le neutre guides éteints (un trait, guides
   * inactifs), la symétrie V allumée par ses boutons qui fabrique 2 traits
   * miroirs, le Drawing Assist qui contraint le trait sur l'axe, « Aucun » qui
   * éteint, un mot posé en CONTOURS (texte). Ne prouve PAS : le grain au zoom,
   * le pop d'alpha des grilles, le ressenti du verrou d'assist.
   */
  V8: {
    seed: 1,
    async jouer(ctx) {
      const { page, j, pilote, harnais } = ctx
      await pilote.choisirOutil(page, 'stylo')
      const g0 = await page.evaluate(() => window.__encre.guides())
      const t0 = await nbTraits(ctx)
      await guidesPanneau(page, false)
      await tracer(ctx, onde(300, 560, 200, 30, 24))
      j.cas('neutre · guides éteints, un trait = un trait', 'actif faux, +1', { actif: g0.actif, mode: g0.etat.mode, traits: await nbTraits(ctx) }, g0.actif === false && (await nbTraits(ctx)) === t0 + 1)

      // 1. Symétrie V par les boutons du panneau.
      await appuyerGuides(page); await page.waitForTimeout(150)
      j.cas('panneau guides ouvert', true, await visible(page, '#guides'), await visible(page, '#guides'))
      await guidesPanneau(page, true)
      await page.click('#gd-symetrie'); await page.waitForTimeout(80)
      await guidesPanneau(page, true)
      await page.click('#gd-sym-v'); await page.waitForTimeout(80)
      const g1 = await page.evaluate(() => window.__encre.guides())
      j.cas('symétrie V allumée', 'mode symetrie, sym v, copies 2', { mode: g1.etat.mode, sym: g1.etat.sym, copies: g1.copies, actif: g1.actif }, g1.etat.mode === 'symetrie' && g1.etat.sym === 'v' && g1.copies === 2)
      const t1 = await nbTraits(ctx)
      // Trait à DROITE de l'axe (centre de la vue) : le panneau guides couvre le bas-gauche.
      await guidesPanneau(page, false)
      await tracer(ctx, onde(860, 1080, 560, 30, 24))
      const v1 = await vivants(page)
      const neufs = v1.slice(-2)
      const [a, b] = neufs.sort((p, q) => p.ox - q.ox)
      const axeX = await page.evaluate(() => window.__encre.guides().etat.x)
      const miroir = a && b ? Math.abs((a.ox + b.ox) / 2 - axeX) : NaN
      j.cas('un trait → deux traits miroirs', '+2, même nombre de points, centre des origines sur l’axe (< 3 u)',
        { traits: v1.length - t1, nA: a?.n, nB: b?.n, oxA: a?.ox?.toFixed(1), oxB: b?.ox?.toFixed(1), axeX: axeX?.toFixed?.(1), ecartAxe: +miroir.toFixed(2) },
        v1.length === t1 + 2 && a.n === b.n && miroir < 3)
      await ctx.capture('symetrie')

      // 2. Drawing Assist : il n'existe que sous un guide qui CONTRAINT (grille, perspective) —
      // on passe en Grille par son bouton, la case apparaît, on la coche par son label.
      await guidesPanneau(page, true)
      await page.click('#gd-grille'); await page.waitForTimeout(150)
      const etatGd = await page.evaluate(() => ({ ouvert: document.getElementById('guides')?.classList.contains('ouvert'), mode: window.__encre.guides().etat.mode, bloc: getComputedStyle(document.getElementById('gd-assist-bloc')).display, panneau: getComputedStyle(document.getElementById('guides')).display, popover: document.querySelector('.popover.ouvert')?.id }))
      j.cas('prémisse · panneau Guides rouvert, mode grille, bloc Assist affiché', 'ouvert, grille, block', JSON.stringify(etatGd), etatGd.ouvert === true && etatGd.mode === 'grille' && etatGd.bloc !== 'none')
      const blocVisible = await visible(page, '#gd-assist-bloc')
      await guidesPanneau(page, true)
      await page.click('#gd-assist-bloc label'); await page.waitForTimeout(80)
      const g2 = await page.evaluate(() => ({ ...window.__encre.guides().assist, mode: window.__encre.guides().etat.mode, coche: document.getElementById('gd-assist').checked }))
      j.cas('Grille → Drawing Assist coché par son label', 'bloc visible, contraint vrai, case cochée', { blocVisible, ...g2 }, blocVisible && g2.contraint === true && g2.coche === true)
      const t2 = await nbTraits(ctx)
      // Trajectoire QUI ONDULE en x (±40 px) le long d'une verticale : l'assist doit l'écraser.
      const zig = []
      for (let i = 0; i <= 30; i++) zig.push([1000 + 40 * Math.sin(i / 3), 300 + i * 8, 0.5])
      await guidesPanneau(page, false)
      await tracer(ctx, zig)
      const v2 = await vivants(page)
      const d = await dernier(page)
      // Les 8 premiers px choisissent la famille (0° ou 90° de la grille), la suite y reste :
      // on mesure le RÉSIDU PERPENDICULAIRE des points stockés d'après le verrou (les 4 premiers
      // points, ~24 px, sont exclus) et l'angle de la corde — comme le banc de la 8.5.
      const apres = d.pts.slice(4 * 3)
      const ga = geometrie(apres)
      const n = apres.length / 3
      const ang = Math.abs((Math.atan2(apres[(n - 1) * 3 + 1] - apres[1], apres[(n - 1) * 3] - apres[0]) * 180) / Math.PI) % 90
      const surFamille = Math.min(ang, 90 - ang)
      j.cas('assist · l’ondulation de ±40 px est écrasée sur une famille de la grille', 'résidu ⊥ < 0,5 px après le verrou, corde à 0° ou 90° (±0,5°) ; dessiné : ±40 px',
        { residuPx: ga.ecartCorde, ecartFamilleDeg: +surFamille.toFixed(2), pointsMesures: n, traits: v2.length - t2 }, ga.ecartCorde < 0.5 && surFamille < 0.5 && v2.length - t2 >= 1)
      const largeurPx = ga.ecartCorde
      await guidesPanneau(page, true)
      await page.click('#gd-assist-bloc label'); await page.waitForTimeout(60)

      // 3. « Aucun » éteint le guide.
      await guidesPanneau(page, true)
      await page.click('#gd-aucun'); await page.waitForTimeout(80)
      const g3 = await page.evaluate(() => window.__encre.guides())
      j.cas('« Aucun » éteint', 'actif faux, mode aucun', { actif: g3.actif, mode: g3.etat.mode }, g3.actif === false && g3.etat.mode === 'aucun')
      // CONTRE-PREUVE : « sans guide, un trait fait encore deux traits » DOIT tomber.
      const t3b = await nbTraits(ctx)
      await guidesPanneau(page, false)
      await tracer(ctx, onde(860, 1080, 640, 20, 20))
      j.cas('CP · guide éteint, un trait en fait deux', '+2 (doit tomber)', { poses: (await nbTraits(ctx)) - t3b }, (await nbTraits(ctx)) - t3b === 2, { contrePreuve: true })
      await appuyerGuides(page); await page.waitForTimeout(120)

      // 4. Texte : le panneau par son bouton, le bloc par la fenêtre de banc, posé en CONTOURS.
      await appuyerTexte(page); await page.waitForTimeout(150)
      const panneauTexte = await visible(page, '#texte')
      const t3 = await nbTraits(ctx)
      const tx = await page.evaluate(async () => {
        const E = window.__encre
        await E.texteOps.pretes()
        E.texteOps.reset()
        E.texteOps.ouvrir(700, 620)
        E.texteOps.taille(120)
        E.texteOps.taper('ENCRE')
        const l = E.texte()
        const c = l.composition
        E.texteOps.poser()
        return { police: l.policeCourante, glyphes: c?.glyphes ?? -1, contours: c?.contours ?? -1, apres: E.texte().composition === null }
      })
      await harnais.frame(page, 4)
      const t4 = await nbTraits(ctx)
      j.cas('texte posé en contours', 'panneau visible, 5 glyphes, traits posés = contours annoncés, composition close',
        { panneauTexte, ...tx, poses: t4 - t3 }, panneauTexte && tx.glyphes === 5 && t4 - t3 === tx.contours && tx.contours >= 5 && tx.apres)
      await ctx.capture('texte')
      if (await visible(page, '#texte')) { await appuyerTexte(page); await page.waitForTimeout(100) }

      return {
        verdict: 'OK',
        preuve: `neutre ok ; symétrie V : +2 traits, écart à l’axe ${miroir.toFixed(2)} u ; assist : ±40 px → résidu ${largeurPx} px sur la grille ; Aucun éteint ; « ENCRE » = ${tx.contours} contours posés`,
        note: 'Ressenti à Reda : verrou d’assist (aide ou prison ?), grain qui grossit au zoom (arb. 45), pop d’alpha des grilles. Le bloc texte est piloté par texteOps (le clavier CDP ne tape pas dans un canvas), le panneau par son vrai bouton.',
      }
    },
  },

  /**
   * V9 — adjustments. Prouve : le neutre (menu fermé, document intact), HSB
   * ouvert par ses boutons, saturation −100 → aperçu, ⌘Z REFUSÉ pendant le mode,
   * Échap qui rend les couleurs au bit (empreinte), Appliquer → ⌘Z → ⇧⌘Z, un
   * Flou appliqué qui vit sur le calque et que ⌘Z retire, le masque Pencil peint
   * au stylet. Ne prouve PAS : le flou au dézoom (tuiles) ni le grain à fort zoom.
   */
  V9: {
    seed: 1,
    async jouer(ctx) {
      const { page, j, pilote, harnais } = ctx
      await pilote.choisirOutil(page, 'pinceau')
      await pilote.reglerTaille(page, 24)
      await tracer(ctx, harnais.segment(360, 300, 900, 300, 24, 0.8))
      await tracer(ctx, onde(360, 900, 460, 40, 32))
      const t0 = await nbTraits(ctx)
      const E = () => page.evaluate(() => window.__encre.ajust())
      const emp = () => page.evaluate(() => window.__encre.ajustEmpreinte().empreinte)
      const e0 = await E()
      const emp0 = await emp()
      j.cas('neutre · menu jamais ouvert', 'actif faux', e0.actif, e0.actif === false)

      // 1. HSB par les boutons.
      await page.click('#btn-ajust'); await page.waitForTimeout(150)
      const menu = await visible(page, '#ajust')
      await page.click('#ajust-hsb'); await page.waitForTimeout(150)
      const e1 = await E()
      j.cas('HSB ouvert par #btn-ajust → #ajust-hsb', 'actif, effet hsb, cible = calque actif', { menu, actif: e1.actif, effet: e1.effet, cible: e1.cible?.traits }, menu && e1.actif && e1.effet === 'hsb')
      // 2. Saturation −100 : l'aperçu se recalcule (réglage non neutre), le document n'est PAS encore muté.
      const e2 = await page.evaluate(() => window.__encre.ajustRegler({ s: -100 }))
      await harnais.frame(page, 4)
      // Voie V (par trait) : l'aperçu ÉCRIT les couleurs des traits (l'empreinte bouge) — c'est
      // Échap qui doit les rendre au bit, et le pas d'historique n'est pas poussé.
      const hAvant = await page.evaluate(() => window.__encre.history.canUndo())
      j.cas('saturation −100 · aperçu sous la pointe', 'réglage s=-100, non neutre, empreinte bouge (aperçu vivant)', { s: e2.reglage.s, neutre: e2.neutre, empBouge: (await emp()) !== emp0 }, e2.reglage.s === -100 && e2.neutre === false && (await emp()) !== emp0)
      await ctx.capture('hsb-apercu')
      // 3. ⌘Z REFUSÉ pendant le mode.
      await page.keyboard.press('Meta+z'); await harnais.frame(page, 3)
      const e3 = await E()
      const toast = await page.evaluate(() => document.getElementById('toast')?.textContent?.trim() ?? '')
      j.cas('⌘Z pendant le mode → refus en le disant', 'mode toujours actif, traits intacts, toast non vide', { actif: e3.actif, traits: await nbTraits(ctx), toast: toast.slice(0, 80) }, e3.actif === true && (await nbTraits(ctx)) === t0 && toast.length > 0)
      // 4. Échap → tout revient au bit.
      // 4a. Échap AVEC le focus resté sur le curseur de taille de la sidebar (on l'a touché
      // au début, comme un humain qui règle sa brosse avant d'ouvrir HSB) : la barre dit
      // « Échap = annuler », donc c'est la propriété qu'on asserte.
      const focus0 = await page.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName)
      await page.keyboard.press('Escape'); await harnais.frame(page, 4)
      const e4a = await E()
      const toastA = await page.evaluate(() => document.getElementById('toast')?.textContent?.trim() ?? '')
      j.cas('Échap · focus sur le curseur de la sidebar → doit annuler (la barre l’annonce)', 'inactif, empreinte = avant',
        { focus: focus0, actif: e4a.actif, emp: (await emp()) === emp0, toast: toastA.slice(0, 60) }, e4a.actif === false && (await emp()) === emp0)
      // 4a′. Le VRAI flux humain (rejeu du KO) : les canaux HSB se règlent en GLISSANT SUR
      // LE CANVAS (pas d'input range dans #ajust-canaux). On glisse donc à la souris comme
      // Reda le ferait, on lit où est le focus après ce posé sur le canvas, puis Échap.
      // Si le posé canvas rend le focus au document, le défaut ne se voit qu'à « ouvrir HSB
      // puis Échap tout de suite » ; s'il le garde sur le curseur, il se voit à chaque fois.
      let e4g = e4a
      let focusG = focus0
      if (e4a.actif) {
        const geneG = await pilote.obstacle(page, [[560, 420], [760, 420]])
        if (geneG !== null) throw new Error(`glissé HSB masqué : ${geneG}`)
        await harnais.geste(ctx.cdp, harnais.segment(560, 420, 760, 420, 20, 0.6), { type: 'mouse' })
        await harnais.frame(page, 3)
        focusG = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName)
        await page.keyboard.press('Escape'); await harnais.frame(page, 4)
        e4g = await E()
        j.cas('Échap · après un glissé de réglage SUR LE CANVAS (flux humain)', 'inactif, empreinte = avant',
          { focusApresGlisse: focusG, actif: e4g.actif, emp: (await emp()) === emp0, reglage: e4g.reglage }, e4g.actif === false && (await emp()) === emp0)
      }
      // 4b. Le même Échap une fois le focus rendu au document : les couleurs reviennent au bit.
      await page.evaluate(() => document.activeElement?.blur?.())
      await page.keyboard.press('Escape'); await harnais.frame(page, 4)
      const e4 = await E()
      const toastE = await page.evaluate(() => document.getElementById('toast')?.textContent?.trim() ?? '')
      j.cas('Échap · focus au document → couleurs rendues au bit', 'inactif, empreinte = avant', { actif: e4.actif, emp: (await emp()) === emp0, toast: toastE.slice(0, 60) }, e4.actif === false && (await emp()) === emp0)
      // 5. Appliquer, ⌘Z, ⇧⌘Z.
      await page.evaluate(() => { window.__encre.ajustOuvrir('hsb'); window.__encre.ajustRegler({ s: -100 }) })
      const fin = await page.evaluate(() => window.__encre.ajustAppliquer())
      await harnais.frame(page, 4)
      const emp1 = await emp()
      await page.keyboard.press('Meta+z'); await harnais.frame(page, 4)
      const emp2 = await emp()
      await page.keyboard.press('Shift+Meta+z'); await harnais.frame(page, 4)
      const emp3 = await emp()
      j.cas('Appliquer → ⌘Z → ⇧⌘Z', 'empreinte change, revient, rechange', { applique: fin, emp0, emp1, emp2, emp3 }, emp1 !== emp0 && emp2 === emp0 && emp3 === emp1)
      await page.keyboard.press('Meta+z'); await harnais.frame(page, 3)

      // 6. Flou : appliqué, il vit sur le calque ; ⌘Z le retire.
      const fl = await page.evaluate(() => {
        const E = window.__encre
        E.ajustOuvrir('blur')
        E.ajustRegler({ rayon: 12 })
        const st = E.ajust()
        E.ajustAppliquer()
        return { effet: st.effet, rayon: st.reglage.rayon, fx: E.fx().calques.map((c) => c.passes.map((p) => p.passe)) }
      })
      await harnais.frame(page, 4)
      await ctx.capture('flou')
      await page.keyboard.press('Meta+z'); await harnais.frame(page, 4)
      const fxApres = await page.evaluate(() => window.__encre.fx().calques.length)
      j.cas('Flou appliqué vit sur le calque, ⌘Z le retire', 'une passe « flou » puis 0 calque à effet', { ...fl, apres: fxApres }, fl.effet === 'blur' && fl.fx.flat().includes('flou') && fxApres === 0)

      // 7. Pencil : peindre le masque au stylet, sous la pointe.
      const m0 = await page.evaluate(() => { const E = window.__encre; E.ajustOuvrir('blur'); E.ajustRegler({ rayon: 12 }); return E.ajustSousMode('peindre') })
      const geneM = await pilote.obstacle(page, [[400, 300], [700, 300]])
      if (geneM !== null) throw new Error(`masque masqué : ${geneM}`)
      await harnais.geste(ctx.cdp, harnais.segment(400, 300, 700, 300, 16, 0.8), { type: 'pen' })
      await harnais.frame(page, 4)
      const m1 = await E()
      j.cas('Pencil · le masque se peint au stylet', 'sous-mode peindre, masque ≥ 1 trait', { sousMode: m0, masque: m1.masque, traits: await nbTraits(ctx) }, m0 === 'peindre' && m1.masque.traits >= 1 && (await nbTraits(ctx)) === t0)
      await page.evaluate(() => window.__encre.ajustAnnuler())

      // Auto-test du neutre des effets (0 échec, 0 canal mort), et CONTRE-PREUVE contrôlée ici :
      // « Appliquer s=−100 laisse l'empreinte intacte » DOIT tomber (emp1 ≠ emp0 mesuré plus haut).
      const nz = await page.evaluate(() => window.__encre.ajustNeutre())
      const ech = (r) => (r?.neutre?.echecs ?? 0) + Object.values(r?.morts ?? {}).reduce((a, b) => a + b, 0)
      j.cas('auto-test du neutre des effets', '0 échec, 0 canal mort', { total: nz?.total, neutre: nz?.neutre?.echecs, morts: nz?.morts }, ech(nz) === 0)
      j.cas('CP · appliquer s=−100 ne change rien', 'emp1 = emp0 (doit tomber)', { emp0, emp1 }, emp1 === emp0, { contrePreuve: true })

      return {
        verdict: 'OK',
        preuve: `HSB : aperçu vivant, ⌘Z refusé (« ${toast.slice(0, 40)} »), Échap ${e4a.actif ? 'INERTE focus ' + focus0 : 'ok'}${e4a.actif ? (e4g.actif ? ' · INERTE aussi après glissé canvas (focus ' + focusG + ')' : ' · ok après glissé canvas (focus ' + focusG + ')') : ''} / au bit focus document ; Appliquer/⌘Z/⇧⌘Z ${emp0}→${emp1}→${emp2}→${emp3} ; flou sur calque puis retiré ; masque ${m1.masque.traits} trait(s)`,
        note: 'Ressenti à Reda : le flou au dézoom (9.5 g7, tuiles sans effets), le grain à fort zoom, la trame qui grossit (9.8). Arbitrages A/B (masque par calque, voie V sans masque) = direction. Réglages via ajustRegler (les curseurs sont générés dans #ajust-canaux).',
      }
    },
  },

  /**
   * V10 — polish, préférences & thème. Prouve : les auto-tests (préférences,
   * gestes, apparence, thèmes) avec sabotage, le hub qui ROUVRE sur Partager
   * après un passage par Préférences, le mode clair (attribut + capture), le
   * gaucher (sidebar à droite, zones échangées), le rejeu vidéo qui aboutit sur
   * un petit document. Ne prouve PAS : la fluidité du rejeu en vue dense (GPU
   * réel), le regard design T9, zéro flash au rechargement (œil).
   */
  V10: {
    seed: 1,
    async jouer(ctx) {
      const { page, j, pilote, harnais } = ctx
      await pilote.choisirOutil(page, 'stylo')
      for (let k = 0; k < 4; k++) await tracer(ctx, onde(300, 700, 220 + k * 90, 25, 20))

      // 0. Auto-tests + sabotages.
      const auto = await page.evaluate(() => ({
        prefs: window.__encre.prefs(), prefsSab: window.__encre.prefs(1),
        gestes: window.__encre.gestes(), gestesSab: window.__encre.gestes(1),
        apparence: window.__encre.apparence(), apparenceSab: window.__encre.apparence(1),
        themes: window.__encre.themes(),
      }))
      j.cas('auto-tests prefs/gestes/apparence/thèmes', '0 échec', { prefs: auto.prefs.echecs, gestes: auto.gestes.echecs, apparence: auto.apparence.echecs, themes: auto.themes.echecs },
        auto.prefs.echecs === 0 && auto.gestes.echecs === 0 && auto.apparence.echecs === 0 && auto.themes.echecs === 0)
      j.cas('CP · prefs sabotées', '0 échec (doit tomber)', auto.prefsSab.echecs, auto.prefsSab.echecs === 0, { contrePreuve: true })
      j.cas('CP · gestes sabotés', '0 échec (doit tomber)', auto.gestesSab.echecs, auto.gestesSab.echecs === 0, { contrePreuve: true })
      j.cas('CP · apparence sabotée', '0 échec (doit tomber)', auto.apparenceSab.echecs, auto.apparenceSab.echecs === 0, { contrePreuve: true })

      // 1. Le hub rouvre TOUJOURS sur Partager.
      const onglet = () => page.evaluate(() => ({
        ouvert: document.getElementById('actions').classList.contains('ouvert'),
        partager: document.getElementById('hub-tab-partager').getAttribute('aria-selected') === 'true',
        prefs: document.getElementById('hub-tab-prefs').getAttribute('aria-selected') === 'true',
      }))
      await page.click('#btn-actions'); await page.waitForTimeout(150)
      const h1 = await onglet()
      await page.click('#hub-tab-prefs'); await page.waitForTimeout(100)
      const h2 = await onglet()
      await page.click('#btn-actions'); await page.waitForTimeout(150)
      const h3 = await onglet()
      await page.click('#btn-actions'); await page.waitForTimeout(150)
      const h4 = await onglet()
      j.cas('hub : Partager → Préférences → fermer → rouvrir = Partager', 'h1 partager, h2 prefs, h3 fermé, h4 partager', { h1, h2, h3, h4 },
        h1.ouvert && h1.partager && h2.prefs && !h3.ouvert && h4.ouvert && h4.partager)

      // 2. Mode clair par ses boutons, capture.
      await page.click('#hub-tab-prefs'); await page.waitForTimeout(100)
      await reglerApparencePreference(page, 'clair'); await page.waitForTimeout(150)
      const ap = await page.evaluate(() => ({ ...window.__encre.apparenceEtat(), fond: getComputedStyle(document.getElementById('topbar')).backgroundColor, papier: window.__encre.state().calques.length }))
      j.cas('apparence Clair', 'attribut clair', { portee: ap.portee, attribut: ap.attribut, fondBarre: ap.fond }, ap.attribut === 'clair' || ap.portee === 'clair')
      await ctx.capture('clair')
      await reglerApparencePreference(page, 'sombre'); await page.waitForTimeout(150)
      const ap2 = await page.evaluate(() => window.__encre.apparenceEtat())
      j.cas('retour Sombre', 'attribut sombre', ap2, ap2.attribut === 'sombre' || ap2.portee === 'sombre')

      // 3. Gaucher : la sidebar passe à droite, et revient.
      const cote = () => page.evaluate(() => {
        const r = document.getElementById('sidebar').getBoundingClientRect()
        return { main: document.documentElement.dataset.main ?? null, x: +r.x.toFixed(0), droite: r.x + r.width / 2 > innerWidth / 2 }
      })
      const c0 = await cote()
      await reglerMainPreference(page, 'gauche'); await page.waitForTimeout(150)
      const c1 = await cote()
      await ctx.capture('gaucher')
      await reglerMainPreference(page, 'droite'); await page.waitForTimeout(150)
      const c2 = await cote()
      j.cas('gaucher : sidebar à droite, puis retour', 'droite → gauche (x > moitié) → droite', { c0, c1, c2 }, !c0.droite && c1.main === 'gauche' && c1.droite && !c2.droite)

      // 4. Taille du texte 160 % : la racine grandit.
      const fs0 = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
      await reglerCurseurPreference(page, 'pref-echelle', 1.6)
      await page.waitForTimeout(100)
      const fs1 = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
      await reglerCurseurPreference(page, 'pref-echelle', 1)
      await page.waitForTimeout(100)
      const fs2 = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
      j.cas('taille du texte 160 % → racine ×1,6, puis retour', '×1,6 ± 5 %', { fs0, fs1, fs2 }, Math.abs(fs1 / fs0 - 1.6) < 0.08 && Math.abs(fs2 - fs0) < 0.5)
      await page.click('#btn-actions'); await page.waitForTimeout(120)

      // 5. Rejeu vidéo : 2 s, sans téléchargement ; aboutit, images > 0, vue restaurée.
      const poseAvant = await page.evaluate(() => { const p = window.__encre.pose(); return [p.x, p.y, p.zoom] })
      const dem = await page.evaluate(() => window.__encre.rejouer(2, false))
      const fini = await attendre(page, () => { const p = window.__encre.rejeuProgres(); return p !== null && p.actif === false }, 20000, 200)
      const bilan = await page.evaluate(() => window.__encre.rejeuBilan())
      const poseApres = await page.evaluate(() => { const p = window.__encre.pose(); return [p.x, p.y, p.zoom] })
      const vivantsN = await nbTraits(ctx)
      const poseOk = poseAvant.every((v, i) => Math.abs(v - poseApres[i]) < 1e-6)
      j.cas('rejeu vidéo 2 s (marge ×2 : ≤ 20 s d’attente)', 'ok, traits = vivants, images > 0, octets > 0, vue restaurée',
        { demarre: dem?.ok, refus: dem?.refus, fini, ok: bilan?.ok, traits: bilan?.traits, images: bilan?.images, ms: bilan?.ms, octets: bilan?.octets, type: bilan?.type, poseOk },
        dem?.ok === true && fini === true && bilan?.ok === true && bilan.traits === vivantsN && bilan.images > 0 && bilan.octets > 0 && poseOk)

      return {
        verdict: 'OK',
        preuve: `auto-tests 0 échec (sabotages tombent) ; hub rouvre sur Partager ; clair ${ap.attribut} ; gaucher x ${c0.x}→${c1.x}→${c2.x} ; texte ×${(fs1 / fs0).toFixed(2)} ; rejeu ${bilan?.traits} traits ${bilan?.images} img ${bilan?.ms} ms`,
        note: 'Ressenti à Reda : fluidité du rejeu en vue DENSE (?seed=8000, GPU réel — risque n°1), zéro flash au rechargement en clair, regard design T9, Rapid Undo aux trois régimes (temps, main).',
      }
    },
  },
}
