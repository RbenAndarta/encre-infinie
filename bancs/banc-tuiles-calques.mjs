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
 *     plat, sans cible par calque) est déclaré en DETTE (rouge connu, `A32-c…`,
 *     `A44-…`) : le banc crie le jour où une tuile cesse de mentir sur l'un d'eux.
 *     L'écrêtage hors base et l'Alpha Lock hors encre en étaient (197/255 et
 *     219/255 d'écart sur 13f0dec) : soldés par A44 (stencil de la cible à
 *     profondeur). L'opacité et le Produit sur de l'encre aussi (108 et 133 sur
 *     ddad433) : soldés par A44 2e moitié (l'opacité en ALPHA, la fusion native en
 *     état de blend). Avec eux, un RUBAN translucide à joints (un trait de dix
 *     points, seul de sa tuile à demander la profondeur) : de loin, il ne doit pas
 *     se mélanger deux fois à ses joints. Restent en dette les effets, et DEUX
 *     traits du même calque à 40 % qui se croisent (`A44-chevauchement` : de près
 *     le calque est aplati avant son opacité, la tuile mélange chacun).
 * (e) A44 — L'ÉCRÊTAGE ET L'ALPHA LOCK DANS LA TUILE, les cas qui les combinent :
 *     un écrêté sur une base qui porte une GOMME (sous la bande, la base n'a plus
 *     d'encre : l'écrêté n'y montre rien) ; DEUX écrêtés empilés sur la même base
 *     (chacun seul, l'un sur l'autre, chacun hors de la base) ; un trait sous
 *     Alpha Lock posé APRÈS une gomme de son calque (sous la bande il ne trouve
 *     plus d'encre), et croisé par une encre PLUS RÉCENTE de son calque, qui doit
 *     rester dessus (la tuile cuit les traits verrouillés après l'encre de leur
 *     calque : c'est la profondeur qui tient l'empilement) ; un écrêté MASQUÉ (sa
 *     base se montre seule) ; un écrêté sur
 *     une base MASQUÉE (de près, `compose` saute la chaîne sans support : rien) ;
 *     un trait sous Alpha Lock DANS un écrêté (sur l'encre de son calque ET dans
 *     la base ; sur la base sans l'encre de son calque : la base seule) ; le
 *     SOLO sur un écrêté, qui le montre BRUT de près (`compose`) comme loin ; et
 *     deux chaînes d'écrêtage, puis deux calques à Alpha Lock, dans la MÊME tuile,
 *     la 2e plage croisant l'encre de la 1re là où elle n'en a pas (la remise à
 *     zéro des bits de stencil entre deux plages) ; enfin un calque VIDE glissé
 *     entre la base et l'écrêté de (c) par le « + » du panneau — la base change
 *     sans qu'un trait bouge, seule l'époque des chaînes recuit les tuiles — puis
 *     ⌘Z, LOIN = PRÈS à chaque temps (contre-preuve : l'époque figée dans la page,
 *     la vue lointaine reste périmée).
 * (f) A44 2e moitié — LA FUSION CHOISIE AU PANNEAU, par sa vraie séquence : l'aperçu
 *     au survol (`onBlendLive`) ÉCRIT déjà le mode, puis le clic l'engage (`onBlend`)
 *     à valeur égale. Produit → Écran survolé (le champ lointain reste couvert : pas
 *     de clignotement) puis cliqué : LOIN = PRÈS sur l'encre ; puis Ajout survolé,
 *     une cuisson faite PENDANT le survol, et le survol ABANDONNÉ (retour à Écran) :
 *     LOIN = PRÈS. Contre-preuves : la recuisson seulement « si la fusion change »
 *     (le premier jet de ce correctif) — la vue lointaine reste au Produit ; les
 *     tuiles qui lisent le mode survolé — elle reste à Ajout.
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
 * voir — le cache est d'abord AMENÉ à « vrai », sans quoi le premier `set` le
 * corrigerait) doit montrer la tuile abîmée ; l'ancien PRÉ-MÉLANGE rétabli
 * (`a44Sabotage({ premelange })`) : l'opacité et le Produit sur l'encre doivent
 * tomber ; le ruban cuit SANS profondeur (`a44Sabotage({ rubanSansProfondeur })`) :
 * ses joints doivent tomber ; et, avec un témoin (`ENCRE_URL_TEMOIN`, le
 * build SANS le correctif), la même scène doit y TOMBER sur (a), (b), (e) ou
 * l'écrêtage / l'Alpha Lock de (c) — sinon le banc ne verrait pas le défaut qu'il
 * épingle (d'avant A32 : (a)/(b) ; d'avant A44 : le reste). Sans témoin : déclarée
 * non jouée. Et les deux mécanismes d'A44 sabotés un à un dans le build testé
 * (`recuireSabote`) : sans remise à zéro des bits, les cas `e-raz-…` tombent ; les
 * traits verrouillés posés au plus proche, `e-v-recouvre` tombe.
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
 * mélange l'opacité au GPU depuis un sommet prémultiplié à l'octet, les chunks
 * depuis le calque aplati — ±2 couvrent les deux arrondis. */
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

/** (c) A44 : un RUBAN de dix points en zigzag (joints à chaque point), seul dans la
 * tuile (−1, 0) du niveau 0 — aucune gomme, aucun écrêtage, aucun verrou n'y
 * passe, seule sa translucidité y demande la profondeur — et une CROIX du même
 * calque qui le traverse en x = −30. Écran à ×1 : x 49…131, hors barre latérale. */
const RUBAN = { d: 'M ' + Array.from({ length: 10 }, (_, k) => `${-85 + 8 * k} ${k % 2 === 0 ? 328 : 332}`).join(' L '), brosse: 'tech', taille: 12, couleur: C.bleu, opacite: 1 }
const CROIX = { d: 'M -30 312 L -30 348', brosse: 'tech', taille: 12, couleur: C.bleu, opacite: 1 }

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
  { cle: 'quarante', nom: 'Quarante', traits: [aplat(420, 600, 660, 80, C.bleu), RUBAN, CROIX] }, // x 380..640
  { cle: 'base', nom: 'Base écrêtage', traits: [aplat(700, 760, 660, 80, C.vert)] }, // x 660..800
  { cle: 'ecrete', nom: 'Écrêté', clip: true, traits: [aplat(720, 880, 660, 40, C.orange)] }, // x 700..900, y 640..680
  // (c) — Alpha Lock, groupe, effet
  { cle: 'verrou', nom: 'Verrou alpha', traits: [aplat(100, 200, 790, 60, C.bleu)] }, // x 70..230, y 760..820
  { cle: 'groupeA', nom: 'Groupé A', traits: [aplat(380, 450, 790, 60, C.magenta)] }, // x 350..480
  { cle: 'groupeB', nom: 'Groupé B', traits: [aplat(490, 560, 790, 60, C.turquoise)] }, // x 460..590
  { cle: 'flou', nom: 'Flou', traits: [aplat(660, 760, 790, 60, C.sombre)] }, // x 630..790
  // (e) — A44 : écrêtage et Alpha Lock cuits dans la tuile (`clip` : écrêté sur le calque du dessous)
  { cle: 'baseG', nom: 'Base gommée', traits: [aplat(520, 660, 440, 60, C.vert)] }, // x 490..690, y 410..470
  { cle: 'ecreteG', nom: 'Écrêté sur base gommée', clip: true, traits: [aplat(500, 700, 440, 30, C.orange)] }, // x 485..715, y 425..455
  { cle: 'baseD', nom: 'Base double', traits: [aplat(540, 700, 520, 50, C.bleu)] }, // x 515..725, y 495..545
  { cle: 'ecrete1', nom: 'Écrêté 1', clip: true, traits: [aplat(500, 620, 520, 30, C.jaune)] }, // x 485..635, y 505..535
  { cle: 'ecrete2', nom: 'Écrêté 2', clip: true, traits: [aplat(600, 780, 520, 30, C.magenta)] }, // x 585..795
  { cle: 'verrouG', nom: 'Verrou gommé', traits: [aplat(840, 950, 500, 70, C.rouge)] }, // x 805..985, y 465..535
  { cle: 'baseM', nom: 'Base d’un écrêté masqué', traits: [aplat(520, 620, 585, 30, C.vert)] }, // x 505..635, y 570..600
  { cle: 'ecreteM', nom: 'Écrêté masqué', clip: true, traits: [aplat(540, 600, 585, 20, C.turquoise)] }, // x 530..610, y 575..595
  { cle: 'baseCachee', nom: 'Base masquée', traits: [aplat(700, 800, 585, 30, C.vert)] }, // x 685..815
  { cle: 'ecreteC', nom: 'Écrêté sur base masquée', clip: true, traits: [aplat(680, 820, 585, 20, C.orange)] }, // x 670..830
  { cle: 'baseV', nom: 'Base d’un écrêté verrouillé', traits: [aplat(860, 940, 260, 60, C.vert)] }, // x 830..970, y 230..290
  { cle: 'ecreteV', nom: 'Écrêté verrouillé', clip: true, traits: [aplat(830, 900, 260, 40, C.jaune)] }, // x 810..920, y 240..280
  // (e) — la REMISE À ZÉRO des bits entre deux plages qui les marquent, dans la même tuile (1, 0)/(1, 1)
  { cle: 'base1', nom: 'Base de la 1re chaîne', traits: [aplat(500, 620, 360, 50, C.vert)] }, // x 475..645, y 335..385
  { cle: 'ecreteB1', nom: 'Écrêté de la 1re chaîne', clip: true, traits: [aplat(610, 620, 360, 20, C.orange)] }, // x 600..630
  { cle: 'base2', nom: 'Base de la 2e chaîne', traits: [aplat(700, 900, 360, 50, C.bleu)] }, // x 675..925
  { cle: 'ecreteB2', nom: 'Écrêté de la 2e chaîne', clip: true, traits: [aplat(520, 880, 360, 30, C.magenta)] }, // x 505..895, y 345..375
  { cle: 'verrou2', nom: 'Second calque à Alpha Lock', traits: [aplat(955, 965, 590, 30, C.vert)] }, // x 940..980, y 575..605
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
  const segMondeV = async (wx, wy0, wy1, n = 30) => {
    const [x, a] = await ecran(page, wx, wy0)
    const [, b] = await ecran(page, wx, wy1)
    return segment(x, a, x, b, n, 0.6)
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
  // (e) : une bande VERTICALE dans Base gommée (sous son écrêté), une dans Verrou gommé.
  // Chacune s'arrête DANS l'aplat : une morsure partielle garde sa bande (refus
  // « morsure partielle »). Une traversée pleine serait DÉCOUPÉE (gomme destructive,
  // T7) — deux morceaux et plus de bande, un autre sujet : mesuré, la tuile rebouche
  // alors la coupe, ses rubans étant prolongés d'un demi-rayon aux deux bouts.
  await exiger(page, 'calques.modifier', { id: ids.baseG, actif: true })
  await tracer(await segMondeV(590, 390, 432))
  await exiger(page, 'calques.modifier', { id: ids.verrouG, actif: true })
  await tracer(await segMondeV(895, 450, 505))
  // (c) : un trait sous ALPHA LOCK qui déborde de l'aplat du calque
  await page.evaluate((id) => window.__encre.layerHooks.onAlphaLock(id), ids.verrou)
  await exiger(page, 'calques.modifier', { id: ids.verrou, actif: true })
  const outilTrait = await choisirOutil(page, 'technique')
  const tailleTrait = await reglerTaille(page, 30)
  await tracer(await segMonde(140, 330, 790, 40))
  // (e) : sous Alpha Lock APRÈS la gomme de son calque, à travers la bande et au-delà
  // de l'encre ; puis sous Alpha Lock DANS un écrêté, débordant de son encre et de sa base
  await page.evaluate((id) => window.__encre.layerHooks.onAlphaLock(id), ids.verrouG)
  await exiger(page, 'calques.modifier', { id: ids.verrouG, actif: true })
  await tracer(await segMonde(850, 1000, 500, 40))
  await page.evaluate((id) => window.__encre.layerHooks.onAlphaLock(id), ids.ecreteV)
  await exiger(page, 'calques.modifier', { id: ids.ecreteV, actif: true })
  await tracer(await segMonde(820, 1000, 260, 40))
  // (e) : un second calque à Alpha Lock, dont le trait traverse l'encre du PREMIER
  // (Verrou gommé) sans en avoir lui-même là : il n'y dépose rien.
  await page.evaluate((id) => window.__encre.layerHooks.onAlphaLock(id), ids.verrou2)
  await exiger(page, 'calques.modifier', { id: ids.verrou2, actif: true })
  await tracer(await segMondeV(960, 480, 600))
  // (e) : une encre PLUS RÉCENTE que le trait verrouillé, dans le même calque, qui le
  // croise (la façade ne verrouille pas) : l'empilement doit la garder dessus.
  await exiger(page, 'dessin.chemins', { cadre: CADRE, calqueId: ids.verrouG, chemins: [{ d: 'M 935 440 L 935 560', brosse: 'tech', taille: 16, couleur: C.turquoise, opacite: 1 }] })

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
  for (const c of CALQUES) if (c.clip) await page.evaluate((id) => window.__encre.layerHooks.onClip(id), ids[c.cle])
  // (e) : un écrêté masqué, une base masquée
  await exiger(page, 'calques.modifier', { id: ids.ecreteM, visible: false })
  await exiger(page, 'calques.modifier', { id: ids.baseCachee, visible: false })

  // ─── CE QUE LE DOCUMENT DIT ───
  const doc = await page.evaluate(([idsJ, gidJ]) => {
    const E = window.__encre
    const S = E.stack
    const I = JSON.parse(idsJ)
    // L'EMPRISE d'une bande = sa ligne centrale ± son rayon (monde), pas sa bbox
    // `wx0…wy1`, qui est une borne CONSERVATRICE (marge d'une taille entière).
    const emprise = (s) => {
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
    }
    const bandes = (layerId) => E.strokes.filter((s) => !s.deleted && s.erase && s.layerId === layerId).map(emprise)
    const verrous = E.strokes.filter((s) => !s.deleted && s.layerId === I.verrou && s.alphaLocked)
      .map((s) => ({ x0: +s.wx0.toFixed(1), x1: +s.wx1.toFixed(1), y0: +s.wy0.toFixed(1), y1: +s.wy1.toFixed(1), couleur: s.color }))
    // (e) : l'emprise RÉELLE (centrale ± rayon) des traits verrouillés, et leur ordre
    // par rapport à la bande de leur calque (le trait doit être PLUS RÉCENT qu'elle).
    const verrousE = (layerId) => E.strokes.filter((s) => !s.deleted && !s.erase && s.layerId === layerId && s.alphaLocked)
      .map((s) => ({ ...emprise(s), couleur: s.color, order: s.order }))
    const ordreBandes = (layerId) => E.strokes.filter((s) => !s.deleted && s.erase && s.layerId === layerId).map((s) => s.order)
    const rec = (id) => S.layers().find((l) => l.id === id)
    return {
      bandesMilieu: bandes(I.milieu),
      bandesPluie: bandes(I.pluie),
      verrous,
      bandesBaseG: bandes(I.baseG),
      encreBaseG: E.strokes.filter((s) => !s.deleted && !s.erase && s.layerId === I.baseG).length,
      encreVerrouG: E.strokes.filter((s) => !s.deleted && !s.erase && !s.alphaLocked && s.layerId === I.verrouG).length,
      recouvreVerrouG: E.strokes.filter((s) => !s.deleted && !s.erase && s.layerId === I.verrouG && s.color.toLowerCase() === '#2aa198')
        .map((s) => ({ verrouille: s.alphaLocked, order: s.order })),
      bandesVerrouG: bandes(I.verrouG),
      ordreBandesVerrouG: ordreBandes(I.verrouG),
      verrousG: verrousE(I.verrouG),
      verrousV: verrousE(I.ecreteV),
      verrous2: verrousE(I.verrou2),
      ecretesE: ['ecreteG', 'ecrete1', 'ecrete2', 'ecreteM', 'ecreteC', 'ecreteV', 'ecreteB1', 'ecreteB2'].map((c) => S.isClipped(I[c])),
      basesE: ['baseG', 'baseD', 'baseD', 'baseM', 'baseCachee', 'baseV', 'base1', 'base2'].map((c) => I[c]),
      basesLues: ['ecreteG', 'ecrete1', 'ecrete2', 'ecreteM', 'ecreteC', 'ecreteV', 'ecreteB1', 'ecreteB2'].map((c) => S.clipBaseRec(I[c])?.id ?? null),
      masquesE: { ecreteM: rec(I.ecreteM).visible === false, baseCachee: rec(I.baseCachee).visible === false },
      enseigneMasquee: rec(I.enseigne).visible === false,
      enseigneFx: S.fxActifs(I.enseigne).map((f) => f.passe),
      ruban: E.strokes.filter((s) => !s.deleted && s.layerId === I.quarante && s.wx1 < 0)
        .map((s) => ({ points: s.points.length / 3, x0: +s.wx0.toFixed(1), x1: +s.wx1.toFixed(1), y0: +s.wy0.toFixed(1), y1: +s.wy1.toFixed(1) })),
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
  // Soldés par A44 2e moitié (dettes « A32-c-fusion » et « A32-c-opacite » : 133 et 108 d'écart sur ddad433).
  { cle: 'c-produit-fond', groupe: 'c', nom: '(c) Produit sur le fond', x: 140, y: 660, attendu: null },
  { cle: 'c-produit-encre', groupe: 'c', nom: '(c) Produit sur de l’encre', x: 300, y: 660, attendu: null },
  { cle: 'c-40-encre', groupe: 'c', nom: '(c) calque à 40 % sur de l’encre', x: 460, y: 660, attendu: null },
  { cle: 'c-40-fond', groupe: 'c', nom: '(c) calque à 40 % sur le fond', x: 580, y: 660, attendu: null },
  { cle: 'c-40-ruban', groupe: 'c', nom: '(c) calque à 40 % : un ruban à joints, seul de sa tuile à profondeur', x: -61, y: 330, attendu: null },
  { cle: 'c-40-chevauche', groupe: 'c', nom: '(c) calque à 40 % : deux traits du calque qui se croisent', x: -30, y: 330, attendu: null, dette: 'A44-chevauchement' },
  { cle: 'c-ecrete-dans', groupe: 'c', nom: '(c) écrêté, dans sa base', x: 740, y: 660, attendu: C.orange },
  // Soldés par A44 (dettes « A32-c-ecretage » et « A32-c-alpha-lock » : 197 et 219 d'écart sur 13f0dec).
  { cle: 'c-ecrete-hors', groupe: 'c', nom: '(c) écrêté, HORS de sa base', x: 860, y: 660, attendu: 'fond' },
  { cle: 'c-verrou-dans', groupe: 'c', nom: '(c) Alpha Lock, dans l’encre du calque', x: 170, y: 790, attendu: 'trait' },
  { cle: 'c-verrou-hors', groupe: 'c', nom: '(c) Alpha Lock, HORS de l’encre du calque', x: 290, y: 790, attendu: 'fond' },
  { cle: 'c-groupe-a', groupe: 'c', nom: '(c) groupe masqué, membre A', x: 400, y: 790, attendu: 'fond' },
  { cle: 'c-groupe-b', groupe: 'c', nom: '(c) groupe masqué, membre B', x: 540, y: 790, attendu: 'fond' },
  { cle: 'c-flou-dans', groupe: 'c', nom: '(c) Flou 20, cœur de l’aplat', x: 700, y: 790, attendu: null },
  // 4 u EN DEÇÀ du bord droit (x = 790) : dans l'encre nette de la tuile, dans le
  // dégradé du flou de près (10 u AU-DELÀ du bord, l'écart n'est que de 2/255).
  { cle: 'c-flou-bord', groupe: 'c', nom: '(c) Flou 20, 4 u en deçà du bord', x: 786, y: 790, attendu: null, dette: 'A32-c-effets' },
  // (e) — A44
  { cle: 'e-g-dans', groupe: 'e', nom: '(e) écrêté sur base gommée, dans la base hors bande', x: 540, y: 440, attendu: C.orange },
  { cle: 'e-g-bande', sousBande: true, groupe: 'e', nom: '(e) écrêté sur base gommée, SOUS la bande : le fond', x: 590, y: 432, attendu: 'fond' },
  { cle: 'e-g-hors', groupe: 'e', nom: '(e) écrêté sur base gommée, hors de la base : le fond', x: 700, y: 440, attendu: 'fond' },
  { cle: 'e-g-base', groupe: 'e', nom: '(e) témoin : la base gommée seule', x: 650, y: 463, attendu: C.vert },
  { cle: 'e-d-1', groupe: 'e', nom: '(e) deux écrêtés : le 1er seul, dans la base', x: 560, y: 520, attendu: C.jaune },
  { cle: 'e-d-12', groupe: 'e', nom: '(e) deux écrêtés : le 2e sur le 1er, dans la base', x: 610, y: 520, attendu: C.magenta },
  { cle: 'e-d-2', groupe: 'e', nom: '(e) deux écrêtés : le 2e seul, dans la base', x: 680, y: 520, attendu: C.magenta },
  { cle: 'e-d-2-hors', groupe: 'e', nom: '(e) deux écrêtés : le 2e hors de la base : le fond', x: 760, y: 520, attendu: 'fond' },
  { cle: 'e-d-1-hors', groupe: 'e', nom: '(e) deux écrêtés : le 1er hors de la base : le fond', x: 498, y: 520, attendu: 'fond' },
  { cle: 'e-v-dans', groupe: 'e', nom: '(e) Alpha Lock après gomme : sur l’encre hors bande', x: 855, y: 500, attendu: { trait: 'verrousG' } },
  { cle: 'e-v-bande', sousBande: true, groupe: 'e', nom: '(e) Alpha Lock après gomme : SOUS la bande, plus d’encre : le fond', x: 895, y: 500, attendu: 'fond' },
  { cle: 'e-v-hors', groupe: 'e', nom: '(e) Alpha Lock après gomme : hors de l’encre : le fond', x: 995, y: 500, attendu: 'fond' },
  { cle: 'e-v-encre', groupe: 'e', nom: '(e) témoin : l’encre du calque verrouillé, hors trait', x: 855, y: 527, attendu: C.rouge },
  { cle: 'e-v-recouvre', groupe: 'e', nom: '(e) Alpha Lock : une encre PLUS RÉCENTE de son calque le recouvre (l’empilement tient)', x: 935, y: 500, attendu: C.turquoise },
  { cle: 'e-m', groupe: 'e', nom: '(e) écrêté MASQUÉ : sa base seule', x: 570, y: 585, attendu: C.vert },
  { cle: 'e-c', groupe: 'e', nom: '(e) écrêté sur base MASQUÉE : le fond (chaîne sans support)', x: 750, y: 585, attendu: 'fond' },
  { cle: 'e-e-dans', groupe: 'e', nom: '(e) Alpha Lock dans un écrêté : sur son encre, dans la base', x: 855, y: 260, attendu: { trait: 'verrousV' } },
  { cle: 'e-e-base', groupe: 'e', nom: '(e) Alpha Lock dans un écrêté : dans la base, hors de son encre : la base', x: 945, y: 260, attendu: C.vert },
  { cle: 'e-e-hors', groupe: 'e', nom: '(e) Alpha Lock dans un écrêté : sur son encre, hors de la base : le fond', x: 818, y: 260, attendu: 'fond' },
  { cle: 'e-e-rien', groupe: 'e', nom: '(e) Alpha Lock dans un écrêté : ni encre ni base : le fond', x: 990, y: 260, attendu: 'fond' },
  // La remise à zéro des bits : sans elle, la 2e plage lirait les marques de la 1re.
  { cle: 'e-raz-base', groupe: 'e', nom: '(e) deux chaînes : l’écrêté de la 2e ne lit pas la base de la 1re (bit de base remis à zéro)', x: 560, y: 360, attendu: C.vert },
  { cle: 'e-raz-base-1', groupe: 'e', nom: '(e) deux chaînes : l’écrêté de la 1re, sur sa base', x: 615, y: 360, attendu: C.orange },
  { cle: 'e-raz-base-2', groupe: 'e', nom: '(e) deux chaînes : l’écrêté de la 2e, sur sa base', x: 800, y: 360, attendu: C.magenta },
  { cle: 'e-raz-propre', groupe: 'e', nom: '(e) deux calques à Alpha Lock : le trait du 2e ne lit pas l’encre du 1er (bit propre remis à zéro)', x: 960, y: 525, attendu: C.rouge },
  { cle: 'e-raz-propre-2', groupe: 'e', nom: '(e) deux calques à Alpha Lock : le trait du 2e, sur son encre', x: 960, y: 590, attendu: { trait: 'verrous2' } },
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
    T.invalidate(0, 250, 250, 251, 251) // (0, 0) seule au niveau 0, à la racine (A99 a1 : `nd` d'abord)
    const normale = cuire()
    const faux = new R.state.defaultState.constructor()
    faux.depthMask = false
    if (m === 'pixi') R.state.set(faux)
    else {
      // SOUS le cache : le cache d'abord AMENÉ à « masque vrai » (un `State` par
      // défaut), puis le masque coupé en direct — sinon, un cache resté à « faux »
      // du dernier draw ferait rallumer le masque par le premier `set` d'un état
      // par défaut (le runner `prerender` de main.ts ou la garde), et la
      // contre-preuve ne pourrait pas tomber.
      R.state.set(new R.state.defaultState.constructor())
      R.gl.depthMask(false)
    }
    T.invalidate(0, 250, 250, 251, 251)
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

/**
 * LES DEUX MÉCANISMES D'A44 SABOTÉS, un à la fois, dans la page (contre-preuves du
 * build testé) — sans quoi rien ne prouverait que (e) les voit :
 *  - 'raz'   : les remises à zéro de bits retirées (`etat & 7`, le seul régime, cf.
 *              `ETAT_REGIME` de tiles.ts) : la 2e plage qui marque un bit lit alors
 *              les marques de la 1re (`e-raz-…` doivent tomber) ;
 *  - 'ordre' : les traits verrouillés posés AU PLUS PROCHE (`prof` = 1) : l'empilement
 *              ne tient plus que par l'ordre des passages, où ils viennent APRÈS
 *              l'encre de leur calque (`e-v-recouvre` doit tomber).
 * Les tuiles sont recuites sabotées et relevées LOIN, puis la cuisson est rendue.
 */
async function recuireSabote(page, sabotage, points) {
  // Un build sans stencil de tuile (d'avant A44) n'a rien à saboter.
  if (!(await page.evaluate(() => typeof window.__encre.tiles.poserStencil === 'function'))) return null
  await page.evaluate((sab) => {
    const T = window.__encre.tiles
    const orig = T.gommesEnTete
    T.gommesEnTete = function (job) {
      orig.call(this, job)
      if (!job.etat) return
      for (let i = 0; i < job.etat.length; i++) {
        if (sab === 'raz') job.etat[i] &= 7
        else if ((job.etat[i] & 7) === 4 || (job.etat[i] & 7) === 7) job.prof[i] = 1
      }
    }
    window.__rendreCuisson = () => {
      delete T.gommesEnTete
      T.clear()
    }
    T.clear()
  }, sabotage)
  await pose(page, 500, 500, 1)
  await page.waitForFunction(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete, null, { timeout: 90000 }).catch(() => {})
  await dodo(1200) // fondu d'apparition des tuiles : ms RÉELLES (leçon n°41)
  const loin = new Map()
  for (const p of points) loin.set(p.cle, await couleurEn(page, p.x, p.y))
  await page.evaluate(() => window.__rendreCuisson())
  return loin
}

/**
 * A44 (2e moitié) SABOTÉE dans la page (contre-preuves du build testé) :
 *  - `premelange` : l'ancien pré-mélange vers le papier, traits opaques, toute
 *    fusion en Normal — `c-40-encre` et `c-produit-encre` doivent tomber ;
 *  - `rubanSansProfondeur` : un translucide seul ne fait plus cuire sa tuile à
 *    profondeur — `c-40-ruban` doit tomber (ses joints mélangés deux fois).
 * Les tuiles sont recuites sabotées et relevées LOIN, puis la cuisson est rendue.
 */
async function recuireA44(page, sabotage, points) {
  if (!(await page.evaluate(() => typeof window.__encre.a44Sabotage === 'function'))) return null
  await page.evaluate((sab) => window.__encre.a44Sabotage({ [sab]: true }), sabotage)
  const loin = await releverLoin(page, points)
  await page.evaluate(() => window.__encre.a44Sabotage({}))
  return loin
}

/** LOIN seulement (tuiles déjà en cache ou recuites) : rend une Map par clef. */
async function releverLoin(page, points) {
  await pose(page, 500, 500, 1)
  await page.waitForFunction(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete, null, { timeout: 90000 }).catch(() => {})
  await dodo(1200) // fondu d'apparition des tuiles : ms RÉELLES (leçon n°41)
  const loin = new Map()
  for (const p of points) loin.set(p.cle, await couleurEn(page, p.x, p.y))
  return loin
}

/**
 * UN CALQUE VIDE GLISSÉ ENTRE LA BASE ET L'ÉCRÊTÉ de (c), par le vrai chemin (le
 * « + » du panneau : `onAdd`, au-dessus du calque ACTIF), puis ⌘Z (A44). La base de
 * l'écrêté devient le calque vide — de près l'écrêté disparaît — sans qu'aucun trait
 * bouge : aucune invalidation par bbox ne le voit, seule l'époque des chaînes
 * (`LayerStack.chainesEpoque`) fait recuire les tuiles. Relevé LOIN et PRÈS après
 * l'insertion, puis après ⌘Z. `figer` (contre-preuve, build à époque seulement) :
 * l'époque lue par les tuiles est figée dans la page — la vue lointaine doit alors
 * rester PÉRIMÉE (relevé LOIN seul, sur les tuiles d'avant l'insertion).
 */
async function insererEntreBaseEtEcrete(page, ids, figer = false) {
  const pts = [
    { cle: 'x-dans', x: 740, y: 660 },
    { cle: 'x-hors', x: 860, y: 660 },
  ]
  await exiger(page, 'calques.modifier', { id: ids.base, actif: true })
  if (figer) {
    await page.evaluate(() => {
      const T = window.__encre.tiles
      T.__chaines = T.layerInfo.chaines
      T.layerInfo.chaines = () => T.chainesVues
    })
  }
  const avant = await page.evaluate(() => window.__encre.stack.layers().length)
  const nouveau = await page.evaluate(() => {
    const E = window.__encre
    E.layerHooks.onAdd()
    return E.stack.activeId
  })
  const docInsere = await page.evaluate(([e, b, n]) => {
    const E = window.__encre
    const S = E.stack
    return {
      n: S.layers().length,
      base: S.clipBaseRec(e)?.id ?? null,
      vide: E.strokes.filter((s) => !s.deleted && s.layerId === n).length,
      entre: S.orderIndex(b) < S.orderIndex(n) && S.orderIndex(n) < S.orderIndex(e),
    }
  }, [ids.ecrete, ids.base, nouveau])
  const insere = figer ? { loin: await releverLoin(page, pts) } : await relever(page, pts)
  if (figer) {
    await page.evaluate(() => {
      const T = window.__encre.tiles
      T.layerInfo.chaines = T.__chaines
      delete T.__chaines
    })
  }
  await page.keyboard.press('Meta+z')
  await frame(page, 3)
  const docAnnule = await page.evaluate(([e, n]) => {
    const S = window.__encre.stack
    return { n: S.layers().length, base: S.clipBaseRec(e)?.id ?? null, parti: !S.has(n) }
  }, [ids.ecrete, nouveau])
  const annule = figer ? null : await relever(page, pts.slice(0, 1))
  return { avant, nouveau, docInsere, insere, docAnnule, annule }
}

/**
 * (f) LA FUSION PAR LE PANNEAU — aperçu au survol puis clic, puis un survol
 * abandonné (cf. l'en-tête). Le calque Produit est rendu au Produit à la fin (les
 * contre-preuves suivantes mesurent `c-produit-encre` contre le premier relevé).
 * `sabote` (contre-preuves, imitées dans la page) :
 *  - 'engagement' : la recuisson seulement « si la fusion change » (le premier jet
 *    de ce correctif) — l'aperçu a déjà écrit le mode, le clic ne recuit rien ;
 *  - 'apercu'     : les tuiles lisent le mode SURVOLÉ (`blendOf` = `rec.blend`) —
 *    une cuisson faite pendant le survol le garde après l'abandon.
 */
async function fusionParLePanneau(page, ids, sabote = null) {
  const pts = POINTS.filter((q) => q.cle === 'c-produit-encre')
  const H = (nom, ...a) => page.evaluate(([n, id, x]) => window.__encre.layerHooks[n](id, ...x), [nom, ids.produit, a])
  const fusion = () => page.evaluate((id) => window.__encre.stack.blendOf(id), ids.produit)
  // Les tuiles d'abord CUITES au mode de départ : sinon la cuisson à venir lirait le
  // mode final quoi qu'il arrive, et les contre-preuves ne pourraient pas tomber.
  if (sabote === 'apercu') await H('onBlend', 'multiply', 'screen')
  await releverLoin(page, pts)
  if (sabote !== null) {
    await page.evaluate((sab) => {
      const S = window.__encre.stack
      if (sab === 'engagement') {
        const f = S.surFusionChangee
        const oB = S.setBlend
        S.setBlend = function (id, b) {
          if (this.layers().find((l) => l.id === id)?.blend === b) this.surFusionChangee = null
          try { oB.call(this, id, b) } finally { this.surFusionChangee = f }
        }
      } else {
        S.blendOf = function (id) { return this.layers().find((l) => l.id === id)?.blend ?? 'normal' }
      }
      window.__rendreFusion = () => {
        delete S.setBlend
        delete S.blendOf
      }
    }, sabote)
  }
  const r = { engage: null, docEngage: null, couvApercu: null, abandon: null, docAbandon: null }
  if (sabote !== 'apercu') {
    // Écran survolé (l'aperçu ÉCRIT le mode) puis cliqué (engagé à valeur égale)
    await H('onBlendLive', 'screen')
    r.couvApercu = await page.evaluate(() => ({ couv: window.__encre.tiles.coverageComplete, n: window.__encre.tiles.tiles.size }))
    await H('onBlend', 'multiply', 'screen')
    r.engage = sabote === null ? await relever(page, pts) : { loin: await releverLoin(page, pts) }
    r.docEngage = await fusion()
  }
  if (sabote !== 'engagement') {
    // Ajout survolé ; une cuisson PENDANT le survol (n'importe quelle invalidation y
    // mène — ici toutes les tuiles) ; puis le survol abandonné, retour à Écran
    await H('onBlendLive', 'add')
    r.docApercu = await fusion()
    await page.evaluate(() => window.__encre.tiles.clear())
    await releverLoin(page, pts)
    await H('onBlendLive', 'screen')
    r.abandon = sabote === null ? await relever(page, pts) : { loin: await releverLoin(page, pts) }
    r.docAbandon = await fusion()
  }
  if (sabote !== null) await page.evaluate(() => window.__rendreFusion())
  await H('onBlend', 'screen', 'multiply')
  return r
}

/** Points de (a) et (b) dans la tuile (0, 0) du niveau 0 (monde [0, 512[²). */
const POINTS_00 = () => POINTS.filter((q) => (q.groupe === 'a' || q.groupe === 'b') && q.x < 512 && q.y < 512)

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
    // SOLO sur un calque ÉCRÊTÉ (A44) : il se montre BRUT, de près (`compose` : pas
    // d'écrêtage sous Solo) comme loin (`clipBaseOf` : −1 sous Solo).
    await page.evaluate((id) => window.__encre.layerHooks.onSolo(id), sc.ids.ecrete)
    const soloEcrete = await relever(page, [
      { cle: 's-ecrete-dans', x: 740, y: 660 },
      { cle: 's-ecrete-hors', x: 860, y: 660 },
    ])
    await page.evaluate((id) => window.__encre.layerHooks.onSolo(id), sc.ids.ecrete)
    // Un calque vide glissé entre la base et l'écrêté, puis ⌘Z — et, sur un build à
    // époque des chaînes, la même chose l'époque figée (contre-preuve).
    const insertion = await insererEntreBaseEtEcrete(page, sc.ids)
    const aEpoque = await page.evaluate(() => typeof window.__encre.tiles.layerInfo.chaines === 'function')
    const insertionFigee = profondeur && aEpoque ? await insererEntreBaseEtEcrete(page, sc.ids, true) : null
    // (f) : la fusion par le panneau — sur le build testé (le témoin ne cuit pas la fusion)
    const aFusion = await page.evaluate(() => typeof window.__encre.stack.blendOf === 'function')
    const fusionPanneau = profondeur && aFusion ? await fusionParLePanneau(page, sc.ids) : null
    const fusionPanneauSabote = profondeur && aFusion
      ? { engagement: await fusionParLePanneau(page, sc.ids, 'engagement'), apercu: await fusionParLePanneau(page, sc.ids, 'apercu') }
      : null
    const sabotages = profondeur
      ? {
          raz: await recuireSabote(page, 'raz', POINTS.filter((q) => q.cle.startsWith('e-raz-'))),
          ordre: await recuireSabote(page, 'ordre', POINTS.filter((q) => q.cle === 'e-v-recouvre')),
          premelange: await recuireA44(page, 'premelange', POINTS.filter((q) => q.cle === 'c-40-encre' || q.cle === 'c-produit-encre')),
          ruban: await recuireA44(page, 'rubanSansProfondeur', POINTS.filter((q) => q.cle === 'c-40-ruban')),
        }
      : null
    // En DERNIER : le sabotage 'gl' laisse le cache d'état de Pixi faux.
    const masqueFaux = profondeur
      ? { pixi: await recuireSousMasqueFaux(page, 'pixi', POINTS_00()), gl: await recuireSousMasqueFaux(page, 'gl', POINTS_00()) }
      : null
    if (s.erreurs.length > 0) j.note(`${etiquette} : erreurs de page ${s.erreurs.slice(0, 3).join(' | ')}`)
    return { ...sc, ...r, solo, soloEcrete, insertion, insertionFigee, fusionPanneau, fusionPanneauSabote, sabotages, masqueFaux, erreurs: s.erreurs.length }
  } finally {
    await Promise.race([s.fermer().catch(() => {}), dodo(15000)])
  }
}

/** La couleur qu'impose la scène à un point (référence PRÈS). */
function attenduDe(p, t) {
  if (p.attendu === null) return null
  if (p.attendu === 'fond') return [(t.doc.fondTuiles >> 16) & 255, (t.doc.fondTuiles >> 8) & 255, t.doc.fondTuiles & 255]
  if (p.attendu === 'trait') return t.doc.verrous.length > 0 ? rgbDe(t.doc.verrous[0].couleur) : null
  if (typeof p.attendu === 'object') return t.doc[p.attendu.trait].length > 0 ? rgbDe(t.doc[p.attendu.trait][0].couleur) : null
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
  const ru = d.ruban
  j.cas('prémisse · (c) dans Quarante, hors de x ≥ 0 : le RUBAN (≥ 8 points, à joints) et la CROIX (verticale), qui couvrent y = 330', '2 traits : le ruban (≥ 8 points, > 60 u de large), la croix (verticale), x1 < 0, y0 < 324, y1 > 336',
    JSON.stringify(ru), ru.length === 2 && ru.some((r) => r.points >= 8 && r.x1 - r.x0 > 60) && ru.some((r) => r.x1 - r.x0 < 30 && r.y1 - r.y0 > 40) && ru.every((r) => r.x1 < 0 && r.y0 < 324 && r.y1 > 336))
  j.cas('prémisse · (c) de près, le ruban à 40 % a la couleur de l’aplat à 40 % sur le fond (les chunks ne mélangent pas deux fois ses joints)', txt(t.pres.get('c-40-fond')),
    txt(t.pres.get('c-40-ruban')), ecartMax(t.pres.get('c-40-ruban'), t.pres.get('c-40-fond')) <= TOL)
  j.cas('prémisse · (c) de près, la croix sur le ruban dans le même calque à 40 % : la même couleur (le calque est aplati avant son opacité)', txt(t.pres.get('c-40-fond')),
    txt(t.pres.get('c-40-chevauche')), ecartMax(t.pres.get('c-40-chevauche'), t.pres.get('c-40-fond')) <= TOL)
  // (e) — A44
  const bg = d.bandesBaseG
  j.cas('prémisse · (e) UNE bande dans Base gommée, qui couvre (590, 432), ni x = 540 ni x = 650, et s’arrête dans l’aplat (morsure partielle) ; l’aplat reste UN trait', '1 bande, x0 ∈ ]543, 587[, x1 ∈ ]593, 647[, y0 < 429, y1 ∈ ]435, 470[ · 1 trait d’encre',
    JSON.stringify({ bg, encre: d.encreBaseG }), bg.length === 1 && bg[0].x0 > 543 && bg[0].x0 < 587 && bg[0].x1 > 593 && bg[0].x1 < 647 && bg[0].y0 < 429 && bg[0].y1 > 435 && bg[0].y1 < 470 && d.encreBaseG === 1)
  const bvg = d.bandesVerrouG
  const vg = d.verrousG
  j.cas('prémisse · (e) UNE bande dans Verrou gommé, qui couvre (895, 500), pas x = 855, et s’arrête dans l’aplat ; l’aplat reste UN trait (+ l’encre turquoise)', '1 bande, x0 ∈ ]858, 892[, x1 > 898, y0 < 497, y1 ∈ ]503, 535[ · 2 traits d’encre',
    JSON.stringify({ bvg, encre: d.encreVerrouG }), bvg.length === 1 && bvg[0].x0 > 858 && bvg[0].x0 < 892 && bvg[0].x1 > 898 && bvg[0].y0 < 497 && bvg[0].y1 > 503 && bvg[0].y1 < 535 && d.encreVerrouG === 2)
  j.cas('prémisse · (e) UN trait sous Alpha Lock dans Verrou gommé, PLUS RÉCENT que sa bande, de x < 852 à x > 998 sur y = 500, sans toucher y = 524', '1 trait alphaLocked, order > bande',
    JSON.stringify({ vg, bande: d.ordreBandesVerrouG }), vg.length === 1 && d.ordreBandesVerrouG.length === 1 && vg[0].order > d.ordreBandesVerrouG[0] &&
    vg[0].x0 < 852 && vg[0].x1 > 998 && vg[0].y0 < 497 && vg[0].y1 > 503 && vg[0].y1 < 524)
  const rv = d.recouvreVerrouG
  j.cas('prémisse · (e) UNE encre turquoise NON verrouillée dans Verrou gommé, PLUS RÉCENTE que le trait verrouillé', '1 trait, non verrouillé, order > verrouillé',
    JSON.stringify(rv), rv.length === 1 && rv[0].verrouille === false && vg.length === 1 && rv[0].order > vg[0].order)
  const vv = d.verrousV
  j.cas('prémisse · (e) UN trait sous Alpha Lock dans « Écrêté verrouillé », de x < 815 à x > 993 sur y = 260', '1 trait alphaLocked',
    JSON.stringify(vv), vv.length === 1 && vv[0].x0 < 815 && vv[0].x1 > 993 && vv[0].y0 < 257 && vv[0].y1 > 263)
  const v2 = d.verrous2
  j.cas('prémisse · (e) UN trait sous Alpha Lock dans le second calque verrouillé, de y < 522 à y > 593 sur x = 960', '1 trait alphaLocked',
    JSON.stringify(v2), v2.length === 1 && v2[0].x0 < 957 && v2[0].x1 > 963 && v2[0].y0 < 522 && v2[0].y1 > 593)
  j.cas('prémisse · (e) huit écrêtés EFFECTIFS sur les bases voulues ; « Écrêté masqué » et « Base masquée » masqués', '8 × écrêté, bases = voulues, 2 masqués',
    JSON.stringify({ e: d.ecretesE, lues: d.basesLues, voulues: d.basesE, m: d.masquesE }),
    d.ecretesE.every((x) => x === true) && d.basesLues.every((b, i) => b === d.basesE[i]) && d.masquesE.ecreteM && d.masquesE.baseCachee)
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

  // ─── (a) et (b) : LA GOMME ET LE CALQUE MASQUÉ ; (e) : L'ÉCRÊTAGE ET L'ALPHA LOCK (A44) ───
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
  const se = t.soloEcrete
  j.cas('prémisse · SOLO sur l’écrêté : ×1 en champ lointain couvert, ×3 en chunks, et de près il se montre BRUT (orange dans et hors de sa base)', 'farMode, couverture, 0 point loin, 2 × orange',
    `${JSON.stringify(se.etatFar)} · ${se.farPres} · ${txt(se.pres.get('s-ecrete-dans'))} ${txt(se.pres.get('s-ecrete-hors'))}`,
    se.okFar && se.etatFar.couv && se.farPres === 0 && ecartMax(se.pres.get('s-ecrete-dans'), rgbDe(C.orange)) <= TOL && ecartMax(se.pres.get('s-ecrete-hors'), rgbDe(C.orange)) <= TOL)
  for (const [cle, nom] of [['s-ecrete-dans', 'dans sa base'], ['s-ecrete-hors', 'HORS de sa base : brut, donc orange']]) {
    const lo = se.loin.get(cle)
    const pr = se.pres.get(cle)
    j.cas(`(e) Solo sur l’écrêté — ${nom} : LOIN = PRÈS`, `tuiles ${txt(pr)} (±${TOL})`, `tuiles ${txt(lo)} · chunks ${txt(pr)}`, ecartMax(lo, pr) <= TOL)
  }

  // ─── LA PROFONDEUR REPART VIERGE À CHAQUE TUILE, même sous un masque faux ───
  const ecartsMasque = (mf) => POINTS_00().filter((p) => ecartMax(mf.loin.get(p.cle), t.loin.get(p.cle)) > TOL)
  const mp = t.masqueFaux.pixi
  const mg = t.masqueFaux.gl
  if (mp === null || mg === null) {
    j.nonJoue('(a)(b) · tuile à gomme recuite après un draw à depthMask faux', 'build sans cuisson à profondeur (témoin d’avant A32) : rien à garder')
  } else {
    const fp = ecartsMasque(mp)
    // `> 0` : la tuile a VRAIMENT été recuite. Avant A44 2e moitié, l'appel à
    // `invalidate` n'avait pas suivi sa signature (A99 a1 : `nd` d'abord) — rien
    // n'était invalidé, les deux « cuissons » finissaient en 0 tour, et la
    // contre-preuve 'gl' passait sans rien mesurer.
    j.cas('prémisse · tuile (0, 0) recuite deux fois, pilotée, sans autre draw entre le masque faux et son clear', 'tuile présente, cuissons faites (> 0 tour) et finies',
      JSON.stringify({ pixi: mp.n, gl: mg.n }), [mp.n, mg.n].every((n) => n.tuile && n.normale > 0 && n.normale < 5000 && n.sabotee > 0 && n.sabotee < 5000))
    j.cas('(a)(b) · tuile à gomme recuite après un draw à depthMask faux (état Pixi) : identique à la première cuisson', `0 écart sur ${POINTS_00().length} points`,
      fp.length === 0 ? `${POINTS_00().length}/${POINTS_00().length}` : fp.map((p) => `${p.cle} ${txt(mp.loin.get(p.cle))} ≠ ${txt(t.loin.get(p.cle))}`).join(' ; '), fp.length === 0)
    const fg = ecartsMasque(mg)
    j.cas('contre-preuve · le relevé ne voit pas une profondeur restée sale (masque faux SOUS le cache de Pixi)', '0 écart',
      `${fg.length} écart(s) : ${fg.map((p) => `${p.cle} ${txt(mg.loin.get(p.cle))}`).join(' ; ')}`, fg.length === 0, { contrePreuve: true })
  }

  // ─── A44 : UN CALQUE VIDE ENTRE LA BASE ET L'ÉCRÊTÉ, puis ⌘Z ───
  const ins = t.insertion
  j.cas('prémisse · (e) « + » sur la base : un calque VIDE naît entre la base et l’écrêté, qui devient la nouvelle base', '1 calque de plus, entre les deux, 0 trait, base = le nouveau',
    JSON.stringify({ avant: ins.avant, ...ins.docInsere, nouveau: ins.nouveau }),
    ins.docInsere.n === ins.avant + 1 && ins.docInsere.entre && ins.docInsere.vide === 0 && ins.docInsere.base === ins.nouveau)
  const fondRgb = [(d.fondTuiles >> 16) & 255, (d.fondTuiles >> 8) & 255, d.fondTuiles & 255]
  j.cas('prémisse · (e) calque vide inséré : de près l’écrêté disparaît (sa base est vide) — la base seule, puis le fond',
    `${txt(rgbDe(C.vert))} · ${txt(fondRgb)}`, `${txt(ins.insere.pres.get('x-dans'))} · ${txt(ins.insere.pres.get('x-hors'))}`,
    ecartMax(ins.insere.pres.get('x-dans'), rgbDe(C.vert)) <= TOL && ecartMax(ins.insere.pres.get('x-hors'), fondRgb) <= TOL)
  for (const [cle, nom] of [['x-dans', 'dans l’ancienne base'], ['x-hors', 'hors de l’ancienne base']]) {
    const lo = ins.insere.loin.get(cle)
    const pr = ins.insere.pres.get(cle)
    j.cas(`(e) calque vide glissé entre la base et l’écrêté — ${nom} : LOIN = PRÈS`, `tuiles ${txt(pr)} (±${TOL})`, `tuiles ${txt(lo)} · chunks ${txt(pr)}`, ecartMax(lo, pr) <= TOL)
  }
  j.cas('prémisse · (e) ⌘Z retire le calque vide : l’écrêté retrouve sa base, et de près il revient', `parti, base = « Base écrêtage », ${txt(rgbDe(C.orange))}`,
    `${JSON.stringify(ins.docAnnule)} · ${txt(ins.annule.pres.get('x-dans'))}`,
    ins.docAnnule.parti && ins.docAnnule.n === ins.avant && ins.docAnnule.base === t.ids.base && ecartMax(ins.annule.pres.get('x-dans'), rgbDe(C.orange)) <= TOL)
  {
    const lo = ins.annule.loin.get('x-dans')
    const pr = ins.annule.pres.get('x-dans')
    j.cas('(e) … puis ⌘Z — l’écrêté sur sa base : LOIN = PRÈS', `tuiles ${txt(pr)} (±${TOL})`, `tuiles ${txt(lo)} · chunks ${txt(pr)}`, ecartMax(lo, pr) <= TOL)
  }
  if (t.insertionFigee === null) {
    j.nonJoue('contre-preuve · époque des chaînes FIGÉE : la vue lointaine suit quand même le calque inséré', 'build sans époque des chaînes (d’avant A44)')
  } else {
    const f = t.insertionFigee
    const lo = f.insere.loin.get('x-dans')
    const pr = ins.insere.pres.get('x-dans')
    j.cas('contre-preuve · époque des chaînes FIGÉE : la vue lointaine suit quand même le calque inséré', `tuiles ${txt(pr)} (±${TOL})`,
      `tuiles ${txt(lo)} · vérité ${txt(pr)} · base lue ${f.docInsere.base === f.nouveau ? 'le calque vide' : f.docInsere.base} · ⌘Z ${f.docAnnule.parti ? 'fait' : 'RATÉ'}`,
      ecartMax(lo, pr) <= TOL, { contrePreuve: true })
  }

  // ─── A44 2e moitié : (f) LA FUSION PAR LE PANNEAU ───
  if (t.fusionPanneau === null) {
    j.nonJoue('(f) fusion par le panneau (aperçu puis clic, puis survol abandonné)', 'build sans fusion cuite (d’avant A44 2e moitié)')
  } else {
    const fp = t.fusionPanneau
    const prE = fp.engage.pres.get('c-produit-encre')
    j.cas('prémisse · (f) Écran engagé au document ; de près il diffère du Produit (sinon le cas ne prouverait rien)', `screen · ≠ ${txt(t.pres.get('c-produit-encre'))}`,
      `${fp.docEngage} · ${txt(prE)} · far ${fp.engage.etatFar.far} · près en chunks ${fp.engage.farPres === 0}`,
      fp.docEngage === 'screen' && ecartMax(prE, t.pres.get('c-produit-encre')) > 20 && fp.engage.okFar && fp.engage.farPres === 0)
    j.cas('(f) l’aperçu au survol ne vide pas le champ lointain (pas de clignotement en papier)', 'couverture gardée, tuiles en place',
      JSON.stringify(fp.couvApercu), fp.couvApercu.couv === true && fp.couvApercu.n > 0)
    j.cas('(f) Écran survolé puis cliqué au panneau — sur de l’encre : LOIN = PRÈS', `tuiles ${txt(prE)} (±${TOL})`,
      `tuiles ${txt(fp.engage.loin.get('c-produit-encre'))} · chunks ${txt(prE)}`, ecartMax(fp.engage.loin.get('c-produit-encre'), prE) <= TOL)
    const prA = fp.abandon.pres.get('c-produit-encre')
    j.cas('prémisse · (f) pendant le survol d’Ajout, les tuiles lisent le mode ENGAGÉ ; abandonné, le document est revenu à Écran', 'survol screen · abandon screen',
      `survol ${fp.docApercu} · abandon ${fp.docAbandon} · far ${fp.abandon.etatFar.far}`, fp.docApercu === 'screen' && fp.docAbandon === 'screen' && fp.abandon.okFar && fp.abandon.farPres === 0)
    j.cas('(f) Ajout survolé (une cuisson faite pendant le survol) puis abandonné — sur de l’encre : LOIN = PRÈS', `tuiles ${txt(prA)} (±${TOL})`,
      `tuiles ${txt(fp.abandon.loin.get('c-produit-encre'))} · chunks ${txt(prA)}`, ecartMax(fp.abandon.loin.get('c-produit-encre'), prA) <= TOL)
    const se = t.fusionPanneauSabote.engagement
    j.cas('contre-preuve · recuisson seulement « si la fusion change » : la vue lointaine suit quand même le clic sur Écran', `tuiles ${txt(prE)} (±${TOL})`,
      `tuiles ${txt(se.engage.loin.get('c-produit-encre'))} · vérité ${txt(prE)} · document ${se.docEngage}`,
      ecartMax(se.engage.loin.get('c-produit-encre'), prE) <= TOL, { contrePreuve: true })
    const sa = t.fusionPanneauSabote.apercu
    j.cas('contre-preuve · tuiles qui lisent le mode SURVOLÉ : après l’abandon, la vue lointaine est quand même à Écran', `tuiles ${txt(prA)} (±${TOL})`,
      `tuiles ${txt(sa.abandon.loin.get('c-produit-encre'))} · vérité ${txt(prA)} · document ${sa.docAbandon}`,
      ecartMax(sa.abandon.loin.get('c-produit-encre'), prA) <= TOL, { contrePreuve: true })
  }

  // ─── A44 : chaque mécanisme saboté doit se voir ───
  if (t.sabotages === null || t.sabotages.raz === null) {
    j.nonJoue('contre-preuve · A44 sabotée (remise à zéro, ordre des verrouillés)', 'build sans stencil de tuile (d’avant A44) : rien à saboter')
  } else {
    const faux = (loin, cles) => cles.filter((c) => ecartMax(loin.get(c), t.pres.get(c)) > TOL)
    const fr = faux(t.sabotages.raz, ['e-raz-base', 'e-raz-base-1', 'e-raz-base-2', 'e-raz-propre', 'e-raz-propre-2'])
    j.cas('contre-preuve · sans REMISE À ZÉRO des bits, la 2e plage qui marque ne lit pas les marques de la 1re', '0 écart',
      `${fr.length} écart(s) : ${fr.map((c) => `${c} ${txt(t.sabotages.raz.get(c))}`).join(' ; ')}`, fr.length === 0, { contrePreuve: true })
    const fo = faux(t.sabotages.ordre, ['e-v-recouvre'])
    j.cas('contre-preuve · traits verrouillés AU PLUS PROCHE : l’encre plus récente de leur calque reste dessus', '0 écart',
      `${fo.length} écart(s) : ${fo.map((c) => `${c} ${txt(t.sabotages.ordre.get(c))}`).join(' ; ')}`, fo.length === 0, { contrePreuve: true })
  }
  if (t.sabotages === null || t.sabotages.premelange === null) {
    j.nonJoue('contre-preuve · A44 2e moitié sabotée (pré-mélange, ruban sans profondeur)', 'build sans `a44Sabotage` (d’avant A44 2e moitié) : rien à saboter')
  } else {
    const faux = (loin, cles) => cles.filter((c) => ecartMax(loin.get(c), t.pres.get(c)) > TOL)
    // TOUTES deux doivent tomber : le pré-mélange effaçait l'encre sous l'opacité ET sous le Produit.
    const fp = faux(t.sabotages.premelange, ['c-40-encre', 'c-produit-encre'])
    j.cas('contre-preuve · l’ancien PRÉ-MÉLANGE vers le papier : l’opacité et le Produit sur de l’encre restent justes', '2 écarts sur 2 attendus pour qu’elle tombe',
      `${fp.length} écart(s) : ${fp.map((c) => `${c} ${txt(t.sabotages.premelange.get(c))} ≠ ${txt(t.pres.get(c))}`).join(' ; ')}`, fp.length < 2, { contrePreuve: true })
    const fu = faux(t.sabotages.ruban, ['c-40-ruban'])
    j.cas('contre-preuve · le ruban translucide cuit SANS profondeur : ses joints restent justes', '0 écart',
      `${fu.length} écart(s) : ${fu.map((c) => `${c} ${txt(t.sabotages.ruban.get(c))} ≠ ${txt(t.pres.get(c))}`).join(' ; ')}`, fu.length === 0, { contrePreuve: true })
  }

  // ─── CONTRE-PREUVES ───
  const r1 = t.loin.get('a-t-bas')
  const r2 = t.loin.get('a-t-milieu')
  j.cas('contre-preuve · le relevé confond l’aplat rouge et l’aplat bleu', `${txt(r1)} ≡ ${txt(r2)}`, `${txt(r1)} vs ${txt(r2)}`, ecartMax(r1, r2) <= TOL, { contrePreuve: true })
  if (TEMOIN === null) {
    j.nonJoue('contre-preuve · le témoin (build sans le correctif) passe tout ce qui n’est pas en dette', 'ENCRE_URL_TEMOIN absent — servir le build SANS le correctif et passer son URL')
  } else {
    const w = await jouerScene(TEMOIN, j, 'témoin')
    // Tout ce que le build testé doit tenir hors dette. Un témoin d'avant A32 tombe sur
    // (a)/(b), un témoin d'avant A44 (13f0dec) sur (e) et l'écrêtage / l'Alpha Lock de
    // (c), un témoin d'avant A44 2e moitié (ddad433) sur l'opacité et le Produit sur de
    // l'encre. Sous legacy=1, les points SOUS une bande n'ont
    // pas de référence de près (cf. `LEGACY`) : le témoin se juge sur les autres.
    const faux = POINTS.filter((q) => !q.dette)
      .filter((q) => !(LEGACY && q.sousBande))
      .filter((p) => ecartMax(w.loin.get(p.cle), w.pres.get(p.cle)) > TOL)
    j.note(`témoin : ${faux.map((p) => `${p.cle} tuiles ${txt(w.loin.get(p.cle))} ≠ chunks ${txt(w.pres.get(p.cle))}`).join(' ; ') || 'aucun écart'}`)
    j.cas('contre-preuve · le témoin (build sans le correctif) passe tout ce qui n’est pas en dette', '0 écart',
      `${faux.length} écart(s) : ${faux.map((p) => p.cle).join(', ')}`, w.okFar && faux.length === 0, { contrePreuve: true })
  }
})
