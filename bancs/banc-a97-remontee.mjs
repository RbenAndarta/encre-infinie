/**
 * BANC A97 — CE QUI EST NÉ DANS UN ÉTAGE NE DISPARAÎT PAS À LA REMONTÉE.
 *
 * ═══ LE DÉFAUT ═══
 *
 * Un trait tracé dans un ÉTAGE (nœud descendant) près de son plancher — l'étage
 * est gardé jusqu'à un zoom local de 2⁻⁴ par l'hystérésis (zoom-profond.md §6.3) —
 * disparaît d'un coup au dézoom qui fait remonter la caméra au nœud parent :
 * `noeudsActifs()` rend la caméra et ses ANCÊTRES, jamais ses descendants, et la
 * table §6.5 supposait l'encre plus profonde « ≤ 2⁻ᴱ de l'écran » vue d'en haut.
 * Mesuré (banc:colordrop V3) : un cercle de 88 px → 0 px d'encre.
 *
 * ═══ CE QU'IL MESURE (headless, l'EXPORT de la vue : le document seul) ═══
 *
 *  R1. Plongée à ×5·10⁹ (étage 1), dézoom à ×3·10⁸ (l'étage tient), un cercle au
 *      stylet (rayon 110 px) : né dans l'étage. Dézoom ×0,8 : la caméra remonte à
 *      la racine — l'encre est toujours là, à la même place, à l'échelle ×0,8
 *      (pixels d'encre ×0,8 ± 25 %, centre à ≤ 3 px, rayon ×0,8 à ≤ 3 px).
 *  R2. PAS DE CLIGNOTEMENT : des crans de molette (×1/1,3 puis ×1,3) qui
 *      traversent la remontée PUIS la re-descente — à chaque cran, l'encre se voit
 *      (rayon attendu à ≤ 3 px) ; la caméra a bien changé de nœud dans la série.
 *  CP. Le même oracle sur la même pose, le trait annulé (⌘Z) : il DOIT tomber.
 *
 * ═══ A97a — LA PLOMBERIE (aucun consommateur encore) ═══
 *
 *  P0. SANS NŒUD (planche dense `?seed=100000`) : `noeudsVisibles()` = [0], et son
 *      coût par appel (le cas courant ne doit rien payer).
 *  P1. ENFANT : remonté à la racine, l'étage du cercle est un VOISIN visible, et
 *      sa vue (`poserVueVoisin`) place le centre du cercle où l'écran le montrait
 *      (à ≤ 0,01 px).
 *  P2. FRÈRE : replongé à une ancre voisine (un pas de grille 2⁻²⁰), au zoom local
 *      10⁶ : l'ancien étage est un voisin visible, et sa vue tombe sur la valeur
 *      EXACTE (rationnels dyadiques en BigInt) à ≤ 10⁻³ px — contre-preuve : la
 *      composition naïve « remonter puis redescendre » en f64 s'en écarte de plus
 *      d'un pixel.
 *  P3. FRÈRE AU BORD (garde A97a) : ancre |o| ~ 10³, zoom local 2²⁰ — la boîte de
 *      l'étage voisin 10 px dedans → retenu, 10 px au-delà de la marge de 32 px →
 *      écarté (le tri se fait
 *      dans le repère de la caméra, pas dans celui du parent).
 * Tant qu'A97b n'est pas livré, R1 et R2 sont des ROUGES CONNUS (`dette: 'A97'`).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ node bancs/banc-a97-remontee.mjs
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:a97-remontee — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
/** R1/R2 : rouges connus tant que le rendu des voisins (A97b) n'est pas livré —
 * `A97_LIVRE=1` les rend assertions pleines. */
const DETTE = process.env.A97_LIVRE === '1' ? undefined : { dette: 'A97' }

const cercle = (cx, cy, R, n = 96) => {
  const p = []
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2.08
    p.push([cx + R * Math.cos(a), cy + R * Math.sin(a), 0.5])
  }
  return p
}

