/**
 * BANC DE LA PEINTURE DENSE (constat A30 — la CAUSE, atelier séance 2).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * L'atelier a perdu le contexte WebGL sur un document « peint » (24 258 traits,
 * une couleur par trait), et le reperdait toutes les ~6 s après chaque
 * restauration. La cause, établie trois fois (journal macOS, repro, micro-test
 * de plateforme) : Chrome sur macOS adosse chaque texture WebGL issue d'un
 * CANVAS à une IOSurface, plafonnée à 16 384 par processus — et l'app créait une
 * texture de canvas 2×2 PAR COULEUR DISTINCTE (`textureFor`, cache à vie), à la
 * cuisson des tuiles, aux meshes individuels et au ruban vif (Color Pressure).
 *
 * Le correctif : la couleur d'un mesh est une TEINTE sur `Texture.WHITE` — le
 * nombre de textures GPU ne dépend plus du nombre de couleurs.
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 * PHASE A — PARITÉ AU PIXEL avec le témoin (`ENCRE_URL_TEMOIN`, le build SANS le
 * correctif) : traits de couleurs connues, relevés par capture d'écran (ce que
 * voit l'utilisateur), dans les quatre régimes (leçon n°27) : direct (1 calque),
 * composite (2 calques), `?legacy=1` (meshes individuels, dont un trait sous
 * Alpha Lock à 50 % — teinte × alpha du mesh — et la teinte de SÉLECTION posée
 * par ⌘A), et champ lointain (tuiles) ; plus le RUBAN VIF (opaque, 50 %, grainé)
 * et une RÉPLIQUE de symétrie ; plus l'écran d'ensemble de `?seed=100000`, rangée
 * par rangée. Sans témoin : non joué.
 *
 * PHASE B — PEINTURE DENSE (Chrome VISIBLE obligatoire, `ENCRE_HEADED=1` : en
 * headless le GPU est logiciel et la limite d'IOSurface n'existe pas). Un
 * document synthétique DÉTERMINISTE de ≥ 24 000 gros traits recouvrants, tous de
 * couleurs DISTINCTES, sur 4 calques, posé par `dessin.chemins` (lots de 64,
 * comme la passe peintre) ; vue d'ensemble ×1 (tuiles), puis ×4 (chunks), puis un
 * long trait au stylet sous Color Pressure (sa couleur change en cours de
 * trait) ; 60 s d'observation. Compteurs WebGL posés AVANT l'app (`init` du
 * harnais) sur `createTexture`/`deleteTexture`/`createBuffer`/`deleteBuffer` du
 * contexte de l'app ; pertes écoutées sur `__encre.app.canvas` SEULEMENT (Pixi
 * crée puis perd un canvas de test à son démarrage).
 *
 * Critères : (1) aucune perte de contexte ; (2) textures vivantes ≤ BUDGET_TEX,
 * budget FIXE indépendant du nombre de couleurs ; (3) le trait à couleur
 * variable crée 0 texture ; (4) pixels identiques au témoin (phase A).
 *
 * Contre-preuves : le compteur de textures voit 16 `createTexture` directs ; le
 * comparateur de pixels voit la différence entre deux couleurs ; l'écouteur de
 * pertes voit une perte forcée (`WEBGL_lose_context`), jouée APRÈS le critère (1).
 *
 * Usage : ENCRE_HEADED=1 ENCRE_URL=http://localhost:5192/ \
 *           ENCRE_URL_TEMOIN=http://localhost:5191/ npm run banc:peinture-dense
 * Le témoin seul (sans correctif) doit tomber sur (1) ou (2) :
 *         ENCRE_HEADED=1 ENCRE_URL=http://localhost:5191/ npm run banc:peinture-dense
 */

import { geste, jouer, ouvrir } from './harnais.mjs'

/** L'arbre SOUS TEST — obligatoire, et jamais 5173 : le serveur de dev de Reda vit
 * là, et 24 000 traits posés dans un onglet de plus ne s'y font pas en silence. */
const BASE = process.env.ENCRE_URL ?? ''
if (BASE === '' || /:5173\b/.test(BASE)) {
  console.error('banc:peinture-dense — ENCRE_URL requis, hors 5173 : servir un build à part (vite build --outDir … puis vite preview --port …), cf. l’usage en tête')
  process.exit(2)
}
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
// Le TÉMOIN non plus (garde A30, R1) : la phase A y ouvre cinq sessions, dont 5 000 traits posés.
if (TEMOIN !== null && /:5173\b/.test(TEMOIN)) {
  console.error('banc:peinture-dense — ENCRE_URL_TEMOIN hors 5173 : servir le témoin à part, lui aussi')
  process.exit(2)
}
const HEADED = process.env.ENCRE_HEADED === '1'
const W = 1280
const H = 800
/** Traits du document dense. ≥ 24 000 : la passe peintre en avait 21 065 de gros. */
const N = Number(process.env.PEINTURE_N ?? 24000)
const CALQUES = 4
const LOT = 64
/** Budget FIXE de textures GPU vivantes : 128 tuiles au plus (`MAX_TILES`), les
 * cibles de rendu des calques, le grain, la référence… — rien qui dépende des
 * couleurs du document. 24 000 couleurs en créaient 24 000. */
