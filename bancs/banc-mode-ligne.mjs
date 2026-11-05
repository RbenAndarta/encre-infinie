/**
 * BANC — ⇧ TENU AU POSÉ TRACE UNE LIGNE (A8a) · ET LE MODE PERSISTANT (A8b).
 *
 * Le § 6 est la seconde tranche : le MODE (touche `a`, bouton `#btn-ligne`),
 * son INDICATEUR et ses TROIS SORTIES. Ce qu'il défend en plus du reste : un
 * mode est un état, donc il se VOIT (le bouton allumé, mesuré sur le fond
 * CALCULÉ et pas seulement sur un attribut) et il se QUITTE (la même touche, le
 * même bouton, Échap) — règle UX de Reda. Et il ne survit pas à un
 * rechargement, ce qui est une décision et non un oubli.
 *
 * ═══════════════════ CE QUE CE BANC DÉFEND EN PREMIER ═══════════════════
 *
 * La règle n°1 du projet, pas la fonctionnalité. Cette tranche est la seule du
 * tas 2 qui touche le `pointermove` du TRACÉ : le cas qui compte le plus est
 * donc le NEUTRE — un tracé sinueux SANS ⇧ range EXACTEMENT les mêmes octets
 * qu'avant la tranche. Il se mesure contre un TÉMOIN relevé sur l'arbre nu,
 * jamais contre une attente écrite à la main (doctrine de `banc-etage.mjs` et
 * de `banc-gomme-echelle.mjs`).
 *
 * ═══════════════════ L'ORACLE ═══════════════════
 *
 * Les POINTS DU TRAIT, lus sur le DOCUMENT (`strokes[].points`) — jamais un
 * pixel, jamais une structure de rendu (leçon n°48). Trois lectures :
 *
 *   • les octets EUX-MÊMES pour le neutre (bit-identité contre le témoin) ;
 *   • `changementsDirection` — le cap de chaque segment, quantifié par pas de
 *     5°, motif repris de `banc-quickshape.mjs`. Une droite en a UN seul, donc
 *     ZÉRO changement ; une sinusoïde en a des dizaines ;
 *   • `pression` — l'étendue du 3ᵉ canal. Une ligne porte la pression du POSÉ,
 *     constante : étendue nulle, une seule valeur distincte.
 *
 * ⚠️ LES POINTS STOCKÉS SONT DES DELTAS EN PX ÉCRAN, à l'échelle de naissance
 * près. `endStroke` écrit `pts[i] = livePoints[i] − livePoints[0]` (dé-rotés si
 * le canevas est tourné), et `originX/originY` portent la position monde du
 * premier point. Ce banc pose donc en prémisse `camera.angle === 0` : sans ça,
 * comparer un delta stocké à un delta d'écran mélangerait deux référentiels
 * (leçon n°50).
 *
 * ═══════════════════ LA POLARITÉ (leçon n°117) ═══════════════════
 *
 * « QuickShape ne cristallise pas une ligne armée » est vrai aussi d'un
 * QuickShape cassé. Le même maintien, sur le même geste, SANS ⇧, doit donc
 * cristalliser — sinon l'absence ne dirait rien.
 *
 * COMMENT ON LE JOUE, dans l'ordre :
 *   1. sur le build NU (le commit parent, `src` PROPRE) :
 *        ENCRE_URL=http://localhost:5174 npm run banc:capture-ligne
 *      → écrit bancs/ligne-de-base-ligne.json
 *   2. après la tranche :
 *        ENCRE_URL=http://localhost:5174 npm run banc:mode-ligne
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { frame, geste, jouer, ouvrir, relacher } from './harnais.mjs'
import { bougerPointe, choisirOutil, maintenirPointe, obstacle, recharger } from './pilote.mjs'

// `fileURLToPath` et JAMAIS `.pathname` : le dépôt vit dans un chemin à
// ESPACES, et `%20` a déjà rendu un banc aveugle sur cinq cas (leçon n°128).
const FICHIER_BASE = fileURLToPath(new URL('./ligne-de-base-ligne.json', import.meta.url))
/** Le commit du relevé : le PARENT de cette tranche. À renseigner au relevé. */
const BASE_ATTENDUE = 'a4d4efb'
/** Écart toléré au neutre (unités des points rangés : px écran et pression),
 * cf. le cas « neutre » : le lissage v2 dépend de l'heure des événements. */
const TOL_NEUTRE = 0.25
/** Plus grand écart entre deux listes de points rangés ; `Infinity` si leurs
 * longueurs diffèrent (un point de plus ou de moins n'est pas un écart). */
const ecartMax = (a, b) => {
  const fa = a.flat(Infinity)
  const fb = b.flat(Infinity)
  if (fa.length !== fb.length) return Infinity
  let m = 0
  for (let i = 0; i < fa.length; i++) m = Math.max(m, Math.abs(fa[i] - fb[i]))
  return Math.round(m * 1e4) / 1e4
}

/**
 * ⚠️ `?seed=1` ET SURTOUT PAS `?seed=0` — `?seed=N` ne coupe la persistance que
 * pour N ≥ 1 (`main.ts` : le `persist.enabled = false` vit dans la branche
 * `count > 0`). Avec `?seed=0` l'app ouvre la galerie, charge la base IndexedDB
 * de Reda et en PREND LE VERROU D'ÉCRITURE : le banc dessinerait dans son
 * document. Le semis d'un trait vit à ~9 000 px monde de la zone du banc : il
 * ne croise aucun geste d'ici, et les traits du banc sont relevés par
 * DIFFÉRENCE avant/après.
 */
const SEMIS = '?seed=1'

const LARGEUR = 1280
const HAUTEUR = 800

/* ───────────────────────── les deux gestes du banc ───────────────────────── */

/**
 * LA SINUSOÏDE — le geste sinueux, celui qui doit rester lui-même au neutre et
 * devenir une droite sous ⇧. Reprise de `banc-quickshape.mjs` (mêmes chiffres :
 * 160 échantillons ≈ ce qu'une Wacom à 200 Hz produit en 0,8 s), avec sa
 * pression qui VARIE explicitement.
 *
 * ⚠️ Sans ce troisième membre, tout point synthétique porterait `pressure = 0`,
 * que `e.pressure || 0.5` rattrape en silence — le banc mesurerait alors une
 * constante des deux côtés et ne saurait plus rien dire de la pression.
 */
