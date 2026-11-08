/**
 * BANC DES CIBLES DU DÉGRADÉ (tranche G3b, `docs/degrade/spec.md` § 4.1) — le
 * segmenté C2 de la bande (Sélection | Aplat | Sur l'encre | Calque écrêté | Vue),
 * ce que chaque cible ÉCRIT au document, les refus nommés.
 *
 * L'ORACLE est le DOCUMENT : la zone de l'aplat né (ses anneaux projetés à l'écran),
 * son nœud, `alphaLocked`, le calque neuf écrêté, le pas d'historique ; et la
 * capture pour l'Alpha Lock (rien hors de l'encre).
 *
 * ═══ LES CAS ═══
 *  B. La bande : les cinq boutons `#degrade-cible-*` ; une cible indisponible est
 *     GRISÉE avec sa raison (`title`) — sans sélection, Sélection grisée ; sélection
 *     d'OBJETS (sans frontière) : Sélection grisée « Entourez la zone » (Q8).
 *  S. Sélection à frontière (lasso) : la zone de l'aplat = la frontière (±1 px), au
 *     nœud de la sélection ; la sélection SURVIT à l'entrée, au Terminé, à la sortie.
 *  S20. Même chose à ×10²⁰ loin de l'origine : zone ±1 px, A et B ±0,5 px, nœud ≠ racine.
 *  S6. PRÉCISION DE LA ZONE (garde de G3b, arbitrage (b)) : une sélection de ~1 000 px
 *     tracée à ×1, un dégradé posé à ×10⁶ sur son bord. Le repère de la zone est À
 *     L'APPUI : les sommets de la frontière VISIBLES (à l'écran ±1 écran) collent à
 *     ±1 px. Pourquoi c'est tenable : les anneaux sont des f32, un sommet à d unités de
 *     l'appui porte d·2⁻²⁴ unité d'erreur, soit d·Z·2⁻²⁴ px à ×Z ; un sommet visible à
 *     ×Z est à d ≲ 3W/Z de l'appui, d'où ≲ 3W·2⁻²⁴ ≈ 2·10⁻⁴ px (mesuré : 2·10⁻⁶). Le
 *     bord OPPOSÉ, lui, est chiffré en NOTE (dette A98, commune à tous les aplats :
 *     E·Z·2⁻²⁴ px — ~24 px ici). L'aperçu partage le MÊME tampon que
 *     l'aplat posé (`zone` devient `anneaux`) : sa géométrie est celle qui est mesurée.
 *  A. Aplat sous l'appui : AUCUN objet neuf — l'aplat existant prend la peinture
 *     (A et B à ±0,5 px) ; UN pas : ⌘Z le rend uni. A′ : en automatique, un aplat
 *     DÉJÀ dégradé n'est pas repris (la Vue) — « Aplat » choisi le reprend.
 *  AV. Un aplat VERROUILLÉ (garde de G3b) : en automatique il est sauté (la Vue, jamais
 *     l'aplat qu'il cache) ; choisi à la main, refusé DÈS l'appui, dit.
 *  E. Sur l'encre : l'aplat né est `alphaLocked` ; hors de l'encre, le papier.
 *  L. Calque sous Alpha Lock : la cible est FORCÉE sur l'encre (choix « Vue » ignoré).
 *  K. Calque écrêté : un calque NEUF au-dessus de l'actif, `clip`, l'aplat dedans ;
 *     UN pas : ⌘Z retire le calque ET l'aplat.
 *  P. L'APERÇU « Sur l'encre » ne déborde pas de l'encre (composite exigé le temps de
 *     la séance) ; Échap : rien au document, le chemin de rendu d'avant revient.
 *  C. Un tap dans C2 PENDANT la séance : la cible suit, A reste sous l'appui.
 *  V. Sans rien : la vue (le défaut de G3a).
 *  R. Refus nommés : calque verrouillé, calque masqué — aucune séance, un toast.
 * CONTRE-PREUVE : `sabotageDegradeCibleVue` (toute cible écrit la vue) — S tombe.
 * ROUGE SUR HEAD (G3a) : pas de segmenté, toute pose écrit la vue.
 *
 *   ENCRE_URL=http://localhost:4292/ npm run banc:degrade-cibles
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil, cliquerBarreSelection } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const W = 1280
const H = 800

const dodo = async (page, ms = 250) => {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}
const droite = (x0, y0, x1, y1, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0.5])
const etat = (page) => page.evaluate(() => window.__encre.degradeGeste())
const vivants = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
const ecart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])
const toastTexte = (page) => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')

/** Le pixel ÉCRAN (x, y) lu sur une CAPTURE (le composité réel, jamais `readPixels` hors frame). */
async function pixel(page, x, y) {
  const cap = await page.screenshot({ type: 'png', clip: { x: x - 1, y: y - 1, width: 4, height: 4 } })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = 4
    cv.height = 4
    const ctx = cv.getContext('2d')
    ctx.drawImage(img, 0, 0)
    return [...ctx.getImageData(1, 1, 1, 1).data.slice(0, 3)]
  }, cap.toString('base64'))
}
const papierDe = (page) => page.evaluate(() => { const c = window.__encre.stack.background.color; return typeof c === 'number' ? [(c >> 16) & 255, (c >> 8) & 255, c & 255] : [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)) })
const ecartRvb = (p, q) => Math.max(...p.map((v, k) => Math.abs(v - q[k])))

