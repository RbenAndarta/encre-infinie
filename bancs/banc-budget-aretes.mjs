/**
 * BANC DU BUDGET DES ARÊTES (T-B27b — seconde moitié du remède au bug n°2 du
 * gate, registre B27-2a).
 *
 * ⚠️ **IL NE TESTE AUCUNE ÉVICTION** : la
 * tranche a d'abord été écrite comme une politique d'éviction, puis la mesure a
 * montré que les slots étaient tenus par des ARÊTES saines — d'où le remède
 * retenu, qui SUPPRIME le conflit (deux budgets) au lieu de l'arbitrer. Le
 * mécanisme d'éviction a été RETIRÉ plutôt que livré sans rouge (doctrine du
 * registre, entrée B26 : « du code sans rouge — attendre le banc qui sait
 * construire la coïncidence ») ; il est décrit en dette, prêt à re-coder.
 *
 * LE DÉFAUT QU'IL ÉPINGLE : le plafond de 24 loupes n'avait ni priorité au
 * regard ni éviction. Au moment critique, l'inventaire de la campagne B27
 * montrait les 24 slots tenus par les 24 PREMIERS traits posés (ids 1-24,
 * étages 0-4), à des distances au regard de 4,5e25 à 4,5e71 px et TOUS écrasés
 * (`2/4`), pendant que le trait sous le curseur réclamait (A 4,5e8, seuil
 * 8,4e5) et se faisait refuser par le `break` du plafond.
 *
 * ⚠️ **L'ORDRE DES DEUX TRANCHES ÉTAIT IMPOSÉ PAR LA MESURE, et ce banc n'a de
 * sens qu'après T-B27a** : la contre-épreuve de la campagne avait montré que
 * libérer des slots ne réparait RIEN tant que la loupe profonde était fausse
 * (28 loupes posées → px 0). Évincer avant de réparer aurait converti chaque
 * parasite en écran vide.
 *
 * LE MONTAGE EST LE PROTOCOLE A/B DE REDA, celui qu'il a inventé au gate, et
 * il est ici parce qu'il mérite d'être au dépôt :
 *   branche (a) — zoomer EN POSANT un trait à chaque profondeur : SAIN, c'est
 *     le témoin d'immunité (chaque trait frais est tessellé à son échelle) ;
 *   branche (b) — zoomer SANS poser, dans un trait existant : le cas qui casse.
 * La branche (a) sature le plafond au passage (30 paliers, 24 slots) : le même
 * montage sert donc de témoin d'immunité ET de saturation.
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'

const dodo = async (page, ms = 260) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 4)
}

const zoomAu = async (page, px, py, facteur) => {
  await page.evaluate(([x, y, f]) => { window.__encre.camera.zoomAtDirect(x, y, f) }, [px, py, facteur])
  await dodo(page, 220)
}

/**
 * L'encre à l'écran, par l'EXPORT et jamais par l'écran (n°121).
 *
 * ⚠️ **LA RÉFÉRENCE EST LE PAPIER DU DOCUMENT, PAS UN PIXEL DE L'ÉCRAN — et
 * c'est un correctif d'instrument, mesuré.** La première version lisait son
 * « fond » en (2, 2), ce qui marche tant qu'un coin de l'écran montre le
 * papier. Au fond du zoom, l'écran est ENTIÈREMENT dans l'uni d'un trait :
 * mesuré à 10^60, les quatre sondes rendent la MÊME couleur `28,28,30` — coin
 * compris. Le comparateur comparait donc l'encre à l'encre et rendait `px 0`,
 * c'est-à-dire « l'encre a disparu » alors qu'elle remplissait tout l'écran.
 * Un instrument mort ne rend pas « rien », il rend une ACCUSATION (n°126), et
 * celle-ci accusait le moteur d'un défaut qui était le mien.
 * Le papier se lit du DOCUMENT (`stack.background.color`, la source unique
 * dont `grainPapierHex` tire déjà la sienne — n°66), jamais d'un échantillon.
 */