const SIN_X0 = 300
const SIN_X1 = 980
const SIN_Y = 400
const SIN_AMP = 60
const SIN_PERIODES = 2
const SIN_N = 160
function sinusoide() {
  const out = []
  for (let i = 0; i <= SIN_N; i++) {
    const u = i / SIN_N
    out.push([
      SIN_X0 + (SIN_X1 - SIN_X0) * u,
      SIN_Y + SIN_AMP * Math.sin(2 * Math.PI * SIN_PERIODES * u),
      // Trois cycles de pression contre deux d'ondulation : les deux canaux ne
      // sont pas en phase, donc aucun ne peut être déduit de l'autre.
      0.2 + 0.35 * (1 + Math.sin(2 * Math.PI * 3 * u)),
    ])
  }
  return out
}

/** Le cercle grossier du cas QuickShape — assez de points pour que la
 * simplification rende plus de 5 sommets, sans quoi le classifieur en ferait un
 * QUADRILATÈRE avant même de tester l'ellipse (`banc-quickshape.mjs`). */
const CERCLE_CX = 700
const CERCLE_CY = 430
const CERCLE_R = 130
const CERCLE_N = 56
function cercle() {
  const out = []
  for (let i = 0; i <= CERCLE_N; i++) {
    const a = (i / CERCLE_N) * Math.PI * 2
    out.push([CERCLE_CX + Math.cos(a) * CERCLE_R, CERCLE_CY + Math.sin(a) * CERCLE_R, 0.5])
  }
  return out
}

/* ───────────────────────── les seuils, sourcés ───────────────────────── */

/** `linePoints(…, n = 16)` rend `n + 1` points (`src/primitives.ts`). C'est le
 * défaut que la ligne cristallisée de QuickShape emploie depuis l'étape 4 : la
 * ligne armée doit rendre EXACTEMENT le même compte, ou les deux mécaniques
 * auraient divergé. */
const LIGNE_PTS = 17

/** Ce que le trait ONDULÉ doit garder de changements de cap. Très en dessous de
 * ce que la sinusoïde produit vraiment (~100), comme dans `banc-quickshape` :
 * le seuil dit « c'est une vague », il ne décrit pas la vague. */
const ONDULE_MIN = 50

/**
 * Ce qu'une DROITE peut porter de changements de cap. Zéro par construction :
 * tous ses segments ont le même vecteur directeur. La tolérance à 1 couvre le
 * seul aléa de l'instrument — le cap d'une droite peut tomber PILE sur une
 * frontière de casier de 5°, et l'arrondi f32 des points le fait alors osciller
 * entre deux casiers voisins. Elle ne couvre AUCUNE courbure : la sinusoïde en
 * rend plus de cinquante.
 */
const DROITE_CAP_MAX = 1

/** Écart toléré entre l'ancre demandée et l'ancre rangée, en px ÉCRAN. 1 px :
 * le pixel d'affichage, la plus petite grandeur que la main puisse viser. */
const ANCRE_TOL_PX = 1

/**
 * LE DÉCLENCHEUR DE QUICKSHAPE, gravé ici pour que ce banc échoue si quelqu'un
 * le change sans le dire (leçon n°116). 1 000 ms depuis la décision de Reda du
 * 2026-08-19. Le maintien joué garde le rapport 1,36 de `banc-quickshape`.
 */
const QS_MAINTIEN_MS = 1000
const MAINTIEN_MS = Math.round(QS_MAINTIEN_MS * 1.36)

/* ───────────────────── les deux grandeurs, calculées ici ───────────────────── */

/** Casier de cap, par pas de 5° — le pas de `banc-quickshape.mjs`. */
const CASIER_DEG = 5

/**
 * Nombre de fois où le cap change de casier le long du trait.
 *
 * Les segments de longueur nulle sont SAUTÉS et non comptés comme un cap :
 * `atan2(0, 0)` rend 0, ce qui inventerait un virage vers l'est à chaque point
 * doublé.
 */
function changementsDirection(pts) {
  let precedent = null
  let n = 0
  for (let i = 1; i < pts.length / 3; i++) {
    const dx = pts[i * 3] - pts[(i - 1) * 3]
    const dy = pts[i * 3 + 1] - pts[(i - 1) * 3 + 1]
    if (Math.hypot(dx, dy) < 1e-6) continue
    const casier = Math.round((Math.atan2(dy, dx) * 180) / Math.PI / CASIER_DEG)
    if (precedent !== null && casier !== precedent) n++
    precedent = casier
  }
  return n
}

/** Étendue et nombre de valeurs distinctes du 3ᵉ canal. */
function pression(pts) {
  let min = Infinity
  let max = -Infinity
  const vues = new Set()
  for (let i = 0; i < pts.length / 3; i++) {
    const p = pts[i * 3 + 2]
    if (p < min) min = p
    if (p > max) max = p
    vues.add(p)
  }
  return { etendue: +(max - min).toFixed(4), distinctes: vues.size }
}

/** L'empreinte d'un trait — ce que le témoin range et ce que les cas lisent. */
function empreinte(t) {
  if (t === null) return null
  return {
    n: t.pts.length / 3,
    changements: changementsDirection(t.pts),
    ...pression(t.pts),
    // Le PREMIER point est (0, 0) par construction (`endStroke` soustrait
    // `livePoints[0]`) ; c'est le DERNIER qui porte le vecteur du geste.
    dernier: [+t.pts[t.pts.length - 3].toFixed(3), +t.pts[t.pts.length - 2].toFixed(3)],
    // L'ancre, PROJETÉE en px écran depuis le monde : c'est la seule façon de
    // prouver que la ligne part du POSÉ et pas d'un point voisin.
    ancre: [+t.ancre[0].toFixed(3), +t.ancre[1].toFixed(3)],
  }
}

/* ───────────────────────── sondes de la page ───────────────────────── */

/**
 * LE DERNIER TRAIT du document, en clair. Vérité DOCUMENT (leçon n°48).
 *
 * `ancre` est l'origine du trait REPROJETÉE en px écran par la caméra
 * (`worldToScreenX/Y`, la projection du moteur lui-même) : les points, eux,
 * sont des deltas depuis cette origine.
 */
const dernierTrait = (page) =>
  page.evaluate(() => {
    const vivants = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
    if (vivants.length === 0) return null
    const s = vivants[vivants.length - 1]
    const c = window.__encre.camera
    return {
      n: vivants.length,
      pts: Array.from(s.points),
      ancre: [c.worldToScreenX(s.originX, s.originY), c.worldToScreenY(s.originX, s.originY)],
    }
  })

/** Le verrou de geste de QuickShape, TOLÉRANT À SON ABSENCE (motif de
 * `banc-quickshape.mjs`) : `'sonde absente'` est une MESURE, pas un saut. */
