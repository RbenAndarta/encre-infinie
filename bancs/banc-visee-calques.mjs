/**
 * BANC DE LA VISÉE MULTI-CALQUES — le clic, les Ciseaux et la gomme désignent
 * LE MÊME trait, et c'est celui du DESSUS.
 *
 * ⚠️ CE QUE CE BANC MESURE, et où il le lit. L'oracle est le **DOCUMENT** :
 * quel `id` un geste a désigné, lu comme une DISPARITION dans `__encre.strokes`
 * (Suppr après le clic, `splitStroke` pour les Ciseaux, `removeStroke` pour la
 * gomme au trait). Une comparaison de pixels ne pourrait pas trancher — les
 * deux traits du cas ont la même couleur, et « il en reste un » ne dit pas
 * lequel (leçon n°48).
 *
 * LE DÉFAUT QU'IL ÉPINGLE. `pileSousPointe` triait `b.order - a.order ||
 * b.id - a.id` et IGNORAIT le rang de calque. Or sa portée (`inSelectionGroup`)
 * couvre le Primary ET les Secondary, et `order` est un compteur GLOBAL au
 * document, pas par calque. Un trait tracé EN DERNIER sur un calque du BAS
 * porte donc le plus grand `order` tout en s'affichant DESSOUS — et le clic
 * (`selectAt`) comme les Ciseaux (`couperAuxCiseaux`) prenaient `pile[0]`,
 * c'est-à-dire le trait visuellement CACHÉ, pendant qu'`eraseAt` multi-calques,
 * qui lit le rang D'ABORD, prenait celui du dessus. Deux vérités de visée pour
 * le même pixel.
 *
 * L'INVARIANT VRAI n'est donc pas « le clic est correct » mais **LES TROIS
 * GESTES LISENT LA MÊME CHOSE** — c'est le cas 4, et il est le seul qui
 * survivrait à une quatrième lecture de « qui est dessus ».
 *
 * LA GARDE DE PRÉMISSE QUI PORTE TOUT. Sans elle, ce banc mesurerait un
 * document où le trait du dessus est aussi le plus récent, et il serait VERT
 * sur un chemin jamais emprunté. Elle exige donc, sur la scène construite :
 *  - `order(BAS) > order(HAUT)` — le trait du bas est le plus RÉCENT ;
 *  - `rang(calque BAS) < rang(calque HAUT)` — et il est pourtant DESSOUS ;
 *  - la même chose lue par le rendu : dans `__encre.ordreEmpreinte()` (l'ordre
 *    exact où la cuisson à plat empile les traits), BAS vient AVANT HAUT ;
 *  - les DEUX sont sous la pointe — prouvé en les pelant tous les deux à la
 *    gomme, pas affirmé ;
 *  - le groupe de sélection couvre les deux calques (Secondary armé).
 *
 * LE CAS MONO-CALQUE est joué à côté : `order === id`, un seul rang, et il doit
 * rendre exactement la même chose qu'avant le correctif.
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

/** LE POINT où toute la question se joue : les deux traits s'y croisent. */
const PX = 650
const PY = 400

/** UN POINT OÙ SEUL LE TRAIT DU BAS PASSE — l'horizontale est longue, la
 * verticale non. Il sert à la contre-preuve d'instrument : un oracle qui
 * répondrait « HAUT » partout se ferait prendre ici. */
const PX_SEUL = 320

/** Épaisseur des traits, en px de dessin. 10 : bien au-dessus de la tolérance
 * de visée (8 px écran), donc le croisement est franc et le hit-test n'est pas
 * la variable mesurée. */
const EPAISSEUR = 10

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Le serveur de dev est PARTAGÉ : une sauvegarde dans `src/` fait recharger la
 * page entière (Vite), et toute lecture tombée dans la fenêtre lève. */
async function pret(page) {
  await page.waitForFunction(() => window.__encre != null, null, { timeout: 20000 })
}

/**
 * LE DOCUMENT, et rien d'autre — les quatre grandeurs dont ce banc parle, plus
 * l'empreinte d'EMPILEMENT (`ordreEmpreinte`), qui est la façon dont le RENDU
 * range les traits : calque puis `order`. Aucun compte de meshes, aucun chunk.
 */
