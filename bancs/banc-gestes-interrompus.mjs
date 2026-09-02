/**
 * BANC DES GESTES INTERROMPUS — « et si la main partait au milieu ? »
 *
 * Le corpus (`docs/corpus-bancs.md`) compte soixante cas dans les familles
 * multi-pointeur et gestes interrompus, dont quarante-six marqués MALADROITS, et
 * aucun banc ne les touchait. Or tous les drapeaux de geste du projet vivent
 * là : `drawing`, `erasing`, `lassoActive`, `cutActive`, `movingSel`, `xforming`,
 * plus le verrou `quickShaped` et la salve `nudge`. La leçon n°49 — « un drapeau
 * de geste qui survit à son geste » — a déjà mordu trois fois sur ce mécanisme,
 * et `beginPreviewSplit` le dit en toutes lettres dans son propre commentaire.
 *
 * ─────────────────────────── LES DEUX INVARIANTS ───────────────────────────
 *
 * **I1 — aucun drapeau ne survit à son geste.** Après une interruption, quelle
 * qu'elle soit, la LECTURE UNIQUE ci-dessous doit rendre la liste vide. Un seul
 * point de lecture pour les huit drapeaux : les énumérer cas par cas serait la
 * n°49 réarmée du côté du banc.
 *
 * **I2 — le document n'est jamais à moitié.** Un trait interrompu est posé
 * ENTIER ou absent ; un aperçu abandonné ne laisse aucun morceau orphelin. La
 * preuve se lit sur `strokes[]` et sur `decoupeEnAttente()` — jamais sur un
 * mesh, un chunk ou un pixel (leçon n°48).
 *
 * ────────────────────── D'OÙ VIENT LA LECTURE DES DRAPEAUX ──────────────────
 *
 * De l'OVERLAY DEBUG (touche `d`), c'est-à-dire de l'indicateur que Reda a sous
 * les yeux — pas d'une sonde écrite pour le banc. `main.ts` y publie à chaque
 * frame le masque des six drapeaux de `gestureActive`, le pointeur PORTEUR et le
 * verrou QuickShape ; `__encre.state()` fournit les quatre états de sélection
 * (sélection, découpes en attente, chemin ouvert, salve de flèches). Deux
 * conséquences assumées :
 *
 *  - la lecture coûte ~230 ms (l'overlay ne se réécrit qu'au plus toutes les
 *    200 ms). C'est un banc d'ÉTAT APRÈS COUP, pas un banc de latence ;
 *  - overlay FERMÉ, le texte fige. C'est la contre-preuve n°2 : elle prouve que
 *    ce banc lit un état VIVANT et non une chaîne recopiée une fois.
 *
 * ───────────────────────────── GARDE DE PRÉMISSE ────────────────────────────
 *
 * Chaque cas prouve que le geste était EN COURS avant de l'interrompre — le
 * drapeau attendu levé ET un porteur renseigné. Sans elle on interrompt un geste
 * qui n'a jamais commencé et on récolte un vert sur un chemin jamais emprunté
 * (leçon n°95). Quand la géométrie porte l'affirmation (« le lasso est à
 * cheval », « la lame coupe vraiment »), la prémisse est MESURÉE par une passe
 * de référence non interrompue, jamais supposée.
 *
 * ────────────────────────── CAS ÉPINGLÉS (défauts) ──────────────────────────
 *
 * Un cas ÉPINGLÉ assère un comportement RÉEL qui contredit le contrat écrit
 * dans `main.ts`. Il est VERT parce qu'un banc rouge en permanence cesse d'être
 * lu — son libellé commence par `ÉPINGLÉ` et dit ce que le code promet à côté
 * de ce qu'il fait. Le jour où il est corrigé, il passe au rouge : c'est le
 * signal, pas un accident.
 *
 * ─────────────────── CE QUI A CHANGÉ AVEC `abandonGeste` ────────────────────
 *
 * Cinq des six épingles (8, 11, 12, 13, 20) ont rougi et sont réécrites sur le
 * comportement CORRIGÉ : le second doigt passe désormais par `abandonGeste`,
 * qui éteint les SIX drapeaux au lieu du seul `drawing`, et Échap éteint la
 * gomme au trait. La sixième (16, le chemin ouvert qui survit à ⌘Z) est un
 * autre sujet et reste épinglée, telle quelle.
 *
 * Et une épingle de plus, NÉE du correctif : le cas 17 (même défaut que le 16,
 * par l'autre porte d'undo) était vert PAR ACCIDENT — c'est le drapeau
 * `lassoActive` survivant qui faisait du relâché un tap de sélection non
 * demandé, dont le `clearSelection` refermait le chemin au passage. Le drapeau
 * mort, le tap n'a plus lieu, et le défaut du 16 se lit à nu.
 */

import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ouvrir, geste, relacher, frame, segment, jouer } from './harnais.mjs'
import { recharger, choisirOutil, obstacle, contour } from './pilote.mjs'

/* ─────────────────────────── géométrie du décor ─────────────────────────── */

/** Le trait témoin : horizontal, y = 460, de x = 400 à x = 1000. Cette bande et
 * rien d'autre — la barre d'actions de sélection naît vers y ≥ 690 et avalerait
 * les gestes suivants (c'est `obstacle` qui l'attrape). */
const TRAIT = [400, 460, 1000, 460]
/** Cinq traits parallèles, le décor des cas destructifs (lame, gomme). */
const NAPPE = [380, 420, 460, 500, 540]
/** Le lasso À CHEVAL : son arête verticale x = 700 traverse le trait témoin, et
 * il déborde à droite (x = 1050) pour englober le bout. Une seule traversée,
 * donc UNE découpe en attente — c'est ce que la passe de référence mesure. */
const LASSO_CHEVAL = [[700, 400], [1050, 400], [1050, 520], [700, 520], [700, 400]]
/** Le trait de lame, vertical, qui traverse les cinq traits de la nappe. */
const LAME = [700, 350, 700, 570]
/** Où se pose le SECOND DOIGT : loin du geste, sur le canvas nu. Les deux
 * points sont VÉRIFIÉS libres avant chaque pose (`poserLibre`) — à 90 px de
 * `INTRUS` sur sa droite se trouve l'onglet `#btn-sel-mode-lasso`, qui avale le
 * contact sans un mot dès qu'une sélection existe (c'est le piège de la leçon
 * n°95, et il a fait tomber ce banc à sa première exécution). */
const INTRUS = [250, 620]
const INTRUS_BIS = [250, 300]

/* ────────────────────────── constantes de mesure ────────────────────────── */

/**
 * Attente avant chaque lecture de l'overlay. `DebugOverlay.frame` sort sur
 * `now - lastRender < 200` : en deçà de 200 ms on relirait le texte de l'état
 * PRÉCÉDENT, c'est-à-dire une sonde qui ment (leçon n°46). 240 ms = la borne
 * plus une marge d'ordonnancement.
 */
const OVERLAY_MS = 240

/** Durée du maintien qui déclenche QuickShape, et le tremblement qui l'alimente
 * — mêmes grandeurs que `banc-quickshape.mjs`, à qui elles ont été mesurées.
 *
 * ⚠️ `QS_MAINTIEN_MS` est passé de 550 à 1 000 ms (décision de Reda du
 * 2026-08-19). Ce banc encodait la marge sur l'ANCIEN chiffre — 900 ms, soit
 * 1,64× — et ses cas 18/19 sont tombés sur leur PRÉMISSE (« verrou = false ») :
 * ils n'attendaient plus assez pour que QuickShape s'arme. La marge est
 * conservée à l'identique sur le nouveau chiffre (leçon n°116 : une phrase à
 * chiffre se re-mesure sur le build qui la porte, et il y avait DEUX bancs à
 * re-mesurer, pas un). */
const TREMBLE_MS = 15
const QS_MAINTIEN_MS = 1000
const MAINTIEN_MS = Math.round(QS_MAINTIEN_MS * 1.64)

/* ─────────────────────────────── outillage ─────────────────────────────── */

/**
 * LE DOCUMENT DU BANC. `?seed=1` par défaut, et TOUTES les assertions sont
 * ancrées dessus (traits = 2, 5, 6 ; chemin = 49 sommets) : le semis ne se
 * change pas sans les réécrire. Ce qui se change, en revanche, c'est le MOTEUR
 * — `BANC_QUERY='?seed=1&legacy=1'` rejoue les vingt et un gestes sur le moteur
 * de repli, qui rend le même document. C'est le bras `?legacy=1` que le
 * protocole (§5) exige de tout diff de geste.
 */
const QUERY = process.env.BANC_QUERY ?? '?seed=1'

const SORTIES = new URL('./sorties/', import.meta.url)

/** Capture d'écran, UNIQUEMENT quand un cas tombe. */
async function capture(page, nom) {
  // `fileURLToPath` et non `.pathname` : le dépôt vit dans un chemin à ESPACES.
  const dossier = fileURLToPath(SORTIES)
  mkdirSync(dossier, { recursive: true })
  const chemin = `${dossier}${nom}.png`
  await page.screenshot({ path: chemin })
  return chemin
}