const verrou = (page) =>
  page.evaluate(() =>
    typeof window.__encre.quickShapeVerrou === 'function'
      ? window.__encre.quickShapeVerrou()
      : 'sonde absente',
  )

/** La caméra du banc — prémisse des unités (leçon n°50). */
const poseCamera = (page) =>
  page.evaluate(() => ({ angle: window.__encre.camera.angle, zoom: window.__encre.camera.zoom }))

/* ───────────────────────── les gestes joués ───────────────────────── */

/** Un tracé complet, modificateurs portés par CHAQUE événement (posé compris —
 * c'est tout l'objet de cette tranche : ⇧ est lu AU POSÉ). */
async function tracer(page, cdp, pts, modif) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts, { modif })
  await frame(page, 3)
  return dernierTrait(page)
}

/**
 * ⇧ AU POSÉ, PUIS RELÂCHÉ EN COURS DE GESTE.
 *
 * La première moitié porte le modificateur, la seconde ne le porte plus, et le
 * relâché non plus. C'est le geste qui distingue un LATCH (lu une fois au posé)
 * d'une lecture par événement comme celle du marquee ou du cutter.
 */
async function tracerPuisLacherShift(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  const coupe = Math.floor(pts.length / 2)
  await geste(cdp, pts.slice(0, coupe), { sansRelache: true, modif: { shift: true } })
  for (let i = coupe; i < pts.length; i++) {
    await bougerPointe(cdp, pts[i][0], pts[i][1], { pression: pts[i][2] })
  }
  const d = pts[pts.length - 1]
  await relacher(cdp, d[0], d[1])
  await frame(page, 3)
  return dernierTrait(page)
}

/**
 * ⇧ PRESSÉ *APRÈS* LE POSÉ — l'autre moitié de la preuve du latch (revue, fix
 * round 1). Le posé ne porte AUCUN modificateur ; tous les mouvements en
 * portent un. Un modificateur lu sur l'ÉVÉNEMENT (comme ⇧/⌥ du marquee ou ⌥ du
 * cutter) ferait basculer le trait en ligne au premier mouvement ; un LATCH
 * n'entend rien. C'est le seul chemin par lequel un lecteur d'événement se
 * glisserait plus tard dans ce gestionnaire sans qu'un banc bronche.
 */
async function tracerPuisPresserShift(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  // Un seul point : `geste` ne dispatche alors que le POSÉ, sans modificateur.
  await geste(cdp, pts.slice(0, 1), { sansRelache: true })
  for (let i = 1; i < pts.length; i++) {
    await bougerPointe(cdp, pts[i][0], pts[i][1], { pression: pts[i][2], modif: { shift: true } })
  }
  const d = pts[pts.length - 1]
  await relacher(cdp, d[0], d[1])
  await frame(page, 3)
  return dernierTrait(page)
}

/**
 * LE GESTE DE QUICKSHAPE : un cercle grossier, PUIS le maintien, PUIS le
 * relâché. Rend le verrou lu PENDANT le maintien (avant le relâché, qui
 * l'éteint) et le trait rangé.
 */
async function tracerPuisMaintenir(page, cdp, pts, modif) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts, { sansRelache: true, modif })
  await maintenirPointe(cdp, pts[pts.length - 1][0], pts[pts.length - 1][1], MAINTIEN_MS, { modif })
  await frame(page, 2)
  const v = await verrou(page)
  const d = pts[pts.length - 1]
  await relacher(cdp, d[0], d[1])
  await frame(page, 3)
  return { verrou: v, trait: await dernierTrait(page) }
}

/* ───────────────────── le MODE (A8b) : sondes et gestes ───────────────────── */

/**
 * L'ÉTAT DU MODE, LU DES DEUX CÔTÉS À LA FOIS — c'est tout l'objet du § 6.
 *
 * Le MODÈLE (`__encre.modeLigne()`, une lecture) et l'INDICATEUR (la classe,
 * l'attribut ARIA et le FOND CALCULÉ). Le fond est là parce qu'un attribut peut
 * mentir : `.actif` n'est un indicateur que si la règle de feuille
 * `#sidebar button.actif` le peint vraiment, et c'est le bug 9bis qui a appris
 * à ne pas croire une classe sur parole.
 */
const etatMode = (page) =>
  page.evaluate(() => {
    const b = document.getElementById('btn-ligne')
    return {
      // TOLÉRANT À L'ABSENCE, motif de `verrou` ci-dessous : « sonde absente »
      // est une MESURE, pas un saut. C'est ce qui permet au banc de se jouer
      // ENTIER sur l'arbre nu — un banc qui lève une exception au premier cas
      // ne montre pas que les suivants tombent, il montre qu'ils n'ont pas
      // tourné.
      modele: typeof window.__encre.modeLigne === 'function'
        ? window.__encre.modeLigne()
        : 'sonde absente',
      present: b !== null,
      actif: b !== null && b.classList.contains('actif'),
      aria: b === null ? null : b.getAttribute('aria-pressed'),
      fond: b === null ? null : getComputedStyle(b).backgroundColor,
    }
  })

/** Le modèle et l'indicateur disent-ils LA MÊME CHOSE ? C'est la propriété que
 * le point d'écriture unique existe pour tenir : un bouton qui ne connaîtrait
 * que ses propres clics divergerait dès la première touche. */
const accorde = (e) =>
  e.present === true
  && e.actif === e.modele
  && e.aria === (e.modele ? 'true' : 'false')

/** LA TOUCHE — celle que l'aide-mémoire et le titre du bouton annoncent. */
async function taperMode(page) {
  await page.keyboard.press('a')
  await frame(page, 2)
  return etatMode(page)
}

/**
 * LE BOUTON — le chemin de la souris, celui qui n'a pas de lettre à connaître.
 *
 * ⚠️ LA SOURIS EST ÉLOIGNÉE AVANT LA MESURE DU FOND, et c'était un CONSTAT
 * avant d'être une précaution : `#sidebar button:hover:not(:disabled)` (1,2,1)
 * l'emportait en spécificité sur `#sidebar button.actif` (1,1,1), donc tant que
 * le curseur restait sur le bouton, l'état allumé ne se voyait pas. **Corrigé
 * en T8** (arbitrage 2.2.2) : le survol d'un bouton allumé passe désormais à
 * l'accent d'APPUI, donc il reste allumé. On continue d'éloigner — le fond
 * « sans survol » est bien celui qu'on veut comparer d'un cas à l'autre — et le
 * fond sous le curseur est toujours rendu à part, pour que le cas ci-dessous
 * l'asserte au lieu de se contenter de le signaler.
 */
