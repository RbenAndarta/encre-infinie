/**
 * BANC DE LA COUPE EN BIAIS — « le lasso oblique est-il respecté ? »
 *
 * LE CONSTAT DE REDA, tel qu'il est au dossier : son lasso traversait un trait
 * épais EN DIAGONALE et le morceau pris gardait des embouts RONDS, donc
 * débordait du tracé qu'il avait fait. Ce banc met un chiffre sur « déborder » :
 * l'encre ARRIVÉE à destination qui n'était PAS enfermée par le lasso, en % de
 * l'encre qu'il enfermait.
 *
 * CE QUI EST MESURÉ, et pourquoi c'est le bon instrument. Deux jeux de PIXELS
 * PLEINS : « l'encre que le lasso enfermait » (relevée AVANT le geste sur
 * l'image exportée, classée par le polygone du lasso) et « l'encre arrivée »
 * (relevée APRÈS un glissement d'un décalage ENTIER, ramenée à l'origine par
 * soustraction d'index). Le débordement est exactement `arrivée \ enfermée`, et
 * son symétrique `enfermée \ arrivée` dit si l'on a maigri — une métrique
 * d'UNION serait aveugle à une paire de défauts qui se compensent (leçon n°96).
 *
 * Deux précautions de mesure :
 *  - **pixels PLEINS seulement** (à `TOL_ENCRE` de la couleur d'encre relevée
 *    sur le DOCUMENT, jamais sur une constante de palette — leçon n°48). Le
 *    liseré d'anticrénelage fait ~300 px sur un morceau de ~2 400 : le compter
 *    noierait le signal. La couronne d'un croissant, elle, est de l'encre PLEINE
 *    et reste comptée ;
 *  - **décalage ENTIER**, caméra au repos (1 px écran = 1 px de dessin, image
 *    exportée à ×1 — vérifié en prémisse) : la comparaison est un décalage
 *    d'index, sans ré-échantillonnage qui fabriquerait un écart.
 *
 * ⚠️ NI LE LASSO NI LA LAME NE LISENT `getCoalescedEvents` : `lasso()` fait un
 * `await` PAR sommet, sinon Chrome coalesce les `mousemove` et le polygone perd
 * ses sommets — donc son angle, c'est-à-dire le sujet du banc.
 *
 * ⚠️ CE BANC EST ROUGE À SA LIVRAISON, ET C'EST VOULU. La borne du cas 1 est
 * celle de la DEMANDE (1 %), pas celle que la géométrie d'aujourd'hui atteint.
 * Le correctif « le plan de coupe voyage avec le morceau » a fait tomber le
 * débord de 22,7 % à 15,0 % sur le lasso le plus raide et ne change RIEN à 45°.
 * ⚠️ CES DEUX CHIFFRES SONT CEUX D'UNE VERSION PÉRIMÉE, et le dire est le sujet
 * de la leçon n°116. Mesuré aujourd'hui, MÊME banc joué contre deux serveurs :
 * **15,13 % à `1a979f4` (HEAD) · 10,71 % avec cette tranche**. Ce qui reste
 * n'est pas un plan mal orienté : c'est l'approximation du RUBAN lui-même (des
 * disques offsettés n'épousent pas un bord oblique).
 * ⚠️ ET LES QUADS SONT DÉSORMAIS RABATTUS PRÈS D'UNE COUPURE. L'invariant
 * « LES QUADS NE SONT JAMAIS RABATTUS » (leçon n°69) est tombé dans cette
 * tranche, sa prémisse θ = 0 étant morte ; le titre courant de `tessellate.ts`
 * est « LES QUADS SONT RABATTUS — MAIS SEULEMENT PRÈS D'UNE COUPURE ». C'est ce
 * rabattement, et lui seul, qui fait les 15,13 → 10,71 % : le même arbre avec
 * `QUAD_LAISSE = 0` rend 15,13 % AU PIXEL, comme HEAD.
 * Mesure décisive plus ancienne, faite en posant à la main le
 * plan du BORD DU LASSO au lieu de la tangente du parent : 10,0 % au lieu de
 * 15,0 % — mieux, et toujours dix fois la borne. Un banc réglé sur le résidu du
 * jour serait exactement le banc complaisant que la leçon n°95 interdit.
 *
 * LES QUATRE SABOTAGES JOUÉS AVANT LIVRAISON (leçon n°96 : un banc se sabote
 * AVANT de servir, et un cas qui survit à un sabotage ne protège pas de ce
 * sabotage). Chacun est une mutation d'UNE ligne de `src/`, et chacun doit faire
 * tomber SON cas :
 *   A. les plans ne tournent pas avec le morceau (`applyXformToStroke`)
 *      → cas 6 : aire 2 710 → 2 318 px, −14,5 %.
 *      ⚠️ Ce sabotage-là a d'abord rendu le cas 6 VERT : je n'avais borné que la
 *      CROISSANCE d'aire, et le plan désorienté MORD au lieu de relâcher. La
 *      borne est passée en valeur absolue à cause de ce vert-là.
 *   B. les plans du parent sont HÉRITÉS au lieu d'être retirés (`splitStroke`)
 *      → cas 7 : les deux morceaux de la recoupe portent [1, 0] aux deux bouts.
 *   C. le callback de RECUISSON LOD perd les plans (leçon n°66, le second
 *      constructeur d'options) → cas 4 : 15,04 % avant recuisson, 22,71 % après.
 *   D. le format `.encre` n'écrit pas les plans → cas 5 : 15,04 % → 22,71 %
 *      après l'aller-retour, empreinte de géométrie pourtant identique (elle ne
 *      couvre pas la brosse — d'où la seconde moitié de l'assertion).
 */

