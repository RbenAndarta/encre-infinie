/**
 * BANC DE LA TEINTE D'APERÇU À LA CAPTURE — « un export qui sort en BLEU ».
 *
 * Le défaut, tel que la passe de complétude l'a écrit (docs/gate-manuel-
 * constats.md, défaut ②) : `buildPreviewHost` posait `selectionTint(s.color)`
 * INCONDITIONNELLEMENT, là où `tintSelected` lit `selFill`. Comme
 * `teinteSelectionCapture(false)` retire la teinte en éteignant `selFill` puis
 * en faisant RECONSTRUIRE les aperçus, la reconstruction les re-teignait — et
 * son garde sortait de toute façon trop tôt (`selected.size === 0`) sur le cas
 * le plus ordinaire, un lasso qui TRAVERSE sans rien enfermer.
 *
 * ─────────────────────────── L'ORACLE, et pourquoi celui-là ───────────────────
 *
 * Il ne peut pas être « la sonde dit que la teinte est retirée » : c'est le
 * RENDU qui compte, et une sonde qui répondrait juste pendant que l'image sort
 * bleue serait la classe de défaut que ce projet appelle « sonde complice »
 * (leçon n°95 — quatre bancs ont validé un aperçu faux de 40 %).
 *
 * On compte donc des PIXELS, et par les deux vraies portes :
 *  - l'IMAGE, par `__encre.exportPixel` sur la dernière capture — le même
 *    chemin que le bouton d'export (`__encre.exporter` appelle `capturer`) ;
 *  - l'ÉCRAN, par `__encre.pick` — `renderer.extract` sur le stage composité.
 *
 * Les deux couleurs de référence sont DÉRIVÉES DU DOCUMENT, jamais recopiées :
 * `s.color` pour l'encre, et `s.selTint` d'un trait réellement sélectionné pour
 * la teinte — c'est-à-dire la sortie de `selectionTint` de PRODUCTION. Recopier
 * la formule ici aurait fait un banc qui reste vert le jour où elle change.
 * Un pixel est « de l'encre » s'il s'écarte du PAPIER (mesuré dans un coin) de
 * plus de `ECART_PAPIER` sur un canal. Il est « teinté » s'il porte le BIAIS
 * BLEU de la teinte : `bleu − rouge` au-delà de `PART_BIAIS` du chemin qui
 * sépare l'encre de sa teinte. Ce critère-là et pas « le plus proche des deux »
 * — MESURÉ : un pixel d'anticrénelage entre encre sombre et papier clair sort
 * gris moyen (187, 186, 182), et le gris moyen est PLUS PROCHE d'un bleu moyen
 * que d'un noir. Le premier oracle comptait donc 13 bords de trait comme de la
 * teinte. Le biais bleu, lui, vaut −5 sur ce gris, +102 sur la teinte pleine et
 * +48 sur un demi-mélange teinte/papier : il sépare la CHROMA, qui est ce que la
 * teinte ajoute, et pas la clarté, que l'anticrénelage fait varier tout seul.
 * Son POUVOIR DE DISCRIMINATION est exigé au cas 0 : si la teinte du jour ne se
 * distinguait plus de l'encre par ce biais, le banc doit le DIRE, pas passer.
 *
 * Une ENCRE peut être bleue elle-même — le semis `?seed=1` en pose une
 * (`#2662d9`), et le cadre `tout` la fait entrer dans l'image. Un pixel qui
 * tombe sur une COULEUR DU DOCUMENT (`strokes[].color`, à `ECART_ENCRE` près)
 * n'est donc jamais compté comme teinté : la teinte de sélection n'est aucune
 * des couleurs du document, c'est une fonction d'elles. Sans ce retrait, le cas
 * 5 rendrait 10 « pixels teintés » qui sont du trait bleu du semis, et le banc
 * accuserait le code d'un défaut qui est le sien.
 *
 * ─────────────────────────── Les unités (classe n°1) ──────────────────────────
 *
 * Caméra au repos (zoom 1, angle 0) et `cadre: 'vue'` à la résolution 1 : px de
 * viewport = px écran = px de dessin = px d'IMAGE. Le facteur `k = w image /
 * camera.viewW` est quand même mesuré et exigé à 1 — s'il dérivait, les
 * coordonnées de balayage cesseraient d'être celles des gestes.
 *
 * ─────────────────────────── Le cadre `tout` (cas 5) ────────────────────────
 *
 * Il ne redresse pas seulement l'angle : il REFAIT LE ZOOM. Un aperçu qui ne
 * serait plus tessellable au zoom d'arrivée ferait GARDER l'ancien hôte par
 * `retessPreview` (« on GARDE l'aperçu en place »), donc l'ANCIENNE couleur —
 * un second mécanisme, qui n'a rien à voir avec `selFill`. Le cas 5 le joue
 * pour qu'il soit mesuré et non supposé.
 */