/** L'ENCRE de la vue, relevée sur l'EXPORT (le document seul, sans interface) :
 * pixels sombres (somme < 300), leur nombre, leur boîte, et le rayon moyen
 * autour du centre de la boîte. Grille de 2 px. */
async function encre(page) {
  return page.evaluate(async ([w, h]) => {
    const E = window.__encre
    const d = { cadre: 'vue', taille: 1, format: 'png', fond: true, qualite: 0.92, telecharger: false }
    const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
    if (!b.ok) return null
    let n = 0
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    const pts = []
    for (let y = 50; y < h; y += 2) {
      for (let x = 60; x < w; x += 2) {
        const p = E.exportPixel(x, y)
        if (p[0] + p[1] + p[2] < 300) {
          n++
          pts.push(x, y)
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          if (y > y1) y1 = y
        }
      }
    }
    if (n === 0) return { n, cx: null, cy: null, r: null }
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    let r = 0
    for (let i = 0; i < pts.length; i += 2) r += Math.hypot(pts[i] - cx, pts[i + 1] - cy)
    return { n, cx, cy, r: r / n }
  }, [W, H])
}
const cam = (page) => page.evaluate(() => {
  const e = window.__encre.etageCam()
  return { node: e.node, zoom: e.zoomTotal }
})
async function zoomer(page, f) {
  await page.evaluate((k) => window.__encre.camera.zoomAtDirect(640, 430, k), f)
  await frame(page, 6)
  await dodo(150)
}

