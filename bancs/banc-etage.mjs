/**
 * BANC DE L'ÉTAGE DE CAMÉRA (phase 2, T1) — LA BASCULE EST INVISIBLE.
 *
 * ═══ CE QU'IL DOIT PROUVER, ET DANS QUEL ORDRE ═══
 *
 * 1. **LE NEUTRE** : au zoom ORDINAIRE, la caméra composée rend EXACTEMENT ce
 *    que rendait la caméra d'avant — même image au pixel, mêmes `x/y/zoom` au
 *    bit, dans les QUATRE régimes de rendu (direct, composite, legacy, farMode).
 *    C'est la promesse de la tranche : personne ne doit rien voir tant qu'il ne
 *    plonge pas.
 * 2. **LA BASCULE A LIEU**, et au bon endroit : elle descend quand le zoom
 *    local sort de la bande par le haut, elle remonte quand il en sort par le
 *    bas — et **rien d'autre que la caméra ne peut la déclencher**.
 * 3. **L'HYSTÉRÉSIS TIENT** : aucune séquence de molette ne peut la faire
 *    osciller. C'est la classe n°33, et elle se mesure en CRANS, pas en foi.
 * 4. **LA PROFONDEUR SE LIT** : `profondeur()` rend un exposant qui se compose,
 *    et le HUD l'affiche sans jamais fabriquer un `10^N`.
 *
 * ═══ L'INSTRUMENT, ET POURQUOI C'EST L'EXPORT ═══
 *
 * L'image se relève par `exporter({cadre:'vue'})`, jamais par `extract.pixels`
 * sur le stage : l'écran porte l'INTERFACE — l'anneau du curseur de gomme m'a
 * fait accuser à tort un correctif pendant la campagne précédente, et la leçon
 * a coûté trois sondes. L'export ne rend que le DOCUMENT.
 *
 * ⚠️ ET LE NEUTRE SE MESURE CONTRE UN TÉMOIN, PAS CONTRE UNE ATTENTE. Un banc
 * qui n'affirmerait « rien n'a bougé » que sur le build modifié ne pourrait pas
 * distinguer « identique » de « cassé des deux côtés ».
 *
 * COMMENT ON LE JOUE, dans l'ordre :
 *
 *   1. sur le build NU (la base de la tranche, sans le patch) :
 *        npm run banc:capture-etage        → écrit bancs/ligne-de-base-etage.json
 *   2. sur le build PATCHÉ :
 *        npm run banc:etage                → relit ce fichier et le diffe
 *
 * Le même code (`releverLes4`) relève les deux côtés ; le § 2 compare champ par
 * champ (empreintes d'image, comptes de pixels, six champs de caméra en
 * hexadécimal IEEE, états de régime) et n'admet qu'un seul écart : `node`, qui
 * n'existe pas avant la tranche. Une prémisse refuse un témoin manquant, relevé
 * sur un autre commit, ou relevé sur un arbre MODIFIÉ.
 */

import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { recharger, choisirOutil, reglerTaille, verrouEpaisseur, obstacle } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/**
 * LA LIGNE DE BASE — le TÉMOIN, écrit sur disque par `npm run banc:capture-etage`
 * joué sur le build NU, et relu par le § 2 de ce banc.
 *
 * ⚠️ Sans fichier relu, « le neutre tient » ne serait qu'une prose : c'est la
 * promesse unique de la tranche à Reda (personne ne voit rien tant qu'il ne
 * plonge pas), et elle ne se prouve QUE contre un témoin. Une assertion du
 * genre « node vaut 0 aux zooms ordinaires » est une tautologie sur le
 * mécanisme d'étage — elle resterait verte sur une composition qui arrondit.
 */
const FICHIER_BASE = new URL('./ligne-de-base-etage.json', import.meta.url).pathname
/** Le commit sur lequel la ligne de base DOIT avoir été relevée (la base de la
 * tranche). Annoncé ici, vérifié par une prémisse qui crie — une base relevée
 * sur l'arbre PATCHÉ comparerait le build à lui-même et serait verte à tort. */
const BASE_ATTENDUE = '78dfc74'

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance. */
const SEMIS = '?seed=1'
/** La planche DENSE : c'est elle, et elle seule, qui allume `farMode`. */
const SEMIS_DENSE = '?seed=8000'
const W = 1200
const H = 800
const CX = 600
const CY = 400
/** La fenêtre de relevé, au centre — hors barre haute, hors sidebar. */
const FEN = [CX - 150, CY - 120, CX + 150, CY + 120]
/** Tolérance de couleur du relevé, en niveaux par canal. */
const TOL = 40

/**
 * LES ZOOMS ORDINAIRES BALAYÉS POUR LE NEUTRE.
 *
 * Ils restent TOUS dans la bande stable `[2⁻⁴, 2³²)` du zoom local, donc aucune
 * bascule ne doit avoir lieu : c'est le domaine où l'utilisateur travaille, et
 * celui où la tranche promet de ne rien changer. Les bornes sont prises à
 * distance des seuils — un neutre qui frôlerait la bascule mesurerait le seuil,
 * pas le neutre.
 */
const ZOOMS_ORDINAIRES = [0.25, 0.5, 1, 2, 4]

/**
 * ⚠️ POURQUOI LA LISTE S'ARRÊTE À 8, ET PAS À 1024.
 *
 * L'empreinte d'image ne discrimine que si la fenêtre voit un BORD. Mesuré à la
 * capture de référence : **dès `z8` la fenêtre rend `72541 px`, c'est-à-dire
 * ses 301 × 241 pixels — elle est ENTIÈREMENT dans l'encre**, et `z64` comme
 * `z1024` rendent alors la même empreinte `5b9bdcfb`. Une fenêtre saturée ne
 * peut plus rien dire : à `z4` on est encore à 65 % de remplissage, et c'est la
 * dernière valeur qui discrimine.
 * C'est la classe de défaut qu'une garde adverse a trouvée dans mon banc de la
 * gomme il y a quelques heures ; je ne la refais pas.
 *
 * Le zoom PROFOND est donc couvert par l'autre instrument — les bits de la
 * caméra (`ZOOMS_BITS`), qui ne saturent jamais.
 */

/**
 * Les zooms où l'on compare les BITS de la caméra. Ils vont bien plus haut :
 * ce relevé-là ne dépend d'aucune fenêtre, donc rien ne le sature.
 */
const ZOOMS_BITS = [0.25, 1, 4, 8, 64, 1024, 65536, 1e9]

/**
 * ⚠️ `farMode` A SES PROPRES ZOOMS, et c'est une correction de méthode.
 *
 * Il s'allume quand l'index rend plus d'items que le moteur n'en monte
 * (`index.count(vue) > MAX_MOUNTED`), donc **au DÉZOOM seulement**. Ma première
 * version vérifiait la prémisse une fois, à `z = 0,05`, puis balayait de 0,25 à
 * 8 — où le régime était déjà retombé. Le banc annonçait « farMode » et
 * mesurait le chemin ordinaire. Chaque régime balaie donc SES zooms, et la
 * prémisse est relue **à chacun d'eux**.
 */
const ZOOMS_FAR = [0.02, 0.05]
/** Les zooms PROFONDS de la sonde d'image : 10⁹ est le dernier palier sous 2³²
 * (pas de bascule), 5·10⁹ et 5·10¹⁰ sont au-delà (bascule certaine). Trois
 * paliers plutôt qu'un : si l'encre disparaît, on veut savoir SI c'est à la
 * bascule qu'elle disparaît. */
const ZOOMS_PROFONDS = [1e9, 5e9, 5e10]

/** ⚠️ Et la borne HAUTE de cette liste est MESURÉE, pas choisie : à `z = 0,1`
 * la planche `?seed=8000` rend déjà `farMode: false` (relevé à la capture de
 * référence). Un balayage qui l'y aurait inclus aurait mesuré le chemin
 * ordinaire sous le nom du champ lointain. */

