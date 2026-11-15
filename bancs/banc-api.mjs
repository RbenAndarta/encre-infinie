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
import { choisirOutil, obstacle } from './pilote.mjs'

/** Un appel de la façade, depuis la page, rendu tel quel au banc. */
const appeler = (page, nom, entree) =>
  page.evaluate(
    ([n, e]) => window.encre.appeler(n, e),
    [nom, entree ?? {}],
  )

/**
 * UNE CAPTURE, AVEC SA REPRISE — et c'est le CONTRAT de la commande, pas un
 * pansement de banc.
 *
 * `vision.capturer` ne cuit que quelques millisecondes avant de rendre la main
 * (`DRAIN_CAPTURE_MS`, T7) : elle tourne dans le ticker de drainage, entre deux
 * frames de dessin, et attendre la cuisson d'un gros document y serait un gel.
 * Ce qui n'est pas cuit fait donc REFUSER en `budget`, avec le message chiffré
 * de l'exporteur — et le bon geste, celui qu'un modèle doit apprendre du
 * message, est de rappeler une frame plus tard, sur un document que le ticker
 * ordinaire a cuit entre-temps.
 *
 * Rend la réponse ET le nombre d'essais : un banc qui masquerait la reprise
 * cacherait justement ce qu'il faut regarder.
 */
/**
 * L'ÉCART DE FORME ENTRE DEUX TRAITS, en unités de cadre (T9, banc 5).
 *
 * ⚠️ CHAQUE POINT DE B CONTRE LE SEGMENT LE PLUS PROCHE DE A, jamais « point i
 * contre point i » : les deux tracés n'ont pas le même échantillonnage, et
 * comparer les indices mesurerait cette différence-là au lieu de l'écart de
 * FORME (leçon n°85). Les deux traits sont lus sur `strokes[]`, la vérité du
 * document, et ramenés en unités de cadre — ici le cadre fait 1000 unités pour
 * 1000 de large, donc le facteur vaut 1, et on l'écrit quand même.
 */
const mesurerEcart = (page, idA, idB) =>
  page.evaluate(([a, b]) => {
    const E = window.__encre
    const pts = (id) => {
      const s = E.strokes[id]
      const out = []
      for (let i = 0; i < s.points.length / 3; i++) {
        out.push([s.originX + s.points[i * 3] / s.drawZoom, s.originY + s.points[i * 3 + 1] / s.drawZoom])
      }
      return out
    }
    const A = pts(a)
    const B = pts(b)
    let pire = 0
    for (const p of B) {
      let d = Infinity
      for (let i = 0; i < A.length - 1; i++) {
        const [x0, y0] = A[i]
        const [x1, y1] = A[i + 1]
        const dx = x1 - x0
        const dy = y1 - y0
        const l2 = dx * dx + dy * dy
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - x0) * dx + (p[1] - y0) * dy) / l2))
        d = Math.min(d, Math.hypot(p[0] - (x0 + dx * t), p[1] - (y0 + dy * t)))
      }
      if (d > pire) pire = d
    }
    return pire * (1000 / 1000)
  }, [idA, idB])

const capturerAvecReprise = async (page, nom, entree, essais = 10) => {
  let r = null
  for (let i = 1; i <= essais; i++) {
    r = await appeler(page, nom, entree)
    if (r.ok === true || r.erreur?.code !== 'budget') return { ...r, essais: i }
    await frame(page, 4)
  }
  return { ...r, essais }
}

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

    /**
     * ⚠️ UN `.encre` SANS AUCUNE MÉTA DE FAÇADE, CAPTURÉ ICI ET PAS AILLEURS.
     *
     * Depuis I1, le manifeste TRANSPORTE `objets`, `style` et `promptCanevas` :
     * un aller-retour les rend, ce qui est le correctif. Mais l'autre moitié du
     * contrat — « une clef absente EFFACE la méta » — ne se mesure qu'avec un
     * fichier qui n'en porte aucune, c'est-à-dire un fichier écrit AVANT le
     * premier nommage de la session (ou par une version d'avant le bloc). On le
     * prend donc maintenant, où le registre et le kit sont vides par
     * construction, et on l'importera à la toute fin, quand ils ne le seront
     * plus. Le prendre après aurait mesuré une tautologie.
     */
    const encreSansMetas = await page.evaluate(async () => {
      const E = window.__encre
      const exp = await E.encreExporter(false)
      return exp.ok === true ? E.encreOctets() : null
    })
    j.cas('I1 · prémisse · un `.encre` d’avant tout nommage a bien été capturé',
      'des octets base64 non vides',
      encreSansMetas === null ? 'export refusé' : `${encreSansMetas.length} caractères`,
      typeof encreSansMetas === 'string' && encreSansMetas.length > 0)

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
      const clone = btn.cloneNode(true)
      btn.replaceWith(clone)
      const mort = document.getElementById('pilotage-couper')
      const p1 = window.encre.appeler('session.etat')
      const p2 = window.encre.appeler('api.version')
      mort.click()
      const apres = window.encre.etat().file.enAttente
      await Promise.all([p1, p2])
      /**
       * ⚠️ LE SABOTAGE NE SURVIT PAS À SON CAS, et c'est un correctif : sans
       * cette remise en place, le bouton restait MORT pour tout le reste du
       * banc. Le cas T2 « Couper en pleine reprise » cliquait alors sur un
       * bouton sans écouteur et mesurait un lot qui va jusqu'au bout — un banc
       * vert pour une raison qui n'a rien à voir avec ce qu'il affirme.
       */
      clone.replaceWith(btn)
      return apres
    })
    j.cas('contre-preuve · « la file se vide même quand le bouton n’a plus de handler » doit TOMBER',
      'enAttente 0 après un clic sur un bouton mort', `enAttente ${couperSabote}`,
      couperSabote === 0, { contrePreuve: true })

    /* ─────────────────── T2 — le cadre « mille » et les chemins ─────────── */

    /** BANC 4 — LE PARSEUR : les dix commandes, absolu et relatif, Z et A. */
    const parseur = [
      ['M puis L absolus', 'M 100 100 L 900 100', 2],
      ['l relatif', 'M 100 100 l 800 0', 2],
      ['H et V', 'M 100 100 H 900 V 500', 3],
      ['h et v relatifs', 'M 100 100 h 800 v 400', 3],
      ['C cubique', 'M 100 500 C 100 100 900 100 900 500', 2],
      ['S enchaînée', 'M 100 500 C 100 300 300 100 500 100 S 900 300 900 500', 2],
      ['Q quadratique', 'M 100 500 Q 500 100 900 500', 2],
      ['T enchaînée', 'M 100 500 Q 300 300 500 500 T 900 500', 2],
      ['A arc', 'M 300 500 A 200 200 0 1 1 700 500', 2],
      ['Z ferme sur le premier point', 'M 200 200 L 800 200 L 800 800 Z', 3],
    ]
    for (const [nom, d, minPts] of parseur) {
      const r = await appeler(page, 'dessin.chemins', {
        cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
        chemins: [{ d, brosse: 'tech', taille: 4, couleur: '#101010' }],
      })
      const n = r.ok
        ? await page.evaluate((id) => window.__encre.strokes[id].points.length / 3, r.sortie.ids[0])
        : 0
      j.cas(`parseur · ${nom}`, `1 trait, ≥ ${minPts} points`,
        `ok ${r.ok} · ${r.ok ? `${r.sortie.ids.length} trait(s), ${n} points` : r.erreur.message}`,
        r.ok === true && r.sortie.ids.length === 1 && n >= minPts)
    }

    const malFormé = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 100 100 L 900 Q', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('parseur · un `d` malformé rend « entree-invalide » AVEC sa position',
      'code "entree-invalide" · message contenant "position"',
      `code ${malFormé.erreur?.code} · ${malFormé.erreur?.message}`,
      malFormé.ok === false && malFormé.erreur.code === 'entree-invalide' &&
        /position \d+/.test(malFormé.erreur.message))
    j.cas('contre-preuve · « le parseur accepte tout » doit TOMBER',
      'un d malformé passe', `ok ${malFormé.ok}`, malFormé.ok === true, { contrePreuve: true })

    /**
     * `Z` NE PREND AUCUN ARGUMENT — et sans ce refus, un nombre derrière lui
     * entrait en répétition implicite, ne consommait rien, et la page se
     * figeait sur une chaîne de vingt caractères. Un refus nommé, jamais un
     * navigateur bloqué.
     */
    const zArgs = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 100 100 L 900 100 Z 5 5', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('parseur · un argument derrière `Z` est REFUSÉ (et ne fige pas la page)',
      'code "entree-invalide" · message nommant Z et sa position',
      `ok ${zArgs.ok} · ${zArgs.erreur?.message ?? ''}`,
      zArgs.ok === false && zArgs.erreur.code === 'entree-invalide' &&
        zArgs.erreur.message.includes('Z') && /position \d+/.test(zArgs.erreur.message))

    /**
     * LE PLAFOND DE POINTS D'UN CHEMIN. `bezierPoints` cesse d'émettre à
     * `POINTS_MAX_BEZIER` et remplace la fin du parcours par UN segment droit :
     * une géométrie fausse, muette. La façade lit le signal (`plafond + 1`) et
     * REFUSE, en disant quoi faire.
     */
    const enorme = 'M 0 0 C 0 -100000000 200000000 -100000000 200000000 0'
    const tronque = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: enorme, brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('un chemin qui dépasse le plafond d’échantillonnage rend « budget », jamais une courbe tronquée',
      'code "budget" · message disant de découper',
      `ok ${tronque.ok} · code ${tronque.erreur?.code} · ${tronque.erreur?.message ?? ''}`,
      tronque.ok === false && tronque.erreur.code === 'budget' &&
        tronque.erreur.message.includes('découpe'))
    /**
     * GARDE DE PRÉMISSE : la MÊME courbe, 250 000 fois plus petite, PASSE —
     * l'étendue tombe de 2·10⁸ à 800 unités de cadre.
     */
    const memeCourbePetite = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 0 0 C 0 -400 800 -400 800 0', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('contre-preuve · « toute cubique est refusée pour budget » doit TOMBER (garde de prémisse)',
      'la même courbe à l’échelle du cadre (800 unités au lieu de 2·10⁸) est refusée',
      `ok ${memeCourbePetite.ok} · ${memeCourbePetite.erreur?.code ?? ''}`,
      memeCourbePetite.ok === false, { contrePreuve: true })

    /** LE CADRE : 1000 unités = la largeur du cadre, une unité = un px de dessin. */
    const traceCadre = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 5000, y: 7000, w: 2000, h: 2000 },
      chemins: [{ d: 'M 0 0 L 1000 0', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    const geoCadre = await page.evaluate((id) => {
      const s = window.__encre.strokes[id]
      return {
        ox: s.originX, oy: s.originY, dz: s.drawZoom, nd: s.nd ?? 0,
        dernierX: s.points[(s.points.length / 3 - 1) * 3],
        dernierY: s.points[(s.points.length / 3 - 1) * 3 + 1],
      }
    }, traceCadre.sortie.ids[0])
    j.cas('cadre boîte · l’origine du trait est le coin du cadre, drawZoom = 1000/w',
      'ox 5000 · oy 7000 · drawZoom 0,5 · nd 0',
      `ox ${geoCadre.ox} · oy ${geoCadre.oy} · dz ${geoCadre.dz} · nd ${geoCadre.nd}`,
      geoCadre.ox === 5000 && geoCadre.oy === 7000 && geoCadre.dz === 0.5 && geoCadre.nd === 0)
    j.cas('cadre boîte · 1000 unités de cadre = 1000 px de dessin (donc 2000 unités monde)',
      'dernier point x ≈ 1000 · y ≈ 0',
      `x ${geoCadre.dernierX.toFixed(3)} · y ${geoCadre.dernierY.toFixed(3)}`,
      Math.abs(geoCadre.dernierX - 1000) < 0.5 && Math.abs(geoCadre.dernierY) < 0.5)

    /**
     * L'ENCRE EXISTE À L'ÉCRAN, et pas seulement dans `strokes[]` — le rendu
     * prime sur le texte. C'est la PREMIÈRE tranche qui dessine : un
     * enregistrement juste dans un document invisible serait un succès
     * indiscernable d'un échec (n°64). On pose une barre magenta en travers de
     * la vue et on lit le pixel du canvas composé.
     */
    const avantPix = await page.evaluate(() => window.__encre.pick(640, 128))
    const barre = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 100 100 L 900 100', brosse: 'tech', taille: 24, couleur: '#ff00ff' }],
    })
    await frame(page, 6)
    const apresPix = await page.evaluate(() => window.__encre.pick(640, 128))
    const magenta = (p) => p[0] > 180 && p[2] > 180 && p[1] < 110
    j.cas('cadre vue · l’encre posée par la façade est VISIBLE au pixel',
      'le pixel du milieu de la barre est magenta',
      `ok ${barre.ok} · avant [${avantPix}] → après [${apresPix}]`,
      barre.ok === true && magenta(apresPix))
    j.cas('contre-preuve · « ce pixel était DÉJÀ magenta avant la commande » doit TOMBER',
      'magenta avant de poser quoi que ce soit', `avant [${avantPix}]`,
      magenta(avantPix), { contrePreuve: true })

    /**
     * UN TRAIT DE LA FAÇADE EST ENRÔLÉ COMME UN TRAIT DE LA MAIN. `addStroke`
     * seul ne suffit pas : sans `mountStroke` il n'a pas de mesh, et sans
     * `recentStrokes` la purge le démonte en vue DENSE avant que la tuile qui
     * le porte soit recuite — il disparaît, sans erreur (leçon n°49). Les
     * trois créateurs de traits du moteur passent par la même porte.
     */
    /**
     * ⚠️ L'ORACLE EST UN TRAIT DE LA MAIN, pas une valeur écrite d'avance.
     * « Monté » ne veut pas dire « a un mesh » : sous le moteur chunké — le
     * défaut — `mountStroke` route le trait dans le champ fusionné et ne crée
     * AUCUN mesh individuel, donc `mounted` reste vide pour tout le monde,
     * pinceau compris. Affirmer `monte === true` aurait mesuré le moteur
     * legacy. On trace donc un vrai trait à la pointe et on compare.
     */
    await geste(cdp, segment(700, 600, 860, 640, 10), { type: 'pen' })
    await frame(page, 4)
    const etalon = await page.evaluate(() => window.__encre.enrole(window.__encre.strokes.length - 1))
    const enrole = await page.evaluate((id) => window.__encre.enrole(id), barre.sortie.ids[0])
    j.cas('un trait posé par la façade est enrôlé EXACTEMENT comme un trait de la main',
      'même montage, même épinglage dans les récents, epoch écrit',
      `façade ${JSON.stringify(enrole)} · main ${JSON.stringify(etalon)}`,
      enrole !== null && enrole.recent === true && enrole.epoch > 0 &&
        enrole.recent === etalon.recent && enrole.monte === etalon.monte)
    /**
     * GARDE DE PRÉMISSE SUR L'INSTRUMENT : `recent` n'est pas vrai pour tout le
     * monde. Le trait 0 du SEMIS n'est enrôlé nulle part — il est posé avant que
     * la file de montage existe. Ce cas doit donc tomber.
     */
    const enroleSemis = await page.evaluate(() => window.__encre.enrole(0))
    j.cas('contre-preuve · « tout trait du document est dans les récents » doit TOMBER',
      'le trait 0 du semis est épinglé lui aussi', JSON.stringify(enroleSemis),
      enroleSemis.recent === true, { contrePreuve: true })

    /**
     * UN REPÈRE QUI N'EXISTE PAS SE DIT « inconnu », et l'état de session
     * reste INCHANGÉ — c'est la dette de T1, où `session.cadre` enregistrait
     * le cadre avant de le résoudre.
     */
    const repereFantome = await appeler(page, 'session.cadre', { cadre: { type: 'repere', id: 987654 } })
    const cadreApresRefus = await page.evaluate(() => window.encre.etat().cadre)
    j.cas('cadre · un repère inexistant rend « inconnu » et NOMME l’identifiant',
      'code "inconnu" · message contenant 987654',
      `ok ${repereFantome.ok} · code ${repereFantome.erreur?.code} · ${repereFantome.erreur?.message ?? ''}`,
      repereFantome.ok === false && repereFantome.erreur.code === 'inconnu' &&
        repereFantome.erreur.message.includes('987654'))
    j.cas('cadre · le refus laisse le cadre de session INTACT (jamais un état que rien n’a demandé)',
      'cadre de session toujours { type: "vue" }',
      JSON.stringify(cadreApresRefus), cadreApresRefus.type === 'vue')

    /**
     * UN CADRE DONT L'ÉCHELLE N'EXISTE PAS. `w` fini et positif ne suffit pas :
     * un `w` DÉNORMAL passe le test d'entrée et rend `drawZoom = Infinity`.
     * Descendu dans `addStroke`, ce zoom-là écrirait `maxDrawZoomDoc = Infinity`
     * et empoisonnerait la butée de zoom du DOCUMENT ENTIER, jusqu'au
     * rechargement — un cadre d'une commande refermerait le zoom de la main.
     */
    const buteeAvant = await page.evaluate(() => window.__encre.camera.plafondZoom)
    const denormal = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1e-320, h: 1e-320 },
      chemins: [{ d: 'M 0 0 L 100 0', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('cadre · une largeur DÉNORMALE est refusée avant d’atteindre le moteur',
      'code "entree-invalide" · message nommant le cadre et son drawZoom',
      `ok ${denormal.ok} · ${denormal.erreur?.message ?? ''}`,
      denormal.ok === false && denormal.erreur.code === 'entree-invalide' &&
        denormal.erreur.message.includes('cadre'))

    /**
     * L'API NE PEUT PAS FAIRE CE QUE LA MAIN NE PEUT PAS. Un cadre de 10⁻³⁰⁰
     * donne un `drawZoom` de 10³⁰³ — profondeur que la main ne peut pas
     * atteindre, puisque son zoom bute à `plafondZoom`. Le refus est `budget` :
     * ce n'est pas une entrée mal formée, c'est une demande que ce document ne
     * peut pas honorer, et le message donne les deux grandeurs.
     */
    const horsButee = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1e-300, h: 1e-300 },
      chemins: [{ d: 'M 0 0 L 100 0', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    const buteeApres = await page.evaluate(() => window.__encre.camera.plafondZoom)
    j.cas('cadre · un zoom au-delà de la butée du document est refusé « budget »',
      'code "budget" · message nommant la butée',
      `ok ${horsButee.ok} · code ${horsButee.erreur?.code} · ${horsButee.erreur?.message ?? ''}`,
      horsButee.ok === false && horsButee.erreur.code === 'budget' &&
        horsButee.erreur.message.includes('butée'))
    j.cas('cadre · les deux refus laissent la butée de zoom du document INTACTE',
      'plafondZoom inchangé', `${buteeAvant} → ${buteeApres}`,
      buteeAvant === buteeApres && Number.isFinite(buteeApres))
    const petitCadre = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 0.01, h: 0.01 },
      chemins: [{ d: 'M 0 0 L 100 0', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('contre-preuve · « tout petit cadre est refusé » doit TOMBER (garde de prémisse)',
      'un cadre de 0,01 unité monde (drawZoom 10⁵, sous la butée 10¹¹) est refusé lui aussi',
      `ok ${petitCadre.ok} · ${petitCadre.erreur?.code ?? ''}`,
      petitCadre.ok === false, { contrePreuve: true })

    /**
     * LE PROFIL DE PRESSION, EN ABSCISSE CURVILIGNE. `fin>plein>fin` doit
     * rendre un trait plus appuyé AU MILIEU qu'à ses deux bouts — et le
     * troisième canal des points est le seul endroit où cela se lit, puisque
     * `simulatePressure` est faux par construction.
     */
    const avecPression = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 0 500 L 1000 500', brosse: 'pen', taille: 8, couleur: '#101010', pression: 'fin>plein>fin' }],
    })
    const profil = await page.evaluate((id) => {
      const p = window.__encre.strokes[id].points
      const n = p.length / 3
      const pr = []
      for (let i = 0; i < n; i++) pr.push(p[i * 3 + 2])
      return { debut: pr[0], milieu: pr[Math.floor(n / 2)], fin: pr[n - 1], n }
    }, avecPression.sortie.ids[0])
    j.cas('pression · « fin>plein>fin » appuie au MILIEU et s’allège aux deux bouts',
      'p(milieu) > p(début) et > p(fin)',
      `début ${profil.debut} · milieu ${profil.milieu} · fin ${profil.fin} (${profil.n} points)`,
      profil.milieu > profil.debut + 0.2 && profil.milieu > profil.fin + 0.2)
    const sansProfil = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 0 600 L 1000 600', brosse: 'pen', taille: 8, couleur: '#101010' }],
    })
    const plat = await page.evaluate((id) => {
      const p = window.__encre.strokes[id].points
      const n = p.length / 3
      return { debut: p[2], milieu: p[Math.floor(n / 2) * 3 + 2] }
    }, sansProfil.sortie.ids[0])
    j.cas('contre-preuve · « la pression varie même SANS profil demandé » doit TOMBER',
      'p(milieu) ≠ p(début) sur un chemin sans profil',
      `début ${plat.debut} · milieu ${plat.milieu}`,
      Math.abs(plat.milieu - plat.debut) > 0.2, { contrePreuve: true })

    /** BANC 2 — `dessin.trait` REND LE MÊME ENREGISTREMENT QUE LE SEMIS. */
    const bit = await page.evaluate(async () => {
      const E = window.__encre
      // Le trait 0 du semis `?seed=1` : sa géométrie et son profil exacts.
      const s = E.strokes[0]
      const pts = []
      for (let i = 0; i < s.points.length / 3; i++) {
        pts.push([s.points[i * 3], s.points[i * 3 + 1], s.points[i * 3 + 2]])
      }
      const r = await window.encre.appeler('dessin.trait', {
        // u = 1 et a = 0 : une unité de cadre EST un px de dessin, et l'origine
        // du cadre est celle du trait — la triade sort donc identique.
        cadre: { type: 'boite', x: s.originX, y: s.originY, w: 1000, h: 1000, nd: 0 },
        points: pts,
        profil: { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false },
        couleur: s.color,
        opacite: 1,
      })
      if (!r.ok) return { erreur: r.erreur.message }
      const t = E.strokes[r.sortie.id]
      const memesOctets =
        s.points.length === t.points.length &&
        new Uint8Array(s.points.buffer, s.points.byteOffset, s.points.byteLength).every(
          (o, i) => o === new Uint8Array(t.points.buffer, t.points.byteOffset, t.points.byteLength)[i])
      return {
        memesOctets,
        ox: s.originX === t.originX, oy: s.originY === t.originY,
        dz: s.drawZoom === t.drawZoom, nd: (s.nd ?? 0) === (t.nd ?? 0),
        couleur: s.color === t.color, alpha: s.alpha === t.alpha,
        brosse: JSON.stringify(s.brush) === JSON.stringify(t.brush),
      }
    })
    j.cas('dessin.trait · l’enregistrement est BIT-IDENTIQUE à celui du semis',
      'points identiques octet à octet · triade, couleur, alpha et brosse identiques',
      JSON.stringify(bit),
      bit.memesOctets === true && bit.ox && bit.oy && bit.dz && bit.nd &&
        bit.couleur && bit.alpha && bit.brosse)
    const bitSabote = await page.evaluate(async () => {
      const E = window.__encre
      const s = E.strokes[0]
      const pts = []
      for (let i = 0; i < s.points.length / 3; i++) {
        // UN point déplacé de 7 unités : l'instrument doit le VOIR (leçon n°104
        // — une contre-preuve sabote l'instrument, elle ne redit pas le défaut).
        pts.push([s.points[i * 3] + (i === 1 ? 7 : 0), s.points[i * 3 + 1], s.points[i * 3 + 2]])
      }
      const r = await window.encre.appeler('dessin.trait', {
        cadre: { type: 'boite', x: s.originX, y: s.originY, w: 1000, h: 1000, nd: 0 },
        points: pts,
        profil: { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false },
        couleur: s.color, opacite: 1,
      })
      const t = E.strokes[r.sortie.id]
      return s.points.every((v, i) => v === t.points[i])
    })
    j.cas('contre-preuve · un point décalé de 7 unités DOIT casser l’identité bit à bit',
      'octets identiques', `identiques ${bitSabote}`, bitSabote === true, { contrePreuve: true })

    /**
     * `profil` ET `brosse` ENSEMBLE : deux façons de dire la même chose, dont
     * une seule serait lue. Le refus NOMME l'alternative plutôt que de laisser
     * la brosse demandée disparaître en silence.
     */
    const deuxProfils = await appeler(page, 'dessin.trait', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      points: [[0, 0, 0.5], [100, 100, 0.5]],
      profil: { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false },
      brosse: 'pen', taille: 12, couleur: '#101010',
    })
    j.cas('dessin.trait · `profil` et `brosse` ensemble sont REFUSÉS (jamais un réglage muet)',
      'code "entree-invalide" · message nommant profil et brosse',
      `ok ${deuxProfils.ok} · ${deuxProfils.erreur?.message ?? ''}`,
      deuxProfils.ok === false && deuxProfils.erreur.code === 'entree-invalide' &&
        deuxProfils.erreur.message.includes('profil') && deuxProfils.erreur.message.includes('brosse'))
    const profilSeul = await appeler(page, 'dessin.trait', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      points: [[0, 0, 0.5], [100, 100, 0.5]],
      profil: { size: 6, thinning: 0.55, streamline: 0.35, simulatePressure: false },
      couleur: '#101010',
    })
    j.cas('contre-preuve · « dessin.trait refuse tout `profil` » doit TOMBER (garde de prémisse)',
      'un profil brut SEUL est refusé', `ok ${profilSeul.ok} · ${profilSeul.erreur?.code ?? ''}`,
      profilSeul.ok === false, { contrePreuve: true })

    /**
     * UN `M` EN MILIEU DE `d` COUPE LE TRAIT — sinon la liaison entre la fin
     * d'un morceau et le début du suivant est DESSINÉE, alors qu'elle n'est
     * écrite nulle part. C'est l'écriture la plus naturelle d'une figure en
     * morceaux : un i pointé, un signe égal, une lettre en deux traits.
     *
     * L'oracle n'est pas le nombre d'ids : c'est l'ENCRE. On mesure la distance
     * du point le plus proche du MILIEU de la diagonale fantôme, en unités de
     * cadre — elle relierait (100, 0) à (0, 100), donc son milieu est (50, 50).
     */
    const distanceAu = `(ids, cx, cy) => {
      let d = Infinity
      for (const id of ids) {
        const s = window.__encre.strokes[id]
        for (let i = 0; i < s.points.length / 3; i++) {
          const x = s.originX + s.points[i * 3] / s.drawZoom
          const y = s.originY + s.points[i * 3 + 1] / s.drawZoom
          const e = Math.hypot(x - cx, y - cy)
          if (e < d) d = e
        }
      }
      return d
    }`
    const coupe = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 0 0 L 100 0 M 0 100 L 100 100', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    const distCoupe = await page.evaluate(
      ([ids, f]) => eval(`(${f})`)(ids, 50, 50), [coupe.sortie?.ids ?? [], distanceAu])
    j.cas('un `M` en milieu de `d` rend DEUX traits, et aucune encre sur la liaison',
      '2 ids · aucun point à moins de 40 unités du milieu de la diagonale fantôme',
      `ok ${coupe.ok} · ${coupe.sortie?.ids.length} id(s) · point le plus proche de (50, 50) à ${distCoupe.toFixed(1)} unités`,
      coupe.ok === true && coupe.sortie.ids.length === 2 && distCoupe > 40)
    /**
     * CONTRE-PREUVE : la MÊME figure écrite en UN sous-chemin — c'est-à-dire la
     * liaison écrite explicitement — DOIT poser de l'encre sur la diagonale.
     * Sans elle, « aucun point près de (50, 50) » serait vrai d'un instrument
     * qui ne sait pas voir de point du tout.
     */
    const liaison = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 0 0 L 100 0 L 0 100 L 100 100', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    const distLiaison = await page.evaluate(
      ([ids, f]) => eval(`(${f})`)(ids, 50, 50), [liaison.sortie?.ids ?? [], distanceAu])
    j.cas('contre-preuve · « la sonde ne voit jamais de point sur la diagonale » doit TOMBER',
      'la même figure en UN sous-chemin ne pose rien près de (50, 50)',
      `${liaison.sortie?.ids.length} id(s) · point le plus proche à ${distLiaison.toFixed(1)} unités`,
      distLiaison > 40, { contrePreuve: true })

    /**
     * UN ARC DONT LE DÉPART EST L'ARRIVÉE EST OMIS (SVG 1.1, F.6.2) — et il
     * l'est maintenant par une garde écrite, non par une propagation de `NaN`
     * qui traversait cinq calculs avant d'éteindre la boucle par accident.
     */
    const arcNul = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 100 300 L 300 300 A 80 40 0 1 1 300 300 L 500 300',
        brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    const droit = await page.evaluate((id) => {
      const s = window.__encre.strokes[id]
      const n = s.points.length / 3
      let horsAxe = 0
      for (let i = 0; i < n; i++) if (Math.abs(s.points[i * 3 + 1]) > 0.001) horsAxe++
      return { n, horsAxe, finX: s.originX + s.points[(n - 1) * 3] / s.drawZoom }
    }, arcNul.sortie?.ids?.[0] ?? 0)
    j.cas('un arc dont le départ EST l’arrivée est omis, et le tracé reste droit',
      '1 trait · aucun point hors de l’axe y = 300 · le tracé finit à x = 500',
      `ok ${arcNul.ok} · ${arcNul.sortie?.ids.length} id(s) · ${droit.n} points, ${droit.horsAxe} hors axe · fin x ${droit.finX}`,
      arcNul.ok === true && arcNul.sortie.ids.length === 1 && droit.horsAxe === 0 &&
        Math.abs(droit.finX - 500) < 0.5)
    /**
     * GARDE DE PRÉMISSE : la sonde « hors axe » sait-elle compter ? Le MÊME
     * chemin avec un arc qui va VRAIMENT quelque part doit en trouver.
     */
    const arcVrai = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 100 300 L 300 300 A 80 40 0 1 1 400 300 L 500 300',
        brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    const horsAxeVrai = await page.evaluate((id) => {
      const s = window.__encre.strokes[id]
      const n = s.points.length / 3
      let k = 0
      for (let i = 0; i < n; i++) if (Math.abs(s.points[i * 3 + 1]) > 0.001) k++
      return k
    }, arcVrai.sortie?.ids?.[0] ?? 0)
    j.cas('contre-preuve · « la sonde ne trouve jamais de point hors axe » doit TOMBER',
      'un arc qui va vraiment ailleurs ne sort pas de l’axe non plus',
      `${horsAxeVrai} point(s) hors axe`, horsAxeVrai === 0, { contrePreuve: true })

    /** Un sous-chemin VIDE est ignoré, pas refusé — un `M` seul n'est pas une faute. */
    const sousVides = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 10 10 M 20 20 M 30 30 L 130 30 M 40 40 Z', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('les sous-chemins VIDES sont ignorés, jamais refusés',
      '1 seul trait (le seul sous-chemin qui trace)',
      `ok ${sousVides.ok} · ${sousVides.sortie?.ids.length ?? sousVides.erreur.message} id(s)`,
      sousVides.ok === true && sousVides.sortie.ids.length === 1)
    /**
     * COMBIEN DE TRAITS UN SEUL PAS PEUT POSER. Depuis qu'un sous-chemin est un
     * trait, un `d` ne produit plus un `addStroke` mais autant qu'il a de
     * morceaux, TOUS dans le même pas — le grain de reprise est le chemin de
     * l'entrée, il ne se coupe pas plus fin. Sans borne, le seul plafond
     * restant serait celui des points : environ 1 365 traits, chacun avec sa
     * tessellation, dans un pas indivisible. C'est la commande que `file.ts`
     * interdit : coûteuse ET non découpable.
     */
    const morceaux = (n) => {
      let d = ''
      for (let k = 0; k < n; k++) d += `${k === 0 ? '' : ' '}M ${k * 4} 900 L ${k * 4 + 2} 900`
      return d
    }
    const soixanteCinq = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: morceaux(65), brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('un `d` de 65 sous-chemins est refusé « budget » et dit la borne',
      'code "budget" · message nommant 65 et 64',
      `ok ${soixanteCinq.ok} · ${soixanteCinq.erreur?.message ?? ''}`,
      soixanteCinq.ok === false && soixanteCinq.erreur.code === 'budget' &&
        soixanteCinq.erreur.message.includes('65') && soixanteCinq.erreur.message.includes('64'))
    const soixanteQuatre = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: morceaux(64), brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('contre-preuve · « 64 sous-chemins sont refusés eux aussi » doit TOMBER',
      'un `d` de 64 morceaux passe et pose 64 traits',
      `ok ${soixanteQuatre.ok} · ${soixanteQuatre.sortie?.ids.length ?? soixanteQuatre.erreur.code} id(s)`,
      soixanteQuatre.ok === false || soixanteQuatre.sortie.ids.length !== 64, { contrePreuve: true })

    const aucunTrait = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 10 10 M 20 20', brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('un `d` qui ne trace RIEN est refusé et le dit',
      'code "entree-invalide" · message parlant de sous-chemin',
      `ok ${aucunTrait.ok} · ${aucunTrait.erreur?.message ?? ''}`,
      aucunTrait.ok === false && aucunTrait.erreur.code === 'entree-invalide' &&
        aucunTrait.erreur.message.includes('sous-chemin'))

    /**
     * `S` ET `T` NE RÉFLÉCHISSENT QUE DERRIÈRE LEUR PROPRE TYPE (SVG 1.1).
     * Derrière un `Q`, le premier contrôle d'un `S` est le point COURANT — pas
     * le contrôle de la quadratique. L'oracle est l'ÉGALITÉ avec la même courbe
     * écrite en `C` explicite : si la réflexion était fautive, les deux
     * tracés divergeraient.
     */
    const miroirs = [
      ['S derrière un Q', 'M 0 500 Q 200 300 400 500 S 700 700 900 500',
        'M 0 500 Q 200 300 400 500 C 400 500 700 700 900 500'],
      ['T derrière un C', 'M 0 500 C 100 300 300 300 400 500 T 900 500',
        'M 0 500 C 100 300 300 300 400 500 Q 400 500 900 500'],
      ['S derrière un L', 'M 0 500 L 400 500 S 700 700 900 500',
        'M 0 500 L 400 500 C 400 500 700 700 900 500'],
    ]
    for (const [nom, dImplicite, dExplicite] of miroirs) {
      const cmp = await page.evaluate(async ([a, b]) => {
        const pose = async (d) => {
          const r = await window.encre.appeler('dessin.chemins', {
            cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
            chemins: [{ d, brosse: 'tech', taille: 4, couleur: '#101010' }],
          })
          const s = window.__encre.strokes[r.sortie.ids[0]]
          return { pts: Array.from(s.points), ox: s.originX, oy: s.originY }
        }
        const u = await pose(a)
        const v = await pose(b)
        return {
          n: u.pts.length / 3,
          memes: u.pts.length === v.pts.length && u.ox === v.ox && u.oy === v.oy &&
            u.pts.every((x, i) => Object.is(x, v.pts[i])),
        }
      }, [dImplicite, dExplicite])
      j.cas(`réflexion · ${nom} : le contrôle est le point COURANT, pas celui d’avant`,
        'octets identiques à la même courbe écrite explicitement',
        `${cmp.n} points · ${cmp.memes ? 'identiques' : 'DIVERGENTS'}`,
        cmp.memes === true)
    }
    /**
     * GARDE DE PRÉMISSE : le comparateur sait-il dire non ? Une VRAIE réflexion
     * — `C` puis `S` — ne doit PAS égaler la même courbe dont le premier
     * contrôle serait le point courant.
     */
    const vraiMiroir = await page.evaluate(async () => {
      const pose = async (d) => {
        const r = await window.encre.appeler('dessin.chemins', {
          cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
          chemins: [{ d, brosse: 'tech', taille: 4, couleur: '#101010' }],
        })
        return Array.from(window.__encre.strokes[r.sortie.ids[0]].points)
      }
      const u = await pose('M 0 500 C 100 300 300 300 400 500 S 700 700 900 500')
      const v = await pose('M 0 500 C 100 300 300 300 400 500 C 400 500 700 700 900 500')
      return u.length === v.length && u.every((x, i) => Object.is(x, v[i]))
    })
    j.cas('contre-preuve · « la réflexion derrière un C ne change rien » doit TOMBER',
      'C puis S rend les mêmes octets que « premier contrôle = point courant »',
      `identiques ${vraiMiroir}`, vraiMiroir === true, { contrePreuve: true })

    /**
     * UNE TABLE DE PRESSION QUI NE COUVRE PAS [0, 1] N'EXTRAPOLE PAS. Le schéma
     * n'exige qu'une croissance stricte de `t` : sur `[[0.5, 0], [1, 1]]`, la
     * formule linéaire rendait **p = −1** au premier point, une pression
     * négative descendue dans le canal de largeur du trait.
     */
    const horsTable = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 0 700 L 1000 700', brosse: 'pen', taille: 8, couleur: '#101010',
        pression: [[0.5, 0], [1, 1]] }],
    })
    const bornes = await page.evaluate((id) => {
      const p = window.__encre.strokes[id].points
      const n = p.length / 3
      let min = Infinity, max = -Infinity
      for (let i = 0; i < n; i++) {
        const v = p[i * 3 + 2]
        if (v < min) min = v
        if (v > max) max = v
      }
      return { min, max, premier: p[2], quart: p[Math.floor(n / 4) * 3 + 2] }
    }, horsTable.sortie.ids[0])
    j.cas('pression · une table qui commence à t = 0,5 tient sa valeur avant, sans extrapoler',
      'min 0 · max 1 · premier point et premier quart à 0 (jamais négatif)',
      JSON.stringify(bornes),
      bornes.min === 0 && bornes.max === 1 && bornes.premier === 0 && bornes.quart === 0)
    const tablePleine = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 0 750 L 1000 750', brosse: 'pen', taille: 8, couleur: '#101010',
        pression: [[0, 0.2], [1, 0.8]] }],
    })
    const premierPlein = await page.evaluate(
      (id) => window.__encre.strokes[id].points[2], tablePleine.sortie.ids[0])
    j.cas('contre-preuve · « le clamp écrase tout à 0 » doit TOMBER',
      'une table qui couvre [0, 1] démarre elle aussi à 0',
      `premier point ${premierPlein}`, premierPlein === 0, { contrePreuve: true })

    /**
     * LA PRESSION D'UN POINT BRUT EST BORNÉE COMME CELLE D'UN CHEMIN. Les deux
     * portes de la façade écrivent dans le MÊME troisième canal, celui qui
     * multiplie la largeur : `dessin.chemins` bornait la sienne à [0, 1] par le
     * schéma `pression`, `dessin.trait` ne bornait rien du tout.
     */
    const pressionFolle = await appeler(page, 'dessin.trait', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      points: [[0, 0, 0.5], [100, 100, 7]],
      brosse: 'pen', taille: 6, couleur: '#101010',
    })
    j.cas('dessin.trait · une pression hors [0, 1] est refusée et le point fautif est NOMMÉ',
      'code "entree-invalide" · message nommant points[1][2]',
      `ok ${pressionFolle.ok} · ${pressionFolle.erreur?.message ?? ''}`,
      pressionFolle.ok === false && pressionFolle.erreur.code === 'entree-invalide' &&
        pressionFolle.erreur.message.includes('points[1][2]'))
    const pointCourt = await appeler(page, 'dessin.trait', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      points: [[0, 0, 0.5], [100, 100, 0.5], [1, 2, 3, 4]],
      brosse: 'pen', taille: 6, couleur: '#101010',
    })
    j.cas('dessin.trait · un point de quatre nombres est refusé',
      'code "entree-invalide" · message nommant points[2]',
      `ok ${pointCourt.ok} · ${pointCourt.erreur?.message ?? ''}`,
      pointCourt.ok === false && pointCourt.erreur.message.includes('points[2]'))
    const pressionSaine = await appeler(page, 'dessin.trait', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      points: [[0, 0, 0.5], [100, 100, 1], [200, 100]],
      brosse: 'pen', taille: 6, couleur: '#101010',
    })
    j.cas('contre-preuve · « dessin.trait refuse toute pression » doit TOMBER (garde de prémisse)',
      'p = 1 et un point sans pression sont refusés eux aussi',
      `ok ${pressionSaine.ok} · ${pressionSaine.erreur?.message ?? ''}`,
      pressionSaine.ok === false, { contrePreuve: true })

    /** BANC 1 — 40 CHEMINS PENDANT UN GESTE RÉEL DE 3 s. */
    const quaranteChemins = []
    for (let k = 0; k < 40; k++) {
      const y = 20 + k * 24
      quaranteChemins.push({
        d: `M 20 ${y} C 260 ${y - 40} 740 ${y + 40} 980 ${y}`,
        brosse: 'pen', taille: 5, couleur: '#203040', pression: 'fin>plein>fin',
      })
    }
    await page.evaluate(() => { window.__bancAvant = window.encre.etat().file })
    // Le geste RÉEL commence et NE SE RELÂCHE PAS.
    await geste(cdp, segment(200, 700, 210, 700, 2), { type: 'pen', sansRelache: true })
    await page.evaluate((chemins) => {
      window.__bancGros = window.encre.appeler('dessin.chemins', {
        cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
        chemins,
      })
      return true
    }, quaranteChemins)
    // 3 s de geste, échantillonnées comme une vraie main.
    const t0 = Date.now()
    let k = 0
    while (Date.now() - t0 < 3000) {
      k++
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved', x: 210 + (k % 400), y: 700 + ((k * 7) % 60),
        button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.6,
      })
      await frame(page, 1)
    }
    const pendant = await page.evaluate(() => window.encre.etat().file)
    const avantDrainees = await page.evaluate(() => window.__bancAvant.drainees)
    const avantFramesDrainees = await page.evaluate(() => window.__bancAvant.framesDrainees)
    j.cas('40 chemins soumis pendant un geste de 3 s : la file n’a RIEN drainé',
      'drainees inchangé · framesSautees ≥ 30',
      `drainees ${pendant.drainees} (avant ${avantDrainees}) · framesSautees ${pendant.framesSautees}`,
      pendant.drainees === avantDrainees && pendant.framesSautees >= 30)
    const traitsPendant = await page.evaluate(() => window.__encre.strokes.length)
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x: 300, y: 720, button: 'left', buttons: 0,
      clickCount: 1, pointerType: 'pen', force: 0,
    })
    await frame(page, 40)
    const gros = await page.evaluate(async () => ({
      r: await window.__bancGros, file: window.encre.etat().file,
      traits: window.__encre.strokes.length,
    }))
    j.cas('au relâché, les 40 chemins sont posés — et pas une seule frame avant',
      '40 ids · aucun trait de chemin au document pendant le geste',
      `ok ${gros.r.ok} · ${gros.r.ok ? gros.r.sortie.ids.length : gros.r.erreur.message} ids · traits ${traitsPendant} → ${gros.traits}`,
      gros.r.ok === true && gros.r.sortie.ids.length === 40 &&
        gros.traits - traitsPendant === 41 /* les 40 chemins + le trait de la main */)
    /**
     * ⚠️ CE QUE CE LOT-CI NE PROUVE PAS. Quarante chemins d'environ 170 points
     * coûtent 2 à 5 ms MESURÉES : ils sont posés en une ou deux frames, et la
     * REPRISE n'est donc pas vraiment exercée — le nombre de frames dépend de
     * la charge de la machine, pas d'une règle. On dit ce qui est vrai et ce
     * qui est stable : le lot part d'un souffle et aucune frame de file ne
     * s'allonge. La découpe se prouve plus bas, sur un lot qui déborde
     * vraiment (leçon n°104 : une règle non exercée par l'instrument n'est
     * qu'une intention).
     */
    /**
     * LA GARDE DE GESTE, NEUTRALISÉE SUR LE SUJET LUI-MÊME. Le relâché ci-dessus
     * EST la neutralisation : c'est la seule chose qui a changé entre « rien
     * n'a drainé » et « les 40 chemins sont posés ». Affirmer le contraire doit
     * donc tomber — sinon le cas précédent aurait pu mesurer une file morte
     * plutôt qu'une file gardée.
     */
    j.cas('contre-preuve · « la file reste bloquée même APRÈS le relâché » doit TOMBER',
      'drainees inchangé une fois la garde de geste levée',
      `drainees ${avantDrainees} → ${gros.file.drainees}`,
      gros.file.drainees === avantDrainees, { contrePreuve: true })
    /**
     * ⚠️ LE SEUIL EST CELUI DE LA SPEC (§ 9, cas 1) — UNE FRAME —, PAS UN
     * SERRAGE DE MON CRU, et l'écart entre les deux se mesure.
     *
     * J'avais posé « ≤ 8 ms, deux budgets ». Sur dix passages de ce banc, le
     * même lot a rendu 3,5 · 3,8 · 5,1 · 7,8 · 9,1 ms selon la charge de la
     * machine (deux serveurs de dev et un Chrome tournent à côté) : le seuil
     * tombait du bon ou du mauvais côté au hasard, et un banc qui rougit par
     * tirage au sort n'apprend plus rien.
     *
     * Ce que la file peut PROMETTRE, elle, est écrit dans son propre contrat :
     * le budget est testé AVANT un pas, jamais pendant, donc un pas peut le
     * dépasser et rien ne l'en empêche. La grandeur qui a un sens pour la
     * sensation est celle que la spec demande : aucune frame de file au-delà
     * de 16,7 ms.
     *
     * ⚠️ LE COMPTE DE FRAMES FLOTTE POUR LA MÊME RAISON — mesuré +1, +2, +3 et
     * +4 sur le même lot. La borne n'est donc pas un chiffre relevé, c'est un
     * raisonnement : environ 6 ms de travail sous un budget de 3 ms font deux à
     * cinq frames, et DIX laisse la marge de la charge machine tout en
     * attrapant encore le vrai défaut — une file qui ne poserait qu'un chemin
     * par frame en mettrait quarante.
     */
    j.cas('les 40 chemins sont drainés d’un souffle au relâché, sans frame longue',
      'framesDrainees +10 au plus (un chemin par frame en ferait 40) · execMaxMs ≤ 16,7 ms (spec § 9)',
      `framesDrainees ${avantFramesDrainees} → ${gros.file.framesDrainees} · execMaxMs ${gros.file.execMaxMs} ms`,
      gros.file.framesDrainees - avantFramesDrainees <= 10 && gros.file.execMaxMs <= 16.7)

    /**
     * LA DÉCOUPE, EXERCÉE POUR DE VRAI. 64 chemins de ~2 700 points : le lot
     * dépasse largement les 3 ms, donc `pas()` DOIT rendre la main et reprendre
     * à la frame suivante. Sans geste : ce qui est mesuré ici est la reprise,
     * pas la garde de geste.
     */
    let dDense = 'M 20 500'
    for (let seg = 0; seg < 8; seg++) dDense += ' C 20 100 980 100 980 500 C 980 900 20 900 20 500'
    const lourd = []
    for (let n = 0; n < 64; n++) lourd.push({ d: dDense, brosse: 'pen', taille: 5, couleur: '#405060' })
    const avantLourd = await page.evaluate(() => window.encre.etat().file)
    const tuilesAvant = await page.evaluate(() => window.__encre.tuiles())
    const apresLourd = await page.evaluate(async (chemins) => {
      const r = await window.encre.appeler('dessin.chemins', {
        cadre: { type: 'boite', x: 40000, y: 40000, w: 1000, h: 1000 },
        chemins,
      })
      return { r, file: window.encre.etat().file, tuiles: window.__encre.tuiles() }
    }, lourd)
    const dFrames = apresLourd.file.framesDrainees - avantLourd.framesDrainees
    const dInval = apresLourd.tuiles.invalidations - tuilesAvant.invalidations
    j.cas('un lot qui DÉBORDE le budget est découpé : il reprend frame après frame',
      '64 ids · framesDrainees +3 au moins',
      `ok ${apresLourd.r.ok} · ${apresLourd.r.ok ? apresLourd.r.sortie.ids.length : apresLourd.r.erreur.message} ids · framesDrainees +${dFrames}`,
      apresLourd.r.ok === true && apresLourd.r.sortie.ids.length === 64 && dFrames >= 3)
    j.cas('le coût de la file DANS une frame ne perd jamais une frame',
      'execMaxMs ≤ 16,7 ms (budget 3 ms + le chemin qui déborde, borné par le plafond de points)',
      `execMaxMs ${apresLourd.file.execMaxMs} ms`, apresLourd.file.execMaxMs <= 16.7)

    /**
     * UNE INVALIDATION PAR PAS, JAMAIS PAR TRAIT.
     *
     * `TileField.invalidate` abandonne le job de cuisson en cours. Appelée une
     * fois par trait sur un lot découpé, elle relance puis retue la cuisson à
     * chaque frame : aucune tuile ne finit, la zone reste vide, et RIEN ne le
     * dit — pas d'erreur, pas de frame perdue. La façade accumule donc l'union
     * des emprises d'un pas et n'appelle qu'une fois.
     *
     * ⚠️ L'ORACLE EST LE COMPTEUR D'APPELS, pas celui de cuissons abandonnées :
     * `jobsAbandonnes` ne monte que si une cuisson était en vol, donc il répond
     * zéro à vue claire quel que soit le défaut — un instrument qui ne peut pas
     * dire non. Les deux sont rendus, un seul est asserté.
     */
    j.cas('un lot découpé invalide les tuiles UNE fois par pas, pas une fois par trait',
      `≤ ${dFrames} invalidations (le nombre de pas), pour 64 traits`,
      `invalidations +${dInval} · pas ${dFrames} · traits 64 · jobs abandonnés +${apresLourd.tuiles.jobsAbandonnes - tuilesAvant.jobsAbandonnes}`,
      dInval <= dFrames && dInval < 64)
    /**
     * GARDE DE PRÉMISSE : le compteur sait-il monter jusqu'à 64 ? On repose les
     * mêmes formes par 64 appels ATOMIQUES (`dessin.trait`), qui invalident
     * chacun le leur — c'est exactement le régime que le lot découpé évite.
     * Ce cas doit donc tomber.
     */
    const invalAtomiques = await page.evaluate(async () => {
      const avant = window.__encre.tuiles().invalidations
      const pts = [[0, 0, 0.5], [200, 200, 0.5]]
      for (let n = 0; n < 64; n++) {
        await window.encre.appeler('dessin.trait', {
          cadre: { type: 'boite', x: 60000, y: 60000 + n, w: 1000, h: 1000 },
          points: pts, brosse: 'pen', taille: 4, couleur: '#607080',
        })
      }
      return window.__encre.tuiles().invalidations - avant
    })
    j.cas('contre-preuve · « 64 traits n’invalident jamais 64 fois » doit TOMBER',
      '64 appels atomiques invalident moins de 64 fois',
      `invalidations +${invalAtomiques} pour 64 appels`,
      invalAtomiques < 64, { contrePreuve: true })

    /**
     * « COUPER » EN PLEINE REPRISE — le lot est coupé après quelques pas. Les
     * chemins déjà posés RESTENT (ils sont dans l'historique, ⌘Z les défait),
     * et le refus les NOMME : un dessin à moitié posé dont personne ne connaît
     * la frontière serait un état sans sortie (règle UX de Reda).
     */
    const coupeEnVol = await page.evaluate(async (chemins) => {
      const avant = window.__encre.strokes.length
      const p = window.encre.appeler('dessin.chemins', {
        cadre: { type: 'boite', x: 80000, y: 80000, w: 1000, h: 1000 },
        chemins,
      })
      await new Promise((r) => {
        let k = 0
        const t = () => (++k >= 4 ? r() : requestAnimationFrame(t))
        requestAnimationFrame(t)
      })
      document.getElementById('pilotage-couper').click()
      const r = await p
      const ids = r.erreur?.detail?.ids ?? []
      return {
        code: r.erreur?.code ?? null,
        poses: ids.length,
        demandes: r.erreur?.detail?.demandes ?? null,
        // Les traits nommés existent-ils VRAIMENT au document ?
        reels: ids.filter((id) => window.__encre.strokes[id] !== undefined && !window.__encre.strokes[id].deleted).length,
        gagnes: window.__encre.strokes.length - avant,
      }
    }, lourd)
    j.cas('« Couper » en pleine reprise : le refus NOMME les traits déjà posés',
      'code "annule" · 1 ≤ posés < 64 · tous réels au document',
      JSON.stringify(coupeEnVol),
      coupeEnVol.code === 'annule' && coupeEnVol.poses >= 1 && coupeEnVol.poses < 64 &&
        coupeEnVol.reels === coupeEnVol.poses && coupeEnVol.gagnes === coupeEnVol.poses &&
        coupeEnVol.demandes === 64)
    j.cas('contre-preuve · « une coupure rend le document à son état d’avant » doit TOMBER',
      'aucun trait gagné après la coupure', `gagnés ${coupeEnVol.gagnes}`,
      coupeEnVol.gagnes === 0, { contrePreuve: true })

    /**
     * LE CALQUE VERROUILLÉ ENTRE DEUX PAS. Un lot s'étale sur seize frames ;
     * entre deux, la main peut verrouiller le calque visé. La garde se REPREND
     * à chaque pas, sinon la façade écrirait dans un calque que la main venait
     * de fermer.
     */
    const verrouEnVol = await page.evaluate(async (chemins) => {
      const avant = window.__encre.strokes.length
      const actif = window.__encre.stack.activeId
      const p = window.encre.appeler('dessin.chemins', {
        cadre: { type: 'boite', x: 90000, y: 90000, w: 1000, h: 1000 },
        chemins,
      })
      await new Promise((r) => {
        let k = 0
        const t = () => (++k >= 4 ? r() : requestAnimationFrame(t))
        requestAnimationFrame(t)
      })
      window.__encre.stack.setLocked(actif, true)
      const r = await p
      window.__encre.stack.setLocked(actif, false)
      return {
        code: r.erreur?.code ?? null,
        message: r.erreur?.message ?? '',
        poses: (r.erreur?.detail?.ids ?? []).length,
        gagnes: window.__encre.strokes.length - avant,
      }
    }, lourd)
    j.cas('un calque verrouillé EN COURS de lot arrête la reprise et nomme ce qui est passé',
      'code "verrou" · message « verrouillé » · 1 ≤ posés < 64 · document cohérent',
      JSON.stringify(verrouEnVol),
      verrouEnVol.code === 'verrou' && verrouEnVol.message.includes('verrouillé') &&
        verrouEnVol.poses >= 1 && verrouEnVol.poses < 64 &&
        verrouEnVol.gagnes === verrouEnVol.poses)
    const apresDeverrou = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 95000, y: 95000, w: 1000, h: 1000 },
      chemins: [{ d: 'M 0 0 L 500 0', brosse: 'pen', taille: 4, couleur: '#101010' }],
    })
    j.cas('contre-preuve · « le calque reste verrouillé après le lot » doit TOMBER',
      'un chemin posé après le déverrouillage est refusé',
      `ok ${apresDeverrou.ok} · ${apresDeverrou.erreur?.code ?? ''}`,
      apresDeverrou.ok === false, { contrePreuve: true })
    /**
     * GARDE DE PRÉMISSE SUR L'INSTRUMENT : `framesDrainees` compte-t-il des
     * DRAINAGES, ou des frames ? À file vide, il ne doit pas bouger — sinon le
     * cas ci-dessus mesurerait le passage du temps et non la reprise.
     */
    const aVide = await page.evaluate(() => window.encre.etat().file.framesDrainees)
    await frame(page, 20)
    const aVideApres = await page.evaluate(() => window.encre.etat().file.framesDrainees)
    j.cas('contre-preuve · « framesDrainees monte à file VIDE » doit TOMBER (garde de prémisse)',
      'framesDrainees +3 au moins sur 20 frames sans rien à drainer',
      `framesDrainees ${aVide} → ${aVideApres}`,
      aVideApres - aVide >= 3, { contrePreuve: true })

    /**
     * ⚠️ CE BLOC EST EN FIN DE BANC, ET C'EST L'INSTRUMENT QUI L'EXIGE.
     * `execMaxMs` est un maximum CUMULÉ depuis l'ouverture de la page : un
     * chemin coûteux joué plus haut le fait monter, et tous les cas de temps
     * qui suivent héritent de sa valeur sans plus rien mesurer de ce qu'ils
     * nomment. Ce qui coûte cher se joue donc APRÈS ce qui se chronomètre.
     */
    const execAvantPoly = await page.evaluate(() => window.encre.etat().file.execMaxMs)

    /**
     * LE SEGMENT GÉANT — UN REFUS DOIT COÛTER MOINS CHER QUE CE QU'IL REFUSE.
     *
     * La densité adaptative lit une LONGUEUR, et aucun schéma ne borne les
     * coordonnées d'un `d` — c'est juste, ce sont des coordonnées.
     * `M 0 0 L 1000000000 0`, vingt caractères, demandait donc 333 millions de
     * points, et `linePoints` les ALLOUE avant que la garde de points puisse
     * refuser quoi que ce soit. Mesuré sur l'arbre d'avant le correctif, dans le
     * pas drainé : `L 10^6` → execMaxMs 15,8 ms (une frame perdue), `L 10^7` →
     * **286 ms**, `L 10^9` → tas saturé, onglet mort. Le nombre d'intervalles
     * est maintenant plafonné au reste de capacité du chemin.
     *
     * Les CINQ commandes qui produisent un segment droit passent par la même
     * porte, et le banc les prend toutes — `L`, `H`, `V`, le `Z` de fermeture
     * et l'arc dégénéré (rayon nul), qui retombe sur une droite.
     */
    const execAvantGeant = await page.evaluate(() => window.encre.etat().file.execMaxMs)
    const geants = [
      ['L', 'M 0 0 L 1000000000 0'],
      ['H', 'M 0 0 H 1000000000'],
      ['V', 'M 0 0 V 1000000000'],
      /**
       * ⚠️ LE POINT LOINTAIN EST ATTEINT PAR UNE CUBIQUE PLATE, et non par un
       * `L` : le `L` refuserait le premier et le `Z` ne serait jamais lu — le
       * cas aurait été vert sans jamais exercer la fermeture. Une cubique dont
       * les deux contrôles sont sur la corde est plate à la première mesure,
       * donc elle coûte deux points et pose la position courante à 10⁹.
       */
      ['Z de fermeture', 'M 0 0 C 0 0 1000000000 0 1000000000 0 Z'],
      ['arc de rayon nul', 'M 0 0 A 0 0 0 0 0 1000000000 0'],
    ]
    for (const [nom, d] of geants) {
      const g = await page.evaluate(async (d) => {
        const t0 = performance.now()
        const r = await window.encre.appeler('dessin.chemins', {
          cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
          chemins: [{ d, brosse: 'tech', taille: 4, couleur: '#101010' }],
        })
        return {
          ms: Math.round(performance.now() - t0),
          code: r.erreur?.code ?? 'ok',
          exec: window.encre.etat().file.execMaxMs,
        }
      }, d)
      j.cas(`segment géant · ${nom} de 10⁹ unités est refusé SANS allouer ses 333 millions de points`,
        'code "budget" · execMaxMs sous une frame (16,7 ms) · aller-retour sous 100 ms',
        `code ${g.code} · execMaxMs ${g.exec} ms · aller-retour ${g.ms} ms`,
        g.code === 'budget' && g.exec <= 16.7 && g.ms < 100)
    }
    const execApresGeant = await page.evaluate(() => window.encre.etat().file.execMaxMs)
    j.cas('les cinq refus de segment géant n’ont RIEN coûté au pire temps de file de la session',
      'execMaxMs inchangé (il aurait bondi à 286 ms sur l’arbre d’avant)',
      `execMaxMs ${execAvantGeant} → ${execApresGeant} ms`,
      execApresGeant === execAvantGeant)

    /**
     * UNE POLYLIGNE DE 300 SOMMETS — ce qu'un modèle écrit naturellement, et ce
     * qui butait sur un mur ARITHMÉTIQUE et non géométrique : `linePoints`
     * rendait seize intervalles par segment quelle que soit sa longueur, donc
     * 4 800 points pour trois cents petits traits, donc `budget` sur une entrée
     * parfaitement raisonnable. La densité suit maintenant la taille de brosse.
     */
    let poly = 'M 20 20'
    for (let n = 1; n <= 300; n++) poly += ` L ${20 + n * 3} ${20 + (n % 2) * 6}`
    const polyligne = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: poly, brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    const nPoly = polyligne.ok
      ? await page.evaluate((id) => window.__encre.strokes[id].points.length / 3, polyligne.sortie.ids[0])
      : 0
    j.cas('une polyligne de 300 sommets courts PASSE (le plafond ne borne plus l’usage)',
      '1 trait, bien sous les 4 096 points',
      `ok ${polyligne.ok} · ${polyligne.ok ? `${nPoly} points` : polyligne.erreur.message}`,
      polyligne.ok === true && nPoly >= 300 && nPoly < 4096)
    /**
     * GARDE DE PRÉMISSE, ET C'EST LA DENSITÉ QU'ELLE ISOLE : les MÊMES 300
     * sommets, avec des segments seize fois plus longs, redemandent seize
     * intervalles chacun — l'ancien régime — et retombent en `budget`. Le
     * plafond n'a pas disparu ; c'est le mur d'usage qui a disparu.
     */
    let polyLongue = 'M 20 20'
    for (let n = 1; n <= 300; n++) polyLongue += ` L ${20 + n * 48} ${20 + (n % 2) * 96}`
    const polyDense = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: polyLongue, brosse: 'tech', taille: 4, couleur: '#101010' }],
    })
    j.cas('contre-preuve · « le plafond de points ne mord plus jamais » doit TOMBER',
      '300 segments de 48 unités (16 intervalles chacun) passent eux aussi',
      `ok ${polyDense.ok} · ${polyDense.erreur?.code ?? ''}`,
      polyDense.ok === true, { contrePreuve: true })

    /**
     * LE COÛT D'UN CHEMIN SEUL, DIT PLUTÔT QUE TU. Le grain de reprise est le
     * CHEMIN — un `addStroke` ne se coupe pas en deux — donc un chemin unique
     * assez lourd DÉBORDE le budget de 3 ms, et rien ne peut l'en empêcher. Ce
     * qui le borne est le plafond de points : au pire une frame, jamais deux.
     * On le chiffre au lieu de le taire.
     */
    const execApresPoly = await page.evaluate(() => window.encre.etat().file.execMaxMs)
    j.cas('le pire chemin LÉGAL coûte au plus une frame, pas deux',
      'execMaxMs ≤ 16,7 ms (le grain de reprise est le chemin, il ne se coupe pas)',
      `execMaxMs ${execAvantPoly} → ${execApresPoly} ms sur une polyligne de 300 segments longs`,
      execApresPoly <= 16.7)
    /**
     * GARDE DE PRÉMISSE SUR L'INSTRUMENT. `execMaxMs` sait-il monter ? Si le
     * compteur était mort — figé à zéro, jamais écrit — les six cas de temps
     * ci-dessus seraient verts sans rien mesurer. Il vaut plusieurs
     * millisecondes à ce point du banc ; « il ne dépasse jamais 1 ms » doit
     * donc tomber.
     */
    j.cas('contre-preuve · « execMaxMs ne dépasse jamais 1 ms » doit TOMBER (garde de prémisse)',
      'le pire temps de file de la session tient sous 1 ms',
      `execMaxMs ${execApresPoly} ms`, execApresPoly <= 1, { contrePreuve: true })

    /* ═════════════════ T6 — les primitives de l'API et de la main ═════════════════
     *
     * DEUX PRODUCTEURS AVAIENT ÉTÉ SUPPRIMÉS (P1-P3, la marquee en P4) ; ces cas
     * vérifient que le TROISIÈME et le QUATRIÈME — QuickShape et `dessin.primitive`
     * — tirent bien du MÊME `src/primitives.ts`. L'oracle de cette identité n'est
     * pas une lecture de code mais un CHIFFRE que deux producteurs ne
     * partageraient pas par hasard : le compte de points, imposé par la densité
     * de `polyPoints` (16 échantillons par côté, plus la fermeture).
     */
    const CADRE_T6 = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
    const TAILLE_T6 = 4
    /**
     * LES FORMES QUE CE BANC A RÉELLEMENT POSÉES. Elles s'accumulent au fil des
     * cas, et le dernier cas de la section les confronte à la liste que la
     * FAÇADE annonce (`api.schemas`) : une forme ajoutée à `FORMES` sans cas de
     * banc fait rougir, au lieu d'entrer sans preuve (leçon n°79 — dériver de la
     * structure, jamais réénumérer).
     */
    const formesJouees = new Set()

    /** La géométrie d'un trait posé, LUE DANS `strokes[]` — vérité document
     * (leçon n°48), jamais un pixel ni un mesh. Les points sont locaux au
     * premier, et une unité de cadre = un pixel de dessin (contrat de
     * `CadreResolu`) : les étendues se comparent donc directement aux entrées.
     *
     * ⚠️ ELLE TOLÈRE UN APPEL EN ÉCHEC, et ce n'est pas de la politesse : jouée
     * sur un build où `dessin.primitive` n'existe pas, une lecture de
     * `r.sortie.ids[0]` lève, `jouer()` attrape, et TOUS les cas suivants — les
     * cinq de P5 compris — cessent d'être joués. Un banc qui s'arrête au premier
     * défaut cache les autres. Elle rend `null`, qui est une MESURE : le cas
     * tombe, en le disant. */
    const RIEN = { n: -1, w: NaN, h: NaN, fin: [NaN, NaN] }
    const geometrie = async (r) => {
      if (r?.ok !== true) return RIEN
      const id = r.sortie.ids[0]
      return page.evaluate((id) => {
        const p = window.__encre.strokes[id].points
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
        for (let i = 0; i < p.length; i += 3) {
          if (p[i] < x0) x0 = p[i]
          if (p[i] > x1) x1 = p[i]
          if (p[i + 1] < y0) y0 = p[i + 1]
          if (p[i + 1] > y1) y1 = p[i + 1]
        }
        return {
          n: p.length / 3,
          w: x1 - x0,
          h: y1 - y0,
          // Départ et arrivée, EN LOCAL : le premier point vaut (0,0) par
          // construction de `triadePourAddStroke`, le dernier dit si la forme
          // se referme et où.
          fin: [p[p.length - 3], p[p.length - 2]],
        }
      }, id)
    }

    /**
     * LES DOUZE FORMES, avec leurs comptes de points DÉRIVÉS DU CONTRAT des
     * générateurs et non relevés sur la sortie : `linePoints` rend 17 points,
     * `polyPoints` en rend 16 par côté plus la fermeture (65 pour un
     * quadrilatère, 97 pour un hexagone, 161 pour une étoile à cinq branches —
     * dix sommets), `ellipsePoints` 65 et `arcPoints` 49. Un chiffre relevé
     * après coup ne prouverait que l'accord du banc avec lui-même.
     *
     * Les étendues `w`/`h` sont, elles, de la trigonométrie écrite à la main :
     * `2r·sin(60°)` pour la hauteur d'un hexagone posé pointe en haut,
     * `L·cos30 + l·sin30` pour un rectangle tourné de 30°, `r(1 − cos144°)` pour
     * la largeur d'une étoile à cinq branches.
     */
    /**
     * ⚠️ TROIS COMPTES SONT `null`, ET C'EST UN CONTRAT PLUS FORT, PAS PLUS
     * FAIBLE. L'ellipse, le cercle et l'arc valaient 65, 65 et 49 points —
     * `ellipsePoints` et `arcPoints` posaient 64 et 48 segments EN DUR, quelle
     * que soit la taille de la forme. Depuis la revue finale, ils reçoivent
     * leur densité d'`ellipseSegments`, qui la calcule pour une erreur de flèche
     * donnée : un compte figé n'est donc plus la propriété à mesurer. Ce qui
     * l'est — l'étendue EXACTE, l'isotropie au bit, et le fait que la densité
     * SUIVE vraiment le rayon — se mesure dans le bloc « densité adaptative »
     * juste après cette boucle.
     */
    const PRIMITIVES = [
      { nom: 'ligne', e: { forme: 'ligne', x1: 100, y1: 100, x2: 900, y2: 300 }, n: 17, w: 800, h: 200 },
      { nom: 'polyligne à 4 sommets', e: { forme: 'polyligne', sommets: [[100, 400], [300, 500], [500, 400], [700, 520]] }, n: 49, w: 600, h: 120 },
      { nom: 'polygone régulier à 6 côtés', e: { forme: 'polygone', cx: 500, cy: 500, r: 200, cotes: 6 }, n: 97, w: 400, h: 2 * 200 * Math.sin(Math.PI / 3) },
      { nom: 'rectangle', e: { forme: 'rectangle', x1: 300, y1: 400, x2: 700, y2: 600 }, n: 65, w: 400, h: 200 },
      { nom: 'rectangle à coins arrondis', e: { forme: 'rectangle', x1: 300, y1: 400, x2: 700, y2: 600, coins: 40 }, n: null, w: 400, h: 200 },
      { nom: 'rectangle tourné de 30°', e: { forme: 'rectangle', x1: 300, y1: 400, x2: 700, y2: 600, rotation: 30 }, n: 65, w: 400 * Math.cos(Math.PI / 6) + 200 * Math.sin(Math.PI / 6), h: 400 * Math.sin(Math.PI / 6) + 200 * Math.cos(Math.PI / 6) },
      { nom: 'carré', e: { forme: 'carre', cx: 500, cy: 500, cote: 300 }, n: 65, w: 300, h: 300 },
      { nom: 'ellipse', e: { forme: 'ellipse', cx: 500, cy: 500, rx: 300, ry: 150 }, n: null, w: 600, h: 300 },
      { nom: 'cercle', e: { forme: 'cercle', cx: 500, cy: 500, r: 220 }, n: null, w: 440, h: 440 },
      { nom: 'arc de 120°', e: { forme: 'arc', cx: 500, cy: 500, r: 250, a0: 0, a1: 120 }, n: null, w: 250 * (1 + 0.5), h: 250 },
      { nom: 'étoile à 5 branches', e: { forme: 'etoile', cx: 500, cy: 500, rExt: 250, rInt: 110, branches: 5 }, n: 161, w: 250 * (1 - Math.cos((144 * Math.PI) / 180)), h: 2 * 250 * Math.sin((72 * Math.PI) / 180) },
    ]
    /** Tolérance des étendues, en unités de cadre : les points sont rangés en
     * `Float32Array`, dont l'ulp vaut ~6·10⁻⁵ px à 800 px du centre. */
    const EPS_T6 = 0.01
    for (const c of PRIMITIVES) {
      const r = await appeler(page, 'dessin.primitive', {
        cadre: CADRE_T6, ...c.e, brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
      })
      const g = await geometrie(r)
      const bonN = c.n === null ? g.n > 0 : g.n === c.n
      const bonW = Math.abs(g.w - c.w) < EPS_T6 && Math.abs(g.h - c.h) < EPS_T6
      if (r.ok === true) formesJouees.add(c.e.forme)
      j.cas(`primitive · ${c.nom} — 1 trait, ${c.n === null ? 'points libres' : `${c.n} points`}, étendue ${c.w.toFixed(2)} × ${c.h.toFixed(2)}`,
        '1 id · compte et étendue exacts',
        r.ok ? `${r.sortie.ids.length} id · ${g.n} pts · ${g.w.toFixed(3)} × ${g.h.toFixed(3)}` : `${r.erreur.code} · ${r.erreur.message}`,
        r.ok === true && r.sortie.ids.length === 1 && bonN && bonW)
    }

    /**
     * ═══ M5 · LA DENSITÉ DES COURBES SUIT LE RAYON, ET LE CERCLE RESTE ROND ═══
     *
     * `ellipsePoints` et `arcPoints` posaient 64 et 48 segments en dur : une
     * ellipse de cinq unités recevait autant de sommets qu'une de cinq mille,
     * alors qu'`ellipseSegments` — dans le MÊME module — savait déjà calculer le
     * bon nombre. Trois propriétés se mesurent ici, et la troisième est celle
     * que le banc a fait tomber en premier.
     */
    const ptsDuCercle = async (r) => {
      const rep = await appeler(page, 'dessin.primitive', {
        cadre: CADRE_T6, forme: 'cercle', cx: 500, cy: 500, r,
        brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
      })
      if (rep.ok !== true) return { n: -1, refus: rep.erreur.message }
      const g = await geometrie(rep)
      return { n: g.n, w: g.w, h: g.h }
    }
    const petitCercle = await ptsDuCercle(12)
    const grandCercle = await ptsDuCercle(900)
    j.cas('M5 · la densité d’un cercle SUIT son rayon (elle n’est plus figée à 64 segments)',
      'le grand cercle a strictement plus de points que le petit, et les deux restent bornés [25, 257]',
      `r = 12 → ${petitCercle.n} pts · r = 900 → ${grandCercle.n} pts`,
      petitCercle.n > 24 && grandCercle.n > petitCercle.n && grandCercle.n <= 257)
    j.cas('M5 · contre-preuve · « la densité est la même quel que soit le rayon » doit TOMBER',
      'doit tomber : les deux cercles ont le même compte',
      `${petitCercle.n} vs ${grandCercle.n}`,
      petitCercle.n === grandCercle.n, { contrePreuve: true })
    /**
     * ⚠️ L'ISOTROPIE EST LA PROPRIÉTÉ QUE L'ADAPTATIF A FAILLI COÛTER, et c'est
     * ce cas-ci qui l'a dit. Un nombre de segments quelconque ne fait tomber
     * aucun échantillon sur les demi-axes : un cercle de rayon 220 sortait alors
     * 439,960 × 439,980 — une ellipse qu'on avait demandée ronde. Le compte est
     * arrondi au multiple de 4 supérieur, et les deux étendues redeviennent
     * exactes. Un compte ≡ 1 (mod 4) EST cette garantie, mesurée sur la sortie.
     */
    j.cas('M5 · le compte reste un multiple de 4 PLUS UN — c’est ce qui pose un point sur chaque demi-axe',
      'les deux comptes valent 1 modulo 4',
      `${petitCercle.n} % 4 = ${petitCercle.n % 4} · ${grandCercle.n} % 4 = ${grandCercle.n % 4}`,
      petitCercle.n % 4 === 1 && grandCercle.n % 4 === 1)
    j.cas('M5 · … et les deux cercles adaptatifs sont isotropes AU BIT',
      'w === h sur les deux, égalité stricte',
      `${petitCercle.w} vs ${petitCercle.h} · ${grandCercle.w} vs ${grandCercle.h}`,
      petitCercle.w === petitCercle.h && grandCercle.w === grandCercle.h)
    /**
     * L'ARC D'OUVERTURE NULLE — deux nombres finis, deux champs obligatoires
     * présents, aucun champ de trop : il passait TOUTES les gardes et posait
     * quarante-neuf points confondus, c'est-à-dire un pâté au rayon de la
     * brosse sous un `ok: true`.
     */
    const arcSansOuverture = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'arc', cx: 500, cy: 500, r: 200, a0: 45, a1: 45,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('M5 · un arc d’ouverture NULLE est REFUSÉ, et le refus nomme la sortie',
      'code "entree-invalide" · message citant « cercle »',
      `ok ${arcSansOuverture.ok} · ${arcSansOuverture.erreur?.code} · ${arcSansOuverture.erreur?.message}`,
      arcSansOuverture.ok === false && arcSansOuverture.erreur.code === 'entree-invalide' &&
        arcSansOuverture.erreur.message.includes('cercle'))
    j.cas('M5 · contre-preuve · « un arc a0 === a1 pose un trait » doit TOMBER',
      'doit tomber : la commande répond ok', `ok ${arcSansOuverture.ok}`,
      arcSansOuverture.ok === true, { contrePreuve: true })
    /** Un arc de 120° coûte environ le tiers d'un cercle de même rayon : la
     * densité suit l'OUVERTURE, pas seulement le rayon. */
    const arcTiers = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'arc', cx: 500, cy: 500, r: 900, a0: 0, a1: 120,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    const nArc = arcTiers.ok ? (await geometrie(arcTiers)).n : -1
    j.cas('M5 · un arc de 120° prend environ le TIERS des points du cercle de même rayon',
      `entre 25 % et 40 % de ${grandCercle.n}`,
      `${nArc} pts, soit ${grandCercle.n > 0 ? ((100 * nArc) / grandCercle.n).toFixed(1) : '—'} %`,
      nArc > 0 && nArc >= grandCercle.n * 0.25 && nArc <= grandCercle.n * 0.4)
    /**
     * ⚠️ LA DÉGÉNÉRESCENCE N'EST PAS UNE ÉGALITÉ DE FLOTTANTS, C'EST UNE
     * LONGUEUR. `a0 === a1` ne fermait le trou qu'à l'égalité EXACTE : un `a1`
     * distant de 1e-15 degré passait, l'arc retombait sur son plancher de deux
     * points confondus, et la commande répondait `ok` avec l'`ids` d'un trait —
     * exactement le pâté que le refus existe pour interdire. Le critère est
     * désormais `|a1 − a0| (rad) × r` sous `TOL_PRIMITIVE`, la MÊME tolérance
     * que les générateurs, et c'est ce cas-ci qui le prouve.
     */
    const arcInfinitesimal = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'arc', cx: 500, cy: 500, r: 200, a0: 0, a1: 1e-15,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('M5 · un arc d’ouverture INFINITÉSIMALE (a1 = a0 + 1e-15) est REFUSÉ, comme l’ouverture nulle',
      'code "entree-invalide" · message citant « cercle »',
      `ok ${arcInfinitesimal.ok} · ${arcInfinitesimal.erreur?.code} · ${arcInfinitesimal.erreur?.message}`,
      arcInfinitesimal.ok === false && arcInfinitesimal.erreur.code === 'entree-invalide' &&
        arcInfinitesimal.erreur.message.includes('cercle'))
    j.cas('M5 · contre-preuve · « seule l’égalité EXACTE des angles est refusée » doit TOMBER',
      'doit tomber : l’arc de 1e-15 degré pose un trait', `ok ${arcInfinitesimal.ok}`,
      arcInfinitesimal.ok === true, { contrePreuve: true })
    /**
     * ⚠️ L'AUTRE BOUT DU DOMAINE : DIX TOURS, ACCEPTÉS, ET BORNÉS. La densité de
     * l'arc est une FRACTION de celle d'un cercle, donc elle suit l'ouverture —
     * sans plafond, un span de dix tours demandait dix fois la densité d'un
     * cercle dans une commande ATOMIQUE que la file ne sait pas découper (et un
     * `a1` de 1e300 en demandait 10²⁹⁹, c'est-à-dire l'onglet). Le générateur
     * plafonne à QUATRE tours de densité, soit 4 × 256 + 1 points, et le schéma
     * borne les angles à ±3 600° par-dessus. Le cas mesure le plafond du
     * GÉNÉRATEUR : il tient même si le schéma s'élargit un jour.
     */
    const PTS_MAX_ARC = 4 * 256 + 1
    const arcDixTours = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'arc', cx: 500, cy: 500, r: 900, a0: 0, a1: 3600,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    const nDixTours = arcDixTours.ok === true ? (await geometrie(arcDixTours)).n : -1
    j.cas('M5 · un arc de DIX TOURS est accepté, et son compte de points reste borné',
      `ok · plus de points que l’arc de 120°, et au plus ${PTS_MAX_ARC}`,
      `ok ${arcDixTours.ok} · ${nDixTours} pts (arc de 120° : ${nArc})`,
      arcDixTours.ok === true && nDixTours > nArc && nDixTours <= PTS_MAX_ARC)
    /** Au-delà du domaine déclaré, c'est le SCHÉMA qui refuse, et il NOMME le
     * champ — un refus lisible plutôt qu'un onglet mort. */
    const arcMillionDegres = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'arc', cx: 500, cy: 500, r: 900, a0: 0, a1: 1e6,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('M5 · un arc de 1e6 degrés est REFUSÉ par le schéma, qui nomme le champ',
      'code "entree-invalide" · message citant « a1 »',
      `ok ${arcMillionDegres.ok} · ${arcMillionDegres.erreur?.code} · ${arcMillionDegres.erreur?.message}`,
      arcMillionDegres.ok === false && arcMillionDegres.erreur.code === 'entree-invalide' &&
        arcMillionDegres.erreur.message.includes('a1'))
    j.cas('M5 · contre-preuve · « un angle de 1e6 degrés est accepté » doit TOMBER',
      'doit tomber : la commande répond ok', `ok ${arcMillionDegres.ok}`,
      arcMillionDegres.ok === true, { contrePreuve: true })

    /**
     * LA BÉZIER À PART, parce que son compte de points n'est pas un contrat : il
     * dépend de la tolérance d'aplatissement. Ce qui EST un contrat, et que le
     * banc des primitives mesure déjà côté module, ce sont ses deux
     * extrémités — rendues au bit. Ici on le vérifie APRÈS le passage par le
     * cadre : la courbe part bien du point demandé et arrive au point demandé.
     */
    const bez = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'bezier', x1: 100, y1: 800, cx1: 300, cy1: 600, cx2: 700, cy2: 950, x2: 900, y2: 800,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    const gBez = await geometrie(bez)
    if (bez.ok === true) formesJouees.add('bezier')
    j.cas('primitive · bézier cubique — l’arrivée tombe exactement sur le point demandé',
      'dernier point local = (800, 0) · largeur 800 · au moins 3 points',
      bez.ok ? `fin (${gBez.fin[0].toFixed(3)}, ${gBez.fin[1].toFixed(3)}) · ${gBez.n} pts` : bez.erreur.message,
      bez.ok === true && gBez.n >= 3 && Math.abs(gBez.fin[0] - 800) < EPS_T6 &&
        Math.abs(gBez.fin[1]) < EPS_T6 && Math.abs(gBez.w - 800) < EPS_T6)

    /**
     * L'ISOTROPIE AU BIT — `carre` et `cercle` ne sont pas « à peu près »
     * réguliers. Ce sont les DEUX formes dont l'API dit une seule dimension, et
     * un générateur qui en dériverait deux valeurs par des chemins différents
     * (une division ici, une multiplication là) rendrait deux nombres voisins
     * mais distincts. L'égalité STRICTE est donc la bonne assertion, et elle
     * n'est pas gratuite : elle tomberait sur `cote/2` calculé deux fois.
     */
    const carreIso = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'carre', cx: 500, cy: 500, cote: 300, brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    const gCarre = await geometrie(carreIso)
    j.cas('primitive · le carré est isotrope AU BIT (largeur === hauteur, pas « à 10⁻⁶ près »)',
      'w === h, égalité stricte', `${gCarre.w} vs ${gCarre.h}`, gCarre.w === gCarre.h)
    const cercleIso = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'cercle', cx: 500, cy: 500, r: 220, brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    const gCercle = await geometrie(cercleIso)
    j.cas('primitive · le cercle est isotrope AU BIT — c’est une ellipse dont le rayon est dit une fois',
      'w === h, égalité stricte', `${gCercle.w} vs ${gCercle.h}`, gCercle.w === gCercle.h)
    /**
     * GARDE DE PRÉMISSE SUR L'ORACLE D'ISOTROPIE. Les deux cas ci-dessus
     * seraient verts si `geometrie` rendait deux fois la même grandeur. On lui
     * donne donc une forme franchement ANISOTROPE — l'ellipse 300 × 150 — et
     * l'affirmation « elle aussi est isotrope » doit tomber.
     */
    const ellipseAniso = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'ellipse', cx: 500, cy: 500, rx: 300, ry: 150, brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    const gAniso = await geometrie(ellipseAniso)
    j.cas('contre-preuve · « une ellipse 300 × 150 est isotrope elle aussi » doit TOMBER (garde de prémisse)',
      'w === h sur une ellipse deux fois plus large que haute',
      `${gAniso.w} vs ${gAniso.h}`, gAniso.w === gAniso.h, { contrePreuve: true })

    /**
     * LE RAYON DE COINS ÉCRÊTÉ. `rectArrondiPoints` borne `r` à la moitié du
     * plus petit côté : au-delà, il ne resterait aucun côté droit à raccorder et
     * la forme se croiserait elle-même. Un rayon de 5 000 sur un rectangle de
     * 400 × 200 doit donc rendre une forme qui tient EXACTEMENT dans la même
     * boîte — pas une forme plus grande, pas un refus.
     */
    const coinsEnormes = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'rectangle', x1: 300, y1: 400, x2: 700, y2: 600, coins: 5000,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    const gCoins = await geometrie(coinsEnormes)
    j.cas('primitive · un rayon de coins de 5 000 sur un rectangle 400 × 200 est ÉCRÊTÉ, pas refusé',
      'ok true · la forme tient dans la même boîte 400 × 200',
      coinsEnormes.ok ? `${gCoins.w.toFixed(3)} × ${gCoins.h.toFixed(3)} · ${gCoins.n} pts` : coinsEnormes.erreur.message,
      coinsEnormes.ok === true && Math.abs(gCoins.w - 400) < EPS_T6 && Math.abs(gCoins.h - 200) < EPS_T6)

    /**
     * LES REFUS. Trois portes, trois messages qui NOMMENT : le schéma pour une
     * borne (`cotes` ≥ 3), la table `REQUIS_PAR_FORME` pour un champ absent, la
     * fermeture du schéma pour une clé inventée.
     */
    const deuxCotes = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'polygone', cx: 500, cy: 500, r: 200, cotes: 2,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('primitive · un polygone à 2 côtés est refusé PAR LE SCHÉMA, avant tout générateur',
      'code "entree-invalide" · message nommant `cotes`',
      `${deuxCotes.erreur?.code} · ${deuxCotes.erreur?.message}`,
      deuxCotes.ok === false && deuxCotes.erreur.code === 'entree-invalide' &&
        deuxCotes.erreur.message.includes('cotes'))

    const champManquant = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'cercle', cx: 500, cy: 500, brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('primitive · un champ obligatoire absent est NOMMÉ avec sa forme ET la liste qu’elle exige',
      'code "entree-invalide" · message contenant "cercle", "r" et la liste complète',
      `${champManquant.erreur?.code} · ${champManquant.erreur?.message}`,
      champManquant.ok === false && champManquant.erreur.code === 'entree-invalide' &&
        champManquant.erreur.message.includes('cercle') &&
        champManquant.erreur.message.includes('cx, cy, r'))
    j.cas('contre-preuve · « une primitive incomplète passe » doit TOMBER',
      'ok true', `ok ${champManquant.ok}`, champManquant.ok === true, { contrePreuve: true })

    const cleInventee = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'cercle', cx: 500, cy: 500, r: 100, rayon: 100,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('primitive · le schéma est FERMÉ : `rayon` inventé est refusé et nommé',
      'code "entree-invalide" · message contenant "rayon"',
      `${cleInventee.erreur?.code} · ${cleInventee.erreur?.message}`,
      cleInventee.ok === false && cleInventee.erreur.message.includes('rayon'))

    /**
     * L'API NE PEUT PAS FAIRE CE QUE LA MAIN NE PEUT PAS — la butée de zoom,
     * comme pour `dessin.chemins` et `dessin.trait`. Un cadre de 10⁻³⁰⁰ unités
     * donnerait un `drawZoom` de 10³⁰³ et relèverait la butée de TOUT le
     * document ; le refus est `budget`, pas `entree-invalide`.
     */
    const cadreMinuscule = await appeler(page, 'dessin.primitive', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1e-300, h: 1e-300 },
      forme: 'carre', cx: 500, cy: 500, cote: 300, brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('primitive · un cadre trop petit est refusé par la BUTÉE DE ZOOM du document',
      'code "budget" · message nommant la butée',
      `${cadreMinuscule.erreur?.code} · ${cadreMinuscule.erreur?.message}`,
      cadreMinuscule.ok === false && cadreMinuscule.erreur.code === 'budget')

    /**
     * LE DOMAINE ANNONCÉ EST CELUI QUI EST SERVI — les deux bouts de la borne
     * de `sommets`, mesurés. 256 sommets font 255 × 16 + 1 = 4 081 points, donc
     * ils PASSENT ; 257 sont refusés PAR LE SCHÉMA, avant tout générateur, et
     * non par un `budget` après coup. Sans le second cas, la borne pourrait
     * être n'importe où.
     */
    const polyLimite = (nb) => {
      const som = []
      for (let i = 0; i < nb; i++) som.push([10 + (i % 40) * 24, 20 + Math.floor(i / 40) * 18])
      return som
    }
    const poly256 = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'polyligne', sommets: polyLimite(256),
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    const gPoly256 = await geometrie(poly256)
    j.cas('primitive · une polyligne de 256 sommets PASSE — 255 × 16 + 1 = 4 081 points, sous le plafond',
      'ok true · 4 081 points',
      poly256.ok ? `${gPoly256.n} pts` : `${poly256.erreur.code} · ${poly256.erreur.message}`,
      poly256.ok === true && gPoly256.n === 4081)
    const poly257 = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'polyligne', sommets: polyLimite(257),
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('primitive · 257 sommets sont refusés PAR LE SCHÉMA — pas par un budget après coup',
      'code "entree-invalide" · message nommant `sommets`',
      `${poly257.erreur?.code} · ${poly257.erreur?.message}`,
      poly257.ok === false && poly257.erreur.code === 'entree-invalide' &&
        poly257.erreur.message.includes('sommets'))
    j.cas('contre-preuve · « la borne de `sommets` ne mord jamais » doit TOMBER',
      '257 sommets passent eux aussi', `ok ${poly257.ok}`,
      poly257.ok === true, { contrePreuve: true })

    /**
     * LA COURBE SORTIE TRONQUÉE EST REFUSÉE, et le test est celui de
     * `verserCourbe` : une bézier tronquée compte EXACTEMENT
     * `POINTS_MAX_BEZIER + 1` points et remplace la fin de son parcours par un
     * segment droit. La poser en annonçant un succès serait une géométrie
     * fausse posée avec l'aplomb d'un calcul juste.
     */
    const bezGeante = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'bezier',
      x1: 0, y1: 0, cx1: 1e7, cy1: 1e7, cx2: -1e7, cy2: 1e7, x2: 1000, y2: 0,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('primitive · une bézier dont l’aplatissement SATURE est refusée, jamais posée tronquée',
      'code "budget" · message nommant la bézier',
      `${bezGeante.ok ? 'ok true' : `${bezGeante.erreur.code} · ${bezGeante.erreur.message}`}`,
      bezGeante.ok === false && bezGeante.erreur.code === 'budget')

    /* ───── R1 — AUCUN POINT NON FINI NE DESCEND DANS LE DOCUMENT ───── */

    /**
     * Le schéma exige des nombres FINIS, mais il ne borne pas les coordonnées :
     * un cercle de rayon 10³⁰⁸ centré à 10³⁰⁸ déborde en `Infinity` dès le
     * premier point. Sans garde, ce trait était POSÉ — invisible, non
     * sélectionnable, avec une bbox `NaN` qui empoisonne l'index spatial et la
     * boîte de sélection — et la commande répondait « ok ». C'est la classe
     * d'échec de `main.ts:1484`, et la seule façon de la voir est de la
     * chercher : l'oracle est donc DOUBLE, le refus ET l'état du document.
     */
    const traitsAvantNaN = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => !s.deleted).length)
    const deborde = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'cercle', cx: 1e308, cy: 1e308, r: 1e308,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    const apresNaN = await page.evaluate(() => ({
      traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      // La bbox NON FINIE est le symptôme que la garde existe pour empêcher.
      // On la cherche sur TOUT le document, pas seulement sur le dernier trait :
      // un trait `NaN` posé plus tôt aurait la même signature.
      bboxNonFinies: window.__encre.strokes.filter(
        (s) => !s.deleted && !(Number.isFinite(s.wx0) && Number.isFinite(s.wy0) &&
          Number.isFinite(s.wx1) && Number.isFinite(s.wy1))).length,
    }))
    j.cas('R1 · un point non fini est REFUSÉ et rien n’est posé — ni trait, ni bbox `NaN`',
      'code "interne" nommant la forme et l’indice du point · 0 trait de plus · 0 bbox non finie',
      `${deborde.ok ? 'ok true' : `${deborde.erreur.code} · ${deborde.erreur.message}`} · ` +
        `traits ${traitsAvantNaN} → ${apresNaN.traits} · ${apresNaN.bboxNonFinies} bbox non finie(s)`,
      deborde.ok === false && deborde.erreur.code === 'interne' &&
        deborde.erreur.message.includes('cercle') && deborde.erreur.message.includes('point') &&
        apresNaN.traits === traitsAvantNaN && apresNaN.bboxNonFinies === 0)
    /**
     * GARDE DE PRÉMISSE — le refus vient-il du DÉBORDEMENT, ou d'un rejet des
     * cercles en général ? Le même cercle à des coordonnées raisonnables doit
     * passer, donc « lui aussi est refusé » DOIT tomber. Sans ce cas, une
     * commande qui refuserait tous les cercles rendrait le précédent vert.
     */
    const cercleSain = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'cercle', cx: 500, cy: 500, r: 90,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('contre-preuve · « un cercle ordinaire est refusé lui aussi » doit TOMBER (garde de prémisse)',
      'ok false sur un cercle de rayon 90 au centre du cadre',
      `ok ${cercleSain.ok}`, cercleSain.ok === false, { contrePreuve: true })

    /* ───── R2 — UN CHAMP QUE LA FORME IGNORERAIT EST REFUSÉ, PAS JETÉ ───── */

    /**
     * Le schéma est PLAT : il décrit dix formes, donc il connaît `coins`,
     * `rotation` et `cotes` quelle que soit la forme demandée. Il disait donc
     * oui à `{ forme: 'cercle', …, coins: 40 }` et la commande jetait `coins`
     * sans un mot. Pour un modèle c'est le pire mode d'échec : il croit avoir
     * arrondi son cercle, la sortie dit « ok », rien ne le détrompe.
     *
     * `rotation` sur un cercle est le cas le plus subtil des trois : elle est
     * ignorée EXPRÈS (un cercle est invariant par rotation autour de son centre,
     * et le faire tourner changerait ses octets sans changer sa géométrie —
     * leçon n°76). Une liste « commune » l'aurait laissée passer.
     */
    const ignores = [
      ['coins sur un cercle', { forme: 'cercle', cx: 500, cy: 500, r: 100, coins: 40 }, 'coins'],
      ['rotation sur un cercle', { forme: 'cercle', cx: 500, cy: 500, r: 100, rotation: 30 }, 'rotation'],
      ['cotes sur une ellipse', { forme: 'ellipse', cx: 500, cy: 500, rx: 100, ry: 50, cotes: 6 }, 'cotes'],
      ['rExt sur un rectangle', { forme: 'rectangle', x1: 10, y1: 10, x2: 200, y2: 100, rExt: 50 }, 'rExt'],
    ]
    for (const [nom, entree, champ] of ignores) {
      const r = await appeler(page, 'dessin.primitive', {
        cadre: CADRE_T6, ...entree, brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
      })
      j.cas(`R2 · ${nom} est REFUSÉ et nommé, jamais jeté en silence`,
        `code "entree-invalide" · message nommant \`${champ}\` et la forme`,
        r.ok ? 'ok true — le champ a été JETÉ' : `${r.erreur.code} · ${r.erreur.message}`,
        r.ok === false && r.erreur.code === 'entree-invalide' &&
          r.erreur.message.includes(champ) && r.erreur.message.includes(entree.forme))
    }
    /**
     * GARDE DE PRÉMISSE — le refus porte-t-il sur le COUPLE champ/forme, ou sur
     * le champ tout court ? `coins` sur un RECTANGLE est lu et honoré : « lui
     * aussi est refusé » DOIT tomber. Sans ce cas, une commande qui refuserait
     * `coins` partout rendrait les quatre cas ci-dessus verts.
     */
    const coinsRect = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'rectangle', x1: 10, y1: 10, x2: 210, y2: 110, coins: 20,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('contre-preuve · « `coins` sur un rectangle est refusé lui aussi » doit TOMBER (garde de prémisse)',
      'ok false sur un rectangle à coins arrondis',
      `ok ${coinsRect.ok}`, coinsRect.ok === false, { contrePreuve: true })

    /**
     * UNE CLÉ À `undefined` EST UNE CLÉ ABSENTE — pour les deux boucles.
     *
     * ⚠️ C'EST LE CAS DE L'APPELANT PROGRAMMATIQUE, et il n'a rien
     * d'exotique : un modèle ou un script construit son entrée en une fois —
     * `{ forme, cx, cy, r, coins: options.coins }` — et les options qu'il n'a
     * pas renseignées valent `undefined`. `Object.keys` les voit quand même.
     * Les refuser ferait tomber un appel qui ne demande RIEN de plus que ce que
     * la forme lit, et les deux boucles diraient deux choses différentes du même
     * mot « absent ».
     */
    const coinsIndefini = await appeler(page, 'dessin.primitive', {
      cadre: CADRE_T6, forme: 'cercle', cx: 500, cy: 500, r: 80, coins: undefined,
      brosse: 'tech', taille: TAILLE_T6, couleur: '#101010',
    })
    j.cas('R2 · un `coins: undefined` sur un cercle PASSE — une clé sans valeur est une clé absente',
      'ok true (alors que `coins: 40` est refusé juste au-dessus)',
      coinsIndefini.ok ? 'ok true' : `${coinsIndefini.erreur.code} · ${coinsIndefini.erreur.message}`,
      coinsIndefini.ok === true)

    /* ─────────── P5 — la MAIN et l'API sur les mêmes générateurs ─────────── */

    /**
     * LA PREUVE DU GÉNÉRATEUR PARTAGÉ : un carré tracé À LA MAIN, maintenu
     * jusqu'à la cristallisation, doit sortir avec les 65 points de
     * `rectPoints` — le compte exact que `dessin.primitive` vient de rendre
     * pour son propre carré. Deux producteurs ne tomberaient pas sur ce chiffre
     * par hasard.
     */
    await choisirOutil(page, 'pinceau')
    const mainLevee = async (pts) => {
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
      const avant = await page.evaluate(() => window.__encre.strokes.length)
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      const d = [Math.round(pts[pts.length - 1][0]), Math.round(pts[pts.length - 1][1])]
      // Le maintien de `banc-primitives` : la pointe VIVANTE (des `pointermove`
      // sous `QS_PRESENCE_MS`) et IMMOBILE (au même pixel, donc sous
      // `QS_IMMOBILE_PX`), 23 × 60 ms = 1 380 ms pour un seuil de 1 000.
      for (let i = 0; i < 23; i++) {
        await cdp.send('Input.dispatchMouseEvent', {
          type: 'mouseMoved', x: d[0], y: d[1], button: 'left', buttons: 1,
          clickCount: 1, pointerType: 'pen', force: 0.7,
        })
        await page.waitForTimeout(60)
      }
      await frame(page, 3)
      const vu = await page.evaluate(() => window.__encre.quickShapeVu())
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased', x: d[0], y: d[1], button: 'left', buttons: 0,
        clickCount: 1, pointerType: 'pen', force: 0,
      })
      await frame(page, 3)
      const apres = await page.evaluate(() => window.__encre.strokes.length)
      const n = apres > avant
        ? await page.evaluate((id) => window.__encre.strokes[id].points.length / 3, avant)
        : -1
      return { vu, pose: apres - avant, n }
    }
    /** Un contour fermé TREMBLÉ de ±1 px — ce qu'une main pose vraiment. */
    const contourMain = (sommets, parCote) => {
      const out = []
      for (let s = 0; s < sommets.length; s++) {
        const a = sommets[s]
        const b = sommets[(s + 1) % sommets.length]
        for (let i = 0; i < parCote; i++) {
          const t = i / parCote
          out.push([
            a[0] + (b[0] - a[0]) * t + ((i * 7) % 3) - 1,
            a[1] + (b[1] - a[1]) * t + ((i * 5) % 3) - 1,
            0.7,
          ])
        }
      }
      out.push([sommets[0][0], sommets[0][1], 0.7])
      return out
    }
    const sommetsReguliers = (cx, cy, r, n) => {
      const s = []
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i / n) * Math.PI * 2
        s.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
      }
      return s
    }

    const qsCarre = await mainLevee(contourMain([[420, 300], [700, 302], [703, 582], [421, 580]], 14))
    j.cas('P5 · un carré tracé à la main est RECONNU puis REDESSINÉ par `rectPoints` — 65 points, comme l’API',
      'forme "poly:carre" · 1 trait posé · 65 points',
      `${qsCarre.vu} · ${qsCarre.pose} trait · ${qsCarre.n} pts`,
      qsCarre.vu === 'poly:carre' && qsCarre.pose === 1 && qsCarre.n === 65)

    const qsHexa = await mainLevee(contourMain(sommetsReguliers(600, 430, 190, 6), 12))
    j.cas('P5 · un hexagone tracé à la main sort de `polygonePoints` — 6 × 16 + 1 = 97 points',
      'forme "poly:polygone" · 97 points', `${qsHexa.vu} · ${qsHexa.n} pts`,
      qsHexa.vu === 'poly:polygone' && qsHexa.n === 97)

    const qsEtoile = await mainLevee(contourMain(
      (() => {
        const s = []
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i / 10) * Math.PI * 2
          const r = i % 2 === 0 ? 200 : 88
          s.push([600 + Math.cos(a) * r, 430 + Math.sin(a) * r])
        }
        return s
      })(), 9))
    j.cas('P5 · une étoile à 5 branches tracée à la main sort d’`etoilePoints` — 10 × 16 + 1 = 161 points',
      'forme "poly:etoile" · 161 points', `${qsEtoile.vu} · ${qsEtoile.n} pts`,
      qsEtoile.vu === 'poly:etoile' && qsEtoile.n === 161)

    /**
     * LE CHEMIN D'AVANT, INTACT — un vrai losange (diagonales 400 × 200, donc
     * des angles à 53° et 127°) reste le `quad` qu'il a toujours été : quatre
     * coins tels que la main les a posés, densifiés par `polyPoints`. C'est la
     * moitié « additive » de la promesse de la tranche, et sans ce cas elle ne
     * serait qu'une intention.
     */
    const qsLosange = await mainLevee(contourMain([[600, 330], [800, 430], [600, 530], [400, 430]], 14))
    j.cas('P5 · un vrai losange reste un `quad` — la régularisation ne vole pas le chemin d’avant',
      'forme "poly:quad" · 65 points (4 côtés densifiés par `polyPoints`)',
      `${qsLosange.vu} · ${qsLosange.n} pts`,
      qsLosange.vu === 'poly:quad' && qsLosange.n === 65)

    /**
     * LA NON-RÉGRESSION QUI COÛTAIT LE PLUS CHER : un cercle tracé à la main
     * rend, après simplification, huit sommets tous au même rayon du centroïde
     * — un « octogone régulier » parfait pour les tests de rayon. Seul le
     * discriminant de DROITURE DES CÔTÉS (`PART_FLECHE_DROITE`) l'empêche de
     * devenir un polygone, et le bloc du polygone fermé passe AVANT le test
     * d'ellipse. Sans ce cas, la tranche aurait emporté l'ellipse.
     */
    const cercleMain = []
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2
      cercleMain.push([640 + Math.cos(a) * 170 + ((i * 5) % 3) - 1, 430 + Math.sin(a) * 170 + ((i * 3) % 3) - 1, 0.7])
    }
    const qsCercle = await mainLevee(cercleMain)
    j.cas('P5 · un cercle tracé à la main reste une ELLIPSE — la régularisation ne vole pas la forme d’avant',
      'forme "ellipse" · 65 points (`ellipsePoints`)', `${qsCercle.vu} · ${qsCercle.n} pts`,
      qsCercle.vu === 'ellipse' && qsCercle.n === 65)
    j.cas('contre-preuve · « un cercle tracé à la main est reconnu comme polygone » doit TOMBER',
      'forme "poly:polygone" sur un cercle', String(qsCercle.vu),
      qsCercle.vu === 'poly:polygone', { contrePreuve: true })

    /**
     * LE RECTANGLE NON CARRÉ — une sortie de `regulariser` qu'aucun autre cas
     * n'atteint. 400 × 200 : le rapport des côtés est 2, très au-delà des 12 %
     * d'`ECART_CARRE`, donc la forme sort `rectangle` et non `carre`. Sans lui,
     * la moitié de la branche à quatre coins n'était mesurée nulle part.
     */
    const qsRect = await mainLevee(contourMain([[400, 330], [800, 332], [803, 532], [402, 530]], 14))
    j.cas('P5 · un rectangle NON carré tracé à la main sort de `rectPoints` — 4 × 16 + 1 = 65 points',
      'forme "poly:rectangle" · 65 points', `${qsRect.vu} · ${qsRect.n} pts`,
      qsRect.vu === 'poly:rectangle' && qsRect.n === 65)

    /**
     * LE PENTAGONE — le cas IMPAIR, et c'est la raison d'être de
     * `sansSommetsPlats`. Sur un tracé fermé, Douglas-Peucker retient d'abord le
     * point le plus ÉLOIGNÉ du départ ; sur un polygone à nombre impair de
     * côtés, ce point est un MILIEU DE CÔTÉ et non un coin. MESURÉ avant le
     * correctif : six sommets pour cinq coins, rapport de rayons 1,50 au lieu de
     * 1,00, et le pentagone repartait vers l'ellipse. L'HEXAGONE, lui, est pair
     * et ne prouve rien de ce retrait — il passait déjà.
     */
    const qsPenta = await mainLevee(contourMain(sommetsReguliers(600, 430, 190, 5), 12))
    j.cas('P5 · un pentagone tracé à la main sort de `polygonePoints` — 5 × 16 + 1 = 81 points',
      'forme "poly:polygone" · 81 points', `${qsPenta.vu} · ${qsPenta.n} pts`,
      qsPenta.vu === 'poly:polygone' && qsPenta.n === 81)

    const qsTri = await mainLevee(contourMain([[600, 280], [780, 590], [420, 590]], 18))
    j.cas('P5 · un triangle tracé à la main garde son chemin — 3 × 16 + 1 = 49 points',
      'forme "poly:triangle" · 49 points', `${qsTri.vu} · ${qsTri.n} pts`,
      qsTri.vu === 'poly:triangle' && qsTri.n === 49)

    /**
     * LA COUVERTURE, DÉRIVÉE DE LA FAÇADE ET NON RÉÉNUMÉRÉE (leçon n°79).
     *
     * ⚠️ CE CAS EXISTE PARCE QU'UNE LISTE DE CAS ÉCRITE À LA MAIN OUBLIE. Deux
     * des formes que P5 ajoute étaient arrivées sans cas committé, et rien ne
     * l'avait dit — un banc ne signale pas ce qu'il ne joue pas. On lit donc les
     * formes que la façade ANNONCE (`api.schemas` → l'énumération du champ
     * `forme`) et on exige que chacune ait été réellement POSÉE plus haut. Une
     * forme ajoutée à `FORMES` sans cas de banc fait désormais rougir celui-ci.
     */
    /**
     * LA COMMANDE EST-ELLE ANNONCÉE ? Une commande qui répond mais que
     * `api.schemas` et `api.aide` ignorent est INVISIBLE pour un modèle : il ne
     * peut pas la découvrir, donc elle n'existe pas pour lui. Les deux portes
     * sont interrogées, parce qu'elles se remplissent depuis deux endroits — la
     * table `SCHEMAS` pour l'une, la liste des commandes pour l'autre — et
     * qu'une tranche peut n'en tenir qu'une à jour.
     */
    const vitrine = await page.evaluate(async () => {
      const s = await window.encre.appeler('api.schemas')
      const a = await window.encre.appeler('api.aide', { commande: 'dessin.primitive' })
      const p = s.sortie?.schemas?.['dessin.primitive']
      return {
        dansSchemas: p !== undefined && p.mutante === true && typeof p.description === 'string',
        description: p?.description?.slice(0, 40) ?? null,
        aide: a.ok === true && a.sortie.commande === 'dessin.primitive',
        memeDescription: a.ok === true && a.sortie.description === p?.description,
      }
    })
    j.cas('T6 · `dessin.primitive` est ANNONCÉE par `api.schemas` ET par `api.aide`, d’une seule description',
      'présente aux deux portes · mutante · même texte des deux côtés',
      JSON.stringify(vitrine),
      vitrine.dansSchemas === true && vitrine.aide === true && vitrine.memeDescription === true)

    const annoncees = await page.evaluate(async () => {
      const r = await window.encre.appeler('api.schemas')
      return r.sortie.schemas['dessin.primitive'].entree.champs.forme.valeurs
    })
    const oubliees = annoncees.filter((f) => !formesJouees.has(f))
    j.cas('T6 · TOUTE forme annoncée par la façade a été posée par ce banc',
      `${annoncees.length} formes annoncées, 0 sans cas`,
      `${annoncees.length} annoncées · ${formesJouees.size} jouées` +
        (oubliees.length > 0 ? ` · SANS CAS : ${oubliees.join(', ')}` : ''),
      annoncees.length > 0 && oubliees.length === 0)
    /**
     * GARDE DE PRÉMISSE SUR CETTE COUVERTURE : sait-elle voir un trou ? On lui
     * soumet la même liste plus une forme qui n'existe pas, et « rien ne
     * manque » DOIT tomber. Sans elle, un `annoncees` vide — une lecture de
     * schéma qui aurait changé de forme — rendrait le cas vert en ne comparant
     * rien.
     */
    const avecTrou = [...annoncees, 'trapeze'].filter((f) => !formesJouees.has(f))
    j.cas('contre-preuve · une forme annoncée SANS cas de banc passerait inaperçue',
      'aucun trou détecté alors qu’une forme jamais posée est dans la liste',
      `trous vus : ${avecTrou.join(', ') || 'aucun'}`,
      avecTrou.length === 0, { contrePreuve: true })


    /* ═══════════════════ T7 — vision, caméra et repères ═══════════════════ */

    /**
     * LA CAPTURE RASTER. `largeurPx` est la LARGEUR de l'image et la hauteur
     * s'en déduit par la forme du cadre : sur un cadre carré, 400 × 400.
     */
    const execAvantT7 = await page.evaluate(() => window.encre.etat().file.execMaxMs)
    const capt = await capturerAvecReprise(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      largeurPx: 400, fond: true, format: 'png',
    })
    j.cas('T7 · vision.capturer rend une image PNG en base64 à la largeur demandée',
      'largeur 400 · hauteur 400 · image data:image/png',
      `ok ${capt.ok} · ${capt.essais} essai(s) · ${capt.ok ? `${capt.sortie.largeur}×${capt.sortie.hauteur} · ${capt.sortie.image.slice(0, 22)}` : capt.erreur.message}`,
      capt.ok === true && capt.sortie.largeur === 400 && capt.sortie.hauteur === 400 &&
        capt.sortie.image.startsWith('data:image/png;base64,'))

    const traitsAvantAnnot = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    const captAnnotee = await capturerAvecReprise(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      largeurPx: 400, fond: true, format: 'png',
      annoter: { grille: 100, graduations: true },
    })
    const traitsApresAnnot = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    j.cas('T7 · l’annotation change l’IMAGE, et JAMAIS le document',
      'image différente · nbTraits inchangé',
      `image ≠ ${captAnnotee.ok === true && captAnnotee.sortie.image !== capt.sortie.image} · traits ${traitsAvantAnnot} → ${traitsApresAnnot}`,
      captAnnotee.ok === true && captAnnotee.sortie.image !== capt.sortie.image &&
        traitsApresAnnot === traitsAvantAnnot)

    /**
     * UNE GRILLE PLUS FINE QUE L'IMAGE EST UN APLAT, pas une aide : la façade
     * REFUSE en chiffrant le pas obtenu, au lieu de rendre une image bleue.
     */
    const grilleFine = await appeler(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      largeurPx: 64, annoter: { grille: 1 },
    })
    j.cas('T7 · une grille plus fine que l’image est REFUSÉE, avec le pas en pixels',
      'code "entree-invalide" · message nommant « annoter.grille »',
      `code ${grilleFine.erreur?.code} · ${grilleFine.erreur?.message ?? 'aucune erreur'}`,
      grilleFine.ok === false && grilleFine.erreur.code === 'entree-invalide' &&
        grilleFine.erreur.message.includes('annoter.grille'))

    /**
     * LE PLAFOND DE LIGNES — la seconde borne de l'annotation, et celle que le
     * pas en pixels ne donnait PAS. Sur un cadre quatre fois plus haut que
     * large, un pas de 5 unités tient largement les 2 px d'image (10 px ici) et
     * demande pourtant 801 lignes en hauteur, tracées dans le ticker de
     * drainage. Le refus les COMPTE.
     */
    const grilleTropDense = await appeler(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 4000 },
      largeurPx: 1000, annoter: { grille: 5 },
    })
    j.cas('T7 · une grille de trop de lignes est REFUSÉE, avec le compte par axe',
      'code "entree-invalide" · message donnant le nombre de lignes',
      `code ${grilleTropDense.erreur?.code} · ${(grilleTropDense.erreur?.message ?? 'aucune erreur').slice(0, 120)}`,
      grilleTropDense.ok === false && grilleTropDense.erreur.code === 'entree-invalide' &&
        grilleTropDense.erreur.message.includes('801'))
    /**
     * GARDE DE PRÉMISSE — le MÊME pas sur un cadre CARRÉ ne demande que 201
     * lignes par axe et doit PASSER.
     *
     * ⚠️ PAR LA REPRISE, ET LA COLONNE OBSERVÉE EST LUE, PAS ÉCRITE. Cette
     * capture-là dessine vraiment : un refus `budget` transitoire (document en
     * cours de cuisson) l'aurait fait rougir pour une raison qui n'a rien à
     * voir avec le plafond de lignes, et une colonne observée constante
     * n'aurait rien montré du pourquoi.
     */
    const carreDense = await capturerAvecReprise(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
      largeurPx: 1000, annoter: { grille: 5 },
    })
    j.cas('contre-preuve · « un pas de 5 est refusé sur un cadre CARRÉ aussi » doit TOMBER (garde de prémisse)',
      'refus sur 1000 × 1000, où le même pas ne demande que 201 lignes par axe',
      `ok ${carreDense.ok} · ${carreDense.essais} essai(s)` +
        (carreDense.ok ? '' : ` · code ${carreDense.erreur?.code} · ${carreDense.erreur?.message}`),
      carreDense.ok === false, { contrePreuve: true })

    /**
     * UN CADRE TROP ALLONGÉ dépasse le plafond de pixels de l'exporteur AVANT
     * d'atteindre celui de `largeurPx` : le refus arrive AVANT tout
     * redimensionnement, et il chiffre les deux plafonds.
     */
    const tropHaut = await page.evaluate(async () => {
      const avant = window.__encre.repeinturesCapture()
      const r = await window.encre.appeler('vision.capturer', {
        cadre: { type: 'boite', x: 0, y: 0, w: 1, h: 1e6 },
        largeurPx: 2048,
      })
      return { r, avant, apres: window.__encre.repeinturesCapture() }
    })
    /**
     * ⚠️ « AVANT LE REDIMENSIONNEMENT » EST UNE AFFIRMATION SUR CE QUI SE PASSE
     * **PENDANT** L'APPEL, ET UNE SONDE POSÉE AUTOUR NE PEUT PAS LA PORTER.
     *
     * Ce cas lisait la taille du renderer avant et après. Elle est identique
     * dans les DEUX mondes : un refus prononcé après le redimensionnement
     * serait suivi du `finally` qui restaure la taille, et la sonde ne verrait
     * rien passer. Une mesure qui répond la même chose dans les deux cas ne les
     * sépare pas (leçon n°85) — le cas était vert pour une raison qui n'avait
     * rien à voir avec son titre.
     *
     * LE COMPTEUR DE REPEINTURES, LUI, SÉPARE. Un refus au PAS 1 n'appelle
     * jamais `capturerCadre`, donc rien n'est épinglé, redimensionné ni rendu :
     * delta 0. Un refus prononcé après le redimensionnement passe forcément par
     * le `finally` qui répare l'écran : delta ≥ 1. C'est une trace que le
     * monde fautif LAISSE et que le monde correct ne laisse pas.
     */
    const deltaTropHaut = tropHaut.apres - tropHaut.avant
    j.cas('T7 · un cadre trop allongé est refusé AVANT tout redimensionnement, et le refus CHIFFRE la demande',
      'code "budget" · message contenant « 2048 × 2048000000 » · 0 repeinture (rien n’a été touché)',
      `code ${tropHaut.r.erreur?.code} · ${(tropHaut.r.erreur?.message ?? '').slice(0, 80)}` +
        ` · repeintures ${tropHaut.avant} → ${tropHaut.apres} (delta ${deltaTropHaut})`,
      tropHaut.r.ok === false && tropHaut.r.erreur.code === 'budget' &&
        tropHaut.r.erreur.message.includes('2048 × 2048000000') && deltaTropHaut === 0)
    j.cas('contre-preuve · « le refus arrive APRÈS le redimensionnement » doit TOMBER',
      'au moins une repeinture, donc un écran réparé après coup',
      `delta ${deltaTropHaut}`, deltaTropHaut >= 1, { contrePreuve: true })

    /**
     * `vision.vue` EST LA VUE : il n'accepte pas de `cadre` qu'il remplacerait
     * ensuite en silence. Le schéma est fermé, donc la clé est NOMMÉE.
     */
    const vueAvecCadre = await appeler(page, 'vision.vue', { cadre: { type: 'vue' }, largeurPx: 64 })
    j.cas('T7 · vision.vue REFUSE un `cadre` au lieu de l’ignorer',
      'code "entree-invalide" · message nommant « cadre »',
      `code ${vueAvecCadre.erreur?.code} · ${vueAvecCadre.erreur?.message ?? 'aucune erreur'}`,
      vueAvecCadre.ok === false && vueAvecCadre.erreur.code === 'entree-invalide' &&
        vueAvecCadre.erreur.message.includes('cadre'))

    /**
     * LA CAPTURE EMPRUNTE LA CAMÉRA, ELLE NE LA DÉPLACE PAS. On capture une
     * région ARBITRAIRE (loin de la vue) et la pose doit revenir au bit.
     */
    const pose0 = await appeler(page, 'camera.pose')
    const captLoin = await capturerAvecReprise(page, 'vision.capturer', {
      cadre: { type: 'boite', x: 12345, y: 6789, w: 500, h: 500 },
      largeurPx: 256, fond: true, format: 'png',
    })
    const pose1 = await appeler(page, 'camera.pose')
    j.cas('T7 · une capture d’une région ARBITRAIRE ne déplace pas la caméra',
      'pose identique au bit',
      `capture ok ${captLoin.ok} · ${JSON.stringify(pose0.sortie)} vs ${JSON.stringify(pose1.sortie)}`,
      captLoin.ok === true && JSON.stringify(pose0.sortie) === JSON.stringify(pose1.sortie))
    j.cas('contre-preuve · « la caméra a bougé pendant la capture » doit TOMBER',
      'pose différente', 'comparaison des deux poses',
      JSON.stringify(pose0.sortie) !== JSON.stringify(pose1.sortie), { contrePreuve: true })

    /* ── la caméra se pilote, et elle répond sa pose ── */
    const zoomAvant = pose1.sortie.zoom
    const apresZoom = await appeler(page, 'camera.zoomer', { facteur: 4 })
    j.cas('T7 · camera.zoomer multiplie le zoom et REND la pose atteinte',
      `zoom ${zoomAvant} × 4`,
      `zoom ${apresZoom.sortie?.zoom} (attendu ${zoomAvant * 4})`,
      apresZoom.ok === true && Math.abs(apresZoom.sortie.zoom / (zoomAvant * 4) - 1) < 1e-9)
    await appeler(page, 'camera.zoomer', { facteur: 0.25 })

    const repereInconnu = await appeler(page, 'camera.allerRepere', { id: 999999 })
    j.cas('T7 · un repère qui n’existe pas rend « inconnu », jamais « entree-invalide »',
      'code "inconnu"',
      `code ${repereInconnu.erreur?.code} · ${repereInconnu.erreur?.message}`,
      repereInconnu.ok === false && repereInconnu.erreur.code === 'inconnu')

    /**
     * ═══════════════ BANC 3 (spec §9) — UN CADRE DE REPÈRE PROFOND ═══════════
     *
     * On plonge, on pose un repère (donc son nœud est matérialisé), on remonte,
     * puis on dessine `M 100 100 L 900 100` DANS ce cadre et on le capture. Le
     * trait doit se lire sur la ligne y = 100 de l'image, à ±1 px près.
     *
     * ⚠️ LA MESURE EST UN CENTROÏDE, PAS UN MAXIMUM. Un trait de 12 unités
     * couvre une douzaine de lignes SATURÉES : « la ligne la plus rouge » y
     * désigne la PREMIÈRE des douze, c'est-à-dire le bord haut du trait, et un
     * banc qui mesure un bord en croyant mesurer un axe se trompe de cinq
     * pixels sans jamais rougir. Le barycentre pondéré par la marque rouge
     * désigne l'axe, et il est de surcroît insensible à la ligne de grille
     * bleue que l'annotation pose EXACTEMENT sur y = 100 (leçon n°85 : un
     * instrument qui ne sait pas séparer deux causes n'en mesure aucune).
     *
     * ⚠️ La référence de couleur est le PAPIER DU DOCUMENT, jamais un
     * échantillon d'écran (leçon n°131 : au fond du zoom, ce qui « devrait
     * être du fond » peut être du sujet) : on cherche un EXCÈS DE ROUGE sur
     * les deux autres canaux, une grandeur que le papier ne peut pas produire.
     */
    await page.evaluate(async () => {
      const E = window.__encre
      for (let k = 0; k < 10; k++) {
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 10)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      }
      await new Promise((r) => setTimeout(r, 300))
    })
    await frame(page, 3)
    const rep = await appeler(page, 'reperes.creer', { nom: 'banc-profond' })
    const prof = await page.evaluate(() => window.__encre.camera.profondeur())
    j.cas('prémisse · le repère créé est PROFOND (sinon le cas ne teste rien)',
      'étage ≥ 1', `étage ${prof.etage} · zoomLog2 ${prof.log2.toFixed(1)} · repère ${JSON.stringify(rep.sortie)}`,
      rep.ok === true && prof.etage >= 1 && rep.sortie.etage >= 1)

    const liste = await appeler(page, 'reperes.lister')
    j.cas('T7 · reperes.lister rend le repère qu’on vient de poser, avec son étage',
      'le repère « banc-profond » présent, étage ≥ 1',
      `${liste.sortie?.reperes?.length} repère(s) · ${JSON.stringify(liste.sortie?.reperes?.find((r) => r.id === rep.sortie?.id))}`,
      liste.ok === true &&
        liste.sortie.reperes.some((r) => r.id === rep.sortie.id && r.nom === 'banc-profond' && r.etage >= 1))

    // On remonte : la commande doit atteindre le cadre profond SANS y naviguer.
    await page.evaluate(async () => {
      const E = window.__encre
      E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 1 / E.camera.zoom)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    })
    await frame(page, 3)
    const enSurface = await page.evaluate(() => window.__encre.camera.profondeur().etage)
    j.cas('prémisse · on est REMONTÉ en surface avant de viser le cadre profond',
      'étage 0', `étage ${enSurface}`, enSurface === 0)

    const traitProfond = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'repere', id: rep.sortie.id },
      chemins: [{ d: 'M 100 100 L 900 100', brosse: 'tech', taille: 12, couleur: '#e01020' }],
    })
    const poseAvantVue = await appeler(page, 'camera.pose')
    const vue = await capturerAvecReprise(page, 'vision.capturer', {
      cadre: { type: 'repere', id: rep.sortie.id },
      largeurPx: 1000, fond: true, format: 'png',
      annoter: { grille: 100, graduations: true },
    })
    const poseApresVue = await appeler(page, 'camera.pose')
    const colonne = await page.evaluate(async (dataUrl) => {
      const img = new Image()
      await new Promise((r) => { img.onload = r; img.src = dataUrl })
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0)
      /**
       * LA COLONNE 543, ET SURTOUT PAS 500 : le pas de grille demandé est de
       * 100 unités, donc x = 500 est une LIGNE DE GRILLE — la sonde y lisait
       * du rouge lavé de bleu (pic 39 au lieu de 192) et concluait « pas de
       * trait ». Une sonde posée sur son propre instrument ne mesure que lui.
       */
      const d = ctx.getImageData(543, 0, 1, img.height).data
      // L'EXCÈS DE ROUGE sur les deux autres canaux, ligne par ligne, puis le
      // BARYCENTRE des lignes marquées : l'axe du trait, pas son bord.
      // `y + 0,5` = le CENTRE du pixel : une ligne de pixels couvre [y, y+1[,
      // et c'est la seule convention où l'axe d'un trait de largeur paire
      // tombe sur un entier.
      let somme = 0
      let poids = 0
      let pic = 0
      let lignes = 0
      for (let y = 0; y < img.height; y++) {
        const s = d[y * 4] - Math.max(d[y * 4 + 1], d[y * 4 + 2])
        if (s > pic) pic = s
        if (s > 60) { somme += (y + 0.5) * s; poids += s; lignes++ }
      }
      return { y: poids > 0 ? somme / poids : -1, pic, lignes, hauteur: img.height, largeur: img.width }
    }, vue.sortie?.image ?? '')
    j.cas('BANC 3 · un chemin posé dans un cadre de repère PROFOND tombe sur la ligne 100 de la capture',
      'y = 100 ± 1 px sur une image de 1000 px de large',
      `trait ${traitProfond.ok} · capture ${vue.ok}${vue.ok ? '' : ` (${vue.erreur?.code} ${vue.erreur?.message})`}` +
        ` · y ${colonne.y.toFixed(2)} · pic de rouge ${colonne.pic} · ${colonne.lignes} lignes marquées` +
        ` · image ${colonne.largeur}×${colonne.hauteur}`,
      traitProfond.ok === true && vue.ok === true && colonne.lignes > 0 &&
        Math.abs(colonne.y - 100) <= 1 && colonne.pic > 60)
    j.cas('contre-preuve · « le trait est n’importe où dans l’image » doit TOMBER',
      'y hors de [99, 101]', `y ${colonne.y.toFixed(2)}`,
      colonne.lignes > 0 && Math.abs(colonne.y - 100) > 1, { contrePreuve: true })
    j.cas('BANC 3 · la capture d’un cadre PROFOND laisse la caméra en surface, au bit',
      'pose identique avant/après',
      `${JSON.stringify(poseAvantVue.sortie)} vs ${JSON.stringify(poseApresVue.sortie)}`,
      JSON.stringify(poseAvantVue.sortie) === JSON.stringify(poseApresVue.sortie))

    /**
     * ET LA MÊME GÉOMÉTRIE PAR L'AUTRE PORTE : `camera.cadrer` sur ce cadre
     * DESCEND dans le nœud du repère. C'est ce qui distingue « la capture a
     * marché » de « la capture a marché par accident » — les deux chemins
     * (épingler pour capturer, voyager pour regarder) doivent désigner le même
     * lieu, et le second se lit sur la pose.
     */
    const cadre = await appeler(page, 'camera.cadrer', { cadre: { type: 'repere', id: rep.sortie.id } })
    j.cas('T7 · camera.cadrer sur un cadre profond DESCEND dans son nœud',
      `nd = ${rep.sortie?.nd} · étage ≥ 1`,
      `nd ${cadre.sortie?.nd} · étage ${cadre.sortie?.etage} · zoom ${cadre.sortie?.zoom}`,
      cadre.ok === true && cadre.sortie.nd === rep.sortie.nd && cadre.sortie.etage >= 1)
    j.cas('contre-preuve · « cadrer un repère profond reste à la racine » doit TOMBER',
      'nd 0 après cadrage', `nd ${cadre.sortie?.nd}`,
      cadre.ok === true && cadre.sortie.nd === 0, { contrePreuve: true })

    /**
     * LA VITRINE, POUR LES HUIT COMMANDES DE T7 : une commande qui répond mais
     * que `api.schemas` ignore est INVISIBLE pour un modèle, donc inexistante.
     */
    const vitrineT7 = await page.evaluate(async () => {
      const s = await window.encre.appeler('api.schemas')
      const noms = ['vision.capturer', 'vision.vue', 'camera.pose', 'camera.allerRepere',
        'camera.cadrer', 'camera.zoomer', 'reperes.lister', 'reperes.creer']
      const manquantes = []
      for (const n of noms) {
        const f = s.sortie?.schemas?.[n]
        const a = await window.encre.appeler('api.aide', { commande: n })
        if (f === undefined || a.ok !== true || a.sortie.description !== f.description) manquantes.push(n)
      }
      return { total: noms.length, manquantes }
    })
    j.cas('T7 · les huit commandes sont ANNONCÉES par api.schemas ET par api.aide, d’une seule description',
      '8 commandes présentes aux deux portes',
      `${vitrineT7.total - vitrineT7.manquantes.length}/${vitrineT7.total}` +
        (vitrineT7.manquantes.length > 0 ? ` · MANQUANTES : ${vitrineT7.manquantes.join(', ')}` : ''),
      vitrineT7.manquantes.length === 0)

    /**
     * ═══ MINEUR 1 — EXACTEMENT UNE REPEINTURE PAR CAPTURE ═══
     *
     * ⚠️ **NI DEUX, NI ZÉRO, ET LES DEUX BORNES SONT DES DÉFAUTS RÉELS.** Deux
     * était le constat d'origine : l'exporteur repeint dans son `finally` pour
     * réparer l'écran après SES changements, donc — appelé par la façade — à
     * la taille TRANSITOIRE de l'image, sur un état que personne ne regardera,
     * avant que notre `finally` restaure la vraie taille. Une frame complète et
     * un `viderFileMontage` de 100 ms pour rien.
     *
     * Zéro était le défaut de la correction, et il était PIRE : le drainage
     * tourne à `UPDATE_PRIORITY.UTILITY`, donc APRÈS la passe de rendu de Pixi.
     * Il est le dernier de la frame, et la frame se terminait sur
     * `renderer.resize` — backbuffer remis à zéro, composité tel quel. Un
     * clignotement plein écran par capture, que `camera.dirty` ne rattrapait
     * qu'à la frame SUIVANTE.
     *
     * L'écran final est juste dans les trois cas : aucun pixel, lu après coup,
     * ne sait dire lequel des trois on a. Seul le compteur le dit (n°104).
     */
    const repeintAvant = await page.evaluate(() => window.__encre.repeinturesCapture())
    const captRepeint = await capturerAvecReprise(page, 'vision.vue', { largeurPx: 256 })
    const repeintApres = await page.evaluate(() => window.__encre.repeinturesCapture())
    const deltaRepeint = repeintApres - repeintAvant
    /**
     * ⚠️ UNE REPEINTURE **PAR ESSAI**, ET NON « UNE » TOUT COURT. Un refus de
     * cuisson est prononcé par l'exporteur au PAS 2, donc APRÈS que
     * `capturerCadre` a épinglé, redimensionné et tout rendu dans son
     * `finally` : un essai refusé repeint lui aussi, et il le DOIT — c'est le
     * même `finally` qui répare l'écran. Écrire `delta === 1` supposait en
     * silence que la capture passe du premier coup ; sur un document en cours
     * de cuisson, le cas aurait rougi en accusant la mauvaise cause.
     */
    j.cas('T7 · une capture d’API repeint l’écran EXACTEMENT une fois PAR ESSAI',
      'delta = nombre d’essais — ni 2 par essai (repeinture perdue à la taille de capture) ni 0 (frame composite un backbuffer vide)',
      `repeintures ${repeintAvant} → ${repeintApres} (delta ${deltaRepeint}) · ${captRepeint.essais} essai(s) · ok ${captRepeint.ok}`,
      captRepeint.ok === true && deltaRepeint === captRepeint.essais)
    j.cas('contre-preuve · « la capture repeint DEUX fois par essai » doit TOMBER (le constat d’origine)',
      'delta ≥ 2 × essais', `delta ${deltaRepeint} pour ${captRepeint.essais} essai(s)`,
      deltaRepeint >= 2 * captRepeint.essais, { contrePreuve: true })
    j.cas('contre-preuve · « la capture ne repeint PAS » doit TOMBER (le clignotement)',
      'delta 0', `delta ${deltaRepeint}`, deltaRepeint === 0, { contrePreuve: true })

    /**
     * ═══ ET LA PREUVE AU PIXEL — AUCUNE FRAME NE FINIT VIDE ═══
     *
     * ⚠️ ELLE SE PREND **DANS** LA FRAME, PAS APRÈS. Une capture d'écran prise
     * une fois la commande finie ne dit rien : le clignotement dure une frame
     * et l'écran est juste avant comme après. On pose donc une sonde sur le
     * ticker, à une priorité INFÉRIEURE à celle du drainage — donc la toute
     * dernière de la frame, après le `resize` — et on lit le tampon de dessin
     * tel qu'il sera composité.
     *
     * La sonde est en LECTURE PURE : elle ne lit que si le tampon par défaut
     * est DÉJÀ lié (`FRAMEBUFFER_BINDING === null`), sans jamais rebrancher
     * quoi que ce soit derrière Pixi. Si elle ne peut pas lire, le cas se
     * déclare NON JOUÉ plutôt que de rendre un vert qui ne prouve rien.
     */
    const frameVide = await page.evaluate(async () => {
      const app = window.__encre.app ?? null
      const gl = window.__encre.gl ?? null
      if (app === null || gl === null) return { possible: false, raison: '`__encre` n’expose ni `app` ni `gl`' }
      let frames = 0
      let vides = 0
      let lues = 0
      const sonde = () => {
        frames++
        if (gl.getParameter(gl.FRAMEBUFFER_BINDING) !== null) return
        const px = new Uint8Array(4 * 64)
        // Une bande horizontale au milieu de l'écran, 64 échantillons.
        const y = Math.floor(gl.drawingBufferHeight / 2)
        gl.readPixels(0, y, 64, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
        lues++
        let noir = 0
        for (let i = 0; i < 64; i++) if (px[i * 4] === 0 && px[i * 4 + 1] === 0 && px[i * 4 + 2] === 0) noir++
        // Le papier du document n'est jamais noir pur : 64 pixels noirs sur 64,
        // c'est un backbuffer effacé, pas un dessin.
        if (noir === 64) vides++
      }
      // −100 : sous `UPDATE_PRIORITY.UTILITY` (−50), donc APRÈS le drainage.
      app.ticker.add(sonde, undefined, -100)
      try {
        await window.encre.appeler('vision.vue', { largeurPx: 256 })
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      } finally {
        app.ticker.remove(sonde)
      }
      return { possible: true, frames, lues, vides }
    })
    if (frameVide.possible !== true || frameVide.lues === 0) {
      j.nonJoue('T7 · aucune frame de capture ne se termine sur un écran vide',
        `sonde de tampon impossible : ${frameVide.raison ?? 'aucune frame lue en fin de frame'}`)
    } else {
      j.cas('T7 · aucune frame de capture ne se termine sur un écran vide',
        '0 frame entièrement noire, lue en FIN de frame (après le drainage)',
        `${frameVide.frames} frames · ${frameVide.lues} lues · ${frameVide.vides} vide(s)`,
        frameVide.vides === 0)
    }

    /**
     * ═══ MINEUR 2 — UNE RAFALE DE REPÈRES, UN SEUL PANNEAU RECONSTRUIT ═══
     *
     * `rendre()` vide la liste et recrée chaque rangée : du DOM en O(repères).
     * Au doigt, c'est une fois par seconde. Par l'API, un modèle en pose
     * soixante-quatre dans un pas de file, et le panneau était reconstruit
     * soixante-quatre fois — quadratique, dans le ticker de drainage.
     */
    // TP2 : le panneau est retiré, la pellicule est la seule liste — ouverte,
    // pour qu'elle ait à se reconstruire (fermée, elle ne rend rien).
    const pelliculeOuverteIci = await page.evaluate(() => document.getElementById('rep-liste') === null && document.getElementById('pellicule')?.classList.contains('ouvert') === false)
    if (pelliculeOuverteIci) {
      await page.click('#btn-reperes')
      await page.waitForTimeout(150)
    }
    const rafale = await page.evaluate(async () => {
      const avant = window.__encre.reperesOps.rendus()
      const noeudsAvant = window.__encre.noeuds().taille
      const promesses = []
      for (let i = 0; i < 64; i++) promesses.push(window.encre.appeler('reperes.creer', { nom: `rafale-${i}` }))
      const r = await Promise.all(promesses)
      const apresPoses = window.__encre.reperesOps.rendus()
      // La reconstruction est COALESCÉE : on laisse passer la frame qui la porte.
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
      return {
        poses: r.filter((x) => x.ok).length,
        rendusPendant: apresPoses - avant,
        rendusApres: window.__encre.reperesOps.rendus() - avant,
        noeudsAvant,
        noeudsApres: window.__encre.noeuds().taille,
        rangees: document.getElementById('rep-liste') !== null
          ? document.querySelectorAll('#rep-liste .rep-rangee:not(.predefini)').length
          : document.querySelectorAll('#pel-defile .pel-carte[data-id]').length,
      }
    })
    j.cas('T7 · 64 `reperes.creer` ne reconstruisent le panneau qu’UNE fois, et la liste est complète après',
      '64 posés · 1 reconstruction au plus · aucune rangée perdue',
      `posés ${rafale.poses} · rendus pendant ${rafale.rendusPendant}, après la frame ${rafale.rendusApres}` +
        ` · rangées ${rafale.rangees} · nœuds ${rafale.noeudsAvant} → ${rafale.noeudsApres}`,
      rafale.poses === 64 && rafale.rendusApres <= 1 && rafale.rangees >= 64)
    j.cas('contre-preuve · « le panneau se reconstruit une fois PAR repère » doit TOMBER',
      'au moins 64 reconstructions pour 64 poses', `${rafale.rendusApres} reconstruction(s)`,
      rafale.rendusApres >= 64, { contrePreuve: true })
    if (pelliculeOuverteIci) {
      await page.click('#btn-reperes')
      await page.waitForTimeout(150)
    }
    j.cas('T7 · une rafale de repères sur un nœud DÉJÀ matérialisé n’ajoute aucun nœud',
      'table des nœuds inchangée', `${rafale.noeudsAvant} → ${rafale.noeudsApres}`,
      rafale.noeudsApres === rafale.noeudsAvant)

    /**
     * ═══ MINEUR 3 — UN VOYAGE QUI GLISSE REND LA POSE VISÉE ═══
     *
     * ⚠️ LE DÉFAUT ÉTAIT SILENCIEUX ET PLAUSIBLE : `allerA` sans `instantane`
     * n'écrit que les cibles, donc `poseCourante()` juste après rendait la pose
     * de DÉPART — présentée comme le résultat de la commande. Un chiffre faux
     * est pire qu'absent (n°78).
     */
    const glisse = await page.evaluate(async (id) => {
      const E = window.__encre
      // On s'éloigne franchement du repère pour que départ et cible diffèrent.
      E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 40)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const depart = await window.encre.appeler('camera.pose')
      const r = await window.encre.appeler('camera.allerRepere', { id, instantane: false })
      return { depart: depart.sortie, rendu: r.sortie, ok: r.ok }
    }, rep.sortie.id)
    const cible = await appeler(page, 'reperes.lister')
    const vise = cible.sortie?.reperes?.find((r) => r.id === rep.sortie.id)
    j.cas('T7 · un voyage qui GLISSE rend la pose VISÉE, et le dit',
      'zoom = celui du repère · enCoursDAtteinte true · différent du départ',
      `départ zoom ${glisse.depart?.zoom} → rendu ${glisse.rendu?.zoom} (repère ${vise?.zoom})` +
        ` · enCoursDAtteinte ${glisse.rendu?.enCoursDAtteinte} · nd ${glisse.rendu?.nd}`,
      glisse.ok === true && glisse.rendu.enCoursDAtteinte === true &&
        glisse.rendu.zoom === vise.zoom && glisse.rendu.zoom !== glisse.depart.zoom)
    j.cas('contre-preuve · « la pose rendue est celle d’AVANT le voyage » doit TOMBER',
      'zoom rendu = zoom de départ', `${glisse.rendu?.zoom} vs ${glisse.depart?.zoom}`,
      glisse.rendu?.zoom === glisse.depart?.zoom, { contrePreuve: true })
    /**
     * ═══ UN VOYAGE QUI N'A PAS EU LIEU NE S'ANNONCE PAS COMME UN SUCCÈS ═══
     *
     * ⚠️ L'ÉTAT EST RÉEL, MÊME S'IL EST RARE : un `.encre` importé sans son
     * étage laisse des repères qui désignent un nœud absent de la table (c'est
     * ce que `RepereApi.etage: null` signale). `allerAPose` s'abstient alors et
     * le DIT par un toast — mais la commande, elle, rendait la pose VISÉE et
     * `enCoursDAtteinte: true` pour une caméra qui n'avait pas bougé d'un bit.
     *
     * Aucun geste de l'utilisateur ne fabrique cet état dans la session : on le
     * pose par la sonde `forcerNd`, puis on le défait.
     */
    const voyageMort = await page.evaluate(async (id) => {
      const E = window.__encre
      /**
       * ⚠️ ON IMMOBILISE LA CAMÉRA D'ABORD. Le cas précédent l'a laissée en
       * GLISSE : l'interpolation avance à chaque frame, et deux lectures de
       * pose encadrant n'importe quoi diffèrent alors pour une raison qui n'a
       * rien à voir avec la commande mesurée. Un saut, puis deux frames, et
       * rendu = cible : la caméra est au repos, donc immobile pour de bon.
       */
      await window.encre.appeler('camera.allerRepere', { id, instantane: true })
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const avant = await window.encre.appeler('camera.pose')
      E.reperesOps.forcerNd(id, 4242)
      const liste = await window.encre.appeler('reperes.lister')
      const vu = liste.sortie.reperes.find((r) => r.id === id)
      const r = await window.encre.appeler('camera.allerRepere', { id, instantane: false })
      const apres = await window.encre.appeler('camera.pose')
      E.reperesOps.forcerNd(id, 1)
      // `=== undefined` et NON `??` : l'étage ATTENDU ici est `null`, et `??`
      // l'aurait remplacé par la sentinelle — la sonde aurait rendu « absent »
      // pour le cas même qu'elle vient prouver (leçon n°126).
      return { etageVu: vu === undefined ? 'REPÈRE INTROUVABLE' : vu.etage, r, avant: avant.sortie, apres: apres.sortie }
    }, rep.sortie.id)
    j.cas('prémisse · le repère forgé désigne bien un nœud ABSENT du document',
      'etage null dans reperes.lister', `etage ${voyageMort.etageVu}`,
      voyageMort.etageVu === null)
    j.cas('T7 · un repère dont le NŒUD manque au document rend « inconnu », et la caméra n’a pas bougé',
      'code "inconnu" nommant le nœud · pose identique au bit',
      `code ${voyageMort.r.erreur?.code} · ${voyageMort.r.erreur?.message ?? JSON.stringify(voyageMort.r.sortie)}` +
        ` · pose ${JSON.stringify(voyageMort.avant) === JSON.stringify(voyageMort.apres) ? 'inchangée' : 'DÉPLACÉE'}`,
      voyageMort.r.ok === false && voyageMort.r.erreur.code === 'inconnu' &&
        voyageMort.r.erreur.message.includes('4242') &&
        JSON.stringify(voyageMort.avant) === JSON.stringify(voyageMort.apres))
    j.cas('contre-preuve · « la commande annonce un voyage qui n’a pas eu lieu » doit TOMBER',
      'ok true avec enCoursDAtteinte', `ok ${voyageMort.r.ok}`,
      voyageMort.r.ok === true, { contrePreuve: true })

    const instantanee = await appeler(page, 'camera.allerRepere', { id: rep.sortie.id })
    j.cas('T7 · un voyage INSTANTANÉ rend la pose atteinte, et le dit aussi',
      'enCoursDAtteinte false · pose = celle du repère',
      `zoom ${instantanee.sortie?.zoom} (repère ${vise?.zoom}) · enCoursDAtteinte ${instantanee.sortie?.enCoursDAtteinte}`,
      instantanee.ok === true && instantanee.sortie.enCoursDAtteinte === false &&
        instantanee.sortie.zoom === vise.zoom)

    /**
     * ═══ LE BUDGET DE FRAME, MESURÉ ═══
     *
     * ⚠️ C'EST LE CAS QUI TIENT LA DÉCOUPE. `file.ts` teste `BUDGET_MS` AVANT
     * d'appeler une commande, jamais pendant : une capture ATOMIQUE aurait payé
     * son drain, son rendu plein format et son encodage PNG dans une seule
     * frame de drainage, et rien n'aurait rougi — l'image serait sortie juste.
     * `execMaxMs` est le pire temps d'un pas de commande de la session : on
     * mesure de combien les captures de T7 l'ont poussé.
     *
     * ⚠️ LE SEUIL EST CELUI DU PAS LE PLUS CHER ACCEPTÉ, PAS CELUI D'UNE FRAME
     * DE DESSIN — et il faut le dire, parce que 100 ms ne se lit pas comme une
     * victoire. Ce que ce cas prouve est un ORDRE DE GRANDEUR ÔTÉ, mesuré sur
     * cette machine, sur ce document, à ces tailles d'image :
     *   · avant la découpe : **161,5 ms** en un seul pas atomique ;
     *   · après : **62 à 84 ms selon la charge machine** (deux relevés), dont
     *     ~30 de rendu + extraction et 16 de cuisson bornée. Le seuil est à
     *     120 ms pour tenir cette dispersion sans devenir complaisant : la
     *     valeur d'avant, elle, ne passerait pas.
     * Les deux termes retirés sont ceux qui n'avaient PAS de borne d'entrée :
     * la repeinture de l'exporteur (`viderFileMontage(now + 100)` + une frame
     * complète à la pose de capture, ~100 ms) et l'encodage `toDataURL`
     * synchrone, parti dans une tâche du navigateur.
     * Reste un à-coup d'une poignée de frames par capture : BORNÉ, mesuré, et
     * porté au dossier de gate — ce n'est pas ce cas qui l'absout.
     */
    const execApresT7 = await page.evaluate(() => window.encre.etat().file.execMaxMs)
    j.cas('T7 · découpée, la capture ne porte plus de terme SANS BORNE (161,5 ms avant, 62-84 après)',
      'le pire pas de la session reste sous 120 ms après les captures',
      `execMaxMs ${execAvantT7} → ${execApresT7} ms (delta ${(execApresT7 - execAvantT7).toFixed(1)})`,
      execApresT7 <= 120)
    j.cas('contre-preuve · « aucun pas de la session ne dépasse 1 ms » doit TOMBER (garde de prémisse)',
      'execMaxMs ≤ 1 ms', `execMaxMs ${execApresT7} ms`,
      execApresT7 <= 1, { contrePreuve: true })


    /* ══════════ T8 — LOT, BROUILLON, OBJETS NOMMÉS, CALQUES ═══════════════
     *
     * ⚠️ LE CADRE EST FIXÉ ICI, ET C'EST UNE PRÉMISSE, PAS UN CONFORT. Les cas
     * de T7 laissent la caméra au fond d'un zoom, dans un nœud qui n'est pas
     * forcément la racine : le cadre `vue` par défaut y aurait des unités sans
     * rapport avec celles où l'encre de ces cas-ci est posée, et « déplacer de
     * 120 unités » n'aurait plus de sens mesurable. Une boîte de racine, une
     * fois, et tout ce qui suit se lit dans le même repère.
     */
    const CADRE_T8 = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000, nd: 0 }
    await appeler(page, 'session.cadre', { cadre: CADRE_T8 })
    const vivants = () => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    const nbCalques = () => page.evaluate(() => window.__encre.stack.layers().length)

    /**
     * ═══ LA MÊME CAPTURE NUE, AVANT ET APRÈS T8 — pour savoir à QUI attribuer
     * la hausse du pire pas de la session.
     *
     * `execMaxMs` est un MAXIMUM de session : il ne monte que quand une commande
     * dépasse tout ce qui a précédé. Deux captures IDENTIQUES (même cadre, même
     * largeur, sans annotation), l'une ici et l'autre après tout le travail de
     * T8, disent donc laquelle des deux est la plus chère — et si c'est la
     * seconde, la question est de savoir si c'est le DIFF ou la CUISSON À FROID
     * qui la suit (les cas de calques appellent `tiles.clear()`, qui jette tout
     * le champ lointain). D'où la troisième mesure, prise après avoir laissé
     * cuire : si elle retombe au niveau de la première, la cause est la
     * recuisson, pas le diff.
     */
    const mesurerCaptureNue = async () => {
      const avant = await page.evaluate(() => window.encre.etat().file.execMaxMs)
      const t0 = Date.now()
      const r = await capturerAvecReprise(page, 'vision.capturer', {
        cadre: CADRE_T8, largeurPx: 400, fond: true, format: 'png',
      })
      const ms = Date.now() - t0
      const apres = await page.evaluate(() => window.encre.etat().file.execMaxMs)
      return { ok: r.ok, essais: r.essais, avant, apres, delta: +(apres - avant).toFixed(1), ms }
    }
    const captureAvantT8 = await mesurerCaptureNue()
    /**
     * ⚠️ LE POINT DE DÉPART DU CAS DE BUDGET SE PREND **ICI**, après la capture
     * de référence — sinon ce cas-là compterait cette capture au débit des
     * commandes de T8, alors qu'elle est jouée AVANT la première d'entre elles.
     * C'est exactement le mélange qu'il existe pour éviter.
     */
    const execAvantCommandesT8 = await page.evaluate(() => window.encre.etat().file.execMaxMs)
    /**
     * ═══ LE CHRONO DES COMMANDES DE T8, AU TEMPS MUR ═══
     *
     * ⚠️ IL REMPLACE UNE MESURE QUI NE POUVAIT PAS TOMBER. Le cas de budget
     * comparait `execMaxMs` avant et après le bloc ; or `execMaxMs` est le
     * MAXIMUM de la session, et la capture de référence l'avait déjà porté à
     * ~200 ms. Aucune commande de T8 ne pouvait donc le faire monter, et le cas
     * répondait « delta 0 » quoi qu'il arrive — un vert qui ne prouvait rien
     * (leçon n°95).
     *
     * Le temps MUR, lui, se mesure commande par commande et peut rougir. Il
     * contient l'aller-retour CDP et l'attente d'au moins une frame de drainage
     * — une quinzaine de millisecondes de plancher —, ce qui est exactement ce
     * qu'on veut : le seuil est calibré sur ce plancher, pas sur zéro.
     */
    const chronos = []
    const chrono = async (label, nom, entree) => {
      const t0 = Date.now()
      const r = await appeler(page, nom, entree)
      chronos.push({ label, ms: Date.now() - t0 })
      return r
    }

    /** CONTRE-PREUVE HORS LOT : 3 chemins hors lot = 3 pas d'annulation. */
    const avantHorsLot = await vivants()
    const horsLot = await appeler(page, 'dessin.chemins', {
      chemins: [0, 1, 2].map((k) => ({
        d: `M 100 ${200 + k * 30} L 900 ${200 + k * 30}`, brosse: 'tech', taille: 3, couleur: '#334455',
      })),
    })
    await appeler(page, 'historique.annuler')
    const apresUnUndo = await vivants()
    j.cas('T8 · contre-preuve · « HORS lot, un seul annuler retire les 3 traits » doit TOMBER',
      'les 3 traits retirés d’un coup',
      `${apresUnUndo - avantHorsLot} trait(s) restant(s) sur 3 après un annuler`,
      apresUnUndo === avantHorsLot, { contrePreuve: true })
    await appeler(page, 'historique.annuler')
    await appeler(page, 'historique.annuler')
    j.cas('T8 · prémisse · trois annulations rendent le document à son état d’avant',
      `${avantHorsLot} traits vivants`, `${await vivants()} traits vivants`,
      (await vivants()) === avantHorsLot)

    /** LE LOT NU — les mêmes 3 chemins, un seul pas d'annulation. */
    const avantLot = await vivants()
    const ouvLot = await appeler(page, 'historique.lot.ouvrir', { nom: 'trois traits' })
    const dansLot = await appeler(page, 'dessin.chemins', {
      chemins: [0, 1, 2].map((k) => ({
        d: `M 100 ${600 + k * 30} L 900 ${600 + k * 30}`, brosse: 'tech', taille: 3, couleur: '#446688',
      })),
    })
    const etatPendant = await page.evaluate(() => window.encre.etat().lotOuvert)
    const fermeture = await appeler(page, 'historique.lot.fermer')
    await appeler(page, 'historique.annuler')
    const apresLotUndo = await vivants()
    j.cas('T8 · un lot ouvert fait de 3 chemins UN seul pas d’annulation',
      `3 posés · lot « trois traits » signalé · 1 opération fermée · retour à ${avantLot} traits`,
      `posés ${dansLot.sortie?.ids?.length} · lotOuvert ${etatPendant} · operations ${fermeture.sortie?.operations}` +
        ` · après un annuler ${apresLotUndo}`,
      dansLot.ok === true && dansLot.sortie.ids.length === 3 && etatPendant === 'trois traits' &&
        fermeture.ok === true && fermeture.sortie.operations === 3 && apresLotUndo === avantLot)

    /**
     * L'`opId` A UNE SEULE SÉMANTIQUE, ET C'EST CE CAS QUI LE DIT. Il valait
     * `ids.length` sur `dessin.chemins` et l'id du trait sur `dessin.trait` :
     * un compte d'un côté, un identifiant de l'autre, sous le même nom. Il
     * désigne désormais le PAS D'ANNULATION — donc, sous un lot, le même pour
     * toutes les commandes qui y tombent.
     */
    j.cas('T8 · `opId` désigne le PAS d’annulation, et non le nombre de traits posés',
      'hors lot : différent du nombre de chemins · dans un lot : celui du lot',
      `hors lot opId ${horsLot.sortie?.opId} (3 chemins) · lot ${ouvLot.sortie?.opId} → chemins ${dansLot.sortie?.opId}` +
        ` → fermeture ${fermeture.sortie?.opId}`,
      typeof horsLot.sortie?.opId === 'number' && horsLot.sortie.opId !== 3 &&
        dansLot.sortie.opId === ouvLot.sortie.opId && fermeture.sortie.opId === ouvLot.sortie.opId)
    j.cas('T8 · contre-preuve · « l’opId d’un lot change à chaque commande » doit TOMBER',
      'opId du lot ≠ opId des chemins', `${ouvLot.sortie?.opId} vs ${dansLot.sortie?.opId}`,
      ouvLot.sortie?.opId !== dansLot.sortie?.opId, { contrePreuve: true })

    /** BANC 6 — LE BROUILLON : 20 chemins, valider, UN annuler retire tout. */
    const cibleT8 = await page.evaluate(() => window.__encre.stack.activeId)
    const avantBrouillon = { traits: await vivants(), calques: await nbCalques() }
    const ouv = await appeler(page, 'brouillon.ouvrir', { calqueCible: cibleT8, nom: 'essai' })
    const calquesApresOuv = await nbCalques()
    const lotApresOuv = await page.evaluate(() => window.encre.etat().lotOuvert)
    j.cas('T8 · brouillon.ouvrir crée un calque au-dessus de la cible, le rend actif, et ouvre un lot',
      `${avantBrouillon.calques + 1} calques · lot « essai » · calque actif = le brouillon`,
      `ok ${ouv.ok} · calques ${calquesApresOuv} · lot ${lotApresOuv} · actif ${await page.evaluate(() => window.__encre.stack.activeId)} (brouillon ${ouv.sortie?.calqueId})`,
      ouv.ok === true && calquesApresOuv === avantBrouillon.calques + 1 && lotApresOuv === 'essai' &&
        (await page.evaluate(() => window.__encre.stack.activeId)) === ouv.sortie.calqueId)

    /**
     * LE BROUILLON A DEUX SORTIES, ET `historique.lot.fermer` N'EN EST PAS UNE.
     * Fermer son lot par là laisserait un calque « Brouillon IA » que plus rien
     * ne valide ni ne rejette — l'état sans sortie que la règle UX interdit.
     */
    const fermetureInterdite = await appeler(page, 'historique.lot.fermer')
    j.cas('T8 · historique.lot.fermer REFUSE pendant un brouillon, et nomme ses deux sorties',
      'code "verrou" · message citant brouillon.valider et brouillon.rejeter',
      `ok ${fermetureInterdite.ok} · code ${fermetureInterdite.erreur?.code} · ${fermetureInterdite.erreur?.message}`,
      fermetureInterdite.ok === false && fermetureInterdite.erreur.code === 'verrou' &&
        fermetureInterdite.erreur.message.includes('brouillon.valider') &&
        fermetureInterdite.erreur.message.includes('brouillon.rejeter'))

    await appeler(page, 'dessin.chemins', {
      chemins: Array.from({ length: 20 }, (_, k) => ({
        d: `M 80 ${60 + k * 20} Q 500 ${20 + k * 20} 920 ${60 + k * 20}`,
        brosse: 'pen', taille: 4, couleur: '#2a4d8f',
      })),
    })
    const val = await chrono('brouillon.valider (fusion de 20 traits)', 'brouillon.valider')
    const apresValider = { traits: await vivants(), calques: await nbCalques() }
    j.cas('T8 · brouillon.valider fusionne dans la cible et referme le calque de brouillon',
      `${avantBrouillon.traits + 20} traits · ${avantBrouillon.calques} calques`,
      `${apresValider.traits} traits · ${apresValider.calques} calques · ok ${val.ok} · ${val.sortie?.operations} opérations`,
      val.ok === true && apresValider.traits === avantBrouillon.traits + 20 &&
        apresValider.calques === avantBrouillon.calques)
    await chrono('historique.annuler (lot de 22 ops)', 'historique.annuler')
    const apresUndoLot = { traits: await vivants(), calques: await nbCalques() }
    j.cas('T8 · BANC 6 · UN SEUL annuler retire les 20 chemins ET le calque de brouillon',
      `${avantBrouillon.traits} traits · ${avantBrouillon.calques} calques`,
      `${apresUndoLot.traits} traits · ${apresUndoLot.calques} calques`,
      apresUndoLot.traits === avantBrouillon.traits && apresUndoLot.calques === avantBrouillon.calques)
    j.cas('T8 · contre-preuve · « il faut plus d’un annuler pour défaire le brouillon » doit TOMBER',
      'des traits ou un calque survivent au premier annuler',
      `${apresUndoLot.traits} traits (attendu ${avantBrouillon.traits}) · ${apresUndoLot.calques} calques`,
      apresUndoLot.traits !== avantBrouillon.traits || apresUndoLot.calques !== avantBrouillon.calques,
      { contrePreuve: true })
    const retabli = await chrono('historique.retablir (lot de 22 ops)', 'historique.retablir')
    const apresRedo = { traits: await vivants(), calques: await nbCalques() }
    j.cas('T8 · et UN SEUL rétablir les remet, fusion comprise',
      `${apresValider.traits} traits · ${apresValider.calques} calques`,
      `${apresRedo.traits} traits · ${apresRedo.calques} calques · ok ${retabli.ok}`,
      retabli.ok === true && apresRedo.traits === apresValider.traits &&
        apresRedo.calques === apresValider.calques)

    /**
     * ═══ M5 · LA CIBLE RENDUE EST CELLE OÙ L'ENCRE A VRAIMENT VERSÉ ═══
     *
     * « Fusionner vers le bas » désigne le calque D'EN DESSOUS dans l'ordre
     * COURANT de la pile, pas celui qu'on visait à l'ouverture. Un
     * `calques.reordonner` entre les deux fait donc verser ailleurs, et
     * `brouillon.valider` annonçait quand même la cible DEMANDÉE — un chiffre
     * juste-en-apparence (leçon n°78). La sortie porte maintenant la cible
     * réelle, plus `cibleDemandee` quand les deux diffèrent.
     *
     * On fabrique l'état par les portes ordinaires : un calque de plus sous le
     * brouillon, puis un réordonnancement qui le glisse entre les deux.
     */
    const socle = await appeler(page, 'calques.creer', { nom: 'Socle' })
    const ouvM5 = await appeler(page, 'brouillon.ouvrir', { calqueCible: cibleT8, nom: 'derive' })
    const pileM5 = (await appeler(page, 'calques.lister')).sortie.calques.map((c) => c.id)
    // Le socle passe juste SOUS le brouillon : c'est lui qui recevra l'encre.
    const sansBrouillon = pileM5.filter((id) => id !== ouvM5.sortie.calqueId && id !== socle.sortie.id)
    await appeler(page, 'calques.reordonner', {
      ordre: [...sansBrouillon, socle.sortie.id, ouvM5.sortie.calqueId],
    })
    await appeler(page, 'dessin.chemins', {
      chemins: [{ d: 'M 200 640 L 400 640', brosse: 'tech', taille: 2, couleur: '#337799' }],
    })
    const valM5 = await appeler(page, 'brouillon.valider')
    j.cas('T8 · M5 · un réordonnancement entre l’ouverture et la validation change la cible, et la sortie le DIT',
      `calqueCible = le socle (${socle.sortie?.id}) · cibleDemandee = ${cibleT8}`,
      `ok ${valM5.ok} · calqueCible ${valM5.sortie?.calqueCible} · cibleDemandee ${valM5.sortie?.cibleDemandee}`,
      valM5.ok === true && valM5.sortie.calqueCible === socle.sortie.id &&
        valM5.sortie.cibleDemandee === cibleT8)
    j.cas('T8 · contre-preuve · « la cible annoncée est celle demandée à l’ouverture » doit TOMBER',
      `calqueCible = ${cibleT8}`, `calqueCible ${valM5.sortie?.calqueCible}`,
      valM5.sortie?.calqueCible === cibleT8, { contrePreuve: true })
    await appeler(page, 'historique.annuler')
    await appeler(page, 'calques.supprimer', { id: socle.sortie.id })

    /** BANC 6 (suite) — REJETER ne laisse NI trait NI calque. */
    const avantRejet = { traits: await vivants(), calques: await nbCalques() }
    await appeler(page, 'brouillon.ouvrir', { calqueCible: cibleT8 })
    await appeler(page, 'dessin.chemins', {
      chemins: [{ d: 'M 200 200 L 800 800', brosse: 'pen', taille: 6, couleur: '#c02040' }],
    })
    const rej = await chrono('brouillon.rejeter', 'brouillon.rejeter')
    const apresRejet = {
      traits: await vivants(),
      calques: await nbCalques(),
      lot: await page.evaluate(() => window.encre.etat().lotOuvert),
    }
    j.cas('T8 · BANC 6 · brouillon.rejeter ne laisse ni trait ni calque, et referme le lot',
      `${avantRejet.traits} traits · ${avantRejet.calques} calques · lot null`,
      `${apresRejet.traits} traits · ${apresRejet.calques} calques · lot ${apresRejet.lot} · ok ${rej.ok}`,
      rej.ok === true && apresRejet.traits === avantRejet.traits &&
        apresRejet.calques === avantRejet.calques && apresRejet.lot === null)
    const rejetVide = await appeler(page, 'brouillon.rejeter')
    j.cas('T8 · rejeter sans brouillon ouvert refuse en le DISANT, au lieu de mentir un succès',
      'code "inconnu"', `ok ${rejetVide.ok} · code ${rejetVide.erreur?.code} · ${rejetVide.erreur?.message}`,
      rejetVide.ok === false && rejetVide.erreur.code === 'inconnu')

    /* ─────────────────────── BANC 7 — LES OBJETS ─────────────────────────── */

    const maison = await appeler(page, 'dessin.chemins', {
      objet: 'maison/toit',
      chemins: [{ d: 'M 300 500 L 500 340 L 700 500 Z', brosse: 'tech', taille: 6, couleur: '#204080' }],
    })
    const listeT8 = await appeler(page, 'objets.lister')
    const toit = listeT8.sortie?.objets?.find((o) => o.nom === 'maison/toit')
    j.cas('T8 · BANC 7 · un objet nommé à la pose apparaît dans objets.lister avec sa boîte',
      '« maison/toit » · 1 trait · boîte non nulle',
      `ok ${listeT8.ok} · ${JSON.stringify(listeT8.sortie?.objets?.map((o) => [o.nom, o.ids.length]))} · boîte ${JSON.stringify(toit?.boite)}`,
      listeT8.ok === true && toit !== undefined && toit.ids.length === 1 && toit.boite !== null)

    const inconnuNomme = await appeler(page, 'objets.modifier', { nom: 'maison/cheminée', couleur: '#000000' })
    j.cas('T8 · un objet inconnu rend « inconnu » et NOMME ceux qui existent',
      'code "inconnu" · message citant maison/toit',
      `code ${inconnuNomme.erreur?.code} · ${inconnuNomme.erreur?.message}`,
      inconnuNomme.ok === false && inconnuNomme.erreur.code === 'inconnu' &&
        inconnuNomme.erreur.message.includes('maison/toit'))

    const couleurAvant = await page.evaluate((id) => window.__encre.strokes[id].color, maison.sortie.ids[0])
    await appeler(page, 'objets.modifier', { nom: 'maison/toit', couleur: '#d02020' })
    const couleurApres = await page.evaluate((id) => window.__encre.strokes[id].color, maison.sortie.ids[0])
    await appeler(page, 'historique.annuler')
    const couleurUndo = await page.evaluate((id) => window.__encre.strokes[id].color, maison.sortie.ids[0])
    j.cas('T8 · objets.modifier · couleur, et son annulation rend la couleur d’origine',
      `${couleurAvant} → #d02020 → ${couleurAvant}`,
      `${couleurAvant} → ${couleurApres} → ${couleurUndo}`,
      couleurApres.toLowerCase() === '#d02020' && couleurUndo === couleurAvant)

    const boiteDe = async () =>
      (await appeler(page, 'objets.lister')).sortie.objets.find((o) => o.nom === 'maison/toit').boite
    const boiteAvant = await boiteDe()
    await appeler(page, 'objets.modifier', { nom: 'maison/toit', deplacer: { dx: 120, dy: -40 } })
    const boiteApres = await boiteDe()
    j.cas('T8 · objets.modifier · déplacer bouge la boîte de l’objet, en unités de CADRE',
      'dx +120 · dy −40 (± 0,5)',
      `dx ${(boiteApres.x - boiteAvant.x).toFixed(2)} · dy ${(boiteApres.y - boiteAvant.y).toFixed(2)}`,
      Math.abs(boiteApres.x - boiteAvant.x - 120) < 0.5 && Math.abs(boiteApres.y - boiteAvant.y + 40) < 0.5)
    await appeler(page, 'historique.annuler')
    const boiteRendue = await boiteDe()
    j.cas('T8 · et l’annulation du déplacement rend la boîte au même endroit',
      `x ${boiteAvant.x} · y ${boiteAvant.y}`, `x ${boiteRendue.x} · y ${boiteRendue.y}`,
      Math.abs(boiteRendue.x - boiteAvant.x) < 1e-3 && Math.abs(boiteRendue.y - boiteAvant.y) < 1e-3)

    const larg = (await boiteDe()).w
    const dzAvant = await page.evaluate((id) => window.__encre.strokes[id].drawZoom, maison.sortie.ids[0])
    await chrono('objets.modifier échelle ×2', 'objets.modifier', { nom: 'maison/toit', echelle: { k: 2 } })
    const larg2 = (await boiteDe()).w
    const dzApres = await page.evaluate((id) => window.__encre.strokes[id].drawZoom, maison.sortie.ids[0])
    j.cas('T8 · objets.modifier · échelle ×2 double la largeur de la boîte ET la largeur du trait',
      `${(larg * 2).toFixed(1)} ± 1 · drawZoom divisé par 2`,
      `${larg2.toFixed(1)} (avant ${larg.toFixed(1)}) · drawZoom ${dzAvant} → ${dzApres}`,
      Math.abs(larg2 - larg * 2) < 1 && Math.abs(dzApres - dzAvant / 2) < 1e-9)
    await appeler(page, 'historique.annuler')
    const largRendue = (await boiteDe()).w
    j.cas('T8 · l’annulation d’une échelle est un RE-SWAP, donc exacte au bit',
      `${larg} · drawZoom ${dzAvant}`,
      `${largRendue} · drawZoom ${await page.evaluate((id) => window.__encre.strokes[id].drawZoom, maison.sortie.ids[0])}`,
      largRendue === larg &&
        (await page.evaluate((id) => window.__encre.strokes[id].drawZoom, maison.sortie.ids[0])) === dzAvant)

    const supp = await chrono('objets.supprimer', 'objets.supprimer', { nom: 'maison/toit' })
    const visibleApresSuppr = await page.evaluate((id) => !window.__encre.strokes[id].deleted, maison.sortie.ids[0])
    await appeler(page, 'historique.annuler')
    const visibleApresUndo = await page.evaluate((id) => !window.__encre.strokes[id].deleted, maison.sortie.ids[0])
    j.cas('T8 · objets.supprimer efface (logiquement) et l’annulation rend l’encre',
      'effacé puis rendu', `ok ${supp.ok} · après suppr ${visibleApresSuppr} · après undo ${visibleApresUndo}`,
      supp.ok === true && visibleApresSuppr === false && visibleApresUndo === true)

    /**
     * ⚠️ LA DIVERGENCE ÉCRITE : L'ENCRE REVIENT, LE NOM NON. Le registre est
     * rangé avec le document (méta `objets`), pas dans l'historique : ⌘Z rend
     * les traits, il ne repose pas le nom. C'est borné et réparable —
     * `objets.nommer` le repose sur les mêmes ids —, et c'est MESURÉ ici plutôt
     * que découvert par un modèle devant une liste vide.
     */
    const listeApresUndo = await appeler(page, 'objets.lister')
    j.cas('T8 · divergence écrite · annuler une suppression rend l’encre, PAS le nom',
      '« maison/toit » absent de objets.lister après l’annulation',
      `objets ${JSON.stringify(listeApresUndo.sortie?.objets?.map((o) => o.nom))}`,
      listeApresUndo.ok === true &&
        !listeApresUndo.sortie.objets.some((o) => o.nom === 'maison/toit'))
    const renomme = await appeler(page, 'objets.nommer', { ids: maison.sortie.ids, nom: 'maison/toit' })
    const listeRenommee = await appeler(page, 'objets.lister')
    j.cas('T8 · … et objets.nommer le repose sur la même encre : la réparation existe',
      '« maison/toit » de retour, avec son trait',
      `ok ${renomme.ok} · ${JSON.stringify(listeRenommee.sortie?.objets?.map((o) => [o.nom, o.ids.length]))}`,
      renomme.ok === true &&
        listeRenommee.sortie.objets.some((o) => o.nom === 'maison/toit' && o.ids.length === 1))

    /**
     * ═══ MINEUR 2 · `mergeTop` PENDANT UN LOT CHERCHE ENCORE DANS `done` ═══
     *
     * Un geste qui a dû MUTER le document avant de s'exécuter (une découpe
     * matérialisée au `pointerdown`) pousse son op TOUT DE SUITE, puis l'amende
     * au relâché par `mergeTop`. Si le geste commence AVANT qu'un lot d'API soit
     * ouvert et se termine PENDANT, l'op attendue est dans `done`, pas dans le
     * lot : ne chercher que dans le lot faisait tomber la fusion, l'op du geste
     * partait DANS le lot, et annuler le lot laissait la découpe appliquée toute
     * seule — une moitié de geste survivant à l'annulation de l'autre.
     *
     * Exercé sur `__encre.history` avec des ops `erase` VIDES : elles ne
     * touchent aucun trait (la boucle d'application ne fait rien), donc le cas
     * mesure la structure de la pile et rien d'autre. Le compte d'ops du lot
     * fermé est le témoin : 1 si la fusion a eu lieu dans `done`, 2 sinon.
     */
    const fusionHorsLot = await page.evaluate(() => {
      const H = window.__encre.history
      // `undone` doit être vide et le sommet stable : on pousse une op à nous.
      const ancre = { type: 'erase', ids: [] }
      H.push(ancre)
      const vuAvantLot = H.top() === ancre
      H.ouvrirLot('merge')
      H.push({ type: 'erase', ids: [] })
      H.mergeTop(ancre, { type: 'erase', ids: [] })
      const r = H.fermerLot()
      // On rend la pile comme on l'a trouvée : le lot, puis l'ancre fusionnée.
      H.undo()
      H.undo()
      return { vuAvantLot, operations: r.n }
    })
    j.cas('T8 · prémisse · l’op à amender est bien le sommet de la pile avant l’ouverture du lot',
      'top() === l’op poussée', `${fusionHorsLot.vuAvantLot}`, fusionHorsLot.vuAvantLot === true)
    j.cas('T8 · un geste commencé AVANT le lot s’amende dans la pile, pas dans le lot',
      'le lot ne porte qu’UNE op (celle qui lui appartient)',
      `${fusionHorsLot.operations} op(s) dans le lot fermé`,
      fusionHorsLot.operations === 1)
    j.cas('T8 · contre-preuve · « l’op du geste part dans le lot » doit TOMBER',
      'le lot en porte 2', `${fusionHorsLot.operations}`,
      fusionHorsLot.operations === 2, { contrePreuve: true })

    /**
     * ═══ MINEUR 8 · LES LOTS NE S'IMBRIQUENT PAS, ET LE SECOND REFUSE ═══
     *
     * La refermeture implicite poussait un `batch` en silence depuis une
     * commande déclarée NON mutante. Le refus NOMME le lot ouvert, et surtout :
     * le premier lot est TOUJOURS celui qui est ouvert après le refus.
     */
    await appeler(page, 'historique.lot.ouvrir', { nom: 'premier' })
    const secondLot = await appeler(page, 'historique.lot.ouvrir', { nom: 'second' })
    const lotApresRefus = await page.evaluate(() => window.encre.etat().lotOuvert)
    j.cas('T8 · ouvrir un lot sur un lot ouvert REFUSE en le nommant, et ne referme rien',
      'code "verrou" · message citant « premier » · lot encore « premier »',
      `ok ${secondLot.ok} · code ${secondLot.erreur?.code} · ${secondLot.erreur?.message} · lot ${lotApresRefus}`,
      secondLot.ok === false && secondLot.erreur.code === 'verrou' &&
        secondLot.erreur.message.includes('premier') && lotApresRefus === 'premier')
    j.cas('T8 · contre-preuve · « le second appel referme le premier lot » doit TOMBER',
      'lot ouvert ≠ « premier » après le refus', `lot ${lotApresRefus}`,
      lotApresRefus !== 'premier', { contrePreuve: true })
    await appeler(page, 'historique.lot.fermer')

    /**
     * ═══ MINEUR 3 · HORS LOT, NOMMER COÛTE SON PROPRE PAS ═══
     *
     * `dessin.chemins { objet }` pousse les `add` des traits PUIS l'op `group`
     * du nommage : c'est donc le GROUPE que le premier `historique.annuler`
     * défait, et l'`opId` rendu doit le désigner. Le témoin est direct : après
     * un annuler, les traits sont TOUJOURS là et l'objet a perdu ses membres.
     */
    /**
     * DEUX POSES D'UN SEUL CHEMIN, l'une SANS objet, l'autre AVEC : la seconde
     * pousse un `add` PUIS un `group`, donc son `opId` doit valoir celui de la
     * première PLUS DEUX. L'ancienne version rendait l'opId du dernier trait,
     * c'est-à-dire PLUS UN — un pas qu'il faut annuler deux fois pour atteindre.
     * L'écart de deux est ce qui rend ce cas falsifiable ; le comportement de
     * l'annulation, lui, était déjà le même avant.
     */
    const sansObjet = await appeler(page, 'dessin.chemins', {
      chemins: [{ d: 'M 120 100 L 320 100', brosse: 'tech', taille: 3, couleur: '#775533' }],
    })
    const nomme = await appeler(page, 'dessin.chemins', {
      objet: 'jeton/opid',
      chemins: [{ d: 'M 120 120 L 320 120', brosse: 'tech', taille: 3, couleur: '#775533' }],
    })
    j.cas('T8 · hors lot, l’opId rendu est celui du NOMMAGE, deux pas après le précédent',
      'opId(avec objet) = opId(sans objet) + 2 (un add, puis le group)',
      `sans objet ${sansObjet.sortie?.opId} · avec objet ${nomme.sortie?.opId}` +
        ` (écart ${nomme.sortie?.opId - sansObjet.sortie?.opId})`,
      nomme.sortie.opId - sansObjet.sortie.opId === 2)
    j.cas('T8 · contre-preuve · « l’opId rendu est celui du dernier trait posé » doit TOMBER',
      'écart de 1 au lieu de 2', `${nomme.sortie?.opId - sansObjet.sortie?.opId}`,
      nomme.sortie.opId - sansObjet.sortie.opId === 1, { contrePreuve: true })
    const vivantsApresPose = await vivants()
    await appeler(page, 'historique.annuler')
    const apresUnAnnuler = {
      traits: await vivants(),
      membres: (await appeler(page, 'objets.lister')).sortie.objets
        .find((o) => o.nom === 'jeton/opid')?.ids.length ?? null,
    }
    j.cas('T8 · hors lot, un premier annuler défait le NOMMAGE et laisse l’encre',
      `${vivantsApresPose} traits · objet vidé de ses membres`,
      `opId ${nomme.sortie?.opId} · ${apresUnAnnuler.traits} traits · membres ${apresUnAnnuler.membres}`,
      apresUnAnnuler.traits === vivantsApresPose && apresUnAnnuler.membres === 0)
    j.cas('T8 · contre-preuve · « le premier annuler retire le trait » doit TOMBER',
      `moins de ${vivantsApresPose} traits`, `${apresUnAnnuler.traits}`,
      apresUnAnnuler.traits < vivantsApresPose, { contrePreuve: true })
    await appeler(page, 'historique.annuler')
    await appeler(page, 'historique.annuler')
    /**
     * ⚠️ CE REFUS EST ATTENDU, DONC IL EST COMPTÉ. Les deux annulations
     * ci-dessus ont retiré le groupe PUIS le trait : l'objet « jeton/opid »
     * existe encore au registre mais ne désigne plus rien de vivant. Appeler
     * `objets.supprimer` dessus « pour nettoyer » avalait un refus sans le
     * compter — un banc qui laisse passer une erreur qu'il n'a pas nommée finit
     * par en laisser passer une qu'il ne voulait pas.
     */
    const nettoyageJeton = await appeler(page, 'objets.supprimer', { nom: 'jeton/opid' })
    j.cas('T8 · un objet dont toute l’encre a été annulée refuse la suppression, en le disant',
      'code "inconnu" · message « ne contient plus aucun trait vivant »',
      `ok ${nettoyageJeton.ok} · code ${nettoyageJeton.erreur?.code} · ${nettoyageJeton.erreur?.message}`,
      nettoyageJeton.ok === false && nettoyageJeton.erreur.code === 'inconnu' &&
        nettoyageJeton.erreur.message.includes('vivant'))

    /**
     * ═══ M1 · NOMMER PEUT AMPUTER UN AUTRE OBJET, ET LA SORTIE LE DIT ═══
     *
     * Un trait n'appartient qu'à UN groupe (règle du moteur) : le ranger sous un
     * nom le retire de celui qu'il portait. C'était silencieux — le modèle
     * devait relister pour s'en apercevoir. `retiresDe` le NOMME dans la sortie
     * de l'appel qui l'a fait.
     */
    const paire = await appeler(page, 'dessin.chemins', {
      chemins: [
        { d: 'M 150 700 L 350 700', brosse: 'tech', taille: 2, couleur: '#556677' },
        { d: 'M 150 730 L 350 730', brosse: 'tech', taille: 2, couleur: '#556677' },
      ],
    })
    await appeler(page, 'objets.nommer', { ids: paire.sortie.ids, nom: 'volé/source' })
    const vol = await appeler(page, 'objets.nommer', { ids: [paire.sortie.ids[0]], nom: 'volé/preneur' })
    const restes = (await appeler(page, 'objets.lister')).sortie.objets
    const source = restes.find((o) => o.nom === 'volé/source')
    j.cas('T8 · M1 · nommer un trait déjà membre d’un autre objet NOMME l’objet amputé',
      'retiresDe = ["volé/source"] · la source ne garde qu’un trait',
      `ok ${vol.ok} · retiresDe ${JSON.stringify(vol.sortie?.retiresDe)} · source ${source?.ids.length} trait(s)`,
      vol.ok === true && Array.isArray(vol.sortie.retiresDe) &&
        vol.sortie.retiresDe.includes('volé/source') && source.ids.length === 1)
    const sansVol = await appeler(page, 'objets.nommer', {
      ids: [paire.sortie.ids[1]], nom: 'volé/source',
    })
    j.cas('T8 · garde de prémisse · nommer sans rien voler rend `retiresDe` VIDE',
      'retiresDe = []', `retiresDe ${JSON.stringify(sansVol.sortie?.retiresDe)}`,
      sansVol.ok === true && Array.isArray(sansVol.sortie.retiresDe) &&
        sansVol.sortie.retiresDe.length === 0)
    j.cas('T8 · contre-preuve · « retiresDe est toujours vide » doit TOMBER',
      'aucun objet nommé sur le vol', `${JSON.stringify(vol.sortie?.retiresDe)}`,
      (vol.sortie?.retiresDe ?? []).length === 0, { contrePreuve: true })
    await appeler(page, 'objets.supprimer', { nom: 'volé/preneur' })
    await appeler(page, 'objets.supprimer', { nom: 'volé/source' })

    /**
     * ═══ MINEUR 4 · UNE COULEUR QUI NE CHANGE RIEN NE COÛTE PAS UN PAS ═══
     *
     * La même règle que le panneau d'ajustement, qui refuse d'engager des
     * « réglages neutres ». Sans elle, redemander la couleur qu'un objet porte
     * déjà poussait un `recolor` identique de part et d'autre : un ⌘Z qui ne
     * défait rien de visible, et une invalidation de tuiles pour rien.
     */
    const couleurActuelle = await page.evaluate(
      (id) => window.__encre.strokes[id].color, maison.sortie.ids[0])
    const neutre = await appeler(page, 'objets.modifier', { nom: 'maison/toit', couleur: couleurActuelle })
    const vraiChangement = await appeler(page, 'objets.modifier', { nom: 'maison/toit', couleur: '#0a0b0c' })
    await appeler(page, 'historique.annuler')
    j.cas('T8 · une couleur identique ne pousse AUCUN pas d’annulation, et le dit',
      'ok true · operations 0 · opId null',
      `ok ${neutre.ok} · operations ${neutre.sortie?.operations} · opId ${JSON.stringify(neutre.sortie?.opId)}`,
      neutre.ok === true && neutre.sortie.operations === 0 && neutre.sortie.opId === null)
    j.cas('T8 · prémisse · une couleur DIFFÉRENTE, elle, en pousse un (sinon la règle ne dit rien)',
      'operations 1 · opId numérique',
      `operations ${vraiChangement.sortie?.operations} · opId ${vraiChangement.sortie?.opId}`,
      vraiChangement.ok === true && vraiChangement.sortie.operations === 1 &&
        typeof vraiChangement.sortie.opId === 'number')
    j.cas('T8 · contre-preuve · « une couleur neutre pousse un pas quand même » doit TOMBER',
      'operations ≥ 1 sur la couleur identique', `operations ${neutre.sortie?.operations}`,
      (neutre.sortie?.operations ?? 0) >= 1, { contrePreuve: true })

    /**
     * ═══ UN REFUS TARDIF NE DOIT RIEN AVOIR ÉCRIT NON PLUS ═══
     *
     * `objets.modifier` combine plusieurs retouches. Trois de ses refus vivaient
     * DERRIÈRE la première mutation : la finitude du déplacement converti, la
     * boîte introuvable, la finitude du centre. `{ couleur, deplacer: { dx: 1e12 } }`
     * dans un cadre assez large pour faire déborder la conversion recolorait,
     * poussait son pas, PUIS refusait — le défaut qu'on venait de fermer sur la
     * garde de nœud, une branche plus loin. Les trois calculs sont PURS : ils
     * se font maintenant avant la moindre écriture.
     *
     * Le cadre est ici volontairement dégénéré (`w` énorme, donc `u` énorme) :
     * c'est ce qui fait déborder `dx × u` alors que `dx` reste dans les bornes
     * du schéma. On rend la session à son cadre normal juste après.
     */
    await appeler(page, 'session.cadre', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1e300, h: 1e300, nd: 0 },
    })
    const couleurAvantRefusTardif = await page.evaluate(
      (id) => window.__encre.strokes[id].color, maison.sortie.ids[0])
    const refusTardif = await appeler(page, 'objets.modifier', {
      nom: 'maison/toit', couleur: '#123456', deplacer: { dx: 1e12, dy: 1e12 },
    })
    const couleurApresRefusTardif = await page.evaluate(
      (id) => window.__encre.strokes[id].color, maison.sortie.ids[0])
    await appeler(page, 'session.cadre', { cadre: CADRE_T8 })
    j.cas('T8 · un déplacement qui déborde le cadre est REFUSÉ, en chiffrant ce qu’il devient',
      'code "entree-invalide" · message nommant « deplacer »',
      `ok ${refusTardif.ok} · code ${refusTardif.erreur?.code} · ${refusTardif.erreur?.message}`,
      refusTardif.ok === false && refusTardif.erreur.code === 'entree-invalide' &&
        refusTardif.erreur.message.includes('deplacer'))
    j.cas('T8 · … et la COULEUR demandée dans le même appel n’a pas été écrite',
      `${couleurAvantRefusTardif} inchangée`,
      `${couleurAvantRefusTardif} → ${couleurApresRefusTardif}`,
      couleurApresRefusTardif === couleurAvantRefusTardif)
    j.cas('T8 · contre-preuve · « la couleur a changé malgré le refus » doit TOMBER',
      `la couleur vaut #123456 malgré ok:false`, `${couleurApresRefusTardif}`,
      couleurApresRefusTardif.toLowerCase() === '#123456', { contrePreuve: true })
    const horsBornes = await appeler(page, 'objets.modifier', {
      nom: 'maison/toit', deplacer: { dx: 1e308, dy: 0 },
    })
    j.cas('T8 · une longueur hors du domaine du cadre est refusée par le SCHÉMA, avant tout calcul',
      'code "entree-invalide" · message nommant « dx »',
      `ok ${horsBornes.ok} · code ${horsBornes.erreur?.code} · ${horsBornes.erreur?.message}`,
      horsBornes.ok === false && horsBornes.erreur.code === 'entree-invalide' &&
        horsBornes.erreur.message.includes('dx'))

    /* ─────────────────────────── LES CALQUES ─────────────────────────────── */

    const pileAvant = await appeler(page, 'calques.lister')
    const cree = await appeler(page, 'calques.creer', { nom: 'Essai T8' })
    const pileApres = await appeler(page, 'calques.lister')
    j.cas('T8 · calques.creer ajoute un calque nommé, le rend actif, et rend son opId',
      `${pileAvant.sortie?.calques?.length + 1} calques · actif = le neuf`,
      `ok ${cree.ok} · ${pileApres.sortie?.calques?.length} calques · actif ${pileApres.sortie?.actif} (créé ${cree.sortie?.id})` +
        ` · nom « ${pileApres.sortie?.calques?.find((c) => c.id === cree.sortie?.id)?.nom} » · opId ${cree.sortie?.opId}`,
      cree.ok === true && pileApres.sortie.calques.length === pileAvant.sortie.calques.length + 1 &&
        pileApres.sortie.actif === cree.sortie.id &&
        pileApres.sortie.calques.find((c) => c.id === cree.sortie.id)?.nom === 'Essai T8' &&
        typeof cree.sortie.opId === 'number')

    const modOpacite = await appeler(page, 'calques.modifier', { id: cree.sortie.id, opacite: 0.4, fusion: 'multiply' })
    const apresMod = await appeler(page, 'calques.lister')
    const vuMod = apresMod.sortie?.calques?.find((c) => c.id === cree.sortie.id)
    await appeler(page, 'historique.annuler')
    const apresUndoMod = (await appeler(page, 'calques.lister')).sortie.calques.find((c) => c.id === cree.sortie.id)
    j.cas('T8 · calques.modifier · opacité et fusion en UN pas d’annulation',
      '0,4 · multiply → annulé → 1 · normal',
      `${vuMod?.opacite} · ${vuMod?.fusion} → ${apresUndoMod?.opacite} · ${apresUndoMod?.fusion} · opId ${modOpacite.sortie?.opId}`,
      modOpacite.ok === true && vuMod.opacite === 0.4 && vuMod.fusion === 'multiply' &&
        apresUndoMod.opacite === 1 && apresUndoMod.fusion === 'normal')

    const modVide = await appeler(page, 'calques.modifier', { id: cree.sortie.id, visible: true })
    j.cas('T8 · un changement qui ne change RIEN d’annulable rend `opId: null` au lieu d’un pas d’avant',
      'ok true · opId null', `ok ${modVide.ok} · opId ${JSON.stringify(modVide.sortie?.opId)}`,
      modVide.ok === true && modVide.sortie.opId === null)

    const ordreAvant = (await appeler(page, 'calques.lister')).sortie.calques.map((c) => c.id)
    const reordreFaux = await appeler(page, 'calques.reordonner', { ordre: [ordreAvant[0]] })
    j.cas('T8 · calques.reordonner refuse une liste incomplète et DIT quelle est la pile',
      'code "entree-invalide" · message citant tous les ids',
      `code ${reordreFaux.erreur?.code} · ${reordreFaux.erreur?.message}`,
      reordreFaux.ok === false && reordreFaux.erreur.code === 'entree-invalide' &&
        reordreFaux.erreur.message.includes(ordreAvant.join(', ')))
    const reordre = await appeler(page, 'calques.reordonner', { ordre: [...ordreAvant].reverse() })
    const ordreApres = (await appeler(page, 'calques.lister')).sortie.calques.map((c) => c.id)
    await appeler(page, 'historique.annuler')
    const ordreRendu = (await appeler(page, 'calques.lister')).sortie.calques.map((c) => c.id)
    j.cas('T8 · calques.reordonner retourne la pile, et l’annulation la remet',
      `[${[...ordreAvant].reverse().join(', ')}] puis [${ordreAvant.join(', ')}]`,
      `[${ordreApres.join(', ')}] puis [${ordreRendu.join(', ')}] · ok ${reordre.ok}`,
      reordre.ok === true && ordreApres.join() === [...ordreAvant].reverse().join() &&
        ordreRendu.join() === ordreAvant.join())

    const traitsAvantSuppr = await vivants()
    const supprCalque = await chrono('calques.supprimer', 'calques.supprimer', { id: cree.sortie.id })
    const calquesApresSuppr = await nbCalques()
    await appeler(page, 'historique.annuler')
    j.cas('T8 · calques.supprimer retire le calque, et l’annulation le rend avec son encre',
      `${pileApres.sortie?.calques?.length - 1} calques puis ${pileApres.sortie?.calques?.length}`,
      `ok ${supprCalque.ok} · ${calquesApresSuppr} puis ${await nbCalques()} calques · traits ${traitsAvantSuppr} → ${await vivants()}`,
      supprCalque.ok === true && calquesApresSuppr === pileApres.sortie.calques.length - 1 &&
        (await nbCalques()) === pileApres.sortie.calques.length && (await vivants()) === traitsAvantSuppr)
    await appeler(page, 'calques.supprimer', { id: cree.sortie.id })

    /**
     * ═══ LA SECONDE CAPTURE NUE, APRÈS LES COMMANDES DE T8 ═══
     *
     * ⚠️ ICI, ET PAS PLUS BAS. Les cas qui suivent ajoutent volontairement du
     * lest au document — 257 objets pour faire tomber le plafond d'étiquettes,
     * 300 traits pour faire tomber celui de retouche : une capture jouée après
     * eux serait légitimement plus chère, et le cas accuserait la tranche d'un
     * coût que le BANC vient d'ajouter. À cet endroit, tout le travail de T8 a
     * eu lieu et le document est celui du début à une vingtaine de traits près.
     *
     * Les cas de calques appellent `tiles.clear()` (opacité, ordre) : le champ
     * lointain est jeté, et la capture qui suit paierait sa cuisson. Trente
     * frames suffisent à le rendre — si le chiffre retombe au niveau de la
     * première capture, la hausse observée n'était pas dans le diff.
     */
    await frame(page, 30)
    const captureApresT8 = await mesurerCaptureNue()
    j.cas('T8 · la hausse du pire pas est PAYÉE PAR LA PREMIÈRE CAPTURE, avant toute commande de T8',
      'la capture de référence, jouée AVANT le bloc, relève déjà le pire pas ; celle d’après ne le relève plus',
      `avant T8 : execMaxMs ${captureAvantT8.avant} → ${captureAvantT8.apres} (delta ${captureAvantT8.delta}), ` +
        `${captureAvantT8.ms} ms au mur, ${captureAvantT8.essais} essai(s)` +
        ` · après T8 : ${captureApresT8.avant} → ${captureApresT8.apres} (delta ${captureApresT8.delta}), ` +
        `${captureApresT8.ms} ms au mur, ${captureApresT8.essais} essai(s)`,
      captureAvantT8.ok === true && captureApresT8.ok === true &&
        captureAvantT8.delta > 0 && captureApresT8.delta === 0)

    /**
     * ═══ LE BUDGET DE FRAME DES COMMANDES DE T8 ═══
     *
     * ⚠️ MESURÉ AU TEMPS MUR, COMMANDE PAR COMMANDE — et c'est un correctif.
     * La version d'avant comparait `execMaxMs` avant et après le bloc ; or
     * c'est le MAXIMUM de la session, et la capture de référence l'avait déjà
     * porté à ~200 ms. Aucune commande de T8 ne pouvait plus le faire monter :
     * le cas répondait « delta 0 » quoi qu'il arrive, un vert qui ne prouvait
     * rien (leçon n°95). Le temps mur, lui, est par commande, donc il rougit.
     *
     * Le seuil est celui d'une capture — le pas le plus cher de la façade, 178
     * à 249 ms au mur sur cette machine. Le plancher est d'une quinzaine de
     * millisecondes : aller-retour CDP plus une frame de drainage.
     *
     * Ce que ce cas prouve, lui : le lot, le brouillon, la retouche d'objet et
     * les calques sont ATOMIQUES — ce qui les garde bornés est le plafond de
     * retouche (`OBJET_RETOUCHE_MAX`) et non une découpe — et aucun d'eux ne
     * porte de terme comparable à une capture.
     */
    const execApresT8 = await page.evaluate(() => window.encre.etat().file.execMaxMs)
    const pire = chronos.reduce((a, b) => (b.ms > a.ms ? b : a), { label: '(aucune)', ms: 0 })
    j.cas('T8 · aucune commande de T8 n’approche le coût d’une capture',
      'la plus lente des commandes chronométrées reste sous 100 ms au mur',
      `${chronos.length} commandes · la plus lente : ${pire.label} à ${pire.ms} ms · ` +
        chronos.map((c) => `${c.label} ${c.ms}`).join(' · ') + ` · execMaxMs de session ${execApresT8}`,
      chronos.length >= 7 && pire.ms < 100)
    j.cas('T8 · contre-preuve · « une commande de T8 coûte autant qu’une capture » doit TOMBER',
      'la plus lente dépasse 150 ms au mur', `${pire.label} à ${pire.ms} ms`,
      pire.ms >= 150, { contrePreuve: true })

    /**
     * ═══ C1 · DÉPLACER **ET** METTRE À L'ÉCHELLE EN UN SEUL APPEL ═══
     *
     * ⚠️ LE DÉFAUT QUE CE CAS FERME ÉTAIT SILENCIEUX ET DOUBLAIT LE
     * DÉPLACEMENT. La boîte est lue AVANT que le déplacement soit appliqué —
     * tout ce qui peut refuser se calcule d'abord — et le centre d'échelle par
     * défaut en était tiré tel quel : on mettait donc à l'échelle autour du
     * centre d'AVANT le déplacement, ce qui envoie la boîte à c₀ + k·d au lieu
     * de c₀ + d. À k = 2 et d = 120, l'objet partait à +240, en répondant `ok`.
     *
     * Les deux cas précédents ne pouvaient pas l'attraper : ils testaient
     * `deplacer` et `echelle` dans DEUX appels séparés, avec une annulation
     * entre. C'est la combinaison en UN appel qui révèle le centre périmé.
     */
    const centreDe = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
    const c0 = centreDe(await boiteDe())
    await appeler(page, 'objets.modifier', {
      nom: 'maison/toit', deplacer: { dx: 120, dy: -40 }, echelle: { k: 2 },
    })
    const c1 = centreDe(await boiteDe())
    j.cas('T8 · C1 · déplacer ET mettre à l’échelle en UN appel déplace de d, pas de k×d',
      'centre à c₀ + (120, −40) ± 0,5 — et surtout PAS à c₀ + 2×(120, −40)',
      `c₀ (${c0.x.toFixed(1)}, ${c0.y.toFixed(1)}) → (${c1.x.toFixed(1)}, ${c1.y.toFixed(1)})` +
        ` · écart (${(c1.x - c0.x).toFixed(2)}, ${(c1.y - c0.y).toFixed(2)})`,
      Math.abs(c1.x - c0.x - 120) < 0.5 && Math.abs(c1.y - c0.y + 40) < 0.5)
    j.cas('T8 · contre-preuve · « l’échelle double le déplacement du même appel » doit TOMBER',
      'écart de (240, −80), le défaut d’origine',
      `(${(c1.x - c0.x).toFixed(2)}, ${(c1.y - c0.y).toFixed(2)})`,
      Math.abs(c1.x - c0.x - 240) < 1, { contrePreuve: true })
    await appeler(page, 'historique.annuler')
    await appeler(page, 'historique.annuler')

    /** Le même piège avec une ROTATION : elle aussi pivote autour du centre. */
    const c2 = centreDe(await boiteDe())
    await appeler(page, 'objets.modifier', {
      nom: 'maison/toit', deplacer: { dx: 60, dy: 30 }, rotation: 90,
    })
    const c3 = centreDe(await boiteDe())
    j.cas('T8 · C1 · déplacer ET tourner en UN appel pivote autour du centre APRÈS le déplacement',
      'centre à c₂ + (60, 30) ± 1 — une rotation autour de son propre centre ne le bouge pas',
      `écart (${(c3.x - c2.x).toFixed(2)}, ${(c3.y - c2.y).toFixed(2)})`,
      Math.abs(c3.x - c2.x - 60) < 1 && Math.abs(c3.y - c2.y - 30) < 1)
    await appeler(page, 'historique.annuler')
    await appeler(page, 'historique.annuler')

    /**
     * UN CENTRE EXPLICITE, LUI, NE SUIT PAS LE DÉPLACEMENT — c'est un point du
     * CADRE, pas un point de l'objet. La garde de prémisse de la règle
     * ci-dessus : sans elle, « le centre suit » serait indiscernable de « le
     * centre suit TOUJOURS », qui serait faux.
     */
    const c4 = centreDe(await boiteDe())
    await appeler(page, 'objets.modifier', {
      nom: 'maison/toit', deplacer: { dx: 100, dy: 0 }, echelle: { k: 2, cx: 0, cy: 0 },
    })
    const c5 = centreDe(await boiteDe())
    j.cas('T8 · C1 · un centre EXPLICITE reste un point du cadre, il ne suit pas le déplacement',
      'centre à 2 × (c₄ + (100, 0)), l’échelle étant prise autour de l’origine du cadre',
      `c₄ (${c4.x.toFixed(1)}, ${c4.y.toFixed(1)}) → (${c5.x.toFixed(1)}, ${c5.y.toFixed(1)})` +
        ` · attendu (${(2 * (c4.x + 100)).toFixed(1)}, ${(2 * c4.y).toFixed(1)})`,
      Math.abs(c5.x - 2 * (c4.x + 100)) < 1 && Math.abs(c5.y - 2 * c4.y) < 1)
    await appeler(page, 'historique.annuler')
    await appeler(page, 'historique.annuler')

    /**
     * ═══ I1 · DEUX PLAFONDS, ET CHACUN MESURE CE QU'IL COÛTE ═══
     *
     * `dessin.chemins { objet }` peut poser jusqu'à 4 096 traits sous un nom.
     * Les soumettre tous au plafond de RETOUCHE (256) rendait un tel objet ni
     * déplaçable ni SUPPRIMABLE par son nom — et le refus lui conseillait de
     * « nommer en morceaux », ce qui ne veut rien dire pour une suppression.
     * Seules l'échelle et la rotation re-tessellent chaque trait ; elles seules
     * gardent le petit plafond.
     */
    const grosObjet = await page.evaluate(async () => {
      const cadre = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000, nd: 0 }
      const ids = []
      for (let lot = 0; lot < 5; lot++) {
        const n = lot === 4 ? 44 : 64
        const r = await window.encre.appeler('dessin.chemins', {
          cadre,
          chemins: Array.from({ length: n }, (_, k) => {
            const i = lot * 64 + k
            return { d: `M 700 ${5 + i * 2} L 760 ${5 + i * 2}`, brosse: 'tech', taille: 1, couleur: '#c0c0c0' }
          }),
        })
        if (r.ok !== true) return { refus: r.erreur }
        ids.push(...r.sortie.ids)
      }
      const nomme = await window.encre.appeler('objets.nommer', { ids, nom: 'gros/objet' })
      return { poses: ids.length, nomme: nomme.ok, membres: nomme.sortie?.ids?.length ?? 0 }
    })
    j.cas('T8 · prémisse · un objet de plus de 256 traits existe, et se nomme sans refus',
      '300 traits sous un seul nom',
      `${grosObjet.poses} posés · nommé ${grosObjet.nomme} · ${grosObjet.membres} membres`,
      grosObjet.nomme === true && grosObjet.membres === 300)
    const grosDeplace = await appeler(page, 'objets.modifier', {
      nom: 'gros/objet', deplacer: { dx: 5, dy: 0 },
    })
    const grosEchelle = await appeler(page, 'objets.modifier', { nom: 'gros/objet', echelle: { k: 1.1 } })
    j.cas('T8 · I1 · un objet de 300 traits se DÉPLACE (une écriture par trait), il ne bute pas',
      'ok true', `ok ${grosDeplace.ok} · ${grosDeplace.erreur?.message ?? `${grosDeplace.sortie?.operations} opération(s)`}`,
      grosDeplace.ok === true)
    j.cas('T8 · I1 · … mais sa MISE À L’ÉCHELLE est refusée, chiffrée, et dit quoi faire',
      'code "budget" · message citant 300, 256 et la découpe par le « / »',
      `ok ${grosEchelle.ok} · code ${grosEchelle.erreur?.code} · ${grosEchelle.erreur?.message}`,
      grosEchelle.ok === false && grosEchelle.erreur.code === 'budget' &&
        grosEchelle.erreur.message.includes('300') && grosEchelle.erreur.message.includes('256'))
    j.cas('T8 · contre-preuve · « déplacer un gros objet est refusé comme l’échelle » doit TOMBER',
      'ok false sur le déplacement', `ok ${grosDeplace.ok}`,
      grosDeplace.ok === false, { contrePreuve: true })
    const grosSupprime = await appeler(page, 'objets.supprimer', { nom: 'gros/objet' })
    j.cas('T8 · I1 · … et il se SUPPRIME par son nom (gomme logique, rien n’est re-tessellé)',
      'ok true · 300 traits effacés',
      `ok ${grosSupprime.ok} · ${grosSupprime.sortie?.traits ?? grosSupprime.erreur?.message} trait(s)`,
      grosSupprime.ok === true && grosSupprime.sortie.traits === 300)
    await appeler(page, 'historique.annuler')
    await appeler(page, 'historique.annuler')

    /**
     * L'ANNOTATION DES OBJETS — le seul cas qui prouve que la fabrique
     * d'étiquettes est BRANCHÉE (elle valait `null` jusqu'ici, et une image nue
     * aurait été un succès muet). EN DERNIER, parce qu'une capture est le pas le
     * plus cher de la façade et qu'elle brouillerait le cas ci-dessus.
     */
    const LARGEUR_ANNOTEE = 400
    const captObj = await capturerAvecReprise(page, 'vision.capturer', {
      cadre: CADRE_T8, largeurPx: LARGEUR_ANNOTEE, fond: true, format: 'png', annoter: { objets: true },
    })
    const captNue = await capturerAvecReprise(page, 'vision.capturer', {
      cadre: CADRE_T8, largeurPx: LARGEUR_ANNOTEE, fond: true, format: 'png',
    })
    j.cas('T8 · la capture « objets: true » change l’image',
      'image annotée ≠ image nue',
      `ok ${captObj.ok}/${captNue.ok} · identiques ${captObj.sortie?.image === captNue.sortie?.image}`,
      captObj.ok === true && captNue.ok === true && captObj.sortie.image !== captNue.sortie.image)

    /**
     * ═══ … ET L'ÉTIQUETTE EST AU BON ENDROIT, MESURÉE SUR LES PIXELS ═══
     *
     * ⚠️ « L'IMAGE A CHANGÉ » NE DIT PAS « LE NOM EST AU BON ENDROIT ». Une
     * fabrique qui aurait encadré n'importe quoi, ou tout décalé d'un facteur
     * d'échelle, aurait passé le cas ci-dessus sans un mot — et c'est
     * exactement ce que la spec §9 demande de prouver.
     *
     * On DÉCODE donc les deux PNG dans la page et on lit les pixels au BORD de
     * la boîte que `objets.lister` annonce, convertie en pixels d'image par la
     * seule conversion de la chaîne (`largeurPx / 1000`, la convention du cadre
     * « mille »). `annoter` y trace le rectangle en rouge vif (255, 45, 85) :
     * la teinte est donc le témoin, et elle doit être ABSENTE de l'image nue au
     * même endroit. Un coin éloigné sert de contre-épreuve.
     */
    const boiteToit = (await appeler(page, 'objets.lister')).sortie.objets
      .find((o) => o.nom === 'maison/toit').boite
    const pixels = await page.evaluate(async ([annotee, nue, b, largeurPx]) => {
      const lire = (url) => new Promise((res, rej) => {
        const img = new Image()
        img.onload = () => {
          const c = document.createElement('canvas')
          c.width = img.width
          c.height = img.height
          const ctx = c.getContext('2d')
          ctx.drawImage(img, 0, 0)
          res({ ctx, w: img.width, h: img.height })
        }
        img.onerror = () => rej(new Error('image illisible'))
        img.src = url
      })
      const a = await lire(annotee)
      const n = await lire(nue)
      const k = largeurPx / 1000
      // Le rouge de l'étiquette : rgba(255, 45, 85). On le cherche le long du
      // BORD SUPÉRIEUR du rectangle, en balayant sa largeur — le trait fait un
      // pixel, on ne peut pas viser une colonne au hasard.
      const rouge = (ctx, x0, x1, y) => {
        let vus = 0
        for (let x = Math.max(0, Math.round(x0)); x <= Math.min(ctx.canvas.width - 1, Math.round(x1)); x++) {
          for (const dy of [-1, 0, 1]) {
            const yy = Math.round(y) + dy
            if (yy < 0 || yy >= ctx.canvas.height) continue
            const d = ctx.getImageData(x, yy, 1, 1).data
            if (d[0] > 180 && d[1] < 120 && d[2] < 140 && d[0] - d[1] > 90) vus++
          }
        }
        return vus
      }
      const y = b.y * k
      const x0 = b.x * k
      const x1 = (b.x + b.w) * k
      return {
        largeur: a.w,
        hauteur: a.h,
        rougeAnnotee: rouge(a.ctx, x0, x1, y),
        rougeNue: rouge(n.ctx, x0, x1, y),
        // Un coin éloigné de la boîte : les deux images doivent y être IDENTIQUES.
        coinAnnotee: [...a.ctx.getImageData(2, a.h - 3, 1, 1).data],
        coinNue: [...n.ctx.getImageData(2, n.h - 3, 1, 1).data],
      }
    }, [captObj.sortie.image, captNue.sortie.image, boiteToit, LARGEUR_ANNOTEE])
    j.cas('T8 · l’étiquette est tracée AU BORD DE LA BOÎTE que objets.lister annonce',
      'des pixels rouges (255, 45, 85) sur le bord haut de la boîte dans l’image ANNOTÉE, aucun dans la nue',
      `boîte ${JSON.stringify(boiteToit)} → image ${pixels.largeur}×${pixels.hauteur}` +
        ` · rouges annotée ${pixels.rougeAnnotee} · rouges nue ${pixels.rougeNue}`,
      pixels.rougeAnnotee > 0 && pixels.rougeNue === 0)
    j.cas('T8 · contre-preuve · « l’annotation repeint toute l’image » doit TOMBER',
      'un coin éloigné de la boîte diffère entre les deux images',
      `annotée ${JSON.stringify(pixels.coinAnnotee)} · nue ${JSON.stringify(pixels.coinNue)}`,
      JSON.stringify(pixels.coinAnnotee) !== JSON.stringify(pixels.coinNue), { contrePreuve: true })

    /**
     * ═══ MINEUR 9 · LE PLAFOND D'ÉTIQUETTES, ENFIN ATTEIGNABLE ═══
     *
     * Il a été posé à la T7, quand la boucle d'`annoter` est née mais qu'aucun
     * objet n'existait : `nEtiquettes` valait toujours zéro et la branche ne
     * pouvait pas tomber. La T8 a branché la fabrique sur le registre — le refus
     * est joignable, donc il se prouve.
     *
     * 257 objets d'un trait chacun, posés en cinq appels puis nommés en RAFALE
     * (une seule tâche, `Promise.all`) : les nommer un par un depuis Node
     * coûterait 257 allers-retours pour la même chose.
     */
    const foule = await page.evaluate(async () => {
      const cadre = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000, nd: 0 }
      const ids = []
      for (let lot = 0; lot < 5; lot++) {
        const n = lot === 4 ? 1 : 64
        const r = await window.encre.appeler('dessin.chemins', {
          cadre,
          chemins: Array.from({ length: n }, (_, k) => {
            const i = lot * 64 + k
            const y = 20 + (i % 250) * 3
            return { d: `M ${10 + (i % 7) * 3} ${y} L ${60 + (i % 7) * 3} ${y}`, brosse: 'tech', taille: 1, couleur: '#909090' }
          }),
        })
        if (r.ok !== true) return { etape: `pose ${lot}`, refus: r.erreur }
        ids.push(...r.sortie.ids)
      }
      const noms = await Promise.all(
        ids.map((id, i) => window.encre.appeler('objets.nommer', { ids: [id], nom: `foule/${i}` })))
      return { poses: ids.length, nommes: noms.filter((r) => r.ok).length }
    })
    const totalObjets = (await appeler(page, 'objets.lister')).sortie.objets.length
    j.cas('T8 · prémisse · le document porte bien PLUS de 256 objets nommés',
      '> 256 objets dans objets.lister',
      `${foule.poses} traits posés · ${foule.nommes} nommés · ${totalObjets} objets au total`,
      totalObjets > 256)
    const tropDEtiquettes = await appeler(page, 'vision.capturer', {
      cadre: CADRE_T8, largeurPx: 400, fond: true, format: 'png', annoter: { objets: true },
    })
    /**
     * LE COMPTE ANNONCÉ EST CELUI DES ÉTIQUETTES, PAS CELUI DU REGISTRE, et
     * l'écart est légitime : un objet dont les traits ne sont plus vivants (ou
     * ne tombent pas dans ce cadre) n'a pas de boîte, donc pas d'étiquette. Le
     * cas EXTRAIT le nombre du message plutôt que de supposer lequel des deux
     * il porte — supposer aurait fait échouer le cas pour une raison qui n'a
     * rien à voir avec le plafond qu'il vient prouver.
     */
    const compteAnnonce = Number(/contient (\d+) objets/.exec(tropDEtiquettes.erreur?.message ?? '')?.[1] ?? NaN)
    j.cas('T8 · au-delà de 256 objets, l’annotation est REFUSÉE en chiffrant la demande',
      'code "entree-invalide" · message donnant un compte > 256 et le plafond 256',
      `ok ${tropDEtiquettes.ok} · code ${tropDEtiquettes.erreur?.code} · compte annoncé ${compteAnnonce}` +
        ` (registre ${totalObjets}) · ${tropDEtiquettes.erreur?.message}`,
      tropDEtiquettes.ok === false && tropDEtiquettes.erreur.code === 'entree-invalide' &&
        tropDEtiquettes.erreur.message.includes('256') && compteAnnonce > 256)
    j.cas('T8 · contre-preuve · « le plafond d’étiquettes ne se déclenche jamais » doit TOMBER',
      'la capture annotée passe malgré 257 objets', `ok ${tropDEtiquettes.ok}`,
      tropDEtiquettes.ok === true, { contrePreuve: true })
    const memeCaptureSansObjets = await capturerAvecReprise(page, 'vision.capturer', {
      cadre: CADRE_T8, largeurPx: 400, fond: true, format: 'png',
    })
    j.cas('T8 · garde de prémisse · c’est bien `annoter.objets` qui refuse, pas le cadre',
      'la MÊME capture SANS annotation passe',
      `ok ${memeCaptureSansObjets.ok} · ${memeCaptureSansObjets.essais} essai(s)`,
      memeCaptureSansObjets.ok === true)

    /**
     * ═══ UN REFUS LAISSE LE DOCUMENT INCHANGÉ, MÊME EN MILIEU DE COMMANDE ═══
     *
     * `objets.modifier` accepte plusieurs retouches en un appel. Sa garde de
     * NŒUD était posée entre la recoloration et le déplacement : sur un objet à
     * cheval sur deux nœuds demandant `couleur` ET `deplacer`, la couleur était
     * écrite et son op poussée, PUIS la commande refusait. L'appelant lisait
     * `ok: false` sur un document que la commande venait de modifier.
     *
     * L'objet à cheval se fabrique par les portes ordinaires : un trait dans le
     * cadre de racine, un autre dans le cadre du repère PROFOND de T7, et les
     * deux sous le même nom.
     */
    const traitRacineT8 = await appeler(page, 'dessin.chemins', {
      cadre: CADRE_T8,
      chemins: [{ d: 'M 100 900 L 300 900', brosse: 'tech', taille: 4, couleur: '#118844' }],
    })
    const traitProfondT8 = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'repere', id: rep.sortie.id },
      chemins: [{ d: 'M 400 400 L 600 400', brosse: 'tech', taille: 4, couleur: '#118844' }],
    })
    const aCheval = await appeler(page, 'objets.nommer', {
      ids: [...traitRacineT8.sortie.ids, ...traitProfondT8.sortie.ids], nom: 'a-cheval',
    })
    const ndDesDeux = await page.evaluate(
      (ids) => ids.map((i) => window.__encre.strokes[i].nd ?? 0), aCheval.sortie.ids)
    j.cas('T8 · prémisse · l’objet « a-cheval » a bien un trait dans CHAQUE nœud',
      'deux nœuds distincts', `nd ${JSON.stringify(ndDesDeux)}`,
      new Set(ndDesDeux).size === 2)
    const couleurAvantRefus = await page.evaluate(
      (id) => window.__encre.strokes[id].color, traitRacineT8.sortie.ids[0])
    const refusCheval = await appeler(page, 'objets.modifier', {
      nom: 'a-cheval', couleur: '#ff00ff', deplacer: { dx: 10, dy: 10 },
    })
    const couleurApresRefus = await page.evaluate(
      (id) => window.__encre.strokes[id].color, traitRacineT8.sortie.ids[0])
    j.cas('T8 · un objet à cheval sur deux nœuds est REFUSÉ, et le refus NOMME les deux nœuds',
      'code "entree-invalide" · message citant les deux nœuds',
      `ok ${refusCheval.ok} · code ${refusCheval.erreur?.code} · ${refusCheval.erreur?.message}`,
      refusCheval.ok === false && refusCheval.erreur.code === 'entree-invalide' &&
        refusCheval.erreur.message.includes('nœud'))
    j.cas('T8 · … et ce refus n’a RIEN écrit : la couleur du premier trait n’a pas bougé',
      `${couleurAvantRefus} inchangée`, `${couleurAvantRefus} → ${couleurApresRefus}`,
      couleurApresRefus === couleurAvantRefus)
    j.cas('T8 · contre-preuve · « la couleur est écrite AVANT le refus » doit TOMBER',
      'la couleur du trait vaut #ff00ff malgré ok:false',
      `${couleurApresRefus}`,
      couleurApresRefus.toLowerCase() === '#ff00ff', { contrePreuve: true })

    /**
     * ═══ I3 · SUPPRIMER UN CALQUE TROP CHARGÉ REFUSE, IL NE SE DÉCOUPE PAS ═══
     *
     * La commande reste ATOMIQUE : vider un calque en plusieurs frames
     * laisserait un calque à moitié vidé sans op d'historique qui le décrive —
     * de l'encre perdue pour ⌘Z (leçon n°36). C'est donc son ENTRÉE qui est
     * bornée, et le refus NOMME les trois sorties.
     *
     * ⚠️ EN AVANT-DERNIER, ET C'EST UNE CONTRAINTE DE PLACEMENT. Le cas doit
     * charger un calque de plus de 4 096 traits ; les poser plus tôt ferait
     * payer ce lest à tous les cas suivants, et un refus qui ne mordrait PAS
     * supprimerait un calque dont tout le reste du bloc dépend. Ici, l'import
     * `.encre` qui suit remet le document à zéro de toute façon.
     */
    const calqueCharge = await appeler(page, 'calques.creer', { nom: 'Charge' })
    const charge = await page.evaluate(async (layerId) => {
      const cadre = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000, nd: 0 }
      let poses = 0
      for (let d = 0; d < 4160; d += 64) {
        const r = await window.encre.appeler('dessin.chemins', {
          cadre,
          calqueId: layerId,
          chemins: Array.from({ length: 64 }, (_, i) => ({
            d: `M 10 ${((d + i) % 950) + 5} L 60 ${((d + i) % 950) + 5}`,
            brosse: 'tech', taille: 1, couleur: '#e8e8e8',
          })),
        })
        if (r.ok !== true) return { refus: r.erreur, poses }
        poses += r.sortie.ids.length
      }
      return { poses }
    }, calqueCharge.sortie.id)
    const traitsCharges = await page.evaluate(
      (id) => window.__encre.strokes.filter((s) => !s.deleted && s.layerId === id).length,
      calqueCharge.sortie.id)
    const supprCharge = await appeler(page, 'calques.supprimer', { id: calqueCharge.sortie.id })
    const calqueLeger = await appeler(page, 'calques.creer', { nom: 'Léger' })
    const supprLeger = await appeler(page, 'calques.supprimer', { id: calqueLeger.sortie.id })
    /**
     * ⚠️ L'ORDRE DES REFUS SE MESURE, il ne se lit pas. Sur un calque à la fois
     * CHARGÉ et dernier de la pile, tester le budget en premier conseillait
     * deux sorties fermées — la gomme et le panneau refusent tous deux le
     * dernier calque. On fabrique l'état en supprimant tous les autres, puis on
     * vérifie que le refus parle du DERNIER CALQUE et non du plafond.
     */
    const pileAvantVidage = (await appeler(page, 'calques.lister')).sortie.calques.map((c) => c.id)
    for (const id of pileAvantVidage) {
      if (id !== calqueCharge.sortie.id) await appeler(page, 'calques.supprimer', { id })
    }
    const dernierDense = await appeler(page, 'calques.supprimer', { id: calqueCharge.sortie.id })
    const traitsDuDernier = await page.evaluate(
      (id) => window.__encre.strokes.filter((s) => !s.deleted && s.layerId === id).length,
      calqueCharge.sortie.id)
    j.cas('T8 · un calque à la fois CHARGÉ et dernier de la pile refuse pour le VERROU, pas pour le budget',
      'code "verrou" · message « dernier de la pile », jamais le plafond de traits',
      `${traitsDuDernier} traits · ok ${dernierDense.ok} · code ${dernierDense.erreur?.code} · ${dernierDense.erreur?.message}`,
      dernierDense.ok === false && dernierDense.erreur.code === 'verrou' &&
        dernierDense.erreur.message.includes('dernier de la pile') &&
        !dernierDense.erreur.message.includes('2048'))
    j.cas('T8 · contre-preuve · « le budget est annoncé avant la cause structurelle » doit TOMBER',
      'code "budget" sur un calque qui est de toute façon le dernier',
      `code ${dernierDense.erreur?.code}`,
      dernierDense.erreur?.code === 'budget', { contrePreuve: true })

    /**
     * ═══ M2 · LE PLAFOND DE 4 096 SE MESURE, IL NE SE POSTULE PAS ═══
     *
     * Les plafonds de I1 et I3 valaient seize fois ce que le chrono mesurait
     * jusqu'ici (300 traits au plus). Le chiffre est donc pris SUR PLACE, sur le
     * calque de charge que le cas précédent vient de remplir — et il a fait
     * BAISSER le plafond : à 4 096, le déplacement coûtait 98 puis 108 ms, au
     * niveau d'une capture. À 2 048, il tient. La mesure est reportée dans le
     * commentaire de `OBJET_MEMBRES_MAX`.
     */
    const idsDuCalqueCharge = await page.evaluate(
      (id) => window.__encre.strokes.filter((s) => !s.deleted && s.layerId === id).map((s) => s.id).slice(0, 2048),
      calqueCharge.sortie.id)
    const nomPlafond = await appeler(page, 'objets.nommer', { ids: idsDuCalqueCharge, nom: 'plafond/objet' })
    const tDeplace = Date.now()
    const deplacePlafond = await appeler(page, 'objets.modifier', {
      nom: 'plafond/objet', deplacer: { dx: 1, dy: 1 },
    })
    const msDeplace = Date.now() - tDeplace
    const tSupprime = Date.now()
    const supprPlafond = await appeler(page, 'objets.supprimer', { nom: 'plafond/objet' })
    const msSupprime = Date.now() - tSupprime
    j.cas('T8 · prémisse · l’objet de mesure porte bien 4 096 traits, le plafond exact',
      '2048 membres', `${nomPlafond.sortie?.ids?.length} membres · ok ${nomPlafond.ok}`,
      nomPlafond.ok === true && nomPlafond.sortie.ids.length === 2048)
    j.cas('T8 · M2 · déplacer et supprimer AU PLAFOND restent sous le coût d’une capture',
      'les deux sous 100 ms au mur, comme les autres commandes de T8',
      `deplacer ${msDeplace} ms · supprimer ${msSupprime} ms (2 048 traits, le plafond) · ` +
        `ok ${deplacePlafond.ok}/${supprPlafond.ok} · ${supprPlafond.sortie?.traits} traits effacés`,
      deplacePlafond.ok === true && supprPlafond.ok === true &&
        supprPlafond.sortie.traits === 2048 && msDeplace < 100 && msSupprime < 100)
    j.cas('T8 · contre-preuve · « une commande au plafond coûte autant qu’une capture » doit TOMBER',
      'l’une des deux dépasse 150 ms au mur', `deplacer ${msDeplace} · supprimer ${msSupprime}`,
      msDeplace >= 150 || msSupprime >= 150, { contrePreuve: true })
    j.cas('T8 · prémisse · le calque de charge porte bien plus de 4 096 traits',
      '> 4096 traits sur un seul calque',
      `${charge.poses} posés · ${traitsCharges} vivants sur le calque ${calqueCharge.sortie?.id}`,
      traitsCharges > 4096)
    j.cas('T8 · I3 · supprimer un calque trop chargé REFUSE, en chiffrant et en disant quoi faire',
      'code "budget" · message citant le compte, le plafond 2048, et le panneau',
      `ok ${supprCharge.ok} · code ${supprCharge.erreur?.code} · ${supprCharge.erreur?.message}`,
      supprCharge.ok === false && supprCharge.erreur.code === 'budget' &&
        supprCharge.erreur.message.includes(String(traitsCharges)) &&
        supprCharge.erreur.message.includes('2048') && supprCharge.erreur.message.includes('panneau'))
    j.cas('T8 · garde de prémisse · un calque LÉGER se supprime toujours (la commande n’est pas cassée)',
      'ok true', `ok ${supprLeger.ok} · ${supprLeger.erreur?.message ?? `${supprLeger.sortie?.traits} trait(s)`}`,
      supprLeger.ok === true)
    j.cas('T8 · contre-preuve · « le plafond de suppression ne se déclenche jamais » doit TOMBER',
      'le calque chargé se supprime', `ok ${supprCharge.ok}`,
      supprCharge.ok === true, { contrePreuve: true })


    /* ─────────── T9 — kit de style, texte, lecture du document ─────────── */

    /**
     * BANC 5 (spec §9) — L'ALLER-RETOUR : `document.trait` rend un `d` que
     * `dessin.chemins` rejoue en redonnant le MÊME trait.
     */
    const CADRE_MILLE = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
    const poserUn = (d) => appeler(page, 'dessin.chemins', {
      cadre: CADRE_MILLE,
      chemins: [{ d, brosse: 'pen', taille: 8, couleur: '#1a5f3c' }],
    })
    const sourceT9 = await poserUn('M 120 620 C 320 420 620 820 880 560')
    const relu = await appeler(page, 'document.trait', {
      id: sourceT9.sortie?.ids?.[0] ?? 0, cadre: CADRE_MILLE,
    })
    j.cas('T9 · document.trait rend un chemin SVG et un profil de pression',
      'd commençant par « M » · profil d’au moins 2 points',
      `${relu.ok ? relu.sortie.d.slice(0, 26) : `${relu.erreur?.code} ${relu.erreur?.message}`}` +
        ` · profil ${relu.ok ? relu.sortie.pression?.length : 0}`,
      relu.ok === true && typeof relu.sortie.d === 'string' && relu.sortie.d.startsWith('M') &&
        Array.isArray(relu.sortie.pression) && relu.sortie.pression.length >= 2)
    const rejoue = await poserUn(relu.ok ? relu.sortie.d : 'M 0 0 L 1 1')
    const ecart = relu.ok && rejoue.ok
      ? await mesurerEcart(page, sourceT9.sortie.ids[0], rejoue.sortie.ids[0])
      : Infinity
    j.cas('T9 · banc 5 · l’aller-retour `document.trait` → `dessin.chemins`, BROSSE REDONNÉE, tient à 0,5 unité près',
      'écart maximal ≤ 0,5 unité de cadre (le rejeu redonne `pen`, que la relecture ne restitue pas)',
      `${ecart.toFixed(3)} unité(s)`, ecart <= 0.5)
    /**
     * ⚠️ CE QUE LE BANC 5 NE PROUVE PAS, ET QUI DOIT ÊTRE DIT. Les deux appels
     * codent `pen` : l'aller-retour mesure la GÉOMÉTRIE, jamais la restitution
     * de la brosse — que le document ne garde pas (`StrokeRec.brush` est une
     * géométrie sans nom). Le cas ci-dessous FIGE cette limite : le jour où la
     * brosse deviendra restituable, il tombera, et c'est ce qui rappellera de
     * le reclasser.
     */
    const aideTrait = await appeler(page, 'api.aide', { commande: 'document.trait' })
    const aideTraits = await appeler(page, 'api.aide', { commande: 'document.traits' })
    j.cas('T9 · … et la relecture NE RESTITUE PAS la brosse : les DEUX descriptions préviennent',
      'aucun champ `brosse` dans la sortie · `document.trait` ET `document.traits` disent « redonne-la au rejeu »',
      `brosse ${JSON.stringify(relu.sortie?.brosse)} · trait ` +
        `${aideTrait.sortie?.description?.includes('redonne-la au rejeu')} · traits ` +
        `${aideTraits.sortie?.description?.includes('redonne-la au rejeu')}`,
      relu.ok === true && relu.sortie.brosse === undefined &&
        aideTrait.ok === true && aideTrait.sortie.description.includes('redonne-la au rejeu') &&
        aideTraits.ok === true && aideTraits.sortie.description.includes('redonne-la au rejeu'))

    /**
     * ═══ LA TAILLE RENDUE EST EN UNITÉS DU CADRE DE LECTURE ═══
     *
     * `StrokeRec.brush.size` est en px de DESSIN au `drawZoom` DU TRAIT ; le
     * `taille` que `dessin.chemins` accepte est en unités du cadre de l'APPEL.
     * Les deux ne coïncident que si le trait a été posé ET relu dans le même
     * cadre — le protocole de tous les autres cas d'ici, qui ne pouvaient donc
     * pas voir la différence. On pose dans un cadre DEUX FOIS PLUS LARGE et on
     * relit dans le cadre mille : 20 unités du grand cadre valent 40 du petit.
     */
    const CADRE_LARGE = { type: 'boite', x: 0, y: 0, w: 2000, h: 2000 }
    const traitLarge = await appeler(page, 'dessin.chemins', {
      cadre: CADRE_LARGE,
      chemins: [{ d: 'M 100 100 L 400 100', brosse: 'pen', taille: 20, couleur: '#996633' }],
    })
    const luDansMille = await appeler(page, 'document.trait', {
      id: traitLarge.sortie?.ids?.[0] ?? 0, cadre: CADRE_MILLE,
    })
    const luDansLarge = await appeler(page, 'document.trait', {
      id: traitLarge.sortie?.ids?.[0] ?? 0, cadre: CADRE_LARGE,
    })
    j.cas('T9 · la taille rendue suit le CADRE DE LECTURE, comme la boîte et le `d`',
      '20 unités posées dans un cadre de 2000 → 40 relues dans le cadre mille, 20 dans le sien',
      `dans le cadre mille ${luDansMille.sortie?.taille} · dans son cadre ${luDansLarge.sortie?.taille}`,
      luDansMille.ok === true && Math.abs(luDansMille.sortie.taille - 40) <= 0.4 &&
        luDansLarge.ok === true && Math.abs(luDansLarge.sortie.taille - 20) <= 0.2)
    j.cas('T9 · contre-preuve · « la taille est rendue BRUTE, en px de dessin du trait » doit TOMBER',
      'la même valeur (20) dans les deux cadres',
      `${luDansMille.sortie?.taille} et ${luDansLarge.sortie?.taille}`,
      luDansMille.sortie?.taille === luDansLarge.sortie?.taille, { contrePreuve: true })
    /**
     * LA CONTRE-PREUVE MESURE, elle ne postule pas. Le même instrument, sur le
     * MÊME trait source, contre une copie délibérément décalée de 7 unités :
     * s'il rendait 0 ici, le cas vert au-dessus ne prouverait rien (leçon n°85
     * — une grandeur qui ne sépare pas les cas qu'elle prétend distinguer ne
     * mesure rien).
     */
    const translate = await poserUn('M 127 620 C 327 420 627 820 887 560')
    const ecartTranslate = sourceT9.ok && translate.ok
      ? await mesurerEcart(page, sourceT9.sortie.ids[0], translate.sortie.ids[0])
      : 0
    j.cas('T9 · contre-preuve · « l’instrument ne voit aucun écart sur une source translatée de 7 » doit TOMBER',
      'écart ≤ 0,5 sur un trait pourtant décalé de 7 unités',
      `${ecartTranslate.toFixed(3)} unité(s)`,
      ecartTranslate <= 0.5, { contrePreuve: true })
    j.cas('T9 · garde de prémisse · l’instrument SÉPARE bien les deux cas',
      'écart translaté ≥ 6,5 unités', `${ecartTranslate.toFixed(3)} unité(s)`,
      ecartTranslate >= 6.5)

    const traitAbsent = await appeler(page, 'document.trait', { id: 999999 })
    j.cas('T9 · document.trait REFUSE un id inconnu, en le nommant',
      'code "inconnu"', `${traitAbsent.erreur?.code} · ${traitAbsent.erreur?.message}`,
      traitAbsent.ok === false && traitAbsent.erreur.code === 'inconnu')

    /** `document.traits` : les résumés, filtrés, plafonnés, tronqués. */
    /**
     * ═══ B1 · UN TRAIT DENSE : DÉCIMÉ, REJOUABLE, ET DÉCOUPÉ EN FRAMES ═══
     *
     * Un trait de GESTE n'a aucun plafond de points (un `pointermove` par
     * événement), et Douglas-Peucker est quadratique dans son pire cas — une
     * quasi-droite BRUITÉE, c'est-à-dire un trait de règle tremblé. Mesuré hors
     * navigateur sur le simplificateur du dépôt à tolérance 0,25 : 700 points =
     * 6,78 ms, 50 000 points = 26,6 s. Le trait ci-dessous est fabriqué à ce
     * pire cas exact, au plafond que `dessin.trait` accepte (4 096 points).
     */
    /**
     * ⚠️ LE BRUIT EST CALIBRÉ SUR LE PAS DE DÉCIMATION, sinon le cas ne mesure
     * rien. 4 096 points décimés à 700 donnent un pas de 6 : une alternance de
     * période 2 tomberait toujours du même côté après décimation, et le banc
     * chronométrerait un tracé LISSE en croyant tenir le pire cas (leçon n°85).
     * L'alternance porte donc sur le point DÉCIMÉ (`i / 6`), à ±0,26 unité —
     * juste au-dessus de la tolérance de 0,25, ce qui force Douglas-Peucker à
     * garder chaque point et à dégénérer en `n` niveaux d'un point.
     */
    const pointsDenses = Array.from({ length: 4096 }, (_, i) => (
      [100 + i * 0.2, 500 + (Math.floor(i / 6) % 2 === 0 ? -0.26 : 0.26), 0.5]
    ))
    const dense = await appeler(page, 'dessin.trait', { cadre: CADRE_MILLE, points: pointsDenses, brosse: 'pen', taille: 4, couleur: '#883322' })
    const fileAvantRelecture = await page.evaluate(() => window.encre.etat().file.framesDrainees)
    const relectureDense = await appeler(page, 'document.trait', { id: dense.sortie?.id ?? 0, cadre: CADRE_MILLE })
    j.cas('T9 · B1 · un trait dense est DÉCIMÉ, et la sortie le DIT',
      `decime true · nbPointsOrigine 4096 · nbPoints ≤ 700`,
      `ok ${relectureDense.ok} · decime ${relectureDense.sortie?.decime} · origine ${relectureDense.sortie?.nbPointsOrigine} · rendus ${relectureDense.sortie?.nbPoints}`,
      relectureDense.ok === true && relectureDense.sortie.decime === true &&
        relectureDense.sortie.nbPointsOrigine === 4096 && relectureDense.sortie.nbPoints <= 700)
    j.cas('T9 · B1 · … et son `d` tient sous le plafond que dessin.chemins accepte',
      'd ≤ 20 000 caractères', `${relectureDense.sortie?.d?.length} caractères`,
      relectureDense.ok === true && relectureDense.sortie.d.length <= 20000)
    const rejeuDense = await appeler(page, 'dessin.chemins', {
      cadre: CADRE_MILLE,
      chemins: [{ d: relectureDense.ok ? relectureDense.sortie.d : 'M 0 0', brosse: 'pen', taille: 4, couleur: '#883322' }],
    })
    j.cas('T9 · B1 · la SYMÉTRIE tient sur un trait dense : le `d` relu repasse dans dessin.chemins',
      'ok true', `ok ${rejeuDense.ok} · ${rejeuDense.ok ? `${rejeuDense.sortie.ids.length} trait(s)` : `${rejeuDense.erreur.code} ${rejeuDense.erreur.message.slice(0, 90)}`}`,
      rejeuDense.ok === true && rejeuDense.sortie.ids.length >= 1)
    /**
     * LA DÉCOUPE SE MESURE SOUS CHARGE, et c'est le seul moyen honnête : un
     * appel isolé de 2,4 ms tient dans une frame, découpé ou non. Quatre
     * relectures soumises ENSEMBLE demandent ~9,4 ms de travail au pire, donc
     * plus que le budget de 3 ms d'une frame : si le pas n'était pas repris, la
     * file les ferait toutes dans la même frame.
     */
    const framesAvant = await page.evaluate(() => window.encre.etat().file.framesDrainees)
    await page.evaluate((id) => Promise.all(
      [0, 1, 2, 3].map(() => window.encre.appeler('document.trait',
        { id, cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 } })),
    ), dense.sortie?.id ?? 0)
    const framesApres = await page.evaluate(() => window.encre.etat().file.framesDrainees)
    j.cas('T9 · B1 · quatre relectures denses SOUMISES ENSEMBLE sont reprises sur plusieurs frames',
      'framesDrainees augmente de plus de 1',
      `${framesAvant} → ${framesApres} (delta ${framesApres - framesAvant}) · une relecture seule : ${fileAvantRelecture} avant`,
      framesApres - framesAvant > 1)
    j.cas('T9 · B1 · contre-preuve · « la relecture est atomique, tout tient en une frame » doit TOMBER',
      'framesDrainees augmente d’au plus 1', `delta ${framesApres - framesAvant}`,
      framesApres - framesAvant <= 1, { contrePreuve: true })

    /**
     * ═══ LE PROFIL DE PRESSION SE LIT PAR ABSCISSE CURVILIGNE ═══
     *
     * L'écriture applique le profil sur la LONGUEUR du sous-chemin
     * (`appliquerPression`, src/api/chemin.ts) : la relecture doit lire la même
     * grandeur. Le trait ci-dessous est délibérément SUR-ÉCHANTILLONNÉ sur sa
     * première moitié — 180 points sur 250 unités, puis 20 sur les 250
     * suivantes, ce que produit un geste rapide-puis-lent. « Le point du
     * milieu » y est à 28 % du trajet, pas à 50.
     */
    const ptsIrreguliers = []
    for (let i = 0; i < 180; i++) {
      const x = 100 + (i / 179) * 250
      ptsIrreguliers.push([x, 500, +((x - 100) / 500).toFixed(4)])
    }
    for (let i = 1; i <= 20; i++) {
      const x = 350 + (i / 20) * 250
      ptsIrreguliers.push([x, 500, +((x - 100) / 500).toFixed(4)])
    }
    const irregulier = await appeler(page, 'dessin.trait', {
      cadre: CADRE_MILLE, points: ptsIrreguliers, brosse: 'pen', taille: 4, couleur: '#225577',
    })
    const profilRelu = await appeler(page, 'document.trait', { id: irregulier.sortie?.id ?? 0, cadre: CADRE_MILLE })
    const auMilieu = profilRelu.ok ? profilRelu.sortie.pression?.[2]?.[1] : null
    const ecartProfil = profilRelu.ok
      ? Math.max(...profilRelu.sortie.pression.map(([q, p]) => Math.abs(p - q)))
      : Infinity
    j.cas('T9 · le profil de pression relu suit l’ABSCISSE CURVILIGNE, pas l’index',
      'les 5 abscisses à 0,02 près de la rampe posée',
      `${JSON.stringify(profilRelu.sortie?.pression)} · écart max ${ecartProfil === Infinity ? '—' : ecartProfil.toFixed(4)}`,
      ecartProfil <= 0.02)
    j.cas('T9 · contre-preuve · « le profil est pris au POINT du milieu » doit TOMBER',
      'pression ≈ 0,28 au milieu (l’index médian d’un tracé sur-échantillonné)',
      `p(0,5) = ${auMilieu}`,
      typeof auMilieu === 'number' && auMilieu < 0.35, { contrePreuve: true })

    /**
     * ═══ LES NOMS DE PRESETS SONT DES CLEFS, PAS DES PROPRIÉTÉS ═══
     *
     * Les noms viennent du modèle. Sur une table à prototype, `__proto__` ne
     * s'écrit pas (il remplace le prototype) et `toString` se lit déjà : un
     * preset qu'on croit défini n'existe pas, un preset jamais défini s'oublie
     * indéfiniment, et `style: "constructor"` rend le mauvais message.
     */
    const protoDefini = await appeler(page, 'style.definir', { nom: '__proto__', brosse: 'plume', taille: 3, couleur: '#123456' })
    /**
     * ⚠️ LA PREUVE EST L'USAGE, PAS LA LISTE. Lire la table rendue ne prouverait
     * rien ici : `__proto__` ne survit pas à la sérialisation d'un OBJET entre
     * la page et le banc, et le cas mesurerait le transport au lieu du code
     * (leçon n°85). Un chemin qui CITE le preset, lui, prend vraiment sa brosse.
     */
    const parProto = await appeler(page, 'dessin.chemins', {
      cadre: CADRE_MILLE, chemins: [{ d: 'M 200 950 L 800 950', style: '__proto__' }],
    })
    const profilProto = parProto.ok
      ? await page.evaluate((id) => {
        const t = window.__encre.strokes[id]
        return { size: t.brush.size, couleur: t.color }
      }, parProto.sortie.ids[0])
      : null
    j.cas('T9 · un preset nommé « __proto__ » est une CLEF ordinaire, et il POSE l’encre qu’il décrit',
      'listé par style.definir · un chemin qui le cite prend plume 3 #123456',
      `ok ${protoDefini.ok} · listé ${JSON.stringify(protoDefini.sortie?.presets)} · ` +
        `${profilProto === null ? `refus ${parProto.erreur?.message}` : `size ${profilProto.size} · ${profilProto.couleur}`}`,
      protoDefini.ok === true && protoDefini.sortie.presets.includes('__proto__') &&
        profilProto !== null && profilProto.size === 3 && profilProto.couleur.toLowerCase() === '#123456')
    j.cas('T9 · contre-preuve · « __proto__ remplace le prototype au lieu d’être une clef » doit TOMBER',
      'un chemin qui cite « __proto__ » est refusé',
      `ok ${parProto.ok} · ${parProto.erreur?.message ?? ''}`,
      parProto.ok === false, { contrePreuve: true })
    const oubliToString = await appeler(page, 'style.oublier', { nom: 'toString' })
    j.cas('T9 · … et un nom HÉRITÉ du prototype n’est pas un preset : « toString » se refuse',
      'code "inconnu"', `${oubliToString.erreur?.code} · ${oubliToString.erreur?.message}`,
      oubliToString.ok === false && oubliToString.erreur.code === 'inconnu')
    j.cas('T9 · contre-preuve · « toString est un preset qu’on peut oublier » doit TOMBER',
      'style.oublier { nom: "toString" } réussit', `ok ${oubliToString.ok}`,
      oubliToString.ok === true, { contrePreuve: true })
    const styleHerite = await appeler(page, 'dessin.chemins', {
      cadre: CADRE_MILLE, chemins: [{ d: 'M 0 0 L 10 10', style: 'constructor' }],
    })
    j.cas('T9 · … et `style: "constructor"` rend le refus de preset, jamais une fonction héritée',
      'code "inconnu" · message de preset', `${styleHerite.erreur?.code} · ${styleHerite.erreur?.message}`,
      styleHerite.ok === false && styleHerite.erreur.code === 'inconnu' &&
        styleHerite.erreur.message.includes('constructor'))
    await appeler(page, 'style.oublier', { nom: '__proto__' })

    /**
     * ═══ UNE TAPE SE LIT, ET SON `d` S'ANNONCE COMME NON REJOUABLE ═══
     *
     * `dessin.chemins` exige deux points distincts par sous-chemin. Un trait
     * d'un seul point — une tape — rend donc un `d` que la commande d'écriture
     * refuse : le drapeau `degenere` est ce qui évite au modèle de se cogner à
     * un refus qu'il ne pouvait pas prévoir sur un trait pourtant bien lu.
     */
    const tape = await appeler(page, 'dessin.trait', {
      cadre: CADRE_MILLE, points: [[420, 480, 0.5]], brosse: 'pen', taille: 6, couleur: '#557799',
    })
    const tapeRelue = await appeler(page, 'document.trait', { id: tape.sortie?.id ?? 0, cadre: CADRE_MILLE })
    const rejeuTape = await appeler(page, 'dessin.chemins', {
      cadre: CADRE_MILLE,
      chemins: [{ d: tapeRelue.ok ? tapeRelue.sortie.d : 'M 0 0 L 1 1', brosse: 'pen', taille: 6, couleur: '#557799' }],
    })
    j.cas('T9 · une tape se lit, et sa sortie ANNONCE que son `d` ne se rejoue pas',
      'degenere true · le trait reste décrit (couleur, taille, boîte)',
      `ok ${tapeRelue.ok} · degenere ${tapeRelue.sortie?.degenere} · d « ${tapeRelue.sortie?.d} » · ` +
        `${tapeRelue.sortie?.couleur} taille ${tapeRelue.sortie?.taille}`,
      tapeRelue.ok === true && tapeRelue.sortie.degenere === true &&
        tapeRelue.sortie.couleur.toLowerCase() === '#557799' && tapeRelue.sortie.boite !== null)
    j.cas('T9 · … et le drapeau dit VRAI : ce `d`-là est bien refusé par dessin.chemins',
      'ok false sur le rejeu', `ok ${rejeuTape.ok} · ${rejeuTape.erreur?.message ?? ''}`,
      rejeuTape.ok === false)
    j.cas('T9 · contre-preuve · « degenere est posé sur tous les traits » doit TOMBER',
      'le trait dense, lui, est marqué dégénéré',
      `dense degenere ${relectureDense.sortie?.degenere}`,
      relectureDense.sortie?.degenere === true, { contrePreuve: true })

    const listeTraits = await appeler(page, 'document.traits', { cadre: CADRE_MILLE, max: 2 })
    j.cas('T9 · document.traits plafonne à `max` et le DIT',
      '2 résumés · tronque true',
      `${listeTraits.sortie?.traits?.length} résumé(s) · tronque ${listeTraits.sortie?.tronque}`,
      listeTraits.ok === true && listeTraits.sortie.traits.length === 2 &&
        listeTraits.sortie.tronque === true)
    const unResume = listeTraits.sortie?.traits?.[0]
    j.cas('T9 · un résumé porte id, calque, couleur, boîte en unités de cadre et nb de points',
      'les cinq champs présents',
      JSON.stringify(unResume ?? null).slice(0, 150),
      unResume !== undefined && typeof unResume.id === 'number' &&
        typeof unResume.calqueId === 'number' && typeof unResume.couleur === 'string' &&
        unResume.boite !== null && typeof unResume.nbPoints === 'number')

    /** `document.infos` : tout le contexte du canevas en UN appel. */
    const infos = await appeler(page, 'document.infos')
    j.cas('T9 · document.infos rend version, nbTraits, calques, repères, objets, kit et prompt',
      'versionApi "1" · nbTraits > 0 · calques ≥ 1 · kit présent',
      `v${infos.sortie?.versionApi} · ${infos.sortie?.nbTraits} traits · ` +
        `${infos.sortie?.calques?.length} calque(s) · kit ${infos.sortie?.kit !== undefined}`,
      infos.ok === true && infos.sortie.versionApi === '1' && infos.sortie.nbTraits > 0 &&
        infos.sortie.calques.length >= 1 && infos.sortie.kit !== undefined &&
        typeof infos.sortie.promptCanevas === 'string')

    const selection = await appeler(page, 'document.selection')
    j.cas('T9 · document.selection rend la liste des ids sélectionnés',
      'un tableau', JSON.stringify(selection.sortie?.ids ?? null),
      selection.ok === true && Array.isArray(selection.sortie.ids))

    /**
     * BANC 8, PREMIÈRE MOITIÉ — le preset se définit et s'utilise. Sa
     * PERSISTANCE se prouve dans le second `jouer` : cet onglet-ci tourne sous
     * `?seed=1`, qui coupe la persistance, et un cas de survie posé ici
     * mesurerait la mémoire de la session sans rien prouver du disque.
     */
    await appeler(page, 'style.definir', {
      nom: 'trait-fin', brosse: 'plume', taille: 2, couleur: '#101014', opacite: 1,
    })
    const parPreset = await appeler(page, 'dessin.chemins', {
      cadre: CADRE_MILLE,
      chemins: [{ d: 'M 150 900 L 850 900', style: 'trait-fin' }],
    })
    const profilPose = parPreset.ok
      ? await page.evaluate((id) => {
        const s = window.__encre.strokes[id]
        return { size: s.brush.size, couleur: s.color, alpha: s.alpha }
      }, parPreset.sortie.ids[0])
      : null
    j.cas('T9 · style · un chemin qui cite un preset prend sa brosse, sa taille et sa couleur',
      'size 2 · #101014 · alpha 1',
      profilPose === null ? `refus ${parPreset.erreur?.message}`
        : `size ${profilPose.size} · ${profilPose.couleur} · alpha ${profilPose.alpha}`,
      profilPose !== null && profilPose.size === 2 &&
        profilPose.couleur.toLowerCase() === '#101014' && profilPose.alpha === 1)
    const presetInconnu = await appeler(page, 'dessin.chemins', {
      cadre: CADRE_MILLE, chemins: [{ d: 'M 0 0 L 10 10', style: 'nexistepas' }],
    })
    j.cas('T9 · style · un preset inconnu est refusé et la liste des connus est donnée',
      'code "inconnu" · message contenant "trait-fin"',
      `${presetInconnu.erreur?.code} · ${presetInconnu.erreur?.message}`,
      presetInconnu.ok === false && presetInconnu.erreur.code === 'inconnu' &&
        presetInconnu.erreur.message.includes('trait-fin'))
    const oubliInconnu = await appeler(page, 'style.oublier', { nom: 'jamais-defini' })
    j.cas('T9 · style.oublier REFUSE un preset qui n’existe pas, en le NOMMANT',
      'code "inconnu" · message citant « jamais-defini », jamais « commande inconnue »',
      `${oubliInconnu.erreur?.code} · ${oubliInconnu.erreur?.message}`,
      oubliInconnu.ok === false && oubliInconnu.erreur.code === 'inconnu' &&
        oubliInconnu.erreur.message.includes('jamais-defini') &&
        !oubliInconnu.erreur.message.includes('commande inconnue'))

    /* ───── T10 — rythme vivant, instrument de mesure, fichiers (bancs 9 et 10) ── */

    /**
     * BANC 9 — LE RYTHME VIVANT.
     *
     * Un chemin de 1 000 unités de cadre à 1 500 u/s dure ≈ 0,67 s. Ce que le
     * cas prouve n'est pas la durée pour elle-même : c'est que la commande
     * ATTEND, donc qu'elle n'a pas posé son trait d'un bloc. La seconde moitié
     * de la preuve est le COMPTEUR du ruban — sans lui, un faux vivant qui
     * poserait le trait puis dormirait 670 ms passerait le premier cas.
     */
    await appeler(page, 'session.rythme', { rythme: 'vivant', vitesse: 1500 })
    const vifAvant = await page.evaluate(() => window.encre.etat().file)
    const t0Vif = Date.now()
    const vif = await appeler(page, 'dessin.chemins', {
      // Cadre de VUE : le rythme vivant exige que le cadre soit à l'écran, et
      // qu'il soit dans le nœud de la caméra — sinon il n'y a rien à regarder.
      cadre: { type: 'vue' },
      // 2 000 unités EXACTEMENT (600 + 400 + 600 + 400), comme la spec § 9 le
      // demande : à 1 500 u/s, cela fait 1,33 s. Un rectangle plutôt qu'un
      // aller-retour, pour que la BOÎTE rendue soit une grandeur à part.
      chemins: [{
        d: 'M 100 100 L 700 100 L 700 500 L 100 500 L 100 100',
        brosse: 'pen', taille: 6, couleur: '#8a2be2',
      }],
    })
    const dureeVif = Date.now() - t0Vif
    const vifApres = await page.evaluate(() => window.encre.etat().file)
    j.cas('T10 · banc 9 · un chemin de 2 000 unités posé au rythme vivant prend ≈ 1,33 s',
      '1333 ms ± 20 % (soit 1067-1600 ms)', `${dureeVif} ms · ok ${vif.ok} · ${vif.erreur?.message ?? ''}`,
      vif.ok === true && dureeVif >= 1067 && dureeVif <= 1600)
    j.cas('T10 · banc 9 · le RUBAN PROVISOIRE est bien passé par là (le même pipeline que la main)',
      'vifPoints ≥ 20 · vifTraits +1',
      `vifPoints +${vifApres.vifPoints - vifAvant.vifPoints} · vifTraits +${vifApres.vifTraits - vifAvant.vifTraits}`,
      vifApres.vifPoints - vifAvant.vifPoints >= 20 && vifApres.vifTraits - vifAvant.vifTraits === 1)
    j.cas('T10 · banc 9 · le trait vif est un trait ORDINAIRE du document, avec sa boîte',
      'un id rendu · boîte de ~600 × 400 unités',
      `ids ${JSON.stringify(vif.sortie?.ids)} · boite ${JSON.stringify(vif.sortie?.boite)} · rythme ${vif.sortie?.rythme}`,
      vif.ok === true && vif.sortie.ids.length === 1 && vif.sortie.rythme === 'vivant' &&
        vif.sortie.boite !== null && Math.abs(vif.sortie.boite.w - 600) < 30 &&
        Math.abs(vif.sortie.boite.h - 400) < 30)
    j.cas('T10 · contre-preuve · « le vivant est instantané » doit TOMBER',
      'durée < 100 ms', `${dureeVif} ms`, dureeVif < 100, { contrePreuve: true })

    /**
     * LES DEUX REFUS DU VIVANT, chacun avec sa PRÉMISSE mesurée — sans elles,
     * un cadre qui se trouverait par hasard dans le nœud de la caméra rendrait
     * le cas vert pour la mauvaise raison.
     */
    const camNd = await page.evaluate(() => window.__encre.camera.node)
    // Le nœud AUTRE : la racine si la caméra n'y est pas, sinon celui du
    // repère profond posé en T7.
    const ndAutre = camNd === 0 ? (rep.sortie?.nd ?? 0) : 0
    j.cas('T10 · prémisse · le cadre du refus vit bien dans un AUTRE nœud que la caméra',
      'nœud du cadre ≠ nœud de la caméra',
      `caméra ${camNd} · cadre ${ndAutre}`, ndAutre !== camNd)
    const vifAutreNoeud = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', nd: ndAutre, x: 0, y: 0, w: 1000, h: 1000 },
      chemins: [{ d: 'M 100 200 L 900 200', brosse: 'pen', taille: 6, couleur: '#8a2be2' }],
    })
    j.cas('T10 · le rythme vivant retombe sur « instant » hors du nœud de la caméra, et le DIT',
      'ok true · rythme "instant" · raison citant les deux nœuds',
      `ok ${vifAutreNoeud.ok} · rythme ${vifAutreNoeud.sortie?.rythme} · ${vifAutreNoeud.sortie?.raison ?? vifAutreNoeud.erreur?.message}`,
      vifAutreNoeud.ok === true && vifAutreNoeud.sortie.rythme === 'instant' &&
        typeof vifAutreNoeud.sortie.raison === 'string' &&
        vifAutreNoeud.sortie.raison.includes('nœud'))
    j.cas('T10 · contre-preuve · « un cadre d’un autre nœud se dessine quand même au rythme vivant » doit TOMBER',
      'rythme "vivant" sur le cadre d’un autre nœud', `${vifAutreNoeud.sortie?.rythme}`,
      vifAutreNoeud.sortie?.rythme === 'vivant', { contrePreuve: true })

    /** LE SECOND REFUS : le bon nœud, mais très loin de ce qu'on regarde. */
    const t0Loin = Date.now()
    const vifHorsVue = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', nd: camNd, x: 1e7, y: 1e7, w: 100000, h: 100000 },
      chemins: [{ d: 'M 100 200 L 900 200', brosse: 'pen', taille: 6, couleur: '#8a2be2' }],
    })
    const dureeLoin = Date.now() - t0Loin
    j.cas('T10 · … et il retombe aussi sur « instant » quand le cadre est HORS DE LA VUE',
      'ok true · rythme "instant" · pose immédiate (< 200 ms)',
      `ok ${vifHorsVue.ok} · rythme ${vifHorsVue.sortie?.rythme} · ${dureeLoin} ms · ${vifHorsVue.sortie?.raison ?? vifHorsVue.erreur?.message}`,
      vifHorsVue.ok === true && vifHorsVue.sortie.rythme === 'instant' &&
        typeof vifHorsVue.sortie.raison === 'string' && dureeLoin < 200)
    j.cas('T10 · contre-preuve · « le vivant s’applique à un cadre hors champ » doit TOMBER',
      'rythme "vivant" hors de la vue', `${vifHorsVue.sortie?.rythme}`,
      vifHorsVue.sortie?.rythme === 'vivant', { contrePreuve: true })
    await appeler(page, 'session.rythme', { rythme: 'instant' })

    /**
     * ═══ LA MAIN GAGNE — LE SEUL CAS QUI COMPTE VRAIMENT ═══
     *
     * Un trait vif tient le ruban PROVISOIRE, celui de la main. Reda pose sa
     * pointe pendant ce temps : le `pointerdown` remplace `livePoints` par un
     * tableau neuf, et le pilote doit s'en apercevoir AU LIEU DE CONTINUER À
     * POUSSER SES POINTS DEDANS. C'est la règle n°1 du projet prise à
     * l'endroit exact où cette tranche pouvait la casser.
     *
     * Ce que le cas mesure : la commande vivante rend `annule`, et le trait de
     * la main existe — donc il n'a été ni volé, ni tronqué, ni mélangé.
     */
    await choisirOutil(page, 'pinceau')
    await appeler(page, 'session.rythme', { rythme: 'vivant', vitesse: 200 })
    const traitsAvantReprise = await page.evaluate(() => window.__encre.strokes.length)
    const vifInterrompu = page.evaluate(() => window.encre.appeler('dessin.chemins', {
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 60 300 L 940 300', brosse: 'pen', taille: 8, couleur: '#c0392b' }],
    }))
    await frame(page, 20) // le ruban vif court depuis ~300 ms
    await geste(cdp, segment(200, 640, 520, 690, 20))
    const refusVif = await vifInterrompu
    await frame(page, 6)
    const traitsApresReprise = await page.evaluate(() => window.__encre.strokes.length)
    j.cas('T10 · une POINTE POSÉE pendant un trait vif reprend le ruban, et la commande le DIT',
      'ok false · code "annule" · message citant l’interruption',
      `ok ${refusVif.ok} · code ${refusVif.erreur?.code} · ${refusVif.erreur?.message}`,
      refusVif.ok === false && refusVif.erreur.code === 'annule')
    j.cas('T10 · … et le trait de la MAIN est bien posé, entier, à sa place',
      'au moins un trait de plus au document',
      `${traitsAvantReprise} → ${traitsApresReprise}`,
      traitsApresReprise > traitsAvantReprise)
    j.cas('T10 · contre-preuve · « le pilote continue de pousser dans le ruban de la main » doit TOMBER',
      'la commande vivante rend ok true malgré la pointe posée', `ok ${refusVif.ok}`,
      refusVif.ok === true, { contrePreuve: true })

    /**
     * ═══ … ET UN GESTE QUI NE DESSINE PAS L'ARRÊTE AUSSI ═══
     *
     * Le LASSO ne touche pas au ruban provisoire : la comparaison de référence
     * du pilote ne l'aurait donc PAS vu, et la façade aurait continué de
     * pousser ses points — donc de faire retessellier le ruban à chaque frame
     * — pendant que Reda trace sa sélection. C'est précisément le travail de
     * rendu pendant le geste que la règle 3 de la file existe pour empêcher.
     */
    await choisirOutil(page, 'lasso')
    await appeler(page, 'session.rythme', { rythme: 'vivant', vitesse: 200 })
    const vifSousLasso = page.evaluate(() => window.encre.appeler('dessin.chemins', {
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 60 340 L 940 340', brosse: 'pen', taille: 8, couleur: '#8e44ad' }],
    }))
    await frame(page, 20)
    await geste(cdp, segment(250, 700, 450, 740, 16))
    const refusLasso = await vifSousLasso
    await frame(page, 4)
    j.cas('T10 · un LASSO tracé pendant un trait vif l’abandonne aussi, et le DIT',
      'ok false · code "annule"',
      `ok ${refusLasso.ok} · code ${refusLasso.erreur?.code} · ${refusLasso.erreur?.message}`,
      refusLasso.ok === false && refusLasso.erreur.code === 'annule')
    j.cas('T10 · contre-preuve · « seul un posé de BROSSE arrête le trait vif » doit TOMBER',
      'la commande vivante survit au lasso', `ok ${refusLasso.ok}`,
      refusLasso.ok === true, { contrePreuve: true })
    await choisirOutil(page, 'pinceau')

    /**
     * ═══ « COUPER » REFERME LE RUBAN VIF ═══
     *
     * Le badge est la SORTIE du pilotage (règle UX de Reda). Vider la file en
     * laissant un trait vif ouvert laisserait `drawing` levé pour la session :
     * plus aucun geste ne pourrait commencer, et rien ne le dirait.
     *
     * La preuve n'est pas un drapeau interne, c'est un COMPORTEMENT : après
     * « Couper », un nouveau trait vif doit pouvoir démarrer. S'il restait un
     * ruban ouvert, `vifDebut` refuserait et la commande rendrait « verrou ».
     */
    const vifCoupe = page.evaluate(() => window.encre.appeler('dessin.chemins', {
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 60 380 L 940 380', brosse: 'pen', taille: 8, couleur: '#16a085' }],
    }))
    await frame(page, 15)
    await page.evaluate(() => document.getElementById('pilotage-couper').click())
    await frame(page, 6)
    const coupeVive = await vifCoupe
    const apresCoupure = await page.evaluate(() => ({
      enAttente: window.encre.etat().file.enAttente,
      badge: document.getElementById('pilotage').hidden,
    }))
    await appeler(page, 'session.rythme', { rythme: 'vivant', vitesse: 4000 })
    const vifApresCoupure = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 200 420 L 400 420', brosse: 'pen', taille: 6, couleur: '#16a085' }],
    })
    j.cas('T10 · « Couper » pendant un trait vif rend un refus « annule » chiffré, et vide la file',
      'code "annule" · detail.poses · file vide · badge éteint',
      `code ${coupeVive.erreur?.code} · poses ${coupeVive.erreur?.detail?.poses} · ` +
        `file ${apresCoupure.enAttente} · badge caché ${apresCoupure.badge}`,
      coupeVive.ok === false && coupeVive.erreur.code === 'annule' &&
        typeof coupeVive.erreur.detail?.poses === 'number' &&
        apresCoupure.enAttente === 0 && apresCoupure.badge === true)
    j.cas('T10 · … et le ruban est bien REFERMÉ : un trait vif redémarre juste après',
      'ok true · rythme "vivant"',
      `ok ${vifApresCoupure.ok} · rythme ${vifApresCoupure.sortie?.rythme} · ${vifApresCoupure.erreur?.message ?? ''}`,
      vifApresCoupure.ok === true && vifApresCoupure.sortie.rythme === 'vivant')
    j.cas('T10 · contre-preuve · « Couper laisse un ruban vif ouvert pour la session » doit TOMBER',
      'le trait vif suivant est refusé', `ok ${vifApresCoupure.ok} · ${vifApresCoupure.erreur?.code}`,
      vifApresCoupure.ok === false, { contrePreuve: true })
    await appeler(page, 'session.rythme', { rythme: 'instant' })

    /**
     * ═══ LE SURVOL N'ÉCRIT PAS DANS LE RUBAN VIF ═══
     * (revue T10, critical 1 — le défaut le plus atteignable de la tranche)
     *
     * Les trois filtres de propriété de `main.ts` ont la forme « refuse si le
     * pointeur diffère du porteur, ET qu'il y a un porteur ». Tant que le vif
     * ne se déclarait pas porteur, un simple `pointermove` SANS BOUTON — une
     * souris posée sur le canevas, un stylet en survol — traversait et
     * poussait un point à la position du curseur dans le ruban de l'API.
     *
     * La preuve est la BOÎTE du trait, pas un compteur : un pic vers le curseur
     * la fait grandir en hauteur. On trace donc une ligne HORIZONTALE et on
     * promène le curseur 400 px plus bas.
     */
    await appeler(page, 'session.rythme', { rythme: 'vivant', vitesse: 200 })
    const vifSurvole = page.evaluate(() => window.encre.appeler('dessin.chemins', {
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 100 200 L 900 200', brosse: 'pen', taille: 6, couleur: '#e67e22' }],
    }))
    await frame(page, 12)
    for (const x of [300, 400, 500, 600, 700]) {
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved', x, y: 700, button: 'none', buttons: 0, pointerType: 'pen', force: 0,
      })
      await frame(page, 3)
    }
    const survole = await vifSurvole
    await frame(page, 4)
    // Le trait horizontal fait 800 unités de large ; sa hauteur ne doit être
    // que son épaisseur. Un pic vers y = 700 px écran vaudrait ~390 unités.
    const hSurvol = survole.sortie?.boite?.h ?? -1
    j.cas('T10 · revue · un SURVOL de souris pendant un trait vif n’écrit rien dans le ruban',
      'ok true · boîte haute d’au plus 30 unités (l’épaisseur du trait)',
      `ok ${survole.ok} · boite ${JSON.stringify(survole.sortie?.boite)} · ${survole.erreur?.message ?? ''}`,
      survole.ok === true && hSurvol >= 0 && hSurvol < 30)
    j.cas('T10 · contre-preuve · « le survol ajoute un pic vers le curseur » doit TOMBER',
      'boîte haute de plus de 100 unités', `h ${hSurvol}`,
      hSurvol > 100, { contrePreuve: true })

    /**
     * ═══ UN REDIMENSIONNEMENT DE FENÊTRE ARRÊTE LE TRAIT VIF ═══
     * (revue T10, important 2)
     *
     * La projection ajoute `viewW / 2` et `viewH / 2` : changer la taille de la
     * fenêtre décale TOUS les points suivants, donc une marche PLUS un décalage
     * global, sous un `ok: true`. Le viewport est figé au départ du trait au
     * même titre que la pose.
     */
    const traitsAvantResize = await page.evaluate(() => window.__encre.strokes.length)
    const vifResize = page.evaluate(() => window.encre.appeler('dessin.chemins', {
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 100 250 L 900 250', brosse: 'pen', taille: 6, couleur: '#e67e22' }],
    }))
    await frame(page, 12)
    await page.setViewportSize({ width: 1100, height: 700 })
    await frame(page, 8)
    const refusResize = await vifResize
    const traitsApresResize = await page.evaluate(() => window.__encre.strokes.length)
    await page.setViewportSize({ width: 1280, height: 800 })
    await frame(page, 8)
    j.cas('T10 · revue · un REDIMENSIONNEMENT pendant un trait vif le refuse, en nommant la caméra',
      'ok false · code "annule" · aucun trait décalé au document',
      `ok ${refusResize.ok} · code ${refusResize.erreur?.code} · ` +
        `document ${traitsAvantResize} → ${traitsApresResize}`,
      refusResize.ok === false && refusResize.erreur.code === 'annule' &&
        traitsApresResize === traitsAvantResize)
    j.cas('T10 · contre-preuve · « le trait vif survit à un redimensionnement » doit TOMBER',
      'ok true malgré le resize', `ok ${refusResize.ok}`,
      refusResize.ok === true, { contrePreuve: true })
    await appeler(page, 'session.rythme', { rythme: 'instant' })

    /**
     * ═══ CE QU'UNE PERTE DE FOCUS LAISSE AU DOCUMENT ═══
     * (garde T10, mineur 6)
     *
     * `window.blur` passe par `abortGestures()`, qui **FINALISE** le trait au
     * lieu de le jeter : l'encre à moitié dessinée reste au document. Elle doit
     * donc être NOMMÉE dans le refus — sinon l'appelant a un trait qu'il ne
     * peut pas désigner, c'est-à-dire l'état sans sortie que la règle UX
     * interdit. C'est le seul chemin d'interruption où l'encre survit.
     */
    await appeler(page, 'session.rythme', { rythme: 'vivant', vitesse: 150 })
    const traitsAvantBlur = await page.evaluate(() => window.__encre.strokes.length)
    const vifBlur = page.evaluate(() => window.encre.appeler('dessin.chemins', {
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 60 180 L 940 180', brosse: 'pen', taille: 6, couleur: '#7f8c8d' }],
    }))
    await frame(page, 20)
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await frame(page, 8)
    const refusBlur = await vifBlur
    const traitsApresBlur = await page.evaluate(() => window.__encre.strokes.length)
    j.cas('T10 · une PERTE DE FOCUS finalise le demi-trait vif — et le refus le NOMME',
      'code "annule" · detail.ids listant le trait resté au document',
      `code ${refusBlur.erreur?.code} · ids ${JSON.stringify(refusBlur.erreur?.detail?.ids)} · ` +
        `document ${traitsAvantBlur} → ${traitsApresBlur}`,
      refusBlur.ok === false && refusBlur.erreur.code === 'annule' &&
        Array.isArray(refusBlur.erreur.detail?.ids) &&
        refusBlur.erreur.detail.ids.length === traitsApresBlur - traitsAvantBlur &&
        traitsApresBlur > traitsAvantBlur)
    j.cas('T10 · contre-preuve · « le demi-trait laissé par un blur n’est nommé nulle part » doit TOMBER',
      'detail.ids vide alors que le document a grossi',
      `${refusBlur.erreur?.detail?.ids?.length ?? 'absent'} id(s) pour ${traitsApresBlur - traitsAvantBlur} trait(s)`,
      (refusBlur.erreur?.detail?.ids?.length ?? 0) === 0 && traitsApresBlur > traitsAvantBlur,
      { contrePreuve: true })

    /**
     * ═══ LA FILE NE DOIT PAS DRAINER LA COMMANDE SUIVANTE SUR LA FRAME DU POSÉ ═══
     * (garde T10, bloquant 1)
     *
     * Une entrée VIVANTE est en tête, une commande ORDINAIRE derrière. Reda
     * pose sa pointe : le pilote lève `annule`, la file retire l'entrée — et
     * si la garde de geste n'était lue qu'AVANT la boucle, la tête suivante
     * (soixante-quatre `addStroke` et leur tessellation) tomberait sur la
     * PREMIÈRE frame du geste. La pointe reste POSÉE tout du long : ce que le
     * cas mesure, c'est qu'aucun trait n'entre au document pendant ce temps.
     */
    await appeler(page, 'session.rythme', { rythme: 'vivant', vitesse: 150 })
    const traitsAvantGarde = await page.evaluate(() => window.__encre.strokes.length)
    const paireGarde = page.evaluate(() => {
      const vivante = window.encre.appeler('dessin.chemins', {
        cadre: { type: 'vue' },
        chemins: [{ d: 'M 60 260 L 940 260', brosse: 'pen', taille: 6, couleur: '#d35400' }],
      })
      const ordinaire = window.encre.appeler('dessin.chemins', {
        cadre: { type: 'boite', x: 0, y: 0, w: 4000, h: 4000 },
        chemins: Array.from({ length: 64 }, (_, i) => ({
          d: `M ${100 + i * 10} 3200 L ${140 + i * 10} 3260`,
          brosse: 'pen', taille: 4, couleur: '#d35400',
        })),
      })
      return Promise.all([vivante, ordinaire])
    })
    await frame(page, 20) // le ruban vif court
    await geste(cdp, segment(300, 560, 340, 600, 8), { sansRelache: true })
    await frame(page, 8)
    const traitsPendantPose = await page.evaluate(() => window.__encre.strokes.length)
    await relacher(cdp, 340, 600)
    await frame(page, 30)
    const [vivanteGarde, ordinaireGarde] = await paireGarde
    await frame(page, 20)
    const traitsApresGarde = await page.evaluate(() => window.__encre.strokes.length)
    j.cas('T10 · garde · POINTE POSÉE : la commande SUIVANTE ne draine pas non plus, même frame',
      'aucun trait de plus au document tant que la pointe est posée',
      `${traitsAvantGarde} → ${traitsPendantPose} pendant la pose · vivante ${vivanteGarde.erreur?.code}`,
      traitsPendantPose === traitsAvantGarde &&
        vivanteGarde.ok === false && vivanteGarde.erreur.code === 'annule')
    j.cas('T10 · garde · … et la commande ordinaire pose bien ses 64 chemins UNE FOIS la pointe levée',
      'ok true · 64 ids',
      `ok ${ordinaireGarde.ok} · ${ordinaireGarde.sortie?.ids?.length} ids · document ${traitsApresGarde}`,
      ordinaireGarde.ok === true && ordinaireGarde.sortie.ids.length === 64 &&
        traitsApresGarde > traitsPendantPose)
    j.cas('T10 · contre-preuve · « la file draine la tête suivante sur la frame du posé » doit TOMBER',
      'des traits entrent au document pendant que la pointe est posée',
      `${traitsAvantGarde} → ${traitsPendantPose}`,
      traitsPendantPose > traitsAvantGarde, { contrePreuve: true })

    /**
     * ═══ LA CAMÉRA NE DOIT PAS BOUGER SOUS UN TRAIT VIF ═══
     * (garde T10, bloquant 2)
     *
     * `livePoints` est en px ÉCRAN et la fin de trait convertit avec la caméra
     * de LA FIN : un zoom au milieu du trait mettrait une MARCHE dans l'encre,
     * sous un `ok: true`. Le trait entamé est ABANDONNÉ — c'est pourquoi le
     * document ne bouge pas d'un trait.
     */
    const traitsAvantZoom = await page.evaluate(() => window.__encre.strokes.length)
    const vifZoome = page.evaluate(() => window.encre.appeler('dessin.chemins', {
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 60 220 L 940 220', brosse: 'pen', taille: 6, couleur: '#2980b9' }],
    }))
    await frame(page, 20)
    await page.evaluate(() => {
      const c = window.__encre.camera
      c.zoomAtDirect(c.viewW / 2, c.viewH / 2, 1.5)
    })
    await frame(page, 8)
    const refusZoom = await vifZoome
    const traitsApresZoom = await page.evaluate(() => window.__encre.strokes.length)
    await page.evaluate(() => {
      const c = window.__encre.camera
      c.zoomAtDirect(c.viewW / 2, c.viewH / 2, 1 / 1.5)
    })
    await frame(page, 6)
    j.cas('T10 · garde · un ZOOM pendant un trait vif le refuse, en nommant la caméra',
      'ok false · code "annule" · message citant la caméra',
      `ok ${refusZoom.ok} · code ${refusZoom.erreur?.code} · ${refusZoom.erreur?.message}`,
      refusZoom.ok === false && refusZoom.erreur.code === 'annule' &&
        refusZoom.erreur.message.includes('caméra'))
    j.cas('T10 · garde · … et AUCUN trait à marche n’entre au document',
      'document inchangé', `${traitsAvantZoom} → ${traitsApresZoom}`,
      traitsApresZoom === traitsAvantZoom)
    j.cas('T10 · contre-preuve · « le trait vif survit à un zoom et pose son encre » doit TOMBER',
      'ok true malgré le zoom', `ok ${refusZoom.ok} · document ${traitsAvantZoom} → ${traitsApresZoom}`,
      refusZoom.ok === true || traitsApresZoom > traitsAvantZoom, { contrePreuve: true })

    /**
     * ═══ ET UNE CAMÉRA QUI GLISSE ENCORE NE DÉMARRE PAS DE VIVANT ═══
     *
     * L'inertie qui suit un pan dure ~320 ms de constante de temps : démarrer
     * là-dedans ferait échouer le premier pas à coup sûr, avec un `annule` que
     * l'appelant n'a rien fait pour mériter. On retombe donc sur `instant` — la
     * commande POSE — et on le DIT. La glisse est posée directement pour que le
     * cas ne dépende pas d'un timing de geste.
     */
    const vifPendantGlisse = await page.evaluate(() => {
      window.__encre.camera.gvx = 2
      return window.encre.appeler('dessin.chemins', {
        cadre: { type: 'vue' },
        chemins: [{ d: 'M 200 200 L 400 200', brosse: 'pen', taille: 6, couleur: '#2980b9' }],
      })
    })
    await page.evaluate(() => {
      window.__encre.camera.gvx = 0
      window.__encre.camera.gvy = 0
    })
    await frame(page, 6)
    j.cas('T10 · garde · une caméra qui GLISSE encore retombe sur « instant », et le DIT',
      'ok true · rythme "instant" · raison citant la caméra',
      `ok ${vifPendantGlisse.ok} · rythme ${vifPendantGlisse.sortie?.rythme} · ` +
        `${vifPendantGlisse.sortie?.raison ?? vifPendantGlisse.erreur?.message}`,
      vifPendantGlisse.ok === true && vifPendantGlisse.sortie.rythme === 'instant' &&
        typeof vifPendantGlisse.sortie.raison === 'string' &&
        vifPendantGlisse.sortie.raison.includes('caméra'))
    j.cas('T10 · contre-preuve · « le vivant démarre sur une caméra en inertie » doit TOMBER',
      'rythme "vivant" pendant la glisse', `${vifPendantGlisse.sortie?.rythme}`,
      vifPendantGlisse.sortie?.rythme === 'vivant', { contrePreuve: true })
    await appeler(page, 'session.rythme', { rythme: 'instant' })

    /**
     * BANC 10 — `perf.mesurer` CONTRE UN ORACLE INDÉPENDANT (un rAF compté).
     *
     * L'oracle tourne dans la page, sans rien demander à la façade : deux
     * instruments qui comptent la même chose, et l'un des deux n'appartient
     * pas au sujet mesuré.
     */
    const oracle = await page.evaluate(async () => {
      let n = 0
      const t0 = performance.now()
      await new Promise((r) => {
        const tic = () => {
          n++
          if (performance.now() - t0 >= 1000) r()
          else requestAnimationFrame(tic)
        }
        requestAnimationFrame(tic)
      })
      return { frames: n, ms: performance.now() - t0 }
    })
    const mesure = await appeler(page, 'perf.mesurer', { dureeMs: 1000 })
    j.cas('T10 · banc 10 · perf.mesurer compte les mêmes frames qu’un rAF indépendant',
      `${oracle.frames} frames ± 15 %`,
      `perf ${mesure.sortie?.frames} · oracle ${oracle.frames} · fps ${mesure.sortie?.fps}`,
      mesure.ok === true &&
        Math.abs(mesure.sortie.frames - oracle.frames) <= Math.max(3, oracle.frames * 0.15))
    const mesureTropLongue = await appeler(page, 'perf.mesurer', { dureeMs: 20000 })
    j.cas('T10 · perf.mesurer REFUSE une fenêtre plus longue que la mémoire du chrono',
      'code "entree-invalide" · message citant le plafond 15000',
      `code ${mesureTropLongue.erreur?.code} · ${mesureTropLongue.erreur?.message}`,
      mesureTropLongue.ok === false && mesureTropLongue.erreur.code === 'entree-invalide' &&
        mesureTropLongue.erreur.message.includes('15000'))
    j.cas('T10 · contre-preuve · « une fenêtre de 20 s passe et rend un fps crédible » doit TOMBER',
      'ok true sur dureeMs 20000', `ok ${mesureTropLongue.ok}`,
      mesureTropLongue.ok === true, { contrePreuve: true })
    j.cas('T10 · banc 10 · perf.mesurer rend aussi la pire frame et les frames sautées',
      'frameMaxMs > 0 · framesSautees ≥ 0 · dureeMs ≈ 1000',
      `frameMaxMs ${mesure.sortie?.frameMaxMs} · framesSautees ${mesure.sortie?.framesSautees} · dureeMs ${mesure.sortie?.dureeMs}`,
      mesure.ok === true && mesure.sortie.frameMaxMs > 0 && mesure.sortie.framesSautees >= 0 &&
        mesure.sortie.dureeMs >= 950)
    j.cas('T10 · contre-preuve · « perf.mesurer répond n’importe quoi » doit TOMBER',
      'écart > 50 % avec l’oracle',
      `|${mesure.sortie?.frames} − ${oracle.frames}|`,
      Math.abs((mesure.sortie?.frames ?? 0) - oracle.frames) > oracle.frames * 0.5,
      { contrePreuve: true })

    /**
     * `perf.mesurer` NE PASSE PAS PAR LA FILE, et c'est ce cas-ci qui le prouve
     * : on soumet une rafale de commandes ET la mesure dans la même tâche. Si
     * la mesure était drainée, elle attendrait derrière la rafale et
     * `commandesDrainees` vaudrait zéro — elle aurait mesuré le silence qui
     * suit le travail au lieu du travail.
     */
    const pendantRafale = await page.evaluate(async () => {
      const rafale = []
      for (let i = 0; i < 24; i++) {
        rafale.push(window.encre.appeler('dessin.primitive', {
          cadre: { type: 'boite', x: 0, y: 0, w: 4000, h: 4000 },
          forme: 'cercle', cx: 100 + i * 20, cy: 3000, r: 40,
          brosse: 'pen', taille: 4, couleur: '#3a7d44',
        }))
      }
      const m = await window.encre.appeler('perf.mesurer', { dureeMs: 400 })
      const faits = await Promise.all(rafale)
      return { ...m, posees: faits.filter((f) => f.ok === true).length, premier: faits[0] }
    })
    j.cas('T10 · prémisse · la rafale de 24 primitives a bien été POSÉE (sinon rien n’est drainé)',
      '24 primitives acceptées',
      `${pendantRafale.posees} posée(s) · ${pendantRafale.premier?.ok === true ? 'ok' : pendantRafale.premier?.erreur?.message}`,
      pendantRafale.posees === 24)
    j.cas('T10 · banc 10 · perf.mesurer OBSERVE pendant que la file draine (elle n’attend pas son tour)',
      'commandesDrainees > 0 pendant la fenêtre',
      `drainees ${pendantRafale.sortie?.commandesDrainees} · frames ${pendantRafale.sortie?.frames}`,
      pendantRafale.ok === true && pendantRafale.sortie.commandesDrainees > 0)
    j.cas('T10 · contre-preuve · « perf.mesurer attend son tour dans la file » doit TOMBER',
      'aucune commande drainée pendant la fenêtre', `${pendantRafale.sortie?.commandesDrainees}`,
      pendantRafale.ok === true && pendantRafale.sortie.commandesDrainees === 0, { contrePreuve: true })

    /**
     * ═══ « DRAINÉES » A UN SEUL SENS ═══
     * (revue T10, mineur 5)
     *
     * Le compteur ne comptait les REFUS que sur le chemin asynchrone : le même
     * nom portait donc deux sens selon la façon dont une commande finissait, et
     * `perf.mesurer` rendait un chiffre qui dépendait de la proportion d'échecs.
     * Une rafale entièrement REFUSÉE est la façon la plus nette de le voir.
     */
    const refusDrainees = await page.evaluate(async () => {
      const rafale = []
      for (let i = 0; i < 12; i++) {
        rafale.push(window.encre.appeler('dessin.chemins', {
          cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 },
          calqueId: 9999,
          chemins: [{ d: 'M 0 0 L 10 10', brosse: 'pen', taille: 4, couleur: '#000000' }],
        }))
      }
      const m = await window.encre.appeler('perf.mesurer', { dureeMs: 400 })
      const faits = await Promise.all(rafale)
      return { m, refusees: faits.filter((f) => f.ok === false).length }
    })
    j.cas('T10 · prémisse · les 12 commandes de la rafale ont bien été REFUSÉES',
      '12 refus (calque inconnu)', `${refusDrainees.refusees} refus`,
      refusDrainees.refusees === 12)
    j.cas('T10 · revue · « drainées » compte AUSSI les commandes refusées',
      'commandesDrainees ≥ 12 sur une rafale entièrement refusée',
      `drainees ${refusDrainees.m.sortie?.commandesDrainees}`,
      refusDrainees.m.ok === true && refusDrainees.m.sortie.commandesDrainees >= 12)
    j.cas('T10 · contre-preuve · « un refus ne sort pas de la file » doit TOMBER',
      'commandesDrainees nul malgré 12 refus',
      `${refusDrainees.m.sortie?.commandesDrainees}`,
      refusDrainees.m.sortie?.commandesDrainees === 0, { contrePreuve: true })

    /** BANC 10 — LES FICHIERS : l'aller-retour complet, export puis import. */
    const exp = await appeler(page, 'fichiers.exporter', { format: 'encre' })
    j.cas('T10 · fichiers.exporter « encre » rend un nom, des octets et un compte de traits',
      'octets > 0 · traits > 0 · nom en .encre',
      `ok ${exp.ok} · ${exp.ok ? `${exp.sortie.nom} · ${exp.sortie.octets} o · ${exp.sortie.traits} traits` : exp.erreur.message}`,
      exp.ok === true && exp.sortie.octets > 0 && exp.sortie.traits > 0 &&
        typeof exp.sortie.nom === 'string' && exp.sortie.nom.endsWith('.encre'))
    j.cas('T10 · fichiers.exporter rend AUSSI les octets, en base64, sans rien télécharger',
      'base64 non vide, de longueur cohérente avec le poids annoncé',
      `${exp.sortie?.base64 === null ? 'null' : `${exp.sortie?.base64?.length} car.`} pour ${exp.sortie?.octets} o`,
      exp.ok === true && typeof exp.sortie.base64 === 'string' &&
        Math.abs(exp.sortie.base64.length - Math.ceil(exp.sortie.octets / 3) * 4) <= 4)
    /**
     * L'ENCODAGE EST DÉCOUPÉ (revue T10, important 4) : `btoa` coûte 77,8 ms
     * sur les 4 Mo du plafond — mesuré — et il tournait dans une microtâche
     * APRÈS l'`await`, donc hors du budget de la file et hors de sa garde de
     * geste. Deux preuves, et la seconde est la seule qui compte : le nombre
     * de tranches suit le poids, et le résultat concaténé est IDENTIQUE au
     * `btoa` d'un seul bloc (le découpage sur un multiple de 3 se prouve, il
     * ne se promet pas).
     */
    const b64Direct = await page.evaluate(() => window.__encre.encreOctets())
    const tranchesAttendues = Math.ceil((exp.sortie?.octets ?? 0) / 32766)
    j.cas('T10 · revue · l’encodage base64 est DÉCOUPÉ en tranches, une par pas de file',
      `${tranchesAttendues} tranche(s) pour ${exp.sortie?.octets} octets`,
      `${exp.sortie?.tranches} tranche(s)`,
      exp.ok === true && exp.sortie.tranches === tranchesAttendues && tranchesAttendues >= 2)
    j.cas('T10 · revue · … et le résultat concaténé est IDENTIQUE à un btoa d’un seul bloc',
      'même chaîne, au caractère près',
      `${exp.sortie?.base64?.length} car. contre ${b64Direct?.length} · ` +
        `${exp.sortie?.base64 === b64Direct ? 'identiques' : 'DIFFÉRENTS'}`,
      typeof b64Direct === 'string' && exp.sortie?.base64 === b64Direct)
    j.cas('T10 · contre-preuve · « la découpe casse le base64 » doit TOMBER',
      'chaînes différentes', `${exp.sortie?.base64 === b64Direct ? 'identiques' : 'différentes'}`,
      exp.sortie?.base64 !== b64Direct, { contrePreuve: true })

    const traitsAvantImport = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => !s.deleted).length)
    const imp = await appeler(page, 'fichiers.importer', { encre: exp.sortie?.base64 ?? '' })
    await frame(page, 4)
    const traitsApresImport = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => !s.deleted).length)
    j.cas('T10 · fichiers.importer REMPLACE le document par les octets rendus par l’export',
      `ok true · ${exp.sortie?.traits} traits restitués`,
      `ok ${imp.ok} · ${imp.ok ? `${imp.sortie.traits} traits · ${imp.sortie.calques} calque(s)` : imp.erreur?.message} · ` +
        `document ${traitsAvantImport} → ${traitsApresImport}`,
      imp.ok === true && imp.sortie.traits === exp.sortie.traits &&
        traitsApresImport === exp.sortie.traits)
    const impPourri = await appeler(page, 'fichiers.importer', { encre: 'bWF1dmFpcyBmaWNoaWVy' })
    j.cas('T10 · fichiers.importer REFUSE un fichier illisible, sous un code typé, sans toucher au document',
      'ok false · code typé · document inchangé',
      `code ${impPourri.erreur?.code} · ${impPourri.erreur?.message} · ` +
        `document ${await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)}`,
      impPourri.ok === false &&
        ['entree-invalide', 'verrou', 'interne'].includes(impPourri.erreur.code))
    j.cas('T10 · contre-preuve · « n’importe quels octets passent pour un document » doit TOMBER',
      'ok true sur « mauvais fichier »', `ok ${impPourri.ok}`,
      impPourri.ok === true, { contrePreuve: true })

    /**
     * ═══ UN BASE64 COUPÉ EN LIGNES SE REFUSE, ET LE REFUS NOMME LA CAUSE ═══
     * (garde de la revue finale, réserve 3)
     *
     * `atob` implémente le *forgiving-base64 decode* : il RETIRE les blancs
     * avant de décoder. Le décodage étant désormais découpé, `TRANCHE_B64_CAR`
     * n'est un multiple de 4 qu'en caractères BRUTS : un base64 MIME sur 76
     * colonnes — ce que rend n'importe quel encodeur en ligne de commande, ou
     * un copier-coller depuis un fichier texte — fait décoder à chaque tranche
     * MOINS d'octets que prévu, et tout ce qui suit est décalé. Le document
     * ressortait « illisible » sans que rien ne nomme la cause, et le
     * dessinateur n'avait aucun moyen de savoir quoi corriger.
     *
     * ⚠️ LE DOCUMENT SE PROUVE SUR `strokes[]`, pas sur le code du refus : un
     * refus rendu APRÈS un remplacement partiel serait indiscernable ici sans
     * ce compte (leçon n°48).
     */
    const b64EnLignes = (exp.sortie?.base64 ?? '').replace(/(.{76})/g, '$1\n')
    const traitsAvantLignes = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => !s.deleted).length)
    const impLignes = await appeler(page, 'fichiers.importer', { encre: b64EnLignes })
    await frame(page, 2)
    const traitsApresLignes = await page.evaluate(() =>
      window.__encre.strokes.filter((s) => !s.deleted).length)
    j.cas('T10 · prémisse · le base64 mis en lignes est bien LE MÊME contenu, aux retours à la ligne près',
      'même chaîne une fois les blancs retirés, et plus longue que la tranche de décodage',
      `${b64EnLignes.length} car. dont ${b64EnLignes.length - (exp.sortie?.base64?.length ?? 0)} retours à la ligne`,
      b64EnLignes.replace(/\n/g, '') === exp.sortie?.base64 && b64EnLignes.length > 43688)
    j.cas('T10 · un base64 coupé en lignes est REFUSÉ, la cause est NOMMÉE, et le document est intact',
      'code "entree-invalide" · message citant les retours à la ligne · document inchangé',
      `code ${impLignes.erreur?.code} · ${impLignes.erreur?.message} · ` +
        `document ${traitsAvantLignes} → ${traitsApresLignes}`,
      impLignes.ok === false && impLignes.erreur.code === 'entree-invalide' &&
        impLignes.erreur.message.includes('retours à la ligne') &&
        traitsApresLignes === traitsAvantLignes && traitsAvantLignes > 0)
    j.cas('T10 · contre-preuve · « un base64 en lignes se décode quand même » doit TOMBER',
      'ok true sur la chaîne mise en lignes', `ok ${impLignes.ok}`,
      impLignes.ok === true, { contrePreuve: true })

    /**
     * ═══ « COUPER » NE RATTRAPE PAS UNE COMMANDE DÉJÀ PARTIE ═══
     * (garde T10, mineur 1)
     *
     * Un export a rendu la main au moteur : la compression court, et rien ne
     * l'arrête. Lui répondre `annule` aurait annoncé « annulé » sur un travail
     * qui va au bout — et sur un IMPORT, cela voudrait dire « annulé » pendant
     * que le document est remplacé dans la seconde qui suit.
     */
    const coupeImport = await page.evaluate(async (b64) => {
      const p = window.encre.appeler('fichiers.importer', { encre: b64 })
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const enFile = window.encre.etat().file.enAttente
      document.getElementById('pilotage-couper').click()
      return { r: await p, enFile }
    }, exp.sortie?.base64 ?? '')
    j.cas('T10 · prémisse · l’import était bien EN VOL au moment du « Couper »',
      'une commande encore en file (partie, pas rendue)',
      `enAttente ${coupeImport.enFile}`, coupeImport.enFile === 1)
    j.cas('T10 · « Couper » sur une commande déjà partie rend un « verrou » qui le DIT',
      'code "verrou" · message « ira au bout »',
      `ok ${coupeImport.r.ok} · code ${coupeImport.r.erreur?.code} · ${coupeImport.r.erreur?.message ?? ''}`,
      coupeImport.r.ok === false && coupeImport.r.erreur.code === 'verrou' &&
        coupeImport.r.erreur.message.includes('ira au bout'))
    j.cas('T10 · contre-preuve · « Couper annonce « annulé » sur un import qui va au bout » doit TOMBER',
      'code "annule" sur la commande partie', `code ${coupeImport.r.erreur?.code}`,
      coupeImport.r.erreur?.code === 'annule', { contrePreuve: true })

    /**
     * ═══ UN AUTRE EXPORT PENDANT L'ENCODAGE NE MÉLANGE PAS LES OCTETS ═══
     * (garde T10, 3e passe — bloquant ouvert PAR le découpage)
     *
     * Les octets du dernier export vivent dans une variable de module que
     * QUATRE chemins réécrivent hors de la file. Tant que la façade les lisait
     * d'un bloc juste après son `await`, il n'y avait pas de fenêtre ; depuis
     * le découpage en tranches, il y en a une de plusieurs dizaines de frames.
     * Reda cliquant « Exporter » pendant qu'un agent exporte concaténait les
     * octets de DEUX fichiers, sous les `octets` et les `traits` du premier et
     * un `ok: true`.
     *
     * Le document est GONFLÉ d'abord : il faut que l'encodage dure assez pour
     * qu'un export concurrent tombe dedans. Vingt-quatre traits de 4 096 points
     * ALÉATOIRES — le hasard ne se comprime pas, et c'est ce qu'on veut ici.
     */
    await page.evaluate(async () => {
      for (let k = 0; k < 24; k++) {
        const pts = []
        for (let i = 0; i < 4096; i++) {
          pts.push([Math.random() * 1000, Math.random() * 1000, Math.random()])
        }
        await window.encre.appeler('dessin.trait', {
          cadre: { type: 'boite', x: 0, y: 0, w: 100000, h: 100000 },
          points: pts, brosse: 'pen', taille: 2, couleur: '#123456',
        })
      }
    })
    const course = await page.evaluate(async () => {
      const notre = window.encre.appeler('fichiers.exporter', { format: 'encre' })
      let concurrentFini = false
      for (let k = 0; k < 3; k++) {
        await new Promise((r) => requestAnimationFrame(r))
        void window.__encre.encreExporter(false).then(() => { concurrentFini = true })
      }
      const r = await notre
      return { r, concurrentFiniAvant: concurrentFini, octets: r.sortie?.octets ?? 0 }
    })
    j.cas('T10 · prémisse · un export CONCURRENT a bien réécrit les octets avant la fin du nôtre',
      'au moins un export du panneau terminé pendant l’encodage',
      `concurrent fini avant ${course.concurrentFiniAvant}`, course.concurrentFiniAvant === true)
    j.cas('T10 · garde · un autre export pendant l’encodage fait REFUSER, il ne mélange pas les octets',
      'ok false · code "verrou" · message citant l’autre export',
      `ok ${course.r.ok} · code ${course.r.erreur?.code} · ${course.r.erreur?.message ?? `${course.octets} o rendus`}`,
      course.r.ok === false && course.r.erreur.code === 'verrou' &&
        course.r.erreur.message.includes('export'))
    j.cas('T10 · contre-preuve · « l’encodage concatène les octets de deux fichiers » doit TOMBER',
      'ok true malgré la réécriture', `ok ${course.r.ok}`,
      course.r.ok === true, { contrePreuve: true })

    /**
     * ═══ I1 · LE `.encre` PORTE LES MÉTAS DE LA FAÇADE, ET IL EN EST LA SEULE
     * SOURCE ═══
     *
     * ⚠️ EN DERNIER, PARCE QUE ÇA DÉTRUIT LE DOCUMENT — et « en dernier » veut
     * dire APRÈS les cas de la T10 : le second import remplace le document par
     * le fichier minuscule du début, et tout ce qui suivrait (le nœud profond
     * de la T7, un fichier assez gros pour être découpé en tranches, un import
     * assez long pour être « en vol ») mesurerait un autre document que celui
     * qu'il croit. Deux imports par les
     * MÊMES portes que les deux boutons (`encreExporter` / `encreImporter`, donc
     * `remplacerDocument`) — le seul des deux chemins de remplacement qui ne
     * passe PAS par `appliquerBase`.
     *
     * DEUX MOITIÉS, ET IL FAUT LES DEUX :
     *
     *  1. **UN FICHIER QUI PORTE LES MÉTAS LES RAPPORTE.** `fichiers.ts`
     *     annonçait que le format natif « rend les métas de la façade » ; il ne
     *     les portait pas. Exporter puis réimporter rendait donc l'encre et
     *     perdait les NOMS qui la désignent : « agrandis maison/toit » ne
     *     trouvait plus rien, sur un document pourtant identique.
     *  2. **UN FICHIER QUI N'EN PORTE AUCUNE LES EFFACE.** C'est elle qui ferme
     *     la contamination : les `groupId` sont de petits entiers, réattribués
     *     document par document, donc un registre hérité de A désignerait de
     *     l'encre de B et « agrandis maison/toit » agrandirait un autre dessin
     *     en répondant `ok: true`. Le fichier utilisé ici est celui capturé au
     *     TOUT DÉBUT du banc, avant le premier nommage.
     */
    /**
     * L'OBJET QU'ON RETOUCHE APRÈS L'ALLER-RETOUR DOIT AVOIR DE L'ENCRE VIVANTE
     * AVANT — sinon le refus « ne contient plus aucun trait vivant » mesurerait
     * l'histoire du banc et pas le fichier. Et cette histoire est réelle : les
     * suppressions au plafond de la T8 ont légitimement effacé l'encre des 260
     * objets nommés (les noms restent, c'est la divergence écrite en T8). Un
     * objet TÉMOIN est donc posé ICI, juste avant l'aller-retour.
     */
    const temoinI1 = await appeler(page, 'dessin.chemins', {
      cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }, objet: 'i1/temoin',
      chemins: [{ d: 'M 100 100 L 500 100', brosse: 'pen', taille: 6, couleur: '#ff0000' }],
    })
    const objetsAvantImport = (await appeler(page, 'objets.lister')).sortie.objets
    const nomsAvantImport = objetsAvantImport.map((o) => o.nom)
    const objetVivant = objetsAvantImport.find((o) => o.nom === 'i1/temoin' && o.ids.length > 0) ??
      objetsAvantImport.find((o) => o.ids.length > 0)
    const nomVivant = objetVivant?.nom ?? 'i1/temoin'
    j.cas('I1 · prémisse · un objet nommé a bien de l’encre VIVANTE avant l’aller-retour',
      '« i1/temoin » posé (ok true) et listé avec ids.length > 0',
      `pose ok ${temoinI1.ok} · ${objetVivant === undefined ? 'aucun objet vivant' : `« ${nomVivant} » · ${objetVivant.ids.length} trait(s)`}`,
      temoinI1.ok === true && objetVivant !== undefined)
    const allerRetour = await page.evaluate(async () => {
      const E = window.__encre
      const exp = await E.encreExporter(false)
      if (exp.ok !== true) return { etape: 'export', ok: false }
      const b64 = E.encreOctets()
      if (b64 === null) return { etape: 'octets', ok: false }
      const imp = await E.encreImporter(b64)
      return { etape: 'import', ok: imp.ok === true, refus: imp.refus, traits: imp.traits }
    })
    const nomsApresAllerRetour = (await appeler(page, 'objets.lister')).sortie.objets.map((o) => o.nom)
    j.cas('T8 · prémisse · un objet est bien nommé AVANT le remplacement (sinon le cas ne teste rien)',
      'au moins « maison/toit »',
      `${nomsAvantImport.length} objet(s), dont maison/toit ${nomsAvantImport.includes('maison/toit')}`,
      nomsAvantImport.includes('maison/toit'))
    j.cas('I1 · un aller-retour `.encre` RAPPORTE le registre d’objets — le fichier EST le document',
      `${nomsAvantImport.length} objet(s) avant, autant après, dont maison/toit`,
      `étape ${allerRetour.etape} · ok ${allerRetour.ok} · refus ${allerRetour.refus ?? '—'}` +
        ` · ${nomsAvantImport.length} → ${nomsApresAllerRetour.length}`,
      allerRetour.ok === true && nomsApresAllerRetour.length === nomsAvantImport.length &&
        nomsApresAllerRetour.includes('maison/toit'))
    /** ET LE NOM DÉSIGNE ENCORE DE L'ENCRE : un registre restitué qui ne
     * pointerait plus sur rien passerait le cas ci-dessus et serait inutile. */
    const retoucheApresAllerRetour = await appeler(page, 'objets.modifier',
      { nom: nomVivant, couleur: '#123456' })
    j.cas('I1 · … et le nom restitué désigne toujours de l’encre retouchable',
      `objets.modifier { nom: "${nomVivant}" } répond ok`,
      `ok ${retoucheApresAllerRetour.ok} · ${retoucheApresAllerRetour.erreur?.message ?? `${retoucheApresAllerRetour.sortie?.ids?.length} trait(s)`}`,
      retoucheApresAllerRetour.ok === true && retoucheApresAllerRetour.sortie.ids.length > 0)
    j.cas('I1 · contre-preuve · « le fichier natif perd les noms d’objets » doit TOMBER',
      'doit tomber : aucun objet listé après l’aller-retour',
      `${nomsApresAllerRetour.length} objet(s)`,
      nomsApresAllerRetour.length === 0, { contrePreuve: true })

    const importSansMetas = await page.evaluate(
      async (b64) => {
        const imp = await window.__encre.encreImporter(b64)
        return { ok: imp.ok === true, refus: imp.refus }
      }, encreSansMetas)
    const nomsApresImport = (await appeler(page, 'objets.lister')).sortie.objets.map((o) => o.nom)
    j.cas('I1 · un `.encre` SANS métas les EFFACE — c’est la clef absente qui décide, pas l’import',
      'import ok · objets.lister vide',
      `ok ${importSansMetas.ok} · refus ${importSansMetas.refus ?? '—'}` +
        ` · ${nomsApresAllerRetour.length} objet(s) avant → ${nomsApresImport.length} après`,
      importSansMetas.ok === true && nomsApresImport.length === 0)
    j.cas('T8 · contre-preuve · « le nom SURVIT à un fichier qui ne le porte pas » doit TOMBER',
      'un objet du document précédent encore listé après l’import',
      `${nomsApresImport.length} objet(s) après import`,
      nomsApresImport.includes('maison/toit'), { contrePreuve: true })
    const retoucheApresImport = await appeler(page, 'objets.modifier', { nom: 'maison/toit', echelle: { k: 2 } })
    j.cas('T8 · … et retoucher un nom du document précédent REFUSE, au lieu d’agrandir un autre dessin',
      'code "inconnu"',
      `ok ${retoucheApresImport.ok} · code ${retoucheApresImport.erreur?.code} · ${retoucheApresImport.erreur?.message}`,
      retoucheApresImport.ok === false && retoucheApresImport.erreur.code === 'inconnu')

    /** LA TAILLE DU BUNDLE ne se mesure pas depuis la page. */
    j.nonJoue('taille du bundle principal (+30 ko gzip max)',
      'à mesurer hors navigateur : `npm run build`, comparer la colonne `gzip` du plus gros chunk à la référence notée au commit de la Task 1')

    // On ne laisse pas la page au fond du zoom : le cas « page saine » qui suit
    // se lit mieux depuis la surface, et la caméra est un état partagé.
    await appeler(page, 'camera.zoomer', { facteur: 1e-9 })
    await frame(page, 3)

    j.cas('page saine', '0 erreur JS remontée',
      erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})

/**
 * SECONDE OUVERTURE, BASE RÉELLE (aucun `?seed=`) — BANC 8 (spec §9).
 *
 * Le kit de style et le prompt du canevas se rangent AVEC le document : leur
 * preuve est donc un ALLER-RETOUR DISQUE, jamais l'état de la session. La
 * persistance a deux moitiés et rien n'oblige la relecture à suivre l'écriture
 * (leçon n°80) — c'est exactement ce que la T8 avait laissé en dette, faute
 * d'un banc où la persistance soit vivante.
 *
 * ⚠️ Le contexte Playwright fournit une IndexedDB VIERGE et ÉPHÉMÈRE : le
 * document de Reda, qui vit dans son profil Chrome, n'est jamais touché.
 *
 * Le texte est joué ICI et pas dans le premier `jouer` parce que c'est le même
 * onglet à polices chargées, et qu'un second chargement de fontes n'aurait rien
 * prouvé de plus.
 */
/**
 * LE PLAFOND DE `dessin.texte`, tel que `SCHEMA_TEXTE` le déclare. Écrit ici
 * pour que le banc MESURE le contrat au lieu de mesurer une longueur choisie
 * au hasard : si le schéma change, ce nombre doit changer avec lui, et le cas
 * « un caractère de plus est refusé » le dit tout de suite.
 */
const TEXTE_MAX_ATTENDU = 400

await jouer('BANC — API interne : le kit de style survit au rechargement', async (j) => {
  const { page, erreurs, fermer } = await ouvrir({ query: '' })
  try {
    const appeler2 = (nom, entree) =>
      page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree ?? {}])
    /** L'autosave est débouncée de 800 ms : on la laisse écrire, puis on relit
     * le DISQUE par un vrai rechargement de page. */
    const recharger = async () => {
      await page.waitForTimeout(1400)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.encre === 'object' && window.encre !== null,
        null, { timeout: 20000 })
    }
    const CADRE_MILLE = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }

    const trait = await appeler2('dessin.chemins', {
      cadre: CADRE_MILLE, objet: 'maison/mur',
      chemins: [{ d: 'M 200 200 L 800 200', brosse: 'pen', taille: 6, couleur: '#333333' }],
    })
    await appeler2('style.definir', { nom: 'aplat', brosse: 'marqueur', taille: 30, couleur: '#c8a03c', opacite: 0.6 })
    await appeler2('style.promptDefinir', { texte: 'Palette ocre, formes pleines.' })
    j.cas('T9 · prémisse · le trait, l’objet, le preset et le prompt sont bien posés AVANT le rechargement',
      'chemin posé', `ok ${trait.ok} · ${trait.sortie?.ids?.length} trait(s)`,
      trait.ok === true && trait.sortie.ids.length >= 1)
    await recharger()

    const kit = await appeler2('style.kit')
    const prompt = await appeler2('style.prompt')
    j.cas('T9 · banc 8 · le preset survit au rechargement, avec ses quatre champs',
      'aplat = marqueur 30 #c8a03c 0,6',
      JSON.stringify(kit.sortie?.presets?.aplat ?? null),
      kit.ok === true && kit.sortie.presets.aplat !== undefined &&
        kit.sortie.presets.aplat.brosse === 'marqueur' && kit.sortie.presets.aplat.taille === 30 &&
        kit.sortie.presets.aplat.couleur.toLowerCase() === '#c8a03c' &&
        kit.sortie.presets.aplat.opacite === 0.6)
    j.cas('T9 · banc 8 · le prompt du canevas survit au rechargement',
      'texte restitué', String(prompt.sortie?.texte),
      prompt.ok === true && prompt.sortie.texte === 'Palette ocre, formes pleines.')
    /**
     * ⚠️ LE KIT N'A PAS DE CLÉ `palette`, ET C'EST L'ABSENCE QUI SE MESURE. Le
     * champ existait, il était relu du disque, sérialisé et rendu ici — et
     * aucune commande ne l'écrivait jamais : il valait `[]` en permanence. Un
     * modèle y aurait lu « ce canevas n'a pas de couleurs », alors que la
     * façade ne sait pas répondre à la question. Assertion sur `Object.hasOwn`
     * et non sur la longueur : une liste vide et une clé absente sont deux
     * choses, et c'est la seconde qui est le contrat (leçon n°48).
     */
    const clesDuKit = Object.keys(kit.sortie ?? {}).sort()
    j.cas('T9 · L27 · la sortie de style.kit n’a PAS de clé palette (elle n’a que ses presets)',
      'clés = ["presets"]', JSON.stringify(clesDuKit),
      kit.ok === true && Object.hasOwn(kit.sortie, 'presets') && !Object.hasOwn(kit.sortie, 'palette'))
    j.cas('T9 · contre-preuve · « style.kit rend une palette » doit TOMBER',
      'doit tomber : la clé palette est là', `clés ${JSON.stringify(clesDuKit)}`,
      Object.hasOwn(kit.sortie ?? {}, 'palette'), { contrePreuve: true })
    const infosSansPalette = await appeler2('document.infos')
    j.cas('T9 · L27 · document.infos ne rend pas non plus de palette dans son kit',
      'kit présent, sans clé palette',
      JSON.stringify(Object.keys(infosSansPalette.sortie?.kit ?? {}).sort()),
      infosSansPalette.ok === true && infosSansPalette.sortie.kit !== undefined &&
        !Object.hasOwn(infosSansPalette.sortie.kit, 'palette'))
    const objetsApresReload = await appeler2('objets.lister')
    j.cas('T9 · prémisse · la troisième clef de méta (les objets, T8) fait le même aller-retour',
      'maison/mur listé',
      JSON.stringify((objetsApresReload.sortie?.objets ?? []).map((o) => o.nom)),
      (objetsApresReload.sortie?.objets ?? []).some((o) => o.nom === 'maison/mur'))
    /** Le preset RECHARGÉ pose vraiment de l'encre : une relecture qui rendrait
     * un objet inerte passerait les trois cas ci-dessus. */
    const parPresetRecharge = await appeler2('dessin.chemins', {
      cadre: CADRE_MILLE, chemins: [{ d: 'M 200 400 L 800 400', style: 'aplat' }],
    })
    const profilRecharge = parPresetRecharge.ok
      ? await page.evaluate((id) => {
        const s = window.__encre.strokes[id]
        return { size: s.brush.size, couleur: s.color, alpha: s.alpha }
      }, parPresetRecharge.sortie.ids[0])
      : null
    j.cas('T9 · banc 8 · le preset relu du disque POSE l’encre qu’il décrit',
      'size 30 · #c8a03c · alpha 0,6',
      profilRecharge === null ? `refus ${parPresetRecharge.erreur?.message}`
        : `size ${profilRecharge.size} · ${profilRecharge.couleur} · alpha ${profilRecharge.alpha}`,
      profilRecharge !== null && profilRecharge.size === 30 &&
        profilRecharge.couleur.toLowerCase() === '#c8a03c' && profilRecharge.alpha === 0.6)

    await appeler2('style.oublier', { nom: 'aplat' })
    await recharger()
    const apresOubli = await appeler2('style.kit')
    j.cas('T9 · banc 8 · l’oubli survit aussi au rechargement (les DEUX valeurs exercées)',
      'aplat absent', JSON.stringify(Object.keys(apresOubli.sortie?.presets ?? {})),
      apresOubli.ok === true && apresOubli.sortie.presets.aplat === undefined)
    j.cas('T9 · contre-preuve · « le preset est encore là » doit TOMBER après oubli + rechargement',
      'aplat présent', String(apresOubli.sortie?.presets?.aplat !== undefined),
      apresOubli.sortie?.presets?.aplat !== undefined, { contrePreuve: true })

    /** LE TEXTE, dans le même onglet à polices chargées. */
    const txt = await appeler2('dessin.texte', {
      cadre: { type: 'vue' }, x: 200, y: 300, texte: 'Encre', taille: 90, couleur: '#202020',
    })
    j.cas('T9 · dessin.texte pose des lettres PLEINES, en UN pas d’annulation',
      'au moins 5 objets (un aplat par lettre)',
      `ok ${txt.ok} · ${txt.ok ? `${txt.sortie.ids.length} trait(s)` : `${txt.erreur.code} ${txt.erreur.message}`}`,
      txt.ok === true && txt.sortie.ids.length >= 5)
    const avantUndo = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    await appeler2('historique.annuler')
    const apresUndo = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    j.cas('T9 · un seul annuler retire tout le bloc de texte',
      `${avantUndo - (txt.sortie?.ids?.length ?? 0)} traits`, String(apresUndo),
      txt.ok === true && apresUndo === avantUndo - txt.sortie.ids.length)
    const reglagesApres = await page.evaluate(() => window.__encre.texte().etat)
    j.cas('T9 · dessin.texte RANGE ce qu’il a sorti : les réglages de texte sont ceux d’avant',
      'taille 64 (l’usine), alignement gauche',
      `taille ${reglagesApres?.taille} · alignement ${reglagesApres?.alignement}`,
      reglagesApres?.taille === 64 && reglagesApres?.alignement === 'gauche')
    const texteEnGeste = await page.evaluate(() => window.__encre.texte().actif)
    j.cas('T9 · … et il ne laisse AUCUNE composition ouverte derrière lui',
      'aucune saisie de texte active', String(texteEnGeste), texteEnGeste === false)

    /**
     * LE COÛT D'UN TEXTE LONG, MESURÉ AU TEMPS MUR. `dessin.texte` est ATOMIQUE
     * — un bloc ne se coupe pas en deux — donc son plafond de coût est celui du
     * bloc lui-même. Le chiffre est pris ici plutôt que postulé : une commande
     * dont personne ne mesure le pire cas n'a pas de budget, elle a une
     * intention (leçon n°104).
     */
    const PHRASE = 'Le canevas infini garde son encre vivante a tout zoom, et la facade parle SVG. '
    /**
     * ⚠️ LE COÛT SE LIT SUR `execMaxMs`, PAS AU TEMPS MUR. Un appel de la façade
     * attend son DRAINAGE, donc au moins une frame : le mur d'un `dessin.texte`
     * vaut ~19 ms quelle que soit la longueur du texte, et 18 de ces 19 sont de
     * l'attente. Mesuré au mur, un texte de 60 caractères paraîtrait aussi cher
     * qu'un de 300 — une grandeur qui ne sépare pas les cas qu'elle prétend
     * distinguer ne mesure rien (leçon n°85). `execMaxMs` est le pire PAS de la
     * file ; il ne fait que monter, donc son delta sur une suite de longueurs
     * CROISSANTES donne bien le coût de chacune.
     */
    const pireePas = () => page.evaluate(() => window.encre.etat().file.execMaxMs)
    const mesurerTexte = async (n) => {
      const avant = await pireePas()
      const t = Date.now()
      const r = await appeler2('dessin.texte', {
        cadre: { type: 'vue' }, x: 500, y: 500, taille: 20, couleur: '#404040',
        texte: PHRASE.repeat(6).slice(0, n),
      })
      const ms = Date.now() - t
      const pas = await pireePas()
      if (r.ok) await appeler2('historique.annuler')
      return { n, ms, pas, monte: +(pas - avant).toFixed(2), contours: r.ok ? r.sortie.ids.length : -1, refus: r.erreur?.message }
    }
    const mesures = []
    for (const n of [60, 120, 180, 240, 300]) mesures.push(await mesurerTexte(n))
    j.note(`coût de dessin.texte par longueur : ${mesures.map((m) => `${m.n} car → pas ${m.pas} ms (mur ${m.ms}, ${m.contours} objets)`).join(' · ')}`)
    const auPlafond = await mesurerTexte(TEXTE_MAX_ATTENDU)
    j.cas('T9 · dessin.texte AU PLAFOND de son schéma tient sous une frame',
      `${TEXTE_MAX_ATTENDU} caractères : le PAS de la file sous 16 ms`,
      `${auPlafond.contours} objet(s) · pas ${auPlafond.pas} ms (mur ${auPlafond.ms} ms, dont ~18 d’attente de frame)`,
      auPlafond.contours > 0 && auPlafond.pas < 16)
    const troplong = await appeler2('dessin.texte', {
      cadre: { type: 'vue' }, x: 500, y: 500, taille: 20, texte: PHRASE.repeat(6).slice(0, TEXTE_MAX_ATTENDU + 1),
    })
    j.cas('T9 · … et un caractère de plus est REFUSÉ par le schéma, qui donne le plafond',
      `code "entree-invalide" · message citant ${TEXTE_MAX_ATTENDU}`,
      `${troplong.erreur?.code} · ${troplong.erreur?.message}`,
      troplong.ok === false && troplong.erreur.code === 'entree-invalide' &&
        troplong.erreur.message.includes(String(TEXTE_MAX_ATTENDU)))
    j.cas('T9 · contre-preuve · « le plafond du texte ne se déclenche jamais » doit TOMBER',
      'un texte au-delà du plafond passe', `ok ${troplong.ok}`,
      troplong.ok === true, { contrePreuve: true })
    const texteHorsBornes = await appeler2('dessin.texte', {
      cadre: { type: 'vue' }, x: 500, y: 500, texte: 'trop petit', taille: 0.5,
    })
    j.cas('T9 · un corps hors des bornes du texte est REFUSÉ, chiffré et sous le BON code',
      'code "entree-invalide" · message citant le corps converti et les bornes [6, 800]',
      `ok ${texteHorsBornes.ok} · code ${texteHorsBornes.erreur?.code} · ${texteHorsBornes.erreur?.message}`,
      texteHorsBornes.ok === false && texteHorsBornes.erreur.code === 'entree-invalide' &&
        texteHorsBornes.erreur.message.includes('800') &&
        texteHorsBornes.erreur.message.includes('px de dessin'))
    j.cas('T9 · contre-preuve · « le corps est clampé en silence » doit TOMBER',
      'un corps de 0,5 unité passe et pose du texte', `ok ${texteHorsBornes.ok}`,
      texteHorsBornes.ok === true, { contrePreuve: true })

    /**
     * ═══ B2 · LE BLOC DE TEXTE NE DÉPEND PLUS DE LA CAMÉRA ═══
     *
     * `ouvrirTexte` est le chemin du BOUTON : sa boîte fait 460 px ÉCRAN, donc
     * sa largeur en monde — et avec elle la CÉSURE, et la position du texte sous
     * un alignement à gauche — changeait avec le zoom. Le même appel ne rendait
     * pas le même dessin selon ce que l'utilisateur regardait. On pose deux fois
     * le MÊME appel, à deux zooms séparés d'un facteur 4, dans un cadre BOÎTE
     * (donc indépendant de la caméra), et on compare les boîtes en unités de
     * cadre.
     */
    const CADRE_TEXTE = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
    const poserPhrase = () => appeler2('dessin.texte', {
      cadre: CADRE_TEXTE, x: 500, y: 400, taille: 40, couleur: '#204060',
      texte: 'un bloc de texte assez long pour se replier sur plusieurs lignes',
    })
    const zoomDe = async () => (await appeler2('camera.pose')).sortie?.zoom
    const zoom1 = await zoomDe()
    const bloc1 = await poserPhrase()
    await appeler2('historique.annuler')
    await appeler2('camera.zoomer', { facteur: 4 })
    await frame(page, 60)
    const zoom2 = await zoomDe()
    const bloc2 = await poserPhrase()
    await appeler2('historique.annuler')
    const ecartBoite = bloc1.ok && bloc2.ok && bloc1.sortie.boite !== null && bloc2.sortie.boite !== null
      ? Math.max(
        Math.abs(bloc1.sortie.boite.x - bloc2.sortie.boite.x),
        Math.abs(bloc1.sortie.boite.y - bloc2.sortie.boite.y),
        Math.abs(bloc1.sortie.boite.w - bloc2.sortie.boite.w),
        Math.abs(bloc1.sortie.boite.h - bloc2.sortie.boite.h))
      : Infinity
    j.cas('T9 · prémisse · les deux poses ont bien eu lieu à des ZOOMS différents',
      'facteur ≈ 4 entre les deux zooms',
      `${zoom1} puis ${zoom2} (rapport ${zoom1 ? (zoom2 / zoom1).toFixed(2) : '—'})`,
      typeof zoom1 === 'number' && typeof zoom2 === 'number' && zoom2 / zoom1 > 3.5)
    j.cas('T9 · B2 · le même appel pose le MÊME bloc aux deux zooms, en unités de cadre',
      'écart maximal sur la boîte ≤ 0,5 unité',
      `${ecartBoite === Infinity ? 'une pose a échoué' : ecartBoite.toFixed(3)} · ` +
        `${JSON.stringify(bloc1.sortie?.boite)} vs ${JSON.stringify(bloc2.sortie?.boite)}`,
      ecartBoite <= 0.5)
    j.cas('T9 · contre-preuve · « la géométrie du bloc suit la caméra » doit TOMBER',
      'écart > 0,5 unité entre les deux zooms',
      `${ecartBoite === Infinity ? '—' : ecartBoite.toFixed(3)}`,
      ecartBoite > 0.5, { contrePreuve: true })
    await appeler2('camera.zoomer', { facteur: 0.25 })
    await frame(page, 60)

    /**
     * ═══ B3 · LE TEXTE DE L'API PART DE L'USINE, PAS DU PANNEAU ═══
     *
     * Les réglages de texte sont persistés PAR DOCUMENT et invisibles pour le
     * modèle : un panneau laissé en « majuscules » aurait rendu EN CAPITALES un
     * texte qu'il croyait minuscule, sans qu'aucun refus ne le dise. Le nombre
     * de CONTOURS sépare les deux cas (« abc » en fait 5, « ABC » en fait 6) —
     * une grandeur qui distingue vraiment ce qu'elle prétend distinguer. Depuis
     * les lettres PLEINES (15/11), un contour est un ANNEAU d'aplat : le nombre
     * d'OBJETS (3 de chaque côté) ne sépare plus rien (leçon n°85), on compte
     * donc les anneaux sur le document.
     */
    const contoursDe = async () => {
      const r = await appeler2('dessin.texte', { cadre: CADRE_TEXTE, x: 300, y: 700, taille: 60, texte: 'abc' })
      const n = r.ok
        ? await page.evaluate((ids) => ids.reduce((t, id) => {
          const s = window.__encre.strokes[id]
          return t + (s.forme === 'aplat' ? s.debutsAnneaux.length - 1 : 1)
        }, 0), r.sortie.ids)
        : -1
      await appeler2('historique.annuler')
      return n
    }
    const contoursUsine = await contoursDe()
    await page.evaluate(() => window.__encre.texteOps.majuscules(true))
    const contoursPanneauMaj = await contoursDe()
    const majApres = await page.evaluate(() => window.__encre.texte().etat.majuscules)
    await page.evaluate(() => window.__encre.texteOps.majuscules(false))
    j.cas('T9 · B3 · un panneau réglé en MAJUSCULES ne change pas le texte de l’API',
      `${contoursUsine} contours dans les deux cas`,
      `usine ${contoursUsine} · panneau en majuscules ${contoursPanneauMaj}`,
      contoursUsine > 0 && contoursPanneauMaj === contoursUsine)
    j.cas('T9 · B3 · … et le réglage du dessinateur est RENDU intact après l’appel',
      'majuscules toujours true', String(majApres), majApres === true)
    j.cas('T9 · contre-preuve · « le texte de l’API hérite du panneau » doit TOMBER',
      'un nombre de contours différent sous le réglage majuscules',
      `usine ${contoursUsine} · majuscules ${contoursPanneauMaj}`,
      contoursPanneauMaj !== contoursUsine, { contrePreuve: true })

    /**
     * ═══ B4 · L'EMPRUNT DE CALQUE REND LA SÉLECTION MULTIPLE ═══
     *
     * `LayerStack.setActive` retire de la sélection SECONDAIRE le calque qu'il
     * active (« le Primary n'est jamais aussi Secondary ») : un `dessin.texte`
     * visant un calque que l'utilisateur avait en sélection multiple l'en
     * sortait, et rendre le seul calque ACTIF ne le réparait pas.
     */
    // DEUX calques : `calques.creer` rend actif celui qu'il crée, et le Primary
    // ne se met pas en sélection secondaire (c'est la règle du ⌘clic). Le second
    // prend donc l'actif, et c'est le PREMIER qu'on met en multiple.
    const autreCalque = await appeler2('calques.creer', { nom: 'Cible' })
    await appeler2('calques.creer', { nom: 'Ailleurs' })
    const secondAvant = await page.evaluate((id) => window.__encre.calquesSecondaires(id), autreCalque.sortie?.id ?? 0)
    const texteAilleurs = await appeler2('dessin.texte', {
      cadre: CADRE_TEXTE, x: 500, y: 800, taille: 50, texte: 'ici', calqueId: autreCalque.sortie?.id,
    })
    const secondApres = await page.evaluate(() => window.__encre.calquesSecondaires())
    j.cas('T9 · prémisse · le calque visé est bien EN SÉLECTION MULTIPLE avant l’appel',
      'le calque « Cible » est dans les secondaires',
      JSON.stringify(secondAvant),
      Array.isArray(secondAvant) && secondAvant.includes(autreCalque.sortie?.id))
    j.cas('T9 · B4 · dessin.texte sur un calque en sélection multiple la REND intacte',
      'les mêmes secondaires après qu’avant',
      `${JSON.stringify(secondAvant)} → ${JSON.stringify(secondApres)} · pose ok ${texteAilleurs.ok}`,
      texteAilleurs.ok === true && JSON.stringify(secondAvant) === JSON.stringify(secondApres))
    j.cas('T9 · contre-preuve · « l’emprunt de calque mange la sélection multiple » doit TOMBER',
      'un secondaire perdu après la pose',
      `${secondAvant?.length} → ${secondApres?.length}`,
      JSON.stringify(secondAvant) !== JSON.stringify(secondApres), { contrePreuve: true })
    await appeler2('historique.annuler')

    /**
     * L'EFFACEMENT SUR LE DISQUE — la seconde moitié de la dette de T8.
     *
     * `remplacerDocument` (l'import d'un `.encre`) efface les trois clefs par
     * `markMetaApi(cle, undefined)`. Sans ce cas, cette ligne-là n'était jouée
     * par AUCUN banc : `?seed=1` coupe la persistance, donc l'oubli sur le
     * disque n'avait jamais été observé, seulement écrit.
     */
    /**
     * ⚠️ LE FICHIER EST CAPTURÉ AVANT LE PRESET (I1, revue finale) : un `.encre`
     * porte désormais le kit et le prompt, et un fichier qui les porte les
     * RAPPORTE. Exporter après `style.definir` ferait donc revenir « ocre » par
     * le fichier lui-même, et le cas conclurait à tort que l'oubli ne marche
     * pas. C'est le fichier SANS métas — un kit vide écrit dedans — qui prouve
     * l'effacement sur le disque.
     */
    const kitDuFichier = await appeler2('style.kit')
    const promptDuFichier = await appeler2('style.prompt')
    const b64SansKit = await page.evaluate(async () => {
      const E = window.__encre
      const exp = await E.encreExporter(false)
      return exp.ok === true ? E.encreOctets() : null
    })
    await appeler2('style.definir', { nom: 'ocre', brosse: 'plume', taille: 4, couleur: '#804000' })
    await appeler2('style.promptDefinir', { texte: 'À effacer par le remplacement.' })
    await page.waitForTimeout(1400)
    const avantRemplacement = await appeler2('style.kit')
    const importe = await page.evaluate(async (b64) => {
      if (b64 === null) return { etape: 'export', ok: false }
      const imp = await window.__encre.encreImporter(b64)
      return { etape: 'import', ok: imp.ok === true, refus: imp.refus }
    }, b64SansKit)
    await recharger()
    const apresRemplacement = await appeler2('style.kit')
    const promptApresRemplacement = await appeler2('style.prompt')
    j.cas('T9 · prémisse · le preset et le prompt étaient bien écrits AVANT le remplacement',
      'ocre présent', JSON.stringify(Object.keys(avantRemplacement.sortie?.presets ?? {})),
      avantRemplacement.sortie?.presets?.ocre !== undefined)
    /**
     * LA PROPRIÉTÉ EST CELLE DU FICHIER, PAS DU VIDE : le kit du bloc 2 n'est
     * jamais vide (les cas précédents y ont écrit), donc « kit vide » mesurerait
     * le hasard de l'ordre des cas. Ce qui doit tenir : après import PUIS
     * rechargement, le disque porte EXACTEMENT les métas du fichier — sans
     * « ocre », sans le prompt écrit après la capture.
     */
    const presetsDuFichier = Object.keys(kitDuFichier.sortie?.presets ?? {}).sort()
    const presetsApres = Object.keys(apresRemplacement.sortie?.presets ?? {}).sort()
    j.cas('T9 · un remplacement de document REMET les métas de la façade à celles du FICHIER, sur le disque',
      `presets ${JSON.stringify(presetsDuFichier)} sans « ocre » · prompt « ${promptDuFichier.sortie?.texte} » après import puis rechargement`,
      `étape ${importe.etape} · ok ${importe.ok} · presets ${JSON.stringify(presetsApres)} · ` +
        `prompt « ${promptApresRemplacement.sortie?.texte} »`,
      importe.ok === true && apresRemplacement.ok === true && !presetsDuFichier.includes('ocre') &&
        JSON.stringify(presetsApres) === JSON.stringify(presetsDuFichier) &&
        promptApresRemplacement.sortie.texte === promptDuFichier.sortie?.texte &&
        promptApresRemplacement.sortie.texte !== 'À effacer par le remplacement.')
    j.cas('T9 · contre-preuve · « la méta du document précédent revient au rechargement » doit TOMBER',
      'ocre encore là après import + rechargement',
      JSON.stringify(Object.keys(apresRemplacement.sortie?.presets ?? {})),
      apresRemplacement.sortie?.presets?.ocre !== undefined, { contrePreuve: true })

    j.cas('page saine', '0 erreur JS remontée',
      erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
