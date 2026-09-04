/**
 * BANC DE LA COPIE DE SECOURS (tas 2, A27a).
 *
 * CE QU'IL PROUVE. Supprimer un document en prend d'abord une copie SUR LE
 * DISQUE, cette copie SURVIT À LA SESSION, et une suppression qui ÉCHOUE ne
 * détruit pas la copie précédente. La copie de bascule (7.4) vit en mémoire
 * (`__encre.encreCopie()`) : l'onglet se ferme, elle disparaît. Pour la bascule
 * c'est sans conséquence — le document quitté reste dans sa base. Pour la
 * SUPPRESSION, qui détruit, l'argument ne tient plus, et c'est exactement ce
 * que le cas « survie au rechargement » mesure : lui seul distingue une réserve
 * sur disque d'une variable de session.
 *
 * ⚠️ IL TOURNE SANS `?seed=` — la persistance y est coupée
 * (`galerieIndisponible('mode banc (?seed=), la persistance est coupée')`), et
 * un banc de persistance joué sous `?seed=` mesurerait le vide en étant vert.
 * Le contexte Playwright fournit une IndexedDB VIERGE et ÉPHÉMÈRE : le document
 * de Reda, qui vit dans son profil Chrome, n'est jamais touché. Technique
 * copiée du second `jouer` de `banc-api.mjs` et de `banc-pannes-persistance`.
 *
 * OÙ IL LIT. Trois instruments, jamais un seul :
 *   • le DOCUMENT (`__encre.strokes`) — c'est lui qui dit « trois traits »,
 *     jamais la vignette ni l'index de la Galerie, qui peuvent être périmés
 *     (leçon n°48) ;
 *   • le DISQUE, par `__encre.secoursOps.info()`, qui rouvre la base de secours
 *     à chaque appel — et RELU APRÈS RECHARGEMENT, ce qui est la seule preuve
 *     qui compte ;
 *   • le DOM du toast — ce que Reda VOIT au moment où il supprime (leçon n°93).
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'

/** Le compte de traits posés dans le document sacrifié. C'est LA grandeur qui
 * distingue « une copie » de « une copie DU BON document » : un nombre que
 * seule la base supprimée porte. */
const TRAITS = 3
/** Le document dont la suppression sera BLOQUÉE — un compte DIFFÉRENT du
 * précédent, sans quoi « la réserve n'a pas bougé » serait indiscernable de
 * « la réserve a été écrasée par une copie qui lui ressemble ». */
const TRAITS_BLOQUE = 2
/** Et celui qu'on supprime APRÈS l'échec, pour prouver que la réserve se remet
 * bien à jour — un abandon ne doit pas coincer la mécanique. */
const TRAITS_APRES = 1
/** Les deux documents des suppressions CROISÉES — deux comptes de plus, tous
 * distincts : c'est le seul moyen de dire LAQUELLE des copies la réserve porte. */
const TRAITS_CROISE_A = 4
const TRAITS_CROISE_B = 5
/** Débounce de `persist` (`persist.ts`), en ms. On attend toujours plus que lui
 * avant de conclure sur le disque : conclure plus tôt mesurerait le minuteur. */
const DEBOUNCE_MS = 800

const etatGalerie = (page) => page.evaluate(() => window.__encre.galerie())
const info = (page) => page.evaluate(() => window.__encre.secoursOps.info())
const oublier = (page) => page.evaluate(() => window.__encre.secoursOps.oublier())
/** Traits VIVANTS du document en mémoire — la vérité document. */
const traitsVivants = (page) =>
  page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
const toastVu = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('toast')
    return { visible: el !== null && el.classList.contains('visible'), texte: el === null ? '' : (el.textContent ?? '') }
  })

/**
 * UNE CONNEXION TENUE SUR UNE BASE — c'est ce qui fait échouer un
 * `deleteDatabase` par `onblocked`, exactement comme un second onglet ouvert
 * sur le même document. Une connexion NUE (sans `onversionchange` qui la
 * referme), sinon le navigateur la fermerait tout seul et rien ne bloquerait.
 */
const tenirBase = (page, base) =>
  page.evaluate(
    (b) =>
      new Promise((r) => {
        const req = indexedDB.open(b)
        req.onsuccess = () => {
          window.__tenues = window.__tenues ?? {}
          window.__tenues[b] = req.result
          r(true)
        }
        req.onerror = () => r(false)
      }),
    base,
  )
/** Relâche UNE base, ou toutes si aucune n'est nommée. Les suppressions
 * croisées en tiennent deux à la fois et n'en relâchent qu'une. */
