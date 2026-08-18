/**
 * BANC DU COÛT DU LASSO — la bloquante T3, et le trou qui l'a laissée passer.
 *
 * `banc:t3` mesure la CORRECTION de la découpe : est-elle en biais, prend-elle
 * la demi-largeur, le verrou la neutralise-t-il. Il ne mesure JAMAIS ce qu'elle
 * COÛTE. C'est par là que la passe transverse a pu tourner sur 96,8 % des
 * candidats pendant trois bancs verts — et le pire cas est le geste le plus
 * banal : entourer un dessin sans presque rien chevaucher.
 *
 * CE BANC MESURE DEUX GRANDEURS, et la seconde est la plus importante :
 *
 *  1. **la plus longue TÂCHE au relâché** (`PerformanceObserver` sur
 *     `longtask`). C'est le gel que la main sent, et c'est la grandeur dans
 *     laquelle la bloquante a été énoncée (64 ms avant la tranche, 115 après).
 *     On la prend là plutôt qu'avec un `performance.now()` autour du geste
 *     parce qu'un chronomètre posé par le banc mesure le TEMPS DU BANC, y
 *     compris ses allers-retours CDP, alors que `longtask` est ce que le
 *     navigateur lui-même déclare bloquant ;
 *  2. **le RATIO DE DISCRIMINATION** `payants / candidats`
 *     (`__encre.coutLasso()`). La milliseconde est bruitée d'une machine à
 *     l'autre et d'un lancement à l'autre ; le ratio, lui, est une propriété du
 *     CHEMIN. C'est lui qui dit si le correctif marche, et lui qui rougira
 *     encore quand la mesure temporelle sera noyée par une machine plus rapide.
 *
 * Et il exerce la MOITIÉ INVERSE : un lasso qui traverse vraiment le semis DOIT
 * faire payer la passe. Un garde de coût qui écarterait tout serait vert ici et
 * aurait tué la coupe transverse — c'est la contre-preuve n°2.
 */

import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil, etat, obstacle } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** Le semis : 6 000 traits, celui de la mesure du constat.
 * ⚠️ `?seed=N` avec N ≥ 1 est ce qui COUPE la persistance (`persist.enabled =
 * false`, main.ts) : sans lui le banc écrirait dans l'IndexedDB du document de
 * Reda. Ne jamais « simplifier » cette query. */
const SEMIS = '?seed=6000'
/** Le nombre de traits que ce semis DOIT poser — relu après chaque geste. */
const TRAITS = 6000
/** Le dézoom visé, celui du constat. Atteint à la molette, jamais écrit. */
const ZOOM = 0.1
/** Tolérance sur le zoom atteint : la molette avance par crans de ×0,75. */
const ZOOM_MARGE = 0.35

/**
 * SEUIL n°1 — la plus longue tâche au relâché, en ms.
 *
 * ⚠️ D'OÙ SORT CE CHIFFRE, et pourquoi il n'est pas le 64 ms du constat.
 * Le constat énonce la bloquante en « 64 ms avant la tranche, 115 après », sur
 * la machine et le lasso de la garde. Rejoué ici (Chrome sans tête, 622
 * candidats, lasso de 1 201 sommets), l'A/B du correctif donne **151 ms sans le
 * garde `anyBord`, 87 / 73 / 60 ms avec** — trois lancements, mêmes compteurs
 * au trait près, la milliseconde seule variant de 45 %. Le seuil BRACKETTE donc
 * les deux colonnes : vert sur la pire des trois mesures du correctif, rouge sur
 * la colonne sans lui. Il est volontairement large, parce que c'est le RATIO
 * (seuil n°3) qui tranche ; celui-ci ne fait qu'interdire le retour du gel.
 */
