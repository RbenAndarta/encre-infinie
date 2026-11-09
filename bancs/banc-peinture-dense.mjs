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
 * A31 — LA CUISSON D'UNE TUILE (même phase B, même document). Les lots de tuile
 * étaient PAR COULEUR : une passe `render` par couleur distincte, à racine neuve,
 * donc un batcher Pixi et ses tampons GPU laissés derrière chaque passe. Mesures,
 * posées autour de `TileField.processBake` (enveloppé dans la page, les deux
 * builds l'ont) : passes de rendu par tuile, tampons GPU créés/détruits pendant
 * la cuisson et tampons NÉS d'une cuisson encore vivants (suivis un par un),
 * temps jusqu'à la couverture complète, intervalles d'images et appels > 16 ms
 * pendant la cuisson, tas JS. Critères : (5) couverture ×1 complète en
 * ≤ COUV_MAX_S ; (6) ≤ PASSES_MAX passes par tuile, quel que soit le nombre de
 * couleurs ; (7) tampons nés d'une cuisson et vivants après la cuisson ×1
 * ≤ BUDGET_BUF ; (8) tampons créés − détruits pendant la cuisson ≤ 16 ; (9) tas
 * JS ≤ +BUDGET_TAS_MO pendant la cuisson ×1. (Les tampons vivants de TOUT le
 * moteur montent aussi à la première image ×1 : ce sont les chunks, affichés sous
 * les tuiles tant qu'elles ne couvrent pas — géométrie résidente, pas une fuite ;
 * d'où le suivi par tampon plutôt qu'un total.)
 *
 * PHASE C — L'ORDRE D'EMPILEMENT DANS LA VUE LOINTAINE (A31, justesse ; headless
 * suffit). Un TISSAGE de traits opaques : quatre horizontales A, B, A, B puis
 * quatre verticales B, A, B, A posées APRÈS — à chaque croisement la verticale
 * est dessus. Plus un croisement ENTRE CALQUES (un trait A sur le calque du
 * dessus, posé avant un trait C du calque du dessous). Vue ×1 avec 5 000 traits
 * de remplissage → champ lointain (tuiles) ; puis ×3 sur chaque point → chunks.
 * Critère (10) : au centre des 17 croisements, la couleur des TUILES est celle
 * des CHUNKS (qui est celle du trait du dessus, prémisse) ; (11) hors croisement,
 * même couleur loin et près. Le lot par couleur rend B sur A là où A est plus
 * récent : 4 croisements faux sur 16 (le tissage) + 1 (les calques).
 *
 * PHASE D — `?seed=100000` EN VUE LOINTAINE, au texel des tuiles, contre le témoin
 * (cf. `semisLointain`) : (12) chaque passe d'une seule couleur identique, même
 * masque de croisements, passe complète identique HORS croisements.
 *
 * PHASE E — UNE TUILE LOURDE D'UNE SEULE COULEUR (garde A31 : la MÉMOIRE des
 * lots). 20 000 traits de 75 quads dans une même tuile, au DPR 1 puis au DPR 2.
 * (13) le pic d'octets tenus par les lots de cuisson ne dépasse pas UN lot
 * (`LOT_OCTETS`) — le lot par couleur tenait toute la tuile dans un lot à
 * croissance ×2, le premier jet A31 tous ses lots de 65 536 sommets jusqu'au
 * rendu ; (14) la tuile est identique au texel au témoin (une seule couleur :
 * l'ordre n'y change rien, et un trait coupé entre deux lots ne se voit pas).
 * Notes : temps de cuisson, passes, pire appel avec/sans rendu, pic du tas,
 * images. Sans témoin, (14) n'est pas joué.
 *
 * Usage : ENCRE_HEADED=1 ENCRE_URL=http://localhost:5192/ \
 *           ENCRE_URL_TEMOIN=http://localhost:5191/ npm run banc:peinture-dense
 * Le témoin seul (sans correctif) doit tomber sur (1) ou (2) :
 *         ENCRE_HEADED=1 ENCRE_URL=http://localhost:5191/ npm run banc:peinture-dense
 * A31 : le build d'avant la cure des lots doit tomber sur (5)-(9) et (10) :
 *         ENCRE_HEADED=1 ENCRE_URL=<build d'avant> PEINTURE_PHASES=BC npm run banc:peinture-dense
 * (la phase D, elle, compare deux builds : elle a besoin du témoin et le reste peut être headless).
 */

import { frame, geste, jouer, ouvrir } from './harnais.mjs'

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
/** A31 (5) : couverture ×1 complète au plus tard (s). Mesuré le 30/09 sur l'Air
 * (Chrome visible) : le lot par couleur y met 10 s (37 s machine chargée), les
 * lots ordonnés 1,0 à 1,5 s. */
const COUV_MAX_S = 5
/** A31 (6) : passes de rendu par tuile au plus, SUR CE DOCUMENT. Le nombre de
 * passes ne dépend plus des COULEURS (il en fallait une par couleur) ; il dépend
 * de la GÉOMÉTRIE — un lot de 65 532 sommets par passe — donc ce plafond vaut
 * pour cette peinture, pas pour toute tuile (la tuile lourde de la phase E en
 * fait une centaine, d'une seule couleur). */
const PASSES_MAX = 32
/** A31 (7) : tampons GPU nés d'une cuisson de tuile et encore vivants après la
 * cuisson ×1. Budget FIXE : c'est la racine persistante et son batcher qui
 * restent (2 tampons), rien qui dépende du document. */
