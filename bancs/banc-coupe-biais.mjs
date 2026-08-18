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
 * Le correctif « le plan de coupe voyage avec le morceau » fait tomber le débord
 * de 22,7 % à 15,0 % sur le lasso le plus raide et ne change RIEN à 45° ; le
 * reste n'est pas un plan mal orienté, c'est l'approximation du RUBAN lui-même
 * (des disques offsettés n'épousent pas un bord oblique) et les QUADS, que le
 * tessellateur ne rabat jamais (« LES QUADS NE SONT JAMAIS RABATTUS »,
 * `tessellate.ts`, leçon n°69). Mesure décisive, faite en posant à la main le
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
import { choisirModeSelection, choisirOutil, etat, obstacle, reglerOpacite, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

const W = 1280
const H = 800
/** `?seed=1` : UN trait synthétique hors vue, et surtout `persist.enabled =
 * false` — sans lui le banc écrirait dans le document de Reda. Ne jamais
 * « simplifier » cette query. */
const SEMIS = '?seed=1'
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
async function releverAvant(page, poly, couleur) {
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
    [FEN_DEPART, poly, couleur, TOL_ENCRE],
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
async function glisser(page, cdp, decalage) {
  const chemin = segment(SAISIE[0], SAISIE[1], SAISIE[0] + decalage[0], SAISIE[1] + decalage[1], 24, 0.5)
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
  await page.click('#sel-angle')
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
async function passe(poly, { suite = null, avantEchap = false, decalage = DECALAGE } = {}) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  const navs = []
  page.on('framenavigated', (f) => navs.push(f.url()))
  try {
    const { taille, opacite, cible } = await poserLeTrait(page, cdp)
    const avantEtat = await etat(page)
    const avant = await releverAvant(page, poly, cible.color)
    await choisirOutil(page, 'selection')
    const mode = await choisirModeSelection(page, 'lasso')
    const gene = await obstacle(page, poly)
    if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
    await lasso(cdp, poly)
    await frame(page, 3)
    const attente = await page.evaluate(() => window.__encre.decoupeEnAttente())
    await glisser(page, cdp, decalage)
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
  const avantIds = await page.evaluate(() =>
    Math.max(...window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.id)),
  )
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
  return { transverse: att.length === 1 ? att[0].transverse : null, avantIds, nes }
}
const recoupee = await passe(POLY_BIAIS, { decalage: [0, -220], suite: recoupe })
j.note(
  `RECOUPE   · second lasso transverse=${recoupee.extra.transverse}` +
    ` · ${recoupee.extra.nes.length} morceau(x) neuf(s) · plans : ` +
    JSON.stringify(recoupee.extra.nes.map((p) => [p.id, p.dS, p.dE])),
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
j.note(
  `ROTATION  · aire du morceau ${rot.extra.aireAvant} px → ${rot.extra.aireApres} px après un quart de tour` +
    ` (${rotPct === null ? 'n/a' : rotPct.toFixed(2) + ' %'})`,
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
j.cas(
  '6 · un quart de tour ne change pas l’encre que la coupe a laissée au morceau',
  `aire d’encre stable à ${ROT_MAX} % près (en valeur absolue) après rotation de 90°`,
  rotPct === null
    ? 'PRÉMISSE FAUSSE — aire nulle avant rotation'
    : `${rot.extra.aireAvant} → ${rot.extra.aireApres} px (${rotPct.toFixed(2)} %)`,
  rotPct !== null && Math.abs(rotPct) <= ROT_MAX,
)

/**
 * ── 7. UN MORCEAU REDÉCOUPÉ N'HÉRITE PAS DU PLAN DE SON PARENT ──
 * Assertion : après avoir redécoupé LONGITUDINALEMENT un morceau qui portait
 * déjà des plans transverses, AUCUN des morceaux neufs ne porte de plan — parce
 * que leur découpeur (`clipBakedByPoly`) n'en fournit aucun, et que les bouts
 * qu'ils ont hérités du parent ne sont plus aux mêmes endroits.
 *
 * Le bug qui fait tomber ce cas, et il n'est pas hypothétique : le `...` de la
 * brosse du parent recopie ses deux plans dans chaque morceau. Ils trancheraient
 * alors de travers, en silence, et le document le garderait — la brosse est
 * PERSISTÉE, donc le mensonge s'écrit sur le disque sans retour hors ⌘Z. C'est
 * la mécanique exacte de la leçon n°94, à la ligne près.
 */
const heritages = recoupee.extra.nes.filter((p) => p.dS !== null || p.dE !== null)
const gRecoupe =
  recoupee.erreurs > 0
    ? `PRÉMISSE FAUSSE — ${recoupee.erreurs} erreur(s) JS`
    : recoupee.extra.transverse !== false
      ? `PRÉMISSE FAUSSE — le second lasso est passé par transverse: ${recoupee.extra.transverse}, pas par le clip longitudinal`
      : recoupee.extra.nes.length < 2
        ? `PRÉMISSE FAUSSE — ${recoupee.extra.nes.length} morceau(x) neuf(s) : la recoupe n'a pas eu lieu`
        : null
j.cas(
  '7 · un morceau redécoupé n’hérite pas des plans de coupe de son parent',
  'aucun des morceaux neufs ne porte cutStartDir/cutEndDir',
  gRecoupe ?? (heritages.length === 0 ? `0 sur ${recoupee.extra.nes.length} morceaux neufs` : JSON.stringify(heritages)),
  gRecoupe === null && heritages.length === 0,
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
