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
 * ══════════════ LE DÉFAUT EST FERMÉ — LES DEUX MODES S'INVERSENT ══════════════
 *
 * Ce banc a d'abord été écrit VERT SUR UN DÉFAUT OUVERT : il assérait l'écart
 * de 9 px sous des noms qui le disaient (`N°18 OUVERT`), et un second jeu
 * d'attentes attendait sous `ENCRE_N18=corrige`. Le correctif est tombé
 * (`BrushOptions.exactCenterline`), donc **le défaut n'est plus le comportement
 * normal et le mode corrigé devient le DÉFAUT** :
 *
 *     npm run banc:texte              → le comportement ATTENDU : écart NUL
 *     ENCRE_N18=avant npm run banc:texte → les attentes d'AVANT le correctif
 *
 * Le second mode est conservé — c'est l'A/B du constat n°18, pas une porte de
 * CI : sur CETTE révision il est ROUGE, et c'est précisément ce qu'il prouve.
 * Il redevient vert sur une révision antérieure au correctif. Aucune assertion
 * n'a été réécrite pour la bascule : les deux jeux d'attentes existaient déjà.
 *
 * ══════════════════ LA MESURE EST AU BIT, PLUS SOUS TOLÉRANCE ══════════════════
 *
 * La première version lisait la ligne centrale dans l'export SVG, qui écrit ses
 * coordonnées à UNE décimale : elle plafonnait à « ≤ 0,15 px » et ne pouvait
 * pas prouver le « 0 EXACTEMENT » du constat. La sonde `__encre.centerline(id)`
 * existe désormais et rend les `Float64` du moteur ; les mesures passent par
 * elle. L'export SVG reste lu à côté, comme SECOND témoin — `centerlineFor` et
 * `tessellateStroke` portent la même passe en deux exemplaires (leçon n°66), et
 * les faire mesurer le même trait est la seule façon de voir qu'ils s'accordent.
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
  ligneCentraleSonde,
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

/** Ce que le lissage coûtait aux angles droits, en px de dessin (mode `avant`). */
const ECART_DEFAUT_MIN = 5
/**
 * Ce que le correctif promet : **ZÉRO, au bit** — et non « sous tolérance ».
 *
 * Le court-circuit `exactCenterline` est une RECOPIE (`copyCenterline`) : la
 * ligne centrale sort telle qu'elle est entrée, il n'y a aucune arithmétique
 * pour introduire un epsilon. Un seuil non nul ici rendrait le banc complaisant
 * — il passerait aussi sur un lissage simplement adouci.
 */
const ECART_CORRIGE_MAX = 0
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
/**
 * Tolérance sonde ↔ sommets GPU. Elle n'absorbe qu'UNE chose : les positions du
 * GPU sont des `Float32`, la sonde des `Float64`. À ~500 px de coordonnée,
 * l'ulp du `Float32` vaut ~3·10⁻⁵ px ; 10⁻³ laisse trois ordres de marge et
 * reste 5 000 fois sous le plus petit écart que le lissage produisait.
 */
const TOL_GPU = 1e-3
/**
 * ZOOM du cas 10 — le point que PERSONNE n'avait exercé.
 *
 * Le constat AFFIRME que le LOD ne casse rien : les ancres du lissage ne
 * dépendent pas de `quality`, seul le nombre de `steps` en dépend, et le
 * court-circuit rend `m = n` quel que soit `detail`. C'est la seule affirmation
 * du correctif qui n'était pas instrumentée. ×20 est franc : `detail` passe de
 * 1 à 20, donc `quality` de 1 à √20 ≈ 4,47 — le zigzag témoin, lui, DOIT gagner
 * des sub-points, sinon c'est que le zoom n'est jamais arrivé au tessellateur.
 */
const ZOOM_CIBLE = 20

/** Le trait À MAIN LEVÉE de la contre-preuve — un zigzag à angles vifs, donc
 * le plus sensible qui soit au lissage. Dans une zone du canvas vérifiée libre
 * de tout élément d'interface. */