/**
 * OÙ L'ÉCRAN VOIT L'ORIGINE DU MONDE. Sonde DÉRIVÉE du monde, jamais un membre
 * interne de la caméra : un pan se juge au déplacement de ce que l'utilisateur
 * regarde, et cette lecture reste vraie si `panDirect` change de représentation.
 */
const vise = (page) =>
  page.evaluate(() => [
    window.__encre.camera.worldToScreenX(0, 0),
    window.__encre.camera.worldToScreenY(0, 0),
  ])

/** Rend `null` si la prémisse tient, sinon la première divergence en clair. */
function ecart(vu, attendu) {
  for (const [k, v] of Object.entries(attendu)) {
    if (JSON.stringify(vu[k]) !== JSON.stringify(v)) {
      return `${k} = ${JSON.stringify(vu[k])} au lieu de ${JSON.stringify(v)}`
    }
  }
  return null
}

/* ──────────────────── LA LECTURE UNIQUE DES DRAPEAUX ──────────────────── */

/** Les six drapeaux de `gestureActive`, dans l'ordre où l'overlay les nomme. */
const GESTES = ['tracé', 'gomme', 'lasso', 'déplacement', 'transformation', 'cutter']

/**
 * QUELS DRAPEAUX SONT ENCORE LEVÉS — un seul appel, huit états.
 *
 * Six viennent de la ligne `geste` de l'overlay (le masque de `gestureActive`,
 * publié par le ticker de `main.ts`), le verrou QuickShape de la ligne
 * `quickshape`, la salve de flèches de `__encre.state().nudge`. À côté, ce qu'il
 * faut pour juger le SECOND invariant : le compte de traits VIVANTS, les
 * découpes en attente, le chemin de sélection ouvert, les points du ruban vif.
 *
 * `porteur` est rendu SÉPARÉMENT des drapeaux et n'entre pas dans `survivants` :
 * `main.ts` le déclare hygiénique hors geste (« un porteur périmé n'est lu nulle
 * part »), et le confondre avec un drapeau ferait tomber des cas sains.
 */
async function drapeaux(page) {
  await page.waitForTimeout(OVERLAY_MS)
  await frame(page, 3)
  const txt = await page.evaluate(() => document.getElementById('debug').textContent)
  const ligne = /geste\s+(.*)/.exec(txt)
  if (ligne === null) throw new Error(`overlay debug illisible : ${JSON.stringify(txt.slice(0, 120))}`)
  const g = ligne[1]
  const leves = g.startsWith('aucun') ? [] : GESTES.filter((n) => g.includes(n))
  const porteur = /@(-?\d+)/.test(g) ? Number(/@(-?\d+)/.exec(g)[1]) : -1
  const st = await page.evaluate(() => ({
    ...window.__encre.state(),
    verrou: window.__encre.quickShapeVerrou(),
    traits: window.__encre.strokes.filter((s) => !s.deleted).length,
    // Le plus petit trait VIVANT : c'est lui qui dirait « posé à moitié ».
    minPoints: window.__encre.strokes
      .filter((s) => !s.deleted)
      .reduce((m, s) => Math.min(m, s.points.length / 3), Infinity),
  }))
  return {
    leves,
    porteur,
    refus: Number(/refusés (\d+)/.exec(g)?.[1] ?? -1),
    verrou: st.verrou,
    nudge: st.nudge,
    ptsVifs: Number(/pts trait\s+(\d+)/.exec(txt)[1]),
    traits: st.traits,
    minPoints: st.minPoints === Infinity ? null : st.minPoints,
    enAttente: st.decoupesEnAttente,
    selection: st.selection,
    chemin: st.cheminOuvert === null ? null : st.cheminOuvert.sommets,
    brut: g,
  }
}

/**
 * OÙ L'ENCRE EST, DANS LE DOCUMENT (leçon n°48) — origine monde et bbox de
 * chaque trait vivant, telles que `strokes[]` les porte, au bit. Jamais un
 * mesh, un chunk ni un pixel : c'est la seule lecture qui sache dire « l'encre
 * est REVENUE là où elle était » sans qu'un fondu ou une cuisson s'en mêle.
 */
const geometrie = (page) =>
  page.evaluate(() =>
    window.__encre.strokes
      .filter((s) => !s.deleted)
      .map((s) => [s.id, s.originX, s.originY, s.wx0, s.wy0, s.wx1, s.wy1]),
  )

/** Deux géométries identiques AU BIT (pas de tolérance : Échap remet des
 * nombres, il n'en recalcule pas). */
const memeGeo = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** L'outil que le MODÈLE porte (`tools.tool`), pas la classe d'un bouton. */
const outilCourant = (page) => page.evaluate(() => window.__encre.tools.tool)

/** TOUT ce qui compte comme « drapeau de geste encore levé ». */
const survivants = (d) => [
  ...d.leves,
  ...(d.verrou ? ['quickshape'] : []),
  ...(d.nudge ? ['nudge'] : []),
]

/** La mesure telle qu'elle apparaît au journal : courte, et complète. */
const resume = (d) => ({
  survivants: survivants(d),
  porteur: d.porteur,
  ptsVifs: d.ptsVifs,
  traits: d.traits,
  enAttente: d.enAttente,
  chemin: d.chemin,
})

/* ──────────────────────────── doigts tactiles ──────────────────────────── */

/**
 * LE SECOND DOIGT, en vrai. `Input.dispatchTouchEvent` produit des pointeurs
 * `touch` DE CONFIANCE, avec leur propre `pointerId` — c'est la seule façon
 * d'avoir deux pointeurs simultanés par CDP, et c'est aussi ce que la main de
 * Reda produit vraiment sur un trackpad ou un écran tactile.
 *
 * L'état est tenu ici parce que le protocole l'exige : chaque événement porte
 * TOUS les contacts actifs, et Chrome en déduit lequel a changé.
 */
function main(cdp) {
  const doigts = new Map()
  const envoyer = (type) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...doigts.values()] })
  return {
    async poser(id, x, y) {
      doigts.set(id, { x, y, id })
      await envoyer('touchStart')
    },
    async bouger(id, x, y) {
      doigts.set(id, { x, y, id })
      await envoyer('touchMove')
    },
    async lever(id) {
      doigts.delete(id)
      await envoyer('touchEnd')
    },
    /** `touchCancel` n'accepte AUCUN contact — c'est le protocole, pas un choix. */
    async annuler() {
      doigts.clear()
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    },
    /** Un tracé au doigt, échantillonné : un vrai geste, pas deux téléportations. */
    async tracer(id, pts) {
      await this.poser(id, pts[0][0], pts[0][1])
      for (let i = 1; i < pts.length; i++) await this.bouger(id, pts[i][0], pts[i][1])
    },
    oublier() {
      doigts.clear()
    },
  }
}

/* ───────────────────────── décor et gestes du banc ───────────────────────── */

/** Document neuf, overlay debug OUVERT (c'est notre instrument), outil choisi. */
async function planter(page, doigts, outil = null) {
  doigts.oublier()
  await recharger(page, { query: QUERY })
  await page.keyboard.press('d')
  await page.waitForTimeout(120)
  const ouvert = await page.evaluate(
    () => getComputedStyle(document.getElementById('debug')).display !== 'none',
  )
  if (!ouvert) throw new Error('l’overlay debug ne s’ouvre pas — le banc n’a plus d’instrument')
  // GARDE DE PRÉMISSE du bras choisi : `?legacy=1` silencieusement perdu par un
  // rechargement rendrait vingt et un cas verts sur le moteur qu'ils croyaient
  // ne pas jouer (leçon n°95 — un vert sur un chemin jamais emprunté).
  const jouee = await page.evaluate(() => location.search)
  if (jouee !== QUERY) throw new Error(`le banc ne joue pas ce qu’il annonce : ${jouee} ≠ ${QUERY}`)
  if (outil !== null) await choisirOutil(page, outil)
}

/**
 * POSE UN DOIGT, après avoir prouvé que le canvas est libre à cet endroit.
 *
 * Les barres et onglets de l'interface naissent AU COURS du banc (la barre
 * d'actions et les onglets de mode apparaissent avec la première sélection) :
 * un point libre au premier cas ne l'est plus au huitième, et un contact avalé
 * par un bouton donnerait un second doigt que le banc croit avoir posé.
 */
async function poserLibre(page, doigts, id, [x, y]) {
  const gene = await obstacle(page, [[x, y]])
  if (gene !== null) throw new Error(`second doigt masqué : ${gene}`)
  await doigts.poser(id, x, y)
}

/** Le trait témoin, posé au pointeur, avec la garde « le canvas est bien libre ». */
async function tracer(page, cdp, [x0, y0, x1, y1]) {
  const pts = segment(x0, y0, x1, y1, 40, 0.5)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
}

/** LE TRAIT TÉMOIN, SÉLECTIONNÉ par un vrai lasso (le même contour que le cas
 * 20) : les cas 22 et 23 partent tous les deux de là. */
async function selectionnerTemoin(page, cdp) {
  const pts = contour([[350, 420], [1050, 420], [1050, 500], [350, 500], [350, 420]])
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
}