await jouer('banc:a97-remontee — une encre née dans un étage reste visible à la remontée', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query: '?seed=1' })
  try {
    await frame(page, 6)
    await reglerTaille(page, 10)
    // R1 — la plongée, l'hystérésis, le trait né dans l'étage
    await page.evaluate(() => window.__encre.teleporter(0, 7777.5, 1111.25, 2e9))
    await frame(page, 8)
    await zoomer(page, 2.5)
    await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 430, 3e8 / window.__encre.camera.zoom))
    await frame(page, 8)
    await dodo(300)
    const c0 = await cam(page)
    await geste(cdp, cercle(640, 430, 110), { type: 'mouse' })
    await frame(page, 6)
    await dodo(300)
    const nd = await page.evaluate(() => { const S = window.__encre.strokes; return S[S.length - 1].nd ?? 0 })
    const e0 = await encre(page)
    // le point visé (640, 430), en unités de l'étage : P1 le reprojettera
    const centreNoeud = await page.evaluate((n) => {
      const c = window.__encre.camera
      return c.ecranVersNoeud(640, 430, n) ? [c.ptX, c.ptY] : null
    }, nd)
    j.cas('R1 · prémisse : la caméra est dans un ÉTAGE à ×3·10⁸ (hystérésis), le cercle y est né, et il se voit', 'caméra ≠ 0 · trait ≠ 0 · encre',
      { camera: c0, trait: nd, encre: e0 }, c0.node !== 0 && nd === c0.node && e0 !== null && e0.n > 200)
    await zoomer(page, 0.8)
    const c1 = await cam(page)
    const e1 = await encre(page)
    const attendu = e0?.r == null ? null : e0.r * 0.8
    const ok1 = (e) => e !== null && e.n > 0 && e0 !== null && e.n >= 0.6 * e0.n && e.n <= 1.05 * e0.n &&
      Math.abs(e.cx - e0.cx) <= 3 && Math.abs(e.cy - e0.cy) <= 3 && Math.abs(e.r - attendu) <= 3
    j.cas('R1 · prémisse : le dézoom ×0,8 fait REMONTER la caméra à la racine', 'caméra 0', c1, c1.node === 0)
    j.cas('R1 · après la remontée, le cercle se voit TOUJOURS, à la même place, à l’échelle ×0,8 (encre ×0,8 ± 25 %, centre et rayon à ≤ 3 px)',
      'visible · centre · rayon ×0,8', { avant: e0, apres: e1, rayonAttendu: attendu }, ok1(e1), DETTE)
    // P1 — ENFANT : l'étage du cercle, vu de la racine, est un VOISIN visible ;
    // sa vue place le centre du cercle où l'écran le montrait (le dézoom ×0,8 s'est
    // fait autour de (640, 430), qui n'a pas bougé)
    const vis1 = await page.evaluate(() => window.__encre.noeudsVisibles())
    const v1 = await page.evaluate((n) => window.__encre.vueVoisin(n), nd)
    const proj = v1 === null || centreNoeud === null ? null : [640 + (centreNoeud[0] - v1.x) * v1.zoom, 400 + (centreNoeud[1] - v1.y) * v1.zoom]
    j.cas('P1 · ENFANT : remonté à la racine, l’étage du cercle est un nœud VISIBLE, et sa vue (poserVueVoisin) place le point visé en (640, 430) à ≤ 0,01 px',
      `[0, ${nd}] · (640, 430)`, { visibles: vis1, vue: v1, projete: proj },
      vis1.length === 2 && vis1[0] === 0 && vis1[1] === nd && proj !== null && Math.abs(proj[0] - 640) <= 0.01 && Math.abs(proj[1] - 430) <= 0.01)
    // CP — le trait annulé : le même oracle, à la même pose, doit tomber
    await page.evaluate(() => document.activeElement?.blur())
    await page.keyboard.press('Meta+z')
    await frame(page, 6)
    const ecp = await encre(page)
    j.cas('CP · le même oracle, le trait ANNULÉ (⌘Z), à la même pose', 'visible', ecp, ok1(ecp), { contrePreuve: true })
    await page.keyboard.press('Meta+Shift+z')
    await frame(page, 6)
    // R2 — pas de clignotement : des crans qui traversent la remontée puis la
    // re-descente ; l'échelle attendue suit le zoom TOTAL
    const z0 = (await cam(page)).zoom
    const serie = []
    const crans = [...Array(4).fill(1 / 1.3), ...Array(16).fill(1.3)]
    for (const f of crans) {
      await zoomer(page, f)
      const c = await cam(page)
      const e = await encre(page)
      const rAtt = e0?.r == null ? null : e0.r * 0.8 * (c.zoom / z0)
      const visible = rAtt !== null && rAtt > 6 && rAtt < 380
      serie.push({ node: c.node, zoom: +c.zoom.toExponential(3), n: e?.n ?? null, r: e?.r == null ? null : +e.r.toFixed(1), rAtt: rAtt == null ? null : +rAtt.toFixed(1), ok: !visible || (e !== null && e.n > 0 && Math.abs(e.r - rAtt) <= Math.max(3, 0.03 * rAtt)) })
    }
    const noeuds = new Set(serie.map((s) => s.node))
    j.cas('R2 · prémisse : la série traverse la remontée ET la re-descente (au moins deux nœuds)', '≥ 2 nœuds', [...noeuds], noeuds.size >= 2)
    j.cas('R2 · à CHAQUE cran, l’encre se voit à l’échelle attendue — aucun clignotement à la bascule, dans un sens comme dans l’autre',
      'tous les crans', serie.filter((s) => !s.ok).length === 0 ? `${serie.length} crans` : serie, serie.every((s) => s.ok), DETTE)
    // P2 — FRÈRE : replonger à un pas de grille de l'ancre (2⁻²⁰ unité de racine)
    // fait naître un nœud SŒUR ; au zoom local 10⁶, l'étage du cercle reste un voisin
    // visible, et sa vue tombe sur la valeur EXACTE
    const o1 = await page.evaluate((n) => { const t = window.__encre.camera.table.get(n); return [t.ox, t.oy] }, nd)
    await page.evaluate(([x, y]) => window.__encre.teleporter(0, x, y, 5e9), [o1[0] + 2 ** -20, o1[1]])
    await frame(page, 10)
    await dodo(300)
    // autour d'un point QUELCONQUE : la caméra quitte l'ancre (une position de
    // nœud non dyadique — sinon « remonter puis redescendre » serait exact aussi)
    await page.evaluate(() => window.__encre.camera.zoomAtDirect(568.7, 346.3, 1e6))
    await frame(page, 10)
    await dodo(300)
    const p2 = await page.evaluate((n) => {
      const c = window.__encre.camera
      const t = c.table.get(c.node)
      // la caméra dans SON nœud (unités locales, zoom local)
      c.poserVue(c.node)
      const cam = [c.vueX, c.vueY]
      const zoom = c.vueZoom
      return { node: c.node, parent: t?.parent, o: t ? [t.ox, t.oy] : null, cam, zoom, visibles: window.__encre.noeudsVisibles(), vue: window.__encre.vueVoisin(n) }
    }, nd)
    // l'EXACT, en rationnels dyadiques : (o2 − o1)·2³² + cam
    const dyad = (v) => {
      // v = m · 2^e exactement (v fini) : BigInt à l'échelle 2^300 (les grandeurs
      // d'ici ont des exposants bien au-dessus de −300 : rien n'est tronqué)
      const buf = new DataView(new ArrayBuffer(8))
      buf.setFloat64(0, v)
      const bits = buf.getBigUint64(0)
      const sign = bits >> 63n ? -1n : 1n
      const ex = Number((bits >> 52n) & 0x7ffn)
      let m = bits & ((1n << 52n) - 1n)
      let e
      if (ex === 0) e = -1074
      else { m |= 1n << 52n; e = ex - 1075 }
      const d = e + 300
      return sign * (d >= 0 ? m << BigInt(d) : m >> BigInt(-d))
    }
    const exactX = p2.o === null ? null : (dyad(p2.o[0]) - dyad(o1[0])) * (1n << 32n) + dyad(p2.cam[0])
    const enPx = (big, f) => Number(big - dyad(f)) / 2 ** 300
    const errVoisin = exactX === null || p2.vue === null ? Infinity : Math.abs(enPx(exactX, p2.vue.x)) * p2.zoom
    const naif = p2.o === null ? null : ((p2.o[0] + p2.cam[0] * 2 ** -32) - o1[0]) * 2 ** 32
    const errNaif = naif === null || exactX === null ? Infinity : Math.abs(enPx(exactX, naif)) * p2.zoom
    j.cas('P2 · FRÈRE : replongé à un pas de grille, au zoom local 10⁶ — l’étage du cercle est un nœud VISIBLE, et sa vue est l’EXACTE à ≤ 10⁻³ px',
      'frère · visible · ≤ 10⁻³ px', { noeud: p2.node, parent: p2.parent, visibles: p2.visibles, zoomLocal: p2.zoom, vue: p2.vue, erreurPx: errVoisin },
      p2.node !== nd && p2.node !== 0 && p2.parent === 0 && p2.visibles.includes(nd) && errVoisin <= 1e-3)
    // la composition naïve est RELEVÉE (elle dépend de la grandeur des origines :
    // près de l'origine de la racine, rebasée, elle tient) ; la CONTRE-PREUVE de
    // l'oracle est la vue NON convertie (celle du nœud de la caméra, prise pour
    // celle du voisin) — l'oracle doit la refuser
    j.note(`P2 · origines ${JSON.stringify({ o1, o2: p2.o })} · composition naïve : ${errNaif.toExponential(2)} px`)
    const errBrute = exactX === null ? Infinity : Math.abs(enPx(exactX, p2.cam[0])) * p2.zoom
    j.cas('CP · P2 : l’oracle « exacte à ≤ 10⁻³ px » appliqué à la vue NON convertie (celle du nœud de la caméra)', '≤ 10⁻³ px',
      { erreurPx: errBrute }, errBrute <= 1e-3, { contrePreuve: true })
    // P3 — LE TRI DES FRÈRES AU BORD (garde A97a, mineur 1) : une ancre |o| ~ 10³
    // (pas de rebasage), un frère au zoom local 2²⁰ — où l'ulp du PARENT vaut des
    // centaines de px. La boîte d'encre de l'étage A posée à 10 px DEDANS le bord
    // gauche de la vue → retenu ; à 10 px DEHORS → écarté. Les deux, au pixel.
    await page.evaluate(() => window.__encre.teleporter(0, 1234.5678, 987.25, 5e9))
    await frame(page, 10)
    await dodo(200)
    await geste(cdp, [[600, 400, 0.5], [620, 400, 0.5], [640, 400, 0.5], [660, 400, 0.5], [680, 400, 0.5]], { type: 'mouse' })
    await frame(page, 6)
    const a3 = await page.evaluate(() => {
      const c = window.__encre.camera
      const t = c.table.get(c.node)
      return { nd: c.node, o: [t.ox, t.oy], boite: window.__encre.boiteNoeud(c.node) }
    })
    await page.evaluate(([x, y]) => window.__encre.teleporter(0, x, y, 5e9), [a3.o[0] + 2 ** -20, a3.o[1]])
    await frame(page, 10)
    await dodo(200)
    const b3 = await page.evaluate(() => {
      const c = window.__encre.camera
      const t = c.table.get(c.node)
      return { nd: c.node, parent: t?.parent, o: t ? [t.ox, t.oy] : null }
    })
    const z3 = 2 ** 20
    // le bord DROIT de la boîte de A, en unités de B (la différence exacte)
    const x1B = (a3.o[0] - b3.o[0]) * 2 ** 32 + a3.boite[2]
    const yB = (a3.boite[1] + a3.boite[3]) / 2
    const essai3 = async (px) => {
      // le bord gauche de la vue (x = 0) à `px` px du bord de la boîte (> 0 : la
      // boîte entre de `px` px dans la vue)
      await page.evaluate(([n, x, y, z]) => window.__encre.teleporter(n, x, y, z), [b3.nd, x1B - px / z3 + 640 / z3, yB, z3])
      await frame(page, 4)
      return page.evaluate(() => {
        const c = window.__encre.camera
        c.poserVue(c.node)
        return { node: c.node, zoom: c.vueZoom, visibles: window.__encre.noeudsVisibles() }
      })
    }
    const dedans = await essai3(10)
    // (le tri garde la MARGE de 32 px de `refreshVisible` : « dehors », c'est
    // 10 px au-delà de la marge)
    const dehors = await essai3(-42)
    j.cas('P3 · FRÈRE AU BORD, ancre |o| ~ 10³, zoom local 2²⁰ : la boîte de l’étage voisin 10 px DEDANS → retenu, 10 px au-delà de la marge de 32 px → écarté',
      'dedans retenu · dehors écarté', { ancres: [a3.o, b3.o], noeuds: [a3.nd, b3.nd], dedans, dehors },
      b3.parent === 0 && b3.nd !== a3.nd && Math.abs(a3.o[0]) > 500 && dedans.node === b3.nd && Math.abs(dedans.zoom - z3) < 1e-6 * z3 &&
        dedans.visibles.includes(a3.nd) && !dehors.visibles.includes(a3.nd))
    j.cas('console sans erreur', '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
  } finally {
    await fermer()
  }
  // P0 — SANS NŒUD, sur une planche DENSE : le cas courant ne paie rien
  const s0 = await ouvrir({ base: URL_TESTE, w: W, h: H, query: '?seed=100000' })
  try {
    await frame(s0.page, 10)
    const p0 = await s0.page.evaluate(() => {
      const E = window.__encre
      const v = E.noeudsVisibles()
      const N = 100000
      const t0 = performance.now()
      for (let i = 0; i < N; i++) E.noeudsVisibles()
      return { visibles: v, nsParAppel: ((performance.now() - t0) / N) * 1e6, table: E.camera.table.taille }
    })
    j.cas('P0 · sans nœud (planche de 100 000 traits) : noeudsVisibles() = [0], et l’appel coûte moins d’une microseconde (copie comprise, sonde incluse)',
      '[0] · < 1 000 ns', p0, p0.visibles.length === 1 && p0.visibles[0] === 0 && p0.table === 1 && p0.nsParAppel < 1000)
  } finally {
    await s0.fermer()
  }
})
