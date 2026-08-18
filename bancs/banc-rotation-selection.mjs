/**
 * BANC DE LA ROTATION × SÉLECTION — « le lasso sélectionne-t-il encore quand le
 * canevas est TOURNÉ ? »
 *
 * L'HYPOTHÈSE, telle qu'elle est écrite dans `docs/gate-manuel-constats.md` :
 * `selectionCandidates` (main.ts) construit l'AABB MONDE de la requête d'index
 * à partir de DEUX COINS OPPOSÉS de l'écran. Sous rotation ce rectangle n'est
 * plus l'enveloppe de la bbox écran, et passé un certain angle il est INVERSÉ
 * (`wx1 < wx0`) — or `SpatialIndex.query` ne normalise pas min/max. Le chemin
 * de RENDU a résolu ce problème avec `camera.viewQuad` ; celui de la SÉLECTION
 * ne l'a pas suivi.
 *
 * CE BANC EXISTE PARCE QU'UNE PREMIÈRE SONDE A ÉCHOUÉ SUR SON PROPRE
 * INSTRUMENT (lasso plein écran passant sur la barre d'outils, mode de
 * sélection non affirmé, rouge dès l'angle 0). Les quatre exigences qui lui ont
 * manqué sont donc câblées ici, et chacune est un cas :
 *
 *  1. **GARDE DE PRÉMISSE avant toute mesure** — mode `lasso` AFFIRMÉ (pas
 *     rectangle), `obstacle()` sur chaque tracé, compte de traits affirmé, zéro
 *     navigation pendant la mesure, et le second trait du semis prouvé HORS du
 *     lasso pour qu'un « 1 sélectionné » ne puisse désigner que le nôtre.
 *  2. **LE LASSO SUIT LE TRAIT À L'ÉCRAN** — après rotation le trait n'est plus
 *     aux mêmes coordonnées d'écran. On DEMANDE à la caméra où il est
 *     (`worldToScreenX/Y` sur son origine, puis la projection locale du trait,
 *     copiée mot pour mot de `selectByLasso`), et on l'entoure LÀ. Un lasso à
 *     position fixe le raterait pour une raison parfaitement légitime, et le
 *     banc mesurerait sa propre géométrie (leçon n°100).
 *  3. **LA PREUVE AU PIXEL que le lasso entoure de l'encre** — la géométrie
 *     calculée ne prouve que le calcul. À CHAQUE angle, l'image de la vue est
 *     exportée par le VRAI chemin d'export (`__encre.exporter`, `cadre: 'vue'`,
 *     sans téléchargement) et les pixels sont lus sous la médiane du trait. Si
 *     l'encre n'est pas là, la mesure est refusée au lieu d'être crue.
 *  4. **CONTRE-PREUVES** — un lasso qui rate volontairement le trait doit rendre
 *     0 aux DEUX angles. Sans elles, le banc ne distingue pas « la rotation
 *     casse la sélection » de « mon lasso est mal placé ».
 *
 * ET LE CAS DE DISCRIMINATION, qui est ce qui sépare « ça ne marche pas » de
 * « voici pourquoi » : `__encre.coutLasso().candidats` compte les traits sortis
 * de l'index et arrivés à la classification. À côté, une sonde READ-ONLY rejoue
 * les DEUX lignes suspectes de `selectionCandidates` sur le polygone du geste
 * et interroge l'index trois fois — rectangle BRUT (les deux coins), rectangle
 * NORMALISÉ (min/max remis dans l'ordre), rectangle des QUATRE coins (ce que
 * `viewQuad` fait au rendu). Trois nombres côte à côte disent où le trait se
 * perd.
 *
 * ⚠️ L'angle se pose par `__encre.setAngle`, la fenêtre de banc que la T22 a
 * écrite pour ça. Le geste RÉEL (`R` maintenu + glissement, nav.ts) est joué en
 * plus, à la fin : le défaut doit être atteignable par la main de Reda, pas
 * seulement par une sonde.
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, etat, obstacle, recharger } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** Fenêtre du banc. Le centre (640, 400) est le point FIXE de la rotation
 * (`Camera` : monde → écran = translation(centre de la fenêtre) ∘ rotation). */
const W = 1280
const H = 800
const CX = W / 2
const CY = H / 2

/** `?seed=1` : UN trait synthétique (rayon de semis 9 000 px monde, donc
 * quasi-certainement hors vue — c'est VÉRIFIÉ, pas supposé) et surtout
 * `persist.enabled = false`. Sans lui le banc écrirait dans le document de Reda. */
const SEMIS = '?seed=1'
/** Traits attendus après le tracé témoin : celui du semis + le nôtre. */
const TRAITS = 2

/**
 * LE TRAIT TÉMOIN : une diagonale CENTRÉE sur le point fixe de la rotation.
 * Centrée pour qu'à tout angle il reste au milieu de la fenêtre, loin de la
 * barre haute, de la sidebar et de la barre d'actions de sélection (qui naît
 * vers y ≥ 690) — le seul endroit où `obstacle()` peut rester muet aux 16
 * angles du balayage.
 */
const TRAIT = [CX - 80, CY - 40, CX + 80, CY + 40]

