/**
 * BANC DU RETOUR DANS UN NŒUD (constat A90) — « j'ai dessiné en profondeur, je
 * suis ressorti, je reviens : mon trait a disparu ».
 *
 * LE DÉFAUT (mesuré sur c95eeff puis 3206932, sonde `zoomAtDirect`) : le rite de
 * rebasage de la racine (|x|·zoom ≥ 10¹², caméra POSÉE à la racine) translate le
 * monde de la racine — traits, index, chunks, repères — mais PAS l'origine
 * `(ox, oy)` des nœuds enfants de la racine dans la table. Après lui, le nœud 1
 * désigne un endroit décalé du vecteur du rite ; au retour, la redescente calcule
 * une ancre dyadique NEUVE (`descendre` → `TableNoeuds.adopter`, égalité exacte) :
 * un nœud SŒUR naît, et l'encre du nœud 1 n'y est pas rendue.
 *
 * LE CHEMIN EST CELUI DE LA MOLETTE : des `mouseWheel` CDP sur le canevas (×1,25
 * par cran mesuré), jamais `zoomAtDirect`. Le rite se déclenche alors comme chez
 * Reda : pas pendant la rafale de descente (la soupape en vol ne part qu'à 10¹⁴),
 * mais à la PAUSE à la racine au retour, si |x|·zoom y dépasse 10¹².
 *
 * LA GRILLE : distance de l'origine D ∈ {0, 5 000, 2·10⁴, 10⁶, 10⁹} × profondeur
 * du trait {nœud 1 (×4,9·10⁹), nœud 2 (×2,5·10¹⁹)}. Le scénario : pose à (D, D)
 * ×1 ; rafale de descente ; un Pinceau au centre ; rafales de remontée jusqu'à
 * la racine à ×2,4·10⁸ ; PAUSE (la caméra se pose, le rite peut partir) ; rafales de
 * retour jusqu'à un cran du zoom du tracé. ORACLE : la caméra est revenue dans le nœud du
 * trait, et le centre de l'écran est de l'ENCRE (le trait est rendu). Chaque cas
 * annonce les rites observés APRÈS la naissance du trait : à D = 10⁶ et 10⁹ la
 * soupape en vol rebase PENDANT la descente, avant tout nœud — ces cas sont des
 * non-régressions, pas des rouges.
 *
 * CONTRE-PREUVE : `__encre.sabotageA90.noeudsFixes` (les nœuds ne suivent plus le
 * rite) doit refaire le défaut à D = 2·10⁴.
 *
 * LIMITES NOMMÉES (dossier A90) :
 *  - LA BORNE RESSENTIE DE L'INFINI : un rite qui ARRONDIRAIT l'origine d'un
 *    enfant HABITÉ de la racine (|ox − dx| ≥ 2³³ ≈ 8,6·10⁹) est REFUSÉ
 *    (`rebaseAcceptable`, raison « noeud », toast « ton dessin en profondeur est
 *    loin d'ici ») — à plus de 8,6·10⁹ unités d'un nœud habité, le zoom est donc
 *    borné comme près d'une encre fine (cas L). Les nœuds PROVISOIRES (sans
 *    encre) ne bornent rien (cas P). `f` cadre toujours le DOCUMENT
 *    (`fitToInk`), pas le nœud fautif ;
 *  - les documents DÉJÀ sur disque gardent leurs nœuds décalés par les rites
 *    passés (aucune réparation rétroactive), et les nœuds SŒURS déjà
 *    matérialisés restent en place.
 *
 * ⚠️ `?seed=1` : persistance coupée, le document de Reda n'est jamais touché.
 * Usage : ENCRE_URL=http://localhost:PORT node bancs/banc-retour-noeud.mjs
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, recharger, reglerTaille } from './pilote.mjs'

const W = 1280
const H = 800
const XC = 640
const YC = 400
/** Crans de descente d'un étage (×1,25¹⁰⁰ ≈ 4,9·10⁹) et de remontée jusqu'à la
 * racine (mesuré ×0,75 par cran : 14 crans → ×8,7·10⁷ depuis le nœud 1). */
const CRANS_ETAGE = 100
/** Le zoom de la PAUSE à la racine : dans la fenêtre où le rite part dès que
 * D ≥ 10¹² / Z_DEHORS ≈ 4 200 (au-dessus de 2,68·10⁸, c'est déjà le nœud 1). */
