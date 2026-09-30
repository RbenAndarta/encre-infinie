/**
 * BANC DU MODÈLE DE COUVERTURE (moteur de brosses, tranche D1 — la règle des
 * passages CONTINUE, `docs/moteur-brosses/spec.md` § 6 ter, amendement 1).
 *
 * ═══ CE QU'IL PROUVE ═══
 *
 * Le spike D0′ (`spike-d0-couverture`, 91b4bc5) décidait « même passage ou
 * non » par un SEUIL sur l'écart d'abscisse Δu : dans le creux d'un virage
 * serré, la chaîne des passages se coupait d'un pixel à l'autre et M sautait
 * (ΔM jusqu'à 0,185 sur le zigzag de référence, grossi ×8) — l'ENCOCHE. D1
 * remplace le seuil par le CREUX au joint (`couverture`, modele.ts) : aucune
 * décision discrète sur u, et une contribution de couverture nulle équivaut à
 * son absence.
 *
 *  (G) |∇M| BORNÉ PAR LE PROFIL LUI-MÊME, PARTOUT : entre deux pixels voisins,
 *      |ΔM| ≤ Σⱼ |Δaⱼ| + Σⱼ |Δgⱼ| + 10⁻⁹, où aⱼ est la couverture propre de
 *      l'élément j et gⱼ celle de son joint d'entrée — les seules grandeurs
 *      d'où M est tiré, chacune de dérivée partielle ≤ 1 (cf. l'en-tête de
 *      `couverture`). Une marche du modèle la viole ; le gradient du profil,
 *      jamais. Joué sur la vue ×8 de l'encoche (le recadrage du banc du spike),
 *      sur l'arbre ET sur le modèle du spike : CONTRE-PREUVE, le spike doit y
 *      tomber.
 *  (S) UN SEUL PASSAGE = LE MAX, AU BIT PRÈS : sur un trait qui ne revient pas
 *      sur lui-même (droite, arc large), l'arbre rend le M du spike à 10⁻¹²
 *      près — la règle continue ne change rien là où le spike avait raison.
 *  (B) BORNES : max aⱼ ≤ M ≤ min(1, plafond) en tout pixel échantillonné.
 *  (Z) NUL = ABSENT : un élément dont le pixel est à ρ = 1 exactement (a = 0)
 *      rend le même M que le même trait privé de cet élément.
 *  (L) LA LIGNE CENTRALE DU TRAIT DOUX EST CELLE DU RUBAN : `ligneCentraleDans`
 *      (tessellate.ts, le troisième exemplaire des expressions de mise en place)
 *      rend AU BIT la ligne de `centerlineFor` (le deuxième, celui de l'export
 *      SVG), sur des gestes et des options variés — détail, verrou d'épaisseur,
 *      ligne exacte, contour fermé, rayon baké.
 *
 * Sorties : images oracle arbre / spike / écart de la vue ×8 dans
 * `bancs/sorties/couverture/` (PNG), pour l'œil.
 *
 *     npm run banc:couverture            (Node seul, aucun navigateur)
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'
import { jouer } from './harnais.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const SPIKE = process.env.BANC_SPIKE ?? '91b4bc5'
const SORTIES = join(RACINE, 'bancs/sorties/couverture')

/* ───────────── le modèle de l'arbre et celui du spike, dans Node ───────────── */

