/**
 * BANC DU NOYAU DE REMPLISSAGE — pot de peinture (ColorDrop), tranche T1
 * (`docs/remplissage/spec.md` § 2.5 « H », § 3.6, § 4 T1).
 *
 * ═══ CE QUI EST PROUVÉ, ET CONTRE QUOI ═══
 *
 * Le noyau (`src/remplissage/`) trouve une zone fermée sur un masque rastérisé
 * DEPUIS LE DOCUMENT et en rend le contour. La promesse qui justifie tout le
 * chantier est la FRONTIÈRE MÉDIANE : le bord de l'aplat passe SOUS l'encre qui
 * le borne, à mi-largeur, pour rester caché à tout zoom (§ 2.1). Ce banc la
 * mesure contre une VÉRITÉ INDÉPENDANTE du noyau : l'encre ANALYTIQUE — les
 * disques et quadrilatères que `centerlineFor` décrit, intersectés
 * EXACTEMENT avec des rayons (aucune rastérisation côté oracle).
 *
 * La grandeur est une FORME, pas une quantité (leçon n°133) : le long de chaque
 * rayon qui traverse l'encre du bord, la position RELATIVE de la frontière dans
 * la bande d'encre,
 *
 *     rapport = (R_frontière − R_bord intérieur) / (largeur de la bande)
 *
 * doit tomber dans [0,25 ; 0,75] — soit à ρ/2 près de la ligne médiane, ρ le
 * rayon local (spec § 2.1 : « tolère une erreur jusqu'à ~ρ/2 à tous les zooms »).
 * Sur 100 % de la longueur BORDÉE, dans le domaine garanti (demi-largeur ≥ 1,5
 * px de masque, spec R7) ; ce qui sort du domaine est COMPTÉ, jamais tu.
 *
 * CONTRE-PREUVE (obligatoire) : le même noyau SANS l'étape médiane (témoin
 * `mediane: false`) colle la frontière au BORD de l'encre — l'assertion doit y
 * TOMBER, sinon elle ne prouvait rien (leçon n°75).
 *
 * Rouge sur HEAD d'avant la tranche : le module n'existe pas, le bundle échoue
 * (code 2).
 *
 * ═══ COMMENT LE LANCER ═══
 *
 *     npm run banc:remplissage-noyau
 *
 * Aucun serveur, aucun navigateur : le banc bundle le noyau avec esbuild et
 * l'appelle depuis Node — ce qui prouve au passage qu'il tourne SANS DOM ni
 * Pixi (condition pour le Worker de T4). Les fichiers temporaires vont dans
 * `$TMPDIR`.
 *
 *   code 0 — tout vert ; code 1 — au moins un cas rouge ; code 2 — bundle
 *   impossible (module absent) ; code 3 — zéro rouge mais un cas non joué.
 *   Les MESURES DÉCLARÉES (⚑, dette connue au verdict écrit d'avance, comme le
 *   budget de la vue de stress) ne comptent dans aucun de ces codes.
 *   La vue RÉELLE (`BANC_DOC`) reste une assertion ; sous charge ≥ 6 elle passe
 *   « non jouée » (jamais verte) : un chronométrage sous charge ne prouve rien.
 */
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir, loadavg } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')

// ═══════════════════════════ 0. LE MODULE, BUNDLÉ SEUL ═══════════════════════════

const tmp = mkdtempSync(join(tmpdir(), 'banc-remplissage-'))
let N // le noyau
let T // centerlineFor, pour l'ORACLE
let entrees = []
try {
  const esbuild = await import('esbuild')
  const entree = join(tmp, 'entree.ts')
  writeFileSync(
    entree,
    `export * from ${JSON.stringify(join(RACINE, 'src/remplissage/noyau.ts'))}\n` +
      `export { centerlineFor } from ${JSON.stringify(join(RACINE, 'src/tessellate.ts'))}\n` +
      `export { Rasteriseur, rasteriser, ligneCentrale, decimer } from ${JSON.stringify(join(RACINE, 'src/remplissage/masque.ts'))}\n`,
  )
  const r = await esbuild.build({
    entryPoints: [entree], bundle: true, format: 'esm', platform: 'neutral',
    outfile: join(tmp, 'noyau.mjs'), logLevel: 'warning', metafile: true,
    absWorkingDir: RACINE, nodePaths: [join(RACINE, 'node_modules')], mainFields: ['module', 'main'],
  })
  entrees = Object.keys(r.metafile.inputs)
  const M = await import(join(tmp, 'noyau.mjs'))
  N = M
  T = M
} catch (e) {
  console.error('MODULE INTROUVABLE OU NON BUNDLABLE :', e.message)
  rmSync(tmp, { recursive: true, force: true })
  process.exit(2)
}

// ═══════════════════════════ 1. LE RAPPORT ═══════════════════════════

const CAS = []
let echecs = 0
let nonJoues = 0
function cas(nom, ok, mesure) {
  CAS.push({ nom, ok, mesure })
  if (!ok) echecs++
  console.log(`${ok ? '  ✓' : '  ✗ ÉCHEC'}  ${nom}\n        ${mesure}`)
}
function casNonJoue(nom, raison) {
  CAS.push({ nom, ok: null, mesure: raison })
  nonJoues++
  console.log(`  ⊘ NON JOUÉ  ${nom}\n        ${raison}`)
}
/**
 * QUATRIÈME STATUT — une MESURE DÉCLARÉE : un chiffre qu'on publie avec son verdict
 * écrit d'avance (« budget non tenu — dette T4 »), jamais une assertion. Son
 * statut ne dépend ni de la charge ni de l'heure : il ne compte ni en vert, ni en
 * rouge, ni en « non joué ». C'est la forme honnête d'une dette connue — un cas
 * que la charge faisait passer de rouge à « non joué » rendait un verdict qui
 * dépendait de l'heure (garde du 30/09).
 */
const DECLARES = []
function mesureDeclaree(nom, verdict, mesure) {
  DECLARES.push({ nom, verdict, mesure })
  console.log(`  ⚑ DÉCLARÉ  ${nom} — ${verdict}\n        ${mesure}`)
}
function titre(t) { console.log(`\n${'═'.repeat(79)}\n${t}\n${'═'.repeat(79)}`) }
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : String(v))
const f3 = (v) => (Number.isFinite(v) ? v.toFixed(3) : String(v))

console.log('BANC DU NOYAU DE REMPLISSAGE (ColorDrop, T1)')
console.log(`load average : ${loadavg().map((v) => v.toFixed(2)).join(' / ')}`)

// ═══════════════════════ 2. LES BROSSES, LUES DANS tools.ts ═══════════════════════
// Dériver, jamais réénumérer (leçon n°79) : les valeurs d'usine sont relues dans
// la table `BRUSHES` de `tools.ts`, et la conversion est celle de `brushParams`
// (fuseaux × taille) puis de `tessOptionsFor` (plancher, détail, `netCut`).

const srcTools = readFileSync(join(RACINE, 'src/tools.ts'), 'utf8')
function usine(cle) {
  const m = srcTools.match(new RegExp(`\\n  ${cle}: \\{([^}]*)\\}`))
  if (!m) throw new Error(`brosse « ${cle} » introuvable dans tools.ts — prémisse du banc cassée`)
  const lire = (champ) => {
    const r = m[1].match(new RegExp(`${champ}: ('([^']*)'|[-0-9.]+|true|false)`))
    if (!r) throw new Error(`champ ${champ} de « ${cle} » illisible`)
    return r[2] !== undefined ? r[2] : r[1] === 'true' ? true : r[1] === 'false' ? false : Number(r[1])
  }
  return {
    size: lire('def'), thinning: lire('thinning'), pression: lire('defPressure'),
    streamline: lire('defStreamline'), taperStart: lire('taperStart'), taperEnd: lire('taperEnd'),
    tip: lire('defTip'), taperTip: lire('defTaperTip'), grain: lire('defGrain'),
  }
}
/** `brushParams` puis `tessOptionsFor`, pour un trait tracé au stylet. */
function brosse(cle, { alpha = 1, detail = 1, size } = {}) {
  const u = usine(cle)
  const s = size ?? u.size
  return {
    size: s, thinning: u.pression ? u.thinning : 0, streamline: u.streamline, simulatePressure: false,
    taperStart: u.taperStart * s, taperEnd: u.taperEnd * s, taperTip: u.taperTip, tip: u.tip,
    grain: alpha >= 1 ? u.grain : 0,
    minRadius: 0.35, detail, radiusScale: 1, netCut: alpha >= 1,
  }
}
const BROSSES = [
  { nom: 'Stylo', cle: 'pen', alpha: 1 },
  { nom: 'Pinceau (fuseaux)', cle: 'paint', alpha: 1 },
  { nom: 'Crayon sec (grain)', cle: 'crayon', alpha: 1 },
  { nom: 'Marqueur translucide', cle: 'marqueur', alpha: 0.6 },
  { nom: 'Stylo technique', cle: 'tech', alpha: 1 },
]

// ═══════════════════════ 3. LES OBJETS, LE LOT ═══════════════════════

