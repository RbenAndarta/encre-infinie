/**
 * BANC — L'API INTERNE (`window.encre`), sous-projet 1.
 *
 * Il grandit tranche par tranche (T1 → T7). Deux règles héritées du harnais :
 * une LIGNE par cas, et une contre-preuve qui doit TOMBER — sinon `bilan()`
 * refuse de conclure vert (leçon n°95).
 *
 * ⚠️ OUVERTURE SANS `?ro` : `main.ts` teste `params.has('ro')` et non sa
 * valeur, donc `?ro=0` passerait la page en lecture seule et le cas de
 * persistance du kit de style (T6) mesurerait un refus d'écriture au lieu d'un
 * aller-retour disque. `?seed=1` coupe la persistance pour tout le reste.
 *
 * ─────────────────────── LES DEUX CONTRE-PREUVES ───────────────────────
 *
 * 1. LA NÉGATION SUR LE SUJET SABOTÉ. Pendant un geste RÉEL (pointeur CDP non
 *    relâché), « la file s'est vidée » doit tomber. C'est la règle 3 de
 *    `file.ts` prise à rebours.
 * 2. LA GARDE DE PRÉMISSE, et c'est elle qui fait vraiment travailler
 *    l'instrument. Sans geste, « la file reste pleine après 6 frames » doit
 *    tomber : si le drainage ne marchait PAS DU TOUT — ticker mal placé,
 *    priorité fausse, `creerApi` jamais appelé — le cas n°1 passerait au vert
 *    pour une raison qui n'a rien à voir avec la garde de geste. Ce cas-là
 *    distingue « la garde tient » de « rien ne draine jamais ».
 */
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'

/** Un appel de la façade, depuis la page, rendu tel quel au banc. */
const appeler = (page, nom, entree) =>
  page.evaluate(
    ([n, e]) => window.encre.appeler(n, e),
    [nom, entree ?? {}],
  )