import { frame, geste, journal, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, cliquerBarreSelection, etat, obstacle, reglerOpacite, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

const W = 1280
const H = 800
/** `?seed=1` : UN trait synthétique hors vue, et surtout `persist.enabled =
 * false` — sans lui le banc écrirait dans le document de Reda. Ne jamais
 * « simplifier » cette query. `BANC_COUPE=exacte` y ajoute le drapeau de la coupe
 * exacte (tranche 1b), `?seed=1` restant. */
const SEMIS = process.env.BANC_COUPE === 'exacte' ? '?seed=1&coupe=exacte' : '?seed=1'
/** Traits attendus une fois le trait cible posé : celui du semis + le nôtre. */
const TRAITS = 2

/**
 * LE TRAIT CIBLE — Surligneur, taille 40, opacité 1. Les trois sont
 * nécessaires : c'est la seule brosse dont la course monte à 40 px ET dont les
 * fuseaux sont nuls (`BRUSHES.highlight`, taperStart/End = 0), donc son trait a
 * une épaisseur CONSTANTE de 40 px (mesuré : encre de y = 380 à 419) ; et le
 * tranchage net est réservé à l'encre OPAQUE (`tessOptionsFor` :
 * `netCut = s.alpha >= 1`), si bien qu'à l'opacité par défaut du surligneur le
 * banc mesurerait un arrondi parfaitement légitime.
 */
const TAILLE = 40
const OPACITE = 1
/** Horizontal, épais, au milieu du couloir libre de tout élément DOM
 * (x ∈ [60, 1260], y ∈ [60, 610] — relevé par `elementFromPoint` sélection
 * armée, donc barre d'actions comprise). */
const TRAIT = [300, 400, 800, 400]

/**
 * LES DEUX LASSOS. Une BANDE de 60 px de large à l'horizontale, dont les bords
 * ont la pente `p` (dy/dx), traversant le trait vers x = 520.
 *
 * `PENTE_BIAIS = 6` (81°) et non 1 (45°), et le choix est MESURÉ : c'est le
 * régime où le défaut de Reda existe vraiment. À 45° la zone de transition le
 * long du tracé fait 40 px pour un pas de grille de 8,3 px, donc le ruban
 * s'effile finement et il n'y a AUCUN embout rond ; à 81° elle fait 6,7 px,
 * moins d'un pas — le ruban saute de r = 0 à r = 16,4 en un point et le disque
 * de ce point déborde de 10,7 px en arrière de la coupe. C'est LE croissant.
 * (Balayage 45° → 81° dans le rapport de la tranche : le débord y monte de
 * 9,8 % à 22,7 % avant correctif.)
 */
const PENTE_BIAIS = 6
const LARGEUR_BANDE = 60
const X_BANDE = 520
function bande(pente) {
  const dx = 100 / pente
  return [
    [X_BANDE - dx, 300],
    [X_BANDE + dx, 500],
    [X_BANDE + dx + LARGEUR_BANDE, 500],
    [X_BANDE - dx + LARGEUR_BANDE, 300],
  ]
}
const POLY_BIAIS = bande(PENTE_BIAIS)
/**
 * LE LASSO PERPENDICULAIRE — la contre-épreuve de CHEMIN. Même trait, même
 * geste, seul l'angle change : `decoupeEnAttente()` le déclare
 * `transverse: false`, donc il passe par le clip LONGITUDINAL, dont les bouts
 * étaient déjà droits. Ils doivent le rester : c'est la preuve que le correctif
 * n'a pas déplacé le défaut.
 */
const POLY_DROIT = [
  [X_BANDE, 300],
  [X_BANDE, 500],
  [X_BANDE + LARGEUR_BANDE, 500],
  [X_BANDE + LARGEUR_BANDE, 300],
]

/** Saisie du morceau et décalage du glissement. VERTICAL et ENTIER : la fenêtre
 * d'arrivée (y ∈ [570, 630]) ne recouvre pas celle du départ (y ∈ [370, 430]),
 * et le point d'arrivée (520, 600) est sur le canvas nu — `obstacle()` le
 * vérifie à chaque passe plutôt que de le supposer. */
const SAISIE = [X_BANDE, 400]
const DECALAGE = [0, 200]

/** Fenêtre de balayage au départ, en px de viewport : assez large pour contenir
 * tout le morceau pris et ses croissants, assez étroite pour que le balayage au
 * pas de 1 px reste sous la seconde. */
const FEN_DEPART = [380, 370, 700, 430]
/** Fenêtre du cas de ROTATION : le morceau arrivé fait ~100 × 40 ; tourné d'un
 * quart de tour il fait 40 × 100 autour du même centre. */
const FEN_ROTATION = [420, 520, 640, 690]

/**
 * ÉCART PAR CANAL sous lequel un pixel EST l'encre du trait. 40 : l'encre est à
 * (28, 28, 30), le papier à (247, 245, 240) — 219 d'écart. Ce qui est à moins de
 * 40 de l'encre est de la couverture PLEINE ; l'anticrénelage est entre les deux.
 */
const TOL_ENCRE = 40

/**
 * LES BORNES, ÉCRITES AVANT LA MESURE (leçon n°78).
 *
 * `DEBORD_MAX` — la DEMANDE : l'encre arrivée hors du lasso doit rester sous
 * 1 % de l'encre enfermée. Elle n'est pas dérivée de ce que le code atteint,
 * mais de ce que « le lasso est respecté » veut dire.
 *
 * `MANQUE_MAX` — l'encre enfermée qui n'arrive pas. 4 %, et ce cas n'existe pas
 * pour serrer la grandeur : il existe pour qu'un correctif qui supprimerait le
 * débord en AMPUTANT le morceau soit VU. C'est la moitié que la métrique
 * d'union ne montre pas (leçon n°96).
 *
 * `STABLE_MAX` — l'écart, en POINTS de %, toléré entre le débord mesuré juste
 * après le geste et le même débord après une recuisson (zoom) ou un
 * rechargement. C'est la grandeur de la leçon n°66 : une preuve de géométrie
 * n'est valide qu'après un ALLER-RETOUR DE ZOOM. 0,5 point — la géométrie doit
 * revenir identique, pas « à peu près ».
 *
 * `ROT_MAX` — l'écart d'aire toléré après un quart de tour, en % et en VALEUR
 * ABSOLUE. Un quart de tour est une transposition EXACTE en raster : à géométrie
 * constante l'aire est conservée au pixel près. Si les plans de coupe ne
 * tournaient PAS avec le morceau (point 4 du correctif), ils cesseraient de
 * faire face à leurs embouts et l'aire CHANGERAIT.
 *
 * ⚠️ ABSOLUE, et c'est un SABOTAGE qui l'a exigé, pas un raisonnement : j'avais
 * borné la seule CROISSANCE, en attendant que l'embout non rabattu rende son
 * encre. Le sabotage (plans laissés dans l'ancien repère) a mesuré l'inverse —
 * **2 710 → 2 318 px, soit −14,5 %** : le plan désorienté MORD dans le morceau
 * au lieu de le relâcher. Le cas passait donc au vert sous sabotage, c'est-à-dire
 * qu'il ne protégeait de rien (leçon n°96 : un banc se sabote AVANT de servir).
 *
 * 2 % : au-delà de la gigue de rastérisation (~1 px sur un pourtour de ~280 px
 * pour une aire de ~2 700, soit ~1 % — mesuré −1,44 %), très en deçà des 14,5 %
 * du sabotage.
 */
const DEBORD_MAX = 1
const MANQUE_MAX = 4
const STABLE_MAX = 0.5
const ROT_MAX = 2

/* ─────────────────────────────── outillage ─────────────────────────────── */

/**
 * UN LASSO, avec un `await` PAR SOMMET. `contour()` du pilote fabrique la même
 * polyligne, mais `geste()` l'envoie d'un bloc : Chrome coalesce alors les
 * `mousemove` et le polygone reçu par l'app perd ses sommets.
 */
async function lasso(cdp, sommets, parArete = 10) {
  const pts = []
  const fermes = [...sommets, sommets[0]]
  for (let i = 0; i + 1 < fermes.length; i++) {
    const [x0, y0] = fermes[i]
    const [x1, y1] = fermes[i + 1]
    for (let k = i === 0 ? 0 : 1; k <= parArete; k++) {
      const u = k / parArete
      pts.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 0.5])
    }
  }
  await geste(cdp, pts)
  return pts
}

/** Le trait cible posé, et sa couleur RELEVÉE SUR LE DOCUMENT (leçon n°48). */
async function poserLeTrait(page, cdp) {
  await choisirOutil(page, 'surligneur')
  const taille = await reglerTaille(page, TAILLE)
  const opacite = await reglerOpacite(page, OPACITE)
  const trace = segment(TRAIT[0], TRAIT[1], TRAIT[2], TRAIT[3], 60, 0.5)
  const gene = await obstacle(page, trace)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, trace)
  await frame(page, 3)
  const cible = await page.evaluate(() => {
    const vivants = window.__encre.strokes.filter((s) => !s.deleted)
    const s = vivants[vivants.length - 1]
    return { id: s.id, color: s.color, alpha: s.alpha, size: s.brush.size }
  })
  return { taille, opacite, cible }
}

/**
 * L'ENCRE QUE LE LASSO ENFERME, relevée AVANT le geste et mémorisée en page.
 *
 * Le prédicat d'appartenance est celui du BANC (lancer de rayon), pas celui de
 * la production : un instrument qui emprunterait le prédicat qu'il vérifie ne
 * pourrait pas le contredire. Les deux s'accordent trivialement ici — le
 * polygone est un parallélogramme convexe.
 */
async function releverAvant(page, poly, couleur, fenetre = FEN_DEPART) {
  return page.evaluate(
    async ([fen, pol, hex, tol]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return { erreur: `export refusé : ${b.refus}` }
      const t = E.exportTaille()
      const k = t === null ? 0 : t.w / E.camera.viewW
      const v = parseInt(hex.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const plein = (p) =>
        p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol
      const dedans = (x, y) => {
        let n = 0
        for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
          const [xi, yi] = pol[i]
          const [xj, yj] = pol[j]
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) n++
        }
        return n % 2 === 1
      }
      const pris = new Set()
      let encre = 0
      for (let y = fen[1]; y <= fen[3]; y++) {
        for (let x = fen[0]; x <= fen[2]; x++) {
          if (!plein(E.exportPixel(x, y))) continue
          encre++
          if (dedans(x + 0.5, y + 0.5)) pris.add(x + ',' + y)
        }
      }
      window.__biais = { pris, enc, tol, fen }
      return { k, encre, prise: pris.size, papier: E.exportPixel(4, 4), encreRef: enc }
    },
    [fenetre, poly, couleur, TOL_ENCRE],
  )
}

/**
 * L'ENCRE ARRIVÉE, ramenée au repère de départ par le décalage du glissement.
 *
 * `decalage` est en px de VIEWPORT et l'image exportée est au même pas (`k = 1`,
 * vérifié en prémisse) : c'est la seule raison pour laquelle une soustraction
 * d'index suffit (leçon n°50 — l'égalité des unités est vérifiée, pas supposée).
 */
async function mesurerArrivee(page, decalage) {
  return page.evaluate(
    async ([dec]) => {
      const E = window.__encre
      const m = window.__biais
      if (m === undefined) return { erreur: 'aucun relevé de départ' }
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return { erreur: `export refusé : ${b.refus}` }
      const plein = (p) =>
        p !== null &&
        Math.max(Math.abs(p[0] - m.enc[0]), Math.abs(p[1] - m.enc[1]), Math.abs(p[2] - m.enc[2])) <= m.tol
      let arrive = 0
      let enTrop = 0
      for (let y = m.fen[1]; y <= m.fen[3]; y++) {
        for (let x = m.fen[0]; x <= m.fen[2]; x++) {
          if (!plein(E.exportPixel(x + dec[0], y + dec[1]))) continue
          arrive++
          if (!m.pris.has(x + ',' + y)) enTrop++
        }
      }
      let manque = 0
      for (const clef of m.pris) {
        const [x, y] = clef.split(',').map(Number)
        if (!plein(E.exportPixel(x + dec[0], y + dec[1]))) manque++
      }
      const prise = m.pris.size
      return {
        prise,
        arrive,
        enTrop,
        manque,
        debordPct: prise === 0 ? null : +((100 * enTrop) / prise).toFixed(2),
        manquePct: prise === 0 ? null : +((100 * manque) / prise).toFixed(2),
      }
    },
    [decalage],
  )
}

