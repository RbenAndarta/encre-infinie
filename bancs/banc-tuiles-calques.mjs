/**
 * BANC DES CALQUES DANS LA VUE LOINTAINE (constat A32, atelier séance 2).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * En vue DENSE, l'image vient des TUILES (`src/tiles.ts`), cuites À PLAT : tous
 * les calques mêlés dans une seule texture, dans l'ordre (calque, order). La
 * GOMME pixel y était un ruban couleur du FOND, écrit à son rang : il repeignait
 * le papier par-dessus tout ce qui le précède — l'encre plus ancienne de son
 * calque, et aussi celle de TOUS les calques du dessous. De près, elle ne mord
 * que son calque. À l'atelier (capture c80), les sept bandes de gomme du calque
 * « Pluie » posées sur l'enseigne ouvraient un parallélogramme couleur du fond à
 * travers toute la peinture du dessous — on avait accusé le calque « Enseignes »,
 * masqué, qui n'y était pour rien (bandes relevées dans le `.encre` de la séance :
 * calque 11 « Pluie », [230,5 ; 334,2] × [−18,9 ; 71,6], sur l'encre de l'enseigne).
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 * Une scène de calques posée par la façade (`dessin.chemins`, aplats opaques de
 * couleurs connues) et par de VRAIS gestes (la gomme et l'Alpha Lock n'ont pas
 * d'entrée dans la façade), puis 5 000 petits traits de remplissage en bas de la
 * vue pour passer en champ lointain à ×1. Chaque point de mesure est relevé DEUX
 * fois, à l'écran (ce que voit l'utilisateur), au même point MONDE :
 *   LOIN  — ×1, champ lointain couvert (tuiles), après leur fondu ;
 *   PRÈS  — ×3 sur le point, chunks composés (la référence).
 * Couleur = mode d'un carré de 6 px (leçon n°67 : une zone, jamais un pixel).
 *
 * (a) LA GOMME DU CALQUE DU MILIEU — trois calques Bas / Milieu / Haut, un aplat
 *     chacun, une bande de gomme dans Milieu qui traverse leurs zones :
 *     de près seule l'encre de Milieu est gommée (Bas intact sous la bande, Bas
 *     REVU là où Milieu le couvrait, Haut intact) ; loin, pareil.
 * (b) LE CAS c80 — Enseigne (MASQUÉE, aplat + effet Lueur) sous Peinture sous
 *     Pluie ; une bande de gomme dans Pluie : loin comme près, la Peinture reste
 *     sous la bande ; et là où seule l'Enseigne masquée a de l'encre, loin comme
 *     près, le fond — un calque masqué ne participe pas à la cuisson.
 * (c) LES AUTRES PROPRIÉTÉS DE CALQUE, une mesure chacune : opacité 40 % (sur le
 *     fond, sur de l'encre), Produit (sur le fond, sur de l'encre), écrêtage
 *     (dans la base, hors de la base), Alpha Lock (dans l'encre, hors de l'encre),
 *     groupe masqué, Solo, Flou. Ce que la tuile ne sait pas faire (elle cuit à
 *     plat, sans cible par calque) est déclaré en DETTE (rouge connu, `A32-c…`) :
 *     le banc crie le jour où une tuile cesse de mentir sur l'un d'eux.
 * (d) LA PROFONDEUR REPART VIERGE — la tuile (0, 0), qui porte les deux bandes,
 *     recuite après un draw à `depthMask = false` (état Pixi, comme un chunk
 *     alpha-locked) : identique à sa première cuisson. Sans la garde
 *     `ETAT_CLEAR_PROFONDEUR` de `tiles.ts`, mesuré : la tuile ressort VIDE
 *     (7 points sur 9 au fond). Non joué sur un build sans cuisson à profondeur.
 *
 * Prémisses (affirmées avant toute mesure) : l'état des calques et des traits
 * lu sur le DOCUMENT (leçon n°48), les bandes de gomme qui RECOUVRENT leurs
 * points (bornes de la bande, leçon n°57c), les points de mesure libres de toute
 * interface, ×1 en champ lointain couvert, ×3 en chunks, et la référence PRÈS
 * conforme à ce que la scène impose (sinon le banc accuserait les tuiles d'un
 * défaut de la vue proche).
 *
 * Contre-preuves : le relevé distingue deux aplats de couleurs différentes ; (d)
 * rejoué avec le masque faux posé SOUS le cache de Pixi (la garde ne peut pas le
 * voir) doit montrer la tuile abîmée ; et, avec un témoin (`ENCRE_URL_TEMOIN`, le
 * build SANS le correctif), la même scène doit y TOMBER sur (a) et (b) — sinon le
 * banc ne verrait pas le défaut qu'il épingle. Sans témoin : déclarée non jouée.
 *
 * Usage : ENCRE_URL=http://localhost:5232/ [ENCRE_URL_TEMOIN=http://localhost:5231/] \
 *           npm run banc:tuiles-calques
 *         TUILES_QUERY='?seed=1&legacy=1' pour le moteur de secours (défaut `?seed=1`) —
 *         les points SOUS une bande y sont non joués (gomme inerte de près, cf. `LEGACY`).
 * Headless suffit (aucune mesure de temps) ; `ENCRE_HEADED=1` pour le GPU réel.
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

/** L'arbre SOUS TEST — obligatoire, et jamais 5173 (le serveur de dev de Reda). */
const BASE = process.env.ENCRE_URL ?? ''
if (BASE === '' || /:5173\b/.test(BASE)) {
  console.error('banc:tuiles-calques — ENCRE_URL requis, hors 5173 : servir un build à part (vite build --outDir … puis vite preview --port …)')
  process.exit(2)
}
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (TEMOIN !== null && /:5173\b/.test(TEMOIN)) {
  console.error('banc:tuiles-calques — ENCRE_URL_TEMOIN hors 5173, lui aussi')
  process.exit(2)
}
const QUERY = process.env.TUILES_QUERY ?? '?seed=1'
/**
 * LE MOTEUR DE SECOURS N'A PAS DE GOMME DE PRÈS : sans champ de chunks, pas de
 * profondeur, et `mountStroke` ne monte pas la bande (« inerte », main.ts) —
 * alors que les tuiles, elles, l'ont toujours appliquée. Sous `legacy=1` la vue
 * proche n'est donc pas une référence pour les points SOUS une bande : ils sont
 * déclarés non joués (et la contre-preuve du témoin avec eux), le reste se joue.
 */
