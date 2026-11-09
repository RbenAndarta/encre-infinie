/**
 * BANC DES PANNES DE PERSISTANCE MUETTES (11A-1, pannes b et c).
 *
 * ⚠️ CE QU'IL NE COUVRE PAS, ET POURQUOI. La panne (a) — l'écriture DÉBOUNCÉE
 * refusée par la base (quota) — est déjà tenue par `banc-ecriture-refusee.mjs`,
 * qui la sabote au `put` et va lire LE DISQUE après rechargement. La rejouer ici
 * serait un second banc sur la même mécanique, avec le risque que les deux
 * divergent (leçon n°96 : deux copies qui avaient déjà divergé). Ce banc-ci ne
 * traite que les deux pannes que rien n'exerçait :
 *
 *   §1  `db.transaction()` JETTE en synchrone (connexion fermée par le
 *       navigateur). Le jet part d'un `setTimeout` : sans garde, l'exception
 *       n'a aucun appelant, et le trait suivant la rejoue. Boucle MUETTE.
 *   §2  L'événement `close` de la connexion n'était écouté par personne : la
 *       panne n'était apprise qu'à l'écriture suivante, 800 ms plus tard.
 *   §3  `openDb` sans `onblocked` — À LA BASCULE : la promesse ne se règle
 *       jamais, `occupe` reste vrai, la Galerie ne se referme plus.
 *   §4  Le même défaut AU DÉMARRAGE : `await` de top-level jamais réglé,
 *       l'évaluation du module se suspend — l'application ne démarre PAS.
 *   §5  La COMPACTION du chargement qui jette : elle n'a AUCUNE file de reprise,
 *       donc elle est FATALE — la rejouer en transitoire promettrait une reprise
 *       qui n'existe pas, et laisserait des clefs ≥ N sur le disque (n°36).
 *   §5bis (tâche 3) La MÊME compaction, mais abandonnée EN ASYNCHRONE (`abort`/
 *       `error` de sa transaction, jamais écoutés) : le quota qui cède PENDANT
 *       la réécriture, pas à l'ouverture — même verdict fatal que §5.
 *   §6  La BASCULE sous connexion perdue : les écritures en attente qu'`init`
 *       va jeter sont annoncées, et le bandeau fatal se LÈVE quand la nouvelle
 *       base s'ouvre (l'état « plus rien n'est enregistré » cesse d'être vrai).
 *   §7  `?ro=1` : un onglet LECTEUR ne rouvre RIEN — une connexion qu'il
 *       n'écrira jamais bloquerait la migration de l'onglet de travail.
 *
 * OÙ IL LIT. Trois instruments, jamais un seul :
 *   • le DOM du bandeau (`#sans-sauvegarde`) — ce que Reda VOIT (leçon n°93 :
 *     un indicateur qui existe sans être visible ne compte pas) ;
 *   • les `pageerror` de la page — c'est eux qui disent « boucle d'exceptions » ;
 *   • le DISQUE, relu par rechargement (`galerieDoc().empreinte`) — l'oracle
 *     final : « la file a été reprise » ne prouve pas que l'encre est arrivée.
 *
 * ⚠️ Ce banc tourne SANS `?seed=` (la persistance y est coupée). Le contexte
 * Playwright fournit une IndexedDB VIERGE et ÉPHÉMÈRE ; le document de Reda vit
 * dans son profil Chrome et n'est jamais touché. Technique copiée de
 * `banc-ecriture-refusee.mjs` et `banc-persistance-profonde.mjs`.
 */

import { chromium } from 'playwright-core'

import { frame, jouer } from './harnais.mjs'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** Le lot SAIN de départ : il prouve que le chemin d'écriture marche avant
 * qu'on le sabote (garde de prémisse). */
const LOT_SAIN = 15
/** Le lot posé PENDANT la panne : c'est lui qui doit survivre. */
const LOT_PANNE = 10
/** Le lot qui SUIT le retour du calme — sans lui, on ne distingue pas « la
 * reprise a écrit » de « la base n'a jamais rien refusé ». */
const LOT_SUIVANT = 5
/** Débounce de `persist` (`persist.ts`), en ms. On attend TOUJOURS plus que
 * lui : conclure plus tôt mesurerait le minuteur. */
const DEBOUNCE_MS = 800
/** La base de la GALERIE — jamais sabotée : c'est la base du DOCUMENT qu'on
 * étudie, et bloquer l'index empêcherait la Galerie de seulement s'ouvrir. */
const GAL_DB = 'encre-galerie'

/* ─────────────────────────────── outillage ─────────────────────────────── */

