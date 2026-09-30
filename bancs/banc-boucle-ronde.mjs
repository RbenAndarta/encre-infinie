/**
 * BANC DE LA BOUCLE RONDE — « pourquoi un O tracé vite n'est pas rond ? »
 *
 * LE CONSTAT DE REDA, tel qu'il est arrivé : « quand je crée une boucle cela
 * n'est pas vraiment rond, la pointe carrée est beaucoup plus fluide… pourquoi
 * la plume et le stylo ne sont pas bons ». Ce banc met un chiffre sur « pas
 * rond », prouve que la cause n'est PAS celle qu'on croit, et garde les deux
 * correctifs.
 *
 * ═══ CE QUI EST MESURÉ, ET POURQUOI C'EST LE BON INSTRUMENT ═══
 *
 * Le bord extérieur d'une boucle vaut, à chaque angle :
 *
 *     r_bord(θ) = |centre → ligne centrale|(θ)  +  rayon(θ)
 *
 * Deux termes SÉPARABLES, et c'est tout le sujet : on veut savoir si la boucle
 * est mal ronde parce que le CHEMIN serpente, ou parce que la LARGEUR pulse.
 * On les lit sur la sortie de `centerlineFor`, c'est-à-dire exactement ce que
 * le tessellateur va consommer — ni capture d'écran, ni rasterisation.
 *
 * L'écart au chemin se mesure contre un **cercle AJUSTÉ** (moindres carrés) et
 * jamais contre le centre théorique : le lissage StreamLine est un retard, et
 * un retard DÉPLACE la boucle sans la déformer. Mesuré au centre théorique, ce
 * déplacement serait compté comme de la non-rondeur et accuserait StreamLine à
 * tort — la première version de ce banc est tombée dans le piège.
 *
 * Et la grandeur jugée n'est pas un écart en pixels mais un RAPPORT :
 *
 *     ONDULATION = σ(chemin) / largeur du trait
 *
 * parce qu'un serpentin de 0,6 px sur un trait de 2,5 px de large occupe 25 %
 * de sa largeur et SE VOIT, quand le même 0,6 px sur un trait de 16 px en
 * occupe 4 % et ne se voit pas. C'est la grandeur qui explique le constat.
 *
 * ═══ POURQUOI PAS DE NAVIGATEUR (leçon n°121, lue à l'envers) ═══
 *
 * La leçon dit : ne mesure pas à l'ÉCRAN, mesure sur un EXPORT. Elle vise le
 * cas où l'instrument est une capture. Ici l'instrument est la géométrie
 * elle-même — les sommets et les index que `tessellateStroke` remet au GPU,
 * en amont de l'écran ET de l'export. C'est strictement plus près de la source,
 * c'est déterministe au bit, et c'est insensible à la charge de la machine
 * (celle-ci était à 125 de load average quand l'enquête a commencé, ce qui
 * rendait toute mesure par navigateur irrecevable).
 *
 * La contrepartie est réelle et se paie ailleurs : un banc qui appelle le
 * module ne prouve pas le CÂBLAGE de l'application. D'où les prémisses P1 à P3,
 * qui relisent `tools.ts` et `main.ts` et deviennent ROUGES si le câblage que
 * le banc suppose a bougé — sans quoi le banc continuerait de mesurer une
 * fiction en restant vert.
 *
 * ═══ LA RÉFÉRENCE « AVANT » VIENT DE GIT ═══
 *
 * Le banc extrait `src/tessellate.ts` du commit de base et le bundle à côté de
 * la version courante. Les deux tournent dans le même processus, sur les mêmes
 * entrées. Aucun chiffre d'« avant » n'est recopié à la main : ils sont
 * RECALCULÉS à chaque exécution, ce qui est la seule façon qu'ils ne périment
 * pas (leçons n°104 et n°116).
 *
 * ═══ COMMENT LE LANCER, ET CE QUE SON CODE DE SORTIE VEUT DIRE ═══
 *
 *     npm run banc:boucle-ronde              # base « avant » = 2506a9a
 *     BANC_BASE=<commit> npm run banc:boucle-ronde
 *
 * Aucun serveur, aucun navigateur : le banc appelle le module. Le seul cas
 * sensible à la charge est le COÛT, qui se saute lui-même hors fenêtre calme.
 *
 *   code 0 — tout vert ET tout joué ;
 *   code 1 — au moins un cas ROUGE ;
 *   code 3 — zéro rouge mais au moins un cas NON JOUÉ (le banc n'a pas tout
 *            vérifié : typiquement le coût, machine chargée) ;
 *   code 2 — les deux versions n'ont pas pu être bâties (esbuild/git).
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadavg } from 'node:os'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
/** Commit de base de la tranche : la version « avant » sort de là. */
const BASE = process.env.BANC_BASE ?? '2506a9a'

// ═══════════════════════════ 0. LES DEUX VERSIONS ═══════════════════════════

const tmp = mkdtempSync(join(tmpdir(), 'banc-boucle-'))
let AVANT, APRES, APRES_V1
try {
  const src = execFileSync('git', ['show', `${BASE}:src/tessellate.ts`], {
    cwd: RACINE, encoding: 'utf8', maxBuffer: 1 << 24,
  })
  writeFileSync(join(tmp, 'avant.ts'), src)
  const esbuild = await import('esbuild')
  for (const [nom, entree] of [['avant', join(tmp, 'avant.ts')], ['apres', join(RACINE, 'src/tessellate.ts')]]) {
    await esbuild.build({
      entryPoints: [entree], bundle: true, format: 'esm', platform: 'node',
      outfile: join(tmp, `${nom}.mjs`), logLevel: 'warning',
      absWorkingDir: RACINE,
      // La version « avant » est écrite hors du dépôt : sans ce chemin, esbuild
      // ne trouverait pas `perfect-freehand` depuis le dossier temporaire.
      nodePaths: [join(RACINE, 'node_modules')],
    })
  }
  AVANT = await import(join(tmp, 'avant.mjs'))
  APRES = await import(join(tmp, 'apres.mjs'))
  /**
   * LA PORTE `?pression=v1`, EXERCÉE PAR SON VRAI CHEMIN.
   *
   * Le module lit `location.search` UNE fois à son chargement — comme
   * `?legacy=1`. On ne triche donc pas avec un réglage de test : on pose la
   * query, puis on charge une SECONDE instance du même bundle. Deux chemins de
   * fichier différents = deux évaluations, donc deux valeurs de la constante.
   * L'ordre compte : `apres.mjs` a déjà été évalué SANS la query, il reste en v2.
   */
  writeFileSync(join(tmp, 'apres-v1.mjs'), readFileSync(join(tmp, 'apres.mjs')))
  globalThis.location = { search: '?pression=v1' }
  APRES_V1 = await import(join(tmp, 'apres-v1.mjs'))
  delete globalThis.location
} catch (e) {
  console.error('IMPOSSIBLE DE BÂTIR LES DEUX VERSIONS :', e.message)
  process.exit(2)
}

// ═══════════════════════════ 1. L'ENTRÉE ═══════════════════════════

/** Bruit déterministe (mulberry32) : le banc est rejouable au bit. */
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const CX = 400, CY = 400, RLOOP = 110

/**
 * Un O tracé vite. `tour` < 1 laisse la boucle OUVERTE d'un écart connu, ce
 * dont le cas 8 a besoin ; le tremblement est une marche aléatoire filtrée, et
 * la vitesse est modulée parce qu'une main n'est pas un moteur pas à pas.
 */
function boucle(nPts, { bruit = 0.8, seed = 12345, ecartFinal = 0 } = {}) {
  const r = rng(seed)
  const pts = []
  let n1 = 0, n2 = 0
  // L'écart final demandé se traduit en angle manquant sur le dernier point.
  const manque = ecartFinal / RLOOP
  for (let i = 0; i < nPts; i++) {
    const u = i / (nPts - 1)
    const th = (2 * Math.PI - manque) * (u + 0.045 * Math.sin(2 * Math.PI * u * 2))
    n1 = n1 * 0.72 + (r() - 0.5) * 2 * bruit * 0.9
    n2 = n2 * 0.72 + (r() - 0.5) * 2 * bruit * 0.9
    const rad = RLOOP + n1
    pts.push([CX + rad * Math.cos(th) + n2 * 0.3, CY + rad * Math.sin(th) + n2 * 0.3, 0.5])
  }
  return pts
}

/** Un trait OUVERT : un arc franc, qui ne revient jamais près de son départ. */
function arcOuvert(nPts, seed = 777) {
  const r = rng(seed)
  const pts = []
  let n1 = 0
  for (let i = 0; i < nPts; i++) {
    const th = Math.PI * 0.9 * (i / (nPts - 1))
    n1 = n1 * 0.72 + (r() - 0.5) * 1.4
    pts.push([CX + (RLOOP + n1) * Math.cos(th), CY + (RLOOP + n1) * Math.sin(th), 0.5])
  }
  return pts
}

/**
 * Une VIRGULE : un geste bref qui s'incurve et revient vers son départ sans
 * le rejoindre. C'est le faux positif à craindre — pas le petit rond, qui EST
 * une boucle et que le correctif a raison de prendre.
 */
function virgule(nPts = 10) {
  const pts = []
  for (let i = 0; i < nPts; i++) {
    const t = i / (nPts - 1)
    const th = Math.PI * 1.15 * t - Math.PI * 0.1
    pts.push([CX + 11 * Math.cos(th), CY + 11 * Math.sin(th), 0.5])
  }
  return pts
}

/**
 * UN CROCHET QUI TOURNE BEAUCOUP SANS SE REFERMER — la forme qui exerce le
 * facteur d'ANGLE **tout seul, et de près**.
 *
 * ⚠️ ELLE EXISTE PARCE QUE LA VIRGULE NE POUVAIT PAS LE FAIRE (audit du banc,
 * leçon n°123). Sur la virgule, les trois facteurs sont hors de leur plage
 * utile : l'angle à ~4× le plafond, la longueur à ~1,2× — la fenêtre est
 * SATURÉE, donc aucune dégradation d'aucun des deux ne peut y rougir. Un arc
 * SIMPLE ne peut pas s'en sortir : à tangentes de bout proches de 80°, sa
 * longueur ne fait que ~1,08 fois sa corde, alors qu'il en faut 4 pour être à
 * la fois DANS la fenêtre d'écart et hors de la plage saturée de la longueur.
 * Il faut donc tourner BEAUCOUP (~280°) sur un petit rayon : la corde reste
 * courte (le geste revient près de son départ), la longueur devient grande, et
 * les tangentes de bout se retrouvent à ~80° l'une de l'autre — c'est-à-dire
 * juste du bon côté de la rampe d'angle, à quelques degrés du basculement.
 *
 * `degres` est le paramètre BALAYÉ par le cas 6a bis : c'est lui qui donne la
 * marge en degrés au lieu de la supposer.
 */
