/**
 * BANC DES PLANS DE COUPE — la plomberie transporte-t-elle son colis ?
 *
 * Deux bloquants rendus par les gardes adverses sur `fb35589`, tous deux de
 * GÉOMÉTRIE PURE — donc mesurables sans navigateur, exactement, et sans un seul
 * pixel d'incertitude :
 *
 *  · **la FENÊTRE** (`tessellate.ts`, `PLAN_LAISSE`) doit satisfaire DEUX
 *    exigences OPPOSÉES : s'OUVRIR sur un ruban transverse (sans quoi le plan
 *    est inerte et le croissant de Reda revient) et se FERMER quand le morceau
 *    part longer le plan (sans quoi le plan de DÉPART tranche l'embout de
 *    l'AUTRE bout, 200 px plus loin). Une fenêtre qui ne satisfait qu'une des
 *    deux passe pour bonne si on ne mesure que celle-là — c'est exactement ce
 *    qui est arrivé au loquet `h >= r` proposé en revue, qui ferme AU
 *    SUB-POINT 0 d'un ruban transverse (r y vaut 0,51 contre h = 0,70) ;
 *  · **le PLAN HÉRITÉ** (`transverse.ts`, `planTrait0`/`planTraitN`) : un bout
 *    de morceau qui EST le bout du parent doit recevoir le plan que le parent
 *    portait, LU sur sa brosse — jamais une devinette refaite sur le premier
 *    segment, qui sur un ruban transverse est le segment de FRONTIÈRE, décalé
 *    latéralement, et ment de ~64°.
 *
 * POURQUOI CE BANC N'EST PAS DANS LE NAVIGATEUR, et pourquoi ce n'est pas une
 * facilité : les deux grandeurs mesurées ici sont des ANGLES et des AIRES DE
 * TRIANGLES, pas des pixels d'écran. Les faire transiter par un rendu ajouterait
 * un anticrénelage, un LOD et une caméra entre la question et sa réponse, sans
 * rien prouver de plus. Le code exécuté est le code de PRODUCTION : `src/` est
 * transpilé à chaque exécution par esbuild, jamais recopié (leçon n°66 — un
 * oracle recopié diverge au premier correctif appliqué à un seul des deux).
 */

import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { journal } from './harnais.mjs'

/* ─────────────────── le code de PRODUCTION, transpilé ─────────────────── */

const RACINE = process.cwd()
const dir = await mkdtemp(join(tmpdir(), 'banc-plans-'))
async function charger(src, nom) {
  const out = join(dir, nom)
  await build({ entryPoints: [src], bundle: true, format: 'esm', outfile: out, logLevel: 'error' })
  return import(pathToFileURL(out).href)
}
const T = await charger('src/tessellate.ts', 'tess.mjs')

/**
 * LE TESSELLATEUR SOUS LA RÈGLE B — « la laisse seule », l'état d'AVANT la borne
 * du bout d'en face. Il ne sert qu'aux TÉMOINS : un cas qui compare son résultat
 * à celui de la règle d'avant n'a aucun chiffre rond à choisir, et sa borne suit
 * la géométrie au lieu d'être re-calibrée à chaque rayon.
 *
 * La substitution est faite sur le SOURCE, et elle ASSERTE d'avoir trouvé ses
 * deux lignes : le jour où la fenêtre change de forme, ce banc s'arrête net au
 * lieu de comparer silencieusement à autre chose (leçon n°104).
 */
/** Le tessellateur SANS rabattement de quad — `QUAD_LAISSE = 0` ferme la fenêtre
 * du quad et rien d'autre. Il isole l'effet du rabattement : le comparer au plan
 * DEVINÉ ne l'isole PAS, puisque la devinette clippe les quads elle aussi. */
const LIGNE_QUAD = 'const QUAD_LAISSE = 1.4'
const TQ = await (async () => {
  const brut = await readFile(join(RACINE, 'src/tessellate.ts'), 'utf8')
  if (!brut.includes(LIGNE_QUAD)) throw new Error(`ligne introuvable : « ${LIGNE_QUAD} »`)
  const out = join(dir, 'tessQ.mjs')
  await build({
    stdin: {
      contents: brut.replace(LIGNE_QUAD, 'const QUAD_LAISSE = 0'),
      resolveDir: join(RACINE, 'src'),
      loader: 'ts',
      sourcefile: 'tessellate.ts',
    },
    bundle: true,
    format: 'esm',
    outfile: out,
    logLevel: 'error',
  })
  return import(pathToFileURL(out).href)
})()

/**
 * La règle A vit depuis B58 dans `fenetreFournie` — la pièce PARTAGÉE avec
 * l'export vectoriel, que `tessellateStroke` n'appelle que sous un plan FOURNI.
 * Le témoin « la laisse seule » remplace donc son corps, et rien d'autre.
 */
const REGLE_A = [
  '  return Math.max(r, Math.min(r * PLAN_LAISSE, arcTotal - rOppose))',
]
const TB = await (async () => {
  const brut = await readFile(join(RACINE, 'src/tessellate.ts'), 'utf8')
  for (const l of REGLE_A) if (!brut.includes(l)) throw new Error(`règle A introuvable dans le source : « ${l} »`)
  const out = join(dir, 'tessB.mjs')
  await build({
    stdin: {
      contents: brut.replace(REGLE_A[0], '  return r * PLAN_LAISSE'),
      resolveDir: join(RACINE, 'src'),
      loader: 'ts',
      sourcefile: 'tessellate.ts',
    },
    bundle: true,
    format: 'esm',
    outfile: out,
    logLevel: 'error',
  })
  return import(pathToFileURL(out).href)
})()
const V = await charger('src/transverse.ts', 'transverse.mjs')
/**
 * LE DÉCOUPEUR SOUS LA RÈGLE D'AVANT — `planFrontiere` neutralisé, c'est-à-dire
 * le plan = la TANGENTE du parent, l'état de `fdb8dd7`. Il ne sert qu'au TÉMOIN
 * du cas 17 : une grandeur d'encre détruite ne veut rien dire sans le nombre que
 * la version d'avant rendait sur LA MÊME géométrie. La substitution ASSERTE
 * d'avoir trouvé sa ligne (leçon n°104).
 */
const SRC_TRANSVERSE = await readFile(join(RACINE, 'src/transverse.ts'), 'utf8')
const SIG_PLAN = 'function planFrontiere(poly: number[], stx: number, sty: number): [number, number] | undefined {'
const VT = await (async () => {
  const brut = await readFile(join(RACINE, 'src/transverse.ts'), 'utf8')
  if (!brut.includes(SIG_PLAN)) throw new Error(`signature introuvable : « ${SIG_PLAN} »`)
  const out = join(dir, 'transverseTan.mjs')
  await build({
    stdin: {
      contents: brut.replace(SIG_PLAN, SIG_PLAN + '\n  return undefined // TÉMOIN : la tangente du parent'),
      resolveDir: join(RACINE, 'src'),
      loader: 'ts',
      sourcefile: 'transverse.ts',
    },
    bundle: true,
    format: 'esm',
    outfile: out,
    logLevel: 'error',
  })
  return import(pathToFileURL(out).href)
})()

const j = journal('BANC DES PLANS DE COUPE — fenêtre et héritage')

/* ───────────────────────── les grandeurs, annoncées ───────────────────────── */

/** Brosse du banc `coupe-biais` : Surligneur 40, opaque (`netCut`), sans fuseau.
 * `detail: 1` et `radiusScale: 1` = caméra au repos, pour que les longueurs du
 * tessellateur soient EN PX DE DESSIN et comparables au rayon du trait. */
const BROSSE = {
  size: 40, bakedRadius: true, exactCenterline: true, netCut: true,
  detail: 1, radiusScale: 1, minRadius: 0.35,
}
/** Rayon du trait cible, en px de dessin (= size / 2). */
const R = 20
/** Pas de tracé, en px de dessin — celui que `getStrokePoints` produit à cette
 * taille, relevé et non supposé (cf. la prémisse). */
const PAS = 8.3
/** Pente de la bande du lasso : 81°, le régime où le défaut de Reda existe
 * vraiment (cf. `banc-coupe-biais.mjs`). */
const PENTE = 6

/** Écart d'angle toléré entre un plan hérité et le plan du parent, en degrés.
 * Ce n'est PAS un seuil de qualité : les deux doivent être le MÊME nombre. Il
 * n'existe que pour ne pas comparer deux flottants à l'égalité stricte. Le
 * défaut qu'il attrape vaut 64°, soit 128 fois cette borne. */
const ANGLE_MAX = 0.5

/* ───────────────────────────── instruments ───────────────────────────── */

/** Un trait HORIZONTAL baké de rayon constant — tout plan de coupe posé par le
 * lasso sur lui a donc un azimut connu d'avance. */
function traitHorizontal(x1 = 500) {
  const p = []
  for (let x = 0; x <= x1; x += PAS) p.push(x, 0, R)
  return Float32Array.from(p)
}
/** La bande oblique du banc `coupe-biais`, centrée en `x`. */
function bande(x, largeur = 60) {
  const d = 100 / PENTE
  return [x - d, -100, x + d, 100, x + d + largeur, 100, x - d + largeur, -100]
}
const azimut = (d) => (d === undefined ? null : (Math.atan2(d[1], d[0]) * 180) / Math.PI)

/** Rasterisation des triangles rendus, en px². Aucun anticrénelage : un pixel
 * est dedans ou dehors, ce qui est la seule règle qui ne fabrique pas d'écart
 * entre deux mesures qu'on veut comparer. */
const S = 2
function aire(geo, X0, X1, Y0, Y1) {
  const W = Math.round((X1 - X0) * S), H = Math.round((Y1 - Y0) * S)
  const g = new Uint8Array(W * H), p = geo.positions, idx = geo.indices
  for (let t = 0; t < geo.indexCount; t += 3) {
    const a = idx[t] * 2, b = idx[t + 1] * 2, c = idx[t + 2] * 2
    const ax = p[a], ay = p[a + 1], bx = p[b], by = p[b + 1], cx = p[c], cy = p[c + 1]
    for (let gy = Math.max(0, Math.floor((Math.min(ay, by, cy) - Y0) * S)); gy <= Math.min(H - 1, Math.ceil((Math.max(ay, by, cy) - Y0) * S)); gy++)
      for (let gx = Math.max(0, Math.floor((Math.min(ax, bx, cx) - X0) * S)); gx <= Math.min(W - 1, Math.ceil((Math.max(ax, bx, cx) - X0) * S)); gx++) {
        if (g[gy * W + gx]) continue
        const px = X0 + (gx + 0.5) / S, py = Y0 + (gy + 0.5) / S
        const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by)
        const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy)
        const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay)
        if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) g[gy * W + gx] = 1
      }
  }
  return { g, W, H }
}
function tess(pts, opts, M = T) {
  const g = M.tessellateStroke(Float32Array.from(pts), opts)
  // COPIE : les tampons de `tessellateStroke` sont partagés au niveau module.
  return { positions: g.positions.slice(0, g.vertexCount * 2), indices: g.indices.slice(0, g.indexCount), indexCount: g.indexCount }
}
/** L'encre que le PLAN retire, comparée au MÊME morceau sans plan (donc au
 * chemin d'avant le correctif). Deux jeux de pixels, et les DEUX sens comptés :
 * une métrique d'union serait aveugle à deux défauts qui se compensent. */
function effetDuPlan(pts, opts, plan, box) {
  const A = aire(tess(pts, opts), ...box)
  const B = aire(tess(pts, { ...opts, ...plan }), ...box)
  let retire = 0, ajoute = 0, ref = 0
  for (let i = 0; i < A.g.length; i++) {
    if (A.g[i]) ref++
    if (A.g[i] && !B.g[i]) retire++
    if (!A.g[i] && B.g[i]) ajoute++
  }
  const k = S * S
  return { ref: ref / k, retire: retire / k, ajoute: ajoute / k }
}
/**
 * L'ENCRE RETIRÉE, VENTILÉE PAR BOUT — près de la COUPURE ou près de l'AUTRE
 * bout. Le delta seul ne le dit pas, et c'est ce qui m'a fait écrire un cas qui
 * CERTIFIAIT un défaut : sur un morceau court, 92 % de ce que le plan retirait
 * était l'embout de l'autre bout, pas le croissant de la coupure. Deux
 * grandeurs de signe OPPOSÉ additionnées en un seul nombre, et le nombre passait
 * pour un gain.
 */
function effetParBout(pts, opts, plan, box, M = T) {
  const A = aire(tess(pts, opts, M), ...box)
  const B = aire(tess(pts, { ...opts, ...plan }, M), ...box)
  const n = pts.length / 3
  const dx0 = pts[0]
  const dy0 = pts[1]
  const fx = pts[(n - 1) * 3]
  const fy = pts[(n - 1) * 3 + 1]
  const [X0, X1, Y0, Y1] = box
  const W = Math.round((X1 - X0) * S)
  let pres = 0
  let loin = 0
  for (let gy = 0; gy < A.g.length / W; gy++)
    for (let gx = 0; gx < W; gx++) {
      const i = gy * W + gx
      if (!(A.g[i] && !B.g[i])) continue
      const px = X0 + (gx + 0.5) / S
      const py = Y0 + (gy + 0.5) / S
      if (Math.hypot(px - dx0, py - dy0) <= Math.hypot(px - fx, py - fy)) pres++
      else loin++
    }
  const px2 = S * S
  return { pres: pres / px2, loin: loin / px2 }
}

/** Recul du plan en arrière de l'extrémité, en px de dessin : `0,7 / apparent`,
 * et `apparent = 1` à `detail: 1` / `radiusScale: 1` (cf. la prémisse). */
const EPS_PLAN = 0.7

/**
 * L'ENCRE PEINTE AU-DELÀ DES PLANS — le SURPLUS, c'est-à-dire ce qu'un morceau
 * emporte EN TROP quand on le déplace. C'est la moitié que l'oracle « découper ne
 * détruit pas d'encre » ne regarde pas, et c'est celle qui contient le constat
 * fondateur de Reda : un bout de coupe qui redevient ROND.
 *
 * Les deux plans sont ceux que `tessellate.ts` pose : par le premier (dernier)
 * sub-point, reculé de `eps` vers l'EXTÉRIEUR, de normale `dirStart` (resp.
 * `−dirEnd`). On compte l'encre à `dot(P − p, n) < 0` pour l'un OU l'autre.
 */
function encreAuDela(pts, opts, dirS, dirE, box) {
  const g = aire(tess(pts, opts), ...box)
  const n = pts.length / 3
  const [X0, X1, Y0, Y1] = box
  const W = Math.round((X1 - X0) * S)
  const plans = []
  if (dirS !== undefined) plans.push([pts[0] - dirS[0] * EPS_PLAN, pts[1] - dirS[1] * EPS_PLAN, dirS[0], dirS[1]])
  if (dirE !== undefined)
    plans.push([
      pts[(n - 1) * 3] + dirE[0] * EPS_PLAN,
      pts[(n - 1) * 3 + 1] + dirE[1] * EPS_PLAN,
      -dirE[0],
      -dirE[1],
    ])
  let au = 0
  for (let gy = 0; gy < g.g.length / W; gy++)
    for (let gx = 0; gx < W; gx++) {
      if (!g.g[gy * W + gx]) continue
      const px = X0 + (gx + 0.5) / S
      const py = Y0 + (gy + 0.5) / S
      for (const [qx, qy, nx, ny] of plans)
        if ((px - qx) * nx + (py - qy) * ny < 0) {
          au++
          break
        }
    }
  return au / (S * S)
}

/** Recentre un ruban sur son premier point — ce que `splitStroke` fait. */
function rebase(points) {
  const out = []
  const fx = points[0], fy = points[1]
  for (let i = 0; i < points.length / 3; i++) out.push(points[i * 3] - fx, points[i * 3 + 1] - fy, points[i * 3 + 2])
  return out
}

/* ═══════════════════════════ PRÉMISSE ═══════════════════════════ */

