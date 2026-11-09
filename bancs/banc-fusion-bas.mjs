/**
 * BANC « FUSIONNER VERS LE BAS » — la fusion ne change JAMAIS l'aspect en
 * silence (P0 de la feuille de route, écarts-v1 n°3 / CA1).
 *
 * LE DÉFAUT ÉPINGLÉ. `layerOps.onMergeDown` recopiait chaque trait du calque du
 * dessus, avec son seul alpha, dans le calque du dessous, puis supprimait le
 * dessus. L'ASPECT des deux calques — opacité, mode de fusion, visibilité (œil
 * du calque et de son groupe) — n'entrait pas dans la décision : un dessus à
 * 40 % ressortait à 100 %, un dessus en Multiplier ressortait en Normal, un
 * dessus masqué réapparaissait, un dessous à 50 % ou masqué pâlissait ou
 * éteignait le dessus. Sans un mot, alors que le contrat de la fusion est
 * « visuel préservé » et que ses autres refus (écrêtage, effets, masque) le
 * disent.
 *
 * POURQUOI ON NE « CUIT » PAS L'OPACITÉ DANS LES TRAITS. Un calque à 40 % est
 * composé EN BLOC (aplati, puis 40 %) ; 40 % posés sur CHAQUE trait se
 * recouvrent entre eux (1 − 0,6² = 64 % là où deux traits se croisent). Le banc
 * le MESURE (ligne N1) au lieu de l'affirmer : c'est l'écart qui disqualifie
 * l'option. Un mode ou un œil, lui, n'a aucune expression par trait.
 *
 * LE CONTRAT EXIGÉ, cas par cas (une ligne chacun) :
 *  - les DEUX calques encrés : fusion seulement si les deux aspects sont neutres
 *    (Normal, 100 %, visibles) — A ; sinon REFUS, rendu et document intacts, et
 *    le refus NOMME chaque calque fautif : B dessus 40 %, C Multiplier, D les
 *    deux, S2 dessous à 50 %, S3 dessus masqué, S4 dessous masqué, S11 les deux
 *    calques fautifs à la fois ;
 *  - dessous SANS ENCRE : fusion, rendu identique, et le fusionné REPREND
 *    l'aspect du dessus — E 40 % Multiplier, S1 dessous à 50 % sous un dessus
 *    Normal, S5 dessous masqué, S6 dessus masqué (le résultat l'est aussi), S8
 *    dessous qui ne porte que des BANDES de gomme (sans encre au document),
 *    S10 dessus dans un GROUPE masqué ; une impasse refusée : S9 dessous dans
 *    un groupe masqué (l'œil d'un groupe ne se reprend pas — le refus dit
 *    « affichez son groupe », jamais « remettez-le visible ») ;
 *  - l'œil d'un groupe PARTAGÉ par les deux calques n'est pas une faute : il
 *    gouverne le fusionné comme il gouvernait les deux — S12 deux calques
 *    encrés, S13 un dessous vide à l'œil éteint ; le groupe RALLUMÉ après la
 *    fusion, le rendu égale celui d'avant la fusion, groupe rallumé aussi ;
 *  - dessus SANS ENCRE : fusion telle quelle — F ;
 *  - `brouillon.valider` de l'API (option `dessinerDansLaCible`) : valider,
 *    c'est DESSINER DANS LA CIBLE — BR0 cible neutre : accepté, réponse sans
 *    `aspectCible` ; BR1 un brouillon neutre versé dans une cible encrée à
 *    60 % est ACCEPTÉ, le rendu égale celui des mêmes traits tracés à la main
 *    dans la cible, et la réponse le DIT (`aspectCible`) ; REFUSÉ (`verrou`),
 *    rien ne bouge : BR2 brouillon rendu à 50 % par l'appelant dans une cible
 *    neutre encrée, BR3 dans une cible vide (lui reprendre l'aspect du
 *    brouillon réécrirait ses réglages), BR6 dans une cible à 60 % — le refus
 *    ne nomme alors QUE le brouillon, jamais la cible de glacis ; BR4 une
 *    cible encrée MASQUÉE après l'ouverture, BR5 une cible vide masquée — on ne
 *    dessine pas dans un calque masqué ;
 *  - après chaque fusion, ⌘Z (UN pas) rend l'état d'avant (calques, ids, ordre,
 *    opacités, modes, œils, groupes, traits vivants) ET le rendu d'avant au
 *    pixel ; ⇧⌘Z rend l'après.
 *
 * L'ORACLE EST LA CAPTURE D'ÉCRAN (ce que l'artiste voit), décodée dans la page
 * — pas `extract.pixels`, qui rend des pixels pré-papier dans le chemin direct
 * (leçon n°57 (b)).
 *
 * LE DESSOUS EST UN CALQUE NEUF, posé sur celui du semis — pour deux raisons
 * MESURÉES, pas par confort :
 *  - le semis pose un trait (loin de la fenêtre) dans le calque de départ : un
 *    dessous qui le porterait ne serait JAMAIS « sans encre » au document, et
 *    le cas E serait refusé à raison (premier passage du banc) ;
 *  - après la fusion il reste deux calques, donc on reste dans le chemin
 *    COMPOSITE. Fusionner jusqu'à UN calque bascule au chemin DIRECT, et les
 *    deux ne lissent pas les bouts ronds au même échantillon près (mesuré sur
 *    HEAD : 56 px à ±53/255 aux seuls bouts des barres quand le dessus fusionné
 *    est VIDE — la fusion n'y est pour rien). La ligne N0 garde ce cas-là sous
 *    les yeux, hors verdict.
 *
 * « IDENTIQUE » APRÈS UNE FUSION = au lissage près : ≤ 32 px changés et moyenne
 * ≤ 0,02/255. Mesuré sur HEAD, témoin A : 8 à 10 px, là où un BORD du dessus
 * croise un BORD du dessous dans le même pixel — le MSAA les résolvait calque
 * par calque avant, ensemble après. Un défaut visé change des milliers de
 * pixels (sur HEAD : 4 325 à 24 651). Sans fusion (refus, ⌘Z, ⇧⌘Z),
 * l'exigence est stricte : écart max ≤ 3/255 (mesuré : 0).
 *
 * CONTRE-PREUVES (leçon n°95) : le dessus remis à 100 % EN DIRECT, sans fusion
 * (B⊘), et le fusionné MASQUÉ de S6 rallumé (S6⊘ — l'encre cachée existe bien,
 * « 0 px changés » n'y est pas un écran vide qui se compare à lui-même) DOIVENT
 * être vus comme des changements, sous le critère le plus LÂCHE (celui du
 * lissage), donc a fortiori sous l'autre. BR1⊘ : l'aperçu du brouillon, encre
 * AU-DESSUS de la cible, doit être vu contre la référence sous le critère
 * strict de BR1.
 *
 * DÉTERMINISME : la brosse trace à StreamLine 0 (`LISSAGE`) — BR1 compare deux
 * scènes tracées séparément, et le lissage à la saisie les rendait différentes
 * d'un tour à l'autre.
 *
 * MESURES INFORMATIVES (lignes « … », hors verdict) : N0 la fusion à deux
 * calques (bascule composite → direct) ; N1 l'écart de l'option « opacité
 * cuite par trait ». HORS TRANCHE, non mesuré ici : les bandes de gomme du
 * DESSUS recopiées dans le dessous y mordent son encre (constat A40).
 *
 *   ENCRE_URL=http://localhost:5212 npm run banc:fusion-bas
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger, reglerOpacite, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

const W = 1280, H = 800
/** `?seed=1` COUPE la persistance (main.ts) — ne jamais le retirer. Son trait
 * est hors de la fenêtre de mesure (prémisse P0). */
