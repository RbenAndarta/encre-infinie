/**
 * BANC DE L'ORDRE ENTRE CHAMPS DE NŒUD (constat A89b).
 *
 * LE DÉFAUT : chaque champ de nœud dessinait dans SON conteneur, racine d'abord.
 * Le depth buffer ne tient l'empilement que si l'OPAQUE est dessiné avant les
 * translucides : un translucide PLUS RÉCENT d'un champ dessiné tôt gravait sa
 * profondeur, et une encre opaque PLUS ANCIENNE d'un champ dessiné ensuite était
 * rejetée sous lui — le surligneur paraissait posé sur le PAPIER. Visible :
 *  - en régime exact (×10¹⁵), l'arête d'un ancêtre rangée au champ de la caméra
 *    (A89) sous un translucide plus récent de l'ancêtre resté au sien — loupe f64
 *    tracée plus zoomée (L, = `banc:gomme-regle` X bis), verrou d'épaisseur (V) ;
 *  - sans aucune loupe : l'encre d'un NŒUD sous un translucide plus récent de la
 *    racine resté en CHUNK (N) — le mécanisme du plafond `ARETE_MAX`, où l'ancêtre
 *    au-delà du plafond reste lui aussi au chunk de son champ.
 *
 * LA MESURE — une métrique de COULEUR, pas de luminance : le surligneur est
 * ORANGE (touche 5) et l'encre dessous NOIRE (touche 1, ou un aplat #202020).
 * La couleur moyenne d'un carré de 8 × 8 px (4 × 8 sur la colonne d'un
 * verrouillé) au croisement est classée vers la plus proche de trois couleurs
 * PRÉDITES par la formule du mélange normal, à partir du DOCUMENT (couleurs,
 * `alpha` du surligneur, papier de `stack.background`) :
 *  - « glacis » = encre·(1 − α) + surligneur·α — attendu ;
 *  - « papier » = papier·(1 − α) + surligneur·α — le défaut (encre rejetée) ;
 *  - « encre »  = l'encre seule — un surligneur ABSENT (sans ce troisième pôle,
 *    un surligneur disparu passerait pour un glacis sur fond noir : X bis, en
 *    noir sur noir, ne le distingue pas).
 * Verdict : la plus proche est « glacis », à ≤ `TOL` par canal.
 *
 * NON-RÉGRESSIONS (vertes avant comme après) : R, l'ordre inverse (pinceau
 * RÉCENT sur surligneur ancien) ; A, un aplat récent sur l'arête (un aplat a
 * toujours `alpha = 1` — `addAplat` — : il n'est PAS porteur, le depth tranche
 * l'opaque contre l'opaque quel que soit l'ordre de dessin).
 *
 * CONTRE-PREUVE : `stack.sabotageSansHote` (posé avant la naissance des champs de
 * nœud) rend le rangement d'avant — L, V et N doivent y retomber au pôle « papier ».
 *
 * ⚠️ `?seed=1` : persistance coupée, le document de Reda n'est jamais touché.
 *
 * Usage : ENCRE_URL=http://localhost:PORT node bancs/banc-ordre-champs.mjs
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, recharger, reglerTaille } from './pilote.mjs'

const W = 1280
const H = 800
const XG = 640
const Y_AXE = 400
const LOIN = 5e3
/** Écart maximal par canal entre la couleur lue et le glacis prédit. */
const TOL = 24
/** Les touches de palette : encre (#1c1c1e) et orange (#f2a33c). */
const T_ENCRE = '1'
const T_ORANGE = '5'
const T_BLEU = '3'

const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** Zoom ×`f` vers un point d'écran, puis attente de la bascule d'étage. */
async function zoomer(page, x, y, f) {
  await page.evaluate(
    ([a, b, ff]) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(a, b, ff)
    },
    [x, y, f],
  )
  await dodo(page, 250)
  for (let i = 0; i < 30; i++) {
    const e = await page.evaluate(() => window.__encre.etageCam())
    if (e.zoomLocal < 2 ** 32 && e.zoomLocal >= 2 ** -4) break
    await frame(page, 4)
  }
}

