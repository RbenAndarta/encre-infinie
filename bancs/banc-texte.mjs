/**
 * BANC TEXTE — « la vectorisation est plus que médiocre » (constat n°18).
 *
 * Deux captures de Reda : à l'édition, « ONELOVE » est net, les angles du E, du
 * L et du V sont vifs. Une fois posé (9 traits), les angles s'arrondissent.
 * Cause tranchée : une lettre posée devient un `StrokeRec` ordinaire, donc elle
 * traverse `smoothCenterline`, le lissage conçu pour la main levée.
 *
 * L'oracle est dans `oracle-fonte.mjs`, avec la justification de ses deux
 * sources. Ce fichier-ci ne fait que poser le texte et poser les questions.
 *
 * ══════════════ LE DÉFAUT EST FERMÉ — LES DEUX MODES S'INVERSENT ══════════════
 *
 * Ce banc a d'abord été écrit VERT SUR UN DÉFAUT OUVERT : il assérait l'écart
 * de 9 px sous des noms qui le disaient (`N°18 OUVERT`), et un second jeu
 * d'attentes attendait sous `ENCRE_N18=corrige`. Le correctif est tombé
 * (`BrushOptions.exactCenterline`), donc **le défaut n'est plus le comportement
 * normal et le mode corrigé devient le DÉFAUT** :
 *
 *     npm run banc:texte              → le comportement ATTENDU : écart NUL
 *     ENCRE_N18=avant npm run banc:texte → les attentes d'AVANT le correctif
 *
 * Le second mode est conservé — c'est l'A/B du constat n°18, pas une porte de
 * CI : sur CETTE révision il est ROUGE, et c'est précisément ce qu'il prouve.
 * Il redevient vert sur une révision antérieure au correctif. Aucune assertion
 * n'a été réécrite pour la bascule : les deux jeux d'attentes existaient déjà.
 *
 * ══════════════════ LA MESURE EST AU BIT, PLUS SOUS TOLÉRANCE ══════════════════
 *
 * La première version lisait la ligne centrale dans l'export SVG, qui écrit ses
 * coordonnées à UNE décimale : elle plafonnait à « ≤ 0,15 px » et ne pouvait
 * pas prouver le « 0 EXACTEMENT » du constat. La sonde `__encre.centerline(id)`
 * existe désormais et rend les `Float64` du moteur ; les mesures passent par
 * elle. L'export SVG reste lu à côté, comme SECOND témoin — `centerlineFor` et
 * `tessellateStroke` portent la même passe en deux exemplaires (leçon n°66), et
 * les faire mesurer le même trait est la seule façon de voir qu'ils s'accordent.
 */

import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { recharger, choisirOutil, obstacle, etat } from './pilote.mjs'
import { appuyerTexte, ouvrirOngletActions } from './barre-pilote.mjs'
import {
  apparier,
  cheminsSvg,
  ecartMax,
  empreinte,
  ligneCentraleRendue,
  ligneCentraleSonde,
  verifierContreGpu,
} from './oracle-fonte.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** Le mot de la capture de Reda. */
const MOT = 'ONELOVE'
/** Ses contours : O(2) N(1) E(1) L(1) O(2) V(1) E(1). Vérifié contre la
 * composition avant toute mesure — c'est la garde de la leçon n°95. */
const CONTOURS = 9

/**
 * TAILLE DE POSE — 200, et ce chiffre est CHOISI, pas trouvé.
 *
 * Le dégât est proportionnel à la longueur des segments : l'arrondi vaut
 * `0,5 · d · sin(θ/2)` avec `d = min(l/2, 16)` (`CORNER_CLAMP`,
 * `tessellate.ts:112`). Sous ~64 px de corps, les fûts d'un E font moins de
 * 32 px et `d` retombe à `l/2` — l'écart mesuré tombe alors à ~2,5 px, en
 * dessous du seuil du constat, sans que le défaut ait changé de nature.
 * 200 place la mesure dans le régime que le constat décrit (segments ≥ 32 px),
 * qui est aussi celui d'un titre — l'usage où Reda l'a vu.
 *
 * Le chiffre est donc une CONDITION DE MESURE, pas un réglage à recopier
 * ailleurs. Les deux régimes sont relevés dans le rapport.
 */
const TAILLE = 200

/** Ce que le lissage coûtait aux angles droits, en px de dessin (mode `avant`). */
const ECART_DEFAUT_MIN = 5
/**
 * Ce que le correctif promet : **ZÉRO, au bit** — et non « sous tolérance ».
 *
 * Le court-circuit `exactCenterline` est une RECOPIE (`copyCenterline`) : la
 * ligne centrale sort telle qu'elle est entrée, il n'y a aucune arithmétique
 * pour introduire un epsilon. Un seuil non nul ici rendrait le banc complaisant
 * — il passerait aussi sur un lissage simplement adouci.
 */
const ECART_CORRIGE_MAX = 0
/**
 * Ce que les COURBES doivent garder dans les deux régimes : elles sont déjà
 * denses (l'aplatissement à `TOL_DESSIN` les échantillonne finement), donc le
 * lissage n'a presque rien à couper. Ce cas n'est pas décoratif — il prouve que
 * le défaut est aux ANGLES et pas partout, donc qu'un correctif qui ne toucherait
 * qu'aux courbes serait à côté.
 */
const ECART_COURBES_MAX = 0.15
/** Marge d'appariement chemin ↔ trait : le lissage RENTRE les angles, jamais de
 * plus que le pire écart attendu, et la boîte ne peut que rétrécir. */
const MARGE_APPARIEMENT = 12
/** Quantification du fichier SVG : 0,05 px par axe, deux fois sur `x`. */
const TOL_QUANTIF = 0.15
/**
 * Tolérance sonde ↔ sommets GPU. Elle n'absorbe qu'UNE chose : les positions du
 * GPU sont des `Float32`, la sonde des `Float64`. À ~500 px de coordonnée,
 * l'ulp du `Float32` vaut ~3·10⁻⁵ px ; 10⁻³ laisse trois ordres de marge et
 * reste 5 000 fois sous le plus petit écart que le lissage produisait.
 */
const TOL_GPU = 1e-3
/**
 * ZOOM du cas 10 — le point que PERSONNE n'avait exercé.
 *
 * Le constat AFFIRME que le LOD ne casse rien : les ancres du lissage ne
 * dépendent pas de `quality`, seul le nombre de `steps` en dépend, et le
 * court-circuit rend `m = n` quel que soit `detail`. C'est la seule affirmation
 * du correctif qui n'était pas instrumentée. ×20 est franc : `detail` passe de
 * 1 à 20, donc `quality` de 1 à √20 ≈ 4,47 — le zigzag témoin, lui, DOIT gagner
 * des sub-points, sinon c'est que le zoom n'est jamais arrivé au tessellateur.
 */
const ZOOM_CIBLE = 20

/** Le trait À MAIN LEVÉE de la contre-preuve — un zigzag à angles vifs, donc
 * le plus sensible qui soit au lissage. Dans une zone du canvas vérifiée libre
 * de tout élément d'interface. */
const ZIGZAG = [
  [520, 220], [580, 300], [640, 220], [700, 300], [760, 220], [820, 300], [880, 220],
]
/** Ce que le lissage lui prend aujourd'hui, et doit continuer de lui prendre. */
const ECART_MAIN_LEVEE_MIN = 0.5
/**
 * SON EMPREINTE, RELEVÉE AVANT LE CORRECTIF — la contre-preuve indispensable.
 *
 * Sans elle, un banc vert prouverait seulement qu'on a désactivé le lissage
 * PARTOUT. Cette somme de contrôle a été lue sur la révision d'AVANT
 * `exactCenterline` (elle était déjà notée au journal du banc) ; elle porte sur
 * la ligne centrale telle que l'export SVG l'écrit, à 0,001 px. C'est donc un
 * vrai avant/après, et le seul disponible : la sonde `centerline` fait partie
 * du diff du correctif, une empreinte de sonde n'aurait pas d'« avant ».
 */
const EMPREINTE_ZIGZAG = 'bebf0850'

/**
 * DÉCALAGE DU SABOTAGE (contre-preuve n°2), en px de dessin.
 *
 * La contre-preuve a dû CHANGER avec le correctif, et c'est le signe qu'elle
 * travaille : tant que le L était arrondi, « l'écart du L est-il nul ? » suffisait
 * à saborder l'oracle. Il EST nul désormais, et la question ne saborde plus rien.
 * On lui donne donc la vraie ligne centrale du L contre une source translatée :
 * s'il rend encore zéro, c'est qu'il ne mesure rien. 7 px, soit 1 750 fois la
 * tolérance d'aplatissement de la fonte et sous le pire écart du lissage.
 */
const DECALAGE_SABOTAGE = 7

/**
 * LE CORRECTIF EST LE COMPORTEMENT NORMAL — c'est le défaut du banc.
 *
 * `ENCRE_N18=avant` rejoue les attentes d'avant le correctif (rouge ici, vert
 * sur une révision antérieure). `ENCRE_N18=corrige` reste accepté : c'est le nom
 * sous lequel la tranche du correctif a rendu ce banc vert, et le casser ferait
 * mentir son rapport.
 */
const CORRIGE = process.env.ENCRE_N18 !== 'avant'

/* ─────────────────────────────── outillage ─────────────────────────────── */

const SORTIES = new URL('./sorties/', import.meta.url)

async function capture(page, nom) {
  // `fileURLToPath` et non `.pathname` : le dépôt vit dans un chemin à ESPACES.
  const dossier = fileURLToPath(SORTIES)
  mkdirSync(dossier, { recursive: true })
  const chemin = `${dossier}${nom}.png`
  await page.screenshot({ path: chemin })
  return chemin
}

/** Rend `null` si la prémisse tient, sinon la première divergence. */
function ecart(vu, attendu) {
  for (const [k, v] of Object.entries(attendu)) {
    if (vu[k] !== v) return `${k} = ${JSON.stringify(vu[k])} au lieu de ${JSON.stringify(v)}`
  }
  return null
}

/**
 * Un zigzag à main levée, au VRAI pointeur. Il sert de témoin : c'est le tracé
 * pour lequel `smoothCenterline` a été écrit, et que le correctif ne doit pas
 * toucher.
 */