const QUERY = process.argv[2] ?? '?seed=1'
const TRAITS_SEMIS = 1

/** La fenêtre de mesure, en px écran : loin de la barre haute, du toast (52 px)
 * et des panneaux latéraux. */
const FEN = { x: 380, y: 250, width: 520, height: 310 }

/** Le DESSOUS : deux barres horizontales bleues (touche 3 = #2662d9). */
const DESSOUS = [
  [400, 330, 880, 330],
  [400, 470, 880, 470],
]
/** Le DESSUS : trois barres orange (touche 5 = #f2a33c) qui croisent le dessous
 * ET SE CROISENT ENTRE ELLES (la diagonale coupe les deux verticales) — c'est là
 * que « 40 % en bloc » et « 40 % par trait » divergent. */
const DESSUS = [
  [520, 270, 520, 540],
  [470, 290, 820, 540],
  [760, 270, 760, 540],
]
/** S8 : l'entaille de gomme PIXEL qui mord le bord haut de la première barre du
 * dessous sans la traverser (bande conservée), puis le point où la gomme AU
 * TRAIT retire la barre — il ne reste au dessous que la bande. */
const ENTAILLE = [600, 280, 600, 318]
const RETRAIT = [450, 330]
const TITRE_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'
const TITRE_TRAIT = 'Retire le trait entier touché (gomme vectorielle)'
/** Stylo technique (sans pression, sans effilé, sans grain) à sa taille max :
 * des rubans uniformes, larges, dont l'antialiasing pèse peu. */
const TAILLE = 25

/** Sans fusion : écart max toléré, en /255 (plancher mesuré : 0). */
const TOL = 3
/** Un pixel « changé » : au moins un canal à plus de 8/255. */
const SEUIL_PX = 8
/** Après fusion : pixels changés tolérés (lissage des bords croisés, mesuré 8 à
 * 10 selon la scène — trois fois moins que ce seuil, 135 fois moins que le plus
 * petit défaut visé)… */
const PX_LISSAGE = 32
/** …et écart moyen toléré, en /255. */
const MOY_LISSAGE = 0.02
/**
 * LE LISSAGE DE LA BROSSE À ZÉRO (dette BR1, 06/11 → 07/11). Les traits de la
 * main sont lissés à la SAISIE par une constante de temps (A38a, `lisserPas`
 * sur `event.timeStamp`), et Chrome arrondit cet horodatage à 100 µs avec un
 * seuil pseudo-aléatoire (cf. `horodatage`, harnais) : deux gestes de banc
 * IDENTIQUES rangent des points qui diffèrent d'un cheveu, et les bouts ronds
 * de leurs rubans ne tombent pas sur les mêmes pixels. BR1 compare justement
 * DEUX scènes tracées séparément (la référence « à la main dans la cible »
 * contre le brouillon versé) : mesuré sur bc4feaa, 6 à 51 px changés d'un tour
 * à l'autre autour du seuil de 32 — rouge un tour sur deux, sans rien dire de
 * la fusion. StreamLine 0 rend `tauLissage` nul : `lisserPas` n'est plus
 * appelé, les points rangés sont les points envoyés, au bit, et les deux scènes
 * sont la MÊME géométrie. Aucun cas de ce banc ne porte sur le lissage ; les
 * autres comparent une scène à elle-même (avant / après), ce réglage ne change
 * rien à leur verdict.
 */
