/**
 * BANC DE LA PROFONDEUR SANS BORNE (zoom ∞, phase 2, T4) — la descente n'a plus
 * de constante qui l'arrête, et l'encre ANCIENNE est rendue par son ARÊTE
 * EXACTE (`evaluerArete`, `src/etage.ts` §6.6).
 *
 * Il fait suite à `banc:naissance-profonde`, dont le § 10 gravait exactement ce
 * que T4 retire : « le garde-fou borne Δ à 1 ». Ici Δ monte jusqu'à ce que le
 * DOMAINE du f64 refuse la marche suivante, et rien d'autre ne l'arrête.
 *
 * ═══════════ CE QU'IL MESURE, ET CE QU'IL A FALLU APPRENDRE POUR ═══════════
 *
 * ⚠️ **ON NE PEUT PAS SAUTER À 10^40 : IL FAUT Y DESCENDRE EN DESSINANT.** La
 * butée du document (`RATIO_MAX × maxDrawZoom`, constat n°22) ne s'ouvre que
 * sous de l'encre qui la mérite — c'est sa raison d'être. Le banc trace donc à
 * CHAQUE palier, ce qui est aussi le vrai cas d'usage du chantier (§6.7 : « la
 * richesse vient de dessiner à chaque profondeur »).
 *
 * ⚠️ **ET ON NE PEUT PAS MONTER DE DIX DÉCADES D'UN COUP.** Le zoom se fait
 * VERS un point d'écran ; recentrer un bord à ±1 px puis multiplier par 10^11
 * l'enverrait à 10^11 px de l'écran. Le pas est de ×100 : une erreur de
 * recentrage d'un pixel y reste un déplacement de 100 px, donc à l'écran.
 *
 * ⚠️ **ET IL FAUT ATTENDRE LA BASCULE.** Une par frame ; un saut de zoom
 * programmé en demande plusieurs. Lu trop tôt, le zoom LOCAL est encore hors de
 * sa bande, et un trait tracé là-dessus porte un `drawZoom` gonflé de 2³² — le
 * banc mesurerait une profondeur qu'il aurait lui-même fabriquée. (Mesuré au
 * premier run de ce fichier : « 40 décades · étage 2 ».)
 *
 * ═══════════════════════════ LES DEUX TEMPS ═══════════════════════════
 *
 * **TEMPS 1 — L'ACCORD DES DEUX RENDUS AU SEUIL.** Une bande d'encre, la caméra
 * posée sur son BORD, puis huit paliers : au huitième, `log₂ zoomₐ` franchit
 * `SEUIL_EXACT` et 2b prend la main. La sonde publie alors la distance signée
 * ancre→bord ; divisée par le ratio, elle dit **de combien 2b et le
 * tessellateur diffèrent, en unité de dessin**. C'est LE chiffre de la tranche,
 * et il est minuscule — mais multiplié par le ratio il fait des milliards de
 * pixels : c'est pourquoi l'encre ancienne se voit alors comme de l'UNI, ce que
 * le §6.7 annonçait déjà (« on voit de l'uni ou une arête exacte »).
 *
 * **TEMPS 2 — LA DESCENTE SANS BORNE.** Décor neuf : une bande en DIAGONALE, et
 * la caméra posée dans le VIDE de sa boîte englobante. Vingt paliers de ×100
 * mènent à 10^40 ; à chacun on dessine, et l'encre fraîche se compte à l'écran.
 * L'encre ancienne y est rendue par 2b, qui répond « vide » — la bonne réponse,
 * et la seule qui laisse le fond visible pour compter le reste.
 *
 * **LES TROIS RÉPONSES et LE PIXEL** se démontrent en arithmétique pure, par
 * `__encre.etage()` rejoué EN PAGE (donc sur CE build) : 200 pas d'un pixel à
 * Δ=3 et Δ=10, tous résolus, et le sabotage `arete-naive` qui les fige.
 *
 * ⚠️ SANS `?seed=` — la persistance doit vivre. Le contexte Playwright fournit
 * une IndexedDB VIERGE et ÉPHÉMÈRE, sur un port qui n'est pas celui de Reda.
 */

import { gunzipSync, gzipSync } from 'node:zlib'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, etat, obstacle, recharger, reglerTaille } from './pilote.mjs'

const W = 1280
const H = 800
const CX = 640
const CY = 400

/** Le plafond du zoom du document : `RATIO_MAX` de `main.ts` (même idiome que
 * `banc:naissance-profonde`). */
const RATIO_MAX = 1e11

/* Démonter/refermer un `.encre` — l'idiome de `banc:encre-noeuds`, repris pour
 * FABRIQUER le document d'étage 31 du cas « garde de domaine » (on ne peut pas
 * y descendre en 20 paliers, et la téléportation est T5). */
