/**
 * BANC DU GARDE TRANSVERSE — ce qui tient la frontière VISIBLE, mesuré au RENDU.
 *
 * ⚠️ CE BANC A CHANGÉ D'INSTRUMENT, ET C'EST TOUT SON PROPOS. Sa version T4
 * encadrait le seuil par l'ARC du ruban : deux fentes, 12 px « refusée » et
 * 14 px « passante », de part et d'autre d'un rayon couvrant de 13,10. Les deux
 * cas passaient au vert et ne prouvaient RIEN — la garde adverse a mesuré
 * l'encre RENDUE et trouvé que les fentes de 11 à 26 px laissent toutes
 * EXACTEMENT la même image. Le seuil tombait au milieu d'un palier.
 *
 * L'instrument est donc l'ENCRE RENDUE, jamais l'arc : jouer le lasso,
 * matérialiser et supprimer le morceau (`#btn-sel-suppr`), compter les pixels
 * d'encre dans une fenêtre avant et après, et garder l'EMPREINTE de la forme
 * obtenue pour pouvoir dire « la même image » sans conserver l'image.
 *
 * ═══════════ CE QUE LE BANC AFFIRME, ET DANS QUEL ORDRE ═══════════
 *
 * 1. la frontière visible réelle est tenue par `mordLaLargeur`, EN AMONT : sous
 *    11 px de fente aucun ruban n'est construit, l'anneau reste VIDE et le geste
 *    est MUET ; à 11 px la découpe retire 230 px rendus. Il n'y a pas
 *    d'intervalle entre les deux à récupérer par un second critère ;
 * 2. de 11 à 26 px, l'image d'arrivée est la MÊME (même empreinte) : c'est le
 *    PALIER, et il interdit à quiconque de poser là un seuil sur l'arc ;
 * 3. l'instrument n'est pas saturé — à 60 px la mesure repart ;
 * 4. une vraie demi-largeur passe, y compris en VIRAGE SERRÉ ;
 * 5. l'anneau a TOURNÉ, et toutes ses décisions valent `visible: true`. Ce n'est
 *    pas un silence, c'est une mesure : ce garde ne refuse rien dans le domaine
 *    balayé, et c'est écrit plutôt que supposé (`f9b7305`).
 *
 * SABOTAGE ATTENDU : ré-armer le critère d'arc (`arc > rayonCouvrant`) dans
 * `decoupeTransverseUtile`. Le cas du PALIER rougit alors, parce que la fente de
 * 11 px cesse de couper alors qu'elle rendait la même image que celle de 26.
 */

import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { recharger, choisirOutil, reglerTaille, verrouEpaisseur, etat, obstacle, contour } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance. */
const SEMIS = '?seed=1'
/** Le surligneur, à 40 : le trait épais du dossier T3, celui de Reda. */
const TAILLE = 40
/** Le trait témoin, horizontal — sa MÉDIANE est à y = 480. */
const TRAIT = [500, 480, 900, 480]
const MEDIANE_Y = 480
/** 24 points sur 400 px : le pas de médiane est donc de ~17 px, et c'est LUI qui
 * quantifie ce que la découpe retire. Le palier est une propriété de cet
 * échantillonnage, pas du seuil — le banc le dit avec son chiffre. */
const POINTS_TRAIT = 24

/**
 * LES FENTES. Une fente verticale qui mord le trait par le BAS depuis `FENTE_Y`
 * — donc SOUS la médiane, qui reste dehors. C'est ce qui rend le cas propre : le
 * chemin longitudinal ne peut pas reprendre la main (il exige une médiane à
 * cheval), et « rien ne s'est passé » n'a qu'une seule cause possible.
 */
const FENTE_Y = 481
/** La dernière fente que `mordLaLargeur` refuse — anneau vide, geste muet. */
const FENTE_MUETTE = 10
/** Les deux bouts du PALIER : elles doivent rendre la MÊME image. */
const PALIER_BAS = 11
const PALIER_HAUT = 26
/** Au-delà du palier, la mesure repart : la preuve que l'instrument voit. */
const FENTE_GRANDE = 60

/** Le lasso de la DEMI-LARGEUR — le cas de Reda, qui doit PASSER. */
const DEMI = [[400, 482], [1000, 482], [1000, 560], [400, 560], [400, 482]]

