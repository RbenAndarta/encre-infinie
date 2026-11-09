/**
 * BANC A24 — QUICKSHAPE NE PREND PLUS UN PETIT CERCLE POUR UN CARRÉ.
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Atelier S1 (« les roues du taxi ») : un cercle propre de 17 px de rayon, tenu
 * pour cristalliser, sortait CARRÉ ; à 12 et à 30 px, non. Cause : la tolérance de
 * simplification a un plancher de 6 px ; sous ~133 px de diagonale il décide, et
 * un cercle de 15 à 18 px se simplifie en QUATRE sommets à angle droit, que le
 * test du polygone fermé (placé AVANT l'ellipse) redessinait en carré — le test
 * de droiture des côtés n'était appliqué qu'à partir de cinq sommets.
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 *  N. LE CLASSIFIEUR SEUL (`src/quickshape.ts`, compilé ici) — déterministe :
 *     · cercles tracés serrés (1,9 px entre points, tremblement ±0,2 px), rayons
 *       16 à 100, quatre phases de départ → `ellipse` ; cercles clairsemés (16
 *       points) → `ellipse` ;
 *     · contrôles : carrés, rectangles (1,6:1) et triangles de mêmes tailles,
 *       tremblés de ±0,4 et ±0,75 px → `poly:carre`, `poly:rectangle`,
 *       `poly:triangle` ; losanges (carré tourné de 45°) de demi-côté 18 et 22 px,
 *       tremblés de ±1,5 px → `poly:carre` (garde A24 : le quadrilatère le plus proche
 *       d'un arc) ;
 *     · sous le plancher de taille (rayon 12) : ni cercle ni carré — `null` pour
 *       les deux (QuickShape ignore ce qui fait moins de 15 px de demi-côté) ;
 *     · NON-RÉGRESSION AU BIT au-dessus du plancher (diagonale ≥ 140 px) : sur un
 *       balayage de formes (cercles, carrés, triangles, quadrilatères obliques,
 *       pentagones, étoiles, lignes, arcs), le résultat est IDENTIQUE, points
 *       compris, avec et sans le correctif — il ne peut pas mordre là.
 *  A. L'APP, au geste réel (stylet simulé CDP, maintien du déclencheur) : cercles
 *     de 12, 17, 24 et 40 px, carrés de 17, 24 et 40 px → la forme cristallisée
 *     (`__encre.quickShapeVu()`).
 * Contre-preuve : `sabotageQuickShape.sansCourbureTroisQuatre` (le classifieur
 * d'avant) — les cercles de 16 à 18 px doivent RETOMBER en carré.
 * Témoin : `ENCRE_URL_TEMOIN` (avant A24) — A doit y être ROUGE à 17 px.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-qs-cercle.mjs
 */
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

import { frame, geste, jouer, ouvrir, relacher } from './harnais.mjs'
import { choisirOutil, maintenirPointe } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:qs-cercle — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
/** Le déclencheur (1 000 ms, décision de Reda) × 1,36, la marge des bancs QuickShape. */
const MAINTIEN_MS = 1360

/* ─────────────────────────── les tracés ─────────────────────────── */

let graine = 7
const alea = () => {
  graine = (graine * 16807) % 2147483647
  return graine / 2147483647 - 0.5
}
const cercle = (cx, cy, R, pas, phase, bruit) => {
  const n = Math.max(8, Math.round((2 * Math.PI * R) / pas))
  const o = []
  for (let i = 0; i <= n; i++) {
    const a = phase + (i / n) * 2 * Math.PI
    o.push([cx + Math.cos(a) * R + bruit * alea(), cy + Math.sin(a) * R + bruit * alea(), 0.5])
  }
  return o
}
/** Un polygone fermé, sommets RELATIFS au centre, densifié au pas `pas`. */
const poly = (cx, cy, V, pas, bruit) => {
  const o = []
  for (let k = 0; k < V.length; k++) {
    const a = V[k]
    const b = V[(k + 1) % V.length]
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas))
    for (let i = 0; i < n; i++) {
      const t = i / n
      o.push([cx + a[0] + (b[0] - a[0]) * t + bruit * alea(), cy + a[1] + (b[1] - a[1]) * t + bruit * alea(), 0.5])
    }
  }
  o.push([cx + V[0][0], cy + V[0][1], 0.5])
  return o
}
const carre = (h) => [[-h, -h], [h, -h], [h, h], [-h, h]]
/** Le carré de demi-côté h tourné de 45° : sommets sur les axes, à h·√2. */
const losange = (h) => [[0, -h * Math.SQRT2], [h * Math.SQRT2, 0], [0, h * Math.SQRT2], [-h * Math.SQRT2, 0]]
/** Le libellé d'un tremblement : `bruit · alea()`, alea dans [−0,5 ; 0,5]. */
const amp = (bruit) => `±${String(bruit / 2).replace('.', ',')}`
const rectangle = (h) => [[-1.6 * h, -h], [1.6 * h, -h], [1.6 * h, h], [-1.6 * h, h]]
/** Hauteur 2h : ses deux demi-étendues valent h, au-dessus du plancher de 15 px. */
const triangle = (h) => [[0, -1.2 * h], [h, 0.8 * h], [-h, 0.8 * h]]
const regulier = (R, m, rot = 0) => Array.from({ length: m }, (_, i) => [R * Math.cos(rot + (i / m) * 2 * Math.PI), R * Math.sin(rot + (i / m) * 2 * Math.PI)])
const etoile = (R, r, m) => Array.from({ length: 2 * m }, (_, i) => {
  const a = -Math.PI / 2 + (i / (2 * m)) * 2 * Math.PI
  const q = i % 2 === 0 ? R : r
  return [q * Math.cos(a), q * Math.sin(a)]
})
const ligne = (x0, y0, x1, y1, n, bruit) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n + bruit * alea(), y0 + ((y1 - y0) * i) / n + bruit * alea(), 0.5])
const arc = (R, a0, a1, pas, bruit) => {
  const n = Math.max(8, Math.round((Math.abs(a1 - a0) * R) / pas))
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n
    return [500 + R * Math.cos(a) + bruit * alea(), 400 + R * Math.sin(a) + bruit * alea(), 0.5]
  })
}
const genre = (x) => (x === null ? 'null' : x.kind === 'poly' ? `poly:${x.forme}` : x.kind)