/** L'aire d'encre PLEINE dans une fenêtre — l'instrument du cas de rotation. */
async function aireEncre(page, fen) {
  return page.evaluate(
    async ([f]) => {
      const E = window.__encre
      const m = window.__biais
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return -1
      const plein = (p) =>
        p !== null &&
        Math.max(Math.abs(p[0] - m.enc[0]), Math.abs(p[1] - m.enc[1]), Math.abs(p[2] - m.enc[2])) <= m.tol
      let n = 0
      for (let y = f[1]; y <= f[3]; y++) for (let x = f[0]; x <= f[2]; x++) if (plein(E.exportPixel(x, y))) n++
      return n
    },
    [fen],
  )
}

/** Le geste qui prend le morceau et l'emmène — 24 étapes, pointeur de confiance. */
async function glisser(page, cdp, decalage, saisie = SAISIE) {
  const chemin = segment(saisie[0], saisie[1], saisie[0] + decalage[0], saisie[1] + decalage[1], 24, 0.5)
  const gene = await obstacle(page, chemin)
  if (gene !== null) throw new Error(`glissement masqué : ${gene}`)
  await geste(cdp, chemin)
  await frame(page, 3)
}

/**
 * ALLER-RETOUR DE ZOOM — la recuisson LOD, c'est-à-dire le SECOND constructeur
 * d'options de tessellation (leçon n°66 : un drapeau de géométrie posé dans un
 * constructeur sur deux se défait tout seul quelques secondes après le geste).
 * On laisse le moteur recuire en millisecondes RÉELLES — une mesure prise trop
 * tôt lirait l'intérim (leçon n°41).
 */
async function allerRetourZoom(page) {
  await page.evaluate(async () => {
    const E = window.__encre
    const z = E.camera.tzoom
    E.camera.tzoom = z * 3
    E.camera.zoom = z * 3
    E.camera.dirty = true
    await new Promise((r) => setTimeout(r, 800))
    E.camera.tzoom = z
    E.camera.zoom = z
    E.camera.dirty = true
    await new Promise((r) => setTimeout(r, 800))
  })
  await frame(page, 5)
  return null
}

/**
 * ALLER-RETOUR PAR LE FORMAT NATIF — la persistance des plans de coupe. Le
 * document part en `.encre` et revient par les MÊMES fonctions que les deux
 * boutons : un morceau doit garder sa coupe franche APRÈS rechargement, pas
 * seulement en mémoire. (La persistance IndexedDB est coupée sous `?seed=`, ce
 * format-ci est donc le seul aller-retour disque jouable au banc.)
 */
async function allerRetourEncre(page) {
  const r = await page.evaluate(async () => {
    const E = window.__encre
    const av = E.galerieDoc()
    const b = await E.encreExporter(false)
    if (!b || b.ok !== true) return { erreur: `export .encre refusé : ${b && b.refus}` }
    const o = E.encreOctets()
    if (o === null) return { erreur: 'aucun octet .encre' }
    const imp = await E.encreImporter(o)
    if (!imp || imp.ok !== true) return { erreur: `import .encre refusé : ${imp && imp.refus}` }
    await new Promise((r2) => setTimeout(r2, 400))
    const ap = E.galerieDoc()
    return { octets: o.length, avant: av.empreinte, apres: ap.empreinte, traits: ap.traits }
  })
  await frame(page, 5)
  return r
}

/**
 * ROTATION EXACTE DE 90° par le VRAI contrôle — le champ d'angle de la barre de
 * sélection (`#sel-angle` + ⏎, qui appelle `rotationExacte`). Pas d'appel
 * direct : un banc qui piloterait la fonction prouverait un chemin que
 * l'utilisateur n'a pas.
 */
async function tourner90(page) {
  // Constat n°31 : le champ d'angle vit sur la barre de TRANSFORMATION — le
  // pilote l'ouvre par `#btn-transform` avant de le viser, comme une main. Le
  // détour ne coûte pas la sélection : `lasso` reste un outil de sélection,
  // donc `tools.install` ne rappelle pas `clearSelection`.
  await cliquerBarreSelection(page, 'sel-angle')
  await page.evaluate(() => {
    document.getElementById('sel-angle').value = ''
  })
  await page.keyboard.type('90')
  await page.keyboard.press('Enter')
  await frame(page, 5)
}

/* ─────────────────────────────── les passes ─────────────────────────────── */

/**
 * UNE PASSE COMPLÈTE : document neuf, trait posé, relevé d'avant, lasso,
 * glissement, relevé d'après. `suite` insère une épreuve entre le glissement et
 * une SECONDE mesure ; `avantEchap` la fait jouer tant que la sélection est
 * encore armée (ce dont la rotation a besoin).
 */
async function passe(poly, { suite = null, avantEchap = false, decalage = DECALAGE, saisie = SAISIE, fenetre = FEN_DEPART } = {}) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  const navs = []
  page.on('framenavigated', (f) => navs.push(f.url()))
  try {
    const { taille, opacite, cible } = await poserLeTrait(page, cdp)
    const avantEtat = await etat(page)
    const avant = await releverAvant(page, poly, cible.color, fenetre)
    await choisirOutil(page, 'selection')
    const mode = await choisirModeSelection(page, 'lasso')
    const gene = await obstacle(page, poly)
    if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
    await lasso(cdp, poly)
    await frame(page, 3)
    const attente = await page.evaluate(() => window.__encre.decoupeEnAttente())
    await glisser(page, cdp, decalage, saisie)
    let extra = null
    if (suite !== null && avantEchap) extra = await suite(page, cdp)
    await page.keyboard.press('Escape') // la teinte de sélection hors du chemin
    await frame(page, 3)
    const apres = await mesurerArrivee(page, decalage)
    if (suite !== null && !avantEchap) extra = await suite(page, cdp)
    const apres2 = suite === null || avantEchap ? null : await mesurerArrivee(page, decalage)
    // Les PLANS DE COUPE tels que le DOCUMENT les porte : c'est la preuve de
    // neutralité du chemin longitudinal (aucun plan) et celle de la persistance.
    const plans = await page.evaluate(() =>
      window.__encre.strokes
        .filter((s) => !s.deleted)
        .map((s) => ({
          id: s.id,
          capS: s.brush.capStart !== false,
          capE: s.brush.capEnd !== false,
          dS: s.brush.cutStartDir ?? null,
          dE: s.brush.cutEndDir ?? null,
        })),
    )
    const finEtat = await etat(page)
    return {
      taille,
      opacite,
      cible,
      mode,
      traitsAvant: avantEtat.traits,
      traitsApres: finEtat.traits,
      transverse: attente.length === 1 ? attente[0].transverse : null,
      troncons: attente.length === 1 ? attente[0].troncons : 0,
      avant,
      apres,
      apres2,
      extra,
      plans,
      navs: navs.length,
      erreurs: erreurs.length,
      messages: erreurs.slice(0, 2),
    }
  } finally {
    await fermer()
  }
}

/**
 * LA GARDE DE PRÉMISSE — « cette mesure porte-t-elle sur quelque chose ? » Un
 * pourcentage calculé sur un geste qui n'a pas eu lieu ne se compare à aucun
 * seuil : il se REFUSE (leçon n°95).
 */
function garde(r, transverseAttendu) {
  if (r.navs > 0) return `PRÉMISSE FAUSSE — la page s'est rechargée ${r.navs} fois (une écriture dans src/ ?)`
  if (r.erreurs > 0) return `PRÉMISSE FAUSSE — ${r.erreurs} erreur(s) JS : ${r.messages.join(' | ')}`
  if (r.mode !== 'lasso') return `PRÉMISSE FAUSSE — mode « ${r.mode} » au lieu du lasso`
  if (r.taille !== TAILLE || r.opacite !== OPACITE) {
    return `PRÉMISSE FAUSSE — brosse ${r.taille} px / opacité ${r.opacite} au lieu de ${TAILLE} / ${OPACITE}`
  }
  if (r.cible.alpha < 1) {
    return `PRÉMISSE FAUSSE — trait à alpha ${r.cible.alpha} : le tranchage net ne s'arme QUE sur l'opaque`
  }
  if (r.traitsAvant !== TRAITS) return `PRÉMISSE FAUSSE — ${r.traitsAvant} traits avant le lasso au lieu de ${TRAITS}`
  if (r.avant.erreur !== undefined) return `PRÉMISSE FAUSSE — ${r.avant.erreur}`
  if (r.avant.k !== 1) {
    return `PRÉMISSE FAUSSE — image exportée à ×${r.avant.k} : le décalage d'index ne vaut plus le décalage écran`
  }
  if (r.avant.prise < 2000) return `PRÉMISSE FAUSSE — le lasso n'enferme que ${r.avant.prise} px d'encre`
  if (r.transverse !== transverseAttendu) {
    return `PRÉMISSE FAUSSE — chemin « transverse: ${r.transverse} » au lieu de ${transverseAttendu} : ce n'est pas le code qu'on croit exercer`
  }
  if (r.traitsApres <= r.traitsAvant) return `PRÉMISSE FAUSSE — ${r.traitsApres} traits après : rien n'a été découpé`
  if (r.apres.erreur !== undefined) return `PRÉMISSE FAUSSE — ${r.apres.erreur}`
  if (r.apres.arrive < 1000) return `PRÉMISSE FAUSSE — ${r.apres.arrive} px arrivés : le morceau n'a pas bougé`
  return null
}