const bake0 = traitHorizontal()
const poly0 = bande(220)
const rubans0 = V.rubansDepuisSections(bake0, V.sectionsTransverses(bake0, poly0), true, true, undefined, undefined, poly0)
const pris0 = rubans0.filter((r) => r.inside)
j.cas(
  'prémisse · la coupe transverse a bien lieu, sur la géométrie annoncée',
  `≥ 1 ruban PRIS, trait horizontal de rayon ${R}, bande de pente ${PENTE}`,
  `${rubans0.length} rubans dont ${pris0.length} pris · rayon nominal ${bake0[2]} · pas ${(bake0[3] - bake0[0]).toFixed(1)} px`,
  pris0.length >= 1 && bake0[2] === R,
)

/* ═════════════ 1-2. LA FENÊTRE — les deux exigences OPPOSÉES ═════════════ */

/**
 * ── 1. LE RUBAN TRANSVERSE : la fenêtre doit S'OUVRIR ──
 * Le plan doit RETIRER de l'encre — le croissant que Reda voyait. Zéro retiré
 * signifierait « plan posé, fenêtre fermée, plan inerte » : c'est l'état
 * d'AVANT `fb35589` (mesuré : 2 px² retirés), et c'est ce que produirait le
 * loquet `h >= r`, qui ferme au sub-point 0 parce que le ruban y NAÎT EN POINTE.
 */
const rubanPris = pris0[0]
const effetRuban = rubanPris === undefined ? null
  : effetDuPlan(rebase(rubanPris.points), { ...BROSSE, capStart: rubanPris.capStart, capEnd: rubanPris.capEnd },
      { cutStartDir: rubanPris.dirStart, cutEndDir: rubanPris.dirEnd }, [-120, 120, -60, 60])
j.cas(
  '1 · sur un RUBAN TRANSVERSE, la fenêtre s’ouvre et le plan tranche',
  'le plan retire ≥ 100 px² au ruban pris (0 = plan inerte, l’état d’avant le correctif)',
  effetRuban === null ? 'PRÉMISSE FAUSSE — aucun ruban pris' : `réf ${effetRuban.ref} px² · RETIRÉ ${effetRuban.retire} px² · ajouté ${effetRuban.ajoute} px²`,
  effetRuban !== null && effetRuban.retire >= 100,
)

/**
 * ── 2. LE COUDE : la fenêtre doit se FERMER ──
 *
 * Un morceau de rayon 20 qui tourne à 90° cinq pixels après sa coupure, puis
 * descend 200 px PARALLÈLEMENT au plan. Sa distance au plan PLAFONNE à 5,70 —
 * donc ni `h`, ni une avance cumulée `Σ|Δ·n|` (qui plafonne à 5,00) ne
 * referment jamais la fenêtre, et le plan de DÉPART finit par trancher à plat
 * l'embout de l'AUTRE bout : 210 px² d'encre valide mangés, mesurés en revue.
 * Seul l'ARC croît toujours.
 *
 * ⚠️ CE CAS A ÉTÉ RÉÉCRIT PARCE QUE SON ORACLE MENTAIT. Il mesurait le delta
 * « avec plan / sans plan » sur un morceau ISOLÉ — la forme même que la
 * relecture adverse avait retirée d'un de ses propres constats. Un morceau isolé
 * n'a pas de VOISIN : tout ce que le plan lui retire compte comme perdu, y
 * compris ce que l'autre moitié de la coupure fournit. Mis en défaut par le
 * rabattement des quads, qui l'a fait passer de 15,8 à 266 px² alors que le
 * document, lui, ne perdait RIEN : sur le même coude coupé en DEUX et comparé à
 * son parent, la réunion manque **0,0 px²** sans rabattement comme avec (8,5 px²
 * sur 11 499 à la laisse retenue, soit 0,07 %).
 *
 * Il mesure donc maintenant l'ORACLE 2 — la réunion des deux morceaux contre le
 * PARENT, la seule forme qui dise si l'encre appartenait à quelqu'un. Le défaut
 * qu'il attrape est intact : c'est l'embout ROND du bout opposé, que personne
 * d'autre ne fournit et qu'une fenêtre qui ne se ferme pas tranche à plat.
 */
const COUDE_MAX = 50
/** L'équerre : 60 px vers +x, puis 200 px vers +y — coupée à l'angle, plan
 * `[1, 0]` (la tangente du bras horizontal), les deux morceaux le portant. */
const equerre = (() => {
  const p = []
  for (let x = -60; x <= 0; x++) p.push(x, 0, R)
  for (let y = 1; y <= 200; y++) p.push(0, y, R)
  return p
})()
const I_COUPE = 61
const BOITE = [-120, 120, -120, 260]
const coudeManque = (() => {
  const P = aire(tess(equerre, { ...BROSSE, capStart: true, capEnd: true }), ...BOITE)
  const gA = aire(tess(equerre.slice(0, I_COUPE * 3), { ...BROSSE, capStart: true, capEnd: false, cutEndDir: [1, 0] }), ...BOITE)
  const gB = aire(tess(equerre.slice((I_COUPE - 1) * 3), { ...BROSSE, capStart: false, capEnd: true, cutStartDir: [1, 0] }), ...BOITE)
  let ref = 0
  let manque = 0
  for (let i = 0; i < P.g.length; i++)
    if (P.g[i]) {
      ref++
      if (!gA.g[i] && !gB.g[i]) manque++
    }
  const px = S * S
  return { ref: ref / px, manque: manque / px }
})()
j.cas(
  '2 · sur un morceau qui part LONGER son plan, la fenêtre se referme',
  `réunion des deux morceaux contre le parent : ≤ ${COUDE_MAX} px² manquants (210 px² au constat)`,
  `parent ${coudeManque.ref} px² · MANQUE ${coudeManque.manque} px²`,
  coudeManque.manque <= COUDE_MAX,
)

/* ═════ 3. LE PLAN HÉRITÉ — lu sur le parent, jamais redeviné ═════ */

/**
 * ── 3. LA RECOUPE TRANSVERSE ──
 * Le morceau pris ci-dessus est un ruban transverse : ses deux bouts sont des
 * coupures PLATES portant le plan `[1, 0]` (le trait est horizontal). On le
 * redécoupe EN TRAVERS par une seconde bande. Tout ruban neuf dont un bout est
 * un bout DU PARENT doit rendre le plan du parent, au degré près.
 *
 * Le défaut, mesuré à `fb35589` : `tangenteBout(0, 1)` lit le PREMIER SEGMENT du
 * morceau — qui, sur un ruban transverse, est le segment de frontière décalé
 * latéralement. Relevé indépendamment par deux relectures : **−64,1°** et
 * **−64,3°** là où 0° est la seule réponse possible.
 */
function recouperTransverse(ruban, planS, planE, x) {
  const pts = Float32Array.from(rebase(ruban.points))
  const poly = bande(x - ruban.points[0], 30)
  const secs = V.sectionsTransverses(pts, poly)
  return V.rubansDepuisSections(pts, secs, ruban.capStart, ruban.capEnd, planS, planE, poly)
}
const parentPts = rubanPris === undefined ? null : rebase(rubanPris.points)
const enfants = rubanPris === undefined ? [] : recouperTransverse(rubanPris, rubanPris.dirStart, rubanPris.dirEnd, 240)
/**
 * QUELS BOUTS SONT HÉRITÉS, et comment on le sait SANS le supposer : un ruban
 * neuf a hérité du bout de son parent quand son premier (dernier) point EST le
 * premier (dernier) point du parent. Tous les autres bouts sont des frontières
 * du SECOND lasso, et leur plan est légitimement celui de ce lasso-là — sur un
 * parent SLANTÉ (un ruban transverse l'est par construction : il traverse la
 * largeur), il vaut 63,4° et non 0°, et l'asserter à 0° serait asserter faux.
 * C'est le piège que ce cas a failli poser : la borne « tout plan vaut 0° » est
 * vraie du trait ORIGINAL, pas d'un morceau de lui.
 */
const herites = []
if (parentPts !== null) {
  const pn = parentPts.length / 3
  for (const r of enfants) {
    // ⚠️ On compare les points dans le repère DU PARENT, donc `r.points` tel
    // quel : `rebase` ramènerait chaque ruban sur SON premier point, et la
    // coïncidence qu'on cherche disparaîtrait — tous les rubans commenceraient
    // en (0, 0) et se déclareraient héritiers.
    const rn = r.points.length / 3
    if (r.points[0] === parentPts[0] && r.points[1] === parentPts[1] && r.dirStart !== undefined)
      herites.push({ bout: 'début', az: azimut(r.dirStart), attendu: azimut(rubanPris.dirStart) })
    if (
      r.points[(rn - 1) * 3] === parentPts[(pn - 1) * 3] &&
      r.points[(rn - 1) * 3 + 1] === parentPts[(pn - 1) * 3 + 1] &&
      r.dirEnd !== undefined
    )
      herites.push({ bout: 'fin', az: azimut(r.dirEnd), attendu: azimut(rubanPris.dirEnd) })
  }
}
const pire = herites.reduce((m, h) => Math.max(m, Math.abs(h.az - h.attendu)), 0)
const gRecoupe =
  rubanPris === undefined ? 'PRÉMISSE FAUSSE — aucun ruban pris à recouper'
    : enfants.length < 2 ? `PRÉMISSE FAUSSE — ${enfants.length} ruban(s) : la recoupe n’a pas eu lieu`
      : rubanPris.dirStart === undefined && rubanPris.dirEnd === undefined ? 'PRÉMISSE FAUSSE — le parent ne porte AUCUN plan : il n’y a rien à hériter'
        : herites.length === 0 ? 'PRÉMISSE FAUSSE — aucun bout hérité : le cas asserterait sur un ensemble VIDE (leçon n°101)'
          : null
j.cas(
  '3 · à la RECOUPE, le plan du bout du parent est LU, pas redeviné',
  `chaque bout HÉRITÉ rend le plan du parent au degré près (écart ≤ ${ANGLE_MAX}°)`,
  gRecoupe ??
    `${herites.length} bout(s) hérité(s) : ` +
      herites.map((h) => `${h.bout} ${h.az.toFixed(1)}° vs parent ${h.attendu.toFixed(1)}°`).join(' · ') +
      ` · pire écart ${pire.toFixed(1)}°`,
  gRecoupe === null && pire <= ANGLE_MAX,
)

/* ═════ 4-5. LA LAISSE — les deux régimes qu'elle arbitre, mesurés ═════ */

/**
 * Un trait dont la LIGNE CENTRALE est un arc de rayon de courbure `Rc`, à rayon
 * de brosse constant. C'est le régime que la revue avait laissé ouvert sur la
 * fenêtre : la normale du parent y TOURNE, ce qui ne change rien à l'arc (il
 * croît toujours) mais changeait tout à l'avance cumulée `Σ|Δ·n|`, qui pouvait
 * sur-accumuler et fermer avant `h = r`.
 */
function arcParent(Rc, longueur = 500) {
  const p = []
  for (let s = 0; s <= longueur; s += PAS) {
    const a = s / Rc
    p.push(Rc * Math.sin(a), Rc * (1 - Math.cos(a)), R)
  }
  return Float32Array.from(p)
}
/** La bande oblique du banc, posée sur la TANGENTE LOCALE de l'arc à l'abscisse
 * curviligne `s0` — sinon, sur un arc serré, elle raterait le trait. */
function bandeSur(bake, s0, largeur = 60, pente = PENTE) {
  const i = Math.min(bake.length / 3 - 2, Math.max(1, Math.round(s0 / PAS)))
  const cx = bake[i * 3], cy = bake[i * 3 + 1]
  const L = Math.hypot(bake[(i + 1) * 3] - bake[(i - 1) * 3], bake[(i + 1) * 3 + 1] - bake[(i - 1) * 3 + 1])
  const ux = (bake[(i + 1) * 3] - bake[(i - 1) * 3]) / L
  const uy = (bake[(i + 1) * 3 + 1] - bake[(i - 1) * 3 + 1]) / L
  const d = 100 / pente
  const P = (a, b) => [cx + ux * a - uy * b, cy + uy * a + ux * b]
  return [...P(-d, -100), ...P(d, 100), ...P(d + largeur, 100), ...P(-d + largeur, -100)]
}

/**
 * LA MÊME BANDE, mais TRAPÉZOÏDALE : ses deux arêtes coupantes n'ont PAS la même
 * pente, donc les deux coupures n'ont pas le même plan. C'est la seule forme qui
 * distingue « apparier avec le côté OPPOSÉ » de « apparier avec n'importe qui » —
 * sur un parallélogramme les deux arêtes sont parallèles et un appariement du
 * mauvais côté rend la MÊME valeur, donc passe inaperçu (sabotage joué).
 */
function bandeTrapeze(bake, s0, largeur, penteA, penteB) {
  const i = Math.min(bake.length / 3 - 2, Math.max(1, Math.round(s0 / PAS)))
  const cx = bake[i * 3], cy = bake[i * 3 + 1]
  const L = Math.hypot(bake[(i + 1) * 3] - bake[(i - 1) * 3], bake[(i + 1) * 3 + 1] - bake[(i - 1) * 3 + 1])
  const ux = (bake[(i + 1) * 3] - bake[(i - 1) * 3]) / L
  const uy = (bake[(i + 1) * 3 + 1] - bake[(i - 1) * 3 + 1]) / L
  const dA = 100 / penteA
  const dB = 100 / penteB
  const P = (a, b) => [cx + ux * a - uy * b, cy + uy * a + ux * b]
  return [...P(-dA, -100), ...P(dA, 100), ...P(dB + largeur, 100), ...P(-dB + largeur, -100)]
}

/**
 * ── 4. LE GAIN TRANSVERSE TIENT SUR UN PARENT COURBE ──
 * La réserve laissée ouverte par la revue de la fenêtre. Trois courbures, dont
 * `Rc = 80` sur un trait large de 40 — un poignet qui détoure un trait épais.
 * Borne à 60 px² : trois fois ce que la fenêtre d'AVANT laisse passer (≈ 20 px²
 * à chaque courbure, mesuré), et la moitié du gain observé (98 à 109 px²).
 */
const COURBE_MIN = 60
const courbes = []
for (const Rc of [300, 150, 80]) {
  const bake = arcParent(Rc)
  const poly = bandeSur(bake, 220)
  const pris = V.rubansDepuisSections(bake, V.sectionsTransverses(bake, poly), true, true, undefined, undefined, poly).filter((r) => r.inside)
  courbes.push({
    Rc,
    rubans: pris.length,
    retire: pris.length === 0 ? null
      : effetDuPlan(rebase(pris[0].points), { ...BROSSE, capStart: pris[0].capStart, capEnd: pris[0].capEnd },
          { cutStartDir: pris[0].dirStart, cutEndDir: pris[0].dirEnd }, [-160, 160, -160, 160]).retire,
  })
}
const gCourbe = courbes.some((c) => c.retire === null)
  ? `PRÉMISSE FAUSSE — aucun ruban pris à Rc = ${courbes.find((c) => c.retire === null).Rc}`
  : null
j.cas(
  '4 · sur un parent COURBE, la fenêtre s’ouvre aussi',
  `le plan retire ≥ ${COURBE_MIN} px² à chaque courbure (≈ 20 px² avec la fenêtre d’avant)`,
  gCourbe ?? courbes.map((c) => `Rc ${c.Rc} → ${c.retire.toFixed(1)} px²`).join(' · '),
  gCourbe === null && courbes.every((c) => c.retire >= COURBE_MIN),
)

/**
 * ── 5. LA LAISSE BORNE ENCORE LA CLASSE DES 443 px ──
 *
 * ⚠️ CE CAS EST LE CONTREPOIDS DU CAS 1, ET LES DEUX TIRENT EN SENS INVERSE.
 * Le cas 1 exige que la fenêtre s'OUVRE assez longtemps pour que le ruban
 * transverse ait fini de traverser la largeur du parent ; celui-ci exige
 * qu'elle se FERME avant qu'un morceau qui fait DEMI-TOUR ne revienne frôler
 * son propre plan — le plan est une droite INFINIE, le morceau qui y revient
 * loin de la coupure se fait raser (443 px, leçon du chemin longitudinal).
 *
 * Le morceau part le long de `+x` (son plan est `[1, 0]`), décrit un demi-tour
 * complet et revient toucher le plan à `RETOUR_R` rayons d'ARC. Tout ce qui est
 * plus serré que la laisse est mangé : c'est une propriété EXACTE de la laisse,
 * pas une approximation — la fenêtre est ouverte tant que `arc < laisse · r`.
 *
 * `RETOUR_R = 1,5` : le crochet le plus serré qu'on exige de protéger, soit un
 * rayon de courbure de `1,5 r / π ≈ 0,48 r`. Plus serré que ça, le tracé se
 * recouvre entièrement lui-même et la question ne se pose plus au pixel.
 */
