/**
 * BANC DU COÛT DE LA LAME — la courbe morceaux → coût, et le fait qu'elle est PLATE.
 *
 * ⚠️ CE BANC EXISTE POUR ÉPINGLER UN RÉSULTAT NÉGATIF, et c'est son seul rôle :
 * **le nombre de morceaux n'est PAS l'axe du coût de la lame**. Sans trace, ce
 * fait-là se re-cherche tous les six mois — c'est même la tranche « plafond de
 * morceaux » qui a failli être dépensée sur l'intuition inverse.
 *
 * CE QUI EST MESURÉ, et pourquoi ces deux-là :
 *   1. la plus longue TÂCHE au relâché (`longtask`). La lame MUTE dans le
 *      `pointerup`, sans aperçu : rien ne s'étale sur des frames, donc il n'y a
 *      pas de traîne à chercher — tout est dans une tâche ;
 *   2. les frames > 33 ms dans la seconde et demie qui suit, pour la traîne
 *      qu'on ne croit pas exister (montage des meshes, cuisson des chunks).
 *      ⚠️ `longtask` ne descend PAS sous 50 ms : « tâche 0 » veut dire « aucune
 *      tâche ≥ 50 ms », jamais « gratuit ». C'est la colonne « pire frame » qui
 *      porte le grain fin, et c'est pour ça qu'elle est là.
 *
 * CE QUE LA LAME N'A PAS, et qui rend le banc capable d'aller loin : elle ne lit
 * PAS `getCoalescedEvents` (`main.ts`, `cutPts.push(e.clientX, e.clientY)`). Le
 * peigne CDP dépasse donc n'importe quelle main — jusqu'à 15 365 sommets de
 * lame ici — et c'est la garantie que le plateau mesuré n'est pas un plafond de
 * cadence du harnais.
 */