/* ─────────────────────────── N · le classifieur ─────────────────────────── */

async function classifieur(j) {
  const src = fileURLToPath(new URL('../src/quickshape.ts', import.meta.url))
  const r = await build({ entryPoints: [src], bundle: true, format: 'esm', write: false, platform: 'neutral', logLevel: 'silent' })
  const m = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'))
  const qs = m.quickShape
  const sab = m.sabotageQuickShape
  if (sab === undefined) {
    j.cas('N · prémisse · `sabotageQuickShape` exporté', 'présent', 'absent (build d’avant A24)', false)
  }
  const PHASES = [0.1, 0.4, 0.785, 1.2]
  for (const R of [16, 17, 18, 20, 24, 40, 60, 100]) {
    graine = 7 + R
    const rendus = PHASES.map((ph) => genre(qs(cercle(500, 400, R, 1.9, ph, 0.4))))
    j.cas(`N · cercle serré de ${R} px (4 départs) → ellipse`, 'ellipse ×4', rendus.join(' '), rendus.every((x) => x === 'ellipse'))
  }
  for (const R of [17, 24, 40]) {
    graine = 11 + R
    const g = genre(qs(cercle(500, 400, R, (2 * Math.PI * R) / 16, 0.3, 0.4)))
    j.cas(`N · cercle CLAIRSEMÉ (16 points) de ${R} px → ellipse`, 'ellipse', g, g === 'ellipse')
  }
  for (const h of [15, 17, 24, 40, 60]) {
    for (const bruit of [0.8, 1.5]) {
      graine = 3 + h
      const c = genre(qs(poly(500, 400, carre(h), 1.9, bruit)))
      const re = genre(qs(poly(500, 400, rectangle(h), 1.9, bruit)))
      // Le triangle à partir de 17 px seulement : à 15, son tremblement le fait
      // passer sous le plancher de taille (une demi-étendue < 15 px → `null`, avant
      // comme après A24).
      const t = h >= 17 ? genre(qs(poly(500, 400, triangle(h), 1.9, bruit))) : 'poly:triangle'
      j.cas(`N · contrôles de ${h} px, tremblement ${amp(bruit)} px → carré, rectangle${h >= 17 ? ', triangle' : ''}`, `poly:carre · poly:rectangle${h >= 17 ? ' · poly:triangle' : ''}`, `${c} · ${re}${h >= 17 ? ` · ${t}` : ''}`,
        c === 'poly:carre' && re === 'poly:rectangle' && t === 'poly:triangle')
    }
  }
  // Garde A24 : le LOSANGE (carré tourné de 45°) est le quadrilatère dont les
  // côtés, tremblés, ressemblent le plus à un arc — sûr jusqu'à ±1,5 px (sonde de
  // la limite au commentaire de `PART_FLECHE_COURBE_PEU_DE_COINS`).
  for (const h of [18, 22]) {
    graine = 41 + h
    const g = genre(qs(poly(500, 400, losange(h), 1.9, 3)))
    j.cas(`N · losange de demi-côté ${h} px, tremblement ${amp(3)} px → carré`, 'poly:carre', g, g === 'poly:carre')
  }
  graine = 5
  const c12 = genre(qs(cercle(500, 400, 12, 1.9, 0.4, 0.4)))
  const k12 = genre(qs(poly(500, 400, carre(12), 1.9, 0.8)))
  j.cas('N · sous le plancher de taille (12 px) : ni cercle ni carré', 'null · null', `${c12} · ${k12}`, c12 === 'null' && k12 === 'null')

  // NON-RÉGRESSION AU BIT au-dessus du plancher : avec et sans le correctif.
  if (sab !== undefined) {
    const formes = []
    graine = 99
    for (const R of [70, 100, 150, 250]) {
      for (const ph of PHASES) formes.push([`cercle ${R}`, cercle(500, 400, R, 1.9, ph, 0.6)])
      formes.push([`carré ${R}`, poly(500, 400, carre(R * 0.8), 1.9, 1)])
      formes.push([`triangle ${R}`, poly(500, 400, triangle(R), 1.9, 1)])
      formes.push([`quad oblique ${R}`, poly(500, 400, [[-R, -0.6 * R], [0.7 * R, -R], [R, 0.8 * R], [-0.5 * R, 0.5 * R]], 1.9, 1)])
      formes.push([`pentagone ${R}`, poly(500, 400, regulier(R, 5, -Math.PI / 2), 1.9, 1)])
      formes.push([`hexagone ${R}`, poly(500, 400, regulier(R, 6), 1.9, 1)])
      formes.push([`étoile ${R}`, poly(500, 400, etoile(R, R * 0.45, 5), 1.9, 1)])
      formes.push([`arc ${R}`, arc(R, 0, 2.4, 1.9, 0.6)])
      formes.push([`ligne ${R}`, ligne(300, 300, 300 + 2 * R, 340, 60, 0.6)])
    }
    let differentes = []
    const vus = new Set()
    for (const [nom, pts] of formes) {
      const a = JSON.stringify(qs(pts))
      sab.sansCourbureTroisQuatre = true
      const b = JSON.stringify(qs(pts))
      sab.sansCourbureTroisQuatre = false
      vus.add(genre(qs(pts)))
      if (a !== b) differentes.push(nom)
    }
    j.cas(`N · NON-RÉGRESSION au bit au-dessus du plancher (${formes.length} tracés, diagonale ≥ 140 px)`, '0 différence, points compris',
      { differentes, genres: [...vus].sort() }, differentes.length === 0 && vus.size >= 6)
    // CONTRE-PREUVE : le classifieur d'avant.
    sab.sansCourbureTroisQuatre = true
    try {
      const rendus = []
      for (const R of [16, 17]) {
        graine = 7 + R
        for (const ph of PHASES) rendus.push(genre(qs(cercle(500, 400, R, 1.9, ph, 0.4))))
      }
      j.cas('CP · sansCourbureTroisQuatre : les cercles de 16 et 17 px restent des ellipses', 'ellipse ×8', rendus.join(' '), rendus.every((x) => x === 'ellipse'), { contrePreuve: true })
    } finally {
      sab.sansCourbureTroisQuatre = false
    }
  }
}