const BUDGET_TEX = 400
/** Observation totale depuis la première vue. 60 s suffisent au critère (2) ;
 * `PEINTURE_OBS_MS=200000` laisse le témoin atteindre la perte elle-même. */
const OBS_MS = Number(process.env.PEINTURE_OBS_MS ?? 60000)
/** 1000 unités de cadre = 1000 px monde : le cadre EST le monde, ici. */
const CADRE = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }

const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/* ───────────────────────── instrumentation (dans la page) ───────────────────────── */

/**
 * Posée AVANT le moindre script de l'app. Compte par CONTEXTE (WeakMap) : le
 * canvas de test de Pixi a le sien, qui ne crée rien. Une texture n'est décomptée
 * qu'une fois, et seulement si elle a été créée ici (WeakSet) — un
 * `deleteTexture(null)` ou un double effacement ne font pas baisser le compte.
 * `reglages` : clefs localStorage écrites avant l'app (dynamique de couleur).
 */
function instrumenter(reglages) {
  if (reglages) for (const [k, v] of Object.entries(reglages)) localStorage.setItem(k, v)
  const etat = new WeakMap()
  const vivantes = new WeakSet()
  const lire = (gl) => {
    let o = etat.get(gl)
    if (!o) {
      o = { tex: 0, texDel: 0, texVivMax: 0, buf: 0, bufDel: 0 }
      etat.set(gl, o)
    }
    return o
  }
  for (const P of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
    const ct = P.createTexture
    const dt = P.deleteTexture
    const cb = P.createBuffer
    const db = P.deleteBuffer
    P.createTexture = function () {
      const t = ct.call(this)
      if (t) {
        const o = lire(this)
        o.tex++
        vivantes.add(t)
        if (o.tex - o.texDel > o.texVivMax) o.texVivMax = o.tex - o.texDel
      }
      return t
    }
    P.deleteTexture = function (t) {
      if (t && vivantes.has(t)) {
        vivantes.delete(t)
        lire(this).texDel++
      }
      return dt.call(this, t)
    }
    P.createBuffer = function () {
      const b = cb.call(this)
      if (b) lire(this).buf++
      return b
    }
    P.deleteBuffer = function (b) {
      if (b) lire(this).bufDel++
      return db.call(this, b)
    }
  }
  window.__glCompte = (gl) => {
    const o = lire(gl)
    return { ...o, texViv: o.tex - o.texDel }
  }
}

/** Écoute les pertes sur le canvas DE L'APP (jamais le canvas de test de Pixi). */
const ecouterPertes = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    window.__pertes = []
    const cv = E.app.canvas
    cv.addEventListener('webglcontextlost', () =>
      window.__pertes.push({ t: Math.round(performance.now()), type: 'perdu', tex: window.__glCompte(E.gl).texViv }))
    cv.addEventListener('webglcontextrestored', () =>
      window.__pertes.push({ t: Math.round(performance.now()), type: 'rendu' }))
  })

const compte = (page) =>
  page.evaluate(() => ({
    ...window.__glCompte(window.__encre.gl),
    pertes: window.__pertes.filter((p) => p.type === 'perdu').length,
    perduMaintenant: window.__encre.gl.isContextLost(),
  }))

/* ───────────────────────── le document dense ───────────────────────── */

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Couleur n°i, DISTINCTE pour tout i < 2²⁴ : `i × impair mod 2²⁴` est une bijection. */
const couleurDistincte = (i, sel) =>
  '#' + ((Math.imul(i + sel, 0x9e3779b1) & 0xffffff) >>> 0).toString(16).padStart(6, '0')

/**
 * N gros traits recouvrants dans le carré [0, 1000]² : 3 à 6 points, 20 à 120 u
 * de long, taille 4 à 40 (la passe peintre : 41, 18, 9, 4 px), brosses lisses
 * (Pinceau et Stylo technique), une couleur distincte chacun.
 */
