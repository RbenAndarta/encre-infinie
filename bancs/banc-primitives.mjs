/**
 * BANC — `src/primitives.ts`, le générateur COMMUN de formes.
 *
 * Il grandit en trois temps : P1 l'extraction (empreinte bit-identique),
 * P2 les trois formes neuves (aire, périmètre, comptes exacts), P3
 * l'aplatissement de Bézier (flèche mesurée).
 *
 * ⚠️ LE NEUTRE SE MESURE CONTRE UN TÉMOIN, PAS CONTRE UNE ATTENTE (doctrine de
 * `banc-etage.mjs`). Un banc qui n'affirmerait « rien n'a bougé » que sur le
 * build modifié ne saurait pas distinguer « identique » de « cassé des deux
 * côtés ».
 *
 * COMMENT ON LE JOUE, dans l'ordre :
 *
 *   1. sur le build NU (le commit parent de P1, `src` PROPRE) :
 *        npm run banc:capture-primitives  → écrit bancs/ligne-de-base-primitives.json
 *   2. après l'extraction :
 *        npm run banc:primitives          → relit ce fichier et le diffe
 *
 * Le MÊME code (`relever`) produit les deux côtés : une empreinte relevée par
 * un second chemin ne prouverait que l'accord de ce chemin avec lui-même.
 *
 * ⚠️ LE MODE CAPTURE REFUSE TROIS FOIS, et chaque refus laisse le témoin
 * existant intact :
 *
 *   • si une ligne de base EXISTE déjà — l'écraser détruirait le témoin AVEC le
 *     défaut qu'il vient peut-être d'attraper. Réécrire est un acte délibéré,
 *     et il se nomme :  `npm run banc:capture-primitives -- --ecraser`
 *     (le `--` est celui de npm, qui passe le drapeau au script) ;
 *   • si `src` est MODIFIÉ au départ — un témoin relevé sur l'arbre patché
 *     comparerait le build à lui-même ;
 *   • si l'arbre a BOUGÉ pendant le relevé — les empreintes ne porteraient
 *     alors pas toutes sur le même code.
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const FICHIER_BASE = fileURLToPath(new URL('./ligne-de-base-primitives.json', import.meta.url))

/**
 * Le commit sur lequel la ligne de base DOIT avoir été relevée : le PARENT de
 * la tranche P1. À renseigner au moment du relevé (`git rev-parse --short
 * HEAD` sur l'arbre nu), et annoncé ici pour qu'une prémisse le vérifie.
 */
const BASE_ATTENDUE = '0da15cc'

/**
 * LE MAINTIEN, ET POURQUOI UN `waitForTimeout` NE SUFFIT PAS.
 *
 * `quickShapeArme()` (main.ts:15901) demande DEUX choses à la fois : la pointe
 * IMMOBILE depuis plus de `QS_MAINTIEN_MS` = 1 000 ms, **et** PRÉSENTE — un
 * `pointermove` reçu il y a moins de `QS_PRESENCE_MS` = 100 ms. C'est le
 * correctif du constat n°19 : un stylet sorti de proximité ne produit ni
 * `pointerup` ni `pointercancel`, son seul symptôme est le silence, et sans la
 * moitié « présente » son trait cristallisait tout seul.
 *
 * Une attente muette de 950 ms est donc exactement ce silence-là : MESURÉ à la
 * première capture, elle rend `quickShapeVu() === null` sur les deux formes, et
 * l'empreinte n'exerce alors AUCUN générateur — le banc aurait comparé deux
 * tracés bruts et conclu « extraction pure » sans avoir appelé `linePoints` une
 * seule fois. On tient donc la pointe VIVANTE : `SALVE` moves au même pixel
 * (déplacement nul, donc sous `QS_IMMOBILE_PX` = 3 : le chrono ne repart pas),
 * espacés de `PAS_MS` < 100 ms, pour un maintien total de 1 380 ms — 380 ms de
 * marge sur le seuil, plutôt que les 0 ms du maintien à 950 ms + 3 rAF.
 *
 * Nombre de moves FIXE et non « pendant N ms » : chacun pousse un point dans
 * `livePoints`, donc un compte qui flotterait avec la charge de la machine
 * ferait flotter la moyenne de pression et la bbox — l'empreinte cesserait
 * d'être reproductible, et le banc rougirait sur son propre bruit.
 */
const SALVE = 23
const PAS_MS = 60

/**
 * LE COMPTE ATTENDU SUR LA PLANCHE TÉMOIN : **3**, et non 2. `?seed=1` ne veut
 * pas dire « planche vide » — il veut dire « un semis d'UN trait, et la
 * persistance coupée » (`generateSeed(1)`, src/seed.ts). Les deux formes du
 * témoin s'ajoutent donc à ce trait-là. Le chiffre est annoncé ici plutôt
 * qu'écrit dans l'assertion : un compte deviné se corrige en silence, un compte
 * nommé se discute.
 */
const TRAITS_TEMOIN = 3

/** Tient la pointe VIVANTE et IMMOBILE au même pixel : présente pour
 * `QS_PRESENCE_MS`, sans jamais relancer le chrono d'immobilité. */
async function maintenir(page, cdp, x, y) {
  for (let i = 0; i < SALVE; i++) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', x, y, button: 'left', buttons: 1,
      clickCount: 1, pointerType: 'pen', force: 0.7,
    })
    await page.waitForTimeout(PAS_MS)
  }
}

/** L'identité du build qui relève — commit ET propreté de `src`. La propreté
 * n'est pas cosmétique : une base relevée sur l'arbre PATCHÉ comparerait le
 * build à lui-même. `-- src` et non l'arbre entier — étendre la propreté à
 * `bancs` rendrait la prémisse impossible à satisfaire, puisqu'on vient d'y
 * écrire ce fichier. */
const identite = () => ({
  build: execSync('git rev-parse --short HEAD').toString().trim(),
  propre: execSync('git status --porcelain -- src').toString().trim() === '',
  quand: new Date().toISOString(),
})

/**
 * FNV-1a sur les octets de CHAQUE trait vivant : les points bruts, plus la
 * triade `originX/originY/drawZoom`. Les octets et non les valeurs — c'est le
 * seul niveau où « bit-identique » veut dire quelque chose, et le seul qui
 * attrape un signe de zéro retourné (le piège nommé au commentaire
 * d'`endStroke`, main.ts:17203).
 *
 * ⚠️ CE QU'IL NE VOIT PAS, ET IL FAUT LE DIRE (leçon n°122). `s.points` est un
 * **Float32Array** : ces octets sont ceux du DOCUMENT, pas ceux du calcul. Les
 * générateurs, eux, travaillent en f64. Un déplacement qui ne changerait que
 * les derniers bits f64 disparaîtrait donc à la quantification, et ce banc le
 * dirait « identique ». Sa granularité est l'ulp du f32 — MESURÉ pendant les
 * sabotages de la tranche : 1,5·10⁻⁵ px à 150 px du centre, 6,1·10⁻⁵ px à
 * 760 px.
 *
 * C'est le bon niveau pour la promesse tenue ici — « le document ne bouge pas
 * d'un bit » — et c'est un niveau PLUS GROSSIER que « pas une opération
 * flottante n'a changé ». Cette seconde promesse-là ne se prouve pas par une
 * empreinte : elle se prouve au DIFF, et elle l'a été (les quatre corps
 * comparés caractère par caractère à leur version de `0da15cc`).
 *
 * Deux reparenthésages tentés comme sabotages sont d'ailleurs restés VERTS
 * parce qu'ils sont réellement neutres, et non parce que le banc dormait :
 * `((x1-x0)*i)/16` contre `(x1-x0)*(i/16)` est exact au bit — 16 est une
 * puissance de deux, la division ne perd rien — et le regroupement de
 * l'addition d'`ellipsePoints` ne change rien tant que `rot = 0`, qui est
 * l'état de toute forme fraîchement cristallisée (`sr = 0`, `cr = 1`). Les
 * sabotages qui ont bien fait ROUGIR le cas 1bis : `linePoints` rendant 16
 * points au lieu de 17, et le tour d'`ellipsePoints` porté à 2,0000001 π.
 */
const empreinte = (page) => page.evaluate(() => {
  const E = window.__encre
  let h = 0x811c9dc5
  const oct = (b) => { h ^= b; h = Math.imul(h, 0x01000193) >>> 0 }
  const nombre = (v) => {
    const buf = new DataView(new ArrayBuffer(8))
    buf.setFloat64(0, v)
    for (let i = 0; i < 8; i++) oct(buf.getUint8(i))
  }
  const vivants = E.strokes.filter((s) => !s.deleted).sort((a, b) => a.order - b.order || a.id - b.id)
  for (const s of vivants) {
    nombre(s.originX); nombre(s.originY); nombre(s.drawZoom)
    const u8 = new Uint8Array(s.points.buffer, s.points.byteOffset, s.points.byteLength)
    for (let i = 0; i < u8.length; i++) oct(u8[i])
  }
  return { h: h.toString(16).padStart(8, '0'), traits: vivants.length }
})

/** Le tracé TÉMOIN : une ligne tremblée puis un cercle tremblé, chacun
 * MAINTENU jusqu'à la cristallisation. C'est lui, et lui seul, qui exerce
 * `linePoints` et `ellipsePoints` — le semis, lui, n'appelle aucun générateur.
 *
 * Rend la liste des formes que le DÉTECTEUR dit avoir cristallisées, lue avant
 * chaque relâché (`quickShapeVu` meurt avec son geste, leçon n°49). C'est cette
 * liste, et non le compte de traits, qui prouve qu'un générateur a tourné : deux
 * traits sont posés même quand rien ne cristallise. */
async function tracerTemoin(page, cdp) {
  await choisirOutil(page, 'pinceau')
  const droite = []
  for (let i = 0; i <= 40; i++) droite.push([220 + i * 16, 260 + ((i * 7) % 3) - 1, 0.7])
  const rond = []
  for (let i = 0; i <= 72; i++) {
    const t = (i / 72) * Math.PI * 2
    rond.push([760 + Math.cos(t) * 150 + ((i * 5) % 3) - 1, 460 + Math.sin(t) * 150 + ((i * 3) % 3) - 1, 0.7])
  }
  const formes = []
  for (const pts of [droite, rond]) {
    await geste(cdp, pts, { type: 'pen', sansRelache: true })
    const fin = pts[pts.length - 1]
    await maintenir(page, cdp, fin[0], fin[1])
    await frame(page, 3)
    formes.push(await page.evaluate(() => window.__encre.quickShapeVu()))
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x: fin[0], y: fin[1], button: 'left', buttons: 0,
      clickCount: 1, pointerType: 'pen', force: 0,
    })
    await frame(page, 3)
  }
  return formes
}

/** LE RELEVÉ, une seule fonction pour les deux côtés. */
async function relever() {
  const out = { ...identite(), semis: null, temoin: null }
  {
    const { page, fermer } = await ouvrir({ query: '?seed=200' })
    try {
      await frame(page, 3)
      out.semis = await empreinte(page)
    } finally { await fermer() }
  }
  {
    const { page, cdp, fermer } = await ouvrir({ query: '?seed=1' })
    try {
      const formes = await tracerTemoin(page, cdp)
      await frame(page, 3)
      out.temoin = { ...(await empreinte(page)), formes }
    } finally { await fermer() }
  }
  return out
}

