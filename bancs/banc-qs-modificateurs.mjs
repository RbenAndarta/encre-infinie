/**
 * BANC — LES MODIFICATEURS DE QUICKSHAPE (tas 2).
 *
 * Il GRANDIT tranche après tranche : Task 1 (crans 15° et hystérésis de la
 * rotation), Task 2 (isotropie de l'ellipse sous ⌥), Task 4 (l'indicateur et le
 * refus), Task 5 (les seuils réglés en préférences).
 *
 * ─────────────────────────────── L'ORACLE ───────────────────────────────
 *
 * `__encre.strokes[dernier].points` — la donnée RANGÉE, jamais l'écran
 * (leçon n°48). Le document garde la géométrie que la main a obtenue ; un pixel
 * ne dirait pas la différence entre « le moteur affiche mal » et « la forme est
 * fausse ». Caméra au repos (zoom 1, angle 0) : px de dessin = px écran, donc
 * les angles mesurés se comparent aux angles demandés.
 *
 * ⚠️ CE QUE CE BANC NE VOIT PAS, dit plutôt que tu (leçon n°122) : il mesure la
 * géométrie POSÉE, pas ce que la main SENT pendant qu'elle tient la pointe.
 * « L'aimant claque » ou « le cran est trop dur » sont des jugements de ressenti
 * et appartiennent au gate de Reda.
 */
import { frame, geste, jouer, ouvrir, relacher } from './harnais.mjs'
import { bougerPointe, choisirOutil, maintenirPointe, recharger } from './pilote.mjs'

/** Le déclencheur, GRAVÉ ici pour que ce banc échoue si quelqu'un le change
 * sans le dire (leçon n°116). 1 000 ms, décision de Reda du 2026-08-19. */
const QS_MAINTIEN_MS = 1000
/** Même marge que `banc-quickshape` : 1,36 × le déclencheur. */
const MAINTIEN_MS = Math.round(QS_MAINTIEN_MS * 1.36)
/** Le cran, en degrés — la valeur de `CRAN_15` (π/12) lue en degrés. */
const CRAN_DEG = 15
/** Tolérance de mesure d'un angle rendu, en degrés. Chrome quantifie les
 * coordonnées synthétiques en float32 (leçon n°22, Δ ≈ 5e-6 px) : sur une ligne
 * de 300 px, ça vaut 1e-6 ° — 0,05° laisse trois ordres de grandeur de marge et
 * reste 300 fois plus fin que le cran mesuré. */
const TOL_DEG = 0.05

/** Une ligne franche, tracée de biais pour qu'AUCUN cran ne soit atteint par
 * hasard : 300 px à 21,8°, soit 6,8° du cran de 15° et 8,2° de celui de 30°. */
const LIGNE = { x0: 400, y0: 500, x1: 700, y1: 380 }

/** Le geste : une ligne franche, puis la pointe TENUE à son extrémité. */
function traceDeLigne(n = 24) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    out.push([
      LIGNE.x0 + (LIGNE.x1 - LIGNE.x0) * u,
      LIGNE.y0 + (LIGNE.y1 - LIGNE.y0) * u,
      0.5,
    ])
  }
  return out
}

/** L'angle du DERNIER trait rangé, en degrés, mesuré premier point → dernier
 * point. Unité annoncée parce qu'elle se compare à un cran en degrés
 * (leçons n°50 et n°140). */
async function angleDuDernierTrait(page) {
  return page.evaluate(() => {
    const vivants = window.__encre.strokes.filter((s) => s && !s.deleted)
    const s = vivants[vivants.length - 1]
    if (!s) return null
    const p = s.points
    const n = p.length / 3
    const dx = p[(n - 1) * 3] - p[0]
    const dy = p[(n - 1) * 3 + 1] - p[1]
    return (Math.atan2(dy, dx) * 180) / Math.PI
  })
}

/** Longueur du dernier trait rangé, en px de dessin. */
async function longueurDuDernierTrait(page) {
  return page.evaluate(() => {
    const vivants = window.__encre.strokes.filter((s) => s && !s.deleted)
    const s = vivants[vivants.length - 1]
    if (!s) return null
    const p = s.points
    const n = p.length / 3
    return Math.hypot(p[(n - 1) * 3] - p[0], p[(n - 1) * 3 + 1] - p[1])
  })
}

/**
 * UN CAS COMPLET : tracer, laisser cristalliser, éditer sous modificateur,
 * relâcher — puis RANGER (leçon n°102 : un cas range ce qu'il a sorti, sinon il
 * fixe silencieusement la prémisse du suivant).
 *
 * `type: 'pen'` par défaut, comme le neutre de `banc-quickshape` : le stylet est
 * le chemin que Reda tient à la main, et le tremblement de `maintenirPointe`
 * (15 ms, très sous les 100 ms de `QS_PRESENCE_MS`) suffit à tenir la condition
 * de PRÉSENCE. La souris s'en dispense (`quickShapeArme()` l'en exempte), donc
 * la tester ici ne prouverait rien de plus que ce que le banc voisin prouve déjà.
 */