/** Le verrou d'épaisseur de l'outil courant (touche `k`, cf. `banc:gomme-verrou-epaisseur`). */
async function verrou(page, on) {
  const a = await page.evaluate(() => document.getElementById('btn-epaisseur')?.getAttribute('aria-pressed'))
  if ((a === 'true') !== on) {
    await page.mouse.move(640, 700)
    await page.keyboard.press('k')
  }
  await dodo(page, 100)
}

/** `ORDRE_CAPTURES=<dossier>` : une capture d'écran par cellule, pour lire à l'œil. */
async function capture(page, nom) {
  const d = process.env.ORDRE_CAPTURES
  if (d) await page.screenshot({ path: `${d}/${nom}.png` })
}

/**
 * L'OUTIL, À LISSAGE NUL (dette V, 07/11). Les traits de la main sont lissés à
 * la SAISIE par une constante de temps (A38a, `lisserPas` sur
 * `event.timeStamp`), que Chrome arrondit à 100 µs avec un seuil pseudo-
 * aléatoire (cf. `horodatage`, harnais) : le même geste range des points qui
 * diffèrent d'un cheveu d'un tour à l'autre. Tracé à ×10⁶ et lu à ×10¹⁵, ce
 * cheveu devient des centaines de pixels : le bord du surligneur VERROUILLÉ de
 * V entrait dans l'écran un tour, pas l'autre (mesuré sur bc4feaa : grille
 * « glacis 96 » ou « glacis 88 · encre seule 8 », et rouge le jour où ce bord
 * coupe un carré de la grille). StreamLine 0 rend `tauLissage` nul : les points
 * rangés sont les points envoyés, au bit, et la scène est la même à chaque
 * tour. Aucun cas de ce banc ne porte sur le lissage. Relu au modèle — un
 * réglage qui n'aurait pas pris est une prémisse fausse.
 */
async function outil(page, nom) {
  await choisirOutil(page, nom)
  const lu = await page.evaluate(() => {
    const T = window.__encre.tools
    T.setFacet('streamline', 0)
    return T.brushParams().streamline
  })
  if (lu !== 0) throw new Error(`lissage de « ${nom} » : ${lu} au lieu de 0`)
}

/** Touche de palette au CLAVIER, focus rendu au document d'abord. */
async function touche(page, k) {
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}

/** Couleur moyenne [r, g, b] d'un carré d'écran. */
async function couleur(page, x, y, w = 8, h = 8) {
  const buf = await page.screenshot({ type: 'png', clip: { x, y, width: w, height: h } })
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
    const m = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) m[c] += d[i + c]
    return m.map((v) => Math.round(v / (d.length / 4)))
  }, buf.toString('base64'))
}