function peinture(n, graine) {
  const r = mulberry32(graine)
  const out = []
  for (let i = 0; i < n; i++) {
    let x = 30 + r() * 940
    let y = 30 + r() * 940
    let a = r() * Math.PI * 2
    const len = 20 + r() * 100
    const k = 3 + Math.floor(r() * 4)
    const pts = []
    for (let q = 0; q < k; q++) {
      pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`)
      a += (r() - 0.5) * 0.9
      x = Math.min(995, Math.max(5, x + (Math.cos(a) * len) / (k - 1)))
      y = Math.min(995, Math.max(5, y + (Math.sin(a) * len) / (k - 1)))
    }
    const brosse = r() < 0.6 ? 'paint' : 'tech'
    const taille = brosse === 'paint' ? 4 + r() * 28 : 4 + r() * 21
    out.push({ d: 'M ' + pts.join(' L '), brosse, taille: +taille.toFixed(1), couleur: couleurDistincte(i, 1), opacite: 1 })
  }
  return out
}

/** Un appel de la façade, borné dans le temps : une file bloquée (A30 : badge
 * « Pilotage · 2 » après la perte) ne doit pas figer le banc. */
const appeler = (page, nom, entree, ms = 30000) =>
  page.evaluate(
    ([n, e, t]) =>
      Promise.race([
        window.encre.appeler(n, e),
        new Promise((r) => setTimeout(() => r({ ok: false, erreur: { code: 'delai', message: `${n} : > ${t} ms` } }), t)),
      ]),
    [nom, entree, ms],
  )

/**
 * UN CHROME FERMÉ DE L'EXTÉRIEUR (fenêtre fermée à la main, processus tué) laissait
 * le banc suspendu À VIE sur un appel CDP sans réponse — vu deux fois pendant la
 * mise au point : la fenêtre visible est au premier plan, donc à portée de main.
 * On sort en le DISANT (les lignes déjà jouées sont sur stderr avec `ENCRE_LIVE=1`).
 * Rend la fonction à appeler juste avant la fermeture VOULUE.
 */
function garderOuvert(s) {
  let voulu = false
  s.page.on('close', () => {
    if (voulu) return
    console.error('✗ banc:peinture-dense — le Chrome du banc a été FERMÉ de l’extérieur : banc interrompu, rien n’est conclu')
    process.exit(1)
  })
  return () => { voulu = true }
}

/**
 * FERMETURE BORNÉE. Après la perte FORCÉE de la contre-preuve, sur le GPU réel et
 * le document dense, `browser.close()` a plusieurs fois attendu À VIE alors que
 * Chrome était déjà sorti (aucun processus enfant restant) — tous les cas déjà
 * joués, le bilan jamais écrit. Vu sur le build corrigé (≈ 3 exécutions sur 6),
 * pas sur le témoin (2 exécutions) ; cause non établie — piste : les ~10⁵ tampons
 * GPU des lots de tuiles pas encore rendus (A31) à libérer à la sortie. Les
 * verdicts sont tous rendus AVANT : 15 s, puis on conclut.
 */
// `.catch` : un rejet tardif de la fermeture perdante ne doit pas sortir en faux rouge (garde A30, R2).
const fermerBorne = (s) => Promise.race([s.fermer().catch(() => {}), dodo(15000)])

/* ───────────────────────── relevés au pixel ───────────────────────── */

/** Pixels d'une zone ÉCRAN, par capture (ce que voit l'utilisateur). */
async function pixels(page, clip) {
  const buf = await page.screenshot({ type: 'png', clip })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    return Array.from(ctx.getImageData(0, 0, cv.width, cv.height).data)
  }, buf.toString('base64'))
}

/** Le pixel le plus fréquent d'un relevé — la couleur d'un aplat. */
function mode(px) {
  const n = new Map()
  for (let i = 0; i < px.length; i += 4) {
    const k = `${px[i]},${px[i + 1]},${px[i + 2]}`
    n.set(k, (n.get(k) ?? 0) + 1)
  }
  let best = ''
  let m = -1
  for (const [k, v] of n) if (v > m) { m = v; best = k }
  return best.split(',').map(Number)
}

/** Écart de deux relevés : nombre de px différents et pire écart de canal. */
function ecart(a, b) {
  if (a.length !== b.length) return { diff: -1, max: 255 }
  let diff = 0
  let max = 0
  for (let i = 0; i < a.length; i += 4) {
    let d = 0
    for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(a[i + c] - b[i + c]))
    if (d > 0) diff++
    if (d > max) max = d
  }
  return { diff, max }
}

/** Zone écran autour d'un segment MONDE horizontal, dérivée de la caméra AU
 * MOMENT du relevé (leçon n°46 — jamais de px écran mémorisés). */
const zone = (page, wx0, wx1, wy, demiH) =>
  page.evaluate(([a, b, y, h]) => {
    const c = window.__encre.camera
    const x0 = c.worldToScreenX(a, y)
    const x1 = c.worldToScreenX(b, y)
    const sy = c.worldToScreenY(a, y)
    return { x: Math.round(Math.min(x0, x1)), y: Math.round(sy - h), width: Math.round(Math.abs(x1 - x0)), height: 2 * h }
  }, [wx0, wx1, wy, demiH])

const pose = (page, x, y, z) =>
  page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])

/** Attend (ms RÉELLES) que le ruban vif ait dépassé la coordonnée écran `v`
 * sur l'axe `axe` (0 = x, 1 = y) — ses sommets sont en px ÉCRAN. */
const rubanAuDela = (page, v, axe = 0, ms = 10000) =>
  page.waitForFunction(([x, k]) => {
    const L = window.__encre.stack.live
    if (!L || !L.visible) return false
    const p = L.geometry.getBuffer('aPosition').data
    let m = -Infinity
    for (let i = k; i < p.length; i += 2) if (p[i] > m) m = p[i]
    return m >= x
  }, [v, axe], { timeout: ms }).then(() => true, () => false)

/* ───────────────────────── phase A : une scène, un régime ───────────────────────── */

/** Les trois traits POSÉS (instantanés) — opaque, 50 %, grainé. */
const STATIQUES = [
  { y: 400, brosse: 'tech', couleur: '#e04a3f', opacite: 1, nom: 'opaque' },
  { y: 440, brosse: 'tech', couleur: '#2662d9', opacite: 0.5, nom: '50 %' },
  { y: 480, brosse: 'crayonGras', couleur: '#2e9245', opacite: 1, nom: 'grainé' },
]
/** Les trois traits VIVANTS (ruban vif, `session.rythme vivant`). */
const VIVANTS = [
  { y: 400, brosse: 'tech', couleur: '#7a3cd0', opacite: 1, nom: 'opaque' },
  { y: 440, brosse: 'tech', couleur: '#e0a03f', opacite: 0.5, nom: '50 %' },
  { y: 480, brosse: 'crayonGras', couleur: '#3fa7e0', opacite: 1, nom: 'grainé' },
]
const chemin = (x0, x1, y, t) => ({ d: `M ${x0} ${y} L ${x1} ${y}`, brosse: t.brosse, taille: 24, couleur: t.couleur, opacite: t.opacite })

/**
 * Joue UN régime sur UNE base et rend ses relevés `{ nom → pixels }`.
 * `regime` : 'direct' | 'composite' | 'legacy' | 'tuiles'.
 */
async function scene(base, regime, j) {
  const query = regime === 'legacy' ? '?seed=1&legacy=1' : '?seed=1'
  const s = await ouvrir({ base, query, w: W, h: H })
  const fermetureVoulue = garderOuvert(s)
  const out = {}
  try {
    const { page } = s
    await pose(page, 500, 500, 1)
    await dodo(300)
    if (regime === 'composite') {
      const r = await appeler(page, 'calques.creer', { nom: 'deux' })
      if (!r.ok) throw new Error('calques.creer : ' + JSON.stringify(r.erreur))
    }
    if (regime === 'tuiles') {
      // Du REMPLISSAGE sous les traits connus : > 3 500 traits dans la vue →
      // champ lointain. Couleurs distinctes (5 000 < 16 384 : le témoin tient).
      const r = mulberry32(7)
      const fill = []
      for (let i = 0; i < 5000; i++) {
        const x = 20 + r() * 960
        const y = 20 + r() * 960
        fill.push({ d: `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 6).toFixed(1)} ${(y + 3).toFixed(1)}`, brosse: 'tech', taille: 2, couleur: couleurDistincte(i, 50000), opacite: 1 })
      }
      await pose(page, 5e5, 5e5, 1) // posés HORS de la vue : aucune cuisson pendant l'envoi
      for (let i = 0; i < fill.length; i += LOT) {
        const r2 = await appeler(page, 'dessin.chemins', { cadre: CADRE, chemins: fill.slice(i, i + LOT) })
        if (!r2.ok) throw new Error('remplissage : ' + JSON.stringify(r2.erreur))
      }
    }
    const rs = await appeler(page, 'dessin.chemins', { cadre: CADRE, chemins: STATIQUES.map((t) => chemin(150, 450, t.y, t)) })
    if (!rs.ok) throw new Error('statiques : ' + JSON.stringify(rs.erreur))
    await pose(page, 500, 500, 1)
    if (regime === 'legacy') {
      /**
       * ALPHA LOCK à 50 % — le seul trait qui porte son opacité en `alpha` sur
       * le pipe Mesh standard, donc TEINTE × ALPHA dans la même couleur de
       * sommet : le ruban vif (`liveMesh.alpha`) puis le mesh posé
       * (`poserMeshDeTrait`, `verrouille`). Par le rythme VIVANT : la pose
       * instantanée de la façade ne capture pas l'Alpha Lock du calque.
       */
      await dodo(900)
      await appeler(page, 'session.rythme', { rythme: 'vivant', vitesse: 120 })
      await page.evaluate(() => window.__encre.stack.setAlphaLock(window.__encre.stack.activeId, true))
      const z = await zone(page, 296, 304, 400, 4)
      await page.evaluate((c) => { window.__vif = window.encre.appeler('dessin.chemins', c) },
        { cadre: CADRE, chemins: [{ d: 'M 300 370 L 300 500', brosse: 'tech', taille: 24, couleur: '#2662d9', opacite: 0.5 }] })
      const passe = await rubanAuDela(page, z.y + z.height + 40, 1)
      if (!passe) j.cas(`prémisse · ${base} · ruban Alpha Lock en cours`, 'ruban au-delà de la zone', 'jamais vu', false)
      out['ruban Alpha Lock 50 %'] = await pixels(page, z)
      const ra = await page.evaluate(() => window.__vif)
      if (!ra.ok) throw new Error('alpha lock : ' + JSON.stringify(ra.erreur))
      await page.evaluate(() => window.__encre.stack.setAlphaLock(window.__encre.stack.activeId, false))
      await appeler(page, 'session.rythme', { rythme: 'instant' })
    }
    if (regime === 'tuiles') {
      const ok = await page.waitForFunction(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete, null, { timeout: 30000 }).then(() => true, () => false)
      const st = await page.evaluate(() => ({ far: window.__encre.state().farMode, couv: window.__encre.tiles.coverageComplete }))
      j.cas(`prémisse · ${base} · tuiles : champ lointain couvert`, 'farMode, couverture complète', JSON.stringify(st), ok)
      await dodo(1200) // fondu d'apparition des tuiles : ms RÉELLES (leçon n°41)
    } else {
      await dodo(900) // fondu de naissance des chunks (leçon n°41)
      const st = await page.evaluate(() => ({ far: window.__encre.state().farMode, composite: window.__encre.state().composite }))
      const attendu = regime === 'composite' || regime === 'legacy' ? true : false
      j.cas(`prémisse · ${base} · ${regime} : régime de rendu`, `farMode faux, composite ${attendu}`, JSON.stringify(st),
        st.far === false && (regime === 'legacy' || st.composite === attendu))
    }
    for (const t of STATIQUES) out[`posé ${t.nom}`] = await pixels(page, await zone(page, 270, 330, t.y, 4))
    if (regime === 'legacy') out['posé Alpha Lock 50 %'] = await pixels(page, await zone(page, 296, 304, 400, 4))
    if (regime === 'tuiles') return out

    // LE RUBAN VIF, relevé EN COURS de trait, une fois qu'il a dépassé la zone.
    await appeler(page, 'session.rythme', { rythme: 'vivant', vitesse: 120 })
    for (const t of VIVANTS) {
      const z = await zone(page, 590, 650, t.y, 4)
      await page.evaluate((c) => { window.__vif = window.encre.appeler('dessin.chemins', c) }, { cadre: CADRE, chemins: [chemin(560, 860, t.y, t)] })
      const passe = await rubanAuDela(page, z.x + z.width + 40, 0)
      if (!passe) j.cas(`prémisse · ${base} · ${regime} : ruban vif « ${t.nom} » en cours`, 'ruban au-delà de la zone', 'jamais vu', false)
      out[`ruban ${t.nom}`] = await pixels(page, z)
      await page.evaluate(() => window.__vif)
    }
    if (regime === 'legacy') {
      // TEINTE DE SÉLECTION sur les meshes individuels : ⌘A repeint chaque
      // trait du calque par `repaintStroke` → `appliquerEncreMesh` (la porte
      // que ce correctif change), grainé compris.
      await page.keyboard.press('Meta+a')
      await dodo(400)
      const n = await page.evaluate(() => window.__encre.state().selection)
      j.cas(`prémisse · ${base} · legacy : ⌘A sélectionne le calque`, '≥ 7 traits sélectionnés', `${n}`, n >= 7)
      for (const t of STATIQUES) out[`sélection · posé ${t.nom}`] = await pixels(page, await zone(page, 270, 330, t.y, 4))
    }
    if (regime === 'direct') {
      // RÉPLIQUE de symétrie : axe vertical en x = 500, le trait à droite, sa
      // réplique à gauche — `synchroniserReplique` doit lui porter la TEINTE.
      await page.evaluate(() => {
        window.__encre.guidesOps.mode('symetrie', { x: 500, y: 540 })
        window.__encre.guidesOps.sym('v')
      })
      await dodo(200)
      const t = VIVANTS[0]
      const z = await zone(page, 350, 410, 560, 4) // miroir de [590, 650]
      const zs = await zone(page, 590, 650, 560, 4)
      await page.evaluate((c) => { window.__vif = window.encre.appeler('dessin.chemins', c) }, { cadre: CADRE, chemins: [chemin(560, 760, 560, t)] })
      const passe = await rubanAuDela(page, zs.x + zs.width + 40, 0)
      if (!passe) j.cas(`prémisse · ${base} · réplique en cours`, 'ruban au-delà de la zone', 'jamais vu', false)
      out['réplique de symétrie'] = await pixels(page, z)
      await page.evaluate(() => window.__vif)
      await page.evaluate(() => window.__encre.guidesOps.mode('aucun'))
    }
    return out
  } finally {
    if (s.erreurs.length > 0) j.note(`${base} · ${regime} : erreurs de page ${s.erreurs.slice(0, 3).join(' | ')}`)
    fermetureVoulue()
    await fermerBorne(s)
  }
}

/**
 * `?seed=100000` — le semis de référence du projet (« bit-identique tant que rien
 * n'est découpé ») : l'écran d'ensemble, après couverture et fondu, doit être le
 * MÊME au pixel que celui du témoin. Empreinte par RANGÉE (FNV-1a) : un écart se
 * localise sans rapatrier 1,7 M de nombres.
 */
async function semis(base) {
  const s = await ouvrir({ base, query: '?seed=100000', w: W, h: H })
  const fermetureVoulue = garderOuvert(s)
  try {
    const { page } = s
    await page.waitForFunction(() => !window.__encre.state().farMode || window.__encre.tiles.coverageComplete, null, { timeout: 40000 }).catch(() => {})
    await dodo(2000) // fondus (tuiles, naissance des chunks) : ms RÉELLES
    const st = await page.evaluate(() => ({ far: window.__encre.state().farMode, couv: window.__encre.tiles.coverageComplete }))
    const buf = await page.screenshot({ type: 'png', clip: { x: 200, y: 150, width: 880, height: 500 } })
    const rangs = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data
      const out = []
      let papier = 0
      for (let y = 0; y < cv.height; y++) {
        let h = 0x811c9dc5
        for (let i = y * cv.width * 4; i < (y + 1) * cv.width * 4; i++) h = Math.imul(h ^ d[i], 0x01000193)
        out.push(h >>> 0)
      }
      for (let i = 0; i < d.length; i += 4) if (d[i] >= 240 && d[i + 1] >= 238 && d[i + 2] >= 233) papier++
      return { out, encre: d.length / 4 - papier }
    }, buf.toString('base64'))
    return { st, ...rangs }
  } finally {
    fermetureVoulue()
    await fermerBorne(s)
  }
}

async function phaseA(j) {
  if (TEMOIN === null) {
    j.nonJoue('phase A · parité au pixel avec le témoin', 'ENCRE_URL_TEMOIN absent — servir le build SANS le correctif et passer son URL')
    return
  }
  const st = await semis(TEMOIN)
  const sp = await semis(BASE)
  let rangsDiff = 0
  for (let y = 0; y < st.out.length; y++) if (st.out[y] !== sp.out[y]) rangsDiff++
  j.cas('(4) ?seed=100000 · l’écran d’ensemble est identique au témoin', '0 rangée différente sur 500 (880 px chacune)',
    `${rangsDiff} rangée(s) ≠ · témoin ${JSON.stringify(st.st)} ${st.encre} px d’encre · testé ${JSON.stringify(sp.st)} ${sp.encre} px d’encre`,
    rangsDiff === 0 && st.encre > 1000)
  let cpFaite = false
  for (const regime of ['direct', 'composite', 'legacy', 'tuiles']) {
    const t = await scene(TEMOIN, regime, j)
    const p = await scene(BASE, regime, j)
    for (const nom of Object.keys(t)) {
      if (!(nom in p)) {
        j.cas(`(4) ${regime} · ${nom}`, 'relevé présent des deux côtés', 'absent du build testé', false)
        continue
      }
      const mt = mode(t[nom])
      const mp = mode(p[nom])
      const e = ecart(t[nom], p[nom])
      const papier = mt[0] >= 240 && mt[1] >= 238 && mt[2] >= 233
      const vif = nom.startsWith('ruban') || nom.startsWith('réplique')
      // Un ruban vif se relève PENDANT son tracé : sa géométrie dépend de la
      // cadence (points poussés par frame), pas sa couleur — on compare l'APLAT.
      // Un trait posé est déterministe : on compare CHAQUE pixel.
      const okPx = vif ? mt.join() === mp.join() : e.max === 0
      j.cas(`(4) ${regime} · ${nom}`, vif ? 'aplat identique au témoin (±0)' : 'chaque px identique au témoin (±0)',
        `témoin ${mt} · testé ${mp} · ${e.diff}/${t[nom].length / 4} px ≠, pire ${e.max}/255${papier ? ' · ⚠ PAPIER' : ''}`,
        okPx && !papier)
      if (!cpFaite && nom === 'posé opaque') {
        // CONTRE-PREUVE du comparateur : le rouge posé contre le bleu à 50 %.
        const autre = p['posé 50 %']
        j.cas('contre-preuve · le comparateur confond deux couleurs', 'rouge ≡ bleu 50 %',
          `écart ${JSON.stringify(ecart(t[nom], autre))}`, ecart(t[nom], autre).max === 0, { contrePreuve: true })
        cpFaite = true
      }
    }
  }
}

/* ───────────────────────── phase B : la peinture dense ───────────────────────── */

async function phaseB(j) {
  if (!HEADED) {
    j.nonJoue('phase B · peinture dense', 'ENCRE_HEADED=1 requis : en headless le GPU est logiciel, la limite d’IOSurface n’existe pas')
    return
  }
  // COLOR PRESSURE à 100 % sur le Stylo, avant l'app : primaire #1c1c1e,
  // secondaire #f7f5f0 (défauts) — la couleur du ruban suit la pression MOYENNE.
  const s = await ouvrir({
    base: BASE, query: '?seed=1', w: W, h: H,
    init: instrumenter,
    initArg: { 'encre-colordyn-v1': JSON.stringify({ pen: [0, 0, 0, 0, 0, 1] }) },
  })
  const { page, cdp } = s
  const fermetureVoulue = garderOuvert(s)
  const journalT = []
  try {
    await ecouterPertes(page)
    const c0 = await compte(page)
    j.note(`démarrage : ${c0.texViv} textures vivantes, ${c0.buf} tampons`)

    // CONTRE-PREUVE de l'instrument : 16 textures créées à la main DOIVENT se voir.
    const cp = await page.evaluate(() => {
      const gl = window.__encre.gl
      const a = window.__glCompte(gl).tex
      const ts = []
      for (let i = 0; i < 16; i++) ts.push(gl.createTexture())
      const b = window.__glCompte(gl).tex
      for (const t of ts) gl.deleteTexture(t)
      return { delta: b - a, apres: window.__glCompte(gl).texViv }
    })
    j.cas('contre-preuve · le compteur de textures est aveugle', '+0 après 16 createTexture', `+${cp.delta}`, cp.delta === 0, { contrePreuve: true })

    // ─── le document ───
    const ids = [(await appeler(page, 'calques.lister', {})).sortie.actif]
    for (let k = 1; k < CALQUES; k++) {
      const r = await appeler(page, 'calques.creer', { nom: `peinture ${k + 1}` })
      if (!r.ok) throw new Error('calques.creer : ' + JSON.stringify(r.erreur))
      ids.push((await appeler(page, 'calques.lister', {})).sortie.actif)
    }
    const doc = peinture(N, 2029)
    await pose(page, 5e5, 5e5, 1) // envoi HORS de la vue : on mesure la vue, pas l'envoi
    const t0 = Date.now()
    let poses = 0
    for (let k = 0; k < CALQUES; k++) {
      const part = doc.filter((_, i) => i % CALQUES === k)
      for (let i = 0; i < part.length; i += LOT) {
        const r = await appeler(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids[k], chemins: part.slice(i, i + LOT) })
        if (!r.ok) throw new Error(`envoi (calque ${k}, lot ${i / LOT}) : ${JSON.stringify(r.erreur)}`)
        poses += r.sortie.ids.length
      }
    }
    const docEtat = await page.evaluate(() => {
      const v = window.__encre.strokes.filter((s) => !s.deleted)
      return { traits: v.length, couleurs: new Set(v.map((s) => s.color)).size, calques: window.__encre.state().calques.length }
    })
    j.cas('prémisse · document dense posé', `≥ ${N} traits, ≥ ${N} couleurs distinctes, ${CALQUES} calques`,
      `${JSON.stringify(docEtat)} · ${poses} posés par la façade en ${((Date.now() - t0) / 1000).toFixed(1)} s`,
      docEtat.traits >= N && docEtat.couleurs >= N && docEtat.calques >= CALQUES)

    // ─── vue d'ensemble ×1 : le champ lointain ───
    const debut = Date.now()
    const releve = async (etape) => {
      const c = await compte(page)
      // « Monté » en chunks = ENRÔLÉ dans un champ (`mounted` ne compte que les
      // meshes individuels, qui restent 0 hors `?legacy=1`).
      const st = await page.evaluate(() => {
        const E = window.__encre
        let champ = 0
        if (!E.state().farMode) for (const s of E.strokes) if (!s.deleted && E.stack.fieldFor(s.layerId, s.nd ?? 0).has(s.id)) champ++
        return { far: E.state().farMode, couv: E.tiles.coverageComplete, champ, file: E.state().queue }
      })
      journalT.push({ s: +((Date.now() - debut) / 1000).toFixed(1), etape, tex: c.texViv, texMax: c.texVivMax, buf: c.buf - c.bufDel, pertes: c.pertes, perdu: c.perduMaintenant, ...st })
      return { c, st }
    }
    await pose(page, 500, 500, 1)
    let farVu = false
    let couvert = false
    while (Date.now() - debut < 40000) {
      const { st } = await releve('×1')
      if (st.far) farVu = true
      if (st.far && st.couv) { couvert = true; break }
      await dodo(1000)
    }
    const tCouv = ((Date.now() - debut) / 1000).toFixed(1)
    j.cas('prémisse · vue ×1 en champ lointain (tuiles)', 'farMode vu', `farMode ${farVu} · couverture ${couvert ? `complète à ${tCouv} s` : 'incomplète à 40 s'}`, farVu)
    if (!couvert) j.note('couverture ×1 incomplète à 40 s — cuisson d’un lot PAR COULEUR (24 000 rendus par tuile) : la charge A31, hors de ce correctif')

    // ─── ×4 : les chunks ───
    await pose(page, 500, 500, 4)
    await dodo(4000)
    const { st: st4 } = await releve('×4')
    j.cas('prémisse · vue ×4 en chunks', 'farMode faux, traits enrôlés dans les champs', JSON.stringify(st4), st4.far === false && st4.champ > 0)

    // ─── le trait à couleur VARIABLE (Color Pressure) ───
    await page.keyboard.press('p')
    const avant = await compte(page)
    await page.evaluate(() => {
      const vus = new Set()
      window.__vus = vus
      window.__dts = []
      window.__echantillon = true
      let prec = -1
      const tour = (t) => {
        const L = window.__encre.stack.live
        if (L && L.visible) vus.add(L.texture.uid + ':' + L.tint)
        if (prec >= 0) window.__dts.push(t - prec)
        prec = t
        if (window.__echantillon) requestAnimationFrame(tour)
      }
      requestAnimationFrame(tour)
    })
    const pts = []
    const n = 600
    for (let i = 0; i <= n; i++) {
      const u = i / n
      // La MOYENNE de pression monte de 0 à ~0,87 : la couleur quantifiée
      // (32 niveaux) change des dizaines de fois en cours de trait.
      const p = Math.max(0.02, Math.min(1, u * 4))
      pts.push([300 + 700 * u, 300 + 160 * Math.sin(u * Math.PI * 3), p])
    }
    await geste(cdp, pts, { type: 'pen' })
    const { vus, dts } = await page.evaluate(() => {
      window.__echantillon = false
      const d = window.__dts.slice().sort((a, b) => a - b)
      const q = (f) => +(d[Math.min(d.length - 1, Math.floor(f * d.length))] ?? 0).toFixed(1)
      return { vus: window.__vus.size, dts: { images: d.length, moy: +(d.reduce((a, b) => a + b, 0) / Math.max(1, d.length)).toFixed(1), p50: q(0.5), p95: q(0.95), max: q(1) } }
    })
    j.note(`trait à couleur variable : ${n + 1} points, images ${JSON.stringify(dts)} ms`)
    const apres = await compte(page)
    j.cas('prémisse · le ruban a CHANGÉ de couleur en cours de trait', '≥ 5 couleurs vues', `${vus} couleurs`, vus >= 5)
    j.cas('(3) le trait à couleur variable ne crée AUCUNE texture', '0 texture créée pendant le trait',
      `${apres.tex - avant.tex} créées (${vus} couleurs vues)`, apres.tex - avant.tex === 0)
    await releve('trait')

    // ─── observation jusqu'à 60 s ───
    await pose(page, 500, 500, 1)
    while (Date.now() - debut < OBS_MS) {
      await releve('×1 fin')
      await dodo(2000)
    }
    const fin = await compte(page)
    const pertes = await page.evaluate(() => window.__pertes.slice(0, 8))
    j.cas('(1) aucune perte du contexte WebGL', `0 perte sur l’envoi + ${OBS_MS / 1000} s de vue`, `${fin.pertes} perte(s) ${JSON.stringify(pertes)}`, fin.pertes === 0 && !fin.perduMaintenant)
    j.cas(`(2) textures vivantes ≤ ${BUDGET_TEX}, quel que soit le nombre de couleurs`, `max ≤ ${BUDGET_TEX} (${docEtat.couleurs} couleurs au document)`,
      `max ${fin.texVivMax} · fin ${fin.texViv} · créées ${fin.tex}`, fin.texVivMax <= BUDGET_TEX)
    j.note(`tampons GPU : ${fin.buf} créés, ${fin.bufDel} détruits (fuite des lots de tuiles = A31, hors de ce correctif)`)
    const perf = await page.evaluate(() => window.__encre.perf())
    j.note(`perf (ms cumulées depuis la dernière lecture) : ${JSON.stringify(perf)}`)
    for (const l of journalT) j.note(JSON.stringify(l))

    // CONTRE-PREUVE de l'écouteur : une perte FORCÉE doit se voir (après (1)).
    const vue = await page.evaluate(async () => {
      const ext = window.__encre.gl.getExtension('WEBGL_lose_context')
      if (!ext) return -1
      const n0 = window.__pertes.length
      ext.loseContext()
      await new Promise((r) => setTimeout(r, 300))
      const n1 = window.__pertes.length
      ext.restoreContext()
      await new Promise((r) => setTimeout(r, 500))
      return n1 - n0
    })
    // `-1` = contexte DÉJÀ perdu (l'extension n'existe pas sur un contexte mort) :
    // la contre-preuve n'a pas pu être jouée — ce n'est pas une contre-preuve tombée.
    if (vue < 0) j.nonJoue('contre-preuve · l’écouteur de pertes est sourd', 'contexte déjà perdu : WEBGL_lose_context indisponible')
    else j.cas('contre-preuve · l’écouteur de pertes est sourd', '0 perte vue après loseContext()', `${vue} événement(s)`, vue === 0, { contrePreuve: true })
  } finally {
    if (s.erreurs.length > 0) j.note(`erreurs de page (${s.erreurs.length}) : ${s.erreurs.slice(0, 4).join(' | ')}`)
    fermetureVoulue()
    await fermerBorne(s)
  }
}

/** `PEINTURE_PHASES=A` ou `B` pour n'en jouer qu'une (mise au point) ; défaut : les deux. */
const PHASES = process.env.PEINTURE_PHASES ?? 'AB'
await jouer(`banc:peinture-dense — ${BASE}${TEMOIN ? ` (témoin ${TEMOIN})` : ''}`, async (j) => {
  if (PHASES.includes('A')) await phaseA(j)
  else j.nonJoue('phase A · parité au pixel avec le témoin', `PEINTURE_PHASES=${PHASES}`)
  if (PHASES.includes('B')) await phaseB(j)
  else j.nonJoue('phase B · peinture dense', `PEINTURE_PHASES=${PHASES}`)
})
// Un `browser.close()` resté pendu (cf. `fermerBorne`) garde la connexion, donc
// le processus, en vie APRÈS le verdict (leçon n°168) : on sort sur le code rendu.
process.exit(process.exitCode ?? 0)
