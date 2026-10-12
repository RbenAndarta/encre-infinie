/**
 * BANC DE L'ÉCRITURE REFUSÉE — une transaction avortée ne doit PAS perdre de
 * traits en silence.
 *
 * ⚠️ CE QU'IL MESURE, et où il le lit. L'oracle final est LE DISQUE : le
 * document RECHARGÉ, compté et empreinté (`galerieDoc()`). Tout le reste —
 * transactions, `put`, bandeau — n'est là que pour établir que la scène est
 * bien celle qu'on croit. Un banc qui s'arrêterait aux compteurs internes
 * dirait « la file a été reprise » sans jamais prouver que l'encre est arrivée.
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * `Persistence.flush()` vide `dirty` SYNCHRONEMENT après avoir émis ses `put`,
 * donc AVANT que la transaction ait commité ; et le chemin DÉBOUNCÉ — celui de
 * 99 % des écritures — n'installait aucun gestionnaire d'échec. Une transaction
 * avortée (quota atteint, éviction de stockage, base abîmée) perdait donc son
 * lot DÉFINITIVEMENT : plus rien ne le marquait, la prochaine écriture ne
 * portait que les traits suivants. Mesuré avant correctif : **65 traits en
 * mémoire, 45 sur le disque après rechargement**, et pas un message — ni
 * bandeau, ni console, ni `pageerror`.
 *
 * ═══════════════════ COMMENT ON FABRIQUE UN REFUS ═══════════════════
 *
 * En appelant `transaction.abort()` depuis la page, au moment du premier `put`
 * d'un lot. C'est exactement ce que produit un quota atteint, et c'est le seul
 * moyen d'exercer ce chemin sans remplir IndexedDB pour de bon.
 *
 * ⚠️ La sonde enveloppe `IDBDatabase.prototype.transaction` et écoute par
 * `addEventListener`, JAMAIS par `tx.oncomplete` : `persist.flushNow()` écrit
 * ces propriétés-là, et une sonde qui les écraserait casserait le code qu'elle
 * observe.
 *
 * ⚠️ Ce banc tourne SANS `?seed=` — c'est la seule façon d'avoir une
 * persistance vivante. Le contexte Playwright fournit une IndexedDB VIERGE et
 * ÉPHÉMÈRE ; le document de Reda vit dans son profil Chrome et n'est jamais
 * touché.
 */

import { chromium } from 'playwright-core'

import { frame, jouer } from './harnais.mjs'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** Le lot SAIN de départ : il prouve que le chemin d'écriture marche avant
 * qu'on le sabote. */
const LOT_SAIN = 40
/** Le lot SACRIFIÉ : c'est lui que la transaction avortée emporte. C'est le
 * nombre qui doit revenir. */
const LOT_AVORTE = 20
/** Le lot qui SUIT : sans lui, on ne saurait pas distinguer « le lot est
 * revenu » de « rien n'a jamais été écrit ». */
const LOT_SUIVANT = 5
/** Débounce de `persist` (`persist.ts`), en ms. Le banc attend TOUJOURS plus
 * que lui avant de conclure : conclure plus tôt mesurerait le minuteur. */
const DEBOUNCE_MS = 800
/** Le compte que le DISQUE rendait AVANT le correctif — le sabotage naturel,
 * gravé pour que la contre-preuve n°2 ait un chiffre et pas une impression. */
const DISQUE_AVANT_CORRECTIF = LOT_SAIN + LOT_SUIVANT

/* ─────────────────────────────── outillage ─────────────────────────────── */

