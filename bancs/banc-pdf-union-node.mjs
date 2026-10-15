/**
 * BANC DU TRANCHAGE À L'EXPORT, HORS NAVIGATEUR (B58) — le compagnon de
 * `banc:pdf-union`, sur le PRODUCTEUR de contour lui-même.
 *
 * Pourquoi un banc Node à côté du banc aux pixels : un cas que la main ne sait
 * plus fabriquer. Un morceau TRANSLUCIDE à bout coupé n'a pas de geste — la lame
 * l'épargne (mur n°4), la gomme pixel le refuse (« refus translucide ») et la
 * façade `dessin.trait` n'expose pas `capEnd` — mais il peut exister (document
 * ancien, `.encre` importé), et l'écran lui garde ses bouts RONDS (pas de
 * `netCut`). Le fichier doit les garder aussi. On le prouve ici, sur la vraie
 * chaîne `centerlineFor` → `emettreContour`, compilée depuis `src/` par esbuild.
 *
 * CE QUI EST EXIGÉ, sur un corpus de traits (droits, boucles, zigzags, crochets,
 * rayons de 0,75 à 20 px, quads tangents ou non, plans devinés ou fournis) :
 *  1. TRANSLUCIDE coupé (`netCut` faux) : `coupe` absente, et les primitives
 *     émises sont EXACTEMENT celles du même trait entier — au bit.
 *  2. OPAQUE coupé (`netCut`) : `coupe` présente ; le point situé à r/2
 *     DERRIÈRE le plan, sur l'axe de la coupe, n'est JAMAIS encré dans le fichier
 *     là où l'écran (`tessellateStroke`) le laisse PAPIER — c'est B58, l'encoche
 *     ouverte. L'oracle est l'écran et pas « jamais » : une boucle qui repasse
 *     sur son départ y met de l'encre LÉGITIME (mesuré : 93 témoins sur 432).
 *     Le sens INVERSE — l'écran encre, le fichier non — est RELEVÉ, sans verdict :
 *     c'est la dent du RACCORD d'embout (quads tangents, A38b) derrière un plan
 *     FOURNI très oblique, quand le dernier quad sort de sa laisse ; l'export
 *     n'a pas de raccords (mesuré : 1 témoin sur 432, plan à 73°, sous-points à
 *     60 px pour un rayon de 17) ; chaque polygone a une aire POSITIVE (le sens de référence de la
 *     règle non nulle) ; aucun sommet tranché n'est derrière son plan.
 *     (« Au moins un polygone » n'est PAS exigé : sous un plan DEVINÉ le disque
 *     de bout saute, et quand les sous-points sont plus espacés que le rayon,
 *     rien d'autre ne traverse le plan — mesuré sur 182 morceaux sur 360.)
 *  3. L'ERREUR du disque tranché, MESURÉE : l'écart maximal d'un côté du
 *     polygone au cercle qu'il approche, en unités de SORTIE (`× k`), doit rester
 *     sous la tolérance annoncée (`TOLERANCE_COUPE`, 0,01).
 *  4. EMBOUT PLAT (finitions d'export) : à chaque VRAI bout d'un trait à embout
 *     plat — taps d'un seul point compris —, des témoins dans les COINS du cap
 *     carré (à 0,85 r de l'axe et du bout) et AU-DELÀ de lui (à 1,15 r) sont
 *     couverts dans le fichier SI ET SEULEMENT SI les triangles de l'écran les
 *     couvrent. Avant, le fichier écrivait un bout ROND : les coins manquaient.
 *  ⊘ Contre-preuve : `saboterCoupeExport('sans-plan')` — l'exigence 2 doit
 *    tomber (le disque de bout recouvre le point derrière le plan).
 */

import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { jouer } from './harnais.mjs'

const SRC = fileURLToPath(new URL('../src/', import.meta.url))
const TOLERANCE = 0.01

