/**
 * BANC DE LA PREMIÈRE FRAME DU TRAIT (constat A76) — le ruban vif est-il
 * DESSINÉ dès la frame du posé, quelle que soit la brosse du trait d'avant ?
 *
 * ═══ LE DÉFAUT ═══
 *
 * Pixi met en lot (batcher) tout mesh sans shader de ≤ 100 sommets
 * (`Mesh.batched`), et `MeshPipe` range cette décision dans un cache
 * (`meshData.batched`) que seul `validateRenderable` rafraîchit. Or
 * `RenderGroupSystem` saute cette validation sur toute frame où la structure du
 * groupe a changé — le `visible` du ruban bascule à chaque posé —, et
 * `validateRenderables` s'arrête au PREMIER renderable qui demande une
 * reconstruction (un `Graphics` en lot vidé dans la frame en est un). Après un
 * tap LISSE (en lot), le trait GRAINÉ suivant pose le shader de grain et le
 * pipe relit le `batched` du tap : le lot dessine le ruban SANS son shader —
 * texture blanche × teinte blanche = 255,255,255 sur le papier 247,245,240.
 * Mesuré sur HEAD (67c8fb9) : blanc dès la 1re frame, et tant que le cache
 * n'est pas revalidé — selon l'ordre de la file, jusqu'au relâché.
 *
 * ═══ CE QU'IL PROUVE ═══
 *
 *  (A) Après un tap lisse (≤ 100 sommets, sans shader : la condition du lot),
 *      chaque brosse GRAINÉE d'usine dessine son ruban dès la frame du posé —
 *      aucun pixel blanc pur, de l'encre — aux frames 1 à 3 pointe IMMOBILE,
 *      puis aux frames 4 et 5 après un mouvement ; au stylet, à la souris et au
 *      doigt. Et l'inverse (tap grainé → trait lisse). Sur chaque frame, le
 *      cache du pipe dit la vérité (`meshData.batched === mesh.batched`) : c'est
 *      la CAUSE, asserted à côté du symptôme.
 *  (G) La GOMME vive après un tap lisse creuse dès la 1re frame (son état teste
 *      la profondeur : `Mesh.batched` l'exclut du lot par construction).
 *  (S) Les RÉPLIQUES de symétrie (même géométrie que le ruban) : même preuve
 *      que (A) sur le reflet.
 *  (D) DENSE (`?seed=8000`) et `?legacy=1` : le cas nominal de (A).
 *  (P) PIXEL : le chemin hors lot rend EXACTEMENT les pixels du chemin en lot
 *      pour le ruban — même géométrie, même frame, les deux chemins basculés
 *      dans la page (tap, trait court, trait long), au bit. Avec des répliques
 *      (transformées sur le CPU en lot, sur le GPU hors lot), au plus un
 *      échantillon MSAA d'arête bascule, sur ≤ 8 px (mesuré : 0 à 2 px). C'est
 *      la preuve que le correctif ne change rien d'autre que la frame blanche.
 *
 * CONTRE-PREUVES : un cache PÉRIMÉ forcé à la main (l'état exact du défaut)
 * doit faire tomber la sonde de (A) ; une teinte décalée d'un niveau doit faire
 * tomber le comparateur de (P) ; le TÉMOIN (`ENCRE_URL_TEMOIN`, l'arbre
 * d'avant) doit tomber sur (A) — sans témoin, ce cas est NON JOUÉ (code 3).
 *
 *     ENCRE_URL=http://localhost:52xx [ENCRE_URL_TEMOIN=…] npm run banc:premiere-frame
 */

import { frame, geste, jouer, outilCourant, ouvrir, refermerApresTuile } from './harnais.mjs'
import { recharger } from './pilote.mjs'

const BASE = process.env.ENCRE_URL
if (!BASE) throw new Error('ENCRE_URL obligatoire (jamais 5173 ni 4180)')
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const W = 1000
const H = 700
/** « Encre » = luminance < 200 (papier 247,245,240 ≈ 245). « Blanc » = les trois
 * canaux ≥ 252 : rien dans la scène n'est plus clair que le papier, sauf le
 * défaut (255,255,255). */
const LUMA_ENCRE = 200
const BLANC = 252
const R = 12