const ENTETE = 12
const MAGIE = 'ENCREDOC'
function ouvrirEncre(b64) {
  const buf = gunzipSync(Buffer.from(b64, 'base64'))
  const magie = buf.subarray(0, 8).toString('latin1')
  if (magie !== MAGIE) throw new Error(`signature « ${magie} »`)
  const lenJson = buf.readUInt32LE(8)
  const manifeste = JSON.parse(buf.subarray(ENTETE, ENTETE + lenJson).toString('utf8'))
  return { manifeste, points: buf.subarray(ENTETE + lenJson) }
}
function fermerEncre(manifeste, points) {
  let json = Buffer.from(JSON.stringify(manifeste), 'utf8')
  const bourre = (4 - ((ENTETE + json.length) % 4)) % 4
  if (bourre > 0) json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
  const buf = Buffer.alloc(ENTETE + json.length + points.length)
  buf.write(MAGIE, 0, 'latin1')
  buf.writeUInt32LE(json.length, 8)
  json.copy(buf, ENTETE)
  points.copy(buf, ENTETE + json.length)
  return gzipSync(buf).toString('base64')
}

/** LOIN DE L'ORIGINE DU MONDE — même valeur et même raison qu'au banc de la
 * naissance profonde : à |x| = 10⁶ l'ulp d'un f64 vaut 2,3·10⁻¹⁰ unité, ce qui
 * est cinquante fenêtres au seuil de 2b. Près de zéro il n'y aurait rien à
 * corriger, donc rien à mesurer. */
const LOIN = 1e6

/** Pas de zoom entre deux paliers, et nombre de paliers. 20 × ×100 = 10^40. */
const PAS = 100
const PALIERS = 20
/** Palier où `log₂ zoomₐ` franchit `SEUIL_EXACT` pour de l'encre tracée à ×1 :
 * 2⁴⁸ ≈ 2,8·10¹⁴, donc entre ×10¹⁴ et ×10¹⁶. */
const PALIER_SEUIL = 8

/** Colonne de mesure du bord et fenêtre verticale du balayage (temps 1). */
const COL = CX
const SCAN_Y0 = 260
const SCAN_Y1 = 620
const BORD_Y = CY

/** L'ACCORD DES DEUX RENDUS, en unité de DESSIN. 10⁻⁵ px de dessin est un
 * plancher très lâche par rapport au mesuré (2,3·10⁻⁷) : le cas dit « les deux
 * modèles décrivent le même bord », pas « ils sont identiques au bit ». */
const ACCORD_MAX = 1e-5

/** Temps 2 : le point de plongée, dans le VIDE de la boîte de la diagonale. */
const DIVE_X = 900
const DIVE_Y = 260
/** Zone d'encre FRAÎCHE, au-dessus du point de plongée : au palier suivant elle
 * est à cent écrans d'ici, elle ne peut donc pas se compter deux fois. */
const FRAIS = { x0: 800, x1: 1000, y0: 150, y1: 220 }
const FRAIS_MIN = 60

/** Droiture et détection du bord (§4.1). */
const SIGMA_MAX = 0.5
const COLONNES_MIN = 198
const BORD_TOL = 2

const CAS_TOTAL = 26
let joues = 0
let nonJoues = 0

/* ─────────────────────────────── outillage ─────────────────────────────── */

const dodo = async (page, ms = 350) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

const etageCam = (page) => page.evaluate(() => window.__encre.etageCam())
const sonde = (page) => page.evaluate(() => window.__encre.reancrage())
const decades = (e) => (e.log2 * Math.LN2) / Math.LN10

/** Zoom ×`f` VERS un point d'écran, sans geste — `zoomAtDirect` est l'écrivain
 * direct, celui que le pincement emprunte, et le seul par lequel la bascule
 * d'étage soit réellement exercée. */
const zoomer = async (page, f, px, py) => {
  await page.evaluate(
    ([x, y, ff]) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(x, y, ff)
    },
    [px, py, f],
  )
  await dodo(page, 250)
}

/**
 * UN PAN VERTICAL, exprimé EN DÉPLACEMENT DE L'IMAGE et non de la caméra.
 *
 * ⚠️ LE SIGNE A ÉTÉ PRIS SUR LE FAIT PAR CE BANC : `panDirect` bouge la CAMÉRA,
 * donc l'image va dans l'autre sens, et le recentrage éloignait le bord au lieu
 * de l'amener (mesuré : 505 → 610 pour une cible à 400).
 */
const panImage = async (page, dy) => {
  await page.evaluate((d) => {
    const c = window.__encre.camera
    c.stopGlide()
    c.panDirect(0, -d)
  }, dy)
  await dodo(page, 200)
}

/** ATTEND QUE L'ÉTAGE AIT FINI DE DESCENDRE — voir l'en-tête : sans elle, le
 * banc fabrique la profondeur qu'il croit mesurer. */