const dossier = mkdtempSync(join(tmpdir(), 'pdf-union-node-'))
const sortie = join(dossier, 'producteur.mjs')
await build({
  stdin: {
    contents: "export { centerlineFor, tessellateStroke } from './tessellate'\nexport { emettreContour, saboterCoupeExport } from './vectoriel'\n",
    resolveDir: SRC,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: sortie,
  logLevel: 'warning',
})
const P = await import(pathToFileURL(sortie).href)
rmSync(dossier, { recursive: true, force: true })

/* ─────────────────────────────── le corpus ─────────────────────────────── */

let graine = 4242
const alea = () => ((graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
function forme(k, n) {
  const pts = []
  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n - 1)
    let x
    let y
    switch (k) {
      case 0: x = u * 300; y = 0; break
      case 1: x = 100 * Math.cos(u * 6.5); y = 100 * Math.sin(u * 6.5); break
      case 2: x = u * 300; y = 40 * Math.sin(u * 20); break
      // Le CROCHET : aller, demi-tour serré, retour derrière le plan de départ.
      default: {
        const s = u * 3
        if (s < 1) { x = s * 200; y = 0 } else if (s < 2) { const a = -Math.PI / 2 + (s - 1) * Math.PI; x = 200 + 40 * Math.cos(a); y = 40 + 40 * Math.sin(a) } else { x = 200 - (s - 2) * 260; y = 80 }
      }
    }
    pts.push(x + (alea() - 0.5) * 0.3, y + (alea() - 0.5) * 0.3, 0.3 + 0.7 * alea())
  }
  return Float32Array.from(pts)
}

const COUPES = [
  { capStart: false },
  { capEnd: false },
  { capStart: false, capEnd: false },
  { capStart: false, cutStartDir: [1, 0.4] },
  { capEnd: false, cutEndDir: [0.3, -1] },
]

function corpus() {
  const out = []
  for (let k = 0; k < 4; k++) for (const n of [6, 24, 90]) for (const size of [1.5, 12, 40]) for (const v2 of [false, true]) for (const c of COUPES) {
    const brosse = { size, thinning: 0.6, streamline: 0.3, simulatePressure: false, minRadius: 0.35, detail: 1, ...(v2 ? { echantillonnage: 2 } : {}) }
    out.push({ nom: `forme ${k} · ${n} pts · taille ${size} · ${v2 ? 'v2' : 'v1'} · ${JSON.stringify(c)}`, pts: forme(k, n), brosse, coupe: c })
  }
  return out
}

/** Les primitives émises, en texte EXACT (`toString` d'un double est sans perte),
 * et sous forme géométrique pour le test de couverture. */
function enregistrer(t) {
  const prims = []
  const polys = []
  const disques = []
  const convexes = []
  const n = P.emettreContour(t, {
    disque: (cx, cy, r) => { prims.push(`D ${cx} ${cy} ${r}`); disques.push([cx, cy, r]) },
    quad: (...v) => { prims.push(`Q ${v.join(' ')}`); convexes.push([[v[0], v[1]], [v[2], v[3]], [v[4], v[5]], [v[6], v[7]]]) },
    polygone: (xs, ys, m) => {
      const v = []
      for (let i = 0; i < m; i++) v.push([xs[i], ys[i]])
      polys.push(v)
      convexes.push(v)
      prims.push(`P ${v.flat().join(' ')}`)
    },
  })
  return { prims, polys, disques, convexes, n }
}

/** Le point (x, y) est-il STRICTEMENT dans une primitive émise ? Convexes dans le
 * sens de référence (aire > 0) : dedans = à gauche de chaque arête, en Y bas. */
function couvert(e, x, y) {
  for (const [cx, cy, r] of e.disques) if (Math.hypot(x - cx, y - cy) < r - 1e-9) return true
  for (const v of e.convexes) {
    let dedans = true
    for (let i = 0; i < v.length && dedans; i++) {
      const [x0, y0] = v[i]
      const [x1, y1] = v[(i + 1) % v.length]
      if ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0) <= 1e-9) dedans = false
    }
    if (dedans) return true
  }
  return false
}

/** Le point (x, y) est-il dans un triangle de l'ÉCRAN (`tessellateStroke`) ?
 * Test des signes, bord exclu à 1e-9 près. */
function couvertEcran(g, x, y) {
  const P2 = g.positions
  const I = g.indices
  for (let t = 0; t < g.indexCount; t += 3) {
    const a = I[t] * 2
    const b = I[t + 1] * 2
    const c = I[t + 2] * 2
    const d1 = (P2[b] - P2[a]) * (y - P2[a + 1]) - (P2[b + 1] - P2[a + 1]) * (x - P2[a])
    const d2 = (P2[c] - P2[b]) * (y - P2[b + 1]) - (P2[c + 1] - P2[b + 1]) * (x - P2[b])
    const d3 = (P2[a] - P2[c]) * (y - P2[c + 1]) - (P2[a + 1] - P2[c + 1]) * (x - P2[c])
    if ((d1 > 1e-9 && d2 > 1e-9 && d3 > 1e-9) || (d1 < -1e-9 && d2 < -1e-9 && d3 < -1e-9)) return true
  }
  return false
}