async function tracerZigzag(page, cdp) {
  const pts = []
  for (let i = 0; i + 1 < ZIGZAG.length; i++) {
    const [x0, y0] = ZIGZAG[i]
    const [x1, y1] = ZIGZAG[i + 1]
    for (let k = i === 0 ? 0 : 1; k <= 10; k++) {
      const u = k / 10
      pts.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 0.5])
    }
  }
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`zigzag masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
}

/**
 * POSE LE BLOC et rend tout ce qu'il faut pour mesurer, en UNE évaluation.
 *
 * ENTORSE ASSUMÉE, et elle est nommée : le texte est piloté par `texteOps`, la
 * porte de banc que `texte.ts` expose, et non par des clics. C'est la seule
 * façon d'entrer un mot au clavier de façon déterministe, et ses fonctions
 * passent par les VRAIS gestionnaires (`texteOps.touche` fabrique un
 * `KeyboardEvent` et le donne à `surTouche`). Ce qui est MESURÉ, en revanche,
 * ne vient d'aucune porte de banc : `strokes[]` et l'export SVG sont des
 * chemins de production.
 */
async function poserLeMot(page) {
  return page.evaluate(
    async ([mot, taille]) => {
      const E = window.__encre
      await E.texteOps.pretes()
      E.texteOps.reset()
      E.texteOps.ouvrir(300, 500)
      E.texteOps.taille(taille)
      E.texteOps.taper(mot)
      const lect = E.texte()
      const c = lect.composition
      const avant = E.strokes.filter((s) => !s.deleted && !s.erase).map((s) => s.id)
      E.texteOps.poser()
      const vivants = E.strokes.filter((s) => !s.deleted && !s.erase)
      // MÊME TRI que `sourceVectorielle` (`order`, puis `id`) : c'est lui qui
      // décide de l'ordre des `<path>` dans le fichier.
      vivants.sort((a, b) => a.order - b.order || a.id - b.id)
      const poses = new Set(vivants.map((s) => s.id).filter((id) => !avant.includes(id)))
      return {
        police: lect.policeCourante,
        contours: c === null ? -1 : c.contours,
        glyphes: c === null ? -1 : c.glyphes,
        tailleReglee: lect.etat.taille,
        traits: vivants.map((s) => ({
          id: s.id,
          pose: poses.has(s.id),
          n: s.points.length / 3,
          pts: Array.from(s.points),
          // Les deux drapeaux du correctif : celui qui existe, et celui qui
          // n'existe pas encore (`undefined` aujourd'hui).
          bakedRadius: s.brush.bakedRadius === true,
          exactCenterline: s.brush.exactCenterline === true,
          gpu: E.tessGeo(s.id).pos,
          // LA SONDE — `centerlineFor(rec.points, tessOptionsFor(rec))`, donc
          // la ligne centrale du moteur en `Float64`, sans quantification.
          ligne: E.centerline(s.id),
        })),
        svg: E.svgTexte('tout', false),
      }
    },
    [MOT, TAILLE],
  )
}

/**
 * IDENTIFIE UNE LETTRE PAR SON NOMBRE DE SOMMETS, jamais par son rang.
 *
 * Le L de DejaVu Sans est le seul contour à 7 points, le E le seul à 13 (il y
 * en a deux, le mot en porte deux). Un rang codé en dur mesurerait le E sur le
 * contour du L le jour où la fonte ou le mot changent, en silence ; une
 * identification par la géométrie ÉCHOUE bruyamment. Les lettres droites ont un
 * nombre de sommets indépendant de la taille de pose (aucune courbe à aplatir),
 * ce qui rend ce repère stable — et c'est pour ça qu'on ne repère PAS les O
 * ainsi.
 */
function parSommets(traits, n) {
  return traits.filter((t) => t.pose && t.n === n)
}

/* ═══════════ CRÉATION IMMÉDIATE (UI § 5.1, tranche v1-texte) ═══════════ */
/**
 * « Ajouter du texte » crée TOUT DE SUITE une boîte au centre de la vue, mot
 * d'accueil « Texte » sélectionné ; les lettres-raccourcis vont au bloc ; Échap
 * / Terminé / ⌘Z font ce que le toast annonce ; une boîte vierge ne pose rien et
 * vient là où l'on clique ; A25 : « BOJA » posé par l'API tient sur une ligne.
 *
 * SA PROPRE PAGE, et c'est voulu : la première partie du banc change d'outil,
 * pose des traits et laisse des panneaux dans des états qu'elle documente ; ces
 * cas-ci partent d'une page neuve (leçon n°120). Les gestes passent par la VRAIE
 * porte (`#act-texte` cliqué nu, `page.keyboard`), jamais par `texteOps.ouvrir`,
 * sauf A27 qui doit tenir sur TOUT bloc et monte le sien comme `banc:ui-p0b`.
 *
 * `ENCRE_TEXTE_PARTIE=creation` ne joue que cette partie.
 */
