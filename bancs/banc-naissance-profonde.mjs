/**
 * BANC DE LA NAISSANCE PROFONDE (zoom ∞, phase 2, T2b-2/T4) — le seul banc du
 * dépôt où de l'encre NAÎT hors de la racine.
 *
 * Il existe parce que `banc:etage` § 11 portait la réserve exacte de ce qui
 * manquait : « cette tranche ne fait naître aucun trait hors racine […] le test
 * "dessiner profond, recharger, l'encre est là" appartient à la tranche qui
 * rendra la naissance profonde possible, et l'écrire maintenant serait un banc
 * qui se félicite d'un état qu'il a lui-même rendu trivial ». La levée est
 * faite ; le voici.
 *
 * ═══════════════ CE QU'IL MESURE, ET POURQUOI CE PROTOCOLE-LÀ ═══════════════
 *
 * ⚠️ **LE DÉCOR EST LOIN DE L'ORIGINE DU MONDE, ET C'EST OBLIGATOIRE.** Près de
 * l'origine, la racine est DÉJÀ exacte : la résolution d'un f64 au voisinage de
 * 0 est absurdement fine, et un banc planté là mesurerait « profond = racine »
 * — c'est-à-dire rien. Le mur du chantier est la RÉSOLUTION REPRÉSENTABLE sous
 * la pointe : `ulp(x) × zoom` px écran, où `ulp(x) = |x| × 2⁻⁵²`. À `LOIN` et au
 * zoom de la plongée, elle vaut plusieurs pixels à la racine (le trait est
 * quantifié, c'est le CONSTAT N°22) et ~10⁻¹¹ px dans le nœud. C'est cette
 * grandeur — et son RAPPORT entre les deux traits, mesuré dans le même run —
 * que le banc publie.
 *
 * Les deux traits sont posés dans la MÊME session, l'un à la racine avant la
 * plongée, l'autre dans le nœud après : le contraste ne compare donc pas deux
 * builds ni deux réglages, mais deux référentiels sous la même caméra.
 *
 * ═══════════════════════════ LES ORACLES, EN ORDRE ═══════════════════════════
 *
 *  1. LA PLONGÉE (garde de prémisse) : la caméra a bien basculé — `node ≠ 0`,
 *     `etage === 1`. Sans elle, tout ce qui suit décrirait un document plat.
 *  2. LA NAISSANCE : le trait neuf porte le nœud du REGARD, et ce nœud est
 *     MATÉRIALISÉ (il entre dans `entrees()`, donc il partira au fichier).
 *  3. LA RÉSOLUTION : la promesse du chantier, en px écran, avec son contraste.
 *  4. LE RENDU : l'encre est À L'ÉCRAN (comptée à l'export, pas déduite d'un
 *     compteur de meshes) et l'étendue publiée par `precisionEcran()` tient.
 *  5. LE DISQUE (IndexedDB) : rechargement de la page, le trait revient avec
 *     son nœud, la table est restaurée, l'empreinte du document est la même.
 *  6. LE FICHIER (`.encre`) : export → import, mêmes nœuds — sur du VRAI, là où
 *     `banc:encre-noeuds` doit fabriquer son fichier profond à la main.
 *  7. LES CHEMINS CONVERTIS PAR T1/T2 : le trait profond se SÉLECTIONNE et se
 *     GOMME (la pioche cherche dans le bon nœud).
 *  8. LE REFUS À CHEVAL (dettes B1-B3) : une sélection qui mêle un trait de
 *     racine et un trait profond ne bouge PAS, et ne laisse aucun résidu — ce
 *     qui se prouve en faisant réussir le geste SUIVANT.
 *  9. LA REMONTÉE : à la racine, l'encre profonde disparaît proprement ; en
 *     redescendant au même endroit, elle revient.
 * 10. LA STRUCTURE, PLUS UN GARDE-FOU (T4) : le garde-fou `log₂ zoomₐ ≤ 48`
 *     est RETIRÉ — à 10¹⁵ on reste à Δ = 1 parce que 2⁵⁰ tient dans un étage
 *     (le second exige 2⁶⁴), et `banc:profondeur` descend à 10^40.
 * 11. LA BUTÉE DU DOCUMENT : `plafondZoom` est une grandeur de RACINE, et le
 *     `drawZoom` LOCAL du trait profond doit y être converti (n°50).
 *
 * ⚠️ SANS `?seed=` — c'est la seule façon d'avoir une persistance vivante (le
 * mode semis la coupe). Le contexte Playwright fournit une IndexedDB VIERGE et
 * ÉPHÉMÈRE, sur un port qui n'est pas celui de Reda : son document n'est jamais
 * touché.
 */

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, etat, obstacle, recharger, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

const W = 1280
const H = 800
const CX = 640
const CY = 400

/**
 * LA DISTANCE À L'ORIGINE DU MONDE, en unités monde. 10⁶ n'est pas un chiffre
 * décoratif : à `Z_PROFOND`, `ulp(10⁶) × zoom = 10⁶ × 2⁻⁵² × 5·10¹⁰ ≈ 11 px`
 * d'écran — le trait de racine est alors quantifié par pas de onze pixels,
 * c'est-à-dire visiblement cassé, tandis que le nœud ramène la même grandeur à
 * ~10⁻¹¹ px. Plus près, le contraste s'évanouit et le banc ne mesurerait rien ;
 * plus loin, on ne prouverait pas mieux.
 */
const LOIN = 1e6

/**
 * LE ZOOM DE LA PLONGÉE. Au-dessus de `2³² ≈ 4,29·10⁹` (donc la bascule a lieu)
 * et sous `RATIO_MAX × 1 = 10¹¹`, la butée d'un document dont l'encre a été
 * tracée à ×1 : viser plus haut ferait buter le zoom AVANT la plongée, et le
 * banc mesurerait sa propre butée. 5·10¹⁰ laisse un facteur 2 sous elle.
 */
const Z_PROFOND = 5e10

/** Le seuil `A_HAUT` de la phase 1 (px écran) — repris de `src/etage.ts`, où il
 * fait foi. Un trait dont `A` est dessous se rend SANS ré-ancrage. */
const A_HAUT = 8.4e5
/** Le plafond du zoom du document : `RATIO_MAX` de `main.ts`. */
const RATIO_MAX = 1e11
/** Débounce d'écriture de `persist` (ms) — on attend toujours plus. */
const DEBOUNCE_MS = 800

/** Résolution représentable TOLÉRÉE sous la pointe, en px écran. Un dixième de
 * pixel est la limite de ce que l'œil ne voit pas bouger ; le nœud rend
 * ~10⁻¹¹, donc l'assertion n'est pas satisfaite « de justesse ». */
const RESOLUTION_MAX_PX = 0.1
/** Rapport MINIMAL exigé entre la résolution du trait de racine et celle du
 * trait profond. 10⁵ est très en dessous du 2³² théorique : le banc ne parie
 * pas sur le facteur exact, il exige que les deux régimes soient d'ordres
 * différents. */
const RAPPORT_MIN = 1e5

/**
 * LA BANDE D'ÉCRAN où vit l'encre PROFONDE (px, y). Le trait de racine est tracé
 * en `CY − 120`, le profond en `CY + 120` : compter dans cette bande-ci, c'est
 * compter l'encre du nœud et elle seule, quel que soit ce que la racine fait
 * ailleurs à l'écran.
 */
const BANDE_PROFOND = [CY + 60, CY + 180]

/**
 * BORNES DE `precisionEcran()` au § 4bis. `pireEtendue` est en px d'écran : la
 * diagonale de la fenêtre vaut 1 509 px, donc 10⁴ laisse une marge large tout en
 * attrapant l'ordre de grandeur que la sonde de T3 dénonçait (4,9·10¹³ px pour
 * un mesh sans triangle). `erreurPx` est ce que l'étendue vaut une fois passée
 * au quantum f32 : un dixième de pixel est la limite du visible.
 */
const ETENDUE_MAX_PX = 1e4
const ERREUR_MAX_PX = 0.1

/** Borne BASSE des résolutions mesurées (n°107) : `res` est un produit dont un
 * `vueZoom` dégénéré à 0 — ou un `poserVue` qui refuserait — ferait un zéro, et
 * « 0 ≤ 0,1 px » passerait pour une excellente nouvelle. On borne des DEUX
 * côtés : sous 10⁻³⁰ px, ce n'est plus une résolution, c'est une panne. */
const RESOLUTION_MIN_PX = 1e-30

/**
 * LE NOMBRE TOTAL DE CAS de ce banc — et il n'est pas recopié à la main dans les
 * messages d'abandon, il se SOUSTRAIT du nombre de cas réellement joués.
 *
 * ⚠️ La première version annonçait « 20 cas non joués » là où il y en avait 28 :
 * deux nombres écrits en dur au moment où le banc en comptait moins, et jamais
 * remis à jour. Un compte de non-joués faux est pire qu'absent — c'est le
 * chiffre par lequel on saurait ce que le banc n'a PAS vérifié (n°124). Il est
 * donc dérivé, et sa valeur annoncée est elle-même vérifiée par le dernier cas
 * du run complet.
 */
const CAS_TOTAL = 45
let joues = 0
/** Cas qu'un abandon en amont a empêché de jouer — le code de sortie les porte. */
let nonJoues = 0

