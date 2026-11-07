/**
 * BANC DU DÉGRADÉ SOUS ALPHA LOCK (tranche G1b-2, `docs/degrade/spec.md` § 3.2,
 * § 4.2 et § 8).
 *
 * Un aplat dégradé VERROUILLÉ ALPHA (`alphaLocked`) se rend par SON mesh, dans le
 * flux à son `order` avec sa coupure, au blend `alpha-lock` (DST_ALPHA,
 * 1 − SRC_ALPHA) et SANS écrire la profondeur (le contrat du chunk verrouillé,
 * `applyLockedState`) : il ne se dépose que sur l'encre PLUS ANCIENNE du calque.
 *
 * LE CHEMIN DE PRODUCTION de l'aplat verrouillé : le pot de peinture REFUSE une
 * zone sous Alpha Lock (« ne couvre que l'encre existante »). Un aplat devient
 * verrouillé par la FUSION VERS LE BAS d'un calque ÉCRÊTÉ (Clipping Mask cuit :
 * `bakeClip`, `copierObjet(s, dessous, true)`) — c'est le chemin pris ici :
 * calque B (encre), calque H au-dessus avec l'aplat dégradé (crochet
 * `poserAplat`, la zone ; `poserDegrade`, la peinture), H écrêté sur B, H fusionné
 * dans B → l'aplat renaît dans B, verrouillé, sa peinture intacte.
 *
 * L'ORACLE (f64, ici) : linéaire le long de x, #ff6000 → #0060ff (sRGB), opacités
 * 0,6 → 0,3 ; sur une encre OPAQUE E (alpha de destination 1) :
 * c(t)·a(t) + (1 − a(t))·E ; là où le calque n'a pas d'encre : le papier.
 *
 * ═══ LES CAS ═══
 *  prémisse : l'aplat de B est verrouillé, dégradé, au document.
 *  A1. 0 pixel hors de l'encre : sur toute l'emprise de l'aplat hors de la bande
 *      d'encre, le papier (≤ 3/255).
 *  A2. L'encre PLUS ANCIENNE est teintée : sous l'aplat, la bande = l'oracle.
 *  A3. L'encre PLUS RÉCENTE ne l'est pas : un trait tracé après la fusion passe
 *      dessus, de sa couleur, sur l'encre ancienne comme hors d'elle.
 *  A4. L'état et la tenue : au mesh, non uni, blend `alpha-lock`, sans écriture
 *      de profondeur, coupure du flux ; tenu après un aller-retour de zoom ×4
 *      (recuisson), après ⌘Z (la fusion défaite) puis ⇧⌘Z (identique au pixel) ;
 *      opaque (opacités à 1) : la bande = c(t) pur ; `?legacy=1`.
 * CONTRE-PREUVE : `sabotageDegradeBlendNormal` — le mesh verrouillé au blend
 * NORMAL : il couvre toute sa zone, et A1 tombe.
 * ROUGE SUR HEAD (ad5e305) : l'aplat verrouillé est UNI au chunk (premier arrêt) —
 * A2 et A4 tombent.
 *
 *   ENCRE_URL=http://localhost:4291/ npm run banc:degrade-alpha-lock
 */

import { frame, jouer, ouvrir } from './harnais.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const W = 1280
const H = 800
const C0 = [0xff, 0x60, 0x00]
const C1 = [0x00, 0x60, 0xff]
const peinture = (L, a0, a1) => ({
  genre: 'degrade', forme: 'lineaire', repere: [L, 0, 0, L, 0, 0], etendue: 'prolonger', espace: 'srgb', role: 'peindre',
  couleurs: [{ t: 0, hex: '#ff6000' }, { t: 1, hex: '#0060ff' }],
  opacites: [{ t: 0, a: a0 }, { t: 1, a: a1 }],
})
/** L'aplat (px écran à la pose) ; la bande d'encre ancienne, horizontale, y = 400. */
const D = [400, 250, 700, 550]
const tEn = (x) => (x - D[0]) / (D[2] - D[0])