/** Marge du lasso autour de la bbox ÉCRAN du trait, en px écran. */
const MARGE = 40
/**
 * MARGE DU LASSO GÉNÉREUX — celui qu'une main dessine vraiment : on n'entoure
 * pas un trait au ras de son contour. Elle sert à mesurer la SÉVÉRITÉ, parce
 * que l'angle de bascule n'est pas une constante du code : la sélection tient
 * tant que l'intervalle monde INVERSÉ reste plus étroit que la bbox monde du
 * trait (il est alors ENJAMBÉ par `it.wy0 <= wy1 && it.wy1 >= wy0`). Plus le
 * lasso est large devant le trait, plus vite cet intervalle le dépasse — donc
 * plus TÔT le défaut mord. Un banc qui n'aurait mesuré que la marge serrée
 * annoncerait un seuil flatteur.
 */
const MARGE_LARGE = 160
/**
 * Le trait COURT de la passe de sévérité. Il est court pour une raison de
 * MESURE et pas de commodité : avec le trait témoin, un lasso à 160 px de marge
 * sort de la fenêtre sûre dès 65° — le balayage s'arrêtait donc avant la zone
 * intéressante et rendait « aucun raté », ce qui se serait lu comme « le lasso
 * généreux, lui, tient ». Sur un trait court, le même lasso tient à l'écran
 * jusqu'à 90° et la mesure porte enfin où il faut.
 */
const TRAIT_COURT = [CX - 30, CY - 15, CX + 30, CY + 15]
/** Angles du balayage généreux. `Math.PI / 2` littéral et non `Q` : `Q` est
 * déclaré plus bas, et un `const` lu avant sa ligne est une TDZ (leçon n°11) —
 * elle a fait tomber ce fichier au premier lancement. */
const ANGLES_LARGE = [0, 0.4, 0.7, 0.9, 1.1, 1.3, 1.45, Math.PI / 2]
/**
 * LE SECOND TRAIT du cas « normaliser suffirait-il ? ». Court, et posé en
 * DIAGONALE du témoin : le rectangle des deux coins, une fois min/max remis
 * dans l'ordre, n'est PAS le rectangle de la fenêtre — c'est la boîte de sa
 * DIAGONALE, strictement plus petite dès que l'angle n'est pas nul. Un trait
 * logé près d'un coin du lasso est donc la sonde qui sépare les deux
 * correctifs possibles. Son excentricité (180 px du centre de rotation) est
 * bornée pour que le lasso qui les entoure TOUS DEUX tienne dans la fenêtre
 * sûre aux quatre quarts de tour.
 */
const TRAIT_COIN = [CX + 120, CY - 115, CX + 180, CY - 85]
/**
 * Angles du couple à DEUX TRAITS. Resserrés dans le bas du domaine parce que
 * c'est là que le premier lancement a montré la perte (un trait sur deux dès
 * 23°, là où le balayage à un seul trait était intégralement vert) : le seuil
 * n'a rien d'un « au-delà de 90° », il dépend d'où le trait se trouve DANS le
 * lasso.
 */
const ANGLES_DEUX = [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.6, 0.8, 1.0, Math.PI / 2, Math.PI, 3 * (Math.PI / 2)]

/** Décalage du lasso À CÔTÉ (contre-preuve), en px écran. Choisi pour tenir
 * dans la fenêtre sûre AUX DEUX ANGLES de la contre-preuve : à 90° la bbox du
 * trait est plus haute que large, et un décalage vertical plus grand faisait
 * sortir le lasso de la zone libre — le cas se refusait alors au lieu de
 * mesurer (attrapé au premier lancement). */
const A_COTE = [280, -180]

/** Fenêtre sûre : hors d'elle, un tracé risque la barre d'outils — le cas se
 * refuse au lieu de mesurer un obstacle. */
const SUR = { x0: 90, y0: 90, x1: 1190, y1: 660 }

/**
 * LES ANGLES. Les cinq du couple qui décide sont en gras dans le rapport ; les
 * autres servent au BALAYAGE, dont le seul but est de dire à quel angle ça
 * bascule. Prédiction du code, à confronter : le rectangle des deux coins
 * s'inverse en y quand `tan(angle) > Δy/Δx` du lasso, donc AUTOUR DE 45° pour
 * un lasso presque carré — pas à 90°.
 */
const Q = Math.PI / 2
const ANGLES_CAS = [0, 0.4, Q, Math.PI, 3 * Q]
const ANGLES = [
  0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, Math.PI / 4, 0.85, 0.9, 1.0, 1.2,
  // Resserré entre 1,2 et π/2 : c'est LÀ que le premier lancement a montré la
  // bascule, et un balayage qui saute de 1,2 à π/2 ne saurait dire à quel degré.
  1.3, 1.35, 1.4, 1.45, 1.5, 1.52, 1.54, 1.55, 1.56,
  Q, 2.2, Math.PI, 3 * Q,
].sort((a, b) => a - b)

/** Écart maximal toléré entre l'angle demandé et l'angle atteint, en radians. */
const ANGLE_EPS = 1e-9
/** Part minimale des points de la médiane qui doivent être de l'ENCRE à
 * l'export pour que la mesure soit qualifiée. Pas 100 % : les bouts d'un trait
 * s'affinent, et l'anticrénelage d'un point d'échantillon peut tomber entre
 * deux quads. */
