/**
 * BANC DU FILET DU TICKER (constat A57, trouvé par la tranche « restauration »).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * `Ticker._tick` de Pixi (8.19) ne redemande l'image suivante qu'APRÈS un
 * `update` abouti : la moindre exception levée pendant une frame — écouteur de
 * l'app, passe de rendu, utilitaire — arrêtait la boucle POUR TOUJOURS. Écran
 * figé, aucun message, les traits suivants entraient au document sans jamais
 * s'afficher. C'est ce qui rendait fatale l'erreur après restauration du
 * contexte (série A30). Mesuré sur la base (30/09) : levée DANS la passe de
 * rendu, l'exception laisse même le canvas VIDE — effacé, jamais redessiné —
 * et le trait déjà posé disparaît de l'écran.
 *
 * ═══════════════════ COMMENT ON FABRIQUE UNE EXCEPTION ═══════════════════
 *
 * De l'EXTÉRIEUR, par l'API publique de Pixi (`__encre.app`) — identique sur la
 * base et sur le correctif, aucun crochet de banc dans le code de l'app :
 *  - « écouteur » : un écouteur du ticker (priorité normale, donc AVANT la passe
 *    de rendu) qui lève ;
 *  - « rendu » : un conteneur de la scène dont `onRender` lève — DANS la passe
 *    de rendu de Pixi, avant le dessin ;
 *  - « dessin » : `renderer.geometry.draw` qui lève — en PLEIN dessin, état GL
 *    posé, lot en cours (le cas de l'atelier : `TypeError` dans une synchro) ;
 *  - « après l'image » : un écouteur de priorité UTILITY − 10, APRÈS la passe
 *    de rendu.
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 * L'ÉCRAN par capture (le trait posé APRÈS l'exception s'affiche-t-il ?), le
 * ticker (`lastTime` avance-t-il ?), la sonde `__encre.filet()`, le bandeau
 * `#filet` tel qu'on le VOIT (et combien de fois il est APPARU, par un
 * `MutationObserver` posé avant l'exception), la console (`[encre] exception…`)
 * et les `pageerror` (l'exception doit rester visible des bancs : UNE par
 * signature, jamais une par frame). Au ralenti, le nombre d'appels de
 * l'écouteur fautif sur 3 s dit si la boucle tourne à vide.
 *
 * Contre-preuves : le filet retiré de l'instance (`delete ticker.update`) → la
 * même exception fige l'écran ; `ticker.stop` neutralisé → la boucle à vide
 * repart à la cadence de l'écran, et la sonde de cadence doit le voir.
 *
 * § 5-6 — UNE EXCEPTION DANS UN FILTRE (garde A57, sondes reprises de la
 * relecture) : levée dans `geometry.draw` pendant que la pile de filtres de Pixi
 * est ouverte (`_filterStackIndex > 0`, entre `push` et `pop`), elle laissait un
 * élément périmé que chaque filtre suivant prenait pour parent. § 5 : le ruban
 * VIF translucide du Surligneur (un AlphaFilter) — le ruban du geste SUIVANT
 * doit tomber sous la pointe, et aucune texture de la piscine ne doit se perdre
 * (créations de `TexturePool` comptées). § 6 : deux conteneurs filtrés posés
 * par la page — leurs rectangles ne doivent pas bouger. Contre-preuves : la
 * remise à zéro défaite (l'indice remis par une micro-tâche, APRÈS le filet) →
 * 0 px sous la pointe ; le retour à la piscine neutralisé → une texture créée.
 *
 * Usage : ENCRE_URL=http://localhost:5476 npm run banc:filet-ticker (headless ;
 * `ENCRE_HEADED=1` rejoue au GPU réel).
 */

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? ''
const W = 1200
const H = 800
/** Luminance sous laquelle un px de capture compte comme ENCRE (papier ≈ 244). */
const LUM_ENCRE = 150
/** Une bande horizontale autour d'UN trait tracé en son milieu. */
const zone = (y) => ({ x: 450, y: y - 30, width: 300, height: 60 })
/** Appels de l'écouteur fautif tolérés sur 3 s au ralenti (un essai par seconde). */
const APPELS_RALENTI_MAX = 6