const LISSES = ['Traceur technique', 'Stylo (p)', 'Stylo technique (t)']
/** Les brosses GRAINÉES d'usine (`defGrain` > 0, `src/tools.ts`) — les huit. */
const GRAINEES = ['Crayon sec', 'Crayon gras', 'Fusain', 'Stylo bille', 'Marqueur', 'Feutre à pointe souple', 'Pinceau souple', 'Pinceau sec']

/* ───────────────────────── instruments ───────────────────────── */

async function brosse(page, titre) {
  const ouverte = () => page.evaluate(() => {
    const e = document.querySelector('#brosses')
    return e !== null && e.getBoundingClientRect().width > 0
  })
  for (let i = 0; i < 3 && !(await ouverte()); i++) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  const avant = await outilCourant(page)
  await page.click(`#brosses .grille button[title="${titre}"]`)
  await page.waitForTimeout(80)
  // UI-2 : la tuile ACTIVE ouvre le Studio PLEIN ÉCRAN — Échap le referme.
  await refermerApresTuile(page, avant)
  await page.waitForTimeout(120)
  await frame(page, 2)
}

/**
 * UNE frame pilotée (`t`), ou une passe `compose` + `render` sans frame (sans
 * `t` : le tampon d'une tâche neuve est déjà composé, donc vide — il faut le
 * repeindre pour le lire), puis la fenêtre (2R+1)² autour de (cx, cy) lue au
 * tampon dans la MÊME tâche.
 *
 * Et L'ORACLE de la frame : la même passe rejouée aussitôt avec le cache du
 * pipe forcé à la VÉRITÉ (`meshData.batched = Mesh.batched` pour chaque mesh qui
 * porte la géométrie du ruban — `stack.live` ou `stack.liveErase`, répliques
 * comprises), relue, puis le cache RENDU à sa valeur pour que la frame suivante
 * reste celle de l'arbre mesuré. `ecart` = pixels où l'écran diffère de ce que
 * l'état du mesh demande ; un ruban légitimement vide (le fuseau de départ d'un
 * trait d'un seul point) y vaut 0 comme ailleurs.
 */
const lire = (page, cx, cy, o = {}) => page.evaluate(([cx, cy, R, BLANC, LUMA, o]) => {
  const E = window.__encre
  const gl = E.gl
  const passe = () => {
    E.stack.compose(E.camera)
    E.app.render()
  }
  if (o.t !== undefined) E.app.ticker.update(o.t)
  else passe()
  const dpr = gl.drawingBufferWidth / E.app.renderer.screen.width
  const w = Math.round((2 * R + 1) * dpr)
  const fenetre = () => {
    const px = new Uint8Array(w * w * 4)
    gl.readPixels(Math.round((cx - R) * dpr), Math.round(gl.drawingBufferHeight - (cy + R + 1) * dpr), w, w, gl.RGBA, gl.UNSIGNED_BYTE, px)
    return px
  }
  const px = fenetre()
  let blanc = 0
  let encre = 0
  for (let i = 0; i < px.length; i += 4) {
    if (px[i] >= BLANC && px[i + 1] >= BLANC && px[i + 2] >= BLANC) blanc++
    if (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] < LUMA) encre++
  }
  const uid = E.app.renderer.uid
  const src = o.gomme ? E.stack.liveErase : E.stack.live
  // En COMPOSITE (dès qu'une gomme pixel a été posée, leçon n°52), la racine
  // du calque n'est plus sous le `stage` : elle est rendue à part, dans SON
  // groupe de rendu. On parcourt donc aussi la racine du ruban.
  let racine = src
  while (racine.parent !== null) racine = racine.parent
  const meshes = []
  const pile = racine === E.app.stage ? [E.app.stage] : [E.app.stage, racine]
  while (pile.length > 0) {
    const n = pile.pop()
    if (n.geometry !== undefined && n.geometry === src.geometry && n.visible && n.parent !== null) meshes.push(n)
    if (n.children) pile.push(...n.children)
  }
  const salir = () => {
    E.app.stage.renderGroup.structureDidChange = true
    for (const m of meshes) if (m.parentRenderGroup) m.parentRenderGroup.structureDidChange = true
  }
  const caches = meshes.map((m) => m._gpuData?.[uid]?.meshData ?? null)
  const incoherents = meshes.filter((m, i) => caches[i] !== null && caches[i].batched !== m.batched).length
  let ecart = 0
  let encreOracle = encre
  if (o.t !== undefined) {
    const avant = caches.map((c) => c?.batched)
    meshes.forEach((m, i) => { if (caches[i] !== null) caches[i].batched = m.batched })
    salir()
    passe()
    const vrai = fenetre()
    encreOracle = 0
    for (let i = 0; i < px.length; i += 4) {
      if (px[i] !== vrai[i] || px[i + 1] !== vrai[i + 1] || px[i + 2] !== vrai[i + 2]) ecart++
      if (0.299 * vrai[i] + 0.587 * vrai[i + 1] + 0.114 * vrai[i + 2] < LUMA) encreOracle++
    }
    caches.forEach((c, i) => { if (c !== null) c.batched = avant[i] })
    salir()
  }
  return {
    blanc, encre, encreOracle, ecart, incoherents, montes: meshes.length,
    sommets: src.geometry.positions.length / 2,
    shader: src.shader === null ? 'std' : 'maison',
  }
}, [cx, cy, R, BLANC, LUMA_ENCRE, o])

