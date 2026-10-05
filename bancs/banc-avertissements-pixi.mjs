/**
 * BANC DES AVERTISSEMENTS PIXI (constat A75) — « aucun mesh ne porte un
 * attribut que son programme ne lit pas ».
 *
 * ═══ LE CONSTAT ═══
 *
 * Console de Reda (01/10 soir, 111 traits restaurés) : 499 × « PixiJS Warning:
 * Attribute aUV is not present in the shader, but is present in the geometry »
 * puis « too many warnings ». Pixi PLAFONNE à 500 (`utils/logging/warn`) : au-
 * delà, sa console est MUETTE pour tout autre souci.
 *
 * ═══ LE MÉCANISME (lu au source de Pixi 8.19, pas supposé) ═══
 *
 * `GlGeometrySystem.initGeometryVao` appelle `ensureAttributes` à la CRÉATION de
 * chaque VAO géométrie × programme (jamais ensuite : le VAO est mis en cache sur
 * la géométrie). Tout attribut de la géométrie absent des attributs ACTIFS du
 * programme y est averti. Un `MeshSimple` porte TOUJOURS `aUV` (`MeshGeometry`
 * la crée d'office) ; le shader maison des meshes (`grain.ts`) ne lit
 * qu'`aPosition`. D'où UN avertissement par mesh NEUF sous ce shader — trait
 * grainé sous verrou d'épaisseur (re-tessellé, donc remonté, à chaque cran de
 * zoom), trait sous loupe, glissé, aperçu de découpe, `?legacy=1` grainé — et
 * un par session pour le ruban vif grainé. Mesuré au diagnostic de la tranche
 * (sonde jetable, sur e42c153) : 111 traits « Stylo bille » sous verrou = 112
 * avertissements au tracé puis 20 à 54 PAR CRAN de molette — l'ordre de grandeur
 * de la console de Reda. Ce banc-ci en joue une version courte (4 traits).
 *
 * ═══ CE QU'IL PROUVE ═══
 *
 * Chaque phase monte un GENRE de mesh et compte les avertissements Pixi qu'elle
 * déclenche sur la console RÉELLE de la page : 0 attendu sur les meshes de
 * traits et l'aperçu, la console entière EXPLIQUÉE par le recensement. Et chaque
 * phase prouve d'abord sa PRÉMISSE (n°102 : asserter la condition créée, pas
 * l'ordre donné) — l'état visé est atteint (traits verrouillés montés,
 * glissement en cours, loupes posées…) ET des VAO neufs ont été créés pendant la
 * phase. Un « 0 avertissement » sur une phase qui n'a créé aucun VAO ne
 * prouverait rien.
 *
 * ⚠️ LE RESTE CONNU, et il est COMPTÉ À PART (dette `A75-vif`) : le ruban VIF
 * garde sa `MeshGeometry` — elle sert deux programmes, et la lui échanger fait
 * planter le lot de Pixi (cf. `GeometrieMaison`, `grain.ts`). Il avertit donc
 * UNE fois par page, au premier trait grainé. Le verdict de chaque phase le
 * tolère (≤ 1, et seulement lui) ; la ligne de dette asserte 0 et criera le
 * jour où quelqu'un le soldera.
 *
 * L'instrument du recensement enveloppe `gl.createVertexArray` et
 * `renderer.geometry.initGeometryVao` de la page : OBSERVATION pure (l'appel
 * d'origine passe tel quel), et il NOMME le coupable quand un cas tombe — le
 * genre de trait, sa loupe, son verrou, son glissement.
 *
 * CONTRE-PREUVE (n°104 : saboter l'INSTRUMENT, pas redire le défaut) : un mesh
 * dont la géométrie porte un attribut `aSabot` qu'aucun programme ne lit est
 * rendu une fois, AVANT les phases (après 500 avertissements Pixi se tairait, et
 * la contre-preuve passerait pour une raison étrangère) — le compteur DOIT le
 * voir.
 *
 * ═══ LE MODE « PIXEL IDENTIQUE » (A/B entre deux arbres) ═══
 *
 * `ENCRE_EMPREINTES=<dossier>` (sur l'arbre TÉMOIN) : trace un document fixe
 * sur DEUX calques (brosses grainées, verrou d'épaisseur, surligneur — donc
 * composite), l'EXPORTE en `.encre` dans le dossier, puis le RÉIMPORTE dans une
 * page neuve et capture le tampon présenté à cinq poses déterministes (vue,
 * crans de zoom, glissement en cours, après le lâcher, plongée sous loupe).
 * `ENCRE_TEMOIN=<dossier>` (sur l'arbre PATCHÉ) : réimporte le MÊME fichier,
 * rejoue les mêmes poses et compare au pixel. `ENCRE_PIXEL_QUERY` choisit la
 * page de réimport (`?seed=1` par défaut ; `?seed=1&legacy=1` = l'ancien
 * moteur) — un dossier de témoin par valeur. Le document passe par un fichier
 * parce qu'un trait tracé par CDP n'est pas reproductible au bit d'une
 * exécution à l'autre (horloge des gestes, `harnais.mjs`) ; un document importé
 * l'est. Le ruban VIF n'y est pas : le correctif ne le touche pas (cf.
 * `GeometrieMaison`, `grain.ts`).
 *
 *     ENCRE_URL=http://localhost:5262 npm run banc:avertissements-pixi
 *     ENCRE_EMPREINTES=/chemin/temoin ENCRE_URL=… npm run banc:avertissements-pixi
 *     ENCRE_TEMOIN=/chemin/temoin ENCRE_URL=… npm run banc:avertissements-pixi
 */

