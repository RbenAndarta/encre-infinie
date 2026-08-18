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

const REGLE_A = [
  'const fenS = cutSFourni ? Math.max(r, Math.min(r * PLAN_LAISSE, arcTotal - rFin)) : r',
  'const fenE = cutEFourni ? Math.max(r, Math.min(r * PLAN_LAISSE, arcTotal - rDeb)) : r',
]
const TB = await (async () => {
  const brut = await readFile(join(RACINE, 'src/tessellate.ts'), 'utf8')
  for (const l of REGLE_A) if (!brut.includes(l)) throw new Error(`règle A introuvable dans le source : « ${l} »`)
  const out = join(dir, 'tessB.mjs')
  await build({
    stdin: {
      contents: brut
        .replace(REGLE_A[0], 'const fenS = cutSFourni ? r * PLAN_LAISSE : r')
        .replace(REGLE_A[1], 'const fenE = cutEFourni ? r * PLAN_LAISSE : r'),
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
function bandeSur(bake, s0, largeur = 60) {
  const i = Math.min(bake.length / 3 - 2, Math.max(1, Math.round(s0 / PAS)))
  const cx = bake[i * 3], cy = bake[i * 3 + 1]
  const L = Math.hypot(bake[(i + 1) * 3] - bake[(i - 1) * 3], bake[(i + 1) * 3 + 1] - bake[(i - 1) * 3 + 1])
  const ux = (bake[(i + 1) * 3] - bake[(i - 1) * 3]) / L
  const uy = (bake[(i + 1) * 3 + 1] - bake[(i - 1) * 3 + 1]) / L
  const d = 100 / PENTE
  const P = (a, b) => [cx + ux * a - uy * b, cy + uy * a + ux * b]
  return [...P(-d, -100), ...P(d, 100), ...P(d + largeur, 100), ...P(-d + largeur, -100)]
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

/* ═════ 9. LE PEIGNE — l'encre restée DERRIÈRE le plan ═════ */

/**
 * ── 9. AUCUNE ENCRE DU MORCEAU NE RESTE DERRIÈRE SON PROPRE PLAN ──
 *
 * C'est la grandeur du symptôme que Reda voit : une DENTELURE le long de la
 * coupe oblique. Les cas 1 à 8 mesurent ce que le plan RETIRE ; celui-ci mesure
 * ce qu'il LAISSE — l'encre du morceau qui se trouve encore du mauvais côté de
 * son plan. C'est la seule formulation qui ne dépende ni d'une référence, ni
 * d'un voisin : on compte des pixels contre une DROITE.
 *
 * LE MÉCANISME, et pourquoi il n'était pas couvert : les quatre sommets d'un
 * quad s'écrivaient sans une seule lecture des drapeaux de rabattement, tous
 * situés dans le fan de DISQUE. Un coin passe derrière le plan de `r·sin θ − h`,
 * donc au pire `r·sin θ` — indépendant du pas de sub-point, qui ne fixe que la
 * PÉRIODE de la dentelure. Relevé avant le correctif, ruban droit de rayon 20 :
 *
 *   θ    | encre derrière | dont QUAD seul | profondeur | r·sin θ
 *   45°  |  208 px²       |  183  (88 %)   |  14,0 px   | 14,14
 *   64°  |  420 px²       |  379  (90 %)   |  17,8 px   | 17,98
 *   81°  | 1273 px²       | 1176  (92 %)   |  19,6 px   | 19,75
 *
 * `DERRIERE_MAX = 60` : bien au-dessus de la bande de chevauchement voulue
 * (`eps`, ~10 px² mesurés) et bien au-dessous du défaut (420 px² au régime du
 * banc). Elle ne sépare pas deux régimes voisins.
 */
const DERRIERE_MAX = 60
/** Aire du morceau située derrière le plan `(p, n)` — `dot(P − p, n) < 0`. */
function encreDerriere(pts, opts, dir, box) {
  const g = aire(tess(pts, { ...opts, cutStartDir: dir }), ...box)
  const [X0, X1, Y0, Y1] = box
  const W = Math.round((X1 - X0) * S)
  // Le plan passe par le PREMIER point du morceau, reculé de `eps` : les points
  // sont rebasés sur ce premier point, il est donc à l'origine.
  const px = -dir[0] * EPS_PLAN
  const py = -dir[1] * EPS_PLAN
  let derriere = 0
  let tot = 0
  for (let gy = 0; gy < g.g.length / W; gy++)
    for (let gx = 0; gx < W; gx++) {
      if (!g.g[gy * W + gx]) continue
      tot++
      const qx = X0 + (gx + 0.5) / S
      const qy = Y0 + (gy + 0.5) / S
      if ((qx - px) * dir[0] + (qy - py) * dir[1] < 0) derriere++
    }
  const u = S * S
  return { tot: tot / u, derriere: derriere / u }
}
const peigne = rubanPris === undefined ? null
  : encreDerriere(rebase(rubanPris.points), { ...BROSSE, capStart: rubanPris.capStart, capEnd: rubanPris.capEnd, cutEndDir: rubanPris.dirEnd }, rubanPris.dirStart, [-120, 120, -60, 60])
const gPeigne = peigne === null ? 'PRÉMISSE FAUSSE — aucun ruban pris'
  : rubanPris.dirStart === undefined ? 'PRÉMISSE FAUSSE — le ruban ne porte pas de plan de début'
    : null
j.cas(
  '9 · aucune encre du morceau ne reste derrière son propre plan de coupe',
  `≤ ${DERRIERE_MAX} px² derrière le plan (le peigne en laisse 420 au même régime)`,
  gPeigne ?? `${peigne.derriere} px² derrière, sur ${peigne.tot} px² de morceau`,
  gPeigne === null && peigne.derriere <= DERRIERE_MAX,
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

const b = j.bilan()
console.log(b.texte)
await rm(dir, { recursive: true, force: true })
process.exit(b.vert ? 0 : 1)