const stabiliser = async (page, tours = 30) => {
  for (let i = 0; i < tours; i++) {
    const e = await page.evaluate(() => window.__encre.etageCam())
    if (e.zoomLocal < 2 ** 32 && e.zoomLocal >= 2 ** -4) return i
    await frame(page, 4)
  }
  return tours
}
/** …ET ELLE NE PEUT PLUS ÉCHOUER EN SILENCE : chaque palier NOTE son zoom
 * local, et un cas unique asserte que tous sont restés dans la bande — un
 * palier hors bande porte un `drawZoom` gonflé de 2³², c'est-à-dire que le
 * banc mesurerait une profondeur qu'il a fabriquée (l'en-tête, mesuré au
 * premier run). La bande est CELLE de `stabiliser`, mot pour mot. Le TOTAL
 * des relevés est COMPTÉ, jamais affiché en dur (n°109 : un « 30/30 » écrit
 * tel quel resterait vert si des appels disparaissaient) — le verdict exige
 * le compte ET la vacuité des hors-bande. */
const horsBande = []
let bandeReleves = 0
const noterBande = (ou, zl) => {
  bandeReleves++
  if (!(zl < 2 ** 32 && zl >= 2 ** -4)) horsBande.push(`${ou}: ${zl.toExponential(2)}`)
}

/**
 * LE BORD, CHERCHÉ SUR L'ÉCRAN — première ligne d'encre en descendant, colonne
 * par colonne, sur `n` colonnes centrées. Un SEUL export par appel, et le fond
 * est LU (jamais une constante) : le thème peut le changer sous le banc.
 */
const chasserBord = (page, n = 200) =>
  page.evaluate(
    async ([col, y0, y1, nn]) => {
      const E = window.__encre
      const r = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!r.ok) return { erreur: `export refusé : ${r.refus}`, y: -1, colonnes: 0, sigma: -1 }
      const fond = E.exportPixel(2, 2)
      if (fond === null) return { erreur: 'fond illisible', y: -1, colonnes: 0, sigma: -1 }
      const encre = (x, y) => {
        const p = E.exportPixel(x, y)
        if (p === null) return false
        return Math.max(Math.abs(p[0] - fond[0]), Math.abs(p[1] - fond[1]), Math.abs(p[2] - fond[2])) > 24
      }
      const ys = []
      for (let k = 0; k < nn; k++) {
        const x = col - (nn >> 1) + k
        let vu = -1
        for (let y = y0; y <= y1; y++) {
          if (encre(x, y)) {
            vu = y
            break
          }
        }
        if (vu >= 0) ys.push(vu)
      }
      if (ys.length === 0) return { y: -1, colonnes: 0, sigma: -1 }
      const moy = ys.reduce((a, b) => a + b, 0) / ys.length
      const va = ys.reduce((a, b) => a + (b - moy) * (b - moy), 0) / ys.length
      return { y: moy, colonnes: ys.length, sigma: Math.sqrt(va) }
    },
    [COL, SCAN_Y0, SCAN_Y1, n],
  )

/** L'encre dans une zone donnée — un compte de pixels non-fond, jamais un
 * compteur de meshes (n°48 : « visible » se prouve sur l'image). */
const pixelsZone = (page, z) =>
  page.evaluate(
    async ([x0, x1, y0, y1]) => {
      const E = window.__encre
      const r = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!r.ok) return -1
      const fond = E.exportPixel(2, 2)
      if (fond === null) return -1
      let n = 0
      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const p = E.exportPixel(x, y)
          if (p === null) continue
          if (Math.max(Math.abs(p[0] - fond[0]), Math.abs(p[1] - fond[1]), Math.abs(p[2] - fond[2])) > 24) n++
        }
      }
      return n
    },
    [z.x0, z.x1, z.y0, z.y1],
  )

/** Un tracé, avec sa garde d'obstacle : un geste qui tombe sur la barre
 * d'outils ne dessine rien, et le banc mesurerait l'absence d'un trait qu'il
 * croit avoir tracé. */
async function tracer(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) return gene
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 320)
  return null
}

/** Emmène la caméra LOIN de l'origine du monde, à zoom 1, sans inertie. */
const allerLoin = (page, v) =>
  page.evaluate((L) => {
    const c = window.__encre.camera
    c.stopGlide()
    c.zoomAtDirect(640, 400, 1 / c.tzoom)
    c.x = L
    c.y = L
    c.tx = L
    c.ty = L
  }, v)

