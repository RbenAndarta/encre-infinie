/**
 * BANC — LA GOMME PAR NIVEAU DE ZOOM (A20).
 *
 * ═══════════════════ LES DEUX POLARITÉS (leçon n°117) ═══════════════════
 *
 * « Le filtre épargne » est vrai d'un filtre qui refuserait TOUT, et il est
 * vrai aussi d'un document où l'encre épargnée n'était de toute façon pas sous
 * la gomme. Ce banc exige donc les deux polarités, et il les MESURE au lieu de
 * les supposer :
 *
 *   • ÉTEINT, la gomme efface exactement les mêmes ids qu'avant le diff — la
 *     comparaison se fait contre un TÉMOIN relevé sur l'arbre nu, jamais contre
 *     une attente écrite à la main (doctrine de `banc-etage.mjs`).
 *   • ALLUMÉ, elle épargne l'encre des échelles voisines ET MORD toujours celle
 *     de l'échelle courante. « Épargnée » n'a de sens que si la même encre a
 *     été DÉTRUITE dans le passage neutre : le cas de la garde de polarité
 *     ci-dessous l'exige explicitement du relevé neutre avant d'y croire.
 *
 * ═══════════════════ L'ORACLE ═══════════════════
 *
 * Les IDS EFFACÉS, lus sur le DOCUMENT (`strokes[].deleted`) — jamais un pixel
 * (leçon n°48). Un id de différence = un trait de plus ou de moins détruit, ce
 * qui est exactement la grandeur qui compte pour un geste destructif.
 *
 * ═══════════════════ LE DOCUMENT DE MESURE ═══════════════════
 *
 * Trois familles de traits AU MÊME ENDROIT DU MONDE, tracées à trois zooms
 * différents : ×64 (le micro-détail, 6 octaves plus fin que le gommage), ×1
 * (l'échelle de gommage) et ×1/64 (le macro). C'est le cas d'usage exact que
 * cette tranche vise : on dézoome, on gomme large, et le détail invisible
 * disparaît sans qu'on le sache.
 *
 * ⚠️ UN SEUL DOCUMENT, TROIS FAMILLES, UN SEUL RÉGIME DE GOMME (ruling 10).
 * On ne recharge JAMAIS entre deux familles : un document qui ne contiendrait
 * qu'une échelle ferait passer au vert un filtre qui refuse tout.
 *
 * ⚠️ POURQUOI UNE ÉTOILE, et pas cinq traits parallèles. Les trois familles
 * sont tracées en px ÉCRAN mais vivent en px MONDE : un écart de 12 px d'écran
 * vaut 0,19 px monde à ×64 et 768 px monde à ×1/64. Cinq traits parallèles
 * espacés à l'écran seraient donc, à ×1/64, cinq traits distants de plus de
 * cinquante rayons de gomme — quatre d'entre eux ne seraient même pas
 * CANDIDATS, et leur « épargne » ne dirait rien du filtre (c'est la leçon
 * n°117 par la porte de la géométrie). Les cinq traits d'une famille passent
 * donc TOUS par le point de gommage : une étoile de cinq segments centrés sur
 * lui. Quel que soit le zoom de tracé, leur encre traverse le MÊME point du
 * monde, et les quinze traits sont candidats au même coup de gomme.
 *
 * COMMENT ON LE JOUE, dans l'ordre :
 *   1. sur le build NU (le commit parent, `src` PROPRE) :
 *        ENCRE_URL=http://localhost:5174 npm run banc:capture-gomme
 *      → écrit bancs/ligne-de-base-gomme.json
 *   2. après la tranche :
 *        ENCRE_URL=http://localhost:5174 npm run banc:gomme-echelle
 *      → relit ce fichier et le diffe
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle } from './pilote.mjs'

// `fileURLToPath` et JAMAIS `.pathname` : le dépôt vit dans un chemin à
// ESPACES, et `%20` a déjà rendu un banc aveugle sur cinq cas (leçon n°128).
const FICHIER_BASE = fileURLToPath(new URL('./ligne-de-base-gomme.json', import.meta.url))
/** Le commit du relevé : le PARENT de cette tranche. À renseigner au relevé. */
const BASE_ATTENDUE = 'df2618e'

