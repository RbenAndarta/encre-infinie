/**
 * BANC DE LA LOUPE AU NŒUD (T-B27a — la moitié restante de la dette B15,
 * mesurée vivante par la campagne B27 § 2b).
 *
 * LE DÉFAUT QU'IL ÉPINGLE : l'ancre d'une loupe ordinaire venait
 * d'`ancreGrille()` — la pose COMPOSÉE de racine — pendant que la géométrie
 * clippée, `optionsEcran` et `layoutStroke` travaillent dans les unités du
 * NŒUD DU TRAIT. Pour un trait profond, la fenêtre de clip ne contenait
 * jamais le trait : loupe VIDE, l'encre remplacée par le fond À L'INSTANT où
 * la loupe se pose (mesuré : px 15 242 → 0 au cran zoomₐ 10^3,5).
 *
 * L'ORACLE : LA TRAVERSÉE COMPLÈTE d'un trait profond — champ → loupe →
 * arête — au suivi de bord, avec le PIXEL CONTINU à chaque cran (l'encre ne
 * disparaît à aucun relais) et l'état STRUCTUREL au moment loupé (mesh non
 * dégénéré). Sur l'arbre d'avant T-B27a, la traversée casse au cran de la pose
 * de loupe — le rouge du témoin.
 *
 * ⚠️ **LE SEUIL DE DÉGÉNÉRESCENCE EST « > 2 », PAS « > 6 »** — l'en-tête a
 * porté « > 6 » pendant un temps, résidu d'un recalibrage, alors que
 * l'assertion a toujours testé « > 2 » (motif n°109/116 : un titre qui promet
 * autre chose que ce que le cas vérifie). Le chiffre vient des mesures du même
 * chantier : DÉGÉNÉRÉ = 2/4 (l'inventaire des 24 slots saturés de la campagne
 * B27), SAIN = 4/4, 5/4, 6/4 sur les quatorze crans réparés d'ici. La
 * définition B25 « distincts ≤ ~6 » est celle de l'inventaire SATURÉ, où tout
 * était mort ; l'appliquer ici évincerait en priorité les loupes que cette
 * tranche vient de réparer. À corriger AUSSI dans le critère d'éviction de
 * T-B27b, qui hérite de ce chiffre.
 *
 * DEUX MONTAGES, et le second n'est pas un bonus : la tranche a un SECOND
 * défaut, de course celui-là (N-1). Le premier montage est MINIMAL (2 étages
 * posés — le plafond de 24 n'est PAS le sujet de cette tranche-ci, c'est
 * T-B27b) : `?seed=1`, persistance coupée. Le second est DENSE (`?seed=8000`)
 * et sa densité est load-bearing : c'est elle qui fait survivre une loupe à
 * une bascule de branche, donc elle seule qui permet d'exercer la course.
 * Chacun ouvre sa page et la referme ; leurs conditions sont incompatibles.
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'

const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 4)
}

/** Zoom d'un facteur au POINT donné (le pivot du cran). */
const zoomAu = async (page, px, py, facteur) => {
  await page.evaluate(([x, y, f]) => { window.__encre.camera.zoomAtDirect(x, y, f) }, [px, py, facteur])
  await dodo(page, 240)
}

/** L'encre à l'écran (bande large), par l'EXPORT (n°121). */
const pixels = (page) =>
  page.evaluate(async () => {
    const E = window.__encre
    const r = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!r.ok) return -1
    const fond = E.exportPixel(2, 2)
    let n = 0
    for (let y = 150; y < 650; y += 4) for (let x = 340; x < 1240; x += 4) {
      const q = E.exportPixel(x, y)
      if (q && Math.max(Math.abs(q[0] - fond[0]), Math.abs(q[1] - fond[1]), Math.abs(q[2] - fond[2])) > 24) n++
    }
    return n
  })

/** Le BORD encre/fond sur la colonne x=850 — le pivot du cran suivant (le
 * geste réel de la campagne : l'œil suit le bord du trait qu'il sur-zoome). */
const bord = (page) =>
  page.evaluate(async () => {
    const E = window.__encre
    const r = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!r.ok) return null
    const fond = E.exportPixel(2, 2)
    const estEncre = (q) => q && Math.max(Math.abs(q[0] - fond[0]), Math.abs(q[1] - fond[1]), Math.abs(q[2] - fond[2])) > 24
    let dernier = null
    for (let y = 100; y < 700; y += 2) {
      const e = estEncre(E.exportPixel(850, y))
      if (dernier !== null && e !== dernier) return y
      dernier = e
    }
    return null
  })