import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { frame, geste, jouer, outilCourant, ouvrir, refermerApresTuile, relacher, segment } from './harnais.mjs'
import { choisirOutil, contour, recharger, verrouEpaisseur } from './pilote.mjs'

const W = 1100
const H = 760
const EMPREINTES = process.env.ENCRE_EMPREINTES ?? null
const TEMOIN = process.env.ENCRE_TEMOIN ?? null
/** La page où le document fixe est réimporté : `?seed=1&legacy=1` rejoue les
 * mêmes poses dans l'ancien moteur (un mesh par trait). */
const PIXEL_QUERY = process.env.ENCRE_PIXEL_QUERY ?? '?seed=1'

const attendre = (page, ms) => page.waitForTimeout(ms)

/* ───────────────────────── l'instrument ───────────────────────── */

/**
 * Écoute la console de la page et rend un compteur de PHASE : `marque()` remet
 * le zéro, `lire()` rend ce qui est arrivé depuis. Branché AVANT le
 * chargement du scénario (`recharger` après l'écoute), sinon les
 * avertissements du chargement passeraient avant l'oreille.
 */
function oreille(page) {
  const msgs = []
  page.on('console', (m) => {
    const t = m.text()
    if (t.startsWith('PixiJS Warning')) msgs.push(t)
  })
  let depuis = 0
  return {
    marque() { depuis = msgs.length },
    lire() {
      const l = msgs.slice(depuis)
      return { n: l.length, trop: l.some((t) => t.includes('too many warnings')), premier: l[0] ?? null }
    },
  }
}

/**
 * Le recensement des VAO (cf. l'en-tête) : posé une fois par page, AU REPOS.
 *
 * Il range chaque VAO fautif dans l'une de trois familles : un mesh de TRAIT
 * (`s.mesh`), le RUBAN VIF (sa géométrie, que ses répliques partagent), ou
 * AUTRE (aperçu de découpe…). Le ruban vif se reconnaît au repos : c'est le
 * seul `MeshSimple` sans shader qui ne TESTE pas la profondeur (`liveEraseMesh`,
 * son jumeau, la teste — `main.ts`).
 */
async function recenser(page) {
  await page.evaluate(() => {
    const E = window.__encre
    const gl = E.gl
    const gs = E.app.renderer.geometry
    const vif = new Set()
    const montes = new Set(E.strokes.map((s) => s.mesh).filter((m) => m !== null))
    const pile = [E.app.stage]
    while (pile.length > 0) {
      const n = pile.pop()
      if (n.geometry?.attributes?.aUV !== undefined && !n.shader && !n.state.depthTest && !montes.has(n)) vif.add(n.geometry)
      if (n.children) pile.push(...n.children)
    }
    const etat = { vaos: 0, fautifs: [], traits: 0, vif: 0, autres: 0, geoVif: vif.size }
    window.__a75 = etat
    const cva = gl.createVertexArray.bind(gl)
    let crees = 0
    gl.createVertexArray = () => { crees++; return cva() }
    const famille = (geometry) => {
      const s = E.strokes.find((t) => t.mesh && t.mesh.geometry === geometry)
      if (s) {
        return ['traits', `trait grain ${s.brush.grain ?? 0}` +
          `${s.loupe ? ' loupe' : ''}${s.dragging ? ' glissé' : ''}${s.thicknessLocked ? ' verrouillé' : ''}${s.erase ? ' gomme' : ''}`]
      }
      return vif.has(geometry) ? ['vif', 'ruban vif'] : ['autres', 'mesh hors document (aperçu…)']
    }
    const init = gs.initGeometryVao.bind(gs)
    gs.initGeometryVao = (geometry, program, inc) => {
      const avant = crees
      const r = init(geometry, program, inc)
      if (crees > avant) {
        etat.vaos++
        const lus = program._attributeData ?? {}
        const morts = Object.keys(geometry.attributes).filter((k) => !lus[k])
        if (morts.length > 0) {
          const [f, dit] = famille(geometry)
          etat[f]++
          if (etat.fautifs.length < 40) etat.fautifs.push(`${morts.join('+')} · ${dit}`)
        }
      }
      return r
    }
  })
  return page.evaluate(() => window.__a75.geoVif)
}