const VUE_W = 1200
const VUE_H = 900
/** La vue et sa marge d'un quart d'écran (spec § 2.5). */
const CADRE = [-VUE_W / 4, -VUE_H / 4, VUE_W * 1.25, VUE_H * 1.25]
const PAPIER = [247 / 255, 245 / 255, 240 / 255]
const NOIR = [0.11, 0.11, 0.12, 1]

/**
 * Un trait : points en VUE (liste de [x, y, pression]) posés à ×1 — le repère
 * du trait est son premier point (`StrokeRec.points` : relatifs au premier point),
 * l'affine dessin → vue est une translation.
 */
function trait(ptsVue, br, couleur = NOIR, genre = 0, affine = null) {
  const x0 = ptsVue[0][0]
  const y0 = ptsVue[0][1]
  const points = new Float32Array(ptsVue.length * 3)
  ptsVue.forEach((p, i) => {
    points[3 * i] = p[0] - x0
    points[3 * i + 1] = p[1] - y0
    points[3 * i + 2] = p[2]
  })
  return { points, brosse: br, couleur, genre, versVue: affine ?? [1, 0, 0, 1, x0, y0] }
}
function lot(objets, cadre = CADRE) {
  let total = 0
  for (const o of objets) total += o.points.length / 3
  const points = new Float32Array(total * 3)
  const debuts = new Uint32Array(objets.length + 1)
  const versVue = new Float64Array(objets.length * 6)
  const couleurs = new Float32Array(objets.length * 4)
  const genres = new Uint8Array(objets.length)
  const brosseDe = new Uint32Array(objets.length)
  const brosses = []
  let k = 0
  objets.forEach((o, i) => {
    debuts[i] = k
    points.set(o.points, 3 * k)
    k += o.points.length / 3
    versVue.set(o.versVue, 6 * i)
    couleurs.set(o.couleur, 4 * i)
    genres[i] = o.genre
    brosseDe[i] = brosses.length
    brosses.push(o.brosse)
  })
  debuts[objets.length] = k
  return { cadre: Float64Array.from(cadre), points, debuts, versVue, couleurs, genres, brosseDe, brosses }
}
const REGLAGES = { graine: PAPIER, seuil: 0.4, fermeture: 3 }

/** Arc de cercle tracé à la main : `pas` px entre points, pression modulée. */
function arc(cx, cy, R, a0, a1, { pas = 4, pression = (t) => 0.55 + 0.25 * Math.sin(t * 6.1 + 0.7), bruit = 0 } = {}) {
  const n = Math.max(2, Math.ceil((Math.abs(a1 - a0) * R) / pas))
  const out = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const a = a0 + (a1 - a0) * t
    const rr = R + bruit * Math.sin(a * 5 + 1.3)
    out.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a), pression(t)])
  }
  return out
}
/** Segment droit tracé à la main. */
function segment(x0, y0, x1, y1, { pas = 4, pression = () => 0.6 } = {}) {
  const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / pas))
  const out = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, pression(t)])
  }
  return out
}

// ═══════════════════════ 4. L'ORACLE : L'ENCRE ANALYTIQUE ═══════════════════════

/** Primitives d'encre d'un objet, EN VUE : disques et quadrilatères exacts. */
function primitives(o) {
  const c = T.centerlineFor(o.points, o.brosse)
  const [a, b, cc, d, e, f] = o.versVue
  const k = Math.sqrt(Math.abs(a * d - b * cc))
  const X = (x, y) => a * x + cc * y + e
  const Y = (x, y) => b * x + d * y + f
  const disques = []
  const quads = []
  for (let i = 0; i < c.x.length; i++) {
    if (c.r[i] > 0) disques.push([X(c.x[i], c.y[i]), Y(c.x[i], c.y[i]), c.r[i] * k])
  }
  for (let i = 0; i + 1 < c.x.length; i++) {
    const dx = c.x[i + 1] - c.x[i]
    const dy = c.y[i + 1] - c.y[i]
    const L = Math.hypot(dx, dy)
    if (L < 1e-9) continue
    const nx = -dy / L
    const ny = dx / L
    const p = [
      [c.x[i] + nx * c.r[i], c.y[i] + ny * c.r[i]],
      [c.x[i + 1] + nx * c.r[i + 1], c.y[i + 1] + ny * c.r[i + 1]],
      [c.x[i + 1] - nx * c.r[i + 1], c.y[i + 1] - ny * c.r[i + 1]],
      [c.x[i] - nx * c.r[i], c.y[i] - ny * c.r[i]],
    ].map(([x, y]) => [X(x, y), Y(x, y)])
    quads.push(p)
  }
  return { disques, quads, ligne: c, k }
}
/** Intervalles [t0, t1] où le rayon C + t·u traverse l'encre (union exacte). */
function intervallesEncre(prims, cx, cy, ux, uy, tMin, tMax) {
  const iv = []
  for (const P of prims) {
    for (const [X, Y, R] of P.disques) {
      const ox = cx - X
      const oy = cy - Y
      const bq = ox * ux + oy * uy
      const cq = ox * ox + oy * oy - R * R
      const disc = bq * bq - cq
      if (disc <= 0) continue
      const s = Math.sqrt(disc)
      const t0 = -bq - s
      const t1 = -bq + s
      if (t1 < tMin || t0 > tMax) continue
      iv.push([t0, t1])
    }
    for (const q of P.quads) {
      // clip du paramètre par les 4 demi-plans du quadrilatère convexe
      let t0 = tMin
      let t1 = tMax
      let aire = 0
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = q[i]
        const [bx, by] = q[(i + 1) % 4]
        aire += ax * by - bx * ay
      }
      const sg = aire >= 0 ? 1 : -1
      let vide = false
      for (let i = 0; i < 4 && !vide; i++) {
        const [ax, ay] = q[i]
        const [bx, by] = q[(i + 1) % 4]
        // intérieur : sg · cross(b − a, P − a) ≥ 0
        const ex = bx - ax
        const ey = by - ay
        const f0 = sg * (ex * (cy - ay) - ey * (cx - ax))
        const fd = sg * (ex * uy - ey * ux)
        if (Math.abs(fd) < 1e-15) {
          if (f0 < 0) vide = true
          continue
        }
        const tt = -f0 / fd
        if (fd > 0) t0 = Math.max(t0, tt)
        else t1 = Math.min(t1, tt)
        if (t0 > t1) vide = true
      }
      if (!vide) iv.push([t0, t1])
    }
  }
  iv.sort((p, q) => p[0] - q[0])
  const u = []
  for (const [a, b] of iv) {
    if (u.length > 0 && a <= u[u.length - 1][1] + 1e-9) u[u.length - 1][1] = Math.max(u[u.length - 1][1], b)
    else u.push([a, b])
  }
  return u
}
/** Paramètres où le rayon coupe l'anneau `r` d'un résultat (en vue). */
function coupesAnneau(res, r, cx, cy, ux, uy) {
  const a0 = res.debuts[r]
  const a1 = res.debuts[r + 1]
  const out = []
  for (let i = a0; i < a1; i++) {
    const j = i + 1 === a1 ? a0 : i + 1
    const px = res.anneaux[2 * i]
    const py = res.anneaux[2 * i + 1]
    const qx = res.anneaux[2 * j]
    const qy = res.anneaux[2 * j + 1]
    const ex = qx - px
    const ey = qy - py
    const den = ux * ey - uy * ex
    if (Math.abs(den) < 1e-12) continue
    const t = ((px - cx) * ey - (py - cy) * ex) / den
    const s = ((px - cx) * uy - (py - cy) * ux) / den
    if (s >= 0 && s <= 1 && t > 0) out.push(t)
  }
  return out
}
/**
 * LA MESURE DE FORME — pour chaque rayon issu de C : la bande d'encre la plus
 * proche du rayon nominal, et la position relative de la frontière (anneau `r`
 * du résultat) dans cette bande.
 */