const resume = (nom, r) =>
  `${nom} · transverse ${r.transverse} · ${r.troncons} tronçons · doc ${r.traitsAvant}→${r.traitsApres}` +
  ` · enfermé ${r.avant.prise} px · arrivé ${r.apres.arrive} px` +
  ` · EN TROP ${r.apres.enTrop} (${r.apres.debordPct} %) · manquant ${r.apres.manque} (${r.apres.manquePct} %)`

/* ─────────────────────────────── le banc ─────────────────────────────── */

const j = journal(`BANC COUPE EN BIAIS — le lasso oblique est-il respecté ? (bande de pente ${PENTE_BIAIS})`)

const biais = await passe(POLY_BIAIS)
j.note(resume('OBLIQUE  ', biais))
const droit = await passe(POLY_DROIT)
j.note(resume('PERPENDIC', droit))
const zoom = await passe(POLY_BIAIS, { suite: allerRetourZoom })
j.note(resume('ZOOM A/R ', zoom) + ` → après recuisson : ${zoom.apres2 && zoom.apres2.debordPct} %`)
const disque = await passe(POLY_BIAIS, { suite: allerRetourEncre })
j.note(
  resume('RECHARGE ', disque) +
    ` → après aller-retour .encre : ${disque.apres2 && disque.apres2.debordPct} % · ${JSON.stringify(disque.extra)}`,
)
/**
 * LA RECOUPE — un morceau DÉJÀ tranché en travers, redécoupé LONGITUDINALEMENT.
 * C'est le cas nominal du moteur (« recouper un morceau déjà découpé doit
 * marcher », `bakeRadius`) et le seul où la question « d'où vient ce plan ? » a
 * une réponse fausse possible : le plan du PARENT, hérité par le `...` de sa
 * brosse et posé sur des bouts qui ne sont plus les siens.
 *
 * Le morceau part vers le HAUT (décalage −220) parce que la barre de modes de
 * sélection occupe y ≥ 615 pour x ∈ [320, 960] : le second lasso a besoin d'un
 * couloir libre de part et d'autre du morceau, et il est au-dessus.
 */
const POLY_RECOUPE = [
  [505, 120],
  [505, 240],
  [535, 240],
  [535, 120],
]
async function recoupe(page, cdp) {
  // Les plans du PARENT, relevés AVANT la recoupe : sans eux, le cas ne peut
  // comparer que « y a-t-il un plan ? » et jamais « est-ce LE BON ? ». On relève
  // tous les traits vivants ; le parent sera celui que la recoupe fait
  // disparaître, ce qui l'identifie sans supposer d'ordre d'id.
  const avant = await page.evaluate(() =>
    window.__encre.strokes
      .filter((s) => !s.deleted)
      .map((s) => ({ id: s.id, dS: s.brush.cutStartDir ?? null, dE: s.brush.cutEndDir ?? null })),
  )
  const avantIds = Math.max(...avant.map((p) => p.id))
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  const gene = await obstacle(page, POLY_RECOUPE)
  if (gene !== null) throw new Error(`second lasso masqué : ${gene}`)
  await lasso(cdp, POLY_RECOUPE)
  await frame(page, 3)
  const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
  const chemin = segment(520, 180, 520, 300, 16, 0.5)
  const g2 = await obstacle(page, chemin)
  if (g2 !== null) throw new Error(`second glissement masqué : ${g2}`)
  await geste(cdp, chemin)
  await frame(page, 3)
  await page.keyboard.press('Escape')
  await frame(page, 3)
  const nes = await page.evaluate(
    (seuil) =>
      window.__encre.strokes
        .filter((s) => !s.deleted && s.id > seuil)
        .map((s) => ({
          id: s.id,
          capS: s.brush.capStart !== false,
          capE: s.brush.capEnd !== false,
          dS: s.brush.cutStartDir ?? null,
          dE: s.brush.cutEndDir ?? null,
        })),
    avantIds,
  )
  // LE PARENT = celui qui a disparu. `splitStroke` retire le trait découpé ; si
  // rien n'a disparu, la recoupe n'a pas eu lieu et le cas doit le dire au lieu
  // d'asserter sur un ensemble vide (leçon n°101).
  const vivants = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.id))
  const parent = avant.find((p) => !vivants.includes(p.id)) ?? null
  return { transverse: att.length === 1 ? att[0].transverse : null, avantIds, nes, parent }
}
const recoupee = await passe(POLY_BIAIS, { decalage: [0, -220], suite: recoupe })
j.note(
  `RECOUPE   · second lasso transverse=${recoupee.extra.transverse}` +
    ` · ${recoupee.extra.nes.length} morceau(x) neuf(s) · plans : ` +
    JSON.stringify(recoupee.extra.nes.map((p) => [p.id, p.dS, p.dE])),
)

/**
 * LE DISTORT — l'homographie, c'est-à-dire le SEUL producteur de géométrie qui
 * réécrit les points d'un trait sans passer par une similitude.
 *
 * Pourquoi lui et pas la rotation (cas 6) : la rotation est traitée par
 * `applyXformToStroke`, dont le jumeau `appliquerDistort` avait été oublié — la
 * classe de la leçon n°105 prise en flagrant délit. Et le défaut y est
 * SYMÉTRIQUE DANS L'HISTORIQUE, ce que le cas 6 ne peut pas voir : le `before`
 * d'un pas de transformation porte la brosse (il vient de `snapshotGeom`), le
 * `after` non — donc ⌘Z rend bien les plans d'AVANT, et ⌘⇧Z laisse au morceau
 * DISTORDU les plans du morceau NON distordu. L'undo et le redo du même geste
 * ne rendent alors pas le même document, et rien ne le dit.
 *
 * On saisit le coin `nw` de la boîte de sélection, calculé depuis la bbox MONDE
 * du morceau par la même projection que le moteur (`camera.worldToScreen*`) —
 * jamais une position devinée à l'écran.
 */
const DISTORT_TIRE = [46, 28] // le coin nw tiré en diagonale : ni translation, ni similitude
async function etatDoc(page) {
  return page.evaluate(() =>
    window.__encre.strokes
      .filter((s) => !s.deleted)
      .map((s) => ({
        id: s.id,
        dS: s.brush.cutStartDir ?? null,
        dE: s.brush.cutEndDir ?? null,
        // Empreinte de GÉOMÉTRIE : sans elle, un undo/redo qui perdrait les
        // POINTS passerait pour bon tant que les plans concordent.
        pts: Array.from(s.points).reduce((h, v) => (Math.imul(h ^ Math.round(v * 64), 16777619) >>> 0), 2166136261),
      })),
  )
}
const az = (d) => (d === null ? null : Math.round((Math.atan2(d[1], d[0]) * 180) / Math.PI))
async function distordre(page, cdp) {
  // Constat n°31 : l'onglet Distort vit sur la barre de TRANSFORMATION — le
  // pilote l'ouvre par `#btn-transform` avant de cliquer, comme une main.
  await cliquerBarreSelection(page, 'btn-xform-distort')
  await frame(page, 3)
  // La poignée LÀ OÙ LE MOTEUR LA MET (`__encre.poignees()` rend
  // `handlePositions`), et non une boîte recalculée par le banc : une seconde
  // dérivation raterait la saisie et l'échec se lirait « le geste n'a rien
  // fait » au lieu de « la sonde vise mal » (leçon n°66).
  const coin = await page.evaluate(() => {
    const p = window.__encre.poignees()
    return p === null ? null : p.nw
  })
  if (coin === null) return { refus: 'aucune boîte de sélection : rien à distordre' }
  const avant = await etatDoc(page)
  const chemin = segment(coin[0], coin[1], coin[0] + DISTORT_TIRE[0], coin[1] + DISTORT_TIRE[1], 12, 0.5)
  const gene = await obstacle(page, chemin)
  if (gene !== null) return { refus: `poignée masquée : ${gene}` }
  await geste(cdp, chemin)
  await frame(page, 5)
  const apres = await etatDoc(page)
  // ⌘Z puis ⌘⇧Z : le document doit revenir EXACTEMENT là où le distort l'avait
  // laissé — points ET plans. C'est la seule assertion qui voie la dissymétrie.
  await page.keyboard.down('Meta'); await page.keyboard.press('z'); await page.keyboard.up('Meta')
  await frame(page, 5)
  const annule = await etatDoc(page)
  await page.keyboard.down('Meta'); await page.keyboard.down('Shift')
  await page.keyboard.press('z')
  await page.keyboard.up('Shift'); await page.keyboard.up('Meta')
  await frame(page, 5)
  const refait = await etatDoc(page)
  return { refus: null, coin, avant, apres, annule, refait }
}
const dist = await passe(POLY_BIAIS, { avantEchap: true, suite: distordre })
j.note(
  dist.extra.refus !== null
    ? `DISTORT   · REFUSÉ — ${dist.extra.refus}`
    : `DISTORT   · coin (${dist.extra.coin.map(Math.round).join(', ')}) tiré de ${DISTORT_TIRE.join(',')}` +
      ` · plans avant ${JSON.stringify(dist.extra.avant.map((p) => [az(p.dS), az(p.dE)]))}` +
      ` · après ${JSON.stringify(dist.extra.apres.map((p) => [az(p.dS), az(p.dE)]))}` +
      ` · ⌘Z ${JSON.stringify(dist.extra.annule.map((p) => [az(p.dS), az(p.dE)]))}` +
      ` · ⌘⇧Z ${JSON.stringify(dist.extra.refait.map((p) => [az(p.dS), az(p.dE)]))}`,
)

