/**
 * BANC DU VERROU FACE À LA GOMME — un trait verrouillé SURVIT, un trait libre
 * MEURT, et les deux moitiés se mesurent séparément.
 *
 * ⚠️ CE QU'IL MESURE, et où il le lit. L'oracle est le DOCUMENT : l'ENSEMBLE
 * des ids vivants de `__encre.strokes` avant et après le passage de la gomme
 * (leçon n°103 — par ensembles, jamais par cardinaux). Aucun drapeau : ce que
 * Reda perd, ce sont des traits.
 *
 * ═══════════════════ POURQUOI DEUX MOITIÉS ═══════════════════
 *
 * « Le trait verrouillé survit » est vrai d'une gomme qui ne marche pas du tout
 * (leçon n°117 : deux polarités, deux cas). Chaque scène porte donc UN trait
 * verrouillé ET UN trait libre, exposés au MÊME coup de gomme, et le banc exige
 * les deux réponses : le premier reste, le second part. Une gomme cassée échoue
 * sur la seconde moitié ; une gomme sourde au verrou échoue sur la première.
 *
 * ═══════════════════ LES DEUX BRANCHES (leçon n°105) ═══════════════════
 *
 * `eraseAt` a deux portées — calque ACTIF (défaut) et TOUS les calques (T16a) —
 * et deux boucles distinctes. Le banc les joue toutes les deux : un correctif
 * posé dans une seule aurait laissé l'autre détruire.
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, cliquerBarreSelection, obstacle, recharger, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance. */
const SEMIS = '?seed=1'
const TRAITS_SEMIS = 1
const W = 1280
const H = 800
/** Les deux traits d'essai — bien séparés, pour qu'un coup de gomme sur l'un ne
 * touche jamais l'autre par recouvrement. */
const Y_VERROUILLE = 300
const Y_LIBRE = 460
const X0 = 350
const X1 = 950
/** Épaisseur, en px de dessin. Large : la visée n'est pas la variable mesurée. */
const EPAISSEUR = 14

/* ─────────────────────────────── outillage ─────────────────────────────── */

const doc = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    return {
      vivants: E.strokes.filter((s) => !s.deleted).map((s) => s.id),
      verrouilles: E.strokes.filter((s) => !s.deleted && s.locked === true).map((s) => s.id),
      calques: E.state().calques.map((l) => ({ id: l.id, name: l.name })),
    }
  })

/** Un trait horizontal au pinceau, à `y`. Rend l'id qu'il vient de créer. */
async function tracer(page, cdp, y) {
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, EPAISSEUR)
  const avant = (await doc(page)).vivants
  const pts = segment(X0, y, X1, y, 24, 0.85)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
  const apres = (await doc(page)).vivants
  const nes = apres.filter((i) => !avant.includes(i))
  if (nes.length !== 1) throw new Error(`prémisse : ${nes.length} trait(s) créé(s) au lieu d'un`)
  return nes[0]
}

/**
 * VERROUILLE le trait `id` par le CHEMIN RÉEL : on le sélectionne au lasso, on
 * clique « Verrouiller », on désélectionne. Poser `s.locked = true` à la main
 * prouverait un chemin que l'utilisateur n'a pas.
 */
async function verrouiller(page, cdp, y) {
  await choisirOutil(page, 'selection')
  const cadre = [
    [X0 - 40, y - 40],
    [X1 + 40, y - 40],
    [X1 + 40, y + 40],
    [X0 - 40, y + 40],
    [X0 - 40, y - 40],
  ]
  const pts = []
  for (let i = 0; i + 1 < cadre.length; i++) {
    const [ax, ay] = cadre[i]
    const [bx, by] = cadre[i + 1]
    for (let k = i === 0 ? 0 : 1; k <= 14; k++) {
      const u = k / 14
      pts.push([ax + (bx - ax) * u, ay + (by - ay) * u, 0.5])
    }
  }
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le lasso de verrouillage est bloqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 6)
  // Constat n°31 : « Verrouiller » vit dans le menu « Plus ⋯ » — le pilote
  // l'ouvre avant de cliquer, et refuse si le bouton reste invisible.
  await cliquerBarreSelection(page, 'btn-sel-verrouiller')
  await frame(page, 6)
}