/**
 * L'INSTRUMENT, posé AVANT le boot (`addInitScript`) : il faut envelopper
 * `indexedDB.open` avant que `persist` n'ouvre sa base, sinon la connexion du
 * document n'est jamais capturée et le §2 n'a rien à fermer.
 */
const INSTRUMENT = () => {
  window.__m = { dbs: [], ouvertures: [], jet: 0, bloque: false, base: null }
  /**
   * UNE REQUÊTE D'OUVERTURE QUI N'ÉMET QUE `blocked`, ET PLUS RIEN — c'est ça,
   * une base bloquée : ni `success`, ni `error`, jamais.
   *
   * ⚠️ PREMIÈRE ÉCRITURE DE CE BANC : elle laissait partir la VRAIE requête et
   * se contentait de lui superposer un `blocked` synthétique. La vraie
   * réussissait 2 ms plus tard, `openDb` se réglait dessus, et les quatre cas
   * du §3/§4 passaient AU VERT SUR L'ARBRE NU — un montage qui reproduit la
   * dette telle qu'elle est ÉCRITE et pas le geste réel (leçon n°134). D'où
   * cette fausse requête : `onblocked` est la seule sortie qu'elle offre.
   */
  const requeteBloquee = () => {
    const cible = new EventTarget()
    for (const nom of ['success', 'error', 'blocked', 'upgradeneeded']) {
      let pose = null
      Object.defineProperty(cible, 'on' + nom, {
        configurable: true,
        get: () => pose,
        set(f) {
          if (pose !== null) cible.removeEventListener(nom, pose)
          pose = f
          if (f !== null) cible.addEventListener(nom, f)
        },
      })
    }
    cible.result = null
    cible.error = null
    queueMicrotask(() => cible.dispatchEvent(new Event('blocked')))
    return cible
  }
  const origOpen = indexedDB.open.bind(indexedDB)
  indexedDB.open = function (nom, ver) {
    window.__m.ouvertures.push(nom)
    if (window.__m.bloque && nom !== 'encre-galerie') return requeteBloquee()
    const req = origOpen(nom, ver)
    req.addEventListener('success', () => {
      window.__m.dbs.push(req.result)
    })
    return req
  }
  const origTx = IDBDatabase.prototype.transaction
  IDBDatabase.prototype.transaction = function (...a) {
    const mode = a[1] ?? 'readonly'
    if (window.__m.jet > 0 && mode === 'readwrite' && this.name === window.__m.base) {
      window.__m.jet--
      // EXACTEMENT ce que le navigateur jette sur une connexion fermée.
      throw new DOMException('la connexion est fermée (banc)', 'InvalidStateError')
    }
    // LA COMPACTION SEULE (§5) : `compact(count)` est le SEUL appelant qui
    // demande le tableau `['strokes']` — `init` et `flush` demandent
    // `['strokes','meta']`, la purge du chargement passe la CHAÎNE 'strokes'.
    // C'est ce qui rend le sabotage chirurgical : on n'atteint que le chemin
    // qu'on mesure, jamais l'ouverture ni l'autosave.
    if (window.__m.compactJette && Array.isArray(a[0]) && a[0].length === 1 && a[0][0] === 'strokes') {
      throw new DOMException('la connexion est fermée (banc, compaction)', 'InvalidStateError')
    }
    if (window.__m.compactAvorte && Array.isArray(a[0]) && a[0].length === 1 && a[0][0] === 'strokes') {
      const tx = origTx.apply(this, a)
      // Les `put` sont mis en file de façon synchrone par `compact` ; l'abandon
      // tombe juste après, EN ASYNCHRONE — le cas d'un quota plein.
      queueMicrotask(() => {
        try {
          tx.abort()
        } catch {
          /* déjà finie */
        }
      })
      return tx
    }
    return origTx.apply(this, a)
  }
}

async function ouvrirPersistant(nav, { avantBoot = null, attendreEncre = true, query = '' } = {}) {
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  const erreurs = []
  const journalPage = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  page.on('console', (m) => journalPage.push(m.text()))
  await page.addInitScript(INSTRUMENT)
  if (avantBoot !== null) await page.addInitScript(avantBoot)
  // SANS `?seed=` : c'est la persistance qu'on mesure.
  await page.goto(BASE + query, { waitUntil: 'load' })
  let vivant = true
  if (attendreEncre) {
    try {
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, {
        timeout: 15000,
      })
      await page.evaluate(async () => {
        window.__m.base = window.__encre.ecriture().base
      })
      await frame(page, 6)
    } catch {
      vivant = false
    }
  }
  return { ctx, page, erreurs, journalPage, vivant }
}

