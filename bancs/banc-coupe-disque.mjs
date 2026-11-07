/**
 * BANC DE LA COUPE EXACTE, TRANCHE 2 — « les morceaux à région survivent-ils au
 * disque, à la recoupe et à ⌘Z, au bit ? » (`docs/conception-coupe-exacte.md` § 9-2).
 *
 * Le geste est RÉEL (CDP) sous `?coupe=exacte` : un Pinceau 32 horizontal, un lasso
 * qui le coupe, ⇧↓ ×4 ; puis un second lasso qui RECOUPE le morceau déplacé, ⇧↓ ×4.
 * Trois morceaux vivent alors : le dehors (un maillon) et les deux moitiés du dedans
 * (deux maillons chacune, la chaîne partagée).
 *
 * CE QUI EST MESURÉ — sur l'IMAGE EXPORTÉE (`__encre.exporter`, jamais l'écran, n°121)
 * et sur le DOCUMENT (chaînes, ordres, origines ; n°48), jamais sur un rendu seul :
 *  R  chaque coupe : l'encre dans le lasso est arrivée 40 px plus bas, celle du
 *     dehors est restée ; rien perdu, rien laissé, rien GAGNÉ (aucune encre que
 *     l'image d'avant n'explique — l'encre fantôme ; bande de 2 px au bord) ;
 *  Z  ⌘Z rend E1 puis E0 AU BIT, ⌘⇧Z rend E2 AU BIT (document ET image) ;
 *  F  le fichier `.encre` : version 4, chaînes [1, 2, 2] au manifeste ; réimporté,
 *     document et image identiques AU BIT ;
 *  B  la base IndexedDB (navigateur neuf, SANS `?seed=` — la seule persistance
 *     vivante ; le profil de Reda n'est jamais touché) : enregistrements
 *     `forme: 'trait-region'`, chaînes [1, 2, 2], base en v2 ; RECHARGÉE, document et
 *     image identiques AU BIT, et une troisième coupe (chaîne de trois) reste exacte ;
 *  W  les morsures de LARGEUR : un morceau mince (aucun point central visible) se
 *     reprend entier au lasso serré ; une morsure de largeur RECOUPE un morceau ; le
 *     plafond de 8 maillons refuse la neuvième coupe en le disant ;
 *  M  la migration à l'identique : un document SANS coupe sort en `.encre` v1 sans clef
 *     `region`, et sa base reste en v1 sans `forme`.
 * CONTRE-PREUVES : le même fichier SANS ses chaînes (manifeste réécrit, v3) DOIT
 * différer de E2 (chaque morceau y montre son trait entier) ; la mesure R relue sur
 * une image décalée d'un pixel DOIT voir une perte.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT npm run banc:coupe-disque
 */
import fs from 'node:fs'
import path from 'node:path'
import { deflateSync, gunzipSync, gzipSync } from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, reglerTaille } from './pilote.mjs'

process.env.ENCRE_HEADED = '0'
if (process.env.ENCRE_URL === undefined) throw new Error('ENCRE_URL requis (un Vite de banc à part, jamais 5173/4180)')

const FEN = [250, 230, 1050, 460]
const BANDE = 2
const CHUTE = 0.5
const DY = 40
let nEcarts = 0
const L1 = [[520, 250], [1000, 250], [1000, 350], [520, 350]]
const L2 = [[720, 300], [1000, 300], [1000, 400], [720, 400]]
const L3 = [[850, 340], [1000, 340], [1000, 430], [850, 430]]

/* ───────────────────────────── l'instrument ───────────────────────────── */

const dodo = async (page, ms = 400) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** L'image EXPORTÉE de la vue, fenêtre FEN, en RGB (base64 → Buffer). */
async function empreinte(page) {
  const b64 = await page.evaluate(async (f) => {
    const E = window.__encre
    const b = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return null
    const w = f[2] - f[0] + 1
    const h = f[3] - f[1] + 1
    const o = new Uint8Array(w * h * 3)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = E.exportPixel(f[0] + x, f[1] + y) ?? [0, 0, 0, 0]
      const i = (y * w + x) * 3
      o[i] = p[0]; o[i + 1] = p[1]; o[i + 2] = p[2]
    }
    let s = ''
    for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000))
    return btoa(s)
  }, FEN)
  if (b64 === null) throw new Error('export refusé')
  return { w: FEN[2] - FEN[0] + 1, h: FEN[3] - FEN[1] + 1, px: Buffer.from(b64, 'base64') }
}

/** L'empreinte d'une fenêtre donnée (même instrument qu'`empreinte`). */
async function empreinteFen(page, F) {
  const b64 = await page.evaluate(async (f) => {
    const E = window.__encre
    const b = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return null
    const w = f[2] - f[0] + 1
    const h = f[3] - f[1] + 1
    const o = new Uint8Array(w * h * 3)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = E.exportPixel(f[0] + x, f[1] + y) ?? [0, 0, 0, 0]
      const i = (y * w + x) * 3
      o[i] = p[0]; o[i + 1] = p[1]; o[i + 2] = p[2]
    }
    let s = ''
    for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000))
    return btoa(s)
  }, F)
  if (b64 === null) throw new Error('export refusé')
  return { w: F[2] - F[0] + 1, h: F[3] - F[1] + 1, px: Buffer.from(b64, 'base64'), f: F }
}
/** `mesurerRecoupe` sur une fenêtre donnée. */
function mesurerRecoupeFen(avant, apres, papier, dRef, L, dy, F) {
  const sauve = FEN.slice()
  FEN.splice(0, 4, ...F)
  try {
    return mesurerRecoupe(avant, apres, papier, dRef, L, dy)
  } finally {
    FEN.splice(0, 4, ...sauve)
  }
}

/** Pixels différents (au moins un canal) entre deux empreintes : 0 = au bit. */
function ecart(a, b) {
  let n = 0
  for (let i = 0; i < a.px.length; i += 3) {
    if (a.px[i] !== b.px[i] || a.px[i + 1] !== b.px[i + 1] || a.px[i + 2] !== b.px[i + 2]) n++
  }
  if (n > 0 && process.env.DISQUE_DETAIL === '1') {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, m = 0
    const ex = []
    for (let i = 0; i < a.px.length; i += 3) {
      const d = Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2]))
      if (d === 0) continue
      const k = i / 3, x = (k % a.w) + FEN[0], y = Math.floor(k / a.w) + FEN[1]
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); m = Math.max(m, d)
      if (ex.length < 6) ex.push(`(${x},${y}) ${a.px[i]},${a.px[i + 1]},${a.px[i + 2]}→${b.px[i]},${b.px[i + 1]},${b.px[i + 2]}`)
    }
    console.log(`  … écart ${n} px, max ${m}, boîte [${x0},${y0},${x1},${y1}] ; ${ex.join(' ; ')}`)
    if (process.env.DISQUE_PNG) {
      ecrirePng(`${process.env.DISQUE_PNG}/ecart-${++nEcarts}-a.png`, a)
      ecrirePng(`${process.env.DISQUE_PNG}/ecart-${nEcarts}-b.png`, b)
    }
  }
  return n
}

