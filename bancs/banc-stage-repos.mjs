/**
 * BANC DU GROUPE DE RENDU DU STAGE AU REPOS (constat A79) — le groupe de rendu
 * de l'`app.stage` est-il reconstruit à chaque frame alors que rien n'a changé ?
 *
 * ═══ LE DÉFAUT ═══
 *
 * `drawSelectionLasso()` tourne à chaque frame tant que `!lassoActive` ; sans
 * sélection ni chemin ouvert — l'état NORMAL, au repos comme pendant un trait
 * au pinceau —, elle appelait `lassoGfx.clear()`. Or `GraphicsContext.clear()`
 * émet `update` SANS condition, même sur un contexte vide ; le Graphics rejoint
 * `childrenRenderablesToUpdate`, `GraphicsPipe.validateRenderable` rend vrai
 * (pour tout Graphics mis à jour, en lot ou non — garde A79), et le groupe du
 * stage refait TOUTES ses
 * instructions (`_buildInstructions`) — plus le chemin incrémental perdu pour
 * les autres renderables (c'est ce qui figeait le `batched` du ruban, A76).
 * Quand la racine du calque n'est pas un groupe de rendu à elle (`?legacy=1`,
 * page neuve avant la 1re vignette), ce groupe porte le calque ENTIER.
 *
 * A81 — LA CLASSE : la boîte de sélection (retracée à chaque frame tant
 * qu'une sélection vivait) et l'anneau de la gomme (à chaque `pointermove`)
 * faisaient de même. Le correctif range les six surcouches dans un groupe de
 * rendu À ELLES (`__encre.surcouches().groupe`) — une surcouche mise à jour ne
 * reconstruit plus que lui —, mémorise le tracé de la boîte et DÉPLACE l'anneau
 * au lieu de le retracer. Deux compteurs : le groupe du stage et celui des
 * surcouches.
 *
 * ═══ CE QU'IL PROUVE ═══
 *
 *  (R) RECONSTRUCTIONS PAR FRAME, frames PILOTÉES, comptées sur
 *      `RenderGroupSystem._buildInstructions` pour le seul groupe du stage :
 *      0 au repos ; pendant un trait, seulement ce que le trait exige (le
 *      posé — le ruban devient visible — puis 0 tant que la pointe avance) ;
 *      au relâché ≤ 2, puis 0. Dans chaque décor : léger direct, dense
 *      chunké, dense chunké dézoomé, champ lointain (tuiles), dense LEGACY
 *      dézoomé (~3 000 meshes DANS le groupe du stage — le pire cas, prémisse
 *      vérifiée), composite, loupes (24, seuils abaissés par l'URL).
 *  (P) LES OVERLAYS AU PIXEL, sur l'ÉCRAN PRÉSENTÉ (capture du compositeur) et
 *      dans les instructions du Graphics du lasso : lasso vif → frontière →
 *      Échap ; Échap PENDANT le tracé ; rectangle → changement d'outil ;
 *      polygonal (chemin ouvert) → Échap ; lasso À CHEVAL (découpe en attente)
 *      → Échap, trait rendu intact ; lame → relâché. L'overlay APPARAÎT, puis
 *      la zone redevient IDENTIQUE au pixel à la capture d'avant le geste
 *      (prémisse papier : la capture d'avant ne porte aucun bleu). Après chaque
 *      geste, le repos revient à 0 reconstruction. En direct ET en `?legacy=1`.
 *      Depuis A81 : la sélection laissée VIVANTE après la lame, au repos, 0/0.
 *  (S) A81 — LES SURCOUCHES VIVANTES : sélection au repos 0/0 (stage /
 *      surcouches) sur 30 frames ; un pan d'1 px fait retracer la boîte (le
 *      mémo tombe sur la vue) ; gomme au survol 0/0 sur 20 mouvements, anneau
 *      centré sur la pointe ; taille et portée « tous les calques » le font
 *      retracer (1 du seul groupe des surcouches) ; changement d'outil = anneau
 *      vide. Léger direct, dense chunké, dense LEGACY dézoomé.
 *  (X) A81 — LES OVERLAYS AU PIXEL, témoin contre build, écran présenté entier :
 *      boîte au repos, retour après 1 px de pan, nœud jaune, canevas tourné,
 *      glissement aimanté PENDANT le geste, référence au-dessus de la boîte,
 *      anneau de gomme (taille, tous les calques) ; export PNG sans surcouche
 *      (sélection et gomme). En direct ET en `?legacy=1`.
 *  (T) `--temps` : le temps de frame (`ticker.update` + `gl.finish`, frames
 *      pilotées) en A/B/C DANS LA MÊME PAGE (cf. `sectionT`) — sélection au
 *      repos et gomme au survol, l'arbre d'avant rejoué (A) contre le
 *      correctif (B). Des NOTES, jamais un verdict : un chronomètre headless (GL
 *      logiciel, horloge à 100 µs) ne dit rien du GPU de Reda.
 *
 * CONTRE-PREUVES : un `clear()` forcé à chaque frame sur un Graphics du STAGE
 * doit faire tomber (R) (et sur une surcouche, ne reconstruire que son groupe) ;
 * la boîte vidée de force doit être vue par le compteur des surcouches (S) ; un
 * trait laissé dans le Graphics du lasso après la désélection doit faire tomber
 * l'oracle de (P) ; 1 px de pan doit faire tomber le comparateur de (X) ; le
 * TÉMOIN (`ENCRE_URL_TEMOIN`, l'arbre d'avant A81) doit tomber sur la
 * sélection au repos et la gomme au survol — sans témoin, (X) et (W) sont NON
 * JOUÉS (code 3).
 *
 *     ENCRE_URL=http://localhost:52xx [ENCRE_URL_TEMOIN=…] npm run banc:stage-repos [-- --temps]
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, reglerMagnetisme } from './pilote.mjs'

const BASE = process.env.ENCRE_URL
if (!BASE) throw new Error('ENCRE_URL obligatoire (jamais 5173 ni 4180)')
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const TEMPS = process.argv.includes('--temps')
const W = 1280
const H = 800

/**
 * LES DÉCORS de (R). `loupeHaut`/`loupeBas` abaissent les seuils de la loupe
 * (idiome de banc documenté à `LOUPE_A_HAUT`) : à ×1, tout trait dont l'ancre
 * est à plus de 300 px du centre en prend une — 24, le plafond.
 */
const TOUS_DECORS = [
  { nom: 'léger direct', q: '?seed=1' },
  { nom: 'dense chunké', q: '?seed=8000' },
  { nom: 'dense chunké dézoomé ×0,1', q: '?seed=8000', zoom: [0.3, 0.33] },
  { nom: 'champ lointain ×0,03 (tuiles)', q: '?seed=8000', zoom: [0.3, 0.1] },
  { nom: 'dense LEGACY dézoomé ×0,1', q: '?seed=8000&legacy=1', zoom: [0.3, 0.33], lourd: true },
  { nom: 'composite (second calque)', q: '?seed=8000', calque: true },
  { nom: 'loupes (24)', q: '?seed=8000&loupeHaut=300&loupeBas=200', loupes: true },
]
/** `BANC_DECORS=0,4` : rejouer certains décors seulement (indices de la table).
 * Le PREMIER décor joué porte la contre-preuve de (R). */
const DECORS = process.env.BANC_DECORS === undefined
  ? TOUS_DECORS
  : process.env.BANC_DECORS.split(',').map((i) => TOUS_DECORS[Number(i)]).filter((d) => d !== undefined)

/* ───────────────────────── instruments ───────────────────────── */

/**
 * LE COMPTEUR, posé dans la page : `_buildInstructions` du système de groupes
 * de rendu, filtré sur le groupe du stage ; et les renderables qui ont signalé
 * une mise à jour de leur vue dans ce groupe (la CAUSE d'une reconstruction).
 * Rien ne vient de l'app mesurée : la même sonde pour le témoin et le correctif.
 */
const installer = (page) => page.evaluate(() => {
  const E = window.__encre
  if (window.__stageRepos) return
  const sys = E.app.renderer.renderGroup
  const rg = E.app.stage.renderGroup
  /** Le groupe des SURCOUCHES (A81) — absent d'un arbre d'avant A81 (témoin). */
  const rgS = typeof E.surcouches === 'function' ? E.surcouches().groupe.renderGroup : null
  const st = { builds: 0, buildsS: 0, causes: [] }
  window.__stageRepos = st
  const orig = sys._buildInstructions
  sys._buildInstructions = function (g, r) {
    if (g === E.app.stage.renderGroup) st.builds++
    else if (rgS !== null && g === rgS) st.buildsS++
    return orig.call(this, g, r)
  }
  const oc = rg.onChildViewUpdate
  rg.onChildViewUpdate = function (c) {
    st.causes.push(c)
    return oc.call(this, c)
  }
  /**
   * UNE SURCOUCHE PAR SON NOM (`guides, texte, selection, lasso, lame, gomme`) :
   * `__encre.surcouches()` depuis A81, qui les range dans un groupe de rendu à
   * elles ; sur un arbre d'avant A81 (témoin), les six Graphics enfants directs
   * du `stage`, dans l'ordre — la sonde du stage exclue, et la référence (un
   * conteneur, posé dessous ou dessus) ne s'y intercale pas. La justesse du
   * LASSO est une PRÉMISSE de (P) : il porte le tracé vif, plus rien après Échap.
   */
  const NOMS = ['guides', 'texte', 'selection', 'lasso', 'lame', 'gomme']
  window.__surcouche = (nom) => {
    if (typeof E.surcouches === 'function') return E.surcouches()[nom]
    const six = E.app.stage.children.filter((c) => c.context !== undefined && c !== window.__sondeStage)
    return six[NOMS.indexOf(nom)]
  }
  window.__lassoDuStage = () => window.__surcouche('lasso')
  /**
   * LA SONDE DU STAGE (A81) : un Graphics VIDE, enfant DIRECT du `stage`. Un
   * `clear()` forcé sur lui est ce que faisait une surcouche avant A81 — la
   * contre-preuve du compteur du groupe du stage (forcer le lasso ne la donne
   * plus : il vit dans le groupe des surcouches). Posée ici, puis deux frames
   * réelles, pour que son ajout (une reconstruction) ne tombe pas dans une mesure.
   */
  const G = window.__surcouche('lasso').constructor
  window.__sondeStage = E.app.stage.addChild(new G())
  return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
})

