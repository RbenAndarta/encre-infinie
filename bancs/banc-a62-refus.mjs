/**
 * BANC « A62, TRANCHE A : REFUSER D'ABORD » (décision de Reda, 15/10),
 * PUIS « B6 : LA FUSION POSE LES PLANCHERS » (03/11).
 *
 * B6 (après B1-B5, le plancher de verrou au stencil) : les lignes (i) ne
 * refusent plus — la fusion passe et le dessin ne change pas (la diagonale ne
 * peint que sur l'encre venue avec elle), ⌘Z rend l'état d'avant. Le brouillon
 * (Br) validé dans une cible encrée se pose COMME TRACÉ dans la cible (décision
 * de Reda, 03/11) : sa diagonale verrouillée peint aussi sur le bleu. Restent
 * refusés : (i-f) un écrêtage CUIT d'une source déjà verrouillée, (P) la fusion
 * qui poserait le 127e plancher d'un calque (texte de Reda, 03/11), et les
 * lignes (ii) (le symétrique, B7). Sur B5 (0726749 + banc), (i-a), (i-d),
 * (i-e), (Br) et (P) rougissent.
 *
 * B7 (03/11) : (ii-a) — « Fusionner vers le bas » de la BASE d'un écrêté resté
 * hors de la fusion — PASSE : l'écrêté reçoit un plancher d'écrêtage, son
 * masque ne lit que l'encre venue de sa base (près : masque restreint ; loin :
 * le bit de base des tuiles). Le LOT (ii-d) et Aplatir (ii-e) gardent le refus.
 *
 * LE DÉFAUT (constat A62). Le domaine d'un Verrou alpha ou d'un écrêtage est
 * l'alpha d'UN tampon (un calque) ; une fusion en verse deux en un. Deux formes :
 *  (i)  de l'encre posée SOUS Verrou alpha dans le dessus (`alphaLocked`), versée
 *       dans un dessous encré, s'y pose AUSSI sur l'encre du dessous ;
 *  (ii) un calque écrêté HORS de la fusion dont la base disparaît (la source) ou
 *       s'étend (la cible d'un lot qui le saute) déborde sur d'autres encres.
 * Sur la base (5236fa5) la fusion passe et le dessin change : les lignes (i-a),
 * (i-d), (i-e), (ii-a), (ii-d), (ii-e), (Br) y rougissent. Sur le patch : refus
 * qui le dit, dessin intact au pixel, document intact, aucun pas fantôme.
 *
 * LES TÉMOINS, qui fusionnent comme avant (base = patch) : cible VIDE (i-b,
 * ii-c), calque sous Verrou alpha SANS encre verrouillée (i-c), écrêté DANS la
 * fusion (ii-b), écrêté sauté AJOUTÉ au lot (ii-f).
 *
 * L'ORACLE (celui de `banc:lot-calques`) : la capture d'écran sur la fenêtre de
 * `banc:fusion-bas`, et une SONDE posée là où le défaut peint — le croisement de
 * la diagonale (calque du dessus) et de la barre bleue du haut, loin des
 * verticales (801, 330) ; et (760, 351) où la diagonale croise une verticale
 * orange hors de la barre bleue. Critères : sans fusion STRICT (≤ 3/255) ; après
 * une fusion autorisée, au LISSAGE près (≤ 32 px, moy ≤ 0,02/255) — sauf
 * l'écrêtage cuit (bords résolus autrement, préexistant, `banc:lot-calques` E) :
 * sonde seule. On ne compare JAMAIS deux scènes tracées à part.
 *
 * CONTRE-PREUVES (leçon n°95) : la cible masquée en direct est vue (strict
 * aveugle ?) ; la diagonale écrêtée glissée sur la barre bleue rend la sonde
 * VERTE (sonde aveugle ?).
 *
 *   ENCRE_URL=http://127.0.0.1:<port> npm run banc:a62-refus
 */

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger, reglerOpacite, reglerTaille } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'
const W = 1280, H = 800
/** `?seed=1` COUPE la persistance (main.ts) — son trait est hors de la fenêtre. */
const QUERY = '?seed=1'
const FEN = { x: 380, y: 250, width: 520, height: 310 }
const TAILLE = 25
const TOL = 3
const SEUIL_PX = 8
const PX_LISSAGE = 32
const MOY_LISSAGE = 0.02
const FONDU_MS = 450

/** Les barres (px écran) et la couleur (touche de palette) de chaque calque. */
const BLEU = { touche: '3', barres: [[400, 330, 880, 330], [400, 470, 880, 470]] }
const ORANGE = { touche: '5', barres: [[520, 270, 520, 540], [760, 270, 760, 540]] }
const DIAG = { touche: '4', barres: [[430, 520, 860, 300]] }
const VIDE = { touche: '3', barres: [] }
/** La diagonale sur la barre bleue, loin des verticales ; puis sur une verticale. */
const SONDE = [801, 330]
const SONDE_V = [760, 351]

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

/** Capture SANS bouger la souris (un geste est peut-être tenu) — même format
 * que `capture`. */