/**
 * LE GESTE QUI MOTIVE LA SECONDE BORNE DE LA FENÊTRE — un lasso oblique posé
 * près du BOUT ROND du trait, qui en détache un morceau COURT.
 *
 * C'est le seul régime où la fenêtre, ouverte depuis la coupure, atteint le bout
 * OPPOSÉ du morceau et rabote son embout ROND : le morceau n'a pas assez de
 * longueur pour sortir de sa propre fenêtre. Mesuré en synthétique à 209,5 px²
 * (`banc:plans-coupe`) ; ici on le joue POUR DE VRAI, au lasso, sur le document.
 *
 * `X_BOUT` : la bande est posée pour que le morceau pris contienne l'extrémité
 * DROITE du trait (x = 800) et fasse ~40 px de long, soit ~2 rayons. La saisie
 * tombe DANS ce morceau et non au milieu du trait — d'où `saisie`.
 */
const X_BOUT = 774
const POLY_BOUT = (() => {
  const dx = 100 / PENTE_BIAIS
  return [
    [X_BOUT - dx, 300],
    [X_BOUT + dx, 500],
    [X_BOUT + dx + 70, 500],
    [X_BOUT - dx + 70, 300],
  ]
})()
/** Fenêtre du BOUT ROND : le morceau vit autour de x = 800, hors de `FEN_DEPART`. */
const FEN_BOUT = [700, 370, 860, 430]
const bout = await passe(POLY_BOUT, { saisie: [795, 400], fenetre: FEN_BOUT })
j.note(
  `BOUT ROND · transverse ${bout.transverse} · ${bout.troncons} tronçons · doc ${bout.traitsAvant}→${bout.traitsApres}` +
    ` · enfermé ${bout.apres.prise} px · arrivé ${bout.apres.arrive} px` +
    ` · EN TROP ${bout.apres.enTrop} (${bout.apres.debordPct} %) · MANQUANT ${bout.apres.manque} (${bout.apres.manquePct} %)`,
)

const rot = await passe(POLY_BIAIS, {
  avantEchap: true,
  suite: async (page) => {
    const avant = await aireEncre(page, FEN_ROTATION)
    await tourner90(page)
    const apres = await aireEncre(page, FEN_ROTATION)
    return { aireAvant: avant, aireApres: apres }
  },
})
const rotPct = rot.extra.aireAvant > 0 ? (100 * (rot.extra.aireApres - rot.extra.aireAvant)) / rot.extra.aireAvant : null
/**
 * LE TÉMOIN DE LA ROTATION — le MÊME quart de tour, sur le morceau du lasso
 * PERPENDICULAIRE, dont la géométrie ne dépend d'aucun plan de coupe fourni
 * (chemin longitudinal, `transverse: false`). Tout ce qu'il rend est donc de la
 * RASTÉRISATION : un contour oblique compté au pixel ne donne pas le même
 * nombre de pixels à 0° et à 90°, et c'est irréductible à cette résolution.
 * Sans lui, le cas 6 comparait une aire à un seuil ABSOLU et ne pouvait pas
 * distinguer « le plan a mal tourné » de « le rasteur a compté autrement ».
 */
const rotTemoin = await passe(POLY_DROIT, {
  avantEchap: true,
  suite: async (page) => {
    const avant = await aireEncre(page, FEN_ROTATION)
    await tourner90(page)
    const apres = await aireEncre(page, FEN_ROTATION)
    return { aireAvant: avant, aireApres: apres }
  },
})
const rotTemPct =
  rotTemoin.extra.aireAvant > 0
    ? (100 * (rotTemoin.extra.aireApres - rotTemoin.extra.aireAvant)) / rotTemoin.extra.aireAvant
    : null
j.note(
  `ROTATION  · aire du morceau ${rot.extra.aireAvant} px → ${rot.extra.aireApres} px après un quart de tour` +
    ` (${rotPct === null ? 'n/a' : rotPct.toFixed(2) + ' %'})` +
    ` · TÉMOIN longitudinal ${rotTemoin.extra.aireAvant} → ${rotTemoin.extra.aireApres} px` +
    ` (${rotTemPct === null ? 'n/a' : rotTemPct.toFixed(2) + ' %'})`,
)

const gBiais = garde(biais, true)
const gDroit = garde(droit, false)
const gZoom = garde(zoom, true)
const gDisque = garde(disque, true)

j.cas(
  'prémisse · cinq passes comparables, chacune sur le chemin qu’elle prétend exercer',
  `0 rechargement, 0 erreur JS, brosse ${TAILLE}/${OPACITE}, ${TRAITS} traits, image ×1, oblique ⇒ transverse, perpendiculaire ⇒ longitudinal`,
  gBiais ?? gDroit ?? gZoom ?? gDisque ?? `oblique transverse=${biais.transverse}, perpendiculaire=${droit.transverse}`,
  gBiais === null && gDroit === null && gZoom === null && gDisque === null,
)

/**
 * ── 1. LE CAS DE REDA ──
 * Assertion : l'encre arrivée à destination qui n'était PAS enfermée par le
 * lasso reste sous `DEBORD_MAX` % de l'encre enfermée. Le bug qui fait tomber ce
 * cas : n'importe quelle encre transportée que le lasso n'entourait pas — les
 * croissants d'embout en sont l'espèce connue.
 */
j.cas(
  '1 · au lasso OBLIQUE, le morceau déplacé ne déborde pas du lasso',
  `encre en trop < ${DEBORD_MAX} % de l’encre enfermée`,
  gBiais ?? `${biais.apres.enTrop} px en trop sur ${biais.avant.prise} enfermés = ${biais.apres.debordPct} %`,
  gBiais === null && biais.apres.debordPct !== null && biais.apres.debordPct < DEBORD_MAX,
)

/**
 * ── 2. LE DÉFAUT SYMÉTRIQUE ──
 * Assertion : l'encre enfermée qui n'arrive PAS reste sous `MANQUE_MAX` %. Le
 * bug qui fait tomber ce cas : un correctif qui supprimerait le débord en
 * AMPUTANT le morceau (plan trop avancé, clip du mauvais côté). Une métrique
 * d'union serait aveugle à cette paire-là (leçon n°96).
 */
j.cas(
  '2 · … et il n’a pas maigri pour autant',
  `encre manquante < ${MANQUE_MAX} % de l’encre enfermée`,
  gBiais ?? `${biais.apres.manque} px manquants = ${biais.apres.manquePct} %`,
  gBiais === null && biais.apres.manquePct !== null && biais.apres.manquePct < MANQUE_MAX,
)

/**
 * ── 3. LE CHEMIN LONGITUDINAL N'A PAS BOUGÉ ──
 * Assertion : sur le lasso PERPENDICULAIRE — dont `decoupeEnAttente()` affirme
 * qu'il est passé par `transverse: false` — le débord ET le manque valent
 * EXACTEMENT zéro pixel. Pas « sous une borne » : zéro. Le clip longitudinal
 * reproduit le polygone au pixel, et c'est la seule forme que peut prendre ici
 * la promesse « ce diff ne touche pas ce chemin ».
 */
j.cas(
  '3 · au lasso PERPENDICULAIRE (chemin longitudinal), le résultat est exact au pixel',
  '0 px en trop ET 0 px manquant, sur transverse: false',
  gDroit ?? `en trop ${droit.apres.enTrop} px · manquant ${droit.apres.manque} px`,
  gDroit === null && droit.apres.enTrop === 0 && droit.apres.manque === 0,
)

/**
 * ── 4. SURVIE À UN ALLER-RETOUR DE ZOOM (leçon n°66) ──
 * Assertion : le débord mesuré après une recuisson LOD ne s'écarte pas de plus
 * de `STABLE_MAX` point du débord mesuré juste après le geste. Le bug qui fait
 * tomber ce cas : un champ de géométrie posé dans UN SEUL des deux
 * constructeurs d'options — la première recuisson venue le défait, et l'écran
 * change tout seul quelques secondes après le geste.
 */
const dZoom =
  zoom.apres2 === null || zoom.apres.debordPct === null || zoom.apres2.debordPct === null
    ? null
    : Math.abs(zoom.apres2.debordPct - zoom.apres.debordPct)
j.cas(
  '4 · la coupe survit à un aller-retour de zoom (recuisson LOD)',
  `débord identique à ${STABLE_MAX} point près avant/après recuisson`,
  gZoom ?? `${zoom.apres.debordPct} % → ${zoom.apres2 && zoom.apres2.debordPct} % (écart ${dZoom})`,
  gZoom === null && dZoom !== null && dZoom <= STABLE_MAX,
)

/**
 * ── 5. SURVIE À UN RECHARGEMENT (format natif) ──
 * Assertion : après un aller-retour `.encre`, l'empreinte de géométrie du
 * document est INCHANGÉE et le débord ne s'écarte pas de plus de `STABLE_MAX`
 * point. Le bug qui fait tomber ce cas : des plans de coupe que la sérialisation
 * ne porte pas — un morceau qui rouvre son arrondi au rechargement, en silence.
 */
const dDisque =
  disque.apres2 === null || disque.apres.debordPct === null || disque.apres2.debordPct === null
    ? null
    : Math.abs(disque.apres2.debordPct - disque.apres.debordPct)