const SEUIL_TACHE_MS = 120
/**
 * SEUIL n°2 — `selectByLasso` seule, en ms, sans le plancher de 50 ms des
 * `longtask` et sans la construction des aperçus qui la suit.
 *
 * Même bracket : **139 ms sans le garde, 71 / 67 / 56 avec**.
 *
 * ⚠️ CE QUI RESTE, et pourquoi ce n'est pas 45 ms. Le reliquat n'est PAS la
 * passe transverse : c'est la boucle de classification elle-même, un
 * `pointInPoly` en O(sommets) par point de trait — 622 candidats × ~13 points ×
 * 1 201 sommets ≈ 9,7 M tests d'arête. Ce coût-là existait AVANT la tranche T3
 * et il est hors de ce diff ; le viser ici ferait rougir le banc sur autre chose
 * que ce qu'il mesure.
 */
const SEUIL_LASSO_MS = 100
/**
 * SEUIL n°3 — la part des candidats qui paie `polyToStrokeLocal`, `bakeRadius`
 * et `sectionsTransverses`. Elle valait 96,8 % dans le constat. Sur un lasso qui
 * enferme sans chevaucher, seuls les traits que la frontière frôle ont quelque
 * chose à couper : 15 % est large, et c'est voulu — le banc doit rougir sur une
 * régression, pas sur une variation de géométrie.
 */
const SEUIL_PAYANTS = 0.15
/** Sous ce nombre de candidats, le lasso ne prouve rien : prémisse fausse. */
const CANDIDATS_MIN = 300
/** Plafond d'aperçus de `main.ts`. Au-delà, les traits sortent AVANT la passe
 * chère pour une raison qui n'est pas le correctif : la mesure serait flattée. */
const PREVIEW_MAX = 64

/** Le lasso ENFERMANT : un cercle à main levée, 1 200 sommets. */
const LASSO_R = 210
const LASSO_N = 1200
/** Amplitude du tremblement de la main, en px écran. */
const LASSO_JITTER = 3

/** La BANDE qui traverse — la moitié inverse du banc. Bornes RELATIVES au
 * centre du semis, comme le cercle : la caméra décide où il est. */
const BANDE = { dx: 250, dy: 30, n: 400 }

/* ─────────────────────────────── outillage ─────────────────────────────── */

/**
 * ATTEND QUE L'APP SOIT LÀ avant toute lecture de `window.__encre`.
 *
 * Le serveur de dev est PARTAGÉ : une sauvegarde dans `src/` par un autre
 * chantier fait recharger la page entière (Vite), et toute lecture tombée dans
 * la fenêtre entre le rechargement et le boot lève « Cannot read properties of
 * undefined ». Une exception avorte la campagne sans rien dire de ce qui s'est
 * passé ; on préfère attendre le boot, laisser la GARDE de prémisse constater
 * la navigation, et rendre un cas ROUGE qui nomme la cause.
 */
async function encrePret(page) {
  await page.waitForFunction(
    () => typeof window.__encre === 'object' && window.__encre !== null,
    null,
    { timeout: 20000 },
  )
}

/** Bruit déterministe : même banc, même lasso, d'un lancement à l'autre. */
function alea(graine) {
  let a = graine
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Le cercle à main levée, centré sur `cx, cy` — un vrai geste, pas 4 sommets. */
function cercleMain(cx, cy, r, n) {
  const rnd = alea(0x5eed10)
  const pts = []
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    // Deux composantes : une ondulation lente (le bras) et un grain fin (la
    // main). Le lasso reste convexe, donc il ENFERME sans se recouper.
    const rr = r + Math.sin(a * 5) * LASSO_JITTER + (rnd() - 0.5) * LASSO_JITTER
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 0.5])
  }
  return pts
}

/** La bande horizontale, tracée d'un trait comme un aller-retour de la main. */
function bandeMain(cx, cy) {
  const { dx, dy, n } = BANDE
  const x0 = cx - dx
  const x1 = cx + dx
  const pts = []
  for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, cy - dy, 0.5])
  for (let i = 0; i <= n; i++) pts.push([x1 + ((x0 - x1) * i) / n, cy + dy, 0.5])
  pts.push([x0, cy - dy, 0.5])
  return pts
}

