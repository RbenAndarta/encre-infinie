/**
 * BANC DU COÛT DE LA LAME — la jumelle de `banc:cout-lasso`, sur l'outil où la
 * discrimination avait été LAISSÉE OUVERTE.
 *
 * `banc:t3` mesure ce que la découpe RÉSOUT ; ce fichier mesure ce qu'elle
 * COÛTE. La garde a chiffré le défaut sur quatre gestes (docs/gate-manuel-
 * constats.md § LA LAME MESURÉE) :
 *
 *     lame  100 px ·   69 candidats ·   67 payants ·  scan  6,7 ms
 *     lame  500 px · 1522 candidats · 1510 payants ·  scan 25,0 ms
 *     lame 1000 px · 5487 candidats · 5474 payants ·  scan 55,9 ms · tâche 65 ms
 *     RATURE       · 2210 candidats · 2199 payants ·  scan 61,6 ms · tâche 71 ms
 *
 * `payants / candidats` = 97 à 99 % PARTOUT : tout trait dont la bbox croise
 * celle de la lame payait `polyToStrokeLocal` + `bakeRadius` + `cutBakedByLine`
 * sans qu'aucun test ne demande si la lame passe près de lui. La bbox d'une
 * DIAGONALE est presque toute la vue ; la lame n'en occupe qu'un fil.
 *
 * CE QUE CE BANC VERROUILLE, dans l'ordre d'importance :
 *
 *  1. **LE CHIFFRE DE LA COUPE, avant toute milliseconde.** Une lame plus
 *     rapide qui ne coupe plus est un échec, pas un gain. Les quatre gestes
 *     portent donc un ATTENDU EXACT `traits / morceaux`, relevé sur la course
 *     SANS le garde (sabotage `bord.touche → vrai`) et exigé À L'IDENTIQUE
 *     avec lui. C'est le pendant, pour la lame, du « `banc:t3` identique
 *     caractère pour caractère » du lasso.
 *  2. **LE RATIO DE DISCRIMINATION.** La milliseconde est bruitée d'une
 *     machine à l'autre ; le ratio est une propriété du CHEMIN. C'est lui qui
 *     rougira encore quand une machine plus rapide noiera la mesure temporelle.
 *  3. **La milliseconde**, bracketée entre les deux colonnes de l'A/B, et rien
 *     de plus : elle interdit le retour du gel, elle ne le mesure pas finement.
 *
 * ET IL EXERCE LA MOITIÉ INVERSE. Un garde de coût qui répondrait « non »
 * partout serait vert sur le ratio ET rendrait une lame qui ne coupe plus. Deux
 * choses l'en empêchent ici : les attendus exacts ci-dessus, et la LAME COURTE
 * — un geste dont la bbox ne ment pas, où le garde ne doit presque rien écarter
 * (contre-preuve n°2).
 */

import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil, etat, obstacle } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** Le semis, celui de `banc:cout-lasso`.
 * ⚠️ `?seed=N` avec N ≥ 1 est ce qui COUPE la persistance (`persist.enabled =
 * false`, main.ts) : sans lui le banc écrirait dans l'IndexedDB du document de
 * Reda. Ne jamais « simplifier » cette query. */
const SEMIS = '?seed=6000'
/** Le nombre de traits que ce semis DOIT poser — relu avant CHAQUE geste, et
 * après l'undo qui le rétablit. */
const TRAITS = 6000
/** Le dézoom visé. Atteint à la molette, jamais écrit — donc jamais exact. */
const ZOOM = 0.1
/** Tolérance sur le zoom atteint : la molette avance par crans (0,0753 ici). */
const ZOOM_MARGE = 0.35

/**
 * SEUIL n°1 — la part des candidats qui paie la passe chère, sur la LAME
 * DIAGONALE de 1 000 px : le geste du constat, celui où la bbox ment le plus.
 *
 * A/B mesuré ici (Chrome sans tête, 1 663 candidats) : **100 % sans le garde,
 * 4,3 % avec**. 15 % est large, et c'est voulu — le banc doit rougir sur une
 * régression, pas sur une variation de géométrie du semis.
 */
