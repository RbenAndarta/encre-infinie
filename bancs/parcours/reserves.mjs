/**
 * PARCOURS — onglet « Réserves & limites » du pupitre (R1-R12, M1-M3).
 *
 * Ici un OK ne veut pas dire « pas de défaut » : la plupart des lignes DÉCRIVENT
 * un défaut connu, chiffré. OK = « la limite est bien celle annoncée, ni pire »,
 * et chaque preuve le dit. M1-M3 (machine de Reda) sont CHROME-RÉEL : le script
 * prépare et mesure sous charge parallèle (marge ×2), le verdict final est à lui.
 *
 * Techniques reprises des bancs : verrou par lasso + « Verrouiller »
 * (banc-verrou-gomme), mode de gomme par le popover (idem), relevé d'encre par
 * export ×1 + décalage d'index (banc-coupe-biais), tactile CDP
 * (banc-gestes-interrompus), butée + toast (banc-clamp-zoom).
 */

export const ONGLET = 'reserves'

const W = 1280
const H = 800

/* ───────────────────────────── outillage commun ───────────────────────────── */

const doc = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const v = E.strokes.filter((s) => !s.deleted)
    return {
      vivants: v.map((s) => s.id),
      verrouilles: v.filter((s) => s.locked === true).map((s) => s.id),
      gommes: v.filter((s) => s.erase === true).map((s) => s.id),
      traits: v.length,
      selection: E.state().selection,
      enAttente: E.state().decoupesEnAttente,
    }
  })

const toastVu = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('toast')
    return { visible: el !== null && el.classList.contains('visible'), texte: el === null ? '' : (el.textContent ?? '') }
  })

/** Un trait horizontal, outil/taille/opacité par les VRAIS contrôles. Rend l'id créé. */
async function tracer(ctx, { outil = 'pinceau', taille = 14, opacite = null, x0 = 350, x1 = 950, y = 400, n = 24, pression = 0.8 } = {}) {
  const { page, cdp, harnais, pilote } = ctx
  await pilote.choisirOutil(page, outil)
  const t = await pilote.reglerTaille(page, taille)
  const o = opacite === null ? null : await pilote.reglerOpacite(page, opacite)
  const avant = (await doc(page)).vivants
  const pts = harnais.segment(x0, y, x1, y, n, pression)
  const gene = await pilote.obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await harnais.geste(cdp, pts, { type: 'pen' })
  await harnais.frame(page, 4)
  const apres = (await doc(page)).vivants
  const nes = apres.filter((i) => !avant.includes(i))
  if (nes.length !== 1) throw new Error(`prémisse : ${nes.length} trait(s) créé(s) au lieu d'un`)
  return { id: nes[0], taille: t, opacite: o }
}

/** Un lasso fermé (sommets → contour échantillonné), sous l'outil de sélection. */
async function lasso(ctx, sommets, parArete = 10) {
  const { page, cdp, harnais, pilote } = ctx
  const pts = pilote.contour([...sommets, sommets[0]], parArete)
  const gene = await pilote.obstacle(page, pts)
  if (gene !== null) throw new Error(`le lasso est bloqué : ${gene}`)
  await harnais.geste(cdp, pts, { type: 'pen' })
  await harnais.frame(page, 6)
  return pts
}

async function outilSelectionLasso(ctx) {
  const { page, pilote } = ctx
  await pilote.choisirOutil(page, 'selection')
  return pilote.choisirModeSelection(page, 'lasso')
}

/** VERROUILLE le trait à `y` par le chemin réel : lasso large + « Verrouiller ». */
async function verrouiller(ctx, y, x0 = 350, x1 = 950) {
  await outilSelectionLasso(ctx)
  await lasso(ctx, [[x0 - 40, y - 40], [x1 + 40, y - 40], [x1 + 40, y + 40], [x0 - 40, y + 40]], 14)
  // Constat n°31 : « Verrouiller » vit dans le menu « Plus ⋯ » — le pilote
  // l'ouvre avant de cliquer, et refuse si le bouton reste invisible.
  await ctx.pilote.cliquerBarreSelection(ctx.page, 'btn-sel-verrouiller')
  await ctx.harnais.frame(ctx.page, 6)
}

/** Appui RÉEL (pointerdown) sur un bouton par son libellé — `tools.ts` câble sur pointerdown. */
const appuyer = (page, libelle) =>
  page.evaluate((lib) => {
    const btns = [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === lib)
    const btn = btns.find((b) => b.offsetParent !== null) ?? btns[0]
    if (btn === undefined) return false
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true }))
    return true
  }, libelle)

async function popoverGomme(page, ouvert) {
  const estOuvert = () => page.evaluate(() => {
    const el = document.getElementById('brosses')
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
  for (let i = 0; i < 3 && (await estOuvert()) !== ouvert; i++) {
    await page.evaluate(() => {
      document.getElementById('btn-gomme')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true }))
    })
    await page.waitForTimeout(140)
  }
  return estOuvert()
}

/** Gomme en mode « pixel » ou « stroke », par son popover. Rend le mode LU. */
async function gomme(ctx, mode) {
  const { page, pilote } = ctx
  if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') await pilote.choisirOutil(page, 'gomme')
  await popoverGomme(page, true)
  await appuyer(page, mode === 'stroke' ? 'Trait' : 'Pixel')
  await page.waitForTimeout(120)
  const lu = await page.evaluate(() => window.__encre.tools.eraserMode)
  await popoverGomme(page, false)
  await ctx.harnais.frame(page, 2)
  return lu
}

/** Un passage de gomme (outil déjà armé) entre deux points. */
async function gommer(ctx, x0, y0, x1, y1, taille = 14, n = 24) {
  const { page, cdp, harnais, pilote } = ctx
  await pilote.reglerTaille(page, taille)
  const pts = harnais.segment(x0, y0, x1, y1, n, 0.9)
  const gene = await pilote.obstacle(page, pts)
  if (gene !== null) throw new Error(`la gomme ne va pas au canvas : ${gene}`)
  await harnais.geste(cdp, pts, { type: 'pen' })
  await harnais.frame(page, 6)
}

/** Glissement d'une sélection (24 étapes, pointeur de confiance). */
async function glisser(ctx, saisie, decalage) {
  const { page, cdp, harnais, pilote } = ctx
  const chemin = harnais.segment(saisie[0], saisie[1], saisie[0] + decalage[0], saisie[1] + decalage[1], 24, 0.5)
  const gene = await pilote.obstacle(page, chemin)
  if (gene !== null) throw new Error(`glissement masqué : ${gene}`)
  await harnais.geste(cdp, chemin, { type: 'pen' })
  await harnais.frame(page, 4)
}

/** Molette réelle (CDP) au point donné, `n` crans. deltaY < 0 = zoom avant. */
async function molette(ctx, x, y, deltaY, n = 1) {
  for (let i = 0; i < n; i++) {
    await ctx.cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY })
  }
  await ctx.harnais.frame(ctx.page, 8)
}

/** Deltas rAF (ms) sur `k` frames — la seule mesure de fluidité qu'un headless rende, et elle est bruitée. */
const framesMs = (page, k = 60) =>
  page.evaluate((n) => new Promise((r) => {
    const d = []
    let t0 = performance.now()
    let i = 0
    const t = () => {
      const now = performance.now()
      d.push(now - t0)
      t0 = now
      if (++i >= n) r(d.slice(1))
      else requestAnimationFrame(t)
    }
    requestAnimationFrame(t)
  }), k)

const mediane = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return s.length === 0 ? NaN : s[Math.floor(s.length / 2)]
}

/* ─────────── relevé d'encre à l'export ×1 (technique de banc-coupe-biais) ─────────── */

const TOL_ENCRE = 40

async function releverAvant(page, poly, couleur, fenetre) {
  return page.evaluate(async ([fen, pol, hex, tol]) => {
    const E = window.__encre
    const b = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return { erreur: `export refusé : ${b.refus}` }
    const t = E.exportTaille()
    const k = t === null ? 0 : t.w / E.camera.viewW
    const v = parseInt(hex.replace('#', ''), 16)
    const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
    const plein = (p) => p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol
    const dedans = (x, y) => {
      let n = 0
      for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
        const [xi, yi] = pol[i]
        const [xj, yj] = pol[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) n++
      }
      return n % 2 === 1
    }
    const pris = new Set()
    let encre = 0
    for (let y = fen[1]; y <= fen[3]; y++) {
      for (let x = fen[0]; x <= fen[2]; x++) {
        if (!plein(E.exportPixel(x, y))) continue
        encre++
        if (dedans(x + 0.5, y + 0.5)) pris.add(x + ',' + y)
      }
    }
    window.__biais = { pris, enc, tol, fen }
    return { k, encre, prise: pris.size }
  }, [fenetre, poly, couleur, TOL_ENCRE])
}

