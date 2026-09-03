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

    j.cas('page saine', '0 erreur JS remontée',
      erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
