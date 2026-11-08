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
 *
 * ═══ A97b — LE RENDU ═══
 *
 *  R1/R2 en assertions pleines (le rendu des voisins est livré).
 *  R3. FRÈRES : plonger (étage A), dessiner, remonter, PANNER de plus d'un pas
 *      d'ancre, replonger (étage frère B), dézoomer dans B : le cercle de A se
 *      voit, à la place et à l'échelle que la vue voisine lui donne (centre et
 *      rayon à ≤ 3 px).
 *  R4. LE TRAIT VIF NAÎT DANS LE NŒUD DE LA CAMÉRA : tracé dans B pendant que A
 *      est rendu, il est de B (jamais d'un voisin).
 *  D.  FRÈRE DENSE (garde A97b) : 3 600 aplats verts dans un étage frère, dans la
 *      vue — `farMode` reste faux (il ne lit que la chaîne), le frère est écarté,
 *      compté et CACHÉ (0 px) ; des aplats magenta de B posés HORS VUE se montent
 *      au pan qui les amène (0 → 100 au document, à leur place au pixel).
 *      Contre-preuves : la densité lue sur tous les nœuds visibles (le montage
 *      tombe) ; les écartés non cachés (le vert revient, chunké seulement).
 *  L.  LEGACY EN farMode PROFOND (garde A97b passe 3) : la chaîne devient dense
 *      alors qu'un voisin a ses meshes montés ; à la passe qui bascule (grille pas
 *      encore couvrante), ils ne sont pas gardés — 0 px à l'export. Contre-preuve :
 *      les écartés non cachés.
 *  F.  PERF : sur une planche DENSE sans nœud (`?seed=100000`), le pire
 *      `refreshVisible` d'un pan de 60 frames, relevé et COMPARÉ au témoin
 *      (`ENCRE_URL_TEMOIN`) — mesure déclarée.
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
/** R1/R2 : assertions pleines depuis A97b (le rendu des voisins). */
const DETTE = undefined

const cercle = (cx, cy, R, n = 96) => {
  const p = []
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2.08
    p.push([cx + R * Math.cos(a), cy + R * Math.sin(a), 0.5])
  }
  return p
}

/** L'ENCRE de la vue, relevée sur l'EXPORT (le document seul, sans interface) :
 * pixels d'ENCRE (somme < 600 ; le papier en vaut ~732 — l'antialiasing d'un
 * trait fin et l'opacité d'un calque comptent), leur nombre, leur boîte, et le rayon moyen
 * autour du centre de la boîte. Grille de 2 px. */
