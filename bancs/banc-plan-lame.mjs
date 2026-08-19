/**
 * BANC DU PLAN DE LAME (découpe T5) — la face de coupe SUIT LA LAME, et les
 * deux autres découpeurs sont laissés tels quels, POUR DES RAISONS MESURÉES.
 *
 * ⚠️ CE QU'IL MESURE, et où il le lit. L'oracle est le DOCUMENT : le vecteur
 * `brush.cutStartDir` / `cutEndDir` que chaque morceau porte après la coupe.
 * C'est LA grandeur que le tessellateur consomme pour trancher un bout — la
 * mesurer au pixel ajouterait une rastérisation entre la décision et
 * l'assertion, sans rien prouver de plus (et `banc:plans-coupe` couvre déjà le
 * pixel, du côté du lasso).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * `cutBakedByLine` poussait ses morceaux avec `dirEnd`/`dirStart` à
 * `undefined` aux coupures. Le tessellateur devinait alors le plan sur la
 * TANGENTE du morceau, donc coupait PERPENDICULAIREMENT au trait quel que soit
 * l'angle de la lame : sur un trait épais tranché en biais, la face sortait
 * droite là où la main avait tracé une oblique. C'est le constat fondateur de
 * Reda (« mon lasso traversait en diagonale et la coupe sortait
 * perpendiculaire »), à l'identique, pour la lame — et la T3 ne l'avait corrigé
 * que pour le lasso.
 *
 * ═══════════════════ CE QUE T5 NE CHANGE PAS, ET POURQUOI ═══════════════════
 *
 * L'énumération des producteurs de morceaux s'est faite PAR LA STRUCTURE (grep
 * de `SplitPiece[]`/`ClipRun[]`), jamais de mémoire — la leçon n°94 est née ici.
 * Elle rend CINQ producteurs, et les deux derniers cas de ce banc en sont la
 * trace :
 *
 *  1. `clipBakedByPoly` — le LASSO. Transverse depuis T3.
 *  2. `cutBakedByLine` — la LAME. **C'est le sujet de T5.**
 *  3. `couperAuxCiseaux` — les CISEAUX. Un tap n'a AUCUNE direction : le bout
 *     neuf part dans l'axe, et la devinette du tessellateur y est donc EXACTE.
 *     Le code le dit déjà là-bas ; ce banc le MESURE au lieu de le croire.
 *  4. `intervallesVersRuns` — les BOOLÉENS. Ils ne voient jamais de coupe
 *     transverse : un parent à aperçu transverse est repris ENTIER
 *     (`runsTransverses` → `{ plein: true }`). Mesuré ici aussi.
 *  5. `__encre.split(id, k)` — une SONDE DE BANC, pas un chemin de production.
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { recharger, choisirOutil, reglerTaille, verrouEpaisseur, etat, obstacle, contour } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance. */
const SEMIS = '?seed=1'
/**
 * LE PINCEAU, et surtout PAS le surligneur.
 *
 * ⚠️ **La lame ÉPARGNE les traits translucides** (`lameBilan.translucides`,
 * mur n°4 : `netCut` sur translucide crée une couture claire, arbitrage de Reda
 * en attente). Le surligneur — le trait épais du dossier T3 — est translucide
 * par nature : ma première écriture de ce banc l'utilisait, et la lame ne
 * coupait RIEN (`traits 0`, document inchangé). Six cas rouges pour un
 * correctif qui marchait, sur une scène qui ne pouvait pas les exercer.
 */
const TAILLE = 40
/**
 * ⚠️ ET UNE TAILLE FINE, PARCE QUE LA CONDITION DE FAISABILITÉ EN DÉCIDE.
 *
 * Depuis que `planDeLame` est soumis à `planFaisable`, un plan n'est élu que si
 * `2·r·sin θ ≤ pas·cos θ` — donc l'angle maximal dépend du RAYON. Mesuré sur
 * cette scène (`pas ≈ 8,3 px`) : **θ ≤ 15° à taille 32**, **θ ≤ 45° à taille
 * 10**. Une lame à 45° sur un trait épais retombe sur la tangente, ET C'EST LE
 * CORRECTIF : sans la condition, elle détruisait jusqu'à 427 px d'encre.
 *
 * Le banc mesure donc « le plan suit la lame » là où le plan EXISTE (taille
 * fine), et « la lame ne détruit rien » sur tout le domaine.
 */