const relacherBase = (page, base = null) =>
  page.evaluate((b) => {
    const t = window.__tenues ?? {}
    for (const nom of b === null ? Object.keys(t) : [b]) {
      if (t[nom]) {
        t[nom].close()
        delete t[nom]
      }
    }
  }, base)
/** Les bases RÉELLEMENT présentes — la seule façon de dire « ce document est
 * détruit » sans passer par le catalogue, qui n'en est que le reflet. */
const basesPresentes = (page) =>
  page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))
/** Attend qu'une entrée quitte le catalogue, SANS jeter si elle reste : un cas
 * qui expire doit rendre un verdict lisible, pas faire tomber le banc entier. */
async function attendreRetrait(page, id, ms = 8000) {
  const t0 = Date.now()
  for (;;) {
    const g = await etatGalerie(page)
    if (!g.docs.some((d) => d.id === id)) return true
    if (Date.now() - t0 > ms) return false
    await page.waitForTimeout(250)
  }
}

/** Crée un document, y pose `n` traits, revient au document `retour`. Rend son
 * entrée de catalogue. */
async function documentJetable(page, cdp, n, retour, j, etiquette) {
  await page.evaluate(() => window.__encre.galerieOps.nouveau())
  await frame(page, 3)
  const gal = await etatGalerie(page)
  const id = gal.courant
  const e = gal.docs.find((d) => d.id === id) ?? null
  for (let i = 0; i < n; i++) {
    await geste(cdp, segment(300 + i * 90, 260, 380 + i * 90, 520, 20, 0.6))
    await frame(page, 2)
  }
  const poses = await traitsVivants(page)
  j.cas(
    `prémisse · ${etiquette} : ${n} trait(s) posé(s) dans un document neuf (vérité DOCUMENT)`,
    `${n} trait(s) vivant(s), base propre`,
    `${poses} trait(s) · base ${e?.base}`,
    poses === n && typeof e?.base === 'string' && e.base.length > 0,
  )
  await page.evaluate(() => window.__encre.flushEcritures())
  await page.waitForTimeout(DEBOUNCE_MS + 400)
  await page.evaluate((r) => window.__encre.galerieOps.ouvrir(r), retour)
  await frame(page, 3)
  return e
}

