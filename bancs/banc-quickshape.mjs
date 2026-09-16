/**
 * BANC QUICKSHAPE — le trait qui SORT DU CADRE (constat n°19 et audit D1-D8).
 *
 * Les mots de Reda, à la Wacom : « si le trait sort du cadre il perd toute
 * logique et pression — au lieu d'être ondulé comme le trait fait sur ma
 * tablette, il fait des escaliers et perd sa pression ». La cause est tranchée :
 * le déclencheur QuickShape vit dans le ticker rAF, il tourne donc même quand
 * plus aucun événement n'arrive, et son horloge d'immobilité ne sait pas
 * distinguer « pointe tenue immobile » de « pointeur disparu ».
 *
 * ─────────────────────────── L'ORACLE ───────────────────────────
 *
 * `strokes[dernier].points` — la donnée RANGÉE, jamais l'écran (leçon n°48).
 * C'est le document qui garde les escaliers : `endStroke` construit le trait
 * final depuis `livePoints`, c'est-à-dire depuis la forme cristallisée. Un
 * pixel ne dirait pas la différence entre « le moteur affiche mal » et « la
 * main a été réécrite » ; ces trois canaux, si.
 *
 * ────────────────────── LES DEUX GRANDEURS MESURÉES ──────────────────────
 *
 * 1. `changementsDirection` — le cap de chaque segment, quantifié par pas de
 *    5°, et le nombre de FOIS où il change de casier le long du trait. C'est la
 *    grandeur qui sépare une ondulation d'un escalier, et c'est la seule :
 *      · une sinusoïde tourne SANS CESSE et un peu à la fois → un casier de
 *        plus tous les deux ou trois points, des dizaines de changements ;
 *      · une polyligne de Douglas-Peucker tourne BEAUCOUP et rarement — son
 *        cap est rigoureusement constant à l'intérieur d'un segment
 *        (`polyPoints` densifie en ligne droite), donc autant de changements
 *        que de sommets, soit 2 à 8 (`quickshape.ts`, `tol = max(6, diag·0,045)`).
 *    ⚠️ Ce que ce chiffre n'est PAS : une somme de virages. Le VIRAGE TOTAL ne
 *    discrimine rien — un zigzag en escalier tourne autant qu'une vague. C'est
 *    la GRANULARITÉ du virage qui porte le symptôme de Reda, pas sa quantité.
 *
 * 2. `pression` — l'étendue du 3ᵉ canal. La cristallisation le remplace par
 *    `meanPressure()`, une constante unique recopiée dans tous les points : la
 *    perte est donc TOTALE et se lit à l'étendue exactement nulle, au bit.
 *
 * ───────────────────────── LE GESTE TÉMOIN ─────────────────────────
 *
 * Une sinusoïde de DEUX périodes, et ce chiffre est choisi, pas trouvé : la
 * simplification doit rendre entre 3 et 8 sommets pour que le classifieur
 * réponde « polyligne » (`quickshape.ts`). Deux périodes = 4 extrema + 2 bouts
 * = 6 sommets, au milieu de la plage. Au-delà de 8 sommets `quickShape()` rend
 * `null` : le geste serait verrouillé SANS être réécrit, et le banc mesurerait
 * une non-régression là où il croit mesurer un dégât (le cas D3, précisément).
 */

import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { recharger, choisirOutil, etat, maintenirPointe, obstacle, reglerTaille } from './pilote.mjs'

/* ─────────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────────── */

/** La sinusoïde de Reda, en px de viewport. Caméra au repos (zoom 1, angle 0),
 * donc px écran = px de dessin : les points rangés se comparent aux gestes. */
const SIN_X0 = 500
const SIN_X1 = 900
const SIN_Y = 400
const SIN_AMP = 60
const SIN_PERIODES = 2
/** 160 échantillons ≈ ce qu'une Wacom à 200 Hz produit en 0,8 s. En dessous de
 * ~60 points, « des dizaines de changements de cap » cesse d'être atteignable
 * dans le domaine réel des entrées, et le seuil ne prouverait plus rien
 * (leçon n°48 : un seuil de qualité doit être atteignable). */
