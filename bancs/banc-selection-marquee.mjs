/**
 * BANC — LA MARQUEE DE SÉLECTION, avant / après P4.
 *
 * `marqueePoly` (main.ts:8116) avait sa PROPRE ellipse, sa propre boîte de geste
 * et sa propre `ellipseSegments` — le troisième producteur de formes du dépôt
 * (leçon n°66). P4 les remplace par `src/primitives.ts`, et le seul contrat de
 * cette tranche est que **rien ne bouge** : mêmes traits attrapés, aux mêmes
 * frontières, dans les deux modes et sous les quatre régimes de modificateurs.
 *
 * ─────────────────────────────── L'ORACLE ───────────────────────────────
 *
 * CE QUE LA SÉLECTION ATTRAPE, sur trois canaux qui ne se déduisent pas l'un de
 * l'autre :
 *
 *   • `ids` — les traits TEINTÉS. Un id de différence = une géométrie qui a
 *     bougé assez pour franchir un trait.
 *   • `n` — `selected.size`, le compte tenu par le DOCUMENT.
 *   • `attente` — les découpes différées, c'est-à-dire les traits que le
 *     polygone traverse SANS les prendre entiers. C'est le canal le plus fin
 *     des trois : un trait à cheval est un trait dont la FRONTIÈRE passe au
 *     milieu, donc un déplacement de polygone y change un compte bien avant de
 *     changer un id.
 *
 * ⚠️ POURQUOI LES IDS SE LISENT SUR LA TEINTE, et ce que ça coûte. `__encre`
 * n'expose la sélection que par son CARDINAL (`state().selection`) : aucune
 * sonde ne rend la liste. Or ce témoin doit être relevé sur l'arbre NU, avant
 * la tranche — publier une sonde pour l'occasion serait relever la base sur un
 * `src` déjà modifié, c'est-à-dire comparer le build à lui-même. On lit donc
 * `s.selTint`, que `tintSelected`/`untintSelected` posent et retirent aux deux
 * seuls sites qui font entrer et sortir de `selected`.
 *
 * C'est un état de RENDU et non le document (leçon n°48), et il a un angle
 * mort NOMMÉ : `tintSelected` sort avant la teinte sur un trait de GOMME
 * (`s.erase`) et quand le remplissage de sélection est éteint (`selFill`). Le
 * canal `n`, lui, vient du document — d'où la PRÉMISSE ci-dessous, qui exige
 * que les deux coïncident sur les 24 combinaisons. Si un jour ils divergent, la
 * prémisse tombe et dit pourquoi : elle ne laisse pas l'oracle devenir aveugle
 * en silence.
 *
 * ───────────────────────── COMMENT ON LE JOUE ─────────────────────────
 *
 *   1. sur le build NU (le commit parent de P4, `src` PROPRE) :
 *        npm run banc:capture-marquee    → écrit bancs/ligne-de-base-marquee.json
 *   2. après la tranche :
 *        npm run banc:selection-marquee  → relit ce fichier et le diffe
 *
 * Le MÊME code (`relever`) produit les deux côtés : une base relevée par un
 * second chemin ne prouverait que l'accord de ce chemin avec lui-même.
 *
 * Le mode capture REFUSE TROIS FOIS, comme `banc-primitives` et pour les mêmes
 * raisons — témoin déjà présent, `src` modifié au départ, arbre qui bouge
 * pendant le relevé — et chaque refus laisse le témoin existant INTACT.
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { frame, jouer, ouvrir } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, obstacle } from './pilote.mjs'

const FICHIER_BASE = fileURLToPath(new URL('./ligne-de-base-marquee.json', import.meta.url))

/** Le commit du relevé : le PARENT de la tranche P4. */
const BASE_ATTENDUE = 'dd7e91f'

