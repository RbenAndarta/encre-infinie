/**
 * BANC DE LA GOMME AU TRAIT — elle pèle par ORDRE D'EMPILEMENT, jamais par `id`.
 *
 * ⚠️ CE QUE CE BANC MESURE, et où il le lit. L'oracle est le **DOCUMENT** :
 * quel trait porte `deleted` après le coup de gomme, lu dans `__encre.strokes`.
 * Une comparaison de PIXELS ne pourrait pas trancher — les traits du cas sont
 * de la même couleur, et « il en reste un » ne dit pas lequel (leçon n°48).
 *
 * LE DÉFAUT QU'IL ÉPINGLE. `eraseAt`, branche mono-calque, choisissait « le
 * dessus » au plus grand `id`. Or moteur-ordre a DÉCOUPLÉ `id` et `order`, et
 * `allocateSplitOrders` donne aux morceaux d'une découpe l'`order` du parent
 * avec des `id` NEUFS (leçon n°61). Un morceau d'un VIEUX trait porte donc un
 * `id` plus grand qu'un trait posé APRÈS lui — et la gomme pelait le morceau
 * avant le trait qui le recouvre. Mesuré ici avant correctif : premier pelé
 * `id 4` (`order 1`) au lieu de `id 2` (`order 2`).
 *
 * LA GARDE DE PRÉMISSE QUI PORTE TOUT. Sans elle, ce banc mesurerait un
 * document ordinaire où `id` et `order` coïncident — et il serait VERT sur un
 * chemin jamais emprunté. Elle exige donc, sur le cas construit, un morceau
 * dont l'`id` est SUPÉRIEUR à celui du trait du dessus alors que son `order`
 * lui est INFÉRIEUR, et elle prouve que les deux sont bien sous la pointe en
 * les pelant tous les deux.
 *
 * LE CAS ORDINAIRE (`id === order`, aucune découpe) est joué à côté, et il doit
 * rendre exactement la même chose qu'avant : c'est le cas de tous les jours.
 */

import { frame, geste, journal, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 est ce qui COUPE la persistance (`persist.enabled =
 * false`, main.ts) : sans lui le banc écrirait dans l'IndexedDB du document de
 * Reda. Ne jamais « simplifier » cette query. */
const SEMIS = '?seed=1'
/** Traits du semis, tous très loin de la zone du banc (rayon 9000 px monde). */
const TRAITS_SEMIS = 1

/** Le point où toute la question se joue : les traits s'y croisent, et c'est
 * là que la gomme tape. */
const PX = 650
const PY = 400

/** Épaisseur des traits, en px de dessin. 10 : bien au-dessus de la tolérance
 * de visée, donc le croisement est franc et le hit-test n'est pas la variable. */
const EPAISSEUR = 10

/** Abscisse de la LAME. Elle traverse le trait horizontal loin du point de
 * gomme (330 px) : les deux morceaux sont larges, et celui qui compte contient
 * franchement le croisement. */
const X_LAME = 320

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Le serveur de dev est PARTAGÉ : une sauvegarde dans `src/` fait recharger la
 * page entière (Vite), et toute lecture tombée dans la fenêtre lève. */
async function pret(page) {
  await page.waitForFunction(() => window.__encre != null, null, { timeout: 20000 })
}

/**
 * LE DOCUMENT, et rien d'autre — `strokes[]` avec les deux grandeurs dont ce
 * banc parle. Aucun compte de meshes, aucun chunk (leçon n°48).
 */
const doc = (page) =>
  page.evaluate(() =>
    window.__encre.strokes.map((s) => ({
      id: s.id,
      order: s.order,
      deleted: s.deleted,
      erase: s.erase,
    })),
  )

/** Les ids VIVANTS, hors bandes de gomme. */
const vivants = (d) => d.filter((s) => !s.deleted && !s.erase).map((s) => s.id)

/** Ce que le coup de gomme a retiré, par différence de DOCUMENT. */
const pele = (avant, apres) => {
  const a = new Set(vivants(avant))
  return vivants(apres).length === 0 ? [...a] : [...a].filter((id) => !vivants(apres).includes(id))
}

/**
 * LA GOMME AU TRAIT, par ses VRAIS contrôles.
 *
 * Les deux boutons de mode n'ont pas d'`id` (`tools.ts` ~1206) : ils se
 * désignent par leur `title`, RELEVÉ dans le source et non deviné. Ils vivent
 * dans le popover `#brosses`, qu'un SECOND tap sur `#btn-gomme` ouvre (geste
 * Procreate, `press(this.topEraser, …)`), et qu'un troisième referme — sans
 * quoi le popover couvrirait le canvas et le geste de gomme n'irait nulle part.
 */
const TITRE_TRAIT = 'Retire le trait entier touché (gomme vectorielle)'
async function gommeAuTrait(page) {
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_TRAIT}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
  return page.evaluate(() => window.__encre.tools.eraserMode)
}