/** Une couleur du document : `#rrggbb` (le cas des traits) ou un entier. */
const rgb = (c) => {
  const n = typeof c === 'string' ? parseInt(c.slice(1), 16) : c
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const melange = (dessous, dessus, a) => dessous.map((v, c) => v * (1 - a) + dessus[c] * a)
const ecart = (u, v) => Math.max(...u.map((x, c) => Math.abs(x - v[c])))

/**
 * Classe la couleur lue `lu` (cf. l'en-tête) : `{ pole, ecarts }`. `encre` et
 * `sur` : les objets du document (couleur entière, `alpha`).
 */
function classer(lu, encre, sur, papier) {
  const poles = {
    glacis: melange(rgb(encre.color), rgb(sur.color), sur.alpha),
    papier: melange(rgb(papier), rgb(sur.color), sur.alpha),
    encre: rgb(encre.color),
  }
  const ecarts = Object.fromEntries(Object.entries(poles).map(([k, v]) => [k, Math.round(ecart(lu, v))]))
  const pole = Object.entries(ecarts).sort((a, b) => a[1] - b[1])[0][0]
  return { pole, ecarts, lu }
}
/**
 * LA GRILLE (L, V) — à ×10¹⁵, l'axe d'un trait tracé à ×10⁶ dévie de son pivot
 * de ~10⁸ px (le lissage dépend du temps, A38) : le bord d'un surligneur, et
 * surtout celui d'un VERROUILLÉ (largeur d'écran bornée), tombe n'importe où.
 * Une sonde fixe y lisait tantôt le glacis, tantôt l'encre seule (mesuré : V
 * vert puis rouge sur le même code). On classe donc une grille de 12 × 8 carrés
 * de 4 × 4 px (hors interface) : le pinceau ancien couvre tout l'écran (demi-
 * largeur 1,5·10¹⁶ px), donc PARTOUT où le surligneur passe, c'est le glacis — un
 * seul carré au pôle « papier » est le défaut. Depuis le lissage nul
 * (`outil`), la scène est la même à chaque tour ; la grille reste, parce
 * qu'elle juge l'écran entier et pas un point choisi sur une scène connue.
 */
async function grille(page, encre, sur, papier) {
  const buf = await page.screenshot({ type: 'png' })
  const moyennes = await page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const sx = img.width / window.innerWidth
    const out = []
    for (let gy = 0; gy < 8; gy++)
      for (let gx = 0; gx < 12; gx++) {
        const x = Math.round((90 + gx * 100) * sx)
        const y = Math.round((90 + gy * 90) * sx)
        const d = ctx.getImageData(x, y, Math.round(4 * sx), Math.round(4 * sx)).data
        const m = [0, 0, 0]
        for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) m[c] += d[i + c]
        out.push(m.map((v) => Math.round(v / (d.length / 4))))
      }
    return out
  }, buf.toString('base64'))
  const compte = { glacis: 0, papier: 0, encre: 0, horsTol: 0 }
  let exemplePapier = null
  for (const lu of moyennes) {
    const k = classer(lu, encre, sur, papier)
    compte[k.pole]++
    if (k.ecarts[k.pole] > TOL) compte.horsTol++
    if (k.pole === 'papier' && exemplePapier === null) exemplePapier = lu
  }
  return { ...compte, exemplePapier }
}
const grilleTenue = (g) => g.papier === 0 && g.horsTol === 0 && g.glacis >= 4
const fmtG = (g) => `grille 96 : glacis ${g.glacis} · papier ${g.papier} · encre seule ${g.encre} · hors tolérance ${g.horsTol}${g.exemplePapier ? ` (papier lu ${g.exemplePapier.join(',')})` : ''}`
const glacisTenu = (k) => k.pole === 'glacis' && k.ecarts.glacis <= TOL
const fmtK = (k) => `lu ${k.lu.join(',')} → ${k.pole} (écarts ${JSON.stringify(k.ecarts)})`

/** Page neuve à ×1, loin de l'origine ; le sabotage AVANT toute encre. */
async function depart(page, sabotage, loin = LOIN) {
  await recharger(page, { query: '?seed=1' })
  await dodo(page, 200)
  await page.evaluate(
    ([L, px, py, sab]) => {
      // `true` : champs de nœud non hébergés ; `'coupes'` : hébergés, coupures
      // hors champ gardées par champ (cas C).
      window.__encre.stack.sabotageSansHote = sab === true
      window.__encre.stack.sabotageCoupesLocales = sab === 'coupes'
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(px, py, 1 / c.tzoom)
      c.x = L
      c.y = L
      c.tx = L
      c.ty = L
    },
    [loin, XG, Y_AXE, sabotage],
  )
  await dodo(page, 250)
}

const etat = (page) =>
  page.evaluate(() => {
    const e = window.__encre.etageCam()
    // Les DEUX derniers objets : `?seed=1` en pose un premier, hors sujet.
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase).slice(-2)
    return {
      node: e.node,
      zoomTotal: e.zoomTotal,
      aretes: window.__encre.reancrage().aretes,
      traits: v.map((s) => ({ nd: s.nd ?? 0, alpha: s.alpha, color: s.color, order: s.order, verrou: !!s.thicknessLocked, aplat: s.forme === 'aplat' })),
      papier: window.__encre.stack.background.color,
    }
  })

/**
 * L / V / R / A — un Pinceau de 30 px à ×1 (racine), un second objet à ×10⁶
 * (toujours la racine) qui le traverse, puis la plongée à ×10¹⁵ au croisement.
 * `second` : 'surligneur' | 'surligneur-verrou' | 'aplat'. `inverse` : le
 * surligneur d'abord, le pinceau ensuite (R).
 */
