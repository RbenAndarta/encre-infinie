/**
 * BANC GLYPHE PLEIN — la règle de remplissage des lettres pleines (décision de
 * Reda du 15/11), prouvée HORS NAVIGATEUR sur les vrais glyphes de DejaVu Sans et
 * sur des contours fabriqués pour les cas qu'aucune fonte embarquée ne porte.
 *
 * Le sujet est `src/glyphe-plein.ts` (module pur), lu TEL QUEL : transpilé par
 * `typescript` (déjà au projet) et importé. Les glyphes viennent de
 * `src/police.ts` (pur lui aussi), le parseur même de l'application, sur
 * `public/polices/DejaVuSans.ttf`.
 *
 * L'ORACLE est INDÉPENDANT de la règle : le NOMBRE D'ENROULEMENT (« non nul »,
 * la sémantique TrueType) calculé directement sur les contours ORIENTÉS, point
 * par point sur une grille. La règle, elle, n'a pas d'orientation : elle range
 * en îlots par inclusion. Les deux doivent dire « encré » aux mêmes points sur
 * toute fonte bien formée — et diverger là où la fonte est FAUSSE (le banc
 * vérifie alors que la règle perce le trou que le « non nul » remplirait).
 *
 * Contre-preuves (leçon n°104 : saboter l'INSTRUMENT, pas redire le défaut) :
 * une règle qui IGNORE les trous, et le pair-impair BRUT sur tous les contours,
 * doivent chacun faire tomber l'accord avec l'oracle.
 *
 *     node bancs/banc-glyphe-plein.mjs
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import { jouer } from './harnais.mjs'

const RACINE = fileURLToPath(new URL('..', import.meta.url))

async function importerTs(rel) {
  const src = readFileSync(`${RACINE}${rel}`, 'utf8')
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`)
}

const { classerContours, sommetsUtiles } = await importerTs('src/glyphe-plein.ts')
const { lirePolice } = await importerTs('src/police.ts')

/* ─────────────────────────── l'oracle et la règle ─────────────────────────── */

/** Nombre d'enroulement du point contre les contours ORIENTÉS (non nul). */
function enroulement(x, y, contours) {
  let w = 0
  for (const c of contours) {
    const n = sommetsUtiles(c)
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = c[i * 2], yi = c[i * 2 + 1], xj = c[j * 2], yj = c[j * 2 + 1]
      if (yj <= y) {
        if (yi > y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) > 0) w++
      } else if (yi <= y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) < 0) w--
    }
  }
  return w
}

function pairImpair(x, y, c) {
  const n = sommetsUtiles(c)
  let d = false
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = c[i * 2], yi = c[i * 2 + 1], xj = c[j * 2], yj = c[j * 2 + 1]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d
  }
  return d
}

/** Ce que les ÎLOTS encrent : dans l'extérieur d'un îlot et hors de ses trous,
 * pour au moins un îlot (réunion). C'est ce que les aplats rendront. */
function encreIlots(x, y, contours, ilots) {
  for (const il of ilots) {
    if (!pairImpair(x, y, contours[il.ext])) continue
    if (il.trous.some((k) => pairImpair(x, y, contours[k]))) continue
    return true
  }
  return false
}

/** Compare deux prédicats d'encre sur une grille couvrant les contours. */
function comparer(contours, encreA, encreB, pas = 64) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const c of contours) for (let i = 0; i < c.length; i += 2) {
    x0 = Math.min(x0, c[i]); x1 = Math.max(x1, c[i]); y0 = Math.min(y0, c[i + 1]); y1 = Math.max(y1, c[i + 1])
  }
  let ecarts = 0, encres = 0, total = 0
  for (let a = 0; a < pas; a++) for (let b = 0; b < pas; b++) {
    // Décalage d'un demi-pas irrationnel : aucun point de grille sur un sommet.
    const x = x0 + ((a + 0.5137) / pas) * (x1 - x0)
    const y = y0 + ((b + 0.4721) / pas) * (y1 - y0)
    const ea = encreA(x, y)
    if (ea) encres++
    if (ea !== encreB(x, y)) ecarts++
    total++
  }
  return { ecarts, encres, total }
}