/** La nappe de cinq traits parallèles. */
async function tracerNappe(page, cdp) {
  await choisirOutil(page, 'stylo')
  for (const y of NAPPE) await tracer(page, cdp, [400, y, 1000, y])
}

/** LA GOMME AU TRAIT, réglée par ses VRAIS boutons : `#btn-gomme` sélectionne,
 * un second tap ouvre la bibliothèque (geste Procreate), le mode s'y choisit.
 * Rend le mode que le modèle porte APRÈS — l'appelant compare. */
async function gommeAuTrait(page) {
  await choisirOutil(page, 'gomme')
  const ouvert = () =>
    page.evaluate(() => document.getElementById('brosses').getBoundingClientRect().width > 0)
  for (let i = 0; i < 3 && !(await ouvert()); i++) {
    await page.click('#btn-gomme')
    await page.waitForTimeout(120)
  }
  if (!(await ouvert())) throw new Error('la bibliothèque de gomme ne s’ouvre pas')
  await page.click('#brosses button[title^="Retire le trait entier"]')
  await page.waitForTimeout(100)
  await page.click('#btn-gomme')
  await page.waitForTimeout(120)
  return page.evaluate(() => window.__encre.tools.eraserMode)
}

/**
 * PERTE DE FOCUS. `window.dispatchEvent(new Event('blur'))` et non un vrai
 * changement d'onglet : le sujet du banc est le FILET de `main.ts`, qui est un
 * écouteur `window.blur` et ne voit aucune différence. Ce que ce raccourci
 * n'exerce pas, et il faut le dire : la décision de Chrome d'émettre le blur.
 */
const perdreFocus = (page) => page.evaluate(() => window.dispatchEvent(new Event('blur')))

/** Continue un geste DÉJÀ posé (`geste(..., {sansRelache:true})`) : des
 * `mouseMoved` et rien d'autre. Un second `mousePressed` rouvrirait le geste
 * qu'on vient justement d'interrompre, et prouverait le contraire de ce qu'on
 * mesure. */
async function glisser(cdp, pts) {
  for (const [x, y] of pts) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', button: 'left', buttons: 1, clickCount: 1,
      pointerType: 'pen', x, y, force: 0.5,
    })
  }
}

/** Le maintien immobile qui fait cristalliser QuickShape (patron du banc dédié :
 * un `pointermove` de 1 px toutes les 15 ms, ce qu'un stylet pose quand la main
 * croit ne plus bouger). */