/**
 * LES TROIS DOCUMENTS, et leurs chiffres sont MESURÉS, pas choisis au hasard.
 *
 * `generateSeed` sème sur un carré de 18 000 px monde ; la fenêtre du banc en
 * montre 1 280 × 800 au zoom 1, et le glisser ci-dessous n'en couvre qu'une
 * fraction. Un `?seed=40` — la densité qu'on écrit par réflexe — n'y laisse
 * RIEN à attraper : mesuré, `?seed=20000` ne prend qu'UN trait. Un oracle qui
 * compare des listes vides est vert par construction (leçon n°95).
 *
 * Les trois densités retenues rendent 9, 15 et 30 traits pris (mode rectangle,
 * régime libre) — trois échelles de haul, la plus faible déjà assez fournie
 * pour qu'un déplacement de frontière se voie.
 */
const DOCUMENTS = ['?seed=60000', '?seed=120000', '?seed=250000']

/** Les quatre régimes du geste : libre, carré (⇧), centré (⌥), et les deux.
 * En marquee, ⇧ et ⌥ ne sont QUE ça : `opBooleenne` (main.ts:12134) écarte
 * explicitement les booléens sous un mode de marquee. */
const REGIMES = [
  { nom: 'libre', shift: false, alt: false },
  { nom: 'carré (⇧)', shift: true, alt: false },
  { nom: 'centré (⌥)', shift: false, alt: true },
  { nom: 'carré + centré', shift: true, alt: true },
]

/** Le glisser, ÉCHANTILLONNÉ : 21 points, pas deux points téléportés — c'est
 * un vrai `pointermove` par pas, donc un vrai appel de `marqueePoly` par pas. */
function glisser(dx = 300, dy = 190) {
  const out = []
  for (let i = 0; i <= 20; i++) out.push([360 + (i * dx) / 20, 300 + (i * dy) / 20, 0.5])
  return out
}

/** L'identité du build qui relève — commit ET propreté de `src`. `-- src` et
 * non l'arbre entier : `bancs/` contient ce fichier, qu'on vient d'écrire. */
const identite = () => ({
  build: execSync('git rev-parse --short HEAD').toString().trim(),
  propre: execSync('git status --porcelain -- src').toString().trim() === '',
  quand: new Date().toISOString(),
})

/** Ce que la sélection a attrapé, sur les trois canaux. */
const prise = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const st = E.state()
    return {
      ids: E.strokes
        .filter((s) => !s.deleted && s.selTint !== null && s.selTint !== undefined)
        .map((s) => s.id)
        .sort((a, b) => a - b)
        .join(','),
      n: st.selection,
      attente: st.decoupesEnAttente,
    }
  })

/**
 * LE GESTE, ET POURQUOI IL N'EMPLOIE PAS `geste()` DU HARNAIS.
 *
 * ⚠️ `⌥` AU POSÉ N'EST PAS LE MODIFICATEUR DE LA MARQUEE, C'EST LA PIPETTE.
 * Le `pointerdown` de `surface` sort AVANT tout geste quand `e.altKey` est vrai
 * (main.ts:15994, « Pipette : alt+clic ») : un glisser dont le PRESSED porte
 * déjà `⌥` ne démarre aucune sélection. MESURÉ au premier relevé — les huit
 * combinaisons `centré (⌥)` rendaient toutes 0 pris, sur les trois documents,
 * dans les deux modes. Un témoin relevé ainsi aurait comparé du vide à du vide
 * sur le tiers de ses cas, et serait resté vert quoi qu'il arrive à la boîte
 * de geste (leçon n°95).
 *
 * `geste()` du harnais pose les mêmes `modifiers` sur TOUS les événements du
 * glisser, PRESSED compris : il ne peut donc pas jouer ce régime. Ce qu'un
 * humain fait — poser, PUIS tenir `⌥` — se dispatche à la main ci-dessous.
 * Le `marqueePoly` ne lit d'ailleurs ses deux modificateurs que sur le
 * `pointermove` (main.ts:16792), et le relâché n'en relit aucun : le polygone
 * du relâché est celui du dernier mouvement.
 *
 * ⚠️ ET LE CAS RANGE CE QU'IL A SORTI (leçon n°102) : une sélection laissée en
 * place fixerait silencieusement la prémisse de la suivante — et la barre de
 * sélection, qui naît AVEC la sélection, se poserait par-dessus le canvas au
 * milieu du glisser d'après.
 */