const SEUIL_PAYANTS_LAME = 0.15
/**
 * SEUIL n°2 — le même ratio sur la RATURE, et il est VOLONTAIREMENT LÂCHE.
 *
 * Un gribouillis d'annulation REMPLIT sa propre bbox : douze allers-retours
 * dans 600 × 300 px marquent une bonne moitié de la grille, et le garde n'y a
 * donc pas grand-chose à écarter. Mesuré : **100 % sans le garde, 45,3 % avec**.
 * Prétendre 15 % ici serait exiger du garde ce que la géométrie lui refuse ;
 * 60 % bracketté dit la vérité — il gagne, et il gagne moins.
 */
const SEUIL_PAYANTS_RATURE = 0.6
/**
 * SEUIL n°3 — le SCAN de la lame diagonale (la boucle de décision seule,
 * `__encre.lame().scanMs`), en ms.
 *
 * A/B mesuré : **31,6 / 35,5 ms sans le garde, 13,4 / 13,6 / 11,7 avec** (trois
 * lancements). Le seuil bracket les deux colonnes.
 *
 * ⚠️ POURQUOI PAS ~2 ms, l'ordre de grandeur extrapolé par le constat. Le
 * reliquat n'est PAS la passe chère : c'est la boucle de bbox ÉCRAN elle-même,
 * qui projette TOUS les points de TOUS les candidats (1 663 traits) avant que
 * le garde ait son mot à dire — plus `selectionCandidates`, qui les a sortis de
 * l'index. Ce coût-là existait avant ce diff et il est hors de son sujet ; le
 * viser ferait rougir le banc sur autre chose que ce qu'il mesure.
 */
/**
 * ⚠️ SEUIL RELEVÉ DE 25 À 40 — un seuil doit ENCADRER les deux colonnes de son
 * A/B, pas frôler celle d'après.
 *
 * Posé à 25, il passait à `?seed=6000` — mais une garde adverse a mesuré le
 * même geste à **20 000** traits, densité à laquelle le correctif rend
 * **24,9 ms** : 0,1 ms sous le seuil. Ça tient aujourd'hui et ça devient une
 * pièce à pile ou face le jour où le semis du banc grossit, ou sur une machine
 * plus lente que celle-ci.
 *
 * ⚠️ ET J'AI D'ABORD CORRIGÉ DANS LE MAUVAIS SENS. Relevé à 40 sur la mesure
 * dense (24,9 avec le garde, 59,0 sans), il se retrouvait AU-DESSUS DES DEUX
 * COLONNES de ce banc-ci, qui tourne à `?seed=6000` : 31,6 à 35,5 ms SANS le
 * garde, 11 à 14 avec. **Retirer le correctif aurait laissé ce cas VERT.**
 * J'avais importé un chiffre d'une densité que le fichier ne joue jamais —
 * exactement la faute que je voulais corriger, dans l'autre sens.
 *
 * 22 encadre les deux colonnes DE CE BANC avec de la marge de part et d'autre.
 * La doctrine reste celle de `banc:cout-lasso` : un seuil encadre son propre
 * A/B, à sa propre densité, et il ne frôle ni ne surplombe.
 */
const SEUIL_SCAN_MS = 22
/**
 * SEUIL n°4 — la plus longue tâche au relâché, en ms. Le gel que la main sent,
 * et la grandeur dans laquelle le constat énonce le défaut (65 ms sur sa lame
 * de 1 000 px, 71 sur sa rature).
 *
 * ⚠️ CE CAS N'A RIEN MORDU ICI, et il le DIT plutôt que d'afficher « 0 ms » :
 * sur ce semis les DEUX colonnes de l'A/B restent sous le plancher de 50 ms des
 * `longtask` (33 ms de scan sans le garde), donc aucune entrée n'est déclarée.
 * Un cas qui ne peut pas tomber ne prouve rien — celui-ci est un FILET pour un
 * document plus lourd que celui du banc, pas une mesure de cette tranche. Ce
 * qui tranche ici, ce sont les cas 5-7.
 */