import { frame, geste, journal, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, etat, obstacle, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=1` avec N ≥ 1 est ce qui COUPE la persistance (`persist.enabled =
 * false`, main.ts) : sans lui le banc écrirait dans l'IndexedDB du document de
 * Reda. Ne jamais « simplifier » cette query. */
const SEMIS = '?seed=1'
/** Traits du semis. Le banc en pose UN de plus, celui qu'il tranche. */
const TRAITS_SEMIS = 2

/** Le trait cible : horizontal, presque toute la largeur. */
const Y_TRAIT = 400
const X0 = 160
const X1 = 1140

/**
 * ÉPAISSEUR DU TRAIT TRANCHÉ — et c'est le paramètre qui commande TOUT le banc.
 *
 * Le seul borneur de morceaux qui existe aujourd'hui est `morceauxUtiles` : il
 * exige `arc > rayon du bout coupé` pour CHAQUE morceau, et refuse la coupe
 * entière du trait sinon. Le plafond réel est donc **L / r**, le rapport
 * d'aspect du trait — pas une constante. Mesuré : 82 morceaux à l'épaisseur 40,
 * **642 à l'épaisseur 2**. Un banc joué sur un trait épais conclurait « la lame
 * est bornée à 82 » et se tromperait d'un facteur 8.
 */
const EPAISSEUR = 2
/** Dents du peigne. La dernière valeur DOIT franchir le refus (`lamelles`). */
const DENTS = [40, 80, 160, 320, 640]

/**
 * SEUIL — AUCUNE TÂCHE BLOQUANTE, quel que soit le nombre de morceaux.
 *
 * ⚠️ POURQUOI LA TÂCHE ET PAS LE COMPTE DE FRAMES > 33 ms. Le premier jet de ce
 * banc jugeait « 0 frame > 33 ms », et ce seuil-là FLOTTE : trois lancements du
 * MÊME banc sur la MÊME machine ont rendu 0, puis 1, puis 2 frames longues sur
 * 1 300 à 12 000 — le seuil de 33 ms tombe pile sur la gigue d'une machine qui
 * fait autre chose à côté, et un banc qui rougit une fois sur trois n'accuse
 * personne, il use celui qui le lit. `longtask` (≥ 50 ms) est déclarée par le
 * NAVIGATEUR lui-même comme bloquante : elle est l'énoncé exact de ce qu'on
 * veut épingler — **créer 642 traits en un geste ne bloque pas** — et elle a
 * valu 0 à toutes les passes, à tous les lancements.
 *
 * Le compte de frames longues reste RAPPORTÉ, sans être jugé : il porte le
 * grain fin sous les 50 ms, et le jour où il cessera de flotter il pourra
 * devenir un cas.
 */
const TACHE_MAX_MS = 0
/** En dessous, le peigne ne prouve rien : prémisse fausse. */
const MORCEAUX_MIN = 500

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Le serveur de dev est PARTAGÉ : une sauvegarde dans `src/` fait recharger la
 * page entière (Vite), et toute lecture tombée dans la fenêtre lève. On attend
 * le boot plutôt que de subir une exception qui ne dirait rien. */
async function pret(page) {
  await page.waitForFunction(() => window.__encre != null, null, { timeout: 20000 })
}

/**
 * LE PEIGNE — `2N + 1` dents verticales qui traversent le trait, donc `2N + 2`
 * morceaux attendus.
 *
 * ⚠️ DEUX SOMMETS PAR DENT, ET C'EST LE POINT DE CONCEPTION DU BANC. La lame a
 * DEUX axes de coût, et un peigne densément échantillonné les CONFOND parce
 * qu'ils grandissent ensemble :
 *   - le nombre de MORCEAUX (ce que ce banc mesure) ;
 *   - le nombre de SOMMETS de la lame, qui se paie ailleurs et autrement —
 *     `cutGfx.poly(cutPts)` redessine la polyligne ENTIÈRE à chaque
 *     `pointermove`, donc en O(n²) sur la durée du geste, sur le chemin
 *     pointeur→pixel.
 * Mesuré en confondant les deux (4 sommets par dent) : la frame longue arrivait
 * à 3 845 sommets, et on ne pouvait pas dire lequel des deux axes la portait.
 * Avec deux sommets par dent, 642 morceaux ne coûtent que ~1 280 sommets — et
 * le second axe est mesuré séparément par `tremblement()`, qui fait l'inverse.
 */
function peigne(dents, y0 = 300, y1 = 500) {
  const pts = []
  const n = dents * 2
  for (let i = 0; i <= n; i++) {
    const x = X0 + ((X1 - X0) * i) / n
    const yA = i % 2 === 0 ? y0 : y1
    const yB = i % 2 === 0 ? y1 : y0
    if (i === 0) pts.push([x, yA, 0.5])
    pts.push([x, yB, 0.5])
    if (i < n) pts.push([X0 + ((X1 - X0) * (i + 1)) / n, yB, 0.5])
  }
  return pts
}

/**
 * LE CONTRÔLE QUI ISOLE — beaucoup de SOMMETS, presque aucun morceau.
 *
 * Une lame qui tremble longuement AU-DESSUS du trait puis le traverse UNE fois :
 * `sommets` élevé, `morceaux = 2`. Si la frame longue suit celle-ci et pas le
 * peigne, alors elle appartient au TRACÉ et non à la coupe — et l'attribution
 * est faite par la mesure, pas par le raisonnement.
 */
function tremblement(sommets) {
  const pts = []
  const nHaut = sommets - 12
  for (let i = 0; i <= nHaut; i++) {
    const x = X0 + ((X1 - X0) * i) / nHaut
    pts.push([x, 250 + (i % 2 === 0 ? -6 : 6), 0.5])
  }
  // la seule traversée, à la toute fin
  for (let k = 1; k <= 12; k++) pts.push([X1, 250 + (300 * k) / 12, 0.5])
  return pts
}

/** Arme les deux horloges et rend l'instant du marqueur. */
async function armerHorloges(page) {
  return page.evaluate(() => {
    if (window.__taches === undefined) {
      window.__taches = []
      window.__tachesOk =
        typeof PerformanceObserver !== 'undefined' &&
        (PerformanceObserver.supportedEntryTypes ?? []).includes('longtask')
      if (window.__tachesOk) {
        new PerformanceObserver((l) => {
          for (const e of l.getEntries()) window.__taches.push({ t: e.startTime, d: e.duration })
        }).observe({ entryTypes: ['longtask'] })
      }
    }
    window.__frames = []
    let p = performance.now()
    const tick = () => {
      const n = performance.now()
      window.__frames.push(n - p)
      p = n
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    return performance.now()
  })
}

/** Une passe complète : document neuf, un trait posé, un peigne, sa mesure. */
async function passe(dents, faireGeste = null) {
  const { page, cdp, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
  const navs = []
  const erreurs = []
  page.on('framenavigated', (f) => navs.push(f.url()))
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    await pret(page)
    await choisirOutil(page, 'stylo')
    await reglerTaille(page, EPAISSEUR)
    const trace = segment(X0 - 10, Y_TRAIT, X1 + 10, Y_TRAIT, 60, 0.6)
    const geneT = await obstacle(page, trace)
    if (geneT !== null) throw new Error(`tracé masqué : ${geneT}`)
    await geste(cdp, trace)
    await frame(page, 3)
    const avant = await etat(page)
    await choisirOutil(page, 'cutter')
    const pts = faireGeste === null ? peigne(dents) : faireGeste()
    const gene = await obstacle(page, pts)
    if (gene !== null) throw new Error(`lame masquée : ${gene}`)
    const marque = await armerHorloges(page)
    await geste(cdp, pts)
    await frame(page, 3)
    // LA TRAÎNE : montage des meshes, cuisson des chunks. 1,5 s parce que c'est
    // au-delà de ce qu'un ticker met à rattraper une file de montage.
    await page.waitForTimeout(1500)
    await frame(page, 3)
    const m = await page.evaluate((mq) => {
      const t = (window.__taches ?? []).filter((e) => e.t >= mq - 1)
      // Les deux premières frames sont celles de l'armement : elles portent le
      // coût du banc, pas celui de la lame.
      const f = (window.__frames ?? []).slice(2)
      return {
        tache: t.reduce((x, e) => Math.max(x, e.d), 0),
        framesLongues: f.filter((d) => d > 33).length,
        pireFrame: f.length ? Math.max(...f) : 0,
        frames: f.length,
        lame: window.__encre.lame(),
        supporte: window.__tachesOk,
      }
    }, marque)
    const apres = await etat(page)
    return {
      dents,
      sommetsLame: pts.length,
      traitsAvant: avant.traits,
      traitsApres: apres.traits,
      outil: apres.outilModele,
      navs: navs.length,
      erreurs: erreurs.length,
      ...m,
    }
  } finally {
    await fermer()
  }
}

/**
 * LA GARDE DE PRÉMISSE — « cette mesure porte-t-elle sur quelque chose ? »
 * Un ratio, une moyenne, un « 0 frame longue » sur un geste qui n'a jamais eu
 * lieu ne se comparent à aucun seuil : ils se REFUSENT (leçon n°95).
 */
function garde(r) {
  if (r.navs > 0) {
    return `PRÉMISSE FAUSSE — la page s'est rechargée ${r.navs} fois (une écriture dans src/ ? Vite recharge alors la page entière)`
  }
  if (r.erreurs > 0) return `PRÉMISSE FAUSSE — ${r.erreurs} erreur(s) JS pendant la passe`
  if (r.outil !== 'cut') return `PRÉMISSE FAUSSE — outil « ${r.outil} » : le geste n'est pas allé à la lame`
  if (r.traitsAvant !== TRAITS_SEMIS) {
    return `PRÉMISSE FAUSSE — ${r.traitsAvant} traits avant la coupe au lieu de ${TRAITS_SEMIS} : le trait cible n'est pas posé`
  }
  if (!r.supporte) return 'PRÉMISSE FAUSSE — ce Chrome ne déclare pas les longtask'
  return null
}