const BUDGET_BUF = 200
/** A31 (9) : croissance du tas JS pendant la cuisson ×1 (Mo). */
const BUDGET_TAS_MO = 256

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
      if (b) {
        lire(this).buf++
        // A31 : un tampon né PENDANT une cuisson de tuile (drapeau posé par
        // `instrumenterCuisson`) est suivi jusqu'à sa destruction.
        if (window.__dansCuisson) nesCuisson.add(b)
      }
      return b
    }
    P.deleteBuffer = function (b) {
      if (b) {
        lire(this).bufDel++
        nesCuisson.delete(b)
      }
      return db.call(this, b)
    }
  }
  const nesCuisson = new Set()
  window.__dansCuisson = false
  window.__glCompte = (gl) => {
    const o = lire(gl)
    return { ...o, texViv: o.tex - o.texDel, bufCuissonViv: nesCuisson.size }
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

/**
 * A31 — la cuisson des tuiles, mesurée DE L'EXTÉRIEUR : `processBake`,
 * `finishBake` et `abandonJob` de `__encre.tiles` sont enveloppés (méthodes du
 * prototype, masquées par une propriété propre — les deux builds les ont, aucun
 * compteur n'est ajouté au moteur), ainsi que `renderer.render`, compté
 * seulement PENDANT un `processBake`. Rend dans `window.__cuisson` : appels et ms
 * de `processBake`, passes de rendu, passes par tuile finie, tampons GPU créés
 * et détruits pendant la cuisson (compteurs WebGL de `instrumenter`), pire appel
 * AVEC rendu et SANS rendu, et le PIC d'octets tenus par les lots de cuisson,
 * relevé après chaque appel sur les trois formes connues (`job.byColor` du lot
 * par couleur, `job.batches` du premier jet A31, `tiles.lot` du lot unique).
 */
const instrumenterCuisson = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const T = E.tiles
    const R = E.app.renderer
    const gl = E.gl
    const m = { appels: 0, ms: 0, msMax: 0, passes: 0, passesJob: 0, parTuile: [], bufCrees: 0, bufDetruits: 0, longs: [], pireRendu: 0, pireQuads: 0, lotsPic: 0, tasPic: 0 }
    /** Octets des tableaux d'un lot (quelle que soit sa forme). `dep` : la
     * profondeur par sommet du lot unique d'A32 (absente des builds d'avant, qui
     * comptent donc comme avant, et de ceux d'après A44, où elle vit dans `grain`). */
    const octetsLot = (b) => (b ? ['pos', 'col', 'grain', 'dep', 'idx'].reduce((a, k) => a + (b[k] && b[k].byteLength ? b[k].byteLength : 0), 0) : 0)
    const octetsTenus = (job) => {
      let o = octetsLot(T.lot)
      if (job && job.byColor) for (const b of job.byColor.values()) o += octetsLot(b)
      else if (job && job.batches) for (const b of job.batches) o += octetsLot(b)
      return o
    }
    window.__octetsTenus = octetsTenus
    window.__cuisson = m
    let dedans = false
    const render = R.render
    R.render = function (...a) {
      if (dedans) {
        m.passes++
        m.passesJob++
      }
      return render.apply(this, a)
    }
    const pb = T.processBake
    T.processBake = function () {
      const c0 = window.__glCompte(gl)
      const job = this.job
      const collecte = job.collect !== null
      const p0 = m.passes
      const t0 = performance.now()
      dedans = true
      window.__dansCuisson = true
      try {
        return pb.call(this)
      } finally {
        dedans = false
        window.__dansCuisson = false
        const dt = performance.now() - t0
        m.appels++
        m.ms += dt
        if (dt > m.msMax) m.msMax = dt
        // La PHASE de l'appel : collecte/tri, ou génération — « rendu » s'il a
        // fait au moins une passe (fond ou lot), ce que les deux formes font.
        const np = m.passes - p0
        const phase = collecte ? 'collecte' : np > 0 ? `rendu×${np}` : 'quads'
        if (!collecte && np > 0 && dt > m.pireRendu) m.pireRendu = dt
        if (!collecte && np === 0 && dt > m.pireQuads) m.pireQuads = dt
        if (dt > 16) m.longs.push(`${phase} ${dt.toFixed(1)} ms (${job.ids.length} traits)`)
        const o = octetsTenus(job)
        if (o > m.lotsPic) m.lotsPic = o
        const tas = performance.memory ? performance.memory.usedJSHeapSize : 0
        if (tas > m.tasPic) m.tasPic = tas
        const c1 = window.__glCompte(gl)
        m.bufCrees += c1.buf - c0.buf
        m.bufDetruits += c1.bufDel - c0.bufDel
      }
    }
    const fb = T.finishBake
    T.finishBake = function (job) {
      m.parTuile.push(m.passesJob)
      m.passesJob = 0
      return fb.call(this, job)
    }
    const ab = T.abandonJob
    T.abandonJob = function () {
      if (this.job) m.passesJob = 0
      return ab.call(this)
    }
  })

/** Intervalles d'images (rAF, ms RÉELLES) — démarre, puis `arreter` rend le résumé. */
const echantillonnerImages = (page) =>
  page.evaluate(() => {
    window.__imgs = []
    window.__imgsOn = true
    let prec = -1
    const tour = (t) => {
      if (prec >= 0) window.__imgs.push(t - prec)
      prec = t
      if (window.__imgsOn) requestAnimationFrame(tour)
    }
    requestAnimationFrame(tour)
  })