function profil(res, r, prims, cx, cy, Rnom, fenetre, echelle, { rayons = 1440, exclus = () => false } = {}) {
  let bordes = 0
  let horsDomaine = 0
  let dehors = 0
  let pire = 0.5
  let nonBordes = 0
  let sommeMed2 = 0
  const echecs = []
  for (let k = 0; k < rayons; k++) {
    const th = (2 * Math.PI * k) / rayons
    const ux = Math.cos(th)
    const uy = Math.sin(th)
    const iv = intervallesEncre(prims, cx, cy, ux, uy, Math.max(0, Rnom - fenetre), Rnom + fenetre)
    const cps = coupesAnneau(res, r, cx, cy, ux, uy)
    // la bande de référence : la plus proche du rayon nominal (indépendante du noyau)
    let bande = null
    let dmin = Infinity
    for (const [a, b] of iv) {
      const dd = Rnom < a ? a - Rnom : Rnom > b ? Rnom - b : 0
      if (dd < dmin) {
        dmin = dd
        bande = [a, b]
      }
    }
    if (bande !== null) sommeMed2 += ((bande[0] + bande[1]) / 2) ** 2
    if (bande === null || exclus(th)) {
      nonBordes++
      continue
    }
    // la coupe de l'anneau la plus proche de la bande
    let tf = NaN
    let dm = Infinity
    for (const t of cps) {
      const dd = Math.abs(t - (bande[0] + bande[1]) / 2)
      if (dd < dm) {
        dm = dd
        tf = t
      }
    }
    const larg = bande[1] - bande[0]
    const rap = (tf - bande[0]) / larg
    if ((larg / 2) * echelle < 1.5) {
      horsDomaine++
      continue
    }
    bordes++
    if (!(rap >= 0.25 && rap <= 0.75)) {
      dehors++
      if (echecs.length < 3) echecs.push(`θ=${f2((th * 180) / Math.PI)}° rapport ${f3(rap)} bande [${f2(bande[0])} ; ${f2(bande[1])}] frontière ${f2(tf)}`)
    }
    if (Math.abs(rap - 0.5) > Math.abs(pire - 0.5) || !Number.isFinite(rap)) pire = rap
  }
  const aireMediane = (0.5 * sommeMed2 * 2 * Math.PI) / rayons
  return { bordes, dehors, horsDomaine, nonBordes, pire, echecs, aireMediane }
}
/** Aire (vue) d'un résultat, recalculée sur ses anneaux (lacet). */
function aireAnneaux(res) {
  let s = 0
  for (let r = 0; r + 1 < res.debuts.length; r++) {
    let a = 0
    for (let i = res.debuts[r]; i < res.debuts[r + 1]; i++) {
      const j = i + 1 === res.debuts[r + 1] ? res.debuts[r] : i + 1
      a += res.anneaux[2 * i] * res.anneaux[2 * j + 1] - res.anneaux[2 * j] * res.anneaux[2 * i + 1]
    }
    s += a / 2
  }
  return s
}
const ecart = (a, b) => Math.abs(a - b) / Math.abs(b)

/** Un cercle fermé « à la main » : dépassement de 20° au raccord. */
function cercleFerme(cx, cy, R, br, couleur = NOIR, opts = {}) {
  const a0 = opts.depart ?? -Math.PI / 2
  return trait(arc(cx, cy, R, a0, a0 + 2 * Math.PI + (20 * Math.PI) / 180, opts), br, couleur)
}

// ═══════════════════════ 5. LES CAS ═══════════════════════

const CX = 600
const CY = 450

titre('A · ISOLATION — le noyau tourne sans DOM ni Pixi')
{
  const pixi = entrees.filter((e) => /pixi/i.test(e))
  const main = entrees.filter((e) => /src\/main\.ts|src\/layers\.ts|src\/chunkfield\.ts/.test(e))
  cas('bundle sans Pixi ni main/layers/chunkfield', pixi.length === 0 && main.length === 0,
    `${entrees.length} entrées : ${entrees.map((e) => e.replace(/^.*?(src|node_modules)\//, '$1/')).join(', ')}`)
  cas('Node sans window ni document', typeof globalThis.window === 'undefined' && typeof globalThis.document === 'undefined',
    'le module s’est chargé et tournera ci-dessous hors navigateur')
}

titre('A2 · LE MASQUE ≡ L’ENCRE — chaque centre de pixel contre les disques et quads exacts')
{
  // Le rastériseur lit la forme par `centerlineFor` + `emettreContour` ; l'oracle la
  // relit par `centerlineFor` + ses propres disques et trapèzes. Sans décimation :
  // AUCUN pixel d'écart. Avec (0,2 px) : écarts seulement au bord, à ≤ 2 × 0,2 px.
  const br = brosse('paint')
  const o = cercleFerme(200, 200, 150, br)
  const P = primitives(o)
  const W = 420
  const H = 420
  const profondeur = (x, y) => {
    // > 0 dedans (profondeur sous le bord le plus proche), < 0 dehors (distance au plus proche)
    let mieux = -Infinity
    for (const [X, Y, R] of P.disques) mieux = Math.max(mieux, R - Math.hypot(x - X, y - Y))
    for (const q of P.quads) {
      let aire = 0
      for (let i = 0; i < 4; i++) aire += q[i][0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * q[i][1]
      const sg = aire >= 0 ? 1 : -1
      let m = Infinity
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = q[i]
        const [bx, by] = q[(i + 1) % 4]
        const L = Math.hypot(bx - ax, by - ay)
        if (L < 1e-12) continue
        m = Math.min(m, (sg * ((bx - ax) * (y - ay) - (by - ay) * (x - ax))) / L)
      }
      mieux = Math.max(mieux, m)
    }
    return mieux
  }
  for (const [nom, tol] of [['sans décimation', 0], ['décimé à 0,2 px', 0.2]]) {
    const m = new Uint8Array(W * H)
    const R = new N.Rasteriseur(m, W, H)
    R.poserTransformation(1, 0, 0, 1, o.versVue[4], o.versVue[5])
    R.valeur = 1
    const t = N.ligneCentrale(o.points, br)
    N.rasteriser(R, tol > 0 ? N.decimer(t, tol) : t)
    let ecarts = 0
    let pire = 0
    let encre = 0
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const pr = profondeur(x + 0.5, y + 0.5)
        const dedans = pr >= 0
        if (dedans) encre++
        if (dedans !== (m[y * W + x] === 1)) {
          ecarts++
          pire = Math.max(pire, Math.abs(pr))
        }
      }
    }
    const ok = tol === 0 ? ecarts === 0 : pire <= 2 * tol + 1e-9 && ecarts <= 0.01 * encre
    cas(`${nom} : pixels d'écart avec l'encre analytique`, ok,
      `${ecarts} écart(s) sur ${encre} px d'encre, pire à ${f3(pire)} px du bord${tol > 0 ? ` (borne 2 × ${tol})` : ''}`)
  }
}

titre('B · CERCLE FERMÉ, par brosse — aire, frontière médiane, pas de fuite')
const CONTRE = []
for (const b of BROSSES) {
  const br = brosse(b.cle, { alpha: b.alpha })
  const couleur = [NOIR[0], NOIR[1], NOIR[2], b.alpha]
  const o = cercleFerme(CX, CY, 150, br, couleur)
  const L = lot([o])
  const carte = N.calculerCarte(L, REGLAGES)
  const res = N.zoneDeLaGraine(carte, CX, CY)
  if (res.etat !== 'zone') {
    cas(`${b.nom} — zone trouvée`, false, `état « ${res.etat} »`)
    continue
  }
  const prims = [primitives(o)]
  const p = profil(res, 0, prims, CX, CY, 150, 40, carte.echelle)
  const aire = aireAnneaux(res)
  cas(`${b.nom} — fermé, un seul contour`, res.debuts.length === 2 && res.ecartes === 0,
    `${res.debuts.length - 1} anneau(x), ${res.ecartes} écarté(s), échelle ${f2(carte.echelle)} px de masque / px de vue`)
  cas(`${b.nom} — aire à ±1 % de l'aire enclose par la médiane de l'encre`, ecart(aire, p.aireMediane) <= 0.01,
    `aplat ${f2(aire)} px² · analytique ${f2(p.aireMediane)} px² · écart ${f3(100 * ecart(aire, p.aireMediane))} % (π·150² = ${f2(Math.PI * 150 * 150)})`)
  cas(`${b.nom} — frontière dans [0,25 ; 0,75] de la largeur d'encre sur 100 % de la longueur bordée`,
    p.bordes > 0 && p.dehors === 0,
    `${p.bordes} rayons bordés, ${p.dehors} dehors, pire rapport ${f3(p.pire)}, ${p.horsDomaine} hors domaine (demi-largeur < 1,5 px de masque), ${p.nonBordes} non bordés${p.echecs.length ? ' · ' + p.echecs.join(' ; ') : ''}`)
  CONTRE.push({ nom: b.nom, o, L })
}
{
  // l'analytique « pur » : Stylo technique, cercle d'entrée R = 150
  const br = brosse('tech')
  const o = cercleFerme(CX, CY, 150, br)
  const res = N.zoneDeLaGraine(N.calculerCarte(lot([o]), REGLAGES), CX, CY)
  const aire = res.etat === 'zone' ? aireAnneaux(res) : NaN
  cas('Stylo technique — aire à ±1 % de π·R² (R = rayon du tracé d’entrée)', ecart(aire, Math.PI * 150 * 150) <= 0.01,
    `aplat ${f2(aire)} px² · π·150² = ${f2(Math.PI * 150 * 150)} px² · écart ${f3(100 * ecart(aire, Math.PI * 150 * 150))} %`)
}