/* ─────────────────────────── A · l'app ─────────────────────────── */

async function app(j, base, tag) {
  const s = await ouvrir({ base, query: '?seed=1' })
  const { page, cdp } = s
  try {
    await frame(page, 4)
    await choisirOutil(page, 'pinceau')
    const tenir = async (pts) => {
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      const d = pts[pts.length - 1]
      await maintenirPointe(cdp, Math.round(d[0]), Math.round(d[1]), MAINTIEN_MS)
      await frame(page, 2)
      const f = await page.evaluate(() => window.__encre.quickShapeVu())
      await relacher(cdp, Math.round(d[0]), Math.round(d[1]))
      await frame(page, 3)
      return f
    }
    // Une rangée de formes, chacune à sa place (pas de recouvrement).
    let x = 140
    const lus = []
    for (const R of [12, 17, 24, 40]) {
      graine = 21 + R
      const f = await tenir(cercle(x, 300, R, 1.9, 0.4, 0.4))
      lus.push([`cercle ${R}`, f])
      x += 2 * R + 60
    }
    x = 140
    for (const h of [17, 24, 40]) {
      graine = 31 + h
      const f = await tenir(poly(x, 560, carre(h), 1.9, 0.8))
      lus.push([`carré ${h}`, f])
      x += 2 * h + 80
    }
    const attendu = { 'cercle 12': null, 'cercle 17': 'ellipse', 'cercle 24': 'ellipse', 'cercle 40': 'ellipse', 'carré 17': 'poly:carre', 'carré 24': 'poly:carre', 'carré 40': 'poly:carre' }
    for (const [nom, f] of lus) {
      j.cas(`${tag} · A · ${nom} px tracé au stylet et tenu → ${attendu[nom] ?? 'rien (sous le plancher)'}`, String(attendu[nom]), String(f), f === attendu[nom])
    }
  } finally {
    await s.fermer()
  }
}

await jouer('banc:qs-cercle — QuickShape : un petit cercle reste un cercle (A24)', async (j) => {
  await classifieur(j)
  await app(j, URL_TESTE, 'patch')
})
if (URL_TEMOIN !== null) {
  await jouer('banc:qs-cercle — TÉMOIN (doit être ROUGE au cercle de 17 px)', async (j) => {
    await app(j, URL_TEMOIN, 'témoin')
  })
}