const empreinteOk =
  disque.extra !== null && disque.extra.erreur === undefined && disque.extra.avant === disque.extra.apres
j.cas(
  '5 · la coupe survit à un aller-retour par le format natif (.encre)',
  `empreinte de géométrie identique ET débord identique à ${STABLE_MAX} point près`,
  gDisque ??
    `empreinte ${disque.extra && disque.extra.avant} → ${disque.extra && disque.extra.apres}` +
      ` · débord ${disque.apres.debordPct} % → ${disque.apres2 && disque.apres2.debordPct} %`,
  gDisque === null && empreinteOk && dDisque !== null && dDisque <= STABLE_MAX,
)

/**
 * ── 6. LES PLANS DE COUPE TOURNENT AVEC LE MORCEAU (point 4 du correctif) ──
 * Assertion : après un quart de tour exact, l'aire d'encre du morceau ne varie
 * pas de plus de `ROT_MAX` %, dans un sens NI dans l'autre. Le bug qui fait
 * tomber ce cas — et qui a été joué pour de bon : une direction stockée dans le
 * repère du morceau et NON transformée. Le plan cesse alors de faire face à son
 * embout et mord dans le morceau : −14,5 % d'aire, mesuré sous sabotage.
 */
/**
 * ⚠️ LA BORNE RESTE À 2 %, ET CE CAS EST ROUGE — C'EST L'INFORMATION.
 * Elle avait été portée de 2 à 4 % dans le diff même qui la fait mordre : c'est
 * le geste complaisant par excellence (leçon n°95), et il est annulé. Ce que le
 * banc doit rendre, c'est le chiffre et son témoin, pas un vert acheté.
 *
 * LES MESURES, MÊME FICHIER DE BANC JOUÉ CONTRE TROIS SERVEURS, aujourd'hui :
 *   `1a979f4` (HEAD)                     2 712 → 2 673 px = **−1,44 %**
 *   cette tranche, `QUAD_LAISSE = 0`     2 712 → 2 673 px = **−1,44 %** (au pixel)
 *   cette tranche                        2 606 → 2 546 px = **−2,30 %**
 * La perte ABSOLUE passe de 39 à 60 px (+54 %) : ce n'est donc pas un artefact
 * de dénominateur, et l'isolation désigne UNE cause — le rabattement des quads.
 *
 * CE QUI EST ÉTABLI, ET CE QUI NE L'EST PAS :
 *  1. la GÉOMÉTRIE est exactement congruente — le même morceau et ses deux plans
 *     tournés de 90° puis re-tessellés hors navigateur, rastérisés à ×4 :
 *     **0,00 % d'écart d'aire** ;
 *  2. le TÉMOIN longitudinal rend **0,00 %** lui aussi — mais il est DÉGÉNÉRÉ et
 *     je le dis : son morceau est un rectangle aligné sur les axes, donc il ne
 *     mesure aucune rastérisation de bord OBLIQUE. Il borne une contribution,
 *     pas toutes ;
 *  3. le défaut que ce cas existe pour attraper vaut **−14,5 %** (sabotage A :
 *     une direction non transformée) ;
 *  4. le résidu du navigateur, lui, n'est PAS expliqué par 1 et 2 — les deux
 *     contrôles rendent 0,00 % et il a pourtant empiré. Il passe par le chemin
 *     de RE-POSE (`applyXformToStroke` réécrit les points dans un repère neuf,
 *     en Float32, puis re-tessellise), et une silhouette plus NETTE y est
 *     plausiblement plus sensible. Non établi.
 *
 * L'ASSERTION EST L'ÉCART AU TÉMOIN, pas une valeur absolue : le témoin porte la
 * part de RASTÉRISATION (un contour oblique ne rend pas le même nombre de pixels
 * à 0° et à 90°), ce qui reste au-dessus est ce que la coupe a perdu. Le témoin
 * étant à 0,00 %, le rouge d'aujourd'hui vaut 2,30 points — à trancher par Reda
 * au gate : la taille (60 px sur 2 606) est probablement invisible au geste,
 * mais c'est un chiffre qui a DOUBLÉ, et le masquer était le défaut.
 */
const gRot =
  rotPct === null
    ? 'PRÉMISSE FAUSSE — aire nulle avant rotation'
    : rotTemPct === null
      ? 'PRÉMISSE FAUSSE — témoin d’aire nulle'
      : rotTemoin.transverse !== false
        ? `PRÉMISSE FAUSSE — le témoin n’est pas longitudinal (${rotTemoin.transverse}) : sa géométrie dépend d’un plan fourni`
        : null
j.cas(
  '6 · un quart de tour ne change pas l’encre que la coupe a laissée au morceau',
  `écart au TÉMOIN longitudinal ≤ ${ROT_MAX} points, en valeur absolue, après rotation de 90°`,
  gRot ??
    `${rot.extra.aireAvant} → ${rot.extra.aireApres} px (${rotPct.toFixed(2)} %) · TÉMOIN ${rotTemPct.toFixed(2)} %` +
      ` ⇒ écart ${Math.abs(rotPct - rotTemPct).toFixed(2)} pt` +
      ` (HEAD 1a979f4 : −1,44 % · même arbre à QUAD_LAISSE = 0 : −1,44 %)`,
  gRot === null && Math.abs(rotPct - rotTemPct) <= ROT_MAX,
)

/**
 * ── 7. LE PLAN SUIT LE BOUT : JETÉ AUX BOUTS NEUFS, GARDÉ AUX BOUTS DU PARENT ──
 *
 * ⚠️ CE CAS A CERTIFIÉ UN DÉFAUT, et c'est pour ça qu'il est réécrit. Sa version
 * d'origine assertait « AUCUN morceau neuf ne porte de plan » : la bonne règle
 * énoncée SANS SON EXCEPTION. Elle est vraie des bouts INTÉRIEURS, qui sont
 * neufs, et fausse des deux bouts EXTRÊMES — `clipBakedByPoly` donne au PREMIER
 * morceau le `capStart` du parent et au DERNIER son `capEnd`, donc les mêmes
 * bouts, tranchés par les mêmes plans. Tant que l'assertion était là, le
 * correctif la faisait rougir : le cas PROTÉGEAIT la perte (leçon n°109).
 *
 * La règle juste tient en une phrase et se mesure sans dépendre d'un ordre :
 * **exactement autant de plans hérités que le parent en portait, chacun sur un
 * morceau différent, et chacun ÉGAL à celui du parent.** Elle tombe des DEUX
 * côtés — c'est ce qui la rend utile :
 *   · si un découpeur JETTE les plans extrêmes (le défaut d'aujourd'hui), le
 *     compte est 0 au lieu de 2 → ROUGE. Mesuré : `dS: null, dE: null` sur les
 *     deux morceaux d'un parent qui portait `[1, 0]` aux deux bouts ;
 *   · si le `...` de la brosse les RECOPIE sur tout le monde (le défaut que la
 *     version d'origine surveillait, et qui reste réel), le compte dépasse, ou
 *     un même bout est porté deux fois → ROUGE.
 */
const par = recoupee.extra.parent
const attendus = par === null ? 0 : (par.dS !== null ? 1 : 0) + (par.dE !== null ? 1 : 0)
const porteursS = recoupee.extra.nes.filter((p) => p.dS !== null)
const porteursE = recoupee.extra.nes.filter((p) => p.dE !== null)
const meme = (a, b) => a !== null && b !== null && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6
const fautes = []
if (par !== null) {
  if (par.dS !== null && porteursS.length !== 1) fautes.push(`${porteursS.length} morceau(x) portent un dS, attendu 1`)
  if (par.dS === null && porteursS.length !== 0) fautes.push(`${porteursS.length} dS INVENTÉ(s) — le parent n'en avait pas`)
  if (par.dE !== null && porteursE.length !== 1) fautes.push(`${porteursE.length} morceau(x) portent un dE, attendu 1`)
  if (par.dE === null && porteursE.length !== 0) fautes.push(`${porteursE.length} dE INVENTÉ(s) — le parent n'en avait pas`)
  for (const p of porteursS) if (!meme(p.dS, par.dS)) fautes.push(`id ${p.id} dS ${JSON.stringify(p.dS)} ≠ parent ${JSON.stringify(par.dS)}`)
  for (const p of porteursE) if (!meme(p.dE, par.dE)) fautes.push(`id ${p.id} dE ${JSON.stringify(p.dE)} ≠ parent ${JSON.stringify(par.dE)}`)
}
const gRecoupe =
  recoupee.erreurs > 0
    ? `PRÉMISSE FAUSSE — ${recoupee.erreurs} erreur(s) JS`
    : recoupee.extra.transverse !== false
      ? `PRÉMISSE FAUSSE — le second lasso est passé par transverse: ${recoupee.extra.transverse}, pas par le clip longitudinal`
      : recoupee.extra.nes.length < 2
        ? `PRÉMISSE FAUSSE — ${recoupee.extra.nes.length} morceau(x) neuf(s) : la recoupe n'a pas eu lieu`
        : par === null
          ? "PRÉMISSE FAUSSE — aucun trait n'a disparu : le parent n'a pas été recoupé"
          : attendus === 0
            ? "PRÉMISSE FAUSSE — le parent ne porte AUCUN plan : le cas n'a rien à surveiller (leçon n°101)"
            : null