import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { recharger, choisirOutil, reglerTaille, reglerOpacite, etat, obstacle, contour } from './pilote.mjs'

/* ─────────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────────── */

/** Taille de brosse demandée au curseur réel (Surligneur : course jusqu'à 40). */
const TAILLE = 40
/** Opacité demandée : 1, pour que le pixel rendu SOIT la couleur, sans mélange
 * avec le papier — l'oracle compare des couleurs, pas des transparences. */
const OPACITE = 1

/** Le trait TRAVERSÉ : horizontal, y = 480, x de 500 à 900. */
const TRAIT = [500, 480, 900, 480]
/** Le trait ENFERMÉ (cas 2 seulement) : court, entièrement dans le lasso. */
const TRAIT_DEDANS = [760, 300, 860, 300]

/**
 * LE LASSO DE REDA : il TRAVERSE le trait (arête verticale x = 700) et
 * n'enferme rien — `selected.size === 0`, `pendingSplits.size === 1`. C'est le
 * cas que le garde de `teinteSelectionCapture` laissait passer.
 */
const TRAVERSE = [[700, 400], [1000, 400], [1000, 560], [700, 560], [700, 400]]
/** Le lasso du cas 2 : même traversée, plus haut, il ENFERME `TRAIT_DEDANS`. */
const TRAVERSE_ET_ENFERME = [[700, 260], [1000, 260], [1000, 560], [700, 560], [700, 260]]

/**
 * LA BANDE DE SONDAGE À L'ÉCRAN — la médiane du tronçon PRIS, et rien d'autre.
 *
 * y = 480 exactement : la frontière de sélection (les fourmis) longe la bbox du
 * tronçon, soit y ≈ 460 et 500, et ses deux montants verticaux tombent en
 * x ≈ 700 et 900. On reste à 30 px de tous les quatre — un pixel de frontière
 * est BLEU lui aussi, et le compter ferait passer la prémisse « l'écran est
 * teinté » même sur un aperçu qui ne le serait plus (prémisse complaisante).
 */
const MEDIANE = { y: 480, x0: 730, x1: 870, pas: 4 }

/** Balayage de l'IMAGE : tout le cadre, au pas de 3 px. « Aucun pixel ne porte
 * la teinte » se prouve sur l'image ENTIÈRE, pas sur la bande où on l'attend. */
const PAS_IMAGE = 3
/** Écart au papier, par canal, au-delà duquel un pixel est de l'encre. */
const ECART_PAPIER = 24
/** Part du biais bleu encre→teinte à partir de laquelle un pixel est « teinté ».
 * 0,4 : au-dessus du demi-mélange teinte/paper serait aveugle aux bords, en
 * dessous de 0,25 le bruit de l'anticrénelage rentrerait. */
const PART_BIAIS = 0.4
/** Écart, par canal, en deçà duquel un pixel EST une couleur d'encre du
 * document — donc jamais une teinte, quel que soit son biais bleu. */
const ECART_ENCRE = 24
/** Pouvoir de discrimination MINIMAL de l'oracle : sous ce biais, l'encre et sa
 * teinte ne se séparent plus, et le banc ne peut plus rien affirmer. */
const POUVOIR_MIN = 30

/* ─────────────────────────────── outillage ─────────────────────────────── */

const SORTIES = new URL('./sorties/', import.meta.url)

/** Capture d'écran, UNIQUEMENT quand un cas tombe. */
async function capture(page, nom) {
  const dossier = fileURLToPath(SORTIES)
  mkdirSync(dossier, { recursive: true })
  const chemin = `${dossier}${nom}.png`
  await page.screenshot({ path: chemin })
  return chemin
}