async function maintenir(cdp, x, y, dureeMs) {
  const t0 = Date.now()
  for (let i = 0; Date.now() - t0 < dureeMs; i++) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', button: 'left', buttons: 1, clickCount: 1,
      pointerType: 'pen', x: x + (i % 2), y, force: 0.5,
    })
    await new Promise((r) => setTimeout(r, TREMBLE_MS))
  }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC GESTES INTERROMPUS — aucun drapeau ne survit à son geste', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: 1280, h: 800 })
  // Le tactile n'existe pas par défaut dans un contexte de bureau : sans ça,
  // `dispatchTouchEvent` part dans le vide et le banc mesurerait l'absence d'un
  // second doigt qu'il croit avoir posé.
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  const doigts = main(cdp)
  const tombe = async (nom) => `capture : ${await capture(page, nom)}`

  /** Mesures gardées pour les contre-preuves. */
  let pendantTrace = null
  let apresTraceNormale = null
  let overlayFerme = null
  let curseurSansEchap = null
  let sansEntree = null
  let rotationRelachee = null

  try {
    /* ── 0. NEUTRE : un geste NORMAL ne laisse aucun drapeau ── */
    {
      await planter(page, doigts, 'stylo')
      const dep = await drapeaux(page)
      const mauvais = ecart({ survivants: survivants(dep), traits: dep.traits }, { survivants: [], traits: 1 })
      if (mauvais !== null) {
        j.cas('0 · geste normal', 'aucun drapeau, trait posé entier', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await tracer(page, cdp, [400, 300, 800, 300])
        const d = await drapeaux(page)
        apresTraceNormale = d
        const ok = survivants(d).length === 0 && d.porteur === -1 && d.ptsVifs === 0
          && d.traits === 2 && d.minPoints >= 2
        j.cas('0 · geste normal : aucun drapeau, aucun ruban vif, trait entier',
          'survivants = [], porteur = -1, ptsVifs = 0, traits = 2', resume(d), ok)
        if (!ok) j.note(await tombe('gi-0-normal'))
      }
    }

    /* ── 1. `pointercancel` en plein tracé ── */
    {
      await planter(page, doigts, 'stylo')
      await doigts.tracer(1, segment(400, 300, 700, 300, 20, 0.5))
      const avant = await drapeaux(page)
      const mauvais = ecart({ leves: avant.leves }, { leves: ['tracé'] })
      if (mauvais !== null || avant.porteur === -1) {
        j.cas('1 · pointercancel en plein tracé', 'aucun drapeau après',
          `PRÉMISSE FAUSSE — ${mauvais ?? `porteur = ${avant.porteur}`}`, false)
      } else {
        await doigts.annuler()
        const d = await drapeaux(page)
        const ok = survivants(d).length === 0 && d.porteur === -1 && d.ptsVifs === 0
          && d.traits === 2 && d.minPoints >= 2
        j.cas('1 · pointercancel en plein tracé : aucun drapeau, encre déjà posée FINALISÉE',
          'survivants = [], traits = 2 (le trait entamé est gardé, cf. abortGestures)', resume(d), ok)
        if (!ok) j.note(await tombe('gi-1-pointercancel'))
      }
    }

    /* ── 2. `window.blur` en plein tracé ── */
    {
      await planter(page, doigts, 'stylo')
      const pts = segment(400, 300, 700, 300, 20, 0.5)
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
      await geste(cdp, pts, { sansRelache: true })
      const avant = await drapeaux(page)
      pendantTrace = avant
      if (avant.leves.join() !== 'tracé' || avant.porteur === -1) {
        j.cas('2 · blur en plein tracé', 'aucun drapeau après',
          `PRÉMISSE FAUSSE — ${JSON.stringify(avant.brut)}`, false)
      } else {
        await perdreFocus(page)
        const d = await drapeaux(page)
        await relacher(cdp, 700, 300)
        const ok = survivants(d).length === 0 && d.ptsVifs === 0 && d.traits === 2 && d.minPoints >= 2
        j.cas('2 · blur en plein tracé : aucun drapeau, encre déjà posée FINALISÉE',
          'survivants = [], ptsVifs = 0, traits = 2', resume(d), ok)
        if (!ok) j.note(await tombe('gi-2-blur'))
      }
    }

    /* ── 3. Échap en plein tracé : le trait est ABANDONNÉ ── */
    {
      await planter(page, doigts, 'stylo')
      const pts = segment(400, 300, 700, 300, 20, 0.5)
      await geste(cdp, pts, { sansRelache: true })
      const avant = await drapeaux(page)
      if (avant.leves.join() !== 'tracé') {
        j.cas('3 · Échap en plein tracé', 'aucun drapeau, document inchangé',
          `PRÉMISSE FAUSSE — ${JSON.stringify(avant.brut)}`, false)
      } else {
        await page.keyboard.press('Escape')
        const d = await drapeaux(page)
        await relacher(cdp, 700, 300)
        const apres = await drapeaux(page)
        const ok = survivants(d).length === 0 && d.ptsVifs === 0 && d.traits === 1
          && survivants(apres).length === 0 && apres.traits === 1
        j.cas('3 · Échap en plein tracé : aucun drapeau, et le trait n’est PAS posé',
          'survivants = [], traits = 1 avant ET après le relâché',
          { echap: resume(d), relache: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-3-echap-trace'))
      }
    }

    /* ── 3bis. Échap en plein tracé, FOCUS RESTÉ SUR UN CURSEUR DE LA SIDEBAR ──
     *
     * Le geste humain (KO V9) : régler sa taille au curseur de la sidebar, à la
     * souris, puis tracer sans jamais recliquer ailleurs. Le `pointerdown` du
     * canvas est `preventDefault` : la compatibilité `mousedown` ne part pas, et
     * le focus clavier RESTE sur `#curseur-taille`. Échap doit rester la sortie
     * du tracé — un curseur de taille n'est pas un champ de saisie, il n'a rien
     * à faire d'Échap. Même assertion que le cas 3, à la seule différence du
     * focus : c'est ce qui en fait un A/B et non un second cas 3.
     */
    {
      await planter(page, doigts, 'stylo')
      await page.evaluate(() => document.getElementById('curseur-taille').focus())
      const pts = segment(400, 300, 700, 300, 20, 0.5)
      await geste(cdp, pts, { sansRelache: true })
      const focus = await page.evaluate(() => document.activeElement?.id ?? '')
      const avant = await drapeaux(page)
      // GARDE DE PRÉMISSE : le tracé est en cours ET le focus est bien resté sur
      // le curseur. Sans les deux, on mesurerait le cas 3 sous un autre nom.
      if (avant.leves.join() !== 'tracé' || focus !== 'curseur-taille') {
        j.cas('3bis · Échap en plein tracé, focus sur le curseur de taille',
          'aucun drapeau, document inchangé',
          `PRÉMISSE FAUSSE — focus = ${JSON.stringify(focus)}, ${JSON.stringify(avant.brut)}`, false)
      } else {
        await page.keyboard.press('Escape')
        const d = await drapeaux(page)
        await relacher(cdp, 700, 300)
        const apres = await drapeaux(page)
        const ok = survivants(d).length === 0 && d.ptsVifs === 0 && d.traits === 1
          && survivants(apres).length === 0 && apres.traits === 1
        j.cas('3bis · Échap en plein tracé, focus resté sur #curseur-taille : le trait n’est PAS posé',
          'survivants = [], traits = 1 avant ET après le relâché',
          { focus, echap: resume(d), relache: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-3bis-echap-curseur'))
      }
      // Matière de la contre-preuve n°4 : le MÊME décor, le même focus, sans
      // Échap. Le trait doit être posé — sinon le cas ci-dessus mesurerait le
      // focus (ou le rechargement) et non la touche.
      await planter(page, doigts, 'stylo')
      await page.evaluate(() => document.getElementById('curseur-taille').focus())
      await geste(cdp, segment(400, 300, 700, 300, 20, 0.5))
      curseurSansEchap = await drapeaux(page)
    }

    /* ── 4. Un pointeur ÉTRANGER ne vole pas le geste (tranche 1ter) ── */
    {
      await planter(page, doigts, 'stylo')
      const pts = segment(400, 300, 700, 300, 20, 0.5)
      await geste(cdp, pts, { sansRelache: true })
      const avant = await drapeaux(page)
      if (avant.leves.join() !== 'tracé' || avant.porteur === -1) {
        j.cas('4 · second pointeur en plein tracé', 'le geste SURVIT, l’intrus est refusé',
          `PRÉMISSE FAUSSE — ${JSON.stringify(avant.brut)}`, false)
      } else {
        await poserLibre(page, doigts, 9, INTRUS)
        const pendant = await drapeaux(page)
        await doigts.lever(9)
        await relacher(cdp, 700, 300)
        const d = await drapeaux(page)
        const ok = pendant.leves.join() === 'tracé' && pendant.porteur === avant.porteur
          && pendant.refus === avant.refus + 1 && pendant.ptsVifs === avant.ptsVifs
          && survivants(d).length === 0 && d.traits === 2
        j.cas('4 · un second pointeur en plein tracé ne vole ni ne tronque le geste',
          'pendant : tracé, MÊME porteur, refus +1, ruban intact — après : aucun drapeau',
          { pendant: { ...resume(pendant), refus: pendant.refus }, avantRefus: avant.refus, apres: resume(d) }, ok)
        if (!ok) j.note(await tombe('gi-4-intrus'))
      }
    }

    /* ── 5. DEUX DOIGTS en plein tracé au doigt : le trait est abandonné ── */
    {
      await planter(page, doigts, 'stylo')
      await doigts.tracer(1, segment(400, 300, 700, 300, 20, 0.5))
      const avant = await drapeaux(page)
      if (avant.leves.join() !== 'tracé' || avant.porteur === -1) {
        j.cas('5 · deux doigts en plein tracé', 'aucun drapeau, trait abandonné',
          `PRÉMISSE FAUSSE — ${JSON.stringify(avant.brut)}`, false)
      } else {
        await poserLibre(page, doigts, 2, INTRUS)
        const d = await drapeaux(page)
        await doigts.lever(2)
        await doigts.lever(1)
        const ok = survivants(d).length === 0 && d.porteur === -1 && d.ptsVifs === 0 && d.traits === 1
        j.cas('5 · deux doigts en plein tracé : aucun drapeau, et le trait est abandonné',
          'survivants = [], porteur = -1, traits = 1', resume(d), ok)
        if (!ok) j.note(await tombe('gi-5-deux-doigts'))
      }
    }

    /* ── 6. Changement d'outil SANS relâcher : le geste garde son outil ── */
    {
      await planter(page, doigts, 'stylo')
      await geste(cdp, segment(400, 300, 700, 300, 20, 0.5), { sansRelache: true })
      const avant = await drapeaux(page)
      if (avant.leves.join() !== 'tracé') {
        j.cas('6 · changement d’outil sans relâcher', 'le geste continue puis se ferme proprement',
          `PRÉMISSE FAUSSE — ${JSON.stringify(avant.brut)}`, false)
      } else {
        await choisirOutil(page, 'gomme')
        const pendant = await drapeaux(page)
        await relacher(cdp, 700, 300)
        const d = await drapeaux(page)
        const ok = pendant.leves.join() === 'tracé' && pendant.porteur === avant.porteur
          && survivants(d).length === 0 && d.traits === 2 && d.minPoints >= 2
        j.cas('6 · changement d’outil sans relâcher : le geste garde son outil et se ferme proprement',
          'pendant : tracé toujours levé — après relâché : aucun drapeau, trait posé entier',
          { pendant: resume(pendant), apres: resume(d) }, ok)
        if (!ok) j.note(await tombe('gi-6-outil'))
      }
    }

    /* ── 7. LASSO interrompu par Échap avant fermeture ── */
    {
      await planter(page, doigts)
      await tracer(page, cdp, TRAIT)
      await choisirOutil(page, 'selection')
      await geste(cdp, contour([[600, 400], [900, 400], [900, 520]]), { sansRelache: true })
      const avant = await drapeaux(page)
      if (avant.leves.join() !== 'lasso' || avant.porteur === -1) {
        j.cas('7 · Échap pendant le lasso', 'aucun drapeau, aucune sélection au relâché',
          `PRÉMISSE FAUSSE — ${JSON.stringify(avant.brut)}`, false)
      } else {
        await page.keyboard.press('Escape')
        const d = await drapeaux(page)
        await relacher(cdp, 900, 520)
        const apres = await drapeaux(page)
        const ok = survivants(d).length === 0 && survivants(apres).length === 0
          && apres.selection === 0 && apres.enAttente === 0 && apres.chemin === null
          && apres.traits === 2
        j.cas('7 · Échap pendant le lasso : aucun drapeau, et le relâché ne sélectionne RIEN',
          'survivants = [], selection = 0, enAttente = 0, chemin = null',
          { echap: resume(d), relache: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-7-lasso-echap'))
      }
    }

    /* ── 8. LE GESTE-TYPE : lasso à cheval au doigt, puis SECOND DOIGT ── */
    {
      /**
       * PRÉMISSE MESURÉE : le même lasso, au doigt, SANS interruption, doit
       * armer exactement une découpe. Sans cette passe, un cas qui trouve
       * `enAttente = 1` après l'interruption ne saurait pas si c'est le lasso
       * qui est à cheval ou le hasard de la géométrie (leçon n°95).
       */
      await planter(page, doigts)
      await tracer(page, cdp, TRAIT)
      await choisirOutil(page, 'selection')
      await doigts.tracer(1, contour(LASSO_CHEVAL))
      await doigts.lever(1)
      const reference = await drapeaux(page)

      await planter(page, doigts)
      await tracer(page, cdp, TRAIT)
      await choisirOutil(page, 'selection')
      await doigts.tracer(1, contour(LASSO_CHEVAL).slice(0, 30))
      const avant = await drapeaux(page)
      if (reference.enAttente !== 1 || avant.leves.join() !== 'lasso' || avant.porteur === -1) {
        j.cas('8 · lasso à cheval + second doigt', 'le lasso meurt au second doigt',
          `PRÉMISSE FAUSSE — référence enAttente = ${reference.enAttente}, en cours = ${JSON.stringify(avant.brut)}`, false)
      } else {
        await poserLibre(page, doigts, 2, INTRUS)
        const pendant = await drapeaux(page)
        await doigts.lever(2)
        await doigts.lever(1)
        const apres = await drapeaux(page)
        // CORRIGÉ (`abandonGeste`) : le second doigt éteint `lassoActive` comme
        // les cinq autres drapeaux, donc le relâché ne traverse plus la branche
        // du lasso — aucune sélection, aucune découpe armée. La passe de
        // RÉFÉRENCE au-dessus prouve que ce même lasso, non interrompu, arme
        // bien une découpe : sans elle, `enAttente = 0` ne dirait rien.
        const ok = survivants(pendant).length === 0 && pendant.porteur === -1
          && survivants(apres).length === 0 && apres.enAttente === 0
          && apres.selection === 0 && apres.chemin === null && apres.traits === 2
        j.cas('8 · lasso à cheval + second doigt : le lasso MEURT au second doigt, et le relâché n’arme RIEN',
          'pendant : survivants = [], porteur = -1 — après : enAttente = 0, selection = 0, chemin = null',
          { pendant: resume(pendant), apres: resume(apres), reference: reference.enAttente }, ok)
        if (!ok) j.note(await tombe('gi-8-lasso-second-doigt'))
      }
    }

    /* ── 9. LAME interrompue par Échap : aucune coupe ── */
    {
      await planter(page, doigts)
      await tracerNappe(page, cdp)
      await choisirOutil(page, 'cutter')
      await geste(cdp, segment(...LAME, 20, 0.5), { sansRelache: true })
      const avant = await drapeaux(page)
      if (avant.leves.join() !== 'cutter' || avant.porteur === -1) {
        j.cas('9 · Échap pendant la lame', 'aucun drapeau, aucune coupe',
          `PRÉMISSE FAUSSE — ${JSON.stringify(avant.brut)}`, false)
      } else {
        await page.keyboard.press('Escape')
        const d = await drapeaux(page)
        await relacher(cdp, LAME[2], LAME[3])
        const apres = await drapeaux(page)
        const ok = survivants(d).length === 0 && survivants(apres).length === 0
          && apres.traits === avant.traits && apres.selection === 0
        j.cas('9 · Échap pendant la lame : aucun drapeau, et le relâché ne TRANCHE rien',
          `survivants = [], traits inchangés (${avant.traits})`,
          { echap: resume(d), relache: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-9-lame-echap'))
      }
    }

    /* ── 10. LAME interrompue par blur : aucune coupe ── */
    {
      await planter(page, doigts)
      await tracerNappe(page, cdp)
      await choisirOutil(page, 'cutter')
      await geste(cdp, segment(...LAME, 20, 0.5), { sansRelache: true })
      const avant = await drapeaux(page)
      if (avant.leves.join() !== 'cutter') {
        j.cas('10 · blur pendant la lame', 'aucun drapeau, aucune coupe',
          `PRÉMISSE FAUSSE — ${JSON.stringify(avant.brut)}`, false)
      } else {
        await perdreFocus(page)
        const d = await drapeaux(page)
        await relacher(cdp, LAME[2], LAME[3])
        const apres = await drapeaux(page)
        const ok = survivants(d).length === 0 && survivants(apres).length === 0
          && apres.traits === avant.traits && apres.selection === 0
        j.cas('10 · blur pendant la lame : aucun drapeau, et le relâché ne TRANCHE rien',
          `survivants = [], traits inchangés (${avant.traits})`,
          { blur: resume(d), relache: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-10-lame-blur'))
      }
    }

    /* ── 11. LAME + SECOND DOIGT : le geste destructeur, deux fois plutôt qu'une ── */
    {
      /** PRÉMISSE MESURÉE : la même lame, au doigt, SANS interruption, coupe
       * vraiment. Sans elle, « la coupe a été appliquée » ne se distingue pas
       * d'une géométrie qui ne coupait rien. */
      await planter(page, doigts)
      await tracerNappe(page, cdp)
      await choisirOutil(page, 'cutter')
      await doigts.tracer(1, segment(...LAME, 20, 0.5))
      await doigts.lever(1)
      const reference = await drapeaux(page)

      await planter(page, doigts)
      await tracerNappe(page, cdp)
      await choisirOutil(page, 'cutter')
      await doigts.tracer(1, segment(...LAME, 20, 0.5))
      const avant = await drapeaux(page)
      if (reference.traits <= 6 || avant.leves.join() !== 'cutter' || avant.porteur === -1) {
        j.cas('11 · lame + second doigt', 'la coupe est abandonnée',
          `PRÉMISSE FAUSSE — référence traits = ${reference.traits} (attendu > 6), en cours = ${JSON.stringify(avant.brut)}`, false)
      } else {
        await poserLibre(page, doigts, 2, INTRUS)
        const pendant = await drapeaux(page)
        await doigts.lever(2)
        await doigts.lever(1)
        const apres = await drapeaux(page)
        // CORRIGÉ : le second doigt passe désormais par la porte qui écrit noir
        // sur blanc « LAME interrompue : le tracé est ABANDONNÉ, jamais appliqué.
        // Couper est destructif ». La RÉFÉRENCE au-dessus (traits 6 → 11) prouve
        // que cette même lame, non interrompue, tranche vraiment — sans elle,
        // « traits inchangés » serait vrai d'une géométrie qui ne coupe rien.
        const ok = survivants(pendant).length === 0 && pendant.porteur === -1
          && apres.traits === avant.traits && survivants(apres).length === 0
        j.cas('11 · lame + second doigt : la coupe est ABANDONNÉE, comme au blur et à Échap',
          `pendant : survivants = [], porteur = -1 — après : traits inchangés (${avant.traits})`,
          { pendant: resume(pendant), apres: resume(apres), reference: reference.traits }, ok)
        if (!ok) j.note(await tombe('gi-11-lame-second-doigt'))
      }
    }

    /* ── 12. GOMME AU TRAIT + Échap : la touche ne l'éteint pas ── */
    {
      await planter(page, doigts)
      await tracerNappe(page, cdp)
      const mode = await gommeAuTrait(page)
      await geste(cdp, segment(500, 380, 560, 380, 12, 0.5), { sansRelache: true })
      const avant = await drapeaux(page)
      // PRÉMISSE MESURÉE : la gomme MORD (un trait de la nappe est déjà parti au
      // posé). Sans elle, « elle n'efface plus après Échap » serait vrai d'une
      // gomme qui n'a jamais rien touché.
      if (mode !== 'stroke' || avant.leves.join() !== 'gomme' || avant.porteur === -1
        || avant.traits !== 5) {
        j.cas('12 · Échap pendant la gomme au trait', 'la touche l’éteint, elle cesse de mordre',
          `PRÉMISSE FAUSSE — mode = ${mode}, traits = ${avant.traits} (attendu 5), ${JSON.stringify(avant.brut)}`, false)
      } else {
        await page.keyboard.press('Escape')
        const d = await drapeaux(page)
        // ET ELLE NE MORD PLUS : la main CONTINUE son geste, à travers les
        // quatre traits restants de la nappe. Un drapeau retombé qui laisserait
        // le `pointermove` mordre quand même serait un indicateur qui ment
        // (leçon n°48 : la preuve se lit sur le document).
        await glisser(cdp, segment(560, 380, 560, 540, 24))
        const pendant = await drapeaux(page)
        await relacher(cdp, 560, 540)
        const apres = await drapeaux(page)
        const ok = survivants(d).length === 0 && d.porteur === -1
          && pendant.traits === d.traits && apres.traits === d.traits
          && survivants(apres).length === 0
        j.cas('12 · Échap pendant la gomme au trait : la touche l’ÉTEINT, et elle ne mord plus',
          `après Échap : survivants = [], porteur = -1 — puis traits inchangés (${avant.traits}) malgré le glissement`,
          { echap: resume(d), glissement: resume(pendant), relache: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-12-gomme-echap'))
      }
    }

    /* ── 13. GOMME AU TRAIT + SECOND DOIGT : elle EFFACE pendant le pan ── */
    {
      await planter(page, doigts)
      await tracerNappe(page, cdp)
      const mode = await gommeAuTrait(page)
      await doigts.tracer(1, segment(500, 380, 520, 380, 4, 0.5))
      const avant = await drapeaux(page)
      if (mode !== 'stroke' || avant.leves.join() !== 'gomme' || avant.porteur === -1
        || avant.traits !== 5) {
        j.cas('13 · gomme au trait + second doigt', 'elle n’efface plus pendant le pan',
          `PRÉMISSE FAUSSE — mode = ${mode}, traits = ${avant.traits} (attendu 5), ${JSON.stringify(avant.brut)}`, false)
      } else {
        await poserLibre(page, doigts, 2, INTRUS)
        const pendant = await drapeaux(page)
        // Le pan à deux doigts : le premier balaie la nappe, le second panote.
        for (let i = 1; i <= 20; i++) {
          await doigts.bouger(1, 520, 380 + i * 9)
          await doigts.bouger(2, INTRUS[0] + i, INTRUS[1])
        }
        const pendantPan = await drapeaux(page)
        await doigts.lever(2)
        await doigts.lever(1)
        const apres = await drapeaux(page)
        // CORRIGÉ : `abandonGeste` éteint `erasing` au second doigt. La gomme ne
        // suit donc plus le doigt pendant un geste que `nav.ts` a déclaré être de
        // la navigation — et le trait déjà effacé AVANT l'interruption reste
        // effacé (`finGomme` a poussé son pas d'undo, il est rendu par ⌘Z).
        const ok = survivants(pendant).length === 0 && pendant.porteur === -1
          && pendantPan.traits === pendant.traits && apres.traits === pendant.traits
          && survivants(apres).length === 0
        j.cas('13 · gomme au trait + second doigt : elle CESSE d’effacer pendant le pan à deux doigts',
          `pendant : survivants = [], porteur = -1 — puis traits inchangés (${pendant.traits}) sur tout le pan`,
          { pendant: resume(pendant), pan: resume(pendantPan), apres: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-13-gomme-second-doigt'))
      }
    }

    /* ── 14. APERÇU DE DÉCOUPE ARMÉ + Échap ── */
    /* ── 15. …+ changement d'outil ── */
    /* ── 16. …+ ⌘Z ── */
    /* ── 17. …+ tap deux doigts (= undo) ── */
    for (const [n, sortie, titre, attendu] of [
      [14, 'echap', 'Échap', { enAttente: 0, chemin: null, traits: 2 }],
      [15, 'outil', 'changement d’outil', { enAttente: 0, chemin: null, traits: 2 }],
      // 16/17 : le chemin ouvert est désormais ABANDONNÉ par le dépilage —
      // `chemin: null` là où ces deux cas épinglaient `chemin: 49`.
      [16, 'undo', '⌘Z', { enAttente: 0, chemin: null, traits: 1 }],
      [17, 'doigts', 'tap deux doigts', { enAttente: 0, chemin: null, traits: 1 }],
    ]) {
      await planter(page, doigts)
      await tracer(page, cdp, TRAIT)
      await choisirOutil(page, 'selection')
      const pts = contour(LASSO_CHEVAL)
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
      await geste(cdp, pts)
      await frame(page, 3)
      const arme = await drapeaux(page)
      if (arme.enAttente !== 1 || survivants(arme).length !== 0) {
        j.cas(`${n} · aperçu armé + ${titre}`, 'aperçu défait, aucun morceau orphelin',
          `PRÉMISSE FAUSSE — enAttente = ${arme.enAttente}, survivants = ${JSON.stringify(survivants(arme))}`, false)
        continue
      }
      if (sortie === 'echap') await page.keyboard.press('Escape')
      else if (sortie === 'outil') await choisirOutil(page, 'stylo')
      else if (sortie === 'undo') await page.keyboard.press('Meta+z')
      else {
        await poserLibre(page, doigts, 1, INTRUS)
        await poserLibre(page, doigts, 2, INTRUS_BIS)
        await doigts.lever(2)
        await doigts.lever(1)
      }
      const d = await drapeaux(page)
      const mauvais = ecart(d, attendu)
      const ok = mauvais === null && survivants(d).length === 0
      // Les 16 ET 17 étaient ÉPINGLÉS sur le MÊME défaut par deux portes :
      // `clearSelection` annonce ⌘Z parmi les sorties du CHEMIN OUVERT de la T5
      // (« Échap, changement d'outil, ⌘Z, clic dans le vide, opération de
      // calque »), et aucune des deux portes d'undo ne l'empruntait — 49 sommets
      // survivaient au trait qui venait d'être défait. **CORRIGÉ** par
      // `abandonnerCheminOuvert`, posé sur les deux portes ; les deux cas
      // asserent donc `chemin: null` et ne sont plus épinglés.
      //
      // Le 17 était vert PAR ACCIDENT jusqu'à `abandonGeste`, et c'est instructif :
      // le premier doigt ouvrait un lasso, le second le laissait LEVÉ, et le
      // relâché tombait donc dans la branche du lasso pour y faire un tap de
      // sélection que personne n'avait demandé — dont le `selectAt` →
      // `clearSelection` refermait le chemin au passage. Un défaut en cachait un
      // autre. Le drapeau mort, le 17 dit la même chose que le 16 : c'est l'UNDO
      // qui ne referme pas le chemin, quelle que soit la porte.
      j.cas(
        n === 16
          ? '16 · aperçu armé + ⌘Z : l’aperçu part ET le chemin ouvert est ABANDONNÉ'
          : n === 17
            ? '17 · aperçu armé + tap deux doigts : le chemin est abandonné par l’autre porte d’undo aussi'
            : `${n} · aperçu armé + ${titre} : aperçu défait, document entier, aucun drapeau`,
        JSON.stringify(attendu),
        { ...resume(d), attendu: mauvais ?? 'conforme' },
        ok,
      )
      if (!ok) j.note(await tombe(`gi-${n}-apercu-${sortie}`))
    }

    /* ── 18. QUICKSHAPE ARMÉ + blur ── */
    {
      await planter(page, doigts, 'stylo')
      await geste(cdp, segment(400, 300, 700, 300, 25, 0.5), { sansRelache: true })
      await maintenir(cdp, 700, 300, MAINTIEN_MS)
      const avant = await drapeaux(page)
      if (avant.verrou !== true || avant.leves.join() !== 'tracé') {
        j.cas('18 · QuickShape armé + blur', 'verrou retombé, aucun drapeau',
          `PRÉMISSE FAUSSE — verrou = ${avant.verrou}, ${JSON.stringify(avant.brut)}`, false)
      } else {
        await perdreFocus(page)
        const d = await drapeaux(page)
        await relacher(cdp, 700, 300)
        const apres = await drapeaux(page)
        const ok = survivants(d).length === 0 && survivants(apres).length === 0
          && d.traits === 2 && apres.traits === 2
        j.cas('18 · QuickShape armé + blur : le VERROU retombe avec le geste, la forme est posée entière',
          'survivants = [] (verrou compris), traits = 2',
          { blur: { ...resume(d), verrou: d.verrou }, relache: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-18-qs-blur'))
      }
    }

    /* ── 19. QUICKSHAPE ARMÉ + Échap ── */
    {
      await planter(page, doigts, 'stylo')
      await geste(cdp, segment(400, 300, 700, 300, 25, 0.5), { sansRelache: true })
      await maintenir(cdp, 700, 300, MAINTIEN_MS)
      const avant = await drapeaux(page)
      if (avant.verrou !== true) {
        j.cas('19 · QuickShape armé + Échap', 'verrou retombé, forme abandonnée',
          `PRÉMISSE FAUSSE — verrou = ${avant.verrou}`, false)
      } else {
        await page.keyboard.press('Escape')
        const d = await drapeaux(page)
        await relacher(cdp, 700, 300)
        const apres = await drapeaux(page)
        const ok = survivants(d).length === 0 && survivants(apres).length === 0
          && d.traits === 1 && apres.traits === 1
        j.cas('19 · QuickShape armé + Échap : le verrou retombe ET la forme cristallisée n’est PAS posée',
          'survivants = [] (verrou compris), traits = 1',
          { echap: { ...resume(d), verrou: d.verrou }, relache: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-19-qs-echap'))
      }
    }

    /* ── 20. GESTE DE SÉLECTION (boîte) + SECOND DOIGT ── */
    {
      await planter(page, doigts)
      await tracer(page, cdp, TRAIT)
      await choisirOutil(page, 'selection')
      const pts = contour([[350, 420], [1050, 420], [1050, 500], [350, 500], [350, 420]])
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
      await geste(cdp, pts)
      await frame(page, 3)
      const selectionne = await drapeaux(page)
      await doigts.tracer(1, segment(700, 460, 700, 430, 8, 0.5))
      const avant = await drapeaux(page)
      if (selectionne.selection !== 1 || avant.leves.length !== 1 || avant.porteur === -1) {
        j.cas('20 · geste de boîte + second doigt', 'le drapeau meurt, la sélection reste',
          `PRÉMISSE FAUSSE — selection = ${selectionne.selection}, ${JSON.stringify(avant.brut)}`, false)
      } else {
        await poserLibre(page, doigts, 2, INTRUS)
        const pendant = await drapeaux(page)
        await doigts.lever(2)
        await doigts.lever(1)
        const apres = await drapeaux(page)
        // CORRIGÉ : même cause que 8, 11 et 13, donc même porte. `abandonGeste`
        // passe par `abortGestures`, qui ANNULE la manipulation (`cancelXform` /
        // `cancelSelectionMove` remettent les points là où ils étaient) — un
        // geste dont on n'a pas vu la fin ne déplace rien. La SÉLECTION, elle,
        // survit : le système a interrompu le geste, pas le choix des traits.
        const ok = survivants(pendant).length === 0 && pendant.porteur === -1
          && survivants(apres).length === 0
          && apres.selection === selectionne.selection && apres.traits === avant.traits
        j.cas(`20 · manipulation de sélection + second doigt : « ${avant.leves.join()} » MEURT, la sélection reste`,
          `pendant : survivants = [], porteur = -1 — après : selection = ${selectionne.selection}, traits = ${avant.traits}`,
          { avant: resume(avant), pendant: resume(pendant), apres: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-20-boite-second-doigt'))
      }
    }

    /* ── 21. LE PAN MARCHE APRÈS L'INTERRUPTION (le cas qui manquait) ── */
    {
      /**
       * Éteindre les drapeaux ne suffit pas : encore faut-il que le geste qui
       * les a éteints — la NAVIGATION — fasse ce pour quoi il existe. Ce cas
       * mesure le pan À TRAVERS l'interruption la plus destructive (la gomme au
       * trait), au déplacement de l'ORIGINE DU MONDE à l'écran.
       *
       * L'attendu n'est pas choisi, il est CALCULÉ : `nav.ts` panote du
       * déplacement du CENTROÏDE des deux contacts. Les deux doigts avancent du
       * même pas, le centroïde donc aussi, et le contenu suit la main —
       * l'origine du monde doit se déplacer de `PAS` px, sans dérive verticale.
       *
       * POURQUOI LES DOIGTS SONT SI PROCHES (`ECART` = 25 px) et le pas si
       * petit. Chrome livre UN `pointermove` PAR CONTACT, jamais les deux en
       * même temps : entre les deux, l'écartement de la paire varie, et
       * `nav.ts` en tire un `zoomAtDirect` centré sur un point différent à
       * chaque demi-pas. Doigts écartés (mesuré à 361 px), ce résidu ajoute
       * 21 px sur 120 — c'est de la MÉCANIQUE DU PINCEMENT, pas du pan, et
       * c'est le sujet d'un autre diff. Sous les 30 px que `nav.ts` exige pour
       * armer pincement et torsion, les deux branches ne s'exécutent pas du
       * tout : ce cas mesure alors le PAN et rien que lui.
       *
       * MESURÉ DOIGTS POSÉS, avant tout lever : l'inertie du pan (4.11) part au
       * relâché et continuerait de déplacer la caméra sous la mesure.
       */
      const PAS = 120
      const NPAS = 60
      const ECART = 25
      await planter(page, doigts)
      await tracerNappe(page, cdp)
      const mode = await gommeAuTrait(page)
      await doigts.tracer(1, segment(500, 380, 520, 380, 4, 0.5))
      const avant = await drapeaux(page)
      if (mode !== 'stroke' || avant.leves.join() !== 'gomme' || avant.traits !== 5) {
        j.cas('21 · le pan à deux doigts marche après l’interruption', `l’origine se déplace de ${PAS} px`,
          `PRÉMISSE FAUSSE — mode = ${mode}, traits = ${avant.traits}, ${JSON.stringify(avant.brut)}`, false)
      } else {
        await poserLibre(page, doigts, 2, [520, 380 - ECART])
        // AMORCE — un premier pas, HORS de la fenêtre de mesure. `nav.ts` ne
        // tient son `touches` à jour que dans sa branche à DEUX contacts : le
        // premier doigt y est encore à son point de POSÉ, et le premier
        // événement de la paire rattrape d'un coup la moitié de ce qu'il a
        // parcouru seul (mesuré : +10 px, pour les 20 px du geste de gomme).
        // Ce rattrapage est d'avant ce diff et appartient à la formation de la
        // paire, pas au pan — il est dit ici, et laissé hors de la fenêtre.
        const X0 = 520 + PAS / NPAS
        await doigts.bouger(1, X0, 380)
        await doigts.bouger(2, X0, 380 - ECART)
        await frame(page, 2)
        const depart = await vise(page)
        for (let i = 1; i <= NPAS; i++) {
          await doigts.bouger(1, X0 + (i * PAS) / NPAS, 380)
          await doigts.bouger(2, X0 + (i * PAS) / NPAS, 380 - ECART)
        }
        await frame(page, 3)
        const arrivee = await vise(page)
        const dx = arrivee[0] - depart[0]
        const dy = arrivee[1] - depart[1]
        const d = await drapeaux(page)
        await doigts.lever(2)
        await doigts.lever(1)
        // 2 px de tolérance : les pas sont entiers, la caméra travaille en
        // flottant, et `panDirect` n'est pas lissé — l'écart attendu est nul.
        const ok = Math.abs(dx - PAS) <= 2 && Math.abs(dy) <= 2
          && survivants(d).length === 0 && d.traits === avant.traits
        j.cas('21 · après l’interruption, le pan à deux doigts déplace la caméra de ce qu’on lui demande',
          `origine du monde : +${PAS} px en x, 0 en y — aucun drapeau, et rien d’effacé de plus`,
          { dx: +dx.toFixed(1), dy: +dy.toFixed(1), attendu: PAS, apres: resume(d) }, ok)
        if (!ok) j.note(await tombe('gi-21-pan'))
      }
    }

    /* ── 22. ⏎ APRÈS UN DÉPLACEMENT DE SÉLECTION (constat n°30) ── */
    {
      /**
       * « La touche Entrée valide les changements faits puis désélectionne
       * automatiquement la sélection pour revenir à la pointe » (constat n°30
       * de Reda, mot pour mot). TROIS propriétés, et aucune ne remplace les
       * autres : le déplacement RESTE (⏎ valide — c'est ce qui la sépare
       * d'Échap), la sélection est VIDE, l'outil est redevenu la brosse.
       *
       * La prémisse est MESURÉE, jamais supposée : la sélection vaut 1 avant et
       * après le glissement, et l'encre a réellement bougé (sinon « le
       * déplacement reste appliqué » serait vrai d'un geste qui n'a rien fait).
       */
      await planter(page, doigts)
      await tracer(page, cdp, TRAIT)
      await choisirOutil(page, 'selection')
      await selectionnerTemoin(page, cdp)
      const pris = await drapeaux(page)
      const geoPrise = await geometrie(page)
      const glisse = segment(700, 460, 700, 380, 16, 0.5)
      const gene = await obstacle(page, glisse)
      if (gene !== null) throw new Error(`glissement masqué : ${gene}`)
      await geste(cdp, glisse)
      await frame(page, 3)
      const pose = await drapeaux(page)
      const geoPosee = await geometrie(page)
      const outilPose = await outilCourant(page)
      if (pris.selection !== 1 || pose.selection !== 1 || outilPose !== 'lasso' || memeGeo(geoPrise, geoPosee)) {
        j.cas('22 · ⏎ après un déplacement de sélection', 'déplacement gardé, sélection 0, outil = brosse',
          `PRÉMISSE FAUSSE — selection ${pris.selection}→${pose.selection}, outil ${outilPose}, encre ${memeGeo(geoPrise, geoPosee) ? 'IMMOBILE' : 'déplacée'}`, false)
      } else {
        await page.keyboard.press('Enter')
        await frame(page, 4)
        const d = await drapeaux(page)
        const geoApres = await geometrie(page)
        const outil = await outilCourant(page)
        const ok = d.selection === 0 && outil === 'pen' && memeGeo(geoPosee, geoApres)
          && survivants(d).length === 0 && d.traits === pose.traits && d.enAttente === 0
        j.cas('22 · ⏎ après un déplacement : le déplacement RESTE, la sélection se vide, l’outil revient à la brosse',
          'selection = 0, outil = pen, géométrie identique AU BIT à celle d’après le glissement',
          { selection: d.selection, outil, deplacementGarde: memeGeo(geoPosee, geoApres), ...resume(d) }, ok)
        if (!ok) j.note(await tombe('gi-22-entree'))
      }
    }

    /* ── 22bis. SÉLECTION INTACTE : ⏎ ferme le chemin, PUIS valide ── */
    {
      /**
       * L'autre moitié du constat n°30, et la condition pour n'avoir rien cassé :
       * tant que RIEN n'a bougé, ⏎ garde son sens T5 — il referme le chemin
       * ouvert SANS toucher à la sélection, ce dont dépend le mémo des booléens
       * (`banc:t3` cas 6 : sans cette fermeture, un ⇧-lasso compose depuis une
       * sélection périmée). Et la sortie existe quand même : le SECOND ⏎, le
       * chemin refermé, valide et rend la brosse.
       */
      await planter(page, doigts)
      await tracer(page, cdp, TRAIT)
      await choisirOutil(page, 'selection')
      await selectionnerTemoin(page, cdp)
      const pris = await drapeaux(page)
      if (pris.selection !== 1 || pris.chemin === null) {
        j.cas('22bis · ⏎ sur une sélection intacte', 'le 1er ferme le chemin, le 2d valide',
          `PRÉMISSE FAUSSE — selection = ${pris.selection}, chemin = ${pris.chemin}`, false)
      } else {
        await page.keyboard.press('Enter')
        await frame(page, 4)
        const un = await drapeaux(page)
        const outilUn = await outilCourant(page)
        await page.keyboard.press('Enter')
        await frame(page, 4)
        const deux = await drapeaux(page)
        const outilDeux = await outilCourant(page)
        const ok = un.selection === 1 && un.chemin === null && outilUn === 'lasso'
          && deux.selection === 0 && outilDeux === 'pen'
        j.cas('22bis · sélection intacte : le 1er ⏎ ferme le chemin sans désélectionner, le 2d valide et rend la brosse',
          '1er : selection = 1, chemin = null, outil = lasso — 2d : selection = 0, outil = pen',
          { premier: { selection: un.selection, chemin: un.chemin, outil: outilUn },
            second: { selection: deux.selection, chemin: deux.chemin, outil: outilDeux } }, ok)
        if (!ok) j.note(await tombe('gi-22bis-entree-intacte'))
      }
    }

    /* ── 22ter. LE MÊME DÉCOR QUE 22, SANS ⏎ (matière de la contre-preuve n°5) ── */
    {
      await planter(page, doigts)
      await tracer(page, cdp, TRAIT)
      await choisirOutil(page, 'selection')
      await selectionnerTemoin(page, cdp)
      const glisse = segment(700, 460, 700, 380, 16, 0.5)
      const gene = await obstacle(page, glisse)
      if (gene !== null) throw new Error(`glissement masqué : ${gene}`)
      await geste(cdp, glisse)
      await frame(page, 4)
      const d = await drapeaux(page)
      sansEntree = { selection: d.selection, outil: await outilCourant(page) }
    }

    /* ── 23. ROTATION EN VOL + ÉCHAP (constat n°30, l’autre moitié) ── */
    {
      /**
       * Échap PENDANT une transformation annule CETTE transformation — l'encre
       * revient où elle était — et la sélection RESTE : on n'a pas renoncé au
       * choix des traits, seulement au geste. Même contrat qu'`abortGestures`
       * pour le second doigt (cas 20), par une autre porte.
       *
       * ⚠️ LA MESURE SUR `strokes[]` NE PROUVE RIEN TOUTE SEULE : pendant une
       * rotation, les points ne sont PAS réécrits (seule la matrice d'affichage
       * tourne — cf. `cancelXform`), donc « géométrie inchangée » serait vrai
       * même d'un moteur qui ne sait pas tourner. C'est la PASSE DE RÉFÉRENCE
       * ci-dessous — la même rotation, relâchée — qui donne son sens au cas :
       * elle mesure que le geste change bel et bien la géométrie (contre-preuve
       * n°6), et l'annulation se lit alors comme un vrai retour en arrière.
       */
      const rotation = async () => {
        const p = await page.evaluate(() => window.__encre.poignees())
        if (p === null) throw new Error('aucune poignée : la sélection n’a pas pris')
        const cx = (p.nw[0] + p.se[0]) / 2
        const cy = (p.nw[1] + p.se[1]) / 2
        const a = Math.PI / 6
        const dx = p.rotate[0] - cx
        const dy = p.rotate[1] - cy
        const bx = cx + dx * Math.cos(a) - dy * Math.sin(a)
        const by = cy + dx * Math.sin(a) + dy * Math.cos(a)
        const pts = segment(p.rotate[0], p.rotate[1], bx, by, 16, 0.5)
        const gene = await obstacle(page, pts)
        if (gene !== null) throw new Error(`rotation masquée : ${gene}`)
        return pts
      }

      /* passe de RÉFÉRENCE : la même rotation, relâchée */
      await planter(page, doigts)
      await tracer(page, cdp, TRAIT)
      await choisirOutil(page, 'selection')
      await selectionnerTemoin(page, cdp)
      const geoRef = await geometrie(page)
      await geste(cdp, await rotation())
      await frame(page, 4)
      rotationRelachee = { identique: memeGeo(geoRef, await geometrie(page)) }

      /* la passe du cas : la même rotation, EN VOL, coupée par Échap */
      await planter(page, doigts)
      await tracer(page, cdp, TRAIT)
      await choisirOutil(page, 'selection')
      await selectionnerTemoin(page, cdp)
      const geoAvant = await geometrie(page)
      const pts = await rotation()
      await geste(cdp, pts, { sansRelache: true })
      const avant = await drapeaux(page)
      if (avant.selection !== 1 || avant.leves.join() !== 'transformation' || avant.porteur === -1) {
        await relacher(cdp, pts[pts.length - 1][0], pts[pts.length - 1][1])
        j.cas('23 · Échap en pleine rotation', 'encre revenue au bit, sélection conservée',
          `PRÉMISSE FAUSSE — selection = ${avant.selection}, ${JSON.stringify(avant.brut)}`, false)
      } else {
        await page.keyboard.press('Escape')
        const d = await drapeaux(page)
        const geoEchap = await geometrie(page)
        await relacher(cdp, pts[pts.length - 1][0], pts[pts.length - 1][1])
        const apres = await drapeaux(page)
        const geoApres = await geometrie(page)
        const ok = memeGeo(geoAvant, geoEchap) && memeGeo(geoAvant, geoApres)
          && d.selection === 1 && apres.selection === 1
          && survivants(d).length === 0 && survivants(apres).length === 0
        j.cas('23 · Échap en pleine rotation : l’encre revient AU BIT, la sélection RESTE, et le relâché ne commet rien',
          'géométrie identique au bit avant/après, selection = 1, survivants = []',
          {
            echap: { ...resume(d), selection: d.selection, geoIdentique: memeGeo(geoAvant, geoEchap) },
            relache: { ...resume(apres), selection: apres.selection, geoIdentique: memeGeo(geoAvant, geoApres) },
          }, ok)
        if (!ok) j.note(await tombe('gi-23-rotation-echap'))
      }
    }

    /* ── CONTRE-PREUVE n°1 : la lecture des drapeaux sait-elle dire OUI ? ── */
    /**
     * Elle SABOTE L'INSTRUMENT, pas le sujet (leçon n°104) : on réaffirme
     * « aucun drapeau » sur un geste dont on sait qu'il est EN COURS. Si la
     * lecture était muette — mauvais sélecteur, overlay jamais ouvert, regex qui
     * ne matche plus —, ce cas passerait, et les vingt cas au-dessus seraient
     * verts pour la même raison qu'ils ne mesurent rien.
     */
    j.cas('CP1 · « pendant un tracé EN COURS, aucun drapeau n’est levé »',
      'survivants = [] alors que le trait est sous la pointe',
      pendantTrace === null ? 'non mesuré' : { survivants: survivants(pendantTrace), brut: pendantTrace.brut },
      pendantTrace !== null && survivants(pendantTrace).length === 0,
      { contrePreuve: true })

    /* ── CONTRE-PREUVE n°2 : la lecture est-elle VIVANTE ? ── */
    {
      /**
       * L'overlay ne se réécrit que s'il est VISIBLE (`DebugOverlay.frame` sort
       * sur `this.visible`). Fermé, son texte fige sur le dernier état rendu.
       * On affirme donc l'inverse : « overlay fermé, la lecture suit quand même ».
       * Si ce cas PASSAIT, c'est que le texte lu vient d'ailleurs que du ticker —
       * autrement dit que ce banc lit une chaîne, pas un état.
       */
      await planter(page, doigts, 'stylo')
      const repos = await drapeaux(page)
      await page.keyboard.press('d') // overlay refermé
      await page.waitForTimeout(120)
      await geste(cdp, segment(400, 300, 700, 300, 20, 0.5), { sansRelache: true })
      await page.waitForTimeout(OVERLAY_MS)
      await frame(page, 3)
      const fige = await page.evaluate(() => document.getElementById('debug').textContent)
      overlayFerme = /geste\s+(.*)/.exec(fige)[1]
      await relacher(cdp, 700, 300)
      j.cas('CP2 · « overlay FERMÉ, la lecture suit quand même l’état »',
        'la ligne `geste` annonce « tracé » alors que l’overlay est fermé',
        { auRepos: repos.brut, overlayFerme },
        overlayFerme.includes('tracé'),
        { contrePreuve: true })
    }

    /* ── CONTRE-PREUVE n°4 : le cas 3bis mesure-t-il la TOUCHE ou le focus ? ── */
    /**
     * Elle affirme, sur le décor EXACT du cas 3bis moins la touche, ce que le
     * cas 3bis affirme avec elle : « traits = 1 ». Si ce cas passait, c'est que
     * le trait ne se posait pas de toute façon — focus sur le curseur, tracé
     * avalé, rechargement mal fait — et le 3bis serait vert sans rien prouver
     * d'Échap (leçon n°104 : une contre-preuve se bâtit sur le décor du cas).
     */
    j.cas('CP4 · « focus sur le curseur, tracé complet SANS Échap : le trait n’est pas posé »',
      'traits = 1 après un tracé qu’aucune touche n’a interrompu',
      curseurSansEchap === null ? 'non mesuré' : { traits: curseurSansEchap.traits, survivants: survivants(curseurSansEchap) },
      curseurSansEchap !== null && curseurSansEchap.traits === 1,
      { contrePreuve: true })

    /* ── CONTRE-PREUVE n°3 : l'oracle DOCUMENT compte-t-il vraiment ? ── */
    j.cas('CP3 · « après un tracé normal complet, le document n’a pas bougé »',
      'traits = 1 après avoir posé un trait sur le semis d’un trait',
      apresTraceNormale === null ? 'non mesuré' : { traits: apresTraceNormale.traits },
      apresTraceNormale !== null && apresTraceNormale.traits === 1,
      { contrePreuve: true })

    /* ── CONTRE-PREUVE n°5 : le cas 22 mesure-t-il la TOUCHE ou le glissement ? ── */
    /**
     * Le décor EXACT du cas 22, moins la touche. Si ce cas passait, c'est que le
     * relâché du glissement vide déjà la sélection et rend la brosse — et le 22
     * serait vert sans rien prouver d'⏎ (leçon n°104).
     */
    j.cas('CP5 · « sans ⏎, le même glissement vide la sélection et rend la brosse »',
      'selection = 0 et outil = pen après un glissement qu’aucune touche n’a suivi',
      sansEntree === null ? 'non mesuré' : sansEntree,
      sansEntree !== null && sansEntree.selection === 0 && sansEntree.outil === 'pen',
      { contrePreuve: true })

    /* ── CONTRE-PREUVE n°6 : la rotation du cas 23 fait-elle QUELQUE CHOSE ? ── */
    /**
     * La même rotation, RELÂCHÉE, doit changer la géométrie. Si ce cas passait
     * (« identique »), le geste ne tournerait rien du tout et le « l'encre
     * revient au bit » du cas 23 serait vrai d'un moteur immobile.
     */
    j.cas('CP6 · « la rotation RELÂCHÉE laisse la géométrie identique au bit »',
      'géométrie inchangée après une rotation menée à son terme',
      rotationRelachee === null ? 'non mesuré' : rotationRelachee,
      rotationRelachee !== null && rotationRelachee.identique,
      { contrePreuve: true })

    /* ── Aucune exception de page sur toute la campagne ── */
    j.cas('24 · aucune exception de page sur les vingt-cinq gestes interrompus',
      '0 exception', { exceptions: erreurs.length, detail: erreurs.slice(0, 3) },
      erreurs.length === 0)
  } finally {
    await fermer()
  }
})