const arreterImages = (page) =>
  page.evaluate(() => {
    window.__imgsOn = false
    const d = window.__imgs.slice().sort((a, b) => a - b)
    const q = (f) => +(d[Math.min(d.length - 1, Math.floor(f * d.length))] ?? 0).toFixed(1)
    const total = d.reduce((a, b) => a + b, 0)
    return {
      images: d.length,
      ips: +((d.length * 1000) / Math.max(1, total)).toFixed(1),
      p50: q(0.5),
      p95: q(0.95),
      max: q(1),
      sup50: d.filter((x) => x > 50).length,
    }
  })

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
/** Régime `tuiles` seulement : deux traits grainés à cheval sur x = 512. */
const GRAINS_FRONTIERE = [
  { y: 540, brosse: 'crayonGras', couleur: '#8a5a2b', opacite: 1, nom: 'grainé à cheval sur x = 512 (Crayon gras)', tolerance: 0 },
  { y: 580, brosse: 'crayon', couleur: '#3b6e8f', opacite: 1, nom: 'grainé à cheval sur x = 512 (Crayon sec)', tolerance: 1 },
]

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
    if (regime === 'tuiles') {
      const rg = await appeler(page, 'dessin.chemins', { cadre: CADRE, chemins: GRAINS_FRONTIERE.map((t) => chemin(400, 640, t.y, t)) })
      if (!rg.ok) throw new Error('grains à la frontière : ' + JSON.stringify(rg.erreur))
    }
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
    if (regime === 'tuiles') {
      // GRAIN À CHEVAL SUR x = 512 (garde A31, n°2) : une frontière de tuile à ×1
      // (niveau 0 au DPR 1, niveau 1 au DPR 2 — 512 est une frontière des deux).
      // Le shader des lots est PARTAGÉ et son repère réécrit à chaque passe : la
      // tuile (1, ·) doit recevoir sa propre translation. Crayon gras (grain 0,8
      // = 204/255 exactement) : ±0 attendu ; Crayon sec (0,55, qui n'est pas un
      // multiple de 1/255 — le lot le quantifie comme les chunks) : ±1.
      for (const t of GRAINS_FRONTIERE) out[`posé ${t.nom}`] = await pixels(page, await zone(page, 482, 542, t.y, 4))
      // A44 2e moitié : la tuile écrit l'opacité en ALPHA (plus le pré-mélange vers le
      // papier). Non énumérable : ce n'est pas un relevé.
      Object.defineProperty(out, 'opaciteAlpha', { value: await page.evaluate(() => typeof window.__encre.a44Sabotage === 'function') })
      return out
    }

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
      // LE POSÉ 50 % EN TUILES CHANGE EXPRÈS À A44 2e MOITIÉ : il est posé SUR le
      // remplissage du même calque, et la tuile d'avant l'écrivait OPAQUE (pré-mélange
      // vers le papier) — elle CACHAIT l'encre que les chunks montrent à travers (sonde
      // du 09/11 : loin = près au bit après, 89 à 110 d'écart avant). Contre un témoin
      // d'avant A44, la parité n'a plus de sens ; c'est banc:tuiles-calques qui le juge
      // (c-40-ruban, c-40-encre, loin = près).
      if (regime === 'tuiles' && nom === 'posé 50 %' && p.opaciteAlpha === true && t.opaciteAlpha !== true) {
        j.nonJoue(`(4) ${regime} · ${nom}`, 'témoin d’avant A44 2e moitié (opacité pré-mélangée, encre du dessous cachée) : parité hors de propos — jugé par banc:tuiles-calques')
        continue
      }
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
      const tol = GRAINS_FRONTIERE.find((g) => nom === `posé ${g.nom}`)?.tolerance ?? 0
      const okPx = vif ? mt.join() === mp.join() : e.max <= tol
      j.cas(`(4) ${regime} · ${nom}`, vif ? 'aplat identique au témoin (±0)' : `chaque px identique au témoin (±${tol})`,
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
    await instrumenterCuisson(page)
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
    // A31 — le REPOS : document posé hors de la vue, rien à cuire. Les tampons
    // vivants ici sont la référence du critère (7).
    await dodo(2000)
    const repos = await compte(page)
    const tasRepos = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? -1)
    await page.evaluate(() => window.__encre.perf()) // remise à zéro des maxima par image
    await echantillonnerImages(page)
    const t1x = Date.now()
    await pose(page, 500, 500, 1)
    let farVu = false
    let couvert = false
    // Sondé toutes les 250 ms (et non plus 1 s) : le temps de couverture est un critère.
    while (Date.now() - t1x < 40000) {
      const { st } = await releve('×1')
      if (st.far) farVu = true
      if (st.far && st.couv) { couvert = true; break }
      await dodo(250)
    }
    const tCouv = ((Date.now() - t1x) / 1000).toFixed(1)
    const images = await arreterImages(page)
    j.cas('prémisse · vue ×1 en champ lointain (tuiles)', 'farMode vu', `farMode ${farVu} · couverture ${couvert ? `complète à ${tCouv} s` : 'incomplète à 40 s'}`, farVu)
    const perfCuisson = await page.evaluate(() => window.__encre.perf())
    await dodo(3000)
    const apresCuisson = await compte(page)
    const tasApres = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? -1)
    const cu = await page.evaluate(() => ({ ...window.__cuisson, parTuile: window.__cuisson.parTuile.slice(), longs: window.__cuisson.longs.slice(), cuissons: window.__encre.tiles.cuissons }))
    const tuiles = cu.parTuile.length
    const passesMax = tuiles > 0 ? Math.max(...cu.parTuile) : cu.passesJob
    const vivRepos = repos.buf - repos.bufDel
    const vivApres = apresCuisson.buf - apresCuisson.bufDel
    const tasMo = (tasApres - tasRepos) / 1048576
    j.note(`A31 · cuisson ×1 : ${cu.appels} appels de processBake, ${cu.ms.toFixed(0)} ms cumulées (pire appel ${cu.msMax.toFixed(1)} ms) · ${cu.passes} passes pour ${tuiles} tuile(s) finie(s) (passes par tuile : ${JSON.stringify(cu.parTuile.slice(0, 24))}${tuiles > 24 ? '…' : ''} ; job en cours : ${cu.passesJob})`)
    j.note(`A31 · appels de processBake > 16 ms (${cu.longs.length}) : ${cu.longs.slice(0, 12).join(' ; ')}`)
    j.note(`A31 · pire appel AVEC rendu ${cu.pireRendu.toFixed(1)} ms · SANS rendu ${cu.pireQuads.toFixed(1)} ms · pic des lots tenus ${(cu.lotsPic / 1048576).toFixed(2)} Mo · pic du tas ${(cu.tasPic / 1048576).toFixed(0)} Mo`)
    j.note(`A31 · images pendant la cuisson ×1 : ${JSON.stringify(images)} · maxima par image (ms) : ${JSON.stringify(perfCuisson)}`)
    // Les tampons VIVANTS globaux comptent aussi les chunks : tant que les tuiles ne
    // couvrent pas, les chunks sont affichés dessous (continuum, tranche D) et leurs
    // tampons naissent à leur premier tracé — de la géométrie résidente, pas une fuite.
    j.note(`A31 · tampons GPU : pendant la cuisson ${cu.bufCrees} créés / ${cu.bufDetruits} détruits · nés d'une cuisson et vivants ${apresCuisson.bufCuissonViv} · vivants (tout le moteur, chunks compris) repos ${vivRepos} → après cuisson ${vivApres} · tas JS ${(tasRepos / 1048576).toFixed(0)} → ${(tasApres / 1048576).toFixed(0)} Mo`)
    j.cas(`(5) A31 · couverture ×1 complète en ≤ ${COUV_MAX_S} s`, `≤ ${COUV_MAX_S} s`, couvert ? `${tCouv} s` : 'incomplète à 40 s', couvert && Number(tCouv) <= COUV_MAX_S)
    j.cas(`(6) A31 · passes de rendu par tuile bornées par la géométrie, pas par les couleurs (≤ ${PASSES_MAX} sur ce document)`, `max ≤ ${PASSES_MAX} (${docEtat.couleurs} couleurs au document)`,
      `max ${passesMax} · ${cu.passes} passes / ${tuiles} tuile(s) finie(s)`, tuiles > 0 && passesMax <= PASSES_MAX)
    j.cas(`(7) A31 · tampons GPU nés d'une cuisson et vivants après la cuisson ×1 ≤ ${BUDGET_BUF}`, `≤ ${BUDGET_BUF}`,
      `${apresCuisson.bufCuissonViv}`, apresCuisson.bufCuissonViv <= BUDGET_BUF)
    j.cas('(8) A31 · aucun tampon ne survit à une cuisson', 'créés − détruits pendant la cuisson ≤ 16',
      `${cu.bufCrees} − ${cu.bufDetruits} = ${cu.bufCrees - cu.bufDetruits}`, cu.bufCrees - cu.bufDetruits <= 16)
    // CONTRE-PREUVE du suivi des tampons de cuisson : un tampon créé « pendant une
    // cuisson » à la main DOIT s'y voir.
    const cpBuf = await page.evaluate(() => {
      const gl = window.__encre.gl
      const a = window.__glCompte(gl).bufCuissonViv
      window.__dansCuisson = true
      const b = gl.createBuffer()
      window.__dansCuisson = false
      const d = window.__glCompte(gl).bufCuissonViv - a
      gl.deleteBuffer(b)
      return d
    })
    j.cas('contre-preuve · le suivi des tampons nés d’une cuisson est aveugle', '+0 après un createBuffer en cuisson', `+${cpBuf}`, cpBuf === 0, { contrePreuve: true })
    if (tasRepos < 0) j.nonJoue(`(9) A31 · tas JS pendant la cuisson ×1 ≤ +${BUDGET_TAS_MO} Mo`, 'performance.memory absent (Chrome requis)')
    else j.cas(`(9) A31 · tas JS pendant la cuisson ×1 ≤ +${BUDGET_TAS_MO} Mo`, `≤ +${BUDGET_TAS_MO} Mo`, `${tasMo >= 0 ? '+' : ''}${tasMo.toFixed(0)} Mo`, tasMo <= BUDGET_TAS_MO)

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
    j.note(`tampons GPU : ${fin.buf} créés, ${fin.bufDel} détruits · nés d'une cuisson et vivants à ${OBS_MS / 1000} s : ${fin.bufCuissonViv}`)
    const cuFin = await page.evaluate(() => ({ appels: window.__cuisson.appels, longs: window.__cuisson.longs.slice(), tuiles: window.__cuisson.parTuile.length }))
    j.note(`A31 · sur tout le banc : ${cuFin.appels} appels de processBake, ${cuFin.tuiles} tuiles finies, ${cuFin.longs.length} appel(s) > 16 ms : ${cuFin.longs.slice(0, 12).join(' ; ')}`)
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