/**
 * LE FACTEUR D'HYSTÉRÉSIS ATTENDU, en CRANS de molette (×1,3 par cran).
 *
 * La conception (§6.3) l'annonce : après une bascule, le retour exige **≥ 11
 * crans consécutifs dans le même sens**. C'est un ordre de grandeur au-dessus
 * du bruit d'un geste. Le banc vérifie le CHIFFRE, pas l'intention.
 */
const CRANS_MIN = 11

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** L'empreinte de l'image du DOCUMENT — par l'export, jamais par l'écran. */
const empreinteImage = (page, hex) =>
  page.evaluate(
    async ([f, h, tol]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return { erreur: `export refusé : ${b.refus}` }
      const v = parseInt(h.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const plein = (p) =>
        p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol
      let n = 0
      let sig = 2166136261
      for (let y = f[1]; y <= f[3]; y++) {
        for (let x = f[0]; x <= f[2]; x++) {
          if (plein(E.exportPixel(x, y))) {
            n++
            sig ^= x
            sig = Math.imul(sig, 16777619)
            sig ^= y
            sig = Math.imul(sig, 16777619)
          }
        }
      }
      return { n, sig: (sig >>> 0).toString(16) }
    },
    [FEN, hex, TOL],
  )

/**
 * L'ÉTAT DE LA CAMÉRA, AU BIT — les trois nombres exposés, en hexadécimal IEEE.
 *
 * ⚠️ PAS en décimal : `toFixed` masquerait exactement les derniers bits que
 * cette tranche pourrait faire bouger. On lit les octets.
 */
const camAuBit = (page) =>
  page.evaluate(() => {
    const c = window.__encre.camera
    const bits = (v) => {
      const b = new DataView(new ArrayBuffer(8))
      b.setFloat64(0, v)
      return b.getBigUint64(0).toString(16).padStart(16, '0')
    }
    return {
      x: bits(c.x),
      y: bits(c.y),
      zoom: bits(c.zoom),
      tx: bits(c.tx),
      ty: bits(c.ty),
      tzoom: bits(c.tzoom),
      // `node` n'existe pas avant la tranche : son absence est une MESURE, et
      // elle se nomme (le banc doit pouvoir se jouer sur le build d'avant).
      node: c.node === undefined ? 'absent' : c.node,
    }
  })

/** La profondeur composée, TOLÉRANTE À SON ABSENCE. */
const profondeur = (page) =>
  page.evaluate(() =>
    typeof window.__encre.camera.profondeur === 'function'
      ? window.__encre.camera.profondeur()
      : { sondeAbsente: true },
  )

const dodo = async (page, ms = 500) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** Pose le zoom SANS passer par un geste : `zoomAtDirect` est le seul écrivain
 * direct, celui que le pincement emprunte. */
const poserZoom = async (page, z) => {
  await page.evaluate((zz) => {
    const c = window.__encre.camera
    c.zoomAtDirect(600, 400, zz / c.tzoom)
  }, z)
  await dodo(page, 300)
}

/**
 * LA BATTERIE DES ÉCRIVAINS — le même contrat pour chacun, exprimé en PIXELS
 * D'ÉCRAN, donc indépendant du référentiel dans lequel la caméra travaille.
 * C'est ce qui permet de la jouer telle quelle à la racine ET à un étage :
 * si la composition était fausse, le même geste ne rendrait pas le même écran.
 *
 * Chaque entrée rend un ÉCART (px ou rapport), jamais un booléen : un banc qui
 * ne rapporte que « ok » ne dit pas de combien il a failli échouer.
 */
const converger = async (page, tours = 30) => {
  // Le lissage exponentiel n'a pas de durée garantie : il SNAPPE quand le reste
  // passe sous 0,01 px écran. Attendre « 400 ms » était une supposition — et
  // une supposition fausse (0,12 px de reste, mesuré). On attend l'ÉVÉNEMENT.
  for (let i = 0; i < tours; i++) {
    const fini = await page.evaluate(() => {
      const c = window.__encre.camera
      return c.x === c.tx && c.y === c.ty && c.zoom === c.tzoom
    })
    if (fini) return true
    await dodo(page, 150)
  }
  return false
}

const batterie = async (page) => {
  const r = {}
  // 1 · panDirect — le point du monde sous le curseur recule d'exactement le pan.
  r.panDirect = await page.evaluate(() => {
    const c = window.__encre.camera
    const [wx, wy] = c.screenToWorld(500, 300)
    const ax = c.worldToScreenX(wx, wy)
    const ay = c.worldToScreenY(wx, wy)
    c.panDirect(37, -23)
    const d = [c.worldToScreenX(wx, wy) - ax + 37, c.worldToScreenY(wx, wy) - ay - 23]
    c.panDirect(-37, 23)
    return Math.max(Math.abs(d[0]), Math.abs(d[1]))
  })
  // 2 · panBy — même contrat, mais après la CONVERGENCE du lissage.
  const pb = await page.evaluate(() => {
    const c = window.__encre.camera
    const [wx, wy] = c.screenToWorld(500, 300)
    c.panBy(37, -23)
    return [wx, wy, c.worldToScreenX(wx, wy), c.worldToScreenY(wx, wy)]
  })
  r.panByConverge = await converger(page)
  r.panBy = await page.evaluate((v) => {
    const c = window.__encre.camera
    const d = [c.worldToScreenX(v[0], v[1]) - v[2] + 37, c.worldToScreenY(v[0], v[1]) - v[3] - 23]
    c.panDirect(-37, 23)
    return Math.max(Math.abs(d[0]), Math.abs(d[1]))
  }, pb)
  // 3 · zoomAtDirect — le point sous l'ancre NE BOUGE PAS, et le total suit le facteur.
  r.zoomAtDirect = await page.evaluate(() => {
    const c = window.__encre.camera
    const [wx, wy] = c.screenToWorld(500, 300)
    const z0 = c.zoom
    c.zoomAtDirect(500, 300, 1.5)
    const e = Math.max(Math.abs(c.worldToScreenX(wx, wy) - 500), Math.abs(c.worldToScreenY(wx, wy) - 300))
    const rap = Math.abs(c.zoom / (z0 * 1.5) - 1)
    c.zoomAtDirect(500, 300, 1 / 1.5)
    return { ancre: e, rapport: rap }
  })
  // 4 · zoomAt — le même, à travers le lissage.
  const za = await page.evaluate(() => {
    const c = window.__encre.camera
    const [wx, wy] = c.screenToWorld(500, 300)
    const z0 = c.zoom
    c.zoomAt(500, 300, 1.5)
    return [wx, wy, z0]
  })
  r.zoomAtConverge = await converger(page)
  r.zoomAt = await page.evaluate((v) => {
    const c = window.__encre.camera
    const e = Math.max(Math.abs(c.worldToScreenX(v[0], v[1]) - 500), Math.abs(c.worldToScreenY(v[0], v[1]) - 300))
    const rap = Math.abs(c.zoom / (v[2] * 1.5) - 1)
    c.zoomAtDirect(500, 300, 1 / 1.5)
    return { ancre: e, rapport: rap }
  }, za)
  // 5 · setAngleAround — le point visé atterrit SOUS l'ancre, canevas tourné.
  r.setAngleAround = await page.evaluate(() => {
    const c = window.__encre.camera
    const [wx, wy] = c.screenToWorld(500, 300)
    c.setAngleAround(0.3, 640, 360, wx, wy)
    const e = Math.max(Math.abs(c.worldToScreenX(wx, wy) - 640), Math.abs(c.worldToScreenY(wx, wy) - 360))
    c.setAngleAround(0, 500, 300, wx, wy)
    return e
  })
  // 6 · l'aller-retour écran↔monde des LECTEURS composés.
  r.allerRetour = await page.evaluate(() => {
    const c = window.__encre.camera
    let pire = 0
    for (const [px, py] of [[0, 0], [500, 300], [1199, 799], [640, 360]]) {
      const [wx, wy] = c.screenToWorld(px, py)
      pire = Math.max(pire, Math.abs(c.worldToScreenX(wx, wy) - px), Math.abs(c.worldToScreenY(wx, wy) - py))
    }
    return pire
  })
  // 7 · viewWorldBounds contient le centre de la vue (un cadre qui ne
  //     contiendrait pas son propre centre serait composé de travers).
  r.bornes = await page.evaluate(() => {
    const c = window.__encre.camera
    const [wx, wy] = c.screenToWorld(600, 400)
    const [x0, y0, x1, y1] = c.viewWorldBounds()
    return wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1 ? 1 : 0
  })
  // 8 · startGlide/stopGlide — SON contrat, lu dans le code et non supposé :
  //     l'inertie s'arrête NET. `stopGlide` ne rapproche pas la cible de la
  //     valeur rendue (je l'avais cru — le banc était faux, pas la caméra) ;
  //     il annule la VITESSE. On mesure donc ça : après l'arrêt, la caméra
  //     n'avance plus toute seule.
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.stopGlide()
    c.panDirect(0, 0)
    c.startGlide(2, 1.5)
  })
  await dodo(page, 120)
  r.stopGlide = await page.evaluate(() => {
    const c = window.__encre.camera
    c.stopGlide()
    return [c.x, c.y, c.gvx, c.gvy]
  })
  await dodo(page, 400)
  r.stopGlide = await page.evaluate((av) => {
    const c = window.__encre.camera
    return c.gvx === 0 && c.gvy === 0 && c.x === av[0] && c.y === av[1] ? 1 : 0
  }, r.stopGlide)
  r.node = await page.evaluate(() => window.__encre.camera.node)
  return r
}

