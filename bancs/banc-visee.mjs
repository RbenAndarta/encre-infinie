/**
 * BANC DE LA VISÉE (découpe T6) — on ne désigne plus un DEMI-ruban en cliquant
 * dans le papier à côté de lui.
 *
 * ═══ LE DÉFAUT, ET POURQUOI IL NE SE VOYAIT PAS ═══
 *
 * `strokeHitAt` — LA vérité de visée, partagée par le clic, les Ciseaux,
 * l'Automatic et les deux branches de la gomme au trait — ajoutait à la
 * tolérance du pointeur la demi-épaisseur **NOMINALE** de la brosse
 * (`brush.size / 2`). Sur un trait ordinaire c'est généreux mais défendable :
 * c'est le maximum que la brosse atteindra. Sur un MORCEAU de découpe
 * transverse, non : ses points portent leur rayon RÉEL (il est baké), qui peut
 * valoir moins de la moitié du nominal, pendant que `brush.size` reste celui du
 * PARENT — `bakedBrush` est un spread, il ne touche pas `size`.
 *
 * On désignait donc le morceau **en cliquant à côté de lui**, dans le papier.
 *
 * ═══ CE QUE LE BANC MESURE, ET AVEC QUOI ═══
 *
 * La FRONTIÈRE DE DÉSIGNATION : le plus grand écart, en px écran depuis la ligne
 * centrale du morceau, auquel un clic le sélectionne encore. Elle vaut
 * `CLICK_TOL_PX + rayon`, donc elle DIT quel rayon la visée a utilisé — c'est un
 * instrument qui lit le comportement, jamais le code.
 *
 * L'instrument est le GESTE RÉEL : un clic au canvas, et la sélection lue sur le
 * DOCUMENT (`state().selection`). Pas d'appel direct à `strokeHitAt` — une sonde
 * qui appellerait la fonction prouverait la fonction, pas le geste.
 *
 * MESURÉ, avant et après, en balayant la profondeur de morsure du lasso :
 *
 *   morsure     rayon RÉEL   nominal   frontière AVANT   frontière APRÈS
 *   y = 481       12,62       16,00          24 px            20 px
 *   y = 484       11,12       16,00          24 px            18 px
 *   y = 487        9,62       16,00          24 px            17 px
 *   y = 490        8,12       16,00          24 px            16 px
 *   y = 492        7,12       16,00          24 px            15 px
 *
 * **AVANT : 24 px partout, quelle que soit la finesse du morceau.** C'est la
 * signature du défaut — la frontière ne dépendait pas de ce qu'on visait. APRÈS
 * elle suit le rayon réel à moins d'un pixel de `8 + r`.
 *
 * ⚠️ ET LE TRAIT ORDINAIRE NE BOUGE PAS. C'est la moitié qui compte autant que
 * l'autre : le régime non baké garde son rayon nominal, donc sa frontière. Un
 * correctif qui resserrerait AUSSI la visée des traits ordinaires changerait le
 * ressenti de tous les clics du document, et ce n'est pas la tranche.
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { recharger, choisirOutil, reglerTaille, verrouEpaisseur, etat, obstacle, contour } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance. */
const SEMIS = '?seed=1'
/** Le PINCEAU (opaque) à 32 : la lame et le lasso épargnent le translucide. */
const TAILLE = 32
/** Le trait témoin, horizontal, médiane à y = 480. */
const TRAIT = [400, 480, 1000, 480]
/** La tolérance du clic, `CLICK_TOL_PX` de `main.ts`. Elle n'est PAS un réglage
 * de ce banc : elle est lue dans la frontière attendue, et si elle change, les
 * deux colonnes bougent ensemble. */
const CLIC_TOL = 8
/** La morsure la plus PROFONDE du balayage : c'est elle qui fait le morceau le
 * plus fin, donc l'écart le plus grand entre réel et nominal. */
const MORSURE = 492
/** Une morsure PEU profonde, pour prouver que la frontière SUIT le rayon au lieu
 * d'être une seconde constante. */
const MORSURE_LEGERE = 481
/**
 * L'ÉCART OÙ LE DÉFAUT VIT, en px depuis la ligne centrale du morceau.
 *
 * À `MORSURE`, le rayon réel vaut ~7,1 px : la frontière juste vaut donc ~15 px,
 * et l'ancienne valait 24. **22 px est dans le trou** — le clic y tombait sur du
 * papier et désignait quand même le morceau. C'est LE cas qui rougit sur le
 * build d'avant.
 */