/* ───────────────────────── phase C : l'ordre dans la vue lointaine ───────────────────────── */

const TISSE = { A: '#e04a3f', B: '#2662d9', C: '#2e9245' }
/** Rangées et colonnes du tissage (monde) ; les traits vont de 150 à 800. */
const FILS = [250, 400, 550, 700]
const rgbDe = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** Couleur (mode) d'un carré de 6 px écran centré sur un point MONDE, dérivé de
 * la caméra AU MOMENT du relevé (leçon n°46). */
async function couleurEn(page, wx, wy) {
  const c = await page.evaluate(([x, y]) => {
    const cam = window.__encre.camera
    return { x: Math.round(cam.worldToScreenX(x, y)) - 3, y: Math.round(cam.worldToScreenY(x, y)) - 3 }
  }, [wx, wy])
  return mode(await pixels(page, { x: c.x, y: c.y, width: 6, height: 6 }))
}

async function phaseC(j) {
  const s = await ouvrir({ base: BASE, query: '?seed=1', w: W, h: H })
  const fermetureVoulue = garderOuvert(s)
  try {
    const { page } = s
    const bas = (await appeler(page, 'calques.lister', {})).sortie.actif
    await pose(page, 5e5, 5e5, 1) // posés HORS de la vue : aucune cuisson pendant l'envoi
    // REMPLISSAGE : > 3 500 traits dans la vue ×1 → champ lointain. Petits, sous
    // le tissage (posés avant), couleurs distinctes (aucune ne vaut A, B ni C).
    const r = mulberry32(11)
    const fill = []
    for (let i = 0; i < 5000; i++) {
      const x = 20 + r() * 960
      const y = 20 + r() * 960
      fill.push({ d: `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 6).toFixed(1)} ${(y + 3).toFixed(1)}`, brosse: 'tech', taille: 2, couleur: couleurDistincte(i, 90000), opacite: 1 })
    }
    for (let i = 0; i < fill.length; i += LOT) {
      const rf = await appeler(page, 'dessin.chemins', { cadre: CADRE, calqueId: bas, chemins: fill.slice(i, i + LOT) })
      if (!rf.ok) throw new Error('remplissage : ' + JSON.stringify(rf.erreur))
    }
    const trait = (d, couleur) => ({ d, brosse: 'tech', taille: 24, couleur, opacite: 1 })
    // Le TISSAGE : horizontales A, B, A, B, PUIS verticales B, A, B, A (deux envois :
    // l'ordre de création des verticales est certainement le plus grand).
    const hs = FILS.map((y, i) => trait(`M 150 ${y} L 800 ${y}`, i % 2 === 0 ? TISSE.A : TISSE.B))
    const vs = FILS.map((x, i) => trait(`M ${x} 150 L ${x} 800`, i % 2 === 0 ? TISSE.B : TISSE.A))
    for (const lot of [hs, vs]) {
      const rt = await appeler(page, 'dessin.chemins', { cadre: CADRE, calqueId: bas, chemins: lot })
      if (!rt.ok) throw new Error('tissage : ' + JSON.stringify(rt.erreur))
    }
    // ENTRE CALQUES : un trait A sur le calque du DESSUS, posé AVANT un trait C
    // du calque du DESSOUS qui le croise — le calque prime sur l'ordre de création.
    const rc = await appeler(page, 'calques.creer', { nom: 'dessus' })
    if (!rc.ok) throw new Error('calques.creer : ' + JSON.stringify(rc.erreur))
    const haut = (await appeler(page, 'calques.lister', {})).sortie.actif
    const r1 = await appeler(page, 'dessin.chemins', { cadre: CADRE, calqueId: haut, chemins: [trait('M 880 450 L 1000 450', TISSE.A)] })
    const r2 = await appeler(page, 'dessin.chemins', { cadre: CADRE, calqueId: bas, chemins: [trait('M 940 390 L 940 510', TISSE.C)] })
    if (!r1.ok || !r2.ok) throw new Error('croisement entre calques : ' + JSON.stringify([r1.erreur, r2.erreur]))

    /** Les croisements et la couleur du trait du DESSUS. */
    const croix = []
    for (let i = 0; i < FILS.length; i++) {
      for (let k = 0; k < FILS.length; k++) croix.push({ nom: `tissage (${FILS[k]}, ${FILS[i]})`, x: FILS[k], y: FILS[i], dessus: vs[k].couleur })
    }
    croix.push({ nom: 'entre calques (940, 450)', x: 940, y: 450, dessus: TISSE.A })
    /** Hors croisement : un point de chaque couleur du tissage. */
    const hors = [
      { nom: 'horizontale A hors croisement', x: 325, y: FILS[0], couleur: TISSE.A },
      { nom: 'horizontale B hors croisement', x: 325, y: FILS[1], couleur: TISSE.B },
    ]

    // ─── LOIN : ×1, champ lointain ───
    await pose(page, 500, 500, 1)
    const okFar = await page.waitForFunction(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete, null, { timeout: 60000 }).then(() => true, () => false)
    await dodo(1200) // fondu d'apparition des tuiles : ms RÉELLES (leçon n°41)
    j.cas('prémisse · C · ×1 en champ lointain, couverture complète', 'farMode, couverture', JSON.stringify(await page.evaluate(() => ({ far: window.__encre.state().farMode, couv: window.__encre.tiles.coverageComplete }))), okFar)
    const loin = new Map()
    for (const p of [...croix, ...hors]) loin.set(p.nom, await couleurEn(page, p.x, p.y))

    // ─── PRÈS : ×3 sur chaque point, chunks ───
    const pres = new Map()
    let farPres = 0
    for (const p of [...croix, ...hors]) {
      await pose(page, p.x, p.y, 3)
      await page.waitForFunction(() => !window.__encre.state().farMode && window.__encre.state().queue === 0, null, { timeout: 10000 }).catch(() => {})
      await dodo(600) // fondu de naissance des chunks + retrait des tuiles (220 ms) : ms RÉELLES
      if (await page.evaluate(() => window.__encre.state().farMode)) farPres++
      pres.set(p.nom, await couleurEn(page, p.x, p.y))
    }
    j.cas('prémisse · C · ×3 en chunks à chaque point', '0 point en champ lointain', `${farPres}`, farPres === 0)

    let refOk = 0
    const faux = []
    for (const p of croix) {
      const attendu = rgbDe(p.dessus).join()
      if (pres.get(p.nom).join() === attendu) refOk++
      if (loin.get(p.nom).join() !== pres.get(p.nom).join()) faux.push(`${p.nom} : tuiles ${loin.get(p.nom)} ≠ chunks ${pres.get(p.nom)}`)
    }
    j.cas('prémisse · C · les CHUNKS montrent le trait du dessus à chaque croisement', `${croix.length}/${croix.length}`, `${refOk}/${croix.length}`, refOk === croix.length)
    j.cas('(10) A31 · ordre : aux croisements, les TUILES montrent ce que montrent les CHUNKS', `${croix.length}/${croix.length} identiques`,
      faux.length === 0 ? `${croix.length}/${croix.length}` : `${croix.length - faux.length}/${croix.length} · ${faux.slice(0, 6).join(' ; ')}`, faux.length === 0)
    for (const p of hors) {
      const att = rgbDe(p.couleur).join()
      j.cas(`(11) A31 · ${p.nom} : même couleur loin et près`, `tuiles = chunks = ${att}`, `tuiles ${loin.get(p.nom)} · chunks ${pres.get(p.nom)}`,
        loin.get(p.nom).join() === att && pres.get(p.nom).join() === att)
    }
    // CONTRE-PREUVE du relevé : deux croisements de couleurs différentes.
    const ca = loin.get(croix[1].nom).join()
    const cb = loin.get(croix[0].nom).join()
    j.cas('contre-preuve · C · le relevé confond deux croisements A et B', `${ca} ≡ ${cb}`, `${ca} vs ${cb}`, ca === cb, { contrePreuve: true })
  } finally {
    if (s.erreurs.length > 0) j.note(`C : erreurs de page ${s.erreurs.slice(0, 3).join(' | ')}`)
    fermetureVoulue()
    await fermerBorne(s)
  }
}