const TAILLE_FINE = 10
/** ⚠️ Le curseur de taille PLAFONNE à 32 : demander 40 rend 32. Relevé, pas
 * supposé — la prémisse de ce banc affirmait « la taille demandée est obtenue »
 * en n'assertant qu'un `>= 20` (parqué n°2 de la garde). Elle asserte
 * maintenant la valeur EXACTE, et la scène épaisse n'existe plus que dans la
 * table de destruction, où sa taille est imprimée à chaque ligne. */
const TAILLE_MAX_CURSEUR = 32
/** Le trait témoin, HORIZONTAL — sa tangente est donc (1, 0). */
const TRAIT = [400, 400, 1000, 400]
/**
 * Les deux lames, et c'est leur ANGLE qui est la variable :
 *  - à 45°, une face de coupe droite serait manifestement fausse ;
 *  - à 90° (perpendiculaire au trait), la face DOIT rester droite — c'est la
 *    polarité sans laquelle « le plan suit la lame » serait vrai d'un code qui
 *    poserait n'importe quel vecteur.
 */
const LAME_45 = { a: [640, 300], b: [800, 460], nom: '45°' }
const LAME_90 = { a: [700, 300], b: [700, 500], nom: '90°' }
/** Tolérance sur le produit scalaire `plan · direction de lame`, sans
 * dimension. 0,02 = 1,1° d'écart : très au-dessus du bruit f32 des vecteurs
 * normalisés, très en dessous de l'erreur qu'on cherche (la devinette
 * tangentielle donne 1,0 à 45°, soit 90° d'erreur). */
const ORTHO_TOL = 0.02

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** LE DOCUMENT : chaque trait vivant, avec les deux vecteurs de plan qu'il
 * porte. Rien d'autre — ni mesh, ni pixel. */
const doc = (page) =>
  page.evaluate(() =>
    window.__encre.strokes
      .filter((s) => !s.deleted)
      .map((s) => ({
        id: s.id,
        n: s.points.length / 3,
        capStart: s.brush.capStart,
        capEnd: s.brush.capEnd,
        dirStart: s.brush.cutStartDir ?? null,
        dirEnd: s.brush.cutEndDir ?? null,
      })),
  )

const lameBilan = (page) => page.evaluate(() => window.__encre.lame())

/** La scène : un trait épais horizontal, au PINCEAU (opaque — cf. `TAILLE`). */
async function planter(page, cdp, demandee = TAILLE) {
  await recharger(page, { query: SEMIS })
  await choisirOutil(page, 'pinceau')
  const taille = await reglerTaille(page, demandee)
  const verrou = await verrouEpaisseur(page, false)
  const pts = segment(TRAIT[0], TRAIT[1], TRAIT[2], TRAIT[3], 24, 0.9)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
  return { ...(await etat(page)), tailleReglee: taille, verrouRegle: verrou }
}

