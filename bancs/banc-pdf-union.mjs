/**
 * BANC DE L'UNION NON NULLE DES EXPORTS VECTORIELS — « le PDF en lentilles ».
 *
 * Le défaut (constat du 14/10) : un trait de Pinceau exporté en PDF sortait en
 * chaîne de LENTILLES noires séparées de trous blancs, sous Quartz (`sips`)
 * comme sous poppler. Le contour d'un trait est l'UNION de disques et de quads
 * émis comme sous-chemins d'un seul chemin, remplis par la règle NON NULLE
 * (`vectoriel.ts`, en tête) : la condition est que TOUS les sous-chemins
 * tournent dans le même sens. Le disque du PDF tournait à l'envers des quads,
 * et chaque intersection disque ∩ quad comptait +1 −1 = 0, donc papier.
 *
 * ─────────────────────────── POURQUOI CE BANC MANQUAIT ───────────────────────
 *
 * La preuve de la vague 7 portait sur les OCTETS (table `xref`, opérateurs
 * relus par pdf.js) et sur les COORDONNÉES (PDF ≡ SVG) ; elle l'écrivait
 * elle-même : « ce que ça ne prouve pas : les pixels ». B54 a ensuite déclaré
 * le PDF « indemne » en comptant UNE occurrence de rouge dans le flux. Aucun
 * banc n'avait jamais fait PEINDRE un fichier exporté par un lecteur réel.
 *
 * ───────────────────────────────── L'ORACLE ──────────────────────────────────
 *
 * L'image de l'APP (export PNG du même cadre `vue`, `__encre.exportPixel`) dit
 * où est le ruban. Un pixel est INTÉRIEUR si tout son voisinage 5 × 5 est de
 * l'encre dans le PNG (érosion de 2 px : l'anticrénelage des bords n'entre pas
 * dans la mesure). Il est un TROU si le lecteur y rend moins de la moitié de
 * l'écart au papier que le PNG y rend — la moitié, et pas « exactement le
 * papier », pour que le Surligneur (alpha 0,45) et le grain du Fusain restent
 * mesurables. Taux = trous / intérieur, exigé ≤ `SEUIL_TROUS`.
 *
 * Les fichiers sont peints par des lecteurs RÉELS, hors de l'app : Quartz
 * (`sips`, PDF et SVG), poppler (`pdftoppm`, PDF, s'il est installé) et un
 * Chrome séparé qui ouvre le SVG nu. Le décodage des PNG passe par
 * `createImageBitmap` sans conversion d'espace colorimétrique.
 *
 * La STRUCTURE est aussi mesurée, en Node, sans rien emprunter à `src/` : le
 * flux PDF est décompressé, chaque sous-chemin d'un remplissage `f` reçoit son
 * aire signée (polygone de ses points, poignées de Bézier comprises — elles ont
 * le sens du cercle qu'elles approchent), et un chemin MÊLÉ (aires de signes
 * contraires) est compté. Même chose pour le SVG (signe d'un arc = son
 * `sweep-flag`).
 *
 * ─────────────────────────────── LA MATRICE ──────────────────────────────────
 *
 * Six brosses (Pinceau, Stylo, Crayon sec, Fusain, Marqueur, Surligneur) ×
 * douze gestes : gauche→droite, droite→gauche, haut→bas, bas→haut, boucle
 * horaire, boucle anti-horaire, chacun en pression CONSTANTE (rangée du haut)
 * et VARIABLE (rangée du bas). Puis, au Pinceau : zoom profond (×10⁶), vue
 * tournée (30°), sélection RETOURNÉE (miroir horizontal) et sélection TOURNÉE
 * (45°). Une ligne par (scène, lecteur), avec les cellules fautives nommées.
 *
 * ────────────────────────────── CONTRE-PREUVES ───────────────────────────────
 *
 *  ⊘ PDF : le flux réécrit avec ses DISQUES forcés au sens contraire des quads
 *    (le défaut, reconstitué exprès) doit rougir à la structure ET aux pixels.
 *    Sur la base, il est déjà dans cet état ; sur le correctif, le sabotage le
 *    recrée — la contre-preuve tombe dans les deux cas.
 *  ⊘ SVG : les `sweep-flag` des arcs retournés doivent rougir aux pixels.
 *  · NEUTRE de la réécriture : le PDF réécrit SANS sabotage rend la même image
 *    que l'original (sinon la contre-preuve accuserait la réécriture).
 *
 * Headless OBLIGATOIRE ; `ENCRE_URL` obligatoire (le harnais refuse 5173 et
 * 4180). Sorties : `ENCRE_SORTIES` (sinon `bancs/sorties/pdf-union/`).
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'
import { chromium } from 'playwright-core'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, cliquerBarreSelection, recharger, reglerTaille } from './pilote.mjs'

/* ─────────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────────── */

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE) throw new Error('ENCRE_URL obligatoire (servir l’app à part : jamais 5173 ni 4180)')
const SORTIES = process.env.ENCRE_SORTIES ?? fileURLToPath(new URL('./sorties/pdf-union/', import.meta.url))
mkdirSync(SORTIES, { recursive: true })

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const W = 1280
const H = 800
/** Taux de trous admis dans l'intérieur érodé du ruban. Un lecteur fidèle rend
 * 0 ; le défaut en rend des dizaines de pour-cent. */