async function cliquerMode(page) {
  // Le bouton ABSENT est une MESURE : on rend l'état tel quel plutôt que
  // d'attendre trente secondes qu'un sélecteur inexistant apparaisse.
  const la = await page.evaluate(() => document.getElementById('btn-ligne') !== null)
  if (!la) return etatMode(page)
  await page.click('#btn-ligne')
  await page.waitForTimeout(80)
  await frame(page, 2)
  const sousCurseur = await etatMode(page)
  await page.mouse.move(640, 740)
  await page.waitForTimeout(60)
  await frame(page, 1)
  return { ...(await etatMode(page)), fondSousCurseur: sousCurseur.fond }
}

/** ÉCHAP — la troisième porte, et la seule qui ne demande pas de se souvenir
 * d'où l'on est entré. */
async function echapper(page) {
  await page.keyboard.press('Escape')
  await frame(page, 2)
  return etatMode(page)
}

/**
 * ÉCHAP *PENDANT* UN TRAIT — l'ordre que la chaîne d'Échap revendique : le plus
 * INTÉRIEUR d'abord. Le trait tombe, le mode reste. Rend le compte de traits
 * avant/après (vérité DOCUMENT, leçon n°48) et l'état du mode lu pendant que la
 * pointe est encore posée.
 */
async function tracerPuisEchap(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  const avant = await dernierTrait(page)
  await geste(cdp, pts, { sansRelache: true })
  await page.keyboard.press('Escape')
  await frame(page, 2)
  const mode = await etatMode(page)
  const d = pts[pts.length - 1]
  await relacher(cdp, d[0], d[1])
  await frame(page, 3)
  const apres = await dernierTrait(page)
  return {
    mode,
    traitsAvant: avant === null ? 0 : avant.n,
    traitsApres: apres === null ? 0 : apres.n,
  }
}

/**
 * LE MODE BASCULÉ *PENDANT* LE GESTE — la preuve du latch, côté mode.
 *
 * Le posé décide, une fois. Le geste continue ensuite avec le mode inversé : le
 * trait rangé doit être celui qu'annonçait le POSÉ, jamais celui de l'état
 * courant. Écrit comme `tracerPuisPresserShift` — posé seul, puis les
 * mouvements un à un — pour que la touche tombe au MILIEU du geste.
 */
async function tracerPuisBasculerMode(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts.slice(0, 1), { sansRelache: true })
  const coupe = Math.floor(pts.length / 2)
  for (let i = 1; i < pts.length; i++) {
    if (i === coupe) await page.keyboard.press('a')
    await bougerPointe(cdp, pts[i][0], pts[i][1], { pression: pts[i][2] })
  }
  const d = pts[pts.length - 1]
  await relacher(cdp, d[0], d[1])
  await frame(page, 3)
  return { trait: await dernierTrait(page), mode: await etatMode(page) }
}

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
 * Le témoin D'ICI (`ligne-de-base-ligne.json`) est relevé sur `5a3d796`, dont le
 * pilote EST `c04ea01` : il est sain, et le champ le PROUVE désormais au lieu de
 * le supposer.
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
 * LE RELEVÉ DU NEUTRE — un onglet, un geste, rien d'autre. C'est la seule
 * mesure que le témoin porte : les autres cas décrivent un comportement qui
 * n'existe pas encore sur l'arbre nu, ils n'ont rien à comparer.
 */
async function releverNeutre() {
  const { page, cdp, fermer } = await ouvrir({ query: SEMIS, w: LARGEUR, h: HAUTEUR })
  try {
    await choisirOutil(page, 'stylo')
    const camera = await poseCamera(page)
    const trait = await tracer(page, cdp, sinusoide(), {})
    return { ...identite(), camera, neutre: trait }
  } finally {
    await fermer()
  }
}

/* ═══════════ MODE CAPTURE — `npm run banc:capture-ligne` ═══════════ */
if (process.argv.includes('--capture')) {
  const out = await releverNeutre()
  writeFileSync(FICHIER_BASE, JSON.stringify(out, null, 1))
  const e = empreinte(out.neutre)
  console.log(`\n══ ligne de base ÉCRITE — ${FICHIER_BASE}`)
  console.log(`  build ${out.build} · pilote ${out.pilote} · arbre ${out.propre ? 'PROPRE' : '⚠️ MODIFIÉ'}`)
  console.log(`  caméra : angle ${out.camera.angle} · zoom ${out.camera.zoom}`)
  console.log(`  sinusoïde neutre : ${e.n} points · ${e.changements} changements de cap · pression étendue ${e.etendue} (${e.distinctes} distinctes)`)
  console.log(`\n  → renseigne BASE_ATTENDUE = '${out.build}' dans bancs/banc-mode-ligne.mjs`)
  process.exit(out.propre ? 0 : 1)
}

/* ═══════════════════════ MODE ORDINAIRE ═══════════════════════ */
const base = existsSync(FICHIER_BASE) ? JSON.parse(readFileSync(FICHIER_BASE, 'utf8')) : null

