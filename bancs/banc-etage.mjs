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
import { fileURLToPath } from 'node:url'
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
// `fileURLToPath` et non `.pathname` : le dépôt vit dans un chemin à ESPACES,
// que `.pathname` percent-encode (%20) — le témoin devenait introuvable et les
// CINQ cas comparatifs au témoin (les quatre NEUTRE du § 2 et le rendu profond
// du § 9) étaient sautés EN SILENCE, avec un bilan d'apparence normale.
// Trouvé par le rejeu T2b-2 (joué depuis le dépôt principal ; invisible
// depuis les worktrees /tmp, sans espaces), MESURÉ par A/B sur un worktree à
// chemin à espaces : 38 OK · 1 KO avant ce correctif → 44 OK · 0 KO après
// (le « 13 » du message de commit 9bd8b00 comparait deux versions du banc —
// chiffre erroné, corrigé ici, motif n°116).
const FICHIER_BASE = fileURLToPath(new URL('./ligne-de-base-etage.json', import.meta.url))
/** Le commit sur lequel la ligne de base DOIT avoir été relevée (la base de la
 * tranche). Annoncé ici, vérifié par une prémisse qui crie — une base relevée
 * sur l'arbre PATCHÉ comparerait le build à lui-même et serait verte à tort.
 *
 * RENOUVELÉE LE 08/11 sur 4d88aba (clone git propre de la tête, `propre: true`),
 * celle du 19/08 (78dfc74) étant PÉRIMÉE par deux changements VOULUS de la
 * géométrie des traits neufs — trouvés par bissection sur la scène de
 * référence (`planter`), régime direct :
 *  - acc00a5 (30/09, A38 géométrie v2 : départ sans corde ni bulbe, arrondis
 *    sans crans) : img z0,25 1 388 → 1 397-1 398 px, z0,5 5 074 → 5 120-5 121 ;
 *  - bc4feaa (07/11, P1 : plancher du départ, plus de fuseau) : → 1 399-1 400 et
 *    5 125-5 126.
 * farMode (262 → 259 px à z0,05, sur la planche dense où le même trait est
 * tracé) : non bissecté, même famille de cause présumée.
 *
 * ⚠️ DEPUIS acc00a5, LA SCÈNE N'EST PLUS DÉTERMINISTE AU PIXEL : le trait est
 * tracé par un geste CDP RÉEL, et la géométrie v2 dépend de la cadence des
 * événements — sur un MÊME build, les 41 points du trait diffèrent d'un passage
 * à l'autre (x seulement, jusqu'à 0,3 px ; y et pression identiques), d'où
 * img.n à ±1 px (1 399/1 400, 5 125/5 126) et un `sig` qui change. Avant
 * acc00a5, trois passages rendaient le MÊME trait au bit. Le rendu, lui, est
 * stable : le même trait remesuré sans être redessiné rend le même n. Un NEUTRE
 * rouge d'UN pixel sur `img.n` est donc à rejouer contre le NU avant d'accuser
 * le patch. */
const BASE_ATTENDUE = '4d88aba'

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

/**
 * LE SUIVI DE BORD (§ 9bis) — les grandeurs, annoncées avant la mesure.
 *
 * Les trois relevés de `ZOOMS_PROFONDS` ci-dessus sont SATURÉS (72541/72541, la
 * fenêtre entière), et un relevé saturé ne discrimine que la disparition totale
 * de l'encre. Le § 9bis mesure donc un BORD, en le SUIVANT palier par palier :
 * il est relocalisé puis ramené au centre de la fenêtre avant chaque zoom.
 *
 * · `BORD_PALIER` — le facteur d'un palier. ×4 plutôt que ×10 : l'erreur de
 *   recentrage (sous le pixel) est multipliée par ce facteur au palier suivant,
 *   et doit rester très loin des 120 px de demi-fenêtre.
 * · `BORD_ZOOM_MIN` — au-dessous, on ne fait que suivre ; on ne mesure pas.
 * · `BORD_ZOOM_ASSERT` — le premier zoom au-delà de 2³², donc APRÈS bascule :
 *   c'est là que le cas parle de la profondeur et pas du domaine ordinaire.
 * · `BORD_ZOOM_CIBLE` — où l'on s'arrêterait si la BUTÉE du document ne le
 *   faisait pas d'abord. Elle le fait : le plafond dérivé de l'encre vaut 10¹¹
 *   sur cette planche (mesuré, `etageCam().plafond`), et le zoom total y est
 *   clampé. Le cas DIT par quoi il s'est arrêté au lieu de prétendre aller plus
 *   loin — et la cible reste au-dessus pour que ce soit la butée qui parle.
 * · `BORD_TAUX` — la bande de remplissage attendue quand un bord franc traverse
 *   le centre de la fenêtre. Elle est posée entre les DEUX colonnes de l'A/B que
 *   ce banc joue (n°107), toutes deux mesurées ici :
 *
 *   | build | z1,0·10⁶ → z6,9·10¹⁰ | z1,0·10¹¹ (la butée) |
 *   |---|---|---|
 *   | livré | 36421/72541 = **0,502** partout | 0,502 |
 *   | clip au visible DÉSARMÉ (`clipFenetreActif = false`) | 0,502 | **0,249** |
 *
 *   0,4-0,6 laisse donc 10 points de marge à une valeur qui ne bouge pas d'un
 *   pixel sur dix paliers, et refuse largement le 0,249 du clip désarmé — comme
 *   elle refuserait la SATURATION (1,0) et le VIDE (0,0), les deux états où une
 *   fenêtre ne dit plus rien.
 * · `BORD_PLACE` — la bande de la PRÉMISSE, volontairement plus large que celle
 *   de l'oracle : elle n'établit que « la fenêtre a la place de bouger », et
 *   elle doit rester debout quand l'oracle tombe (sinon un défaut du produit se
 *   lirait « le banc n'a pas pu mesurer »). Le 0,249 du clip désarmé est DANS
 *   cette bande-là, et c'est voulu.
 * · `BORD_DERIVE` — et le taux ne doit pas DÉRIVER d'un palier à l'autre : un
 *   bord qui se déformerait ou se rongerait en profondeur sans disparaître
 *   pourrait rester dans la bande ci-dessus. Même A/B : **0,000** sur le build
 *   livré (du premier palier au dernier, bascule comprise) contre **0,253** clip
 *   désarmé. C'est cette grandeur-là qui porte le rouge, et la marge n'est pas
 *   symétrique : ×5,1 au-dessus du seuil côté défaut (0,253 pour 0,05), et zéro
 *   exactement côté livré.
 */