const SEUIL_TROUS = 0.005
/** Un pixel du PNG est « de l'encre » s'il s'écarte du papier de ce nombre de
 * niveaux sur un canal (le Surligneur à 0,45 sur papier clair en fait ~95). */
const SEUIL_ENCRE = 40
/** Intérieur minimal d'une scène pour que son taux veuille dire quelque chose. */
const INTERIEUR_MIN = 4000

/**
 * Les vingt-quatre cellules : 6 colonnes (le SENS du geste) × 4 rangées
 * (pression constante ou variable × geste LENT ou RAPIDE), en px de viewport.
 *
 * LA VITESSE EST LA VRAIE VARIABLE DU DÉFAUT, mesuré au premier passage : un
 * trou de la règle non nulle naît là où l'enroulement Σ quads − Σ disques
 * s'annule. Un geste LENT (40 événements pour 110 px) pose ses sous-points à
 * ~3 px pour un rayon de 6 à 15 px : chaque pixel est sous 4 à 8 disques et
 * 1 ou 2 quads, l'enroulement reste non nul presque partout et le défaut ne
 * mord qu'aux bords (0,13 % au Pinceau sur la base). Un geste RAPIDE (8
 * événements, ~14 px d'écart à 240 Hz — un coup de poignet) pose ses disques à
 * une distance voisine du rayon : c'est là que naissent les lentilles.
 */
const COLONNES = [260, 420, 580, 740, 900, 1060]
const RANGEES = [
  { y: 230, variable: false, rapide: false, nom: 'p. constante lent' },
  { y: 380, variable: false, rapide: true, nom: 'p. constante rapide' },
  { y: 530, variable: true, rapide: false, nom: 'p. variable lent' },
  { y: 680, variable: true, rapide: true, nom: 'p. variable rapide' },
]
const NOMS_GESTES = ['G→D', 'D→G', 'H→B', 'B→H', 'boucle horaire', 'boucle anti-horaire']
const ZONE = { x0: 170, y0: 150, x1: 1150, y1: 760 }
const NB_TRAITS = COLONNES.length * RANGEES.length
const DEMI_X = 80
const DEMI_Y = 75

/** Pression d'un point à l'avancement u ∈ [0, 1]. */
const pression = (variable, u) => (variable ? 0.15 + 0.85 * Math.sin(Math.PI * u) : 0.7)

function boucle(cx, cy, r, horaire, variable, n) {
  const out = []
  // Un tour et un huitième : la boucle se referme sur elle-même.
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const a = -Math.PI / 2 + (horaire ? 1 : -1) * u * Math.PI * 2.25
    // Y vers le bas : angle croissant = sens HORAIRE à l'écran.
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), pression(variable, u)])
  }
  return out
}

function trace(k, cx, cy, { variable, rapide }) {
  const n = rapide ? 8 : 40
  const p = (pts) => pts.map(([x, y], i) => [x, y, pression(variable, i / (pts.length - 1))])
  switch (k) {
    case 0: return p(segment(cx - 55, cy, cx + 55, cy, n))
    case 1: return p(segment(cx + 55, cy, cx - 55, cy, n))
    case 2: return p(segment(cx, cy - 50, cx, cy + 50, n))
    case 3: return p(segment(cx, cy + 50, cx, cy - 50, n))
    case 4: return boucle(cx, cy, 38, true, variable, rapide ? 14 : 48)
    default: return boucle(cx, cy, 38, false, variable, rapide ? 14 : 48)
  }
}

/* ─────────────────────────────── les lecteurs ─────────────────────────────── */

const aPoppler = (() => {
  try { execFileSync('/usr/bin/env', ['which', 'pdftoppm'], { stdio: 'pipe' }); return true } catch { return false }
})()

function sips(entree, sortie) {
  execFileSync('/usr/bin/sips', ['-s', 'format', 'png', entree, '--out', sortie], { stdio: 'pipe' })
  return readFileSync(sortie)
}

function poppler(entree, prefixe) {
  execFileSync('/usr/bin/env', ['pdftoppm', '-r', '72', '-png', '-singlefile', entree, prefixe], { stdio: 'pipe' })
  return readFileSync(`${prefixe}.png`)
}

/** Le Chrome AUXILIAIRE : il peint le SVG nu et décode les PNG des lecteurs. Un
 * navigateur à part, sans l'app : le SVG y est lu comme par n'importe qui. */
let aux = null
async function auxPage() {
  if (aux !== null) return aux.page
  const nav = await chromium.launch({ executablePath: CHROME, headless: true })
  const ctx = await nav.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  aux = { nav, page: await ctx.newPage() }
  return aux.page
}

async function chromeSvg(texte, sortie) {
  const p = await auxPage()
  await p.setContent(`<html><body style="margin:0;background:#fff">${texte.replace(/^<\?xml[^>]*>/, '')}</body></html>`)
  const png = await p.screenshot({ clip: { x: 0, y: 0, width: W, height: H } })
  writeFileSync(sortie, png)
  return png
}

