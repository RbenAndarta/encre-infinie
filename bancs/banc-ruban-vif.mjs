/**
 * BANC DU RUBAN VIF — le trait EN COURS frame par frame, et ce que le relâché
 * en fait (constat A28 de l'atelier, leçon n°166).
 *
 * ═══ POURQUOI CE BANC EXISTE, ET POURQUOI IL A CHANGÉ DE CRITÈRE ═══
 *
 * Le trait en cours est re-tessellé ENTIER à chaque frame depuis `livePoints`
 * (`main.ts`, `tessellateStroke(livePoints, liveBrush, true)`). Deux jets du
 * correctif A28 ont été refusés pour ce qu'ils faisaient à CE ruban-là, que le
 * trait fini ne montre pas :
 *  - le 1er jet (`docs/atelier/a28-premier-jet.patch`) faisait PULSER la tête :
 *    pleine sur les premières frames, puis ~50 % de moins au 4ᵉ point ;
 *  - le 2e jet (`docs/atelier/a28-deuxieme-jet.patch`) posait le corps plein
 *    près du point de pose, que le fuseau de départ rongeait ensuite à mesure
 *    que le trait s'allongeait : de l'ENCRE FANTÔME, affichée à une frame et
 *    absente du trait fini (garde, 30/09 : > ¼ de disque de corps dans
 *    3 604 rejeux sur 3 960).
 * La version de ce banc qui a laissé passer le 2e jet jugeait des grandeurs
 * GLOBALES — rayon max, demi-largeur max, aire —, dont aucune ne baisse quand
 * le corps GLISSE vers l'avant. Le critère est désormais LOCAL : l'encre qu'une
 * frame a montrée et que le trait fini ne contient pas.
 *
 * ═══ LE CADRE DU 3e JET, QUE CE BANC ÉPINGLE ═══
 *
 *  (V) le ruban vif est celui de HEAD, AU BIT, à toutes les frames — à une
 *      exception près, voulue et nommée : une frame qui ne voit que DEUX points
 *      bruts. La pression y est rendue (perfect-freehand la remplaçait par 0,5
 *      en densifiant) ; on prouve alors que l'arbre y rend EXACTEMENT ce que
 *      rendrait HEAD nourri des cinq points densifiés avec leur pression — la
 *      pression est la seule différence ;
 *  (S) le trait fini CONTIENT sa dernière frame, à ε près : au relâché, l'encre
 *      est ajoutée (l'échantillon du plateau), et n'est retirée qu'en liseré ;
 *  (F) ENCRE FANTÔME = (union des frames du ruban vif) − (trait fini), en
 *      disques de corps : arbre ≤ base + ε sur chaque rejeu, et aucun rejeu
 *      au-dessus de ¼ de disque là où la base n'y était pas ;
 *  (T) le trait fini d'un geste court est VISIBLE (demi-largeur ≥ ¼ × corps) ;
 *  (C) le trait fini DENSE et long ≡ base au bit, options du ruban vif et d'un
 *      trait rangé ;
 *  (K) le BAKÉ ≡ l'ÉCRAN : `tessellateStroke(bakeRadius(…), bakedBrush(…))`
 *      redonne le trait fini — c'est ce que lisent la gomme (`sommetDansEncre`),
 *      les morceaux de découpe, la simplification et l'export. Contre-preuve :
 *      l'« option (a) » du 3e jet (`docs/atelier/a28-troisieme-jet-option-a.patch`,
 *      l'échantillon posé APRÈS le lissage à l'écran) doit y tomber — un tap gommé
 *      ou découpé y bougeait jusqu'à 0,45 disque.
 *
 * ═══ L'ÉCHANTILLONNAGE V2 (A38a) ═══
 *
 * Les traits NEUFS de la main portent `echantillonnage: 2` : leurs points sont
 * lissés à la SAISIE (`ingerer`, `lisserPas`, sur l'horodatage de chaque
 * échantillon) et le tessellateur les prend tels quels, sans le saut des
 * `taille` premiers px. Le même geste y est rejoué lissé comme au canvas, et
 * (S), (F), (T), (K) s'y rejouent — (F) contre le ruban vif ACTUEL (arbre,
 * version 1) : un trait neuf ne montre pas plus d'encre fantôme que ceux
 * d'aujourd'hui, à 240 Hz où les deux lissent autant (le calage de τ) ; à
 * 120 Hz, où la v2 lisse deux fois moins, l'écart est un rouge connu nommé et
 * attribué (cf. le cas). (V) et (C) ne s'y appliquent pas (HEAD n'a pas de
 * version 2).
 * Contre-preuve : le ruban vif v2 dont le fuseau de départ se réduit avec le
 * trait (la règle du trait fini, que l'arbre lui retire) doit tomber sur (F) —
 * c'est l'encre fantôme de la leçon n°166.
 * À 240 Hz, (F) porte un second rouge connu nommé : la règle de FERMETURE fait
 * pulser la tête du ruban vif (attribution rejouée, règle neutralisée).
 *  (B) l'encre AJOUTÉE au relâché ≤ version 1 + ε, sur des boucles presque
 *      fermées ou fermées et sur les gestes courts du banc — ce que ni (S) ni
 *      (F) ne voyaient. Un test de RÉGRESSION, pas une borne de ressenti (la
 *      version 1 ajoute elle-même au relâché d'un trait court : le plateau
 *      A28). Rouge connu nommé : le fuseau de départ FIXE du ruban vif v2
 *      (`A38-fuseau-depart`, attribué par rejeu au fuseau réduit). Contre-preuve :
 *      le remède (a′) (ruban vif borné par `r₀` SANS la fermeture), refusé par
 *      la garde, doit y tomber.
 *
 * ═══ LA TOLÉRANCE ε = 0,05 DISQUE DE CORPS, ET POURQUOI ELLE EXISTE ═══
 *
 * Arbitrage de l'orchestrateur (30/09), pris sur mesures. L'échantillon est un
 * sommet du PROFIL BRUT — c'est ce qui rend (K) exact —, donc il change les arcs
 * de la spline voisins : sur un geste court, courbe et rapide, la ligne centrale
 * finale s'écarte de celle de la dernière frame (~0,7 px dans un crochet de
 * rayon 12 à 2 500 px/s), et un liseré peut disparaître au relâché à
 * l'intérieur du virage. Mesuré sur la matrice de ce banc : 3 gestes sur 1 980
 * au-delà de 0,02 disque, 0,035 au pire ; encre fantôme au pire base + 0,024.
 * 0,05 disque borne ce prix avec la marge du bruit de rastérisation (grille au
 * sixième du rayon, plafonnée à 0,5 px) ; les deux jets refusés restent, eux,
 * à des DISQUES entiers au-dessus (pire 2,2 et 2,5).
 * Contre-preuves : les deux jets refusés doivent tomber sur (F) — à ε = 0,05
 * disque comme au-delà ; l'option (a) doit tomber sur (K) ; la base doit tomber
 * sur (T) ; les comparateurs doivent voir un sommet déplacé et une encre
 * manquante.
 *
 * ═══ CE QUI EST REJOUÉ ═══
 *
 * Les formes de la garde — droite, crochet (R 12), c (R 25), S (R 20), V
 * (100°) — sur 30, 60 et 120 px, à 300, 800 et 2 500 px/s (60 ms
 * d'accélération : leçon n°59), stylet 120 Hz coalescé par frame sous les deux
 * phases (la 1re frame voit 1 puis 3, 5… points, ou 2 puis 4, 6…) et souris
 * (pression simulée). Les onze brosses à fuseaux, lues dans `src/tools.ts`, à
 * leur taille par défaut et à 30 (bornée au maximum de la brosse), avec les
 * options EXACTES du ruban vif (`makeBrush`). (V) est aussi rejoué à 60 et
 * 240 Hz.
 *
 *     BANC_BASE=<commit> npm run banc:ruban-vif     (défaut 8fe0580)
 *     BANC_SEUL=A npm run banc:ruban-vif            (la seule section (A), l'Aérographe)
 *
 * Aucun serveur, aucun navigateur : la question est géométrique, déterministe
 * au bit. Le CÂBLAGE (qui tessellise en mode vif) est relu dans `main.ts` et
 * `brushstudio.ts` en prémisse — rouge s'il a bougé.
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { jouer } from './harnais.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = process.env.BANC_BASE ?? '8fe0580'
/** La règle du fuseau de départ du ruban vif v2, telle que `buildProfile` l'écrit. */
const REGLE_FUSEAU_V2 = 'const tStart = v2 && !plateau ? (opts.taperStart ?? 0) : Math.min(opts.taperStart ?? 0, total * 0.4)'
/** Le rayon de départ de la rampe bornée v2 (A38), tel que `buildProfile` l'écrit. */
const RAMPE_R0 = '      if (i === 0) r0Depart = r\n'
/** Le remède (a′), REFUSÉ par la garde (30/09) : la borne du ruban vif prenait
 * `r₀` SANS la fermeture. Rejoué en contre-preuve de (B). */
const RAMPE_R0_A_PRIME = '      if (i === 0) r0Depart = plateau ? r : rampes(rayonCorps(pressure, opts), parcouru, total, tStart, tEnd, opts.taperTip ?? 0)\n'
/** La règle de fermeture, là où elle relève `pointe` — neutralisée pour
 * l'ATTRIBUTION du rouge connu de (F) v2 à 240 Hz. */
const FERMETURE_POINTE = '      if (f < 1) {\n        pointe = pointe + (1 - pointe) * (1 - f)\n      }\n'
const JETS = [
  ['jet1', 'docs/atelier/a28-premier-jet.patch'],
  ['jet2', 'docs/atelier/a28-deuxieme-jet.patch'],
  ['optA', 'docs/atelier/a28-troisieme-jet-option-a.patch'],
]

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

const PRESSION = 0.7
const FORMES = ['droite', 'crochet', 'c', 's', 'v']
const LONGUEURS = [30, 60, 120]
const VITESSES = [300, 800, 2500]
const GRANDE_TAILLE = 30
/** ¼ de disque de corps : le seuil de la garde pour « une encre fantôme ». */
const SEUIL_FANTOME = 0.25
/** Tolérance de (S) et de (F), en disques de corps — ARBITRÉE, cf. l'en-tête
 * (« LA TOLÉRANCE ε = 0,05 DISQUE DE CORPS »). */
const EPS_DISQUE = 0.05
const SEUIL_VISIBLE = 0.25

/* ───────────────────── les brosses, lues dans tools.ts ───────────────────── */