/** LE BANDEAU — l'état que l'utilisateur VOIT, lu dans le DOM et pas dans une
 * variable (leçon n°93). */
const bandeau = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('sans-sauvegarde')
    return {
      visible: el !== null && el.hidden === false,
      couloir: document.body.classList.contains('sans-sauvegarde'),
      texte: el === null ? '' : (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
      title: document.getElementById('sans-sauvegarde-texte')?.title ?? '',
    }
  })

/**
 * GUETTE LE BANDEAU pendant `ms` et rend le PREMIER état visible aperçu, PLUS
 * l'état final : le message transitoire s'efface dès qu'une écriture repasse,
 * et une lecture unique prise après coup conclurait « rien n'a été annoncé »
 * alors qu'il a annoncé PUIS démenti (deux questions distinctes, n°117).
 */
async function guetterBandeau(page, ms) {
  const t0 = Date.now()
  let vu = null
  while (Date.now() - t0 < ms) {
    const b = await bandeau(page)
    if (b.visible && vu === null) vu = b
    await page.waitForTimeout(50)
  }
  return { vu, final: await bandeau(page) }
}

const doc = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    return {
      vivants: E.strokes.filter((s) => !s.deleted).length,
      empreinte: E.galerieDoc().empreinte,
    }
  })

async function tracer(page, n, y0) {
  await page.evaluate(
    async ([nb, y]) => {
      const c = document.querySelector('canvas')
      const env = (type, id, x, yy) =>
        c.dispatchEvent(
          new PointerEvent(type, {
            pointerId: id,
            pointerType: 'pen',
            clientX: x,
            clientY: yy,
            buttons: type === 'pointerup' ? 0 : 1,
            button: 0,
            pressure: 0.7,
            isPrimary: true,
            bubbles: true,
            cancelable: true,
          }),
        )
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

/** Recharge et rend ce que LE DISQUE contient. */
async function relire(page) {
  await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 60000 })
  await frame(page, 15)
  return doc(page)
}

const ouvertures = (page, base) => page.evaluate((b) => window.__m.ouvertures.filter((n) => n === b).length, base)

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DES PANNES DE PERSISTANCE — connexion perdue et ouverture bloquée ne sont plus MUETTES', async (j) => {
  const nav = await chromium.launch({ executablePath: CHROME, headless: true })
  try {
    /* ══ §1 — `db.transaction()` JETTE : plus d'exception non rattrapée ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, LOT_SAIN, 200)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1200)
        const memAvant = await doc(s.page)
        j.cas(
          'prémisse · le chemin d’écriture marche AVANT tout sabotage',
          `${LOT_SAIN} traits en mémoire et une base ouverte`,
          `${memAvant.vivants} traits · base « ${await s.page.evaluate(() => window.__m.base)} »`,
          memAvant.vivants === LOT_SAIN,
        )
        // AU REPOS, l'autre polarité : sans sabotage, le bandeau se tait.
        const repos = await bandeau(s.page)
        j.cas(
          'au REPOS, sans la moindre panne, le bandeau reste CACHÉ',
          'bandeau masqué, couloir du body vide',
          `visible ${repos.visible} · couloir ${repos.couloir}`,
          repos.visible === false && repos.couloir === false,
        )

        const erreursAvant = s.erreurs.length
        await s.page.evaluate(() => {
          window.__m.jet = 1
        })
        await tracer(s.page, LOT_PANNE, 260)
        const guet = await guetterBandeau(s.page, DEBOUNCE_MS + 3000)
        const jets = await s.page.evaluate(() => window.__m.jet)
        j.cas(
          'prémisse · la transaction a bien été REFUSÉE en synchrone (InvalidStateError)',
          'le jet armé a été consommé',
          `jets restants ${jets}`,
          jets === 0,
        )
        j.cas(
          'un jet synchrone de `transaction()` ne produit AUCUNE exception non rattrapée',
          '0 pageerror pendant la panne',
          s.erreurs.length - erreursAvant === 0
            ? '0'
            : s.erreurs.slice(erreursAvant).slice(0, 2).join(' | '),
          s.erreurs.length - erreursAvant === 0,
        )
        const vu = guet.vu ?? { visible: false, couloir: false, texte: '(jamais aperçu)' }
        j.cas(
          'la connexion perdue est ANNONCÉE — le bandeau parle et nomme la cause',
          'bandeau visible, couloir armé, texte parlant de la connexion à la base',
          JSON.stringify(vu),
          vu.visible === true && vu.couloir === true && /connexion à la base|connexion fermée/i.test(vu.texte),
        )
        j.cas(
          'le message dit la VÉRITÉ : le travail est en file, il n’ordonne pas de recharger',
          'texte mentionnant « votre travail » ou « travail conservé », sans « n’est plus sauvegardé »',
          vu.texte,
          /(ton|votre) travail|travail conservé/i.test(vu.texte) && !/n'est plus sauvegardé/i.test(vu.texte),
        )
        j.cas(
          'la base est ROUVERTE toute seule (une fois), pas laissée morte',
          'au moins 2 ouvertures de la base du document',
          `${await ouvertures(s.page, await s.page.evaluate(() => window.__m.base))} ouverture(s)`,
          (await ouvertures(s.page, await s.page.evaluate(() => window.__m.base))) >= 2,
        )
        j.cas(
          'la trace console nomme la perte ET la réouverture',
          'une ligne « connexion à la base perdue » suivie de « réouverture »',
          s.journalPage.filter((l) => l.includes('connexion à la base perdue')).slice(-1)[0] ?? '(aucune)',
          s.journalPage.some((l) => l.includes('connexion à la base perdue') && l.includes('réouverture')),
        )
        j.cas(
          'quand l’écriture repasse, le message S’EFFACE (il a été VU, puis retiré)',
          'vu = true, puis bandeau masqué',
          `vu ${guet.vu !== null} · final visible ${guet.final.visible} · couloir ${guet.final.couloir}`,
          guet.vu !== null && guet.final.visible === false && guet.final.couloir === false,
        )

        await tracer(s.page, LOT_SUIVANT, 320)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1500)
        const mem = await doc(s.page)
        const dsk = await relire(s.page)
        j.cas(
          'AU RECHARGEMENT, le disque porte TOUT ce que la mémoire portait',
          `${LOT_SAIN + LOT_PANNE + LOT_SUIVANT} traits, même empreinte`,
          `mémoire ${mem.vivants} (${mem.empreinte}) → disque ${dsk.vivants} (${dsk.empreinte})`,
          dsk.vivants === mem.vivants && dsk.empreinte === mem.empreinte,
        )
        /* ── CONTRE-PREUVE ── */
        j.cas(
          'contre-preuve n°1 · une connexion perdue passe inaperçue',
          'le bandeau reste caché pendant toute la panne',
          `visible ${vu.visible} · couloir ${vu.couloir}`,
          vu.visible === false && vu.couloir === false,
          { contrePreuve: true },
        )
      } finally {
        await s.ctx.close()
      }
    }

    /* ══ §1bis — LA CONNEXION MORTE POUR DE BON : ça s'arrête, et ça se DIT ══
     *
     * Le §1 exerce un accident (un jet, puis la base revient). Ici la base ne
     * revient JAMAIS — c'est le cas où l'écriture cesse pour la session. On ne
     * peut plus rien sauver : ce qui se mesure, c'est que ça ne BOUCLE pas,
     * que ça ne MENT pas sur la date de la dernière écriture, et que ça PARLE.
     */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, LOT_SAIN, 200)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1200)
        const base = await s.page.evaluate(() => window.__m.base)
        const ecrAvant = await s.page.evaluate(() => window.__encre.ecriture().lastWriteAt)
        j.cas(
          'prémisse · une écriture RÉELLE a bien eu lieu avant la mort de la base',
          'lastWriteAt non nul',
          `lastWriteAt ${ecrAvant}`,
          ecrAvant > 0,
        )
        const erreursAvant = s.erreurs.length
        // La base ne rendra plus JAMAIS une transaction : c'est une connexion
        // fermée par le navigateur, pas un accident.
        await s.page.evaluate(() => {
          window.__m.jet = 999
        })
        await tracer(s.page, LOT_PANNE, 260)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1500)
        await tracer(s.page, 2, 320)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1500)
        const ecrApres = await s.page.evaluate(() => window.__encre.ecriture().lastWriteAt)
        const pageerrors = s.erreurs.length - erreursAvant
        j.cas(
          'une base morte ne produit AUCUNE exception non rattrapée, même après plusieurs cycles',
          '0 pageerror sur 2 cycles de débounce',
          pageerrors === 0 ? '0' : `${pageerrors} — ${s.erreurs.slice(erreursAvant).slice(0, 2).join(' | ')}`,
          pageerrors === 0,
        )
        j.cas(
          'la panne DÉFINITIVE est annoncée (trace « ENREGISTREMENT SUSPENDU »)',
          'une ligne console nommant la suspension et sa cause',
          s.journalPage.filter((l) => l.includes('ENREGISTREMENT SUSPENDU')).slice(-1)[0] ?? '(aucune)',
          s.journalPage.some((l) => l.includes('ENREGISTREMENT SUSPENDU')),
        )
        j.cas(
          'la réouverture est BORNÉE : une seule tentative, pas une boucle de fond',
          'au plus 2 ouvertures de la base sur 2 cycles de débounce',
          `${await ouvertures(s.page, base)} ouverture(s)`,
          (await ouvertures(s.page, base)) <= 2,
        )
        j.cas(
          'la date de dernière écriture ne MENT pas : rien n’a été écrit, elle ne bouge pas',
          'lastWriteAt identique à celui d’avant la panne',
          `${ecrAvant} → ${ecrApres}`,
          ecrApres === ecrAvant,
        )
        // Le niveau FATAL est branché dans main.ts (campagne, 11A-1) : le bandeau
        // doit porter la panne définitive — lu dans le DOM, ce que Reda VOIT.
        const bandeauFatal = await bandeau(s.page)
        j.cas(
          'le bandeau porte la panne DÉFINITIVE (niveau fatal)',
          'bandeau visible, couloir sans-sauvegarde, texte nommant la base',
          JSON.stringify(bandeauFatal),
          bandeauFatal.visible === true && bandeauFatal.couloir === true,
        )
      } finally {
        await s.ctx.close()
      }
    }

    /* ══ §2 — l'événement `close` de la connexion est ENTENDU ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, LOT_SAIN, 200)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1200)
        const base = await s.page.evaluate(() => window.__m.base)
        const ouvAvant = await ouvertures(s.page, base)
        const ferme = await s.page.evaluate((b) => {
          const db = window.__m.dbs.filter((d) => d.name === b).slice(-1)[0]
          if (!db) return 'aucune connexion capturée'
          db.dispatchEvent(new Event('close'))
          return 'ok'
        }, base)
        j.cas(
          'prémisse · la connexion du document a bien été capturée et fermée',
          '« ok »',
          ferme,
          ferme === 'ok',
        )
        const guet = await guetterBandeau(s.page, 2500)
        const vu = guet.vu ?? { visible: false, texte: '(jamais aperçu)' }
        j.cas(
          'une fermeture SUBIE est annoncée TOUT DE SUITE, sans attendre l’écriture suivante',
          'bandeau visible dans les 2,5 s, sans qu’on ait retracé quoi que ce soit',
          JSON.stringify(vu),
          vu.visible === true && /connexion à la base|connexion fermée/i.test(vu.texte),
        )
        const ouvApres = await ouvertures(s.page, base)
        j.cas(
          'et la base est rouverte pour la suite du travail',
          'une ouverture de plus qu’avant la fermeture',
          `${ouvAvant} → ${ouvApres}`,
          ouvApres === ouvAvant + 1,
        )
        await tracer(s.page, LOT_SUIVANT, 320)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1500)
        const mem = await doc(s.page)
        const dsk = await relire(s.page)
        j.cas(
          'les traits posés APRÈS la fermeture atteignent le disque',
          `${LOT_SAIN + LOT_SUIVANT} traits, même empreinte`,
          `mémoire ${mem.vivants} (${mem.empreinte}) → disque ${dsk.vivants} (${dsk.empreinte})`,
          dsk.vivants === mem.vivants && dsk.empreinte === mem.empreinte,
        )
      } finally {
        await s.ctx.close()
      }
    }

    /* ══ §3 — OUVERTURE BLOQUÉE à la bascule : la promesse se règle ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, LOT_SAIN, 200)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1000)
        await s.page.evaluate(() => {
          window.__m.bloque = true
        })
        // La course dit ce que le cas cherche : « réglée » ou « pendue ». Sans
        // elle, un `await` sur une promesse qui ne se règle jamais ferait
        // simplement expirer le banc, sans verdict lisible.
        const issue = await s.page.evaluate(
          () =>
            Promise.race([
              window.__encre.galerieOps
                .nouveau()
                .then(() => 'réglée')
                .catch((e) => 'réglée (rejet ' + e + ')'),
              new Promise((r) => setTimeout(() => r('PENDUE'), 8000)),
            ]),
          null,
        )
        await frame(s.page, 10)
        const b = await bandeau(s.page)
        const gal = await s.page.evaluate(() => window.__encre.galerie().occupe)
        j.cas(
          'une ouverture BLOQUÉE règle sa promesse (elle ne pend plus à jamais)',
          '« réglée » avant 8 s',
          issue,
          issue.startsWith('réglée'),
        )
        j.cas(
          'la Galerie retombe de son état OCCUPÉ (elle redevient utilisable)',
          'occupe = false',
          `occupe ${gal}`,
          gal === false,
        )
        j.cas(
          'et la panne est ANNONCÉE au niveau FATAL (la base ne s’ouvre plus)',
          'bandeau visible disant « n’est plus sauvegardé » et parlant de la base',
          JSON.stringify(b),
          b.visible === true && /n'est plus sauvegardé|sauvegarde suspendue/i.test(b.texte) && /base|stockage indisponible/i.test(b.texte),
        )
        /* ── CONTRE-PREUVE ── */
        j.cas(
          'contre-preuve n°2 · l’ouverture bloquée ne change rien à l’état de la Galerie',
          'occupe reste vrai après le refus',
          `occupe ${gal}`,
          gal === true,
          { contrePreuve: true },
        )
      } finally {
        await s.ctx.close()
      }
    }

    /* ══ §4 — OUVERTURE BLOQUÉE AU DÉMARRAGE : l'application démarre ══ */
    {
      // Le sabotage est armé AVANT le premier script de la page : c'est la seule
      // façon d'atteindre l'`await` de top-level, celui qui suspendait
      // l'évaluation du module — et donc les ~5 000 lignes qui suivent.
      const s = await ouvrirPersistant(nav, {
        avantBoot: () => {
          window.__m.bloque = true
        },
      })
      try {
        j.cas(
          'une base BLOQUÉE au démarrage n’empêche plus l’application de démarrer',
          '`__encre` présent dans les 15 s',
          `démarrée ${s.vivant}`,
          s.vivant === true,
        )
        const b = await bandeau(s.page)
        j.cas(
          'et le refus est ANNONCÉ, avec sa sortie',
          'bandeau visible disant « n’est plus sauvegardé »',
          JSON.stringify(b),
          b.visible === true && /n'est plus sauvegardé|sauvegarde suspendue/i.test(b.texte),
        )
        const dessine = s.vivant
          ? await s.page
              .evaluate(() => window.__encre.strokes.length)
              .then(async (n0) => {
                await tracer(s.page, 3, 200)
                const n1 = await s.page.evaluate(() => window.__encre.strokes.length)
                return n1 - n0
              })
          : -1
        j.cas(
          'on peut encore DESSINER sans persistance (le canevas n’est pas mort avec la base)',
          '3 traits ajoutés',
          `${dessine} trait(s)`,
          dessine === 3,
        )
      } finally {
        await s.ctx.close()
      }
    }
    /* ══ §5 — LA COMPACTION QUI JETTE EST FATALE, PAS « REPRISE » ══
     *
     * Le trou d'ids est creusé DANS LA BASE (une clef supprimée à la main),
     * pas par un geste d'outil : c'est la seule façon d'obtenir à coup sûr la
     * renumérotation qui déclenche `compact` au chargement suivant.
     */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, 8, 200)
        await s.page.evaluate(() => window.__encre.flushEcritures())
        await s.page.waitForTimeout(400)
        const base = await s.page.evaluate(() => window.__m.base)
        const trou = await s.page.evaluate(
          (b) =>
            new Promise((res, rej) => {
              const req = indexedDB.open(b)
              req.onsuccess = () => {
                const db = req.result
                const tx = db.transaction('strokes', 'readwrite')
                tx.objectStore('strokes').delete(2)
                tx.oncomplete = () => {
                  db.close()
                  res('ok')
                }
                tx.onerror = () => rej(tx.error)
              }
              req.onerror = () => rej(req.error)
            }),
          base,
        )
        j.cas('prémisse · un TROU d’ids a été creusé dans la base (clef 2 supprimée)', '« ok »', trou, trou === 'ok')
        // Armé AVANT le rechargement : `compact` tourne pendant le boot.
        await s.page.addInitScript(() => {
          window.__m.compactJette = true
        })
        const journalAvant = s.journalPage.length
        await s.page.reload({ waitUntil: 'load' })
        await s.page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, {
          timeout: 20000,
        })
        await frame(s.page, 8)
        await s.page.waitForTimeout(1200)
        const journal = s.journalPage.slice(journalAvant)
        j.cas(
          'prémisse · la compaction a bien été TENTÉE et refusée',
          'une ligne « compaction impossible »',
          journal.filter((l) => l.includes('compaction impossible')).slice(-1)[0] ?? '(aucune)',
          journal.some((l) => l.includes('compaction impossible')),
        )
        const b = await bandeau(s.page)
        j.cas(
          'une compaction perdue est FATALE : le bandeau dit que rien n’est plus enregistré',
          'bandeau visible, texte « n’est plus sauvegardé »',
          JSON.stringify(b),
          b.visible === true && /n'est plus sauvegardé|sauvegarde suspendue/i.test(b.texte),
        )
        j.cas(
          'et elle ne promet AUCUNE reprise (il n’y a pas de file : la compaction ne se rejoue pas)',
          // ⚠️ « bandeau VISIBLE et » fait partie de l'assertion : sans elle, un
          // build qui n'affiche RIEN passe ce cas — un prédicat vrai sur un
          // ensemble vide, et toujours dans le sens flatteur (leçon n°101).
          'un bandeau VISIBLE, sans « ton travail est en file » ni « a été reprise »',
          b.texte.slice(0, 120),
          b.visible === true && !/en file/i.test(b.texte) && !/repris/i.test(b.texte),
        )
        j.cas(
          'aucune réouverture n’est tentée pour une panne sans file',
          '1 seule ouverture de la base depuis le rechargement',
          `${await ouvertures(s.page, base)} ouverture(s)`,
          (await ouvertures(s.page, base)) === 1,
        )
        /* ── CONTRE-PREUVE ── */
        j.cas(
          'contre-preuve n°3 · une compaction refusée se présente comme un incident repris',
          'le bandeau parle de reprise',
          b.texte.slice(0, 120),
          /repris/i.test(b.texte) || /en file/i.test(b.texte),
          { contrePreuve: true },
        )
      } finally {
        await s.ctx.close()
      }
    }
    /* ══ §5bis — LA COMPACTION QUI AVORTE EN ASYNCHRONE EST FATALE ══
     *
     * Copie de §5 (même trou d'ids), sauf le sabotage : ici la transaction de
     * `compact` s'OUVRE (les `put` partent en file de façon synchrone) puis
     * s'ABORT en microtâche — le cas d'un quota qui cède PENDANT la
     * réécriture, pas à l'ouverture de la transaction (§5).
     */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, 8, 200)
        await s.page.evaluate(() => window.__encre.flushEcritures())
        await s.page.waitForTimeout(400)
        const base = await s.page.evaluate(() => window.__m.base)
        const trou = await s.page.evaluate(
          (b) =>
            new Promise((res, rej) => {
              const req = indexedDB.open(b)
              req.onsuccess = () => {
                const db = req.result
                const tx = db.transaction('strokes', 'readwrite')
                tx.objectStore('strokes').delete(2)
                tx.oncomplete = () => {
                  db.close()
                  res('ok')
                }
                tx.onerror = () => rej(tx.error)
              }
              req.onerror = () => rej(req.error)
            }),
          base,
        )
        j.cas('§5bis · prémisse : un TROU d’ids a été creusé dans la base (clef 2 supprimée)', '« ok »', trou, trou === 'ok')
        // Armé AVANT le rechargement : `compact` tourne pendant le boot.
        await s.page.addInitScript(() => {
          window.__m.compactAvorte = true
        })
        await s.page.reload({ waitUntil: 'load' })
        await s.page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, {
          timeout: 20000,
        })
        await frame(s.page, 8)
        await s.page.waitForTimeout(1200)
        const b = await bandeau(s.page)
        j.cas(
          '§5bis · une compaction ABANDONNÉE en asynchrone est FATALE et se voit',
          'bandeau visible, « n’est plus sauvegardé »',
          JSON.stringify(b),
          b.visible === true && /n'est plus sauvegardé|sauvegarde suspendue/i.test(b.texte),
        )
      } finally {
        await s.ctx.close()
      }
    }

    /* ══ §6 — BASCULE SOUS CONNEXION PERDUE : on le dit, puis on lève ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, LOT_SAIN, 200)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1200)
        const base = await s.page.evaluate(() => window.__m.base)
        // La connexion tombe ET la réouverture est refusée : c'est l'état
        // « plus de base » dans lequel la bascule va arriver.
        await s.page.evaluate((b) => {
          window.__m.bloque = true
          window.__m.dbs.filter((d) => d.name === b).slice(-1)[0].dispatchEvent(new Event('close'))
        }, base)
        await s.page.waitForTimeout(1500)
        const avant = await bandeau(s.page)
        j.cas(
          'prémisse · la base est perdue ET non rouverte : le bandeau FATAL est affiché',
          'bandeau visible, « n’est plus sauvegardé »',
          JSON.stringify(avant),
          avant.visible === true && /n'est plus sauvegardé|sauvegarde suspendue/i.test(avant.texte),
        )
        // Du travail NEUF, qui ne pourra jamais partir : c'est lui que la
        // bascule s'apprête à jeter en vidant les files.
        await tracer(s.page, 3, 320)
        const journalAvant = s.journalPage.length
        await s.page.evaluate(() => {
          window.__m.bloque = false
        })
        const issue = await s.page.evaluate(() =>
          Promise.race([
            window.__encre.galerieOps
              .nouveau()
              .then(() => 'réglée')
              .catch((e) => 'réglée (rejet ' + e + ')'),
            new Promise((r) => setTimeout(() => r('PENDUE'), 10000)),
          ]),
        )
        await frame(s.page, 10)
        await s.page.waitForTimeout(600)
        const journal = s.journalPage.slice(journalAvant)
        j.cas('prémisse · la bascule s’est jouée jusqu’au bout', '« réglée »', issue, issue.startsWith('réglée'))
        j.cas(
          'les écritures en attente que la bascule va JETER sont annoncées',
          'une ligne « des écritures en attente n’ont pas pu être enregistrées avant la bascule »',
          journal.filter((l) => l.includes('écritures en attente')).slice(-1)[0] ?? '(aucune)',
          journal.some((l) => l.includes('écritures en attente') && l.includes('avant la bascule')),
        )
        const apres = await bandeau(s.page)
        j.cas(
          'et le bandeau fatal SE LÈVE : la nouvelle base écrit, l’état a cessé d’être vrai',
          'bandeau masqué, couloir vide',
          JSON.stringify(apres),
          apres.visible === false && apres.couloir === false && apres.title === '',
        )
        j.cas(
          'la levée laisse une trace, elle ne se fait pas en douce',
          'une ligne « enregistrement REPRIS » nommant l’incident précédent',
          journal.filter((l) => l.includes('enregistrement REPRIS')).slice(-1)[0] ?? '(aucune)',
          journal.some((l) => l.includes('enregistrement REPRIS')),
        )
        // Et l'écriture marche VRAIMENT sur le nouveau document — sans quoi on
        // aurait juste caché un bandeau qui disait vrai.
        await tracer(s.page, 4, 200)
        await s.page.waitForTimeout(DEBOUNCE_MS + 1500)
        const mem = await doc(s.page)
        const dsk = await relire(s.page)
        j.cas(
          'le nouveau document est RÉELLEMENT enregistré (le bandeau ne mentait pas en partant)',
          '4 traits sur le disque, même empreinte',
          `mémoire ${mem.vivants} (${mem.empreinte}) → disque ${dsk.vivants} (${dsk.empreinte})`,
          dsk.vivants === mem.vivants && dsk.empreinte === mem.empreinte && dsk.vivants === 4,
        )
        /* ── CONTRE-PREUVE ── */
        j.cas(
          'contre-preuve n°4 · le bandeau fatal reste affiché alors que l’écriture a repris',
          'bandeau encore visible après la bascule réussie',
          `visible ${apres.visible}`,
          apres.visible === true,
          { contrePreuve: true },
        )
      } finally {
        await s.ctx.close()
      }
    }
    /* ══ §7 — LECTURE SEULE : la perte de connexion ne rouvre RIEN ══ */
    {
      const s = await ouvrirPersistant(nav, { query: '?ro=1' })
      try {
        const etat = await s.page.evaluate(() => window.__encre.ecriture())
        j.cas(
          'prémisse · l’onglet est bien LECTEUR (aucune écriture ne partira d’ici)',
          'enabled = false, lectureSeule = true',
          `enabled ${etat.enabled} · lectureSeule ${etat.lectureSeule}`,
          etat.enabled === false && etat.lectureSeule === true,
        )
        const base = await s.page.evaluate(() => window.__m.base)
        const ouvAvant = await ouvertures(s.page, base)
        const journalAvant = s.journalPage.length
        await s.page.evaluate((b) => {
          window.__m.dbs.filter((d) => d.name === b).slice(-1)[0].dispatchEvent(new Event('close'))
        }, base)
        await s.page.waitForTimeout(1500)
        const journal = s.journalPage.slice(journalAvant)
        j.cas(
          'un lecteur qui perd sa connexion NE LA ROUVRE PAS',
          'aucune ouverture de plus',
          `${ouvAvant} → ${await ouvertures(s.page, base)}`,
          (await ouvertures(s.page, base)) === ouvAvant,
        )
        j.cas(
          'et il ne raconte rien : son état (lecture seule) était déjà annoncé et n’a pas changé',
          'aucune ligne « connexion à la base perdue »',
          journal.filter((l) => l.includes('connexion à la base perdue')).slice(-1)[0] ?? '(aucune)',
          !journal.some((l) => l.includes('connexion à la base perdue')),
        )
        const b = await bandeau(s.page)
        j.cas(
          'le bandeau reste celui de la LECTURE SEULE, avec sa sortie',
          'bandeau visible, texte parlant de lecture seule',
          b.texte.slice(0, 120),
          b.visible === true && /lecture seule/i.test(b.texte),
        )
      } finally {
        await s.ctx.close()
      }
    }
  } finally {
    await nav.close()
  }
})
