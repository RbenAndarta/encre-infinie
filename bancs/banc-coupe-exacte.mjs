/**
 * BANC DE LA COUPE EXACTE, TRANCHE 1a — les cas de la garde (06/11) que
 * `banc:a39-moteur` ne joue pas : il mesure UN trait seul, la garde a trouvé ce qui
 * casse quand le morceau à région a des VOISINS.
 *
 *  1. ZINDEX : couper le DERNIER trait d'une cellule qui en contient d'autres. Le
 *     chunk garde le zIndex du parent ; un morceau posé au même zIndex rangeait le
 *     chunk entier sous son test de région, et l'encre des AUTRES traits
 *     disparaissait hors du lasso (bloquant n°1).
 *  2. ZOOM PROFOND : la coupe exacte est REFUSÉE en le disant au-delà du seuil de
 *     la loupe (bloquant n°3 — dette f64).
 *  3. FUSION : un calque qui porte un morceau à région ne fusionne pas vers un
 *     calque verrouillé, ni n'en reçoit de l'encre verrouillée ou un écrêtage cuit
 *     (bloquant n°4, trois chemins).
 *  4. PIPETTE : `__encre.pick` (extraction de Pixi, cible SANS stencil d'origine) lit
 *     l'encre VISIBLE du morceau, pas du papier (mineur n°6).
 *  5. CHAMP LOINTAIN (DETTE, tranche 4) : la gomme pixel sur un morceau à région ne
 *     tient pas au dézoom — le morceau est « devant tout », comme le verrou A5. Le
 *     cas CONSTATE la limite (`dette`), il ne la répare pas.
 *
 * Mesure au pixel : capture d'écran, papier du document pour référence (n°131).
 *
 *     ENCRE_URL=http://localhost:4295 node bancs/banc-coupe-exacte.mjs
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, recharger, reglerTaille } from './pilote.mjs'

const W = 1280
const H = 800
const Q = '?seed=1&coupe=exacte'

function decoderPng(buf) {
  let o = 8
  let w = 0, h = 0, type = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9] }
    else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
  }
  const bpp = type === 6 ? 4 : 3
  const brut = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * bpp)
  let p = 0
  for (let y = 0; y < h; y++) {
    const f = brut[p++]
    const lig = y * w * bpp, prec = (y - 1) * w * bpp
    for (let i = 0; i < w * bpp; i++) {
      const x = brut[p + i]
      const a = i >= bpp ? out[lig + i - bpp] : 0
      const b = y > 0 ? out[prec + i] : 0
      const c = i >= bpp && y > 0 ? out[prec + i - bpp] : 0
      let v
      if (f === 0) v = x
      else if (f === 1) v = x + a
      else if (f === 2) v = x + b
      else if (f === 3) v = x + ((a + b) >> 1)
      else { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) }
      out[lig + i] = v & 255
    }
    p += w * bpp
  }
  return { w, h, bpp, px: out }
}
const capture = async (page) => decoderPng(await page.screenshot({ type: 'png' }))
const rgb = (hex) => { const v = parseInt(String(hex).replace('#', ''), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255] }
const noir = (img, papier, x, y) => {
  const i = (y * img.w + x) * img.bpp
  return Math.max(Math.abs(img.px[i] - papier[0]), Math.abs(img.px[i + 1] - papier[1]), Math.abs(img.px[i + 2] - papier[2]))
}
/** Pixels d'encre (écart > 110 au papier) présents dans `a` et absents de `b`, sur une fenêtre. */
function perdus(a, b, papier, f) {
  let n = 0
  for (let y = f[1]; y <= f[3]; y++) for (let x = f[0]; x <= f[2]; x++) if (noir(a, papier, x, y) > 110 && noir(b, papier, x, y) < 110) n++
  return n
}
const vivants = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.id !== 0).map((s) => s.id))
const dernier = async (page) => (await vivants(page)).at(-1)
async function trait(page, cdp, x0, y0, x1, y1) {
  await geste(cdp, segment(x0, y0, x1, y1, 50, 0.7), { type: 'pen' })
  await frame(page, 3)
  await page.waitForTimeout(250)
}
async function deplacer(page, pas) {
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  for (let i = 0; i < pas; i++) await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(700)
  await frame(page, 4)
}
const poserPapier = async (page) => rgb(await page.evaluate(() => window.__encre.stack.background.color))