/** Le décor CDP d'un pointeur : souris, stylet ou doigt. */
function pointeur(cdp, type) {
  if (type === 'touch') {
    return {
      poser: (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1, force: 0.6 }] }),
      bouger: (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1, force: 0.6 }] }),
      lever: () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
      tap: async (x, y) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1, force: 0.5 }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 1, y, id: 1, force: 0.5 }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      },
    }
  }
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: type }
  let dernier = [0, 0]
  return {
    poser: (x, y) => { dernier = [x, y]; return cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x, y, force: 0.6 }) },
    bouger: (x, y) => { dernier = [x, y]; return cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x, y, force: 0.6 }) },
    lever: () => cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: dernier[0], y: dernier[1], force: 0 }),
    tap: (x, y) => geste(cdp, [[x, y, 0.5], [x + 1, y, 0.5]], { type }),
  }
}

/**
 * LE SCÉNARIO DU CONSTAT : tap de `avant` à (tx, ty), puis posé de `apres` à
 * (x, y) en frames pilotées — 3 frames pointe immobile, puis 2 frames après un
 * mouvement de 6 px. Rend la prémisse (le tap est-il dans la condition visée ?)
 * et les 5 lectures (au point du posé, ou au reflet `miroir` s'il est donné).
 */
async function poseApresTap(page, cdp, { avant, apres, type, tx, ty, x, y, gomme = false, miroir = null, saboter = false }) {
  const p = pointeur(cdp, type)
  await brosse(page, avant)
  // Le tap, en frames RÉELLES. Son ruban garde sa dernière géométrie et son
  // shader après le relâché : c'est l'état que le posé suivant hérite.
  const n0 = await page.evaluate(() => window.__encre.strokes.length)
  await p.tap(tx, ty)
  await frame(page, 4)
  const tap = await page.evaluate((n0) => {
    const E = window.__encre
    return {
      pose: E.strokes.length > n0,
      sommets: E.stack.live.geometry.positions.length / 2,
      shader: E.stack.live.shader === null ? 'std' : 'maison',
    }
  }, n0)
  if (gomme) {
    await page.click('#btn-gomme')
    await page.waitForTimeout(120)
    await frame(page, 2)
  } else {
    await brosse(page, apres)
  }
  const ox = miroir === null ? x : miroir(x)
  const avantPose = await lire(page, ox, y)
  await page.evaluate(() => window.__encre.app.ticker.stop())
  let t = await page.evaluate(() => performance.now())
  const frames = []
  try {
    await p.poser(x, y)
    if (saboter) {
      // CONTRE-PREUVE : l'état EXACT du défaut, forcé à la main — le cache du
      // pipe dit « en lot » pendant que le ruban porte son shader de grain.
      await page.evaluate((t) => {
        const E = window.__encre
        E.app.ticker.update(t)
        const md = E.stack.live._gpuData[E.app.renderer.uid].meshData
        md.batched = true
        E.stack.live.parentRenderGroup.structureDidChange = true
      }, t += 16.7)
    }
    for (let k = 1; k <= 3; k++) frames.push(await lire(page, ox, y, { t: t += 16.7, gomme }))
    await p.bouger(x + 6, y + 1)
    for (let k = 4; k <= 5; k++) frames.push(await lire(page, ox + (miroir === null ? 3 : -3), y, { t: t += 16.7, gomme }))
  } finally {
    await page.evaluate(() => window.__encre.app.ticker.start())
    await p.lever()
    await frame(page, 4)
  }
  return { tap, avantPose, frames }
}