const ZIGZAG = [
  [520, 220], [580, 300], [640, 220], [700, 300], [760, 220], [820, 300], [880, 220],
]
/** Ce que le lissage lui prend aujourd'hui, et doit continuer de lui prendre. */
const ECART_MAIN_LEVEE_MIN = 0.5
/**
 * SON EMPREINTE, RELEVÉE AVANT LE CORRECTIF — la contre-preuve indispensable.
 *
 * Sans elle, un banc vert prouverait seulement qu'on a désactivé le lissage
 * PARTOUT. Cette somme de contrôle a été lue sur la révision d'AVANT
 * `exactCenterline` (elle était déjà notée au journal du banc) ; elle porte sur
 * la ligne centrale telle que l'export SVG l'écrit, à 0,001 px. C'est donc un
 * vrai avant/après, et le seul disponible : la sonde `centerline` fait partie
 * du diff du correctif, une empreinte de sonde n'aurait pas d'« avant ».
 */
const EMPREINTE_ZIGZAG = 'bebf0850'

/**
 * DÉCALAGE DU SABOTAGE (contre-preuve n°2), en px de dessin.
 *
 * La contre-preuve a dû CHANGER avec le correctif, et c'est le signe qu'elle
 * travaille : tant que le L était arrondi, « l'écart du L est-il nul ? » suffisait
 * à saborder l'oracle. Il EST nul désormais, et la question ne saborde plus rien.
 * On lui donne donc la vraie ligne centrale du L contre une source translatée :
 * s'il rend encore zéro, c'est qu'il ne mesure rien. 7 px, soit 1 750 fois la
 * tolérance d'aplatissement de la fonte et sous le pire écart du lissage.
 */
const DECALAGE_SABOTAGE = 7

/**
 * LE CORRECTIF EST LE COMPORTEMENT NORMAL — c'est le défaut du banc.
 *
 * `ENCRE_N18=avant` rejoue les attentes d'avant le correctif (rouge ici, vert
 * sur une révision antérieure). `ENCRE_N18=corrige` reste accepté : c'est le nom
 * sous lequel la tranche du correctif a rendu ce banc vert, et le casser ferait
 * mentir son rapport.
 */