const ENCRE_MIN = 0.5
/** Écart par canal au-delà duquel un pixel n'est plus le papier. */
const ENCRE_SEUIL = 24

/* ─────────────────────────────── outillage ─────────────────────────────── */

/**
 * ATTEND QUE L'APP SOIT LÀ. Le serveur de dev est PARTAGÉ : une écriture dans
 * `src/` par un autre chantier fait recharger la page entière (Vite), et toute
 * lecture tombée dans la fenêtre entre le rechargement et le boot lève « Cannot
 * read properties of undefined ». On attend le boot, et c'est la GARDE qui
 * constate la navigation et rougit en la nommant.
 */
async function encrePret(page) {
  await page.waitForFunction(
    () => typeof window.__encre === 'object' && window.__encre !== null,
    null,
    { timeout: 20000 },
  )
}

/**
 * OÙ EST LE TRAIT À L'ÉCRAN ? — on le DEMANDE à la caméra, on ne le suppose pas.
 *
 * La projection est celle de `selectByLasso` mot pour mot : origine du trait par
 * `worldToScreenX/Y` (qui porte l'angle), puis les points LOCAUX tournés par
 * `cosA/sinA` et mis à l'échelle par `zoom / drawZoom`. Écrire autre chose ici
 * serait mesurer une seconde géométrie et l'opposer à la première.
 *
 * Rend la bbox écran, un échantillon de la médiane (pour la preuve au pixel),
 * et la bbox du trait du SEMIS — dont on doit prouver qu'il est ailleurs.
 */
async function bboxTraits(page) {
  return page.evaluate(() => {
    const E = window.__encre
    const cam = E.camera
    const c = cam.cosA
    const sn = cam.sinA
    const projeter = (s) => {
      const sc = cam.zoom / s.drawZoom
      const osx = cam.worldToScreenX(s.originX, s.originY)
      const osy = cam.worldToScreenY(s.originX, s.originY)
      const n = s.points.length / 3
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      const ech = []
      for (let i = 0; i < n; i++) {
        const lx = s.points[i * 3]
        const ly = s.points[i * 3 + 1]
        const px = osx + sc * (lx * c - ly * sn)
        const py = osy + sc * (lx * sn + ly * c)
        if (px < x0) x0 = px
        if (px > x1) x1 = px
        if (py < y0) y0 = py
        if (py > y1) y1 = py
        ech.push([px, py])
      }
      // Douze points RÉPARTIS sur la médiane, bouts compris.
      const k = Math.min(12, ech.length)
      const med = []
      for (let i = 0; i < k; i++) med.push(ech[Math.round((i * (ech.length - 1)) / Math.max(1, k - 1))])
      return { id: s.id, x0, y0, x1, y1, med }
    }
    const vivants = E.strokes.filter((s) => !s.deleted)
    return {
      n: vivants.length,
      // Le NÔTRE est le dernier posé ; le semis est arrivé avant lui.
      trait: vivants.length === 0 ? null : projeter(vivants[vivants.length - 1]),
      autres: vivants.slice(0, -1).map(projeter),
    }
  })
}

/** Un rectangle écran autour d'une bbox, en 5 sommets fermés. */
function rectAutour(b, marge, dx = 0, dy = 0) {
  const x0 = b.x0 - marge + dx
  const y0 = b.y0 - marge + dy
  const x1 = b.x1 + marge + dx
  const y1 = b.y1 + marge + dy
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
}

const dansLaFenetreSure = (r) =>
  r.every(([x, y]) => x >= SUR.x0 && x <= SUR.x1 && y >= SUR.y0 && y <= SUR.y1)

const contient = (r, b) => {
  const xs = r.map((p) => p[0])
  const ys = r.map((p) => p[1])
  return Math.min(...xs) <= b.x0 && Math.max(...xs) >= b.x1 && Math.min(...ys) <= b.y0 && Math.max(...ys) >= b.y1
}

const chevauche = (r, b) => {
  const xs = r.map((p) => p[0])
  const ys = r.map((p) => p[1])
  return Math.min(...xs) <= b.x1 && Math.max(...xs) >= b.x0 && Math.min(...ys) <= b.y1 && Math.max(...ys) >= b.y0
}

/**
 * L'ENCRE EST-ELLE VRAIMENT LÀ ? — au PIXEL, par le vrai chemin d'export.
 *
 * `cadre: 'vue'` est le seul cadre qui GARDE l'angle du canevas (exporter.ts :
 * les autres redressent à 0 pour lire le document dans ses axes). Le papier
 * sert de référence : un pixel qui s'en écarte de plus de `ENCRE_SEUIL` sur un
 * canal est de l'encre.
 *
 * Rend la part de points de la médiane qui sont de l'encre, et la même mesure
 * sur les points décalés (contre-preuve du lasso à côté : là, il n'en faut PAS).
 */