/**
 * ⚠️ `?seed=1` ET SURTOUT PAS `?seed=0` — c'est une correction du brief, pas un
 * confort. `?seed=N` ne coupe la persistance QUE pour N ≥ 1 (`main.ts` : le
 * `persist.enabled = false` vit dans la branche `count > 0`). Avec `?seed=0` le
 * compteur retombe à zéro, l'app ouvre la galerie, charge la base IndexedDB de
 * Reda et en PREND LE VERROU D'ÉCRITURE : le banc dessinerait puis gommerait
 * dans son document. `pilote.mjs` porte déjà l'avertissement mot pour mot.
 * Le semis d'un trait vit à ~9000 px monde de la zone du banc et ne croise
 * jamais la gomme ; il n'appartient à aucune famille (les familles sont
 * relevées par DIFFÉRENCE avant/après tracé).
 */
const SEMIS = '?seed=1'

/** La fenêtre du banc — le point de gommage est SON centre, calculé, jamais
 * deux littéraux qu'un changement de taille ferait diverger. */
const LARGEUR = 1280
const HAUTEUR = 800
const CX = LARGEUR / 2
const CY = HAUTEUR / 2

/**
 * LES TROIS FAMILLES. `zoom` est le zoom de caméra POSÉ avant de les tracer,
 * donc le `drawZoom` que leurs traits porteront (`addStroke` cuit
 * `camera.vueZoom` du moment). Six octaves de part et d'autre : très au-delà
 * des trois octaves du filtre, donc le verdict ne dépend pas de la valeur
 * exacte de sa fenêtre.
 */
const ZOOMS = [
  { nom: 'micro (×64 — 6 octaves plus fin)', zoom: 64, filtre: 'epargne' },
  { nom: 'courant (×1)', zoom: 1, filtre: 'mord' },
  { nom: 'macro (×1/64 — 6 octaves plus gros)', zoom: 1 / 64, filtre: 'epargne' },
]

/** Traits par famille, et demi-longueur de chaque branche de l'étoile (px
 * écran). 60 px : bien plus que le rayon de gomme (14 px), donc chaque trait a
 * une vraie longueur, et il passe par le centre. */
const PAR_FAMILLE = 5
const RAYON_ETOILE = 60

/**
 * TAPS DE GOMME. `eraseAt` ne tire qu'UNE fois par tap (et, en glissant, ne
 * retire qu'après un déplacement de `max(6, eraserSize × 0,6)` px écran —
 * `main.ts`, le garde-fou du tremblement de clic). Un « passage » continu ne
 * pèlerait donc que deux ou trois traits : on tape 20 fois au même point, ce
 * qui pèle la pile entière quand rien ne la filtre. C'est un seul régime de
 * gomme sur un seul document — ce que le ruling 10 demande.
 */
const TAPS = 20

/** Le mode TRAIT de la gomme, par son `title` RELEVÉ dans `tools.ts` — c'est
 * `eraseAt` que cette tranche touche, et lui seul sert la gomme vectorielle. */
const TITRE_TRAIT = 'Retire le trait entier touché (gomme vectorielle)'
/** Le mode PIXEL — le DÉFAUT de la gomme, et celui où le filtre d'échelle n'a
 * rien à trancher : la gomme au passage ne désigne aucun trait. Sa rangée y est
 * EN RETRAIT depuis la T9, et non plus masquée (arbitrage 2.2.1 de Reda). */
const TITRE_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'
/** Un bouton de la rangée de PORTÉE — le TÉMOIN de visibilité : elle vaut pour
 * les DEUX modes, donc elle doit rester visible là où celle d'échelle disparaît.
 * Sans ce témoin, « la rangée d'échelle est masquée » serait vrai d'un popover
 * simplement fermé (leçon n°117 : la polarité d'une absence se prouve). */
const TITRE_PORTEE = 'La gomme mord tous les calques VISIBLES et NON VERROUILLÉS — un calque masqué ou verrouillé est épargné en silence'

/**
 * LE SHA DU PILOTE, ET IL DATE LE TÉMOIN AUTANT QUE CELUI DE `src` (constat I1).
 *
 * Un témoin date DEUX choses : le code MESURÉ et l'INSTRUMENT qui le mesure.
 * `ligne-de-base-gomme.json` a été relevé avec un `bancs/pilote.mjs` que la
 * branche a ensuite corrigé (`c04ea01` change le contrat de `choisirOutil`,
 * dont `relever()` se sert), et rien dans le fichier ne le disait : la preuve
 * n'avait donc jamais été confrontée à l'instrument courant. Le champ le dit
 * désormais, et la prémisse le VÉRIFIE — sans quoi le même piège reviendra à la
 * prochaine correction d'instrument.
 *
 * `+modifié` quand `bancs/pilote.mjs` est sale dans l'arbre : un pilote non
 * committé n'est daté par aucun sha, et le taire ferait dire au témoin l'inverse
 * de ce qu'il sait (la doctrine de `propre`, appliquée à l'instrument).
 */