/** La fenêtre de comptage, en px écran, autour de la zone mordue. */
const FEN = { x0: 640, y0: 420, w: 200, h: 140 }

/* ─────────────────────────────── outillage ─────────────────────────────── */

const SORTIES = new URL('./sorties/', import.meta.url)
async function capture(page, nom) {
  const dossier = fileURLToPath(SORTIES)
  mkdirSync(dossier, { recursive: true })
  const chemin = `${dossier}${nom}.png`
  await page.screenshot({ path: chemin })
  return chemin
}

/**
 * L'ENCRE RENDUE dans une fenêtre, et l'EMPREINTE de sa forme.
 *
 * Le papier vient du DOCUMENT (`stack.background.color`), jamais d'une constante
 * de thème. L'empreinte est un FNV-1a sur la liste des pixels d'encre : deux
 * images de même empreinte sont la même image, et le banc peut donc dire « la
 * même » sans conserver deux captures.
 */
const ENCRE = ([f]) => {
  const E = window.__encre
  const app = E.app
  const Rect = app.screen.constructor
  const v = parseInt(String(E.stack.background.color).replace('#', ''), 16)
  const papier = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
  const out = app.renderer.extract.pixels({
    target: app.stage,
    frame: new Rect(f.x0, f.y0, f.w, f.h),
    resolution: 1,
  })
  const px = out.pixels
  const w = out.width
  const h = out.height
  let n = 0
  let sig = 2166136261
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4
      const a = px[o + 3] / 255
      let m = 0
      for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(px[o + c] * a + papier[c] * (1 - a) - papier[c]))
      // Le seuil 8 est celui de l'oracle du zoom : au-dessus du bruit de
      // rastérisation, très en dessous de l'encre pleine.
      if (m >= 8) { n++; sig ^= x; sig = Math.imul(sig, 16777619); sig ^= y; sig = Math.imul(sig, 16777619) }
    }
  }
  return { encre: n, empreinte: (sig >>> 0).toString(16) }
}

/**
 * L'anneau du garde, TOLÉRANT À SON ABSENCE — il n'existe pas avant cette
 * tranche, et un `TypeError` remplacerait la mesure par une exception muette.
 */
const garde = (page) =>
  page.evaluate(() =>
    typeof window.__encre.decoupeGardeTransverse === 'function'
      ? window.__encre.decoupeGardeTransverse()
      : [{ sondeAbsente: true }],
  )
const toastVu = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('toast')
    return { visible: el !== null && el.classList.contains('visible'), texte: el === null ? '' : (el.textContent ?? '') }
  })

/** La scène : un trait épais au surligneur, puis l'outil de sélection. */
async function planter(page, cdp, trait = TRAIT, nPts = POINTS_TRAIT) {
  await recharger(page, { query: SEMIS })
  await choisirOutil(page, 'surligneur')
  const taille = await reglerTaille(page, TAILLE)
  const verrou = await verrouEpaisseur(page, false)
  const pts = Array.isArray(trait[0])
    ? trait
    : segment(trait[0], trait[1], trait[2], trait[3], nPts, 0.9)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
  await choisirOutil(page, 'selection')
  return { ...(await etat(page)), tailleReglee: taille, verrouRegle: verrou }
}

/**
 * UN LASSO, PUIS LA SUPPRESSION DU MORCEAU — et tout ce que ça a produit.
 *
 * La suppression est ce qui rend la découpe VISIBLE à l'instrument : un morceau
 * matérialisé et laissé en place rend la même image que le trait entier. C'est
 * l'écart AVANT − APRÈS qui dit ce que la découpe vaut à l'œil.
 */
async function coupeEtSupprime(page, cdp, poly) {
  const avant = await page.evaluate(ENCRE, [FEN])
  const pts = contour(poly, 14)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le lasso ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 8)
  const anneau = await garde(page)
  const apresLasso = await etat(page)
  const toast = await toastVu(page)
  const clic = await page.evaluate(() => {
    const b = document.getElementById('btn-sel-suppr')
    if (b === null) return 'absent'
    if (b.getBoundingClientRect().width === 0) return 'invisible'
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse' }))
    b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'mouse' }))
    b.click()
    return 'ok'
  })
  await frame(page, 8)
  const apres = await page.evaluate(ENCRE, [FEN])
  return {
    anneau,
    sondeAbsente: anneau.some((d) => d.sondeAbsente === true),
    decisions: anneau.filter((d) => d.sondeAbsente !== true),
    enAttente: apresLasso.enAttente,
    toast,
    clic,
    retiree: avant.encre - apres.encre,
    empreinte: apres.empreinte,
  }
}