function crochet(degres, nPts = 90, R = 14) {
  const pts = []
  const D = (degres * Math.PI) / 180
  for (let i = 0; i < nPts; i++) {
    const th = D * (i / (nPts - 1)) - Math.PI * 0.1
    pts.push([CX + R * Math.cos(th), CY + R * Math.sin(th), 0.5])
  }
  return pts
}

/**
 * Cosinus entre les deux tangentes de BOUT, lues sur le geste brut à un
 * échantillon de chaque côté — les mêmes deux vecteurs que `src/tessellate.ts`
 * lit pour son facteur d'angle (`p1 − p0` et `pn − pn−1`). C'est de la
 * géométrie du geste, pas une rampe du modèle : aucune constante n'est
 * recopiée ici. Prémisse : au moins trois points, ce qu'ont toutes les formes
 * de ce fichier.
 */
function cosBouts(p) {
  if (p.length < 3) return NaN
  const v0x = p[1][0] - p[0][0], v0y = p[1][1] - p[0][1]
  const v1x = p[p.length - 1][0] - p[p.length - 2][0], v1y = p[p.length - 1][1] - p[p.length - 2][1]
  return (v0x * v1x + v0y * v1y) / (Math.hypot(v0x, v0y) * Math.hypot(v1x, v1y))
}

/** Écart entre les deux bouts du geste brut — l'autre grandeur d'entrée. */
function ecartBouts(p) {
  return Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1])
}

/** Longueur de la ligne centrale LISSÉE, telle que le modèle la voit. */
function longueurLissee(M, pts, opts) {
  const c = M.centerlineFor(pts, opts)
  let L = 0
  for (let i = 1; i < c.x.length; i++) L += Math.hypot(c.x[i] - c.x[i - 1], c.y[i] - c.y[i - 1])
  return L
}

/** Un petit « o » : court, mais bel et bien refermé. */
function petitRond(nPts = 16, r = 14) {
  const pts = []
  for (let i = 0; i < nPts; i++) {
    const th = 2 * Math.PI * (i / (nPts - 1))
    pts.push([CX + r * Math.cos(th), CY + r * Math.sin(th), 0.5])
  }
  return pts
}

/**
 * FORMES D'ÉCRITURE qui REPASSENT près de leur départ sans rien refermer.
 * C'est la classe que la règle ne doit PAS prendre : au pinceau, dont la
 * fenêtre de fermeture vaut 67 px, un « P » et un hachurage y tombaient tous
 * les deux avant que la continuité de tangente n'entre dans le critère.
 */
const ECRITURES = {
  'P (fût + boucle)': () => {
    const p = []
    for (let i = 0; i < 20; i++) p.push([CX, CY - 60 + i * 6, 0.5])
    for (let i = 1; i <= 20; i++) p.push([CX, CY + 60 - i * 6, 0.5])
    for (let i = 1; i <= 18; i++) { const t = -Math.PI / 2 + (Math.PI * i) / 18; p.push([CX + 22 * Math.cos(t), CY - 38 + 22 * Math.sin(t), 0.5]) }
    return p
  },
  'D (fût + panse)': () => {
    const p = []
    for (let i = 0; i < 24; i++) p.push([CX, CY - 60 + i * 5, 0.5])
    for (let i = 1; i <= 24; i++) { const t = -Math.PI / 2 + (Math.PI * i) / 24; p.push([CX + 40 * Math.cos(t), CY + 60 * Math.sin(t), 0.5]) }
    return p
  },
  'hachurage aller-retour': () => {
    const p = []
    for (let k = 0; k < 6; k++) for (let i = 0; i <= 10; i++) p.push([CX + k * 7, CY + (k % 2 ? 1 : -1) * (i * 8 - 40), 0.5])
    return p
  },
}

/** Pression Wacom plausible : attaque, plateau bruité, relâché. */
function avecPressionStylet(pts, seed = 999) {
  const r = rng(seed)
  const n = pts.length
  let p = 0.35
  return pts.map((q, i) => {
    const u = i / (n - 1)
    const cible = u < 0.12 ? 0.35 + (u / 0.12) * 0.4 : u > 0.9 ? 0.75 - ((u - 0.9) / 0.1) * 0.45 : 0.75
    p += (cible - p) * 0.35 + (r() - 0.5) * 0.05
    return [q[0], q[1], Math.max(0.02, Math.min(1, p))]
  })
}

// ═══════════════════════════ 2. LES BROSSES ═══════════════════════════

const BROSSES = {
  pen:       { nom: 'Stylo ✒︎ (« la plume »)', size: 6,  thinning: 0.6,  pression: true,  streamline: 0.30, taperStart: 0.6, taperEnd: 1.4, tip: 'round' },
  paint:     { nom: 'Pinceau 🖌',              size: 12, thinning: 0.8,  pression: true,  streamline: 0.40, taperStart: 0.8, taperEnd: 2.0, tip: 'round' },
  tech:      { nom: 'Stylo technique ⊙',       size: 5,  thinning: 0.5,  pression: false, streamline: 0.25, taperStart: 0,   taperEnd: 0,   tip: 'round' },
  highlight: { nom: 'Surligneur ▮ (carrée)',   size: 22, thinning: 0.45, pression: true,  streamline: 0.30, taperStart: 0,   taperEnd: 0,   tip: 'flat' },
}

/** Reproduit `brushParams()` puis `makeBrush()` — dynamique et inclinaison neutres. */
function optsFor(b, pointerType, sur = {}) {
  return {
    size: b.size,
    thinning: b.pression ? b.thinning : 0,
    streamline: b.streamline,
    simulatePressure: b.pression ? pointerType !== 'pen' : false,
    taperStart: b.taperStart * b.size,
    taperEnd: b.taperEnd * b.size,
    taperTip: 0,
    tip: b.tip,
    grain: 0,
    ...sur,
  }
}

// ═══════════════════════════ 3. LES INSTRUMENTS ═══════════════════════════

function ecart(v) {
  const m = v.reduce((a, b) => a + b, 0) / v.length
  return { m, s: Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) }
}

/** Cercle des moindres carrés (Kåsa) — cf. le titre du fichier. */
function cercleAjuste(xs, ys) {
  const n = xs.length
  let sx = 0, sy = 0
  for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i] }
  sx /= n; sy /= n
  let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0
  for (let i = 0; i < n; i++) {
    const u = xs[i] - sx, v = ys[i] - sy
    suu += u * u; svv += v * v; suv += u * v
    suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u
  }
  const c1 = (suuu + suvv) / 2, c2 = (svvv + svuu) / 2
  const det = suu * svv - suv * suv
  if (Math.abs(det) < 1e-12) return { cx: sx, cy: sy }
  return { cx: sx + (c1 * svv - c2 * suv) / det, cy: sy + (c2 * suu - c1 * suv) / det }
}

/**
 * Décompose une boucle. `coutureArc` écarte le raccord (départ = arrivée) des
 * écarts-types : c'est un défaut RÉEL mais LOCAL, et le laisser dedans
 * masquerait la question posée, qui porte sur le CORPS de la boucle. Il est
 * mesuré à part, par `filet`.
 */
function juger(M, pts, opts, coutureArc = 30) {
  const c = M.centerlineFor(pts, opts)
  const n = c.x.length
  const L = new Float64Array(n)
  for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(c.x[i] - c.x[i - 1], c.y[i] - c.y[i - 1])
  const tot = L[n - 1]
  const dedans = []
  for (let i = 0; i < n; i++) if (L[i] > coutureArc && tot - L[i] > coutureArc) dedans.push(i)
  const xs = dedans.map((i) => c.x[i]), ys = dedans.map((i) => c.y[i])
  const f = cercleAjuste(xs, ys)
  const D = ecart(xs.map((x, k) => Math.hypot(x - f.cx, ys[k] - f.cy)))
  const R = ecart(dedans.map((i) => c.r[i]))
  const med = [...c.r].sort((a, b) => a - b)[Math.floor(n / 2)]
  let fil = 0
  for (let i = 1; i < n; i++) if ((c.r[i] + c.r[i - 1]) / 2 < 0.4 * med) fil += L[i] - L[i - 1]
  return {
    sChemin: D.s, larg: 2 * R.m, ondul: (D.s / (2 * R.m)) * 100,
    puls: (R.s / R.m) * 100, filet: (fil / tot) * 100, rMoy: R.m, sub: n,
  }
}

/** Empreinte de la géométrie complète, pour les comparaisons AU BIT. */
function empreinte(M, pts, opts) {
  const g = M.tessellateStroke(pts, opts)
  const p = Array.from(g.positions.subarray(0, g.vertexCount * 2))
  const idx = Array.from(g.indices.subarray(0, g.indexCount))
  return { n: g.vertexCount, i: g.indexCount, cle: p.join(',') + '|' + idx.join(',') }
}
function bitIdentique(a, b) { return a.n === b.n && a.i === b.i && a.cle === b.cle }

// ═══════════════════════════ 4. LE RAPPORT ═══════════════════════════

let echecs = 0
let nonJoues = 0
const CAS = []
/**
 * UN CAS, SA MESURE, ET SA LECTURE — trois choses, et la troisième ne survit
 * PAS à un échec.
 *
 * `detail` est soit une chaîne (une mesure nue), soit `{ mesure, lecture }` :
 * la MESURE est ce que l'instrument a lu (des chiffres, une signature brosse
 * par brosse) et s'imprime dans les deux états ; la LECTURE est la phrase qui
 * INTERPRÈTE le cas vert (« ce qui la protège est… », « la tranche ne touche
 * pas… ») et ne s'imprime QUE si le cas est vert.
 *
 * ⚠️ POURQUOI CETTE SÉPARATION — sans elle, `detail` partait tel quel sous la
 * croix, et le rapport d'un cas ROUGE affirmait à Reda le contraire de son
 * propre verdict : « ✗ ÉCHEC 6d′ … à r = 3 le fuseau est INTACT (géométrie
 * identique à l'avant, au bit) », alors que c'est exactement ce que l'échec
 * venait de démentir. C'est le motif n°116 (une phrase survit au fait qu'elle
 * décrivait) à l'échelle d'une exécution : au rouge, on rend les chiffres et on
 * se tait sur ce qu'ils voulaient dire.
 */