/* ───────────────────────── phase D : `?seed=100000` en vue lointaine ───────────────────────── */

/**
 * LE SEMIS DE RÉFÉRENCE EN CHAMP LOINTAIN, AU TEXEL, HORS CROISEMENTS. La phase A
 * relève `?seed=100000` à sa pose de départ, qui n'est PAS en champ lointain : les
 * tuiles n'y sont pas jouées. Ici : tout le semis dans la vue (×0,04, 100 000
 * traits → tuiles), et les TEXTURES des tuiles lues directement (pas l'écran : le
 * sprite filtre). Le semis a cinq couleurs, donc des croisements entre couleurs,
 * où l'ordre corrigé change légitimement le texel. Pour les isoler sans rien
 * supposer : une passe PAR COULEUR (les autres traits écartés de la cuisson par
 * `previewSplit`, que `appendStroke` saute dans les deux builds) — dans une passe
 * d'une seule couleur l'ordre ne peut rien changer, elle doit être IDENTIQUE au
 * témoin au texel ; et le masque des texels couverts par ≥ 2 couleurs désigne les
 * croisements, hors desquels la passe complète doit être identique elle aussi.
 * Rend, par build : empreintes par tuile de chaque passe, empreinte du masque,
 * empreinte hors croisements, nombre de texels de croisement.
 */