async function celluleRacine(page, cdp, second, { inverse = false, sabotage = false } = {}) {
  await depart(page, sabotage)
  const pinceau = async () => {
    await outil(page, 'pinceau')
    await touche(page, T_ENCRE)
    await reglerTaille(page, 30)
    await geste(cdp, segment(200, Y_AXE, 1100, Y_AXE, 45, 0.9), { type: 'pen' })
    await dodo(page, 300)
  }
  if (!inverse) await pinceau()
  for (let k = 0; k < 3; k++) await zoomer(page, XG, Y_AXE, 100)
  if (second === 'aplat') {
    const r = await page.evaluate(() =>
      window.__encre.poserAplat({ anneaux: [-200, -200, 200, -200, 200, 200, -200, 200], couleur: '#d02020', ici: true }),
    )
    if (!r.ok) throw new Error(`aplat refusé : ${r.raison}`)
  } else {
    await outil(page, 'surligneur')
    await touche(page, T_ORANGE)
    if (second === 'surligneur-verrou') await verrou(page, true)
    await geste(cdp, segment(XG, 150, XG, 650, 30, 0.9), { type: 'pen' })
    if (second === 'surligneur-verrou') await verrou(page, false)
  }
  await dodo(page, 300)
  if (inverse) {
    for (let k = 0; k < 3; k++) await zoomer(page, XG, Y_AXE, 0.01)
    await pinceau()
    for (let k = 0; k < 3; k++) await zoomer(page, XG, Y_AXE, 100)
  }
  for (let k = 0; k < 2; k++) await zoomer(page, XG, Y_AXE, 100)
  for (let k = 0; k < 5; k++) await zoomer(page, XG, Y_AXE, 10)
  await dodo(page, 500)
  await capture(page, `racine-${second}${inverse ? '-inverse' : ''}${sabotage ? '-sabotage' : ''}`)
  const e = await etat(page)
  // Sur la COLONNE du surligneur (un verrouillé garde sa largeur d'écran).
  const lu = await couleur(page, XG - 2, 300, 4, 8)
  const [t0, t1] = e.traits
  const k = inverse ? classer(lu, t1, t0, e.papier) : classer(lu, t0, t1, e.papier)
  const g = second.startsWith('surligneur') && !inverse ? await grille(page, t0, t1, e.papier) : null
  return { e, lu, k, g }
}

/**
 * N — L'ENCRE D'UN NŒUD sous un translucide PLUS RÉCENT de la racine, resté en
 * CHUNK (aucune loupe, aucune arête). Un aplat sombre posé à ×5·10⁹ (nœud 1),
 * dézoom ×1/20 (retour à la racine : zoom local < 2⁻⁴), surligneur vertical tracé
 * À LA RACINE au même endroit (l'aplat, plus profond, n'y est pas rendu — vu d'en
 * haut, l'encre d'un descendant est cullée), puis retour ×20 dans le nœud 1 :
 * l'aplat (champ du nœud) et le surligneur (chunk du champ racine, `zoomₐ` = 20)
 * rendent ensemble. Sonde au croisement, et sur l'aplat seul hors du surligneur.
 */