const RETOUR_R = 1.5
const BOUCLE_MAX = 50
function demiTour(arcTotal) {
  const p = [], Rb = arcTotal / Math.PI
  for (let s = 0; s <= arcTotal; s += 2) {
    const a = s / Rb
    p.push(Rb * Math.sin(a), Rb * (1 - Math.cos(a)), R)
  }
  return p
}
const boucle = effetDuPlan(demiTour(RETOUR_R * R), { ...BROSSE, capStart: false, capEnd: true }, { cutStartDir: [1, 0] }, [-200, 200, -200, 200])
j.cas(
  '5 · un morceau qui REVIENT sur son plan n’est pas rasé',
  `demi-tour bouclé à ${RETOUR_R} rayons d’arc : le plan retire ≤ ${BOUCLE_MAX} px²`,
  `réf ${boucle.ref} px² · RETIRÉ ${boucle.retire} px² · ajouté ${boucle.ajoute} px²`,
  boucle.retire <= BOUCLE_MAX,
)

/* ═════ 6. LA RECOUPE — « découper ne détruit pas d'encre » ═════ */

/**
 * L'ORACLE, ET POURQUOI C'EST LUI. Les cas 1, 2, 4 et 5 comparent DEUX RENDUS du
 * même morceau (avec plan / sans plan) : ça dit OÙ l'encre part, jamais si elle
 * lui APPARTENAIT. Celui-ci compare la RÉUNION DES ENFANTS AU PARENT — l'encre
 * que le parent portait et que la découpe n'a rendue à personne. C'est la seule
 * forme qui puisse nommer une DESTRUCTION, et c'est la relecture adverse qui l'a
 * imposée après avoir retiré un constat bâti sur l'autre forme.
 *
 * LE RÉGIME, et il est unique : la recoupe est le seul endroit où un plan FOURNI
 * n'a plus de frontière vivante derrière lui — le plan HÉRITÉ d'un bout extrême,
 * porté par un enfant que la recoupe vient de RACCOURCIR. Ni la courbure ni
 * l'obliquité ne rouvrent quoi que ce soit ; la brièveté, si.
 *
 * ⚠️ L'ASSERTION EST UN TÉMOIN, PAS UN SEUIL, et c'est ce qui la rend
 * increvable : on découpe DEUX FOIS les mêmes enfants aux mêmes endroits, une
 * fois avec les plans hérités et une fois SANS (donc à plans devinés, donc sous
 * la règle d'avant `arc < r`). Le filet s'énonce alors sans aucun chiffre à
 * choisir : *une recoupe ne détruit pas plus d'encre que ne le ferait la règle
 * d'avant.* Un seuil en px² aurait dû être re-choisi à chaque rayon — le témoin,
 * lui, suit la géométrie.
 *
 * ⚠️ ET IL COMPTE LES DEUX SENS — le MANQUE **et** le SURPLUS. Sa première
 * version ne comptait que le manque, et c'était le trou structurel de la passe :
 * un oracle « découper ne détruit pas d'encre » qui ne regarde pas l'encre EN
 * TROP est aveugle à la moitié du problème, et c'est la moitié qui contient le
 * constat de Reda (un bout de coupe qui redevient ROND fait GRANDIR la réunion,
 * pas rétrécir). Il produisait déjà l'enfant fautif — `arc/r mini 0,04` à r=60,
 * c'est-à-dire un morceau bien plus court que son rayon — et ne le voyait pas.
 */
const ECART_RECOUPE = 1.5
/** Tolérance sur le témoin, en px². Elle n'absorbe pas un régime : le défaut
 * qu'elle laisse passer vaut 20 px², celui qu'elle attrape en vaut 500. */
const TEMOIN_MARGE = 20

/** Découpe à intervalle d'ARC ; le dernier enfant est le RESTE, et c'est lui qui
 * porte le plan hérité de FIN — donc lui qui peut être plus court que la laisse. */
function couperParArc(pts, ecart) {
  const n = pts.length / 3
  const bornes = [0]
  let acc = 0
  for (let i = 1; i < n; i++) {
    acc += Math.hypot(pts[i * 3] - pts[(i - 1) * 3], pts[i * 3 + 1] - pts[(i - 1) * 3 + 1])
    if (acc >= ecart) {
      bornes.push(i)
      acc = 0
    }
  }
  if (bornes[bornes.length - 1] < n - 1) bornes.push(n - 1)
  const segs = []
  for (let b = 0; b + 1 < bornes.length; b++) segs.push([bornes[b], bornes[b + 1] + 1])
  return segs
}
/** L'encre du parent que la réunion des enfants ne couvre pas. `plans` à faux =
 * le TÉMOIN : les mêmes enfants, nés sans plan hérité. */
function encreDetruite(pts, opts, plans, ecart, box) {
  const P = aire(tess(pts, opts), ...box)
  const n = pts.length / 3
  const U = new Uint8Array(P.g.length)
  const segs = couperParArc(pts, ecart)
  let mini = Infinity
  for (const [a, fin] of segs) {
    const seg = pts.slice(a * 3, fin * 3)
    if (seg.length < 6) continue
    let arc = 0
    for (let i = 1; i < seg.length / 3; i++)
      arc += Math.hypot(seg[i * 3] - seg[(i - 1) * 3], seg[i * 3 + 1] - seg[(i - 1) * 3 + 1])
    mini = Math.min(mini, arc)
    // LA RÈGLE DE PRODUCTION, à la lettre : les deux bouts EXTRÊMES héritent du
    // cap ET du plan du parent, les bouts NEUFS n'ont ni l'un ni l'autre.
    const g = aire(
      tess(seg, {
        ...opts,
        capStart: a === 0 ? opts.capStart : false,
        capEnd: fin >= n ? opts.capEnd : false,
        cutStartDir: plans && a === 0 ? opts.cutStartDir : undefined,
        cutEndDir: plans && fin >= n ? opts.cutEndDir : undefined,
      }),
      ...box,
    )
    for (let i = 0; i < U.length; i++) if (g.g[i]) U[i] = 1
  }
  let ref = 0
  let manque = 0
  let surplus = 0
  for (let i = 0; i < P.g.length; i++) {
    if (P.g[i]) {
      ref++
      if (!U[i]) manque++
    } else if (U[i]) surplus++
  }
  // `S²` échantillons par px² — même normalisation que `effetDuPlan`.
  const px = S * S
  return { ref: ref / px, manque: manque / px, surplus: surplus / px, enfants: segs.length, mini }
}

/** Deux rayons : le coût de ce défaut croît en r², donc un seul rayon ne dirait
 * pas s'il est proportionnel ou constant. `r = 60` est un gros marqueur. */
const recoupes = []
for (const r of [20, 60]) {
  const bake = (() => {
    const p = []
    for (let x = 0; x <= 900; x += PAS) p.push(x, 0, r)
    return Float32Array.from(p)
  })()
  const d = 100 / PENTE
  const poly = [220 - d, -300, 220 + d, 300, 220 + d + 5 * r, 300, 220 - d + 5 * r, -300]
  const pris = V.rubansDepuisSections(bake, V.sectionsTransverses(bake, poly), true, true, undefined, undefined, poly).filter((x) => x.inside)[0]
  if (pris === undefined) {
    recoupes.push({ r, refus: 'aucun ruban pris' })
    continue
  }
  const pts = rebase(pris.points)
  const o = { ...BROSSE, size: 2 * r, capStart: pris.capStart, capEnd: pris.capEnd, cutStartDir: pris.dirStart, cutEndDir: pris.dirEnd }
  const B = [-6 * r, 6 * r, -6 * r, 6 * r]
  const herite = encreDetruite(pts, o, true, ECART_RECOUPE * r, B)
  const temoin = encreDetruite(pts, o, false, ECART_RECOUPE * r, B)
  recoupes.push({ r, refus: pris.dirStart === undefined && pris.dirEnd === undefined ? 'le ruban ne porte AUCUN plan à hériter' : null, herite, temoin })
}
/** Marge du SURPLUS : la réunion des enfants recouvre le parent d'un peu plus
 * que lui par construction (chaque coupure porte le disque du point de coupure
 * et le chevauchement voulu de `eps`, cf. `splitStroke`). On borne donc le
 * surplus au TÉMOIN lui aussi, mêmes enfants sans plan hérité. */
const gRec =
  recoupes.find((x) => x.refus)?.refus ??
  (recoupes.some((x) => x.herite.enfants < 2)
    ? 'PRÉMISSE FAUSSE — moins de deux enfants : la recoupe n’a pas eu lieu'
    : recoupes.some((x) => x.herite.ref === 0)
      ? 'PRÉMISSE FAUSSE — parent sans encre'
      : null)
j.cas(
  '6 · une RECOUPE ne détruit et n’AJOUTE pas plus d’encre que la règle d’avant',
  `MANQUE et SURPLUS (réunion des enfants vs parent) ≤ ceux du TÉMOIN sans plan hérité, à ${TEMOIN_MARGE} px² près`,
  gRec ??
    recoupes
      .map(
        (x) =>
          `r ${x.r} : ${x.herite.enfants} enfants (arc/r mini ${(x.herite.mini / x.r).toFixed(2)}) · MANQUE ${x.herite.manque.toFixed(1)} vs ${x.temoin.manque.toFixed(1)}` +
          ` · SURPLUS ${x.herite.surplus.toFixed(1)} vs ${x.temoin.surplus.toFixed(1)} px² sur ${x.herite.ref.toFixed(0)}`,
      )
      .join(' · '),
  gRec === null &&
    recoupes.every(
      (x) =>
        x.herite.manque <= x.temoin.manque + TEMOIN_MARGE && x.herite.surplus <= x.temoin.surplus + TEMOIN_MARGE,
    ),
)

/* ═════ 7. LA LAISSE EST-ELLE ENCORE NÉCESSAIRE ? ═════ */

/**
 * ── 7. UN MORCEAU QUI S'ÉLOIGNE PUIS REVIENT LONGER SON PLAN ──
 *
 * ⚠️ CE CAS EXISTE POUR PROTÉGER `PLAN_LAISSE` DE SA PROPRE SUPPRESSION, et il a
 * été écrit après avoir constaté qu'on pouvait la retirer sans qu'AUCUN cas ne
 * rougisse. Un seuil que rien ne défend finit par être « nettoyé ».
 *
 * La fenêtre a deux bornes et il fallait savoir si la seconde rendait la
 * première inutile. Réponse mesurée : NON, et c'est ici que ça se voit. Le
 * morceau s'éloigne de 300 px puis revient longer son plan — un tracé bien plus
 * long que son rayon, donc `arcTotal − r` vaut presque `arcTotal` et ne borne
 * RIEN. Seule la laisse ferme. C'est la classe des 443 px dans sa forme LONGUE,
 * celle qui a réglé la règle `arc < r` à l'origine.
 *
 *   fenêtre                     | encre retirée
 *   avec la laisse (état expédié)|    7,5 px²
 *   `arcTotal − r` SEUL          |  297,3 px²
 *
 * ⚠️ Le cas 5 n'est PAS son symétrique : le demi-tour y est SI court que la borne
 * du bout d'en face l'atteint aussi, et les deux termes s'y ferment ensemble ;
 * ici le morceau fait 600 px pour un rayon de 20, la borne du bout d'en face n'a
 * plus rien à dire et la LAISSE est seule à tenir.
 *
 * ⚠️ « CE CAS-CI, ET LUI SEUL » ÉTAIT FAUX, et deux commentaires du même chantier
 * donnaient deux listes différentes. Sabotages joués sur CETTE version, un terme
 * retiré à la fois : la LAISSE retirée fait rougir CE cas (297,25 px²) **et le
 * cas 2** (MANQUE 156 px²) ; la BORNE du bout d'en face, le **cas 6 seul** (le
 * cas 5 y passe de 0 à 4,0 px² pour une borne de 50 : il reste VERT, il ne la
 * défend pas) ; le PLANCHER, le **cas 8 seul**.
 */
const LOIN_MAX = 50
const retourLoin = (() => {
  const p = []
  const Rb = 300 / Math.PI
  for (let a = 0; a <= 300; a += 2) {
    const t = a / Rb
    p.push(Rb * Math.sin(t), Rb * (1 - Math.cos(t)), R)
  }
  // …puis il repart LE LONG du plan, à distance nulle de lui.
  for (let y = 1; y <= 300; y += 2) p.push(0, 2 * Rb + y, R)
  return p
})()
const loin = effetDuPlan(retourLoin, { ...BROSSE, capStart: false, capEnd: true }, { cutStartDir: [1, 0] }, [-260, 260, -160, 560])
j.cas(
  '7 · un morceau qui s’éloigne puis REVIENT longer son plan n’est pas rasé',
  `le plan retire ≤ ${LOIN_MAX} px² à 300 px de la coupure (297 px² sans la laisse)`,
  `réf ${loin.ref} px² · RETIRÉ ${loin.retire} px² · ajouté ${loin.ajoute} px²`,
  loin.retire <= LOIN_MAX,
)

/* ═════ 8. LE PLANCHER — un morceau plus court que son rayon ═════ */

/**
 * ── 8. UN MORCEAU COUPÉ AUX DEUX BOUTS NE BOURGEONNE PAS DEUX BULBES ──
 *
 * ⚠️ CE CAS A CHANGÉ DE SUJET, et il faut le dire : ses deux écritures
 * précédentes défendaient la CONDITION de la seconde borne, que la fenêtre
 * retenue a supprimée (le PLANCHER à `r` rend la condition inutile). Le levier
 * qui restait sans garde est ce plancher — et son oracle est le SURPLUS, pas le
 * trim.
 *
 * (Pour mémoire, parce que les deux erreurs valent d'être gardées : la première
 * version assertait `≥ 100 px²` et passait au vert à 209,5 dont **93 % étaient
 * l'amputation du bout d'en face** — elle faisait du défaut un critère de
 * PASSAGE. La seconde ne reportait la marche sans aucun plafond, et cette
 * grandeur a grandi de **+56 % sans que le cas bouge** : reportée sans borne,
 * ce n'est pas un rapport, c'est une amnistie.)
 *
 * LE RÉGIME : un morceau coupé aux DEUX bouts et plus court que son rayon.
 * `arcTotal − r` y est NÉGATIF ; sans plancher, la fenêtre ne s'ouvre jamais,
 * les deux bouts redeviennent RONDS et le morceau emporte des bulbes — c'est
 * exactement l'arrondi de coupure que `netCut` existe pour supprimer, et le
 * constat fondateur de Reda.
 *
 * ⚠️ LES TROIS CHIFFRES QUI ÉTAIENT ÉCRITS ICI SONT FAUX, dont un IMPRIMÉ à
 * chaque exécution (« 180 px² avec le plancher, 10 702 sans, ×59 », « 2,7× à la
 * valeur saine »). Mesuré sur CETTE version, sabotage « plancher retiré aux deux
 * bouts » : **0 px² avec le plancher — le cas l'imprime lui-même — contre
 * 11 061 px² sans**. Il n'y a donc pas de rapport ×59 à écrire : la valeur saine
 * a un ZÉRO naturel, et c'est ce qui autorise une borne absolue.
 *
 * L'ORACLE EST LE SURPLUS — l'encre peinte AU-DELÀ des deux plans, celle que le
 * morceau emporte en trop. C'est la moitié que `encreDetruite` (cas 6) ne voit
 * pas. La borne est absolue et non un témoin, parce que la grandeur a un ZÉRO
 * naturel : au-delà des plans, il ne doit rester que la bande de chevauchement
 * de `eps`.
 *
 * CE QUE VAUT LA BORNE DE 500 px², dit franchement : 22× de marge au défaut
 * (11 061), mais **~9 % d'un seul bulbe** — les deux bulbes font 11 061 px²,
 * soit ~5 530 par bout. Un défaut qui ne rendrait qu'un DIXIÈME d'un bulbe
 * passerait donc encore. Elle n'est pas resserrée ici parce que la baisser sans
 * balayer d'autres régimes serait un réglage sur le résidu du jour ; c'est un
 * point OUVERT, pas une propriété démontrée.
 */
