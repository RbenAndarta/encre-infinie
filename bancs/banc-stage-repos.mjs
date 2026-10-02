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
 *  (T) `--temps` : le temps de frame (`ticker.update` + `gl.finish`, frames
 *      pilotées) en A/B DANS LA MÊME PAGE — A = un `clear()` forcé avant chaque
 *      frame (l'arbre d'avant), B = rien — par blocs alternés, plus le coût CPU
 *      d'UNE reconstruction. Des NOTES, jamais un verdict : un chronomètre
 *      headless (GL logiciel, horloge à 100 µs) ne dit rien du GPU de Reda.
 *
 * CONTRE-PREUVES : un `clear()` forcé à chaque frame doit faire tomber (R) ; un
 * trait laissé dans le Graphics du lasso après la désélection doit faire tomber
 * l'oracle de (P) ; le TÉMOIN (`ENCRE_URL_TEMOIN`, l'arbre d'avant) doit tomber
 * sur (R) au repos — sans témoin, ce cas est NON JOUÉ (code 3).
 *
 *     ENCRE_URL=http://localhost:52xx [ENCRE_URL_TEMOIN=…] npm run banc:stage-repos [-- --temps]
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil } from './pilote.mjs'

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
  const st = { builds: 0, causes: [] }
  window.__stageRepos = st
  const orig = sys._buildInstructions
  sys._buildInstructions = function (g, r) {
    if (g === E.app.stage.renderGroup) st.builds++
    return orig.call(this, g, r)
  }
  const oc = rg.onChildViewUpdate
  rg.onChildViewUpdate = function (c) {
    st.causes.push(c)
    return oc.call(this, c)
  }
  /**
   * LE GRAPHICS DU LASSO : le troisième en partant de la fin du `stage`
   * (`selGfx, lassoGfx, cutGfx, eraserGfx`, `main.ts` — la sonde de
   * `banc-lasso-profond`). Sa justesse est une PRÉMISSE de (P) : il porte le
   * tracé vif, plus rien après Échap.
   */
  window.__lassoDuStage = () => {
    const ch = E.app.stage.children
    return ch[ch.length - 3]
  }
})

/**
 * `n` frames PILOTÉES (ticker arrêté par l'appelant) ; rend les reconstructions
 * du groupe du stage par frame, et les causes (type@index des renderables mis à
 * jour). `forcer` = un `clear()` du Graphics du lasso avant chaque frame : le
 * comportement de l'arbre d'avant, rejoué à la main (contre-preuve).
 */