/** Le DOCUMENT : traits vivants par ordre — origine, points, chaîne (longueurs,
 * côtés, empreinte FNV des contours). Deux signatures égales = mêmes morceaux. */
const signature = (page) => page.evaluate(() => {
  const fnv = (f) => {
    let h = 2166136261
    const o = new Uint8Array(f.buffer, f.byteOffset, f.byteLength)
    for (let k = 0; k < o.length; k++) h = Math.imul(h ^ o[k], 16777619)
    return h >>> 0
  }
  return JSON.stringify(window.__encre.strokes
    .filter((s) => !s.deleted)
    .sort((a, b) => a.order - b.order)
    .map((s) => {
      const chaine = []
      for (let m = s.region; m !== undefined; m = m.suite) chaine.push([m.poly.length, m.dedans, fnv(m.poly)])
      return [s.order, s.originX, s.originY, s.points.length, fnv(s.points), chaine]
    }))
})
const chaines = (sig) => JSON.parse(sig).filter((t) => t[5].length > 0).map((t) => t[5].length).sort()

function dansPoly(x, y, poly) {
  let n = 0
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) n++
  }
  return n % 2 === 1
}
function distPoly(x, y, poly) {
  let d = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j]
    const [bx, by] = poly[i]
    const dx = bx - ax, dy = by - ay
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
    d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy))
  }
  return d
}

/**
 * LA RECOUPE, MESURÉE : chaque pixel d'encre de `avant` (hors bande du bord de `L`)
 * doit se retrouver là où son morceau est allé (dans `L` : + `dy`) ; et l'encre de
 * `avant` dans `L` ne doit pas être restée sur place (sauf là où l'encre arrivée la
 * recouvre). `perdus` = encre absente à destination ; `laisses` = encre restée.
 */
function mesurerRecoupe(avant, apres, papier, dRef, L, dy) {
  const noir = (img, x, y) => {
    const X = x - FEN[0], Y = y - FEN[1]
    if (X < 0 || Y < 0 || X >= img.w || Y >= img.h) return 0
    const i = (Y * img.w + X) * 3
    return Math.max(Math.abs(img.px[i] - papier[0]), Math.abs(img.px[i + 1] - papier[1]), Math.abs(img.px[i + 2] - papier[2])) / dRef
  }
  let perdus = 0, laisses = 0, gagnes = 0, encre = 0
  for (let y = FEN[1]; y <= FEN[3]; y++) for (let x = FEN[0]; x <= FEN[2]; x++) {
    // GAGNÉS : une encre de `apres` qu'aucune encre de `avant` n'explique — restée
    // (hors de `L`) ou arrivée (de `L`, `dy` plus haut). C'est l'encre FANTÔME d'un
    // morceau qui montrerait son trait entier (mesuré : encadrements entrelacés).
    if (noir(apres, x, y) > CHUTE && distPoly(x + 0.5, y + 0.5, L) > BANDE && distPoly(x + 0.5, y - dy + 0.5, L) > BANDE) {
      const reste = !dansPoly(x + 0.5, y + 0.5, L) && noir(avant, x, y) > CHUTE
      const arrive = dansPoly(x + 0.5, y - dy + 0.5, L) && noir(avant, x, y - dy) > CHUTE
      if (!reste && !arrive) gagnes++
    }
    if (noir(avant, x, y) <= CHUTE || distPoly(x + 0.5, y + 0.5, L) <= BANDE) continue
    encre++
    const mob = dansPoly(x + 0.5, y + 0.5, L)
    if (noir(apres, x, mob ? y + dy : y) <= CHUTE) perdus++
    if (mob && !(dansPoly(x + 0.5, y - dy + 0.5, L) && noir(avant, x, y - dy) > CHUTE) && noir(apres, x, y) > CHUTE) laisses++
  }
  return { encre, perdus, laisses, gagnes }
}

/* ───────────────────────────── les gestes ───────────────────────────── */

async function tracer(page, cdp, y) {
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 32)
  await geste(cdp, segment(300, y, 950, y, 40, 0.6), { type: 'pen' })
  await dodo(page, 500)
}

async function lassoPuisDescendre(page, cdp, L) {
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  await geste(cdp, contour([...L, L[0]], 12), { type: 'pen' })
  await frame(page, 3)
  const attente = await page.evaluate(() => window.__encre.decoupeEnAttente())
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  for (let i = 0; i < DY / 10; i++) await page.keyboard.press('Shift+ArrowDown')
  await frame(page, 3)
  await deselectionner(page)
  await dodo(page, 600)
  return attente
}

async function deselectionner(page) {
  for (let i = 0; i < 3; i++) {
    const n = await page.evaluate(() => (window.__encre.selectionIds?.() ?? []).length)
    if (n === 0) break
    await page.keyboard.press('Escape')
    await frame(page, 2)
  }
}

/** ⌘Z (ou ⌘⇧Z) jusqu'à ce que le document porte la signature voulue (au plus 16). */
async function jusqua(page, sig, touche) {
  for (let i = 0; i < 16; i++) {
    if ((await signature(page)) === sig) return i
    await page.keyboard.press(touche)
    await frame(page, 2)
  }
  return (await signature(page)) === sig ? 16 : -1
}