/** La couleur du trait, LUE sur le document. */
const couleur = (page) =>
  page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted && !s.erase)
    if (v.length === 0) return '#000000'
    const s = v.reduce((a, b) => (b.points.length > a.points.length ? b : a), v[0])
    return `#${(s.color >>> 0).toString(16).padStart(6, '0')}`
  })

/** La scène de référence : un trait droit au centre, identique d'un build à
 * l'autre — c'est lui dont on compare l'image. */
async function planter(page, cdp, query = SEMIS) {
  await recharger(page, { query })
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 24)
  await verrouEpaisseur(page, false)
  const pts = segment(300, CY, 900, CY, 40, 0.9)
  const g = await obstacle(page, pts)
  if (g !== null) throw new Error(`le trait ne va pas au canvas : ${g}`)
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 600)
}

/** Le relevé complet d'un régime : l'image ET la caméra, à chaque zoom balayé. */
async function balayer(page, cdp, prepare, zoomsImg = ZOOMS_ORDINAIRES, zoomsBits = ZOOMS_BITS) {
  await prepare()
  const hex = await couleur(page)
  const img = []
  for (const z of zoomsImg) {
    await poserZoom(page, z)
    // La prémisse est relue À CHAQUE zoom : un régime qui retombe en cours de
    // balayage rendrait des empreintes du chemin ORDINAIRE sous son nom.
    img.push({ z, ...(await empreinteImage(page, hex)), etat: await etatRegime(page) })
  }
  const cam = []
  for (const z of zoomsBits) {
    await poserZoom(page, z)
    cam.push({ z, ...(await camAuBit(page)) })
  }
  return { img, cam }
}

/**
 * LE RELEVÉ DES QUATRE RÉGIMES — **la même fonction** sert au témoin et au banc.
 * Deux balayages écrits séparément dériveraient (n°66), et la comparaison
 * porterait alors sur la différence des DEUX CODES, pas sur celle des builds.
 */
async function releverLes4(page, cdp) {
  const out = {}
  out.direct = await balayer(page, cdp, () => planter(page, cdp, SEMIS))
  out.composite = await balayer(page, cdp, async () => {
    await planter(page, cdp, SEMIS)
    await page.evaluate(() => {
      const E = window.__encre
      E.layerHooks.onAdd()
      E.layerHooks.onBlend(E.stack.activeId, 'normal', 'multiply')
    })
    await dodo(page, 400)
  })
  out.legacy = await balayer(page, cdp, () => planter(page, cdp, `${SEMIS}&legacy=1`))
  out.farMode = await balayer(
    page,
    cdp,
    async () => {
      await planter(page, cdp, SEMIS_DENSE)
      await dodo(page, 1200)
      // farMode s'allume au DÉZOOM (index.count(vue) > MAX_MOUNTED) : sans lui la
      // planche dense se rend par le chemin ordinaire, et le régime n'est pas joué.
      await poserZoom(page, 0.05)
      await dodo(page, 1200)
    },
    ZOOMS_FAR,
    ZOOMS_FAR,
  )
  // ⚠️ LA SONDE PROFONDE — ce que la vue rend À UN ZOOM QUI FAIT BASCULER.
  // Elle est dans le relevé PARTAGÉ, donc le témoin la porte aussi : c'est la
  // seule façon de savoir si « rien ne s'affiche à 5·10⁹ » est un effet de la
  // tranche ou l'état du moteur AVANT elle. Un seuil absolu (« ≥ 90 % d'encre »)
  // aurait été un critère inventé — mesuré à 0/72541 des DEUX côtés, il aurait
  // accusé la tranche d'un comportement qu'elle n'a pas changé.
  await planter(page, cdp, SEMIS)
  const hex = await couleur(page)
  out.profond = {}
  for (const z of ZOOMS_PROFONDS) {
    await poserZoom(page, z)
    out.profond[`z${z}`] = { ...(await empreinteImage(page, hex)), etat: await etatRegime(page) }
  }
  return out
}

/**
 * L'identité du build qui a relevé un témoin — commit ET propreté de `src`.
 *
 * La propreté n'est pas cosmétique : une base relevée sur l'arbre PATCHÉ
 * comparerait le build à lui-même, et le § 2 serait vert sans rien prouver.
 *
 * ⚠️ `src` SEUL, et pas `bancs` : l'instrument doit forcément être présent des
 * deux côtés pour relever quoi que ce soit (ce fichier-ci n'existe pas sur le
 * commit de base), alors que c'est `src` qui décide de l'image. Étendre la
 * propreté à `bancs` rendrait la prémisse impossible à satisfaire — un critère
 * qu'on ne peut pas atteindre n'est pas un critère (n°48).
 */
const identiteBuild = () => ({
  build: execSync('git rev-parse --short HEAD').toString().trim(),
  propre: execSync('git status --porcelain -- src').toString().trim() === '',
})

/** L'état qui PROUVE qu'un régime est bien engagé — jamais déduit de la query.
 * Sans lui, un banc qui jouerait quatre fois le régime DIRECT rendrait quatre
 * fois la même empreinte et se déclarerait vert. */
const etatRegime = (page) =>
  page.evaluate(() => {
    const st = window.__encre.state()
    return { farMode: st.farMode, composite: st.composite, mounted: st.mounted, calques: st.calques.length }
  })

export { ZOOMS_ORDINAIRES, ZOOMS_BITS, ZOOMS_FAR, CRANS_MIN, etatRegime, balayer, planter, camAuBit, profondeur, poserZoom, dodo, empreinteImage, couleur, SEMIS, SEMIS_DENSE, W, H }

/* ══════════════════ MODE CAPTURE — `npm run banc:capture-etage` ══════════════════
 *
 * À jouer sur le build NU (la base de la tranche), AVANT d'appliquer le patch :
 * il écrit le témoin sur disque. Le banc, lui, le relit. Un seul chemin de code
 * relève les deux côtés — c'est `releverLes4`.
 */
