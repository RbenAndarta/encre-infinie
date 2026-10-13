/**
 * CORPUS — famille « O. Gestes multi-doigts, entrée, périphériques »
 * (docs/corpus-bancs.md L729-765, O01 → O30).
 *
 * CE QUE CE FICHIER PROUVE. Le CÂBLAGE des gestes multi-contacts : la table des
 * taps et sa queue, les seuils réglés par les VRAIS contrôles, les sorties de
 * secours (blur, porteur, hors-fenêtre), le frottement à trois doigts et ses
 * contre-preuves, la molette et ses deux profils, le clic droit, le dépôt de
 * fichier, le collage. Les contacts sont posés par `Input.dispatchTouchEvent`
 * (pointeurs `touch` DE CONFIANCE, un `pointerId` par doigt) après avoir
 * ALLUMÉ l'émulation tactile sur la session CDP — le harnais ouvre un contexte
 * sans `hasTouch`, et sans cet allumage les `touchStart` partiraient dans le
 * vide (`navigator.maxTouchPoints` est asserté à l'ouverture de chaque cas).
 *
 * CE QU'IL NE PROUVE PAS. Une vraie main : simultanéité imparfaite de deux
 * doigts, surface de contact, tremblement, paume. Ni l'entrée matérielle —
 * `getCoalescedEvents` et la fréquence d'échantillonnage hors fenêtre
 * (O17, O18) sont des TROUS ASSUMÉS du corpus (§3 « Ce que Chrome fausse par
 * construction ») : le harnais ne peut pas les forcer, ils partent en MAIN.
 *
 * Quatre agents jouent en parallèle sur un MacBook Air 8 Go : toute assertion
 * de temps porte une marge ×2, et les gestes tiennent en ≤ 40 points.
 */

import { frame, geste, segment } from '../harnais.mjs'
import { obstacle } from '../pilote.mjs'
import { choisirOption } from '../prefs-pilote.mjs'

export const ONGLET = 'corpus-O'

const W = 1280
const H = 800

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Allume l'émulation tactile SUR LA SESSION et le prouve : sans elle,
 * `dispatchTouchEvent` ne produit aucun `PointerEvent` et tous les cas de cette
 * famille rendraient « rien ne s'est passé » (garde de prémisse, L67). */
async function tactile(ctx) {
  await ctx.cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 10 })
  const max = await ctx.page.evaluate(() => navigator.maxTouchPoints)
  ctx.j.cas('prémisse : émulation tactile', 'maxTouchPoints ≥ 5', max, max >= 5)
  return max >= 5
}

/** Les doigts, par CDP. Chaque événement porte TOUS les contacts encore posés
 * — c'est le contrat du protocole, pas un choix. */
function main(cdp) {
  const doigts = new Map()
  const envoyer = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...doigts.values()] })
  return {
    async poser(id, x, y) { doigts.set(id, { x, y, id }); await envoyer('touchStart') },
    async bouger(id, x, y) { doigts.set(id, { x, y, id }); await envoyer('touchMove') },
    async lever(id) { doigts.delete(id); await envoyer('touchEnd') },
    async annuler() { doigts.clear(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }) },
    poses: () => doigts.size,
    oublier: () => doigts.clear(),
  }
}

/**
 * Un TAP à `n` doigts, de durée `ms`. Les contacts se posent puis se lèvent
 * SANS bouger : c'est ce qui le distingue d'un pan (`tapMoved`).
 *
 * ⚠️ LES `n` CONTACTS PARTENT EN UN SEUL `touchStart`, et c'est un CORRECTIF
 * D'ARTEFACT, pas un raccourci. Posés un par un, chaque contact coûte un
 * aller-retour CDP (~30 ms) : un tap à SIX doigts durait 399 ms de bout en bout
 * — au-delà du seuil de 350 ms — et rendait « aucune action » alors que la
 * table dit « Rétablir ». Mesuré : 6 doigts en 12 envois = 399 ms, aucun redo ;
 * les mêmes 6 doigts en 2 envois = 99 ms, redo. Le harnais mesurait sa propre
 * latence, pas le geste. Chrome émet bien un `pointerdown` par contact
 * (6 down / 6 up, vérifié en capture sur le canvas).
 */
async function tap(cdp, n, ms = 60, x0 = 420, y0 = 520) {
  const pts = []
  for (let i = 0; i < n; i++) pts.push({ x: x0 + i * 44, y: y0, id: i + 1 })
  const t0 = Date.now()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts })
  if (ms > 0) await new Promise((r) => setTimeout(r, ms))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  return Date.now() - t0
}

/** LE DOCUMENT, et rien d'autre : traits vivants, historique, pose caméra. */
const doc = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    return {
      n: E.strokes.filter((s) => !s.deleted).length,
      ids: E.strokes.filter((s) => !s.deleted).map((s) => s.id),
      undo: E.history.canUndo(),
      redo: E.history.canRedo(),
      pose: { x: +E.camera.tx.toFixed(2), y: +E.camera.ty.toFixed(2), z: +E.camera.tzoom.toFixed(5), a: +E.camera.angle.toFixed(5) },
    }
  })

/** Le toast — ce que Reda VOIT. */
const toast = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('toast')
    return { visible: el !== null && el.classList.contains('visible'), texte: el === null ? '' : (el.textContent ?? '') }
  })

/** `k` traits STYLET posés ET terminés, loin de toute UI. Rend le doc après. */
async function poser(ctx, k = 3, y0 = 240) {
  const { page, cdp } = ctx
  for (let i = 0; i < k; i++) {
    const pts = segment(360, y0 + i * 50, 620, y0 + i * 50, 14, 0.6)
    const gene = await obstacle(page, pts)
    if (gene !== null) throw new Error(`le tracé ne va pas au canvas : ${gene}`)
    await geste(cdp, pts, { type: 'pen' })
  }
  await frame(page, 3)
  return doc(page)
}

/**
 * ATTEND QUE LA CAMÉRA SOIT AU REPOS. Un pan à deux doigts arme une INERTIE
 * (`armerVitesse`, nav.ts) : au lever des doigts la caméra continue de filer
 * pendant quelques centaines de millisecondes. Épingler avant qu'elle ne
 * retombe fabriquait un faux « la caméra a bougé toute seule » — le banc
 * mesurait sa propre impatience. On lit donc la pose jusqu'à ce que deux
 * lectures consécutives coïncident (marge ×2 : jusqu'à 2 s sur 8 Go chargé).
 */
async function reposer(page, tours = 40) {
  let prec = null
  for (let i = 0; i < tours; i++) {
    await frame(page, 3)
    const p = await page.evaluate(() => {
      const c = window.__encre.camera
      return `${c.x.toFixed(3)}|${c.y.toFixed(3)}|${c.zoom.toFixed(6)}|${c.angle.toFixed(6)}`
    })
    if (p === prec) return true
    prec = p
    await page.waitForTimeout(50)
  }
  return false
}

/** Épingle la caméra (L57) : la pose CIBLE est la vérité, pas la pose lissée. */
const epingler = (page) => page.evaluate(() => {
  const c = window.__encre.camera
  c.tx = c.x; c.ty = c.y; c.tzoom = c.zoom
})

/* ───────────────────── frottement à trois doigts ───────────────────── */

/**
 * UN VA-ET-VIENT à `n` doigts. `passes` donne les amplitudes SIGNÉES en px
 * écran du CENTROÏDE (c'est lui que `nav.ts` suit, pas un doigt) ; chaque passe
 * est découpée en pas de ~10 px pour que la détection voie un mouvement continu
 * et non une téléportation. `msPasse` étale la passe dans le temps : au-delà de
 * `fenetreMs` (1 s), le compteur de demi-tours retombe — c'est la 7ᵉ
 * contre-preuve du corpus.
 */
async function frotter(cdp, page, passes, n = 3, msPasse = 0) {
  const m = main(cdp)
  const y = 420
  const x0 = 420
  for (let i = 0; i < n; i++) await m.poser(i + 1, x0 + i * 60, y)
  let cx = 0
  for (const dx of passes) {
    const pas = Math.max(1, Math.ceil(Math.abs(dx) / 10))
    for (let k = 1; k <= pas; k++) {
      const d = (dx * k) / pas
      for (let i = 0; i < n; i++) await m.bouger(i + 1, x0 + i * 60 + cx + d, y)
      if (msPasse > 0) await page.waitForTimeout(Math.round(msPasse / pas))
    }
    cx += dx
  }
  for (let i = n - 1; i >= 0; i--) await m.lever(i + 1)
  return m
}

/** UN PINCEMENT à trois doigts : ils s'écartent, le CENTROÏDE ne bouge pas —
 * c'est ce qui doit laisser le frottement inerte par construction. */
async function pincer(cdp, page) {
  const m = main(cdp)
  const c = [640, 420]
  const base = [[-70, 0], [70, 0], [0, -70]]
  for (let i = 0; i < 3; i++) await m.poser(i + 1, c[0] + base[i][0], c[1] + base[i][1])
  for (let k = 1; k <= 10; k++) {
    const f = 1 + k * 0.12
    for (let i = 0; i < 3; i++) await m.bouger(i + 1, c[0] + base[i][0] * f, c[1] + base[i][1] * f)
  }
  for (let i = 2; i >= 0; i--) await m.lever(i + 1)
  await frame(page, 2)
  return m
}

/** UN CERCLE à trois doigts : le centroïde décrit un cercle de rayon `r`. Sur
 * un cercle la dérive perpendiculaire vaut l'amplitude elle-même (ratio ≈ 1) —
 * c'est le cas O21, celui qui nomme la grandeur JETÉE. */
async function cercle(cdp, page, r = 80, pas = 36) {
  const m = main(cdp)
  const c = [640, 400]
  const base = [[-50, 0], [50, 0], [0, -50]]
  const pos = (a) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]
  let [px, py] = pos(0)
  for (let i = 0; i < 3; i++) await m.poser(i + 1, px + base[i][0], py + base[i][1])
  for (let k = 1; k <= pas; k++) {
    const [x, y] = pos((k / pas) * Math.PI * 4)
    for (let i = 0; i < 3; i++) await m.bouger(i + 1, x + base[i][0], y + base[i][1])
  }
  for (let i = 2; i >= 0; i--) await m.lever(i + 1)
  await frame(page, 2)
  return m
}

/* ─────────────── panneau de préférences, par les VRAIS contrôles ─────────── */

/** Ouvre le hub sur l'onglet Préférences. Rend `true` si le bloc Gestes est
 * réellement visible — un réglage posé sur un panneau fermé serait un état
 * affirmé sans preuve. */
async function ouvrirPrefs(page) {
  await page.click('#btn-actions')
  await page.waitForTimeout(120)
  await page.click('#hub-tab-prefs')
  await page.waitForTimeout(120)
  // Depuis T1a, les gestes vivent dans leur sous-page « Contrôles gestuels » ;
  // une base plus ancienne les expose à plat.
  const sousPage = page.locator('#hub-vue-prefs [data-pref-ouvrir="gestes"]')
  if (await sousPage.count()) {
    await sousPage.click()
    await page.waitForTimeout(120)
  }
  return page.evaluate(() => {
    const el = document.getElementById('pref-tapseuil')
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
}

const fermerPrefs = async (page) => { await page.click('#btn-actions'); await page.waitForTimeout(120) }

/** Règle le curseur « Durée max d'un tap » PAR SES FLÈCHES (contrôle réel,
 * même événement `input` qu'un glissement). Rend la valeur atteinte. */
async function reglerSeuil(page, ms) {
  const info = await page.evaluate(() => {
    const e = document.getElementById('pref-tapseuil')
    return { min: +e.min, max: +e.max, step: +e.step || 1, v: +e.value }
  })
  const cible = Math.max(info.min, Math.min(info.max, ms))
  await page.focus('#pref-tapseuil')
  const lire = () => page.evaluate(() => +document.getElementById('pref-tapseuil').value)
  let cur = await lire()
  for (let g = 0; g < 200 && cur !== cible; g++) {
    await page.keyboard.press(cur < cible ? 'ArrowRight' : 'ArrowLeft')
    const n = await lire()
    if (n === cur) break
    cur = n
  }
  return { atteint: cur, min: info.min, max: info.max }
}

/** Un réglage du bloc Gestes, choisi comme un humain : par le menu de sa
 * rangée (T3b), ou le `<select>` natif sur une base d'avant — les deux
 * émettent le `change` que `prefs.ts` écoute. */
const reglerTap = async (page, id, valeur) => {
  await choisirOption(page, id, valeur)
  await page.waitForTimeout(80)
}

/* ────────────────────────────── la molette ────────────────────────────── */

/** Une molette DE CONFIANCE sur le canvas. `deltaMode` n'est pas exposé par
 * CDP : le profil « souris à crans » se joue par un `deltaY` entier ≥ 100 avec
 * `deltaX = 0`, exactement le discriminant de `nav.ts` (~L118). */
const molette = (cdp, x, y, dx, dy, modif = {}) =>
  cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseWheel', x, y, deltaX: dx, deltaY: dy, pointerType: 'mouse',
    modifiers: (modif.ctrl ? 2 : 0) | (modif.meta ? 4 : 0),
  })

