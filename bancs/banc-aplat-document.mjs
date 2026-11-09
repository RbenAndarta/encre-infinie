/**
 * BANC DU GENRE « APLAT » DANS LE DOCUMENT (pot de peinture, tranche T2).
 *
 * ⚠️ CE QU'IL MESURE, ET OÙ IL LE LIT. T2 ne rend RIEN : un aplat ne se voit pas
 * encore (T3). L'oracle est donc le DOCUMENT et le DISQUE, jamais l'écran
 * (leçon n°48) — `__encre.aplat(id)` (l'enregistrement en mémoire), la base
 * IndexedDB relue BRUTE (enregistrements et version), et les octets du `.encre`
 * décodés ici, en Node, par un lecteur écrit À PART du module qui les écrit.
 * La géométrie se compare AU BIT (vues `Uint32` de `Float32`), jamais « à peu
 * près » : un anneau qui dérive d'un ulp au rechargement est un aplat qui bouge.
 *
 * ═══ LES PHASES ═══
 *  A. Un document de TRAITS reste en v1 (base et fichier) — le format ne bouge pas.
 *  B. Un aplat posé par le crochet (`__encre.poserAplat`) : présent, la base
 *     MONTE en v2 à son premier enregistrement, il survit au rechargement au bit.
 *  C. Annuler / rétablir, pioche (point dans la zone, trou compris), lasso
 *     (pris entier), déplacement et rotation par la façade, gomme au passage
 *     (le trou ne touche pas, la bande oui), ⌘Z qui rend tout au bit.
 *  D. Calques : sélection du contenu, duplication, fusion vers le bas,
 *     suppression — et leurs annulations.
 *  E. `.encre` : export v2 relu en Node, réimport au bit ; un GENRE ou une
 *     PEINTURE inconnus refusés « version plus récente », document intact.
 *  F. Base : l'ANCIEN build (témoin, même origine) refuse la v2 sans rien écrire ;
 *     un enregistrement de genre inconnu est PRÉSERVÉ et l'écriture coupée ;
 *     une base v3 est refusée « version plus récente ».
 *  G. Rendu : un aplat dans une vue DENSE ne casse ni les tuiles ni les
 *     exports (PNG, SVG, PDF) ; aucune erreur de page.
 *  H. Corpus sans aplat : le témoin et le patch écrivent le MÊME `.encre` et
 *     rendent le MÊME écran (`?seed=8000`), au bit.
 *
 * Deux URL de la MÊME origine (même IndexedDB) : `ENCRE_URL` (le build testé) et
 * `ENCRE_URL_TEMOIN` (l'ancien build). Sans témoin, les cas qui l'exigent sont
 * déclarés NON JOUÉS (code 3), jamais passés sous silence.
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, cliquerBarreSelection, contour, obstacle, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://127.0.0.1:5461/patch/'
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const BASE = 'encre-infinie'
const W = 1280
const H = 800

/* ─────────────── la géométrie d'essai, ANNONCÉE avant toute mesure ─────────────── */

/** Aplat A : un carré de 300 × 200 px de dessin percé d'un trou de 100 × 100 —
 * deux anneaux, pour que la règle pair-impair et les débuts soient exercés.
 * Des valeurs exactement représentables en f32 : l'entrée EST la vérité. */
const A = {
  anneaux: [0, 0, 300, 0, 300, 200, 0, 200, 100, 50, 200, 50, 200, 150, 100, 150],
  debuts: [0, 4, 8],
  ox: -150,
  oy: -100,
  couleur: '#3a6ea5',
}
/** Aplat B : un triangle, pour l'annulation. */
const B = { anneaux: [0, 0, 80, 0, 40, 60], debuts: [0, 3], ox: 250, oy: 120, couleur: '#c0392b' }

/* ─────────────────────────────── outillage ─────────────────────────────── */

const api = (page, nom, entree = {}) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])

/** Les bits d'une suite de nombres rangée en Float32 — la comparaison AU BIT. */
const bits = (xs) => Array.from(new Uint32Array(Float32Array.from(xs).buffer))
const memesBits = (a, b) => {
  if (a === null || b === null || a.length !== b.length) return false
  const x = bits(a)
  const y = bits(b)
  return x.every((v, i) => v === y[i])
}

const aplat = (page, id) =>
  page.evaluate((i) => (typeof window.__encre.aplat === 'function' ? window.__encre.aplat(i) : null), id)

const docEtat = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const vivants = E.strokes.filter((s) => !s.deleted)
    return {
      vivants: vivants.map((s) => s.id),
      aplats: vivants.filter((s) => s.forme === 'aplat').map((s) => s.id),
      traits: vivants.filter((s) => s.forme === undefined).length,
    }
  })

/**
 * LE BANDEAU ENTIER, lu dans la page : depuis `causeSauvegarde` (main.ts), la
 * ligne VISIBLE résume la cause (« Version incompatible · mets l’application à
 * jour », « Base bloquée · fermez l’autre fenêtre ») et la cause ENTIÈRE est son
 * infobulle (`title`). Les oracles de ce banc cherchaient les mots de la cause
 * dans la seule ligne visible : rouges depuis le résumé, sur HEAD comme ailleurs
 * (dette nommée au 07/11). Ils lisent désormais les deux, séparés par « — ».
 */
/** La base relue BRUTE — ouverte SANS numéro (sa version à elle), refermée tout de
 * suite : une connexion laissée ouverte BLOQUERAIT la montée de l'app. */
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
      const recs = !stores.includes('strokes')
        ? []
        : await new Promise((res, rej) => {
            const tx = db.transaction('strokes', 'readonly')
            const q = tx.objectStore('strokes').getAll()
            tx.oncomplete = () => res(q.result)
            tx.onerror = () => rej(tx.error)
          })
      return {
        version: db.version,
        stores,
        recs: recs.map((r) => ({
          id: r.id,
          forme: r.forme ?? null,
          v: r.v,
          deleted: r.deleted,
          cles: Object.keys(r).sort(),
          anneaux: r.anneaux instanceof Float32Array ? Array.from(r.anneaux) : null,
          anneauxType: r.anneaux === undefined ? null : Object.prototype.toString.call(r.anneaux),
          debuts: r.debuts instanceof Uint32Array ? Array.from(r.debuts) : null,
          peinture: r.peinture ?? null,
          points: r.points instanceof Float32Array ? Array.from(r.points) : null,
          ox: r.ox,
          oy: r.oy,
          order: r.order,
          layerId: r.layerId,
        })),
      }
    } finally {
      db.close()
    }
  }, nom)