function brosses() {
  const src = readFileSync(join(RACINE, 'src/tools.ts'), 'utf8')
  const debut = src.indexOf('const BRUSHES: Record<BrushKind, BrushDef> = {')
  if (debut < 0) throw new Error('tools.ts : table BRUSHES introuvable')
  const fin = src.indexOf('\n}\n', debut)
  const out = []
  for (const l of src.slice(debut, fin).split('\n')) {
    const m = /^\s+(\w+): (\{.*\}),?\s*$/.exec(l)
    if (m) out.push({ kind: m[1], ...Function(`return ${m[2]}`)() })
  }
  return out
}

/** `brushParams().geo` puis `makeBrush` (main.ts), aux réglages d'usine. */
function optionsVives(d, taille, stylet) {
  return {
    size: taille,
    thinning: d.defPressure ? d.thinning : 0,
    streamline: d.defStreamline,
    simulatePressure: d.defPressure ? !stylet : false,
    taperStart: d.taperStart * taille,
    taperEnd: d.taperEnd * taille,
    taperTip: d.defTaperTip,
    tip: d.defTip,
    grain: d.defOpacity >= 1 ? d.defGrain : 0,
  }
}
/** `tessOptionsFor` d'un trait rangé, à son zoom de dessin, sans verrou. */
const optionsRangees = (o) => ({ ...o, minRadius: 0.35, detail: 1, radiusScale: 1, netCut: true })
const corps = (o, p) => Math.max(o.size * (0.5 - o.thinning * (0.5 - p)), 0.35)

/* ─────────────────────────────── les gestes ─────────────────────────────── */

/** Position à l'abscisse curviligne `s` — les formes de la garde. */
function pos(forme, s, L) {
  if (forme === 'droite') return [200 + s, 400]
  if (forme === 'crochet' || forme === 'c') {
    const R = forme === 'crochet' ? 12 : 25
    const th = s / R
    return [200 + R * Math.sin(th), 400 - R * (1 - Math.cos(th))]
  }
  if (forme === 's') {
    const R = 20
    const h = L / 2
    if (s <= h) {
      const th = s / R
      return [200 + R * Math.sin(th), 400 - R * (1 - Math.cos(th))]
    }
    const th0 = h / R
    const cx = 200 + R * Math.sin(th0)
    const cy = 400 - R * (1 - Math.cos(th0))
    const tx = Math.cos(th0)
    const ty = -Math.sin(th0)
    const th = (s - h) / R
    // Le second arc tourne à l'OPPOSÉ du premier (c'est ce qui fait un S).
    return [cx + R * Math.sin(th) * tx - R * (1 - Math.cos(th)) * ty, cy + R * Math.sin(th) * ty + R * (1 - Math.cos(th)) * tx]
  }
  // V : un aller, puis une branche relevée (l'expression de la garde, a = 100°).
  const h = L / 2
  if (s <= h) return [200 + s, 400]
  const a = (100 * Math.PI) / 180
  return [200 + h - (s - h) * Math.cos(a), 400 - (s - h) * Math.sin(a)]
}

/** Échantillons à `hz` : départ lent (accélération linéaire), puis croisière. */
function geste(forme, v, L, stylet, hz = 120) {
  const a = v / 0.06
  const arc = (t) => (t < 0.06 ? 0.5 * a * t * t : 0.5 * v * 0.06 + v * (t - 0.06))
  const pts = []
  for (let i = 0; ; i++) {
    const s = Math.min(L, arc(i / hz))
    const [x, y] = pos(forme, s, L)
    pts.push([x, y, stylet ? PRESSION : 0.5])
    if (s >= L) break
  }
  return pts
}
/** (B) Une BOUCLE presque fermée : cercle de rayon `R`, `tours` tours, même
 * départ lent que `geste` — la règle de fermeture y joue (bouts proches, même
 * tangente). */
function boucle(R, tours, v, stylet, hz) {
  const L = tours * 2 * Math.PI * R
  const a = v / 0.06
  const arc = (t) => (t < 0.06 ? 0.5 * a * t * t : 0.5 * v * 0.06 + v * (t - 0.06))
  const pts = []
  for (let i = 0; ; i++) {
    const s = Math.min(L, arc(i / hz))
    const th = s / R
    pts.push([200 + R * Math.sin(th), 400 - R * (1 - Math.cos(th)), stylet ? PRESSION : 0.5])
    if (s >= L) break
  }
  return pts
}
/** (A38a) Le lissage de la SAISIE (`ingerer`, `lisserPas`) sur un geste
 * échantillonné à `hz` : positions lissées, canal inchangé. */
function lisse(M, pts, hz, streamline) {
  const tau = M.tauLissage(streamline)
  const e = M.nouvelEtatLissage()
  return pts.map((p, i) => {
    M.lisserPas(e, p[0], p[1], (1000 * i) / hz, tau)
    return [e.x, e.y, p[2]]
  })
}
/** Points vus par la frame `f`, `k` points par frame. */
const vus = (f, phase, N, k) => Math.min(N, 1 + phase + k * f)

/** Les options de VERSION 2 d'un trait neuf de la main, telles que `makeBrush`
 * les pose : l'échantillonnage, et le plancher des fuseaux (P1), lu dans
 * `main.ts` au début du banc. */
const V2 = { echantillonnage: 2, plancherFuseau: 0 }

/** Les cinq points que `deuxPointsPresses` (tessellate.ts) donne à deux points
 * bruts — l'expression de `lrp`, pression interpolée. Sert à prouver que la
 * seule différence d'une frame à deux points est la pression rendue. */
function densifie(a, b) {
  const out = [[a[0], a[1], a[2]]]
  for (let i = 1; i < 5; i++) {
    const t = i / 4
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])
  }
  return out
}

/* ───────────────────── les tessellateurs, dans Node ───────────────────── */

async function bâtir() {
  const tmp = mkdtempSync(join(tmpdir(), 'banc-ruban-'))
  const src = execFileSync('git', ['show', `${BASE}:src/tessellate.ts`], { cwd: RACINE, encoding: 'utf8', maxBuffer: 1 << 24 })
  writeFileSync(join(tmp, 'base.ts'), src)
  const entrees = [['base', join(tmp, 'base.ts')], ['arbre', join(RACINE, 'src/tessellate.ts')]]
  // Les JETS REFUSÉS, chacun sur une COPIE de la base (jamais l'arbre partagé).
  for (const [nom, patch] of JETS) {
    mkdirSync(join(tmp, nom, 'src'), { recursive: true })
    writeFileSync(join(tmp, nom, 'src/tessellate.ts'), src)
    execFileSync('patch', ['-p1', '-s', '-i', join(RACINE, patch)], { cwd: join(tmp, nom) })
    entrees.push([nom, join(tmp, nom, 'src/tessellate.ts')])
  }
  // CONTRE-PREUVE DU FUSEAU DE DÉPART FIXE (A38a) : l'arbre, où le ruban vif v2
  // réduit son fuseau de départ comme le trait fini (la règle d'avant).
  const arbre = readFileSync(join(RACINE, 'src/tessellate.ts'), 'utf8')
  if (!arbre.includes(REGLE_FUSEAU_V2)) throw new Error('tessellate.ts : règle du fuseau de départ v2 introuvable — contre-preuve à revoir')
  writeFileSync(join(tmp, 'v2fuseau.ts'), arbre.replace(REGLE_FUSEAU_V2, 'const tStart = Math.min(opts.taperStart ?? 0, total * 0.4)'))
  entrees.push(['v2fuseau', join(tmp, 'v2fuseau.ts')])
  // CONTRE-PREUVE DE (B) : l'arbre sous le remède (a′), refusé par la garde.
  if (!arbre.includes(RAMPE_R0)) throw new Error('tessellate.ts : rayon de départ de la rampe bornée introuvable — contre-preuve (B) à revoir')
  writeFileSync(join(tmp, 'aPrime.ts'), arbre.replace(RAMPE_R0, RAMPE_R0_A_PRIME))
  entrees.push(['aPrime', join(tmp, 'aPrime.ts')])
  // ATTRIBUTION du rouge connu de (F) v2 à 240 Hz : l'arbre SANS la règle de fermeture.
  if (!arbre.includes(FERMETURE_POINTE)) throw new Error('tessellate.ts : règle de fermeture introuvable — attribution de (F) v2 240 Hz à revoir')
  writeFileSync(join(tmp, 'sansFermeture.ts'), arbre.replace(FERMETURE_POINTE, ''))
  entrees.push(['sansFermeture', join(tmp, 'sansFermeture.ts')])
  const esbuild = await import('esbuild')
  const T = {}
  for (const [nom, entree] of entrees) {
    await esbuild.build({
      entryPoints: [entree], bundle: true, format: 'esm', platform: 'node',
      outfile: join(tmp, `${nom}.mjs`), logLevel: 'warning', absWorkingDir: RACINE,
      nodePaths: [join(RACINE, 'node_modules')],
    })
    T[nom] = await import(join(tmp, `${nom}.mjs`))
  }
  return T
}

/* ───────────────────────────── rastérisation ───────────────────────────── */

/** Cellules dont le CENTRE est dans un triangle de la géométrie. */
function raster(g, grid) {
  const { x0, y0, W, H, h } = grid
  const m = new Uint8Array(W * H)
  const P = g.positions
  const I = g.indices
  for (let t = 0; t < g.indexCount; t += 3) {
    const ax = P[2 * I[t]], ay = P[2 * I[t] + 1]
    const bx = P[2 * I[t + 1]], by = P[2 * I[t + 1] + 1]
    const cx = P[2 * I[t + 2]], cy = P[2 * I[t + 2] + 1]
    const a2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (a2 === 0) continue
    const sg = a2 > 0 ? 1 : -1
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / h - 0.5))
    const i1 = Math.min(W - 1, Math.floor((Math.max(ax, bx, cx) - x0) / h - 0.5))
    const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - y0) / h - 0.5))
    const j1 = Math.min(H - 1, Math.floor((Math.max(ay, by, cy) - y0) / h - 0.5))
    for (let jj = j0; jj <= j1; jj++) {
      const py = y0 + (jj + 0.5) * h
      for (let ii = i0; ii <= i1; ii++) {
        const px = x0 + (ii + 0.5) * h
        if (sg * ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) >= 0 &&
          sg * ((cx - bx) * (py - by) - (cy - by) * (px - bx)) >= 0 &&
          sg * ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) >= 0) m[jj * W + ii] = 1
      }
    }
  }
  return m
}
/** Cellules de `a` absentes de `b`. */
function manque(a, b) {
  let n = 0
  for (let i = 0; i < a.length; i++) if (a[i] && !b[i]) n++
  return n
}
/** Demi-largeur : plus grand disque inscrit, par transformée de distance
 * euclidienne exacte (Felzenszwalb), en cellules. */