const Z_DEHORS = 2.4e8
const DISTANCES = [0, 5000, 2e4, 1e6, 1e9]
const PROFONDEURS = [1, 2]

const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** Une rafale de `n` crans de molette au centre (`dy` < 0 : on zoome), un cran
 * toutes les 16 ms, puis l'attente que la caméra se POSE (cible atteinte). */
async function molette(page, cdp, n, dy) {
  for (let i = 0; i < n; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: XC, y: YC, deltaX: 0, deltaY: dy, pointerType: 'mouse' })
    await page.waitForTimeout(16)
  }
  for (let i = 0; i < 60; i++) {
    await dodo(page, 100)
    const posee = await page.evaluate(() => {
      const c = window.__encre.camera
      return c.zoom === c.tzoom && c.x === c.tx && c.y === c.ty
    })
    if (posee) break
  }
  await dodo(page, 300)
}

/** Couleur moyenne d'un carré 8 × 8 au centre : encre (sombre) ou papier ? */
async function centre(page) {
  const buf = await page.screenshot({ type: 'png', clip: { x: XC - 4, y: YC - 4, width: 8, height: 8 } })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    let s = 0
    for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    return Math.round(s / (d.length / 4))
  }, buf.toString('base64'))
}

const etat = (page) =>
  page.evaluate(() => {
    const e = window.__encre.etageCam()
    return { node: e.node, etage: e.etage, zoom: e.zoomTotal, noeuds: window.__encre.camera.table.taille, rites: window.__rites.length }
  })

async function cellule(page, cdp, D, profondeur, sabotage = false) {
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  await page.evaluate(
    ([d, sab]) => {
      const X = window.__encre
      if (X.sabotageA90) X.sabotageA90.noeudsFixes = sab
      const c = X.camera
      c.stopGlide()
      c.zoomAtDirect(640, 400, 1 / c.tzoom)
      c.x = d
      c.y = d
      c.tx = d
      c.ty = d
      // OBSERVATION des rites (rien n'est changé à leur exécution).
      window.__rites = []
      const o = c.rebaseAppliquer
      c.rebaseAppliquer = function (dx, dy) {
        window.__rites.push([dx, dy])
        return o.call(this, dx, dy)
      }
    },
    [D, sabotage],
  )
  await dodo(page, 300)
  await molette(page, cdp, CRANS_ETAGE, -120)
  if (profondeur === 2) {
    // Un petit trait dans un coin ouvre la butée (plafond = 10¹¹ × le drawZoom
    // le plus fin du document), puis un étage de plus.
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 10)
    await geste(cdp, segment(150, 720, 200, 720, 6, 0.9), { type: 'pen' })
    await dodo(page, 300)
    await molette(page, cdp, CRANS_ETAGE, -120)
  }
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 30)
  await geste(cdp, segment(200, YC, 1100, YC, 45, 0.9), { type: 'pen' })
  await dodo(page, 400)
  const trace = await page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
    const s = v[v.length - 1]
    return { id: s.id, nd: s.nd ?? 0 }
  })
  const avant = { ...(await etat(page)), lum: await centre(page) }
  const ritesAvant = avant.rites
  // La SORTIE se règle elle aussi sur un zoom : la fenêtre du rite à la racine,
  // ×2·10⁸ à ×2,68·10⁸ (au-dessus, le nœud 1). Rafales jusqu'à y être.
  for (let k = 0; k < 8; k++) {
    const e = await etat(page)
    if (e.node === 0 && e.zoom <= Z_DEHORS) break
    await molette(page, cdp, Math.max(1, Math.ceil(Math.log(e.zoom / Z_DEHORS) / Math.log(1 / 0.75))), 120)
  }
  const dehors = await etat(page)
  // Le RETOUR se règle sur le zoom du tracé, pas sur le nombre de crans : un cran
  // de remontée ne défait pas exactement un cran de descente (mesuré : ×0,75
  // contre ×1,25). Rafales jusqu'à un cran près du zoom du tracé.
  for (let k = 0; k < 8; k++) {
    const e = await etat(page)
    if (e.zoom >= avant.zoom / 1.25 && e.node !== 0) break
    await molette(page, cdp, Math.max(1, Math.floor(Math.log(avant.zoom / e.zoom) / Math.log(1.25))), -120)
  }
  const retour = { ...(await etat(page)), lum: await centre(page) }
  return { D, profondeur, trace, avant, dehors, retour, ritesApres: retour.rites - ritesAvant }
}