async function mesurerArrivee(page, decalage) {
  return page.evaluate(async ([dec]) => {
    const E = window.__encre
    const m = window.__biais
    if (m === undefined) return { erreur: 'aucun relevé de départ' }
    const b = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return { erreur: `export refusé : ${b.refus}` }
    const plein = (p) => p !== null && Math.max(Math.abs(p[0] - m.enc[0]), Math.abs(p[1] - m.enc[1]), Math.abs(p[2] - m.enc[2])) <= m.tol
    let arrive = 0, enTrop = 0
    for (let y = m.fen[1]; y <= m.fen[3]; y++) {
      for (let x = m.fen[0]; x <= m.fen[2]; x++) {
        if (!plein(E.exportPixel(x + dec[0], y + dec[1]))) continue
        arrive++
        if (!m.pris.has(x + ',' + y)) enTrop++
      }
    }
    let manque = 0
    for (const clef of m.pris) {
      const [x, y] = clef.split(',').map(Number)
      if (!plein(E.exportPixel(x + dec[0], y + dec[1]))) manque++
    }
    const prise = m.pris.size
    return {
      prise, arrive, enTrop, manque,
      debordPct: prise === 0 ? null : +((100 * enTrop) / prise).toFixed(2),
      manquePct: prise === 0 ? null : +((100 * manque) / prise).toFixed(2),
    }
  }, [decalage])
}

async function aireEncre(page, fen) {
  return page.evaluate(async ([f]) => {
    const E = window.__encre
    const m = window.__biais
    const b = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return -1
    const plein = (p) => p !== null && Math.max(Math.abs(p[0] - m.enc[0]), Math.abs(p[1] - m.enc[1]), Math.abs(p[2] - m.enc[2])) <= m.tol
    let n = 0
    for (let y = f[1]; y <= f[3]; y++) for (let x = f[0]; x <= f[2]; x++) if (plein(E.exportPixel(x, y))) n++
    return n
  }, [fen])
}

/** Le trait cible du banc coupe-biais : surligneur 40 px, opacité 1, 300→800 à y=400. */
/** n = 60 comme le banc : à 40 points le geste « bout rond » (R10) n'est plus classé transverse. */
const TRAIT = { outil: 'surligneur', taille: 40, opacite: 1, x0: 300, x1: 800, y: 400, n: 60, pression: 0.5 }
const PENTE_BIAIS = 6
const LARGEUR_BANDE = 60
const X_BANDE = 520
function bande(pente, x = X_BANDE, largeur = LARGEUR_BANDE) {
  const dx = 100 / pente
  return [[x - dx, 300], [x + dx, 500], [x + dx + largeur, 500], [x - dx + largeur, 300]]
}
const POLY_BIAIS = bande(PENTE_BIAIS)
const POLY_DROIT = [[X_BANDE, 300], [X_BANDE, 500], [X_BANDE + LARGEUR_BANDE, 500], [X_BANDE + LARGEUR_BANDE, 300]]
const SAISIE = [X_BANDE, 400]
const DECALAGE = [0, 200]
const FEN_DEPART = [380, 370, 700, 430]
const FEN_ROTATION = [420, 520, 640, 690]

/** Une passe « trait → relevé → lasso → glissement → relevé » sur document neuf. */
async function passeBiais(ctx, poly, { saisie = SAISIE, decalage = DECALAGE, fenetre = FEN_DEPART, suite = null, prisMin = 2000 } = {}) {
  const { page, j } = ctx
  await ctx.pilote.recharger(page, { query: ctx.query })
  const cible = await tracer(ctx, TRAIT)
  const s = await page.evaluate((id) => {
    const t = window.__encre.strokes[id]
    return { color: t.color, alpha: t.alpha }
  }, cible.id)
  const avant = await releverAvant(page, poly, s.color, fenetre)
  if (avant.erreur) throw new Error(avant.erreur)
  const mode = await outilSelectionLasso(ctx)
  await lasso(ctx, poly, 10)
  const attente = await page.evaluate(() => window.__encre.decoupeEnAttente())
  await glisser(ctx, saisie, decalage)
  let extra = null
  if (suite !== null) extra = await suite(page)
  await page.keyboard.press('Escape')
  await ctx.harnais.frame(page, 3)
  const apres = await mesurerArrivee(page, decalage)
  const fin = await doc(page)
  j.cas(
    `prémisse · passe ${JSON.stringify(poly[0])}… : surligneur ${cible.taille}/${cible.opacite}, lasso, image ×1, découpe armée puis matérialisée`,
    `taille 40, opacité 1, alpha 1, mode lasso, k=1, ≥ ${prisMin} px enfermés, 1 découpe en attente, traits en hausse`,
    `taille ${cible.taille} · opacité ${cible.opacite} · alpha ${s.alpha} · mode ${mode} · k ${avant.k} · pris ${avant.prise} · attente ${attente.length} (transverse ${attente[0]?.transverse}) · traits ${fin.traits}`,
    cible.taille === 40 && cible.opacite === 1 && s.alpha === 1 && mode === 'lasso' && avant.k === 1 && avant.prise >= prisMin && attente.length === 1 && fin.traits >= 2,
  )
  return { avant, apres, attente, extra, transverse: attente[0]?.transverse ?? null }
}

/** Le champ d'angle vit dans la barre de sélection : repliée en pastille (U11 —
 * la pièce tournée finit sous la barre), elle se déplie d'abord par le pilote. */
async function tourner90(page, pilote) {
  await pilote.deplierBarreSelection(page)
  await page.click('#sel-angle')
  await page.evaluate(() => { document.getElementById('sel-angle').value = '' })
  await page.keyboard.type('90')
  await page.keyboard.press('Enter')
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))))
}

/* ─────────────────────────── tactile (CDP, de confiance) ─────────────────────────── */

function mains(cdp) {
  const doigts = new Map()
  const envoyer = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...doigts.values()] })
  return {
    async poser(id, x, y) { doigts.set(id, { x, y, id }); await envoyer('touchStart') },
    async bouger(id, x, y) { doigts.set(id, { x, y, id }); await envoyer('touchMove') },
    async lever(id) { doigts.delete(id); await envoyer('touchEnd') },
  }
}

/* ══════════════════════════════════ LES PARCOURS ══════════════════════════════════ */