const SURPLUS_MAX = 500
const R8 = 60
const courtDeuxBouts = (() => {
  const p = []
  for (let x = 0; x <= 0.4 * R8; x += 1) p.push(x, 0, R8)
  return p
})()
const surplus8 = encreAuDela(
  courtDeuxBouts,
  { ...BROSSE, size: 2 * R8, capStart: false, capEnd: false, cutStartDir: [1, 0], cutEndDir: [1, 0] },
  [1, 0],
  [1, 0],
  [-4 * R8, 4 * R8, -4 * R8, 4 * R8],
)
j.cas(
  '8 · un morceau coupé aux DEUX bouts et plus court que son rayon ne bourgeonne pas',
  `encre AU-DELÀ des deux plans ≤ ${SURPLUS_MAX} px² (11 061 px² sans le plancher, sabotage joué sur cette version)`,
  `${surplus8} px² au-delà des plans, morceau de ${(0.4).toFixed(1)} r à r = ${R8}`,
  surplus8 <= SURPLUS_MAX,
)

/* ═════ 9. LE PEIGNE — l'encre restée DU MAUVAIS CÔTÉ DU BORD DU LASSO ═════ */

/**
 * ── 9. LE MORCEAU PRIS NE DÉBORDE PAS DU BORD QUE REDA A TRACÉ ──
 *
 * C'est la grandeur du symptôme que Reda voit : une DENTELURE le long de la
 * coupe oblique. Les cas 1 à 8 mesurent ce que le plan RETIRE ; celui-ci mesure
 * ce qu'il LAISSE — l'encre du morceau qui se trouve encore du mauvais côté du
 * bord. On compte des pixels contre une DROITE, sans référence ni voisin.
 *
 * LE MÉCANISME : les quatre sommets d'un quad s'écrivaient sans une seule
 * lecture des drapeaux de rabattement, tous situés dans le fan de DISQUE. Un
 * coin passe derrière le plan de `r·sin θ − h`, donc au pire `r·sin θ` —
 * indépendant du pas de sub-point, qui ne fixe que la PÉRIODE de la dentelure.
 *
 * ⚠️ **LA DROITE EST CELLE DU LASSO, PLUS CELLE DU MORCEAU — ET C'EST UNE
 * RÉÉCRITURE, PAS UN RÉGLAGE.** Ce cas comptait l'encre derrière le PLAN QUE LE
 * MORCEAU PORTE. Tant que ce plan était la tangente du parent, cette droite était
 * FIXE (perpendiculaire au trait) et la mesure comparable d'une version à
 * l'autre. Depuis que le plan est l'ARÊTE DU LASSO, la droite TOURNE avec la
 * correction : la grandeur n'est plus comparable à elle-même, et le cas a lu
 * comme une régression un changement de sa propre référence. Ventilé sur la
 * géométrie de ce banc, ruban pris, avec l'instrument de ce fichier :
 *
 *   plan porté   | derrière SON plan | hors du LASSO
 *   tangente     |  47,5 px²         | 197,0 px²
 *   arête        | 126,75 px²        | 163,0 px²
 *
 * Le nombre qui MONTE et celui qui BAISSE décrivent le même morceau : le premier
 * change de droite, le second non. C'est le second qui dit ce que Reda voit —
 * l'encre arrivée hors de ce qu'il avait entouré — donc c'est lui qu'on borne.
 * Les deux sont imprimés à chaque exécution ; un seul est asserté (leçon n°117 :
 * on ne borne pas deux termes qui ne mesurent pas la même chose).
 *
 * `PEIGNE_MAX_PCT` — la borne est RELATIVE au TÉMOIN (le même ruban, quads NON
 * rabattus), pas à une constante : c'est le défaut lui-même, pas le résidu du
 * jour, qui la fixe. Le rabattement doit retirer au moins un quart de l'encre
 * hors du lasso. 75 % sépare 65 % (état mesuré) de 100 % (sabotage `QUAD_LAISSE
 * = 0`, joué) — deux régimes qui ne se touchent pas.
 */
const PEIGNE_MAX_PCT = 75
/** L'ARÊTE D'ENTRÉE DE LA BANDE — la droite que Reda a tracée, écrite ici depuis
 * les sommets de `bande()` et non lue sur le morceau : c'est une donnée du banc,
 * pas une grandeur de la production, donc elle ne peut pas bouger avec elle. */
function bordDuLasso(x, ox, oy) {
  const d = 100 / PENTE
  const ax = x - d - ox, ay = -100 - oy
  const bx = x + d - ox, by = 100 - oy
  const L = Math.hypot(bx - ax, by - ay)
  // Normale orientée vers l'INTÉRIEUR de la bande (vers les x croissants).
  let nx = -(by - ay) / L
  let ny = (bx - ax) / L
  if (nx < 0) {
    nx = -nx
    ny = -ny
  }
  return { px: ax, py: ay, nx, ny }
}
/** Aire du morceau située derrière la droite `(p, n)` — `dot(P − p, n) < 0`. */
function encreDerriere(pts, opts, dir, box, droite, M = T) {
  const g = aire(tess(pts, { ...opts, cutStartDir: dir }, M), ...box)
  const [X0, X1, Y0, Y1] = box
  const W = Math.round((X1 - X0) * S)
  let derriere = 0
  let tot = 0
  for (let gy = 0; gy < g.g.length / W; gy++)
    for (let gx = 0; gx < W; gx++) {
      if (!g.g[gy * W + gx]) continue
      tot++
      const qx = X0 + (gx + 0.5) / S
      const qy = Y0 + (gy + 0.5) / S
      if ((qx - droite.px) * droite.nx + (qy - droite.py) * droite.ny < 0) derriere++
    }
  const u = S * S
  return { tot: tot / u, derriere: derriere / u }
}
const BOITE_PEIGNE = [-120, 120, -60, 60]
const peigne = (() => {
  if (rubanPris === undefined || rubanPris.dirStart === undefined) return null
  const pts = rebase(rubanPris.points)
  const o = { ...BROSSE, capStart: rubanPris.capStart, capEnd: rubanPris.capEnd, cutEndDir: rubanPris.dirEnd }
  const bord = bordDuLasso(220, rubanPris.points[0], rubanPris.points[1])
  // Le plan que le morceau PORTE, comme droite : il passe par son premier point
  // (l'origine, les points étant rebasés), reculé de `eps`.
  const d = rubanPris.dirStart
  const sien = { px: -d[0] * EPS_PLAN, py: -d[1] * EPS_PLAN, nx: d[0], ny: d[1] }
  const horsLasso = encreDerriere(pts, o, d, BOITE_PEIGNE, bord)
  const temoin = encreDerriere(pts, o, d, BOITE_PEIGNE, bord, TQ)
  const sonPlan = encreDerriere(pts, o, d, BOITE_PEIGNE, sien)
  return { horsLasso, temoin, sonPlan, pct: temoin.derriere === 0 ? null : (100 * horsLasso.derriere) / temoin.derriere }
})()
const gPeigne = rubanPris === undefined ? 'PRÉMISSE FAUSSE — aucun ruban pris'
  : rubanPris.dirStart === undefined ? 'PRÉMISSE FAUSSE — le ruban ne porte pas de plan de début'
    : peigne.pct === null ? 'PRÉMISSE FAUSSE — le témoin ne laisse RIEN hors du lasso : il n’y a pas de peigne à retirer'
      : null
j.cas(
  '9 · le morceau pris ne déborde pas du bord que le lasso a tracé',
  `encre hors du lasso ≤ ${PEIGNE_MAX_PCT} % de celle du TÉMOIN sans rabattement des quads`,
  gPeigne ??
    `hors du lasso ${peigne.horsLasso.derriere} px² · témoin ${peigne.temoin.derriere} px² = ${peigne.pct.toFixed(1)} %` +
      ` · (reporté, non borné : ${peigne.sonPlan.derriere} px² derrière SON plan) · morceau ${peigne.horsLasso.tot} px²`,
  gPeigne === null && peigne.pct <= PEIGNE_MAX_PCT,
)

/* ═════ 10. LE LISERÉ — le rabattement ne rentre JAMAIS le bord ═════ */

/**
 * ── 10. LE RABATTEMENT DES QUADS NE RETIRE RIEN EN AVANT DU PLAN ──
 *
 * ⚠️ CE CAS GARDE LA BROSSE SUR LAQUELLE CE PROJET A PAYÉ TROIS RETOURS. Le
 * rabattement des quads INVERSE l'invariant « les quads ne sont jamais
 * rabattus », et ce commentaire-là tenait le LISERÉ vu par Reda le 2026-07-28
 * (leçon n°69 : 8 px d'encre devenus papier, éclat de 7 × 20 px, sur un arc de
 * rayon 90 à la brosse de rayon 80). L'invariant tombe pour une raison mesurée —
 * sa prémisse θ = 0 est morte —, mais le liseré ne doit pas revenir, et ça ne se
 * SUPPOSE pas.
 *
 * L'ÉNONCÉ, sans aucun seuil : le rabattement a le droit de retirer l'encre
 * DERRIÈRE le plan, et rien d'autre. Toute encre retirée EN AVANT est un liseré.
 * Zéro est la seule valeur acceptable.
 *
 * ⚠️ LA RÉFÉRENCE EST `TQ` (rabattement désactivé), PAS « le plan deviné » — la
 * conclusion tient, mais la RAISON qui était écrite ici est fausse sur cette
 * géométrie, et je la corrige plutôt que de la laisser servir ailleurs. On lisait
 * « la devinette pose elle aussi un plan, donc elle clippe les quads elle aussi,
 * et les deux côtés du delta bougeaient ensemble ». Mesuré (empreintes
 * sommets/indices, cette version) : en plan DEVINÉ, `T` et `TQ` rendent
 * **2900/7800, identiques AU BIT** — la devinette ne clippe AUCUN quad ici,
 * parce que sa normale est dérivée du premier segment (θ = 0) ; en plan FOURNI,
 * `T` rend 2926/7875 contre 2925/7872 pour `TQ`. La vraie raison de prendre `TQ`
 * est donc l'autre : comparer « deviné » à « fourni » mélangerait l'effet du
 * PLAN et celui du rabattement, deux causes en un seul delta.
 * (Que la devinette clippe des quads ailleurs — sur un morceau qui TOURNE serré
 * — est mesuré au cas 14 ; ce n'est simplement pas le cas ici.)
 *
 * ⚠️ ET CE CAS EST UN FIL-PIÈGE, PAS UNE PREUVE — je le dis parce que je n'ai
 * pas su le faire tomber. Deux sabotages essayés le laissent VERT : un plan
 * décalé de `r/4` dans le clip du quad, et le sommet PROJETÉ au lieu de glissé.
 * Son invariant est en partie garanti par la FORME du clip (on ne retire que ce
 * qui est derrière le plan qu'on lui donne), donc il ne peut tomber que sur un
 * bug du clip lui-même. Il vaut ce que vaut un fil-piège : rien à prouver, tout
 * à signaler.
 *
 * CE QUI GARDE VRAIMENT LA MÉTHODE (glisser le long de l'arête plutôt que
 * projeter, la distinction de la leçon n°69), c'est le CAS 5, et c'est mesuré :
 * sous le sabotage « le sommet est projeté sur le plan », il tombe à
 * **4 466,75 px² retirés** contre 0 attendu. L'attribution est donc faite, elle
 * n'est simplement pas ici.
 *
 * Géométrie : le régime le plus défavorable connu, `r/R = 0,89`, où l'offset
 * intérieur du ruban se replie sur lui-même.
 */
const R10 = 80
const RC10 = 90
const arcCourbe = (() => {
  const p = []
  for (let s = 0; s <= 200; s += 2) {
    const a = s / RC10
    p.push(RC10 * Math.sin(a), RC10 * (1 - Math.cos(a)), R10)
  }
  return p
})()
const B10 = [-4 * R10, 4 * R10, -4 * R10, 4 * R10]
const o10 = { ...BROSSE, size: 2 * R10, capStart: false, capEnd: true, cutStartDir: [1, 0] }
const liseré = (() => {
  const sans = aire(tess(arcCourbe, o10, TQ), ...B10)
  const avec = aire(tess(arcCourbe, o10, T), ...B10)
  const W = Math.round((B10[1] - B10[0]) * S)
  let devant = 0
  let derriere = 0
  for (let gy = 0; gy < sans.g.length / W; gy++)
    for (let gx = 0; gx < W; gx++) {
      const i = gy * W + gx
      if (!(sans.g[i] && !avec.g[i])) continue
      // le plan est en `x = −eps`, de normale (1, 0)
      if (B10[0] + (gx + 0.5) / S + EPS_PLAN >= 0) devant++
      else derriere++
    }
  const u = S * S
  return { devant: devant / u, derriere: derriere / u }
})()
j.cas(
  '10 · le rabattement des quads ne retire AUCUNE encre en avant du plan',
  '0 px² retirés du côté AVANT du plan, contre la référence SANS rabattement',
  `en avant ${liseré.devant} px² · en arrière ${liseré.derriere} px² (r/R = ${(R10 / RC10).toFixed(2)})`,
  liseré.devant === 0,
)

/* ═════ 11. LE CROCHET TERMINAL — l'embout d'en face n'est pas amputé ═════ */

/**
 * ── 11. UN MORCEAU QUI TOURNE PRÈS DE SON PLAN GARDE SON EMBOUT ROND ──
 *
 * LE RÉGIME, et c'est un vrai geste : un trait épais qui finit par un petit
 * CROCHET — la queue d'un « J », un accent, une flèche — pris par un lasso qui ne
 * le coupe qu'UNE fois. Le morceau a donc un bout COUPÉ (plan fourni) et un bout
 * ROND, et il tourne à moins d'un rayon du plan.
 *
 * POURQUOI IL FALLAIT CE CAS : l'argument « quand l'autre bout est un embout
 * ROND, `h < r` le protège tout seul » est vrai d'un morceau qui s'éloigne TOUT
 * DROIT et faux dès qu'il TOURNE — c'est-à-dire exactement la famille pour
 * laquelle la fenêtre existe.
 *
 * ⚠️ CE QUE CE CAS DISCRIMINE, ET CE QU'IL NE DISCRIMINE PAS — trois chiffres
 * étaient faux ici et il en sortait un cas INERTE. Sur ce crochet, `arcTotal`
 * vaut **0,785 r** (un quart de cercle de rayon `r/2`), donc MOINS que `r` : le
 * PLANCHER ouvre déjà la fenêtre en ENTIER, et toutes les variantes de laisse ou
 * de borne rendent la MÊME géométrie. Sabotages joués sur cette version : laisse
 * retirée → 1,7 % / 0,6 %, borne retirée → 1,7 % / 0,6 %, et **règle CONDITIONNÉE
 * à rayon LOCAL** — celle à qui l'on attribuait les 22,6 % — → 1,7 % / 0,6 %
 * aussi, c'est-à-dire les valeurs saines, au pixel. Ce cas ne défend donc NI la
 * laisse NI la borne, et le 22,6 % ne lui a JAMAIS appartenu : il vient d'une
 * autre géométrie, non retrouvée, et il n'est gardé ici que comme hérité.
 *
 * CE QU'IL DÉFEND, mesuré : le PLANCHER, par l'autre bout que le cas 8. Sans
 * plancher, `arcTotal − r` est négatif, la fenêtre ne s'ouvre JAMAIS, le plan
 * fourni devient INERTE — et l'embout garde alors **PLUS** d'encre qu'à plan
 * deviné : −20,1 % à r = 20, −22,9 % à r = 60. Un écart de polarité OPPOSÉE, que
 * l'ancienne assertion `perte < 5` laissait passer sans un mot : le cas était
 * vert sous le seul sabotage qui le concernait. (L'ancienne prose annonçait
 * « 22,6 %, 2 538 px² à r = 60 » sous une règle conditionnée, et « le sain
 * 0,3-0,8 % » : le sain mesuré est 1,7 % à r = 20 et 0,6 % à r = 60, et 22,6 %
 * de 9 160 px² font 2 070, pas 2 538.)
 *
 * L'ORACLE est local et sans référence globale : l'aire peinte DANS le disque
 * d'embout (rayon `r` autour du dernier point), contre le MÊME morceau à plan
 * DEVINÉ — l'état d'avant les plans fournis, à ce bout-là connu bon.
 * `PERTE_EMBOUT = 5 %` borne l'écart DANS LES DEUX SENS : en plus c'est un
 * embout amputé, en moins c'est un plan devenu inerte, et les deux valent
 * 20-23 % quand ils arrivent. Deux rayons, parce que ce défaut croît en r² et
 * qu'un seul rayon ne dirait pas s'il est proportionnel — c'est l'axe qui a
 * piégé ce chantier deux fois.
 */