const LISSAGE = 0
/** Le fondu de naissance court sur l'horloge RÉELLE (leçon n°46) : les traits
 * recopiés par la fusion ou rendus par l'undo émergent en ~150 ms. */
const FONDU_MS = 450

/* ───────────────────────────── outillage ───────────────────────────── */

const E = (page, fn, arg) => page.evaluate(fn, arg)

/** Pose un trait par un geste DE CONFIANCE, en vérifiant que rien ne le masque. */
async function tracer(page, cdp, [x0, y0, x1, y1]) {
  const pts = segment(x0, y0, x1, y1, 24, 0.5)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
}

/** StreamLine de la brosse courante à `LISSAGE` (cf. sa note), par la porte du
 * Studio (`setFacet`, le même couple modèle → reflets → moteur que ses
 * curseurs) ; relu au modèle — un réglage qui n'aurait pas pris est une
 * prémisse fausse, pas un vert. */
async function reglerLissage(page) {
  const lu = await E(page, (v) => {
    const T = window.__encre.tools
    T.setFacet('streamline', v)
    return T.brushParams().streamline
  }, LISSAGE)
  if (lu !== LISSAGE) throw new Error(`lissage de la brosse : ${lu} au lieu de ${LISSAGE}`)
}

/** Mode de la gomme par son VRAI bouton (popover rouvert par un second tap). */
async function modeGomme(page, titre) {
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${titre}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
}

/** Capture la fenêtre de mesure : RGBA brut (Buffer), pointe écartée, fondu fini. */
async function capture(page, cdp) {
  // La pointe hors de la fenêtre : son curseur ne doit pas entrer dans la mesure.
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1240, y: 780, button: 'none', buttons: 0, pointerType: 'mouse' })
  await page.waitForTimeout(FONDU_MS)
  await frame(page, 4)
  const png = await page.screenshot({ type: 'png', clip: FEN })
  const b64 = await page.evaluate(async ([src, w, h]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    // Contexte en 1× (harnais) : l'image a la taille de la fenêtre de mesure.
    ctx.drawImage(img, 0, 0, w, h)
    const d = ctx.getImageData(0, 0, w, h).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000))
    return btoa(s)
  }, [png.toString('base64'), FEN.width, FEN.height])
  return Buffer.from(b64, 'base64')
}

/** Écart entre deux captures : max et moyenne en /255 (canaux RVB), pixels changés. */
function ecart(a, b) {
  let max = 0, somme = 0, px = 0
  for (let i = 0; i < a.length; i += 4) {
    let m = 0
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a[i + c] - b[i + c])
      somme += d
      if (d > m) m = d
    }
    if (m > max) max = m
    if (m > SEUIL_PX) px++
  }
  return { max, moy: Math.round((somme / ((a.length / 4) * 3)) * 1000) / 1000, px }
}

const strict = (e) => e.max <= TOL
const auLissagePres = (e) => e.px <= PX_LISSAGE && e.moy <= MOY_LISSAGE

/** Nombre de pixels d'ENCRE dans une capture (loin du papier #f7f5f0). */
function encre(a) {
  let n = 0
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - 0xf7) + Math.abs(a[i + 1] - 0xf5) + Math.abs(a[i + 2] - 0xf0) > 30) n++
  }
  return n
}

/** Le DOCUMENT, en un relevé : calques (bas → haut), groupes et traits vivants
 * (`[id, calque, order, gomme]`). */
const doc = (page) => E(page, () => {
  const X = window.__encre
  return {
    calques: X.stack.layers().map((l) => ({
      id: l.id, nom: l.name, opacite: l.opacity, mode: l.blend, visible: l.visible,
      groupe: l.groupId ?? null, groupeVisible: X.stack.groupOf(l.id)?.visible ?? null,
    })),
    traits: X.strokes.filter((s) => !s.deleted).map((s) => [s.id, s.layerId, s.order, s.erase]),
    composite: X.state().composite,
  }
})

const memeDoc = (a, b) => JSON.stringify(a.calques) === JSON.stringify(b.calques) &&
  JSON.stringify(a.traits) === JSON.stringify(b.traits)
/** Traits d'un calque au relevé : encrés et bandes de gomme. */
const compte = (d, lid) => ({
  encre: d.traits.filter((t) => t[1] === lid && !t[3]).length,
  gommes: d.traits.filter((t) => t[1] === lid && t[3]).length,
})

/**
 * CONSTRUIT LA SCÈNE sur un document neuf : sur le calque du semis, un calque
 * ajouté par le panneau = DESSOUS (sauf `dessousNeuf: false` : le calque du
 * semis lui-même), puis un autre = DESSUS ; enfin l'ASPECT du dessus et du
 * dessous par les commandes du panneau (`layerHooks`, les fonctions mêmes que
 * ses boutons appellent) — les œils EN DERNIER, un calque masqué refusant le
 * tracé.
 *
 * `dessous` : 'barres' (deux barres bleues), 'vide', ou 'gomme' (S8 : une barre,
 * entaillée à la gomme pixel, puis retirée à la gomme au trait — il ne reste
 * que la bande). `groupe` : 'dessous' groupe le semis et le dessous, 'dessus'
 * groupe le dessus avec un calque vide posé au-dessus, 'commun' groupe le
 * dessous et le dessus ensemble ; le groupe est MASQUÉ.
 */
