/**
 * BANC DE LA RÉFÉRENCE SOUS L'ENCRE EN COMPOSITE — constat A22 de l'atelier.
 *
 * LE DÉFAUT QU'IL ÉPINGLE. L'image de référence est montée dans le `stage`
 * juste sous `stack.host`, donc « sous l'encre ». En chemin DIRECT (un seul
 * calque neutre) on voit papier + image + encre. Mais dès que la pile passe en
 * COMPOSITE (2ᵉ calque, opacité, fusion, gomme, effet, fond masqué…),
 * `compose()` vide l'accumulateur avec la couleur OPAQUE du fond et son sprite
 * se pose PAR-DESSUS l'image : on ne voit plus que le papier. Décalquer était
 * mort dans tout document réel, sans un mot.
 *
 * ⚠️ CE QUE CE BANC MESURE, ET OÙ IL LE LIT. L'oracle est le PIXEL de la scène
 * composée (`__encre.pick`, extraction de `app.stage`) — exception assumée à
 * « la vérité est dans le document » (leçon n°48) : la référence n'EST PAS du
 * document, le défaut n'existe que dans le rendu. Les sondes se RE-DÉRIVENT du
 * MONDE à chaque lecture (`reference().monde` → `camera.worldToScreen*`), jamais
 * des px écran mémorisés (leçon n°46). L'image importée est un aplat ROUGE pur :
 * « rougeâtre » se lit sans ambiguïté sur le papier crème et sur l'encre.
 *
 * Tout passe par les VRAIS contrôles : `#ref-fichier` (le sélecteur que le
 * bouton « Importer une image… » ouvre), le ＋ du panneau Calques, la case
 * « Au-dessus de l'encre », « ✕ Retirer », l'export PNG par `__encre.exporter`
 * (le MÊME chemin que le bouton).
 *
 * LA GARDE DE PRÉMISSE. Le cas qui rougit sur HEAD n'a de sens que si la pile
 * est RÉELLEMENT en composite quand on sonde (`stack.isComposite`), et le cas
 * mono-calque que si elle est en direct. Le cas « l'encre recouvre » n'a de
 * sens que si le trait passe bien SUR l'image (sonde dans le rectangle) et
 * HORS d'elle (témoin). L'export n'a de sens que s'il contient l'encre.
 *
 * LA POSITION AU PIXEL. La passe rend le conteneur en px écran dans une
 * texture à `resolution` : les QUATRE bords de l'image sont localisés au
 * sous-pixel (couverture sommée sur 7 pixels, cf. `bords`) et comparés à la
 * géométrie du rectangle monde projeté — en DIRECT d'abord (prémisse : c'est là
 * que l'instrument prouve qu'il lit juste), puis en composite. Un pixel de
 * décalage coûte 1, la tolérance est ½. Un double facteur d'échelle ne se voit
 * PAS à ×1 (headless), d'où une seconde partie à `deviceScaleFactor: 2`.
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, etat, obstacle, recharger, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance : sans lui le banc écrirait dans
 * l'IndexedDB du document de Reda. Ne jamais « simplifier » cette query.
 * Paramètre (`node bancs/banc-reference-composite.mjs '?seed=1&legacy=1'`) :
 * `compose` sert aussi le moteur legacy, où chaque trait est un mesh (n°27). */
const SEMIS = process.argv[2] ?? '?seed=1'
const W = 1280
const H = 800
/** Opacité de la référence à l'import (`reference.ts`, `opacite = 0.5`). */
const ALPHA_REF = 0.5
/** Le papier par défaut (`layers.ts`, `PAPER_RGBA` = #f7f5f0). */
const PAPIER = [0xf7, 0xf5, 0xf0]
/** Formule du fond attendu en composite : rouge pur ⊕ papier à 50 %. Un rendu
 * DOUBLÉ (image du `stage` + image de l'accumulateur) donnerait ≈ (253, 61, 60)
 * et tomberait sur cette tolérance. */
const ATTENDU = [0, 1, 2].map((k) => Math.round([255, 0, 0][k] * ALPHA_REF + PAPIER[k] * (1 - ALPHA_REF)))
const TOL = 6
/** Marge des sondes de bord, en px écran. */
const BORD = 3
/** Épaisseur du trait qui doit recouvrir l'image. */
const EPAISSEUR = 14

/* ─────────────────────────────── outillage ─────────────────────────────── */

const rougeatre = (p) => p !== null && p[0] > 100 && p[0] - Math.max(p[1], p[2]) > 60
const proche = (p, q, tol = TOL) => p !== null && q !== null && [0, 1, 2].every((k) => Math.abs(p[k] - q[k]) <= tol)
const rgb = (p) => (p === null ? 'null' : `(${p.join(',')})`)