async function encreSous(page, points, decalage = [0, 0]) {
  return page.evaluate(
    async ([pts, [dx, dy], seuil]) => {
      const E = window.__encre
      await E.exporter({ cadre: 'vue', telecharger: false })
      const t = E.exportTaille()
      if (t === null) return { erreur: 'aucune image exportée' }
      const k = t.w / window.__encre.camera.viewW
      // Le papier, lu dans un coin de l'IMAGE : c'est la scène Pixi seule
      // (aucune surcouche DOM n'entre dans un export), donc le coin est du fond.
      const fond = E.exportPixel(4, 4)
      if (fond === null) return { erreur: 'pixel de fond illisible' }
      let encre = 0
      let lus = 0
      for (const [x, y] of pts) {
        const p = E.exportPixel((x + dx) * k, (y + dy) * k)
        if (p === null) continue
        lus++
        const d = Math.max(Math.abs(p[0] - fond[0]), Math.abs(p[1] - fond[1]), Math.abs(p[2] - fond[2]))
        if (d > seuil) encre++
      }
      return { encre, lus, part: lus === 0 ? 0 : +(encre / lus).toFixed(3), fond }
    },
    [points, decalage, ENCRE_SEUIL],
  )
}

/**
 * LA SONDE DE DISCRIMINATION — READ-ONLY, et elle rejoue les deux lignes
 * suspectes telles quelles.
 *
 * `brut` est EXACTEMENT ce que `selectionCandidates` calcule : bbox écran du
 * polygone, ses deux coins opposés passés par `screenToWorld`, puis
 * `index.query` sur ce couple. `normalise` remet min/max dans l'ordre.
 * `quatreCoins` prend l'enveloppe des QUATRE coins de la bbox écran — ce que le
 * chemin de rendu obtient par `viewWorldBounds`/`viewQuad`.
 *
 * Trois comptes, un seul document : la différence entre eux localise la cause
 * dans ces deux lignes, ou l'en disculpe.
 */
async function sondeIndex(page, pts) {
  return page.evaluate((poly) => {
    const E = window.__encre
    const cam = E.camera
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const [x, y] of poly) {
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
    const compte = (a, b, c, d) => {
      let n = 0
      E.index.query(a, b, c, d, 0, () => { n++ })
      return n
    }
    const [wx0, wy0] = cam.screenToWorld(x0, y0)
    const [wx1, wy1] = cam.screenToWorld(x1, y1)
    const coins = [cam.screenToWorld(x0, y0), cam.screenToWorld(x1, y0), cam.screenToWorld(x1, y1), cam.screenToWorld(x0, y1)]
    const qx0 = Math.min(...coins.map((c) => c[0]))
    const qx1 = Math.max(...coins.map((c) => c[0]))
    const qy0 = Math.min(...coins.map((c) => c[1]))
    const qy1 = Math.max(...coins.map((c) => c[1]))
    return {
      inverseX: wx1 < wx0,
      inverseY: wy1 < wy0,
      brut: compte(wx0, wy0, wx1, wy1),
      normalise: compte(Math.min(wx0, wx1), Math.min(wy0, wy1), Math.max(wx0, wx1), Math.max(wy0, wy1)),
      quatreCoins: compte(qx0, qy0, qx1, qy1),
      // L'aire du rectangle brut, SIGNÉE : négative = inversé sur un axe.
      aire: +(((wx1 - wx0) * (wy1 - wy0))).toFixed(2),
    }
  }, pts)
}

/** Pose l'angle par la fenêtre de banc de la T22, et rend ce qui a été atteint. */
async function poser(page, rad) {
  const r = await page.evaluate((a) => window.__encre.setAngle(a), rad)
  await frame(page, 2)
  return r
}

/**
 * UN LASSO COMPLET, et TOUT ce qui qualifie sa mesure.
 *
 * L'ordre compte : la sonde d'index est lue AVANT le geste (elle ne dépend que
 * de la caméra et du polygone), l'état APRÈS. `navs` encadre le geste : une
 * page rechargée pendant la mesure la rend caduque, et c'est la garde qui le
 * dira — pas une valeur par défaut prise pour un résultat.
 */
async function lasso(page, cdp, navs, sommets) {
  const pts = contour(sommets, 14)
  const gene = await obstacle(page, pts)
  const navAvant = navs.length
  const sonde = gene === null ? await sondeIndex(page, pts) : null
  if (gene === null) {
    await geste(cdp, pts)
    await frame(page, 3)
  }
  await encrePret(page)
  const st = await etat(page)
  const cout = await page.evaluate(() =>
    typeof window.__encre.coutLasso === 'function' ? window.__encre.coutLasso() : null)
  return {
    obstacle: gene,
    sonde,
    selection: st.selection,
    traits: st.traits,
    outil: st.outilModele,
    mode: st.modeModele,
    enAttente: st.enAttente,
    candidats: cout === null ? -1 : cout.candidats,
    navs: navs.length - navAvant,
  }
}

/**
 * GARDE DE PRÉMISSE — « cette mesure porte-t-elle sur ce qu'elle prétend ? »
 *
 * Elle refuse plutôt qu'elle ne suppose. Un cas dont la prémisse est fausse est
 * ROUGE et nomme la cause : un banc qui SAUTE est un banc qui ne dit rien, et
 * un « 0 sélectionné » sur un geste qui n'a jamais atteint le canvas
 * accuserait le code d'un défaut du banc (c'est l'erreur de la première sonde).
 */