async function scene(page, cdp, o) {
  const {
    dessous = 'barres', dessus = true, opacite = 1, mode = 'normal', masqueHaut = false,
    opaciteDessous = 1, masqueBas = false, opaciteBrosse = 1, dessousNeuf = true, groupe = null,
  } = o
  await recharger(page, { query: QUERY })
  await choisirOutil(page, 'technique')
  await reglerTaille(page, TAILLE)
  // Les réglages de brosse SURVIVENT au rechargement (même contexte) : l'opacité
  // se repose à chaque scène, sinon N1 (40 % par trait) déteindrait sur la suivante.
  await reglerOpacite(page, 1)
  await reglerLissage(page)
  const touche = async (k) => {
    await E(page, () => document.activeElement?.blur())
    await page.keyboard.press(k)
  }
  if (dessousNeuf) await E(page, () => window.__encre.layerHooks.onAdd())
  const bas = await E(page, () => window.__encre.stack.activeId)
  if (dessous === 'barres') {
    await touche('3')
    for (const t of DESSOUS) await tracer(page, cdp, t)
  } else if (dessous === 'gomme') {
    await touche('3')
    await tracer(page, cdp, DESSOUS[0])
    await modeGomme(page, TITRE_PIXEL)
    await tracer(page, cdp, ENTAILLE)
    await modeGomme(page, TITRE_TRAIT)
    const gene = await obstacle(page, [RETRAIT])
    if (gene !== null) throw new Error(`gomme au trait masquée : ${gene}`)
    await geste(cdp, [[RETRAIT[0], RETRAIT[1], 0.6]])
    await frame(page, 3)
    await modeGomme(page, TITRE_PIXEL) // l'outil rendu comme on l'a trouvé
    await choisirOutil(page, 'technique')
  }
  await E(page, () => window.__encre.layerHooks.onAdd())
  const haut = await E(page, () => window.__encre.stack.activeId)
  if (dessus) {
    if (opaciteBrosse !== 1) await reglerOpacite(page, opaciteBrosse)
    await touche('5')
    for (const t of DESSUS) await tracer(page, cdp, t)
  }
  await E(page, ([id, op, md]) => {
    const Hk = window.__encre.layerHooks
    if (op !== 1) Hk.onOpacityCommit(id, 1, op)
    if (md !== 'normal') Hk.onBlend(id, 'normal', md)
  }, [haut, opacite, mode])
  if (opaciteDessous !== 1) {
    await E(page, ([id, op]) => window.__encre.layerHooks.onOpacityCommit(id, 1, op), [bas, opaciteDessous])
  }
  if (groupe !== null) {
    await E(page, ([g, b, h]) => {
      const X = window.__encre
      const Hk = X.layerHooks
      let membres
      if (g === 'dessous') membres = [X.stack.layers()[0].id, b]
      else if (g === 'commun') membres = [b, h]
      else {
        Hk.onAdd() // un calque vide au-dessus du dessus, pour lui faire un groupe
        membres = [h, X.stack.activeId]
      }
      Hk.onGroupCreate(membres)
      Hk.onGroupToggleVisible(X.stack.groupOf(membres[0]).id)
    }, [groupe, bas, haut])
  }
  if (masqueHaut) await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), haut)
  if (masqueBas) await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), bas)
  await frame(page, 3)
  return { bas, haut }
}

/** Fusionne le dessus par la commande du panneau ; rend le verdict LU AU DOCUMENT
 * (le calque source a-t-il disparu ?) et le texte du toast. */
async function fusionner(page, haut) {
  return E(page, (id) => {
    const X = window.__encre
    const t = document.getElementById('toast')
    t.textContent = ''
    X.layerHooks.onMergeDown(id)
    return { fusionne: !X.stack.has(id), toast: t.classList.contains('visible') ? t.textContent : '' }
  }, haut)
}

/** Une commande de l'API (`window.encre`), rendue telle quelle au banc. */
const appeler = (page, nom, entree) =>
  page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree ?? {}])

/** `brouillon.valider`, et le toast qu'il laisse (celui de la fusion refusée). */
const valider = (page) => page.evaluate(async () => {
  const t = document.getElementById('toast')
  t.textContent = ''
  const v = await window.encre.appeler('brouillon.valider', {})
  return { ...v, toast: t.classList.contains('visible') ? t.textContent : '' }
})

/**
 * BR — la cible (un calque neuf sur celui du semis) reçoit les barres bleues
 * si `cibleEncre`, puis son opacité ; un brouillon s'ouvre dessus par l'API, on
 * y trace le DESSUS à la main (il est actif), et l'appelant le règle à
 * `opaciteBrouillon`. `mainDansLaCible` : la RÉFÉRENCE — pas de brouillon, les
 * mêmes traits orange tracés à la main dans la cible elle-même. `masquerCible` :
 * l'œil de la cible se ferme une fois le brouillon ouvert et dessiné.
 */