const pick = (page, x, y) => page.evaluate(([a, b]) => window.__encre.pick(a, b), [Math.round(x), Math.round(y)])

/** Le rectangle ÉCRAN de la référence, re-dérivé du MONDE à chaque appel. */
const rectEcran = (page) =>
  page.evaluate(() => {
    const r = window.__encre.reference()
    if (r.monde === null) return null
    const c = window.__encre.camera
    const m = r.monde
    const xa = c.worldToScreenX(m.x0, m.y0)
    const ya = c.worldToScreenY(m.x0, m.y0)
    const xb = c.worldToScreenX(m.x1, m.y1)
    const yb = c.worldToScreenY(m.x1, m.y1)
    return {
      x0: Math.min(xa, xb), y0: Math.min(ya, yb), x1: Math.max(xa, xb), y1: Math.max(ya, yb),
      cx: (xa + xb) / 2, cy: (ya + yb) / 2,
    }
  })

/**
 * LA POSITION DES QUATRE BORDS, AU SOUS-PIXEL. 7 pixels en travers de chaque
 * bord, du dehors vers le dedans ; chacun est lu en COUVERTURE de l'image
 * (0 = rien, 1 = pleine), puis on somme : la somme est la longueur couverte,
 * donc la position du bord. Elle se compare à la GÉOMÉTRIE du rectangle monde
 * projeté, qui ne dépend d'aucun mode de rendu.
 *
 * ⚠️ LA COUVERTURE SE LIT DIFFÉREMMENT SELON LE MODE (leçon n°57 b), et c'est
 * un correctif d'instrument : la première version comparait des motifs
 * « rougeâtre ou non » du direct et du composite, et rougissait sur l'arbre
 * CORRIGÉ. En direct, `pick` rend un pixel PRÉ-papier (image seule, alpha 127) ;
 * en composite, le pixel FINAL (image ⊕ papier). Un pixel de bord à moitié
 * couvert valait (63,0,0,63) d'un côté — sous le seuil — et (249,184,180) de
 * l'autre — au-dessus. Deux lectures, une seule géométrie : on ramène chacune
 * à sa couverture avant de comparer.
 *  - direct : alpha / (255 × opacité) ;
 *  - composite : baisse du VERT sous le papier / (vert papier × opacité) — le
 *    rouge sature près de 250 et ne dit rien.
 */
function colonnesBords(r) {
  const X0 = Math.round(r.x0), X1 = Math.round(r.x1), Y0 = Math.round(r.y0), Y1 = Math.round(r.y1)
  const CX = Math.round(r.cx), CY = Math.round(r.cy)
  const d = [-3, -2, -1, 0, 1, 2, 3]
  return {
    gauche: d.map((k) => [X0 + k, CY]),
    droit: d.map((k) => [X1 - k, CY]),
    haut: d.map((k) => [CX, Y0 + k]),
    bas: d.map((k) => [CX, Y1 - k]),
  }
}
/** Longueur COUVERTE par l'image sur les 7 pixels, d'après la géométrie : les
 * pixels entiers `[X0-3, X0+4)` contre le bord réel `x0`, etc. */
function geometrie(r) {
  const X0 = Math.round(r.x0), X1 = Math.round(r.x1), Y0 = Math.round(r.y0), Y1 = Math.round(r.y1)
  const c = (v) => Math.max(0, Math.min(7, v))
  return {
    gauche: c(X0 + 4 - r.x0),
    droit: c(r.x1 - (X1 - 3)),
    haut: c(Y0 + 4 - r.y0),
    bas: c(r.y1 - (Y1 - 3)),
  }
}
const couverture = (p, mode) => {
  const v = mode === 'direct' ? p[3] / (255 * ALPHA_REF) : (PAPIER[1] - p[1]) / (PAPIER[1] * ALPHA_REF)
  return Math.max(0, Math.min(1, v))
}
async function bords(page, cols, mode) {
  const out = {}
  for (const [nom, pts] of Object.entries(cols)) {
    let somme = 0
    const detail = []
    for (const [x, y] of pts) {
      const c = couverture(await pick(page, x, y), mode)
      somme += c
      detail.push(c.toFixed(2))
    }
    out[nom] = { somme: +somme.toFixed(2), detail: detail.join(' ') }
  }
  return out
}
/**
 * LE BORD ATTENDU EN COMPOSITE, À LA RÈGLE DE RASTÉRISATION. L'accumulateur
 * n'est PAS multi-échantillonné : un pixel de texture y est couvert ssi son
 * CENTRE tombe dans le quad de l'image. À `resolution` k, un px CSS porte k
 * sous-pixels de centres `px + (i + ½)/k`, et `pick` (extraction à ×1) en rend
 * la moyenne. On compte donc exactement ce que le GPU doit écrire — et un
 * pixel de décalage coûte 1, une double échelle des centaines.
 */