/** UN COUP DE LAME de `a` à `b`, au cutter. */
async function trancher(page, cdp, lame) {
  await choisirOutil(page, 'cutter')
  const pts = segment(lame.a[0], lame.a[1], lame.b[0], lame.b[1], 24, 0.6)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`la lame ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 8)
}

/** La direction UNITAIRE d'une lame, en px écran — la même que celle que le
 * moteur voit, au facteur d'échelle près (qui ne change pas une direction). */
function dirLame(lame) {
  const dx = lame.b[0] - lame.a[0]
  const dy = lame.b[1] - lame.a[1]
  const L = Math.hypot(dx, dy)
  return [dx / L, dy / L]
}

/** |plan · direction de lame| — nul quand le plan est bien la NORMALE de la
 * lame, c'est-à-dire quand la face de coupe est ALIGNÉE sur la lame. */
function ortho(plan, lame) {
  if (plan === null) return null
  const [ux, uy] = dirLame(lame)
  return Math.abs(plan[0] * ux + plan[1] * uy)
}


/**
 * L'ENCRE QUE LA COUPE DÉTRUIT, au PIXEL, sur l'image EXPORTÉE.
 *
 * ⚠️ INSTRUMENT ADOPTÉ DU VERDICT DE LA GARDE, pas réécrit — c'est lui qui a
 * rendu le bloquant, et le réécrire aurait fabriqué une seconde vérité. Même
 * méthode que `reda-geo.mjs` : `exporter({cadre:'vue'})`, pixels PLEINS à
 * 40/canal de la couleur relevée sur le DOCUMENT (jamais une constante de
 * thème), avant/après la coupe, même caméra et même fenêtre. Ce qui manque,
 * c'est ce que la coupe a mangé.
 *
 * Pourquoi l'EXPORT et pas l'écran : l'export rend la géométrie du document à
 * la demande, sans le fondu d'apparition ni la teinte de sélection — deux
 * choses qui, à l'écran, bougeraient entre les deux relevés sans qu'aucune
 * encre n'ait disparu.
 */
const TOL_ENCRE = 40
const releveEncre = (page, fen, hex) =>
  page.evaluate(
    async ([f, h, tol]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return { erreur: `export refusé : ${b.refus}` }
      const v = parseInt(h.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const plein = (p) =>
        p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol
      const set = []
      for (let y = f[1]; y <= f[3]; y++)
        for (let x = f[0]; x <= f[2]; x++) if (plein(E.exportPixel(x, y))) set.push(y * 4096 + x)
      return { set }
    },
    [fen, hex, TOL_ENCRE],
  )

/** La couleur du trait, LUE sur le document — le seuil de `releveEncre` s'y
 * rapporte, donc elle ne peut pas venir d'ailleurs. */
const couleurDuTrait = (page) =>
  page.evaluate(() => {
    const v = window.__encre.strokes.filter((s) => !s.deleted)
    const s = v.reduce((a, b) => (b.points.length > a.points.length ? b : a), v[0])
    return '#' + (s.color >>> 0).toString(16).padStart(6, '0')
  })

/** La fenêtre de comptage — celle du verdict de la garde, à l'identique. */
const FEN_ENCRE = [340, 280, 1060, 520]

/**
 * UNE CELLULE DE LA TABLE θ × r : planter, relever, trancher à θ, re-relever.
 *
 * θ est l'angle de la lame par rapport à la PERPENDICULAIRE du trait — 0° = une
 * coupe droite, 75° = une lame très rasante. C'est la grandeur de la condition
 * de faisabilité, pas l'angle absolu de la lame.
 */
async function cellule(page, cdp, taille, thetaDeg) {
  const t = (thetaDeg * Math.PI) / 180
  const L = 240
  const cx = 700
  const cy = 400
  const lame = {
    a: [cx - L * Math.sin(t), cy - L * Math.cos(t)],
    b: [cx + L * Math.sin(t), cy + L * Math.cos(t)],
    nom: `θ=${thetaDeg}°`,
  }
  await planter(page, cdp, taille)
  const hex = await couleurDuTrait(page)
  const avant = await releveEncre(page, FEN_ENCRE, hex)
  if (avant.erreur !== undefined) throw new Error(avant.erreur)
  await trancher(page, cdp, lame)
  const apres = await releveEncre(page, FEN_ENCRE, hex)
  if (apres.erreur !== undefined) throw new Error(apres.erreur)
  const A = new Set(avant.set)
  const B = new Set(apres.set)
  let detruite = 0
  for (const p of A) if (!B.has(p)) detruite++
  const d = await doc(page)
  const plan = d.map((z) => z.dirEnd ?? z.dirStart).find((z) => z !== null && z !== undefined) ?? null
  return { taille, thetaDeg, encre: A.size, detruite, planElu: plan !== null }
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU PLAN DE LAME (T5) — la face de coupe suit la lame', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })

  try {
    /* ══ 1. LA LAME À 45° ══ */
    let d45 = null
    let bilan45 = null
    {
      const dep = await planter(page, cdp, TAILLE_FINE)
      j.cas(
        'prémisse · un trait OPAQUE et FIN, verrou ÉTEINT',
        `la taille FINE (${TAILLE_FINE}) est obtenue — c’est elle qui rend un plan à 45° FAISABLE, verrou false, 2 traits`,
        `taille ${dep.tailleReglee} · verrou ${dep.verrouRegle} · traits ${dep.traits}`,
        dep.tailleReglee === TAILLE_FINE && dep.verrouRegle === false && dep.traits === 2,
      )
      const avant = await doc(page)
      j.cas(
        'prémisse · avant toute coupe, AUCUN trait ne porte de plan',
        'dirStart et dirEnd nuls sur les deux traits',
        JSON.stringify(avant.map((s) => [s.dirStart, s.dirEnd])),
        avant.every((s) => s.dirStart === null && s.dirEnd === null),
      )

      await trancher(page, cdp, LAME_45)
      bilan45 = await lameBilan(page)
      d45 = await doc(page)
      j.cas(
        'prémisse · la lame à 45° a bien TRANCHÉ',
        '1 trait tranché, 2 morceaux de plus au document',
        `traits ${bilan45.traits} · translucides ${bilan45.translucides} · verrouillés ${bilan45.verrouilles} · lamelles ${bilan45.lamelles} · document ${avant.length} → ${d45.length}`,
        bilan45.traits === 1 && bilan45.translucides === 0 && d45.length === avant.length + 1,
      )

      // Les DEUX morceaux de la coupure : celui qui finit dessus (dirEnd) et
      // celui qui commence dessus (dirStart).
      const finit = d45.filter((s) => s.dirEnd !== null)
      const commence = d45.filter((s) => s.dirStart !== null)
      j.cas(
        'la coupure porte un plan DES DEUX CÔTÉS',
        'exactement 1 morceau avec dirEnd et 1 avec dirStart',
        `dirEnd sur ${finit.length} · dirStart sur ${commence.length} · ${JSON.stringify(d45.map((s) => [s.dirStart, s.dirEnd]))}`,
        finit.length === 1 && commence.length === 1,
      )
      j.cas(
        'et c’est LE MÊME plan des deux côtés (appariement par coupure)',
        'dirEnd du premier === dirStart du second, composante par composante',
        `${JSON.stringify(finit[0]?.dirEnd)} vs ${JSON.stringify(commence[0]?.dirStart)}`,
        finit.length === 1 &&
          commence.length === 1 &&
          finit[0].dirEnd[0] === commence[0].dirStart[0] &&
          finit[0].dirEnd[1] === commence[0].dirStart[1],
      )
      const o = ortho(finit[0]?.dirEnd ?? null, LAME_45)
      j.cas(
        'le plan SUIT LA LAME : il est la normale de son arête',
        `|plan · direction de lame| ≤ ${ORTHO_TOL} (0 = la face est alignée sur la lame)`,
        `plan ${JSON.stringify(finit[0]?.dirEnd)} · lame ${JSON.stringify(dirLame(LAME_45))} · produit ${o === null ? '—' : o.toFixed(5)}`,
        o !== null && o <= ORTHO_TOL,
      )
    }

    /* ══ 2. LA LAME À 90° — la polarité ══ */
    let d90 = null
    {
      await planter(page, cdp, TAILLE_FINE) // MÊME taille que la 45° : les deux plans se comparent
      await trancher(page, cdp, LAME_90)
      d90 = await doc(page)
      const finit = d90.filter((s) => s.dirEnd !== null)
      const o = ortho(finit[0]?.dirEnd ?? null, LAME_90)
      j.cas(
        'à 90°, le plan suit la lame AUSSI (et vaut donc la tangente du trait)',
        `|plan · direction de lame| ≤ ${ORTHO_TOL}`,
        `plan ${JSON.stringify(finit[0]?.dirEnd)} · produit ${o === null ? '—' : o.toFixed(5)}`,
        o !== null && o <= ORTHO_TOL,
      )
      // ⚠️ LA GRANDEUR QUI SÉPARE LES DEUX ANGLES. Si le code posait un vecteur
      // constant (la tangente du trait, par exemple), les deux lames rendraient
      // le MÊME plan et les deux cas ci-dessus passeraient tous les deux.
      const p45 = d45.filter((s) => s.dirEnd !== null)[0]?.dirEnd ?? [0, 0]
      const p90 = finit[0]?.dirEnd ?? [0, 0]
      const ecart = Math.hypot(p45[0] - p90[0], p45[1] - p90[1])
      j.cas(
        'et les deux angles rendent des plans DIFFÉRENTS',
        'écart entre les deux vecteurs ≥ 0,3 (45° d’angle vaut 0,765)',
        `45° ${JSON.stringify(p45)} · 90° ${JSON.stringify(p90)} · écart ${ecart.toFixed(4)}`,
        ecart >= 0.3,
      )
    }

    /* ══ 3. LES CISEAUX — rien à changer, et c'est MESURÉ ══ */
    {
      await planter(page, cdp)
      const avant = await doc(page)
      await choisirOutil(page, 'ciseaux')
      const cible = [[700, 400]]
      const gene = await obstacle(page, cible)
      if (gene !== null) throw new Error(`les ciseaux ne vont pas au canvas : ${gene}`)
      await geste(cdp, [[700, 400, 0.6]], { type: 'pen' })
      await frame(page, 8)
      const apres = await doc(page)
      j.cas(
        'prémisse · le tap de Ciseaux a bien coupé',
        'un morceau de plus au document',
        `${avant.length} → ${apres.length}`,
        apres.length === avant.length + 1,
      )
      // Le bout NEUF n'a pas de plan, et c'est EXACT : un tap n'a aucune
      // direction, le morceau part dans l'axe, et la devinette du tessellateur
      // y coïncide avec la vérité. Poser un plan ici serait inventer une donnée.
      const neufs = apres.filter((s) => s.dirStart !== null || s.dirEnd !== null)
      j.cas(
        'les Ciseaux ne portent AUCUN plan sur le bout neuf — et c’est juste',
        'aucun morceau ne porte de plan (un tap n’a pas de direction)',
        `${neufs.length} morceau(x) avec plan · ${JSON.stringify(apres.map((s) => [s.dirStart, s.dirEnd]))}`,
        neufs.length === 0,
      )
    }

    /* ══ 4. LES BOOLÉENS — un aperçu transverse est repris ENTIER ══ */
    {
      await planter(page, cdp)
      await choisirOutil(page, 'selection')
      // Un lasso qui mord la LARGEUR : c'est le chemin transverse (T3).
      const demi = contour([[300, 402], [1100, 402], [1100, 520], [300, 520], [300, 402]], 14)
      if (await obstacle(page, demi)) throw new Error('lasso masqué')
      await geste(cdp, demi, { type: 'pen' })
      await frame(page, 8)
      const arme = await etat(page)
      j.cas(
        'prémisse · un aperçu TRANSVERSE est bien armé',
        '1 découpe en attente, marquée transverse',
        `enAttente ${arme.enAttente} · transverses ${arme.transverses}`,
        arme.enAttente === 1 && arme.transverses === 1,
      )
      // ⇧-lasso : l'opération booléenne. Le parent transverse doit être repris
      // ENTIER — les rubans transverses coexistent au même `t` et ne sont pas
      // encodables en intervalles 1D (décision de la garde de T2).
      const second = contour([[500, 300], [900, 300], [900, 500], [500, 500], [500, 300]], 14)
      if (await obstacle(page, second)) throw new Error('second lasso masqué')
      await geste(cdp, second, { type: 'pen', modif: { shift: true } })
      await frame(page, 8)
      const apres = await etat(page)
      j.cas(
        'un booléen sur un aperçu transverse REPREND LE PARENT ENTIER',
        'plus aucune découpe transverse en attente, et le document n’a pas été découpé',
        `enAttente ${apres.enAttente} · transverses ${apres.transverses} · traits ${arme.traits} → ${apres.traits}`,
        apres.transverses === 0 && apres.traits === arme.traits,
      )
    }

    /* ══ LA TABLE θ × r — CE QUE LA LAME DÉTRUIT (le bloquant de la garde) ══ */
    let table = []
    {
      // Trois tailles × six angles. Sur le diff SANS condition de faisabilité,
      // la garde a mesuré 0 · 10 · 42 · 158 · 371 · 427 px détruits à r = 16,
      // contre 0 PARTOUT avant la tranche. La condition doit ramener les angles
      // obliques au comportement du témoin.
      for (const taille of [10, 20, 32]) {
        for (const th of [0, 15, 30, 45, 60, 75]) table.push(await cellule(page, cdp, taille, th))
      }
      const ligne = (c) => `t${c.taille}/θ${c.thetaDeg}°:${c.detruite}${c.planElu ? '' : '(refusé)'}`
      const pire = table.reduce((a, b) => (b.detruite > a.detruite ? b : a))
      j.cas(
        'prémisse · les 18 cellules ont toutes tranché un trait opaque',
        'chaque cellule a relevé de l’encre AVANT la coupe (l’instrument voit quelque chose)',
        `min ${Math.min(...table.map((c) => c.encre))} px · max ${Math.max(...table.map((c) => c.encre))} px`,
        table.length === 18 && table.every((c) => c.encre > 5000),
      )
      // ⚠️ LA POLARITÉ QUI COMPTE : ce que la condition achète, c'est que les
      // angles OBLIQUES cessent de détruire. Le seuil y est EXACT (zéro), pas
      // une marge — c'est le comportement du témoin d'avant la tranche.
      const obliques = table.filter((c) => !c.planElu)
      j.cas(
        'là où la condition REFUSE le plan, la lame ne détruit RIEN — exactement zéro',
        'toutes les cellules à plan refusé détruisent 0 px (le comportement du témoin)',
        `${obliques.length} cellules refusées · ${obliques.map(ligne).join(' ')}`,
        obliques.length >= 6 && obliques.every((c) => c.detruite === 0),
      )
      // …et l'autre polarité : là où elle ACCEPTE, ça reste petit. La garde
      // mesurait 158 à 427 px sur ces mêmes angles sans la condition.
      j.cas(
        'et là où elle ACCEPTE, la destruction reste sous 12 px',
        'aucune cellule à plan élu ne détruit plus de 12 px (pire mesuré : 10, à la frontière de la loi)',
        `pire ${pire.detruite} px à t${pire.taille}/θ${pire.thetaDeg}° · élus ${table.filter((c) => c.planElu).map(ligne).join(' ')}`,
        table.every((c) => c.detruite <= 12),
      )
      // ⚠️ LA SIGNATURE DU DÉFAUT ÉTAIT SA CROISSANCE AVEC θ. Sans la condition,
      // la destruction monte de 0 à 427 quand la lame se couche. Avec elle, le
      // pire cas est à un PETIT angle et les grands angles sont à zéro.
      const grands = table.filter((c) => c.thetaDeg >= 60)
      j.cas(
        'la destruction ne CROÎT plus avec l’angle — la signature du défaut a disparu',
        'toutes les cellules à θ ≥ 60° détruisent 0 px, et le pire cas est à un angle PLUS PETIT',
        `θ≥60° : ${grands.map(ligne).join(' ')} · pire global à θ=${pire.thetaDeg}°`,
        grands.every((c) => c.detruite === 0) && pire.thetaDeg < 60,
      )
    }

    /* ══ CONTRE-PREUVES ══ */

    j.cas(
      'contre-preuve n°1 · la lame ne pose AUCUN plan sur ses coupures',
      'dirEnd nul sur tous les morceaux de la lame à 45°',
      JSON.stringify(d45.map((s) => s.dirEnd)),
      d45.every((s) => s.dirEnd === null),
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°2 · le plan est le MÊME quel que soit l’angle de la lame',
      'les vecteurs de 45° et 90° sont identiques',
      `${JSON.stringify(d45.filter((s) => s.dirEnd !== null)[0]?.dirEnd)} vs ${JSON.stringify(d90.filter((s) => s.dirEnd !== null)[0]?.dirEnd)}`,
      JSON.stringify(d45.filter((s) => s.dirEnd !== null)[0]?.dirEnd) ===
        JSON.stringify(d90.filter((s) => s.dirEnd !== null)[0]?.dirEnd),
      { contrePreuve: true },
    )

    j.cas(
      'contre-preuve n°3 · la lame détruit de l’encre aux angles rasants',
      'une cellule à θ ≥ 60° détruit plus de 12 px (c’est le défaut d’avant la condition)',
      table.filter((c) => c.thetaDeg >= 60).map((c) => `t${c.taille}/θ${c.thetaDeg}°:${c.detruite}`).join(' '),
      table.filter((c) => c.thetaDeg >= 60).some((c) => c.detruite > 12),
      { contrePreuve: true },
    )

    j.cas(
      'aucune erreur de page',
      '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '),
      erreurs.length === 0,
    )
  } finally {
    await fermer()
  }
})
