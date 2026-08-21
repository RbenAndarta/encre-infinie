/**
 * BANC DE LA BUTÉE DE ZOOM — elle porte sur le RATIO, et elle s'ANNONCE.
 *
 * ⚠️ CE QU'IL MESURE, et où il le lit. La butée se prouve sur `camera.tzoom`
 * (la CIBLE, pas la pose rendue : le lissage met ~90 ms à l'atteindre, et lire
 * la pose rendue mesurerait le lissage — leçon n°100). L'annonce se prouve dans
 * le DOM, jamais sur un booléen : un indicateur qui existe sans être visible est
 * le défaut n°93.
 *
 * ═══════════════════ CE QUE LA BUTÉE EST, ET N'EST PAS ═══════════════════
 *
 * Elle borne le **RATIO** `camera.zoom / stroke.drawZoom`, pas le zoom absolu.
 * C'est la grandeur qui casse le rendu (`docs/zoom-profond.md` §1.3).
 *
 * ⚠️ DEPUIS T4 la butée RÉELLE est `RATIO_MAX × maxDrawZoom`, sans plus : la
 * borne absolue de 1e15 a été RETIRÉE (§6.0 — elle bornait la profondeur). Ce
 * qui suit décrit l'état d'avant, gardé parce qu'il explique les chiffres des
 * versions antérieures de ce banc : elle DOMINAIT dès que l'encre était plus
 * profonde que ×10^4. Ce banc l'assert explicitement plutôt que de raconter un
 * « 10^23 » que le moteur ne sait pas rendre (leçon n°116 : une phrase décrit ce
 * qu'on a expédié, pas ce qu'on visait).
 *
 * `RATIO_MAX = 1e11` est une butée de **PROPRETÉ**, pas de fidélité : elle tue
 * les parasites GROSSIERS que Reda voit (fragments, disparition — mur mesuré à
 * 10^11,3 par `banc:zoom-profond`) et ne touche pas à l'usage validé au ressenti
 * jusqu'à 10^12. La fidélité de BORD, qui se perd bien plus tôt (10^5 à 10^7
 * selon le régime), est le travail de la phase 1 du zoom profond — pas d'un
 * clamp, qui ne saurait que l'interdire.
 *
 * ═══════════════════ LES DEUX POLARITÉS ═══════════════════
 *
 * Un banc qui ne montrerait que « ça bute » validerait un clamp posé à 1. Il y
 * a donc, systématiquement, le cas jumeau : « et sous la butée, le zoom obéit »
 * (leçon n°117).
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance. */
const SEMIS = '?seed=1'
/** `RATIO_MAX` de `main.ts`. Gravé ici pour que le banc échoue si quelqu'un le
 * change sans le dire — et le cas qui le lit NOMME les deux valeurs. */
const RATIO_MAX = 1e11
/** ⚠️ `MAX_ZOOM` a été RETIRÉE de `camera.ts` par T4 (§6.0 : aucune constante de
 * profondeur). La valeur reste ici pour ce qu'elle EXPLIQUE — les chiffres des
 * versions antérieures de ce banc, et le seuil au-dessus duquel les cas de
 * profondeur ont changé d'attendu. Aucun cas ne l'assert plus. */
const MAX_ZOOM_RETIREE = 1e15
const W = 1280
const H = 800
const CX = W / 2
const CY = H / 2

/* ─────────────────────────────── outillage ─────────────────────────────── */

const etat = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    return {
      tzoom: E.camera.tzoom,
      // L'ÉTAGE et le zoom LOCAL (T4) : depuis que la borne arithmétique est
      // retirée, ce qui borne le zoom n'est plus un plafond mais la bande
      // stable d'un étage — on ne peut donc plus le juger sur le seul total.
      zoomLocal: E.etageCam().zoomLocal,
      etage: E.etageCam().etage,
      plafond: E.camera.plafondZoom,
      butee: E.camera.buteeZoom,
      drawZooms: E.strokes.filter((s) => !s.deleted).map((s) => s.drawZoom),
      traits: E.strokes.filter((s) => !s.deleted).length,
    }
  })

/** Le toast — l'annonce que Reda VOIT, lue dans le DOM. */
const toastVu = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('toast')
    return { visible: el !== null && el.classList.contains('visible'), texte: el === null ? '' : (el.textContent ?? '') }
  })

/** Pousse le zoom vers le haut par crans directs, et rend l'état. `zoomAtDirect`
 * écrit la cible ET la pose rendue : on mesure le moteur, pas le lissage. */
async function monter(page, crans, f = 10) {
  for (let i = 0; i < crans; i++) {
    await page.evaluate(([x, y, k]) => window.__encre.camera.zoomAtDirect(x, y, k), [CX, CY, f])
  }
  await frame(page, 3)
  return etat(page)
}