const LEGACY = /[?&]legacy=1\b/.test(QUERY)
const W = 1280
const H = 800
const LOT = 64
/** 1000 unités de cadre = 1000 px monde : le cadre EST le monde, ici. */
const CADRE = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
/** Écart de canal toléré là où tuile et chunks DOIVENT coïncider : la tuile
 * pré-mélange l'opacité vers le fond au CPU (arrondi au 1/20 puis à l'octet), les
 * chunks la mélangent au GPU — ±2 couvrent les deux arrondis. */
const TOL = 2

const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/* ───────────────────────── la façade et les relevés ───────────────────────── */

const appeler = (page, nom, entree, ms = 30000) =>
  page.evaluate(
    ([n, e, t]) =>
      Promise.race([
        window.encre.appeler(n, e),
        new Promise((r) => setTimeout(() => r({ ok: false, erreur: { code: 'delai', message: `${n} : > ${t} ms` } }), t)),
      ]),
    [nom, entree, ms],
  )

async function exiger(page, nom, entree) {
  const r = await appeler(page, nom, entree)
  if (!r.ok) throw new Error(`${nom} : ${JSON.stringify(r.erreur)}`)
  return r.sortie
}

/** Pixels d'une zone ÉCRAN, par capture (ce que voit l'utilisateur). */
async function pixels(page, clip) {
  const buf = await page.screenshot({ type: 'png', clip })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    return Array.from(ctx.getImageData(0, 0, cv.width, cv.height).data)
  }, buf.toString('base64'))
}

/** Le pixel le plus fréquent d'un relevé — la couleur d'un aplat. */
function mode(px) {
  const n = new Map()
  for (let i = 0; i < px.length; i += 4) {
    const k = `${px[i]},${px[i + 1]},${px[i + 2]}`
    n.set(k, (n.get(k) ?? 0) + 1)
  }
  let best = ''
  let m = -1
  for (const [k, v] of n) if (v > m) { m = v; best = k }
  return best.split(',').map(Number)
}

/** Point MONDE → px ÉCRAN, dérivé de la caméra AU MOMENT du relevé (leçon n°46). */
const ecran = (page, wx, wy) =>
  page.evaluate(([x, y]) => {
    const c = window.__encre.camera
    return [c.worldToScreenX(x, y), c.worldToScreenY(x, y)]
  }, [wx, wy])

async function couleurEn(page, wx, wy) {
  const [sx, sy] = await ecran(page, wx, wy)
  return mode(await pixels(page, { x: Math.round(sx) - 3, y: Math.round(sy) - 3, width: 6, height: 6 }))
}

const pose = (page, x, y, z) =>
  page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])

const rgbDe = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const ecartMax = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
const txt = (c) => `(${c.join(',')})`

/* ───────────────────────── la scène ───────────────────────── */

const C = {
  rouge: '#d94f3d', bleu: '#3d7fd9', vert: '#3daa55', violet: '#7a3fb0', jaune: '#e0c020',
  pluie: '#8fa3c0', orange: '#e8892b', magenta: '#c0409a', turquoise: '#2aa198', sombre: '#2b2b3a',
}
/** Un aplat = un trait droit épais (Stylo technique, opaque) : bouts ronds, les
 * points de mesure sont loin des bouts. */
const aplat = (x0, x1, y, taille, couleur) => ({ d: `M ${x0} ${y} L ${x1} ${y}`, brosse: 'tech', taille, couleur, opacite: 1 })
/** La pluie : quinze filets verticaux, x = 70, 90, … 350. */
const PLUIE = Array.from({ length: 15 }, (_, k) => ({ d: `M ${70 + 20 * k} 400 L ${70 + 20 * k} 520`, brosse: 'tech', taille: 4, couleur: C.pluie, opacite: 1 }))