async function semisLointain(base, j) {
  const s = await ouvrir({ base, query: '?seed=100000', w: W, h: H })
  const fermetureVoulue = garderOuvert(s)
  try {
    const { page } = s
    await pose(page, 0, 0, 0.04)
    const pret = () => page.waitForFunction(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete, null, { timeout: 180000 }).then(() => true, () => false)
    const ok0 = await pret()
    const couleurs = await page.evaluate(() => [...new Set(window.__encre.strokes.filter((x) => !x.deleted).map((x) => x.color))].sort())
    const out = { ok: ok0, couleurs, passes: {}, tuiles: 0 }
    for (const c of [...couleurs, null]) {
      await page.evaluate((cc) => {
        const E = window.__encre
        for (const x of E.strokes) x.previewSplit = cc !== null && x.color !== cc
        E.tiles.clear()
      }, c)
      await frame(page, 3)
      const ok = await pret()
      const r = await page.evaluate(([cc, idx]) => {
        const E = window.__encre
        const T = E.tiles
        const bg = T.bgInt
        const bR = (bg >> 16) & 255, bG = (bg >> 8) & 255, bB = bg & 255
        window.__masques ??= new Map()
        const fnv = (h, v) => Math.imul(h ^ v, 0x01000193)
        const emp = {}
        let hors = 0x811c9dc5 >>> 0
        let croisements = 0
        let nTuiles = 0
        const cles = [...T.tiles.keys()].sort()
        for (const k of cles) {
          const t = T.tiles.get(k)
          const { pixels: px } = E.app.renderer.extract.pixels(t.texture)
          nTuiles++
          let h = 0x811c9dc5
          for (let i = 0; i < px.length; i++) h = fnv(h, px[i])
          emp[k] = h >>> 0
          let m = window.__masques.get(k)
          if (!m) { m = new Uint8Array(px.length / 4); window.__masques.set(k, m) }
          if (cc !== null) {
            for (let i = 0, p = 0; i < px.length; i += 4, p++) {
              if (px[i] !== bR || px[i + 1] !== bG || px[i + 2] !== bB) m[p] |= 1 << idx
            }
          } else {
            for (let i = 0, p = 0; i < px.length; i += 4, p++) {
              const v = m[p]
              if (v & (v - 1)) { croisements++; continue } // ≥ 2 couleurs : un croisement
              hors = fnv(fnv(fnv(fnv(hors, p), px[i]), px[i + 1]), px[i + 2])
            }
          }
        }
        let masque = 0x811c9dc5
        if (cc === null) for (const k of cles) for (const v of window.__masques.get(k)) masque = fnv(masque, v)
        return { emp, nTuiles, hors: hors >>> 0, croisements, masque: masque >>> 0 }
      }, [c, c === null ? -1 : couleurs.indexOf(c)])
      out.passes[c ?? 'tout'] = { ok, ...r }
      out.tuiles = Math.max(out.tuiles, r.nTuiles)
    }
    await page.evaluate(() => { for (const x of window.__encre.strokes) x.previewSplit = false })
    return out
  } finally {
    if (s.erreurs.length > 0) j.note(`D · ${base} : erreurs de page ${s.erreurs.slice(0, 3).join(' | ')}`)
    fermetureVoulue()
    await fermerBorne(s)
  }
}