function demiLargeur(m, W, H) {
  const INF = 1e20
  const d = new Float64Array(W * H)
  for (let k = 0; k < m.length; k++) d[k] = m[k] ? INF : 0
  const L = Math.max(W, H)
  const f = new Float64Array(L), dd = new Float64Array(L), v = new Int32Array(L), z = new Float64Array(L + 1)
  const passe = (len) => {
    let k = 0
    v[0] = 0; z[0] = -INF; z[1] = INF
    for (let q = 1; q < len; q++) {
      let s2 = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
      while (s2 <= z[k]) { k--; s2 = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]) }
      k++; v[k] = q; z[k] = s2; z[k + 1] = INF
    }
    k = 0
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++
      dd[q] = (q - v[k]) * (q - v[k]) + f[v[k]]
    }
  }
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) f[y] = d[y * W + x]
    passe(H)
    for (let y = 0; y < H; y++) d[y * W + x] = dd[y]
  }
  let max2 = 0
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) f[x] = d[y * W + x]
    passe(W)
    for (let x = 0; x < W; x++) if (m[y * W + x] && dd[x] > max2) max2 = dd[x]
  }
  return Math.max(0, Math.sqrt(max2) - 0.5)
}

function geoBits(g) {
  return { pos: Array.from(g.positions.subarray(0, g.vertexCount * 2)), idx: Array.from(g.indices.subarray(0, g.indexCount)) }
}
function memesBits(a, b) {
  if (a.pos.length !== b.pos.length || a.idx.length !== b.idx.length) return false
  for (let k = 0; k < a.pos.length; k++) if (!Object.is(a.pos[k], b.pos[k])) return false
  for (let k = 0; k < a.idx.length; k++) if (a.idx[k] !== b.idx[k]) return false
  return true
}

/**
 * Un rejeu : le ruban vif frame par frame (le mode `vif` de l'arbre ; les
 * autres versions n'ont pas ce mode, leur ruban EST leur tracé), puis le trait
 * fini. Rend l'encre fantôme, le manque de la dernière frame dans le trait fini,
 * l'encre AJOUTÉE au relâché (le trait fini hors de la dernière frame) et le
 * raster du trait fini.
 */
function rejeu(M, pts, o, phase, k, grid, vif) {
  const N = pts.length
  const union = new Uint8Array(grid.W * grid.H)
  let derniere = null
  for (let f = 0; ; f++) {
    const nv = vus(f, phase, N, k)
    const m = raster(vif ? M.tessellateStroke(pts.slice(0, nv), o, true) : M.tessellateStroke(pts.slice(0, nv), o), grid)
    for (let i = 0; i < m.length; i++) union[i] |= m[i]
    derniere = m
    if (nv === N) break
  }
  const fini = raster(M.tessellateStroke(pts, o), grid)
  return { fantome: manque(union, fini), manqueDerniere: manque(derniere, fini), ajout: manque(fini, derniere), fini }
}

/** La grille de rastérisation d'un geste : sa boîte, une marge d'une taille, un
 * pas au sixième du rayon de corps (plafonné à 0,5 px). */
function grilleDe(pts, taille, Rc) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]) }
  const mg = taille + 4
  const h = Math.max(0.1, Math.min(0.5, Rc / 6))
  return { x0: x0 - mg, y0: y0 - mg, h, W: Math.ceil((x1 - x0 + 2 * mg) / h) + 1, H: Math.ceil((y1 - y0 + 2 * mg) / h) + 1 }
}

const disq = (x) => (x === Infinity ? '—' : x.toFixed(3))

/* ───────────── (A) l'Aérographe : le trait DOUX vif, frame par frame ───────────── */

/**
 * LE TRAIT DOUX VIF (moteur de brosses, D1). Il ne se tessellise pas : sa ligne
 * centrale (`ligneCentraleDans`, mode vif — les MÊMES `buildProfile` et
 * `smoothCenterline` que le ruban) devient des éléments décimés, des cellules et
 * un lot, reconstruits à chaque frame (`majVifDoux`, main.ts). On rejoue ici
 * exactement cette chaîne, préfixe par préfixe, et la couverture M(x) de chaque
 * frame est calculée par l'ORACLE (`couverture`, f64, tous les éléments) sur une
 * grille au sixième du rayon.
 *
 *  (A1) ENCRE DÈS LA PREMIÈRE IMAGE : la frame 0 (un ou deux points) a de l'encre.
 *  (A2) AUCUN PIXEL DÉJÀ ENCRÉ NE S'ÉCLAIRCIT HORS DE LA FENÊTRE DE QUEUE : entre
 *       deux frames, M ne baisse de plus d'un demi-niveau (0,5/255) nulle part
 *       hors de la QUEUE — les éléments que la frame a reconstruits (tout ce qui
 *       suit le plus long préfixe d'éléments identiques au bit entre les deux
 *       frames), capsules gonflées de 2 px —, et une fois que le tracé a dépassé
 *       1,5 fois la taille de la brosse (perfect-freehand saute les points de ce
 *       début — même régime que le ruban, cf. `buildProfile`). La LONGUEUR de
 *       cette queue est rendue : la décimation par blocs la borne (≈ un bloc de
 *       32 px et les arcs de spline des derniers points) ; sans blocs, un point
 *       ajouté au bout pouvait redécimer tout le trait.
 *  (A3) LATENCE ≤ STYLO : le coût CPU de la frame du trait doux (ligne centrale,
 *       décimation, cellules, empaquetage) comparé à la tessellation du Stylo
 *       sur le MÊME geste — et borné à 2 ms au p95 sur un geste de 1 000 points.
 *       Le coût GPU (le fragment) se mesure au navigateur, pas ici.
 * CONTRE-PREUVE : la même comparaison de frames, fenêtre de queue RETIRÉE, doit
 * voir l'éclaircissement légitime de la tête.
 *
 * REJOUÉ EN VERSION 2 (A38, garde du 30/09) : c'est le chemin de production —
 * `makeBrush` pose `echantillonnage: 2` sur tout trait de la main, l'Aérographe
 * compris, et `ingerer` le lisse à la saisie. Les gestes sont donc lissés
 * (`lisse`, au τ de son StreamLine) et portent `echantillonnage: 2`, le Stylo
 * de (A3) aussi. (Aucun point n'y est plus sauté au départ ; le seuil de 1,5
 * taille de (A2) garde la marge d'avant.)
 */