async function celluleNoeud(page, cdp, { sabotage = false } = {}) {
  // À l'ORIGINE : loin d'elle, le rebasage de la racine (|x|·zoom ≥ 10¹²) fait
  // redescendre la caméra dans un nœud SŒUR au retour, où l'encre du nœud 1 n'est
  // pas rendue (mesuré sur c95eeff, signalé à part — hors de ce constat).
  await depart(page, sabotage, 0)
  for (let k = 0; k < 4; k++) await zoomer(page, XG, Y_AXE, 100)
  await zoomer(page, XG, Y_AXE, 50)
  // Un APLAT sombre de 8 000 px de côté, né dans le nœud du regard.
  const r = await page.evaluate(() =>
    window.__encre.poserAplat({ anneaux: [-4000, -4000, 4000, -4000, 4000, 4000, -4000, 4000], couleur: '#202020', ici: true }),
  )
  if (!r.ok) throw new Error(`aplat refusé : ${r.raison}`)
  await dodo(page, 300)
  const nNoeud = await page.evaluate(() => window.__encre.etageCam().node)
  await zoomer(page, XG, Y_AXE, 1 / 20)
  const nRacine = await page.evaluate(() => window.__encre.etageCam().node)
  await outil(page, 'surligneur')
  await touche(page, T_ORANGE)
  await reglerTaille(page, 30)
  await geste(cdp, segment(XG, 150, XG, 650, 30, 0.9), { type: 'pen' })
  await dodo(page, 300)
  await zoomer(page, XG, Y_AXE, 20)
  await dodo(page, 600)
  await capture(page, `noeud${sabotage ? '-sabotage' : ''}`)
  const e = await etat(page)
  // Le surligneur, ×20, fait ~600 px de large autour du pivot : l'aplat seul se
  // lit au-delà (x = 1 100).
  const k = classer(await couleur(page, XG - 4, Y_AXE - 4), e.traits[0], e.traits[1], e.papier)
  const seule = classer(await couleur(page, 1100, Y_AXE - 4), e.traits[0], e.traits[1], e.papier)
  return { e, nNoeud, nRacine, k, seule }
}

/**
 * C (garde A89b) — LA COUPURE d'un mesh hors champ rangé par un champ de NŒUD
 * doit fendre le flux de l'HÔTE. Deux Surligneurs ORANGE à la racine (×4·10⁹),
 * voisins d'`order` : ils partagent un chunk du flux racine. Puis un Surligneur
 * BLEU à épaisseur VERROUILLÉE au nœud 1 (×4,8·10⁹) — un mesh hors champ du nœud,
 * rangé dans le flux de l'hôte —, ARRANGÉ entre les deux (le crochet d'historique
 * `applyOrders`, celui de l'Arranger). Le chunk orange enjambe alors son `order` :
 * sans coupure partagée, il (zIndex = son plus grand `order`) passe APRÈS le bleu,
 * et l'orange ANCIEN est rejeté par le depth sous lui. Sonde au croisement bleu ×
 * orange ancien, caméra au nœud 1, à l'origine (cf. N).
 */