/**
 * `n` frames PILOTÉES (ticker arrêté par l'appelant) ; rend les reconstructions
 * du groupe du stage par frame, et les causes (type@index des renderables mis à
 * jour). `forcer` = un `clear()` du Graphics du lasso avant chaque frame : le
 * comportement de l'arbre d'avant, rejoué à la main (contre-preuve).
 */
const piloter = (page, n, forcer = false) => page.evaluate(([n, forcer]) => {
  // `forcer` : `false`, `true`/'stage' (la sonde du stage), ou le NOM d'une
  // surcouche (`'lasso'`…) — un `clear()` avant chaque frame.
  const cible = forcer === false ? null : forcer === true || forcer === 'stage' ? window.__sondeStage : window.__surcouche(forcer)
  const E = window.__encre
  const st = window.__stageRepos
  const par = []
  const parS = []
  const causes = new Set()
  for (let k = 0; k < n; k++) {
    st.causes.length = 0
    if (cible !== null) cible.clear()
    const b0 = st.builds
    const s0 = st.buildsS
    E.app.ticker.update((window.__t += 16.7))
    par.push(st.builds - b0)
    parS.push(st.buildsS - s0)
    for (const c of st.causes) {
      const i = c.parent ? c.parent.children.indexOf(c) : -1
      causes.add(`${c.constructor?.name}${c.label ? ':' + c.label : ''}[${i}]`)
    }
  }
  return { par, parS, causes: [...causes] }
}, [n, forcer])

const arreter = (page) => page.evaluate(() => {
  window.__encre.app.ticker.stop()
  window.__t = performance.now()
})
const repartir = (page) => page.evaluate(() => window.__encre.app.ticker.start())

/** Ce que porte le groupe du stage : renderables visibles HORS des groupes enfants. */
const portee = (page) => page.evaluate(() => {
  const E = window.__encre
  const rg = E.app.stage.renderGroup
  let n = 0
  const pile = [E.app.stage]
  while (pile.length) {
    const c = pile.pop()
    if (c.renderPipeId && c.visible) n++
    if (c.children) for (const k of c.children) if (!k.renderGroup || k.renderGroup === rg) pile.push(k)
  }
  return {
    renderables: n, traits: E.strokes.length, montes: E.mounted(), composite: E.stack.isComposite,
    loupes: E.reancrage().actifs, zoom: +E.camera.zoom.toPrecision(3), tuiles: E.tiles.layer.children.length,
  }
})

async function ouvrirDecor(base, d) {
  const o = await ouvrir({ query: d.q, w: W, h: H, base })
  const { page } = o
  // UN ÉCHEC DE MONTAGE REFERME LE NAVIGATEUR (le motif d'`ouvrir`) : sans ce
  // `try`, le Chrome resté ouvert garde le processus du banc en vie après son
  // verdict — vécu ici, vingt minutes muettes sur une faute de frappe.
  try {
    await frame(page, 8)
    if (d.calque) await page.evaluate(() => window.__encre.layerHooks.onAdd())
    for (const f of d.zoom ?? []) {
      await page.evaluate(([x, y, f]) => window.__encre.camera.zoomAtDirect(x, y, f), [W / 2, H / 2, f])
      await frame(page, 6)
    }
    // Convergence : cuissons, tuiles, montages — en ms RÉELLES (n°46).
    await page.waitForTimeout(d.lourd ? 3500 : 2500)
    await frame(page, 30)
    await installer(page)
  } catch (e) {
    await o.fermer()
    throw e
  }
  return o
}

/** UN TRAIT AU STYLET, en frames pilotées : le posé, `n` mouvements (une frame
 * chacun), le relâché (4 frames), puis le repos (20 frames). */
async function traitPilote(page, cdp, { x = 300, y = 620, n = 20, forcer = false } = {}) {
  const ev = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 }
  await arreter(page)
  const trace = []
  const causes = new Set()
  try {
    await cdp.send('Input.dispatchMouseEvent', { ...ev, type: 'mousePressed', x, y })
    for (let k = 0; k < n; k++) {
      await cdp.send('Input.dispatchMouseEvent', { ...ev, type: 'mouseMoved', x: x + k * 14, y: y + Math.sin(k / 3) * 30 })
      const r = await piloter(page, 1, forcer)
      trace.push(...r.par)
      for (const c of r.causes) causes.add(c)
    }
    await cdp.send('Input.dispatchMouseEvent', { ...ev, type: 'mouseReleased', buttons: 0, x: x + n * 14, y, force: 0 })
    const rel = await piloter(page, 4, forcer)
    /**
     * LA CONVERGENCE, puis le repos. Le trait posé a des suites LÉGITIMES qui
     * touchent la structure du groupe du stage — en champ lointain, les tuiles
     * qu'il a salies se recuisent et s'accrochent (`TileField.finishBake`,
     * mesuré : 1 à 2 reconstructions dans les frames qui suivent). On pilote donc
     * jusqu'à 10 frames d'affilée sans reconstruction (120 au plus) : un système
     * qui ne se calme pas (leçon n°33) épuise la borne, et le repos qui suit
     * tombe.
     */
    let convergence = 0
    let enConvergence = 0
    for (let calme = 0; calme < 10 && enConvergence < 120; enConvergence++) {
      const r = await piloter(page, 1, forcer)
      convergence += r.par[0]
      calme = r.par[0] === 0 ? calme + 1 : 0
    }
    const repos = await piloter(page, 20, forcer)
    return { trace, causes: [...causes], relache: rel.par, convergence, enConvergence, repos: repos.par, causesRepos: repos.causes }
  } finally {
    await repartir(page)
  }
}

const somme = (a) => a.reduce((s, v) => s + v, 0)

/* ───────────────────────── (R) les reconstructions ───────────────────────── */

async function sectionR(j) {
  for (const d of DECORS) {
    const { page, cdp, erreurs, fermer } = await ouvrirDecor(BASE, d)
    try {
      const p = await portee(page)
      const premisse =
        (d.calque ? p.composite : !p.composite) &&
        (!d.lourd || p.renderables >= 2000) &&
        (!d.loupes || p.loupes >= 10) &&
        (!d.nom.includes('lointain') || p.tuiles > 0)
      j.cas(`prémisse · ${d.nom}`, `${d.calque ? 'composite' : 'direct'}${d.lourd ? ', ≥ 2 000 renderables DANS le groupe du stage' : ''}${d.loupes ? ', ≥ 10 loupes' : ''}${d.nom.includes('lointain') ? ', des tuiles' : ''}`,
        JSON.stringify(p), premisse)
      await arreter(page)
      let repos
      try {
        repos = await piloter(page, 30)
      } finally {
        await repartir(page)
      }
      j.cas(`(R) ${d.nom} · REPOS, 30 frames pilotées`, '0 reconstruction du groupe du stage, 0 de celui des surcouches',
        `${somme(repos.par)} · surcouches ${somme(repos.parS)} (causes : ${repos.causes.join(' ') || '—'})`, somme(repos.par) === 0 && somme(repos.parS) === 0)
      const t = await traitPilote(page, cdp)
      const avance = t.trace.slice(1)
      j.cas(`(R) ${d.nom} · TRACÉ au stylet, 20 frames`, 'posé ≤ 1 (le ruban devient visible), puis 0 tant que la pointe avance',
        `posé ${t.trace[0]} · ensuite ${somme(avance)} (causes : ${t.causes.join(' ') || '—'})`, t.trace[0] <= 1 && somme(avance) === 0)
      j.cas(`(R) ${d.nom} · RELÂCHÉ, convergence, puis repos`, 'relâché ≤ 2 sur 4 frames ; la convergence s’achève (10 frames calmes en ≤ 120) ; puis 0 sur 20',
        `relâché ${t.relache.join(',')} · convergence ${t.convergence} en ${t.enConvergence} frames · repos ${somme(t.repos)} (causes : ${t.causesRepos.join(' ') || '—'})`,
        somme(t.relache) <= 2 && t.enConvergence < 120 && somme(t.repos) === 0)
      j.cas(`(R) ${d.nom} · aucune erreur de page`, '[]', erreurs.slice(0, 2), erreurs.length === 0)
      if (d === DECORS[0]) {
        // CONTRE-PREUVE : un Graphics du GROUPE DU STAGE vidé à chaque frame —
        // ce que faisait une surcouche avant A81 (la sonde du stage).
        await arreter(page)
        let cp
        let cl
        try {
          cp = await piloter(page, 30, 'stage')
          cl = await piloter(page, 30, 'lasso')
        } finally {
          await repartir(page)
        }
        j.cas('CP · `clear()` forcé à chaque frame sur un Graphics du stage : le compteur le voit-il ?', '0 reconstruction au repos (ce serait une sonde aveugle)',
          `${somme(cp.par)} sur 30 (causes : ${cp.causes.join(' ')})`, somme(cp.par) === 0, { contrePreuve: true })
        /**
         * A81 — LA CLASSE EST FERMÉE : le MÊME `clear()` forcé sur une SURCOUCHE
         * (le lasso) ne reconstruit plus que le groupe des surcouches. Le compteur
         * de ce groupe doit le voir (30/30) — c'est aussi sa contre-preuve à lui.
         */
        j.cas('(R) A81 · `clear()` forcé à chaque frame sur une SURCOUCHE (le lasso)', 'groupe du stage 0 · groupe des surcouches 30/30',
          `stage ${somme(cl.par)} · surcouches ${somme(cl.parS)} sur 30`, somme(cl.par) === 0 && somme(cl.parS) === 30)
      }
    } finally {
      await fermer()
    }
  }
}