const dodo = (page, ms) => page.waitForTimeout(ms)

/** Px d'ENCRE d'une zone de l'écran, par capture. */
async function encre(page, clip) {
  const buf = await page.screenshot({ type: 'png', clip })
  return page.evaluate(
    async ([b64, seuil]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data
      let n = 0
      for (let i = 0; i < d.length; i += 4) if ((d[i] + d[i + 1] + d[i + 2]) / 3 < seuil) n++
      return n
    },
    [buf.toString('base64'), LUM_ENCRE],
  )
}

const tracer = (cdp, y) => geste(cdp, segment(480, y, 720, y, 24), { type: 'pen', pression: 0.8 })

async function stable(page) {
  await frame(page, 10)
  // Le fondu de naissance court sur l'horloge RÉELLE (leçon n°46).
  await dodo(page, 400)
}

/** Le ticker de Pixi avance-t-il ? */
async function vivant(page) {
  const t0 = await page.evaluate(() => window.__encre.app.ticker.lastTime)
  await dodo(page, 400)
  const t1 = await page.evaluate(() => window.__encre.app.ticker.lastTime)
  return t1 > t0
}

/** Ce que la page dit du filet et du bandeau — `filet: null` sur un build sans filet. */
const lire = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const el = document.getElementById('filet')
    const vu = el !== null && !el.hidden && el.getBoundingClientRect().width > 0
    return {
      filet: typeof E.filet === 'function' ? E.filet() : null,
      bandeau: vu,
      texte: el === null ? '' : `${document.getElementById('filet-texte')?.textContent ?? ''} ${document.getElementById('filet-compte')?.textContent ?? ''}`.trim(),
      apparitions: window.__a57.apparitions,
      demarre: E.app.ticker.started,
    }
  })

/** Ouvre une page, relève la console, pose l'observateur du bandeau, trace A. */
async function ouvrirScene() {
  const h = await ouvrir({ query: '?seed=1', base: BASE, w: W, h: H })
  const console_ = []
  h.page.on('console', (m) => {
    if (/\[encre\] (exception dans une frame|filet du ticker)/.test(m.text())) console_.push(m.text().slice(0, 140))
  })
  try {
    await h.page.evaluate(() => {
      window.__a57 = { apparitions: 0, appels: 0 }
      const el = document.getElementById('filet')
      if (el === null) return
      let cache = el.hidden
      new MutationObserver(() => {
        if (cache && !el.hidden) window.__a57.apparitions++
        cache = el.hidden
      }).observe(el, { attributes: true, attributeFilter: ['hidden'] })
    })
    await tracer(h.cdp, 300)
    await stable(h.page)
  } catch (e) {
    await h.fermer()
    throw e
  }
  return { ...h, console_ }
}

/** Une exception UNIQUE, levée à la frame suivante, au lieu dit. */
const injecterUneFois = (page, lieu) =>
  page.evaluate((ou) => {
    const E = window.__encre
    const t = E.app.ticker
    const msg = `A57 — exception injectée (${ou})`
    if (ou === 'écouteur') {
      const f = () => {
        t.remove(f)
        throw new Error(msg)
      }
      t.add(f)
    } else if (ou === 'rendu') {
      // Un conteneur VIDE (rien à dessiner) qui ne lève qu'une fois : on ne
      // touche pas à la liste des `onRender` pendant que Pixi la parcourt.
      const C = E.app.stage.constructor
      const c = new C()
      let fait = false
      c.onRender = () => {
        if (fait) return
        fait = true
        throw new Error(msg)
      }
      E.app.stage.addChild(c)
    } else {
      const g = E.app.renderer.geometry
      const orig = g.draw
      g.draw = function () {
        g.draw = orig
        throw new Error(msg)
      }
    }
  }, lieu)

/** Une exception À CHAQUE FRAME, avant (priorité normale) ou après l'image (UTILITY − 10). */
const injecterEnBoucle = (page, apresImage) =>
  page.evaluate((apres) => {
    const t = window.__encre.app.ticker
    window.__a57.fautif = () => {
      window.__a57.appels++
      throw new Error(`A57 — exception en boucle (${apres ? 'après' : 'avant'} l'image)`)
    }
    t.add(window.__a57.fautif, undefined, apres ? -60 : 0)
  }, apresImage)