async function cristalliserPuisEditer(page, cdp, { vers, modif = {}, type = 'pen' }) {
  await geste(cdp, traceDeLigne(), { type, sansRelache: true })
  await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS, { type })
  await frame(page, 2)
  const forme = await page.evaluate(() => window.__encre.quickShapeVu())
  if (vers !== null) {
    await bougerPointe(cdp, vers[0], vers[1], { type, modif })
    await frame(page, 2)
  }
  await relacher(cdp, vers === null ? LIGNE.x1 : vers[0], vers === null ? LIGNE.y1 : vers[1], type)
  await frame(page, 3)
  return forme
}

await jouer('BANC — les modificateurs de QuickShape (tas 2)', async (j) => {
  const { page, cdp, fermer } = await ouvrir({ query: '?seed=1' })
  try {
    await choisirOutil(page, 'stylo')

    /* ───────────── prémisse : la forme mord, sinon rien n'est testé ───────── */
    const forme = await cristalliserPuisEditer(page, cdp, { vers: null })
    j.cas('prémisse · le maintien cristallise bien une LIGNE',
      'line', String(forme), forme === 'line')

    /* ───────────── T1 · ⇧ CRANTE l'angle de la ligne ───────────── */
    // Cible à 40° de l'ancre : entre les crans de 30° et 45°, plus près de 45°.
    const cible = [
      LIGNE.x0 + Math.cos((-40 * Math.PI) / 180) * 300,
      LIGNE.y0 + Math.sin((-40 * Math.PI) / 180) * 300,
    ]
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await cristalliserPuisEditer(page, cdp, { vers: cible, modif: { shift: true } })
    const angCrante = await angleDuDernierTrait(page)
    const ecartAuCran = Math.abs(angCrante - Math.round(angCrante / CRAN_DEG) * CRAN_DEG)
    j.cas('⇧ · l’angle de la ligne tombe EXACTEMENT sur un multiple de 15°',
      `écart au cran ≤ ${TOL_DEG}°`, `${angCrante.toFixed(4)}° · écart ${ecartAuCran.toFixed(4)}°`,
      ecartAuCran <= TOL_DEG)
    j.cas('⇧ · et c’est le cran le PLUS PROCHE (−45°, pas −30°)',
      '−45°', `${angCrante.toFixed(2)}°`, Math.abs(angCrante + 45) <= TOL_DEG)

    /* ───────────── T1 · ⇧ garde la LONGUEUR, il ne tourne que l'angle ───── */
    const lg = await longueurDuDernierTrait(page)
    j.cas('⇧ · la longueur de la ligne est celle du geste (300 px de dessin), pas une projection',
      '300 px de dessin ± 1', `${lg.toFixed(2)} px de dessin`, Math.abs(lg - 300) <= 1)

    /* ───────────── T1 · SANS ⇧, rien ne change ───────────── */
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await cristalliserPuisEditer(page, cdp, { vers: cible, modif: {} })
    const angLibre = await angleDuDernierTrait(page)
    j.cas('sans modificateur · l’angle reste LIBRE, à ce que la main a montré',
      '−40° ± 0,5', `${angLibre.toFixed(3)}°`, Math.abs(angLibre + 40) <= 0.5)

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT, pas le défaut (leçon n°104),
     * et elle passe PAR LA FONCTION D'ORACLE (ruling 12). Refaire l'écart au
     * cran à la main ne prouverait que `Math.abs` ; ici on pose un trait
     * FABRIQUÉ dont l'angle est délibérément hors cran, on le fait lire par
     * `angleDuDernierTrait` — la fonction même dont dépendent les cas
     * ci-dessus — et on exige qu'elle le voie. Si elle ne le voit pas, aucun
     * des cas de cran ne prouve quoi que ce soit.
     */
    // L'ENTRÉE FABRIQUÉE est le trait RÉEL que le cas précédent vient de poser
    // à −40°, relu par `angleDuDernierTrait` — la fonction d'oracle elle-même,
    // sur un document réel. Aucune sonde neuve, aucun nombre inventé : si le
    // test de cran acceptait CET angle-là, il accepterait n'importe lequel.
    const angHorsCran = await angleDuDernierTrait(page)
    const ecartFaux = Math.abs(angHorsCran - Math.round(angHorsCran / CRAN_DEG) * CRAN_DEG)
    j.cas('contre-preuve · l’angle LIBRE de −40°, relu par l’oracle, DOIT échouer au test de cran',
      'l’oracle voit un cran là où il n’y en a pas',
      `${angHorsCran.toFixed(3)}° · écart au cran ${ecartFaux.toFixed(3)}°`,
      ecartFaux <= TOL_DEG, { contrePreuve: true })

    /**
     * NON JOUÉ, déclaré plutôt que tu (leçon n°122) : l'HYSTÉRÉSIS de l'aimant
     * doux sur `st.rot` (entrée à 1,5°, sortie à 3°) demande de balayer un angle
     * par pas de 0,1° pendant que la forme est tenue, et de lire le cran retenu
     * à chaque pas. `__encre.transform().cranRotationDeg` expose celui de la
     * TRANSFORMATION, pas celui de QuickShape.
     */
    j.nonJoue('l’aimant DOUX sur la rotation d’une forme colle à 1,5° et lâche à 3°',
      '`__encre` n’expose pas `qsRotCran` — pour monter ce cas, publier une lecture seule à côté de `quickShapeVu()`, puis balayer l’angle par pas de 0,1° sous `magnetisme` allumé')
  } finally {
    await fermer()
  }
})