const PERTE_EMBOUT = 5
/** Aire peinte dans le disque de rayon `rad` centré en `(cx, cy)`. */
function aireDansDisque(pts, opts, cx, cy, rad) {
  const g = aire(tess(pts, opts), cx - rad, cx + rad, cy - rad, cy + rad)
  const W = Math.round(2 * rad * S)
  let n = 0
  for (let gy = 0; gy < W; gy++)
    for (let gx = 0; gx < W; gx++) {
      if (!g.g[gy * W + gx]) continue
      const px = cx - rad + (gx + 0.5) / S
      const py = cy - rad + (gy + 0.5) / S
      if (Math.hypot(px - cx, py - cy) <= rad) n++
    }
  return n / (S * S)
}
const crochets = [20, 60].map((r) => {
  const L = 1.22 * r
  const pts = []
  for (let u = 0; u <= L; u += 1) {
    const a = (u / L) * (Math.PI / 2)
    pts.push(0.5 * r * Math.sin(a), 0.5 * r * (1 - Math.cos(a)), r)
  }
  const n = pts.length / 3
  const fx = pts[(n - 1) * 3]
  const fy = pts[(n - 1) * 3 + 1]
  const o = { ...BROSSE, size: 2 * r, capStart: false, capEnd: true }
  const sans = aireDansDisque(pts, o, fx, fy, r)
  const avec = aireDansDisque(pts, { ...o, cutStartDir: [1, 0] }, fx, fy, r)
  return { r, sans, avec, perte: sans > 0 ? (100 * (sans - avec)) / sans : null }
})
const gCro = crochets.some((c) => c.perte === null) ? 'PRÉMISSE FAUSSE — embout d’aire nulle' : null
j.cas(
  '11 · un morceau qui TOURNE près de son plan garde son embout rond',
  `l’embout d’en face rend le disque du plan DEVINÉ à ${PERTE_EMBOUT} % près, DANS LES DEUX SENS (amputé = borne trop longue · gonflé = plan inerte, −20 à −23 % sans le plancher)`,
  gCro ?? crochets.map((c) => `r ${c.r} : ${c.avec.toFixed(0)} / ${c.sans.toFixed(0)} px² = ${c.perte.toFixed(1)} % perdu`).join(' · '),
  gCro === null && crochets.every((c) => Math.abs(c.perte) < PERTE_EMBOUT),
)

/* ═════ 12. LA BROSSE ÉPAISSE COUPÉE PAR UNE BANDE ÉTROITE ═════ */

/**
 * ── 12. LE TRIM D'UN RUBAN TRANSVERSE ÉTROIT SUR BROSSE ÉPAISSE ──
 *
 * LE RÉGIME, ET POURQUOI IL A MANQUÉ DEUX FOIS. Un ruban transverse a TOUJOURS
 * ses deux bouts coupés : toute borne fondée sur « l'autre bout » y est active en
 * permanence. Quand la brosse est ÉPAISSE et la bande du lasso ÉTROITE, le
 * morceau est court DEVANT son propre rayon, et une borne qui lit le rayon LOCAL
 * referme la fenêtre avant que le ruban ait fini de traverser : le plan redevient
 * inerte et le croissant de Reda revient ENTIER. Mesuré sur la règle d'avant
 * cette tranche, r = 90 / bande 30 px : le trim tombait à moins de 60 % de ce que
 * la laisse seule rendait.
 *
 * ⚠️ AUCUN CAS N'ALLAIT LÀ, et la raison est un axe : les cas 1 à 11 vivent tous
 * à r = 20, où `arcTotal` vaut plus de 4 rayons et où aucune borne de bout ne
 * mord. « Un plateau observé sur un axe n'est pas un plateau » — on balaie donc
 * DEUX rayons × DEUX largeurs de bande.
 *
 * L'ASSERTION EST UN TÉMOIN DES DEUX CÔTÉS, pas un nombre rond : le trim doit
 * valoir celui de la règle B (« la laisse seule », sans la borne du bout d'en
 * face) à `TRIM_MARGE` près, EN PLUS comme EN MOINS. En moins, c'est la borne qui
 * mord là où elle ne doit pas ; en plus, c'est qu'elle est allée trancher ce que
 * B protégeait. La borne suit donc la géométrie et ne se re-choisit à aucun rayon.
 */
const TRIM_MARGE = 0.02
const trims = []
for (const r of [90, 60]) {
  for (const larg of [30, 35]) {
    // ⚠️ LE PAS EST PROPORTIONNEL AU RAYON (`0,415 r`, celui que `getStrokePoints`
    // produit à cette taille), et c'est ce qui met le cas DANS le régime : à pas
    // FIXE, un rayon de 90 donne un ruban de plus de 2,4 rayons d'arc, où aucune
    // borne de bout ne mord et où le cas ne discriminerait rien. Ici `arc/r` vaut
    // 1,9 — le régime exact du constat.
    const pas12 = r * 0.415
    const bake = (() => {
      const p = []
      for (let x = 0; x <= 900; x += pas12) p.push(x, 0, r)
      return Float32Array.from(p)
    })()
    const d12 = 100 / PENTE
    const poly = [400 - d12, -300, 400 + d12, 300, 400 + d12 + larg, 300, 400 - d12 + larg, -300]
    const pris = V.rubansDepuisSections(bake, V.sectionsTransverses(bake, poly), true, true, undefined, undefined, poly).filter((x) => x.inside)[0]
    if (pris === undefined) {
      trims.push({ r, larg, refus: 'aucun ruban pris' })
      continue
    }
    const pts = rebase(pris.points)
    const box = [-3 * r, larg + 3 * r, -3 * r, 3 * r]
    const o = { ...BROSSE, size: 2 * r, capStart: pris.capStart, capEnd: pris.capEnd }
    const sans = aire(tess(pts, o), ...box)
    const trim = (M) => {
      const g = aire(tess(pts, { ...o, cutStartDir: pris.dirStart, cutEndDir: pris.dirEnd }, M), ...box)
      let t = 0
      for (let i = 0; i < g.g.length; i++) if (sans.g[i] && !g.g[i]) t++
      return t / (S * S)
    }
    let arc12 = 0
    for (let i = 1; i < pts.length / 3; i++) arc12 += Math.hypot(pts[i * 3] - pts[(i - 1) * 3], pts[i * 3 + 1] - pts[(i - 1) * 3 + 1])
    trims.push({ r, larg, arc: arc12 / r, refus: pris.dirStart === undefined && pris.dirEnd === undefined ? 'le ruban ne porte aucun plan' : null, a: trim(T), b: trim(TB) })
  }
}
const gTrim =
  trims.find((x) => x.refus)?.refus ??
  (trims.some((x) => x.b <= 0) ? 'PRÉMISSE FAUSSE — le témoin ne tranche rien : il n’y a pas de trim à comparer' : null)
j.cas(
  '12 · sur une brosse ÉPAISSE coupée par une bande ÉTROITE, le plan tranche autant que la règle d’avant',
  `trim = celui de la règle B (laisse seule) à ${(TRIM_MARGE * 100).toFixed(0)} % près, dans les DEUX sens`,
  gTrim ?? trims.map((x) => `r ${x.r}/bande ${x.larg} (arc/r ${x.arc.toFixed(2)}) : ${x.a.toFixed(0)} vs témoin ${x.b.toFixed(0)} px² (${(100 * (x.a / x.b - 1)).toFixed(1)} %)`).join(' · '),
  gTrim === null && trims.every((x) => Math.abs(x.a / x.b - 1) <= TRIM_MARGE),
)

/* ═════ 13. LE SURLIGNEUR — l'encre TRANSLUCIDE ne voit RIEN de tout ceci ═════ */

/**
 * ── 13. UN TRAIT TRANSLUCIDE REND LA MÊME GÉOMÉTRIE AVEC ET SANS PLANS ──
 *
 * C'est la brosse qui a coûté trois retours à Reda (leçon n°69, le LISERÉ), et
 * elle est protégée par UNE ligne : `netCut: s.alpha >= 1` (`main.ts:1044`).
 * En dessous de 1, `clipStart`/`clipEnd` sont faux, donc `cutSOn`/`cutEOn` aussi,
 * donc ni la fenêtre ni le rabattement des quads n'existent pour elle.
 *
 * L'assertion est écrite SANS RÉFÉRENCE À UNE VERSION — « le même trait, avec et
 * sans plans fournis, rend la MÊME géométrie » —, donc elle survit aux tranches
 * suivantes, là où « bit-identique à HEAD » périmerait au premier commit. Et elle
 * porte sur les SOMMETS, pas sur des pixels : deux tessellations identiques
 * rendent les mêmes pixels, la réciproque est plus faible.
 *
 * La contre-preuve est intégrée : le MÊME trait en OPAQUE doit, lui, différer —
 * sans quoi le cas passerait au vert sur un tessellateur qui ignore les plans.
 */
function empreinteGeo(pts, opts) {
  const g = T.tessellateStroke(Float32Array.from(pts), opts)
  let h1 = 0x811c9dc5
  const p = g.positions
  for (let i = 0; i < g.vertexCount * 2; i++) {
    h1 ^= Math.round(p[i] * 4096) | 0
    h1 = Math.imul(h1, 0x01000193)
  }
  for (let i = 0; i < g.indexCount; i++) {
    h1 ^= g.indices[i]
    h1 = Math.imul(h1, 0x01000193)
  }
  return `${g.vertexCount}/${g.indexCount}/${(h1 >>> 0).toString(16)}`
}
const surligneur = (() => {
  const cas = []
  for (const r of [90, 20]) {
    const pts = []
    for (let x = 0; x <= 500; x += PAS) pts.push(x, 0, r)
    const base = { ...BROSSE, size: 2 * r, capStart: false, capEnd: false }
    for (const [nom, netCut] of [['translucide', false], ['opaque', true]]) {
      const nu = empreinteGeo(pts, { ...base, netCut })
      const avec = empreinteGeo(pts, { ...base, netCut, cutStartDir: [0.164, 0.986], cutEndDir: [0.164, 0.986] })
      cas.push({ r, nom, netCut, egal: nu === avec, nu, avec })
    }
  }
  return cas
})()
const gSur = surligneur.some((c) => !c.netCut && c.nu.startsWith('0/'))
  ? 'PRÉMISSE FAUSSE — le trait translucide ne rend aucune géométrie'
  : null
j.cas(
  '13 · l’encre TRANSLUCIDE (surligneur) ignore les plans de coupe, au sommet près',
  'géométrie IDENTIQUE avec et sans plans fournis en translucide — et DIFFÉRENTE en opaque',
  gSur ?? surligneur.map((c) => `r ${c.r} ${c.nom} : ${c.egal ? 'identique' : 'diffère'} (${c.nu} vs ${c.avec})`).join(' · '),
  gSur === null && surligneur.every((c) => c.egal === !c.netCut),
)

/* ═════ 14. LA FENÊTRE DU QUAD SUR UN PLAN DEVINÉ ═════ */

/**
 * ── 14. SUR UN PLAN DEVINÉ, LE RABATTEMENT DES QUADS MORD — ET SEULEMENT
 *        DERRIÈRE LE PLAN ──
 *
 * POURQUOI CE CAS EXISTE : `tessellate.ts` a longtemps annoncé une « FENÊTRE DU
 * QUAD, plus SERRÉE que celle du disque ». C'est faux, et un relecteur qui le
 * croyait en concluait que le rabattement des quads est CONTENU dans celui des
 * disques — donc que le régime du plan DEVINÉ, le seul qui existait avant les
 * plans fournis (coupe longitudinale, gomme), n'est pas touché par cette
 * tranche. Il l'est. La fenêtre du quad est la LAISSE SEULE (`QUAD_LAISSE`),
 * sans le plancher ni la borne du bout d'en face : sur un plan deviné elle vaut
 * `1,4 r` là où celle du disque vaut `r`, soit 40 % de plus.
 *
 * LE RÉGIME, trouvé par balayage et non supposé : il faut que le morceau TOURNE
 * assez serré pour qu'un quad situé entre `r` et `1,4 r` d'arc bascule derrière
 * un plan dont la normale est celle du PREMIER segment (θ = 0 à l'origine, donc
 * rien ne bascule tant que le tracé reste droit — c'est pourquoi le cas 10, à
 * `Rc/r = 1,12`, ne voit RIEN en plan deviné, au bit).
 *
 * L'ASSERTION N'A QU'UNE POLARITÉ : **zéro px² retiré EN AVANT du plan** — le
 * liseré de Reda (leçon n°69), la seule chose qui ne se négocie pas. Ce qui est
 * retiré DERRIÈRE est REPORTÉ, pas asserté : c'est l'objet même du rabattement.
 * Et une GARDE DE PRÉMISSE le tient : si plus AUCUNE géométrie du balayage ne
 * retire quoi que ce soit, le cas ne mesure plus rien et devient rouge — c'est
 * ce qui arrive si l'on aligne la fenêtre du quad sur `fenS`/`fenE`, et le
 * commentaire de `tessellate.ts` doit alors être réécrit avec elle.
 *
 * DEUX AXES BALAYÉS (« un plateau observé sur un axe n'est pas un plateau ») :
 * trois rayons × trois courbures.
 */
const devine = (() => {
  const out = []
  for (const r of [20, 60, 90]) {
    for (const k of [0.25, 0.35, 1]) {
      const Rc = k * r
      const pts = []
      for (let s = 0; s <= 2 * r; s += 1) {
        const a = s / Rc
        pts.push(Rc * Math.sin(a), Rc * (1 - Math.cos(a)), r)
      }
      // Bout de DÉPART coupé SANS direction fournie : le tessellateur devine son
      // plan sur le premier segment BRUT, normale `(raw1 − raw0)` normalisée, et
      // recule le point de `eps` = 0,7 px de dessin (`detail` et `radiusScale`
      // valent 1 ici, donc `apparent` = 1). On le réplique pour pouvoir ventiler.
      const o = { ...BROSSE, size: 2 * r, capStart: false, capEnd: true }
      const c = T.centerlineFor(Float32Array.from(pts), o)
      const dx = pts[3] - pts[0]
      const dy = pts[4] - pts[1]
      const L = Math.hypot(dx, dy)
      const nx = dx / L
      const ny = dy / L
      const Px = c.x[0] - nx * EPS_PLAN
      const Py = c.y[0] - ny * EPS_PLAN
      const B = [-3 * r, 3 * r, -3 * r, 3 * r]
      const sans = aire(tess(pts, o, TQ), ...B)
      const avec = aire(tess(pts, o), ...B)
      const W = Math.round((B[1] - B[0]) * S)
      let derriere = 0
      let devant = 0
      for (let gy = 0; gy < sans.g.length / W; gy++)
        for (let gx = 0; gx < W; gx++) {
          const i = gy * W + gx
          if (!(sans.g[i] && !avec.g[i])) continue
          const px = B[0] + (gx + 0.5) / S
          const py = B[2] + (gy + 0.5) / S
          if ((px - Px) * nx + (py - Py) * ny < 0) derriere++
          else devant++
        }
      out.push({ r, k, derriere: derriere / (S * S), devant: devant / (S * S) })
    }
  }
  return out
})()
const gDev = devine.every((d) => d.derriere === 0)
  ? 'PRÉMISSE FAUSSE — aucun quad rabattu sur tout le balayage : la fenêtre du quad ne dépasse plus celle du disque, et le commentaire de `tessellate.ts` est à réécrire'
  : null