/* ─────────────────────────────── outillage ─────────────────────────────── */

/**
 * ⚠️ CES DEUX HELPERS SONT DES JUMEAUX de ceux de `banc-etage.mjs` (n°66), et
 * c'est délibéré : ce fichier-là joue son banc au CHARGEMENT du module (`await
 * jouer(…)` au niveau supérieur), donc l'importer pour ses helpers rejouerait
 * mille cinq cents cas. Ils sont assez courts pour être relus, et toute règle
 * de zoom qui changerait chez l'un doit changer chez l'autre.
 */
const dodo = async (page, ms = 400) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}
/** Pose le zoom SANS geste : `zoomAtDirect` est l'écrivain direct, celui que le
 * pincement emprunte — et le seul par lequel la bascule d'étage soit exercée. */
const poserZoom = async (page, z) => {
  await page.evaluate((zz) => {
    const c = window.__encre.camera
    c.zoomAtDirect(600, 400, zz / c.tzoom)
  }, z)
  await dodo(page, 300)
}

/** L'état d'étage de la caméra, tel que le moteur le porte. */
const etageCam = (page) => page.evaluate(() => window.__encre.etageCam())

/**
 * `precisionEcran()`, LUE APRÈS AVOIR SALI LA CAMÉRA — et c'est un correctif,
 * pas une précaution (n°101/126, et la sonde de T3 avait déjà payé celui-ci).
 *
 * Ces compteurs (`vus`, `pireA`, `pireEtendue`, `source`) sont relevés PAR
 * `refreshVisible`, qui ne tourne que sur une caméra `dirty`. Les lire sur une
 * caméra propre rend `vus: 0 · pireEtendue: 0 · source « champ »` — un
 * instrument qui ne regarde rien, et dont le zéro se lit comme une bonne
 * nouvelle. Mesuré : c'est exactement ce que la première version de ce banc
 * publiait au run SAIN, et le cas passait.
 *
 * Un `panDirect` d'un pixel, puis retour : la caméra est sale, la passe tourne,
 * les compteurs décrivent la pose qu'on veut mesurer. L'aller-retour est exact
 * (deux translations opposées de la même valeur).
 */
const precision = async (page) => {
  // L'aller-retour rend `pose` AU BIT (deux translations opposées de la même
  // valeur) — et on le VÉRIFIE plutôt que de l'affirmer : le bloc d'accroche qui
  // suit trace à des coordonnées d'écran fixes, donc une caméra revenue 2 px à
  // côté déplacerait sa cible sans que rien ne le dise (n°102).
  const retour = await page.evaluate(() => {
    const c = window.__encre.camera
    const av = [c.x, c.y]
    c.panDirect(2, 0)
    c.panDirect(-2, 0)
    return { revenue: c.x === av[0] && c.y === av[1], x: c.x, y: c.y }
  })
  await dodo(page, 250)
  const p = await page.evaluate(() => window.__encre.reancrage().precision)
  return p === null ? null : { ...p, camRevenue: retour.revenue }
}

/** Les nœuds tels que le DOCUMENT les porte (jamais le rendu, n°48). */
const noeuds = (page) => page.evaluate(() => window.__encre.noeuds())

/**
 * LE DOCUMENT, trait par trait — et pour chacun, LA GRANDEUR DU CHANTIER :
 * `A` (px écran entre l'origine du trait et le centre de la vue, dans les
 * unités de SON nœud) et la RÉSOLUTION représentable sous la pointe.
 *
 * Les deux se lisent par `camera.poserVue(nd)`, c'est-à-dire par le MÊME chemin
 * que le rendu (`layoutStroke`) : une seconde dérivation mesurerait autre chose
 * que ce qui est à l'écran (n°66).
 */
const traits = (page) =>
  page.evaluate(() => {
    const c = window.__encre.camera
    return window.__encre.strokes
      .filter((s) => !s.deleted)
      .map((s) => {
        const nd = s.nd ?? 0
        const ok = c.poserVue(nd)
        const A = ok ? Math.hypot(s.originX - c.vueX, s.originY - c.vueY) * c.vueZoom : null
        // `ulp` d'un f64 de cette magnitude, ramené en px ÉCRAN par le zoom du
        // MÊME nœud : c'est « de combien saute la position quand le dernier bit
        // change », donc exactement ce que le zoom profond met en péril.
        const res = ok ? Math.max(Math.abs(s.originX), Math.abs(s.originY)) * 2 ** -52 * c.vueZoom : null
        return {
          id: s.id,
          nd,
          ndBrut: s.nd,
          originX: s.originX,
          originY: s.originY,
          drawZoom: s.drawZoom,
          loupe: s.loupe === true,
          A,
          res,
        }
      })
  })

/**
 * L'encre RÉELLEMENT à l'écran, DANS UNE BANDE horizontale — les pixels
 * non-fond de l'export de la vue. Le DOCUMENT dit ce qui existe ; ceci dit ce
 * qui se voit (les deux questions sont distinctes, n°48 dans les deux sens).
 *
 * ⚠️ LA BANDE N'EST PAS UN CADRAGE DE CONFORT : les deux traits vivent à des
 * hauteurs d'écran différentes (racine en haut, profond en bas), et c'est ce
 * qui permet de compter l'encre DU NŒUD sans compter celle de la racine. Un
 * comptage plein écran rendait « 1886 px » aussi bien à la profondeur qu'à la
 * racine — deux états différents sous le même chiffre (n°85).
 */
const pixelsEncre = (page, y0 = BANDE_PROFOND[0], y1 = BANDE_PROFOND[1]) =>
  page.evaluate(
    async ([a, b]) => {
      const E = window.__encre
      const r = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!r.ok) return { erreur: `export refusé : ${r.refus}` }
      // Le fond du canevas, lu sur un coin — jamais une constante en dur : le
      // thème peut le changer sous le banc.
      const fond = E.exportPixel(2, 2)
      let n = 0
      for (let y = a; y < b; y += 2) {
        for (let x = 40; x < 1240; x += 2) {
          const p = E.exportPixel(x, y)
          if (p === null) continue
          if (Math.max(Math.abs(p[0] - fond[0]), Math.abs(p[1] - fond[1]), Math.abs(p[2] - fond[2])) > 24) n++
        }
      }
      return { n }
    },
    [y0, y1],
  )

/** Un tracé, avec sa garde d'obstacle : un geste qui tombe sur la barre
 * d'outils ne dessine rien, et le banc mesurerait l'absence d'un trait qu'il
 * croit avoir tracé. */
async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) return gene
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 350)
  return null
}

/** Le titre EXACT du bouton « gomme vectorielle » — copié de
 * `banc-gomme-ordre.mjs`, où il fait foi. Un préfixe suffirait aujourd'hui et
 * casserait au prochain ajout de gomme (n°F5). */
const TITRE_GOMME_TRAIT = 'Retire le trait entier touché (gomme vectorielle)'
/** …et celui de la gomme PIXEL, relevé dans `src/tools.ts` pour la même raison. */
const TITRE_GOMME_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'

/** Choisit un mode de gomme par la barre (le geste de l'utilisateur : un
 * second tap ouvre la bibliothèque) et rend le mode que le MODÈLE porte —
 * l'appelant compare, il ne suppose pas. UNE fonction pour les deux modes : ils
 * ne diffèrent que par le titre du bouton (n°66). */
async function choisirGomme(page, titre) {
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${titre}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
  return page.evaluate(() => window.__encre.tools.eraserMode)
}
const gommeAuTrait = (page) => choisirGomme(page, TITRE_GOMME_TRAIT)

/* ─────────── le coup de gomme PIXEL (bloc G, tâche 4 du 28/09) ─────────── */

/** Le pinceau du trait gommé, et la gomme qui le traverse de part en part :
 * plus large que lui, pour qu'une DÉCOUPE franche soit le résultat attendu
 * (traversée pleine, la seule que la règle unique découpe — n°161). */
const TAILLE_G = 30
const GOMME_G = 40
/** L'abscisse du passage de la gomme, et la demi-taille du rectangle mesuré
 * AU CŒUR de l'entaille (24 × 12 px) : loin des bords de la gomme et du trait,
 * donc sans anticrénelage — « effacé » y veut dire zéro, pas « moins ». */
const XG = 640
const DEMI_G = [12, 6]
/** Tolérance de couleur par canal — celle de `banc-gomme-destructive`. */
const TOL_G = 40
/** Seuils ANNONCÉS : l'encre du cœur doit être pleine avant (≥ 90 % de l'aire)
 * et tomber sous 10 % pendant et après. L'écart est de tout ou rien — une
 * entaille ne « s'entrouvre » pas —, et la marge absorbe la rastérisation. */
const PLEIN_G = 0.9
const VIDE_G = 0.1
/** Bloc H : le zoom de RACINE où le trait ancêtre est tracé — sous `2³² ≈
 * 4,29·10⁹`, donc encore au nœud 0 — puis ×4 le fait basculer dans un nœud. Et
 * l'écart qui l'éloigne du décor (unités monde) : une zone VIERGE, loin du nœud
 * de la plongée, pour que la bascule ouvre un nœud neuf sans encre d'autrui. */
const Z_BORD = 3e9
const ECART_H = 1e5