await jouer('BANC — ⇧ tenu au posé trace une LIGNE (A8a)', async (j) => {
  j.cas('prémisse · ligne de base présente, relevée sur le bon commit et sur un `src` PROPRE',
    `fichier présent · build ${BASE_ATTENDUE} · src propre au relevé`,
    base === null
      ? `ABSENT — joue « npm run banc:capture-ligne » sur ${BASE_ATTENDUE} nu`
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

  const { page, cdp, fermer } = await ouvrir({ query: SEMIS, w: LARGEUR, h: HAUTEUR })
  try {
    await choisirOutil(page, 'stylo')

    /**
     * PRÉMISSE D'UNITÉS (leçon n°50) — le canevas n'est PAS tourné. Les points
     * rangés sont alors des deltas en px écran, ce que tous les cas d'ancre et
     * de vecteur ci-dessous supposent. Sous un canevas tourné, `endStroke`
     * dé-rote : la comparaison mélangerait deux référentiels.
     */
    const cam = await poseCamera(page)
    j.cas('prémisse · le canevas n’est pas tourné (les points rangés sont des deltas en px ÉCRAN)',
      'angle = 0', JSON.stringify(cam), cam.angle === 0)

    /* ── 1. LE NEUTRE — le cas qui garde la règle n°1 ──
     *
     * ⚠️ PLUS « AU BIT » DEPUIS A38 (acc00a5, géométrie v2) : le lissage des
     * traits neufs est un filtre à CONSTANTE DE TEMPS (`lisserPas`) qui lit
     * l'heure réelle des événements. Deux relevés du MÊME geste sur le MÊME
     * build divergent donc jusqu'à 0,07 px (mesuré le 05/11 : 295 valeurs sur
     * 483). La promesse devient « même nombre de points, chaque valeur à
     * ≤ TOL_NEUTRE près » — un mode qui toucherait au neutre (redresser, ancrer)
     * déplacerait les points de PLUSIEURS px, et tomberait toujours. */
    const neutre = await tracer(page, cdp, sinusoide(), {})
    const eNeutre = empreinte(neutre)
    const eBase = empreinte(base === null ? null : base.neutre)

    j.cas('neutre · le tracé sinueux SANS ⇧ range les mêmes points que le témoin (même nombre, écart ≤ TOL_NEUTRE)',
      eBase === null ? '(pas de témoin)' : `${eBase.n} points, écart ≤ ${TOL_NEUTRE}`,
      neutre === null ? 'aucun trait' : `${eNeutre.n} points · écart max ${base === null ? '—' : ecartMax(neutre.pts, base.neutre.pts)}`,
      base !== null && neutre !== null && ecartMax(neutre.pts, base.neutre.pts) <= TOL_NEUTRE)

    j.cas('neutre · le tracé sinueux garde sa MAIN — des dizaines de changements de cap et une pression qui vit',
      `≥ ${ONDULE_MIN} changements de cap ET pression d’étendue > 0`,
      neutre === null ? 'aucun trait' : JSON.stringify(eNeutre),
      neutre !== null && eNeutre.changements >= ONDULE_MIN && eNeutre.etendue > 0)

    /* ── 2. ⇧ AU POSÉ : le même geste devient une DROITE ── */
    const ligne = await tracer(page, cdp, sinusoide(), { shift: true })
    const eLigne = empreinte(ligne)

    j.cas('⇧ au posé · le MÊME geste sinueux range exactement les 17 points de `linePoints`',
      `${LIGNE_PTS} points`, ligne === null ? 'aucun trait' : `${eLigne.n} points`,
      ligne !== null && eLigne.n === LIGNE_PTS)

    j.cas('⇧ au posé · c’est une DROITE — un seul cap sur toute sa longueur',
      `≤ ${DROITE_CAP_MAX} changement de cap`,
      ligne === null ? 'aucun trait' : `${eLigne.changements} changements`,
      ligne !== null && eLigne.changements <= DROITE_CAP_MAX)

    j.cas('⇧ au posé · elle porte la pression du POSÉ, CONSTANTE (comme la ligne cristallisée de QuickShape)',
      'étendue 0 · 1 valeur distincte',
      ligne === null ? 'aucun trait' : `étendue ${eLigne.etendue} · ${eLigne.distinctes} distincte(s)`,
      ligne !== null && eLigne.etendue === 0 && eLigne.distinctes === 1)

    /* ── 3. LA LIGNE VA DE L'ANCRE À LA POINTE ── */
    const pts = sinusoide()
    const ancreVisee = [pts[0][0], pts[0][1]]
    const pointeVisee = [pts[pts.length - 1][0], pts[pts.length - 1][1]]
    const ecartAncre = ligne === null ? Infinity
      : Math.hypot(eLigne.ancre[0] - ancreVisee[0], eLigne.ancre[1] - ancreVisee[1])
    // Le dernier point rangé est un DELTA depuis l'ancre : on lui rajoute
    // l'ancre pour le comparer à la pointe, dans le même référentiel.
    const ecartPointe = ligne === null ? Infinity
      : Math.hypot(
        eLigne.ancre[0] + eLigne.dernier[0] - pointeVisee[0],
        eLigne.ancre[1] + eLigne.dernier[1] - pointeVisee[1],
      )

    j.cas('⇧ au posé · le PREMIER point de la ligne est le point du POSÉ',
      `à ≤ ${ANCRE_TOL_PX} px de [${ancreVisee}]`,
      ligne === null ? 'aucun trait' : `[${eLigne.ancre}] · écart ${ecartAncre.toFixed(3)} px`,
      ecartAncre <= ANCRE_TOL_PX)

    j.cas('⇧ au posé · le DERNIER point de la ligne est la dernière position de la pointe',
      `à ≤ ${ANCRE_TOL_PX} px de [${pointeVisee}]`,
      ligne === null ? 'aucun trait'
        : `[${(eLigne.ancre[0] + eLigne.dernier[0]).toFixed(3)},${(eLigne.ancre[1] + eLigne.dernier[1]).toFixed(3)}] · écart ${ecartPointe.toFixed(3)} px`,
      ecartPointe <= ANCRE_TOL_PX)

    /**
     * …ET ENTRE LES DEUX BOUTS, `linePoints` ET RIEN D'AUTRE.
     *
     * Les deux cas ci-dessus ne lient que les EXTRÉMITÉS — et le tracé
     * ordinaire les satisfait déjà (il part aussi du posé et finit à la
     * pointe), donc ils ne discriminent rien seuls. Celui-ci compare les 17
     * points rangés à l'interpolation uniforme que `src/primitives.ts` produit :
     * un seul producteur de géométrie, prouvé point par point.
     */
    const ecartLigne = ligne === null ? Infinity : (() => {
      const dx = eLigne.dernier[0]
      const dy = eLigne.dernier[1]
      let pire = 0
      for (let i = 0; i < LIGNE_PTS; i++) {
        const u = i / (LIGNE_PTS - 1)
        pire = Math.max(pire,
          Math.abs(ligne.pts[i * 3] - dx * u),
          Math.abs(ligne.pts[i * 3 + 1] - dy * u))
      }
      return pire
    })()
    j.cas('⇧ au posé · les 17 points sont EXACTEMENT l’interpolation uniforme de `linePoints`',
      `écart maximal ≤ ${ANCRE_TOL_PX} px sur les ${LIGNE_PTS} points`,
      ligne === null ? 'aucun trait' : `écart max ${ecartLigne.toFixed(4)} px`,
      ligne !== null && eLigne.n === LIGNE_PTS && ecartLigne <= ANCRE_TOL_PX)

    /* ── 4. ⇧ RELÂCHÉ EN COURS : LA LIGNE RESTE UNE LIGNE (le LATCH) ── */
    const lache = await tracerPuisLacherShift(page, cdp, sinusoide())
    const eLache = empreinte(lache)

    /**
     * DIVERGENCE ASSUMÉE AVEC LE CUTTER (`main.ts`, ⌥ de la lame droite), qui
     * REPREND le tracé libre au relâché du modificateur. Le cutter accumule un
     * chemin ; la brosse repart d'une ANCRE, et rendre la main au milieu
     * produirait un trait moitié droit moitié courbe accroché à un point que la
     * main a quitté depuis longtemps. Le banc le mesure, le commit le dit.
     */
    j.cas('latch · ⇧ relâché EN COURS de geste — la ligne RESTE une ligne jusqu’au relâché',
      `${LIGNE_PTS} points et ≤ ${DROITE_CAP_MAX} changement de cap`,
      lache === null ? 'aucun trait' : `${eLache.n} points · ${eLache.changements} changements`,
      lache !== null && eLache.n === LIGNE_PTS && eLache.changements <= DROITE_CAP_MAX)

    /**
     * L'AUTRE MOITIÉ DU LATCH — ⇧ pressé APRÈS le posé ne fait RIEN.
     *
     * Le cas ci-dessus prouve qu'un ⇧ relâché ne rend pas la main ; celui-ci
     * prouve qu'un ⇧ pressé ne la prend pas. Ensemble, ils disent « lu une
     * fois, au posé » — et ils tomberaient tous les deux le jour où quelqu'un
     * remplacerait le latch par une lecture sur l'événement.
     */
    const apres = await tracerPuisPresserShift(page, cdp, sinusoide())
    const eApres = empreinte(apres)
    const memeQueTemoin = base !== null && apres !== null
      && JSON.stringify(apres.pts) === JSON.stringify(base.neutre.pts)
    j.cas('latch · ⇧ pressé APRÈS le posé ne fait RIEN — le trait reste un tracé libre',
      `${eBase === null ? '?' : eBase.n} points et ≥ ${ONDULE_MIN} changements de cap`,
      apres === null ? 'aucun trait'
        : `${eApres.n} points · ${eApres.changements} changements · étendue ${eApres.etendue} · octets ${memeQueTemoin ? 'identiques au témoin' : 'divergents'}`,
      apres !== null && eBase !== null && eApres.n === eBase.n
        && eApres.changements >= ONDULE_MIN && eApres.etendue > 0)

    /* ── 5. QUICKSHAPE NE CRISTALLISE PAS UNE LIGNE DÉJÀ DROITE ── */
    const qsLigne = await tracerPuisMaintenir(page, cdp, cercle(), { shift: true })
    j.cas('QuickShape · un trait ARMÉ EN LIGNE ne se cristallise pas, même après un maintien d’une seconde',
      'verrou faux', JSON.stringify(qsLigne.verrou), qsLigne.verrou === false)
    j.cas('QuickShape · …et le trait rangé est bien la ligne, pas le cercle',
      `${LIGNE_PTS} points`,
      qsLigne.trait === null ? 'aucun trait' : `${empreinte(qsLigne.trait).n} points`,
      qsLigne.trait !== null && empreinte(qsLigne.trait).n === LIGNE_PTS)

    /**
     * POLARITÉ (leçon n°117) — le MÊME geste, le MÊME maintien, SANS ⇧, DOIT
     * cristalliser. Sans ce cas, « QuickShape ne se déclenche pas » serait vrai
     * d'un QuickShape simplement cassé par ailleurs.
     */
    const qsNu = await tracerPuisMaintenir(page, cdp, cercle(), {})
    j.cas('polarité · SANS ⇧, le même cercle maintenu se cristallise bien (sinon l’absence ne dirait rien)',
      'verrou vrai', JSON.stringify(qsNu.verrou), qsNu.verrou === true)

    /* ══════════ 6. LE MODE PERSISTANT (A8b) : trois portes, un indicateur ══════════ */

    /**
     * PRÉMISSE — le mode est ÉTEINT à l'ouverture, et les deux côtés le disent.
     * C'est aussi le premier des deux cas qui prouvent la NON-PERSISTANCE : ici
     * sur un onglet neuf, plus bas après un rechargement explicite.
     */
    const m0 = await etatMode(page)
    j.cas('mode · prémisse — éteint à l’ouverture, modèle et indicateur d’accord',
      'modèle false · bouton présent, sans classe `actif`, aria-pressed="false"',
      JSON.stringify(m0),
      m0.present && m0.modele === false && accorde(m0))

    /**
     * PRÉMISSE D'ATTEIGNABILITÉ — un indicateur hors de l'écran n'en est pas un.
     * La sidebar est une colonne centrée : chaque bouton ajouté la fait grandir
     * de 44 px (34 de bouton + 10 de gouttière), 22 de chaque côté. Le cas
     * mesure le rectangle RÉEL plutôt que de raisonner sur le CSS.
     */
    const rect = await page.evaluate(() => {
      const s = document.getElementById('sidebar')
      const b = document.getElementById('btn-ligne')
      const r = s === null ? null : s.getBoundingClientRect()
      const rb = b === null ? null : b.getBoundingClientRect()
      return {
        haut: r === null ? NaN : r.top,
        bas: r === null ? NaN : r.bottom,
        h: window.innerHeight,
        bx: rb === null ? NaN : rb.x,
        by: rb === null ? NaN : rb.y,
        bw: rb === null ? 0 : rb.width,
      }
    })
    j.cas('mode · le bouton est ATTEIGNABLE — la sidebar tient entièrement dans la fenêtre',
      `0 ≤ haut et bas ≤ ${rect.h} · bouton de largeur > 0`,
      `sidebar [${rect.haut.toFixed(0)} ; ${rect.bas.toFixed(0)}] · bouton (${rect.bx.toFixed(0)}, ${rect.by.toFixed(0)}) l=${rect.bw.toFixed(0)}`,
      rect.haut >= 0 && rect.bas <= rect.h && rect.bw > 0)

    /* ── 6.1 LA TOUCHE ── */
    const mTouche = await taperMode(page)
    j.cas('mode · la touche `a` ARME le mode, et le bouton s’allume avec lui',
      'modèle true · classe `actif` · aria-pressed="true" · fond CHANGÉ',
      `${JSON.stringify(mTouche)} (fond éteint ${m0.fond})`,
      mTouche.modele === true && accorde(mTouche) && mTouche.fond !== m0.fond)

    const ligneMode = await tracer(page, cdp, sinusoide(), {})
    const eLigneMode = empreinte(ligneMode)
    j.cas('mode · armé, le MÊME geste sinueux SANS ⇧ range les 17 points d’une droite',
      `${LIGNE_PTS} points et ≤ ${DROITE_CAP_MAX} changement de cap`,
      ligneMode === null ? 'aucun trait' : `${eLigneMode.n} points · ${eLigneMode.changements} changements · étendue ${eLigneMode.etendue}`,
      ligneMode !== null && eLigneMode.n === LIGNE_PTS && eLigneMode.changements <= DROITE_CAP_MAX)

    const mTouche2 = await taperMode(page)
    j.cas('mode · la MÊME touche en sort — la sortie que la règle UX exige',
      'modèle false · bouton éteint · fond revenu à celui de l’état éteint',
      JSON.stringify(mTouche2),
      mTouche2.modele === false && accorde(mTouche2) && mTouche2.fond === m0.fond)

    /**
     * ET LE NEUTRE TIENT *APRÈS* AVOIR ÉTÉ ALLUMÉ — le cas de non-régression qui
     * compte le plus pour cette tranche. Le § 1 mesure le neutre d'un onglet qui
     * n'a jamais connu le mode ; celui-ci mesure qu'ÉTEINDRE rend exactement le
     * chemin d'avant, au bit, et pas « presque ».
     */
    const apresExtinction = await tracer(page, cdp, sinusoide(), {})
    const eApresExt = empreinte(apresExtinction)
    j.cas('mode · ÉTEINT après usage, le tracé sinueux range de nouveau les points du TÉMOIN (même nombre, écart ≤ TOL_NEUTRE)',
      eBase === null ? '(pas de témoin)' : `${eBase.n} points, écart ≤ ${TOL_NEUTRE}`,
      apresExtinction === null ? 'aucun trait' : `${eApresExt.n} points · écart max ${base === null ? '—' : ecartMax(apresExtinction.pts, base.neutre.pts)}`,
      base !== null && apresExtinction !== null && ecartMax(apresExtinction.pts, base.neutre.pts) <= TOL_NEUTRE)

    /* ── 6.2 LE BOUTON — la seconde porte, et le MÊME modèle ── */
    const mBouton = await cliquerMode(page)
    j.cas('mode · le BOUTON arme le même modèle que la touche (un seul écrivain), et peint le même fond',
      'modèle true · bouton allumé · MÊME fond que par la touche',
      JSON.stringify(mBouton),
      mBouton.modele === true && accorde(mBouton) && mBouton.fond === mTouche.fond)
    /**
     * LE SURVOL NE RECOUVRE PLUS L'ÉTAT ALLUMÉ (T8, arbitrage 2.2.2). Ce cas
     * remplace la NOTE que cette tranche avait laissée : le défaut y était
     * mesuré et signalé mais non corrigé (un diff = un sujet), et une note qui
     * décrit un défaut réparé est un instrument qui ment. L'oracle est le fond
     * calculé — la preuve au PIXEL, dans les deux thèmes, vit dans
     * `banc-habillage.mjs`, qui est la tranche propriétaire de la règle.
     */
    j.cas('mode · le SURVOL ne recouvre plus le fond du bouton allumé (T8)',
      'sous le curseur, le bouton allumé ne rend PAS le fond de survol d’un bouton éteint',
      `allumé ${mBouton.fond} · allumé SOUS le curseur ${mBouton.fondSousCurseur} · éteint ${m0.fond}`,
      mBouton.fondSousCurseur !== m0.fond && mBouton.fondSousCurseur !== mTouche2.fond)

    const ligneBouton = await tracer(page, cdp, sinusoide(), {})
    const eLigneBouton = empreinte(ligneBouton)
    j.cas('mode · armé PAR LE BOUTON, le tracé sans ⇧ est une droite lui aussi',
      `${LIGNE_PTS} points et ≤ ${DROITE_CAP_MAX} changement de cap`,
      ligneBouton === null ? 'aucun trait' : `${eLigneBouton.n} points · ${eLigneBouton.changements} changements`,
      ligneBouton !== null && eLigneBouton.n === LIGNE_PTS && eLigneBouton.changements <= DROITE_CAP_MAX)

    const mBouton2 = await cliquerMode(page)
    j.cas('mode · le MÊME bouton en sort',
      'modèle false · bouton éteint', JSON.stringify(mBouton2),
      mBouton2.modele === false && accorde(mBouton2))

    /* ── 6.3 ÉCHAP — la troisième porte, et son ORDRE ── */
    const mAvantEchap = await taperMode(page)
    const mEchap = await echapper(page)
    j.cas('mode · ÉCHAP hors trait en sort, et éteint le bouton avec',
      'armé avant, modèle false et bouton éteint après',
      `avant ${mAvantEchap.modele} → après ${JSON.stringify(mEchap)}`,
      mAvantEchap.modele === true && mEchap.modele === false && accorde(mEchap))

    /**
     * L'ORDRE, MESURÉ (constat D4) : Échap défait le plus INTÉRIEUR d'abord. Un
     * trait sous la pointe est plus intérieur qu'un mode d'outil, donc un Échap
     * PENDANT un trait annule le trait ET GARDE le mode — c'est le second coup
     * qui quitterait le mode.
     */
    await taperMode(page)
    const pendant = await tracerPuisEchap(page, cdp, sinusoide())
    j.cas('mode · ÉCHAP pendant un trait annule LE TRAIT et GARDE le mode (le plus intérieur d’abord)',
      'aucun trait ajouté au document ET modèle toujours true',
      `traits ${pendant.traitsAvant} → ${pendant.traitsApres} · mode ${JSON.stringify(pendant.mode)}`,
      pendant.traitsApres === pendant.traitsAvant
        && pendant.mode.modele === true && accorde(pendant.mode))

    const mSecondEchap = await echapper(page)
    j.cas('mode · …et le SECOND Échap, pointe levée, quitte bien le mode',
      'modèle false · bouton éteint', JSON.stringify(mSecondEchap),
      mSecondEchap.modele === false && accorde(mSecondEchap))

    /* ── 6.4 LE LATCH — basculer PENDANT un geste ne change pas CE geste ── */
    const basculeEteint = await tracerPuisBasculerMode(page, cdp, sinusoide())
    const eBasculeEteint = empreinte(basculeEteint.trait)
    j.cas('latch · le mode ÉTEINT au posé puis armé en cours — le trait reste un tracé libre',
      `≥ ${ONDULE_MIN} changements de cap, et le mode est bien armé au relâché`,
      basculeEteint.trait === null ? 'aucun trait'
        : `${eBasculeEteint.n} points · ${eBasculeEteint.changements} changements · mode ${basculeEteint.mode.modele}`,
      basculeEteint.trait !== null && eBasculeEteint.changements >= ONDULE_MIN
        && basculeEteint.mode.modele === true)

    const basculeArme = await tracerPuisBasculerMode(page, cdp, sinusoide())
    const eBasculeArme = empreinte(basculeArme.trait)
    j.cas('latch · le mode ARMÉ au posé puis éteint en cours — le trait reste une DROITE',
      `${LIGNE_PTS} points et ≤ ${DROITE_CAP_MAX} changement, et le mode est bien éteint au relâché`,
      basculeArme.trait === null ? 'aucun trait'
        : `${eBasculeArme.n} points · ${eBasculeArme.changements} changements · mode ${basculeArme.mode.modele}`,
      basculeArme.trait !== null && eBasculeArme.n === LIGNE_PTS
        && eBasculeArme.changements <= DROITE_CAP_MAX && basculeArme.mode.modele === false)

    /**
     * ── 6.5 LE MODE NE SURVIT PAS À UN RECHARGEMENT, et c'est une DÉCISION ──
     *
     * C'est un mode de GESTE, pas une préférence : retrouver sa brosse en mode
     * ligne à la session suivante, sans se souvenir de l'avoir armé, serait un
     * état sans cause visible. Le verrou d'épaisseur fait le choix inverse et
     * c'est cohérent — lui décrit une propriété du DESSIN.
     *
     * ⚠️ CAS DESTRUCTEUR, DONC EN DERNIER (leçon n°143) : il remplace le
     * document. Tout ce qui suit ne lit plus que des mesures déjà prises.
     */
    const mAvantRechargement = await taperMode(page)
    await recharger(page, { query: SEMIS })
    const mApresRechargement = await etatMode(page)
    j.cas('mode · il NE SURVIT PAS à un rechargement (mode de geste, pas préférence)',
      'armé avant, éteint après — modèle et bouton',
      `avant ${mAvantRechargement.modele} → après ${JSON.stringify(mApresRechargement)}`,
      mAvantRechargement.modele === true
        && mApresRechargement.modele === false && accorde(mApresRechargement))

    /* ── 7. LES CONTRE-PREUVES (leçon n°95) ── */

    /**
     * L'ORACLE DE L'INDICATEUR, SABORDÉ (leçon n°104) : on lui présente un
     * bouton VOISIN de la sidebar, éteint, en prétendant qu'il porte le mode.
     * S'il l'accepte, `accorde` ne mesure pas ce qu'il prétend et les huit cas
     * du § 6 ne prouvent rien.
     */
    const voisin = await page.evaluate(() => {
      const b = document.getElementById('btn-accroche')
      return {
        modele: true, // on lui MENT : « le mode est armé »
        present: b !== null,
        actif: b !== null && b.classList.contains('actif'),
        aria: b === null ? null : b.getAttribute('aria-pressed'),
      }
    })
    j.cas('contre-preuve · l’oracle de l’indicateur DOIT refuser un bouton qui ne porte pas `actif`',
      'l’oracle accorde un bouton éteint à un modèle armé', JSON.stringify(voisin),
      accorde(voisin), { contrePreuve: true })

    /**
     * ET L'ORACLE DU FOND, sabordé de même : le fond de l'état ÉTEINT confondu
     * avec celui de l'état ALLUMÉ doit tomber. Sans lui, « fond CHANGÉ » serait
     * vrai d'une règle de feuille qui ne peint rien.
     */
    j.cas('contre-preuve · le fond du bouton ÉTEINT confondu avec celui de l’ALLUMÉ DOIT tomber',
      'l’oracle voit un changement de fond là où il n’y en a pas',
      `les DEUX mesures éteintes : ${m0.fond} vs ${mTouche2.fond} (allumé : ${mTouche.fond})`,
      m0.fond !== mTouche2.fond, { contrePreuve: true })

    /* ── 7bis. LES CONTRE-PREUVES DE LA TRANCHE A8a ── */
    j.cas('contre-preuve · l’oracle du compte DOIT refuser 18 points là où il en attend 17',
      `${LIGNE_PTS + 1} accepté comme ${LIGNE_PTS}`, `${LIGNE_PTS + 1} vs ${LIGNE_PTS}`,
      LIGNE_PTS + 1 === LIGNE_PTS, { contrePreuve: true })

    /**
     * …ET LA CONTRE-PREUVE DE CE CAS-LÀ, sur des données RÉELLES : le trait de
     * ⇧-après-posé comparé à celui de ⇧-au-posé DOIT tomber. Elle exerce le
     * comparateur d'octets sur deux mesures que le banc vient de prendre —
     * contrairement à la contre-preuve de compte ci-dessus, qui n'est qu'une
     * inégalité littérale (défaut mineur n°3 de la revue, laissé tel quel : le
     * brief demandait cette forme au mot près).
     */
    j.cas('contre-preuve · le tracé libre de ⇧-après-posé confondu avec la LIGNE DOIT tomber',
      'l’oracle accepte une ligne là où il attend un tracé libre',
      `${apres === null ? '?' : eApres.n} vs ${ligne === null ? '?' : eLigne.n} points`,
      apres !== null && ligne !== null && JSON.stringify(apres.pts) === JSON.stringify(ligne.pts),
      { contrePreuve: true })

    const amputes = base === null ? [] : base.neutre.pts.slice(3)
    j.cas('contre-preuve · un témoin AMPUTÉ de son premier point DOIT faire tomber la comparaison du neutre',
      'l’oracle accepte un témoin amputé',
      `${amputes.length / 3} points vs ${eBase === null ? '?' : eBase.n}`,
      neutre !== null && JSON.stringify(neutre.pts) === JSON.stringify(amputes),
      { contrePreuve: true })

    /**
     * CE QUE CE BANC NE VOIT PAS, déclaré plutôt que tu (leçon n°122).
     */
    j.nonJoue('le coût ajouté par `pointermove` quand le mode est ÉTEINT',
      'la branche éteinte coûte UNE lecture de booléen déjà en cache — trop petit pour sortir du bruit d’un chronomètre de navigateur ; pour monter ce cas il faudrait un `performance.measure` autour du gestionnaire, moyenné sur 200 mouvements, comparé armé/désarmé')
    j.nonJoue('l’exclusion de la GOMME (`!liveIsErase`) — ⇧ + gomme pixel ne trace pas une bande droite',
      'la gomme destructive ne laisse RIEN dans `strokes[]` au relâché quand la matérialisation réussit (`endStroke`, sortie anticipée : « RIEN N’EST AJOUTÉ AU DOCUMENT ») — il n’y a donc aucun trait à lire ; pour monter ce cas, publier `livePoints.length` sur `__encre` (il n’est aujourd’hui exposé qu’à l’overlay de debug) et le lire AVANT le relâché')
  } finally {
    await fermer()
  }
})