j.cas(
  '7 · le plan est JETÉ aux bouts neufs et GARDÉ aux deux bouts du parent',
  `exactement ${attendus} plan(s) hérité(s), sur des morceaux distincts, chacun égal à celui du parent`,
  gRecoupe ??
    (fautes.length === 0
      ? `parent dS ${JSON.stringify(par.dS)} dE ${JSON.stringify(par.dE)} → ${porteursS.length} dS + ${porteursE.length} dE hérités, conformes, sur ${recoupee.extra.nes.length} morceaux`
      : fautes.join(' · ')),
  gRecoupe === null && fautes.length === 0,
)

/** Deux états du document sont-ils LE MÊME ? Plans ET empreinte de points. */
const dMemeEtat = (a, b) =>
  a.length === b.length &&
  a.every((p, i) => {
    const q = b[i]
    const d = (u, v) =>
      (u === null) === (v === null) && (u === null || (Math.abs(u[0] - v[0]) < 1e-6 && Math.abs(u[1] - v[1]) < 1e-6))
    return p.id === q.id && p.pts === q.pts && d(p.dS, q.dS) && d(p.dE, q.dE)
  })

/**
 * ── 8. AUCUN PLAN NE SURVIT INCHANGÉ À UNE DÉFORMATION ──
 *
 * Un plan de coupe vit dans le repère LOCAL du trait. Le Distort réécrit ce
 * repère par une homographie — donc, après lui, un plan qui porte encore le
 * MÊME nombre porte un azimut du repère d'AVANT. Ce n'est pas un embout qui
 * s'arrondit : un plan désorienté MORD (−14,5 % d'aire, sabotage A), il est
 * PERSISTÉ, et aucun pas d'historique ne le décrit.
 *
 * Assertion : de chaque plan présent AVANT et APRÈS, l'azimut a CHANGÉ. Deux
 * façons de la satisfaire, et les deux sont acceptables — le plan a été
 * TRANSPORTÉ (`brosseDistordue`, la jacobienne à son ancre), ou il a été RETIRÉ
 * (le filet de `setStrokeGeometry`, qui dégrade vers le défaut CONNU). Ce que
 * l'assertion interdit, c'est la troisième : le plan LAISSÉ TEL QUEL.
 *
 * ⚠️ Elle a besoin d'une déformation qui ne soit ni une translation ni une
 * similitude, sinon l'azimut serait légitimement invariant et le cas ne dirait
 * rien. On tire donc UN coin en diagonale, et la prémisse vérifie que la
 * géométrie a bougé (empreinte de points) avant de conclure quoi que ce soit.
 */
const dx = dist.extra
const dGeoBouge = dx.refus !== null ? false : dx.avant.some((p, i) => dx.apres[i] !== undefined && dx.apres[i].pts !== p.pts)
const dPerimes = dx.refus !== null ? [] : dx.avant.flatMap((p, i) => {
  const q = dx.apres[i]
  // SEULS LES TRAITS RÉÉCRITS SONT CONCERNÉS. Les morceaux laissés sur place —
  // ceux que le lasso n'a pas emportés — gardent légitimement leurs plans : leur
  // repère n'a pas bougé. Les inclure ferait rougir le cas sur du code correct,
  // et c'est exactement ce qu'il a fait à sa première écriture.
  if (q === undefined || q.pts === p.pts) return []
  const fige = (u, v) => u !== null && v !== null && Math.abs(az(u) - az(v)) < 1
  const out = []
  if (fige(p.dS, q.dS)) out.push(`id ${p.id} dS figé à ${az(p.dS)}°`)
  if (fige(p.dE, q.dE)) out.push(`id ${p.id} dE figé à ${az(p.dE)}°`)
  return out
})
/** Traits dont les POINTS ont changé — c'est-à-dire ceux que le Distort a
 * effectivement réécrits, et les seuls dont le repère a bougé. */
const dReecrits = dx.refus !== null ? 0 : dx.avant.filter((p, i) => dx.apres[i] !== undefined && dx.apres[i].pts !== p.pts).length
/** …et ceux d'entre eux qui portaient un plan : si aucun, le cas n'a rien à
 * surveiller et il le DIT, plutôt que de passer sur un ensemble vide. */
const dPlansReecrits = dx.refus !== null ? 0 : dx.avant.filter((p, i) => dx.apres[i] !== undefined && dx.apres[i].pts !== p.pts && (p.dS !== null || p.dE !== null)).length
/**
 * L'ÉCART ENTRE LES DEUX ROTATIONS d'un même morceau — la grandeur qui distingue
 * une jacobienne PAR ANCRE d'une jacobienne UNIQUE.
 *
 * ⚠️ CE CHIFFRE EST LE TROU QUE LA RELECTURE ADVERSE A DÉMONTRÉ. Elle a remplacé
 * la jacobienne par ancre par une jacobienne unique pour les deux bouts — le mur
 * n°8 que le commentaire de `brosseDistordue` combat sur dix lignes — et les
 * bancs rendaient des verdicts IDENTIQUES : seule la ligne de TRACE changeait
 * (`[−12, −7]` devenait `[−12, −12]`). Un cas qui ne voit pas ça ne protège pas
 * ce que son titre promet. Une homographie n'a pas de partie linéaire unique :
 * elle en a une PAR POINT, et c'est précisément ce qu'on veut prouver.
 */
const dEcarts = dx.refus !== null ? [] : dx.avant.flatMap((p, i) => {
  const q = dx.apres[i]
  if (q === undefined || q.pts === p.pts) return []
  if (p.dS === null || p.dE === null || q.dS === null || q.dE === null) return []
  // ROTATION de chaque plan, puis écart entre les deux rotations. C'est l'écart
  // des ROTATIONS et non des azimuts : deux plans peuvent partir d'azimuts
  // différents et tourner pareil, et c'est « tourner pareil » qui trahit la
  // jacobienne unique.
  return [{ id: p.id, rS: az(q.dS) - az(p.dS), rE: az(q.dE) - az(p.dE) }]
})
const dEcartMax = dEcarts.reduce((m, e) => Math.max(m, Math.abs(e.rS - e.rE)), 0)
const gDistBase =
  dist.erreurs > 0
    ? `PRÉMISSE FAUSSE — ${dist.erreurs} erreur(s) JS`
    : dx.refus !== null
      ? `PRÉMISSE FAUSSE — ${dx.refus}`
      : !dGeoBouge
        ? "PRÉMISSE FAUSSE — le Distort n'a réécrit AUCUN point : le geste n'a pas eu lieu"
        : dPlansReecrits === 0
          ? 'PRÉMISSE FAUSSE — aucun trait RÉÉCRIT ne portait de plan : rien à transporter (leçon n°101)'
          : null
j.cas(
  '8 · aucun plan ne survit INCHANGÉ à un Distort (transporté ou retiré, jamais périmé)',
  'tout plan présent avant ET après a changé d’azimut d’au moins 1°',
  gDistBase ??
    (dPerimes.length === 0
      ? `${dReecrits} trait(s) réécrit(s) · plans ${JSON.stringify(dx.avant.map((p) => [az(p.dS), az(p.dE)]))} → ${JSON.stringify(dx.apres.map((p) => [az(p.dS), az(p.dE)]))}`
      : dPerimes.join(' · ')),
  gDistBase === null && dPerimes.length === 0,
)

/**
 * ── 8bis. LES DEUX PLANS D'UN MÊME MORCEAU NE TOURNENT PAS DU MÊME ANGLE ──
 *
 * Le cas 8 dit « les plans ont bougé ». Celui-ci dit « ils ont bougé CHACUN
 * SELON SON ANCRE », et c'est la seule assertion qui distingue une jacobienne
 * par ancre d'une jacobienne unique — cf. `dEcarts`.
 *
 * `ECART_MIN = 2` : la moitié de l'écart mesuré sur ce geste-là (5°, de −12° à
 * −7°), et il tombe à 0° EXACTEMENT sous la jacobienne unique. La borne ne
 * sépare donc pas deux régimes voisins, elle sépare « il y a un écart » de « il
 * n'y en a pas ». Elle est basse à dessein : c'est le SIGNE qui compte, pas la
 * valeur, et un tirage plus franc l'augmenterait sans rien prouver de plus.
 *
 * ⚠️ Cette assertion a besoin d'une DÉFORMATION, pas d'une similitude : une
 * rotation ou une échelle uniforme font tourner les deux plans du MÊME angle, et
 * elles auraient raison. C'est `DISTORT_TIRE`, un seul coin tiré en diagonale,
 * qui rend l'écart légitime — et la prémisse du cas 8 (les points ont été
 * réécrits) protège déjà celle-ci.
 */
const ECART_MIN = 2
j.cas(
  '8bis · les deux plans d’un morceau distordu tournent CHACUN selon son ancre',
  `écart entre les deux rotations ≥ ${ECART_MIN}° (0° exactement sous une jacobienne unique)`,
  gDistBase ??
    (dEcarts.length === 0
      ? 'PRÉMISSE FAUSSE — aucun morceau réécrit ne porte SES DEUX plans : rien à comparer'
      : dEcarts.map((e) => `id ${e.id} : début ${e.rS.toFixed(0)}° · fin ${e.rE.toFixed(0)}° · écart ${Math.abs(e.rS - e.rE).toFixed(0)}°`).join(' · ')),
  gDistBase === null && dEcarts.length > 0 && dEcartMax >= ECART_MIN,
)