await jouer('BANC — API interne window.encre', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1' })
  try {
    /* ─────────────────────────── T1 — la façade existe ─────────────────── */
    const version = await page.evaluate(() =>
      typeof window.encre === 'object' && window.encre !== null ? window.encre.version : null)
    j.cas('la façade est exposée et versionnée',
      'window.encre.version = "1"', String(version), version === '1')

    const sonde = await page.evaluate(() =>
      typeof window.__encre === 'object' && window.__encre !== null)
    j.cas('la sonde de debug __encre COEXISTE avec la façade',
      'true', String(sonde), sonde === true)

    const v = await appeler(page, 'api.version')
    j.cas('api.version répond une enveloppe { ok, sortie }',
      'ok true · sortie.version "1"',
      `ok ${v.ok} · ${JSON.stringify(v.sortie ?? v.erreur)}`,
      v.ok === true && v.sortie.version === '1')

    const inconnu = await appeler(page, 'api.nexistepas')
    j.cas('une commande inconnue rend une erreur TYPÉE, jamais une exception',
      'ok false · code "inconnu"',
      `ok ${inconnu.ok} · code ${inconnu.erreur?.code}`,
      inconnu.ok === false && inconnu.erreur.code === 'inconnu')

    const malForme = await appeler(page, 'session.rythme', { rythme: 'galop' })
    j.cas('une entrée hors du schéma rend « entree-invalide » qui NOMME le champ',
      'code "entree-invalide" · message contenant "rythme"',
      `code ${malForme.erreur?.code} · ${malForme.erreur?.message}`,
      malForme.ok === false && malForme.erreur.code === 'entree-invalide' &&
        malForme.erreur.message.includes('rythme'))

    const cleEnTrop = await appeler(page, 'session.rythme', { rythme: 'instant', vitesee: 1 })
    j.cas('les schémas sont FERMÉS : une clé inconnue est refusée et nommée',
      'code "entree-invalide" · message contenant "vitesee"',
      `code ${cleEnTrop.erreur?.code} · ${cleEnTrop.erreur?.message}`,
      cleEnTrop.ok === false && cleEnTrop.erreur.message.includes('vitesee'))

    /**
     * LES CLÉS DU PROTOTYPE. `'constructor' in s.champs` vaut `true` sur tout
     * objet : la fermeture par `in` laissait donc passer `constructor`, qui
     * n'était validé par rien et disparaissait en silence de la sortie. Le
     * refus doit NOMMER la clé, comme pour n'importe quelle autre.
     */
    const clePrototype = await appeler(page, 'session.rythme', { rythme: 'instant', constructor: 5 })
    j.cas('une clé HÉRITÉE du prototype est refusée comme les autres',
      'code "entree-invalide" · message contenant "constructor"',
      `ok ${clePrototype.ok} · ${clePrototype.erreur?.message ?? JSON.stringify(clePrototype.sortie)}`,
      clePrototype.ok === false && clePrototype.erreur.code === 'entree-invalide' &&
        clePrototype.erreur.message.includes('constructor'))
    /**
     * GARDE DE PRÉMISSE. Le refus ci-dessus doit venir de `constructor`, pas
     * d'un refus global de la commande : la MÊME entrée sans la clé héritée
     * passe. Ce cas doit donc tomber.
     */
    const sansCleHeritee = await appeler(page, 'session.rythme', { rythme: 'instant' })
    j.cas('contre-preuve · « session.rythme refuse même une entrée saine » doit TOMBER',
      'ok false sur { rythme: "instant" }', `ok ${sansCleHeritee.ok}`,
      sansCleHeritee.ok === false, { contrePreuve: true })

    /**
     * UNE UNION QUI ÉCHOUE DOIT DIRE POURQUOI CHAQUE FORME A ÉCHOUÉ. Le cadre
     * est une union de trois formes ; une boîte de largeur nulle les rate
     * toutes. « aucune des formes acceptées ne correspond » nommait l'union et
     * perdait `cadre.w`, que la descente avait pourtant su.
     */
    const union = await appeler(page, 'session.cadre',
      { cadre: { type: 'boite', x: 0, y: 0, w: 0, h: 10 } })
    j.cas('un refus d’UNION garde le chemin du champ fautif et la raison de chaque forme',
      'code "entree-invalide" · message nommant « cadre.w »',
      `code ${union.erreur?.code} · ${union.erreur?.message}`,
      union.ok === false && union.erreur.code === 'entree-invalide' &&
        union.erreur.message.includes('cadre.w'))

    const schemas = await appeler(page, 'api.schemas')
    const nbSchemas = schemas.ok ? Object.keys(schemas.sortie.schemas).length : 0
    j.cas('api.schemas rend la table complète des commandes',
      'au moins 5 commandes en T1', String(nbSchemas), nbSchemas >= 5)

    const raccourci = await page.evaluate(() => window.encre.api.version())
    j.cas('les raccourcis par famille passent par la MÊME porte que `appeler`',
      'encre.api.version() rend la même enveloppe',
      JSON.stringify(raccourci),
      raccourci.ok === true && raccourci.sortie.version === '1')

    /* ── LE BADGE : apparition, compte, disparition, « Couper » ── */
    const badgeAuRepos = await page.evaluate(() =>
      document.getElementById('pilotage')?.hidden ?? null)
    j.cas('au repos, le badge « Pilotage » est masqué',
      'hidden true', String(badgeAuRepos), badgeAuRepos === true)

    /**
     * GARDE DE PRÉMISSE — SANS geste, la file DOIT se vider. On soumet, on
     * laisse passer des frames, et on affirme le contraire de ce qu'on attend :
     * ce cas doit TOMBER. S'il passait, le cas « le geste suspend le drainage »
     * ne prouverait plus rien (rien ne drainerait jamais).
     */
    await page.evaluate(() => {
      window.__bancTemoin = window.encre.appeler('session.etat')
      return true
    })
    await frame(page, 6)
    const sansGeste = await page.evaluate(() => window.encre.etat().file.enAttente)
    j.cas('contre-preuve · « la file reste pleine SANS geste » doit TOMBER (garde de prémisse)',
      'enAttente ≥ 1 après 6 frames sans geste', `enAttente ${sansGeste}`,
      sansGeste >= 1, { contrePreuve: true })
    const temoin = await page.evaluate(() => window.__bancTemoin)
    j.cas('la commande soumise hors geste s’est bien exécutée',
      'ok true', `ok ${temoin.ok}`, temoin.ok === true)

    /**
     * LE GESTE RÉEL BLOQUE LE DRAINAGE. On laisse un geste EN COURS (pointeur
     * non relâché), on soumet, on laisse passer des frames : rien ne doit
     * s'exécuter et le badge doit apparaître avec son compte.
     */
    await geste(cdp, segment(300, 300, 600, 300), { type: 'pen', sansRelache: true })
    await page.evaluate(() => {
      window.__bancPromesse = window.encre.appeler('session.etat')
      return true
    })
    await frame(page, 6)
    const pendantGeste = await page.evaluate(() => ({
      hidden: document.getElementById('pilotage')?.hidden ?? null,
      texte: document.getElementById('pilotage-texte')?.textContent ?? '',
      etat: window.encre.etat(),
    }))
    j.cas('un geste réel EN COURS suspend le drainage (la file garde sa commande)',
      'enAttente ≥ 1 · framesSautees ≥ 1',
      `enAttente ${pendantGeste.etat.file.enAttente} · framesSautees ${pendantGeste.etat.file.framesSautees}`,
      pendantGeste.etat.file.enAttente >= 1 && pendantGeste.etat.file.framesSautees >= 1)
    j.cas('le badge « Pilotage » apparaît dès que la file n’est pas vide, avec son compte',
      'visible · texte contenant "Pilotage · 1"',
      `hidden ${pendantGeste.hidden} · « ${pendantGeste.texte} »`,
      pendantGeste.hidden === false && pendantGeste.texte.includes('Pilotage · 1'))
    j.cas('contre-preuve · « la file draine malgré le geste » doit TOMBER',
      'enAttente 0 pendant le geste', `enAttente ${pendantGeste.etat.file.enAttente}`,
      pendantGeste.etat.file.enAttente === 0, { contrePreuve: true })

    /**
     * LA VALIDATION EST UN PAS DRAINÉ, pas un travail de la tâche appelante.
     * Une entrée HORS SCHÉMA soumise pendant un geste ne doit être ni validée
     * ni rejetée avant le relâché : le refus est un travail comme un autre, et
     * il doit attendre son tour sous la garde de geste. `framesSautees` monte
     * pendant ce temps — c'est ce qui rend la règle mesurable plutôt
     * qu'affirmée (leçon n°104).
     */
    await page.evaluate(() => {
      window.__bancRefusFait = false
      window.__bancRefus = window.encre
        .appeler('session.rythme', { rythme: 'galop' })
        .then((r) => { window.__bancRefusFait = true; return r })
    })
    const sautsAvant = pendantGeste.etat.file.framesSautees
    await frame(page, 6)
    const refusEnAttente = await page.evaluate(() => ({
      fait: window.__bancRefusFait,
      etat: window.encre.etat(),
    }))
    j.cas('une entrée INVALIDE soumise pendant un geste n’est ni validée ni rejetée avant le relâché',
      `promesse non résolue · enAttente 2 · framesSautees > ${sautsAvant}`,
      `résolue ${refusEnAttente.fait} · enAttente ${refusEnAttente.etat.file.enAttente} · framesSautees ${refusEnAttente.etat.file.framesSautees}`,
      refusEnAttente.fait === false && refusEnAttente.etat.file.enAttente === 2 &&
        refusEnAttente.etat.file.framesSautees > sautsAvant)

    /**
     * LE BADGE NE DOIT PAS ÊTRE RÉÉCRIT PAR FRAME PENDANT LE TRAIT.
     *
     * C'est la violation que la garde a relevée sur la première version : le
     * ticker rafraîchissait le badge à chaque frame, et « file non vide »
     * coïncide EXACTEMENT avec « geste en cours » (la file ne se draine pas
     * pendant un trait). Le badge était donc réécrit — attribut `hidden`,
     * `textContent` sous `aria-live` — à 120 Hz précisément pendant que la
     * main dessine.
     *
     * L'oracle est le DOM lui-même, observé par `MutationObserver` : il compte
     * ce qui a RÉELLEMENT changé dans l'arbre, là où une sonde de compteur
     * dirait seulement ce que le code croit faire (leçon n°46).
     *
     * On est ici EN PLEIN GESTE, file pleine, badge visible : le pire cas.
     */
    await page.evaluate(() => {
      window.__bancMut = 0
      window.__bancObs = new MutationObserver((records) => { window.__bancMut += records.length })
      window.__bancObs.observe(document.getElementById('pilotage'), {
        attributes: true, childList: true, characterData: true, subtree: true,
      })
    })
    await frame(page, 60)
    const mutations = await page.evaluate(() => ({
      n: window.__bancMut,
      enAttente: window.encre.etat().file.enAttente,
    }))
    j.cas('le badge n’est PAS réécrit par frame pendant un geste (file pleine, 60 frames)',
      '0 mutation DOM sur #pilotage, file toujours pleine',
      `${mutations.n} mutation(s) · enAttente ${mutations.enAttente}`,
      mutations.n === 0 && mutations.enAttente >= 1)

    /**
     * SABOTAGE DE L'INSTRUMENT, EN PAGE ET SEULEMENT ICI (rien dans `src/`).
     * On réintroduit à la main, pendant 60 frames, exactement l'écriture que
     * `rafraichirBadge()` faisait par frame. Si le compteur restait à zéro
     * sous ce sabotage, le `MutationObserver` serait aveugle et le cas
     * ci-dessus ne prouverait rien.
     */
    const mutSabote = await page.evaluate(async () => {
      const el = document.getElementById('pilotage')
      const txt = document.getElementById('pilotage-texte')
      window.__bancMut = 0
      let k = 0
      await new Promise((r) => {
        const t = () => {
          el.hidden = false
          txt.textContent = `Pilotage · ${window.encre.etat().file.enAttente}`
          if (++k >= 60) r()
          else requestAnimationFrame(t)
        }
        requestAnimationFrame(t)
      })
      return window.__bancMut
    })
    j.cas('contre-preuve · « l’observateur ne voit rien même quand le badge est réécrit par frame » doit TOMBER',
      '0 mutation alors que 60 réécritures ont eu lieu', `${mutSabote} mutation(s)`,
      mutSabote === 0, { contrePreuve: true })
    await page.evaluate(() => { window.__bancObs.disconnect() })

    /* relâché : la file repart, la promesse se résout, le badge s'efface */
    await relacher(cdp, 600, 300)
    await frame(page, 6)
    const apres = await page.evaluate(async () => ({
      resolue: await window.__bancPromesse,
      hidden: document.getElementById('pilotage')?.hidden ?? null,
      etat: window.encre.etat(),
    }))
    j.cas('au relâché, la file reprend et la promesse se résout',
      'ok true · enAttente 0',
      `ok ${apres.resolue.ok} · enAttente ${apres.etat.file.enAttente}`,
      apres.resolue.ok === true && apres.etat.file.enAttente === 0)
    j.cas('le badge disparaît quand la file se vide (jamais d’état sans sortie ni indicateur)',
      'hidden true', String(apres.hidden), apres.hidden === true)

    const refus = await page.evaluate(() => window.__bancRefus)
    j.cas('au relâché, l’entrée invalide est refusée — le refus a attendu son tour dans la file',
      'ok false · code "entree-invalide" · message contenant "rythme"',
      `ok ${refus.ok} · code ${refus.erreur?.code} · ${refus.erreur?.message}`,
      refus.ok === false && refus.erreur.code === 'entree-invalide' &&
        refus.erreur.message.includes('rythme'))

    /* ── UNE SEULE TABLE DERRIÈRE LES DEUX PORTES ── */

    /**
     * `api.schemas` (la commande, que le MCP donnera au modèle comme
     * définitions d'outils) et `encre.schemas()` (la méthode) répondaient à la
     * même question depuis deux tables différentes : le littéral `SCHEMAS`
     * d'un côté, la table des commandes inscrites de l'autre. Identiques tant
     * que les six entrées le sont ; divergentes au premier ajout dissymétrique.
     * Elles dérivent maintenant de la MÊME fonction, donc la divergence n'est
     * plus « non constatée » : elle est impossible.
     */
    const deuxPortes = await page.evaluate(async () => {
      const parCommande = await window.encre.appeler('api.schemas')
      const parMethode = window.encre.schemas()
      const aideCommande = await window.encre.appeler('api.aide', { commande: 'session.etat' })
      const aideInconnue = await window.encre.appeler('api.aide', { commande: 'session.nexistepas' })
      const heritee = await window.encre.appeler('api.aide', { commande: 'toString' })
      return {
        clesCommande: Object.keys(parCommande.sortie.schemas).sort(),
        clesMethode: Object.keys(parMethode).sort(),
        descCommande: aideCommande.sortie?.description ?? null,
        descMethode: window.encre.aide('session.etat'),
        inconnuCommande: aideInconnue.erreur?.code ?? null,
        inconnuMethode: window.encre.aide('session.nexistepas'),
        heriteeCode: heritee.erreur?.code ?? null,
      }
    })
    const memesCles = (a, b) => a.length === b.length && a.every((c, i) => c === b[i])
    j.cas('api.schemas (commande) et encre.schemas() (méthode) rendent la MÊME table',
      'clés identiques — une seule dérivation, la divergence est impossible par construction',
      `${deuxPortes.clesCommande.length} clés · ${memesCles(deuxPortes.clesCommande, deuxPortes.clesMethode) ? 'identiques' : 'DIVERGENTES'}`,
      deuxPortes.clesCommande.length >= 6 && memesCles(deuxPortes.clesCommande, deuxPortes.clesMethode))
    j.cas('api.aide et encre.aide() lisent la même table, et disent « rien » chacun dans sa forme',
      'même description · commande → code "inconnu" · méthode → null',
      `desc ${deuxPortes.descCommande === deuxPortes.descMethode ? 'identique' : 'DIFFÉRENTE'} · commande ${deuxPortes.inconnuCommande} · méthode ${JSON.stringify(deuxPortes.inconnuMethode)}`,
      deuxPortes.descCommande !== null && deuxPortes.descCommande === deuxPortes.descMethode &&
        deuxPortes.inconnuCommande === 'inconnu' && deuxPortes.inconnuMethode === null)
    j.cas('une clé du PROTOTYPE n’est pas une commande (la table est une Map, pas un littéral)',
      'api.aide({ commande: "toString" }) → code "inconnu"',
      String(deuxPortes.heriteeCode), deuxPortes.heriteeCode === 'inconnu')
    /**
     * CONTRE-PREUVE SUR L'INSTRUMENT : le comparateur de tables sait-il dire
     * non ? On lui donne la même table amputée d'une clé ; il doit trouver une
     * divergence, donc ce cas doit tomber.
     */
    const ampute = deuxPortes.clesMethode.filter((c) => c !== 'api.aide')
    j.cas('contre-preuve · « le comparateur trouve identiques deux tables dont l’une est amputée » doit TOMBER',
      'identiques alors qu’il manque « api.aide »',
      `${deuxPortes.clesCommande.length} vs ${ampute.length}`,
      memesCles(deuxPortes.clesCommande, ampute), { contrePreuve: true })

    /* ── RIEN DE BRUT NE TRAVERSE LA FAÇADE (spec § 5) ── */

    /**
     * SABOTAGE EN PAGE, jamais dans `src/` : on pose un getter piégé sur la
     * VRAIE table des schémas (que la commande `api.schemas` rend par
     * référence), de sorte qu'`api.aide` jette une `DOMException`.
     *
     * C'est le pire cas exactement : une `DOMException` porte `code` ET
     * `message` par son prototype, donc le duck-typing de la première version
     * la prenait pour une erreur de la façade et la laissait sortir avec son
     * `code` NUMÉRIQUE (11) et sa pile. Elle doit ressortir en `interne`, avec
     * son message seul.
     */
    const brut = await page.evaluate(async () => {
      /**
       * Le piège est posé sur `#pilotage.hidden`, que `session.etat` lit par
       * `badge.visible()`. Il est ARMÉ POUR UNE SEULE LECTURE : la suivante
       * répond normalement, sinon le rafraîchissement de badge qui suit le
       * rejet jetterait hors du `try` de la file et casserait la page — un
       * sabotage qui détruit son propre sujet ne mesure rien.
       */
      const el = document.getElementById('pilotage')
      let arme = true
      Object.defineProperty(el, 'hidden', {
        configurable: true,
        get() {
          if (arme) { arme = false; throw new DOMException('sabotage de banc', 'InvalidStateError') }
          return el.hasAttribute('hidden')
        },
        set(v) { if (v) el.setAttribute('hidden', ''); else el.removeAttribute('hidden') },
      })
      const sabote = await window.encre.appeler('session.etat')
      delete el.hidden
      const sain = await window.encre.appeler('session.etat')
      return { sabote, sain }
    })
    j.cas('une DOMException levée par une commande ressort en « interne », jamais brute',
      'ok false · code "interne" · message "sabotage de banc"',
      `ok ${brut.sabote.ok} · code ${JSON.stringify(brut.sabote.erreur?.code)} · ${brut.sabote.erreur?.message}`,
      brut.sabote.ok === false && brut.sabote.erreur.code === 'interne' &&
        brut.sabote.erreur.message === 'sabotage de banc')
    j.cas('contre-preuve · « session.etat échoue même SANS le getter piégé » doit TOMBER',
      'ok false une fois le sabotage retiré', `ok ${brut.sain.ok}`,
      brut.sain.ok === false, { contrePreuve: true })

    /* ── « COUPER » : la sortie du badge, exercée pour de vrai ── */

    /**
     * LA FILE EST PLEINE AU MOMENT DU CLIC, et sans geste : les deux
     * soumissions et le clic tiennent dans la MÊME tâche, donc aucune frame ne
     * s'intercale et rien n'a pu drainer. C'est le seul montage qui expose le
     * bouton à un vrai clic — pendant un geste, le canvas a la capture de
     * pointeur et un clic de souris ne l'atteindrait pas.
     */
    const couper = await page.evaluate(async () => {
      const badge = document.getElementById('pilotage')
      const btn = document.getElementById('pilotage-couper')
      const p1 = window.encre.appeler('session.etat')
      const p2 = window.encre.appeler('api.version')
      const avant = window.encre.etat().file.enAttente
      const visibleAvant = badge.hidden === false
      // Le bouton est-il RÉELLEMENT atteignable par un clic — visible, non
      // recouvert ? `elementFromPoint` répond ce qu'un clic réel découvrirait.
      const r = btn.getBoundingClientRect()
      const auPoint = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      btn.click()
      const apres = window.encre.etat().file.enAttente
      const [a, b] = await Promise.all([p1, p2])
      return {
        avant, apres, visibleAvant, a, b,
        atteignable: auPoint === btn,
        hidden: badge.hidden,
      }
    })
    j.cas('le badge est visible et son bouton « Couper » est réellement atteignable',
      'file pleine (2) · badge visible · elementFromPoint = le bouton',
      `enAttente ${couper.avant} · visible ${couper.visibleAvant} · atteignable ${couper.atteignable}`,
      couper.avant === 2 && couper.visibleAvant === true && couper.atteignable === true)
    j.cas('« Couper » vide la file et REJETTE chaque commande avec le code « annule »',
      'enAttente 0 · deux réponses ok false · code "annule"',
      `enAttente ${couper.apres} · ${couper.a.erreur?.code} · ${couper.b.erreur?.code}`,
      couper.apres === 0 && couper.a.ok === false && couper.b.ok === false &&
        couper.a.erreur.code === 'annule' && couper.b.erreur.code === 'annule')
    j.cas('après « Couper », le badge s’efface (l’état et sa sortie disparaissent ensemble)',
      'hidden true', String(couper.hidden), couper.hidden === true)

    /**
     * SABOTAGE DU HANDLER, en page. Remplacer le bouton par son clone lui
     * retire ses écouteurs sans toucher au DOM visible ni à `src/`. Le même
     * montage doit alors LAISSER la file pleine — sinon le cas ci-dessus
     * mesurait un drainage ordinaire et non l'effet du bouton.
     */
    const couperSabote = await page.evaluate(async () => {
      const btn = document.getElementById('pilotage-couper')
      btn.replaceWith(btn.cloneNode(true))
      const mort = document.getElementById('pilotage-couper')
      const p1 = window.encre.appeler('session.etat')
      const p2 = window.encre.appeler('api.version')
      mort.click()
      const apres = window.encre.etat().file.enAttente
      await Promise.all([p1, p2])
      return apres
    })
    j.cas('contre-preuve · « la file se vide même quand le bouton n’a plus de handler » doit TOMBER',
      'enAttente 0 après un clic sur un bouton mort', `enAttente ${couperSabote}`,
      couperSabote === 0, { contrePreuve: true })

    j.cas('page saine', '0 erreur JS remontée',
      erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