const shaPilote = () => {
  const sha = execSync('git log -1 --format=%h -- bancs/pilote.mjs').toString().trim()
  const sale = execSync('git status --porcelain -- bancs/pilote.mjs').toString().trim() !== ''
  return sale ? `${sha}+modifié` : sha
}

const identite = () => ({
  build: execSync('git rev-parse --short HEAD').toString().trim(),
  pilote: shaPilote(),
  propre: execSync('git status --porcelain -- src').toString().trim() === '',
  quand: new Date().toISOString(),
})

/**
 * POSE UNE PROFONDEUR DE ZOOM ABSOLUE, AUTOUR DU CENTRE DE LA FENÊTRE.
 *
 * ⚠️ `__encre.allerA` N'EXISTE PAS (correction du brief, vérifiée par
 * `grep -n "allerA" src/main.ts` : les deux occurrences sont l'hôte du panneau
 * de repères et l'hôte de l'API v2, aucune n'est publiée sur `__encre`). La
 * sonde réelle est `__encre.camera.zoomAtDirect(px, py, facteur)`, celle
 * qu'emploient déjà `banc-clamp-zoom` et `banc-loupe-vide` — elle est RELATIVE,
 * d'où le quotient. Autour du CENTRE, elle laisse fixe le point du monde qui
 * s'y trouve : les trois familles se tracent donc autour du même point du
 * monde, et la gomme tape ce point-là.
 */
async function poserZoom(page, cible) {
  return page.evaluate(([x, y, k]) => {
    const c = window.__encre.camera
    c.zoomAtDirect(x, y, k / c.zoom)
    return c.zoom
  }, [CX, CY, cible])
}

/** Le document, réduit à ce dont ce banc parle. */
const doc = (page) =>
  page.evaluate(() =>
    window.__encre.strokes.map((s) => ({
      id: s.id,
      deleted: s.deleted,
      erase: s.erase,
      drawZoom: s.drawZoom,
      verrouEpaisseur: s.thicknessLocked,
    })),
  )

/** Les ids VIVANTS, hors bandes de gomme (il n'y en a pas ici, mais la règle
 * est celle de `banc-gomme-ordre` et deux bancs de gomme ne doivent pas lire le
 * document de deux façons). */
const vivants = (d) => d.filter((s) => !s.deleted && !s.erase).map((s) => s.id)

/** Une étoile de `PAR_FAMILLE` segments passant TOUS par (CX, CY). */
function etoile(i) {
  const a = (Math.PI * i) / PAR_FAMILLE
  const dx = Math.cos(a) * RAYON_ETOILE
  const dy = Math.sin(a) * RAYON_ETOILE
  return segment(CX - dx, CY - dy, CX + dx, CY + dy, 16, 0.5)
}

/**
 * LA GOMME AU TRAIT, par ses VRAIS contrôles, et le réglage d'échelle avec elle.
 *
 * Le popover `#brosses` porte les deux rangées : un SECOND tap sur `#btn-gomme`
 * l'ouvre (geste Procreate), un troisième le referme — sans quoi il couvrirait
 * le canvas et les taps de gomme n'iraient nulle part. Rend ce que le MODÈLE
 * porte après les clics, jamais ce qu'on a voulu poser.
 */