function geometrieAliasee(r, cols, res) {
  const out = {}
  const dedans = {
    gauche: (x) => x >= r.x0,
    droit: (x) => x <= r.x1,
    haut: (y) => y >= r.y0,
    bas: (y) => y <= r.y1,
  }
  for (const [nom, pts] of Object.entries(cols)) {
    const horiz = nom === 'gauche' || nom === 'droit'
    let somme = 0
    for (const [x, y] of pts) {
      const base = horiz ? x : y
      let n = 0
      for (let i = 0; i < res; i++) if (dedans[nom](base + (i + 0.5) / res)) n++
      somme += n / res
    }
    out[nom] = somme
  }
  return out
}
/** Tolérances, en px : le DIRECT est antialiasé (sa couverture suit la
 * géométrie vraie), le composite est quantifié (il suit la règle exacte). */
const TOL_BORD = 0.5
const TOL_RASTER = 0.15
function ecartBords(mesure, geo) {
  let pire = 0
  for (const nom of Object.keys(geo)) pire = Math.max(pire, Math.abs(mesure[nom].somme - geo[nom]))
  return +pire.toFixed(2)
}
const resume = (mesure, geo) =>
  Object.keys(geo).map((n) => `${n} ${mesure[n].somme}/${geo[n].toFixed(2)}`).join(' · ')

const composite = (page) => page.evaluate(() => window.__encre.stack.isComposite)
const nbCalques = (page) => page.evaluate(() => window.__encre.state().calques.length)
const refEtat = (page) => page.evaluate(() => window.__encre.reference())

/** Une image PNG unie, fabriquée par le canvas de la page — le banc n'embarque
 * aucune dépendance d'encodage. */
async function pngRouge(page) {
  const url = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 48
    const x = c.getContext('2d')
    x.fillStyle = '#ff0000'
    x.fillRect(0, 0, 64, 48)
    return c.toDataURL('image/png')
  })
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
}

/** L'import par le VRAI sélecteur (`#ref-fichier`, son `change` appelle
 * `chargerReference`) — puis attente de l'état CHARGÉ, pas d'un délai. */
async function importer(page) {
  await page.setInputFiles('#ref-fichier', { name: 'rouge.png', mimeType: 'image/png', buffer: await pngRouge(page) })
  await page.waitForFunction(() => window.__encre.reference().chargee === true, null, { timeout: 10000 })
  await frame(page, 3)
}

/* ─────────────────────────── panneaux (vrais boutons) ─────────────────────────── */

const ouvert = (page, id) => page.evaluate((i) => document.getElementById(i).classList.contains('ouvert'), id)