/** Dézoome À LA MOLETTE (le vrai contrôle), vers le point donné. */
async function dezoomer(page, cdp, x, y, cible) {
  for (let k = 0; k < 40; k++) {
    await encrePret(page)
    const z = await page.evaluate(() => window.__encre.camera.zoom)
    if (z <= cible) break
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel', x, y, deltaX: 0, deltaY: 120, modifiers: 2, pointerType: 'mouse',
    })
    await page.waitForTimeout(40)
  }
  // Le zoom est LISSÉ (~90 ms sur rAF) : attendre qu'il se pose, sinon la
  // caméra bouge encore sous le lasso et le geste ne porte pas où on croit.
  let prec = -1
  for (let k = 0; k < 60; k++) {
    await encrePret(page)
    const z = await page.evaluate(() => window.__encre.camera.zoom)
    if (Math.abs(z - prec) < 1e-9) break
    prec = z
    await page.waitForTimeout(50)
  }
  return prec
}

/** Arme l'observateur de tâches longues et rend l'instant du marqueur. */
async function armerTaches(page) {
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
    return { marque: performance.now(), supporte: window.__tachesOk }
  })
}

/** La plus longue tâche déclarée depuis `marque`. 0 = aucune ≥ 50 ms. */
async function plusLongueTache(page, marque) {
  await page.waitForTimeout(400) // les entrées arrivent sur une tâche ultérieure
  return page.evaluate(
    (m) => (window.__taches ?? []).filter((e) => e.t >= m - 1).reduce((x, e) => Math.max(x, e.d), 0),
    marque,
  )
}

/**
 * Un lasso complet, sa mesure de coût, ET L'ÉTAT QUI LA QUALIFIE.
 *
 * `navs` et `etat` sont relus APRÈS le geste, pas avant : ce sont eux qui
 * disent si la mesure porte sur le document qu'on croit (cf. `garde`).
 */
async function lasso(page, cdp, navs, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
  const navAvant = navs.length
  const { marque, supporte } = await armerTaches(page)
  await geste(cdp, pts)
  await frame(page, 3)
  // A/B AU STASH : sans le correctif, la sonde `coutLasso` n'existe pas. Le banc
  // doit alors ROUGIR sur les cas de ratio (l'instrument manque) tout en
  // continuant de mesurer la TÂCHE, qui, elle, ne dépend d'aucune sonde — c'est
  // cette colonne-là qui donne le « avant ».
  await encrePret(page)
  const cout = await page.evaluate(() =>
    typeof window.__encre.coutLasso === 'function' ? window.__encre.coutLasso() : null)
  const tache = supporte ? await plusLongueTache(page, marque) : -1
  const apres = await etat(page)
  const commun = {
    enAttente: apres.enAttente,
    traits: apres.traits,
    outil: apres.outilModele,
    navs: navs.length - navAvant,
    tache: +tache.toFixed(1),
    supporte,
  }
  return cout === null
    ? { sonde: false, candidats: 0, payants: 0, transverses: 0, aCheval: 0, ms: -1, ...commun }
    : { sonde: true, ...cout, ms: +cout.ms.toFixed(1), ...commun }
}

/**
 * LA GARDE DE PRÉMISSE DU COÛT — « cette mesure porte-t-elle sur quelque chose ? »
 *
 * ⚠️ C'EST LE CAS QUI A MANQUÉ, et il a failli rendre le banc complaisant : sur
 * une passe où la page s'était rechargée en cours de route (une sauvegarde dans
 * `src/` pendant la campagne → rechargement complet par Vite), le lasso tombait
 * sur un document neuf, l'outil était retombé sur la brosse, `selectByLasso` ne
 * tournait donc JAMAIS et la sonde rendait ses valeurs initiales : **0 candidat,
 * 0 payant, 0 ms**. Le cas du temps affichait « 0 ms » et le ratio se calculait
 * sur un dénominateur nul — deux nombres qui MENTENT, et dans le sens flatteur.
 * Un ratio, une moyenne, un pourcentage sur un ensemble vide ne se comparent à
 * aucun seuil : ils se REFUSENT.
 *
 * Rend `null` si la mesure est qualifiée, sinon la raison en toutes lettres,
 * que l'appelant affiche À LA PLACE du chiffre.
 *
 * `sonde` n'est PAS exigée ici : à l'A/B au stash l'instrument n'existe pas et
 * la TÂCHE reste mesurable — c'est cette colonne-là qui donne le « avant ». Les
 * cas qui ont besoin du ratio ajoutent l'exigence eux-mêmes.
 */