const pixels = (page) =>
  page.evaluate(async () => {
    const E = window.__encre
    const r = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!r.ok) return -1
    // ⚠️ PAS DE REPLI SILENCIEUX SUR '#ffffff' : un instrument qui perd sa
    // référence doit CRIER, c'est la leçon que cette tranche a apprise trois
    // fois. `-2` (distinct de `-1`, « export refusé ») fait tomber tout cas qui
    // exige `px > 0`, au lieu de mesurer contre un blanc inventé.
    const css = E.stack?.background?.color
    if (typeof css !== 'string' || !/^#[0-9a-f]{6}$/i.test(css)) return -2
    const fond = [parseInt(css.slice(1, 3), 16), parseInt(css.slice(3, 5), 16), parseInt(css.slice(5, 7), 16)]
    let n = 0
    for (let y = 200; y < 600; y += 4) for (let x = 440; x < 1240; x += 4) {
      const q = E.exportPixel(x, y)
      if (q && Math.max(Math.abs(q[0] - fond[0]), Math.abs(q[1] - fond[1]), Math.abs(q[2] - fond[2])) > 24) n++
    }
    return n
  })

/** L'état des deux budgets et du trait SUIVI. `id === null` = le dernier
 * trait posé. */
const sonde = (page, id) =>
  page.evaluate((i) => {
    const E = window.__encre
    const re = E.reancrage()
    const s = i === null ? E.strokes.filter((x) => !x.deleted).pop() : E.strokes[i]
    let distincts = 0
    let sommets = 0
    if (s?.mesh?.geometry) {
      const p = s.mesh.geometry.positions
      sommets = p.length / 2
      const vus = new Set()
      for (let k = 0; k < p.length; k++) vus.add(p[k])
      distincts = vus.size
    }
    // `A` du CHAMP, par la formule du moteur : c'est la grandeur que le
    // déclencheur compare à `seuilHaut`, donc celle qui dit « ce trait
    // réclame ». `-1` = nœud injoignable, et c'est une réponse, pas 0 (le zéro
    // ambigu de la n°43 : 0 voudrait dire « parfaitement placé »).
    let A = -1
    if (s && E.camera.poserVue(s.nd ?? 0)) {
      const c = E.camera
      A = Math.max(Math.abs(s.originX - c.vueX), Math.abs(s.originY - c.vueY)) * c.vueZoom
    }
    return {
      actifs: re.actifs,
      plafond: re.plafondAtteint,
      plafondMax: re.plafond,
      seuilHaut: re.seuilHaut,
      aretes: re.aretes,
      aretePlafondMax: re.aretePlafondMax ?? -1,
      aretePlafondAtteint: re.aretePlafondAtteint ?? false,
      poses: re.poses,
      rendus: re.rendus,
      /**
       * ⚠️ REPLI EXPLICITE : sur l'arbre d'AVANT la tranche, la sonde du budget
       * des arêtes n'existe pas. Sans repli, le banc lèverait une exception et
       * rendrait « 0 OK · 1 KO · AUCUNE CONTRE-PREUVE » — il ne MESURERAIT rien
       * là où il doit précisément prouver le rouge. Un témoin qui plante sur
       * l'arbre qu'il accuse ne prouve pas ce qu'il annonce ; il doit rendre un
       * VERDICT, et la prémisse ci-dessous le dit à voix haute.
       */
      sondeBudget: re.aretePlafondMax !== undefined,
      suivi: s == null ? null : { id: s.id, nd: s.nd ?? 0, loupe: s.loupe === true, mesh: !!s.mesh, sommets, distincts, A },
    }
  }, id)

/**
 * LA LIGNE DU HUD, LUE COMME REDA LA LIT — overlay ouvert par la touche `d`,
 * texte de la page, pas une sonde. C'est le SEUL instrument qui garde un
 * correctif visant l'œil : `debugInfo.loupes` et `reancrage().actifs` sont deux
 * champs DIFFÉRENTS, et aucune assertion structurelle ne voit ce que l'overlay
 * affiche. Rend `null` si le format n'est pas reconnu — ce qui est le cas sur
 * l'arbre d'AVANT la tranche, où la ligne dit « 24/24 actives » : le cas tombe
 * alors proprement, au lieu de planter.
 */