const resume = (r) =>
  `${String(r.dents).padStart(4)} dents · lame ${String(r.sommetsLame).padStart(5)} sommets` +
  ` · MORCEAUX ${String(r.lame.morceaux).padStart(4)} (lamelles ${r.lame.lamelles})` +
  ` · balayage ${(r.lame.scanMs ?? -1).toFixed(1)} ms · doc ${r.traitsAvant}→${r.traitsApres} · tâche ${r.tache.toFixed(0)} ms` +
  ` · frames>33ms ${r.framesLongues}/${r.frames} · pire ${r.pireFrame.toFixed(0)} ms`

/* ─────────────────────────────── le banc ─────────────────────────────── */

const j = journal(`BANC LAME — le nombre de morceaux ne coûte RIEN (épaisseur ${EPAISSEUR})`)
const R = []
for (const d of DENTS) {
  const r = await passe(d)
  R.push(r)
  j.note(resume(r))
}

/** LE CONTRÔLE : autant de sommets que la plus longue passe du balayage, mais
 * une seule traversée. Joué APRÈS, et compté À PART du balayage. */
const CTRL_SOMMETS = 4000
const ctrl = await passe(-1, () => tremblement(CTRL_SOMMETS))
j.note(
  `CONTRÔLE (tremblement) · lame ${ctrl.sommetsLame} sommets · MORCEAUX ${ctrl.lame.morceaux}` +
    ` · frames>33ms ${ctrl.framesLongues}/${ctrl.frames} · pire ${ctrl.pireFrame.toFixed(0)} ms`,
)

