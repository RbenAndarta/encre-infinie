/**
 * BANC DU GENRE « IMAGE » DANS LE DOCUMENT (calque-image, tranche T2 ;
 * `docs/calque-image/spec.md` § 2 et § 9 T2).
 *
 * ⚠️ CE QU'IL MESURE, ET OÙ IL LE LIT. T2 ne rend RIEN : une image ne se voit pas
 * encore (T3). L'oracle est le DOCUMENT et le DISQUE, jamais l'écran (leçon n°48) :
 * `__encre.image(id)` (l'objet en mémoire), la base IndexedDB relue BRUTE
 * (enregistrements, magasin d'originaux, version), et les octets du `.encre`
 * décodés ici, en Node, par un lecteur écrit À PART de `encre.ts`. L'homographie
 * se compare AU BIT de ses f64 (`Float64Array` → octets), jamais « à peu près » :
 * une image qui dérive d'un ulp au rechargement est une image qui bouge.
 *
 * ═══ LES PHASES ═══
 *  0. Une image relue du DISQUE (enregistrement posé brut) : au document au bit sur
 *     le patch, PERDUE sur le témoin (le rouge de la spec).
 *  A. Pose par le crochet (`__encre.poserImage`), emprise = quadrilatère, base v2,
 *     enregistrement `forme: 'image'` v4, homographie Float64 au bit.
 *  B. Rechargement AU BIT ; l'original DÉSIGNÉ gardé par son genre, l'orphelin purgé.
 *  C. ⌘Z / ⇧⌘Z ; déplacer et tourner par la façade (homographie composée, ⌘Z au
 *     bit) ; Distort par le vrai geste (coin tiré, trois coins fixes) ; pioche et
 *     lasso la prennent ENTIÈRE ; la gomme au trait ne l'efface pas.
 *  D. Calques : dupliquer (même empreinte, au bit), fusion neutre (recréée au
 *     dessous), vider le calque, et leurs ⌘Z ; supprimée puis rechargée : objet ET
 *     original purgés.
 *  E. `.encre` : v3, l'homographie au manifeste (au bit), l'original dans la
 *     région ; réimporté dans un profil NEUF : l'original VERSÉ au magasin, gardé
 *     au rechargement.
 *  F. Galerie : la duplication emporte objet et original, la copie ouverte les garde.
 *  R. Le REPLI d'une bascule ratée (Galerie → une base « plus récente ») ne purge
 *     rien : l'image annulée puis rétablie retrouve son original (garde T2).
 *  G. Les gardes de la relecture (garde T2) : une rotation de 180° n'écrit pas de
 *     −0 (le `.encre` le perdait) ; une échelle minuscule autour d'un centre
 *     lointain (façade) et un Distort APLATI sont refusés et dits ; le
 *     plafond de 128 images tient aux copies qui en ajoutent (dupliquer, copier
 *     vers un calque), pas à celles qui en recréent autant (couper, fusionner) ;
 *     rechargé, aucune image « illisible préservée ».
 *  H. Corpus SANS image : témoin ≡ patch au `.encre` et à l'écran (`?seed=8000`,
 *     `?seed=100000`).
 *
 * URL de la MÊME origine : `ENCRE_URL` (le build testé), `ENCRE_URL_TEMOIN` (HEAD
 * sans la tranche). Sans témoin : phases 0-rouge et H déclarées NON JOUÉES.
 */

import crypto from 'node:crypto'
import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, cliquerBarreSelection, contour, obstacle, reglerTaille } from './pilote.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://127.0.0.1:5442/patch/'
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const BASE = 'encre-infinie'
const W = 1280
const H = 800

/* ─────────────── le jeu d'essai, ANNONCÉ avant toute mesure ─────────────── */

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
const b64 = (buf) => buf.toString('base64')
/** Trois originaux distincts (PNG RVB, construits ici) : A, la photo du banc ; B,
 * un orphelin jamais posé ; D, une photo posée puis supprimée. */
const ORIG_A = png(20, 10, (x, y) => [10 * x, 20 * y, 200], { alpha: false })
const ORIG_B = png(6, 4, (x) => [200, 30 * x, 40], { alpha: false })
const ORIG_C = png(8, 8, (x, y) => [x * 30, 90, y * 30], { alpha: false })
const ORIG_D = png(5, 5, (x, y) => [250, x * 50, y * 50], { alpha: false })
/** E : la photo du repli (session R), dans un profil à elle. */
const ORIG_E = png(7, 3, (x, y) => [x * 35, 200, y * 80], { alpha: false })
/** L'homographie de A : rotation de 30°, 6,4 px de dessin par texel, une
 * translation aux décimales LONGUES — des f64 dont aucun n'est « rond ». */
const RAD = Math.PI / 6
const M_A = [6.4 * Math.cos(RAD), -6.4 * Math.sin(RAD), -50.123456789012345, 6.4 * Math.sin(RAD), 6.4 * Math.cos(RAD), 30.987654321098765, 0, 0, 1]
const POSE_A = { m: M_A, ox: -120.0625, oy: 80.125, drawZoom: 1.25 }
/** L'image du Distort : DROITE (sa boîte EST son quadrilatère), 8 × 8 texels de 10 px. */
const M_C = [10, 0, 0, 0, 10, 0, 0, 0, 1]
const POSE_C = { m: M_C, ox: 300, oy: -260, drawZoom: 1 }

/** Les octets d'une suite de f64 — la comparaison AU BIT. */
const bits64 = (xs) => Buffer.from(Float64Array.from(xs).buffer).toString('hex')
const memeM = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === 9 && b.length === 9 && bits64(a) === bits64(b)

/** Les coins MONDE d'une image (le calcul de l'oracle, écrit ici, à part). */
function coinsMonde(im) {
  const out = []
  for (const [u, v] of [[0, 0], [im.w, 0], [im.w, im.h], [0, im.h]]) {
    const q = im.m[6] * u + im.m[7] * v + im.m[8]
    const x = (im.m[0] * u + im.m[1] * v + im.m[2]) / q
    const y = (im.m[3] * u + im.m[4] * v + im.m[5]) / q
    out.push([im.originX + x / im.drawZoom, im.originY + y / im.drawZoom])
  }
  return out
}

/* ─────────────────────────────── outillage ─────────────────────────────── */

const pret = (page) => page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
const api = (page, nom, entree = {}) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
const image = (page, id) => page.evaluate((i) => (typeof window.__encre.image === 'function' ? window.__encre.image(i) : null), id)
const importer = (page, buf, nom) => page.evaluate(([b, n]) => window.__encre.images.importer(b, n, 'image/png'), [b64(buf), nom])
const poser = (page, img, pose, calque) =>
  page.evaluate(([i, p, c]) => window.__encre.poserImage({ img: i, ...p, ...(c === undefined ? {} : { calque: c }) }), [img, pose, calque])
const vivantes = (page) =>
  page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'image').map((s) => s.id))

async function recharger(page) {
  await page.reload({ waitUntil: 'load' })
  await pret(page)
  await frame(page, 4)
}