/**
 * L — L'ALLER-RETOUR LOINTAIN (garde A90, bloquant) : un rite qui ARRONDIRAIT
 * l'origine d'un enfant de la racine (|ox − dx| ≥ 2³³) doit être REFUSÉ. Caméra
 * à (0,3 ; 0,3) — l'ancre de descente porte alors le bit 2⁻²⁰, qu'un décalage de
 * 2·10¹⁰ (pas de 2⁻¹⁸ à cette grandeur) effacerait. Repère « ici » à ×1 ; molette
 * jusqu'au nœud 1, un Pinceau ; remontée ; téléportation à (2·10¹⁰, 2·10¹⁰) ×100
 * (|x|·zoom = 2·10¹² : le rite est DEMANDÉ) ; pause ; VOL retour vers « ici » ;
 * molette jusqu'au zoom du tracé. ORACLE : l'origine du nœud relue au BIT, au
 * vecteur des rites observés près (`ox + Σdx === ox₀`) ; retour dans le nœud du
 * trait, encre à l'écran.
 */
async function celluleLointaine(page, cdp, sabotage = false) {
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  await page.evaluate((sab) => {
    const X = window.__encre
    X.sabotageA90.exactitudeLibre = sab
    const c = X.camera
    c.stopGlide()
    c.zoomAtDirect(640, 400, 1 / c.tzoom)
    c.x = c.tx = 0.3
    c.y = c.ty = 0.3
    window.__rites = []
    const o = c.rebaseAppliquer
    c.rebaseAppliquer = function (dx, dy) {
      window.__rites.push([dx, dy])
      return o.call(this, dx, dy)
    }
  }, sabotage)
  await dodo(page, 300)
  const ici = await page.evaluate(() => window.__encre.reperesOps.ajouter('ici')?.id ?? null)
  await molette(page, cdp, CRANS_ETAGE, -120)
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 30)
  await geste(cdp, segment(200, YC, 1100, YC, 45, 0.9), { type: 'pen' })
  await dodo(page, 400)
  const lireNoeud = () =>
    page.evaluate(() => {
      const X = window.__encre
      const v = X.strokes.filter((s) => !s.deleted && !s.erase)
      const s = v[v.length - 1]
      const n = X.camera.table.get(s.nd ?? 0)
      return { nd: s.nd ?? 0, ox: n?.ox ?? null, oy: n?.oy ?? null }
    })
  const avant = await lireNoeud()
  const zTrace = (await etat(page)).zoom
  for (let k = 0; k < 8; k++) {
    const e = await etat(page)
    if (e.node === 0 && e.zoom <= Z_DEHORS) break
    await molette(page, cdp, Math.max(1, Math.ceil(Math.log(e.zoom / Z_DEHORS) / Math.log(1 / 0.75))), 120)
  }
  await page.evaluate(() => window.__encre.teleporter(0, 2e10, 2e10, 100))
  await dodo(page, 1000)
  const loin = await page.evaluate(() => ({ refus: window.__encre.camera.rebaseRefuse, rites: window.__rites.length, x: window.__encre.camera.x }))
  await page.evaluate((id) => window.__encre.reperesOps.aller(id), ici)
  for (let i = 0; i < 40; i++) {
    await dodo(page, 200)
    if (!(await page.evaluate(() => (typeof window.__encre.vol === 'function' ? window.__encre.vol().actif : false)))) break
  }
  await dodo(page, 500)
  // Jusqu'au zoom du tracé ET sous la racine (à un cran près, ×3,9·10⁹, on peut
  // être encore au-dessus de 2³²).
  for (let k = 0; k < 8; k++) {
    const e = await etat(page)
    if (e.zoom >= zTrace / 1.25 && e.node !== 0) break
    await molette(page, cdp, Math.max(1, Math.floor(Math.log(zTrace / e.zoom) / Math.log(1.25))), -120)
  }
  const apres = await lireNoeud()
  const rites = await page.evaluate(() => window.__rites)
  const retour = { ...(await etat(page)), lum: await centre(page) }
  let sx = 0
  let sy = 0
  for (const [dx, dy] of rites) {
    sx += dx
    sy += dy
  }
  return { ici, avant, apres, rites, loin, retour, auBit: apres.ox + sx === avant.ox && apres.oy + sy === avant.oy }
}