/** Les calques, du BAS vers le HAUT (au-dessus du calque de remplissage). */
const CALQUES = [
  // (b) — le cas c80
  { cle: 'enseigne', nom: 'Enseigne (masquée)', traits: [aplat(140, 420, 460, 60, C.jaune)] }, // x 110..450, y 430..490
  { cle: 'peinture', nom: 'Peinture', traits: [aplat(100, 300, 460, 120, C.violet)] }, // x 40..360, y 400..520
  { cle: 'pluie', nom: 'Pluie', traits: PLUIE },
  // (a) — trois calques, un aplat chacun
  { cle: 'bas', nom: 'Bas', traits: [aplat(150, 370, 260, 100, C.rouge)] }, // x 100..420, y 210..310
  { cle: 'milieu', nom: 'Milieu', traits: [aplat(310, 530, 260, 100, C.bleu)] }, // x 260..580
  { cle: 'haut', nom: 'Haut', traits: [aplat(550, 690, 260, 100, C.vert)] }, // x 500..740
  // (c) — opacité, fusion, écrêtage
  { cle: 'dessous', nom: 'Dessous', traits: [aplat(260, 480, 660, 80, C.rouge)] }, // x 220..520, y 620..700
  { cle: 'produit', nom: 'Produit', traits: [aplat(100, 330, 660, 80, C.jaune)] }, // x 60..370
  { cle: 'quarante', nom: 'Quarante', traits: [aplat(420, 600, 660, 80, C.bleu)] }, // x 380..640
  { cle: 'base', nom: 'Base écrêtage', traits: [aplat(700, 760, 660, 80, C.vert)] }, // x 660..800
  { cle: 'ecrete', nom: 'Écrêté', traits: [aplat(720, 880, 660, 40, C.orange)] }, // x 700..900, y 640..680
  // (c) — Alpha Lock, groupe, effet
  { cle: 'verrou', nom: 'Verrou alpha', traits: [aplat(100, 200, 790, 60, C.bleu)] }, // x 70..230, y 760..820
  { cle: 'groupeA', nom: 'Groupé A', traits: [aplat(380, 450, 790, 60, C.magenta)] }, // x 350..480
  { cle: 'groupeB', nom: 'Groupé B', traits: [aplat(490, 560, 790, 60, C.turquoise)] }, // x 460..590
  { cle: 'flou', nom: 'Flou', traits: [aplat(660, 760, 790, 60, C.sombre)] }, // x 630..790
]

/**
 * Pose la scène, gestes compris, jusqu'au champ lointain. Rend les ids des
 * calques et ce que le DOCUMENT dit des gestes (bandes de gomme, trait verrouillé).
 */