/**
 * L'ENCRE D'UN RECTANGLE, PAR LA CAPTURE — le seul instrument qui voie
 * l'aperçu de gomme : il creuse par le tampon de PROFONDEUR, et ni l'export (le
 * DOCUMENT) ni `extract.pixels` (une cible sans depth) ne le montrent (n°160,
 * `banc-gomme-destructive`, helper `ecran`). Compte les px à ±`TOL_G` de la
 * couleur du trait ; l'anneau du curseur est hors du rectangle (le geste finit
 * 104 px plus bas).
 */
const encreCapture = async (page, hex, r) => {
  const [x0, y0, x1, y1] = r
  const buf = await page.screenshot({ type: 'png', clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } })
  return page.evaluate(
    async ([b64, hx, w, h, tol]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data
      const v = parseInt(hx.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      // UN point par px ÉCRAN, même si la capture est en 2× (DPR).
      const k = cv.width / w
      let n = 0
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (Math.min(cv.height - 1, Math.round(y * k)) * cv.width + Math.min(cv.width - 1, Math.round(x * k))) * 4
          let m = 0
          for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(d[i + c] - enc[c]))
          if (m <= tol) n++
        }
      }
      return n
    },
    [buf.toString('base64'), hex, x1 - x0, y1 - y0, TOL_G],
  )
}

/** La même question posée au DOCUMENT, par l'export — ce qui reste APRÈS le
 * relâché, sans curseur ni aperçu. */
const encreExport = (page, hex, r) =>
  page.evaluate(
    async ([[x0, y0, x1, y1], hx, tol]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return -1
      const v = parseInt(hx.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      let n = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const p = E.exportPixel(x, y)
          if (p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol) n++
        }
      }
      return n
    },
    [r, hex, TOL_G],
  )

/** Un trait ÉPAIS au pinceau, horizontal à la hauteur `y`, en `n` points —
 * rend son obstacle éventuel et le trait tel que le DOCUMENT le porte. */
async function traitEpais(page, cdp, y, n = 45) {
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, TAILLE_G)
  const obsTrait = await tracer(page, cdp, segment(200, y, 1100, y, n, 0.9))
  const t = await page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
    const s = v[v.length - 1]
    return { id: s.id, nd: s.nd ?? 0, loupe: s.loupe === true, hex: `#${(s.color >>> 0).toString(16).padStart(6, '0')}` }
  })
  return { obsTrait, t }
}

/**
 * UN COUP DE GOMME PIXEL EN TRAVERS du trait `t`, dont l'axe est à la hauteur
 * `y` À L'ÉCRAN, mesuré PENDANT (geste laissé en cours, capture) puis APRÈS le
 * relâché (export + bilan + document). Séparé du tracé pour que le trait puisse
 * changer de repère entre les deux (bloc H : tracé à la racine, gommé depuis un
 * nœud).
 *
 * `[haut, bas]` : la course du geste de part et d'autre de l'axe, en px écran.
 * Elle doit DÉBORDER le trait affiché de plus que le rayon de la gomme : un
 * embout de bande qui ne fait qu'EFFLEURER le bord crée une section partielle
 * ENTRE deux points, que ni T1 ni la règle unique ne voient, et la découpe
 * rebouche l'entaille (mesuré à la racine comme en profondeur, rapport 4b).
 */
async function gommerEnTravers(page, cdp, t, y, [haut, bas] = [90, 110]) {
  const R = [XG - DEMI_G[0], y - DEMI_G[1], XG + DEMI_G[0], y + DEMI_G[1]]
  const aire = 4 * DEMI_G[0] * DEMI_G[1]
  const avant = await encreCapture(page, t.hex, R)
  const avantExport = await encreExport(page, t.hex, R)
  const mode = await choisirGomme(page, TITRE_GOMME_PIXEL)
  await reglerTaille(page, GOMME_G)
  const g = segment(XG, y - haut, XG, y + bas, 20, 0.9)
  const obsGomme = await obstacle(page, g)
  let pendant = -1
  if (obsGomme === null) {
    // LE GESTE EST LAISSÉ EN COURS : l'aperçu ne vit que là.
    await geste(cdp, g, { type: 'pen', sansRelache: true })
    await frame(page, 3)
    pendant = await encreCapture(page, t.hex, R)
    await relacher(cdp, XG, y + bas, 'pen')
    await dodo(page, 700)
  }
  const bilan = await page.evaluate(() => window.__encre.gomme())
  const apres = await encreExport(page, t.hex, R)
  // L'écran aussi, APRÈS : si export et capture divergent, c'est un chemin de
  // rendu qui ment, pas la découpe (n°48 dans l'autre sens).
  const apresCapture = await encreCapture(page, t.hex, R)
  const doc = await page.evaluate((id) => {
    const E = window.__encre
    const vivants = E.strokes.filter((s) => !s.deleted)
    return {
      parentVivant: vivants.some((s) => s.id === id),
      neufs: vivants.filter((s) => s.id > id && !s.erase).map((s) => s.nd ?? 0),
      // OÙ la coupe est tombée : l'étendue ÉCRAN (x) de chaque morceau, projetée
      // par la triade de SON nœud (`noeudVersEcran`, le chemin du rendu). Un
      // morceau qui couvre `XG` dit « découpé, mais à côté ».
      etendues: vivants
        .filter((s) => s.id > id && !s.erase)
        .map((s) => {
          const c = E.camera
          if (!c.noeudVersEcran(s.originX, s.originY, s.nd ?? 0)) return null
          const ex = c.ecrX
          const k = c.vueZoom / s.drawZoom
          let a = Infinity
          let b = -Infinity
          for (let i = 0; i < s.points.length; i += 3) {
            a = Math.min(a, ex + s.points[i] * k)
            b = Math.max(b, ex + s.points[i] * k)
          }
          return [Math.round(a), Math.round(b)]
        }),
      bandes: vivants.filter((s) => s.erase).map((s) => s.nd ?? 0),
      composite: E.state().composite,
      node: E.etageCam().node,
    }
  }, t.id)
  return { obsGomme, R, aire, avant, avantExport, mode, pendant, apres, apresCapture, bilan, doc }
}

/**
 * UN COUP DE GOMME PIXEL EN TRAVERS D'UN TRAIT ÉPAIS NEUF, tracé à la hauteur
 * `y` dans le repère COURANT de la caméra.
 *
 * Le même bloc sert en profondeur et à la racine : le contrôle racine est ce
 * qui prouve que l'instrument SAIT voir un effacement — sans lui, un rouge en
 * profondeur ne dirait pas si c'est le moteur ou la mesure qui ne voit rien.
 */
async function coupDeGommePixel(page, cdp, y) {
  const { obsTrait, t } = await traitEpais(page, cdp, y)
  return { obsTrait, t, ...(await gommerEnTravers(page, cdp, t, y)) }
}

/** Emmène la caméra LOIN de l'origine du monde, à zoom 1, sans inertie —
 * `x`/`tx` ensemble, sinon le lissage la ramène pendant le tracé. */
const allerLoin = (page, v) =>
  page.evaluate((L) => {
    const c = window.__encre.camera
    c.stopGlide()
    c.zoomAtDirect(600, 400, 1 / c.tzoom)
    c.x = L
    c.y = L
    c.tx = L
    c.ty = L
  }, v)

