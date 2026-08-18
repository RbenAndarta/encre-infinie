/**
 * BANC TEXTE — « la vectorisation est plus que médiocre » (constat n°18).
 *
 * Deux captures de Reda : à l'édition, « ONELOVE » est net, les angles du E, du
 * L et du V sont vifs. Une fois posé (9 traits), les angles s'arrondissent.
 * Cause tranchée : une lettre posée devient un `StrokeRec` ordinaire, donc elle
 * traverse `smoothCenterline`, le lissage conçu pour la main levée.
 *
 * L'oracle est dans `oracle-fonte.mjs`, avec la justification de ses deux
 * sources. Ce fichier-ci ne fait que poser le texte et poser les questions.
 *
 * ═══════════════════ CE BANC EST VERT SUR UN DÉFAUT OUVERT ═══════════════════
 *
 * Il assère le comportement RÉEL d'aujourd'hui — l'écart mesuré ≥ 5 px — sous
 * des noms qui le disent (`N°18 OUVERT`). Même parti que le cas « D1 OUVERT »
 * du banc QuickShape, et pour la même raison : un banc rouge en permanence
 * cesse d'être lu, et son code de sortie 1 ferait de `npm run banc:texte` une
 * porte cassée. Épinglé, le défaut ne peut plus dériver en silence — le jour où
 * le correctif tombe, ces cas passent au ROUGE et exigent d'être réécrits.
 *
 * Et pour n'avoir justement PAS à les réécrire à la main :
 *
 *     ENCRE_N18=corrige npm run banc:texte
 *
 * bascule toutes les attentes sur la promesse du correctif — écart **nul**, et
 * `brush.exactCenterline === true` sur les 9 traits. C'est le mode dans lequel
 * la tranche du correctif devra rendre le banc vert.
 *
 * ⚠️ CE QUE CE BANC NE POURRA PAS PROUVER, et il faut le savoir AVANT d'écrire
 * le correctif : le constat n°18 demande « 0 EXACTEMENT, au BIT » après
 * correction. La ligne centrale rendue est lue dans l'export SVG, qui écrit ses
 * coordonnées à UNE décimale — le banc plafonne donc à « ≤ 0,15 px », pas au
 * bit. Le seul instrument qui trancherait au bit est une sonde
 * `__encre.centerline(id)` qui n'existe pas (cf. le rapport).
 */

import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { recharger, choisirOutil, obstacle } from './pilote.mjs'
import {
  apparier,
  cheminsSvg,
  ecartMax,
  empreinte,
  ligneCentraleRendue,
  verifierContreGpu,
} from './oracle-fonte.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** Le mot de la capture de Reda. */
const MOT = 'ONELOVE'
/** Ses contours : O(2) N(1) E(1) L(1) O(2) V(1) E(1). Vérifié contre la
 * composition avant toute mesure — c'est la garde de la leçon n°95. */
const CONTOURS = 9

/**
 * TAILLE DE POSE — 200, et ce chiffre est CHOISI, pas trouvé.
 *
 * Le dégât est proportionnel à la longueur des segments : l'arrondi vaut
 * `0,5 · d · sin(θ/2)` avec `d = min(l/2, 16)` (`CORNER_CLAMP`,
 * `tessellate.ts:112`). Sous ~64 px de corps, les fûts d'un E font moins de
 * 32 px et `d` retombe à `l/2` — l'écart mesuré tombe alors à ~2,5 px, en
 * dessous du seuil du constat, sans que le défaut ait changé de nature.
 * 200 place la mesure dans le régime que le constat décrit (segments ≥ 32 px),
 * qui est aussi celui d'un titre — l'usage où Reda l'a vu.
 *
 * Le chiffre est donc une CONDITION DE MESURE, pas un réglage à recopier
 * ailleurs. Les deux régimes sont relevés dans le rapport.
 */
const TAILLE = 200