async function phaseD(j) {
  if (TEMOIN === null) {
    j.nonJoue('phase D · ?seed=100000 en vue lointaine', 'ENCRE_URL_TEMOIN absent — servir le build SANS le correctif et passer son URL')
    return
  }
  const t = await semisLointain(TEMOIN, j)
  const p = await semisLointain(BASE, j)
  const pretOk = t.ok && p.ok && Object.values(t.passes).every((x) => x.ok) && Object.values(p.passes).every((x) => x.ok)
  j.cas('prémisse · D · semis ×0,04 en champ lointain, chaque passe couverte', `${t.couleurs.length + 1} passes × 2 builds`, `témoin ${t.tuiles} tuiles, testé ${p.tuiles} tuiles, ${JSON.stringify(t.couleurs)}`, pretOk && t.tuiles > 0 && t.tuiles === p.tuiles)
  for (const c of t.couleurs) {
    const a = t.passes[c].emp
    const b = p.passes[c].emp
    const cles = Object.keys(a)
    const diff = cles.filter((k) => a[k] !== b[k])
    j.cas(`(12) A31 · semis lointain, couleur ${c} seule : chaque texel identique au témoin`, `${cles.length}/${cles.length} tuiles identiques`,
      `${cles.length - diff.length}/${cles.length}${diff.length ? ' · ≠ ' + diff.slice(0, 4).join(', ') : ''}`, diff.length === 0 && cles.length > 0 && Object.keys(b).length === cles.length)
  }
  const tt = t.passes.tout
  const pt = p.passes.tout
  j.cas('(12) A31 · semis lointain : même masque de croisements (la géométrie est la même)', 'empreintes égales', `${tt.masque} vs ${pt.masque}`, tt.masque === pt.masque)
  j.cas('(12) A31 · semis lointain complet : identique au témoin HORS croisements', 'empreinte hors croisements égale',
    `${tt.hors} vs ${pt.hors} · ${tt.croisements} texels de croisement (témoin) / ${pt.croisements} (testé)`, tt.hors === pt.hors && tt.croisements === pt.croisements)
  const diffTout = Object.keys(tt.emp).filter((k) => tt.emp[k] !== pt.emp[k]).length
  j.note(`D · passe complète : ${diffTout}/${Object.keys(tt.emp).length} tuile(s) diffèrent en entier — attendu là où deux couleurs se croisent (l'ordre y est désormais celui des chunks, phase C)`)
  // CONTRE-PREUVE : deux couleurs différentes ne donnent pas la même empreinte.
  const c0 = t.couleurs[0]
  const c1 = t.couleurs[1]
  const k0 = Object.keys(t.passes[c0].emp).find((k) => t.passes[c0].emp[k] !== t.passes[c1].emp[k]) ?? null
  j.cas('contre-preuve · D · l’empreinte confond deux passes de couleurs différentes', 'toutes les tuiles identiques', k0 === null ? 'identiques' : `tuile ${k0} différente`, k0 === null, { contrePreuve: true })
}

/* ───────────────────────── phase E : une tuile lourde d'une seule couleur ───────────────────────── */

/** Traits de la tuile lourde : 76 points chacun (pas d'échantillonnage de la
 * façade = taille / 2 = 1 u, cf. `api/chemin.ts`), donc 75 quads. */
const LOURD_N = Number(process.env.PEINTURE_LOURD_N ?? 20000)
/** UN lot du lot unique : 65 532 sommets × (8 + 4 + 4 octets — le grain et la
 * profondeur d'A32 partagent un `unorm16x2` depuis A44, garde A32 R1 ; 18 avec le
 * tampon de profondeur à part) + 98 298 index Uint16 — le plafond du critère (13). */
const LOT_OCTETS = 65532 * 16 + (65532 / 4) * 6 * 2

async function tuileLourde(base, dpr, j) {
  const s = await ouvrir({ base, query: '?seed=1', w: W, h: H, dpr, init: instrumenter, initArg: null })
  const fermetureVoulue = garderOuvert(s)
  try {
    const { page } = s
    await instrumenterCuisson(page)
    await pose(page, 5e5, 5e5, 1) // posés HORS de la vue : aucune cuisson pendant l'envoi
    // Tous dans [10, 245]² : la tuile (0, 0) au niveau 0 (512 u) comme au niveau 1
    // (256 u, DPR 2). Une seule couleur : l'ordre ne peut rien y changer.
    const r = mulberry32(3)
    const tous = []
    for (let i = 0; i < LOURD_N; i++) {
      const x = 10 + r() * 160
      const y = 10 + r() * 235
      tous.push({ d: `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 75).toFixed(1)} ${y.toFixed(1)}`, brosse: 'tech', taille: 2, couleur: '#2b4c7e', opacite: 1 })
    }
    for (let i = 0; i < tous.length; i += LOT) {
      const rr = await appeler(page, 'dessin.chemins', { cadre: CADRE, chemins: tous.slice(i, i + LOT) })
      if (!rr.ok) throw new Error(`tuile lourde (lot ${i / LOT}) : ${JSON.stringify(rr.erreur)}`)
    }
    const doc = await page.evaluate(() => {
      let traits = 0
      let quads = 0
      for (const x of window.__encre.strokes) {
        if (x.deleted || x.originX > 300 || x.originY > 300) continue
        traits++
        quads += Math.max(1, x.points.length / 3 - 1)
      }
      return { traits, quads, dpr: window.devicePixelRatio }
    })
    await dodo(1500)
    const tasRepos = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? -1)
    await page.evaluate(() => { window.__cuisson.tasPic = 0; window.__encre.perf() })
    await echantillonnerImages(page)
    const t1 = Date.now()
    await pose(page, 128, 128, 1)
    const ok = await page.waitForFunction(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete, null, { timeout: 180000 }).then(() => true, () => false)
    const tCouv = (Date.now() - t1) / 1000
    const images = await arreterImages(page)
    const perfCuisson = await page.evaluate(() => window.__encre.perf())
    await dodo(1500)
    const tasApres = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? -1)
    const cu = await page.evaluate(() => ({ ...window.__cuisson, parTuile: window.__cuisson.parTuile.slice(), longs: window.__cuisson.longs.slice() }))
    // L'empreinte des tuiles cuites (texels), par clef.
    const emp = await page.evaluate(() => {
      const T = window.__encre.tiles
      const out = {}
      for (const k of [...T.tiles.keys()].sort()) {
        const { pixels: px } = window.__encre.app.renderer.extract.pixels(T.tiles.get(k).texture)
        let h = 0x811c9dc5
        for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 0x01000193)
        out[k] = h >>> 0
      }
      return out
    })
    const cpLots = await page.evaluate(() => window.__octetsTenus({ byColor: new Map([['#000000', { pos: new Float32Array(1 << 18), idx: new Uint32Array(0) }]]) }) - window.__octetsTenus(null))
    return { dpr, doc, ok, tCouv, images, perfCuisson, cu, emp, tasRepos, tasApres, cpLots }
  } finally {
    if (s.erreurs.length > 0) j.note(`E · ${base} · DPR ${dpr} : erreurs de page ${s.erreurs.slice(0, 3).join(' | ')}`)
    fermetureVoulue()
    await fermerBorne(s)
  }
}