/** UN PASSAGE DE GOMME AU TRAIT sur la ligne `y`. Le mode est posé par
 * l'appelant (`modeGomme`) : le remettre ici rouvrirait le popover à chaque
 * coup, et un popover ouvert COUVRE le canvas. */
async function gommer(page, cdp, y) {
  // ⚠️ NE PAS re-choisir l'outil s'il est déjà actif : `#btn-gomme` est un
  // BASCULE — re-taper l'outil actif OUVRE son popover (geste Procreate), et le
  // popover COUVRE le canvas. Mesuré : « (910, 300) : DIV couvre le canvas »,
  // et le banc accusait la gomme de ne pas mordre.
  if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') {
    await choisirOutil(page, 'gomme')
  }
  await reglerTaille(page, EPAISSEUR)
  const pts = segment(X0 + 40, y, X1 - 40, y, 30, 0.9)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`la gomme ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 6)
}

/**
 * UN APPUI RÉEL sur un bouton de la sidebar de `tools.ts`.
 *
 * ⚠️ `tools.ts` câble ses boutons sur **`pointerdown`** (son helper `press`),
 * pas sur `click` : un `el.click()` de banc ne déclenche RIEN, et le banc
 * mesure alors l'état qu'il n'a pas posé. Mesuré — la portée restait « actif »
 * pendant que le cas croyait l'avoir armée à « tous ».
 */
const appuyer = (page, libelle) =>
  page.evaluate((lib) => {
    const btns = [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === lib)
    const btn = btns.find((b) => b.offsetParent !== null) ?? btns[0]
    if (btn === undefined) return false
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true }))
    return true
  }, libelle)

/**
 * OUVRE (ou referme) le popover de réglages de la gomme — c'est là que vivent
 * les boutons « Pixel »/« Trait » et « Calque actif »/« Tous les calques ».
 * Geste Procreate : re-taper l'outil ACTIF ouvre sa bibliothèque.
 */
async function popoverGomme(page, ouvert) {
  const estOuvert = () => page.evaluate(() => {
    const el = document.getElementById('brosses')
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
  for (let i = 0; i < 3 && (await estOuvert()) !== ouvert; i++) {
    await page.evaluate(() => {
      document
        .getElementById('btn-gomme')
        ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true }))
    })
    await page.waitForTimeout(140)
  }
  await frame(page, 2)
  return estOuvert()
}

/**
 * LE MODE DE GOMME — « Trait » (vectorielle, celle qui passe par `eraseAt`) ou
 * « Pixel » (le défaut, qui pose un trait `erase` et ne consulte aucun verrou).
 *
 * ⚠️ Sans ce réglage, le banc mesurait la gomme PIXEL : elle ne supprime rien,
 * elle AJOUTE des traits d'effacement — le cas « le trait libre meurt » tombait
 * en rendant `vivants [0,1,2,3,4]`. La branche qu'on veut exercer n'était même
 * pas atteinte.
 */
async function modeGomme(page, mode) {
  await popoverGomme(page, true)
  // TG : le bandeau du panneau écrit « Trait entier » ; l'arbre d'avant, « Trait ».
  if (mode === 'stroke') {
    if (!(await appuyer(page, 'Trait entier'))) await appuyer(page, 'Trait')
  } else await appuyer(page, 'Pixel')
  await page.waitForTimeout(120)
  const lu = await page.evaluate(() => window.__encre.tools.eraserMode)
  await popoverGomme(page, false)
  return lu
}

/**
 * LA PORTÉE de la gomme, par SON VRAI BOUTON. Les deux boutons « Calque actif »
 * / « Tous les calques » sont construits par `tools.ts` (`eraserScopeRow`) et
 * n'ont pas d'`id` : on les retrouve par leur libellé, dans la rangée de
 * réglages, et on CLIQUE. Régler `tools` en direct prouverait un chemin que
 * l'utilisateur n'a pas (préambule de `pilote.mjs`).
 *
 * ⚠️ Ils ne sont dans le DOM que sous la GOMME (`eraserScopeRow.style.display`),
 * d'où le `choisirOutil` préalable côté appelant. Rend l'état LU sur le bouton,
 * jamais celui qu'on croit avoir posé.
 */
async function reglerPorteeGomme(page, tous) {
  await popoverGomme(page, true)
  /**
   * TG : la portée est descendue au Studio, section Gomme — le résumé du
   * panneau (`#bib-studio-gomme`, « Calque actif · … › ») y mène, on y clique
   * le bouton VISIBLE, et « Terminé » referme (le Studio a fermé le panneau).
   */
  const auStudio = await page.evaluate(() => document.getElementById('bib-gomme-bandeau') !== null)
  if (auStudio) {
    await page.click('#bib-studio-gomme')
    await page.waitForTimeout(200)
    await page.click(`#studio-section-gomme button:text-is("${tous ? 'Tous les calques' : 'Calque actif'}")`)
    await page.waitForTimeout(120)
    const lu = await page.evaluate(() => (window.__encre.tools.eraserAllLayers === true ? 'tous' : 'actif'))
    await page.click('#studio-fermer')
    await page.waitForTimeout(150)
    return lu
  }
  await appuyer(page, tous ? 'Tous les calques' : 'Calque actif')
  await page.waitForTimeout(120)
  const lu = await page.evaluate(() => (window.__encre.tools.eraserAllLayers === true ? 'tous' : 'actif'))
  await popoverGomme(page, false)
  return lu
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU VERROU FACE À LA GOMME — le verrouillé survit, le libre meurt', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })

  try {
    /* ══ MOITIÉ 1 — PORTÉE « CALQUE ACTIF » (la branche par défaut) ══ */
    await frame(page, 6)
    const idV = await tracer(page, cdp, Y_VERROUILLE)
    const idL = await tracer(page, cdp, Y_LIBRE)
    await verrouiller(page, cdp, Y_VERROUILLE)
    if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') await choisirOutil(page, 'gomme')
    const mode1 = await modeGomme(page, 'stroke')
    const avant = await doc(page)

    j.cas(
      'prémisse · la gomme est en mode TRAIT (c’est elle qui passe par `eraseAt`)',
      '`tools.eraserMode` vaut « stroke »',
      `mode ${mode1}`,
      mode1 === 'stroke',
    )
    j.cas(
      'prémisse · un trait est VERROUILLÉ, l’autre est LIBRE, et les deux vivent',
      `2 traits + ${TRAITS_SEMIS} de semis, exactement 1 verrouillé`,
      `vivants ${JSON.stringify(avant.vivants)} · verrouillés ${JSON.stringify(avant.verrouilles)}`,
      avant.vivants.includes(idV) &&
        avant.vivants.includes(idL) &&
        avant.verrouilles.length === 1 &&
        avant.verrouilles[0] === idV,
    )

    // Le MÊME geste sur les deux lignes, dans la même passe : rien ne distingue
    // les deux coups de gomme sauf le trait qu'ils rencontrent.
    await gommer(page, cdp, Y_VERROUILLE)
    await gommer(page, cdp, Y_LIBRE)
    const apres = await doc(page)

    j.cas(
      'branche « calque actif » · le trait VERROUILLÉ survit au passage de la gomme',
      'son id est toujours vivant',
      `id ${idV} vivant : ${apres.vivants.includes(idV)} · vivants ${JSON.stringify(apres.vivants)}`,
      apres.vivants.includes(idV),
    )
    j.cas(
      'branche « calque actif » · le trait LIBRE, lui, MEURT',
      'son id a disparu des vivants',
      `id ${idL} vivant : ${apres.vivants.includes(idL)}`,
      !apres.vivants.includes(idL),
    )

    /* ══ MOITIÉ 2 — PORTÉE « TOUS LES CALQUES » (la seconde branche) ══ */
    await recharger(page, { query: SEMIS })
    await frame(page, 6)
    const idV2 = await tracer(page, cdp, Y_VERROUILLE)
    const idL2 = await tracer(page, cdp, Y_LIBRE)
    await verrouiller(page, cdp, Y_VERROUILLE)
    // les réglages de gomme n'existent dans le DOM que sous la gomme
    if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') await choisirOutil(page, 'gomme')
    const mode2 = await modeGomme(page, 'stroke')
    const portee = await reglerPorteeGomme(page, true)
    const avant2 = await doc(page)

    // ⚠️ GARDE DE PRÉMISSE : si la portée n'a pas pu être armée, la moitié 2
    // rejouerait la moitié 1 sans le dire — deux cas verts pour une seule
    // branche exercée, c'est-à-dire un banc qui se ment (leçon n°102).
    j.cas(
      'prémisse · la portée « tous les calques » est réellement ARMÉE, en mode TRAIT',
      'le contrôle de portée rend « tous » et le mode reste « stroke »',
      `portée ${portee} · mode ${mode2}`,
      portee === 'tous' && mode2 === 'stroke',
    )

    await gommer(page, cdp, Y_VERROUILLE)
    await gommer(page, cdp, Y_LIBRE)
    const apres2 = await doc(page)

    j.cas(
      'branche « tous les calques » · le trait VERROUILLÉ survit',
      'son id est toujours vivant',
      `id ${idV2} vivant : ${apres2.vivants.includes(idV2)} · vivants ${JSON.stringify(apres2.vivants)}`,
      apres2.vivants.includes(idV2),
    )
    j.cas(
      'branche « tous les calques » · le trait LIBRE meurt',
      'son id a disparu des vivants',
      `id ${idL2} vivant : ${apres2.vivants.includes(idL2)}`,
      !apres2.vivants.includes(idL2),
    )
    j.cas(
      'prémisse · les deux branches ont bien été exercées SÉPARÉMENT',
      'deux documents distincts, deux couples d’ids distincts',
      `moitié 1 : ${idV}/${idL} · moitié 2 : ${idV2}/${idL2}`,
      avant.vivants.length === avant2.vivants.length,
    )

    /* ══ CONTRE-PREUVES ══ */

    // n°1 : l'instrument sait-il voir une survie ? Le trait LIBRE meurt — si
    // « il survit » passait sur lui, la moitié « verrouillé » serait vraie par
    // construction et ne prouverait rien.
    j.cas(
      'contre-preuve n°1 · un trait NON verrouillé survit lui aussi à la gomme',
      `l’id ${idL} est encore vivant après le passage`,
      `vivant : ${apres.vivants.includes(idL)}`,
      apres.vivants.includes(idL),
      { contrePreuve: true },
    )

    // n°2 : le verrou tient-il par lui-même, ou parce que la gomme rate sa
    // cible ? On DÉVERROUILLE et on repasse : le trait doit alors mourir. Si ce
    // cas passait (le trait survit encore), c'est que la gomme ne l'atteignait
    // pas — et toute la moitié 1 mesurerait une visée ratée, pas un verrou.
    await recharger(page, { query: SEMIS })
    await frame(page, 6)
    const idT = await tracer(page, cdp, Y_VERROUILLE)
    await verrouiller(page, cdp, Y_VERROUILLE)
    if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') await choisirOutil(page, 'gomme')
    await modeGomme(page, 'stroke')
    // « Tout déverrouiller » vit dans la barre de SÉLECTION : il faut donc être
    // sous l'outil de sélection pour qu'il soit dans le DOM et cliquable.
    await choisirOutil(page, 'selection')
    await cliquerBarreSelection(page, 'btn-sel-deverrouiller')
    await frame(page, 6)
    const deverrouille = (await doc(page)).verrouilles.length === 0
    await gommer(page, cdp, Y_VERROUILLE)
    const apres3 = await doc(page)
    j.cas(
      'prémisse de la contre-preuve n°2 · le trait a bien été DÉVERROUILLÉ',
      'plus aucun trait verrouillé au document',
      `déverrouillé : ${deverrouille}`,
      deverrouille,
    )
    j.cas(
      'contre-preuve n°2 · une fois DÉVERROUILLÉ, le trait survit quand même',
      `l’id ${idT} est encore vivant après le même passage de gomme`,
      `vivant : ${apres3.vivants.includes(idT)}`,
      apres3.vivants.includes(idT),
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