/** Un trait opaque entre deux points ÉCRAN (écart < 800 px à ×1), par l’API : un cadre de 1 000 unités = 1 000 px monde de la racine. */
async function traitEcran(page, P, Q, taille = 40) {
  const r = await page.evaluate(([p, q, t]) => {
    const c = window.__encre.camera
    c.ecranVersNoeud(p[0], p[1], 0)
    const a = [c.ptX, c.ptY]
    c.ecranVersNoeud(q[0], q[1], 0)
    const b = [c.ptX, c.ptY]
    const x0 = Math.min(a[0], b[0]) - 100
    const y0 = Math.min(a[1], b[1]) - 100
    return window.encre.appeler('dessin.chemins', {
      cadre: { type: 'boite', x: x0, y: y0, w: 1000, h: 1000, nd: 0 },
      chemins: [{ d: `M ${a[0] - x0} ${a[1] - y0} L ${b[0] - x0} ${b[1] - y0}`, brosse: 'tech', taille: t / c.zoom, couleur: '#203040', opacite: 1 }],
    })
  }, [P, Q, taille])
  await dodo(page)
  return r
}

/** Le dernier aplat (ou celui d'id `id`) : anneaux projetés, nœud, verrou, calque, peinture, A/B projetés. */
const aplat = (page, id = null) => page.evaluate((i) => {
  const E = window.__encre
  const s = i === null ? [...E.strokes].reverse().find((x) => !x.deleted && x.forme === 'aplat') : E.strokes[i]
  if (s === undefined) return null
  const nd = s.nd ?? 0
  const c = E.camera
  const coins = []
  for (let k = 0; k < s.anneaux.length; k += 2) {
    c.noeudVersEcran(s.originX + s.anneaux[k] / s.drawZoom, s.originY + s.anneaux[k + 1] / s.drawZoom, nd)
    coins.push([c.ecrX, c.ecrY])
  }
  let A = null
  let B = null
  if (s.peinture.genre === 'degrade') {
    const [a, b, , , e, f] = s.peinture.repere
    c.noeudVersEcran(s.originX + e / s.drawZoom, s.originY + f / s.drawZoom, nd)
    A = [c.ecrX, c.ecrY]
    c.noeudVersEcran(s.originX + (e + a) / s.drawZoom, s.originY + (f + b) / s.drawZoom, nd)
    B = [c.ecrX, c.ecrY]
  }
  return { id: s.id, nd, coins, alock: s.alphaLocked, calque: s.layerId, genre: s.peinture.genre, A, B, order: s.order }
}, id)