/* ═══════════ MODE CAPTURE — `npm run banc:capture-primitives` ═══════════ */
if (process.argv.includes('--capture')) {
  /**
   * LE REFUS PRÉCÈDE L'ÉCRITURE, et l'ordre est tout ce qui compte ici.
   *
   * Ce mode écrivait le témoin PUIS sortait en 1 sur un `src` sale : une
   * capture jouée par réflexe après l'extraction — le geste exact que le Step 7
   * interdit, « surtout ne jamais rejouer `banc:capture-primitives` » — avait
   * donc déjà DÉTRUIT le témoin valide au moment où elle annonçait l'erreur, et
   * avec lui le défaut qu'il venait d'attraper. Un garde qui prévient après
   * coup ne garde rien.
   *
   * DEUX RELEVÉS D'IDENTITÉ QUI ENCADRENT VRAIMENT LE TRAVAIL, et le second
   * n'est pas celui du témoin. `relever()` prend son `identite()` à sa PREMIÈRE
   * ligne, avant d'ouvrir deux navigateurs et de tenir la pointe 1,4 s par
   * forme : `out.propre` date donc du même instant que `depart`, et un garde
   * bâti dessus laisserait passer toute modification de `src` survenue PENDANT
   * le relevé — c'est-à-dire pendant la quasi-totalité de la fenêtre à couvrir.
   *
   * L'identité de fin est donc relue ICI, après le relevé et avant l'écriture.
   * Ce qui est ÉCRIT dans le témoin reste celui du DÉBUT (`out.build`,
   * `out.propre`) : c'est l'état sous lequel les empreintes ont commencé à être
   * prises, et c'est lui qui doit être annoncé. On exige simplement que les
   * deux bouts COÏNCIDENT — même commit, propre des deux côtés — faute de quoi
   * le témoin porterait une identité qu'il n'a pas eue tout du long.
   */
  /**
   * ET IL REFUSE D'ÉCRASER UN TÉMOIN QUI EXISTE, sauf `--ecraser`.
   *
   * Ce garde vient d'un incident RÉEL de la tranche : une capture jouée pour
   * tester le garde de propreté a fini son relevé avant que l'arbre ne soit
   * sali, a donc réussi, et a remplacé la ligne de base de la tranche
   * (`0da15cc`) par celle du commit courant — sans un mot. Le témoin n'a été
   * récupéré que parce qu'il était committé.
   *
   * C'est le geste que le Step 7 interdit en prose — « surtout ne jamais
   * rejouer `banc:capture-primitives` », sous peine d'effacer le témoin AVEC le
   * défaut qu'il vient d'attraper — et une interdiction qui ne vit que dans un
   * commentaire finit toujours par être franchie. Elle est maintenant tenue par
   * le code : réécrire une base est un acte délibéré, qui se nomme.
   *
   * Placé AVANT le relevé, pas juste avant l'écriture : refuser après deux
   * minutes de navigateurs serait exact mais désagréable, et rien dans ce
   * refus-là n'a besoin des empreintes pour être décidé.
   */
  if (existsSync(FICHIER_BASE) && !process.argv.includes('--ecraser')) {
    let ancien = '(illisible)'
    try {
      const j = JSON.parse(readFileSync(FICHIER_BASE, 'utf8'))
      ancien = `${j.build} · ${j.quand}`
    } catch { /* un témoin corrompu se remplace aussi, mais il se nomme d'abord */ }
    const courant = execSync('git rev-parse --short HEAD').toString().trim()
    console.error(`\n✗ REFUS — une ligne de base EXISTE déjà : rien n’a été écrit.`)
    console.error(`  témoin en place : ${ancien}`)
    console.error(`  commit courant  : ${courant}`)
    console.error(`  L’écraser détruirait le témoin AVEC le défaut qu’il vient peut-être`)
    console.error(`  d’attraper. Si c’est bien ce que tu veux, dis-le :`)
    console.error(`\n      npm run banc:capture-primitives -- --ecraser\n`)
    process.exit(1)
  }

  const depart = identite()
  if (!depart.propre) {
    console.error(`\n✗ REFUS — \`src\` est MODIFIÉ (${depart.build}) : rien n’a été écrit.`)
    console.error(`  Un témoin relevé sur l’arbre patché comparerait le build à LUI-MÊME.`)
    console.error(`  Reviens à un \`src\` propre, ou garde le témoin existant tel quel.`)
    process.exit(1)
  }
  const out = await relever()
  const arrivee = identite()
  if (!arrivee.propre || arrivee.build !== depart.build) {
    console.error(`\n✗ REFUS — l’arbre a BOUGÉ pendant le relevé : rien n’a été écrit.`)
    console.error(`  départ  : ${depart.build} · src propre`)
    console.error(`  arrivée : ${arrivee.build} · src ${arrivee.propre ? 'propre' : 'MODIFIÉ'}`)
    console.error(`  Les empreintes ne portent donc pas toutes sur le même code. Recommence`)
    console.error(`  sur un arbre stable — le témoin existant n’a pas été touché.`)
    process.exit(1)
  }
  writeFileSync(FICHIER_BASE, JSON.stringify(out, null, 1))
  console.log(`\n══ ligne de base ÉCRITE — ${FICHIER_BASE}`)
  console.log(`  build ${out.build} · arbre ${out.propre ? 'PROPRE' : '⚠️ MODIFIÉ'} · ${out.quand}`)
  console.log(`  semis  ${out.semis.h} (${out.semis.traits} traits)`)
  console.log(`  témoin ${out.temoin.h} (${out.temoin.traits} traits · ${out.temoin.formes.join('+')})`)
  console.log(`\n  → renseigne BASE_ATTENDUE = '${out.build}' dans bancs/banc-primitives.mjs`)
  process.exit(0)
}

/* ═══════════════════════ MODE ORDINAIRE ═══════════════════════ */
const base = existsSync(FICHIER_BASE) ? JSON.parse(readFileSync(FICHIER_BASE, 'utf8')) : null