function cas(nom, ok, detail) {
  const mesure = typeof detail === 'string' ? detail : detail.mesure
  const lecture = typeof detail === 'string' ? '' : detail.lecture
  CAS.push({ nom, ok, detail: mesure })
  if (!ok) echecs++
  const corps = ok
    ? mesure + (lecture === '' ? '' : ' ' + lecture)
    : mesure + (lecture === '' ? '' : '\n        (la lecture de ce cas décrit son état VERT : non imprimée sous un échec)')
  console.log(`${ok ? '  ✓' : '  ✗ ÉCHEC'}  ${nom}\n        ${corps}`)
}
/**
 * TROISIÈME ÉTAT — « pas joué » n'est ni vert ni rouge.
 *
 * Un cas dépendant de la charge machine qui se rendrait VERT quand il n'a rien
 * pu mesurer ferait lire « tout est validé » à un rapport qui ne l'a pas
 * validé. C'est la même faute que les deux cas de ce banc qui étaient verts en
 * ne prouvant rien, et elle est pire ici : elle porte sur le seul chiffre que
 * personne ne peut recalculer après coup.
 */
function casNonJoue(nom, raison) {
  CAS.push({ nom, ok: null, detail: raison })
  nonJoues++
  console.log(`  ⊘ NON JOUÉ  ${nom}\n        ${raison}`)
}
function titre(t) { console.log(`\n${'═'.repeat(79)}\n${t}\n${'═'.repeat(79)}`) }

console.log(`BANC DE LA BOUCLE RONDE — base « avant » = ${BASE}`)
console.log(`load average : ${loadavg().map((v) => v.toFixed(2)).join(' / ')}`)
console.log('(les cas géométriques sont déterministes ; seul le cas COÛT dépend de la charge)')

// ═══════════════════════════ PRÉMISSES ═══════════════════════════
// Un banc qui appelle le module ne prouve pas le câblage de l'application.
// Ces quatre gardes relisent les fichiers que le banc SUPPOSE, et le rendent
// rouge si l'un d'eux a bougé — sans quoi il mesurerait une fiction en vert.

titre('PRÉMISSES — ce que le banc suppose du reste de l\'application')

const toolsSrc = readFileSync(join(RACINE, 'src/tools.ts'), 'utf8')
const mainSrc = readFileSync(join(RACINE, 'src/main.ts'), 'utf8')
const tessSrc = readFileSync(join(RACINE, 'src/tessellate.ts'), 'utf8')

{
  const manquants = []
  for (const [cle, b] of Object.entries(BROSSES)) {
    const re = new RegExp(`${cle}:\\s*\\{[^}]*size:\\s*${b.size}[^}]*thinning:\\s*${b.thinning}[^}]*defPressure:\\s*${b.pression}[^}]*defStreamline:\\s*${b.streamline}[^}]*taperStart:\\s*${b.taperStart}[^}]*taperEnd:\\s*${b.taperEnd}`)
    const reDef = new RegExp(`${cle}:\\s*\\{[^}]*min:[^}]*def:\\s*${b.size}[^}]*thinning:\\s*${b.thinning}[^}]*defPressure:\\s*${b.pression}[^}]*defStreamline:\\s*${b.defStreamline ?? b.streamline}[^}]*taperStart:\\s*${b.taperStart}[^}]*taperEnd:\\s*${b.taperEnd}`)
    if (!re.test(toolsSrc) && !reDef.test(toolsSrc)) manquants.push(cle)
  }
  cas('P1 — les réglages d\'usine des 4 brosses sont ceux de la table du banc',
    manquants.length === 0,
    manquants.length === 0 ? 'src/tools.ts `BRUSHES` concorde sur size/thinning/pression/streamline/fuseaux'
      : `DÉRIVE sur : ${manquants.join(', ')} — la table du banc ne décrit plus le produit`)
}

{
  const branche = /simulatePressure:\s*dyn\s*\?\s*false\s*:\s*p\.pressureOn\s*\?\s*pointerType\s*!==\s*'pen'\s*:\s*false/.test(mainSrc)
  cas('P2 — `simulatePressure` est bien branché sur le TYPE DE POINTEUR', branche, {
    mesure: `motif \`simulatePressure: dyn ? false : p.pressureOn ? pointerType !== 'pen'\` ${branche ? 'PRÉSENT' : 'ABSENT'} dans src/main.ts`,
    lecture: '`makeBrush` : stylet ⇒ pression réelle, souris/doigt ⇒ simulée. '
      + 'Si ça change, les cas 1/2/7 mesurent un chemin que personne n\'emprunte.',
  })
}

{
  const lu = /const coalesced = e\.getCoalescedEvents/.test(mainSrc)
  cas('P3 — l\'ingestion lit `getCoalescedEvents`', lu, {
    mesure: `motif \`const coalesced = e.getCoalescedEvents\` ${lu ? 'PRÉSENT' : 'ABSENT'} dans src/main.ts`,
    lecture: 'Le pas entre deux points de trait est donc celui du PÉRIPHÉRIQUE (~100-125 Hz '
      + 'à la souris) et non celui de la frame — c\'est de là que sort le pas de référence.',
  })
}

const PAS_REF = Number((tessSrc.match(/const PAS_REFERENCE = (\d+(?:\.\d+)?)/) ?? [])[1])
cas('P4 — le pas de référence est lisible et vaut ce que le banc annonce',
  Number.isFinite(PAS_REF),
  Number.isFinite(PAS_REF) ? `src/tessellate.ts PAS_REFERENCE = ${PAS_REF} px`
    : 'PAS_REFERENCE introuvable dans src/tessellate.ts')

{
  // GARDE DE COMPLICITÉ : si les deux bundles rendaient la même chose, tous les
  // « avant/après » du banc seraient des tautologies vertes.
  const o = optsFor(BROSSES.pen, 'mouse')
  const p = boucle(42)
  const differe = !bitIdentique(empreinte(AVANT, p, o), empreinte(APRES, p, o))
  cas('P5 — les deux versions DIFFÈRENT bien sur le cas de tête',
    differe,
    differe ? 'le bundle « après » n\'est pas une copie du « avant » : les comparaisons ont un sens'
      : 'les deux bundles rendent la MÊME géométrie — le banc ne prouverait rien')
}

// ═══════════════════════════ CAS 1 ═══════════════════════════

titre('CAS 1 — LA DEMANDE : la boucle à la souris est-elle ronde ?')
console.log('  brosse                     |  ondulation avant → après  |  largeur avant → après')
console.log('  ---------------------------|----------------------------|-----------------------')
let ondulPlumeApres = Infinity, ondulCarree = Infinity
for (const [cle, b] of Object.entries(BROSSES)) {
  const o = optsFor(b, 'mouse')
  const p = boucle(42)
  const av = juger(AVANT, p, o), ap = juger(APRES, p, o)
  if (cle === 'pen') ondulPlumeApres = ap.ondul
  if (cle === 'highlight') ondulCarree = ap.ondul
  console.log(`  ${b.nom.padEnd(27)}|  ${(av.ondul.toFixed(1) + ' %').padStart(8)} → ${(ap.ondul.toFixed(1) + ' %').padStart(8)}       |  ${av.larg.toFixed(2).padStart(6)} → ${ap.larg.toFixed(2).padStart(6)} px`)
}
/**
 * 0 — LE POINT POSÉ NE JETTE PAS. Le geste le plus banal de Reda : au
 * pointerdown, le ticker tessellise UN point (main.ts livePoints = [ingerer])
 * sans catch. La garde adverse a prouvé qu'une version de cette tranche y
 * levait un TypeError (lectures de voisins AVANT leur garde, garde comptant
 * les points LISSÉS au lieu des BRUTS) pour toute brosse à fuseau — 11 des 16.
 * Aucun des autres cas ne tessellise moins de 18 points : celui-ci ferme la
 * porte, et compare AU BIT au rendu attendu : 47 sommets, 120 index pour la
 * plume d'usine — trois disques, les deux bouts pincés et le CORPS posé au
 * plateau (constat A28 : un tap laisse une touche), et une touche large de la
 * taille de la brosse. Avant A28 l'attendu était 30/78 : deux disques de
 * 0,05 px, c'est-à-dire le tap INVISIBLE que ce cas figeait sans le savoir.
 */
{
  const o = { size: 6, thinning: 0.6, streamline: 0.3, simulatePressure: true, taperStart: 3.6, taperEnd: 8.4, detail: 1 }
  let g = null
  let jette = ''
  try { g = APRES.tessellateStroke([[400, 300, 0.5]], o) } catch (e) { jette = `${e.constructor.name}: ${e.message}` }
  let largeur = 0
  if (g !== null) {
    let x0 = Infinity, x1 = -Infinity
    for (let i = 0; i < g.vertexCount; i++) {
      x0 = Math.min(x0, g.positions[2 * i])
      x1 = Math.max(x1, g.positions[2 * i])
    }
    largeur = x1 - x0
  }
  cas('0 — un POINT POSÉ (1 point, brosse à fuseau) se tessellise sans jeter, et laisse une touche',
    jette === '' && g !== null && g.vertexCount === 47 && g.indexCount === 120 && largeur >= 0.5 * o.size,
    jette !== '' ? `JETTE — ${jette}` : `${g.vertexCount} sommets, ${g.indexCount} index, ${largeur.toFixed(2)} px de large (attendu 47/120, ≥ ${0.5 * o.size} px)`)
}

cas('1 — la plume descend sous 12 % d\'ondulation', ondulPlumeApres < 12, {
  mesure: `plume ${ondulPlumeApres.toFixed(1)} % (cible < 12 %) · pointe carrée ${ondulCarree.toFixed(1)} %`,
  lecture: '— le serpentin de main est le MÊME pour toutes les brosses, seule change la largeur qui l\'affiche',
})

// ═══════════════════════════ CAS 2 ═══════════════════════════