const hudLoupe = (page) =>
  page.evaluate(() => {
    const t = document.body.innerText || ''
    const l = (t.split('\n').find((x) => x.trim().startsWith('loupe')) ?? '').trim()
    const m = l.match(/(\d+)\/(\d+)\s+loupes?\s+·\s+(\d+)\/(\d+)\s+arêtes?/)
    return { ligne: l, couples: m ? { loupes: +m[1], plafondL: +m[2], aretes: +m[3], plafondA: +m[4] } : null }
  })

/** L'INVENTAIRE PAR SLOT — qui tient les 24 places, et à quelle distance du
 * regard. C'est LUI qui a fondé le constat B27-2a ; il est ici pour que le
 * verdict se lise sur les mêmes grandeurs que la campagne. */
const inventaire = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const c = E.camera
    return E.strokes.filter((s) => s && s.loupe).map((s) => {
      let distincts = 0
      let sommets = 0
      if (s.mesh?.geometry) {
        const p = s.mesh.geometry.positions
        sommets = p.length / 2
        const vus = new Set()
        for (let k = 0; k < p.length; k++) vus.add(p[k])
        distincts = vus.size
      }
      const nd = s.nd ?? 0
      const joignable = c.poserVue(nd)
      const A = joignable ? Math.max(Math.abs(s.originX - c.vueX), Math.abs(s.originY - c.vueY)) * c.vueZoom : -1
      return { id: s.id, nd, joignable, mesh: !!s.mesh, sommets, distincts, A }
    })
  })