const piloter = (page, n, forcer = false) => page.evaluate(([n, forcer]) => {
  const __lasso = window.__lassoDuStage()
  const E = window.__encre
  const st = window.__stageRepos
  const par = []
  const causes = new Set()
  for (let k = 0; k < n; k++) {
    st.causes.length = 0
    if (forcer) __lasso.clear()
    const b0 = st.builds
    E.app.ticker.update((window.__t += 16.7))
    par.push(st.builds - b0)
    for (const c of st.causes) {
      const i = c.parent ? c.parent.children.indexOf(c) : -1
      causes.add(`${c.constructor?.name}${c.label ? ':' + c.label : ''}[${i}]`)
    }
  }
  return { par, causes: [...causes] }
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
      j.cas(`(R) ${d.nom} · REPOS, 30 frames pilotées`, '0 reconstruction du groupe du stage',
        `${somme(repos.par)} (causes : ${repos.causes.join(' ') || '—'})`, somme(repos.par) === 0)
      const t = await traitPilote(page, cdp)
      const avance = t.trace.slice(1)
      j.cas(`(R) ${d.nom} · TRACÉ au stylet, 20 frames`, 'posé ≤ 1 (le ruban devient visible), puis 0 tant que la pointe avance',
        `posé ${t.trace[0]} · ensuite ${somme(avance)} (causes : ${t.causes.join(' ') || '—'})`, t.trace[0] <= 1 && somme(avance) === 0)
      j.cas(`(R) ${d.nom} · RELÂCHÉ, convergence, puis repos`, 'relâché ≤ 2 sur 4 frames ; la convergence s’achève (10 frames calmes en ≤ 120) ; puis 0 sur 20',
        `relâché ${t.relache.join(',')} · convergence ${t.convergence} en ${t.enConvergence} frames · repos ${somme(t.repos)} (causes : ${t.causesRepos.join(' ') || '—'})`,
        somme(t.relache) <= 2 && t.enConvergence < 120 && somme(t.repos) === 0)
      j.cas(`(R) ${d.nom} · aucune erreur de page`, '[]', erreurs.slice(0, 2), erreurs.length === 0)
      if (d === DECORS[0]) {
        // CONTRE-PREUVE : l'arbre d'avant rejoué à la main — un `clear()` par frame.
        await arreter(page)
        let cp
        try {
          cp = await piloter(page, 30, true)
        } finally {
          await repartir(page)
        }
        j.cas('CP · `clear()` forcé à chaque frame (l’arbre d’avant) : le compteur le voit-il ?', '0 reconstruction au repos (ce serait une sonde aveugle)',
          `${somme(cp.par)} sur 30 (causes : ${cp.causes.join(' ')})`, somme(cp.par) === 0, { contrePreuve: true })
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

async function sectionT(j) {
  for (const d of DECORS) {
    const { page, cdp, fermer } = await ouvrirDecor(BASE, d)
    try {
      await arreter(page)
      let r
      try {
        r = await page.evaluate(() => {
          const __lasso = window.__lassoDuStage()
          const E = window.__encre
          const gl = E.gl
          const A = []
          const B = []
          const n = 20
          for (let b = 0; b < 8; b++) {
            // L'ordre des bras alterne d'un bloc à l'autre : pas de biais d'échauffement.
            for (const forcer of b % 2 === 0 ? [true, false] : [false, true]) {
              gl.finish()
              const t0 = performance.now()
              for (let k = 0; k < n; k++) {
                if (forcer) __lasso.clear()
                E.app.ticker.update((window.__t += 16.7))
                gl.finish()
              }
              ;(forcer ? A : B).push((performance.now() - t0) / n)
            }
          }
          // Le coût CPU d'UNE reconstruction, seule (micro, géométrie figée).
          const sys = E.app.renderer.renderGroup
          const rg = E.app.stage.renderGroup
          const t0 = performance.now()
          for (let k = 0; k < 200; k++) sys._buildInstructions(rg, E.app.renderer)
          const micro = (performance.now() - t0) / 200
          rg.structureDidChange = true
          E.app.ticker.update((window.__t += 16.7))
          return { A, B, micro }
        })
      } finally {
        await repartir(page)
      }
      // Pendant un TRACÉ : les frames alternent un `clear()` forcé / rien.
      const ev = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6 }
      await arreter(page)
      const tA = []
      const tB = []
      try {
        await cdp.send('Input.dispatchMouseEvent', { ...ev, type: 'mousePressed', x: 200, y: 600 })
        for (let k = 0; k < 60; k++) {
          await cdp.send('Input.dispatchMouseEvent', { ...ev, type: 'mouseMoved', x: 200 + k * 14, y: 600 + Math.sin(k / 4) * 60 })
          const dt = await page.evaluate((forcer) => {
            const __lasso = window.__lassoDuStage()
            const E = window.__encre
            E.gl.finish()
            const t0 = performance.now()
            if (forcer) __lasso.clear()
            E.app.ticker.update((window.__t += 16.7))
            E.gl.finish()
            return performance.now() - t0
          }, k % 2 === 0)
          ;(k % 2 === 0 ? tA : tB).push(dt)
        }
        await cdp.send('Input.dispatchMouseEvent', { ...ev, type: 'mouseReleased', buttons: 0, x: 1040, y: 600, force: 0 })
      } finally {
        await repartir(page)
      }
      // Les 2 premières frames de chaque bras sont écartées (posé : 1re
      // construction du ruban, shader, tuiles salies) ; MÉDIANE, pas moyenne —
      // une frame de 30 ms dans un bras de 28 en déplacerait la moyenne d'1 ms.
      const p = await portee(page)
      const mA = mediane(tA.slice(2))
      const mB = mediane(tB.slice(2))
      j.note(`(T) ${d.nom} [${p.renderables} renderables dans le groupe du stage] · REPOS médiane A (clear forcé = avant) ${mediane(r.A).toFixed(3)} ms · B (correctif) ${mediane(r.B).toFixed(3)} ms · Δ ${(mediane(r.A) - mediane(r.B)).toFixed(3)} ms · 1 reconstruction seule ≈ ${(r.micro * 1000).toFixed(1)} µs · TRACÉ médiane A ${mA.toFixed(3)} ms · B ${mB.toFixed(3)} ms · Δ ${(mA - mB).toFixed(3)} ms`)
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
    const ins6 = await page.evaluate(() => {
      const ch = window.__encre.app.stage.children
      return ch[ch.length - 2].context.instructions.length // cutGfx, juste après lassoGfx
    })
    const sel6 = await selection(page)
    j.cas(`${tag} 6 · LAME : tracé rouge, puis relâché`, 'rouge > 0 pendant ; après, 0 rouge, la zone hors trait identique à avant, Graphics de la lame vide, 2 morceaux sélectionnés',
      `pendant ${vif6.rouge} rouge · après Δ ${difference(avant6, apres6, HORS_TRAIT)} px, ${compter(apres6, HORS_TRAIT).rouge} rouge (hors trait), ${compter(apres6).rouge} rouge (zone) · ${ins6} instr. · sélection ${sel6}`,
      vif6.rouge > 0 && difference(avant6, apres6, HORS_TRAIT) === 0 && compter(apres6).rouge === 0 && ins6 === 0 && sel6 === 2)
    // La coupe SÉLECTIONNE les morceaux : la boîte se redessine à chaque frame
    // tant qu'elle vit (`drawSelectionBox` — source restante, nommée, hors de ce
    // correctif). On la referme pour revenir au repos.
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

/* ───────────────────────── le témoin ───────────────────────── */

async function sectionTemoin(j) {
  if (TEMOIN === null) {
    j.nonJoue('TÉMOIN · le groupe du stage est-il reconstruit au repos sur l’arbre d’avant ?',
      'ENCRE_URL_TEMOIN absent — servir l’arbre d’avant (git archive HEAD) sur un autre port et le passer')
    return
  }
  const { page, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H, base: TEMOIN })
  try {
    await frame(page, 8)
    await page.waitForTimeout(1000)
    await installer(page)
    await arreter(page)
    let r
    try {
      r = await piloter(page, 30)
    } finally {
      await repartir(page)
    }
    j.cas('TÉMOIN · REPOS, 30 frames pilotées (l’arbre d’avant DOIT tomber)', '0 reconstruction du groupe du stage',
      `${somme(r.par)} sur 30 (causes : ${r.causes.join(' ')})`, somme(r.par) === 0, { contrePreuve: true })
  } finally {
    await fermer()
  }
}

/**
 * `BANC_SECTIONS=R,P,L,W` (défaut : toutes) — le banc complet dépasse dix
 * minutes sur l'Air chargé ; chaque section se rejoue seule. R = reconstructions,
 * P = overlays en direct, L = overlays en `?legacy=1`, W = témoin. Chaque
 * section porte sa contre-preuve (R, P, L) ou EST une contre-preuve (W).
 */
const SECTIONS = (process.env.BANC_SECTIONS ?? 'R,P,L,W').split(',')

await jouer('BANC — le groupe de rendu du stage au repos (A79)', async (j) => {
  if (SECTIONS.includes('R')) await sectionR(j)
  if (SECTIONS.includes('P')) await sectionP(j, '?seed=1', '(P)')
  if (SECTIONS.includes('L')) await sectionP(j, '?seed=1&legacy=1', '(P legacy)')
  if (SECTIONS.includes('W')) await sectionTemoin(j)
  if (TEMPS) await sectionT(j)
})