/** Garde de prémisse : rend `null` si tout concorde, sinon la divergence. */
function ecart(vu, attendu) {
  for (const [k, v] of Object.entries(attendu)) {
    if (vu[k] !== v) return `${k} = ${JSON.stringify(vu[k])} au lieu de ${JSON.stringify(v)}`
  }
  return null
}

async function tracer(page, cdp, [x0, y0, x1, y1]) {
  const pts = segment(x0, y0, x1, y1, 40, 0.5)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
}

async function tracerLasso(page, cdp, sommets) {
  const pts = contour(sommets)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
}

/**
 * FERME LE POPOVER DES RÉGLAGES DE SÉLECTION — INSTRUMENT, PAS LE BOUTON.
 *
 * Un second `page.click('#btn-sel-reglages')` timeoute : `#sel-reglages` est
 * ancré à une distance FIXE du bas de l'écran (`bottom: 62px`), alors que la
 * barre qui porte le bouton, elle, GRANDIT vers le haut quand `#sel-actions`
 * apparaît à côté de `#sel-modes` sous une sélection vivante (`flex-wrap` sur
 * `#selection-bar`) — géométrie mesurée : bouton à 686-713 px, popover jusqu'à
 * 738 px, le bouton se retrouve SOUS le panneau qu'il a lui-même ouvert. Le
 * clic de Playwright, qui teste le point réel de l'écran, tombe alors sur
 * `.sel-rgl-note` et jamais sur le bouton — ni un second tap, ni `force:true`
 * (qui garde la même coordonnée) n'y changent rien : le point visé appartient
 * au popover, pas au bouton, quel que soit le mode de clic.
 *
 * ⚠️ Repéré hors du contrat du jour (chaîne d'Échap, T4/T12) : cette
 * superposition est indépendante de tout Échap, elle tient à `index.html`
 * (`#sel-reglages`, `#selection-bar`) — probablement PRÉEXISTANTE. Rien n'est
 * touché côté produit ici (hors périmètre de cette mission) ; seul le banc est
 * instrumenté pour ne plus en dépendre.
 *
 * `dispatchEvent` cible DIRECTEMENT l'ÉLÉMENT (pas une coordonnée d'écran) :
 * le `pointerdown` que le bouton écoute (`src/main.ts`) reçoit l'événement
 * qu'il attend sans passer par le test de recouvrement visuel. `checkVisibility`
 * reste l'oracle de fermeture (même motif que `popoverGomme` de
 * `banc-gomme-echelle.mjs`) : on tape jusqu'à l'état voulu plutôt que de
 * supposer qu'un coup suffit.
 */
async function fermerPopoverReglages(page) {
  const estOuvert = () =>
    page.evaluate(() => document.getElementById('sel-reglages')?.checkVisibility() ?? false)
  for (let i = 0; i < 3 && (await estOuvert()); i++) {
    await page.dispatchEvent('#btn-sel-reglages', 'pointerdown', {
      bubbles: true, cancelable: true, button: 0, pointerId: 1, isPrimary: true,
    })
    await page.waitForTimeout(150)
  }
  if (await estOuvert()) throw new Error('le popover des réglages de sélection refuse de se fermer')
}

/**
 * L'ÉTALONNAGE — la teinte de PRODUCTION, prise sur un trait réellement
 * sélectionné, puis la sélection rendue (Échap). Sans lui, le banc n'aurait
 * qu'une couleur devinée à comparer.
 */
async function etalonner(page, cdp) {
  // `planter` pose le trait ET laisse l'outil de sélection armé : tracer ici
  // sans lui ferait un LASSO là où on croit poser de l'encre.
  await planter(page, cdp, { traits: [[520, 300, 660, 300]] })
  await tracerLasso(page, cdp, [[470, 240], [710, 240], [710, 360], [470, 360], [470, 240]])
  const ref = await page.evaluate(() => {
    const s = window.__encre.strokes.filter((x) => !x.deleted && !x.erase).pop()
    return { color: s.color, selTint: s.selTint, selection: window.__encre.state().selection }
  })
  await page.keyboard.press('Escape')
  await frame(page, 2)
  return ref
}