const DY_A_COTE = 22
/** Un écart franchement DEDANS : le morceau doit s'y désigner dans les deux
 * mondes, sinon le banc prouverait seulement qu'on a cassé la visée. */
const DY_DEDANS = 4

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Les morceaux BAKÉS du document, avec leur rayon RÉEL et leur nominal, tous
 * deux en px ÉCRAN — c'est l'unité de la frontière qu'on mesure. */
const bakes = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const c = E.camera
    return E.strokes
      .filter((s) => !s.deleted && s.brush.bakedRadius === true)
      .map((s) => {
        const n = s.points.length / 3
        let rmax = 0
        for (let i = 0; i < n; i++) rmax = Math.max(rmax, s.points[i * 3 + 2])
        const mi = Math.floor(n / 2)
        const wx = s.originX + s.points[mi * 3] / s.drawZoom
        const wy = s.originY + s.points[mi * 3 + 1] / s.drawZoom
        return {
          id: s.id,
          reel: (rmax / s.drawZoom) * c.tzoom,
          nominal: ((s.brush.size * 0.5) / s.drawZoom) * c.tzoom,
          sx: c.worldToScreenX(wx, wy),
          sy: c.worldToScreenY(wx, wy),
        }
      })
  })

/** Le trait ORDINAIRE (non baké) le plus long, en px écran — le témoin de
 * neutralité. */
const ordinaire = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const c = E.camera
    const v = E.strokes.filter((s) => !s.deleted && s.brush.bakedRadius !== true)
    if (v.length === 0) return null
    const s = v.reduce((a, b) => (b.points.length > a.points.length ? b : a))
    const n = s.points.length / 3
    const mi = Math.floor(n / 2)
    const wx = s.originX + s.points[mi * 3] / s.drawZoom
    const wy = s.originY + s.points[mi * 3 + 1] / s.drawZoom
    return {
      id: s.id,
      nominal: ((s.brush.size * 0.5) / s.drawZoom) * c.tzoom,
      sx: c.worldToScreenX(wx, wy),
      sy: c.worldToScreenY(wx, wy),
    }
  })

/** Un CLIC au canvas, et ce que la sélection en dit. Rend `null` si le point est
 * couvert par de l'interface — un clic qui n'atteint pas le canvas mesurerait
 * l'absence d'un geste qu'on croit avoir fait. */
async function cliqueEtLit(page, cdp, x, y) {
  await page.keyboard.press('Escape')
  await frame(page, 3)
  /**
   * ⚠️ ET ON RÉAFFIRME L'OUTIL. Depuis la T7, un Échap qui n'a plus rien à
   * défaire QUITTE l'outil de sélection (la sortie que Reda réclamait,
   * arbitrage 2.2.3) : la deuxième visée de chaque balayage se faisait donc à la
   * BROSSE, et le clic posait un point au lieu de désigner — mesuré « sélection
   * false » puis cinq frontières à −1 px. Leçon n°145, rejouée. `choisirOutil`
   * vérifie l'état atteint avant de cliquer : l'outil resté ne peut pas être
   * refermé par cet appel (leçon n°83).
   */
  await choisirOutil(page, 'selection')
  await frame(page, 2)
  const el = await page.evaluate(
    ([a, b]) => {
      const e = document.elementFromPoint(a, b)
      return e === null ? 'null' : e.tagName + (e.id === '' ? '' : `#${e.id}`)
    },
    [x, y],
  )
  if (!el.startsWith('CANVAS')) return null
  await geste(cdp, [[x, y, 0.6], [x + 0.4, y, 0.6]], { type: 'pen' })
  await frame(page, 5)
  return (await etat(page)).selection > 0
}

/**
 * LA FRONTIÈRE DE DÉSIGNATION : le plus grand écart qui sélectionne encore.
 *
 * Balayée du centre vers l'extérieur, et on garde le DERNIER qui touche — pas le
 * premier qui rate. Les deux ne sont pas la même chose si la visée avait un trou,
 * et c'est justement ce qu'on ne veut pas supposer.
 */
