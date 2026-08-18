/**
 * BANC DE LA TRANCHE T3 — LA COUPE TRANSVERSE.
 *
 * Le constat fondateur de Reda : son lasso traversait un trait épais EN
 * DIAGONALE et la coupe sortait PERPENDICULAIRE, parce que tout le découpage
 * classait les points de la ligne MÉDIANE. T3 fait entrer la LARGEUR dans le
 * calcul. Ce banc prouve les deux moitiés de la promesse :
 *
 *  - ce que la tranche AJOUTE  — cas 1 (l'angle) et 2 (la demi-largeur) ;
 *  - ce que la tranche NE CHANGE PAS — cas 3 (coupe franche), 4 (Thickness
 *    Lock), 5 (garde n < 2), 6 (booléens), 7 (rejeu idempotent).
 *
 * ⚠️ CE QUE `decoupeEnAttente()` REND SUR UNE COUPE TRANSVERSE : `pris` vaut
 * `null` et `largeurs` porte `[{inside, largeur}]` en px de DESSIN. C'est
 * voulu — les rubans transverses coexistent au même `t`, un pourcentage de
 * tracé n'y a aucun sens (main.ts, sonde `decoupeEnAttente`).
 *
 * LA LARGEUR NOMINALE, et d'où elle vient (unités, classe n°1) : le Surligneur
 * est la seule brosse dont la course monte à 40 px ET dont les fuseaux sont
 * nuls (`BRUSHES.highlight`, tools.ts — taperStart/End = 0), donc son trait a
 * une épaisseur CONSTANTE. À pression 0,5, `tessellate.ts:754` donne
 * `r = size · (0,5 − thinning · (0,5 − 0,5)) = size / 2` quel que soit
 * `thinning` : rayon 20, largeur 40 px de dessin. La caméra est au repos
 * (zoom 1, angle 0), donc px de dessin = px écran = px de viewport : les
 * gestes ci-dessous sont écrits dans la même unité que les largeurs mesurées.
 *
 * ⚠️ LE PIÈGE DE LA SONDE EST FERMÉ — et c'était un piège de PRODUCTION, pas
 * seulement de banc. `largeur` valait le rayon MAXIMAL du ruban × 2, or
 * `rubansDepuisSections` donne le RAYON PLEIN à tout ruban qui touche un embout
 * rond d'origine (transverse.ts, « AUX BOUTS VRAIS À EMBOUT ROND ») : un ruban
 * atteignant un bout du trait annonçait donc la largeur NOMINALE, quelle que
 * soit la morsure — et `decoupeTransverseUtile`, qui lisait la même grandeur,
 * ne pouvait plus refuser personne. Sonde et garde lisent désormais
 * `largeurHorsEmbouts`, la même fonction, qui exclut ces deux points-là de la
 * MESURE sans toucher à la géométrie. Le cas 10 le mesure (le même lasso, selon
 * qu'il déborde le bout ou non, rend le même chiffre) et le cas 9 exerce le
 * refus. Le cas 2 continue de longer le MILIEU du trait : c'est lui qui tient le
 * chiffre de Reda, et il ne dépend d'aucun de ces deux correctifs.
 */

import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import {
  recharger,
  choisirOutil,
  reglerTaille,
  verrouEpaisseur,
  etat,
  obstacle,
  contour,
} from './pilote.mjs'

/* ─────────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────────── */

/** Taille de brosse demandée au curseur réel. */
const TAILLE = 40
/** Largeur du trait qui en découle, en px de dessin (cf. en-tête). */
const NOMINALE = 40
/**
 * Le trait témoin : horizontal, y = 480, de x = 500 à x = 900 — donc occupant
 * y ∈ [460, 500]. Cette bande-là et rien d'autre : la barre d'ACTIONS de
 * sélection naît sous le premier lasso et vient couvrir le canvas vers y ≥ 690,
 * ce qui avalerait les gestes suivants (attrapé par la garde `obstacle`).
 */
const TRAIT = [500, 480, 900, 480]
/**
 * BORNE ANNONCÉE DU CAS 2 : le lasso ne prend que la moitié BASSE de la
 * largeur (bande y ∈ [482, 560] contre un trait qui occupe y ∈ [460, 500]),
 * soit 18 des 40 px. On exige « nettement inférieur » à 60 % du nominal, et pas
 * nul — une morsure qui tomberait à zéro serait un autre bug, pas un succès.
 */