async function sceneBrouillon(page, cdp, o) {
  const { cibleEncre = true, cibleOpacite = 1, opaciteBrouillon = 1, mainDansLaCible = false, masquerCible = false } = o
  await recharger(page, { query: QUERY })
  await choisirOutil(page, 'technique')
  await reglerTaille(page, TAILLE)
  await reglerOpacite(page, 1)
  await reglerLissage(page)
  const touche = async (k) => {
    await E(page, () => document.activeElement?.blur())
    await page.keyboard.press(k)
  }
  await E(page, () => window.__encre.layerHooks.onAdd())
  const cible = await E(page, () => window.__encre.stack.activeId)
  if (cibleEncre) {
    await touche('3')
    for (const t of DESSOUS) await tracer(page, cdp, t)
  }
  if (cibleOpacite !== 1) {
    await E(page, ([id, op]) => window.__encre.layerHooks.onOpacityCommit(id, 1, op), [cible, cibleOpacite])
  }
  let brouillon = null
  if (!mainDansLaCible) {
    const ouv = await appeler(page, 'brouillon.ouvrir', { calqueCible: cible, nom: 'banc' })
    if (!ouv.ok) throw new Error(`brouillon.ouvrir refusé : ${ouv.erreur?.message}`)
    brouillon = ouv.sortie.calqueId
  }
  await touche('5')
  for (const t of DESSUS) await tracer(page, cdp, t)
  if (brouillon !== null && opaciteBrouillon !== 1) {
    const m = await appeler(page, 'calques.modifier', { id: brouillon, opacite: opaciteBrouillon })
    if (!m.ok) throw new Error(`calques.modifier refusé : ${m.erreur?.message}`)
  }
  // L'œil de la cible se ferme APRÈS l'ouverture (qui l'aurait refusée).
  if (masquerCible) await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), cible)
  await frame(page, 3)
  return { cible, brouillon }
}