titre('CAS 2 — L\'INVARIANT DU PAS DE RÉFÉRENCE : « la taille affichée est la taille rendue »')
console.log(`  À un pas de ${(PAS_REF / 2).toFixed(1)} px/point (la moitié du pas de référence), la pression`)
console.log('  simulée converge vers 1/2, donc le rayon vaut size/2 sur TOUTE brosse.')
console.log('  brosse                     | r nominal | r avant | r après | après / nominal')
{
  // Un trait rectiligne long, à pas constant EXACTEMENT égal à la moitié du pas
  // de référence : c'est le régime que la constante définit.
  const pas = PAS_REF / 2
  const droit = []
  for (let i = 0; i < 120; i++) droit.push([100 + i * pas, 300, 0.5])
  let pire = 0
  for (const [, b] of Object.entries(BROSSES)) {
    if (!b.pression) continue
    const o = optsFor(b, 'mouse', { taperStart: 0, taperEnd: 0 })
    const rn = b.size / 2
    const rA = Array.from(AVANT.bakeRadius(droit, o)).filter((_, k) => k % 3 === 2)
    const rB = Array.from(APRES.bakeRadius(droit, o)).filter((_, k) => k % 3 === 2)
    // Régime établi : on lit la seconde moitié du trait.
    const moy = (t) => { const q = t.slice(Math.floor(t.length / 2)); return q.reduce((a, c) => a + c, 0) / q.length }
    const mA = moy(rA), mB = moy(rB)
    const ratio = mB / rn
    pire = Math.max(pire, Math.abs(ratio - 1))
    console.log(`  ${b.nom.padEnd(27)}| ${rn.toFixed(2).padStart(9)} | ${mA.toFixed(2).padStart(7)} | ${mB.toFixed(2).padStart(7)} | ${(ratio * 100).toFixed(1).padStart(14)} %`)
  }
  cas('2 — au pas de référence, chaque brosse rend sa taille nominale à ±5 %', pire < 0.05, {
    mesure: `écart maximal ${(pire * 100).toFixed(1)} % (seuil 5 %)`,
    lecture: '— c\'est l\'invariant qui SOURCE la constante : une même main donne la même '
      + 'expression sur toutes les brosses',
  })
}

// ═══════════════════════════ CAS 3 ═══════════════════════════

titre('CAS 3 — CONTRE-PREUVE : le STYLET et le trait OUVERT ne bougent pas d\'un bit')
{
  // simulatePressure = false ⇒ le correctif n°1 est hors circuit ;
  // trait ouvert ⇒ le correctif n°2 est hors circuit. Les deux à la fois.
  const pts = avecPressionStylet(arcOuvert(60))
  let tousIdentiques = true
  const details = []
  for (const [, b] of Object.entries(BROSSES)) {
    const o = optsFor(b, 'pen')
    const id = bitIdentique(empreinte(AVANT, pts, o), empreinte(APRES, pts, o))
    if (!id) tousIdentiques = false
    details.push(`${b.nom.split(' ')[0]}${id ? '=' : '≠'}`)
  }
  cas('3 — au stylet, sur un arc ouvert, la géométrie est IDENTIQUE AU BIT', tousIdentiques, {
    mesure: `${details.join(' ')} — sommets et index comparés sur les 4 brosses`,
    lecture: '(inchangés) : la tranche ne touche ni la pression réelle ni les traits qui ne se referment pas.',
  })
}

// ═══════════════════════════ CAS 4 ═══════════════════════════

titre('CAS 4 — LE RACCORD DU O : le fuseau ne doit plus manger la fermeture')
console.log('  « filet » = part du tour où le trait fait moins de 40 % de sa largeur médiane.')
console.log('  Pression PLATE : la seule source d\'amincissement est alors le fuseau, ce qui est')
console.log('  le sujet. Le relâché de fin d\'un vrai stylet amincit aussi — mais parce que la')
console.log('  main a levé la pointe, et ça, ça doit rester (mesuré à part, plus bas).')
console.log('  brosse                     | pointeur | filet avant | filet après')
{
  let pireApres = 0
  const plat = (pts) => pts.map((q) => [q[0], q[1], 0.75])
  for (const [cle, b] of Object.entries(BROSSES)) {
    if (b.taperStart === 0 && b.taperEnd === 0) continue
    for (const ptr of ['mouse', 'pen']) {
      const p = ptr === 'pen' ? plat(boucle(42)) : boucle(42)
      const o = optsFor(b, ptr)
      const av = juger(AVANT, p, o), ap = juger(APRES, p, o)
      console.log(`  ${b.nom.padEnd(27)}| ${ptr.padEnd(8)} | ${(av.filet.toFixed(1) + ' %').padStart(11)} | ${(ap.filet.toFixed(1) + ' %').padStart(11)}`)
      pireApres = Math.max(pireApres, ap.filet)
    }
  }
  cas('4a — le filet des brosses à fuseau tombe sous 1 % du tour', pireApres < 1, {
    mesure: `pire cas après = ${pireApres.toFixed(2)} % (seuil 1 %)`,
    lecture: '· les brosses SANS fuseau (technique, surligneur) étaient déjà à 0 et le restent, '
      + 'elles ne figurent donc pas au tableau.',
  })

  // Le résidu du VRAI stylet, qui n'est PAS un défaut : la main a levé la pointe.
  // Le « filet » (seuil à 40 %) est trop grossier pour le voir ; on lit donc
  // directement le rayon du dernier point contre la médiane du tracé.
  {
    const o = optsFor(BROSSES.pen, 'pen')
    const c = APRES.centerlineFor(avecPressionStylet(boucle(42)), o)
    const med = [...c.r].sort((a, b) => a - b)[Math.floor(c.r.length / 2)]
    const bout = c.r[c.r.length - 1]
    cas('4b — au stylet, le relâché de fin amincit toujours, et c\'est VOULU', bout < med, {
      mesure: `rayon du dernier point ${bout.toFixed(2)} px contre ${med.toFixed(2)} px de médiane `
        + `(${((bout / med - 1) * 100).toFixed(0)} %)`,
      lecture: '— ce n\'est pas le fuseau, c\'est la main qui lève la pointe : la tranche ne touche '
        + 'pas à la pression réelle (cas 3), et ce résidu-là doit rester.',
    })
  }
}

// ═══════════════════════════ CAS 5 ═══════════════════════════

titre('CAS 5 — POLARITÉ (leçon n°117) : le correctif n°2 SEUL, isolé du n°1')
{
  // Pression coupée ⇒ seul le correctif n°2 peut agir. On veut qu'il agisse
  // sur la boucle et RIEN QUE sur elle.
  const oPlume = optsFor(BROSSES.pen, 'pen', { thinning: 0, simulatePressure: false })
  const ouvert = arcOuvert(60)
  const eOuvA = empreinte(AVANT, ouvert, oPlume), eOuvB = empreinte(APRES, ouvert, oPlume)
  const idOuvert = bitIdentique(eOuvA, eOuvB)
  const fermee = boucle(42)
  const eFerA = empreinte(AVANT, fermee, oPlume), eFerB = empreinte(APRES, fermee, oPlume)
  const idFerme = bitIdentique(eFerA, eFerB)
  cas('5a — trait OUVERT : bit-identique (le fuseau est intact)', idOuvert, {
    mesure: `arc ouvert : avant ${eOuvA.n} sommets/${eOuvA.i} index, après ${eOuvB.n}/${eOuvB.i} — `
      + `géométrie ${idOuvert ? 'identique' : 'DIFFÉRENTE'} au bit`,
    lecture: '; un arc de 0,9 π qui ne revient pas près de son départ garde ses deux fuseaux à l\'octet',
  })
  cas('5b — trait FERMÉ : la géométrie CHANGE (le correctif mord bien)', !idFerme, {
    mesure: `boucle : avant ${eFerA.n} sommets/${eFerA.i} index, après ${eFerB.n}/${eFerB.i} — `
      + `géométrie ${idFerme ? 'IDENTIQUE' : 'différente'} au bit`,
    lecture: '; sans ce témoin, le cas 5a serait vert même si le bloc entier était mort',
  })
}

// ═══════════════════════════ CAS 6 ═══════════════════════════

titre('CAS 6 — FAUX POSITIF : une virgule garde son fuseau, un petit « o » non')
{
  const o = optsFor(BROSSES.pen, 'pen', { thinning: 0, simulatePressure: false })
  const v = virgule()
  const idV = bitIdentique(empreinte(AVANT, v, o), empreinte(APRES, v, o))
  const seuilV = (BROSSES.pen.taperStart + BROSSES.pen.taperEnd) * BROSSES.pen.size
  const ecartV = ecartBouts(v)
  const longV = longueurLissee(APRES, v, o)
  const cosV = cosBouts(v)
  /**
   * ⚠️ CE CAS A ÉTÉ REPRIS APRÈS AUDIT, SUR LES DEUX MOITIÉS. Il affirmait :
   * « ce qui la protège est le facteur de LONGUEUR : 36 px de tracé pour un
   * seuil de 12 px ; sans lui, tout geste bref qui s'incurve perdrait son
   * fuseau. » Les deux moitiés étaient fausses par arithmétique — la virgule
   * revient sur elle-même (cos ≈ −1), c'est donc l'ANGLE qui la protège, et
   * retirer la longueur du max la laisse intacte. Pire, les deux facteurs sont
   * ÉCRÊTÉS au plafond sur cette forme : le cas ne peut détecter la dégradation
   * ni de l'un ni de l'autre (fenêtre saturée, leçon n°123).
   *
   * Il ne dit donc plus POURQUOI : il imprime les trois grandeurs d'entrée
   * mesurées (écart des bouts, longueur lissée, cosinus des tangentes brutes)
   * et laisse la falsifiabilité au cas 6a bis, qui est bâti pour ça.
   */
  cas('6a — une virgule (brève, incurvée, NON refermée) est intacte au bit', idV, {
    mesure: `écart des bouts ${ecartV.toFixed(1)} px (fenêtre ${(2 * seuilV).toFixed(0)} px, donc le cas `
      + `n'est pas vide) · longueur lissée ${longV.toFixed(0)} px · cos des tangentes ${cosV.toFixed(4)}`,
    lecture: '— la virgule REVIENT sur elle-même, elle est donc protégée par la tangente. '
      + '⚠️ Ce cas ne peut PAS détecter une dégradation : sur cette forme, angle et longueur '
      + 'sont tous deux au-delà de leur plafond (fenêtre saturée). C\'est 6a bis qui mord.',
  })

  /**
   * 6a bis — LA MÊME PROMESSE, MAIS FALSIFIABLE : une forme protégée par le
   * facteur d'ANGLE **seul**, et de peu. On balaie l'angle balayé du crochet et
   * l'on mesure OÙ la géométrie bascule ; la forme du cas est prise quelques
   * degrés avant ce basculement. La marge est donc MESURÉE en degrés à chaque
   * exécution, pas supposée — et si le mécanisme d'angle est affaibli, la forme
   * du cas passe de l'autre côté et ce cas ROUGIT.
   */
  const DEG_CAS = 282
  const cr = crochet(DEG_CAS)
  const idC = bitIdentique(empreinte(AVANT, cr, o), empreinte(APRES, cr, o))
  let bascule = null
  for (let d = DEG_CAS + 1; d <= 320; d++) {
    if (!bitIdentique(empreinte(AVANT, crochet(d), o), empreinte(APRES, crochet(d), o))) { bascule = d; break }
  }
  const ecartC = ecartBouts(cr)
  const longC = longueurLissee(APRES, cr, o)
  cas('6a bis — un crochet protégé par la TANGENTE SEULE, fenêtre NON saturée, est intact au bit',
    idC && bascule !== null && bascule - DEG_CAS <= 20, {
      mesure: `crochet de ${DEG_CAS}° : écart des bouts ${ecartC.toFixed(1)} px (fenêtre ${(2 * seuilV).toFixed(0)} px) `
        + `· longueur lissée ${longC.toFixed(0)} px (soit ${(longC / (4 * seuilV)).toFixed(2)} × la plage `
        + `où la longueur protège) · cos des tangentes ${cosBouts(cr).toFixed(3)} · géométrie `
        + `${idC ? 'identique' : 'DIFFÉRENTE'} au bit · bascule mesurée à `
        + `${bascule === null ? 'JAMAIS ≤ 320°' : bascule + '° (marge ' + (bascule - DEG_CAS) + '°)'}`,
      lecture: '— ni l\'écart ni la longueur ne peuvent le sauver ici (tous deux hors de leur '
        + 'plage protectrice) : seule la tangente le tient, et à quelques degrés près. Un '
        + 'facteur d\'angle affaibli fait donc tomber ce cas, ce que la virgule ne saurait voir.',
    })

  const r = petitRond()
  const eRA = empreinte(AVANT, r, o), eRB = empreinte(APRES, r, o)
  const idR = bitIdentique(eRA, eRB)
  cas('6b — un petit « o » de 14 px de rayon EST pris pour une boucle', !idR, {
    mesure: `petit rond : écart des bouts ${ecartBouts(r).toFixed(1)} px · cos des tangentes `
      + `${cosBouts(r).toFixed(3)} · avant ${eRA.n} sommets/${eRA.i} index, après ${eRB.n}/${eRB.i} — `
      + `géométrie ${idR ? 'IDENTIQUE' : 'différente'} au bit`,
    lecture: '; c\'est le comportement voulu : un rond reste un rond, sa fermeture se voit autant '
      + 'qu\'un grand. La règle ne dit pas « est-ce un cercle » mais « les deux zones '
      + 'amincies se touchent-elles » — ce qui est le défaut lui-même.',
  })
}