/** Zoom vers le centre par paliers (la bascule d'étage a le temps de se faire). */
async function zoomerCentre(page, f) {
  let reste = f
  while (reste > 1.0000001) {
    const pas = Math.min(100, reste)
    await page.evaluate((k) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(c.viewW / 2, c.viewH / 2, k) }, pas)
    reste /= pas
    await dodo(page, 120)
    for (let i = 0; i < 30; i++) {
      const e = await page.evaluate(() => window.__encre.etageCam())
      if (e.zoomLocal < 2 ** 32 && e.zoomLocal >= 2 ** -4) break
      await frame(page, 4)
    }
  }
}
/** Zoom par paliers vers le point ÉCRAN (x, y), qui reste fixe. */
async function zoomerEn(page, x, y, f) {
  let reste = f
  while (reste > 1.0000001) {
    const pas = Math.min(100, reste)
    await page.evaluate(([k, a, b]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(a, b, k) }, [pas, x, y])
    reste /= pas
    await dodo(page, 120)
  }
}
/** Plonge à `z` (relève le plafond de zoom par un aplat témoin minuscule à ×10¹⁰) — le helper de `banc-degrade-geste`. */
async function plonger(page, z) {
  if (z > 1e10) {
    await zoomerCentre(page, 1e10)
    await page.evaluate(() => window.__encre.poserAplat({ anneaux: [3000, 3000, 3004, 3000, 3004, 3004], debuts: [0, 3], couleur: '#808080', ici: true }))
    await zoomerCentre(page, z / 1e10)
  } else await zoomerCentre(page, z)
  return page.evaluate(() => window.__encre.etageCam().zoomTotal)
}
/** Un lasso à la main autour du quadrilatère écran `poly`. */
async function lasso(page, cdp, poly) {
  await choisirOutil(page, 'lasso')
  const pts = []
  for (let k = 0; k <= 4; k++) {
    const [x0, y0] = poly[k % 4]
    const [x1, y1] = poly[(k + 1) % 4]
    for (let i = 0; i < 12; i++) pts.push([x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * i) / 12, 0.5])
  }
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 400)
}
/** La frontière de la sélection (son nœud, ses sommets à l'écran) contre les coins projetés d'un aplat : l'écart le pire. */
function ecartFrontiere(d, fr) {
  if (d === null || fr === null || fr.ecran === null || fr.ecran.length !== d.coins.length) return Infinity
  let pire = 0
  for (let k = 0; k < d.coins.length; k++) pire = Math.max(pire, ecart(d.coins[k], fr.ecran[k]))
  return pire
}

async function ouvrirMode(page) {
  await page.keyboard.press('g')
  await dodo(page)
}
/** Un bouton absent (HEAD) ou grisé ne se clique pas : le cas tombe sur son oracle, pas sur un délai. */
async function choisirCible(page, c) {
  const b = await page.$(`#degrade-cible-${c}:not([disabled])`)
  if (b !== null) await b.click()
  await dodo(page)
}
async function poser(page, cdp, A, B) {
  await geste(cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
  await dodo(page)
  await page.keyboard.press('Enter')
  await dodo(page, 300)
}
const boutons = (page) => page.evaluate(() => ['selection', 'aplat', 'encre', 'ecrete', 'vue'].map((c) => {
  const b = document.getElementById(`degrade-cible-${c}`)
  return b === null ? { c, existe: false } : { c, existe: true, actif: !b.disabled, titre: b.title, choisi: b.getAttribute('aria-pressed') === 'true' }
}))

async function page0(sabotage = false) {
  const o = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
  await o.page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 0; c.y = c.ty = 0 })
  if (sabotage) await o.page.evaluate(() => window.__encre.sabotageDegradeCibleVue?.(true))
  await dodo(o.page)
  return o
}