function garde(m, { angle, angleAtteint, encre, dedans, semisDehors, traitsAttendus = TRAITS }) {
  if (m === null) return 'PRÉMISSE FAUSSE — aucun lasso joué'
  if (m.obstacle !== null) return `PRÉMISSE FAUSSE — le lasso n’atteint pas le canvas : ${m.obstacle}`
  if (m.navs > 0) return `PRÉMISSE FAUSSE — la page s’est rechargée ${m.navs} fois pendant la mesure (écriture dans src/ ? Vite recharge tout)`
  if (m.traits !== traitsAttendus) return `PRÉMISSE FAUSSE — ${m.traits} traits au lieu de ${traitsAttendus}`
  if (m.outil !== 'lasso') return `PRÉMISSE FAUSSE — outil « ${m.outil} » : le geste n’est pas allé à la sélection`
  if (m.mode !== 'lasso') return `PRÉMISSE FAUSSE — mode « ${m.mode} » : ce n’est pas le lasso à main levée`
  if (Math.abs(angleAtteint - angle) > ANGLE_EPS) return `PRÉMISSE FAUSSE — angle ${angleAtteint} au lieu de ${angle}`
  if (!dedans) return 'PRÉMISSE FAUSSE — le lasso n’englobe pas la bbox écran du trait : le banc mesurerait sa propre géométrie'
  if (!semisDehors) return 'PRÉMISSE FAUSSE — le trait du semis chevauche le lasso : « 1 sélectionné » serait ambigu'
  if (encre.erreur !== undefined) return `PRÉMISSE FAUSSE — preuve au pixel indisponible : ${encre.erreur}`
  if (encre.part < ENCRE_MIN) return `PRÉMISSE FAUSSE — ${(encre.part * 100).toFixed(0)} % d’encre sous la médiane à l’export : rien à entourer là où le banc entoure`
  return null
}

const deg = (r) => +((r * 180) / Math.PI).toFixed(2)
const resume = (m) =>
  `sélection ${m.selection} · candidats ${m.candidats} · index brut ${m.sonde.brut}` +
  ` / normalisé ${m.sonde.normalise} / 4 coins ${m.sonde.quatreCoins}` +
  ` · rect ${m.sonde.inverseX ? 'INVERSÉ en x' : 'x ok'}, ${m.sonde.inverseY ? 'INVERSÉ en y' : 'y ok'}` +
  ` · aire signée ${m.sonde.aire} · aperçus ${m.enAttente}`

