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
 * `quickShapeArme()` (main.ts:15875) demande DEUX choses à la fois : la pointe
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
 * d'`endStroke`, main.ts:17178).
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

  /* ── CAS 1bis : LES GÉNÉRATEURS, exercés par un vrai geste ── */
  j.cas('tracé témoin · `linePoints` et `ellipsePoints` rendent les mêmes octets après extraction',
    base === null ? '(pas de témoin)' : `${base.temoin.h} (${base.temoin.traits} traits)`,
    `${mesure.temoin.h} (${mesure.temoin.traits} traits)`,
    base !== null && mesure.temoin.h === base.temoin.h)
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
})