/**
 * L'ORACLE DE COULEUR, dérivé des deux références de production.
 *
 * `biais(c) = bleu − rouge` : nul sur un gris, quel que soit sa clarté ; +102
 * sur la teinte mesurée, +2 sur l'encre. Le seuil est une PART du chemin entre
 * les deux, donc il suit la teinte du jour au lieu d'être un chiffre écrit ici.
 */
function oracleDe(ref) {
  const hex = (h) => {
    const v = parseInt(h.replace('#', ''), 16)
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
  }
  const biais = (c) => c[2] - c[0]
  const encre = biais(hex(ref.color))
  const pouvoir = biais(hex(ref.selTint)) - encre
  return { encre, pouvoir, seuil: encre + PART_BIAIS * pouvoir, ecartEncre: ECART_ENCRE }
}

/**
 * PLANTE LE DÉCOR : document neuf, Surligneur 40 px opaque, traits témoins,
 * outil de sélection armé. Rend l'état de départ, que le cas vérifie.
 */
async function planter(page, cdp, { traits = [TRAIT] } = {}) {
  await recharger(page)
  await choisirOutil(page, 'surligneur')
  const taille = await reglerTaille(page, TAILLE)
  const opacite = await reglerOpacite(page, OPACITE)
  for (const t of traits) await tracer(page, cdp, t)
  await choisirOutil(page, 'selection')
  return { ...(await etat(page)), tailleReglee: taille, opaciteReglee: opacite }
}

/* ─────────────────────────── les deux mesures de pixels ─────────────────────── */

/**
 * L'IMAGE : un export réel (`telecharger: false`), puis balayage complet.
 * Rend le compte de pixels d'encre et, parmi eux, de pixels TEINTÉS.
 */
async function pixelsExport(page, oracle, cadre = 'vue') {
  return page.evaluate(
    async ([o, pas, ecartPapier, cadreDemande]) => {
      const E = window.__encre
      const bilan = await E.exporter({ cadre: cadreDemande, telecharger: false })
      if (!bilan.ok) return { erreur: `export refusé : ${bilan.refus}` }
      const t = E.exportTaille()
      if (t === null) return { erreur: 'aucune image capturée' }
      const fond = E.exportPixel(4, 4)
      if (fond === null) return { erreur: 'pixel de fond illisible' }
      const dist = (p, c) => Math.max(Math.abs(p[0] - c[0]), Math.abs(p[1] - c[1]), Math.abs(p[2] - c[2]))
      // Les couleurs RÉELLEMENT posées dans le document (leçon n°48 : la vérité
      // est dans `strokes[]`, pas dans une constante de palette).
      const vues = new Set()
      for (const st of E.strokes) if (!st.deleted && !st.erase) vues.add(st.color)
      const encresDoc = [...vues].map((h) => {
        const v = parseInt(h.replace('#', ''), 16)
        return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      })
      let encres = 0
      let teintes = 0
      let lus = 0
      let exemple = null
      for (let y = 0; y < t.h; y += pas) {
        for (let x = 0; x < t.w; x += pas) {
          const p = E.exportPixel(x, y)
          if (p === null) continue
          lus++
          if (dist(p, fond) <= ecartPapier) continue
          encres++
          if (p[2] - p[0] > o.seuil && !encresDoc.some((c) => dist(p, c) <= o.ecartEncre)) {
            teintes++
            if (exemple === null) exemple = { x, y, rgba: p, biais: p[2] - p[0] }
          }
        }
      }
      return { lus, encres, teintes, exemple, fond, w: t.w, h: t.h, k: +(t.w / E.camera.viewW).toFixed(3) }
    },
    [oracle, PAS_IMAGE, ECART_PAPIER, cadre],
  )
}

/**
 * L'ÉCRAN : `pick` sur la médiane du tronçon pris. Une lecture par point (elle
 * re-rend le stage), donc un échantillon COURT et choisi — c'est une prémisse
 * et une contre-preuve, pas un balayage.
 */