async function panneau(page, id, bouton, veut) {
  for (let i = 0; i < 3 && (await ouvert(page, id)) !== veut; i++) {
    await page.click(bouton)
    await page.waitForTimeout(160)
  }
  if ((await ouvert(page, id)) !== veut) throw new Error(`le panneau #${id} refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  await frame(page, 2)
}
const panneauCalques = (page, veut) => panneau(page, 'calques', '#btn-calques', veut)
const panneauActions = (page, veut) => panneau(page, 'actions', '#btn-actions', veut)

/** Le « ＋ » de l'entête du panneau Calques (le motif de `banc-visee-calques`). */
async function ajouterCalque(page) {
  await panneauCalques(page, true)
  await page.click('#calques .entete button:last-child')
  await page.waitForTimeout(160)
  await panneauCalques(page, false)
  await frame(page, 3)
}

/** Clic simple sur une rangée désignée par son RANG d'empilement (`data-stack`,
 * écrit par le panneau lui-même) : ce calque devient le Primary. */
async function activerCalqueRang(page, rang) {
  await page.click(`#calques .rangée[data-stack="${rang}"]`)
  await page.waitForTimeout(140)
  await frame(page, 2)
}

/** La case « Au-dessus de l'encre », dans l'onglet Partager du hub Actions. */
async function refDessus(page, v) {
  await panneauActions(page, true)
  if (v) await page.check('#ref-dessus')
  else await page.uncheck('#ref-dessus')
  await page.waitForTimeout(120)
  await panneauActions(page, false)
  await frame(page, 3)
}

async function refRetirer(page) {
  await panneauActions(page, true)
  await page.click('#ref-retirer')
  await page.waitForTimeout(120)
  await panneauActions(page, false)
  await frame(page, 3)
}

/* ─────────────────────────────── partie A (×1) ─────────────────────────────── */

async function partieA(j, page, cdp) {
  await recharger(page, { query: SEMIS })
  await importer(page)
  const ref0 = await refEtat(page)
  j.cas('prémisse : référence chargée, SOUS l’encre, opacité 0,5', 'chargee, !dessus, 0.5',
    `${ref0.chargee}, dessus=${ref0.dessus}, ${ref0.opacite}`,
    ref0.chargee === true && ref0.dessus === false && ref0.opacite === ALPHA_REF)

  // (1) UN calque, chemin direct.
  const direct = await composite(page)
  j.cas('prémisse : 1 calque neutre = chemin DIRECT', 'isComposite false', `${await nbCalques(page)} calque(s), composite=${direct}`, direct === false)
  let r = await rectEcran(page)
  const c1 = await pick(page, r.cx, r.cy)
  j.cas('(1) direct : centre de la référence rougeâtre', 'rougeâtre', rgb(c1), rougeatre(c1))
  const hors = await pick(page, r.x0 - 20, r.cy)
  j.cas('contre-preuve : un point HORS de la référence serait rougeâtre', 'rougeâtre', rgb(hors), rougeatre(hors), { contrePreuve: true })
  const cols = colonnesBords(r)
  const geo = geometrie(r)
  const bDirect = await bords(page, cols, 'direct')
  j.cas('prémisse : en direct, l’instrument lit les quatre bords à leur place géométrique', `écart ≤ ${TOL_BORD} px`,
    `${ecartBords(bDirect, geo)} px — ${resume(bDirect, geo)}`, ecartBords(bDirect, geo) <= TOL_BORD)

  // (2) DEUX calques, composite — le cas qui rougit sur HEAD.
  await ajouterCalque(page)
  const comp = await composite(page)
  j.cas('prémisse : 2 calques par le ＋ = COMPOSITE', '2, composite true', `${await nbCalques(page)}, composite=${comp}`, comp === true)
  r = await rectEcran(page)
  j.cas('prémisse : la vue n’a pas bougé (mêmes colonnes de bord)', 'identiques',
    JSON.stringify(colonnesBords(r)) === JSON.stringify(cols) ? 'identiques' : 'DÉPLACÉES',
    JSON.stringify(colonnesBords(r)) === JSON.stringify(cols))
  const c2 = await pick(page, r.cx, r.cy)
  j.cas('(2) composite : centre de la référence rougeâtre (A22)', 'rougeâtre', rgb(c2), rougeatre(c2))
  j.cas('(2) … et au pixel de la formule rouge⊕papier à 50 % (ni masquée, ni doublée)', `≈ ${rgb(ATTENDU)} ±${TOL}`, rgb(c2), proche(c2, ATTENDU))
  const bComp = await bords(page, cols, 'composite')
  const ras = geometrieAliasee(r, cols, 1)
  j.cas('(2) … et ses quatre bords au pixel de la rastérisation (ni décalage, ni échelle)', `écart ≤ ${TOL_RASTER} px`,
    `${ecartBords(bComp, ras)} px — ${resume(bComp, ras)}`, ecartBords(bComp, ras) <= TOL_RASTER)
  // SENSIBILITÉ de l'instrument : les MÊMES lectures, confrontées à une image
  // qu'on aurait rendue 1 px plus à droite et plus bas, doivent être refusées.
  const decale = { ...r, x0: r.x0 + 1, x1: r.x1 + 1, y0: r.y0 + 1, y1: r.y1 + 1 }
  const rasD = geometrieAliasee(decale, cols, 1)
  j.cas('contre-preuve : ces bords seraient aussi « au pixel » d’une image décalée d’1 px', `écart ≤ ${TOL_RASTER} px`,
    `${ecartBords(bComp, rasD)} px`, ecartBords(bComp, rasD) <= TOL_RASTER, { contrePreuve: true })

  // (3) Un trait sur le calque du BAS, à cheval sur le bord gauche de l'image :
  // l'encre la plus basse doit encore la recouvrir.
  await panneauCalques(page, true)
  await activerCalqueRang(page, 0)
  await panneauCalques(page, false)
  await choisirOutil(page, 'stylo')
  await reglerTaille(page, EPAISSEUR)
  r = await rectEcran(page)
  const yT = r.cy + 90
  const pts = segment(r.x0 - 110, yT, r.x0 + 220, yT, 40, 0.7)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  const avant = (await etat(page)).traits
  await geste(cdp, pts)
  await frame(page, 4)
  // Le fondu de naissance court sur l'horloge RÉELLE (leçon n°41/46).
  await page.waitForTimeout(400)
  await frame(page, 3)
  const apres = (await etat(page)).traits
  j.cas('prémisse : le trait est posé (document)', `${avant + 1}`, apres, apres === avant + 1)
  const rangTrait = await page.evaluate(() => {
    const vifs = window.__encre.strokes.filter((s) => !s.deleted)
    const s = vifs[vifs.length - 1]
    return window.__encre.stack.orderIndex(s.layerId)
  })
  j.cas('prémisse : il est sur le calque du BAS (rang 0 de 2)', 'rang 0', `rang ${rangTrait}`, rangTrait === 0)
  r = await rectEcran(page)
  const surRef = await pick(page, r.x0 + 120, yT)
  const horsRef = await pick(page, r.x0 - 50, yT)
  j.cas('prémisse : témoin d’encre HORS de l’image, non papier', 'encre', rgb(horsRef),
    horsRef !== null && !proche(horsRef, PAPIER, 20) && !rougeatre(horsRef))
  j.cas('(3) l’encre du calque du BAS recouvre l’image (même pixel que hors image)', rgb(horsRef), rgb(surRef), proche(surRef, horsRef))
  const c3 = await pick(page, r.cx, r.cy)
  j.cas('(3) … et l’image reste visible à côté du trait', 'rougeâtre', rgb(c3), rougeatre(c3))

  // (4) Export PNG (vue) : la référence n'y est JAMAIS, l'encre y est.
  const bil = await page.evaluate(() => window.__encre.exporter({ cadre: 'vue' }))
  const taille = await page.evaluate(() => window.__encre.exportTaille())
  j.cas('prémisse : export produit', 'ok + image', `${bil?.ok} ${JSON.stringify(taille)}`, bil?.ok === true && taille !== null)
  if (taille !== null) {
    const k = taille.w / W
    const eCentre = await page.evaluate(([x, y]) => window.__encre.exportPixel(x, y), [r.cx * k, r.cy * k])
    const eEncre = await page.evaluate(([x, y]) => window.__encre.exportPixel(x, y), [(r.x0 + 120) * k, yT * k])
    j.cas('prémisse : l’export contient l’encre posée sur l’image', rgb(horsRef), rgb(eEncre), proche(eEncre, horsRef, 10))
    j.cas('(4) l’export ne contient PAS la référence (papier au centre)', `≈ ${rgb(PAPIER)}`, rgb(eCentre), proche(eCentre, PAPIER) && !rougeatre(eCentre))
  }
  await frame(page, 3)
  r = await rectEcran(page)
  const c4 = await pick(page, r.cx, r.cy)
  j.cas('(4) … et après l’export, l’écran la montre de nouveau', `≈ ${rgb(ATTENDU)}`, rgb(c4), proche(c4, ATTENDU))

  // (5) « Au-dessus de l'encre » : visible partout, y compris SUR le trait.
  await refDessus(page, true)
  const d5 = await refEtat(page)
  r = await rectEcran(page)
  const c5 = await pick(page, r.cx, r.cy)
  const t5 = await pick(page, r.x0 + 120, yT)
  j.cas('prémisse : la case a basculé la référence au-dessus', 'dessus true', `${d5.dessus}`, d5.dessus === true)
  j.cas('(5) au-dessus : centre rougeâtre', 'rougeâtre', rgb(c5), rougeatre(c5))
  j.cas('(5) … et l’image teinte le trait (elle est SUR l’encre)', `≠ ${rgb(horsRef)}`, rgb(t5), !proche(t5, horsRef) && t5 !== null && t5[0] > horsRef[0] + 40)
  await refDessus(page, false)
  r = await rectEcran(page)
  const c5b = await pick(page, r.cx, r.cy)
  const t5b = await pick(page, r.x0 + 120, yT)
  j.cas('(5) décochée : de nouveau SOUS l’encre, au pixel de la formule', `≈ ${rgb(ATTENDU)}`, rgb(c5b), proche(c5b, ATTENDU))
  j.cas('(5) … et l’encre la recouvre de nouveau', rgb(horsRef), rgb(t5b), proche(t5b, horsRef))

  // Retirée : plus rien de rouge — la sonde suit bien l'IMAGE.
  await refRetirer(page)
  const d6 = await refEtat(page)
  j.cas('prémisse : « ✕ Retirer » a oublié la référence', 'chargee false', `${d6.chargee}`, d6.chargee === false)
  const c6 = await pick(page, r.cx, r.cy)
  j.cas('contre-preuve : image RETIRÉE, le centre serait encore rougeâtre', 'rougeâtre', rgb(c6), rougeatre(c6), { contrePreuve: true })
  j.cas('image retirée : papier pur au centre (l’accumulateur est bien vidé)', `≈ ${rgb(PAPIER)}`, rgb(c6), proche(c6, PAPIER))
}

/* ─────────────────────── partie C : les branches de compose ─────────────────────── */

/**
 * LES TROIS BRANCHES QUI LISENT LE FOND. `compose` teste `first` dans la
 * branche NATIVE (clear au premier blit), AVANCÉE (base nue avant la passe) et
 * d'ÉCRÊTAGE ; la référence doit y être le fond, exactement comme le papier.
 * Les modes se posent par `layerHooks.onBlend/onClip` — les hooks mêmes du
 * panneau (pratique de `corpus-calques`) : c'est le RENDU qu'on mesure ici, pas
 * le menu. L'oracle est RECALCULÉ en JS depuis deux pixels MESURÉS : le fond
 * B (image ⊕ papier, hors trait) et l'encre S (trait hors image, en normal).
 */
async function partieC(j, page, cdp) {
  await recharger(page, { query: SEMIS })
  await importer(page)
  await ajouterCalque(page)
  const haut = await page.evaluate(() => window.__encre.stack.activeId)
  const comp = await composite(page)
  j.cas('prémisse C : 2 calques, composite, actif = calque du HAUT', 'composite, rang 1',
    `composite=${comp}, rang ${await page.evaluate((id) => window.__encre.stack.orderIndex(id), haut)}`,
    comp === true && (await page.evaluate((id) => window.__encre.stack.orderIndex(id), haut)) === 1)

  await choisirOutil(page, 'stylo')
  await reglerTaille(page, EPAISSEUR)
  let r = await rectEcran(page)
  const yH = r.cy - 150
  const ptsH = segment(r.x0 - 110, yH, r.x0 + 220, yH, 40, 0.7)
  const gene = await obstacle(page, ptsH)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, ptsH)
  await frame(page, 4)
  await page.waitForTimeout(400)
  await frame(page, 3)

  r = await rectEcran(page)
  const surRef = [r.x0 + 60, yH]
  const B = await pick(page, r.cx, r.cy)
  const S = await pick(page, r.x0 - 50, yH)
  j.cas('prémisse C : fond B = image ⊕ papier, encre S posée hors image', `B ≈ ${rgb(ATTENDU)}, S ≠ papier`,
    `B ${rgb(B)} · S ${rgb(S)}`, proche(B, ATTENDU) && S !== null && !proche(S, PAPIER, 20))
  const normal = await pick(page, ...surRef)
  j.cas('C normal : l’encre du HAUT recouvre l’image', rgb(S), rgb(normal), proche(normal, S))

  const blend = (m) =>
    page.evaluate(([id, mode]) => {
      const rec = window.__encre.stack.layers().find((l) => l.id === id)
      window.__encre.layerHooks.onBlend(id, rec.blend, mode)
    }, [haut, m])

  // NATIVE : multiply — B × S.
  await blend('multiply')
  await frame(page, 4)
  const mul = await pick(page, ...surRef)
  const attMul = [0, 1, 2].map((k) => Math.round((B[k] * S[k]) / 255))
  j.cas('C multiply (branche native) : B × S, l’image est le fond', `≈ ${rgb(attMul)} ±${TOL}`, rgb(mul), proche(mul, attMul))

  // AVANCÉE : overlay — passe plein écran en ping-pong, fond lu dans l'accumulateur.
  await blend('overlay')
  await frame(page, 4)
  const ov = await pick(page, ...surRef)
  const attOv = [0, 1, 2].map((k) => {
    const b = B[k] / 255, s = S[k] / 255
    return Math.round(255 * (b <= 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s)))
  })
  j.cas('C overlay (branche avancée) : formule sur le fond B', `≈ ${rgb(attOv)} ±10`, rgb(ov), proche(ov, attOv, 10))
  const ovFond = await pick(page, r.cx, r.cy)
  j.cas('C overlay : hors du trait, l’image survit à la passe ping-pong', `≈ ${rgb(ATTENDU)}`, rgb(ovFond), proche(ovFond, ATTENDU))

  // ÉCRÊTAGE : le HAUT écrêté sur le BAS, où l'on trace une verticale qui
  // croise l'horizontale DANS l'image. Hors de la base, le haut est rogné :
  // on doit y revoir l'image — pas le papier.
  await blend('normal')
  await page.evaluate((id) => window.__encre.layerHooks.onClip(id), haut)
  await frame(page, 3)
  const clip = await page.evaluate((id) => window.__encre.stack.layers().find((l) => l.id === id).clip, haut)
  j.cas('prémisse C : le calque du HAUT est écrêté', 'clip true', `${clip}`, clip === true)
  await panneauCalques(page, true)
  await activerCalqueRang(page, 0)
  await panneauCalques(page, false)
  r = await rectEcran(page)
  const xV = r.x0 + 150
  const ptsV = segment(xV, yH - 70, xV, yH + 70, 30, 0.7)
  const geneV = await obstacle(page, ptsV)
  if (geneV !== null) throw new Error(`tracé masqué : ${geneV}`)
  await geste(cdp, ptsV)
  await frame(page, 4)
  await page.waitForTimeout(400)
  await frame(page, 3)
  r = await rectEcran(page)
  const croix = await pick(page, xV, yH)
  const rogne = await pick(page, r.x0 + 60, yH)
  const fondC = await pick(page, r.cx, r.cy)
  j.cas('C écrêtage : au croisement, l’encre (haut sur sa base)', rgb(S), rgb(croix), proche(croix, S))
  j.cas('C écrêtage : le haut ROGNÉ hors de sa base laisse voir l’image', `≈ ${rgb(ATTENDU)}`, rgb(rogne), proche(rogne, ATTENDU))
  j.cas('C écrêtage : l’image intacte ailleurs', `≈ ${rgb(ATTENDU)}`, rgb(fondC), proche(fondC, ATTENDU))
}