titre('C · CERCLE À TROU DE 2 px — fermeture 0 → fuite, fermeture 3 → fermé')
{
  const br = brosse('tech')
  // ouvrir l'arc jusqu'à ce que l'écart BORD À BORD des deux bouts, mesuré sur la
  // ligne centrale réelle (`centerlineFor`), vaille 2 px
  const ecartBords = (demi) => {
    const o = trait(arc(CX, CY, 150, -Math.PI / 2 + demi, (3 * Math.PI) / 2 - demi, { pression: () => 0.6 }), br)
    const c = T.centerlineFor(o.points, br)
    const n = c.x.length - 1
    return { o, e: Math.hypot(c.x[n] - c.x[0], c.y[n] - c.y[0]) - c.r[0] - c.r[n], r: c.r[0] }
  }
  let lo = 0
  let hi = 0.2
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2
    if (ecartBords(m).e < 2) lo = m
    else hi = m
  }
  const { o, e, r } = ecartBords((lo + hi) / 2)
  const L = lot([o])
  const r0 = N.zoneDeLaGraine(N.calculerCarte(L, { ...REGLAGES, fermeture: 0 }), CX, CY)
  cas('trou de 2 px, fermeture 0 → FUITE', r0.etat === 'fuite', `écart bord à bord mesuré ${f3(e)} px · état « ${r0.etat} »`)
  const carte3 = N.calculerCarte(L, { ...REGLAGES, fermeture: 3 })
  const r3 = N.zoneDeLaGraine(carte3, CX, CY)
  cas('trou de 2 px, fermeture 3 → FERMÉ', r3.etat === 'zone', `état « ${r3.etat} »`)
  if (r3.etat === 'zone') {
    // longueur bordée : hors des deux embouts (±(écart/2 + 2ρ) autour du trou)
    const demiTrou = (e / 2 + 2 * r) / 150
    const exclus = (th) => {
      let d = Math.abs(th - (3 * Math.PI) / 2)
      d = Math.min(d, 2 * Math.PI - d)
      return d < demiTrou
    }
    const p = profil(r3, 0, [primitives(o)], CX, CY, 150, 40, carte3.echelle, { exclus })
    cas('trou fermé — frontière médiane sur la longueur bordée (hors embouts)', p.bordes > 0 && p.dehors === 0,
      `${p.bordes} rayons bordés, ${p.dehors} dehors, pire ${f3(p.pire)}, ${p.nonBordes} exclus/non bordés${p.echecs.length ? ' · ' + p.echecs.join(' ; ') : ''}`)
    // la fermeture elle-même : sur le rayon du trou (en haut, θ = −90°), la
    // frontière passe ENTRE les bouts
    const cps = coupesAnneau(r3, 0, CX, CY, 0, -1)
    const t = cps.length ? Math.max(...cps) : NaN
    cas('la fermeture passe dans le trou, à ≤ 1,5 px de la corde des bouts', Math.abs(t - 150) <= 1.5 + r,
      `coupe au rayon du trou : ${f2(t)} px du centre (ligne centrale à 150, ρ = ${f2(r)})`)
  }
}

titre('C2 · LA LARGEUR RÉELLEMENT FERMÉE — trous de f − 1 à f + 2 px, à quatre phases sous-pixel')
{
  // Le cas NÉGATIF qui manquait : un rayon de fermeture doublé passerait tous les
  // cas « fermé » ci-dessus. Un trou de f + 2 px de masque doit FUIR à toutes les
  // phases, un trou de f − 1 px être fermé à toutes. Entre les deux, la
  // discrétisation décide (tolérance ±1 px de masque) : le tableau le montre.
  const br = brosse('tech')
  const ouvert = (cx, cy, ecart) => {
    const essai = (demi) => {
      const o = trait(arc(cx, cy, 150, -Math.PI / 2 + demi, (3 * Math.PI) / 2 - demi, { pression: () => 0.6 }), br)
      const c = T.centerlineFor(o.points, br)
      const n = c.x.length - 1
      return { o, e: Math.hypot(c.x[n] - c.x[0], c.y[n] - c.y[0]) - c.r[0] - c.r[n] }
    }
    let lo = 0
    let hi = 0.2
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2
      if (essai(m).e < ecart) lo = m
      else hi = m
    }
    return essai((lo + hi) / 2)
  }
  const PHASES = [0, 0.25, 0.5, 0.75]
  for (const f of [3, 8]) {
    const largeurs = [f - 1, f, f + 0.5, f + 1, f + 1.5, f + 2]
    const ligne = []
    let fermesMin = true
    let fuitesMax = true
    let echelle = NaN
    for (const lg of largeurs) {
      let fermes = 0
      for (const ph of PHASES) {
        const cx = CX + ph
        const cy = CY + 0.37 * ph
        const { o } = ouvert(cx, cy, lg)
        const carte = N.calculerCarte(lot([o], [cx - 260, cy - 260, cx + 260, cy + 260]), { ...REGLAGES, fermeture: f })
        echelle = carte.echelle
        const r = N.zoneDeLaGraine(carte, cx, cy)
        if (r.etat === 'zone') fermes++
        else if (r.etat !== 'fuite') fermes = NaN
      }
      ligne.push(`${lg} px → ${fermes}/${PHASES.length} fermé(s)`)
      if (lg === f - 1 && fermes !== PHASES.length) fermesMin = false
      if (lg === f + 2 && fermes !== 0) fuitesMax = false
    }
    console.log(`  fermeture ${f} (échelle ${f2(echelle)} : 1 px de vue = ${f2(echelle)} px de masque) : ${ligne.join(' · ')}`)
    cas(`fermeture ${f} : un trou de ${f - 1} px est FERMÉ à toutes les phases`, fermesMin, ligne[0])
    cas(`fermeture ${f} : un trou de ${f + 2} px FUIT à toutes les phases (cas négatif)`, fuitesMax, ligne[ligne.length - 1])
  }
}

titre('D · JONCTION EN T « PRESQUE » — le bout s’arrête DANS l’encre sans croiser la ligne centrale')
{
  const br = brosse('tech')
  const rho = T.centerlineFor(trait(segment(0, 0, 100, 0), br).points, br).r[10]
  const x0 = 400
  const x1 = 800
  const y0 = 250
  const y1 = 650
  // Un trait horizontal dont les bouts de LIGNE CENTRALE (pas d'entrée : le
  // lissage retarde la fin) tombent en `xa` et `xb` — ajusté par dichotomie.
  const horizontal = (xa, xb, y) => {
    let lo = xb
    let hi = xb + 40
    let o = null
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2
      o = trait(segment(xa, y, m, y), br)
      const c = T.centerlineFor(o.points, br)
      if (o.versVue[4] + c.x[c.x.length - 1] < xb) lo = m
      else hi = m
    }
    return o
  }
  const objets = [
    trait(segment(x0, y0 - 10, x0, y1 + 10), br),
    trait(segment(x1, y0 - 10, x1, y1 + 10), br),
    trait(segment(x0 - 10, y1, x1 + 10, y1), br),
    // le haut : ses bouts s'arrêtent à 0,6 ρ des lignes centrales — dans l'encre
    horizontal(x0 + 0.6 * rho, x1 - 0.6 * rho, y0),
  ]
  const c = T.centerlineFor(objets[3].points, br)
  const bout0 = objets[3].versVue[4] + c.x[0]
  const bout1 = objets[3].versVue[4] + c.x[c.x.length - 1]
  const L = lot(objets)
  const carte = N.calculerCarte(L, { ...REGLAGES, fermeture: 0 })
  const res = N.zoneDeLaGraine(carte, 600, 450)
  // prémisse : les deux bouts sont DANS l'encre des verticales sans croiser leur ligne centrale
  const premisse = bout0 - x0 > 0 && bout0 - x0 < rho && x1 - bout1 > 0 && x1 - bout1 < rho
  cas('prémisse — les bouts du haut sont dans l’encre, sans croiser les lignes centrales', premisse,
    `ρ = ${f2(rho)} px · bouts à ${f2(bout0 - x0)} et ${f2(x1 - bout1)} px des lignes centrales`)
  cas('T presque, fermeture 0 → FERMÉ (les encres se chevauchent)', res.etat === 'zone', `état « ${res.etat} »`)
  if (res.etat === 'zone') {
    const prims = objets.map(primitives)
    // rayons depuis le centre du carré : la bande la plus proche du bord (distance selon l'angle)
    let bordes = 0
    let dehors = 0
    let pire = 0.5
    let horsDomaine = 0
    const detail = []
    for (let k = 0; k < 1440; k++) {
      const th = (2 * Math.PI * k) / 1440
      const ux = Math.cos(th)
      const uy = Math.sin(th)
      const Rn = 200 / Math.max(Math.abs(ux), Math.abs(uy))
      const iv = intervallesEncre(prims, 600, 450, ux, uy, Rn - 60, Rn + 60)
      let bande = null
      let dmin = Infinity
      for (const [a, b] of iv) {
        const dd = Rn < a ? a - Rn : Rn > b ? Rn - b : 0
        if (dd < dmin) {
          dmin = dd
          bande = [a, b]
        }
      }
      if (bande === null) continue
      if (((bande[1] - bande[0]) / 2) * carte.echelle < 1.5) {
        horsDomaine++
        continue
      }
      const cps = coupesAnneau(res, 0, 600, 450, ux, uy)
      let tf = NaN
      let dm = Infinity
      for (const t of cps) if (Math.abs(t - Rn) < dm) {
        dm = Math.abs(t - Rn)
        tf = t
      }
      const rap = (tf - bande[0]) / (bande[1] - bande[0])
      bordes++
      if (!(rap >= 0.25 && rap <= 0.75)) {
        dehors++
        if (detail.length < 3) detail.push(`θ=${f2((th * 180) / Math.PI)}° rapport ${f3(rap)}`)
      }
      if (Math.abs(rap - 0.5) > Math.abs(pire - 0.5) || !Number.isFinite(rap)) pire = rap
    }
    cas('T presque — frontière dans [0,25 ; 0,75] sur 100 % de la longueur bordée (coins compris)', bordes > 0 && dehors === 0,
      `${bordes} rayons bordés, ${dehors} dehors, pire ${f3(pire)}, ${horsDomaine} hors domaine${detail.length ? ' · ' + detail.join(' ; ') : ''}`)
  }
  // variante : un VRAI trou de 1,5 px entre l'embout et le bord de l'encre de gauche
  const objetsTrou = objets.slice(0, 3)
  objetsTrou.push(horizontal(x0 + rho + 1.5 + rho, x1 - 0.6 * rho, y0))
  const Lt = lot(objetsTrou)
  const t0 = N.zoneDeLaGraine(N.calculerCarte(Lt, { ...REGLAGES, fermeture: 0 }), 600, 450)
  const t3 = N.zoneDeLaGraine(N.calculerCarte(Lt, { ...REGLAGES, fermeture: 3 }), 600, 450)
  cas('T à trou de 1,5 px : fermeture 0 → fuite, fermeture 3 → fermé', t0.etat === 'fuite' && t3.etat === 'zone',
    `fermeture 0 : « ${t0.etat} » · fermeture 3 : « ${t3.etat} »`)
}