const SIN_N = 160

/** Le trou de Reda : le stylet sort, plus AUCUN événement, le rAF tourne. */
const TROU_MS = 600
/** Ce que le trait ONDULÉ doit garder de changements de cap. Très en dessous de
 * ce que la sinusoïde produit vraiment (~100) : le seuil dit « c'est une
 * vague », il ne décrit pas la vague. */
const ONDULE_MIN = 50
/** Ce qu'un escalier de Douglas-Peucker produit, par construction : au plus un
 * changement par sommet, et le classifieur n'accepte que 3 à 8 sommets. */
const ESCALIER_MAX = 8
/** Étendue de pression au-dessous de laquelle le geste a perdu sa main. La
 * cristallisation rend EXACTEMENT 0 (une constante recopiée) ; on exige mieux
 * qu'un centième pour ne pas confondre « conservée » et « écrasée à l'arrondi ». */
const PRESSION_MIN = 0.01

/** Le cercle grossier du cas NEUTRE, et son maintien. */
const CERCLE_CX = 700
const CERCLE_CY = 430
const CERCLE_R = 130
const CERCLE_N = 56
/**
 * LE DÉCLENCHEUR, gravé ici pour que ce banc échoue si quelqu'un le change sans
 * le dire (leçon n°116 : une phrase à chiffre se re-mesure sur le build qui la
 * porte). Il vaut 1 000 ms depuis la décision de Reda du 2026-08-19 (« ressenti
 * Procreate ~1 s ») ; il valait 550 auparavant.
 */
const QS_MAINTIEN_MS = 1000
/**
 * Maintien joué par le banc : au-delà du déclencheur, avec de la marge pour les
 * allers-retours CDP.
 *
 * ⚠️ Le rapport `MAINTIEN_MS / QS_MAINTIEN_MS` est ce qui compte, et il est
 * CONSERVÉ (750/550 = 1,36 → 1 360/1 000 = 1,36) : un banc qui aurait gardé
 * 750 ms n'aurait plus attendu assez et aurait déclaré QuickShape cassé, un
 * banc qui aurait pris 5 s aurait ASSOUPLI ses cas sans le dire. La marge est
 * la même, exprimée sur le nouveau chiffre.
 */
const MAINTIEN_MS = Math.round(QS_MAINTIEN_MS * 1.36)

/** D1 : la pointe qui avance à 4 px/s à l'écran, sans jamais s'arrêter. */
const LENT_N = 12
const LENT_MS = 250

/* ─────────────────────────────── outillage ─────────────────────────────── */

const SORTIES = new URL('./sorties/', import.meta.url)

/** Capture d'écran, UNIQUEMENT quand un cas tombe. */
async function capture(page, nom) {
  // `fileURLToPath` et non `.pathname` : le dépôt vit dans un chemin à ESPACES.
  const dossier = fileURLToPath(SORTIES)
  mkdirSync(dossier, { recursive: true })
  const chemin = `${dossier}${nom}.png`
  await page.screenshot({ path: chemin })
  return chemin
}

/** La sinusoïde, avec une pression qui varie EXPLICITEMENT.
 *
 * ⚠️ Sans ce troisième membre, tout point synthétique porterait `pressure = 0`,
 * que `e.pressure || 0.5` rattrape en silence — le banc mesurerait alors une
 * constante des deux côtés et ne saurait plus rien dire de la pression. */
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

/** Le cercle grossier du neutre — assez de points pour que la simplification
 * rende plus de 5 sommets, sans quoi le classifieur en ferait un QUADRILATÈRE
 * avant même de tester l'ellipse (`quickshape.ts`, polygone fermé en premier). */
function cercle() {
  const out = []
  for (let i = 0; i <= CERCLE_N; i++) {
    const a = (i / CERCLE_N) * Math.PI * 2
    out.push([CERCLE_CX + Math.cos(a) * CERCLE_R, CERCLE_CY + Math.sin(a) * CERCLE_R, 0.5])
  }
  return out
}