/** Ce que le lissage coûte aujourd'hui aux angles droits, en px de dessin. */
const ECART_DEFAUT_MIN = 5
/** Ce que le correctif promet — plafonné par la quantification du SVG. */
const ECART_CORRIGE_MAX = 0.15
/**
 * Ce que les COURBES doivent garder dans les deux régimes : elles sont déjà
 * denses (l'aplatissement à `TOL_DESSIN` les échantillonne finement), donc le
 * lissage n'a presque rien à couper. Ce cas n'est pas décoratif — il prouve que
 * le défaut est aux ANGLES et pas partout, donc qu'un correctif qui ne toucherait
 * qu'aux courbes serait à côté.
 */
const ECART_COURBES_MAX = 0.15
/** Marge d'appariement chemin ↔ trait : le lissage RENTRE les angles, jamais de
 * plus que le pire écart attendu, et la boîte ne peut que rétrécir. */
const MARGE_APPARIEMENT = 12
/** Quantification du fichier SVG : 0,05 px par axe, deux fois sur `x`. */
const TOL_QUANTIF = 0.15

/** Le trait À MAIN LEVÉE de la contre-preuve — un zigzag à angles vifs, donc
 * le plus sensible qui soit au lissage. Dans une zone du canvas vérifiée libre
 * de tout élément d'interface. */
const ZIGZAG = [
  [520, 220], [580, 300], [640, 220], [700, 300], [760, 220], [820, 300], [880, 220],
]
/** Ce que le lissage lui prend aujourd'hui, et doit continuer de lui prendre. */
const ECART_MAIN_LEVEE_MIN = 0.5

/** Le mode « après correctif », pour que la tranche n'ait pas à réécrire le banc. */
const CORRIGE = process.env.ENCRE_N18 === 'corrige'

/* ─────────────────────────────── outillage ─────────────────────────────── */

const SORTIES = new URL('./sorties/', import.meta.url)

async function capture(page, nom) {
  // `fileURLToPath` et non `.pathname` : le dépôt vit dans un chemin à ESPACES.
  const dossier = fileURLToPath(SORTIES)
  mkdirSync(dossier, { recursive: true })
  const chemin = `${dossier}${nom}.png`
  await page.screenshot({ path: chemin })
  return chemin
}

/** Rend `null` si la prémisse tient, sinon la première divergence. */
function ecart(vu, attendu) {
  for (const [k, v] of Object.entries(attendu)) {
    if (vu[k] !== v) return `${k} = ${JSON.stringify(vu[k])} au lieu de ${JSON.stringify(v)}`
  }
  return null
}

/**
 * Un zigzag à main levée, au VRAI pointeur. Il sert de témoin : c'est le tracé
 * pour lequel `smoothCenterline` a été écrit, et que le correctif ne doit pas
 * toucher.
 */