if (process.argv.includes('--capture')) {
  const { page, cdp, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  try {
    const out = { ...identiteBuild(), quand: new Date().toISOString(), regimes: await releverLes4(page, cdp) }
    writeFileSync(FICHIER_BASE, JSON.stringify(out, null, 1))
    console.log(`ligne de base écrite : ${FICHIER_BASE}`)
    console.log(`  build ${out.build} · arbre ${out.propre ? 'PROPRE' : '⚠️ MODIFIÉ'} · ${out.quand}`)
  } finally {
    await fermer()
  }
  process.exit(0)
}

/* ═══════════════════════════════ LE BANC ═══════════════════════════════ */

/**
 * LA COMPARAISON AU TÉMOIN — récursive, champ par champ, et elle NOMME les
 * écarts attendus au lieu de les taire.
 *
 * Un seul écart est légitime : `node`, qui n'existe pas sur le build d'avant et
 * que `camAuBit` rend alors `'absent'`. Tout le reste — empreintes d'image,
 * comptes de pixels, six champs de caméra en hexadécimal IEEE, états de régime
 * — doit être identique. Rendre la LISTE et non un booléen : « 3 écarts » sans
 * lesquels ne se lit pas.
 */
const differences = (a, b, chemin = '', hors = []) => {
  if (a === null || typeof a !== 'object') {
    if (a !== b && !(chemin.endsWith('.node') && a === 'absent')) hors.push(`${chemin} : ${a} → ${b}`)
    return hors
  }
  for (const k of Object.keys(a)) differences(a[k], b?.[k], `${chemin}.${k}`, hors)
  return hors
}
const compte = (a) => (a === null || typeof a !== 'object' ? 1 : Object.keys(a).reduce((n, k) => n + compte(a[k]), 0))

const etageCam = (page) =>
  page.evaluate(() =>
    typeof window.__encre.etageCam === 'function' ? window.__encre.etageCam() : { sondeAbsente: true },
  )

/** Un cran de molette, ×1,3 — l'unité dans laquelle l'hystérésis s'annonce. */
const cran = async (page, sens) => {
  await page.evaluate((f) => window.__encre.camera.zoomAtDirect(600, 400, f), sens > 0 ? 1.3 : 1 / 1.3)
  await dodo(page, 60)
}

await jouer('BANC DE L’ÉTAGE DE CAMÉRA (phase 2, T1) — la bascule est invisible', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  try {
    /* ══ 1. LA SONDE EXISTE — sans elle, rien de ce qui suit n'est mesurable ══ */
    await planter(page, cdp, SEMIS)
    const s0 = await etageCam(page)
    j.cas(
      'prémisse · la sonde d’étage répond, et la caméra part de la RACINE',
      'node 0, 0 bascule, étage 0',
      JSON.stringify(s0),
      s0.sondeAbsente !== true && s0.node === 0 && s0.bascules === 0 && s0.etage === 0,
    )

    /* ══ 2. LE NEUTRE, CONTRE LE TÉMOIN — image au pixel et caméra au BIT ══ */
    {
      // ⚠️ C'EST LA PROMESSE UNIQUE DE LA TRANCHE, et elle se mesure contre un
      // TÉMOIN, jamais contre une attente : le même balayage (`releverLes4`) est
      // relevé sur le build NU par `npm run banc:capture-etage`, écrit sur
      // disque, puis relu ici et diffé champ par champ.
      const base = existsSync(FICHIER_BASE) ? JSON.parse(readFileSync(FICHIER_BASE, 'utf8')) : null
      // La prémisse CRIE : sans témoin, ou avec un témoin relevé sur l'arbre
      // patché, le § 2 comparerait le build à lui-même et serait vert à tort.
      j.cas(
        'prémisse · le TÉMOIN existe, et il vient du build NU',
        `fichier présent, build ${BASE_ATTENDUE}, \`src\` PROPRE au moment du relevé`,
        base === null
          ? `ABSENT — joue « npm run banc:capture-etage » sur ${BASE_ATTENDUE} nu`
          : `build ${base.build} · arbre ${base.propre ? 'propre' : '⚠️ MODIFIÉ'} · ${base.quand}`,
        base !== null && base.build === BASE_ATTENDUE && base.propre === true,
      )
      if (base !== null) {
        const apres = await releverLes4(page, cdp)
        for (const regime of ['direct', 'composite', 'legacy', 'farMode']) {
          const ecarts = differences(base.regimes[regime], apres[regime], regime)
          const n = compte(base.regimes[regime])
          j.cas(
            `NEUTRE · régime ${regime} : identique au témoin (image au pixel, caméra au BIT)`,
            `${n} champs comparés, 0 écart — seul \`node\` a le droit de passer de « absent » à 0`,
            ecarts.length === 0 ? `${n} comparaisons · 0 écart` : `${ecarts.length} écart(s) : ${ecarts.slice(0, 3).join(' | ')}`,
            ecarts.length === 0,
          )
        }
      }
    }

    /* ══ 2bis. LE MÉCANISME D'ÉTAGE DORT dans le domaine ordinaire ══ */
    {
      // ⚠️ COMPTEUR RELATIF, jamais absolu. Le § 2 ci-dessus balaie maintenant
      // des zooms PROFONDS (la sonde d'image du témoin) : il a donc déjà fait
      // basculer. Un cas qui exigerait « bascules === 0 » ne mesurerait plus le
      // domaine ordinaire, il mesurerait l'ordre des cas du banc — et il est
      // tombé exactement comme ça (mesuré : « z:0/4 »).
      // …et on RENTRE d'abord dans le domaine ordinaire avant de compter : le
      // § 2 laisse la caméra à 5·10¹⁰, donc le premier zoom du balayage
      // provoque une REMONTÉE parfaitement légitime. La compter serait accuser
      // le mécanisme de faire son travail (mesuré : « départ 3 · z:0/4 »).
      await poserZoom(page, 1)
      await dodo(page, 300)
      const depart = await etageCam(page)
      const vus = []
      for (const z of ZOOMS_ORDINAIRES) {
        await poserZoom(page, z)
        vus.push(await etageCam(page))
      }
      // ⚠️ 1e9 est le dernier palier SOUS 2³² (≈ 4,29·10⁹) : au-delà la bascule
      // est ATTENDUE, et l'y inclure ferait échouer ce cas pour une bonne raison.
      await poserZoom(page, 1e9)
      vus.push(await etageCam(page))
      // (Ce cas-ci ne dit RIEN du neutre : il ne parle que du mécanisme
      // d'étage. Le neutre est le § 2, contre le témoin.)
      j.cas(
        'le mécanisme d’étage DORT dans le domaine ordinaire — jusqu’à 10⁹ inclus',
        `node 0 et AUCUNE bascule de plus qu’au départ (${depart.bascules}) à chaque zoom balayé`,
        vus.map((v) => `z:${v.node}/${v.bascules}`).join(' ') + ` (départ ${depart.bascules})`,
        vus.every((v) => v.node === 0 && v.bascules === depart.bascules),
      )
    }

    /* ══ 3. LA BASCULE A LIEU, ET AU SEUIL ANNONCÉ ══ */
    let apresBascule = null
    let sousBascule = 0
    {
      await poserZoom(page, 4e9)
      const sous = await etageCam(page)
      sousBascule = sous.bascules
      await poserZoom(page, 5e9)
      apresBascule = await etageCam(page)
      j.cas(
        'la bascule a lieu au passage de 2³² — et pas avant',
        'node 0 sous 4,29·10⁹, node 1 au-dessus, et EXACTEMENT une bascule de plus (compteur relatif)',
        `4·10⁹ → node ${sous.node}/${sous.bascules} · 5·10⁹ → node ${apresBascule.node}/${apresBascule.bascules}`,
        sous.node === 0 && apresBascule.node === 1 && apresBascule.bascules === sous.bascules + 1,
      )
      // ⚠️ LA POLARITÉ QUI COMPTE : le zoom TOTAL doit rester JUSTE à travers la
      // bascule. Sans ce cas, une composition fausse d'un facteur 2³² passerait
      // le cas précédent sans être vue.
      j.cas(
        '…et le zoom TOTAL reste juste à travers elle',
        'le zoom composé vaut le zoom visé à 1 % près, alors que le zoom LOCAL a été divisé par 2³²',
        `total ${apresBascule.zoomTotal.toExponential(3)} (visé 5,000e+9) · local ${apresBascule.zoomLocal.toExponential(3)} · log₂ ${apresBascule.log2.toFixed(2)}`,
        Math.abs(apresBascule.zoomTotal / 5e9 - 1) < 0.01 && apresBascule.zoomLocal < 4,
      )
    }

    /* ══ 4. LA BUTÉE TIRE ENCORE APRÈS LA BASCULE ══ */
    {
      await poserZoom(page, 1e12)
      const b = await etageCam(page)
      // Sans cette vérification, la butée serait mise hors service par le premier
      // plongeon : elle comparait un zoom LOCAL à un plafond de RACINE.
      j.cas(
        'la BUTÉE tire encore APRÈS une bascule — elle lit le zoom TOTAL, pas le local',
        'buteeZoom vrai, et le zoom total clampé au plafond',
        `node ${b.node} · total ${b.zoomTotal.toExponential(3)} · plafond ${b.plafond.toExponential(3)} · butée ${b.butee}`,
        b.node >= 1 && b.butee === true && Math.abs(b.zoomTotal / b.plafond - 1) < 0.01,
      )
    }

    /* ══ 5. L'HYSTÉRÉSIS, EN CRANS DE MOLETTE ══ */
    {
      await recharger(page, { query: SEMIS })
      await dodo(page, 400)
      let av = await etageCam(page)
      let k = 0
      while (k < 200) {
        await cran(page, +1)
        k++
        const x = await etageCam(page)
        if (x.bascules > av.bascules) {
          av = x
          break
        }
        av = x
      }
      j.cas(
        'après une descente, le zoom LOCAL atterrit dans la bande annoncée [1, 2)',
        'zoom local ≥ 1 et < 2',
        `descente au cran ${k} · zoom local ${av.zoomLocal.toFixed(4)}`,
        av.node === 1 && av.zoomLocal >= 1 && av.zoomLocal < 2,
      )
      let j2 = 0
      let prev = av
      while (j2 < 200) {
        await cran(page, -1)
        j2++
        const x = await etageCam(page)
        if (x.bascules > prev.bascules) {
          prev = x
          break
        }
        prev = x
      }
      let m = 0
      let p2 = prev
      while (m < 200) {
        await cran(page, +1)
        m++
        const x = await etageCam(page)
        if (x.bascules > p2.bascules) {
          p2 = x
          break
        }
        p2 = x
      }
      // ⚠️ LA MESURE QUI FERME LA LEÇON n°33 : le pire cas du cycle, en crans
      // consécutifs dans le MÊME sens. La conception annonce ≥ 11 ; un chiffre
      // en dessous voudrait dire qu'un geste de molette ordinaire peut faire
      // osciller l'étage.
      j.cas(
        `l’HYSTÉRÉSIS tient : il faut au moins ${CRANS_MIN} crans consécutifs pour rebasculer`,
        `remontée ET re-descente exigent chacune ≥ ${CRANS_MIN} crans (un cran = ×1,3)`,
        `remontée ${j2} crans · re-descente ${m} crans · pire cas ${Math.min(j2, m)}`,
        j2 >= CRANS_MIN && m >= CRANS_MIN,
      )
    }

    /* ══ 6. LE REBASAGE ET LA COMPOSITION NE SE MARCHENT PAS DESSUS ══ */
    {
      await planter(page, cdp, SEMIS)
      const ou = () =>
        page.evaluate(() => {
          const E = window.__encre
          const c = E.camera
          const v = E.strokes.filter((s) => !s.deleted && s.points.length > 30)
          if (v.length === 0) return null
          const s = v.reduce((a, b) => (b.points.length > a.points.length ? b : a))
          return { sx: c.worldToScreenX(s.wx0, s.wy0), sy: c.worldToScreenY(s.wx0, s.wy0) }
        })
      const ref = await ou()
      for (let i = 0; i < 40; i++) await page.evaluate(() => window.__encre.camera.panDirect(-400, -250))
      await dodo(page, 400)
      for (let i = 0; i < 40; i++) await page.evaluate(() => window.__encre.camera.panDirect(400, 250))
      await dodo(page, 400)
      await poserZoom(page, 6e9)
      const plonge = await etageCam(page)
      await poserZoom(page, 1)
      await dodo(page, 400)
      const fin = await ou()
      j.cas(
        'pan long + plongée + retour : le dessin revient AU MÊME PIXEL',
        'le repère du trait retrouve sa position écran à moins d’un pixel',
        `${JSON.stringify(ref)} → ${JSON.stringify(fin)} (bascules ${plonge.bascules})`,
        ref !== null && fin !== null && Math.abs(fin.sx - ref.sx) < 1 && Math.abs(fin.sy - ref.sy) < 1 && plonge.bascules >= 1,
      )
      await poserZoom(page, 6e9)
      const horsRacine = await page.evaluate(() => window.__encre.camera.rebaseIfNeeded())
      j.cas(
        'et hors racine le REBASAGE SE REFUSE — il rendrait un offset local pour des origines de racine',
        'rebaseIfNeeded rend null tant que node ≠ 0',
        `node ${(await etageCam(page)).node} · rebase ${JSON.stringify(horsRacine)}`,
        horsRacine === null,
      )
    }

    /* ══ 7. LE SEUIL DU REBASAGE LIT LA BONNE GRANDEUR, DES DEUX CÔTÉS ══ */
    {
      // Le rebasage et la bascule déplacent tous deux « où est le monde ». Ils
      // ne se croisent qu'ici, et le croisement se mesure sur DEUX polarités :
      // à la racine le mécanisme doit encore MORDRE, à l'étage il doit se
      // refuser SANS que le refus masque un seuil jamais atteint.

      /* (a) témoin POSITIF — à la racine, le rebasage mord toujours. Sans lui,
         un `node` resté non nul par accident éteindrait TOUT le rebasage de la
         session sans un seul symptôme. */
      await planter(page, cdp, SEMIS)
      const aRacine = await page.evaluate(() => window.__encre.rebaser())
      j.cas(
        'témoin positif · à la racine le rebasage MORD encore',
        'rebaser() ramène le centre à 0 comme avant la tranche',
        `rebase ${aRacine.rebase} · demandé ${aRacine.demande.x.toExponential(2)} → ${aRacine.apres.x}`,
        aRacine.rebase === true && aRacine.apres.x === 0,
      )

      /* (b) la grandeur, des deux côtés de la bascule. */
      await planter(page, cdp, SEMIS)
      const ou = () =>
        page.evaluate(() => {
          const E = window.__encre
          const c = E.camera
          const v = E.strokes.filter((s) => !s.deleted && s.points.length > 30)
          if (v.length === 0) return null
          const s = v.reduce((a, b) => (b.points.length > a.points.length ? b : a))
          return { sx: c.worldToScreenX(s.wx0, s.wy0), sy: c.worldToScreenY(s.wx0, s.wy0) }
        })
      const ref = await ou()
      const avantP = await etageCam(page)
      await poserZoom(page, 6e9)
      const apresP = await etageCam(page)
      // ⚠️ LA MESURE QUI SÉPARE LES POLARITÉS. `produitRebase` est |centre| × zoom
      // en px ÉCRAN : au sortir d'une descente il vaut quelques milliers (l'ancre
      // dyadique est SOUS la caméra). La version FAUSSE — celle qui aurait
      // multiplié la coordonnée locale par le zoom TOTAL, exactement le glissement
      // d'unité de la butée — rendrait ≈ 1,2·10¹³, soit AU-DESSUS du seuil : ce
      // cas la voit passer au rouge.
      j.cas(
        'le produit surveillé par le rebasage reste DANS son unité après la bascule',
        `|centre| × zoom en px écran < seuil ${apresP.seuilRebase.toExponential(0)} (la version fausse rendrait ≈ 1,2·10¹³)`,
        `racine ${avantP.produitRebase.toExponential(2)} → étage ${apresP.node} ${apresP.produitRebase.toExponential(2)}`,
        apresP.node !== 0 && apresP.produitRebase < apresP.seuilRebase,
      )

      /* (c) le pan LONG À L'ÉTAGE — là où les coordonnées locales sont 2³² fois
         plus grandes que celles de la racine. */
      const PAS = 120
      for (let i = 0; i < PAS; i++) await page.evaluate(() => window.__encre.camera.panDirect(-400, -250))
      await dodo(page, 300)
      const pendant = await etageCam(page)
      const refus = await page.evaluate(() => window.__encre.camera.rebaseIfNeeded())
      j.cas(
        'pan LONG à l’étage : le rebasage se refuse ET n’avait rien à faire',
        'rebaseIfNeeded rend null, et le produit surveillé est resté sous le seuil (le refus ne masque pas un besoin réel)',
        `node ${pendant.node} · produit ${pendant.produitRebase.toExponential(2)} / seuil ${pendant.seuilRebase.toExponential(0)} · rebase ${JSON.stringify(refus)}`,
        refus === null && pendant.node !== 0 && pendant.produitRebase < pendant.seuilRebase,
      )
      j.cas(
        'et le pan seul ne fait basculer PERSONNE',
        `${PAS} pans de 400×250 px à l’étage : ni descente ni remontée (seul le zoom bascule)`,
        `bascules ${apresP.bascules} → ${pendant.bascules} · node ${apresP.node} → ${pendant.node}`,
        pendant.bascules === apresP.bascules && pendant.node === apresP.node,
      )

      /* (d) le retour : le dessin retrouve son pixel. */
      for (let i = 0; i < PAS; i++) await page.evaluate(() => window.__encre.camera.panDirect(400, 250))
      await dodo(page, 300)
      await poserZoom(page, 1)
      await dodo(page, 400)
      const fin = await ou()
      const remonte = await etageCam(page)
      j.cas(
        'pan long À L’ÉTAGE puis retour : le dessin revient AU MÊME PIXEL',
        'le repère du trait retrouve sa position écran à moins d’un pixel, après un aller-retour fait en coordonnées locales',
        `${JSON.stringify(ref)} → ${JSON.stringify(fin)} · étage final ${remonte.node}`,
        ref !== null && fin !== null && Math.abs(fin.sx - ref.sx) < 1 && Math.abs(fin.sy - ref.sy) < 1,
      )

      /* (e) et une fois remonté PAR LE ZOOM, le rebasage remord.
         ⚠️ La remontée doit venir de la BASCULE, pas de la sonde : `rebaser()`
         écrit par les setters, et chaque setter appelle `racine()` en tête — il
         remettrait `node` à 0 par construction, et le cas ne pourrait pas
         rougir quel que soit l'état de l'étage (motif n°109). On lit donc
         l'étage AVANT, on dézoome pour le faire remonter, on le relit, et
         seulement ensuite on appelle la sonde. */
      // ⚠️ L'étape (d) est DÉJÀ remontée à zoom 1 : lire `node` ici rendrait 0
      // et la prémisse tomberait sans rien dire du mécanisme. On replonge donc
      // avant de mesurer la remontée. (Mesuré : « node 0 → 0, bascules 2 → 2 ».)
      await poserZoom(page, 5e9)
      await dodo(page, 300)
      const avantRemontee = await etageCam(page)
      await poserZoom(page, 1)
      await dodo(page, 400)
      const remonteParZoom = await etageCam(page)
      const rendu = await page.evaluate(() => window.__encre.rebaser())
      j.cas(
        'la remontée vient de la BASCULE, et alors le rebasage REMORD',
        'node ≠ 0 avant le dézoom, node 0 après (par la bascule, pas par un setter), puis rebaser() mord',
        `node ${avantRemontee.node} → ${remonteParZoom.node} (bascules ${avantRemontee.bascules} → ${remonteParZoom.bascules}) · rebase ${rendu.rebase} · centre ${rendu.apres.x}`,
        avantRemontee.node !== 0 &&
          remonteParZoom.node === 0 &&
          remonteParZoom.bascules > avantRemontee.bascules &&
          rendu.rebase === true &&
          rendu.apres.x === 0,
      )
    }

    /* ══ 8. CHAQUE ÉCRIVAIN DE CAMÉRA, DES DEUX CÔTÉS DE LA BASCULE ══ */
    {
      // Les écrivains de pose ne savent pas qu'un étage existe :
      // elles travaillent en champs LOCAUX, et c'est l'accesseur qui compose.
      // Le seul moyen honnête de vérifier qu'elles ne s'en aperçoivent pas est
      // de leur faire passer LA MÊME épreuve à la racine puis à l'étage — une
      // épreuve écrite en px d'ÉCRAN, la seule unité que les deux partagent.
      await planter(page, cdp, SEMIS)
      await poserZoom(page, 1)
      const racine = await batterie(page)
      await poserZoom(page, 6e9)
      const profond = await batterie(page)
      const TOL = 0.05
      const juge = (b) =>
        b.panDirect < TOL &&
        b.panBy < TOL &&
        b.zoomAtDirect.ancre < TOL &&
        b.zoomAtDirect.rapport < 1e-9 &&
        b.zoomAt.ancre < TOL &&
        b.zoomAt.rapport < 1e-6 &&
        b.panByConverge === true &&
        b.zoomAtConverge === true &&
        b.setAngleAround < TOL &&
        b.allerRetour < TOL &&
        b.bornes === 1 &&
        b.stopGlide === 1
      const dire = (b) =>
        `node ${b.node} · pan ${b.panDirect.toExponential(1)}/${b.panBy.toExponential(1)} · zoom ` +
        `${b.zoomAtDirect.ancre.toExponential(1)}/${b.zoomAt.ancre.toExponential(1)} px ` +
        `(rapports ${b.zoomAtDirect.rapport.toExponential(1)}/${b.zoomAt.rapport.toExponential(1)}) · ` +
        `angle ${b.setAngleAround.toExponential(1)} · A/R ${b.allerRetour.toExponential(1)} · ` +
        `bornes ${b.bornes} · glisse ${b.stopGlide} · convergences ${b.panByConverge}/${b.zoomAtConverge}`
      j.cas(
        'prémisse · la batterie s’exécute bien AUX DEUX ÉTAGES',
        'la première passe à la racine (node 0), la seconde à un étage (node ≠ 0) — sinon on compare la racine à elle-même',
        `racine node ${racine.node} · profond node ${profond.node}`,
        racine.node === 0 && profond.node !== 0,
      )
      j.cas(
        'les 8 écrivains et lecteurs de pose tiennent leur contrat À LA RACINE',
        `écart ≤ ${TOL} px écran sur chaque contrat`,
        dire(racine),
        juge(racine),
      )
      j.cas(
        '…et le tiennent À L’IDENTIQUE À UN ÉTAGE',
        `mêmes contrats, mêmes ${TOL} px — les écrivains ignorent l’étage, l’accesseur compose`,
        dire(profond),
        juge(profond),
      )
      j.cas(
        'et AUCUN d’eux n’a ramené la caméra à la racine en chemin',
        'node inchangé après toute la batterie (seuls les écrivains de pose ABSOLUE ont le droit de rebaser à 0)',
        `node ${profond.node} après la batterie profonde`,
        profond.node !== 0,
      )
      // fitTo, LUI, ramène à la racine — et c'est son contrat : il écrit une
      // pose absolue en unités du document. Le cas le dit au lieu de le taire.
      // ⚠️ `fitTo` n'écrit que la CIBLE — le lissage fait le voyage. Mesurer
      // juste après, c'est mesurer la pose d'AVANT (3,5·10¹² px, mesuré : le
      // banc était faux, pas fitTo).
      const cible = await page.evaluate(() => {
        const c = window.__encre.camera
        const v = window.__encre.strokes.filter((s) => !s.deleted)
        const s = v[0]
        c.fitTo(s.wx0 - 100, s.wy0 - 100, s.wx0 + 100, s.wy0 + 100, 40)
        return [s.wx0, s.wy0, c.node]
      })
      const fitConverge = await converger(page)
      const apresFit = await page.evaluate((v) => {
        const c = window.__encre.camera
        return { node: c.node, converge: true, sx: c.worldToScreenX(v[0], v[1]), sy: c.worldToScreenY(v[0], v[1]) }
      }, cible)
      apresFit.converge = fitConverge
      apresFit.nodeJuste = cible[2]
      j.cas(
        'fitTo, écrivain de pose ABSOLUE, ramène à la racine — et cadre juste',
        'node 0 après fitTo, et le point cadré tombe dans la fenêtre',
        JSON.stringify(apresFit),
        apresFit.converge === true &&
          apresFit.nodeJuste === 0 &&
          apresFit.node === 0 &&
          apresFit.sx > 0 &&
          apresFit.sx < W &&
          apresFit.sy > 0 &&
          apresFit.sy < H,
      )
    }

    /* ══ 9. LA VÉRITÉ DU DOCUMENT, LUE DEPUIS UN ÉTAGE ══ */
    {
      // ⚠️ LE CAS QUI MANQUAIT. Tout ce qui précède mesure des pixels APRÈS
      // être remonté à la racine — donc aucun cas ne regardait ce que la
      // caméra rend PENDANT qu'elle est à un étage. C'est exactement là que
      // vivait le quatrième défaut de la tranche : les fonctions-frontière
      // (`screenToWorld`, `worldToScreen*`, `viewWorldBounds`, `viewQuad`)
      // lisaient encore les champs LOCAUX, alors que le document, lui, est en
      // unités de RACINE. Rien ne l'aurait dit : les lecteurs étaient faux
      // ENTRE EUX de façon cohérente, donc tous les aller-retours passaient.
      await planter(page, cdp, SEMIS)
      const cible = await page.evaluate(() => {
        const c = window.__encre.camera
        const v = window.__encre.strokes.filter((s) => !s.deleted)
        const s = v.reduce((a, b) => (b.points.length > a.points.length ? b : a))
        c.fitTo(s.wx0 - 100, s.wy0 - 100, s.wx0 + 100, s.wy0 + 100, 40)
        return [s.wx0, s.wy0]
      })
      await converger(page)
      await poserZoom(page, 5e9)
      const e9 = await etageCam(page)
      const lu = await page.evaluate((v) => {
        const c = window.__encre.camera
        const [wx, wy] = c.screenToWorld(600, 400)
        const b = c.viewWorldBounds()
        return {
          sx: c.worldToScreenX(v[0], v[1]),
          sy: c.worldToScreenY(v[0], v[1]),
          // l'écart au point du DOCUMENT, exprimé en px d'écran (× zoom total)
          ecartPx: Math.max(Math.abs(wx - v[0]), Math.abs(wy - v[1])) * c.zoom,
          // le cadre visible × le zoom TOTAL doit rendre la fenêtre. C'est un
          // contrôle d'UNITÉ : avec le zoom local il rendrait 2³² fois trop.
          largeurRendue: (b[2] - b[0]) * c.zoom,
          dedans: v[0] >= b[0] && v[0] <= b[2] && v[1] >= b[1] && v[1] <= b[3],
        }
      }, cible)
      j.cas(
        'prémisse · on mesure bien PENDANT le séjour à l’étage',
        'node ≠ 0 au moment de la lecture',
        `node ${e9.node} · total ${e9.zoomTotal.toExponential(2)}`,
        e9.node !== 0,
      )
      j.cas(
        'à l’étage, un point du DOCUMENT tombe encore sous le centre de l’écran',
        'worldToScreen d’un point de strokes[] rend (600, 400) à 2 px près, et screenToWorld rend ce même point',
        `écran (${lu.sx.toFixed(1)}, ${lu.sy.toFixed(1)}) · écart retour ${lu.ecartPx.toExponential(2)} px`,
        Math.abs(lu.sx - 600) < 2 && Math.abs(lu.sy - 400) < 2 && lu.ecartPx < 2,
      )
      j.cas(
        'à l’étage, le CADRE VISIBLE est dans l’unité de la racine',
        `(x1−x0) × zoom total = ${W} px de fenêtre (avec le zoom LOCAL il rendrait 2³² fois plus)`,
        `largeur rendue ${lu.largeurRendue.toFixed(1)} px · trait dans le cadre ${lu.dedans}`,
        Math.abs(lu.largeurRendue - W) < 1 && lu.dedans === true,
      )
      // ⚠️ ET LE BOUT DE LA CHAÎNE : le rendu — mesuré CONTRE LE TÉMOIN, à
      // trois zooms dont deux font basculer. Un seuil absolu aurait été un
      // critère inventé : mesuré, ce moteur rend 0 px d'encre à 5·10⁹ **des
      // deux côtés** (c'est l'état du zoom profond AVANT la tranche, pas un
      // effet d'elle). Ce que la tranche doit prouver, c'est qu'elle ne CHANGE
      // RIEN à ce rendu-là — ni en mieux ni en moins.
      const baseP = existsSync(FICHIER_BASE) ? JSON.parse(readFileSync(FICHIER_BASE, 'utf8')) : null
      if (baseP !== null && baseP.regimes.profond !== undefined) {
        await planter(page, cdp, SEMIS)
        const hexP = await couleur(page)
        const lignes = []
        let identique = true
        for (const z of ZOOMS_PROFONDS) {
          await poserZoom(page, z)
          const m = await empreinteImage(page, hexP)
          const t = baseP.regimes.profond[`z${z}`]
          const et = await etageCam(page)
          if (m.n !== t.n || m.sig !== t.sig) identique = false
          lignes.push(`z${z.toExponential(0)} node ${et.node} : témoin ${t.n} px → ${m.n} px`)
        }
        j.cas(
          'et le RENDU en profondeur est INCHANGÉ par la tranche — témoin à l’appui',
          'mêmes px d’encre et même empreinte qu’avant la tranche, aux trois zooms, dont deux qui font basculer',
          lignes.join(' · '),
          identique,
        )
      }
    }

    /* ══ 10. LA BASCULE EST INVISIBLE **AU BIT**, PAS SEULEMENT AU PIXEL ══ */
    {
      // Les cas 6 et 7 prouvent « le dessin revient au même pixel ». C'est plus
      // faible que ce que la tranche promet, et une composition à peu près
      // juste y passerait. Voici la version forte — et elle est exacte PAR
      // CONSTRUCTION, donc elle doit l'être à l'exécution :
      //
      //   · un zoom ancré au CENTRE EXACT de la fenêtre laisse `ax = ay = 0`,
      //     donc `zoomAt` écrit `_tx = wx` : la position ne bouge pas d'un bit ;
      //   · la descente calcule `(x − ox) · 2³²` avec `ox` DYADIQUE et recompose
      //     par `ox + x · 2⁻³²` — soustraction de voisins puis puissances de
      //     deux, deux opérations EXACTES en f64.
      //
      // Le point du monde sous le centre de l'écran doit donc traverser la
      // bascule octet pour octet. Un arrondi de composition se voit ici, et
      // nulle part ailleurs.
      await planter(page, cdp, SEMIS)
      const bitsCentre = () =>
        page.evaluate(() => {
          const c = window.__encre.camera
          const [wx, wy] = c.screenToWorld(600, 400)
          const b = (v) => {
            const d = new DataView(new ArrayBuffer(8))
            d.setFloat64(0, v)
            return d.getBigUint64(0).toString(16).padStart(16, '0')
          }
          return { x: b(wx), y: b(wy), node: c.node, bascules: c.bascules }
        })
      await poserZoom(page, 4.2e9)
      const avant = await bitsCentre()
      for (let i = 0; i < 4; i++) await page.evaluate(() => window.__encre.camera.zoomAtDirect(600, 400, 1.3))
      await dodo(page, 300)
      const apres = await bitsCentre()
      j.cas(
        'prémisse · la bascule a bien eu lieu ENTRE les deux lectures',
        'node 0 avant, node ≠ 0 après, exactement une bascule de plus',
        `${avant.node}/${avant.bascules} → ${apres.node}/${apres.bascules}`,
        avant.node === 0 && apres.node !== 0 && apres.bascules === avant.bascules + 1,
      )
      j.cas(
        'le point du monde sous le CENTRE traverse la bascule AU BIT',
        'mêmes 8 octets IEEE avant et après — le zoom ancré au centre n’écrit pas la position, et la composition est exacte',
        `x ${avant.x} → ${apres.x} · y ${avant.y} → ${apres.y}`,
        avant.x === apres.x && avant.y === apres.y,
      )
    }

    /* ══ 11. LA PERSISTANCE DES NŒUDS — ce qui est exerçable, et rien de plus ══ */
    {
      // ⚠️ CETTE TRANCHE NE FAIT NAÎTRE AUCUN TRAIT HORS RACINE : les naissances
      // vives y sont épinglées à la racine, faute du plan d'interaction. Le test
      // « dessiner profond, recharger, l'encre est là au bit » n'a donc PAS
      // d'objet ici — il appartient à la tranche qui rendra la naissance
      // profonde possible, et l'écrire maintenant serait un banc qui se
      // félicite d'un état qu'il a lui-même rendu trivial.
      //
      // Ce qui EST exerçable, et qui protège le document de quelqu'un : la
      // relecture DÉFENSIVE. Un fichier trafiqué, tronqué, ou écrit par une
      // version future ne doit ni lever, ni jeter un trait.
      await planter(page, cdp, SEMIS)
      const n = await page.evaluate(() =>
        typeof window.__encre.noeuds === 'function' ? window.__encre.noeuds() : { sondeAbsente: true },
      )
      j.cas(
        'prémisse · la sonde des nœuds répond, et le document est à la RACINE SEULE',
        'table de taille 1 (la racine), aucune entrée persistable, aucun nœud inconnu',
        JSON.stringify({ taille: n.taille, entrees: n.entrees?.length, ndInconnus: n.ndInconnus }),
        n.sondeAbsente !== true && n.taille === 1 && n.entrees?.length === 0 && n.ndInconnus === 0,
      )
      j.cas(
        'un lot de nœuds ILLISIBLES ne lève pas, et ne fait pas perdre les bons',
        '14 entrées dont 12 volontairement mauvaises (null, nombre, chaîne, NaN, Infinity, id qui ne suit pas, parent inconnu, id CHAÎNE, id non entier) : 12 refus, 2 acceptées, table de 3, aucune exception',
        JSON.stringify(n.defensif),
        n.defensif?.erreur === null && n.defensif?.refuses === 12 && n.defensif?.taille === 3,
      )
    }

    /* ══ 11bis. UN `nd` CHAÎNE NE DOIT PAS TRAVERSER ══ */
    {
      // ⚠️ LE CAS QUE LA GARDE A ÉCRIT, et il vise une classe précise : un champ
      // déclaré `number` ne l'est PAS au chargement. Une chaîne `"1"` y survit,
      // et elle ne se fait pas prendre plus loin — `TableNoeuds.get` est une
      // clef d'objet, donc `noeuds["1"]` rend le nœud 1. Le trait partait alors
      // dans une `Map` d'index où `"1" !== 1` : un index FANTÔME que
      // `refreshVisible` n'interroge jamais. Invisible ET muet — ni jeté, ni
      // compté. Et `"0"` était pire : `v === 0` est faux en strict, donc un
      // trait de RACINE partait en exil.
      const v = await page.evaluate(() => {
        const f = window.__encre.ndValide
        if (typeof f !== 'function') return { sondeAbsente: true }
        return { s1: f('1'), s0: f('0'), neg: f(-1), frac: f(1.5), nan: f(NaN), ok: f(3), rien: f(undefined) }
      })
      j.cas(
        'la règle de relecture d’un `nd` refuse TOUT ce qui n’est pas un entier positif',
        'les chaînes « 1 » et « 0 », le négatif, le fractionnaire et NaN valent tous 0 ; seul un entier > 0 passe',
        JSON.stringify(v),
        v.sondeAbsente !== true &&
          v.s1 === 0 &&
          v.s0 === 0 &&
          v.neg === 0 &&
          v.frac === 0 &&
          v.nan === 0 &&
          v.rien === 0 &&
          v.ok === 3,
      )
    }

    /* ══ CONTRE-PREUVES ══ */
    j.cas(
      'contre-preuve n°1 · la bascule n’a jamais lieu',
      'aucune bascule après un zoom au-delà de 2³² (c’est l’état où le mécanisme est MORT-NÉ)',
      `bascules 4·10⁹ → 5·10⁹ : ${sousBascule} → ${apresBascule.bascules}`,
      apresBascule.bascules === sousBascule,
      { contrePreuve: true },
    )
    // ⚠️ LA CONTRE-PREUVE QUI SABOTE L'INSTRUMENT, et non celle qui redit le
    // défaut. On plonge pour que le nœud 1 EXISTE, on remonte à la racine, puis
    // on ment à la caméra : `node = 1` alors que la pose est en unités de
    // RACINE. C'est EXACTEMENT le 4ᵉ défaut de la tranche (des coordonnées d'un
    // référentiel lues dans l'autre), et toute la chaîne frontière→rendu doit
    // le voir. Si elle ne le voyait pas, le cas 9 serait aveugle.
    {
      await planter(page, cdp, SEMIS)
      const sabotage = await page.evaluate(() => {
        const E = window.__encre
        const c = E.camera
        const v = E.strokes.filter((s) => !s.deleted)
        const s = v.reduce((a, b) => (b.points.length > a.points.length ? b : a))
        c.fitTo(s.wx0 - 100, s.wy0 - 100, s.wx0 + 100, s.wy0 + 100, 40)
        c.stopGlide()
        return [s.wx0, s.wy0]
      })
      await converger(page)
      // faire EXISTER le nœud 1, puis revenir à la racine
      await poserZoom(page, 5e9)
      await poserZoom(page, 1)
      await converger(page)
      const mesures = await page.evaluate((v) => {
        const c = window.__encre.camera
        const lire = () => {
          const b = c.viewWorldBounds()
          return { sx: c.worldToScreenX(v[0], v[1]), largeur: (b[2] - b[0]) * c.zoom }
        }
        const sain = lire()
        const noeudVrai = c.node
        c.node = 1 // ← le mensonge : pose de racine, étage prétendu
        const menteur = lire()
        c.node = noeudVrai // ← on rend la caméra intacte
        return { sain, menteur, rendu: lire(), noeudVrai }
      }, sabotage)
      j.cas(
        'contre-preuve n°2 · un `node` MENTEUR ne dérange pas la chaîne frontière→rendu',
        'doit tomber : avec une pose de racine lue comme un étage, worldToScreen doit partir très loin et le cadre visible enfler de 2³²',
        `sain sx ${mesures.sain.sx.toFixed(1)} / largeur ${mesures.sain.largeur.toFixed(0)} · ` +
          `menteur sx ${mesures.menteur.sx.toExponential(2)} / largeur ${mesures.menteur.largeur.toExponential(2)} · ` +
          `rendu sx ${mesures.rendu.sx.toFixed(1)}`,
        Math.abs(mesures.menteur.sx - mesures.sain.sx) < 100 &&
          Math.abs(mesures.menteur.largeur / mesures.sain.largeur - 1) < 0.01,
        { contrePreuve: true },
      )
      j.cas(
        'et la caméra est RENDUE INTACTE après le sabotage',
        'même position écran qu’avant le mensonge, et node revenu à sa valeur vraie',
        `sx ${mesures.sain.sx.toFixed(3)} → ${mesures.rendu.sx.toFixed(3)} · node ${mesures.noeudVrai}`,
        Math.abs(mesures.rendu.sx - mesures.sain.sx) < 0.001,
      )
    }

    j.cas(
      'aucune erreur de page',
      '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '),
      erreurs.length === 0,
    )
  } finally {
    await fermer()
  }
})
