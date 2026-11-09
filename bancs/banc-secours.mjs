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

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'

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
/** Le document que la Task 8 fait REVENIR — un sixième compte distinct, parce
 * que c'est lui qui prouve qu'on a restauré CE document-là et pas un résidu
 * d'un cas précédent. */
const TRAITS_PERDU = 6
/** Le document dont la base sera PARTAGÉE avec une seconde ligne fabriquée
 * (garde, round 1) — un septième compte distinct. */
const TRAITS_JUMEAU = 7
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
/**
 * LA LIGNE « COPIE DE SECOURS » DU PANNEAU, telle que Reda la voit. On lit le
 * DOM et pas un état interne : la Task 8 livre une SORTIE, et une sortie qui
 * n'est pas affichée n'existe pas (règle UX de Reda).
 */
const ligneSecours = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('gal-secours')
    if (el === null) return { present: false, texte: '', boutons: [] }
    const lire = (sel) => el.querySelector(sel)?.textContent ?? null
    /** La DATE ABSOLUE a quitté le texte pour le `title` du relatif (T11) :
     * elle se lit donc là, et le cas qui l'exigeait la cherche au bon endroit
     * plutôt que de rougir sur un déplacement voulu (leçon n°145). */
    const quand = Array.from(el.querySelectorAll('.gal-secours-meta')).find(
      (x) => (x.getAttribute('title') ?? '').length > 0,
    )
    return {
      // `hidden` ET la mesure : un noeud présent mais replié ne se voit pas.
      present: el.hidden !== true && el.getClientRects().length > 0,
      texte: el.textContent ?? '',
      boutons: Array.from(el.querySelectorAll('button')).map((b) => b.textContent ?? ''),
      // ——— l'habillage (T11) ———
      vignette: lire('.gal-secours-vig'),
      titre: lire('.gal-secours-titre'),
      nomGras: lire('.gal-secours-txt strong'),
      regle: lire('.gal-secours-regle'),
      relatif: quand?.textContent ?? null,
      absolu: quand?.getAttribute('title') ?? null,
    }
  })
/**
 * Le vrai bouton, cliqué. Pas de `pointerdown` synthétique (leçon n°22) et
 * SURTOUT pas d'appel direct à la fonction : c'est le câblage du bouton qu'on
 * doit prouver, pas la fonction qu'il appelle.
 */
const cliquerSecours = (page, debut) =>
  page.evaluate((d) => {
    const b = Array.from(document.querySelectorAll('#gal-secours button')).find((x) =>
      (x.textContent ?? '').startsWith(d),
    )
    if (b === undefined) return false
    b.click()
    return true
  }, debut)
/**
 * L'ÉTAT CALCULÉ des boutons de la ligne. La classe ne suffit pas : une classe
 * qu'aucun sélecteur n'atteint est une intention, pas un indicateur — c'est le
 * constat 3 de la garde. On lit donc `getComputedStyle`, c'est-à-dire ce que
 * Reda voit.
 */
const styleSecours = (page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('#gal-secours button')).map((b) => ({
      texte: b.textContent ?? '',
      arme: b.classList.contains('arme'),
      bord: getComputedStyle(b).borderTopColor,
    })),
  )
/** Attend qu'une condition devienne vraie, SANS jeter : même discipline
 * qu'`attendreRetrait`, pour une condition quelconque. */
