/**
 * BANC SÛRETÉ DU DISQUE (revue du 28/09, tâche 1) — écrire AVANT de partir.
 *
 * Constat : seuls `prefs.ts`/`tools.ts` écoutaient `pagehide` ; la file
 * débouncée du DOCUMENT (800 ms, plafond 5 s) n'était vidée que par la
 * bascule de Galerie. Un ⌘W/⌘R juste après un trait perdait ce trait.
 *
 *   §1a  onglet MASQUÉ (`visibilitychange`) : la file part AVANT le débounce.
 *   §1b  rechargement (⌘R) 100 ms après un trait : `pagehide` a eu le temps
 *        d'écrire avant que le navigateur ne décharge la page.
 *   §1c  plongée dans un nœud NEUF (round 2/5, garde) : le premier trait d'un
 *        étage MATÉRIALISE la table des nœuds (`persist.noeudsDirty`), écrite
 *        en DIFFÉRÉ dans la même transaction — un `commit()` prématuré (avant
 *        que ce différé n'ait répondu) fait partir les traits SANS leur table.
 *   contre-preuve : SANS masquage ni départ, le débounce tient toujours (rien
 *        n'est écrit avant ses 800 ms) — sinon ce banc ne prouverait rien.
 *   §2   (tâche 2) `navigator.storage.persist()` est DEMANDÉ au boot ; un
 *        refus se VOIT dans la Galerie (ligne d'alerte), un accord la laisse
 *        muette — stub de `navigator.storage` posé AVANT le boot.
 *
 * OÙ IL LIT. Le DISQUE, par une SECONDE connexion IndexedDB ouverte depuis la
 * page (`vivantsSurDisque`) : c'est l'oracle qui ne dépend pas de la mémoire
 * de la page — une file vidée en mémoire mais jamais commise ne compterait
 * pas ici. Et `relire()` (rechargement réel) pour §1b, qui exerce le VRAI
 * déchargement du navigateur, pas une simulation.
 *
 * ⚠️ Ce banc tourne SANS `?seed=` (la persistance y est coupée). Le contexte
 * Playwright fournit une IndexedDB VIERGE et ÉPHÉMÈRE ; le document de Reda
 * vit dans son profil Chrome et n'est jamais touché.
 */

import { chromium } from 'playwright-core'

import { frame, jouer } from './harnais.mjs'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** `window.__m` vide : ce banc ne sabote rien, il n'a besoin d'aucun
 * instrument — juste d'un espace pour que `ouvrirPersistant` puisse y écrire
 * la base ouverte. */
const INSTRUMENT = () => { window.__m = {} }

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

/** Pose le zoom SANS geste : `zoomAtDirect` est l'écrivain direct, le seul par
 * lequel la bascule d'étage soit exercée depuis un banc (idiome copié de
 * `banc-persistance-profonde.mjs`). `2**33` atteint le nœud 1 (constante
 * partagée par ce banc-là). */
const poserZoom = async (page, z) => {
  await page.evaluate((zz) => {
    const c = window.__encre.camera
    c.zoomAtDirect(600, 400, zz / c.tzoom)
  }, z)
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), 300)
  await frame(page, 6)
}

/** Le bandeau d'état de sauvegarde — ce que Reda VOIT (leçon n°93), jamais un
 * drapeau interne. */
const bandeau = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('sans-sauvegarde')
    return { visible: el !== null && el.hidden === false }
  })

/** Nombre d'enregistrements VIVANTS lus DIRECTEMENT sur le disque, par une
 * seconde connexion — l'oracle qui ne dépend pas de la mémoire de la page. */
