/**
 * BANC DU DÉGRADÉ AU DOCUMENT (tranche G0, `docs/degrade/spec.md` § 8).
 *
 * ⚠️ CE QU'IL MESURE, ET OÙ IL LE LIT. G0 ne rend PAS le dégradé : un aplat
 * dégradé se rend UNI à la couleur de son premier arrêt (le rendu est G1a).
 * L'oracle est donc le MODULE PUR (contre une référence f64 ÉCRITE ICI, à part),
 * le DOCUMENT (`__encre.aplat`), le DISQUE (la base relue BRUTE, le `.encre`
 * décodé en Node par un lecteur écrit à part) — et l'écran pour la seule
 * promesse de G0 à l'écran : l'aplat montre `color`, qui suit la peinture.
 * Les réels se comparent AU BIT (`Object.is`, −0 compris), jamais « à peu près ».
 *
 * ═══ LES PHASES ═══
 *  R. `evaluer` contre la référence f64 de ce banc : 4 peintures (3 formes,
 *     3 étendues, 2 espaces, arrêts durs, piste d'opacité) × 10 000 t, écart
 *     ≤ 10⁻⁹ ; `tAuPoint` de même sur 1 000 points par forme.
 *  N. Normalisation : tri stable, bornes, −0, minuscules ; refus NOMMÉS (13
 *     arrêts, repère singulier, couleur illisible, forme inconnue).
 *  D. Au document : pose (un pas), ⌘Z → uni à la couleur d'avant, ⇧⌘Z → le
 *     dégradé au bit ; l'écran suit `color`.
 *  P. IndexedDB : l'enregistrement porte la peinture au bit, le rechargement la
 *     rend au bit ; une peinture CORROMPUE est nommée et l'aplat GARDÉ uni ; un
 *     genre de peinture INCONNU est préservé « version plus récente ».
 *  E. `.encre` : la peinture au manifeste au bit, réimport au bit ; corrompue →
 *     avertissement nommé, aplat gardé uni ; genre inconnu → refus « version
 *     plus récente », document intact.
 *  H. Corpus SANS dégradé (`ENCRE_URL_TEMOIN`, l'arbre d'avant) : `?seed=8000`
 *     et un aplat uni — `.encre` à l'octet, écran au pixel.
 *
 * CONTRE-PREUVES : le sabotage « interpoler en prémultiplié » (`__encre.degrade`)
 * doit faire rougir R ; la comparaison au bit doit voir un ulp sur le repère.
 * ROUGE SUR HEAD : le module n'existe pas (crochets absents).
 *
 *   ENCRE_URL=http://localhost:4291/ ENCRE_URL_TEMOIN=http://localhost:4292/ npm run banc:degrade-document
 */

import zlib from 'node:zlib'
import { frame, jouer, ouvrir } from './harnais.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const BASE = 'encre-infinie'
const W = 1280
const H = 800
/** Écart toléré entre `evaluer` et la référence (spec § 8). */
const TOL = 1e-9

/* ─────────────── les peintures d'essai, ANNONCÉES avant toute mesure ─────────────── */

/** Un repère aux réels f64 « durs » (aucun n'est un décimal court) : le disque
 * doit les rendre AU BIT. */
const REPERE_DUR = [Math.PI * 1e3, 1 / 3, -(0.1 + 0.2) * 997, Math.E * 7e2, 12345.678901234567, -9876.54321e-3]

const P1 = {
  genre: 'degrade', forme: 'lineaire', repere: REPERE_DUR, etendue: 'prolonger', espace: 'srgb', role: 'peindre',
  // Un arrêt DUR à 0,5 ; couleur ET opacité changent sur les mêmes segments (le
  // terrain du sabotage prémultiplié).
  couleurs: [{ t: 0, hex: '#FF0000' }, { t: 0.5, hex: '#00ff00' }, { t: 0.5, hex: '#0000ff' }, { t: 1, hex: '#ffffff' }],
  opacites: [{ t: 0, a: 1 }, { t: 0.3, a: 0.2 }, { t: 1, a: 0.8 }],
}
const P2 = {
  genre: 'degrade', forme: 'radial', repere: [400, 0, 0, 400, 10, -20], etendue: 'repeter', espace: 'oklab', role: 'peindre',
  couleurs: [{ t: 0.1, hex: '#2a4bd7' }, { t: 0.9, hex: '#f2d43c' }],
  opacites: [{ t: 0, a: 1 }],
}
/** Douze arrêts par piste (le plafond), positions dans le désordre. */
const P3 = {
  genre: 'degrade', forme: 'angulaire', repere: [120, 35, -35, 120, -5, 7], etendue: 'miroir', espace: 'srgb', role: 'fondu',
  couleurs: Array.from({ length: 12 }, (_, k) => ({ t: ((k * 7) % 12) / 11, hex: '#' + ((k * 0x1f3d5b + 0x204060) & 0xffffff).toString(16).padStart(6, '0') })),
  opacites: Array.from({ length: 12 }, (_, k) => ({ t: ((k * 5) % 12) / 11, a: ((k * 37) % 100) / 100 })),
}
const P4 = {
  genre: 'degrade', forme: 'lineaire', repere: [-250, 60, -60, -250, 3, 4], etendue: 'miroir', espace: 'oklab', role: 'peindre',
  couleurs: [{ t: 0, hex: '#000000' }, { t: 0.4, hex: '#1e90ff' }, { t: 1, hex: '#ffffff' }],
  // Un arrêt DUR sur la piste d'opacité.
  opacites: [{ t: 0, a: 0 }, { t: 0.6, a: 0.5 }, { t: 0.6, a: 1 }, { t: 1, a: 0.25 }],
}