/**
 * Même remarque : la garde mesure **59 à 62 ms** de tâche sur la RATURE à
 * 20 000 traits APRÈS le correctif. À 6 000 il y a de la marge, mais le seuil
 * de 60 est à cheval sur la mesure dense. Relevé à 90, qui reste très en
 * dessous des 71 ms du constat AVANT correctif tout en laissant respirer la
 * gigue d'une machine chargée.
 *
 * ⚠️ MAIS À CETTE DENSITÉ LES DEUX COLONNES VALENT 0 : aucun A/B de ce banc ne
 * pose ce seuil. C'est un FILET pour un document plus lourd, légitime comme
 * tel — mais il ne faut pas le compter comme mesuré, et le cas qui le porte le
 * dit lui-même.
 */
const SEUIL_TACHE_MS = 90
/** Sous ce nombre de candidats, la lame ne prouve rien : prémisse fausse. */
const CANDIDATS_MIN = 300

/**
 * LES ATTENDUS EXACTS — relevés sur la course SANS LE GARDE, jamais sur la
 * course avec (l'ordre compte : un attendu recopié de la sortie qu'il valide ne
 * valide rien). Ce sont eux qui priment sur toute milliseconde de ce fichier.
 *
 * `lamelles` y figure parce qu'une coupe refusée par le garde d'arc de la 2bis
 * est une décision, pas un silence : si le garde de PROXIMITÉ se mettait à
 * écarter des traits que la lame traverse vraiment, ce compte-là bougerait
 * avant `traits`.
 */
const ATTENDU = {
  lame: { traits: 15, morceaux: 33, lamelles: 2 },
  rature: { traits: 119, morceaux: 249, lamelles: 10 },
  courte: { traits: 3, morceaux: 7, lamelles: 0 },
  // La rotation est un RÉSULTAT ACQUIS (constat : `@ 0° → 123 morceaux / 58
  // traits`, `@ 90° → 123 / 60`) : la lame coupe sous canevas tourné. Ce banc
  // ne le redécouvre pas, il interdit au garde de le casser — d'où le même
  // attendu qu'à 0°, sur le MÊME segment monde.
  lame90: { traits: 15, morceaux: 33, lamelles: 2 },
}

/** La lame du constat : 1 000 px de diagonale, échantillonnée comme un geste. */
const LAME_L = 1000
const LAME_N = 200
/** La lame COURTE, la moitié inverse : 100 px, une bbox qui ne ment pas. */
const COURTE_L = 100
const COURTE_N = 20
/** La RATURE — le gribouillis d'annulation, le pire geste plausible. */
const RATURE = { demiL: 300, demiH: 150, passes: 12, parPasse: 20 }

/* ─────────────────────────────── outillage ─────────────────────────────── */

/**
 * ATTEND QUE L'APP SOIT LÀ avant toute lecture de `window.__encre` — le serveur
 * de dev est PARTAGÉ, une écriture dans `src/` par un autre chantier fait
 * recharger la page entière et toute lecture tombée dans cette fenêtre lève
 * « Cannot read properties of undefined ». On préfère attendre le boot et
 * laisser la GARDE de prémisse constater la navigation.
 */
async function encrePret(page) {
  await page.waitForFunction(
    () => typeof window.__encre === 'object' && window.__encre !== null,
    null,
    { timeout: 20000 },
  )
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
  // caméra bouge encore sous la lame et le geste ne porte pas où on croit.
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

/** Un segment ÉCRAN échantillonné — un vrai tracé, pas deux points téléportés. */
function seg(p, q, n) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, 0.5])
  }
  return out
}

/** Le gribouillis d'annulation, tracé passe par passe comme sous la main. */
function rature(cx, cy) {
  const { demiL, demiH, passes, parPasse } = RATURE
  const pts = []
  for (let k = 0; k <= passes; k++) {
    const y = cy - demiH + (2 * demiH * k) / passes
    const x0 = k % 2 === 0 ? cx - demiL : cx + demiL
    const x1 = k % 2 === 0 ? cx + demiL : cx - demiL
    for (let i = k === 0 ? 0 : 1; i <= parPasse; i++) {
      const u = i / parPasse
      pts.push([x0 + (x1 - x0) * u, y, 0.5])
    }
  }
  return pts
}