// ═══════════════════════════ CAS 6ter ═══════════════════════════

titre('CAS 6c — L\'ÉCRITURE : ce qui repasse près de son départ garde ses fuseaux')
console.log('  Testé au PINCEAU, dont la fenêtre de fermeture est la plus large (67 px) :')
console.log('  c\'est là que le risque de portée est réel.')
{
  const o = optsFor(BROSSES.paint, 'pen', { thinning: 0, simulatePressure: false })
  const seuilP = (BROSSES.paint.taperStart + BROSSES.paint.taperEnd) * BROSSES.paint.size
  console.log(`  fenêtre du pinceau : ${(2 * seuilP).toFixed(0)} px d'écart entre les bouts.`)
  console.log('  forme                  | écart bouts | dans la fenêtre ? | cos tangentes | intact ?')
  let tous = true
  let porteuses = 0
  for (const [nom, f] of Object.entries(ECRITURES)) {
    const p = f()
    const ec = ecartBouts(p)
    const dedans = ec < 2 * seuilP
    const cos = cosBouts(p)
    const id = bitIdentique(empreinte(AVANT, p, o), empreinte(APRES, p, o))
    // Seules les formes qui ENTRENT dans la fenêtre exercent la tangente : une
    // forme dont les bouts sont trop éloignés sort avant, et serait verte quoi
    // qu'il arrive — un cas vide de plus (c'était le cas du « D », écart 120 px).
    if (dedans) { porteuses++; if (!id) tous = false }
    console.log(`  ${nom.padEnd(23)}| ${ec.toFixed(0).padStart(11)} | ${(dedans ? 'OUI (porteuse)' : 'non (hors sujet)').padStart(17)} | ${cos.toFixed(3).padStart(13)} | ${id ? 'oui' : 'NON'}`)
  }
  cas('6c — les formes d\'écriture QUI ENTRENT dans la fenêtre restent intactes au bit',
    tous && porteuses >= 2, {
      mesure: `${porteuses} forme(s) porteuse(s) sur ${Object.keys(ECRITURES).length}, `
        + `${tous ? 'toutes intactes' : 'AU MOINS UNE ENTAMÉE'} au bit (colonne « intact ? » ci-dessus)`,
      lecture: '— c\'est la continuité de TANGENTE qui les sauve, la distance seule les aurait '
        + 'prises. Le compte de porteuses est asséré : sans lui, des formes toutes hors fenêtre '
        + 'rendraient ce cas vert sans rien exercer.',
    })
}

// ═══════════════════════════ CAS 6d ═══════════════════════════

titre('CAS 6d — CONTINUITÉ : deux gestes voisins doivent rendre deux images voisines')
console.log('  On ne peut pas épingler UNE falaise et la déclarer morte : il faut BALAYER.')
console.log('  Grandeur : l\'encre totale du tracé (∑ rayon × longueur), normalisée par la')
console.log('  taille du rond — invariante d\'échelle, donc un saut y est un vrai saut.')
{
  const o = optsFor(BROSSES.pen, 'pen', { thinning: 0, simulatePressure: false })
  const encre = (M, pts) => {
    const c = M.centerlineFor(pts, o)
    let s2 = 0
    for (let i = 1; i < c.x.length; i++) s2 += c.r[i] * Math.hypot(c.x[i] - c.x[i - 1], c.y[i] - c.y[i - 1])
    return s2
  }
  const rond = (rad, n = 90) => {
    const p = []
    for (let i = 0; i < n; i++) { const t = (2 * Math.PI * i) / (n - 1); p.push([CX + rad * Math.cos(t), CY + rad * Math.sin(t), 0.5]) }
    return p
  }

  // ── BALAYAGE SPATIAL : 740 rayons de 3 à 40 px, par pas de 0,05 ──────────
  const balayer = (M) => {
    let pireRel = 0, ouR = 0, prec = null, mn = Infinity, mx = -Infinity
    for (let r = 3; r <= 40.0001; r += 0.05) {
      const e = encre(M, rond(r)) / r
      mn = Math.min(mn, e); mx = Math.max(mx, e)
      if (prec !== null) {
        const rel = Math.abs(e - prec) / prec * 100
        if (rel > pireRel) { pireRel = rel; ouR = r }
      }
      prec = e
    }
    return { pireRel, ouR, course: (mx - mn) / mn * 100 }
  }
  const bAv = balayer(AVANT), bAp = balayer(APRES)
  console.log(`  avant : pire saut relatif ${bAv.pireRel.toFixed(3)} % (à r ≈ ${bAv.ouR.toFixed(2)}) · amplitude ${bAv.course.toFixed(1)} %`)
  console.log(`  après : pire saut relatif ${bAp.pireRel.toFixed(3)} % (à r ≈ ${bAp.ouR.toFixed(2)}) · amplitude ${bAp.course.toFixed(1)} %`)

  /**
   * GARDE DE COMPLICITÉ — celle-ci a été ANNONCÉE avant d'exister, et la garde
   * adverse l'a relevé. La voici : si le bloc de fermeture était mort, le
   * balayage rendrait exactement la courbe de l'avant et le cas suivant serait
   * vert en ne prouvant rien. On exige donc que les deux courbes DIFFÈRENT
   * quelque part, et de beaucoup.
   */
  const sansFuseau = { ...o, taperStart: 0, taperEnd: 0 }
  const petit = rond(3), grand = rond(40)
  const intactEnPetit = bitIdentique(empreinte(AVANT, petit, o), empreinte(APRES, petit, o))
  const effaceEnGrand = bitIdentique(empreinte(APRES, grand, o), empreinte(AVANT, grand, sansFuseau))
  cas('6d\u2032 — le balayage TRAVERSE les deux régimes, prouvé au bit',
    intactEnPetit && effaceEnGrand, {
      mesure: `r = 3 : fuseau ${intactEnPetit ? 'INTACT' : 'DÉJÀ ENTAMÉ'} (comparé au bit à l'avant) · `
        + `r = 40 : fuseau ${effaceEnGrand ? 'EFFACÉ' : 'ENCORE PRÉSENT'} (comparé au bit à un tracé sans fuseau)`,
      lecture: '— le balayage passe donc bien de l\'un à l\'autre, et le cas 6d ne mesure pas la '
        + 'continuité d\'un bloc mort. Une simple borne sur l\'écart des deux courbes aurait été '
        + 'un chiffre arbitraire ; ceci est une preuve.',
    })

  cas('6d — aucune falaise sur 740 rayons : le pire saut reste sous 1 %', bAp.pireRel < 1, {
    mesure: `pire saut ${bAp.pireRel.toFixed(3)} % (à r ≈ ${bAp.ouR.toFixed(2)}, seuil 1 %) pour un pas `
      + `de rayon de 0,05 px, contre ${bAv.pireRel.toFixed(3)} % avant`,
    lecture: '. La version qu\'a bloquée la garde adverse portait un prédicat franc sur la '
      + 'longueur : deux ronds voisins (rayon 7,6 et 7,7) y rendaient l\'un ses deux fuseaux, '
      + 'l\'autre aucun. Un balayage le trouve où un cas épinglé ne verrait que le point qu\'on '
      + 'a choisi de regarder.',
  })

  // ── BALAYAGE TEMPOREL : le rond tracé point par point, comme le trait vif ──
  console.log('  Et le même rond tracé POINT PAR POINT, comme le fait le trait en cours.')
  console.log('  Sonde : le rayon du DERNIER point, en % du rayon nominal — c\'est exactement')
  console.log('  la grandeur qui sautait (0,05 → 3,00 px) avant que le fondu ne porte sur la')
  console.log('  profondeur du fuseau. Bornée dans [0,1], donc un écart y est lisible.')
  const boutRelatif = (M, pts) => {
    const c = M.centerlineFor(pts, o)
    return c.r[c.r.length - 1] / (BROSSES.pen.size / 2) * 100
  }
  const parFrames = (M, rad) => {
    const plein = rond(rad)
    let pire = 0, ouK = 0, prec = null
    // On démarre à 20 points : en deçà, les fuseaux GRANDISSENT encore avec
    // `min(taper, total × 0,4)` et le tracé fait de gros sauts PRÉEXISTANTS,
    // identiques aux deux versions. Les y laisser noierait le signal — la
    // première version de ce cas rendait 2 807 % et passait sans rien voir.
    for (let k = 20; k <= plein.length; k++) {
      const e = boutRelatif(M, plein.slice(0, k))
      if (prec !== null) {
        const d = Math.abs(e - prec)
        if (d > pire) { pire = d; ouK = k }
      }
      prec = e
    }
    return { pire, ouK }
  }
  let pireApres = 0, pireAvant = 0
  for (const rad of [8, 15, 25]) {
    const tAv = parFrames(AVANT, rad), tAp = parFrames(APRES, rad)
    pireAvant = Math.max(pireAvant, tAv.pire); pireApres = Math.max(pireApres, tAp.pire)
    console.log(`  rond r=${String(rad).padStart(2)} : pire saut du bout entre 2 frames — avant ${tAv.pire.toFixed(1)} pts · après ${tAp.pire.toFixed(1)} pts (au point ${tAp.ouK}/90)`)
  }
  cas('6e — au trait vif, le bout ne saute pas de plus de 25 points de pourcentage',
    pireApres < 25, {
      mesure: `pire saut ${pireApres.toFixed(1)} points de % du rayon nominal, seuil 25 (avant : ${pireAvant.toFixed(1)})`,
      lecture: '. ⚠️ CE QUI RESTE N\'EST PAS UN DÉFAUT MAIS UNE QUESTION DE GATE : le fuseau de queue '
    + 's\'aplatit quand la boucle se referme, sous la pointe, et à vitesse réelle la main '
    + 'traverse la fenêtre de fondu en un ou deux échantillons. Est-ce que ça se lit comme '
    + '« la boucle se ferme » ou comme un clignotement ? Reda seul peut le dire.',
    })
}