/**
 * P — UN NŒUD PROVISOIRE NE BORNE PAS LE ZOOM (garde A90, passe 2). Un simple
 * dépassement de molette près de l'origine crée un nœud PROVISOIRE (aucune encre,
 * vivant toute la session). Loin de lui (téléportation à 2·10¹⁰ ×100, |x|·zoom =
 * 2·10¹²), le rite doit être ACCEPTÉ : il n'y a rien à protéger. ORACLE : ≥ 1 rite,
 * pas de refus, le nœud est toujours provisoire et a été translaté (origine
 * relue au vecteur du rite près, à l'arrondi près : sans encre, il n'importe pas).
 */
async function celluleProvisoire(page, cdp, sabotage = false) {
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  await page.evaluate((sab) => {
    const X = window.__encre
    X.sabotageA90.provisoiresComptes = sab
    const c = X.camera
    c.stopGlide()
    c.zoomAtDirect(640, 400, 1 / c.tzoom)
    c.x = c.tx = 0.3
    c.y = c.ty = 0.3
    window.__rites = []
    const o = c.rebaseAppliquer
    c.rebaseAppliquer = function (dx, dy) {
      window.__rites.push([dx, dy])
      return o.call(this, dx, dy)
    }
  }, sabotage)
  await dodo(page, 300)
  await molette(page, cdp, CRANS_ETAGE, -120)
  const noeud = await page.evaluate(() => {
    const X = window.__encre
    const nd = X.etageCam().node
    const n = X.camera.table.get(nd)
    return { nd, provisoire: X.camera.table.estProvisoire(nd), ox: n?.ox ?? null }
  })
  for (let k = 0; k < 8; k++) {
    const e = await etat(page)
    if (e.node === 0 && e.zoom <= Z_DEHORS) break
    await molette(page, cdp, Math.max(1, Math.ceil(Math.log(e.zoom / Z_DEHORS) / Math.log(1 / 0.75))), 120)
  }
  await page.evaluate(() => window.__encre.teleporter(0, 2e10, 2e10, 100))
  await dodo(page, 1000)
  const loin = await page.evaluate((nd) => {
    const X = window.__encre
    return {
      refus: X.camera.rebaseRefuse,
      rites: window.__rites,
      provisoire: X.camera.table.estProvisoire(nd),
      ox: X.camera.table.get(nd)?.ox ?? null,
    }
  }, noeud.nd)
  let sx = 0
  for (const [dx] of loin.rites) sx += dx
  return { noeud, loin, translate: loin.ox !== null && noeud.ox !== null && Math.abs(loin.ox + sx - noeud.ox) <= 2 ** -10 }
}

const fmt = (c) =>
  `trait nd ${c.trace.nd} · tracé : nœud ${c.avant.node} ×${c.avant.zoom.toExponential(1)} lum ${c.avant.lum} · dehors : nœud ${c.dehors.node} ×${c.dehors.zoom.toExponential(1)} · retour : nœud ${c.retour.node} ×${c.retour.zoom.toExponential(1)} lum ${c.retour.lum} · rites après le trait ${c.ritesApres} · nœuds ${c.avant.noeuds} → ${c.retour.noeuds}`