const DEMI_MAX = 0.6 * NOMINALE
const DEMI_MIN = 4
/** …et le ruban LAISSÉ, lui, touche les deux bouts : il doit rester au nominal. */
const RESTE_MIN = NOMINALE - 2

/** Le lasso DIAGONAL : son arête (600,400)→(760,560) coupe le trait à 45°. */
const DIAGONALE = [[600, 400], [760, 560], [1000, 560], [1000, 400], [600, 400]]
/** Le lasso PERPENDICULAIRE : arête verticale en x = 700, la coupe franche. */
const PERPENDICULAIRE = [[700, 400], [1000, 400], [1000, 560], [700, 560], [700, 400]]
/** L'OBLIQUE MIROIR : arête (760,400)→(600,560), l'autre sens de biais. Elle
 * sert au cas 4 — « quel que soit l'angle » ne se prouve pas sur un seul. */
const ANTIDIAGONALE = [[760, 400], [600, 560], [420, 560], [420, 400], [760, 400]]
/** Le lasso qui LONGE le milieu du trait en n'en prenant que la moitié basse. */
const DEMI = [[560, 482], [840, 482], [840, 560], [560, 560], [560, 482]]
/** Un lasso qui RATE tout : ni la médiane, ni la largeur, ni le disque d'embout. */
const A_COTE = [[520, 150], [760, 150], [760, 260], [520, 260], [520, 150]]
/**
 * LA MORSURE QUI N'EXISTE QU'AU POINT D'EMBOUT — le couple qui prouve le seuil.
 *
 * Le lasso longe le trait par en dessous et remonte juste avant son bout : il
 * en mord **3 px au dernier point baké** (x = 900, où le trait s'arrête) et
 * **0,75 px au précédent** (x = 890), rien avant. Une seule section franchit
 * donc `MORSURE_MIN_PX`, et c'est celle du point à qui `rubansDepuisSections`
 * donne le RAYON PLEIN pour ne pas amputer le disque de cap.
 *
 * MESURÉ, SANS le correctif : la coupe transverse est ACCEPTÉE et la sonde
 * annonce `pris: 40` — la largeur NOMINALE du trait, pas la morsure. AVEC :
 * refusée, `enAttente = 0`. C'est la branche de repli du garde, qui n'avait
 * jusque-là jamais été empruntée par personne.
 */
const EMBOUT_SEUL = [[888, 500], [896, 497], [1030, 497], [1030, 580], [888, 580], [888, 500]]
/**
 * LE MÊME LASSO QUE `DEMI`, mais DÉBORDANT le bout du trait (x jusqu'à 1030 au
 * lieu de 840) : la morsure est la même — 18 px des 40 — et le ruban pris
 * touche cette fois le point à rayon plein. La grandeur mesurée ne doit pas
 * bouger d'un chiffre pour autant.
 */
const DEMI_DEBORD = [[560, 482], [1030, 482], [1030, 560], [560, 560], [560, 482]]

/* ─────────────────────────────── outillage ─────────────────────────────── */

const SORTIES = new URL('./sorties/', import.meta.url)

/** Capture d'écran, UNIQUEMENT quand un cas tombe. Rend le chemin à afficher. */
async function capture(page, nom) {
  // `fileURLToPath` et non `.pathname` : le dépôt vit dans un chemin à ESPACES,
  // qu'une URL rend percent-encodés — le fichier serait écrit sous un nom que
  // personne ne retrouve.
  const dossier = fileURLToPath(SORTIES)
  mkdirSync(dossier, { recursive: true })
  const chemin = `${dossier}${nom}.png`
  await page.screenshot({ path: chemin })
  return chemin
}

/**
 * GARDE DE PRÉMISSE — un cas doit prouver qu'il part de l'état qu'il croit.
 *
 * Rend `null` si tout concorde, sinon la première divergence, en toutes
 * lettres. L'appelant en fait la MESURE du cas : une prémisse fausse ne rend
 * pas le cas « sauté », elle le rend ROUGE — un banc qui saute est un banc qui
 * ne dit rien.
 */
function ecart(vu, attendu) {
  for (const [k, v] of Object.entries(attendu)) {
    if (vu[k] !== v) return `${k} = ${JSON.stringify(vu[k])} au lieu de ${JSON.stringify(v)}`
  }
  return null
}