const mauvaise = [...R, ctrl].map(garde).find((g) => g !== null) ?? null
j.cas(
  `prémisse · ${DENTS.length} passes comparables, document neuf à chaque fois`,
  `0 rechargement, 0 erreur, outil lame, ${TRAITS_SEMIS} traits avant`,
  mauvaise ?? R.map((r) => `${r.dents}:${r.outil}/${r.traitsAvant}`).join(' '),
  mauvaise === null,
)

/**
 * ── 1. LA LOI DES MORCEAUX ──
 * `peigne(N)` pose `i = 0..2N`, donc **2N + 1 dents**, donc 2N + 1 traversées du
 * trait, donc **2N + 2 morceaux**. La loi est écrite ici plutôt que devinée
 * parce qu'elle est la garde du banc lui-même : si `peigne` change d'un cran,
 * ce cas tombe au lieu de laisser les suivants mesurer autre chose que ce
 * qu'ils croient (leçon n°102).
 */
const coupes = R.filter((r) => r.lame.morceaux > 0)
const loi = coupes.length > 0 && coupes.every((r) => r.lame.morceaux === r.dents * 2 + 2)
j.cas(
  '1 · loi des morceaux sur un trait unique : 2N + 2',
  '2 × dents + 2 sur chaque coupe réussie (2N + 1 dents ⇒ 2N + 1 traversées)',
  R.map((r) => `${r.dents}→${r.lame.morceaux}`).join(' '),
  loi,
)

/* ── 2. LE PLAFOND RÉEL EST L/r, ET IL SE VOIT — la coupe finit par être REFUSÉE ── */
const refus = R.filter((r) => r.lame.morceaux === 0 && r.lame.lamelles > 0)
j.cas(
  '2 · au-delà de L/r, `morceauxUtiles` REFUSE la coupe entière',
  'au moins une passe à 0 morceau ET ≥ 1 lamelle, le document inchangé',
  refus.length === 0
    ? 'aucun refus atteint — le peigne ne va pas assez loin, le plafond réel n’est pas exercé'
    : refus.map((r) => `${r.dents} dents → 0 morceau, lamelles ${r.lame.lamelles}, doc ${r.traitsAvant}→${r.traitsApres}`).join(' · '),
  refus.length > 0 && refus.every((r) => r.traitsApres === r.traitsAvant),
)

/**
 * ── 3. LE FAIT QU'ON ÉPINGLE : CET AXE NE COÛTE RIEN ──
 *
 * ⚠️ JUGÉ SUR LES SEULES PASSES OÙ LA COUPE A EU LIEU, et ce n'est pas une
 * indulgence : la passe de REFUS ne produit aucun morceau, donc une frame
 * longue qu'on lui compterait ne mesurerait pas la coupe. Elle mesurerait le
 * TRACÉ de la lame — `cutGfx.poly(cutPts)` est redessiné à chaque
 * `pointermove` sur une polyligne qui n'est bornée par rien (mesuré : 33 ms de
 * frame à 7 685 sommets, 39 ms à 15 365). C'est un autre sujet, sur un autre
 * chemin (le `pointermove`, pas le relâché), et le mélanger ici ferait rougir
 * ce banc-ci pour une raison qu'il ne nomme pas. Il est donc SORTI du verdict
 * et RAPPORTÉ à part, juste en dessous.
 */