/** L'aplat d'essai (celui de `banc-aplat-document`) : un carré percé. */
const A = {
  anneaux: [0, 0, 300, 0, 300, 200, 0, 200, 100, 50, 200, 50, 200, 150, 100, 150],
  debuts: [0, 4, 8],
  ox: -150,
  oy: -100,
  couleur: '#3a6ea5',
}
/** Un point MONDE dans la bande de l'aplat (hors du trou). */
const DANS_BANDE = [-100, 0]

/* ─────────────── LA RÉFÉRENCE f64, écrite À PART du module ─────────────── */

const ref = (() => {
  const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255)
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
  const enc = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)
  const clamp = (x) => Math.min(1, Math.max(0, x))
  // B. Ottosson, « A perceptual color space for image processing » (2020).
  const versLab = ([r, g, b]) => {
    const [R, G, B] = [lin(r), lin(g), lin(b)]
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
  }
  const depuisLab = ([L, a, b]) => {
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3)
    const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3)
    const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3)
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((c) => enc(clamp(c)))
  }
  /** La piste : maintien aux bouts ; t sur un arrêt DUR prend le second. */
  const piste = (arrets, t, val, mix) => {
    if (!(t >= arrets[0].t)) return val(arrets[0])
    let i = arrets.length - 1
    while (arrets[i].t > t) i--
    if (i === arrets.length - 1) return val(arrets[i])
    const w = (t - arrets[i].t) / (arrets[i + 1].t - arrets[i].t)
    return mix(val(arrets[i]), val(arrets[i + 1]), w)
  }
  const lerp = (x, y, w) => (1 - w) * x + w * y
  const lerp3 = (x, y, w) => x.map((v, k) => lerp(v, y[k], w))
  const etendre = (e, t) => {
    if (e === 'repeter') return ((t % 1) + 1) % 1
    if (e === 'miroir') { const m = ((t % 2) + 2) % 2; return m > 1 ? 2 - m : m }
    return t
  }
  /** La peinture d'essai, triée ici (tri stable du langage) — jamais par le module. */
  const trier = (p) => ({
    ...p,
    couleurs: [...p.couleurs].map((c) => ({ ...c, hex: c.hex.toLowerCase() })).sort((x, y) => x.t - y.t),
    opacites: [...p.opacites].sort((x, y) => x.t - y.t),
  })
  const evaluer = (p0, tb) => {
    const p = trier(p0)
    const t = etendre(p.etendue, tb)
    const a = piste(p.opacites, t, (o) => o.a, lerp)
    const rgb = p.espace === 'oklab'
      ? depuisLab(piste(p.couleurs, t, (c) => versLab(hex(c.hex)), lerp3))
      : piste(p.couleurs, t, (c) => hex(c.hex), lerp3)
    return [...rgb, a]
  }
  /** t au point (x, y) : le repère inversé par CRAMER (x − e, y − f). */
  const tAuPoint = (p, x, y) => {
    const [a, b, c, d, e, f] = p.repere
    const det = a * d - c * b
    const X = x - e
    const Y = y - f
    const u = (X * d - c * Y) / det
    const v = (a * Y - b * X) / det
    if (p.forme === 'lineaire') return u
    if (p.forme === 'radial') return Math.sqrt(u * u + v * v)
    const th = Math.atan2(v, u) / (2 * Math.PI)
    return th < 0 ? th + 1 : th
  }
  return { evaluer, tAuPoint }
})()

/** 10 000 positions de -0,5 à 2,5, plus chaque arrêt pile (où l'arrêt dur se juge). */
function positions(p) {
  const ts = Array.from({ length: 10000 }, (_, k) => -0.5 + (3 * k) / 9999)
  for (const s of [...p.couleurs, ...p.opacites]) ts.push(s.t, s.t + 1, s.t - 1)
  return ts
}

/** Générateur déterministe (LCG) : les mêmes points à chaque exécution. */
function lcg(seed) {
  let x = seed >>> 0
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32)
}

/* ─────────────────────────────── outillage ─────────────────────────────── */

const api = (page, nom, entree = {}) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
const aplat = (page, id) => page.evaluate((i) => window.__encre.aplat(i), id)
const recharger = async (page) => {
  await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
  await frame(page, 6)
}
const flush = (page) => page.evaluate(() => window.__encre.flushEcritures())

/** Égalité AU BIT de deux valeurs JSON-like : chaque réel par `Object.is`. */
function memeBit(x, y) {
  if (typeof x === 'number' || typeof y === 'number') return Object.is(x, y)
  if (Array.isArray(x)) return Array.isArray(y) && x.length === y.length && x.every((v, i) => memeBit(v, y[i]))
  if (x !== null && typeof x === 'object') {
    if (y === null || typeof y !== 'object') return false
    const kx = Object.keys(x).sort()
    const ky = Object.keys(y).sort()
    return memeBit(kx, ky) && kx.every((k) => memeBit(x[k], y[k]))
  }
  return x === y
}