/** Les points-témoins derrière les plans : à r/2 du plan, sur l'axe de la coupe. */
function temoins(c) {
  const out = []
  const m = c.x.length
  for (const [p, i] of [[c.coupe.debut, 0], [c.coupe.fin, m - 1]]) {
    if (p === null) continue
    const r = c.r[i]
    if (!(r > 0)) continue
    out.push([p.px - p.nx * 0.5 * r, p.py - p.ny * 0.5 * r])
  }
  return out
}

function trait(c, k = 1) {
  return { x: c.x, y: c.y, r: c.r, tx: 0, ty: 0, deg: 0, k, couleur: '#000000', alpha: 1, ...(c.coupe !== undefined ? { coupe: c.coupe } : {}) }
}

const aire = (v) => {
  let a = 0
  for (let i = 0; i < v.length; i++) {
    const [x0, y0] = v[i]
    const [x1, y1] = v[(i + 1) % v.length]
    a += x0 * y1 - x1 * y0
  }
  return a / 2
}

/** Écart d'un côté de polygone au cercle (cx, cy, r) dont ses deux bouts sont
 * sur le cercle : `r − |milieu − centre|`, la flèche de la corde. */
function erreurDisque(c, polys) {
  let max = 0
  for (const v of polys) for (let i = 0; i < c.x.length; i++) {
    const cx = c.x[i]
    const cy = c.y[i]
    const r = c.r[i]
    if (!(r > 0)) continue
    const sur = v.map(([x, y]) => Math.abs(Math.hypot(x - cx, y - cy) - r) <= 1e-9 * (1 + r))
    if (sur.filter(Boolean).length < 3) continue
    for (let a = 0; a < v.length; a++) {
      const b = (a + 1) % v.length
      if (!sur[a] || !sur[b]) continue
      const mx = (v[a][0] + v[b][0]) / 2
      const my = (v[a][1] + v[b][1]) / 2
      const e = r - Math.hypot(mx - cx, my - cy)
      if (e > max) max = e
    }
  }
  return max
}