async function encre(page, xa = 60, xb = W, filtre = 'somme') {
  return page.evaluate(async ([w, h, xa, filtre]) => {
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
      for (let x = xa; x < w; x += 2) {
        const p = E.exportPixel(x, y)
        // `filtre` (cas D) : une encre de COULEUR DÉDIÉE, à marge large du papier.
        // Le seuil de somme (< 600) compte du papier : celui d'un étage zoomé tombe
        // à ~560 (mesuré, garde A97b passe 2). Le papier est NEUTRE (g − r ≈ −2,
        // b − g ≈ −5) ; `vert` = #00b400, `magenta` = #ff00ff, saturés : même à
        // 30 % mêlés au papier par l'anticrénelage, l'écart dépasse 60.
        const garde =
          filtre === 'vert' ? p[1] - p[0] > 60 && p[1] - p[2] > 60
            : filtre === 'magenta' ? p[0] - p[1] > 60 && p[2] - p[1] > 60
              : p[0] + p[1] + p[2] < 600
        if (garde) {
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
  }, [xb, H, xa, filtre])
}
/** L'encre VERTE à l'ÉCRAN (capture de la page, pas l'export) — pour ce que la
 * VUE garde pendant une cuisson : depuis A99 a2-1 (garde B2), l'export d'une vue
 * d'étage dense passe par le chemin NON dense, il ne dit plus ce que l'écran garde. */
async function vertEcran(page) {
  const png = await page.screenshot({ type: 'png', clip: { x: 60, y: 50, width: W - 60, height: H - 50 } })
  return page.evaluate(async ([src]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, img.width, img.height).data
    let n = 0
    for (let y = 0; y < img.height; y += 2) for (let x = 0; x < img.width; x += 2) {
      const i = (y * img.width + x) * 4
      if (d[i + 1] - d[i] > 60 && d[i + 1] - d[i + 2] > 60) n++
    }
    return { n }
  }, [png.toString('base64')])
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
  // `A97_MODE=legacy` : le moteur par meshes individuels (`?legacy=1`, n°27)
  const mode = process.env.A97_MODE === 'legacy' ? '&legacy=1' : ''
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query: '?seed=1' + mode })
  try {
    await frame(page, 6)
    await reglerTaille(page, 10)
    // `A97_MODE=composite` : un calque NEUF à 70 % (le chemin composite, n°27)
    if (process.env.A97_MODE === 'composite') {
      await page.evaluate(() => {
        const E = window.__encre
        E.layerHooks.onAdd()
        E.layers.setOpacity(E.layers.activeId, 0.7)
      })
      await frame(page, 4)
    }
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
    // R3 — FRÈRES : plonger, dessiner, remonter, panner de plus que l'ancre,
    // replonger — puis dézoomer DANS le frère (l'hystérésis le garde)
    await page.evaluate(() => window.__encre.teleporter(0, 2345.678, -456.25, 5e9))
    await frame(page, 10)
    await dodo(200)
    // un trait ÉPAIS : vu ×0,07, il garde ~2 px de large (et reste sombre à 70 %
    // d'opacité de calque, en composite)
    await reglerTaille(page, 30)
    await geste(cdp, cercle(640, 430, 300), { type: 'mouse' })
    await frame(page, 6)
    await reglerTaille(page, 10)
    const a5 = await page.evaluate(() => {
      const E = window.__encre
      const c = E.camera
      const S = E.strokes
      const t = c.table.get(c.node)
      return { nd: c.node, o: [t.ox, t.oy], trait: S.length - 1, ndTrait: S[S.length - 1].nd ?? 0, centre: c.ecranVersNoeud(640, 430, c.node) ? [c.ptX, c.ptY] : null, zoom: (c.poserVue(c.node), c.vueZoom) }
    })
    // remonter, puis panner d'UN pas de la grille d'ancre (2⁻²⁰ : 4 096 unités de
    // l'étage), replonger — l'ancre du frère tombe un pas à droite de celle de A
    await page.evaluate(() => window.__encre.teleporter(0, 2345.678, -456.25, 2e8))
    await frame(page, 8)
    await page.evaluate(([x, y]) => window.__encre.teleporter(0, x, y, 5e9), [a5.o[0] + 2 ** -20, a5.o[1]])
    await frame(page, 10)
    await dodo(200)
    // ×0,07 : le zoom local du frère reste au-dessus de 2⁻⁴ (l'hystérésis le garde)
    await zoomer(page, 0.07)
    const b5 = await page.evaluate((ndA) => {
      const E = window.__encre
      const c = E.camera
      const t = c.table.get(c.node)
      return { nd: c.node, parent: t?.parent, o: t ? [t.ox, t.oy] : null, zoom: (c.poserVue(c.node), c.vueZoom), visibles: E.noeudsVisibles(), vueA: E.vueVoisin(ndA) }
    }, a5.nd)
    const e5 = await encre(page)
    // l'attendu, par la vue voisine : le centre du cercle de A à l'écran, et son
    // rayon à l'échelle du zoom de A vu d'ici
    const att = b5.vueA === null || a5.centre === null ? null : {
      cx: 640 + (a5.centre[0] - b5.vueA.x) * b5.vueA.zoom,
      cy: 400 + (a5.centre[1] - b5.vueA.y) * b5.vueA.zoom,
      r: 300 * (b5.vueA.zoom / a5.zoom),
    }
    j.cas('R3 · prémisse : replongé dans un FRÈRE (même parent, autre ancre), dézoomé dans lui ; l’étage du cercle est un voisin visible',
      'frère · A visible', { A: a5.nd, B: b5.nd, parent: b5.parent, visibles: b5.visibles, attendu: att },
      b5.nd !== a5.nd && b5.parent === 0 && b5.visibles.includes(a5.nd) && att !== null && att.r > 10 && att.r < 300 && att.cx > 60 && att.cx < 1220)
    j.cas('R3 · FRÈRES : depuis le frère, le cercle de l’étage voisin se VOIT, à la place et à l’échelle de la vue voisine (centre et rayon à ≤ 3 px)',
      'encre · centre · rayon', { encre: e5, attendu: att },
      e5 !== null && att !== null && e5.n >= 20 && Math.abs(e5.cx - att.cx) <= 3 && Math.abs(e5.cy - att.cy) <= 3 && Math.abs(e5.r - att.r) <= 3)
    // R4 — le TRAIT VIF naît dans le nœud de la CAMÉRA, jamais dans un voisin rendu
    await geste(cdp, [[300, 650, 0.5], [340, 660, 0.5], [380, 650, 0.5]], { type: 'mouse' })
    await frame(page, 6)
    const nd4 = await page.evaluate(() => { const S = window.__encre.strokes; return S[S.length - 1].nd ?? 0 })
    j.cas('R4 · un trait tracé dans le frère pendant que l’étage voisin est rendu NAÎT dans le nœud de la caméra', `nœud ${b5.nd}`, `nœud ${nd4}`, nd4 === b5.nd)
    const regime = await page.evaluate(() => { const st = window.__encre.state(); return { composite: st.composite, farMode: st.farMode } })
    j.note(`mode ${process.env.A97_MODE ?? 'direct'} · régime ${JSON.stringify(regime)}`)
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
  // D — FRÈRE DENSE (garde A97b, bloquant ; refait à la passe 2) : un étage A de
  // 3 600 aplats VERTS, un frère B d'où ils sont dans la vue. `farMode` ne lit que
  // la chaîne : il reste FAUX, l'étage dense est ÉCARTÉ (compté) et CACHÉ. Les
  // objets de B sont posés HORS VUE (jamais montés) et c'est le PAN qui les amène :
  // leur montage passe par la file de `refreshVisible`, pas par `endStroke`.
  // Trois passes : aucune contre-preuve ; B1(a), la densité lue sur TOUS les nœuds
  // visibles (le bloquant de la garde : plus rien de B ne se monte) ; les écartés
  // NON cachés (le fragment d'une visite passée — chunké seulement : le legacy
  // démonte à l'époque, rien d'une visite passée n'y survit).
  const enLegacy = process.env.A97_MODE === 'legacy'
  for (const cp of ['aucune', 'densite', 'ecartes']) {
    if (cp === 'ecartes' && enLegacy) {
      j.note('CP · D « écartés non cachés » : sans objet en legacy (les meshes d’un voisin écarté sont démontés à l’époque)')
      continue
    }
    const sd = await ouvrir({ base: URL_TESTE, w: W, h: H, query: '?seed=1' + mode })
    try {
      const p = sd.page
      await frame(p, 6)
      if (process.env.A97_MODE === 'composite') {
        await p.evaluate(() => {
          const E = window.__encre
          E.layerHooks.onAdd()
          E.layers.setOpacity(E.layers.activeId, 0.7)
        })
        await frame(p, 4)
      }
      await p.evaluate(() => window.__encre.teleporter(0, 3456.789, 123.25, 5e9))
      await frame(p, 10)
      const a = await p.evaluate(() => {
        const E = window.__encre
        const c = E.camera
        const t = c.table.get(c.node)
        return { nd: c.node, o: [t.ox, t.oy] }
      })
      // les aplats de A, autour de x = 3 800 unités de A (dans la vue de B, plus bas) :
      // 1,4 unité au pas de 1,6 — un bloc presque PLEIN, vert saturé (marge du détecteur)
      await p.evaluate((ndA) => window.__encre.teleporter(ndA, 3800, 0, 1.164), a.nd)
      await frame(p, 6)
      const poses = await p.evaluate(() => {
        let ok = 0
        for (let k = 0; k < 3600; k++) {
          const x = (k % 60) * 1.6 - 48
          const y = Math.floor(k / 60) * 1.6 - 48
          if (window.__encre.poserAplat({ anneaux: [x, y, x + 1.4, y, x + 1.4, y + 1.4, x, y + 1.4], couleur: '#00b400', ici: true }).ok) ok++
        }
        return ok
      })
      // le frère B, un pas d'ancre à droite ; la vue y couvre les aplats de A
      await p.evaluate(([x, y]) => window.__encre.teleporter(0, x, y, 5e9), [a.o[0] + 2 ** -20, a.o[1]])
      await frame(p, 10)
      const ndB0 = await p.evaluate(() => window.__encre.camera.node)
      await p.evaluate((n) => window.__encre.teleporter(n, -300, 0, 1.164), ndB0)
      await frame(p, 8)
      // LES OBJETS DE B, HORS VUE : 10 × 10 aplats MAGENTA de 4 px au pas de 5, à
      // +780…+830 px à droite du centre (la vue s'arrête à +640, sa marge de
      // requête à +672)
      const nB = await p.evaluate(() => {
        let ok = 0
        for (let k = 0; k < 100; k++) {
          const x = 780 + (k % 10) * 5
          const y = -25 + Math.floor(k / 10) * 5
          if (window.__encre.poserAplat({ anneaux: [x, y, x + 4, y, x + 4, y + 4, x, y + 4], couleur: '#ff00ff', ici: true }).ok) ok++
        }
        return ok
      })
      // UN DOCUMENT FROID : tout objet posé est enrôlé (monté) à sa naissance, et
      // un chunk ne se démonte pas — « jamais monté » ne s'obtient qu'au
      // CHARGEMENT. Aller-retour .encre (exporter, réimporter) : nœuds, `nd` et
      // calques voyagent, rien n'est monté (sonde du 08/11 : 0 → 10 au pan).
      const b64 = await p.evaluate(async () => { await window.__encre.encreExporter(false); return window.__encre.encreOctets() })
      const imp = await p.evaluate(async (b) => (await window.__encre.encreImporter(b)).ok === true, b64)
      await frame(p, 10)
      const doc = await p.evaluate(() => {
        const S = window.__encre.strokes.filter((s) => !s.deleted)
        const idsB = S.filter((s) => s.color === '#ff00ff').map((s) => s.id)
        const ndA = [...new Set(S.filter((s) => s.color === '#00b400').map((s) => s.nd ?? 0))]
        const ndB = [...new Set(S.filter((s) => s.color === '#ff00ff').map((s) => s.nd ?? 0))]
        return { idsB, ndA, ndB }
      })
      const ndA = doc.ndA.length === 1 ? doc.ndA[0] : -1
      const ndB = doc.ndB.length === 1 ? doc.ndB[0] : -1
      const idsB = doc.idsB
      // PRÉMISSE de « 0 px » plus bas : vus depuis A, les aplats sont BIEN là.
      // ⚠️ ZOOMÉ ×20 sur le bloc (une PARTIE dans la vue, < MAX_MOUNTED) : vu en
      // entier depuis A, l'étage dense passe en `farMode` et les tuiles ne cuisent
      // que la racine — l'écran est VIDE, au NU comme au patch (constat A99, hors
      // A97b). C'est AUSSI cette visite qui laisse à A des chunks cuits : le
      // fragment que la contre-preuve « écartés non cachés » doit faire voir.
      await p.evaluate((n) => window.__encre.teleporter(n, 3800, 0, 1.164), ndA)
      await frame(p, 6)
      await p.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 20))
      await frame(p, 10)
      await dodo(200)
      const eA = await encre(p, 60, W, 'vert')
      const farA = await p.evaluate(() => window.__encre.voisinsMontes().farMode)
      // retour dans B : le bloc magenta est HORS VUE, jamais monté depuis le chargement
      await p.evaluate((n) => window.__encre.teleporter(n, -300, 0, 1.164), ndB)
      await frame(p, 8)
      if (cp === 'densite') await p.evaluate(() => window.__encre.a97Sabotage({ densiteVoisins: true }))
      if (cp === 'ecartes') await p.evaluate(() => window.__encre.a97Sabotage({ ecartesVisibles: true }))
      try {
        await frame(p, 6)
        const montesAvant = await p.evaluate((ids) => ids.filter((id) => window.__encre.a97Monte(id)).length, idsB)
        // LE PAN qui les amène : 10 × 40 px (le bloc de B arrive vers x ≈ 1 045, celui
        // de A part vers x ≈ 240 — encore dans la vue, donc encore voisin visible)
        for (let i = 0; i < 10; i++) {
          await p.evaluate(() => window.__encre.camera.panDirect(40, 0))
          await frame(p, 2)
        }
        await frame(p, 10)
        await dodo(300) // le fondu d'apparition : des ms RÉELLES (n°47)
        const montesApres = await p.evaluate((ids) => ids.filter((id) => window.__encre.a97Monte(id)).length, idsB)
        const etat = await p.evaluate(() => {
          const E = window.__encre
          return { node: E.camera.node, voisins: E.voisinsMontes(), visibles: E.noeudsVisibles() }
        })
        const eB = await encre(p, 60, W, 'magenta')
        // le PAPIER de cette vue, lu sur l'export qu'`encre` vient de faire (un coin
        // vide) : la marge des détecteurs se lit contre lui
        const papier = await p.evaluate(() => Array.from(window.__encre.exportPixel(70, 60)))
        const eA2 = await encre(p, 60, W, 'vert')
        const details = { A: ndA, B: ndB, poses, nB, imp, montesAvant, montesApres, etat, papier, magentaB: eB, vertA: eA2 }
        // LES PRÉMISSES, jugées À PART (garde passe 3, b1) : une contre-preuve ne
        // « tombe » que prémisses TENUES et oracle FAUX — une prémisse ratée est un KO
        // de prémisse, jamais une contre-preuve tombée.
        // - le décor : 3 600 aplats de A, 100 de B, l'aller-retour .encre, deux nœuds
        //   distincts, la caméra dans B, et le bloc de B JAMAIS monté avant le pan ;
        // - la visite de A : vue partielle hors `farMode`, encre verte relevée.
        const premDecor = poses === 3600 && nB === 100 && imp && idsB.length === 100 && ndB > 0 && ndA > 0 && ndA !== ndB && etat.node === ndB && montesAvant === 0
        const premVisite = farA === false && eA !== null && eA.n > 500
        const tag = cp === 'aucune' ? '' : ` (sous la CP « ${cp} »)`
        j.cas(`prémisse · D${tag} : décor posé, document FROID (0 monté avant le pan), caméra dans B`,
          '3 600 + 100 posés · import ok · nœuds A ≠ B · 0 monté', { A: ndA, B: ndB, poses, nB, imp, montesAvant, node: etat.node }, premDecor)
        j.cas(`prémisse · D${tag} : vus depuis A (×20, hors farMode), les aplats verts sont là`,
          'farMode faux · vert > 500 px', { farA, depuisA: eA }, premVisite)
        // L'ORACLE DU MONTAGE AU PAN : 100 montés après (au DOCUMENT, n°48), ET
        // l'encre magenta à sa place (au pixel)
        const oracleMonte = montesApres === 100 && eB !== null && eB.n > 100 && Math.abs(eB.cx - 1045) <= 8 && Math.abs(eB.cy - 400) <= 8
        // L'ORACLE DU CACHÉ : 0 px vert depuis B
        const oracleCache = eA2 !== null && eA2.n === 0
        if (cp === 'aucune') {
          j.cas('D · un FRÈRE DENSE (3 600 aplats) dans la vue : farMode reste FAUX, le frère est ÉCARTÉ et compté, et les objets de B posés HORS VUE se MONTENT au pan qui les amène',
            'farMode faux · ≥ 1 voisin écarté · 100 montés après le pan · magenta à (1 045, 400) ± 8 px', details,
            premDecor && oracleMonte && etat.voisins.farMode === false && etat.voisins.nonMontes >= 1 && etat.visibles.includes(ndA))
          j.cas('D · l’étage dense ÉCARTÉ est CACHÉ, de la même façon dans les trois modes : 0 px vert depuis B (vus depuis A juste avant) — dette A97-dense',
            'depuis B : 0 px vert', { depuisB: eA2, voisins: etat.voisins, papier }, premVisite && oracleCache && etat.voisins.nonMontes >= 1)
        } else if (cp === 'densite') {
          // farMode relevé À PART (note) : c'est le MÉCANISME de la régression, pas l'oracle
          j.note(`CP · D densité : farMode ${etat.voisins.farMode} (attendu vrai sous la régression) · montés après le pan ${montesApres} · magenta ${eB?.n ?? null} px`)
          j.cas('CP · D (B1 a) : la densité lue sur TOUS les nœuds visibles — l’oracle « les objets de B se montent au pan » doit tomber',
            '100 montés · magenta à sa place', details, oracleMonte, { contrePreuve: true })
        } else {
          j.cas('CP · D : les écartés NON cachés — l’oracle « 0 px vert depuis B » doit tomber (les chunks de la visite passée)',
            '0 px vert depuis B', { depuisB: eA2, voisins: etat.voisins }, oracleCache, { contrePreuve: true })
        }
      } finally {
        if (cp !== 'aucune') await p.evaluate(() => window.__encre.a97Sabotage({}))
      }
    } finally {
      await sd.fermer()
    }
  }
  // L — LEGACY EN `farMode` PROFOND (garde A97b passe 3, b2) : la CHAÎNE devient
  // dense (3 600 aplats dans B, posés d'un coup) alors qu'un voisin A, dans la vue,
  // a ses meshes MONTÉS. À la passe qui bascule, la grille des tuiles ne couvre pas
  // encore (elle était inactive : `coverageComplete` faux jusqu'aux fondus de
  // 150 ms réelles), et la branche dense GARDE les meshes montés — sauf ceux d'un
  // voisin écarté (tous les voisins, en `farMode`). Mesuré à l'ÉCRAN (capture de
  // la page) : depuis A99 a2-1, l'export d'une vue d'étage dense prend le chemin
  // NON dense et ne dit plus ce que la vue garde pendant la cuisson.
  // Contre-preuve : les écartés NON cachés (leurs meshes restent gardés, en vert).
  if (!enLegacy) {
    j.note('L · legacy en farMode profond : sans objet hors legacy (les champs de chunks d’un écarté sont cachés par `noeudsEcartes`, cas D)')
  } else {
    for (const cp of ['aucune', 'ecartes']) {
      const sl = await ouvrir({ base: URL_TESTE, w: W, h: H, query: '?seed=1' + mode })
      try {
        const p = sl.page
        await frame(p, 6)
        await p.evaluate(() => window.__encre.teleporter(0, 3456.789, 123.25, 5e9))
        await frame(p, 10)
        const a = await p.evaluate(() => {
          const c = window.__encre.camera
          const t = c.table.get(c.node)
          return { nd: c.node, o: [t.ox, t.oy] }
        })
        await p.evaluate((n) => window.__encre.teleporter(n, 3800, 0, 1.164), a.nd)
        await frame(p, 6)
        // A : un bloc VERT (200 aplats, ~37 × 19 px) — un voisin léger, donc MONTÉ depuis B
        const idsA = await p.evaluate(() => {
          const ids = []
          for (let k = 0; k < 200; k++) {
            const x = (k % 20) * 1.6
            const y = Math.floor(k / 20) * 1.6
            const r = window.__encre.poserAplat({ anneaux: [x, y, x + 1.4, y, x + 1.4, y + 1.4, x, y + 1.4], couleur: '#00b400', ici: true })
            if (r.ok) ids.push(r.id)
          }
          return ids
        })
        await p.evaluate(([x, y]) => window.__encre.teleporter(0, x, y, 5e9), [a.o[0] + 2 ** -20, a.o[1]])
        await frame(p, 10)
        const ndB = await p.evaluate(() => window.__encre.camera.node)
        await p.evaluate((n) => window.__encre.teleporter(n, -300, 0, 1.164), ndB)
        await frame(p, 12)
        await dodo(200)
        const avant = await p.evaluate((ids) => {
          const E = window.__encre
          return { montesA: ids.filter((id) => E.a97Monte(id)).length, voisins: E.voisinsMontes(), visibles: E.noeudsVisibles() }
        }, idsA)
        const vertAvant = await vertEcran(p)
        if (cp === 'ecartes') await p.evaluate(() => window.__encre.a97Sabotage({ ecartesVisibles: true }))
        try {
          // LA CHAÎNE DEVIENT DENSE : 3 600 aplats MAGENTA dans B, à droite du bloc de A
          const nB = await p.evaluate(() => {
            let ok = 0
            for (let k = 0; k < 3600; k++) {
              const x = 300 + (k % 60) * 1.6
              const y = -48 + Math.floor(k / 60) * 1.6
              if (window.__encre.poserAplat({ anneaux: [x, y, x + 1.4, y, x + 1.4, y + 1.4, x, y + 1.4], couleur: '#ff00ff', ici: true }).ok) ok++
            }
            return ok
          })
          await frame(p, 1) // LA passe qui bascule — la grille ne couvre pas encore
          const apres = await p.evaluate((ids) => {
            const E = window.__encre
            return { montesA: ids.filter((id) => E.a97Monte(id)).length, voisins: E.voisinsMontes() }
          }, idsA)
          const vertApres = await vertEcran(p)
          const tag = cp === 'aucune' ? '' : ' (sous la CP « ecartes »)'
          const prem = idsA.length === 200 && nB === 3600 && avant.montesA === 200 && avant.voisins.farMode === false && avant.visibles.includes(a.nd) &&
            vertAvant !== null && vertAvant.n > 60 && apres.voisins.farMode === true
          j.cas(`prémisse · L${tag} : le voisin A MONTÉ et visible avant, puis la chaîne B dense (farMode vrai)`,
            '200 montés · vert > 60 px · puis farMode vrai', { A: a.nd, B: ndB, avant, vertAvant, nB, farApres: apres.voisins.farMode }, prem)
          const oracle = vertApres !== null && vertApres.n === 0
          if (cp === 'aucune') {
            j.cas('L · legacy, farMode profond, grille pas encore couvrante : les meshes du voisin ÉCARTÉ ne sont PAS gardés — 0 px vert à l’écran',
              '0 px vert · meshes de A démontés', { vertApres, montesA: apres.montesA, voisins: apres.voisins }, oracle && apres.montesA === 0)
          } else {
            j.cas('CP · L : les écartés NON cachés — l’oracle « 0 px vert » doit tomber (les meshes gardés pendant la cuisson)',
              '0 px vert', { vertApres, montesA: apres.montesA, voisins: apres.voisins }, oracle, { contrePreuve: true })
          }
        } finally {
          if (cp !== 'aucune') await p.evaluate(() => window.__encre.a97Sabotage({}))
        }
      } finally {
        await sl.fermer()
      }
    }
  }
  // F — LA PERF de `refreshVisible` sur une planche DENSE SANS nœud : le pire d'un
  // pan de 60 frames, patch et témoin, trois passes chacun (la médiane des pires)
  const pireRefresh = async (base) => {
    const s1 = await ouvrir({ base, w: W, h: H, query: '?seed=100000' })
    try {
      await frame(s1.page, 20)
      const r = []
      for (let k = 0; k < 3; k++) {
        r.push(await s1.page.evaluate(async () => {
          const E = window.__encre
          E.perf()
          for (let i = 0; i < 60; i++) {
            E.camera.panBy(7, 3)
            await new Promise((ok) => requestAnimationFrame(ok))
          }
          return E.perf().refresh
        }))
      }
      r.sort((a, b) => a - b)
      return r[1]
    } finally {
      await s1.fermer()
    }
  }
  const fP = await pireRefresh(URL_TESTE)
  const fT = process.env.ENCRE_URL_TEMOIN ? await pireRefresh(process.env.ENCRE_URL_TEMOIN) : null
  j.note(`⚑ DÉCLARÉ · F · pire refreshVisible d'un pan de 60 frames, planche de 100 000 traits sans nœud (médiane de 3 passes) : patch ${fP.toFixed(2)} ms${fT === null ? '' : ` · témoin ${fT.toFixed(2)} ms`}`)
})