async function celluleCoupure(page, cdp, { sabotage = false } = {}) {
  await depart(page, sabotage, 0)
  await zoomer(page, XG, Y_AXE, 4e9)
  const surligner = async (t, pts, verrouOn = false) => {
    await outil(page, 'surligneur')
    await touche(page, t)
    await reglerTaille(page, 30)
    if (verrouOn) await verrou(page, true)
    await geste(cdp, pts, { type: 'pen' })
    if (verrouOn) await verrou(page, false)
    await dodo(page, 300)
  }
  const n0 = await page.evaluate(() => window.__encre.etageCam().node)
  // L'orange ANCIEN sur l'axe, le RÉCENT un peu plus bas : deux `order` voisins,
  // dans la MÊME cellule du flux (ancres égales — plus haut, il changeait de
  // cellule et de chunk).
  await surligner(T_ORANGE, segment(200, Y_AXE, 1100, Y_AXE, 45, 0.9))
  await surligner(T_ORANGE, segment(200, Y_AXE + 120, 1100, Y_AXE + 120, 45, 0.9))
  // Un trait posé a son chunk à lui ; c'est la RECUISSON qui fond la cellule en
  // plages contiguës. Un aller-retour de zoom la provoque (mesuré : [1..2]), et
  // la plongée ×4 finit au nœud 1.
  await zoomer(page, XG, Y_AXE, 1 / 64)
  await dodo(page, 1500)
  await zoomer(page, XG, Y_AXE, 64 * 4)
  // La recuisson est budgétée : on attend que la cellule soit FONDUE (≤ 10 s).
  let fondu = null
  for (let i = 0; i < 40 && fondu === null; i++) {
    await dodo(page, 250)
    fondu = await page.evaluate(() => {
      const X = window.__encre
      const f = X.stack.champExistant(X.layers.activeId, 0)
      const v = X.strokes.filter((s) => !s.deleted && !s.erase).slice(-2)
      const l = v.map((s) => f?.byStroke.get(s.id)?.entry)
      return l[0] !== undefined && l[0] === l[1] ? [l[0].firstOrder, l[0].lastOrder] : null
    })
  }
  const n1 = await page.evaluate(() => window.__encre.etageCam().node)
  await surligner(T_BLEU, segment(XG, 150, XG, 650, 30, 0.9), true)
  // ARRANGÉ entre les deux orange.
  await page.evaluate(() => {
    const X = window.__encre
    const v = X.strokes.filter((s) => !s.deleted && !s.erase).slice(-3)
    X.history.hooks.applyOrders([v[2].id], [(v[0].order + v[1].order) / 2])
  })
  await dodo(page, 600)
  await capture(page, `coupure${sabotage ? '-' + sabotage : ''}`)
  const e = await page.evaluate(() => {
    const X = window.__encre
    const v = X.strokes.filter((s) => !s.deleted && !s.erase).slice(-3).sort((a, b) => a.order - b.order)
    const f = X.stack.champExistant(X.layers.activeId, 0)
    const plage = (s) => {
      const l = f?.byStroke.get(s.id)
      return l ? [l.entry.firstOrder, l.entry.lastOrder] : null
    }
    return {
      node: X.etageCam().node,
      traits: v.map((s) => ({ nd: s.nd ?? 0, alpha: s.alpha, color: s.color, order: s.order, verrou: !!s.thicknessLocked, loupe: !!s.loupe, plage: plage(s) })),
      papier: X.stack.background.color,
    }
  })
  // Triés par `order` : orange ancien, bleu, orange récent.
  const [ancien, bleu] = e.traits
  const lu = await couleur(page, XG - 2, Y_AXE - 4, 4, 8)
  const seulAncien = await couleur(page, XG - 200, Y_AXE - 4, 4, 8)
  const poles = {
    glacis: melange(melange(rgb(e.papier), rgb(ancien.color), ancien.alpha), rgb(bleu.color), bleu.alpha),
    rejete: melange(rgb(e.papier), rgb(bleu.color), bleu.alpha),
    sansBleu: melange(rgb(e.papier), rgb(ancien.color), ancien.alpha),
  }
  const ecarts = Object.fromEntries(Object.entries(poles).map(([k2, v]) => [k2, Math.round(ecart(lu, v))]))
  const pole = Object.entries(ecarts).sort((a, b) => a[1] - b[1])[0][0]
  return { e, n: [n0, n1], fondu, lu, seulAncien, ecartSeul: Math.round(ecart(seulAncien, poles.sansBleu)), pole, ecarts }
}