/** Une FENTE verticale de `w` px, mordant le trait par le bas depuis FENTE_Y. */
const fente = (w) => [
  [700, FENTE_Y],
  [700 + w, FENTE_Y],
  [700 + w, 620],
  [700, 620],
  [700, FENTE_Y],
]

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU GARDE TRANSVERSE — la frontière visible, mesurée au RENDU', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
  const tombe = async (nom) => `capture : ${await capture(page, nom)}`

  try {
    /* ══ 1. LA PRÉMISSE ══ */
    {
      const dep = await planter(page, cdp)
      j.cas(
        'prémisse · un trait épais au surligneur, verrou d’épaisseur ÉTEINT',
        `taille ${TAILLE}, verrou false, 2 traits, aucune découpe en attente`,
        `taille ${dep.tailleReglee} · verrou ${dep.verrouRegle} · traits ${dep.traits} · attente ${dep.enAttente}`,
        dep.tailleReglee === TAILLE && dep.verrouRegle === false && dep.traits === 2 && dep.enAttente === 0,
      )
    }

    /* ══ 2. LA FRONTIÈRE RÉELLE : mordLaLargeur, et son silence ══ */
    let muette = null
    {
      await planter(page, cdp)
      muette = await coupeEtSupprime(page, cdp, fente(FENTE_MUETTE))
      j.cas(
        `la fente de ${FENTE_MUETTE} px ne coupe RIEN, et le garde n’a même pas tourné`,
        'aucune découpe en attente, ET aucune décision à l’anneau (mordLaLargeur refuse en amont)',
        `attente ${muette.enAttente} · décisions ${muette.decisions.length} · bouton ${muette.clic}`,
        muette.enAttente === 0 && muette.decisions.length === 0,
      )
      j.cas(
        `…et ce refus-là est MUET`,
        'aucun toast : un lasso qui rate sa cible ne doit rien annoncer',
        `toast ${muette.toast.visible ? `« ${muette.toast.texte} »` : 'aucun'}`,
        muette.toast.visible === false,
      )
    }

    /* ══ 3. LE PALIER — le cas qui interdit tout seuil sur l’arc ══ */
    let bas = null
    let haut = null
    let grande = null
    {
      await planter(page, cdp)
      bas = await coupeEtSupprime(page, cdp, fente(PALIER_BAS))
      j.cas(
        `la fente de ${PALIER_BAS} px, elle, COUPE — et retire de l’encre pour de bon`,
        'une découpe en attente, et la suppression retire au moins 100 px rendus',
        `attente ${bas.enAttente} · retirée ${bas.retiree} px · bouton ${bas.clic}`,
        bas.enAttente === 1 && bas.retiree >= 100,
      )
      await planter(page, cdp)
      haut = await coupeEtSupprime(page, cdp, fente(PALIER_HAUT))
      j.cas(
        `LE PALIER : de ${PALIER_BAS} à ${PALIER_HAUT} px, l’image d’arrivée est LA MÊME`,
        'même encre retirée ET même empreinte de forme — donc aucun critère ne peut les séparer',
        `${PALIER_BAS} px → ${bas.retiree} px, empreinte ${bas.empreinte} · ${PALIER_HAUT} px → ${haut.retiree} px, empreinte ${haut.empreinte}`,
        bas.retiree === haut.retiree && bas.empreinte === haut.empreinte,
      )
    }

    /* ══ 4. L’INSTRUMENT N’EST PAS SATURÉ ══ */
    {
      await planter(page, cdp)
      grande = await coupeEtSupprime(page, cdp, fente(FENTE_GRANDE))
      j.cas(
        `au-delà du palier, la mesure REPART (${FENTE_GRANDE} px)`,
        'strictement plus d’encre retirée qu’au palier, et une autre empreinte',
        `${FENTE_GRANDE} px → ${grande.retiree} px (palier ${bas.retiree}) · empreinte ${grande.empreinte}`,
        grande.retiree > bas.retiree && grande.empreinte !== bas.empreinte,
      )
    }

    /* ══ 5. LA POLARITÉ : une vraie demi-largeur passe ══ */
    {
      await planter(page, cdp)
      const demi = await coupeEtSupprime(page, cdp, DEMI)
      j.cas(
        'une vraie DEMI-LARGEUR passe, et retire beaucoup',
        'une découpe en attente, et au moins 5× l’encre du palier',
        `attente ${demi.enAttente} · retirée ${demi.retiree} px (palier ${bas.retiree})`,
        demi.enAttente === 1 && demi.retiree >= 5 * bas.retiree,
      )
    }

    /* ══ 6. LA DEMI-LARGEUR EN VIRAGE SERRÉ (le parqué n°4 de la garde) ══ */
    {
      // Un « V » franc : deux branches à 90°, donc un virage que la médiane
      // prend d’un coup. C’est la géométrie où les sections transverses se
      // chevauchent le plus, et elle n’avait jamais été mesurée.
      const V = [
        ...segment(560, 400, 700, 540, 14, 0.9),
        ...segment(700, 540, 840, 400, 14, 0.9),
      ]
      await planter(page, cdp, V)
      // Un lasso qui longe l’INTÉRIEUR du V et lui prend sa demi-largeur.
      const demiV = await coupeEtSupprime(page, cdp, [
        [560, 430], [700, 570], [840, 430], [840, 620], [560, 620], [560, 430],
      ])
      j.cas(
        'la demi-largeur passe AUSSI dans un VIRAGE SERRÉ (V à 90°)',
        'une découpe en attente, et la suppression retire au moins 100 px rendus',
        `attente ${demiV.enAttente} · retirée ${demiV.retiree} px · décisions ${demiV.decisions.length}`,
        demiV.enAttente === 1 && demiV.retiree >= 100,
      )
    }

    /* ══ 7. L’ANNEAU A TOURNÉ, ET IL NE REFUSE RIEN — dit tel quel ══ */
    {
      j.cas(
        'le garde a TOURNÉ sur les fentes qui coupent',
        'au moins 2 décisions à l’anneau (le pris et le reste), et la sonde existe',
        `décisions ${bas.decisions.length} · sondeAbsente ${bas.sondeAbsente}`,
        bas.sondeAbsente === false && bas.decisions.length >= 2,
      )
      const tous = [...bas.decisions, ...haut.decisions, ...grande.decisions]
      j.cas(
        '…et AUCUNE de ses décisions n’est un refus — c’est une mesure, pas un silence',
        'toutes les décisions valent visible:true (le garde ne refuse rien dans ce domaine)',
        `${tous.filter((d) => d.visible).length}/${tous.length} visibles · largeurs ${tous.map((d) => d.largeurPx).join(', ')}`,
        tous.length > 0 && tous.every((d) => d.visible === true),
      )
    }

    /* ══ CONTRE-PREUVES ══ */
    j.cas(
      'le garde n’a tranché AUCUNE décision réelle',
      'l’anneau est vide ou la sonde est absente sur la fente qui coupe',
      `décisions ${bas.decisions.length} · sondeAbsente ${bas.sondeAbsente}`,
      bas.sondeAbsente === true || bas.decisions.length === 0,
      { contrePreuve: true },
    )
    j.cas(
      'la fente du palier et la GRANDE fente rendent la même image',
      'sinon l’instrument ne voit rien et le palier ne prouve rien',
      `${bas.empreinte} vs ${grande.empreinte} (${bas.retiree} vs ${grande.retiree} px)`,
      bas.empreinte === grande.empreinte,
      { contrePreuve: true },
    )
    j.cas(
      'la fente MUETTE coupe elle aussi',
      'sinon la frontière de mordLaLargeur n’existe pas',
      `attente ${muette.enAttente} · décisions ${muette.decisions.length}`,
      muette.enAttente === 1,
      { contrePreuve: true },
    )

    j.cas('aucune erreur de page', '0 pageerror', String(erreurs.length), erreurs.length === 0)
    if (erreurs.length > 0) j.note(await tombe('garde-transverse-erreurs'))
  } finally {
    await fermer()
  }
})