const resumeLourd = (x) => {
  const Mo = (o) => (o / 1048576).toFixed(o < 10 * 1048576 ? 2 : 0)
  return `couverture ${x.ok ? `${x.tCouv.toFixed(1)} s` : 'incomplète'} · ${x.cu.appels} appels, ${x.cu.ms.toFixed(0)} ms · passes par tuile ${JSON.stringify(x.cu.parTuile)} · ` +
    `pire appel avec rendu ${x.cu.pireRendu.toFixed(1)} ms, sans rendu ${x.cu.pireQuads.toFixed(1)} ms · pic des lots tenus ${Mo(x.cu.lotsPic)} Mo · ` +
    `tas ${Mo(x.tasRepos)} → pic ${Mo(x.cu.tasPic)} → ${Mo(x.tasApres)} Mo · images ${JSON.stringify(x.images)} · maxima par image ${JSON.stringify(x.perfCuisson)} · ` +
    `appels > 16 ms (${x.cu.longs.length}) : ${x.cu.longs.slice(0, 8).join(' ; ')}`
}

async function phaseE(j) {
  for (const dpr of [1, 2]) {
    const p = await tuileLourde(BASE, dpr, j)
    j.cas(`prémisse · E · DPR ${dpr} : ${LOURD_N} traits × 75 quads dans une tuile, champ lointain couvert`, `≥ ${LOURD_N} traits, ≥ ${LOURD_N * 75} quads, DPR ${dpr}, couverture`,
      `${JSON.stringify(p.doc)} · couverture ${p.ok}`, p.ok && p.doc.traits >= LOURD_N && p.doc.quads >= LOURD_N * 75 && p.doc.dpr === dpr)
    j.note(`E · DPR ${dpr} · testé : ${resumeLourd(p)}`)
    j.cas(`(13) A31 · DPR ${dpr} · tuile lourde : le pic des lots de cuisson tenus ne dépasse pas UN lot`, `≤ ${(LOT_OCTETS / 1048576).toFixed(2)} Mo`,
      `${(p.cu.lotsPic / 1048576).toFixed(2)} Mo`, p.cu.lotsPic <= LOT_OCTETS)
    if (dpr === 1) {
      // CONTRE-PREUVES : l'instrument voit un lot par couleur d'1 Mo ; l'empreinte
      // distingue la tuile lourde d'une tuile vide.
      j.cas('contre-preuve · E · le relevé des lots est aveugle à un lot par couleur d’1 Mo', '0 octet', `${p.cpLots} octets`, p.cpLots === 0, { contrePreuve: true })
      const vide = Object.keys(p.emp).find((k) => !k.endsWith(':0:0'))
      const lourde = Object.keys(p.emp).find((k) => k.endsWith(':0:0'))
      j.cas('contre-preuve · E · l’empreinte confond la tuile lourde et une tuile vide', 'égales', `${lourde} ${p.emp[lourde]} · ${vide} ${p.emp[vide]}`,
        lourde !== undefined && vide !== undefined && p.emp[lourde] === p.emp[vide], { contrePreuve: true })
    }
    if (TEMOIN === null) {
      j.nonJoue(`(14) A31 · DPR ${dpr} · tuile lourde identique au témoin au texel`, 'ENCRE_URL_TEMOIN absent')
      continue
    }
    const t = await tuileLourde(TEMOIN, dpr, j)
    j.note(`E · DPR ${dpr} · témoin : ${resumeLourd(t)}`)
    const cles = Object.keys(t.emp)
    const diff = cles.filter((k) => t.emp[k] !== p.emp[k])
    j.cas(`(14) A31 · DPR ${dpr} · tuile lourde identique au témoin au texel (une couleur, traits coupés entre lots compris)`, `${cles.length}/${cles.length} tuiles identiques`,
      `${cles.length - diff.length}/${cles.length}${diff.length ? ' · ≠ ' + diff.slice(0, 4).join(', ') : ''} · clefs testé ${Object.keys(p.emp).length}`,
      t.ok && cles.length > 0 && diff.length === 0 && Object.keys(p.emp).length === cles.length)
  }
}

/** `PEINTURE_PHASES=A`, `B`, `C`, `D` ou `E` (ou une combinaison) pour n'en jouer
 * qu'une partie (mise au point) ; défaut : les cinq. */
const PHASES = process.env.PEINTURE_PHASES ?? 'ABCDE'
await jouer(`banc:peinture-dense — ${BASE}${TEMOIN ? ` (témoin ${TEMOIN})` : ''}`, async (j) => {
  if (PHASES.includes('A')) await phaseA(j)
  else j.nonJoue('phase A · parité au pixel avec le témoin', `PEINTURE_PHASES=${PHASES}`)
  if (PHASES.includes('B')) await phaseB(j)
  else j.nonJoue('phase B · peinture dense', `PEINTURE_PHASES=${PHASES}`)
  if (PHASES.includes('C')) await phaseC(j)
  else j.nonJoue('phase C · ordre dans la vue lointaine', `PEINTURE_PHASES=${PHASES}`)
  if (PHASES.includes('D')) await phaseD(j)
  else j.nonJoue('phase D · ?seed=100000 en vue lointaine', `PEINTURE_PHASES=${PHASES}`)
  if (PHASES.includes('E')) await phaseE(j)
  else j.nonJoue('phase E · tuile lourde d’une seule couleur', `PEINTURE_PHASES=${PHASES}`)
})
// Un `browser.close()` resté pendu (cf. `fermerBorne`) garde la connexion, donc
// le processus, en vie APRÈS le verdict (leçon n°168) : on sort sur le code rendu.
process.exit(process.exitCode ?? 0)
