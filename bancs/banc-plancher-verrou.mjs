/**
 * BANC « LE PLANCHER DE VERROU SE GARDE » (constat A62, chantier B, tranche B1).
 *
 * B1 pose la DONNÉE, rien d'autre : `plancherVerrou` sur un objet sous Alpha
 * Lock (l'`order` sous lequel l'encre de son calque ne lui sert plus de domaine),
 * persisté comme le `plancher` d'une bande (A40), et compté dans les ÈRES du
 * calque. Aucun moteur ne le lit encore (B2-B5) : le rendu ne change pas. Ce banc
 * prouve que la donnée SURVIT à tout ce qui la transporte, et qu'elle se RECALE
 * avec ce qui renumérote.
 *
 * Personne ne pose encore de plancher de verrou (c'est la fusion, en B6) : le
 * banc l'INJECTE dans un fichier `.encre` exporté par l'app, puis l'importe —
 * la porte de relecture est donc celle qu'on éprouve en premier.
 *
 * ═══ LA SCÈNE (document PERSISTANT, profil neuf, sans `?seed=`) ═══
 *  Un calque jetable Z (un trait, puis supprimé : un TROU dans les `order`, que
 *  la compaction du rechargement suivant aura à combler) ; puis le calque L :
 *  deux barres bleues, Verrou alpha, une diagonale verte posée SOUS le verrou.
 *
 * ═══ CE QU'IL PROUVE ═══
 *  V1 · un document sans plancher s'exporte en v1, sans la clef (à l'octet près
 *       comme avant B1) ;
 *  P1 · le plancher injecté (l'`order` de la 2ᵉ barre) est RELU sur le trait
 *       verrouillé, et compté dans les ères du calque ;
 *  P2 · relecture DÉFENSIVE : sur une barre (pas sous verrou), la clef est
 *       écartée — l'objet n'en porte pas, le calque n'en compte pas ; P2b : un
 *       plancher AU-DESSUS de l'objet (1e300, fichier hostile) aussi, et nommé ;
 *  P3 · le plancher se LIT (depuis B2, le stencil des chunks) : la diagonale ne
 *       peint plus que sur l'encre d'`order` ≥ plancher — la 2ᵉ barre, plus la 1ʳᵉ ;
 *  D1 · le disque : base v2, la clef sur l'enregistrement du trait verrouillé ;
 *  D2 · le rechargement la relit (et la compte) ;
 *  C1 · la COMPACTION des ordres (le trou de Z) recale le plancher : il désigne
 *       toujours la 2ᵉ barre ;
 *  F1 · le ré-export l'écrit, fichier v2 ;
 *  K1 · la DUPLICATION du calque recale le plancher de la copie sur la copie de
 *       la 2ᵉ barre ;
 *  D3 · le DISQUE hostile (1e300 écrit dans la base) : au rechargement, écarté et
 *       nommé, aucune ère.
 *  Contre-preuve : le témoin (`ENCRE_URL_TEMOIN`, 8a9f425) perd la clef à
 *  l'import — P1 y rougit.
 *
 * Usage : `ENCRE_URL=http://127.0.0.1:42xx/ [ENCRE_URL_TEMOIN=…] node bancs/banc-plancher-verrou.mjs`
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger, reglerOpacite, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE) throw new Error('ENCRE_URL obligatoire (jamais 5173 ni 4180)')
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const W = 1280
const H = 800
const FEN = { x: 380, y: 250, width: 520, height: 310 }
const BARRES = [[400, 330, 880, 330], [400, 470, 880, 470]]
const DIAGONALE = [430, 520, 860, 300]
const JETABLE = [420, 600, 860, 600]
const TAILLE = 25
const FONDU_MS = 450
const SEUIL_PX = 8
const PX_LISSAGE = 32
const MOY_LISSAGE = 0.02

const E = (page, fn, arg) => page.evaluate(fn, arg)

async function tracer(page, cdp, [x0, y0, x1, y1]) {
  const pts = segment(x0, y0, x1, y1, 24, 0.5)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
}

async function capture(page, cdp) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1240, y: 780, button: 'none', buttons: 0, pointerType: 'mouse' })
  await page.waitForTimeout(FONDU_MS)
  await frame(page, 4)
  const png = await page.screenshot({ type: 'png', clip: FEN })
  const b64 = await page.evaluate(async ([src, w, h]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, w, h)
    const d = ctx.getImageData(0, 0, w, h).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000))
    return btoa(s)
  }, [png.toString('base64'), FEN.width, FEN.height])
  return Buffer.from(b64, 'base64')
}
function ecart(a, b) {
  let max = 0, somme = 0, px = 0
  for (let i = 0; i < a.length; i += 4) {
    let m = 0
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a[i + c] - b[i + c])
      somme += d
      if (d > m) m = d
    }
    if (m > max) max = m
    if (m > SEUIL_PX) px++
  }
  return { max, moy: Math.round((somme / ((a.length / 4) * 3)) * 1000) / 1000, px }
}
const auLissage = (e) => e.px <= PX_LISSAGE && e.moy <= MOY_LISSAGE
const fmt = (e) => `max ${e.max}/255 · moy ${e.moy}/255 · ${e.px} px changés`

/** Le document : les traits vivants (id, calque, order, verrou, gomme, planchers). */
const doc = (page) => E(page, () => {
  const X = window.__encre
  return {
    calques: X.layers.layers().map((l) => ({ id: l.id, nom: l.name })),
    traits: X.strokes.filter((s) => !s.deleted).map((s) => ({
      id: s.id, calque: s.layerId, order: s.order, verrou: s.alphaLocked, gomme: s.erase, couleur: s.color,
      pv: s.plancherVerrou ?? null,
    })),
  }
})
const ereCalque = (page, id) => E(page, (i) => {
  const L = window.__encre.layers
  return typeof L.planchersDe === 'function' ? [...L.planchersDe(i)] : []
}, id)