/** PNG → RGBA brut, sans conversion de couleur (`colorSpaceConversion: 'none'`). */
async function rgba(png) {
  const p = await auxPage()
  const r = await p.evaluate(async (b64) => {
    const bin = atob(b64)
    const u = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    const bmp = await createImageBitmap(new Blob([u], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    const ctx = c.getContext('2d')
    ctx.drawImage(bmp, 0, 0)
    const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000))
    return { w: bmp.width, h: bmp.height, b64: btoa(s) }
  }, png.toString('base64'))
  return { w: r.w, h: r.h, px: Buffer.from(r.b64, 'base64') }
}

/** RGBA brut → PNG (pour REGARDER l'image de l'app à côté des rendus). */
async function versPng(img) {
  const p = await auxPage()
  const b64 = await p.evaluate(async ([w, h, px]) => {
    const bin = atob(px)
    const d = new Uint8ClampedArray(bin.length)
    for (let i = 0; i < bin.length; i++) d[i] = bin.charCodeAt(i)
    const c = new OffscreenCanvas(w, h)
    c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0)
    const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())
    let s = ''
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
    return btoa(s)
  }, [img.w, img.h, img.px.toString('base64')])
  return Buffer.from(b64, 'base64')
}

/* ─────────────────────────────── la mesure ─────────────────────────────── */

const ecartPapier = (px, i, papier) =>
  Math.max(Math.abs(px[i] - papier[0]), Math.abs(px[i + 1] - papier[1]), Math.abs(px[i + 2] - papier[2]))

/**
 * Trous et excès d'un rendu face au PNG de l'app, dans des rectangles en px de
 * viewport (= px de page : cadre `vue`, zoom d'export 1, page à 72 dpi). Le
 * papier de CHAQUE image est lu dans son propre coin de zone — un lecteur qui
 * gère la couleur autrement ne fausse pas la mesure.
 */
function mesurer(app, rendu, rects) {
  const papierDe = (img) => {
    const i = ((ZONE.y0 + 2) * img.w + ZONE.x0 + 2) * 4
    return [img.px[i], img.px[i + 1], img.px[i + 2]]
  }
  const pa = papierDe(app)
  const pr = papierDe(rendu)
  const dA = new Float32Array(W * H)
  for (let y = ZONE.y0 - 3; y < ZONE.y1 + 3; y++) for (let x = ZONE.x0 - 3; x < ZONE.x1 + 3; x++) {
    dA[y * W + x] = ecartPapier(app.px, (y * W + x) * 4, pa)
  }
  return rects.map((r) => {
    let interieur = 0
    let trous = 0
    let papierSur = 0
    let exces = 0
    let bouts = 0
    const exclus = r.exclus ?? []
    for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) {
      let mn = Infinity
      let mx = 0
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const v = dA[(y + dy) * W + x + dx]
        if (v < mn) mn = v
        if (v > mx) mx = v
      }
      const dR = ecartPapier(rendu.px, (y * W + x) * 4, pr)
      if (exclus.some(([ex, ey, er]) => (x - ex) ** 2 + (y - ey) ** 2 <= er * er)) {
        if (mn >= SEUIL_ENCRE && dR < 0.5 * dA[y * W + x]) bouts++
        continue
      }
      if (mn >= SEUIL_ENCRE) {
        interieur++
        if (dR < 0.5 * dA[y * W + x]) trous++
      } else if (mx < 10) {
        papierSur++
        if (dR >= SEUIL_ENCRE) exces++
      }
    }
    return { nom: r.nom, interieur, trous, taux: interieur > 0 ? trous / interieur : 1, papierSur, exces, bouts }
  })
}

/**
 * `bouts` : rayon (px) des zones EXCLUES autour du premier et du dernier point
 * de chaque geste, ou 0. Pour les brosses à embout PLAT seulement : l'app rend
 * leurs bouts CARRÉS et les deux formats vectoriels les écrivent RONDS (le
 * contour n'a que des disques et des quads) — un écart de FORME, préexistant,
 * qui n'a rien à voir avec l'union non nulle. Mesuré à part (`bouts` du
 * résultat, relevé sans verdict) plutôt que confondu avec un trou.
 */
function cellules(bouts = 0) {
  const out = []
  for (const r of RANGEES) COLONNES.forEach((cx, ci) => {
    const t = trace(ci, cx, r.y, r)
    out.push({
      exclus: bouts > 0 ? [[t[0][0], t[0][1], bouts], [t[t.length - 1][0], t[t.length - 1][1], bouts]] : [],
      nom: `${NOMS_GESTES[ci]} ${r.nom}`,
      x0: Math.max(ZONE.x0, cx - DEMI_X), x1: Math.min(ZONE.x1, cx + DEMI_X),
      y0: Math.max(ZONE.y0, r.y - DEMI_Y), y1: Math.min(ZONE.y1, r.y + DEMI_Y),
    })
  })
  return out
}

/* ───────────────────── la structure PDF, lue en Node ───────────────────── */

/** Le fichier en objets, par sa PROPRE table `xref` (offsets en octets). */
function objetsPdf(buf) {
  const s = buf.toString('latin1')
  const sx = Number(/startxref\n(\d+)\n%%EOF/.exec(s)[1])
  const table = s.slice(sx)
  const n = Number(/^xref\n0 (\d+)\n/.exec(table)[1])
  const entrees = table.split('\n').slice(2, 2 + n)
  const offsets = entrees.slice(1).map((l) => Number(l.slice(0, 10)))
  const bornes = [...offsets, sx]
  const objets = offsets.map((o, i) => buf.subarray(o, bornes[i + 1]))
  const trailer = /trailer\n(<<[\s\S]*?>>)\nstartxref/.exec(table)[1]
  return { objets, trailer }
}