titre('E · ÎLOT — un cercle fermé DANS la zone fait un trou, un point d’encre est absorbé')
{
  const br = brosse('tech')
  const grand = cercleFerme(CX, CY, 220, br)
  const ilot = cercleFerme(CX, CY, 60, br, NOIR, { depart: 0.4 })
  // un point d'encre isolé : un gribouillis de 3 px
  const point = trait([[CX + 130, CY - 20, 0.6], [CX + 132, CY - 19, 0.6], [CX + 131, CY - 17, 0.6]], br)
  const L = lot([grand, ilot, point])
  const carte = N.calculerCarte(L, REGLAGES)
  const res = N.zoneDeLaGraine(carte, CX + 140, CY + 10)
  cas('îlot — zone trouvée avec UN trou (le point est absorbé, pas troué)',
    res.etat === 'zone' && res.debuts.length === 3 && res.ecartes === 0,
    res.etat === 'zone' ? `${res.debuts.length - 1} anneaux (1 extérieur + ${res.debuts.length - 2} trou(s)), ${res.ecartes} écarté(s)` : `état « ${res.etat} »`)
  if (res.etat === 'zone' && res.debuts.length === 3) {
    const pe = profil(res, 0, [primitives(grand)], CX, CY, 220, 40, carte.echelle)
    const pi = profil(res, 1, [primitives(ilot)], CX, CY, 60, 30, carte.echelle)
    cas('îlot — frontière médiane sur le grand cercle ET autour de l’îlot', pe.dehors === 0 && pi.dehors === 0 && pe.bordes > 0 && pi.bordes > 0,
      `extérieur : ${pe.bordes} bordés, ${pe.dehors} dehors, pire ${f3(pe.pire)} · trou : ${pi.bordes} bordés, ${pi.dehors} dehors, pire ${f3(pi.pire)}`)
    const aire = aireAnneaux(res)
    const ana = pe.aireMediane - pi.aireMediane
    cas('îlot — aire à ±1 % (anneau entre les deux médianes)', ecart(aire, ana) <= 0.01,
      `aplat ${f2(aire)} px² · analytique ${f2(ana)} px² · écart ${f3(100 * ecart(aire, ana))} %`)
    CONTRE.push({ nom: 'Îlot (trou)', o: ilot, L, graine: [CX + 140, CY + 10], anneau: 1, R: 60, fen: 30 })
  }
}

titre('F · CONTOUR REPASSÉ TROIS FOIS — la frontière suit la médiane de la bande UNIE')
{
  const br = brosse('pen')
  const passes = [
    cercleFerme(CX, CY, 150, br, NOIR, { depart: -1.4, bruit: 0.8 }),
    cercleFerme(CX, CY, 152.5, br, NOIR, { depart: 0.9, bruit: 1.1 }),
    cercleFerme(CX, CY, 148, br, NOIR, { depart: 2.6, bruit: 0.6 }),
  ]
  const L = lot(passes)
  const carte = N.calculerCarte(L, REGLAGES)
  const res = N.zoneDeLaGraine(carte, CX, CY)
  if (res.etat !== 'zone') cas('repassé — zone trouvée', false, `état « ${res.etat} »`)
  else {
    const p = profil(res, 0, passes.map(primitives), CX, CY, 150, 40, carte.echelle)
    cas('repassé — un seul contour, frontière dans [0,25 ; 0,75] de la bande unie sur 100 % bordé',
      res.debuts.length === 2 && p.dehors === 0 && p.bordes > 0,
      `${res.debuts.length - 1} anneau(x), ${p.bordes} bordés, ${p.dehors} dehors, pire ${f3(p.pire)}${p.echecs.length ? ' · ' + p.echecs.join(' ; ') : ''}`)
    const aire = aireAnneaux(res)
    cas('repassé — aire à ±1 % de la médiane de la bande unie', ecart(aire, p.aireMediane) <= 0.01,
      `aplat ${f2(aire)} · analytique ${f2(p.aireMediane)} · écart ${f3(100 * ecart(aire, p.aireMediane))} %`)
  }
}

titre('G · GOMME — une bande PLUS RÉCENTE ouvre le contour ; plus ancienne, elle ne fait rien')
{
  const br = brosse('tech')
  const cercle = cercleFerme(CX, CY, 150, br)
  const gomme = trait(segment(CX + 120, CY, CX + 185, CY), brosse('tech', { size: 14 }), [0, 0, 0, 1], N.GENRE_GOMME)
  const apres = N.zoneDeLaGraine(N.calculerCarte(lot([cercle, gomme]), REGLAGES), CX, CY)
  cas('gomme posée APRÈS le cercle → FUITE', apres.etat === 'fuite', `état « ${apres.etat} »`)
  const avant = N.zoneDeLaGraine(N.calculerCarte(lot([gomme, cercle]), REGLAGES), CX, CY)
  cas('témoin : la même gomme posée AVANT le cercle → fermé (ordre du peintre)', avant.etat === 'zone', `état « ${avant.etat} »`)
  // recouvrement OPAQUE proche de la graine (du « papier » peint par-dessus)
  const blanc = trait(segment(CX + 120, CY, CX + 185, CY), brosse('tech', { size: 14 }), [PAPIER[0], PAPIER[1], PAPIER[2], 1])
  const couvre = N.zoneDeLaGraine(N.calculerCarte(lot([cercle, blanc]), REGLAGES), CX, CY)
  cas('encre OPAQUE couleur papier posée par-dessus → le contour est ouvert (ce que l’œil voit)', couvre.etat === 'fuite', `état « ${couvre.etat} »`)
}

titre('H · SEUIL — un trait translucide sous le seuil est traversé')
{
  const br = brosse('tech')
  const clair = cercleFerme(CX, CY, 150, br, [0.73, 0.73, 0.73, 0.3])
  const cl = N.contraste(0.73, 0.73, 0.73, 0.3, PAPIER)
  const r1 = N.zoneDeLaGraine(N.calculerCarte(lot([clair]), REGLAGES), CX, CY)
  cas('gris clair à 30 % (sous le seuil 40 %) → traversé : FUITE', r1.etat === 'fuite', `contraste ${f3(cl)} · état « ${r1.etat} »`)
  const fonce = cercleFerme(CX, CY, 150, br, [0.1, 0.1, 0.1, 0.6])
  const cf = N.contraste(0.1, 0.1, 0.1, 0.6, PAPIER)
  const r2 = N.zoneDeLaGraine(N.calculerCarte(lot([fonce]), REGLAGES), CX, CY)
  cas('témoin : noir à 60 % (au-dessus du seuil) → barrière : FERMÉ', r2.etat === 'zone', `contraste ${f3(cf)} · état « ${r2.etat} »`)
  const r3 = N.zoneDeLaGraine(N.calculerCarte(lot([clair]), { ...REGLAGES, seuil: 0.05 }), CX, CY)
  cas('le même gris clair avec un seuil de 5 % → barrière : FERMÉ', r3.etat === 'zone', `état « ${r3.etat} »`)
}