/** La peinture ATTENDUE après normalisation, construite ICI (pas par le module). */
const attendue = (p) => ({
  genre: 'degrade', forme: p.forme, repere: p.repere.map((x) => (x === 0 ? 0 : x)), etendue: p.etendue, espace: p.espace, role: p.role,
  couleurs: [...p.couleurs].map((c) => ({ t: c.t, hex: c.hex.toLowerCase() })).sort((x, y) => x.t - y.t),
  opacites: [...p.opacites].map((o) => ({ t: o.t, a: o.a })).sort((x, y) => x.t - y.t),
})

/** Couleur moyenne d'un carré 4 × 4 centré sur un point MONDE, en [r, g, b]. */
async function couleurEn(page, [wx, wy]) {
  await frame(page, 4)
  await page.waitForTimeout(400) // un fondu éventuel court sur des ms RÉELLES (leçon n°41)
  await frame(page, 4)
  const [x, y] = await page.evaluate(([a, b]) => [window.__encre.camera.worldToScreenX(a, b), window.__encre.camera.worldToScreenY(a, b)], [wx, wy])
  const buf = await page.screenshot({ type: 'png', clip: { x: Math.round(x) - 2, y: Math.round(y) - 2, width: 4, height: 4 } })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    const m = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) m[c] += d[i + c]
    return m.map((v) => Math.round(v / (d.length / 4)))
  }, buf.toString('base64'))
}
const rgbDe = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
const procheDe = (lu, h) => lu.every((v, k) => Math.abs(v - rgbDe(h)[k]) <= 2)

/** L'enregistrement BRUT d'un objet de la base (ouverte sans numéro, refermée). */
const lireRec = (page, id) =>
  page.evaluate(async ([n, i]) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open(n); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
    try {
      return await new Promise((res, rej) => {
        const tx = db.transaction('strokes', 'readonly')
        const q = tx.objectStore('strokes').get(i)
        tx.oncomplete = () => res(q.result === undefined ? null : { peinture: q.result.peinture ?? null, color: q.result.color, forme: q.result.forme })
        tx.onerror = () => rej(tx.error)
      })
    } finally {
      db.close()
    }
  }, [BASE, id])

/** Réécrit la PEINTURE d'un enregistrement de la base (comme un disque abîmé ou un build futur). */
const ecrirePeinture = (page, id, peinture) =>
  page.evaluate(async ([n, i, p]) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open(n); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
    try {
      await new Promise((res, rej) => {
        const tx = db.transaction('strokes', 'readwrite')
        const st = tx.objectStore('strokes')
        const q = st.get(i)
        q.onsuccess = () => st.put({ ...q.result, peinture: p })
        tx.oncomplete = () => res()
        tx.onerror = () => rej(tx.error)
      })
    } finally {
      db.close()
    }
  }, [BASE, id, peinture])

/* ────────────── le lecteur `.encre` ÉCRIT À PART (jamais `lireEncre`) ────────────── */