async function pixelsEcran(page, oracle) {
  return page.evaluate(
    ([o, bande, ecartPapier]) => {
      const E = window.__encre
      const fond = E.pick(4, 4)
      const dist = (p, c) => Math.max(Math.abs(p[0] - c[0]), Math.abs(p[1] - c[1]), Math.abs(p[2] - c[2]))
      // Les couleurs RÉELLEMENT posées dans le document (leçon n°48 : la vérité
      // est dans `strokes[]`, pas dans une constante de palette).
      const vues = new Set()
      for (const st of E.strokes) if (!st.deleted && !st.erase) vues.add(st.color)
      const encresDoc = [...vues].map((h) => {
        const v = parseInt(h.replace('#', ''), 16)
        return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      })
      let encres = 0
      let teintes = 0
      let lus = 0
      for (let x = bande.x0; x <= bande.x1; x += bande.pas) {
        const p = E.pick(x, bande.y)
        lus++
        if (dist(p, fond) <= ecartPapier) continue
        encres++
        if (p[2] - p[0] > o.seuil && !encresDoc.some((c) => dist(p, c) <= o.ecartEncre)) teintes++
      }
      return { lus, encres, teintes, fond }
    },
    [oracle, MEDIANE, ECART_PAPIER],
  )
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC EXPORT/TEINTE — la teinte d’aperçu ne doit pas entrer dans l’image', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
  const tombe = async (nom) => `capture : ${await capture(page, nom)}`

  try {
    /* ── 0. ÉTALONNAGE : encre et teinte, prises sur le DOCUMENT ── */
    const ref = await etalonner(page, cdp)
    const refOk = typeof ref.color === 'string' && typeof ref.selTint === 'string' && ref.selection >= 1
    const oracle = refOk ? oracleDe(ref) : null
    j.cas('0 · étalonnage des deux couleurs et pouvoir de l’oracle',
      `un trait sélectionné porte color et selTint, biais bleu ≥ ${POUVOIR_MIN}`,
      { color: ref.color, selTint: ref.selTint, selection: ref.selection,
        pouvoir: oracle?.pouvoir ?? null, seuilBiais: oracle === null ? null : +oracle.seuil.toFixed(1) },
      refOk && oracle.pouvoir >= POUVOIR_MIN)
    if (!refOk || oracle.pouvoir < POUVOIR_MIN) {
      j.note('sans référence de teinte, aucune mesure de pixel ne veut dire quoi que ce soit')
      j.note(await tombe('teinte-0-etalonnage'))
      return
    }

    /* ── 1. LE CAS DE REDA : lasso qui TRAVERSE sans rien enfermer ── */
    let ecran1 = null
    {
      const dep = await planter(page, cdp)
      const mauvais = ecart(dep, { outilModele: 'lasso', taille: TAILLE, enAttente: 0, selection: 0 })
      if (mauvais !== null) {
        j.cas('1 · export après lasso traversant', 'aucun pixel teinté', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await tracerLasso(page, cdp, TRAVERSE)
        const arme = await etat(page)
        ecran1 = await pixelsEcran(page, oracle)
        // PRÉMISSE, en deux moitiés : l'aperçu est ARMÉ sur `pendingSplits` (et
        // non sur `selected`, qu'il ne touche pas), et il est VRAIMENT teinté à
        // l'écran. Sans la seconde, un export sans bleu ne prouverait rien.
        const premisse = arme.enAttente >= 1 && arme.selection === 0 && ecran1.teintes > 0
        if (!premisse) {
          j.cas('1 · export après lasso traversant', 'aucun pixel teinté dans l’image',
            `PRÉMISSE FAUSSE — enAttente ${arme.enAttente}, selection ${arme.selection}, écran teinté ${ecran1.teintes}/${ecran1.lus}`, false)
          j.note(await tombe('teinte-1-premisse'))
        } else {
          const img = await pixelsExport(page, oracle)
          const apres = await etat(page)
          const ok = img.erreur === undefined && img.teintes === 0 && img.encres > 0 && img.k === 1
            && apres.enAttente === arme.enAttente
          j.cas('1 · export après lasso traversant (selection 0, aperçu armé)',
            'teintes = 0, encres > 0, aperçu toujours armé après',
            { teintes: img.teintes, encres: img.encres, lus: img.lus, exemple: img.exemple,
              image: `${img.w}×${img.h}`, k: img.k, enAttenteApres: apres.enAttente, erreur: img.erreur }, ok)
          if (!ok) j.note(await tombe('teinte-1-traverse'))
        }
      }
    }

    /* ── CP1 · L'ÉCRAN, LUI, DOIT ÊTRE TEINTÉ (contre-preuve du correctif) ──
     * Si ce cas PASSAIT, le correctif aurait éteint la teinte partout : l'export
     * serait « propre » au prix de l'indication de sélection. Il DOIT tomber. */
    j.cas('CP1 · « l’écran n’est pas teinté sous un aperçu armé »',
      'aucun pixel teinté sur la médiane du tronçon pris',
      { teintes: ecran1?.teintes ?? 'non mesuré', sur: ecran1?.lus ?? 0, encre: ecran1?.encres ?? 0 },
      ecran1 !== null && ecran1.teintes === 0, { contrePreuve: true })

    /* ── 2. Lasso qui ENFERME un trait ET en TRAVERSE un autre ── */
    {
      const dep = await planter(page, cdp, { traits: [TRAIT, TRAIT_DEDANS] })
      const mauvais = ecart(dep, { outilModele: 'lasso', taille: TAILLE, enAttente: 0, selection: 0 })
      if (mauvais !== null) {
        j.cas('2 · export après lasso enfermant + traversant', 'aucun pixel teinté', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await tracerLasso(page, cdp, TRAVERSE_ET_ENFERME)
        const arme = await etat(page)
        const ecran = await pixelsEcran(page, oracle)
        const premisse = arme.enAttente >= 1 && arme.selection >= 1 && ecran.teintes > 0
        if (!premisse) {
          j.cas('2 · export après lasso enfermant + traversant', 'aucun pixel teinté dans l’image',
            `PRÉMISSE FAUSSE — enAttente ${arme.enAttente}, selection ${arme.selection}, écran teinté ${ecran.teintes}/${ecran.lus}`, false)
          j.note(await tombe('teinte-2-premisse'))
        } else {
          const img = await pixelsExport(page, oracle)
          const ok = img.erreur === undefined && img.teintes === 0 && img.encres > 0
          j.cas('2 · export après lasso enfermant + traversant (selection ≥ 1, aperçu armé)',
            'teintes = 0, encres > 0',
            { selection: arme.selection, enAttente: arme.enAttente, teintes: img.teintes,
              encres: img.encres, exemple: img.exemple, erreur: img.erreur }, ok)
          if (!ok) j.note(await tombe('teinte-2-enferme'))
        }
      }
    }

    /* ── 3. LA MOITIÉ QUE REDA VOIT SANS EXPORTER : « Remplissage » décoché ──
     * Le même état (`selFill`), par le VRAI contrôle. L'aperçu doit perdre sa
     * teinte à l'écran — c'est l'effet de bord que le défaut ② décrivait. */
    {
      const dep = await planter(page, cdp)
      const mauvais = ecart(dep, { outilModele: 'lasso', enAttente: 0, selection: 0 })
      if (mauvais !== null) {
        j.cas('3 · « Remplissage » décoché', 'écran non teinté', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await tracerLasso(page, cdp, TRAVERSE)
        const avant = await pixelsEcran(page, oracle)
        // Le popover des réglages, par son bouton — jamais `selFill` à la main.
        await page.click('#btn-sel-reglages')
        await page.waitForTimeout(120)
        const boite = await page.$('#sel-rgl-fill')
        if (boite === null || avant.teintes === 0) {
          j.cas('3 · « Remplissage » décoché', 'écran non teinté',
            `PRÉMISSE FAUSSE — case ${boite === null ? 'introuvable' : 'là'}, écran teinté avant ${avant.teintes}/${avant.lus}`, false)
          j.note(await tombe('teinte-3-premisse'))
        } else {
          await page.click('#sel-rgl-fill')
          await page.waitForTimeout(120)
          await frame(page, 4)
          const coche = await page.evaluate(() => document.getElementById('sel-rgl-fill').checked)
          const apres = await pixelsEcran(page, oracle)
          // RANGEMENT, et il n'est pas cosmétique (leçon n°102) : le réglage
          // est PERSISTÉ (`sauverReglagesSel`) et le contexte du navigateur
          // survit aux `recharger` — laissé décoché, il éteindrait la teinte de
          // tous les cas suivants, dont la prémisse du cas 5. On le remet, et on
          // MESURE que la teinte revient : la symétrie fait partie du cas.
          await page.click('#sel-rgl-fill')
          await page.waitForTimeout(120)
          await frame(page, 4)
          const recoche = await page.evaluate(() => document.getElementById('sel-rgl-fill').checked)
          const revenu = await pixelsEcran(page, oracle)
          // RANGEMENT — clic ordinaire refusé ici (voir `fermerPopoverReglages`
          // : le panneau, sous une sélection vivante, recouvre son propre
          // bouton). L'instrument ferme par l'élément, la mesure ci-dessus est
          // déjà prise.
          await fermerPopoverReglages(page)
          const ok = coche === false && apres.teintes === 0 && apres.encres > 0
            && recoche === true && revenu.teintes > 0
          j.cas('3 · « Remplissage » décoché → l’aperçu perd sa teinte À L’ÉCRAN (et la retrouve recoché)',
            'décoché : teintes = 0, encre toujours là ; recoché : teintes > 0',
            { coche, avant: `${avant.teintes}/${avant.lus} teintés`, apres: `${apres.teintes}/${apres.lus} teintés`,
              encreApres: apres.encres, recoche, revenu: `${revenu.teintes}/${revenu.lus} teintés` }, ok)
          if (!ok) j.note(await tombe('teinte-3-remplissage'))
        }
      }
    }

    /* ── 4. NEUTRE : sans aucun aperçu ni sélection, l'export reste inchangé ──
     * La garde du non-écrit : le correctif ne doit pas avoir touché l'export
     * ordinaire, celui que Reda prend cent fois pour une fois avec un aperçu. */
    {
      await planter(page, cdp)
      const av = await etat(page)
      const img = await pixelsExport(page, oracle)
      const ok = img.erreur === undefined && img.teintes === 0 && img.encres > 0
        && av.enAttente === 0 && av.selection === 0
      j.cas('4 · export ordinaire (ni sélection ni aperçu)', 'teintes = 0, encres > 0',
        { selection: av.selection, enAttente: av.enAttente, teintes: img.teintes, encres: img.encres, erreur: img.erreur }, ok)
      if (!ok) j.note(await tombe('teinte-4-ordinaire'))
    }

    /* ── 5. LE CADRE `tout` : même exigence, au zoom d'arrivée ──
     * Il refait la pose (angle 0, `fitTo`) : la reconstruction des aperçus s'y
     * fait à un AUTRE zoom que celui du relâché. Le semis y entre avec son trait
     * bleu — c'est lui que le retrait des couleurs du document écarte. */
    {
      const dep = await planter(page, cdp)
      const mauvais = ecart(dep, { outilModele: 'lasso', enAttente: 0, selection: 0 })
      if (mauvais !== null) {
        j.cas('5 · export « tout » après lasso traversant', 'aucun pixel teinté', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await tracerLasso(page, cdp, TRAVERSE)
        const arme = await etat(page)
        const ecran = await pixelsEcran(page, oracle)
        if (!(arme.enAttente >= 1 && ecran.teintes > 0)) {
          j.cas('5 · export « tout » après lasso traversant', 'aucun pixel teinté dans l’image',
            `PRÉMISSE FAUSSE — enAttente ${arme.enAttente}, écran teinté ${ecran.teintes}/${ecran.lus}`, false)
          j.note(await tombe('teinte-5-premisse'))
        } else {
          const img = await pixelsExport(page, oracle, 'tout')
          const ok = img.erreur === undefined && img.teintes === 0 && img.encres > 0
          j.cas('5 · export « tout » (zoom refait) après lasso traversant',
            'teintes = 0, encres > 0',
            { teintes: img.teintes, encres: img.encres, image: `${img.w}×${img.h}`,
              exemple: img.exemple, erreur: img.erreur }, ok)
          if (!ok) j.note(await tombe('teinte-5-tout'))
        }
      }
    }

    j.cas('erreurs de page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
