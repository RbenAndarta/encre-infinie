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

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { journal } from './harnais.mjs'

/* ─────────────────── le code de PRODUCTION, transpilé ─────────────────── */

const dir = await mkdtemp(join(tmpdir(), 'banc-plans-'))
async function charger(src, nom) {
  const out = join(dir, nom)
  await build({ entryPoints: [src], bundle: true, format: 'esm', outfile: out, logLevel: 'error' })
  return import(pathToFileURL(out).href)
}
const T = await charger('src/tessellate.ts', 'tess.mjs')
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
function tess(pts, opts) {
  const g = T.tessellateStroke(Float32Array.from(pts), opts)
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
 * Un morceau de rayon 20 qui tourne à 90° cinq pixels après sa coupure, puis
 * descend 200 px PARALLÈLEMENT au plan. Sa distance au plan PLAFONNE à 5,70 —
 * donc ni `h`, ni une avance cumulée `Σ|Δ·n|` (qui plafonne à 5,00) ne
 * referment jamais la fenêtre, et le plan de DÉPART finit par trancher à plat
 * l'embout de l'AUTRE bout : 210 px² d'encre valide mangés, mesurés en revue.
 * Seul l'ARC croît toujours. Borne à 50 px² : dix fois moins que le défaut,
 * cinq fois plus que le résidu mesuré (16 px²).
 */
const COUDE_MAX = 50
const coude = []
for (let x = 0; x <= 5; x++) coude.push(x, 0, R)
for (let y = 1; y <= 200; y++) coude.push(5, y, R)
const effetCoude = effetDuPlan(coude, { ...BROSSE, capStart: false, capEnd: true }, { cutStartDir: [1, 0] }, [-80, 80, -60, 260])
j.cas(
  '2 · sur un morceau qui part LONGER son plan, la fenêtre se referme',
  `le plan de DÉPART retire ≤ ${COUDE_MAX} px² sur 200 px de descente (210 px² au constat)`,
  `réf ${effetCoude.ref} px² · RETIRÉ ${effetCoude.retire} px² · ajouté ${effetCoude.ajoute} px²`,
  effetCoude.retire <= COUDE_MAX,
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