const doc = (page) =>
  page.evaluate(() => ({
    traits: window.__encre.strokes.map((s) => ({
      id: s.id,
      order: s.order,
      layerId: s.layerId,
      rang: window.__encre.stack.orderIndex(s.layerId),
      deleted: s.deleted,
      erase: s.erase,
    })),
    empreinte: window.__encre.ordreEmpreinte(),
    actif: window.__encre.stack.activeId,
    secondary: [...window.__encre.stack.secondary],
    calques: window.__encre.state().calques.length,
  }))

/** Les ids VIVANTS, hors bandes de gomme. */
const vivants = (d) => d.traits.filter((s) => !s.deleted && !s.erase).map((s) => s.id)

/** Ce qu'un geste a fait DISPARAÎTRE du document — l'oracle de ce banc. */
const disparu = (avant, apres) => {
  const apresSet = new Set(vivants(apres))
  return vivants(avant).filter((id) => !apresSet.has(id))
}

/** Signature d'une scène, pour prouver que les trois gestes ont bien été joués
 * sur LE MÊME document (chacun est destructif, donc chacun repart d'une scène
 * neuve — sans cette égalité, les comparer serait un abus). */
const signature = (d) =>
  JSON.stringify({
    e: d.empreinte,
    t: d.traits
      .filter((s) => !s.deleted && !s.erase)
      .map((s) => [s.id, s.order, s.rang]),
    s: d.secondary,
  })

/** Pose un trait, en vérifiant qu'aucun élément DOM ne couvre son chemin. */
async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
}

/* ───────────────────────── le panneau de calques ───────────────────────── */

const ouvertCalques = (page) =>
  page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))

/** Ouvre / referme le panneau par SON bouton (`#btn-calques`, tools.ts ~912) —
 * jamais par `togglePopover`, que l'utilisateur n'a pas. */