async function poserScene(page, cdp) {
  const fond = (await exiger(page, 'calques.lister', {})).actif
  const ids = {}
  let dessous = fond
  await pose(page, 5e5, 5e5, 1) // posés HORS de la vue : aucune cuisson pendant l'envoi
  for (const c of CALQUES) {
    const r = await exiger(page, 'calques.creer', { nom: c.nom, auDessusDe: dessous })
    ids[c.cle] = r.id
    dessous = r.id
    await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: r.id, chemins: c.traits })
  }

  // ─── LES GESTES, à ×1, vue claire (le remplissage n'est pas encore posé) ───
  await pose(page, 500, 500, 1)
  await frame(page, 3)
  const tracer = async (pts) => {
    const gene = await obstacle(page, pts)
    if (gene !== null) throw new Error(`geste masqué : ${gene}`)
    await geste(cdp, pts)
    await frame(page, 3)
  }
  const segMonde = async (wx0, wx1, wy, n = 60) => {
    const [a, y] = await ecran(page, wx0, wy)
    const [b] = await ecran(page, wx1, wy)
    return segment(a, y, b, y, n, 0.6)
  }
  const outilGomme = await choisirOutil(page, 'gomme')
  const modeGomme = await page.evaluate(() => window.__encre.tools.eraserMode)
  const tailleGomme = await reglerTaille(page, 40)
  // (a) : la bande dans MILIEU, à travers les trois zones
  await exiger(page, 'calques.modifier', { id: ids.milieu, actif: true })
  await tracer(await segMonde(60, 780, 260))
  // (b) : la bande dans PLUIE, sur l'enseigne
  await exiger(page, 'calques.modifier', { id: ids.pluie, actif: true })
  await tracer(await segMonde(110, 330, 460, 30))
  // (c) : un trait sous ALPHA LOCK qui déborde de l'aplat du calque
  await page.evaluate((id) => window.__encre.layerHooks.onAlphaLock(id), ids.verrou)
  await exiger(page, 'calques.modifier', { id: ids.verrou, actif: true })
  const outilTrait = await choisirOutil(page, 'technique')
  const tailleTrait = await reglerTaille(page, 30)
  await tracer(await segMonde(140, 330, 790, 40))

  // ─── LE REMPLISSAGE : 5 000 petits traits au bas de la vue ×1, sur le calque
  // du fond (sous tout le reste), loin de tous les points de mesure ───
  await pose(page, 5e5, 5e5, 1)
  let g = 7
  const alea = () => {
    g = (g + 0x6d2b79f5) | 0
    let t = Math.imul(g ^ (g >>> 15), 1 | g)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const fill = []
  for (let i = 0; i < 5000; i++) {
    const x = -100 + alea() * 1190
    const y = 862 + alea() * 28
    const k = (Math.imul(i + 4242, 0x9e3779b1) & 0xffffff) >>> 0
    fill.push({ d: `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 6).toFixed(1)} ${(y + 3).toFixed(1)}`, brosse: 'tech', taille: 2, couleur: '#' + k.toString(16).padStart(6, '0'), opacite: 1 })
  }
  for (let i = 0; i < fill.length; i += LOT) {
    await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: fond, chemins: fill.slice(i, i + LOT) })
  }

  // ─── LES PROPRIÉTÉS DE CALQUE, par leurs vrais chemins ───
  await exiger(page, 'calques.modifier', { id: ids.enseigne, visible: false })
  await exiger(page, 'calques.modifier', { id: ids.produit, fusion: 'multiply' })
  await exiger(page, 'calques.modifier', { id: ids.quarante, opacite: 0.4 })
  const gid = await page.evaluate(([e, a, b, f]) => {
    const E = window.__encre
    // L'effet n'a pas de crochet de panneau hors du mode Ajustements : le même
    // appel que l'engagement (`layerFx`), suivi de ce qu'il fait lui-même.
    E.stack.setFx(e, 'bloom', { burn: 53, amount: 19, size: 16, transition: 45 })
    E.stack.setFx(f, 'flou', { rayon: 20 })
    E.camera.dirty = true
    E.layerHooks.onGroupCreate([a, b])
    const g = E.stack.groupOf(a)
    if (g !== null) E.layerHooks.onGroupToggleVisible(g.id)
    return g === null ? null : g.id
  }, [ids.enseigne, ids.groupeA, ids.groupeB, ids.flou])
  await page.evaluate((id) => window.__encre.layerHooks.onClip(id), ids.ecrete)

  // ─── CE QUE LE DOCUMENT DIT ───
  const doc = await page.evaluate(([idsJ, gidJ]) => {
    const E = window.__encre
    const S = E.stack
    const I = JSON.parse(idsJ)
    // L'EMPRISE d'une bande = sa ligne centrale ± son rayon (monde), pas sa bbox
    // `wx0…wy1`, qui est une borne CONSERVATRICE (marge d'une taille entière).
    const bandes = (layerId) => E.strokes.filter((s) => !s.deleted && s.erase && s.layerId === layerId)
      .map((s) => {
        const r = s.brush.size / 2 / s.drawZoom
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
        for (let i = 0; i < s.points.length; i += 3) {
          const x = s.originX + s.points[i] / s.drawZoom
          const y = s.originY + s.points[i + 1] / s.drawZoom
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          if (y > y1) y1 = y
        }
        return { x0: +(x0 - r).toFixed(1), x1: +(x1 + r).toFixed(1), y0: +(y0 - r).toFixed(1), y1: +(y1 + r).toFixed(1), r: +r.toFixed(1) }
      })
    const verrous = E.strokes.filter((s) => !s.deleted && s.layerId === I.verrou && s.alphaLocked)
      .map((s) => ({ x0: +s.wx0.toFixed(1), x1: +s.wx1.toFixed(1), y0: +s.wy0.toFixed(1), y1: +s.wy1.toFixed(1), couleur: s.color }))
    const rec = (id) => S.layers().find((l) => l.id === id)
    return {
      bandesMilieu: bandes(I.milieu),
      bandesPluie: bandes(I.pluie),
      verrous,
      enseigneMasquee: rec(I.enseigne).visible === false,
      enseigneFx: S.fxActifs(I.enseigne).map((f) => f.passe),
      produit: rec(I.produit).blend,
      quarante: rec(I.quarante).opacity,
      ecreteClip: S.isClipped(I.ecrete),
      verrouCalque: rec(I.verrou).alphaLock === true,
      groupeMasque: gidJ !== null && S.groups.get(gidJ)?.visible === false && !S.visibleById(I.groupeA) && !S.visibleById(I.groupeB),
      flouFx: S.fxActifs(I.flou).map((f) => f.passe),
      traits: E.strokes.filter((s) => !s.deleted).length,
      fondTuiles: E.tiles.bgInt,
    }
  }, [JSON.stringify(ids), gid])
  return { ids, gid, doc, outilGomme, modeGomme, tailleGomme, outilTrait, tailleTrait }
}

/** Les points de mesure. `attendu` = ce que la vue PROCHE doit montrer (prémisse)
 * — une couleur, 'fond', 'trait' (la couleur du trait verrouillé) ou `null`
 * (rien d'imposé : une mesure de (c) sans référence calculée). */