/* ───────────────────────── (T) le temps de frame ───────────────────────── */

const mediane = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return s[Math.floor(s.length / 2)]
}

/** Les SIX ordres des trois bras de (T) : chacun passe deux fois en tête, au
 * milieu et en queue — pas de biais d'échauffement. */
const ORDRES = [['A', 'B', 'C'], ['C', 'B', 'A'], ['B', 'A', 'C'], ['C', 'A', 'B'], ['B', 'C', 'A'], ['A', 'C', 'B']]

/**
 * (T) `--temps` — LE TEMPS DE FRAME, A/B/C DANS LA MÊME PAGE (méthode d'A76/A79),
 * dans les décors de (S), deux situations :
 *
 *  - SÉLECTION AU REPOS (une sélection rectangle vivante, caméra immobile).
 *    A = l'arbre d'avant rejoué : `selGfx` remis dans le groupe du STAGE et la
 *    boîte RETRACÉE à chaque frame (`__encre.coutCadre(1, true)` incrémente
 *    l'époque de la boîte, donc le mémo d'A81 ne répond plus) ; B = le correctif
 *    tel quel ; C = la boîte retracée à chaque frame DANS le groupe des
 *    surcouches — ce que coûte désormais une surcouche qui bouge.
 *  - GOMME AU SURVOL (un `pointermove` par frame). A = `eraserGfx` dans le
 *    groupe du stage et l'anneau RETRACÉ à chaque mouvement (son rayon change
 *    d'un centième de px un mouvement sur deux : `updateEraserCursor` retrace,
 *    comme avant A81) ; B = le correctif (l'anneau se déplace) ; C = retracé
 *    dans le groupe des surcouches.
 *
 * Chaque frame est chronométrée SEULE (`ticker.update` + `gl.finish`), le
 * forçage hors du chrono ; 2 frames d'installation écartées par bloc ; MÉDIANE.
 * Les reconstructions de chaque bras sont COMPTÉES et rendues avec le chiffre :
 * un bras qui ne fait pas ce qu'il prétend se voit. Des NOTES, jamais un
 * verdict : un chronomètre headless (GL logiciel, horloge à 100 µs) ne dit rien
 * du GPU de Reda.
 */
async function sectionT(j) {
  for (const d of DECORS_S) {
    const { page, cdp, fermer } = await ouvrirDecor(BASE, d)
    try {
      const s = await traitEtSelection(page, cdp)
      await page.waitForTimeout(800)
      await frame(page, 10)
      await arreter(page)
      let r
      try {
        r = await page.evaluate((ordres) => {
          const E = window.__encre
          const gl = E.gl
          const st = window.__stageRepos
          const sel = window.__surcouche('selection')
          const groupe = sel.parent
          const rang = groupe.getChildIndex(sel)
          const out = { A: [], B: [], C: [], nA: [0, 0], nB: [0, 0], nC: [0, 0], micro: 0 }
          for (const ordre of ordres) {
            for (const bras of ordre) {
              if (bras === 'A') E.app.stage.addChild(sel)
              else groupe.addChildAt(sel, rang)
              for (let k = 0; k < 14; k++) {
                if (bras !== 'B') E.coutCadre(1, true)
                const b0 = st.builds
                const s0 = st.buildsS
                gl.finish()
                const t0 = performance.now()
                E.app.ticker.update((window.__t += 16.7))
                gl.finish()
                const dt = performance.now() - t0
                if (k < 2) continue
                out[bras].push(dt)
                out['n' + bras][0] += st.builds - b0
                out['n' + bras][1] += st.buildsS - s0
              }
            }
          }
          groupe.addChildAt(sel, rang)
          E.app.ticker.update((window.__t += 16.7))
          // Ce que coûte le forçage lui-même (la boîte recalculée), HORS du chrono.
          out.micro = E.coutCadre(50, true).msParAppel
          return out
        }, ORDRES)
      } finally {
        await repartir(page)
      }
      const n = r.A.length
      j.note(`(T) ${d.nom} · SÉLECTION AU REPOS (${s.n} traits) · médianes A (avant : retracée, groupe du stage) ${mediane(r.A).toFixed(3)} ms [stage ${r.nA[0]}/${n}, surcouches ${r.nA[1]}/${n}] · B (A81) ${mediane(r.B).toFixed(3)} ms [stage ${r.nB[0]}/${n}, surcouches ${r.nB[1]}/${n}] · C (retracée, groupe des surcouches) ${mediane(r.C).toFixed(3)} ms [stage ${r.nC[0]}/${n}, surcouches ${r.nC[1]}/${n}] · Δ A−B ${(mediane(r.A) - mediane(r.B)).toFixed(3)} ms · forçage hors chrono ${(r.micro * 1000).toFixed(1)} µs`)

      // GOMME AU SURVOL : un mouvement CDP, puis UNE frame chronométrée.
      await page.keyboard.press('Escape')
      await choisirOutil(page, 'gomme')
      await survol(cdp, 600, 420)
      await frame(page, 4)
      await arreter(page)
      const g = { A: [], B: [], C: [], nA: [0, 0], nB: [0, 0], nC: [0, 0] }
      try {
        const r0 = await page.evaluate(() => {
          const gm = window.__surcouche('gomme')
          window.__gommeGroupe = gm.parent
          window.__gommeRang = gm.parent.getChildIndex(gm)
          return window.__encre.tools.eraserSettings.size
        })
        let k = 0
        for (const ordre of ORDRES) {
          for (const bras of ordre) {
            await page.evaluate((b) => {
              const gm = window.__surcouche('gomme')
              if (b === 'A') window.__encre.app.stage.addChild(gm)
              else window.__gommeGroupe.addChildAt(gm, window.__gommeRang)
            }, bras)
            for (let m = 0; m < 12; m++, k++) {
              if (bras !== 'B') await page.evaluate(([r0, k]) => { window.__encre.tools.eraserSettings.size = r0 + (k % 2) * 0.01 }, [r0, k])
              await survol(cdp, 560 + (k % 40) * 4, 380 + (k % 7) * 3)
              const t = await page.evaluate(() => {
                const E = window.__encre
                const st = window.__stageRepos
                const b0 = st.builds
                const s0 = st.buildsS
                E.gl.finish()
                const t0 = performance.now()
                E.app.ticker.update((window.__t += 16.7))
                E.gl.finish()
                return [performance.now() - t0, st.builds - b0, st.buildsS - s0]
              })
              if (m < 2) continue
              g[bras].push(t[0])
              g['n' + bras][0] += t[1]
              g['n' + bras][1] += t[2]
            }
          }
        }
        await page.evaluate((r0) => {
          const gm = window.__surcouche('gomme')
          window.__gommeGroupe.addChildAt(gm, window.__gommeRang)
          window.__encre.tools.eraserSettings.size = r0
        }, r0)
      } finally {
        await repartir(page)
      }
      const p = await portee(page)
      const m = g.A.length
      j.note(`(T) ${d.nom} [${p.renderables} renderables dans le groupe du stage] · GOMME AU SURVOL · médianes A (avant : retracée, groupe du stage) ${mediane(g.A).toFixed(3)} ms [stage ${g.nA[0]}/${m}, surcouches ${g.nA[1]}/${m}] · B (A81) ${mediane(g.B).toFixed(3)} ms [stage ${g.nB[0]}/${m}, surcouches ${g.nB[1]}/${m}] · C (retracée, groupe des surcouches) ${mediane(g.C).toFixed(3)} ms [stage ${g.nC[0]}/${m}, surcouches ${g.nC[1]}/${m}] · Δ A−B ${(mediane(g.A) - mediane(g.B)).toFixed(3)} ms`)
    } finally {
      await fermer()
    }
  }
}

/* ───────────────────────── (P) les overlays au pixel ───────────────────────── */

function decoderPng(buf) {
  // Le décodeur de `banc-aplat-rendu.mjs` (lui-même de `banc-zoom-profond.mjs`), recopié.
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('capture : ce n’est pas un PNG')
  let o = 8
  let w = 0
  let h = 0
  let prof = 0
  let type = 0
  let entrelace = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') {
      w = d.readUInt32BE(0)
      h = d.readUInt32BE(4)
      prof = d[8]
      type = d[9]
      entrelace = d[12]
    } else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
  }
  if (prof !== 8 || entrelace !== 0 || (type !== 6 && type !== 2)) {
    throw new Error(`capture : PNG non géré (profondeur ${prof}, type ${type}, entrelacement ${entrelace})`)
  }
  const bpp = type === 6 ? 4 : 3
  const brut = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * bpp)
  let p = 0
  for (let y = 0; y < h; y++) {
    const filtre = brut[p++]
    const lig = y * w * bpp
    const prec = (y - 1) * w * bpp
    for (let i = 0; i < w * bpp; i++) {
      const x = brut[p + i]
      const a = i >= bpp ? out[lig + i - bpp] : 0
      const b = y > 0 ? out[prec + i] : 0
      const c = i >= bpp && y > 0 ? out[prec + i - bpp] : 0
      let v
      if (filtre === 0) v = x
      else if (filtre === 1) v = x + a
      else if (filtre === 2) v = x + b
      else if (filtre === 3) v = x + ((a + b) >> 1)
      else {
        const pa = Math.abs(b - c)
        const pb = Math.abs(a - c)
        const pc = Math.abs(a + b - 2 * c)
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
      }
      out[lig + i] = v & 255
    }
    p += w * bpp
  }
  return { w, h, bpp, px: out }
}

/** La ZONE du geste, capturée sur l'écran PRÉSENTÉ (compositeur), après des
 * frames réelles. Coordonnées CSS = pixels de capture (dpr 1). */