async function bâtir() {
  const tmp = mkdtempSync(join(tmpdir(), 'banc-couverture-'))
  mkdirSync(join(tmp, 'spike'), { recursive: true })
  for (const f of ['modele.ts', 'oracle.ts']) {
    const src = execFileSync('git', ['show', `${SPIKE}:src/couverture/${f}`], { cwd: RACINE, encoding: 'utf8', maxBuffer: 1 << 24 })
    writeFileSync(join(tmp, 'spike', f), src)
  }
  const esbuild = await import('esbuild')
  const M = {}
  await esbuild.build({
    entryPoints: [join(RACINE, 'src/tessellate.ts')], bundle: true, format: 'esm', platform: 'node',
    outfile: join(tmp, 'tessellate.mjs'), logLevel: 'warning', absWorkingDir: RACINE,
    nodePaths: [join(RACINE, '..', '..', '..', 'node_modules'), join(RACINE, 'node_modules')],
  })
  M.tess = await import(join(tmp, 'tessellate.mjs'))
  for (const [nom, entree] of [['arbre', join(RACINE, 'src/couverture/oracle.ts')], ['spike', join(tmp, 'spike/oracle.ts')]]) {
    // L'oracle ré-exporte ce qu'il faut du modèle ; on expose aussi le modèle.
    const pont = join(tmp, `${nom}-pont.ts`)
    const dossier = dirname(entree)
    writeFileSync(pont, `export * from '${join(dossier, 'oracle')}'\nexport * from '${join(dossier, 'modele')}'\n`)
    await esbuild.build({
      entryPoints: [pont], bundle: true, format: 'esm', platform: 'node',
      outfile: join(tmp, `${nom}.mjs`), logLevel: 'warning', absWorkingDir: RACINE,
    })
    M[nom] = await import(join(tmp, `${nom}.mjs`))
  }
  return M
}

/* ───────────────────────────── outils ───────────────────────────── */

function png(w, h, rgba) {
  const brut = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    brut[y * (w * 4 + 1)] = 0
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(brut, y * (w * 4 + 1) + 1)
  }
  const crcT = new Int32Array(256).map((_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c
  })
  const crc = (b) => {
    let c = -1
    for (const o of b) c = crcT[(c ^ o) & 255] ^ (c >>> 8)
    return (c ^ -1) >>> 0
  }
  const bloc = (type, data) => {
    const t = Buffer.from(type, 'ascii')
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const c = Buffer.alloc(4)
    c.writeUInt32BE(crc(Buffer.concat([t, data])))
    return Buffer.concat([len, t, data, c])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(brut)), bloc('IEND', Buffer.alloc(0))])
}

/** Le zigzag de référence décimé à la vue `(zoom, cx, cy)` — le cadrage EXACT
 * de `exactitudeZigzag` du spike (repère local centré sur la vue, en f64). */
function zigzagVue(Mod, zoom, cx, cy) {
  const z = Mod.zigzagReference()
  const pixel = 1 / zoom
  const n = z.ligne.n
  const xs = new Float64Array(n)
  const ys = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    xs[i] = z.ligne.x[i] - cx
    ys[i] = z.ligne.y[i] - cy
  }
  // Le zigzag de référence : rayon de base 46 px, soit un diamètre nominal de 92.
  const el = Mod.decimer({ n, x: xs, y: ys, r: z.ligne.r, o: z.ligne.o }, Mod.tolerancesPour(pixel, 92), Mod.nouveauxElements())
  return { el, rendu: z.rendu, pixel, z }
}

/** Couverture propre de chaque élément (a) et de chaque joint d'entrée (g) —
 * les grandeurs d'où M est tiré, pour la borne (G). Forme de `couverture`. */