const POINTS = [
  // (a)
  { cle: 'a-bas', sousBande: true, groupe: 'a', nom: '(a) Bas seul, sous la bande de Milieu', x: 180, y: 260, attendu: C.rouge },
  { cle: 'a-milieu-sur-bas', sousBande: true, groupe: 'a', nom: '(a) Milieu sur Bas, sous la bande : Bas REVU', x: 340, y: 260, attendu: C.rouge },
  { cle: 'a-milieu', sousBande: true, groupe: 'a', nom: '(a) Milieu seul, sous la bande : le fond', x: 460, y: 260, attendu: 'fond' },
  { cle: 'a-haut-sur-milieu', sousBande: true, groupe: 'a', nom: '(a) Haut sur Milieu, sous la bande : Haut intact', x: 540, y: 260, attendu: C.vert },
  { cle: 'a-haut', sousBande: true, groupe: 'a', nom: '(a) Haut seul, sous la bande', x: 660, y: 260, attendu: C.vert },
  { cle: 'a-t-bas', groupe: 'a', nom: '(a) témoin hors bande : Bas', x: 180, y: 300, attendu: C.rouge },
  { cle: 'a-t-milieu-sur-bas', groupe: 'a', nom: '(a) témoin hors bande : Milieu sur Bas', x: 340, y: 300, attendu: C.bleu },
  { cle: 'a-t-milieu', groupe: 'a', nom: '(a) témoin hors bande : Milieu', x: 460, y: 300, attendu: C.bleu },
  { cle: 'a-t-haut', groupe: 'a', nom: '(a) témoin hors bande : Haut', x: 660, y: 300, attendu: C.vert },
  // (b)
  { cle: 'b-peinture', sousBande: true, groupe: 'b', nom: '(b) c80 — Peinture sous la bande de Pluie', x: 200, y: 460, attendu: C.violet },
  { cle: 'b-t-peinture', groupe: 'b', nom: '(b) témoin hors bande : Peinture', x: 200, y: 415, attendu: C.violet },
  { cle: 'b-masque', groupe: 'b', nom: '(b) encre du seul calque MASQUÉ (aplat + Lueur) : le fond', x: 410, y: 460, attendu: 'fond' },
  // (c)
  { cle: 'c-produit-fond', groupe: 'c', nom: '(c) Produit sur le fond', x: 140, y: 660, attendu: null, dette: 'A32-c-fusion' },
  { cle: 'c-produit-encre', groupe: 'c', nom: '(c) Produit sur de l’encre', x: 300, y: 660, attendu: null, dette: 'A32-c-fusion' },
  { cle: 'c-40-encre', groupe: 'c', nom: '(c) calque à 40 % sur de l’encre', x: 460, y: 660, attendu: null, dette: 'A32-c-opacite' },
  { cle: 'c-40-fond', groupe: 'c', nom: '(c) calque à 40 % sur le fond', x: 580, y: 660, attendu: null },
  { cle: 'c-ecrete-dans', groupe: 'c', nom: '(c) écrêté, dans sa base', x: 740, y: 660, attendu: C.orange },
  { cle: 'c-ecrete-hors', groupe: 'c', nom: '(c) écrêté, HORS de sa base', x: 860, y: 660, attendu: 'fond', dette: 'A32-c-ecretage' },
  { cle: 'c-verrou-dans', groupe: 'c', nom: '(c) Alpha Lock, dans l’encre du calque', x: 170, y: 790, attendu: 'trait' },
  { cle: 'c-verrou-hors', groupe: 'c', nom: '(c) Alpha Lock, HORS de l’encre du calque', x: 290, y: 790, attendu: 'fond', dette: 'A32-c-alpha-lock' },
  { cle: 'c-groupe-a', groupe: 'c', nom: '(c) groupe masqué, membre A', x: 400, y: 790, attendu: 'fond' },
  { cle: 'c-groupe-b', groupe: 'c', nom: '(c) groupe masqué, membre B', x: 540, y: 790, attendu: 'fond' },
  { cle: 'c-flou-dans', groupe: 'c', nom: '(c) Flou 20, cœur de l’aplat', x: 700, y: 790, attendu: null },
  // 4 u EN DEÇÀ du bord droit (x = 790) : dans l'encre nette de la tuile, dans le
  // dégradé du flou de près (10 u AU-DELÀ du bord, l'écart n'est que de 2/255).
  { cle: 'c-flou-bord', groupe: 'c', nom: '(c) Flou 20, 4 u en deçà du bord', x: 786, y: 790, attendu: null, dette: 'A32-c-effets' },
]

/** LOIN puis PRÈS sur une liste de points : rend { loin, pres, ... } par clef. */
async function relever(page, points) {
  await pose(page, 500, 500, 1)
  const okFar = await page.waitForFunction(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete, null, { timeout: 90000 }).then(() => true, () => false)
  await dodo(1200) // fondu d'apparition des tuiles : ms RÉELLES (leçon n°41)
  const etatFar = await page.evaluate(() => ({ far: window.__encre.state().farMode, couv: window.__encre.tiles.coverageComplete }))
  const libres = []
  for (const p of points) libres.push(await obstacle(page, [await ecran(page, p.x, p.y)]))
  const loin = new Map()
  for (const p of points) loin.set(p.cle, await couleurEn(page, p.x, p.y))
  const pres = new Map()
  let farPres = 0
  for (const p of points) {
    await pose(page, p.x, p.y, 3)
    await page.waitForFunction(() => !window.__encre.state().farMode && window.__encre.state().queue === 0, null, { timeout: 15000 }).catch(() => {})
    await dodo(600) // fondu de naissance des chunks + retrait des tuiles : ms RÉELLES
    if (await page.evaluate(() => window.__encre.state().farMode)) farPres++
    pres.set(p.cle, await couleurEn(page, p.x, p.y))
  }
  return { okFar, etatFar, gene: libres.filter((g) => g !== null), loin, pres, farPres }
}