const retirerFautif = (page) =>
  page.evaluate(() => {
    window.__encre.app.ticker.remove(window.__a57.fautif)
  })

/** Appels de l'écouteur fautif pendant 3 s réelles. */
async function appelsSur3s(page) {
  const a0 = await page.evaluate(() => window.__a57.appels)
  await dodo(page, 3000)
  const a1 = await page.evaluate(() => window.__a57.appels)
  return a1 - a0
}

/* ─────────────── § 5-6 : une exception DANS un filtre ─────────────── */

/** Px MARQUÉS (écart au papier 0xf7f5f0 > 30 sur un canal : translucides
 * compris) d'une bande écran — le ruban du Surligneur. */
async function marques(page, clip) {
  const buf = await page.screenshot({ type: 'png', clip })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    let n = 0
    for (let i = 0; i < d.length; i += 4) {
      if (Math.max(Math.abs(d[i] - 247), Math.abs(d[i + 1] - 245), Math.abs(d[i + 2] - 240)) > 30) n++
    }
    return n
  }, buf.toString('base64'))
}
const bandeRuban = (y) => ({ x: 280, y: y - 30, width: 440, height: 60 })

/**
 * Le module Pixi QUE L'APP UTILISE (même instance de `TexturePool`), repris de
 * l'URL servie par Vite — banc de serveur de dev uniquement.
 */
const pixiDeLaPage = `(async () => {
  const url = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /\\/pixi__js\\.js/.test(n))
  if (url === undefined) throw new Error('module pixi introuvable (banc prévu pour le serveur de dev)')
  return import(url)
})()`

/** Compte les textures CRÉÉES par la piscine (une texture perdue en fait créer une). */
const instrumenterPiscine = (page) =>
  page.evaluate(async (src) => {
    const PIXI = await eval(src)
    const P = PIXI.TexturePool
    window.__a57.creees = 0
    const orig = P.createTexture.bind(P)
    P.createTexture = (...a) => {
      window.__a57.creees++
      return orig(...a)
    }
  }, pixiDeLaPage)

/**
 * UNE exception dans `geometry.draw`, au premier dessin fait PILE DE FILTRES
 * OUVERTE. Sabotages (contre-preuves), joués APRÈS le filet par une
 * micro-tâche posée avant de lever : `pile` remet l'indice qu'avait la pile
 * (la remise à zéro défaite), `piscine` neutralise `returnTexture` le temps du
 * filet (le retour à la piscine défait).
 */
const injecterDansFiltre = (page, sabotage) =>
  page.evaluate(async ([sab, src]) => {
    const PIXI = sab === 'piscine' ? await eval(src) : null
    const R = window.__encre.app.renderer
    const g = R.geometry
    const orig = g.draw
    g.draw = function (...a) {
      const k = R.filter._filterStackIndex
      if (k > 0) {
        g.draw = orig
        window.__a57.pileALevee = k
        if (sab === 'pile') queueMicrotask(() => { R.filter._filterStackIndex = k })
        if (sab === 'piscine') {
          const rendre = PIXI.TexturePool.returnTexture
          PIXI.TexturePool.returnTexture = () => {}
          queueMicrotask(() => { PIXI.TexturePool.returnTexture = rendre })
        }
        throw new Error('A57 — exception injectée dans un filtre')
      }
      return orig.apply(this, a)
    }
  }, [sabotage, pixiDeLaPage])

/** Un ruban VIF du Surligneur, pointe tenue : les px marqués de sa bande. */
async function rubanVif(page, cdp, y) {
  await geste(cdp, segment(300, y, 700, y, 30, 0.8), { type: 'pen', pression: 0.8, sansRelache: true })
  await frame(page, 4)
  const n = await marques(page, bandeRuban(y))
  await relacher(cdp, 700, y)
  await frame(page, 6)
  await dodo(page, 300)
  return n
}