function composantes(el, x, y, pixel, durete, sortieA, sortieG) {
  const tolJoint = 2 * (el.corde ?? 0)
  const d = el.d
  for (let j = 0; j < el.n; j++) {
    const b = j * 9
    const wx = x - d[b], wy = y - d[b + 1]
    const dx = d[b + 2], dy = d[b + 3], r0 = d[b + 4], dr = d[b + 5]
    const wd = wx * dx + wy * dy
    const den = r0 * (dx * dx + dy * dy) + dr * wd
    let t = den > 0 ? (r0 * wd + dr * (wx * wx + wy * wy)) / den : dr > 0 ? 1 : 0
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const r = r0 + t * dr
    const qx = wx - t * dx, qy = wy - t * dy
    const rho = Math.sqrt(qx * qx + qy * qy) / r
    const lisse = (e0, v) => {
      let s = (v - e0) / (1 - e0)
      s = s < 0 ? 0 : s > 1 ? 1 : s
      return s * s * (3 - 2 * s)
    }
    const o = d[b + 6] + t * (d[b + 7] - d[b + 6])
    sortieA[j] = rho < 1 ? o * (1 - lisse(Math.min(durete, 1 - pixel / r), rho)) : 0
    const rhoJ = (Math.sqrt(wx * wx + wy * wy) - tolJoint) / r0
    sortieG[j] = rhoJ < 1 ? d[b + 6] * (1 - lisse(Math.min(durete, 1 - pixel / r0), rhoJ)) : 0
  }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU MODÈLE DE COUVERTURE — règle des passages continue (D1)', async (j) => {
  const M = await bâtir()
  mkdirSync(SORTIES, { recursive: true })

  /* — (G) la vue ×8 de l'encoche : le recadrage du banc du spike (420, 762) — */
  const ZOOM = 8
  const W = 480
  const H = 400
  // Le centre du cadrage du spike, (420, 762) px de l'image de référence : la
  // fenêtre de 480 × 400 px d'écran y couvre 60 × 50 px de dessin.
  const CX = 420
  const CY = 762
  const bilanG = {}
  for (const nom of ['arbre', 'spike']) {
    const Mod = M[nom]
    const { el: tout, rendu, pixel, z } = zigzagVue(Mod, ZOOM, CX, CY)
    // Les seuls éléments qui PEUVENT atteindre la vue (capsule gonflée d'un
    // pixel) — en gardant leurs INDICES, dont dépend la règle des passages : un
    // élément hors de portée n'est jamais une contribution, M est inchangé.
    const idx = []
    const bx = (W / 2 + 1) * pixel
    const by = (H / 2 + 1) * pixel
    for (let k = 0; k < tout.n; k++) {
      const b = k * 9
      const r = Math.max(tout.d[b + 4], tout.d[b + 4] + tout.d[b + 5])
      const x0 = Math.min(tout.d[b], tout.d[b] + tout.d[b + 2]) - r
      const x1 = Math.max(tout.d[b], tout.d[b] + tout.d[b + 2]) + r
      const y0 = Math.min(tout.d[b + 1], tout.d[b + 1] + tout.d[b + 3]) - r
      const y1 = Math.max(tout.d[b + 1], tout.d[b + 1] + tout.d[b + 3]) + r
      if (x1 >= -bx && x0 <= bx && y1 >= -by && y0 <= by) idx.push(k)
    }
    // Sous-ensemble compact pour les composantes (les indices d'origine ne
    // servent qu'à `couverture`).
    const el = { n: idx.length, d: new Float64Array(idx.length * 9), corde: tout.corde }
    idx.forEach((k, q) => el.d.set(tout.d.subarray(k * 9, k * 9 + 9), q * 9))
    const img = new Float64Array(W * H)
    const n = el.n
    // Deux rangées de composantes (a, g) glissantes : la vue entière pèserait
    // W × H × n flottants.
    let rangA = new Float64Array(W * n), rangG = new Float64Array(W * n)
    let precA = new Float64Array(W * n), precG = new Float64Array(W * n)
    const a = new Float64Array(n)
    const g = new Float64Array(n)
    let pireExces = -Infinity
    let pireSaut = 0
    let lieu = null
    const borne = (A1, G1, o1, A2, G2, o2) => {
      let s = 1e-9
      for (let k = 0; k < n; k++) s += Math.abs(A1[o1 + k] - A2[o2 + k]) + Math.abs(G1[o1 + k] - G2[o2 + k])
      return s
    }
    const juger = (dM, b, px, py) => {
      if (dM > pireSaut) pireSaut = dM
      if (dM - b > pireExces) {
        pireExces = dM - b
        lieu = { px: [px, py], dM: +dM.toFixed(4), borne: +b.toFixed(4) }
      }
    }
    for (let py = 0; py < H; py++) {
      const y = (-H / 2 + py + 0.5) * pixel
      for (let px = 0; px < W; px++) {
        const x = (-W / 2 + px + 0.5) * pixel
        img[py * W + px] = Mod.couverture(tout, idx, 0, idx.length, x, y, pixel, rendu)
        composantes(el, x, y, pixel, rendu.durete, a, g)
        rangA.set(a, px * n)
        rangG.set(g, px * n)
        const p = py * W + px
        if (px > 0) juger(Math.abs(img[p] - img[p - 1]), borne(rangA, rangG, px * n, rangA, rangG, (px - 1) * n), px, py)
        if (py > 0) juger(Math.abs(img[p] - img[p - W]), borne(rangA, rangG, px * n, precA, precG, px * n), px, py)
      }
      ;[rangA, precA] = [precA, rangA]
      ;[rangG, precG] = [precG, rangG]
    }
    bilanG[nom] = { elements: `${idx.length}/${tout.n}`, pireSaut: +pireSaut.toFixed(4), pireExces: +pireExces.toFixed(5), lieu }
    const rgba = new Uint8ClampedArray(W * H * 4)
    for (let p = 0; p < W * H; p++) {
      const m = img[p]
      for (let c = 0; c < 3; c++) rgba[p * 4 + c] = Math.round((z.fond[c] + (z.couleur[c] - z.fond[c]) * m) * 255)
      rgba[p * 4 + 3] = 255
    }
    writeFileSync(join(SORTIES, `encoche-x8-${nom}.png`), png(W, H, rgba))
    bilanG[nom].img = img
  }
  {
    const diff = new Uint8ClampedArray(W * H * 4)
    let pire = 0
    for (let p = 0; p < W * H; p++) {
      const d = Math.abs(bilanG.arbre.img[p] - bilanG.spike.img[p])
      if (d > pire) pire = d
      const v = Math.min(255, Math.round(d * 255 * 8))
      diff[p * 4] = v
      diff[p * 4 + 1] = v
      diff[p * 4 + 2] = v
      diff[p * 4 + 3] = 255
    }
    writeFileSync(join(SORTIES, 'encoche-x8-ecart-x8.png'), png(W, H, diff))
    j.note(`vue ×8 de l'encoche : |M arbre − M spike| ≤ ${pire.toFixed(4)} (images dans bancs/sorties/couverture/)`)
    delete bilanG.arbre.img
    delete bilanG.spike.img
  }
  j.cas('(G) arbre : |ΔM| ≤ Σ|Δa| + Σ|Δg| sur la vue ×8 de l’encoche', 'excès ≤ 0', bilanG.arbre, bilanG.arbre.pireExces <= 0)
  j.cas('(G) spike D0′ : la même borne', 'excès ≤ 0', bilanG.spike, bilanG.spike.pireExces <= 0, { contrePreuve: true })

  /* — pour l'œil : le zigzag entier à ×1, arbre et spike (par les cellules) — */
  for (const nom of ['arbre', 'spike']) {
    const Mod = M[nom]
    const { el, rendu, pixel, z } = zigzagVue(Mod, 1, 700, 600)
    const Wz = 1400
    const Hz = 1200
    const clip = { x0: -Wz / 2, y0: -Hz / 2, x1: Wz / 2, y1: Hz / 2 }
    const cel = Mod.construireCellules(el, Mod.tailleCellule(el, pixel), pixel, clip)
    const rgba = new Uint8ClampedArray(Wz * Hz * 4)
    for (let py = 0; py < Hz; py++) {
      const y = -Hz / 2 + py + 0.5
      for (let px = 0; px < Wz; px++) {
        const x = -Wz / 2 + px + 0.5
        const c = Mod.celluleEn(cel, x, y)
        const m = c < 0 ? 0 : Mod.couverture(el, cel.entrees, cel.debut[c], cel.k[c], x, y, pixel, rendu)
        const p = py * Wz + px
        for (let q = 0; q < 3; q++) rgba[p * 4 + q] = Math.round((z.fond[q] + (z.couleur[q] - z.fond[q]) * m) * 255)
        rgba[p * 4 + 3] = 255
      }
    }
    writeFileSync(join(SORTIES, `zigzag-x1-${nom}.png`), png(Wz, Hz, rgba))
  }

  /* — (S) un seul passage : l'arbre ≡ le spike là où le spike avait raison — */
  const traitSimple = (forme) => {
    const n = 400
    const x = new Float64Array(n), y = new Float64Array(n), r = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1)
      if (forme === 'droite') {
        x[i] = -150 + 300 * s
        y[i] = 3 * Math.sin(4 * s)
      } else if (forme === 'arc') {
        // Arc de rayon 200 sur 90° : jamais de retour sur soi.
        const th = (Math.PI / 2) * s
        x[i] = 200 * Math.cos(th) - 100
        y[i] = 200 * Math.sin(th) - 100
      } else {
        // Arc SERRÉ : rayon 45 pour une brosse de 18 à 28, sur 150°. Le pixel du
        // centre de courbure reste hors de portée (45 > 28) : un seul passage.
        const th = ((5 * Math.PI) / 6) * s
        x[i] = 45 * Math.cos(th)
        y[i] = 45 * Math.sin(th)
      }
      r[i] = 18 + 10 * Math.sin(3 * s)
    }
    return { n, x, y, r, o: null }
  }
  for (const forme of ['droite', 'arc', 'arc serré']) {
    let pire = 0
    const rendu = { durete: 0.2, plafond: 0.9, accumulation: 0.8 }
    const renduSpike = { ...rendu, ecartPassage: 2 }
    // Les MÊMES éléments pour les deux règles (ceux de l'arbre, par blocs) : c'est
    // la règle des passages qu'on compare, pas la décimation.
    const elA = M.arbre.decimer(traitSimple(forme), M.arbre.tolerancesPour(0.5, 56))
    const elS = elA
    let graine = 7
    const alea = () => ((graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    for (let k = 0; k < 20000; k++) {
      const x = -180 + 360 * alea()
      const y = -130 + 260 * alea()
      const d = Math.abs(M.arbre.couverture(elA, null, 0, elA.n, x, y, 0.5, rendu) - M.spike.couverture(elS, null, 0, elS.n, x, y, 0.5, renduSpike))
      if (d > pire) pire = d
    }
    j.cas(`(S) ${forme} (un seul passage) : arbre ≡ spike`, '≤ 1e-12', +pire.toExponential(2), pire <= 1e-12)
  }

  /* — (L) la ligne centrale du trait doux ≡ celle du ruban (centerlineFor), au bit — */
  {
    const T = M.tess
    const geste = (k) => {
      const pts = []
      for (let i = 0; i <= 80; i++) {
        const t = i / 80
        pts.push([200 + 300 * t + 30 * Math.sin(k + 7 * t), 300 + 120 * Math.sin(3 * t + k), 0.3 + 0.6 * t])
      }
      return pts
    }
    const base = { size: 40, thinning: 0.45, streamline: 0.3, simulatePressure: false, taperStart: 0, taperEnd: 0, couverture: { durete: 0.2 } }
    const variantes = [
      base,
      { ...base, detail: 7 },
      { ...base, minRadius: 0.35, detail: 1, radiusScale: 2.5 },
      { ...base, simulatePressure: true },
      { ...base, taperStart: 30, taperEnd: 60 },
      { ...base, exactCenterline: true },
    ]
    let n = 0
    let differents = 0
    const vue = { n: 0, x: new Float32Array(0), y: new Float32Array(0), r: new Float32Array(0) }
    for (let k = 0; k < 6; k++) {
      for (const o of variantes) {
        for (const pts of [geste(k), new Float32Array(geste(k).flat())]) {
          const ref = T.centerlineFor(pts, o)
          T.ligneCentraleDans(pts, o, false, vue)
          n++
          let egal = vue.n === ref.x.length
          for (let i = 0; egal && i < vue.n; i++) {
            if (!Object.is(vue.x[i], ref.x[i]) || !Object.is(vue.y[i], ref.y[i]) || !Object.is(vue.r[i], ref.r[i])) egal = false
          }
          if (!egal) differents++
        }
      }
    }
    j.cas('(L) ligneCentraleDans ≡ centerlineFor au bit (6 gestes × 6 options × tableau/Float32Array)', `0/${n}`, `${differents}/${n}`, differents === 0 && n === 72)
    // Contre-preuve : en mode VIF, le plateau (A28) n'est pas posé — avec fuseau, la ligne DIFFÈRE sur un geste court.
    const court = geste(0).slice(0, 6)
    const ref = T.centerlineFor(court, variantes[4])
    T.ligneCentraleDans(court, variantes[4], true, vue)
    let pareil = vue.n === ref.x.length
    for (let i = 0; pareil && i < vue.n; i++) if (!Object.is(vue.r[i], ref.r[i])) pareil = false
    j.cas('(L) contre-preuve : le mode VIF (sans échantillon de plateau) rendrait la même ligne qu’un trait fini à fuseaux', 'identiques', pareil ? 'identiques' : 'différentes', pareil, { contrePreuve: true })
  }

  /* — (B) bornes, sur le zigzag ×1 échantillonné — */
  {
    const { el, rendu, pixel } = zigzagVue(M.arbre, 1, 700, 600)
    const a = new Float64Array(el.n)
    const g = new Float64Array(el.n)
    let viol = 0
    let n = 0
    let graine = 11
    const alea = () => ((graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    for (let k = 0; k < 20000; k++) {
      const x = -700 + 1400 * alea()
      const y = -600 + 1200 * alea()
      const m = M.arbre.couverture(el, null, 0, el.n, x, y, pixel, rendu)
      composantes(el, x, y, pixel, rendu.durete, a, g)
      let amax = 0
      for (let q = 0; q < el.n; q++) if (a[q] > amax) amax = a[q]
      if (m > 0) n++
      if (m < Math.min(amax, rendu.plafond) - 1e-12 || m > Math.min(1, rendu.plafond) + 1e-12) viol++
    }
    j.cas('(B) min(max aⱼ, plafond) ≤ M ≤ min(1, plafond)', '0 violation', { violations: viol, encres: n }, viol === 0 && n > 1000)
  }

  /* — (Z) nul = absent — */
  {
    // Trois éléments en ligne ; le pixel est exactement à ρ = 1 du milieu (a = 0
    // pour lui), dans la portée des deux autres par leurs capsules larges.
    const el = M.arbre.nouveauxElements(4)
    const pose = (e, x0, y0, dx, dy, r0, dr) => {
      const b = e * 9
      el.d[b] = x0; el.d[b + 1] = y0; el.d[b + 2] = dx; el.d[b + 3] = dy
      el.d[b + 4] = r0; el.d[b + 5] = dr; el.d[b + 6] = 1; el.d[b + 7] = 1; el.d[b + 8] = 0
    }
    // Une épingle : aller vers +x sur y = 0, virage vertical en x = 0, retour
    // vers −x sur y = −30. Le pixel (x, −15) est couvert par l'aller et le
    // retour (ρ = 0,75) ; le virage ne l'atteint qu'à ρ = |x| / 20.
    pose(0, -100, 0, 100, 0, 20, 0)
    pose(1, 0, 0, 0, -30, 20, 0)
    pose(2, 0, -30, -100, 0, 20, 0)
    el.n = 3
    const rendu = { durete: 0.1, plafond: 1, accumulation: 1 }
    // Le x où le virage atteint le pixel à ρ = 1 exactement, par dichotomie
    // (ρ décroît quand x remonte vers 0).
    const rhoMilieu = (x) => M.arbre.distanceNormalisee(el, 1, x, -15)
    let dans = 0
    let hors = -80
    for (let k = 0; k < 200; k++) {
      const mi = (dans + hors) / 2
      if (rhoMilieu(mi) < 1) dans = mi
      else hors = mi
    }
    // De part et d'autre de ρ = 1 : dedans le virage contribue (a → 0⁺, il
    // devient la contribution précédente du retour), dehors il est absent.
    const dedans = M.arbre.couverture(el, null, 0, 3, dans + 1e-7, -15, 0.5, rendu)
    const dehors = M.arbre.couverture(el, null, 0, 3, hors - 1e-7, -15, 0.5, rendu)
    const autreBord = M.arbre.couverture(el, [0, 2], 0, 2, dans + 1e-7, -15, 0.5, rendu)
    const x = dans
    j.cas('(Z) un élément qui entre en portée (a → 0⁺) ne fait pas sauter M', '|Δ| ≤ 1e-6',
      { rho: +rhoMilieu(x).toFixed(9), dedans, dehors, sansLui: autreBord },
      Math.abs(dedans - dehors) <= 1e-6 && Math.abs(dedans - autreBord) <= 1e-6 && dedans > 0.05)
  }
})