async function captureTenue(page) {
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
const TITRE_GOMME_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'
async function gommePixel(page) {
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_GOMME_PIXEL}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
  return E(page, () => window.__encre.tools.eraserMode)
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
const strict = (e) => e.max <= TOL
const auLissagePres = (e) => e.px <= PX_LISSAGE && e.moy <= MOY_LISSAGE
const fmt = (e) => `max ${e.max}/255 · moy ${e.moy}/255 · ${e.px} px changés`
const pixel = (buf, [x, y]) => { const i = ((y - FEN.y) * FEN.width + (x - FEN.x)) * 4; return [buf[i], buf[i + 1], buf[i + 2]] }
/** Même couleur à la sonde (au lissage près d'un bord). */
const memePixel = (a, b, p) => pixel(a, p).every((v, c) => Math.abs(v - pixel(b, p)[c]) <= 12)

/** Le DOCUMENT : calques (bas → haut), groupes, traits vivants. */
const doc = (page) => E(page, () => {
  const X = window.__encre
  return {
    calques: X.stack.layers().map((l) => ({ id: l.id, nom: l.name, opacite: l.opacity, mode: l.blend, visible: l.visible, clip: l.clip === true, groupe: l.groupId ?? null })),
    groupes: X.stack.groupsList().map((g) => ({ id: g.id, nom: g.name, visible: g.visible })),
    traits: X.strokes.filter((s) => !s.deleted).map((s) => [s.id, s.layerId, s.order, s.erase, s.alphaLocked]),
    pas: X.history.dernierPas(),
    refaire: X.history.canRedo(),
  }
})
const memeDoc = (a, b) => JSON.stringify([a.calques, a.groupes, a.traits, a.pas, a.refaire]) === JSON.stringify([b.calques, b.groupes, b.traits, b.pas, b.refaire])
/** Le contenu seul : après un ⌘Z, l'historique a bougé (c'est son rôle). */
const memeContenu = (a, b) => JSON.stringify([a.calques, a.groupes, a.traits]) === JSON.stringify([b.calques, b.groupes, b.traits])

async function raccourci(page, k) {
  await E(page, () => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}
const annuler = (page) => raccourci(page, 'Meta+z')

/** Appelle un crochet du panneau et rend le toast qu'il a posé ('' sinon). */
const crochet = (page, nom, arg) => E(page, ([n, a]) => {
  const t = document.getElementById('toast')
  t.textContent = ''
  t.classList.remove('visible')
  window.__encre.layerHooks[n](a)
  return t.classList.contains('visible') ? t.textContent : ''
}, [nom, arg])

/**
 * La scène : un calque neuf par entrée (ses barres, sa couleur), au-dessus du
 * calque du semis (qui reste sous tout : chemin composite). `verrouApres` :
 * l'index du calque dont on tire, APRÈS ses barres, la diagonale sous Verrou
 * alpha. Puis l'écrêtage par `layerHooks`. Rend les ids, bas → haut.
 */
async function scene(page, cdp, calques, o = {}) {
  await recharger(page, { query: QUERY })
  await choisirOutil(page, 'technique')
  await reglerTaille(page, TAILLE)
  await reglerOpacite(page, 1)
  const ids = []
  for (let k = 0; k < calques.length; k++) {
    const c = calques[k]
    await E(page, () => window.__encre.layerHooks.onAdd())
    ids.push(await E(page, () => window.__encre.stack.activeId))
    await E(page, () => document.activeElement?.blur())
    await page.keyboard.press(c.touche)
    for (const b of c.barres) await tracer(page, cdp, b)
    if (o.verrouApres === k || o.verrouSansEncre === k) {
      await E(page, (id) => window.__encre.layerHooks.onAlphaLock(id), ids[k])
      if (o.verrouApres === k) {
        await E(page, () => document.activeElement?.blur())
        await page.keyboard.press(DIAG.touche)
        await tracer(page, cdp, DIAG.barres[0])
      }
    }
  }
  if (o.clip !== undefined) await E(page, (id) => window.__encre.layerHooks.onClip(id), ids[o.clip])
  await frame(page, 3)
  return ids
}

/** Un refus : toast qui dit, document et rendu intacts, puis ⌘Z défait le
 * dernier VRAI pas (le dernier trait), pas une fusion fantôme. */
async function refus(j, page, cdp, nom, motif, geste) {
  const d0 = await doc(page)
  const avant = await capture(page, cdp)
  const toast = await geste()
  const d1 = await doc(page)
  const e = ecart(avant, await capture(page, cdp))
  j.cas(`${nom} : REFUS qui le dit ; document, historique et rendu intacts`, `toast ${motif} · identique · strict`,
    { toast: toast.slice(0, 220), identique: memeDoc(d0, d1), rendu: fmt(e) },
    motif.test(toast) && /Fusion impossible, le dessin changerait/.test(toast) && memeDoc(d0, d1) && strict(e))
  return { d0, avant }
}
/** ⌘Z après un refus défait le dernier VRAI pas de la scène (`dernier` : le
 * trait, ou l'écrêtage posé), jamais une fusion fantôme. */
async function sansPasFantome(j, page, nom, d0, dernier) {
  await annuler(page)
  const d2 = await doc(page)
  const memesCalques = JSON.stringify(d2.calques.map((c) => c.id)) === JSON.stringify(d0.calques.map((c) => c.id))
  const ok = memesCalques && (dernier === 'trait'
    ? d2.traits.length === d0.traits.length - 1
    : d2.traits.length === d0.traits.length && d2.calques.filter((c) => c.clip).length === d0.calques.filter((c) => c.clip).length - 1)
  j.cas(`${nom} : ⌘Z après le refus défait le dernier vrai pas (${dernier}), rien d’autre`, 'mêmes calques · ce pas seul défait',
    { calques: d2.calques.length, traits: `${d0.traits.length} → ${d2.traits.length}`, ecretes: d2.calques.filter((c) => c.clip).length }, ok)
}

await jouer('A62 — REFUSER D’ABORD (Verrou alpha et écrêtage à la fusion)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: QUERY })
  const section = async (nom, fn) => {
    try {
      await fn()
    } catch (e) {
      j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
    }
  }
  try {
    /* ── (i) encre verrouillée dans la source ── */
    await section('(i-a) fusionner vers le bas', async () => {
      // [T bleu, M orange + diagonale sous Verrou alpha] : la diagonale ne vit que
      // sur les verticales de M. Versée dans T, elle se poserait sur le bleu.
      const ids = await scene(page, cdp, [BLEU, ORANGE], { verrouApres: 1 })
      const n = await E(page, (id) => window.__encre.strokes.filter((s) => s.layerId === id && !s.deleted && s.alphaLocked).length, ids[1])
      j.cas('(i-a) prémisse : M porte de l’encre verrouillée, la sonde est BLEUE', '≥ 1 trait verrouillé · sonde bleue', n, n >= 1)
      const d0 = await doc(page)
      const avant = await capture(page, cdp)
      const toast = await crochet(page, 'onMergeDown', ids[1])
      const d1 = await doc(page)
      const apres = await capture(page, cdp)
      const e = ecart(avant, apres)
      const pv = await E(page, (id) => window.__encre.strokes.filter((s) => s.layerId === id && !s.deleted && s.alphaLocked && !s.erase).map((s) => s.plancherVerrou ?? 0), ids[0])
      j.cas('(i-a) B6 — M (encre sous Verrou alpha) vers le bas dans T encré : la fusion PASSE, le dessin d’avant au lissage près, sonde BLEUE',
        `fusionné · pas de toast · ≤ ${PX_LISSAGE} px · sonde bleue · plancher posé`,
        { calques: `${d0.calques.length} → ${d1.calques.length}`, toast: toast.slice(0, 160), rendu: fmt(e), sonde: pixel(apres, SONDE), pv },
        d1.calques.length === d0.calques.length - 1 && toast === '' && auLissagePres(e) && memePixel(avant, apres, SONDE) && memePixel(avant, apres, SONDE_V) && pv.length >= 1 && pv.every((v) => v > 0))
      await annuler(page)
      const eA = ecart(avant, await capture(page, cdp))
      const d2 = await doc(page)
      j.cas('(i-a) UN ⌘Z : document et rendu d’avant', 'identique · strict', `${memeContenu(d0, d2) ? 'identique' : 'DIFFÉRENT'} · ${fmt(eA)}`, memeContenu(d0, d2) && strict(eA))
      await raccourci(page, 'Meta+Shift+z')
      const eR = ecart(apres, await capture(page, cdp))
      j.cas('(i-a) ⇧⌘Z : la fusion revient, même rendu', 'strict', fmt(eR), strict(eR))
      // L'ÉCHANGE (.encre) garde le plancher : exporter, réimporter, même rendu.
      const b64 = await E(page, async () => { await window.__encre.encreExporter(false); return window.__encre.encreOctets() })
      await E(page, (b) => window.__encre.encreImporter(b), b64)
      await frame(page, 6)
      const eI = ecart(apres, await capture(page, cdp))
      j.cas('(i-a) .encre exporté puis réimporté : même rendu (le plancher voyage)', `≤ ${PX_LISSAGE} px`, fmt(eI), auLissagePres(eI))
      await annuler(page)
      // CONTRE-PREUVE : T masqué en direct — le critère strict le voit.
      const av = await capture(page, cdp)
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), ids[0])
      const eCp = ecart(av, await capture(page, cdp))
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), ids[0])
      j.cas('CONTRE-PREUVE — T masqué EN DIRECT, lu « strict »', 'identique', fmt(eCp), strict(eCp), { contrePreuve: true })
    })

    await section('(i-b) cible vide', async () => {
      const ids = await scene(page, cdp, [VIDE, ORANGE], { verrouApres: 1 })
      const d0 = await doc(page)
      const avant = await capture(page, cdp)
      const toast = await crochet(page, 'onMergeDown', ids[1])
      const d1 = await doc(page)
      const e = ecart(avant, await capture(page, cdp))
      j.cas('(i-b) TÉMOIN — cible VIDE : la fusion passe, le dessin d’avant au lissage près', `fusionné · pas de toast · ≤ ${PX_LISSAGE} px`,
        { calques: `${d0.calques.length} → ${d1.calques.length}`, toast, rendu: fmt(e) },
        d1.calques.length === d0.calques.length - 1 && toast === '' && auLissagePres(e))
      await annuler(page)
      const eA = ecart(avant, await capture(page, cdp))
      j.cas('(i-b) UN ⌘Z : document et rendu d’avant', 'identique · strict', `${memeContenu(d0, await doc(page)) ? 'identique' : 'DIFFÉRENT'} · ${fmt(eA)}`, memeContenu(d0, await doc(page)) && strict(eA))
    })

    await section('(i-c) verrou sans encre verrouillée', async () => {
      const ids = await scene(page, cdp, [BLEU, ORANGE], { verrouSansEncre: 1 })
      const d0 = await doc(page)
      const avant = await capture(page, cdp)
      const toast = await crochet(page, 'onMergeDown', ids[1])
      const d1 = await doc(page)
      const e = ecart(avant, await capture(page, cdp))
      j.cas('(i-c) TÉMOIN — Verrou alpha ALLUMÉ mais aucune encre posée dessous : la fusion passe', `fusionné · pas de toast · ≤ ${PX_LISSAGE} px`,
        { calques: `${d0.calques.length} → ${d1.calques.length}`, toast, rendu: fmt(e) },
        d1.calques.length === d0.calques.length - 1 && toast === '' && auLissagePres(e))
    })

    await section('(i-d) fusion de lot', async () => {
      const ids = await scene(page, cdp, [BLEU, ORANGE], { verrouApres: 1 })
      const avant = await capture(page, cdp)
      const toast = await crochet(page, 'onMergeMany', ids)
      const apres = await capture(page, cdp)
      const e = ecart(avant, apres)
      j.cas('(i-d) B6 — lot T + M (encre sous Verrou alpha) : passe, le dessin d’avant au lissage près, sonde BLEUE', `fusionné · pas de toast · ≤ ${PX_LISSAGE} px`,
        { toast: toast.slice(0, 160), rendu: fmt(e), sonde: pixel(apres, SONDE) },
        toast === '' && auLissagePres(e) && memePixel(avant, apres, SONDE) && !(await E(page, (id) => window.__encre.stack.has(id), ids[1])))
    })

    await section('(i-e) écrêtage cuit puis fusion', async () => {
      // [T, M, S écrêté sur M] : S vers le bas dans M est permis (écrêté DANS la
      // fusion, cuit en verrou) ; M porte alors de l'encre verrouillée — la
      // verser dans T ferait déborder S sur le bleu (la chaîne de `banc:lot-calques` C).
      const ids = await scene(page, cdp, [BLEU, ORANGE, DIAG], { clip: 2 })
      const avant = await capture(page, cdp)
      const t1 = await crochet(page, 'onMergeDown', ids[2])
      const apres1 = await capture(page, cdp)
      j.cas('(i-e) TÉMOIN (ii-b) — S écrêté vers le bas dans SA base : passe, sonde bleue (pas de débord)', 'fusionné · sonde inchangée',
        { toast: t1, sonde: `${pixel(avant, SONDE)} → ${pixel(apres1, SONDE)}`, sondeV: `${pixel(avant, SONDE_V)} → ${pixel(apres1, SONDE_V)}`, ecart: fmt(ecart(avant, apres1)) },
        t1 === '' && memePixel(avant, apres1, SONDE) && memePixel(avant, apres1, SONDE_V) && !(await E(page, (id) => window.__encre.stack.has(id), ids[2])))
      const t2 = await crochet(page, 'onMergeDown', ids[1])
      const apres2 = await capture(page, cdp)
      j.cas('(i-e) B6 — puis M (écrêtage cuit) vers le bas dans T : passe, aux deux sondes le dessin d’avant (S ne déborde pas sur le bleu)', 'fusionné · sondes inchangées',
        { toast: t2.slice(0, 160), sonde: `${pixel(avant, SONDE)} → ${pixel(apres2, SONDE)}`, sondeV: `${pixel(avant, SONDE_V)} → ${pixel(apres2, SONDE_V)}` },
        t2 === '' && memePixel(avant, apres2, SONDE) && memePixel(avant, apres2, SONDE_V) && !(await E(page, (id) => window.__encre.stack.has(id), ids[1])))
    })

    await section('(i-f) écrêtage cuit d’une source déjà verrouillée', async () => {
      // [T bleu, M orange, S écrêté sur M qui porte de l'encre VERROUILLÉE] : S vers
      // le bas dans M cuirait son écrêtage — ses copies cuites ne marquent pas
      // l'étiquette, la diagonale verrouillée n'aurait plus de domaine. Refusé.
      const ids = await scene(page, cdp, [BLEU, ORANGE, DIAG], { clip: 2 })
      await E(page, (id) => window.__encre.layerHooks.onAlphaLock(id), ids[2])
      await E(page, () => document.activeElement?.blur())
      await page.keyboard.press(BLEU.touche)
      await tracer(page, cdp, [600, 410, 820, 410])
      const { d0 } = await refus(j, page, cdp, '(i-f) S (écrêté, encre verrouillée) vers le bas dans sa base M', /est écrêté et porte de l’encre posée sous Verrou alpha/, () => crochet(page, 'onMergeDown', ids[2]))
      await sansPasFantome(j, page, '(i-f)', d0, 'trait')
    })

    /* ── (ii) un écrêté hors de la fusion ── */
    await section('(ii-a) base = la source', async () => {
      const ids = await scene(page, cdp, [BLEU, ORANGE, DIAG], { clip: 2 })
      // CONTRE-PREUVE : S glissé juste au-dessus de T (sa base devient T) — la
      // sonde doit virer au vert ; sinon elle est aveugle au débord.
      const av = await capture(page, cdp)
      await E(page, (x) => window.__encre.layerHooks.onMoveTo(x, window.__encre.stack.orderIndex(x) - 1), ids[2])
      const ap = await capture(page, cdp)
      j.cas('CONTRE-PREUVE — S écrêté sur T, la sonde lue « inchangée »', 'inchangée', `${pixel(av, SONDE)} → ${pixel(ap, SONDE)}`, memePixel(av, ap, SONDE), { contrePreuve: true })
      await annuler(page)
      // B7 : M (base de S, hors fusion) vers le bas dans T encré PASSE — S reçoit un
      // plancher d'écrêtage : son masque ne lit que l'encre venue de M.
      const d0 = await doc(page)
      const avant = await capture(page, cdp)
      const toast = await crochet(page, 'onMergeDown', ids[1])
      const d1 = await doc(page)
      const apres = await capture(page, cdp)
      const cp = await E(page, (id) => ({ rec: window.__encre.stack.layers().find((l) => l.id === id)?.clipPlancher ?? null, effectif: window.__encre.layers.plancherClipDe?.(id) ?? null }), ids[2])
      j.cas('(ii-a) B7 — M (base de S écrêté, hors fusion) vers le bas dans T encré : PASSE, S garde son domaine (sonde bleue, croisement orange inchangé)',
        `fusionné · pas de toast · sondes inchangées · ≤ ${PX_LISSAGE} px · plancher d’écrêtage posé`,
        { calques: `${d0.calques.length} → ${d1.calques.length}`, toast: toast.slice(0, 160), sonde: `${pixel(avant, SONDE)} → ${pixel(apres, SONDE)}`, sondeV: `${pixel(avant, SONDE_V)} → ${pixel(apres, SONDE_V)}`, rendu: fmt(ecart(avant, apres)), cp },
        toast === '' && d1.calques.length === d0.calques.length - 1 && memePixel(avant, apres, SONDE) && memePixel(avant, apres, SONDE_V) && auLissagePres(ecart(avant, apres)) && cp.effectif > 0)
      // Les TUILES : la base T ne marque le bit de base qu'avec l'encre venue de M.
      const tuile = await E(page, ([T, S]) => {
        const X = window.__encre
        const tu = X.tiles
        if (typeof tu.gommesEnTete !== 'function') return { absent: true }
        const rang = (id) => X.stack.orderIndex(id)
        const traits = X.strokes.filter((s) => !s.deleted && (s.layerId === T || s.layerId === S)).sort((a, b) => rang(a.layerId) - rang(b.layerId) || a.order - b.order)
        const job = { ids: traits.map((s) => s.id), prof: null, etat: null }
        tu.gommesEnTete(job)
        if (job.etat === null) return { etatNul: true }
        const reg = new Map(job.ids.map((id, k) => [id, job.etat[k] & 7]))
        const cpT = X.layers.plancherClipDe(S)
        const deT = traits.filter((s) => s.layerId === T && !s.erase)
        return {
          avant: deT.filter((s) => s.order < cpT).map((s) => reg.get(s.id)),
          venues: deT.filter((s) => s.order >= cpT).map((s) => reg.get(s.id)),
          ecrete: traits.filter((s) => s.layerId === S).map((s) => reg.get(s.id)),
        }
      }, [ids[0], ids[2]])
      j.cas('(ii-a) B7 — TUILES : l’encre d’avant de T ne marque PAS le bit de base, celle venue de M le marque, S lit la base',
        'avant ∈ {0, 2} · venues ∈ {1, 3} · écrêté 5', tuile,
        !tuile.absent && !tuile.etatNul && tuile.avant.length > 0 && tuile.avant.every((r) => r === 0 || r === 2) &&
          tuile.venues.length > 0 && tuile.venues.every((r) => r === 1 || r === 3) && tuile.ecrete.length > 0 && tuile.ecrete.every((r) => r === 5))
      await annuler(page)
      const d2 = await doc(page)
      const eA = ecart(avant, await capture(page, cdp))
      const cpA = await E(page, (id) => window.__encre.stack.layers().find((l) => l.id === id)?.clipPlancher ?? null, ids[2])
      j.cas('(ii-a) UN ⌘Z : document, rendu ET plancher d’écrêtage d’avant', 'identique · strict · sans plancher', `${memeContenu(d0, d2) ? 'identique' : 'DIFFÉRENT'} · ${fmt(eA)} · ${JSON.stringify(cpA)}`,
        memeContenu(d0, d2) && strict(eA) && cpA === null)
      await raccourci(page, 'Meta+Shift+z')
      const eR = ecart(apres, await capture(page, cdp))
      j.cas('(ii-a) ⇧⌘Z : la fusion revient, même rendu', 'strict', fmt(eR), strict(eR))
      // LA GOMME APRÈS LA FUSION (garde B7) : une bande de gomme pixel sur T, à
      // travers l'ancienne encre de M (la verticale orange, là où S la croise).
      // L'orange gommé, S n'a plus de base là : il doit disparaître PENDANT le
      // geste et APRÈS le relâché (pas de saut) — le masque restreint ne doit pas
      // perdre la bande.
      await E(page, (id) => window.__encre.layerHooks.onActivate(id), ids[0])
      const modeG = await gommePixel(page)
      await reglerTaille(page, 30)
      const ptsG = segment(735, SONDE_V[1], 790, SONDE_V[1], 20, 0.5)
      const avantG = await capture(page, cdp)
      await geste(cdp, ptsG, { type: 'pen', sansRelache: true })
      const pendant = await captureTenue(page)
      await relacher(cdp, ptsG[ptsG.length - 1][0], ptsG[ptsG.length - 1][1])
      await page.waitForTimeout(FONDU_MS)
      const apresG = await capture(page, cdp)
      const vertP = (b) => { const [r, g, bl] = pixel(b, SONDE_V); return g > r + 40 && g > bl + 40 }
      j.cas('(ii-a) B7 — GOMME pixel sur l’ancienne encre de M : S DISPARAÎT là, pendant le geste ET après le relâché (pas de saut)',
        'gomme pixel · avant vert · pendant pas vert · après pas vert',
        { mode: modeG, avant: pixel(avantG, SONDE_V), pendant: pixel(pendant, SONDE_V), apres: pixel(apresG, SONDE_V) },
        modeG === 'pixel' && vertP(avantG) && !vertP(pendant) && !vertP(apresG))
      await annuler(page)
      await choisirOutil(page, 'technique')
      const b64 = await E(page, async () => { await window.__encre.encreExporter(false); return window.__encre.encreOctets() })
      await E(page, (b) => window.__encre.encreImporter(b), b64)
      await frame(page, 6)
      const eI = ecart(apres, await capture(page, cdp))
      j.cas('(ii-a) .encre exporté puis réimporté : même rendu (le plancher d’écrêtage voyage)', `≤ ${PX_LISSAGE} px`, fmt(eI), auLissagePres(eI))
      // LE TRAIT VIF sous S (garde B7, 2e passe) : rechargé (l'import), recadré
      // ×16 sur la sonde — les copies de M (les verticales) sont hors de l'écran,
      // non montées, leur groupe d'ère n'existe pas. Un trait tracé dans T à
      // travers la diagonale S, hors des barres : S doit paraître SUR lui pendant
      // le geste ET après le relâché (même couleur au croisement : pas de saut).
      // Le point : la diagonale ENTRE les deux barres (x 640), à 120 u des
      // verticales orange (copies de M) — à ×32, elles sont à ~3 800 px de l'écran.
      const [wx, wy] = await E(page, ([x, y]) => window.__encre.camera.screenToWorld(x, y), [640, 412.6])
      // L'import ET le recadrage dans le MÊME appel, avant toute image : les copies
      // de M ne sont jamais montées, leur groupe d'ère n'existe pas.
      await E(page, async ([b, x, y]) => {
        await window.__encre.encreImporter(b)
        const c = window.__encre.camera; c.x = c.tx = x; c.y = c.ty = y; c.zoom = c.tzoom = 32; c.dirty = true
      }, [b64, wx, wy])
      await frame(page, 20)
      const groupe = await E(page, ([T, S]) => { const L = window.__encre.layers; const sc = L.byId?.get(T); const pc = L.plancherClipDe(S); return { pc, existe: sc ? sc.eres.has(pc) : null } }, [ids[0], ids[2]])
      const [px, py] = await E(page, ([x, y]) => { const c = window.__encre.camera; return [Math.round(c.worldToScreenX(x, y)), Math.round(c.worldToScreenY(x, y))] }, [wx, wy])
      const lire = async () => {
        await frame(page, 4)
        const png = await page.screenshot({ type: 'png', clip: { x: px - 1, y: py - 1, width: 3, height: 3 } })
        return E(page, async (src) => {
          const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode()
          const cv = document.createElement('canvas'); cv.width = 3; cv.height = 3
          const c = cv.getContext('2d'); c.drawImage(img, 0, 0); return [...c.getImageData(1, 1, 1, 1).data].slice(0, 3)
        }, png.toString('base64'))
      }
      const vert = ([r, g, b]) => g > r + 40 && g > b + 40
      await E(page, (id) => window.__encre.layerHooks.onActivate(id), ids[0])
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 40)
      await E(page, () => document.activeElement?.blur())
      await page.keyboard.press(BLEU.touche)
      const fond = await lire()
      const ptsV = segment(px, py - 120, px, py + 120, 24, 0.5)
      await geste(cdp, ptsV, { type: 'pen', sansRelache: true })
      const pendantV = await lire()
      await relacher(cdp, ptsV[ptsV.length - 1][0], ptsV[ptsV.length - 1][1])
      await page.waitForTimeout(FONDU_MS)
      const apresV = await lire()
      j.cas('(ii-a) B7 — TRAIT VIF dans T sous S, copies de M non montées (×32, loin des verticales) : S paraît SUR le trait PENDANT le geste et APRÈS le relâché (pas de saut)',
        'pendant vert · après vert', { point: [px, py], groupe, fond, pendant: pendantV, apres: apresV }, vert(pendantV) && vert(apresV))
      await annuler(page)
      await E(page, () => { const c = window.__encre.camera; c.x = c.tx = 0; c.y = c.ty = 0; c.zoom = c.tzoom = 1; c.dirty = true })
      await frame(page, 8)
      await annuler(page)
    })

    await section('(ii-g) deux écrêtés, planchers différents', async () => {
      // [T, M, S écrêté, C écrêté] ; M vers le bas dans T : S et C reçoivent le
      // même plancher d'écrêtage. Puis D, écrêté NEUF (sans plancher) posé au-dessus :
      // D vers le bas dans C mêlerait deux domaines — refusé (B7, garde).
      const ids = await scene(page, cdp, [BLEU, ORANGE, DIAG, { touche: '5', barres: [[620, 300, 620, 500]] }], { clip: 2 })
      await E(page, (id) => window.__encre.layerHooks.onClip(id), ids[3])
      const t1 = await crochet(page, 'onMergeDown', ids[1])
      await E(page, () => window.__encre.layerHooks.onAdd())
      const D = await E(page, () => window.__encre.stack.activeId)
      await E(page, () => document.activeElement?.blur())
      await page.keyboard.press('4')
      await tracer(page, cdp, [640, 300, 640, 500])
      await E(page, (id) => window.__encre.layerHooks.onClip(id), D)
      const pcs = await E(page, ([c, d]) => [window.__encre.layers.plancherClipDe(c), window.__encre.layers.plancherClipDe(d)], [ids[3], D])
      j.cas('(ii-g) prémisse : M versé dans T, C garde un plancher d’écrêtage, D (neuf) n’en a pas', 'fusion passe · pc(C) > 0 · pc(D) = 0',
        { t1: t1.slice(0, 120), pcs }, t1 === '' && pcs[0] > 0 && pcs[1] === 0)
      // Garde-fou : le refus « calque du dessous écrêté » (antérieur) l'écarte déjà.
      const d0 = await doc(page)
      const tD = await crochet(page, 'onMergeDown', D)
      j.cas('(ii-g) D (écrêté neuf) vers le bas dans C (écrêté à plancher) : REFUS existant « calque du dessous écrêté », document intact', 'refus · identique',
        { toast: tD.slice(0, 160), identique: memeDoc(d0, await doc(page)) }, /du dessous est écrêté/.test(tD) && memeDoc(d0, await doc(page)))
    })

    await section('(ii-c) base = la source, cible vide', async () => {
      const ids = await scene(page, cdp, [VIDE, ORANGE, DIAG], { clip: 2 })
      const d0 = await doc(page)
      const avant = await capture(page, cdp)
      const toast = await crochet(page, 'onMergeDown', ids[1])
      const d1 = await doc(page)
      const e = ecart(avant, await capture(page, cdp))
      j.cas('(ii-c) TÉMOIN — cible VIDE : le fusionné EST la base, la fusion passe', `fusionné · pas de toast · ≤ ${PX_LISSAGE} px`,
        { calques: `${d0.calques.length} → ${d1.calques.length}`, toast, rendu: fmt(e) },
        d1.calques.length === d0.calques.length - 1 && toast === '' && auLissagePres(e))
    })

    await section('(ii-d) lot qui saute un écrêté', async () => {
      // [T bleu, C diagonale écrêtée sur T, M orange], lot T + M : M versé dans T
      // étendrait la base de C aux verticales.
      const ids = await scene(page, cdp, [BLEU, DIAG, ORANGE], { clip: 1 })
      await refus(j, page, cdp, '(ii-d) lot T + M, C écrêté sur T sauté', /hors du lot/, () => crochet(page, 'onMergeMany', [ids[0], ids[2]]))
    })

    await section('(ii-f) l’écrêté ajouté au lot', async () => {
      const ids = await scene(page, cdp, [BLEU, DIAG, ORANGE], { clip: 1 })
      const avant = await capture(page, cdp)
      const toast = await crochet(page, 'onMergeMany', ids)
      const apres = await capture(page, cdp)
      j.cas('(ii-f) TÉMOIN — lot T + C + M : passe, aux deux sondes le dessin d’avant', 'fusionné · sondes inchangées',
        { toast, sonde: `${pixel(avant, SONDE)} → ${pixel(apres, SONDE)}`, sondeV: `${pixel(avant, SONDE_V)} → ${pixel(apres, SONDE_V)}`, ecart: fmt(ecart(avant, apres)) },
        toast === '' && memePixel(avant, apres, SONDE) && memePixel(avant, apres, SONDE_V) && !(await E(page, (id) => window.__encre.stack.has(id), ids[2])))
    })

    await section('(ii-e) aplatir', async () => {
      const ids = await scene(page, cdp, [BLEU, ORANGE, DIAG], { clip: 2 })
      await E(page, (m) => window.__encre.layerHooks.onGroupCreate(m), [ids[0], ids[1]])
      const gid = await E(page, (id) => window.__encre.stack.groupOf(id)?.id ?? null, ids[0])
      await refus(j, page, cdp, '(ii-e) Aplatir le groupe [T, M], S écrêté sur M hors du groupe', /écrêté sur/,
        () => crochet(page, 'onGroupFlatten', gid))
    })

    /* ── (Br) le brouillon de l'API ── */
    await section('(Br) brouillon.valider', async () => {
      const ids = await scene(page, cdp, [BLEU])
      const ouv = await E(page, (c) => window.encre.appeler('brouillon.ouvrir', { calqueCible: c, nom: 'essai' }), ids[0])
      const br = ouv?.sortie?.calqueId
      await E(page, () => document.activeElement?.blur())
      await page.keyboard.press(ORANGE.touche)
      for (const b of ORANGE.barres) await tracer(page, cdp, b)
      await E(page, (id) => window.__encre.layerHooks.onAlphaLock(id), br)
      await page.keyboard.press(DIAG.touche)
      await tracer(page, cdp, DIAG.barres[0])
      const d0 = await doc(page)
      const avant = await capture(page, cdp)
      const val = await E(page, () => window.encre.appeler('brouillon.valider'))
      const d1 = await doc(page)
      const e = ecart(avant, await capture(page, cdp))
      const apres = await capture(page, cdp)
      const pvBr = await E(page, (id) => window.__encre.strokes.filter((s) => s.layerId === id && !s.deleted && s.alphaLocked && !s.erase).map((s) => s.plancherVerrou ?? 0), ids[0])
      j.cas('(Br) B6 — brouillon (encre sous Verrou alpha) validé dans une cible encrée : VERSÉ « comme tracé dans la cible » (décision de Reda) — sa diagonale peint aussi sur le bleu',
        'ok · brouillon versé · plancher 0 · sonde VERTE',
        { ok: val?.ok, code: val?.erreur?.code, brouillon: await E(page, (id) => window.__encre.stack.has(id), br), pv: pvBr, sonde: pixel(apres, SONDE), rendu: fmt(e) },
        val?.ok === true && !(await E(page, (id) => window.__encre.stack.has(id), br)) && pvBr.length >= 1 && pvBr.every((v) => v === 0) && pixel(apres, SONDE)[1] > pixel(apres, SONDE)[2] + 40)
      if (val?.ok === false) await E(page, () => window.encre.appeler('brouillon.rejeter'))
    })

    await section('(P) le 127e plancher', async () => {
      // 126 fusions de calques à encre verrouillée dans T : chacune pose UN
      // plancher (l'order de sa première copie). La 127e est refusée, avec le
      // texte de Reda (03/11). On fabrique la source par le crochet (rapide) : un
      // calque neuf, un trait court, Verrou alpha, un trait court verrouillé.
      const ids = await scene(page, cdp, [BLEU])
      const T = ids[0]
      const fusionner1 = async (k) => {
        await E(page, () => window.__encre.layerHooks.onAdd())
        const L = await E(page, () => window.__encre.stack.activeId)
        const y = 300 + (k % 40) * 5
        await tracer(page, cdp, [420, y, 470, y])
        await E(page, (id) => window.__encre.layerHooks.onAlphaLock(id), L)
        await tracer(page, cdp, [420, y, 450, y])
        return crochet(page, 'onMergeDown', L)
      }
      let refusAvant = null
      for (let k = 0; k < 126; k++) {
        const t = await fusionner1(k)
        if (t !== '') { refusAvant = { k, toast: t.slice(0, 160) }; break }
      }
      const n126 = await E(page, (id) => window.__encre.layers.planchersDe(id).length, T)
      j.cas('(P) prémisse : 126 fusions à encre verrouillée passent, T porte 126 planchers', '126 · aucun refus',
        { planchers: n126, refusAvant }, refusAvant === null && n126 === 126)
      const d0 = await doc(page)
      const t127 = await fusionner1(126)
      const d1 = await doc(page)
      j.cas('(P) la 127e : REFUS au texte de Reda, T garde 126 planchers, la source reste', '« avec cette fusion, … dépasserait 126 fusions … le dessin changerait en dézoom »',
        { toast: t127.slice(0, 220), planchers: await E(page, (id) => window.__encre.layers.planchersDe(id).length, T), calques: `${d0.calques.length} → ${d1.calques.length}` },
        /Fusion impossible : avec cette fusion, « .+ » dépasserait 126 fusions avec du Verrou alpha ou de la gomme — le dessin changerait en dézoom\./.test(t127) &&
          d1.calques.length === d0.calques.length + 1)
    })

    await section('(P2) planchers fantômes', async () => {
      // Garde B6 : une fusion ANNULÉE ne retire pas son plancher du tableau du
      // calque (jusqu'au compactage du chargement). 127 cycles « fusionner M,
      // ⌘Z » laissent 127 planchers fantômes à T ; la fusion suivante doit
      // PASSER (compte des planchers VIVANTS), pas tomber au refus du 127e.
      const ids = await scene(page, cdp, [BLEU, ORANGE], { verrouApres: 1 })
      const [T, M] = ids
      let rate = null
      for (let k = 0; k < 127; k++) {
        const t = await crochet(page, 'onMergeDown', M)
        if (t !== '' || (await E(page, (id) => window.__encre.stack.has(id), M))) { rate = { k, toast: t.slice(0, 160) }; break }
        await annuler(page)
      }
      const fantomes = await E(page, (id) => window.__encre.layers.planchersDe(id).length, T)
      j.cas('(P2) prémisse : 127 cycles « fusion puis ⌘Z » faits, T garde ≥ 127 planchers au tableau', '127 cycles · ≥ 127',
        { rate, planchers: fantomes }, rate === null && fantomes >= 127)
      const avant = await capture(page, cdp)
      const t = await crochet(page, 'onMergeDown', M)
      const apres = await capture(page, cdp)
      j.cas('(P2) la fusion suivante PASSE (planchers vivants comptés, pas les fantômes), dessin d’avant au lissage près', `fusionné · pas de toast · ≤ ${PX_LISSAGE} px`,
        { toast: t.slice(0, 200), rendu: fmt(ecart(avant, apres)) },
        t === '' && !(await E(page, (id) => window.__encre.stack.has(id), M)) && auLissagePres(ecart(avant, apres)))
    })

    j.cas('aucune erreur de page', '0', erreurs, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
