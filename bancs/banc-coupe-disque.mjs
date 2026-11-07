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
      const plafond = await page.evaluate(() => {
        const E = window.__encre
        const vivants = () => E.strokes.filter((s) => !s.deleted)
        let id = vivants().find((s) => s.region?.dedans === true && s.region.suite === undefined)?.id
        const r = []
        let dernier = id
        for (let k = 0; k < 8 && id !== undefined; k++) {
          const x0 = 404 + 20 * k
          const res = E.coupeExacte(id, [x0, 300, 900, 300, 900, 360, x0, 360], false)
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
