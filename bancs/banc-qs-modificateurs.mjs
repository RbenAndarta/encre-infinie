/**
 * BANC — LES MODIFICATEURS DE QUICKSHAPE (tas 2).
 *
 * Il GRANDIT tranche après tranche : Task 1 (crans 15° et hystérésis de la
 * rotation), Task 2 (⌥ contraint l'ellipse en cercle et le rectangle en carré),
 * Task 4 (l'indicateur et le refus), Task 5 (les seuils réglés en préférences).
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
import {
  bougerPointe, choisirOutil, contour, maintenirPointe, obstacle, recharger, reglerMagnetisme,
} from './pilote.mjs'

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

/* ─────────── les seuils du FIX ROUND 1 (échelle et relâché de ⌥) ─────────── */

/** La montée, et la dérive latérale, jouées sous ⌥ — en px écran.
 * 100 px : assez pour que `u` s'écarte franchement de 1 (×1,49) sans sortir la
 * pointe du canvas depuis l'ovale, qui est à 420 px du haut. */
const DERIVE_PX = 100
/** Le facteur d'échelle attendu pour une montée de `DERIVE_PX`, DÉRIVÉ de la
 * formule du code (`Math.exp(-dyv / 250)`, `main.ts`, branches ellipse et poly)
 * et non recopié : si la course de 250 px change, ce banc suit. Sans unité. */
const U_ATTENDU = Math.exp(DERIVE_PX / 250)
/** Tolérance RELATIVE sur ce facteur. 1,5 % = presque quatre fois l'effet d'un
 * px d'imprécision sur `dyv` (`exp(1/250) − 1` = 0,40 %), et vingt-deux fois
 * moins que ce que coûterait le défaut visé : une implémentation sans `* u`
 * rendrait un rapport de 1,000 au lieu de 1,492, soit −33 %. */
const TOL_ECHELLE = 0.015
/** Tolérance ABSOLUE sur un rapport d'axes (sans unité). 0,05 sur un rapport
 * de 1,82, quand le défaut visé — le canal horizontal qui accumule sous ⌥ et
 * se vide au relâché — le multiplie par `exp(100/350)²` = 1,77, soit un écart
 * de 1,41 : vingt-huit fois la tolérance. */
const TOL_RAPPORT = 0.05

/** Une ligne franche, tracée de biais pour qu'AUCUN cran ne soit atteint par
 * hasard : 300 px à 21,8°, soit 6,8° du cran de 15° et 8,2° de celui de 30°. */
const LIGNE = { x0: 400, y0: 500, x1: 700, y1: 380 }

/* ───────────── le décor du BALAYAGE DE L'AIMANT (constat 1 de la revue) ───── */

/** Le triangle témoin, centré et de rayon circonscrit connu : une forme que le
 * classifieur rend en `poly` (3 sommets, dans la plage 3-8 de `quickshape.ts`)
 * et dont la rotation est une SIMILITUDE — donc l'angle d'un point autour du
 * centroïde vaut `angle de base + rot` EXACTEMENT, à toute échelle. */
const TRI_CX = 640
const TRI_CY = 400
const TRI_R = 150

/** Le rayon auquel la pointe fait tourner la forme. Grand devant l'écart entre
 * le centroïde VRAI (celui de la forme simplifiée, que le banc ne connaît pas)
 * et le centre supposé : à 380 px, 30 px d'écart déforment les pas de moins de
 * 8 %, ce qui ne peut ni sauter une fenêtre d'entrée ni en inventer une —
 * le banc n'utilise de toute façon que les rotations MESURÉES, jamais les
 * demandées. */
const ROT_R = 380
/** Où la pointe SAISIT la forme (degrés autour du centre supposé). Le premier
 * mouvement sous ⇧ fixe `rotStart` : c'est l'origine des rotations. */
const ROT_A_DEG = 180
/** Le balayage : 9 pas de 2°, de −45° à −61° de rotation.
 *
 * ⚠️ TROIS CHIFFRES, TROIS RAISONS. (a) Le pas de 2° est SOUS la largeur d'une
 * fenêtre d'entrée (2 × 1,5° = 3°) : tout intervalle de 3° contient donc au
 * moins un pas. (b) La plage de 16° DÉPASSE la période des crans (15°) : elle
 * traverse forcément une fenêtre, quelle que soit l'orientation de base — c'est
 * ce qui permet de ne rien viser et de ne rien asservir. (c) Le départ à −45°,
 * et pas à 0° : le premier mouvement sous ⇧ demande `rot = 0`, qui EST un
 * multiple de 15° et arme donc le cran 0 ; il faut s'en éloigner de plus de 3°
 * (le seuil de SORTIE) pour que l'hystérésis le relâche et que l'ENTRÉE joue
 * seule. −45° en est à quinze fois la distance. */
const ROT_DEP_DEG = -45
const ROT_PAS_DEG = -2
const ROT_N = 9

/** Le seuil d'ENTRÉE de l'aimant, en degrés — `ROT_AIMANT_ENTREE` de
 * `main.ts` lu en degrés. GRAVÉ ici pour que ce banc échoue si quelqu'un le
 * change sans le dire (leçon n°116). */
const AIMANT_ENTREE_DEG = 1.5
/** Le seuil de SORTIE, en degrés — `ROT_AIMANT_SORTIE`. Au-delà, un angle qui
 * n'est pas dans une fenêtre d'entrée doit rester LIBRE. */
const AIMANT_SORTIE_DEG = 3

/** Le tracé du triangle, arête par arête — un vrai geste, pas trois sommets
 * téléportés (`contour` de `pilote.mjs`). */
function traceDeTriangle() {
  const s = []
  for (let i = 0; i <= 3; i++) {
    const a = ((90 + i * 120) * Math.PI) / 180
    s.push([TRI_CX + Math.cos(a) * TRI_R, TRI_CY + Math.sin(a) * TRI_R])
  }
  return contour(s, 14)
}

/** Un point du cercle de rotation, en px de viewport. */
function pointDeRotation(deg) {
  const a = (deg * Math.PI) / 180
  return [TRI_CX + Math.cos(a) * ROT_R, TRI_CY + Math.sin(a) * ROT_R]
}

/** Ramène un écart d'angle dans ]−180, 180] degrés — deux mesures d'angle
 * absolu ne se soustraient pas sans ça. */
function normaliserDeg(d) {
  let x = ((d + 180) % 360 + 360) % 360 - 180
  if (x <= -180) x += 360
  return x
}

/** L'écart SIGNÉ au multiple de 15° le plus proche, en degrés.
 *
 * Nommée avec son unité, et PAS `ecartAuCran` : le cas de ⇧ plus bas déclare une
 * variable locale de ce nom, qui masquerait la fonction dans tout le bloc. */
function ecartAuCranDeg(deg) {
  return normaliserDeg(deg - Math.round(deg / CRAN_DEG) * CRAN_DEG)
}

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
 * L'ANGLE DU PREMIER POINT RANGÉ AUTOUR DU CENTROÏDE DU TRAIT, en degrés.
 *
 * C'est l'oracle de la ROTATION, et il est exact pour les formes que l'édition
 * transforme par SIMILITUDE (`poly`, `arc`) : `out = c + R(rot)·k·(p − c)`, donc
 * la moyenne des points rangés vaut `c` quelle que soit l'échelle `k`, et
 * l'angle de n'importe quel point autour d'elle vaut `angle de base + rot`
 * EXACTEMENT. Mesurer premier point → dernier point ne marcherait pas ici : un
 * polygone FERMÉ ramène son dernier point sur le premier, et `atan2(0, 0)`
 * rendrait 0 sans le dire.
 *
 * Unité annoncée (leçons n°50 et n°140) : degrés, sur un document au repos
 * (`?seed=`, zoom 1) où px de dessin = px écran. L'angle et le centroïde sont
 * tous deux relatifs, donc l'origine du trait ne les touche pas.
 */