const maxM = Math.max(...R.map((r) => r.lame.morceaux))
const pire = coupes.reduce((a, r) => (r.framesLongues > a.framesLongues ? r : a), coupes[0] ?? R[0])
const assez = maxM >= MORCEAUX_MIN
j.cas(
  `3 · aucune tâche bloquante, jusqu'à ${maxM} morceaux en UN geste`,
  `aucune longtask (> ${TACHE_MAX_MS} ms), et ≥ ${MORCEAUX_MIN} morceaux atteints`,
  mauvaise ??
    (assez
      ? `max ${maxM} morceaux · tâches : ${coupes.map((r) => `${r.dents}d→${r.tache.toFixed(0)}ms`).join(' ')}` +
        ` · frames > 33 ms (rapportées, non jugées) : ${coupes.map((r) => r.framesLongues).join('/')}`
      : `PRÉMISSE FAUSSE — seulement ${maxM} morceaux atteints (min ${MORCEAUX_MIN}) : le plateau n'est pas exercé`),
  mauvaise === null && assez && coupes.length > 0 && coupes.every((r) => r.tache <= TACHE_MAX_MS),
)

/**
 * ── 4. L'ATTRIBUTION, PAR LE CONTRÔLE QUI ISOLE ──
 *
 * Le contrôle porte 12 000 sommets de lame et DEUX morceaux : il charge le
 * TRACÉ (`cutGfx.poly(cutPts)` redessine la polyligne entière à chaque
 * `pointermove`) sans charger la coupe.
 *
 * ⚠️ CE CONTRÔLE A DÉJÀ SERVI À TUER UNE HYPOTHÈSE, et c'est pour ça qu'il
 * reste. Le premier jet de ce banc échantillonnait le peigne à 4 sommets par
 * dent : les deux axes grandissaient ensemble, une frame de 38 ms apparaissait
 * vers 3 845 sommets, et il était tentant d'en conclure que le tracé coûte en
 * O(n²). Le contrôle dit NON : **4 001 sommets, 2 morceaux, 0 frame > 33 ms**, et
 * 12 001 sommets essayés une fois avec la même conclusion. La frame isolée
 * était du bruit — une sur quatre mille. Sans ce cas, ce banc aurait épinglé un
 * défaut qui n'existe pas.
 *
 * 4 000 et non 12 000 pour le régime courant : chaque sommet est un aller-retour
 * CDP, et le contrôle à 12 001 portait à lui seul le banc de deux à cinq
 * minutes. Le résultat ne changeait pas ; le prix, si.
 *
 * ⚠️ PAS DE SEUIL, délibérément : le harnais CDP dépasse toute cadence humaine
 * (la lame ne lit pas `getCoalescedEvents`), donc ce cas OBSERVE. Le juger
 * demanderait un geste à cadence réelle, qui reste à écrire.
 */
j.note(
  `4 · ATTRIBUTION — contrôle ${ctrl.sommetsLame} sommets / ${ctrl.lame.morceaux} morceaux : ` +
    `${ctrl.framesLongues} frame(s) > 33 ms, pire ${ctrl.pireFrame.toFixed(0)} ms` +
    ` — contre le peigne ${pire.sommetsLame} sommets / ${pire.lame.morceaux} morceaux : ` +
    `${pire.framesLongues} frame(s), pire ${pire.pireFrame.toFixed(0)} ms`,
)

/**
 * CONTRE-PREUVE — « la lame est déjà bornée en COMPTE, comme `TRONCONS_MAX`
 * borne le lasso à 128 ». Elle DOIT tomber : c'est cette croyance-là qui a
 * failli faire dépenser une tranche de plafond, et le banc doit rester capable
 * de la contredire le jour où quelqu'un la reprend.
 */
j.cas(
  'CP1 · « la lame est bornée en compte, comme TRONCONS_MAX à 128 »',
  'morceaux ≤ 128 sur toutes les passes',
  `max morceaux atteint : ${maxM}`,
  maxM <= 128,
  { contrePreuve: true },
)

const b = j.bilan()
console.log(b.texte)
console.log(
  '\nDONNÉES\n' +
    JSON.stringify(
      R.map((r) => ({
        dents: r.dents,
        morceaux: r.lame.morceaux,
        lamelles: r.lame.lamelles,
        tache: +r.tache.toFixed(1),
        framesLongues: r.framesLongues,
        pireFrame: +r.pireFrame.toFixed(1),
        doc: [r.traitsAvant, r.traitsApres],
      })),
    ),
)
process.exitCode = b.vert ? 0 : 1