await jouer('BANC DE LA NAISSANCE PROFONDE (zoom ∞, T2b-2/T4)', async (j) => {
  /** Le seul chemin par lequel un cas est publié — il COMPTE, pour que le
   * nombre de cas non joués d'un abandon soit dérivé et jamais recopié. */
  const cas = (...a) => {
    joues++
    return j.cas(...a)
  }
  /** Abandon : on dit ce qui manque ET combien de cas cela emporte. */
  const abandonner = (raison) => {
    nonJoues = CAS_TOTAL - joues
    j.note(`${raison} — les ${nonJoues} cas suivants n’ont PAS été joués`)
  }
  // SANS query : la persistance doit vivre (c'est l'oracle n°5).
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '', w: W, h: H })
  try {
    /* ══ 0. LE DÉCOR — un document VIDE, une caméra LOIN, un trait de RACINE ══ */
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 18)
    await allerLoin(page, LOIN)
    await dodo(page, 300)
    const obsRacine = await tracer(page, cdp, segment(300, CY - 120, 900, CY - 120, 40, 0.9))
    const av = await etageCam(page)
    const t0 = await traits(page)
    cas(
      'prémisse · un trait de RACINE, tracé loin de l’origine du monde',
      `1 trait, nd absent, |origine| ≈ ${LOIN}, caméra au nœud 0`,
      obsRacine !== null
        ? `OBSTACLE : ${obsRacine}`
        : `${t0.length} trait(s) · nd ${JSON.stringify(t0.map((t) => t.ndBrut))} · originX ${t0[0]?.originX?.toExponential(3)} · node ${av.node}`,
      obsRacine === null &&
        t0.length === 1 &&
        t0[0].ndBrut === undefined &&
        Math.abs(t0[0].originX - LOIN) < 1e4 &&
        av.node === 0,
    )
    if (obsRacine !== null || t0.length !== 1) {
      abandonner('LE DÉCOR N’EST PAS PLANTÉ')
      return
    }

    /* ══ 1. LA PLONGÉE — garde de prémisse de tout ce qui suit ══ */
    await poserZoom(page, Z_PROFOND)
    const plonge = await etageCam(page)
    const premisseOk = plonge.node !== 0 && plonge.etage === 1
    cas(
      '1 · la caméra a BASCULÉ d’un étage',
      `node ≠ 0, etage 1, zoom total ≈ ${Z_PROFOND.toExponential(1)}`,
      `node ${plonge.node} · etage ${plonge.etage} · zoomTotal ${plonge.zoomTotal.toExponential(3)} · zoomLocal ${plonge.zoomLocal.toExponential(3)} · bascules ${plonge.bascules}`,
      premisseOk,
    )
    if (!premisseOk) {
      abandonner('LA PLONGÉE N’A PAS EU LIEU')
      return
    }

    /* ══ 2. LA NAISSANCE — le trait neuf porte le nœud du REGARD ══ */
    const obsProfond = await tracer(page, cdp, segment(340, CY + 120, 940, CY + 120, 40, 0.9))
    const t1 = await traits(page)
    const profond = t1.find((t) => t.id !== t0[0].id)
    const racine = t1.find((t) => t.id === t0[0].id)
    cas(
      '2 · le trait NAÎT dans le nœud de la caméra',
      `2 traits, le neuf porte nd = ${plonge.node}`,
      obsProfond !== null
        ? `OBSTACLE : ${obsProfond}`
        : `${t1.length} trait(s) · nd du neuf ${profond?.ndBrut} · nd de l’ancien ${racine?.ndBrut}`,
      obsProfond === null && t1.length === 2 && profond?.nd === plonge.node && racine?.nd === 0,
    )
    const n2 = await noeuds(page)
    cas(
      '2bis · le nœud est MATÉRIALISÉ par cette naissance',
      'le nœud de la caméra figure dans les entrées PERSISTABLES (il n’est plus provisoire)',
      `taille ${n2.taille} · entrees ${JSON.stringify(n2.entrees)}`,
      n2.entrees.some((e) => e.id === plonge.node),
    )

    /* ══ 3. LA RÉSOLUTION SOUS LA POINTE — la promesse du chantier ══ */
    cas(
      '3 · la résolution représentable sous la pointe, dans le NŒUD',
      `dans [${RESOLUTION_MIN_PX.toExponential(0)} ; ${RESOLUTION_MAX_PX}] px écran — bornée des DEUX côtés (n°107)`,
      `${profond?.res?.toExponential(3)} px (origine locale ${profond?.originX?.toExponential(3)})`,
      profond !== undefined &&
        profond.res !== null &&
        profond.res >= RESOLUTION_MIN_PX &&
        profond.res <= RESOLUTION_MAX_PX,
    )
    cas(
      '3bis · …et le CONTRASTE : le même écran, le trait de RACINE',
      `résolution racine ≥ ${RESOLUTION_MAX_PX} px, rapport racine/profond ≥ ${RAPPORT_MIN.toExponential(0)} et FINI`,
      `racine ${racine?.res?.toExponential(3)} px · profond ${profond?.res?.toExponential(3)} px · rapport ${(racine?.res / profond?.res).toExponential(2)}`,
      racine !== undefined &&
        profond !== undefined &&
        profond.res >= RESOLUTION_MIN_PX &&
        racine.res > RESOLUTION_MAX_PX &&
        Number.isFinite(racine.res / profond.res) &&
        racine.res / profond.res >= RAPPORT_MIN,
    )
    cas(
      '3ter · `A` du trait profond tient SOUS le seuil de la phase 1',
      `A ≤ ${A_HAUT.toExponential(1)} px — donc rendu sans ré-ancrage`,
      `A profond ${profond?.A?.toExponential(3)} px (loupe ${profond?.loupe}) · A racine ${racine?.A?.toExponential(3)} px (loupe ${racine?.loupe})`,
      profond !== undefined && profond.A !== null && profond.A <= A_HAUT,
    )

    /* ══ 4. LE RENDU — l'encre est bien à l'écran ══ */
    const px2 = await pixelsEncre(page)
    // ⚠️ CE CAS NE DISCRIMINE PAS LA LEVÉE, et il ne le prétend pas : l'encre
    // tracée à ce zoom serait à l'écran de toute façon (elle naîtrait à la
    // racine, mal résolue mais visible — c'est le cas 3bis qui mesure cette
    // différence-là). Ce qu'il ferme est l'autre moitié de la n°48 : un `nd`
    // juste au DOCUMENT sur une encre que personne ne voit serait une levée pour
    // rien. Il a effectivement rougi pendant cette tranche — le déclencheur de
    // loupe posait une loupe vide sur le trait profond et le champ se vidait.
    cas(
      '4 · l’encre du geste est bien À L’ÉCRAN (le document ne suffit pas)',
      `≥ 200 px non-fond dans la bande [${BANDE_PROFOND.join(', ')}]`,
      px2.erreur ?? `${px2.n} px`,
      px2.erreur === undefined && px2.n >= 200,
    )
    const prec = await precision(page)
    cas(
      '4bis · `precisionEcran()` a REGARDÉ, et ce qu’elle publie tient',
      `caméra REVENUE au bit après le pan de mesure, vus ≥ 1 (sinon l’instrument ne regarde rien, n°101/126), étendue finie et ≤ ${ETENDUE_MAX_PX.toExponential(0)} px, erreur d’écran ≤ ${ERREUR_MAX_PX} px`,
      JSON.stringify(prec),
      prec !== null &&
        prec.camRevenue === true &&
        prec.vus >= 1 &&
        Number.isFinite(prec.pireEtendue) &&
        prec.pireEtendue <= ETENDUE_MAX_PX &&
        Number.isFinite(prec.erreurPx) &&
        prec.erreurPx <= ERREUR_MAX_PX,
    )

    /* ══ 4ter. L'ACCROCHE (Ruler Snap) EN PROFONDEUR ══
     *
     * ⚠️ LE SEUL CAS DU BANC QUI TOUCHE À DE LA GÉOMÉTRIE ENREGISTRÉE. Le point
     * qu'`accrocherAuVoisin` rend n'est pas affiché : `endStroke` l'ÉCRIT dans
     * `livePoints`, donc dans les points du trait, donc sur le disque. Un
     * repère faux y devient une corruption qui survit au rechargement — là où
     * les autres défauts de repère ne font que mal afficher. Aucun banc du dépôt
     * ne jouait l'accroche en profondeur (trou nommé par la garde src).
     */
    // ⚠️ `page.click` DE PLAYWRIGHT, et pas `el.click()` depuis la page : le
    // bouton écoute **`pointerdown`** (main.ts), que la méthode DOM n'émet pas.
    // Mesuré : `traits` restait FAUX et le cas suivant passait quand même — un
    // banc qui aurait certifié l'accroche sans jamais l'armer.
    const accroche = await page.evaluate(() => {
      const btn = document.getElementById('btn-accroche')
      return btn === null ? { absent: true } : { absent: false }
    })
    if (accroche.absent === false) {
      await page.click('#btn-accroche')
      await dodo(page, 200)
      Object.assign(accroche, await page.evaluate(() => {
        const a = window.__encre.accrochage()
        return { traits: a.traits, seuilPx: a.seuilTraitPx }
      }))
    }
    cas(
      '4ter · prémisse — l’accroche des traits est ARMÉE (par son bouton)',
      '`accrochage().traits` vrai, et un seuil d’accroche en px écran',
      JSON.stringify(accroche),
      accroche.absent !== true && accroche.traits === true && accroche.seuilPx > 0,
    )
    // Le geste vise SOUS le seuil, à `seuil/2` du bout gauche du trait profond
    // (340, CY+120) : assez près pour que l'accroche morde, assez loin pour que
    // « elle a mordu » se distingue de « elle n'a rien fait » — la distance
    // finale départage les deux (0 px contre seuil/2).
    const visee = Math.max(4, Math.round((accroche.seuilPx ?? 24) / 2))
    await choisirOutil(page, 'pinceau')
    const obsAcc = await tracer(page, cdp, segment(340 - 200, CY + 120 - 200, 340 - visee, CY + 120 - visee, 30, 0.9))
    const apresAcc = await traits(page)
    const neuf = apresAcc.find((t) => t.id !== t0[0].id && t.id !== profond?.id)
    /** Le trait accroché, mesuré en px ÉCRAN dans SON repère : origine projetée
     * par `noeudVersEcran`, étendue étalée par `vueZoom / drawZoom` — la triade
     * du rendu, pas une seconde dérivation. */
    const geo = await page.evaluate((id) => {
      const c = window.__encre.camera
      const s = window.__encre.strokes[id]
      if (s === undefined) return null
      const nd = s.nd ?? 0
      if (!c.noeudVersEcran(s.originX, s.originY, nd)) return null
      const ex = c.ecrX
      const ey = c.ecrY
      let pire = 0
      for (let i = 0; i < s.points.length; i += 3) {
        pire = Math.max(pire, Math.abs(s.points[i]), Math.abs(s.points[i + 1]))
      }
      return { ex, ey, etendueEcran: (pire / s.drawZoom) * c.vueZoom, nd }
    }, neuf?.id ?? -1)
    /**
     * ⚠️ L'ÉTENDUE ATTENDUE EST UN CHIFFRE EXACT, ET C'EST LUI QUI PROUVE QUE
     * L'ACCROCHE A MORDU (n°109/124). Sans cette borne-là, « le geste a raté »
     * et « l'accroche a refusé » rendent le même verdict vert : une géométrie
     * finie l'est aussi quand rien ne s'est accroché.
     *
     * Le calcul, en px écran depuis le PREMIER point du geste (340−200,
     * CY+120−200) : le tracé s'arrête à `visee` px du bout du trait profond,
     * donc **195 px** d'extension si personne n'accroche ; l'accroche ramène ce
     * dernier point EXACTEMENT sur le bout (340, CY+120), soit **200 px**. Les
     * deux régimes sont séparés par 5 px, et la tolérance est de 1.
     * Mesuré : 200,000 au sain · 195 sans morsure · 202,236 quand la naissance
     * est rabattue à la racine (S1, l'accroche mord alors un autre voisin) ·
     * 5,0·10¹⁶ quand le repère de projection est faux (S6).
     */
    const ETENDUE_ACCROCHEE_PX = 200
    cas(
      '4ter-bis · l’accroche MORD en profondeur, et sa géométrie reste FINIE',
      `né à nd = ${plonge.node}, origine projetée dans [−5000, 5000] px, et étendue = ${ETENDUE_ACCROCHEE_PX} ± 1 px — le bout RAMENÉ sur le voisin (195 px s’il ne l’était pas, ~5·10¹⁶ px si le repère est faux)`,
      obsAcc !== null ? `OBSTACLE : ${obsAcc}` : JSON.stringify(geo),
      obsAcc === null &&
        geo !== null &&
        geo.nd === plonge.node &&
        Number.isFinite(geo.ex) &&
        Math.abs(geo.ex) <= 5000 &&
        Math.abs(geo.ey) <= 5000 &&
        Number.isFinite(geo.etendueEcran) &&
        Math.abs(geo.etendueEcran - ETENDUE_ACCROCHEE_PX) < 1,
    )
    // ⌘Z + désarmement : le décor doit revenir à DEUX traits, sinon tout ce qui
    // suit compterait un trait de plus sans le dire.
    await page.keyboard.press('Meta+z')
    await dodo(page, 300)
    await page.click('#btn-accroche')
    await dodo(page, 200)
    const rendu = await traits(page)
    const accApres = await page.evaluate(() => window.__encre.accrochage().traits)
    cas(
      '4ter-ter · …et le décor revient à DEUX traits, accroche désarmée',
      '2 traits (le trait accroché est annulé), `accrochage().traits` faux',
      `${rendu.length} trait(s) · nd ${JSON.stringify(rendu.map((t) => t.nd))} · accroche ${accApres}`,
      rendu.length === 2 && accApres === false,
    )

    /* ══ 11. LA BUTÉE DU DOCUMENT, en unités de RACINE (n°50) ══
     * Ici et pas plus bas : elle se lit sur l'état que la naissance vient de
     * poser, avant que gomme et sélection ne remuent le document. */
    const butee = await etageCam(page)
    /**
     * ⚠️ **CE CAS SATURAIT SUR `MAX_ZOOM`, ET IL NE SATURE PLUS (T4).** La borne
     * arithmétique de 10¹⁵ a été retirée — elle bornait la PROFONDEUR, ce que le
     * §6.0 interdit —, si bien que l'attendu est désormais le plafond de RATIO
     * lui-même : `10¹¹ × 5·10¹⁰ = 5·10²¹`. Le cas y GAGNE en discrimination :
     * il ne lit plus une saturation qui masquait le facteur, mais le produit
     * complet. Sans la conversion en unités de racine, le plafond tomberait à
     * `10¹¹ × 11,6 = 1,16·10¹²` — dix milliards de fois plus bas (mesuré au
     * sabotage S3 de la tranche de la levée).
     */
    const attenduPlafond = RATIO_MAX * plonge.zoomTotal
    cas(
      '11 · la butée du document suit l’encre PROFONDE (drawZoom converti en unités de racine)',
      `plafond = ${RATIO_MAX.toExponential(0)} × ${plonge.zoomTotal.toExponential(2)} = ${attenduPlafond.toExponential(3)} (plus de borne arithmétique depuis T4)`,
      `${butee.plafond.toExponential(3)}`,
      Math.abs(butee.plafond / attenduPlafond - 1) < 1e-6,
    )

    /* ══ 10. LA PROFONDEUR N'EST PLUS BORNÉE PAR UN GARDE-FOU (T4) ══
     *
     * ⚠️ **CE CAS DISAIT L'INVERSE, ET C'EST LA TRANCHE QUI L'A RETOURNÉ.** Il
     * gravait « le garde-fou borne la profondeur à UN étage » — la propriété que
     * T4 supprime. On garde le même geste (pousser le zoom à 10¹⁵) et on assert
     * ce qui est vrai maintenant : à ce zoom-là on est encore à Δ = 1 parce que
     * 10¹⁵ ne fait que 2⁵⁰, et un second étage exige 2⁶⁴ — c'est la STRUCTURE
     * (E = 32) qui le dit, plus une constante de profondeur. La preuve que la
     * borne est levée est ailleurs : `banc:profondeur` descend à 10^40.
     */
    await poserZoom(page, 1e15)
    const fond = await etageCam(page)
    cas(
      '10 · à 10¹⁵ on est à UN étage — par la STRUCTURE (2⁶⁴ pour le second), plus par un garde-fou',
      'etage 1, et le zoom local dans sa bande [2⁻⁴, 2³²)',
      `etage ${fond.etage} · node ${fond.node} · log2 ${fond.log2?.toFixed(2)} · zoomTotal ${fond.zoomTotal.toExponential(3)} · zoomLocal ${fond.zoomLocal.toExponential(3)} · plafond ${fond.plafond.toExponential(2)}`,
      fond.etage === 1 && fond.zoomLocal < 2 ** 32 && fond.zoomLocal >= 2 ** -4,
    )
    await poserZoom(page, Z_PROFOND)

    /* ══ 9. LA REMONTÉE ET LE RETOUR ══ */
    const pxProfond = await pixelsEncre(page)
    await poserZoom(page, 1)
    const haut = await etageCam(page)
    const pxHaut = await pixelsEncre(page)
    cas(
      '9 · à la RACINE, la caméra est remontée et l’encre profonde ne s’y voit plus',
      'node 0, et la BANDE du trait profond est vide (son encre y est 2³² fois sous le pixel)',
      `node ${haut.node} · etage ${haut.etage} · px dans la bande ${pxHaut.n} (à la profondeur : ${pxProfond.n})`,
      haut.node === 0 && pxProfond.n >= 200 && pxHaut.n <= 0.02 * pxProfond.n,
    )
    await poserZoom(page, Z_PROFOND)
    const retour = await etageCam(page)
    const pxRetour = await pixelsEncre(page)
    const tRetour = await traits(page)
    cas(
      '9bis · …et en REDESCENDANT au même endroit, elle revient — au même nœud',
      `node ${plonge.node} ré-ADOPTÉ (pas un nœud de plus), encre revenue à ±20 % des px, table inchangée`,
      `node ${retour.node} · px ${pxRetour.n} vs ${pxProfond.n} · table ${(await noeuds(page)).taille} · nd du trait ${tRetour.find((t) => t.id !== t0[0].id)?.nd}`,
      retour.node === plonge.node &&
        Math.abs(pxRetour.n - pxProfond.n) <= 0.2 * pxProfond.n + 5 &&
        tRetour.find((t) => t.id !== t0[0].id)?.nd === plonge.node,
    )

    /* ══ 7. LES CHEMINS CONVERTIS — sélectionner, puis gommer le trait profond ══ */
    await choisirOutil(page, 'selection')
    await choisirModeSelection(page, 'lasso')
    const lassoProfond = contour(
      [[300, CY + 60], [980, CY + 60], [980, CY + 180], [300, CY + 180], [300, CY + 60]],
      14,
    )
    const obsLasso = await tracer(page, cdp, lassoProfond)
    const selProfond = await etat(page)
    cas(
      '7 · le trait PROFOND se sélectionne (la pioche cherche dans son nœud)',
      '1 trait sélectionné',
      obsLasso !== null ? `OBSTACLE : ${obsLasso}` : `sélection ${selProfond.selection} · traits ${selProfond.traits}`,
      obsLasso === null && selProfond.selection === 1,
    )
    // La GOMME au trait : elle passe par `eraseAt`, l'un des six sites de pioche
    // convertis par T1. Un trait profond qu'elle ne trouverait pas serait de
    // l'encre qu'on ne peut plus retirer. Le mode se choisit PAR LA BARRE, comme
    // dans `banc-gomme-ordre` : un drapeau posé à la main prouverait un chemin
    // que l'utilisateur n'a pas.
    await page.keyboard.press('Escape')
    await dodo(page, 200)
    const mode = await gommeAuTrait(page)
    const obsGomme = await tracer(page, cdp, segment(600, CY + 120, 660, CY + 120, 10, 0.9))
    const apresGomme = await traits(page)
    cas(
      '7bis · …et il se GOMME',
      '1 trait vivant (le trait de racine), le profond est parti — mode « stroke » affirmé',
      obsGomme !== null
        ? `OBSTACLE : ${obsGomme}`
        : `mode ${mode} · ${apresGomme.length} vivant(s) · nd ${JSON.stringify(apresGomme.map((t) => t.ndBrut))}`,
      obsGomme === null && mode === 'stroke' && apresGomme.length === 1 && apresGomme[0].id === t0[0].id,
    )
    // ⌘Z : il revient, avec son nœud — un undo qui le ramènerait à la racine
    // serait une perte d'étage silencieuse.
    await page.keyboard.press('Meta+z')
    await dodo(page, 350)
    const apresUndo = await traits(page)
    cas(
      '7ter · ⌘Z le ramène AVEC son nœud',
      `2 traits, le profond de nouveau à nd = ${plonge.node}`,
      `${apresUndo.length} vivant(s) · nd ${JSON.stringify(apresUndo.map((t) => t.ndBrut))}`,
      apresUndo.length === 2 && apresUndo.some((t) => t.nd === plonge.node),
    )

    /* ══ 8. LE REFUS À CHEVAL (dettes B1-B3) ══
     * ⌘A, et pas un lasso : à ce zoom, le trait de RACINE traverse tout l'écran,
     * donc aucun lasso ne peut l'ENFERMER — il serait « à cheval » sur le
     * polygone et partirait en découpe en attente au lieu d'entrer dans la
     * sélection (mesuré : « sélection 1 » sur un lasso plein écran). « Tout
     * sélectionner » est de toute façon le geste par lequel un utilisateur
     * fabrique cette situation sans le vouloir. */
    await choisirOutil(page, 'selection')
    await choisirModeSelection(page, 'lasso')
    await page.keyboard.press('Meta+a')
    await dodo(page, 300)
    const selTout = await etat(page)
    const avantGlisse = await traits(page)
    cas(
      '8 · prémisse — une sélection À CHEVAL sur deux nœuds existe',
      '2 traits sélectionnés, de deux nœuds différents',
      `sélection ${selTout.selection} · nd ${JSON.stringify(avantGlisse.map((t) => t.nd))}`,
      selTout.selection === 2 && new Set(avantGlisse.map((t) => t.nd)).size === 2,
    )
    // Le glissement : 8 étapes, comme le banc des gestes. Le refus doit coûter
    // ZÉRO déplacement — et le prouver AU BIT, pas « à peu près ».
    await geste(cdp, segment(CX, CY, CX + 160, CY + 90, 8, 0.5), { type: 'pen' })
    await dodo(page, 350)
    const apresGlisse = await traits(page)
    const memeOrigine = avantGlisse.every((t) => {
      const b = apresGlisse.find((u) => u.id === t.id)
      return b !== undefined && b.originX === t.originX && b.originY === t.originY
    })
    cas(
      '8bis · le glissement d’une sélection à cheval ne déplace RIEN',
      'origines identiques AU BIT (aucun trait ne part 2³² fois trop loin)',
      memeOrigine
        ? `${apresGlisse.length} traits, origines inchangées`
        : `DÉPLACÉ : ${JSON.stringify(apresGlisse.map((t) => [t.originX, t.originY]))}`,
      memeOrigine,
    )
    const st8 = await page.evaluate(() => {
      const s = window.__encre.state()
      // `traits` = les VIVANTS, jamais `strokes.length` : le tableau garde les
      // traits supprimés (un ⌘Z laisse son trait avec `deleted`), et comparer un
      // total à un nombre de vivants rendait ce cas faux dès qu'un cas amont
      // annulait quelque chose (mesuré : 3 contre 2).
      return { selection: s.selection, enAttente: s.decoupesEnAttente, nudge: s.nudge, traits: window.__encre.strokes.filter((x) => !x.deleted).length }
    })
    cas(
      '8ter · …et ne laisse AUCUN résidu d’état',
      'aucune découpe en attente, aucune salve de flèches ouverte, aucun trait créé',
      JSON.stringify(st8),
      st8.enAttente === 0 && st8.nudge === false && st8.traits === apresGlisse.length,
    )
    // LA PREUVE QUE LE REFUS N'A RIEN VERROUILLÉ : le geste SUIVANT, sur une
    // sélection HOMOGÈNE, doit réussir. Un banc qui s'arrêterait au « rien n'a
    // bougé » ne distinguerait pas un refus propre d'un moteur bloqué.
    await page.keyboard.press('Escape')
    await dodo(page, 200)
    const obsSeul = await tracer(page, cdp, lassoProfond)
    const avantSeul = await traits(page)
    const cible = avantSeul.find((t) => t.nd === plonge.node)
    await geste(cdp, segment(CX, CY + 120, CX + 120, CY + 160, 8, 0.5), { type: 'pen' })
    await dodo(page, 400)
    const apresSeul = await traits(page)
    const bouge = apresSeul.find((t) => t.id === cible?.id)
    cas(
      '8quater · le geste SUIVANT, sur une sélection HOMOGÈNE, déplace bien',
      'le trait profond seul se glisse (le refus n’a rien verrouillé)',
      obsSeul !== null
        ? `OBSTACLE : ${obsSeul}`
        : `origine ${cible?.originX?.toExponential(6)} → ${bouge?.originX?.toExponential(6)}`,
      obsSeul === null && cible !== undefined && bouge !== undefined && bouge.originX !== cible.originX,
    )
    // On remet le trait où il était : les oracles de disque qui suivent
    // comparent des empreintes, et un décor à moitié déplacé les rendrait
    // illisibles. (⌘Z, le chemin de l'utilisateur, pas une écriture directe.)
    await page.keyboard.press('Meta+z')
    await dodo(page, 300)
    await page.keyboard.press('Escape')
    await dodo(page, 200)

    /* ══ 6. LE FICHIER `.encre`, SUR DU VRAI ══ */
    /**
     * ⚠️ LE DÉCOR EST RÉ-ASSERTÉ AVANT LES ORACLES DE DISQUE, et ce n'est pas une
     * politesse : tout ce qui suit compare un AVANT à un APRÈS, et cet « avant »
     * est le résultat d'un ⌘Z qu'aucun cas n'a vérifié (§ 8quater a déplacé le
     * trait profond, le ⌘Z ci-dessus l'a ramené). Si l'undo avait raté, les cas
     * 5/5bis/6 compareraient fidèlement un décor faux à lui-même et seraient
     * VERTS. On exige donc l'état visé — deux traits, deux nœuds, l'encre à sa
     * place à l'écran — avant de mesurer quoi que ce soit (n°101).
     */
    const decor = await traits(page)
    const pxDecor = await pixelsEncre(page)
    cas(
      '6 · prémisse — le décor rendu par ⌘Z est celui qu’on croit',
      `2 traits (un à nd = ${plonge.node}), et l’encre profonde de retour dans sa bande (± 20 % des ${pxProfond.n} px de référence)`,
      `${decor.length} trait(s) · nd ${JSON.stringify(decor.map((t) => t.nd))} · px ${pxDecor.n}`,
      decor.length === 2 &&
        decor.some((t) => t.nd === plonge.node) &&
        pxDecor.erreur === undefined &&
        Math.abs(pxDecor.n - pxProfond.n) <= 0.2 * pxProfond.n + 5,
    )
    const avantEncre = await traits(page)
    const b64 = await page.evaluate(async () => {
      const r = await window.__encre.encreExporter(false)
      return r.ok ? window.__encre.encreOctets() : null
    })
    const imp = b64 === null ? null : await page.evaluate(async (b) => await window.__encre.encreImporter(b), b64)
    const apresEncre = await traits(page)
    const nEncre = await noeuds(page)
    cas(
      '6bis · aller-retour `.encre` sur de l’encre RÉELLEMENT née profonde',
      `import accepté, ${avantEncre.length} traits, un trait à nd = ${plonge.node}, table de taille 2`,
      b64 === null
        ? 'EXPORT REFUSÉ'
        : `ok:${imp?.ok} · ${apresEncre.length} traits · nd ${JSON.stringify(apresEncre.map((t) => t.ndBrut))} · table ${nEncre.taille} · rabattus ${nEncre.ndInconnus}`,
      b64 !== null &&
        imp?.ok === true &&
        apresEncre.length === avantEncre.length &&
        apresEncre.some((t) => t.nd !== 0) &&
        nEncre.ndInconnus === 0,
    )
    /**
     * ⚠️ ET L'ENCRE RÉIMPORTÉE SE VOIT — la moitié que le document ne peut pas
     * dire. Le défaut corrigé par cette tranche était très exactement « `nd`
     * juste au document, écran vide » : un aller-retour de fichier vérifié au
     * seul `strokes[]` aurait certifié un import qui ne rend rien.
     */
    const pxEncre = await pixelsEncre(page)
    cas(
      '6ter · …et l’encre RÉIMPORTÉE est de nouveau À L’ÉCRAN',
      `± 20 % des ${pxProfond.n} px de référence dans la bande du trait profond`,
      pxEncre.erreur ?? `${pxEncre.n} px`,
      pxEncre.erreur === undefined && Math.abs(pxEncre.n - pxProfond.n) <= 0.2 * pxProfond.n + 5,
    )

    /* ══ 5. LE DISQUE (IndexedDB) — la moitié qui décide de tout ══ */
    const empreinteAvant = await page.evaluate(() => window.__encre.galerieDoc().empreinte)
    const ndAvant = (await traits(page)).map((t) => t.nd).sort()
    // L'écriture est débouncée : on attend PLUS que le débounce, jamais moins.
    await dodo(page, DEBOUNCE_MS + 700)
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
    await dodo(page, 800)
    const tDisque = await traits(page)
    const nDisque = await noeuds(page)
    const empreinteApres = await page.evaluate(() => window.__encre.galerieDoc().empreinte)
    cas(
      '5 · APRÈS RECHARGEMENT, le trait profond revient AVEC son nœud',
      `${ndAvant.length} traits, mêmes nœuds ${JSON.stringify(ndAvant)}, 0 rabattu, table de taille 2`,
      `${tDisque.length} trait(s) · nd ${JSON.stringify(tDisque.map((t) => t.nd).sort())} · table ${nDisque.taille} · rabattus ${nDisque.ndInconnus} · entrees ${JSON.stringify(nDisque.entrees)}`,
      // ⚠️ LA GARDE DE PRÉMISSE EST DANS L'ASSERTION (n°101), et elle est
      // porteuse : « mêmes nœuds avant et après » est VRAI d'un document tout
      // plat. Sans `some(nd !== 0)`, ce cas restait vert la levée sabotée — il
      // aurait certifié une persistance qu'il n'exerçait pas.
      ndAvant.some((n) => n !== 0) &&
        tDisque.length === ndAvant.length &&
        JSON.stringify(tDisque.map((t) => t.nd).sort()) === JSON.stringify(ndAvant) &&
        nDisque.ndInconnus === 0 &&
        nDisque.taille === 2,
    )
    cas(
      '5bis · …et la GÉOMÉTRIE est celle qu’on avait posée',
      'même empreinte de document (ordre, calque, origines, points), sur un document qui porte bien un nœud',
      `${empreinteAvant} → ${empreinteApres}`,
      // La MÊME garde de prémisse qu'au cas 5, et pour la même raison : deux
      // documents VIDES ont la même empreinte. Sans elle, ce cas restait vert
      // là où la pioche sabotée avait tout emporté (S5) — protégé seulement par
      // le rouge de son voisin, ce qui n'est pas une assertion (n°109).
      ndAvant.some((n) => n !== 0) && empreinteAvant === empreinteApres,
    )
    const camDisque = await etageCam(page)
    cas(
      // Le titre dit EXACTEMENT ce que l'assertion vérifie (n°116) : le nœud
      // ré-adopté. Que la caméra soit revenue à la même profondeur est
      // asserté à côté, sur `zoomTotal`, et pas sous-entendu par ce titre-ci.
      '5ter · la caméra rechargée se retrouve dans le MÊME nœud (ré-adopté, pas recréé à côté)',
      `node ${plonge.node}, zoom total à ± 1 % de ${plonge.zoomTotal.toExponential(2)}, table de taille 2`,
      `node ${camDisque.node} · etage ${camDisque.etage} · zoomTotal ${camDisque.zoomTotal.toExponential(3)} · table ${nDisque.taille}`,
      camDisque.node === plonge.node &&
        Math.abs(camDisque.zoomTotal / plonge.zoomTotal - 1) < 0.01,
    )
    /**
     * ⚠️ ET L'ENCRE RECHARGÉE SE VOIT. Trois cas de document viennent de dire
     * « elle est là, avec son nœud, à la bonne géométrie » — et c'est
     * précisément ce que disait le document pendant que l'écran était vide,
     * avant le correctif d'`aChamp`. Le disque ne prouve rien sans ce cas-ci.
     */
    const pxDisque = await pixelsEncre(page)
    cas(
      '5quater · …et l’encre rechargée est de nouveau À L’ÉCRAN',
      `± 20 % des ${pxProfond.n} px de référence dans la bande du trait profond`,
      pxDisque.erreur ?? `${pxDisque.n} px`,
      pxDisque.erreur === undefined && Math.abs(pxDisque.n - pxProfond.n) <= 0.2 * pxProfond.n + 5,
    )

    /* ══ G. LA GOMME PIXEL EN PROFONDEUR (constat de Reda du 29/09) ══
     *
     * « Rien ne s'efface, ni pendant le geste ni après », dans un nœud. Le
     * relâché planifiait la découpe dans l'index de la RACINE avec des
     * coordonnées du nœud de naissance : 0 candidat, `refus null`, donc ni
     * découpe ni bande — le non-événement de la n°150, par le repère (n°50).
     * PENDANT et APRÈS se mesurent séparément : ce sont deux mécanismes (la
     * profondeur de l'aperçu, la découpe au relâché), et un seul chiffre les
     * confondrait. ⚠️ Le « pendant » n'a PAS été reproduit (G1 vert dès avant
     * le correctif, en direct comme en composite, à l'étage 1 comme à 5) : le
     * cas reste pour le tenir, pas pour prouver le correctif.
     */
    const G = await coupDeGommePixel(page, cdp, CY - 60)
    cas(
      'G · prémisse — un trait ÉPAIS né dans le NŒUD, la gomme PIXEL armée par la barre',
      `caméra et trait à nd = ${plonge.node}, mode « pixel », cœur de l’entaille plein (≥ ${PLEIN_G * 100} % de ${G.aire} px), gestes libres`,
      `obstacles ${G.obsTrait ?? '—'} / ${G.obsGomme ?? '—'} · nd ${G.t.nd} · mode ${G.mode} · avant ${G.avant} px (export ${G.avantExport}) · node caméra ${G.doc.node}`,
      G.obsTrait === null &&
        G.obsGomme === null &&
        G.doc.node === plonge.node &&
        G.t.nd === plonge.node &&
        G.mode === 'pixel' &&
        G.avant >= PLEIN_G * G.aire &&
        G.avantExport >= PLEIN_G * G.aire,
    )
    cas(
      'G1 · PENDANT le geste, l’aperçu CREUSE l’encre du nœud (capture)',
      `≤ ${VIDE_G * 100} % de l’encre d’avant dans le cœur de l’entaille`,
      `${G.pendant} px (avant ${G.avant}) · composite ${G.doc.composite}`,
      G.pendant >= 0 && G.pendant <= VIDE_G * G.avant,
    )
    cas(
      'G2 · APRÈS le relâché, l’encre gommée est PARTIE (export)',
      `≤ ${VIDE_G * 100} % de l’encre d’avant dans le cœur de l’entaille`,
      `${G.apres} px (avant ${G.avantExport}) · bilan ${JSON.stringify(G.bilan)}`,
      G.apres >= 0 && G.apres <= VIDE_G * G.avantExport,
    )
    cas(
      'G3 · …par la DÉCOUPE, et les morceaux restent dans le nœud du geste',
      `matérialisée, refus nul, ≥ 1 candidat et ≥ 1 coupe ; parent retiré, morceaux à nd = ${plonge.node}, aucune bande`,
      `bilan ${JSON.stringify(G.bilan)} · parent vivant ${G.doc.parentVivant} · morceaux nd ${JSON.stringify(G.doc.neufs)} · bandes ${JSON.stringify(G.doc.bandes)}`,
      G.bilan.materialisee === true &&
        G.bilan.refus === null &&
        G.bilan.candidats >= 1 &&
        G.bilan.coupes >= 1 &&
        !G.doc.parentVivant &&
        G.doc.neufs.length >= 1 &&
        G.doc.neufs.every((nd) => nd === plonge.node) &&
        G.doc.bandes.length === 0,
    )
    // ⌘Z : UN pas rend le trait entier, AVEC son nœud — la découpe d'un nœud
    // doit être aussi réversible qu'à la racine (`splitStroke` hérite de `s.nd`).
    await page.keyboard.press('Meta+z')
    await dodo(page, 400)
    const gUndo = await encreExport(page, G.t.hex, G.R)
    const gUndoDoc = await page.evaluate((id) => {
      const s = window.__encre.strokes[id]
      return { vivant: s !== undefined && !s.deleted, nd: s?.nd ?? 0 }
    }, G.t.id)
    cas(
      'G4 · ⌘Z rend le trait ENTIER, dans son nœud',
      `le parent revit à nd = ${plonge.node}, cœur de l’entaille de nouveau plein (≥ ${PLEIN_G * 100} %)`,
      `parent ${JSON.stringify(gUndoDoc)} · ${gUndo} px (avant ${G.avantExport})`,
      gUndoDoc.vivant && gUndoDoc.nd === plonge.node && gUndo >= PLEIN_G * G.avantExport,
    )

    /* ══ GR. LE MÊME COUP À LA RACINE — le contrôle de l'instrument ══ */
    await poserZoom(page, 1)
    const GR = await coupDeGommePixel(page, cdp, CY + 60)
    cas(
      'GR · prémisse (contrôle) — le même trait épais, À LA RACINE',
      `node caméra 0, trait à nd = 0, mode « pixel », cœur plein (≥ ${PLEIN_G * 100} %)`,
      `obstacles ${GR.obsTrait ?? '—'} / ${GR.obsGomme ?? '—'} · node ${GR.doc.node} · nd ${GR.t.nd} · mode ${GR.mode} · avant ${GR.avant} px (export ${GR.avantExport})`,
      GR.obsTrait === null &&
        GR.obsGomme === null &&
        GR.doc.node === 0 &&
        GR.t.nd === 0 &&
        GR.mode === 'pixel' &&
        GR.avant >= PLEIN_G * GR.aire &&
        GR.avantExport >= PLEIN_G * GR.aire,
    )
    cas(
      'GR1 · PENDANT, l’aperçu creuse à la racine — l’instrument SAIT voir un effacement',
      `≤ ${VIDE_G * 100} % de l’encre d’avant`,
      `${GR.pendant} px (avant ${GR.avant}) · composite ${GR.doc.composite}`,
      GR.pendant >= 0 && GR.pendant <= VIDE_G * GR.avant,
    )
    cas(
      'GR2 · APRÈS, l’encre est partie, par la découpe',
      `≤ ${VIDE_G * 100} % de l’encre d’avant, matérialisée avec ≥ 1 coupe`,
      `${GR.apres} px (avant ${GR.avantExport}) · bilan ${JSON.stringify(GR.bilan)}`,
      GR.apres >= 0 && GR.apres <= VIDE_G * GR.avantExport && GR.bilan.materialisee === true && GR.bilan.coupes >= 1,
    )

    /* ══ H. L'ENCRE D'UN NŒUD ANCÊTRE (tranche 4b) ══
     *
     * « J'ai dessiné, j'ai zoomé plus loin, je gomme » : le trait est né dans
     * le nœud d'AVANT la bascule, la gomme naît dans celui d'après. L'aperçu le
     * creuse (il mord tout ce qui est à l'écran) ; au relâché, un plan qui ne
     * cherche que dans le nœud de la gomme ne le voit pas, et il REVIENT — la
     * n°150 par le repère, une seconde fois. La bande gardée ne le sauverait
     * pas : elle vit dans le champ du nœud de la gomme, rendu APRÈS celui de la
     * racine (`fieldFor`). Seule la DÉCOUPE efface ici.
     *
     * Le trait est DENSE (450 points, ~2 px) et la gomme le TRAVERSE de part
     * en part avec de la marge (course 150/180 px pour un trait affiché ~196 px
     * sous le ×4) : la traversée est PLEINE et la règle unique (n°161) la
     * découpe. Une morsure PARTIELLE serait refusée, et la bande gardée —
     * dans le nœud de la gomme — ne tiendrait pas cette encre de racine : elle
     * revient (mesuré, rapport 4b). C'est un arbitrage ouvert, pas ce cas-ci.
     */
    await allerLoin(page, LOIN + ECART_H)
    await dodo(page, 300)
    await poserZoom(page, Z_BORD)
    const hAvant = await etageCam(page)
    const { obsTrait: obsH, t: tH } = await traitEpais(page, cdp, CY, 450)
    await page.evaluate(() => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(600, 400, 4)
    })
    await dodo(page, 400)
    const hApres = await etageCam(page)
    const H = await gommerEnTravers(page, cdp, tH, CY, [150, 180])
    cas(
      'H · prémisse — un trait ÉPAIS né à la RACINE juste sous la bascule, puis ×4 : il est devenu l’encre d’un ANCÊTRE',
      `trait à nd = 0 tracé au nœud 0 (zoom ${Z_BORD.toExponential(0)} < 2³²), caméra ensuite dans un nœud ≠ 0 à l’étage 1, mode « pixel », cœur plein (≥ ${PLEIN_G * 100} %)`,
      `obstacles ${obsH ?? '—'} / ${H.obsGomme ?? '—'} · node ${hAvant.node} → ${hApres.node} (étage ${hApres.etage}, zoom local ${hApres.zoomLocal.toExponential(2)}) · nd ${tH.nd} · mode ${H.mode} · avant ${H.avant} px (export ${H.avantExport})`,
      obsH === null &&
        H.obsGomme === null &&
        hAvant.node === 0 &&
        tH.nd === 0 &&
        hApres.node !== 0 &&
        hApres.etage === 1 &&
        H.doc.node === hApres.node &&
        H.mode === 'pixel' &&
        H.avant >= PLEIN_G * H.aire &&
        H.avantExport >= PLEIN_G * H.aire,
    )
    cas(
      'H1 · PENDANT, l’aperçu creuse l’encre de l’ancêtre (capture)',
      `≤ ${VIDE_G * 100} % de l’encre d’avant`,
      `${H.pendant} px (avant ${H.avant}) · composite ${H.doc.composite}`,
      H.pendant >= 0 && H.pendant <= VIDE_G * H.avant,
    )
    cas(
      'H2 · APRÈS le relâché, l’encre de l’ancêtre est PARTIE (export)',
      `≤ ${VIDE_G * 100} % de l’encre d’avant — elle ne REVIENT pas`,
      `${H.apres} px à l’export, ${H.apresCapture} à l’écran (avant ${H.avantExport}) · bilan ${JSON.stringify(H.bilan)}`,
      H.apres >= 0 && H.apres <= VIDE_G * H.avantExport,
    )
    cas(
      'H3 · …par la DÉCOUPE, et les morceaux restent dans le nœud du TRAIT (pas celui de la gomme)',
      'matérialisée, refus nul, ≥ 1 coupe ; parent retiré, morceaux à nd = 0, aucune bande',
      `bilan ${JSON.stringify(H.bilan)} · parent vivant ${H.doc.parentVivant} · morceaux nd ${JSON.stringify(H.doc.neufs)} en x ${JSON.stringify(H.doc.etendues)} · bandes ${JSON.stringify(H.doc.bandes)}`,
      H.bilan.materialisee === true &&
        H.bilan.refus === null &&
        H.bilan.coupes >= 1 &&
        !H.doc.parentVivant &&
        H.doc.neufs.length >= 1 &&
        H.doc.neufs.every((nd) => nd === 0) &&
        H.doc.bandes.length === 0,
    )
    await page.keyboard.press('Meta+z')
    await dodo(page, 400)
    const hUndo = await encreExport(page, tH.hex, H.R)
    const hUndoDoc = await page.evaluate((id) => {
      const s = window.__encre.strokes[id]
      return { vivant: s !== undefined && !s.deleted, nd: s?.nd ?? 0 }
    }, tH.id)
    cas(
      'H4 · ⌘Z rend le trait ancêtre ENTIER, dans son nœud',
      `le parent revit à nd = 0, cœur de nouveau plein (≥ ${PLEIN_G * 100} %)`,
      `parent ${JSON.stringify(hUndoDoc)} · ${hUndo} px (avant ${H.avantExport})`,
      hUndoDoc.vivant && hUndoDoc.nd === 0 && hUndo >= PLEIN_G * H.avantExport,
    )

    /* ══ CONTRE-PREUVE — le banc sait-il encore dire non ? ══
     * On demande la MÊME question à la RACINE : si « le document porte un trait
     * hors racine » passait aussi là où rien n'est né profond, le cas 2 ne
     * prouverait rien. Le semis `?seed=1` est le témoin le plus proche : il
     * dessine à la racine, exactement comme avant la levée. */
    // `recharger` du pilote, et PAS une seconde dérivation de l'URL : deux
    // endroits qui décident du serveur finissent par ne plus désigner le même,
    // et un banc qui compare deux arbres se retrouve à comparer un arbre à
    // lui-même (le correctif du `base` en paramètre, harnais.mjs).
    await recharger(page, { query: '?seed=1' })
    await dodo(page, 400)
    const tPlat = await traits(page)
    const nPlat = await noeuds(page)
    cas(
      'CP · un document PLAT ne porte aucun nœud',
      'au moins un trait hors racine, et une table de taille 2',
      `${tPlat.length} trait(s) · nd ${JSON.stringify([...new Set(tPlat.map((t) => t.nd))])} · table ${nPlat.taille}`,
      tPlat.some((t) => t.nd !== 0) && nPlat.taille === 2,
      { contrePreuve: true },
    )

    // Le dernier cas porte AUSSI le contrôle de `CAS_TOTAL` : sans lui, la
    // constante dériverait au premier cas ajouté et les messages d'abandon
    // annonceraient de nouveau un faux compte, en silence.
    cas(
      'aucune erreur de page — et le banc a bien joué ses cas',
      `0 pageerror, et ${CAS_TOTAL} cas au total (CAS_TOTAL, dont dépend le compte des non-joués)`,
      `${erreurs.length === 0 ? '0 erreur' : erreurs.slice(0, 3).join(' | ')} · ${joues + 1}/${CAS_TOTAL} cas joués`,
      erreurs.length === 0 && joues === CAS_TOTAL - 1,
    )
  } finally {
    await fermer()
  }
})

/**
 * LE TROISIÈME ÉTAT, et sa limite dite plutôt que tue : `jouer()` a déjà posé 0
 * ou 1. Dans CE banc, les deux abandons suivent tous deux un cas ROUGE (la
 * prémisse qu'ils constatent), donc `exitCode` vaut 1 et le 3 n'est pas
 * atteignable — la ligne ci-dessous ne l'écrira jamais. Elle reste parce que le
 * NOMBRE, lui, doit s'afficher : « 1 rouge » ne dit pas que vingt-sept cas
 * n'ont pas été joués derrière (n°124).
 */
if (nonJoues > 0) {
  if (process.exitCode === 0) process.exitCode = 3
  console.log(`  ⚠️ ${nonJoues} cas NON JOUÉ(S) — ce banc n’a PAS tout vérifié (code de sortie ${process.exitCode}).`)
}