async function tracerZigzag(page, cdp) {
  const pts = []
  for (let i = 0; i + 1 < ZIGZAG.length; i++) {
    const [x0, y0] = ZIGZAG[i]
    const [x1, y1] = ZIGZAG[i + 1]
    for (let k = i === 0 ? 0 : 1; k <= 10; k++) {
      const u = k / 10
      pts.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 0.5])
    }
  }
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`zigzag masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
}

/**
 * POSE LE BLOC et rend tout ce qu'il faut pour mesurer, en UNE évaluation.
 *
 * ENTORSE ASSUMÉE, et elle est nommée : le texte est piloté par `texteOps`, la
 * porte de banc que `texte.ts` expose, et non par des clics. C'est la seule
 * façon d'entrer un mot au clavier de façon déterministe, et ses fonctions
 * passent par les VRAIS gestionnaires (`texteOps.touche` fabrique un
 * `KeyboardEvent` et le donne à `surTouche`). Ce qui est MESURÉ, en revanche,
 * ne vient d'aucune porte de banc : `strokes[]` et l'export SVG sont des
 * chemins de production.
 */
async function poserLeMot(page) {
  return page.evaluate(
    async ([mot, taille]) => {
      const E = window.__encre
      await E.texteOps.pretes()
      E.texteOps.reset()
      E.texteOps.ouvrir(300, 500)
      E.texteOps.taille(taille)
      E.texteOps.taper(mot)
      const lect = E.texte()
      const c = lect.composition
      const avant = E.strokes.filter((s) => !s.deleted && !s.erase).map((s) => s.id)
      E.texteOps.poser()
      const vivants = E.strokes.filter((s) => !s.deleted && !s.erase)
      // MÊME TRI que `sourceVectorielle` (`order`, puis `id`) : c'est lui qui
      // décide de l'ordre des `<path>` dans le fichier.
      vivants.sort((a, b) => a.order - b.order || a.id - b.id)
      const poses = new Set(vivants.map((s) => s.id).filter((id) => !avant.includes(id)))
      return {
        police: lect.policeCourante,
        contours: c === null ? -1 : c.contours,
        glyphes: c === null ? -1 : c.glyphes,
        tailleReglee: lect.etat.taille,
        traits: vivants.map((s) => ({
          id: s.id,
          pose: poses.has(s.id),
          n: s.points.length / 3,
          pts: Array.from(s.points),
          // Les deux drapeaux du correctif : celui qui existe, et celui qui
          // n'existe pas encore (`undefined` aujourd'hui).
          bakedRadius: s.brush.bakedRadius === true,
          exactCenterline: s.brush.exactCenterline === true,
          gpu: E.tessGeo(s.id).pos,
        })),
        svg: E.svgTexte('tout', false),
      }
    },
    [MOT, TAILLE],
  )
}

/**
 * IDENTIFIE UNE LETTRE PAR SON NOMBRE DE SOMMETS, jamais par son rang.
 *
 * Le L de DejaVu Sans est le seul contour à 7 points, le E le seul à 13 (il y
 * en a deux, le mot en porte deux). Un rang codé en dur mesurerait le E sur le
 * contour du L le jour où la fonte ou le mot changent, en silence ; une
 * identification par la géométrie ÉCHOUE bruyamment. Les lettres droites ont un
 * nombre de sommets indépendant de la taille de pose (aucune courbe à aplatir),
 * ce qui rend ce repère stable — et c'est pour ça qu'on ne repère PAS les O
 * ainsi.
 */
function parSommets(traits, n) {
  return traits.filter((t) => t.pose && t.n === n)
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer(
  `BANC TEXTE — contour de fonte vs lissage (constat n°18)${CORRIGE ? ' [mode CORRIGÉ]' : ''}`,
  async (j) => {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
    const tombe = async (nom) => `capture : ${await capture(page, nom)}`

    /** Mesures partagées entre les cas et les contre-preuves. */
    let mesures = null
    let mainLevee = null

    try {
      await recharger(page)
      await choisirOutil(page, 'stylo')
      await tracerZigzag(page, cdp)
      const d = await poserLeMot(page)

      /* ── 1. PRÉMISSE — on mesure bien les 9 contours du bloc, et rien d'autre ── */
      const poses = d.traits.filter((t) => t.pose)
      const prem = {
        police: d.police,
        contoursAnnonces: d.contours,
        glyphes: d.glyphes,
        traitsPoses: poses.length,
        taille: d.tailleReglee,
        cheminsSvg: cheminsSvg(d.svg).length,
        traitsDoc: d.traits.length,
      }
      const mauvais = ecart(prem, {
        police: 'DejaVuSans#0',
        contoursAnnonces: CONTOURS,
        glyphes: MOT.length,
        traitsPoses: CONTOURS,
        taille: TAILLE,
      })
      const chemins = cheminsSvg(d.svg)
      const ok1 = mauvais === null && chemins.length === d.traits.length
      j.cas(
        `1 · PRÉMISSE — ${CONTOURS} contours posés, ${CONTOURS} traits, autant de chemins que de traits`,
        `police DejaVuSans#0, ${CONTOURS} contours, ${MOT.length} glyphes, taille ${TAILLE}, chemins = traits`,
        mauvais === null ? prem : `PRÉMISSE FAUSSE — ${mauvais}`,
        ok1,
      )
      if (!ok1) {
        j.note(await tombe('texte-1-premisse'))
        j.note('les cas suivants mesureraient un chemin jamais emprunté — arrêt de la mesure')
        j.cas('2..8 · non joués', 'prémisse tenue', 'prémisse fausse', false)
      } else {
        /* ── 2. PRÉMISSE — l'appariement chemin ↔ trait se PROUVE ── */
        const rendus = chemins.map(ligneCentraleRendue)
        const desappariés = []
        for (let i = 0; i < d.traits.length; i++) {
          const e = apparier(d.traits[i].pts, rendus[i], MARGE_APPARIEMENT)
          if (e !== null) desappariés.push(`#${i} (id ${d.traits[i].id}) : ${e}`)
        }
        j.cas(
          '2 · PRÉMISSE — chaque chemin est apparié à SON trait',
          'aucune divergence de boîte englobante',
          desappariés.length === 0 ? `${d.traits.length} chemins appariés` : desappariés,
          desappariés.length === 0,
        )

        /* ── 3. PRÉMISSE — les points lus SONT ceux que le GPU dessine ── */
        let absents = 0
        let pireGpu = 0
        for (let i = 0; i < d.traits.length; i++) {
          const v = verifierContreGpu(rendus[i], d.traits[i].gpu, TOL_QUANTIF)
          absents += v.absents
          if (v.pire > pireGpu) pireGpu = v.pire
        }
        j.cas(
          '3 · PRÉMISSE — les centres du SVG sont des sommets de la tessellation',
          `0 centre absent, écart ≤ ${TOL_QUANTIF} px (quantification du fichier)`,
          { centresAbsents: absents, pireEcart: pireGpu },
          absents === 0 && pireGpu <= TOL_QUANTIF,
        )

        /* ── 4. L'ÉTAT DU CORRECTIF, lu sur les traits eux-mêmes ── */
        const avecDrapeau = poses.filter((t) => t.exactCenterline).length
        const avecBaked = poses.filter((t) => t.bakedRadius).length
        j.cas(
          CORRIGE ? '4 · CORRECTIF POSÉ — exactCenterline sur les 9' : '4 · N°18 OUVERT — aucun drapeau de géométrie exacte',
          CORRIGE ? `exactCenterline = true sur ${CONTOURS}/${CONTOURS}` : `exactCenterline absent sur ${CONTOURS}/${CONTOURS}, bakedRadius présent sur ${CONTOURS}/${CONTOURS}`,
          { exactCenterline: avecDrapeau, bakedRadius: avecBaked, sur: poses.length },
          CORRIGE ? avecDrapeau === CONTOURS : avecDrapeau === 0 && avecBaked === CONTOURS,
        )

        /* ── 5 & 6. LA MESURE — le L, puis les deux E ── */
        const idx = new Map(d.traits.map((t, i) => [t.id, i]))
        const mesurer = (t) => ({ id: t.id, sommets: t.n, ...ecartMax(rendus[idx.get(t.id)], t.pts) })
        const L = parSommets(poses, 7).map(mesurer)
        const E = parSommets(poses, 13).map(mesurer)
        const N = parSommets(poses, 11).map(mesurer)
        const V = parSommets(poses, 8).map(mesurer)
        const courbes = poses.filter((t) => t.n > 100).map(mesurer)
        mesures = { L, E, N, V, courbes }

        const verdict = (liste, attendus) =>
          liste.length === attendus &&
          liste.every((m) => (CORRIGE ? m.max <= ECART_CORRIGE_MAX : m.max >= ECART_DEFAUT_MIN))

        const okL = verdict(L, 1)
        j.cas(
          CORRIGE ? '5 · le L suit son contour' : '5 · N°18 OUVERT — le L est arrondi',
          CORRIGE ? `1 contour à 7 sommets, écart ≤ ${ECART_CORRIGE_MAX} px` : `1 contour à 7 sommets, écart ≥ ${ECART_DEFAUT_MIN} px`,
          L,
          okL,
        )
        if (!okL) j.note(await tombe('texte-5-L'))

        const okE = verdict(E, 2)
        j.cas(
          CORRIGE ? '6 · les deux E suivent leur contour' : '6 · N°18 OUVERT — les deux E sont arrondis',
          CORRIGE ? `2 contours à 13 sommets, écart ≤ ${ECART_CORRIGE_MAX} px` : `2 contours à 13 sommets, écart ≥ ${ECART_DEFAUT_MIN} px`,
          E,
          okE,
        )
        if (!okE) j.note(await tombe('texte-6-E'))

        j.note(`N (11 sommets) : ${JSON.stringify(N.map((m) => m.max))} — V (8 sommets) : ${JSON.stringify(V.map((m) => m.max))}`)

        /* ── 7. LES COURBES, elles, sont déjà fidèles — le défaut est aux ANGLES ── */
        const okC = courbes.length === 4 && courbes.every((m) => m.max <= ECART_COURBES_MAX)
        j.cas(
          '7 · les contours COURBES (les deux O) restent fidèles',
          `4 contours denses, écart ≤ ${ECART_COURBES_MAX} px — le défaut est aux angles, pas partout`,
          courbes.map((m) => ({ id: m.id, sommets: m.sommets, max: m.max })),
          okC,
        )

        /* ── 8. LE TRAIT À MAIN LEVÉE — son lissage doit RESTER ── */
        const zig = d.traits.find((t) => !t.pose && t.n > 10 && t.n < 200)
        if (zig === undefined) {
          j.cas('8 · le zigzag à main levée est lissé', `écart ≥ ${ECART_MAIN_LEVEE_MIN} px`, 'zigzag introuvable dans le document', false)
        } else {
          const m = ecartMax(rendus[idx.get(zig.id)], zig.pts)
          mainLevee = { id: zig.id, sommets: zig.n, max: m.max, mediane: m.mediane, empreinte: empreinte(rendus[idx.get(zig.id)]) }
          j.cas(
            '8 · le zigzag à MAIN LEVÉE reste lissé (le correctif ne doit PAS le toucher)',
            `écart ≥ ${ECART_MAIN_LEVEE_MIN} px, dans les deux régimes`,
            mainLevee,
            m.max >= ECART_MAIN_LEVEE_MIN,
          )
          j.note(`empreinte du zigzag à reporter au correctif : ${mainLevee.empreinte}`)
        }
      }

      /* ── CONTRE-PREUVE n°1 : « le lissage a été désactivé PARTOUT » ── */
      j.cas(
        'CP1 · « le lissage a été retiré partout, texte ET main levée »',
        `écart du zigzag ≤ ${ECART_CORRIGE_MAX} px`,
        mainLevee ?? 'cas 8 non joué',
        mainLevee !== null && mainLevee.max <= ECART_CORRIGE_MAX,
        { contrePreuve: true },
      )

      /* ── CONTRE-PREUVE n°2 : « l'oracle rend zéro quoi qu'on lui donne » ── */
      j.cas(
        "CP2 · « l'oracle mesure zéro sur tout »",
        'écart du L nul alors qu\'il est mesuré non nul',
        mesures === null ? 'cas 5 non joué' : mesures.L,
        mesures !== null && mesures.L.length === 1 && mesures.L[0].max === 0,
        { contrePreuve: true },
      )

      /* ── 9. Aucune erreur de page ── */
      j.cas('9 · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  },
)