j.cas(
  '14 · sur un plan DEVINÉ, le rabattement des quads ne retire rien EN AVANT du plan',
  '0 px² retirés du côté AVANT, contre la référence SANS rabattement — ce qui est retiré DERRIÈRE est reporté',
  gDev ?? devine.map((d) => `r ${d.r}/Rc ${d.k.toFixed(2)} r : arrière ${d.derriere} · avant ${d.devant}`).join(' · '),
  gDev === null && devine.every((d) => d.devant === 0),
)

/* ═════ 15-16. LE PLAN EST L'ARÊTE DU LASSO — et la MÊME des deux côtés ═════ */

/**
 * ── 15. LE PLAN D'UNE FRONTIÈRE INTERNE EST LA NORMALE DE L'ARÊTE DU LASSO ──
 *
 * Le constat de Reda, dans sa formulation la plus courte : son lasso traversait
 * un trait épais EN DIAGONALE et la coupe sortait PERPENDICULAIRE au trait.
 * L'attendu n'est donc PAS une constante — c'est la normale de l'arête que le
 * banc a lui-même posée, recalculée ici depuis les sommets de `bande()`, jamais
 * lue sur la production qu'elle juge.
 *
 * ⚠️ LES CAS 1 À 14 RESTENT TOUS VERTS SI `planFrontiere` REDEVIENT LA TANGENTE —
 * vérifié en jouant le sabotage : ils mesurent ce que le plan FAIT (il tranche,
 * il ne détruit rien, il survit à une recoupe), pas son ORIENTATION. Sans les cas
 * 15 à 17, la tranche entière serait couverte par des bancs qui ne la protègent
 * pas (leçon n°96). ⚠️ ET CE CAS N'EST PAS « LE SEUL » À TOMBER, contrairement à
 * ce qui était écrit ici : le sabotage fait tomber le 15 ET le 16, la revue l'a
 * rejoué (15 OK · 2 KO) et le rapport de la tranche le disait déjà — le
 * commentaire contredisait son propre rapport.
 */
const AZ_MAX = 0.5
const azArete = (() => {
  const d = 100 / PENTE
  // Arête d'ENTRÉE de la bande, orientée dans le sens du tracé ([1, 0]).
  const ex = 2 * d
  const ey = 200
  const L = Math.hypot(ex, ey)
  let nx = -ey / L
  let ny = ex / L
  if (nx < 0) {
    nx = -nx
    ny = -ny
  }
  return azimut([nx, ny])
})()
/** Les plans des frontières INTERNES du découpage : tout bout qui n'est pas un
 * bout du trait. Sur cette géométrie, le trait est coupé aux deux bouts par la
 * MÊME paire d'arêtes parallèles, donc tous doivent rendre le même azimut. */
const internes = []
for (const r of rubans0) {
  const n = r.points.length / 3
  const debutTrait = r.points[0] === bake0[0] && r.points[1] === bake0[1]
  const finTrait = r.points[(n - 1) * 3] === bake0[(bake0.length / 3 - 1) * 3] && r.points[(n - 1) * 3 + 1] === bake0[(bake0.length / 3 - 1) * 3 + 1]
  if (!debutTrait && r.dirStart !== undefined) internes.push({ quoi: `${r.inside ? 'pris' : 'reste'}.début`, az: azimut(r.dirStart) })
  if (!finTrait && r.dirEnd !== undefined) internes.push({ quoi: `${r.inside ? 'pris' : 'reste'}.fin`, az: azimut(r.dirEnd) })
}
const pireAz = internes.reduce((m, h) => Math.max(m, Math.abs(h.az - azArete)), 0)

/**
 * ── LA CAPTURE DE REDA, dans le banc ──
 *
 * Trait DIAGONAL épais, lasso QUADRILATÈRE peu incliné, et surtout **ÉCHANTILLONNÉ
 * comme le geste réel** : `lassoPts` contient la polyligne du pointeur, pas les
 * quatre sommets du dessin. C'est ce qui met le CROISEMENT près d'un SOMMET du
 * quadrilatère — un côté de la coupure est alors borné par une arête et l'autre
 * par sa perpendiculaire.
 *
 * ⚠️ **SA COLONNE EST REPORTÉE, PAS ASSERTÉE, ET C'EST UNE LEÇON DE BANC.** Cette
 * reconstruction n'est PAS le tracé de Reda : un trait de perfect-freehand n'a ni
 * le pas ni le profil de rayon de sa doublure synthétique. Mesuré : la
 * reconstruction passe la CONDITION DE FAISABILITÉ (`transverse.ts`) dès une
 * marge de 1,5, quand le VRAI tracé, joué au navigateur, en exige 2,2. Asserter
 * ici que ses plans valent l'arête ferait dire au banc ce que le produit NE FAIT
 * PAS. Le chiffre reste imprimé — il sert à voir la marge —, il ne décide de rien.
 *
 * ⚠️ C'EST LE SEUL CAS QUI VOIT CE PIÈGE, et il a mordu : une version fusionnait
 * les deux arêtes d'une coupure par leur BISSECTRICE sans condition. Sur un bord
 * ondulé c'est juste ; sur ce coin-ci, la bissectrice tombe à −66° entre une arête
 * à −21° et sa perpendiculaire, et le débord du morceau déplacé passait de 3,08 %
 * à 6,26 % au banc navigateur. Sur les quatre sommets NUS (sans échantillonnage),
 * le piège n'existe pas : tous les plans valent −21° dans les deux versions.
 */
const REDA_AZ = -21.04
/** La marge de la condition, LUE sur `src/transverse.ts` — un jumeau numérique
 * du facteur de production mentirait au premier réglage (leçon n°94). La lecture
 * ASSERTE d'avoir trouvé sa ligne (leçon n°104). */
const RECOUVREMENT_MARGE_BANC = (() => {
  const m = /const RECOUVREMENT_MARGE = ([0-9.]+)/.exec(SRC_TRANSVERSE)
  if (m === null) throw new Error('`RECOUVREMENT_MARGE` introuvable dans src/transverse.ts')
  return Number(m[1])
})()
const redaTrait = (() => {
  const p = []
  const n = Math.round(Math.hypot(500, -450) / PAS)
  for (let k = 0; k <= n; k++) p.push(300 + (500 * k) / n, 700 - (450 * k) / n, Math.max(0.5, 16 * Math.sin((Math.PI * k) / n)))
  return Float32Array.from(p)
})()
const redaLasso = (() => {
  const som = [[460, 415], [590, 365], [640, 495], [510, 545]]
  const out = []
  for (let i = 0; i < som.length; i++) {
    const a = som[i]
    const b = som[(i + 1) % som.length]
    for (let k = 0; k < 10; k++) out.push(a[0] + ((b[0] - a[0]) * k) / 10, a[1] + ((b[1] - a[1]) * k) / 10)
  }
  return out
})()
const redaPlans = (() => {
  const rs = V.rubansDepuisSections(redaTrait, V.sectionsTransverses(redaTrait, redaLasso), true, true, undefined, undefined, redaLasso)
  const nB = redaTrait.length / 3
  const out = []
  for (const r of rs) {
    const n = r.points.length / 3
    const debut = r.points[0] === redaTrait[0] && r.points[1] === redaTrait[1]
    const fin = r.points[(n - 1) * 3] === redaTrait[(nB - 1) * 3] && r.points[(n - 1) * 3 + 1] === redaTrait[(nB - 1) * 3 + 1]
    if (!debut && r.dirStart !== undefined) out.push({ quoi: `${r.inside ? 'pris' : 'reste'}.début`, az: azimut(r.dirStart) })
    if (!fin && r.dirEnd !== undefined) out.push({ quoi: `${r.inside ? 'pris' : 'reste'}.fin`, az: azimut(r.dirEnd) })
  }
  return out
})()
const pireReda = redaPlans.reduce((m, h) => Math.max(m, Math.abs(h.az - REDA_AZ)), 0)
/**
 * LA MARGE DE LA CONDITION sur la capture de Reda — `2·r·tan θ` contre le pas de
 * tracé, aux deux croisements. C'est le nombre qui décide si sa coupe franche est
 * GRATUITE, et il est REPORTÉ ici parce qu'il ne s'asserte pas : il appartient à
 * l'arbitrage, pas au banc.
 */
const redaMarge = (() => {
  const th = Math.abs(((REDA_AZ - (-42.0)) * Math.PI) / 180)
  const nB = redaTrait.length / 3
  const out = []
  // Les deux abscisses où le tracé traverse le quadrilatère, relevées sur les
  // rubans eux-mêmes (aucune position supposée).
  const rs = V.rubansDepuisSections(redaTrait, V.sectionsTransverses(redaTrait, redaLasso), true, true, undefined, undefined, redaLasso)
  for (const rb of rs) {
    if (!rb.inside) continue
    for (const p of [[rb.points[0], rb.points[1]], [rb.points[(rb.points.length / 3 - 1) * 3], rb.points[(rb.points.length / 3 - 1) * 3 + 1]]]) {
      let best = 0
      let d2 = Infinity
      for (let k = 0; k < nB; k++) {
        const dx = redaTrait[k * 3] - p[0]
        const dy = redaTrait[k * 3 + 1] - p[1]
        if (dx * dx + dy * dy < d2) { d2 = dx * dx + dy * dy; best = k }
      }
      const r = redaTrait[best * 3 + 2]
      const i0 = Math.max(1, best)
      const pas = Math.hypot(redaTrait[i0 * 3] - redaTrait[(i0 - 1) * 3], redaTrait[i0 * 3 + 1] - redaTrait[(i0 - 1) * 3 + 1])
      out.push({ r, pas, exige: 2 * r * Math.tan(th) })
    }
  }
  return out
})()
const gAz = internes.length === 0 ? 'PRÉMISSE FAUSSE — aucune frontière interne : le cas asserterait sur un ensemble VIDE (leçon n°101)'
  : redaPlans.length === 0 ? 'PRÉMISSE FAUSSE — la capture de Reda ne rend aucune frontière interne' : null
j.cas(
  '15 · le plan d’une frontière INTERNE est la normale de l’ARÊTE DU LASSO',
  `${azArete.toFixed(1)}° sur la bande, au degré près (écart ≤ ${AZ_MAX}°) — 0,0° serait la tangente du parent, le défaut`,
  gAz ?? `bande : ${internes.length} frontière(s), pire écart ${pireAz.toFixed(1)}°` +
    ` ‖ REPORTÉ, non borné — la capture de Reda RECONSTRUITE ici rend ${redaPlans.map((h) => h.az.toFixed(1) + '°').join(' ')}` +
    ` (l’arête vaut ${REDA_AZ}°, la tangente −42,0°) · la condition lui accorde ${redaMarge.map((m) => `${(RECOUVREMENT_MARGE_BANC * m.pas).toFixed(1)} px pour ${m.exige.toFixed(1)} exigés`).join(' · ')}`,
  gAz === null && pireAz <= AZ_MAX,
)

/**
 * ── 16. LES DEUX CÔTÉS D'UNE MÊME COUPURE SONT TRANCHÉS PAR LA MÊME DROITE ──
 *
 * C'est l'invariant dont le bloc `netCut` fait sa raison d'être, et il a été
 * affirmé DEUX FOIS dans des commentaires avant d'être mesuré FAUX. Ce que la
 * revue avait démoli : sur une coupe OBLIQUE, le morceau pris APPARAÎT et le
 * reste DISPARAÎT à des points `i` DIFFÉRENTS, donc toute grandeur du PARENT
 * évaluée « au point de la frontière » donne deux valeurs différentes.
 *
 * ⚠️ IL FAUT UN PARENT COURBE POUR QUE LE CAS AIT UN SENS. Sur un trait DROIT,
 * les tangentes de deux points distincts sont égales : l'ancienne construction y
 * passait, et le cas serait vert des deux côtés du correctif. Sur un arc, elles
 * ne le sont plus — c'est la seule géométrie qui SÉPARE les deux constructions.
 * L'écart est mesuré comme le SINUS entre les deux vecteurs (donc en droite, pas
 * en sens : les deux plans d'une coupure sont la même DROITE, chacun orienté vers
 * la matière de SON côté — cf. `planFrontiere`).
 *
 * ⚠️ ET LA COURBURE SE CHOISIT ENTRE DEUX MURS, les deux mesurés en balayant
 * (Rc, longueur, s0, pente) — pas au jugé. TROP DROIT : la rotation de la
 * tangente entre les deux points de frontière tombe sous la tolérance et le cas
 * ne sépare plus rien. TROP COURBE : le trait s'échappe de la bande par le CÔTÉ
 * au lieu de sa face de sortie, ou boucle et la retraverse — la prémisse « une
 * entrée, une sortie, trois rubans » devient fausse, et à `Rc = 80` sur 500 px
 * (l'arc que le cas 4 utilise, qui fait un TOUR COMPLET) les deux plans de la
 * sortie sont légitimement DIFFÉRENTS : l'un est l'arête de sortie, l'autre
 * l'arête de FLANC par laquelle le trait est parti. La garde de prémisse
 * ci-dessous refuse de conclure dans ce régime plutôt que de le lire comme un
 * défaut. Le premier couple retenu, `Rc = 300` sur 400 px (76° d'arc, sans
 * boucle) avec une bande à 45°, laisse la tangente tourner ~7,6° entre les deux
 * frontières — treize fois la tolérance.
 *
 * ⚠️ ET UNE GÉOMÉTRIE NE SUFFIT PAS. Celle-ci sépare l'ARÊTE de la TANGENTE et
 * ne voit rien de l'APPARIEMENT des deux côtés : la revue a trouvé le défaut sur
 * un arc BEAUCOUP plus mou (11,5° sur toute sa longueur), où un côté n'a aucune
 * arête à élire. Les deux vivent donc dans ce cas, chacune avec son sabotage.
 *
 * `SIN_MAX = 0,01` ≈ 0,6° : la tolérance d'égalité de deux flottants, pas un
 * seuil de qualité. Le défaut qu'il attrape se compte en degrés (sabotage joué).
 */
const SIN_MAX = 0.01
/**
 * DEUX GÉOMÉTRIES, ET CHACUNE DÉFEND UN DÉFAUT DIFFÉRENT — c'est pour ça qu'il
 * en faut deux et pas une (sabotages joués, cf. le rapport de la tranche) :
 *  · **A, l'arc large à bande de 45°** fait tourner la tangente du parent entre
 *    les deux points de frontière : elle sépare le PLAN D'ARÊTE de la TANGENTE.
 *    Elle ne voit RIEN du défaut d'appariement.
 *  · **B, la géométrie de la revue** (arc de rayon 1500 sur 300 px — 11,5° d'arc,
 *    un trait ORDINAIRE à peine courbe —, bande à 63°) : un côté élit son arête,
 *    l'autre n'en trouve AUCUNE et retombe sur la tangente. Elle sépare
 *    l'APPARIEMENT de l'élection par CÔTÉ, et elle seule. Sans elle, la marche
 *    passait au vert en créant 28° d'écart là où l'état d'avant en faisait 1.
 */