async function attendreQue(page, fn, ms = 10000) {
  const t0 = Date.now()
  for (;;) {
    if (await fn()) return true
    if (Date.now() - t0 > ms) return false
    await page.waitForTimeout(200)
  }
}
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

    /* ══ UN DOCUMENT QU'UN AUTRE ONGLET ÉCRIT NE SE SUPPRIME PAS (revue du 28/09) ══ */
    const galAvantVerrou = await etatGalerie(page)
    const ouvertAilleurs = await documentJetable(page, cdp, TRAITS_BLOQUE, galAvantVerrou.courant, j, 'document ouvert ailleurs')
    aRanger.push(ouvertAilleurs)
    // Ce que fait l'onglet qui l'a ouvert : il tient le VERROU d'écriture (pas une
    // connexion nue — la sienne se ferme d'elle-même sur `versionchange`).
    await page.evaluate((b) => {
      window.__verrouTenu = new Promise((pris) => {
        navigator.locks.request(`encre-ecrivain:${b}`, () => {
          pris(true)
          return new Promise((relache) => {
            window.__relacherVerrou = relache
          })
        })
      })
      return window.__verrouTenu
    }, ouvertAilleurs.base)
    await page.evaluate((id) => window.__encre.galerieOps.supprimer(id), ouvertAilleurs.id)
    await frame(page, 3)
    const galVerrou = await etatGalerie(page)
    const refusVerrou = await toastVu(page)
    j.cas(
      'la suppression d’un document OUVERT DANS UN AUTRE ONGLET est refusée, et le dit',
      'toast « ouvert dans un autre onglet », entrée toujours au catalogue',
      `${refusVerrou.visible ? `« ${refusVerrou.texte} »` : 'aucun toast'} · encore listé ${galVerrou.docs.some((d) => d.id === ouvertAilleurs.id)}`,
      refusVerrou.visible === true &&
        /ouvert dans un autre onglet/i.test(refusVerrou.texte) &&
        galVerrou.docs.some((d) => d.id === ouvertAilleurs.id),
    )
    await page.evaluate(() => window.__relacherVerrou?.())

    /* ══ MESSAGE FAUX : une ligne PARTAGE LA BASE DU DOCUMENT OUVERT (garde, round 1) ══
     *
     * Un index abîmé range deux lignes sur la MÊME base ; `valider()` (galerie.ts)
     * ne marque `alerte` que sur la SECONDE rencontrée. Ici la fabriquée (la
     * seconde, posée directement au disque) devient le document OUVERT — cet
     * onglet tient donc déjà le verrou d'écriture de cette base. Supprimer la
     * PREMIÈRE ligne (A, sans `alerte`) ne doit PAS tenter ce verrou : elle
     * échouerait et annoncerait « ouvert dans un autre onglet », ce qui serait
     * FAUX — le document est ouvert ICI, dans CET onglet.
     */
    const avantJumeau = await etatGalerie(page)
    const docA = await documentJetable(page, cdp, TRAITS_JUMEAU, avantJumeau.courant, j, 'document A (base à partager)')
    aRanger.push(docA)
    // Posé DIRECTEMENT au disque (hors `ecrireIndex`, jamais vu par `entrees` en
    // mémoire) : seul un rechargement fait relire l'index et courir `valider()`.
    const jumeauId = await page.evaluate(
      (baseA) =>
        new Promise((res, rej) => {
          const req = indexedDB.open('encre-galerie')
          req.onsuccess = () => {
            const db = req.result
            const id = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
            const tx = db.transaction(['docs', 'meta'], 'readwrite')
            tx.objectStore('docs').put({ id, nom: 'Jumeau (banc)', base: baseA, cree: Date.now(), modifie: Date.now(), vignette: null })
            tx.objectStore('meta').put(id, 'courant')
            tx.oncomplete = () => {
              db.close()
              res(id)
            }
            tx.onerror = () => rej(tx.error)
          }
          req.onerror = () => rej(req.error)
        }),
      docA.base,
    )
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
    await frame(page, 6)
    const galJumeau = await etatGalerie(page)
    const entreeJumeau = galJumeau.docs.find((d) => d.id === jumeauId) ?? null
    const entreeA = galJumeau.docs.find((d) => d.id === docA.id) ?? null
    j.cas(
      'prémisse · l’index abîmé porte deux lignes sur la même base ; le document OUVERT est la SECONDE (celle qui porte `alerte`), A n’en porte pas',
      'courant = jumeau, jumeau.alerte ≠ null, A.alerte = null',
      `courant jumeau ${galJumeau.courant === jumeauId} · jumeau alerte ${entreeJumeau?.alerte !== null} · A alerte ${entreeA?.alerte !== null}`,
      galJumeau.courant === jumeauId && entreeJumeau?.alerte !== null && entreeA?.alerte === null,
    )
    await page.evaluate((id) => window.__encre.galerieOps.supprimer(id), docA.id)
    await frame(page, 3)
    const galApresPartage = await etatGalerie(page)
    const refusPartage = await toastVu(page)
    j.cas(
      'la suppression de la ligne A (sans `alerte`) qui partage la base du document OUVERT est refusée, et le dit VRAIMENT (pas « un autre onglet »)',
      'toast « partage sa base avec le document ouvert », entrée A toujours au catalogue',
      `${refusPartage.visible ? `« ${refusPartage.texte} »` : 'aucun toast'} · encore listé ${galApresPartage.docs.some((d) => d.id === docA.id)}`,
      refusPartage.visible === true &&
        /partage sa base avec le document ouvert/i.test(refusPartage.texte) &&
        galApresPartage.docs.some((d) => d.id === docA.id),
    )
    /**
     * (round 2, garde) — LA CARTE NE DOIT PLUS MENTIR APRÈS LE REFUS. Le clic
     * « Confirmer » désarme SANS redessiner (`desarmerSuppr(false)`, qui compte
     * sur `supprimerDoc` pour `rendre()`) : `galerieOps.supprimer` (ci-dessus)
     * saute l'armement, donc on repasse par le VRAI geste à deux clics sur le
     * bouton de la carte pour l'exercer.
     */
    await page.evaluate(() => window.__encre.galerieOps.panneau())
    await frame(page, 2)
    const boutonSuppr = (nom) =>
      page.evaluate((n) => {
        const c = [...document.querySelectorAll('.gal-carte')].find(
          (el) => el.querySelector('.gal-nom')?.textContent === n,
        )
        const btns = c ? [...c.querySelectorAll('.gal-boutons button')] : []
        const b = btns[btns.length - 1] ?? null
        return b ? { texte: b.textContent, arme: b.classList.contains('arme') } : null
      }, nom)
    const cliquerSuppr = (nom) =>
      page.evaluate((n) => {
        const c = [...document.querySelectorAll('.gal-carte')].find(
          (el) => el.querySelector('.gal-nom')?.textContent === n,
        )
        const btns = c ? [...c.querySelectorAll('.gal-boutons button')] : []
        const b = btns[btns.length - 1] ?? null
        if (b === null) return false
        b.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        return true
      }, nom)
    const premierClic = await cliquerSuppr(docA.nom)
    await frame(page, 2)
    const armee = await boutonSuppr(docA.nom)
    j.cas(
      'prémisse (round 2) · un premier clic ARME la carte de A (« Confirmer », classe `arme`)',
      'clic true, texte « Confirmer », classe arme',
      `clic ${premierClic} · ${JSON.stringify(armee)}`,
      premierClic === true && armee?.texte === 'Confirmer' && armee?.arme === true,
    )
    await cliquerSuppr(docA.nom)
    await frame(page, 3)
    const desarmee = await boutonSuppr(docA.nom)
    j.cas(
      '(round 2, garde) · le second clic (« Confirmer ») est REFUSÉ (partage de base) mais la carte redessine : elle redevient « Supprimer », sans `arme` (l’indicateur ne ment plus)',
      'texte « Supprimer », classe arme ABSENTE',
      JSON.stringify(desarmee),
      desarmee?.texte === 'Supprimer' && desarmee?.arme === false,
    )
    await page.evaluate(() => window.__encre.galerieOps.panneau())
    // On rend la main au document qui était ouvert AVANT ce bloc : les blocs
    // suivants ne doivent rien hériter de ce montage (même discipline que
    // `documentJetable`, qui rouvre toujours `retour`).
    await page.evaluate((r) => window.__encre.galerieOps.ouvrir(r), avantJumeau.courant)
    await frame(page, 3)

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

    /* ══ TASK 8 — LA SORTIE : LA RÉSERVE SE VOIT, SE RESTAURE, SE JETTE ══
     *
     * La réserve vient d'être VIDÉE par le rangement du cas précédent : tout ce
     * qui suit part donc de zéro, et la ligne qu'on va lire ne peut pas être un
     * reste. On sacrifie un sixième document, et cette fois on regarde le
     * PANNEAU — c'est là que la copie devient une sauvegarde. */
    const galAvantT8 = await etatGalerie(page)
    const abri = galAvantT8.courant
    const perdu = await documentJetable(page, cdp, TRAITS_PERDU, abri, j, 'document à récupérer')
    aRanger.push(perdu)
    await page.evaluate((id) => window.__encre.galerieOps.supprimer(id), perdu.id)
    await frame(page, 3)
    // Le panneau s'ouvre : c'est SON ouverture qui relit la réserve (le cache
    // d'interface n'est jamais alimenté depuis le rendu de la grille).
    await page.evaluate(() => window.__encre.galerieOps.panneau())
    const vue = await attendreQue(page, async () => (await ligneSecours(page)).present === true)
    const ligne = await ligneSecours(page)
    j.cas(
      'LA LIGNE DE SECOURS EXISTE dans le panneau (une copie que personne ne voit n’est pas une sauvegarde)',
      'un noeud #gal-secours visible',
      `présente ${vue} · « ${ligne.texte.trim()} »`,
      vue === true && ligne.present === true,
    )
    j.cas(
      '… et elle NOMME le document perdu, son compte QUALIFIÉ et sa date (« une copie existe » ne dirait pas laquelle)',
      `le nom « ${perdu.nom} », ${TRAITS_PERDU} enregistrement(s), une date`,
      `« ${ligne.texte.trim()} » · absolu « ${ligne.absolu} »`,
      ligne.texte.includes(perdu.nom) &&
        new RegExp(`${TRAITS_PERDU}\\s*enregistrement`).test(ligne.texte) &&
        /\d{2}\/\d{2}\/\d{4}/.test(ligne.absolu ?? ''),
    )

    /* ══ T11 — L'HABILLAGE, ET LA RÈGLE DE LA RÉSERVE ÉCRITE ══
     *
     * Constat C.8 de Reda : « on ne sait pas s'il y en a plusieurs, et niveau
     * UX/UI c'est pas très beau ». La première moitié est une question de FAIT
     * (`persist.ts` ne publie qu'une fiche, `FICHE_COURANT`, et une copie neuve
     * la remplace) que l'interface ne disait NULLE PART : « une copie de
     * secours » laissait croire à une réserve qui s'empile, donc à un filet
     * qu'on n'a pas. La seconde est une question de matériau.
     */
    j.cas(
      'T11 · la ligne DIT qu’il n’y a QU’UNE copie et qu’une nouvelle suppression la remplace',
      'une phrase qui nomme le remplacement',
      `« ${ligne.regle} »`,
      ligne.regle !== null && /remplace/i.test(ligne.regle) && /derni/i.test(ligne.regle),
    )
    /** ET LA PHRASE DIT LA VÉRITÉ DU MOTEUR, pas une intention d'interface : la
     * réserve est relue pour de bon, et elle ne porte QU'UN document — celui
     * qu'on vient de supprimer, pas le cinquième sacrifié plus haut. */
    const reserveUnique = await info(page)
    j.cas(
      'T11 · …et c’est VRAI côté disque : la réserve ne porte que la DERNIÈRE suppression',
      `une seule fiche, sur « ${perdu.nom} » (base ${perdu.base})`,
      JSON.stringify(reserveUnique),
      reserveUnique !== null && reserveUnique.nom === perdu.nom && reserveUnique.base === perdu.base,
    )
    j.cas(
      'T11 · elle prend la LIVRÉE des cartes : cadre d’aperçu, titre, nom en gras, date relative',
      'un glyphe ⟲ · le titre « Copie de secours » · le nom en <strong> · « il y a… » ou « à l’instant »',
      `vig « ${ligne.vignette} » · titre « ${ligne.titre} » · gras « ${ligne.nomGras} » · relatif « ${ligne.relatif} »`,
      ligne.vignette === '⟲' &&
        ligne.titre === 'Copie de secours' &&
        (ligne.nomGras ?? '').includes(perdu.nom) &&
        (/^il y a /.test(ligne.relatif ?? '') || /instant/.test(ligne.relatif ?? '')),
    )
    /** LE RELATIF NE COÛTE PAS L'ABSOLU (l'objection de l'arbitrage 2.4.6 : un
     * relatif « vieillit à l'écran »). Les deux coexistent, le second au
     * survol — et c'est un fait de DOM, pas une promesse de commentaire. */
    j.cas(
      'T11 · le relatif n’a pas mangé l’absolu : l’horaire exact reste au survol',
      'un `title` qui porte une date JJ/MM/AAAA HH:MM',
      `« ${ligne.absolu} »`,
      /\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/.test(ligne.absolu ?? ''),
    )
    j.cas(
      '… et ses DEUX boutons annoncent ce qu’ils font (« Restaurer » nu laisserait croire à un retour en arrière)',
      '« Restaurer dans un nouveau document » et « Jeter »',
      JSON.stringify(ligne.boutons),
      ligne.boutons.length === 2 &&
        /Restaurer dans un nouveau document/.test(ligne.boutons[0]) &&
        /Jeter/.test(ligne.boutons[1]),
    )

    /**
     * CONTRE-PREUVE DE T11 (leçon n°95, capturée à SON cas — n°120). La date
     * absolue a QUITTÉ le texte pour le `title` : si on la retrouvait dans le
     * texte rendu, la sonde chercherait au mauvais endroit et le cas ci-dessus
     * passerait pour une raison qui n'est pas la sienne.
     */
    j.cas(
      'contre-preuve · chercher la date absolue dans le TEXTE de la ligne DOIT tomber (elle est passée au survol)',
      'l’oracle trouve JJ/MM/AAAA dans le texte rendu de la bande',
      `« ${ligne.texte.trim()} »`,
      /\d{2}\/\d{2}\/\d{4}/.test(ligne.texte),
      { contrePreuve: true },
    )

    /* ── RESTAURER : un document NEUF, et la copie reste ── */
    const clicR = await cliquerSecours(page, 'Restaurer')
    const nomRestaure = `${perdu.nom} (restauré)`
    const revenu = await attendreQue(page, async () =>
      (await etatGalerie(page)).docs.some((d) => d.nom === nomRestaure),
    )
    const galRestauree = await etatGalerie(page)
    const restaure = galRestauree.docs.find((d) => d.nom === nomRestaure) ?? null
    if (restaure !== null) aRanger.push(restaure)
    j.cas(
      'RESTAURER fait revenir le document, sous un nom NEUF et dans une base NEUVE (la base d’origine est détruite)',
      `une entrée « ${nomRestaure} », base ≠ ${perdu.base}`,
      `clic ${clicR} · revenu ${revenu} · base ${restaure?.base}`,
      clicR === true && revenu === true && restaure !== null && restaure.base !== perdu.base,
    )
    const reserveApresRestaure = await info(page)
    j.cas(
      '… et la copie de secours EST GARDÉE (une restauration ne consomme pas le filet — seul « Jeter » le vide)',
      `réserve toujours sur ${perdu.base} · ${TRAITS_PERDU} enregistrement(s)`,
      JSON.stringify(reserveApresRestaure),
      reserveApresRestaure !== null &&
        reserveApresRestaure.base === perdu.base &&
        reserveApresRestaure.traits === TRAITS_PERDU,
    )

    /* ── L'ORACLE : le compte, lu sur le document ROUVERT (leçon n°48) ── */
    await page.evaluate((id) => window.__encre.galerieOps.ouvrir(id), restaure?.id ?? '')
    await frame(page, 3)
    const traitsRestaures = await traitsVivants(page)
    const galOuverte = await etatGalerie(page)
    j.cas(
      'LE DOCUMENT RESTAURÉ S’OUVRE AVEC SES TRAITS — l’oracle est le compte lu sur le DOCUMENT, pas sur le catalogue',
      `${TRAITS_PERDU} trait(s) vivant(s), et c’est lui le courant`,
      `${traitsRestaures} trait(s) · courant ${galOuverte.courant === restaure?.id}`,
      traitsRestaures === TRAITS_PERDU && galOuverte.courant === restaure?.id,
    )
    j.cas(
      'contre-preuve n°4 · « le document restauré est vide » doit TOMBER (sinon l’oracle accepterait une base neuve et creuse)',
      '0 trait dans le document restauré',
      `${traitsRestaures} trait(s)`,
      traitsRestaures === 0,
      { contrePreuve: true },
    )

    /* ── JETER : deux temps, comme la suppression ── */
    await page.evaluate((id) => window.__encre.galerieOps.ouvrir(id), abri)
    await frame(page, 3)
    await page.evaluate(() => window.__encre.galerieOps.panneau())
    await attendreQue(page, async () => (await ligneSecours(page)).present === true)
    const clicJ1 = await cliquerSecours(page, 'Jeter')
    await frame(page, 2)
    const ligneArmee = await ligneSecours(page)
    const reserveUnClic = await info(page)
    j.cas(
      'UN SEUL CLIC SUR « JETER » NE DÉTRUIT RIEN : le bouton demande confirmation, la copie est toujours là',
      '« Confirmer » affiché ET la réserve intacte',
      `clic ${clicJ1} · boutons ${JSON.stringify(ligneArmee.boutons)} · réserve ${JSON.stringify(reserveUnClic)}`,
      clicJ1 === true &&
        ligneArmee.boutons.some((b) => /Confirmer/.test(b)) &&
        reserveUnClic !== null &&
        reserveUnClic.base === perdu.base,
    )

    /* ── C3 (garde) — L'ARMEMENT SE VOIT, il ne se devine pas ──
     *
     * Le libellé change, mais un geste IRRÉVERSIBLE doit aussi se signaler comme
     * sur les cartes. La classe seule ne prouve rien : un sélecteur qui ne
     * l'atteint pas la laisse décorative. L'oracle est donc la bordure CALCULÉE,
     * comparée à celle du bouton voisin, qui, lui, n'est pas armé. */
    const styles = await styleSecours(page)
    const bArme = styles.find((b) => /Confirmer/.test(b.texte)) ?? null
    const bVoisin = styles.find((b) => /Restaurer/.test(b.texte)) ?? null
    j.cas(
      'le bouton ARMÉ porte sa classe ET une bordure RÉELLEMENT différente de son voisin (une classe qu’aucun sélecteur n’atteint n’est pas un indicateur)',
      'classe « arme » ET border-color ≠ celle de « Restaurer »',
      `armé ${bArme?.arme} · bord ${bArme?.bord} vs voisin ${bVoisin?.bord}`,
      bArme !== null && bVoisin !== null && bArme.arme === true && bArme.bord !== bVoisin.bord,
    )
    j.cas(
      'contre-preuve n°6 · « les deux boutons ont la même bordure » doit TOMBER (sinon l’oracle validerait une classe morte)',
      'bordures identiques',
      `${bArme?.bord} vs ${bVoisin?.bord}`,
      bArme !== null && bVoisin !== null && bArme.bord === bVoisin.bord,
      { contrePreuve: true },
    )

    /* ── C1 (garde) — « CONFIRMER » PENDANT UN TRAIT NE JETTE RIEN ──
     *
     * Le filet de `pointerdown` du panneau empêche un geste de DÉMARRER quand il
     * est ouvert, pas d'être DÉJÀ en cours quand il s'ouvre : au stylet sur la
     * tablette, la main gauche peut ouvrir la Galerie au trackpad. Vider une base
     * IndexedDB et reconstruire deux fois la grille pendant que le trait doit
     * rester sous la pointe est exactement ce que le protocole interdit. */
    await page.evaluate(() => window.__encre.galerieOps.panneau())
    await frame(page, 2)
    await geste(cdp, segment(320, 300, 520, 480, 18, 0.6), { type: 'pen', sansRelache: true })
    await frame(page, 2)
    // TÉMOIN INDÉPENDANT du geste en vol : une AUTRE commande du panneau, gardée
    // par le même prédicat depuis la 7.4, doit refuser pour la même raison.
    await page.evaluate(() => window.__encre.galerieOps.panneau())
    await attendreQue(page, async () => (await ligneSecours(page)).present === true)
    await page.evaluate(() => window.__encre.galerieOps.nouveau())
    const temoinGeste = await toastVu(page)
    j.cas(
      'prémisse · le geste est RÉELLEMENT en vol — une commande déjà gardée depuis la 7.4 le dit',
      'toast « Terminez le geste avant de créer un document »',
      temoinGeste.visible ? `« ${temoinGeste.texte} »` : 'aucun toast',
      temoinGeste.visible === true && /Terminez le geste/i.test(temoinGeste.texte),
    )
    const clicG1 = await cliquerSecours(page, 'Jeter')
    const clicG2 = await cliquerSecours(page, 'Confirmer')
    await frame(page, 2)
    const refusGeste = await toastVu(page)
    const reservePendantGeste = await info(page)
    j.cas(
      'C1 · « Confirmer » PENDANT un trait est REFUSÉ et NOMMÉ, la copie est intacte',
      'toast « Terminez le geste avant de jeter la copie de secours » ET la réserve toujours là',
      `clics ${clicG1}/${clicG2} · ${refusGeste.visible ? `« ${refusGeste.texte} »` : 'aucun toast'} · réserve ${JSON.stringify(reservePendantGeste)}`,
      clicG1 === true &&
        clicG2 === true &&
        refusGeste.visible === true &&
        /Terminez le geste/i.test(refusGeste.texte) &&
        /copie de secours/i.test(refusGeste.texte) &&
        reservePendantGeste !== null &&
        reservePendantGeste.base === perdu.base,
    )
    j.cas(
      'contre-preuve n°7 · « la réserve a été vidée par ce clic » doit TOMBER (sinon le refus n’en serait pas un)',
      'réserve = null pendant le geste',
      JSON.stringify(reservePendantGeste),
      reservePendantGeste === null,
      { contrePreuve: true },
    )
    // Le trait est RELÂCHÉ, puis le panneau refermé et rouvert : c'est le geste
    // qu'un humain fait, et il remet la ligne dans un état propre (le refus a
    // désarmé sans redessiner — même comportement que les cartes depuis la 7.4).
    await relacher(cdp, 520, 480)
    await frame(page, 3)
    await page.evaluate(() => window.__encre.galerieOps.panneau())
    await frame(page, 2)
    await page.evaluate(() => window.__encre.galerieOps.panneau())
    await attendreQue(page, async () => (await ligneSecours(page)).present === true)
    await cliquerSecours(page, 'Jeter')
    await frame(page, 2)
    const clicJ2 = await cliquerSecours(page, 'Confirmer')
    const vide = await attendreQue(page, async () => (await info(page)) === null)
    const ligneApresJet = await ligneSecours(page)
    j.cas(
      'le SECOND clic jette RÉELLEMENT la copie, et la ligne disparaît (jamais un bandeau « aucune copie » en permanence)',
      'réserve = null ET ligne absente du panneau',
      `clic ${clicJ2} · vide ${vide} · ligne présente ${ligneApresJet.present}`,
      clicJ2 === true && vide === true && ligneApresJet.present === false,
    )
    j.cas(
      'contre-preuve n°5 · « la ligne est encore affichée après le rejet » doit TOMBER (sinon le panneau proposerait de restaurer du vide)',
      'ligne encore présente',
      `présente ${ligneApresJet.present} · « ${ligneApresJet.texte.trim()} »`,
      ligneApresJet.present === true,
      { contrePreuve: true },
    )
    await page.evaluate(() => window.__encre.galerieOps.panneau())

    /* ══ CE QU'ON NE JOUE PAS, ET POURQUOI ══ */
    j.nonJoue(
      'la copie est fidèle AU BIT (et pas seulement au compte)',
      'le banc compare un COMPTE ; monter le cas demanderait de relire les enregistrements des deux côtés, ce que `infoSecours` n’expose pas — il faudrait une sonde qui ouvre la base de secours et la base source et les compare enregistrement par enregistrement',
    )
    j.nonJoue(
      'C2 · la base restaurée mais NON cataloguée est effacée (constat 2 de la garde)',
      'le cas exige que `ecrireSecours`/`restaurerSecours` réussisse et que l’écriture de l’INDEX échoue juste après — le seul déclencheur réel est le quota disque, et rien depuis la page ne permet de faire échouer une transaction de l’index sans saboter `ecrireIndex` en dur (ce serait mesurer le sabotage). Le correctif est appliqué et raisonné, pas mesuré',
    )
    j.nonJoue(
      'la restauration d’un GROS document (plusieurs lots de 500 enregistrements)',
      'les cas ci-dessus restaurent 6 enregistrements, donc UN seul lot : la boucle de `restaurerSecours` est exercée, sa RELANCE (borne de plage, second tour) ne l’est pas. Monter le cas demanderait de poser ~600 traits dans le document sacrifié, soit plusieurs minutes de banc pour une garantie que seul le volume distingue',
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