/* ────────────────────────────── les décors ────────────────────────────── */

/** Un carré [x, x+c] × [y, y+c], sens trigonométrique (`ccw`) ou horaire, fermé
 * par la répétition du premier point (la convention de `police.ts`). */
function carre(x, y, c, ccw) {
  const p = [[x, y], [x + c, y], [x + c, y + c], [x, y + c]]
  if (!ccw) p.reverse()
  p.push(p[0])
  return Float64Array.from(p.flat())
}

await jouer('BANC GLYPHE PLEIN — îlots par inclusion vs enroulement non nul', async (j) => {
  const octets = readFileSync(`${RACINE}public/polices/DejaVuSans.ttf`)
  const lu = lirePolice(octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength), 'banc')
  if (!Array.isArray(lu)) throw new Error(`police illisible : ${lu.erreur}`)
  const p = lu[0]
  // La tolérance d'aplatissement de la pose à 64 px de corps (`TOL_DESSIN / s`).
  const tol = 0.004 / (64 / p.upem)

  /** Les glyphes et ce qu'on en attend (îlots ; trous par îlot, dans l'ordre). */
  const ATTENDUS = [
    ['o', [1]], ['B', [2]], ['8', [2]], ['é', null], ['@', null], ['i', [0, 0]], [':', [0, 0]], ['ï', null], ['%', null], ['®', null],
  ]
  for (const [car, trousAttendus] of ATTENDUS) {
    const gid = p.gid(car.codePointAt(0))
    if (gid === 0) {
      j.cas(`${car} · présent dans la fonte`, 'gid ≠ 0', 'absent', false)
      continue
    }
    const contours = p.glyphe(gid, tol).contours
    const cl = classerContours(contours, 2 * tol)
    const trous = cl.ilots.map((il) => il.trous.length)
    const cmp = comparer(contours, (x, y) => enroulement(x, y, contours) !== 0, (x, y) => encreIlots(x, y, contours, cl.ilots))
    const formeOk = trousAttendus === null || JSON.stringify(trous) === JSON.stringify(trousAttendus)
    j.cas(
      `« ${car} » · îlots = enroulement non nul en chaque point de la grille`,
      `${trousAttendus === null ? '' : `trous par îlot ${JSON.stringify(trousAttendus)} · `}0 écart sur ${cmp.total} points`,
      { contours: contours.length, ilots: cl.ilots.length, trous, contreSens: cl.contreSens, ecartes: cl.ecartes, ...cmp },
      formeOk && cmp.ecarts === 0 && cmp.encres > 0 && cl.contreSens === 0 && cl.ecartes === 0,
    )
  }

  /* ── Les deux conventions d'orientation (TrueType ↔ PostScript) ── */
  const o = p.glyphe(p.gid(111), tol).contours
  const inverse = o.map((c) => {
    const n = sommetsUtiles(c)
    const r = []
    for (let i = n - 1; i >= 0; i--) r.push(c[i * 2], c[i * 2 + 1])
    r.push(r[0], r[1])
    return Float64Array.from(r)
  })
  const clI = classerContours(inverse, 2 * tol)
  const cmpI = comparer(inverse, (x, y) => enroulement(x, y, inverse) !== 0, (x, y) => encreIlots(x, y, inverse, clI.ilots))
  j.cas('« o » aux contours RETOURNÉS (convention PostScript) · même classement',
    '1 îlot à 1 trou, 0 écart', { ilots: clI.ilots.length, trous: clI.ilots.map((il) => il.trous.length), ...cmpI },
    clI.ilots.length === 1 && clI.ilots[0].trous.length === 1 && cmpI.ecarts === 0)

  /* ── La fonte FAUSSE : la contreforme tournée comme son extérieur ── */
  const faux = [o[0], inverse[1]]
  const aire = (c) => { const n = sommetsUtiles(c); let a = 0; for (let i = 0, k = n - 1; i < n; k = i++) a += (c[k * 2] - c[i * 2]) * (c[k * 2 + 1] + c[i * 2 + 1]); return a / 2 }
  const memeSens = Math.sign(aire(faux[0])) === Math.sign(aire(faux[1]))
  const clF = classerContours(faux, 2 * tol)
  // Le centre de la contreforme du « o » : DANS le trou, quelle que soit l'orientation.
  let cx = 0, cy = 0
  const nT = sommetsUtiles(faux[1])
  for (let i = 0; i < nT; i++) { cx += faux[1][i * 2] / nT; cy += faux[1][i * 2 + 1] / nT }
  j.cas('« o » FAUX (contreforme dans le sens de l’extérieur) · le trou reste PERCÉ, le défaut est COMPTÉ',
    'prémisse : même sens · 1 îlot à 1 trou · centre du trou non encré · contreSens = 1 · le non nul strict, lui, le remplirait',
    { memeSens, ilots: clF.ilots.length, trous: clF.ilots.map((il) => il.trous.length), centreEncre: encreIlots(cx, cy, faux, clF.ilots), contreSens: clF.contreSens, nonNulStrict: enroulement(cx, cy, faux) },
    memeSens && clF.ilots.length === 1 && clF.ilots[0].trous.length === 1 && !encreIlots(cx, cy, faux, clF.ilots) && clF.contreSens === 1 && enroulement(cx, cy, faux) !== 0)

  /* ── Contours qui se RECOUVRENT (polices variables, composites) ── */
  // Deux carrés de même sens qui se chevauchent en partie, et un troisième percé
  // d'un trou que le second recouvre à moitié.
  const recouvre = [carre(0, 0, 100, false), carre(60, 30, 100, false), carre(300, 0, 200, false), carre(350, 50, 100, true), carre(420, 60, 120, false)]
  const clR = classerContours(recouvre, 1e-3)
  const cmpR = comparer(recouvre, (x, y) => enroulement(x, y, recouvre) !== 0, (x, y) => encreIlots(x, y, recouvre, clR.ilots), 96)
  j.cas('contours qui se RECOUVRENT · réunion = non nul (le recouvrement reste plein)',
    '4 îlots (1 trou en tout), 0 écart, point du chevauchement encré',
    { ilots: clR.ilots.length, trous: clR.ilots.map((il) => il.trous.length), chevauchement: encreIlots(80, 50, recouvre, clR.ilots), troueRecouvert: encreIlots(440, 100, recouvre, clR.ilots), ...cmpR },
    clR.ilots.length === 4 && cmpR.ecarts === 0 && encreIlots(80, 50, recouvre, clR.ilots) && encreIlots(440, 100, recouvre, clR.ilots))

  /* ── Une contreforme qui TOUCHE sa lettre en un sommet ── */
  const touche = [carre(0, 0, 100, false), Float64Array.from([0, 50, 50, 20, 50, 80, 0, 50])]
  const clT = classerContours(touche, 1e-3)
  j.cas('contreforme qui touche le bord de sa lettre en un sommet · reste un TROU',
    '1 îlot à 1 trou', { ilots: clT.ilots.length, trous: clT.ilots.map((il) => il.trous.length) },
    clT.ilots.length === 1 && clT.ilots[0].trous.length === 1)

  /* ── Une fonte HOSTILE : N anneaux concentriques — classement juste ET coût
   *    borné (garde, mineur 1 : sans l'arrêt au premier contenant, N²/2 tests
   *    sommet par sommet figeaient le premier tracé de l'aperçu) ── */
  const anneauxConcentriques = (N, sommets) => {
    const out = []
    for (let i = 0; i < N; i++) {
      const r = 1000 - i * (800 / N)
      const pts = []
      for (let k = 0; k < sommets; k++) {
        const a = ((i % 2 === 0 ? k : -k) / sommets) * 2 * Math.PI
        pts.push(r * Math.cos(a), r * Math.sin(a))
      }
      pts.push(pts[0], pts[1])
      out.push(Float64Array.from(pts))
    }
    return out
  }
  // Le classement NAÏF (tous les contenants, le plus petit gagne) : la référence.
  const naif = (contours) => {
    const m = contours.length
    const air = contours.map((c) => { const n = sommetsUtiles(c); let a = 0; for (let i = 0, k = n - 1; i < n; k = i++) a += (c[k * 2] - c[i * 2]) * (c[k * 2 + 1] + c[i * 2 + 1]); return Math.abs(a / 2) })
    const dans = (k, p) => { const n = sommetsUtiles(contours[k]); for (let i = 0; i < n; i++) if (!pairImpair(contours[k][i * 2], contours[k][i * 2 + 1], contours[p])) return false; return true }
    const prof = new Array(m).fill(0)
    const parent = new Array(m).fill(-1)
    const ordre = [...Array(m).keys()].sort((a, b) => air[b] - air[a])
    for (const k of ordre) {
      let best = -1
      for (const p of ordre) if (air[p] > air[k] && dans(k, p) && (best < 0 || air[p] < air[best])) best = p
      parent[k] = best
      prof[k] = best < 0 ? 0 : prof[best] + 1
    }
    return { parent, prof }
  }
  const petit = anneauxConcentriques(200, 32)
  const ref = naif(petit)
  const clP = classerContours(petit, 1e-3)
  const parentDe = new Array(petit.length).fill(-1)
  for (const il of clP.ilots) for (const t of il.trous) parentDe[t] = il.ext
  const extDe = new Set(clP.ilots.map((il) => il.ext))
  let desaccords = 0
  for (let k = 0; k < petit.length; k++) {
    const estExt = ref.prof[k] % 2 === 0
    if (estExt !== extDe.has(k)) desaccords++
    else if (!estExt && parentDe[k] !== ref.parent[k]) desaccords++
  }
  j.cas('200 anneaux concentriques · même classement que la règle NAÏVE (tous les contenants)',
    '100 îlots à 1 trou · 0 désaccord', { ilots: clP.ilots.length, desaccords }, clP.ilots.length === 100 && desaccords === 0)
  const grand = anneauxConcentriques(2000, 32)
  const t0 = performance.now()
  const clG = classerContours(grand, 1e-3)
  const ms = performance.now() - t0
  j.cas('2 000 anneaux concentriques de 32 sommets · classés en temps BORNÉ',
    '1 000 îlots à 1 trou (le suivant) · < 300 ms', { ilots: clG.ilots.length, ms: +ms.toFixed(1), toutUnTrou: clG.ilots.every((il) => il.trous.length === 1 && il.trous[0] === il.ext + 1) },
    clG.ilots.length === 1000 && clG.ilots.every((il) => il.trous.length === 1 && il.trous[0] === il.ext + 1) && ms < 300)

  /* ── CONTRE-PREUVES : l'oracle doit voir les deux règles fausses ── */
  const B = p.glyphe(p.gid(66), tol).contours
  const clB = classerContours(B, 2 * tol)
  const sansTrous = clB.ilots.map((il) => ({ ext: il.ext, trous: [] }))
  const cmpSans = comparer(B, (x, y) => enroulement(x, y, B) !== 0, (x, y) => encreIlots(x, y, B, sansTrous))
  j.cas('CP · « les trous ignorés » (le B sans ses contreformes)', '0 écart', cmpSans, cmpSans.ecarts === 0, { contrePreuve: true })
  const pairImpairBrut = (x, y) => recouvre.reduce((d, c) => d !== pairImpair(x, y, c), false)
  const cmpPI = comparer(recouvre, (x, y) => enroulement(x, y, recouvre) !== 0, pairImpairBrut, 96)
  j.cas('CP · « le pair-impair brut » sur les contours qui se recouvrent', '0 écart', cmpPI, cmpPI.ecarts === 0, { contrePreuve: true })
})