await jouer('BANC DE LA COUPE EXACTE (tranche 1a) — les voisins du morceau à région', async (j) => {
  if (process.env.ENCRE_URL === undefined) throw new Error('ENCRE_URL requis (un Vite de banc à part)')
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: Q, w: W, h: H })
  try {
    await frame(page, 4)
    const papier = await poserPapier(page)

    /* ── 1. Le dernier trait d'une cellule qui en contient d'autres ── */
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 20)
    await trait(page, cdp, 300, 200, 700, 200) // A : le voisin, même cellule
    await trait(page, cdp, 300, 260, 700, 260) // B : le DERNIER de la cellule, celui qu'on coupe
    const ids = await vivants(page)
    const avant = await capture(page)
    const r1 = await page.evaluate(([id]) => window.__encre.coupeExacte(id, [500, 235, 760, 235, 760, 300, 500, 300], true), [ids[1]])
    j.cas('prémisse · 1 · coupe exacte de B acceptée', 'ok', JSON.stringify(r1), r1.ok === true)
    await deplacer(page, 20)
    const apres = await capture(page)
    // A est entièrement HORS du lasso : il doit rester intact au pixel.
    const fenA = [280, 180, 720, 222]
    const pA = perdus(avant, apres, papier, fenA)
    j.cas('1 · le voisin A (même cellule, hors du lasso) reste intact', '0 px d’encre perdu', `${pA} px perdus`, pA === 0)
    // CONTRE-PREUVE : l'instrument voit un voisin effacé (A lu sur une fenêtre vide).
    const vide = await capture(page)
    for (let y = fenA[1]; y <= fenA[3]; y++) for (let x = fenA[0]; x <= fenA[2]; x++) { const i = (y * vide.w + x) * vide.bpp; vide.px[i] = papier[0]; vide.px[i + 1] = papier[1]; vide.px[i + 2] = papier[2] }
    const pVide = perdus(avant, vide, papier, fenA)
    j.cas('contre-preuve · 1 · A effacé à la main', 'aucune perte (instrument aveugle)', `${pVide} px perdus`, pVide === 0, { contrePreuve: true })
    // Le morceau resté (gauche de B) et le morceau emporté (droite de B, 200 px plus bas).
    const pBg = perdus(avant, apres, papier, [280, 242, 495, 280])
    let pBd = 0
    for (let y = 242; y <= 280; y++) for (let x = 505; x <= 720; x++) if (noir(avant, papier, x, y) > 110 && noir(apres, papier, x, y + 200) < 110) pBd++
    j.cas('1 · les deux morceaux de B sont entiers', '0 px perdu à gauche (resté) et à droite (emporté de 200 px)', `gauche ${pBg} · droite ${pBd}`, pBg === 0 && pBd === 0)

    /* ── 4. La pipette lit le morceau VISIBLE (extraction sans stencil d'origine) ── */
    const pick = await page.evaluate(() => window.__encre.pick(400, 260))
    const ecartPick = Math.max(Math.abs(pick[0] - papier[0]), Math.abs(pick[1] - papier[1]), Math.abs(pick[2] - papier[2]))
    // Opaque ET loin du papier : un `pick` qui lit à travers le morceau éteint rend
    // (0, 0, 0, 0) — transparent, et « loin du papier » par accident (témoin mesuré
    // sur le code d'avant le correctif : rgba 0,0,0,0).
    j.cas('4 · `pick` sur le morceau resté lit son encre', 'alpha > 200 et écart au papier > 110', `rgba ${pick.join(',')} · écart ${ecartPick}`, pick[3] > 200 && ecartPick > 110)
    const sonde1 = await page.evaluate(() => window.__encre.regions())
    j.cas('4 · aucune cible laissée sans stencil', 'sansStencil 0', JSON.stringify(sonde1), sonde1.sansStencil === 0)

    /* ── 2. Zoom profond : refus nommé ── */
    await recharger(page, { query: Q })
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 20)
    await trait(page, cdp, 300, 300, 700, 300)
    const id2 = await dernier(page)
    await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(500, 300, 1e6) })
    await frame(page, 6)
    const r2 = await page.evaluate(([id]) => window.__encre.coupeExacte(id, [0, 0, 1280, 0, 1280, 400, 0, 400], false), [id2])
    j.cas('2 · coupe exacte refusée en zoom profond, en le disant', 'refus « zoom profond… »', JSON.stringify(r2), r2.ok === false && /zoom profond/.test(r2.refus ?? ''))

    /* ── 3. Fusion : les trois chemins refusés ── */
    const L = (fn, ...a) => page.evaluate(([f, args]) => window.__encre.layerHooks[f](...args), [fn, a])
    const actif = () => page.evaluate(() => window.__encre.stack.activeId)
    const preparer = async () => {
      await recharger(page, { query: Q })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 20)
      await trait(page, cdp, 300, 300, 700, 300)
      const bas = await actif()
      const id = await dernier(page)
      const r = await page.evaluate(([i]) => window.__encre.coupeExacte(i, [500, 260, 760, 260, 760, 340, 500, 340], false), [id])
      if (!r.ok) throw new Error(`coupe exacte refusée : ${r.refus}`)
      await L('onAdd')
      const haut = await actif()
      return { bas, haut }
    }
    // (b) encre VERROUILLÉE recopiée (planchersDesCopies)
    {
      const { haut } = await preparer()
      await L('onAlphaLock', haut)
      await choisirOutil(page, 'pinceau')
      await trait(page, cdp, 320, 300, 680, 300) // posé sous Verrou alpha, sur l'encre du dessous… dans SON calque
      const f = await page.evaluate(([h]) => { const E = window.__encre; E.layerHooks.onMergeDown(h); return { fusionne: !E.stack.has(h) } }, [haut])
      const s = await page.evaluate(() => window.__encre.regions())
      j.cas('3b · fusion d’une encre verrouillée sur un calque à morceau à région : refusée', 'fusionne faux, refusFusion 1', `${JSON.stringify(f)} · refusFusion ${s.refusFusion}`, f.fusionne === false && s.refusFusion === 1)
    }
    // (c) écrêtage CUIT (bakeClip)
    {
      const { haut } = await preparer()
      await choisirOutil(page, 'pinceau')
      await trait(page, cdp, 320, 300, 680, 300)
      await L('onClip', haut)
      const f = await page.evaluate(([h]) => { const E = window.__encre; E.layerHooks.onMergeDown(h); return { fusionne: !E.stack.has(h) } }, [haut])
      const s = await page.evaluate(() => window.__encre.regions())
      j.cas('3c · fusion d’un écrêté sur un calque à morceau à région : refusée', 'fusionne faux, refusFusion 1', `${JSON.stringify(f)} · refusFusion ${s.refusFusion}`, f.fusionne === false && s.refusFusion === 1)
    }
    // (a) le DESSOUS est déjà verrouillé (plancher de verrou posé par une fusion d'avant)
    {
      await recharger(page, { query: Q })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 20)
      await trait(page, cdp, 300, 300, 700, 300)
      await L('onAdd')
      const h1 = await actif()
      await L('onAlphaLock', h1)
      await choisirOutil(page, 'pinceau')
      await trait(page, cdp, 320, 300, 680, 300)
      const f1 = await page.evaluate(([h]) => { const E = window.__encre; E.layerHooks.onMergeDown(h); return { fusionne: !E.stack.has(h) } }, [h1])
      const bas = await actif()
      const verrouille = await page.evaluate(([b]) => window.__encre.stack.verrouille(b), [bas])
      j.cas('prémisse · 3a · le dessous porte un plancher de verrou', 'fusion faite, verrouille vrai', `${JSON.stringify(f1)} · verrouille ${verrouille}`, f1.fusionne === true && verrouille === true)
      // La porte refuse de naître dans ce calque…
      const idv = await dernier(page)
      const rv = await page.evaluate(([i]) => window.__encre.coupeExacte(i, [500, 260, 760, 260, 760, 340, 500, 340], false), [idv])
      j.cas('3a · coupe exacte refusée dans un calque à plancher de verrou', 'refus « calque à plancher de verrou »', JSON.stringify(rv), rv.ok === false && /plancher de verrou/.test(rv.refus ?? ''))
      // …et un calque au-dessus qui porte un morceau ne fusionne pas vers lui.
      await L('onAdd')
      const h2 = await actif()
      await choisirOutil(page, 'pinceau')
      await trait(page, cdp, 300, 420, 700, 420)
      const id3 = await dernier(page)
      const r3 = await page.evaluate(([i]) => window.__encre.coupeExacte(i, [500, 380, 760, 380, 760, 460, 500, 460], false), [id3])
      const f2 = await page.evaluate(([h]) => { const E = window.__encre; E.layerHooks.onMergeDown(h); return { fusionne: !E.stack.has(h) } }, [h2])
      const s = await page.evaluate(() => window.__encre.regions())
      j.cas('3a · fusion d’un calque à morceau vers un dessous verrouillé : refusée', 'coupe ok, fusionne faux, refusFusion 1', `coupe ${r3.ok} · ${JSON.stringify(f2)} · refusFusion ${s.refusFusion}`, r3.ok === true && f2.fusionne === false && s.refusFusion === 1)
    }

    /* ── 3d. Fusion PAR LOT : les deux ordres (garde 1a, passe 2, bloquant C) ── */
    for (const ordre of ['verrou-puis-morceaux', 'morceaux-puis-verrou']) {
      await recharger(page, { query: Q })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 20)
      await trait(page, cdp, 300, 300, 700, 300) // la cible, encre ordinaire
      const cibleLot = await actif()
      const couche = async (verrou) => {
        await L('onAdd')
        const id = await actif()
        if (verrou) await L('onAlphaLock', id)
        await choisirOutil(page, 'pinceau')
        await trait(page, cdp, 320, verrou ? 300 : 420, 680, verrou ? 300 : 420)
        if (!verrou) {
          const t = await dernier(page)
          const r = await page.evaluate(([i]) => window.__encre.coupeExacte(i, [500, 380, 760, 380, 760, 460, 500, 460], false), [t])
          if (!r.ok) throw new Error(`coupe exacte refusée : ${r.refus}`)
        }
        return id
      }
      const a = ordre === 'verrou-puis-morceaux' ? await couche(true) : await couche(false)
      const b = ordre === 'verrou-puis-morceaux' ? await couche(false) : await couche(true)
      const ids = [cibleLot, a, b]
      const avantN = await page.evaluate(() => window.__encre.regions())
      await page.evaluate(([l]) => window.__encre.layerHooks.onMergeMany(l), [ids])
      await frame(page, 3)
      const res = await page.evaluate(([l]) => ({ tous: l.every((i) => window.__encre.stack.has(i)), r: window.__encre.regions() }), [ids])
      j.cas(`3d · fusion par lot [cible, ${ordre}] : refusée en le disant, aucun morceau éteint`, 'les 3 calques restent, refusFusion +1, eteintsVerrou 0',
        `restent ${res.tous} · refusFusion ${avantN.refusFusion}→${res.r.refusFusion} · eteintsVerrou ${res.r.eteintsVerrou}`,
        res.tous && res.r.refusFusion === avantN.refusFusion + 1 && res.r.eteintsVerrou === 0)
    }

    /* ── 3e. Plancher d'ÉCRÊTAGE (A62 B7) : la coupe exacte refusée (garde 1a, passe 2, B) ── */
    {
      await recharger(page, { query: Q })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 20)
      await trait(page, cdp, 300, 300, 700, 300)
      const base = await actif()
      const idBase = await dernier(page)
      await L('onAdd')
      const milieu = await actif()
      await choisirOutil(page, 'pinceau')
      await trait(page, cdp, 300, 360, 700, 360)
      await L('onAdd')
      const ecrete = await actif()
      await choisirOutil(page, 'pinceau')
      await trait(page, cdp, 320, 360, 680, 360)
      const idEcrete = await dernier(page)
      await L('onClip', ecrete)
      await page.evaluate(([m]) => window.__encre.layerHooks.onMergeDown(m), [milieu])
      await frame(page, 3)
      const etat = await page.evaluate(([m, e]) => ({ milieuFusionne: !window.__encre.stack.has(m), clip: window.__encre.stack.plancherClipDe(e) }), [milieu, ecrete])
      j.cas('prémisse · 3e · l’écrêté porte un plancher d’écrêtage après la fusion de sa base', 'milieu fusionné, plancherClipDe > 0', JSON.stringify(etat), etat.milieuFusionne && etat.clip > 0)
      void base
      const rb = await page.evaluate(([i]) => window.__encre.coupeExacte(i, [500, 260, 760, 260, 760, 340, 500, 340], false), [idBase])
      const re = await page.evaluate(([i]) => window.__encre.coupeExacte(i, [500, 320, 760, 320, 760, 400, 500, 400], false), [idEcrete])
      j.cas('3e · coupe exacte refusée dans la base et dans l’écrêté à plancher d’écrêtage', 'deux refus « plancher d’écrêtage »', `${JSON.stringify(rb)} · ${JSON.stringify(re)}`,
        rb.ok === false && /écrêtage/.test(rb.refus ?? '') && re.ok === false && /écrêtage/.test(re.refus ?? ''))
    }

    /* ── 6. Pipette sur un morceau qui croise une encre plus ANCIENNE et plus RÉCENTE (un calque) ── */
    {
      await recharger(page, { query: Q })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 20)
      await trait(page, cdp, 300, 300, 700, 300) // O : plus ancien
      const o = await dernier(page)
      await trait(page, cdp, 500, 150, 500, 450) // S : le trait coupé
      const sId = await dernier(page)
      await trait(page, cdp, 300, 380, 700, 380) // N : plus récent
      const nId = await dernier(page)
      await page.evaluate(([oi, ni]) => {
        const E = window.__encre
        const ids = [oi, ni]
        const op = { type: 'recolor', ids: Uint32Array.from(ids), before: Uint32Array.from(ids.map((i) => parseInt(E.strokes[i].color.slice(1), 16))), after: Uint32Array.from([0xd02020, 0x2040d0]) }
        E.history.apply(op, false)
        E.history.push(op)
      }, [o, nId])
      const r6 = await page.evaluate(([i]) => window.__encre.coupeExacte(i, [440, 120, 560, 120, 560, 250, 440, 250], false), [sId])
      await page.waitForTimeout(500)
      await frame(page, 4)
      const sO = await page.evaluate(() => window.__encre.pick(500, 300))
      const sN = await page.evaluate(() => window.__encre.pick(500, 380))
      const noirS = (p) => p[3] > 200 && p[0] < 80 && p[1] < 80 && p[2] < 80
      const bleu = (p) => p[3] > 200 && p[2] > 150 && p[0] < 100
      j.cas('6 · pipette : le morceau passe SUR l’encre plus ancienne et SOUS la plus récente', 'S×O noir (le morceau), S×N bleu (N)',
        `coupe ${r6.ok} · S×O ${sO.join(',')} · S×N ${sN.join(',')}`, r6.ok === true && noirS(sO) && bleu(sN))
      const ecran = await capture(page)
      const px = (x, y) => { const i = (y * ecran.w + x) * ecran.bpp; return [ecran.px[i], ecran.px[i + 1], ecran.px[i + 2], 255] }
      j.cas('6 · l’écran dit la même chose que la pipette', 'S×O noir, S×N bleu à l’écran', `S×O ${px(500, 300).join(',')} · S×N ${px(500, 380).join(',')}`, noirS(px(500, 300)) && bleu(px(500, 380)))
    }

    /* ── 7. Zoom profond APRÈS la coupe (f64-a : le morceau prend une LOUPE, son éventail est
     * ramené dans le repère ancré et découpé par la fenêtre — `regionAncree`) ── */
    {
      await recharger(page, { query: Q })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 20)
      await trait(page, cdp, 500, 150, 500, 450)
      const sId = await dernier(page)
      const r7 = await page.evaluate(([i]) => window.__encre.coupeExacte(i, [440, 120, 560, 120, 560, 250, 440, 250], true), [sId])
      await deplacer(page, 30) // le morceau « dedans » part 300 px plus bas : au-dessus de y = 250, un trou
      await page.evaluate(() => { window.__encre.camera.zoomAtDirect(500, 250, 1e6) })
      await page.waitForTimeout(800)
      await frame(page, 6)
      const dessous = await page.evaluate(() => window.__encre.pick(500, 270))
      const dessus = await page.evaluate(() => window.__encre.pick(500, 230))
      const z = await page.evaluate(() => window.__encre.camera.zoom)
      // « Papier » au `pick` : un pixel où rien n'est peint revient TRANSPARENT (pré-papier,
      // leçon n°57 b) ou au papier — l'ancien critère (RVB contre le papier seul) rejetait le
      // transparent : il ne pouvait pas passer, même juste. L'ÉCRAN (composé sur le papier)
      // doit dire la même chose aux deux points (n°137 : deux cibles, mêmes verdicts).
      const papierPick = (p) => p[3] < 40 || Math.max(...[0, 1, 2].map((k) => Math.abs(p[k] - papier[k]))) < 40
      const ecran7 = await capture(page)
      const sousE = noir(ecran7, papier, 500, 270)
      const surE = noir(ecran7, papier, 500, 230)
      j.cas('7 · coupé à ×1 puis vu à ×10⁶ : le bord reste au contour (±20 px écran)', 'encre 20 px sous le bord, papier 20 px au-dessus — au pick ET à l’écran',
        `coupe ${r7.ok} · zoom ${z.toExponential(1)} · pick dessous ${dessous.join(',')} · dessus ${dessus.join(',')} · écran (écart au papier) dessous ${sousE} · dessus ${surE}`,
        r7.ok === true && dessous[3] > 200 && dessous[0] < 80 && papierPick(dessus) && sousE >= 150 && surE < 40)
    }

    /* ── 8. Exception ENTRE deux marqueurs : la frame suivante est rendue (filet `prerender`) ── */
    {
      await recharger(page, { query: Q })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 20)
      await trait(page, cdp, 300, 200, 700, 200) // O : plus ancien, dessiné AVANT les morceaux
      await trait(page, cdp, 300, 300, 700, 300) // S : coupé
      const sId = await dernier(page)
      const r8 = await page.evaluate(([i]) => window.__encre.coupeExacte(i, [500, 260, 760, 260, 760, 340, 500, 340], false), [sId])
      await page.waitForTimeout(500)
      await frame(page, 4)
      // Deux rendus SYNCHRONES : le premier lève dans le marqueur AVANT du morceau
      // « dedans » (état de test posé), le second est lu aussitôt au tampon — c'est
      // la frame d'après l'exception, et O y est dessiné avant les morceaux.
      const jouer8 = (sansFilet) => page.evaluate(([sf]) => {
        const E = window.__encre
        const gl = E.app.renderer.gl
        E.regionsSabotage({ exception: true, sansFilet: sf })
        let leve = false
        try { E.app.render() } catch { leve = true }
        E.app.render()
        const px = new Uint8Array(4)
        gl.readPixels(400, gl.drawingBufferHeight - 1 - 200, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
        E.regionsSabotage({})
        return { leve, px: [...px] }
      }, [sansFilet])
      const ok8 = await jouer8(false)
      const noir8 = (p) => p[0] < 80 && p[1] < 80 && p[2] < 80
      j.cas('8 · exception entre deux marqueurs : la frame suivante montre l’encre plus ancienne', 'exception levée, O noir au tampon',
        `coupe ${r8.ok} · levée ${ok8.leve} · O ${ok8.px.join(',')}`, r8.ok === true && ok8.leve && noir8(ok8.px))
      await frame(page, 4)
      const ko8 = await jouer8(true)
      j.cas('contre-preuve · 8 · filet coupé : la frame suivante garde le test de région', 'O noir (un filet inutile passerait)',
        `levée ${ko8.leve} · O ${ko8.px.join(',')}`, ko8.leve && noir8(ko8.px), { contrePreuve: true })
    }

    /* ── 5. CHAMP LOINTAIN + gomme pixel : la limite de la tranche 1 (DETTE) ── */
    await recharger(page, { query: '?seed=8000&coupe=exacte' })
    await frame(page, 6)
    await choisirOutil(page, 'fusain')
    await reglerTaille(page, 60)
    await trait(page, cdp, 400, 300, 800, 300)
    const id5 = await dernier(page)
    const r5 = await page.evaluate(([i]) => window.__encre.coupeExacte(i, [650, 240, 900, 240, 900, 360, 650, 360], false), [id5])
    j.cas('prémisse · 5 · coupe exacte du fusain', 'ok', JSON.stringify(r5), r5.ok === true)
    await choisirOutil(page, 'gomme')
    await reglerTaille(page, 60)
    await trait(page, cdp, 500, 240, 500, 360) // une bande à travers le morceau resté (gauche)
    await page.waitForTimeout(500)
    const monde = await page.evaluate(() => { const c = window.__encre.camera; return [c.x + (500 - c.viewW / 2) / c.zoom, c.y + (300 - c.viewH / 2) / c.zoom] })
    const proche = await page.evaluate(([wx, wy]) => { const c = window.__encre.camera; return window.__encre.pick(Math.round((wx - c.x) * c.zoom + c.viewW / 2), Math.round((wy - c.y) * c.zoom + c.viewH / 2)) }, monde)
    const ecartProche = Math.max(...[0, 1, 2].map((k) => Math.abs(proche[k] - papier[k])))
    j.cas('prémisse · 5 · de près, la bande de gomme troue le morceau', 'papier sous la bande (écart < 40)', `écart ${ecartProche}`, ecartProche < 40)
    for (let z = 0; z < 40; z++) {
      await page.evaluate(() => { window.__encre.camera.zoomAtDirect(640, 400, 0.8) })
      await frame(page, 2)
      if (await page.evaluate(() => window.__encre.state().farMode)) break
    }
    await page.waitForTimeout(1500)
    await frame(page, 6)
    const loin = await page.evaluate(([wx, wy]) => { const E = window.__encre; const c = E.camera; return { far: E.state().farMode, px: E.pick(Math.round((wx - c.x) * c.zoom + c.viewW / 2), Math.round((wy - c.y) * c.zoom + c.viewH / 2)) } }, monde)
    const ecartLoin = Math.max(...[0, 1, 2].map((k) => Math.abs(loin.px[k] - papier[k])))
    j.cas('5 · en champ lointain, la bande de gomme troue encore le morceau', `champ lointain, papier sous la bande (écart < 40)`, `far ${loin.far} · écart ${ecartLoin}`, loin.far && ecartLoin < 40, { dette: 'coupe-exacte-T4' })

    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