const papierDe = (page) => page.evaluate(() => {
  const m = /^#?([0-9a-f]{6})$/i.exec(window.__encre.stack.background.color)
  const v = parseInt(m[1], 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
})

/** Démonter/remonter un `.encre` sans le module qui l'écrit (idiome des bancs persistance). */
const ENTETE = 12
function ouvrirEncre(b64) {
  const buf = gunzipSync(Buffer.from(b64, 'base64'))
  const lenJson = buf.readUInt32LE(8)
  return { manifeste: JSON.parse(buf.subarray(ENTETE, ENTETE + lenJson).toString('utf8')), points: buf.subarray(ENTETE + lenJson) }
}
function fermerEncre(manifeste, points) {
  let json = Buffer.from(JSON.stringify(manifeste), 'utf8')
  const bourre = (4 - ((ENTETE + json.length) % 4)) % 4
  if (bourre > 0) json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
  const buf = Buffer.alloc(ENTETE + json.length + points.length)
  buf.write('ENCREDOC', 0, 'latin1')
  buf.writeUInt32LE(json.length, 8)
  json.copy(buf, ENTETE)
  points.copy(buf, ENTETE + json.length)
  return gzipSync(buf).toString('base64')
}

async function exporterB64(page) {
  return page.evaluate(async () => {
    const E = window.__encre
    const r = await E.encreExporter(false)
    return { r, b64: E.encreOctets() }
  })
}
async function importerB64(page, b64) {
  const r = await page.evaluate((b) => window.__encre.encreImporter(b), b64)
  await dodo(page, 700)
  return r
}

/** La base BRUTE (relue depuis la page, jamais par le code mesuré). */
const baseBrute = (page) => page.evaluate(() => new Promise((res) => {
  const req = indexedDB.open('encre-infinie')
  req.onsuccess = () => {
    const db = req.result
    const tx = db.transaction('strokes', 'readonly')
    const g = tx.objectStore('strokes').getAll()
    g.onsuccess = () => {
      const recs = g.result.filter((r) => !r.deleted)
      res({
        version: db.version,
        n: recs.length,
        formes: recs.map((r) => r.forme ?? null),
        chaines: recs.filter((r) => Array.isArray(r.region)).map((r) => r.region.length).sort(),
      })
      db.close()
    }
  }
  req.onerror = () => res(null)
}))
const flush = async (page) => {
  await page.evaluate(async () => { await window.__encre.flushEcritures() })
  await dodo(page, 200)
}

/* ───────────────────────────── le banc ───────────────────────────── */

await jouer('COUPE EXACTE, TRANCHE 2 — disque, recoupe, ⌘Z', async (j) => {
  // ═══ F + Z + R : `?seed=1&coupe=exacte` (persistance coupée), le fichier `.encre` ═══
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1&coupe=exacte' })
    try {
      await frame(page, 4)
      const papier = await papierDe(page)
      await tracer(page, cdp, 300)
      const encreHex = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).at(-1).color)
      const enc = [1, 3, 5].map((k) => parseInt(encreHex.slice(k, k + 2), 16))
      const dRef = Math.max(...[0, 1, 2].map((k) => Math.abs(enc[k] - papier[k])))
      const E0 = await empreinte(page)
      const d0 = await signature(page)
      const a1 = await lassoPuisDescendre(page, cdp, L1)
      const E1 = await empreinte(page)
      const d1 = await signature(page)
      const a2 = await lassoPuisDescendre(page, cdp, L2)
      const E2 = await empreinte(page)
      const d2 = await signature(page)
      j.cas('prémisse · la coupe puis la RECOUPE passent par région', 'attentes region vraie ; chaînes [1, 2, 2]',
        `coupe ${JSON.stringify(a1.map((a) => a.region))} · recoupe ${JSON.stringify(a2.map((a) => a.region))} · chaînes ${JSON.stringify(chaines(d2))}`,
        a1.length === 1 && a1[0].region === true && a2.length === 1 && a2[0].region === true && JSON.stringify(chaines(d2)) === '[1,2,2]')
      const r1 = mesurerRecoupe(E0, E1, papier, dRef, L1, DY)
      j.cas('R · la coupe déplace exactement l’encre du premier lasso', `perdus 0, laissés 0, gagnés 0 (bande ${BANDE} px, chute > ${CHUTE})`,
        `encre ${r1.encre} px · perdus ${r1.perdus} · laissés ${r1.laisses} · gagnés ${r1.gagnes}`, r1.encre > 1000 && r1.perdus === 0 && r1.laisses === 0 && r1.gagnes === 0)
      const rc = mesurerRecoupe(E1, E2, papier, dRef, L2, DY)
      j.cas('R · la recoupe déplace exactement l’encre du second lasso', `perdus 0, laissés 0, gagnés 0 (bande ${BANDE} px, chute > ${CHUTE})`,
        `encre ${rc.encre} px · perdus ${rc.perdus} · laissés ${rc.laisses} · gagnés ${rc.gagnes}`, rc.encre > 1000 && rc.perdus === 0 && rc.laisses === 0 && rc.gagnes === 0)
      const faux = mesurerRecoupe(E1, { ...E2, px: decaler(E2, 1) }, papier, dRef, L2, DY)
      j.cas('contre-preuve · R relue sur l’image décalée d’un pixel', 'doit voir une perte', `perdus ${faux.perdus}`, faux.perdus === 0, { contrePreuve: true })

      // Z : ⌘Z jusqu'à E1, puis E0 ; ⌘⇧Z jusqu'à E2 — au bit.
      const z1 = await jusqua(page, d1, 'Meta+z')
      await dodo(page, 500)
      const e1 = ecart(E1, await empreinte(page))
      const z0 = await jusqua(page, d0, 'Meta+z')
      await dodo(page, 500)
      const e0 = ecart(E0, await empreinte(page))
      const z2 = await jusqua(page, d2, 'Meta+Shift+z')
      await dodo(page, 500)
      const e2 = ecart(E2, await empreinte(page))
      j.cas('Z · ⌘Z rend la coupe simple, puis le trait entier ; ⌘⇧Z rend la recoupe — au bit',
        'document atteint (≥ 0 pas) et 0 pixel différent, trois fois',
        `→E1 ${z1} pas, ${e1} px · →E0 ${z0} pas, ${e0} px · ⇧→E2 ${z2} pas, ${e2} px`,
        z1 >= 0 && z0 >= 0 && z2 >= 0 && e1 === 0 && e0 === 0 && e2 === 0)

      // F : le fichier `.encre`.
      const ex = await exporterB64(page)
      const { manifeste, points } = ouvrirEncre(ex.b64)
      const regs = manifeste.strokes.filter((t) => Array.isArray(t.region)).map((t) => t.region.length).sort()
      j.cas('F · le fichier porte les chaînes, en v4', 'version 4 ; chaînes [1, 2, 2]',
        `export ${ex.r.ok ? 'ok' : ex.r.refus} · version ${manifeste.version} · chaînes ${JSON.stringify(regs)}`,
        ex.r.ok && manifeste.version === 4 && JSON.stringify(regs) === '[1,2,2]')
      const im = await importerB64(page, ex.b64)
      const dF = await signature(page)
      const eF = ecart(E2, await empreinte(page))
      j.cas('F · réimporté : document et image AU BIT', 'signature égale, 0 pixel différent',
        `import ${JSON.stringify(im?.ok ?? im)} · signature ${dF === d2 ? 'égale' : 'DIFFÉRENTE'} · ${eF} px`,
        dF === d2 && eF === 0)

      // F5 : une chaîne ILLISIBLE refuse l'import ENTIER (R9) — le document reste.
      const abime = structuredClone(manifeste)
      abime.strokes.find((t) => Array.isArray(t.region)).region[0].poly = [1, 2]
      const imAbime = await importerB64(page, fermerEncre(abime, points))
      const dAbime = await signature(page)
      j.cas('F · une chaîne illisible refuse l’import entier, en le disant', 'refus nommé « coupe exacte illisible » ; document inchangé',
        `${JSON.stringify({ ok: imAbime?.ok, cause: imAbime?.cause, refus: String(imAbime?.refus ?? '').slice(0, 90) })} · document ${dAbime === d2 ? 'inchangé' : 'CHANGÉ'}`,
        imAbime?.ok === false && /coupe exacte illisible/.test(String(imAbime?.refus ?? '')) && dAbime === d2)

      // CONTRE-PREUVE : le même fichier SANS chaînes (et en v3) montre les traits entiers.
      const sans = structuredClone(manifeste)
      for (const t of sans.strokes) delete t.region
      sans.version = 3
      await importerB64(page, fermerEncre(sans, points))
      const eSans = ecart(E2, await empreinte(page))
      j.cas('contre-preuve · le fichier sans ses chaînes', 'doit différer de E2 (encre des traits entiers)', `${eSans} px différents`, eSans === 0, { contrePreuve: true })

      // M : un document SANS coupe sort en v1, sans clef `region`.
      const nu = structuredClone(manifeste)
      nu.strokes = nu.strokes.filter((t) => !Array.isArray(t.region))
      nu.version = 1
      await importerB64(page, fermerEncre(nu, points))
      const exNu = await exporterB64(page)
      const mNu = ouvrirEncre(exNu.b64).manifeste
      j.cas('M · un document sans coupe exacte sort en v1, sans clef region', 'version 1 ; aucune clef region',
        `version ${mNu.version} · clefs region ${mNu.strokes.filter((t) => 'region' in t).length}`,
        mNu.version === 1 && mNu.strokes.every((t) => !('region' in t)))
      j.cas('F · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  // ═══ W : morsures de LARGEUR (garde tranche 2 : bloquant et mineur 6) + plafond ═══
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1&coupe=exacte' })
    try {
      await frame(page, 4)
      const papier = await papierDe(page)
      await tracer(page, cdp, 300)
      const encreHex = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).at(-1).color)
      const enc = [1, 3, 5].map((k) => parseInt(encreHex.slice(k, k + 2), 16))
      const dRef = Math.max(...[0, 1, 2].map((k) => Math.abs(enc[k] - papier[k])))
      // 1. Une morsure de la seule BANDE HAUTE (axe à y = 300, dehors) : un morceau mince.
      const LM = [[400, 270], [800, 270], [800, 292], [400, 292]]
      const W0 = await empreinte(page)
      const aM = await lassoPuisDescendre(page, cdp, LM)
      const W1 = await empreinte(page)
      const r1 = mesurerRecoupe(W0, W1, papier, dRef, LM, DY)
      j.cas('W · morsure de largeur (axe dehors) : coupée par région et déplacée exacte', 'région ; perdus 0, laissés 0, gagnés 0',
        `région ${JSON.stringify(aM.map((a) => a.region))} · encre ${r1.encre} · perdus ${r1.perdus} · laissés ${r1.laisses} · gagnés ${r1.gagnes}`,
        aM.length === 1 && aM[0].region === true && r1.encre > 500 && r1.perdus === 0 && r1.laisses === 0 && r1.gagnes === 0)
      // 2. BLOQUANT : un lasso SERRÉ autour du seul morceau mince (aucun point central
      // visible) le prend ENTIER, et ⇧↓ l'emporte entier.
      // Le bord haut dans le JOUR entre les deux encres (mesuré : l'encre du gros morceau
      // descend jusqu'à y = 318, le mince commence à 321) — à 318, le lasso mordait
      // RÉELLEMENT le gros morceau, et le recouper était juste (liseré à 0,99 r).
      const LS = [[395, 319.5], [805, 319.5], [805, 338], [395, 338]]
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await geste(cdp, contour([...LS, LS[0]], 12), { type: 'pen' })
      await frame(page, 3)
      const prise = await page.evaluate(() => {
        const E = window.__encre
        return { ids: E.selectionIds(), attente: E.decoupeEnAttente().length, attenteIds: E.decoupeEnAttente().map((a) => a.id), minces: E.selectionIds().filter((id) => E.strokes[id].region?.dedans === true).length }
      })
      if (process.env.DISQUE_DETAIL === '1') {
        // L'encre de W1 qui touche le lasso serré : y a-t-il de l'encre réelle sur sa bande haute ?
        const noirW = (x, y) => { const i = ((y - FEN[1]) * W1.w + (x - FEN[0])) * 3; return Math.max(Math.abs(W1.px[i] - papier[0]), Math.abs(W1.px[i + 1] - papier[1]), Math.abs(W1.px[i + 2] - papier[2])) }
        const lignes = []
        for (let y = 314; y <= 322; y++) { let n = 0; for (let x = 400; x <= 800; x++) if (noirW(x, y) > 8) n++; lignes.push(`${y}:${n}`) }
        console.log(`  … W1 encre par ligne (x 400-800) : ${lignes.join(' ')} · attente ${JSON.stringify(prise.attenteIds)}`)
      }
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      for (let i = 0; i < DY / 10; i++) await page.keyboard.press('Shift+ArrowDown')
      await frame(page, 3)
      await deselectionner(page)
      await dodo(page, 600)
      const W2 = await empreinte(page)
      const r2 = mesurerRecoupe(W1, W2, papier, dRef, LS, DY)
      j.cas('W · BLOQUANT : un lasso serré autour du morceau mince le prend entier et l’emporte entier',
        '1 trait pris (le mince), 0 attente ; perdus 0, laissés 0, gagnés 0',
        `${JSON.stringify(prise)} · encre ${r2.encre} · perdus ${r2.perdus} · laissés ${r2.laisses} · gagnés ${r2.gagnes}`,
        prise.ids.length === 1 && prise.minces === 1 && prise.attente === 0 && r2.encre > 300 && r2.perdus === 0 && r2.laisses === 0 && r2.gagnes === 0)
      // 3. MINEUR 6 : une morsure de largeur sur un MORCEAU (le dehors de la première
      // coupe, x 820-900, bande haute encore à lui) le RECOUPE, exacte.
      const LR = [[820, 270], [900, 270], [900, 292], [820, 292]]
      const aR = await lassoPuisDescendre(page, cdp, LR)
      const W3 = await empreinte(page)
      const r3 = mesurerRecoupe(W2, W3, papier, dRef, LR, DY)
      const cW = chaines(await signature(page))
      j.cas('W · mineur 6 : une morsure de largeur sur un morceau le recoupe, exacte', 'région ; une chaîne de 2 ; perdus 0, laissés 0, gagnés 0',
        `région ${JSON.stringify(aR.map((a) => a.region))} · chaînes ${JSON.stringify(cW)} · encre ${r3.encre} · perdus ${r3.perdus} · laissés ${r3.laisses} · gagnés ${r3.gagnes}`,
        aR.length === 1 && aR[0].region === true && cW.includes(2) && r3.encre > 100 && r3.perdus === 0 && r3.laisses === 0 && r3.gagnes === 0)
      // 3 bis. Le LISERÉ (passe 2, mineur 2) : un lasso qui ne mord que le bord bas du
      // gros morceau (ligne 318, 1 px d'encre réelle, lasso 317,5-319,5) le met en attente par région.
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      // (Bas du lasso dans le jour à 319,5 : le dedans de LR, descendu, commence à 321.)
      // Haut à 317,5 : sous l'échantillon à 0,9 r (~316,9), au-dessus de celui à 0,99 r
      // (~318,6) — c'est le liseré seul qui doit voir la morsure (contre-preuve jouée).
      await geste(cdp, contour([[830, 317.5], [880, 317.5], [880, 319.5], [830, 319.5], [830, 317.5]], 12), { type: 'pen' })
      await frame(page, 3)
      const lis = await page.evaluate(() => window.__encre.decoupeEnAttente().map((a) => a.region))
      await deselectionner(page)
      j.cas('W · liseré : une morsure de 1-2 px du bord d’un morceau le met en attente par région', '1 attente, région', JSON.stringify(lis),
        lis.length === 1 && lis[0] === true)
      // 4. MINEUR 4 : le PLAFOND de 8 maillons (porte de banc : huit coupes emboîtées).
      // (Un trait NEUF, coupé une première fois par la porte de banc : le cas ne dépend
      // pas de ce que les gestes d'avant ont laissé.)
      await choisirOutil(page, 'pinceau')
      await geste(cdp, segment(300, 560, 900, 560, 40, 0.6), { type: 'pen' })
      await dodo(page, 400)
      const plafond = await page.evaluate(() => {
        const E = window.__encre
        const neuf = E.strokes.filter((s) => !s.deleted).at(-1)
        const c0 = E.coupeExacte(neuf.id, [380, 500, 1000, 500, 1000, 620, 380, 620], false)
        let id = c0.ok ? c0.ids[0] : undefined
        const r = []
        let dernier = id
        for (let k = 0; k < 8 && id !== undefined; k++) {
          const x0 = 404 + 20 * k
          const res = E.coupeExacte(id, [x0, 500, 1000, 500, 1000, 620, x0, 620], false)
          r.push(res.ok ? 'ok' : res.refus)
          if (res.ok) dernier = res.ids[0]
          id = res.ok ? res.ids[0] : undefined
        }
        const p = dernier === undefined ? null : E.strokes[dernier]
        let k = 0
        for (let m = p?.region; m !== undefined; m = m.suite) k++
        return { r, maillons: k }
      })
      j.cas('W · mineur 4 : au-delà de 8 maillons, la recoupe est refusée en le disant', '7 coupes ok puis refus « recoupé trop de fois » ; 8 maillons',
        JSON.stringify(plafond),
        plafond.r.slice(0, 7).every((x) => x === 'ok') && /recoupé trop de fois/.test(plafond.r[7] ?? '') && plafond.maillons === 8)
      j.cas('W · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  // ═══ X : un morceau PLUS PETIT que l'écart des points cuits (tranche 2-bis) ═══
  // Une bande de 1,5 px ÉCRAN de long, coupée à ×10 entre deux contours (porte de banc,
  // au px près) : 0,15 px de dessin, plus courte que l'écart des points cuits — aucun
  // point du tracé ne tombe dans son encre. Descendue de 60 px (à ×1) pour être seule,
  // puis lassée à ×1 et à ×10. L'ancienne règle n'y avait AUCUN échantillon et jugeait
  // sur le tracé ENTIER du parent (`anyIn`).
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1&coupe=exacte' })
    try {
      await frame(page, 4)
      await tracer(page, cdp, 300)
      await page.evaluate(() => window.__encre.camera.zoomAtDirect(601, 300, 10))
      await dodo(page, 600)
      const bande = await page.evaluate(() => {
        const E = window.__encre
        const id = E.strokes.filter((s) => !s.deleted).at(-1).id
        const c1 = E.coupeExacte(id, [600, -2000, 3000, -2000, 3000, 3000, 600, 3000], false)
        const c2 = E.coupeExacte(c1.ids[0], [599, -2000, 601.5, -2000, 601.5, 3000, 599, 3000], true)
        return { ok: c1.ok && c2.ok, id: c2.ids[0] }
      })
      await page.evaluate(() => window.__encre.camera.zoomAtDirect(601, 300, 0.1))
      await dodo(page, 600)
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowDown')
      await frame(page, 3)
      await deselectionner(page)
      await dodo(page, 500)
      const pris = async (L) => {
        await choisirOutil(page, 'selection')
        await choisirModeSelection(page, 'lasso')
        await geste(cdp, contour([...L, L[0]], 12), { type: 'pen' })
        await frame(page, 3)
        const r = await page.evaluate(() => ({ ids: window.__encre.selectionIds(), attente: window.__encre.decoupeEnAttente().map((a) => a.id), ...(window.__DETAIL ? { cout: window.__encre.coutLasso() } : {}) }))
        // Échap jusqu'à NI sélection NI attente : une attente seule laisserait sa boîte
        // ouverte, et le lasso suivant, posé dedans, DÉPLACERAIT au lieu de sélectionner.
        for (let i = 0; i < 4; i++) {
          const reste = await page.evaluate(() => window.__encre.selectionIds().length + window.__encre.decoupeEnAttente().length)
          if (reste === 0) break
          await page.keyboard.press('Escape')
          await frame(page, 2)
        }
        return r
      }
      const xs1 = await pris([[597, 335], [604, 335], [604, 385], [597, 385]])
      j.cas('X · ×1 : la bande (1,5 px à ×10), entourée seule, est prise ENTIÈRE', `prise = [${bande.id}], 0 attente`, JSON.stringify({ bande, ...xs1 }),
        bande.ok && xs1.ids.length === 1 && xs1.ids[0] === bande.id && xs1.attente.length === 0)
      const xi1 = await pris([[350, 335], [500, 335], [500, 385], [350, 385]])
      j.cas('X · ×1 : un lasso sur une partie INVISIBLE du parent de la bande ne prend rien', 'rien pris, 0 attente', JSON.stringify(xi1),
        xi1.ids.length === 0 && xi1.attente.length === 0)
      // ×10 autour de la bande descendue : `zoomAtDirect` garde (601, 360) fixe à l'écran
      // — le point d'ancrage de la coupe, donc la bande revient sur x ∈ [600 ; 601,5].
      await page.evaluate(() => window.__encre.camera.zoomAtDirect(601, 360, 10))
      await dodo(page, 800)
      // L'encre s'étend à ±r ≈ 18,6 px de dessin de l'axe, soit ±186 px à ×10.
      const xs10 = await pris([[588, 150], [612, 150], [612, 570], [588, 570]])
      j.cas('X · ×10 : la bande, entourée seule, est prise ENTIÈRE', `prise = [${bande.id}], 0 attente`, JSON.stringify(xs10),
        xs10.ids.length === 1 && xs10.ids[0] === bande.id && xs10.attente.length === 0)
      // Plus SERRÉ encore (±2 px autour de la bande, 0,45 px de dessin) : aucun point du
      // tracé dedans — l'ancienne règle, sans échantillon, OUBLIAIT la bande.
      if (process.env.DISQUE_DETAIL === '1') await page.evaluate(() => { window.__DETAIL = true })
      const xt10 = await pris([[598.5, 150], [603, 150], [603, 570], [598.5, 570]])
      j.cas('X · ×10 : un lasso au ras de la bande la prend ENTIÈRE', `prise = [${bande.id}], 0 attente`, JSON.stringify(xt10),
        xt10.ids.length === 1 && xt10.ids[0] === bande.id && xt10.attente.length === 0)
      const xi10 = await pris([[640, 150], [700, 150], [700, 570], [640, 570]])
      j.cas('X · ×10 : un lasso sur une partie INVISIBLE du parent de la bande ne prend rien', 'rien pris, 0 attente', JSON.stringify(xi10),
        xi10.ids.length === 0 && xi10.attente.length === 0)
      j.cas('X · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  // ═══ X2 : la règle de la passe 2 (garde 2-bis) — budget et composantes ═══
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1&coupe=exacte' })
    try {
      await frame(page, 4)
      const papier = await papierDe(page)
      // B1 : un trait de 600 POINTS (un par px), une bande de 1,5 px de long coupée en
      // son milieu, descendue seule, entourée : PRISE (l'ancien budget s'épuisait sur
      // les bouts lointains, hors du lasso).
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 32)
      await geste(cdp, segment(300, 300, 900, 300, 600, 0.6), { type: 'pen' })
      await dodo(page, 500)
      const b1 = await page.evaluate(() => {
        const E = window.__encre
        const s = E.strokes.filter((x) => !x.deleted).at(-1)
        const c1 = E.coupeExacte(s.id, [600, 0, 2000, 0, 2000, 800, 600, 800], false)
        const c2 = E.coupeExacte(c1.ids[0], [599, 0, 601.5, 0, 601.5, 800, 599, 800], true)
        return { ok: c1.ok && c2.ok, points: s.points.length / 3, bande: c2.ids[0] }
      })
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowDown')
      await frame(page, 3)
      await deselectionner(page)
      await dodo(page, 500)
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await geste(cdp, contour([[597, 335], [604, 335], [604, 385], [597, 385], [597, 335]], 12), { type: 'pen' })
      await frame(page, 3)
      const rb1 = await page.evaluate((id) => ({ ids: window.__encre.selectionIds(), attente: window.__encre.decoupeEnAttente().map((a) => a.id), bande: id }), b1.bande)
      for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await frame(page, 2) }
      j.cas('X2 · B1 : trait de 600 points, bande de 1,5 px entourée seule : PRISE (entière ou par attente)', 'la bande, et elle seule',
        JSON.stringify({ ...b1, ...rb1 }),
        b1.ok && b1.points >= 500 && ((rb1.ids.length === 1 && rb1.ids[0] === b1.bande && rb1.attente.length === 0) ||
          (rb1.ids.length === 0 && rb1.attente.length === 1 && rb1.attente[0] === b1.bande)))
      // MINEUR 3 : un morceau à DEUX composantes (une recoupe qui en ôte le milieu),
      // un lasso sur l'une seule : EN ATTENTE (jamais pris entier sur échantillonnage),
      // et ⇧↓ n'emporte que la composante entourée — l'autre reste.
      await tracer(page, cdp, 500)
      const deux = await page.evaluate(() => {
        const E = window.__encre
        const s = E.strokes.filter((x) => !x.deleted).at(-1)
        const c1 = E.coupeExacte(s.id, [400, 400, 800, 400, 800, 600, 400, 600], false)
        // La seconde composante est une bande COURTE (1,5 px) au bout, loin de la boîte du
        // lasso : un juge qui « prenait entier » ne la voyait pas et l'emportait.
        const c2 = E.coupeExacte(c1.ids[0], [550, 400, 798.5, 400, 798.5, 600, 550, 600], false)
        return { ok: c1.ok && c2.ok, q: c2.ids[1] }
      })
      await dodo(page, 400)
      const encreHex = await page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted).at(-1).color)
      const enc = [1, 3, 5].map((k) => parseInt(encreHex.slice(k, k + 2), 16))
      const dRef = Math.max(...[0, 1, 2].map((k) => Math.abs(enc[k] - papier[k])))
      const FEN2 = [250, 440, 1050, 600]
      const imgAvant = await empreinteFen(page, FEN2)
      const L2c = [[402, 460], [548, 460], [548, 540], [402, 540]]
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await geste(cdp, contour([...L2c, L2c[0]], 12), { type: 'pen' })
      await frame(page, 3)
      const r3 = await page.evaluate(() => ({ ids: window.__encre.selectionIds(), attente: window.__encre.decoupeEnAttente().map((a) => a.id) }))
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      for (let i = 0; i < DY / 10; i++) await page.keyboard.press('Shift+ArrowDown')
      await frame(page, 3)
      await deselectionner(page)
      for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await frame(page, 2) }
      await dodo(page, 600)
      const imgApres = await empreinteFen(page, FEN2)
      const m3 = mesurerRecoupeFen(imgAvant, imgApres, papier, dRef, L2c, DY, FEN2)
      j.cas('X2 · mineur 3 : morceau à deux composantes, lasso sur l’une : EN ATTENTE, l’autre reste', `attente [${deux.q}], rien pris entier ; perdus 0, laissés 0, gagnés 0`,
        JSON.stringify({ ...deux, ...r3, ...m3 }),
        deux.ok && r3.ids.length === 0 && r3.attente.includes(deux.q) && m3.encre > 500 && m3.perdus === 0 && m3.laisses === 0 && m3.gagnes === 0)
      j.cas('X2 · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  // ═══ Y : bout TRANCHÉ (M2) et boîte d'une attente (M3) — garde 2-bis ═══
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1&coupe=exacte' })
    try {
      await frame(page, 4)
      // M2 — un trait au bout TRANCHÉ net (le recette d'un morceau classique : `netCut`,
      // `capEnd: false`, plan fourni), relu par le fichier `.encre` (la brosse y passe
      // entière). Coupé par région dont le contour passe 5 px AU-DELÀ du bout, dans le
      // vide qu'un embout rond aurait rempli ; un lasso sur ce vide ne prend RIEN.
      if (process.env.DISQUE_DETAIL === '1') await page.evaluate(() => { window.__DETAIL = true })
      // Le Stylo technique : sans effilé (`taperEnd: 0`), son bout garde tout son rayon —
      // le Pinceau s'effile, et le vide au-delà de son bout n'était pas dans un embout rond.
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 25)
      await geste(cdp, segment(300, 300, 950, 300, 40, 0.6), { type: 'pen' })
      await dodo(page, 500)
      const ex = await exporterB64(page)
      const { manifeste, points } = ouvrirEncre(ex.b64)
      const t = manifeste.strokes.find((x) => x.forme === undefined && x.brush && x.brush.size === 25)
      t.brush = { ...t.brush, netCut: true, capEnd: false, cutEndDir: [1, 0] }
      const im = await importerB64(page, fermerEncre(manifeste, points))
      const fin = await page.evaluate(() => {
        const E = window.__encre
        const s = E.strokes.filter((x) => !x.deleted).at(-1)
        const n = s.points.length / 3
        return { id: s.id, xFin: s.originX + s.points[(n - 1) * 3] / s.drawZoom, yFin: s.originY + s.points[(n - 1) * 3 + 1] / s.drawZoom }
      })
      const cam = await page.evaluate((f) => { const c = window.__encre.camera; return [c.worldToScreenX(f.xFin, f.yFin), c.worldToScreenY ? c.worldToScreenY(f.xFin, f.yFin) : null] }, fin)
      const xb = cam[0]
      const yb = cam[1] ?? 300
      const cy = await page.evaluate(([id, x0, xb, y]) => {
        const r = window.__encre.coupeExacte(id, [x0, y - 100, xb + 5, y - 100, xb + 5, y + 100, x0, y + 100], false)
        return r.ok
      }, [fin.id, 600, xb, yb])
      await dodo(page, 400)
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await geste(cdp, contour([[xb + 3, yb - 20], [xb + 30, yb - 20], [xb + 30, yb + 20], [xb + 3, yb + 20], [xb + 3, yb - 20]], 12), { type: 'pen' })
      await frame(page, 3)
      const vide = await page.evaluate(() => ({ ids: window.__encre.selectionIds(), attente: window.__encre.decoupeEnAttente().length, ...(window.__DETAIL ? { cout: window.__encre.coutLasso(), brosse: (() => { const s = window.__encre.strokes.filter((x) => !x.deleted && x.region); return s.map((x) => ({ id: x.id, capEnd: x.brush.capEnd, netCut: x.brush.netCut, dir: x.brush.cutEndDir })) })() } : {}) }))
      await deselectionner(page)
      for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await frame(page, 2) }
      j.cas('Y · M2 : un lasso sur le VIDE au-delà d’un bout tranché ne prend rien', 'rien pris, 0 attente',
        JSON.stringify({ import: im?.ok, coupe: cy, bout: [Math.round(xb), Math.round(yb)], ...vide }),
        im?.ok === true && cy === true && vide.ids.length === 0 && vide.attente === 0)
      // M4 — un bout PLAT (cap carré, `tip: 'flat'`) : le COIN du carré au-delà du bout
      // (0,8 r en avant, 0,8 r de côté, hors du disque d'un embout rond) EST de l'encre.
      // Un lasso sur ce seul coin met le morceau en attente (il ne l'ignore pas).
      const plat = structuredClone(manifeste)
      const tp = plat.strokes.find((x) => x.forme === undefined && x.brush && x.brush.size === 25)
      // (Le manifeste porte encore le bout tranché de M2 : rendu à un bout entier, plat.)
      tp.brush = { ...tp.brush, tip: 'flat', capEnd: true, netCut: false }
      delete tp.brush.cutEndDir
      const imp = await importerB64(page, fermerEncre(plat, points))
      const geo = await page.evaluate(() => {
        const E = window.__encre
        const c = E.camera
        const s = E.strokes.filter((x) => !x.deleted).at(-1)
        const n = s.points.length / 3
        const w = (i) => [s.originX + s.points[i * 3] / s.drawZoom, s.originY + s.points[i * 3 + 1] / s.drawZoom]
        const [ax, ay] = w(n - 2)
        const [bx, by] = w(n - 1)
        const ok = E.coupeExacte(s.id, [600, 0, c.worldToScreenX(bx, by) + 200, 0, c.worldToScreenX(bx, by) + 200, 800, 600, 800], false).ok
        return { ok, x: c.worldToScreenX(bx, by), y: c.worldToScreenY(bx, by), tx: bx - ax, ty: by - ay, zoom: c.zoom }
      })
      const r25 = 12.5 * geo.zoom
      const tl = Math.hypot(geo.tx, geo.ty) || 1
      const [ux, uy] = [geo.tx / tl, geo.ty / tl]
      const coin = [geo.x + ux * 0.8 * r25 - uy * 0.8 * r25, geo.y + uy * 0.8 * r25 + ux * 0.8 * r25]
      const Lc = [[coin[0] - 1.5, coin[1] - 1.5], [coin[0] + 1.5, coin[1] - 1.5], [coin[0] + 1.5, coin[1] + 1.5], [coin[0] - 1.5, coin[1] + 1.5]]
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await geste(cdp, contour([...Lc, Lc[0]], 6), { type: 'pen' })
      await frame(page, 3)
      const rc = await page.evaluate(() => ({ ids: window.__encre.selectionIds(), attente: window.__encre.decoupeEnAttente().length }))
      for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await frame(page, 2) }
      j.cas('Y · M4 : un lasso sur le COIN du cap carré d’un bout plat prend le morceau (attente)', 'pris ou en attente',
        JSON.stringify({ import: imp?.ok, coupe: geo.ok, coin: coin.map(Math.round), ...rc }),
        imp?.ok === true && geo.ok && (rc.ids.length + rc.attente) >= 1)
      j.cas('Y · aucune erreur de page (M2)', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1&coupe=exacte' })
    try {
      await frame(page, 4)
      // M3 — la boîte d'une attente n'a qu'UNE marge : un second lasso commencé à 1,5 ×
      // la taille sous l'encre du premier SÉLECTIONNE (il ne saisit pas la boîte).
      await tracer(page, cdp, 300)
      await geste(cdp, segment(720, 390, 780, 390, 8, 0.6), { type: 'pen' })
      await dodo(page, 500)
      const second = await page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted).at(-1).id)
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await geste(cdp, contour([[520, 250], [1000, 250], [1000, 350], [520, 350], [520, 250]], 12), { type: 'pen' })
      await frame(page, 3)
      const premier = await page.evaluate(() => window.__encre.decoupeEnAttente().map((a) => a.region))
      await geste(cdp, contour([[700, 348], [800, 348], [800, 440], [700, 440], [700, 348]], 12), { type: 'pen' })
      await frame(page, 3)
      const r = await page.evaluate(() => ({ ids: window.__encre.selectionIds(), attente: window.__encre.decoupeEnAttente().length }))
      j.cas('Y · M3 : un second lasso posé à 1,5 × la taille sous la première attente SÉLECTIONNE', `premier : 1 attente ; second : [${second}], 0 attente`,
        JSON.stringify({ premier, ...r }),
        premier.length === 1 && premier[0] === true && r.ids.length === 1 && r.ids[0] === second && r.attente === 0)
      j.cas('Y · aucune erreur de page (M3)', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  // ═══ B : la base IndexedDB — navigateur NEUF, sans `?seed=` ═══
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?coupe=exacte' })
    try {
      await frame(page, 4)
      const papier = await papierDe(page)
      await tracer(page, cdp, 300)
      await flush(page)
      const b0 = await baseBrute(page)
      j.cas('M · une base sans coupe exacte reste en v1, sans forme', 'version 1 ; aucune forme', JSON.stringify(b0),
        b0 !== null && b0.version === 1 && b0.formes.every((f) => f === null))
      await lassoPuisDescendre(page, cdp, L1)
      await lassoPuisDescendre(page, cdp, L2)
      await flush(page)
      await dodo(page, 600)
      await flush(page)
      const b2 = await baseBrute(page)
      j.cas('B · la base porte les morceaux et leurs chaînes', 'v2 ; 3 « trait-region » ; chaînes [1, 2, 2]', JSON.stringify(b2),
        b2 !== null && b2.version === 2 && b2.formes.filter((f) => f === 'trait-region').length === 3 && JSON.stringify(b2.chaines) === '[1,2,2]')
      const E2 = await empreinte(page)
      const d2 = await signature(page)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 900)
      const dR = await signature(page)
      const eR = ecart(E2, await empreinte(page))
      j.cas('B · rechargé : document et image AU BIT', 'signature égale, 0 pixel différent',
        `signature ${dR === d2 ? 'égale' : 'DIFFÉRENTE'} · ${eR} px`, dR === d2 && eR === 0)
      // Une TROISIÈME coupe après rechargement : chaîne de trois, toujours exacte.
      const encreHex = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).at(-1).color)
      const enc = [1, 3, 5].map((k) => parseInt(encreHex.slice(k, k + 2), 16))
      const dRef = Math.max(...[0, 1, 2].map((k) => Math.abs(enc[k] - papier[k])))
      const a3 = await lassoPuisDescendre(page, cdp, L3)
      const E3 = await empreinte(page)
      const rc = mesurerRecoupe(E2, E3, papier, dRef, L3, DY)
      const d3 = await signature(page)
      j.cas('B · troisième coupe après rechargement (chaîne de trois)', 'région ; chaînes [1, 2, 3, 3] ; perdus 0, laissés 0, gagnés 0',
        `région ${JSON.stringify(a3.map((a) => a.region))} · chaînes ${JSON.stringify(chaines(d3))} · encre ${rc.encre} · perdus ${rc.perdus} · laissés ${rc.laisses} · gagnés ${rc.gagnes}`,
        a3.length === 1 && a3[0].region === true && JSON.stringify(chaines(d3)) === '[1,2,3,3]' && rc.encre > 500 && rc.perdus === 0 && rc.laisses === 0 && rc.gagnes === 0)
      // MINEUR 2 : le document coupé se rouvre SANS le drapeau — mêmes morceaux, même
      // image, et la pipette (`pick`) lit la région, pas le trait entier.
      await flush(page)
      await dodo(page, 400)
      await flush(page)
      const E3s = await empreinte(page)
      const d3s = await signature(page)
      const base = new URL(page.url())
      await page.goto(base.origin + base.pathname, { waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 900)
      const dN = await signature(page)
      const eN = ecart(E3s, await empreinte(page))
      const pick = await page.evaluate(() => window.__encre.pick(800, 300))
      j.cas('B · mineur 2 : rouvert SANS ?coupe=exacte — document, image et pipette', 'signature égale, 0 px, pick à la place vidée = transparent',
        `drapeau ${new URL(page.url()).search || '(aucun)'} · signature ${dN === d3s ? 'égale' : 'DIFFÉRENTE'} · ${eN} px · pick(800,300) ${JSON.stringify(pick)}`,
        dN === d3s && eN === 0 && Array.isArray(pick) && pick[3] < 10)
      j.cas('B · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})

/** Une empreinte RGB en PNG (diagnostic, `DISQUE_PNG`). */
function ecrirePng(f, img) {
  const crc = (buf) => {
    let c = ~0
    for (const x of buf) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) }
    return ~c >>> 0
  }
  const bloc = (t, d) => {
    const l = Buffer.alloc(4); l.writeUInt32BE(d.length)
    const td = Buffer.concat([Buffer.from(t, 'latin1'), d])
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td))
    return Buffer.concat([l, td, c])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(img.w, 0); ihdr.writeUInt32BE(img.h, 4); ihdr[8] = 8; ihdr[9] = 2
  const raw = Buffer.alloc((img.w * 3 + 1) * img.h)
  for (let y = 0; y < img.h; y++) img.px.copy(raw, y * (img.w * 3 + 1) + 1, y * img.w * 3, (y + 1) * img.w * 3)
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(raw)), bloc('IEND', Buffer.alloc(0))]))
}

function decaler(img, dy) {
  const out = Buffer.alloc(img.px.length)
  const ligne = img.w * 3
  for (let y = 0; y < img.h; y++) {
    const sy = Math.max(0, Math.min(img.h - 1, y - dy))
    img.px.copy(out, y * ligne, sy * ligne, sy * ligne + ligne)
  }
  return out
}