/** Un trait, tracé au zoom courant — c'est lui qui porte le `drawZoom`. */
async function tracer(page, cdp) {
  await choisirOutil(page, 'pinceau')
  const pts = segment(CX - 300, CY, CX + 300, CY, 24, 0.8)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DE LA BUTÉE DE ZOOM — elle porte sur le RATIO, et elle s’annonce', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })

  try {
    /* ══ 0. PRÉMISSE — le plafond est bien dérivé du document ══ */
    await frame(page, 6)
    const depart = await etat(page)
    j.cas(
      'prémisse · le plafond est RATIO_MAX × le drawZoom le plus profond du document',
      `plafond = ${RATIO_MAX.toExponential(0)} × 1 sur un document tracé à ×1`,
      `plafond ${depart.plafond.toExponential(2)} · drawZooms ${JSON.stringify(depart.drawZooms)}`,
      depart.plafond === RATIO_MAX * Math.max(1, ...depart.drawZooms),
    )

    /* ══ 1. SOUS LA BUTÉE, LE ZOOM OBÉIT (la polarité qu'on oublie) ══ */
    const sous = await monter(page, 10) // ×10^10, sous 10^11
    j.cas(
      'sous la butée, le zoom obéit exactement',
      '10 crans de ×10 rendent 10^10, et la butée n’est pas signalée',
      `tzoom ${sous.tzoom.toExponential(3)} · butée ${sous.butee}`,
      Math.abs(Math.log10(sous.tzoom) - 10) < 1e-9 && sous.butee === false,
    )

    /* ══ 2. AU-DELÀ, LE ZOOM NE BOUGE PLUS ══ */
    const contre = await monter(page, 6) // on insiste très au-delà
    j.cas(
      'au-delà de la butée, le zoom ne bouge PLUS',
      `tzoom écrêté à ${RATIO_MAX.toExponential(0)}, quel que soit le nombre de crans`,
      `tzoom ${contre.tzoom.toExponential(3)} après 6 crans de plus · plafond ${contre.plafond.toExponential(2)}`,
      contre.tzoom === contre.plafond,
    )
    j.cas(
      'et la butée se DÉCLARE',
      '`camera.buteeZoom` vrai tant qu’on pousse contre',
      `butée ${contre.butee}`,
      contre.butee === true,
    )

    /* ══ 3. L'ANNONCE — la règle UX de Reda : jamais d'état muet ══ */
    const annonce = await toastVu(page)
    j.cas(
      'la butée est ANNONCÉE, et l’annonce dit l’échelle',
      'un toast VISIBLE mentionnant « zoom maximal » et une échelle',
      JSON.stringify(annonce),
      annonce.visible === true && /zoom maximal/i.test(annonce.texte) && /10\^|\d/.test(annonce.texte),
    )

    /* ══ 4. LA BUTÉE SUIT L'ENCRE — le cœur du sujet ══ */
    // On redescend, on trace au zoom courant, et le plafond doit s'ouvrir
    // d'autant : c'est ce qui distingue une butée de RATIO d'une butée de zoom.
    await recharger(page, { query: SEMIS })
    await frame(page, 6)
    const avantProfond = await etat(page)
    await monter(page, 6) // ×10^6
    await tracer(page, cdp)
    const apresProfond = await etat(page)
    j.cas(
      'prémisse · le trait a bien été posé à la profondeur voulue',
      'un trait de drawZoom 10^6 au document',
      `drawZooms ${JSON.stringify(apresProfond.drawZooms.map((z) => +z.toExponential(1)))}`,
      apresProfond.drawZooms.some((z) => Math.abs(Math.log10(z) - 6) < 1e-6),
    )
    j.cas(
      'la butée SUIT l’encre : tracer plus profond ouvre le zoom d’autant',
      `plafond ${RATIO_MAX.toExponential(0)} → ${(RATIO_MAX * 1e6).toExponential(0)} (RATIO_MAX × 10^6)`,
      `${avantProfond.plafond.toExponential(2)} → ${apresProfond.plafond.toExponential(2)}`,
      // LES DEUX BOUTS, et c'est le banc qui l'a exigé : la première écriture
      // n'assertait que l'arrivée, et elle est PASSÉE sur un plafond de départ
      // à `Infinity` — c'est-à-dire sur une butée qui n'existait pas.
      avantProfond.plafond === RATIO_MAX &&
        Math.abs(Math.log10(apresProfond.plafond) - Math.log10(RATIO_MAX * 1e6)) < 1e-9,
    )
    const tresProfond = await monter(page, 14)
    // ⚠️ CE CAS A ÉTÉ RÉÉCRIT PAR SA PROPRE MESURE. Il promettait 10^17 — le
    // plafond de RATIO. Mesuré 10^15 tant que `MAX_ZOOM` dominait. La butée
    // effective est la composition des deux, et c'est elle qu'on assert :
    // écrire l'autre chiffre aurait fait dire au banc ce que le moteur ne fait
    // pas (leçon n°116, prise sur le fait).
    /**
     * ⚠️ **CE CAS A CHANGÉ D'ATTENDU AVEC T4, ET C'EST LA SÉMANTIQUE ANNONCÉE.**
     * Il lisait `min(ratio, MAX_ZOOM)` et mesurait 10^15 : la borne arithmétique
     * dominait dès que l'encre dépassait ×10⁴, et le commentaire de tête de
     * cette lame l'écrivait déjà — « le jour où la phase 2 fera de `MAX_ZOOM` la
     * bande stable d'un étage au lieu d'un plafond de profondeur
     * (`docs/zoom-profond.md` §6.0), la sémantique de ratio jouera d'elle-même,
     * sans qu'une ligne d'ici ne bouge ». Ce jour est T4 : la butée EST le
     * plafond de ratio, et la lame tient enfin ce qu'elle promettait.
     */
    const attendu = RATIO_MAX * 1e6
    j.cas(
      'la butée EFFECTIVE EST le plafond de RATIO — la borne arithmétique a été retirée (T4)',
      `tzoom = ${RATIO_MAX.toExponential(0)} × 10^6 = ${attendu.toExponential(0)}`,
      `tzoom ${tresProfond.tzoom.toExponential(3)} · plafond de ratio ${tresProfond.plafond.toExponential(2)}`,
      tresProfond.tzoom === attendu,
    )
    j.cas(
      'et c’est BIEN le ratio qui mord — la seule butée qui reste',
      'la cible s’arrête EXACTEMENT au plafond du document, pas avant',
      `tzoom ${tresProfond.tzoom.toExponential(3)} · plafond ${tresProfond.plafond.toExponential(2)}`,
      tresProfond.tzoom === tresProfond.plafond,
    )

    /* ══ 5. LE PLAFOND NE SURVIT PAS AU DOCUMENT ══ */
    await recharger(page, { query: SEMIS })
    await frame(page, 8)
    const neuf = await etat(page)
    j.cas(
      'un document neuf repart de la butée d’usine',
      `plafond ${RATIO_MAX.toExponential(0)} sur un document tracé à ×1`,
      `plafond ${neuf.plafond.toExponential(2)}`,
      neuf.plafond === RATIO_MAX * Math.max(1, ...neuf.drawZooms),
    )

    /* ══ CONTRE-PREUVES ══ */

    // n°1 : SANS butée, l'oracle du zoom profond montre l'effondrement. On la
    // retire en écrivant `plafondZoom = Infinity` — la valeur d'usine de la
    // caméra, donc exactement le comportement d'avant cette lame — et on
    // mesure qu'on va alors BIEN au-delà. Si ce cas passait, c'est que la butée
    // ne bute sur rien.
    await page.evaluate(() => {
      window.__encre.camera.plafondZoom = Infinity
    })
    const sansButee = await monter(page, 16)
    j.cas(
      'contre-preuve n°1 · sans la butée, le zoom s’arrête quand même à RATIO_MAX',
      `tzoom ≤ ${RATIO_MAX.toExponential(0)} avec le plafond retiré (référence : ${MAX_ZOOM_RETIREE.toExponential(0)})`,
      `tzoom ${sansButee.tzoom.toExponential(3)} · butée ${sansButee.butee}`,
      sansButee.tzoom <= RATIO_MAX,
      { contrePreuve: true },
    )
    /**
     * ⚠️ **ET CE QUI PREND LE RELAIS N'EST PLUS UN PLAFOND, C'EST LA BANDE
     * STABLE D'UN ÉTAGE** (§6.0). Sans plafond de document, le zoom TOTAL n'est
     * plus borné du tout — mais le zoom LOCAL, lui, reste dans `[2⁻⁴, 2³²)`,
     * parce que la bascule passe la main à l'étage suivant au lieu de buter.
     * C'est la polarité positive du cas ci-dessus, et c'est la seule affirmation
     * qui reste vraie après T4.
     */
    j.cas(
      'sans plafond de document, c’est la BANDE STABLE de l’étage qui borne — plus une constante',
      'zoom local dans [2⁻⁴, 2³²) alors que le zoom total a dépassé 10^15',
      `tzoom ${sansButee.tzoom.toExponential(3)} · zoomLocal ${sansButee.zoomLocal.toExponential(3)} · etage ${sansButee.etage}`,
      sansButee.tzoom > 1e15 && sansButee.zoomLocal < 2 ** 32 && sansButee.zoomLocal >= 2 ** -4,
    )

    // n°2 : l'annonce sait-elle se taire ? Sur un document neuf, sans avoir
    // jamais poussé contre la butée, aucun toast de zoom ne doit exister — sans
    // ce cas, un build qui annoncerait la butée en permanence passerait le n°3.
    await recharger(page, { query: SEMIS })
    await frame(page, 8)
    await monter(page, 3)
    const silence = await toastVu(page)
    j.cas(
      'contre-preuve n°2 · la butée s’annonce même quand on ne la touche pas',
      'un toast « zoom maximal » après 3 crans anodins',
      JSON.stringify(silence),
      silence.visible === true && /zoom maximal/i.test(silence.texte),
      { contrePreuve: true },
    )

    j.cas(
      'aucune erreur de page',
      '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '),
      erreurs.length === 0,
    )
  } finally {
    await fermer()
  }
})