async function panneauCalques(page, veut) {
  for (let i = 0; i < 3 && (await ouvertCalques(page)) !== veut; i++) {
    await page.click('#btn-calques')
    await page.waitForTimeout(140)
  }
  if ((await ouvertCalques(page)) !== veut) {
    throw new Error(`le panneau Calques refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  }
  await frame(page, 2)
}

/** Le « ＋ » de l'entête (layerpanel.ts ~196) : DERNIER bouton de `.entete`, les
 * trois pastilles qui le précèdent étant masquées au repos. */
async function ajouterCalque(page) {
  await page.click('#calques .entete button:last-child')
  await page.waitForTimeout(160)
  await frame(page, 2)
}

/** Une rangée se désigne par son `data-stack` — le RANG D'EMPILEMENT que le
 * panneau y écrit lui-même (layerpanel.ts ~540), pas une position à l'écran. */
const rangee = (rang) => `#calques .rangée[data-stack="${rang}"]`

/** Clic simple sur une rangée = ce calque devient le Primary (et la sélection
 * multiple tombe). */
async function activerCalque(page, rang) {
  await page.click(rangee(rang))
  await page.waitForTimeout(140)
  await frame(page, 2)
}

/** ⌘clic sur une rangée = Secondary (layerpanel.ts ~768) — le VRAI geste. */
async function armerSecondary(page, rang) {
  await page.click(rangee(rang), { modifiers: ['Meta'] })
  await page.waitForTimeout(140)
  await frame(page, 2)
}

/* ───────────────────────────── la gomme ───────────────────────────── */

const TITRE_TRAIT = 'Retire le trait entier touché (gomme vectorielle)'
const TITRE_TOUS =
  'La gomme mord tous les calques VISIBLES et NON VERROUILLÉS — un calque masqué ou verrouillé est épargné en silence'

/**
 * LA GOMME AU TRAIT, PORTÉE « TOUS LES CALQUES », par ses VRAIS contrôles.
 *
 * Les boutons n'ont pas d'`id` (`tools.ts` ~1206 et ~1237) : ils se désignent
 * par leur `title`, RELEVÉ dans le source et non deviné. Ils vivent dans le
 * popover `#brosses`, qu'un SECOND tap sur `#btn-gomme` ouvre (geste Procreate)
 * et qu'un troisième referme — sans quoi le popover couvrirait le canvas.
 */
async function gommeTousCalques(page) {
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_TRAIT}"]`)
  await page.waitForTimeout(120)
  await page.click(`button[title="${TITRE_TOUS}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
  return page.evaluate(() => ({
    mode: window.__encre.tools.eraserMode,
    reglage: window.__encre.porteeGomme().reglage,
    portee: window.__encre.porteeGomme().portee,
  }))
}

/* ─────────────────────────────── la scène ─────────────────────────────── */

/**
 * DEUX CALQUES, DEUX TRAITS, ET L'ORDRE À L'ENVERS.
 *
 * 1. le document neuf n'a qu'un calque (rang 0) ; `＋` en ajoute un AU-DESSUS
 *    de l'actif et l'active (layers.ts ~546) — c'est le calque du HAUT ;
 *    on y trace la VERTICALE : `order` le plus petit, rang le plus grand ;
 * 2. clic simple sur la rangée `data-stack="0"` : le Primary redescend au
 *    calque du BAS ;
 * 3. on y trace l'HORIZONTALE, donc APRÈS : `order` le plus GRAND, rang le plus
 *    PETIT — elle passe sous la verticale à l'écran ;
 * 4. ⌘clic sur la rangée `data-stack="1"` : le calque du HAUT devient
 *    Secondary, donc `inSelectionGroup` couvre les deux — c'est la portée du
 *    clic et des Ciseaux, et c'est ce qui rend le défaut atteignable.
 */
async function scene(page, cdp) {
  await recharger(page, { query: SEMIS })
  await pret(page)
  await panneauCalques(page, true)
  await ajouterCalque(page)
  await panneauCalques(page, false)

  await choisirOutil(page, 'stylo')
  const taille = await reglerTaille(page, EPAISSEUR)
  await tracer(page, cdp, segment(PX, PY - 70, PX, PY + 70, 20, 0.6))

  await panneauCalques(page, true)
  await activerCalque(page, 0)
  await panneauCalques(page, false)
  await tracer(page, cdp, segment(200, PY, 1000, PY, 60, 0.6))

  await panneauCalques(page, true)
  await armerSecondary(page, 1)
  await panneauCalques(page, false)

  const d = await doc(page)
  const vifs = d.traits.filter((s) => !s.deleted && !s.erase)
  // Les DEUX traits du banc sont les deux derniers posés — le semis est plus
  // ancien, donc d'`order` inférieur. HAUT / BAS se nomment ensuite par le RANG
  // DE CALQUE et jamais par l'ordre de tracé : c'est la grandeur dont ce banc
  // parle, et la nommer autrement ferait du banc sa propre prémisse.
  const zone = [...vifs].sort((a, b) => b.order - a.order).slice(0, 2)
  const haut = zone.reduce((m, s) => (m === null || s.rang > m.rang ? s : m), null)
  const bas = zone.reduce((m, s) => (m === null || s.rang < m.rang ? s : m), null)
  return { d, haut, bas, taille, vifs }
}

/** LA SCÈNE MONO-CALQUE — deux traits qui se croisent sur UN calque, donc
 * `order === id` et un seul rang. Le cas de tous les jours. */
async function sceneMono(page, cdp) {
  await recharger(page, { query: SEMIS })
  await pret(page)
  await choisirOutil(page, 'stylo')
  await reglerTaille(page, EPAISSEUR)
  await tracer(page, cdp, segment(PX, PY - 70, PX, PY + 70, 20, 0.6))
  await tracer(page, cdp, segment(200, PY, 1000, PY, 60, 0.6))
  const d = await doc(page)
  return { d, vifs: d.traits.filter((s) => !s.deleted && !s.erase) }
}

/* ────────────────────────────── les gestes ────────────────────────────── */

/** LE CLIC (T3) : un tap avec l'outil de sélection DÉSIGNE, il ne mute rien —
 * on lui fait donc dire son choix par Suppr, dont l'effet est dans le DOCUMENT.
 * Le compte de sélection est lu AVANT la touche : si le clic avait pris 0 ou 2
 * traits, la suppression mentirait sur ce qu'il a désigné. */
async function clicDesigne(page, cdp, x, y) {
  await choisirOutil(page, 'selection')
  const gene = await obstacle(page, [[x, y]])
  if (gene !== null) throw new Error(`clic masqué : ${gene}`)
  const avant = await doc(page)
  await geste(cdp, [[x, y, 0.6]])
  await frame(page, 3)
  const pris = await page.evaluate(() => window.__encre.state().selection)
  await page.keyboard.press('Delete')
  await frame(page, 3)
  return { pris, designe: disparu(avant, await doc(page)) }
}

/** LES CISEAUX (T10) : le posé coupe `pile[0]`, et `splitStroke` retire le
 * parent en posant ses morceaux — la disparition EST la désignation. */
async function ciseauxDesigne(page, cdp, x, y) {
  await choisirOutil(page, 'ciseaux')
  const gene = await obstacle(page, [[x, y]])
  if (gene !== null) throw new Error(`ciseaux masqués : ${gene}`)
  const avant = await doc(page)
  await geste(cdp, [[x, y, 0.6]])
  await frame(page, 4)
  const apres = await doc(page)
  return {
    designe: disparu(avant, apres),
    morceaux: vivants(apres).length - vivants(avant).length + 1,
  }
}

/** UN TAP DE GOMME (portée multi-calques déjà réglée), et ce qu'il a retiré. */
async function gommeDesigne(page, cdp, x, y) {
  const avant = await doc(page)
  const gene = await obstacle(page, [[x, y]])
  if (gene !== null) throw new Error(`gomme masquée : ${gene}`)
  await geste(cdp, [[x, y, 0.6]])
  await frame(page, 3)
  return disparu(avant, await doc(page))
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

const j = journal('BANC VISÉE MULTI-CALQUES — clic, Ciseaux et gomme désignent le MÊME trait')
const { page, cdp, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
const navs = []
const erreursJS = []
page.on('framenavigated', (f) => navs.push(f.url()))
page.on('pageerror', (e) => erreursJS.push(String(e)))

const D = { scene: null, clic: null, ciseaux: null, gomme: null, mono: null, seul: null }

try {
  await pret(page)

  /* ── SCÈNE 1 : LE CLIC ── */
  const s1 = await scene(page, cdp)
  const { haut, bas } = s1
  const sig1 = signature(s1.d)
  const iBas = s1.d.empreinte.indexOf(bas?.id)
  const iHaut = s1.d.empreinte.indexOf(haut?.id)
  const clic = await clicDesigne(page, cdp, PX, PY)
  D.scene = { haut, bas, iBas, iHaut, empreinte: s1.d.empreinte, taille: s1.taille }
  D.clic = clic

  /* ── SCÈNE 2 : LES CISEAUX ── */
  const s2 = await scene(page, cdp)
  const sig2 = signature(s2.d)
  const ciseaux = await ciseauxDesigne(page, cdp, PX, PY)
  D.ciseaux = ciseaux

  /* ── SCÈNE 3 : LA GOMME MULTI-CALQUES, et la preuve que les DEUX sont là ── */
  const s3 = await scene(page, cdp)
  const sig3 = signature(s3.d)
  const reglages = await gommeTousCalques(page)
  const g1 = await gommeDesigne(page, cdp, PX, PY)
  const g2 = await gommeDesigne(page, cdp, PX, PY)
  D.gomme = { reglages, premier: g1, second: g2 }

  /* ── SCÈNE 4 : le point où SEUL le trait du bas passe (contre-preuve) ── */
  const s4 = await scene(page, cdp)
  const sig4 = signature(s4.d)
  const seul = await clicDesigne(page, cdp, PX_SEUL, PY)
  D.seul = seul

  /* ───────────────────────── LA PRÉMISSE ───────────────────────── */

  const memeScene = sig1 === sig2 && sig1 === sig3 && sig1 === sig4
  const premisse =
    navs.length === 4 && // les quatre `recharger` du banc, et rien d'autre
    erreursJS.length === 0 &&
    haut !== null &&
    bas !== null &&
    s1.d.calques === 2 &&
    s1.vifs.length === TRAITS_SEMIS + 2 &&
    bas.order > haut.order && // le trait du BAS est le plus RÉCENT
    bas.rang < haut.rang && // et il est pourtant SOUS l'autre
    iBas >= 0 &&
    iHaut >= 0 &&
    iBas < iHaut && // …ce que le RENDU confirme, par son propre tri
    s1.d.secondary.length === 1 &&
    s1.d.secondary[0] === haut.layerId && // la portée du clic couvre les deux
    s1.d.actif === bas.layerId &&
    memeScene && // les quatre scènes sont LE MÊME document
    g1.length === 1 &&
    g2.length === 1 &&
    new Set([...g1, ...g2]).size === 2 &&
    new Set([...g1, ...g2]).has(haut.id) &&
    new Set([...g1, ...g2]).has(bas.id) && // …et les DEUX sont sous la pointe
    reglages.mode === 'stroke' &&
    reglages.reglage === 'tous' &&
    reglages.portee?.length === 2

  j.cas(
    'prémisse · le trait le plus RÉCENT est sur le calque du DESSOUS, et les deux sont sous la pointe',
    'order(BAS) > order(HAUT), rang(BAS) < rang(HAUT), BAS avant HAUT dans l’empreinte de rendu,' +
      ' Secondary armé sur le calque du HAUT, les deux pelés en 2 taps de gomme',
    haut === null || bas === null
      ? 'scène incomplète'
      : `HAUT id ${haut.id}/order ${haut.order}/rang ${haut.rang}` +
        ` · BAS id ${bas.id}/order ${bas.order}/rang ${bas.rang}` +
        ` · empreinte ${JSON.stringify(s1.d.empreinte)} (BAS en ${iBas}, HAUT en ${iHaut})` +
        ` · secondary ${JSON.stringify(s1.d.secondary)} · actif ${s1.d.actif}` +
        ` · taille ${s1.taille} · gomme ${reglages.reglage}/${reglages.mode}` +
        ` · pelés ${JSON.stringify([g1, g2])} · scènes identiques ${memeScene}` +
        ` · ${navs.length} navigation(s), ${erreursJS.length} erreur(s) JS`,
    premisse,
  )

  /* ───────────────────────────── LES CAS ───────────────────────────── */

  /** ── 1 ── LE CLIC prend le trait du DESSUS. C'est la ligne qui change de
   * valeur avec le correctif : sans lui, elle rend l'`id` du trait CACHÉ. */
  j.cas(
    '1 · le clic désigne le trait du DESSUS (rang de calque d’abord)',
    `id ${haut?.id} (order ${haut?.order}, rang ${haut?.rang})`,
    `id ${clic.designe.join(',')} · sélection ${clic.pris}`,
    premisse && clic.pris === 1 && clic.designe.length === 1 && clic.designe[0] === haut.id,
  )

  /** ── 2 ── LES CISEAUX coupent le même trait : ils partagent le viseur. */
  j.cas(
    '2 · les Ciseaux coupent le trait du DESSUS, et en deux morceaux',
    `id ${haut?.id} coupé, 2 morceaux`,
    `id ${ciseaux.designe.join(',')} · ${ciseaux.morceaux} morceau(x)`,
    premisse &&
      ciseaux.designe.length === 1 &&
      ciseaux.designe[0] === haut.id &&
      ciseaux.morceaux === 2,
  )

  /** ── 3 ── LA GOMME multi-calques pèle le même trait la première. */
  j.cas(
    '3 · la gomme multi-calques pèle le trait du DESSUS en premier',
    `id ${haut?.id}`,
    `id ${g1.join(',')} puis id ${g2.join(',')}`,
    premisse && g1.length === 1 && g1[0] === haut.id,
  )

  /**
   * ── 4 ── L'INVARIANT. Ce n'est pas « le clic a raison », c'est « les trois
   * lisent la même chose » : c'est lui qui tomberait si une CINQUIÈME lecture
   * de « qui est dessus » apparaissait quelque part, même correcte à ses
   * propres yeux.
   */
  const trio = [clic.designe[0], ciseaux.designe[0], g1[0]]
  j.cas(
    '4 · LES TROIS GESTES S’ACCORDENT sur le même id',
    'clic === Ciseaux === gomme',
    `clic ${trio[0]} · Ciseaux ${trio[1]} · gomme ${trio[2]}`,
    premisse &&
      trio.every((v) => v !== undefined) &&
      new Set(trio).size === 1,
  )

  /**
   * ── CP1 · SABOTAGE DE L'INSTRUMENT ── Un oracle qui répondrait « HAUT »
   * quoi qu'il arrive passerait les trois cas ci-dessus. On le sabote donc en
   * visant un pixel où SEULE l'horizontale passe : il doit y voir BAS.
   *
   * Contrairement à CP2, celle-ci ne meurt PAS le jour du correctif (leçon
   * n°104) — elle interroge la capacité du banc à VOIR un trait différent, pas
   * l'état du sujet.
   */
  j.cas(
    'CP1 · « l’oracle rend le trait du HAUT quel que soit le pixel visé »',
    `en (${PX_SEUL}, ${PY}), où seule l’horizontale passe : id ${haut?.id}`,
    `id ${seul.designe.join(',')} · sélection ${seul.pris}`,
    premisse && seul.designe.length === 1 && seul.designe[0] === haut.id,
    { contrePreuve: true },
  )

  /**
   * ── CP2 · LA RÈGLE D'AVANT ── « le clic prend le plus grand `order` sous la
   * pointe ». Mesurée VRAIE, elle signait le défaut : c'est elle qui faisait
   * désigner le trait caché. Elle DOIT tomber.
   */
  j.cas(
    'CP2 · « le clic prend le plus grand `order` sous la pointe, sans regarder le calque »',
    `id ${bas?.id} (order ${bas?.order}, le plus grand)`,
    `id ${clic.designe.join(',')}`,
    premisse && clic.designe.length === 1 && clic.designe[0] === bas.id,
    { contrePreuve: true },
  )

  /* ── SCÈNE 5 : LE CAS MONO-CALQUE, inchangé au chiffre ── */
  const s5 = await sceneMono(page, cdp)
  const vifs5 = s5.vifs
  const coincident = vifs5.every((s) => s.order === s.id && s.rang === 0)
  const attenduMono = [...vifs5].sort((a, b) => b.order - a.order)[0] ?? null
  const clicMono = await clicDesigne(page, cdp, PX, PY)
  D.mono = { coincident, attendu: attenduMono, clic: clicMono, traits: vifs5.length }

  j.cas(
    'prémisse · document MONO-CALQUE : un seul rang, `order === id` partout',
    `${TRAITS_SEMIS + 2} traits, rang 0 partout, order === id`,
    `${vifs5.length} traits · ${vifs5.map((s) => `${s.id}/${s.order}/r${s.rang}`).join(' ')}` +
      ` · ${navs.length} navigation(s) au total, ${erreursJS.length} erreur(s) JS`,
    coincident && vifs5.length === TRAITS_SEMIS + 2 && erreursJS.length === 0,
  )

  /** ── 5 ── Un seul rang : la nouvelle clef et l'ancienne rendent la MÊME
   * permutation, et le clic prend toujours le plus récent. */
  j.cas(
    '5 · mono-calque · le clic prend le plus récent, inchangé',
    `id ${attenduMono?.id} (order ${attenduMono?.order})`,
    `id ${clicMono.designe.join(',')} · sélection ${clicMono.pris}`,
    coincident &&
      clicMono.pris === 1 &&
      clicMono.designe.length === 1 &&
      clicMono.designe[0] === attenduMono.id,
  )
} catch (e) {
  j.cas('exception', 'aucune', String(e && e.message ? e.message : e), false)
  console.error(e)
} finally {
  await fermer()
}

const b = j.bilan()
console.log(b.texte)
console.log('\nDONNÉES\n' + JSON.stringify(D, null, 1))
process.exitCode = b.vert ? 0 : 1