/** Le manifeste et le binaire d'un `.encre` (gzip → « ENCREDOC » | u32 | JSON | région). */
function ouvrirEncre(b64) {
  const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
  const n = brut.readUInt32LE(8)
  return { tete: brut.subarray(0, 8), man: JSON.parse(brut.subarray(12, 12 + n).toString('utf8')), reste: brut.subarray(12 + n) }
}
function fermerEncre({ tete, man, reste }) {
  // Bourré d'espaces à 4 octets, comme l'écrit l'app : la région binaire qui
  // suit doit rester alignée (ses Float32Array sont des VUES).
  let json = Buffer.from(JSON.stringify(man), 'utf8')
  const bourre = (4 - ((12 + json.length) % 4)) % 4
  if (bourre > 0) json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
  const lg = Buffer.alloc(4)
  lg.writeUInt32LE(json.length, 0)
  return zlib.gzipSync(Buffer.concat([tete, lg, json, reste])).toString('base64')
}

async function touche(page, k) {
  await E(page, () => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}

const lireBase = (page) => E(page, async () => {
  const db = await new Promise((res, rej) => {
    const r = indexedDB.open('encre-infinie')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
  try {
    const recs = await new Promise((res, rej) => {
      const tx = db.transaction('strokes', 'readonly')
      const q = tx.objectStore('strokes').getAll()
      tx.oncomplete = () => res(q.result)
      tx.onerror = () => rej(tx.error)
    })
    return { version: db.version, verrous: recs.filter((r) => r.alock === true && !r.deleted).map((r) => ({ order: r.order, pv: r.plancherVerrou ?? null })) }
  } finally {
    db.close()
  }
})

async function session(j, base, cote) {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base, w: W, h: H, query: '' })
  const cas = (nom, ...r) => j.cas(`${cote} · ${nom}`, ...r)
  try {
    await choisirOutil(page, 'technique')
    await reglerTaille(page, TAILLE)
    await reglerOpacite(page, 1)
    // Z, le calque jetable : son trait creuse un trou dans les `order`.
    await E(page, () => window.__encre.layerHooks.onAdd())
    const z = await E(page, () => window.__encre.layers.activeId)
    await touche(page, '4')
    await tracer(page, cdp, JETABLE)
    // L : deux barres bleues, puis la diagonale verte SOUS le Verrou alpha.
    await E(page, () => window.__encre.layerHooks.onAdd())
    const L = await E(page, () => window.__encre.layers.activeId)
    await touche(page, '3')
    for (const b of BARRES) await tracer(page, cdp, b)
    await E(page, (id) => window.__encre.layerHooks.onAlphaLock(id), L)
    await touche(page, '4')
    await tracer(page, cdp, DIAGONALE)
    await E(page, (id) => window.__encre.layerHooks.onDelete(id), z)
    await frame(page, 4)
    const d0 = await doc(page)
    const traitsL = d0.traits.filter((t) => t.calque === L)
    const barres = traitsL.filter((t) => !t.verrou).sort((a, b) => a.order - b.order)
    const verrou = traitsL.find((t) => t.verrou)
    cas('prémisse : L porte deux barres et un trait verrouillé, Z est supprimé', '2 barres · 1 verrouillé · Z parti',
      { barres: barres.length, verrou: verrou?.order ?? null, z: d0.calques.some((c) => c.id === z) },
      barres.length === 2 && verrou !== undefined && !d0.calques.some((c) => c.id === z))
    const avant = await capture(page, cdp)

    /* V1 — sans plancher : v1, sans clef */
    await E(page, () => window.__encre.encreExporter(false))
    const b64 = await E(page, () => window.__encre.encreOctets())
    const f = ouvrirEncre(b64)
    cas('V1 · sans plancher de verrou : fichier v1, aucune clef', 'version 1 · 0 clef',
      { version: f.man.version, clefs: f.man.strokes.filter((s) => 'plancherVerrou' in s).length },
      f.man.version === 1 && f.man.strokes.every((s) => !('plancherVerrou' in s)))

    /* P1 / P2 — l'injection, puis l'import */
    const p = barres[1].order
    for (const s of f.man.strokes) {
      if (s.alock === true && s.erase !== true) s.plancherVerrou = p
      else if (s.order === barres[0].order) s.plancherVerrou = p // sur une barre : à écarter
    }
    f.man.version = 2
    const im = await E(page, (b) => window.__encre.encreImporter(b), fermerEncre(f))
    await frame(page, 6)
    const d1 = await doc(page)
    const L1 = d1.traits.find((t) => t.verrou)?.calque ?? null
    const v1 = d1.traits.find((t) => t.verrou)
    const b1 = d1.traits.filter((t) => t.calque === L1 && !t.verrou).sort((a, b) => a.order - b.order)
    const eres1 = L1 === null ? [] : await ereCalque(page, L1)
    if (im?.ok !== true) j.note(`import refusé : ${JSON.stringify(im).slice(0, 400)}`)
    cas('P1 · import : le plancher de verrou est RELU sur le trait verrouillé et ouvre une ère', `pv ${p} · ères [${p}]`,
      { import: im?.ok, pv: v1?.pv ?? null, eres: eres1 }, im?.ok === true && v1?.pv === p && eres1.length === 1 && eres1[0] === p)
    cas('P2 · relecture défensive : la clef posée sur une barre (hors verrou) est écartée', 'barre sans pv',
      b1.map((t) => t.pv), b1.length === 2 && b1.every((t) => t.pv === null))
    // P2b — un plancher AU-DESSUS de l'objet (fichier hostile, 1e300) : écarté et
    // nommé, aucune ère ouverte. Puis le bon fichier, réimporté pour la suite.
    const fh = ouvrirEncre(b64)
    for (const s of fh.man.strokes) if (s.alock === true && s.erase !== true) s.plancherVerrou = 1e300
    fh.man.version = 2
    const imH = await E(page, (b) => window.__encre.encreImporter(b), fermerEncre(fh))
    await frame(page, 4)
    const dH = await doc(page)
    const vH = dH.traits.find((t) => t.verrou)
    const eresH = vH ? await ereCalque(page, vH.calque) : null
    cas('P2b · relecture défensive : un plancher AU-DESSUS de l’objet (1e300) est écarté et NOMMÉ, aucune ère', 'import ok · pv absent · 0 ère · avertissement',
      { import: imH?.ok, pv: vH?.pv ?? null, eres: eresH, avert: (imH?.avertissements ?? []).filter((a) => /plancher de verrou/.test(a)).length },
      imH?.ok === true && vH !== undefined && vH.pv === null && eresH?.length === 0 && (imH?.avertissements ?? []).some((a) => /plancher de verrou illisible \(1e\+300, au-dessus/.test(a)))
    await E(page, (b) => window.__encre.encreImporter(b), fermerEncre(f))
    await frame(page, 6)
    const importe = await capture(page, cdp)
    // P3 — DEPUIS B2 le plancher se LIT (stencil des chunks) : la diagonale ne
    // peint plus que sur l'encre d'`order` ≥ plancher — la 2ᵉ barre (528, 470),
    // plus la 1ʳᵉ (801, 330). Avant l'import (verrou natif), les deux étaient vertes.
    const vert = (cap, [x, y]) => { const i = ((y - FEN.y) * FEN.width + (x - FEN.x)) * 4; return cap[i + 1] > cap[i] + 40 && cap[i + 1] > cap[i + 2] + 30 }
    cas('P3 · le plancher se LIT (B2) : la diagonale ne peint plus que sur la 2ᵉ barre', 'avant : vert · vert — après : 1ʳᵉ barre non verte · 2ᵉ verte',
      { avant: [vert(avant, [801, 330]), vert(avant, [528, 470])], apres: [vert(importe, [801, 330]), vert(importe, [528, 470])] },
      vert(avant, [801, 330]) && vert(avant, [528, 470]) && !vert(importe, [801, 330]) && vert(importe, [528, 470]))

    /* D1 / D2 — le disque et le rechargement */
    await E(page, () => window.__encre.flushEcritures())
    const base1 = await lireBase(page)
    cas('D1 · disque : base v2, la clef sur l’enregistrement du trait verrouillé', `v2 · pv ${p}`,
      base1, base1.version === 2 && base1.verrous.length === 1 && base1.verrous[0].pv === p)
    await recharger(page, { query: '' })
    await frame(page, 10)
    const d2 = await doc(page)
    const v2 = d2.traits.find((t) => t.verrou)
    const b2 = d2.traits.filter((t) => t.calque === v2?.calque && !t.verrou).sort((a, b) => a.order - b.order)
    const eres2 = v2 ? await ereCalque(page, v2.calque) : []
    cas('D2 · rechargé : le plancher relu, il désigne toujours la 2ᵉ barre, et ouvre son ère', 'pv = order de la 2ᵉ barre · ères [pv]',
      { pv: v2?.pv ?? null, barre2: b2[1]?.order ?? null, eres: eres2 },
      v2 !== undefined && v2.pv !== null && v2.pv === b2[1]?.order && eres2.length === 1 && eres2[0] === v2.pv)

    /* C1 — la compaction des ordres (le trou de Z) */
    const sim = await E(page, () => window.__encre.compressOrders(true))
    const cmp = await E(page, () => window.__encre.compressOrders(false))
    const d3 = await doc(page)
    const v3 = d3.traits.find((t) => t.verrou)
    const b3 = d3.traits.filter((t) => t.calque === v3?.calque && !t.verrou).sort((a, b) => a.order - b.order)
    const eres3 = v3 ? await ereCalque(page, v3.calque) : []
    cas('C1 · compaction (le trou de Z comblé) : le plancher RECALÉ désigne toujours la 2ᵉ barre', 'gagne > 0 · pv = order de la 2ᵉ barre · ères [pv]',
      { gagne: sim.gagne, compacte: cmp.gagne, pv: v3?.pv ?? null, barre2: b3[1]?.order ?? null, eres: eres3 },
      sim.gagne > 0 && v3 !== undefined && v3.pv === b3[1]?.order && eres3.length === 1 && eres3[0] === v3.pv)

    /* F1 — le ré-export */
    await E(page, () => window.__encre.encreExporter(false))
    const f2 = ouvrirEncre(await E(page, () => window.__encre.encreOctets()))
    const m2 = f2.man.strokes.find((s) => s.alock === true)
    cas('F1 · ré-export : fichier v2, la clef écrite sur le seul trait verrouillé', `v2 · pv ${v3?.pv}`,
      { version: f2.man.version, pv: m2?.plancherVerrou ?? null, autres: f2.man.strokes.filter((s) => s.alock !== true && 'plancherVerrou' in s).length },
      f2.man.version === 2 && m2?.plancherVerrou === v3?.pv && f2.man.strokes.filter((s) => s.alock !== true && 'plancherVerrou' in s).length === 0)

    /* K1 — la duplication du calque */
    const Lc = v3?.calque
    await E(page, (id) => window.__encre.layerHooks.onDuplicate(id), Lc)
    await frame(page, 4)
    const d4 = await doc(page)
    const copie = d4.calques.find((c) => c.id !== Lc && d4.traits.some((t) => t.calque === c.id && t.verrou))
    const vc = d4.traits.find((t) => t.calque === copie?.id && t.verrou)
    const bc = d4.traits.filter((t) => t.calque === copie?.id && !t.verrou).sort((a, b) => a.order - b.order)
    const eresC = copie ? await ereCalque(page, copie.id) : []
    cas('K1 · duplication : le plancher de la copie est recalé sur la copie de la 2ᵉ barre', 'pv = order de la 2ᵉ barre copiée · ères [pv]',
      { pv: vc?.pv ?? null, barre2: bc[1]?.order ?? null, eres: eresC },
      vc !== undefined && vc.pv === bc[1]?.order && eresC.length === 1 && eresC[0] === vc.pv)

    /* D3 — le disque hostile : un plancher au-dessus de l'objet, écrit dans la base */
    await E(page, () => window.__encre.flushEcritures())
    await E(page, async () => {
      const db = await new Promise((res, rej) => { const r = indexedDB.open('encre-infinie'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
      await new Promise((res, rej) => {
        const tx = db.transaction('strokes', 'readwrite')
        const st = tx.objectStore('strokes')
        const q = st.getAll()
        q.onsuccess = () => { for (const r of q.result) if (r.alock === true && !r.deleted) { r.plancherVerrou = 1e300; st.put(r) } }
        tx.oncomplete = res
        tx.onerror = () => rej(tx.error)
      })
      db.close()
    })
    const avert = []
    page.on('console', (m) => { if (/plancher de verrou illisible/.test(m.text())) avert.push(m.text()) })
    await recharger(page, { query: '' })
    await frame(page, 10)
    const d5 = await doc(page)
    const v5 = d5.traits.filter((t) => t.verrou)
    const eres5 = []
    for (const t of v5) eres5.push(...(await ereCalque(page, t.calque)))
    cas('D3 · disque hostile (1e300 écrit dans la base) : au rechargement, écarté et NOMMÉ, aucune ère', 'pv absents · 0 ère · avertissement',
      { pv: v5.map((t) => t.pv), eres: eres5, avert: avert.length },
      v5.length > 0 && v5.every((t) => t.pv === null) && eres5.length === 0 && avert.some((a) => /au-dessus de l’objet/.test(a)))

    cas('aucune erreur de page', '0', erreurs.slice(0, 3), erreurs.length === 0)
  } finally {
    await fermer()
  }
}

await jouer('BANC « LE PLANCHER DE VERROU SE GARDE » (A62, B1)', async (j) => {
  j.note(`build testé ${URL_TESTE} · témoin ${URL_TEMOIN ?? '—'}`)
  await session(j, URL_TESTE, 'build')
  if (URL_TEMOIN !== null) {
    // CONTRE-PREUVE : le build d'avant ne connaît pas la clef — elle se perd à l'import.
    const { page, cdp, fermer } = await ouvrir({ base: URL_TEMOIN, w: W, h: H, query: '' })
    try {
      await choisirOutil(page, 'technique')
      await reglerTaille(page, TAILLE)
      await E(page, () => window.__encre.layerHooks.onAdd())
      const L = await E(page, () => window.__encre.layers.activeId)
      await touche(page, '3')
      await tracer(page, cdp, BARRES[0])
      await E(page, (id) => window.__encre.layerHooks.onAlphaLock(id), L)
      await touche(page, '4')
      await tracer(page, cdp, DIAGONALE)
      await E(page, () => window.__encre.encreExporter(false))
      const f = ouvrirEncre(await E(page, () => window.__encre.encreOctets()))
      for (const s of f.man.strokes) if (s.alock === true) s.plancherVerrou = s.order - 1
      f.man.version = 2
      await E(page, (b) => window.__encre.encreImporter(b), fermerEncre(f))
      const pv = await E(page, () => window.__encre.strokes.find((s) => !s.deleted && s.alphaLocked)?.plancherVerrou ?? null)
      j.cas('CONTRE-PREUVE — le témoin relit le plancher de verrou', 'relu', pv, pv !== null, { contrePreuve: true })
    } finally {
      await fermer()
    }
  } else {
    j.nonJoue?.('contre-preuve témoin', 'ENCRE_URL_TEMOIN absent')
  }
})