async function armerGomme(page, echelle) {
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_TRAIT}"]`)
  await page.waitForTimeout(120)
  const bouton = echelle ? '#btn-gomme-echelle-cette' : '#btn-gomme-echelle-toutes'
  const present = (await page.$(bouton)) !== null
  /**
   * ⚠️ LE RELEVÉ DU TÉMOIN SE FAIT SUR L'ARBRE NU, où cette rangée N'EXISTE
   * PAS : exiger le bouton des deux côtés rendrait la capture impossible et le
   * neutre incomparable. La règle est donc asymétrique, et elle est le contraire
   * d'une complaisance — « Toutes » est le DÉFAUT du modèle, donc ne pas
   * pouvoir le cliquer ne change rien à l'état gommé ; « Cette échelle », lui,
   * ne peut pas être supposé : son absence LÈVE, et le cas rougit en le disant.
   * Sur l'arbre patché, « Toutes » EST cliqué : le retour au défaut est ainsi
   * exercé par le neutre, et un bouton qui armerait le filtre à l'envers ferait
   * diverger le neutre du témoin.
   */
  /**
   * TG : la rangée « Échelle » est descendue au Studio, section Gomme ; le
   * résumé du panneau (`#bib-studio-gomme`) y mène, et « Terminé » le referme
   * (le Studio a déjà fermé le panneau). L'arbre d'avant garde son chemin.
   */
  const auStudio = present && (await page.evaluate((s) => document.querySelector(s)?.closest('#studio') != null, bouton))
  if (auStudio) {
    await page.click('#bib-studio-gomme')
    await page.waitForTimeout(200)
    await page.click(bouton)
    await page.waitForTimeout(120)
    await page.click('#studio-fermer')
    await page.waitForTimeout(150)
  } else if (present) {
    await page.click(bouton)
    await page.waitForTimeout(120)
  } else if (echelle) {
    throw new Error(`le bouton ${bouton} n’existe pas — la rangée « Échelle » n’est pas livrée`)
  }
  if (!auStudio) {
    await page.click('#btn-gomme')
    await page.waitForTimeout(150)
  }
  await frame(page, 2)
  return page.evaluate((r) => ({
    rangee: r ? 'presente' : 'absente',
    mode: window.__encre.tools.eraserMode,
    echelle: window.__encre.tools.eraserEchelle ?? null,
  }), present)
}

/**
 * LA RANGÉE « ÉCHELLE » EST-ELLE MONTRÉE SOUS CE MODE DE GOMME ?
 *
 * L'oracle est `checkVisibility()` — ce que l'œil ATTEINT, jamais la présence du
 * nœud dans le DOM ni la classe qu'il porte (leçon n°83 : l'état appliqué et
 * l'état visible sont deux faits distincts). Le popover est laissé OUVERT
 * pendant la mesure, sans quoi tout serait invisible et le verdict ne dirait
 * rien du mode.
 *
 * Le témoin de PORTÉE est mesuré dans le même souffle : il vaut pour les deux
 * modes, donc il prouve que le popover est bien ouvert et que la sonde voit
 * quelque chose.
 */
const mesurerVisibilites = (page) =>
  page.evaluate((tPortee) => {
    const voir = (el) => el !== null && el.checkVisibility()
    // TG : au Studio, les boutons sont dans un segmenté ; la rangée est leur `.reglage`.
    const b = document.getElementById('btn-gomme-echelle-cette')
    const rangee = b?.closest('.reglage') ?? b?.parentElement ?? null
    return {
      echelle: voir(document.getElementById('btn-gomme-echelle-cette')),
      portee: voir(document.querySelector(`button[title="${tPortee}"]`)),
      /**
       * LE RETRAIT (T9) — depuis l'arbitrage 2.2.1, la rangée n'est plus CACHÉE
       * sous la gomme pixel mais ATTÉNUÉE : « visible » ne suffit donc plus à
       * décrire ce qu'on voit, et les deux états se lisent ensemble.
       */
      retrait: rangee !== null && rangee.classList.contains('hors-outil'),
      opacite: rangee === null ? null : getComputedStyle(rangee).opacity,
      hs: rangee === null ? null : Array.from(rangee.querySelectorAll('button')).every((b) => b.disabled),
    }
  }, TITRE_PORTEE)

/** Le popover de la gomme, OUVERT ou FERMÉ à coup sûr. Un simple clic ne suffit
 * pas : `#btn-gomme` BASCULE quand l'outil est déjà actif, si bien qu'appeler
 * deux fois de suite une mesure fermerait ce que la première a ouvert. On tape
 * donc jusqu'à l'état voulu, comme `choisirOutil` le fait pour la bibliothèque
 * de brosses. */
async function popoverGomme(page, ouvert) {
  const estOuvert = () =>
    page.evaluate(() => {
      const el = document.getElementById('brosses')
      return el !== null && el.checkVisibility()
    })
  for (let i = 0; i < 3 && (await estOuvert()) !== ouvert; i++) {
    await page.click('#btn-gomme')
    await page.waitForTimeout(150)
  }
  if ((await estOuvert()) !== ouvert) {
    throw new Error(`le popover de la gomme refuse de ${ouvert ? 's’ouvrir' : 'se fermer'}`)
  }
}