/** La base relue BRUTE — ouverte sans numéro, refermée tout de suite. */
const lireBase = (page, nom = BASE) =>
  page.evaluate(async (n) => {
    const noms = (await indexedDB.databases()).map((d) => d.name)
    if (!noms.includes(n)) return null
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open(n)
      r.onsuccess = () => res(r.result)
      r.onerror = () => rej(r.error)
    })
    try {
      const stores = Array.from(db.objectStoreNames).sort()
      const tout = (s) => new Promise((res, rej) => {
        const tx = db.transaction(s, 'readonly')
        const q = tx.objectStore(s).getAll()
        tx.oncomplete = () => res(q.result)
        tx.onerror = () => rej(tx.error)
      })
      const recs = stores.includes('strokes') ? await tout('strokes') : []
      const imgs = stores.includes('images') ? await tout('images') : []
      return {
        version: db.version,
        stores,
        images: recs.filter((r) => r.forme === 'image').map((r) => ({
          id: r.id, v: r.v, deleted: r.deleted, img: r.img, w: r.w, h: r.h, filtre: r.filtre,
          ox: r.ox, oy: r.oy, drawZoom: r.drawZoom, order: r.order, layerId: r.layerId,
          mType: Object.prototype.toString.call(r.m), m: r.m instanceof Float64Array ? Array.from(r.m) : null,
          cles: Object.keys(r).sort(),
        })),
        nRecs: recs.length,
        originaux: imgs.map((r) => ({ img: r.img, usages: r.usages ?? null, taille: r.octets instanceof Blob ? r.octets.size : null })),
      }
    } finally {
      db.close()
    }
  }, nom)

/** Un enregistrement posé BRUT (`mTab` → Float64Array, dans la page). */
const ecrireBrut = (page, rec, nom = BASE) =>
  page.evaluate(async ([r, n]) => {
    if (Array.isArray(r.mTab)) {
      r.m = Float64Array.from(r.mTab)
      delete r.mTab
    }
    const db = await new Promise((res, rej) => {
      const q = indexedDB.open(n)
      q.onsuccess = () => res(q.result)
      q.onerror = () => rej(q.error)
    })
    try {
      await new Promise((res, rej) => {
        const tx = db.transaction('strokes', 'readwrite')
        tx.objectStore('strokes').put(r)
        tx.oncomplete = () => res()
        tx.onerror = () => rej(tx.error)
      })
    } finally {
      db.close()
    }
  }, [rec, nom])

/** Le centre écran d'un point MONDE, relu à chaque appel (leçon n°46). */
const ecran = (page, wx, wy) =>
  page.evaluate(([x, y]) => [window.__encre.camera.worldToScreenX(x, y), window.__encre.camera.worldToScreenY(x, y)], [wx, wy])

async function tap(page, cdp, wx, wy) {
  const [x, y] = await ecran(page, wx, wy)
  const gene = await obstacle(page, [[x, y]])
  if (gene !== null) throw new Error(`tap bloqué : ${gene}`)
  await geste(cdp, [[x, y, 0.5]], { type: 'pen' })
  await frame(page, 4)
}

const selectionIds = async (page) => {
  const r = await api(page, 'document.selection')
  return r?.ok === true ? r.sortie.ids : []
}

async function sansSelection(page) {
  if ((await page.evaluate(() => window.__encre.state().selection)) > 0) {
    await page.keyboard.press('Escape')
    await frame(page, 3)
  }
}

async function pourDesigner(page) {
  await sansSelection(page)
  const t = await choisirOutil(page, 'selection')
  if (t !== 'lasso') throw new Error(`l’outil de sélection n’est pas armé (${t})`)
}

/** Le mode « Trait » de la gomme, par son vrai bouton (cf. `banc-aplat-document`). */
async function gommeAuTrait(page) {
  if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') await choisirOutil(page, 'gomme')
  const ouvert = () => page.evaluate(() => {
    const el = document.getElementById('brosses')
    const r = el?.getBoundingClientRect()
    return r !== undefined && r.width > 0 && r.height > 0
  })
  const basculer = () => page.evaluate(() => document.getElementById('btn-gomme')
    ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true })))
  for (let i = 0; i < 3 && !(await ouvert()); i++) { await basculer(); await page.waitForTimeout(140) }
  await page.evaluate(() => {
    // TG : le bandeau du panneau de la gomme écrit « Trait entier ».
    const b = [...document.querySelectorAll('button')].find((x) => ['Trait', 'Trait entier'].includes(x.textContent?.trim()) && x.offsetParent !== null)
    b?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true }))
  })
  await page.waitForTimeout(120)
  for (let i = 0; i < 3 && (await ouvert()); i++) { await basculer(); await page.waitForTimeout(140) }
  await frame(page, 2)
  return page.evaluate(() => window.__encre.tools.eraserMode)
}

/* ────────────── le lecteur `.encre` ÉCRIT À PART (jamais `lireEncre`) ────────────── */

function decoderEncre(b64s) {
  const brut = zlib.gunzipSync(Buffer.from(b64s, 'base64'))
  const len = brut.readUInt32LE(8)
  const manifeste = JSON.parse(brut.subarray(12, 12 + len).toString('utf8'))
  const region = brut.subarray(12 + len)
  return { manifeste, region, octets: (i) => region.subarray(i.off, i.off + i.n) }
}