await jouer('BANC — les arêtes ont leur propre budget (T-B27b, B27-2a)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1' })
  try {
    const tracer = async () => { await geste(cdp, segment(400, 300, 880, 300, 12), { type: 'pen' }); await dodo(page, 260) }
    // L'overlay de debug, ouvert par SA touche : le cas du HUD plus bas lit la
    // ligne que Reda voit, pas une sonde (cf. `hudLoupe`).
    await page.keyboard.press('d')
    await dodo(page, 300)

    /**
     * ⚠️ LA CONTRE-PREUVE SE JOUE ICI, SUR LE PAPIER VIERGE, ET PAS À LA FIN.
     * Elle y était d'abord, sous la forme « téléporte loin de l'encre, le
     * comparateur doit voir du vide » — et elle PASSAIT (`px 20000`), donc elle
     * ne sabordait rien : au fond du zoom (10^64), téléporter de 10^6 unités de
     * RACINE ne déplace pas l'écran d'un pixel. Une contre-preuve qui ne peut
     * pas tomber certifie le vide (n°101/104). Sur le papier vierge, en
     * revanche, l'instrument DOIT rendre 0 : c'est sa capacité à dire « rien »
     * qui est mise à l'épreuve — et RIEN DE PLUS. ⚠️ Elle ne garde PAS la
     * référence papier, et il ne faut pas le lui faire dire : sur un papier
     * vierge à zoom 1, la référence-écran rend 0 elle aussi, donc cette CP
     * tombe sous les DEUX. Ce qui garde la référence, ce sont les deux mesures
     * de zoom profond (`pxPosant`/`pxSansPoser` > 0) : sous référence-écran
     * elles passent de 20 000 à 0 — mesuré par la garde adverse en sabotant
     * l'instrument.
     */
    const pxVierge = await pixels(page)
    j.cas(
      'CP · sur le papier VIERGE, le comparateur de pixels rend ZÉRO',
      'px > 0 alors que rien n’est tracé (un comparateur dont la référence n’est pas le papier compterait du fond comme de l’encre)',
      `px ${pxVierge}`,
      pxVierge > 0,
      { contrePreuve: true },
    )

    /* ═══ BRANCHE (a) DU PROTOCOLE DE REDA — descendre EN POSANT ═══
     * Elle est le TÉMOIN D'IMMUNITÉ (« zoomer en posant = sain ») et, au
     * passage, ce qui SATURE le plafond : 30 paliers ×10^2 pour 24 slots. */
    // ⚠️ LE PIVOT EST DANS L'ENCRE (y = 300, la ligne du trait), et c'est
    // LOAD-BEARING : mesuré, un pivot 200 px SOUS le trait (y = 500) fait
    // sortir les anciens traits de la vue, si bien qu'aucun d'eux ne devient
    // candidat — `poses 0 · rendus 0 · loupes 0` sur les trente paliers, et le
    // banc n'aurait RIEN à évincer (n°101 : le cas serait vide, et vert). Le
    // rapport de campagne le disait déjà en toutes lettres : « pivot dans
    // l'encre — le régime de Reda qui garde son dessin en vue ».
    for (let i = 0; i < 30; i++) {
      await zoomAu(page, 850, 300, 100)
      await tracer()
    }
    const apresPose = await sonde(page, null)
    const pxPosant = await pixels(page)
    // ⚠️ VENTILÉ, comme le HUD : afficher `actifs` en face du plafond des
    // LOUPES est exactement le défaut que cette tranche a corrigé côté overlay
    // (deux populations, un seul ratio) — une note de banc n'a pas plus le
    // droit de le faire que l'écran de Reda.
    j.note(`branche (a) POSANTE · ${apresPose.actifs - apresPose.aretes}/${apresPose.plafondMax} loupes${apresPose.plafond ? ' PLAFOND' : ''} · ${apresPose.aretes}/${apresPose.aretePlafondMax} arêtes${apresPose.aretePlafondAtteint ? ' PLAFOND' : ''} · T*=id ${apresPose.suivi.id} nd ${apresPose.suivi.nd} · px ${pxPosant}`)

    j.cas(
      'prémisse · la sonde du BUDGET DES ARÊTES existe sur cet arbre (absente avant la tranche : le banc doit rendre un VERDICT, pas une exception)',
      '`reancrage().aretePlafondMax` publié',
      apresPose.sondeBudget ? `oui · budget arêtes ${apresPose.aretePlafondMax}` : 'ABSENTE — arbre d’avant T-B27b',
      apresPose.sondeBudget,
    )
    /**
     * ⚠️ LA PRÉMISSE DU PIVOT, ASSERTÉE ET PAS SEULEMENT COMMENTÉE. Le montage
     * n'a de valeur que si des TITULAIRES existent : avec le pivot 200 px sous
     * le trait, mesuré, `poses 0 · rendus 0 · loupes 0` sur les trente paliers
     * — le banc serait alors VERT sans avoir rien exercé (n°101). Un futur
     * ajustement du montage ne doit pas pouvoir le rendre muet en silence.
     */
    j.cas(
      'prémisse · LE MONTAGE A PRODUIT DES TITULAIRES — le pivot est bien DANS l’encre',
      'au moins une pose de ré-ancrage sur les 30 paliers (un pivot hors encre en produit ZÉRO)',
      `poses ${apresPose.poses} · rendus ${apresPose.rendus}`,
      apresPose.poses > 0,
    )
    const premisseSat = j.cas(
      /**
       * ⚠️ CE QUE CETTE PRÉMISSE MESURE VRAIMENT (n°109 — le thème de la
       * tranche, appliqué à elle-même). Son texte disait « le plafond est
       * saturé — sans quoi il n'y a rien à évincer », et il promettait deux
       * choses fausses : il n'y a plus d'éviction, et sur l'arbre RÉPARÉ les
       * loupes tiennent à 5-6/24, donc LEUR plafond n'est pas saturé du tout.
       * Ce que le montage garantit, et qui seul importe, c'est qu'il produit
       * assez d'ancres pour que l'ANCIEN plafond unique eût mordu — sans quoi
       * le cas vedette qu'elle garde serait vert sans avoir rien exercé.
       */
      'prémisse · LE MONTAGE PRODUIT ASSEZ D’ANCRES POUR QUE L’ANCIEN PLAFOND UNIQUE EÛT MORDU (sans quoi le cas vedette serait vert sans rien exercer)',
      `total des ancres ≥ ${apresPose.plafondMax} (l’ancien plafond, commun aux deux populations)`,
      `${apresPose.actifs} actifs dont ${apresPose.aretes} arêtes · budget loupes ${apresPose.plafondMax}${apresPose.plafond ? ' · plafond loupes signalé' : ''} · budget arêtes ${apresPose.aretePlafondMax}${apresPose.aretePlafondAtteint ? ' · plafond arêtes signalé' : ''}`,
      apresPose.actifs >= apresPose.plafondMax,
    )
    /**
     * ⚠️ L'IMMUNITÉ NE SE LIT PAS SUR LE MESH DU TRAIT FRAIS, ET C'EST MESURÉ :
     * un trait qui vient d'être posé vit dans un CHUNK, pas sur un mesh
     * individuel — `distincts 0/0` y est le cas NORMAL, pas une dégénérescence.
     * Asserter « distincts > 2 » faisait rougir ce cas sur un moteur sain (il
     * exigeait que le trait ait pris une loupe, c'est-à-dire l'INVERSE de
     * l'immunité). Ce que Reda a isolé au gate est ceci : en posant à chaque
     * profondeur, le trait frais est tessellé À SON ÉCHELLE, donc il n'a
     * AUCUN besoin de se ré-ancrer — son `A` reste sous le seuil d'entrée
     * (mesuré 2,4e2 contre 8,4e5, quatre décades de marge) — et l'encre est
     * là. Les deux moitiés se mesurent, et aucune ne parle d'un mesh.
     */
    j.cas(
      'protocole de Reda, branche (a) · zoomer EN POSANT reste SAIN — le témoin d’immunité qu’il a lui-même isolé au gate : le trait frais est à son échelle, donc il ne RÉCLAME rien',
      'encre présente ET `A` du trait frais SOUS le seuil d’entrée (il n’a pas besoin de loupe)',
      `px ${pxPosant} · A ${apresPose.suivi.A < 0 ? 'INJOIGNABLE' : apresPose.suivi.A.toExponential(1)} · seuil ${apresPose.seuilHaut.toExponential(1)}`,
      pxPosant > 0 && apresPose.suivi.A >= 0 && apresPose.suivi.A < apresPose.seuilHaut,
    )

    /* ═══ BRANCHE (b) — descendre SANS poser, dans le dernier trait ═══ */
    const idSuivi = apresPose.suivi.id
    // La branche (b) fait GRANDIR le `A` de T* : la caméra s'éloigne de son
    // origine sans qu'aucun trait frais ne vienne la ramener. Mesuré au
    // diagnostic : A part de 2,4e2 (bien SOUS le seuil 8,4e5 — en posant, T*
    // ne réclame jamais, c'est l'immunité de la branche (a)), et il faut
    // ~4 décades pour franchir le seuil.
    for (let i = 0; i < 10; i++) {
      await zoomAu(page, 850, 300, Math.sqrt(10))
    }
    const sansPoser = await sonde(page, idSuivi)
    const inv = await inventaire(page)
    const pxSansPoser = await pixels(page)
    j.note(`branche (b) SANS POSER · T* A ${sansPoser.suivi.A < 0 ? 'INJOIGNABLE' : sansPoser.suivi.A.toExponential(1)} (seuil ${sansPoser.seuilHaut.toExponential(1)}) · T* ${sansPoser.suivi.loupe ? 'LOUPE' : 'CHAMP'} · ${sansPoser.actifs - sansPoser.aretes}/${sansPoser.plafondMax} loupes · ${sansPoser.aretes}/${sansPoser.aretePlafondMax} arêtes · px ${pxSansPoser}`)
    const ecrasees = inv.filter((e) => e.mesh && e.sommets > 0 && e.distincts <= 2).length
    const injoignables = inv.filter((e) => !e.joignable).length
    j.note(`inventaire · ${inv.length} slots · ${injoignables} à nœud injoignable · ${ecrasees} écrasées (≤ 2 distincts) · A max ${Math.max(...inv.map((e) => e.A)).toExponential(1)}`)

    const premisseReclame = j.cas(
      'prémisse · LE TRAIT SOUS LE CURSEUR RÉCLAME — son `A` dépasse le seuil d’entrée',
      'A du trait suivi > seuilHaut (sinon il n’a aucun besoin de slot, et le cas serait vide)',
      `A ${sansPoser.suivi.A < 0 ? 'INJOIGNABLE' : sansPoser.suivi.A.toExponential(1)} · seuil ${sansPoser.seuilHaut.toExponential(1)}`,
      sansPoser.suivi.A > sansPoser.seuilHaut,
    )

    /* ═══ LE CAS DE LA TRANCHE ═══ */
    /**
     * ⚠️ CE CAS A DÛ ÊTRE RÉÉCRIT, ET LA RAISON VAUT D'ÊTRE DITE (n°104 — une
     * assertion bâtie sur le défaut MEURT le jour où le défaut se ferme). Il
     * exigeait d'abord « le trait obtient sa loupe **ET** au moins une éviction
     * a eu lieu » : c'était supposer que le remède passerait par l'éviction.
     * Le remède retenu (budgets séparés) fait mieux — il supprime le conflit,
     * donc plus AUCUNE éviction n'est nécessaire, et l'ancienne assertion
     * rougissait sur un moteur réparé. La propriété qui compte pour Reda n'a
     * jamais été « quelque chose a été sacrifié », c'est « le trait sous ma
     * pointe est net ».
     */
    j.cas(
      'B27b · LE TRAIT SOUS LE CURSEUR OBTIENT SA LOUPE malgré le plafond (⌛ ROUGE ATTENDU sur 8258e46 : le `break` le refuse, les slots étant tenus par des ARÊTES qui n’ont rien à faire dans ce budget)',
      'le trait suivi porte une loupe',
      `T* ${sansPoser.suivi.loupe ? 'LOUPE' : 'CHAMP (refusé)'} · arêtes ${sansPoser.aretes} · loupes ${sansPoser.actifs - sansPoser.aretes}/${sansPoser.plafondMax}`,
      premisseSat && premisseReclame && sansPoser.suivi.loupe,
    )
    j.cas(
      'B27b · LES DEUX BUDGETS SONT SÉPARÉS — les arêtes ne consomment plus le garde-fou des loupes (le remède SUPPRIME le conflit au lieu de l’arbitrer : aucun mécanisme d’éviction n’est livré, cf. la dette au registre)',
      /**
       * ⚠️ LA GRANDEUR QUI SÉPARE EST LE TOTAL, pas le partage (n°109 : le
       * titre doit promettre ce que l'assertion vérifie ; n°114 : asserter ce
       * qui distingue les deux formules). Une première rédaction assérait
       * « arêtes > 0 ET loupes ≤ leur budget » — vrai AUSSI sous les budgets
       * refusionnés, donc un titre qui ment. Ce qui ne peut arriver QUE si les
       * budgets sont séparés, c'est que le total DÉPASSE l'ancien plafond
       * unique : mesuré 25 arêtes + 5 loupes = 30 > 24. Sous le sabotage de
       * fusion, le total est plafonné à 24 et ce cas TOMBE.
       */
      'le TOTAL dépasse l’ancien plafond unique (impossible sous un budget commun), et les loupes tiennent sous le leur',
      `arêtes ${sansPoser.aretes}/${sansPoser.aretePlafondMax} + loupes ${sansPoser.actifs - sansPoser.aretes}/${sansPoser.plafondMax} = ${sansPoser.actifs} actifs (ancien plafond unique : ${sansPoser.plafondMax})`,
      sansPoser.aretes > 0 && sansPoser.actifs > sansPoser.plafondMax &&
        sansPoser.actifs - sansPoser.aretes <= sansPoser.plafondMax,
    )
    /**
     * ⚠️ LE CAS QUI GARDE LE HUD — et il n'existait pas, ce qui laissait le
     * correctif le plus visible pour Reda sans aucun témoin. L'overlay
     * affichait `ancresLoupe.size` en face de `LOUPE_MAX` : deux populations,
     * un seul ratio — « 28/24 actives » sur CET arbre, « 24/24 » sur celui
     * d'avant (le plafond unique y bride le total) — là où rien ne sature,
     * les loupes n'occupant que 5-6 slots. Un tel
     * défaut est INVISIBLE à toute assertion structurelle — la sonde, elle,
     * était juste. On lit donc la ligne elle-même, ouverte par la touche `d`.
     * L'oracle est l'HOMOGÉNÉITÉ : ce qui est affiché face au plafond des
     * loupes doit EXCLURE les arêtes, et la somme des deux comptes affichés
     * doit rendre exactement le total de la sonde.
     *
     * ⚠️ **LE CONTRAT DE CES DEUX COMPTES, lisible depuis le banc comme depuis
     * le code** : ils sont PUBLIÉS par `refreshVisible` et non recomptés dans
     * `debug.frame(…)`, qui tourne à chaque frame — donc ils **VIEILLISSENT à
     * caméra immobile**, exactement comme `loupeVus`/`loupePireA`. Un chiffre
     * figé après un ⌘Z ou une pose longue est le CONTRAT, pas un bug ; la
     * prochaine passe caméra-sale rafraîchit, et `retirerLoupes()` les remet à
     * ZÉRO avec les deux drapeaux. Ce cas lit donc le HUD APRÈS une passe
     * caméra-sale (la branche (b) vient de zoomer dix fois), jamais au repos.
     */
    const hud = await hudLoupe(page)
    j.cas(
      'B27b · LE HUD DIT LA VÉRITÉ À REDA — le compte affiché face au plafond des loupes EXCLUT les arêtes (⌛ ROUGE ATTENDU sur 8258e46 : la ligne y dit « 24/24 actives » — MESURÉ, format d’avant la tranche, et le plafond y paraît saturé alors que les loupes n’en occupent que 5-6)',
      'ligne « n/24 loupes · m/256 arêtes » avec n + m === actifs de la sonde, et n ≤ plafond des loupes',
      hud.couples === null ? `format non reconnu → « ${hud.ligne} »` : `« ${hud.ligne} » · n+m = ${hud.couples.loupes + hud.couples.aretes} · actifs ${sansPoser.actifs}`,
      hud.couples !== null &&
        hud.couples.loupes + hud.couples.aretes === sansPoser.actifs &&
        hud.couples.loupes <= hud.couples.plafondL,
    )
    j.cas(
      'B27b · le budget des ARÊTES ne sature pas sur le montage le plus profond du dépôt — sa crête MESURÉE est 25 ici et 55 au double de paliers (elle suit le nombre de traits posés, pas les étages : il n’y a pas de crête naturelle, d’où un plafond de COÛT)',
      '`aretePlafondAtteint` faux',
      `arêtes ${sansPoser.aretes}/${sansPoser.aretePlafondMax} · saturé ${sansPoser.aretePlafondAtteint}`,
      sansPoser.aretePlafondAtteint === false,
    )
    j.cas(
      'B27b · l’encre reste PRÉSENTE au fond du zoom — la contre-épreuve de la campagne (évincer AVANT d’avoir réparé la loupe profonde rendait px 0 : c’est ce qui a imposé l’ordre des deux tranches)',
      'px > 0 sur la vue saturée d’encre',
      `px ${pxSansPoser}`,
      pxSansPoser > 0,
    )

    /* ═══ NON-BATTEMENT (n°33) — la politique ne doit pas faire tourner les
     * slots en rond. `retess` ne verrait PAS un battement de seuil : ce sont
     * `poses`/`rendus` qui le disent, et ils ne se lisent que sur une POSE
     * LONGUE, en millisecondes réelles. ═══ */
    const avant = await sonde(page, idSuivi)
    await dodo(page, 3000)
    await dodo(page, 3000)
    const apres = await sonde(page, idSuivi)
    j.note(`pose longue 6 s · poses ${avant.poses} → ${apres.poses} · rendus ${avant.rendus} → ${apres.rendus} · arêtes ${avant.aretes} → ${apres.aretes}`)
    j.cas(
      'B27b · AUCUN BATTEMENT DE SLOTS à caméra immobile — la politique converge au lieu de faire tourner les loupes en rond (n°33 : un livelock est masqué par le budget de temps)',
      'poses et rendus STABLES sur 6 s réelles',
      `poses +${apres.poses - avant.poses} · rendus +${apres.rendus - avant.rendus}`,
      apres.poses === avant.poses && apres.rendus === avant.rendus,
    )

    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