/**
 * ── 9. ⌘Z ET ⌘⇧Z DU MÊME DISTORT RENDENT LE MÊME DOCUMENT ──
 *
 * ⚠️ CE CAS NE PREND PAS LE DÉFAUT D'ORIGINE, et le dire est plus utile que de
 * le laisser croire. Avant le correctif, le `after` d'un pas de transformation
 * ne portait pas la brosse : le morceau distordu gardait donc les plans du
 * morceau NON distordu — mais il les gardait des DEUX côtés, à l'aller comme au
 * retour. L'état était FAUX et SYMÉTRIQUE, donc un aller-retour ⌘Z / ⌘⇧Z le
 * rendait à l'identique et ce cas passait au VERT. **C'est le cas 8 qui prend le
 * défaut d'origine** (un plan qui survit inchangé à une déformation).
 *
 * CE QUE CELUI-CI GARDE, c'est le correctif : dès que les plans SONT
 * transportés, perdre la brosse sur le seul chemin du rejeu d'historique rend
 * l'aller et le retour différents. Vérifié par sabotage (le rejeu qui ignore
 * `geom.brush`) : il tombe. Sans lui, ce chemin-là n'est surveillé nulle part.
 *
 * Assertion : l'état après ⌘⇧Z est identique à l'état juste après le Distort —
 * plans ET empreinte de POINTS (sans les points, un redo qui perdrait la
 * géométrie passerait pour bon tant que les azimuts concordent).
 */
const gDistUndo =
  gDistBase !== null
    ? gDistBase
    : !dMemeEtat(dx.avant, dx.annule)
      ? '⌘Z ne rend pas le document d’avant le Distort — la prémisse du redo n’est pas tenue'
      : null
j.cas(
  '9 · après un Distort, ⌘Z puis ⌘⇧Z rendent le document du geste',
  'état après ⌘⇧Z identique à l’état juste après le Distort (plans ET points)',
  gDistUndo ??
    (dMemeEtat(dx.apres, dx.refait)
      ? `⌘Z → ${JSON.stringify(dx.annule.map((p) => [az(p.dS), az(p.dE)]))} · ⌘⇧Z → ${JSON.stringify(dx.refait.map((p) => [az(p.dS), az(p.dE)]))} = l’état du geste, points compris`
      : `distort ${JSON.stringify(dx.apres.map((p) => [az(p.dS), az(p.dE)]))} ≠ redo ${JSON.stringify(dx.refait.map((p) => [az(p.dS), az(p.dE)]))}`),
  gDistUndo === null && dMemeEtat(dx.apres, dx.refait),
)

/**
 * ── 10. LE MORCEAU COURT PRIS AU BOUT ROND NE PERD PAS SON ENCRE ──
 *
 * Le geste qui motive la seconde borne de la fenêtre, joué POUR DE VRAI : un
 * lasso oblique posé à un rayon du bout du trait, qui en détache un morceau plus
 * court que la fenêtre elle-même. C'est le seul régime atteignable au lasso où
 * la fenêtre, ouverte depuis la coupure, court jusqu'au bout OPPOSÉ.
 *
 * ⚠️ CE CAS ASSERTE LE MANQUE, PAS LE DÉBORD, et ce n'est pas un choix de
 * confort. Le manque est de l'encre DÉTRUITE — le contrat « un trait posé ne
 * bouge jamais » ; le débord est de l'encre qui suit le morceau sans avoir été
 * entourée, un défaut réel mais d'un autre ordre, et qui a son propre cas (le 1,
 * rouge et suivi ailleurs).
 *
 * CE QUE CE GESTE A SERVI À TRANCHER, et pourquoi son chiffre de DÉBORD est
 * reporté à côté de l'assertion. Trois fenêtres ont été essayées et mesurées ICI
 * MÊME, sur ce geste ; toutes trois rendent le MÊME manque (18 px, 1,05 %) — ce
 * cas ne les discrimine donc pas, et il faut le dire :
 *
 *  · « la laisse seule » — 181 px de débord ;
 *  · « + `min(laisse·r, arcTotal − r)` INCONDITIONNELLE, rayon LOCAL » — 270 px,
 *    soit 5,2 points de plus : sur ce morceau presque droit, `arcTotal − r` vaut
 *    6 px et la fenêtre se referme avant d'avoir tranché le croissant du début ;
 *  · « la même, CONDITIONNÉE au bout d'en face » — retour à 181 px, mais elle a
 *    été REFUSÉE ailleurs (elle rend le plan inerte sur une brosse épaisse,
 *    `banc:plans-coupe` cas 12).
 *
 * LA FENÊTRE EXPÉDIÉE N'EST AUCUNE DES TROIS : `max(r, min(laisse·r, arcTotal −
 * r(bout d'en face)))`, sans condition. ⚠️ ET ELLE PAIE ICI, IL FAUT LE LIRE :
 * sur ce morceau de 26 px d'arc pour un rayon de 20, le bout d'en face est un
 * DISQUE (`arcTotal − r = 6`), la borne mord et le PLANCHER la remonte à `r` —
 * fenêtre 20 au lieu de 28. Le plan tranche donc moins près de la coupure, et le
 * DÉBORD que ce cas reporte monte de plusieurs points par rapport à la laisse
 * seule. C'est l'échange assumé : on paie du débord (encre en trop, qui suit le
 * morceau) pour ne pas amputer l'embout d'en face (encre DÉTRUITE, contrat « un
 * trait posé ne bouge jamais »). L'arbitrage appartient à Reda et se retire en
 * une ligne ; ce que ce cas doit garantir, c'est que le MANQUE ne bouge pas.
 * Les chiffres ci-dessus datent de la mesure des variantes ; la valeur COURANTE
 * est celle que le cas imprime, jamais celle-ci.
 */
const BOUT_MANQUE_MAX = 4
const gBout =
  bout.erreurs > 0
    ? `PRÉMISSE FAUSSE — ${bout.erreurs} erreur(s) JS`
    : bout.transverse !== true
      ? `PRÉMISSE FAUSSE — la coupe du bout n'est pas transverse (${bout.transverse}) : le morceau ne porte aucun plan fourni`
      : bout.apres.prise === 0
        ? 'PRÉMISSE FAUSSE — le lasso du bout n’a rien enfermé'
        : null
j.cas(
  '10 · un morceau COURT pris au BOUT ROND ne perd pas d’encre',
  `encre manquante < ${BOUT_MANQUE_MAX} % de l’encre enfermée, sur un morceau plus court que la fenêtre`,
  gBout ?? `${bout.apres.manque} px manquants sur ${bout.apres.prise} enfermés = ${bout.apres.manquePct} % (débord ${bout.apres.debordPct} %)`,
  gBout === null && bout.apres.manquePct !== null && bout.apres.manquePct < BOUT_MANQUE_MAX,
)

/**
 * ── CP1. LA CONTRE-PREUVE — c'est l'INSTRUMENT qu'on sabote, pas le produit ──
 *
 * Le même geste, mesuré contre un lasso DÉCALÉ de 30 px. Un instrument qui
 * compare vraiment l'encre arrivée AU POLYGONE doit rendre un débord DIFFÉRENT ;
 * un instrument qui se contente de compter de l'encre rendrait exactement le
 * même nombre. L'assertion sabotée est donc « les deux mesures s'accordent » —
 * et elle DOIT tomber. La borne du cas 1 ne conviendrait pas ici : elle est
 * franchie dans les deux cas, donc elle ne discriminerait rien (leçon n°109 —
 * un cas qui ne peut pas échouer pour la raison qu'il annonce).
 */
const decale = await passe(POLY_BIAIS.map(([x, y]) => [x + 30, y]))
const gDecale = garde(decale, true)
const ecartCP =
  decale.apres.debordPct === null || biais.apres.debordPct === null
    ? null
    : Math.abs(decale.apres.debordPct - biais.apres.debordPct)
j.cas(
  'CP1 · un lasso DÉCALÉ de 30 px donnerait la même mesure que le vrai',
  'débord identique à 0,5 point près entre le lasso du geste et un lasso décalé',
  gDecale ?? `vrai ${biais.apres.debordPct} % · décalé ${decale.apres.debordPct} % (écart ${ecartCP})`,
  gDecale === null && ecartCP !== null && ecartCP <= 0.5,
  { contrePreuve: true },
)

const b = j.bilan()
console.log(b.texte)
console.log(
  '\nDONNÉES\n' +
    JSON.stringify(
      {
        pente: PENTE_BIAIS,
        biais: biais.apres,
        droit: droit.apres,
        zoom: [zoom.apres.debordPct, zoom.apres2 && zoom.apres2.debordPct],
        disque: [disque.apres.debordPct, disque.apres2 && disque.apres2.debordPct, disque.extra],
        rotation: rot.extra,
        plansBiais: biais.plans.filter((p) => p.dS !== null || p.dE !== null),
        recoupe: recoupee.extra,
      },
      null,
      1,
    ),
)
process.exitCode = b.vert ? 0 : 1