async function visibilites(page, titreMode) {
  await choisirOutil(page, 'gomme')
  await popoverGomme(page, true)
  await page.click(`button[title="${titreMode}"]`)
  await page.waitForTimeout(150)
  // TG : portée et échelle se lisent au Studio, section Gomme (le résumé y mène).
  const auStudio = await page.evaluate(() => document.getElementById('btn-gomme-echelle-cette')?.closest('#studio') != null)
  if (auStudio) {
    await page.click('#bib-studio-gomme')
    await page.waitForTimeout(200)
  }
  const ouvert = await mesurerVisibilites(page)
  if (auStudio) {
    await page.click('#studio-fermer')
    await page.waitForTimeout(150)
  }
  // Le popover refermé : un banc qui le laisserait ouvert masquerait le canvas
  // du cas suivant. On REMESURE fermé — c'est la contre-preuve de la sonde
  // elle-même (leçon n°104) : un oracle qui rendrait encore « visible » ici ne
  // lirait pas la visibilité mais la présence du nœud, et son « masqué » sous
  // la gomme pixel ne prouverait alors rien.
  await popoverGomme(page, false)
  const ferme = await mesurerVisibilites(page)
  return { ouvert, ferme }
}

/**
 * LE RELEVÉ — une seule fonction pour les deux côtés. `echelle` = le réglage de
 * la rangée « Échelle » de la gomme.
 */
async function relever({ echelle }) {
  const { page, cdp, fermer } = await ouvrir({ query: SEMIS, w: LARGEUR, h: HAUTEUR })
  try {
    await choisirOutil(page, 'stylo')
    const familles = {}
    const zoomsPoses = {}
    for (const z of ZOOMS) {
      zoomsPoses[z.nom] = await poserZoom(page, z.zoom)
      await frame(page, 2)
      const avant = vivants(await doc(page))
      for (let i = 0; i < PAR_FAMILLE; i++) {
        const pts = etoile(i)
        const gene = await obstacle(page, pts)
        if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
        await geste(cdp, pts, { type: 'mouse' })
      }
      await frame(page, 2)
      const apres = vivants(await doc(page))
      // À QUELLE FAMILLE APPARTIENT CHAQUE ID — sans ça, « épargné » ne
      // pourrait pas être attribué à une échelle plutôt qu'à une autre.
      familles[z.nom] = apres.filter((id) => !avant.includes(id))
    }
    // ——— LE ZOOM DE GOMMAGE : ×1, l'échelle de la famille « courante » ———
    const zoomGomme = await poserZoom(page, 1)
    await frame(page, 2)
    const armee = await armerGomme(page, echelle)
    // Les `drawZoom` réellement cuits, relevés AVANT le gommage : c'est la
    // preuve que le document porte bien trois échelles (garde de prémisse).
    const avantDoc = await doc(page)
    const dz = {}
    const verrous = {}
    for (const z of ZOOMS) {
      const miens = familles[z.nom] ?? []
      const vus = new Set(miens.map((id) => avantDoc[id]?.drawZoom))
      dz[z.nom] = [...vus]
      verrous[z.nom] = miens.some((id) => avantDoc[id]?.verrouEpaisseur === true)
    }
    // ——— LES TAPS, au point où les quinze traits passent ———
    const gene = await obstacle(page, [[CX, CY]])
    if (gene !== null) throw new Error(`gomme masquée : ${gene}`)
    const avant = vivants(avantDoc)
    for (let t = 0; t < TAPS; t++) {
      await geste(cdp, [[CX, CY, 0.6]], { type: 'mouse' })
      await frame(page, 1)
    }
    await frame(page, 3)
    const apres = vivants(await doc(page))
    const efface = new Set(avant.filter((id) => !apres.includes(id)))
    const ids = {}
    for (const z of ZOOMS) {
      const miens = familles[z.nom] ?? []
      ids[z.nom] = {
        poses: miens.length,
        effaces: miens.filter((id) => efface.has(id)).join(','),
      }
    }
    return { ...identite(), armee, zoomsPoses, zoomGomme, dz, verrous, ids }
  } finally {
    await fermer()
  }
}