/** Le trait témoin, posé au pointeur, avec la garde « le canvas est bien libre ». */
async function tracer(page, cdp, [x0, y0, x1, y1], pression = 0.5) {
  const pts = segment(x0, y0, x1, y1, 40, pression)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts)
  await frame(page, 3)
}

/** Un lasso complet, tracé arête par arête, avec la même garde. */
async function tracerLasso(page, cdp, sommets, o = {}) {
  const pts = contour(sommets)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
  await geste(cdp, pts, o)
  await frame(page, 3)
}

const attente = (page) => page.evaluate(() => window.__encre.decoupeEnAttente())

/** Largeur maximale des rubans PRIS et LAISSÉS d'une découpe transverse. */
function largeurs(d) {
  const max = (dedans) =>
    (d.largeurs ?? []).filter((l) => l.inside === dedans).reduce((m, l) => Math.max(m, l.largeur), 0)
  return { pris: max(true), reste: max(false) }
}

/**
 * PLANTE LE DÉCOR : document neuf, Surligneur à 40 px, verrou au choix, trait
 * témoin posé, outil de sélection armé. Rend l'état de départ, que le cas
 * vérifie avant de mesurer quoi que ce soit.
 */
async function planter(page, cdp, { verrou = false, trait = TRAIT } = {}) {
  await recharger(page)
  await choisirOutil(page, 'surligneur')
  const taille = await reglerTaille(page, TAILLE)
  const lock = await verrouEpaisseur(page, verrou)
  if (trait !== null) await tracer(page, cdp, trait)
  await choisirOutil(page, 'selection')
  return { ...(await etat(page)), tailleReglee: taille, verrouRegle: lock }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC T3 — coupe transverse (lasso oblique sur trait épais)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
  /** Journal console de la page — le cas 6 exige que le refus s'ANNONCE. */
  const conso = []
  page.on('console', (m) => conso.push(m.text()))

  const tombe = async (nom) => `capture : ${await capture(page, nom)}`

  try {
    /* ── 1. LE CAS DE REDA (A) : la coupe suit l'angle du lasso ── */
    {
      const dep = await planter(page, cdp)
      const mauvais = ecart(dep, {
        outil: 'selection', outilModele: 'lasso', mode: 'lasso',
        taille: TAILLE, verrou: false, enAttente: 0, transverses: 0, traits: 2,
      })
      if (mauvais !== null) {
        j.cas('1 · angle du lasso', 'transverse = true sur ≥ 1 trait', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await tracerLasso(page, cdp, DIAGONALE)
        const att = await attente(page)
        const tr = att.filter((d) => d.transverse)
        const ok = tr.length >= 1 && att.every((d) => d.pris === null || !d.transverse)
        j.cas('1 · angle du lasso', 'transverse = true sur ≥ 1 trait, pris = null',
          { enAttente: att.length, transverses: tr.length, pris: tr.map((d) => d.pris), troncons: tr.map((d) => d.troncons) }, ok)
        if (!ok) j.note(await tombe('t3-1-angle'))
      }
    }

    /* ── 2. LE CAS DE REDA (B) : la demi-largeur ── */
    {
      const dep = await planter(page, cdp)
      const mauvais = ecart(dep, { outilModele: 'lasso', taille: TAILLE, verrou: false, enAttente: 0, traits: 2 })
      if (mauvais !== null) {
        j.cas('2 · demi-largeur', `pris ∈ [${DEMI_MIN}, ${DEMI_MAX}] px`, `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await tracerLasso(page, cdp, DEMI)
        const att = await attente(page)
        const d = att.find((x) => x.transverse) ?? null
        const l = d === null ? { pris: -1, reste: -1 } : largeurs(d)
        const ok = d !== null && l.pris >= DEMI_MIN && l.pris <= DEMI_MAX && l.reste >= RESTE_MIN
        j.cas('2 · demi-largeur',
          `pris ∈ [${DEMI_MIN}, ${DEMI_MAX}] px et reste ≥ ${RESTE_MIN} px (nominale ${NOMINALE})`,
          { pris: l.pris, reste: l.reste, nominale: NOMINALE }, ok)
        if (!ok) j.note(await tombe('t3-2-demi-largeur'))
      }
    }

    /* ── 3. NEUTRE : la coupe franche reste LONGITUDINALE (fast-path d'avant) ── */
    let perpendiculaire = null
    {
      const dep = await planter(page, cdp)
      const mauvais = ecart(dep, { outilModele: 'lasso', taille: TAILLE, verrou: false, enAttente: 0, traits: 2 })
      if (mauvais !== null) {
        j.cas('3 · coupe franche non transverse', 'transverse = false, pris = tableau de %', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await tracerLasso(page, cdp, PERPENDICULAIRE)
        const att = await attente(page)
        perpendiculaire = att
        const ok = att.length === 1 && att[0].transverse === false
          && Array.isArray(att[0].pris) && att[0].pris.length >= 1 && att[0].largeurs === null
        j.cas('3 · coupe franche non transverse', 'transverse = false, pris = tableau de %',
          { enAttente: att.length, transverse: att[0]?.transverse, pris: att[0]?.pris, largeurs: att[0]?.largeurs }, ok)
        if (!ok) j.note(await tombe('t3-3-perpendiculaire'))
      }
    }

    /* ── CONTRE-PREUVE n°1 : la même mesure, avec l'affirmation INVERSE ── */
    j.cas('CP1 · « la coupe franche est transverse »', 'transverse = true sur le lasso perpendiculaire',
      { transverse: perpendiculaire?.[0]?.transverse ?? 'aucune découpe' },
      perpendiculaire !== null && perpendiculaire.length === 1 && perpendiculaire[0].transverse === true,
      { contrePreuve: true })

    /* ── 4. NEUTRE : Thickness Lock = aucune coupe transverse, quel que soit l'angle ── */
    {
      /**
       * PRÉMISSE MESURÉE, et non supposée : les deux obliques doivent MORDRE la
       * largeur sur un trait NON verrouillé. Sans ça, un cas 4 vert ne prouverait
       * que la mollesse de sa propre géométrie — le verrou passerait pour la
       * cause d'une absence qui n'a jamais eu lieu.
       */
      await planter(page, cdp)
      await tracerLasso(page, cdp, DIAGONALE)
      const libreA = await attente(page)
      await tracerLasso(page, cdp, ANTIDIAGONALE)
      const libreB = await attente(page)
      const mordent = [...libreA, ...libreB].length === 2 && [...libreA, ...libreB].every((d) => d.transverse === true)

      const dep = await planter(page, cdp, { verrou: true })
      const mauvais = ecart(dep, { outilModele: 'lasso', taille: TAILLE, verrou: true, enAttente: 0, traits: 2 })
      if (mauvais !== null || !mordent) {
        j.cas('4 · verrou d’épaisseur', 'aucune coupe transverse, aux deux obliques',
          mauvais !== null ? `PRÉMISSE FAUSSE — ${mauvais}`
            : `PRÉMISSE FAUSSE — sans verrou, les obliques ne mordent pas : ${JSON.stringify([libreA, libreB])}`, false)
      } else {
        const verrouille = await page.evaluate(() => {
          const st = window.__encre.strokes.filter((s) => !s.deleted)
          return st[st.length - 1].thicknessLocked
        })
        await tracerLasso(page, cdp, DIAGONALE)
        const diag = await attente(page)
        await tracerLasso(page, cdp, ANTIDIAGONALE)
        const anti = await attente(page)
        const tout = [...diag, ...anti]
        // Les DEUX obliques coupent encore (une découpe LONGITUDINALE chacune) :
        // le verrou retire la coupe transverse, il ne retire pas la découpe.
        const ok = verrouille === true && tout.length === 2 && tout.every((d) => d.transverse === false && Array.isArray(d.pris))
        j.cas('4 · verrou d’épaisseur', 'trait verrouillé + 2 obliques → transverse = false, découpe longitudinale conservée',
          { traitVerrouille: verrouille, sansVerrou: [libreA, libreB].map((a) => a.map((d) => d.transverse)),
            avecVerrou: tout.map((d) => ({ transverse: d.transverse, pris: d.pris })) }, ok)
        if (!ok) j.note(await tombe('t3-4-verrou'))
      }
    }

    /* ── 5. GARDE n < 2 : un trait d'UN SEUL point est pris ENTIER ── */
    {
      const dep = await planter(page, cdp, { trait: null })
      const mauvais = ecart(dep, { outilModele: 'lasso', taille: TAILLE, verrou: false, traits: 1, selection: 0 })
      if (mauvais !== null) {
        j.cas('5 · garde n < 2', 'trait d’un point pris ENTIER, aucun ruban', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        // Un tap sans déplacement : un point, une seule fois.
        await choisirOutil(page, 'surligneur')
        const gene = await obstacle(page, [[700, 480]])
        if (gene !== null) throw new Error(`tap masqué : ${gene}`)
        await geste(cdp, [[700, 480, 0.5]])
        await frame(page, 3)
        const pointu = await page.evaluate(() => {
          const st = window.__encre.strokes.filter((s) => !s.deleted)
          return st[st.length - 1].points.length / 3
        })
        await choisirOutil(page, 'selection')
        const avant = erreurs.length
        await tracerLasso(page, cdp, [[640, 420], [780, 420], [780, 545], [640, 545], [640, 420]])
        const e = await etat(page)
        const ok = pointu === 1 && e.selection === 1 && e.enAttente === 0
          && e.traits === 2 && erreurs.length === avant
        j.cas('5 · garde n < 2', 'trait d’un point pris ENTIER, 0 ruban, 0 exception',
          { points: pointu, selection: e.selection, enAttente: e.enAttente, traits: e.traits, exceptions: erreurs.length - avant }, ok)
        if (!ok) j.note(await tombe('t3-5-un-point'))
      }
    }

    /* ── 6. BOOLÉENS : un ⇧-lasso « ajouter » ne retranche RIEN ── */
    {
      const dep = await planter(page, cdp)
      const mauvais = ecart(dep, { outilModele: 'lasso', taille: TAILLE, verrou: false, enAttente: 0, traits: 2 })
      if (mauvais !== null) {
        j.cas('6 · ⇧-lasso après coupe transverse', 'le compte ne baisse jamais + annonce en console', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        // Un SECOND trait, cible de l'ajout. Il est loin du premier : le ⇧-lasso
        // doit pouvoir l'attraper sans frôler la coupe transverse.
        await choisirOutil(page, 'surligneur')
        await tracer(page, cdp, [500, 200, 900, 200])
        await choisirOutil(page, 'selection')
        await tracerLasso(page, cdp, DIAGONALE)
        /**
         * ⏎ REFERME LE CHEMIN, et ce n'est pas une commodité de banc : tant que
         * le chemin du lasso reste OUVERT (mode Lasso, reprise possible sur le
         * dernier nœud), `main.ts` ne reprend PAS le mémo au posé suivant
         * (`if (chemin === null || selMemo === null)`), donc la composition
         * partirait d'une sélection périmée. `fermerChemin` ne touche pas à la
         * sélection — c'est la sortie que l'interface annonce elle-même.
         */
        await page.keyboard.press('Enter')
        await frame(page, 2)
        const av = await etat(page)
        const nAvant = av.selection + av.enAttente
        conso.length = 0
        await tracerLasso(page, cdp, [[450, 130], [1000, 130], [1000, 270], [450, 270], [450, 130]],
          { modif: { shift: true } })
        const ap = await etat(page)
        const nApres = ap.selection + ap.enAttente
        const annonce = conso.some((t) => /coupes TRANSVERSES reprises entières/.test(t))
        const ok = av.transverses === 1 && nApres >= nAvant && annonce
        j.cas('6 · ⇧-lasso après coupe transverse', 'compte ≥ avant, et le refus est ANNONCÉ',
          { transverseAvant: av.transverses, avant: nAvant, apres: nApres, annonce }, ok)
        if (!ok) j.note(await tombe('t3-6-booleens'))
      }
    }

    /* ── 7. REJEU : deux fois le même lasso ne redécoupe pas ── */
    {
      const dep = await planter(page, cdp)
      const mauvais = ecart(dep, { outilModele: 'lasso', taille: TAILLE, verrou: false, enAttente: 0, traits: 2 })
      if (mauvais !== null) {
        j.cas('7 · rejeu du même lasso', 'document et découpe identiques aux 3 passages', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        const passages = []
        for (let k = 0; k < 3; k++) {
          await tracerLasso(page, cdp, DIAGONALE)
          const att = await attente(page)
          const e = await etat(page)
          passages.push({ traits: e.traits, enAttente: att.length, troncons: att.map((d) => d.troncons).join('/'), transverse: att.every((d) => d.transverse) })
        }
        const ref = JSON.stringify(passages[0])
        const ok = passages.every((p) => JSON.stringify(p) === ref) && passages[0].traits === 2
          && passages[0].enAttente === 1 && passages[0].transverse === true
        j.cas('7 · rejeu du même lasso', '3 passages identiques, traits = 2, enAttente = 1',
          passages.map((p) => `${p.traits}·${p.enAttente}·${p.troncons}`).join(' | '), ok)
        if (!ok) j.note(await tombe('t3-7-rejeu'))
      }
    }

    /* ── 8. LE FILET DE TRONÇONS — le couple qui prouve le SEUIL ──────────
     *
     * `TRONCONS_MAX = 128` borne les TRONÇONS d'un seul trait, là où
     * `PREVIEW_MAX` ne bornait que les PARENTS. Sans lui, `retessPreview` — qui
     * tourne dans le ticker et reconstruit un parent ENTIER par frame dès que
     * le zoom dérive — tessellait 201 à 401 tronçons en une frame. Mesuré par
     * la garde au zoom, 40 parents × 201 tronçons : SANS filet 45 frames sur 60
     * au-dessus de 33 ms dont 21 au-dessus de 50 ; AVEC, 5 sur 73 et plus
     * aucune au-dessus de 50.
     *
     * ⚠️ DEUX PIÈGES D'INSTRUMENT, tous deux payés avant d'écrire ce cas.
     *
     * 1. LA CADENCE, et c'est le vrai. Le tracé de LASSO ne lit PAS
     *    `getCoalescedEvents` — il pousse le seul événement porteur dans
     *    `lassoPts`. Or Chrome coalesce les `mousemove` en un `pointermove` par
     *    frame : envoyer vite fait donc PERDRE les sommets. Mesuré par la
     *    garde, même géométrie : à 16,6 ms/sommet, 162 sommets sur 163 arrivent
     *    et rendent 81 tronçons ; à 0,1 ms/sommet, 61 sur 163 arrivent et n'en
     *    rendent que 19. C'est pourquoi un premier peigne « à 320 dents »
     *    plafonnait à 28 tronçons, non monotone : l'aliasing tombait où il
     *    tombait. `geste()` du harnais fait un `await` par sommet — ne jamais
     *    le contourner ici. Et ce n'est pas un artefact : une main réelle
     *    produit aussi au plus un sommet par frame.
     * 2. LA FORME DU PEIGNE. Un va-et-vient simple croise la médiane UNE fois
     *    par dent (N+1 tronçons) ; un peigne CARRÉ — monter, longer, redescendre
     *    à un x différent — la croise DEUX fois (2N+1). Il faut le carré pour
     *    atteindre le seuil dans un temps raisonnable.
     *
     * COÛT ASSUMÉ : 70 dents = 283 sommets ≈ 4,7 s, incompressible (un sommet
     * par frame, sinon la coalescence les mange). Les deux cas ≈ 10 s.
     */
    {
      /**
       * GÉOMÉTRIE DE LA GARDE, reprise au chiffre — et le trait AVEC.
       * Un premier essai gardait le trait du banc (x de 500 à 900) sous un
       * peigne allant de 240 à 1000 : la moitié des dents tombait hors du
       * trait, ne le croisait jamais, et les deux cas rendaient 0 tronçon.
       * Le peigne et le trait se dimensionnent ENSEMBLE ou pas du tout.
       */
      const XP0 = 240
      const XP1 = 1000
      const YM = 400
      const TRAIT_PEIGNE = [210, YM, 1030, YM]
      /** Peigne CARRÉ : deux croisements de médiane par dent. */
      const peigne = (n) => {
        const o = [[XP0, YM + 36]]
        const pas = (XP1 - XP0) / n
        for (let k = 0; k < n; k++) {
          const a = XP0 + k * pas
          const b = a + pas * 0.5
          o.push([a, YM + 36], [a, YM - 36], [b, YM - 36], [b, YM + 36])
        }
        o.push([XP1, YM + 36], [XP0, YM + 36])
        return o
      }

      const mesure = async (dents) => {
        const dep = await planter(page, cdp, { trait: TRAIT_PEIGNE })
        if (ecart(dep, { outilModele: 'lasso', enAttente: 0, traits: 2 }) !== null) return null
        await tracerLasso(page, cdp, peigne(dents))
        const att = await attente(page)
        const e = await etat(page)
        return {
          dents,
          troncons: att.length > 0 ? att[0].troncons : 0,
          enAttente: att.length,
          selection: e.selection,
        }
      }

      const bas = await mesure(30)
      const sous = await mesure(60)
      const sur = await mesure(70)
      /**
       * LA PRÉMISSE NE PEUT PAS ÊTRE « 70 dents rendent > 128 tronçons » — le
       * filet fait justement DISPARAÎTRE la grandeur qu'il faudrait lire : une
       * découpe refusée n'a pas de tronçons en attente, `decoupeEnAttente()`
       * rend un tableau vide et `troncons` vaut 0. Mesurer le nombre qu'on vient
       * d'empêcher est une contradiction.
       *
       * Ce qui la remplace, et qui vaut mieux qu'une supposition : la LOI est
       * mesurée sur deux points OÙ LE FILET NE TIRE PAS. Un peigne carré croise
       * la médiane deux fois par dent, donc `tronçons = 2N + 1` — vérifié à 30
       * dents (61) et à 60 (121). Sur cette loi, 70 dents donnent 141, au-dessus
       * du seuil, et c'est une DÉRIVATION appuyée sur deux mesures, pas un
       * espoir. Si l'aliasing du lasso revenait (cf. les deux pièges ci-dessus),
       * la loi tomberait la première et le cas dirait pourquoi.
       */
      const loi =
        bas !== null && sous !== null && sur !== null &&
        bas.troncons === 61 && sous.troncons === 121
      const ok8 =
        loi &&
        // SOUS le seuil : découpe normale, le filet ne tire pas
        sous.enAttente === 1 &&
        // AU-DESSUS (141 par la loi) : refusé, trait pris ENTIER, rien en attente
        sur.enAttente === 0 &&
        sur.selection >= 1
      j.cas(
        '8 · FILET — une dent de part et d’autre du seuil, et seul le filet décide',
        'loi tronçons = 2N+1 vérifiée à 30 (61) et 60 (121) dents · 60 dents découpe · 70 dents (141 par la loi) refusé, enAttente 0, trait pris entier',
        { bas, sous, sur, loiVerifiee: loi },
        ok8,
      )
      if (!ok8) j.note(await tombe('t3-8-filet'))
    }

    /* ── 9. LE SEUIL — une morsure qui n'existe qu'au POINT D'EMBOUT ────────
     *
     * Ce que ce cas tient, et que rien d'autre ne tenait : `decoupeTransverseUtile`
     * lisait le rayon MAXIMAL des rubans, or `rubansDepuisSections` donne le rayon
     * PLEIN au point qui tombe sur un bout à embout rond. Le maximum d'un ruban qui
     * touche ce bout vaut donc la largeur NOMINALE du trait, quelle que soit la
     * morsure — et comme `mordLaLargeur` venait d'imposer le même seuil aux
     * SECTIONS, le garde ne pouvait plus refuser personne. Sa branche de repli
     * était du code mort, sur le régime PAR DÉFAUT (le verrou d'épaisseur éteint).
     *
     * CE QUE LE CAS SÉPARE, et par quel instrument. `coutLasso().transverses`
     * compte les traits qui ont réellement payé `sectionsTransverses` : à 1, la
     * passe chère A tourné sur ce trait, donc un `enAttente` nul ne peut pas
     * s'expliquer par « le lasso a raté le trait ». Ce qu'il ne sépare pas — le
     * refus de `mordLaLargeur` de celui de `decoupeTransverseUtile` — est tenu par
     * l'A/B au stash, consigné dans le rapport de la tranche : SANS le correctif,
     * cette même géométrie rend `enAttente = 1`, `transverse = true`, `pris = 40`.
     */
    {
      const dep = await planter(page, cdp)
      const mauvais = ecart(dep, { outilModele: 'lasso', taille: TAILLE, verrou: false, enAttente: 0, traits: 2 })
      if (mauvais !== null) {
        j.cas('9 · morsure au seul point d’embout', 'refusée, repli emprunté', `PRÉMISSE FAUSSE — ${mauvais}`, false)
      } else {
        await tracerLasso(page, cdp, EMBOUT_SEUL)
        const att = await attente(page)
        const e = await etat(page)
        const cout = await page.evaluate(() => window.__encre.coutLasso())
        // La passe transverse a tourné (prémisse), et pourtant AUCUNE découpe
        // transverse n'existe : c'est le repli. Le trait reste ENTIER — ni
        // découpé, ni sélectionné (sa médiane est hors du lasso).
        const ok = cout.transverses === 1 && att.length === 0 && e.traits === 2 && e.selection === 0
        j.cas('9 · morsure au seul point d’embout',
          'la passe transverse tourne (transverses = 1) et REFUSE : enAttente 0, traits 2, sélection 0',
          { transverses: cout.transverses, enAttente: att.length, traits: e.traits, selection: e.selection }, ok)
        if (!ok) j.note(await tombe('t3-9-embout-seul'))
      }
    }

    /* ── CONTRE-PREUVE n°3 : la même mesure, avec l'affirmation D'AVANT ── */
    {
      const dep = await planter(page, cdp)
      let att = []
      if (ecart(dep, { outilModele: 'lasso', enAttente: 0, traits: 2 }) === null) {
        await tracerLasso(page, cdp, EMBOUT_SEUL)
        att = await attente(page)
      }
      j.cas('CP3 · « une morsure au seul embout découpe encore »',
        'enAttente ≥ 1 sur la géométrie du cas 9',
        { enAttente: att.length, largeurs: att.map((d) => d.largeurs) },
        att.length >= 1, { contrePreuve: true })
    }

    /* ── 10. LA MESURE NE DÉPEND PLUS DE L'ENDROIT OÙ LE LASSO S'ARRÊTE ─────
     *
     * `DEMI` et `DEMI_DEBORD` mordent la MÊME demi-largeur (18 px des 40) ; le
     * second déborde seulement le bout du trait, si bien que son ruban pris
     * touche le point à rayon plein. La grandeur qui décide ne doit pas bouger
     * d'un chiffre pour autant — c'est la propriété que la saturation cassait,
     * et elle se mesure ICI plutôt que de se relire dans le code : SANS le
     * correctif, `DEMI_DEBORD` annonce `pris: 40` là où `DEMI` annonce 18.
     */
    {
      const mesurer = async (lasso) => {
        const dep = await planter(page, cdp)
        if (ecart(dep, { outilModele: 'lasso', taille: TAILLE, verrou: false, enAttente: 0, traits: 2 }) !== null) return null
        await tracerLasso(page, cdp, lasso)
        const att = await attente(page)
        const d = att.find((x) => x.transverse) ?? null
        return d === null ? { transverse: false } : { transverse: true, ...largeurs(d) }
      }
      const milieu = await mesurer(DEMI)
      const debord = await mesurer(DEMI_DEBORD)
      const ok = milieu !== null && debord !== null && milieu.transverse === true && debord.transverse === true
        && milieu.pris === debord.pris && milieu.reste === debord.reste
        && debord.pris >= DEMI_MIN && debord.pris <= DEMI_MAX
      j.cas('10 · déborder le bout ne change ni le verdict ni le chiffre',
        `même morsure ⇒ mêmes largeurs, et pris ∈ [${DEMI_MIN}, ${DEMI_MAX}]`,
        { milieu, debord }, ok)
      if (!ok) j.note(await tombe('t3-10-debord'))
    }

    /* ── CONTRE-PREUVE n°2 : un lasso qui RATE le trait ne découpe rien ── */
    {
      const dep = await planter(page, cdp)
      let att = []
      let e = dep
      if (ecart(dep, { outilModele: 'lasso', enAttente: 0, traits: 2 }) === null) {
        await tracerLasso(page, cdp, A_COTE)
        att = await attente(page)
        e = await etat(page)
      }
      j.cas('CP2 · « un lasso à côté découpe quand même »', 'enAttente ≥ 1 sur un lasso qui rate tout',
        { enAttente: att.length, selection: e.selection, traits: e.traits },
        att.length >= 1, { contrePreuve: true })
    }

    /* ── Filet : aucune exception n'a traversé la page pendant toute la campagne ── */
    j.cas('page saine', '0 erreur JS remontée', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