function garde(c, { minCandidats = 0 } = {}) {
  if (c === null) return 'PRÉMISSE FAUSSE — aucun lasso joué'
  if (c.navs > 0) {
    return `PRÉMISSE FAUSSE — la page s’est rechargée ${c.navs} fois pendant la passe` +
      ' (une écriture dans src/ ? Vite recharge alors la page entière) : document et caméra sont neufs'
  }
  if (c.traits !== TRAITS) return `PRÉMISSE FAUSSE — ${c.traits} traits au lieu de ${TRAITS} : le semis n’est pas celui qu’on croit`
  if (c.outil !== 'lasso') return `PRÉMISSE FAUSSE — outil « ${c.outil} » : le geste n’est pas allé à la sélection`
  if (c.sonde && c.candidats === 0) {
    return 'PRÉMISSE FAUSSE — 0 candidat : le lasso n’a rencontré AUCUN trait, il n’y a rien à mesurer'
  }
  if (c.sonde && c.candidats < minCandidats) {
    return `PRÉMISSE FAUSSE — ${c.candidats} candidats (min ${minCandidats}) : échantillon trop maigre pour un ratio`
  }
  if (!c.sonde && c.enAttente === 0) {
    return 'PRÉMISSE FAUSSE — sans sonde ET sans aperçu armé, rien ne prouve que selectByLasso a tourné'
  }
  return null
}