// ═══════════════════════════ CAS 7 ═══════════════════════════

titre('CAS 7 — LES TRAITS DÉJÀ RANGÉS (leçon n°59) — ce que la tranche leur fait')
console.log('  `addStroke` range les points BRUTS (x, y, pression) : la récurrence de pression')
console.log('  simulée est REJOUÉE à chaque re-tessellage. Un trait déjà posé n\'est donc PAS figé.')
console.log('  brosse                     | r avant | r après | variation')
{
  let pire = 0
  for (const [, b] of Object.entries(BROSSES)) {
    if (!b.pression) continue
    // Un trait tel qu'il est RANGÉ : Float32Array de triplets.
    const src = boucle(42)
    const range = new Float32Array(src.length * 3)
    for (let i = 0; i < src.length; i++) {
      range[i * 3] = src[i][0]; range[i * 3 + 1] = src[i][1]; range[i * 3 + 2] = src[i][2]
    }
    const o = optsFor(b, 'mouse')
    const rA = juger(AVANT, range, o), rB = juger(APRES, range, o)
    const varia = (rB.rMoy / rA.rMoy - 1) * 100
    pire = Math.max(pire, Math.abs(varia))
    console.log(`  ${b.nom.padEnd(27)}| ${rA.rMoy.toFixed(2).padStart(7)} | ${rB.rMoy.toFixed(2).padStart(7)} | ${(varia > 0 ? '+' : '') + varia.toFixed(0)} %`)
  }
  // Ce cas n'a PAS de borne : il RAPPORTE. La question « faut-il figer les
  // traits anciens ? » appartient au gate de Reda, pas à ce fichier.
  cas('7 — l\'ampleur de l\'effet rétroactif est MESURÉE (finie, non nulle)',
    // Pas un littéral `true` (parqué de la garde) : la table est informative,
    // mais sa PRÉMISSE s'asserte — l'effet rétroactif existe et l'instrument
    // l'a vu. Un `pire` à 0 ou NaN dirait « la sonde n'a rien mesuré ».
    Number.isFinite(pire) && pire > 0, {
      mesure: `variation maximale mesurée ${Number.isFinite(pire) ? pire.toFixed(0) + ' %' : 'NON FINIE'} `
        + '(la sonde exige une variation FINIE et NON NULLE)',
      lecture: '— les traits souris déjà posés s\'épaississent d\'autant au prochain recuisson. '
        + '⚠️ ARBITRAGE DE GATE : soit c\'est la réparation de l\'existant, soit il faut baker le '
        + 'rayon au posé (main.ts, hors périmètre de cette tranche). Les morceaux DÉCOUPÉS, eux, '
        + 'portent `bakedRadius` et ne bougent pas.',
    })
}

// ═══════════════════════════ CAS 8 ═══════════════════════════

titre('CAS 8 — SENSIBILITÉ DU SEUIL DE FERMETURE (la constante s\'expose)')
console.log('  Le seuil EST la longueur amincie par les fuseaux : tStart + tEnd.')
console.log(`  Plume d'usine ⇒ ${(BROSSES.pen.taperStart + BROSSES.pen.taperEnd) * BROSSES.pen.size} px : fuseau effacé en dessous, il réapparaît jusqu'au double.`)
console.log('  ⚠️ La colonne « fuseau restant » est MESURÉE sur la géométrie rendue, jamais')
console.log('  recalculée depuis la formule : une formule recopiée dans un banc dérive du')
console.log('  modèle qu\'elle prétend décrire, et c\'est le cas qui expose la constante à Reda.')
console.log('  écart voulu | écart brut | fuseau restant (mesuré) | filet du tour')
{
  const o = optsFor(BROSSES.pen, 'pen', { thinning: 0, simulatePressure: false })
  const oSans = { ...o, taperStart: 0, taperEnd: 0 }
  /**
   * « FUSEAU RESTANT », dérivé de la GÉOMÉTRIE et de deux témoins :
   *   0 % = le tracé rend exactement ce qu'il rendrait SANS fuseau ;
   * 100 % = il rend exactement ce que rendait la version d'AVANT, fuseau plein.
   * On interpole l'encre mesurée entre ces deux bornes, recalculées à chaque
   * écart. Aucune constante du modèle n'est recopiée ici.
   */
  const encre = (M, pts, opts2) => {
    const c = M.centerlineFor(pts, opts2)
    let e = 0
    for (let i = 1; i < c.x.length; i++) e += c.r[i] * Math.hypot(c.x[i] - c.x[i - 1], c.y[i] - c.y[i - 1])
    return e
  }
  const restes8 = []
  for (const g of [0, 4, 8, 12, 16, 20, 24, 30, 40]) {
    const p = boucle(42, { ecartFinal: g })
    const vrai = Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1])
    const plein = encre(AVANT, p, o)        // fuseau entier
    const nul = encre(AVANT, p, oSans)      // aucun fuseau
    const mesure = encre(APRES, p, o)
    const reste = nul > plein ? (nul - mesure) / (nul - plein) * 100 : 100
    restes8.push(reste)
    const j = juger(APRES, p, o)
    console.log(`  ${(g + ' px').padEnd(11)}| ${vrai.toFixed(1).padStart(10)} | ${(reste.toFixed(0) + ' %').padStart(23)} | ${j.filet.toFixed(1).padStart(13)} %`)
  }
  cas('8 — la table TRAVERSE la fenêtre : effacé d\'un côté, plein de l\'autre',
    // Pas un littéral `true` (parqué de la garde) : la table reste l'instrument
    // de Reda (aucune borne sur les valeurs intermédiaires), mais elle doit
    // PROUVER qu'elle traverse — un fuseau quasi effacé au plus serré, quasi
    // plein au plus large. Sinon elle imprimerait neuf fois le même monde.
    Number.isFinite(restes8[0]) && restes8[0] < 25 && restes8[restes8.length - 1] > 75, {
      mesure: `fuseau restant : ${Number.isFinite(restes8[0]) ? restes8[0].toFixed(0) + ' %' : 'NON FINI'} `
        + `à écart 0 px (attendu < 25 %) → ${restes8[restes8.length - 1].toFixed(0)} % à écart 40 px `
        + '(attendu > 75 %)',
      lecture: '. Aucune borne sur les valeurs intermédiaires : c\'est la table qui permet à Reda '
        + 'de dire si la fenêtre est trop étroite pour ses boucles. Elle se règle en UN endroit '
        + '(`seuil` dans buildProfile), et ce tableau la relit depuis la géométrie rendue.',
    })
}

// ═══════════════════════════ CAS 9 ═══════════════════════════

titre('CAS 9 — INVARIANCE AU ZOOM : la pression simulée ne dépend pas de `detail`')
{
  const o = optsFor(BROSSES.pen, 'mouse')
  const p = boucle(42)
  const r1 = Array.from(APRES.bakeRadius(p, { ...o, detail: 1 }))
  const r64 = Array.from(APRES.bakeRadius(p, { ...o, detail: 64 }))
  const id = r1.length === r64.length && r1.every((v, i) => v === r64[i])
  {
    const diff = r1.length === r64.length ? r1.findIndex((v, i) => v !== r64[i]) : -1
    cas('9 — le rayon baké est identique à detail 1 et à detail 64', id, {
      mesure: `${r1.length} vs ${r64.length} valeurs bakées · `
        + (id ? 'toutes égales' : diff >= 0 ? `PREMIER ÉCART à l'indice ${diff} : ${r1[diff]} ≠ ${r64[diff]}`
          : 'LONGUEURS DIFFÉRENTES'),
      lecture: '— la constante est en px ÉCRAN AU MOMENT DU TRACÉ ; le zoom de la caméra part par '
        + '`detail`/`radiusScale` et ne touche pas la récurrence. Un vieux trait revu de loin '
        + 'garde exactement le rayon qu\'il aurait de près.',
    })
  }
}

// ═══════════════════════════ COÛT ═══════════════════════════