async function unGlisser(page, cdp, r, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`glisser masqué : ${gene}`)
  let m = 0
  if (r.alt) m |= 1
  if (r.shift) m |= 8
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }
  // Le POSÉ, sans modificateur : c'est la main qui pose d'abord et tient ensuite.
  await cdp.send('Input.dispatchMouseEvent',
    { ...commun, type: 'mousePressed', x: pts[0][0], y: pts[0][1], modifiers: 0, force: 0.5 })
  for (let i = 1; i < pts.length; i++) {
    await cdp.send('Input.dispatchMouseEvent',
      { ...commun, type: 'mouseMoved', x: pts[i][0], y: pts[i][1], modifiers: m, force: 0.5 })
  }
  const d = pts[pts.length - 1]
  await cdp.send('Input.dispatchMouseEvent',
    { ...commun, type: 'mouseReleased', buttons: 0, x: d[0], y: d[1], modifiers: m, force: 0 })
  await frame(page, 3)
  const p = await prise(page)
  await page.keyboard.press('Escape')
  await frame(page, 2)
  return p
}

/** LE RELEVÉ, une seule fonction pour les deux côtés — 24 combinaisons, plus
 * la mesure de SENSIBILITÉ que la contre-preuve interroge. */
async function relever() {
  const out = { ...identite(), prises: {}, retreci: null }
  for (const doc of DOCUMENTS) {
    for (const mode of ['rect', 'ellipse']) {
      const { page, cdp, fermer } = await ouvrir({ query: doc })
      try {
        await choisirOutil(page, 'selection')
        await choisirModeSelection(page, mode)
        await frame(page, 2)
        for (const r of REGIMES) {
          out.prises[`${doc}|${mode}|${r.nom}`] = await unGlisser(page, cdp, r, glisser())
        }
        /**
         * LA MESURE DE SENSIBILITÉ, prise sur le document le plus dense et
         * dans le mode rectangle : le MÊME geste, mais 40 px plus court sur
         * les deux axes. Elle ne sert à rien d'autre qu'à la contre-preuve —
         * c'est un vrai déplacement de frontière, joué sur le sujet, et
         * l'oracle doit le voir. Sans elle, « les 24 listes sont identiques »
         * ne dirait pas si l'oracle sait distinguer deux polygones.
         */
        if (doc === DOCUMENTS[DOCUMENTS.length - 1] && mode === 'rect') {
          out.retreci = await unGlisser(page, cdp, REGIMES[0], glisser(260, 150))
        }
      } finally {
        await fermer()
      }
    }
  }
  return out
}