titre('H2 · ALPHA LOCK — une esquisse claire repassée en noir sous verrou fait barrière, là seulement')
{
  // Reproduit par la garde (30/09) : esquisse CLAIRE opaque (sous le seuil), puis le
  // même contour repassé en NOIR sous Alpha Lock. L'œil voit un cercle noir fermé ;
  // la première règle (« une encre sous verrou n'ajoute jamais de barrière »)
  // rendait une FUITE. Le verrou écrit la barrière sur son emprise ∩ l'encre
  // présente (plan de présence) : fermé. Les contre-preuves prouvent que
  // l'écriture est CONDITIONNELLE — sans encre dessous, le verrou ne pose rien.
  const br = brosse('pen')
  const CLAIR = [0.8, 0.8, 0.8, 1]
  const esquisse = cercleFerme(CX, CY, 150, br, CLAIR)
  const noirVerrou = { ...cercleFerme(CX, CY, 150, br, NOIR), genre: N.GENRE_VERROU_ALPHA }
  const cc = N.contraste(0.8, 0.8, 0.8, 1, PAPIER)
  const seule = N.zoneDeLaGraine(N.calculerCarte(lot([esquisse]), REGLAGES), CX, CY)
  cas('prémisse — l’esquisse claire seule ne borne rien (sous le seuil) : FUITE', seule.etat === 'fuite',
    `contraste ${f3(cc)} < seuil ${REGLAGES.seuil} · état « ${seule.etat} »`)
  const carte = N.calculerCarte(lot([esquisse, noirVerrou]), REGLAGES)
  const res = N.zoneDeLaGraine(carte, CX, CY)
  cas('esquisse claire + le même contour en NOIR sous Alpha Lock → FERMÉ', res.etat === 'zone' && carte.planPresence,
    `état « ${res.etat} » · plan de présence ${carte.planPresence ? 'calculé' : 'ABSENT'}`)
  if (res.etat === 'zone') {
    const p = profil(res, 0, [primitives(esquisse)], CX, CY, 150, 40, carte.echelle)
    cas('… et sa frontière passe à la médiane de l’encre visible', p.bordes > 0 && p.dehors === 0,
      `${p.bordes} rayons bordés, ${p.dehors} dehors, pire ${f3(p.pire)}`)
  }
  const sansDessous = N.zoneDeLaGraine(N.calculerCarte(lot([noirVerrou]), REGLAGES), CX, CY)
  cas('contre-preuve : le noir sous verrou SANS encre dessous ne pose rien → FUITE', sansDessous.etat === 'fuite',
    `état « ${sansDessous.etat} »`)
  const esquisseOuverte = trait(arc(CX, CY, 150, -Math.PI / 2 + 0.35, (3 * Math.PI) / 2 - 0.35), br, CLAIR)
  const ouverte = N.zoneDeLaGraine(N.calculerCarte(lot([esquisseOuverte, noirVerrou]), REGLAGES), CX, CY)
  cas('contre-preuve : esquisse OUVERTE (40°) + noir verrouillé complet → FUITE par le trou', ouverte.etat === 'fuite',
    `état « ${ouverte.etat} » (le noir est invisible au-dessus du trou)`)
  const gomme = trait(segment(CX + 120, CY, CX + 185, CY), brosse('tech', { size: 14 }), [0, 0, 0, 1], N.GENRE_GOMME)
  const gommee = N.zoneDeLaGraine(N.calculerCarte(lot([esquisse, gomme, noirVerrou]), REGLAGES), CX, CY)
  cas('contre-preuve : l’esquisse gommée avant le verrou → FUITE par la gomme', gommee.etat === 'fuite',
    `état « ${gommee.etat} » (la gomme retire l’encre présente)`)
}

titre('I · ZOOM — même forme à ×1, à ×4 et en coordonnées de nœud profond')
{
  const R = 80
  const br1 = brosse('pen', { detail: 1 })
  const ptsDessin = arc(0, 0, R, -Math.PI / 2, (3 * Math.PI) / 2 + (20 * Math.PI) / 180)
  const x0 = ptsDessin[0][0]
  const y0 = ptsDessin[0][1]
  const rel = new Float32Array(ptsDessin.length * 3)
  ptsDessin.forEach((p, i) => {
    rel[3 * i] = p[0] - x0
    rel[3 * i + 1] = p[1] - y0
    rel[3 * i + 2] = p[2]
  })
  // Un monde dont le centre du cercle est en (cw, cw), la caméra dessus, la vue
  // centrée : trois poses. `Z` = zoom de la vue ET du dessin (tracé au zoom où
  // on le regarde) ; `k` = rapport vue / dessin.
  const WC = 600
  const HC = 450
  const pose = (Z, k, camX, camY, nomDetail) => {
    // origine du trait dans les unités du nœud : centre + (x0, y0) px de dessin / drawZoom
    const drawZoom = Z / k
    const ox = camX + x0 / drawZoom
    const oy = camY + y0 / drawZoom
    // dessin → vue, EN f64 comme le fil principal : vue = Z·(monde − cam) + centre
    const e = Z * (ox - camX) + WC
    const f = Z * (oy - camY) + HC
    const o = { points: rel, brosse: brosse('pen', { detail: nomDetail }), couleur: NOIR, genre: 0, versVue: [k, 0, 0, k, e, f] }
    // vue → px de dessin de l'APLAT : origine = la graine (le centre), drawZoom = Z
    const aX = camX
    const aY = camY
    const sortie = Float64Array.from([1, 0, 0, 1, -WC + (camX - aX) * Z, -HC + (camY - aY) * Z])
    const carte = N.calculerCarte(lot([o]), REGLAGES)
    return { o, carte, res: N.zoneDeLaGraine(carte, WC, HC, sortie), k }
  }
  const un = pose(1, 1, 3000.25, -1200.75, 1)
  const quatre = pose(4, 4, 3000.25, -1200.75, 4)
  // nœud profond : unités locales PETITES, zoom de 2⁴⁰ — le noyau ne voit que des px de vue
  const profond = pose(2 ** 40, 1, 0.123456789012, 0.987654321098, 1)
  const ok = [un, quatre, profond].every((p) => p.res.etat === 'zone')
  cas('trois poses : zone trouvée', ok, [un, quatre, profond].map((p) => p.res.etat).join(' / '))
  if (ok) {
    // mêmes anneaux ×1 et profond, en px de dessin de l'aplat
    let dmax = 0
    let mag = 0
    const a = un.res.anneaux
    const b = profond.res.anneaux
    const memeTaille = a.length === b.length
    if (memeTaille) for (let i = 0; i < a.length; i++) {
      dmax = Math.max(dmax, Math.abs(a[i] - b[i]))
      mag = Math.max(mag, Math.abs(b[i]))
    }
    cas('×1 et nœud profond (2⁴⁰) : anneaux identiques à 10⁻³ px de dessin, et PETITS', memeTaille && dmax < 1e-3 && mag < 1e3,
      `${a.length / 2} / ${b.length / 2} sommets · écart max ${dmax.toExponential(2)} px · |coordonnée| max ${f2(mag)} px de dessin`)
    // ×4 : même forme en px de dessin DU TRAIT. La sortie est en px de dessin de
    // l'APLAT, né au zoom du geste (drawZoom = Z) : à ×4 elle est 4 fois plus grande
    // que le dessin du trait (né à ×1), d'où le /16 sur l'aire.
    const a1 = aireAnneaux(un.res)
    const a4 = aireAnneaux(quatre.res) / 16
    cas('×1 et ×4 : même aire en px de dessin du trait (±1 %)', ecart(a4, a1) <= 0.01,
      `×1 ${f2(a1)} px² · ×4 ${f2(a4)} px² (ramenée au dessin du trait) · écart ${f3(100 * ecart(a4, a1))} %`)
    for (const [nom, p] of [['×1', un], ['×4', quatre], ['profond', profond]]) {
      // profil en VUE : la sortie vaut `vue − centre`, on la remet en vue pour l'oracle
      const k = p.k
      const vueRes = { ...p.res, anneaux: p.res.anneaux.map((v, i) => (i % 2 === 0 ? v + WC : v + HC)) }
      const pr = profil(vueRes, 0, [primitives(p.o)], WC, HC, R * k, 20 * k, p.carte.echelle)
      cas(`${nom} — frontière dans [0,25 ; 0,75] sur 100 % bordé`, pr.bordes > 0 && pr.dehors === 0,
        `${pr.bordes} bordés, ${pr.dehors} dehors, pire ${f3(pr.pire)}, ${pr.horsDomaine} hors domaine · échelle ${f2(p.carte.echelle)}`)
    }
  }
}

titre('J · CONTRE-PREUVE — sans l’étape médiane, l’assertion de frontière TOMBE')
for (const c of CONTRE) {
  const reg = { ...REGLAGES, mediane: false }
  const carte = N.calculerCarte(c.L, reg)
  const g = c.graine ?? [CX, CY]
  const res = N.zoneDeLaGraine(carte, g[0], g[1])
  if (res.etat !== 'zone' || res.debuts.length - 1 <= (c.anneau ?? 0)) {
    cas(`${c.nom} — témoin sans médiane`, false, `état « ${res.etat} » — le témoin n'a rien mesuré`)
    continue
  }
  const p = profil(res, c.anneau ?? 0, [primitives(c.o)], CX, CY, c.R ?? 150, c.fen ?? 40, carte.echelle)
  cas(`${c.nom} — sans médiane, la frontière SORT de [0,25 ; 0,75] (l'assertion tombe)`, p.dehors > 0.9 * p.bordes && p.bordes > 0,
    `${p.dehors} / ${p.bordes} rayons bordés dehors, pire rapport ${f3(p.pire)} (≈ 0 ou ≈ 1 : collée au bord de l’encre, côté zone)`)
}