/** L'état du trait suivi : régime (champ/loupe/arête) + la santé du mesh. */
const etatSuivi = (page, id) =>
  page.evaluate((i) => {
    const E = window.__encre
    const s = E.strokes[i]
    const re = E.reancrage()
    let distincts = 0
    let sommets = 0
    if (s?.mesh?.geometry) {
      const p = s.mesh.geometry.positions
      sommets = p.length / 2
      const vus = new Set()
      for (let k = 0; k < p.length; k++) vus.add(p[k])
      distincts = vus.size
    }
    return {
      loupe: s.loupe === true,
      // Un seul trait sous loupe dans ce montage : le compte d'arêtes actives
      // dit le régime du suivi sans sonde par-trait.
      arete: s.loupe === true && re.aretes > 0,
      sommets,
      distincts,
      /**
       * ⚠️ `null`, JAMAIS UNE SENTINELLE NUMÉRIQUE. Cette lecture rendait `-1`
       * quand `poserVue` refuse — et ce `-1` passait pour « zoomₐ 10^-1,0 » :
       * il entrait dans le filtre de domaine, dans `zaMax` et dans le test de
       * butée. Un instrument qui ne voit plus son sujet doit CRIER, pas rendre
       * un nombre plausible (n°126). Le cas de prémisse ci-dessous le lit.
       */
      log10za: (() => {
        const c = E.camera
        if (!c.poserVue(s.nd ?? 0)) return null
        return Math.log10(c.vueZoom / s.drawZoom)
      })(),
      /** Le seuil de bascule vers l'ARÊTE, en log10 de zoomₐ, DÉRIVÉ de la
       * constante que le moteur publie (`exigeExact` compare `zoomₐ` à
       * `2^SEUIL_EXACT`) — et non recopié d'un commentaire. */
      log10SeuilArete: re.seuilExact * Math.log10(2),
    }
  }, id)