/** § 5 — le ruban translucide, avec ou sans sabotage. */
async function passageRuban(sabotage) {
  const h = await ouvrirScene()
  try {
    const { page, cdp } = h
    await choisirOutil(page, 'surligneur')
    await instrumenterPiscine(page)
    const a = await rubanVif(page, cdp, 180)
    const c0 = await page.evaluate(() => window.__a57.creees)
    await injecterDansFiltre(page, sabotage)
    const b = await rubanVif(page, cdp, 430)
    const c = await rubanVif(page, cdp, 560)
    await frame(page, 6)
    // `await` : le `finally` ferme le navigateur, la lecture doit finir avant.
    return await page.evaluate(([a0, b0, cc, k0]) => ({
      a: a0,
      b: b0,
      c: cc,
      creeesApres: window.__a57.creees - k0,
      pileALevee: window.__a57.pileALevee ?? 0,
      pileAuRepos: window.__encre.app.renderer.filter._filterStackIndex,
      filet: typeof window.__encre.filet === 'function' ? window.__encre.filet() : null,
    }), [a, b, c, c0])
  } finally {
    await h.fermer()
  }
}

/** § 6 — deux conteneurs filtrés posés par la page : centroïdes de leurs rectangles. */
async function passageFiltreGenerique(sabotage = null) {
  const h = await ouvrirScene()
  try {
    const { page } = h
    const centroide = async (canal) => {
      const buf = await page.screenshot({ type: 'png' })
      return page.evaluate(async ([b64, c]) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + b64
        await img.decode()
        const cv = document.createElement('canvas')
        cv.width = img.width
        cv.height = img.height
        const ctx = cv.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(img, 0, 0)
        const d = ctx.getImageData(0, 0, cv.width, cv.height).data
        let n = 0
        let sx = 0
        let sy = 0
        for (let i = 0; i < d.length; i += 4) {
          const ok = c === 'r' ? d[i] > 200 && d[i + 1] < 60 && d[i + 2] < 60 : d[i + 2] > 200 && d[i] < 60 && d[i + 1] < 60
          if (ok) {
            n++
            const p = i / 4
            sx += p % cv.width
            sy += Math.floor(p / cv.width)
          }
        }
        return n === 0 ? { n } : { n, x: Math.round(sx / n), y: Math.round(sy / n) }
      }, [buf.toString('base64'), canal])
    }
    await page.evaluate(async (src) => {
      const PIXI = await eval(src)
      const mk = (x, y, col) => {
        const c = new PIXI.Container()
        c.filters = [new PIXI.AlphaFilter({ alpha: 0.999 })]
        c.addChild(new PIXI.Graphics().rect(x, y, 120, 120).fill(col))
        window.__encre.app.stage.addChild(c)
      }
      mk(150, 150, 0xff0000)
      mk(600, 450, 0x0000ff)
    }, pixiDeLaPage)
    await frame(page, 6)
    const avant = { r: await centroide('r'), b: await centroide('b') }
    await injecterDansFiltre(page, sabotage)
    await frame(page, 10)
    await dodo(page, 300)
    const apres = { r: await centroide('r'), b: await centroide('b') }
    await frame(page, 30)
    const plusTard = { r: await centroide('r'), b: await centroide('b') }
    const f = await page.evaluate(() => (typeof window.__encre.filet === 'function' ? window.__encre.filet() : null))
    return { avant, apres, plusTard, filet: f, pileALevee: await page.evaluate(() => window.__a57.pileALevee ?? 0) }
  } finally {
    await h.fermer()
  }
}

/* ──────────────────────────────── le banc ──────────────────────────────── */