/* ───────────────────── les deux grandeurs, calculées ici ───────────────────── */

/** Casier de cap, par pas de 5°. */
const CASIER_DEG = 5

/**
 * Nombre de fois où le cap change de casier le long du trait.
 *
 * Les segments de longueur nulle sont SAUTÉS et non comptés comme un cap :
 * `atan2(0, 0)` rend 0, ce qui inventerait un virage vers l'est à chaque point
 * doublé — et un trait cristallisé en porte (le dernier point de `polyPoints`
 * répète le sommet final).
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

/* ───────────────────────── sondes de la page ───────────────────────── */

/** Le DERNIER trait du document, en clair. Vérité DOCUMENT (leçon n°48). */
const dernierTrait = (page) =>
  page.evaluate(() => {
    const vivants = window.__encre.strokes.filter((s) => !s.deleted)
    if (vivants.length === 0) return null
    return { n: vivants.length, pts: Array.from(vivants[vivants.length - 1].points) }
  })

/**
 * Les deux sondes de QuickShape, TOLÉRANTES À LEUR ABSENCE.
 *
 * `quickShapeVerrou` n'existe pas avant ce correctif : ce banc doit pouvoir se
 * jouer sur HEAD (l'A/B au stash), et un `TypeError` y remplacerait la mesure
 * qu'on est venu chercher par une exception qui ne dit rien. `'sonde absente'`
 * est une MESURE, pas un saut : elle fait tomber le cas, en le nommant.
 */
const verrou = (page) =>
  page.evaluate(() =>
    typeof window.__encre.quickShapeVerrou === 'function'
      ? window.__encre.quickShapeVerrou()
      : 'sonde absente',
  )
const forme = (page) => page.evaluate(() => window.__encre.quickShapeVu())

/** Le toast de cristallisation, en clair. « masqué » se prouve sur le DOM, pas
 * sur le verrou : le constat de Reda était un TOAST « Ligne — Échap » affiché
 * sur une gomme, un état sans indicateur au sens inverse (une forme annoncée
 * sur un geste invisible). Absent = `hidden`, jamais un test de présence. */
const toastQs = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('qs-indic')
    return { masque: el === null || el.hidden, texte: el && !el.hidden ? el.textContent : null }
  })

/** Le bilan de la gomme destructive — vérité DOCUMENT (leçon n°48) : `coupes`
 * ne monte que si la bande a MORDU un trait rangé, jamais sur un pixel. */
const bilanGomme = (page) => page.evaluate(() => window.__encre.gomme())

/* ───────────────────────── gestes du banc ───────────────────────── */

/** Le geste de Reda : la sinusoïde, puis le SILENCE, puis le relâché. */
async function gesteAvecTrou(page, cdp, pts, trouMs) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`geste masqué : ${gene}`)
  await geste(cdp, pts, { sansRelache: true })
  // Le rAF continue de tourner : c'est TOUT le sujet. Aucun événement n'arrive,
  // et le ticker, lui, ne s'arrête pas de décider.
  await page.waitForTimeout(trouMs)
  const d = pts[pts.length - 1]
  await relacher(cdp, d[0], d[1])
  await frame(page, 3)
}

/** Une marche lente et CONTINUE : `n` pas de `pas` px espacés de `ms`. */
async function marcherLentement(cdp, x0, y0, n, pas, ms) {
  for (let i = 1; i <= n; i++) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      button: 'left',
      buttons: 1,
      clickCount: 1,
      pointerType: 'pen',
      x: x0 + i * pas,
      y: y0,
      force: 0.5,
    })
    await new Promise((r) => setTimeout(r, ms))
  }
}

/** Document neuf, brosse connue, canvas libre. Rend l'état de départ. */
async function planter(page) {
  await recharger(page)
  await choisirOutil(page, 'stylo')
  return etat(page)
}