/* ═══════════ MODE CAPTURE — `npm run banc:capture-marquee` ═══════════ */
if (process.argv.includes('--capture')) {
  /**
   * LE REFUS PRÉCÈDE L'ÉCRITURE, et l'ordre est tout ce qui compte : un mode
   * capture qui écrit puis se plaint a déjà détruit le témoin AVEC le défaut
   * qu'il venait d'attraper. Repris tel quel de `banc-primitives.mjs`, où ce
   * garde vient d'un incident réel.
   */
  if (existsSync(FICHIER_BASE) && !process.argv.includes('--ecraser')) {
    let ancien = '(illisible)'
    try {
      const j = JSON.parse(readFileSync(FICHIER_BASE, 'utf8'))
      ancien = `${j.build} · ${j.quand}`
    } catch { /* un témoin corrompu se remplace aussi, mais il se nomme d'abord */ }
    console.error(`\n✗ REFUS — une ligne de base EXISTE déjà : rien n’a été écrit.`)
    console.error(`  témoin en place : ${ancien}`)
    console.error(`  commit courant  : ${execSync('git rev-parse --short HEAD').toString().trim()}`)
    console.error(`  L’écraser détruirait le témoin AVEC le défaut qu’il vient peut-être`)
    console.error(`  d’attraper. Si c’est bien ce que tu veux, dis-le :`)
    console.error(`\n      npm run banc:capture-marquee -- --ecraser\n`)
    process.exit(1)
  }

  const depart = identite()
  if (!depart.propre) {
    console.error(`\n✗ REFUS — \`src\` est MODIFIÉ (${depart.build}) : rien n’a été écrit.`)
    console.error(`  Un témoin relevé sur l’arbre patché comparerait le build à LUI-MÊME.`)
    process.exit(1)
  }
  const out = await relever()
  const arrivee = identite()
  if (!arrivee.propre || arrivee.build !== depart.build) {
    console.error(`\n✗ REFUS — l’arbre a BOUGÉ pendant le relevé : rien n’a été écrit.`)
    console.error(`  départ  : ${depart.build} · src propre`)
    console.error(`  arrivée : ${arrivee.build} · src ${arrivee.propre ? 'propre' : 'MODIFIÉ'}`)
    process.exit(1)
  }
  writeFileSync(FICHIER_BASE, JSON.stringify(out, null, 1))
  const cles = Object.keys(out.prises)
  console.log(`\n══ ligne de base ÉCRITE — ${FICHIER_BASE}`)
  console.log(`  build ${out.build} · arbre ${out.propre ? 'PROPRE' : '⚠️ MODIFIÉ'} · ${cles.length} combinaisons`)
  for (const c of cles) {
    const p = out.prises[c]
    console.log(`   ${c.padEnd(38)} ${String(p.n).padStart(3)} pris · ${String(p.attente).padStart(3)} à cheval`)
  }
  console.log(`  geste rétréci (sensibilité) : ${out.retreci.n} pris · ${out.retreci.attente} à cheval`)
  console.log(`\n  → renseigne BASE_ATTENDUE = '${out.build}' dans bancs/banc-selection-marquee.mjs`)
  process.exit(0)
}

/* ═══════════════════════ MODE ORDINAIRE ═══════════════════════ */
const base = existsSync(FICHIER_BASE) ? JSON.parse(readFileSync(FICHIER_BASE, 'utf8')) : null