async function ouvrirPersistant(nav) {
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  const erreurs = []
  const journalPage = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  page.on('console', (m) => journalPage.push(m.text()))
  // SANS `?seed=` : c'est la persistance qu'on mesure.
  await page.goto(BASE, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  await instrumenter(page)
  await frame(page, 6)
  return { ctx, page, erreurs, journalPage }
}

/** L'INSTRUMENT : IndexedDB observée depuis la page, et un avortement ARMABLE. */
const instrumenter = (page) =>
  page.evaluate(() => {
    window.__m = { tx: [], sabotage: 0, ouvertureRefusee: false }
    const origTx = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (...a) {
      const t = origTx.apply(this, a)
      const rec = { t0: performance.now(), mode: a[1] ?? 'readonly', puts: 0, etat: 'en cours' }
      window.__m.tx.push(rec)
      Object.defineProperty(t, '__rec', { value: rec, enumerable: false })
      t.addEventListener('complete', () => { rec.etat = 'complete' })
      t.addEventListener('error', () => { rec.etat = 'ERROR' })
      t.addEventListener('abort', () => { rec.etat = 'ABORT' })
      return t
    }
    const origPut = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...a) {
      const r = this.transaction.__rec
      if (r) r.puts++
      const res = origPut.apply(this, a)
      if (window.__m.sabotage > 0 && r && r.mode === 'readwrite') {
        window.__m.sabotage--
        // `queueMicrotask` : avorter DANS le `put` casserait la boucle d'émission
        // du lot, et on mesurerait une transaction tronquée au lieu d'une
        // transaction refusée.
        queueMicrotask(() => { try { this.transaction.abort() } catch { /* déjà finie */ } })
      }
      return res
    }
  })

const transactions = (page) => page.evaluate(() => window.__m.tx.map((t) => ({ puts: t.puts, etat: t.etat })))
/** Arme `n` refus CONSÉCUTIFS. Compté et non booléen : un seul refus est démenti
 * 800 ms plus tard par sa propre reprise, et le message transitoire ne vit alors
 * pas assez longtemps pour qu'on puisse lui superposer quoi que ce soit. */
const armerSabotage = (page, n = 1) => page.evaluate((k) => { window.__m.sabotage = k }, n)

/** Saboter l'OUVERTURE de base : c'est le seul chemin qui mène à la panne
 * FATALE (`changerBaseDocument` échoue, la base précédente ne se rouvre pas
 * non plus, `persist.enabled` tombe). Sans lui, la préséance des deux niveaux
 * de bandeau ne serait qu'une lecture de code. */
const refuserOuvertures = (page) =>
  page.evaluate(() => {
    const orig = indexedDB.open.bind(indexedDB)
    indexedDB.open = function (...a) {
      const req = orig(...a)
      // On laisse la requête partir, puis on la fait ÉCHOUER : `persist.init`
      // écoute `onerror`, et c'est ce chemin-là qu'on veut exercer, pas une
      // exception synchrone qui court-circuiterait le `catch` de la bascule.
      queueMicrotask(() => {
        const ev = new Event('error')
        Object.defineProperty(req, 'error', { value: new DOMException('base refusée (banc)', 'UnknownError'), configurable: true })
        req.dispatchEvent(ev)
      })
      return req
    }
  })

/** Le DOCUMENT, en mémoire. */
const doc = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    return {
      vivants: E.strokes.filter((s) => !s.deleted).map((s) => s.id),
      effaces: E.strokes.filter((s) => s.deleted).map((s) => s.id),
      empreinte: E.galerieDoc().empreinte,
    }
  })

/** LE BANDEAU — l'état que l'utilisateur VOIT, lu dans le DOM et pas dans une
 * variable : un indicateur qui existe sans être visible est le défaut n°93. */
const bandeau = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('sans-sauvegarde')
    return {
      present: el !== null,
      visible: el !== null && el.hidden === false,
      couloir: document.body.classList.contains('sans-sauvegarde'),
      texte: el === null ? '' : (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
    }
  })

/**
 * GUETTE LE BANDEAU pendant `ms`, et rend le PREMIER état visible aperçu.
 *
 * ⚠️ Le message transitoire est, par construction, TRANSITOIRE : il s'affiche au
 * refus et s'efface dès qu'une écriture repasse — soit ~800 ms plus tard, sur
 * le minuteur ré-armé par la reprise. Une lecture unique prise après ce délai le
 * rate, et le banc conclut « le refus n'a rien annoncé » alors qu'il a annoncé
 * puis démenti. Première écriture de ce cas : exactement cette erreur, deux
 * cas KO pour un correctif qui marchait.
 *
 * On guette donc, et on rend AUSSI l'état final : les deux moments sont deux
 * questions (n°117 — « a-t-il parlé ? » et « s'est-il tu ? »).
 */
async function guetterBandeau(page, ms = 3000) {
  const t0 = Date.now()
  let vu = null
  while (Date.now() - t0 < ms) {
    const b = await bandeau(page)
    if (b.visible && vu === null) vu = b
    await page.waitForTimeout(50)
  }
  return { vu, final: await bandeau(page) }
}