const monde = (page, x, y) =>
  page.evaluate(([a, b]) => window.__encre.camera.screenToWorld(a, b), [x, y])
const ecran = (page, w) =>
  page.evaluate(([a, b]) => [
    window.__encre.camera.worldToScreenX(a, b),
    window.__encre.camera.worldToScreenY(a, b),
  ], w)

/**
 * UN COUP DE LAME, sa mesure, ET L'ÉTAT QUI LA QUALIFIE — puis L'ANNULATION.
 *
 * Chaque geste doit porter sur le MÊME document que le précédent, sinon les
 * attendus exacts ne se comparent à rien : Échap vide la sélection que la coupe
 * vient de poser (elle couvrirait le canevas du geste suivant avec sa barre) et
 * ⌘Z rend les traits tranchés. `traitsAvant` et `traitsApres` sont RELUS, pas
 * supposés — c'est la garde de prémisse qui en fait un verdict.
 */
async function coup(page, cdp, navs, pts) {
  await encrePret(page)
  const avant = await etat(page)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lame masquée : ${gene}`)
  const navAvant = navs.length
  const { marque, supporte } = await armerTaches(page)
  await geste(cdp, pts)
  await frame(page, 3)
  await encrePret(page)
  const l = await page.evaluate(() => window.__encre.lame())
  const tache = supporte ? await plusLongueTache(page, marque) : -1
  const pendant = await etat(page)
  // Retour au document de départ : Échap puis ⌘Z, et on RELIT.
  await page.keyboard.press('Escape')
  await frame(page, 2)
  await page.keyboard.press('Meta+z')
  await frame(page, 3)
  await encrePret(page)
  const apres = await etat(page)
  return {
    ...l,
    sommetsEnvoyes: pts.length,
    traitsAvant: avant.traits,
    traitsPendant: pendant.traits,
    traitsApres: apres.traits,
    selection: pendant.selection,
    outil: pendant.outilModele,
    navs: navs.length - navAvant,
    tache: +tache.toFixed(1),
    supporte,
    scanMs: +l.scanMs.toFixed(1),
  }
}

/**
 * LA GARDE DE PRÉMISSE — « cette mesure porte-t-elle sur quelque chose ? »
 *
 * ⚠️ REPRISE TELLE QUELLE DE `banc:cout-lasso`, et pour la raison qui l'y a
 * mise (leçon n°101) : sur une passe où la page s'était rechargée en cours de
 * route, l'outil retombait sur la brosse, la découpe ne tournait JAMAIS et la
 * sonde rendait ses valeurs initiales — 0 candidat, 0 payant, 0 ms. Le ratio se
 * calculait alors sur un dénominateur nul, et `−100 %` est bien « ≤ 15 % » : la
 * contre-preuve PASSAIT. Un ratio sur ensemble vide ne se compare à aucun
 * seuil, il se REFUSE.
 *
 * Rend `null` si la mesure est qualifiée, sinon la raison en toutes lettres,
 * que l'appelant affiche À LA PLACE du chiffre — et EXIGE dans son verdict.
 */
function garde(c, { minCandidats = 0 } = {}) {
  if (c === null || c === undefined) return 'PRÉMISSE FAUSSE — aucune lame jouée'
  if (c.navs > 0) {
    return `PRÉMISSE FAUSSE — la page s’est rechargée ${c.navs} fois pendant la passe` +
      ' (une écriture dans src/ ? Vite recharge alors la page entière) : document et caméra sont neufs'
  }
  if (c.outil !== 'cut') return `PRÉMISSE FAUSSE — outil « ${c.outil} » : le geste n’est pas allé à la lame`
  if (c.traitsAvant !== TRAITS) {
    return `PRÉMISSE FAUSSE — ${c.traitsAvant} traits AVANT le geste au lieu de ${TRAITS} :` +
      ' le document n’a pas été rendu par l’annulation précédente'
  }
  if (c.traitsApres !== TRAITS) {
    return `PRÉMISSE FAUSSE — ${c.traitsApres} traits APRÈS ⌘Z au lieu de ${TRAITS} :` +
      ' la coupe n’a pas été annulée, les gestes suivants ne portent plus sur le même document'
  }
  // ⚠️ LE PIÈGE D'INSTRUMENT, en forme de verdict : NI LE LASSO NI LA LAME ne
  // lisent `getCoalescedEvents` (main.ts pousse l'événement porteur brut).
  // Chrome coalesce alors en un `pointermove` par frame, et une lame envoyée
  // trop vite PERD des sommets — le geste mesuré ne serait plus celui qu'on
  // croit tracer. `geste()` fait un aller-retour CDP par sommet ; ce test dit
  // que ça a suffi, au lieu de l'espérer.
  if (c.sommets !== c.sommetsEnvoyes) {
    return `PRÉMISSE FAUSSE — ${c.sommets} sommets reçus sur ${c.sommetsEnvoyes} envoyés :` +
      ' la lame a perdu des sommets (coalescence de Chrome), le geste mesuré n’est pas celui qu’on trace'
  }
  if (c.candidats === 0) {
    return 'PRÉMISSE FAUSSE — 0 candidat : la lame n’a rencontré AUCUN trait, il n’y a rien à mesurer'
  }
  if (c.candidats < minCandidats) {
    return `PRÉMISSE FAUSSE — ${c.candidats} candidats (min ${minCandidats}) : échantillon trop maigre pour un ratio`
  }
  // LES TROIS FILTRES QUI SORTENT AVANT LE GARDE — portée de calque, verrou,
  // translucide. Chacun retire un candidat du numérateur SANS que le garde de
  // proximité y soit pour rien : s'il en passait un seul, le ratio mesurerait
  // autre chose que ce que le banc prétend mesurer. Sur ce semis ils valent
  // zéro ; on l'exige au lieu de le supposer.
  if (c.autresCalques !== 0 || c.verrouilles !== 0 || c.translucides !== 0) {
    return `PRÉMISSE FAUSSE — ${c.autresCalques} d’autres calques, ${c.verrouilles} verrouillés,` +
      ` ${c.translucides} translucides : le ratio serait flatté par ces filtres et non par le garde de proximité`
  }
  return null
}

const pct = (c) => (c === null || c === undefined || c.candidats === 0 ? -1 : +(c.payants / c.candidats).toFixed(4))
const resume = (c) =>
  `sommets ${c.sommets} · candidats ${c.candidats} · PAYANTS ${c.payants} (${(pct(c) * 100).toFixed(1)} %)` +
  ` · traits ${c.traits} · morceaux ${c.morceaux} · lamelles ${c.lamelles}` +
  ` · scan ${c.scanMs} ms · tâche ${c.tache} ms`
const chiffre = (c) => `traits ${c.traits} · morceaux ${c.morceaux} · lamelles ${c.lamelles}`
const memeChiffre = (c, a) => c.traits === a.traits && c.morceaux === a.morceaux && c.lamelles === a.lamelles

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC COÛT DE LA LAME — elle ne paie que ce qu’elle croise', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
  /** Une page qui se RECHARGE en cours de campagne remettrait le semis et la
   * caméra à neuf sans le dire, et toutes les mesures d'après porteraient sur
   * un autre document. On la compte plutôt que de la subir. */
  const navs = []
  page.on('framenavigated', (f) => navs.push(f.url()))
  try {
    /* ── prémisse : le semis est là, la caméra est au dézoom annoncé ── */
    await encrePret(page)
    const [ox, oy] = await ecran(page, [0, 0])
    const zoom = await dezoomer(page, cdp, ox, oy, ZOOM)
    await encrePret(page)
    const [cx, cy] = await ecran(page, [0, 0])
    const outil = await choisirOutil(page, 'cutter')
    const dep = await etat(page)
    const angle0 = await page.evaluate(() => window.__encre.setAngle(0))
    const bonneCamera =
      zoom > 0 && Math.abs(zoom - ZOOM) / ZOOM <= ZOOM_MARGE &&
      dep.traits === TRAITS && dep.enAttente === 0 && angle0.deg === 0
    j.cas(
      'prémisse · semis dense au dézoom annoncé, lame en main, canevas droit',
      `${TRAITS} traits, zoom ≈ ${ZOOM} (±${ZOOM_MARGE * 100} %), outil cut, angle 0°`,
      { traits: dep.traits, zoom: +zoom.toFixed(4), outil, dom: dep.outil, angle: angle0.deg, enAttente: dep.enAttente },
      bonneCamera && outil === 'cut' && dep.outil === 'cutter',
    )

    /**
     * LE SEGMENT DE LA LAME, MÉMORISÉ EN MONDE — et c'est ce qui rend le cas
     * @ 90° honnête. Rejouer les mêmes coordonnées ÉCRAN sous canevas tourné
     * couperait un AUTRE endroit du document, et l'égalité des chiffres ne
     * prouverait rien. On note donc les deux bouts en monde à l'angle 0, et on
     * les reprojette à chaque angle : même locus, même encre, même attendu.
     */
    const demi = LAME_L / (2 * Math.SQRT2)
    const A = bonneCamera ? await monde(page, cx - demi, cy - demi) : null
    const B = bonneCamera ? await monde(page, cx + demi, cy + demi) : null

    let lame = null
    let rat = null
    let courte = null
    let lame90 = null
    if (bonneCamera) {
      lame = await coup(page, cdp, navs, seg(await ecran(page, A), await ecran(page, B), LAME_N))
      j.note(`lame ${LAME_L} px : ${resume(lame)}`)

      rat = await coup(page, cdp, navs, rature(cx, cy))
      j.note(`RATURE (${RATURE.passes} allers-retours) : ${resume(rat)}`)

      const dc = COURTE_L / (2 * Math.SQRT2)
      courte = await coup(page, cdp, navs, seg([cx - dc, cy - dc], [cx + dc, cy + dc], COURTE_N))
      j.note(`lame COURTE ${COURTE_L} px : ${resume(courte)}`)

      const pose = await page.evaluate((r) => window.__encre.setAngle(r), Math.PI / 2)
      await frame(page, 3)
      if (pose.deg === 90) {
        lame90 = await coup(page, cdp, navs, seg(await ecran(page, A), await ecran(page, B), LAME_N))
        j.note(`lame ${LAME_L} px @ 90° : ${resume(lame90)}`)
      }
      await page.evaluate(() => window.__encre.setAngle(0))
      await frame(page, 2)
    }

    /* ── les prémisses, calculées AVANT tout verdict ── */
    const gLame = garde(lame, { minCandidats: CANDIDATS_MIN })
    const gRat = garde(rat, { minCandidats: 100 })
    const gCourte = garde(courte, { minCandidats: 5 })
    const g90 = lame90 === null
      ? 'PRÉMISSE FAUSSE — l’angle 90° n’a pas été atteint'
      : garde(lame90, { minCandidats: CANDIDATS_MIN })

    /**
     * 1. LE CHIFFRE DE LA COUPE — le cas qui prime sur tout le reste du fichier.
     *
     * Les attendus viennent de la course SANS le garde. Une lame plus rapide
     * qui coupe autre chose est une régression, pas une optimisation : ce cas
     * tombe AVANT ceux du coût, et c'est délibéré.
     */
    j.cas(
      '1 · non-régression AU CHIFFRE · lame 1000 px',
      chiffre(ATTENDU.lame),
      gLame ?? chiffre(lame),
      gLame === null && memeChiffre(lame, ATTENDU.lame),
    )
    j.cas(
      '2 · non-régression AU CHIFFRE · RATURE',
      chiffre(ATTENDU.rature),
      gRat ?? chiffre(rat),
      gRat === null && memeChiffre(rat, ATTENDU.rature),
    )
    j.cas(
      '3 · non-régression AU CHIFFRE · lame COURTE 100 px',
      chiffre(ATTENDU.courte),
      gCourte ?? chiffre(courte),
      gCourte === null && memeChiffre(courte, ATTENDU.courte),
    )
    /**
     * 4. SOUS ROTATION — le résultat acquis que ce diff n'a pas le droit de
     * casser. Même segment MONDE qu'au cas 1, canevas tourné d'un quart de tour :
     * la grille des arêtes est construite en px ÉCRAN et ses cellules ne tombent
     * donc pas aux mêmes endroits, mais la coupe, elle, doit être la même.
     */
    j.cas(
      '4 · non-régression AU CHIFFRE · lame 1000 px @ 90° (même segment MONDE)',
      chiffre(ATTENDU.lame90),
      g90 ?? chiffre(lame90),
      g90 === null && memeChiffre(lame90, ATTENDU.lame90),
    )

    /* ── 5-6. LE RATIO DE DISCRIMINATION — la grandeur qui tranche ── */
    j.cas(
      `5 · discrimination · lame 1000 px (payants / candidats ≤ ${SEUIL_PAYANTS_LAME})`,
      `≤ ${(SEUIL_PAYANTS_LAME * 100).toFixed(0)} % (97-99 % au constat, 100 % sans le garde)`,
      gLame ?? resume(lame),
      gLame === null && pct(lame) <= SEUIL_PAYANTS_LAME,
    )
    j.cas(
      `6 · discrimination · RATURE (≤ ${SEUIL_PAYANTS_RATURE})`,
      `≤ ${(SEUIL_PAYANTS_RATURE * 100).toFixed(0)} % — lâche parce qu’un gribouillis REMPLIT sa bbox`,
      gRat ?? `${(pct(rat) * 100).toFixed(1)} %`,
      gRat === null && pct(rat) <= SEUIL_PAYANTS_RATURE,
    )

    /* ── 7-8. LA MILLISECONDE, bracketée entre les deux colonnes de l'A/B ── */
    j.cas(
      `7 · scan de la lame 1000 px ≤ ${SEUIL_SCAN_MS} ms`,
      `≤ ${SEUIL_SCAN_MS} ms (31,6 / 35,5 sans le garde ; 55,9 au constat)`,
      gLame ?? `${lame.scanMs} ms`,
      gLame === null && lame.scanMs <= SEUIL_SCAN_MS,
    )
    j.cas(
      `8 · plus longue tâche au relâché ≤ ${SEUIL_TACHE_MS} ms`,
      `≤ ${SEUIL_TACHE_MS} ms, sur les trois gestes (65 et 71 ms au constat)`,
      gLame ?? gRat ??
        (!lame.supporte ? 'PRÉMISSE FAUSSE — ce Chrome ne déclare pas les longtask'
          : Math.max(lame.tache, rat.tache, courte.tache) === 0
            ? 'aucune tâche ≥ 50 ms déclarée — ce cas n’a rien mordu sur ce semis' +
              ' (il est le filet d’un document plus lourd, pas une mesure)'
            : `lame ${lame.tache} · rature ${rat.tache} · courte ${courte.tache} ms`),
      gLame === null && gRat === null && lame.supporte &&
        Math.max(lame.tache, rat.tache, courte.tache) <= SEUIL_TACHE_MS,
    )

    /**
     * 9. AUCUNE COUPE N'EST REFUSÉE PAR LE GARDE — la forme structurelle de
     * l'invariant, en plus des attendus exacts des cas 1-4.
     *
     * Tout trait que la lame tranche a forcément PAYÉ (c'est `cutBakedByLine`
     * qui produit ses morceaux), et tout trait refusé par le garde d'ARC a payé
     * lui aussi (le refus se décide sur les morceaux calculés). Donc
     * `payants ≥ traits + lamelles`, sur les quatre gestes, avec un membre de
     * droite NON NUL — `0 ≥ 0` est vrai et ne prouve rien, c'est la même faute
     * que le ratio sur dénominateur nul.
     */
    const refus = gLame ?? gRat ?? gCourte ?? g90
    const honore = (c) => c.traits + c.lamelles >= 1 && c.payants >= c.traits + c.lamelles
    j.cas(
      '9 · la coupe a MORDU et les compteurs sont câblés dans le bon ordre',
      'traits + lamelles ≥ 1 sur les quatre gestes — ⚠️ « payants ≥ traits + lamelles » est TAUTOLOGIQUE : les deux seconds ne sont incrémentés qu\'APRÈS le premier, sur des sous-ensembles disjoints, donc un trait écarté à tort ne compte dans AUCUN des trois et l\'inégalité tient quand même. Seule la NON-VACUITÉ est un vrai filet ici ; l\'invariant de CORRECTION, ce sont les cas 1 à 4, qui comparent les morceaux au chiffre',
      refus ??
        `lame ${lame.payants} ≥ ${lame.traits + lame.lamelles} · rature ${rat.payants} ≥ ${rat.traits + rat.lamelles}` +
        ` · courte ${courte.payants} ≥ ${courte.traits + courte.lamelles} · @90° ${lame90.payants} ≥ ${lame90.traits + lame90.lamelles}`,
      refus === null && honore(lame) && honore(rat) && honore(courte) && honore(lame90),
    )

    /* ── CP1 : « la passe chère tourne encore sur presque tous les candidats » ── */
    j.cas(
      'CP1 · « la lame de 1000 px fait encore payer ≥ 90 % de ses candidats »',
      '≥ 90 % de payants sur le geste du constat',
      gLame ?? `${(pct(lame) * 100).toFixed(1)} %`,
      // Prémisse EXIGÉE dans le verdict : sans elle, une passe où la lame ne
      // rencontre rien rend `pct = −1`, qui n'est pas « ≥ 90 % », et la
      // contre-preuve TOMBERAIT sur un chiffre jamais mesuré — elle se
      // déclarerait probante en n'ayant rien prouvé.
      gLame === null && pct(lame) >= 0.9,
      { contrePreuve: true },
    )

    /**
     * CP2 : « le garde écarte TOUT, même là où la bbox ne ment pas ».
     *
     * La lame COURTE est la moitié inverse du banc : sur 100 px, la bbox du
     * geste EST à peu près le geste, et un garde honnête n'y écarte presque
     * rien. Mesuré : 33 % de payants (7 sur 21) — donc ce cas DOIT tomber. S'il
     * passait, le garde répondrait « non » partout et la lame ne couperait plus
     * — ce que les cas 1-4 attraperaient de toute façon, mais une seconde
     * porte sur le seul risque réel de la tranche n'est pas de trop.
     */
    j.cas(
      `CP2 · « la lame COURTE discrimine elle aussi ≤ ${(SEUIL_PAYANTS_LAME * 100).toFixed(0)} % »`,
      `≤ ${(SEUIL_PAYANTS_LAME * 100).toFixed(0)} % sur un geste dont la bbox ne ment pas`,
      gCourte ?? `${(pct(courte) * 100).toFixed(1)} % (${courte.payants}/${courte.candidats})`,
      gCourte === null && pct(courte) <= SEUIL_PAYANTS_LAME,
      { contrePreuve: true },
    )

    /**
     * Les navigations sont comptées à DEUX granularités, et seule la seconde
     * invalide un chiffre : un rechargement AVANT la mise en place est rattrapé
     * (la prémisse est reconstruite et re-vérifiée derrière), un rechargement
     * PENDANT un geste rend la mesure de ce geste caduque — c'est `garde` qui
     * le dit, cas par cas. Le total reste affiché : il nomme le serveur de dev
     * partagé comme cause quand un chiffre part de travers.
     */
    const navMesure = (lame?.navs ?? 0) + (rat?.navs ?? 0) + (courte?.navs ?? 0) + (lame90?.navs ?? 0)
    j.cas('page saine', '0 erreur JS remontée, 0 rechargement PENDANT une mesure',
      `${erreurs.length === 0 ? '0 erreur' : erreurs.join(' | ')} · ${navs.length} navigation(s) au total,` +
      ` dont ${navMesure} pendant une mesure`,
      erreurs.length === 0 && navMesure === 0)
  } finally {
    await fermer()
  }
})