/** Remet le recensement à zéro et rend ce qu'il avait vu. */
const releve = (page) => page.evaluate(() => {
  const e = window.__a75
  const r = { vaos: e.vaos, traits: e.traits, vif: e.vif, autres: e.autres, fautifs: [...new Set(e.fautifs)].slice(0, 4) }
  e.vaos = 0
  e.fautifs = []
  e.traits = 0
  e.vif = 0
  e.autres = 0
  return r
})

/* ───────────────────────── les gestes ───────────────────────── */

/** Une ondulation à DÉPART LENT (n°59) : la main accélère depuis l'arrêt. */
function ondulation(x0, y0, l, n = 32) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const v = u * u * (3 - 2 * u)
    pts.push([x0 + l * v, y0 + 18 * Math.sin(v * 6), 0.35 + 0.45 * Math.sin(u * Math.PI)])
  }
  return pts
}

/** Un trait COMPLET avec une pause pointe posée (le ruban vif est rendu). */
async function trait(page, cdp, pts, pendant = null) {
  await geste(cdp, pts, { type: 'pen', sansRelache: true })
  await frame(page, 3)
  const vu = pendant === null ? null : await pendant()
  const d = pts[pts.length - 1]
  await relacher(cdp, d[0], d[1])
  await frame(page, 3)
  return vu
}

/** Une brosse par le VRAI contrôle (la tuile de la bibliothèque, par son titre
 * EXACT — cf. `pilote.mjs`, qui ne nomme que six brosses). */
async function brosse(page, titre) {
  const ouverte = () => page.evaluate(() => {
    const e = document.querySelector('#brosses')
    return e !== null && e.getBoundingClientRect().width > 0
  })
  for (let i = 0; i < 3 && !(await ouverte()); i++) {
    await page.click('#btn-brosse')
    await attendre(page, 120)
  }
  const avant = await outilCourant(page)
  await page.click(`#brosses .grille button[title="${titre}"]`)
  await attendre(page, 80)
  // UI-2 : la tuile ACTIVE ouvre le Studio PLEIN ÉCRAN — Échap le referme.
  await refermerApresTuile(page, avant)
  await attendre(page, 120)
  await frame(page, 2)
}

/** Crans de molette au centre, deux frames par cran. */
const crans = (page, f, n) => page.evaluate(async ([f, n]) => {
  const cam = window.__encre.camera
  for (let k = 0; k < n; k++) {
    cam.zoomAtDirect(cam.viewW / 2, cam.viewH / 2, f)
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  }
  return cam.zoom
}, [f, n])

const vivants = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)

/* ───────────────────────── une phase ───────────────────────── */

/**
 * Joue une phase : remet les compteurs, exécute `fn` (qui rend sa prémisse
 * `{ ok, dit }`), puis rend les lignes — la prémisse (état atteint ET VAO
 * neufs), et le verdict.
 *
 * LE VERDICT TOLÈRE UN SEUL avertissement, et seulement celui du RUBAN VIF :
 * sa géométrie sert deux programmes (pipe standard, shader de grain) et le
 * relevé de VAO l'avertit UNE fois par session — au premier trait grainé (cf.
 * le commentaire de `GeometrieMaison`, `grain.ts`, qui dit pourquoi on ne la
 * dédouble pas). Tout le reste — meshes de traits, aperçu — doit être à 0, et
 * la console doit être EXPLIQUÉE en entier par le recensement (un avertissement
 * Pixi d'une autre nature y ferait un écart, donc un rouge).
 * `vif: true` (la phase qui pose le premier trait grainé de la page) ajoute la
 * ligne de DETTE « ruban vif : 0 aussi » — rouge CONNU tant qu'elle n'est pas
 * soldée, et qui CRIE le jour où elle l'est (harnais).
 */
