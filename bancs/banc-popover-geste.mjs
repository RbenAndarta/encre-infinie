/**
 * BANC POPOVER & GESTE — « un panneau ouvert ne se dessine pas dessous »
 * (constat n°32 de Reda, `docs/gate-manuel-constats.md` L2300).
 *
 * Cible Procreate, et c'est elle que ce banc assère : le PREMIER geste sur le
 * canvas FERME le popover, et ce geste NE DESSINE PAS — même contrat que la
 * paume de la vague 4, où le contact qui ferme ne coûte pas de trait. La
 * fermeture EST l'indicateur (règle UX de Reda : jamais d'état sans sortie) ;
 * aucun toast n'est attendu ici.
 *
 * L'EXCEPTION EST NOMMÉE, pas subie : un popover DÉTACHÉ (`popoverFlottant`,
 * tools.ts ~818) est un COMPAGNON — il reste sous la main pendant qu'on
 * dessine, sinon le détachement n'aurait aucun sens. Aujourd'hui un seul
 * panneau sait flotter, le sélecteur de couleur (`palette.ts`, bouton `⇱`), et
 * le cas 5 le joue par ce vrai bouton.
 *
 * ─────────────────────────── CE QUI EST MESURÉ ───────────────────────────
 *
 * « Ne dessine pas » se prouve sur le DOCUMENT (`strokes[]` moins les effacés,
 * leçon n°48), jamais sur un pixel ni un mesh. « N'arme rien » se prouve
 * PENDANT le geste, pointe encore posée (`sansRelache`), sur l'OVERLAY DEBUG
 * (touche `d`) — l'instrument que Reda a sous les yeux, pas une sonde écrite
 * pour le banc : la ligne `geste` doit dire « aucun » et `pts trait` valoir 0.
 * Le relâché qui suit est alors inerte par construction, et le compte de traits
 * après relâché le confirme.
 *
 *   ENCRE_URL=http://localhost:5174 npm run banc:popover
 */

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirOutil, detacherCouleurs, etat, obstacle, reglerTaille } from './pilote.mjs'

const W = 1280, H = 800
const QUERY = process.env.BANC_QUERY ?? '?seed=1'

/**
 * Attente avant toute lecture de l'overlay : `DebugOverlay.frame` sort sur
 * `now - lastRender < 200`, en deçà on relirait l'état PRÉCÉDENT (leçon n°46).
 * Même grandeur que `banc-gestes-interrompus.mjs`, à qui elle est empruntée.
 */
const OVERLAY_MS = 240

/**
 * TROIS ZONES CANDIDATES, et une seule sera jouée : un popover ouvert COUVRE le
 * canvas, et la zone libre n'est pas la même sous la bibliothèque de brosses,
 * sous le sélecteur de couleur ou sous le panneau Calques. La garde d'obstacle
 * choisit, elle ne devine pas (leçon n°95 — un geste avalé par un panneau
 * mesurerait l'absence d'un trait qu'on croit avoir tracé).
 */
const ZONES = [
  [420, 620, 760, 640],
  [700, 560, 1000, 600],
  [300, 300, 620, 320],
]

/** La première zone RÉELLEMENT libre, échantillonnée en vrai geste. */
async function zoneLibre(page) {
  for (const [x0, y0, x1, y1] of ZONES) {
    const pts = segment(x0, y0, x1, y1, 24, 0.7)
    if ((await obstacle(page, pts)) === null) return pts
  }
  throw new Error('aucune zone de canvas libre sous le panneau ouvert')
}

/** Le popover porte-t-il la classe `ouvert` ? (la seule source de vérité — c'est
 * elle que `togglePopover` écrit, et elle survit au détachement, qui ne change
 * que le PARENT du sous-arbre). */
const ouvert = (page, id) =>
  page.evaluate((k) => document.getElementById(k).classList.contains('ouvert'), id)

/** Ouvre un popover par son VRAI bouton, jusqu'à trois pressions : le bouton de
 * brosse SÉLECTIONNE d'abord l'outil et n'ouvre la bibliothèque qu'au second
 * tap (geste Procreate, tools.ts ~1235). */
async function ouvrirPopover(page, id, bouton) {
  for (let i = 0; i < 3 && !(await ouvert(page, id)); i++) {
    await page.click(bouton)
    await page.waitForTimeout(150)
  }
  return ouvert(page, id)
}

/** Referme par le même bouton, pour que le cas suivant reparte d'un écran nu. */
async function fermerPopover(page, id, bouton) {
  for (let i = 0; i < 3 && (await ouvert(page, id)); i++) {
    await page.click(bouton)
    await page.waitForTimeout(150)
  }
}