async function creationImmediate(j) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
  const traits = () => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
  /** Les pas d'annulation empilés — la vérité « rien n'est entré dans l'historique ». */
  const pas = () => page.evaluate(() => window.__encre.history.done.length)
  const toast = () => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
  const pastille = () => page.evaluate(() => getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
  const lire = () => page.evaluate(() => {
    const E = window.__encre
    const l = E.texte()
    const c = l.composition
    const cam = E.camera
    const [cx, cy] = cam.screenToWorld(cam.viewW / 2, cam.viewH / 2)
    return {
      actif: l.actif,
      vierge: c?.vierge ?? null,
      texte: c?.texte ?? null,
      caret: c?.caret ?? null,
      panneau: document.getElementById('texte')?.classList.contains('ouvert') === true,
      actions: document.getElementById('actions')?.classList.contains('ouvert') === true,
      // Le CENTRE promis, dans la convention d'`ouvrirTexte` (ancre 'centre') :
      // milieu horizontal de la colonne, `by + corps/2` en vertical.
      dxCentre: c === null ? null : +(c.bx + c.bl / 2 - cx).toFixed(4),
      dyCentre: c === null ? null : +(c.by + l.etat.taille / 2 / c.zoomBase - cy).toFixed(4),
      outil: E.tools.tool,
    }
  })
  /** Un point d'écran de la boîte, dérivé du monde (leçon n°46) : `fx` en
   * fraction de la largeur, à mi-hauteur. */
  const pointBoite = (fx) => page.evaluate((f) => {
    const E = window.__encre
    const c = E.texte().composition
    if (c === null) return null
    const hD = Math.max(c.hauteur, E.texte().etat.taille)
    const wx = c.bx + c.bl * f
    const wy = c.by + hD / 2 / c.zoomBase
    return [E.camera.worldToScreenX(wx, wy), E.camera.worldToScreenY(wx, wy)]
  }, fx)
  const ajouter = async () => {
    await ouvrirOngletActions(page, 'ajouter')
    await page.click('#act-texte')
    await page.waitForTimeout(200)
    await frame(page, 2)
  }
  const OK_CENTRE = 0.01
  try {
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await page.evaluate(async () => {
      const E = window.__encre
      await E.texteOps.pretes()
      E.texteOps.reset()
    })
    const t0 = await traits()

    /* ── CI-1 · la porte CRÉE la boîte, vierge, au centre de la vue ── */
    await ajouter()
    const l1 = await lire()
    const toast1 = await toast()
    j.cas('CI-1 · « Ajouter du texte » crée TOUT DE SUITE une boîte « Texte » sélectionnée au centre de la vue',
      `panneau ouvert, Actions fermé, bloc vierge « Texte », centre à ≤ ${OK_CENTRE} u, document inchangé`,
      { ...l1, traits: [t0, await traits()] },
      l1.panneau && !l1.actions && l1.actif && l1.vierge === true && l1.texte === 'Texte' &&
        Math.abs(l1.dxCentre ?? 1) <= OK_CENTRE && Math.abs(l1.dyCentre ?? 1) <= OK_CENTRE && (await traits()) === t0)
    // Le texte du lead (garde, point 6) : il ne promet plus qu'Échap POSE — sur
    // une boîte vierge, Échap la retire et Terminé ne pose rien.
    j.cas('CI-1 · le toast de création : tapez · toucher le canevas DÉPLACE la boîte · Terminé pose en contours (⌘Z)',
      '« Tapez votre texte · touchez le canevas pour déplacer la boîte · Terminé le pose en contours (⌘Z le retire) »', `« ${toast1} »`,
      toast1 === 'Tapez votre texte · touchez le canevas pour déplacer la boîte · Terminé le pose en contours (⌘Z le retire)')

    /* ── CI-2 · les lettres-RACCOURCIS vont au bloc (et remplacent « Texte ») ── */
    const av2 = { pastille: await pastille(), outil: (await lire()).outil }
    for (const k of ['x', 'c', 'b']) await page.keyboard.press(k)
    await frame(page, 2)
    const l2 = await lire()
    const ap2 = {
      pastille: await pastille(),
      palette: await page.evaluate(() => document.getElementById('palette')?.classList.contains('ouvert') === true),
    }
    j.cas('CI-2 · x c b tapés dans la boîte neuve : « xcb » remplace « Texte », AUCUN raccourci',
      'texte « xcb » · plus vierge · pastille et outil inchangés · sélecteur fermé',
      { texte: l2.texte, vierge: l2.vierge, pastille: [av2.pastille, ap2.pastille], outil: [av2.outil, l2.outil], palette: ap2.palette },
      l2.texte === 'xcb' && l2.vierge === false && ap2.pastille === av2.pastille && l2.outil === av2.outil && !ap2.palette)

    /* ── CI-3 · ⌘Z refusé pendant la saisie, Échap POSE, un ⌘Z retire le bloc ── */
    await page.keyboard.press('Meta+z')
    await frame(page, 2)
    const l3a = await lire()
    const t3a = await traits()
    const toast3a = await toast()
    j.cas('CI-3a · ⌘Z pendant la saisie : refusé et DIT, le bloc vit, aucun trait défait',
      `bloc « xcb » vivant · ${t0} traits · toast « Terminez ou annulez… »`,
      { texte: l3a.texte, traits: t3a, toast: toast3a },
      l3a.texte === 'xcb' && t3a === t0 && /Terminez ou annulez/.test(toast3a))
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const l3b = await lire()
    const t3b = await traits()
    const toast3b = await toast()
    j.cas('CI-3b · Échap POSE le bloc tapé en traits (le toast le dit au passé)',
      'composition close · traits ajoutés · toast « Texte posé en contours … ⌘Z »',
      { actif: l3b.actif, traits: [t0, t3b], toast: toast3b },
      !l3b.actif && t3b > t0 && toast3b.startsWith('Texte posé') && /⌘Z/.test(toast3b))
    await page.evaluate(() => document.activeElement?.blur?.())
    await page.keyboard.press('Meta+z')
    await frame(page, 2)
    const t3c = await traits()
    j.cas('CI-3c · UN ⌘Z retire tout le bloc posé', `${t0} traits`, { avant: t3b, apres: t3c }, t3b > t0 && t3c === t0)

    /* ── CI-4 · Terminé pose aussi ── */
    if (await page.evaluate(() => document.getElementById('texte')?.classList.contains('ouvert') === true)) {
      await page.keyboard.press('Escape') // refermer le panneau resté armé
      await page.waitForTimeout(150)
    }
    await ajouter()
    for (const k of ['B', 'O']) await page.keyboard.press(k)
    await frame(page, 2)
    const pre4 = await lire()
    if (await page.locator('#tx-termine').isVisible()) await page.click('#tx-termine')
    await frame(page, 3)
    const l4 = await lire()
    const t4 = await traits()
    const toast4 = await toast()
    j.cas('CI-4 · « BO » tapé puis Terminé : posé en traits, panneau laissé ouvert',
      'prémisse « BO » · composition close · traits ajoutés · toast « Texte posé »',
      { avant: pre4.texte, actif: l4.actif, panneau: l4.panneau, traits: [t0, t4], toast: toast4 },
      pre4.texte === 'BO' && !l4.actif && l4.panneau && t4 > t0 && toast4.startsWith('Texte posé'))
    await page.evaluate(() => document.activeElement?.blur?.())
    await page.keyboard.press('Meta+z')
    await frame(page, 2)
    await page.keyboard.press('Escape') // refermer le panneau
    await page.waitForTimeout(150)
    const t4b = await traits()

    /* ── CI-5 · boîte VIERGE + Échap : rien posé, tout refermé en une touche ── */
    await ajouter()
    const pre5 = await lire()
    await page.keyboard.press('Escape')
    await frame(page, 2)
    const l5 = await lire()
    j.cas('CI-5 · boîte vierge puis Échap : retirée AVEC le panneau, rien posé',
      'prémisse vierge · composition close · panneau fermé · document inchangé',
      { vierge: pre5.vierge, actif: l5.actif, panneau: l5.panneau, traits: [t4b, await traits()] },
      pre5.vierge === true && !l5.actif && !l5.panneau && (await traits()) === t4b)

    /* ── CI-6 · boîte VIERGE + Terminé : rien posé, et c'est DIT ── */
    await ajouter()
    const pre6 = await lire()
    if (await page.locator('#tx-termine').isVisible()) await page.click('#tx-termine')
    await frame(page, 2)
    const l6 = await lire()
    const toast6 = await toast()
    j.cas('CI-6 · boîte vierge puis Terminé : rien posé, le toast le dit, panneau ouvert',
      'prémisse vierge · composition close · document inchangé · toast « Aucun texte tapé »',
      { vierge: pre6.vierge, actif: l6.actif, panneau: l6.panneau, traits: [t4b, await traits()], toast: toast6 },
      pre6.vierge === true && !l6.actif && l6.panneau && (await traits()) === t4b && /Aucun texte tapé/.test(toast6))
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)

    /* ── CI-7 · DEUX « Ajouter du texte » ne posent RIEN (plainte C.3) ; le
     *    second RECENTRE la boîte vierge, sans « Aucun texte tapé » (garde, pt 5) ── */
    await ajouter()
    const pre7 = await lire()
    await ajouter()
    const l7 = await lire()
    const t7 = await traits()
    const toast7 = await toast()
    j.cas('CI-7 · deux « Ajouter du texte » de suite : aucun trait posé, la boîte vierge est toujours là, au centre',
      'prémisse vierge au 1er · au 2e : vierge « Texte » au centre · document inchangé · pas de « Aucun texte tapé »',
      { vierge: [pre7.vierge, l7.vierge], actif: l7.actif, dx: l7.dxCentre, dy: l7.dyCentre, traits: [t4b, t7], toast: toast7 },
      pre7.vierge === true && l7.actif && l7.vierge === true && Math.abs(l7.dxCentre ?? 1) <= OK_CENTRE &&
        Math.abs(l7.dyCentre ?? 1) <= OK_CENTRE && t7 === t4b && !/Aucun texte tapé/.test(toast7))
    if (l7.actif) await page.keyboard.press('Escape') // vierge : retire la boîte ET le panneau
    await page.waitForTimeout(150)
    const l7b = await lire()
    if (l7b.panneau) {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
    }

    /* ── CI-8 · un posé HORS de la boîte vierge la DÉPLACE là ── */
    let ci8 = null
    await ajouter()
    const pre8 = await lire()
    const CIBLES = [[820, 620], [900, 640], [760, 680]]
    let cible = null
    for (const [x, y] of CIBLES) {
      if ((await obstacle(page, [[x, y, 0.5]])) === null) { cible = [x, y]; break }
    }
    if (cible === null || pre8.vierge !== true) {
      j.nonJoue('CI-8/CI-9 · déplacement et clic dans la boîte', `prémisse fausse : vierge ${pre8.vierge}, cible ${cible}`)
    } else {
      const monde = await page.evaluate(([x, y]) => window.__encre.camera.screenToWorld(x, y), cible)
      const pas8 = await pas()
      await geste(cdp, [[cible[0], cible[1], 0.5]])
      await frame(page, 2)
      const b8 = await page.evaluate(() => {
        const c = window.__encre.texte().composition
        return c === null ? null : { bx: c.bx, by: c.by, bl: c.bl, zoomBase: c.zoomBase, hauteur: c.hauteur, vierge: c.vierge, texte: c.texte, y0: c.lignesPos[0]?.y ?? null }
      })
      const d8 = b8 === null || b8.y0 === null ? null : {
        dxBord: +(b8.bx - monde[0]).toFixed(4),
        dyLigneBase: +(b8.by + b8.y0 / b8.zoomBase - monde[1]).toFixed(4),
      }
      j.cas(`CI-8 · un posé en (${cible[0]}, ${cible[1]}) hors de la boîte vierge l’y DÉPLACE (ancre ligne de base), toujours vierge`,
        'bord gauche et 1re ligne de base sur le point (≤ 0,01 u) · vierge « Texte » · aucun trait · aucun pas d’historique',
        { ...d8, vierge: b8?.vierge, texte: b8?.texte, traits: [t4b, await traits()], pas: [pas8, await pas()] },
        d8 !== null && Math.abs(d8.dxBord) <= 0.01 && Math.abs(d8.dyLigneBase) <= 0.01 &&
          b8.vierge === true && b8.texte === 'Texte' && (await traits()) === t4b && (await pas()) === pas8)
      ci8 = { traits: await traits(), t4b, pas: await pas(), pas8 }

      /* ── CI-9 · un clic DANS la boîte vierge la désélectionne, « Texte » reste ── */
      const p9 = await pointBoite(0.05)
      const ob9 = p9 === null ? 'aucune boîte' : await obstacle(page, [[p9[0], p9[1], 0.5]])
      if (ob9 !== null) {
        j.nonJoue('CI-9 · clic dans la boîte vierge', `point masqué : ${ob9}`)
      } else {
        await geste(cdp, [[p9[0], p9[1]]], { type: 'mouse' })
        await frame(page, 2)
        const l9 = await lire()
        j.cas('CI-9 · un clic sans glisser DANS la boîte vierge : le mot reste, désélectionné, curseur placé',
          'texte « Texte » · vierge faux · composition vivante · document inchangé',
          { texte: l9.texte, vierge: l9.vierge, caret: l9.caret, actif: l9.actif },
          l9.actif && l9.texte === 'Texte' && l9.vierge === false && (await traits()) === t4b)

        /* ── CI-13 · hors d'une boîte NON vierge : comportement INCHANGÉ — le
         *    posé POSE le bloc (le geste de validation du handbook), consommé :
         *    aucun trait de pinceau, un seul pas d'historique, un ⌘Z le retire. ── */
        const AUTRES = [[300, 650], [250, 700], [1100, 300]]
        let c13 = null
        for (const [x, y] of AUTRES) {
          if ((await obstacle(page, [[x, y, 0.5]])) === null) { c13 = [x, y]; break }
        }
        if (c13 === null || l9.vierge !== false) {
          j.nonJoue('CI-13 · clic hors boîte non vierge', `prémisse fausse : vierge ${l9.vierge}, cible ${c13}`)
        } else {
          const t13 = await traits()
          const pas13 = await pas()
          // Le nombre ATTENDU se lit sur la composition (contours prêts à poser),
          // jamais compté de tête : le « e » a une contreforme, « Texte » en fait 7.
          const contours13 = await page.evaluate(() => window.__encre.texte().composition?.contours ?? -1)
          await geste(cdp, [[c13[0], c13[1], 0.5]])
          await frame(page, 3)
          const l13 = await lire()
          const apres13 = { traits: await traits(), pas: await pas(), toast: await toast() }
          j.cas(`CI-13 · un posé en (${c13[0]}, ${c13[1]}) hors d’une boîte NON vierge « Texte » la POSE (comportement d’avant, inchangé)`,
            'composition close · exactement les contours annoncés posés, aucun trait de pinceau · +1 pas d’historique · toast « Texte posé »',
            { actif: l13.actif, contours: contours13, traits: [t13, apres13.traits], pas: [pas13, apres13.pas], toast: apres13.toast },
            !l13.actif && contours13 > 0 && apres13.traits === t13 + contours13 && apres13.pas === pas13 + 1 && apres13.toast.startsWith('Texte posé'))
          await page.evaluate(() => document.activeElement?.blur?.())
          await page.keyboard.press('Meta+z')
          await frame(page, 2)
          j.cas('CI-13 · … et un ⌘Z le retire entier', `${t13} traits · ${pas13} pas`,
            { traits: await traits(), pas: await pas() }, (await traits()) === t13 && (await pas()) === pas13)
        }
      }
    }
    await page.evaluate(() => window.__encre.texteOps.annuler())
    if (await page.evaluate(() => document.getElementById('texte')?.classList.contains('ouvert') === true)) {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
    }

    /* ── CI-12 · boîte vierge, panneau Texte REFERMÉ par un autre panneau : le
     *    posé sur la toile ne la promène pas, il la retire (rien posé, c'est dit). ── */
    await ajouter()
    const pre12 = await lire()
    await page.click('#btn-calques')
    await page.waitForTimeout(150)
    const panneau12 = await page.evaluate(() => document.getElementById('texte')?.classList.contains('ouvert') === true)
    const cible12 = [[900, 640], [820, 620], [760, 680]]
    let c12 = null
    for (const [x, y] of cible12) {
      if ((await obstacle(page, [[x, y, 0.5]])) === null) { c12 = [x, y]; break }
    }
    if (c12 === null || pre12.vierge !== true || panneau12) {
      j.nonJoue('CI-12 · boîte vierge, panneau refermé', `prémisse fausse : vierge ${pre12.vierge}, panneau Texte ${panneau12}, cible ${c12}`)
    } else {
      await geste(cdp, [[c12[0], c12[1], 0.5]])
      await frame(page, 2)
      const l12 = await lire()
      const toast12 = await toast()
      j.cas('CI-12 · boîte vierge, panneau Texte refermé (Calques ouvert) : le posé la RETIRE, sans trait ni déplacement',
        'composition close · document inchangé · toast « Aucun texte tapé »',
        { actif: l12.actif, traits: [t4b, await traits()], toast: toast12 },
        !l12.actif && (await traits()) === t4b && /Aucun texte tapé/.test(toast12))
    }
    await page.evaluate(() => window.__encre.texteOps.annuler())
    if (await page.evaluate(() => document.getElementById('calques')?.classList.contains('ouvert') === true)) {
      await page.click('#btn-calques')
      await page.waitForTimeout(150)
    }

    /* ── CI-10 · A27 : après un curseur du panneau, les lettres vont au bloc et
     *    un clic dans la boîte rend le clavier à la composition. Monté comme
     *    `banc:ui-p0b` (bloc « AB » au centre) : la règle tient sur TOUT bloc. ── */
    await appuyerTexte(page) // armer (le pilote retire la boîte vierge éventuelle)
    await page.waitForTimeout(150)
    const x10 = await page.evaluate(() => Math.round(document.getElementById('texte').getBoundingClientRect().right) + 120)
    await page.evaluate((px) => {
      const E = window.__encre
      const [wx, wy] = E.camera.screenToWorld(px, 420)
      E.texteOps.ouvrir(wx, wy)
      E.texteOps.taper('AB')
    }, x10)
    await frame(page, 2)
    await page.focus('#tx-taille')
    const focus10 = await page.evaluate(() => document.activeElement?.id ?? null)
    const pas10 = await pastille()
    await page.keyboard.press('x')
    await frame(page, 2)
    const l10a = await lire()
    const p10 = await pointBoite(0.5)
    const ob10 = p10 === null ? 'aucune boîte' : await obstacle(page, [[p10[0], p10[1], 0.5]])
    if (ob10 !== null) {
      j.nonJoue('CI-10 · A27', `point de la boîte masqué : ${ob10}`)
    } else {
      await geste(cdp, [[p10[0], p10[1]]], { type: 'mouse' })
      await frame(page, 2)
      const focusApres = await page.evaluate(() => document.activeElement?.id ?? null)
      const c0 = (await lire()).caret
      const taille0 = await page.evaluate(() => +document.getElementById('tx-taille').value)
      await page.keyboard.press('ArrowLeft')
      await frame(page, 1)
      const c1 = (await lire()).caret
      const taille1 = await page.evaluate(() => +document.getElementById('tx-taille').value)
      j.cas('CI-10 · A27 : curseur Taille focalisé → « x » va au bloc ; clic dans la boîte → ← bouge le curseur de TEXTE',
        'prémisse focus tx-taille · « ABx » · pastille inchangée · focus rendu · caret −1 · taille inchangée',
        { focusAvant: focus10, texte: l10a.texte, pastille: [pas10, await pastille()], focusApres, caret: [c0, c1], taille: [taille0, taille1] },
        focus10 === 'tx-taille' && l10a.texte === 'ABx' && (await pastille()) === pas10 &&
          focusApres !== 'tx-taille' && c0 !== null && c1 === c0 - 1 && taille1 === taille0)
    }
    await page.evaluate(() => window.__encre.texteOps.annuler())
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)

    /* ── CI-11 · A25 : « BOJA » posé par l'API SANS largeur tient sur UNE ligne ── */
    const t11 = await traits()
    const r11 = await page.evaluate(async () => {
      const r = await window.encre.appeler('dessin.texte', {
        cadre: { type: 'vue' }, x: 640, y: 300, texte: 'BOJA', taille: 64, couleur: '#202020',
      })
      if (!r.ok) return { ok: false, erreur: r.erreur }
      const ids = new Set(r.sortie.ids)
      const s = window.__encre.strokes.filter((t) => ids.has(t.id))
      let y0 = Infinity, y1 = -Infinity
      for (const t of s) { y0 = Math.min(y0, t.wy0); y1 = Math.max(y1, t.wy1) }
      const zoom = window.__encre.camera.zoom
      return { ok: true, n: s.length, hauteurEcran: +((y1 - y0) * zoom).toFixed(2) }
    })
    /**
     * LE SEUIL EST 1,5 CORPS, ET IL A ÉTÉ MESURÉ, PAS SUPPOSÉ : le J de DejaVu
     * DESCEND sous la ligne de base, si bien qu'une ligne de « BOJA » à 64 px fait
     * 82 px (sonde, −44 → +38) ; « BOJ / A » en fait 161 (le A de 52 à 117, une
     * interligne de ~75 px plus bas). Un premier seuil à 1 corps rendait la
     * ligne unique ROUGE à tort.
     */
    const SEUIL_UNE_LIGNE = 1.5 * 64
    j.cas('CI-11 · A25 : « BOJA » posé par l’API sans largeur tient sur UNE ligne',
      `hauteur du bloc < ${SEUIL_UNE_LIGNE} px à l’écran (une ligne, descendante du J comprise), 8 contours`,
      r11, r11.ok === true && r11.n === 8 && r11.hauteurEcran < SEUIL_UNE_LIGNE)
    if (r11.ok) {
      await page.evaluate(() => window.encre.appeler('historique.annuler'))
      await frame(page, 2)
    }
    j.note(`CI-11 : document ${t11} → ${await traits()} après l’annulation du « BOJA »`)


    /* ═══════ CORRECTIONS DE LA GARDE (G1-G7) — chacune rouge sur le témoin
     *         « avant-garde » (le diff d'avant ces corrections), verte après ═══════ */
    await choisirOutil(page, 'stylo')
    const fermerTout = async () => {
      await page.evaluate(() => { if (window.__encre.texte().actif) window.__encre.texteOps.annuler() })
      for (let k = 0; k < 3; k++) {
        const ouvert = await page.evaluate(() => [...document.querySelectorAll('.popover.ouvert')].length > 0)
        if (!ouvert) break
        await page.keyboard.press('Escape')
        await page.waitForTimeout(120)
      }
    }
    await fermerTout()

    /* G1 · A25 : la mesure voit les espaces de fin comme le repli */
    const poserApi = (texte) => page.evaluate(async (t) => {
      const r = await window.encre.appeler('dessin.texte', { cadre: { type: 'vue' }, x: 640, y: 300, texte: t, taille: 64, couleur: '#202020' })
      if (!r.ok) return { ok: false, erreur: r.erreur?.code ?? r.erreur }
      const lignes = window.__encre.texte().lignesPosees
      await window.encre.appeler('historique.annuler')
      return { ok: true, lignes, traits: r.sortie.ids.length }
    }, texte)
    for (const [texte, attendu, nom] of [
      ['HELLO WORLD ', 1, '« HELLO WORLD␣ »'],
      ['ligne1 \nligne2', 2, '« ligne1␣⏎ligne2 »'],
      ['BOJA ', 1, '« BOJA␣ »'],
    ]) {
      const r = await poserApi(texte)
      j.cas(`G1 · A25 : ${nom} posé par l’API sans largeur garde ses ${attendu} ligne(s) — l’espace de fin ne replie rien`,
        `${attendu} ligne(s) posée(s) (sonde lignesPosees)`, r, r.ok === true && r.lignes === attendu)
    }

    /* G2 · la touche morte « ^ » (Dead, position BracketLeft) ne sort pas de la boîte */
    const morte = async () => {
      // Vrai événement de clavier (CDP, `isTrusted`) : key 'Dead', code 'BracketLeft'.
      await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Dead', code: 'BracketLeft', windowsVirtualKeyCode: 219, nativeVirtualKeyCode: 33 })
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Dead', code: 'BracketLeft', windowsVirtualKeyCode: 219, nativeVirtualKeyCode: 33 })
    }
    await page.evaluate(() => {
      window.__sondeMorte = []
      window.addEventListener('keydown', (e) => { if (e.key === 'Dead') window.__sondeMorte.push(e.code) }, true)
    })
    const taille2a = (await etat(page)).taille
    await morte()
    await frame(page, 1)
    const taille2b = (await etat(page)).taille
    const vu2 = await page.evaluate(() => window.__sondeMorte.slice())
    j.cas('G2 · prémisse et non-régression : HORS boîte, la touche morte (BracketLeft) baisse toujours la taille',
      'keydown Dead/BracketLeft reçu · taille −5 %', { recu: vu2, taille: [taille2a, taille2b] },
      vu2.includes('BracketLeft') && taille2b < taille2a)
    await ajouter()
    for (const k of ['A', 'B']) await page.keyboard.press(k)
    const taille2c = (await etat(page)).taille
    await morte()
    await page.keyboard.press('e')
    await frame(page, 2)
    const l2g = await lire()
    const taille2d = (await etat(page)).taille
    j.cas('G2 · boîte ouverte : touche morte puis « e » → la taille de brosse NE BOUGE PAS, « e » va au bloc',
      'taille inchangée · texte « ABe »', { taille: [taille2c, taille2d], texte: l2g.texte },
      taille2d === taille2c && l2g.texte === 'ABe')
    j.note('G2 : le « ê » réellement COMPOSÉ par le système (touche morte puis e) n’est pas reproductible en headless — la frappe composée n’y existe pas ; seul « la morte ne fuit pas » est mesuré')
    await fermerTout()

    /* G3 · un posé dans la boîte vierge suivi d'un pointercancel / d'une perte de
     *      focus n'est PAS un clic : le mot reste sélectionné, Échap ne pose rien */
    for (const voie of ['blur', 'pointercancel']) {
      await ajouter()
      const p3 = await pointBoite(0.05)
      const t3 = await traits()
      if (p3 === null || (await obstacle(page, [[p3[0], p3[1], 0.5]])) !== null) {
        j.nonJoue(`G3 · ${voie}`, 'point de la boîte vierge introuvable ou masqué')
        await fermerTout()
        continue
      }
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p3[0], y: p3[1] })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p3[0], y: p3[1], button: 'left', clickCount: 1 })
      await frame(page, 1)
      const enGeste = await page.evaluate(() => window.__encre.texte().geste)
      await page.evaluate((v) => {
        if (v === 'blur') window.dispatchEvent(new Event('blur'))
        else window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, pointerType: 'mouse' }))
      }, voie)
      await frame(page, 1)
      const apres3 = await lire()
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p3[0], y: p3[1], button: 'left', clickCount: 1 })
      await frame(page, 1)
      await page.keyboard.press('Escape')
      await frame(page, 2)
      j.cas(`G3 · posé dans la boîte vierge puis ${voie} : pas un clic — toujours vierge, Échap ne pose rien`,
        'prémisse geste « boite » · vierge après la sortie · document inchangé après Échap',
        { geste: enGeste, vierge: apres3.vierge, traits: [t3, await traits()] },
        enGeste === 'boite' && apres3.vierge === true && (await traits()) === t3)
      await fermerTout()
    }

    /* G4 · changement d'OUTIL avec une boîte vierge : elle part ; Couleurs et
     *      Calques ouverts par-dessus : elle reste */
    await ajouter()
    await page.click('#btn-gomme')
    await page.waitForTimeout(150)
    const l4g = await lire()
    j.cas('G4 · boîte vierge puis bouton Gomme : la boîte est RETIRÉE (le raccourci suivant ne lui revient plus)',
      'outil eraser · composition close', { outil: l4g.outil, actif: l4g.actif }, l4g.outil === 'eraser' && !l4g.actif)
    await fermerTout()
    await choisirOutil(page, 'stylo')
    await fermerTout()
    for (const [bouton, nom] of [['#btn-couleur', 'Couleurs'], ['#btn-calques', 'Calques']]) {
      await ajouter()
      await page.click(bouton)
      await page.waitForTimeout(150)
      const l = await lire()
      j.cas(`G4 · boîte vierge puis ${nom} ouvert : la boîte RESTE (choisir sa teinte / son calque)`,
        'composition vivante et vierge', { actif: l.actif, vierge: l.vierge }, l.actif && l.vierge === true)
      await fermerTout()
    }

    /* G5 · « Ajouter du texte » sur une boîte vierge DÉPLACÉE la recentre */
    await ajouter()
    const c5 = [[820, 620], [900, 640], [760, 680]]
    let cible5 = null
    for (const [x, y] of c5) if ((await obstacle(page, [[x, y, 0.5]])) === null) { cible5 = [x, y]; break }
    if (cible5 === null) j.nonJoue('G5 · recentrage', 'aucune zone libre')
    else {
      await geste(cdp, [[cible5[0], cible5[1], 0.5]])
      await frame(page, 2)
      const deplacee = await lire()
      await ajouter()
      const l5g = await lire()
      const toast5 = await toast()
      j.cas('G5 · boîte vierge déplacée puis « Ajouter du texte » : elle revient AU CENTRE, vierge, sans « Aucun texte tapé »',
        'prémisse déplacée (dx ≠ 0) · puis centre à ≤ 0,01 u · vierge · toast de création',
        { avant: deplacee.dxCentre, apres: [l5g.dxCentre, l5g.dyCentre], vierge: l5g.vierge, toast: toast5 },
        Math.abs(deplacee.dxCentre ?? 0) > 1 && l5g.actif && l5g.vierge === true &&
          Math.abs(l5g.dxCentre ?? 1) <= OK_CENTRE && Math.abs(l5g.dyCentre ?? 1) <= OK_CENTRE && /^Tapez votre texte/.test(toast5))
    }
    await fermerTout()

    /* G7 · l'API ne bute plus sur une boîte VIERGE ; une boîte TAPÉE refuse toujours */
    await ajouter()
    const t7g = await traits()
    const r7 = await page.evaluate(async () => {
      const r = await window.encre.appeler('dessin.texte', { cadre: { type: 'vue' }, x: 300, y: 300, texte: 'OK', taille: 64, couleur: '#202020' })
      return { ok: r.ok, code: r.ok ? null : r.erreur?.code, actif: window.__encre.texte().actif, n: r.ok ? r.sortie.ids.length : 0 }
    })
    j.cas('G7 · boîte vierge ouverte : dessin.texte la retire en silence et POSE',
      'ok · traits ajoutés · plus de composition', { ...r7, traits: [t7g, await traits()] },
      r7.ok === true && r7.n > 0 && !r7.actif && (await traits()) === t7g + r7.n)
    if (r7.ok) await page.evaluate(() => window.encre.appeler('historique.annuler'))
    await fermerTout()
    await ajouter()
    await page.keyboard.press('Z')
    const r7b = await page.evaluate(async () => {
      const r = await window.encre.appeler('dessin.texte', { cadre: { type: 'vue' }, x: 300, y: 300, texte: 'OK', taille: 64, couleur: '#202020' })
      return { ok: r.ok, code: r.ok ? null : r.erreur?.code, texte: window.__encre.texte().composition?.texte ?? null }
    })
    j.cas('G7 · boîte TAPÉE (« Z ») : dessin.texte refuse toujours, la frappe est intacte',
      'refus · composition « Z » intacte', r7b, r7b.ok === false && r7b.texte === 'Z')
    await fermerTout()

    /* G8 · « refus ⇒ rien n'a changé » : calque actif VERROUILLÉ, boîte vierge
     *      ouverte, dessin.texte refuse ET la boîte vierge est toujours là (passe 2) */
    await ajouter()
    const pre8g = await lire()
    const r8 = await page.evaluate(async () => {
      const E = window.__encre
      const id = E.stack.activeId
      E.stack.setLocked(id, true)
      const t0 = E.strokes.filter((s) => !s.deleted).length
      const r = await window.encre.appeler('dessin.texte', { cadre: { type: 'vue' }, x: 300, y: 300, texte: 'OK', taille: 64, couleur: '#202020' })
      const c = E.texte().composition
      const t1 = E.strokes.filter((s) => !s.deleted).length
      E.stack.setLocked(id, false)
      return { ok: r.ok, code: r.ok ? null : r.erreur?.code, actif: E.texte().actif, vierge: c?.vierge ?? null, texte: c?.texte ?? null, traits: [t0, t1] }
    })
    await frame(page, 2)
    const l8g = await lire()
    // Le calque verrouillé est refusé EN AMONT par la façade (`calqueVise`,
    // commandes/dessin.ts) : `poserTexteApi` n'est pas appelé — vert sur le
    // témoin comme sur le diff, c'est une non-régression. Le refus INTERNE est G8b.
    j.cas('G8 · calque verrouillé + boîte vierge : dessin.texte REFUSE et la boîte vierge reste, au même endroit',
      'refus · composition vierge « Texte » · même centre · document inchangé',
      { ...r8, dx: [pre8g.dxCentre, l8g.dxCentre] },
      pre8g.vierge === true && r8.ok === false && r8.actif && r8.vierge === true && r8.texte === 'Texte' &&
        r8.traits[0] === r8.traits[1] && l8g.dxCentre === pre8g.dxCentre)
    await fermerTout()

    /* G8b · refus INTERNE à `poserTexteApi` (aucun contour posable : caractères
     *       absents de la fonte embarquée) — la boîte vierge doit revenir */
    await ajouter()
    const pre8b = await lire()
    const r8b = await page.evaluate(async () => {
      const E = window.__encre
      const t0 = E.strokes.filter((s) => !s.deleted).length
      const pas0 = E.history.done.length
      const r = await window.encre.appeler('dessin.texte', { cadre: { type: 'vue' }, x: 300, y: 300, texte: '日本', taille: 64, couleur: '#202020' })
      const c = E.texte().composition
      return { ok: r.ok, code: r.ok ? null : r.erreur?.code, vierge: c?.vierge ?? null, texte: c?.texte ?? null,
        traits: [t0, E.strokes.filter((s) => !s.deleted).length], pas: [pas0, E.history.done.length] }
    })
    await frame(page, 2)
    const l8b = await lire()
    j.cas('G8b · « 日本 » (absent de la fonte) + boîte vierge : dessin.texte REFUSE et la boîte vierge revient, intacte',
      'refus · composition vierge « Texte » au même centre · document et historique inchangés',
      { ...r8b, dx: [pre8b.dxCentre, l8b.dxCentre] },
      pre8b.vierge === true && r8b.ok === false && r8b.vierge === true && r8b.texte === 'Texte' &&
        r8b.traits[0] === r8b.traits[1] && r8b.pas[0] === r8b.pas[1] && l8b.dxCentre === pre8b.dxCentre && l8b.actif)
    await fermerTout()

    /* G9 · poignée de la boîte vierge TENUE : dessin.texte refuse, la boîte ne
     *      disparaît pas sous le doigt (passe 2) */
    await ajouter()
    const p9g = await pointBoite(1)
    const ob9g = p9g === null ? 'aucune boîte' : await obstacle(page, [[p9g[0], p9g[1], 0.5]])
    if (ob9g !== null) j.nonJoue('G9 · poignée tenue', `poignée droite masquée : ${ob9g}`)
    else {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p9g[0], y: p9g[1] })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p9g[0], y: p9g[1], button: 'left', clickCount: 1 })
      await frame(page, 1)
      const r9 = await page.evaluate(async () => {
        const E = window.__encre
        const prise = E.texte().geste
        const r = await window.encre.appeler('dessin.texte', { cadre: { type: 'vue' }, x: 300, y: 300, texte: 'OK', taille: 64, couleur: '#202020' })
        const c = E.texte().composition
        return { prise, ok: r.ok, code: r.ok ? null : r.erreur?.code, vierge: c?.vierge ?? null }
      })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p9g[0], y: p9g[1], button: 'left', clickCount: 1 })
      await frame(page, 1)
      j.cas('G9 · poignée de la boîte vierge tenue : dessin.texte refuse (verrou), la boîte reste vierge',
        'prémisse prise « droite » · refus verrou · composition vierge', r9,
        r9.prise === 'droite' && r9.ok === false && r9.code === 'verrou' && r9.vierge === true)
    }
    await fermerTout()

    /* ── CONTRE-PREUVES, chacune sur la mesure de SON cas (n°120) ── */
    j.cas('CP CI-7 · « deux Ajouter du texte posent “Texte” »', 'doit tomber : le document a gagné des traits',
      { t4b, t7 }, t7 > t4b, { contrePreuve: true })
    j.cas('CP CI-2 · « les lettres partent aux raccourcis »', 'doit tomber : pastille changée ou sélecteur ouvert',
      { pastille: [av2.pastille, ap2.pastille], palette: ap2.palette }, ap2.pastille !== av2.pastille || ap2.palette, { contrePreuve: true })
    j.cas('CP CI-8 · « le déplacement de la boîte vierge entre dans l’historique ou pose un trait »',
      'doit tomber : pas ou traits ont bougé au déplacement', ci8 ?? 'CI-8 non joué',
      ci8 !== null && (ci8.pas !== ci8.pas8 || ci8.traits !== ci8.t4b), { contrePreuve: true })
    j.cas('CP CI-11 · « l’oracle de hauteur accepte deux lignes »', 'doit tomber : « BOJ / A » mesuré (161 px) passerait le seuil',
      { seuil: SEUIL_UNE_LIGNE, deuxLignes: 161 }, 161 < SEUIL_UNE_LIGNE, { contrePreuve: true })

    j.cas('CI · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
  } finally {
    await fermer()
  }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer(
  `BANC TEXTE — contour de fonte vs lissage (constat n°18)${CORRIGE ? '' : ' [mode AVANT-CORRECTIF]'}`,
  async (j) => {
    if (process.env.ENCRE_TEXTE_PARTIE === 'creation') {
      await creationImmediate(j)
      return
    }
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
    const tombe = async (nom) => `capture : ${await capture(page, nom)}`

    /** Mesures partagées entre les cas et les contre-preuves. */
    let mainLevee = null
    let sabotage = null

    try {
      await recharger(page)
      await choisirOutil(page, 'stylo')
      await tracerZigzag(page, cdp)
      const d = await poserLeMot(page)

      /* ── 1. PRÉMISSE — on mesure bien les 9 contours du bloc, et rien d'autre ── */
      const poses = d.traits.filter((t) => t.pose)
      const prem = {
        police: d.police,
        contoursAnnonces: d.contours,
        glyphes: d.glyphes,
        traitsPoses: poses.length,
        taille: d.tailleReglee,
        cheminsSvg: cheminsSvg(d.svg).length,
        traitsDoc: d.traits.length,
      }
      const mauvais = ecart(prem, {
        police: 'DejaVuSans#0',
        contoursAnnonces: CONTOURS,
        glyphes: MOT.length,
        traitsPoses: CONTOURS,
        taille: TAILLE,
      })
      const chemins = cheminsSvg(d.svg)
      const ok1 = mauvais === null && chemins.length === d.traits.length
      j.cas(
        `1 · PRÉMISSE — ${CONTOURS} contours posés, ${CONTOURS} traits, autant de chemins que de traits`,
        `police DejaVuSans#0, ${CONTOURS} contours, ${MOT.length} glyphes, taille ${TAILLE}, chemins = traits`,
        mauvais === null ? prem : `PRÉMISSE FAUSSE — ${mauvais}`,
        ok1,
      )
      if (!ok1) {
        j.note(await tombe('texte-1-premisse'))
        j.note('les cas suivants mesureraient un chemin jamais emprunté — arrêt de la mesure')
        j.cas('2..8 · non joués', 'prémisse tenue', 'prémisse fausse', false)
      } else {
        /* ── 2. PRÉMISSE — l'appariement chemin ↔ trait se PROUVE ── */
        /**
         * DEUX LECTURES DE LA MÊME LIGNE CENTRALE, et elles ne font pas le même
         * travail. `rendus` vient de la SONDE (`__encre.centerline`) : c'est par
         * elle que passent toutes les MESURES, parce qu'elle rend les `Float64`
         * du moteur et permet d'exiger zéro au bit. `rendusSvg` vient de
         * l'export : il sert de SECOND témoin (leçon n°66, les deux jumeaux) et
         * porte l'empreinte historique du zigzag.
         */
        const rendus = d.traits.map((t) => ligneCentraleSonde(t.ligne))
        const rendusSvg = chemins.map(ligneCentraleRendue)
        const desappariés = []
        for (let i = 0; i < d.traits.length; i++) {
          const e = apparier(d.traits[i].pts, rendusSvg[i], MARGE_APPARIEMENT)
          if (e !== null) desappariés.push(`#${i} (id ${d.traits[i].id}) : ${e}`)
        }
        j.cas(
          '2 · PRÉMISSE — chaque chemin est apparié à SON trait',
          'aucune divergence de boîte englobante',
          desappariés.length === 0 ? `${d.traits.length} chemins appariés` : desappariés,
          desappariés.length === 0,
        )

        /* ── 3. PRÉMISSE — les points de la SONDE sont ceux que le GPU dessine ── */
        let absents = 0
        let pireGpu = 0
        for (let i = 0; i < d.traits.length; i++) {
          const v = verifierContreGpu(rendus[i], d.traits[i].gpu, TOL_GPU)
          absents += v.absents
          if (v.pire > pireGpu) pireGpu = v.pire
        }
        j.cas(
          '3 · PRÉMISSE — les points de la SONDE sont des sommets de la tessellation',
          `0 point absent, écart ≤ ${TOL_GPU} px (arrondi Float32 du GPU)`,
          { pointsAbsents: absents, pireEcart: pireGpu },
          absents === 0 && pireGpu <= TOL_GPU,
        )

        /* ── 3bis. PRÉMISSE — les DEUX jumeaux disent la même chose (leçon n°66) ── */
        /**
         * `centerlineFor` (la sonde, l'export SVG) et `tessellateStroke` (l'écran)
         * portent la MÊME passe de lissage en deux exemplaires, et le correctif
         * vient de toucher les deux. Le cas 3 prouve déjà sonde ↔ GPU ; celui-ci
         * ferme le triangle sonde ↔ FICHIER, dont la désynchronisation serait
         * silencieuse. Même compte de points ET mêmes coordonnées à la
         * quantification près.
         */
        const comptes = []
        let pireSvg = 0
        for (let i = 0; i < d.traits.length; i++) {
          if (rendus[i].length !== rendusSvg[i].length) {
            comptes.push(`#${i} : sonde ${rendus[i].length} vs SVG ${rendusSvg[i].length}`)
            continue
          }
          for (let k = 0; k < rendus[i].length; k++) {
            const e = Math.hypot(rendus[i][k][0] - rendusSvg[i][k][0], rendus[i][k][1] - rendusSvg[i][k][1])
            if (e > pireSvg) pireSvg = e
          }
        }
        j.cas(
          "3bis · PRÉMISSE — la sonde et l'export SVG s'accordent (leçon n°66)",
          `mêmes comptes de sub-points, écart ≤ ${TOL_QUANTIF} px (quantification du fichier)`,
          { desaccordsDeCompte: comptes, pireEcart: +pireSvg.toFixed(4) },
          comptes.length === 0 && pireSvg <= TOL_QUANTIF,
        )

        /* ── 4. GARDE DE PRÉMISSE — le drapeau AVANT toute mesure de zéro ── */
        /**
         * BLOQUANTE, et c'est tout son intérêt (leçon n°95) : mesurer un écart
         * nul sur des traits qui ne portent PAS `exactCenterline`, ce serait
         * mesurer zéro sur un chemin jamais emprunté — le défaut exact des
         * quatre bancs complaisants du projet. Les cas 5 à 11 ne se jouent donc
         * pas si cette garde tombe.
         */
        const avecDrapeau = poses.filter((t) => t.exactCenterline).length
        const avecBaked = poses.filter((t) => t.bakedRadius).length
        const ok4 = j.cas(
          CORRIGE ? '4 · GARDE — exactCenterline posé sur les 9 contours' : '4 · N°18 OUVERT — aucun drapeau de géométrie exacte',
          CORRIGE ? `exactCenterline = true sur ${CONTOURS}/${CONTOURS}` : `exactCenterline absent sur ${CONTOURS}/${CONTOURS}, bakedRadius présent sur ${CONTOURS}/${CONTOURS}`,
          { exactCenterline: avecDrapeau, bakedRadius: avecBaked, sur: poses.length },
          CORRIGE ? avecDrapeau === CONTOURS : avecDrapeau === 0 && avecBaked === CONTOURS,
        )

        if (CORRIGE && !ok4) {
          j.note('drapeau absent : mesurer 0 px ici prouverait un chemin jamais emprunté (leçon n°95)')
          j.cas('5..11 · non joués', 'garde de prémisse tenue', 'exactCenterline absent des traits posés', false)
        } else {
          /* ── 5 & 6. LA MESURE — le L, puis les deux E ── */
          const idx = new Map(d.traits.map((t, i) => [t.id, i]))
          const mesurer = (t) => ({ id: t.id, sommets: t.n, ...ecartMax(rendus[idx.get(t.id)], t.pts) })
          const L = parSommets(poses, 7).map(mesurer)
          const E = parSommets(poses, 13).map(mesurer)
          const N = parSommets(poses, 11).map(mesurer)
          const V = parSommets(poses, 8).map(mesurer)
          const courbes = poses.filter((t) => t.n > 100).map(mesurer)

          /** Le L sert deux fois : au cas 11 (découpe) et au sabotage de la CP2. */
          const leL = parSommets(poses, 7)[0]
          if (leL !== undefined) {
            const decalee = leL.pts.slice()
            for (let i = 0; i < decalee.length; i += 3) decalee[i] += DECALAGE_SABOTAGE
            sabotage = { decalage: DECALAGE_SABOTAGE, ...ecartMax(rendus[idx.get(leL.id)], decalee) }
          }

          /**
           * DEUX GRANDEURS, PAS UNE, dans le régime corrigé :
           *  - `brut` (l'écart NON arrondi) contre zéro — `max` est arrondi à 3
           *    décimales pour le journal, et afficherait `0` pour 0,0004 ;
           *  - `points === sommets` : le court-circuit rend `m = n`, alors que le
           *    lissage démultiplie (le L passe de 7 points à 44). Un écart nul
           *    obtenu avec 44 sub-points dirait qu'on a densifié, pas recopié.
           */
          const exact = (m) => m.brut <= ECART_CORRIGE_MAX && m.points === m.sommets
          const verdict = (liste, attendus) =>
            liste.length === attendus && liste.every((m) => (CORRIGE ? exact(m) : m.max >= ECART_DEFAUT_MIN))

          const okL = verdict(L, 1)
          j.cas(
            CORRIGE ? '5 · le L suit son contour AU BIT' : '5 · N°18 OUVERT — le L est arrondi',
            CORRIGE ? `1 contour à 7 sommets, écart = ${ECART_CORRIGE_MAX} px et 7 sub-points` : `1 contour à 7 sommets, écart ≥ ${ECART_DEFAUT_MIN} px`,
            L,
            okL,
          )
          if (!okL) j.note(await tombe('texte-5-L'))

          const okE = verdict(E, 2)
          j.cas(
            CORRIGE ? '6 · les deux E suivent leur contour AU BIT' : '6 · N°18 OUVERT — les deux E sont arrondis',
            CORRIGE ? `2 contours à 13 sommets, écart = ${ECART_CORRIGE_MAX} px et 13 sub-points` : `2 contours à 13 sommets, écart ≥ ${ECART_DEFAUT_MIN} px`,
            E,
            okE,
          )
          if (!okE) j.note(await tombe('texte-6-E'))

          j.note(`N (11 sommets) : ${JSON.stringify(N.map((m) => m.max))} — V (8 sommets) : ${JSON.stringify(V.map((m) => m.max))}`)

          /* ── 7. LES COURBES, elles, sont déjà fidèles — le défaut est aux ANGLES ── */
          const okC =
            courbes.length === 4 &&
            courbes.every((m) => m.max <= ECART_COURBES_MAX) &&
            (!CORRIGE || courbes.every(exact))
          j.cas(
            '7 · les contours COURBES (les deux O) restent fidèles',
            `4 contours denses, écart ≤ ${ECART_COURBES_MAX} px — le défaut est aux angles, pas partout`,
            courbes.map((m) => ({ id: m.id, sommets: m.sommets, max: m.max, subPoints: m.points })),
            okC,
          )

          /* ── 8. LE TRAIT À MAIN LEVÉE — son lissage doit RESTER, À L'IDENTIQUE ── */
          const zig = d.traits.find((t) => !t.pose && t.n > 10 && t.n < 200)
          if (zig === undefined) {
            j.cas('8 · le zigzag à main levée est lissé', `écart ≥ ${ECART_MAIN_LEVEE_MIN} px`, 'zigzag introuvable dans le document', false)
          } else {
            const m = ecartMax(rendus[idx.get(zig.id)], zig.pts)
            /**
             * L'EMPREINTE EST LUE SUR L'EXPORT SVG, et c'est délibéré : c'est la
             * seule des deux lectures qui ait un AVANT. `EMPREINTE_ZIGZAG` a été
             * relevée sur la révision d'avant le correctif ; la sonde, elle, fait
             * partie du diff du correctif, une empreinte de sonde n'aurait rien à
             * quoi se comparer.
             */
            const emp = empreinte(rendusSvg[idx.get(zig.id)])
            mainLevee = { id: zig.id, sommets: zig.n, subPoints: m.points, max: m.max, mediane: m.mediane, empreinte: emp }
            j.cas(
              "8 · le zigzag à MAIN LEVÉE est lissé À L'IDENTIQUE (le correctif ne le touche PAS)",
              `écart ≥ ${ECART_MAIN_LEVEE_MIN} px ET empreinte ${EMPREINTE_ZIGZAG}, relevée AVANT le correctif`,
              mainLevee,
              m.max >= ECART_MAIN_LEVEE_MIN && emp === EMPREINTE_ZIGZAG,
            )
          }

          /* ── 10. LE ZOOM — le LOD ne réveille pas le lissage ── */
          /**
           * Le seul point du constat qui n'était pas instrumenté. `tessOptionsFor`
           * pose `detail = camera.zoom / drawZoom`, dont `smoothCenterline` tire
           * `quality = min(20, √detail)` : à ×20, `quality` passe de 1 à ~4,47.
           * Le court-circuit ne lit ni l'un ni l'autre, donc `m = n` doit tenir.
           *
           * `zoomAtDirect` — le chemin du PINCEMENT — et non `zoomAt`, qui n'écrit
           * que la CIBLE et laisse le zoom rendu la rejoindre par un lissage de
           * ~90 ms : la mesure porterait sur un zoom en pleine course.
           */
          const zAtteint = await page.evaluate((z) => {
            const E = window.__encre
            E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, z / E.camera.zoom)
            return E.camera.zoom
          }, ZOOM_CIBLE)
          await frame(page, 3)
          const lignesZ = await page.evaluate(
            (ids) => ids.map((id) => window.__encre.centerline(id)),
            d.traits.map((t) => t.id),
          )
          const rendusZ = lignesZ.map(ligneCentraleSonde)
          const posesZ = poses.map((t) => ({ id: t.id, sommets: t.n, ...ecartMax(rendusZ[idx.get(t.id)], t.pts) }))
          /**
           * COMPLICITÉ DE LA MESURE : le zoom doit être ARRIVÉ au tessellateur.
           * Le témoin est le zigzag, dont la spline se raffine avec `quality`.
           * S'il ne gagne pas de sub-points, le cas ne prouve rien du LOD — il
           * prouve seulement qu'on a lu deux fois la même chose.
           */
          const subZig = zig === undefined ? [0, 0] : [rendus[idx.get(zig.id)].length, rendusZ[idx.get(zig.id)].length]
          const okZ =
            Math.abs(zAtteint - ZOOM_CIBLE) / ZOOM_CIBLE <= 1e-6 &&
            subZig[1] > subZig[0] &&
            posesZ.length === CONTOURS &&
            posesZ.every((m) => (CORRIGE ? exact(m) : m.max >= ECART_DEFAUT_MIN))
          j.cas(
            `10 · au zoom ×${ZOOM_CIBLE}, la ligne centrale ne bouge pas`,
            CORRIGE
              ? `zoom ×${ZOOM_CIBLE} atteint, zigzag densifié (témoin du LOD), écart des 9 = ${ECART_CORRIGE_MAX} px`
              : `zoom ×${ZOOM_CIBLE} atteint, zigzag densifié, écart des 9 ≥ ${ECART_DEFAUT_MIN} px`,
            { zoom: +zAtteint.toFixed(4), subPointsZigzag: subZig, pire: Math.max(...posesZ.map((m) => m.max)), sommets: posesZ.map((m) => m.points) },
            okZ,
          )
          // LE CAS RANGE CE QU'IL A SORTI : un zoom qui survit à son cas ferait
          // mesurer le cas 11 à ×20 sans que rien ne le dise (leçon n°49
          // appliquée au banc lui-même).
          await page.evaluate(() => {
            const E = window.__encre
            E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 1 / E.camera.zoom)
          })
          await frame(page, 2)

          /* ── 11. LE MORCEAU DÉCOUPÉ — l'avertissement de la leçon n°56, mesuré ── */
          /**
           * Le drapeau est PROPRE AU TEXTE, jamais dérivé de `bakedRadius` : tous
           * les morceaux découpés portent `bakedRadius`, et les dispenser du
           * lissage pour autant ferait diverger un morceau coupé de son parent
           * intact. Ce que ce cas exige est l'autre moitié du contrat — un morceau
           * de TEXTE, lui, hérite bien du drapeau (`bakedBrush` recopie la brosse)
           * et reste exact.
           */
          const coupe = leL === undefined ? null : await page.evaluate(
            ([id, k]) => {
              const E = window.__encre
              const r = E.split(id, k)
              if (r === null) return null
              return r.morceaux.map((mid) => {
                const s = E.strokes[mid]
                return {
                  id: mid,
                  n: s.points.length / 3,
                  pts: Array.from(s.points),
                  exactCenterline: s.brush.exactCenterline === true,
                  bakedRadius: s.brush.bakedRadius === true,
                  ligne: E.centerline(mid),
                }
              })
            },
            [leL.id, 3],
          )
          const morceaux = (coupe ?? []).map((mo) => ({
            id: mo.id,
            sommets: mo.n,
            exactCenterline: mo.exactCenterline,
            bakedRadius: mo.bakedRadius,
            ...ecartMax(ligneCentraleSonde(mo.ligne), mo.pts),
          }))
          const okM =
            morceaux.length >= 2 &&
            morceaux.every((mo) => mo.bakedRadius && mo.exactCenterline === CORRIGE) &&
            (!CORRIGE || morceaux.every(exact))
          j.cas(
            '11 · un morceau DÉCOUPÉ du L garde le drapeau et reste exact',
            CORRIGE
              ? `≥ 2 morceaux, exactCenterline = true sur chacun, écart = ${ECART_CORRIGE_MAX} px`
              : '≥ 2 morceaux, exactCenterline absent de chacun (le drapeau n’existe pas)',
            morceaux.map((mo) => ({ id: mo.id, sommets: mo.sommets, exact: mo.exactCenterline, max: mo.max, subPoints: mo.points })),
            okM,
          )
        }
      }

      /* ═══════════ A15 · l'annonce du CONTOUR, avant la pose ═══════════ */
      /**
       * L'ORACLE EST LE TEXTE QUE L'UTILISATEUR PEUT LIRE À CET INSTANT, donc le
       * `textContent` du nœud VISIBLE — pas la chaîne rendue par une fonction.
       * Une phrase juste écrite dans un panneau masqué ne prévient personne,
       * et c'est précisément le défaut que cette tranche corrige : le tester sur
       * la fonction et non sur le DOM le laisserait passer une seconde fois.
       *
       * `checkVisibility()` ET NON `getComputedStyle(el).display` — première
       * version de ce banc, et elle ne mesurait pas ce qu'elle annonçait :
       * `display` ne s'hérite pas, si bien qu'un `<p>` logé dans un popover
       * `display: none` résout toujours `block`. Or `#tx-note` est un enfant
       * direct de `#texte.popover` (`index.html:5019`), que seule la classe
       * `ouvert` affiche (`index.html:852` et `:863`) : l'oracle répondait
       * « visible » sur un panneau absent de l'écran, sa branche « note
       * MASQUÉE » était morte, et les cas ci-dessous auraient été verts sur le
       * défaut même que la tranche corrige. `checkVisibility()` remonte la
       * chaîne des ancêtres ; le repli `getClientRects()` couvre un moteur qui
       * ne l'implémenterait pas.
       */
      const noteLue = () => page.evaluate(() => {
        const n = document.getElementById('tx-note')
        const vide = document.getElementById('tx-vide')
        const corps = document.getElementById('tx-corps')
        const visible = (el) =>
          el !== null &&
          (typeof el.checkVisibility === 'function' ? el.checkVisibility() : el.getClientRects().length > 0)
        return {
          note: n === null ? null : n.textContent,
          noteVisible: visible(n),
          videVisible: visible(vide),
          corpsVisible: visible(corps),
          // La source de vérité du panneau, celle que `togglePopover` écrit.
          panneauOuvert: document.getElementById('texte')?.classList.contains('ouvert') === true,
        }
      })

      await page.evaluate(async () => {
        const E = window.__encre
        await E.texteOps.pretes()
        E.texteOps.annuler()
        E.texteOps.reset()
      })

      /* ═══════ C.3 · LE BLOC SE POSE LÀ OÙ L'ON CLIQUE (T10) ═══════ */
      /**
       * LE CONTRAT D'ENTRÉE A CHANGÉ, ET L'INSTRUMENT AVEC (leçon n°155).
       *
       * `#btn-texte` ouvrait le POPOVER *et* une composition au centre de la vue
       * d'un même appui ; c'est la plainte C.3 de Reda (« il le pose
       * automatiquement au milieu, on ne peut pas choisir où »). Il ARME
       * désormais : le panneau s'ouvre, le monde ne bouge pas, et c'est le posé
       * SUR LE CANEVAS qui décide du lieu. Le pilote fait donc les deux gestes —
       * et les cas ci-dessous prouvent chacun d'eux plutôt que de les supposer.
       *
       * ⚠️ Il n'existe AUCUN raccourci clavier `T` dans le projet (vérifié par
       * grep sur les huit `keydown`) : « taper deux fois sur T » désigne deux
       * appuis sur le bouton T de la barre, et c'est ce que le cas joue.
       */
      const traitsAuDepart = await page.evaluate(
        () => window.__encre.strokes.filter((s) => !s.deleted).length,
      )

      // ── (b) PREMIER appui sur T : le panneau s'ouvre, RIEN ne naît dans le monde.
      await appuyerTexte(page)
      await page.waitForTimeout(150)
      const tap1 = await page.evaluate(() => {
        const l = window.__encre.texte()
        return {
          arme: l.arme,
          actif: l.actif,
          panneau: document.getElementById('texte')?.classList.contains('ouvert') === true,
          traits: window.__encre.strokes.filter((s) => !s.deleted).length,
        }
      })
      j.cas(
        'C.3 · UN appui sur T ARME le mode — panneau ouvert, AUCUN bloc',
        'panneau ouvert, armé, composition close, document inchangé',
        { ...tap1, traitsAuDepart },
        tap1.panneau === true && tap1.arme === true && tap1.actif === false && tap1.traits === traitsAuDepart,
      )

      // ── (b) SECOND appui : il referme et DÉSARME. Toujours aucun bloc, aucun trait.
      await appuyerTexte(page)
      await page.waitForTimeout(150)
      const tap2 = await page.evaluate(() => {
        const l = window.__encre.texte()
        return {
          arme: l.arme,
          actif: l.actif,
          panneau: document.getElementById('texte')?.classList.contains('ouvert') === true,
          traits: window.__encre.strokes.filter((s) => !s.deleted).length,
        }
      })
      j.cas(
        'C.3 · DEUX appuis sur T ne posent RIEN (la plainte exacte de Reda)',
        'panneau refermé, désarmé, composition close, 0 trait ajouté',
        { ...tap2, traitsAuDepart, ajoutes: tap2.traits - traitsAuDepart },
        tap2.panneau === false && tap2.arme === false && tap2.actif === false && tap2.traits === traitsAuDepart,
      )

      // ── (a) LE POSÉ SUR LE CANEVAS décide du lieu. Zone vérifiée libre de tout
      //    élément d'interface, sinon le clic parlerait à un bouton (leçon n°95).
      const CIBLES = [[820, 520], [900, 600], [700, 320]]
      let cible = null
      for (const [x, y] of CIBLES) {
        if ((await obstacle(page, [[x, y, 0.5]])) === null) { cible = [x, y]; break }
      }
      if (cible === null) throw new Error('aucune zone de canvas libre pour poser le bloc')
      await appuyerTexte(page) // ré-armer (le second appui vient de désarmer)
      await page.waitForTimeout(150)
      const monde = await page.evaluate(
        ([x, y]) => {
          const cam = window.__encre.camera
          const [wx, wy] = cam.screenToWorld(x, y)
          const [cx, cy] = cam.screenToWorld(cam.viewW / 2, cam.viewH / 2)
          return { wx, wy, centreVue: [cx, cy] }
        },
        cible,
      )
      await geste(cdp, [[cible[0], cible[1], 0.5]])
      await frame(page, 2)
      // UNE lettre, pour que la mise en page ait une première ligne à situer :
      // un bloc vide n'a aucune ligne, donc aucune ligne de base à mesurer.
      await page.evaluate(() => window.__encre.texteOps.taper('A'))
      await frame(page, 2)
      /**
       * TOUT EST CAPTURÉ ICI, AU CAS VISÉ (leçon n°120) : les cas suivants
       * taperont dans ce même bloc et changeront sa mise en page. Une relecture
       * du monde à la fin du banc contesterait l'état d'un autre cas.
       */
      const pose = await page.evaluate(() => {
        const c = window.__encre.texte().composition
        if (c === null) return null
        return {
          bx: c.bx, by: c.by, bl: c.bl, zoomBase: c.zoomBase,
          hauteur: c.hauteur, premiereLigneY: c.lignesPos[0]?.y ?? null, premierX: c.premierX,
        }
      })
      const dedans =
        pose !== null &&
        monde.wx >= pose.bx && monde.wx <= pose.bx + pose.bl &&
        monde.wy >= pose.by && monde.wy <= pose.by + Math.max(pose.hauteur, 1) / pose.zoomBase
      j.cas(
        `C.3 · (a) un posé en (${cible[0]}, ${cible[1]}) ouvre une boîte QUI CONTIENT ce point`,
        'le point cliqué, en MONDE, est dans [bx, bx+bl] × [by, by+hauteur]',
        pose === null ? 'aucune composition ouverte' : { clic: [+monde.wx.toFixed(3), +monde.wy.toFixed(3)], ...pose },
        dedans,
      )
      /**
       * L'ANCRE EXACTE, et c'est elle le vrai sujet : « contenir le point » est
       * une assertion faible — la boîte fait 460 px de large, elle contiendrait
       * le point par accident. Ce qui est promis, c'est que le point cliqué EST
       * le début de la première ligne de base : son abscisse est le bord gauche
       * de la colonne (donc l'origine du premier glyphe en alignement à gauche)
       * et son ordonnée est la ligne de base de la première ligne.
       */
      const TOL_ANCRE = 0.01
      const ancre =
        pose === null || pose.premiereLigneY === null
          ? null
          : {
              dxGlyphe: +(pose.bx + pose.premierX / pose.zoomBase - monde.wx).toFixed(4),
              dyLigneBase: +(pose.by + pose.premiereLigneY / pose.zoomBase - monde.wy).toFixed(4),
            }
      j.cas(
        'C.3 · (a) le point cliqué EST le début de la première ligne de base',
        `écart ≤ ${TOL_ANCRE} u en x (origine du 1er glyphe) et en y (ligne de base)`,
        ancre ?? 'pas de ligne composée',
        ancre !== null && Math.abs(ancre.dxGlyphe) <= TOL_ANCRE && Math.abs(ancre.dyLigneBase) <= TOL_ANCRE,
      )

      // ── (c) + (d) la note et le compteur suivent la FRAPPE.
      await page.evaluate(() => {
        const E = window.__encre
        E.texteOps.touche('Backspace') // retirer le « A » du cas d'ancre
        E.texteOps.taper('abc')
      })
      await frame(page, 2)
      const frappe = await page.evaluate(() => ({
        note: document.getElementById('tx-note')?.textContent ?? '',
        compte: document.getElementById('tx-compte')?.textContent ?? '',
        compteVisible:
          typeof document.getElementById('tx-compte')?.checkVisibility === 'function'
            ? document.getElementById('tx-compte').checkVisibility()
            : (document.getElementById('tx-compte')?.getClientRects().length ?? 0) > 0,
        texte: window.__encre.texte().composition?.texte ?? null,
      }))
      j.cas(
        'C.3 · (c) après « abc » tapé, la lecture dit « 3 caractères »',
        'le compteur VISIBLE contient « 3 caractères »',
        { texte: frappe.texte, compte: frappe.compte, visible: frappe.compteVisible },
        frappe.texte === 'abc' && frappe.compteVisible === true && /3 caractères/.test(frappe.compte),
      )
      j.cas(
        'C.3 · (c) le compteur COURT du haut du panneau dit la même chose',
        '#tx-compte visible et = « 3 caractères · 1 ligne »',
        { compte: frappe.compte, visible: frappe.compteVisible },
        frappe.compteVisible === true && frappe.compte === '3 caractères · 1 ligne',
      )
      j.cas(
        'C.3 · (d) pendant la frappe, la phrase est au FUTUR',
        'la note annonce la pose future en contours',
        `« ${frappe.note.slice(0, 40)}… »`,
        /^(?:À poser|Se posera)\b/i.test(frappe.note) && /contours/i.test(frappe.note),
      )

      await page.evaluate(() => window.__encre.texteOps.taper('def'))
      await frame(page, 2)
      const frappe2 = await page.evaluate(() => ({
        compteVisible: document.getElementById('tx-compte')?.checkVisibility() === true,
        note: document.getElementById('tx-note')?.textContent ?? '',
        compte: document.getElementById('tx-compte')?.textContent ?? '',
      }))
      j.cas(
        'C.3 · (c) les compteurs SUIVENT — 3 puis 6, sans toucher au panneau',
        'le compteur visible dit « 6 caractères · 1 ligne »',
        { compte: frappe2.compte, visible: frappe2.compteVisible },
        frappe2.compteVisible === true && frappe2.compte === '6 caractères · 1 ligne',
      )

      /* ── CONTRE-PREUVES de C.3, chacune sur LA mesure de SON cas (n°120) ──
       * Celles du TOUR DE GARDE (outil, compositions) vivent plus bas, avec les
       * cas qu'elles sabordent : une contre-preuve séparée de sa mesure finit
       * par contester l'état d'un autre cas. */
      j.cas(
        'CP C.3 · « le bloc s’ouvre au centre de la vue, où qu’on clique »',
        `doit tomber : bx = centre − 230 = ${(monde.centreVue[0] - 230).toFixed(3)}`,
        pose === null ? 'aucune composition' : { bx: +pose.bx.toFixed(3), centreMoins230: +(monde.centreVue[0] - 230).toFixed(3) },
        pose !== null && Math.abs(pose.bx - (monde.centreVue[0] - 230)) <= TOL_ANCRE,
        { contrePreuve: true },
      )
      j.cas(
        'CP C.3 · « deux appuis sur T posent encore du texte »',
        'doit tomber : le document a gagné des traits',
        { traitsAuDepart, apresDeuxTaps: tap2.traits },
        tap2.traits > traitsAuDepart,
        { contrePreuve: true },
      )
      j.cas(
        'CP C.3 · « les compteurs restent à zéro pendant la frappe »',
        'doit tomber : le compteur dit encore « 0 caractère » après « abc »',
        { compte: frappe.compte, visible: frappe.compteVisible },
        frappe.compteVisible === true && /0 caractère/.test(frappe.compte),
        { contrePreuve: true },
      )

      /* ═══ la note sous les yeux, pour les cas A15 — même bloc, texte remplacé ═══ */
      await page.evaluate(() => {
        const E = window.__encre
        for (let i = 0; i < 6; i++) E.texteOps.touche('Backspace')
        E.texteOps.taper('Bonjour')
      })
      await frame(page, 2)
      const lu = await noteLue()

      j.cas('prémisse · le panneau Texte est OUVERT, la note est donc À L’ÉCRAN',
        'popover `ouvert` et #tx-note visible, ancêtres compris',
        `panneau ${lu.panneauOuvert} · noteVisible ${lu.noteVisible}`,
        lu.panneauOuvert === true && lu.noteVisible === true)
      j.cas('prémisse · la composition est ouverte, donc `#tx-vide` est masqué',
        'corps visible, vide masqué',
        `corps ${lu.corpsVisible} · vide ${lu.videVisible}`,
        lu.corpsVisible === true && lu.videVisible === false)
      /**
       * L'ORACLE PORTE SUR LA **PLACE**, PAS SUR LA PRÉSENCE — et ce n'est pas
       * un assouplissement, c'est le contraire. « la note contient contour »
       * passait DÉJÀ au run rouge : la note disait « …, contour de 2 px », au
       * milieu de la fiche technique, où personne ne lit un avertissement. Un
       * cas vert avant le correctif n'aurait rien prouvé (leçon n°104). On
       * exige donc que « contour » arrive AVANT la fiche, repérée par sa propre
       * formule (« px de dessin ») et non par une chaîne du correctif : le banc
       * ne récite pas la phrase qu'on va écrire, il mesure leur ORDRE.
       */
      const noteTexte = String(lu.note)
      const iContour = noteTexte.search(/contour/i)
      const iFiche = noteTexte.search(/px de dessin/i)
      j.cas('A15 · pendant la frappe, la note VISIBLE annonce le CONTOUR EN TÊTE',
        '« contour » avant la fiche technique (« px de dessin »)',
        lu.noteVisible
          ? `contour@${iContour} · fiche@${iFiche} · « ${noteTexte.slice(0, 90)}… »`
          : 'note MASQUÉE',
        lu.noteVisible === true && iContour >= 0 && iFiche >= 0 && iContour < iFiche)
      // MÊME GARDE DE VISIBILITÉ que le cas frère, et pour la même raison : sans
      // elle, ce cas resterait vert panneau fermé (vérifié au run saboté), donc
      // il prouverait le contenu d'une phrase que personne ne peut lire.
      j.cas('A15 · elle dit aussi ce que ça n’est PAS (des lettres pleines)',
        'la note contient « plein »',
        lu.noteVisible ? `« ${noteTexte.slice(0, 120)}… »` : 'note MASQUÉE',
        lu.noteVisible === true && /plein/i.test(noteTexte))

      // Le toast de POSE le redit une fois — la dernière occasion de le lire.
      await page.evaluate(() => window.__encre.texteOps.poser())
      await frame(page, 2)
      const toast = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      j.cas('A15 · le message de pose redit en quoi le texte a été posé',
        'le toast contient « contour »', `« ${toast} »`, /contour/i.test(toast))
      /**
       * C.3 · (d) LES DEUX TEMPS SE RÉPONDENT. Le panneau parle d'un bloc qui
       * n'est pas encore dans le document (« À poser »), le toast d'un fait
       * accompli (« Texte posé ») — c'est le seul instant où il l'est. Les deux
       * assertions vivent CÔTE À CÔTE parce qu'un seul des deux temps prouvé
       * laisserait passer la phrase qui dirait « posé » des deux côtés, c'est-
       * à-dire le défaut d'origine.
       */
      j.cas('C.3 · (d) le toast de pose est au PASSÉ',
        'le toast commence par « Texte posé »', `« ${toast.slice(0, 40)}… »`,
        toast.startsWith('Texte posé'))

      /**
       * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) et elle passe PAR
       * `noteLue()`, pas par une chaîne littérale : on FERME le panneau, et on
       * exige de l'oracle qu'il rende `noteVisible: false` sur `#tx-note` —
       * dont AUCUNE règle propre n'a changé, seul un ancêtre est masqué. C'est
       * exactement ce que la version précédente de ce banc ne savait pas voir,
       * et tant qu'elle ne le voyait pas, les cas ci-dessus étaient verts sans
       * rien prouver. L'assertion et cette phrase disent donc la même chose.
       *
       * ⚠️ LA FERMETURE A CHANGÉ DE GESTE AVEC LE CONTRAT (T10, leçon n°155).
       * Elle passait par le premier contact sur le canvas (`src/tools.ts:912`,
       * règle Procreate) — mais sous le panneau Texte ce contact ARME désormais
       * le posé : il ouvre une boîte au lieu de refermer le panneau, et ce cas
       * serait resté rouge pour une raison qui n'est pas la sienne. C'est le
       * BOUTON T qui referme : il n'ouvre plus de composition, et la
       * composition en cours vient d'être posée juste au-dessus, si bien qu'il
       * ne peut plus rien poser non plus. La sortie reste à UN geste.
       */
      await appuyerTexte(page)
      await page.waitForTimeout(150)
      const ferme = await noteLue()
      j.cas('prémisse · un second appui sur T a bien REFERMÉ le panneau Texte',
        'la classe `ouvert` est retirée', `panneau ${ferme.panneauOuvert}`,
        ferme.panneauOuvert === false)
      j.cas('contre-preuve · panneau FERMÉ, l’oracle DOIT voir `#tx-note` masquée',
        'l’oracle voit encore #tx-note visible',
        `panneau ${ferme.panneauOuvert} · noteVisible ${ferme.noteVisible} · corpsVisible ${ferme.corpsVisible}`,
        ferme.noteVisible === true, { contrePreuve: true })

      /* ══ C.3 · UNE FRAPPE = UNE COMPOSITION (garde, points 2 et 3) ══ */
      /**
       * PLACÉ APRÈS LE BLOC A15, et pas au milieu : ces cas CHANGENT d'outil et
       * posent des traits, donc ils détruiraient la prémisse « une composition
       * vivante avec Bonjour » que le bloc A15 mesure. Un banc dont un cas
       * dépend de l'ordre des autres est ce que la leçon n°120 interdit ; ici
       * l'ordre est explicite et chaque cas remonte son état de départ.
       *
       * LE COMPTEUR SE LIT PAR `texteOps.compositions()` ET JAMAIS PAR
       * `texte()` : la lecture d'état compose pour se rendre, donc l'encadrer
       * d'appels à `texte()` mesurerait la sonde autant que le sujet (n°75). Les
       * deux relevés et la frappe tiennent dans UNE évaluation de page — aucune
       * frame ne peut s'intercaler et ajouter la composition du dessinateur.
       */
      await appuyerTexte(page) // ré-armer (le bloc A15 a laissé tout fermé)
      await page.waitForTimeout(150)
      await geste(cdp, [[cible[0], cible[1], 0.5]])
      await frame(page, 2)
      const cout = await page.evaluate(() => {
        const E = window.__encre
        E.texteOps.taper('abc')
        const a = E.texteOps.compositions()
        E.texteOps.taper('x')
        const b = E.texteOps.compositions()
        E.texteOps.touche('ArrowLeft')
        const c = E.texteOps.compositions()
        return { parLettre: b - a, parFleche: c - b }
      })
      j.cas(
        'C.3 · une frappe ne compose la mise en page QU’UNE fois',
        '1 appel à composer() par lettre ET par flèche maintenue (3 avant le correctif)',
        cout,
        cout.parLettre === 1 && cout.parFleche === 1,
      )
      /**
       * PANNEAU FERMÉ, LA FRAPPE NE COMPOSE PLUS RIEN — le cas RÉEL que la garde
       * a nommé : ouvrir Calques referme `#texte` (les popovers sont exclusifs)
       * pendant que la composition VIT, et `majNote` écrivait alors dans du DOM
       * que personne ne voit. Le geste est celui de l'utilisateur, pas une porte
       * de banc.
       */
      await page.click('#btn-calques')
      await page.waitForTimeout(150)
      const cache = await page.evaluate(() => {
        const E = window.__encre
        const a = E.texteOps.compositions()
        E.texteOps.taper('z')
        const b = E.texteOps.compositions()
        return {
          panneauTexte: document.getElementById('texte')?.classList.contains('ouvert') === true,
          delta: b - a,
          compositionVivante: E.texte().actif,
        }
      })
      j.cas(
        'C.3 · panneau FERMÉ, la frappe ne compose plus pour du DOM caché',
        'texte masqué, 0 composition, et le bloc de texte TOUJOURS vivant',
        cache,
        cache.panneauTexte === false && cache.delta === 0 && cache.compositionVivante === true,
      )

      /* ══ C.3 · ARMÉ NE SURVIT PAS AU CHANGEMENT D'OUTIL (garde, point 1) ══ */
      /**
       * LE DÉFAUT QUE LA GARDE A TROUVÉ : `arme()` est vrai dès que `#texte`
       * porte `ouvert`, et aucun chemin de changement d'outil ne le refermait —
       * les raccourcis `p/b/t/h/e/v/s` et les boutons Gomme, Ciseaux, Lame
       * passent tous par `select()` nu, et la ligne `togglePopover(null)` du
       * bouton Pinceau est morte. Le clic qui aurait dû dessiner posait du texte
       * pendant que la barre affichait l'autre outil en `.actif` — `texteSaisir`
       * précède `fermerPopoversAuGeste` dans la chaîne de main.ts.
       *
       * Les deux cas couvrent les DEUX familles de chemin : le raccourci
       * clavier et un bouton de barre. Chacun repart d'un état armé propre.
       */
      await page.evaluate(() => window.__encre.texteOps.annuler())
      await page.click('#btn-calques') // refermer Calques, rien d'ouvert
      await page.waitForTimeout(150)
      const ZONE = [[760, 400, 0.5], [800, 430, 0.5], [840, 400, 0.5]]
      if ((await obstacle(page, ZONE)) !== null) throw new Error('zone masquée pour les cas d’outil')
      const armerPuis = async (faire) => {
        await appuyerTexte(page)
        await page.waitForTimeout(150)
        // LA PRÉMISSE EST DANS LA MESURE : un cas qui changerait d'outil sans
        // avoir été armé serait vert sans rien prouver (leçon n°95).
        const armeAvant = await page.evaluate(() => window.__encre.texte().arme)
        await faire()
        await page.waitForTimeout(150)
        const t0 = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        await geste(cdp, ZONE)
        await frame(page, 3)
        const apres = await page.evaluate((n) => ({
          outil: window.__encre.tools.tool,
          panneau: document.getElementById('texte')?.classList.contains('ouvert') === true,
          arme: window.__encre.texte().arme,
          blocOuvert: window.__encre.texte().actif,
          traitsPoses: window.__encre.strokes.filter((s) => !s.deleted).length - n,
        }), t0)
        return { armeAvant, ...apres }
      }
      // (a) le RACCOURCI CLAVIER `p` — le chemin `this.select(kind)` nu.
      const clavier = await armerPuis(async () => { await page.keyboard.press('p') })
      j.cas(
        'C.3 · (a) panneau armé + touche `p` : le clic DESSINE, il ne pose pas de texte',
        'armé avant, puis panneau refermé, désarmé, AUCUN bloc, 1 trait posé',
        clavier,
        clavier.armeAvant === true && clavier.panneau === false && clavier.arme === false &&
          clavier.blocOuvert === false && clavier.traitsPoses === 1,
      )
      // (b) le BOUTON GOMME — le chemin `select('eraser')` d'un bouton de barre.
      const gomme = await armerPuis(async () => { await page.click('#btn-gomme') })
      j.cas(
        'C.3 · (b) panneau armé + bouton Gomme : le clic GOMME, il ne pose pas de texte',
        'outil `eraser`, panneau refermé, désarmé, AUCUN bloc de texte',
        gomme,
        gomme.armeAvant === true && gomme.outil === 'eraser' && gomme.panneau === false &&
          gomme.arme === false && gomme.blocOuvert === false,
      )
      /**
       * CONTRE-PREUVE DU CHEMIN DE LA BIBLIOTHÈQUE (garde, point 1) : le
       * correctif ne referme QUE les panneaux qui arment. S'il avait fermé tous
       * les popovers dans `select()`, choisir une brosse dans la grille aurait
       * refermé `#brosses` — et `choisirOutil` du pilote, qui tape ensuite sur
       * `#btn-brosse` pour refermer, l'aurait ROUVERTE. Le premier geste de
       * chaque banc aurait alors été dépensé à refermer un panneau (constat
       * n°32, les deux faux KO de la bissection du 04/09).
       */
      await choisirOutil(page, 'stylo')
      const biblio = await page.evaluate(() => ({
        outil: window.__encre.tools.tool,
        brosses: document.getElementById('brosses')?.classList.contains('ouvert') === true,
      }))
      j.cas(
        'C.3 · choisir une brosse dans la bibliothèque la laisse se refermer normalement',
        'outil `pen` et #brosses FERMÉ après `choisirOutil` (le contrat du pilote)',
        biblio,
        biblio.outil === 'pen' && biblio.brosses === false,
      )

      /* ── CONTRE-PREUVES du tour de garde, sur LA mesure de LEUR cas (n°120) ── */
      j.cas(
        'CP garde · « armé survit au changement d’outil, le clic pose du texte sous le pinceau »',
        'doit tomber : un bloc de texte s’est ouvert alors que l’outil est le pinceau',
        clavier,
        clavier.blocOuvert === true,
        { contrePreuve: true },
      )
      j.cas(
        'CP garde · « une frappe compose encore trois fois »',
        'doit tomber : ≥ 2 compositions pour une seule lettre',
        cout,
        cout.parLettre >= 2,
        { contrePreuve: true },
      )
      j.cas(
        'CP garde · « la frappe compose encore panneau fermé »',
        'doit tomber : ≥ 1 composition alors que #texte est masqué',
        cache,
        cache.delta >= 1,
        { contrePreuve: true },
      )

      /* ── CONTRE-PREUVE n°1 : « le lissage a été désactivé PARTOUT » ── */
      j.cas(
        'CP1 · « le lissage a été retiré partout, texte ET main levée »',
        `écart du zigzag ≤ ${ECART_CORRIGE_MAX} px`,
        mainLevee ?? 'cas 8 non joué',
        mainLevee !== null && mainLevee.max <= ECART_CORRIGE_MAX,
        { contrePreuve: true },
      )

      /* ── CONTRE-PREUVE n°2 : « l'oracle rend zéro quoi qu'on lui donne » ── */
      j.cas(
        "CP2 · « l'oracle mesure zéro sur tout »",
        `écart du L nul alors que sa source est décalée de ${DECALAGE_SABOTAGE} px`,
        sabotage ?? 'cas 5 non joué',
        sabotage !== null && sabotage.brut <= ECART_CORRIGE_MAX,
        { contrePreuve: true },
      )

      /* ── 9. Aucune erreur de page ── */
      j.cas('9 · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
    await creationImmediate(j)
  },
)