const ZONE = { x: 370, y: 270, width: 460, height: 260 }
const capturer = async (page) => {
  await frame(page, 4)
  return decoderPng(await page.screenshot({ type: 'png', clip: ZONE }))
}
/**
 * Pixels BLEUS (l'accent 0a84ff) et ROUGES (la lame d92662), y compris
 * antialiasés : le style PROVISOIRE (1 px à 0,65, posé sur un entier, donc à
 * cheval sur deux rangées) rend ~(170, 208, 245) — un seuil « r < 150 » le
 * manquait (mesuré). Le papier (247, 245, 240) et l'encre neutre ont b − r ≤ 0.
 * Le rouge de la lame a b > g : c'est ce qui l'écarte du JAUNE de la poignée
 * de la boîte de transformation (ffcc00), que la coupe fait apparaître.
 */
function compter(img, rect = null) {
  let bleu = 0
  let rouge = 0
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      if (rect !== null && (x + ZONE.x < rect[0] || x + ZONE.x > rect[2] || y + ZONE.y < rect[1] || y + ZONE.y > rect[3])) continue
      const i = (y * img.w + x) * img.bpp
      const r = img.px[i]
      const g = img.px[i + 1]
      const b = img.px[i + 2]
      if (b >= 200 && b - r > 40) bleu++
      if (r >= 180 && r - g > 50 && b - g > 15) rouge++
    }
  }
  return { bleu, rouge }
}
/** Pixels où deux captures de la zone diffèrent (un canal > 2). */
function difference(a, b, rect = null) {
  let n = 0
  for (let y = 0; y < a.h; y++) {
    for (let x = 0; x < a.w; x++) {
      if (rect !== null && (x + ZONE.x < rect[0] || x + ZONE.x > rect[2] || y + ZONE.y < rect[1] || y + ZONE.y > rect[3])) continue
      const i = (y * a.w + x) * a.bpp
      if (Math.abs(a.px[i] - b.px[i]) > 2 || Math.abs(a.px[i + 1] - b.px[i + 1]) > 2 || Math.abs(a.px[i + 2] - b.px[i + 2]) > 2) n++
    }
  }
  return n
}
const instructionsLasso = (page) => page.evaluate(() => window.__lassoDuStage().context.instructions.length)
const selection = (page) => page.evaluate(() => window.__encre.selectionIds().length)
const reposPilote = async (page) => {
  await arreter(page)
  try {
    return await piloter(page, 20)
  } finally {
    await repartir(page)
  }
}
/** Après un geste, le repos revient-il à 0 reconstruction ? (mesuré UNE fois) */
async function casRepos(j, page, nom) {
  const r = await reposPilote(page)
  j.cas(nom, '0 reconstruction du groupe du stage sur 20 frames pilotées',
    `${somme(r.par)} (causes : ${r.causes.join(' ') || '—'})`, somme(r.par) === 0)
}
/** Le même, ET le groupe des surcouches (A81) : une surcouche immobile ne
 * reconstruit rien. */
async function casReposSurcouches(j, page, nom) {
  const r = await reposPilote(page)
  j.cas(nom, '0 reconstruction du groupe du stage ET de celui des surcouches sur 20 frames pilotées',
    `stage ${somme(r.par)} · surcouches ${somme(r.parS)} (causes : ${r.causes.join(' ') || '—'})`, somme(r.par) === 0 && somme(r.parS) === 0)
}

/** Le lasso du décor : un rectangle à main levée de (400,300) à (800,500), qui
 * enferme le trait (520→680, y 400) à ≥ 90 px de distance. */
const LASSO_PTS = [
  ...segment(400, 300, 800, 300, 24), ...segment(800, 300, 800, 500, 12),
  ...segment(800, 500, 400, 500, 24), ...segment(400, 500, 400, 304, 12),
]
/** Le bord HAUT du lasso, loin du trait, de sa teinte et de sa boîte de sélection. */
const BORD_HAUT = [420, 290, 780, 310]

async function sectionP(j, query, tag) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query, w: W, h: H, base: BASE })
  try {
    await frame(page, 8)
    const vivants = () => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    const n0 = await vivants()
    await choisirOutil(page, 'stylo')
    await geste(cdp, segment(520, 400, 680, 400, 24, 0.6), { type: 'pen' })
    await page.waitForTimeout(450) // le fondu de naissance court en ms RÉELLES (n°46)
    const n1 = await vivants()
    await installer(page)
    await choisirOutil(page, 'lasso')
    await choisirModeSelection(page, 'lasso')
    await page.waitForTimeout(150)
    const avant = await capturer(page)
    const avant2 = await capturer(page)
    const papier = compter(avant)
    const encre = (() => {
      let n = 0
      for (let i = 0; i < avant.px.length; i += avant.bpp) if (0.299 * avant.px[i] + 0.587 * avant.px[i + 1] + 0.114 * avant.px[i + 2] < 200) n++
      return n
    })()
    j.cas(`${tag} prémisse · zone stable, trait posé et visible, AUCUN bleu ni rouge`, '2 captures identiques, 0 bleu, 0 rouge, 1 trait de plus (document), encre dans la zone',
      `Δ ${difference(avant, avant2)} · ${papier.bleu} bleu · ${papier.rouge} rouge · traits ${n0} → ${n1} · encre ${encre} px`,
      difference(avant, avant2) === 0 && papier.bleu === 0 && papier.rouge === 0 && n1 === n0 + 1 && encre > 100)
    await casRepos(j, page, `${tag} prémisse · repos sous l'outil lasso`)

    /* ── 1. lasso VIF → relâché (frontière) → Échap ── */
    await geste(cdp, LASSO_PTS, { type: 'pen', sansRelache: true })
    const vif = compter(await capturer(page), BORD_HAUT)
    const insVif = await instructionsLasso(page)
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 400, y: 304, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
    await page.waitForTimeout(150)
    const sel = await selection(page)
    const front = compter(await capturer(page), BORD_HAUT)
    const insFront = await instructionsLasso(page)
    j.cas(`${tag} 1 · lasso VIF puis FRONTIÈRE : l'overlay apparaît`, 'bleu > 0 au tracé et après le relâché, Graphics du lasso non vide, 1 trait sélectionné',
      `vif ${vif.bleu} bleu (${insVif} instr.) · frontière ${front.bleu} bleu (${insFront} instr.) · sélection ${sel}`, vif.bleu > 0 && insVif > 0 && front.bleu > 0 && insFront > 0 && sel === 1)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    const apres1 = await capturer(page)
    j.cas(`${tag} 1 · Échap : l'overlay DISPARAÎT`, 'zone identique à la capture d’avant, 0 instruction, 0 sélection',
      `Δ ${difference(avant, apres1)} px · ${await instructionsLasso(page)} instr. · sélection ${await selection(page)}`,
      difference(avant, apres1) === 0 && (await instructionsLasso(page)) === 0 && (await selection(page)) === 0)
    await casRepos(j, page, `${tag} 1 · retour au repos (lasso)`)

    /* ── 2. Échap PENDANT le tracé ── */
    await geste(cdp, LASSO_PTS.slice(0, 40), { type: 'pen', sansRelache: true })
    const vif2 = compter(await capturer(page), BORD_HAUT)
    await page.keyboard.press('Escape')
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 800, y: 400, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
    await page.waitForTimeout(400)
    const apres2 = await capturer(page)
    j.cas(`${tag} 2 · Échap PENDANT le tracé du lasso`, 'bleu > 0 pendant, puis zone identique à avant, 0 instruction, 0 sélection',
      `pendant ${vif2.bleu} bleu · après Δ ${difference(avant, apres2)} px · ${await instructionsLasso(page)} instr. · sélection ${await selection(page)}`,
      vif2.bleu > 0 && difference(avant, apres2) === 0 && (await instructionsLasso(page)) === 0 && (await selection(page)) === 0)

    /* ── 3. RECTANGLE → changement d'outil ── */
    await choisirModeSelection(page, 'rect')
    await geste(cdp, segment(400, 300, 800, 500, 16), { type: 'pen', sansRelache: true })
    const vif3 = compter(await capturer(page), BORD_HAUT)
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 800, y: 500, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
    await page.waitForTimeout(150)
    const sel3 = await selection(page)
    const front3 = compter(await capturer(page), BORD_HAUT)
    await choisirOutil(page, 'stylo')
    await page.waitForTimeout(500)
    const apres3 = await capturer(page)
    j.cas(`${tag} 3 · rectangle (vif, frontière) puis CHANGEMENT D'OUTIL`, 'bleu > 0 au tracé et à la frontière, 1 sélectionné ; puis zone identique à avant, 0 instruction',
      `vif ${vif3.bleu} · frontière ${front3.bleu} · sélection ${sel3} · après Δ ${difference(avant, apres3)} px · ${await instructionsLasso(page)} instr.`,
      vif3.bleu > 0 && front3.bleu > 0 && sel3 === 1 && difference(avant, apres3) === 0 && (await instructionsLasso(page)) === 0)
    await casRepos(j, page, `${tag} 3 · retour au repos (brosse)`)

    /* ── 4. POLYGONAL : le chemin ouvert, puis Échap ── */
    await choisirOutil(page, 'lasso')
    await choisirModeSelection(page, 'polygonal')
    await page.waitForTimeout(150)
    const avant4 = await capturer(page)
    for (const [x, y] of [[400, 300], [800, 300], [800, 500]]) {
      await geste(cdp, [[x, y]], { type: 'pen' })
      await page.waitForTimeout(120)
    }
    const vif4 = compter(await capturer(page), BORD_HAUT)
    const ins4 = await instructionsLasso(page)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    const apres4 = await capturer(page)
    j.cas(`${tag} 4 · polygonal (chemin OUVERT à 3 sommets) puis Échap`, 'bleu > 0 et Graphics non vide sur le chemin ; puis zone identique à avant, 0 instruction',
      `chemin ${vif4.bleu} bleu (${ins4} instr.) · après Δ ${difference(avant4, apres4)} px · ${await instructionsLasso(page)} instr.`,
      vif4.bleu > 0 && ins4 > 0 && difference(avant4, apres4) === 0 && (await instructionsLasso(page)) === 0)

    /* ── 5. lasso À CHEVAL (découpe en attente), puis Échap : le trait revient intact ── */
    await choisirModeSelection(page, 'lasso')
    await page.waitForTimeout(150)
    const cheval = [
      ...segment(400, 300, 600, 300, 12), ...segment(600, 300, 600, 500, 12),
      ...segment(600, 500, 400, 500, 12), ...segment(400, 500, 400, 304, 12),
    ]
    await geste(cdp, cheval, { type: 'pen' })
    await page.waitForTimeout(250)
    const decoupe = await page.evaluate(() => window.__encre.decoupeEnAttente().length)
    const front5 = compter(await capturer(page), [420, 290, 580, 310])
    await page.keyboard.press('Escape')
    await page.waitForTimeout(600)
    const apres5 = await capturer(page)
    j.cas(`${tag} 5 · lasso À CHEVAL (découpe en attente) puis Échap`, '1 découpe en attente, frontière bleue ; puis zone identique à avant (trait intact), 0 instruction',
      `découpes ${decoupe} · frontière ${front5.bleu} bleu · après Δ ${difference(avant, apres5)} px · ${await instructionsLasso(page)} instr.`,
      decoupe === 1 && front5.bleu > 0 && difference(avant, apres5) === 0 && (await instructionsLasso(page)) === 0)

    /* ── 6. LAME : le tracé rouge, puis le relâché ── */
    await choisirOutil(page, 'cutter')
    await page.waitForTimeout(150)
    const avant6 = await capturer(page)
    // La lame AU-DESSUS du trait, et au-dessus de la boîte de transformation
    // qui sélectionne les morceaux après la coupe (sa poignée de rotation monte
    // jusqu'à y ≈ 360) : là, jamais d'encre ni de poignée.
    const HORS_TRAIT = [585, 305, 615, 345]
    await geste(cdp, segment(600, 300, 600, 500, 16), { type: 'pen', sansRelache: true })
    const vif6 = compter(await capturer(page), HORS_TRAIT)
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 600, y: 500, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
    await page.waitForTimeout(500)
    const apres6 = await capturer(page)
    const ins6 = await page.evaluate(() => window.__surcouche('lame').context.instructions.length)
    const sel6 = await selection(page)
    j.cas(`${tag} 6 · LAME : tracé rouge, puis relâché`, 'rouge > 0 pendant ; après, 0 rouge, la zone hors trait identique à avant, Graphics de la lame vide, 2 morceaux sélectionnés',
      `pendant ${vif6.rouge} rouge · après Δ ${difference(avant6, apres6, HORS_TRAIT)} px, ${compter(apres6, HORS_TRAIT).rouge} rouge (hors trait), ${compter(apres6).rouge} rouge (zone) · ${ins6} instr. · sélection ${sel6}`,
      vif6.rouge > 0 && difference(avant6, apres6, HORS_TRAIT) === 0 && compter(apres6).rouge === 0 && ins6 === 0 && sel6 === 2)
    // La coupe SÉLECTIONNE les morceaux : depuis A81, la boîte vivante ne se
    // redessine plus au repos (mémo de `drawSelectionBox`) — 0 reconstruction du
    // groupe du stage ET de celui des surcouches. Puis on la referme.
    await page.waitForTimeout(400)
    await casReposSurcouches(j, page, `${tag} 6 · sélection VIVANTE après la lame (boîte, poignées), au repos — A81`)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
    await casRepos(j, page, `${tag} 6 · Échap après la lame, retour au repos`)

    /**
     * CONTRE-PREUVE de l'oracle : un tracé LAISSÉ dans le Graphics du lasso. Il
     * faut le peindre ticker ARRÊTÉ et rendre à la main : ticker vivant,
     * `drawSelectionLasso` l'effacerait à la frame suivante (sans sélection, un
     * Graphics qui porte des instructions est vidé — le correctif lui-même).
     */
    await page.evaluate(() => {
      const E = window.__encre
      E.app.ticker.stop()
      window.__lassoDuStage().moveTo(420, 300).lineTo(780, 300).stroke({ color: 0x0a84ff, width: 1.5 })
      E.stack.compose(E.camera)
      E.app.render()
    })
    let reste
    try {
      reste = decoderPng(await page.screenshot({ type: 'png', clip: ZONE }))
    } finally {
      await page.evaluate(() => {
        window.__lassoDuStage().clear()
        window.__encre.app.ticker.start()
      })
    }
    j.cas(`${tag} CP · un tracé laissé dans le Graphics du lasso : l'oracle le voit-il ?`, 'zone identique à avant, 0 bleu (ce serait un oracle aveugle)',
      `Δ ${difference(avant6, reste, BORD_HAUT)} px · ${compter(reste, BORD_HAUT).bleu} bleu`,
      difference(avant6, reste, BORD_HAUT) === 0 && compter(reste, BORD_HAUT).bleu === 0, { contrePreuve: true })
    j.cas(`${tag} aucune erreur de page`, '[]', erreurs.slice(0, 2), erreurs.length === 0)
  } finally {
    await fermer()
  }
}