async function phase(j, page, o, nom, fn, { vaoRequis = true, vif = false } = {}) {
  o.marque()
  await releve(page)
  const premisse = await fn()
  await frame(page, 2)
  const r = await releve(page)
  const a = o.lire()
  const okVao = !vaoRequis || r.vaos > 0
  j.cas(`prémisse · ${nom}`, vaoRequis ? 'état atteint + VAO neufs créés' : 'état atteint',
    `${premisse.dit} · ${r.vaos} VAO neuf(s)`, premisse.ok && okVao)
  const explique = a.n === r.traits + r.vif + r.autres
  j.cas(`${nom} · aucun avertissement Pixi hors ruban vif`,
    `traits 0 · autres 0 · ruban vif ${vif ? '≤ 1' : '0'} · console = recensement`,
    a.n === 0
      ? '0'
      : `console ${a.n}${a.trop ? ' (PLAFOND 500 ATTEINT : borne basse)' : ''} · traits ${r.traits} · ruban vif ${r.vif} · autres ${r.autres}` +
        ` — ${r.fautifs.join(' | ') || a.premier}`,
    // Le ruban vif n'a droit à son avertissement QUE dans la phase qui pose le
    // premier trait grainé de la page (`vif: true`) : ailleurs, 0 (garde A75,
    // note 4 — une régression « une fois par phase » ne doit pas passer).
    r.traits === 0 && r.autres === 0 && r.vif <= (vif ? 1 : 0) && explique)
  if (vif) {
    j.cas(`${nom} · le ruban vif grainé non plus n’avertit pas`, 0, `${r.vif}`, r.vif === 0, { dette: 'A75-vif' })
  }
}

/* ───────────────────────── le scénario ───────────────────────── */