await jouer('BANC — primitives partagées', async (j) => {
  /* ── PRÉMISSE : le témoin existe, il vient du bon build, arbre propre ── */
  j.cas('prémisse · ligne de base présente, relevée sur le bon commit et sur un `src` PROPRE',
    `fichier présent · build ${BASE_ATTENDUE} · src propre au relevé`,
    base === null
      ? `ABSENT — joue « npm run banc:capture-primitives » sur ${BASE_ATTENDUE} nu`
      : `build ${base.build} · arbre ${base.propre ? 'propre' : '⚠️ MODIFIÉ'} · ${base.quand}`,
    base !== null && base.build === BASE_ATTENDUE && base.propre === true)

  const mesure = await relever()

  /* ── CAS 1 : le semis, témoin LARGE de non-régression ── */
  j.cas('semis ?seed=200 · empreinte bit-identique après extraction',
    base === null ? '(pas de témoin)' : `${base.semis.h} (${base.semis.traits} traits)`,
    `${mesure.semis.h} (${mesure.semis.traits} traits)`,
    base !== null && mesure.semis.h === base.semis.h)
  /**
   * ⚠️ CE QUE CE CAS NE VOIT PAS, et il faut le dire (leçon n°122) : le semis
   * n'appelle AUCUN générateur de formes. Il est un témoin large — « le
   * déplacement de module n'a rien perturbé ailleurs » — jamais la preuve que
   * `linePoints` rend les mêmes octets. Cette preuve-là, c'est le cas 1bis.
   */

  /* ── CAS 1bis : LES GÉNÉRATEURS, exercés par un vrai geste — NON JOUABLE depuis A38 ── */
  /**
   * L'empreinte du tracé témoin ne peut plus être comparée au bit : depuis A38
   * (`acc00a5`, « lissage à la saisie à constante de temps »), l'ingestion
   * dépend de l'HORLOGE des événements (`ingerer(…, e.timeStamp)`), et le même
   * geste CDP rend d'un passage à l'autre des positions qui diffèrent (jusqu'à
   * 0,25 px sur un trait ordinaire ; ~1e-4 sur l'ellipse ajustée, la ligne
   * restant identique). MESURÉ par bissection, deux passages de chaque côté :
   * `5949424` (parent d'A38) rend `e75c99c5` deux fois — la ligne de base, vert —,
   * `acc00a5` rend `4cad068a` puis `1e631bf9`. Ce que ce cas prouvait — la
   * neutralité de l'extraction P1 — reste donc PROUVÉ jusqu'à `5949424` ; la
   * garde des générateurs passe au cas 1ter, déterministe. Le relevé du tracé
   * reste joué : il nourrit la prémisse de cristallisation ci-dessous.
   */
  j.nonJoue('tracé témoin · `linePoints` et `ellipsePoints` rendent les mêmes octets après extraction',
    `ingestion dépendante du temps depuis A38 (acc00a5) : même geste, empreintes ${mesure.temoin.h} ce passage, ${base?.temoin.h ?? '—'} en base ; neutralité P1 prouvée jusqu'à 5949424 (e75c99c5 ×2) ; garde reprise au cas 1ter`)

  /* ── CAS 1ter : LES GÉNÉRATEURS, sur des paramètres FIXES ── */
  /**
   * L'empreinte des sorties de `linePoints` et d'`ellipsePoints` (et de deux
   * variantes : sens inverse, rotation, `n` explicite) pour des paramètres
   * CHOISIS, aucun geste : rien n'y dépend de l'horloge. Relevée sur `42a793b`
   * (la tête du 09/11) ; jouée dans DEUX pages, elle doit rendre deux fois la
   * même valeur, et celle-là.
   */
  const GEN_ATTENDU = 'd0853801'
  const genEmpreinte = (page, altere = false) => page.evaluate((alt) => {
    const P = window.__primitives
    let h = 0x811c9dc5
    const oct = (b) => { h ^= b; h = Math.imul(h, 0x01000193) >>> 0 }
    const buf = new DataView(new ArrayBuffer(8))
    const nombre = (v) => { buf.setFloat64(0, v); for (let i = 0; i < 8; i++) oct(buf.getUint8(i)) }
    const sorties = [
      P.linePoints(220.5, 259.25, 860.75, 261.125, 0.7),
      P.linePoints(-1e6 + 0.5, 3.25, 1e6 - 0.25, -7.125, 0.31, 40),
      // La contre-preuve altère UN paramètre de l'ellipse : un rayon d'un ulp à 150.
      P.ellipsePoints(760.25, 460.5, alt ? 150.12500000000003 : 150.125, 149.75, 0.3, 1, 0.7),
      P.ellipsePoints(-12.5, 4096.75, 33.5, 7.25, -1.1, -1, 0.42, 0.6, 24),
    ]
    let points = 0
    for (const pts of sorties) for (const p of pts) { points++; for (const v of p) nombre(v) }
    return { h: h.toString(16).padStart(8, '0'), points }
  }, altere)
  const gen = []
  for (let k = 0; k < 2; k++) {
    const { page, fermer } = await ouvrir({ query: '?seed=1' })
    try {
      await frame(page, 2)
      gen.push(await genEmpreinte(page))
      if (k === 1) gen.push(await genEmpreinte(page, true))
    } finally { await fermer() }
  }
  j.cas('générateurs · `linePoints` et `ellipsePoints` sur des paramètres FIXES : même empreinte dans deux pages, celle de la base',
    `${GEN_ATTENDU} ×2 (${gen[0].points} points)`, `${gen[0].h} · ${gen[1].h} (${gen[0].points} points)`,
    gen[0].h === GEN_ATTENDU && gen[1].h === GEN_ATTENDU && gen[0].points === 17 + 41 + 65 + 25)
  j.cas('contre-preuve · un rayon d’ellipse altéré d’un ulp rend la MÊME empreinte',
    'l’empreinte doit changer', `sain ${gen[1].h} · altéré ${gen[2].h}`,
    gen[2].h === gen[1].h, { contrePreuve: true })
  /**
   * ⚠️ CETTE PRÉMISSE INTERROGE LE DÉTECTEUR, pas le compte de traits — et
   * c'est ce qui la rend utile. Deux traits sont posés que la forme cristallise
   * ou non : un cas qui ne compterait que les traits serait vert sur un banc où
   * AUCUN générateur n'a tourné, et l'empreinte du cas 1bis ne prouverait alors
   * plus rien de `linePoints` ni d'`ellipsePoints`. `quickShapeVu` est lu avant
   * chaque relâché, parce qu'il meurt avec son geste (leçon n°49).
   */
  j.cas('prémisse · les deux formes ont bien CRISTALLISÉ (sinon l’empreinte ne mesure aucun générateur)',
    `${TRAITS_TEMOIN} traits · line puis ellipse`,
    `${mesure.temoin.traits} trait(s) · ${mesure.temoin.formes.map((f) => f ?? 'rien').join('+')}`,
    mesure.temoin.traits === TRAITS_TEMOIN &&
      mesure.temoin.formes.length === 2 &&
      mesure.temoin.formes[0] === 'line' &&
      mesure.temoin.formes[1] === 'ellipse')

  /**
   * ─────────────────── LA CONTRE-PREUVE ───────────────────
   *
   * Elle sabote l'ÉTAT RÉEL et le mesure à travers tout le pipeline, sur le
   * modèle de `banc-etage.mjs` (contre-preuve n°2) : on mute UN point d'un
   * trait vivant DANS LA PAGE, on rappelle `empreinte()`, on restaure la
   * valeur, on rappelle `empreinte()`.
   *
   * ⚠️ POURQUOI PAS L'ANCIENNE FORME, qui perturbait un caractère de
   * l'empreinte ATTENDUE puis affirmait `fausse === h`. Elle était une
   * TAUTOLOGIE : `fausse` étant construite pour différer, l'assertion ne
   * pouvait que tomber, et elle tombait aussi bien sur un `empreinte()`
   * constant, sur un document vide, sur un `strokes[]` jamais lu. Elle testait
   * l'opérateur `!==` et satisfaisait mécaniquement le garde-fou de `bilan()`
   * — un « vert, contre-preuves jouées » acheté sans rien donner en échange,
   * c'est-à-dire exactement le défaut que la leçon n°95 décrit.
   *
   * La forme ci-dessous, elle, exerce la lecture de `strokes[]`, le tri des
   * vivants, la boucle FNV et la quantification `Float32Array`. Elle tomberait
   * le jour où l'un de ces maillons cesserait de rapporter ce qu'il voit.
   */
  const sab = await (async () => {
    const { page, fermer } = await ouvrir({ query: '?seed=200' })
    try {
      await frame(page, 3)
      const sain = await empreinte(page)
      // Le sabotage, et la LECTURE RELUE de ce qu'il a écrit : `points` est un
      // Float32Array, et une contre-preuve dont la mutation serait absorbée par
      // la quantification ne prouverait rien. On rapporte donc la valeur telle
      // que le tableau la rend, pas telle qu'on la lui a donnée.
      const cible = await page.evaluate(() => {
        const E = window.__encre
        const s = E.strokes.find((t) => !t.deleted && t.points.length > 0)
        if (s === undefined) return null
        const avant = s.points[0]
        s.points[0] = avant + 1
        return { id: s.id, avant, apres: s.points[0] }
      })
      const perturbee = await empreinte(page)
      const rendu = cible === null ? null : await page.evaluate((c) => {
        const s = window.__encre.strokes.find((t) => t.id === c.id)
        s.points[0] = c.avant
        return s.points[0]
      }, cible)
      const restauree = await empreinte(page)
      return { sain, cible, perturbee, rendu, restauree }
    } finally { await fermer() }
  })()

  /* PRÉMISSE du sabotage : sans morsure, les deux contre-preuves ne portent sur
   * rien — elles tomberaient en accusant l'instrument d'une cécité qui ne serait
   * que l'inertie du sabotage. */
  j.cas('prémisse · le sabotage a MORDU dans `strokes[]` et la restauration a rendu le point intact',
    'un point vivant muté puis rendu à sa valeur exacte',
    sab.cible === null
      ? 'AUCUN trait vivant à muter'
      : `${sab.cible.avant} → ${sab.cible.apres} → ${sab.rendu}`,
    sab.cible !== null && sab.cible.apres !== sab.cible.avant && sab.rendu === sab.cible.avant)

  j.cas('contre-preuve · un point muté en page ne dérange PAS l’empreinte',
    'muter un seul point d’un trait vivant doit changer l’empreinte',
    `sain ${sab.sain.h} · perturbée ${sab.perturbee.h}`,
    sab.perturbee.h === sab.sain.h, { contrePreuve: true })

  j.cas('contre-preuve · la restauration du point ne rétablit PAS l’empreinte',
    'le point rendu à sa valeur, l’empreinte doit revenir au sain',
    `sain ${sab.sain.h} · restaurée ${sab.restauree.h}`,
    sab.restauree.h !== sab.sain.h, { contrePreuve: true })

  /* ── CAS 2 : les formes neuves, mesurées EXACTEMENT ── */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1' })
    try {
      /**
       * L'AIRE ET LE PÉRIMÈTRE d'une polyligne fermée, calculés dans la page.
       * Aire par la formule du lacet, périmètre par somme des côtés. Ce sont
       * des mesures DIRECTES : elles ne passent par aucun rendu, aucun pixel,
       * aucun proxy (leçon n°96 — la mesure directe bat tout proxy).
       *
       * ⚠️ Le dernier point d'une forme fermée DOUBLE le premier : on l'exclut
       * du lacet, sinon il ajoute une arête de longueur nulle au périmètre et
       * fausse le compte des sommets.
       *
       * ⚠️ ELLE REND L'AIRE DEUX FOIS, absolue et SIGNÉE, et ce n'est pas un
       * confort. Le signe du lacet est le SENS DE PARCOURS du polygone, donc le
       * signe de ses croisements pour la règle non nulle du lasso : une forme
       * renversée a exactement la même aire absolue que la bonne, et un
       * générateur qui renverserait son parcours passerait sous tous les cas
       * d'aire de ce banc sans en faire rougir un seul.
       */
      await page.evaluate(() => {
        window.__mesure = (pts, ferme) => {
          const p = ferme ? pts.slice(0, -1) : pts
          let aire = 0
          let perim = 0
          for (let i = 0; i < p.length; i++) {
            const a = p[i]
            const b = p[(i + 1) % p.length]
            if (!ferme && i === p.length - 1) break
            aire += a[0] * b[1] - b[0] * a[1]
            perim += Math.hypot(b[0] - a[0], b[1] - a[1])
          }
          return { aire: Math.abs(aire) / 2, aireSignee: aire / 2, perim, n: pts.length }
        }
      })
      const P = (expr) => page.evaluate(`(() => { const P = window.__primitives; return ${expr} })()`)

      /**
       * `linePoints` A GAGNÉ UN `n` OPTIONNEL, et le défaut doit être MUET.
       *
       * Le parseur de chemins SVG en avait besoin : seize intervalles par
       * segment quelle que soit sa longueur faisait qu'une polyligne de trois
       * cents sommets épuisait le plafond de points du chemin — un mur d'usage
       * (leçon n°48). Mais QuickShape, la marquee et les six formes de P2
       * appellent sans `n` et doivent retrouver leurs octets exacts,
       * arithmétique comprise : la boucle divise par `n`, et `n` doit y valoir
       * littéralement 16.
       *
       * L'oracle est `Object.is` nombre par nombre — pas une tolérance, pas une
       * longueur. Le témoin LARGE, lui, est le cas 1bis : une empreinte de
       * document gelée sur le commit de référence, qui rougirait si le défaut
       * avait bougé d'un ulp.
       */
      const defautMuet = await P(`(() => {
        const sans = P.linePoints(-7.5, 3.25, 100.125, -50.5, 0.5)
        const avec = P.linePoints(-7.5, 3.25, 100.125, -50.5, 0.5, 16)
        const memes = sans.length === avec.length && sans.every(
          (p, i) => p.every((v, k) => Object.is(v, avec[i][k])))
        return { memes, n: sans.length }
      })()`)
      j.cas('P2 · `linePoints` SANS `n` est bit-identique à `linePoints(…, 16)`',
        '17 points, égaux par `Object.is` composante par composante',
        `${defautMuet.n} points · ${defautMuet.memes ? 'identiques' : 'DIVERGENTS'}`,
        defautMuet.memes === true && defautMuet.n === 17)
      const densites = await P(`(() => {
        const out = {}
        for (const n of [1, 2, 4, 37]) {
          const p = P.linePoints(10, 20, 110, 20, 0.5, n)
          out[n] = { n: p.length, d: p[0][0], f: p[p.length - 1][0] }
        }
        return out
      })()`)
      j.cas('P2 · `n` décide du nombre d’intervalles, et les DEUX extrémités restent exactes',
        'n+1 points pour n ∈ {1, 2, 4, 37} · départ 10 et arrivée 110 au bit',
        JSON.stringify(densites),
        [1, 2, 4, 37].every((n) => densites[n].n === n + 1 &&
          densites[n].d === 10 && densites[n].f === 110))
      j.cas('contre-preuve · « `n` ne change rien au compte de points » doit TOMBER',
        'n = 4 rend 17 points comme le défaut',
        `${densites[4].n} points à n = 4`,
        densites[4].n === 17, { contrePreuve: true })

      const carre = await P('window.__mesure(P.rectPoints(0, 0, 100, 100, 0.5), true)')
      j.cas('P2 · un carré de côté 100 : aire 10 000, périmètre 400, 65 points',
        'aire 10000 ± 1e-9 · périmètre 400 ± 1e-9 · 65 points',
        `aire ${carre.aire} · périmètre ${carre.perim} · ${carre.n} points`,
        Math.abs(carre.aire - 10000) < 1e-9 && Math.abs(carre.perim - 400) < 1e-9 && carre.n === 65)

      const sommetsCarre = await P(
        'P.rectPoints(0, 0, 100, 100, 0.5).filter((_, i) => i % 16 === 0).slice(0, 4)')
      j.cas('P2 · le carré rend ses QUATRE sommets exacts, aux indices multiples de 16',
        '(0,0) (100,0) (100,100) (0,100)',
        JSON.stringify(sommetsCarre.map((p) => [p[0], p[1]])),
        JSON.stringify(sommetsCarre.map((p) => [p[0], p[1]])) === '[[0,0],[100,0],[100,100],[0,100]]')

      const rect = await P('window.__mesure(P.rectPoints(-30, 10, 70, 60, 0.5), true)')
      j.cas('P2 · un rectangle 100 × 50 posé par ses coins : aire 5 000, périmètre 300',
        'aire 5000 ± 1e-9 · périmètre 300 ± 1e-9',
        `aire ${rect.aire} · périmètre ${rect.perim}`,
        Math.abs(rect.aire - 5000) < 1e-9 && Math.abs(rect.perim - 300) < 1e-9)

      // Polygone régulier à n côtés, rayon r : aire = n·r²·sin(2π/n)/2.
      for (const n of [3, 5, 6, 12]) {
        const attendueAire = (n * 200 * 200 * Math.sin((2 * Math.PI) / n)) / 2
        const attenduPerim = 2 * n * 200 * Math.sin(Math.PI / n)
        const poly = await P(`window.__mesure(P.polygonePoints(0, 0, 200, ${n}, 0, 0.5), true)`)
        j.cas(`P2 · polygone régulier à ${n} côtés : aire et périmètre exacts`,
          `aire ${attendueAire.toFixed(6)} · périmètre ${attenduPerim.toFixed(6)} · ${n * 16 + 1} points`,
          `aire ${poly.aire.toFixed(6)} · périmètre ${poly.perim.toFixed(6)} · ${poly.n} points`,
          Math.abs(poly.aire - attendueAire) < 1e-9 * attendueAire &&
            Math.abs(poly.perim - attenduPerim) < 1e-9 * attenduPerim && poly.n === n * 16 + 1)
      }

      // Étoile à n branches : 2n sommets alternés, aire = n·rExt·rInt·sin(π/n).
      const attendueEtoile = 5 * 250 * 110 * Math.sin(Math.PI / 5)
      const etoile = await P('window.__mesure(P.etoilePoints(0, 0, 250, 110, 5, 0, 0.5), true)')
      j.cas('P2 · étoile à 5 branches : aire exacte et 10 sommets alternés',
        `aire ${attendueEtoile.toFixed(6)} · 161 points`,
        `aire ${etoile.aire.toFixed(6)} · ${etoile.n} points`,
        Math.abs(etoile.aire - attendueEtoile) < 1e-9 * attendueEtoile && etoile.n === 161)

      // La boîte du geste, avec ses deux modificateurs — le motif de la marquee.
      const boites = await P(`JSON.stringify([
        P.boiteDuGeste(100, 100, 300, 250, false, false),
        P.boiteDuGeste(100, 100, 300, 250, true, false),
        P.boiteDuGeste(100, 100, 300, 250, false, true),
        P.boiteDuGeste(100, 100, 60, 40, true, false),
      ])`)
      j.cas('P2 · `boiteDuGeste` : libre, carré, centré, et carré vers le HAUT-GAUCHE (le signe est gardé)',
        '[{100,100,300,250},{100,100,300,300},{-100,-50,300,250},{100,100,40,40}]',
        boites,
        boites === JSON.stringify([
          { x0: 100, y0: 100, x1: 300, y1: 250 },
          { x0: 100, y0: 100, x1: 300, y1: 300 },
          { x0: -100, y0: -50, x1: 300, y1: 250 },
          { x0: 100, y0: 100, x1: 40, y1: 40 },
        ]))

      // Les variantes PLATES n'allouent pas : le même tableau ressort.
      const memeTableau = await P(`(() => {
        const buf = []
        const a = P.rectPlat(buf, 0, 0, 10, 10)
        const b = P.ellipsePlat(buf, 0, 0, 10, 10, 24)
        return a === buf && b === buf && buf.length === 48
      })()`)
      j.cas('P2 · les variantes plates écrivent DANS le tableau reçu, sans en allouer un second',
        'même référence · 24 points = 48 nombres', String(memeTableau), memeTableau === true)

      /**
       * ─────── LES DEUX TAMPONS DE TAILLE FIXE, APRÈS LEUR PASSAGE EN ÉCRITURES
       * INDEXÉES (garde `hot-path-guard`, constat 6) ───────
       *
       * `rectPlat` et `boiteDuGestePlat` écrivaient `out.length = 0` puis
       * poussaient huit (resp. quatre) nombres, à chaque `pointermove` d'un
       * glisser de marquee. Elles écrivent maintenant par INDEX et fixent la
       * longueur une seule fois. Deux propriétés à tenir, et une seule des deux
       * est évidente :
       *
       *   • les MÊMES OCTETS qu'avant — vérifiés par `Object.is` contre les
       *     coordonnées écrites À LA MAIN ici, pas contre une seconde exécution
       *     du module (qui ne prouverait que son accord avec lui-même) ;
       *   • AUCUNE QUEUE PÉRIMÉE. C'est la propriété que la longueur fixée
       *     protège, et c'est le vrai risque du changement : le tampon de la
       *     marquee sort d'une ellipse à 256 nombres quand l'utilisateur bascule
       *     de mode, et un `out[0..7] = …` sans `out.length = 8` laisserait 248
       *     coordonnées d'ellipse derrière le rectangle. Ses lecteurs
       *     (`selectByLasso`, `pointInPoly`) les prendraient pour de la
       *     géométrie.
       */
      const platsFixes = await P(`(() => {
        // Un tampon SALE, de la taille d'une ellipse de marquee, pour que la
        // queue périmée ait de quoi survivre si la longueur n'était pas fixée.
        const buf = []
        for (let i = 0; i < 256; i++) buf.push(-777 - i)
        const r = P.rectPlat(buf, 100, -0, 300, 250)
        const attenduR = [100, -0, 300, -0, 300, 250, 100, 250]
        // ⚠️ LA LONGUEUR SE LIT TOUT DE SUITE : \`r\` et \`b\` sont LE MÊME
        // tableau — c'est tout l'intérêt des variantes plates — et l'appel
        // suivant le ramène à quatre. Lire \`r.length\` après \`b\` mesurait donc
        // la longueur de la boîte en croyant mesurer celle du rectangle, et
        // faisait tomber le cas sur un défaut du banc.
        const nR = r.length
        const bitR = nR === attenduR.length && attenduR.every((v, i) => Object.is(v, r[i]))
        const b = P.boiteDuGestePlat(buf, 100, 100, 40, 250, true, false)
        // ⇧ : le côté LONG (150) sur les deux axes, SIGNE gardé — dx = 40−100
        // est négatif, donc −150 ; dy = +150.
        const attenduB = [100, 100, 100 - 150, 100 + 150]
        const bitB = b.length === attenduB.length &&
          attenduB.every((v, i) => Object.is(v, b[i]))
        return {
          bitR, bitB, nR, nB: b.length,
          memeRef: r === buf && b === buf,
          // Ce que le tampon vaudrait s'il avait gardé sa queue.
          queue: buf.length > 4 ? buf.slice(4, 7) : [],
        }
      })()`)
      j.cas('P2 · `rectPlat` et `boiteDuGestePlat` écrivent les MÊMES octets par index, et NE LAISSENT AUCUNE QUEUE',
        '8 puis 4 nombres exacts (`Object.is`, −0 compris) · longueurs 8 et 4 · même tableau',
        JSON.stringify(platsFixes),
        platsFixes.bitR === true && platsFixes.bitB === true &&
          platsFixes.nR === 8 && platsFixes.nB === 4 && platsFixes.memeRef === true)
      /**
       * CONTRE-PREUVE — elle sabote le SUJET, pas l'instrument : le même tampon
       * sale, mais on n'appelle personne. « Il ne reste rien derrière les quatre
       * premiers nombres » doit alors TOMBER. Sans elle, le cas ci-dessus serait
       * vert sur un tampon qui n'a jamais eu de queue à perdre, et ne dirait
       * rien de la longueur.
       */
      const sansAppel = await P(`(() => {
        const buf = []
        for (let i = 0; i < 256; i++) buf.push(-777 - i)
        return { n: buf.length, queue: buf.slice(4, 7) }
      })()`)
      j.cas('contre-preuve · un tampon sale de 256 nombres se réduirait tout seul à 4',
        'longueur 4 sans que personne n’ait écrit dedans',
        JSON.stringify(sansAppel), sansAppel.n === 4, { contrePreuve: true })

      /**
       * LE RECTANGLE ARRONDI — les trois propriétés que sa prose PROMET.
       *
       * Le neutre se compare avec `Object.is` et non par `JSON.stringify` :
       * `JSON.stringify(-0)` rend `"0"`, donc une comparaison de chaînes
       * appellerait « au bit » deux tableaux qui diffèrent d'un signe de zéro —
       * exactement l'octet que la leçon n°76 traque.
       */
      const neutreArrondi = await P(`(() => {
        const a = P.rectArrondiPoints(0, 0, 100, 100, 0, 0.5)
        const b = P.rectPoints(0, 0, 100, 100, 0.5)
        if (a.length !== b.length) return { egal: false, n: a.length, m: b.length, ou: 'longueur' }
        for (let i = 0; i < a.length; i++) {
          for (let k = 0; k < 3; k++) {
            if (!Object.is(a[i][k], b[i][k])) return { egal: false, n: a.length, m: b.length, ou: i + '/' + k }
          }
        }
        return { egal: true, n: a.length, m: b.length, ou: 'aucun' }
      })()`)
      j.cas('P2 · `rectArrondiPoints` à rayon NUL retombe sur `rectPoints`, au bit (`Object.is`)',
        '65 points identiques un à un, signe du zéro compris',
        `${neutreArrondi.n} vs ${neutreArrondi.m} points · premier écart : ${neutreArrondi.ou}`,
        neutreArrondi.egal === true && neutreArrondi.n === 65)

      /**
       * L'ÉCRÊTAGE : un rayon absurde (999) sur un rectangle 100 × 50 doit
       * retomber sur 25 — la moitié du plus petit côté — et rendre un STADE,
       * pas une forme qui se croise. L'aire est le juge : une forme
       * auto-sécante voit ses deux boucles se compenser dans le lacet et rend
       * une aire qui ne peut pas coller à celle du stade.
       *
       * La tolérance est relative à 1e-3 et non à 1e-9 parce que les arcs sont
       * des polylignes INSCRITES (48 segments par quart) : elles rognent
       * 0,35 px² sur les 4 463,50 px² du stade exact, soit 8·10⁻⁵ en relatif.
       *
       * Le COMPTE de points est plus petit que celui d'un rayon ordinaire (225
       * contre 257) et c'est le signe attendu de l'écrêtage : au rayon maximal,
       * les deux côtés courts ont une longueur NULLE, ils n'émettent aucun
       * point intérieur, et le congé suivant démarre là où le précédent finit.
       */
      const stadeExact = 100 * 50 - (4 - Math.PI) * 25 * 25
      const stade = await P('window.__mesure(P.rectArrondiPoints(0, 0, 100, 50, 999, 0.5), true)')
      j.cas('P2 · rayon 999 sur un 100 × 50 : ÉCRÊTÉ à 25, et la forme est un stade — pas une boucle croisée',
        `aire ${stadeExact.toFixed(3)} ± 0,1 % · 225 points`,
        `aire ${stade.aire.toFixed(3)} · ${stade.n} points`,
        Math.abs(stade.aire - stadeExact) < 1e-3 * stadeExact && stade.n === 225)

      /**
       * ─────────── AUCUN POINT CONFONDU NE SORT D'UN GÉNÉRATEUR ───────────
       *
       * Deux points coïncidents donnent au tessellateur une normale indéfinie
       * (un `0/0`) et font piétiner la progression le long du trait, donc la
       * rampe de pression et le taper. Le compte de points ne dit RIEN de ça :
       * une forme peut avoir exactement le bon nombre de points et en empiler
       * vingt au même endroit — c'est précisément ce que faisait la première
       * version de `rectArrondiPoints`.
       *
       * On mesure donc le plus petit écart entre deux points CONSÉCUTIFS, le
       * bouclage du dernier au premier compris, et on le rapporte à la taille
       * de la forme : « petit » n'a de sens que relativement.
       */
      await page.evaluate(() => {
        window.__ecartMin = (pts, ferme) => {
          const p = ferme ? pts.slice(0, -1) : pts
          let m = Infinity
          let ou = -1
          for (let i = 0; i < p.length; i++) {
            if (!ferme && i === p.length - 1) break
            const b = p[(i + 1) % p.length]
            const d = Math.hypot(b[0] - p[i][0], b[1] - p[i][1])
            if (d < m) { m = d; ou = i }
          }
          return { m, ou, n: p.length }
        }
      })
      const serres = await P(`(() => {
        const formes = [
          ['rectPoints', P.rectPoints(0, 0, 100, 100, 0.5), 100],
          ['rectArrondi r=25', P.rectArrondiPoints(0, 0, 100, 100, 25, 0.5), 100],
          ['rectArrondi écrêté', P.rectArrondiPoints(0, 0, 100, 50, 999, 0.5), 100],
          ['rectArrondi haut-droite', P.rectArrondiPoints(0, 100, 100, 0, 25, 0.5), 100],
          ['polygone 6', P.polygonePoints(0, 0, 200, 6, 0, 0.5), 400],
          ['étoile 5', P.etoilePoints(0, 0, 250, 110, 5, 0, 0.5), 500],
        ]
        let pire = Infinity
        let qui = ''
        for (const [nom, pts, taille] of formes) {
          const e = window.__ecartMin(pts, true)
          const relatif = e.m / taille
          if (relatif < pire) { pire = relatif; qui = nom + ' (indice ' + e.ou + ', ' + e.m.toFixed(4) + ' px)' }
        }
        return { pire, qui }
      })()`)
      j.cas('P2 · AUCUN point confondu : les six formes gardent leurs points consécutifs séparés',
        'le plus petit écart de toutes les formes > 1e-6 de leur taille',
        `pire = ${serres.pire.toExponential(3)} · ${serres.qui}`,
        serres.pire > 1e-6)

      /**
       * Le sabotage de cette sonde-là : on empile deux points au milieu d'une
       * forme saine. Sans lui, un `__ecartMin` qui rendrait `Infinity`, ou qui
       * s'arrêterait au premier point, laisserait le cas ci-dessus vert sur
       * n'importe quoi.
       */
      const doublon = await P(`(() => {
        const pts = P.rectArrondiPoints(0, 0, 100, 100, 25, 0.5)
        const sain = window.__ecartMin(pts, true).m
        pts.splice(40, 0, [pts[40][0], pts[40][1], pts[40][2]])
        const mordu = window.__ecartMin(pts, true)
        return { sain, mordu: mordu.m, ou: mordu.ou }
      })()`)
      j.cas('contre-preuve · un point DUPLIQUÉ au milieu de la forme échappe à la sonde d’écart',
        'empiler deux points identiques doit ramener l’écart minimal à 0',
        `sain ${doublon.sain.toFixed(4)} · avec doublon ${doublon.mordu} (indice ${doublon.ou})`,
        doublon.mordu > 1e-6 * 100, { contrePreuve: true })

      /**
       * ─────────── LE SENS DU GESTE, QUI EST UN SIGNE ───────────
       *
       * Le sens de parcours d'un polygone est le SIGNE de ses croisements pour
       * la règle non nulle du lasso. Un générateur qui rendrait tantôt un sens
       * tantôt l'autre selon le rayon ferait basculer une sélection au
       * franchissement de `r = 0` — et ce basculement-là est INVISIBLE à toute
       * mesure d'aire absolue, ce que les cas ci-dessus emploient partout
       * ailleurs. On mesure donc ici l'aire SIGNÉE, aux quatre directions.
       */
      const sensGeste = await P(`(() => {
        const dirs = {
          'bas-droite': [0, 0, 100, 100],
          'haut-droite': [0, 100, 100, 0],
          'haut-gauche': [100, 100, 0, 0],
          'bas-gauche': [100, 0, 0, 100],
        }
        const out = []
        let accord = true
        for (const k of Object.keys(dirs)) {
          const a = dirs[k]
          const plat = window.__mesure(P.rectPoints(a[0], a[1], a[2], a[3], 0.5), true).aireSignee
          const rond = window.__mesure(P.rectArrondiPoints(a[0], a[1], a[2], a[3], 25, 0.5), true).aireSignee
          // Le signe n'est pas seulement « le même des deux côtés » : pour ce
          // parcours, la formule du lacet vaut exactement dx · dy. On exige
          // donc la VALEUR du signe, sans quoi deux générateurs renversés
          // ensemble passeraient d'accord.
          const attendu = Math.sign((a[2] - a[0]) * (a[3] - a[1]))
          if (Math.sign(plat) !== attendu || Math.sign(rond) !== attendu ||
              Math.abs(Math.abs(plat) - 10000) > 1e-9) accord = false
          out.push(k + ' ' + (plat > 0 ? '+' : '−') + Math.abs(plat).toFixed(0) + '/' + (rond > 0 ? '+' : '−') + Math.abs(rond).toFixed(0))
        }
        return { accord, texte: out.join(' · ') }
      })()`)
      j.cas('P2 · le rayon ne RENVERSE pas le sens du geste : aire signée du signe de `dx · dy`, à `r = 0` comme à `r = 25`',
        'bas-droite + · haut-droite − · haut-gauche + · bas-gauche − — la valeur du signe, pas seulement l’accord des deux',
        sensGeste.texte, sensGeste.accord === true)

      /* ─────────── `ellipseSegments`, ses deux unités devenues paramètres ─────────── */
      const seg = await P(`(() => {
        // L'oracle : la formule d'ellipseSegments (main.ts:8053-8056),
        // recopiée avec sa constante
        // MARQUEE_ERR_PX = 0,5 et son plancher d'UN PIXEL ÉCRAN.
        const main = (r) => Math.min(128, Math.max(24, Math.ceil(Math.PI * Math.sqrt(Math.max(r, 1) / (2 * 0.5)))))
        let ident = true
        let ou = -1
        for (let r = 0; r <= 4000; r += 7) {
          if (P.ellipseSegments(r, 0.5, 1) !== main(r)) { ident = false; if (ou < 0) ou = r }
        }
        return {
          ident, ou,
          plafonne: P.ellipseSegments(1e6, 0.5, 1),
          releve: P.ellipseSegments(1e6, 0.5, 1, 4096),
          brut: Math.ceil(Math.PI * Math.sqrt(1e6 / 1)),
        }
      })()`)
      j.cas('P2 · `ellipseSegments(r, 0,5, 1)` rend exactement ce que rendait `main.ts` — 572 rayons balayés',
        'identique sur 0 → 4 000 par pas de 7',
        seg.ident ? 'identique partout' : `premier écart au rayon ${seg.ou}`,
        seg.ident === true)
      j.cas('P2 · le plafond `nMax` MORD, et l’appelant peut le relever pour assumer le coût',
        'à r = 10⁶ et err = 0,5 : 3 142 segments demandés, 128 rendus · nMax = 4 096 → 3 142',
        `demandés ${seg.brut} · rendus ${seg.plafonne} · avec nMax 4096 : ${seg.releve}`,
        seg.brut === 3142 && seg.plafonne === 128 && seg.releve === 3142)

      /* ─────────── la boîte du geste, plate et allouante, doivent s'accorder ─────────── */
      const deuxBoites = await P(`(() => {
        const buf = []
        const dirs = [[100,100,300,250], [100,100,300,-50], [100,100,-100,250], [100,100,-100,-50]]
        let accord = true
        let memeRef = true
        let ecart = 'aucun'
        let combinaisons = 0
        for (const d of dirs) {
          for (const carre of [false, true]) {
            for (const centre of [false, true]) {
              combinaisons++
              const o = P.boiteDuGeste(d[0], d[1], d[2], d[3], carre, centre)
              const r = P.boiteDuGestePlat(buf, d[0], d[1], d[2], d[3], carre, centre)
              if (r !== buf || buf.length !== 4) memeRef = false
              const champs = [o.x0, o.y0, o.x1, o.y1]
              for (let i = 0; i < 4; i++) {
                if (!Object.is(champs[i], buf[i])) {
                  accord = false
                  if (ecart === 'aucun') ecart = d.join(',') + ' carre=' + carre + ' centre=' + centre + ' champ ' + i
                }
              }
            }
          }
        }
        return { accord, memeRef, ecart, combinaisons }
      })()`)
      j.cas('P2 · `boiteDuGestePlat` et `boiteDuGeste` rendent les MÊMES quatre nombres, dans le même ordre',
        '16 combinaisons (4 directions × carré × centré) · même tableau rendu · aucun écart `Object.is`',
        `${deuxBoites.combinaisons} combinaisons · tableau reçu rendu : ${deuxBoites.memeRef} · premier écart : ${deuxBoites.ecart}`,
        deuxBoites.accord === true && deuxBoites.memeRef === true && deuxBoites.combinaisons === 16)

      /* ─────────── un `n` qui n'est pas un nombre de côtés est REFUSÉ ─────────── */
      const refus = await P(`(() => {
        const essai = (f) => { try { f(); return 'PAS LEVÉ' } catch (e) { return e.constructor.name + ' : ' + e.message } }
        return {
          poly2: essai(() => P.polygonePoints(0, 0, 200, 2, 0, 0.5)),
          polyNaN: essai(() => P.polygonePoints(0, 0, 200, NaN, 0, 0.5)),
          etoile2: essai(() => P.etoilePoints(0, 0, 250, 110, 2, 0, 0.5)),
          etoileInf: essai(() => P.etoilePoints(0, 0, 250, 110, Infinity, 0, 0.5)),
          polyOk: essai(() => P.polygonePoints(0, 0, 200, 3, 0, 0.5)),
          etoileOk: essai(() => P.etoilePoints(0, 0, 250, 110, 3, 0, 0.5)),
        }
      })()`)
      j.cas('P2 · `polygonePoints` REFUSE un `n` qui n’est pas un nombre de côtés (2, `NaN`)',
        'RangeError · polygone : n doit être un entier ≥ 3, reçu …',
        `${refus.poly2} | ${refus.polyNaN}`,
        refus.poly2 === 'RangeError : polygone : n doit être un entier ≥ 3, reçu 2' &&
          refus.polyNaN === 'RangeError : polygone : n doit être un entier ≥ 3, reçu NaN')
      j.cas('P2 · `etoilePoints` REFUSE de même (2, `Infinity`)',
        'RangeError · étoile : n doit être un entier ≥ 3, reçu …',
        `${refus.etoile2} | ${refus.etoileInf}`,
        refus.etoile2 === 'RangeError : étoile : n doit être un entier ≥ 3, reçu 2' &&
          refus.etoileInf === 'RangeError : étoile : n doit être un entier ≥ 3, reçu Infinity')
      /**
       * ⚠️ SANS CE CAS-LÀ, LES DEUX PRÉCÉDENTS SERAIENT VERTS POUR RIEN. Un
       * `throw` posé en première ligne — sans condition — les satisferait tous
       * les deux : ils ne demandent qu'à voir une erreur. Celui-ci exige qu'un
       * `n` VALIDE, lui, passe.
       */
      j.cas('contre-preuve · un `n` parfaitement valide (3) lève AUSSI, donc le refus n’est pas conditionnel',
        'les deux générateurs doivent accepter n = 3 sans broncher',
        `polygone : ${refus.polyOk} | étoile : ${refus.etoileOk}`,
        refus.polyOk !== 'PAS LEVÉ' || refus.etoileOk !== 'PAS LEVÉ', { contrePreuve: true })

      /* ─────────── `tournerPoints` et `ellipsePlat`, mesurées ─────────── */
      await page.evaluate(() => {
        // Le tableau PLAT d'`ellipsePlat` remis en points, pour que `__mesure`
        // et `__ecartMin` le lisent comme n'importe quelle autre forme.
        window.__enPaires = (plat) => {
          const o = []
          for (let i = 0; i < plat.length; i += 2) o.push([plat[i], plat[i + 1], 0.5])
          return o
        }
      })

      /**
       * LA ROTATION D'UN QUART DE TOUR, ET POURQUOI PAS `Object.is` ICI.
       *
       * `Math.cos(Math.PI / 2)` vaut 6,123·10⁻¹⁷ et non zéro : aucune rotation
       * d'un quart de tour n'est exacte en flottant, et exiger l'égalité au bit
       * sur ses quatre sommets serait exiger que la bibliothèque
       * mathématique mente. Deux des quatre sommets tombent juste, deux portent
       * un résidu de 3,06·10⁻¹⁵ — on mesure donc à 10⁻¹², treize ordres de
       * grandeur sous le côté du carré.
       *
       * S'y ajoute la propriété qu'une rotation DOIT tenir exactement : elle ne
       * change ni l'aire ni le SENS de parcours. Une matrice dont un signe
       * serait inversé rendrait des sommets tout aussi plausibles, mais une aire
       * signée renversée.
       */
      const rota = await P(`(() => {
        const carre = P.rectPoints(0, 0, 100, 100, 0.5)
        const tourne = P.tournerPoints(carre, 50, 50, Math.PI / 2)
        const attendus = [[100, 0], [100, 100], [0, 100], [0, 0]]
        let pire = 0
        for (let s = 0; s < 4; s++) {
          const p = tourne[s * 16]
          pire = Math.max(pire, Math.abs(p[0] - attendus[s][0]), Math.abs(p[1] - attendus[s][1]))
        }
        return {
          pire,
          aireAvant: window.__mesure(carre, true).aireSignee,
          aireApres: window.__mesure(tourne, true).aireSignee,
          neuf: tourne !== carre && tourne[0] !== carre[0],
        }
      })()`)
      j.cas('P2 · `tournerPoints` d’un quart de tour : les quatre sommets tournent, l’aire SIGNÉE ne bouge pas',
        'sommets à 1e-12 près · aire signée +10 000 avant comme après · tableau neuf',
        `écart max ${rota.pire.toExponential(3)} · aire ${rota.aireAvant} → ${rota.aireApres} · neuf ${rota.neuf}`,
        rota.pire < 1e-12 && rota.aireAvant === 10000 && rota.aireApres === 10000 && rota.neuf === true)

      /**
       * LE NEUTRE, LUI, SE MESURE AU BIT — c'est là qu'`Object.is` a un sens, et
       * c'est là qu'il attrape ce qu'aucune tolérance ne verrait : le signe d'un
       * zéro. À `theta = 0`, la voie générale calculerait `cx + dx*1 - dy*0`,
       * qui rend `+0` là où l'entrée portait `-0`.
       */
      const neutreRot = await P(`(() => {
        const src = [[1, -0, 0.3], [-0, 2, 0.7], [-5.5, -0, 0.1]]
        const t = P.tournerPoints(src, 0, 0, 0)
        let auBit = t.length === src.length
        for (let i = 0; auBit && i < src.length; i++) {
          for (let k = 0; k < 3; k++) if (!Object.is(src[i][k], t[i][k])) auBit = false
        }
        const neufs = t !== src && src.every((p, i) => p !== t[i])
        return { auBit, neufs, zero: Object.is(t[0][1], -0) }
      })()`)
      j.cas('P2 · `tournerPoints` à `theta = 0` : mêmes octets (signe du zéro compris) mais tableaux NEUFS',
        '`Object.is` sur tous les points · tableau et sous-tableaux neufs · le −0 survit',
        `au bit ${neutreRot.auBit} · neufs ${neutreRot.neufs} · −0 gardé ${neutreRot.zero}`,
        neutreRot.auBit === true && neutreRot.neufs === true && neutreRot.zero === true)

      /**
       * L'ELLIPSE TOURNÉE : une rotation ne change pas l'aire. C'est la seule
       * mesure qui distingue une vraie matrice de rotation d'un cisaillement ou
       * d'une mise à l'échelle — lesquels rendraient, eux aussi, une ellipse
       * d'allure parfaitement plausible.
       */
      const ellRot = await P(`(() => {
        const nu = window.__enPaires(P.ellipsePlat([], 0, 0, 200, 80, 64, 0, 1, 0, false))
        const rot = window.__enPaires(P.ellipsePlat([], 0, 0, 200, 80, 64, 0, 1, Math.PI / 4, false))
        const an = window.__mesure(nu, false).aire
        const ar = window.__mesure(rot, false).aire
        return { an, ar, relatif: Math.abs(ar - an) / an, n: nu.length, m: rot.length }
      })()`)
      j.cas('P2 · `ellipsePlat` à `rot = π/4` garde EXACTEMENT l’aire de la même ellipse droite',
        `aire ${ellRot.an.toFixed(6)} des deux côtés à 1e-9 près · 64 points chacune`,
        `droite ${ellRot.an.toFixed(6)} · tournée ${ellRot.ar.toFixed(6)} · écart relatif ${ellRot.relatif.toExponential(3)}`,
        ellRot.relatif < 1e-9 && ellRot.n === 64 && ellRot.m === 64)

      /**
       * `a0` ET `dir` NE SONT PAS DÉCORATIFS : le premier dit où l'on commence,
       * le second dans quel sens on tourne — donc, encore une fois, le signe des
       * croisements de la règle non nulle. On vérifie les deux par leur effet :
       * le point de départ EST en haut, le suivant a bien avancé de 15° dans le
       * sens demandé, et l'aire signée change de signe avec `dir`.
       */
      const ellDir = await P(`(() => {
        const h = P.ellipsePlat([], 0, 0, 100, 100, 24, Math.PI / 2, -1, 0, false)
        const p = P.ellipsePlat([], 0, 0, 100, 100, 24, Math.PI / 2, 1, 0, false)
        const attX = 100 * Math.cos(5 * Math.PI / 12)
        const attY = 100 * Math.sin(5 * Math.PI / 12)
        return {
          depart: [h[0], h[1]],
          suivant: [h[2], h[3]],
          ecart: Math.max(Math.abs(h[2] - attX), Math.abs(h[3] - attY)),
          horaire: window.__mesure(window.__enPaires(h), false).aireSignee,
          antihoraire: window.__mesure(window.__enPaires(p), false).aireSignee,
        }
      })()`)
      j.cas('P2 · `a0 = π/2` part EN HAUT et `dir = -1` tourne dans l’autre sens (15° par pas, aire signée renversée)',
        'départ (0, 100) · suivant à 75° = (25,8819, 96,5926) · aire signée − à dir = −1, + à dir = +1',
        `départ (${ellDir.depart[0].toExponential(2)}, ${ellDir.depart[1]}) · suivant (${ellDir.suivant[0].toFixed(4)}, ${ellDir.suivant[1].toFixed(4)}) · aires ${ellDir.horaire.toFixed(2)} / ${ellDir.antihoraire.toFixed(2)}`,
        Math.abs(ellDir.depart[0]) < 1e-12 && ellDir.depart[1] === 100 && ellDir.ecart < 1e-9 &&
          ellDir.horaire < 0 && ellDir.antihoraire > 0 &&
          Math.abs(ellDir.horaire + ellDir.antihoraire) < 1e-9)

      /**
       * ─────────── `ellipsePlat` CONTRE LA BOUCLE QU'ELLE REMPLACERA ───────────
       *
       * L'oracle est la boucle d'ellipse de `marqueePoly` (src/main.ts:8110-8114),
       * RECOPIÉE ICI à la main — pas importée, pas dérivée. C'est ce qui en fait
       * un oracle : deux écritures indépendantes du même calcul, comparées au
       * bit. Le premier rapport ne pouvait qu'ARGUMENTER cette équivalence
       * (« l'addition de zéro et la multiplication par un sont neutres, et la
       * multiplication est commutative en IEEE 754 ») ; elle est maintenant
       * mesurée, sur trois jeux dont deux à rayons distincts et centre non nul.
       */
      const contreMarquee = await P(`(() => {
        const oracle = (cx, cy, rx, ry, n) => {
          const p = []
          for (let i = 0; i < n; i++) {
            const t = (i / n) * Math.PI * 2
            p.push(cx + rx * Math.cos(t), cy + ry * Math.sin(t))
          }
          return p
        }
        const jeux = [[0, 0, 10, 10, 24], [137.5, -42.25, 210, 60, 24], [-3.75, 987.125, 60, 210, 37]]
        let accord = true
        let ecart = 'aucun'
        let nombres = 0
        for (const g of jeux) {
          const a = P.ellipsePlat([], g[0], g[1], g[2], g[3], g[4])
          const b = oracle(g[0], g[1], g[2], g[3], g[4])
          nombres += a.length
          if (a.length !== b.length) { accord = false; ecart = g.join(',') + ' longueur'; continue }
          for (let i = 0; i < a.length; i++) {
            if (!Object.is(a[i], b[i])) { accord = false; if (ecart === 'aucun') ecart = g.join(',') + ' nombre ' + i }
          }
        }
        // Le sabotage : le même oracle, avec un rayon vertical décalé de 1 %.
        const g = jeux[1]
        const triche = P.ellipsePlat([], g[0], g[1], g[2], g[3], g[4])
        const decale = oracle(g[0], g[1], g[2], g[3] * 1.01, g[4])
        const sourd = triche.every((v, i) => Object.is(v, decale[i]))
        return { accord, ecart, nombres, sourd }
      })()`)
      j.cas('P2 · `ellipsePlat` rend au BIT ce que rend la boucle de `marqueePoly` — oracle recopié à la main',
        '3 jeux · 170 nombres · aucun écart `Object.is`',
        `${contreMarquee.nombres} nombres comparés · premier écart : ${contreMarquee.ecart}`,
        contreMarquee.accord === true && contreMarquee.nombres === 170)
      j.cas('contre-preuve · l’oracle dont le rayon vertical est décalé de 1 % passe QUAND MÊME',
        'la comparaison au bit doit distinguer deux ellipses de rayons différents',
        `égalité avec l’ellipse décalée : ${contreMarquee.sourd}`,
        contreMarquee.sourd === true, { contrePreuve: true })

      /* ─────────── le plafond de côtés MORD, et se relève ─────────── */
      const plafondCotes = await P(`(() => ({
        polyDefaut: P.polygonePoints(0, 0, 200, 1000, 0, 0.5).length,
        polyRelevé: P.polygonePoints(0, 0, 200, 1000, 0, 0.5, 1000).length,
        etoileDefaut: P.etoilePoints(0, 0, 250, 110, 1000, 0, 0.5).length,
        etoileRelevé: P.etoilePoints(0, 0, 250, 110, 1000, 0, 0.5, 1000).length,
      }))()`)
      j.cas('P2 · demander 1 000 côtés en rend 64 (32 pointes) — et `nMax` permet de les demander vraiment',
        'polygone 1 025 → 16 001 points · étoile 1 025 → 32 001 points',
        `polygone ${plafondCotes.polyDefaut} → ${plafondCotes.polyRelevé} · étoile ${plafondCotes.etoileDefaut} → ${plafondCotes.etoileRelevé}`,
        plafondCotes.polyDefaut === 1025 && plafondCotes.polyRelevé === 16001 &&
          plafondCotes.etoileDefaut === 1025 && plafondCotes.etoileRelevé === 32001)

      /**
       * ─────────── LE PLAFOND PASSE LA MÊME GARDE QUE LE PLANCHER ───────────
       *
       * `Math.min(nMax, …)` COURT-CIRCUITE l'exigence des trois côtés : avant
       * cette garde, `nMax = 2` rendait un « polygone » à deux sommets sans que
       * rien ne lève — le plancher gardé d'un côté, franchi de l'autre. Et un
       * `nMax` non fini vidait la boucle de sommets, faisant remonter un
       * `TypeError` anglais depuis `polyPoints`, à trois fonctions de la vraie
       * cause. On vérifie donc que la borne fautive est NOMMÉE, et que c'est `n`
       * qui est nommée quand les deux sont invalides.
       */
      const refusMax = await P(`(() => {
        const essai = (f) => { try { f(); return 'PAS LEVÉ' } catch (e) { return e.constructor.name + ' : ' + e.message } }
        return {
          poly2: essai(() => P.polygonePoints(0, 0, 200, 6, 0, 0.5, 2)),
          polyNaN: essai(() => P.polygonePoints(0, 0, 200, 6, 0, 0.5, NaN)),
          polyNeg: essai(() => P.polygonePoints(0, 0, 200, 6, 0, 0.5, -5)),
          etoile2: essai(() => P.etoilePoints(0, 0, 250, 110, 6, 0, 0.5, 2)),
          lesDeux: essai(() => P.polygonePoints(0, 0, 200, 2, 0, 0.5, 2)),
          valide: essai(() => P.polygonePoints(0, 0, 200, 6, 0, 0.5, 3)),
        }
      })()`)
      j.cas('P2 · un `nMax` sous le plancher (2), non fini ou négatif est REFUSÉ, et le message le NOMME',
        'RangeError · <forme> : nMax doit être un entier ≥ 3, reçu … — pour 2, NaN, −5, et sur les deux générateurs',
        `${refusMax.poly2} | ${refusMax.polyNaN} | ${refusMax.polyNeg} | ${refusMax.etoile2}`,
        refusMax.poly2 === 'RangeError : polygone : nMax doit être un entier ≥ 3, reçu 2' &&
          refusMax.polyNaN === 'RangeError : polygone : nMax doit être un entier ≥ 3, reçu NaN' &&
          refusMax.polyNeg === 'RangeError : polygone : nMax doit être un entier ≥ 3, reçu -5' &&
          refusMax.etoile2 === 'RangeError : étoile : nMax doit être un entier ≥ 3, reçu 2')
      j.cas('P2 · quand `n` ET `nMax` sont invalides, c’est `n` qui est nommée — la valeur que l’appelant croit fournir',
        'RangeError · polygone : n doit être un entier ≥ 3, reçu 2',
        refusMax.lesDeux,
        refusMax.lesDeux === 'RangeError : polygone : n doit être un entier ≥ 3, reçu 2')
      /**
       * ⚠️ SANS CELLE-CI, LES DEUX CAS CI-DESSUS SERAIENT VERTS POUR RIEN : un
       * `throw` inconditionnel les satisferait tous les deux. Un `nMax` valide
       * doit passer — et écrêter pour de bon, ce que le compte de points dit.
       */
      j.cas('contre-preuve · un `nMax` parfaitement valide (3) lève AUSSI, donc le refus n’est pas inconditionnel',
        'nMax = 3 sur un hexagone doit passer et rendre un triangle (49 points)',
        `nMax = 3 → ${refusMax.valide}`,
        refusMax.valide !== 'PAS LEVÉ', { contrePreuve: true })

      /**
       * ─────────── LE GESTE DÉGÉNÉRÉ, ÉNONCÉ PLUTÔT QUE PROMIS ───────────
       *
       * `pousserDistinct` promet en majuscules qu'aucun point confondu ne sort
       * d'un congé. Un geste de mesure nulle (`x0 === x1`) en produit pourtant
       * 32 paires — et c'est normal : le rectangle demandé EST un segment. Rien
       * ne le refuse (refuser casserait la marquee à la première frame d'un
       * glisser, qui commence toujours par un déplacement nul) et rien ne le
       * corrige. Ce cas est donc là pour que la borne de la promesse soit
       * MESURÉE, et pas seulement écrite dans un commentaire : le jour où un
       * appelant s'y heurtera, la ligne existera déjà.
       */
      const degenere = await P(`(() => {
        const plat = P.rectPoints(50, 0, 50, 100, 0.5)
        const rond = P.rectArrondiPoints(50, 0, 50, 100, 25, 0.5)
        let confondus = 0
        for (let i = 0; i + 1 < plat.length; i++) {
          if (plat[i][0] === plat[i + 1][0] && plat[i][1] === plat[i + 1][1]) confondus++
        }
        let identiques = plat.length === rond.length
        for (let i = 0; identiques && i < plat.length; i++) {
          for (let k = 0; k < 3; k++) if (!Object.is(plat[i][k], rond[i][k])) identiques = false
        }
        return { n: plat.length, confondus, identiques }
      })()`)
      j.cas('P2 · geste de mesure NULLE : la promesse « aucun point confondu » s’arrête là, et on le dit',
        '65 points dont 32 paires confondues · le rayon est écrêté à 0, donc `rectArrondiPoints` rend le même tracé au bit',
        `${degenere.n} points · ${degenere.confondus} paires confondues · identique à rectPoints : ${degenere.identiques}`,
        degenere.n === 65 && degenere.confondus === 32 && degenere.identiques === true)

      /**
       * ─────────── LE SABOTAGE DU CAS 2, ET POURQUOI IL EST NÉCESSAIRE ───────────
       *
       * Les onze cas ci-dessus reposent TOUS sur `window.__mesure`. Un
       * instrument qui ne lirait que les quatre coins d'un carré — ou pire, qui
       * rendrait une constante — les laisserait tous verts pendant qu'un
       * générateur cassé au MILIEU d'un côté passerait sans un mot. C'est la
       * cécité que ce sabotage attrape, et il l'attrape par le seul geste qui
       * la distingue : on déforme le nuage LÀ OÙ l'instrument est soupçonné de
       * ne pas regarder, à l'index 8 — le milieu du premier côté, entre deux
       * sommets — puis on le rend à sa place.
       *
       * ⚠️ Ce n'est PAS une attente perturbée à la main (« et si l'aire valait
       * 9 999 ? ») : une contre-preuve construite pour différer tomberait aussi
       * bien sur un instrument mort. Celle-ci sabote le SUJET et le mesure à
       * travers l'instrument réel, sur le modèle du sabotage du cas 1.
       */
      const bosse = await P(`(() => {
        const pts = P.rectPoints(0, 0, 100, 100, 0.5)
        const sain = window.__mesure(pts, true)
        const avantX = pts[8][0]
        const avantY = pts[8][1]
        pts[8] = [avantX, avantY - 20, pts[8][2]]
        const mordu = window.__mesure(pts, true)
        pts[8] = [avantX, avantY, pts[8][2]]
        const rendu = window.__mesure(pts, true)
        return {
          avant: [avantX, avantY], apres: [pts[8][0], pts[8][1] - 20],
          sain: sain.aire, mordu: mordu.aire, rendu: rendu.aire,
          perimSain: sain.perim, perimMordu: mordu.perim,
        }
      })()`)

      /* PRÉMISSE du sabotage : sans morsure, les deux contre-preuves ne portent
       * sur rien — elles tomberaient en accusant l'instrument d'une cécité qui
       * ne serait que l'inertie du sabotage. */
      j.cas('prémisse (formes) · le point milieu du premier côté a bien BOUGÉ de 20 px, puis a été rendu',
        '(50,0) → (50,−20) → (50,0)',
        `(${bosse.avant[0]},${bosse.avant[1]}) → (${bosse.apres[0]},${bosse.apres[1]}) → (${bosse.avant[0]},${bosse.avant[1]})`,
        bosse.avant[0] === 50 && bosse.avant[1] === 0 && bosse.apres[1] === -20)

      j.cas('contre-preuve · une bosse de 20 px au MILIEU d’un côté ne dérange PAS l’aire mesurée',
        'déformer le nuage entre deux sommets doit changer aire ET périmètre',
        `aire ${bosse.sain} → ${bosse.mordu} · périmètre ${bosse.perimSain.toFixed(6)} → ${bosse.perimMordu.toFixed(6)}`,
        bosse.mordu === bosse.sain && bosse.perimMordu === bosse.perimSain, { contrePreuve: true })

      j.cas('contre-preuve · le point rendu à sa place ne rétablit PAS l’aire',
        'le nuage restauré, l’aire doit revenir à 10 000',
        `sain ${bosse.sain} · restaurée ${bosse.rendu}`,
        bosse.rendu !== bosse.sain, { contrePreuve: true })

      j.cas('contre-preuve · un rectangle de côté 100 dont on attendrait une aire de 9 999 DOIT tomber',
        'aire = 9999', `aire ${carre.aire}`, Math.abs(carre.aire - 9999) < 1e-9, { contrePreuve: true })
      j.cas('page saine (formes)', '0 erreur JS', String(erreurs.length), erreurs.length === 0)
    } finally { await fermer() }
  }

  /* ── CAS 3 : l'aplatissement de Bézier, mesuré à la FLÈCHE ── */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1' })
    try {
      /**
       * L'ORACLE DE CE CAS EST LA FLÈCHE : la plus grande distance entre la
       * courbe VRAIE, évaluée analytiquement, et la polyligne qui la remplace.
       * Pas un rendu, pas un compte de points, pas une profondeur de récursion —
       * la seule grandeur dont l'appelant se sert, et la seule que la tolérance
       * promette (leçon n°48 : un seuil doit se mesurer dans l'unité qu'il
       * annonce).
       *
       * ⚠️ LA DISTANCE SE PREND AU SEGMENT LE PLUS PROCHE, jamais au point de
       * même paramètre. Comparer `courbe(t)` à `polyligne(t)` comparerait deux
       * PARAMÉTRAGES : la polyligne d'une subdivision adaptative n'avance pas au
       * même rythme que la courbe, et l'écart mesuré serait celui des vitesses,
       * pas celui des formes (leçon n°85).
       */
      await page.evaluate(() => {
        // mulberry32, le générateur de `src/seed.ts` — même graine, même
        // tirage, donc un échec se rejoue à l'identique au lieu de disparaître
        // au run suivant.
        window.__rnd = (a) => () => {
          a |= 0
          a = (a + 0x6d2b79f5) | 0
          let t = Math.imul(a ^ (a >>> 15), 1 | a)
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296
        }
        window.__surCourbe = (p, t) => {
          const u = 1 - t
          return [
            u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6],
            u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7],
          ]
        }
        /** La flèche d'une polyligne contre sa courbe, sur `n + 1` échantillons.
         * Une polyligne d'UN SEUL point n'a aucun segment : elle rend `null`,
         * et c'est au cas de dire ce qu'il en fait — plutôt qu'un `Infinity`
         * silencieux qui ferait passer n'importe quelle borne « ≤ tol » pour un
         * échec, ou un 0 qui la ferait passer pour un succès. */
        window.__fleche = (p, plat, n) => {
          if (plat.length < 2) return null
          let pire = 0
          for (let s = 0; s <= n; s++) {
            const q = window.__surCourbe(p, s / n)
            let d = Infinity
            for (let i = 0; i < plat.length - 1; i++) {
              const ax = plat[i][0]
              const ay = plat[i][1]
              const dx = plat[i + 1][0] - ax
              const dy = plat[i + 1][1] - ay
              const l2 = dx * dx + dy * dy
              const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((q[0] - ax) * dx + (q[1] - ay) * dy) / l2))
              const e = Math.hypot(q[0] - (ax + dx * u), q[1] - (ay + dy * u))
              if (e < d) d = e
            }
            if (d > pire) pire = d
          }
          return pire
        }
      })

      const mesure = await page.evaluate(() => {
        const P = window.__primitives
        const rnd = window.__rnd(20260902)
        const tol = P.TOL_PRIMITIVE
        let pireFleche = 0
        let pirePoints = 0
        let totalPoints = 0
        let ecartMin = Infinity
        let arriveesExactes = 0
        let departsExacts = 0
        let pressPartout = true
        let pireCourbe = null
        for (let k = 0; k < 200; k++) {
          const p = []
          for (let i = 0; i < 8; i++) p.push((rnd() - 0.5) * 1200)
          const plat = P.bezierPoints(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], 0.5)
          totalPoints += plat.length
          if (plat.length > pirePoints) pirePoints = plat.length
          // Le PREMIER point est le départ, le DERNIER est l'arrivée, tous deux
          // aux octets près : un aplatisseur qui recalculerait ses extrémités
          // ferait dériver le raccord de deux segments d'un chemin.
          if (Object.is(plat[0][0], p[0]) && Object.is(plat[0][1], p[1])) departsExacts++
          const fin = plat[plat.length - 1]
          if (Object.is(fin[0], p[6]) && Object.is(fin[1], p[7])) arriveesExactes++
          for (let i = 0; i < plat.length; i++) {
            if (plat[i].length !== 3 || plat[i][2] !== 0.5) pressPartout = false
            if (i > 0) {
              const e = Math.hypot(plat[i][0] - plat[i - 1][0], plat[i][1] - plat[i - 1][1])
              if (e < ecartMin) ecartMin = e
            }
          }
          const f = window.__fleche(p, plat, 2000)
          if (f !== null && f > pireFleche) { pireFleche = f; pireCourbe = k }
        }
        return {
          pireFleche, pirePoints, moyPoints: totalPoints / 200, tol, ecartMin,
          departsExacts, arriveesExactes, pressPartout, pireCourbe,
        }
      })

      j.cas('P3 · la flèche maximale reste sous la tolérance, sur 200 courbes tirées au hasard',
        `< ${mesure.tol} px de dessin`,
        `flèche max ${mesure.pireFleche.toExponential(3)} (courbe ${mesure.pireCourbe}) · tolérance ${mesure.tol}`,
        mesure.pireFleche < mesure.tol)

      j.cas('P3 · l’aplatissement reste BORNÉ (il ne subdivise pas indéfiniment)',
        'pire cas ≤ 2 048 points · moyenne ≤ 400',
        `pire ${mesure.pirePoints} · moyenne ${mesure.moyPoints.toFixed(1)}`,
        mesure.pirePoints <= 2048 && mesure.moyPoints <= 400)

      j.cas('P3 · départ et arrivée rendus AU BIT, et `press` porté par chaque point',
        '200/200 départs et 200/200 arrivées `Object.is` · tout point est [x, y, 0.5]',
        `départs ${mesure.departsExacts}/200 · arrivées ${mesure.arriveesExactes}/200 · press ${mesure.pressPartout}`,
        mesure.departsExacts === 200 && mesure.arriveesExactes === 200 && mesure.pressPartout === true)

      j.cas('P3 · AUCUN point confondu consécutif — et l’écart minimal réel est TRÈS au-dessus du bruit flottant',
        'écart minimal > 1e-6 px de dessin sur les ~35 000 points des 200 courbes',
        `écart minimal ${mesure.ecartMin.toExponential(3)}`,
        mesure.ecartMin > 1e-6)

      /* ── Les formes que le critère de platitude doit tenir, et les
       *    dégénérescences qu'il doit rendre telles quelles. ── */
      const formes = await page.evaluate(() => {
        const P = window.__primitives
        const tol = P.TOL_PRIMITIVE
        const juge = (p, tolArg) => {
          const plat = tolArg === undefined
            ? P.bezierPoints(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], 0.5)
            : P.bezierPoints(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], 0.5, tolArg)
          return { n: plat.length, fleche: window.__fleche(p, plat, 4000), plat }
        }
        // La BOUCLE : départ ET arrivée au même point, contrôles au loin. La
        // corde est de longueur NULLE — le cas qu'un critère de platitude écrit
        // en distance à la DROITE (A, D) déclare plat d'emblée, parce que ses
        // deux produits croisés valent zéro pour la mauvaise raison.
        const boucle = juge([0, 0, 400, -500, -400, -500, 0, 0])
        // Le COLINÉAIRE DÉBORDANT : les quatre points sont alignés, donc toutes
        // les distances à la DROITE sont nulles — mais la courbe part à 288 px
        // au-delà de son arrivée avant de revenir. Colinéaire ne veut pas dire
        // court.
        const colineaire = juge([0, 0, 1000, 0, -1000, 0, 1, 0])
        // Les contrôles SUR la corde, entre le départ et l'arrivée : là, c'est
        // vraiment une ligne, et un segment doit suffire.
        const ligne = juge([0, 0, 100, 0, 200, 0, 300, 0])
        // QUATRE POINTS CONFONDUS : il n'y a pas de courbe, et il ne doit pas
        // en sortir un segment de direction indéfinie (le `0/0` de normale qui
        // fait piétiner le tessellateur).
        const nul = P.bezierPoints(7, 7, 7, 7, 7, 7, 7, 7, 0.5)
        // Une tolérance GROSSIÈRE doit coûter moins cher, et le rapport des
        // deux comptes est PRÉDIT, pas constaté : le pas d'une subdivision
        // adaptative va comme la racine de la tolérance, donc passer de 0,02 à
        // 50 doit diviser le nombre de points par ~√(50 / 0,02) = 50.
        const grossiere = juge([0, 0, 200, -300, 400, 300, 600, 0], 50)
        const fine = juge([0, 0, 200, -300, 400, 300, 600, 0])
        // La QUADRATIQUE est une cubique élevée en degré : `c1 = (p0 + 2q)/3`,
        // `c2 = (p1 + 2q)/3`. Les deux chemins doivent rendre les MÊMES octets.
        const q = P.bezierQuadPoints(0, 0, 300, -400, 600, 0, 0.5)
        const c = P.bezierPoints(0, 0, 200, -800 / 3, 400, -800 / 3, 600, 0, 0.5)
        const memes = q.length === c.length && q.every((pt, i) =>
          Object.is(pt[0], c[i][0]) && Object.is(pt[1], c[i][1]) && Object.is(pt[2], c[i][2]))
        // Le −0 du départ survit à la copie (leçon n°76).
        const zeroNegatif = P.bezierPoints(-0, -0, 10, 10, 20, 10, 30, 0, 0.5)[0]
        return {
          tol,
          boucleN: boucle.n, boucleF: boucle.fleche,
          colN: colineaire.n, colF: colineaire.fleche,
          ligneN: ligne.n, ligneF: ligne.fleche,
          nulN: nul.length, nulPt: nul[0],
          grossN: grossiere.n, grossF: grossiere.fleche, fineN: fine.n,
          memes, qN: q.length,
          zeroNegatif: Object.is(zeroNegatif[0], -0) && Object.is(zeroNegatif[1], -0),
        }
      })

      j.cas('P3 · une BOUCLE (départ = arrivée, corde de longueur NULLE) reste sous la tolérance',
        `flèche < ${formes.tol} — la corde nulle ne vaut pas platitude`,
        `${formes.boucleN} points · flèche ${formes.boucleF.toExponential(3)}`,
        formes.boucleF < formes.tol && formes.boucleN > 2)

      j.cas('P3 · quatre points COLINÉAIRES mais débordants : la courbe sort du segment, l’aplatissement la suit',
        `flèche < ${formes.tol} — colinéaire ne veut pas dire court`,
        `${formes.colN} points · flèche ${formes.colF.toExponential(3)}`,
        formes.colF < formes.tol && formes.colN > 2)

      j.cas('P3 · les contrôles SUR la corde, eux, donnent UNE ligne — deux points, pas trois',
        '2 points · flèche sous le bruit flottant',
        `${formes.ligneN} points · flèche ${formes.ligneF.toExponential(3)}`,
        formes.ligneN === 2 && formes.ligneF < 1e-9)

      j.cas('P3 · quatre points CONFONDUS rendent UN point, jamais un segment de direction indéfinie',
        '1 point, égal au départ',
        `${formes.nulN} point(s) · ${JSON.stringify(formes.nulPt)}`,
        formes.nulN === 1 && formes.nulPt[0] === 7 && formes.nulPt[1] === 7)

      // ⚠️ LES DEUX BORNES SONT RAISONNÉES, PAS RELEVÉES. `≤ 8 points` : une
      // courbe dont l'amplitude vaut 300 px est tenue à 50 px près en trois
      // subdivisions au plus, soit 2³ segments. `fine ≥ 20 × grossière` : la
      // théorie prédit un facteur ~50 (le pas va comme √tol), et on demande
      // moins que ce que la théorie promet pour que le cas juge le
      // COMPORTEMENT et non le chiffre du jour. Et la tolérance grossière doit
      // être TENUE, pas seulement bon marché — sinon « moins de points » ne
      // voudrait dire que « moins bien ».
      j.cas('P3 · une tolérance GROSSIÈRE coûte moins cher, et elle est TENUE elle aussi',
        'tol = 50 → ≤ 8 points, flèche ≤ 50 · tol = 0,02 → au moins 20 fois plus de points',
        `grossière ${formes.grossN} points, flèche ${formes.grossF.toExponential(3)} · fine ${formes.fineN} points (× ${(formes.fineN / formes.grossN).toFixed(1)})`,
        formes.grossN <= 8 && formes.grossF <= 50 && formes.fineN >= 20 * formes.grossN)

      j.cas('P3 · une quadratique est une CUBIQUE élevée en degré — un seul aplatisseur, octets identiques',
        'les deux chemins rendent les mêmes points, `Object.is` compris',
        `${formes.qN} points · identiques ${formes.memes}`,
        formes.memes === true)

      j.cas('P3 · le −0 du point de départ SURVIT (il est copié, pas recalculé)',
        '`Object.is(x, -0)` et `Object.is(y, -0)` sur le premier point',
        String(formes.zeroNegatif), formes.zeroNegatif === true)

      /**
       * ─────────── LE SABOTAGE DU CAS 3 ───────────
       *
       * Deux sabotages, et ils ne visent pas la même chose.
       *
       *  • L'INSTRUMENT : on DÉCIME la polyligne (un point gardé sur quatre) et
       *    on remesure. Si la flèche ne monte pas, la sonde ne mesure pas la
       *    distance qu'elle annonce, et les cas d'au-dessus ne prouvent rien.
       *  • LE SUJET : on rejoue la BOUCLE avec le critère de platitude ÉCARTÉ —
       *    celui qui mesure la distance des contrôles à la DROITE (A, D) par
       *    produit croisé. Il est écrit ICI, dans le banc, pour que le cas
       *    « la boucle reste sous la tolérance » ne soit pas tautologique : sans
       *    lui, rien ne dirait que ce cas distingue deux critères possibles
       *    plutôt que de constater un fait vrai des deux.
       */
      const sab = await page.evaluate(() => {
        const P = window.__primitives
        const p = [0, 0, 400, -500, -400, -500, 0, 0]
        const bon = P.bezierPoints(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], 0.5)
        const decimee = bon.filter((_, i) => i % 4 === 0)
        if (decimee[decimee.length - 1] !== bon[bon.length - 1]) decimee.push(bon[bon.length - 1])
        // Le critère ÉCARTÉ, recopié : distance des contrôles à la DROITE (A, D),
        // par produit croisé, comparée sans division à `tol² · |corde|²`.
        const parLaDroite = (x0, y0, c1x, c1y, c2x, c2y, x1, y1, tol) => {
          const out = [[x0, y0, 0.5]]
          const t2 = tol * tol
          const sub = (ax, ay, bx, by, cx, cy, dx, dy, prof) => {
            const ux = dx - ax
            const uy = dy - ay
            const d1 = Math.abs((bx - dx) * uy - (by - dy) * ux)
            const d2 = Math.abs((cx - dx) * uy - (cy - dy) * ux)
            const s = d1 + d2
            if (s * s <= t2 * (ux * ux + uy * uy) || prof >= 24) { out.push([dx, dy, 0.5]); return }
            const abx = (ax + bx) / 2, aby = (ay + by) / 2
            const bcx = (bx + cx) / 2, bcy = (by + cy) / 2
            const cdx = (cx + dx) / 2, cdy = (cy + dy) / 2
            const mx = (abx + bcx) / 2, my = (aby + bcy) / 2
            const nx = (bcx + cdx) / 2, ny = (bcy + cdy) / 2
            const ox = (mx + nx) / 2, oy = (my + ny) / 2
            sub(ax, ay, abx, aby, mx, my, ox, oy, prof + 1)
            sub(ox, oy, nx, ny, cdx, cdy, dx, dy, prof + 1)
          }
          sub(x0, y0, c1x, c1y, c2x, c2y, x1, y1, 0)
          return out
        }
        const droite = parLaDroite(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], P.TOL_PRIMITIVE)
        return {
          tol: P.TOL_PRIMITIVE,
          bonN: bon.length, bonF: window.__fleche(p, bon, 4000),
          decN: decimee.length, decF: window.__fleche(p, decimee, 4000),
          droiteN: droite.length, droiteF: window.__fleche(p, droite, 4000),
        }
      })

      j.cas('prémisse (bézier) · le sabotage a MORDU : la polyligne décimée a bien perdu les trois quarts de ses points',
        'points décimés ≈ un quart des points sains, extrémités gardées',
        `sain ${sab.bonN} → décimé ${sab.decN}`,
        sab.decN < sab.bonN / 3 && sab.decN >= 2)

      j.cas('contre-preuve · la polyligne DÉCIMÉE resterait sous la tolérance',
        `≤ ${sab.tol}`, `flèche décimée ${sab.decF.toExponential(3)} (saine ${sab.bonF.toExponential(3)})`,
        sab.decF <= sab.tol, { contrePreuve: true })

      j.cas('contre-preuve · le critère ÉCARTÉ (distance à la DROITE) tiendrait la boucle, lui aussi',
        `≤ ${sab.tol}`,
        `par la droite : ${sab.droiteN} points · flèche ${sab.droiteF.toExponential(3)} — soit ${Math.round(sab.droiteF / sab.tol)}× la tolérance`,
        sab.droiteF <= sab.tol, { contrePreuve: true })

      j.cas('contre-preuve · « la flèche serait sous le millième de la tolérance » doit TOMBER',
        `≤ ${mesure.tol / 1000}`, `flèche max ${mesure.pireFleche.toExponential(3)}`,
        mesure.pireFleche <= mesure.tol / 1000, { contrePreuve: true })


      /* ── LES TROIS GARDES, ajoutées après le passage de la garde adverse ── */
      const gardes = await page.evaluate(() => {
        const P = window.__primitives
        const S = [0, 0, 200, -400, 400, 400, 500, 0] // une cubique en S
        const compte = (tol) => (tol === undefined
          ? P.bezierPoints(S[0], S[1], S[2], S[3], S[4], S[5], S[6], S[7], 0.5)
          : P.bezierPoints(S[0], S[1], S[2], S[3], S[4], S[5], S[6], S[7], 0.5, tol)).length
        const defaut = compte()
        // ⚠️ LA CONTRE-PREUVE SE JOUE AVEC UN PLAFOND DE SÉCURITÉ. Le même
        // aplatisseur SANS la garde de tolérance, à `tol = 0`, rend 16 513 048
        // points en 1 924 ms et 1 512 Mo de tas — mesuré hors banc, sur un
        // prototype Node, et jamais ici : le jouer pour de vrai ferait tomber
        // l'onglet, et un banc qui tue sa page ne rapporte rien. On compte donc
        // les points qu'il AURAIT poussés, en s'arrêtant à 50 000 — largement
        // au-delà de tout ce que la garde autorise, largement en deçà du mur.
        //
        // Ces trois chiffres restent DANS CE COMMENTAIRE et ne remontent pas au
        // libellé du cas : une ligne de banc ne doit afficher que ce que CE run
        // a mesuré, sans quoi un chiffre venu d'ailleurs se lit comme une
        // mesure du jour et personne ne sait plus ce que le banc a vu.
        const PLAFOND_SONDE = 50000
        const sansGarde = (tol) => {
          let n = 1
          const t2 = tol * tol // ← LA GARDE RETIRÉE, et rien d'autre
          const sub = (ax, ay, bx, by, cx, cy, dx, dy, prof) => {
            if (n >= PLAFOND_SONDE) return
            const vx = dx - ax, vy = dy - ay, l2 = vx * vx + vy * vy
            const loin = (px, py) => {
              const wx = px - ax, wy = py - ay, t = wx * vx + wy * vy
              if (t <= 0) return wx * wx + wy * wy > t2
              if (t >= l2) { const ex = px - (ax + vx), ey = py - (ay + vy); return ex * ex + ey * ey > t2 }
              return (wx * wx + wy * wy) * l2 - t * t > t2 * l2
            }
            if ((!loin(bx, by) && !loin(cx, cy)) || prof >= 24) { n++; return }
            const abx = (ax + bx) / 2, aby = (ay + by) / 2
            const bcx = (bx + cx) / 2, bcy = (by + cy) / 2
            const cdx = (cx + dx) / 2, cdy = (cy + dy) / 2
            const mx = (abx + bcx) / 2, my = (aby + bcy) / 2
            const nx = (bcx + cdx) / 2, ny = (bcy + cdy) / 2
            const ox = (mx + nx) / 2, oy = (my + ny) / 2
            sub(ax, ay, abx, aby, mx, my, ox, oy, prof + 1)
            sub(ox, oy, nx, ny, cdx, cdy, dx, dy, prof + 1)
          }
          sub(S[0], S[1], S[2], S[3], S[4], S[5], S[6], S[7], 0)
          return n
        }
        // Le PLAFOND de points, sur une tolérance fine mais parfaitement légitime.
        const fin = P.bezierPoints(S[0], S[1], S[2], S[3], S[4], S[5], S[6], S[7], 0.5, 1e-6)
        const finFin = fin[fin.length - 1]
        // Le cas DÉGÉNÉRÉ, et l'exception que la doc nomme désormais : une
        // arrivée à −0 devant un départ à +0 disparaît avec le point confondu.
        const degenere = P.bezierPoints(0, 0, 0, 0, 0, 0, -0, -0, 0.5)
        return {
          defaut,
          tolZero: compte(0), tolNegatif: compte(-1), tolSousDebord: compte(1e-200),
          tolNaN: compte(NaN),
          sansGardeZero: sansGarde(0), sansGardeSousDebord: sansGarde(1e-200),
          plafondSonde: PLAFOND_SONDE,
          plafond: P.POINTS_MAX_BEZIER,
          finN: fin.length,
          finArrivee: Object.is(finFin[0], S[6]) && Object.is(finFin[1], S[7]),
          degN: degenere.length,
          degEstLeDepart: Object.is(degenere[0][0], 0) && Object.is(degenere[0][1], 0),
          degPasMoinsZero: !Object.is(degenere[0][0], -0),
        }
      })

      j.cas('P3 · une tolérance NULLE, NÉGATIVE, `NaN` ou dont le carré SOUS-DÉBORDE retombe sur la tolérance par défaut',
        `les quatre rendent le même compte que le défaut (${gardes.defaut} points)`,
        `défaut ${gardes.defaut} · tol 0 → ${gardes.tolZero} · tol −1 → ${gardes.tolNegatif} · tol 1e−200 → ${gardes.tolSousDebord} · tol NaN → ${gardes.tolNaN}`,
        gardes.tolZero === gardes.defaut && gardes.tolNegatif === gardes.defaut &&
        gardes.tolSousDebord === gardes.defaut && gardes.tolNaN === gardes.defaut)

      j.cas('P3 · le PLAFOND de points mord sur une tolérance fine, et l’arrivée reste exacte malgré la troncature',
        `tol = 1e−6 → exactement ${gardes.plafond} + 1 points · dernier point = arrivée, au bit`,
        `${gardes.finN} points · arrivée exacte ${gardes.finArrivee}`,
        gardes.finN === gardes.plafond + 1 && gardes.finArrivee === true)

      j.cas('P3 · le cas DÉGÉNÉRÉ rend UN point, égal au DÉPART — et l’arrivée à −0 disparaît, comme la doc le dit',
        '1 point · `Object.is(x, 0)` et pas `-0` : l’arrivée `-0` a bien été mangée par le refus du point confondu',
        `${gardes.degN} point(s) · est le départ ${gardes.degEstLeDepart} · n’est pas −0 ${gardes.degPasMoinsZero}`,
        gardes.degN === 1 && gardes.degEstLeDepart === true && gardes.degPasMoinsZero === true)

      j.cas('contre-preuve · SANS la garde de tolérance, `tol = 0` rendrait un compte raisonnable',
        `≤ 10 × le défaut (${gardes.defaut * 10})`,
        `sonde arrêtée à son plafond de ${gardes.plafondSonde} points, là où la garde en rend ${gardes.tolZero}`,
        gardes.sansGardeZero <= gardes.defaut * 10, { contrePreuve: true })

      j.cas('contre-preuve · SANS la garde, un `tol` POSITIF de 1e−200 se comporterait comme un seuil',
        `≤ 10 × le défaut (${gardes.defaut * 10})`,
        `sonde arrêtée à son plafond de ${gardes.plafondSonde} points, là où la garde en rend ${gardes.tolSousDebord}`,
        gardes.sansGardeSousDebord <= gardes.defaut * 10, { contrePreuve: true })

      j.cas('page saine (bézier)', '0 erreur JS', String(erreurs.length), erreurs.length === 0)
    } finally { await fermer() }
  }
})