/**
 * LA TUILE (0, 0) RECUITE SOUS UN MASQUE DE PROFONDEUR FAUX (garde
 * `ETAT_CLEAR_PROFONDEUR`, tiles.ts). Le clear de profondeur de la cible à gomme
 * ne porte que sous un masque vrai, que Pixi ne pose que par draw : un draw à
 * `depthMask = false` juste avant (chunk alpha-locked) laisserait à la tuile la
 * profondeur de la PRÉCÉDENTE. Pour que ce soit la sienne : tout est cuit, (0, 0)
 * est recuite une fois normalement, puis une seconde fois sous le masque faux —
 * sans la garde, chaque trait y retrouve exactement sa propre profondeur, et
 * `LESS` le rejette : la tuile ressort au fond. Cuisson PILOTÉE dans un seul
 * appel de page (`tiles.update`), donc aucun autre draw ne s'intercale.
 * `mode` : 'pixi' (le masque posé par un `State`, comme le ferait le chunk — la
 * garde le voit) ou 'gl' (posé sous le cache de Pixi — la garde ne peut pas le
 * voir : contre-preuve que le relevé voit une profondeur restée sale).
 */
async function recuireSousMasqueFaux(page, mode, points) {
  // Un build sans cuisson à profondeur (le témoin d'avant A32) n'a rien à garder.
  if (!(await page.evaluate(() => typeof window.__encre.tiles.gommesEnTete === 'function'))) return null
  await pose(page, 500, 500, 1)
  await frame(page, 3)
  const n = await page.evaluate((m) => {
    const E = window.__encre
    const T = E.tiles
    const R = E.app.renderer
    const cuire = () => {
      let k = 0
      for (; k < 5000; k++) {
        T.update(E.camera, true, true, true, 16)
        if (T.coverageComplete) break
      }
      return k
    }
    cuire()
    T.invalidate(250, 250, 251, 251) // (0, 0) seule au niveau 0
    const normale = cuire()
    const faux = new R.state.defaultState.constructor()
    faux.depthMask = false
    if (m === 'pixi') R.state.set(faux)
    else R.gl.depthMask(false)
    T.invalidate(250, 250, 251, 251)
    const sabotee = cuire()
    return { normale, sabotee, tuile: T.tiles.has('0:0:0') }
  }, mode)
  // La cuisson pilotée n'a pas bougé la caméra : sans une pose, `refreshVisible`
  // ne repasse pas, et le moteur de SECOURS garde par-dessus les tuiles les
  // meshes montés « pendant la cuisson » (mesuré sous legacy=1 : texels de la
  // tuile justes, écran montrant le mesh non gommé de Milieu).
  await pose(page, 500, 500, 1)
  await frame(page, 3)
  await dodo(400)
  const loin = new Map()
  for (const p of points) loin.set(p.cle, await couleurEn(page, p.x, p.y))
  return { n, loin }
}

/** Points de (a) et (b) dans la tuile (0, 0) du niveau 0 (monde [0, 512[²). */
const POINTS_00 = () => POINTS.filter((q) => q.groupe !== 'c' && q.x < 512 && q.y < 512)

/** Joue la scène sur un build et rend tout ce qu'il faut pour les verdicts.
 * `profondeur` : joue aussi la recuisson sous masque faux (build testé seulement). */
async function jouerScene(base, j, etiquette, profondeur = false) {
  const s = await ouvrir({ base, query: QUERY, w: W, h: H })
  try {
    const { page, cdp } = s
    const sc = await poserScene(page, cdp)
    const r = await relever(page, POINTS)
    // SOLO sur Milieu : tout le reste s'éteint, loin comme près.
    await page.evaluate((id) => window.__encre.layerHooks.onSolo(id), sc.ids.milieu)
    const solo = await relever(page, [
      { cle: 's-bas', x: 180, y: 300 },
      { cle: 's-milieu', x: 460, y: 300 },
      { cle: 's-haut', x: 660, y: 300 },
    ])
    await page.evaluate((id) => window.__encre.layerHooks.onSolo(id), sc.ids.milieu)
    // En DERNIER : le sabotage 'gl' laisse le cache d'état de Pixi faux.
    const masqueFaux = profondeur
      ? { pixi: await recuireSousMasqueFaux(page, 'pixi', POINTS_00()), gl: await recuireSousMasqueFaux(page, 'gl', POINTS_00()) }
      : null
    if (s.erreurs.length > 0) j.note(`${etiquette} : erreurs de page ${s.erreurs.slice(0, 3).join(' | ')}`)
    return { ...sc, ...r, solo, masqueFaux, erreurs: s.erreurs.length }
  } finally {
    await Promise.race([s.fermer().catch(() => {}), dodo(15000)])
  }
}