/** Le flux de contenu, décompressé (objet 4, cf. `ecrirePdf`). */
function fluxPdf(buf) {
  const { objets } = objetsPdf(buf)
  const o = objets[3]
  const t = o.toString('latin1')
  const m = /\/Length (\d+) \/Filter \/FlateDecode >>\nstream\n/.exec(t)
  if (m === null) throw new Error('objet 4 : flux FlateDecode introuvable')
  const debut = m.index + m[0].length
  return inflateSync(o.subarray(debut, debut + Number(m[1]))).toString('latin1')
}

/** Réécrit le fichier avec un flux NON compressé, table `xref` recalculée. */
function reecrirePdf(buf, contenu) {
  const { objets, trailer } = objetsPdf(buf)
  const morceaux = [Buffer.from('%PDF-1.4\n', 'latin1')]
  let long = morceaux[0].length
  const offsets = []
  objets.forEach((o, i) => {
    const b = i === 3
      ? Buffer.from(`4 0 obj\n<< /Length ${Buffer.byteLength(contenu, 'latin1')} >>\nstream\n${contenu}\nendstream\nendobj\n`, 'latin1')
      : Buffer.from(o)
    offsets.push(long)
    morceaux.push(b)
    long += b.length
  })
  const xref = ['xref', `0 ${objets.length + 1}`, '0000000000 65535 f ', ...offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n `)].join('\n')
  morceaux.push(Buffer.from(`${xref}\ntrailer\n${trailer}\nstartxref\n${long}\n%%EOF\n`, 'latin1'))
  return Buffer.concat(morceaux)
}

/** Instructions du flux : `{ op, args }`, dans l'ordre. */
function instructions(flux) {
  const out = []
  let args = []
  for (const tok of flux.split(/\s+/)) {
    if (tok === '') continue
    if (/^[-+.\d]/.test(tok) || tok.startsWith('/')) args.push(tok)
    else { out.push({ op: tok, args }); args = [] }
  }
  return out
}

const aire = (pts) => {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[(i + 1) % pts.length]
    a += x0 * y1 - x1 * y0
  }
  return a / 2
}

/** Les chemins remplis : pour chacun, ses sous-chemins (indices d'instructions,
 * disque ou non, aire signée). */
function cheminsPdf(ins) {
  const chemins = []
  let sous = []
  let cour = null
  const clore = () => { if (cour !== null) { sous.push(cour); cour = null } }
  ins.forEach((it, k) => {
    const n = it.args.map(Number)
    if (it.op === 'm') { clore(); cour = { de: k, a: k, disque: false, pts: [[n[0], n[1]]] } }
    else if (it.op === 'l' && cour) { cour.a = k; cour.pts.push([n[0], n[1]]) }
    else if (it.op === 'c' && cour) { cour.a = k; cour.disque = true; cour.pts.push([n[0], n[1]], [n[2], n[3]], [n[4], n[5]]) }
    else if (it.op === 'h' && cour) { cour.a = k; clore() }
    else if (it.op === 'f' || it.op === 'f*') {
      clore()
      const s = sous.map((c) => ({ ...c, aire: aire(c.pts) })).filter((c) => Math.abs(c.aire) > 1e-6)
      if (s.length > 0) chemins.push({ sous: s, regle: it.op })
      sous = []
    }
  })
  return chemins
}

function structurePdf(flux) {
  const ch = cheminsPdf(instructions(flux))
  let meles = 0
  let disquesPos = 0
  let disquesNeg = 0
  let quadsPos = 0
  let quadsNeg = 0
  let pairImpair = 0
  for (const c of ch) {
    if (c.regle === 'f*') pairImpair++
    const pos = c.sous.some((s) => s.aire > 0)
    const neg = c.sous.some((s) => s.aire < 0)
    if (pos && neg) meles++
    for (const s of c.sous) {
      if (s.disque) s.aire > 0 ? disquesPos++ : disquesNeg++
      else s.aire > 0 ? quadsPos++ : quadsNeg++
    }
  }
  return { chemins: ch.length, meles, pairImpair, disques: `${disquesPos}+/${disquesNeg}−`, quads: `${quadsPos}+/${quadsNeg}−` }
}

/**
 * LE SABOTAGE : chaque disque est forcé au sens CONTRAIRE de celui des quads de
 * son chemin (le défaut, reconstitué). Un disque déjà contraire est laissé tel
 * quel — sur la base, le sabotage ne change donc rien, et c'est voulu.
 */
function saboterPdf(flux) {
  const ins = instructions(flux)
  const ch = cheminsPdf(ins)
  const remplace = new Map()
  for (const c of ch) {
    const quads = c.sous.filter((s) => !s.disque)
    if (quads.length === 0) continue
    const sensQuads = Math.sign(quads.reduce((a, s) => a + Math.sign(s.aire), 0)) || 1
    for (const s of c.sous) {
      if (!s.disque || Math.sign(s.aire) !== sensQuads) continue
      // Inverser m P0 · c (A B P1) · … · h : partir de Pn, chaque courbe à rebours.
      const seg = ins.slice(s.de, s.a + 1)
      const p0 = seg[0].args
      const courbes = seg.filter((i) => i.op === 'c').map((i) => i.args)
      const fins = [p0, ...courbes.map((a) => a.slice(4, 6))]
      const neuf = [{ op: 'm', args: fins[fins.length - 1] }]
      for (let j = courbes.length - 1; j >= 0; j--) {
        const a = courbes[j]
        neuf.push({ op: 'c', args: [a[2], a[3], a[0], a[1], ...fins[j]] })
      }
      neuf.push({ op: 'h', args: [] })
      remplace.set(s.de, { fin: s.a, neuf })
    }
  }
  const out = []
  for (let k = 0; k < ins.length; k++) {
    const r = remplace.get(k)
    if (r) { out.push(...r.neuf); k = r.fin; continue }
    out.push(ins[k])
  }
  return out.map((i) => [...i.args, i.op].join(' ')).join('\n')
}

/* ───────────────────── la structure SVG, lue en Node ───────────────────── */

function structureSvg(texte) {
  let meles = 0
  let chemins = 0
  let nonNulle = 0
  for (const m of texte.matchAll(/<path [^>]*?fill-rule="([a-z]+)"[^>]*? d="([^"]*)"/g)) {
    chemins++
    if (m[1] === 'nonzero') nonNulle++
    let pos = false
    let neg = false
    for (const sp of m[2].split('Z')) {
      if (sp === '') continue
      const arc = /a[-\d.]+ [-\d.]+ 0 [01] ([01]) /.exec(sp)
      let signe
      if (arc !== null) {
        // Y vers le bas : `sweep-flag = 1` = angles croissants = aire positive.
        signe = arc[1] === '1' ? 1 : -1
      } else {
        const pts = [...sp.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((q) => [Number(q[1]), Number(q[2])])
        const a = aire(pts)
        if (Math.abs(a) < 1e-6) continue
        signe = Math.sign(a)
      }
      if (signe > 0) pos = true
      else neg = true
    }
    if (pos && neg) meles++
  }
  return { chemins, meles, nonNulle }
}

/* ─────────────────────────────── les scènes ─────────────────────────────── */

const BROSSES = [
  { nom: 'Pinceau', outil: 'pinceau', kind: 'paint', taille: 24 },
  { nom: 'Stylo', outil: 'stylo', kind: 'pen', taille: 12 },
  { nom: 'Crayon sec', outil: 'crayon', kind: 'crayon', taille: 14 },
  { nom: 'Fusain', outil: 'fusain', kind: 'fusain', taille: 30 },
  { nom: 'Marqueur', outil: 'marqueur', kind: 'marqueur', taille: 30, plat: true },
  { nom: 'Surligneur', outil: 'surligneur', kind: 'highlight', taille: 30, plat: true },
]

const SCENES = [
  ...BROSSES.map((b) => ({ nom: `${b.nom} · zoom 1`, brosse: b, cellules: true })),
  { nom: 'Pinceau · zoom ×10⁶', brosse: BROSSES[0], zoom: 1e6, cellules: true },
  { nom: 'Pinceau · vue tournée 30°', brosse: BROSSES[0], angle: Math.PI / 6, cellules: true },
  { nom: 'Pinceau · sélection retournée (miroir H)', brosse: BROSSES[0], transfo: 'btn-sel-fliph', cellules: false },
  { nom: 'Pinceau · sélection tournée 45°', brosse: BROSSES[0], transfo: 'btn-sel-rot45', cellules: false },
  { nom: 'Pinceau · coupé par la gomme pixel ronde', brosse: BROSSES[0], gomme: true, cellules: false },
]

/**
 * LA SCÈNE DE LA GOMME (constat de l'agent de la gomme, 14/10) : deux traits de
 * Pinceau horizontaux — pas de 14 et de 23 px — traversés par une gomme PIXEL
 * RONDE de 30 px, qui les DÉCOUPE (matérialisation, aucune bande). À l'écran,
 * les bouts des morceaux sont TRANCHÉS par un plan (`netCut`, tessellate.ts) et
 * l'encoche est du papier. Le contour vectoriel, lui, n'a que des disques et
 * des quads : il ne sait pas trancher. L'encoche se mesure à part (`ENCOCHE`).
 */
// Pas brut de 14 et 23 px : un pas PLUS LARGE que la gomme (le geste rapide du
// reste du banc, 70 px) fait refuser la découpe — « bande plus fine que le pas
// du trait » — et la scène ne mesurerait plus une découpe.
const GOMME_TRAITS = [
  { y: 300, n: 40 },
  { y: 520, n: 24 },
]
const GOMME_X = 700
const GOMME_TAILLE = 30
/** La fenêtre de l'encoche : le diamètre de la gomme moins 2 px de chaque côté,
 * sur la hauteur du ruban. */
const ENCOCHE = GOMME_TRAITS.map((t) => ({ nom: `encoche y=${t.y}`, x0: GOMME_X - 13, x1: GOMME_X + 13, y0: t.y - 10, y1: t.y + 10 }))

/** La géométrie du document : origines et premiers points LOCAUX de chaque
 * trait (le tout premier vaut souvent (0, 0) — il ne bouge pas sous un miroir). */
const signature = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted)
  .map((s) => `${s.originX},${s.originY}:${Array.from(s.points.slice(0, 12)).join(',')}`).join('|'))

const vivants = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && !s.erase).length)

/** Le PNG de l'app sur la ZONE, plein format RGBA (le reste à zéro). */
async function pngApp(page) {
  const r = await page.evaluate(async ([z, w, h]) => {
    const E = window.__encre
    const b = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return { ok: false, taille: null }
    const t = E.exportTaille()
    const px = new Uint8Array(w * h * 4)
    for (let y = z.y0 - 3; y < z.y1 + 3; y++) for (let x = z.x0 - 3; x < z.x1 + 3; x++) {
      const p = E.exportPixel(x, y)
      if (p === null) continue
      px.set(p, (y * w + x) * 4)
    }
    let s = ''
    for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode(...px.subarray(i, i + 0x8000))
    return { ok: true, taille: t, b64: btoa(s) }
  }, [ZONE, W, H])
  return r.ok ? { w: W, h: H, taille: r.taille, px: Buffer.from(r.b64, 'base64') } : null
}

function resume(m, seuil) {
  const tot = m.reduce((a, c) => ({ i: a.i + c.interieur, t: a.t + c.trous, e: a.e + c.exces, p: a.p + c.papierSur, b: a.b + c.bouts }), { i: 0, t: 0, e: 0, p: 0, b: 0 })
  const fautives = m.filter((c) => c.taux > seuil).map((c) => `${c.nom} ${(c.taux * 100).toFixed(1)} %`)
  return { ...tot, taux: tot.i > 0 ? tot.t / tot.i : 1, fautives }
}

const pct = (v) => `${(v * 100).toFixed(2)} %`

await jouer('banc:pdf-union — l’union non nulle des exports vectoriels, peinte par des lecteurs réels', async (j) => {
  const { page, cdp, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
  try {
    j.note(`lecteurs : Quartz (sips) PDF + SVG · Chrome séparé SVG · poppler ${aPoppler ? 'PDF' : 'ABSENT (non joué)'}`)
    if (!aPoppler) j.nonJoue('poppler (pdftoppm)', 'binaire absent — `brew install poppler` pour le second lecteur PDF')
    let premierPdf = null
    let premierSvg = null
    const filtre = process.env.ENCRE_SCENES ? new RegExp(process.env.ENCRE_SCENES) : null
    for (const sc of SCENES) {
      if (filtre !== null && !filtre.test(sc.nom)) continue
      await recharger(page, { query: '?seed=1' })
      // Le trait du semis s'en va par le vrai chemin (⌘A, Suppr) : la scène ne
      // porte que les gestes du banc.
      await choisirOutil(page, 'selection')
      await page.keyboard.press('Meta+a')
      await page.waitForTimeout(150)
      await page.keyboard.press('Delete')
      await page.waitForTimeout(150)
      const kind = await choisirOutil(page, sc.brosse.outil)
      await reglerTaille(page, sc.brosse.taille)
      if (sc.zoom !== undefined) {
        for (let z = 1; z < sc.zoom; z *= 10) {
          await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 450, 10))
          await frame(page, 2)
        }
      }
      if (sc.angle !== undefined) {
        await page.evaluate((a) => { const c = window.__encre.camera; c.setAngle(a); c.dirty = true }, sc.angle)
        await frame(page, 2)
      }
      const vide = await vivants(page)
      const zoom = await page.evaluate(() => window.__encre.camera.zoom)
      let gommeOk = true
      let gommeNote = ''
      if (sc.gomme === true) {
        for (const t of GOMME_TRAITS) {
          await geste(cdp, segment(420, t.y, 980, t.y, t.n, 0.9), { type: 'pen' })
          await page.waitForTimeout(40)
        }
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, GOMME_TAILLE)
        const reglage = await page.evaluate(() => ({ mode: window.__encre.tools.eraserMode, tip: window.__encre.tools.brushParams('eraser').tip }))
        await geste(cdp, segment(GOMME_X, 200, GOMME_X, 620, 30, 0.6), { type: 'pen' })
        await page.waitForTimeout(600)
        await frame(page, 4)
        const b = await page.evaluate(() => ({
          bilan: window.__encre.gomme(),
          bandes: window.__encre.strokes.filter((s) => s.erase && !s.deleted).length,
        }))
        gommeOk = reglage.mode === 'pixel' && reglage.tip === 'round' && b.bilan.materialisee === true && b.bandes === 0
        gommeNote = `, gomme ${reglage.mode}/${reglage.tip} · bilan ${JSON.stringify(b.bilan)} · bandes ${b.bandes}`
        await choisirOutil(page, sc.brosse.outil)
      } else {
        for (const r of RANGEES) for (let ci = 0; ci < COLONNES.length; ci++) {
          await geste(cdp, trace(ci, COLONNES[ci], r.y, r), { type: 'pen' })
          await page.waitForTimeout(40)
        }
      }
      await page.waitForTimeout(300)
      let transfoOk = true
      let transfoNote = ''
      if (sc.transfo !== undefined) {
        const avant = await signature(page)
        await choisirOutil(page, 'selection')
        await page.keyboard.press('Meta+a')
        await page.waitForTimeout(200)
        let par = null
        try { par = await cliquerBarreSelection(page, sc.transfo) } catch (e) { par = null; transfoNote = String(e.message) }
        transfoOk = par !== null
        await page.waitForTimeout(500)
        await choisirOutil(page, sc.brosse.outil)
        await page.waitForTimeout(300)
        const apres = await signature(page)
        transfoNote = `${transfoOk ? `bouton atteint (${par})` : `bouton NON atteint ${transfoNote}`}, géométrie ${apres !== avant ? 'changée' : 'INCHANGÉE'}`
        transfoOk = transfoOk && apres !== avant
      }
      await frame(page, 4)
      const n = await vivants(page)
      // Découpés, les deux traits deviennent au moins quatre morceaux.
      const nAttendu = sc.gomme === true ? n >= 2 * GOMME_TRAITS.length : n === NB_TRAITS
      const premisse = kind === sc.brosse.kind && vide === 0 && nAttendu && transfoOk && gommeOk &&
        (sc.zoom === undefined || zoom > sc.zoom * 0.5)
      j.cas(`${sc.nom} · prémisse`, `outil ${sc.brosse.kind}, 0 trait avant, ${sc.gomme ? `≥ ${2 * GOMME_TRAITS.length} morceaux après, gomme pixel/round matérialisée, 0 bande` : `${NB_TRAITS} après`}${sc.zoom ? `, zoom ≥ ${sc.zoom / 2}` : ''}${sc.transfo ? ', transformation appliquée' : ''}`,
        `outil ${kind}, ${vide} avant, ${n} après, zoom ${zoom.toExponential(2)}${sc.transfo ? `, transformation : ${transfoNote}` : ''}${gommeNote}`, premisse)
      if (!premisse) continue

      const app = await pngApp(page)
      const exp = await page.evaluate(async () => {
        const E = window.__encre
        const p = await E.pdfOctets('vue', true)
        return { pdf: p?.b64 ?? null, svg: E.svgTexte('vue', true) }
      })
      if (app === null || exp.pdf === null || exp.svg === null) {
        j.cas(`${sc.nom} · exports`, 'PNG, PDF et SVG produits', `PNG ${app ? 'oui' : 'NON'} · PDF ${exp.pdf ? 'oui' : 'NON'} · SVG ${exp.svg ? 'oui' : 'NON'}`, false)
        continue
      }
      const base = join(SORTIES, sc.nom.replace(/[^\p{L}\d]+/gu, '-'))
      const pdfBuf = Buffer.from(exp.pdf, 'base64')
      writeFileSync(`${base}.pdf`, pdfBuf)
      writeFileSync(`${base}.svg`, exp.svg)
      writeFileSync(`${base}.app.png`, await versPng(app))
      if (premierPdf === null) { premierPdf = { base, buf: pdfBuf, app, sc }; premierSvg = { base, texte: exp.svg, app, sc } }

      const flux = fluxPdf(pdfBuf)
      const st = structurePdf(flux)
      j.cas(`${sc.nom} · PDF structure — aucun chemin mêlé, règle non nulle`, '0 mêlé, 0 f*',
        `${st.chemins} chemins, ${st.meles} mêlés, ${st.pairImpair} f* · disques ${st.disques} · quads ${st.quads}`, st.meles === 0 && st.pairImpair === 0)
      const ss = structureSvg(exp.svg)
      j.cas(`${sc.nom} · SVG structure — aucun chemin mêlé, nonzero`, `0 mêlé, ${ss.chemins} nonzero`,
        `${ss.chemins} chemins, ${ss.meles} mêlés, ${ss.nonNulle} nonzero`, ss.meles === 0 && ss.nonNulle === ss.chemins && ss.chemins > 0)

      // Zone de bout : le rayon de la brosse et 4 px de marge.
      const rects = sc.cellules ? cellules(sc.brosse.plat ? sc.brosse.taille / 2 + 4 : 0) : [{ nom: 'tout', ...ZONE }]
      const lecteurs = [
        ['PDF · Quartz (sips)', async () => sips(`${base}.pdf`, `${base}.pdf.sips.png`)],
        ...(aPoppler ? [['PDF · poppler', async () => poppler(`${base}.pdf`, `${base}.pdf.poppler`)]] : []),
        ['SVG · Quartz (sips)', async () => sips(`${base}.svg`, `${base}.svg.sips.png`)],
        ['SVG · Chrome', async () => chromeSvg(exp.svg, `${base}.svg.chrome.png`)],
      ]
      for (const [nomL, rendre] of lecteurs) {
        const img = await rgba(await rendre())
        if (img.w !== W || img.h !== H) {
          j.cas(`${sc.nom} · ${nomL} · taille`, `${W}×${H}`, `${img.w}×${img.h}`, false)
          continue
        }
        const r = resume(mesurer(app, img, rects), SEUIL_TROUS)
        j.cas(`${sc.nom} · ${nomL} — trous dans le ruban`, `≤ ${pct(SEUIL_TROUS)} (intérieur ≥ ${INTERIEUR_MIN})`,
          `${pct(r.taux)} (${r.t}/${r.i})${r.fautives.length ? ` · fautives : ${r.fautives.join(' ; ')}` : ''}`,
          r.taux <= SEUIL_TROUS && r.i >= INTERIEUR_MIN)
        if (sc.gomme === true) {
          // L'ENCOCHE : là où le PNG de l'app est du papier franc, le lecteur
          // doit rendre du papier. Dette B58 (registre de la branche de la
          // gomme) : la propriété voulue est écrite, rouge connu tant que les
          // bouts coupés ne sont pas tranchés dans le fichier.
          const enc = resume(mesurer(app, img, ENCOCHE), SEUIL_TROUS)
          const parEncoche = mesurer(app, img, ENCOCHE).map((c) => `${c.nom} ${c.exces}/${c.papierSur}`).join(' · ')
          j.cas(`${sc.nom} · ${nomL} — l'ENCOCHE est du papier`, `encre ≤ 5 % du papier de l'app dans l'encoche (≥ 200 px de papier)`,
            `${pct(enc.p ? enc.e / enc.p : 1)} (${parEncoche})`, enc.p >= 200 && enc.e <= 0.05 * enc.p, { dette: 'B58 — export vectoriel : bouts de découpe non tranchés' })
        }
        // L'encre EN TROP hors du ruban : relevée, sans verdict (ce banc juge les
        // trous ; un excès est un autre défaut, à nommer à part).
        j.note(`${sc.nom} · ${nomL} : encre hors ruban ${r.e} px sur ${r.p} px de papier franc (${pct(r.p ? r.e / r.p : 0)})` +
          (sc.brosse.plat ? ` · bouts carrés de l’app manquants (embout plat écrit rond) : ${r.b} px` : ''))
      }
    }

    /* ───────────── contre-preuves et neutre, sur la première scène ───────────── */
    if (premierPdf !== null) {
      const { base, buf, app } = premierPdf
      const rects = cellules()
      const flux = fluxPdf(buf)
      // NEUTRE : la réécriture seule (flux non compressé, même contenu).
      writeFileSync(`${base}.neutre.pdf`, reecrirePdf(buf, flux))
      const orig = await rgba(readFileSync(`${base}.pdf.sips.png`))
      const neutre = await rgba(sips(`${base}.neutre.pdf`, `${base}.neutre.sips.png`))
      let diff = 0
      for (let i = 0; i < orig.px.length; i += 4) {
        if (Math.max(Math.abs(orig.px[i] - neutre.px[i]), Math.abs(orig.px[i + 1] - neutre.px[i + 1]), Math.abs(orig.px[i + 2] - neutre.px[i + 2])) > 2) diff++
      }
      j.cas('neutre · le PDF RÉÉCRIT sans sabotage rend la même image (Quartz)', '0 pixel à plus de 2 niveaux', `${diff} pixel(s)`, diff === 0)

      const sab = saboterPdf(flux)
      const sabSt = structurePdf(sab)
      j.cas('PDF saboté (disques contre les quads) · structure', 'doit dire « mêlé »', `${sabSt.meles} mêlés · disques ${sabSt.disques} · quads ${sabSt.quads}`, sabSt.meles === 0, { contrePreuve: true })
      writeFileSync(`${base}.sabote.pdf`, reecrirePdf(buf, sab))
      const rs = resume(mesurer(app, await rgba(sips(`${base}.sabote.pdf`, `${base}.sabote.sips.png`)), rects), SEUIL_TROUS)
      j.cas('PDF saboté (disques contre les quads) · pixels Quartz', `doit dépasser ${pct(SEUIL_TROUS)}`, `${pct(rs.taux)} (${rs.t}/${rs.i})`, rs.taux <= SEUIL_TROUS, { contrePreuve: true })
      if (aPoppler) {
        const rp = resume(mesurer(app, await rgba(poppler(`${base}.sabote.pdf`, `${base}.sabote.poppler`)), rects), SEUIL_TROUS)
        j.cas('PDF saboté (disques contre les quads) · pixels poppler', `doit dépasser ${pct(SEUIL_TROUS)}`, `${pct(rp.taux)} (${rp.t}/${rp.i})`, rp.taux <= SEUIL_TROUS, { contrePreuve: true })
      }
    }
    if (premierSvg !== null) {
      const { base, texte, app } = premierSvg
      const sab = texte.replace(/a([-\d.]+) ([-\d.]+) 0 1 1 /g, 'a$1 $2 0 1 0 ')
      const ss = structureSvg(sab)
      j.cas('SVG saboté (sweep-flag retourné) · structure', 'doit dire « mêlé »', `${ss.meles} mêlés`, ss.meles === 0, { contrePreuve: true })
      writeFileSync(`${base}.sabote.svg`, sab)
      const rs = resume(mesurer(app, await rgba(await chromeSvg(sab, `${base}.sabote.svg.chrome.png`)), cellules()), SEUIL_TROUS)
      j.cas('SVG saboté (sweep-flag retourné) · pixels Chrome', `doit dépasser ${pct(SEUIL_TROUS)}`, `${pct(rs.taux)} (${rs.t}/${rs.i})`, rs.taux <= SEUIL_TROUS, { contrePreuve: true })
    }
    j.note(`fichiers et rendus : ${SORTIES}`)
  } finally {
    await fermer()
    if (aux !== null) await aux.nav.close()
  }
})