const CORRIGE = process.env.ENCRE_N18 !== 'avant'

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
          // LA SONDE — `centerlineFor(rec.points, tessOptionsFor(rec))`, donc
          // la ligne centrale du moteur en `Float64`, sans quantification.
          ligne: E.centerline(s.id),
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
  `BANC TEXTE — contour de fonte vs lissage (constat n°18)${CORRIGE ? '' : ' [mode AVANT-CORRECTIF]'}`,
  async (j) => {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
    const tombe = async (nom) => `capture : ${await capture(page, nom)}`

    /** Mesures partagées entre les cas et les contre-preuves. */
    let mainLevee = null
    let sabotage = null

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
        /**
         * DEUX LECTURES DE LA MÊME LIGNE CENTRALE, et elles ne font pas le même
         * travail. `rendus` vient de la SONDE (`__encre.centerline`) : c'est par
         * elle que passent toutes les MESURES, parce qu'elle rend les `Float64`
         * du moteur et permet d'exiger zéro au bit. `rendusSvg` vient de
         * l'export : il sert de SECOND témoin (leçon n°66, les deux jumeaux) et
         * porte l'empreinte historique du zigzag.
         */
        const rendus = d.traits.map((t) => ligneCentraleSonde(t.ligne))
        const rendusSvg = chemins.map(ligneCentraleRendue)
        const desappariés = []
        for (let i = 0; i < d.traits.length; i++) {
          const e = apparier(d.traits[i].pts, rendusSvg[i], MARGE_APPARIEMENT)
          if (e !== null) desappariés.push(`#${i} (id ${d.traits[i].id}) : ${e}`)
        }
        j.cas(
          '2 · PRÉMISSE — chaque chemin est apparié à SON trait',
          'aucune divergence de boîte englobante',
          desappariés.length === 0 ? `${d.traits.length} chemins appariés` : desappariés,
          desappariés.length === 0,
        )

        /* ── 3. PRÉMISSE — les points de la SONDE sont ceux que le GPU dessine ── */
        let absents = 0
        let pireGpu = 0
        for (let i = 0; i < d.traits.length; i++) {
          const v = verifierContreGpu(rendus[i], d.traits[i].gpu, TOL_GPU)
          absents += v.absents
          if (v.pire > pireGpu) pireGpu = v.pire
        }
        j.cas(
          '3 · PRÉMISSE — les points de la SONDE sont des sommets de la tessellation',
          `0 point absent, écart ≤ ${TOL_GPU} px (arrondi Float32 du GPU)`,
          { pointsAbsents: absents, pireEcart: pireGpu },
          absents === 0 && pireGpu <= TOL_GPU,
        )

        /* ── 3bis. PRÉMISSE — les DEUX jumeaux disent la même chose (leçon n°66) ── */
        /**
         * `centerlineFor` (la sonde, l'export SVG) et `tessellateStroke` (l'écran)
         * portent la MÊME passe de lissage en deux exemplaires, et le correctif
         * vient de toucher les deux. Le cas 3 prouve déjà sonde ↔ GPU ; celui-ci
         * ferme le triangle sonde ↔ FICHIER, dont la désynchronisation serait
         * silencieuse. Même compte de points ET mêmes coordonnées à la
         * quantification près.
         */
        const comptes = []
        let pireSvg = 0
        for (let i = 0; i < d.traits.length; i++) {
          if (rendus[i].length !== rendusSvg[i].length) {
            comptes.push(`#${i} : sonde ${rendus[i].length} vs SVG ${rendusSvg[i].length}`)
            continue
          }
          for (let k = 0; k < rendus[i].length; k++) {
            const e = Math.hypot(rendus[i][k][0] - rendusSvg[i][k][0], rendus[i][k][1] - rendusSvg[i][k][1])
            if (e > pireSvg) pireSvg = e
          }
        }
        j.cas(
          "3bis · PRÉMISSE — la sonde et l'export SVG s'accordent (leçon n°66)",
          `mêmes comptes de sub-points, écart ≤ ${TOL_QUANTIF} px (quantification du fichier)`,
          { desaccordsDeCompte: comptes, pireEcart: +pireSvg.toFixed(4) },
          comptes.length === 0 && pireSvg <= TOL_QUANTIF,
        )

        /* ── 4. GARDE DE PRÉMISSE — le drapeau AVANT toute mesure de zéro ── */
        /**
         * BLOQUANTE, et c'est tout son intérêt (leçon n°95) : mesurer un écart
         * nul sur des traits qui ne portent PAS `exactCenterline`, ce serait
         * mesurer zéro sur un chemin jamais emprunté — le défaut exact des
         * quatre bancs complaisants du projet. Les cas 5 à 11 ne se jouent donc
         * pas si cette garde tombe.
         */
        const avecDrapeau = poses.filter((t) => t.exactCenterline).length
        const avecBaked = poses.filter((t) => t.bakedRadius).length
        const ok4 = j.cas(
          CORRIGE ? '4 · GARDE — exactCenterline posé sur les 9 contours' : '4 · N°18 OUVERT — aucun drapeau de géométrie exacte',
          CORRIGE ? `exactCenterline = true sur ${CONTOURS}/${CONTOURS}` : `exactCenterline absent sur ${CONTOURS}/${CONTOURS}, bakedRadius présent sur ${CONTOURS}/${CONTOURS}`,
          { exactCenterline: avecDrapeau, bakedRadius: avecBaked, sur: poses.length },
          CORRIGE ? avecDrapeau === CONTOURS : avecDrapeau === 0 && avecBaked === CONTOURS,
        )

        if (CORRIGE && !ok4) {
          j.note('drapeau absent : mesurer 0 px ici prouverait un chemin jamais emprunté (leçon n°95)')
          j.cas('5..11 · non joués', 'garde de prémisse tenue', 'exactCenterline absent des traits posés', false)
        } else {
          /* ── 5 & 6. LA MESURE — le L, puis les deux E ── */
          const idx = new Map(d.traits.map((t, i) => [t.id, i]))
          const mesurer = (t) => ({ id: t.id, sommets: t.n, ...ecartMax(rendus[idx.get(t.id)], t.pts) })
          const L = parSommets(poses, 7).map(mesurer)
          const E = parSommets(poses, 13).map(mesurer)
          const N = parSommets(poses, 11).map(mesurer)
          const V = parSommets(poses, 8).map(mesurer)
          const courbes = poses.filter((t) => t.n > 100).map(mesurer)

          /** Le L sert deux fois : au cas 11 (découpe) et au sabotage de la CP2. */
          const leL = parSommets(poses, 7)[0]
          if (leL !== undefined) {
            const decalee = leL.pts.slice()
            for (let i = 0; i < decalee.length; i += 3) decalee[i] += DECALAGE_SABOTAGE
            sabotage = { decalage: DECALAGE_SABOTAGE, ...ecartMax(rendus[idx.get(leL.id)], decalee) }
          }

          /**
           * DEUX GRANDEURS, PAS UNE, dans le régime corrigé :
           *  - `brut` (l'écart NON arrondi) contre zéro — `max` est arrondi à 3
           *    décimales pour le journal, et afficherait `0` pour 0,0004 ;
           *  - `points === sommets` : le court-circuit rend `m = n`, alors que le
           *    lissage démultiplie (le L passe de 7 points à 44). Un écart nul
           *    obtenu avec 44 sub-points dirait qu'on a densifié, pas recopié.
           */
          const exact = (m) => m.brut <= ECART_CORRIGE_MAX && m.points === m.sommets
          const verdict = (liste, attendus) =>
            liste.length === attendus && liste.every((m) => (CORRIGE ? exact(m) : m.max >= ECART_DEFAUT_MIN))

          const okL = verdict(L, 1)
          j.cas(
            CORRIGE ? '5 · le L suit son contour AU BIT' : '5 · N°18 OUVERT — le L est arrondi',
            CORRIGE ? `1 contour à 7 sommets, écart = ${ECART_CORRIGE_MAX} px et 7 sub-points` : `1 contour à 7 sommets, écart ≥ ${ECART_DEFAUT_MIN} px`,
            L,
            okL,
          )
          if (!okL) j.note(await tombe('texte-5-L'))

          const okE = verdict(E, 2)
          j.cas(
            CORRIGE ? '6 · les deux E suivent leur contour AU BIT' : '6 · N°18 OUVERT — les deux E sont arrondis',
            CORRIGE ? `2 contours à 13 sommets, écart = ${ECART_CORRIGE_MAX} px et 13 sub-points` : `2 contours à 13 sommets, écart ≥ ${ECART_DEFAUT_MIN} px`,
            E,
            okE,
          )
          if (!okE) j.note(await tombe('texte-6-E'))

          j.note(`N (11 sommets) : ${JSON.stringify(N.map((m) => m.max))} — V (8 sommets) : ${JSON.stringify(V.map((m) => m.max))}`)

          /* ── 7. LES COURBES, elles, sont déjà fidèles — le défaut est aux ANGLES ── */
          const okC =
            courbes.length === 4 &&
            courbes.every((m) => m.max <= ECART_COURBES_MAX) &&
            (!CORRIGE || courbes.every(exact))
          j.cas(
            '7 · les contours COURBES (les deux O) restent fidèles',
            `4 contours denses, écart ≤ ${ECART_COURBES_MAX} px — le défaut est aux angles, pas partout`,
            courbes.map((m) => ({ id: m.id, sommets: m.sommets, max: m.max, subPoints: m.points })),
            okC,
          )

          /* ── 8. LE TRAIT À MAIN LEVÉE — son lissage doit RESTER, À L'IDENTIQUE ── */
          const zig = d.traits.find((t) => !t.pose && t.n > 10 && t.n < 200)
          if (zig === undefined) {
            j.cas('8 · le zigzag à main levée est lissé', `écart ≥ ${ECART_MAIN_LEVEE_MIN} px`, 'zigzag introuvable dans le document', false)
          } else {
            const m = ecartMax(rendus[idx.get(zig.id)], zig.pts)
            /**
             * L'EMPREINTE EST LUE SUR L'EXPORT SVG, et c'est délibéré : c'est la
             * seule des deux lectures qui ait un AVANT. `EMPREINTE_ZIGZAG` a été
             * relevée sur la révision d'avant le correctif ; la sonde, elle, fait
             * partie du diff du correctif, une empreinte de sonde n'aurait rien à
             * quoi se comparer.
             */
            const emp = empreinte(rendusSvg[idx.get(zig.id)])
            mainLevee = { id: zig.id, sommets: zig.n, subPoints: m.points, max: m.max, mediane: m.mediane, empreinte: emp }
            j.cas(
              "8 · le zigzag à MAIN LEVÉE est lissé À L'IDENTIQUE (le correctif ne le touche PAS)",
              `écart ≥ ${ECART_MAIN_LEVEE_MIN} px ET empreinte ${EMPREINTE_ZIGZAG}, relevée AVANT le correctif`,
              mainLevee,
              m.max >= ECART_MAIN_LEVEE_MIN && emp === EMPREINTE_ZIGZAG,
            )
          }

          /* ── 10. LE ZOOM — le LOD ne réveille pas le lissage ── */
          /**
           * Le seul point du constat qui n'était pas instrumenté. `tessOptionsFor`
           * pose `detail = camera.zoom / drawZoom`, dont `smoothCenterline` tire
           * `quality = min(20, √detail)` : à ×20, `quality` passe de 1 à ~4,47.
           * Le court-circuit ne lit ni l'un ni l'autre, donc `m = n` doit tenir.
           *
           * `zoomAtDirect` — le chemin du PINCEMENT — et non `zoomAt`, qui n'écrit
           * que la CIBLE et laisse le zoom rendu la rejoindre par un lissage de
           * ~90 ms : la mesure porterait sur un zoom en pleine course.
           */
          const zAtteint = await page.evaluate((z) => {
            const E = window.__encre
            E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, z / E.camera.zoom)
            return E.camera.zoom
          }, ZOOM_CIBLE)
          await frame(page, 3)
          const lignesZ = await page.evaluate(
            (ids) => ids.map((id) => window.__encre.centerline(id)),
            d.traits.map((t) => t.id),
          )
          const rendusZ = lignesZ.map(ligneCentraleSonde)
          const posesZ = poses.map((t) => ({ id: t.id, sommets: t.n, ...ecartMax(rendusZ[idx.get(t.id)], t.pts) }))
          /**
           * COMPLICITÉ DE LA MESURE : le zoom doit être ARRIVÉ au tessellateur.
           * Le témoin est le zigzag, dont la spline se raffine avec `quality`.
           * S'il ne gagne pas de sub-points, le cas ne prouve rien du LOD — il
           * prouve seulement qu'on a lu deux fois la même chose.
           */
          const subZig = zig === undefined ? [0, 0] : [rendus[idx.get(zig.id)].length, rendusZ[idx.get(zig.id)].length]
          const okZ =
            Math.abs(zAtteint - ZOOM_CIBLE) / ZOOM_CIBLE <= 1e-6 &&
            subZig[1] > subZig[0] &&
            posesZ.length === CONTOURS &&
            posesZ.every((m) => (CORRIGE ? exact(m) : m.max >= ECART_DEFAUT_MIN))
          j.cas(
            `10 · au zoom ×${ZOOM_CIBLE}, la ligne centrale ne bouge pas`,
            CORRIGE
              ? `zoom ×${ZOOM_CIBLE} atteint, zigzag densifié (témoin du LOD), écart des 9 = ${ECART_CORRIGE_MAX} px`
              : `zoom ×${ZOOM_CIBLE} atteint, zigzag densifié, écart des 9 ≥ ${ECART_DEFAUT_MIN} px`,
            { zoom: +zAtteint.toFixed(4), subPointsZigzag: subZig, pire: Math.max(...posesZ.map((m) => m.max)), sommets: posesZ.map((m) => m.points) },
            okZ,
          )
          // LE CAS RANGE CE QU'IL A SORTI : un zoom qui survit à son cas ferait
          // mesurer le cas 11 à ×20 sans que rien ne le dise (leçon n°49
          // appliquée au banc lui-même).
          await page.evaluate(() => {
            const E = window.__encre
            E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 1 / E.camera.zoom)
          })
          await frame(page, 2)

          /* ── 11. LE MORCEAU DÉCOUPÉ — l'avertissement de la leçon n°56, mesuré ── */
          /**
           * Le drapeau est PROPRE AU TEXTE, jamais dérivé de `bakedRadius` : tous
           * les morceaux découpés portent `bakedRadius`, et les dispenser du
           * lissage pour autant ferait diverger un morceau coupé de son parent
           * intact. Ce que ce cas exige est l'autre moitié du contrat — un morceau
           * de TEXTE, lui, hérite bien du drapeau (`bakedBrush` recopie la brosse)
           * et reste exact.
           */
          const coupe = leL === undefined ? null : await page.evaluate(
            ([id, k]) => {
              const E = window.__encre
              const r = E.split(id, k)
              if (r === null) return null
              return r.morceaux.map((mid) => {
                const s = E.strokes[mid]
                return {
                  id: mid,
                  n: s.points.length / 3,
                  pts: Array.from(s.points),
                  exactCenterline: s.brush.exactCenterline === true,
                  bakedRadius: s.brush.bakedRadius === true,
                  ligne: E.centerline(mid),
                }
              })
            },
            [leL.id, 3],
          )
          const morceaux = (coupe ?? []).map((mo) => ({
            id: mo.id,
            sommets: mo.n,
            exactCenterline: mo.exactCenterline,
            bakedRadius: mo.bakedRadius,
            ...ecartMax(ligneCentraleSonde(mo.ligne), mo.pts),
          }))
          const okM =
            morceaux.length >= 2 &&
            morceaux.every((mo) => mo.bakedRadius && mo.exactCenterline === CORRIGE) &&
            (!CORRIGE || morceaux.every(exact))
          j.cas(
            '11 · un morceau DÉCOUPÉ du L garde le drapeau et reste exact',
            CORRIGE
              ? `≥ 2 morceaux, exactCenterline = true sur chacun, écart = ${ECART_CORRIGE_MAX} px`
              : '≥ 2 morceaux, exactCenterline absent de chacun (le drapeau n’existe pas)',
            morceaux.map((mo) => ({ id: mo.id, sommets: mo.sommets, exact: mo.exactCenterline, max: mo.max, subPoints: mo.points })),
            okM,
          )
        }
      }

      /* ═══════════ A15 · l'annonce du CONTOUR, avant la pose ═══════════ */
      /**
       * L'ORACLE EST LE TEXTE QUE L'UTILISATEUR PEUT LIRE À CET INSTANT, donc le
       * `textContent` du nœud VISIBLE — pas la chaîne rendue par une fonction.
       * Une phrase juste écrite dans un panneau masqué ne prévient personne,
       * et c'est précisément le défaut que cette tranche corrige : le tester sur
       * la fonction et non sur le DOM le laisserait passer une seconde fois.
       *
       * `checkVisibility()` ET NON `getComputedStyle(el).display` — première
       * version de ce banc, et elle ne mesurait pas ce qu'elle annonçait :
       * `display` ne s'hérite pas, si bien qu'un `<p>` logé dans un popover
       * `display: none` résout toujours `block`. Or `#tx-note` est un enfant
       * direct de `#texte.popover` (`index.html:5019`), que seule la classe
       * `ouvert` affiche (`index.html:852` et `:863`) : l'oracle répondait
       * « visible » sur un panneau absent de l'écran, sa branche « note
       * MASQUÉE » était morte, et les cas ci-dessous auraient été verts sur le
       * défaut même que la tranche corrige. `checkVisibility()` remonte la
       * chaîne des ancêtres ; le repli `getClientRects()` couvre un moteur qui
       * ne l'implémenterait pas.
       */
      const noteLue = () => page.evaluate(() => {
        const n = document.getElementById('tx-note')
        const vide = document.getElementById('tx-vide')
        const corps = document.getElementById('tx-corps')
        const visible = (el) =>
          el !== null &&
          (typeof el.checkVisibility === 'function' ? el.checkVisibility() : el.getClientRects().length > 0)
        return {
          note: n === null ? null : n.textContent,
          noteVisible: visible(n),
          videVisible: visible(vide),
          corpsVisible: visible(corps),
          // La source de vérité du panneau, celle que `togglePopover` écrit.
          panneauOuvert: document.getElementById('texte')?.classList.contains('ouvert') === true,
        }
      })

      await page.evaluate(async () => {
        const E = window.__encre
        await E.texteOps.pretes()
        E.texteOps.reset()
      })
      /**
       * LE VRAI CHEMIN D'INTERFACE, et c'est lui le sujet du cas : `#btn-texte`
       * ouvre le POPOVER *et* la composition d'un même appui
       * (`src/texte.ts:2254-2266`). C'est le geste de Reda, et la seule façon
       * d'avoir la note SOUS LES YEUX — `texteOps.ouvrir()`, qu'on pilotait
       * jusqu'ici, ouvre la composition en laissant le panneau masqué.
       *
       * UN SEUL appui, jamais une boucle de rattrapage : sous une composition
       * déjà ouverte, le MÊME bouton POSE le bloc (la branche `else` du même
       * gestionnaire), donc réappuyer en aveugle changerait le document au lieu
       * d'ouvrir le panneau. Si un appui ne suffit pas, la prémisse le dit.
       */
      await page.click('#btn-texte')
      await page.waitForTimeout(150)
      await page.evaluate(() => window.__encre.texteOps.taper('Bonjour'))
      await frame(page, 2)
      const lu = await noteLue()

      j.cas('prémisse · le panneau Texte est OUVERT, la note est donc À L’ÉCRAN',
        'popover `ouvert` et #tx-note visible, ancêtres compris',
        `panneau ${lu.panneauOuvert} · noteVisible ${lu.noteVisible}`,
        lu.panneauOuvert === true && lu.noteVisible === true)
      j.cas('prémisse · la composition est ouverte, donc `#tx-vide` est masqué',
        'corps visible, vide masqué',
        `corps ${lu.corpsVisible} · vide ${lu.videVisible}`,
        lu.corpsVisible === true && lu.videVisible === false)
      /**
       * L'ORACLE PORTE SUR LA **PLACE**, PAS SUR LA PRÉSENCE — et ce n'est pas
       * un assouplissement, c'est le contraire. « la note contient contour »
       * passait DÉJÀ au run rouge : la note disait « …, contour de 2 px », au
       * milieu de la fiche technique, où personne ne lit un avertissement. Un
       * cas vert avant le correctif n'aurait rien prouvé (leçon n°104). On
       * exige donc que « contour » arrive AVANT la fiche, repérée par sa propre
       * formule (« px de dessin ») et non par une chaîne du correctif : le banc
       * ne récite pas la phrase qu'on va écrire, il mesure leur ORDRE.
       */
      const noteTexte = String(lu.note)
      const iContour = noteTexte.search(/contour/i)
      const iFiche = noteTexte.search(/px de dessin/i)
      j.cas('A15 · pendant la frappe, la note VISIBLE annonce le CONTOUR EN TÊTE',
        '« contour » avant la fiche technique (« px de dessin »)',
        lu.noteVisible
          ? `contour@${iContour} · fiche@${iFiche} · « ${noteTexte.slice(0, 90)}… »`
          : 'note MASQUÉE',
        lu.noteVisible === true && iContour >= 0 && iFiche >= 0 && iContour < iFiche)
      // MÊME GARDE DE VISIBILITÉ que le cas frère, et pour la même raison : sans
      // elle, ce cas resterait vert panneau fermé (vérifié au run saboté), donc
      // il prouverait le contenu d'une phrase que personne ne peut lire.
      j.cas('A15 · elle dit aussi ce que ça n’est PAS (des lettres pleines)',
        'la note contient « plein »',
        lu.noteVisible ? `« ${noteTexte.slice(0, 120)}… »` : 'note MASQUÉE',
        lu.noteVisible === true && /plein/i.test(noteTexte))

      // Le toast de POSE le redit une fois — la dernière occasion de le lire.
      await page.evaluate(() => window.__encre.texteOps.poser())
      await frame(page, 2)
      const toast = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      j.cas('A15 · le message de pose redit en quoi le texte a été posé',
        'le toast contient « contour »', `« ${toast} »`, /contour/i.test(toast))

      /**
       * CONTRE-PREUVE — elle saborde l'INSTRUMENT (leçon n°104) et elle passe PAR
       * `noteLue()`, pas par une chaîne littérale : on FERME le panneau, et on
       * exige de l'oracle qu'il rende `noteVisible: false` sur `#tx-note` —
       * dont AUCUNE règle propre n'a changé, seul un ancêtre est masqué. C'est
       * exactement ce que la version précédente de ce banc ne savait pas voir,
       * et tant qu'elle ne le voyait pas, les cas ci-dessus étaient verts sans
       * rien prouver. L'assertion et cette phrase disent donc la même chose.
       *
       * La fermeture passe par le GESTE QUI FERME RÉELLEMENT un panneau : le
       * premier contact sur le canvas (`src/tools.ts:881`, règle Procreate) —
       * il est CONSOMMÉ et ne pose aucun trait. Le bouton `#btn-texte`, lui,
       * rouvrirait une composition en même temps qu'il referme le popover.
       */
      const TAPS = [[900, 600], [980, 640], [700, 300]]
      let tap = null
      for (const [x, y] of TAPS) {
        const pts = [[x, y, 0.5], [x + 2, y + 1, 0.5], [x + 4, y + 2, 0.5]]
        if ((await obstacle(page, pts)) === null) { tap = pts; break }
      }
      if (tap === null) throw new Error('aucune zone de canvas libre pour refermer le panneau')
      await geste(cdp, tap)
      await frame(page, 2)
      const ferme = await noteLue()
      j.cas('prémisse · le contact sur le canvas a bien REFERMÉ le panneau Texte',
        'la classe `ouvert` est retirée', `panneau ${ferme.panneauOuvert}`,
        ferme.panneauOuvert === false)
      j.cas('contre-preuve · panneau FERMÉ, l’oracle DOIT voir `#tx-note` masquée',
        'l’oracle voit encore #tx-note visible',
        `panneau ${ferme.panneauOuvert} · noteVisible ${ferme.noteVisible} · corpsVisible ${ferme.corpsVisible}`,
        ferme.noteVisible === true, { contrePreuve: true })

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
        `écart du L nul alors que sa source est décalée de ${DECALAGE_SABOTAGE} px`,
        sabotage ?? 'cas 5 non joué',
        sabotage !== null && sabotage.brut <= ECART_CORRIGE_MAX,
        { contrePreuve: true },
      )

      /* ── 9. Aucune erreur de page ── */
      j.cas('9 · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  },
)