/** Par frame : pixels blancs purs · pixels où l'écran diffère de l'oracle · pixels d'encre. */
const resume = (fs) => fs.map((f) => `${f.blanc}b/${f.ecart}≠/${f.encre}e`).join(' ')
/** La frame est JUSTE : rien de blanc, et l'écran est ce que l'état du mesh demande. */
const juste = (f) => f.blanc === 0 && f.ecart === 0
/** Le ruban est visible une fois la pointe en mouvement (frames 4-5) — lu sur
 * l'ORACLE, pas sur l'écran, pour que la prémisse ne dépende pas du défaut
 * mesuré : sans elle, « juste » pourrait l'être sur une fenêtre où rien n'est
 * dessiné. */
const visible = (fs) => fs.slice(3).every((f) => f.encreOracle > 0)

/* ───────────────────────── le banc ───────────────────────── */

async function sectionA(j, base, { temoin = false } = {}) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H, base })
  try {
    await recharger(page, { query: '?seed=1' })
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    const combos = [
      ...GRAINEES.map((g) => ({ avant: 'Traceur technique', apres: g, type: 'pen' })),
      { avant: 'Stylo (p)', apres: 'Fusain', type: 'pen' },
      { avant: 'Traceur technique', apres: 'Fusain', type: 'mouse' },
      { avant: 'Stylo technique (t)', apres: 'Stylo bille', type: 'mouse' },
      { avant: 'Traceur technique', apres: 'Fusain', type: 'touch' },
      // L'INVERSE : tap grainé, puis trait lisse.
      { avant: 'Fusain', apres: 'Stylo (p)', type: 'pen', inverse: true },
      { avant: 'Fusain', apres: 'Traceur technique', type: 'pen', inverse: true },
      { avant: 'Stylo bille', apres: 'Stylo (p)', type: 'mouse', inverse: true },
      { avant: 'Fusain', apres: 'Stylo (p)', type: 'touch', inverse: true },
    ]
    // Le témoin ne rejoue que le cas nominal du constat : il doit y tomber.
    if (temoin) combos.splice(0, combos.length, { avant: 'Traceur technique', apres: 'Fusain', type: 'pen' })
    let rouges = 0
    for (const [i, c] of combos.entries()) {
      const col = i % 6
      const lig = Math.floor(i / 6)
      const r = await poseApresTap(page, cdp, { ...c, tx: 90 + col * 150, ty: 90 + lig * 200, x: 140 + col * 150, y: 160 + lig * 200 })
      const nom = `${c.avant} → ${c.apres} (${c.type === 'pen' ? 'stylet' : c.type === 'mouse' ? 'souris' : 'doigt'})`
      // Prémisse : le tap est dans la condition visée, et le posé tombe sur du papier.
      const condition = r.tap.pose && (c.inverse ? r.tap.shader === 'maison' : (r.tap.shader === 'std' && r.tap.sommets <= 100))
      const premisse = condition && r.avantPose.blanc === 0 && r.avantPose.encre === 0 && visible(r.frames)
      const vu = r.frames.every(juste)
      const cache = r.frames.every((f) => f.incoherents === 0 && f.montes >= 1)
      if (temoin) {
        j.cas(`TÉMOIN · ${nom} : la 1re frame est-elle dessinée ?`, 'aucun pixel blanc, écran ≡ oracle, cache vrai (le témoin DOIT tomber)',
          `${resume(r.frames)} · cache incohérent ${r.frames.map((f) => f.incoherents).join('/')}`, vu && cache, { contrePreuve: true })
        continue
      }
      j.cas(`prémisse · ${nom}`, c.inverse ? 'tap posé et grainé (shader posé), posé sur papier, ruban visible en mouvement' : 'tap posé, lisse, ≤ 100 sommets sans shader (la condition du lot), posé sur papier, ruban visible en mouvement',
        `tap ${r.tap.pose ? 'posé' : 'ABSENT'} ${r.tap.sommets} sommets ${r.tap.shader} · papier ${r.avantPose.blanc}b/${r.avantPose.encre}e · encre (oracle) f4-5 ${r.frames.slice(3).map((f) => f.encreOracle).join('/')}`, premisse)
      j.cas(`(A) ${nom} · frames 1-3 immobile puis 4-5 en mouvement`, 'aucun pixel blanc pur, écran ≡ ce que l’état du mesh demande, à chaque frame',
        resume(r.frames), vu)
      if (!vu) rouges++
      j.cas(`(A) ${nom} · le cache du pipe dit la vérité`, 'meshData.batched === Mesh.batched à chaque frame',
        r.frames.map((f) => `${f.incoherents}/${f.montes}`).join(' '), cache)
    }
    if (!temoin) {
      // CONTRE-PREUVE de la sonde : le cache PÉRIMÉ forcé (l'état du défaut).
      const r = await poseApresTap(page, cdp, { avant: 'Traceur technique', apres: 'Fusain', type: 'pen', tx: 90, ty: 620, x: 840, y: 620, saboter: true })
      j.cas('CP · cache périmé FORCÉ (meshData.batched = vrai sous le shader de grain) : la sonde le voit-elle ?',
        'frames 1-3 justes (ce serait une sonde aveugle)', resume(r.frames.slice(0, 3)),
        r.frames.slice(0, 3).every(juste), { contrePreuve: true })
    }
    j.cas(`${temoin ? 'TÉMOIN · ' : ''}(A) aucune erreur de page`, '[]', erreurs.slice(0, 2), erreurs.length === 0)
    return rouges
  } finally {
    await fermer()
  }
}