/** Plante le décor : document neuf, trait témoin centré, lasso armé. */
async function planter(page, cdp, query = SEMIS, trait = TRAIT) {
  await recharger(page, { query })
  await encrePret(page)
  const pts = segment(trait[0], trait[1], trait[2], trait[3], 40, 0.5)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé témoin masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
  await choisirOutil(page, 'selection')
  const mode = await choisirModeSelection(page, 'lasso')
  return { ...(await etat(page)), modeChoisi: mode }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC ROTATION × SÉLECTION — le lasso suit-il le trait sur un canevas tourné ?', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  const navs = []
  page.on('framenavigated', (f) => navs.push(f.url()))
  try {
    /* ── PRÉMISSE 0 : le décor, et le mode AFFIRMÉ ── */
    const dep = await planter(page, cdp)
    const b0 = await bboxTraits(page)
    const semisHorsVue = b0.autres.every((a) => a.x1 < 0 || a.x0 > W || a.y1 < 0 || a.y0 > H)
    j.cas(
      '0 · prémisse — 2 traits, outil ET mode lasso affirmés, semis hors vue',
      `${TRAITS} traits, outil lasso, mode lasso, angle 0, trait témoin centré`,
      {
        traits: dep.traits, outil: dep.outilModele, mode: dep.modeModele, modeChoisi: dep.modeChoisi,
        bboxTrait: b0.trait === null ? null : [b0.trait.x0, b0.trait.y0, b0.trait.x1, b0.trait.y1].map((v) => +v.toFixed(1)),
        semis: b0.autres.map((a) => [a.x0, a.y0].map((v) => Math.round(v))),
        semisHorsVue,
      },
      dep.traits === TRAITS && dep.outilModele === 'lasso' && dep.modeModele === 'lasso' && b0.trait !== null && semisHorsVue,
    )

    /* ── LE BALAYAGE : même document, même geste RELATIF au trait ── */
    const mesures = new Map()
    for (const a of ANGLES) {
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const pose = await poser(page, a)
      const b = await bboxTraits(page)
      if (b.trait === null) { mesures.set(a, { pose, fatal: 'aucun trait' }); continue }
      const r = rectAutour(b.trait, MARGE)
      const sur = dansLaFenetreSure(r)
      const encre = await encreSous(page, b.trait.med)
      const m = sur ? await lasso(page, cdp, navs, r) : null
      const semisDehors = b.autres.every((s) => !chevauche(r, s))
      const raison = !sur
        ? `PRÉMISSE FAUSSE — le lasso sort de la fenêtre sûre : ${JSON.stringify(r.map((p) => p.map(Math.round)))}`
        : garde(m, { angle: a, angleAtteint: pose.rad, encre, dedans: contient(r, b.trait), semisDehors })
      mesures.set(a, { pose, m, encre, raison, rect: r, bbox: b.trait })
      j.note(
        `angle ${deg(a).toString().padStart(7)}° · ` +
        (raison ?? `encre ${(encre.part * 100).toFixed(0)} % · ${resume(m)}`),
      )
    }

    /* ── LE COUPLE QUI DÉCIDE : un cas par angle, la MÊME exigence ── */
    for (const a of ANGLES_CAS) {
      const e = mesures.get(a)
      j.cas(
        `1 · à ${deg(a)}° le lasso qui ENTOURE le trait le sélectionne`,
        'sélection ≥ 1 (le geste est le même, relatif au trait, à tous les angles)',
        e === undefined ? 'angle non joué' : (e.raison ?? resume(e.m)),
        e !== undefined && e.raison === null && e.m.selection >= 1,
      )
    }

    /* ── OÙ ÇA BASCULE — la question 3, répondue en un nombre ── */
    {
      // ⚠️ `?.raison ?? 'x'` serait FAUX ici : `??` ne distingue pas la prémisse
      // saine (`raison === null`) de l'angle absent. Le premier lancement a
      // rendu « 0/0 angles » sur un balayage entièrement joué à cause de ça.
      const qualifie = (a) => {
        const e = mesures.get(a)
        return e !== undefined && e.raison === null
      }
      const jouees = ANGLES.filter(qualifie)
      const bons = jouees.filter((a) => mesures.get(a).m.selection >= 1)
      const mauvais = jouees.filter((a) => mesures.get(a).m.selection === 0)
      const seuil = mauvais.length === 0 ? null : Math.min(...mauvais)
      const dernierBon = bons.length === 0 ? null : Math.max(...bons.filter((a) => seuil === null || a < seuil))
      // DEUX seuils, et ils ne coïncident pas — c'est la mesure qui le dit :
      // le rectangle des deux coins s'inverse D'ABORD (condition `tan θ >
      // h/w`, où h et w sont ceux du lasso À CET ANGLE, donc mobiles puisque
      // le lasso suit le trait), et la sélection ne tombe que plus tard, quand
      // l'intervalle inversé devient plus large que la bbox monde du trait —
      // en deçà, `it.wy0 <= wy1 && it.wy1 >= wy0` reste vrai par ENJAMBEMENT.
      const inverses = jouees.filter((a) => mesures.get(a).m.sonde.inverseX || mesures.get(a).m.sonde.inverseY)
      const premierInverse = inverses.length === 0 ? null : Math.min(...inverses)
      j.note(
        `BASCULE : premier rectangle INVERSÉ à ${premierInverse === null ? '—' : deg(premierInverse) + '°'}` +
        ` · dernier angle qui sélectionne encore ${dernierBon === null ? '—' : deg(dernierBon) + '°'}` +
        ` · premier qui rate ${seuil === null ? '— (aucun)' : deg(seuil) + '°'}`,
      )
      j.cas(
        '2 · aucun angle ne fait tomber la sélection à 0',
        `sélection ≥ 1 sur les ${ANGLES.length} angles joués`,
        `${bons.length}/${jouees.length} angles sélectionnent · ratés : ${mauvais.map((a) => deg(a) + '°').join(', ') || 'aucun'}`,
        jouees.length >= ANGLES.length - 1 && mauvais.length === 0,
      )
    }

    /* ── SÉVÉRITÉ : trait COURT, lasso GÉNÉREUX (ce qu'une main trace) ── */
    {
      await planter(page, cdp, SEMIS, TRAIT_COURT)
      const rates = []
      for (const a of ANGLES_LARGE) {
        await page.keyboard.press('Escape')
        await frame(page, 2)
        const pose = await poser(page, a)
        const b = await bboxTraits(page)
        const r = rectAutour(b.trait, MARGE_LARGE)
        if (!dansLaFenetreSure(r)) { j.note(`large ${deg(a)}° · REFUSÉ — hors fenêtre sûre`); continue }
        const encre = await encreSous(page, b.trait.med)
        const m = await lasso(page, cdp, navs, r)
        const raison = garde(m, {
          angle: a, angleAtteint: pose.rad, encre,
          dedans: contient(r, b.trait),
          semisDehors: b.autres.every((s) => !chevauche(r, s)),
        })
        if (raison === null && m.selection === 0) rates.push(a)
        j.note(`large ${deg(a).toString().padStart(6)}° · ` + (raison ?? resume(m)))
      }
      j.cas(
        `2bis · sévérité — lasso GÉNÉREUX (marge ${MARGE_LARGE} px) autour d’un trait COURT`,
        `sélection ≥ 1 sur ${ANGLES_LARGE.length} angles ≤ ${deg(ANGLES_LARGE[ANGLES_LARGE.length - 1])}°`,
        `premier raté : ${rates.length === 0 ? 'aucun' : deg(rates[0]) + '°'}` +
          ` · tous : ${rates.map((a) => deg(a) + '°').join(', ') || 'aucun'}`,
        rates.length === 0,
      )
      // Le décor du reste du banc est REPOSÉ : les contre-preuves qui suivent
      // parlent du trait témoin, pas du trait court.
      await planter(page, cdp)
    }

    /* ── NORMALISER MIN/MAX SUFFIRAIT-IL ? — les deux correctifs, séparés ── */
    {
      // Deux traits, un lasso qui les entoure TOUS DEUX. `normalise` (min/max
      // remis dans l'ordre) contre `quatreCoins` (l'enveloppe des quatre coins,
      // ce que le rendu obtient déjà par `viewWorldBounds`) : si le premier
      // voit moins que le second, alors normaliser dans `query` corrigerait
      // l'INVERSION sans corriger le RÉTRÉCISSEMENT, et le lasso perdrait
      // encore des traits — silencieusement, et seulement certains.
      await planter(page, cdp)
      const pts2 = segment(TRAIT_COIN[0], TRAIT_COIN[1], TRAIT_COIN[2], TRAIT_COIN[3], 20, 0.5)
      await choisirOutil(page, 'stylo')
      const gene2 = await obstacle(page, pts2)
      if (gene2 !== null) throw new Error(`second trait masqué : ${gene2}`)
      await geste(cdp, pts2)
      await frame(page, 3)
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')

      const ecarts = []
      const perdus = []
      for (const a of ANGLES_DEUX) {
        await page.keyboard.press('Escape')
        await frame(page, 2)
        const pose = await poser(page, a)
        const b = await bboxTraits(page)
        // Le lasso entoure l'UNION des deux : le témoin (le dernier posé est le
        // trait de coin, `autres` porte le témoin ET le semis, hors vue).
        const dedansVue = [b.trait, ...b.autres.filter((s) => s.x1 > 0 && s.x0 < W && s.y1 > 0 && s.y0 < H)]
        const u = {
          x0: Math.min(...dedansVue.map((s) => s.x0)), y0: Math.min(...dedansVue.map((s) => s.y0)),
          x1: Math.max(...dedansVue.map((s) => s.x1)), y1: Math.max(...dedansVue.map((s) => s.y1)),
        }
        const r = rectAutour(u, MARGE)
        if (!dansLaFenetreSure(r)) { j.note(`2 traits ${deg(a)}° · REFUSÉ — hors fenêtre sûre`); continue }
        const encre = await encreSous(page, dedansVue.flatMap((s) => s.med))
        const m = await lasso(page, cdp, navs, r)
        const raison = garde(m, {
          angle: a, angleAtteint: pose.rad, encre, dedans: dedansVue.every((s) => contient(r, s)),
          semisDehors: true, traitsAttendus: 3,
        })
        if (raison === null && m.sonde.normalise !== m.sonde.quatreCoins) ecarts.push(a)
        if (raison === null && m.selection < 2) perdus.push(a)
        j.note(`2 traits ${deg(a).toString().padStart(6)}° · ` + (raison ?? `attendu 2 · ${resume(m)}`))
      }
      j.note(
        `DEUX TRAITS : premier angle qui en perd au moins un : ` +
        `${perdus.length === 0 ? 'aucun' : deg(perdus[0]) + '°'} · tous : ${perdus.map((a) => deg(a) + '°').join(', ') || 'aucun'}`,
      )
      j.cas(
        '5a · un lasso qui entoure DEUX traits les prend tous les deux',
        `sélection = 2 sur ${ANGLES_DEUX.length} angles`,
        `perdus dès : ${perdus.length === 0 ? 'aucun' : deg(perdus[0]) + '°'}`,
        perdus.length === 0,
      )
      /**
       * ⚠️ CE CAS EST RETOURNÉ, et c'est ce qu'il prouve qui compte.
       *
       * Il demandait « normaliser min/max dans `query` suffirait-il ? » et
       * rougissait — ce qui donnait un banc rouge pour une VÉRITÉ. Il assère
       * maintenant cette vérité : NON, ça ne suffit pas. Le rectangle normalisé
       * reste plus PETIT que celui des quatre coins entre 17° et 46° : il ne
       * s'inverse plus, mais il perd encore des traits, en silence et sans
       * qu'aucune borne ne le signale.
       *
       * C'est le correctif évident, et il était faux. Le garder ÉPINGLÉ ici
       * empêche qu'on le reprenne : le jour où quelqu'un « simplifiera » les
       * quatre coins en une normalisation, ce cas tombera.
       */
      j.cas(
        '5b · normaliser min/max NE SUFFIT PAS — il faut les quatre coins',
        'le rectangle normalisé DIFFÈRE de celui des 4 coins à au moins un angle (sinon la normalisation aurait suffi et les 4 coins seraient du zèle)',
        `écarts normalisé ≠ 4 coins : ${ecarts.map((a) => deg(a) + '°').join(', ') || 'aucun'}`,
        ecarts.length > 0,
      )
      await planter(page, cdp)
    }

    /* ── CONTRE-PREUVES : le lasso qui rate DOIT rendre 0 aux deux angles ── */
    // ⚠️ CELLE DE 0° EST LA DISCRIMINANTE : à 90° tout rend 0, donc une
    // contre-preuve qui tombe là ne prouve pas que l'instrument sait dire non
    // — elle est jouée parce que l'exigence est « 0 aux DEUX angles », et lue
    // pour ce qu'elle vaut. C'est à 0°, où le chemin marche, qu'un lasso qui
    // rate DOIT rendre 0 pendant que celui qui entoure rend 1.
    for (const a of [0, Q]) {
      await page.keyboard.press('Escape')
      await frame(page, 2)
      const pose = await poser(page, a)
      const b = await bboxTraits(page)
      const r = rectAutour(b.trait, MARGE, A_COTE[0], A_COTE[1])
      const sur = dansLaFenetreSure(r)
      // Le vide DOIT être vide : la même preuve au pixel, décalée avec le lasso.
      const vide = await encreSous(page, b.trait.med, A_COTE)
      const m = sur ? await lasso(page, cdp, navs, r) : null
      const raison = !sur
        ? 'PRÉMISSE FAUSSE — le lasso à côté sort de la fenêtre sûre'
        : m.obstacle !== null
          ? `PRÉMISSE FAUSSE — ${m.obstacle}`
          : Math.abs(pose.rad - a) > ANGLE_EPS
            ? `PRÉMISSE FAUSSE — angle ${pose.rad}`
            : vide.erreur !== undefined
              ? `PRÉMISSE FAUSSE — ${vide.erreur}`
              : vide.part > 0
                ? `PRÉMISSE FAUSSE — ${(vide.part * 100).toFixed(0)} % d’encre sous le lasso « à côté » : il ne rate rien`
                : chevauche(r, b.trait)
                  ? 'PRÉMISSE FAUSSE — le lasso « à côté » chevauche la bbox du trait'
                  : null
      j.cas(
        `CP · à ${deg(a)}°, « un lasso posé À CÔTÉ sélectionne quand même »`,
        'sélection ≥ 1 sur un lasso qui rate volontairement le trait',
        raison ?? resume(m),
        raison === null && m.selection >= 1,
        { contrePreuve: true },
      )
    }

    /* ── DISCRIMINATION : LEGACY, où `selectionCandidates` n'interroge PAS l'index ── */
    {
      // `?legacy=1` fait rendre `mounted` à `selectionCandidates` (main.ts) : la
      // requête d'index — les deux lignes suspectes — n'est pas prise. Si le
      // lasso sélectionne LÀ à 90° et pas en chunké, la cause est localisée dans
      // ces deux lignes et nulle part ailleurs.
      const depL = await planter(page, cdp, '?seed=1&legacy=1')
      const poseL = await poser(page, Q)
      const bL = await bboxTraits(page)
      const rL = rectAutour(bL.trait, MARGE)
      const encreL = await encreSous(page, bL.trait.med)
      const mL = dansLaFenetreSure(rL) ? await lasso(page, cdp, navs, rL) : null
      const raisonL = garde(mL, {
        angle: Q, angleAtteint: poseL.rad, encre: encreL,
        dedans: contient(rL, bL.trait),
        semisDehors: bL.autres.every((s) => !chevauche(rL, s)),
      })
      j.cas(
        '3 · discrimination — le MÊME geste à 90° en `?legacy=1` (sans requête d’index)',
        'sélection ≥ 1 : le chemin legacy ne passe pas par les deux lignes suspectes',
        raisonL ?? `${resume(mL)} · outil ${depL.outilModele}`,
        raisonL === null && mL.selection >= 1,
      )
    }

    /* ── LE GESTE RÉEL : `R` maintenu + glissement, pas la fenêtre de banc ── */
    {
      await planter(page, cdp)
      // Ancre au centre : `setAngleAround` garde le point monde sous l'ancre, donc
      // le trait tourne autour de lui-même. Bras vers la droite puis quart de tour
      // vers le bas : le snap 90° de `nav.ts` (±3°) doit poser π/2 EXACTEMENT.
      await page.keyboard.down('r')
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: CX, y: CY, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' })
      const R = 200
      for (let i = 0; i <= 40; i++) {
        const t = (i / 40) * Q
        await cdp.send('Input.dispatchMouseEvent', {
          type: 'mouseMoved', x: CX + Math.cos(t) * R, y: CY + Math.sin(t) * R,
          button: 'left', buttons: 1, pointerType: 'mouse',
        })
      }
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: CX, y: CY + R, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })
      await page.keyboard.up('r')
      await frame(page, 3)
      const rot = await page.evaluate(() => window.__encre.rotation())
      const bR = await bboxTraits(page)
      const rR = bR.trait === null ? null : rectAutour(bR.trait, MARGE)
      const encreR = rR === null ? { erreur: 'aucun trait' } : await encreSous(page, bR.trait.med)
      const mR = rR !== null && dansLaFenetreSure(rR) ? await lasso(page, cdp, navs, rR) : null
      const raisonR = Math.abs(rot.rad - Q) > 1e-6
        ? `PRÉMISSE FAUSSE — le geste R+glissement a posé ${rot.deg}° au lieu de 90° (snap non accroché)`
        : garde(mR, {
            angle: Q, angleAtteint: rot.rad, encre: encreR,
            dedans: rR !== null && contient(rR, bR.trait),
            semisDehors: bR.autres.every((s) => !chevauche(rR, s)),
          })
      j.cas(
        '4 · atteignable À LA MAIN — `R` maintenu + glissement jusqu’au cran 90°',
        'sélection ≥ 1 après une rotation faite au VRAI geste (nav.ts), pas par la fenêtre de banc',
        raisonR ?? `${rot.deg}° (pastille « ${rot.pastilleTexte} ») · ${resume(mR)}`,
        raisonR === null && mR.selection >= 1,
      )
    }

    /* ── la page a-t-elle tenu ? ── */
    j.cas(
      'page saine', '0 erreur JS, 0 rechargement PENDANT une mesure',
      `${erreurs.length === 0 ? '0 erreur' : erreurs.join(' | ')} · ${navs.length} navigation(s) au total`,
      erreurs.length === 0,
    )
  } finally {
    await fermer()
  }
})