const BORD_PALIER = 4
const BORD_ZOOM_MIN = 1e6
const BORD_ZOOM_ASSERT = 5e9
const BORD_ZOOM_CIBLE = 1e13
const BORD_TAUX = [0.4, 0.6]
const BORD_PLACE = [0.05, 0.95]
const BORD_DERIVE = 0.05
/** Combien de paliers mesurés au minimum — sinon le cas serait vert sur un
 * suivi qui a lâché au deuxième pas (n°101 : un ratio sur ensemble vide). */
const BORD_PALIERS_MIN = 6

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
  // seule façon de savoir si ce qui s'affiche à 5·10⁹ est un effet de la
  // tranche ou l'état du moteur AVANT elle.
  //
  // ⚠️ ET CE RELEVÉ-LÀ SATURE — il faut le DIRE plutôt que le laisser passer
  // pour une mesure fine. Le témoin rend `72541 px` aux TROIS zooms, soit les
  // 301 × 241 pixels de `FEN` : la fenêtre est ENTIÈREMENT dans l'encre (le
  // trait de référence fait 24 px de large à zoom 1, donc 2,4·10¹⁰ px d'écran
  // à 10⁹, et la caméra est ancrée en son milieu). Un tel relevé ne voit qu'UNE
  // chose : la disparition totale de l'encre. C'est ce qu'il surveille, et rien
  // d'autre — un seuil absolu (« ≥ 90 % d'encre ») y aurait été VERT sans rien
  // prouver, pas accusateur. Ce que rend un BORD d'encre en profondeur se
  // mesure au § 9bis, sur une fenêtre dont la non-saturation est assertée.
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
      /**
       * ⚠️ LE GARDE `node ≠ 0`, EXERCÉ SEUL — sinon ce cas ne mesure pas ce
       * qu'il nomme. `rebaseAveugle` ouvre sur DEUX refus : hors racine
       * (camera.ts, `if (this.node !== 0) return null`) puis « le produit est
       * sous le seuil ». À l'étage, sans rien faire, le produit vaut ~0 : le
       * SECOND rend `null` à lui tout seul, et un cas qui ne lit que ce `null`
       * reste vert quand le PREMIER disparaît (mesuré : la suppression de la
       * ligne laissait les 36 cas verts). On fabrique donc la seule condition
       * qui isole le premier : `node ≠ 0` AVEC un produit AU-DESSUS du seuil.
       *
       * ⚠️ Par `panDirect`, et le choix de l'écrivain EST la mesure. `panBy`
       * n'écrit que la CIBLE (`_tx/_ty`) : `_x` resterait à ~0, et comme
       * `rebaseAveugle` rend `{dx: _x, dy: _y}`, un rebasage qui MORD y serait
       * un `{dx:0, dy:0}` sans effet — le second membre de ce cas (« il n'écrit
       * rien ») ne pourrait alors pas tomber, et prétendrait pourtant surveiller
       * le saut. `panDirect` écrit la cible PUIS la valeur rendue
       * (`_x = _tx`), donc l'offset qu'un rebasage retrancherait est réel et se
       * voit. Ni l'un ni l'autre ne traverse `racine()` — ce sont des deltas —,
       * donc `node` reste à l'étage et le cas peut rougir (motif n°109).
       *
       * Et tout — pan, mesure, appel, retour — tient dans UN evaluate : aucune
       * frame ne voit cette pose, rien ne fuit vers les cas suivants (n°102), et
       * le retour du pan est MESURÉ (`ecartPx`), pas supposé.
       */
      const PAN_SEUIL = 1e13
      const horsRacine = await page.evaluate((D) => {
        const E = window.__encre
        const c = E.camera
        const avant = { x: c.x, y: c.y, tx: c.tx, ty: c.ty }
        c.panDirect(D, 0)
        const pendant = E.etageCam()
        const rebase = c.rebaseAveugle()
        c.panDirect(-D, 0)
        c.stopGlide()
        return {
          node: pendant.node,
          produit: pendant.produitRebase,
          seuil: pendant.seuilRebase,
          rebase,
          // Le refus doit être MUET : un rebasage qui mord met `_x` à ZÉRO et
          // retranche le même offset de la cible — la pose ne reviendrait donc
          // pas de son aller-retour. On lit l'écart en px ÉCRAN, la seule unité
          // commune aux deux étages.
          ecartPx:
            Math.max(
              Math.abs(c.x - avant.x),
              Math.abs(c.y - avant.y),
              Math.abs(c.tx - avant.tx),
              Math.abs(c.ty - avant.ty),
            ) * c.zoom,
        }
      }, PAN_SEUIL)
      j.cas(
        'prémisse · le refus est exercé DANS SA CONDITION PROPRE — hors racine ET au-dessus du seuil',
        'node ≠ 0 et produit ≥ seuil (sinon c’est le SECOND garde qui rend null, et le premier peut disparaître sans un rouge)',
        `node ${horsRacine.node} · produit ${horsRacine.produit.toExponential(2)} / seuil ${horsRacine.seuil.toExponential(0)}`,
        horsRacine.node !== 0 && horsRacine.produit >= horsRacine.seuil,
      )
      j.cas(
        'et hors racine le REBASAGE SE REFUSE — il rendrait un offset local pour des origines de racine',
        // La tolérance est posée entre les DEUX colonnes mesurées ici (n°107) :
        //   · build livré                → `ecartPx` **0,0 px écran** (l'aller-
        //     retour du pan est exact ; `rebase` rend `null`) ;
        //   · garde `node !== 0` retiré  → `rebase` rend `{dx: 7,16·10¹², dy: 0}`
        //     et la pose ne revient pas : **1,0·10¹³ px écran**.
        // 0,05 px — un vingtième de pixel, invisible — est donc à quatorze
        // ordres de grandeur du défaut et au-dessus du bruit d'un f64.
        'rebaseAveugle rend null tant que node ≠ 0, MÊME le seuil franchi, et il n’écrit rien (< 0,05 px écran)',
        `rebase ${JSON.stringify(horsRacine.rebase)} · pose rendue à ${horsRacine.ecartPx.toExponential(1)} px écran`,
        horsRacine.rebase === null && horsRacine.ecartPx < 0.05,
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
      /**
       * ⚠️ ON TRANSLATE LA CAMÉRA AVANT DE MESURER, DES DEUX CÔTÉS. `planter`
       * recharge à l'origine et `poserZoom` ancre au CENTRE de la fenêtre :
       * sans pan, `|centre|` vaut EXACTEMENT 0 et le produit vaut 0 sous la
       * bonne formule COMME sous la fausse — l'assertion ne pouvait pas tomber
       * (mesuré : « racine 0.00e+0 → étage 1 0.00e+0 » sous le sabotage qu'elle
       * annonce voir). Le pan est le seul moyen de fabriquer un `|centre|`, et
       * il est RENDU dans le même evaluate, avant toute frame (n°102).
       */
      const PANS_MESURE = 3
      const panMesure = (n) =>
        page.evaluate((k) => {
          const E = window.__encre
          const c = E.camera
          for (let i = 0; i < k; i++) c.panDirect(-400, -250)
          const m = E.etageCam()
          for (let i = 0; i < k; i++) c.panDirect(400, 250)
          // Le RÉSIDU du rangement, rendu avec la mesure : un cas qui range
          // sans le dire demande qu'on le croie (n°102). C'est le produit
          // surveillé lui-même, relu après l'aller-retour — donc en px écran,
          // dans la même unité que la mesure qui précède.
          return { ...m, residu: E.etageCam().produitRebase }
        }, n)
      const avantP = await panMesure(PANS_MESURE)
      await poserZoom(page, 6e9)
      const apresP = await panMesure(PANS_MESURE)
      /**
       * ⚠️ LA MESURE QUI SÉPARE LES POLARITÉS — et elle ne sépare que si la
       * version FAUSSE dépasse le seuil ici, à cette translation-là (n°114 :
       * écrire la version fausse la plus plausible et vérifier que le banc la
       * voit). Cette version-là multiplierait la coordonnée LOCALE par le zoom
       * TOTAL, exactement le glissement d'unité de la butée ; ce qu'elle
       * rendrait se DÉRIVE de la sonde — le produit livré est `|centre| × zoom
       * LOCAL`, et `zoomTotal / zoomLocal` est le facteur de racine — sans
       * recopier la formule de production (n°66).
       */
      const produitFaux = apresP.produitRebase * (apresP.zoomTotal / apresP.zoomLocal)
      /**
       * ⚠️ LE SEUIL DU RÉSIDU EST LÂCHE, ET C'EST VOULU. Il ne mesure qu'une
       * chose : l'aller-retour du pan a-t-il RENDU la pose, ou le cas laisse-t-il
       * 1 200 px écran derrière lui pour les cas suivants (n°102) ? Trois
       * colonnes, toutes mesurées ici :
       *   · build livré                     racine 0,0 · étage **1,6·10⁻¹³**
       *   · formule du produit sabotée      étage **6,8·10⁻⁴** — c'est le MÊME
       *     résidu physique, lu à travers une sonde fausse (×2³²), pas un
       *     rangement raté ;
       *   · rangement réellement raté       ≈ **1,2·10³** (le pan non annulé).
       * 10⁻² px écran sépare donc le troisième cas des deux autres — et
       * surtout, il empêche cette PRÉMISSE de tomber en même temps que son
       * oracle : un banc dont la prémisse rougit dit « je n'ai pas pu mesurer »
       * là où il devrait dire « le produit a changé ».
       */
      const RESIDU_MAX = 1e-2
      j.cas(
        'prémisse · la translation donne au cas la PLACE de rougir, et elle est RANGÉE',
        `|centre| ≠ 0 à l’étage après ${PANS_MESURE} pans de 400×250 px, sous la version fausse le produit dépasserait le seuil, et l’aller-retour rend la pose (résidu < ${RESIDU_MAX} px écran des DEUX côtés)`,
        `produit ${apresP.produitRebase.toExponential(2)} · version fausse ${produitFaux.toExponential(2)} / seuil ${apresP.seuilRebase.toExponential(0)} · résidus racine ${avantP.residu.toExponential(1)} / étage ${apresP.residu.toExponential(1)} px écran`,
        apresP.produitRebase > 0 &&
          produitFaux >= apresP.seuilRebase &&
          avantP.residu < RESIDU_MAX &&
          apresP.residu < RESIDU_MAX,
      )
      j.cas(
        'le produit surveillé par le rebasage reste DANS son unité après la bascule',
        `|centre| × zoom en px écran < seuil ${apresP.seuilRebase.toExponential(0)} (la version fausse rendrait ${produitFaux.toExponential(2)} ici)`,
        `racine ${avantP.produitRebase.toExponential(2)} → étage ${apresP.node} ${apresP.produitRebase.toExponential(2)}`,
        apresP.node !== 0 && apresP.produitRebase < apresP.seuilRebase,
      )

      /* (c) le pan LONG À L'ÉTAGE — là où les coordonnées locales sont 2³² fois
         plus grandes que celles de la racine. */
      const PAS = 120
      for (let i = 0; i < PAS; i++) await page.evaluate(() => window.__encre.camera.panDirect(-400, -250))
      await dodo(page, 300)
      const pendant = await etageCam(page)
      const refus = await page.evaluate(() => window.__encre.camera.rebaseAveugle())
      j.cas(
        'pan LONG à l’étage : le rebasage se refuse ET n’avait rien à faire',
        'rebaseAveugle rend null, et le produit surveillé est resté sous le seuil (le refus ne masque pas un besoin réel)',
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
      // Un rite PROCHE (5·10⁹ ×300 = 1,5·10¹²) et non `rebaser()` (1,5·10¹² de
      // POSITION) : depuis A90, un rite qui arrondirait l'origine d'un enfant de
      // la racine (|ox − dx| ≥ 2³³) est REFUSÉ — or le nœud de ce banc est resté
      // près de l'ancienne origine. Le cas mesure la remontée, pas ce refus
      // (`banc:retour-noeud`, L). Mêmes champs rendus que la sonde.
      const rendu = await page.evaluate(() => {
        const X = window.__encre
        X.teleporter(0, 5e9, 2.5e9, 300)
        const avant = { x: X.camera.x, y: X.camera.y }
        X.app.ticker.update(performance.now())
        return { rebase: X.camera.x !== avant.x || X.camera.y !== avant.y, apres: { x: X.camera.x, y: X.camera.y } }
      })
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
      // trois zooms dont deux font basculer. Ce que la tranche doit prouver
      // ici, c'est qu'elle ne CHANGE RIEN à ce rendu-là — ni en mieux ni en
      // moins.
      //
      // ⚠️ ET CE QUE CE CAS NE PEUT PAS VOIR, dit une fois pour toutes (n°122) :
      // mesuré des DEUX côtés, ce moteur rend la fenêtre PLEINE aux trois
      // zooms — 72541/72541, c'est-à-dire saturée. La comparaison au témoin n'y
      // discrimine donc que la DISPARITION de l'encre, jamais un changement de
      // forme ou de position. Le bord, lui, se mesure au § 9bis.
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
          const px = (FEN[2] - FEN[0] + 1) * (FEN[3] - FEN[1] + 1)
          lignes.push(
            `z${z.toExponential(0)} node ${et.node} : témoin ${t.n} px → ${m.n} px (${((100 * m.n) / px).toFixed(0)} % de la fenêtre)`,
          )
        }
        j.cas(
          'et le RENDU en profondeur est INCHANGÉ par la tranche — témoin à l’appui',
          'mêmes px d’encre et même empreinte qu’avant la tranche, aux trois zooms, dont deux qui font basculer (fenêtre SATURÉE : ce cas ne voit que la disparition de l’encre — le bord est au § 9bis)',
          lignes.join(' · '),
          identique,
        )
      }
    }

    /* ══ 9bis. LE RENDU PROFOND VU SUR UN BORD — une fenêtre qui NE SATURE PAS ══ */
    {
      /**
       * ⚠️ POURQUOI CE § EXISTE. Le relevé profond du § 9 mesure une fenêtre
       * ENTIÈREMENT dans l'encre (72541/72541 des deux côtés) : il ne peut voir
       * que la disparition TOTALE, et rien de ce qui déplace, déforme ou ronge.
       * « Une fenêtre saturée ne peut plus rien dire » est la règle que le § des
       * zooms ordinaires s'impose plus haut (l.92-105) ; elle vaut ici aussi, et
       * un cas qui l'oublie est infalsifiable (n°123).
       *
       * Pour qu'une fenêtre discrimine, il lui faut un BORD — et en profondeur
       * le bord ne s'atteint pas en visant : à 10⁹, la demi-épaisseur du trait
       * (12 px monde) est à 1,2·10¹⁰ px de l'écran, et une erreur de 0,5 px
       * monde sur sa position en met 5·10⁸ à côté. On le SUIT donc : à chaque
       * palier de ×4, le bord est relocalisé DANS la fenêtre, ramené au centre
       * par un pan, et le zoom est ancré au centre. L'erreur résiduelle est
       * alors sous le pixel et le palier suivant ne peut que la quadrupler :
       * elle reste dans la fenêtre, par construction.
       *
       * Ce que ce § mesure : le TAUX DE REMPLISSAGE de `FEN`. Un bord franc qui
       * traverse son centre le met à ~0,5 ; il tombe à 0 si l'encre disparaît en
       * profondeur, et monte à 1 si elle sature. La prémisse de non-saturation
       * est ASSERTÉE à chaque palier retenu, avant l'oracle.
       *
       * ⚠️ ET CE QU'IL NE COUVRE PAS, dit ici plutôt que laissé à deviner. Le
       * zoom s'arrête à la BUTÉE du document (`RATIO_MAX × maxDrawZoom`, soit
       * 10¹¹ sur une planche tracée à zoom 1 — mesuré, pas supposé), et c'est
       * précisément le seuil à partir duquel le clip au visible de T3 compte :
       * désarmé, il ne change RIEN aux neuf premiers paliers et fait tomber le
       * dernier de 0,502 à 0,249. La couverture de ce mécanisme-là par ce
       * banc-ci vaut donc UN palier ; son garde reste `banc-zoom-profond.mjs`,
       * livré avec T3, qui va au-delà de cette butée.
       */
      await planter(page, cdp, SEMIS)
      const hexB = await couleur(page)
      /** Un seul export par sondage : le remplissage de `FEN` ET la position du
       * bord supérieur sur la colonne centrale, lus sur la même image. */
      const sonderBord = () =>
        page.evaluate(
          async ([f, h, tol, cx]) => {
            const E = window.__encre
            const b = await E.exporter({ cadre: 'vue', telecharger: false })
            if (!b.ok) return { erreur: `export refusé : ${b.refus}` }
            const v = parseInt(h.replace('#', ''), 16)
            const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
            const plein = (p) =>
              p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol
            let n = 0
            for (let y = f[1]; y <= f[3]; y++) for (let x = f[0]; x <= f[2]; x++) if (plein(E.exportPixel(x, y))) n++
            let haut = null
            for (let y = f[1]; y <= f[3]; y++) {
              if (plein(E.exportPixel(cx, y))) {
                haut = y
                break
              }
            }
            return { n, total: (f[2] - f[0] + 1) * (f[3] - f[1] + 1), haut, vide: haut === null, hautDansFenetre: haut !== null && haut > f[1] }
          },
          [FEN, hexB, TOL, CX],
        )
      const paliers = []
      // Les DEUX raisons de s'arrêter, comptées séparément : un « rien » qui
      // n'en nomme qu'une confirme l'hypothèse qu'on avait déjà (n°124).
      let arret = 'cible atteinte'
      for (let k = 0; k < 40; k++) {
        const s = await sonderBord()
        if (s.erreur !== undefined) {
          arret = s.erreur
          break
        }
        if (s.vide) {
          arret = `plus d’encre dans la fenêtre au palier ${k}`
          break
        }
        if (!s.hautDansFenetre) {
          arret = `bord perdu (fenêtre pleine par le haut) au palier ${k}`
          break
        }
        // ramener le bord au centre : le contenu descend de (CY − haut)
        await page.evaluate((dy) => window.__encre.camera.panDirect(0, dy), s.haut - CY)
        await dodo(page, 150)
        const et = await etageCam(page)
        if (et.zoomTotal >= BORD_ZOOM_MIN) {
          const apres = await sonderBord()
          paliers.push({
            zoom: et.zoomTotal,
            node: et.node,
            n: apres.n,
            total: apres.total,
            taux: apres.n / apres.total,
            butee: et.butee,
          })
        }
        if (et.zoomTotal >= BORD_ZOOM_CIBLE) {
          arret = 'cible atteinte'
          break
        }
        // La BUTÉE, lue de deux façons : le drapeau de la sonde, et le fait que
        // le zoom ne monte plus malgré un palier demandé. C'est le second qui
        // arrête la boucle, parce qu'il ne dépend d'AUCUNE sonde — et le
        // drapeau, lui, est imprimé palier par palier à côté du taux, pour que
        // la sortie dise elle-même s'ils s'accordent.
        const avantZoom = et.zoomTotal
        await page.evaluate(([cx, cy, f]) => window.__encre.camera.zoomAtDirect(cx, cy, f), [CX, CY, BORD_PALIER])
        await dodo(page, 250)
        const apresZoom = (await etageCam(page)).zoomTotal
        if (apresZoom <= avantZoom * 1.01) {
          arret = `butée du document à ${apresZoom.toExponential(1)} (plafond ${et.plafond.toExponential(1)})`
          break
        }
      }
      // `butee` est IMPRIMÉ à côté du taux : c'est la mesure qui doit dire
      // lequel des deux mécanismes a arrêté le suivi (le drapeau du document ou
      // le zoom qui ne monte plus), pas une phrase de commentaire.
      const dits = paliers
        .map((p) => `z${p.zoom.toExponential(1)}/n${p.node} ${(100 * p.taux).toFixed(0)} %${p.butee ? ' [butée]' : ''}`)
        .join(' · ')
      j.cas(
        'prémisse · le suivi de bord tient jusqu’en profondeur, et sa fenêtre NE SATURE PAS',
        // ⚠️ LARGE ici, FINE à l'oracle. Cette prémisse doit établir une seule
        // chose : la fenêtre a la PLACE de bouger (n°123), c'est-à-dire qu'elle
        // n'est ni pleine ni vide. Lui donner la bande fine de l'oracle la
        // ferait tomber en même temps que lui — et un défaut du produit se
        // lirait alors « le banc n'a pas pu mesurer » au lieu de « le produit a
        // changé ». La prémisse et l'oracle ne doivent pas tomber ensemble.
        `au moins ${BORD_PALIERS_MIN} paliers au-delà de ${BORD_ZOOM_MIN.toExponential(0)}, chacun rempli entre ${100 * BORD_PLACE[0]} % et ${100 * BORD_PLACE[1]} % de ses ${(FEN[2] - FEN[0] + 1) * (FEN[3] - FEN[1] + 1)} px — ni saturée, ni vide`,
        `${paliers.length} palier(s) · ${dits} · arrêt : ${arret}`,
        paliers.length >= BORD_PALIERS_MIN &&
          paliers.every((p) => p.taux > BORD_PLACE[0] && p.taux < BORD_PLACE[1]),
      )
      const profonds = paliers.filter((p) => p.zoom >= BORD_ZOOM_ASSERT)
      // La dérive se mesure contre le PREMIER palier suivi (bien avant la
      // bascule) : c'est le même bord, vu 10⁵ fois plus près.
      const reference = paliers.length > 0 ? paliers[0].taux : 0
      const derive = profonds.length === 0 ? 1 : Math.max(...profonds.map((p) => Math.abs(p.taux - reference)))
      j.cas(
        'le BORD de l’encre reste franc et centré à travers les bascules — mesuré, pas saturé',
        `à chaque palier au-delà de ${BORD_ZOOM_ASSERT.toExponential(0)} (donc après bascule), la fenêtre est remplie à ${100 * BORD_TAUX[0]}-${100 * BORD_TAUX[1]} % et ne DÉRIVE pas de plus de ${100 * BORD_DERIVE} points par rapport au premier palier suivi : l’encre profonde ne disparaît pas, ne noie pas la fenêtre, et ne se déforme pas`,
        profonds.length === 0
          ? `AUCUN palier au-delà de ${BORD_ZOOM_ASSERT.toExponential(0)} — arrêt : ${arret}`
          : `${profonds.map((p) => `z${p.zoom.toExponential(1)} node ${p.node} : ${p.n}/${p.total}`).join(' · ')} · dérive ${derive.toFixed(3)} (référence ${reference.toFixed(3)} à z${paliers[0].zoom.toExponential(1)})`,
        profonds.length > 0 &&
          profonds.every((p) => p.node !== 0 && p.taux > BORD_TAUX[0] && p.taux < BORD_TAUX[1]) &&
          derive < BORD_DERIVE,
      )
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
      // ⚠️ CE BANC-CI NE FAIT NAÎTRE AUCUN TRAIT HORS RACINE — et depuis la
      // levée de l'épingle (T2b-2/T4) ce n'est plus une impossibilité du
      // moteur, c'est un PARTAGE : « dessiner profond, recharger, l'encre est
      // là » est devenu un banc à part entière, `banc:naissance-profonde`. Ce
      // qu'il lui faut et que ce § ne peut pas offrir, c'est son DÉCOR : une
      // caméra portée à 10⁶ unités de l'origine du monde, sans quoi la racine
      // est elle-même assez exacte pour que le contraste ne mesure rien. (Et
      // NON PAS la persistance : le § 11ter juste dessous recharge déjà sans
      // `?seed=`, base vivante — l'écrire ici aurait été un commentaire qui
      // affirme l'inverse du fichier qui le porte, n°116/118.)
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
        'un lot de nœuds ILLISIBLES ne LÈVE pas au milieu d’un chargement',
        // T5a (B28) : le contrat de `charger` a changé — un TROU d’id est
        // TOLÉRÉ (l’entrée est rangée à sa place), un id déjà occupé et la
        // racine sont refusés (immuabilité). 17 entrées dont 13 mauvaises,
        // 4 acceptées (ids 1, 2, 7, 8), taille 9 (une BORNE, trous compris).
        '17 entrées dont 13 volontairement mauvaises : aucune exception, 13 refus pour 4 acceptées, taille 9',
        JSON.stringify(n.defensif),
        n.defensif?.erreur === null && n.defensif?.refuses === 13 && n.defensif?.taille === 9,
      )
      /**
       * ⚠️ ET « NE PAS PERDRE LES BONS » SE PROUVE PAR ENSEMBLES, PAS PAR
       * COMPTEURS. `refuses` et `taille` ne regardent pas le CONTENU (et
       * depuis T5a `taille` est une BORNE, trous compris — elle ne compte
       * même plus les acceptées) : en retirant le seul contrôle
       * d'existence du parent, l'ORPHELIN `{id:1, parent:99}` entre à la place
       * du bon nœud 1 — les deux compteurs ne bougent pas d'un cran, et la
       * table porte alors un nœud dont `chaine()` rend `null`, c'est-à-dire un
       * nœud dont l'encre ne se dessine plus. On asserte donc les ids, parents
       * et ORIGINES exacts (n°103 : par ensembles, jamais par cardinaux).
       *
       * La liste est chargée dans une table NEUVE construite depuis la page —
       * le constructeur du document lui-même, exercé avec les entrées du banc.
       * Elle est écrite DANS l'evaluate : sérialisée depuis Node, `undefined`,
       * `NaN` et `Infinity` ne traverseraient pas tels quels, et le banc ne
       * jouerait plus les classes qu'il annonce.
       */
      const lot = await page.evaluate(() => {
        const T = window.__encre.camera.table.constructor
        const t = new T()
        try {
          const refuses = t.charger([
            null,
            undefined,
            42,
            'nœud',
            {},
            { id: 1, parent: 0, ox: 'x', oy: 0 },
            { id: 1, parent: 0, ox: NaN, oy: 0 },
            { id: 1, parent: 0, ox: Infinity, oy: 0 },
            { id: 7, parent: 0, ox: 0.5, oy: 0.5 }, // ✓ TROU TOLÉRÉ (T5a, B28)
            { id: 1, parent: 99, ox: 0.5, oy: 0.5 }, // parent inconnu
            { id: '1', parent: 0, ox: 0.5, oy: 0.5 }, // id CHAÎNE
            { id: 1.5, parent: 0, ox: 0.5, oy: 0.5 }, // id NON ENTIER
            { id: 0, parent: 0, ox: 0, oy: 0 }, // la RACINE : occupée
            { id: 1, parent: 0, ox: 0.5, oy: 0.25 }, // ✓ bonne
            { id: 2, parent: 1, ox: 0.125, oy: 0 }, // ✓ enfant de la précédente
            { id: 2, parent: 0, ox: 9, oy: 9 }, // id DÉJÀ OCCUPÉ : immuable
            { id: 8, parent: 7, ox: 0.25, oy: 0 }, // ✓ enfant PAR-DELÀ le trou
          ])
          // La chaîne du plus profond jusqu'à la racine : `null` dirait que
          // l'encre de ce nœud ne peut plus se composer (camera.ts s'abstient
          // alors de dessiner plutôt que de dessiner à la racine). Celle du
          // nœud 8 traverse un TROU (3..6 absents) : c'est elle qui prouve
          // qu'une table lacunaire reste composable (T5a).
          return {
            refuses,
            taille: t.taille,
            entrees: t.entrees(),
            chaine: t.chaine(2, 0) !== null,
            chaineTrou: t.chaine(8, 0) !== null,
            erreur: null,
          }
        } catch (e) {
          return { erreur: String(e) }
        }
      })
      const clef = (o) => `${o.id}←${o.parent}@${o.ox},${o.oy}`
      const ATTENDUES = [
        { id: 1, parent: 0, ox: 0.5, oy: 0.25 },
        { id: 2, parent: 1, ox: 0.125, oy: 0 },
        { id: 7, parent: 0, ox: 0.5, oy: 0.5 },
        { id: 8, parent: 7, ox: 0.25, oy: 0 },
      ]
        .map(clef)
        .sort()
        .join(' ')
      const vues = (lot.entrees ?? []).map(clef).sort().join(' ')
      j.cas(
        '…et il ne fait pas perdre les BONS — les entrées acceptées sont exactement les quatre bonnes',
        `ids, parents et origines EXACTS : ${ATTENDUES}, et les chaînes des nœuds 2 et 8 (à travers le TROU) se composent`,
        `acceptées ${vues || '(aucune)'} · chaîne ${lot.chaine} · chaîne-trou ${lot.chaineTrou} · erreur ${lot.erreur}`,
        lot.erreur === null && vues === ATTENDUES && lot.chaine === true && lot.chaineTrou === true,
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

    /* ══ 11ter. ET LA RÈGLE EST APPELÉE AU CHARGEMENT, PAS SEULEMENT DÉFINIE ══ */
    {
      /**
       * ⚠️ LE CAS CI-DESSUS EXERCE LA FONCTION PURE — il resterait vert si plus
       * personne ne l'APPELAIT. Mesuré : remplacer `ndRestaure(r.nd)` par
       * `r.nd ?? 0` au site d'appel du chargement laisse tout le banc vert,
       * parce qu'aucun cas n'ouvre de document portant un `nd` (la prémisse du
       * § 11 asserte au contraire `ndInconnus === 0`, et `?seed=1` coupe la
       * persistance). On traverse donc le seul chemin qui INSTALLE la règle :
       * le chargement d'un document depuis IndexedDB.
       *
       * ⚠️ Par IndexedDB et pas par un `.encre` : le lecteur de fichier ne
       * porte pas `nd` sur ses traits, cette voie-là ne prouverait rien.
       *
       * TROIS classes de `nd` sur le disque, parce qu'elles ont trois
       * conséquences différentes et que chacune a son compteur — un compteur
       * unique ne dirait pas laquelle a joué (n°124) :
       *   · `1`   entier valide, nœud présent    → conservé
       *   · `"1"` chaîne (le champ est déclaré `number`, le disque n'en sait
       *           rien) → rabattu sur la racine, SANS compter : ce n'est pas un
       *           nœud inconnu, c'est une valeur qui n'est pas un `nd`
       *   · `7`   entier absent de la table      → PRÉSERVÉ hors session et
       *           compté (`ndPreserves`) — T5a (B28) : sur la BASE, le
       *           rabattement réécrivait la perte au premier autosave ; le
       *           trait reste sur le disque, l'état est annoncé, la sortie
       *           est le réimport d'un fichier sain
       */
      await recharger(page, { query: '' }) // sans `?seed` : la persistance ÉCRIT
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 24)
      for (const dy of [-120, 0, 120]) {
        const pts = segment(300, CY + dy, 900, CY + dy, 24, 0.9)
        const g = await obstacle(page, pts)
        if (g !== null) throw new Error(`le trait ne va pas au canvas : ${g}`)
        await geste(cdp, pts, { type: 'pen' })
        await dodo(page, 200)
      }
      await dodo(page, 2500) // l'autosave est débouncée à 800 ms, hors chemin chaud
      /** La base n'est pas DEVINÉE : on prend celle qui porte réellement les
       * traits (la galerie peut en nommer une autre), et le banc DIT laquelle. */
      const ecrit = await page.evaluate(
        (nds) =>
          new Promise((resolve) => {
            const fini = (v) => resolve(v)
            indexedDB.databases().then((bases) => {
              const noms = bases.map((b) => b.name).filter((n) => typeof n === 'string')
              const essayer = (i) => {
                if (i >= noms.length) return fini({ erreur: `aucune base porteuse de traits parmi ${noms.join(', ') || '(aucune)'}` })
                const req = indexedDB.open(noms[i])
                req.onerror = () => essayer(i + 1)
                req.onsuccess = () => {
                  const db = req.result
                  if (!db.objectStoreNames.contains('strokes') || !db.objectStoreNames.contains('meta')) {
                    db.close()
                    return essayer(i + 1)
                  }
                  const tx = db.transaction(['strokes', 'meta'], 'readwrite')
                  const st = tx.objectStore('strokes')
                  const tout = st.getAll()
                  tout.onsuccess = () => {
                    const recs = tout.result.slice().sort((a, b) => a.id - b.id)
                    if (recs.length < nds.length) {
                      tx.abort()
                      db.close()
                      return essayer(i + 1)
                    }
                    for (let k = 0; k < nds.length; k++) {
                      recs[k].nd = nds[k]
                      st.put(recs[k])
                    }
                    // La table des nœuds va avec : sans elle, `1` serait
                    // INCONNU lui aussi et les trois classes se confondraient.
                    tx.objectStore('meta').put([{ id: 1, parent: 0, ox: 0.5, oy: 0.25 }], 'noeuds')
                  }
                  tx.oncomplete = () => {
                    // ⚠️ ON RELIT LE STORE, on ne recopie pas ce qu'on vient
                    // d'écrire. Rendre le tableau demandé ferait dire à la
                    // prémisse « j'ai donné l'ordre », pas « la condition est
                    // créée » (n°102) : une écriture avortée ou un `put`
                    // silencieusement refusé passerait au vert.
                    const tx2 = db.transaction('strokes', 'readonly')
                    const relu = tx2.objectStore('strokes').getAll()
                    relu.onsuccess = () => {
                      const recs = relu.result.slice().sort((a, b) => a.id - b.id)
                      db.close()
                      // Les `nd` relus sont dits AVEC leur type : « 1 » et 1
                      // s'écrivent pareil, et c'est justement ce que le cas sépare.
                      fini({
                        base: noms[i],
                        traits: recs.length,
                        surDisque: recs
                          .slice(0, nds.length)
                          .map((r) => (typeof r.nd === 'string' ? `"${r.nd}"` : String(r.nd))),
                      })
                    }
                    relu.onerror = () => {
                      db.close()
                      fini({ erreur: `relecture impossible : ${String(relu.error)}` })
                    }
                  }
                  tx.onerror = () => {
                    db.close()
                    fini({ erreur: String(tx.error) })
                  }
                }
              }
              essayer(0)
            })
          }),
        [1, '1', 7],
      )
      j.cas(
        'prémisse · un document PORTANT des `nd` est bien écrit sur le disque',
        'les 3 traits sont dans la base, et la RELECTURE du store y retrouve les trois `nd` posés : 1, « 1 » (chaîne), 7',
        JSON.stringify(ecrit),
        ecrit.erreur === undefined &&
          ecrit.traits === 3 &&
          JSON.stringify(ecrit.surDisque) === JSON.stringify(['1', '"1"', '7']),
      )
      await recharger(page, { query: '' })
      await dodo(page, 800)
      const relu = await page.evaluate(() => {
        const E = window.__encre
        const v = E.strokes.filter((s) => !s.deleted).sort((a, b) => a.id - b.id)
        const n = E.noeuds()
        return {
          // ⚠️ `nd` est ABSENT du record quand il vaut 0 — la racine ne s'écrit
          // pas (leçon n°80 : un document d'avant la phase 2 se relit à
          // l'identique). « Rabattu sur la racine » se lit donc « absent OU 0 »,
          // et le TYPE se relève à part : c'est lui qui trahirait une chaîne
          // qui aurait traversé.
          nds: v.map((s) => s.nd ?? 0),
          types: v.map((s) => (s.nd === undefined ? 'absent' : typeof s.nd)),
          traits: v.length,
          ndInconnus: n.ndInconnus,
          ndPreserves: n.ndPreserves,
          taille: n.taille,
        }
      })
      j.cas(
        'prémisse · le document est bien RELU (2 traits en session, 1 préservé, la table est là)',
        // T5a : le trait à nd 7 n'entre plus en session — il est PRÉSERVÉ sur
        // le disque (le rabattement d'avant réécrivait la perte en 800 ms).
        '2 traits rechargés + 1 préservé, table de 2 (racine + le nœud 1)',
        `traits ${relu.traits} · préservés ${String(relu.ndPreserves)} · table ${relu.taille}`,
        relu.traits === 2 && relu.ndPreserves === 1 && relu.taille === 2,
      )
      j.cas(
        'la règle de relecture d’un `nd` est APPLIQUÉE au chargement — et rien n’est jeté ni réécrit',
        'nd 1 conservé, « 1 » rabattu sur la racine SANS être compté (ndInconnus 0), 7 PRÉSERVÉ hors session (ndPreserves 1) ; aucun `nd` de session n’est autre chose qu’un nombre',
        `nds ${JSON.stringify(relu.nds)} (${relu.types.join('/')}) · ndInconnus ${relu.ndInconnus} · ndPreserves ${String(relu.ndPreserves)}`,
        relu.nds.length === 2 &&
          relu.nds[0] === 1 &&
          relu.nds[1] === 0 &&
          relu.types.every((t) => t === 'number' || t === 'absent') &&
          relu.ndInconnus === 0 &&
          relu.ndPreserves === 1,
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