async function scenarioPrincipal(j) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H })
  try {
    const o = oreille(page)
    // `?labo=1` : l'Aérographe (trait DOUX, D1) n'est dans la bibliothèque que là.
    await recharger(page, { query: '?seed=40&labo=1' })
    await frame(page, 6)
    await attendre(page, 500)
    const charge = o.lire()
    const n0 = await vivants(page)
    j.cas('prémisse · chargement d’un document (?seed=40)', '40 traits', `${n0} traits`, n0 === 40)
    j.cas('chargement · aucun avertissement Pixi', 0, `${charge.n}${charge.premier ? ' — ' + charge.premier : ''}`, charge.n === 0)
    const geoVif = await recenser(page)
    j.cas('prémisse · le recensement reconnaît la géométrie du ruban vif', '1 géométrie', `${geoVif}`, geoVif === 1)

    /* ── CONTRE-PREUVE : l'instrument entend un attribut mort ── */
    o.marque()
    const sabot = await page.evaluate(() => {
      const E = window.__encre
      // Pixi n'est pas exposé : un MeshSimple de la scène (ruban de gomme, au
      // repos et invisible) prête ses deux constructeurs.
      let modele = null
      const pile = [E.app.stage]
      while (pile.length > 0 && modele === null) {
        const n = pile.pop()
        if (n.geometry?.attributes?.aUV !== undefined && !n.shader) modele = n
        if (n.children) pile.push(...n.children)
      }
      if (modele === null) return 'aucun MeshSimple dans la scène'
      const MeshGeometry = modele.geometry.constructor
      const Mesh = Object.getPrototypeOf(modele.constructor)
      const g = new MeshGeometry({
        positions: new Float32Array([10, 10, 60, 10, 10, 60]),
        uvs: new Float32Array(6),
        indices: new Uint32Array([0, 1, 2]),
      })
      g.addAttribute('aSabot', { buffer: new Float32Array(6), format: 'float32x2' })
      // HORS LOT, et c'est ce qui rend le sabotage réel (première version du
      // banc : contre-preuve « PASSE — BANC COMPLAISANT ») : un mesh de ≤ 100
      // sommets sans shader part au BATCHER, qui ne lie jamais sa géométrie —
      // aucun VAO, donc rien à avertir.
      g.batchMode = 'no-batch'
      const m = new Mesh({ geometry: g, texture: modele.texture })
      E.app.stage.addChild(m)
      E.app.render()
      m.removeFromParent()
      m.destroy()
      return 'rendu'
    })
    await frame(page, 1)
    const cp = o.lire()
    j.cas('CP · un attribut MORT (aSabot) rendu une fois est-il entendu ?', '0 avertissement (ce serait une oreille sourde)',
      `${sabot} · ${cp.n} avertissement(s) — ${cp.premier}`, cp.n === 0, { contrePreuve: true })
    await releve(page)

    /* ── RUBAN VIF ET POSÉ, chaque brosse de la bibliothèque ── */
    const titres = await page.evaluate(() => [...document.querySelectorAll('#brosses .grille button')].map((b) => b.title))
    await phase(j, page, o, `ruban vif + posé · ${titres.length} brosses`, async () => {
      const avant = await vivants(page)
      let y = 70
      for (const t of titres) {
        await brosse(page, t)
        await trait(page, cdp, ondulation(260, y, 520))
        y += 38
      }
      await attendre(page, 300)
      const grains = await page.evaluate((k) => window.__encre.strokes.slice(-k).filter((x) => (x.brush.grain ?? 0) > 0).length, titres.length)
      const doux = titres.includes('Aérographe')
      const n = (await vivants(page)) - avant
      return { ok: n === titres.length && grains >= 1 && doux, dit: `${n} traits posés · ${grains} grainés · Aérographe ${doux ? 'présent' : 'ABSENT'}` }
    }, { vif: true })

    /* ── GOMME PIXEL ── */
    await phase(j, page, o, 'gomme pixel (vif + posé)', async () => {
      await choisirOutil(page, 'gomme')
      await trait(page, cdp, segment(240, 90, 820, 640, 40, 0.7))
      const g = await page.evaluate(() => window.__encre.strokes.at(-1)?.erase === true)
      return { ok: g, dit: g ? 'bande de gomme posée' : 'AUCUNE bande' }
    }, { vaoRequis: false })

    /* ── SYMÉTRIE : répliques vives qui partagent la géométrie du ruban ── */
    await phase(j, page, o, 'symétrie · répliques vives (stylo, fusain, aérographe)', async () => {
      await page.evaluate(() => {
        const E = window.__encre
        E.guidesOps.mode('symetrie', { x: E.camera.x, y: E.camera.y })
        E.guidesOps.sym('v')
      })
      await frame(page, 2)
      let rep = 0
      for (const t of ['Stylo (p)', 'Fusain', 'Aérographe']) {
        await brosse(page, t)
        const vu = await trait(page, cdp, ondulation(170, 690, 260),
          () => page.evaluate(() => window.__encre.guidesRepliques().filter((r) => r.visible).length))
        rep = Math.max(rep, vu)
      }
      await page.evaluate(() => window.__encre.guidesOps.mode('aucun'))
      return { ok: rep >= 1, dit: `${rep} réplique(s) visible(s) pendant le tracé` }
    }, { vaoRequis: false })

    /* ── CALQUES EN COMPOSITE ── */
    await phase(j, page, o, 'calque ajouté (composite) + traits', async () => {
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await frame(page, 3)
      await brosse(page, 'Fusain')
      await trait(page, cdp, ondulation(300, 380, 380))
      await brosse(page, 'Stylo (p)')
      await trait(page, cdp, ondulation(300, 430, 380))
      const comp = await page.evaluate(() => window.__encre.stack.composite === true)
      return { ok: comp, dit: comp ? 'composite actif' : 'composite INACTIF' }
    })

    /* ── VERROU D'ÉPAISSEUR : le régime qui a rempli la console de Reda ── */
    await phase(j, page, o, 'verrou d’épaisseur · traits grainés + 8 crans de molette', async () => {
      await verrouEpaisseur(page, true)
      for (const [k, t] of ['Stylo bille', 'Stylo bille', 'Fusain', 'Fusain'].entries()) {
        await brosse(page, t)
        await trait(page, cdp, ondulation(330, 470 + 32 * k, 300))
      }
      await crans(page, 1.25, 4)
      await crans(page, 0.8, 4)
      await frame(page, 6)
      await verrouEpaisseur(page, false)
      const n = await page.evaluate(() =>
        window.__encre.strokes.filter((s) => !s.deleted && s.thicknessLocked && s.mesh !== null && (s.brush.grain ?? 0) > 0).length)
      return { ok: n >= 4, dit: `${n} trait(s) grainé(s) verrouillé(s) en mesh` }
    })

    /* ── SÉLECTION : ⌘A puis glisser (meshes à profondeur) ── */
    await phase(j, page, o, 'sélection ⌘A + glisser (pendant le geste)', async () => {
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      await choisirOutil(page, 'transform')
      const p = await page.evaluate(() => window.__encre.poignees())
      if (p === null) return { ok: false, dit: 'aucune boîte de sélection' }
      const c = [Math.round((p.nw[0] + p.se[0]) / 2), Math.round((p.nw[1] + p.se[1]) / 2)]
      const ch = segment(c[0], c[1], c[0] + 50, c[1] + 16, 16, 0.5)
      await geste(cdp, ch, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const glisses = await page.evaluate(() => window.__encre.strokes.filter((s) => s.dragging).length)
      await relacher(cdp, ch.at(-1)[0], ch.at(-1)[1])
      await frame(page, 3)
      await page.keyboard.press('Escape')
      await frame(page, 2)
      return { ok: glisses >= 1, dit: `${glisses} trait(s) glissé(s) pendant le geste` }
    })

    /* ── APERÇU DE DÉCOUPE : un lasso qui prend la moitié d'un trait ── */
    let cible = null
    await phase(j, page, o, 'lasso partiel · aperçu de découpe', async () => {
      await brosse(page, 'Stylo (p)')
      await trait(page, cdp, segment(320, 330, 780, 330, 30, 0.6))
      cible = await page.evaluate(() => window.__encre.strokes.at(-1).id)
      await choisirOutil(page, 'selection')
      await geste(cdp, contour([[300, 300], [540, 300], [540, 360], [300, 360], [300, 300]]), { type: 'pen' })
      await frame(page, 4)
      const n = await page.evaluate(() => window.__encre.decoupeEnAttente().length)
      await page.keyboard.press('Escape')
      await frame(page, 2)
      return { ok: n >= 1, dit: `${n} découpe(s) en aperçu` }
    })

    /* ── ZOOM PROFOND (loupe) puis REMONTÉE (tuiles du champ lointain) ── */
    await phase(j, page, o, 'plongée sous loupe', async () => {
      const r = await page.evaluate(async (id) => {
        const E = window.__encre
        const s = E.strokes[id]
        const k = Math.floor(s.points.length / 6)
        E.teleporter(0, s.originX + s.points[3 * k] / s.drawZoom, s.originY + s.points[3 * k + 1] / s.drawZoom, 1)
        const raf = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
        await raf()
        let loupes = 0
        for (let i = 0; i < 14; i++) {
          E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 4)
          await raf()
          loupes = Math.max(loupes, E.strokes.filter((t) => !t.deleted && t.loupe).length)
        }
        return { zoom: E.camera.zoom, loupes }
      }, cible)
      await attendre(page, 300)
      return { ok: r.loupes >= 1, dit: `zoom ${r.zoom.toExponential(1)} · ${r.loupes} loupe(s) au plus` }
    })
    await phase(j, page, o, 'remontée jusqu’au champ lointain', async () => {
      const z = await crans(page, 0.25, 20)
      await attendre(page, 300)
      return { ok: z < 0.01, dit: `zoom ${z.toExponential(1)}` }
    })

    /* ── REPOS : rien ne doit s'avertir par frame ── */
    await phase(j, page, o, 'repos · 60 frames', async () => {
      await frame(page, 60)
      return { ok: true, dit: '60 frames' }
    }, { vaoRequis: false })

    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
}