/* ───────────────────────── (S) les surcouches vivantes (A81) ───────────────────────── */

/**
 * LES DÉCORS de (S) et de (T) : le léger direct, le dense chunké, et le dense
 * LEGACY dézoomé — le pire cas, le calque ENTIER dans le groupe du stage (sa
 * prémisse ≥ 2 000 renderables est vérifiée par (R)). `BANC_DECORS_S=0,2`
 * rejoue certains (indices de cette table).
 */
const TOUS_DECORS_S = [TOUS_DECORS[0], TOUS_DECORS[1], TOUS_DECORS[4]]
const DECORS_S = process.env.BANC_DECORS_S === undefined
  ? TOUS_DECORS_S
  : process.env.BANC_DECORS_S.split(',').map((i) => TOUS_DECORS_S[Number(i)]).filter((d) => d !== undefined)

const dansVue = (p) => p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H

/** Une sélection RECTANGLE au centre de la vue, par les vrais contrôles. Rend
 * le nombre de traits pris, les instructions du Graphics de la boîte et les
 * poignées (px écran) — la prémisse de tout ce qui suit. */
async function selectionnerRect(page, cdp, [x0, y0, x1, y1] = [440, 260, 840, 540]) {
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'rect')
  await geste(cdp, segment(x0, y0, x1, y1, 16), { type: 'pen' })
  await page.waitForTimeout(500)
  await frame(page, 4)
  return page.evaluate(() => ({
    n: window.__encre.selectionIds().length,
    instr: window.__surcouche('selection').context.instructions.length,
    poignees: window.__encre.poignees(),
  }))
}

/** Un trait à soi au centre, PUIS la sélection rectangle : le décor léger
 * (`?seed=1`, un trait au hasard) n'en a pas dans le rectangle. */
async function traitEtSelection(page, cdp) {
  await choisirOutil(page, 'stylo')
  await geste(cdp, segment(560, 400, 720, 400, 24, 0.6), { type: 'pen' })
  await page.waitForTimeout(450) // fondu de naissance, en ms RÉELLES (n°46)
  return selectionnerRect(page, cdp)
}

/** Un SURVOL (aucun bouton) : le `pointermove` de la gomme qui ne gomme pas. */
const survol = (cdp, x, y) =>
  cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0, pointerType: 'mouse' })

/** L'anneau de la gomme tel qu'il est posé à l'ÉCRAN : bornes du Graphics
 * (épaisseur comprise), centre, demi-largeur, instructions. Témoin et correctif
 * se lisent pareil — le témoin trace en (x, y), le correctif en (0, 0) et
 * déplace le Graphics. */
/** Le RAYON attendu de l'anneau pour une taille de gomme (TS) : la zone que la
 * gomme touche — `taille/2` en Pixel (un trait de diamètre `taille`), `taille`
 * en Trait entier (disque de touche). Avant TS, `taille` dans les deux modes. */
const rayonDe = (page, taille) =>
  page.evaluate((t) => (window.__encre.tools.eraserMode === 'pixel' ? t / 2 : t), taille)
const anneau = (page) => page.evaluate(() => {
  const g = window.__surcouche('gomme')
  const n = g.context.instructions.length
  if (n === 0 || !g.visible) return { n, cx: NaN, cy: NaN, demi: NaN }
  const b = g.getBounds()
  return { n, cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2, demi: (b.maxX - b.minX) / 2 }
})

/** Les bornes à l'écran du Graphics de la boîte (cadre, tiges, poignées). */
const bornesBoite = (page) => page.evaluate(() => {
  const g = window.__surcouche('selection')
  if (g.context.instructions.length === 0) return null
  const b = g.getBounds()
  return [b.minX, b.minY, b.maxX, b.maxY]
})

/**
 * (S) — A81 : une surcouche VIVANTE mais immobile ne reconstruit RIEN, et une
 * surcouche qui change ne reconstruit que SON groupe.
 *  1. SÉLECTION AU REPOS (boîte, tiges, poignées tracées) : 0/0 sur 30 frames.
 *  2. UN PAN D'1 PX : la boîte DOIT suivre (le mémo tombe sur la vue — n°51) —
 *     reconstruction du seul groupe des surcouches, bornes déplacées d'1 px
 *     comme les poignées ; puis de nouveau 0/0.
 *  3. GOMME AU SURVOL : 20 mouvements, 0/0, l'anneau centré sur la pointe.
 *  4. Sa TAILLE change (contre-preuve du mémo de l'anneau) : retracé (1 du
 *     groupe des surcouches), rayon suivi ; « TOUS LES CALQUES » : le second
 *     anneau.
 *  5. CHANGEMENT D'OUTIL : l'anneau disparaît, le repos revient à 0/0.
 */