/** Un TAP de gomme, et ce qu'il a retiré du document. */
async function taper(page, cdp) {
  const avant = await doc(page)
  const gene = await obstacle(page, [[PX, PY]])
  if (gene !== null) throw new Error(`gomme masquée : ${gene}`)
  await geste(cdp, [[PX, PY, 0.6]])
  await frame(page, 3)
  const apres = await doc(page)
  return { retire: pele(avant, apres), apres }
}

/** Pose un trait, en vérifiant qu'aucun élément DOM ne couvre son chemin. */
async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
}

/* ─────────────────────────── les deux scènes ─────────────────────────── */

/**
 * SCÈNE « DÉCOUPE » — un VIEUX trait coupé sous un trait RÉCENT.
 *
 * 1. `A` horizontal, posé d'abord — donc `order` le plus bas ;
 * 2. `B` vertical, posé ensuite — il croise `A` en (PX, PY) et le RECOUVRE ;
 * 3. la lame tranche `A` loin du croisement : ses deux morceaux naissent avec
 *    des `id` neufs (> `B.id`) et l'`order` de `A` (< `B.order`).
 *
 * C'est exactement la configuration qui devient courante maintenant que la
 * découpe est utilisable : un document qui vieillit se remplit de morceaux.
 */
async function sceneDecoupe(page, cdp) {
  await choisirOutil(page, 'stylo')
  await reglerTaille(page, EPAISSEUR)
  await tracer(page, cdp, segment(200, PY, 1000, PY, 60, 0.6))
  await tracer(page, cdp, segment(PX, PY - 70, PX, PY + 70, 20, 0.6))
  const outil = await choisirOutil(page, 'cutter')
  await tracer(page, cdp, segment(X_LAME, PY - 60, X_LAME, PY + 60, 20, 0.6))
  await page.waitForTimeout(400)
  const lame = await page.evaluate(() => window.__encre.lame())
  return { outil, lame, doc: await doc(page) }
}

/**
 * SCÈNE « ORDINAIRE » — trois traits qui se croisent, AUCUNE découpe, donc
 * `order === id` partout. C'est le cas de tous les jours, et il doit rester
 * identique au chiffre.
 */