await jouer('BANC DU FILET DU TICKER — une exception dans une frame ne fige plus l’écran, se dit une fois, et ne fait pas tourner la boucle à vide', async (j) => {
  if (BASE === '') throw new Error('ENCRE_URL requis (jamais 5173 ni 4180)')

  /* ══ 1. UNE exception, aux trois endroits d'une frame ══ */
  for (const lieu of ['écouteur', 'rendu', 'dessin']) {
    const h = await ouvrirScene()
    try {
      const { page, cdp, erreurs, console_ } = h
      const a0 = await encre(page, zone(300))
      const l0 = await lire(page)
      j.cas(`${lieu} · prémisse : trait A à l’écran, ticker vivant, bandeau caché`, 'encre A > 500, vivant, bandeau caché',
        `encre A ${a0} · démarré ${l0.demarre} · bandeau ${l0.bandeau}`, a0 > 500 && l0.demarre && !l0.bandeau)

      await injecterUneFois(page, lieu)
      await frame(page, 6)
      await dodo(page, 300)
      const v = await vivant(page)
      await tracer(cdp, 400)
      await stable(page)
      const b = await encre(page, zone(400))
      const a1 = await encre(page, zone(300))
      const l1 = await lire(page)
      const pe = erreurs.filter((e) => e.includes('A57'))
      j.cas(`${lieu} · le rendu CONTINUE : ticker vivant, le trait posé après l’exception s’affiche, A intact`,
        `vivant, encre B > 500, encre A = ${a0}`, `vivant ${v} · encre B ${b} · encre A ${a1}`,
        v && b > 500 && a1 === a0)
      // Les CLÉS de libellé suivent le bandeau sans prose de T1b-2b (`9a2336c`) :
      // « ⚠ Erreur interne · dessin maintenu » et « ⚠ Affichage bloqué · réessai
      // chaque seconde » (main.ts, `signalerFilet`) — les mesures, elles, sont
      // inchangées (A103).
      j.cas(`${lieu} · l’exception est COMPTÉE, PUBLIÉE une fois (pageerror + console) et le bandeau APPARAÎT`,
        'filet.n 1, 1 pageerror, 1 ligne console, bandeau vu, 1 apparition, pas de ralenti',
        `filet ${JSON.stringify(l1.filet)} · pageerror ${JSON.stringify(pe)} · console ${console_.length} · bandeau ${l1.bandeau} « ${l1.texte} » · apparitions ${l1.apparitions}`,
        l1.filet !== null && l1.filet.n === 1 && !l1.filet.ralenti && pe.length === 1 && console_.length === 1 &&
          l1.bandeau && l1.apparitions === 1 && /dessin maintenu/.test(l1.texte))

      // La MÊME exception, une seconde fois : comptée, jamais republiée, le bandeau ne réapparaît pas.
      await injecterUneFois(page, lieu)
      await frame(page, 6)
      await dodo(page, 1300) // le compteur s'écrit au plus une fois par seconde
      const l2 = await lire(page)
      const pe2 = erreurs.filter((e) => e.includes('A57'))
      j.cas(`${lieu} · la même exception une 2e fois : comptée (×2), pas republiée, le bandeau n’apparaît pas une 2e fois`,
        'filet.n 2, toujours 1 pageerror, 1 apparition, « ×2 »',
        `filet.n ${l2.filet?.n} · pageerror ${pe2.length} · apparitions ${l2.apparitions} · « ${l2.texte} »`,
        l2.filet !== null && l2.filet.n === 2 && pe2.length === 1 && l2.apparitions === 1 && /×2/.test(l2.texte) && (await vivant(page)))
    } finally {
      await h.fermer()
    }
  }

  /* ══ 2. Une exception À CHAQUE FRAME, AVANT l'image — la boucle ralentit ══ */
  {
    const h = await ouvrirScene()
    try {
      const { page, cdp, erreurs, console_ } = h
      await injecterEnBoucle(page, false)
      await dodo(page, 2500)
      const l1 = await lire(page)
      const appels = await appelsSur3s(page)
      const pe = erreurs.filter((e) => e.includes('A57'))
      j.cas('boucle avant l’image · la boucle RALENTIT : ticker arrêté, ≈ 1 essai par seconde, publié UNE fois, bandeau « Affichage bloqué »',
        `ralenti, ticker arrêté, ≤ ${APPELS_RALENTI_MAX} appels sur 3 s, 1 pageerror, bandeau « Affichage bloqué »`,
        `filet ${JSON.stringify(l1.filet)} · démarré ${l1.demarre} · appels/3 s ${appels} · pageerror ${pe.length} · console ${console_.length} · « ${l1.texte} »`,
        l1.filet !== null && l1.filet.ralenti && !l1.demarre && appels >= 1 && appels <= APPELS_RALENTI_MAX && pe.length === 1 &&
          l1.bandeau && /Affichage bloqué/.test(l1.texte))

      await retirerFautif(page)
      await dodo(page, 1500)
      const l2 = await lire(page)
      await tracer(cdp, 400)
      await stable(page)
      const c = await encre(page, zone(400))
      j.cas('boucle avant l’image · la cause retirée, la cadence REVIENT seule et le trait suivant s’affiche',
        'ralenti false, ticker démarré, vivant, encre C > 500, bandeau « dessin maintenu »',
        `filet ${JSON.stringify(l2.filet)} · démarré ${l2.demarre} · encre C ${c} · « ${l2.texte} »`,
        l2.filet !== null && !l2.filet.ralenti && l2.demarre && (await vivant(page)) && c > 500 && /dessin maintenu/.test(l2.texte))

      // CONTRE-PREUVE : `ticker.stop` neutralisé — la boucle à vide repart à la
      // cadence de l'écran, et la sonde de cadence doit le voir. Elle n'a de sens
      // que si le filet a d'abord ralenti la boucle (sur une base sans filet, le
      // ticker est MORT : 0 appel, « ralenti » pour une mauvaise raison).
      if (l1.filet === null || !l1.filet.ralenti) {
        j.nonJoue('boucle avant l’image · contre-preuve de la cadence',
          'le filet n’a pas ralenti la boucle (build sans filet ?) — rejouer sur le correctif')
      } else {
        await page.evaluate(() => {
          window.__encre.app.ticker.stop = () => {}
        })
        await injecterEnBoucle(page, false)
        await dodo(page, 2500)
        const appelsSabotes = await appelsSur3s(page)
        j.cas('boucle avant l’image · sans arrêt du ticker, la boucle tourne à vide à la cadence de l’écran',
          `1 à ${APPELS_RALENTI_MAX} appels sur 3 s`, `appels/3 s ${appelsSabotes}`,
          appelsSabotes >= 1 && appelsSabotes <= APPELS_RALENTI_MAX, { contrePreuve: true })
      }
    } finally {
      await h.fermer()
    }
  }

  /* ══ 3. Une exception À CHAQUE FRAME, APRÈS l'image — rien ne ralentit ══ */
  {
    const h = await ouvrirScene()
    try {
      const { page, cdp, erreurs } = h
      await injecterEnBoucle(page, true)
      await dodo(page, 2500)
      const appels = await appelsSur3s(page)
      await tracer(cdp, 400)
      await stable(page)
      const d = await encre(page, zone(400))
      const l1 = await lire(page)
      const pe = erreurs.filter((e) => e.includes('A57'))
      j.cas('boucle après l’image · l’écran VIT à pleine cadence (pas de ralenti), le trait s’affiche, publié UNE fois',
        `ralenti false, ticker démarré, > ${APPELS_RALENTI_MAX * 3} appels sur 3 s, encre D > 500, 1 pageerror, n qui grandit`,
        `filet ${JSON.stringify(l1.filet)} · démarré ${l1.demarre} · appels/3 s ${appels} · encre D ${d} · pageerror ${pe.length}`,
        l1.filet !== null && !l1.filet.ralenti && l1.demarre && appels > APPELS_RALENTI_MAX * 3 && d > 500 && pe.length === 1 && l1.filet.n > 10)
      await retirerFautif(page)
    } finally {
      await h.fermer()
    }
  }

  /* ══ 4. CONTRE-PREUVE — le filet retiré de l'instance, l'écran se fige ══ */
  {
    const h = await ouvrirScene()
    try {
      const { page, cdp } = h
      await page.evaluate(() => {
        delete window.__encre.app.ticker.update
      })
      await injecterUneFois(page, 'écouteur')
      await frame(page, 6)
      await dodo(page, 300)
      const v = await vivant(page)
      await tracer(cdp, 400)
      await stable(page)
      const b = await encre(page, zone(400))
      j.cas('sans le filet (méthode de Pixi rendue), la même exception fige l’écran', 'vivant, encre B > 500',
        `vivant ${v} · encre B ${b}`, v && b > 500, { contrePreuve: true })
    } finally {
      await h.fermer()
    }
  }

  /* ══ 5. Une exception DANS un filtre — le ruban vif translucide (Surligneur) ══ */
  {
    const p = await passageRuban(null)
    const vu = (q) => `ruban A ${q.a} · ruban C ${q.c} · pile levée à ${q.pileALevee}, au repos ${q.pileAuRepos} · textures créées après ${q.creeesApres} · filet ${JSON.stringify(q.filet)}`
    j.cas('filtre · prémisse : le ruban du Surligneur est à l’écran, l’exception a été levée PILE DE FILTRES OUVERTE',
      'ruban A > 3000 px, pile ≥ 1 à la levée, filet.n ≥ 1', vu(p), p.a > 3000 && p.pileALevee > 0 && p.filet !== null && p.filet.n >= 1)
    j.cas('filtre · le ruban du geste SUIVANT tombe sous la pointe (la pile est refermée)',
      `ruban C ≥ 90 % du ruban A, pile au repos 0`, vu(p), p.c >= 0.9 * p.a && p.pileAuRepos === 0)
    // « Rien de créé » ne vaut que si le rendu a CONTINUÉ : un ticker mort ne crée rien non plus.
    const rienPerdu = (q) => q.creeesApres === 0 && q.filet !== null && q.c >= 0.9 * q.a
    j.cas('filtre · aucune texture de la piscine perdue (rien de créé après l’exception, le rendu ayant continué)',
      '0 texture créée, ruban C ≥ 90 % du ruban A', vu(p), rienPerdu(p))
    const sp = await passageRuban('pile')
    j.cas('filtre · sans la remise à zéro de la pile, le ruban suivant n’est plus sous la pointe', 'ruban C ≥ 90 % du ruban A',
      vu(sp), sp.c >= 0.9 * sp.a, { contrePreuve: true })
    const sq = await passageRuban('piscine')
    if (sq.filet === null || sq.c < 0.9 * sq.a) {
      j.nonJoue('filtre · contre-preuve du retour à la piscine',
        `le rendu n’a pas continué après l’exception (build sans filet ?) — rejouer sur le correctif · ${vu(sq)}`)
    } else {
      j.cas('filtre · sans le retour à la piscine, une texture est perdue (une autre est créée)', '0 texture créée',
        vu(sq), rienPerdu(sq), { contrePreuve: true })
    }
  }

  /* ══ 6. Une exception DANS un filtre — deux conteneurs filtrés quelconques ══ */
  {
    const pareil = (u, v) => u.n > 0 && v.n > 0 && Math.abs(u.x - v.x) <= 1 && Math.abs(u.y - v.y) <= 1
    const vu = (q) => `avant ${JSON.stringify(q.avant)} · après ${JSON.stringify(q.apres)} · 30 frames plus tard ${JSON.stringify(q.plusTard)} · pile levée à ${q.pileALevee} · filet.n ${q.filet?.n}`
    const immobiles = (q) =>
      pareil(q.avant.r, q.apres.r) && pareil(q.avant.b, q.apres.b) && pareil(q.avant.r, q.plusTard.r) && pareil(q.avant.b, q.plusTard.b) &&
      q.filet !== null && q.filet.n >= 1
    const g = await passageFiltreGenerique()
    j.cas('filtre générique · prémisse : deux rectangles filtrés à l’écran, exception levée pile ouverte',
      'rouge et bleu > 1000 px, pile ≥ 1 à la levée', vu(g), g.avant.r.n > 1000 && g.avant.b.n > 1000 && g.pileALevee > 0)
    j.cas('filtre générique · les deux rectangles ne bougent pas (±1 px), tout de suite et 30 frames plus tard',
      'centroïdes identiques à ±1 px, filet.n ≥ 1', vu(g), immobiles(g))
    const gs = await passageFiltreGenerique('pile')
    j.cas('filtre générique · sans la remise à zéro de la pile, les rectangles filtrés se décalent',
      'centroïdes identiques à ±1 px', vu(gs), immobiles(gs), { contrePreuve: true })
  }
})