/** `?legacy=1` : chaque trait est un mesh individuel, le grain y passe par le
 * shader maison à sa naissance (n°27 : une règle se teste dans chaque mode). */
async function scenarioLegacy(j) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H })
  try {
    const o = oreille(page)
    await recharger(page, { query: '?seed=1&legacy=1' })
    await frame(page, 4)
    const geoVif = await recenser(page)
    j.cas('prémisse · legacy · le recensement reconnaît la géométrie du ruban vif', '1 géométrie', `${geoVif}`, geoVif === 1)
    await phase(j, page, o, 'legacy · traits grainés et lisses + crans + glisser', async () => {
      for (const [k, t] of ['Fusain', 'Stylo bille', 'Stylo (p)'].entries()) {
        await brosse(page, t)
        await trait(page, cdp, ondulation(300, 260 + 60 * k, 420))
      }
      await crans(page, 1.25, 3)
      await crans(page, 0.8, 3)
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      await choisirOutil(page, 'transform')
      const p = await page.evaluate(() => window.__encre.poignees())
      if (p !== null) {
        const c = [Math.round((p.nw[0] + p.se[0]) / 2), Math.round((p.nw[1] + p.se[1]) / 2)]
        await trait(page, cdp, segment(c[0], c[1], c[0] + 40, c[1] + 10, 12, 0.5))
      }
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const m = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.mesh !== null).length)
      return { ok: m >= 3, dit: `${m} trait(s) en mesh individuel` }
    }, { vif: true })
    j.cas('legacy · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
}