await jouer('BANC DE LA PROFONDEUR SANS BORNE (zoom ∞, T4)', async (j) => {
  const cas = (...a) => {
    joues++
    return j.cas(...a)
  }
  const abandonner = (raison) => {
    nonJoues = CAS_TOTAL - joues
    j.note(`${raison} — les ${nonJoues} cas suivants n’ont PAS été joués`)
  }
  let { page, cdp, erreurs, fermer } = await ouvrir({ query: '', w: W, h: H })
  let erreursTemps1 = []
  try {
    /* ══════ 0. L'ARITHMÉTIQUE, REJOUÉE DANS CE BUILD ══════ */
    const auto = await page.evaluate(() => ({
      etage: window.__encre.etage(),
      exact: window.__encre.exact(),
      sab: window.__encre.etage('arete-naive'),
    }))
    const bilanDe = (t) => {
      const m = /(\d+) OK · (\d+) KO/.exec(t)
      return m === null ? { ok: -1, ko: -1 } : { ok: +m[1], ko: +m[2] }
    }
    const bE = bilanDe(auto.etage)
    const bX = bilanDe(auto.exact)
    const bS = bilanDe(auto.sab)
    const lignes2b = auto.etage.split('\n').filter((l) => l.includes(' 2b · '))
    cas(
      'L’ARITHMÉTIQUE EXACTE tient DANS CE BUILD · 2b résout le pixel à Δ=3 et Δ=10',
      '0 KO pour etage.ts comme pour exact.ts, et 3 cas 2b joués',
      `${bE.ok} OK · ${bE.ko} KO (etage) · ${bX.ok} OK · ${bX.ko} KO (exact) · ${lignes2b.length} cas 2b`,
      bE.ko === 0 && bX.ko === 0 && lignes2b.length === 3,
    )
    // La ligne se trouve par son CONTENU, jamais par son RANG dans la sortie
    // d'`etageSelfTest` (n°120 : un cas inséré avant elle changerait le verdict
    // d'un cas qui ne le vise pas).
    const troisReponses = lignes2b.find((l) => l.includes('les TROIS réponses'))
    cas(
      '…et les TROIS réponses de 2b existent (plein, vide, arête)',
      'le cas « les TROIS réponses » est vert — trouvé par son contenu, pas par son rang',
      (troisReponses ?? 'ligne absente').trim(),
      troisReponses !== undefined && troisReponses.trimStart().startsWith('·'),
    )
    /**
     * ⚠️ LA CONTRE-PREUVE ÉPINGLE **LES CAS 2b** NOMMÉMENT. Asserter
     * `ko === 0` sur tout `etage.ts` laisserait un sabotage qui casse un cas
     * VOISIN (et pas le bord) faire tomber la contre-preuve à la place des
     * cas qu'elle vise — elle prouverait « quelque chose rougit », pas « le
     * bord cesse de répondre au pixel ».
     */
    const sab2b = auto.sab.split('\n').filter((l) => l.includes(' 2b · '))
    const sab2bRouges = sab2b.filter((l) => l.trimStart().startsWith('✗')).length
    cas(
      'contre-preuve · sans les expansions, LES CAS 2b répondraient quand même au pixel',
      'aucun des 3 cas 2b ne tombe sous `arete-naive` — ce cas DOIT tomber, et par EUX',
      `${sab2bRouges}/${sab2b.length} cas 2b rouges sous sabotage (bilan global : ${bS.ok} OK · ${bS.ko} KO)`,
      sab2b.length === 3 && sab2bRouges === 0,
      { contrePreuve: true },
    )

    /* ══════ TEMPS 1 — L'ACCORD DES DEUX RENDUS AU SEUIL ══════ */
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 18)
    await allerLoin(page, LOIN)
    await dodo(page, 300)
    const obs = await tracer(page, cdp, segment(60, CY + 120, 1220, CY + 120, 60, 0.9))
    if (obs !== null) {
      abandonner(`le tracé de la bande a été gêné (${obs})`)
      return
    }
    const bord0 = await chasserBord(page, 200)
    cas(
      'prémisse · une bande d’encre à ×1, bord DROIT et détecté',
      `≥ ${COLONNES_MIN}/200 colonnes, σ ≤ ${SIGMA_MAX} px`,
      JSON.stringify(bord0),
      bord0.colonnes >= COLONNES_MIN && bord0.sigma >= 0 && bord0.sigma <= SIGMA_MAX,
    )
    if (!(bord0.colonnes >= COLONNES_MIN)) {
      abandonner('sans bord à ×1, aucun palier ne peut être recentré')
      return
    }
    await panImage(page, BORD_Y - Math.round(bord0.y))
    const bord1 = await chasserBord(page, 200)
    cas(
      'prémisse · le bord est recentré à l’écran',
      `${BORD_Y} ± ${BORD_TOL} px`,
      `y ${bord1.y.toFixed(2)} · ${bord1.colonnes}/200 colonnes`,
      Math.abs(bord1.y - BORD_Y) <= BORD_TOL,
    )
    const t1 = []
    for (let k = 1; k <= PALIER_SEUIL; k++) {
      await zoomer(page, PAS, COL, BORD_Y)
      await stabiliser(page)
      // ⚠️ ON DESSINE ICI AUSSI, ET C'EST OBLIGATOIRE : sans encre à ce palier,
      // la butée du document reste à `RATIO_MAX × 1` = 10^11 et le seuil de 2b
      // (2⁴⁸ ≈ 10^14,4) n'est jamais atteint. Le premier run de cette version
      // s'est arrêté à 10^11 et le temps 1 ne mesurait rien. Le trait est posé
      // LOIN de la colonne de mesure, et il quitte l'écran au palier suivant.
      await tracer(page, cdp, segment(170, 210, 290, 210, 24, 0.9))
      const b = await chasserBord(page, 200)
      const e = await etageCam(page)
      const s = await sonde(page)
      noterBande(`t1-p${k}`, e.zoomLocal)
      if (b.colonnes >= COLONNES_MIN) await panImage(page, BORD_Y - Math.round(b.y))
      t1.push({
        k,
        dec: +decades(e).toFixed(1),
        cols: b.colonnes,
        sigma: +b.sigma.toFixed(2),
        aretes: s.aretes,
        ev: s.areteEvals,
        mg: s.areteMarge,
      })
    }
    const avantSeuil = t1[PALIER_SEUIL - 2]
    const auSeuil = t1[PALIER_SEUIL - 1]
    cas(
      'LA LOUPE tient jusqu’au seuil · le bord ancien est suivi, DROIT, palier après palier',
      `bord détecté et σ ≤ ${SIGMA_MAX} px aux ${PALIER_SEUIL - 1} paliers sous le seuil`,
      JSON.stringify(t1.slice(0, PALIER_SEUIL - 1).map((r) => [r.dec, r.cols, r.sigma])),
      t1.slice(0, PALIER_SEUIL - 1).every((r) => r.cols >= COLONNES_MIN && r.sigma >= 0 && r.sigma <= SIGMA_MAX),
    )
    cas(
      'prémisse · au palier du seuil, c’est bien 2b qui a pris la main',
      '0 arête juste avant, ≥ 1 juste après, avec des évaluations comptées',
      `à 10^${avantSeuil.dec} : ${avantSeuil.aretes} arête(s) · à 10^${auSeuil.dec} : ${auSeuil.aretes} arête(s), ${auSeuil.ev} évaluations`,
      avantSeuil.aretes === 0 && auSeuil.aretes >= 1 && auSeuil.ev >= 1,
    )
    /**
     * ═══ LE CHIFFRE DE LA TRANCHE ═══
     * La marge est la distance signée ancre→bord SELON 2b, en px écran. La
     * caméra ayant été posée sur le bord TESSELLÉ au palier précédent, cette
     * distance EST l'écart entre les deux modèles. Divisée par le ratio, elle
     * s'exprime en unité de dessin — la seule où le chiffre soit comparable.
     */
    const ratio = 10 ** auSeuil.dec
    const ecartDessin = Math.abs(auSeuil.mg) / ratio
    cas(
      'LES DEUX RENDUS DÉCRIVENT LE MÊME BORD · à 10⁻⁵ px de dessin près',
      `écart 2b ↔ tessellateur < ${ACCORD_MAX} unité de dessin`,
      `${ecartDessin.toExponential(3)} unité de dessin (soit ${auSeuil.mg.toExponential(3)} px d’écran à 10^${auSeuil.dec})`,
      ecartDessin > 0 && ecartDessin < ACCORD_MAX,
    )
    cas(
      '…MAIS multiplié par le ratio, ce même écart fait des milliards de pixels',
      '> 10³ px d’écran au seuil — d’où l’encre ancienne vue en UNI (§6.7)',
      `${Math.abs(auSeuil.mg).toExponential(3)} px d’écran`,
      Math.abs(auSeuil.mg) > 1e3,
    )
    /**
     * ⚠️ LA CONSÉQUENCE VISIBLE DE B21, À L'IMAGE — ce cas DOCUMENTE le
     * comportement livré, il ne le défend pas : au seuil, le bord que la loupe
     * suivait colonne par colonne cesse d'exister à l'écran (2b place le sien
     * à des milliards de px — le cas au-dessus), et l'encre ancienne devient
     * de l'UNI. On ne peut plus NAVIGUER jusqu'au bord en plongeant. Les deux
     * remèdes chiffrés (a)/(b) sont au registre (B21/B22) et l'arbitrage
     * appartient à Reda ; le jour où l'un d'eux atterrit, ce cas TOMBE et se
     * reclasse avec lui.
     */
    cas(
      'B21 · LA CONSÉQUENCE VISIBLE : au seuil, le bord ancien a disparu de l’écran (UNI)',
      `< ${COLONNES_MIN}/200 colonnes vivantes au palier du seuil — l’arbitrage (a)/(b) appartient à Reda`,
      `${auSeuil.cols}/200 colonnes · σ ${auSeuil.sigma}`,
      auSeuil.cols < COLONNES_MIN,
    )

    /* ══════ TEMPS 2 — LA DESCENTE SANS BORNE ══════ */
    /**
     * DÉCOR NEUF, INSTRUMENT — et c'est un correctif du banc, pas du produit.
     * `recharger` n'est qu'un `page.goto` DANS LE MÊME CONTEXTE Playwright :
     * la persistance restant VIVANTE tout du long (voir l'en-tête, « SANS
     * `?seed=` »), et le temps 1 dessinant huit paliers avec des attentes qui
     * dépassent largement le débounce d'autosave (800 ms), le rechargement
     * ramène TOUJOURS les traits du temps 1 — mesuré, pas hypothétique : 7 à 8
     * traits résiduels à chaque run. Un `?seed=` couperait la persistance que
     * le disque de la fin du fichier (« LE DISQUE », B20) a justement besoin
     * de trouver vivante. La seule vraie ardoise vierge, SANS toucher à ce
     * qu'exige la suite, est un contexte Playwright FRAIS — exactement ce que
     * le tout premier `ouvrir()` de ce fichier fournissait déjà (« IndexedDB
     * VIERGE ET ÉPHÉMÈRE ») avant que le temps 1 n'y écrive quoi que ce soit.
     */
    erreursTemps1 = erreurs
    await fermer()
    ;({ page, cdp, erreurs, fermer } = await ouvrir({ query: '', w: W, h: H }))
    await dodo(page, 800)
    /**
     * LA PRÉMISSE DU DÉCOR S'ASSERTE TOUJOURS, ELLE NE SE SUPPOSE PAS — même
     * après le correctif ci-dessus : un contexte neuf qui ne le serait plus
     * (régression du harnais) doit se voir ici, pas plus loin dans la
     * descente. Vérité document (n°48) : `strokes[]`, jamais l'écran.
     */
    const decor2 = await etat(page)
    cas(
      'prémisse · le décor du temps 2 est NEUF (le rechargement n’a rien ramené du temps 1)',
      '0 trait vivant après recharger',
      `${decor2.traits} trait(s)`,
      decor2.traits === 0,
    )
    if (decor2.traits !== 0) {
      abandonner('le décor du temps 2 est sale (la persistance a ramené le temps 1)')
      return
    }
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 18)
    await allerLoin(page, LOIN)
    await dodo(page, 300)
    // Une DIAGONALE : sa boîte englobante couvre l'écran, et le point de plongée
    // se place dans son VIDE — 2b y répond « vide », ce qui laisse le fond
    // visible pour compter l'encre fraîche de chaque palier.
    const obs2 = await tracer(page, cdp, segment(150, 720, 1150, 180, 60, 0.9))
    if (obs2 !== null) {
      abandonner(`le tracé de la diagonale a été gêné (${obs2})`)
      return
    }
    const vide0 = await pixelsZone(page, FRAIS)
    cas(
      'prémisse · le point de plongée est dans le VIDE de la boîte de la diagonale',
      '0 px d’encre dans la zone de mesure avant tout tracé profond',
      `${vide0} px`,
      vide0 === 0,
    )
    const journal = []
    let echecFrais = 0
    for (let k = 1; k <= PALIERS; k++) {
      await zoomer(page, PAS, DIVE_X, DIVE_Y)
      await stabiliser(page)
      const g = await tracer(
        page,
        cdp,
        segment(FRAIS.x0 + 20, FRAIS.y0 + 35, FRAIS.x1 - 20, FRAIS.y0 + 35, 24, 0.9),
      )
      const frais = g === null ? await pixelsZone(page, FRAIS) : -1
      if (!(frais >= FRAIS_MIN)) echecFrais++
      const e = await etageCam(page)
      const s = await sonde(page)
      noterBande(`t2-p${k}`, e.zoomLocal)
      journal.push({
        k,
        etage: e.etage,
        dec: +decades(e).toFixed(1),
        frais,
        aretes: s.aretes,
        vides: s.areteVides,
        refus: s.descentesRefusees,
      })
    }
    const fin = journal[PALIERS - 1]
    const mi = journal[9]
    cas(
      'LA DESCENTE N’A PLUS DE BORNE · 10^40 atteint, en dessinant à chaque palier',
      '≥ 39 décades de zoom total, étage ≥ 4',
      `${fin.dec} décades · étage ${fin.etage} · ${PALIERS} paliers · mi-parcours ${mi.dec} décades (étage ${mi.etage})`,
      fin.dec >= 39 && fin.etage >= 4,
    )
    cas(
      'ON DESSINE À CHAQUE PALIER · l’encre fraîche est à l’écran, les vingt fois',
      `≥ ${FRAIS_MIN} px d’encre fraîche aux ${PALIERS} paliers`,
      `${PALIERS - echecFrais}/${PALIERS} · ${journal.map((r) => r.frais).join(' ')}`,
      echecFrais === 0,
    )
    cas(
      'L’ENCRE ANCIENNE PASSE PAR 2b, ET RÉPOND « VIDE » — la bonne réponse ici',
      '≥ 1 arête vivante au fond, et le compteur de « vide » a monté',
      `arêtes ${fin.aretes} · réponses « vide » ${fin.vides} (à mi-parcours : ${mi.aretes} / ${mi.vides})`,
      fin.aretes >= 1 && fin.vides > 0,
    )
    cas(
      'LE SEUL MUR RESTANT EST LE DOMAINE DU f64, et il ne s’est PAS présenté',
      '0 descente refusée jusqu’à 10^40',
      `descentesRefusees ${fin.refus}`,
      fin.refus === 0,
    )

    /* ══════ LE DISQUE ET LE FICHIER, À 10^40 ══════ */
    const docAvant = await etat(page)
    await dodo(page, 1500) // débounce d'autosave : 800 ms
    await recharger(page, { query: '' })
    await dodo(page, 1200)
    await dodo(page, 1200)
    const apresReload = await etageCam(page)
    const docApres = await etat(page)
    cas(
      'LE DISQUE · après un rechargement complet, on est TOUJOURS à 10^40',
      `≥ 39 décades, étage ≥ 4, ${docAvant.traits} traits`,
      `${decades(apresReload).toFixed(1)} décades · étage ${apresReload.etage} · ${docApres.traits} traits`,
      decades(apresReload) >= 39 && apresReload.etage >= 4 && docApres.traits === docAvant.traits,
    )
    const fraisReload = await pixelsZone(page, FRAIS)
    /**
     * SOLDÉ PAR T5b (dette B20, reclassé) — `SavedCamera` porte désormais la
     * pose LOCALE + `nd`, et le lecteur la restaure DANS son étage
     * (`restaurerPose`) au lieu de redescendre depuis la racine en adoptant
     * une chaîne SŒURE. La sonde causale reste : c'est elle qui dira POURQUOI
     * si ce cas retombe (nd du trait vs nœud caméra vs joignable).
     */
    const cause = await page.evaluate(() => {
      const E = window.__encre
      const c = E.camera
      const s = E.strokes.filter((x) => !x.deleted).pop()
      const nd = s?.nd ?? 0
      return { nd, joignable: c.poserVue(nd), camNode: c.node, table: E.noeuds().taille }
    })
    cas(
      'B20 · LE LIEU REVIENT AVEC LA PROFONDEUR — l’encre du dernier palier se revoit après rechargement',
      `≥ ${FRAIS_MIN} px après rechargement`,
      `${fraisReload} px · nœud du dernier trait ${cause.nd} · nœud caméra ${cause.camNode} · joignable ${cause.joignable} · table ${cause.table}`,
      fraisReload >= FRAIS_MIN,
    )
    const aller = await page.evaluate(async () => {
      const E = window.__encre
      const av = E.strokes.filter((s) => !s.deleted).length
      await E.encreExporter(false)
      const b64 = E.encreOctets()
      if (b64 === null) return { ok: false, refus: 'export nul' }
      const r = await E.encreImporter(b64)
      const ap = E.strokes.filter((s) => !s.deleted).length
      return { ok: r?.ok !== false, av, ap, noeuds: E.noeuds().taille, rabattus: E.noeuds().ndInconnus ?? 0 }
    })
    await dodo(page, 1200)
    await dodo(page, 1200)
    cas(
      'LE FICHIER · un aller-retour `.encre` garde les traits ET les nœuds',
      'mêmes traits, table de nœuds non vide, 0 rabattu',
      JSON.stringify(aller),
      aller.ok === true && aller.ap === aller.av && aller.noeuds > 1 && aller.rabattus === 0,
    )
    const fraisImport = await pixelsZone(page, FRAIS)
    // Soldé par T5b avec le cas du disque, même mécanisme : le manifeste
    // `.encre` porte la pose locale + `nd`, et `remplacerDocument` la
    // restaure dans son étage (reclassé).
    cas(
      'B20 · …et l’encre réimportée (`.encre`) se revoit elle aussi',
      `≥ ${FRAIS_MIN} px après l’aller-retour \`.encre\``,
      `${fraisImport} px`,
      fraisImport >= FRAIS_MIN,
    )

    /* ══════ LA REMONTÉE ══════ */
    const avantHaut = await etageCam(page)
    const tblAvant = (await page.evaluate(() => window.__encre.noeuds())).taille
    await zoomer(page, 1 / (PAS * PAS * PAS), DIVE_X, DIVE_Y)
    await stabiliser(page)
    const haut = await etageCam(page)
    noterBande('remontee', haut.zoomLocal)
    cas(
      'LA REMONTÉE · six décades plus haut, la caméra a changé d’étage',
      'étage strictement plus petit',
      `${avantHaut.etage} → ${haut.etage} (${decades(avantHaut).toFixed(1)} → ${decades(haut).toFixed(1)} décades)`,
      haut.etage < avantHaut.etage,
    )
    await zoomer(page, PAS * PAS * PAS, DIVE_X, DIVE_Y)
    await stabiliser(page)
    const bas = await etageCam(page)
    noterBande('redescente', bas.zoomLocal)
    const tblApres = (await page.evaluate(() => window.__encre.noeuds())).taille
    cas(
      '…et en redescendant, le nœud est RÉ-ADOPTÉ, pas recréé',
      `même étage qu’avant, table de nœuds inchangée (${tblAvant})`,
      `étage ${bas.etage} · table ${tblAvant} → ${tblApres}`,
      bas.etage === avantHaut.etage && tblApres === tblAvant,
    )

    /* ══════ LE GARDE DE DOMAINE DU PRODUIT (majPlafondZoom) ══════
     *
     * ⚠️ ON NE PEUT PAS Y DESCENDRE : l'étage ~31 est à ~300 décades, et la
     * téléportation est T5. Le document se FABRIQUE (l'idiome de
     * `banc:encre-noeuds`) : une branche neuve de 31 nœuds chaînés depuis la
     * racine, et le dernier trait du manifeste muté dessus (`drawZoom = 1`).
     * Là, `drawZoomRacine` rend un facteur FINI (2^(32·31) ≈ 4e298) mais
     * `RATIO_MAX ×` ce facteur DÉBORDE — la fenêtre exacte où un garde écrit
     * sur le FACTEUR laisserait passer `plafondZoom = Infinity`, c'est-à-dire
     * `borneLocale` transparente et LA BUTÉE DU N°22 DÉSARMÉE EN SILENCE.
     * La prémisse du débordement se calcule ICI, avec les opérations mêmes du
     * src — pas un seuil recopié.
     */
    const labo = await page.evaluate(async () => {
      const E = window.__encre
      await E.encreExporter(false)
      return E.encreOctets()
    })
    let plafondLabo = { fini: false, plafond: -1, refus: 'export nul' }
    const dzRacineLabo = 1 * 2 ** (32 * 31)
    if (labo !== null) {
      const { manifeste, points } = ouvrirEncre(labo)
      manifeste.noeuds = manifeste.noeuds ?? []
      const dejaLa = manifeste.noeuds.length
      for (let i = 1; i <= 31; i++) {
        manifeste.noeuds.push({
          id: dejaLa + i,
          parent: i === 1 ? 0 : dejaLa + i - 1,
          ox: 0.5,
          oy: -0.25,
        })
      }
      const dernier = manifeste.strokes[manifeste.strokes.length - 1]
      dernier.nd = dejaLa + 31
      dernier.drawZoom = 1
      const r = await page.evaluate(
        async (b) => {
          const E = window.__encre
          const imp = await E.encreImporter(b)
          const e = E.etageCam()
          return { ok: imp?.ok !== false, plafond: e.plafond }
        },
        fermerEncre(manifeste, points),
      )
      plafondLabo = { fini: Number.isFinite(r.plafond), plafond: r.plafond, refus: r.ok ? null : 'import refusé' }
    }
    cas(
      'LE GARDE DE DOMAINE PORTE SUR LE PRODUIT · à l’étage 31, la butée du n°22 reste ARMÉE',
      'facteur fini, produit RATIO_MAX × facteur NON fini (prémisse), et le plafond publié FINI quand même',
      `facteur ${dzRacineLabo.toExponential(2)} (fini ${Number.isFinite(dzRacineLabo)}) · produit ${RATIO_MAX * dzRacineLabo} · plafond ${plafondLabo.plafond === -1 ? plafondLabo.refus : plafondLabo.plafond.toExponential(2)}`,
      Number.isFinite(dzRacineLabo) && !Number.isFinite(RATIO_MAX * dzRacineLabo) && plafondLabo.fini,
    )

    cas(
      'prémisse · stabiliser() a convergé PARTOUT — le zoom local est dans sa bande à chaque palier',
      'zoomLocal ∈ [2⁻⁴, 2³²) aux 30 stabilisations (8 + 20 + remontée + redescente)',
      horsBande.length === 0
        ? `${bandeReleves - horsBande.length}/${bandeReleves} dans la bande`
        : `${bandeReleves - horsBande.length}/${bandeReleves} dans la bande · ${horsBande.join(' · ')}`,
      bandeReleves === 30 && horsBande.length === 0,
    )
    // Les deux contextes (temps 1 avant le contexte neuf, temps 2 après) :
    // le second `ouvrir()` du décor neuf remplace `erreurs` par sa PROPRE
    // liste, `erreursTemps1` garde celle d'avant plutôt que de la perdre.
    const toutesErreurs = [...erreursTemps1, ...erreurs]
    cas(
      'aucune erreur de page',
      '0 pageerror',
      toutesErreurs.length === 0 ? '0' : toutesErreurs.slice(0, 3).join(' | '),
      toutesErreurs.length === 0,
    )
    cas(
      'le banc a joué tous ses cas',
      `${CAS_TOTAL} cas`,
      `${joues + 1}/${CAS_TOTAL} (non joués : ${nonJoues})`,
      joues + 1 === CAS_TOTAL,
    )
  } finally {
    await fermer()
  }
})