await jouer('BANC — la copie de secours survit à la session, et la suppression en prend une', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
  let aRanger = []
  try {
    /* ══ PRÉMISSE 1 — la persistance est VIVANTE dans cet onglet ══ */
    const ecr = await page.evaluate(() => window.__encre.ecriture())
    j.cas(
      'prémisse · cet onglet DÉTIENT le verrou d’écriture (sans quoi tout ce qui suit serait vert sur un document qui ne s’écrit pas)',
      'enabled = true, verrou = true, base nommée',
      `enabled ${ecr.enabled} · verrou ${ecr.verrou} · base ${ecr.base}`,
      ecr.enabled === true && ecr.verrou === true && typeof ecr.base === 'string' && ecr.base.length > 0,
    )
    const galDepart = await etatGalerie(page)
    j.cas(
      'prémisse · la Galerie est vivante et porte le document adopté',
      'index vivant, un document courant',
      `indexVivant ${galDepart.indexVivant} · courant ${galDepart.courant} · ${galDepart.docs.length} doc(s)`,
      galDepart.indexVivant === true && galDepart.courant !== null && galDepart.docs.length >= 1,
    )

    /* ══ PRÉMISSE 2 — la réserve est VIDE au départ ══ */
    const avant = await info(page)
    j.cas(
      'prémisse · aucune copie de secours en réserve au départ (sans quoi l’oracle ne prouverait rien)',
      'null',
      JSON.stringify(avant),
      avant === null,
    )

    /* ══ LE GESTE — un second document, trois traits, retour, suppression ══ */
    const idDepart = galDepart.courant
    const sacrifie = await documentJetable(page, cdp, TRAITS, idDepart, j, 'document sacrifié')
    aRanger.push(sacrifie)
    const galRetour = await etatGalerie(page)
    j.cas(
      'retour au document de départ (le document à supprimer n’est plus le courant)',
      `courant = ${idDepart}`,
      `courant ${galRetour.courant}`,
      galRetour.courant === idDepart,
    )

    await page.evaluate((id) => window.__encre.galerieOps.supprimer(id), sacrifie.id)
    await frame(page, 3)
    const galApres = await etatGalerie(page)
    const annonce = await toastVu(page)
    j.cas(
      'le document est RÉELLEMENT supprimé du catalogue',
      'l’entrée a disparu',
      `${galApres.docs.length} doc(s) · sacrifié présent ${galApres.docs.some((d) => d.id === sacrifie.id)}`,
      !galApres.docs.some((d) => d.id === sacrifie.id),
    )
    j.cas(
      'et le toast NOMME la copie (Reda ne doit pas apprendre par l’inspecteur qu’il en reste une)',
      'un toast visible disant « supprimé » ET « copie de secours »',
      `${annonce.visible ? `« ${annonce.texte} »` : 'aucun toast visible'}`,
      annonce.visible === true && /supprim/i.test(annonce.texte) && /copie de secours/i.test(annonce.texte),
    )

    /* ══ L'ORACLE — la copie nomme la base détruite et compte ses traits ══ */
    const copie = await info(page)
    j.cas(
      'la réserve porte une copie qui NOMME la base détruite',
      `base = ${sacrifie.base} · nom = ${sacrifie.nom}`,
      JSON.stringify(copie),
      copie !== null && copie.base === sacrifie.base && copie.nom === sacrifie.nom,
    )
    j.cas(
      `… et elle compte ${TRAITS} traits — c’est ce compte qui prouve que c’est une copie DU BON document`,
      `traits = ${TRAITS}`,
      String(copie?.traits),
      copie !== null && copie.traits === TRAITS,
    )
    j.cas(
      '… et elle est datée (une réserve sans date ne se raconte pas)',
      'quand ≈ maintenant (moins de 5 min)',
      copie === null ? 'aucune' : `il y a ${Math.round((Date.now() - copie.quand) / 1000)} s`,
      copie !== null && Math.abs(Date.now() - copie.quand) < 300000,
    )

    /* ══ LA SURVIE À LA SESSION — le seul cas que la copie en mémoire ratait ══ */
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, {
      timeout: 20000,
    })
    await frame(page, 3)
    const apresReload = await info(page)
    j.cas(
      'LA COPIE SURVIT AU RECHARGEMENT (elle est sur le disque, pas dans une variable de session)',
      `base ${sacrifie.base} · ${TRAITS} traits, après reload`,
      JSON.stringify(apresReload),
      apresReload !== null && apresReload.base === sacrifie.base && apresReload.traits === TRAITS,
    )
    const copieMemoire = await page.evaluate(() => window.__encre.encreCopie())
    j.cas(
      '… là où la copie EN MÉMOIRE de la bascule, elle, est bien partie avec la session (la différence que la tranche paie)',
      'encreCopie() = null après rechargement',
      JSON.stringify(copieMemoire),
      copieMemoire === null,
    )

    /* ══ UNE SUPPRESSION QUI ÉCHOUE NE TOUCHE PAS LA RÉSERVE (constat 2) ══ */
    const galVivante = await etatGalerie(page)
    const bloque = await documentJetable(page, cdp, TRAITS_BLOQUE, galVivante.courant, j, 'document bloqué')
    aRanger.push(bloque)
    const tenue = await tenirBase(page, bloque.base)
    j.cas(
      'prémisse · une connexion NUE est tenue sur la base du document à supprimer (ce que fait un second onglet)',
      'connexion ouverte',
      String(tenue),
      tenue === true,
    )
    await page.evaluate((id) => window.__encre.galerieOps.supprimer(id), bloque.id)
    await frame(page, 3)
    const galBloquee = await etatGalerie(page)
    const refus = await toastVu(page)
    j.cas(
      'la suppression ÉCHOUE et le dit (la base est tenue ailleurs)',
      'un toast « Suppression impossible » et l’entrée toujours au catalogue',
      `${refus.visible ? `« ${refus.texte} »` : 'aucun toast'} · encore listé ${galBloquee.docs.some((d) => d.id === bloque.id)}`,
      refus.visible === true &&
        /Suppression impossible/i.test(refus.texte) &&
        galBloquee.docs.some((d) => d.id === bloque.id),
    )
    const reserveApresEchec = await info(page)
    j.cas(
      'LA RÉSERVE N’A PAS BOUGÉ : le filet du geste destructeur survit au geste qui n’a rien détruit',
      `toujours ${sacrifie.base} · ${TRAITS} traits`,
      JSON.stringify(reserveApresEchec),
      reserveApresEchec !== null &&
        reserveApresEchec.base === sacrifie.base &&
        reserveApresEchec.traits === TRAITS,
    )
    j.cas(
      'contre-preuve n°1 · la lecture d’AVANT le relâchement, soumise au test de la destruction tardive, doit TOMBER',
      `base de la copie = ${bloque.base} (ou ${TRAITS_BLOQUE} traits)`,
      `copie ${reserveApresEchec?.base} · ${reserveApresEchec?.traits} traits`,
      reserveApresEchec !== null &&
        (reserveApresEchec.base === bloque.base || reserveApresEchec.traits === TRAITS_BLOQUE),
      { contrePreuve: true },
    )

    /* ══ … MAIS LA DESTRUCTION TARDIVE, ELLE, GARDE SON FILET ══
     *
     * Relâcher la connexion laisse aboutir le `deleteDatabase` resté en
     * attente : la base MEURT alors pour de bon, après que l'application a dit
     * « suppression impossible ». C'est le seul instant où la copie sert, et
     * c'est celui que le banc mesurait le moins — il jouait le scénario sans
     * regarder ce qu'il produisait. */
    await relacherBase(page)
    const retire = await attendreRetrait(page, bloque.id)
    const bases = await basesPresentes(page)
    const tardif = await toastVu(page)
    const reserveTardive = await info(page)
    j.cas(
      'la base du document « bloqué » est RÉELLEMENT détruite une fois la connexion relâchée (le refus ne l’avait pas sauvée)',
      `${bloque.base} absente des bases`,
      bases.includes(bloque.base) ? 'encore présente' : 'détruite',
      !bases.includes(bloque.base),
    )
    j.cas(
      'et LA COPIE DE CE DOCUMENT-LÀ est publiée : une destruction tardive ne laisse pas le document sans filet',
      `base ${bloque.base} · ${TRAITS_BLOQUE} traits`,
      JSON.stringify(reserveTardive),
      reserveTardive !== null &&
        reserveTardive.base === bloque.base &&
        reserveTardive.traits === TRAITS_BLOQUE,
    )
    j.cas(
      'le catalogue suit la destruction tardive, et elle s’ANNONCE (le panneau ne garde pas la carte d’un document mort)',
      'entrée retirée, toast « supprimé tardivement »',
      `retirée ${retire} · ${tardif.visible ? `« ${tardif.texte} »` : 'aucun toast'}`,
      retire === true && tardif.visible === true && /tardivement/i.test(tardif.texte),
    )

    /* ══ … ET L'ABANDON NE COINCE PAS LA MÉCANIQUE ══ */
    const galApresBlocage = await etatGalerie(page)
    const suivant = await documentJetable(page, cdp, TRAITS_APRES, galApresBlocage.courant, j, 'document suivant')
    aRanger.push(suivant)
    await page.evaluate((id) => window.__encre.galerieOps.supprimer(id), suivant.id)
    await frame(page, 3)
    const reserveSuivante = await info(page)
    j.cas(
      'après un abandon, la réserve se met bien à jour à la suppression SUIVANTE',
      `base ${suivant.base} · ${TRAITS_APRES} trait(s)`,
      JSON.stringify(reserveSuivante),
      reserveSuivante !== null &&
        reserveSuivante.base === suivant.base &&
        reserveSuivante.traits === TRAITS_APRES,
    )

    /* ══ DEUX SUPPRESSIONS QUI SE CROISENT (re-garde 2, G2) ══
     *
     * Il n'y a qu'UNE copie en attente. A est refusée (attente = A), puis B est
     * refusée à son tour (l'attente devient B), puis la fenêtre qui bloquait A
     * se ferme et la destruction de A aboutit. Publier « l'attente » à cet
     * instant publierait la copie de B au nom de A. */
    const galAvantCroise = await etatGalerie(page)
    const croiseA = await documentJetable(page, cdp, TRAITS_CROISE_A, galAvantCroise.courant, j, 'croisé A')
    aRanger.push(croiseA)
    const galEntreCroise = await etatGalerie(page)
    const croiseB = await documentJetable(page, cdp, TRAITS_CROISE_B, galEntreCroise.courant, j, 'croisé B')
    aRanger.push(croiseB)
    const tenues =
      (await tenirBase(page, croiseA.base)) && (await tenirBase(page, croiseB.base))
    await page.evaluate((id) => window.__encre.galerieOps.supprimer(id), croiseA.id)
    await page.evaluate((id) => window.__encre.galerieOps.supprimer(id), croiseB.id)
    j.cas(
      'prémisse · deux suppressions refusées coup sur coup, les deux bases tenues (l’attente ne peut porter que la SECONDE)',
      'deux connexions tenues, deux entrées encore au catalogue',
      `tenues ${tenues} · A listé ${(await etatGalerie(page)).docs.some((d) => d.id === croiseA.id)}`,
      tenues === true && (await etatGalerie(page)).docs.some((d) => d.id === croiseA.id),
    )
    await relacherBase(page, croiseA.base)
    const retireA = await attendreRetrait(page, croiseA.id)
    const toastA = await toastVu(page)
    const reserveApresA = await info(page)
    j.cas(
      'la destruction tardive de A ne publie PAS la copie de B (une copie doit nommer le document qu’elle sauve)',
      `réserve inchangée : ${suivant.base} · ${TRAITS_APRES} trait(s)`,
      JSON.stringify(reserveApresA),
      reserveApresA !== null &&
        reserveApresA.base === suivant.base &&
        reserveApresA.traits === TRAITS_APRES,
    )
    j.cas(
      '… et le toast de A ne PRÉTEND PAS garder sa copie (le refus se dit, il ne se devine pas)',
      'toast « supprimé tardivement » ET « aucune copie »',
      `retirée ${retireA} · ${toastA.visible ? `« ${toastA.texte} »` : 'aucun toast'}`,
      retireA === true &&
        toastA.visible === true &&
        /tardivement/i.test(toastA.texte) &&
        /aucune copie/i.test(toastA.texte),
    )
    await relacherBase(page, croiseB.base)
    const retireB = await attendreRetrait(page, croiseB.id)
    const reserveApresB = await info(page)
    j.cas(
      '… mais la copie de B, elle, EST publiée quand SA destruction aboutit (la garde ne bloque pas tout)',
      `base ${croiseB.base} · ${TRAITS_CROISE_B} traits`,
      `retirée ${retireB} · ${JSON.stringify(reserveApresB)}`,
      retireB === true &&
        reserveApresB !== null &&
        reserveApresB.base === croiseB.base &&
        reserveApresB.traits === TRAITS_CROISE_B,
    )

    /* ══ CONTRE-PREUVES ══ */
    const galFinale = await etatGalerie(page)
    const courantFinal = galFinale.docs.find((d) => d.id === galFinale.courant) ?? null
    j.cas(
      'contre-preuve n°2 · « la réserve contient le document COURANT » doit TOMBER (sinon elle copie n’importe quoi)',
      `base de la copie = ${courantFinal?.base}`,
      `copie ${reserveApresB?.base} vs courant ${courantFinal?.base}`,
      reserveApresB !== null && reserveApresB.base === courantFinal?.base,
      { contrePreuve: true },
    )
    await oublier(page)
    const apresOubli = await info(page)
    j.cas('l’oubli vide RÉELLEMENT la réserve', 'null', JSON.stringify(apresOubli), apresOubli === null)
    j.cas(
      'contre-preuve n°3 · « une copie est encore en réserve APRÈS oublierSecours » doit TOMBER (sinon `info` fabrique un objet au lieu de lire le disque)',
      'une copie trouvée après l’oubli',
      JSON.stringify(apresOubli),
      apresOubli !== null,
      { contrePreuve: true },
    )

    /* ══ CE QU'ON NE JOUE PAS, ET POURQUOI ══ */
    j.nonJoue(
      'la copie est fidèle AU BIT (et pas seulement au compte)',
      'le banc compare un COMPTE ; monter le cas demanderait de relire les enregistrements des deux côtés, ce que `infoSecours` n’expose pas — il faudrait une sonde qui ouvre la base de secours et la base source et les compare enregistrement par enregistrement',
    )
    j.nonJoue(
      'restaurerSecours() rend la copie dans une base neuve',
      'aucune porte ne la déclenche encore : l’orchestrateur a spécifié une sonde à deux commandes (`info`, `oublier`). C’est la Task 8 qui donne à la restauration son bouton, son geste et son banc',
    )

    j.cas('page saine', '0 erreur JS remontée', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    /* ══ LE RANGEMENT (leçon n°102) — le contexte Playwright est éphémère, mais
     * un banc qui ne range pas ne peut pas être rejoué dans un contexte qui, lui,
     * ne le serait pas. ══ */
    try {
      await relacherBase(page)
      for (const e of aRanger) {
        await page.evaluate((id) => window.__encre.galerieOps.supprimer(id), e.id)
      }
      await oublier(page)
    } catch (e) {
      console.error('[banc-secours] rangement incomplet :', e)
    }
    await fermer()
  }
})