const dodo = async (page, ms = 300) => {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
const arrondi = (v) => v.map(Math.round)

/** Une région RVBA de la capture, décodée dans la page. */
async function region(page, clip) {
  const png = await page.screenshot({ type: 'png', clip })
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
  }, [png.toString('base64'), clip.width, clip.height])
  const px = Buffer.from(b64, 'base64')
  return { clip, px, at: (x, y) => { const i = ((y - clip.y) * clip.width + (x - clip.x)) * 4; return [px[i], px[i + 1], px[i + 2]] } }
}
/** Moyenne 5 × 5 autour de (x, y) dans une région. */
const moy = (r, x, y) => {
  const s = [0, 0, 0]
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const p = r.at(x + i, y + j); s[0] += p[0]; s[1] += p[1]; s[2] += p[2] }
  return s.map((v) => Math.round(v / 25))
}
const plein = (page) => region(page, { x: 0, y: 0, width: W, height: H })

/** Le cadre `vue` de `dessin.chemins` mesure 1 000 unités sur la LARGEUR de la vue
 * (mesuré : « M 200 400 L 1000 400 » tombe de 256 à 1 280 px) — px écran → unités. */
const u = (px) => +(px * 1000 / W).toFixed(2)
const chemins = (page, liste) => page.evaluate((c) => window.encre.appeler('dessin.chemins', { cadre: { type: 'vue' }, chemins: c }), liste)
const L = (page, fn, ...a) => page.evaluate(([f, args]) => window.__encre.layerHooks[f](...args), [fn, a])
const etat = (page, id) => page.evaluate((i) => window.__encre.degradeEtat(i), id)

/**
 * LA SCÈNE : B (encre ancienne : une bande opaque y = 400), H écrêté avec l'aplat
 * dégradé, fusion de H dans B. Rend l'id de l'aplat VERROUILLÉ (né dans B).
 */
async function scene(page, a0, a1) {
  const r1 = await chemins(page, [{ d: `M ${u(200)} ${u(400)} L ${u(1000)} ${u(400)}`, brosse: 'pen', taille: u(60), couleur: '#203040', opacite: 1 }])
  if (!r1.ok) throw new Error('bande : ' + JSON.stringify(r1.erreur).slice(0, 160))
  await dodo(page, 200)
  const B = await page.evaluate(() => window.__encre.stack.activeId)
  await L(page, 'onAdd')
  const Hc = await page.evaluate(() => window.__encre.stack.activeId)
  const d = await page.evaluate(([r, p]) => {
    const E = window.__encre
    const c = E.camera
    c.ecranVersNoeud(r[0], r[1], 0)
    const a = E.poserAplat({ anneaux: [0, 0, r[2] - r[0], 0, r[2] - r[0], r[3] - r[1], 0, r[3] - r[1]], debuts: [0, 4], ox: c.ptX, oy: c.ptY, drawZoom: c.zoom, couleur: '#808080' })
    if (!a.ok) return { ok: false, raison: a.raison }
    const q = E.poserDegrade(a.id, p)
    return q.ok ? { ok: true, id: a.id } : { ok: false, raison: q.raison }
  }, [D, peinture(D[2] - D[0], a0, a1)])
  if (!d.ok) throw new Error('aplat : ' + d.raison)
  await L(page, 'onClip', Hc)
  await dodo(page, 200)
  await L(page, 'onMergeDown', Hc)
  await dodo(page, 500)
  const doc = await page.evaluate(([b, h]) => {
    const E = window.__encre
    const ap = E.strokes.filter((s) => !s.deleted && s.forme === 'aplat')
    return { fusionne: !E.stack.has(h), aplats: ap.map((s) => ({ id: s.id, calque: s.layerId, alock: s.alphaLocked, genre: s.peinture.genre })), B: b }
  }, [B, Hc])
  const v = doc.aplats.find((x) => x.calque === B && x.alock)
  return { doc, id: v ? v.id : null }
}