await jouer('BANC DU RETOUR DANS UN NŒUD (A90) — par la molette', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H })
  try {
    for (const p of PROFONDEURS) {
      for (const D of DISTANCES) {
        const c = await cellule(page, cdp, D, p)
        j.cas(
          `prémisse · D = ${D} · nœud ${p} · trait né en profondeur, visible, puis caméra ressortie à la racine`,
          `trait nd ≠ 0 à l'étage ${p} ; centre sombre (≤ 100) au tracé ; dehors au nœud 0`,
          fmt(c),
          c.trace.nd !== 0 && c.avant.etage === p && c.avant.lum <= 100 && c.dehors.node === 0,
        )
        j.cas(
          `D = ${D} · nœud ${p} · au retour, la caméra est dans le nœud du trait et l'encre est À L'ÉCRAN`,
          'nœud de retour = nd du trait ; centre sombre (≤ 100)',
          fmt(c),
          c.retour.node === c.trace.nd && c.retour.lum <= 100,
        )
      }
    }
    const L = await celluleLointaine(page, cdp)
    const fmtL = (c) =>
      `nœud nd ${c.avant.nd} ox ${c.avant.ox} → ${c.apres.ox} · rites ${JSON.stringify(c.rites)} · au loin : refus ${c.loin.refus}, x ${c.loin.x} · retour : nœud ${c.retour.node} ×${c.retour.zoom.toExponential(1)} lum ${c.retour.lum}`
    j.cas(
      'prémisse · L · trait au nœud 1 près de l’origine, téléportation à 2·10¹⁰ où le rite est DEMANDÉ, vol retour',
      'repère posé ; trait nd ≠ 0 ; ancre au bit 2⁻²⁰ (ox·2²⁰ impair)',
      fmtL(L),
      L.ici !== null && L.avant.nd !== 0 && Math.abs((L.avant.ox * 2 ** 20) % 2) === 1,
    )
    j.cas(
      'L · aller-retour lointain (vol ≥ 10¹⁰) : origine du nœud relue AU BIT (au vecteur des rites près), retour dans le nœud, encre à l’écran',
      'ox + Σdx === ox₀ (et oy) ; nœud de retour = nd du trait ; centre sombre',
      fmtL(L),
      L.auBit && L.retour.node === L.avant.nd && L.retour.lum <= 100,
    )
    const Ls = await celluleLointaine(page, cdp, true)
    j.cas(
      'contre-preuve · L · sabotage (le rite qui arrondit n’est plus refusé) : doit tomber',
      'ox au bit, retour dans le nœud, encre',
      fmtL(Ls),
      Ls.auBit && Ls.retour.node === Ls.avant.nd && Ls.retour.lum <= 100,
      { contrePreuve: true },
    )

    const P = await celluleProvisoire(page, cdp)
    const fmtP = (c) =>
      `nœud ${c.noeud.nd} provisoire ${c.noeud.provisoire} ox ${c.noeud.ox} → ${c.loin.ox} · au loin : refus ${c.loin.refus}, rites ${JSON.stringify(c.loin.rites)}, encore provisoire ${c.loin.provisoire}`
    j.cas(
      'prémisse · P · un dépassement de molette près de l’origine a créé un nœud PROVISOIRE (sans encre)',
      'caméra descendue dans un nœud ≠ 0, provisoire',
      fmtP(P),
      P.noeud.nd !== 0 && P.noeud.provisoire === true,
    )
    j.cas(
      'P · loin d’un nœud PROVISOIRE (2·10¹⁰), le rite est ACCEPTÉ et le nœud suit',
      '≥ 1 rite, pas de refus ; nœud toujours provisoire, translaté du vecteur des rites (à 2⁻¹⁰ près)',
      fmtP(P),
      P.loin.rites.length >= 1 && P.loin.refus === false && P.loin.provisoire === true && P.translate,
    )
    const Ps = await celluleProvisoire(page, cdp, true)
    j.cas(
      'contre-preuve · P · sabotage (les provisoires comptent) : le rite lointain doit être refusé',
      '≥ 1 rite, pas de refus',
      fmtP(Ps),
      Ps.loin.rites.length >= 1 && Ps.loin.refus === false,
      { contrePreuve: true },
    )

    // CONTRE-PREUVE : les nœuds qui ne suivent plus le rite refont le défaut.
    const s = await cellule(page, cdp, 2e4, 1, true)
    j.cas(
      'prémisse · contre-preuve · un rite a eu lieu APRÈS la naissance du trait',
      '≥ 1 rite après le trait',
      fmt(s),
      s.ritesApres >= 1,
    )
    j.cas(
      'contre-preuve · D = 2·10⁴ · nœud 1 · sabotage (nœuds fixes au rite) : le retour doit tomber',
      'nœud de retour = nd du trait ; centre sombre',
      fmt(s),
      s.retour.node === s.trace.nd && s.retour.lum <= 100,
      { contrePreuve: true },
    )
    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