async function sectionGommeSymetrie(j) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H, base: BASE })
  try {
    await recharger(page, { query: '?seed=1' })
    /* ── (G) la gomme vive après un tap lisse ── */
    await brosse(page, 'Stylo (p)')
    await geste(cdp, Array.from({ length: 31 }, (_, i) => [200 + i * 10, 200, 0.8]), { type: 'pen' })
    await frame(page, 6)
    await page.waitForTimeout(300) // le fondu de naissance court en ms RÉELLES (n°46)
    await frame(page, 2)
    const g = await poseApresTap(page, cdp, { avant: 'Traceur technique', apres: null, type: 'pen', tx: 120, ty: 450, x: 350, y: 200, gomme: true })
    j.cas('prémisse · (G) la ligne est encrée sous le posé de la gomme, le tap est lisse et court',
      'encre > 0 avant le posé · tap ≤ 100 sommets sans shader', `encre ${g.avantPose.encre} · tap ${g.tap.sommets} ${g.tap.shader}`,
      g.avantPose.encre > 0 && g.tap.shader === 'std' && g.tap.sommets <= 100)
    // La gomme creuse : la fenêtre perd de l'encre dès la frame 1, sans blanc.
    j.cas('(G) la gomme vive creuse dès la 1re frame', 'encre < avant le posé à chaque frame, frames justes',
      `avant ${g.avantPose.encre}e · ${resume(g.frames)}`, g.frames.every((f) => f.encre < g.avantPose.encre && juste(f)))
    j.cas('(G) le cache du pipe de la gomme vive dit la vérité', 'meshData.batched === Mesh.batched (faux : elle teste la profondeur)',
      g.frames.map((f) => `${f.incoherents}/${f.montes}`).join(' '), g.frames.every((f) => f.incoherents === 0 && f.montes >= 1))

    /* ── (S) les répliques de symétrie (axe vertical au centre de la vue) ── */
    await page.evaluate(() => {
      const E = window.__encre
      E.guidesOps.mode('symetrie', { x: E.camera.x, y: E.camera.y })
      E.guidesOps.sym('v')
    })
    await frame(page, 2)
    const miroir = (x) => W - x
    const s = await poseApresTap(page, cdp, { avant: 'Traceur technique', apres: 'Fusain', type: 'pen', tx: 150, ty: 560, x: 300, y: 600, miroir })
    const reps = await page.evaluate(() => window.__encre.guidesRepliques().length)
    j.cas('prémisse · (S) une réplique existe, le reflet tombe sur du papier, le tap est lisse et court',
      '≥ 1 réplique · papier · tap ≤ 100 sommets sans shader',
      `${reps} réplique(s) · ${s.avantPose.blanc}b/${s.avantPose.encre}e · tap ${s.tap.sommets} ${s.tap.shader}`,
      reps >= 1 && s.avantPose.blanc === 0 && s.avantPose.encre === 0 && s.tap.shader === 'std' && s.tap.sommets <= 100 && visible(s.frames))
    j.cas('(S) Traceur technique → Fusain, le REFLET · frames 1-3 immobile puis 4-5', 'aucun pixel blanc pur, écran ≡ ce que l’état des meshes demande',
      resume(s.frames), s.frames.every(juste))
    j.cas('(S) le cache du pipe dit la vérité, ruban ET répliques', 'meshData.batched === Mesh.batched, ≥ 2 meshes',
      s.frames.map((f) => `${f.incoherents}/${f.montes}`).join(' '), s.frames.every((f) => f.incoherents === 0 && f.montes >= 2))
    await page.evaluate(() => window.__encre.guidesOps.mode('aucun'))
    j.cas('(G)(S) aucune erreur de page', '[]', erreurs.slice(0, 2), erreurs.length === 0)
  } finally {
    await fermer()
  }
}