/* ───────────────────────── le mode pixel identique ───────────────────────── */

/** Rend la scène puis lit TOUT le tampon présenté, dans la même tâche. */
async function capturer(page) {
  const r = await page.evaluate(() => {
    const gl = window.__encre.gl
    window.__encre.app.render()
    const w = gl.drawingBufferWidth
    const h = gl.drawingBufferHeight
    const px = new Uint8Array(w * h * 4)
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
    let s = ''
    for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode(...px.subarray(i, i + 0x8000))
    return { w, h, b64: btoa(s) }
  })
  return { w: r.w, h: r.h, px: Buffer.from(r.b64, 'base64') }
}

const empreinte = (px) => createHash('sha256').update(px).digest('hex').slice(0, 16)

function ecart(a, b) {
  if (a.length !== b.length) return Infinity
  let n = 0
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++
  }
  return n
}

/** Le document FIXE du mode pixel : tracé une fois sur l'arbre témoin, exporté. */
async function tracerDocument(dossier) {
  const { page, cdp, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H })
  try {
    await recharger(page, { query: '?seed=1' })
    const plan = [
      ['Stylo bille', true], ['Stylo bille', true], ['Fusain', true],
      ['Stylo (p)', false], ['Surligneur (h)', false], ['Fusain', false], ['Crayon sec', true],
    ]
    for (const [k, [t, verrou]] of plan.entries()) {
      await brosse(page, t)
      await verrouEpaisseur(page, verrou)
      await trait(page, cdp, ondulation(280, 160 + 62 * k, 520))
    }
    // Un SECOND calque : le document s'ouvre en COMPOSITE (n°27 : une règle se
    // teste dans chaque mode de composition, pas seulement le direct).
    await page.evaluate(() => window.__encre.layerHooks.onAdd())
    await frame(page, 3)
    for (const [k, [t, verrou]] of [['Fusain', true], ['Surligneur (h)', false]].entries()) {
      await brosse(page, t)
      await verrouEpaisseur(page, verrou)
      await trait(page, cdp, ondulation(420, 200 + 120 * k, 360))
    }
    await verrouEpaisseur(page, false)
    const b64 = await page.evaluate(async () => {
      const r = await window.__encre.encreExporter(false)
      return r?.ok === true ? window.__encre.encreOctets() : null
    })
    if (b64 === null) throw new Error('export .encre refusé')
    writeFileSync(join(dossier, 'document.encre.b64'), b64)
  } finally {
    await fermer()
  }
}

/**
 * Les cinq poses DÉTERMINISTES du document importé : aucune ne dépend de
 * l'horloge des gestes (caméra posée par `teleporter`, glissement à des
 * coordonnées entières dérivées des poignées), et chacune attend des ms
 * RÉELLES (le fondu de naissance court sur `performance.now`, n°41/46).
 */