await jouer('banc:pdf-union-node — le tranchage à l’export, sur le producteur', async (j) => {
  const cas = corpus()
  let identiques = 0
  let translucidesAvecCoupe = 0
  let opaquesSansCoupe = 0
  let ecarts = 0
  let dents = 0
  let couvertsEcran = 0
  let polygones = 0
  let temoinsJoues = 0
  const exemples = []
  let aireNegative = 0
  let derriere = 0
  let erreurMax = 0
  for (const c of cas) {
    // 1. TRANSLUCIDE : `netCut` faux — la condition de `tessOptionsFor` (`s.alpha >= 1`).
    const entier = P.centerlineFor(c.pts, c.brosse)
    const translu = P.centerlineFor(c.pts, { ...c.brosse, ...c.coupe, netCut: false })
    if (translu.coupe !== undefined) translucidesAvecCoupe++
    const eEntier = enregistrer(trait(entier)).prims.join('\n')
    const eTranslu = enregistrer(trait(translu)).prims.join('\n')
    if (eEntier === eTranslu) identiques++
    // 2. OPAQUE : `netCut` vrai.
    const op = P.centerlineFor(c.pts, { ...c.brosse, ...c.coupe, netCut: true })
    if (op.coupe === undefined) { opaquesSansCoupe++; continue }
    const k = 1.7
    const e = enregistrer(trait(op, k))
    polygones += e.polys.length
    const tem = temoins(op)
    if (tem.length > 0) {
      // L'ÉCRAN, avec les options de l'export (`detail` 1, `netCut`) : mêmes
      // sous-points, mêmes plans. Lu tout de suite — les tampons sont partagés.
      const g = P.tessellateStroke(c.pts, { ...c.brosse, ...c.coupe, netCut: true })
      const ecran = tem.map(([x, y]) => couvertEcran(g, x, y))
      tem.forEach(([x, y], i) => {
        temoinsJoues++
        if (ecran[i]) couvertsEcran++
        const fichier = couvert(e, x, y)
        if (fichier && !ecran[i]) {
          ecarts++
          if (exemples.length < 3) exemples.push(c.nom)
        } else if (!fichier && ecran[i]) {
          dents++
          if (exemples.length < 3) exemples.push(`${c.nom} (dent de l’écran)`)
        }
      })
    }
    for (const v of e.polys) {
      if (!(aire(v) > 0)) aireNegative++
    }
    // Aucun sommet de primitive TRANCHÉE derrière un plan qui l'a tranchée : un
    // polygone est tout entier devant les plans qui le touchent (tolérance f64).
    for (const v of e.polys) for (const p of [op.coupe.debut, op.coupe.fin]) {
      if (p === null) continue
      const ds = v.map(([x, y]) => (x - p.px) * p.nx + (y - p.py) * p.ny)
      // Un polygone touché par ce plan a au moins un sommet SUR lui (|d| ≈ 0) ;
      // ceux-là ne doivent avoir AUCUN sommet derrière.
      if (ds.some((d) => Math.abs(d) < 1e-7) && ds.some((d) => d < -1e-7)) derriere++
    }
    erreurMax = Math.max(erreurMax, erreurDisque(op, e.polys) * k)
  }
  const N = cas.length
  j.cas('1 · translucide coupé : AUCUN plan rendu (`coupe` absente), comme à l’écran', `0 / ${N}`, `${translucidesAvecCoupe} / ${N}`, translucidesAvecCoupe === 0)
  j.cas('1 · translucide coupé : primitives IDENTIQUES au trait entier, au bit (bouts ronds gardés)', `${N} / ${N}`, `${identiques} / ${N}`, identiques === N)
  j.cas('2 · opaque coupé : un plan rendu pour chaque morceau', `0 sans plan / ${N}`, `${opaquesSansCoupe} sans plan`, opaquesSansCoupe === 0)
  j.cas('2 · opaque coupé : JAMAIS d’encre derrière le plan là où l’écran montre du papier (B58)',
    `0 / ${temoinsJoues - couvertsEcran} témoins papier à l’écran`,
    `${ecarts} encré(s) (écran : ${couvertsEcran} couverts, ${temoinsJoues - couvertsEcran} papier · ${polygones} polygones tranchés)`,
    temoinsJoues > 0 && ecarts === 0 && couvertsEcran < temoinsJoues)
  j.note(`2 · sens inverse (l’écran encre, le fichier non) : ${dents} témoin(s) sur ${temoinsJoues} — la dent du raccord d’embout derrière un plan fourni oblique${exemples.length ? ` · ${exemples.join(' ; ')}` : ''}`)
  j.cas('2 · polygones tranchés dans le SENS de référence (aire > 0)', '0 négatif', `${aireNegative} négatif(s)`, aireNegative === 0)
  j.cas('2 · aucun sommet tranché DERRIÈRE le plan qui l’a tranché', '0', `${derriere}`, derriere === 0)
  j.cas(`3 · erreur du disque tranché ≤ ${TOLERANCE} unité de sortie (flèche maximale, mesurée)`, `≤ ${TOLERANCE}`, `${erreurMax.toExponential(3)}`, erreurMax > 0 && erreurMax <= TOLERANCE)

  /* ── 4. L'EMBOUT PLAT — le cap carré de l'écran, dans le fichier ── */
  const plats = []
  for (let k = 0; k < 4; k++) for (const npts of [1, 2, 6, 24, 90]) for (const size of [8, 30]) for (const v2 of [false, true]) for (const c of [{}, { capStart: false }, { capEnd: false }, { ferme: true }]) {
    const brosse = { size, thinning: 0.3, streamline: 0.3, simulatePressure: false, minRadius: 0.35, detail: 1, tip: 'flat', ...(v2 ? { echantillonnage: 2 } : {}) }
    plats.push({ nom: `plat · forme ${k} · ${npts} pt · taille ${size} · ${v2 ? 'v2' : 'v1'} · ${JSON.stringify(c)}`, pts: forme(k, npts), brosse: { ...brosse, ...c } })
  }
  /** Les témoins d'un bout plat (début ou fin) : deux coins DANS le cap, un point
   * AU-DELÀ. `s` = −1 au début (le cap recule), +1 à la fin. */
  const temoinsPlats = (l, opts) => {
    const out = []
    const m = l.x.length
    if (m < 2) return out
    const bouts = []
    if (opts.capStart !== false) bouts.push([0, 1, -1])
    if (opts.capEnd !== false) bouts.push([m - 1, m - 2, 1])
    for (const [i, j, sg] of bouts) {
      const dx = sg > 0 ? l.x[i] - l.x[j] : l.x[j] - l.x[i]
      const dy = sg > 0 ? l.y[i] - l.y[j] : l.y[j] - l.y[i]
      const L = Math.hypot(dx, dy)
      if (!(L > 0.0005)) continue
      const ux = dx / L
      const uy = dy / L
      const r = l.r[i]
      if (!(r > 1)) continue
      const bx = l.x[i] + sg * ux * 0.85 * r
      const by = l.y[i] + sg * uy * 0.85 * r
      out.push([bx - uy * 0.85 * r, by + ux * 0.85 * r], [bx + uy * 0.85 * r, by - ux * 0.85 * r])
      out.push([l.x[i] + sg * ux * 1.15 * r, l.y[i] + sg * uy * 1.15 * r])
    }
    return out
  }
  const jouerPlats = () => {
    let tem = 0
    let ecarts = 0
    let couverts = 0
    const ex = []
    for (const c of plats) {
      const l = P.centerlineFor(c.pts, c.brosse)
      const w = temoinsPlats(l, c.brosse)
      if (w.length === 0) continue
      const e = enregistrer(trait(l))
      const g = P.tessellateStroke(c.pts, c.brosse)
      for (const [x, y] of w) {
        tem++
        const ecran = couvertEcran(g, x, y)
        if (ecran) couverts++
        if (couvert(e, x, y) !== ecran) {
          ecarts++
          if (ex.length < 3) ex.push(`${c.nom} (écran ${ecran ? 'encre' : 'papier'})`)
        }
      }
    }
    return { tem, ecarts, couverts, ex }
  }
  const pl = jouerPlats()
  j.cas('4 · embout plat : coins du cap carré et au-delà, couverts dans le fichier ssi l’écran les couvre',
    `0 écart / ${pl.tem} témoins`,
    `${pl.ecarts} écart(s) (écran : ${pl.couverts} encre, ${pl.tem - pl.couverts} papier)${pl.ex.length ? ` · ex. ${pl.ex.join(' ; ')}` : ''}`,
    pl.tem > 0 && pl.couverts > 0 && pl.couverts < pl.tem && pl.ecarts === 0)

  // ⊘ CONTRE-PREUVE : sans plan, l'exigence 2 doit tomber.
  P.saboterCoupeExport('sans-plan')
  let sabEcarts = 0
  let sabTemoins = 0
  try {
    for (const c of cas) {
      const op = P.centerlineFor(c.pts, { ...c.brosse, ...c.coupe, netCut: true })
      if (op.coupe === undefined) continue
      const e = enregistrer(trait(op))
      const tem = temoins(op)
      if (tem.length === 0) continue
      const g = P.tessellateStroke(c.pts, { ...c.brosse, ...c.coupe, netCut: true })
      const ecran = tem.map(([x, y]) => couvertEcran(g, x, y))
      tem.forEach(([x, y], i) => {
        if (ecran[i]) return
        sabTemoins++
        if (couvert(e, x, y)) sabEcarts++
      })
    }
  } finally {
    P.saboterCoupeExport('aucun')
  }
  j.cas('⊘ « sans-plan » : jamais d’encre derrière le plan là où l’écran montre du papier', 'doit tomber', `${sabEcarts} encré(s) / ${sabTemoins}`, sabTemoins > 0 && sabEcarts === 0, { contrePreuve: true })
  // ⊘ CONTRE-PREUVE de l'exigence 4 : bouts RONDS d'avant (le sabotage ignore
  // `coupe`, donc le cap carré) — les coins du cap doivent manquer.
  P.saboterCoupeExport('sans-plan')
  let plSab
  try {
    plSab = jouerPlats()
  } finally {
    P.saboterCoupeExport('aucun')
  }
  j.cas('⊘ « sans-plan » : le cap carré de l’écran, dans le fichier', 'doit tomber', `${plSab.ecarts} écart(s) / ${plSab.tem}`, plSab.tem > 0 && plSab.ecarts === 0, { contrePreuve: true })
  // ⊘ CONTRE-PREUVE de l'exigence 1 : un trait OPAQUE coupé n'est PAS identique
  // au trait entier (sinon l'égalité au bit ne discriminerait rien).
  let opIdentiques = 0
  for (const c of cas) {
    const entier = enregistrer(trait(P.centerlineFor(c.pts, c.brosse))).prims.join('\n')
    const op = enregistrer(trait(P.centerlineFor(c.pts, { ...c.brosse, ...c.coupe, netCut: true }))).prims.join('\n')
    if (entier === op) opIdentiques++
  }
  j.cas('⊘ la même égalité au bit lue sur l’OPAQUE coupé', 'doit tomber', `${opIdentiques} / ${N} identiques`, opIdentiques === N, { contrePreuve: true })
})