/** ⌘Z / ⇧⌘Z au CLAVIER (le vrai raccourci), focus rendu au document d'abord. */
async function raccourci(page, k) {
  await E(page, () => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}
const annuler = (page) => raccourci(page, 'Meta+z')
const retablir = (page) => raccourci(page, 'Meta+Shift+z')

const fmt = (e) => `max ${e.max}/255 · moy ${e.moy}/255 · ${e.px} px changés`

/**
 * Fusion attendue EXACTE, puis ⌘Z et ⇧⌘Z : trois lignes. `attendu(rec, ctx)`
 * ajoute ce que le cas exige du calque fusionné et de sa scène.
 * Rend `{ bas, apres }` pour une contre-preuve éventuelle.
 */
async function fusionPuisAnnulation(j, page, cdp, cle, titre, o, attendu = () => true) {
  const { bas, haut } = await scene(page, cdp, o)
  const avant = await capture(page, cdp)
  const docAvant = await doc(page)
  const f = await fusionner(page, haut)
  const apres = await capture(page, cdp)
  const docApres = await doc(page)
  const e = ecart(avant, apres)
  const rec = docApres.calques.find((l) => l.id === bas)
  const ctx = { avant, docAvant, dessous: compte(docAvant, bas), dessus: compte(docAvant, haut) }
  j.cas(`${cle} · ${titre}`,
    `fusionné · ≤ ${PX_LISSAGE} px et moy ≤ ${MOY_LISSAGE}`,
    { fusionne: f.fusionne, ecart: fmt(e), fusionneRec: rec && `${rec.opacite}:${rec.mode}:${rec.visible ? 'vu' : 'masqué'}`, dessous: ctx.dessous, dessus: ctx.dessus, encre: encre(avant), toast: f.toast.slice(0, 60) },
    f.fusionne && auLissagePres(e) && attendu(rec, ctx))
  await annuler(page)
  const annule = await capture(page, cdp)
  const docAnnule = await doc(page)
  const eu = ecart(avant, annule)
  j.cas(`${cle}⌘Z · annuler UN pas : calques (ids, ordre, opacités, modes, œils, groupes), traits et rendu d’avant`,
    `même doc · max ≤ ${TOL}`, { memeDoc: memeDoc(docAvant, docAnnule), calques: docAnnule.calques.map((l) => `${l.id}:${l.opacite}:${l.mode}:${l.visible ? 'vu' : 'masqué'}`), ecart: fmt(eu) },
    memeDoc(docAvant, docAnnule) && strict(eu))
  await retablir(page)
  const retabli = await capture(page, cdp)
  const docRetabli = await doc(page)
  const er = ecart(apres, retabli)
  j.cas(`${cle}⇧⌘Z · rétablir : document et rendu d’après`,
    `même doc · max ≤ ${TOL}`, { memeDoc: memeDoc(docApres, docRetabli), ecart: fmt(er) },
    memeDoc(docApres, docRetabli) && strict(er))
  return { bas, apres }
}

/* ───────────────────────────── le banc ───────────────────────────── */

await jouer('BANC FUSIONNER VERS LE BAS — jamais de changement d’aspect silencieux (opacité, mode, visibilité)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
  try {
    /* ── P · prémisses : la fenêtre est vierge, la scène est ce qu'on croit ── */
    await recharger(page, { query: QUERY })
    const vierge = await capture(page, cdp)
    await scene(page, cdp, {})
    const p0 = await capture(page, cdp)
    const d0 = await doc(page)
    const nb = (lid) => d0.traits.filter((t) => t[1] === lid).length
    j.cas('P0 · fenêtre vierge au départ ; scène : semis, dessous (2 traits), dessus (3 traits), composite',
      `0 px d’encre avant · 3 calques · ${TRAITS_SEMIS} + 2 + 3 traits · > 20 000 px d’encre · composite`,
      { encreAvant: encre(vierge), calques: d0.calques.length, traits: d0.calques.map((l) => nb(l.id)), encre: encre(p0), composite: d0.composite },
      encre(vierge) === 0 && d0.calques.length === 3 && nb(d0.calques[0].id) === TRAITS_SEMIS &&
        nb(d0.calques[1].id) === 2 && nb(d0.calques[2].id) === 3 && encre(p0) > 20000 && d0.composite)
    const p0bis = await capture(page, cdp)
    j.cas('P1 · plancher de l’instrument : deux captures de la même scène',
      `max ≤ ${TOL}`, fmt(ecart(p0, p0bis)), strict(ecart(p0, p0bis)))

    /* ── A · les deux encrés, aspects neutres : fusion telle quelle (témoin) ── */
    await fusionPuisAnnulation(j, page, cdp, 'A', 'dessus et dessous Normal 100 % visibles : fusionné, rendu identique', {})

    /* ── B, C, D, S2, S3, S4, S9 · REFUS nommé, rien ne bouge ── */
    const refus = [
      ['B', 'dessus à 40 %', { opacite: 0.4 }, ['40 %']],
      ['C', 'dessus en Multiplier', { mode: 'multiply' }, ['Multiplier']],
      ['D', 'dessus à 40 % en Multiplier', { opacite: 0.4, mode: 'multiply' }, ['40 %', 'Multiplier']],
      ['S2', 'dessous encré à 50 %, dessus Normal 100 %', { opaciteDessous: 0.5 }, ['50 %']],
      ['S3', 'dessus encré masqué, dessous encré visible', { masqueHaut: true }, ['masqué']],
      ['S4', 'dessous encré masqué, dessus encré visible', { masqueBas: true }, ['masqué']],
      ['S9', 'dessous SANS encre dans un groupe masqué, dessus visible', { dessous: 'vide', groupe: 'dessous' },
        ['groupe masqué', 'Affichez son groupe'], ['Combiner', 'Remettez']],
      ['S11', 'dessous encré à 50 % ET dessus en Multiplier — les deux nommés', { opaciteDessous: 0.5, mode: 'multiply' },
        ['« Calque 3 » en Multiplier', '« Calque 2 » à 50 %', 'Remettez-les']],
    ]
    let avantB = null
    for (const [cle, titre, reglage, mots, interdits = []] of refus) {
      const { haut } = await scene(page, cdp, reglage)
      const avant = await capture(page, cdp)
      if (cle === 'B') avantB = avant
      const docAvant = await doc(page)
      const f = await fusionner(page, haut)
      const apres = await capture(page, cdp)
      const docApres = await doc(page)
      const e = ecart(avant, apres)
      const nomme = mots.every((m) => f.toast.includes(m)) && !interdits.some((m) => f.toast.includes(m))
      j.cas(`${cle} · ${titre} : fusion REFUSÉE, rendu et document intacts, cause nommée`,
        `refusée · max ≤ ${TOL} · même doc · toast ⊃ ${mots.join(' + ')}${interdits.length ? ` sans ${interdits.join(', ')}` : ''} · ≤ 170 car.`,
        { fusionne: f.fusionne, ecart: fmt(e), memeDoc: memeDoc(docAvant, docApres), toast: f.toast, car: f.toast.length },
        !f.fusionne && strict(e) && memeDoc(docAvant, docApres) && nomme && f.toast.length <= 170)

      if (cle === 'B') {
        // CONTRE-PREUVE : le dessus remis à 100 % EN DIRECT, sans fusion, DOIT se
        // voir — même sous le critère lâche du lissage.
        await E(page, (id) => window.__encre.layerHooks.onOpacityLive(id, 1), haut)
        const sabot = await capture(page, cdp)
        const es = ecart(avant, sabot)
        j.cas('B⊘ · dessus remis à 100 % sans fusion (sabot) : le rendu est dit identique au lissage près',
          `≤ ${PX_LISSAGE} px et moy ≤ ${MOY_LISSAGE}`, fmt(es), auLissagePres(es), { contrePreuve: true })
      }
    }

    /* ── Dessous SANS ENCRE : fusion exacte, le fusionné reprend l'aspect du dessus ── */
    const aspect = (op, md, vu) => (rec) => rec?.opacite === op && rec?.mode === md && rec?.visible === vu
    await fusionPuisAnnulation(j, page, cdp, 'E',
      'dessous sans encre, dessus 40 % Multiplier : fusionné, rendu identique, le fusionné est à 40 % Multiplier',
      { dessous: 'vide', opacite: 0.4, mode: 'multiply' },
      (rec, c) => aspect(0.4, 'multiply', true)(rec) && encre(c.avant) > 5000)
    await fusionPuisAnnulation(j, page, cdp, 'S1',
      'dessous sans encre à 50 %, dessus Normal 100 % : fusionné, rendu identique, le fusionné repasse à 100 %',
      { dessous: 'vide', opaciteDessous: 0.5 },
      (rec, c) => aspect(1, 'normal', true)(rec) && encre(c.avant) > 5000)
    await fusionPuisAnnulation(j, page, cdp, 'S5',
      'dessous sans encre MASQUÉ, dessus 40 % Multiplier visible : fusionné, rendu identique, le fusionné est visible',
      { dessous: 'vide', masqueBas: true, opacite: 0.4, mode: 'multiply' },
      (rec, c) => aspect(0.4, 'multiply', true)(rec) && encre(c.avant) > 5000)
    const s6 = await fusionPuisAnnulation(j, page, cdp, 'S6',
      'dessus MASQUÉ à 40 %, dessous sans encre visible : fusionné, rien n’apparaît, le fusionné est masqué',
      { dessous: 'vide', masqueHaut: true, opacite: 0.4 },
      (rec, c) => aspect(0.4, 'normal', false)(rec) && c.dessus.encre === 3 && encre(c.avant) === 0)
    {
      // CONTRE-PREUVE : le fusionné de S6 rallumé DOIT montrer l'encre cachée —
      // sinon « 0 px changés » comparerait un écran vide à lui-même.
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), s6.bas)
      const rallume = await capture(page, cdp)
      const es = ecart(s6.apres, rallume)
      j.cas('S6⊘ · le fusionné masqué, rallumé (sabot) : le rendu est dit identique au lissage près',
        `≤ ${PX_LISSAGE} px et moy ≤ ${MOY_LISSAGE}`, fmt(es), auLissagePres(es), { contrePreuve: true })
    }
    await fusionPuisAnnulation(j, page, cdp, 'S8',
      'dessous qui ne porte que des BANDES de gomme (sans encre), dessus 40 % Multiplier : fusionné, rendu identique',
      { dessous: 'gomme', opacite: 0.4, mode: 'multiply' },
      (rec, c) => aspect(0.4, 'multiply', true)(rec) && c.dessous.encre === 0 && c.dessous.gommes >= 1 && encre(c.avant) > 5000)
    await fusionPuisAnnulation(j, page, cdp, 'S10',
      'dessus dans un GROUPE masqué, dessous sans encre hors groupe : fusionné, rien n’apparaît, le fusionné est masqué',
      { dessous: 'vide', groupe: 'dessus' },
      (rec, c) => aspect(1, 'normal', false)(rec) && c.dessus.encre === 3 && encre(c.avant) === 0)

    /* ── S12, S13 · groupe PARTAGÉ masqué : son œil gouverne le fusionné comme les deux ── */
    const sansOeilDeGroupe = (d) => JSON.stringify({ c: d.calques.map(({ groupeVisible, ...l }) => l), t: d.traits })
    for (const [cle, titre, reglage] of [
      ['S12', 'deux calques ENCRÉS du même groupe masqué', {}],
      ['S13', 'dessous VIDE à l’œil éteint, dessus encré, même groupe masqué', { dessous: 'vide', masqueBas: true }],
    ]) {
      const { bas, haut } = await scene(page, cdp, { ...reglage, groupe: 'commun' })
      const docAvant = await doc(page)
      const f = await fusionner(page, haut)
      const docApres = await doc(page)
      const rec = docApres.calques.find((l) => l.id === bas)
      const gid = await E(page, (id) => window.__encre.stack.groupOf(id)?.id ?? null, bas)
      // le groupe RALLUMÉ après la fusion…
      if (gid !== null) await E(page, (g) => window.__encre.layerHooks.onGroupToggleVisible(g), gid)
      const apresVu = await capture(page, cdp)
      // …contre l'avant-fusion, groupe rallumé aussi (l'œil de groupe n'est pas dans l'historique)
      await annuler(page)
      const avantVu = await capture(page, cdp)
      const docAnnule = await doc(page)
      const e = ecart(avantVu, apresVu)
      j.cas(`${cle} · ${titre} : fusionné, le fusionné reste dans le groupe, œil propre allumé ; groupe rallumé, rendu = celui d’avant la fusion`,
        `fusionné · groupe gardé · ≤ ${PX_LISSAGE} px et moy ≤ ${MOY_LISSAGE} · ⌘Z rend le document (hors œil du groupe)`,
        { fusionne: f.fusionne, toast: f.toast.slice(0, 60), groupe: rec?.groupe ?? null, fusionneRec: rec && `${rec.opacite}:${rec.mode}:${rec.visible ? 'vu' : 'masqué'}`, ecart: fmt(e), encre: encre(avantVu), memeDoc: sansOeilDeGroupe(docAvant) === sansOeilDeGroupe(docAnnule) },
        f.fusionne && gid !== null && rec?.groupe === gid && rec?.visible === true && auLissagePres(e) && encre(avantVu) > 5000 &&
          sansOeilDeGroupe(docAvant) === sansOeilDeGroupe(docAnnule))
    }

    /* ── F · dessus SANS ENCRE à 40 % Multiplier : rien de visible ne change ── */
    await fusionPuisAnnulation(j, page, cdp, 'F',
      'dessus sans encre à 40 % Multiplier : fusionné, rendu identique, le fusionné garde Normal 100 %',
      { dessus: false, opacite: 0.4, mode: 'multiply' },
      (rec) => aspect(1, 'normal', true)(rec))

    /* ── BR · `brouillon.valider` : valider, c'est dessiner DANS la cible ── */
    {
      await sceneBrouillon(page, cdp, {})
      const v = await valider(page)
      j.cas('BR0 · brouillon neutre validé dans une cible neutre : accepté, réponse SANS `aspectCible` (rien à dire)',
        'ok · pas d’aspectCible', { ok: v.ok, sortie: v.sortie },
        v.ok === true && v.sortie !== undefined && !('aspectCible' in v.sortie))
    }
    {
      await sceneBrouillon(page, cdp, { cibleOpacite: 0.6, mainDansLaCible: true })
      const reference = await capture(page, cdp)
      const { cible, brouillon } = await sceneBrouillon(page, cdp, { cibleOpacite: 0.6 })
      const avant = await capture(page, cdp)
      const v = await valider(page)
      const apres = await capture(page, cdp)
      const d = await doc(page)
      const rec = d.calques.find((l) => l.id === cible)
      const e = ecart(reference, apres)
      const asp = v.sortie?.aspectCible
      // STRICT (max ≤ TOL), plus « au lissage près » : la référence et le versé
      // sont la même géométrie dans le même calque (cf. `LISSAGE`) — mesuré
      // 0 px sur 8 tours. L'ancien critère lâche n'absorbait que l'écart de
      // deux gestes ; il laisserait passer un versé décalé de 30 px de bord.
      j.cas('BR1 · brouillon NEUTRE validé dans une cible encrée à 60 % : accepté, cible gardée à 60 %, rendu = mêmes traits tracés à la main, et la réponse DIT l’aspect pris',
        `ok · brouillon parti · cible à 0.6 · max ≤ ${TOL} contre la référence · aspectCible { opacite 0.6, fusion normal }`,
        { ok: v.ok, erreur: v.erreur?.message?.slice(0, 80), brouillonParti: !d.calques.some((l) => l.id === brouillon), cible: rec && `${rec.opacite}:${rec.mode}`, ecartReference: fmt(e), encre: encre(reference), aspectCible: asp ?? null },
        v.ok === true && !d.calques.some((l) => l.id === brouillon) && rec?.opacite === 0.6 && rec?.mode === 'normal' &&
          strict(e) && encre(reference) > 20000 && asp?.opacite === 0.6 && asp?.fusion === 'normal')
      // CONTRE-PREUVE : l'aperçu du brouillon (100 % AU-DESSUS de la cible, pas
      // versé dedans) est le défaut que BR1 garde — « valider » qui laisserait
      // l'encre par-dessus. Il DOIT être vu, sous le critère strict de BR1.
      const ea = ecart(reference, avant)
      j.cas('BR1⊘ · l’aperçu du brouillon (au-dessus de la cible, non versé) contre la référence (sabot) : dit identique',
        `max ≤ ${TOL}`, fmt(ea), strict(ea), { contrePreuve: true })
    }
    for (const [cle, titre, reglage, mots, interdits] of [
      ['BR2', 'brouillon rendu à 50 % par l’appelant, cible NEUTRE encrée', { opaciteBrouillon: 0.5 }, ['50 %', 'Remettez-le'], ['Combiner']],
      ['BR3', 'brouillon rendu à 50 % par l’appelant, cible VIDE', { opaciteBrouillon: 0.5, cibleEncre: false }, ['50 %'], ['Combiner']],
      ['BR6', 'brouillon rendu à 50 % par l’appelant, cible encrée à 60 % — seul le brouillon est nommé',
        { opaciteBrouillon: 0.5, cibleOpacite: 0.6 }, ['50 %'], ['60 %', 'Remettez-les', 'Combiner']],
      ['BR4', 'brouillon neutre, cible ENCRÉE MASQUÉE après l’ouverture', { masquerCible: true }, ['« Calque 2 » masqué', 'Affichez-le'], ['Remettez', 'Combiner']],
      ['BR5', 'brouillon neutre, cible VIDE MASQUÉE après l’ouverture', { masquerCible: true, cibleEncre: false }, ['« Calque 2 » masqué', 'Affichez-le'], ['Remettez', 'Combiner']],
    ]) {
      const { brouillon } = await sceneBrouillon(page, cdp, reglage)
      const avant = await capture(page, cdp)
      const docAvant = await doc(page)
      const v = await valider(page)
      const apres = await capture(page, cdp)
      const docApres = await doc(page)
      const e = ecart(avant, apres)
      const nomme = mots.every((m) => v.toast.includes(m)) && !interdits.some((m) => v.toast.includes(m))
      j.cas(`${cle} · ${titre} : validation REFUSÉE (verrou), brouillon toujours là, rendu et document intacts, cause nommée`,
        `erreur verrou · même doc · max ≤ ${TOL} · toast ⊃ ${mots.join(' + ')} sans ${interdits.join(', ')}`,
        { ok: v.ok, code: v.erreur?.code, brouillonLa: docApres.calques.some((l) => l.id === brouillon), memeDoc: memeDoc(docAvant, docApres), ecart: fmt(e), toast: v.toast },
        v.ok === false && v.erreur?.code === 'verrou' && memeDoc(docAvant, docApres) && strict(e) && nomme)
    }

    /* ── N0 · MESURE : la fusion à DEUX calques (bascule composite → direct) ── */
    {
      const { haut } = await scene(page, cdp, { dessousNeuf: false })
      const avant = await capture(page, cdp)
      const d = await doc(page)
      const f = await fusionner(page, haut)
      const apres = await capture(page, cdp)
      const da = await doc(page)
      j.note(`N0 · témoin A à deux calques (composite ${d.composite} → ${da.composite}) : fusionné = ${f.fusionne}, ${fmt(ecart(avant, apres))} — le lissage des bouts ronds diffère entre les deux chemins`)
    }

    /* ── N1 · MESURE : l'option « opacité cuite dans chaque trait » ── */
    {
      // Les mêmes gestes, le dessus à 100 % mais chaque trait posé à 40 % (curseur
      // d'opacité de la brosse) : c'est exactement ce qu'une cuisson par trait
      // produirait. Comparé au dessus à 40 % EN BLOC (capture B, avant fusion).
      await scene(page, cdp, { opaciteBrosse: 0.4 })
      const parTrait = await capture(page, cdp)
      j.note(`N1 · « 40 % par trait » vs « calque à 40 % » (option écartée) : ${fmt(ecart(avantB, parTrait))} — l’écart vit aux croisements des traits du dessus`)
    }

    j.cas('Z · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