async function sectionS(j) {
  for (const d of DECORS_S) {
    const { page, cdp, erreurs, fermer } = await ouvrirDecor(BASE, d)
    try {
      /* ── 1. sélection au repos ── */
      const s = await traitEtSelection(page, cdp)
      const okSel = s.n >= 1 && s.instr > 0 && s.poignees !== null && dansVue(s.poignees.nw) && dansVue(s.poignees.se)
      j.cas(`(S) ${d.nom} · prémisse : une sélection vivante, sa boîte tracée, ses poignées dans la vue`, '≥ 1 trait pris, Graphics de la boîte non vide, poignées nw/se dans la vue',
        `${s.n} trait(s) · ${s.instr} instr. · nw ${s.poignees ? s.poignees.nw.map((v) => v.toFixed(1)).join(',') : '—'} · se ${s.poignees ? s.poignees.se.map((v) => v.toFixed(1)).join(',') : '—'}`,
        okSel)
      if (!okSel) continue
      // Teinte, barre, montages : la convergence en ms RÉELLES (n°46).
      await page.waitForTimeout(800)
      await frame(page, 10)
      await arreter(page)
      let repos
      let pan
      let apresPan
      let force
      let b0
      let b1
      let p0
      let p1
      try {
        repos = await piloter(page, 30)
        b0 = await bornesBoite(page)
        p0 = await page.evaluate(() => window.__encre.poignees().nw)
        await page.evaluate(() => window.__encre.camera.panDirect(1, 0))
        pan = await piloter(page, 2)
        b1 = await bornesBoite(page)
        p1 = await page.evaluate(() => window.__encre.poignees().nw)
        apresPan = await piloter(page, 20)
        // CONTRE-PREUVE du compteur des surcouches : la boîte vidée de force à
        // chaque frame (un écrivain ÉTRANGER au mémo — la boîte disparaît
        // jusqu'au prochain changement de clef, c'est le contrat écrit sur
        // `selBoxDrawn` : tout passe par `clearSelGfx`).
        force = await piloter(page, 10, 'selection')
      } finally {
        await repartir(page)
      }
      j.cas(`(S) ${d.nom} · SÉLECTION AU REPOS, 30 frames pilotées`, 'groupe du stage 0 · groupe des surcouches 0',
        `stage ${somme(repos.par)} · surcouches ${somme(repos.parS)} (causes : ${repos.causes.join(' ') || '—'})`,
        somme(repos.par) === 0 && somme(repos.parS) === 0)
      const dx = b0 && b1 ? b1[0] - b0[0] : NaN
      const dxp = p1[0] - p0[0]
      j.cas(`(S) ${d.nom} · PAN d'1 px : la boîte suit (le mémo tombe sur la vue)`, 'groupe des surcouches reconstruit ≥ 1 fois ; bornes de la boîte déplacées comme les poignées (Δx = −1 px) ; puis surcouches 0 sur 20',
        `surcouches ${somme(pan.parS)} · stage ${somme(pan.par)} · Δx bornes ${dx.toFixed(4)} · Δx poignée nw ${dxp.toFixed(4)} · après : surcouches ${somme(apresPan.parS)}, stage ${somme(apresPan.par)}`,
        somme(pan.parS) >= 1 && Math.abs(dx - dxp) < 1e-3 && Math.abs(dxp + 1) < 1e-3 && somme(apresPan.parS) === 0)
      j.cas(`(S) ${d.nom} · CP · la boîte vidée de force à chaque frame : le compteur des surcouches le voit-il ?`, '0 reconstruction du groupe des surcouches (ce serait une sonde aveugle)',
        `surcouches ${somme(force.parS)} · stage ${somme(force.par)} sur 10`, somme(force.parS) === 0, { contrePreuve: true })

      /* ── 3. gomme au survol ── */
      await page.keyboard.press('Escape')
      await choisirOutil(page, 'gomme')
      await survol(cdp, 590, 400)
      await frame(page, 4)
      await arreter(page)
      const trace = []
      const traceS = []
      let a1
      let a2
      let a3
      let taille
      let tous
      let r0
      let rA = NaN
      let x = 0
      let y = 0
      try {
        for (let k = 0; k < 20; k++) {
          x = 600 + 9 * k
          y = 400 + 4 * k
          await survol(cdp, x, y)
          const r = await piloter(page, 1)
          trace.push(r.par[0])
          traceS.push(r.parS[0])
        }
        a1 = await anneau(page)
        r0 = await page.evaluate(() => window.__encre.tools.eraserSettings.size)
        await page.evaluate((r) => { window.__encre.tools.eraserSettings.size = r + 6 }, r0)
        await survol(cdp, x + 5, y)
        taille = await piloter(page, 1)
        a2 = await anneau(page)
        await page.evaluate(() => window.__encre.tools.setEraserAllLayers(true))
        await survol(cdp, x + 10, y)
        tous = await piloter(page, 1)
        a3 = await anneau(page)
        rA = await rayonDe(page, r0 + 6)
        await page.evaluate((r) => {
          window.__encre.tools.setEraserAllLayers(false)
          window.__encre.tools.eraserSettings.size = r
        }, r0)
        await survol(cdp, x, y)
        await piloter(page, 2)
      } finally {
        await repartir(page)
      }
      j.cas(`(S) ${d.nom} · GOMME AU SURVOL, 20 mouvements (1 frame chacun)`, 'groupe du stage 0 · groupe des surcouches 0 · l’anneau centré sur la pointe (± 0,5 px)',
        `stage ${somme(trace)} · surcouches ${somme(traceS)} · anneau (${a1.cx.toFixed(2)}, ${a1.cy.toFixed(2)}) pour la pointe (${x}, ${y}), ${a1.n} instr.`,
        somme(trace) === 0 && somme(traceS) === 0 && a1.n > 0 && Math.abs(a1.cx - x) <= 0.5 && Math.abs(a1.cy - y) <= 0.5)
      j.cas(`(S) ${d.nom} · gomme : sa TAILLE change (+6 px), un survol`, 'retracé : surcouches 1, stage 0 ; demi-largeur = rayon de la zone touchée (TS : taille/2 en Pixel) + 0,75 (épaisseur 1,5) au ± 0,6 px près',
        `surcouches ${taille.parS[0]} · stage ${taille.par[0]} · demi ${a1.demi.toFixed(2)} → ${a2.demi.toFixed(2)} (taille ${r0} → ${r0 + 6}, rayon attendu ${rA})`,
        taille.parS[0] === 1 && taille.par[0] === 0 && Math.abs(a2.demi - (rA + 0.75)) <= 0.6 && Math.abs(a2.cx - (x + 5)) <= 0.5)
      j.cas(`(S) ${d.nom} · gomme : portée « TOUS LES CALQUES », un survol`, 'le second anneau (rayon + 4) : surcouches 1, stage 0 ; demi-largeur = rayon + 4 + 0,5',
        `surcouches ${tous.parS[0]} · stage ${tous.par[0]} · demi ${a3.demi.toFixed(2)} · ${a3.n} instr.`,
        tous.parS[0] === 1 && tous.par[0] === 0 && Math.abs(a3.demi - (rA + 4.5)) <= 0.6 && a3.n > a2.n)

      /* ── 5. changement d'outil ── */
      await choisirOutil(page, 'stylo')
      await page.waitForTimeout(200)
      const a4 = await anneau(page)
      j.cas(`(S) ${d.nom} · changement d'outil : l'anneau disparaît`, 'Graphics de la gomme vide', `${a4.n} instr.`, a4.n === 0)
      await casReposSurcouches(j, page, `(S) ${d.nom} · repos sous la brosse après la gomme`)
      j.cas(`(S) ${d.nom} · aucune erreur de page`, '[]', erreurs.slice(0, 2), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
}

/* ───────────────────── (X) les overlays au pixel, témoin contre ce build (A81) ───────────────────── */

/** L'écran PRÉSENTÉ entier (compositeur) : la barre de sélection, qui se place
 * d'après l'emprise de la boîte (`syncBarreGeste`), en fait partie. */
const ECRAN = { x: 0, y: 0, width: W, height: H }
const capturerEcran = async (page) => {
  await frame(page, 4)
  return decoderPng(await page.screenshot({ type: 'png', clip: ECRAN }))
}
/** Pixels qui diffèrent (un canal > 2) et le pire écart de canal. */
function ecart(a, b) {
  let n = 0
  let pire = 0
  for (let i = 0; i < a.px.length; i += a.bpp) {
    const d = Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2]))
    if (d > 2) n++
    if (d > pire) pire = d
  }
  return { n, pire }
}
/** Les teintes des surcouches dans une capture : l'accent BLEU (cadre,
 * poignées d'échelle), le JAUNE (nœud de boîte, guide jaune), le VERT (nœud de
 * rotation), le ROUGEÂTRE de la référence (aplat rouge à 50 %). */
function teintes(img) {
  let bleu = 0
  let jaune = 0
  let vert = 0
  let rouge = 0
  for (let i = 0; i < img.px.length; i += img.bpp) {
    const r = img.px[i]
    const g = img.px[i + 1]
    const b = img.px[i + 2]
    if (b >= 200 && b - r > 40) bleu++
    if (r >= 200 && g >= 170 && b <= 90) jaune++
    if (g >= 150 && r <= 120 && b <= 140 && g - r > 50) vert++
    if (r >= 200 && r - g > 80 && r - b > 80) rouge++
  }
  return { bleu, jaune, vert, rouge }
}

/* La référence (les helpers de `banc-reference-composite.mjs`, recopiés) : une
 * image PNG rouge unie par le VRAI sélecteur, la case « Au-dessus de l'encre ». */