async function tracer(page, n, y0) {
  await page.evaluate(
    async ([nb, y]) => {
      const c = document.querySelector('canvas')
      const env = (type, id, x, yy) =>
        c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'pen', clientX: x, clientY: yy, buttons: type === 'pointerup' ? 0 : 1, button: 0, pressure: 0.7, isPrimary: true, bubbles: true, cancelable: true }))
      for (let i = 0; i < nb; i++) {
        const x = 300 + (i % 20) * 30
        const yy = y + Math.floor(i / 20) * 20
        env('pointerdown', 1, x, yy)
        env('pointermove', 1, x + 8, yy)
        env('pointermove', 1, x + 16, yy)
        env('pointerup', 1, x + 16, yy)
      }
    },
    [n, y0],
  )
  await frame(page, 4)
}

/** Recharge et rend ce que le DISQUE contient. */
async function relire(page) {
  await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 60000 })
  await frame(page, 15)
  return doc(page)
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DE L’ÉCRITURE REFUSÉE — un refus de la base ne perd rien, et il le DIT', async (j) => {
  const nav = await chromium.launch({ executablePath: CHROME, headless: true })
  try {
    /* ══ SCÉNARIO PRINCIPAL — un avortement, une reprise, un rechargement ══ */
    const { ctx, page, erreurs, journalPage } = await ouvrirPersistant(nav)
    let disque = null
    let memoire = null
    let bandeauApres = null
    let txAvorte = null
    let txApres = []
    try {
      // 0) AU REPOS — l'AUTRE POLARITÉ (n°117, garde adverse, constat parqué
      // n°5). Sans elle, un build qui crierait au loup à chaque écriture
      // passerait tous les cas suivants : ils ne savent que dire « le bandeau
      // est là », jamais « il n'y est pas quand il ne doit pas y être ».
      const reposAvant = await bandeau(page)
      await tracer(page, LOT_SAIN, 200)
      await page.waitForTimeout(DEBOUNCE_MS + 1200)
      const reposApres = await bandeau(page)
      j.cas(
        'au REPOS, sans le moindre refus, le bandeau reste CACHÉ',
        'bandeau masqué avant ET après une écriture parfaitement normale',
        `avant : visible ${reposAvant.visible} · après ${LOT_SAIN} traits écrits : visible ${reposApres.visible} · couloir ${reposApres.couloir}`,
        reposAvant.visible === false && reposApres.visible === false && reposApres.couloir === false,
      )

      // 1) LE LOT SAIN — la prémisse : le chemin d'écriture marche.
      const txSain = await transactions(page)
      j.cas(
        'prémisse · le chemin d’écriture marche AVANT tout sabotage',
        `au moins une transaction « complete » portant ≥ ${LOT_SAIN} put`,
        JSON.stringify(txSain),
        txSain.some((t) => t.etat === 'complete' && t.puts >= LOT_SAIN),
      )

      // 2) LE LOT SACRIFIÉ — armé, tracé, et la transaction avorte.
      const avant = await transactions(page)
      await armerSabotage(page)
      await tracer(page, LOT_AVORTE, 260)
      // On GUETTE pendant que le refus puis la reprise se jouent : le message
      // transitoire vit entre les deux, et il ne dure que le temps du débounce.
      const guet = await guetterBandeau(page, DEBOUNCE_MS + 2200)
      const apres = await transactions(page)
      txAvorte = apres.slice(avant.length).find((t) => t.etat === 'ABORT') ?? null
      j.cas(
        'prémisse · la transaction a bien ÉTÉ REFUSÉE, et elle portait le lot entier',
        `un « ABORT » portant ≥ ${LOT_AVORTE} put`,
        txAvorte === null ? `aucun ABORT — ${JSON.stringify(apres.slice(avant.length))}` : JSON.stringify(txAvorte),
        txAvorte !== null && txAvorte.puts >= LOT_AVORTE,
      )

      // 3) LE BANDEAU — ce que Reda voit.
      bandeauApres = guet.vu ?? { present: true, visible: false, couloir: false, texte: '(jamais aperçu)' }
      j.cas(
        'le refus est ANNONCÉ — le bandeau est visible et nomme la cause',
        'bandeau dévoilé, couloir du body armé, texte mentionnant l’échec de l’écriture',
        JSON.stringify(bandeauApres),
        bandeauApres.visible === true && bandeauApres.couloir === true && /écriture (?:refusée|a échoué)/i.test(bandeauApres.texte),
      )
      // ⚠️ LE MESSAGE DIT LA VÉRITÉ, et c'est un cas à part (garde adverse,
      // bloquant n°1) : la première version affichait « ton travail n'est plus
      // sauvegardé — exporte, puis recharge » pendant que le même run mesurait
      // 65 traits sur 65 sur le disque. Une phrase fausse au moment où elle
      // s'affiche est pire qu'un silence : elle envoie l'utilisateur réparer ce
      // qui n'est pas cassé, et elle use l'alarme pour la fois où elle comptera.
      j.cas(
        'le message est TRANSITOIRE : il dit que le travail est là, et n’ordonne pas de recharger',
        'le texte dit « reprise » et « ton travail est là », sans état fatal de sauvegarde',
        bandeauApres.texte,
        /repris/i.test(bandeauApres.texte) &&
        /ton travail est là|travail conservé/i.test(bandeauApres.texte) &&
          !/sauvegarde suspendue|stockage indisponible/i.test(bandeauApres.texte) &&
          !/n'est plus sauvegardé/i.test(bandeauApres.texte),
      )
      j.cas(
        'le refus laisse une trace en CONSOLE, avec le compte repris',
        'une ligne « écriture refusée » citant le nombre de traits remis en file',
        journalPage.filter((l) => l.includes('écriture refusée')).slice(-1)[0] ?? '(aucune)',
        journalPage.some((l) => l.includes('écriture refusée') && l.includes('remis en file')),
      )

      // 4) LA REPRISE — le lot revient tout seul, sans qu'on dessine.
      const reprise = (await transactions(page)).slice(avant.length).filter((t) => t.etat === 'complete')
      j.cas(
        'le lot refusé est REPRIS sans nouvelle action de l’utilisateur',
        `une transaction « complete » postérieure à l’ABORT, portant ≥ ${LOT_AVORTE} put`,
        JSON.stringify(reprise),
        reprise.some((t) => t.puts >= LOT_AVORTE),
      )

      // 4bis) LE CALME REVIENT — le bandeau transitoire doit SE RETIRER. Un état
      // qui s'affiche doit pouvoir disparaître quand il cesse d'être vrai
      // (règle UX de Reda), sinon c'est du bruit permanent.
      const bandeauCalme = guet.final
      // ⚠️ La condition « il a ÉTÉ vu » fait partie de l'assertion : sans elle, un
      // build qui n'afficherait JAMAIS rien passerait ce cas (leçon n°101 — un
      // prédicat vrai sur un ensemble vide, et toujours dans le sens flatteur).
      j.cas(
        'quand une écriture repasse, le message transitoire S’EFFACE',
        'le bandeau a été VU, puis il est de nouveau masqué après la reprise',
        `vu ${guet.vu !== null} · final visible ${bandeauCalme.visible} · couloir ${bandeauCalme.couloir}`,
        guet.vu !== null && bandeauCalme.visible === false && bandeauCalme.couloir === false,
      )

      // 5) LE LOT SUIVANT, puis LE DISQUE — l'oracle.
      await tracer(page, LOT_SUIVANT, 320)
      await page.waitForTimeout(DEBOUNCE_MS + 1200)
      txApres = await transactions(page)
      memoire = await doc(page)
      disque = await relire(page)
      j.cas(
        'AU RECHARGEMENT, le disque porte TOUT ce que la mémoire portait',
        `${LOT_SAIN + LOT_AVORTE + LOT_SUIVANT} traits attendus, même empreinte`,
        `mémoire ${memoire.vivants.length} (${memoire.empreinte}) → disque ${disque.vivants.length} (${disque.empreinte})`,
        disque.vivants.length === memoire.vivants.length && disque.empreinte === memoire.empreinte,
      )
      // La POLARITÉ INVERSE, comptée à part (leçon n°117) : « rien n'a été
      // perdu » et « rien n'a été inventé » ne se somment pas.
      const manquants = memoire.vivants.filter((i) => !disque.vivants.includes(i))
      const surnumeraires = disque.vivants.filter((i) => !memoire.vivants.includes(i))
      j.cas(
        'le disque n’a NI perdu NI inventé de trait (par ensembles d’ids)',
        '0 manquant, 0 surnuméraire',
        `manquants ${JSON.stringify(manquants.slice(0, 8))} · surnuméraires ${JSON.stringify(surnumeraires.slice(0, 8))}`,
        manquants.length === 0 && surnumeraires.length === 0,
      )

      /* ── CONTRE-PREUVES ── */
      j.cas(
        'contre-preuve n°1 · un refus de la base passe inaperçu',
        'le bandeau reste caché après l’avortement',
        `visible ${bandeauApres.visible} · couloir ${bandeauApres.couloir}`,
        bandeauApres.visible === false && bandeauApres.couloir === false,
        { contrePreuve: true },
      )
      j.cas(
        `contre-preuve n°2 · après un refus, le disque en est réduit au compte d’AVANT le correctif`,
        `${DISQUE_AVANT_CORRECTIF} traits sur le disque (le lot refusé perdu)`,
        `${disque.vivants.length} traits`,
        disque.vivants.length === DISQUE_AVANT_CORRECTIF,
        { contrePreuve: true },
      )
    } finally {
      await ctx.close()
    }

    /* ══ IDEMPOTENCE — deux refus qui s'enchaînent ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, 20, 200)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1000)
        await armerSabotage(s.page)
        await tracer(s.page, 15, 260)
        await s.page.waitForTimeout(DEBOUNCE_MS + 600)
        // Second refus, sur la REPRISE elle-même : c'est le cas qui compose.
        await armerSabotage(s.page)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1500)
        await tracer(s.page, 5, 320)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1500)
        const mem = await doc(s.page)
        // ⚠️ LES TRANSACTIONS SE LISENT AVANT LE RECHARGEMENT : `relire` remet la
        // page à neuf, donc l'instrument avec. Lu après, `window.__m` n'existe
        // plus et le cas rendait une exception au lieu d'un verdict.
        const etats = (await transactions(s.page)).map((t) => t.etat)
        const dsk = await relire(s.page)
        j.cas(
          'prémisse · DEUX refus se sont bien enchaînés',
          'au moins 2 « ABORT »',
          `états : ${JSON.stringify(etats)}`,
          etats.filter((e) => e === 'ABORT').length >= 2,
        )
        j.cas(
          'deux refus qui s’enchaînent ne perdent rien de plus',
          '40 traits attendus, même empreinte qu’en mémoire',
          `mémoire ${mem.vivants.length} (${mem.empreinte}) → disque ${dsk.vivants.length} (${dsk.empreinte})`,
          dsk.vivants.length === mem.vivants.length && dsk.empreinte === mem.empreinte,
        )
      } finally {
        await s.ctx.close()
      }
    }

    /* ══ LE TRAIT SUPPRIMÉ AU MOMENT DU REFUS ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, 12, 200)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1000)
        await armerSabotage(s.page)
        await tracer(s.page, 8, 260)
        // ⌘Z AVANT que le minuteur ne tire : le dernier trait est marqué
        // supprimé et il fait DONC partie du lot que la transaction va refuser.
        // Le déterminisme vient de là — pas d'attente à la milliseconde près.
        await s.page.keyboard.press('Meta+z')
        await frame(s.page, 4)
        const memAvant = await doc(s.page)
        await s.page.waitForTimeout(DEBOUNCE_MS + 2500)
        const mem = await doc(s.page)
        const dsk = await relire(s.page)
        j.cas(
          'prémisse · un trait a bien été SUPPRIMÉ dans le lot refusé',
          'au moins 1 trait effacé en mémoire',
          `effacés ${JSON.stringify(memAvant.effaces)}`,
          memAvant.effaces.length >= 1,
        )
        j.cas(
          'un trait supprimé au moment du refus n’est pas RESSUSCITÉ par la reprise',
          'le disque porte exactement les vivants de la mémoire',
          `mémoire ${mem.vivants.length} (${mem.empreinte}) → disque ${dsk.vivants.length} (${dsk.empreinte})`,
          dsk.vivants.length === mem.vivants.length && dsk.empreinte === mem.empreinte,
        )
      } finally {
        await s.ctx.close()
      }
    }

    /* ══ LE DÉBOUNCE N'A PAS BOUGÉ D'UN CHEVEU (la mesure 2b) ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await s.page.evaluate(() => {
          window.__f = []
          const b = (t) => { window.__f.push(t); if (window.__f.length < 20000) requestAnimationFrame(b) }
          requestAnimationFrame(b)
        })
        const avant = (await transactions(s.page)).length
        // Un tracé CONTINU : aucune pause de 800 ms, donc aucune écriture — le
        // débounce est un RESET, pas un plafond. C'est la mesure du pari 2b, et
        // ce correctif ne doit pas la déplacer.
        const t0 = Date.now()
        for (let k = 0; k < 12; k++) await tracer(s.page, 20, 200 + k * 12)
        const duree = Date.now() - t0
        const pendant = (await transactions(s.page)).length - avant
        await s.page.waitForTimeout(DEBOUNCE_MS + 1500)
        const total = (await transactions(s.page)).slice(avant)
        const gaps = await s.page.evaluate(() => {
          const f = window.__f, g = []
          for (let i = 1; i < f.length; i++) g.push(f[i] - f[i - 1])
          const t = g.slice().sort((a, b) => a - b)
          return { n: f.length, med: t.length ? +t[t.length >> 1].toFixed(1) : null, max: t.length ? +t[t.length - 1].toFixed(1) : null, sup33: g.filter((v) => v > 33).length }
        })
        j.cas(
          'le débounce reste un RESET : un tracé continu n’écrit RIEN',
          '0 transaction pendant le tracé',
          `${pendant} transaction(s) pendant ${duree} ms de tracé continu (240 traits)`,
          pendant === 0,
        )
        j.cas(
          'et le flush qui suit reste UNIQUE et hors du ticker',
          '1 transaction « complete », 0 frame > 33 ms',
          `${total.length} transaction(s) ${JSON.stringify(total)} · frames ${gaps.n} · médiane ${gaps.med} ms · max ${gaps.max} ms · > 33 ms : ${gaps.sup33}`,
          total.length === 1 && total[0].etat === 'complete' && gaps.sup33 === 0,
        )
      } finally {
        await s.ctx.close()
      }
    }

    /* ══ PRÉSÉANCE — une panne FATALE écrase un message TRANSITOIRE ══ */
    {
      const s2 = await ouvrirPersistant(nav)
      try {
        await tracer(s2.page, 12, 200)
        await s2.page.waitForTimeout(DEBOUNCE_MS + 1000)
        // Quatre refus d'affilée : le message transitoire tient le temps qu'on
        // lui superpose la panne fatale.
        await armerSabotage(s2.page, 4)
        await tracer(s2.page, 6, 260)
        await s2.page.waitForTimeout(DEBOUNCE_MS + 400)
        const transitoire = await bandeau(s2.page)
        // La panne FATALE : la base ne s'ouvre plus, ni la nouvelle ni l'ancienne.
        await refuserOuvertures(s2.page)
        const bascule = await s2.page.evaluate(() =>
          window.__encre.galerieOps.nouveau().then(() => 'ok').catch((e) => 'ERREUR ' + e),
        )
        await frame(s2.page, 10)
        const fatal = await bandeau(s2.page)
        j.cas(
          'prémisse · un message TRANSITOIRE était bien affiché avant la panne',
          'bandeau visible, texte « a été reprise »',
          `visible ${transitoire.visible} · « ${transitoire.texte.slice(0, 70)} »`,
          transitoire.visible === true && /repris/i.test(transitoire.texte),
        )
        j.cas(
          'une panne FATALE ÉCRASE le message transitoire (elle n’est pas avalée par lui)',
          'le bandeau nomme l’état fatal, sa cause et la sortie proposée',
          `bascule ${bascule} · « ${fatal.texte.slice(0, 90)} »`,
          fatal.visible === true &&
            ((/sauvegarde suspendue/i.test(fatal.texte) && /stockage indisponible/i.test(fatal.texte)) ||
              (/n'est plus sauvegardé/i.test(fatal.texte) && /base/i.test(fatal.texte))) &&
            /exporter maintenant|exporte/i.test(fatal.texte),
        )
      } finally {
        await s2.ctx.close()
      }
    }

    j.cas(
      'aucune erreur de page pendant le scénario principal',
      '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '),
      erreurs.length === 0,
    )
  } finally {
    await nav.close()
  }
})