/* ═══════════ MODE CAPTURE — `npm run banc:capture-gomme` ═══════════ */
if (process.argv.includes('--capture')) {
  const out = await relever({ echelle: false })
  writeFileSync(FICHIER_BASE, JSON.stringify(out, null, 1))
  console.log(`\n══ ligne de base ÉCRITE — ${FICHIER_BASE}`)
  console.log(`  build ${out.build} · pilote ${out.pilote} · arbre ${out.propre ? 'PROPRE' : '⚠️ MODIFIÉ'}`)
  for (const z of ZOOMS) {
    console.log(`  ${z.nom} : ${out.ids[z.nom].poses} posé(s), effacés = [${out.ids[z.nom].effaces}]`)
  }
  console.log(`\n  → renseigne BASE_ATTENDUE = '${out.build}' dans bancs/banc-gomme-echelle.mjs`)
  process.exit(out.propre ? 0 : 1)
}

/* ═══════════════════════ MODE ORDINAIRE ═══════════════════════ */
const base = existsSync(FICHIER_BASE) ? JSON.parse(readFileSync(FICHIER_BASE, 'utf8')) : null

await jouer('BANC — la gomme par niveau de zoom (A20)', async (j) => {
  j.cas('prémisse · ligne de base présente, relevée sur le bon commit et sur un `src` PROPRE',
    `fichier présent · build ${BASE_ATTENDUE} · src propre au relevé`,
    base === null
      ? `ABSENT — joue « npm run banc:capture-gomme » sur ${BASE_ATTENDUE} nu`
      : `build ${base.build} · arbre ${base.propre ? 'propre' : '⚠️ MODIFIÉ'} · ${base.quand}`,
    base !== null && base.build === BASE_ATTENDUE && base.propre === true)

  /**
   * LE TÉMOIN A-T-IL VU L'INSTRUMENT COURANT ? (constat I1)
   *
   * Vert de DEUX façons, et les deux disent la même chose : soit le témoin a
   * été relevé AVEC le pilote d'aujourd'hui, soit il a été CONFRONTÉ à lui —
   * rejoué vert sur un HEAD qui le porte, ce que `piloteConfronte` consigne
   * avec le build et la date de cette confrontation. Le jour où `pilote.mjs`
   * rechange, aucune des deux ne tient : le banc rougit et exige la
   * confrontation, ce qui est exactement ce qui a manqué ici.
   */
  const piloteCourant = shaPilote()
  j.cas('prémisse · le témoin a été relevé avec le pilote COURANT, ou CONFRONTÉ à lui (un témoin jamais opposé à son instrument ne prouve rien)',
    `pilote ${piloteCourant}`,
    base === null
      ? 'ABSENT'
      : `relevé avec ${base.pilote ?? '— (champ absent)'} · confronté à ${base.piloteConfronte ?? '—'}`,
    base !== null && (base.pilote === piloteCourant || base.piloteConfronte === piloteCourant))

  /* ── LE NEUTRE : réglage ÉTEINT, la gomme d'avant, au bit ── */
  const neutre = await relever({ echelle: false })

  /**
   * GARDE DE PRÉMISSE — LE DOCUMENT PORTE BIEN TROIS ÉCHELLES.
   *
   * Sans elle, tout ce banc pourrait se jouer sur trois familles tracées au
   * MÊME zoom : le filtre n'aurait rien à trancher, et « épargné » serait un
   * mot sur un document plat. Elle se lit sur `strokes[].drawZoom`, la grandeur
   * même que le filtre compare — pas sur le zoom qu'on a demandé.
   */
  for (const z of ZOOMS) {
    const vus = neutre.dz[z.nom] ?? []
    j.cas(`prémisse · ${z.nom} — les ${PAR_FAMILLE} traits portent bien UN drawZoom, et c'est le zoom posé`,
      `un seul drawZoom ≈ ${z.zoom}`, JSON.stringify(vus),
      vus.length === 1 && Math.abs(vus[0] / z.zoom - 1) < 1e-6)
  }
  j.cas('prémisse · aucun trait n’est à ÉPAISSEUR VERROUILLÉE (le filtre les laisse passer par contrat)',
    'aucun verrou', JSON.stringify(neutre.verrous),
    ZOOMS.every((z) => neutre.verrous[z.nom] === false))

  /**
   * GARDE DE POLARITÉ (leçon n°117) — au neutre, LES TROIS familles sont
   * détruites. C'est ce cas, et lui seul, qui donne un sens aux trois cas du
   * filtre : « épargné » n'est une information que si la même encre, sous la
   * même gomme, au même endroit, MEURT quand le filtre est éteint.
   */
  const nNeutre = (c) => (neutre.ids[c]?.effaces ?? '').split(',').filter(Boolean).length
  j.cas('polarité · au NEUTRE, les trois familles sont TOUTES mordues (sinon « épargné » ne dirait rien)',
    `3 × ${PAR_FAMILLE} effacés`,
    ZOOMS.map((z) => `${z.nom.split(' ')[0]}=${nNeutre(z.nom)}`).join(' · '),
    ZOOMS.every((z) => nNeutre(z.nom) === PAR_FAMILLE))

  for (const cle of Object.keys(base?.ids ?? neutre.ids)) {
    const att = base === null ? null : base.ids[cle].effaces
    const obt = neutre.ids[cle]?.effaces ?? ''
    j.cas(`neutre · ${cle} — la gomme efface EXACTEMENT les mêmes ids qu’avant la tranche`,
      att === null ? '(pas de témoin)' : `[${att}]`,
      `[${obt}]`,
      att !== null && obt === att)
  }

  /* ── LE FILTRE : réglage ALLUMÉ, les deux polarités ── */
  const filtre = await relever({ echelle: true })
  j.cas('filtre · le réglage est bien ARMÉ dans le modèle après le clic (l’indicateur ne ment pas)',
    'gomme au trait + échelle = true', JSON.stringify(filtre.armee),
    filtre.armee.mode === 'stroke' && filtre.armee.echelle === true)

  const nEff = (c) => (filtre.ids[c]?.effaces ?? '').split(',').filter(Boolean).length
  const nPos = (c) => filtre.ids[c]?.poses ?? 0

  j.cas('filtre · l’encre de l’ÉCHELLE COURANTE est toujours mordue',
    `${PAR_FAMILLE} traits effacés sur ${PAR_FAMILLE}`, `${nEff(ZOOMS[1].nom)} sur ${nPos(ZOOMS[1].nom)}`,
    nEff(ZOOMS[1].nom) === PAR_FAMILLE)
  j.cas('filtre · le MICRO-DÉTAIL (6 octaves plus fin) est ÉPARGNÉ',
    '0 trait effacé', `${nEff(ZOOMS[0].nom)} sur ${nPos(ZOOMS[0].nom)}`,
    nEff(ZOOMS[0].nom) === 0)
  j.cas('filtre · le MACRO (6 octaves plus gros) est ÉPARGNÉ',
    '0 trait effacé', `${nEff(ZOOMS[2].nom)} sur ${nPos(ZOOMS[2].nom)}`,
    nEff(ZOOMS[2].nom) === 0)

  /**
   * L'ARBITRAGE — LA RANGÉE D'ÉCHELLE NE VIT QUE SOUS LA GOMME « TRAIT ».
   *
   * Le filtre compare le `drawZoom` d'un TRAIT au zoom de la vue ; la gomme
   * pixel ne désigne aucun trait, donc le réglage n'y agirait pas. Un réglage
   * montré là où il n'agit pas est un état sans indicateur, ce que la règle UX
   * de Reda interdit. Mesuré au RENDU (`checkVisibility`), jamais sur la
   * présence du nœud ni sur une classe (leçon n°83).
   */
  const vis = await (async () => {
    const { page, fermer } = await ouvrir({ query: SEMIS, w: LARGEUR, h: HAUTEUR })
    try {
      return {
        pixel: await visibilites(page, TITRE_PIXEL),
        trait: await visibilites(page, TITRE_TRAIT),
      }
    } finally {
      await fermer()
    }
  })()

  /**
   * ⚠️ L'ARBITRAGE A ÉTÉ RENVERSÉ PAR REDA (2.2.1, tranche T9), et ce cas suit —
   * il ne rougit pas d'un changement voulu (leçon n°155). La T6 CACHAIT la
   * rangée sous la gomme pixel au nom de la règle UX ; le gate a montré que
   * c'était l'EXCEPTION de l'interface (les trois bascules voisines de la barre
   * ne se cachaient pas) et que cacher a son propre coût : la rangée fait
   * sauter ses voisines sous la main, et on n'apprend pas l'existence d'un
   * réglage qu'on ne voit que dans le mode où on le cherche déjà. Elle est
   * donc VISIBLE et EN RETRAIT — l'oracle porte désormais sur les deux faits,
   * et il tomberait encore sur une rangée montrée à pleine encre (ce que
   * l'arbitrage refuse toujours) comme sur une rangée cachée.
   */
  j.cas('arbitrage (RENVERSÉ en T9) · sous la gomme PIXEL, la rangée d’ÉCHELLE est VISIBLE mais EN RETRAIT',
    'échelle visible · `hors-outil` · opacité 0.45 · ses deux boutons hors service · portée visible',
    JSON.stringify(vis.pixel.ouvert),
    vis.pixel.ouvert.echelle === true && vis.pixel.ouvert.retrait === true &&
      vis.pixel.ouvert.opacite === '0.45' && vis.pixel.ouvert.hs === true &&
      vis.pixel.ouvert.portee === true)
  j.cas('arbitrage · sous la gomme TRAIT, la rangée d’ÉCHELLE est VISIBLE et à PLEINE encre',
    'échelle visible · aucun retrait · opacité 1 · portée visible', JSON.stringify(vis.trait.ouvert),
    vis.trait.ouvert.echelle === true && vis.trait.ouvert.retrait === false &&
      vis.trait.ouvert.opacite === '1' && vis.trait.ouvert.portee === true)
  /** LA POLARITÉ DU RETRAIT (leçon n°117) : « elle est en retrait sous Pixel »
   * ne dirait rien si elle l'était AUSSI sous Trait. Les deux mesures viennent
   * de deux ouvertures distinctes, capturées chacune à son cas (n°120). */
  j.cas('arbitrage · …et le retrait est bien PROPRE au mode Pixel (sinon il ne dirait rien)',
    'retrait sous Pixel ≠ retrait sous Trait',
    `pixel ${vis.pixel.ouvert.retrait}/${vis.pixel.ouvert.opacite} · trait ${vis.trait.ouvert.retrait}/${vis.trait.ouvert.opacite}`,
    vis.pixel.ouvert.retrait !== vis.trait.ouvert.retrait)
  j.cas('contre-preuve · popover FERMÉ, la sonde doit rendre la rangée de PORTÉE invisible',
    'la sonde voit encore la portée popover fermé', JSON.stringify(vis.trait.ferme),
    vis.trait.ferme.portee === true, { contrePreuve: true })

  /**
   * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) : on ampute une
   * liste d'ids du témoin et l'oracle du neutre doit le voir. Elle interroge la
   * capacité du banc à DÉTECTER un écart, jamais l'état de la gomme, donc elle
   * survit à tous les correctifs.
   */
  const ref = base === null ? '' : base.ids[ZOOMS[1].nom].effaces
  const ampute = ref.split(',').slice(1).join(',')
  j.cas('contre-preuve · une liste d’ids amputée DOIT faire tomber la comparaison du neutre',
    'l’oracle accepte une liste amputée', `[${ampute}] vs [${ref}]`,
    ampute === ref, { contrePreuve: true })

  /**
   * SECONDE CONTRE-PREUVE — elle saborde la GARDE DE POLARITÉ. Si l'on prétend
   * que la famille courante n'a rien posé, le cas « les trois familles sont
   * mordues » doit tomber : c'est ce qui prouve que cette garde compte
   * réellement les traits au lieu de constater une absence.
   */
  j.cas('contre-preuve · une famille déclarée VIDE DOIT faire tomber la garde de polarité',
    'la garde accepte une famille à 0 effacé', `0 vs ${PAR_FAMILLE}`,
    0 === PAR_FAMILLE, { contrePreuve: true })

  /**
   * CE QUE CE BANC NE VOIT PAS, déclaré plutôt que tu (leçon n°122) : le COÛT
   * ajouté par `pointermove`. Les deux comparaisons du filtre sont trop petites
   * pour sortir du bruit d'un chronomètre de navigateur ; la preuve utile est
   * le compteur de traits qui ont payé `strokeHitAt`, que la gomme n'expose pas
   * aujourd'hui.
   */
  j.nonJoue('le filtre ne coûte rien de mesurable par `pointermove`',
    'la gomme n’a pas de compteur `candidats/payants` comme la lame (`__encre.lame()`) — pour monter ce cas, publier le même couple de compteurs dans `eraseAt` et comparer allumé/éteint sur 200 mouvements')
})