async function sceneOrdinaire(page, cdp) {
  await choisirOutil(page, 'stylo')
  await reglerTaille(page, EPAISSEUR)
  await tracer(page, cdp, segment(200, PY, 1000, PY, 60, 0.6))
  await tracer(page, cdp, segment(PX, PY - 70, PX, PY + 70, 20, 0.6))
  await tracer(page, cdp, segment(PX - 90, PY - 90, PX + 90, PY + 90, 24, 0.6))
  return { doc: await doc(page) }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

const j = journal('BANC GOMME — le dessus se lit sur l’ORDRE, pas sur l’`id`')
const { page, cdp, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
const navs = []
const erreursJS = []
page.on('framenavigated', (f) => navs.push(f.url()))
page.on('pageerror', (e) => erreursJS.push(String(e)))

let D = null // ce que la scène « découpe » a mesuré, pour les cas et le bilan
let O = null // idem pour la scène « ordinaire »

try {
  await pret(page)

  /* ── SCÈNE 1 : LA DÉCOUPE ── */
  const s1 = await sceneDecoupe(page, cdp)
  const apresCoupe = s1.doc
  const vifs = apresCoupe.filter((s) => !s.deleted && !s.erase)
  // Le trait du DESSUS = le plus grand `order` ; le plus grand `id` est un
  // AUTRE trait — c'est toute la prémisse, et elle est lue sur le document.
  const parOrdre = [...vifs].sort((a, b) => b.order - a.order || b.id - a.id)
  const parId = [...vifs].sort((a, b) => b.id - a.id)
  const dessus = parOrdre[0] ?? null
  const plusGrandId = parId[0] ?? null

  const mode = await gommeAuTrait(page)
  const t1 = await taper(page, cdp)
  const t2 = await taper(page, cdp)
  D = {
    lame: s1.lame,
    dessus,
    plusGrandId,
    premier: t1.retire,
    second: t2.retire,
    mode,
  }

  const premisse =
    navs.length === 0 &&
    erreursJS.length === 0 &&
    mode === 'stroke' &&
    s1.outil === 'cut' &&
    s1.lame.morceaux === 2 &&
    dessus !== null &&
    plusGrandId !== null &&
    plusGrandId.id > dessus.id &&
    plusGrandId.order < dessus.order &&
    t1.retire.length === 1 &&
    t2.retire.length === 1 &&
    new Set([...t1.retire, ...t2.retire]).size === 2 &&
    new Set([...t1.retire, ...t2.retire]).has(dessus.id) &&
    new Set([...t1.retire, ...t2.retire]).has(plusGrandId.id)
  j.cas(
    'prémisse · un MORCEAU d’`id` supérieur au trait du dessus, mais d’`order` inférieur',
    `id(morceau) > id(dessus) ET order(morceau) < order(dessus), les deux SOUS la pointe (pelés en 2 taps)`,
    dessus === null
      ? 'aucun trait vivant'
      : `dessus id ${dessus.id}/order ${dessus.order} · plus grand id ${plusGrandId.id}/order ${plusGrandId.order}` +
        ` · lame ${s1.lame.morceaux} morceaux · mode ${mode} · pelés ${JSON.stringify([t1.retire, t2.retire])}` +
        ` · ${navs.length} rechargement(s), ${erreursJS.length} erreur(s) JS`,
    premisse,
  )

  /**
   * ── 1. LE CAS ── La gomme retire le trait du DESSUS, celui de plus grand
   * `order` — pas celui de plus grand `id`. C'est le défaut ③ de la passe de
   * complétude, et c'est la seule ligne du banc qui change de valeur avec le
   * correctif.
   */
  j.cas(
    '1 · découpe · le premier tap pèle le trait du DESSUS (plus grand `order`)',
    `id ${dessus?.id} (order ${dessus?.order})`,
    `id ${t1.retire.join(',')} — ${JSON.stringify(t1.retire.map((i) => apresCoupe.find((s) => s.id === i)?.order))} en order`,
    premisse && t1.retire.length === 1 && t1.retire[0] === dessus.id,
  )

  /** ── 2. ── On pèle la PILE : le second tap prend le morceau resté dessous. */
  j.cas(
    '2 · découpe · le second tap pèle alors le MORCEAU resté dessous',
    `id ${plusGrandId?.id} (order ${plusGrandId?.order})`,
    `id ${t2.retire.join(',')}`,
    premisse && t2.retire.length === 1 && t2.retire[0] === plusGrandId.id,
  )

  /**
   * ── CONTRE-PREUVE ── « la gomme prend le plus grand `id` sous la pointe ».
   * C'est la règle d'AVANT, et elle DOIT tomber : c'est elle qui, mesurée
   * vraie, signait le défaut. Si ce cas passait, le correctif ne serait pas là.
   */
  j.cas(
    'CP1 · « la gomme prend le plus grand `id` sous la pointe »',
    `premier pelé = id ${plusGrandId?.id} (le plus grand id)`,
    `premier pelé = id ${t1.retire.join(',')}`,
    premisse && t1.retire.length === 1 && t1.retire[0] === plusGrandId.id,
    { contrePreuve: true },
  )

  /* ── SCÈNE 2 : LE CAS ORDINAIRE, `order === id` ── */
  await recharger(page, { query: SEMIS })
  await pret(page)
  const s2 = await sceneOrdinaire(page, cdp)
  const vifs2 = s2.doc.filter((s) => !s.deleted && !s.erase)
  const coincident = vifs2.every((s) => s.order === s.id)
  const attendu = [...vifs2].sort((a, b) => b.order - a.order).map((s) => s.id)
  const mode2 = await gommeAuTrait(page)
  const peles = []
  for (let k = 0; k < 3; k++) peles.push(...(await taper(page, cdp)).retire)
  O = { coincident, attendu, peles, mode: mode2, traits: vifs2.length }

  j.cas(
    'prémisse · document ORDINAIRE : `order === id` pour tous les traits vivants',
    `${TRAITS_SEMIS + 3} traits, order === id partout, mode stroke`,
    `${vifs2.length} traits · ${vifs2.map((s) => `${s.id}/${s.order}`).join(' ')} · mode ${mode2}` +
      ` · ${navs.length} rechargement(s) au total, ${erreursJS.length} erreur(s) JS`,
    coincident && mode2 === 'stroke' && vifs2.length === TRAITS_SEMIS + 3 && erreursJS.length === 0,
  )

  /**
   * ── 3. ── Trois traits qui se croisent, trois taps : la pile se pèle du plus
   * récent au plus ancien. C'est le comportement d'avant le correctif, et il ne
   * doit pas avoir bougé d'un cran — quand `order === id`, la nouvelle clef et
   * l'ancienne rendent la même permutation.
   */
  const troisPremiers = peles.slice(0, 3)
  j.cas(
    '3 · ordinaire · la pile se pèle du plus récent au plus ancien, inchangé',
    `${JSON.stringify(attendu.slice(0, 3))}`,
    `${JSON.stringify(troisPremiers)}`,
    coincident &&
      troisPremiers.length === 3 &&
      troisPremiers.every((id, i) => id === attendu[i]),
  )
} catch (e) {
  j.cas('exception', 'aucune', String(e && e.message ? e.message : e), false)
  console.error(e)
} finally {
  await fermer()
}

const b = j.bilan()
console.log(b.texte)
console.log('\nDONNÉES\n' + JSON.stringify({ decoupe: D, ordinaire: O }, null, 1))
process.exitCode = b.vert ? 0 : 1