/** Un enregistrement posé BRUT dans la base (comme l'aurait fait un build futur). */
const ecrireBrut = (page, rec, nom = BASE) =>
  page.evaluate(async ([r, n]) => {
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

/**
 * VIDE LA SÉLECTION — et SEULEMENT s'il y en a une : depuis T7, Échap sans
 * sélection QUITTE l'outil de sélection (leçon n°155), et le geste suivant
 * dessinerait au lieu de désigner. L'outil est ensuite RE-VÉRIFIÉ (n°83).
 */
async function sansSelection(page) {
  if ((await page.evaluate(() => window.__encre.state().selection)) > 0) {
    await page.keyboard.press('Escape')
    await frame(page, 3)
  }
}

/** L'outil de sélection, vérifié AVANT chaque geste qui désigne. */
async function pourDesigner(page) {
  await sansSelection(page)
  const t = await choisirOutil(page, 'selection')
  if (t !== 'lasso') throw new Error(`l’outil de sélection n’est pas armé (${t})`)
}

/** Le mode « Trait » de la gomme, par son vrai bouton (cf. `banc-verrou-gomme`). */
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

/** Un passage de gomme le long d'un segment MONDE. */
async function gommer(page, cdp, [wx0, wy0], [wx1, wy1]) {
  const [x0, y0] = await ecran(page, wx0, wy0)
  const [x1, y1] = await ecran(page, wx1, wy1)
  const pts = segment(x0, y0, x1, y1, 24, 0.8)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`la gomme ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 6)
}

/* ────────────── le lecteur `.encre` ÉCRIT À PART (jamais `lireEncre`) ────────────── */

function decoderEncre(b64) {
  const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
  const magie = brut.subarray(0, 8).toString('latin1')
  const len = brut.readUInt32LE(8)
  const manifeste = JSON.parse(brut.subarray(12, 12 + len).toString('utf8'))
  const region = brut.subarray(12 + len)
  let h = 2166136261
  for (const o of region) h = Math.imul(h ^ o, 16777619)
  const flottants = (off, n) => Array.from(new Float32Array(region.buffer.slice(region.byteOffset + off, region.byteOffset + off + n * 4)))
  return { magie, manifeste, region, fnv: (h >>> 0).toString(16), flottants }
}

/** Réécrit le manifeste d'un `.encre` (le binaire ne bouge pas : l'empreinte tient). */
function reecrireEncre(b64, muter) {
  const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
  const len = brut.readUInt32LE(8)
  const m = JSON.parse(brut.subarray(12, 12 + len).toString('utf8'))
  muter(m)
  let json = Buffer.from(JSON.stringify(m), 'utf8')
  const bourre = (4 - ((12 + json.length) % 4)) % 4
  json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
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

/** Empreinte du document (géométrie, ordre, calque — anneaux compris). */
const empreinte = (page) => page.evaluate(() => window.__encre.galerieDoc().empreinte)

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU GENRE « APLAT » DANS LE DOCUMENT (pot de peinture, T2)', async (j) => {
  const bundles = await fetch(new URL('/__bundles', URL_TESTE)).then((r) => r.json()).catch(() => null)
  j.note(`build testé ${URL_TESTE} · témoin ${URL_TEMOIN ?? '—'} · bundles servis ${JSON.stringify(bundles)}`)

  // Contre-preuve n°1 : la comparaison AU BIT sait dire non (un ulp suffit) —
  // jouée d'abord, hors page, pour qu'aucun build ne la court-circuite.
  const unUlp = (() => { const f = Float32Array.from(A.anneaux); const u = new Uint32Array(f.buffer); u[5]++; return Array.from(f) })()
  j.cas('contre-preuve n°1 · un anneau décalé d’UN ulp passe la comparaison au bit',
    'la comparaison le voit', `au bit : ${memesBits(A.anneaux, unUlp)}`, memesBits(A.anneaux, unUlp), { contrePreuve: true })

  /* ═════ SESSION 0 — un aplat RELU du disque (la seule entrée que le témoin connaisse) ═════ */
  {
    const { page, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      await page.evaluate(() => window.__encre.flushEcritures())
      // L'enregistrement qu'écrit le patch (`SavedAplat`), posé BRUT dans la base.
      await page.evaluate(([an, de, ox, oy, co]) => new Promise((res, rej) => {
        // `evaluate` sérialise : les tableaux typés se reconstruisent ICI, dans la page.
        const q = indexedDB.open('encre-infinie')
        q.onsuccess = () => {
          const db = q.result
          const tx = db.transaction('strokes', 'readwrite')
          tx.objectStore('strokes').put({
            forme: 'aplat', v: 4, id: 0, order: 0, layerId: 0, alock: false, ox, oy, drawZoom: 1, color: co,
            deleted: false, anneaux: Float32Array.from(an), debuts: Uint32Array.from(de), peinture: { genre: 'unie' },
          })
          tx.oncomplete = () => { db.close(); res(null) }
          tx.onerror = () => { db.close(); rej(tx.error) }
        }
        q.onerror = () => rej(q.error)
      }), [A.anneaux, A.debuts, A.ox, A.oy, A.couleur])
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
      await frame(page, 6)
      const relu = await page.evaluate(() => {
        const s = window.__encre.strokes.find((x) => !x.deleted && x.forme === 'aplat')
        return s === undefined ? null : { anneaux: Array.from(s.anneaux), debuts: Array.from(s.debutsAnneaux) }
      })
      j.cas('0 · un aplat RELU DU DISQUE est au document après rechargement, au bit (rouge sur le témoin : perdu)',
        'un aplat, anneaux et débuts au bit',
        relu === null ? 'PERDU au rechargement' : `anneaux au bit ${memesBits(relu.anneaux, A.anneaux)} · débuts ${JSON.stringify(relu.debuts)}`,
        relu !== null && memesBits(relu.anneaux, A.anneaux) && JSON.stringify(relu.debuts) === JSON.stringify(A.debuts))
    } finally {
      await fermer()
    }
  }

  /* ═════════════════ SESSION 1 — un profil neuf, persistance ALLUMÉE ═════════════════ */
  /** Le `.encre` v2 exporté en session 1 — réimporté en session 1b dans une base NEUVE. */
  let fichierAvecAplats = null
  let empFichier = null

  sessionUn: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const crochet = await page.evaluate(() => typeof window.__encre.poserAplat === 'function')
      j.cas('prémisse · le crochet de banc `__encre.poserAplat` existe', 'une fonction', crochet ? 'présent' : 'ABSENT', crochet)
      if (!crochet) break sessionUn

      /* ── A. un document de TRAITS reste en v1 ── */
      await choisirOutil(page, 'stylo')
      const [tx0, ty0] = await ecran(page, -300, 220)
      const [tx1, ty1] = await ecran(page, -40, 260)
      const ptsTrait = segment(tx0, ty0, tx1, ty1, 20, 0.6)
      const gene = await obstacle(page, ptsTrait)
      if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
      await geste(cdp, ptsTrait, { type: 'pen' })
      await frame(page, 4)
      await page.evaluate(() => window.__encre.flushEcritures())
      const baseA = await lireBase(page)
      const recTrait = baseA?.recs.find((r) => r.forme === null && !r.deleted) ?? null
      j.cas('A · un document de TRAITS reste en base v1, sans magasin neuf',
        'version 1 · stores [meta, strokes]',
        baseA === null ? 'base absente' : `version ${baseA.version} · stores ${JSON.stringify(baseA.stores)}`,
        baseA !== null && baseA.version === 1 && JSON.stringify(baseA.stores) === '["meta","strokes"]')
      j.cas('A · l’enregistrement d’un trait n’a PAS de clef `forme` (disque identique au bit)',
        'v:3, aucune clef forme/anneaux',
        recTrait === null ? 'aucun trait' : `v:${recTrait.v} · clefs ${recTrait.cles.join(',')}`,
        recTrait !== null && recTrait.v === 3 && !recTrait.cles.includes('forme') && !recTrait.cles.includes('anneaux'))

      /* ── B. la pose, la montée, le rechargement ── */
      const pose = await page.evaluate((o) => window.__encre.poserAplat(o), A)
      j.cas('B · le crochet pose l’aplat A', 'ok', JSON.stringify(pose), pose.ok === true)
      const idA = pose.id
      const a0 = await aplat(page, idA)
      j.cas('B · l’aplat A est au DOCUMENT, anneaux et débuts au bit, peinture unie, opaque',
        `anneaux ${A.anneaux.length / 2} sommets · débuts ${JSON.stringify(A.debuts)} · alpha 1`,
        a0 === null ? 'absent' : `sommets ${a0.anneaux.length / 2} · débuts ${JSON.stringify(a0.debuts)} · peinture ${JSON.stringify(a0.peinture)} · alpha ${a0.alpha}`,
        a0 !== null && memesBits(a0.anneaux, A.anneaux) && JSON.stringify(a0.debuts) === JSON.stringify(A.debuts) &&
          a0.peinture.genre === 'unie' && a0.alpha === 1 && a0.color === A.couleur && a0.originX === A.ox && a0.originY === A.oy)
      j.cas('B · son emprise est celle de ses SOMMETS (aucune marge de brosse)',
        'wx0..wx1 = −150..150 · wy0..wy1 = −100..100',
        a0 === null ? '—' : `${a0.wx0}..${a0.wx1} · ${a0.wy0}..${a0.wy1}`,
        a0 !== null && a0.wx0 === -150 && a0.wx1 === 150 && a0.wy0 === -100 && a0.wy1 === 100)
      // Le RENDU (T3) le prend par le CHAMP de chunks, comme un trait : ni resté
      // en file, ni sur un mesh individuel, même caméra en mouvement. (Son rendu
      // au pixel est `banc:aplat-rendu`.) `auChamp` n'existe qu'à partir de T3.
      await page.evaluate(() => { const c = window.__encre.camera; c.tx += 40; c.ty -= 25; c.tzoom *= 1.7 })
      await frame(page, 20)
      await page.evaluate(() => { const c = window.__encre.camera; c.tx -= 40; c.ty += 25; c.tzoom /= 1.7 })
      await frame(page, 20)
      const aRendu = await aplat(page, idA)
      j.cas('B · au rendu, l’aplat est pris par le CHAMP (ni en file, ni sur un mesh), caméra en mouvement',
        'queued false · mesh false · au champ · aucune erreur de page',
        `queued ${aRendu?.queued} · mesh ${aRendu?.mesh} · au champ ${aRendu?.auChamp} · erreurs ${erreurs.length}`,
        aRendu !== null && aRendu.queued === false && aRendu.mesh === false && aRendu.auChamp !== false && erreurs.length === 0)

      await page.evaluate(() => window.__encre.flushEcritures())
      const baseB = await lireBase(page)
      const recA = baseB?.recs.find((r) => r.id === idA) ?? null
      j.cas('B · la base est MONTÉE en v2 au premier aplat, magasin `images` créé',
        'version 2 · stores [images, meta, strokes]',
        baseB === null ? 'base absente' : `version ${baseB.version} · stores ${JSON.stringify(baseB.stores)}`,
        baseB !== null && baseB.version === 2 && JSON.stringify(baseB.stores) === '["images","meta","strokes"]')
      j.cas('B · l’aplat est ÉCRIT : forme aplat, v:4, anneaux Float32 au bit, débuts, peinture',
        'forme aplat · v 4 · anneaux au bit · débuts [0,4,8] · peinture unie',
        recA === null ? 'absent du disque' : `forme ${recA.forme} · v ${recA.v} · ${recA.anneauxType} · débuts ${JSON.stringify(recA.debuts)} · peinture ${JSON.stringify(recA.peinture)}`,
        recA !== null && recA.forme === 'aplat' && recA.v === 4 && memesBits(recA.anneaux, A.anneaux) &&
          JSON.stringify(recA.debuts) === JSON.stringify(A.debuts) && recA.peinture?.genre === 'unie')
      const recTraitB = baseB?.recs.find((r) => r.id === recTrait?.id) ?? null
      j.cas('B · le trait d’avant la montée est INTACT sur le disque (points au bit, mêmes clefs)',
        'mêmes clefs, mêmes points',
        recTraitB === null ? 'disparu' : `clefs ${recTraitB.cles.length} · points ${recTraitB.points?.length}`,
        recTraitB !== null && JSON.stringify(recTraitB.cles) === JSON.stringify(recTrait.cles) && memesBits(recTraitB.points, recTrait.points))

      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
      await frame(page, 6)
      const docR = await docEtat(page)
      const aR = docR.aplats.length === 1 ? await aplat(page, docR.aplats[0]) : null
      j.cas('B · l’aplat SURVIT AU RECHARGEMENT au bit (anneaux, débuts, couleur, ordre, calque)',
        '1 aplat, identique au bit',
        aR === null ? `aplats ${JSON.stringify(docR.aplats)}` : `anneaux au bit ${memesBits(aR.anneaux, A.anneaux)} · débuts ${JSON.stringify(aR.debuts)} · couleur ${aR.color} · order ${aR.order}/${a0.order}`,
        aR !== null && memesBits(aR.anneaux, A.anneaux) && JSON.stringify(aR.debuts) === JSON.stringify(A.debuts) &&
          aR.color === A.couleur && aR.order === a0.order && aR.layerId === a0.layerId && aR.originX === A.ox && aR.originY === A.oy)
      j.cas('B · le trait survit lui aussi', '1 trait', `${docR.traits} trait(s)`, docR.traits === 1)
      const idA2 = aR?.id ?? idA

      /* ── C. annuler / rétablir ── */
      const poseB = await page.evaluate((o) => window.__encre.poserAplat(o), B)
      const idB = poseB.id
      const annule = await api(page, 'historique.annuler')
      const bAnnule = await aplat(page, idB)
      const retabli = await api(page, 'historique.retablir')
      const bRetabli = await aplat(page, idB)
      j.cas('C · ⌘Z retire l’aplat posé, ⇧⌘Z le rend AU BIT',
        'annulé → deleted · rétabli → vivant, anneaux au bit',
        `annuler ${annule?.ok} → deleted ${bAnnule?.deleted} · rétablir ${retabli?.ok} → deleted ${bRetabli?.deleted}, au bit ${bRetabli ? memesBits(bRetabli.anneaux, B.anneaux) : '—'}`,
        annule?.ok === true && bAnnule?.deleted === true && retabli?.ok === true && bRetabli?.deleted === false && memesBits(bRetabli.anneaux, B.anneaux))

      /* ── C. pioche : dans la bande, dans le trou ── */
      const nAvantDesigner = (await docEtat(page)).vivants.length
      await pourDesigner(page)
      await tap(page, cdp, -100, 0) // dans la bande gauche de A
      const selBande = await selectionIds(page)
      await pourDesigner(page)
      await tap(page, cdp, 0, 0) // au centre du TROU de A
      const selTrou = await selectionIds(page)
      await pourDesigner(page)
      j.cas('C · pioche : un tap DANS la zone prend l’aplat, un tap dans son TROU ne le prend pas (pair-impair)',
        `bande → [${idA2}] · trou → sans lui`,
        `bande → ${JSON.stringify(selBande)} · trou → ${JSON.stringify(selTrou)}`,
        selBande.includes(idA2) && !selTrou.includes(idA2))

      /* ── C. lasso : pris ENTIER ── */
      const coins = []
      for (const [wx, wy] of [[-190, -140], [190, -140], [190, 140], [-190, 140], [-190, -140]]) coins.push(await ecran(page, wx, wy))
      const lasso = contour(coins.map(([x, y]) => [x, y]), 10)
      const geneL = await obstacle(page, lasso)
      if (geneL !== null) throw new Error(`lasso bloqué : ${geneL}`)
      await geste(cdp, lasso, { type: 'pen' })
      await frame(page, 6)
      const selLasso = await selectionIds(page)
      await sansSelection(page)
      j.cas('C · un lasso qui entoure l’aplat le prend ENTIER', `contient ${idA2}`, JSON.stringify(selLasso), selLasso.includes(idA2))
      const nApresDesigner = (await docEtat(page)).vivants.length
      j.cas('prémisse · désigner n’a rien DESSINÉ (les gestes sont allés à la sélection)',
        'même nombre d’objets vivants', `${nAvantDesigner} → ${nApresDesigner}`, nAvantDesigner === nApresDesigner)

      /* ── C. déplacement et rotation par la façade (les chemins de production) ── */
      const avantMv = await aplat(page, idA2)
      const nom = await api(page, 'objets.nommer', { ids: [idA2], nom: 'aplat-a' })
      const mv = await api(page, 'objets.modifier', { nom: 'aplat-a', deplacer: { dx: 37, dy: -21 } })
      const apresMv = await aplat(page, idA2)
      const dX = apresMv.originX - avantMv.originX
      const dY = apresMv.originY - avantMv.originY
      j.cas('C · déplacer : l’origine glisse, les anneaux ne bougent pas d’un bit, l’emprise suit',
        'dx ≠ 0 · anneaux au bit · wx0 − ox constant',
        `nommer ${nom?.ok} · modifier ${mv?.ok} · Δ ${dX.toFixed(3)}, ${dY.toFixed(3)} · anneaux au bit ${memesBits(apresMv.anneaux, avantMv.anneaux)}`,
        nom?.ok === true && mv?.ok === true && Math.abs(dX) > 1 && memesBits(apresMv.anneaux, avantMv.anneaux) &&
          Math.abs((apresMv.wx0 - apresMv.originX) - (avantMv.wx0 - avantMv.originX)) < 1e-9)
      await api(page, 'historique.annuler')
      const retourMv = await aplat(page, idA2)
      j.cas('C · ⌘Z du déplacement rend l’origine (à 1e−9 près — l’op rejoue −Δ, comme pour un trait)',
        'origine d’avant',
        `écart ${Math.abs(retourMv.originX - avantMv.originX).toExponential(2)}, ${Math.abs(retourMv.originY - avantMv.originY).toExponential(2)}`,
        Math.abs(retourMv.originX - avantMv.originX) < 1e-9 && Math.abs(retourMv.originY - avantMv.originY) < 1e-9)
      const rot = await api(page, 'objets.modifier', { nom: 'aplat-a', rotation: 90 })
      const apresRot = await aplat(page, idA2)
      const w0 = avantMv.wx1 - avantMv.wx0
      const h0 = avantMv.wy1 - avantMv.wy0
      const w1 = apresRot.wx1 - apresRot.wx0
      const h1 = apresRot.wy1 - apresRot.wy0
      j.cas('C · tourner d’un quart de tour : anneaux NEUFS, emprise permutée (300 × 200 → 200 × 300)',
        'anneaux changés · largeur ↔ hauteur',
        `modifier ${rot?.ok} · ${w0.toFixed(2)}×${h0.toFixed(2)} → ${w1.toFixed(2)}×${h1.toFixed(2)} · anneaux changés ${!memesBits(apresRot.anneaux, avantMv.anneaux)}`,
        rot?.ok === true && !memesBits(apresRot.anneaux, avantMv.anneaux) && Math.abs(w1 - h0) < 1e-3 && Math.abs(h1 - w0) < 1e-3)
      await api(page, 'historique.annuler')
      const retourRot = await aplat(page, idA2)
      j.cas('C · ⌘Z de la rotation rend les anneaux AU BIT (re-swap du snapshot, jamais la matrice inverse)',
        'anneaux au bit · origine au bit',
        `au bit ${memesBits(retourRot.anneaux, avantMv.anneaux)} · origine ${retourRot.originX === retourMv.originX && retourRot.originY === retourMv.originY}`,
        memesBits(retourRot.anneaux, avantMv.anneaux) && retourRot.originX === retourMv.originX && retourRot.originY === retourMv.originY)

      /* ── C. Distort : l'homographie sur les anneaux, par le vrai geste (coin nw tiré) ── */
      // La poignée LÀ OÙ LE MOTEUR LA MET (`__encre.poignees()`), comme
      // `banc-coupe-biais` : jamais une boîte recalculée ici (leçon n°66).
      await pourDesigner(page)
      await geste(cdp, lasso, { type: 'pen' })
      await frame(page, 6)
      const selDist = await selectionIds(page)
      await cliquerBarreSelection(page, 'btn-xform-distort')
      await frame(page, 3)
      const coinNw = await page.evaluate(() => { const p = window.__encre.poignees(); return p === null ? null : p.nw })
      const avantDist = await aplat(page, idA2)
      let apresDist = null
      let annuleDist = null
      let refaitDist = null
      if (coinNw !== null) {
        const chemin = segment(coinNw[0], coinNw[1], coinNw[0] + 46, coinNw[1] + 28, 12, 0.5)
        const geneD = await obstacle(page, chemin)
        if (geneD !== null) throw new Error(`poignée de Distort masquée : ${geneD}`)
        await geste(cdp, chemin)
        await frame(page, 5)
        apresDist = await aplat(page, idA2)
        await api(page, 'historique.annuler')
        annuleDist = await aplat(page, idA2)
        await api(page, 'historique.retablir')
        refaitDist = await aplat(page, idA2)
        await api(page, 'historique.annuler') // la suite du banc veut A d'origine
      }
      await sansSelection(page)
      // Les sommets en MONDE : le coin nw (sommet 0 de l'anneau extérieur) suit la
      // poignée, les trois autres coins de la boîte restent où ils sont (une
      // homographie qui fixe trois coins du quad), et l'emprise est RECALCULÉE
      // depuis les anneaux (min/max des sommets — sans marge).
      const monde = (a) => { const o = []; for (let i = 0; i < a.anneaux.length; i += 2) o.push([a.originX + a.anneaux[i] / a.drawZoom, a.originY + a.anneaux[i + 1] / a.drawZoom]); return o }
      const sAv = monde(avantDist)
      const sAp = apresDist === null ? null : monde(apresDist)
      const zCam = await page.evaluate(() => window.__encre.camera.zoom)
      const d0 = sAp === null ? null : [sAp[0][0] - sAv[0][0], sAp[0][1] - sAv[0][1]]
      const fixes = sAp === null ? Infinity : Math.max(...[1, 2, 3].map((k) => Math.hypot(sAp[k][0] - sAv[k][0], sAp[k][1] - sAv[k][1])))
      const emprise = sAp === null ? null : [Math.min(...sAp.map((p) => p[0])), Math.min(...sAp.map((p) => p[1])), Math.max(...sAp.map((p) => p[0])), Math.max(...sAp.map((p) => p[1]))]
      const ecartEmprise = emprise === null ? Infinity : Math.max(Math.abs(emprise[0] - apresDist.wx0), Math.abs(emprise[1] - apresDist.wy0), Math.abs(emprise[2] - apresDist.wx1), Math.abs(emprise[3] - apresDist.wy1))
      j.cas('C · Distort (coin nw tiré de 46, 28 px) : le sommet nw suit la poignée, les trois autres coins restent, emprise recalculée, mêmes débuts',
        `sélection [A] · Δnw ≈ (${(46 / zCam).toFixed(1)}, ${(28 / zCam).toFixed(1)}) monde · coins fixes < 1e−3 · emprise = sommets`,
        coinNw === null ? `aucune poignée (sélection ${JSON.stringify(selDist)})` :
          `sélection ${JSON.stringify(selDist)} · Δnw (${d0?.map((v) => v.toFixed(2)).join(', ')}) · coins fixes ${fixes.toExponential(1)} · écart d’emprise ${ecartEmprise.toExponential(1)} · débuts ${JSON.stringify(apresDist?.debuts)}`,
        coinNw !== null && JSON.stringify(selDist) === JSON.stringify([idA2]) && apresDist !== null &&
          JSON.stringify(apresDist.debuts) === JSON.stringify(avantDist.debuts) && apresDist.anneaux.length === avantDist.anneaux.length &&
          Math.abs(d0[0] - 46 / zCam) < 2 / zCam && Math.abs(d0[1] - 28 / zCam) < 2 / zCam && fixes < 1e-3 && ecartEmprise < 1e-6)
      j.cas('C · ⌘Z du Distort rend l’aplat AU BIT, ⌘⇧Z rend le distordu AU BIT',
        'annulé ≡ avant · rétabli ≡ distordu (anneaux, origine, drawZoom)',
        annuleDist === null ? '—' :
          `⌘Z au bit ${memesBits(annuleDist.anneaux, avantDist.anneaux) && annuleDist.originX === avantDist.originX && annuleDist.drawZoom === avantDist.drawZoom}` +
          ` · ⌘⇧Z au bit ${memesBits(refaitDist.anneaux, apresDist.anneaux) && refaitDist.originX === apresDist.originX && refaitDist.drawZoom === apresDist.drawZoom}`,
        annuleDist !== null && memesBits(annuleDist.anneaux, avantDist.anneaux) && annuleDist.originX === avantDist.originX &&
          annuleDist.originY === avantDist.originY && annuleDist.drawZoom === avantDist.drawZoom &&
          memesBits(refaitDist.anneaux, apresDist.anneaux) && refaitDist.originX === apresDist.originX &&
          refaitDist.originY === apresDist.originY && refaitDist.drawZoom === apresDist.drawZoom)

      /* ── C. gomme au passage : le trou ne touche pas, la bande oui ── */
      const posA = await aplat(page, idA2)
      const cx = posA.originX + 150
      const cy = posA.originY + 100
      const mode = await gommeAuTrait(page)
      await reglerTaille(page, 6)
      await gommer(page, cdp, [cx - 12, cy - 12], [cx + 12, cy + 12]) // au cœur du trou
      const apresTrou = await aplat(page, idA2)
      await gommer(page, cdp, [cx - 140, cy - 80], [cx + 140, cy - 80]) // à travers la bande haute
      const apresBande = await aplat(page, idA2)
      j.cas('C · gomme au passage : dans le TROU l’aplat survit, à travers sa bande il est effacé',
        'mode stroke · trou → vivant · bande → effacé',
        `mode ${mode} · trou → deleted ${apresTrou?.deleted} · bande → deleted ${apresBande?.deleted}`,
        mode === 'stroke' && apresTrou?.deleted === false && apresBande?.deleted === true)
      await api(page, 'historique.annuler')
      const apresGommeUndo = await aplat(page, idA2)
      j.cas('C · ⌘Z de la gomme le rend AU BIT', 'vivant, anneaux au bit',
        `deleted ${apresGommeUndo?.deleted} · au bit ${apresGommeUndo ? memesBits(apresGommeUndo.anneaux, posA.anneaux) : '—'}`,
        apresGommeUndo?.deleted === false && memesBits(apresGommeUndo.anneaux, posA.anneaux))
      await choisirOutil(page, 'stylo')

      /* ── D. calques ── */
      const lA = posA.layerId
      await page.evaluate((l) => window.__encre.layerHooks.onSelectContents(l), lA)
      await frame(page, 3)
      const selCalque = await selectionIds(page)
      await sansSelection(page)
      j.cas('D · « sélectionner le contenu » du calque prend l’aplat ENTIER', `contient ${idA2}`, JSON.stringify(selCalque), selCalque.includes(idA2))

      const avantDup = await docEtat(page)
      await page.evaluate((l) => window.__encre.layerHooks.onDuplicate(l), lA)
      await frame(page, 3)
      const apresDup = await docEtat(page)
      const nouveaux = apresDup.aplats.filter((i) => !avantDup.aplats.includes(i))
      const copies = await Promise.all(nouveaux.map((i) => aplat(page, i)))
      const copieDeA = copies.find((c) => c !== null && memesBits(c.anneaux, posA.anneaux)) ?? null
      j.cas('D · dupliquer le calque recrée l’aplat EN APLAT (anneaux au bit, peinture, couleur), sur le calque neuf',
        'une copie aplat, même géométrie, autre calque',
        `aplats neufs ${JSON.stringify(nouveaux)} · copie de A ${copieDeA === null ? 'absente' : `calque ${copieDeA.layerId} ≠ ${lA}, couleur ${copieDeA.color}`}`,
        copieDeA !== null && copieDeA.layerId !== lA && copieDeA.color === posA.color && copieDeA.peinture.genre === 'unie' &&
          JSON.stringify(copieDeA.debuts) === JSON.stringify(posA.debuts))
      await api(page, 'historique.annuler')
      const apresDupUndo = await docEtat(page)
      j.cas('D · ⌘Z de la duplication retire la copie', 'aplats d’avant', JSON.stringify(apresDupUndo.aplats),
        JSON.stringify(apresDupUndo.aplats) === JSON.stringify(avantDup.aplats))

      // Fusion vers le bas : un calque neuf au-dessus, un aplat C dessus, fusion.
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await frame(page, 2)
      const lHaut = await page.evaluate(() => window.__encre.state().actif)
      const C ={ anneaux: [0, 0, 60, 0, 60, 40, 0, 40], debuts: [0, 4], ox: -400, oy: -250, couleur: '#2e8b57' }
      const poseC = await page.evaluate((o) => window.__encre.poserAplat(o), C)
      const cAvant = await aplat(page, poseC.id)
      const calqueC = cAvant.layerId
      await page.evaluate((l) => window.__encre.layerHooks.onMergeDown(l), calqueC)
      await frame(page, 3)
      const apresFus = await docEtat(page)
      const fusionnes = (await Promise.all(apresFus.aplats.map((i) => aplat(page, i)))).filter((c) => c !== null && memesBits(c.anneaux, C.anneaux))
      const cOrig = await aplat(page, poseC.id)
      j.cas('D · fusionner vers le bas recrée l’aplat EN APLAT sur le calque du dessous, l’original part',
        'copie au calque du dessous, au bit · original effacé',
        `posé sur ${calqueC} (actif ${lHaut}) · copies ${fusionnes.map((c) => `#${c.id}@${c.layerId}`).join(',')} · original deleted ${cOrig?.deleted}`,
        calqueC === lHaut && fusionnes.length === 1 && fusionnes[0].layerId !== calqueC && fusionnes[0].id !== poseC.id && cOrig?.deleted === true &&
          fusionnes[0].color === C.couleur)
      await api(page, 'historique.annuler')
      const cUndo = await aplat(page, poseC.id)
      const apresFusUndo = (await Promise.all((await docEtat(page)).aplats.map((i) => aplat(page, i)))).filter((c) => c !== null && memesBits(c.anneaux, C.anneaux))
      j.cas('D · ⌘Z de la fusion rend l’aplat à son calque, la copie part',
        'original vivant sur son calque, une seule instance',
        `original deleted ${cUndo?.deleted} @${cUndo?.layerId} · instances ${apresFusUndo.length}`,
        cUndo?.deleted === false && cUndo?.layerId === calqueC && apresFusUndo.length === 1)
      // Supprimer le calque qui le porte.
      const supp = await api(page, 'calques.supprimer', { id: calqueC })
      const cSupp = await aplat(page, poseC.id)
      await api(page, 'historique.annuler')
      const cRend = await aplat(page, poseC.id)
      j.cas('D · supprimer le calque efface l’aplat, ⌘Z le rend au bit',
        'effacé puis vivant, au bit',
        `supprimer ${supp?.ok} → deleted ${cSupp?.deleted} · ⌘Z → deleted ${cRend?.deleted}, au bit ${cRend ? memesBits(cRend.anneaux, C.anneaux) : '—'}`,
        supp?.ok === true && cSupp?.deleted === true && cRend?.deleted === false && memesBits(cRend.anneaux, C.anneaux))

      /* ── E. le `.encre` ── */
      const b64 = await exporterB64(page)
      const f = b64 === null ? null : decoderEncre(b64)
      const aplatsFichier = f === null ? [] : f.manifeste.strokes.filter((s) => s.forme === 'aplat')
      const aFichier = aplatsFichier.find((s) => memesBits(f.flottants(s.off, s.n), posA.anneaux)) ?? null
      j.cas('E · export `.encre` : version 2, l’aplat au manifeste (débuts, peinture), ses anneaux dans la région, empreinte juste',
        'v2 · aplat présent · anneaux au bit · FNV = pointsFnv',
        f === null ? 'pas d’octets' : `v${f.manifeste.version} · ${aplatsFichier.length} aplat(s) · A ${aFichier === null ? 'absent' : `débuts ${JSON.stringify(aFichier.debuts)} peinture ${JSON.stringify(aFichier.peinture)}`} · fnv ${f.fnv}/${f.manifeste.pointsFnv}`,
        f !== null && f.manifeste.version === 2 && aFichier !== null && JSON.stringify(aFichier.debuts) === JSON.stringify(posA.debuts) &&
          aFichier.peinture?.genre === 'unie' && f.fnv === f.manifeste.pointsFnv && !('brush' in aFichier) && !('alpha' in aFichier))
      const empAvant = await empreinte(page)
      fichierAvecAplats = b64
      empFichier = empAvant
      const reimp = await importerB64(page, b64)
      await frame(page, 4)
      const empApres = await empreinte(page)
      j.cas('E · réimport du même `.encre` : le document revient AU BIT (empreinte, anneaux compris)',
        'import ok · même empreinte',
        `import ${reimp?.ok} · ${empAvant} → ${empApres}`,
        reimp?.ok === true && empAvant === empApres)
      // Un GENRE inconnu, et une PEINTURE inconnue : refus « version plus récente ».
      // (Depuis calque-image T2, l'image est un genre CONNU : le genre inconnu est inventé.)
      const b64Image = reecrireEncre(b64, (m) => { const s = m.strokes.find((x) => x.forme === 'aplat'); s.forme = 'genre-futur' })
      const refusImage = await importerB64(page, b64Image)
      const empImage = await empreinte(page)
      j.cas('E · un `.encre` portant un objet de GENRE inconnu est REFUSÉ « version plus récente », document intact',
        'refus · cause version · même empreinte',
        `ok ${refusImage?.ok} · cause ${refusImage?.cause} · « ${String(refusImage?.refus).slice(0, 90)}… » · empreinte ${empImage === empApres ? 'intacte' : 'CHANGÉE'}`,
        refusImage?.ok === false && refusImage?.cause === 'version' && /version plus récente/.test(refusImage?.refus ?? '') && empImage === empApres)
      // Depuis le dégradé (G0), `degrade` est un genre de peinture CONNU (une
      // peinture invalide y est nommée et l'aplat gardé uni, `banc:degrade-document`) :
      // le genre inconnu est inventé, comme celui de l'objet ci-dessus.
      const b64Peint = reecrireEncre(b64, (m) => { const s = m.strokes.find((x) => x.forme === 'aplat'); s.peinture = { genre: 'motif-futur' } })
      const refusPeint = await importerB64(page, b64Peint)
      const empPeint = await empreinte(page)
      j.cas('E · une PEINTURE inconnue (genre d’un build futur) est REFUSÉE de même, document intact',
        'refus · cause version · même empreinte',
        `ok ${refusPeint?.ok} · cause ${refusPeint?.cause} · empreinte ${empPeint === empApres ? 'intacte' : 'CHANGÉE'}`,
        refusPeint?.ok === false && refusPeint?.cause === 'version' && empPeint === empApres)
      // Contre-preuve n°2 : le même fichier au genre CONNU n'est pas refusé.
      const b64Connu = reecrireEncre(b64, (m) => { m.app = 'Encre Infinie (réécrit)' })
      const accepte = await importerB64(page, b64Connu)
      j.cas('contre-preuve n°2 · le refus frappe AUSSI un fichier au genre connu (la réécriture seule)',
        'le fichier réécrit sans genre inconnu est accepté',
        `ok ${accepte?.ok}`,
        accepte?.ok === false, { contrePreuve: true })

      /* ── D². la Galerie duplique un document qui porte des aplats (`copierBase`) ── */
      await page.evaluate(() => window.__encre.flushEcritures())
      const g0 = await page.evaluate(() => window.__encre.galerie())
      const nomSrc = g0.docs.find((d) => d.id === g0.courant)?.base ?? BASE
      await page.evaluate((id) => window.__encre.galerieOps.dupliquer(id), g0.courant)
      const g1 = await page.evaluate(() => window.__encre.galerie())
      const copieDoc = g1.docs.find((d) => !g0.docs.some((x) => x.id === d.id)) ?? null
      const bSrc = await lireBase(page, nomSrc)
      const bCopie = copieDoc === null ? null : await lireBase(page, copieDoc.base)
      j.cas('D² · Galerie « Dupliquer » : la base copiée garde sa version v2, ses magasins et ses aplats AU BIT',
        'copie créée · même version · mêmes magasins · mêmes enregistrements',
        copieDoc === null ? 'aucune copie' : `v${bCopie?.version}/v${bSrc?.version} · ${JSON.stringify(bCopie?.stores)} · ${bCopie?.recs.length}/${bSrc?.recs.length} enregistrements · ${bCopie?.recs.filter((r) => r.forme === 'aplat').length} aplat(s)`,
        copieDoc !== null && bCopie !== null && bCopie.version === bSrc.version && bCopie.version === 2 &&
          JSON.stringify(bCopie.stores) === JSON.stringify(bSrc.stores) && JSON.stringify(bCopie.recs) === JSON.stringify(bSrc.recs) &&
          bCopie.recs.some((r) => r.forme === 'aplat'))

      /* ── F. l’ANCIEN build face à la base v2 (même origine) ── */
      await page.evaluate(() => window.__encre.flushEcritures())
      const baseF0 = await lireBase(page)
      if (URL_TEMOIN === null) {
        j.nonJoue('F · l’ancien build refuse une base v2 sans rien écrire', 'ENCRE_URL_TEMOIN absent — servir le build témoin sur la MÊME origine')
      } else {
        await page.goto(URL_TEMOIN, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 6)
        await page.waitForTimeout(1500)
        const vieux = await page.evaluate(() => ({
          enabled: window.__encre.ecriture().enabled,
          traits: window.__encre.strokes.length,
          bandeau: (((t) => (t === null ? '' : `${t.textContent ?? ''} — ${t.title}`))(document.getElementById('sans-sauvegarde-texte'))),
        }))
        const baseF1 = await lireBase(page)
        j.cas('F · l’ANCIEN build (HEAD) REFUSE la base v2 : écriture coupée, rien chargé, bandeau',
          'enabled false · 0 objet chargé · bandeau non vide',
          `enabled ${vieux.enabled} · ${vieux.traits} objet(s) · « ${vieux.bandeau.slice(0, 80)} »`,
          vieux.enabled === false && vieux.traits === 0 && vieux.bandeau.length > 0)
        j.cas('F · …et il n’a RIEN écrit : base identique (version, enregistrements)',
          'version 2 · mêmes enregistrements',
          `version ${baseF1?.version} · ${baseF1?.recs.length}/${baseF0?.recs.length} enregistrements`,
          baseF1 !== null && baseF1.version === 2 && JSON.stringify(baseF1.recs) === JSON.stringify(baseF0.recs))
        await page.goto(URL_TESTE, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 6)
        const empRetour = await empreinte(page)
        j.cas('F · rouvert par le build testé, le document est intact au bit après le passage de l’ancien',
          'même empreinte', `${empApres} → ${empRetour}`, empRetour === empApres)
      }

      /* ── F. un enregistrement de GENRE inconnu dans la base ── */
      await page.evaluate(() => window.__encre.flushEcritures())
      const baseF2 = await lireBase(page)
      const cle = Math.max(...baseF2.recs.map((r) => r.id)) + 1
      await ecrireBrut(page, { forme: 'genre-futur', v: 5, id: cle, order: 1e6, layerId: 0, ox: 0, oy: 0, drawZoom: 1, deleted: false, img: 'f'.repeat(64) })
      const baseF3 = await lireBase(page)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
      await frame(page, 6)
      await page.waitForTimeout(1500)
      const etatF = await page.evaluate(() => ({
        e: window.__encre.ecriture(),
        bandeau: (((t) => (t === null ? '' : `${t.textContent ?? ''} — ${t.title}`))(document.getElementById('sans-sauvegarde-texte'))),
        aplats: window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'aplat').length,
      }))
      const baseF4 = await lireBase(page)
      j.cas('F · un objet de GENRE inconnu en base : PRÉSERVÉ, écriture coupée, « version plus récente » dit',
        'préservation · 1 objet · genre inconnu vu · enabled false · bandeau « version plus récente »',
        `préservation ${etatF.e.preservation} · objets ${etatF.e.objetsPreserves} · genreInconnu ${etatF.e.genreInconnuVu} · enabled ${etatF.e.enabled} · « ${etatF.bandeau.slice(0, 110)}… »`,
        etatF.e.preservation === true && etatF.e.objetsPreserves === 1 && etatF.e.genreInconnuVu === true &&
          etatF.e.enabled === false && /version plus récente/.test(etatF.bandeau))
      j.cas('F · …le reste du document est lu (les aplats connus sont là), la base n’est PAS touchée',
        'aplats chargés · base identique (l’inconnu compris)',
        `${etatF.aplats} aplat(s) · base ${JSON.stringify(baseF4.recs) === JSON.stringify(baseF3.recs) ? 'identique' : 'CHANGÉE'}`,
        etatF.aplats >= 1 && JSON.stringify(baseF4.recs) === JSON.stringify(baseF3.recs))
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION 1b — un `.encre` à aplats importé dans une base NEUVE (v1) ═════ */
  // Le chemin de la COMPACTION : le remplacement de document réécrit toute la
  // base, et elle doit MONTER avant d'y écrire le premier aplat (`compact` attend
  // la montée, `compactionEnAttente`) — jamais un aplat dans une base v1.
  if (fichierAvecAplats === null) {
    j.nonJoue('1b · import d’un `.encre` à aplats dans une base neuve', 'aucun fichier exporté en session 1')
  } else {
    const { page, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const v0 = await lireBase(page)
      const imp = await importerB64(page, fichierAvecAplats)
      await page.evaluate(() => window.__encre.flushEcritures())
      const v1 = await lireBase(page)
      const empImp = await empreinte(page)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
      await frame(page, 6)
      const empRel = await empreinte(page)
      const nAplats = v1?.recs.filter((r) => r.forme === 'aplat' && !r.deleted).length ?? 0
      j.cas('1b · import dans une base v1 NEUVE : la base MONTE en v2 avant d’écrire, les aplats sont sur le disque et survivent au rechargement',
        'v1 → v2 · aplats écrits · même empreinte (fichier, import, rechargement)',
        `base v${v0?.version} → v${v1?.version} · import ${imp?.ok} · ${nAplats} aplat(s) écrits · empreintes ${empFichier}/${empImp}/${empRel}`,
        v0?.version === 1 && v1?.version === 2 && imp?.ok === true && nAplats >= 1 && empImp === empFichier && empRel === empFichier)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION 5 — la montée BLOQUÉE par une fenêtre qui ne lâche pas (garde T2) ═════ */
  // Une connexion SANS `onversionchange` — ce que tient tout build antérieur à
  // 7fb975b ouvert sur la même origine — dans une seconde page. La montée reçoit
  // `blocked` et sa requête reste en vie : rien ne doit PENDRE (ni `flushNow`, ni
  // le démarrage d'un autre onglet), le bandeau doit dire la VÉRITÉ, et quand la
  // fenêtre lâche, la montée passe et l'écriture REPART d'elle-même.
  {
    const { page, cdp, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    const course = (p, ms) => Promise.race([p.then(() => 'réglé', () => 'rejeté'), new Promise((r) => setTimeout(() => r('PENDU'), ms))])
    const bandeau = () => page.evaluate(() => {
      const el = document.getElementById('sans-sauvegarde')
      return { visible: el !== null && !el.hidden, texte: (((t) => (t === null ? '' : `${t.textContent ?? ''} — ${t.title}`))(document.getElementById('sans-sauvegarde-texte'))) }
    })
    const journal = []
    page.on('console', (m) => { if (/\[encre\]/.test(m.text())) journal.push(m.text()) })
    try {
      await frame(page, 6)
      await choisirOutil(page, 'stylo')
      const trait = async (wy) => {
        const [x0, y0] = await ecran(page, -300, wy)
        const [x1, y1] = await ecran(page, -40, wy + 30)
        const pts = segment(x0, y0, x1, y1, 20, 0.6)
        const g = await obstacle(page, pts)
        if (g !== null) throw new Error(`le trait ne va pas au canvas : ${g}`)
        await geste(cdp, pts, { type: 'pen' })
        await frame(page, 4)
      }
      await trait(220)
      await page.evaluate(() => window.__encre.flushEcritures())
      // La fenêtre qui ne lâche pas : même origine, sans l'app, connexion brute.
      const vieux = await page.context().newPage()
      await vieux.goto(new URL('/__tenue-sans-app', URL_TESTE).href)
      const vTenue = await vieux.evaluate(() => new Promise((res) => {
        const q = indexedDB.open('encre-infinie')
        q.onsuccess = () => { window.__tenue = q.result; res(q.result.version) }
        q.onerror = () => res(null)
      }))
      const compte = () => vieux.evaluate(() => new Promise((res) => {
        const t = window.__tenue.transaction('strokes')
        const r = t.objectStore('strokes').count()
        r.onsuccess = () => res(r.result)
      }))
      const n0 = await compte()
      const pose = await page.evaluate((o) => (typeof window.__encre.poserAplat === 'function' ? window.__encre.poserAplat(o) : { ok: false }), A)
      await page.waitForTimeout(400)
      await frame(page, 2)
      const flush1 = await course(page.evaluate(() => window.__encre.flushEcritures()), 4000)
      const b1 = await bandeau()
      j.cas('I · montée BLOQUÉE : `flushNow` se RÈGLE (la bascule de Galerie ne pend plus)',
        'réglé en moins de 4 s', `tenue v${vTenue} · pose ${pose.ok} · flushEcritures ${flush1}`, pose.ok === true && flush1 === 'réglé')
      j.cas('I · …et le bandeau dit la VÉRITÉ : une autre fenêtre tient la base, RIEN n’est enregistré (jamais « elle a été reprise »)',
        'visible · « une autre fenêtre » · « RIEN n’est enregistré » · sans « reprise »',
        `visible ${b1.visible} · « ${b1.texte.slice(0, 170)} »`,
        b1.visible && /une autre fenêtre/.test(b1.texte) && /RIEN n’est enregistré/.test(b1.texte) && !/elle a été reprise/.test(b1.texte))
      // Un trait APRÈS l'aplat : pendant le blocage, le disque ne bouge pas — et c'est ce que dit le bandeau.
      await trait(320)
      await page.waitForTimeout(2500)
      const n1 = await compte()
      j.cas('I · pendant le blocage, le disque ne bouge pas (cohérent avec le bandeau), la montée n’est tentée QU’UNE fois',
        `${n0} enregistrement(s) · 1 tentative`, `${n0} → ${n1} · tentatives ${journal.filter((t) => /BLOQUÉE/.test(t)).length}`,
        n1 === n0 && journal.filter((t) => /BLOQUÉE/.test(t)).length === 1)
      // Un AUTRE onglet de l'app, pendant le blocage : son ouverture est en file
      // derrière la montée (qui survit à tout) — il doit REFUSER en le disant,
      // jamais pendre au démarrage.
      const tiers = await page.context().newPage()
      const jTiers = []
      tiers.on('console', (m) => jTiers.push(m.text()))
      const t0 = Date.now()
      await tiers.goto(URL_TESTE, { waitUntil: 'load' })
      let refusTiers = null
      while (Date.now() - t0 < 16000 && refusTiers === null) {
        refusTiers = jTiers.find((t) => /persistance indisponible/.test(t)) ?? null
        if (refusTiers === null) await tiers.waitForTimeout(250)
      }
      const dTiers = ((Date.now() - t0) / 1000).toFixed(1)
      // Sans refus, deux lectures possibles — et le verdict les DISTINGUE : le
      // document chargé (il n'y avait pas de blocage) ou rien du tout (PENDU).
      const chargesTiers = await tiers.evaluate(() => window.__encre?.strokes?.length ?? -1).catch(() => -1)
      await tiers.close()
      // Calque-image T1 (retouche de la garde) : sa borne expire SANS `blocked` —
      // la phrase ne prétend plus savoir qui tient la base (« … peut-être »).
      j.cas('I · un AUTRE onglet ouvert pendant le blocage refuse sa base EN LE DISANT (« ne répond pas … peut-être »), il ne pend pas',
        'refus nommé en moins de 16 s',
        refusTiers !== null ? `en ${dTiers} s · « ${refusTiers.slice(0, 140)} »` :
          chargesTiers > 0 ? `aucun refus en ${dTiers} s — document chargé (${chargesTiers} objet(s)) : pas de blocage` :
            `aucun refus en ${dTiers} s — rien chargé, aucun message : démarrage PENDU`,
        refusTiers !== null && /la base ne répond pas depuis \d+ s \(une autre fenêtre la tient peut-être\)/.test(refusTiers))
      // La fenêtre LÂCHE : la montée passe, l'écriture repart d'elle-même.
      await vieux.evaluate(() => window.__tenue.close())
      let b2 = await bandeau()
      for (let i = 0; i < 40 && b2.visible; i++) { await page.waitForTimeout(125); b2 = await bandeau() }
      const toastTxt = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      const flush2 = await course(page.evaluate(() => window.__encre.flushEcritures()), 4000)
      await vieux.close()
      const baseI = await lireBase(page)
      const recAI = baseI?.recs.find((r) => r.id === pose.id) ?? null
      j.cas('I · la fenêtre lâche : le bandeau se LÈVE, la reprise est annoncée',
        'bandeau masqué · toast « Enregistrement repris »', `visible ${b2.visible} · toast « ${toastTxt} »`,
        !b2.visible && /Enregistrement repris/.test(toastTxt))
      j.cas('I · …la montée a eu lieu et TOUT est écrit : v2, l’aplat au bit, les deux traits',
        'v2 · aplat au bit · 2 traits', `flush ${flush2} · v${baseI?.version} · aplat ${recAI === null ? 'absent' : `au bit ${memesBits(recAI.anneaux, A.anneaux)}`} · traits ${baseI?.recs.filter((r) => r.forme === null && !r.deleted).length}`,
        flush2 === 'réglé' && baseI?.version === 2 && recAI !== null && memesBits(recAI.anneaux, A.anneaux) &&
          baseI.recs.filter((r) => r.forme === null && !r.deleted).length === 2)
      const poseB = await page.evaluate((o) => window.__encre.poserAplat(o), B)
      await page.evaluate(() => window.__encre.flushEcritures())
      const baseI2 = await lireBase(page)
      j.cas('I · après la reprise, un nouvel aplat s’écrit normalement (la montée n’est pas restée « refusée »)',
        'aplat B sur le disque', `B ${baseI2?.recs.some((r) => r.id === poseB.id && r.forme === 'aplat') ? 'écrit' : 'ABSENT'}`,
        baseI2?.recs.some((r) => r.id === poseB.id && r.forme === 'aplat') === true)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION 6 — un aplat posé puis l'onglet FERMÉ avant le débounce ═════ */
  // La montée part DÈS la pose (`preparerGenres`), pas au flush de 800 ms : la
  // fermeture de l'onglet (`pagehide` → `ecrireMaintenant`) trouve une base v2
  // et écrit l'aplat. Sans elle, le flush de `pagehide` le retenait face à une
  // base v1 et l'aplat partait avec la page, sans un mot.
  {
    const { page, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    const journal = []
    page.on('console', (m) => journal.push({ t: Date.now(), txt: m.text() }))
    try {
      await frame(page, 6)
      await page.evaluate(() => window.__encre.flushEcritures())
      const temoin = await page.context().newPage()
      await temoin.goto(new URL('/__lecteur-sans-app', URL_TESTE).href)
      const t0 = Date.now()
      const pose = await page.evaluate((o) => (typeof window.__encre.poserAplat === 'function' ? window.__encre.poserAplat(o) : { ok: false }), A)
      // Fermer avant le débounce : dès que la montée est faite (au plus 500 ms).
      let monte = null
      while (Date.now() - t0 < 500 && monte === null) {
        monte = journal.find((e) => e.t >= t0 && /passée au format v2/.test(e.txt)) ?? null
        if (monte === null) await new Promise((r) => setTimeout(r, 20))
      }
      const dMontee = monte === null ? null : monte.t - t0
      await page.close({ runBeforeUnload: true })
      await temoin.waitForTimeout(600)
      const base6 = await lireBase(temoin)
      await temoin.close()
      const rec6 = base6?.recs.find((r) => r.forme === 'aplat' && !r.deleted) ?? null
      j.cas('J · un aplat posé puis l’onglet FERMÉ avant le débounce (800 ms) est sur le disque : la montée part dès la pose',
        'montée < 500 ms · base v2 · aplat au bit',
        `pose ${pose.ok} · montée ${dMontee === null ? 'pas avant la fermeture' : `${dMontee} ms`} · base v${base6?.version} · aplat ${rec6 === null ? 'PERDU' : `au bit ${memesBits(rec6.anneaux, A.anneaux)}`}`,
        pose.ok === true && dMontee !== null && base6?.version === 2 && rec6 !== null && memesBits(rec6.anneaux, A.anneaux))
    } finally {
      await fermer()
    }
  }

  /* ═════════════════ SESSION 2 — une base v3 (build du futur) ═════════════════ */
  {
    const { page, fermer } = await ouvrir({
      base: URL_TESTE,
      w: W,
      h: H,
      // AVANT le moindre script de l'app : la base naît en v3. L'ouverture de
      // l'app, sérialisée derrière cette montée, la trouve plus récente qu'elle.
      init: (nom) => {
        const r = indexedDB.open(nom, 3)
        r.onupgradeneeded = () => {
          r.result.createObjectStore('strokes', { keyPath: 'id' })
          r.result.createObjectStore('meta')
        }
        r.onsuccess = () => r.result.close()
      },
      initArg: BASE,
    })
    try {
      await frame(page, 6)
      await page.waitForTimeout(800)
      const e = await page.evaluate(() => ({
        enabled: window.__encre.ecriture().enabled,
        bandeau: (((t) => (t === null ? '' : `${t.textContent ?? ''} — ${t.title}`))(document.getElementById('sans-sauvegarde-texte'))),
      }))
      const b = await lireBase(page)
      j.cas('F · une base v3 (écrite par un build plus récent) est REFUSÉE « version plus récente », sans écriture',
        'enabled false · bandeau « version plus récente » · base toujours v3',
        `enabled ${e.enabled} · « ${e.bandeau.slice(0, 100)}… » · base v${b?.version}`,
        e.enabled === false && /version plus récente/.test(e.bandeau) && b?.version === 3)
    } finally {
      await fermer()
    }
  }

  /* ═════════════════ SESSION 3 — vue DENSE, tuiles et exports ═════════════════ */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=8000', w: W, h: H })
    try {
      await frame(page, 10)
      const grand = { anneaux: [0, 0, 4000, 0, 4000, 3000, 0, 3000, 1000, 1000, 3000, 1000, 3000, 2000, 1000, 2000], debuts: [0, 4, 8], ox: -2000, oy: -1500, couleur: '#8e44ad' }
      const p = await page.evaluate((o) => (typeof window.__encre.poserAplat === 'function'
        ? window.__encre.poserAplat(o)
        : { ok: false, raison: 'crochet absent' }), grand)
      // Dézoom profond : champ lointain (tuiles) puis retour.
      await page.evaluate(() => { const c = window.__encre.camera; c.tzoom = c.zoom = 0.02; c.dirty = true })
      await frame(page, 90)
      const lointain = await page.evaluate(() => window.__encre.state())
      await page.evaluate(() => { const c = window.__encre.camera; c.tzoom = c.zoom = 1; c.dirty = true })
      await frame(page, 30)
      const png = await page.evaluate(() => window.__encre.exporter({ cadre: 'tout' }))
      const svg = await page.evaluate(() => window.__encre.svgExporter('tout'))
      const pdf = await page.evaluate(() => window.__encre.pdfExporter('tout'))
      const g = await aplat(page, p.id)
      j.cas('G · un aplat dans une vue DENSE ne casse ni le champ lointain, ni la file, ni les exports PNG/SVG/PDF',
        'pose ok · far atteint · exports ok · aucune erreur de page · jamais en file',
        `pose ${p.ok} · farMode ${lointain.farMode ?? lointain.far ?? '?'} · png ${png?.ok ?? png?.refus} · svg ${svg?.ok} · pdf ${pdf?.ok} · erreurs ${erreurs.length ? erreurs.join(' | ').slice(0, 160) : 0} · queued ${g?.queued}`,
        p.ok === true && lointain.farMode === true && png?.ok !== false && svg?.ok === true && pdf?.ok === true && erreurs.length === 0 &&
          g?.queued === false && g?.mesh === false)
    } finally {
      await fermer()
    }
  }

  /* ═════════════ SESSION 4 — corpus SANS aplat : témoin ≡ patch, au bit ═════════════ */
  if (URL_TEMOIN === null) {
    j.nonJoue('H · témoin ≡ patch sur un document sans aplat', 'ENCRE_URL_TEMOIN absent')
  } else {
    const lire = async (url) => {
      const { page, fermer } = await ouvrir({ base: url, query: '?seed=8000', w: W, h: H })
      try {
        await frame(page, 30)
        await page.waitForTimeout(1200) // fondu de naissance : des ms RÉELLES (leçon n°41)
        await frame(page, 10)
        const b64 = await exporterB64(page)
        const emp = await empreinte(page)
        const capture = await page.screenshot({ type: 'png' })
        return { b64, emp, capture }
      } finally {
        await fermer()
      }
    }
    const t = await lire(URL_TEMOIN)
    const p = await lire(URL_TESTE)
    const ft = decoderEncre(t.b64)
    const fp = decoderEncre(p.b64)
    const sansDate = (m) => JSON.stringify({ ...m, date: '', build: '' })
    j.cas('H · `?seed=8000` : le `.encre` du patch est celui du témoin À L’OCTET (manifeste hors date/build, région, version 1)',
      'manifestes égaux · régions égales · v1',
      `v${ft.manifeste.version}/v${fp.manifeste.version} · manifeste ${sansDate(ft.manifeste) === sansDate(fp.manifeste) ? 'égal' : 'DIFFÉRENT'} · région ${Buffer.compare(ft.region, fp.region) === 0 ? 'égale' : 'DIFFÉRENTE'} (${fp.region.length} o)`,
      ft.manifeste.version === 1 && fp.manifeste.version === 1 && sansDate(ft.manifeste) === sansDate(fp.manifeste) && Buffer.compare(ft.region, fp.region) === 0)
    j.cas('H · même empreinte de document (géométrie, ordre, calques)', 'égales', `${t.emp} / ${p.emp}`, t.emp === p.emp)
    j.cas('H · `?seed=8000` : l’écran du patch est celui du témoin AU PIXEL (capture PNG identique)',
      'octets identiques', `${t.capture.length} / ${p.capture.length} o · ${Buffer.compare(t.capture, p.capture) === 0 ? 'identiques' : 'DIFFÉRENTS'}`,
      Buffer.compare(t.capture, p.capture) === 0)
  }
})