export const PARCOURS = {
  /** R1 — la gomme PIXEL face au verrou par trait. Depuis T7 (gomme destructive) elle a DEUX
   * chemins : sur l'encre OPAQUE elle découpe la géométrie (et respecte le verrou, toast à l'appui) ;
   * sur l'encre TRANSLUCIDE elle pose encore une bande `erase` — c'est là que vit le trou annoncé.
   * Prouve les deux moitiés sur un trait verrouillé chacune ; le verrou de calque n'est pas joué. */
  R1: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j, harnais } = ctx
      // moitié 1 — encre OPAQUE verrouillée
      const op = await tracer(ctx, { y: 300 })
      await verrouiller(ctx, 300)
      const mode = await gomme(ctx, 'pixel')
      const d0 = await doc(page)
      j.cas('prémisse · gomme PIXEL, trait opaque verrouillé', 'pixel, verrouillés [id]', `mode ${mode} · verrouillés ${JSON.stringify(d0.verrouilles)}`, mode === 'pixel' && d0.verrouilles.join() === String(op.id))
      await gommer(ctx, 600, 240, 600, 360, 20)
      const b1 = await page.evaluate(() => window.__encre.gomme())
      const t1 = await toastVu(page)
      const d1 = await doc(page)
      j.cas('OPAQUE · la gomme pixel (destructive T7) RESPECTE le verrou — mieux que la réserve', 'trait vivant, 0 coupe, 0 erase, toast nommant le verrou', `vivant ${d1.vivants.includes(op.id)} · coupes ${b1.coupes} · candidats ${b1.candidats} · erase ${d1.gommes.length} · toast « ${t1.texte.slice(0, 60)} »`, d1.vivants.includes(op.id) && b1.coupes === 0 && d1.gommes.length === 0 && /verrouill/.test(t1.texte))
      // moitié 2 — encre TRANSLUCIDE verrouillée
      const tr = await tracer(ctx, { outil: 'surligneur', taille: 40, opacite: 0.5, x0: 350, x1: 950, y: 480, n: 24, pression: 0.5 })
      await verrouiller(ctx, 480)
      const d2 = await doc(page)
      j.cas('prémisse · trait translucide verrouillé', 'alpha < 1, verrouillés [op, tr]', `verrouillés ${JSON.stringify(d2.verrouilles)}`, d2.verrouilles.includes(tr.id))
      await gomme(ctx, 'pixel')
      await gommer(ctx, 600, 420, 600, 540, 20)
      const b2 = await page.evaluate(() => window.__encre.gomme())
      const d3 = await doc(page)
      const cap = await ctx.capture('deux-encres')
      const t2 = await toastVu(page)
      j.cas('TRANSLUCIDE · le verrou est respecté AUSSI (aucune bande erase posée, toast nommant le verrou)', '0 candidat, 0 erase, trait vivant', `candidats ${b2.candidats} · refus ${b2.refus} · erase ${JSON.stringify(d3.gommes)} · vivant ${d3.vivants.includes(tr.id)} · toast « ${t2.texte.slice(0, 60)} »`, b2.candidats === 0 && d3.gommes.length === 0 && d3.vivants.includes(tr.id) && /verrouill/.test(t2.texte))
      // contre-poids : sans verrou, la même gomme pose bien une bande sur le translucide
      await ctx.pilote.choisirOutil(page, 'selection')
      await ctx.pilote.deplierBarreSelection(page) // U11
      await page.click('#btn-sel-deverrouiller')
      await harnais.frame(page, 4)
      await gomme(ctx, 'pixel')
      await gommer(ctx, 700, 420, 700, 540, 20)
      const b3 = await page.evaluate(() => window.__encre.gomme())
      const d4 = await doc(page)
      j.cas('contre-poids · DÉVERROUILLÉ, le translucide reçoit la bande erase (la gomme visait juste)', 'refus translucide, 1 erase', `refus ${b3.refus} · erase ${JSON.stringify(d4.gommes)} · verrouillés ${JSON.stringify(d4.verrouilles)}`, b3.refus === 'translucide' && d4.gommes.length === 1)
      j.cas('contre-preuve · un trait verrouillé a disparu', 'doit tomber', `vivants ${JSON.stringify(d3.vivants)}`, !d3.vivants.includes(op.id) || !d3.vivants.includes(tr.id), { contrePreuve: true })
      const ok = d1.vivants.includes(op.id) && b1.coupes === 0 && d1.gommes.length === 0 && b2.candidats === 0 && d3.gommes.length === 0 && b3.refus === 'translucide' && d4.gommes.length === 1
      return { verdict: ok ? 'OK' : 'KO', preuve: `réserve OBSOLÈTE (mieux qu'annoncé) : la gomme pixel respecte le verrou par trait sur l'opaque (0 coupe, toast) ET sur le translucide (0 bande, toast) ; déverrouillé, la bande se pose — capture deux-encres`, note: cap }
    },
  },

  /** R2 — « Vider le calque » emporte un trait VERROUILLÉ, et ⌘Z le rend. Chemin joué : menu
   * contextuel du panneau de calques. Le scrub à trois doigts est tactile hors banc (onglet Tablette). */
  R2: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j, harnais } = ctx
      const a = await tracer(ctx, { y: 300 })
      const b = await tracer(ctx, { y: 460 })
      await verrouiller(ctx, 300)
      const avant = await doc(page)
      j.cas('prémisse · vivants [a,b], verrouillés [a]', 'un verrouillé, un libre', `vivants ${JSON.stringify(avant.vivants)} · verrouillés ${JSON.stringify(avant.verrouilles)}`, avant.vivants.includes(a.id) && avant.vivants.includes(b.id) && avant.verrouilles.join() === String(a.id))
      await page.click('#btn-calques')
      await page.waitForTimeout(200)
      const ouvert = await page.evaluate(() => document.getElementById('calques')?.classList.contains('ouvert') === true)
      j.cas('prémisse · panneau Calques ouvert', 'classe ouvert', String(ouvert), ouvert)
      await page.click('#calques .rangée', { button: 'right' })
      await page.waitForTimeout(150)
      const menu = await page.evaluate(() => document.getElementById('calque-menu')?.style.display === 'block')
      j.cas('prémisse · menu contextuel du calque affiché', 'display block', String(menu), menu)
      await page.click('#calque-menu button:has-text("Vider")')
      await harnais.frame(page, 6)
      const vide = await doc(page)
      const cap = await ctx.capture('vide')
      j.cas('« Vider le calque » emporte AUSSI le trait verrouillé (limite annoncée)', 'vivants []', `vivants ${JSON.stringify(vide.vivants)}`, vide.vivants.length === 0)
      await page.keyboard.press('Meta+z')
      await harnais.frame(page, 6)
      const rendu = await doc(page)
      j.cas('⌘Z rend les deux traits, verrou compris', 'vivants [a,b], verrouillés [a]', `vivants ${JSON.stringify(rendu.vivants)} · verrouillés ${JSON.stringify(rendu.verrouilles)}`, rendu.vivants.includes(a.id) && rendu.vivants.includes(b.id) && rendu.verrouilles.includes(a.id))
      j.cas('contre-preuve · le verrouillé survit au vidage', 'doit tomber', `vivant ${vide.vivants.includes(a.id)}`, vide.vivants.includes(a.id), { contrePreuve: true })
      return { verdict: 'OK', preuve: `limite telle qu'annoncée : vivants [${avant.vivants}] · verrouillés [${avant.verrouilles}] → [] par le menu du panneau, ⌘Z rend [${rendu.vivants}] ; scrub 3 doigts = onglet Tablette`, note: cap }
    },
  },

  /** R3 — « Ajuster » (F) tape le mur en silence. Prouve : F cadre (la caméra bouge, aucun toast
   * de butée) ; un cadrage sur une boîte minuscule (posé sur camera.fitTo — la clé F ne sait pas
   * fabriquer une encre de 1e-12 en headless) atteint le plafond SANS annonce ; UN cran de molette
   * contre ce même mur l'annonce. */
  R3: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j, harnais } = ctx
      await tracer(ctx, { y: 400 })
      const p0 = await page.evaluate(() => ({ tz: window.__encre.camera.tzoom, x: window.__encre.camera.tx }))
      await page.evaluate(() => document.activeElement?.blur?.())
      await page.keyboard.press('f')
      await harnais.frame(page, 6)
      const p1 = await page.evaluate(() => ({ tz: window.__encre.camera.tzoom, butee: window.__encre.camera.buteeZoom, plafond: window.__encre.camera.plafondZoom }))
      const t1 = await toastVu(page)
      j.cas('F cadre le dessin (le raccourci vit)', 'tzoom change, pas de toast de butée', `tzoom ${p0.tz} → ${p1.tz.toFixed(3)} · toast « ${t1.texte} »`, p1.tz !== p0.tz && !/maximal|Limite/.test(t1.visible ? t1.texte : ''))
      // Le mur, par le MÊME fitTo que la clé F, sur une boîte de 1e-12 unité
      const m = await page.evaluate(() => {
        const c = window.__encre.camera
        c.fitTo(100, 100, 100 + 1e-12, 100 + 1e-12, 40)
        return { tz: c.tzoom, plafond: c.plafondZoom, butee: c.buteeZoom }
      })
      await harnais.frame(page, 10)
      const t2 = await toastVu(page)
      j.cas('fitTo APPLIQUE le plafond', 'tzoom = plafond', `tzoom ${m.tz.toExponential(2)} · plafond ${m.plafond.toExponential(2)}`, m.tz === m.plafond)
      j.cas('…mais ne lève PAS l’annonce (limite annoncée)', 'buteeZoom faux, aucun toast « Zoom maximal »', `butée ${m.butee} · toast visible ${t2.visible} « ${t2.texte} »`, m.butee === false && !(t2.visible && /maximal/.test(t2.texte)))
      // La molette, elle, l'annonce : un cran contre le mur
      await molette(ctx, 640, 400, -200, 1)
      const t3 = await toastVu(page)
      const b3 = await page.evaluate(() => window.__encre.camera.buteeZoom)
      j.cas('contre-poids · la MOLETTE au même mur l’annonce', 'toast « Zoom maximal atteint »', `butée ${b3} · toast ${t3.visible} « ${t3.texte} »`, b3 === true && t3.visible && /maximal/.test(t3.texte))
      j.cas('contre-preuve · fitTo aurait annoncé', 'doit tomber', `toast après fitTo : « ${t2.texte} »`, t2.visible && /maximal/.test(t2.texte), { contrePreuve: true })
      return { verdict: 'OK', preuve: `limite telle qu'annoncée : fitTo écrête à ${m.plafond.toExponential(0)} sans toast (buteeZoom ${m.butee}) ; un cran de molette au même mur → « ${t3.texte.slice(0, 60)} »` }
    },
  },

  /** R4 — le spectre du surligneur : gomme pixel sur encre translucide, puis aperçu de découpe
   * → le trou n'est pas restitué pendant l'aperçu (limite annoncée), il revient à l'Échap.
   * Verdict VISUEL (captures trou / apercu / retour), prémisses d'état assertées. */
  R4: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j, harnais } = ctx
      const t = await tracer(ctx, { outil: 'surligneur', taille: 40, opacite: 0.5, x0: 300, x1: 800, y: 400, n: 40, pression: 0.5 })
      const alpha = await page.evaluate((id) => window.__encre.strokes[id].alpha, t.id)
      j.cas('prémisse · encre TRANSLUCIDE', 'alpha < 1', `alpha ${alpha}`, alpha < 1)
      const mode = await gomme(ctx, 'pixel')
      await gommer(ctx, 450, 330, 450, 470, 24)
      const d1 = await doc(page)
      j.cas('prémisse · gomme pixel posée (trait erase)', 'mode pixel, 1 erase', `mode ${mode} · gommes ${JSON.stringify(d1.gommes)}`, mode === 'pixel' && d1.gommes.length === 1)
      const capTrou = await ctx.capture('trou')
      await outilSelectionLasso(ctx)
      await lasso(ctx, [[640, 300], [640, 500], [700, 500], [700, 300]], 10)
      const d2 = await doc(page)
      const filtre = await page.evaluate((id) => {
        const s = window.__encre.strokes[id]
        return { enAttente: window.__encre.state().decoupesEnAttente, alpha: s.alpha }
      }, t.id)
      j.cas('prémisse · aperçu de découpe ARMÉ sur le translucide', '1 découpe en attente', `enAttente ${filtre.enAttente} · alpha ${filtre.alpha}`, filtre.enAttente === 1)
      const capApercu = await ctx.capture('apercu')
      await page.keyboard.press('Escape')
      await harnais.frame(page, 6)
      const d3 = await doc(page)
      const capRetour = await ctx.capture('retour')
      j.cas('Échap rend le document intact (rien matérialisé)', 'traits inchangés, 0 en attente', `traits ${d1.traits} → ${d3.traits} · enAttente ${d3.enAttente}`, d3.traits === d1.traits && d3.enAttente === 0)
      j.cas('contre-preuve · l’aperçu ne s’est pas armé', 'doit tomber', `enAttente ${d2.enAttente}`, d2.enAttente === 0, { contrePreuve: true })
      return { verdict: 'OK', preuve: 'état : erase posé, aperçu armé (1 en attente), Échap intact — le spectre se JUGE sur les captures trou/apercu/retour', note: `${capTrou} ${capApercu} ${capRetour}` }
    },
  },

  /** R5 — « la gomme MASQUE au lieu d'effacer ». Depuis T7 c'est vrai seulement du TRANSLUCIDE :
   * sur l'opaque la gomme pixel découpe (aucune bande, le morceau déplacé part propre). Prouve :
   * opaque → 0 erase, matérialisée ; translucide → bande erase qui SUIT la sélection (dentelé). */
  R5: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j } = ctx
      const pos = (id) => page.evaluate((i) => { const s = window.__encre.strokes[i]; return [s.originX, s.originY, s.points[0], s.points[1]] }, id)
      // OPAQUE : la gomme découpe, pas de bande
      await tracer(ctx, { outil: 'pinceau', taille: 30, opacite: 1, x0: 300, x1: 800, y: 250, n: 40, pression: 0.7 })
      await gomme(ctx, 'pixel')
      await gommer(ctx, 550, 190, 550, 310, 20)
      const bo = await page.evaluate(() => window.__encre.gomme())
      const d1 = await doc(page)
      j.cas('OPAQUE · la gomme pixel DÉCOUPE (T7) — plus de bande à masquer', 'matérialisée, ≥ 1 coupe, 0 erase', `matérialisée ${bo.materialisee} · coupes ${bo.coupes} · erase ${d1.gommes.length}`, bo.materialisee === true && bo.coupes >= 1 && d1.gommes.length === 0)
      // TRANSLUCIDE : la bande subsiste et suit la sélection
      await tracer(ctx, { outil: 'surligneur', taille: 40, opacite: 0.5, x0: 300, x1: 800, y: 400, n: 40, pression: 0.5 })
      await gomme(ctx, 'pixel')
      await gommer(ctx, 550, 340, 550, 460, 20)
      const bt = await page.evaluate(() => window.__encre.gomme())
      const d2 = await doc(page)
      j.cas('TRANSLUCIDE · une bande erase est posée (refus « translucide »)', '1 erase', `refus ${bt.refus} · erase ${JSON.stringify(d2.gommes)}`, bt.refus === 'translucide' && d2.gommes.length === 1)
      const gid = d2.gommes[0]
      const g0 = await pos(gid)
      await outilSelectionLasso(ctx)
      await lasso(ctx, [[450, 340], [450, 460], [650, 460], [650, 340]], 10)
      const d3 = await doc(page)
      await glisser(ctx, [550, 400], [0, 140])
      await page.keyboard.press('Escape')
      await ctx.harnais.frame(page, 4)
      const g1 = await pos(gid)
      const cap = await ctx.capture('deplace')
      const bouge = g0.join() !== g1.join()
      j.cas('prémisse · le lasso à cheval prend la bande et arme une découpe', 'sélection ≥ 1, ≥ 1 en attente', `sélection ${d3.selection} · enAttente ${d3.enAttente}`, d3.selection >= 1 && d3.enAttente >= 1)
      j.cas('TRANSLUCIDE · la bande SUIT la sélection (objet du document, morceau dentelé) — limite annoncée', 'origine/points de la bande déplacés', `${JSON.stringify(g0.map((v) => +v.toFixed(1)))} → ${JSON.stringify(g1.map((v) => +v.toFixed(1)))}`, bouge)
      j.cas('contre-preuve · la bande est restée sur place', 'doit tomber', `bougé ${bouge}`, !bouge, { contrePreuve: true })
      const ok = bo.materialisee === true && d1.gommes.length === 0 && bt.refus === 'translucide' && bouge
      return { verdict: ok ? 'OK' : 'KO', preuve: `réserve à RÉDUIRE : opaque = la gomme découpe (T7, 0 bande) ; translucide = bande erase ${gid} qui suit le glissement (limite annoncée, morceau dentelé) — capture deplace`, note: cap }
    },
  },

  /** R6 — un booléen armé est PERDU si l'on pane à deux doigts au milieu du lasso (nuance c044a14).
   * Tactile CDP : doigt 1 trace le lasso, doigt 2 se pose, les deux glissent. Prouve : armé avant,
   * désarmé après, caméra déplacée. Le ressenti du geste reste à Reda (onglet Tablette / C.8). */
  R6: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j, harnais } = ctx
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      await tracer(ctx, { y: 400 })
      await outilSelectionLasso(ctx)
      await ctx.pilote.deplierBarreSelection(page) // U11
      await page.click('#btn-sel-bool-add')
      await harnais.frame(page, 3)
      const b0 = await page.evaluate(() => window.__encre.bool())
      const t0 = await toastVu(page)
      j.cas('prémisse · « Ajouter » ARMÉ', 'arme = add', `arme ${b0.arme} · toast « ${t0.texte.slice(0, 50)} »`, b0.arme === 'add')
      const cam0 = await page.evaluate(() => [window.__encre.camera.tx, window.__encre.camera.ty])
      const d = mains(cdp)
      // demi-lasso au doigt (14 points), puis le second doigt, puis le pan à deux doigts
      const demi = harnais.segment(420, 330, 700, 330, 14)
      await d.poser(1, demi[0][0], demi[0][1])
      for (let i = 1; i < demi.length; i++) await d.bouger(1, demi[i][0], demi[i][1])
      const b1 = await page.evaluate(() => ({ ...window.__encre.bool(), chemin: window.__encre.state().cheminOuvert }))
      await d.poser(2, 700, 520)
      for (let i = 1; i <= 16; i++) {
        await d.bouger(1, 700 + i * 6, 330 + i * 5)
        await d.bouger(2, 700 + i * 6, 520 + i * 5)
      }
      await harnais.frame(page, 4)
      await d.lever(2)
      await d.lever(1)
      await harnais.frame(page, 6)
      const b2 = await page.evaluate(() => window.__encre.bool())
      const cam1 = await page.evaluate(() => [window.__encre.camera.tx, window.__encre.camera.ty])
      const bougee = Math.hypot(cam1[0] - cam0[0], cam1[1] - cam0[1])
      j.cas('prémisse · le pan à deux doigts a eu lieu', 'caméra déplacée', `|Δ| ${bougee.toFixed(1)} unités`, bougee > 10)
      j.cas('le booléen est PERDU au pan (limite annoncée)', 'arme = null après le pan', `pendant ${b1.arme} → après ${b2.arme} · sélection ${b2.selection}`, b2.arme === null)
      j.cas('contre-preuve · le booléen survit au pan', 'doit tomber', `arme ${b2.arme}`, b2.arme !== null, { contrePreuve: true })
      return { verdict: 'OK', preuve: `limite telle qu'annoncée : « Ajouter » armé (arme=add), lasso au doigt interrompu par un pan à 2 doigts (|Δcam| ${bougee.toFixed(0)}) → arme=${b2.arme}` }
    },
  },

  /** R7 — Ajouter/Retirer/Intersecter sur un morceau coupé EN BIAIS reprend le PARENT ENTIER.
   * Prouve : lasso oblique → découpe transverse en attente ; « Ajouter » armé + second lasso →
   * 0 en attente, aucun morceau écrit (traits inchangés), parent sélectionné entier. */
  R7: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j, harnais } = ctx
      const t = await tracer(ctx, TRAIT)
      const t2 = await tracer(ctx, { outil: 'pinceau', taille: 12, x0: 900, x1: 1000, y: 560, n: 12 })
      await outilSelectionLasso(ctx)
      await lasso(ctx, POLY_BIAIS, 10)
      const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
      const d1 = await doc(page)
      j.cas('prémisse · le lasso oblique arme une découpe TRANSVERSE', 'attente 1, transverse true', `attente ${att.length} · transverse ${att[0]?.transverse}`, att.length === 1 && att[0].transverse === true)
      // ⏎ referme le chemin du lasso : ouvert, le mémo ne serait pas repris au posé suivant (cf. banc-t3 cas 6)
      await page.keyboard.press('Enter')
      await harnais.frame(page, 2)
      await ctx.pilote.deplierBarreSelection(page) // U11
      await page.click('#btn-sel-bool-add')
      await harnais.frame(page, 3)
      const b0 = await page.evaluate(() => window.__encre.bool())
      j.cas('prémisse · « Ajouter » armé avec un mémo partiel', 'arme add, memo.partiels 1', `arme ${b0.arme} · memo ${JSON.stringify(b0.memo)}`, b0.arme === 'add')
      await lasso(ctx, [[860, 520], [1040, 520], [1040, 600], [860, 600]], 10)
      const t1 = await toastVu(page)
      const d2 = await doc(page)
      const sel = await page.evaluate((id) => ({ ...window.__encre.bool(), parentVivant: !window.__encre.strokes[id].deleted }), t.id)
      const cap = await ctx.capture('compose')
      j.cas('le booléen reprend le PARENT ENTIER (limite annoncée) : rien n’est matérialisé', '0 en attente, traits inchangés, parent vivant', `enAttente ${d2.enAttente} · traits ${d1.traits} → ${d2.traits} · parent vivant ${sel.parentVivant}`, d2.enAttente === 0 && d2.traits === d1.traits && sel.parentVivant)
      j.cas('la sélection composée contient le parent + le second trait', 'sélection = 2', `sélection ${sel.selection} · toast « ${t1.texte.slice(0, 70)} »`, sel.selection === 2)
      j.cas('contre-preuve · un morceau a été écrit dans le document', 'doit tomber', `traits ${d2.traits} vs ${d1.traits}`, d2.traits > d1.traits, { contrePreuve: true })
      return { verdict: 'OK', preuve: `limite telle qu'annoncée : découpe transverse en attente → « Ajouter » → parent ${t.id} repris ENTIER (traits ${d1.traits}=${d2.traits}, 0 en attente, sélection ${sel.selection})`, note: cap }
    },
  },

  /** R8 — débord du morceau pris au lasso oblique : annoncé 4,50 % (cible 1 %). Mesure au pixel
   * (export ×1, décalage d'index) ; OK = ≤ 4,50 % + tolérance de rasterisation (≤ 6 %), rouge assumé
   * par rapport à la cible. Ne prouve rien sur d'autres pentes. */
  R8: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { j } = ctx
      const r = await passeBiais(ctx, POLY_BIAIS)
      const cap = await ctx.capture('morceau')
      const ok = r.transverse === true && r.apres.debordPct !== null && r.apres.debordPct <= 6
      j.cas('débord du morceau oblique — annoncé 4,50 %, cible 1 %', '≤ 6 % (annoncé + tolérance), et pas la cible', `EN TROP ${r.apres.enTrop}/${r.apres.prise} px = ${r.apres.debordPct} % · manque ${r.apres.manquePct} %`, ok)
      j.cas('contre-preuve · la cible de 1 % est atteinte', 'doit tomber (rouge assumé)', `${r.apres.debordPct} %`, r.apres.debordPct !== null && r.apres.debordPct < 1, { contrePreuve: true })
      return { verdict: ok ? 'OK' : 'KO', preuve: `rouge assumé, ni pire : débord ${r.apres.debordPct} % (annoncé 4,50 %, cible 1 %), manque ${r.apres.manquePct} %, ${r.apres.prise} px enfermés`, note: cap }
    },
  },

  /** R9 — encoches en dents de scie sur un lasso rond et tremblé : « réduit, pas annulé ».
   * Verdict VISUEL : capture zoomée sur la coupure après déplacement. Prémisses : le lasso tremblé
   * découpe et le morceau part sans perdre d'encre (manque mesuré). */
  R9: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j, harnais } = ctx
      const t = await tracer(ctx, TRAIT)
      const s = await page.evaluate((id) => window.__encre.strokes[id].color, t.id)
      // lasso rond, tremblé (±3 px pseudo-aléatoires déterministes), 36 sommets
      const cx = 550, cy = 400, R = 70
      const som = []
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2
        const jit = 3 * Math.sin(k * 7.3) + 2 * Math.cos(k * 3.1)
        som.push([cx + (R + jit) * Math.cos(a), cy + (R + jit) * Math.sin(a)])
      }
      const avant = await releverAvant(page, som, s, [380, 370, 700, 430])
      await outilSelectionLasso(ctx)
      await lasso(ctx, som, 1)
      const d1 = await doc(page)
      await glisser(ctx, [cx, cy], [0, 200])
      await page.keyboard.press('Escape')
      await harnais.frame(page, 3)
      const apres = await mesurerArrivee(page, [0, 200])
      const d2 = await doc(page)
      j.cas('prémisse · le lasso tremblé arme puis matérialise une découpe', '1 en attente, puis traits en hausse', `enAttente ${d1.enAttente} · traits ${d1.traits} → ${d2.traits}`, d1.enAttente === 1 && d2.traits > d1.traits)
      j.cas('le morceau ne perd pas d’encre', 'manque < 4 %', `manque ${apres.manquePct} % · débord ${apres.debordPct} % · pris ${avant.prise}`, apres.manquePct !== null && apres.manquePct < 4)
      const capLoin = await ctx.capture('loin')
      // zoom molette sur la coupure gauche du morceau déplacé (x≈480, y≈600)
      await molette(ctx, 482, 600, -200, 7)
      const z = await page.evaluate(() => window.__encre.camera.tzoom)
      const capPres = await ctx.capture('coupure-zoom')
      j.cas('prémisse · zoomé sur la coupure', 'zoom > 4', `tzoom ${z.toFixed(1)}`, z > 4)
      j.cas('contre-preuve · rien n’a été découpé', 'doit tomber', `traits ${d2.traits} vs ${d1.traits}`, d2.traits === d1.traits, { contrePreuve: true })
      return { verdict: 'OK', preuve: `découpe tremblée OK (manque ${apres.manquePct} %, débord ${apres.debordPct} %) — les dents se JUGENT sur la capture coupure-zoom (×${z.toFixed(0)})`, note: `${capLoin} ${capPres}` }
    },
  },

  /** R10 — geste « bout rond » (morceau plus court que la laisse) : débord annoncé 16,1 % mais
   * MANQUE 1,05 % (aucune encre détruite). OK = manque < 4 % ET débord ≤ 16,1 % + tolérance (≤ 20 %). */
  R10: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { j } = ctx
      const X_BOUT = 774
      const dx = 100 / PENTE_BIAIS
      const POLY_BOUT = [[X_BOUT - dx, 300], [X_BOUT + dx, 500], [X_BOUT + dx + 70, 500], [X_BOUT - dx + 70, 300]]
      const r = await passeBiais(ctx, POLY_BOUT, { saisie: [795, 400], fenetre: [700, 370, 860, 430], prisMin: 1000 })
      const cap = await ctx.capture('bout')
      const okManque = r.apres.manquePct !== null && r.apres.manquePct < 4
      const okDebord = r.apres.debordPct !== null && r.apres.debordPct <= 20
      j.cas('le MANQUE reste faible : aucune encre détruite', 'manque < 4 % (annoncé 1,05 %)', `manque ${r.apres.manque} px = ${r.apres.manquePct} %`, okManque)
      j.cas('prémisse · le geste du bout est bien TRANSVERSE (le plancher de fenêtre est le sujet)', 'transverse true', String(r.transverse), r.transverse === true)
      j.cas('le débord du bout rond — annoncé 16,1 % (arbitrage parqué)', '≤ 20 % (annoncé + tolérance)', `débord ${r.apres.enTrop} px = ${r.apres.debordPct} % · transverse ${r.transverse}`, okDebord)
      j.cas('contre-preuve · le bout rond tient la cible de 1 %', 'doit tomber', `${r.apres.debordPct} %`, r.apres.debordPct !== null && r.apres.debordPct < 1, { contrePreuve: true })
      return { verdict: okManque && okDebord ? 'OK' : 'KO', preuve: `arbitrage parqué, ni pire : débord ${r.apres.debordPct} % (annoncé 16,1 %), manque ${r.apres.manquePct} % (annoncé 1,05 %) sur ${r.apres.prise} px`, note: cap }
    },
  },

  /** R11 — rotation d'un morceau coupé en biais : écart d'aire au témoin longitudinal ≤ 2 points
   * (ROT_MAX), annoncé 1,34. Deux passes (oblique, puis témoin perpendiculaire), quart de tour
   * par le champ d'angle réel. */
  R11: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { j } = ctx
      const suite = async (page) => {
        const avant = await aireEncre(page, FEN_ROTATION)
        await tourner90(page, ctx.pilote)
        const apres = await aireEncre(page, FEN_ROTATION)
        return { avant, apres }
      }
      const rot = await passeBiais(ctx, POLY_BIAIS, { suite })
      const cap = await ctx.capture('tourne')
      const tem = await passeBiais(ctx, POLY_DROIT, { suite })
      const pct = (e) => (e.avant > 0 ? (100 * (e.apres - e.avant)) / e.avant : null)
      const rotPct = pct(rot.extra), temPct = pct(tem.extra)
      const ecart = rotPct === null || temPct === null ? null : Math.abs(rotPct - temPct)
      j.cas('prémisse · témoin longitudinal, oblique transverse', 'true / false', `oblique ${rot.transverse} · témoin ${tem.transverse}`, rot.transverse === true && tem.transverse === false)
      j.cas('un quart de tour ne change pas l’encre du morceau (écart au témoin ≤ 2 pt, annoncé 1,34)', '≤ 2', `oblique ${rot.extra.avant} → ${rot.extra.apres} px (${rotPct?.toFixed(2)} %) · témoin ${tem.extra.avant} → ${tem.extra.apres} (${temPct?.toFixed(2)} %) · écart ${ecart?.toFixed(2)} pt`, ecart !== null && ecart <= 2)
      j.cas('contre-preuve · écart nul au centième', 'doit tomber', `${ecart?.toFixed(2)}`, ecart !== null && ecart < 0.01, { contrePreuve: true })
      return { verdict: ecart !== null && ecart <= 2 ? 'OK' : 'KO', preuve: `redevenu vert confirmé : écart ${ecart?.toFixed(2)} pt au témoin (borne 2, annoncé 1,34) — oblique ${rotPct?.toFixed(2)} %, témoin ${temPct?.toFixed(2)} %`, note: cap }
    },
  },

  /** R12 — fenêtre étroite du garde à zoom 1 (annoncé : fente 12 px refusée, 14 px passe). On balaie
   * des fentes de 6 à 14 px dans les DEUX orientations (oblique = chemin transverse, perpendiculaire
   * = chemin longitudinal, garde d'anneau arc > rayon) et on imprime la frontière mesurée. OK = 14 px
   * passe partout (« ni pire ») ; une frontière plus basse qu'annoncée est notée, pas comptée. */
  R12: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j, harnais } = ctx
      const fente = async (largeur, oblique) => {
        await ctx.pilote.recharger(page, { query: ctx.query })
        await tracer(ctx, TRAIT)
        await outilSelectionLasso(ctx)
        const poly = oblique ? bande(PENTE_BIAIS, X_BANDE, largeur) : [[X_BANDE, 300], [X_BANDE, 500], [X_BANDE + largeur, 500], [X_BANDE + largeur, 300]]
        await lasso(ctx, poly, 10)
        const r = await page.evaluate(() => ({
          enAttente: window.__encre.state().decoupesEnAttente,
          attente: window.__encre.decoupeEnAttente().map((d) => ({ transverse: d.transverse, troncons: d.troncons, largeurs: d.largeurs?.filter((l) => l.inside).map((l) => l.largeur) ?? null, pris: d.pris })),
          garde: window.__encre.decoupeGarde().filter((g) => g.refuse).length,
          gardeT: window.__encre.decoupeGardeTransverse().filter((g) => !g.visible).length,
          selection: window.__encre.state().selection,
        }))
        const t = await toastVu(page)
        await page.keyboard.press('Escape')
        await harnais.frame(page, 3)
        return { largeur, oblique, ...r, toast: t.visible ? t.texte : '' }
      }
      const res = []
      for (const oblique of [true, false]) for (const w of [6, 10, 12, 14]) res.push(await fente(w, oblique))
      const ligne = (r) => `${r.oblique ? 'obl' : 'perp'} ${r.largeur} px → ${r.enAttente ? 'PASSE' : 'REFUS'} (${JSON.stringify(r.attente[0] ?? null)}${r.garde ? ` · ${r.garde} refus anneau` : ''}${r.gardeT ? ` · ${r.gardeT} ruban invisible` : ''}${r.toast ? ` · « ${r.toast.slice(0, 40)} »` : ''})`
      for (const r of res) j.note(ligne(r))
      const o14 = res.find((r) => r.oblique && r.largeur === 14), p14 = res.find((r) => !r.oblique && r.largeur === 14)
      const o12 = res.find((r) => r.oblique && r.largeur === 12), p12 = res.find((r) => !r.oblique && r.largeur === 12)
      const front = (obl) => { const rr = res.filter((r) => r.oblique === obl); const first = rr.find((r) => r.enAttente === 1); const lastRefus = [...rr].reverse().find((r) => r.enAttente === 0); return `${lastRefus ? lastRefus.largeur + ' px refusé' : 'rien refusé dès 6 px'} / ${first ? first.largeur + ' px passe' : 'rien ne passe'}` }
      j.cas('14 px passe dans les deux orientations (annoncé : passe, marge 1,48)', 'enAttente 1 / 1', `oblique ${o14.enAttente} · perpendiculaire ${p14.enAttente}`, o14.enAttente === 1 && p14.enAttente === 1)
      j.cas('la frontière 12 px annoncée (refus) — mesurée', 'information : refus ou passe', `oblique 12 px → ${o12.enAttente ? 'passe' : 'refus'} · perpendiculaire 12 px → ${p12.enAttente ? 'passe' : 'refus'} · frontières : oblique ${front(true)} ; perpendiculaire ${front(false)}`, true)
      j.cas('contre-preuve · une bande de 14 px est refusée', 'doit tomber', `${o14.enAttente}/${p14.enAttente}`, o14.enAttente === 0 || p14.enAttente === 0, { contrePreuve: true })
      const ok = o14.enAttente === 1 && p14.enAttente === 1
      return { verdict: ok ? 'OK' : 'KO', preuve: `ni pire qu'annoncé : 14 px passe (obl/perp) ; frontière mesurée à zoom 1 — oblique ${front(true)}, perpendiculaire ${front(false)} (annoncé 12 refusé / 14 passe)` }
    },
  },

  /** M1 — fps réels. ⚠️ Le headless plafonne rAF à 30 Hz par construction (mesuré : 33,3 ms médian
   * quelle que soit la scène, HUD « fps 30 ») : la cadence ne dit rien de la machine de Reda. La
   * grandeur que le script peut borner est le COÛT DU TICK (HUD « tick », perf()), budget 8,33 ms,
   * marge ×2 sous charge parallèle. Le 60/120 réel est à lire sur son HUD. */
  M1: {
    mode: 'CHROME-RÉEL', seed: 8000, w: W, h: H,
    // `ENCRE_HEADED=1` : vraie fenêtre, GPU, rAF à la cadence de l'écran — les
    // cadences deviennent des MESURES et s'assertent (fps ≥ 60 ⇒ médiane ≤ 17,5 ms).
    raison: 'headless = rasterisation logicielle ET rAF plafonné à 30 Hz (33,3 ms mesurés au repos comme dézoomé) ; ici en plus sous 9 agents — seul le coût du tick est mesurable, pas les fps',
    consigne: 'Ouvre ?seed=1, touche d (HUD), dessine 10 traits rapides : note « fps » et « tick ». Puis ?seed=8000, dézoome à la molette jusqu’à voir tout le semis, dessine encore : note les deux chiffres. Attendu : fps ≥ 60 stable, tick < 8 ms.',
    async jouer(ctx) {
      const { page, j, harnais } = ctx
      await page.keyboard.press('d')
      await harnais.frame(page, 4)
      const n = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      j.cas('prémisse · semis 8000 chargé, HUD ouvert', '8000 traits', `${n} traits`, n === 8000)
      const hudTick = async () => {
        const txt = await page.evaluate(() => document.getElementById('debug')?.textContent ?? '')
        const m = /tick\s+([\d.]+) ms/.exec(txt)
        const f = /fps\s+(\d+)/.exec(txt)
        return { tick: m ? +m[1] : NaN, fps: f ? +f[1] : NaN }
      }
      const repos = await framesMs(page, 60)
      const h0 = await hudTick()
      await molette(ctx, 640, 400, 200, 12)
      await page.evaluate(() => window.__encre.perf())
      const loin = await framesMs(page, 60)
      const pLoin = await page.evaluate(() => window.__encre.perf())
      await tracer(ctx, { outil: 'pinceau', taille: 10, x0: 400, x1: 900, y: 400, n: 30 })
      const h1 = await hudTick()
      const cap = await ctx.capture('hud-loin')
      const mR = mediane(repos), mL = mediane(loin)
      const REEL = process.env.ENCRE_HEADED === '1'
      const regime = REEL ? 'fenêtre réelle (GPU de la machine)' : 'headless charge ×9'
      if (REEL) {
        j.cas('fenêtre réelle · cadence rAF au repos sur 8000 (fps ≥ 55 ⇒ médiane ≤ 18 ms)', '≤ 18 ms', `${mR.toFixed(1)} ms`, mR <= 18)
        j.cas('fenêtre réelle · cadence rAF DÉZOOMÉE sur 8000 (fps ≥ 55 ⇒ médiane ≤ 18 ms)', '≤ 18 ms', `${mL.toFixed(1)} ms · pire ${Math.max(...loin).toFixed(1)} ms`, mL <= 18)
      }
      const coutLoin = (pLoin.refresh + pLoin.chunks + pLoin.mount + pLoin.tiles + pLoin.compose + pLoin.autres) / loin.length
      j.note(`cadence rAF headless : ${mR.toFixed(1)} ms repos · ${mL.toFixed(1)} ms dézoomé (plafond 30 Hz du headless, pas une mesure de la machine) · HUD fps ${h0.fps} → ${h1.fps}`)
      j.cas('coût du tick dézoomé sur 8000 traits (perf() par frame, budget 8,33 ms, marge ×2)', '≤ 16,7 ms', `${coutLoin.toFixed(2)} ms/frame · détail ${JSON.stringify(pLoin)}`, coutLoin <= 16.7)
      j.cas('tick du HUD après un trait en vue dézoomée (marge ×2)', '≤ 16,7 ms', `tick ${h1.tick} ms · fps ${h1.fps}`, h1.tick <= 16.7)
      j.cas('contre-preuve · le HUD est vide', 'doit tomber', `tick ${h1.tick}`, Number.isNaN(h1.tick), { contrePreuve: true })
      const ok = coutLoin <= 16.7 && h1.tick <= 16.7 && (!REEL || (mR <= 18 && mL <= 18))
      return { verdict: ok ? 'OK' : 'KO', preuve: `${regime} : rAF ${mR.toFixed(1)} ms repos / ${mL.toFixed(1)} ms dézoomé, HUD fps ${h0.fps}→${h1.fps}, tick ${h1.tick} ms, coût ticker ${coutLoin.toFixed(2)} ms/frame dézoomé sur 8000 (budget 8,33, marge ×2) ; rAF plafonné 30 Hz par le headless (${mL.toFixed(1)} ms) — les fps réels sont à Reda`, note: cap }
    },
  },

  /** M2 — fluidité du rejeu vidéo en vue dense (?seed=8000) : le script lance le rejeu par le même
   * chemin que le bouton et lit son bilan (images, écart max, palier borné 12 ms — marge ×2). */
  M2: {
    mode: 'CHROME-RÉEL', seed: 8000, w: W, h: H,
    raison: 'le rendu de scène entre deux images (786 ms chez moi sur 798) dépend du GPU ; headless = rendu logiciel, et ici sous 9 agents',
    consigne: 'Sur ?seed=8000 dézoomé : Actions → Partager → Rejeu, durée 5 s, lancer. Regarde le bandeau : le fil respire-t-il (images régulières) ou saccade-t-il ? Note images et durée dans le toast final.',
    async jouer(ctx) {
      const { page, j } = ctx
      await molette(ctx, 640, 400, 200, 8)
      const n = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      j.cas('prémisse · 8000 traits', '8000', String(n), n === 8000)
      const lance = await page.evaluate(() => window.__encre.rejouer(3, false))
      j.cas('prémisse · le rejeu démarre', 'non null', JSON.stringify(lance)?.slice(0, 80), lance !== null && lance !== false)
      let prog = null
      for (let i = 0; i < 200; i++) {
        await page.waitForTimeout(300)
        prog = await page.evaluate(() => window.__encre.rejeuProgres())
        if (prog === null || prog.actif === false) break
      }
      await page.waitForTimeout(800)
      const b = await page.evaluate(() => window.__encre.rejeuBilan())
      const cap = await ctx.capture('rejeu')
      j.cas('le rejeu s’est terminé avec un bilan', 'ok, sans refus', JSON.stringify(b)?.slice(0, 160), b !== null && b.ok === true && b.refus === null)
      const palier = b?.palierMaxMs ?? Infinity
      j.cas('le palier de reconstruction reste borné (12 ms, marge ×2 : 24)', '≤ 24 ms', `palier ${palier} ms · frame ${b?.frameMaxMs} · écart max ${b?.ecartMaxMs} ms · ${b?.images} images / ${b?.ms} ms`, palier <= 24)
      j.cas('contre-preuve · zéro image poussée', 'doit tomber', String(b?.images), (b?.images ?? 0) === 0, { contrePreuve: true })
      const REEL = process.env.ENCRE_HEADED === '1'
      if (REEL) j.cas('fenêtre réelle · le fil respire : écart max entre deux images ≤ 200 ms', '≤ 200 ms', `${b?.ecartMaxMs} ms · ${b?.images} images / ${b?.ms} ms`, (b?.ecartMaxMs ?? Infinity) <= 200)
      const ok = b !== null && b.ok && b.refus === null && palier <= 24 && (!REEL || b.ecartMaxMs <= 200)
      return { verdict: ok ? 'OK' : 'KO', preuve: `${REEL ? 'fenêtre réelle (GPU)' : 'headless charge ×9'} : ${b?.images} images / ${b?.ms} ms, écart max ${b?.ecartMaxMs} ms (rendu), palier ${b?.palierMaxMs} ms (borne 12, marge ×2), frame ${b?.frameMaxMs} ms — le GPU de Reda tranche`, note: cap }
    },
  },

  /** M3 — coût du compositeur (flou d'arrière-plan, douze surfaces) : coût du TICKER (perf() par
   * frame) pendant un tracé, panneau Calques ouvert vs fermé. Le compositeur du navigateur n'est pas
   * visible d'ici (headless, rAF plafonné 30 Hz, charge ×9) : le script borne le ticker, le ressenti
   * du trait sous la pointe est à Reda. */
  M3: {
    mode: 'CHROME-RÉEL', seed: 1, w: W, h: H,
    raison: 'le flou d’arrière-plan est payé par le compositeur du navigateur, invisible au ticker et au headless (rendu logiciel, rAF 30 Hz, charge ×9)',
    consigne: 'Ouvre le panneau Calques (L) et la bibliothèque de brosses, dessine 10 traits rapides ; ferme tout, redessine. Le trait suit-il la pointe pareil dans les deux cas ? Toute traîne panneau ouvert = à signaler.',
    async jouer(ctx) {
      const { page, j, harnais } = ctx
      // Depuis N32, un panneau ancré se REFERME au premier geste sur le canvas : la
      // seule surface floutée qui survit à un trait est le compagnon Couleur DÉTACHÉ
      // (⇱, flottant). C'est lui qu'on ouvre pour mesurer le compositeur.
      const calquesOuvert = () => page.evaluate(() => document.getElementById('palette')?.classList.contains('ouvert') === true)
      await ctx.pilote.choisirOutil(page, 'pinceau')
      await ctx.pilote.reglerTaille(page, 10)
      await page.click('#btn-couleur')
      await page.waitForTimeout(200)
      // Le détachement passe par ⇱ sur les arbres d'avant le bloc 7 (Couleurs
      // T3), par la poignée depuis : la prémisse accepte l'un OU l'autre.
      const etatPal = await page.evaluate(() => ({ ouvert: document.getElementById('palette')?.classList.contains('ouvert'), popover: document.querySelector('.popover.ouvert')?.id, detacher: document.querySelectorAll('#selecteur-couleur .cc-detacher, #selecteur-couleur .cc-poignee').length, visible: (document.querySelector('#selecteur-couleur .cc-detacher, #selecteur-couleur .cc-poignee')?.getBoundingClientRect().width ?? 0) > 0 }))
      j.cas('prémisse · palette ouverte et détachement visible (⇱ ou poignée)', 'ouvert, 1 contrôle visible', JSON.stringify(etatPal), etatPal.ouvert === true && etatPal.visible)
      await ctx.pilote.detacherCouleurs(page)
      await page.waitForTimeout(200)
      j.cas('prémisse · compagnon Couleur détaché ouvert (surface floutée qui survit au geste)', 'ouvert', String(await calquesOuvert()), await calquesOuvert())
      const mesure = async (attenduOuvert) => {
        await page.evaluate(() => window.__encre.perf())
        const out = []
        let resteOuvert = true
        for (let k = 0; k < 3; k++) {
          const pts = harnais.segment(300, 300 + k * 60, 700, 300 + k * 60, 30, 0.8)
          const gene = await ctx.pilote.obstacle(page, pts)
          if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
          const p = framesMs(page, 30)
          await harnais.geste(ctx.cdp, pts, { type: 'pen' })
          out.push(...(await p))
          await harnais.frame(page, 2)
          if ((await calquesOuvert()) !== attenduOuvert) resteOuvert = false
        }
        const pf = await page.evaluate(() => window.__encre.perf())
        const cout = (pf.refresh + pf.chunks + pf.mount + pf.tiles + pf.compose + pf.autres) / out.length
        return { frames: out, cout, pf, resteOuvert }
      }
      const avec = await mesure(true)
      const cap = await ctx.capture('panneau-ouvert')
      j.cas('prémisse · le panneau est resté ouvert pendant les trois traits', 'ouvert à chaque trait', String(avec.resteOuvert), avec.resteOuvert)
      // fermeture : ré-ancrer (⇱) puis le bouton Couleur
      await page.evaluate(() => document.activeElement?.blur?.())
      // ré-ancrer (le ⇱ vit dans la fenêtre détachée), puis refermer par le bouton Couleur
      await page.evaluate(() => { const b = document.querySelector('.cc-detacher'); if (b) b.click() })
      await page.waitForTimeout(150)
      if (await calquesOuvert()) { await page.click('#btn-couleur'); await page.waitForTimeout(200) }
      const ferme = !(await calquesOuvert())
      j.cas('prémisse · panneau refermé', 'fermé', String(ferme), ferme)
      const sans = await mesure(false)
      const mA = mediane(avec.frames), mS = mediane(sans.frames)
      const REEL = process.env.ENCRE_HEADED === '1'
      if (REEL) {
        j.cas('fenêtre réelle · cadence rAF pendant le tracé, panneau OUVERT (médiane ≤ 18 ms)', '≤ 18 ms', `${mA.toFixed(1)} ms · pire ${Math.max(...avec.frames).toFixed(1)}`, mA <= 18)
        j.cas('fenêtre réelle · le compositeur ne se voit pas dans la cadence (|Δ ouvert−fermé| ≤ 4 ms)', '≤ 4 ms', `Δ ${(mA - mS).toFixed(1)} ms (fermé ${mS.toFixed(1)})`, Math.abs(mA - mS) <= 4)
      }
      j.note(`cadence rAF pendant le tracé : ${mA.toFixed(1)} ms ouvert / ${mS.toFixed(1)} ms fermé (plafond 30 Hz du headless)`)
      j.cas('coût ticker par frame pendant le tracé, panneau OUVERT (budget 8,33 ms, marge ×2)', '≤ 16,7 ms', `${avec.cout.toFixed(2)} ms · ${JSON.stringify(avec.pf)}`, avec.cout <= 16.7)
      j.cas('coût ticker par frame pendant le tracé, panneau FERMÉ (marge ×2)', '≤ 16,7 ms', `${sans.cout.toFixed(2)} ms · ${JSON.stringify(sans.pf)}`, sans.cout <= 16.7)
      j.cas('l’écart ouvert/fermé côté ticker reste petit (annoncé 0,1 ms ; marge ×2 : 4 ms)', '|Δ| ≤ 4 ms', `Δ ${(avec.cout - sans.cout).toFixed(2)} ms`, Math.abs(avec.cout - sans.cout) <= 4)
      j.cas('contre-preuve · aucune frame mesurée', 'doit tomber', String(avec.frames.length), avec.frames.length === 0, { contrePreuve: true })
      const ok = ferme && avec.resteOuvert && avec.cout <= 16.7 && sans.cout <= 16.7 && Math.abs(avec.cout - sans.cout) <= 4 && (!REEL || (mA <= 18 && Math.abs(mA - mS) <= 4))
      return { verdict: ok ? 'OK' : 'KO', preuve: `${REEL ? `fenêtre réelle (GPU) : rAF ${mA.toFixed(1)} ms ouvert / ${mS.toFixed(1)} ms fermé ; ticker` : 'ticker seul (headless, charge ×9)'} : ${avec.cout.toFixed(2)} ms/frame ouvert / ${sans.cout.toFixed(2)} ms fermé (Δ ${(avec.cout - sans.cout).toFixed(2)}, annoncé 0,1) — le compositeur n’est pas mesuré ici`, note: cap }
    },
  },
}