/* ─────────────────── partie D : fond masqué, rejeu vidéo ─────────────────── */

/** La case œil de la rangée « Fond de canvas » (layerpanel.ts, `makeBackgroundRow`). */
async function fondVisible(page, v) {
  await panneauCalques(page, true)
  const sel = '#calques .rangée.fond input[type="checkbox"]'
  if (v) await page.check(sel)
  else await page.uncheck(sel)
  await page.waitForTimeout(140)
  await panneauCalques(page, false)
  await frame(page, 3)
}

async function partieD(j, page) {
  await recharger(page, { query: SEMIS })
  await importer(page)
  await ajouterCalque(page)

  // FOND MASQUÉ : base transparente + damier OPAQUE sous l'accumulateur. Avant,
  // l'image du `stage` était sous le damier ; elle doit se voir PAR-DESSUS.
  await fondVisible(page, false)
  const fond = await page.evaluate(() => ({ v: window.__encre.stack.background.visible, c: window.__encre.stack.isComposite }))
  j.cas('prémisse D : fond masqué par sa case, composite', 'visible false, composite', JSON.stringify(fond), fond.v === false && fond.c === true)
  let r = await rectEcran(page)
  const dm = await pick(page, r.cx, r.cy)
  // Rouge ⊕ l'un des deux gris du damier (#e9e9e9 / #d2d2d2) à 50 % : le vert
  // tombe entre 105 et 117 — ni le damier seul (≥ 210), ni le rouge seul (0).
  j.cas('D fond masqué : l’image se voit sur le damier', 'rougeâtre, vert ∈ [98, 124]', rgb(dm), rougeatre(dm) && dm[1] >= 98 && dm[1] <= 124)
  await fondVisible(page, true)
  r = await rectEcran(page)
  const dv = await pick(page, r.cx, r.cy)
  j.cas('D fond réaffiché : de nouveau la formule rouge⊕papier', `≈ ${rgb(ATTENDU)}`, rgb(dv), proche(dv, ATTENDU))

  /**
   * REJEU VIDÉO : il éteint les surcouches mais ne pose PAS `stack.capture` —
   * c'est la garde `visible` de `compose` qui l'exclut, seule. Sans elle, Pixi
   * sortirait de `render` avant le clear (racine masquée) : l'accumulateur
   * garderait la frame d'AVANT le rejeu, image comprise, à son ANCIENNE place
   * écran. D'où deux sondes : l'ancien centre écran (le fantôme, mémorisé
   * EXPRÈS en px écran) et le centre re-dérivé du monde (la vue du rejeu).
   */
  const ancien = [r.cx, r.cy]
  const dem = await page.evaluate(() => window.__encre.rejouer(2, false))
  // Le rejeu REFUSE le moteur legacy (rejeu.ts : « pas de champ de chunks à
  // reconstruire ») : sous `?legacy=1`, ces cas n'ont pas d'objet — on le DIT.
  if (dem?.ok !== true && /legacy/.test(dem?.refus ?? '')) {
    j.nonJoue('D rejeu : pas de fantôme de l’image', `rejeu refusé par ce moteur — ${dem.refus}`)
    return
  }
  await page.waitForTimeout(700)
  const pendant = await page.evaluate(() => ({
    actif: window.__encre.rejeuProgres()?.actif === true,
    composite: window.__encre.stack.isComposite,
    far: window.__encre.state().farMode,
    refVisible: window.__encre.reference().visible,
  }))
  const rr = await rectEcran(page)
  const pAncien = await pick(page, ...ancien)
  const pVue = await pick(page, rr.cx, rr.cy)
  j.cas('prémisse D : rejeu EN COURS, composite, hors vue lointaine, image éteinte', 'actif, composite, !far, !visible',
    JSON.stringify({ ok: dem?.ok, ...pendant }),
    dem?.ok === true && pendant.actif && pendant.composite && !pendant.far && pendant.refVisible === false)
  j.cas('D rejeu : pas de fantôme de l’image à son ancienne place écran', `≈ ${rgb(PAPIER)}`, rgb(pAncien),
    proche(pAncien, PAPIER))
  // La vue du rejeu cadre l'ENCRE (ici le semis, loin) : l'image peut sortir de
  // l'écran, et une sonde hors écran rend (0,0,0,0) — elle ne prouverait rien.
  const aLecran = rr.cx >= 0 && rr.cx < W && rr.cy >= 0 && rr.cy < H
  if (aLecran) j.cas('D rejeu : pas d’image non plus à sa nouvelle place', 'non rougeâtre', rgb(pVue), !rougeatre(pVue))
  else j.note(`D rejeu : l’image est HORS ÉCRAN dans la vue du rejeu (${rr.cx.toFixed(0)}, ${rr.cy.toFixed(0)}) — sonde non informative, non assertée`)
  const fin = await page
    .waitForFunction(() => window.__encre.rejeuProgres()?.actif === false, null, { timeout: 20000, polling: 200 })
    .then(() => true, () => false)
  await frame(page, 4)
  r = await rectEcran(page)
  const apres = await pick(page, r.cx, r.cy)
  j.cas('D après le rejeu : l’image revient sous l’encre', `fini, ≈ ${rgb(ATTENDU)}`, `${fin} ${rgb(apres)}`, fin && proche(apres, ATTENDU))
}