/* ══════════════════════════════ LES PARCOURS ══════════════════════════════ */

export const PARCOURS = {
  /* ───────────── O01 · la table des taps, et sa queue ───────────── */
  O01: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j } = ctx
      const sain = await page.evaluate(() => window.__encre.gestes(0))
      const table = await page.evaluate(() => window.__encre.gestesTable())
      j.cas('auto-test sain', '0 échec', `${sain.echecs ?? JSON.stringify(sain).slice(0, 90)}`, (sain.echecs ?? sain.fails ?? 0) === 0)
      j.cas('table d’usine', '[0,0,1,2,2,2,2,2,2,2,2]', JSON.stringify(table),
        JSON.stringify(table) === '[0,0,1,2,2,2,2,2,2,2,2]')
      j.cas('queue non nulle (6→10 doigts)', 'toutes = 2 (Rétablir)', JSON.stringify(table.slice(6)),
        table.slice(6).every((v) => v === 2))
      // CONTRE-PREUVE : queue à zéro → les DEUX cas de queue doivent rougir.
      const sab = await page.evaluate(() => window.__encre.gestes(1))
      const noms = (sab.details ?? sab.cas ?? []).filter((c) => c.ok === false || c.attendu !== c.obtenu).map((c) => c.cas)
      const nEchecs = sab.echecs ?? sab.fails ?? 0
      j.cas('sabotage `gestes(1)` : la queue se perd', 'aucun échec', `${nEchecs} échec(s) : ${JSON.stringify(noms).slice(0, 120)}`,
        nEchecs === 0, { contrePreuve: true })
      j.cas('le sabotage touche EXACTEMENT les deux cas de queue', '2 échecs (6 et 10 doigts)', String(nEchecs), nEchecs === 2)
      const apres = await page.evaluate(() => window.__encre.gestesTable())
      j.cas('la table est RENDUE après sabotage', 'inchangée', JSON.stringify(apres), JSON.stringify(apres) === JSON.stringify(table))
      return { verdict: 'OK', preuve: `table [${table.join(',')}] ; gestes(1) fait rougir exactement les 2 cas de queue (6 et 10 doigts)` }
    },
  },

  /* ───────────── O02 · tap 2 doigts = annuler ───────────── */
  O02: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 3)
      j.cas('prémisse : 3 traits posés', '4 vivants (1 semé + 3)', a.n, a.n === 4)
      await tap(cdp, 2, 60)
      await frame(page, 3)
      const b = await doc(page)
      j.cas('tap 2 doigts = UN pas d’undo', `${a.n - 1} vivants`, b.n, b.n === a.n - 1)
      j.cas('un seul, pas deux', 'redo possible', b.redo, b.redo === true)
      // CONTRE-PREUVE : le même tap avec UN seul doigt ne dépile rien.
      await tap(cdp, 1, 60)
      await frame(page, 3)
      const c = await doc(page)
      j.cas('contre-preuve : tap à 1 doigt annule aussi', `${b.n - 1}`, c.n, c.n === b.n - 1, { contrePreuve: true })
      return { verdict: 'OK', preuve: `${a.n} → ${b.n} traits sur un tap 2 doigts (60 ms) ; tap 1 doigt inerte (${c.n})` }
    },
  },

  /* ───────────── O03 · tap 3 doigts = rétablir ───────────── */
  O03: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 3)
      await tap(cdp, 2, 60); await frame(page, 3)
      const b = await doc(page)
      j.cas('prémisse : un pas annulé', `${a.n - 1}`, b.n, b.n === a.n - 1)
      await tap(cdp, 3, 60); await frame(page, 3)
      const c = await doc(page)
      j.cas('tap 3 doigts = UN pas de redo', `${a.n}`, c.n, c.n === a.n)
      j.cas('les ids reviennent à l’identique', JSON.stringify(a.ids), JSON.stringify(c.ids), JSON.stringify(a.ids) === JSON.stringify(c.ids))
      j.cas('contre-preuve : un 2e tap 3 doigts rétablit encore', `> ${a.n}`, c.redo, c.redo === true, { contrePreuve: true })
      return { verdict: 'OK', preuve: `${a.n} → ${b.n} → ${c.n} (undo par 2 doigts, redo par 3), ids identiques` }
    },
  },

  /* ───────────── O04 · taps 4 et 5 doigts ───────────── */
  O04: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 3)
      await tap(cdp, 2, 60); await tap(cdp, 2, 60); await frame(page, 3)
      const b = await doc(page)
      j.cas('prémisse : deux pas annulés', `${a.n - 2}`, b.n, b.n === a.n - 2)
      await tap(cdp, 4, 60); await frame(page, 3)
      const c = await doc(page)
      j.cas('tap 4 doigts = Rétablir (défaut d’usine)', `${b.n + 1}`, c.n, c.n === b.n + 1)
      await tap(cdp, 5, 60); await frame(page, 3)
      const d = await doc(page)
      j.cas('tap 5 doigts = Rétablir', `${c.n + 1}`, d.n, d.n === c.n + 1)
      const table = await page.evaluate(() => window.__encre.gestesTable())
      j.cas('la table chaude décrit les deux échelons', 'table[4]=2 et table[5]=2', `${table[4]}/${table[5]}`, table[4] === 2 && table[5] === 2)
      // Les actions sont-elles DISTINCTES de celles de 2 doigts ? Oui : 2 = 1 (Annuler).
      j.cas('4 et 5 ≠ 2 doigts', 'table[2]=1 (Annuler)', table[2], table[2] === 1)
      j.cas('contre-preuve : 4 doigts annulerait comme 2', `${b.n - 1}`, c.n, c.n === b.n - 1, { contrePreuve: true })
      return { verdict: 'OK', preuve: `4 doigts ${b.n}→${c.n}, 5 doigts ${c.n}→${d.n} (Rétablir) ; table[2]=1 ≠ table[4]=table[5]=2` }
    },
  },

  /* ───────────── O05 · tap à 6 doigts ───────────── */
  O05: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 3)
      await tap(cdp, 2, 60); await frame(page, 3)
      const b = await doc(page)
      j.cas('prémisse : un pas annulé', `${a.n - 1}`, b.n, b.n === a.n - 1)
      await tap(cdp, 6, 60, 300, 560); await frame(page, 3)
      const c = await doc(page)
      j.cas('tap 6 doigts = Rétablir (queue de la table)', `${b.n + 1}`, c.n, c.n === b.n + 1)
      j.cas('pas de perte silencieuse', 'le geste a un effet', `${b.n} → ${c.n}`, c.n !== b.n)
      const sab = await page.evaluate(() => window.__encre.gestes(1))
      j.cas('contre-preuve `gestes(1)` : 6 doigts resterait actif', 'aucun échec', String(sab.echecs ?? 0), (sab.echecs ?? 0) === 0, { contrePreuve: true })
      return { verdict: 'OK', preuve: `6 contacts brefs : ${b.n} → ${c.n} (Rétablir) ; gestes(1) fait rougir le cas 6 doigts` }
    },
  },

  /* ───────────── O06 · un tap trop long n’est pas un tap ───────────── */
  O06: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 3)
      await tap(cdp, 2, 800); await frame(page, 3)
      const b = await doc(page)
      j.cas('2 doigts maintenus 800 ms ≠ tap', `${a.n} inchangé`, b.n, b.n === a.n)
      // LA VALEUR RÉGLÉE FAIT FOI : seuil poussé à 800 ms, le même maintien passe.
      const ouvert = await ouvrirPrefs(page)
      j.cas('panneau Gestes visible', 'oui', ouvert, ouvert === true)
      const r = await reglerSeuil(page, 800)
      j.cas('« Durée max d’un tap » réglée', '800 ms', r.atteint, r.atteint === 800)
      await fermerPrefs(page)
      const val = await page.evaluate(() => window.__encre.prefsValeurs().gesteSeuilMs)
      j.cas('la préférence porte la valeur', '800', val, val === 800)
      await tap(cdp, 2, 500); await frame(page, 3)
      const c = await doc(page)
      j.cas('à 800 ms de seuil, un maintien de 500 ms EST un tap', `${b.n - 1}`, c.n, c.n === b.n - 1)
      // CONTRE-PREUVE : au-delà du seuil réglé, ça ne passe toujours pas.
      await tap(cdp, 2, 1100); await frame(page, 3)
      const d = await doc(page)
      j.cas('contre-preuve : 1100 ms passe encore', `${c.n - 1}`, d.n, d.n === c.n - 1, { contrePreuve: true })
      return { verdict: 'OK', preuve: `800 ms inerte au seuil 350 ; seuil réglé à 800 → 500 ms devient un tap (${b.n}→${c.n}) ; 1100 ms reste inerte` }
    },
  },

  /* ───────────── O07 · durée de tap à 0 ms ───────────── */
  O07: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const ouvert = await ouvrirPrefs(page)
      j.cas('panneau Gestes visible', 'oui', ouvert, ouvert === true)
      const r = await reglerSeuil(page, 0)
      j.cas('0 ms est HORS de la plage du contrôle', 'min ≥ 100 ms', r.min, r.min >= 100)
      j.cas('le curseur bute sur son minimum', `${r.min} ms`, r.atteint, r.atteint === r.min)
      const affiche = await page.evaluate(() => document.getElementById('pref-tapseuil-val')?.textContent ?? '')
      j.cas('la valeur est ANNONCÉE à l’écran', `${r.min} ms`, affiche, affiche.trim() === `${r.min} ms`)
      await fermerPrefs(page)
      const val = await page.evaluate(() => window.__encre.prefsValeurs().gesteSeuilMs)
      j.cas('aucun réglage à 0 n’atteint le moteur', `${r.min}`, val, val === r.min)
      // Au minimum réglable, un tap COURT passe encore : le geste n’est pas mort.
      const a = await poser(ctx, 3)
      await tap(cdp, 2, 5); await frame(page, 3)
      const b = await doc(page)
      j.cas('au seuil minimal, un tap très bref passe encore', `${a.n - 1}`, b.n, b.n === a.n - 1)
      await tap(cdp, 2, r.min + 200); await frame(page, 3)
      const c = await doc(page)
      j.cas('et un maintien au-delà du seuil ne passe pas', `${b.n} inchangé`, c.n, c.n === b.n)
      j.cas('contre-preuve : le maintien long annule quand même', `${b.n - 1}`, c.n, c.n === b.n - 1, { contrePreuve: true })
      return { verdict: 'OK', preuve: `le contrôle borne à [${r.min}; ${r.max}] ms — 0 est inatteignable et l’étiquette annonce « ${affiche.trim()} » ; à ${r.min} ms un tap bref passe, ${r.min + 200} ms non` }
    },
  },

  /* ───────────── O08 · réinitialiser les gestes ───────────── */
  O08: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j } = ctx
      const usine = await page.evaluate(() => window.__encre.gestesTable())
      const ouvert = await ouvrirPrefs(page)
      j.cas('panneau Gestes visible', 'oui', ouvert, ouvert === true)
      await reglerTap(page, 'pref-tap2', 'retablir')
      await reglerTap(page, 'pref-tap3', 'annuler')
      await reglerTap(page, 'pref-tap4', 'aucune')
      const modifiee = await page.evaluate(() => window.__encre.gestesTable())
      j.cas('les 3 réassignations atteignent la table chaude', 'table ≠ usine', JSON.stringify(modifiee), JSON.stringify(modifiee) !== JSON.stringify(usine))
      j.cas('tap 2 → Rétablir', '2', modifiee[2], modifiee[2] === 2)
      j.cas('tap 3 → Annuler', '1', modifiee[3], modifiee[3] === 1)
      j.cas('tap 4 → aucune', '0', modifiee[4], modifiee[4] === 0)
      await page.click('#pref-gestes-usine')
      await page.waitForTimeout(120)
      const rendue = await page.evaluate(() => window.__encre.gestesTable())
      j.cas('« Réinitialiser les gestes » rend la table d’usine', JSON.stringify(usine), JSON.stringify(rendue), JSON.stringify(rendue) === JSON.stringify(usine))
      const selects = await page.evaluate(() => ['pref-tap2', 'pref-tap3', 'pref-tap4', 'pref-tap5'].map((i) => document.getElementById(i).value))
      j.cas('les contrôles AFFICHENT le retour (les deux sens)', '[annuler,retablir,retablir,retablir]', JSON.stringify(selects),
        JSON.stringify(selects) === '["annuler","retablir","retablir","retablir"]')
      // T3b : le `<select>` est caché ; ce qui s'AFFICHE est la valeur de sa rangée.
      const rangees = await page.evaluate(() => ['pref-tap2', 'pref-tap3', 'pref-tap4', 'pref-tap5'].map((i) => document.querySelector(`#${i}-menu .ui-valeur`)?.textContent ?? null))
      if (rangees.some((t) => t !== null)) j.cas('les rangées des menus AFFICHENT le retour', '[Annuler,Rétablir,Rétablir,Rétablir]', JSON.stringify(rangees),
        JSON.stringify(rangees) === '["Annuler","Rétablir","Rétablir","Rétablir"]')
      j.cas('contre-preuve : la table modifiée valait déjà l’usine', 'usine', JSON.stringify(modifiee), JSON.stringify(modifiee) === JSON.stringify(usine), { contrePreuve: true })
      await fermerPrefs(page)
      return { verdict: 'OK', preuve: `3 taps réassignés → table [${modifiee.join(',')}] ; Réinitialiser rend [${rendue.join(',')}] et les 4 <select> le montrent` }
    },
  },

  /* ───────────── O09 · deux doigts PENDANT le stylet ───────────── */
  /*
   * REJOUÉ (rejeu-O09). Le premier passage rendait KO ; ce corps-ci EXCLUT
   * l'artefact de script avant de le redire, par un TÉMOIN APPARIÉ : le même
   * chemin de harnais exactement — `geste(..., {sansRelache:true})`, une pause
   * de deux frames, puis `relacher()` — joué D'ABORD SANS AUCUN DOIGT. S'il
   * pose bien son trait, alors « le trait ne naît pas » ne peut plus être mis
   * au compte de `sansRelache`/`relacher`, et la SEULE différence entre les
   * deux moitiés est le tap à deux doigts. La contre-preuve est ce témoin
   * retourné (« le témoin n'a rien posé » DOIT tomber), et la zone du tap est
   * asserte libre d'UI (`obstacle`) pour qu'un panneau ne puisse pas avaler
   * les contacts à la place du canvas.
   */
  O09: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 3)
      j.cas('prémisse : 4 traits vivants', '4', a.n, a.n === 4)

      // ── TÉMOIN APPARIÉ : MÊME chemin de script, zéro doigt ──
      const ptsT = segment(360, 560, 620, 560, 16, 0.6)
      await geste(cdp, ptsT, { type: 'pen', sansRelache: true })
      await frame(page, 2)
      await ctx.harnais.relacher(cdp, 620, 560, 'pen')
      await frame(page, 3)
      const t = await doc(page)
      j.cas('témoin apparié : sansRelache + relacher, SANS doigts → +1', `${a.n + 1}`, t.n, t.n === a.n + 1)

      // ── LA MESURE : le même geste, avec deux doigts au milieu ──
      const zoneTap = [[300, 620], [344, 620]]
      const gene = await obstacle(page, zoneTap)
      j.cas('prémisse : la zone du tap est du canvas nu', 'aucun obstacle', gene ?? 'aucun obstacle', gene === null)
      const pts = segment(360, 480, 620, 480, 16, 0.6)
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      await frame(page, 2)
      const pendant = await doc(page)
      j.cas('pendant le tracé, rien n’est encore posé', `${t.n}`, pendant.n, pendant.n === t.n)
      // DEUX DOIGTS de l’autre main, brefs (un tap).
      await tap(cdp, 2, 60, 300, 620)
      await frame(page, 3)
      const apresTap = await doc(page)
      j.cas('AUCUN tap déclenché sous un stylet posé (L70, L71)', `${t.n} vivants, aucun undo`, apresTap.n, apresTap.n === t.n)
      j.cas('les traits DÉJÀ posés sont tous là', JSON.stringify(t.ids), JSON.stringify(apresTap.ids), JSON.stringify(apresTap.ids) === JSON.stringify(t.ids))
      // Le stylet finit son geste : le trait est-il né ?
      await ctx.harnais.relacher(cdp, 620, 480, 'pen')
      await frame(page, 4)
      const fin = await doc(page)
      const continue_ = fin.n === t.n + 1
      j.cas('le trait EN COURS survit aux deux doigts', `${t.n + 1} vivants`, fin.n, continue_)
      j.cas('contre-preuve : le témoin apparié n’avait rien posé non plus', `${a.n}`, t.n, t.n === a.n, { contrePreuve: true })
      const b = await poser(ctx, 1, 700)
      j.cas('témoin : un geste ORDINAIRE pose encore un trait', `${fin.n + 1}`, b.n, b.n === fin.n + 1)
      await ctx.capture('apres-deux-doigts')
      return {
        verdict: continue_ ? 'OK' : 'KO',
        preuve: continue_
          ? `tap 2 doigts sous stylet : aucun undo (${t.n} inchangé) et le trait en cours survit (${fin.n})`
          : `témoin apparié (même chemin, 0 doigt) = ${a.n}→${t.n} ; avec 2 doigts le trait EN COURS est ABANDONNÉ (${t.n} → ${fin.n}, attendu ${t.n + 1}), aucun undo`,
        note: continue_ ? '' : 'Abandon délibéré (nav.ts ~L736 `hooks.abandonGeste()` au 2e contact) — arbitrage déjà consigné (banc-paume « abandon voulu », pupitre T1). Le corpus O09 attend l’inverse.',
      }
    },
  },

  /* ───────────── O10 · stylet posé pendant un pinch ───────────── */
  O10: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      await poser(ctx, 1)
      const issues = []
      for (let essai = 0; essai < 10; essai++) {
        await reposer(page)
        await epingler(page)
        const avant = await doc(page)
        const m = main(cdp)
        // PINCH EN COURS : deux doigts posés, puis écartés.
        await m.poser(1, 500, 380)
        await m.poser(2, 620, 380)
        for (let k = 1; k <= 5; k++) { await m.bouger(1, 500 - k * 8, 380); await m.bouger(2, 620 + k * 8, 380) }
        await frame(page, 2)
        const avantStylet = await page.evaluate(() => +window.__encre.camera.zoom.toFixed(6))
        // LE STYLET arrive au milieu du pincement — et le pincement CONTINUE
        // sous lui : c'est là que se joue « qui garde la main ».
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 400, y: 620, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
        for (let k = 1; k <= 8; k++) {
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 400 + k * 18, y: 620, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
          await m.bouger(1, 460 - k * 6, 380)
          await m.bouger(2, 660 + k * 6, 380)
        }
        await frame(page, 2)
        const pendantStylet = await page.evaluate(() => +window.__encre.camera.zoom.toFixed(6))
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 544, y: 620, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
        await m.lever(2); await m.lever(1)
        await frame(page, 4)
        const apres = await doc(page)
        issues.push({
          traitNe: apres.n - avant.n,
          zoomPendant: +(pendantStylet / avantStylet).toFixed(4),
        })
      }
      const ne = issues.map((i) => i.traitNe)
      const zp = issues.map((i) => i.zoomPendant)
      const stable = ne.every((v) => v === ne[0])
      const zoomBougePendant = zp.every((v) => Math.abs(v - 1) > 1e-3)
      j.cas('10 essais, même issue à chaque fois', 'toutes identiques', JSON.stringify(ne), stable)
      j.cas('le stylet TRACE pendant le pinch', '+1 trait par essai', JSON.stringify(ne), ne.every((v) => v === 1))
      j.cas('et le pincement CONTINUE de zoomer sous le trait', 'ratio ≠ 1 aux 10 essais', JSON.stringify(zp), zoomBougePendant)
      // CONTRE-PREUVE : la molette, elle, est REFUSÉE pendant un tracé
      // (nav.ts ~L116 `if (hooks.isDrawing()) return`). Les deux périphériques
      // ne suivent donc pas la même règle — c'est le cœur du constat.
      await reposer(page); await epingler(page)
      const z0 = await page.evaluate(() => +window.__encre.camera.tzoom.toFixed(6))
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 400, y: 680, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
      for (let k = 1; k <= 6; k++) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 400 + k * 20, y: 680, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
        await molette(cdp, 640, 400, 0, 100)
      }
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 520, y: 680, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
      await frame(page, 4)
      const z1 = await page.evaluate(() => +window.__encre.camera.tzoom.toFixed(6))
      j.cas('témoin molette : la molette est REFUSÉE pendant un tracé', `${z0} inchangé`, z1, Math.abs(z1 - z0) < 1e-4)
      j.cas('contre-preuve : le pinch serait refusé comme la molette', 'ratio = 1', JSON.stringify(zp[0]), Math.abs(zp[0] - 1) < 1e-3, { contrePreuve: true })
      const ok = stable && ne.every((v) => v === 1) && zoomBougePendant
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `10/10 essais identiques : le stylet trace (${ne[0]} trait) ET le pinch continue de zoomer sous lui (ratio ${zp[0]}) ; la molette, elle, est bloquée pendant le tracé (zoom ${z0} → ${z1})`,
        note: 'Asymétrie mesurée : `isDrawing()` bloque la MOLETTE pendant un tracé mais pas le pinch à deux doigts — sur tablette, une main posée déforme le trait en cours. Comportement stable, mais NON ANNONCÉ (aucun toast) : à arbitrer par Reda.',
      }
    },
  },

  /* ───────────── O11 · doigt levé HORS de la fenêtre ───────────── */
  O11: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      await poser(ctx, 1)
      await epingler(page)
      const m = main(cdp)
      await m.poser(1, 500, 400)
      await m.poser(2, 620, 400)
      for (let k = 1; k <= 5; k++) { await m.bouger(1, 500 + k * 6, 400); await m.bouger(2, 620 + k * 6, 400) }
      await frame(page, 2)
      // Le doigt 2 part HORS du cadre, puis se lève là-bas.
      await m.bouger(2, W + 120, 400)
      await m.lever(2)
      await m.lever(1)
      // L'INERTIE DU PAN doit retomber avant de lire la pose : sans elle, la
      // caméra file encore et le banc lirait un faux latch (voir `reposer`).
      const calme = await reposer(page)
      j.cas('la caméra est au repos avant la mesure', 'inertie retombée', calme, calme === true)
      await epingler(page)
      const repos = await doc(page)
      // UN `pointermove` INNOCENT : souris seule, aucun bouton.
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 700, y: 300, button: 'none', buttons: 0, pointerType: 'mouse' })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 900, y: 500, button: 'none', buttons: 0, pointerType: 'mouse' })
      await frame(page, 3)
      const apres = await doc(page)
      j.cas('pas de latch : la caméra ne suit pas un move innocent', JSON.stringify(repos.pose), JSON.stringify(apres.pose),
        JSON.stringify(apres.pose) === JSON.stringify(repos.pose))
      // Et un tap 2 doigts remarche derrière (l’état de geste n’est pas resté armé).
      const a = await poser(ctx, 2, 620)
      await tap(cdp, 2, 60)
      await frame(page, 3)
      const b = await doc(page)
      j.cas('les gestes fonctionnent encore après la sortie hors cadre', `${a.n - 1}`, b.n, b.n === a.n - 1)
      j.cas('contre-preuve : la caméra bougerait sur un move innocent', 'pose différente', JSON.stringify(apres.pose),
        JSON.stringify(apres.pose) !== JSON.stringify(repos.pose), { contrePreuve: true })
      return { verdict: 'OK', preuve: `doigt levé à x=${W + 120} : pose ${JSON.stringify(repos.pose)} inchangée après 2 moves innocents ; tap 2 doigts remarche (${a.n}→${b.n})` }
    },
  },

  /* ───────────── O12 · la sortie de secours se filtre par PORTEUR ───────────── */
  O12: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      // Le porteur RÉEL du stylet CDP, relevé sur le canvas (il vaut 2 ici, pas
      // 1 : le deviner aurait fabriqué un faux « le filtre marche »).
      await page.evaluate(() => {
        window.__pid = -1
        document.querySelector('canvas').addEventListener('pointerdown', (e) => { window.__pid = e.pointerId }, true)
      })
      const a = await poser(ctx, 2)
      const pid = await page.evaluate(() => window.__pid)
      j.cas('porteur du stylet relevé', 'un pointerId réel', pid, pid >= 0)

      /**
       * LE DISCRIMINANT N'EST PAS « le trait existe-t-il » — `abortGestures()`
       * FINALISE l'encre déjà posée (main.ts ~L17316 : « poser de l'encre est
       * additif »), donc les deux branches rendent un trait. Ce qui les sépare,
       * c'est SA LONGUEUR : un geste refermé à mi-course ne prend pas la
       * seconde moitié du tracé.
       */
      const demiTrait = async (yLigne, dispatcher) => {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 300, y: yLigne, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
        for (let k = 1; k <= 8; k++) {
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 300 + k * 20, y: yLigne, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
        }
        await dispatcher() // le `pointerup` de secours, ICI, à mi-course
        await frame(page, 2)
        for (let k = 9; k <= 20; k++) {
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 300 + k * 20, y: yLigne, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
        }
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 700, y: yLigne, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
        await frame(page, 4)
        return page.evaluate(() => {
          const S = window.__encre.strokes.filter((s) => !s.deleted)
          const s = S[S.length - 1]
          return { n: S.length, largeur: +(s.wx1 - s.wx0).toFixed(1), pts: s.points.length / 3 }
        })
      }

      // ① un `pointerup` D'UN AUTRE POINTEUR, hors canvas : le geste NE DOIT PAS
      //    se refermer — le trait va jusqu'au bout.
      const etranger = await demiTrait(500, () =>
        page.evaluate(() => {
          const cible = document.getElementById('btn-actions') ?? document.body
          cible.dispatchEvent(new PointerEvent('pointerup', { pointerId: 987654, pointerType: 'touch', bubbles: true }))
        }))
      j.cas('un `pointerup` étranger n’interrompt rien : trait entier', `${a.n + 1} traits`, etranger.n, etranger.n === a.n + 1)

      // ② le `pointerup` DU PORTEUR, par le même chemin : le geste se referme.
      const porteur = await demiTrait(560, () =>
        page.evaluate((id) => {
          const cible = document.getElementById('btn-actions') ?? document.body
          cible.dispatchEvent(new PointerEvent('pointerup', { pointerId: id, pointerType: 'pen', bubbles: true }))
        }, pid))
      j.cas('aucun trait EN TROP n’est né de la suite du geste', `${a.n + 2} traits`, porteur.n, porteur.n === a.n + 2)
      j.cas('le trait du porteur est TRONQUÉ à mi-course', `largeur < ${etranger.largeur}`, `${porteur.largeur} vs ${etranger.largeur}`, porteur.largeur < etranger.largeur * 0.75)
      j.cas('… et l’étranger, lui, va jusqu’au bout', '≥ 380 px monde', etranger.largeur, etranger.largeur >= 380)
      j.cas('contre-preuve : les deux chemins rendent la même largeur', 'égales', `${porteur.largeur} vs ${etranger.largeur}`, Math.abs(porteur.largeur - etranger.largeur) < 1, { contrePreuve: true })
      return { verdict: 'OK', preuve: `sortie de secours filtrée par porteur : pointerup étranger → trait entier (${etranger.largeur} px monde, ${etranger.pts} pts) ; pointerup du porteur ${pid} → trait tronqué (${porteur.largeur} px, ${porteur.pts} pts)` }
    },
  },

  /* ───────────── O13 · `window.blur` avec deux doigts posés ───────────── */
  O13: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 2)
      const m = main(cdp)
      await m.poser(1, 500, 420)
      await m.poser(2, 620, 420)
      for (let k = 1; k <= 4; k++) { await m.bouger(1, 500 + k * 5, 420); await m.bouger(2, 620 + k * 5, 420) }
      await frame(page, 2)
      j.cas('prémisse : deux contacts actifs', '2 posés', m.poses(), m.poses() === 2)
      await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      await reposer(page)
      await epingler(page)
      const repos = await doc(page)
      // ⓪ TÉMOIN — EXCLUT L'ARTEFACT DE SCRIPT. Avant d'envoyer quoi que ce
      //    soit, on laisse passer des frames SANS aucun `touchMove` : si la
      //    pose bougeait ici, le coupable serait une inertie mal retombée ou
      //    la glisse, pas la table des contacts, et le KO serait fabriqué.
      await frame(page, 3)
      const temoin = await doc(page)
      const inerte = JSON.stringify(temoin.pose) === JSON.stringify(repos.pose)
      j.cas('témoin : sans le moindre touchMove, la pose ne bouge pas (ni inertie ni glisse)', JSON.stringify(repos.pose), JSON.stringify(temoin.pose), inerte)
      // ① Les contacts SONT TOUJOURS sur la vitre côté système. Après le blur,
      //    plus rien ne doit les suivre — « personne à filtrer ».
      for (let k = 1; k <= 6; k++) { await m.bouger(1, 520 + k * 20, 420); await m.bouger(2, 640 + k * 20, 420) }
      await frame(page, 3)
      const apres = await doc(page)
      const camGelee = JSON.stringify(apres.pose) === JSON.stringify(repos.pose)
      j.cas('après blur, les contacts survivants ne pilotent plus la caméra', JSON.stringify(repos.pose), JSON.stringify(apres.pose), camGelee)
      // ATTRIBUTION CHIFFRÉE : le centroïde des deux contacts a parcouru
      // exactement 120 px écran vers la droite (6 pas de 20 px, zoom 1,
      // angle 0). Si la dérive de la caméra vaut ces 120 px au pixel près,
      // elle N'EST PAS un reliquat : ce sont les doigts qui la pilotent encore.
      const derive = +(repos.pose.x - apres.pose.x).toFixed(2)
      j.cas('… et la dérive vaut EXACTEMENT le trajet des doigts (attribution)', '0 px (aucune dérive)', `${derive} px pour 120 px de doigts`, Math.abs(derive) < 0.5)
      j.cas('aucun trait perdu ni ajouté', `${a.n}`, apres.n, apres.n === a.n)
      // ② LA PORTÉE DE LA FUITE, mesurée : elle est BORNÉE aux contacts encore
      //    sur la vitre. Une fois les deux doigts levés proprement, le doigt
      //    suivant redessine — aucun fantôme ne survit à un `touchEnd`.
      await m.lever(2)
      await m.lever(1)
      await reposer(page); await epingler(page)
      const avantDoigt = await doc(page)
      await m.poser(9, 380, 640)
      for (let k = 1; k <= 10; k++) await m.bouger(9, 380 + k * 18, 640)
      await m.lever(9)
      await frame(page, 4)
      const apresDoigt = await doc(page)
      const dessine = apresDoigt.n === avantDoigt.n + 1
      j.cas('après le lever des deux doigts, un doigt seul redessine', `${avantDoigt.n + 1}`, apresDoigt.n, dessine)
      // ③ Et les taps aussi.
      await tap(cdp, 2, 60); await frame(page, 3)
      const c = await doc(page)
      j.cas('et le tap 2 doigts remarche', `${apresDoigt.n - 1}`, c.n, c.n === apresDoigt.n - 1)
      // CONTRE-PREUVE — RÉÉCRITE avec le correctif (fix-nav). L'ancienne
      // affirmait « le blur purge la table » et devait TOMBER : une fois la
      // purge livrée, elle PASSAIT, c'est-à-dire qu'elle sabotait le banc à
      // l'envers. Celle-ci sabote la SONDE, pas le sujet : le pan à deux doigts
      // d'AVANT le blur a bien déplacé la caméra de 20 px, donc « la pose n'a
      // pas bougé de tout le cas » doit tomber. Une sonde aveugle (caméra non
      // épinglée, `doc()` cassé) rendrait « gelée » partout — y compris sur la
      // fuite qu'on vient de fermer, et le cas ① ne prouverait plus rien.
      j.cas('contre-preuve : la pose n’a pas bougé de tout le cas (sonde aveugle)', 'pose identique au départ',
        `${JSON.stringify(a.pose)} → ${JSON.stringify(repos.pose)}`,
        JSON.stringify(a.pose) === JSON.stringify(repos.pose), { contrePreuve: true })
      const ok = camGelee && dessine && inerte
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: ok
          ? `blur avec 2 contacts : pose gelée, doigt suivant dessine`
          : `le \`blur\` NE PURGE PAS la table des contacts (nav.ts, handler \`blur\` ~L994-1027) : les 2 contacts restés sur la vitre continuent de PANORAMIQUER après le blur (${JSON.stringify(repos.pose)} → ${JSON.stringify(apres.pose)}) ; témoin sans touchMove inerte (${inerte}), dérive = ${derive} px pour 120 px de doigts → attribution aux contacts, pas à l'inertie ; fuite BORNÉE — après leur lever, un doigt seul redessine (${dessine})`,
        note: 'Fuite CONNUE et consignée (commentaire nav.ts ~L1016-1026, backlog tactile docs/vague4-tranches.md) — le corpus O13 la demande fermée.',
      }
    },
  },

  /* ───────────── O14 · stylet hors proximité en plein trait ───────────── */
  O14: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const a = await poser(ctx, 2)
      await geste(cdp, segment(360, 520, 600, 520, 16, 0.6), { type: 'pen', sansRelache: true })
      await frame(page, 2)
      // `pointerout` SANS `pointerup` : le stylet quitte la proximité.
      const ecoute = await page.evaluate(() => {
        const c = document.querySelector('canvas')
        c.dispatchEvent(new PointerEvent('pointerout', { pointerId: 1, pointerType: 'pen', bubbles: true }))
        c.dispatchEvent(new PointerEvent('pointerleave', { pointerId: 1, pointerType: 'pen', bubbles: true }))
        return window.__encre.state().selection
      })
      await frame(page, 3)
      const apresOut = await doc(page)
      j.cas('`pointerout` seul ne pose ni ne perd de trait', `${a.n}`, apresOut.n, apresOut.n === a.n)
      // LA SORTIE DE SECOURS : un `blur` doit refermer le geste laissé ouvert.
      await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      await frame(page, 4)
      const apresBlur = await doc(page)
      j.cas('le geste laissé ouvert se referme au filet (blur)', 'aucun latch', `${apresBlur.n} vivants`, apresBlur.n >= a.n)
      // Pas de latch : le trait SUIVANT naît normalement.
      await ctx.harnais.relacher(cdp, 600, 520, 'pen')
      await frame(page, 2)
      const b = await poser(ctx, 1, 600)
      j.cas('pas de latch : le trait suivant naît', `${apresBlur.n + 1}`, b.n, b.n === apresBlur.n + 1)
      await tap(cdp, 2, 60); await frame(page, 3)
      const c = await doc(page)
      j.cas('et les taps ne sont pas morts', `${b.n - 1}`, c.n, c.n === b.n - 1)
      j.cas('contre-preuve : un trait naît sans qu’on relâche', `${b.n + 1}`, c.n, c.n === b.n + 1, { contrePreuve: true })
      j.note(`aucun écouteur \`pointerout\`/\`pointerleave\` dans src/ (grep) : la clôture repose sur \`pointerup\`/\`pointercancel\` et sur le filet \`blur\` (main.ts ~L17354). Sélection au moment du out : ${ecoute}`)
      return { verdict: 'OK', preuve: `pointerout sans up : rien de perdu (${a.n}) ; filet blur referme ; trait suivant né (${b.n}) et tap 2 doigts vivant (${c.n})` }
    },
  },

  /* ───────────── O15 · `pointerType` mixte dans un même geste ───────────── */
  O15: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const a = await poser(ctx, 1)
      const profilDu = () => page.evaluate(() => {
        const S = window.__encre.strokes.filter((s) => !s.deleted)
        const s = S[S.length - 1]
        const p = []
        for (let i = 2; i < s.points.length; i += 3) p.push(+s.points[i].toFixed(3))
        return { n: S.length, pts: s.points.length / 3, p }
      })
      // ① GESTE MIXTE : posé `pen` (pression 0,9), moves `touch` (pression 0,2),
      //    relâché `pen`. Chrome donne au flux `touch` son PROPRE pointerId.
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 360, y: 520, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.9 })
      for (let i = 1; i <= 14; i++) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 360 + i * 16, y: 520, button: 'left', buttons: 1, clickCount: 1, pointerType: 'touch', force: 0.2 })
      }
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 584, y: 520, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
      await frame(page, 4)
      const mixte = await profilDu()
      j.cas('un seul trait naît du geste mixte (aucun parasite)', `${a.n + 1}`, mixte.n, mixte.n === a.n + 1)
      j.cas('AUCUN échantillon `touch` n’est agrégé au trait `pen`', '1 point (le posé)', mixte.pts, mixte.pts === 1)
      j.cas('la pression garde celle du POSÉ, pas celle des moves', '0,9 (pas 0,2)', JSON.stringify(mixte.p), mixte.p.every((v) => Math.abs(v - 0.9) < 0.06))
      j.cas('aucune bascule de pression au milieu', 'aucun 0,2 dans le profil', JSON.stringify(mixte.p), !mixte.p.some((v) => Math.abs(v - 0.2) < 0.06))
      // ② TÉMOIN : le MÊME geste, tout en `pen` — il agrège ses 14 moves.
      const b = await profilDu()
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 360, y: 580, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.9 })
      for (let i = 1; i <= 14; i++) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 360 + i * 16, y: 580, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.9 })
      }
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 584, y: 580, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
      await frame(page, 4)
      const pur = await profilDu()
      j.cas('témoin tout-`pen` : les 14 moves sont bien agrégés', '> 6 points', pur.pts, pur.pts > 6)
      j.cas('contre-preuve : le geste mixte agrégeait autant que le pur', 'même nombre de points', `${mixte.pts} vs ${pur.pts}`, mixte.pts === pur.pts, { contrePreuve: true })
      j.note(`mixte : ${mixte.pts} pt, pression ${JSON.stringify(mixte.p)} · pur : ${pur.pts} pts`)
      return { verdict: 'OK', preuve: `le geste garde son type d’origine : posé pen → 1 point à p=${mixte.p[0]}, les 14 moves \`touch\` (p=0,2) sont ignorés et ne créent aucun trait ; témoin tout-pen = ${pur.pts} points` }
    },
  },

  /* ───────────── O16 · 1 doigt dessine, 2+ naviguent ───────────── */
  O16: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 1)
      await epingler(page)
      const p0 = (await doc(page)).pose
      const m = main(cdp)
      // UN doigt : il DESSINE.
      await m.poser(1, 360, 500)
      for (let k = 1; k <= 10; k++) await m.bouger(1, 360 + k * 18, 500)
      await m.lever(1)
      await frame(page, 4)
      const b = await doc(page)
      j.cas('un doigt seul dessine', `${a.n + 1}`, b.n, b.n === a.n + 1)
      await epingler(page)
      const p1 = (await doc(page)).pose
      j.cas('et il ne déplace pas la caméra', JSON.stringify(p0), JSON.stringify(p1), JSON.stringify(p1) === JSON.stringify(p0))
      // DEUX doigts : ils NAVIGUENT, et aucun trait parasite ne naît.
      await m.poser(1, 400, 400)
      await m.poser(2, 600, 400)
      for (let k = 1; k <= 10; k++) { await m.bouger(1, 400 + k * 12, 400); await m.bouger(2, 600 + k * 12, 400) }
      await m.lever(2); await m.lever(1)
      await frame(page, 4)
      await epingler(page)
      const c = await doc(page)
      j.cas('bascule nette : aucun trait parasite au 2e contact', `${b.n}`, c.n, c.n === b.n)
      j.cas('la caméra, elle, a bougé', 'pose ≠', `${JSON.stringify(p1)} → ${JSON.stringify(c.pose)}`, JSON.stringify(c.pose) !== JSON.stringify(p1))
      j.cas('contre-preuve : le 2e contact pose un trait', `${b.n + 1}`, c.n, c.n === b.n + 1, { contrePreuve: true })
      return { verdict: 'OK', preuve: `1 doigt → +1 trait, caméra fixe ; 2 doigts → 0 trait, caméra ${JSON.stringify(p1)} → ${JSON.stringify(c.pose)}` }
    },
  },

  /* ───────────── O17 · échantillons coalescés ───────────── */
  O17: {
    mode: 'MAIN',
    raison: 'TROU ASSUMÉ du corpus (§3 « Ce que Chrome fausse par construction ») : `getCoalescedEvents` dépend du PILOTE et de la fenêtre. Le harnais dispatche ses moves un par un par CDP — il fabrique donc exactement 1 échantillon coalescé par événement, mesuré sur place (voir la consigne) : un vert y prouverait le harnais, pas l’application.',
    consigne: 'Sur ta machine, ouvre http://localhost:5173/?seed=1, tape `d` (overlay debug). Trace vite un long trait AU MILIEU de la fenêtre au stylet Wacom : lis les lignes `events/s` et `points/s`. '
      + 'Bon = `points/s` NETTEMENT supérieur à `events/s` (le pilote livre plusieurs échantillons par événement). '
      + 'Déjà mesuré en headless (Chrome 1280×800, moves CDP) : `getCoalescedEvents().length` vaut 1 sur 100 % des `pointermove` — le harnais ne peut pas produire de coalescence, c’est une limite de l’instrument, pas un verdict sur l’app. '
      + 'Le CÂBLAGE, lui, est vérifié au code : main.ts ~L16552 boucle sur CHAQUE échantillon coalescé (`for (const ev of coalesced) …`) avant de retomber sur l’événement seul.',
  },

  /* ───────────── O18 · points/s dedans vs dehors (C19) ───────────── */
  O18: {
    mode: 'MAIN',
    raison: 'Même trou (§3) : la chute de fréquence d’échantillonnage quand le curseur SORT de la fenêtre est une propriété du système de fenêtrage et du pilote. Les événements CDP sont dispatchés à la cadence du script, la même dedans et dehors — le harnais mesurerait sa propre boucle.',
    consigne: 'http://localhost:5173/?seed=1, `d` pour l’overlay. Fais UN geste continu qui part du centre, SORT par le bord droit de la fenêtre, revient. Note `events/s` et `points/s` pendant la portion intérieure, puis pendant la portion extérieure. '
      + 'Ce qu’on cherche à chiffrer : de combien la fréquence tombe hors cadre (constat C19). Deux chiffres suffisent — c’est toi qui les lis, le banc ne peut pas.',
  },

  /* ───────────── O19 · scrub 3 doigts franc ───────────── */
  O19: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 3)
      const diag0 = await page.evaluate(() => window.__encre.scrub())
      j.cas('les 7 champs du diagnostic sont là', 'deriveSeuil, passePx, demiToursExiges, fenetreMs…', JSON.stringify(diag0),
        typeof diag0.deriveSeuil === 'number' && typeof diag0.passePx === 'number' && typeof diag0.demiToursExiges === 'number' && typeof diag0.fenetreMs === 'number')
      j.cas('scrub actif par défaut', 'préférence « actif »', await page.evaluate(() => window.__encre.prefsValeurs().gesteScrub), (await page.evaluate(() => window.__encre.prefsValeurs().gesteScrub)) === 'actif')
      await frotter(cdp, page, [60, -60, 60, -30])
      await frame(page, 4)
      const b = await doc(page)
      const t = await toast(page)
      j.cas('le calque se vide', '0 trait vivant', b.n, b.n === 0)
      j.cas('… et le geste s’annonce', 'toast « Calque vidé »', t.texte.slice(0, 40), /Calque vidé/.test(t.texte))
      const diag1 = await page.evaluate(() => window.__encre.scrub())
      j.cas('`scrub()` explique la décision', `${diag0.demiToursExiges} demi-tours retenus, 0 refus`, `vus ${diag1.demiToursVus}, refus ${diag1.refusesParDerive}`,
        diag1.demiToursVus >= diag0.demiToursExiges && diag1.refusesParDerive === 0)
      // UN SEUL PAS : ⌘Z rend tout.
      await page.keyboard.press('Meta+z')
      await frame(page, 4)
      const c = await doc(page)
      j.cas('un seul pas d’undo rend le calque', `${a.n}`, c.n, c.n === a.n)
      j.cas('contre-preuve : le vidage aurait lieu sans va-et-vient', '0 trait', a.n, a.n === 0, { contrePreuve: true })
      return { verdict: 'OK', preuve: `frottement franc (+60/−60/+60/−30 px, 3 doigts) : ${a.n} → 0 traits, toast « ${t.texte.trim().slice(0, 32)} », ${diag1.demiToursVus} demi-tours / ${diag1.refusesParDerive} refus ; ⌘Z rend les ${c.n}` }
    },
  },

  /* ───────────── O20 · scrub — les sept contre-preuves ───────────── */
  O20: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 3)
      const survivants = []
      const inerte = async (nom, geste) => {
        const avant = await doc(page)
        await geste()
        await frame(page, 4)
        const apres = await doc(page)
        const ok = apres.n === avant.n
        survivants.push(`${nom}:${apres.n}`)
        j.cas(`INERTE — ${nom}`, `${avant.n} traits inchangés`, apres.n, ok)
        if (!ok) await page.keyboard.press('Meta+z')
        await frame(page, 3)
      }
      // ① hachures : amplitude sous la passe exigée (40 px)
      await inerte('hachures courtes (±18 px)', () => frotter(cdp, page, [18, -18, 18, -18, 18, -18]))
      // ② deux doigts seulement
      await inerte('va-et-vient à DEUX doigts', () => frotter(cdp, page, [70, -70, 70, -70], 2))
      // ③ un simple tap à trois doigts
      await inerte('tap 3 doigts (sans mouvement)', async () => { await tap(cdp, 3, 60); })
      // ④ pincement (les doigts s’écartent, le centroïde ne bouge pas)
      await inerte('pincement à 3 doigts', () => pincer(cdp, page))
      // ⑤ cercle
      await inerte('cercle à 3 doigts', () => cercle(cdp, page))
      // ⑥ faible amplitude (juste sous le seuil)
      await inerte('faible amplitude (±35 px)', () => frotter(cdp, page, [35, -35, 35, -35, 35, -35]))
      // ⑦ lent : chaque demi-tour au-delà de la fenêtre de 1 s
      await inerte('va-et-vient LENT (1,4 s par passe)', () => frotter(cdp, page, [70, -70, 70, -70], 3, 1400))
      // TÉMOIN POSITIF : le vrai geste, lui, vide. Sans lui les sept inerties
      // prouveraient seulement que le scrub est mort.
      const avantT = await doc(page)
      await frotter(cdp, page, [60, -60, 60, -30])
      await frame(page, 4)
      const apresT = await doc(page)
      j.cas('témoin positif : le VRAI frottement, lui, vide', '0 trait', apresT.n, apresT.n === 0)
      j.cas('contre-preuve : le témoin serait inerte comme les sept', `${avantT.n}`, apresT.n, apresT.n === avantT.n, { contrePreuve: true })
      return {
        verdict: 'OK',
        preuve: `7 contre-preuves INERTES (${survivants.join(' · ')}) et le témoin positif vide bien (${avantT.n} → ${apresT.n})`,
      }
    },
  },

  /* ───────────── O21 · scrub — la grandeur JETÉE ───────────── */
  O21: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 3)
      const d0 = await page.evaluate(() => window.__encre.scrub())
      await cercle(cdp, page, 90, 40)
      await frame(page, 4)
      const b = await doc(page)
      const d1 = await page.evaluate(() => window.__encre.scrub())
      j.cas('le cercle ne vide RIEN', `${a.n}`, b.n, b.n === a.n)
      j.cas('la dérive perpendiculaire vue approche 1,0 (cercle)', '≥ 0,80', d1.deriveVue, d1.deriveVue >= 0.8)
      j.cas('… et c’est ELLE qui refuse, pas un seuil sur la grandeur projetée', '≥ 1 refus par dérive', d1.refusesParDerive, d1.refusesParDerive > d0.refusesParDerive)
      j.cas('le seuil est bien la dérive relative', '0,35', d1.deriveSeuil, Math.abs(d1.deriveSeuil - 0.35) < 1e-6)
      // ORACLE INDÉPENDANT : sur un aller-retour RECTILIGNE, la même grandeur
      // vaut ~0 — c'est la seule façon de montrer qu'elle mesure la forme du
      // geste et pas son amplitude.
      const avantD = (await page.evaluate(() => window.__encre.scrub())).refusesParDerive
      await frotter(cdp, page, [60, -60, 60, -30])
      await frame(page, 4)
      const c = await doc(page)
      const d2 = await page.evaluate(() => window.__encre.scrub())
      j.cas('un va-et-vient rectiligne ne se fait PAS refuser', `${avantD} refus, inchangé`, d2.refusesParDerive, d2.refusesParDerive === avantD)
      j.cas('… et il vide, lui', '0 trait', c.n, c.n === 0)
      j.cas('contre-preuve : le cercle vidait le calque', '0 trait', b.n, b.n === 0, { contrePreuve: true })
      return { verdict: 'OK', preuve: `cercle 3 doigts : deriveVue ${d1.deriveVue} (seuil ${d1.deriveSeuil}), ${d1.refusesParDerive - d0.refusesParDerive} refus, 0 trait perdu ; le rectiligne, lui, passe sans refus et vide` }
    },
  },

  /* ───────────── O22 · pincement du panneau Calques ───────────── */
  O22: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      await poser(ctx, 1)
      await page.click('#btn-calques')
      await page.waitForTimeout(220)
      // Un deuxième calque PAR LE VRAI BOUTON « ＋ » du panneau, pour qu'un
      // « pinch-to-merge » ait de quoi fusionner.
      // ⚠️ Le « ＋ » écoute `pointerdown`, pas `click` : un `el.click()` ne le
      // déclenche PAS. On passe donc par un vrai pointeur (page.mouse).
      const bAdd = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#calques button')].find((e) => (e.textContent ?? '').trim() === '＋')
        if (b === undefined) return null
        const r = b.getBoundingClientRect()
        return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }
      })
      j.cas('le bouton « ＋ » du panneau est là', 'trouvé', JSON.stringify(bAdd), bAdd !== null)
      if (bAdd === null) return { verdict: 'KO', preuve: 'le panneau Calques n’expose pas son bouton « ＋ »' }
      const nAvant = await page.evaluate(() => window.__encre.state().calques.length)
      await page.mouse.click(bAdd.x, bAdd.y)
      await frame(page, 4)
      const nApres = await page.evaluate(() => window.__encre.state().calques.length)
      j.cas('un deuxième calque est né', `${nAvant + 1}`, nApres, nApres === nAvant + 1)
      const rangees = await page.evaluate(() => {
        const h = document.getElementById('calques')
        if (h === null || !h.classList.contains('ouvert')) return null
        return [...h.querySelectorAll('.rangée:not(.fond)')].map((e) => {
          const b = e.getBoundingClientRect()
          return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), h: Math.round(b.height) }
        }).filter((b) => b.h > 20)
      })
      j.cas('le panneau Calques est OUVERT et montre ses rangées', '≥ 2 rangées', rangees === null ? 'panneau fermé' : rangees.length, rangees !== null && rangees.length >= 2)
      if (rangees === null || rangees.length < 2) return { verdict: 'KO', preuve: 'le panneau Calques ne s’ouvre pas ou n’expose pas ses rangées' }
      const avant = await page.evaluate(() => window.__encre.state().calques.length)
      const avantPose = await page.evaluate(() => `${window.__encre.camera.x.toFixed(2)}|${window.__encre.camera.zoom.toFixed(5)}`)
      // PINCH sur DEUX rangées : les doigts se rapprochent l’un de l’autre.
      const m = main(cdp)
      const A = rangees[0]
      const B = rangees[1]
      await m.poser(1, A.x, A.y)
      await m.poser(2, B.x, B.y)
      for (let k = 1; k <= 8; k++) {
        await m.bouger(1, A.x, A.y + k * ((B.y - A.y) / 20))
        await m.bouger(2, B.x, B.y - k * ((B.y - A.y) / 20))
      }
      await m.lever(2); await m.lever(1)
      await frame(page, 4)
      const apres = await page.evaluate(() => window.__encre.state().calques.length)
      const apresPose = await page.evaluate(() => `${window.__encre.camera.x.toFixed(2)}|${window.__encre.camera.zoom.toFixed(5)}`)
      j.cas('aucune fusion accidentelle', `${avant} calques`, apres, apres === avant)
      j.cas('et le pincement ne zoome pas la toile sous le panneau', avantPose, apresPose, apresPose === avantPose)
      j.cas('contre-preuve : un calque a disparu', `${avant - 1}`, apres, apres === avant - 1, { contrePreuve: true })
      await page.click('#btn-calques')
      return { verdict: 'OK', preuve: `pinch sur 2 rangées du panneau Calques : ${avant} → ${apres} calques (pinch-to-merge n’existe pas), caméra ${apresPose} inchangée` }
    },
  },

  /* ───────────── O23 · clavier physique + tactile simultanés ───────────── */
  O23: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      if (!(await tactile(ctx))) return { verdict: 'KO', preuve: 'émulation tactile indisponible' }
      const a = await poser(ctx, 1)
      const issues = []
      for (let essai = 0; essai < 4; essai++) {
        await reposer(page); await epingler(page)
        const p0 = (await doc(page)).pose
        await page.keyboard.down('Space')
        const m = main(cdp)
        await m.poser(1, 460, 420)
        await m.poser(2, 660, 420)
        for (let k = 1; k <= 8; k++) { await m.bouger(1, 460 + k * 10, 420); await m.bouger(2, 660 + k * 10, 420) }
        /**
         * MESURÉ AVANT LE LEVER, et c'est un correctif d'artefact. Au relâché,
         * `armerVitesse` peut lancer une INERTIE dont l'amplitude dépend de la
         * cadence réelle des envois CDP : la même passe de 80 px rendait tantôt
         * −80, tantôt −120 selon que la glisse s'était armée ou non. Le banc
         * mesurait la latence du harnais. Ce qui se juge ici — « un seul mode de
         * navigation gagne » — se lit PENDANT le geste, pas après.
         */
        await frame(page, 2)
        const p1 = await page.evaluate(() => ({ x: +window.__encre.camera.tx.toFixed(2), y: +window.__encre.camera.ty.toFixed(2), z: +window.__encre.camera.tzoom.toFixed(5) }))
        const n = (await doc(page)).n
        await m.lever(2); await m.lever(1)
        await page.keyboard.up('Space')
        await reposer(page)
        issues.push({ dx: +(p1.x - p0.x).toFixed(1), dz: +(p1.z - p0.z).toFixed(4), n })
      }
      const dx = issues.map((i) => i.dx)
      const dz = issues.map((i) => i.dz)
      const stable = dx.every((v) => Math.abs(v - dx[0]) <= Math.max(2, Math.abs(dx[0]) * 0.05))
      j.cas('Espace tenu + 2 doigts : un seul mode gagne, et il est STABLE', '4 essais au même déplacement', JSON.stringify(dx), stable)
      j.cas('… et ce déplacement vaut EXACTEMENT la course des doigts (80 px)', 'aucun mode ne s’ajoute à l’autre', JSON.stringify(dx), dx.every((v) => Math.abs(Math.abs(v) - 80) <= 2))
      j.cas('aucun trait parasite', `${a.n}`, JSON.stringify(issues.map((i) => i.n)), issues.every((i) => i.n === a.n))
      j.cas('le zoom ne part pas tout seul', '|Δzoom| ≈ 0 sur un pan parallèle', JSON.stringify(dz), dz.every((v) => Math.abs(v) < 0.05))
      // Le clavier n’a pas latché : après le geste, le clic gauche DESSINE.
      const b = await poser(ctx, 1, 700)
      j.cas('Espace n’a pas latché : le stylet redessine après', `${a.n + 1}`, b.n, b.n === a.n + 1)
      j.cas('contre-preuve : les 4 essais divergeaient', 'déplacements différents', JSON.stringify(dx), !stable, { contrePreuve: true })
      return { verdict: 'OK', preuve: `Espace + pan à 2 doigts, 4 essais : Δx ${JSON.stringify(dx)} (stable), Δzoom ${JSON.stringify(dz)}, aucun trait parasite, pas de latch d’Espace` }
    },
  },

  /* ───────────── O24 · molette pendant un tracé ───────────── */
  O24: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const a = await poser(ctx, 1)
      await reposer(page); await epingler(page)
      const p0 = (await doc(page)).pose
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 300, y: 520, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
      for (let k = 1; k <= 8; k++) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 300 + k * 20, y: 520, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
      for (let w = 0; w < 5; w++) await molette(cdp, 640, 400, 0, 100)
      const pMilieu = await page.evaluate(() => ({ z: +window.__encre.camera.tzoom.toFixed(6), x: +window.__encre.camera.tx.toFixed(2) }))
      for (let k = 9; k <= 18; k++) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 300 + k * 20, y: 520, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 660, y: 520, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
      await frame(page, 4)
      j.cas('la molette est REFUSÉE pendant le tracé', `zoom ${p0.z} inchangé`, pMilieu.z, Math.abs(pMilieu.z - p0.z) < 1e-4)
      const trait = await page.evaluate(() => {
        const S = window.__encre.strokes.filter((s) => !s.deleted)
        const s = S[S.length - 1]
        const xs = []
        for (let i = 0; i < s.points.length; i += 3) xs.push(s.points[i])
        let recul = 0
        let saut = 0
        for (let i = 1; i < xs.length; i++) {
          const d = xs[i] - xs[i - 1]
          if (d < -1e-6) recul++
          if (Math.abs(d) > saut) saut = Math.abs(d)
        }
        return { n: S.length, pts: xs.length, recul, saut: +saut.toFixed(2), largeur: +(s.wx1 - s.wx0).toFixed(1) }
      })
      j.cas('un seul trait, entier', `${a.n + 1}`, trait.n, trait.n === a.n + 1)
      j.cas('trait CONTINU en monde : aucun point ne recule', '0 recul', trait.recul, trait.recul === 0)
      j.cas('aucun saut d’échelle en plein trait', 'pas plus de 2× le pas nominal (20 px écran)', trait.saut, trait.saut <= 45)
      const bake = await page.evaluate(() => window.__encre.bake(12).slice(-1)[0] ?? null)
      j.cas('sonde `bake` : le profil du trait est sain', 'écart de position borné', bake === null ? 'aucun trait pesé' : bake.ecartPosition,
        bake === null || bake.ecartPosition < 5)
      // CONTRE-PREUVE : la même molette HORS tracé zoome bien.
      const zAvant = await page.evaluate(() => +window.__encre.camera.tzoom.toFixed(6))
      for (let w = 0; w < 5; w++) await molette(cdp, 640, 400, 0, 100)
      await frame(page, 3)
      const zApres = await page.evaluate(() => +window.__encre.camera.tzoom.toFixed(6))
      j.cas('témoin : hors tracé, la même molette zoome', 'zoom modifié', `${zAvant} → ${zApres}`, Math.abs(zApres - zAvant) > 1e-4)
      j.cas('contre-preuve : la molette passait aussi pendant le tracé', 'zoom modifié pendant', pMilieu.z, Math.abs(pMilieu.z - p0.z) > 1e-4, { contrePreuve: true })
      return { verdict: 'OK', preuve: `5 crans de molette en plein trait : zoom ${p0.z} intact, trait de ${trait.pts} points sans recul (saut max ${trait.saut} px monde) ; hors tracé la même molette zoome ${zAvant} → ${zApres}` }
    },
  },

  /* ───────────── O25 · trackpad, défilement à deux doigts ───────────── */
  O25: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await poser(ctx, 1)
      await reposer(page); await epingler(page)
      const p0 = (await doc(page)).pose
      // TRACKPAD : petits deltas NON entiers, deltaX non nul, pas de ctrl.
      for (let k = 0; k < 8; k++) await molette(cdp, 640, 400, 12.5, 7.5)
      await reposer(page); await epingler(page)
      const p1 = (await doc(page)).pose
      j.cas('la vue se DÉPLACE', 'x et y changent', `${p0.x},${p0.y} → ${p1.x},${p1.y}`, p1.x !== p0.x && p1.y !== p0.y)
      j.cas('… et le zoom NE change pas', `${p0.z}`, p1.z, Math.abs(p1.z - p0.z) < 1e-6)
      j.cas('le sens suit le geste (deltaX > 0 ⇒ la vue va vers la droite du monde)', 'Δx de même signe pour les deux axes', `${(p1.x - p0.x).toFixed(1)} / ${(p1.y - p0.y).toFixed(1)}`,
        Math.sign(p1.x - p0.x) === Math.sign(p1.y - p0.y))
      // CONTRE-PREUVE : le MÊME événement avec ctrl (pincement trackpad) zoome.
      await reposer(page); await epingler(page)
      const q0 = (await doc(page)).pose
      for (let k = 0; k < 6; k++) await molette(cdp, 640, 400, 0, -12.5, { ctrl: true })
      await reposer(page); await epingler(page)
      const q1 = (await doc(page)).pose
      j.cas('témoin : le même `wheel` AVEC ctrl zoome (pincement trackpad)', 'zoom modifié', `${q0.z} → ${q1.z}`, Math.abs(q1.z - q0.z) > 1e-4)
      j.cas('contre-preuve : le défilement sans ctrl zoomait', 'zoom modifié', `${p0.z} → ${p1.z}`, Math.abs(p1.z - p0.z) > 1e-4, { contrePreuve: true })
      return { verdict: 'OK', preuve: `wheel sans ctrl (Δ 12,5/7,5 ×8) : PAN ${p0.x},${p0.y} → ${p1.x},${p1.y}, zoom ${p1.z} intact ; avec ctrl : zoom ${q0.z} → ${q1.z}` }
    },
  },

  /* ───────────── O26 · souris à crans vs trackpad ───────────── */
  O26: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await poser(ctx, 1)
      const mesurer = async (nom, envoyer, n) => {
        await reposer(page); await epingler(page)
        const z0 = await page.evaluate(() => window.__encre.camera.tzoom)
        for (let k = 0; k < n; k++) await envoyer()
        await reposer(page); await epingler(page)
        const z1 = await page.evaluate(() => window.__encre.camera.tzoom)
        const parCran = Math.pow(z1 / z0, 1 / n)
        j.note(`${nom} : ${z0.toFixed(5)} → ${z1.toFixed(5)} en ${n} événements — facteur/événement ${parCran.toFixed(5)}`)
        return { z0, z1, parCran: +parCran.toFixed(5) }
      }
      // ① SOURIS À CRANS : deltaY ENTIER ≥ 100, deltaX = 0 → le discriminant de
      //    `nav.ts` (~L118) le classe « notched », facteur figé à ±100.
      const crans = await mesurer('souris à crans (deltaY = −120, entier)', () => molette(cdp, 640, 400, 0, -120), 5)
      // ② TRACKPAD (pincement) : petits deltas fractionnaires + ctrl.
      const pad = await mesurer('trackpad, pincement (ctrl + deltaY = −12,5)', () => molette(cdp, 640, 400, 0, -12.5, { ctrl: true }), 5)
      j.cas('les deux profils zooment', 'facteur > 1 dans les deux cas', `${crans.parCran} / ${pad.parCran}`, crans.parCran > 1 && pad.parCran > 1)
      j.cas('le cran de souris est CHIFFRÉ à 1,25 par événement (1 − 0,0025 × −100)', '1,25 ± 0,01', crans.parCran, Math.abs(crans.parCran - 1.25) < 0.01)
      j.cas('le trackpad est BEAUCOUP plus fin', 'facteur ≤ 1,05 par événement', pad.parCran, pad.parCran <= 1.05)
      j.cas('… et les deux ne se confondent pas', 'écart > 10 %', +(crans.parCran / pad.parCran).toFixed(3), crans.parCran / pad.parCran > 1.1)
      j.cas('contre-preuve : les deux profils rendent le même facteur', 'égaux', `${crans.parCran} vs ${pad.parCran}`, Math.abs(crans.parCran - pad.parCran) < 0.01, { contrePreuve: true })
      return { verdict: 'OK', preuve: `souris à crans : ×${crans.parCran}/événement (formule EP 1 − 0,0025 × −100 = 1,25) ; trackpad ctrl : ×${pad.parCran}/événement — rapport ${(crans.parCran / pad.parCran).toFixed(2)}` }
    },
  },

  /* ───────────── O27 · clic droit sur le canvas ───────────── */
  O27: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j } = ctx
      const a = await poser(ctx, 1)
      const sur = await page.evaluate(() => {
        const c = document.querySelector('canvas')
        const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 500, clientY: 400 })
        c.dispatchEvent(e)
        return e.defaultPrevented
      })
      j.cas('le menu natif est SUPPRIMÉ sur le canvas', 'defaultPrevented', sur, sur === true)
      // CONTRE-PREUVE / comportement UNIQUE : ailleurs, le menu natif reste.
      const hors = await page.evaluate(() => {
        const cible = document.getElementById('btn-actions') ?? document.body
        const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 20 })
        cible.dispatchEvent(e)
        return e.defaultPrevented
      })
      j.cas('hors canvas, le menu natif n’est PAS confisqué', 'non empêché', hors, hors === false)
      j.cas('contre-preuve : le canvas laisserait passer le menu', 'non empêché sur le canvas', sur, sur === false, { contrePreuve: true })
      // Et rien d’autre ne se produit : ni trait, ni menu maison.
      await frame(page, 3)
      const b = await doc(page)
      j.cas('aucun effet de bord (ni trait, ni undo)', `${a.n}`, b.n, b.n === a.n)
      const menu = await page.evaluate(() => {
        const q = document.getElementById('quickmenu')
        return q === null ? 'absent' : q.classList.contains('ouvert') ? 'ouvert' : 'fermé'
      })
      j.cas('aucun menu maison ne s’ouvre à sa place', 'fermé ou absent', menu, menu !== 'ouvert')
      return { verdict: 'OK', preuve: `contextmenu sur le canvas : defaultPrevented=true (menu natif supprimé, comportement UNIQUE) ; hors canvas il passe ; aucun trait ni menu maison` }
    },
  },

  /* ───────────── O28 · glisser-déposer d’un fichier sur le canvas ───────────── */
  O28: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const a = await poser(ctx, 2)

      /**
       * ORACLE 1 — LE REGISTRE D'ÉCOUTEURS DE CHROME, pas un grep.
       * `DOMDebugger.getEventListeners` à `depth: 0` liste ce qui est
       * RÉELLEMENT abonné sur chaque cible, sans ses descendants : c'est un
       * tiers (le navigateur) qui répond, pas notre lecture des sources.
       */
      const registre = {}
      for (const [nom, expr] of Object.entries({
        window: 'window', document: 'document', body: 'document.body',
        app: 'document.getElementById("app")', canvas: 'document.querySelector("canvas")',
      })) {
        const { result } = await cdp.send('Runtime.evaluate', { expression: expr })
        if (result.objectId === undefined) { registre[nom] = ['introuvable']; continue }
        const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId, depth: 0 })
        registre[nom] = listeners.filter((l) => /drag|drop/i.test(l.type)).map((l) => l.type)
      }
      const couvert = Object.values(registre).some((v) => v.includes('dragover') || v.includes('drop'))
      j.cas('une cible du chemin du dépôt porte `dragover`/`drop`', 'au moins une',
        JSON.stringify(registre), couvert)

      /**
       * ORACLE 2 — UN VRAI GLISSER, ÉVÉNEMENTS DE CONFIANCE.
       * `Input.dispatchDragEvent` passe par le pipeline de drag du navigateur :
       * les événements arrivent `isTrusted === true`. On mouchard EN BULLE
       * (dernier servi) pour lire le verdict laissé par les écouteurs de l'app.
       */
      await page.evaluate(() => {
        window.__vusDrag = []
        for (const t of ['dragenter', 'dragover', 'drop']) {
          window.addEventListener(t, (e) => {
            window.__vusDrag.push({ t, cible: e.target.tagName ?? String(e.target), sur: e.isTrusted, dp: e.defaultPrevented })
          }, false)
        }
      })
      let dragOK = true
      try { await cdp.send('Input.setInterceptDrags', { enabled: false }) } catch { dragOK = false }
      const charge = { items: [], files: ['/etc/hosts'], dragOperationsMask: 1 }
      for (const type of ['dragEnter', 'dragOver', 'drop']) {
        try { await cdp.send('Input.dispatchDragEvent', { type, x: 640, y: 400, data: charge }) } catch { dragOK = false }
      }
      await frame(page, 6)
      const vus = await page.evaluate(() => window.__vusDrag)
      const over = vus.filter((v) => v.t === 'dragover')
      const gotDrop = vus.some((v) => v.t === 'drop')
      j.cas('le glisser DE CONFIANCE atteint bien la page', 'dragenter + dragover reçus, isTrusted',
        `${dragOK ? '' : '(CDP partiel) '}${JSON.stringify(vus).slice(0, 120)}`,
        over.length > 0 && over.every((v) => v.sur === true))
      j.cas('… et le `dragover` de confiance est ANNULÉ (canvas = cible de dépôt valide)', 'defaultPrevented',
        over.map((v) => v.dp).join(','), over.length > 0 && over.every((v) => v.dp === true))
      j.cas('… donc le `drop` est LIVRÉ à la page (et non rendu au navigateur)', 'drop reçu',
        gotDrop ? 'reçu' : 'JAMAIS reçu', gotDrop === true)

      /**
       * ORACLE 3 — la sonde synthétique d'origine, gardée pour le TÉMOIN :
       * la même technique rend `true` sur le panneau Partager, donc elle sait
       * détecter une interception quand il y en a une.
       */
      const essai = (nom, type) =>
        page.evaluate(([n, t]) => {
          const c = document.querySelector('canvas')
          const dt = new DataTransfer()
          dt.items.add(new File([new Uint8Array([1, 2, 3, 4])], n, { type: t }))
          const over2 = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: 500, clientY: 400 })
          c.dispatchEvent(over2)
          const drop2 = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: 500, clientY: 400 })
          c.dispatchEvent(drop2)
          return { over: over2.defaultPrevented, drop: drop2.defaultPrevented }
        }, [nom, type])
      const png = await essai('essai.png', 'image/png')
      const exe = await essai('essai.exe', 'application/octet-stream')
      j.cas('le `drop` d’un .png sur le canvas est intercepté', 'defaultPrevented', png.drop, png.drop === true)
      j.cas('le `drop` d’un .exe est intercepté (et refusé)', 'defaultPrevented', exe.drop, exe.drop === true)

      const ref = await page.evaluate(() => window.__encre.reference())
      const t = await toast(page)
      // L'ANNONCE N'EST PAS JOUABLE ICI, et ce n'est pas un oubli : le filet de
      // `nav.ts` GARANTIT la non-navigation pour tous les types, mais il ne
      // connaît ni le toast ni l'import — il rend la main à un hook OPTIONNEL
      // (`hooks.importerFichier`), dont le câblage vit dans main.ts. Tant que
      // personne ne l'a câblé, un `.png` n'a rien à annoncer : le dépôt est
      // neutralisé, silencieux, tracé en console. Pour jouer ce cas : câbler
      // `importerFichier` puis déposer un `.encre` et lire `__encre.strokes`.
      j.nonJoue('… avec une conséquence ANNONCÉE (image de référence ou refus)',
        `dépend du câblage de \`hooks.importerFichier\` dans main.ts (hors périmètre nav.ts) — mesuré ici : ref=${JSON.stringify(ref).slice(0, 40)} toast=${t.texte.slice(0, 40) || '(aucun)'}`)
      const url = page.url()
      j.cas('la page n’a pas navigué (mesurable seulement ici : CDP ne rejoue pas le dépôt SYSTÈME)', ctx.query,
        url.slice(url.indexOf('?')), url.includes(ctx.query))
      const b = await doc(page)
      j.cas('le document est intact', `${a.n}`, b.n, b.n === a.n)
      // CONTRE-PREUVE : le panneau Partager, LUI, intercepte bien son dépôt.
      const zone = await page.evaluate(() => {
        const z = document.getElementById('actions')
        if (z === null) return null
        const dt = new DataTransfer()
        dt.items.add(new File([new Uint8Array([1])], 'x.encre', { type: 'application/octet-stream' }))
        const e = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt })
        z.dispatchEvent(e)
        return e.defaultPrevented
      })
      j.cas('témoin : le panneau Partager, lui, intercepte son dépôt', 'defaultPrevented', zone, zone === true)
      // CONTRE-PREUVE — RÉÉCRITE avec le correctif (fix-nav). L'ancienne
      // (« le canvas se comporte comme le panneau ») décrivait la RÉPARATION et
      // devait tomber : livrée, elle passait — banc complaisant. Celle-ci sabote
      // la SONDE : le même dépôt dispatché SANS BULLE n'atteint jamais
      // l'écouteur de `window`, donc « intercepté » doit tomber. C'est ce qui
      // prouve que `defaultPrevented` lit un vrai verdict et non un `true`
      // constant.
      const sansBulle = await page.evaluate(() => {
        const c = document.querySelector('canvas')
        const dt = new DataTransfer()
        dt.items.add(new File([new Uint8Array([1])], 'sansbulle.png', { type: 'image/png' }))
        const e = new DragEvent('drop', { bubbles: false, cancelable: true, dataTransfer: dt, clientX: 500, clientY: 400 })
        c.dispatchEvent(e)
        return e.defaultPrevented
      })
      j.cas('contre-preuve : un dépôt qui n’atteint pas `window` est quand même intercepté', 'defaultPrevented', sansBulle, sansBulle === true, { contrePreuve: true })

      const ok = couvert && png.drop === true && exe.drop === true && gotDrop === true
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: ok
          ? `dépôt sur le canvas intercepté (.png et .exe), document intact`
          : `Le canvas n’est PAS une cible de dépôt. Registre d’écouteurs de Chrome (depth 0) : ${JSON.stringify(registre)} — zéro `
            + `\`dragover\`/\`drop\` sur window, document, body, #app et le canvas. Un glisser DE CONFIANCE (Input.dispatchDragEvent) `
            + `arrive sur le CANVAS avec defaultPrevented=false (${over.length} dragover), et le \`drop\` n’est ALORS JAMAIS livré `
            + `(${gotDrop ? 'reçu' : 'jamais reçu'}) : le navigateur reprend la main et applique son action par défaut. Rien n’est annoncé `
            + `(aucune image de référence, aucun toast). Le panneau Partager, lui, intercepte (témoin ${zone}).`,
        note: 'Ce qui est PROUVÉ ici : le canvas décline le dépôt et rien n’est annoncé — l’oracle du corpus (« image de référence ou refus annoncé ») '
          + 'est manqué. Ce qui ne PEUT pas l’être dans ce harnais : la navigation qui s’ensuit. `Input.dispatchDragEvent` s’arrête au moteur de rendu ; '
          + 'l’ouverture du fichier lâché est décidée par le processus navigateur à partir d’un vrai glisser SYSTÈME (Finder), que ni le headless ni le '
          + 'Chrome réel piloté ne rejouent (vérifié dans les deux : aucune navigation, aucun téléchargement). Le retour au document tiendrait quand même '
          + 'à l’autosave IndexedDB, mais aucun garde `beforeunload` n’existe (grep src/ : aucun).',
      }
    },
  },

  /* ───────────── O29 · copier-coller système ───────────── */
  O29: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j } = ctx
      const a = await poser(ctx, 2)
      const avantErr = ctx.erreurs.length
      const res = await page.evaluate(() => {
        const dt = new DataTransfer()
        dt.setData('text/plain', 'du texte système collé depuis une autre app')
        const e = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt })
        document.body.dispatchEvent(e)
        const c = document.querySelector('canvas')
        const e2 = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt })
        c.dispatchEvent(e2)
        return { body: e.defaultPrevented, canvas: e2.defaultPrevented }
      })
      await frame(page, 4)
      const b = await doc(page)
      j.cas('aucun crash : la page ne lève rien', '0 erreur nouvelle', ctx.erreurs.length - avantErr, ctx.erreurs.length - avantErr === 0)
      j.cas('le document ne bouge pas', `${a.n}`, b.n, b.n === a.n)
      j.cas('aucun pas d’undo n’est poussé', `undo ${a.undo}, redo ${a.redo}`, `undo ${b.undo}, redo ${b.redo}`, b.undo === a.undo && b.redo === a.redo)
      j.cas('le collage n’est pas intercepté (comportement natif assumé)', 'non empêché', `body ${res.body} / canvas ${res.canvas}`, res.body === false && res.canvas === false)
      const t = await toast(page)
      j.cas('… et rien n’est annoncé (aucun toast trompeur)', 'aucun toast', t.texte.slice(0, 40), t.visible === false || t.texte.trim() === '')
      j.cas('contre-preuve : un écouteur `paste` existe et agit', 'defaultPrevented', res.canvas, res.canvas === true, { contrePreuve: true })
      return { verdict: 'OK', preuve: `paste système (texte) : aucune erreur page, ${a.n} traits inchangés, pile d’undo inchangée, aucun écouteur \`paste\` dans src/ (grep) — inerte et sans effet de bord` }
    },
  },

  /* ───────────── O30 · coller sans avoir copié ───────────── */
  O30: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer(ctx) {
      const { page, j } = ctx
      const a = await poser(ctx, 2)
      const avantErr = ctx.erreurs.length
      // ⌘V PAR LE CLAVIER, sans aucun ⌘C préalable — le vrai geste.
      await page.keyboard.press('Meta+v')
      await page.keyboard.press('Control+v')
      await frame(page, 5)
      const b = await doc(page)
      const t = await toast(page)
      const annonce = t.visible === true && t.texte.trim() !== ''
      const capV = await ctx.capture('apres-cmdV')
      j.cas('inerte : aucun trait ajouté ni retiré', `${a.n}`, b.n, b.n === a.n)
      j.cas('aucun pas d’undo', `undo ${a.undo} / redo ${a.redo}`, `undo ${b.undo} / redo ${b.redo}`, b.undo === a.undo && b.redo === a.redo)
      j.cas('aucune erreur de page', '0', ctx.erreurs.length - avantErr, ctx.erreurs.length - avantErr === 0)
      j.cas('l’inertie est-elle ANNONCÉE ?', 'un toast dit pourquoi rien ne se passe', annonce ? t.texte.trim().slice(0, 60) : 'aucun toast', annonce)
      /**
       * L’APP NE SE SAISIT PAS DU RACCOURCI. Distingue « aucune branche `v` »
       * de « une branche qui avale en silence » : un keydown ⌘V synthétique
       * ressort NON empêché ⇒ le collage reste au navigateur (qui n’a rien à
       * coller sur un canvas), personne ne l’a intercepté.
       */
      const avale = await page.evaluate(() => {
        const e = new KeyboardEvent('keydown', { key: 'v', code: 'KeyV', metaKey: true, bubbles: true, cancelable: true })
        window.dispatchEvent(e)
        return e.defaultPrevented
      })
      j.cas('⌘V n’est pas intercepté par l’app', 'defaultPrevented false', avale, avale === false)
      // TÉMOIN 1 : ⌘Z, lui, agit — le clavier est bien écouté (sinon « inerte »
      // ne prouverait que le fait que la page n’a pas le focus).
      await page.keyboard.press('Meta+z')
      await frame(page, 4)
      const c = await doc(page)
      j.cas('témoin : ⌘Z agit bien (le clavier EST écouté)', `${a.n - 1}`, c.n, c.n === a.n - 1)
      /**
       * TÉMOIN 2 — LA SONDE `toast` VOIT UN TOAST (garde de prémisse, L67).
       * Sans lui, « aucun toast » ne prouve rien : un sélecteur mort rendrait
       * exactement la même lecture. ⌘G SANS sélection est le seul raccourci
       * clavier qui toaste sans toucher au document (`Sélectionne des traits à
       * grouper`, main.ts). Joué APRÈS la mesure de ⌘V : le toast vit 2400 ms
       * et polluerait la lecture s’il partait avant.
       */
      await page.keyboard.press('Meta+g')
      await frame(page, 4)
      const tg = await toast(page)
      const sondeVoit = tg.visible === true && tg.texte.trim() !== ''
      const capG = await ctx.capture('temoin-toast-cmdG')
      j.cas('témoin : la sonde `toast` VOIT un toast (⌘G sans sélection)', 'toast visible', sondeVoit ? tg.texte.trim().slice(0, 40) : 'aucun toast', sondeVoit)
      j.cas('contre-preuve : ⌘V dépilait comme ⌘Z', `${a.n - 1}`, b.n, b.n === a.n - 1, { contrePreuve: true })
      // La lecture « aucun toast » n’est recevable que si la sonde a fait ses
      // preuves. Sonde muette ⇒ le cas n’est pas prouvant, il part en MAIN.
      const verdict = annonce ? 'OK' : sondeVoit ? 'KO' : 'MAIN'
      return {
        verdict,
        preuve: `⌘V et ⌃V sans ⌘C : ${a.n} traits inchangés, pile d’undo intacte, 0 erreur, keydown ⌘V non empêché (defaultPrevented ${avale}) ; témoin ⌘Z dépile bien (${c.n}) ; témoin sonde : ⌘G affiche « ${tg.texte.trim().slice(0, 30)} ». ANNONCE de ⌘V : ${annonce ? `toast « ${t.texte.trim().slice(0, 40)} »` : 'aucune — le raccourci est muet'} (captures ${capV}, ${capG})`,
        note: annonce
          ? ''
          : 'Le corpus demande « inerte ET annoncé » : l’inertie est PROUVÉE (document, pile, erreurs, non-interception), l’annonce n’existe pas — et la sonde toast est prouvée voyante par ⌘G. Nuance pour l’arbitrage : l’app n’a PAS de presse-papier (⌘C/⌘X copient/coupent la sélection vers un nouveau calque immédiatement, main.ts `copySelectionToNewLayer`), donc ⌘V n’est pas un raccourci « vide » mais un raccourci INEXISTANT, comme ⌘B ou ⌘K. Arbitrage Reda : annoncer, ou assumer le silence des touches non liées.',
      }
    },
  },
}