const vivantsSurDisque = (page, base) =>
  page.evaluate(
    (b) =>
      new Promise((res, rej) => {
        const req = indexedDB.open(b)
        req.onsuccess = () => {
          const db = req.result
          const all = db.transaction('strokes', 'readonly').objectStore('strokes').getAll()
          all.onsuccess = () => {
            db.close()
            res(all.result.filter((r) => !r.deleted).length)
          }
          all.onerror = () => rej(all.error)
        }
        req.onerror = () => rej(req.error)
      }),
    base,
  )

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC SÛRETÉ DU DISQUE — rien ne se perd à la fermeture, rien ne s’efface en silence', async (j) => {
  const nav = await chromium.launch({ executablePath: CHROME, headless: true })
  try {
    /* ══ §1a — onglet masqué : la file part AVANT le débounce ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        const base = await s.page.evaluate(() => window.__encre.ecriture().base)
        await tracer(s.page, 3, 200)
        await s.page.evaluate(() => {
          Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
          document.dispatchEvent(new Event('visibilitychange'))
        })
        // 250 ms < 800 ms de débounce : seule l'écriture immédiate peut avoir écrit.
        await s.page.waitForTimeout(250)
        const n = await vivantsSurDisque(s.page, base)
        j.cas('§1a · 3 traits puis onglet masqué : les 3 sont sur le disque AVANT le débounce', '3', String(n), n === 3)
      } finally {
        await s.ctx.close()
      }
    }
    /* ══ §1b — rechargement 100 ms après un trait (⌘R réel) ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, 3, 200)
        await s.page.waitForTimeout(100)
        const apres = await relire(s.page)
        j.cas('§1b · 3 traits puis ⌘R à 100 ms : les 3 sont relus après rechargement', '3 vivants', String(apres.vivants), apres.vivants === 3)
      } finally {
        await s.ctx.close()
      }
    }
    /* ══ §1c — plongée dans un nœud NEUF : la table part AVEC le trait ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await poserZoom(s.page, 2 ** 33)
        const node = await s.page.evaluate(() => window.__encre.camera.node)
        j.cas('§1c · prémisse : la plongée atteint un nœud NEUF', 'node 1', `node ${node}`, node === 1)

        await tracer(s.page, 1, 200)
        await s.page.evaluate(() => {
          Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
          document.dispatchEvent(new Event('visibilitychange'))
        })
        await s.page.waitForTimeout(250)
        const apres = await relire(s.page)
        const b = await bandeau(s.page)
        const ecr = await s.page.evaluate(() => window.__encre.ecriture())
        const dernierNd = await s.page.evaluate(() => {
          const v = window.__encre.strokes.filter((st) => !st.deleted)
          return v.length > 0 ? (v[v.length - 1].nd ?? 0) : null
        })
        j.cas(
          '§1c · le trait plongé survit au rechargement AVEC sa table (pas de bandeau, pas de préservation, nd conservé)',
          '1 trait vivant · bandeau caché · preservation=false · nd ≠ 0',
          `vivants ${apres.vivants} · bandeau ${b.visible} · preservation ${ecr.preservation} · nd ${dernierNd}`,
          apres.vivants === 1 && b.visible === false && ecr.preservation === false && dernierNd !== 0 && dernierNd !== null,
        )
      } finally {
        await s.ctx.close()
      }
    }
    /* ══ contre-preuve — sans masquage ni départ, le débounce tient toujours ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        const base = await s.page.evaluate(() => window.__encre.ecriture().base)
        await tracer(s.page, 3, 200)
        await s.page.waitForTimeout(250)
        const n = await vivantsSurDisque(s.page, base)
        j.cas(
          'contre-preuve · onglet VISIBLE : les 3 traits seraient DÉJÀ sur le disque à 250 ms (le débounce seul suffirait, et §1a ne prouverait rien)',
          '3',
          String(n),
          n === 3,
          { contrePreuve: true },
        )
      } finally {
        await s.ctx.close()
      }
    }
    /* ══ §2 — le stockage persistant est DEMANDÉ, et un refus se VOIT dans la Galerie ══ */
    for (const accorde of [false, true]) {
      const stub = (ok) => {
        window.__persistAppels = 0
        const st = navigator.storage
        st.persisted = async () => false
        st.persist = async () => {
          window.__persistAppels++
          return ok
        }
      }
      const s = await ouvrirPersistant(nav, { avantBoot: `(${stub})(${accorde})` })
      try {
        await s.page.waitForTimeout(300)
        const etat = await s.page.evaluate(() => ({
          appels: window.__persistAppels,
          persistant: window.__encre.ecriture().stockagePersistant,
        }))
        await s.page.click('#btn-galerie')
        await frame(s.page, 3)
        const note = await s.page.evaluate(() => document.getElementById('gal-note')?.textContent ?? '')
        const alerte = /peut les effacer/i.test(note)
        j.cas(
          `§2 · navigateur qui ${accorde ? 'ACCORDE' : 'REFUSE'} : demande faite, état exposé, Galerie ${accorde ? 'muette' : 'qui prévient'}`,
          `appels ≥ 1, persistant ${accorde}, alerte ${!accorde}`,
          `appels ${etat.appels}, persistant ${etat.persistant}, alerte ${alerte}`,
          etat.appels >= 1 && etat.persistant === accorde && alerte === !accorde,
        )
      } finally {
        await s.ctx.close()
      }
    }
  } finally {
    await nav.close()
  }
})