async function frontiere(page, cdp, sx, sy) {
  let dernier = -1
  for (const dy of [0, 4, 8, 12, 14, 15, 16, 17, 18, 20, 22, 23, 24, 25, 26, 28]) {
    const r = await cliqueEtLit(page, cdp, sx, sy + dy)
    if (r === true) dernier = dy
  }
  return dernier
}

/** La scène : un trait épais, un lasso qui lui mord la largeur depuis `yLasso`,
 * puis le morceau GLISSÉ à l'écart (c'est le glissement qui le matérialise). */
async function scene(page, cdp, yLasso) {
  await recharger(page, { query: SEMIS })
  await choisirOutil(page, 'pinceau')
  const taille = await reglerTaille(page, TAILLE)
  const verrou = await verrouEpaisseur(page, false)
  const pts = segment(TRAIT[0], TRAIT[1], TRAIT[2], TRAIT[3], 24, 0.9)
  let g = await obstacle(page, pts)
  if (g !== null) throw new Error(`le trait ne va pas au canvas : ${g}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
  await choisirOutil(page, 'selection')
  const poly = [[380, yLasso], [1020, yLasso], [1020, 560], [380, 560], [380, yLasso]]
  const lp = contour(poly, 14)
  g = await obstacle(page, lp)
  if (g !== null) throw new Error(`le lasso ne va pas au canvas : ${g}`)
  await geste(cdp, lp, { type: 'pen' })
  await frame(page, 8)
  const apres = await etat(page)
  // Glisser VERS LE HAUT : la barre d'actions de sélection occupe le bas.
  const drag = segment(700, (yLasso + 494) / 2, 700, 300, 20, 0.7)
  g = await obstacle(page, drag)
  if (g !== null) throw new Error(`le glissement ne va pas au canvas : ${g}`)
  await geste(cdp, drag, { type: 'pen' })
  await frame(page, 10)
  await page.keyboard.press('Escape')
  await frame(page, 4)
  return { enAttente: apres.enAttente, taille, verrou }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DE LA VISÉE (T6) — un demi-ruban ne se désigne plus dans le vide', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })

  try {
    /* ══ 1. LA SCÈNE PROFONDE — le morceau le plus fin ══ */
    let cible = null
    let f492 = -1
    {
      const dep = await scene(page, cdp, MORSURE)
      j.cas(
        'prémisse · un trait épais et OPAQUE, verrou ÉTEINT, et le lasso a bien COUPÉ',
        `taille ${TAILLE}, verrou false, 1 découpe en attente`,
        `taille ${dep.taille} · verrou ${dep.verrou} · attente ${dep.enAttente}`,
        dep.taille === TAILLE && dep.verrou === false && dep.enAttente === 1,
      )
      const B = await bakes(page)
      cible = B.length === 0 ? null : B.reduce((a, b) => (b.sy < a.sy ? b : a))
      j.cas(
        'prémisse · le glissement a MATÉRIALISÉ des morceaux BAKÉS',
        'au moins 2 morceaux bakés au document',
        `${B.length} morceau(x) · ${B.map((b) => `id${b.id} r=${b.reel.toFixed(2)}`).join(' ')}`,
        B.length >= 2,
      )
      j.cas(
        'prémisse · et le morceau visé est bien PLUS FIN que le nominal de sa brosse',
        'rayon réel strictement inférieur au nominal — sinon il n’y a rien à corriger',
        cible === null ? 'aucun morceau' : `réel ${cible.reel.toFixed(2)} px < nominal ${cible.nominal.toFixed(2)} px (écart ${(cible.nominal - cible.reel).toFixed(2)})`,
        cible !== null && cible.reel < cible.nominal - 1,
      )
      if (cible === null) throw new Error('aucun morceau baké : la scène n’a pas produit ce qu’elle annonce')

      const dedans = await cliqueEtLit(page, cdp, cible.sx, cible.sy + DY_DEDANS)
      j.cas(
        'viser DANS le morceau le désigne',
        `un clic à ${DY_DEDANS} px de sa ligne centrale le sélectionne`,
        `sélection ${dedans === null ? 'point masqué' : dedans}`,
        dedans === true,
      )
      // ⚠️ LE CAS DE LA TRANCHE.
      const aCote = await cliqueEtLit(page, cdp, cible.sx, cible.sy + DY_A_COTE)
      j.cas(
        `viser À CÔTÉ (${DY_A_COTE} px) ne le désigne PLUS`,
        `hors de l’encre (rayon réel ${cible.reel.toFixed(2)} + tolérance ${CLIC_TOL} = ${(cible.reel + CLIC_TOL).toFixed(1)} px) : aucune sélection`,
        `sélection ${aCote === null ? 'point masqué' : aCote}`,
        aCote === false,
      )
      f492 = await frontiere(page, cdp, cible.sx, cible.sy)
      j.cas(
        'la frontière de désignation vaut la tolérance PLUS LE RAYON RÉEL',
        `frontière ≈ ${CLIC_TOL} + ${cible.reel.toFixed(2)} = ${(CLIC_TOL + cible.reel).toFixed(1)} px, à 2 px près`,
        `frontière mesurée ${f492} px (nominale ${(CLIC_TOL + cible.nominal).toFixed(1)} px)`,
        f492 >= 0 && Math.abs(f492 - (CLIC_TOL + cible.reel)) <= 2,
      )
    }

    /* ══ 2. LA SCÈNE LÉGÈRE — la frontière SUIT, elle n'est pas une constante ══ */
    {
      await scene(page, cdp, MORSURE_LEGERE)
      const B = await bakes(page)
      const c2 = B.length === 0 ? null : B.reduce((a, b) => (b.sy < a.sy ? b : a))
      const f481 = c2 === null ? -1 : await frontiere(page, cdp, c2.sx, c2.sy)
      j.cas(
        'une morsure LÉGÈRE donne un morceau plus épais, ET une frontière plus large',
        'rayon plus grand qu’à la morsure profonde, et frontière strictement plus grande',
        c2 === null ? 'aucun morceau' : `réel ${c2.reel.toFixed(2)} (contre ${cible.reel.toFixed(2)}) · frontière ${f481} px (contre ${f492} px)`,
        c2 !== null && c2.reel > cible.reel && f481 > f492,
      )
      // Sans ce cas, un build qui aurait remplacé une constante par une AUTRE
      // constante passerait le cas précédent (leçon n°117 : deux polarités).
      j.cas(
        '…et la frontière n’est donc pas une seconde constante',
        'les deux frontières diffèrent d’au moins 3 px',
        `${f481} vs ${f492} → écart ${f481 - f492} px`,
        f481 - f492 >= 3,
      )
    }

    /* ══ 3. LA NEUTRALITÉ — le trait ORDINAIRE ne bouge pas d'un pixel ══ */
    {
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await verrouEpaisseur(page, false)
      const pts = segment(TRAIT[0], TRAIT[1], TRAIT[2], TRAIT[3], 24, 0.9)
      const g = await obstacle(page, pts)
      if (g !== null) throw new Error(`le trait ne va pas au canvas : ${g}`)
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 4)
      await choisirOutil(page, 'selection')
      const o = await ordinaire(page)
      const fo = o === null ? -1 : await frontiere(page, cdp, o.sx, o.sy)
      j.cas(
        'un trait ORDINAIRE (non baké) garde sa visée NOMINALE — rien n’a bougé pour lui',
        `frontière ≈ ${CLIC_TOL} + demi-épaisseur nominale, à 2 px près`,
        o === null ? 'aucun trait ordinaire' : `frontière ${fo} px · attendue ${(CLIC_TOL + o.nominal).toFixed(1)} px (nominal ${o.nominal.toFixed(2)})`,
        o !== null && Math.abs(fo - (CLIC_TOL + o.nominal)) <= 2,
      )
    }

    /* ══ CONTRE-PREUVES ══ */
    j.cas(
      'contre-preuve n°1 · le morceau se désigne encore à 22 px, dans le papier',
      'un clic hors de son encre le sélectionne (c’est le défaut d’avant la tranche)',
      `frontière profonde mesurée ${f492} px`,
      f492 >= DY_A_COTE,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°2 · la frontière vaut la demi-épaisseur NOMINALE',
      `frontière ≈ ${CLIC_TOL} + ${cible.nominal.toFixed(2)} = ${(CLIC_TOL + cible.nominal).toFixed(1)} px`,
      `frontière mesurée ${f492} px`,
      Math.abs(f492 - (CLIC_TOL + cible.nominal)) <= 2,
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