const exporterB64 = async (page) => {
  await page.evaluate(() => window.__encre.encreExporter(false))
  return page.evaluate(() => window.__encre.encreOctets())
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU GENRE « IMAGE » DANS LE DOCUMENT (calque-image, T2)', async (j) => {
  const bundles = await fetch(new URL('/__bundles', URL_TESTE)).then((r) => r.json()).catch(() => null)
  j.note(`build testé ${URL_TESTE} · témoin ${URL_TEMOIN ?? '—'} · bundles ${JSON.stringify(bundles)}`)
  j.note(`originaux : A ${sha(ORIG_A).slice(0, 12)} · B ${sha(ORIG_B).slice(0, 12)} · C ${sha(ORIG_C).slice(0, 12)} · D ${sha(ORIG_D).slice(0, 12)}`)

  // Contre-preuve d'instrument : la comparaison au bit VOIT un ulp.
  {
    const u = Float64Array.from(M_A)
    const v = new DataView(u.buffer)
    v.setBigUint64(16, v.getBigUint64(16, true) + 1n, true)
    j.cas('contre-preuve d’instrument · une homographie décalée d’UN ulp passe la comparaison au bit',
      'la comparaison le voit', `au bit : ${memeM(M_A, Array.from(u))}`, memeM(M_A, Array.from(u)), { contrePreuve: true })
  }

  /* ═════ SESSION 0 — une image RELUE DU DISQUE (le rouge du témoin) ═════ */
  // Le build TESTÉ seul : c'est en lançant le banc sur le témoin (ENCRE_URL = HEAD) que ce cas rougit (« perdue »).
  for (const [nomBuild, url] of [['build testé', URL_TESTE]]) {
    if (url === null) {
      j.nonJoue(`0 · ${nomBuild} : une image relue du disque`, 'ENCRE_URL_TEMOIN absent')
      continue
    }
    const { page, fermer } = await ouvrir({ base: url, w: W, h: H })
    try {
      await frame(page, 6)
      const r = await importer(page, ORIG_A, 'a.png')
      await page.evaluate(() => window.__encre.flushEcritures())
      await ecrireBrut(page, {
        forme: 'image', v: 4, id: 0, order: 0, layerId: 0, ox: POSE_A.ox, oy: POSE_A.oy, drawZoom: POSE_A.drawZoom,
        deleted: false, img: sha(ORIG_A), w: 20, h: 10, mTab: M_A, filtre: 'lisse',
      })
      await recharger(page)
      const relu = await page.evaluate(() => {
        const s = window.__encre.strokes.find((x) => !x.deleted && x.forme === 'image')
        return s === undefined ? null : { m: Array.from(s.m), img: s.img, w: s.w, h: s.h }
      })
      const base = await lireBase(page)
      const garde = base?.originaux.some((o) => o.img === sha(ORIG_A)) ?? false
      const attendu = true
      j.cas(`0 · ${nomBuild} : une image RELUE DU DISQUE est au document après rechargement, homographie AU BIT, original gardé`,
        attendu ? 'une image au bit · original gardé' : 'rouge attendu : perdue au rechargement',
        `import ${r?.ok} · ${relu === null ? 'PERDUE au rechargement' : `au bit ${memeM(relu.m, M_A)} · ${relu.w}×${relu.h}`} · original ${garde ? 'gardé' : 'absent'}`,
        relu !== null && memeM(relu.m, M_A) && relu.img === sha(ORIG_A) && garde)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION 1 — profil neuf, persistance allumée ═════ */
  let fichier = null
  sessionUn: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const crochet = await page.evaluate(() => typeof window.__encre.poserImage === 'function' && typeof window.__encre.image === 'function')
      j.cas('prémisse · les crochets `__encre.poserImage` et `__encre.image` existent', 'présents', crochet ? 'présents' : 'ABSENTS', crochet)
      if (!crochet) break sessionUn

      /* ── A. la pose ── */
      const rA = await importer(page, ORIG_A, 'photo-a.png')
      const rB = await importer(page, ORIG_B, 'orphelin-b.png')
      const refus = await page.evaluate((i) => window.__encre.poserImage({ img: i }), 'f'.repeat(64))
      j.cas('A · poser une image dont l’ORIGINAL n’est pas au magasin : refus nommé, rien de posé',
        'refus « original absent »', JSON.stringify(refus), refus?.ok === false && /original absent/.test(refus.raison))
      const pose = await poser(page, rA.img, POSE_A)
      const a0 = pose?.ok ? await image(page, pose.id) : null
      const idA = pose?.id
      j.cas('A · le crochet pose l’image : empreinte, taille de l’original, homographie AU BIT, filtre « lisse »',
        `img ${sha(ORIG_A).slice(0, 12)} · 20 × 10 · m au bit · lisse`,
        a0 === null ? JSON.stringify(pose) : `img ${a0.img.slice(0, 12)} · ${a0.w} × ${a0.h} · m au bit ${memeM(a0.m, M_A)} · ${a0.filtre}`,
        a0 !== null && a0.img === sha(ORIG_A) && a0.w === 20 && a0.h === 10 && memeM(a0.m, M_A) && a0.filtre === 'lisse' &&
          a0.originX === POSE_A.ox && a0.originY === POSE_A.oy && a0.drawZoom === POSE_A.drawZoom)
      const coins = a0 === null ? null : coinsMonde(a0)
      const bbox = coins === null ? null : [Math.min(...coins.map((c) => c[0])), Math.min(...coins.map((c) => c[1])), Math.max(...coins.map((c) => c[0])), Math.max(...coins.map((c) => c[1]))]
      const ecartBbox = bbox === null ? Infinity : Math.max(Math.abs(bbox[0] - a0.wx0), Math.abs(bbox[1] - a0.wy0), Math.abs(bbox[2] - a0.wx1), Math.abs(bbox[3] - a0.wy1))
      j.cas('A · son emprise est celle de son QUADRILATÈRE (coins de l’homographie, sans marge)', 'écart < 1e−9',
        ecartBbox.toExponential(2), ecartBbox < 1e-9)
      await page.evaluate(() => { const c = window.__encre.camera; c.tx += 30; c.ty -= 20; c.tzoom *= 1.6 })
      await frame(page, 20)
      await page.evaluate(() => { const c = window.__encre.camera; c.tx -= 30; c.ty += 20; c.tzoom /= 1.6 })
      await frame(page, 20)
      const aR = await image(page, idA)
      j.cas('A · aucun chemin de rendu ne la prend avant T3 (ni file, ni mesh), caméra en mouvement, aucune erreur',
        'queued false · mesh false · 0 erreur', `queued ${aR?.queued} · mesh ${aR?.mesh} · erreurs ${erreurs.length}`,
        aR !== null && aR.queued === false && aR.mesh === false && erreurs.length === 0)
      await page.evaluate(() => window.__encre.flushEcritures())
      const baseA = await lireBase(page)
      const recA = baseA?.images.find((r) => r.id === idA) ?? null
      j.cas('A · l’enregistrement : forme image, v 4, homographie en FLOAT64ARRAY au bit, sans couleur ni brosse',
        'v4 · Float64Array au bit · base v2',
        recA === null ? 'absent du disque' : `v${recA.v} · ${recA.mType} · au bit ${memeM(recA.m, M_A)} · clefs ${recA.cles.join(',')} · base v${baseA.version}`,
        recA !== null && recA.v === 4 && recA.mType === '[object Float64Array]' && memeM(recA.m, M_A) && baseA.version === 2 &&
          !recA.cles.includes('color') && !recA.cles.includes('brush') && !recA.cles.includes('points'))

      /* ── B. rechargement ── */
      await recharger(page)
      const ids = await vivantes(page)
      const aB = ids.length === 1 ? await image(page, ids[0]) : null
      const baseB = await lireBase(page)
      j.cas('B · l’image SURVIT AU RECHARGEMENT au bit (homographie, origine, drawZoom, empreinte, taille, filtre, ordre, calque)',
        'une image, identique au bit',
        aB === null ? `images ${JSON.stringify(ids)}` : `au bit ${memeM(aB.m, M_A)} · origine ${aB.originX}, ${aB.originY} · dz ${aB.drawZoom} · order ${aB.order}/${a0.order}`,
        aB !== null && memeM(aB.m, M_A) && aB.originX === POSE_A.ox && aB.originY === POSE_A.oy && aB.drawZoom === POSE_A.drawZoom &&
          aB.img === a0.img && aB.w === 20 && aB.h === 10 && aB.filtre === 'lisse' && aB.order === a0.order && aB.layerId === a0.layerId)
      j.cas('B · l’original DÉSIGNÉ par l’image est GARDÉ par son genre ; l’orphelin B est purgé',
        'A gardé · B purgé',
        `${baseB?.originaux.map((o) => o.img.slice(0, 8)).join(', ')}`,
        baseB !== null && baseB.originaux.some((o) => o.img === rA.img) && !baseB.originaux.some((o) => o.img === rB.img))
      const id = aB?.id ?? idA

      /* ── C. annuler / rétablir ── */
      const poseUndo = await poser(page, rA.img, { m: M_A, ox: 600, oy: 400, drawZoom: 1 })
      const annule = await api(page, 'historique.annuler')
      const u1 = await image(page, poseUndo.id)
      const retabli = await api(page, 'historique.retablir')
      const u2 = await image(page, poseUndo.id)
      j.cas('C · ⌘Z retire l’image posée, ⇧⌘Z la rend AU BIT', 'annulée → deleted · rétablie → vivante au bit',
        `annuler ${annule?.ok} → deleted ${u1?.deleted} · rétablir ${retabli?.ok} → deleted ${u2?.deleted}, au bit ${u2 ? memeM(u2.m, M_A) : '—'}`,
        annule?.ok === true && u1?.deleted === true && retabli?.ok === true && u2?.deleted === false && memeM(u2.m, M_A))
      await api(page, 'historique.annuler')

      /* ── C. déplacer et tourner par la façade ── */
      const avMv = await image(page, id)
      const nom = await api(page, 'objets.nommer', { ids: [id], nom: 'photo-a' })
      const mv = await api(page, 'objets.modifier', { nom: 'photo-a', deplacer: { dx: 37, dy: -21 } })
      const apMv = await image(page, id)
      j.cas('C · déplacer : l’origine glisse, l’homographie ne bouge pas d’un bit, l’emprise suit',
        'Δ ≠ 0 · m au bit · wx0 − ox constant',
        `nommer ${nom?.ok} · modifier ${mv?.ok} · Δ ${(apMv.originX - avMv.originX).toFixed(3)}, ${(apMv.originY - avMv.originY).toFixed(3)} · m au bit ${memeM(apMv.m, avMv.m)}`,
        nom?.ok === true && mv?.ok === true && Math.abs(apMv.originX - avMv.originX) > 1 && memeM(apMv.m, avMv.m) &&
          Math.abs((apMv.wx0 - apMv.originX) - (avMv.wx0 - avMv.originX)) < 1e-9)
      await api(page, 'historique.annuler')
      const rtMv = await image(page, id)
      j.cas('C · ⌘Z du déplacement rend l’origine', 'écart < 1e−9',
        `${Math.abs(rtMv.originX - avMv.originX).toExponential(2)}`, Math.abs(rtMv.originX - avMv.originX) < 1e-9 && Math.abs(rtMv.originY - avMv.originY) < 1e-9)
      const rot = await api(page, 'objets.modifier', { nom: 'photo-a', rotation: 90 })
      const apRot = await image(page, id)
      const cAv = coinsMonde(avMv)
      const cAp = coinsMonde(apRot)
      // Un quart de tour autour d'un centre : chaque arête tourne de 90° — le
      // vecteur coin0→coin1 devient sa perpendiculaire, de même longueur.
      const e0 = [cAv[1][0] - cAv[0][0], cAv[1][1] - cAv[0][1]]
      const e1 = [cAp[1][0] - cAp[0][0], cAp[1][1] - cAp[0][1]]
      const ecartRot = Math.min(Math.hypot(e1[0] + e0[1], e1[1] - e0[0]), Math.hypot(e1[0] - e0[1], e1[1] + e0[0]))
      j.cas('C · tourner d’un quart de tour : homographie NEUVE, COMPOSÉE (chaque arête de l’image tourne de 90°, longueur gardée)',
        'm changée · arête tournée < 1e−6',
        `modifier ${rot?.ok} · m changée ${!memeM(apRot.m, avMv.m)} · écart ${ecartRot.toExponential(2)}`,
        rot?.ok === true && !memeM(apRot.m, avMv.m) && ecartRot < 1e-6)
      await api(page, 'historique.annuler')
      const rtRot = await image(page, id)
      j.cas('C · ⌘Z de la rotation rend l’homographie AU BIT (re-swap, jamais la matrice inverse)', 'm et origine au bit',
        `m au bit ${memeM(rtRot.m, avMv.m)} · origine ${rtRot.originX === rtMv.originX}`,
        memeM(rtRot.m, avMv.m) && rtRot.originX === rtMv.originX && rtRot.originY === rtMv.originY)

      /* ── C. pioche et lasso : ENTIÈRE ── */
      const centre = coinsMonde(rtRot).reduce((acc, c) => [acc[0] + c[0] / 4, acc[1] + c[1] / 4], [0, 0])
      await pourDesigner(page)
      await tap(page, cdp, centre[0], centre[1])
      const selTap = await selectionIds(page)
      await pourDesigner(page)
      j.cas('C · pioche : un tap au centre de son quadrilatère prend l’image', `contient ${id}`, JSON.stringify(selTap), selTap.includes(id))
      const b = [rtRot.wx0 - 30, rtRot.wy0 - 30, rtRot.wx1 + 30, rtRot.wy1 + 30]
      const pts = []
      for (const [wx, wy] of [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]) pts.push(await ecran(page, wx, wy))
      const lasso = contour(pts, 10)
      const geneL = await obstacle(page, lasso)
      if (geneL !== null) throw new Error(`lasso bloqué : ${geneL}`)
      await geste(cdp, lasso, { type: 'pen' })
      await frame(page, 6)
      const selLasso = await selectionIds(page)
      await sansSelection(page)
      j.cas('C · un lasso qui l’entoure la prend ENTIÈRE', `contient ${id}`, JSON.stringify(selLasso), selLasso.includes(id))

      /* ── C. la gomme au trait ne l'efface pas ── */
      const mode = await gommeAuTrait(page)
      await reglerTaille(page, 8)
      const [p0, p1] = [await ecran(page, centre[0] - 20, centre[1]), await ecran(page, centre[0] + 20, centre[1])]
      await geste(cdp, segment(p0[0], p0[1], p1[0], p1[1], 16, 0.8), { type: 'pen' })
      await frame(page, 6)
      const apGomme = await image(page, id)
      j.cas('C · la gomme AU TRAIT passée sur l’image ne l’efface pas (spec Q5)', 'mode stroke · vivante',
        `mode ${mode} · deleted ${apGomme?.deleted}`, mode === 'stroke' && apGomme?.deleted === false)
      await choisirOutil(page, 'stylo')

      /* ── C. Distort, par le vrai geste, sur une image DROITE ── */
      const rC = await importer(page, ORIG_C, 'photo-c.png')
      const poseC = await poser(page, rC.img, POSE_C)
      const c0 = await image(page, poseC.id)
      const bc = [c0.wx0 - 20, c0.wy0 - 20, c0.wx1 + 20, c0.wy1 + 20]
      const ptsC = []
      for (const [wx, wy] of [[bc[0], bc[1]], [bc[2], bc[1]], [bc[2], bc[3]], [bc[0], bc[3]], [bc[0], bc[1]]]) ptsC.push(await ecran(page, wx, wy))
      await pourDesigner(page)
      await geste(cdp, contour(ptsC, 10), { type: 'pen' })
      await frame(page, 6)
      const selDist = await selectionIds(page)
      await cliquerBarreSelection(page, 'btn-xform-distort')
      await frame(page, 3)
      const coinNw = await page.evaluate(() => { const p = window.__encre.poignees(); return p === null ? null : p.nw })
      let apDist = null
      let annDist = null
      let refDist = null
      if (coinNw !== null) {
        const chemin = segment(coinNw[0], coinNw[1], coinNw[0] + 46, coinNw[1] + 28, 12, 0.5)
        const geneD = await obstacle(page, chemin)
        if (geneD !== null) throw new Error(`poignée de Distort masquée : ${geneD}`)
        await geste(cdp, chemin)
        await frame(page, 5)
        apDist = await image(page, poseC.id)
        await api(page, 'historique.annuler')
        annDist = await image(page, poseC.id)
        await api(page, 'historique.retablir')
        refDist = await image(page, poseC.id)
      }
      await sansSelection(page)
      const zCam = await page.evaluate(() => window.__encre.camera.zoom)
      const cAvD = coinsMonde(c0)
      const cApD = apDist === null ? null : coinsMonde(apDist)
      const d0 = cApD === null ? null : [cApD[0][0] - cAvD[0][0], cApD[0][1] - cAvD[0][1]]
      const fixes = cApD === null ? Infinity : Math.max(...[1, 2, 3].map((k) => Math.hypot(cApD[k][0] - cAvD[k][0], cApD[k][1] - cAvD[k][1])))
      j.cas('C · Distort (coin nw tiré de 46, 28 px) : le coin (0, 0) de l’image suit la poignée, les trois autres restent — homographie COMPOSÉE, projective',
        `sélection [C] · Δnw ≈ (${(46 / zCam).toFixed(1)}, ${(28 / zCam).toFixed(1)}) · coins fixes < 1e−3 · m projective`,
        coinNw === null ? `aucune poignée (sélection ${JSON.stringify(selDist)})` :
          `sélection ${JSON.stringify(selDist)} · Δnw (${d0?.map((v) => v.toFixed(2)).join(', ')}) · coins fixes ${fixes.toExponential(1)} · m6,m7 ${apDist?.m[6].toExponential(1)}, ${apDist?.m[7].toExponential(1)}`,
        coinNw !== null && JSON.stringify(selDist) === JSON.stringify([poseC.id]) && apDist !== null &&
          Math.abs(d0[0] - 46 / zCam) < 2 / zCam && Math.abs(d0[1] - 28 / zCam) < 2 / zCam && fixes < 1e-3 &&
          (apDist.m[6] !== 0 || apDist.m[7] !== 0))
      j.cas('C · ⌘Z du Distort rend l’image AU BIT, ⇧⌘Z le distordu AU BIT', 'annulé ≡ avant · rétabli ≡ distordu',
        annDist === null ? '—' : `⌘Z ${memeM(annDist.m, c0.m) && annDist.originX === c0.originX} · ⇧⌘Z ${memeM(refDist.m, apDist.m) && refDist.drawZoom === apDist.drawZoom}`,
        annDist !== null && memeM(annDist.m, c0.m) && annDist.originX === c0.originX && annDist.drawZoom === c0.drawZoom &&
          memeM(refDist.m, apDist.m) && refDist.originX === apDist.originX && refDist.drawZoom === apDist.drawZoom)
      await api(page, 'historique.annuler')

      /* ── D. calques ── */
      const lA = rtRot.layerId
      const avDup = await vivantes(page)
      await page.evaluate((l) => window.__encre.layerHooks.onDuplicate(l), lA)
      await frame(page, 3)
      const apDup = await vivantes(page)
      const neuves = await Promise.all(apDup.filter((i) => !avDup.includes(i)).map((i) => image(page, i)))
      const copieA = neuves.find((c) => c !== null && memeM(c.m, rtRot.m)) ?? null
      j.cas('D · dupliquer le calque recrée l’image EN IMAGE : MÊME empreinte (zéro octet de plus), homographie au bit, calque neuf',
        'une copie, même img, m au bit, autre calque',
        copieA === null ? `neuves ${JSON.stringify(neuves.map((c) => c?.id))}` : `img ${copieA.img === rtRot.img ? 'même' : 'AUTRE'} · calque ${copieA.layerId} ≠ ${lA}`,
        copieA !== null && copieA.img === rtRot.img && copieA.layerId !== lA)
      await api(page, 'historique.annuler')
      j.cas('D · ⌘Z de la duplication retire la copie', 'images d’avant', JSON.stringify(await vivantes(page)),
        JSON.stringify(await vivantes(page)) === JSON.stringify(avDup))
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await frame(page, 2)
      const lHaut = await page.evaluate(() => window.__encre.state().actif)
      const poseF = await poser(page, rA.img, { m: M_A, ox: -500, oy: 300, drawZoom: 2 })
      const f0 = await image(page, poseF.id)
      await page.evaluate((l) => window.__encre.layerHooks.onMergeDown(l), f0.layerId)
      await frame(page, 3)
      const apFus = await Promise.all((await vivantes(page)).map((i) => image(page, i)))
      const fusionnee = apFus.filter((c) => c !== null && c.originX === -500 && memeM(c.m, M_A))
      const f1 = await image(page, poseF.id)
      j.cas('D · fusion NEUTRE vers le bas : l’image renaît sur le calque du dessous (même empreinte, au bit), l’original de calque part',
        'une copie au dessous · posée effacée',
        `posée sur ${f0.layerId} (actif ${lHaut}) · copies ${fusionnee.map((c) => `#${c.id}@${c.layerId}`).join(',')} · posée deleted ${f1?.deleted}`,
        f0.layerId === lHaut && fusionnee.length === 1 && fusionnee[0].layerId !== f0.layerId && fusionnee[0].img === rA.img && f1?.deleted === true)
      await api(page, 'historique.annuler')
      const f2 = await image(page, poseF.id)
      j.cas('D · ⌘Z de la fusion rend l’image à son calque', 'vivante sur son calque',
        `deleted ${f2?.deleted} @${f2?.layerId}`, f2?.deleted === false && f2?.layerId === f0.layerId)
      await page.evaluate((l) => window.__encre.layerHooks.onClear(l), f0.layerId)
      const f3 = await image(page, poseF.id)
      await api(page, 'historique.annuler')
      const f4 = await image(page, poseF.id)
      j.cas('D · vider le calque efface l’image, ⌘Z la rend au bit', 'effacée puis vivante au bit',
        `vider → deleted ${f3?.deleted} · ⌘Z → deleted ${f4?.deleted}, au bit ${f4 ? memeM(f4.m, M_A) : '—'}`,
        f3?.deleted === true && f4?.deleted === false && memeM(f4.m, M_A))

      /* ── D. supprimée puis rechargée : objet ET original purgés ── */
      const rD = await importer(page, ORIG_D, 'supprimee-d.png')
      const poseD = await poser(page, rD.img, { m: M_C, ox: 0, oy: 500, drawZoom: 1 })
      await api(page, 'objets.nommer', { ids: [poseD.id], nom: 'photo-d' })
      const supp = await api(page, 'objets.supprimer', { nom: 'photo-d' })
      const dSupp = await image(page, poseD.id)
      await page.evaluate(() => window.__encre.flushEcritures())
      const avPurge = await lireBase(page)
      await recharger(page)
      const apPurge = await lireBase(page)
      j.cas('D · une image SUPPRIMÉE : au rechargement, son enregistrement ET son original (qu’elle était seule à désigner) sont purgés ; A reste',
        'D supprimée · original D parti · A gardé',
        `supprimer ${supp?.ok} → deleted ${dSupp?.deleted} · originaux avant ${avPurge.originaux.length}, après ${apPurge.originaux.map((o) => o.img.slice(0, 8)).join(', ')} · enregistrements image ${apPurge.images.length}`,
        supp?.ok === true && dSupp?.deleted === true && avPurge.originaux.some((o) => o.img === rD.img) &&
          !apPurge.originaux.some((o) => o.img === rD.img) && apPurge.originaux.some((o) => o.img === rA.img) &&
          !apPurge.images.some((r) => r.img === rD.img))

      /* ── E. le `.encre` ── */
      fichier = await exporterB64(page)
      const f = fichier === null ? null : decoderEncre(fichier)
      const objets = f === null ? [] : f.manifeste.strokes.filter((s) => s.forme === 'image')
      const objA = objets.find((s) => s.img === rA.img && s.ox === POSE_A.ox) ?? null
      const origA = f?.manifeste.images?.find((i) => i.img === rA.img) ?? null
      j.cas('E · le `.encre` : v3, l’image au manifeste (homographie AU BIT par JSON, empreinte, taille, filtre), son original dans la région (SHA vérifié)',
        'v3 · objet image au bit · original A présent, SHA = img',
        f === null ? 'pas de fichier' : `v${f.manifeste.version} · ${objets.length} image(s) · m au bit ${objA ? memeM(objA.m, M_A) : '—'} · original ${origA ? (sha(f.octets(origA)) === rA.img ? 'SHA ok' : 'SHA FAUX') : 'ABSENT'}`,
        f !== null && f.manifeste.version === 3 && objA !== null && memeM(objA.m, M_A) && objA.w === 20 && objA.h === 10 &&
          objA.filtre === 'lisse' && origA !== null && sha(f.octets(origA)) === rA.img && !('off' in objA))

      /* ── F. Galerie ── */
      const g0 = await page.evaluate(() => window.__encre.galerie())
      await page.evaluate((idDoc) => window.__encre.galerieOps.dupliquer(idDoc), g0.courant)
      const g1 = await page.evaluate(() => window.__encre.galerie())
      const copie = g1.docs.find((d) => !g0.docs.some((x) => x.id === d.id)) ?? null
      const baseCopie = copie === null ? null : await lireBase(page, copie.base)
      j.cas('F · DUPLIQUER (Galerie) emporte les objets image ET leurs originaux', 'images et original A dans la copie',
        baseCopie === null ? 'copie introuvable' : `${baseCopie.images.filter((r) => !r.deleted).length} image(s) · originaux ${baseCopie.originaux.map((o) => o.img.slice(0, 8)).join(', ')}`,
        baseCopie !== null && baseCopie.images.some((r) => r.img === rA.img && !r.deleted) && baseCopie.originaux.some((o) => o.img === rA.img))
      if (copie !== null) {
        await page.evaluate((idc) => window.__encre.galerieOps.ouvrir(idc), copie.id)
        await frame(page, 6)
        const ouverte = await vivantes(page)
        const baseOuverte = await lireBase(page, copie.base)
        j.cas('F · la copie OUVERTE garde ses images et leurs originaux (désignés, jamais purgés)', 'images présentes · A gardé',
          `${ouverte.length} image(s) · originaux ${baseOuverte?.originaux.map((o) => o.img.slice(0, 8)).join(', ')}`,
          ouverte.length > 0 && baseOuverte !== null && baseOuverte.originaux.some((o) => o.img === rA.img))
      }
      j.cas('aucune erreur de page pendant la session', '0', erreurs.join(' | ').slice(0, 200) || '0', erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION 2 — le `.encre` réimporté dans un profil NEUF ═════ */
  if (fichier !== null) {
    const { page, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const imp = await page.evaluate((b) => window.__encre.encreImporter(b), fichier)
      await frame(page, 4)
      const ids = await vivantes(page)
      const ims = await Promise.all(ids.map((i) => image(page, i)))
      const a = ims.find((x) => x !== null && x.originX === POSE_A.ox && memeM(x.m, M_A)) ?? null
      await page.evaluate(() => window.__encre.flushEcritures())
      const base = await lireBase(page)
      j.cas('E · RÉIMPORTÉ dans un profil neuf : l’image au bit, et son original VERSÉ au magasin (avant l’objet)',
        'import ok · image au bit · original A dans la base',
        `import ${imp?.ok ? 'ok' : imp?.refus} · ${ids.length} image(s) · A au bit ${a !== null} · originaux ${base?.originaux.map((o) => o.img.slice(0, 8)).join(', ')}`,
        imp?.ok === true && a !== null && base !== null && base.originaux.some((o) => o.img === sha(ORIG_A)))
      await recharger(page)
      const apres = await vivantes(page)
      const baseR = await lireBase(page)
      j.cas('E · rechargé : l’image et son original survivent (désigné, gardé par la purge)', 'images · A gardé',
        `${apres.length} image(s) · originaux ${baseR?.originaux.map((o) => o.img.slice(0, 8)).join(', ')}`,
        apres.length === ids.length && apres.length > 0 && baseR !== null && baseR.originaux.some((o) => o.img === sha(ORIG_A)))
    } finally {
      await fermer()
    }
  } else j.nonJoue('E · réimport dans un profil neuf', 'aucun fichier exporté en session 1')

  /* ═════ SESSION R — le REPLI d'une bascule ratée ne purge RIEN (garde T2) ═════ */
  sessionR: {
    const { page, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      if (!(await page.evaluate(() => typeof window.__encre.poserImage === 'function'))) {
        j.nonJoue('R · le repli d’une bascule ratée', 'crochet `__encre.poserImage` absent (build sans T2)')
        break sessionR
      }
      const g0 = await page.evaluate(() => window.__encre.galerie())
      const idA = g0.courant
      const baseA = g0.docs.find((d) => d.id === idA)?.base ?? BASE
      await page.evaluate(() => window.__encre.galerieOps.nouveau())
      await frame(page, 6)
      const g1 = await page.evaluate(() => window.__encre.galerie())
      const idB = g1.courant
      const baseB = g1.docs.find((d) => d.id === idB)?.base ?? null
      await page.evaluate((i) => window.__encre.galerieOps.ouvrir(i), idA)
      await frame(page, 6)
      const rE = await importer(page, ORIG_E, 'repli-e.png')
      const poseE = await poser(page, rE.img, { m: M_C, ox: 0, oy: 0, drawZoom: 1 })
      await page.evaluate(() => window.__encre.flushEcritures())
      const annule = await api(page, 'historique.annuler')
      const e1 = await image(page, poseE.id)
      await page.evaluate(() => window.__encre.flushEcritures())
      // B devient ILLISIBLE pour ce build : une base v3 (« version plus récente »).
      await page.evaluate((b) => new Promise((res) => {
        const q = indexedDB.open(b, 3)
        q.onupgradeneeded = () => {}
        q.onsuccess = () => { q.result.close(); res(null) }
        q.onerror = () => res(null)
      }), baseB)
      await page.evaluate((i) => window.__encre.galerieOps.ouvrir(i).catch(() => null), idB)
      await frame(page, 6)
      const g2 = await page.evaluate(() => window.__encre.galerie())
      const apresRepli = await lireBase(page, baseA)
      j.cas('R · prémisse : la bascule vers une base « plus récente » est REFUSÉE, A reste ouvert (repli), l’image annulée en mémoire',
        'courant = A · image effacée',
        `courant ${g2.courant === idA ? 'A' : g2.courant} · annuler ${annule?.ok} → deleted ${e1?.deleted} · base B ${baseB}`,
        baseB !== null && g2.courant === idA && annule?.ok === true && e1?.deleted === true)
      const retabli = await api(page, 'historique.retablir')
      const e2 = await image(page, poseE.id)
      const octets = await page.evaluate((i) => window.__encre.images.octets(i), rE.img)
      j.cas('R · le repli NE PURGE PAS en session : l’original de l’image annulée reste au magasin, ⇧⌘Z la rend AVEC sa photo',
        'original E au disque après le repli · ⇧⌘Z → vivante · octets lisibles',
        `après repli : originaux ${apresRepli?.originaux.map((o) => o.img.slice(0, 8)).join(', ') || '∅'} · rétablir ${retabli?.ok} → deleted ${e2?.deleted} · octets ${octets === null ? 'PERDUS' : 'lisibles'}`,
        apresRepli !== null && apresRepli.originaux.some((o) => o.img === rE.img) && retabli?.ok === true && e2?.deleted === false && octets !== null)
      await page.evaluate(() => window.__encre.flushEcritures())
      await recharger(page)
      const apres = await vivantes(page)
      const baseR = await lireBase(page, baseA)
      j.cas('R · rechargé : l’image rétablie et son original sont là (désigné, gardé)', 'une image · original E gardé',
        `${apres.length} image(s) · originaux ${baseR?.originaux.map((o) => o.img.slice(0, 8)).join(', ') || '∅'}`,
        apres.length === 1 && baseR !== null && baseR.originaux.some((o) => o.img === rE.img))
      j.note(`R · erreurs de page pendant la session : ${erreurs.length === 0 ? '0' : erreurs.join(' | ').slice(0, 300)}`)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION G — les gardes de la relecture : −0, Distort aplati, plafond aux copies ═════ */
  sessionG: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    const illisibles = []
    page.on('console', (m) => { if (/illisible/.test(m.text())) illisibles.push(m.text().slice(0, 160)) })
    try {
      await frame(page, 6)
      if (!(await page.evaluate(() => typeof window.__encre.poserImage === 'function'))) {
        j.nonJoue('G · les gardes de la relecture', 'crochet `__encre.poserImage` absent (build sans T2)')
        break sessionG
      }
      // Une caméra EXACTE (centre (0, 0), zoom 1, angle 0) : écran = monde + (W/2, H/2) au bit,
      // ce qui rend le Distort aplati EXACT plus bas (deux arêtes confondues, pas presque).
      await page.evaluate(() => window.__encre.teleporter(0, 0, 0, 1))
      await frame(page, 4)
      const rC = await importer(page, ORIG_C, 'garde-c.png')
      const toastTexte = () => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      const nImages = () => page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted && x.forme === 'image').length)
      const nCalques = () => page.evaluate(() => window.__encre.stack.count())
      const bitsDoc = (id) => page.evaluate((i) => Array.from(new Uint8Array(Float64Array.from(window.__encre.strokes[i].m).buffer))
        .map((b) => b.toString(16).padStart(2, '0')).join(''), id)

      /* ── G1. une rotation de 180° autour de l'origine : aucun −0 au document ── */
      // Centrée sur (0, 0), translation nulle : `a·0 + b·0` avec a, b < 0 vaut −0.
      const poseZ = await poser(page, rC.img, { m: M_C, ox: -40, oy: -40, drawZoom: 1 })
      await api(page, 'objets.nommer', { ids: [poseZ.id], nom: 'demi-tour' })
      const rot = await api(page, 'objets.modifier', {
        nom: 'demi-tour', rotation: 180, echelle: { k: 1, cx: 0, cy: 0 }, cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      })
      const negZ = await page.evaluate((i) => Array.from(window.__encre.strokes[i].m).filter((x) => Object.is(x, -0)).length, poseZ.id)
      const z1 = await image(page, poseZ.id)
      const bZ = await bitsDoc(poseZ.id)
      const fz = decoderEncre(await exporterB64(page))
      const objZ = fz.manifeste.strokes.filter((o) => o.forme === 'image' && o.img === rC.img)
      j.cas('G · une rotation de 180° autour de l’origine n’écrit AUCUN −0 dans l’homographie, et le `.encre` la rend AU BIT',
        'tournée · 0 × −0 · manifeste ≡ document au bit',
        `modifier ${rot?.ok}${rot?.ok ? '' : ` (${JSON.stringify(rot).slice(0, 120)})`} · m changée ${z1 ? !memeM(z1.m, M_C) : '—'} · −0 : ${negZ} · manifeste ${objZ.length === 1 ? (bits64(objZ[0].m) === bZ ? '≡ au bit' : 'DIFFÉRENT au bit') : `${objZ.length} objet(s)`}`,
        rot?.ok === true && z1 !== null && !memeM(z1.m, M_C) && negZ === 0 && objZ.length === 1 && bits64(objZ[0].m) === bZ)

      /* ── G1 bis. une échelle minuscule autour d'un centre LOINTAIN : refusée avant toute écriture ── */
      // k = 1e−6 autour de (1e12, 1e12) — tous deux dans les bornes du schéma : la partie
      // linéaire se mesure au pivot, où 1e12 + 1e−6 s'arrondit à 1e12 (ulp 1,2e−4) — elle vaut
      // ZÉRO, et l'homographie composée est écrasée en un point (déterminant nul).
      const poseK = await poser(page, rC.img, { m: M_C, ox: -40, oy: -200, drawZoom: 1 })
      const k0 = await image(page, poseK.id)
      await api(page, 'objets.nommer', { ids: [poseK.id], nom: 'minuscule' })
      const pasK0 = await page.evaluate(() => window.__encre.history.done?.length ?? null)
      const modK = await api(page, 'objets.modifier', {
        nom: 'minuscule', echelle: { k: 1e-6, cx: 1e12, cy: 1e12 }, cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      })
      const k1 = await image(page, poseK.id)
      const pasK1 = await page.evaluate(() => window.__encre.history.done?.length ?? null)
      j.cas('G · façade : une échelle 1e−6 autour d’un centre à 1e12 (partie linéaire nulle au pivot) est REFUSÉE et dite, AVANT toute écriture : l’image intacte au bit, aucun pas',
        'ok false · entree-invalide « illisible » · m et origine au bit · 0 pas',
        `ok ${modK?.ok} · ${modK?.erreur?.code ?? '—'} « ${(modK?.erreur?.message ?? '').slice(0, 90)} » · au bit ${k1 ? memeM(k1.m, k0.m) && k1.originX === k0.originX && k1.drawZoom === k0.drawZoom : '—'} · pas ${pasK0 === null || pasK1 === null ? '?' : pasK1 - pasK0}`,
        modK?.ok === false && modK.erreur?.code === 'entree-invalide' && /illisible/.test(modK.erreur.message) && k1 !== null &&
          memeM(k1.m, k0.m) && k1.originX === k0.originX && k1.originY === k0.originY && k1.drawZoom === k0.drawZoom &&
          (pasK0 === null || pasK1 === pasK0))

      /* ── G2. un Distort APLATI : refusé et dit, l'image intacte ── */
      const poseF = await poser(page, rC.img, { m: M_C, ox: 200, oy: -40, drawZoom: 1 })
      const f0 = await image(page, poseF.id)
      const bf = [f0.wx0 - 20, f0.wy0 - 20, f0.wx1 + 20, f0.wy1 + 20]
      const ptsF = []
      for (const [wx, wy] of [[bf[0], bf[1]], [bf[2], bf[1]], [bf[2], bf[3]], [bf[0], bf[3]], [bf[0], bf[1]]]) ptsF.push(await ecran(page, wx, wy))
      await pourDesigner(page)
      await geste(cdp, contour(ptsF, 10), { type: 'pen' })
      await frame(page, 6)
      const selF = await selectionIds(page)
      await cliquerBarreSelection(page, 'btn-xform-distort')
      await frame(page, 3)
      const pg = await page.evaluate(() => window.__encre.poignees())
      let f1 = null
      let toastF = ''
      let pas = null
      if (pg !== null && Array.isArray(pg.n) && Array.isArray(pg.s)) {
        const avantPas = await page.evaluate(() => window.__encre.history.done?.length ?? null)
        const chemin = segment(pg.n[0], pg.n[1], pg.s[0], pg.s[1], 12, 0.5)
        const gene = await obstacle(page, chemin)
        if (gene !== null) throw new Error(`poignée n du Distort masquée : ${gene}`)
        await geste(cdp, chemin)
        await frame(page, 5)
        toastF = await toastTexte()
        f1 = await image(page, poseF.id)
        const apresPas = await page.evaluate(() => window.__encre.history.done?.length ?? null)
        pas = avantPas === null || apresPas === null ? null : apresPas - avantPas
      }
      await sansSelection(page)
      j.cas('G · Distort APLATI (l’arête du haut tirée pile sur celle du bas) : REFUSÉ et DIT, l’image intacte au bit, aucun pas d’historique',
        'sélection [F] · toast « illisible » · m, origine, drawZoom au bit · 0 pas',
        pg === null ? `aucune poignée (sélection ${JSON.stringify(selF)})` :
          `sélection ${JSON.stringify(selF)} · n (${pg.n.join(', ')}) → s (${pg.s.join(', ')}) · toast « ${toastF.slice(0, 90)} » · au bit ${f1 ? memeM(f1.m, f0.m) && f1.originX === f0.originX && f1.originY === f0.originY && f1.drawZoom === f0.drawZoom : '—'} · pas ${pas}`,
        JSON.stringify(selF) === JSON.stringify([poseF.id]) && f1 !== null && /illisible/.test(toastF) && memeM(f1.m, f0.m) &&
          f1.originX === f0.originX && f1.originY === f0.originY && f1.drawZoom === f0.drawZoom && (pas === null || pas === 0))

      /* ── G3. le plafond de 128 images, tenu aux copies qui en AJOUTENT ── */
      const lBase = await page.evaluate(() => window.__encre.state().actif)
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await frame(page, 2)
      const lDeux = await page.evaluate(() => window.__encre.state().actif)
      // Deux images sur un calque neuf, sous la main d'un lasso.
      const p1 = await poser(page, rC.img, { m: M_C, ox: -300, oy: 200, drawZoom: 1 })
      const p2 = await poser(page, rC.img, { m: M_C, ox: -200, oy: 200, drawZoom: 1 })
      // Le reste jusqu'au plafond sur le calque de départ, loin des lassos.
      const remplir = await page.evaluate(([img, calque]) => {
        let n = 0
        for (let i = 0; i < 200; i++) {
          if (window.__encre.strokes.filter((x) => !x.deleted && x.forme === 'image').length >= 128) break
          const r = window.__encre.poserImage({ img, ox: 380 + (i % 12) * 10, oy: -380 + Math.floor(i / 12) * 10, calque })
          if (!r.ok) return { n, refus: r.raison }
          n++
        }
        return { n, refus: null }
      }, [rC.img, lBase])
      const n128 = await nImages()
      const refus129 = await poser(page, rC.img, { m: M_C, ox: 0, oy: 300, drawZoom: 1 })
      j.cas('G · prémisse : 128 images au document, la 129e posée au crochet est refusée (plafond de la pose)',
        '128 · refus nommé', `${n128} (remplies ${remplir.n}${remplir.refus ? `, refus ${remplir.refus}` : ''}) · 129e : ${refus129?.ok ? 'POSÉE' : refus129?.raison}`,
        p1?.ok === true && p2?.ok === true && n128 === 128 && refus129?.ok === false && /128/.test(refus129.raison))

      const calquesAvDup = await nCalques()
      await page.evaluate((l) => window.__encre.layerHooks.onDuplicate(l), lDeux)
      await frame(page, 2)
      const toastDup = await toastTexte()
      const nDup = await nImages()
      const calquesDup = await nCalques()
      j.cas('G · plafond : DUPLIQUER un calque à deux images quand le document en a 128 → refusé, DIT, aucun calque créé',
        '128 images · calques inchangés · toast « 128 »',
        `${nDup} image(s) · calques ${calquesAvDup} → ${calquesDup} · toast « ${toastDup.slice(0, 90)} »`,
        nDup === 128 && calquesDup === calquesAvDup && /128 images au plus/.test(toastDup))
      if (calquesDup !== calquesAvDup) await api(page, 'historique.annuler')

      const bd = [-320, 180, -100, 300]
      const ptsD = []
      for (const [wx, wy] of [[bd[0], bd[1]], [bd[2], bd[1]], [bd[2], bd[3]], [bd[0], bd[3]], [bd[0], bd[1]]]) ptsD.push(await ecran(page, wx, wy))
      await pourDesigner(page)
      await geste(cdp, contour(ptsD, 10), { type: 'pen' })
      await frame(page, 6)
      const selD = await selectionIds(page)
      const calquesAvCopie = await nCalques()
      await cliquerBarreSelection(page, 'btn-sel-copier')
      await frame(page, 2)
      const toastCopie = await toastTexte()
      const nCopie = await nImages()
      const calquesCopie = await nCalques()
      j.cas('G · plafond : COPIER deux images vers un calque quand le document en a 128 → refusé, DIT, aucun calque créé',
        `sélection [${p1.id}, ${p2.id}] · 128 images · calques inchangés · toast « 128 »`,
        `sélection ${JSON.stringify(selD)} · ${nCopie} image(s) · calques ${calquesAvCopie} → ${calquesCopie} · toast « ${toastCopie.slice(0, 90)} »`,
        JSON.stringify([...selD].sort((a, b) => a - b)) === JSON.stringify([p1.id, p2.id]) && nCopie === 128 &&
          calquesCopie === calquesAvCopie && /128 images au plus/.test(toastCopie))
      if (calquesCopie !== calquesAvCopie) await api(page, 'historique.annuler')

      // COUPER : autant d'images recréées que retirées — permis au plafond.
      if ((await selectionIds(page)).length === 0) {
        await pourDesigner(page)
        await geste(cdp, contour(ptsD, 10), { type: 'pen' })
        await frame(page, 6)
      }
      const nAvCoupe = await nImages()
      const calquesAvCoupe = await nCalques()
      await cliquerBarreSelection(page, 'btn-sel-couper')
      await frame(page, 2)
      const nCoupe = await nImages()
      const calquesCoupe = await nCalques()
      const lCoupe = await page.evaluate(() => window.__encre.state().actif)
      const surCoupe = await page.evaluate((l) => window.__encre.strokes.filter((x) => !x.deleted && x.forme === 'image' && x.layerId === l).length, lCoupe)
      j.cas('G · plafond : COUPER vers un calque (deux recréées, deux retirées) reste PERMIS au plafond',
        'images inchangées · un calque de plus · deux images dessus',
        `${nAvCoupe} → ${nCoupe} image(s) · calques ${calquesAvCoupe} → ${calquesCoupe} · ${surCoupe} sur le calque coupé`,
        nCoupe === nAvCoupe && calquesCoupe === calquesAvCoupe + 1 && surCoupe === 2)

      // FUSIONNER vers le bas : de même — permis au plafond.
      await page.evaluate((l) => window.__encre.layerHooks.onMergeDown(l), lCoupe)
      await frame(page, 3)
      const nFus = await nImages()
      const calquesFus = await nCalques()
      j.cas('G · plafond : FUSIONNER ce calque vers le bas (deux recréées, deux retirées) reste PERMIS au plafond',
        'images inchangées · un calque de moins',
        `${nCoupe} → ${nFus} image(s) · calques ${calquesCoupe} → ${calquesFus}`,
        nFus === nCoupe && calquesFus === calquesCoupe - 1)

      /* ── G4. rechargé : toutes les images reviennent, aucune « illisible préservée » ── */
      const nAvant = await nImages()
      await page.evaluate(() => window.__encre.flushEcritures())
      await recharger(page)
      const nApres = await nImages()
      j.cas('G · rechargé : toutes les images reviennent, aucune n’est « illisible préservée » (l’écriture n’a jamais été coupée)',
        `${nAvant} images · 0 avertissement « illisible »`,
        `${nApres} image(s) · ${illisibles.length === 0 ? '0 avertissement' : illisibles.join(' | ')}`,
        nApres === nAvant && illisibles.length === 0)
      j.note(`G · erreurs de page pendant la session : ${erreurs.length === 0 ? '0' : erreurs.join(' | ').slice(0, 300)}`)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION 3 — corpus SANS image : témoin ≡ patch, au bit (H) ═════ */
  if (URL_TEMOIN === null) {
    j.nonJoue('H · témoin ≡ patch sur un document sans image', 'ENCRE_URL_TEMOIN absent')
  } else {
    for (const graine of [8000, 100000]) {
      const lire = async (url) => {
        const { page, fermer } = await ouvrir({ base: url, query: `?seed=${graine}`, w: W, h: H })
        try {
          await frame(page, 30)
          await page.waitForTimeout(1200) // fondu de naissance : des ms RÉELLES (leçon n°41)
          await frame(page, 10)
          const b = await exporterB64(page)
          const capture = await page.screenshot({ type: 'png' })
          const emp = await page.evaluate(() => window.__encre.galerieDoc().empreinte)
          return { b, capture, emp }
        } finally {
          await fermer()
        }
      }
      const t = await lire(URL_TEMOIN)
      const p = await lire(URL_TESTE)
      const ft = decoderEncre(t.b)
      const fp = decoderEncre(p.b)
      const sansDate = (m) => JSON.stringify({ ...m, date: '', build: '' })
      j.cas(`H · \`?seed=${graine}\` : le \`.encre\` du patch est celui du témoin À L’OCTET (manifeste hors date/build, région, v1)`,
        'manifestes égaux · régions égales · v1',
        `v${ft.manifeste.version}/v${fp.manifeste.version} · manifeste ${sansDate(ft.manifeste) === sansDate(fp.manifeste) ? 'égal' : 'DIFFÉRENT'} · région ${Buffer.compare(ft.region, fp.region) === 0 ? 'égale' : 'DIFFÉRENTE'}`,
        ft.manifeste.version === 1 && fp.manifeste.version === 1 && sansDate(ft.manifeste) === sansDate(fp.manifeste) &&
          Buffer.compare(ft.region, fp.region) === 0)
      j.cas(`H · \`?seed=${graine}\` : même empreinte de document`, 'égales', `${t.emp} / ${p.emp}`, t.emp === p.emp)
      j.cas(`H · \`?seed=${graine}\` : l’écran du patch est celui du témoin AU PIXEL`, 'octets identiques',
        `${t.capture.length} / ${p.capture.length} o · ${Buffer.compare(t.capture, p.capture) === 0 ? 'identiques' : 'DIFFÉRENTS'}`,
        Buffer.compare(t.capture, p.capture) === 0)
    }
  }
})