async function poses(page, cdp, b64) {
  const imp = await page.evaluate((b) => window.__encre.encreImporter(b), b64)
  if (!imp.ok) throw new Error(`import refusé : ${imp.refus}`)
  const repos = async () => { await frame(page, 8); await attendre(page, 500); await frame(page, 8) }
  const out = []
  // Le CENTRE de l'encre, dérivé du DOCUMENT (n°46) : la caméra du fichier
  // n'est pas une référence entre deux arbres, le document l'est.
  const doc = await page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted)
    let sx = 0
    let sy = 0
    let n = 0
    for (const s of v) {
      for (let i = 0; i < s.points.length; i += 3) {
        sx += s.originX + s.points[i] / s.drawZoom
        sy += s.originY + s.points[i + 1] / s.drawZoom
        n++
      }
    }
    return {
      n: v.length, verrous: v.filter((s) => s.thicknessLocked).length,
      grains: v.filter((s) => (s.brush.grain ?? 0) > 0).length, cx: sx / n, cy: sy / n,
      calques: new Set(v.map((s) => s.layerId)).size, composite: window.__encre.stack.composite === true,
    }
  })
  const vue = () => page.evaluate(([x, y]) => window.__encre.teleporter(0, x, y, 1), [doc.cx, doc.cy])
  await vue()
  await repos()
  out.push(['vue ×1', await capturer(page)])
  await crans(page, 1.25, 3)
  await repos()
  out.push(['3 crans ×1,25 (verrous re-tessellés)', await capturer(page)])
  await vue()
  await repos()
  await page.keyboard.press('Meta+a')
  await frame(page, 3)
  await choisirOutil(page, 'transform')
  const p = await page.evaluate(() => window.__encre.poignees())
  const c = [Math.round((p.nw[0] + p.se[0]) / 2), Math.round((p.nw[1] + p.se[1]) / 2)]
  const ch = segment(c[0], c[1], c[0] + 60, c[1] + 20, 12, 0.5)
  await geste(cdp, ch, { type: 'pen', sansRelache: true })
  await repos()
  out.push(['glissement en cours', await capturer(page)])
  await relacher(cdp, ch.at(-1)[0], ch.at(-1)[1])
  await page.keyboard.press('Escape')
  await repos()
  out.push(['après le lâcher puis Échap', await capturer(page)])
  const loupes = await page.evaluate(async () => {
    const E = window.__encre
    const s = E.strokes.find((t) => !t.deleted && t.thicknessLocked !== true)
    const k = Math.floor(s.points.length / 6)
    E.teleporter(0, s.originX + s.points[3 * k] / s.drawZoom, s.originY + s.points[3 * k + 1] / s.drawZoom, 1)
    for (let i = 0; i < 12; i++) {
      E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 4)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    }
    return E.strokes.filter((t) => !t.deleted && t.loupe).length
  })
  await repos()
  out.push([`plongée sous loupe (${loupes} loupe(s))`, await capturer(page)])
  await vue()
  await repos()
  return { doc, out }
}

async function scenarioPixel(j) {
  const dossier = EMPREINTES ?? TEMOIN
  mkdirSync(dossier, { recursive: true })
  if (EMPREINTES !== null) await tracerDocument(dossier)
  const b64 = readFileSync(join(dossier, 'document.encre.b64'), 'utf8')
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H })
  try {
    await recharger(page, { query: PIXEL_QUERY })
    const { doc, out } = await poses(page, cdp, b64)
    j.cas(`prémisse · document fixe importé (${PIXEL_QUERY})`, '≥ 9 traits dont ≥ 4 verrouillés et ≥ 5 grainés, sur 2 calques',
      doc, doc.n >= 9 && doc.verrous >= 4 && doc.grains >= 5 && doc.calques >= 2 && (PIXEL_QUERY.includes('legacy') || doc.composite))
    if (EMPREINTES !== null) {
      const index = out.map(([nom, c], k) => {
        writeFileSync(join(dossier, `pose-${k}.rgba`), c.px)
        return { nom, w: c.w, h: c.h, sha: empreinte(c.px) }
      })
      writeFileSync(join(dossier, 'index.json'), JSON.stringify(index, null, 1))
      for (const e of index) j.note(`témoin écrit · ${e.nom} · ${e.sha}`)
    } else {
      const index = JSON.parse(readFileSync(join(dossier, 'index.json'), 'utf8'))
      for (const [k, [nom, c]] of out.entries()) {
        const t = readFileSync(join(dossier, `pose-${k}.rgba`))
        const n = ecart(c.px, t)
        j.cas(`pixel identique au témoin · ${nom}`, '0 px différent',
          `${n} px · ${empreinte(c.px)} vs ${index[k].sha}`, n === 0)
      }
    }
    // CP du COMPARATEUR (joué dans les deux modes) : la pose 0 décalée d'UN
    // pixel doit différer d'elle-même — sinon « 0 px » ne voudrait rien dire.
    const p0 = out[0][1].px
    const decale = Buffer.concat([p0.subarray(4), Buffer.alloc(4)])
    j.cas('CP · le comparateur voit-il un décalage d’un pixel ?', '0 px différent (comparateur aveugle)',
      `${ecart(decale, p0)} px`, ecart(decale, p0) === 0, { contrePreuve: true })
    j.cas('mode pixel · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
}

if (EMPREINTES !== null || TEMOIN !== null) {
  await jouer(`A75 — pixel identique (${EMPREINTES !== null ? 'écriture du témoin' : 'comparaison au témoin'})`, scenarioPixel)
} else {
  await jouer('A75 — aucun avertissement Pixi (attribut porté par une géométrie, absent du programme)', async (j) => {
    await scenarioPrincipal(j)
    await scenarioLegacy(j)
  })
}