/** LA LECTURE DE L'INSTRUMENT : la ligne `geste` et le ruban vif, tels que
 * l'overlay debug les affiche à Reda. */
async function sonde(page) {
  await page.waitForTimeout(OVERLAY_MS)
  await frame(page, 3)
  const txt = await page.evaluate(() => document.getElementById('debug').textContent)
  const ligne = /geste\s+(.*)/.exec(txt)
  if (ligne === null) throw new Error(`overlay debug illisible : ${JSON.stringify(txt.slice(0, 120))}`)
  return { geste: ligne[1].trim(), ptsVifs: Number(/pts trait\s+(\d+)/.exec(txt)[1]) }
}

/**
 * UN CAS COMPLET pour un popover NON FLOTTANT : ouvrir, poser la pointe sans la
 * relâcher, lire l'instrument, relâcher, compter les traits.
 * Rend tout ce qui a été mesuré — l'appelant assère.
 */
async function gesteSousPopover(ctx, id, bouton) {
  const { page, cdp } = ctx
  const avant = (await etat(page)).traits
  const pts = await zoneLibre(page)
  await geste(cdp, pts, { type: 'pen', sansRelache: true })
  const pendant = await sonde(page)
  const encoreOuvert = await ouvert(page, id)
  const dernier = pts[pts.length - 1]
  await relacher(cdp, dernier[0], dernier[1])
  await frame(page, 4)
  const apres = (await etat(page)).traits
  return { popoverEncoreOuvert: encoreOuvert, geste: pendant.geste, ptsVifs: pendant.ptsVifs, traitPose: apres - avant }
}