await jouer('BANC DES CIBLES DU DÉGRADÉ (G3b)', async (j) => {
  /* ── B. la bande ── */
  {
    const o = await page0()
    try {
      await ouvrirMode(o.page)
      const b = await boutons(o.page)
      const sel = b.find((x) => x.c === 'selection')
      j.cas('B · la bande porte les cinq cibles ; sans sélection, « Sélection » est grisée avec sa raison',
        '5 boutons · Sélection grisée, titre non vide', b, b.every((x) => x.existe) && sel.actif === false && sel.titre.length > 0)
      // Le VOUVOIEMENT de l'interface (G3c-3) : la raison grisée parle comme le reste.
      j.cas('B · la raison grisée vouvoie (« entourez »), comme le reste de l’interface', '/entourez/', sel.titre, /entourez/.test(sel.titre))
    } finally {
      await o.fermer()
    }
  }

  /* ── S. la sélection à frontière (et sa contre-preuve) ── */
  for (const sabotage of [false, true]) {
    const o = await page0(sabotage)
    const { page, cdp } = o
    try {
      // Un trait sous le lasso d'abord : une sélection au lasso porte une FRONTIÈRE.
      await traitEcran(page, [500, 400], [750, 420], 8)
      await lasso(page, cdp, [[380, 260], [900, 280], [860, 600], [420, 560]])
      const avant = await page.evaluate(() => ({ sel: window.__encre.state().selection, frontiere: window.__encre.selectionFrontiere?.() ?? null }))
      await ouvrirMode(page)
      const b = await boutons(page)
      // L'APERÇU dans la frontière : dedans teinté, dehors le papier (avant Terminé).
      await geste(cdp, droite(450, 350, 800, 450), { type: 'pen' })
      await dodo(page)
      const papier = await papierDe(page)
      const dedans = await pixel(page, 650, 520)
      const dehors = await pixel(page, 200, 700)
      await page.keyboard.press('Enter')
      await dodo(page, 300)
      const d = await aplat(page)
      const fr = avant.frontiere
      const pire = ecartFrontiere(d, fr)
      j.cas(`${sabotage ? 'CP · toute cible écrit la vue · ' : ''}S · Sélection à frontière : l’aperçu dans la frontière, la zone de l’aplat = la frontière (±1 px), au nœud de la sélection`,
        `cible Sélection active · aperçu dedans ≠ papier, dehors = papier · zone ±1 px · nd ${fr?.nd}`, { selection: b.find((x) => x.c === 'selection'), dedans, dehors, sommets: d?.coins.length, frontiere: fr?.ecran?.length, pire, nd: d?.nd },
        b.find((x) => x.c === 'selection')?.actif === true && ecartRvb(dedans, papier) > 20 && ecartRvb(dehors, papier) <= 3 && pire <= 1 && d?.nd === fr?.nd, sabotage ? { contrePreuve: true } : {})
      if (!sabotage) {
        await page.keyboard.press('Escape')
        await dodo(page)
        const apres = await page.evaluate(() => ({ sel: window.__encre.state().selection, frontiere: window.__encre.selectionFrontiere?.() ?? null }))
        j.cas('S · la sélection SURVIT à l’entrée, au Terminé et à la sortie du mode', `sélection ${avant.sel} · même frontière`, { avant: avant.sel, apres: apres.sel },
          apres.sel === avant.sel && avant.sel > 0 && JSON.stringify(apres.frontiere) === JSON.stringify(avant.frontiere))
      }
    } finally {
      await o.fermer()
    }
  }

  /* ── S20. la sélection à ×10²⁰, loin de l'origine : la zone et A au pixel, dans le nœud ── */
  {
    const o = await page0()
    const { page, cdp } = o
    try {
      await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 12345.678; c.y = c.ty = -9876.5 })
      const atteint = await plonger(page, 1e20)
      // Une forme sous le lasso (un aplat posé dans le nœud du regard) : le lasso la prend, avec frontière.
      await page.evaluate(() => window.__encre.poserAplat({ anneaux: [-100, -40, 100, -40, 100, 40, -100, 40], ici: true, couleur: '#5a6b7c' }))
      await dodo(page)
      await lasso(page, cdp, [[380, 260], [900, 280], [860, 600], [420, 560]])
      const fr = await page.evaluate(() => window.__encre.selectionFrontiere?.() ?? null)
      await ouvrirMode(page)
      const A = [450, 330]
      const B = [820, 520]
      await poser(page, cdp, A, B)
      const d = await aplat(page)
      const pire = ecartFrontiere(d, fr)
      j.cas(`S20 · ×1e20 (atteint ×${atteint.toExponential(1)}) loin de l’origine : la zone = la frontière (±1 px), A et B à ±0,5 px, le nœud de la sélection (≠ racine)`,
        `zone ±1 · |A|, |B| ≤ 0,5 · nd ${fr?.nd}`, { pire, eA: d?.A && ecart(d.A, A), eB: d?.B && ecart(d.B, B), nd: d?.nd, frNd: fr?.nd, erreurs: o.erreurs.length },
        atteint >= 5e19 && pire <= 1 && d?.A && ecart(d.A, A) <= 0.5 && ecart(d.B, B) <= 0.5 && d.nd === fr.nd && fr.nd !== 0 && o.erreurs.length === 0)
    } finally {
      await o.fermer()
    }
  }

  /* ── S6. la précision de la zone : posée à ×10⁶ sur le bord d'une sélection tracée à ×1 ── */
  {
    const o = await page0()
    const { page, cdp } = o
    try {
      await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 12345.678; c.y = c.ty = -9876.5 })
      await dodo(page)
      await traitEcran(page, [400, 400], [800, 420], 8)
      await lasso(page, cdp, [[140, 150], [1140, 170], [1100, 700], [180, 650]])
      const fr0 = await page.evaluate(() => window.__encre.selectionFrontiere?.() ?? null)
      // Un sommet du bord gauche, puis ×10⁶ AUTOUR de lui (il reste à sa place à l'écran).
      const k = fr0 === null ? -1 : fr0.ecran.reduce((best, q, i, t) => (q[0] < t[best][0] ? i : best), 0)
      const V = k < 0 ? [160, 400] : fr0.ecran[k]
      await zoomerEn(page, V[0], V[1], 1e6)
      const zoom = await page.evaluate(() => window.__encre.camera.zoom)
      await ouvrirMode(page)
      const A = [V[0] + 260, V[1] + 40]
      const B = [V[0] + 600, V[1] + 200]
      await poser(page, cdp, A, B)
      const d = await aplat(page)
      const fr = await page.evaluate(() => window.__encre.selectionFrontiere?.() ?? null)
      let visible = 0
      let pireVisible = 0
      let pireTout = 0
      if (d !== null && fr !== null && fr.ecran !== null && fr.ecran.length === d.coins.length) {
        for (let i = 0; i < d.coins.length; i++) {
          const e = ecart(d.coins[i], fr.ecran[i])
          pireTout = Math.max(pireTout, e)
          const q = fr.ecran[i]
          if (q[0] >= -W && q[0] <= 2 * W && q[1] >= -H && q[1] <= 2 * H) {
            visible++
            pireVisible = Math.max(pireVisible, e)
          }
        }
      }
      j.cas(`S6 · ×${zoom.toExponential(1)} sur le bord d’une sélection tracée à ×1 : les sommets visibles de la zone collent à la frontière (±1 px, f32 relatif à l’appui)`,
        '≥ 1 sommet visible · écart ≤ 1 px · A et B ±0,5 px', { visible, pireVisible, eA: d?.A && ecart(d.A, A), eB: d?.B && ecart(d.B, B), erreurs: o.erreurs.length },
        zoom >= 5e5 && visible >= 1 && pireVisible <= 1 && d?.A && ecart(d.A, A) <= 0.5 && ecart(d.B, B) <= 0.5 && o.erreurs.length === 0)
      j.note(`S6 · bord OPPOSÉ (hors vue, dette A98 commune aux aplats — E·Z·2⁻²⁴ px) : pire écart de la zone à la frontière ${pireTout.toFixed(2)} px à ×${zoom.toExponential(1)}`)
    } finally {
      await o.fermer()
    }
  }

  /* ── A. l'aplat sous l'appui ── */
  {
    const o = await page0()
    const { page, cdp } = o
    try {
      // L'aplat couvre l'écran (400..800, 300..550) : `ici` = px d'écran autour du centre de la vue.
      const id = await page.evaluate(() => window.__encre.poserAplat({ anneaux: [-240, -100, 160, -100, 160, 150, -240, 150], ici: true, couleur: '#808080' }).id)
      await dodo(page)
      const n0 = await vivants(page)
      await ouvrirMode(page)
      const A = [450, 350]
      const B = [750, 500]
      await poser(page, cdp, A, B)
      const d = await aplat(page, id)
      const n1 = await vivants(page)
      j.cas('A · Aplat sous l’appui : AUCUN objet neuf, l’aplat existant prend le dégradé (A, B à ±0,5 px)', `${n0} objets · degrade · |A|, |B| ≤ 0,5`,
        { n: n1, genre: d?.genre, eA: d?.A && ecart(d.A, A), eB: d?.B && ecart(d.B, B) }, n1 === n0 && d?.genre === 'degrade' && ecart(d.A, A) <= 0.5 && ecart(d.B, B) <= 0.5)
      await page.keyboard.press('Meta+z')
      await dodo(page)
      const u = await aplat(page, id)
      j.cas('A · UN pas : ⌘Z le rend uni (après l’avoir peint)', 'degrade → unie', [d?.genre, u?.genre], d?.genre === 'degrade' && u?.genre === 'unie')
      // A′. ⇧⌘Z le repeint ; un nouvel appui AUTOMATIQUE sur cet aplat DÉJÀ dégradé ne le
      // reprend pas (sinon une vue couverte d'un dégradé interdirait le second) : la Vue.
      await page.keyboard.press('Meta+Shift+z')
      await dodo(page)
      const r = await aplat(page, id)
      const n2 = await vivants(page)
      await poser(page, cdp, [500, 400], [700, 420])
      const r2 = await aplat(page, id)
      const n3 = await vivants(page)
      const e = await etat(page)
      j.cas('A′ · en automatique, un aplat DÉJÀ dégradé n’est pas repris : un nouvel appui pose sur la Vue',
        'redo → degrade · +1 objet · repère de l’aplat inchangé · cible vue', { redo: r?.genre, n: n3 - n2, memeA: r2?.A && r?.A && ecart(r2.A, r.A), cible: e.cible?.effective },
        r?.genre === 'degrade' && n3 - n2 === 1 && r2 !== null && ecart(r2.A, r.A) === 0 && ecart(r2.B, r.B) === 0 && e.cible?.effective === 'vue')
    } finally {
      await o.fermer()
    }
  }

  /* ── AV. l'aplat verrouillé : sauté en auto, refusé à la main ── */
  {
    const o = await page0()
    const { page, cdp } = o
    try {
      // Deux aplats empilés : celui du dessous, UNI, que le verrouillé cache ; celui du dessus, verrouillé.
      const dessous = await page.evaluate(() => window.__encre.poserAplat({ anneaux: [-240, -100, 160, -100, 160, 150, -240, 150], ici: true, couleur: '#4060a0' }).id)
      const dessus = await page.evaluate(() => window.__encre.poserAplat({ anneaux: [-240, -100, 160, -100, 160, 150, -240, 150], ici: true, couleur: '#808080' }).id)
      await dodo(page)
      // Un TAP de sélection prend l'objet du DESSUS seul ; « Verrouiller » par la barre (le chemin réel).
      await choisirOutil(page, 'selection')
      await geste(cdp, [[600, 425, 0.5]], { type: 'pen' })
      await dodo(page, 300)
      await cliquerBarreSelection(page, 'btn-sel-verrouiller')
      await dodo(page)
      await page.keyboard.press('Escape')
      await dodo(page)
      const pre = await page.evaluate(([h, b]) => ({ dessus: window.__encre.strokes[h].locked === true, dessous: window.__encre.strokes[b].locked === true, sel: window.__encre.state().selection }), [dessus, dessous])
      j.cas('AV · prémisse : l’aplat du DESSUS seul est verrouillé, rien n’est sélectionné', 'dessus verrouillé · dessous libre · sélection 0', pre, pre.dessus && !pre.dessous && pre.sel === 0)
      await ouvrirMode(page)
      const n0 = await vivants(page)
      await poser(page, cdp, [450, 350], [750, 500])
      const a1 = await aplat(page, dessus)
      const a0 = await aplat(page, dessous)
      const e = await etat(page)
      j.cas('AV · en automatique, l’aplat verrouillé est SAUTÉ : la Vue (ni lui, ni l’aplat qu’il cache)', '+1 objet · les deux aplats unis · cible vue',
        { n: (await vivants(page)) - n0, dessus: a1?.genre, dessous: a0?.genre, cible: e.cible?.effective }, (await vivants(page)) - n0 === 1 && a1?.genre === 'unie' && a0?.genre === 'unie' && e.cible?.effective === 'vue')
      await page.keyboard.press('Meta+z')
      await dodo(page)
      await choisirCible(page, 'aplat')
      await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.textContent = '' })
      await geste(cdp, droite(450, 350, 750, 500), { type: 'pen' })
      await dodo(page)
      const e2 = await etat(page)
      const t = await toastTexte(page)
      j.cas('AV · « Aplat » choisi à la main sur l’aplat verrouillé : refusé DÈS l’appui, dit', 'pas de séance · toast « verrouillé »', { mode: e2.mode, toast: t },
        e2.mode !== 'seance' && /verrouill/i.test(t))
    } finally {
      await o.fermer()
    }
  }

  /* ── E. sur l'encre ; L. Alpha Lock forcé ── */
  for (const forcee of [false, true]) {
    const o = await page0()
    const { page, cdp } = o
    try {
      await traitEcran(page, [200, 312], [1000, 312], 40)
      if (forcee) await page.evaluate(() => window.__encre.layerHooks.onAlphaLock(window.__encre.stack.activeId))
      await ouvrirMode(page)
      if (!forcee) await choisirCible(page, 'encre')
      else await choisirCible(page, 'vue')
      const n0 = await vivants(page)
      await poser(page, cdp, [300, 250], [900, 500])
      const d = await aplat(page)
      const n1 = await vivants(page)
      const hors = await pixel(page, 601, 601)
      const papier = await papierDe(page)
      const nom = forcee ? 'L · calque sous Alpha Lock : la cible est FORCÉE sur l’encre (choix « Vue » ignoré)' : 'E · Sur l’encre : l’aplat né est verrouillé alpha'
      j.cas(nom, '+1 objet · alphaLocked · hors de l’encre = papier (≤ 3)', { n: n1 - n0, alock: d?.alock, hors, papier },
        n1 - n0 === 1 && d?.alock === true && Math.max(...hors.map((v, k) => Math.abs(v - papier[k]))) <= 3)
    } finally {
      await o.fermer()
    }
  }

  /* ── K. calque écrêté ── */
  {
    const o = await page0()
    const { page, cdp } = o
    try {
      await traitEcran(page, [200, 312], [1000, 312], 40)
      const base = await page.evaluate(() => window.__encre.stack.activeId)
      const l0 = await page.evaluate(() => window.__encre.stack.layers().length)
      await ouvrirMode(page)
      await choisirCible(page, 'ecrete')
      await poser(page, cdp, [300, 250], [900, 500])
      const d = await aplat(page)
      const k = await page.evaluate((cal) => {
        const S = window.__encre.stack
        return { n: S.layers().length, clip: S.isClipped(cal), base: S.clipBaseRec(cal)?.id ?? null }
      }, d?.calque)
      j.cas('K · Calque écrêté : un calque NEUF au-dessus de l’actif, écrêté sur lui, l’aplat dedans', `${l0 + 1} calques · clip · base ${base}`, { ...k, calque: d?.calque, base },
        k.n === l0 + 1 && k.clip && k.base === base && d?.calque !== base)
      await page.keyboard.press('Escape')
      await page.keyboard.press('Meta+z')
      await dodo(page, 300)
      const u = await page.evaluate((cal) => ({ n: window.__encre.stack.layers().length, aplatVivant: window.__encre.strokes.some((s) => !s.deleted && s.forme === 'aplat' && s.layerId === cal) }), d?.calque)
      j.cas('K · UN pas : ⌘Z retire le calque ET l’aplat (après les avoir posés)', `${l0 + 1} → ${l0} calques · aucun aplat`, { avant: k.n, ...u }, k.n === l0 + 1 && u.n === l0 && !u.aplatVivant)
    } finally {
      await o.fermer()
    }
  }

  /* ── P. L'APERÇU dans sa cible, et le composite rendu à l'annulation ; C. la cible change en séance ── */
  {
    const o = await page0()
    const { page, cdp } = o
    try {
      await traitEcran(page, [200, 312], [1000, 312], 40)
      const comp0 = await page.evaluate(() => window.__encre.stack.isComposite)
      const n0 = await vivants(page)
      await ouvrirMode(page)
      await choisirCible(page, 'encre')
      await geste(cdp, droite(300, 250, 900, 500), { type: 'pen' })
      await dodo(page)
      const papier = await papierDe(page)
      const hors = await pixel(page, 601, 601)
      const sur = await pixel(page, 601, 312)
      const comp1 = await page.evaluate(() => window.__encre.stack.isComposite)
      j.cas('P · aperçu « Sur l’encre » : hors de l’encre le PAPIER, sur l’encre teinté (le composite est exigé le temps de la séance)',
        'hors ≤ 3 du papier · sur l’encre ≠ encre (#203040) · composite', { hors, sur, papier, comp1 },
        ecartRvb(hors, papier) <= 3 && ecartRvb(sur, [0x20, 0x30, 0x40]) > 20 && comp1 === true)
      await page.keyboard.press('Escape')
      await dodo(page)
      const comp2 = await page.evaluate(() => window.__encre.stack.isComposite)
      const n = await vivants(page)
      j.cas('P · Échap : rien au document, et le chemin de rendu d’AVANT revient (composite rendu)', `${n0} objets · composite ${comp0}`, { n, comp0, comp2 }, n === n0 && comp2 === comp0)
      // C. une séance « Vue », puis un tap sur « Sur l’encre » : la cible suit, A reste sous la pointe.
      await choisirCible(page, 'vue')
      await geste(cdp, droite(300, 250, 900, 500), { type: 'pen' })
      await dodo(page)
      const avant = await etat(page)
      await choisirCible(page, 'encre')
      const apres = await etat(page)
      const A = await page.evaluate(() => {
        const s = window.__encre.degradeGeste().seance
        const c = window.__encre.camera
        return s === null || !c.noeudVersEcran(s.ax, s.ay, s.nd) ? null : [c.ecrX, c.ecrY]
      })
      await page.keyboard.press('Enter')
      await dodo(page, 300)
      const d = await aplat(page)
      j.cas('C · un tap dans C2 PENDANT la séance : la cible suit (Vue → Sur l’encre), A reste sous l’appui, la pose est verrouillée',
        'vue → encre · séance gardée · |A| ≤ 0,5 · alphaLocked', { avant: avant.cible?.effective, apres: apres.cible?.effective, mode: apres.mode, eA: A && ecart(A, [300, 250]), alock: d?.alock },
        avant.cible?.effective === 'vue' && apres.cible?.effective === 'encre' && apres.mode === 'seance' && A !== null && ecart(A, [300, 250]) <= 0.5 && d?.alock === true)
    } finally {
      await o.fermer()
    }
  }

  /* ── V. sans rien : la vue ; R. refus ── */
  {
    const o = await page0()
    const { page, cdp } = o
    try {
      await ouvrirMode(page)
      const n0 = await vivants(page)
      await poser(page, cdp, [400, 400], [800, 420])
      const d = await aplat(page)
      j.cas('V · sans sélection ni aplat : la cible est la Vue (G3a)', '+1 · 4 coins', { n: (await vivants(page)) - n0, coins: d?.coins.length }, (await vivants(page)) - n0 === 1 && d?.coins.length === 4)
      await page.evaluate(() => window.__encre.layerHooks.onLayerLock(window.__encre.stack.activeId))
      await dodo(page)
      const v = await page.evaluate(() => window.__encre.stack.isLocked(window.__encre.stack.activeId))
      // Le toast du verrou lui-même dit « verrouillé » : on le vide, le refus doit PARLER à l'appui.
      await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.textContent = '' })
      await geste(cdp, droite(400, 300, 700, 400), { type: 'pen' })
      await dodo(page)
      const e = await etat(page)
      const t = await toastTexte(page)
      j.cas('R · calque verrouillé : aucune séance, un refus DIT', 'verrouillé · pas de séance · toast « dégradé … verrouillé »', { verrou: v, mode: e.mode, toast: t },
        v && e.mode !== 'seance' && /verrouill/i.test(t) && /dégradé/i.test(t))
    } finally {
      await o.fermer()
    }
  }
})