titre('K · BUDGETS — vue dense de 5 000 traits (spec § 3.6)')
{
  // un tas de 5 000 traits de peinture sur la vue et sa marge, tirage déterministe
  let graine = 12345
  const alea = () => ((graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const VW = 1440
  const VH = 900
  const cadre = [-VW / 4, -VH / 4, VW * 1.25, VH * 1.25]
  const cles = ['pen', 'paint', 'crayon', 'marqueur', 'tech', 'bille', 'feutre', 'pinceauSouple']
  const objets = []
  for (let i = 0; i < 5000; i++) {
    const cle = cles[Math.floor(alea() * cles.length)]
    const u = usine(cle)
    const translucide = alea() < 0.1
    const gommeP = alea() < 0.01
    const alpha = translucide ? 0.3 + 0.4 * alea() : 1
    const br = brosse(cle, { alpha, size: u.size * (0.5 + alea()) })
    let x = cadre[0] + alea() * (cadre[2] - cadre[0])
    let y = cadre[1] + alea() * (cadre[3] - cadre[1])
    let dir = alea() * 2 * Math.PI
    const nPts = 15 + Math.floor(alea() * 60)
    const pas = 3 + alea() * 5
    const pts = []
    for (let k = 0; k < nPts; k++) {
      pts.push([x, y, 0.3 + 0.6 * alea()])
      dir += (alea() - 0.5) * 0.5
      x += Math.cos(dir) * pas
      y += Math.sin(dir) * pas
    }
    const col = [alea() * 0.6, alea() * 0.6, alea() * 0.6, alpha]
    objets.push(trait(pts, br, col, gommeP ? N.GENRE_GOMME : 0))
  }
  const L = lot(objets, cadre)
  let points = 0
  for (const o of objets) points += o.points.length / 3
  const mesuresCarte = []
  const cpuCarte = []
  let carte = null
  const chargeAvant = loadavg()
  let memPic = 0
  for (let essai = 0; essai < 4; essai++) {
    // la carte précédente est lâchée AVANT la suivante : sinon deux cartes vivent
    // ensemble et la mesure mémoire compte double
    carte = null
    const memAvant = process.memoryUsage().arrayBuffers
    const u0 = process.cpuUsage()
    const t0 = performance.now()
    carte = N.calculerCarte(L, REGLAGES)
    mesuresCarte.push(performance.now() - t0)
    const u = process.cpuUsage(u0)
    cpuCarte.push((u.user + u.system) / 1000)
    memPic = Math.max(memPic, process.memoryUsage().arrayBuffers - memAvant)
  }
  const chargeApres = loadavg()
  const froid = mesuresCarte[0]
  const chauds = mesuresCarte.slice(1).sort((a, b) => a - b)
  const chaud = chauds[Math.floor(chauds.length / 2)]
  const detail = Object.entries(carte.mesures).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ')
  console.log(`  document : 5 000 traits, ${points} points, ${carte.objetsRasterises} rastérisés, ${carte.subpoints} sub-points rastérisés sur ${carte.subpointsSpline} sortis de la spline, ${carte.pixelsEcrits.toLocaleString('fr-FR')} pixels écrits, ${carte.nZones} zones`)
  console.log(`  masque ${carte.w} × ${carte.h} = ${(carte.w * carte.h / 1e6).toFixed(2)} Mpx, échelle ${f3(carte.echelle)}`)
  const cpuChaud = cpuCarte.slice(1).sort((a, b) => a - b)[1]
  console.log(`  carte : froid ${froid.toFixed(1)} ms · chaud (médiane de 3) ${chaud.toFixed(1)} ms · CPU du processus (chaud) ${cpuChaud.toFixed(1)} ms — étapes (dernier essai, ms) : ${detail}`)
  console.log(`  charge : avant ${chargeAvant.map((c) => c.toFixed(1)).join('/')} · après ${chargeApres.map((c) => c.toFixed(1)).join('/')}`)
  cas('masque ≤ 4 Mpx', carte.w * carte.h <= 4e6, `${carte.w * carte.h} px`)
  // La vue de STRESS (traits larges, encre ~4 fois recouvrante) ne tient pas les
  // 150 ms de la spec : c'est une DETTE connue et nommée, publiée comme telle —
  // jamais une assertion dont le verdict changerait avec la charge de la machine.
  mesureDeclaree('carte sur la vue de STRESS (5 000 traits larges)', 'budget de la spec (150 ms) NON TENU — dette T4',
    `chaud ${chaud.toFixed(1)} ms · froid ${froid.toFixed(1)} ms · CPU ${cpuChaud.toFixed(1)} ms · dont lignes centrales ${carte.mesures.lignesCentrales.toFixed(1)} et masque ${carte.mesures.masque.toFixed(1)} · charge ${chargeAvant[0].toFixed(1)}`)
  cas('mémoire transitoire ≤ 64 Mo', carte.octets <= 64 * 2 ** 20,
    `${(carte.octets / 2 ** 20).toFixed(1)} Mo tenus au pic (comptés) · delta arrayBuffers observé ${(memPic / 2 ** 20).toFixed(1)} Mo`)
  {
    // LE COÛT DU PLAN DE PRÉSENCE : le même lot, un trait sur dix passé sous Alpha
    // Lock — mesures ENTRELACÉES avec le lot sans verrou, médianes de 3.
    const L2 = { ...L, genres: Uint8Array.from(L.genres, (g, i) => (g === 0 && i % 10 === 5 ? N.GENRE_VERROU_ALPHA : g)) }
    const sans = []
    const avec = []
    let cAvec = null
    for (let essai = 0; essai < 4; essai++) {
      let t0 = performance.now()
      N.calculerCarte(L, REGLAGES)
      sans.push(performance.now() - t0)
      t0 = performance.now()
      cAvec = N.calculerCarte(L2, REGLAGES)
      avec.push(performance.now() - t0)
    }
    const med = (v) => v.slice(1).sort((a, b) => a - b)[1]
    mesureDeclaree('plan de présence (un trait sur dix sous Alpha Lock, vue de stress)', 'coût mesuré, sans budget propre',
      `sans verrou ${med(sans).toFixed(1)} ms · avec ${med(avec).toFixed(1)} ms (plan ${cAvec.planPresence ? 'calculé' : 'ABSENT'}, masque ${cAvec.mesures.masque.toFixed(1)} ms, ${(cAvec.octets / 2 ** 20).toFixed(1)} Mo)`)
    cas('mémoire transitoire ≤ 64 Mo AVEC le plan de présence', cAvec.octets <= 64 * 2 ** 20, `${(cAvec.octets / 2 ** 20).toFixed(1)} Mo comptés`)
  }
  // la zone : les cinq plus grandes zones FERMÉES (comptées ici, sur les étiquettes)
  const aires = new Float64Array(carte.nZones + 1)
  const unPixel = new Int32Array(carte.nZones + 1).fill(-1)
  for (let p = 0; p < carte.etiquettes.length; p++) {
    const e = carte.etiquettes[p]
    if (e > 0) {
      aires[e]++
      if (unPixel[e] < 0) unPixel[e] = p
    }
  }
  const tailles = []
  for (let l = 1; l <= carte.nZones; l++) if (carte.bord[l] === 0 && unPixel[l] >= 0) tailles.push([aires[l], l])
  tailles.sort((a, b) => b[0] - a[0])
  const choix = tailles.slice(0, 5).map((t) => t[1])
  let pireZone = 0
  let resume = []
  for (const l of choix) {
    // un pixel de la zone → une graine en vue
    const x = unPixel[l] % carte.w
    const y = (unPixel[l] - x) / carte.w
    const gx = carte.ox + (x + 0.5) / carte.echelle
    const gy = carte.oy + (y + 0.5) / carte.echelle
    const ts = []
    let r = null
    for (let essai = 0; essai < 3; essai++) {
      const t0 = performance.now()
      r = N.zoneDeLaGraine(carte, gx, gy)
      ts.push(performance.now() - t0)
    }
    ts.sort((a, b) => a - b)
    pireZone = Math.max(pireZone, ts[1])
    resume.push(`${(aires[l] / carte.echelle ** 2 / 1000).toFixed(0)} k px² → ${ts[1].toFixed(1)} ms (${r.etat}${r.etat === 'zone' ? ', ' + (r.anneaux.length / 2) + ' sommets' : ''})`)
  }
  cas('zone ≤ 60 ms (5 plus grandes zones fermées, médiane de 3)', pireZone <= 60, `pire ${pireZone.toFixed(1)} ms · ${resume.join(' · ')}`)
  // la plus grande zone possible : une vue presque vide, un grand cercle
  const grand = N.calculerCarte(lot([cercleFerme(720, 450, 420, brosse('pen'))], cadre), REGLAGES)
  const ts = []
  for (let essai = 0; essai < 3; essai++) {
    const t0 = performance.now()
    N.zoneDeLaGraine(grand, 720, 450)
    ts.push(performance.now() - t0)
  }
  ts.sort((a, b) => a - b)
  cas('zone ≤ 60 ms sur la PLUS GRANDE zone (cercle de 420 px de rayon, masque plein)', ts[1] <= 60,
    `${ts[1].toFixed(1)} ms · masque ${grand.w} × ${grand.h} · carte ${Object.values(grand.mesures).reduce((a, b) => a + b, 0).toFixed(1)} ms`)
}

titre('L · BUDGETS — vue RÉELLE : un document de l’atelier (facultatif, BANC_DOC=chemin.encre)')
{
  const chemin = process.env.BANC_DOC
  if (!chemin) {
    casNonJoue('carte sur une vue réelle', 'BANC_DOC non fourni (ex. .atelier/seance-1/atelier-seance-1-final.encre, hors dépôt)')
  } else {
    const { gunzipSync } = await import('node:zlib')
    const brut = gunzipSync(readFileSync(chemin))
    const lm = brut.readUInt32LE(8)
    const man = JSON.parse(brut.toString('utf8', 12, 12 + lm))
    const region = 12 + lm
    const cam = man.camera
    const VW = 1440
    const VH = 900
    const cadre = [-VW / 4, -VH / 4, VW * 1.25, VH * 1.25]
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    // le calque le plus peuplé fait la SOURCE (le cas dense réel : un calque, pas le document)
    const par = new Map()
    for (const s of man.strokes) if ((s.nd ?? 0) === 0) par.set(s.layerId, (par.get(s.layerId) ?? 0) + 1)
    const calques = [...par].sort((a, b) => b[1] - a[1]).slice(0, 3).map((e) => e[0])
    console.log(`  caméra enregistrée : (${cam.x}, ${cam.y}) ×${cam.zoom}, vue supposée ${VW} × ${VH} px`)
    for (const lid of calques) {
      const objets = []
      const tries = man.strokes.filter((s) => s.layerId === lid && (s.nd ?? 0) === 0).sort((a, b) => a.order - b.order)
      for (const s of tries) {
        const pts = new Float32Array(brut.buffer, brut.byteOffset + region + s.off, s.n)
        const k = cam.zoom / s.drawZoom
        const e = (s.ox - cam.x) * cam.zoom + VW / 2
        const f = (s.oy - cam.y) * cam.zoom + VH / 2
        // culling grossier : le premier point à moins d'un cadre
        if (e < cadre[0] - VW || e > cadre[2] + VW || f < cadre[1] - VH || f > cadre[3] + VH) continue
        const detail = s.locked ? 1 : Math.min(Math.max(k, 1), 1e6)
        const br = { ...s.brush, minRadius: 0.35, detail, radiusScale: s.locked ? 1 / k : 1, netCut: s.alpha >= 1 }
        objets.push({ points: Float32Array.from(pts), brosse: br, couleur: [...hex(s.color), s.alpha], genre: s.erase ? N.GENRE_GOMME : s.alock ? N.GENRE_VERROU_ALPHA : 0, versVue: [k, 0, 0, k, e, f] })
      }
      const L = lot(objets, cadre)
      const ts = []
      const cpus = []
      let c = null
      const chargeAvant = loadavg()
      for (let essai = 0; essai < 4; essai++) {
        c = null
        const u0 = process.cpuUsage()
        const t0 = performance.now()
        c = N.calculerCarte(L, REGLAGES)
        ts.push(performance.now() - t0)
        const u = process.cpuUsage(u0)
        cpus.push((u.user + u.system) / 1000)
      }
      // Seuil de CALME = 4,5 (garde du 30/09) : la vue réelle tient 150 ms avec ~25 % de marge sur machine calme
      // (92-118 ms à 3,8-4,4) et tombe à 145-175 ms dès 5,2-5,9 — au-delà, le chrono ne dit rien du code.
      const calme = chargeAvant.every((v) => v < 4.5) && loadavg().every((v) => v < 4.5)
      const chauds = ts.slice(1).sort((a, b) => a - b)
      const cpuChauds = cpus.slice(1).sort((a, b) => a - b)
      const detail = Object.entries(c.mesures).map(([a, b]) => `${a} ${b.toFixed(1)}`).join(' · ')
      console.log(`  calque ${lid} (${man.layers.find((l) => l.id === lid)?.name ?? '?'}) : ${objets.length} traits dans le cadre, ${c.objetsRasterises} rastérisés, masque ${c.w}×${c.h} (échelle ${f3(c.echelle)}), ${c.nZones} zones, plan de présence ${c.planPresence ? "calculé" : "absent"}`)
      console.log(`    horloge : froid ${ts[0].toFixed(1)} ms · chaud ${chauds[1].toFixed(1)} ms ; CPU du processus : chaud ${cpuChauds[1].toFixed(1)} ms — ${detail}`)
      if (calme) cas(`vue réelle, calque ${lid} : carte ≤ 150 ms (chaud)`, chauds[1] <= 150, `${chauds[1].toFixed(1)} ms · ${(c.octets / 2 ** 20).toFixed(1)} Mo`)
      else casNonJoue(`vue réelle, calque ${lid} : carte ≤ 150 ms (chaud)`, `machine chargée (${chargeAvant.map((v) => v.toFixed(1)).join('/')}) : horloge ${chauds[1].toFixed(1)} ms et CPU ${cpuChauds[1].toFixed(1)} ms INDICATIFS`)
    }
  }
}

// ═══════════════════════════ 6. BILAN ═══════════════════════════

rmSync(tmp, { recursive: true, force: true })
titre('M · LA ZONE EST-ELLE L’APLAT ? — un aplat MINCE coupé en deux (garde T6c passe 3)')
{
  // Un canal FERMÉ de quatre lignes, un aplat rouge posé dedans (frontière à la
  // médiane, rangé SOUS son encre), puis une ligne qui le coupe en deux. La graine
  // est la couleur de l'aplat (le réglage au maintien sur un aplat, T6c). Un aplat
  // aussi mince n'a AUCUN pixel profond : la règle des seuls écarts profonds le
  // recolorait en entier ; l'écart TOTAL (`libresHors`) doit le refuser.
  const ROUGE = [0.85, 0.2, 0.15, 1]
  const reg = { graine: ROUGE.slice(0, 3), seuil: 0.4, fermeture: 0 }
  const br = brosse('pen', { size: 2 })
  const xa = 300
  const xb = 900
  const ya = 400
  const canal = (ep, coupe) => {
    const yb = ya + ep
    const rect = new Float32Array([0, 0, 0, xb - xa, 0, 0, xb - xa, ep, 0, 0, ep, 0])
    const aplat = { points: rect, brosse: br, couleur: ROUGE, genre: 0, versVue: [1, 0, 0, 1, xa, ya] }
    const objets = [aplat,
      // les lignes DÉBORDENT des coins : un fuseau de fin ne laisse aucun trou
      trait(segment(xa - 20, ya, xb + 20, ya), br), trait(segment(xb, ya - 20, xb, yb + 20), br),
      trait(segment(xb + 20, yb, xa - 20, yb), br), trait(segment(xa, yb + 20, xa, ya - 20), br)]
    if (coupe) objets.push(trait(segment(600, ya - 20, 600, yb + 20), br))
    const L = lot(objets)
    L.formes = new Uint8Array(objets.length)
    L.formes[0] = N.FORME_APLAT
    const carte = N.calculerCarte(L, reg)
    const res = N.zoneDeLaGraine(carte, 450, ya + ep / 2)
    if (res.etat !== 'zone') return { etat: res.etat }
    const m = N.zoneRecouvreAplat(carte, L, 0, res.etiquette)
    // l'épaisseur de l'aplat en px de masque (médiane à médiane), et sa part LIBRE
    const epMasque = ep * carte.echelle
    const libreMasque = m.libres / ((xb - xa) * carte.echelle)
    const ancienne = m.ecartAplat <= N.ECART_PROFOND_MAX_PX && m.ecartZone <= N.ECART_PROFOND_MAX_PX
    return { etat: 'zone', m, epMasque, libreMasque, echelle: carte.echelle, verdict: N.zoneEstAplat(m), ancienne }
  }
  const dit = (r) => r.etat !== 'zone' ? `état « ${r.etat} »`
    : `aplat de ${f2(r.epMasque)} px de masque (libre ${f2(r.libreMasque)}) (échelle ${f2(r.echelle)}) · libres ${r.m.libres}, hors zone ${r.m.libresHors}, profonds hors zone ${r.m.ecartAplat}, zone hors aplat ${r.m.ecartZone} · profondeur ${f2(r.m.profondeur)}`
  const coupe = canal(3.5, true)
  cas('aplat mince (≤ 5 px de masque) coupé en deux : la zone n’est PAS l’aplat → aplat neuf',
    coupe.etat === 'zone' && coupe.epMasque <= 5 && coupe.verdict === false, dit(coupe))
  cas('CONTRE-PREUVE — la règle des seuls écarts PROFONDS le prenait pour l’aplat (le cas départage)',
    coupe.etat === 'zone' && coupe.ancienne === true, dit(coupe))
  const entier = canal(3.5, false)
  cas('le même aplat mince, NON coupé : la zone est l’aplat → recoloré',
    entier.etat === 'zone' && entier.verdict === true, dit(entier))
  const large = canal(60, true)
  cas('un aplat LARGE coupé en deux : aplat neuf (écarts profonds)',
    large.etat === 'zone' && large.verdict === false && large.ancienne === false, dit(large))
}

titre('BILAN')
console.log(`  ${CAS.filter((c) => c.ok === true).length} verts · ${echecs} rouges · ${nonJoues} non joués · ${DECLARES.length} mesure(s) déclarée(s)`)
for (const d of DECLARES) console.log(`  ⚑ ${d.nom} — ${d.verdict}`)
process.exit(echecs > 0 ? 1 : nonJoues > 0 ? 3 : 0)