/* ─────────────────────────────── partie B (×2) ─────────────────────────────── */

async function partieB(j, page, cdp) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false })
  await recharger(page, { query: SEMIS })
  const ecran = await page.evaluate(() => window.__encre.pose().ecran)
  j.cas('prémisse ×2 : le renderer tourne à resolution 2', 'res 2', JSON.stringify(ecran), ecran[2] === 2)
  await importer(page)
  const r0 = await rectEcran(page)
  const cols = colonnesBords(r0)
  const geo = geometrie(r0)
  const bDirect = await bords(page, cols, 'direct')
  j.cas('prémisse ×2 : en direct, l’instrument lit les quatre bords à leur place géométrique', `écart ≤ ${TOL_BORD} px`,
    `${ecartBords(bDirect, geo)} px — ${resume(bDirect, geo)}`, ecartBords(bDirect, geo) <= TOL_BORD)
  await ajouterCalque(page)
  const comp = await composite(page)
  j.cas('prémisse ×2 : composite', 'true', comp, comp === true)
  const r = await rectEcran(page)
  j.cas('prémisse ×2 : la vue n’a pas bougé (mêmes colonnes de bord)', 'identiques',
    JSON.stringify(colonnesBords(r)) === JSON.stringify(cols) ? 'identiques' : 'DÉPLACÉES',
    JSON.stringify(colonnesBords(r)) === JSON.stringify(cols))
  const c = await pick(page, r.cx, r.cy)
  j.cas('×2 : centre au pixel de la formule', `≈ ${rgb(ATTENDU)}`, rgb(c), proche(c, ATTENDU))
  const bComp = await bords(page, cols, 'composite')
  const ras = geometrieAliasee(r, cols, 2)
  j.cas('×2 : les quatre bords au pixel de la rastérisation (ni décalage, ni double échelle)', `écart ≤ ${TOL_RASTER} px`,
    `${ecartBords(bComp, ras)} px — ${resume(bComp, ras)}`, ecartBords(bComp, ras) <= TOL_RASTER)
  const marges = [
    ['gauche', r.x0 + BORD, r.cy, r.x0 - BORD, r.cy],
    ['droit', r.x1 - BORD, r.cy, r.x1 + BORD, r.cy],
    ['haut', r.cx, r.y0 + BORD, r.cx, r.y0 - BORD],
    ['bas', r.cx, r.y1 - BORD, r.cx, r.y1 + BORD],
  ]
  for (const [nom, xi, yi, xo, yo] of marges) {
    const dedans = await pick(page, xi, yi)
    const dehors = await pick(page, xo, yo)
    j.cas(`×2 : bord ${nom} au pixel (${BORD} px dedans rouge, ${BORD} px dehors papier)`, 'rouge | papier',
      `${rgb(dedans)} | ${rgb(dehors)}`, rougeatre(dedans) && proche(dehors, PAPIER))
  }
  await cdp.send('Emulation.clearDeviceMetricsOverride')
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('RÉFÉRENCE SOUS L’ENCRE EN COMPOSITE (A22)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  try {
    await partieA(j, page, cdp)
    await partieC(j, page, cdp)
    await partieD(j, page)
    // En DERNIER : l'émulation ×2 reste sur la session (leçon n°143).
    await partieB(j, page, cdp)
    j.cas('aucune erreur de page', '0', erreurs.length ? erreurs.join(' / ').slice(0, 200) : '0', erreurs.length === 0)
  } finally {
    await fermer()
  }
})