await jouer('BANC — marquee de sélection : rectangle et ellipse sur primitives.ts', async (j) => {
  j.cas(
    'prémisse · ligne de base présente, relevée sur le bon commit et sur un `src` PROPRE',
    `fichier présent · build ${BASE_ATTENDUE} · src propre au relevé`,
    base === null
      ? `ABSENT — joue « npm run banc:capture-marquee » sur ${BASE_ATTENDUE} nu`
      : `build ${base.build} · arbre ${base.propre ? 'propre' : '⚠️ MODIFIÉ'} · ${base.quand}`,
    base !== null && base.build === BASE_ATTENDUE && base.propre === true,
  )

  const mesure = await relever()
  const cles = base === null ? Object.keys(mesure.prises) : Object.keys(base.prises)

  j.cas(
    'prémisse · les 24 combinaisons ont été jouées des deux côtés',
    '24 combinaisons de chaque côté',
    `${cles.length} au témoin · ${Object.keys(mesure.prises).length} mesurées`,
    cles.length === 24 && Object.keys(mesure.prises).length === 24,
  )

  /**
   * PRÉMISSE DE L'ORACLE — la teinte voit-elle TOUTE la sélection ?
   *
   * Sans elle, `ids` pourrait être vide sur les 24 combinaisons (remplissage de
   * sélection éteint, traits de gomme) et le banc serait vert en ne comparant
   * rien. On exige donc que le compte de teintes égale `selected.size`, et
   * qu'aucune combinaison ne rende une prise VIDE — un oracle sans matière est
   * un oracle complaisant.
   */
  const vides = Object.entries(mesure.prises).filter(([, p]) => p.n === 0)
  const desaccords = Object.entries(mesure.prises).filter(
    ([, p]) => p.ids.split(',').filter(Boolean).length !== p.n,
  )
  j.cas(
    'prémisse · la teinte voit toute la sélection, et chaque combinaison attrape quelque chose',
    '0 désaccord teinte/`selected.size` · 0 prise vide',
    `${desaccords.length} désaccord(s) · ${vides.length} vide(s)` +
      (desaccords.length > 0 ? ` (ex. ${desaccords[0][0]})` : '') +
      (vides.length > 0 ? ` (ex. ${vides[0][0]})` : ''),
    desaccords.length === 0 && vides.length === 0,
  )

  for (const cle of cles) {
    const attendu = base === null ? null : base.prises[cle]
    const obtenu = mesure.prises[cle] ?? { ids: '', n: -1, attente: -1 }
    const memes =
      attendu !== null &&
      obtenu.ids === attendu.ids &&
      obtenu.n === attendu.n &&
      obtenu.attente === attendu.attente
    j.cas(
      `marquee · ${cle} attrape EXACTEMENT les mêmes traits qu’avant P4`,
      attendu === null ? '(pas de témoin)' : `${attendu.n} pris · ${attendu.attente} à cheval`,
      `${obtenu.n} pris · ${obtenu.attente} à cheval`,
      memes,
    )
  }

  /**
   * CONTRE-PREUVE — UN VRAI DÉPLACEMENT DE FRONTIÈRE, joué sur le SUJET.
   *
   * Le même glisser, 40 px plus court sur les deux axes : c'est exactement le
   * genre d'écart qu'un mauvais rebranchement produirait (une boîte de geste
   * dont un signe a sauté, une ellipse à un segment près). L'affirmation « la
   * prise ne change pas quand le polygone change » DOIT tomber — sinon
   * l'oracle ne distingue pas deux polygones, et les 24 cas verts au-dessus ne
   * disent rien.
   *
   * Elle interroge la SENSIBILITÉ de l'instrument, jamais l'état de la
   * sélection : elle survit donc à tous les correctifs de la tranche.
   */
  const plein = mesure.prises[`${DOCUMENTS[DOCUMENTS.length - 1]}|rect|libre`]
  j.cas(
    'contre-preuve · « un glisser 40 px plus court attrape la même chose »',
    'même prise que le geste plein',
    `plein ${plein?.n ?? '?'} pris / ${plein?.attente ?? '?'} à cheval · ` +
      `rétréci ${mesure.retreci.n} pris / ${mesure.retreci.attente} à cheval`,
    plein !== undefined &&
      mesure.retreci.ids === plein.ids &&
      mesure.retreci.n === plein.n &&
      mesure.retreci.attente === plein.attente,
    { contrePreuve: true },
  )

  /**
   * CE QUE CE BANC NE VOIT PAS, déclaré plutôt que tu (leçon n°122) : un
   * polygone déplacé de moins que l'écart au trait le plus proche attrape les
   * mêmes traits et arme les mêmes découpes. La preuve DIRECTE serait la
   * comparaison de `marqueeBuf` nombre à nombre, et elle demande une sonde que
   * `__encre` n'expose pas — sonde qu'on ne pouvait pas publier ici, puisque le
   * témoin doit être relevé sur l'arbre NU.
   */
  j.nonJoue(
    'le POLYGONE lui-même est identique nombre à nombre',
    '`__encre` n’expose pas `marqueeBuf` et le témoin se relève sur l’arbre NU — pour monter ce cas, publier une sonde de lecture seule à côté de `__encre.state()`, RELEVER un nouveau témoin sur un `src` propre, puis comparer les tableaux plats des deux côtés',
  )
})