/** Les mesures A1 et A2 sur une capture. */
function juger(r, P, a0, a1, exclureX = null) {
  const INK = moy(r, 300, 400)
  const alpha = (t) => a0 + (a1 - a0) * t
  const X = [460, 550, 640].map((x) => {
    const t = tEn(x)
    const c = [0, 1, 2].map((k) => C0[k] + (C1[k] - C0[k]) * t)
    const att = c.map((v, k) => v * alpha(t) + (1 - alpha(t)) * INK[k])
    const lu = moy(r, x, 400)
    return { x, lu, att: arrondi(att), ok: ecart(lu, att) <= 4 }
  })
  // A1 : toute l'emprise de l'aplat HORS de la bande (y à plus de 40 px de 400) = le papier.
  let hors = 0
  let pire = 0
  for (let y = D[1] + 2; y < D[3] - 2; y++) {
    if (Math.abs(y - 400) <= 40) continue
    for (let x = D[0] + 2; x < D[2] - 2; x++) {
      // (Le trait PLUS RÉCENT de A3 est de l'encre : sa colonne n'est pas « hors ».)
      if (exclureX !== null && Math.abs(x - exclureX) <= 30) continue
      const e = ecart(r.at(x, y), P)
      if (e > 3) hors++
      if (e > pire) pire = e
    }
  }
  return { INK, X, tinte: X.every((x) => x.ok), hors, pire, propre: hors === 0 }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU DÉGRADÉ SOUS ALPHA LOCK (G1b-2)', async (j) => {
  /* ── CONTRE-PREUVE D'ABORD : le blend normal couvre toute la zone ── */
  {
    const o = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      const crochet = await o.page.evaluate(() => typeof window.__encre.sabotageDegradeBlendNormal === 'function')
      if (!crochet) {
        j.cas('CONTRE-PREUVE · le sabotage « blend normal » existe (`__encre.sabotageDegradeBlendNormal`)', 'présent', 'ABSENT', false)
      } else {
        await o.page.evaluate(() => window.__encre.sabotageDegradeBlendNormal(true))
        await dodo(o.page, 300)
        const P = moy(await plein(o.page), 1150, 720)
        const { id } = await scene(o.page, 0.6, 0.3)
        const r = juger(await plein(o.page), P, 0.6, 0.3)
        j.cas('A1 · SABOTAGE blend normal : le dégradé verrouillé ne déborde pas de l’encre', '0 pixel ≠ papier hors de la bande',
          { hors: r.hors, pire: r.pire, etat: await etat(o.page, id) }, r.propre, { contrePreuve: true })
      }
    } finally {
      await o.fermer()
    }
  }

  /* ── A. la scène, translucide ── */
  {
    const o = await ouvrir({ base: URL_TESTE, w: W, h: H })
    const { page } = o
    try {
      await dodo(page, 300)
      const P = moy(await plein(page), 1150, 720)
      const { doc, id } = await scene(page, 0.6, 0.3)
      j.cas('prémisse · la fusion d’un calque ÉCRÊTÉ verse l’aplat dégradé dans B, VERROUILLÉ alpha, sa peinture intacte',
        'fusionné · un aplat de B alphaLocked, genre degrade', doc, doc.fusionne && id !== null && doc.aplats.find((x) => x.id === id)?.genre === 'degrade')
      if (id === null) return
      const e = await etat(page, id)
      j.cas('A4 · rendu par SON mesh, non uni, blend `alpha-lock`, SANS écriture de profondeur, avec sa coupure du flux',
        'maillage · uni faux · alpha-lock · depthMask faux · coupure', JSON.stringify(e),
        e?.maillage === true && e.uni === false && e.blend === 'alpha-lock' && e.ecrit === false && e.coupure === true && e.auChamp === false)
      const r = juger(await plein(page), P, 0.6, 0.3)
      j.cas('prémisse · la bande d’encre ancienne se voit', 'INK ≠ papier (> 40)', { INK: r.INK, P }, ecart(r.INK, P) > 40)
      j.cas('A1 · 0 pixel hors de l’encre : l’emprise de l’aplat hors de la bande reste le papier', '0 pixel > 3/255', { hors: r.hors, pire: r.pire }, r.propre)
      j.cas('A2 · l’encre PLUS ANCIENNE est teintée : c(t)·a(t) + (1 − a)·E à t = 0,2 · 0,5 · 0,8', '≤ 4/255', r.X, r.tinte)

      /* A3. Un trait PLUS RÉCENT (tracé après la fusion, dans B) : non teinté. */
      const r3 = await chemins(page, [{ d: `M ${u(670)} ${u(150)} L ${u(670)} ${u(650)}`, brosse: 'pen', taille: u(30), couleur: '#30a050', opacite: 1 }])
      if (!r3.ok) throw new Error('trait récent : ' + JSON.stringify(r3.erreur).slice(0, 160))
      await dodo(page, 400)
      const r3c = await plein(page)
      const N0 = moy(r3c, 670, 190)
      const N1 = moy(r3c, 670, 300)
      const N2 = moy(r3c, 670, 400)
      j.cas('A3 · l’encre PLUS RÉCENTE n’est pas teintée : le trait neuf garde sa couleur sur l’aplat, hors de l’encre ancienne comme sur elle',
        'N(300) ≡ N(400) ≡ N hors aplat (≤ 3)', { hors: N0, surAplat: N1, surBande: N2 }, ecart(N0, P) > 40 && ecart(N1, N0) <= 3 && ecart(N2, N0) <= 3)
      const r3b = juger(r3c, P, 0.6, 0.3, 670)
      j.cas('A3 · et l’ancienne reste teintée, rien ne déborde', 'A1 · A2 tenus', { hors: r3b.hors, X: r3b.X.slice(0, 2) }, r3b.propre && r3b.X[0].ok && r3b.X[1].ok)

      /* A4. Tenue : recuisson, ⌘Z / ⇧⌘Z. */
      for (const z of [4, 1]) {
        await page.evaluate((zz) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(640, 400, zz / c.tzoom) }, z)
        await dodo(page, 700)
      }
      const rz = juger(await plein(page), P, 0.6, 0.3, 670)
      j.cas('A4 · après un aller-retour de zoom ×4 (recuisson), A1 et A2 tiennent', '0 hors · teinté', { hors: rz.hors, X: rz.X }, rz.propre && rz.tinte)
      const clip = { x: 380, y: 230, width: 340, height: 340 }
      const avant = await region(page, clip)
      await page.keyboard.press('Meta+z') // le trait récent
      await dodo(page, 300)
      await page.keyboard.press('Meta+z') // la fusion
      await dodo(page, 500)
      const defait = await page.evaluate((i) => ({ alock: window.__encre.strokes[i]?.alphaLocked ?? null, mort: window.__encre.strokes[i]?.deleted ?? null }), id)
      await page.keyboard.press('Meta+Shift+z')
      await dodo(page, 300)
      await page.keyboard.press('Meta+Shift+z')
      await dodo(page, 700)
      const apres = await region(page, clip)
      let n = 0
      for (let k = 0; k < avant.px.length; k += 4) if (ecart([avant.px[k], avant.px[k + 1], avant.px[k + 2]], [apres.px[k], apres.px[k + 1], apres.px[k + 2]]) > 2) n++
      j.cas('A4 · ⌘Z ×2 (trait, fusion) puis ⇧⌘Z ×2 : identique au pixel', '0 pixel > 2/255', { n, defait }, n === 0)
      j.cas('A · aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
    } finally {
      await o.fermer()
    }
  }

  /* ── A4. opaque (opacités à 1) : la bande = c(t) pur ── */
  for (const [nom, query] of [['opaque', ''], ['`?legacy=1`, translucide', '?legacy=1']]) {
    const o = await ouvrir({ base: URL_TESTE, query, w: W, h: H })
    const { page } = o
    try {
      await dodo(page, 300)
      const P = moy(await plein(page), 1150, 720)
      const [a0, a1] = nom === 'opaque' ? [1, 1] : [0.6, 0.3]
      const { id } = await scene(page, a0, a1)
      const e = id === null ? null : await etat(page, id)
      const r = juger(await plein(page), P, a0, a1)
      j.cas(`A4 · ${nom} : au mesh, alpha-lock, 0 hors de l’encre, la bande = l’oracle`, 'maillage · alpha-lock · 0 hors · ≤ 4/255',
        { etat: e, hors: r.hors, X: r.X }, e?.maillage === true && e.uni === false && e.blend === 'alpha-lock' && r.propre && r.tinte)
      j.cas(`A4 · ${nom} : aucune erreur de page`, '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
    } finally {
      await o.fermer()
    }
  }
})