async function pngRouge(page) {
  const url = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 48
    const x = c.getContext('2d')
    x.fillStyle = '#ff0000'
    x.fillRect(0, 0, 64, 48)
    return c.toDataURL('image/png')
  })
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
}
async function importerReference(page) {
  await page.setInputFiles('#ref-fichier', { name: 'rouge.png', mimeType: 'image/png', buffer: await pngRouge(page) })
  await page.waitForFunction(() => window.__encre.reference().chargee === true, null, { timeout: 10000 })
  await frame(page, 3)
}
const panneauOuvert = (page, id) => page.evaluate((i) => document.getElementById(i).classList.contains('ouvert'), id)
async function panneauActions(page, veut) {
  for (let i = 0; i < 3 && (await panneauOuvert(page, 'actions')) !== veut; i++) {
    await page.click('#btn-actions')
    await page.waitForTimeout(160)
  }
  if ((await panneauOuvert(page, 'actions')) !== veut) throw new Error(`le panneau #actions refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  await frame(page, 2)
}
async function referenceDessus(page) {
  await panneauActions(page, true)
  await page.check('#ref-dessus')
  await page.waitForTimeout(120)
  await panneauActions(page, false)
  await frame(page, 3)
}
async function referenceRetirer(page) {
  await panneauActions(page, true)
  await page.click('#ref-retirer')
  await page.waitForTimeout(120)
  await panneauActions(page, false)
  await frame(page, 3)
}

/** Les points du BORD HAUT de la boîte (entre ses poignées nw et ne) où il n'y
 * a RIEN sous la boîte (alpha nul au pick, AVANT la sélection) : là, l'export
 * doit rendre le papier — une surcouche dans l'image s'y verrait en bleu. */
const POINTS_BORD = 24

/** Le scénario de (X), joué À L'IDENTIQUE sur le témoin et sur ce build. */
async function scenarioX(base, query) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query, w: W, h: H, base })
  const r = { cap: {}, s: {} }
  try {
    await frame(page, 8)
    await page.waitForTimeout(2500)
    await frame(page, 20)
    await installer(page)
    // Ce qu'il y a SOUS les futures surcouches, avant elles (pick du stage).
    const fondPick = (pts) => page.evaluate((pts) => pts.map(([x, y]) => window.__encre.pick(x, y)), pts)

    /* 1. la boîte au repos ; puis 1 px de pan (contre-preuve du comparateur), et retour */
    const sel = await selectionnerRect(page, cdp)
    r.s.selection = { n: sel.n, instr: sel.instr }
    await page.waitForTimeout(700)
    r.cap.repos = await capturerEcran(page)
    r.cap.repos2 = await capturerEcran(page)
    await page.evaluate(() => window.__encre.camera.panDirect(1, 0))
    r.cap.pan1 = await capturerEcran(page)
    await page.evaluate(() => window.__encre.camera.panDirect(-1, 0))
    r.cap.retour = await capturerEcran(page)

    /* 2. export PNG pendant la sélection : aucune surcouche dans l'image */
    const q = await page.evaluate(() => window.__encre.poignees())
    const bord = []
    for (let i = 1; i < POINTS_BORD; i++) {
      const t = i / POINTS_BORD
      bord.push([Math.round(q.nw[0] + (q.ne[0] - q.nw[0]) * t), Math.round(q.nw[1] + (q.ne[1] - q.nw[1]) * t)])
    }
    const ecranBord = await fondPick(bord)
    await page.evaluate(() => { window.__encre.exporter({ cadre: 'vue' }) })
    r.s.export = await page.evaluate((pts) => pts.map(([x, y]) => window.__encre.exportPixel(x, y)), bord)
    r.s.exportEcran = ecranBord
    r.s.apresExport = await fondPick(bord)

    /* 3. le nœud JAUNE : la boîte tourne de ~25° (angle de boîte, époque) */
    {
      const c = [(q.nw[0] + q.se[0]) / 2, (q.nw[1] + q.se[1]) / 2]
      const [bx, by] = q.boxrot
      const ray = Math.hypot(bx - c[0], by - c[1])
      const a0 = Math.atan2(by - c[1], bx - c[0])
      const arc = []
      for (let i = 0; i <= 12; i++) {
        const a = a0 + ((25 * Math.PI) / 180) * (i / 12)
        arc.push([c[0] + ray * Math.cos(a), c[1] + ray * Math.sin(a)])
      }
      await geste(cdp, arc, { type: 'pen' })
      await page.waitForTimeout(500)
      r.s.angleBoite = await page.evaluate(() => window.__encre.coutCadre(1).angleCadre)
      r.cap.angleBoite = await capturerEcran(page)
    }

    /* 4. le canevas tourné de 30° */
    await page.evaluate(() => window.__encre.camera.setAngle(Math.PI / 6))
    await page.waitForTimeout(400)
    r.cap.canevasTourne = await capturerEcran(page)
    await page.evaluate(() => window.__encre.camera.setAngle(0))
    await page.waitForTimeout(300)
    await frame(page, 6)

    /* 5. glissement AIMANTÉ, capturé PENDANT le geste (guides de snap allumés) */
    await reglerMagnetisme(page, true)
    try {
      const p = await page.evaluate(() => window.__encre.poignees())
      const c = [(p.nw[0] + p.se[0]) / 2, (p.nw[1] + p.se[1]) / 2]
      await geste(cdp, segment(c[0], c[1], W / 2 + 3, H / 2 + 2, 20), { type: 'pen', sansRelache: true })
      await page.waitForTimeout(300)
      r.s.guides = await page.evaluate(() => {
        const a = window.__encre.accrochage()
        return { x: a.guideX, y: a.guideY }
      })
      r.cap.glisse = await capturerEcran(page)
      await relacher(cdp, W / 2 + 3, H / 2 + 2)
      await page.waitForTimeout(500)
      r.cap.apresGlisse = await capturerEcran(page)
    } finally {
      await reglerMagnetisme(page, false)
    }

    /* 6. la référence AU-DESSUS, par-dessus la boîte */
    await importerReference(page)
    await referenceDessus(page)
    await page.waitForTimeout(300)
    r.cap.reference = await capturerEcran(page)
    r.s.ordre = await page.evaluate(() => {
      const E = window.__encre
      const ch = E.app.stage.children
      const ref = ch.findIndex((c) => c !== E.stack.host && c !== E.tiles.layer && c.label !== 'surcouches' && !(c.context) && c.children.length > 0)
      const surc = typeof E.surcouches === 'function'
        ? ch.indexOf(E.surcouches().groupe)
        : ch.findIndex((c) => c.context !== undefined) // témoin : la 1re surcouche
      return { ref, surc, n: ch.length }
    })
    await referenceRetirer(page)

    /* 7. la gomme : l'anneau au survol, sa taille, « tous les calques », l'export */
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    await choisirOutil(page, 'gomme')
    const PG = [610, 380]
    await survol(cdp, PG[0], PG[1])
    await page.waitForTimeout(200)
    r.cap.gomme = await capturerEcran(page)
    r.s.gomme = await anneau(page)
    await page.evaluate(() => { window.__encre.tools.eraserSettings.size += 15 })
    await survol(cdp, 700, 430)
    await page.waitForTimeout(200)
    r.cap.gommeTaille = await capturerEcran(page)
    r.s.gommeTaille = await anneau(page)
    await page.evaluate(() => window.__encre.tools.setEraserAllLayers(true))
    await survol(cdp, 720, 440)
    await page.waitForTimeout(200)
    r.cap.gommeTous = await capturerEcran(page)
    r.s.gommeTous = await anneau(page)
    // L'export pendant le survol : les points de l'anneau intérieur.
    const ra = await rayonDe(page, await page.evaluate(() => window.__encre.tools.eraserSettings.size))
    const ptsAnneau = []
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      ptsAnneau.push([Math.round(720 + ra * Math.cos(a)), Math.round(440 + ra * Math.sin(a))])
    }
    r.s.anneauEcran = await fondPick(ptsAnneau)
    await page.evaluate(() => { window.__encre.exporter({ cadre: 'vue' }) })
    r.s.anneauExport = await page.evaluate((pts) => pts.map(([x, y]) => window.__encre.exportPixel(x, y)), ptsAnneau)
    await page.evaluate(() => window.__encre.tools.setEraserAllLayers(false))
    r.erreurs = erreurs.slice(0, 3)
  } finally {
    await fermer()
  }
  return r
}

/** L'ACCENT des surcouches (0a84ff), antialiasé sur papier compris — et PAS le
 * bleu d'encre du semis (2662d9, b = 217) : b ≥ 240. */
const estBleu = (p) => p !== null && p[2] >= 240 && p[2] - p[0] > 40
const estPapier = (p) => p !== null && Math.abs(p[0] - 247) <= 3 && Math.abs(p[1] - 245) <= 3 && Math.abs(p[2] - 240) <= 3

/**
 * (X) — LES OVERLAYS AU PIXEL, témoin (l'arbre d'avant, `ENCRE_URL_TEMOIN`)
 * contre ce build, sur l'ÉCRAN PRÉSENTÉ entier (barre de sélection comprise) :
 * boîte au repos, retour après 1 px de pan, boîte tournée au nœud jaune,
 * canevas tourné, glissement aimanté PENDANT le geste (guides), référence
 * au-dessus de la boîte, anneau de gomme (taille, tous les calques). Attendu :
 * IDENTIQUE au pixel pour tout ce qui passe par la boîte ; ≤ 3 niveaux de canal
 * pour l'anneau (tracé en (0,0) puis déplacé : un arrondi f32 au 1/10 000 de px
 * peut toucher l'antialiasing). Et l'EXPORT PNG ne porte aucune surcouche.
 * Contre-preuves : la capture d'1 px de pan doit DIFFÉRER du repos ; deux
 * captures du même état doivent être identiques (sinon l'oracle ne vaut rien).
 */
async function sectionX(j) {
  if (TEMOIN === null) {
    j.nonJoue('(X) overlays au pixel, témoin contre ce build', 'ENCRE_URL_TEMOIN absent — servir l’arbre d’avant (git archive HEAD) sur un autre port et le passer')
    return
  }
  for (const [query, tag] of [['?seed=8000', '(X)'], ['?seed=8000&legacy=1', '(X legacy)']]) {
    const t = await scenarioX(TEMOIN, query)
    const b = await scenarioX(BASE, query)
    j.cas(`${tag} prémisse · une sélection et sa boîte, les deux arbres`, '≥ 1 trait, boîte tracée, même sélection',
      `témoin ${JSON.stringify(t.s.selection)} · build ${JSON.stringify(b.s.selection)}`,
      b.s.selection.n >= 1 && b.s.selection.instr > 0 && t.s.selection.n === b.s.selection.n)
    j.cas(`${tag} prémisse · deux captures du même état sont identiques (oracle stable)`, 'Δ 0 dans chaque arbre',
      `témoin ${JSON.stringify(ecart(t.cap.repos, t.cap.repos2))} · build ${JSON.stringify(ecart(b.cap.repos, b.cap.repos2))}`,
      ecart(t.cap.repos, t.cap.repos2).n === 0 && ecart(b.cap.repos, b.cap.repos2).n === 0)
    j.cas(`${tag} CP · 1 px de pan change l'écran (le comparateur voit-il un écart ?)`, 'Δ 0 (ce serait un comparateur aveugle)',
      JSON.stringify(ecart(b.cap.repos, b.cap.pan1)), ecart(b.cap.repos, b.cap.pan1).n === 0, { contrePreuve: true })
    const tz = teintes(b.cap.repos)
    j.cas(`${tag} prémisse · la boîte est À L'ÉCRAN (cadre et poignées bleus, nœud jaune, nœud vert)`, 'bleu > 100, jaune > 10, vert > 10',
      JSON.stringify(tz), tz.bleu > 100 && tz.jaune > 10 && tz.vert > 10)
    for (const k of ['repos', 'pan1', 'retour', 'angleBoite', 'canevasTourne', 'glisse', 'apresGlisse', 'reference']) {
      const e = ecart(t.cap[k], b.cap[k])
      j.cas(`${tag} ${k} — témoin et build IDENTIQUES à l'écran`, 'Δ 0', JSON.stringify(e), e.n === 0)
    }
    j.cas(`${tag} retour après 1 px de pan : la boîte revient au pixel (mémo ré-armé sur la bonne clef)`, 'Δ 0 avec le repos d’avant',
      JSON.stringify(ecart(b.cap.repos, b.cap.retour)), ecart(b.cap.repos, b.cap.retour).n === 0)
    j.cas(`${tag} prémisse · le nœud jaune a tourné la boîte`, 'angle de boîte ≠ 0, le même dans les deux arbres',
      `témoin ${t.s.angleBoite}° · build ${b.s.angleBoite}°`, b.s.angleBoite !== 0 && t.s.angleBoite === b.s.angleBoite)
    j.cas(`${tag} prémisse · l'aimant a allumé un guide PENDANT le glissement`, 'guide X ou Y non nul, les mêmes dans les deux arbres',
      `témoin ${JSON.stringify(t.s.guides)} · build ${JSON.stringify(b.s.guides)}`,
      (b.s.guides.x !== null || b.s.guides.y !== null) && JSON.stringify(t.s.guides) === JSON.stringify(b.s.guides))
    const tr = teintes(b.cap.reference)
    j.cas(`${tag} référence AU-DESSUS : posée après le groupe des surcouches, visible (rougeâtre) avec la boîte`, 'indice de la référence > indice des surcouches ; rougeâtre > 1 000, bleu > 20',
      `build ${JSON.stringify(b.s.ordre)} · témoin ${JSON.stringify(t.s.ordre)} · ${JSON.stringify(tr)}`,
      b.s.ordre.ref > b.s.ordre.surc && b.s.ordre.surc >= 0 && tr.rouge > 1000 && tr.bleu > 20)
    // L'export : sur le bord haut de la boîte, l'écran montre l'accent avant
    // ET après la capture (les surcouches sont RENDUES) ; l'image, jamais.
    const n = b.s.export.length
    const bleusAvant = b.s.exportEcran.filter(estBleu).length
    const bleusApres = b.s.apresExport.filter(estBleu).length
    const bleusExport = b.s.export.filter(estBleu).length
    j.cas(`${tag} EXPORT PNG pendant la sélection : aucune surcouche dans l'image, et rendues après`, 'bord haut de la boîte : accent à l’écran avant et après (≥ moitié des points) ; 0 dans l’export',
      `écran avant ${bleusAvant}/${n} · après ${bleusApres}/${n} · export ${bleusExport}/${n} (ex. ${b.s.export.slice(0, 3).map((p) => p?.join(',')).join(' | ')})`,
      bleusAvant >= n / 2 && bleusApres >= n / 2 && bleusExport === 0)
    for (const k of ['gomme', 'gommeTaille', 'gommeTous']) {
      const e = ecart(t.cap[k], b.cap[k])
      j.cas(`${tag} ${k} — témoin et build à l'écran`, 'pire écart de canal ≤ 3 (arrondi f32 du tracé déplacé)', JSON.stringify(e), e.pire <= 3)
    }
    j.cas(`${tag} prémisse · l'anneau suit la pointe, sa taille, sa portée — les mêmes dans les deux arbres`, 'centres et demi-largeurs égaux au 1/100 de px ; l’anneau « tous » plus large',
      `témoin ${[t.s.gomme, t.s.gommeTaille, t.s.gommeTous].map((a) => `(${a.cx.toFixed(2)},${a.cy.toFixed(2)}) ±${a.demi.toFixed(2)}`).join(' ')} · build ${[b.s.gomme, b.s.gommeTaille, b.s.gommeTous].map((a) => `(${a.cx.toFixed(2)},${a.cy.toFixed(2)}) ±${a.demi.toFixed(2)}`).join(' ')}`,
      [['gomme'], ['gommeTaille'], ['gommeTous']].every(([k]) => Math.abs(t.s[k].cx - b.s[k].cx) < 0.01 && Math.abs(t.s[k].cy - b.s[k].cy) < 0.01 && Math.abs(t.s[k].demi - b.s[k].demi) < 0.01) &&
        b.s.gommeTous.demi > b.s.gommeTaille.demi && Math.abs(b.s.gomme.cx - 610) <= 0.5)
    const anneauVu = b.s.anneauEcran.filter((p) => p[3] > 0 && !estPapier(p)).length
    const anneauExport = b.s.anneauExport.filter((p) => p !== null && !estPapier(p)).length
    j.cas(`${tag} EXPORT PNG pendant le survol de la gomme : pas d'anneau dans l'image`, 'anneau à l’écran (prémisse : ≥ 8/16 points tracés) ; l’export rend le papier sur ≥ 14/16 (de l’encre peut passer dessous)',
      `écran ${anneauVu}/16 tracés · export ${16 - anneauExport}/16 papier`, anneauVu >= 8 && 16 - anneauExport >= 14)
    j.cas(`${tag} aucune erreur de page`, '0 / 0', `${t.erreurs.length} / ${b.erreurs.length} ${b.erreurs.join(' ')}`, t.erreurs.length === 0 && b.erreurs.length === 0)
  }
}