async function sectionModes(j) {
  for (const query of ['?seed=8000', '?seed=1&legacy=1']) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H, base: BASE })
    try {
      await recharger(page, { query })
      await frame(page, 8)
      const r = await poseApresTap(page, cdp, { avant: 'Traceur technique', apres: 'Fusain', type: 'pen', tx: 300, ty: 300, x: 500, y: 350 })
      // En dense, le décor est déjà encré : le critère est « pas de blanc créé ».
      const dense = query.includes('8000')
      j.cas(`prémisse · (D) ${query} : tap lisse et court`, 'tap ≤ 100 sommets sans shader',
        `tap ${r.tap.sommets} ${r.tap.shader} · décor ${r.avantPose.blanc}b/${r.avantPose.encre}e`, r.tap.shader === 'std' && r.tap.sommets <= 100 && visible(r.frames))
      j.cas(`(D) ${query} · Traceur technique → Fusain, frames 1-5`, dense ? 'aucun pixel blanc de plus que le décor, écran ≡ oracle' : 'aucun pixel blanc pur, écran ≡ oracle',
        resume(r.frames), r.frames.every((f) => f.blanc <= r.avantPose.blanc && f.ecart === 0))
      j.cas(`(D) ${query} · le cache du pipe dit la vérité`, 'meshData.batched === Mesh.batched',
        r.frames.map((f) => `${f.incoherents}/${f.montes}`).join(' '), r.frames.every((f) => f.incoherents === 0 && f.montes >= 1))
      j.cas(`(D) ${query} · aucune erreur de page`, '[]', erreurs.slice(0, 2), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
}

/**
 * (P) LES DEUX CHEMINS, MÊME FRAME. Pointe posée, ruban vivant (pointe immobile
 * depuis 120 ms : plus de prédiction), on relit la fenêtre par le chemin HORS
 * LOT (`no-batch`, le correctif), puis par le chemin EN LOT (`batch`, ce que
 * rendait HEAD avec son cache à vrai), sans aucune autre écriture entre les
 * deux. `compose` + `render` : la même passe que le ticker, sans sa
 * tessellation (la géométrie ne bouge pas d'un bit).
 */
async function sectionPixel(j) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H, base: BASE })
  try {
    await recharger(page, { query: '?seed=1' })
    await brosse(page, 'Stylo (p)')
    const cas = [
      [null, 'tap', 2, false], [null, 'trait court', 6, false], [null, 'trait long', 60, false],
      ['quadrant', 'tap', 2, false], ['quadrant', 'trait court', 6, false], ['quadrant', 'trait long', 60, false],
      ['quadrant', 'trait court', 6, true],
    ]
    let symCourante = null
    for (const [sym, nom, n, cp] of cas) {
      if (sym !== symCourante) {
        await page.evaluate((axe) => {
          const E = window.__encre
          E.guidesOps.mode('symetrie', { x: E.camera.x, y: E.camera.y })
          E.guidesOps.sym(axe)
        }, sym)
        await frame(page, 2)
        symCourante = sym
      }
      {
        const pts = Array.from({ length: n }, (_, i) => [180 + i * 4, 170 + 30 * Math.sin(i / 6)])
        const p = pointeur(cdp, 'pen')
        await page.evaluate(() => window.__encre.app.ticker.stop())
        let t = await page.evaluate(() => performance.now())
        let r
        try {
          await p.poser(pts[0][0], pts[0][1])
          await page.evaluate((t) => window.__encre.app.ticker.update(t), t += 16.7)
          for (let i = 1; i < n; i++) {
            await p.bouger(pts[i][0], pts[i][1])
            await page.evaluate((t) => window.__encre.app.ticker.update(t), t += 16.7)
          }
          await page.waitForTimeout(120)
          for (let k = 0; k < 3; k++) await page.evaluate((t) => window.__encre.app.ticker.update(t), t += 16.7)
          r = await page.evaluate(([cp]) => {
            const E = window.__encre
            const gl = E.gl
            const uid = E.app.renderer.uid
            const g = E.stack.live.geometry
            const meshes = []
            const pile = [E.app.stage]
            while (pile.length > 0) {
              const m = pile.pop()
              if (m.geometry === g && m.visible && m.parent !== null) meshes.push(m)
              if (m.children) pile.push(...m.children)
            }
            const lireTout = () => {
              E.stack.compose(E.camera)
              E.app.render()
              const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
              gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px)
              return px
            }
            let draws = 0
            const dE = gl.drawElements
            gl.drawElements = function (...a) { draws++; return dE.apply(this, a) }
            const chemin = (lot) => {
              g.batchMode = lot ? 'batch' : 'no-batch'
              for (const m of meshes) {
                m._gpuData[uid].meshData.batched = m.batched
                m.parentRenderGroup.structureDidChange = true
              }
              E.app.stage.renderGroup.structureDidChange = true
              draws = 0
              const px = lireTout()
              return { px, draws, lot: meshes.map((m) => m._gpuData[uid].meshData.batched) }
            }
            /**
             * Deux comparaisons. RUBAN SEUL (répliques rendues non dessinables) :
             * sa transformation est l'identité, les deux chemins y posent les
             * MÊMES flottants — égalité au bit exigée. TOUT (répliques comprises) :
             * le lot transforme les sommets d'une réplique sur le CPU (f64 arrondi
             * une fois en f32), le chemin direct sur le GPU (`uTransformMatrix`,
             * arithmétique f32) ; l'écart est sous l'ulp (~6e-5 px à 500 px), et il
             * ne peut que basculer un ÉCHANTILLON MSAA posé à cette distance d'une
             * arête. Mesuré (36 gestes, 3 brosses × v/quadrant/radial × 4 formes) :
             * 4 gestes touchés, 1 à 2 px, chacun d'exactement un échantillon
             * (54-55 niveaux = contraste encre/papier ÷ 4). D'où la borne :
             * ≤ 8 px, chacun d'au plus un échantillon.
             */
            const avant = g.batchMode
            const comparer = (seul) => {
              for (const m of meshes) if (m !== E.stack.live) m.renderable = !seul
              const direct = chemin(false)
              const teinte = E.stack.live.tint
              if (cp && !seul) E.stack.live.tint = teinte - 1 // CONTRE-PREUVE : un niveau de bleu
              const enLot = chemin(true)
              E.stack.live.tint = teinte
              let diff = 0
              let max = 0
              let encre = 0
              let lmin = 255
              let lmax = 0
              for (let i = 0; i < direct.px.length; i += 4) {
                const d = Math.max(Math.abs(direct.px[i] - enLot.px[i]), Math.abs(direct.px[i + 1] - enLot.px[i + 1]),
                  Math.abs(direct.px[i + 2] - enLot.px[i + 2]), Math.abs(direct.px[i + 3] - enLot.px[i + 3]))
                if (d > 0) diff++
                if (d > max) max = d
                const l = 0.299 * direct.px[i] + 0.587 * direct.px[i + 1] + 0.114 * direct.px[i + 2]
                if (l < 200) encre++
                if (l < lmin) lmin = l
                if (l > lmax) lmax = l
              }
              return { diff, max, encre, contraste: lmax - lmin, direct, enLot }
            }
            const seul = comparer(true)
            const tout = comparer(false)
            for (const m of meshes) m.renderable = true
            g.batchMode = avant
            for (const m of meshes) {
              m._gpuData[uid].meshData.batched = m.batched
              m.parentRenderGroup.structureDidChange = true
            }
            E.app.stage.renderGroup.structureDidChange = true
            gl.drawElements = dE
            const echantillons = gl.getParameter(gl.FRAMEBUFFER_BINDING) === null ? Math.max(1, gl.getParameter(gl.SAMPLES)) : 4
            return {
              seul: { diff: seul.diff, max: seul.max }, tout: { diff: tout.diff, max: tout.max },
              unEchantillon: Math.ceil(tout.contraste / echantillons) + 1, echantillons,
              encre: tout.encre, meshes: meshes.length, sommets: g.positions.length / 2,
              lotDirect: tout.direct.lot.every((b) => !b), lotEnLot: tout.enLot.lot.every((b) => b),
              drawsDirect: tout.direct.draws, drawsEnLot: tout.enLot.draws,
            }
          }, [cp])
        } finally {
          await page.evaluate(() => window.__encre.app.ticker.start())
          await p.lever()
          await frame(page, 4)
        }
        const qui = `${nom}${sym ? ` + répliques ${sym}` : ''}`
        if (cp) {
          j.cas(`CP · (P) ${qui} : une teinte décalée d’UN niveau sur le chemin en lot est-elle vue ?`,
            '0 pixel différent (ce serait un comparateur aveugle)', `${r.tout.diff} px`, r.tout.diff === 0, { contrePreuve: true })
          continue
        }
        j.cas(`prémisse · (P) ${qui} : les deux chemins sont bien joués`, 'hors lot puis en lot, encre à l’écran',
          `${r.meshes} mesh(es) · ${r.sommets} sommets · hors lot ${r.lotDirect} · en lot ${r.lotEnLot} · encre ${r.encre}`,
          r.lotDirect && r.lotEnLot && r.encre > 0 && r.meshes === (sym ? 4 : 1))
        j.cas(`(P) ${qui} : le RUBAN, hors lot ≡ en lot, au bit, sur tout l’écran`, '0 pixel différent', `${r.seul.diff} px`, r.seul.diff === 0)
        if (sym) {
          j.cas(`(P) ${qui} : avec les répliques, au plus un échantillon MSAA d’arête`,
            `≤ 8 px, chacun ≤ ${r.unEchantillon} niveaux (contraste ÷ ${r.echantillons})`,
            `${r.tout.diff} px, écart max ${r.tout.max}`, r.tout.diff <= 8 && r.tout.max <= r.unEchantillon)
        }
        j.note(`(P) ${qui} : appels de dessin par frame, hors lot ${r.drawsDirect} · en lot ${r.drawsEnLot}`)
      }
    }
    await page.evaluate(() => window.__encre.guidesOps.mode('aucun'))
    j.cas('(P) aucune erreur de page', '[]', erreurs.slice(0, 2), erreurs.length === 0)
  } finally {
    await fermer()
  }
}

await jouer('BANC PREMIÈRE FRAME — le ruban vif est dessiné dès le posé (A76)', async (j) => {
  await sectionA(j, BASE)
  await sectionGommeSymetrie(j)
  await sectionModes(j)
  await sectionPixel(j)
  if (TEMOIN === null) {
    j.nonJoue('TÉMOIN · (A) doit tomber sur l’arbre d’avant', 'servir HEAD à part et passer ENCRE_URL_TEMOIN')
  } else {
    await sectionA(j, TEMOIN, { temoin: true })
  }
})