const COUPURES = [
  { nom: 'A · arc large, bande à 45°', bake: () => arcParent(300, 400), s0: 200, pente: 1 },
  { nom: 'B · arc de la revue (Rc 1500), bande à 63°', bake: () => arcParent(1500, 300), s0: 150, pente: 2 },
  { nom: 'C · le même, bande TRAPÈZE (63° puis 81°)', bake: () => arcParent(1500, 300), s0: 150, pente: 2, pente2: 6 },
]
const coupuresAppariees = COUPURES.map((c) => {
  const bake = c.bake()
  const poly = c.pente2 === undefined ? bandeSur(bake, c.s0, 60, c.pente) : bandeTrapeze(bake, c.s0, 60, c.pente, c.pente2)
  const rs = V.rubansDepuisSections(bake, V.sectionsTransverses(bake, poly), true, true, undefined, undefined, poly)
  const pris = rs.filter((r) => r.inside)
  const nB = bake.length / 3
  // Les deux restes, identifiés par le BOUT DU TRAIT qu'ils portent — pas par
  // leur rang dans le tableau, qui est un détail de l'ordre de fermeture.
  const avant = rs.filter((r) => !r.inside && r.points[0] === bake[0] && r.points[1] === bake[1])
  const apres = rs.filter((r) => {
    const n = r.points.length / 3
    return !r.inside && r.points[(n - 1) * 3] === bake[(nB - 1) * 3] && r.points[(n - 1) * 3 + 1] === bake[(nB - 1) * 3 + 1]
  })
  if (rs.length !== 3 || pris.length !== 1 || avant.length !== 1 || apres.length !== 1)
    return { nom: c.nom, garde: `PRÉMISSE FAUSSE — ${rs.length} rubans (${pris.length} pris, ${avant.length} avant, ${apres.length} après) : la coupe attendue n’a pas eu lieu` }
  // ⚠️ GARDE DE PRÉMISSE — « trois rubans » ne donne PAS la topologie
  // « avant · pris · après ». Quand la bande est plus ÉTROITE que le trait est
  // large, le dehors est en DEUX morceaux LATÉRAUX qui COEXISTENT tout du long ;
  // les étiquettes avant/après mentent alors, et le cas comparerait les plans de
  // DEUX COUPURES DIFFÉRENTES — un faux positif à 45° mesuré en balayage. On
  // exige donc que les deux restes ne se chevauchent pas le long du tracé.
  const proche = (x, y) => {
    let best = 0
    let d2 = Infinity
    for (let k = 0; k < nB; k++) {
      const dx = bake[k * 3] - x
      const dy = bake[k * 3 + 1] - y
      const d = dx * dx + dy * dy
      if (d < d2) {
        d2 = d
        best = k
      }
    }
    return best
  }
  const nA = avant[0].points.length / 3
  const finAvant = proche(avant[0].points[(nA - 1) * 3], avant[0].points[(nA - 1) * 3 + 1])
  const debutApres = proche(apres[0].points[0], apres[0].points[1])
  if (finAvant >= debutApres)
    return { nom: c.nom, garde: `PRÉMISSE FAUSSE — les deux restes COEXISTENT (avant finit au point ${finAvant}, après commence au ${debutApres}) : ce n’est pas une coupe traversante` }
  const sinus = (a, b) => (a === undefined || b === undefined ? null : Math.abs(a[0] * b[1] - a[1] * b[0]))
  const entree = sinus(avant[0].dirEnd, pris[0].dirStart)
  const sortie = sinus(pris[0].dirEnd, apres[0].dirStart)
  if (entree === null || sortie === null) return { nom: c.nom, garde: 'PRÉMISSE FAUSSE — une des quatre frontières ne porte pas de plan' }
  return {
    nom: c.nom,
    garde: null,
    entree,
    sortie,
    dits: `${c.nom} : entrée ${azimut(avant[0].dirEnd).toFixed(1)}° vs ${azimut(pris[0].dirStart).toFixed(1)}° (sin ${entree.toFixed(4)})` +
      ` · sortie ${azimut(pris[0].dirEnd).toFixed(1)}° vs ${azimut(apres[0].dirStart).toFixed(1)}° (sin ${sortie.toFixed(4)})`,
  }
})
const gCoupure = coupuresAppariees.find((x) => x.garde !== null)
j.cas(
  '16 · les deux côtés d’une coupure portent la MÊME droite, sur TROIS géométries',
  `sinus entre les deux plans ≤ ${SIN_MAX} aux DEUX coupures de CHAQUE géométrie`,
  gCoupure ? `${gCoupure.nom} → ${gCoupure.garde}` : coupuresAppariees.map((x) => x.dits).join(' | '),
  gCoupure === undefined && coupuresAppariees.every((x) => x.entree <= SIN_MAX && x.sortie <= SIN_MAX),
)

/* ═════ 17. LE LASSO À MAIN LEVÉE — la FORME, l'axe qui manquait ═════ */

/**
 * ── 17. SUR DES LASSOS À MAIN LEVÉE, LES DEUX CÔTÉS D'UNE COUPURE S'ACCORDENT ──
 *
 * ⚠️ CE CAS EXISTE PARCE QUE LES CAS 15 ET 16 NE SUFFISENT PAS, ET C'EST MESURÉ,
 * pas supposé : ils jouent des BANDES à quatre sommets. Une revue a balayé la
 * FORME du lasso — l'axe qu'aucun balayage de cette tranche ne faisait varier —
 * et a trouvé **41 lassos sur 41** où les deux côtés d'une même coupure portaient
 * des droites DIFFÉRENTES (33,3° d'écart moyen, 69,3° au pire) là où la tangente
 * du parent en donnait 0,00°. Le générateur ci-dessous est le SIEN, repris tel
 * quel avec sa graine : un banc qui reconstruirait sa propre forme de lasso
 * repartirait à zéro sur l'axe qui a mordu.
 *
 * POURQUOI CE N'EST PAS COSMÉTIQUE : deux droites de rabotage différentes
 * laissent entre elles un coin qui n'appartient à AUCUN morceau — des ENCOCHES
 * sur la silhouette, aux coupures.
 *
 * DEUX GRANDEURS, DE POLARITÉ OPPOSÉE, ET UNE SEULE EST ASSERTÉE (leçon n°117) :
 *  · l'ÉCART entre les deux plans d'une coupure — c'est l'invariant, il est
 *    borné ici, et il doit valoir zéro comme la tangente ;
 *  · l'encre DÉTRUITE contre le témoin TANGENTE — REPORTÉE, PAS BORNÉE, et il
 *    faut dire pourquoi : elle reste SUPÉRIEURE à celle de la tangente, et ce
 *    n'est pas ce cas-ci qui en décidera. Sa cause est mesurée et elle est
 *    AILLEURS : le recouvrement d'un pas aux frontières (`rubansDepuisSections`)
 *    est calibré pour une coupe PERPENDICULAIRE ; un plan OBLIQUE mord plus loin
 *    le long de l'axe et le voisin ne l'atteint plus. La borner ici figerait dans
 *    un banc un arbitrage qui appartient à Reda.
 */
const LASSOS_N = 160
const DESAPP_MAX = 0.01
/** LE GÉNÉRATEUR DE LA REVUE, à la ligne près : boucle fermée bruitée de 48 à 88
 * sommets, ondulation 2-10 % — un lasso DOUX, pas une étoile. Graine 31. */
function lassosLibres(graine, combien) {
  let s = graine
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const out = []
  for (let k = 0; k < combien; k++) {
    const cx = 150 + rnd() * 300
    const cy = -40 + rnd() * 80
    const rx = 60 + rnd() * 160
    const ry = 60 + rnd() * 160
    const rot = rnd() * Math.PI
    const n = 48 + Math.floor(rnd() * 40)
    const amp = 0.02 + rnd() * 0.08
    const f1 = 2 + Math.floor(rnd() * 4)
    const f2 = 3 + Math.floor(rnd() * 5)
    const ph1 = rnd() * 6.28
    const ph2 = rnd() * 6.28
    const p = []
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2
      const kk = 1 + amp * (Math.sin(f1 * t + ph1) + 0.6 * Math.sin(f2 * t + ph2))
      const x = rx * kk * Math.cos(t)
      const y = ry * kk * Math.sin(t)
      p.push(cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot))
    }
    out.push(p)
  }
  return out
}
/** Le trait de la revue : 600 px, incliné de 3° — jamais axé sur l'écran. Le
 * RAYON est un paramètre, et c'est le sujet : voir les deux régimes ci-dessous. */
function trait17(r) {
  const t = (3 * Math.PI) / 180
  const p = []
  const L = 600
  const n = Math.round(L / PAS)
  for (let k = 0; k <= n; k++) p.push(((L * k) / n) * Math.cos(t), ((L * k) / n) * Math.sin(t), r)
  return Float32Array.from(p)
}
/** Boîte serrée sur l'encre du parent le plus large — `manque` et `hors` en sont
 * tous deux des sous-ensembles, et les deux colonnes partagent la même boîte. */
const BOX17 = [-80, 680, -80, 120]
/** L'écart entre les deux plans d'une MÊME coupure — rubans triés le long du
 * trait, la coupure `k` est la paire `(rubans[k].dirEnd, rubans[k+1].dirStart)`.
 * C'est l'appariement de la revue, aucun voisinage inventé. */
function desappariement(rs) {
  const tri = [...rs].sort((a, b) => a.points[0] - b.points[0])
  let pire = 0
  let n = 0
  for (let k = 0; k + 1 < tri.length; k++) {
    // ⚠️ UNE COUPURE SÉPARE LE DEDANS DU DEHORS. Deux rubans VOISINS du MÊME
    // côté ne sont pas les deux faces d'une coupure : c'est une SCISSION du
    // dehors en deux morceaux latéraux, et leurs deux plans viennent de coupures
    // DIFFÉRENTES. L'instrument de la revue ne posait pas cette condition — sur
    // son rayon 60 la topologie ne se présentait pas, sur un rayon 20 si, et il
    // lisait alors 24,8° d'écart entre deux bouts qui n'ont rien à s'accorder.
    if (tri[k].inside === tri[k + 1].inside) continue
    const a = tri[k].dirEnd
    const b = tri[k + 1].dirStart
    if (a === undefined || b === undefined) continue
    n++
    pire = Math.max(pire, Math.abs(a[0] * b[1] - a[1] * b[0]))
  }
  return { pire, n }
}
/**
 * DEUX RÉGIMES DE RAYON, ET C'EST LE CŒUR DE CE CAS.
 *
 * Le recouvrement des morceaux aux frontières vaut UN PAS de tracé (~8,3 px de
 * dessin, `rubansDepuisSections`, « recouvrir généreusement »). Un plan OBLIQUE à
 * θ de la tangente exige, lui, `2·r·tan θ` de recouvrement AXIAL pour que le
 * morceau voisin atteigne encore ce que ce plan a retiré. Le rapport de ces deux
 * longueurs décide de tout, et le rayon y est le seul terme libre :
 *
 *  · **r ≤ 24**, le domaine des quatre BROSSES (Stylo 6, Technique 12,5,
 *    Pinceau 16, Surligneur 24 en rayon de dessin) : `2·r·tan 12°` vaut ~10 px,
 *    l'ordre du pas. L'encre détruite est au bruit et le débord s'effondre. C'est
 *    le régime ASSERTÉ ici, sur les deux polarités.
 *  · **r = 60**, hors de portée des brosses mais ATTEIGNABLE par le REMPLISSAGE
 *    (`main.ts`, un ruban rectangulaire dont le rayon monte à 300 px de dessin) :
 *    ~25 px exigés contre 8,3 disponibles. La CONDITION DE FAISABILITÉ y refuse
 *    donc la quasi-totalité des arêtes et la coupe redevient celle de la tangente
 *    — l'encre détruite y est asservie AUSSI, et le prix est visible dans la
 *    colonne débord : il n'y a plus de gain à ce rayon-là. C'est le choix assumé
 *    « ne rien casser » plutôt que « gagner en détruisant ».
 */
const R17_BROSSE = 20
const R17_REMPLI = 60
/** Encre détruite tolérée EN TOTAL sur les lassos rastérisés, en px². Le témoin
 * TANGENTE en laisse déjà quelques dizaines sur le même balayage (la découpe en
 * rubans n'est pas exacte) : on borne l'ÉCART, pas la valeur. */
const DETRUIT_MARGE = 40
function balayerMainLevee(r, combien) {
  const bake = trait17(r)
  const br = { ...BROSSE, size: 2 * r }
  const parent = aire(tess([...bake], { ...br, capStart: true, capEnd: true }), ...BOX17)
  const res = { n: 0, pireEcart: 0, pireSeed: -1, detruitA: 0, detruitB: 0, horsA: 0, horsB: 0, nRaster: 0 }
  const lassos = lassosLibres(31, LASSOS_N)
  const union = (rs, pris) => {
    const g = new Uint8Array(parent.g.length)
    for (const rb of rs) {
      if (pris && !rb.inside) continue
      const o = { ...br, capStart: rb.capStart, capEnd: rb.capEnd }
      if (rb.dirStart !== undefined) o.cutStartDir = rb.dirStart
      if (rb.dirEnd !== undefined) o.cutEndDir = rb.dirEnd
      const p0 = rb.points[0]
      const p1 = rb.points[1]
      const pts = []
      for (let i = 0; i < rb.points.length / 3; i++) pts.push(rb.points[i * 3] - p0, rb.points[i * 3 + 1] - p1, rb.points[i * 3 + 2])
      const gg = aire(tess(pts, o), BOX17[0] - p0, BOX17[1] - p0, BOX17[2] - p1, BOX17[3] - p1)
      for (let i = 0; i < g.length && i < gg.g.length; i++) if (gg.g[i]) g[i] = 1
    }
    return g
  }
  for (let k = 0; k < lassos.length; k++) {
    const poly = lassos[k]
    let A
    let B
    try {
      A = V.rubansDepuisSections(bake, V.sectionsTransverses(bake, poly), true, true, undefined, undefined, poly)
      B = VT.rubansDepuisSections(bake, VT.sectionsTransverses(bake, poly), true, true, undefined, undefined, poly)
    } catch {
      continue
    }
    if (!A.some((x) => x.inside)) continue
    // ⚠️ DEUX PRÉMISSES DIFFÉRENTES, ET C'EST LE POINT. L'ÉCART entre les deux
    // côtés d'une coupure n'a de sens que là où une coupure est DÉFINIE : garde
    // stricte de la revue (exactement 3 rubans, 2 coupures à plan des deux
    // côtés). Les deux grandeurs d'ENCRE, elles, se mesurent sur la réunion
    // contre le parent — aucun appariement n'y entre, donc AUCUNE raison de
    // filtrer. Les filtrer était un défaut mesuré du cas : le régime coûteux
    // d'une marge trop large vit précisément dans les topologies à plus de trois
    // rubans, et le sabotage « f hors bande » passait au vert.
    const d = desappariement(A)
    if (A.length === 3 && B.length === 3 && d.n === 2) {
      res.n++
      if (res.pireSeed < 0 || d.pire > res.pireEcart) {
        res.pireEcart = d.pire
        res.pireSeed = k
      }
    }
    // Les DEUX POLARITÉS, sur les `combien` premiers lassos : la rastérisation
    // coûte, et `combien` suffit à les chiffrer.
    if (res.nRaster >= combien) continue
    res.nRaster++
    const uA = union(A, false)
    const uB = union(B, false)
    const pA = union(A, true)
    const pB = union(B, true)
    for (let i = 0; i < parent.g.length; i++) {
      const gx = i % parent.W
      const gy = (i - gx) / parent.W
      const dedans = pointInPolyBanc(BOX17[0] + (gx + 0.5) / S, BOX17[2] + (gy + 0.5) / S, poly)
      if (parent.g[i]) {
        if (!uA[i]) res.detruitA++
        if (!uB[i]) res.detruitB++
      }
      if (!dedans) {
        if (pA[i]) res.horsA++
        if (pB[i]) res.horsB++
      }
    }
    res.detruitA /= 1
    res.detruitB /= 1
  }
  res.detruitA /= S * S
  res.detruitB /= S * S
  res.horsA /= S * S
  res.horsB /= S * S
  return res
}
/** Le prédicat d'appartenance DU BANC (lancer de rayon), pas celui de la
 * production : un instrument qui emprunterait le prédicat qu'il vérifie ne
 * pourrait pas le contredire. */