await jouer('BANC DE L’ORDRE ENTRE CHAMPS DE NŒUD (A89b)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H })
  try {
    const premisseRacine = (r, nTraits, alpha) =>
      r.e.traits.length === nTraits && r.e.traits.every((s) => s.nd === 0) && alpha(r.e.traits) && r.e.node !== 0 && r.e.aretes >= 1

    const L = await celluleRacine(page, cdp, 'surligneur')
    j.cas(
      'prémisse · L · pinceau ancien et surligneur récent (×10⁶) à la racine, caméra en arête à ×10¹⁵',
      'deux traits nd 0, le second translucide ; caméra hors racine, ≥ 1 arête',
      JSON.stringify(L.e),
      premisseRacine(L, 2, (t) => t[0].alpha === 1 && t[1].alpha < 1),
    )
    j.cas('L · arête ancienne sous un surligneur récent de l’ancêtre (loupe f64) : le glacis', `grille : aucun carré au pôle « papier », tous à ≤ ${TOL}, ≥ 4 au glacis`, fmtG(L.g), grilleTenue(L.g))

    const V = await celluleRacine(page, cdp, 'surligneur-verrou')
    j.cas(
      'prémisse · V · le surligneur récent est À ÉPAISSEUR VERROUILLÉE',
      'deux traits nd 0, le second translucide et verrouillé ; caméra en arête',
      JSON.stringify(V.e),
      premisseRacine(V, 2, (t) => t[1].alpha < 1 && t[1].verrou),
    )
    j.cas('V · arête ancienne sous un surligneur VERROUILLÉ récent de l’ancêtre : le glacis', `grille : aucun carré au pôle « papier », tous à ≤ ${TOL}, ≥ 4 au glacis`, fmtG(V.g), grilleTenue(V.g))

    const N = await celluleNoeud(page, cdp)
    j.cas(
      'prémisse · N · aplat sombre au nœud 1, surligneur récent tracé à la racine, caméra revenue au nœud 1',
      'aplat nd 1 opaque, surligneur nd 0 translucide plus récent ; tracés aux nœuds 1 puis 0 ; caméra nœud 1, aucune arête ; hors du surligneur, l’aplat seul',
      `${JSON.stringify(N.e)} · nœuds du tracé ${N.nNoeud} puis ${N.nRacine} · hors surligneur : ${fmtK(N.seule)}`,
      N.e.traits.length === 2 &&
        N.e.traits[0].nd === 1 &&
        N.e.traits[0].aplat &&
        N.e.traits[1].nd === 0 &&
        N.e.traits[1].alpha < 1 &&
        N.e.traits[1].order > N.e.traits[0].order &&
        N.nNoeud === 1 &&
        N.nRacine === 0 &&
        N.e.node === 1 &&
        N.e.aretes === 0 &&
        N.seule.pole === 'encre',
    )
    j.cas('N · encre d’un nœud sous un translucide récent de la racine (chunk, sans loupe) : le glacis', `pôle « glacis » à ≤ ${TOL}`, fmtK(N.k), glacisTenu(N.k))

    /**
     * RJ — LE REJEU troque le champ RACINE et la map des champs de NŒUD contre
     * des neufs (A116-0), les champs de nœud du rejeu hébergés par le champ de
     * rejeu et détruits avec lui. Après un rejeu, la scène de N doit revenir au
     * pixel près — un champ de travail hébergé par le champ de rejeu (détruit à
     * sa fin) la viderait.
     */
    const avantRj = [await couleur(page, XG - 4, Y_AXE - 4), await couleur(page, 1100, Y_AXE - 4)]
    const lance = await page.evaluate(() => window.__encre.rejouer(1, false) !== null)
    let bilanRj = null
    for (let i = 0; i < 120 && bilanRj === null; i++) {
      await dodo(page, 250)
      bilanRj = await page.evaluate(() => window.__encre.rejeuBilan())
    }
    await dodo(page, 400)
    const apresRj = [await couleur(page, XG - 4, Y_AXE - 4), await couleur(page, 1100, Y_AXE - 4)]
    if (bilanRj !== null && bilanRj.refus !== null) j.nonJoue('RJ · rejeu', `refusé : ${bilanRj.refus}`)
    else
      j.cas(
        'RJ · après un rejeu, l’aplat du nœud et le glacis reviennent (hôte = champ racine de travail)',
        'rejeu lancé et clos, ≥ 1 image ; croisement et aplat seul identiques à ±2 par canal',
        `lancé ${lance} · bilan ${bilanRj === null ? 'aucun' : JSON.stringify({ ok: bilanRj.ok, images: bilanRj.images, traits: bilanRj.traits })} · avant ${JSON.stringify(avantRj)} · après ${JSON.stringify(apresRj)}`,
        lance && bilanRj !== null && bilanRj.ok && bilanRj.images > 0 && ecart(avantRj[0], apresRj[0]) <= 2 && ecart(avantRj[1], apresRj[1]) <= 2,
      )

    const R = await celluleRacine(page, cdp, 'surligneur', { inverse: true })
    j.cas(
      'R · non-régression : pinceau RÉCENT sur surligneur ancien (ordre inverse de L), à ×10¹⁵',
      'deux traits nd 0, le second opaque ; pôle « encre » (le pinceau devant)',
      `${JSON.stringify(R.e)} · ${fmtK(R.k)}`,
      R.e.traits.length === 2 && R.e.traits[0].alpha < 1 && R.e.traits[1].alpha === 1 && R.e.node !== 0 && R.k.pole === 'encre' && R.k.ecarts.encre <= TOL,
    )

    const A = await celluleRacine(page, cdp, 'aplat')
    const aplatRouge = [0xd0, 0x20, 0x20]
    j.cas(
      'A · non-régression : aplat RÉCENT (opaque, #d02020) sur l’arête ancienne, à ×10¹⁵',
      `deux objets nd 0, le second un aplat ; caméra en arête ; la couleur de l’aplat à ≤ ${TOL}`,
      `${JSON.stringify(A.e)} · lu ${A.lu.join(',')}`,
      A.e.traits.length === 2 && A.e.traits[1].aplat && A.e.node !== 0 && ecart(A.lu, aplatRouge) <= TOL,
    )

    const C = await celluleCoupure(page, cdp)
    j.cas(
      'prémisse · C · deux orange voisins à la racine, bleu verrouillé du nœud 1 ARRANGÉ entre eux, caméra au nœud 1',
      'par order : nd 0 / 1 / 0 ; bleu verrouillé, translucide, hors champ ; les deux orange dans UN chunk racine avant l’Arranger, sans loupe ; tracés aux nœuds 0 puis 1 ; l’orange ancien seul à ≤ TOL',
      `${JSON.stringify(C.e.traits)} · chunk commun avant l’Arranger ${JSON.stringify(C.fondu)} · nœuds ${C.n.join(' → ')} · caméra ${C.e.node} · orange seul ${C.seulAncien.join(',')} (écart ${C.ecartSeul})`,
      C.e.traits.length === 3 &&
        C.e.traits[0].nd === 0 && C.e.traits[1].nd === 1 && C.e.traits[2].nd === 0 &&
        C.e.traits[1].verrou && C.e.traits[1].alpha < 1 && C.e.traits[1].plage === null &&
        C.e.traits[0].plage !== null && C.e.traits[2].plage !== null && !C.e.traits[0].loupe && !C.e.traits[2].loupe &&
        C.fondu !== null && C.n[0] === 0 && C.n[1] === 1 && C.e.node === 1 && C.ecartSeul <= TOL,
    )
    j.cas(
      'C · la coupure d’un mesh hors champ de NŒUD fend le flux de l’HÔTE : l’orange ancien reste sous le bleu',
      `pôle « glacis » (bleu sur orange) à ≤ ${TOL}, ni « rejeté » (bleu sur papier) ni « sansBleu »`,
      `lu ${C.lu.join(',')} → ${C.pole} (écarts ${JSON.stringify(C.ecarts)})`,
      C.pole === 'glacis' && C.ecarts.glacis <= TOL,
    )

    // CONTRE-PREUVES : le rangement d'avant, posé par le sabotage, refait le défaut.
    const Cs = await celluleCoupure(page, cdp, { sabotage: 'coupes' })
    j.cas('contre-preuve · C sous sabotage (coupures gardées par champ) : le glacis doit tomber', `pôle « glacis » à ≤ ${TOL}`, `lu ${Cs.lu.join(',')} → ${Cs.pole} (écarts ${JSON.stringify(Cs.ecarts)})`, Cs.pole === 'glacis' && Cs.ecarts.glacis <= TOL, { contrePreuve: true })
    const Ls = await celluleRacine(page, cdp, 'surligneur', { sabotage: true })
    j.cas('contre-preuve · L sous sabotage (champs de nœud non hébergés) : le glacis doit tomber', 'grille tenue', fmtG(Ls.g), grilleTenue(Ls.g), { contrePreuve: true })
    const Vs = await celluleRacine(page, cdp, 'surligneur-verrou', { sabotage: true })
    j.cas('contre-preuve · V sous sabotage (champs de nœud non hébergés) : le glacis doit tomber', 'grille tenue', fmtG(Vs.g), grilleTenue(Vs.g), { contrePreuve: true })
    const Ns = await celluleNoeud(page, cdp, { sabotage: true })
    j.cas('contre-preuve · N sous sabotage : le glacis doit tomber', `pôle « glacis » à ≤ ${TOL}`, fmtK(Ns.k), glacisTenu(Ns.k), { contrePreuve: true })

    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