/* ───────────────────────── le témoin ───────────────────────── */

/**
 * LE TÉMOIN (`ENCRE_URL_TEMOIN` = l'arbre d'avant A81) DOIT TOMBER là où (S) est
 * vert : une sélection au repos y reconstruit le groupe du STAGE à chaque frame,
 * un survol de la gomme à chaque mouvement. Sans témoin, NON JOUÉ (code 3).
 */
async function sectionTemoin(j) {
  if (TEMOIN === null) {
    j.nonJoue('TÉMOIN · sélection au repos et gomme au survol sur l’arbre d’avant',
      'ENCRE_URL_TEMOIN absent — servir l’arbre d’avant (git archive HEAD) sur un autre port et le passer')
    return
  }
  const d = TOUS_DECORS[1]
  const { page, cdp, fermer } = await ouvrirDecor(TEMOIN, d)
  try {
    const s = await traitEtSelection(page, cdp)
    await page.waitForTimeout(800)
    await frame(page, 10)
    await arreter(page)
    let r
    try {
      r = await piloter(page, 30)
    } finally {
      await repartir(page)
    }
    j.cas(`TÉMOIN · ${d.nom} · SÉLECTION AU REPOS, 30 frames (l’arbre d’avant DOIT tomber)`, '0 reconstruction du groupe du stage',
      `${somme(r.par)} sur 30 · ${s.n} trait(s), ${s.instr} instr. (causes : ${r.causes.join(' ')})`, somme(r.par) === 0, { contrePreuve: true })
    await page.keyboard.press('Escape')
    await choisirOutil(page, 'gomme')
    await survol(cdp, 590, 400)
    await frame(page, 4)
    await arreter(page)
    const trace = []
    try {
      for (let k = 0; k < 20; k++) {
        await survol(cdp, 600 + 9 * k, 400 + 4 * k)
        trace.push((await piloter(page, 1)).par[0])
      }
    } finally {
      await repartir(page)
    }
    j.cas(`TÉMOIN · ${d.nom} · GOMME AU SURVOL, 20 mouvements (DOIT tomber)`, '0 reconstruction du groupe du stage',
      `${somme(trace)} sur 20`, somme(trace) === 0, { contrePreuve: true })
  } finally {
    await fermer()
  }
}

/**
 * `BANC_SECTIONS=R,P,L,S,X,W` (défaut : toutes) — le banc complet dépasse dix
 * minutes sur l'Air chargé ; chaque section se rejoue seule. R = reconstructions,
 * P = overlays en direct, L = overlays en `?legacy=1`, S = surcouches vivantes
 * (A81), X = overlays au pixel témoin contre build (A81), W = témoin. Chaque
 * section porte sa contre-preuve (R, P, L, X) ou EST une contre-preuve (W) ;
 * (S) s'appuie sur celles de (R) (les deux compteurs) et sur ses propres cas
 * qui DOIVENT reconstruire (pan, taille de la gomme).
 */
const SECTIONS = (process.env.BANC_SECTIONS ?? 'R,P,L,S,X,W').split(',')

await jouer('BANC — le groupe de rendu du stage au repos (A79) et les surcouches (A81)', async (j) => {
  if (SECTIONS.includes('R')) await sectionR(j)
  if (SECTIONS.includes('P')) await sectionP(j, '?seed=1', '(P)')
  if (SECTIONS.includes('L')) await sectionP(j, '?seed=1&legacy=1', '(P legacy)')
  if (SECTIONS.includes('S')) await sectionS(j)
  if (SECTIONS.includes('X')) await sectionX(j)
  if (SECTIONS.includes('W')) await sectionTemoin(j)
  if (TEMPS) await sectionT(j)
})