async function aerographe(j, T, toutes) {
  const esbuild = await import('esbuild')
  const tmp = mkdtempSync(join(tmpdir(), 'banc-ruban-doux-'))
  await esbuild.build({ entryPoints: [join(RACINE, 'src/couverture/modele.ts')], bundle: true, format: 'esm', platform: 'node', outfile: join(tmp, 'modele.mjs'), logLevel: 'warning' })
  const Mo = await import(join(tmp, 'modele.mjs'))
  const aero = toutes.find((d) => d.kind === 'aerographe')
  const stylo = toutes.find((d) => d.kind === 'pen')
  j.cas('(A) prémisse : l’Aérographe est lu dans tools.ts, à couverture et sans fuseau', 'couverture, fuseaux 0',
    aero === undefined ? 'ABSENT' : { couverture: aero.couverture, fuseaux: [aero.taperStart, aero.taperEnd] },
    aero !== undefined && aero.couverture !== undefined && aero.taperStart === 0 && aero.taperEnd === 0)
  if (aero === undefined) return
  const el = Mo.nouveauxElements(256)
  const cel = Mo.nouvellesCellules(256)
  const lot = Mo.empaqueter([])
  const vue = { n: 0, x: new Float32Array(0), y: new Float32Array(0), r: new Float32Array(0) }
  const ligne = { n: 0, x: null, y: null, r: null, o: null }
  /** La frame du vif, telle que `majVifDoux` → `ConstructeurCouverture.construire` la fait (pixel = 1).
   * `sansBlocs` : la décimation du D0′ (un seul bloc) — la contre-preuve de la queue bornée. */
  const construire = (pre, o, rendu, sansBlocs = false) => {
    T.arbre.ligneCentraleDans(pre, o, true, vue)
    ligne.n = vue.n
    ligne.x = vue.x
    ligne.y = vue.y
    ligne.r = vue.r
    Mo.decimer(ligne, sansBlocs ? { ...Mo.tolerancesPour(1), bloc: Infinity } : Mo.tolerancesPour(1, o.size), el)
    Mo.construireCellules(el, Mo.tailleCellule(el, 1), 2, null, cel)
    Mo.empaqueterDans([{ elements: el, cellules: cel, rendu, couleur: [1, 1, 1] }], lot)
  }
  let frames = 0, sansEncre = 0, pireEcl = 0, pireCfg = '', nEcl = 0, pireSansFenetre = 0, pireQueue = 0
  /** Distance d'un point au segment d'un élément (x0, y0, dx, dy) — la capsule se gonfle à part. */
  const distSeg = (d, b, x, y) => {
    const wx = x - d[b], wy = y - d[b + 1], dx = d[b + 2], dy = d[b + 3]
    const L2 = dx * dx + dy * dy
    const t = L2 > 0 ? Math.max(0, Math.min(1, (wx * dx + wy * dy) / L2)) : 0
    return Math.hypot(wx - t * dx, wy - t * dy)
  }
  const tA = [], tS = []
  for (const taille of [aero.def, 120]) {
    for (const stylet of [true, false]) {
      const o = { ...optionsVives(aero, taille, stylet), couverture: aero.couverture, ...V2 }
      const oS = { ...optionsVives(stylo, stylo.def, stylet), ...V2 }
      const rendu = { durete: aero.couverture.durete, plafond: 1, accumulation: 1 }
      const Rc = corps(o, stylet ? PRESSION : 0.5)
      for (const forme of ['droite', 'crochet', 's', 'v']) for (const L of [60, 180]) for (const v of [800, 2500]) {
        const pts = lisse(T.arbre, geste(forme, v, L, stylet), 120, o.streamline)
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
        for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]) }
        const mg = taille + 4
        const h = Math.max(0.5, Rc / 6)
        const GW = Math.ceil((x1 - x0 + 2 * mg) / h) + 1
        const GH = Math.ceil((y1 - y0 + 2 * mg) / h) + 1
        let prec = null
        let precEl = null
        for (let f = 0; ; f++) {
          const nv = vus(f, 0, pts.length, 2)
          const pre = pts.slice(0, nv)
          construire(pre, o, rendu)
          frames++
          const Mg = new Float64Array(GW * GH)
          let encre = 0
          for (let gy = 0; gy < GH; gy++) {
            const y = y0 - mg + gy * h
            for (let gx = 0; gx < GW; gx++) {
              const m = Mo.couverture(el, null, 0, el.n, x0 - mg + gx * h, y, 1, rendu)
              Mg[gy * GW + gx] = m
              if (m > 0) encre++
            }
          }
          if (f === 0 && encre === 0) sansEncre++
          // Longueur parcourue par la main : sous la taille de la brosse, tout
          // le tracé est sa propre queue (perfect-freehand saute ces points).
          let arc = 0
          for (let k = 1; k < nv; k++) arc += Math.hypot(pre[k][0] - pre[k - 1][0], pre[k][1] - pre[k - 1][1])
          const cur = { n: el.n, d: el.d.slice(0, el.n * 9) }
          if (prec !== null && arc > 1.5 * taille) {
            // LA QUEUE : les éléments hors du plus long préfixe identique au bit.
            let commun = 0
            while (commun < cur.n && commun < precEl.n) {
              let egal = true
              for (let q = 0; q < 9; q++) if (!Object.is(cur.d[commun * 9 + q], precEl.d[commun * 9 + q])) { egal = false; break }
              if (!egal) break
              commun++
            }
            let lq = 0
            for (let e = commun; e < cur.n; e++) lq += Math.hypot(cur.d[e * 9 + 2], cur.d[e * 9 + 3])
            if (lq > pireQueue) pireQueue = lq
            for (let gy = 0; gy < GH; gy++) {
              const y = y0 - mg + gy * h
              for (let gx = 0; gx < GW; gx++) {
                const k = gy * GW + gx
                const baisse = prec[k] - Mg[k]
                if (!(baisse > 0.5 / 255)) continue
                if (baisse > pireSansFenetre) pireSansFenetre = baisse
                const x = x0 - mg + gx * h
                let dansQueue = false
                for (const E of [cur, precEl]) {
                  for (let e = commun; e < E.n && !dansQueue; e++) {
                    const b = e * 9
                    const r = Math.max(E.d[b + 4], E.d[b + 4] + E.d[b + 5]) + 2
                    if (distSeg(E.d, b, x, y) <= r) dansQueue = true
                  }
                }
                if (dansQueue) continue
                nEcl++
                if (baisse > pireEcl) {
                  pireEcl = baisse
                  pireCfg = `${taille} · ${stylet ? 'stylet' : 'souris'} · ${forme} ${L} px · ${v} px/s · f${f} (${nv} pts) en (${x.toFixed(0)}, ${y.toFixed(0)})`
                }
              }
            }
          }
          prec = Mg
          precEl = cur
          if (nv === pts.length) break
        }
      }
      // (A3) la latence : un geste LONG (≈ 1 000 points à 120 Hz), frame par frame.
      const long = lisse(T.arbre, geste('s', 1200, 7000, stylet), 120, o.streamline)
      for (let f = 0; ; f++) {
        const nv = vus(f, 0, long.length, 2)
        const pre = long.slice(0, nv)
        const a = performance.now()
        construire(pre, o, rendu)
        const b = performance.now()
        T.arbre.tessellateStroke(pre, oS, true)
        const c = performance.now()
        tA.push(b - a)
        tS.push(c - b)
        if (nv === long.length) break
      }
    }
  }
  // LA QUEUE BORNÉE, et sa contre-preuve : sur de longs gestes, la longueur des
  // éléments reconstruits d'une frame à l'autre, avec et sans blocs.
  const queueMax = (sansBlocs) => {
    let pire = 0
    for (const forme of ['s', 'crochet', 'v']) {
      const o = { ...optionsVives(aero, aero.def, true), couverture: aero.couverture, ...V2 }
      const rendu = { durete: 0, plafond: 1, accumulation: 1 }
      const pts = lisse(T.arbre, geste(forme, 1500, 1200, true), 120, o.streamline)
      let precEl = null
      for (let f = 0; ; f++) {
        const nv = vus(f, 0, pts.length, 2)
        construire(pts.slice(0, nv), o, rendu, sansBlocs)
        const cur = { n: el.n, d: el.d.slice(0, el.n * 9) }
        if (precEl !== null) {
          let commun = 0
          while (commun < cur.n && commun < precEl.n) {
            let egal = true
            for (let q = 0; q < 9; q++) if (!Object.is(cur.d[commun * 9 + q], precEl.d[commun * 9 + q])) { egal = false; break }
            if (!egal) break
            commun++
          }
          let lq = 0
          for (let e = commun; e < cur.n; e++) lq += Math.hypot(cur.d[e * 9 + 2], cur.d[e * 9 + 3])
          if (lq > pire) pire = lq
        }
        precEl = cur
        if (nv === pts.length) break
      }
    }
    return pire
  }
  const qAvec = queueMax(false)
  const qSans = queueMax(true)
  // Borne : un bloc (max(32 px, 2 diamètres) — 96 px à la taille d'usine) plus
  // la reprise des arcs de spline des derniers points (~ un bloc de plus au pire).
  const blocUsine = Mo.tolerancesPour(1, aero.def).bloc
  j.cas(`(A2) la queue reconstruite reste BORNÉE sur un geste de 1 200 px (blocs de ${blocUsine} px)`, `≤ 2 blocs (${2 * blocUsine} px)`, `${qAvec.toFixed(0)} px`, qAvec <= 2 * blocUsine)
  j.cas('(A2) contre-preuve : sans blocs (un seul Douglas-Peucker, D0′), la queue serait bornée aussi', `≤ ${2 * blocUsine} px`, `${qSans.toFixed(0)} px`, qSans <= 2 * blocUsine, { contrePreuve: true })
  const p = (v, q) => { const s = [...v].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))] }
  j.cas(`(A1) encre dès la première image (${frames} frames rejouées)`, '0 geste sans encre à la frame 0', sansEncre, sansEncre === 0)
  j.cas('(A2) aucun pixel déjà encré ne s’éclaircit hors de la fenêtre de queue (les éléments reconstruits)', '≤ 0,5/255',
    nEcl === 0 ? `0 point · queue la plus longue ${pireQueue.toFixed(0)} px` : `${nEcl} point(s), pire ${(pireEcl * 255).toFixed(2)}/255 — ${pireCfg} · queue max ${pireQueue.toFixed(0)} px`, nEcl === 0)
  j.cas('(A2) contre-preuve : sans la fenêtre de queue, la tête qui se refait se verrait', '≤ 0,5/255',
    `pire baisse ${(pireSansFenetre * 255).toFixed(1)}/255`, pireSansFenetre * 255 <= 0.5, { contrePreuve: true })
  const moyA = tA.reduce((s, x) => s + x, 0) / tA.length
  const moyS = tS.reduce((s, x) => s + x, 0) / tS.length
  // Le critère est la FRAME, pas le rapport : Stylo et Aérographe doivent tenir
  // dans la même frame (le budget d'une frame à 120 Hz est 8,33 ms, la
  // tessellation du Stylo en prend ~0,3) ; le rapport, lui, est rendu.
  j.cas('(A3) coût CPU d’une frame du trait doux vif, geste de ~1 000 points (même frame que le Stylo)', 'p95 ≤ 2 ms',
    { frames: tA.length, aerographe: { moy: +moyA.toFixed(3), p95: +p(tA, 0.95).toFixed(3), max: +Math.max(...tA).toFixed(3) },
      stylo: { moy: +moyS.toFixed(3), p95: +p(tS, 0.95).toFixed(3) } },
    p(tA, 0.95) <= 2)
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('RUBAN VIF ET RELÂCHÉ — encre fantôme, ruban ≡ HEAD, trait fini ⊇ dernière frame (A28)', async (j) => {
  const t0 = Date.now()
  const T = await bâtir()
  j.note(`base ${BASE} · arbre = src/tessellate.ts · jet1/jet2/optA = base + ${JETS.map((x) => x[1]).join(' / ')}`)
  // `BANC_SEUL=A` : la seule section de l'Aérographe (itération sur D1).
  if (process.env.BANC_SEUL === 'A') {
    await aerographe(j, T, brosses())
    return
  }

  /* ── prémisses de câblage ── */
  const main = readFileSync(join(RACINE, 'src/main.ts'), 'utf8')
  // P1 — le PLANCHER DES FUSEAUX que `makeBrush` pose sur tout trait neuf de la
  // main : les rejeux « version 2 » rejouent la brosse de PRODUCTION, donc avec
  // lui (absent de la base : 0, la géométrie d'avant).
  const mPlancher = main.match(/^const PLANCHER_FUSEAU = ([0-9.]+)$/m)
  V2.plancherFuseau = mPlancher ? Number(mPlancher[1]) : 0
  const studio = readFileSync(join(RACINE, 'src/brushstudio.ts'), 'utf8')
  const vifs = (main.match(/tessellateStroke\(livePoints[^)]*\)/g) ?? [])
  j.cas('prémisse : le ruban vif est tessellé EN MODE VIF, et c’est le seul tessellage de livePoints (main.ts)',
    '1 appel, `(livePoints, liveBrush, true)`', vifs.join(' · ') || 'aucun',
    vifs.length === 1 && vifs[0] === 'tessellateStroke(livePoints, liveBrush, true)')
  const cablage = main.includes('...p.geo,') && main.includes("simulatePressure: dyn ? false : p.pressureOn ? pointerType !== 'pen' : false")
  j.cas('prémisse : liveBrush = { ...geo, thinning, simulatePressure } (makeBrush)', 'câblage relu',
    cablage ? 'câblage relu' : 'A BOUGÉ — options du banc à revoir', cablage)
  const pad = studio.includes('tessellateStroke(courber(e.pts, pressureOn, tau), brush, e === essaiEnCours)')
  j.cas('prémisse : l’essai EN COURS du bloc d’essai (Brush Studio) est tessellé en mode vif', 'présent', pad ? 'présent' : 'ABSENT', pad)
  const v2 = main.includes('      echantillonnage: 2,\n') && main.includes('lisserPas(etatLissage, px, py, tMs, tauTrait)') &&
    main.includes('tauTrait = liveBrush.echantillonnage === 2 ? tauLissage(liveBrush.streamline) : 0')
  j.cas('prémisse : un trait de la main porte `echantillonnage: 2` (makeBrush), lissé à la saisie par `lisserPas` au τ de son StreamLine (ingerer, posé)',
    'câblage relu', v2 ? 'câblage relu' : 'A BOUGÉ — le rejeu v2 du banc est à revoir', v2)
  const plancherCable = mPlancher !== null && main.includes('      plancherFuseau: PLANCHER_FUSEAU,\n')
  j.cas('prémisse : un trait de la main porte le plancher des fuseaux (P1, makeBrush) — rejoué tel quel par les cas v2',
    'câblage relu, plancher > 0', plancherCable ? `câblage relu · plancher ${V2.plancherFuseau}` : 'A BOUGÉ — le rejeu v2 du banc est à revoir',
    plancherCable && V2.plancherFuseau > 0)
  const toutes = brosses()
  const effilees = toutes.filter((d) => d.taperStart > 0 || d.taperEnd > 0)
  // 17 depuis D1 du moteur de brosses : l'Aérographe (sans fuseau, cf. (A) en fin de banc).
  j.cas('prémisse : brosses à fuseaux lues dans tools.ts', '11 sur 17', `${effilees.length} sur ${toutes.length}`,
    effilees.length === 11 && toutes.length === 17)

  const bilan = []
  let framesV = 0, framesVDiff = 0, frames2 = 0, frames2Diff = 0, frames2Pression = 0
  const vHorsDeux = []
  let nC = 0, cIdem = 0
  const cDiff = []
  let cpS = 0
  let cpSCfg = ''
  for (const d of effilees) {
    for (const taille of [...new Set([d.def, Math.min(GRANDE_TAILLE, d.max)])]) {
      for (const stylet of [true, false]) {
        const o = optionsVives(d, taille, stylet)
        const o2 = { ...o, ...V2 }
        const Rc = corps(o, stylet ? PRESSION : 0.5)
        const disque = Math.PI * Rc * Rc
        for (const forme of FORMES) for (const L of LONGUEURS) for (const v of VITESSES) {
          const pts = geste(forme, v, L, stylet)
          const grid = grilleDe(pts, taille, Rc)
          const h = grid.h
          const cell = h * h
          const pl = lisse(T.arbre, pts, 120, o.streamline)
          // (A38a) le même geste à 240 Hz — le taux où le lissage v2 est CALÉ sur
          // celui de la version 1 (`DT_LISSAGE_REF`) : même lissage des deux côtés
          const p240 = geste(forme, v, L, stylet, 240)
          const pl240 = lisse(T.arbre, p240, 240, o.streamline)
          for (const phase of [0, 1]) {
            const rb = rejeu(T.base, pts, o, phase, 2, grid, false)
            const ra = rejeu(T.arbre, pts, o, phase, 2, grid, true)
            const r1 = rejeu(T.jet1, pts, o, phase, 2, grid, false)
            const r2 = rejeu(T.jet2, pts, o, phase, 2, grid, false)
            // (A38a) le même geste LISSÉ À LA SAISIE, en version 2 ; et la
            // contre-preuve au fuseau de départ qui se réduit avec le trait
            const rv = rejeu(T.arbre, pl, o2, phase, 2, grid, true)
            const rvf = rejeu(T.v2fuseau, pl, o2, phase, 2, grid, true)
            const dlV = phase === 0 ? demiLargeur(rv.fini, grid.W, grid.H) * h / Rc : NaN
            const ra240 = rejeu(T.arbre, p240, o, phase, 4, grid, true)
            const rv240 = rejeu(T.arbre, pl240, o2, phase, 4, grid, true)
            const dlA = phase === 0 ? demiLargeur(ra.fini, grid.W, grid.H) * h / Rc : NaN
            const dlB = phase === 0 ? demiLargeur(rb.fini, grid.W, grid.H) * h / Rc : NaN
            // (K) une fois par geste (phase 0) : le baké relissé contre l'écran,
            // au bit et au raster ; et l'option (a) en contre-preuve.
            let bkA = NaN, bkBits = true, bkOptA = NaN, bkV = NaN, bkVBits = true
            if (phase === 0) {
              bkVBits = memesBits(geoBits(T.arbre.tessellateStroke(pl, o2)),
                geoBits(T.arbre.tessellateStroke(T.arbre.bakeRadius(pl, o2), T.arbre.bakedBrush(o2))))
              const bakeV = raster(T.arbre.tessellateStroke(T.arbre.bakeRadius(pl, o2), T.arbre.bakedBrush(o2)), grid)
              bkV = ((manque(rv.fini, bakeV) + manque(bakeV, rv.fini)) * cell) / disque
              const gE = geoBits(T.arbre.tessellateStroke(pts, o))
              const gK = geoBits(T.arbre.tessellateStroke(T.arbre.bakeRadius(pts, o), T.arbre.bakedBrush(o)))
              bkBits = memesBits(gE, gK)
              const bakeA = raster(T.arbre.tessellateStroke(T.arbre.bakeRadius(pts, o), T.arbre.bakedBrush(o)), grid)
              bkA = ((manque(ra.fini, bakeA) + manque(bakeA, ra.fini)) * cell) / disque
              const finiOpt = raster(T.optA.tessellateStroke(pts, o), grid)
              const bakeOpt = raster(T.optA.tessellateStroke(T.optA.bakeRadius(pts, o), T.optA.bakedBrush(o)), grid)
              bkOptA = ((manque(finiOpt, bakeOpt) + manque(bakeOpt, finiOpt)) * cell) / disque
            }
            bilan.push({
              d, taille, stylet, forme, L, v, phase,
              cfg: `${d.title} ${taille} · ${stylet ? 'stylet' : 'souris'} · ${forme} ${L} px · ${v} px/s · phase ${phase}`,
              fB: (rb.fantome * cell) / disque, fA: (ra.fantome * cell) / disque,
              f1: (r1.fantome * cell) / disque, f2: (r2.fantome * cell) / disque,
              sA: (ra.manqueDerniere * cell) / disque, dlA, dlB, bkA, bkBits, bkOptA,
              fV: (rv.fantome * cell) / disque, fVf: (rvf.fantome * cell) / disque,
              sV: (rv.manqueDerniere * cell) / disque, dlV, bkV, bkVBits,
              fA240: (ra240.fantome * cell) / disque, fV240: (rv240.fantome * cell) / disque,
              // (B) l'encre AJOUTÉE au relâché : version 1, v2, v2 au fuseau réduit (120 Hz) ; 240 Hz
              aA: (ra.ajout * cell) / disque, aV: (rv.ajout * cell) / disque, aVf: (rvf.ajout * cell) / disque,
              aA240: (ra240.ajout * cell) / disque, aV240: (rv240.ajout * cell) / disque,
            })
            // Contre-preuve de (S) : le trait fini de la BASE ne contient pas
            // l'encre que l'arbre ajoute au relâché — l'instrument doit le voir.
            const cp = (manque(ra.fini, rb.fini) * cell) / disque
            if (cp > cpS) {
              cpS = cp
              cpSCfg = `${d.title} ${taille} · ${stylet ? 'stylet' : 'souris'} · ${forme} ${L} px · ${v} px/s · phase ${phase}`
            }
          }
          // (V) le ruban vif ≡ HEAD au bit, frame par frame, à 60, 120 et 240 Hz.
          for (const [hz, phases] of [[60, [0]], [120, [0, 1]], [240, [0, 1]]]) {
            const ph = hz === 120 ? pts : geste(forme, v, L, stylet, hz)
            const kk = hz / 60
            for (const phase of phases) {
              for (let f = 0; ; f++) {
                const nv = vus(f, phase, ph.length, kk)
                const pre = ph.slice(0, nv)
                const a = geoBits(T.arbre.tessellateStroke(pre, o, true))
                const b = geoBits(T.base.tessellateStroke(pre, o))
                framesV++
                if (nv === 2) frames2++
                if (!memesBits(a, b)) {
                  framesVDiff++
                  if (nv !== 2) { if (vHorsDeux.length < 5) vHorsDeux.push(`${d.title} ${taille} ${forme} ${L} ${v} ${hz} Hz f${f} (${nv} pts)`) } else {
                    frames2Diff++
                    // La SEULE différence permise : la pression rendue.
                    if (memesBits(a, geoBits(T.base.tessellateStroke(densifie(pre[0], pre[1]), o)))) frames2Pression++
                  }
                }
                if (nv === ph.length) break
              }
            }
          }
        }
        // (C) le trait FINI dense et long ≡ base au bit.
        for (const forme of ['droite', 'c', 's']) for (const v of VITESSES) {
          const pts = geste(forme === 'c' ? 'droite' : forme, v, 360, stylet)
          if (forme === 'c') for (const p of pts) { const th = (p[0] - 200) / 140; p[0] = 200 + 140 * Math.sin(th); p[1] = 400 - 140 * (1 - Math.cos(th)) }
          for (const [oo, pp] of [[o, pts], [optionsRangees(o), new Float32Array(pts.flat())]]) {
            nC++
            if (memesBits(geoBits(T.base.tessellateStroke(pp, oo)), geoBits(T.arbre.tessellateStroke(pp, oo)))) cIdem++
            else if (cDiff.length < 6) cDiff.push(`${d.title} ${taille} ${stylet ? 'stylet' : 'souris'} ${forme} ${v}`)
          }
        }
      }
    }
  }

  /* ── (V) ruban vif ≡ HEAD ── */
  j.cas(`(V) ruban vif ≡ HEAD au bit sur toute frame qui voit ≠ 2 points bruts (${framesV} frames, 60/120/240 Hz)`,
    '0 frame différente', `${framesVDiff - frames2Diff} frame(s) différente(s)${vHorsDeux.length ? ' — ' + vHorsDeux.join(' ; ') : ''}`,
    framesVDiff - frames2Diff === 0)
  j.cas(`(V) aux ${frames2} frames à DEUX points bruts : la seule différence est la pression rendue (≡ HEAD nourri des 5 points densifiés)`,
    `${frames2Diff}/${frames2Diff}`, `${frames2Pression}/${frames2Diff} (${frames2Diff} frames diffèrent de HEAD, ${frames2 - frames2Diff} identiques)`,
    frames2Pression === frames2Diff)

  /* ── (S) trait fini ⊇ dernière frame ── */
  const pireS = bilan.reduce((m, b) => (b.sA > m.sA ? b : m), bilan[0])
  j.cas(`(S) le trait FINI contient sa dernière frame (${bilan.length} rejeux)`, `manque ≤ ${EPS_DISQUE} disque`,
    `pire ${disq(pireS.sA)} disque (${pireS.cfg})`, pireS.sA <= EPS_DISQUE)
  j.cas('contre-preuve : le trait fini de la BASE contiendrait partout celui de l’arbre (l’instrument de (S) voit l’encre ajoutée)', `manque ≤ ${EPS_DISQUE}`,
    `pire manque ${disq(cpS)} disque (${cpSCfg})`, cpS <= EPS_DISQUE, { contrePreuve: true })

  /* ── (F) encre fantôme ── */
  const pireF = (cle) => bilan.reduce((m, b) => (b[cle] > m[cle] ? b : m), bilan[0])
  const excA = bilan.filter((b) => b.fA > b.fB + EPS_DISQUE)
  const neufA = bilan.filter((b) => b.fA > SEUIL_FANTOME && b.fB <= SEUIL_FANTOME)
  const pA = pireF('fA'), pB = pireF('fB')
  j.cas(`(F) encre fantôme de l’arbre ≤ base + ${EPS_DISQUE} disque, sur chaque rejeu (${bilan.length})`, '0 rejeu au-dessus',
    `${excA.length} au-dessus${excA.length ? ' — ' + excA.slice(0, 3).map((b) => `${b.cfg} : ${disq(b.fA)} contre ${disq(b.fB)}`).join(' ; ') : ''} · pire arbre ${disq(pA.fA)}, pire base ${disq(pB.fB)}`,
    excA.length === 0)
  j.cas(`(F) aucun rejeu au-dessus de ${SEUIL_FANTOME} disque là où la base n’y était pas`, '0', `${neufA.length}`, neufA.length === 0)
  for (const [cle, nom] of [['f1', 'PREMIER'], ['f2', 'DEUXIÈME']]) {
    const exc = bilan.filter((b) => b[cle] > b.fB + EPS_DISQUE)
    const neuf = bilan.filter((b) => b[cle] > SEUIL_FANTOME && b.fB <= SEUIL_FANTOME)
    const p = pireF(cle)
    j.cas(`contre-preuve : le ${nom} jet passerait (F)`, '0 rejeu au-dessus de la base',
      `${exc.length} au-dessus, ${neuf.length} neufs > ¼ disque — pire ${disq(p[cle])} disque (${p.cfg})`,
      exc.length === 0 && neuf.length === 0, { contrePreuve: true })
  }

  /* ── (T) le trait fini d'un geste court est visible ── */
  const courts = bilan.filter((b) => b.phase === 0)
  const pireT = courts.reduce((m, b) => (b.dlA < m.dlA ? b : m), courts[0])
  j.cas(`(T) le trait FINI est visible : demi-largeur ≥ ¼ × corps (${courts.length} gestes de 30 à 120 px)`, `≥ ${SEUIL_VISIBLE}`,
    `pire ${pireT.dlA.toFixed(3)} × corps (${pireT.cfg})`, pireT.dlA >= SEUIL_VISIBLE)
  const baseVis = courts.filter((b) => b.dlB >= SEUIL_VISIBLE).length
  j.cas('contre-preuve : le trait fini de la BASE serait toujours visible', `${courts.length}/${courts.length}`,
    `${baseVis}/${courts.length} (pire ${Math.min(...courts.map((b) => b.dlB)).toFixed(3)} × corps)`, baseVis === courts.length, { contrePreuve: true })

  /* ── (C) le trait fini dense ≡ base ── */
  j.cas('(C) trait FINI dense (360 px, départ lent) ≡ base au bit, options du ruban vif ET d’un trait rangé', `${nC}/${nC}`,
    `${cIdem}/${nC}${cDiff.length ? ' — ' + cDiff.join(' ; ') : ''}`, cIdem === nC)
  const g0 = geoBits(T.arbre.tessellateStroke(geste('droite', 800, 120, true), optionsVives(effilees[0], effilees[0].def, true)))
  const nudge = { pos: g0.pos.slice(), idx: g0.idx }
  nudge.pos[1] = Math.fround(nudge.pos[1] + Math.abs(nudge.pos[1]) * 2 ** -20 + 1e-6)
  j.cas('contre-preuve : le comparateur tiendrait pour égales deux géométries dont UN sommet diffère', 'égales',
    memesBits(g0, nudge) ? 'égales' : 'différentes', memesBits(g0, nudge), { contrePreuve: true })

  /* ── (K) le baké ≡ l'écran ── */
  const g1 = bilan.filter((b) => b.phase === 0)
  const q = (cle, p) => { const v = g1.map((b) => b[cle]).sort((x, y) => x - y); return v[Math.min(v.length - 1, Math.floor(p * v.length))] }
  const resume = (cle) => `> 0 : ${g1.filter((b) => b[cle] > 0).length}/${g1.length} · p90 ${disq(q(cle, 0.9))} · p99 ${disq(q(cle, 0.99))} · max ${disq(q(cle, 1))}`
  const bitsK = g1.filter((b) => b.bkBits).length
  j.cas(`(K) le BAKÉ relissé ≡ le trait fini à l’écran (${g1.length} gestes) — différence symétrique au raster, et au bit`, '0 disque · tous au bit',
    `max ${disq(q('bkA', 1))} disque · ${bitsK}/${g1.length} au bit`, q('bkA', 1) === 0 && bitsK === g1.length)
  const pireOpt = g1.reduce((m, b) => (b.bkOptA > m.bkOptA ? b : m), g1[0])
  j.cas('contre-preuve : l’option (a) du 3e jet (échantillon posé après le lissage) passerait (K)', '0 disque',
    `${resume('bkOptA')} (pire : ${pireOpt.cfg})`, q('bkOptA', 1) === 0, { contrePreuve: true })

  /* ── (A38a) l'échantillonnage v2 : les traits NEUFS de la main ── */
  const pireSV = bilan.reduce((m, b) => (b.sV > m.sV ? b : m), bilan[0])
  j.cas(`(S) v2 — le trait FINI contient sa dernière frame (${bilan.length} rejeux lissés à la saisie)`, `manque ≤ ${EPS_DISQUE} disque`,
    `pire ${disq(pireSV.sV)} disque (${pireSV.cfg})`, pireSV.sV <= EPS_DISQUE)
  /**
   * (F) v2 se juge d'abord à 240 Hz : c'est le taux où le lissage v2 est CALÉ sur
   * celui de la version 1 (`DT_LISSAGE_REF`, `tessellate.ts`), les deux rubans y
   * lissent autant. À 120 Hz, la version 1 lissait par ÉCHANTILLON, donc deux
   * fois plus longtemps qu'à 240 Hz ; la v2 lisse le même temps partout — deux
   * fois moins que la version 1 à 120 Hz, c'est ce qui rend sa latence
   * meilleure. Mesuré au premier jet : 24 rejeux sur 3 960 au-dessus de la
   * version 1 à 120 Hz, tous à 2 500 px/s dans un virage de rayon ≤ 25 px (un
   * échantillon tous les 21 px), l'encre fantôme au MILIEU de la courbe (les
   * coins du polygone qu'affiche la fin du ruban, que le trait fini arrondit),
   * pas au départ (identique au fuseau de départ réduit) ; au τ calé sur 120 Hz,
   * ils retombent au niveau de la version 1. Le prix du calage — rouge connu
   * nommé, attribution rejouée ci-dessous.
   */
  const pV = pireF('fV')
  /**
   * ⚠️ LE ROUGE CONNU DE LA FERMETURE (garde A38, 30/09) — nommé, attribué, borné.
   *
   * La règle de FERMETURE (`buildProfile`) relève `pointe` quand le tracé repasse
   * près de son départ, et le ruban vif la RECALCULE à chaque frame : un crochet
   * qui revient vers son départ puis s'en écarte la monte puis la redescend. En
   * version 2, le rayon de départ `r₀` de la rampe bornée la suit — la tête déjà
   * affichée grossit puis maigrit, et ce qu'elle a montré manque au trait fini.
   * PRÉEXISTANT, et plus fort en version 1 : sur les 792 boucles de la garde,
   * 93 au-dessus de 0,05 disque d'encre fantôme en version 1, pire 0,743 ; la
   * version 2 n'en porte ici qu'un rejeu. Le remède (a′), qui gelait `r₀` sur le
   * ruban vif, a été REFUSÉ : il déplaçait le défaut au relâché (cf. (B)).
   *
   * ATTRIBUTION REJOUÉE, pas supposée : un rejeu au-dessus n'est porté à cette
   * dette que si, la règle de fermeture neutralisée des DEUX côtés, il retombe à
   * la version 1 + ε. Tout autre rejeu au-dessus reste un KO.
   */
  const attribueFermeture = (b) => {
    const pts = geste(b.forme, b.v, b.L, b.stylet)
    const p240 = geste(b.forme, b.v, b.L, b.stylet, 240)
    const oo = optionsVives(b.d, b.taille, b.stylet)
    const Rc = corps(oo, b.stylet ? PRESSION : 0.5)
    const grid = grilleDe(pts, b.taille, Rc)
    const cellD = (grid.h * grid.h) / (Math.PI * Rc * Rc)
    const v2 = rejeu(T.sansFermeture, lisse(T.arbre, p240, 240, oo.streamline), { ...oo, ...V2 }, b.phase, 4, grid, true)
    const v1 = rejeu(T.sansFermeture, p240, oo, b.phase, 4, grid, true)
    return v2.fantome * cellD <= v1.fantome * cellD + EPS_DISQUE
  }
  const exc240 = bilan.filter((b) => b.fV240 > b.fA240 + EPS_DISQUE)
  const ferm240 = exc240.filter(attribueFermeture)
  const autres240 = exc240.filter((b) => !ferm240.includes(b))
  const neuf240 = bilan.filter((b) => b.fV240 > SEUIL_FANTOME && b.fA240 <= SEUIL_FANTOME)
  const p240 = pireF('fV240'), p240A = pireF('fA240')
  j.cas(`(F) v2 — à 240 Hz (même lissage que la version 1) : encre fantôme ≤ version 1 + ${EPS_DISQUE} disque, sur chaque rejeu (${bilan.length}) hors ceux de la règle de fermeture (dette ci-dessous)`, '0 rejeu au-dessus',
    `${autres240.length} au-dessus${autres240.length ? ' — ' + autres240.slice(0, 3).map((b) => `${b.cfg} : ${disq(b.fV240)} contre ${disq(b.fA240)}`).join(' ; ') : ''} · pire v2 ${disq(p240.fV240)} (${p240.cfg}), pire version 1 ${disq(p240A.fA240)}`,
    autres240.length === 0)
  // RECLASSÉ (P1, 07/11) : avec le plancher des fuseaux, la tête du ruban vif
  // part d'une goutte de `m` de rayon et le crochet de la Plume d'encrage ne la
  // fait plus pulser au-delà de la version 1 + ε (0 rejeu, contre 1 — 0,071
  // disque — sur 4da83ae). Le cas garde la mesure : il redeviendrait rouge.
  j.cas('(F) v2 — à 240 Hz, la règle de FERMETURE ne fait plus pulser la tête du ruban vif au-delà de la version 1 + ε (ex-dette A38-fermeture-vif, soldée par le plancher des fuseaux)',
    '0 rejeu au-dessus de la version 1',
    `${ferm240.length} rejeu(x)${ferm240.length ? ' — ' + ferm240.map((b) => `${b.cfg} : ${disq(b.fV240)} contre ${disq(b.fA240)}`).join(' ; ') : ''} · préexistant, plus fort en version 1 (garde, 792 boucles : 93 au-dessus de 0,05 disque, pire 0,743) · remède (a′) refusé, cf. (B)`,
    ferm240.length === 0)
  j.cas(`(F) v2 — à 240 Hz, aucun rejeu au-dessus de ${SEUIL_FANTOME} disque là où la version 1 n’y était pas`, '0', `${neuf240.length}`, neuf240.length === 0)
  const excV = bilan.filter((b) => b.fV > b.fA + EPS_DISQUE)
  const neufV = bilan.filter((b) => b.fV > SEUIL_FANTOME && b.fA <= SEUIL_FANTOME)
  // L'attribution : les rejeux fautifs, au τ calé sur 120 Hz (deux fois plus long).
  const Tcale = { ...T.arbre, tauLissage: (sl) => 2 * T.arbre.tauLissage(sl) }
  let excCale = 0
  for (const b of new Set([...excV, ...neufV])) {
    const pts = geste(b.forme, b.v, b.L, b.stylet)
    const oo = optionsVives(b.d, b.taille, b.stylet)
    const Rc = corps(oo, b.stylet ? PRESSION : 0.5)
    const grid = grilleDe(pts, b.taille, Rc)
    const r = rejeu(T.arbre, lisse(Tcale, pts, 120, oo.streamline), { ...oo, ...V2 }, b.phase, 2, grid, true)
    if ((r.fantome * grid.h * grid.h) / (Math.PI * Rc * Rc) > b.fA + EPS_DISQUE) excCale++
  }
  const nbPire = bilan.filter((b) => b.fA > b.fV + EPS_DISQUE).length
  j.cas(`(F) v2 — à 120 Hz (la v2 y lisse deux fois moins que la version 1) : encre fantôme ≤ version 1 + ${EPS_DISQUE} disque, sur chaque rejeu (${bilan.length})`, '0 rejeu au-dessus',
    `${excV.length} au-dessus, ${neufV.length} neuf(s) > ¼ disque${excV.length ? ' — ' + excV.slice(0, 2).map((b) => `${b.cfg} : ${disq(b.fV)} contre ${disq(b.fA)}`).join(' ; ') : ''}` +
    ` · au τ calé sur 120 Hz : ${excCale} au-dessus · la version 1 au-dessus de la v2 : ${nbPire} rejeux · pire v2 ${disq(pV.fV)}, pire version 1 ${disq(pA.fA)}`,
    excV.length === 0 && neufV.length === 0, { dette: 'A38a-calage-240Hz' })
  {
    const exc = bilan.filter((b) => b.fVf > b.fA + EPS_DISQUE)
    const neuf = bilan.filter((b) => b.fVf > SEUIL_FANTOME && b.fA <= SEUIL_FANTOME)
    const p = pireF('fVf')
    j.cas('contre-preuve : le ruban vif v2 au fuseau de départ RÉDUIT avec le trait (la règle du trait fini) passerait (F)', '0 rejeu au-dessus de la version 1',
      `${exc.length} au-dessus, ${neuf.length} neufs > ¼ disque — pire ${disq(p.fVf)} disque (${p.cfg})`,
      exc.length === 0 && neuf.length === 0, { contrePreuve: true })
  }
  const pireTV = courts.reduce((m, b) => (b.dlV < m.dlV ? b : m), courts[0])
  j.cas(`(T) v2 — le trait FINI est visible : demi-largeur ≥ ¼ × corps (${courts.length} gestes de 30 à 120 px)`, `≥ ${SEUIL_VISIBLE}`,
    `pire ${pireTV.dlV.toFixed(3)} × corps (${pireTV.cfg})`, pireTV.dlV >= SEUIL_VISIBLE)
  const bitsV = g1.filter((b) => b.bkVBits).length
  j.cas(`(K) v2 — le BAKÉ relissé ≡ le trait fini à l’écran (${g1.length} gestes) — différence symétrique au raster, et au bit`, '0 disque · tous au bit',
    `max ${disq(q('bkV', 1))} disque · ${bitsV}/${g1.length} au bit`, q('bkV', 1) === 0 && bitsV === g1.length)

  /* ── (B) l'encre AJOUTÉE au relâché ── */
  /**
   * (B) CE QU'AUCUN CAS NE VOYAIT (garde A38, 30/09). (S) mesure ce que le trait
   * fini RETIRE à la dernière frame, (F) ce que les frames ont montré et que le
   * fini n'a pas ; rien ne mesurait ce que le relâché AJOUTE. Sous le remède
   * (a′) — le ruban vif borné par `r₀` SANS la fermeture, le trait fini AVEC —,
   * une boucle presque fermée montrait pendant le tracé un gros point au départ,
   * un étranglement, un cône, et tout se remplissait au lever (garde : jusqu'à
   * 0,431 disque, ~75 px², à la Plume calligraphique 12, stylet, R60 fermé à
   * 90 %, 800 px/s — de l'écriture normale ; en surface, jusqu'à 390,8 px² au
   * Pinceau sec 30, stylet, R60, 0,9 tour, 2 500 px/s, 0,337 disque).
   *
   * Rejoué sur DEUX familles, à 240 Hz (et à 120 Hz pour les gestes du banc) :
   *  - des BOUCLES presque fermées ou fermées — les onze brosses à fuseaux ×
   *    taille d'usine et 30 × stylet et souris × R15, R25, R60 × 0,9 et 1 tour ×
   *    800 et 2 500 px/s, les deux phases (1 056 rejeux) ;
   *  - les GESTES du banc (courts, ouverts : 30 à 120 px), déjà rejoués plus haut.
   * L'encre ajoutée (le trait fini hors de la dernière frame), en disques de
   * corps, doit rester ≤ version 1 + ε sur chaque rejeu.
   *
   * ⚠️ « VERSION 1 + ε » EST UN TEST DE RÉGRESSION, PAS UNE BORNE DE RESSENTI :
   * sur un trait court, la version 1 AJOUTE elle-même au relâché — l'échantillon
   * du plateau (A28, voulu : la touche d'un tap), jusqu'à plus d'un disque (le
   * maximum est imprimé). Ce cas dit « pas plus que la version 1 », pas « rien ».
   *
   * ⚠️ LE ROUGE CONNU DU FUSEAU DE DÉPART FIXE (contre-garde A38, 30/09). Le
   * ruban vif v2 garde son fuseau de départ RÉGLÉ (`REGLE_FUSEAU_V2`), le trait
   * fini le réduit à 0,4 × total : sur un trait plus court que 2,5 fuseaux, le
   * relâché raccourcit le fuseau et ÉPAISSIT le départ. C'est l'autre face de
   * ce qui ferme l'encre FANTÔME de la leçon n°166 (contre-preuve `v2fuseau` de
   * (F)) : fantôme pendant le tracé, ou ajout au lever — un CHOIX porté au
   * dossier de Reda, pas tranché ici. Nommé `A38-fuseau-depart` ; un rejeu
   * au-dessus n'y est porté que si le ruban vif au fuseau RÉDUIT (`v2fuseau`)
   * y ramène l'ajout à la version 1 + ε — attribution rejouée, et le fantôme
   * que cette variante créerait est imprimé. Tout autre rejeu au-dessus reste
   * un KO.
   * CONTRE-PREUVE : (a′) doit tomber — là où il ajoute plus que l'arbre ET que
   * la version 1 (le fuseau fixe ne peut donc pas en être la cause).
   */
  const effetsB = []
  for (const d of effilees) {
    for (const taille of [...new Set([d.def, Math.min(GRANDE_TAILLE, d.max)])]) for (const stylet of [true, false]) for (const R of [15, 25, 60]) for (const tours of [0.9, 1]) for (const v of [800, 2500]) {
      const o = optionsVives(d, taille, stylet)
      const o2 = { ...o, ...V2 }
      const Rc = corps(o, stylet ? PRESSION : 0.5)
      const pts = boucle(R, tours, v, stylet, 240)
      const pl = lisse(T.arbre, pts, 240, o.streamline)
      const grid = grilleDe(pts, taille, Rc)
      const c = (grid.h * grid.h) / (Math.PI * Rc * Rc)
      for (const phase of [0, 1]) {
        const r1 = rejeu(T.arbre, pts, o, phase, 4, grid, true)
        const r2 = rejeu(T.arbre, pl, o2, phase, 4, grid, true)
        const ra = rejeu(T.aPrime, pl, o2, phase, 4, grid, true)
        const b = {
          cfg: `${d.title} ${taille} · ${stylet ? 'stylet' : 'souris'} · R${R} ${String(tours).replace('.', ',')} tour · ${v} px/s · phase ${phase}`,
          a1: r1.ajout * c, a2: r2.ajout * c, aA: ra.ajout * c, a2px: r2.ajout * grid.h * grid.h, aApx: ra.ajout * grid.h * grid.h,
          f1: r1.fantome * c, f2: r2.fantome * c, aF: NaN, fF: NaN,
        }
        // L'attribution au fuseau fixe, à la demande (les rejeux au-dessus seulement).
        if (b.a2 > b.a1 + EPS_DISQUE) {
          const rf = rejeu(T.v2fuseau, pl, o2, phase, 4, grid, true)
          b.aF = rf.ajout * c
          b.fF = rf.fantome * c
        }
        effetsB.push(b)
      }
    }
  }
  // Les gestes du banc à 240 Hz : l'attribution, à la demande aussi.
  const gestes240 = bilan.map((b) => ({ ...b, cfg: `${b.cfg} · 240 Hz`, a1: b.aA240, a2: b.aV240, aF: NaN, fF: NaN }))
  for (const b of gestes240) {
    if (!(b.a2 > b.a1 + EPS_DISQUE)) continue
    const pts = geste(b.forme, b.v, b.L, b.stylet)
    const oo = optionsVives(b.d, b.taille, b.stylet)
    const Rc = corps(oo, b.stylet ? PRESSION : 0.5)
    const grid = grilleDe(pts, b.taille, Rc)
    const c = (grid.h * grid.h) / (Math.PI * Rc * Rc)
    const rf = rejeu(T.v2fuseau, lisse(T.arbre, geste(b.forme, b.v, b.L, b.stylet, 240), 240, oo.streamline), { ...oo, ...V2 }, b.phase, 4, grid, true)
    b.aF = rf.ajout * c
    b.fF = rf.fantome * c
  }
  // …et à 120 Hz, où la variante au fuseau réduit est déjà rejouée (`fVf`).
  const gestes120 = bilan.map((b) => ({ ...b, cfg: `${b.cfg} · 120 Hz`, a1: b.aA, a2: b.aV, aF: b.aVf, fF: b.fVf }))
  const juger = (famille, lignes) => {
    const exc = lignes.filter((b) => b.a2 > b.a1 + EPS_DISQUE)
    const fuseau = exc.filter((b) => b.aF <= b.a1 + EPS_DISQUE)
    const autres = exc.filter((b) => !fuseau.includes(b))
    const p2 = lignes.reduce((m, b) => (b.a2 > m.a2 ? b : m), lignes[0])
    const p1 = lignes.reduce((m, b) => (b.a1 > m.a1 ? b : m), lignes[0])
    const cas = (b) => `${b.cfg} : ${disq(b.a2)} contre ${disq(b.a1)}`
    j.cas(`(B) v2 — ${famille} : l’encre AJOUTÉE au relâché ≤ version 1 + ${EPS_DISQUE} disque, sur chaque rejeu (${lignes.length}) hors fuseau de départ fixe (dette ci-dessous)`, '0 rejeu au-dessus',
      `${autres.length} au-dessus${autres.length ? ' — ' + autres.slice(0, 3).map(cas).join(' ; ') : ''} · pire v2 ${disq(p2.a2)} (${p2.cfg}) · la version 1 ajoute elle-même jusqu’à ${disq(p1.a1)} (${p1.cfg} — plateau A28, voulu)`,
      autres.length === 0)
    const pf = fuseau.reduce((m, b) => (m === null || b.a2 > m.a2 ? b : m), null)
    const fantomes = fuseau.map((b) => b.fF)
    j.cas(`(B) v2 — ${famille} : le FUSEAU DE DÉPART FIXE du ruban vif épaissit le départ au relâché d’un trait court (rejeux attribués : au fuseau réduit, l’ajout retombe à la version 1 + ε)`,
      '0 rejeu au-dessus de la version 1',
      `${fuseau.length} rejeu(x)${pf ? ` — pire ${cas(pf)}${pf.a2px !== undefined ? ` (${pf.a2px.toFixed(1)} px²)` : ''} · au fuseau réduit : ajout ≤ ${disq(Math.max(...fuseau.map((b) => b.aF)))}, mais encre FANTÔME ${disq(Math.min(...fantomes))} à ${disq(Math.max(...fantomes))} disque` : ''} · choix au dossier de Reda`,
      fuseau.length === 0, { dette: 'A38-fuseau-depart' })
  }
  juger('boucles presque fermées ou fermées, 240 Hz', effetsB)
  juger('gestes du banc (30 à 120 px, ouverts), 240 Hz', gestes240)
  juger('gestes du banc (30 à 120 px, ouverts), 120 Hz', gestes120)
  {
    const exc = effetsB.filter((b) => b.aA > b.a2 + EPS_DISQUE && b.aA > b.a1 + EPS_DISQUE)
    const p = effetsB.reduce((m, b) => (b.aA > m.aA ? b : m), effetsB[0])
    j.cas('contre-preuve : le remède (a′) (ruban vif borné par r₀ SANS la fermeture) passerait (B) — boucles, là où il ajoute plus que l’arbre ET que la version 1', '0 rejeu',
      `${exc.length} rejeux — pire ${disq(p.aA)} disque, ${p.aApx.toFixed(1)} px² (${p.cfg})`,
      exc.length === 0, { contrePreuve: true })
  }
  const pireB = (cle) => effetsB.reduce((m, b) => (b[cle] > m[cle] ? b : m), effetsB[0])
  j.note(`(B) encre FANTÔME des mêmes boucles : version 1 pire ${disq(pireB('f1').f1)} (${effetsB.filter((b) => b.f1 > EPS_DISQUE).length} au-dessus de ${EPS_DISQUE}) · v2 pire ${disq(pireB('f2').f2)} (${effetsB.filter((b) => b.f2 > EPS_DISQUE).length} au-dessus)`)

  /* ── tables ── */
  j.note('— encre fantôme par brosse (pire rejeu, en disques de corps) : base | arbre | 1er jet | 2e jet | v2 ; rejeux > ¼ disque ; (S) pire manque ; (T) pire visibilité du trait fini')
  for (const d of effilees) {
    for (const taille of [...new Set([d.def, Math.min(GRANDE_TAILLE, d.max)])]) {
      const sel = bilan.filter((b) => b.d === d && b.taille === taille)
      const mx = (c) => Math.max(...sel.map((b) => b[c]))
      const nb = (c) => sel.filter((b) => b[c] > SEUIL_FANTOME).length
      const selT = sel.filter((b) => b.phase === 0)
      j.note(`${(d.title + ' ' + taille).padEnd(26)} ${disq(mx('fB'))} | ${disq(mx('fA'))} | ${disq(mx('f1'))} | ${disq(mx('f2'))} | ${disq(mx('fV'))}` +
        ` · > ¼ : ${nb('fB')} | ${nb('fA')} | ${nb('f1')} | ${nb('f2')} | ${nb('fV')} sur ${sel.length}` +
        ` · (S) ${disq(mx('sA'))} | v2 ${disq(mx('sV'))} · (T) arbre ≥ ${Math.min(...selT.map((b) => b.dlA)).toFixed(2)}, base ≥ ${Math.min(...selT.map((b) => b.dlB)).toFixed(2)}, v2 ≥ ${Math.min(...selT.map((b) => b.dlV)).toFixed(2)}`)
    }
  }
  const tot = (c, s) => bilan.filter((b) => b[c] > s).length
  j.note(`TOTAL ${bilan.length} rejeux · > ¼ disque : base ${tot('fB', 0.25)} | arbre ${tot('fA', 0.25)} | 1er jet ${tot('f1', 0.25)} | 2e jet ${tot('f2', 0.25)} | v2 ${tot('fV', 0.25)} | v2 au fuseau réduit ${tot('fVf', 0.25)}` +
    ` · > 1 disque : ${tot('fB', 1)} | ${tot('fA', 1)} | ${tot('f1', 1)} | ${tot('f2', 1)} | ${tot('fV', 1)} | ${tot('fVf', 1)}` +
    ` · pire : ${disq(pB.fB)} | ${disq(pA.fA)} | ${disq(pireF('f1').f1)} | ${disq(pireF('f2').f2)} | ${disq(pV.fV)} | ${disq(pireF('fVf').fVf)}`)

  /* ── (d) la tête du trait au point de pose, frame par frame ── */
  // Demi-largeur sur la verticale x = 200 + dx d'une DROITE (y = 400), comme la
  // garde : c'est là que le 2e jet posait puis retirait son corps.
  const coupe = (g, x) => {
    const P = g.positions, I = g.indices
    let lo = Infinity, hi = -Infinity
    for (let t = 0; t < g.indexCount; t += 3) {
      for (let e = 0; e < 3; e++) {
        const ax = P[2 * I[t + e]], ay = P[2 * I[t + e] + 1]
        const bx = P[2 * I[t + (e + 1) % 3]], by = P[2 * I[t + (e + 1) % 3] + 1]
        if ((ax - x) * (bx - x) <= 0 && ax !== bx) {
          const y = ay + ((by - ay) * (x - ax)) / (bx - ax)
          lo = Math.min(lo, y)
          hi = Math.max(hi, y)
        }
      }
    }
    return hi > lo ? (hi - lo) / 2 : 0
  }
  for (const [kind, taille, dx] of [['pinceauSouple', 14, 6], ['plume', 20, 6]]) {
    const d = effilees.find((b) => b.kind === kind)
    const o = optionsVives(d, taille, true)
    const pts = geste('droite', 800, 120, true)
    j.note(`— (d) ${d.title} ${taille} · stylet · droite 120 px · 800 px/s · phase 0 : demi-largeur à x = +${dx} px du point de pose, frame par frame (corps ${corps(o, PRESSION).toFixed(2)} px)`)
    j.note('   frame  pts |  base | arbre vif | 1er jet | 2e jet | v2 vif')
    const w = (g) => coupe(g, 200 + dx).toFixed(2).padStart(6)
    const o2 = { ...o, ...V2 }
    const pl = lisse(T.arbre, pts, 120, o.streamline)
    for (let f = 0; f < 12; f++) {
      const nv = vus(f, 0, pts.length, 2)
      const pre = pts.slice(0, nv)
      j.note(`   f${String(f).padStart(2)}  ${String(nv).padStart(3)} | ${w(T.base.tessellateStroke(pre, o))} | ${w(T.arbre.tessellateStroke(pre, o, true))}    | ${w(T.jet1.tessellateStroke(pre, o))}  | ${w(T.jet2.tessellateStroke(pre, o))} | ${w(T.arbre.tessellateStroke(pl.slice(0, nv), o2, true))}`)
      if (nv === pts.length) break
    }
    j.note(`   FINI  ${String(pts.length).padStart(3)} | ${w(T.base.tessellateStroke(pts, o))} | ${w(T.arbre.tessellateStroke(pts, o))}    | ${w(T.jet1.tessellateStroke(pts, o))}  | ${w(T.jet2.tessellateStroke(pts, o))} | ${w(T.arbre.tessellateStroke(pl, o2))}`)
  }
  // (d′) un geste COURT : c'est au relâché que l'échantillon apparaît, et
  // seulement là — la dernière frame est celle de HEAD, le trait fini l'épaissit.
  j.note('— (d′) gestes courts (droite, stylet, phase 0) : demi-largeur au milieu du geste — dernière frame du ruban vif, puis trait FINI')
  j.note('   brosse · geste                   |  base frame → fini | arbre frame → fini | corps')
  for (const [kind, taille] of [['pinceauSouple', 14], ['pinceauSouple', 30], ['plume', 20], ['paint', 30], ['calligraphie', 30]]) {
    const d = effilees.find((b) => b.kind === kind)
    const o = optionsVives(d, taille, true)
    for (const [L, v] of [[30, 800], [60, 2500]]) {
      const pts = geste('droite', v, L, true)
      const x = 200 + L / 2
      const f = (g) => coupe(g, x).toFixed(2).padStart(5)
      j.note(`   ${(d.title + ' ' + taille).padEnd(22)} ${String(L).padStart(3)} px ${String(v).padStart(4)} px/s | ${f(T.base.tessellateStroke(pts, o))} → ${f(T.base.tessellateStroke(pts, o))}    | ${f(T.arbre.tessellateStroke(pts, o, true))} → ${f(T.arbre.tessellateStroke(pts, o))}     | ${corps(o, PRESSION).toFixed(2)}`)
    }
  }
  /* ── (A) L'AÉROGRAPHE — le trait DOUX vif (moteur de brosses, D1) ── */
  await aerographe(j, T, toutes)

  mkdirSync(join(RACINE, 'bancs/sorties'), { recursive: true })
  writeFileSync(join(RACINE, 'bancs/sorties/ruban-vif.json'), JSON.stringify({
    base: BASE,
    bilan: bilan.map(({ d, ...b }) => ({ brosse: d.kind, ...b })),
  }))
  j.note(`détail : bancs/sorties/ruban-vif.json · ${((Date.now() - t0) / 1000).toFixed(0)} s`)
})