function pointInPolyBanc(x, y, poly) {
  let dedans = false
  const m = poly.length / 2
  for (let i = 0, j = m - 1; i < m; j = i++) {
    const xi = poly[i * 2]
    const yi = poly[i * 2 + 1]
    const xj = poly[j * 2]
    const yj = poly[j * 2 + 1]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans
  }
  return dedans
}
const mlBrosse = balayerMainLevee(R17_BROSSE, 30)
const mlRempli = balayerMainLevee(R17_REMPLI, 30)
const gML = mlBrosse.n < 20 ? `PRÉMISSE FAUSSE — seulement ${mlBrosse.n} lassos concluants sur ${LASSOS_N} : le balayage ne dit plus rien` : null
j.cas(
  '17 · sur des lassos À MAIN LEVÉE, la coupe s’accorde et ne détruit rien, AUX DEUX RAYONS',
  `sinus ≤ ${DESAPP_MAX} · encre détruite ≤ tangente + ${DETRUIT_MARGE} px² · débord ≤ celui de la tangente — aux DEUX régimes de rayon`,
  gML ??
    `r ${R17_BROSSE} (brosses) : ${mlBrosse.n} lassos · pire sinus ${mlBrosse.pireEcart.toFixed(4)} (seed ${mlBrosse.pireSeed})` +
      ` · détruit ${mlBrosse.detruitA.toFixed(0)} vs ${mlBrosse.detruitB.toFixed(0)} px² · débord ${mlBrosse.horsA.toFixed(0)} vs ${mlBrosse.horsB.toFixed(0)} px²` +
      ` ‖ r ${R17_REMPLI} (remplissage) : ${mlRempli.n} lassos · pire sinus ${mlRempli.pireEcart.toFixed(4)}` +
      ` · détruit ${mlRempli.detruitA.toFixed(0)} vs ${mlRempli.detruitB.toFixed(0)} px²` +
      ` · débord ${mlRempli.horsA.toFixed(0)} vs ${mlRempli.horsB.toFixed(0)} px²`,
  gML === null &&
    mlBrosse.pireEcart <= DESAPP_MAX &&
    mlRempli.pireEcart <= DESAPP_MAX &&
    mlBrosse.detruitA <= mlBrosse.detruitB + DETRUIT_MARGE &&
    mlBrosse.horsA <= mlBrosse.horsB &&
    // AUX DEUX RAYONS, et sans report : c'est la CONDITION DE FAISABILITÉ qui le
    // permet — au régime du remplissage elle refuse la quasi-totalité des arêtes,
    // donc la coupe y redevient celle de la tangente au px² près. Le prix est
    // écrit dans la colonne débord : il n'y a plus de gain là-bas.
    mlRempli.detruitA <= mlRempli.detruitB + DETRUIT_MARGE &&
    mlRempli.horsA <= mlRempli.horsB,
)

/* ═════ 18. LE BORD QUI LONGE LA LARGEUR — ce que le seuil refuse ═════ */

/**
 * ── 18. UNE ARÊTE PRESQUE PARALLÈLE AU TRACÉ NE DEVIENT PAS UN PLAN DE COUPE ──
 *
 * La géométrie est celle qu'une revue a construite pour mettre en défaut le
 * RETRAIT du seuil : un lasso dont le bord bas passe DANS la largeur d'un trait
 * épais (y = −50 pour un rayon 60) et remonte de `a` degrés seulement. Ce bord
 * est alors la SEULE borne de l'intervalle, donc l'arête élue ; sa normale est à
 * ~90° de la tangente, le plan devient PARALLÈLE au trait et RASE le ruban sur
 * toute sa longueur au lieu de le couper. Chiffré par la revue : **900,1 px²
 * détruits contre 9,2** à a = 0,5°.
 *
 * C'est ce cas, et lui seul, que `PLAN_COS_MIN` existe pour refuser — les lassos
 * à main levée du cas 17 n'y touchent pas (le seuil n'y change la destruction que
 * de quelques pour cent, mesuré). Sans ce cas-ci, retirer le seuil ne ferait
 * tomber AUCUN banc (sabotage joué).
 *
 * La borne est le TÉMOIN, pas une constante : l'arête ne doit pas détruire plus
 * que la tangente, à `MARGE_LONGE` près. On ne demande pas un zéro que la
 * représentation en rubans ne rend pas.
 */
const MARGE_LONGE = 20
const longeLargeur = (() => {
  const R18 = 60
  const B18 = { ...BROSSE, size: 2 * R18 }
  const BOX = [-150, 750, -260, 400]
  const bake = (() => {
    const p = []
    for (let x = 0; x <= 600; x += PAS) p.push(x, 0, R18)
    return Float32Array.from(p)
  })()
  const parent = aire(tess([...bake], { ...B18, capStart: true, capEnd: true }), ...BOX)
  const manqueDe = (Vm, poly) => {
    const rs = Vm.rubansDepuisSections(bake, Vm.sectionsTransverses(bake, poly), true, true, undefined, undefined, poly)
    const g = new Uint8Array(parent.g.length)
    for (const r of rs) {
      const o = { ...B18, capStart: r.capStart, capEnd: r.capEnd }
      if (r.dirStart !== undefined) o.cutStartDir = r.dirStart
      if (r.dirEnd !== undefined) o.cutEndDir = r.dirEnd
      const p0 = r.points[0]
      const p1 = r.points[1]
      const pts = []
      for (let i = 0; i < r.points.length / 3; i++) pts.push(r.points[i * 3] - p0, r.points[i * 3 + 1] - p1, r.points[i * 3 + 2])
      const gg = aire(tess(pts, o), BOX[0] - p0, BOX[1] - p0, BOX[2] - p1, BOX[3] - p1)
      for (let i = 0; i < g.length && i < gg.g.length; i++) if (gg.g[i]) g[i] = 1
    }
    let m = 0
    for (let i = 0; i < parent.g.length; i++) if (parent.g[i] && !g[i]) m++
    return { manque: m / (S * S), plans: rs.filter((r) => r.dirStart !== undefined || r.dirEnd !== undefined).length }
  }
  const out = []
  for (const a of [0.5, 2, 10]) {
    const ta = Math.tan((a * Math.PI) / 180)
    const poly = [200, -50, 400, -50 + 200 * ta, 400, -50 + 200 * ta + 350, 200, -50 + 350]
    const A = manqueDe(V, poly)
    const B = manqueDe(VT, poly)
    out.push({ a, mA: A.manque, mB: B.manque, plans: A.plans })
  }
  return out
})()
const gLonge = longeLargeur.every((x) => x.plans === 0)
  ? 'PRÉMISSE FAUSSE — aucun morceau ne porte de plan : le lasso ne coupe rien, le cas asserterait sur du vide'
  : null
j.cas(
  '18 · un bord qui LONGE la largeur ne devient pas un plan de coupe',
  `encre détruite ≤ celle du témoin TANGENTE + ${MARGE_LONGE} px² (900,1 contre 9,2 px² sans le seuil, à a = 0,5°)`,
  gLonge ?? longeLargeur.map((x) => `a ${x.a}° : arête ${x.mA.toFixed(1)} vs tangente ${x.mB.toFixed(1)} px²`).join(' · '),
  gLonge === null && longeLargeur.every((x) => x.mA <= x.mB + MARGE_LONGE),
)

/**
 * ── 19. LA POINTE EFFILÉE, ET LES TROIS POLARITÉS DU RAYON NUL (D111) ──
 *
 * `bakeRadius` ne pose AUCUN plancher : tout trait à fuseau (`taperEnd`) finit
 * par un point de rayon EXACTEMENT nul. Sa section transverse n'est plus un
 * segment mais un POINT — il est dedans ou dehors, sans largeur. C'est le cas
 * NOMINAL d'un pinceau effilé, pas une limite : le constat D111 l'a trouvé six
 * fois sur six traits, un résidu de 2 points laissé à chaque pointe POURTANT
 * enfermée par le lasso, qui ne suit pas la sélection quand elle glisse.
 *
 * Les trois polarités sont assertées ensemble parce qu'une règle sur le rayon
 * nul qui n'en traiterait qu'une déplacerait le défaut au lieu de le fermer :
 * la pointe DEDANS ne doit engendrer aucun ruban DEHORS (19), la pointe DEHORS
 * ne doit engendrer aucun ruban DEDANS (20), et une frontière qui tombe DANS le
 * fuseau doit rendre les deux morceaux (21). Le témoin de 19 est le même tracé
 * SANS fuseau : il isole le rayon nul de tout le reste de la géométrie.
 */
/** Tracé horizontal de 11 points (x = 0 → 100, pas de 10), rayon 10, dont les
 * trois derniers s'effilent 5 · 2 · 0 quand `effile`. Rayons en px de dessin,
 * comme partout dans ce banc — `bakeRadius` les stocke à l'échelle 1. */
function traceFuseau(effile) {
  const b = new Float32Array(11 * 3)
  for (let i = 0; i <= 10; i++) {
    b[i * 3] = i * 10
    b[i * 3 + 1] = 0
    b[i * 3 + 2] = effile && i >= 8 ? [5, 2, 0][i - 8] : 10
  }
  return b
}
/** Les rubans, résumés à ce qui se juge : leur côté, leur étendue en x et leur
 * largeur MAXIMALE (2 × le rayon le plus large de leurs points). */
function rubansFuseau(bake, poly) {
  return V.rubansDepuisSections(bake, V.sectionsTransverses(bake, poly), true, true, undefined, undefined, poly).map((r) => ({
    inside: r.inside,
    n: r.points.length / 3,
    x: [+r.points[0].toFixed(1), +r.points[r.points.length - 3].toFixed(1)],
    largeur: +(2 * Math.max(...[...r.points].filter((_, k) => k % 3 === 2))).toFixed(2),
  }))
}
/** Un ruban est PARASITE quand il est du côté `cote` alors qu'il naît au-delà de
 * la frontière `xf` — c'est-à-dire dans la partie que le lasso a tranchée. */
const parasitesFuseau = (rs, cote, xf) => rs.filter((r) => r.inside === cote && Math.min(r.x[0], r.x[1]) >= xf)

// 19 · pointe DEDANS : rectangle x ∈ [40, 200], la pointe (x = 100) est enfermée.
const POLY_DEDANS = [40, -50, 200, -50, 200, 50, 40, 50]
const fuseauDedans = rubansFuseau(traceFuseau(true), POLY_DEDANS)
const fuseauTemoin = rubansFuseau(traceFuseau(false), POLY_DEDANS)
j.cas(
  '19 · une POINTE EFFILÉE (r = 0) ENFERMÉE par le lasso n’engendre aucun ruban DEHORS',
  '2 rubans (dehors 0→40, dedans 40→100), comme le témoin sans fuseau',
  `effilé ${JSON.stringify(fuseauDedans)} · témoin ${JSON.stringify(fuseauTemoin)}`,
  fuseauDedans.length === 2 && parasitesFuseau(fuseauDedans, false, 40).length === 0 && fuseauTemoin.length === 2,
)

// 20 · pointe DEHORS : rectangle x ≤ 60, la pointe est hors du lasso.
const POLY_DEHORS = [-200, -50, 60, -50, 60, 50, -200, 50]
const fuseauDehors = rubansFuseau(traceFuseau(true), POLY_DEHORS)
j.cas(
  '20 · la polarité inverse — une pointe effilée HORS du lasso n’engendre aucun ruban DEDANS',
  '2 rubans (dedans 0→60, dehors 60→100)',
  JSON.stringify(fuseauDehors),
  fuseauDehors.length === 2 && parasitesFuseau(fuseauDehors, true, 60).length === 0,
)

// ⚠️ LECTURE (garde 2026-09-02) : cette géométrie n'atteint JAMAIS T2 en
// production — `mordLaLargeur` (main.ts) exige qu'une section morde la largeur
// (`pris · rÉcran > 1`), et une section réduite à la pointe donne pris = 0. Le
// cas attaque T2 directement (assertion unitaire légitime) ; un morceau de deux
// points ne sort au relâché que si un AUTRE point du trait mord la largeur.
// 21 · frontière DANS le fuseau : rectangle x ∈ [95, 200], le bord tombe entre
// le point de rayon 2 (x = 90) et la pointe (x = 100, r = 0).
const POLY_CHEVAL = [95, -50, 200, -50, 200, 50, 95, 50]
const fuseauCheval = rubansFuseau(traceFuseau(true), POLY_CHEVAL)
j.cas(
  '21 · un fuseau À CHEVAL sur le bord rend ses DEUX morceaux',
  'un ruban dehors ET un ruban dedans (la pointe est prise, elle ne reste pas au reste)',
  JSON.stringify(fuseauCheval),
  fuseauCheval.some((r) => r.inside) && fuseauCheval.some((r) => !r.inside),
)

/* ═══════════════════════ LES CONTRE-PREUVES ═══════════════════════ */

/**
 * ── CP1. LE LOQUET `h >= r` PROPOSÉ EN REVUE ──
 * Il a été refusé sur mesure, pas sur avis. On le rejoue ici pour que le refus
 * reste VÉRIFIABLE : sur le ruban transverse, `h` vaut 0,70 au sub-point 0
 * (le recul `eps` du plan) contre `r = 0,51` (le ruban naît en POINTE) — le
 * loquet fermerait donc AVANT d'avoir rien tranché. L'assertion sabotée est
 * « le loquet resterait ouvert au sub-point 0 », et elle DOIT tomber.
 */
const cl = rubanPris === undefined ? null : T.centerlineFor(Float32Array.from(rebase(rubanPris.points)), { ...BROSSE, capStart: rubanPris.capStart, capEnd: rubanPris.capEnd, cutStartDir: rubanPris.dirStart })
const h0 = cl === null || cl.x.length === 0 ? null : 0.7 // le plan est reculé de `eps` = 0,7/apparent, apparent = 1
const r0 = cl === null || cl.r.length === 0 ? null : cl.r[0]
j.cas(
  'CP1 · le loquet « h >= r » proposé en revue laisserait la fenêtre ouverte au sub-point 0',
  'doit tomber : h(0) < r(0) sur un ruban transverse',
  h0 === null ? 'PRÉMISSE FAUSSE — pas de ligne centrale' : `h(0) = ${h0} · r(0) = ${r0.toFixed(2)}`,
  h0 !== null && h0 < r0,
  { contrePreuve: true },
)

/**
 * ── CP2. « LA FENÊTRE D'AVANT (`arc < r`) SUFFISAIT » ──
 * Sabotage du produit, pas de l'instrument : on rejoue le cas 1 avec la laisse
 * de 1 (c'est-à-dire `arc < r`, la règle des plans DEVINÉS) en passant le plan
 * comme une DEVINETTE — le tessellateur retombe alors sur `arc < r`, qui ne
 * s'ouvre jamais. L'assertion « le plan tranche quand même » doit tomber.
 */
const effetDeviné = rubanPris === undefined ? null
  : effetDuPlan(rebase(rubanPris.points), { ...BROSSE, capStart: rubanPris.capStart, capEnd: rubanPris.capEnd },
      { cutStartDir: undefined, cutEndDir: undefined }, [-120, 120, -60, 60])
j.cas(
  'CP2 · sans plan FOURNI, la fenêtre `arc < r` tranche quand même le croissant',
  'doit tomber : ≥ 100 px² retirés sans plan fourni',
  effetDeviné === null ? 'PRÉMISSE FAUSSE' : `RETIRÉ ${effetDeviné.retire} px²`,
  effetDeviné !== null && effetDeviné.retire >= 100,
  { contrePreuve: true },
)

/**
 * ── CP3. LA SONDE DES CAS 19-21 SAIT-ELLE ENCORE VOIR UN RUBAN DU MAUVAIS CÔTÉ ? ──
 * `parasitesFuseau` est un filtre : s'il ne trouvait jamais rien, les trois cas
 * ci-dessus passeraient au vert sur n'importe quel produit. On le braque donc
 * sur une géométrie où le ruban qu'il cherche EXISTE ET EST LÉGITIME — la pointe
 * HORS du lasso, dont le ruban DEHORS (né en x = 59,7, le débord d'un pas de la
 * frontière) EST le reste du trait. Le cas asserte « aucun ruban dehors au-delà
 * de x = 55 », et il DOIT tomber.
 */
const cp3 = parasitesFuseau(fuseauDehors, false, 55)
j.cas(
  'CP3 · la sonde des pointes effilées voit bien un ruban au-delà de la frontière',
  'doit tomber : 0 ruban DEHORS au-delà de x = 55 sur la pointe HORS lasso',
  `${cp3.length} ruban(s) : ${JSON.stringify(cp3)}`,
  cp3.length === 0,
  { contrePreuve: true },
)

const b = j.bilan()
console.log(b.texte)
await rm(dir, { recursive: true, force: true })
process.exit(b.vert ? 0 : 1)