/** La couleur qu'impose la scène à un point (référence PRÈS). */
function attenduDe(p, t) {
  if (p.attendu === null) return null
  if (p.attendu === 'fond') return [(t.doc.fondTuiles >> 16) & 255, (t.doc.fondTuiles >> 8) & 255, t.doc.fondTuiles & 255]
  if (p.attendu === 'trait') return t.doc.verrous.length > 0 ? rgbDe(t.doc.verrous[0].couleur) : null
  return rgbDe(p.attendu)
}

await jouer(`banc:tuiles-calques — ${BASE}${QUERY}${TEMOIN ? ` (témoin ${TEMOIN})` : ''}`, async (j) => {
  const t = await jouerScene(BASE, j, 'testé', true)
  const d = t.doc

  // ─── PRÉMISSES ───
  j.cas('prémisse · outils : gomme PIXEL, puis Stylo technique', 'eraser · pixel · tech',
    `${t.outilGomme} · ${t.modeGomme} (taille ${t.tailleGomme}) · ${t.outilTrait} (taille ${t.tailleTrait})`,
    t.outilGomme === 'eraser' && t.modeGomme === 'pixel' && t.outilTrait === 'tech')
  const bm = d.bandesMilieu
  const bp = d.bandesPluie
  j.cas('prémisse · (a) UNE bande de gomme dans Milieu (centrale ± rayon), qui couvre y = 260 de x = 177 à 663, et pas y = 300', '1 bande, y0 < 257, y1 ∈ ]263, 297[, x0 < 177, x1 > 663',
    JSON.stringify(bm), bm.length === 1 && bm[0].y0 < 257 && bm[0].y1 > 263 && bm[0].y1 < 297 && bm[0].x0 < 177 && bm[0].x1 > 663)
  j.cas('prémisse · (b) UNE bande de gomme dans Pluie (centrale ± rayon), qui couvre (200, 460) et pas y = 415', '1 bande, y0 < 457, y1 > 463, y0 > 418, x0 < 197, x1 > 203',
    JSON.stringify(bp), bp.length === 1 && bp[0].y0 < 457 && bp[0].y1 > 463 && bp[0].y0 > 418 && bp[0].x0 < 197 && bp[0].x1 > 203)
  const v = d.verrous
  j.cas('prémisse · (c) UN trait sous Alpha Lock dans « Verrou alpha », de x < 167 à x > 293, couvrant y = 790', '1 trait alphaLocked',
    JSON.stringify(v), v.length === 1 && v[0].x0 < 167 && v[0].x1 > 293 && v[0].y0 < 787 && v[0].y1 > 793)
  j.cas('prémisse · propriétés de calque lues sur le document', 'Enseigne masquée + Lueur · Produit multiply · Quarante 0,4 · Écrêté écrêté · Verrou alpha · groupe masqué · Flou',
    JSON.stringify({ m: d.enseigneMasquee, fx: d.enseigneFx, p: d.produit, q: d.quarante, e: d.ecreteClip, v: d.verrouCalque, g: d.groupeMasque, f: d.flouFx }),
    d.enseigneMasquee && d.enseigneFx.includes('bloom') && d.produit === 'multiply' && d.quarante === 0.4 && d.ecreteClip && d.verrouCalque && d.groupeMasque && d.flouFx.includes('flou'))
  j.cas('prémisse · ×1 en champ lointain, couverture complète ; points libres de toute interface', 'farMode, couverture, 0 obstacle',
    `${JSON.stringify(t.etatFar)} · obstacles ${JSON.stringify(t.gene)} · ${d.traits} traits`, t.okFar && t.etatFar.far && t.etatFar.couv && t.gene.length === 0)
  j.cas('prémisse · ×3 en chunks à chaque point', '0 point en champ lointain', `${t.farPres}`, t.farPres === 0)
  let refOk = 0
  const refFaux = []
  for (const p of POINTS) {
    const a = attenduDe(p, t)
    if (a === null || p.dette || (LEGACY && p.sousBande)) continue
    const pr = t.pres.get(p.cle)
    if (ecartMax(pr, a) <= TOL) refOk++
    else refFaux.push(`${p.cle} ${txt(pr)} ≠ ${txt(a)}`)
  }
  j.cas('prémisse · la vue PROCHE montre ce que la scène impose (sinon on accuserait les tuiles d’un défaut des chunks)', '0 écart',
    refFaux.length === 0 ? `${refOk} points conformes` : refFaux.join(' ; '), refFaux.length === 0)
  for (const p of POINTS.filter((q) => q.dette)) {
    const a = attenduDe(p, t)
    if (a === null) continue
    const pr = t.pres.get(p.cle)
    j.cas(`prémisse · ${p.nom} : la vue PROCHE est juste`, txt(a), txt(pr), ecartMax(pr, a) <= TOL)
  }

  // ─── (a) et (b) : LA GOMME ET LE CALQUE MASQUÉ ───
  for (const p of POINTS.filter((q) => q.groupe !== 'c')) {
    const lo = t.loin.get(p.cle)
    const pr = t.pres.get(p.cle)
    if (LEGACY && p.sousBande) {
      j.nonJoue(`${p.nom} : LOIN = PRÈS`, `legacy=1 : gomme inerte de près (mountStroke), pas de référence — tuiles ${txt(lo)} · près ${txt(pr)}`)
      continue
    }
    j.cas(`${p.nom} : LOIN = PRÈS`, `tuiles ${txt(pr)} (±${TOL})`, `tuiles ${txt(lo)} · chunks ${txt(pr)}`, ecartMax(lo, pr) <= TOL)
  }

  // ─── (c) : chaque propriété, mesurée ───
  for (const p of POINTS.filter((q) => q.groupe === 'c')) {
    const lo = t.loin.get(p.cle)
    const pr = t.pres.get(p.cle)
    const e = ecartMax(lo, pr)
    j.cas(`${p.nom} : LOIN = PRÈS`, `tuiles ${txt(pr)} (±${TOL})`, `tuiles ${txt(lo)} · chunks ${txt(pr)} · écart ${e}`, e <= TOL, p.dette ? { dette: p.dette } : {})
  }
  j.cas('prémisse · SOLO : ×1 en champ lointain couvert, ×3 en chunks', 'farMode, couverture, 0 point loin',
    `${JSON.stringify(t.solo.etatFar)} · ${t.solo.farPres}`, t.solo.okFar && t.solo.etatFar.couv && t.solo.farPres === 0)
  for (const [cle, nom] of [['s-bas', 'Bas (éteint par le Solo)'], ['s-milieu', 'Milieu (en Solo)'], ['s-haut', 'Haut (éteint par le Solo)']]) {
    const lo = t.solo.loin.get(cle)
    const pr = t.solo.pres.get(cle)
    j.cas(`(c) Solo sur Milieu — ${nom} : LOIN = PRÈS`, `tuiles ${txt(pr)} (±${TOL})`, `tuiles ${txt(lo)} · chunks ${txt(pr)}`, ecartMax(lo, pr) <= TOL)
  }

  // ─── LA PROFONDEUR REPART VIERGE À CHAQUE TUILE, même sous un masque faux ───
  const ecartsMasque = (mf) => POINTS_00().filter((p) => ecartMax(mf.loin.get(p.cle), t.loin.get(p.cle)) > TOL)
  const mp = t.masqueFaux.pixi
  const mg = t.masqueFaux.gl
  if (mp === null || mg === null) {
    j.nonJoue('(a)(b) · tuile à gomme recuite après un draw à depthMask faux', 'build sans cuisson à profondeur (témoin d’avant A32) : rien à garder')
  } else {
    const fp = ecartsMasque(mp)
    j.cas('prémisse · tuile (0, 0) recuite deux fois, pilotée, sans autre draw entre le masque faux et son clear', 'tuile présente, cuissons finies',
      JSON.stringify(mp.n), mp.n.tuile && mp.n.normale < 5000 && mp.n.sabotee < 5000)
    j.cas('(a)(b) · tuile à gomme recuite après un draw à depthMask faux (état Pixi) : identique à la première cuisson', `0 écart sur ${POINTS_00().length} points`,
      fp.length === 0 ? `${POINTS_00().length}/${POINTS_00().length}` : fp.map((p) => `${p.cle} ${txt(mp.loin.get(p.cle))} ≠ ${txt(t.loin.get(p.cle))}`).join(' ; '), fp.length === 0)
    const fg = ecartsMasque(mg)
    j.cas('contre-preuve · le relevé ne voit pas une profondeur restée sale (masque faux SOUS le cache de Pixi)', '0 écart',
      `${fg.length} écart(s) : ${fg.map((p) => `${p.cle} ${txt(mg.loin.get(p.cle))}`).join(' ; ')}`, fg.length === 0, { contrePreuve: true })
  }

  // ─── CONTRE-PREUVES ───
  const r1 = t.loin.get('a-t-bas')
  const r2 = t.loin.get('a-t-milieu')
  j.cas('contre-preuve · le relevé confond l’aplat rouge et l’aplat bleu', `${txt(r1)} ≡ ${txt(r2)}`, `${txt(r1)} vs ${txt(r2)}`, ecartMax(r1, r2) <= TOL, { contrePreuve: true })
  if (TEMOIN === null) {
    j.nonJoue('contre-preuve · le témoin (build sans le correctif) passe (a) et (b)', 'ENCRE_URL_TEMOIN absent — servir le build SANS le correctif et passer son URL')
  } else if (LEGACY) {
    j.nonJoue('contre-preuve · le témoin (build sans le correctif) passe (a) et (b)', 'legacy=1 : ses écarts sont SOUS les bandes, qui n’ont pas de référence de près dans ce moteur')
  } else {
    const w = await jouerScene(TEMOIN, j, 'témoin')
    const faux = POINTS.filter((q) => q.groupe !== 'c').filter((p) => ecartMax(w.loin.get(p.cle), w.pres.get(p.cle)) > TOL)
    j.note(`témoin : ${faux.map((p) => `${p.cle} tuiles ${txt(w.loin.get(p.cle))} ≠ chunks ${txt(w.pres.get(p.cle))}`).join(' ; ') || 'aucun écart'}`)
    j.cas('contre-preuve · le témoin (build sans le correctif) passe (a) et (b)', '0 écart sur (a) et (b)',
      `${faux.length} écart(s) : ${faux.map((p) => p.cle).join(', ')}`, w.okFar && faux.length === 0, { contrePreuve: true })
  }
})