titre('CAS 10 — LA PORTE DE MESURE `?pression=v1` (instrument de gate)')
console.log('  Elle force l\'ancienne normalisation par `size`. Elle existe parce que la')
console.log('  correction est RÉTROACTIVE sur les documents de Reda : à défaut de séparer les')
console.log('  deux mondes (il faudrait baker au posé, dans main.ts), on lui donne de quoi')
console.log('  COMPARER en direct sur ses propres dessins, d\'un rechargement.')
{
  // 10a — le seul test qui isole VRAIMENT la porte : un trait OUVERT, où le
  // correctif n°2 est hors circuit. Ce qui reste entre v1 et « avant » ne peut
  // donc être que la pression.
  const ouvert = arcOuvert(60)
  let tousBit = true
  const dits = []
  for (const [, b] of Object.entries(BROSSES)) {
    if (!b.pression) continue
    const o = optsFor(b, 'mouse')
    const id = bitIdentique(empreinte(AVANT, ouvert, o), empreinte(APRES_V1, ouvert, o))
    if (!id) tousBit = false
    dits.push(`${b.nom.split(' ')[0]}${id ? '=' : '≠'}`)
  }
  cas('10a — sous `?pression=v1`, un trait ouvert est IDENTIQUE AU BIT à l\'avant', tousBit, {
    mesure: `${dits.join(' ')} — sommets et index comparés sur les trois brosses à pression simulée`,
    lecture: '(inchangés) : la porte rend exactement l\'ancien moteur de largeur.',
  })

  // 10b — la question de Reda, sur le cas 7 : ses traits DÉJÀ RANGÉS.
  console.log('  brosse                     | r avant | r v1    | r v2 (défaut) | v1 = avant ?')
  let toutesEgales = true
  let pireEcart10b = 0
  for (const [, b] of Object.entries(BROSSES)) {
    if (!b.pression) continue
    const src = boucle(42)
    const range = new Float32Array(src.length * 3)
    for (let i = 0; i < src.length; i++) {
      range[i * 3] = src[i][0]; range[i * 3 + 1] = src[i][1]; range[i * 3 + 2] = src[i][2]
    }
    const o = optsFor(b, 'mouse')
    const rA = juger(AVANT, range, o).rMoy
    const r1 = juger(APRES_V1, range, o).rMoy
    const r2 = juger(APRES, range, o).rMoy
    const egal = Math.abs(r1 - rA) < 1e-9
    if (!egal) toutesEgales = false
    pireEcart10b = Math.max(pireEcart10b, Math.abs(r1 - rA))
    console.log(`  ${b.nom.padEnd(27)}| ${rA.toFixed(3).padStart(7)} | ${r1.toFixed(3).padStart(7)} | ${r2.toFixed(3).padStart(13)} | ${egal ? 'oui' : 'NON'}`)
  }
  cas('10b — sur un trait DÉJÀ RANGÉ, v1 rend la largeur d\'avant à 1e-9 près', toutesEgales, {
    mesure: `pire écart |r(v1) − r(avant)| = ${pireEcart10b.toExponential(2)} px sur les brosses à `
      + 'pression simulée (tolérance 1e-9)',
    lecture: '— c\'est la garantie que Reda peut recharger avec `?pression=v1` et retrouver ses '
      + 'dessins tels qu\'il les a faits, pour comparer au doigt plutôt que de mémoire.',
  })

  // 10c — GARDE DE COMPLICITÉ : sans elle, un module qui ignorerait la query
  // rendrait 10a et 10b verts en étant resté en v2… ou l'inverse.
  const o = optsFor(BROSSES.pen, 'mouse')
  const eV2 = empreinte(APRES, ouvert, o), eV1 = empreinte(APRES_V1, ouvert, o)
  const differe = !bitIdentique(eV2, eV1)
  cas('10c — les deux instances du MÊME bundle diffèrent bien (la query est lue)', differe, {
    mesure: `v2 ${eV2.n} sommets/${eV2.i} index · v1 ${eV1.n}/${eV1.i} — géométries `
      + `${differe ? 'différentes' : 'IDENTIQUES'} au bit`,
    lecture: '; le défaut est v2 et la porte est v1 : si la query n\'était pas lue, les deux '
      + 'instances seraient identiques et les cas 10a/10b ne prouveraient rien.',
  })

  /**
   * 10d — CE QUE LA PORTE NE FAIT PAS, et il faut que ce soit écrit noir sur
   * blanc avant le gate. `?pression=v1` ne rend QUE l'ancienne largeur. Le
   * correctif n°2 (les fuseaux effacés quand le tracé se referme) reste actif
   * sous la porte. Sur une BOUCLE, v1 n'est donc pas « avant » : c'est
   * « l'ancienne pression, le nouveau raccord ».
   */
  const fermee = boucle(42)
  const oB = optsFor(BROSSES.pen, 'mouse')
  const idBoucle = bitIdentique(empreinte(AVANT, fermee, oB), empreinte(APRES_V1, fermee, oB))
  const filetAvant = juger(AVANT, fermee, oB).filet
  const filetV1 = juger(APRES_V1, fermee, oB).filet
  cas('10d — la porte ne couvre QUE la pression, et le banc le dit', !idBoucle, {
    mesure: `sur une boucle, v1 est ${idBoucle ? 'IDENTIQUE' : 'différent'} de l'avant au bit `
      + `(filet du raccord ${filetAvant.toFixed(1)} % avant, ${filetV1.toFixed(1)} % sous v1)`,
    lecture: '— le correctif n°2 y reste actif. ⚠️ À DIRE À REDA : `?pression=v1` n\'est pas '
      + '« comme avant », c\'est « l\'ancienne largeur avec le nouveau raccord ». C\'est voulu — '
      + 'les deux correctifs s\'arbitrent séparément, et seul le premier est rétroactif sur ses '
      + 'dessins.',
  })
}

titre('CAS 11 — LES SEIZE BROSSES (vague « brosses » B2) : fenêtre et fuseau résiduel')
console.log('  Ce cas ne connaît AUCUNE brosse : il PARSE la table `BRUSHES` de src/tools.ts.')
console.log('  Une brosse ajoutée demain y entre toute seule — c\'est la seule façon qu\'il ne')
console.log('  périme pas (leçon n°116). Deux choses le préoccupent, et B2 les a créées :')
console.log('   • `defTaperTip ≠ 0` — six brosses en ont, et mon fondu COMPOSE avec ce réglage ;')
console.log('   • des fuseaux bien plus longs — donc des fenêtres de fermeture bien plus larges.')
{
  // ── la table, lue à la source ─────────────────────────────────────────────
  const bloc = toolsSrc.slice(toolsSrc.indexOf('const BRUSHES'), toolsSrc.indexOf('\n}', toolsSrc.indexOf('const BRUSHES')))
  const lues = []
  for (const m of bloc.matchAll(/^\s*(\w+): \{([^}]*)\}/gm)) {
    const champs = m[2]
    const lire = (k) => {
      const r = new RegExp(k + ":\\s*'?([\\w.-]+)'?").exec(champs)
      return r ? r[1] : null
    }
    lues.push({
      cle: m[1], titre: (/title: '([^']*)'/.exec(champs) || [])[1] || m[1],
      size: Number(lire('def')), thinning: Number(lire('thinning')),
      pression: lire('defPressure') === 'true', streamline: Number(lire('defStreamline')),
      taperStart: Number(lire('taperStart')), taperEnd: Number(lire('taperEnd')),
      taperTip: Number(lire('defTaperTip') ?? 0), tip: lire('defTip') ?? 'round',
    })
  }
  {
    const illisibles = lues.filter((b) => !Number.isFinite(b.size) || !Number.isFinite(b.taperEnd)).map((b) => b.cle)
    cas('11a — la table des brosses est lue à la source, et elle en contient plus de quatre',
      lues.length >= 4 && illisibles.length === 0, {
        mesure: `${lues.length} brosses lues dans src/tools.ts (attendu ≥ 4)`
          + (illisibles.length > 0 ? ` · CHAMPS ILLISIBLES sur : ${illisibles.join(', ')}` : ''),
        lecture: '— le banc ne les code pas en dur, donc il ne peut pas décrire une table périmée.',
      })
  }

  console.log('  brosse                 | taille | fuseaux px  | tip résiduel | fenêtre px | P/D/hachure intacts ?')
  let tousIntacts = true
  let avecPointe = 0
  const aFuseau = []
  const entamees = []
  for (const b of lues) {
    const o = {
      size: b.size, thinning: b.pression ? b.thinning : 0, streamline: b.streamline,
      simulatePressure: false, taperStart: b.taperStart * b.size, taperEnd: b.taperEnd * b.size,
      taperTip: b.taperTip, tip: b.tip, grain: 0,
    }
    const seuil = o.taperStart + o.taperEnd
    if (seuil > 0) aFuseau.push(b.cle)
    if (b.taperTip > 0) avecPointe++
    // Les formes d'écriture doivent rester intactes AU BIT sur TOUTES les brosses.
    let ok = true
    for (const [nomForme, f] of Object.entries(ECRITURES)) {
      if (!bitIdentique(empreinte(AVANT, f(), o), empreinte(APRES, f(), o))) {
        ok = false
        entamees.push(`${b.cle}/${nomForme.split(' ')[0]}`)
      }
    }
    if (!ok) tousIntacts = false
    console.log(`  ${b.titre.padEnd(23)}| ${String(b.size).padStart(6)} | ${(o.taperStart.toFixed(1) + '+' + o.taperEnd.toFixed(1)).padStart(11)} | ${(b.taperTip * 100).toFixed(0).padStart(11)} % | ${(2 * seuil).toFixed(0).padStart(10)} | ${ok ? 'oui' : 'NON'}`)
  }
  cas('11b — sur les SEIZE brosses, l\'écriture cursive reste intacte au bit', tousIntacts, {
    mesure: `${lues.length} brosses × ${Object.keys(ECRITURES).length} formes comparées au bit · `
      + `${aFuseau.length} brosses ont un fuseau, donc une fenêtre de fermeture · `
      + (entamees.length === 0 ? 'aucun couple entamé' : `ENTAMÉS : ${entamees.join(', ')}`),
    lecture: '— aucune ne prend un « P », un « D » ou un hachurage. La fenêtre la plus large du '
      + 'lot est celle de la plume calligraphique, et c\'est elle qui rendait ce cas nécessaire.',
  })

  /**
   * 11c — LA COMPOSITION AVEC `taperTip`, que B2 a rendue réelle : six brosses
   * naissent avec une pointe résiduelle non nulle. Mon fondu écrit
   * `pointe ← pointe + (1 − pointe)·(1 − f)`. Il faut donc deux choses : que le
   * réglage de l'utilisateur soit rendu INTACT quand rien ne se referme, et que
   * le fuseau disparaisse VRAIMENT quand quelque chose se referme.
   */
  const avecTip = lues.find((b) => b.taperTip > 0 && (b.taperStart + b.taperEnd) > 0)
  if (avecTip) {
    const o = {
      size: avecTip.size, thinning: 0, streamline: avecTip.streamline, simulatePressure: false,
      taperStart: avecTip.taperStart * avecTip.size, taperEnd: avecTip.taperEnd * avecTip.size,
      taperTip: avecTip.taperTip, tip: avecTip.tip, grain: 0,
    }
    const ouvert = arcOuvert(60)
    const neutre = bitIdentique(empreinte(AVANT, ouvert, o), empreinte(APRES, ouvert, o))
    const grand = []
    for (let i = 0; i < 90; i++) { const t = (2 * Math.PI * i) / 89; grand.push([CX + 60 * Math.cos(t), CY + 60 * Math.sin(t), 0.5]) }
    const efface = bitIdentique(empreinte(APRES, grand, o), empreinte(AVANT, grand, { ...o, taperStart: 0, taperEnd: 0 }))
    cas(`11c — avec une pointe résiduelle (${avecTip.titre}, tip ${(avecTip.taperTip * 100).toFixed(0)} %), la composition tient`,
      neutre && efface, {
        mesure: `trait ouvert : réglage rendu ${neutre ? 'AU BIT' : 'MODIFIÉ (composition parasite)'} · `
          + `boucle fermée : fuseau ${efface ? 'effacé AU BIT' : 'PAS effacé au bit'} · `
          + `${avecPointe} des ${lues.length} brosses ont une pointe résiduelle non nulle depuis B2`,
        lecture: '— la composition `pointe ← pointe + (1 − pointe)·(1 − f)` rend donc l\'identité '
          + 'quand rien ne se referme, et l\'effacement complet quand quelque chose se referme.',
      })
  } else {
    /**
     * ⚠️ NON JOUÉ, PAS VERT — et c'est un correctif d'audit. Cette branche
     * appelait `cas(…, true, …)` : un littéral vrai qui n'exerçait rien, exactement
     * ce que les cas 7 et 8 de ce fichier ont retiré et ce pour quoi `casNonJoue`
     * a été écrite plus haut (§ « LE RAPPORT ») — un repère par SYMBOLE et non
     * par nombre de lignes, qui périmerait au premier hunk. Si demain un preset perd son
     * `defTaperTip` — ou si le parsing de la table dérive —, le seul cas qui
     * éprouve la composition avec le réglage de l'utilisateur se rendrait vert
     * en ne prouvant rien.
     */
    casNonJoue('11c — la composition avec une pointe résiduelle',
      'aucune brosse de la table n\'a `defTaperTip > 0` avec des fuseaux non nuls : le cas ne '
      + 'peut rien exercer. Il se réveillera tout seul si une telle brosse apparaît — mais ce '
      + 'banc n\'a alors PAS vérifié la composition.')
  }
}