async function angleAuCentroide(page) {
  return page.evaluate(() => {
    const vivants = window.__encre.strokes.filter((s) => s && !s.deleted)
    const s = vivants[vivants.length - 1]
    if (!s) return null
    const p = s.points
    const n = p.length / 3
    let cx = 0
    let cy = 0
    for (let i = 0; i < n; i++) {
      cx += p[i * 3]
      cy += p[i * 3 + 1]
    }
    cx /= n
    cy /= n
    return (Math.atan2(p[1] - cy, p[0] - cx) * 180) / Math.PI
  })
}

/**
 * UN GESTE DE ROTATION COMPLET sur un triangle cristallisé, et RANGÉ.
 *
 * `visee` en degrés = de combien on demande à la forme de tourner ; `null` =
 * on ne tourne pas du tout (c'est la pose de RÉFÉRENCE, celle qui donne
 * l'orientation de base). Rend l'angle mesuré au centroïde, en degrés.
 *
 * ⚠️ DEUX mouvements sous ⇧, et c'est le mécanisme, pas une précaution : le
 * PREMIER fixe `rotStart` (la forme ne tourne pas encore), le SECOND produit la
 * rotation. Un seul mouvement rendrait toujours `rot = 0`.
 */
async function tournerTriangle(page, cdp, visee) {
  const pts = traceDeTriangle()
  await geste(cdp, pts, { sansRelache: true })
  const d = pts[pts.length - 1]
  await maintenirPointe(cdp, Math.round(d[0]), Math.round(d[1]), MAINTIEN_MS)
  await frame(page, 2)
  const forme = await page.evaluate(() => window.__encre.quickShapeVu())
  let fin = [Math.round(d[0]), Math.round(d[1])]
  if (visee !== null) {
    const a = pointDeRotation(ROT_A_DEG)
    await bougerPointe(cdp, a[0], a[1], { modif: { shift: true } })
    const b = pointDeRotation(ROT_A_DEG + visee)
    await bougerPointe(cdp, b[0], b[1], { modif: { shift: true } })
    await frame(page, 2)
    fin = b
  }
  await relacher(cdp, fin[0], fin[1])
  await frame(page, 3)
  return { forme, angle: await angleAuCentroide(page) }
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

    /* ═══════════ T1 · L'AIMANT DE ROTATION, mesuré par DIFFÉRENTIEL ═══════════
     *
     * Il n'est pas visé, il est BALAYÉ. Le banc ne connaît pas le centroïde de
     * la forme simplifiée, donc il ne sait pas convertir un déplacement de la
     * pointe en degrés de rotation à mieux que quelques pour cent — mais il n'en
     * a pas besoin : il joue la MÊME série de gestes deux fois, magnétisme
     * éteint puis allumé, et compare les rotations MESURÉES. La série couvre
     * 16°, soit plus que la période des crans (15°), donc elle traverse une
     * fenêtre d'entrée quelle que soit l'orientation de base — et le banc
     * l'assert avant de conclure quoi que ce soit (leçon n°102).
     */
    await recharger(page)
    await choisirOutil(page, 'stylo')

    /* ── prémisse a : le geste atteint le canvas, du tracé au point le plus haut ── */
    const viseesRot = []
    for (let k = 0; k < ROT_N; k++) viseesRot.push(ROT_DEP_DEG + k * ROT_PAS_DEG)
    const geneRot = await obstacle(page, [
      ...traceDeTriangle(),
      pointDeRotation(ROT_A_DEG),
      ...viseesRot.map((v) => pointDeRotation(ROT_A_DEG + v)),
    ])
    j.cas('prémisse · le triangle et tout le cercle de rotation sont sur le CANVAS',
      'aucun élément ne couvre le canvas', String(geneRot), geneRot === null)

    /* ── prémisse b : la forme mord, et en POLY ── */
    const ref0 = await tournerTriangle(page, cdp, null)
    j.cas('prémisse · le triangle cristallise bien en POLY',
      'poly:…', String(ref0.forme), String(ref0.forme).startsWith('poly'))

    /**
     * ── prémisse c : LA POSE DE RÉFÉRENCE EST RÉPÉTABLE ──
     *
     * Tout le différentiel repose sur `rot = angle mesuré − angle de base`, donc
     * sur l'idée que le MÊME tracé rend la MÊME orientation de base. Ce n'est
     * pas gratuit : l'ingestion lisse selon la vitesse, et les horodatages de
     * CDP varient d'un run à l'autre. Si la base bouge de plus que la tolérance,
     * aucun cas d'aimant ci-dessous ne prouve quoi que ce soit — et c'est ce cas
     * qui doit le dire, pas un seuil élargi après coup (leçon n°104).
     */
    const ref1 = await tournerTriangle(page, cdp, null)
    const ref2 = await tournerTriangle(page, cdp, null)
    const bases = [ref0.angle, ref1.angle, ref2.angle]
    const etendueBase = Math.max(...bases.map((a) => Math.abs(normaliserDeg(a - bases[0]))))
    j.cas('prémisse · la pose de référence est RÉPÉTABLE (le différentiel a un sens)',
      `étendue ≤ ${TOL_DEG}° sur 3 poses`, `${etendueBase.toFixed(4)}°`,
      etendueBase <= TOL_DEG)
    const angleBase = bases[0]

    /* ── le balayage, ÉTEINT puis ALLUMÉ ── */
    const balayer = async () => {
      const out = []
      for (const v of viseesRot) {
        const r = await tournerTriangle(page, cdp, v)
        out.push(normaliserDeg(r.angle - angleBase))
      }
      return out
    }

    const eteint = await reglerMagnetisme(page, false)
    j.cas('prémisse · le magnétisme est bien ÉTEINT pour la série de référence',
      'magnetisme = false', JSON.stringify(eteint), eteint.ok === true)
    const rotLibre = await balayer()

    const allume = await reglerMagnetisme(page, true)
    j.cas('prémisse · le magnétisme est bien ALLUMÉ pour la série mesurée',
      'magnetisme = true', JSON.stringify(allume), allume.ok === true)
    const rotAimant = await balayer()

    /* ── prémisse d : la série a TRAVERSÉ une fenêtre d'entrée ── */
    const dedans = []
    const dehors = []
    for (let k = 0; k < ROT_N; k++) {
      const e = Math.abs(ecartAuCranDeg(rotLibre[k]))
      if (e <= AIMANT_ENTREE_DEG) dedans.push(k)
      else if (e > AIMANT_SORTIE_DEG) dehors.push(k)
    }
    j.cas('prémisse · le balayage libre TRAVERSE bien une fenêtre d’entrée (sinon rien n’est exercé)',
      `≥ 1 pas à ≤ ${AIMANT_ENTREE_DEG}° d’un cran, sur ${ROT_N}`,
      `${dedans.length} dedans · ${dehors.length} au-delà de la sortie · libres = [${rotLibre.map((r) => r.toFixed(2)).join(', ')}]`,
      dedans.length >= 1 && dehors.length >= 1)

    /* ── LE CAS : l'ENTRÉE de l'aimant mord ── */
    const rates = dedans.filter((k) => Math.abs(ecartAuCranDeg(rotAimant[k])) > TOL_DEG)
    j.cas('AIMANT · sous magnétisme, tout pas à ≤ 1,5° d’un cran y tombe EXACTEMENT',
      `${dedans.length}/${dedans.length} collés`,
      `${dedans.length - rates.length}/${dedans.length} collés · aimantés = [${dedans.map((k) => rotAimant[k].toFixed(3)).join(', ')}]`,
      dedans.length >= 1 && rates.length === 0)

    /* ── LE CONTRE-CAS : hors de portée, l'angle reste libre ── */
    const collesAtort = dehors.filter((k) => Math.abs(normaliserDeg(rotAimant[k] - rotLibre[k])) > TOL_DEG)
    j.cas('AIMANT · au-delà de 3° d’un cran, l’angle reste celui de la main',
      `${dehors.length}/${dehors.length} libres`,
      `${dehors.length - collesAtort.length}/${dehors.length} libres · écarts = [${dehors.map((k) => normaliserDeg(rotAimant[k] - rotLibre[k]).toFixed(3)).join(', ')}]`,
      dehors.length >= 1 && collesAtort.length === 0)

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104). Le différentiel
     * ne prouve l'aimant que s'il est capable de dire « pas de cran ici » : si
     * la série ÉTEINTE tombait elle aussi sur des crans, la série allumée n'y
     * tomberait pas grâce à l'aimant mais grâce à la géométrie du balayage, et
     * les deux cas ci-dessus ne mesureraient rien. Elle passe par les MÊMES
     * fonctions (`ecartAuCranDeg`, la même série `rotLibre`) que le cas qu'elle
     * garde.
     */
    const libresSurCran = rotLibre.filter((r) => Math.abs(ecartAuCranDeg(r)) <= TOL_DEG).length
    j.cas('contre-preuve · magnétisme ÉTEINT, la même série tombe elle aussi sur des crans',
      'l’instrument voit des crans là où aucun aimant n’agit',
      `${libresSurCran}/${ROT_N} pas libres à ≤ ${TOL_DEG}° d’un cran`,
      libresSurCran > 0, { contrePreuve: true })

    /**
     * NON JOUÉ, déclaré plutôt que tu (leçon n°122), et réduit à ce qui reste
     * hors de portée : l'ENTRÉE de l'aimant est mesurée ci-dessus, mais son
     * HYSTÉRÉSIS ne l'est pas. Prouver « on colle à 1,5° et on ne lâche qu'à
     * 3° » demande de lire le cran TENU pendant que la forme est tenue, pas
     * après le relâché — la géométrie rangée d'un geste ne dit pas si l'angle
     * était collé ou libre au milieu du parcours. `__encre.accrochage()` publie
     * `cranRotationDeg` pour `xRotCran`, pas pour `qsRotCran`.
     */
    j.nonJoue('l’HYSTÉRÉSIS de l’aimant sur une forme : on ne lâche le cran qu’à 3°, pas à 1,5°',
      'la géométrie RANGÉE ne dit pas quel cran était tenu en cours de geste — pour monter ce cas, publier `qsRotCran` en lecture seule à côté de `cranRotationDeg`, puis balayer l’angle par pas de 0,1° sans relâcher la pointe')

    /* ═══════════════ T2 · ⌥ CONTRAINT le cercle et le carré ═══════════════ */

    /** Une ELLIPSE franchement allongée : 200 × 110, donc rx/ry = 1,82 — bien
     * au-delà de tout ce qu'une contrainte pourrait produire par hasard. */
    function ellipseGeste(cx, cy, rx, ry, n = 56) {
      const out = []
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2
        out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 0.5])
      }
      return out
    }

    /** Les DEUX rayons du dernier trait rangé, en px de dessin : demi-étendues
     * de sa boîte. Pour un cercle, les deux sont égaux ; pour l'ellipse
     * d'origine, ils sont dans un rapport de 1,82. */
    async function rayonsDuDernierTrait(page) {
      return page.evaluate(() => {
        const vivants = window.__encre.strokes.filter((s) => s && !s.deleted)
        const s = vivants[vivants.length - 1]
        if (!s) return null
        const p = s.points
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
        for (let i = 0; i < p.length; i += 3) {
          if (p[i] < x0) x0 = p[i]
          if (p[i] > x1) x1 = p[i]
          if (p[i + 1] < y0) y0 = p[i + 1]
          if (p[i + 1] > y1) y1 = p[i + 1]
        }
        return { rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 }
      })
    }

    const ELL = { cx: 640, cy: 420, rx: 200, ry: 110 }

    // — l'ellipse mord, puis on tient ⌥ SANS bouger la pointe : elle devient
    //   un cercle. Le geste ne doit rien déplacer d'autre.
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await geste(cdp, ellipseGeste(ELL.cx, ELL.cy, ELL.rx, ELL.ry), { sansRelache: true })
    await maintenirPointe(cdp, ELL.cx + ELL.rx, ELL.cy, MAINTIEN_MS)
    await frame(page, 2)
    const formeE = await page.evaluate(() => window.__encre.quickShapeVu())
    j.cas('prémisse · le maintien cristallise bien une ELLIPSE',
      'ellipse', String(formeE), formeE === 'ellipse')
    await bougerPointe(cdp, ELL.cx + ELL.rx, ELL.cy, { modif: { alt: true } })
    await frame(page, 2)
    await relacher(cdp, ELL.cx + ELL.rx, ELL.cy)
    await frame(page, 3)
    const rC = await rayonsDuDernierTrait(page)
    j.cas('⌥ · l’ellipse devient un CERCLE — les deux rayons sont égaux',
      'rx = ry à 0,5 px de dessin près',
      `rx ${rC.rx.toFixed(2)} · ry ${rC.ry.toFixed(2)} px de dessin`,
      Math.abs(rC.rx - rC.ry) <= 0.5)
    j.cas('⌥ · et le rayon est la MOYENNE des deux, pas le plus grand ni le plus petit',
      `${((ELL.rx + ELL.ry) / 2).toFixed(0)} px de dessin ± 3`,
      `${rC.rx.toFixed(2)} px de dessin`,
      Math.abs(rC.rx - (ELL.rx + ELL.ry) / 2) <= 3)

    // — SANS ⌥, l'ellipse reste allongée : la non-régression, mesurée.
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await geste(cdp, ellipseGeste(ELL.cx, ELL.cy, ELL.rx, ELL.ry), { sansRelache: true })
    await maintenirPointe(cdp, ELL.cx + ELL.rx, ELL.cy, MAINTIEN_MS)
    await frame(page, 2)
    await relacher(cdp, ELL.cx + ELL.rx, ELL.cy)
    await frame(page, 3)
    const rL = await rayonsDuDernierTrait(page)
    j.cas('sans ⌥ · l’ellipse garde son allongement (rapport 1,82)',
      'rx / ry ≥ 1,6', `${(rL.rx / rL.ry).toFixed(3)}`, rL.rx / rL.ry >= 1.6)

    // — le RECTANGLE : 300 × 160, régularisé, puis contraint carré sous ⌥.
    function rectGeste(x0, y0, x1, y1, parCote = 14) {
      const coins = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
      const out = []
      for (let s = 0; s < 4; s++) {
        for (let i = 0; i < parCote; i++) {
          const u = i / parCote
          out.push([
            coins[s][0] + (coins[s + 1][0] - coins[s][0]) * u,
            coins[s][1] + (coins[s + 1][1] - coins[s][1]) * u,
            0.5,
          ])
        }
      }
      out.push([x0, y0, 0.5])
      return out
    }
    const RECT = { x0: 420, y0: 340, x1: 720, y1: 500 } // 300 × 160

    await recharger(page)
    await choisirOutil(page, 'stylo')
    await geste(cdp, rectGeste(RECT.x0, RECT.y0, RECT.x1, RECT.y1), { sansRelache: true })
    await maintenirPointe(cdp, RECT.x0, RECT.y0, MAINTIEN_MS)
    await frame(page, 2)
    const formeR = await page.evaluate(() => window.__encre.quickShapeVu())
    j.cas('prémisse · le maintien cristallise bien un RECTANGLE',
      'poly:rectangle', String(formeR), formeR === 'poly:rectangle')
    await bougerPointe(cdp, RECT.x0, RECT.y0, { modif: { alt: true } })
    await frame(page, 2)
    await relacher(cdp, RECT.x0, RECT.y0)
    await frame(page, 3)
    const rR = await rayonsDuDernierTrait(page)
    j.cas('⌥ · le rectangle devient un CARRÉ — largeur et hauteur égales',
      'largeur = hauteur à 0,5 px de dessin près',
      `${(rR.rx * 2).toFixed(2)} × ${(rR.ry * 2).toFixed(2)} px de dessin`,
      Math.abs(rR.rx - rR.ry) <= 0.5)

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) et elle passe PAR
     * `rayonsDuDernierTrait` (ruling 12) : comparer deux nombres écrits à la
     * main ne prouverait que `Math.abs`. L'entrée fabriquée est l'ELLIPSE
     * ALLONGÉE que le cas « sans ⌥ » vient de poser — un trait réel, dont les
     * deux rayons sont dans un rapport de 1,82 — et l'oracle d'isotropie doit
     * la REFUSER. S'il l'acceptait, aucun des cas de contrainte ne prouverait
     * rien.
     */
    j.cas('contre-preuve · l’ellipse allongée, relue par l’oracle, DOIT échouer au test d’isotropie',
      'l’oracle voit rx = ry sur une ellipse 200 × 110',
      `rx ${rL.rx.toFixed(2)} · ry ${rL.ry.toFixed(2)} px de dessin`,
      Math.abs(rL.rx - rL.ry) <= 0.5, { contrePreuve: true })

    /* ══════════ T2 · fix round 1 — ce que `k = u = 1` ne piquait pas ══════════
     *
     * Les six cas ci-dessus tiennent la pointe puis la bougent aux MÊMES
     * coordonnées : `dyv = 0`, donc `u = k = 1`. Une implémentation qui aurait
     * oublié `* u` ou `* k` les passait tous. Ceux qui suivent DÉPLACENT la
     * pointe, et mesurent le facteur d'échelle par rapport aux deux poses de
     * référence déjà rangées (`rC` pour le cercle, `rR` pour le carré) : c'est
     * le même différentiel que la série d'aimant de T1 — aucune valeur absolue
     * n'est écrite à la main, donc l'ajustement de la forme ne s'y invite pas.
     */

    /* Le magnétisme est laissé ALLUMÉ par la série d'aimant de T1 : les cas de
     * rotation ci-dessous le liraient. On le RANGE avant de s'en servir plutôt
     * que d'espérer qu'il ne morde pas (leçon n°102). */
    const eteintT2 = await reglerMagnetisme(page, false)
    j.cas('prémisse · le magnétisme est ÉTEINT pour les cas de ⇧ du fix round 1',
      'magnetisme = false', JSON.stringify(eteintT2), eteintT2.ok === true)

    /** Trace l'ovale, le laisse cristalliser, joue une SUITE de mouvements
     * (`[x, y, modif]`), relâche, et rend les deux rayons rangés. Quatre cas
     * jouent la même partition à la modif près : l'écrire une fois évite quatre
     * copies qui divergeraient (leçon n°66). */
    async function ovalePuisMouvements(mouvements) {
      await recharger(page)
      await choisirOutil(page, 'stylo')
      await geste(cdp, ellipseGeste(ELL.cx, ELL.cy, ELL.rx, ELL.ry), { sansRelache: true })
      await maintenirPointe(cdp, ELL.cx + ELL.rx, ELL.cy, MAINTIEN_MS)
      await frame(page, 2)
      let fin = [ELL.cx + ELL.rx, ELL.cy]
      for (const m of mouvements) {
        await bougerPointe(cdp, m[0], m[1], { modif: m[2] })
        await frame(page, 2)
        fin = [m[0], m[1]]
      }
      await relacher(cdp, fin[0], fin[1])
      await frame(page, 3)
      return rayonsDuDernierTrait(page)
    }

    /* ── l'ÉCHELLE du cercle : le rayon suit `u`, il n'est pas figé ── */
    const rU = await ovalePuisMouvements([
      [ELL.cx + ELL.rx, ELL.cy - DERIVE_PX, { alt: true }],
    ])
    j.cas('⌥ + montée de 100 px · le rayon du CERCLE suit u = exp(Δy/250)',
      `${U_ATTENDU.toFixed(4)} × le cercle de référence, à ${(TOL_ECHELLE * 100).toFixed(1)} % près`,
      `${(rU.rx / rC.rx).toFixed(4)} × (${rU.rx.toFixed(2)} px de dessin contre ${rC.rx.toFixed(2)}) · rx − ry = ${(rU.rx - rU.ry).toFixed(3)}`,
      Math.abs(rU.rx / rC.rx - U_ATTENDU) <= TOL_ECHELLE * U_ATTENDU)

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) : elle fait relire
     * au MÊME test le rapport de la pose de référence sur elle-même, qui vaut 1.
     * C'est EXACTEMENT ce que rendrait une implémentation sans `* u` — le défaut
     * que le cas ci-dessus est là pour attraper. S'il l'acceptait, il ne
     * mesurerait rien.
     */
    j.cas('contre-preuve · un rayon FIGÉ (rapport 1,000) DOIT échouer au test d’échelle du cercle',
      'le test accepte un cercle qui n’a pas suivi la main',
      `${(rC.rx / rC.rx).toFixed(4)} × attendu ${U_ATTENDU.toFixed(4)}`,
      Math.abs(rC.rx / rC.rx - U_ATTENDU) <= TOL_ECHELLE * U_ATTENDU, { contrePreuve: true })

    /* ── l'ÉCHELLE du carré : le côté suit `k` ── */
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await geste(cdp, rectGeste(RECT.x0, RECT.y0, RECT.x1, RECT.y1), { sansRelache: true })
    await maintenirPointe(cdp, RECT.x0, RECT.y0, MAINTIEN_MS)
    await frame(page, 2)
    await bougerPointe(cdp, RECT.x0, RECT.y0 - DERIVE_PX, { modif: { alt: true } })
    await frame(page, 2)
    await relacher(cdp, RECT.x0, RECT.y0 - DERIVE_PX)
    await frame(page, 3)
    const rK = await rayonsDuDernierTrait(page)
    j.cas('⌥ + montée de 100 px · le côté du CARRÉ suit k = exp(Δy/250)',
      `${U_ATTENDU.toFixed(4)} × le carré de référence, à ${(TOL_ECHELLE * 100).toFixed(1)} % près`,
      `${(rK.rx / rR.rx).toFixed(4)} × (${(rK.rx * 2).toFixed(2)} px de dessin contre ${(rR.rx * 2).toFixed(2)}) · largeur − hauteur = ${((rK.rx - rK.ry) * 2).toFixed(3)}`,
      Math.abs(rK.rx / rR.rx - U_ATTENDU) <= TOL_ECHELLE * U_ATTENDU)

    j.cas('contre-preuve · un côté FIGÉ (rapport 1,000) DOIT échouer au test d’échelle du carré',
      'le test accepte un carré qui n’a pas suivi la main',
      `${(rR.rx / rR.rx).toFixed(4)} × attendu ${U_ATTENDU.toFixed(4)}`,
      Math.abs(rR.rx / rR.rx - U_ATTENDU) <= TOL_ECHELLE * U_ATTENDU, { contrePreuve: true })

    /* ── le RELÂCHÉ de ⌥ après une dérive latérale : rien n'a été accumulé ──
     *
     * La pointe dérive de 100 px SUR LE CÔTÉ pendant que ⌥ est tenu — le canal
     * horizontal est censé être muet — puis ⌥ est relâché et la pointe bouge
     * encore. Si la référence horizontale était restée à sa valeur de
     * cristallisation, `h = exp(100/350)` s'appliquerait d'un coup et rendrait
     * un ovale au rapport d'axes multiplié par 1,77.
     */
    const rApres = await ovalePuisMouvements([
      [ELL.cx + ELL.rx + DERIVE_PX, ELL.cy, { alt: true }],
      [ELL.cx + ELL.rx + DERIVE_PX, ELL.cy, {}],
    ])
    const rapportOrigine = rL.rx / rL.ry
    j.cas('relâché de ⌥ · après 100 px de dérive latérale, l’ovale D’ORIGINE revient',
      `rapport d’axes ${rapportOrigine.toFixed(3)} ± ${TOL_RAPPORT}`,
      `${(rApres.rx / rApres.ry).toFixed(3)} (${rApres.rx.toFixed(2)} × ${rApres.ry.toFixed(2)} px de dessin)`,
      Math.abs(rApres.rx / rApres.ry - rapportOrigine) <= TOL_RAPPORT)

    /**
     * CONTRE-PREUVE — le test ci-dessus ne vaut que si l'oracle SAIT voir un
     * rapport d'axes qui a bougé. On lui donne le CERCLE réellement posé plus
     * haut (rapport 1,000) et on exige qu'il le refuse.
     */
    j.cas('contre-preuve · le CERCLE (rapport 1,000) relu par ce test DOIT échouer',
      'le test accepte une forme dont le rapport d’axes a changé',
      `${(rC.rx / rC.ry).toFixed(3)} contre ${rapportOrigine.toFixed(3)}`,
      Math.abs(rC.rx / rC.ry - rapportOrigine) <= TOL_RAPPORT, { contrePreuve: true })

    /* ── ⇧ PUIS ⌥ : le cercle arrive à l'appui de ⌥, pas au relâché de ⇧ ──
     *
     * Les deux mouvements sont sur l'axe horizontal de l'ovale, donc l'angle de
     * rotation vaut 0 dans les deux cas : ce que ces deux poses comparent est
     * l'effet de ⌥ AJOUTÉ à ⇧, rien d'autre. Le second point diffère du premier
     * (845 au lieu de 840) parce qu'un `mouseMoved` à coordonnées identiques
     * n'est pas un mouvement.
     */
    const SUR_AXE = [ELL.cx + ELL.rx, ELL.cx + ELL.rx + 5, ELL.cx + ELL.rx + 10]
    const rS = await ovalePuisMouvements([
      [SUR_AXE[0], ELL.cy, { shift: true }],
      [SUR_AXE[1], ELL.cy, { shift: true }],
    ])
    j.cas('⇧ seul · la forme tournée reste ALLONGÉE (non-régression de la 8.6)',
      'rx / ry ≥ 1,6', `${(rS.rx / rS.ry).toFixed(3)}`, rS.rx / rS.ry >= 1.6)

    const rSA = await ovalePuisMouvements([
      [SUR_AXE[0], ELL.cy, { shift: true }],
      [SUR_AXE[1], ELL.cy, { shift: true, alt: true }],
    ])
    j.cas('⇧ PUIS ⌥ · le cercle arrive à l’appui de ⌥, sans qu’on lâche ⇧',
      'rx = ry à 0,5 px de dessin près, ⇧ toujours tenu au relâché',
      `${rSA.rx.toFixed(2)} × ${rSA.ry.toFixed(2)} px de dessin`,
      Math.abs(rSA.rx - rSA.ry) <= 0.5)

    /**
     * CONTRE-PREUVE — l'oracle d'isotropie doit REFUSER la pose ⇧ SEUL, qui est
     * la même partition à une touche près et qui vient d'être posée pour de
     * vrai. Sans elle, « rx = ry » ne prouverait pas que c'est ⌥ qui a mordu.
     */
    j.cas('contre-preuve · la pose ⇧ SEUL, relue par le test d’isotropie, DOIT échouer',
      'l’oracle voit rx = ry sur la forme tournée non contrainte',
      `${rS.rx.toFixed(2)} × ${rS.ry.toFixed(2)} px de dessin`,
      Math.abs(rS.rx - rS.ry) <= 0.5, { contrePreuve: true })

    /* ── ⌥ PUIS ⇧ : relâcher ⌥ sans lâcher ⇧ rend l'OVALE (fix round 2) ──
     *
     * L'ordre INVERSE du cas précédent, et c'est là que la contrainte était
     * écrite dans l'état : la voie de redimensionnement rangeait le cercle dans
     * les rayons courants, donc ⌥ relâché sous ⇧ tenu gardait le cercle — puis
     * la forme SAUTAIT à l'ovale au relâché de ⇧, quand cette voie repartait de
     * la base. Une cause et un effet désaccordés, comme au round 1.
     *
     * Les trois mouvements restent sur l'axe horizontal de l'ovale : l'angle de
     * rotation vaut 0 partout, donc ce que ces poses comparent est l'effet des
     * touches, rien d'autre.
     */
    const rOSA = await ovalePuisMouvements([
      [SUR_AXE[0], ELL.cy, { alt: true }],
      [SUR_AXE[1], ELL.cy, { shift: true, alt: true }],
      [SUR_AXE[2], ELL.cy, { shift: true, alt: true }],
    ])
    j.cas('⌥ puis ⇧ · ⌥ TENU, le cercle reste un cercle sous ⇧',
      'rx = ry à 0,5 px de dessin près',
      `${rOSA.rx.toFixed(2)} × ${rOSA.ry.toFixed(2)} px de dessin`,
      Math.abs(rOSA.rx - rOSA.ry) <= 0.5)

    const rOS = await ovalePuisMouvements([
      [SUR_AXE[0], ELL.cy, { alt: true }],
      [SUR_AXE[1], ELL.cy, { shift: true, alt: true }],
      [SUR_AXE[2], ELL.cy, { shift: true }],
    ])
    j.cas('⌥ puis ⇧ · relâcher ⌥ en gardant ⇧ rend l’OVALE, à l’instant du relâché',
      `rapport d’axes ${rapportOrigine.toFixed(3)} ± ${TOL_RAPPORT}`,
      `${(rOS.rx / rOS.ry).toFixed(3)} (${rOS.rx.toFixed(2)} × ${rOS.ry.toFixed(2)} px de dessin)`,
      Math.abs(rOS.rx / rOS.ry - rapportOrigine) <= TOL_RAPPORT)

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) avec un trait
     * RÉEL de la même famille : le cercle que la pose ⌥ TENU vient de poser,
     * par les MÊMES mouvements à une touche près. Si le test de l'ovale
     * l'acceptait, il ne pourrait pas dire que ⌥ a été rendu — c'est-à-dire
     * qu'il ne mesurerait rien du fix round 2.
     */
    j.cas('contre-preuve · le cercle de la pose ⌥ TENU, relu par le test de l’ovale, DOIT échouer',
      'le test accepte un cercle là où il exige un ovale',
      `${(rOSA.rx / rOSA.ry).toFixed(3)} contre ${rapportOrigine.toFixed(3)}`,
      Math.abs(rOSA.rx / rOSA.ry - rapportOrigine) <= TOL_RAPPORT, { contrePreuve: true })

    /**
     * NON JOUÉ, déclaré (leçon n°122) : ce banc mesure la BOÎTE de la forme,
     * pas ses angles. Un « carré » dont les quatre coins auraient dérivé de
     * quelques degrés aurait la même boîte. La preuve directe demanderait de
     * lire `shapeState.rect` — que `__encre` n'expose pas.
     */
    j.nonJoue('les quatre angles du carré valent exactement 90°',
      '`__encre` n’expose pas `shapeState.rect` — pour monter ce cas, publier une lecture seule à côté de `quickShapeVu()` et comparer les quatre angles internes des sommets lus par `sommetsDe(points, 4)`')

    /* ═══════════ T4 · l'INDICATEUR de cristallisation ═══════════ */
    /**
     * L'ORACLE EST CE QUE L'ŒIL PEUT LIRE : le nœud `#qs-indic`, sa visibilité
     * et son texte. Une sonde qui dirait « la forme a mordu » ne prouverait pas
     * qu'un utilisateur le SAIT — et c'est tout l'objet de la tranche
     * (leçon n°64 : un succès indiscernable d'un échec est un bug).
     *
     * `checkVisibility()` ET NON `getComputedStyle(el).display` : `display` ne
     * s'hérite pas, donc un nœud logé sous un ancêtre masqué (ici le voile du
     * mode plein écran) résoudrait toujours `block` — c'est le défaut que le
     * fix round 1 du banc du texte a payé. Le repli `getClientRects()` couvre
     * un moteur qui n'implémenterait pas la méthode.
     */
    const indic = () => page.evaluate(() => {
      const el = document.getElementById('qs-indic')
      if (el === null) return { present: false, visible: false, texte: null }
      return {
        present: true,
        visible: typeof el.checkVisibility === 'function'
          ? el.checkVisibility()
          : el.getClientRects().length > 0,
        texte: el.textContent,
      }
    })

    await recharger(page)
    await choisirOutil(page, 'stylo')
    const avant = await indic()
    j.cas('au repos · l’indicateur est ABSENT de l’écran',
      'masqué', `présent ${avant.present} · visible ${avant.visible}`,
      avant.present === true && avant.visible === false)

    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS)
    await frame(page, 2)
    const pendant = await indic()
    j.cas('quand la forme MORD · l’indicateur se montre et NOMME la forme',
      'visible, contient « Ligne »', `visible ${pendant.visible} · « ${pendant.texte} »`,
      pendant.visible === true && /ligne/i.test(String(pendant.texte)))
    /**
     * LA SORTIE, ET CE QU'ELLE FAIT VRAIMENT. Le libellé doit nommer la touche
     * ET son effet réel : Échap passe par `cancelStroke`, qui jette le trait
     * ENTIER. Le premier jet disait « Échap pour garder le tracé de la main »,
     * ce que le code ne fait pas — l'oracle exige donc « annuler », sans quoi
     * il serait satisfait par n'importe quelle phrase citant la touche.
     */
    const rappelleLaSortie = (t) => /échap/i.test(String(t)) && /annuler/i.test(String(t))
    j.cas('… et il rappelle la SORTIE, avec ce qu’elle FAIT (règle UX : jamais d’état sans sortie)',
      'contient « Échap » ET « annuler »', `« ${pendant.texte} »`, rappelleLaSortie(pendant.texte))

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) : on ÉCRIT dans le
     * nœud l'ANCIEN libellé, celui qui promettait « garder le tracé de la main »
     * alors qu'Échap jette le trait, on le relit par `indic()` et on le passe au
     * MÊME prédicat que le cas ci-dessus. Un oracle qui se contenterait du mot
     * « Échap » l'accepterait — et le cas d'au-dessus ne prouverait plus que le
     * libellé dit vrai, seulement qu'il cite une touche.
     */
    await page.evaluate(() => {
      const el = document.getElementById('qs-indic')
      if (el !== null) el.textContent = 'Ligne — Échap pour garder le tracé de la main'
    })
    const ancienLibelle = await indic()
    j.cas('contre-preuve · l’ANCIEN libellé (« garder le tracé »), relu par l’oracle, DOIT échouer',
      'le test de la sortie accepte une phrase qui cite Échap sans dire ce qu’il fait',
      `« ${ancienLibelle.texte} »`, rappelleLaSortie(ancienLibelle.texte), { contrePreuve: true })
    // RANGÉ (leçon n°102) : le nœud reprend le texte que le CODE y avait écrit.
    await page.evaluate((t) => {
      const el = document.getElementById('qs-indic')
      if (el !== null) el.textContent = t
    }, pendant.texte)

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) et elle passe PAR
     * `indic()`, la fonction même dont dépendent les cas ci-dessus : on masque à
     * la main le nœud que la ligne précédente vient de lire VISIBLE, et on
     * demande à l'oracle de le voir visible quand même. Un oracle qui rendrait
     * « visible » sur un nœud caché rendrait verts tous les cas de disparition
     * sans rien prouver — et un nœud ABSENT les rendrait verts par accident.
     *
     * Elle est ici, et pas à la fin du bloc : elle porte sur SA mesure, prise à
     * l'instant où l'indicateur est réellement allumé (leçon n°120). Sur un
     * nœud déjà masqué par une sortie de geste, elle ne saborderait rien.
     */
    await page.evaluate(() => {
      const el = document.getElementById('qs-indic')
      if (el !== null) el.hidden = true
    })
    const masqueALaMain = await indic()
    j.cas('contre-preuve · nœud masqué à la main, l’oracle DOIT le voir masqué',
      'l’oracle rend « visible » sur un nœud caché',
      `présent ${masqueALaMain.present} · visible ${masqueALaMain.visible}`,
      masqueALaMain.visible === true, { contrePreuve: true })
    // RANGÉ : on rend au nœud l'état que le CODE lui avait donné — celui qu'on
    // vient de MESURER, pas `false` en dur, sinon la remise en état allumerait
    // un nœud que le code aurait laissé éteint (sous une démolition de
    // `montrerCristallisation`) et le cas d'Échap ci-dessous mesurerait une
    // disparition que la contre-preuve aurait faite à sa place (leçon n°102).
    await page.evaluate((v) => {
      const el = document.getElementById('qs-indic')
      if (el !== null) el.hidden = !v
    }, pendant.visible)

    // ÉCHAP refuse la forme ET le trait : c'est la sortie du constat D4.
    const nAvant = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => s && !s.deleted).length)
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const apresEchap = await indic()
    // La pointe se lève APRÈS, comme dans la vraie vie : le refus doit survivre
    // au relâché, que `handlePointerUp` traverse sans rien poser.
    await relacher(cdp, LIGNE.x1, LIGNE.y1)
    await frame(page, 3)
    const nApres = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => s && !s.deleted).length)
    j.cas('Échap · l’indicateur disparaît',
      'masqué', `visible ${apresEchap.visible}`, apresEchap.visible === false)
    j.cas('Échap · et AUCUN trait n’est rangé (le tracé est refusé, pas figé)',
      `${nAvant} trait(s) vivants`, `${nApres} trait(s) vivants`, nApres === nAvant)

    // RELÂCHÉ NOMINAL : l'indicateur meurt aussi avec un geste qui RÉUSSIT —
    // c'est l'autre moitié de la leçon n°49 (toutes les sorties, pas la seule
    // qui a motivé la tranche).
    await recharger(page)
    await choisirOutil(page, 'stylo')
    await cristalliserPuisEditer(page, cdp, { vers: null })
    const apresPose = await indic()
    j.cas('relâché nominal · l’indicateur disparaît aussi (leçon n°49 : toutes les sorties)',
      'masqué', `visible ${apresPose.visible}`, apresPose.visible === false)

    /* ───── T4 · EN PLEIN ÉCRAN, la touche promise doit FAIRE ce qu'elle dit ───
     *
     * Constat de la garde. `#qs-indic` survit au mode plein écran — c'est
     * voulu, c'est le mode où l'on dessine — mais la chaîne d'Échap consommait
     * la touche par `sortirPleinEcran()` AVANT d'atteindre le trait : la
     * pastille promettait « Échap pour annuler le trait » pendant qu'Échap
     * sortait du mode et laissait la forme se poser au lâcher. Un indicateur
     * qui promet ce que la touche ne fait pas est pire que pas d'indicateur
     * (leçon n°64).
     *
     * ⇧F est le raccourci RÉEL du mode (`main.ts`, `e.shiftKey` sur `F`), pas
     * une sonde : le banc entre dans le mode comme Reda y entre.
     */
    await recharger(page)
    await choisirOutil(page, 'stylo')
    const pleinEcran = () => page.evaluate(() =>
      document.documentElement.dataset.pleinEcran === '1')
    const avantPE = await pleinEcran()
    await page.keyboard.press('Shift+F')
    await frame(page, 2)
    j.cas('prémisse · ⇧F allume le mode PLEIN ÉCRAN',
      'data-plein-ecran = 1', `plein écran ${await pleinEcran()}`, (await pleinEcran()) === true)

    const nAvantPE = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => s && !s.deleted).length)
    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS)
    await frame(page, 2)
    const pendantPE = await indic()
    j.cas('prémisse · en plein écran, l’indicateur est BIEN LÀ (c’est lui qui promet)',
      'visible', `visible ${pendantPE.visible} · « ${pendantPE.texte} »`,
      pendantPE.visible === true && rappelleLaSortie(pendantPE.texte))
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const modeApresEchap = await pleinEcran()
    await relacher(cdp, LIGNE.x1, LIGNE.y1)
    await frame(page, 3)
    const nApresPE = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => s && !s.deleted).length)
    j.cas('plein écran · Échap pendant une forme cristallisée ANNULE le trait',
      `${nAvantPE} trait(s) vivants`, `${nApresPE} trait(s) vivants`, nApresPE === nAvantPE)
    j.cas('plein écran · … et le MODE reste (un seul Échap ne fait qu’une chose)',
      'data-plein-ecran = 1', `plein écran ${modeApresEchap}`, modeApresEchap === true)

    /**
     * CONTRE-PREUVE — elle saborde l'INSTRUMENT du mode (leçon n°104), pas le
     * défaut : la mesure prise AVANT ⇧F, sur la même page et par la même
     * lecture, est soumise au même test « le mode est actif ». Si l'oracle
     * l'acceptait, « le mode reste » serait vert sur n'importe quoi — y compris
     * sur un mode jamais allumé. Capturée à SON instant, pas relue en fin de
     * banc (leçon n°120).
     */
    j.cas('contre-preuve · la lecture d’AVANT ⇧F, relue par le test du mode, DOIT échouer',
      'l’oracle voit le plein écran actif alors qu’il ne l’est pas',
      `plein écran ${avantPE}`, avantPE === true, { contrePreuve: true })
    // RANGÉ (leçon n°102) : le mode s'éteint, sinon il fixe la prémisse de tout
    // ce qui sera joué ensuite sur cette page.
    if (await pleinEcran()) await page.keyboard.press('Shift+F')

    /* ───── T4 · et sur un trait ORDINAIRE, le plein écran L'ANNONCE ─────
     *
     * Constat I1 de la revue. Le hissage donne à Échap DEUX sens plausibles au
     * même instant dans ce mode — annuler le trait, ou sortir du mode que
     * `#sortie-plein-ecran` rappelle en haut à gauche — et sans forme
     * cristallisée, aucune pastille ne dit lequel a gagné : le trait
     * disparaissait sans un mot. Ailleurs, rien ne change (le geste sous la
     * pointe est son propre indicateur, comme la gomme).
     *
     * TRAIT ORDINAIRE = pas de `maintenirPointe` : sans les 1 000 ms de
     * maintien, `quickShapeArme()` ne se lève pas et rien ne cristallise.
     *
     * L'ORDRE DES DEUX MOITIÉS COMPTE : le cas HORS plein écran passe en
     * premier, parce qu'un toast dure 2 400 ms et que l'inverse ferait lire à
     * la contre-preuve le toast du cas précédent (leçon n°120).
     */
    const toastVu = () => page.evaluate(() => {
      const el = document.getElementById('toast')
      if (el === null) return { visible: false, texte: '' }
      const affiche = typeof el.checkVisibility === 'function'
        ? el.checkVisibility()
        : el.getClientRects().length > 0
      // `visible` est une CLASSE ici, pas un `display` : `#toast` vit à
      // `opacity: 0` en permanence et ne s'allume que par elle. `checkVisibility`
      // ne regarde pas l'opacité — il faut les deux, l'un pour les ancêtres
      // (le voile du plein écran), l'autre pour l'allumage.
      return { visible: affiche && el.classList.contains('visible'), texte: el.textContent ?? '' }
    })

    await recharger(page)
    await choisirOutil(page, 'stylo')
    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const toastHorsPE = await toastVu()
    await relacher(cdp, LIGNE.x1, LIGNE.y1)
    await frame(page, 2)

    await page.keyboard.press('Shift+F')
    await frame(page, 2)
    const nAvantOrd = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => s && !s.deleted).length)
    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const toastPE = await toastVu()
    const modeApresOrd = await pleinEcran()
    const indicOrd = await indic()
    await relacher(cdp, LIGNE.x1, LIGNE.y1)
    await frame(page, 3)
    const nApresOrd = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => s && !s.deleted).length)

    j.cas('prémisse · trait ORDINAIRE : rien n’a cristallisé, l’indicateur est muet',
      'masqué', `visible ${indicOrd.visible}`, indicOrd.visible === false)
    j.cas('plein écran · Échap sur un trait ordinaire ANNULE le trait',
      `${nAvantOrd} trait(s) vivants`, `${nApresOrd} trait(s) vivants`, nApresOrd === nAvantOrd)
    j.cas('plein écran · … et le MODE reste',
      'data-plein-ecran = 1', `plein écran ${modeApresOrd}`, modeApresOrd === true)
    j.cas('plein écran · … et un TOAST l’annonce, avec la sortie du mode',
      'toast visible, « annulé » et « plein écran »',
      `visible ${toastPE.visible} · « ${toastPE.texte} »`,
      toastPE.visible === true && /annulé/i.test(toastPE.texte) && /plein écran/i.test(toastPE.texte))

    /**
     * CONTRE-PREUVE — le MÊME geste, la MÊME touche, HORS plein écran : aucun
     * toast. Elle saborde l'instrument (leçon n°104) en lui demandant de voir
     * une annonce là où le code n'en émet aucune ; un oracle qui rendrait
     * « visible » sur un toast éteint rendrait le cas ci-dessus vert sans que
     * la ligne conditionnelle existe. Mesure capturée à SON instant.
     */
    j.cas('contre-preuve · hors plein écran, le même Échap NE dit rien',
      'l’oracle voit un toast là où le code se tait',
      `visible ${toastHorsPE.visible} · « ${toastHorsPE.texte} »`,
      toastHorsPE.visible === true, { contrePreuve: true })
    // RANGÉ (leçon n°102) : le mode s'éteint.
    if (await pleinEcran()) await page.keyboard.press('Shift+F')

    /* ═══════════ T5 · les seuils de QuickShape, réglés ═══════════ */
    /**
     * ON RÈGLE PAR LE DISQUE PUIS ON RECHARGE, et c'est le chemin RÉEL :
     * `assurerCharge()` lit `localStorage` à la première demande. Une sonde qui
     * écrirait `valeurs` en mémoire prouverait un chemin que l'utilisateur n'a
     * pas (doctrine des sondes complices : un banc ne doit jamais pouvoir
     * prouver un chemin qui n'existe pas pour la main).
     */
    async function reglerPrefs(page, patch) {
      await page.evaluate((p) => {
        const brut = localStorage.getItem('encre-prefs-v1')
        const obj = brut === null ? { v: 1 } : JSON.parse(brut)
        localStorage.setItem('encre-prefs-v1', JSON.stringify({ ...obj, ...p }))
      }, patch)
      await recharger(page)
      await choisirOutil(page, 'stylo')
    }

    // — QUICKSHAPE DÉSACTIVÉ : le maintien ne cristallise plus rien.
    await reglerPrefs(page, { quickShape: 'inactif' })
    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS)
    await frame(page, 2)
    const vuOff = await page.evaluate(() => window.__encre.quickShapeVu())
    const verrouOff = await page.evaluate(() => window.__encre.quickShapeVerrou())
    await relacher(cdp, LIGNE.x1, LIGNE.y1)
    await frame(page, 3)
    j.cas('QuickShape désactivé · rien ne cristallise',
      'aucune forme', String(vuOff), vuOff === null)
    j.cas('QuickShape désactivé · et le geste n’est même pas VERROUILLÉ (le court-circuit est en amont)',
      'verrou faux', String(verrouOff), verrouOff === false)
    const ondule = await page.evaluate(() => {
      const v = window.__encre.strokes.filter((s) => s && !s.deleted)
      return v.length > 0 ? v[v.length - 1].points.length / 3 : 0
    })
    /**
     * 17 POINTS, ET LE SEUIL PORTE SES DEUX MESURES (leçon n°99, un chiffre dit
     * d'où il vient) : la LIGNE cristallisée que ce même geste produit quand
     * QuickShape mord en range exactement 17 (mesuré au RED de cette tranche),
     * le tracé de la main en range 66. Le seuil sépare donc les deux d'un
     * facteur 3,9 côté vert et il est STRICT côté défaut — un `>` sur la valeur
     * exacte du cas qu'il doit refuser.
     */
    j.cas('QuickShape désactivé · le tracé de la main est rangé TEL QUEL (plus de 17 points)',
      '> 17 points (la ligne cristallisée en range 17)', `${ondule} points`, ondule > 17)

    // — MAINTIEN RALLONGÉ : le même maintien ne suffit plus.
    await reglerPrefs(page, { quickShape: 'actif', qsMaintienMs: 3000 })
    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS)
    await frame(page, 2)
    const vuLong = await page.evaluate(() => window.__encre.quickShapeVu())
    await relacher(cdp, LIGNE.x1, LIGNE.y1)
    await frame(page, 3)
    j.cas(`maintien réglé à 3 000 ms · ${MAINTIEN_MS} ms ne suffisent plus`,
      'aucune forme', String(vuLong), vuLong === null)

    // — RETOUR À L'USINE : le comportement d'avant la tranche, au geste près.
    await reglerPrefs(page, { qsMaintienMs: 1000 })
    await geste(cdp, traceDeLigne(), { sansRelache: true })
    await maintenirPointe(cdp, LIGNE.x1, LIGNE.y1, MAINTIEN_MS)
    await frame(page, 2)
    const vuUsine = await page.evaluate(() => window.__encre.quickShapeVu())
    await relacher(cdp, LIGNE.x1, LIGNE.y1)
    await frame(page, 3)
    j.cas('usine 1 000 ms · le comportement d’avant la tranche est retrouvé',
      'line', String(vuUsine), vuUsine === 'line')

    // — LA RELECTURE DÉFENSIVE, aux cinq régimes, par l'auto-test du module.
    // La sonde s'appelle `prefs`, pas `prefsSelfTest` (ruling 2) — relevée à
    // `main.ts` : `prefs: (saboter = 0) => prefsSelfTest(saboter)`.
    const auto = await page.evaluate(() => window.__encre.prefs(0))
    j.cas('relecture défensive · l’auto-test des préférences passe en entier',
      '0 échec', `${auto.echecs} échec(s) sur ${auto.total}`, auto.echecs === 0)
    const sabote = await page.evaluate(() => window.__encre.prefs(1))
    j.cas('contre-preuve · SABOTÉ, l’auto-test doit tomber (sinon il ne teste rien)',
      'l’auto-test saboté passe', `${sabote.echecs} échec(s)`,
      sabote.echecs === 0, { contrePreuve: true })

    /* ───── T5 · LE PANNEAU, et le piège du bouton « Valeurs d'usine » ─────
     *
     * Le bouton écrit toutes les clefs puis appelle `refleter()` — qui, avant
     * cette tranche, ne reflétait QUE la rafale. Trois curseurs neufs qui ne
     * s'y raccrocheraient pas resteraient figés sur l'ancienne valeur après un
     * retour à l'usine : un panneau qui ment sur son propre modèle, et
     * exactement ce que la règle UX de Reda interdit (un réglage se voit, et se
     * remet à l'usine).
     *
     * LE CHEMIN EST CELUI DE LA MAIN : hub Actions → onglet Préférences → le
     * bouton radio et le bouton d'usine sont de VRAIS clics. Le curseur, lui,
     * est poussé en écrivant `value` puis en émettant `input` — c'est
     * littéralement l'événement que le navigateur émet à chaque échantillon
     * d'un glissement, et c'est le seul que le code écoute ; aucune fonction du
     * module n'est appelée depuis le banc.
     */
    await recharger(page)
    const lireQs = () => page.evaluate(() => ({
      maintien: document.getElementById('pref-qs-maintien').value,
      maintienTexte: document.getElementById('pref-qs-maintien-val').textContent,
      immobile: document.getElementById('pref-qs-immobile').value,
      immobileTexte: document.getElementById('pref-qs-immobile-val').textContent,
      actif: document.querySelector('[data-qs-choix="actif"]').getAttribute('aria-checked'),
    }))
    await page.click('#btn-actions')
    await page.waitForTimeout(160)
    await page.click('#hub-tab-prefs')
    await page.waitForTimeout(120)
    await page.click('[data-qs-choix="inactif"]')
    await page.waitForTimeout(120)
    await page.evaluate(() => {
      for (const [id, v] of [['pref-qs-maintien', '2500'], ['pref-qs-immobile', '9']]) {
        const el = document.getElementById(id)
        el.value = v
        el.dispatchEvent(new Event('input', { bubbles: true }))
      }
    })
    await page.waitForTimeout(120)
    const regle = await lireQs()
    j.cas('panneau · les trois contrôles PRENNENT le réglage, et le disent avec leur unité',
      '2500 / « 2500 ms » · 9 / « 9 px écran » · Actif non coché',
      `${regle.maintien} / « ${regle.maintienTexte} » · ${regle.immobile} / « ${regle.immobileTexte} » · actif aria-checked=${regle.actif}`,
      regle.maintien === '2500' && regle.maintienTexte === '2500 ms'
      && regle.immobile === '9' && regle.immobileTexte === '9 px écran'
      && regle.actif === 'false')

    await page.click('#pref-usine')
    await page.waitForTimeout(160)
    const apresUsine = await lireQs()
    const testUsine = (x) =>
      x.maintien === '1000' && x.maintienTexte === '1000 ms'
      && x.immobile === '3' && x.immobileTexte === '3 px écran'
      && x.actif === 'true'
    j.cas('panneau · « Valeurs d’usine » ramène les TROIS contrôles, curseurs ET libellés',
      '1000 / « 1000 ms » · 3 / « 3 px écran » · Actif coché',
      `${apresUsine.maintien} / « ${apresUsine.maintienTexte} » · ${apresUsine.immobile} / « ${apresUsine.immobileTexte} » · actif aria-checked=${apresUsine.actif}`,
      testUsine(apresUsine))
    /**
     * CONTRE-PREUVE — la lecture d'AVANT le bouton, soumise au MÊME test.
     * Capturée à SON instant (leçon n°120), elle saborde l'instrument : un
     * oracle qui l'accepterait rendrait le cas ci-dessus vert sur un panneau
     * qui n'aurait jamais rien remis à l'usine.
     */
    j.cas('contre-preuve · la lecture d’AVANT le bouton, relue par le test d’usine, DOIT échouer',
      'l’oracle voit l’usine sur un panneau réglé à 2500 ms / 9 px / Inactif',
      `${regle.maintien} / « ${regle.maintienTexte} » · ${regle.immobile} · actif=${regle.actif}`,
      testUsine(regle), { contrePreuve: true })
    await page.click('#btn-actions') // le hub se referme par le bouton qui l'a ouvert
    await page.waitForTimeout(160)
  } finally {
    // RANGÉ (leçon n°102) : `setMagnetisme` écrit dans `localStorage`, donc un
    // magnétisme laissé allumé fixerait silencieusement la prémisse du banc
    // suivant joué sur ce port.
    await reglerMagnetisme(page, false)
    /**
     * RANGÉ (leçon n°102) : les trois réglages de QuickShape sont PERSISTÉS,
     * et ce banc les a poussés à 3 000 ms / « inactif ».
     *
     * ⚠️ CE QUE CE RANGEMENT PROTÈGE, ET CE QU'IL NE PROTÈGE PAS — mesuré, pas
     * supposé : `ouvrir()` crée un `newContext()` NEUF à chaque run
     * (`harnais.mjs`), donc le `localStorage` meurt avec le navigateur et aucun
     * autre banc ne peut hériter d'ici. Le rangement est un FILET pour le jour
     * où le harnais gagnera un profil persistant : sans lui, un
     * `qsMaintienMs: 3000` oublié ferait rougir `banc:quickshape`, qui grave
     * 1 000 ms, sans qu'une ligne de production ait bougé.
     *
     * On RETIRE les clefs au lieu d'y réécrire l'usine : « champ absent →
     * usine » est exactement le chemin que la lecture défensive garantit, donc
     * le rangement ne dépend d'aucun chiffre recopié. Et on RECHARGE derrière :
     * sans ça, le modèle en mémoire de la page garderait les valeurs du dernier
     * cas et son filet `pagehide` les réécrirait en refermant.
     */
    await page.evaluate(() => {
      const brut = localStorage.getItem('encre-prefs-v1')
      if (brut === null) return
      const obj = JSON.parse(brut)
      delete obj.qsMaintienMs
      delete obj.qsImmobilePx
      delete obj.quickShape
      localStorage.setItem('encre-prefs-v1', JSON.stringify(obj))
    })
    await recharger(page)
    await fermer()
  }
})