await jouer('BANC — la loupe vit dans le nœud de son trait (T-B27a, B15/B27)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1' })
  try {
    /* — le montage : un trait PROFOND (étage 2), né en posant — */
    const tracer = async () => { await geste(cdp, segment(400, 300, 880, 300, 12), { type: 'pen' }); await dodo(page, 300) }
    await zoomAu(page, 850, 500, 1e4)
    await tracer()
    await zoomAu(page, 850, 500, 1e6)
    await tracer()
    const depart = await page.evaluate(() => {
      const E = window.__encre
      const s = E.strokes.filter((x) => !x.deleted).pop()
      return { id: s.id, nd: s.nd ?? 0, etage: E.etageCam().etage, drawZoom: s.drawZoom }
    })
    const premisse = j.cas(
      'prémisse · le trait suivi est PROFOND (né en posant, à son échelle)',
      'nd > 0, étage ≥ 1',
      `id ${depart.id} · nd ${depart.nd} · étage ${depart.etage}`,
      depart.nd > 0 && depart.etage >= 1,
    )
    if (!premisse) return

    /* — LA TRAVERSÉE : champ → loupe → arête, au suivi de bord — */
    const crans = []
    let pivotY = 300
    for (let i = 0; i < 26; i++) {
      const b = await bord(page)
      if (b !== null) pivotY = b
      await zoomAu(page, 850, pivotY, Math.sqrt(10))
      const px = await pixels(page)
      const s = await etatSuivi(page, depart.id)
      const regime = s.arete ? 'arete' : s.loupe ? 'loupe' : 'champ'
      crans.push({ i, px, regime, distincts: s.distincts, sommets: s.sommets, za: s.log10za })
      j.note(`cran ${i} · zoomₐ ${s.log10za === null ? 'INJOIGNABLE' : `10^${s.log10za.toFixed(1)}`} · ${regime} · px ${px}${s.sommets ? ` · distincts ${s.distincts}/${s.sommets}` : ''}`)
      // L'INSTRUMENT A PERDU SON SUJET : on ARRÊTE la traversée. Continuer
      // mesurerait des crans dont on ne sait plus dire le zoomₐ, et le cas de
      // prémisse ci-dessous le dira à voix haute (n°126).
      if (s.log10za === null) break
      // LA BUTÉE : quand le zoomₐ n'avance plus d'un demi-cran, la caméra est
      // au plafond du document — mesurer au-delà rejouerait le même état.
      if (crans.length >= 2 && Math.abs(crans[crans.length - 1].za - crans[crans.length - 2].za) < 0.1) break
      if (s.arete && crans.filter((c) => c.regime === 'arete').length >= 3) break
    }
    const injoignables = crans.filter((c) => c.za === null)
    const premisseJoignable = j.cas(
      'prémisse · le nœud du trait suivi reste JOIGNABLE à chaque cran — l’instrument voit encore son sujet',
      '0 cran à `poserVue` refusé (un refus rendrait le zoomₐ, donc le domaine et la butée, indéfinissables)',
      injoignables.length === 0 ? `0 sur ${crans.length} crans` : `${injoignables.length} INJOIGNABLE(S), premier au cran ${injoignables[0].i}`,
      injoignables.length === 0,
    )
    const regimes = [...new Set(crans.map((c) => c.regime))]
    const zaMax = premisseJoignable ? Math.max(...crans.map((c) => c.za)) : NaN
    /** La butée, LISIBLE même quand elle n'existe pas : `NaN.toFixed(1)` rend
     * « NaN » dans les lignes `attendu`, c'est-à-dire dans ce qu'un lecteur
     * pressé regarde en premier. Une grandeur indéfinie le dit en toutes
     * lettres, avec sa raison. */
    const butee = () => (Number.isNaN(zaMax) ? 'INDÉFINIE (prémisse de joignabilité tombée)' : `10^${zaMax.toFixed(1)}`)
    // Le seuil d'ARÊTE, DÉRIVÉ de la constante publiée par le moteur — pas
    // recopié d'un commentaire (n°116 : un chiffre en prose décrit la version
    // qu'on a mesurée, celui-ci suit `SEUIL_EXACT` si elle bouge).
    const seuilArete = (await etatSuivi(page, depart.id)).log10SeuilArete
    /**
     * LE DOMAINE DE LA TRANCHE : jusqu'à zoomₐ 10^10 — SEPT décades de régime
     * loupe au-delà du point de mort d'avant (10^3,5). Le résidu au-dessus
     * (~10^10,5 → la butée ~10^11) est LA LOI CONNUE de l'ÉTENDUE (constat
     * n°23 : un segment droit clippé reste UN quad, jamais redécoupé — son
     * étendue écran ~10^15 px passe le mur f32 GPU) : c'est le sujet de
     * B21/B22, porté par le cas ⌛ dessous, PAS par cette tranche.
     */
    const domaine = crans.filter((c) => c.za !== null && c.za <= 10.0)
    const mortsDomaine = domaine.filter((c) => c.px <= 0)
    j.cas(
      'B27a · LE PIXEL EST CONTINU jusqu’à zoomₐ 10^10 — l’encre ne disparaît plus à la pose de la loupe (⌛ ROUGE ATTENDU sur l’arbre nu : px 0 dès zoomₐ 10^3,5)',
      `0 cran mort sur ${domaine.length} (zoomₐ ≤ 10^10)`,
      mortsDomaine.length === 0 ? `0 mort · ${domaine.length} crans · px ~${domaine[domaine.length - 1]?.px}` : `${mortsDomaine.length} MORTS (premier : cran ${mortsDomaine[0].i}, régime ${mortsDomaine[0].regime}, zoomₐ 10^${mortsDomaine[0].za.toFixed(1)})`,
      // ⚠️ GARDÉ PAR LA PRÉMISSE, et c'est le cas VEDETTE : sans elle, une
      // traversée tronquée à deux crans par un nœud injoignable rendrait « 0
      // mort sur 2 » — un vert parfaitement crédible pendant que le run est
      // rouge à côté. Un domaine vide ou amputé ne prouve pas la continuité
      // (n°101 : un compte sur un ensemble réduit ment dans le sens flatteur).
      mortsDomaine.length === 0 && premisseJoignable,
    )
    // ⚠️ LA BANDE ANNONCÉE, ET ELLE SEULE : filtrer TOUS les crans faisait
    // absorber par ce cas les morts de B27a (sur le nu, il étiquetait
    // « ROUGE CONNU (B21) » une alarme qui appartenait à l'autre dette). Une
    // alarme attribuée à la mauvaise dette est pire qu'une alarme absente.
    const morts = crans.filter((c) => c.za !== null && c.za > 10.0 && c.px <= 0)
    j.cas(
      'B21 · l’UNI de l’intérieur du trait tient jusqu’à la BUTÉE — le quad non-redécoupé passe le mur de l’étendue avant',
      `0 cran mort entre 10^10 et la butée (${butee()})`,
      morts.length === 0 ? `0 mort au-dessus de 10^10` : `premier mort à zoomₐ 10^${morts[0].za.toFixed(1)} (loi n°23 : étendue ~10^15 px écran)`,
      morts.length === 0,
      { dette: 'B21' },
    )
    /**
     * ⚠️ CE CAS ASSERTAIT UNE TAUTOLOGIE : `regime` est une fonction TOTALE
     * (`arete|loupe|champ`), donc « les régimes traversés » ne peut pas tomber
     * sur ce que le titre promet, et le « ~10^14,4 » de l'attendu n'était
     * mesuré nulle part — recopié d'un carnet (n°109 + n°116). La grandeur qui
     * SÉPARE vraiment « pas de trou » de « trou », c'est la comparaison des
     * DEUX nombres, tous deux publiés ici : la butée MESURÉE du document et le
     * seuil d'arête DÉRIVÉ de `SEUIL_EXACT`. Le cas tombe désormais si la
     * butée franchit le seuil sans qu'aucune arête ne prenne le relais — ce
     * qui est exactement la fenêtre sans régime que la tranche exclut.
     */
    const areteVue = regimes.includes('arete')
    j.cas(
      'B27a · champ → loupe traversés, et AUCUNE fenêtre sans régime au-dessus : ou bien la butée du document tombe SOUS le seuil d’arête (l’arête est alors inatteignable ici), ou bien une arête a réellement pris le relais',
      `butée mesurée < seuil d’arête dérivé de SEUIL_EXACT (10^${seuilArete.toFixed(1)}), OU régime « arete » observé`,
      `${regimes.join(' → ')} · butée ${butee()} · seuil d’arête 10^${seuilArete.toFixed(1)} · arête ${areteVue ? 'OUI' : 'non'}`,
      regimes.includes('champ') && regimes.includes('loupe') && zaMax > 10.0 &&
        (zaMax < seuilArete || areteVue),
    )
    const loupes = crans.filter((c) => c.regime === 'loupe' && c.sommets > 0 && c.za !== null && c.za <= 10.0)
    j.cas(
      'B27a · au régime LOUPE, le quad est VIVANT — positions distinctes > 2 (l’écrasé f32 de la campagne rendait 2/4)',
      'tous les crans loupés du domaine à distincts > 2',
      loupes.length === 0 ? 'AUCUN cran loupé avec mesh' : loupes.map((c) => `${c.distincts}/${c.sommets}`).join(' '),
      loupes.length > 0 && loupes.every((c) => c.distincts > 2),
    )
    /* — CP : le comparateur sait rendre zéro (il sépare encre et vide) — */
    await page.evaluate(() => window.__encre.teleporter(0, 1e6, 1e6, 1))
    await dodo(page, 600)
    const pxVide = await pixels(page)
    j.cas(
      'CP · loin de toute encre, le comparateur voit du VIDE',
      'px > 0 hors de l’encre (un comparateur aveugle au vide dirait oui)',
      `px ${pxVide}`,
      pxVide > 0,
      { contrePreuve: true },
    )
    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }

  /* ═══ N-1 — LA COURSE DU NŒUD INJOIGNABLE (finition de la tranche) ═══
   *
   * `optionsEcran` écrit la fenêtre de clip PAR EFFET DE BORD, et il tessèle
   * AUSSI hors de la passe `refreshVisible` : depuis `retessVisible` (chaque
   * frame, hors `camera.dirty`, sans garde de nœud) et depuis la FILE de
   * montage. Or le contrat de `poserVue` laisse `vueZoom` au nœud
   * PRÉCÉDEMMENT posé quand il refuse — sans test du refus, la fenêtre se
   * calcule au zoom d'un AUTRE repère (famille n°51 : un état lu des frames
   * après avoir été demandé).
   *
   * CHAQUE PIÈCE DU MONTAGE EST LOAD-BEARING, et c'est mesuré, pas supposé :
   *  - PIVOT DANS L'ENCRE (850, 300) : un pivot excentré pose une loupe VIDE
   *    (mesuré : `mesh false`, `vides 1`) et le cas serait vert par vacuité —
   *    la n°101 par la porte de service ;
   *  - DOCUMENT DENSE (`?seed=8000`) : c'est LA condition qui fait survivre la
   *    loupe à la bascule. En `?seed=1`, la purge de `refreshVisible` rend la
   *    loupe dans la frame même (mesuré : `actifs` 1 → 0, `loupe` false) et
   *    rien n'est exercé ; en dense, `farMode` épingle tout `mounted`
   *    (`s.epoch = epoch`, branche tuiles) et le trait reste vivant ;
   *  - DÉZOOM D'UN SEUL COUP : la caméra remonte hors de la branche du trait,
   *    `chaine(node, nd)` rend null, `poserVue` refuse.
   *
   * ROUGE MESURÉ sur l'arbre d'avant ce correctif (mêmes montage, mêmes
   * gestes) : `retess` 0 → 1 et le mesh passe de 4 sommets (le quad clippé) à
   * 200 — le trait ENTIER re-tessellé, la fenêtre calculée au zoom résiduel de
   * la RACINE, donc géante ; et rien ne la répare tant que le nœud reste
   * injoignable. VERT : 0 sommet, la fenêtre marquée « pas posée ».
   */
  const b = await ouvrir({ query: '?seed=8000' })
  try {
    const tracer = async () => { await geste(b.cdp, segment(400, 300, 880, 300, 12), { type: 'pen' }); await dodo(b.page, 300) }
    await zoomAu(b.page, 640, 400, 1e4)
    await tracer()
    await zoomAu(b.page, 640, 400, 1e6)
    await tracer()
    const cible = await b.page.evaluate(() => {
      const E = window.__encre
      const s = E.strokes.filter((x) => !x.deleted).pop()
      return { id: s.id, nd: s.nd ?? 0 }
    })
    /** L'état structurel du trait suivi + la joignabilité de SON nœud. */
    const etatN1 = () => b.page.evaluate((i) => {
      const E = window.__encre
      const s = E.strokes[i]
      const re = E.reancrage()
      return {
        loupe: s?.loupe === true,
        sommets: s?.mesh?.geometry ? s.mesh.geometry.positions.length / 2 : 0,
        joignable: E.camera.poserVue(s?.nd ?? 0),
        actifs: re.actifs,
        retess: re.retess,
      }
    }, cible.id)
    let av = await etatN1()
    for (let k = 0; k < 22 && !(av.loupe && av.sommets > 0); k++) {
      await zoomAu(b.page, 850, 300, Math.sqrt(10))
      av = await etatN1()
    }
    j.note(`N-1 · avant bascule · loupe ${av.loupe} · sommets ${av.sommets} · joignable ${av.joignable} · retess ${av.retess}`)
    const premisseA = j.cas(
      'prémisse N-1 · un trait PROFOND porte une loupe AVEC géométrie, son nœud est joignable',
      'loupe posée, sommets > 0, nœud joignable',
      `loupe ${av.loupe} · sommets ${av.sommets} · joignable ${av.joignable}`,
      av.loupe && av.sommets > 0 && av.joignable,
    )
    // LE DÉZOOM D'UN SEUL COUP — `zoomAtDirect` pose la valeur RENDUE (n°100),
    // donc la caméra a réellement changé d'étage à la frame suivante.
    await b.page.evaluate(() => { window.__encre.camera.zoomAtDirect(640, 400, 1e-30) })
    await frame(b.page, 4)
    const ap = await etatN1()
    j.note(`N-1 · après bascule · loupe ${ap.loupe} · sommets ${ap.sommets} · joignable ${ap.joignable} · retess ${ap.retess}`)
    const premisseB = j.cas(
      'prémisse N-1 · la course est RÉELLEMENT exercée : le nœud est devenu INJOIGNABLE et la loupe a SURVÉCU à la purge',
      'joignable false, loupe encore posée (sinon `optionsEcran` n’est jamais rappelé — cas vide)',
      `joignable ${ap.joignable} · loupe ${ap.loupe} · actifs ${ap.actifs}`,
      ap.joignable === false && ap.loupe,
    )
    /**
     * ⚠️ `retess` FAIT PARTIE DU VERDICT, et pas seulement de la ligne de
     * mesure : c'est LA seconde grandeur qui discrimine (0 → 0 ici contre
     * 0 → 1 sans le repli), et un cas qui l'imprime sans l'asserter resterait
     * vert le jour où un chemin rendrait les mêmes 0 sommets EN re-tessellant
     * — la n°114 (« la grandeur à asserter est celle qui SÉPARE les deux
     * formules, pas celle qui saute aux yeux »).
     */
    j.cas(
      'N-1 · nœud INJOIGNABLE : la loupe ne pose AUCUNE géométrie tessellée au zoom d’un autre repère, ET n’en re-tessèle aucune (⌛ ROUGE ATTENDU sans le repli : 4 → 200 sommets, retess 0 → 1)',
      '0 sommet posé et 0 re-tessellation pendant que `poserVue(s.nd)` refuse',
      `sommets ${ap.sommets} · retess ${av.retess} → ${ap.retess}`,
      premisseA && premisseB && ap.sommets === 0 && ap.retess === av.retess,
    )
    j.cas('aucune erreur de page (montage N-1)', '0 pageerror', b.erreurs.length === 0 ? '0' : b.erreurs.slice(0, 3).join(' | '), b.erreurs.length === 0)
  } finally {
    await b.fermer()
  }
})