const pct = (c) => (c.candidats === 0 ? -1 : +(c.payants / c.candidats).toFixed(3))
const resume = (c) =>
  `candidats ${c.candidats} · horsPortée ${c.horsPortee} · àCheval ${c.aCheval} · enfermés ${c.enfermes}` +
  ` · dehorsProches ${c.dehorsProches} · PAYANTS ${c.payants} (${(pct(c) * 100).toFixed(1)} %)` +
  ` · transverses ${c.transverses} · aperçus ${c.enAttente} · ${c.ms} ms · tâche ${c.tache} ms`

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC COÛT DU LASSO — la passe transverse ne paie que la frontière', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
  /** Une page qui se RECHARGE en cours de campagne remettrait le semis et la
   * caméra à neuf sans le dire, et toutes les mesures d'après porteraient sur
   * un autre document. On la compte plutôt que de la subir. */
  const navs = []
  page.on('framenavigated', (f) => navs.push(f.url()))
  try {
    /* ── prémisse : le semis est là, la caméra est au dézoom annoncé ── */
    await encrePret(page)
    const [ox, oy] = await page.evaluate(() => [
      window.__encre.camera.worldToScreenX(0, 0),
      window.__encre.camera.worldToScreenY(0, 0),
    ])
    const zoom = await dezoomer(page, cdp, ox, oy, ZOOM)
    await encrePret(page)
    const [cx, cy] = await page.evaluate(() => [
      window.__encre.camera.worldToScreenX(0, 0),
      window.__encre.camera.worldToScreenY(0, 0),
    ])
    await choisirOutil(page, 'selection')
    const dep = await etat(page)
    const bonneCamera =
      zoom > 0 && Math.abs(zoom - ZOOM) / ZOOM <= ZOOM_MARGE && dep.traits === TRAITS && dep.enAttente === 0
    j.cas(
      'prémisse · semis dense au dézoom annoncé',
      `${TRAITS} traits, zoom ≈ ${ZOOM} (±${ZOOM_MARGE * 100} %), outil lasso`,
      { traits: dep.traits, zoom: +zoom.toFixed(4), outil: dep.outilModele, enAttente: dep.enAttente },
      bonneCamera && dep.outilModele === 'lasso',
    )

    /* ── LE GESTE NOMINAL : entourer, sans presque rien chevaucher ── */
    let enfermant = null
    if (bonneCamera) {
      const pts = cercleMain(cx, cy, LASSO_R, LASSO_N)
      enfermant = await lasso(page, cdp, navs, pts)
      j.note(`lasso enfermant (${pts.length} sommets) : ${resume(enfermant)}`)
      await page.keyboard.press('Escape')
      await frame(page, 2)
    }

    /* ── LA MOITIÉ INVERSE : un lasso qui TRAVERSE ── */
    let bande = null
    if (bonneCamera) {
      bande = await lasso(page, cdp, navs, bandeMain(cx, cy))
      j.note(`bande traversante : ${resume(bande)}`)
      await page.keyboard.press('Escape')
      await frame(page, 2)
    }

    /**
     * LES PRÉMISSES DES MESURES, une par lasso, calculées AVANT tout verdict.
     *
     * `enfRatio` ajoute au garde commun les deux exigences propres au ratio :
     * un échantillon assez gros, et le PLAFOND D'APERÇUS non atteint — au-delà
     * de `PREVIEW_MAX` les candidats suivants sortent AVANT la passe chère pour
     * une raison qui n'est pas le correctif, et le ratio serait flatté par le
     * plafond au lieu d'être mesuré.
     */
    const enfBase = garde(enfermant)
    const enfRatio =
      enfBase ??
      (!enfermant.sonde
        ? 'PRÉMISSE FAUSSE — sonde `__encre.coutLasso` absente : aucun ratio mesurable'
        : garde(enfermant, { minCandidats: CANDIDATS_MIN }) ??
          (enfermant.enAttente >= PREVIEW_MAX
            ? `PRÉMISSE FAUSSE — ${enfermant.enAttente} aperçus (plafond ${PREVIEW_MAX}) : le ratio serait flatté par le plafond`
            : null))
    const bandeRatio =
      garde(bande, { minCandidats: 20 }) ??
      (!bande.sonde ? 'PRÉMISSE FAUSSE — sonde `__encre.coutLasso` absente' : null)

    /* ── 1. LE RATIO DE DISCRIMINATION — la grandeur qui tranche ── */
    j.cas(
      `1 · discrimination (payants / candidats ≤ ${SEUIL_PAYANTS})`,
      `≤ ${(SEUIL_PAYANTS * 100).toFixed(0)} % (96,8 % au constat)`,
      enfRatio ?? resume(enfermant),
      enfRatio === null && pct(enfermant) <= SEUIL_PAYANTS,
    )

    /* ── 2. LA PLUS LONGUE TÂCHE AU RELÂCHÉ — le gel que la main sent ── */
    j.cas(
      `2 · plus longue tâche au relâché ≤ ${SEUIL_TACHE_MS} ms`,
      `≤ ${SEUIL_TACHE_MS} ms (64 avant la tranche, 115 après)`,
      enfBase ??
        (!enfermant.supporte ? 'PRÉMISSE FAUSSE — ce Chrome ne déclare pas les longtask' : `${enfermant.tache} ms`),
      enfBase === null && enfermant.supporte && enfermant.tache <= SEUIL_TACHE_MS,
    )

    /* ── 3. `selectByLasso` SEULE — l'attribution, sans le plancher de 50 ms ── */
    j.cas(
      `3 · selectByLasso ≤ ${SEUIL_LASSO_MS} ms`,
      `≤ ${SEUIL_LASSO_MS} ms (97 au constat, dont ~55 de sectionsTransverses)`,
      enfRatio ?? `${enfermant.ms} ms`,
      enfRatio === null && enfermant.ms <= SEUIL_LASSO_MS,
    )

    /**
     * 4. L'INVARIANT DE SÛRETÉ, et c'est le cas qui prime sur toutes les
     * millisecondes de ce fichier : **le garde ne doit JAMAIS refuser la passe à
     * un trait que la frontière traverse**. `payants ≥ àCheval` est la forme
     * vérifiable de cette phrase — un trait dont la médiane est à la fois dedans
     * et dehors a forcément la frontière dans sa bbox, donc il doit avoir payé.
     * Il est vérifié sur les DEUX lassos : celui qui enferme (là où le garde
     * écarte le plus) et celui qui traverse (là où il ne doit rien écarter).
     *
     * ⚠️ `àCheval ≥ 1` est EXIGÉ des deux côtés : `0 ≥ 0` est vrai et ne prouve
     * rien. C'est la même faute que le ratio sur dénominateur nul.
     *
     * Le cas de Reda — le lasso qui LONGE un trait épais pour n'en prendre que
     * la demi-largeur — est prouvé au trait près par `banc:t3` (cas 1 et 2), qui
     * doit rester identique au chiffre après ce diff. Ici on prouve l'autre
     * moitié : que la passe TOURNE encore dans une scène dense.
     */
    const refus = enfRatio ?? bandeRatio
    const jamaisRefuse = (c) => c.aCheval >= 1 && c.payants >= c.aCheval
    j.cas(
      '4 · aucun trait à cheval n’est refusé par le garde',
      'payants ≥ àCheval ≥ 1 sur les deux lassos, et la passe transverse tourne encore',
      refus ??
        `enfermant ${enfermant.payants} ≥ ${enfermant.aCheval} · bande ${bande.payants} ≥ ${bande.aCheval}` +
          ` · transverses bande ${bande.transverses}`,
      refus === null && jamaisRefuse(enfermant) && jamaisRefuse(bande) && bande.transverses >= 1,
    )

    /* ── CP1 : « la passe chère tourne encore sur presque tous les candidats » ── */
    j.cas(
      'CP1 · « le lasso enfermant fait encore payer ≥ 90 % de ses candidats »',
      '≥ 90 % de payants sur le geste nominal',
      enfRatio ?? `${(pct(enfermant) * 100).toFixed(1)} %`,
      enfRatio === null && pct(enfermant) >= 0.9,
      { contrePreuve: true },
    )

    /* ── CP2 : « le garde écarte TOUT, même ce qu'il faut couper » ── */
    j.cas(
      'CP2 · « la bande traversante discrimine elle aussi »',
      `≤ ${(SEUIL_PAYANTS * 100).toFixed(0)} % de payants sur une bande qui coupe tout`,
      bandeRatio ?? `${(pct(bande) * 100).toFixed(1)} % · transverses ${bande.transverses}`,
      // Prémisse EXIGÉE dans le verdict : sans elle, une passe où le lasso ne
      // rencontre rien rend `pct = −1`, qui est « ≤ 15 % », et la contre-preuve
      // PASSE — le banc se déclarerait alors complaisant sur un chiffre qui n'a
      // jamais été mesuré. Une contre-preuve sur échantillon vide ne tombe pas :
      // elle n'existe pas.
      bandeRatio === null && pct(bande) <= SEUIL_PAYANTS,
      { contrePreuve: true },
    )

    /**
     * Les navigations sont comptées à DEUX granularités, et seule la seconde
     * invalide un chiffre : un rechargement AVANT la mise en place est rattrapé
     * (la prémisse est reconstruite et re-vérifiée derrière), un rechargement
     * PENDANT un lasso rend la mesure de ce lasso caduque — c'est `garde` qui le
     * dit, cas par cas. Le total reste affiché : il nomme le serveur de dev
     * partagé comme cause quand un chiffre part de travers.
     */
    const navMesure = (enfermant?.navs ?? 0) + (bande?.navs ?? 0)
    j.cas('page saine', '0 erreur JS remontée, 0 rechargement PENDANT une mesure',
      `${erreurs.length === 0 ? '0 erreur' : erreurs.join(' | ')} · ${navs.length} navigation(s) au total,` +
      ` dont ${navMesure} pendant une mesure`,
      erreurs.length === 0 && navMesure === 0)
  } finally {
    await fermer()
  }
})