titre('COÛT SUR LE CHEMIN CHAUD')
{
  /**
   * LES TROIS MOYENNES, pas seulement celle d'une minute. Le 2026-08-19, une
   * tempête d'indexation macOS a fait monter la charge à 630 ; en fin de
   * tempête la moyenne d'UNE minute était retombée à 4,9 pendant que celle de
   * quinze minutes valait encore 137, et le disque était toujours saturé. Lire
   * la seule moyenne courte aurait laissé passer une mesure prise dans le
   * reflux, donc fausse et non reproductible.
   */
  const charges = loadavg()
  const calme = charges.every((c) => c < 6)
  console.log(`  load average : ${charges.map((c) => c.toFixed(2)).join(' / ')}`)
  console.log('  ajout structurel : quelques scalaires par `buildProfile`, et SEULEMENT si la')
  console.log('  brosse a un fuseau ; la racine et les tangentes ne se paient que dans la')
  console.log('  fenêtre de fermeture. Budget d\'une frame à 120 Hz : 8,33 ms.')
  if (!calme) {
    casNonJoue('COÛT — surcoût de tessellation',
      `machine chargée (${charges.map((c) => c.toFixed(0)).join('/')}) : la mesure n'est PAS `
      + 'prise. Un chronométrage sous cette charge ne vaut rien, et le rendre vert ferait '
      + 'croire à un coût validé. À rejouer machine calme — c\'est le SEUL chiffre de ce banc '
      + 'qui ne soit pas déterministe.')
  } else {
    const p = boucle(300)
    const oAvecFuseau = optsFor(BROSSES.pen, 'mouse')
    const oSansFuseau = optsFor(BROSSES.tech, 'mouse')
    /**
     * RONDES ENTRELACÉES ET MÉDIANE, jamais un tir par version.
     *
     * Mesurer AVANT en entier puis APRÈS en entier attribue au code toute
     * dérive de la machine survenue entre les deux — thermique, cache, une
     * autre tâche qui démarre. Relevé le 2026-08-19 : deux exécutions à quinze
     * secondes d'écart ont rendu « +3 % » puis « +0,5 % » sur le MÊME code,
     * la première ayant suivi un `vite build`. À un surcoût attendu de l'ordre
     * du bruit, l'ordre des mesures pesait plus lourd que le sujet.
     *
     * On alterne donc A/B à chaque ronde et l'on retient la MÉDIANE des
     * rapports : une ronde polluée devient un point aberrant écarté, au lieu
     * d'un verdict.
     */
    const chrono = (M, o) => {
      for (let i = 0; i < 100; i++) M.tessellateStroke(p, o)
      const t0 = process.hrtime.bigint()
      for (let i = 0; i < 1200; i++) M.tessellateStroke(p, o)
      return Number(process.hrtime.bigint() - t0) / 1200 / 1e6
    }
    const mediane = (v) => { const q = [...v].sort((x, y) => x - y); return q[Math.floor(q.length / 2)] }
    const RONDES = 5
    const ratF = [], ratS = [], msAvF = [], msApF = [], msAvS = [], msApS = []
    for (let k = 0; k < RONDES; k++) {
      const a1 = chrono(AVANT, oAvecFuseau), b1 = chrono(APRES, oAvecFuseau)
      const a2 = chrono(AVANT, oSansFuseau), b2 = chrono(APRES, oSansFuseau)
      msAvF.push(a1); msApF.push(b1); msAvS.push(a2); msApS.push(b2)
      ratF.push(b1 / a1); ratS.push(b2 / a2)
    }
    const rF = mediane(ratF), rS = mediane(ratS)
    console.log(`  brosse À fuseau   (plume, 300 pts) : ${mediane(msAvF).toFixed(4)} ms → ${mediane(msApF).toFixed(4)} ms  (médiane de ${RONDES} rondes : ${((rF - 1) * 100).toFixed(1)} %)`)
    console.log(`  brosse SANS fuseau (technique)     : ${mediane(msAvS).toFixed(4)} ms → ${mediane(msApS).toFixed(4)} ms  (médiane de ${RONDES} rondes : ${((rS - 1) * 100).toFixed(1)} %)`)
    console.log(`  dispersion des rapports : plume ${ratF.map((r) => ((r - 1) * 100).toFixed(1)).join(' / ')} %`)
    const pire = Math.max(rF, rS)
    // La charge est relue APRÈS : elle a pu monter pendant la mesure.
    const apres = loadavg()
    if (!apres.every((c) => c < 6)) {
      casNonJoue('COÛT — surcoût de tessellation',
        `la charge est montée PENDANT la mesure (${apres.map((c) => c.toFixed(0)).join('/')}) : `
        + 'chiffres jetés, à rejouer.')
    } else {
      /**
       * LE TÉMOIN DE BRUIT EST LA BROSSE SANS FUSEAU — mesurée dans les MÊMES
       * rondes. La tranche ne lui ajoute presque rien (elle lui RETIRE même un
       * hypot) : tout « surcoût » qu'elle affiche est le plancher de bruit de
       * la machine, pas le code. Mesuré le 2026-08-19 à idle 85 % : la
       * sans-fuseau rendait +5,7 % pendant que la plume rendait +6,4 % — un
       * seuil ABSOLU de 3 % était donc en dessous du plancher mesurable, et le
       * cas rougissait sur du bruit (deux fois). Le signal réel de la tranche
       * est l'ÉCART entre les deux brosses : rF / rS.
       */
      if (rS >= 1.10) {
        casNonJoue('COÛT — surcoût de tessellation',
          `le témoin de bruit (brosse sans fuseau) dérive de ${((rS - 1) * 100).toFixed(1)} % `
          + 'à lui seul : la fenêtre est trop bruitée pour mesurer un surcoût de l\'ordre du '
          + 'pour-cent. À rejouer plus calme.')
      } else {
        const signal = rF / rS
        cas('COÛT — le surcoût PROPRE au fuseau reste sous 3 % (au-dessus du témoin de bruit)',
          signal < 1.03,
          `plume ${((rF - 1) * 100).toFixed(1)} % · témoin sans-fuseau ${((rS - 1) * 100).toFixed(1)} % `
          + `· signal propre ${((signal - 1) * 100).toFixed(1)} % (seuil 3 %) · load ${charges[0].toFixed(2)}`
          + `→${apres[0].toFixed(2)}`)
      }
    }
  }
}

// ═══════════════════════════ VERDICT ═══════════════════════════

titre('VERDICT')
for (const c of CAS) console.log(`  ${c.ok === null ? '⊘' : c.ok ? '✓' : '✗'}  ${c.nom}`)
const verts = CAS.length - echecs - nonJoues
console.log(`\n  ${verts} verts · ${echecs} rouges · ${nonJoues} NON JOUÉS sur ${CAS.length} cas`)
if (nonJoues > 0) {
  console.log('  ⚠️ Un cas NON JOUÉ n\'est pas un cas vert : ce banc n\'a PAS tout vérifié.')
}
rmSync(tmp, { recursive: true, force: true })
/**
 * LE CODE DE SORTIE PORTE LE TROISIÈME ÉTAT — sans quoi il ne le portait nulle
 * part. `process.exit(echecs === 0 ? 0 : 1)` rendait « succès » à une exécution
 * qui n'avait rien mesuré : c'est le cas RÉEL du commit de la tranche
 * (« 29 verts · 0 rouge · 1 NON JOUÉ »), sorti en 0 sans avoir chronométré le
 * coût. Le fichier écrivait son propre grief huit cents lignes plus haut (« le
 * rendre vert ferait croire à un coût validé ») puis le rendait vert au canal
 * que lisent les scripts. Convention, commune aux bancs de la campagne :
 *
 *   0 — tout vert ET tout joué ;
 *   1 — au moins un cas ROUGE ;
 *   3 — zéro rouge mais au moins un cas NON JOUÉ (3 et non 2 : `process.exit(2)`
 *       est déjà pris ici par l'échec de construction des deux bundles, et les
 *       codes 1-2 de node ont leurs propres usages).
 */
process.exit(echecs > 0 ? 1 : nonJoues > 0 ? 3 : 0)
