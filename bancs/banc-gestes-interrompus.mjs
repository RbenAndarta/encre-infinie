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
 * Six cas assèrent un comportement RÉEL qui contredit le contrat écrit dans
 * `main.ts`. Ils sont VERTS parce qu'un banc rouge en permanence cesse d'être lu
 * — leur libellé commence par `ÉPINGLÉ` et dit ce que le code promet à côté de
 * ce qu'il fait. Le jour où l'un d'eux est corrigé, il passe au rouge : c'est le
 * signal, pas un accident.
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
 * — mêmes grandeurs que `banc-quickshape.mjs`, à qui elles ont été mesurées. */
const TREMBLE_MS = 15
const MAINTIEN_MS = 900

/* ─────────────────────────────── outillage ─────────────────────────────── */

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
  await recharger(page, { query: '?seed=1' })
  await page.keyboard.press('d')
  await page.waitForTimeout(120)
  const ouvert = await page.evaluate(
    () => getComputedStyle(document.getElementById('debug')).display !== 'none',
  )
  if (!ouvert) throw new Error('l’overlay debug ne s’ouvre pas — le banc n’a plus d’instrument')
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
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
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
        j.cas('8 · ÉPINGLÉ · lasso à cheval + second doigt', 'le drapeau `lasso` survit SANS PORTEUR',
          `PRÉMISSE FAUSSE — référence enAttente = ${reference.enAttente}, en cours = ${JSON.stringify(avant.brut)}`, false)
      } else {
        await poserLibre(page, doigts, 2, INTRUS)
        const pendant = await drapeaux(page)
        await doigts.lever(2)
        await doigts.lever(1)
        const apres = await drapeaux(page)
        // ÉPINGLÉ : `nav.ts` appelle `hooks.cancelStroke()` au deuxième doigt, et
        // `cancelStroke` n'éteint que `drawing` — il remet pourtant `gesturePointer`
        // à -1. `lassoActive` reste donc levé SANS porteur, l'overlay le dit lui-même
        // (`@! SANS PORTEUR`), et le relâché applique une sélection que personne n'a
        // demandée : ici une découpe ARMÉE sur le trait à cheval.
        const ok = pendant.leves.join() === 'lasso' && pendant.porteur === -1
          && apres.enAttente === 1 && survivants(apres).length === 0
        j.cas('8 · ÉPINGLÉ · lasso à cheval + second doigt : `lasso` survit SANS PORTEUR et le relâché ARME une découpe',
          'pendant : lasso levé, porteur = -1 — après : enAttente = 1 (sélection non demandée)',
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
        j.cas('11 · ÉPINGLÉ · lame + second doigt', 'la coupe est appliquée quand même',
          `PRÉMISSE FAUSSE — référence traits = ${reference.traits} (attendu > 6), en cours = ${JSON.stringify(avant.brut)}`, false)
      } else {
        await poserLibre(page, doigts, 2, INTRUS)
        const pendant = await drapeaux(page)
        await doigts.lever(2)
        await doigts.lever(1)
        const apres = await drapeaux(page)
        // ÉPINGLÉ, et c'est le plus grave : `abortGestures` écrit noir sur blanc
        // « LAME interrompue : le tracé est ABANDONNÉ, jamais appliqué. Couper est
        // destructif ». Le chemin du deuxième doigt ne passe pas par elle mais par
        // `cancelStroke`, qui laisse `cutActive` levé — et le relâché TRANCHE.
        const ok = pendant.leves.join() === 'cutter' && pendant.porteur === -1
          && apres.traits > avant.traits && survivants(apres).length === 0
        j.cas('11 · ÉPINGLÉ · lame + second doigt : `cutter` survit SANS PORTEUR et le relâché TRANCHE quand même',
          `pendant : cutter levé, porteur = -1 — après : traits > ${avant.traits} (la coupe a eu lieu)`,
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
      if (mode !== 'stroke' || avant.leves.join() !== 'gomme' || avant.porteur === -1) {
        j.cas('12 · ÉPINGLÉ · Échap pendant la gomme au trait', '`gomme` reste levé',
          `PRÉMISSE FAUSSE — mode = ${mode}, ${JSON.stringify(avant.brut)}`, false)
      } else {
        await page.keyboard.press('Escape')
        const d = await drapeaux(page)
        await relacher(cdp, 560, 380)
        const apres = await drapeaux(page)
        // ÉPINGLÉ : le bloc `Escape` de `main.ts` éteint `drawing`, `lassoActive`
        // et `cutActive`, et `clearSelection` prend `movingSel`/`xforming` — mais
        // RIEN n'éteint `erasing`. La gomme au trait est donc le seul geste sans
        // sortie clavier : ⌘Z reste verrouillé et la gomme continue de mordre
        // jusqu'au relâché. C'est la règle UX de Reda prise en défaut.
        const ok = d.leves.join() === 'gomme' && d.porteur === avant.porteur
          && survivants(apres).length === 0
        j.cas('12 · ÉPINGLÉ · Échap pendant la gomme au trait : la touche NE L’ÉTEINT PAS',
          'après Échap : `gomme` toujours levé, même porteur — il ne retombe qu’au relâché',
          { echap: resume(d), relache: resume(apres) }, ok)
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
      if (mode !== 'stroke' || avant.leves.join() !== 'gomme' || avant.porteur === -1) {
        j.cas('13 · ÉPINGLÉ · gomme au trait + second doigt', 'elle efface encore après',
          `PRÉMISSE FAUSSE — mode = ${mode}, ${JSON.stringify(avant.brut)}`, false)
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
        // ÉPINGLÉ : `cancelStroke` laisse `erasing` levé et remet le porteur à -1,
        // si bien que le filtre de propriété du `pointermove` ne filtre plus rien.
        // La gomme suit donc le doigt PENDANT le pan à deux doigts — c'est-à-dire
        // qu'elle détruit sur un geste que `nav.ts` a déclaré être de la navigation.
        const ok = pendant.leves.join() === 'gomme' && pendant.porteur === -1
          && pendantPan.traits < pendant.traits && survivants(apres).length === 0
        j.cas('13 · ÉPINGLÉ · gomme au trait + second doigt : elle EFFACE encore pendant le pan à deux doigts',
          `pendant : gomme levée, porteur = -1 — puis traits < ${pendant.traits} (des traits sont partis APRÈS l’interruption)`,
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
      [16, 'undo', '⌘Z', { enAttente: 0, chemin: 49, traits: 1 }],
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
      // Le 16 est ÉPINGLÉ : `clearSelection` annonce ⌘Z parmi les portes qui
      // ferment le CHEMIN OUVERT de la T5 (« Échap, changement d'outil, ⌘Z, clic
      // dans le vide, opération de calque »). Mesuré : l'aperçu part bien, le
      // chemin RESTE — 49 sommets qui survivent au trait qui vient d'être défait.
      j.cas(
        n === 16
          ? '16 · ÉPINGLÉ · aperçu armé + ⌘Z : l’aperçu part, mais le CHEMIN OUVERT survit'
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
        j.cas('20 · ÉPINGLÉ · geste de boîte + second doigt', 'le drapeau survit SANS PORTEUR',
          `PRÉMISSE FAUSSE — selection = ${selectionne.selection}, ${JSON.stringify(avant.brut)}`, false)
      } else {
        await poserLibre(page, doigts, 2, INTRUS)
        const pendant = await drapeaux(page)
        await doigts.lever(2)
        await doigts.lever(1)
        const apres = await drapeaux(page)
        // ÉPINGLÉ : même cause que 8, 11 et 13 — `cancelStroke` ne connaît que
        // `drawing`. Le drapeau de manipulation (`movingSel` ou `xforming` selon
        // l'endroit saisi) reste levé après que la navigation a déclaré le geste
        // annulé, et il est SANS PORTEUR, donc le filet `window.pointerup`
        // redevient avortable par n'importe quel doigt.
        const ok = pendant.leves.join() === avant.leves.join() && pendant.porteur === -1
          && survivants(apres).length === 0
        j.cas(`20 · ÉPINGLÉ · manipulation de sélection + second doigt : « ${avant.leves.join()} » survit SANS PORTEUR`,
          'pendant : même drapeau levé, porteur = -1 — après lever : aucun drapeau',
          { avant: resume(avant), pendant: resume(pendant), apres: resume(apres) }, ok)
        if (!ok) j.note(await tombe('gi-20-boite-second-doigt'))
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

    /* ── CONTRE-PREUVE n°3 : l'oracle DOCUMENT compte-t-il vraiment ? ── */
    j.cas('CP3 · « après un tracé normal complet, le document n’a pas bougé »',
      'traits = 1 après avoir posé un trait sur le semis d’un trait',
      apresTraceNormale === null ? 'non mesuré' : { traits: apresTraceNormale.traits },
      apresTraceNormale !== null && apresTraceNormale.traits === 1,
      { contrePreuve: true })

    /* ── Aucune exception de page sur toute la campagne ── */
    j.cas('21 · aucune exception de page sur les vingt gestes interrompus',
      '0 exception', { exceptions: erreurs.length, detail: erreurs.slice(0, 3) },
      erreurs.length === 0)
  } finally {
    await fermer()
  }
})