await jouer('BANC POPOVER & GESTE — le premier geste ferme le panneau et ne dessine pas (n°32)', async (j) => {
  const s = await ouvrir({ query: QUERY, w: W, h: H })
  const { page, cdp, erreurs, fermer } = s
  /** Gardée pour la contre-preuve n°1 : le décor du cas 2 MOINS le popover. */
  let sansPopover = null
  /** Gardée pour la contre-preuve n°2 : la même attente, sans le moindre geste. */
  let sansGeste = null

  try {
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 20)
    await page.keyboard.press('d')
    await page.waitForTimeout(150)
    const instrument = await page.evaluate(
      () => getComputedStyle(document.getElementById('debug')).display !== 'none',
    )
    j.cas('prémisse · l’overlay debug est ouvert (c’est l’instrument du banc)',
      'affiché', instrument, instrument)

    /* ── 1. NEUTRE : aucun popover ouvert, le geste DESSINE ── */
    {
      const nu = await page.evaluate(() =>
        ['brosses', 'palette', 'calques'].filter((k) => document.getElementById(k).classList.contains('ouvert')))
      const avant = (await etat(page)).traits
      const pts = await zoneLibre(page)
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 4)
      const apres = (await etat(page)).traits
      sansPopover = { ouverts: nu, traitPose: apres - avant }
      j.cas('1 · aucun popover ouvert : le geste pose UN trait (garde de prémisse)',
        'trait +1', sansPopover, nu.length === 0 && apres - avant === 1)
    }

    /* ── 2. BROSSES ouvert : le geste ferme, ne dessine pas, n'arme rien ── */
    {
      const ok = await ouvrirPopover(page, 'brosses', '#btn-brosse')
      j.cas('2 · prémisse · la bibliothèque de brosses est ouverte', true, ok, ok)
      const m = await gesteSousPopover(s, 'brosses', '#btn-brosse')
      j.cas('2 · brosses : le geste FERME le popover, ne pose aucun trait, n’arme aucun geste',
        'popover fermé · trait +0 · geste « aucun » · pts trait 0', m,
        !m.popoverEncoreOuvert && m.traitPose === 0 && m.geste.startsWith('aucun') && m.ptsVifs === 0)
      await fermerPopover(page, 'brosses', '#btn-brosse')
    }

    /* ── 3. SECOND GESTE après la fermeture : le dessin est rendu ── */
    {
      const avant = (await etat(page)).traits
      const pts = await zoneLibre(page)
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 4)
      const apres = (await etat(page)).traits
      const encore = await ouvert(page, 'brosses')
      j.cas('3 · le geste SUIVANT dessine normalement (la consommation ne dure qu’un geste)',
        'trait +1, popover toujours fermé', { traitPose: apres - avant, popoverEncoreOuvert: encore },
        apres - avant === 1 && !encore)
    }

    /* ── 4. COULEUR (dock) ouvert : même règle ── */
    {
      const ok = await ouvrirPopover(page, 'palette', '#btn-couleur')
      j.cas('4 · prémisse · le panneau Couleur est ouvert (ancré à la barre)', true, ok, ok)
      const m = await gesteSousPopover(s, 'palette', '#btn-couleur')
      j.cas('4 · couleur : le geste FERME le popover, ne pose aucun trait, n’arme aucun geste',
        'popover fermé · trait +0 · geste « aucun » · pts trait 0', m,
        !m.popoverEncoreOuvert && m.traitPose === 0 && m.geste.startsWith('aucun') && m.ptsVifs === 0)
      await fermerPopover(page, 'palette', '#btn-couleur')
    }

    /* ── 5. CALQUES ouvert : non flottant aujourd'hui, donc même règle ── */
    {
      const ok = await ouvrirPopover(page, 'calques', '#btn-calques')
      j.cas('5 · prémisse · le panneau Calques est ouvert', true, ok, ok)
      const m = await gesteSousPopover(s, 'calques', '#btn-calques')
      j.cas('5 · calques (ancré, donc NON flottant) : le geste ferme et ne dessine pas',
        'popover fermé · trait +0 · geste « aucun »', m,
        !m.popoverEncoreOuvert && m.traitPose === 0 && m.geste.startsWith('aucun'))
      await fermerPopover(page, 'calques', '#btn-calques')
    }

    /* ── 6. COULEUR DÉTACHÉE (flottante) : elle RESTE, et le geste dessine ── */
    {
      const ok = await ouvrirPopover(page, 'palette', '#btn-couleur')
      await detacherCouleurs(page)
      await page.waitForTimeout(200)
      const flotte = await page.evaluate(() =>
        document.getElementById('palette').classList.contains('detache')
        && getComputedStyle(document.getElementById('couleur-fenetre')).display !== 'none')
      j.cas('6 · prémisse · le panneau Couleur est OUVERT et DÉTACHÉ (⇱ ou poignée)',
        'ouvert + fenêtre visible', { ok, flotte }, ok && flotte)
      const avant = (await etat(page)).traits
      const pts = await zoneLibre(page)
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 4)
      const apres = (await etat(page)).traits
      const encore = await ouvert(page, 'palette')
      j.cas('6 · compagnon DÉTACHÉ : il reste ouvert ET le geste dessine (contrat du flottant)',
        'popover ouvert · trait +1', { popoverEncoreOuvert: encore, traitPose: apres - avant },
        encore && apres - avant === 1)
      // Rattaché : le cas suivant repart d'un écran nu, et l'état ne fuit pas.
      await page.click('#couleur-fenetre .cf-barre button')
      await page.waitForTimeout(200)
      await fermerPopover(page, 'palette', '#btn-couleur')
    }

    /* ── CONTRE-PREUVE n°1 : le geste des cas 2/4/5 dessine-t-il vraiment ? ── */
    /**
     * Le décor EXACT des cas 2, 4 et 5 MOINS le popover (leçon n°104). Si elle
     * passait — « ce geste ne pose rien » vrai sans popover —, les trois cas
     * seraient verts sur un geste qui n'allait de toute façon nulle part :
     * zone masquée, pointeur avalé, outil qui ne dessine pas.
     */
    j.cas('CP1 · « sans aucun popover ouvert, ce même geste ne pose aucun trait »',
      'trait +0 sans popover', sansPopover === null ? 'non mesuré' : sansPopover,
      sansPopover !== null && sansPopover.traitPose === 0,
      { contrePreuve: true })

    /* ── CONTRE-PREUVE n°2 : est-ce le GESTE qui ferme, ou le temps ? ── */
    /**
     * Le même popover, la même attente (overlay compris), et AUCUN geste. Si
     * elle passait, les cas 2/4/5 mesureraient une fermeture spontanée — un
     * minuteur, un blur, un rechargement — et non l'effet du posé.
     */
    {
      const ok = await ouvrirPopover(page, 'brosses', '#btn-brosse')
      await page.waitForTimeout(OVERLAY_MS)
      await frame(page, 4)
      sansGeste = { ouvertAvant: ok, ouvertApres: await ouvert(page, 'brosses') }
      await fermerPopover(page, 'brosses', '#btn-brosse')
    }
    j.cas('CP2 · « le popover se referme tout seul, sans qu’aucune pointe ne soit posée »',
      'popover fermé après la même attente, sans geste', sansGeste ?? 'non mesuré',
      sansGeste !== null && sansGeste.ouvertAvant && !sansGeste.ouvertApres,
      { contrePreuve: true })

    /* ── 7. aucune exception de page sur toute la campagne ── */
    j.cas('7 · aucune exception de page', '0 exception',
      { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