/** Rend `null` si la prémisse tient, sinon la première divergence en clair. */
function ecart(vu, attendu) {
  for (const [k, v] of Object.entries(attendu)) {
    if (vu[k] !== v) return `${k} = ${JSON.stringify(vu[k])} au lieu de ${JSON.stringify(v)}`
  }
  return null
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC QUICKSHAPE — présence de la pointe (n°19, D1-D4, D8)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
  const tombe = async (nom) => `capture : ${await capture(page, nom)}`

  /** Les chiffres du cas 1, gardés pour la contre-preuve ET pour l'A/B. */
  let reda = null

  try {
    /* ── 1. LE CAS DE REDA : la sinusoïde, 600 ms de silence, le relâché ── */
    {
      const dep = await planter(page)
      const mauvais = ecart(dep, { outilModele: 'pen', traits: 1 })
      if (mauvais !== null) {
        j.cas('1 · le trait sorti du cadre', `≥ ${ONDULE_MIN} changements de cap`, `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await gesteAvecTrou(page, cdp, sinusoide(), TROU_MS)
        const t = await dernierTrait(page)
        reda =
          t === null
            ? { points: 0, changements: -1, etendue: -1, distinctes: 0 }
            : {
                points: t.pts.length / 3,
                changements: changementsDirection(t.pts),
                ...pression(t.pts),
              }
        const ok = reda.changements >= ONDULE_MIN && reda.etendue >= PRESSION_MIN
        j.cas(
          '1 · le trait sorti du cadre',
          `≥ ${ONDULE_MIN} changements de cap ET pression d'étendue ≥ ${PRESSION_MIN}`,
          reda,
          ok,
        )
        if (!ok) j.note(await tombe('qs-1-reda'))
      }
    }

    /* ── CONTRE-PREUVE n°1 : la MÊME mesure, avec l'affirmation d'AVANT ── */
    j.cas(
      'CP1 · « la sinusoïde ressort en escalier à pression plate »',
      `≤ ${ESCALIER_MAX} changements de cap ET étendue de pression nulle`,
      reda ?? 'cas 1 non joué',
      reda !== null && reda.changements <= ESCALIER_MAX && reda.etendue === 0,
      { contrePreuve: true },
    )

    /* ── 2. D1 : la pointe qui avance à 4 px/s, sans jamais s'arrêter ── */
    /**
     * ⚠️ CE CAS A ÉTÉ RÉÉCRIT, ET IL AVAIT PRÉVU QU'IL LE SERAIT.
     *
     * Sa version précédente épinglait D1 — « la pointe quasi immobile
     * cristallise » — et disait : « le jour où D1 sera traité, ce cas passera au
     * rouge et devra être réécrit, c'est le but ». Ce jour est arrivé, par un
     * chemin que personne n'avait prévu : le passage de `QS_MAINTIEN_MS` de 550
     * à 1 000 ms (décision de Reda) **rétrécit D1 sans le fermer**, et le banc
     * l'a dit en rougissant.
     *
     * L'ARITHMÉTIQUE, parce qu'elle explique tout. `lastInputT` est rafraîchi
     * dès que la pointe s'écarte de `QS_IMMOBILE_PX` = 3 px de son ancre : une
     * dérive régulière ré-arme donc le compteur tous les 3 px. Elle échappe à
     * QuickShape tant que « 3 px » prend MOINS que `QS_MAINTIEN_MS` :
     *
     *     vitesse critique = 3 px / QS_MAINTIEN_MS
     *     à 550 ms  →  5,45 px/s      à 1 000 ms  →  3,00 px/s
     *
     * Les dérives entre 3 et 5,45 px/s, qui cristallisaient, ne cristallisent
     * plus. Les plus lentes, si. D1 n'est pas fermé — il est deux fois moins
     * large, et c'est exactement ce que les deux cas ci-dessous mesurent, chacun
     * d'un côté de la nouvelle frontière (leçon n°117 : deux polarités, deux
     * cas ; un seul aurait laissé croire à une fermeture).
     */
    {
      const dep = await planter(page)
      const mauvais = ecart(dep, { outilModele: 'pen', traits: 1 })
      if (mauvais !== null) {
        j.cas('2 · SPEC — la pointe quasi immobile cristallise (pause de repositionnement)', 'verrou = true', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        const pts = [[600, 300, 0.5]]
        const gene = await obstacle(page, [[600, 300], [600 + LENT_N, 300]])
        if (gene !== null) throw new Error(`geste masqué : ${gene}`)
        await geste(cdp, pts, { sansRelache: true })
        await marcherLentement(cdp, 600, 300, LENT_N, 1, LENT_MS)
        const v = await verrou(page)
        await relacher(cdp, 600 + LENT_N, 300)
        await frame(page, 3)
        j.cas(
          '2a · une dérive de 4 px/s ne cristallise PLUS (D1 rétréci par le seuil de 1 000 ms)',
          `verrou = false (${LENT_N} pas d'1 px / ${LENT_MS} ms = 4 px/s, au-dessus des 3 px/s critiques)`,
          { verrou: v, critique: `${(3000 / QS_MAINTIEN_MS).toFixed(2)} px/s` },
          v === false,
        )
      }
    }

    /* ── 2b. D1, CE QUI EN RESTE : sous la vitesse critique, ça cristallise
          ENCORE. Sans ce cas, le 2a laisserait croire à une fermeture. ── */
    {
      const dep = await planter(page)
      const mauvais = ecart(dep, { outilModele: 'pen', traits: 1 })
      if (mauvais !== null) {
        j.cas('2b · sous la vitesse critique, la dérive cristallise encore', 'verrou = true', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        // 1 px toutes les 500 ms = 2 px/s, sous les 3 px/s critiques : l'ancre
        // n'est jamais ré-armée avant le seuil.
        const gene = await obstacle(page, [[600, 300], [600 + LENT_N, 300]])
        if (gene !== null) throw new Error(`geste masqué : ${gene}`)
        await geste(cdp, [[600, 300, 0.5]], { sansRelache: true })
        // 0,2 px toutes les 100 ms = 2 px/s : la POINTE reste présente (les
        // 100 ms de `QS_PRESENCE_MS`) pendant que la DÉRIVE reste sous la
        // vitesse critique. Un pas d'un pixel toutes les 500 ms serait aussi à
        // 2 px/s mais laisserait la pointe pour absente entre deux moves — et le
        // cas mesurerait l'absence au lieu de la lenteur.
        await marcherLentement(cdp, 600, 300, 40, 0.2, 100)
        // `verrou(page)` et non `quickShapeVu().verrou` : ce sont DEUX sondes —
        // `quickShapeVu()` rend la FORME (une chaîne ou `null`), `quickShapeVerrou()`
        // le VERROU. Lire l'une pour l'autre rendait `undefined`, donc « pas de
        // verrou », donc un cas vert sur une mesure qui n'existait pas.
        const v = await verrou(page)
        await relacher(cdp, 608, 300)
        await frame(page, 3)
        j.cas(
          '2b · sous la vitesse critique, la dérive cristallise ENCORE (D1 n’est pas fermé)',
          `verrou = true (40 pas de 0,2 px / 100 ms = 2 px/s, sous les 3 px/s critiques)`,
          { verrou: v },
          v === true,
        )
      }
    }

    /* ── 3. D1, LE CONTRÔLE : seule la VITESSE change, et elle suffit ── */
    {
      const dep = await planter(page)
      const mauvais = ecart(dep, { outilModele: 'pen', traits: 1 })
      if (mauvais !== null) {
        j.cas('3 · la même marche à 4 px de pas ne cristallise pas', 'verrou = false', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await geste(cdp, [[600, 300, 0.5]], { sansRelache: true })
        await marcherLentement(cdp, 600, 300, LENT_N, 4, LENT_MS)
        const v = await verrou(page)
        await relacher(cdp, 600 + LENT_N * 4, 300)
        await frame(page, 3)
        j.cas(
          '3 · la même marche à 4 px de pas ne cristallise pas',
          `verrou = false (${LENT_N} pas de 4 px / ${LENT_MS} ms = 16 px/s)`,
          { verrou: v },
          v === false,
        )
      }
    }

    /* ── 4. LE NEUTRE, non négociable : QuickShape VOULU marche toujours ── */
    let neutreForme = null
    {
      const dep = await planter(page)
      const mauvais = ecart(dep, { outilModele: 'pen', traits: 1 })
      if (mauvais !== null) {
        j.cas('4 · NEUTRE — le maintien cristallise l’ellipse', 'forme = ellipse', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        const pts = cercle()
        const gene = await obstacle(page, pts)
        if (gene !== null) throw new Error(`cercle masqué : ${gene}`)
        await geste(cdp, pts, { sansRelache: true })
        const d = pts[pts.length - 1]
        await maintenirPointe(cdp, Math.round(d[0]), Math.round(d[1]), MAINTIEN_MS)
        neutreForme = await forme(page)
        const v = await verrou(page)
        await relacher(cdp, Math.round(d[0]), Math.round(d[1]))
        await frame(page, 3)
        const ok = neutreForme === 'ellipse' && v === true
        j.cas('4 · NEUTRE — le maintien cristallise l’ellipse', 'forme = ellipse et verrou = true', { forme: neutreForme, verrou: v }, ok)
        if (!ok) j.note(await tombe('qs-4-neutre'))
      }
    }

    /* ── 4bis. LA SOURIS : son SILENCE n'est pas une absence ──────────────
     *
     * `quickShapeArme()` exempte `pointerType === 'mouse'` de la condition de
     * présence, et c'est une propriété du MATÉRIEL, pas une commodité : un
     * stylet ou un doigt tenus immobiles émettent quand même (le numériseur
     * échantillonne, la main tremble sous le seuil), une souris qu'on ne bouge
     * pas n'émet RIEN. Sans l'exemption, le correctif du n°19 emporterait avec
     * lui le QuickShape à la souris.
     *
     * Le geste est donc joué en SILENCE TOTAL — aucun `pointermove` pendant le
     * maintien — exactement comme le cas 1. Ce qui les sépare est le seul
     * `pointerType`, et c'est ce que le couple 4bis / 4ter mesure.
     */
    let sourisForme = null
    {
      const dep = await planter(page)
      const mauvais = ecart(dep, { traits: 1 })
      if (mauvais !== null) {
        j.cas('4bis · SOURIS — le silence cristallise quand même', 'forme = ellipse', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        const pts = cercle()
        await geste(cdp, pts, { type: 'mouse', sansRelache: true })
        const d = pts[pts.length - 1]
        // SILENCE : on laisse tourner le rAF sans envoyer le moindre événement.
        await new Promise((r) => setTimeout(r, MAINTIEN_MS))
        sourisForme = await forme(page)
        const v = await verrou(page)
        await relacher(cdp, Math.round(d[0]), Math.round(d[1]), 'mouse')
        await frame(page, 3)
        const ok = sourisForme === 'ellipse' && v === true
        j.cas(
          '4bis · SOURIS — le silence cristallise quand même',
          `forme = ellipse et verrou = true, sans AUCUN événement pendant ${MAINTIEN_MS} ms`,
          { forme: sourisForme, verrou: v },
          ok,
        )
        if (!ok) j.note(await tombe('qs-4bis-souris'))
      }
    }

    /* ── 4ter. LE MÊME SILENCE AU STYLET NE DOIT PAS CRISTALLISER ─────────
     *
     * Le discriminant du couple : même geste, même silence, même durée — seul
     * `pointerType` change. Sans ce cas, 4bis prouverait seulement que le
     * maintien marche, pas que l'exemption est bien portée par le TYPE.
     */
    {
      const dep = await planter(page)
      const mauvais = ecart(dep, { traits: 1 })
      if (mauvais !== null) {
        j.cas('4ter · STYLET — le même silence ne cristallise PAS', 'verrou = false', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        const pts = cercle()
        await geste(cdp, pts, { type: 'pen', sansRelache: true })
        const d = pts[pts.length - 1]
        await new Promise((r) => setTimeout(r, MAINTIEN_MS))
        const v = await verrou(page)
        await relacher(cdp, Math.round(d[0]), Math.round(d[1]))
        await frame(page, 3)
        j.cas(
          '4ter · STYLET — le même silence ne cristallise PAS',
          `verrou = false (seul le pointerType diffère de 4bis, ${sourisForme === 'ellipse' ? 'qui a cristallisé' : 'qui n’a PAS cristallisé'})`,
          { verrou: v },
          v === false,
        )
      }
    }

    /* ── 5. D2 : les deux drapeaux meurent avec leur geste (leçon n°49) ── */
    /* Le trait du cas 4 vient d'être relâché : les sondes doivent être muettes. */
    {
      const f = await forme(page)
      const v = await verrou(page)
      const ok = neutreForme === 'ellipse' && f === null && v === false
      j.cas(
        '5 · D2 — après le relâché, plus de forme ni de verrou',
        'forme = null et verrou = false (le geste précédent avait cristallisé)',
        { formeAvantRelache: neutreForme, formeApres: f, verrouApres: v },
        ok,
      )
    }

    /* ── 6. D4 : Échap tue le tracé, et le relâché ne pose RIEN ── */
    /**
     * Oracle DOCUMENT et non `livePoints` : « le tracé est mort » se prouve par
     * ce qui n'entre pas dans `strokes[]` (leçon n°48). Un compteur de points
     * vifs dirait seulement que le tampon est vide, pas que le relâché s'est
     * abstenu — or c'est exactement ce que le relâché faisait avant la T5 pour
     * le lasso : mourir à moitié et sélectionner quand même.
     */
    let sansEchap = null
    {
      const dep = await planter(page)
      const mauvais = ecart(dep, { outilModele: 'pen', traits: 1 })
      if (mauvais !== null) {
        j.cas('6 · D4 — Échap annule le tracé', 'aucun trait de plus', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        const avant = dep.traits
        const pts = sinusoide()
        await geste(cdp, pts, { sansRelache: true })
        await page.keyboard.press('Escape')
        await frame(page, 2)
        const d = pts[pts.length - 1]
        await relacher(cdp, d[0], d[1])
        await frame(page, 3)
        const apres = (await etat(page)).traits
        j.cas(
          '6 · D4 — Échap annule le tracé',
          `traits inchangés (${avant})`,
          { avant, apres },
          apres === avant,
        )
        if (apres !== avant) j.note(await tombe('qs-6-echap'))
      }
    }

    /* ── 7. LE MÊME GESTE SANS ÉCHAP, qui doit poser — la contre-preuve ── */
    {
      const dep = await planter(page)
      const avant = dep.traits
      const pts = sinusoide()
      await geste(cdp, pts)
      await frame(page, 3)
      sansEchap = { avant, apres: (await etat(page)).traits }
    }
    j.cas(
      'CP2 · « le geste ne pose rien, Échap ou pas »',
      'traits inchangés sans Échap aussi',
      sansEchap,
      sansEchap !== null && sansEchap.apres === sansEchap.avant,
      { contrePreuve: true },
    )

    /* ── 9. LA GOMME NE SE CRISTALLISE PAS, MÊME TENUE (constat de Reda 16/09) ──
     *
     * « À l'horizontale la gomme marche, à la verticale non » : ses gestes
     * horizontaux sont des va-et-vient rapides (jamais cristallisés, ils
     * effacent), ses gestes verticaux sont DROITS et un peu tenus. Une gomme
     * droite tenue franchissait `quickShapeArme()` et se faisait redresser en
     * ligne — le toast « Ligne — Échap » de sa capture —, puis l'effacement
     * suivait la ligne au lieu du geste réel et RATAIT (le tag restait intact).
     *
     * Oracle TRIPLE : le VERROU (`quickShaped`) doit rester bas, le TOAST
     * `#qs-indic` masqué, et la gomme doit MORDRE le long du geste réel (`coupes`
     * ≥ 1, document — leçon n°48). Rouge sur HEAD (verrou true, toast « Ligne »,
     * bande refusée), vert après le `!liveIsErase`. */
    {
      await recharger(page)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 32)
      const avantCibles = (await etat(page)).traits
      // Trois traits HORIZONTAUX épais, cibles d'une gomme verticale.
      for (const y of [360, 420, 480]) {
        const pts = segment(560, y, 860, y, 24, 0.9)
        const gene = await obstacle(page, pts)
        if (gene !== null) throw new Error(`cible masquée : ${gene}`)
        await geste(cdp, pts, { type: 'pen' })
        await frame(page, 4)
      }
      const apresCibles = (await etat(page)).traits
      if (apresCibles - avantCibles !== 3) {
        j.cas('9 · la gomme DROITE tenue n’est PAS cristallisée', 'verrou = false', `PRÉMISSE FAUSSE — ${apresCibles - avantCibles} cibles posées au lieu de 3`, false)
      } else {
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, 22)
        const pts = segment(710, 320, 710, 520, 20, 0.9)
        const gene = await obstacle(page, pts)
        if (gene !== null) throw new Error(`geste de gomme masqué : ${gene}`)
        await geste(cdp, pts, { type: 'pen', sansRelache: true })
        await frame(page, 3)
        await maintenirPointe(cdp, 710, 520, MAINTIEN_MS, { type: 'pen' })
        const v = await verrou(page)
        const t = await toastQs(page)
        await relacher(cdp, 710, 520)
        await frame(page, 3)
        const b = await bilanGomme(page)
        const ok = v === false && t.masque === true && b.materialisee === true && b.coupes >= 1
        j.cas(
          '9 · la gomme DROITE tenue n’est PAS cristallisée (verrou bas, toast masqué, elle mord)',
          `verrou = false ET #qs-indic masqué ET gomme.materialisee ET coupes ≥ 1`,
          { verrou: v, toast: t, materialisee: b.materialisee, coupes: b.coupes, mordus: b.mordus, refus: b.refus },
          ok,
        )
        if (!ok) j.note(await tombe('qs-9-gomme'))
      }
    }

    /* ── 10. LE CONTRÔLE : le PINCEAU droit tenu cristallise TOUJOURS ──
     *
     * Le correctif exclut la GOMME, il ne ferme pas QuickShape : le MÊME geste
     * droit tenu, sous une brosse, doit encore se redresser en ligne. Sans ce
     * cas, le cas 9 prouverait seulement qu'on a désarmé le déclencheur, pas
     * qu'on l'a désarmé pour la seule gomme. C'est un contrôle POSITIF (il doit
     * PASSER), pas un sabotage — d'où un `j.cas` ordinaire, non `contrePreuve`. */
    let pinceauForme = null
    {
      await recharger(page)
      await choisirOutil(page, 'stylo')
      const pts = segment(710, 320, 710, 520, 20, 0.9)
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`geste pinceau masqué : ${gene}`)
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      await maintenirPointe(cdp, 710, 520, MAINTIEN_MS, { type: 'pen' })
      pinceauForme = await forme(page)
      const v = await verrou(page)
      const t = await toastQs(page)
      await relacher(cdp, 710, 520)
      await frame(page, 3)
      const ok = v === true && pinceauForme === 'line' && typeof t.texte === 'string' && t.texte.startsWith('Ligne')
      j.cas(
        '10 · le pinceau droit tenu se cristallise TOUJOURS (QuickShape intact)',
        'verrou = true ET forme = line ET toast « Ligne »',
        { verrou: v, forme: pinceauForme, toast: t },
        ok,
      )
      if (!ok) j.note(await tombe('qs-10-pinceau'))
    }

    /* ── 8. Aucune erreur de page sur toute la campagne ── */
    j.cas('8 · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