function decoderEncre(b64) {
  const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
  const len = brut.readUInt32LE(8)
  return { manifeste: JSON.parse(brut.subarray(12, 12 + len).toString('utf8')), region: brut.subarray(12 + len) }
}
function reecrireEncre(b64, muter) {
  const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
  const len = brut.readUInt32LE(8)
  const m = JSON.parse(brut.subarray(12, 12 + len).toString('utf8'))
  muter(m)
  let json = Buffer.from(JSON.stringify(m), 'utf8')
  json = Buffer.concat([json, Buffer.alloc((4 - ((12 + json.length) % 4)) % 4, 0x20)])
  const tete = Buffer.alloc(12)
  tete.write('ENCREDOC', 0, 'latin1')
  tete.writeUInt32LE(json.length, 8)
  return zlib.gzipSync(Buffer.concat([tete, json, brut.subarray(12 + len)])).toString('base64')
}
const exporterB64 = async (page) => {
  await page.evaluate(() => window.__encre.encreExporter(false))
  return page.evaluate(() => window.__encre.encreOctets())
}
const importerB64 = (page, b64) => page.evaluate((b) => window.__encre.encreImporter(b), b64)
const empreinte = (page) => page.evaluate(() => window.__encre.galerieDoc().empreinte)
const aplatsVivants = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'aplat').map((s) => s.id))

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU DÉGRADÉ AU DOCUMENT (G0)', async (j) => {
  // Contre-preuve : la comparaison au bit voit UN ulp sur le repère.
  const unUlp = (() => { const f = new Float64Array(REPERE_DUR); new BigUint64Array(f.buffer)[4]++; return Array.from(f) })()
  j.cas('contre-preuve · un repère décalé d’UN ulp passe la comparaison au bit', 'la comparaison le voit',
    `au bit : ${memeBit(REPERE_DUR, unUlp)}`, memeBit(REPERE_DUR, unUlp), { contrePreuve: true })

  /* ═════════════════ SESSION 1 — profil neuf, persistance ALLUMÉE ═════════════════ */
  session: {
    const { page, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const crochets = await page.evaluate(() => typeof window.__encre.poserDegrade === 'function' && typeof window.__encre.degrade === 'object')
      j.cas('prémisse · le module du dégradé et son crochet existent (`__encre.degrade`, `__encre.poserDegrade`)',
        'présents', crochets ? 'présents' : 'ABSENTS — le module n’existe pas', crochets)
      if (!crochets) break session

      /* ── R. evaluer contre la référence f64 ── */
      const ecartMax = async (p) => {
        const ts = positions(p)
        const r = await page.evaluate(([b, t]) => window.__encre.degrade.evaluer(b, t), [p, ts])
        if (!r.ok) return { max: Infinity, ou: r.raison }
        let max = 0
        let ou = null
        r.valeurs.forEach((v, i) => {
          const e = ref.evaluer(p, ts[i])
          for (let k = 0; k < 4; k++) {
            const d = Math.abs(v[k] - e[k])
            if (!(d <= max)) { max = d; ou = `t=${ts[i]} canal ${k} : ${v[k]} au lieu de ${e[k]}` }
          }
        })
        return { max, ou, n: ts.length }
      }
      for (const [nom, p] of [['P1 linéaire sRGB prolonger, arrêt dur', P1], ['P2 radial OKLab répéter', P2],
        ['P3 angulaire sRGB miroir, 12 + 12 arrêts en désordre', P3], ['P4 linéaire OKLab miroir, arrêt dur d’opacité', P4]]) {
        const e = await ecartMax(p)
        j.cas(`R · evaluer ≡ référence f64 · ${nom}`, `${e.n ?? 10000}+ positions · écart ≤ ${TOL}`,
          `écart max ${e.max}${e.max > TOL ? ` (${e.ou})` : ''}`, e.max <= TOL)
      }
      // CONTRE-PREUVE : interpoler en PRÉMULTIPLIÉ doit être vu sur P1.
      await page.evaluate(() => window.__encre.degrade.sabotagePremultiplie(true))
      const sab = await ecartMax(P1)
      await page.evaluate(() => window.__encre.degrade.sabotagePremultiplie(false))
      j.cas('contre-preuve · sabotage « interpoler en prémultiplié » : P1 ≡ référence', `écart ≤ ${TOL}`,
        `écart max ${sab.max.toFixed(4)}`, sab.max <= TOL, { contrePreuve: true })
      for (const p of [P1, P2, P3, P4]) {
        const alea = lcg(0x9e3779b9)
        const pts = Array.from({ length: 2000 }, () => (alea() - 0.5) * 4000)
        const r = await page.evaluate(([b, q]) => window.__encre.degrade.tAuPoint(b, q), [p, pts])
        let max = 0
        if (r.ok) for (let i = 0; i < r.valeurs.length; i++) max = Math.max(max, Math.abs(r.valeurs[i] - ref.tAuPoint(p, pts[2 * i], pts[2 * i + 1])))
        j.cas(`R · tAuPoint ≡ référence (repère inversé par Cramer) · ${p.forme}`, `1 000 points · écart ≤ ${TOL}`,
          r.ok ? `écart max ${max}` : `refus ${r.raison}`, r.ok && max <= TOL)
      }

      /* ── N. normalisation ── */
      const norm = (b) => page.evaluate((x) => window.__encre.degrade.normaliser(x), b)
      const nA = await norm({ ...P1, couleurs: [{ t: 0.7, hex: '#AABBCC' }, { t: 0.2, hex: '#000001' }, { t: 0.2, hex: '#000002' }, { t: -0.5, hex: '#000003' }], opacites: [{ t: 1.5, a: -2 }, { t: -0, a: 0.5 }], repere: [1, 0, -0, 1, -0, 0] })
      const okA = nA.ok && memeBit(nA.peinture.couleurs, [{ t: 0, hex: '#000003' }, { t: 0.2, hex: '#000001' }, { t: 0.2, hex: '#000002' }, { t: 0.7, hex: '#aabbcc' }]) &&
        memeBit(nA.peinture.opacites, [{ t: 0, a: 0.5 }, { t: 1, a: 0 }]) && memeBit(nA.peinture.repere, [1, 0, 0, 1, 0, 0])
      j.cas('N · tri STABLE (arrêt dur gardé dans son ordre), t et a bornés à [0, 1], −0 → 0, hex en minuscules',
        'arrêts triés et bornés, repère sans −0', JSON.stringify(nA.ok ? { c: nA.peinture.couleurs, o: nA.peinture.opacites, r: nA.peinture.repere.map((x) => (Object.is(x, -0) ? '-0' : x)) } : nA), okA)
      const refus = [
        ['13 arrêts de couleur', { ...P1, couleurs: Array.from({ length: 13 }, (_, k) => ({ t: k / 12, hex: '#123456' })) }, /13 arrêts de couleur — 12 au plus/],
        ['13 arrêts d’opacité', { ...P1, opacites: Array.from({ length: 13 }, (_, k) => ({ t: k / 12, a: 1 })) }, /13 arrêts d’opacité — 12 au plus/],
        ['repère singulier', { ...P1, repere: [1, 2, 2, 4, 0, 0] }, /singulier/],
        ['repère non fini', { ...P1, repere: [1, 0, 0, 1, Number.NaN, 0] }, /repère illisible/],
        ['couleur illisible', { ...P1, couleurs: [{ t: 0, hex: 'red' }, { t: 1, hex: '#ffffff' }] }, /couleur d’arrêt illisible/],
        ['un seul arrêt de couleur', { ...P1, couleurs: [{ t: 0, hex: '#ffffff' }] }, /au moins 2/],
        ['forme inconnue', { ...P1, forme: 'losange' }, /forme « losange » inconnue/],
      ]
      for (const [nom, b, motif] of refus) {
        const n = await norm(b)
        j.cas(`N · refus NOMMÉ : ${nom}`, `refus ${motif}`, n.ok ? 'ACCEPTÉ' : n.raison, !n.ok && motif.test(n.raison))
      }
      // VERSION PLUS RÉCENTE ou CASSE (garde G0) : une valeur BIEN TYPÉE hors du
      // vocabulaire, trop d'arrêts, une clef de plus = `inconnu` (le lecteur la
      // préserve) ; un mauvais type, un non-fini, un repère singulier = casse.
      const classes = [
        ['étendue « spirale » (chaîne hors vocabulaire)', { ...P1, etendue: 'spirale' }, true],
        ['forme « conique »', { ...P1, forme: 'conique' }, true],
        ['13 arrêts de couleur', { ...P1, couleurs: Array.from({ length: 13 }, (_, k) => ({ t: k / 12, hex: '#123456' })) }, true],
        ['une clef de plus sur le dégradé', { ...P1, interpolationHue: 'longer' }, true],
        ['une clef de plus sur un arrêt', { ...P1, couleurs: [{ t: 0, hex: '#000000', milieu: 0.3 }, { t: 1, hex: '#ffffff' }] }, true],
        ['forme numérique (mauvais type)', { ...P1, forme: 5 }, false],
        ['repère singulier', { ...P1, repere: [1, 2, 2, 4, 0, 0] }, false],
        ['couleur illisible', { ...P1, couleurs: [{ t: 0, hex: 'red' }, { t: 1, hex: '#ffffff' }] }, false],
      ]
      for (const [nom, b, futur] of classes) {
        const n = await norm(b)
        j.cas(`N · ${nom} → ${futur ? 'VERSION PLUS RÉCENTE (inconnu)' : 'CASSE (gardé uni)'}`, `refus · inconnu ${futur}`,
          n.ok ? 'ACCEPTÉ' : `inconnu ${n.inconnu} · ${n.raison}`, !n.ok && n.inconnu === futur)
      }
      const gele = await page.evaluate((b) => {
        const n = window.__encre.degrade.normaliser(b)
        if (!n.ok) return null
        const p = n.peinture
        return Object.isFrozen(p) && Object.isFrozen(p.repere) && Object.isFrozen(p.couleurs) && Object.isFrozen(p.opacites) &&
          p.couleurs.every((c) => Object.isFrozen(c)) && p.opacites.every((o) => Object.isFrozen(o))
      }, P1)
      j.cas('N · la peinture normalisée est GELÉE en profondeur (repère, pistes, chaque arrêt)', 'gelée', String(gele), gele === true)

      /* ── D. au document : pose, ⌘Z, ⇧⌘Z ── */
      const pose = await page.evaluate((o) => window.__encre.poserAplat(o), A)
      if (!pose.ok) throw new Error(`aplat refusé : ${pose.raison}`)
      const id = pose.id
      const uniAvant = await couleurEn(page, DANS_BANDE)
      j.cas('prémisse · l’aplat uni est à l’écran, à sa couleur', `${A.couleur} à ±2`, uniAvant.join(','), procheDe(uniAvant, A.couleur))
      const pd = await page.evaluate(([i, p]) => window.__encre.poserDegrade(i, p), [id, P1])
      const a1 = await aplat(page, id)
      const vu1 = await couleurEn(page, DANS_BANDE)
      j.cas('D · poserDegrade : la peinture au document est la normalisée, AU BIT ; color = le premier arrêt ; l’écran le montre (uni, G0)',
        'ok · peinture ≡ attendue · color #ff0000 · écran #ff0000',
        `${JSON.stringify(pd)} · peinture ${memeBit(a1?.peinture, attendue(P1)) ? '≡' : 'DIFFÉRENTE'} · color ${a1?.color} · écran ${vu1.join(',')}`,
        pd.ok === true && memeBit(a1.peinture, attendue(P1)) && a1.color === '#ff0000' && procheDe(vu1, '#ff0000'))
      const annule = await api(page, 'historique.annuler')
      const a2 = await aplat(page, id)
      const vu2 = await couleurEn(page, DANS_BANDE)
      j.cas('D · ⌘Z (UN pas) : l’aplat redevient UNI à sa couleur d’avant, et l’écran aussi',
        `peinture unie · color ${A.couleur} · écran ${A.couleur}`,
        `annuler ${annule?.ok} · peinture ${JSON.stringify(a2?.peinture)} · color ${a2?.color} · écran ${vu2.join(',')} · vivant ${a2?.deleted === false}`,
        annule?.ok === true && memeBit(a2.peinture, { genre: 'unie' }) && a2.color === A.couleur && a2.deleted === false && procheDe(vu2, A.couleur))
      const retabli = await api(page, 'historique.retablir')
      const a3 = await aplat(page, id)
      const vu3 = await couleurEn(page, DANS_BANDE)
      j.cas('D · ⇧⌘Z : le dégradé revient AU BIT, l’écran le suit',
        'peinture ≡ attendue · color #ff0000', `rétablir ${retabli?.ok} · peinture ${memeBit(a3?.peinture, attendue(P1)) ? '≡' : 'DIFFÉRENTE'} · color ${a3?.color} · écran ${vu3.join(',')}`,
        retabli?.ok === true && memeBit(a3.peinture, attendue(P1)) && a3.color === '#ff0000' && procheDe(vu3, '#ff0000'))
      const refusPose = await page.evaluate(([i, p]) => window.__encre.poserDegrade(i, { ...p, repere: [0, 0, 0, 0, 0, 0] }), [id, P1])
      const a4 = await aplat(page, id)
      j.cas('D · une peinture invalide est REFUSÉE nommément à la pose, rien ne bouge',
        'refus « singulier » · peinture inchangée', `${JSON.stringify(refusPose)} · ${memeBit(a4?.peinture, attendue(P1)) ? 'inchangée' : 'CHANGÉE'}`,
        refusPose.ok === false && /singulier/.test(refusPose.raison) && memeBit(a4.peinture, attendue(P1)))

      /* ── P. IndexedDB ── */
      await flush(page)
      const rec = await lireRec(page, id)
      j.cas('P · l’enregistrement de la base porte la peinture AU BIT (repère f64 compris) et la couleur du premier arrêt',
        'forme aplat · peinture ≡ · color #ff0000', rec === null ? 'absent' : `forme ${rec.forme} · peinture ${memeBit(rec.peinture, attendue(P1)) ? '≡' : JSON.stringify(rec.peinture)} · color ${rec.color}`,
        rec !== null && rec.forme === 'aplat' && memeBit(rec.peinture, attendue(P1)) && rec.color === '#ff0000')
      await recharger(page)
      let ids = await aplatsVivants(page)
      const aR = ids.length === 1 ? await aplat(page, ids[0]) : null
      const ecR = await page.evaluate(() => window.__encre.ecriture())
      j.cas('P · rechargé : la peinture revient AU BIT, aucune peinture illisible comptée',
        '1 aplat · peinture ≡ · peinturesIllisibles 0', `${ids.length} aplat(s) · peinture ${memeBit(aR?.peinture, attendue(P1)) ? '≡' : JSON.stringify(aR?.peinture)} · illisibles ${ecR.peinturesIllisibles}`,
        aR !== null && memeBit(aR.peinture, attendue(P1)) && aR.color === '#ff0000' && ecR.peinturesIllisibles === 0)

      /* ── E. `.encre` (avant de corrompre la base : il sert ensuite à la réparer) ── */
      const b64 = await exporterB64(page)
      const f = decoderEncre(b64)
      const aF = f.manifeste.strokes.find((s) => s.forme === 'aplat') ?? null
      j.cas('E · export `.encre` : la peinture au manifeste AU BIT (repère f64 à travers JSON)',
        'aplat au manifeste · peinture ≡', aF === null ? 'aplat absent' : `peinture ${memeBit(aF.peinture, attendue(P1)) ? '≡' : JSON.stringify(aF.peinture)}`,
        aF !== null && memeBit(aF.peinture, attendue(P1)))
      const empAvant = await empreinte(page)
      const reimp = await importerB64(page, b64)
      ids = await aplatsVivants(page)
      const aE = ids.length === 1 ? await aplat(page, ids[0]) : null
      j.cas('E · réimport : la peinture revient AU BIT, sans avertissement', 'ok · peinture ≡ · 0 avertissement',
        `ok ${reimp?.ok} · peinture ${memeBit(aE?.peinture, attendue(P1)) ? '≡' : JSON.stringify(aE?.peinture)} · avertissements ${JSON.stringify(reimp?.avertissements)}`,
        reimp?.ok === true && memeBit(aE?.peinture, attendue(P1)) && reimp.avertissements.length === 0)
      const b64Corrompu = reecrireEncre(b64, (m) => { m.strokes.find((s) => s.forme === 'aplat').peinture.repere = [1, 2, 2, 4, 0, 0] })
      const impC = await importerB64(page, b64Corrompu)
      ids = await aplatsVivants(page)
      const aC = ids.length === 1 ? await aplat(page, ids[0]) : null
      j.cas('E · `.encre` à peinture CORROMPUE (repère singulier) : importé, avertissement NOMMÉ, aplat GARDÉ uni à sa couleur',
        'ok · avertissement « peinture illisible … singulier » · 1 aplat uni #ff0000',
        `ok ${impC?.ok} · ${JSON.stringify(impC?.avertissements)} · ${ids.length} aplat(s) · peinture ${JSON.stringify(aC?.peinture)} · color ${aC?.color}`,
        impC?.ok === true && impC.avertissements.some((a) => /peinture illisible.*singulier/.test(a)) && aC !== null && memeBit(aC.peinture, { genre: 'unie' }) && aC.color === '#ff0000')
      await importerB64(page, b64)
      const empSain = await empreinte(page)
      const b64Futur = reecrireEncre(b64, (m) => { m.strokes.find((s) => s.forme === 'aplat').peinture = { genre: 'motif-futur' } })
      const impF = await importerB64(page, b64Futur)
      ids = await aplatsVivants(page)
      const aFu = ids.length === 1 ? await aplat(page, ids[0]) : null
      j.cas('E · `.encre` à peinture de genre INCONNU : REFUSÉ « version plus récente », document intact',
        'refus cause version · même empreinte · le dégradé toujours là',
        `ok ${impF?.ok} · cause ${impF?.cause} · « ${String(impF?.refus).slice(0, 80)}… » · empreinte ${(await empreinte(page)) === empSain ? 'intacte' : 'CHANGÉE'}`,
        impF?.ok === false && impF.cause === 'version' && /version plus récente/.test(impF.refus ?? '') &&
          (await empreinte(page)) === empSain && memeBit(aFu?.peinture, attendue(P1)) && empSain === empAvant)
      const b64Forme = reecrireEncre(b64, (m) => { m.strokes.find((s) => s.forme === 'aplat').peinture.forme = 'conique' })
      const impForme = await importerB64(page, b64Forme)
      ids = await aplatsVivants(page)
      const aForme = ids.length === 1 ? await aplat(page, ids[0]) : null
      j.cas('E · `.encre` à dégradé de FORME inconnue (version plus récente) : REFUSÉ « version plus récente », document intact (jamais relu uni)',
        'refus cause version · même empreinte · le dégradé toujours là',
        `ok ${impForme?.ok} · cause ${impForme?.cause} · « ${String(impForme?.refus).slice(0, 80)}… » · empreinte ${(await empreinte(page)) === empSain ? 'intacte' : 'CHANGÉE'}`,
        impForme?.ok === false && impForme.cause === 'version' && /version plus récente/.test(impForme.refus ?? '') &&
          (await empreinte(page)) === empSain && memeBit(aForme?.peinture, attendue(P1)))

      /* ── P. une peinture CORROMPUE sur le disque ── */
      await flush(page)
      const idD = ids[0]
      await ecrirePeinture(page, idD, { ...attendue(P1), couleurs: 'abîmé' })
      await recharger(page)
      ids = await aplatsVivants(page)
      const aD = ids.length === 1 ? await aplat(page, ids[0]) : null
      const ecD = await page.evaluate(() => window.__encre.ecriture())
      j.cas('P · peinture CORROMPUE au disque : l’aplat est GARDÉ, uni à sa couleur, la peinture est NOMMÉE (comptée), l’écriture continue',
        '1 aplat uni #ff0000 · peinturesIllisibles 1 · pas de préservation · écriture allumée',
        `${ids.length} aplat(s) · peinture ${JSON.stringify(aD?.peinture)} · color ${aD?.color} · illisibles ${ecD.peinturesIllisibles} · préservation ${ecD.preservation} · enabled ${ecD.enabled}`,
        aD !== null && memeBit(aD.peinture, { genre: 'unie' }) && aD.color === '#ff0000' && ecD.peinturesIllisibles === 1 && ecD.preservation === false && ecD.enabled === true)

      /* ── P. un genre de peinture INCONNU sur le disque ── */
      await flush(page)
      await ecrirePeinture(page, ids[0], { genre: 'motif-futur' })
      await recharger(page)
      await page.waitForTimeout(800)
      const ecF = await page.evaluate(() => ({
        e: window.__encre.ecriture(),
        bandeau: document.getElementById('sans-sauvegarde-texte')?.textContent ?? '',
        aplats: window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'aplat').length,
      }))
      const recF = await lireRec(page, ids[0])
      j.cas('P · genre de peinture INCONNU au disque : PRÉSERVÉ (non chargé, non réécrit), « version plus récente » dit',
        'préservation · 1 objet · genre inconnu vu · écriture coupée · bandeau « Version incompatible » · enregistrement intact',
        `préservation ${ecF.e.preservation} · objets ${ecF.e.objetsPreserves} · inconnu ${ecF.e.genreInconnuVu} · enabled ${ecF.e.enabled} · aplats chargés ${ecF.aplats} · disque ${JSON.stringify(recF?.peinture)} · « ${ecF.bandeau.slice(0, 70)}… »`,
        ecF.e.preservation === true && ecF.e.objetsPreserves === 1 && ecF.e.genreInconnuVu === true && ecF.e.enabled === false &&
          // Le bandeau RÉSUME la cause « version plus récente » (`causeSauvegarde`).
          ecF.aplats === 0 && recF?.peinture?.genre === 'motif-futur' && /Version incompatible · mettez l’application à jour/.test(ecF.bandeau))
      // Le réimport du `.encre` sain est LA sortie de la préservation : la base revient.
      const sortie = await importerB64(page, b64)
      j.cas('P · sortie : le réimport du `.encre` sain rend le dégradé au bit et rallume l’écriture',
        'ok · peinture ≡ · écriture allumée', `ok ${sortie?.ok} · enabled ${(await page.evaluate(() => window.__encre.ecriture())).enabled}`,
        sortie?.ok === true && (await page.evaluate(() => window.__encre.ecriture())).enabled === true &&
          memeBit((await aplat(page, (await aplatsVivants(page))[0]))?.peinture, attendue(P1)))

      /* ── P. une ÉTENDUE inconnue sur le disque (version plus récente) ── */
      await flush(page)
      const idEt = (await aplatsVivants(page))[0]
      await ecrirePeinture(page, idEt, { ...attendue(P1), etendue: 'spirale' })
      await recharger(page)
      await page.waitForTimeout(800)
      const ecE = await page.evaluate(() => ({
        e: window.__encre.ecriture(),
        bandeau: document.getElementById('sans-sauvegarde-texte')?.textContent ?? '',
        aplats: window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'aplat').length,
      }))
      const recE = await lireRec(page, idEt)
      j.cas('P · dégradé à ÉTENDUE inconnue au disque (version plus récente) : PRÉSERVÉ, écriture coupée — jamais gardé uni puis perdu',
        'préservation · 1 objet · genre inconnu vu · écriture coupée · aucun aplat chargé · enregistrement intact (étendue « spirale ») · bandeau « Version incompatible »',
        `préservation ${ecE.e.preservation} · objets ${ecE.e.objetsPreserves} · inconnu ${ecE.e.genreInconnuVu} · enabled ${ecE.e.enabled} · aplats ${ecE.aplats} · illisibles ${ecE.e.peinturesIllisibles} · disque ${recE?.peinture?.etendue} · « ${ecE.bandeau.slice(0, 60)}… »`,
        ecE.e.preservation === true && ecE.e.objetsPreserves === 1 && ecE.e.genreInconnuVu === true && ecE.e.enabled === false &&
          ecE.aplats === 0 && ecE.e.peinturesIllisibles === 0 && recE?.peinture?.etendue === 'spirale' &&
          /Version incompatible · mettez l’application à jour/.test(ecE.bandeau))
      const sortie2 = await importerB64(page, b64)
      j.cas('P · sortie : le réimport du `.encre` sain rend le dégradé et rallume l’écriture', 'ok · écriture allumée',
        `ok ${sortie2?.ok} · enabled ${(await page.evaluate(() => window.__encre.ecriture())).enabled}`,
        sortie2?.ok === true && (await page.evaluate(() => window.__encre.ecriture())).enabled === true)

      /* ── E. l'import d'un `.encre` à peinture corrompue est COMPTÉ (garde G0) ── */
      const avantC = await page.evaluate(() => window.__encre.ecriture().peinturesIllisibles)
      await importerB64(page, b64Corrompu)
      const apresC = await page.evaluate(() => window.__encre.ecriture().peinturesIllisibles)
      await importerB64(page, b64)
      const apresSain = await page.evaluate(() => window.__encre.ecriture().peinturesIllisibles)
      j.cas('E · le remplacement de document COMPTE ses peintures corrompues, et repart de zéro à chaque fichier',
        'sain 0 → corrompu 1 → sain 0', `${avantC} → ${apresC} → ${apresSain}`, avantC === 0 && apresC === 1 && apresSain === 0)

      j.cas('aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════════════ SESSION H — corpus SANS dégradé : témoin ≡ patch, à l'octet ═════════════ */
  if (URL_TEMOIN === null) {
    j.nonJoue('H · témoin ≡ patch sur un document sans dégradé', 'ENCRE_URL_TEMOIN absent')
  } else {
    const lire = async (url, query, avecAplat) => {
      const { page, fermer } = await ouvrir({ base: url, query, w: W, h: H })
      try {
        if (avecAplat) await page.evaluate((o) => window.__encre.poserAplat(o), A)
        await frame(page, 30)
        await page.waitForTimeout(1200) // fondu de naissance : des ms RÉELLES (leçon n°41)
        await frame(page, 10)
        return { b64: await exporterB64(page), capture: await page.screenshot({ type: 'png' }) }
      } finally {
        await fermer()
      }
    }
    const sansDate = (m) => JSON.stringify({ ...m, date: '', build: '' })
    for (const [nom, query, avecAplat] of [['`?seed=8000`', '?seed=8000', false], ['`?seed=1` + un aplat UNI', '?seed=1', true]]) {
      const t = await lire(URL_TEMOIN, query, avecAplat)
      const p = await lire(URL_TESTE, query, avecAplat)
      const ft = decoderEncre(t.b64)
      const fp = decoderEncre(p.b64)
      j.cas(`H · ${nom} : le \`.encre\` du patch est celui du témoin À L’OCTET (manifeste hors date/build, région)`,
        'manifestes égaux · régions égales',
        `manifeste ${sansDate(ft.manifeste) === sansDate(fp.manifeste) ? 'égal' : 'DIFFÉRENT'} · région ${Buffer.compare(ft.region, fp.region) === 0 ? 'égale' : 'DIFFÉRENTE'} (${fp.region.length} o)`,
        sansDate(ft.manifeste) === sansDate(fp.manifeste) && Buffer.compare(ft.region, fp.region) === 0)
      j.cas(`H · ${nom} : l’écran du patch est celui du témoin AU PIXEL`, 'captures identiques',
        `${Buffer.compare(t.capture, p.capture) === 0 ? 'identiques' : 'DIFFÉRENTES'}`, Buffer.compare(t.capture, p.capture) === 0)
    }
  }
})
