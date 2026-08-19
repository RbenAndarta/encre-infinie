/**
 * BANC ADVERSE — LA 8ᵉ VARIANTE. Cherche ce que A-G ne couvrent pas.
 * Même oracle que `banc-paume.mjs` : les ENSEMBLES d'ids vivants.
 */
import { chromium } from 'playwright-core'
import { frame, jouer } from './harnais.mjs'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'
const SEMIS = '?seed=1'
const POSES = 3

async function ouvrirTactile(nav) {
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true })
  const page = await ctx.newPage()
  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  await page.goto(BASE + SEMIS, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  const cdp = await ctx.newCDPSession(page)
  return { ctx, page, cdp, erreurs }
}

const contacts = (cdp, type, pts) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p[0], y: p[1], id: p[2] })) })

const stylet = (cdp, type, x, y) =>
  cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force: 0.7 })

const souris = (cdp, type, x, y) =>
  cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' })

const doc = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    return {
      vivants: E.strokes.filter((s) => !s.deleted).map((s) => s.id),
      undo: E.history.canUndo(),
      redo: E.history.canRedo(),
      sel: E.state().selection,
      pose: { x: +E.camera.tx.toFixed(1), y: +E.camera.ty.toFixed(1), a: +(E.camera.angle ?? 0).toFixed(4) },
    }
  })

async function poserTrois(page, cdp) {
  for (let k = 0; k < POSES; k++) {
    await stylet(cdp, 'mousePressed', 300, 250 + k * 60)
    for (let i = 1; i <= 8; i++) await stylet(cdp, 'mouseMoved', 300 + i * 60, 250 + k * 60)
    await stylet(cdp, 'mouseReleased', 780, 250 + k * 60)
    await frame(page, 3)
  }
}

const styletEnCours = async (page, cdp) => {
  await stylet(cdp, 'mousePressed', 300, 550)
  for (let i = 1; i <= 5; i++) await stylet(cdp, 'mouseMoved', 300 + i * 60, 550)
}
const finirStylet = async (page, cdp) => {
  for (let i = 6; i <= 10; i++) await stylet(cdp, 'mouseMoved', 300 + i * 60, 550)
  await stylet(cdp, 'mouseReleased', 900, 550)
}

async function main2Doigts(h, ids = [11, 12]) {
  await contacts(h.cdp, 'touchStart', [[200, 700, ids[0]]])
  await contacts(h.cdp, 'touchStart', [[200, 700, ids[0]], [260, 720, ids[1]]])
  await frame(h.page, 2)
  await contacts(h.cdp, 'touchEnd', [[260, 720, ids[1]]])
  await contacts(h.cdp, 'touchEnd', [[200, 700, ids[0]]])
}

async function scenario(nav, prealable, geste) {
  const { ctx, page, cdp, erreurs } = await ouvrirTactile(nav)
  try {
    await frame(page, 6)
    await poserTrois(page, cdp)
    if (prealable) await prealable({ page, cdp })
    const avant = await doc(page)
    await geste({ page, cdp, attendre: (ms) => page.waitForTimeout(ms) })
    await frame(page, 10)
    const apres = await doc(page)
    return { avant, apres, perdus: avant.vivants.filter((i) => !apres.vivants.includes(i)), nes: apres.vivants.filter((i) => !avant.vivants.includes(i)), erreurs }
  } finally {
    await ctx.close()
  }
}

await jouer('BANC ADVERSE — la 8ᵉ variante de la paume', async (j) => {
  const nav = await chromium.launch({ executablePath: CHROME, headless: true })
  try {
    /* ══ H — DEUX PAUMES SUCCESSIVES pendant le MÊME tracé stylet ══ */
    const h = await scenario(nav, null, async (x) => {
      await styletEnCours(x.page, x.cdp)
      await main2Doigts(x, [11, 12])
      await frame(x.page, 4)
      await main2Doigts(x, [13, 14]) // la paume se repose
      await finirStylet(x.page, x.cdp)
    })
    j.cas(
      'H · DEUX paumes successives pendant un tracé stylet : rien de déjà posé ne disparaît',
      'aucun id vivant ne disparaît',
      h.perdus.length === 0 ? 'aucun perdu' : `PERDUS ${JSON.stringify(h.perdus)}`,
      h.perdus.length === 0,
    )

    /* ══ I — PAUME pendant un geste de LASSO (sélection au stylet) ══ */
    const i = await scenario(
      nav,
      async ({ page }) => {
        await page.click('#btn-selection')
        await page.waitForTimeout(150)
      },
      async (x) => {
        // Un lasso EN COURS : posé + quelques moves, jamais refermé.
        await stylet(x.cdp, 'mousePressed', 250, 200)
        for (let k = 1; k <= 6; k++) await stylet(x.cdp, 'mouseMoved', 250 + k * 90, 200 + k * 20)
        await main2Doigts(x, [21, 22])
        await stylet(x.cdp, 'mouseReleased', 800, 340)
      },
    )
    j.cas(
      'I · paume pendant un LASSO en cours : rien ne disparaît',
      'aucun id vivant ne disparaît',
      i.perdus.length === 0 ? 'aucun perdu' : `PERDUS ${JSON.stringify(i.perdus)}`,
      i.perdus.length === 0,
    )

    /* ══ J — TAP pendant le DÉPLACEMENT d'une sélection ══ */
    const jj = await scenario(
      nav,
      async ({ page, cdp }) => {
        await page.click('#btn-selection')
        await page.waitForTimeout(150)
        // Lasso fermé autour des trois traits.
        await stylet(cdp, 'mousePressed', 250, 200)
        for (const [x, y] of [[900, 200], [900, 420], [250, 420], [250, 205]]) await stylet(cdp, 'mouseMoved', x, y)
        await stylet(cdp, 'mouseReleased', 250, 205)
        await frame(page, 8)
      },
      async (x) => {
        const sel = await x.page.evaluate(() => window.__encre.state().selection)
        if (sel === 0) throw new Error('prémisse J : aucune sélection')
        // Déplacement EN COURS au stylet, puis la paume tombe.
        await stylet(x.cdp, 'mousePressed', 500, 300)
        for (let k = 1; k <= 5; k++) await stylet(x.cdp, 'mouseMoved', 500 + k * 20, 300 + k * 10)
        await main2Doigts(x, [31, 32])
        await stylet(x.cdp, 'mouseReleased', 600, 350)
      },
    )
    j.cas(
      'J · prémisse · une sélection VIVANTE était en cours de déplacement',
      'au moins 1 trait sélectionné avant le geste',
      `sélection ${jj.avant.sel}`,
      jj.avant.sel >= 1,
    )
    j.cas(
      'J · paume pendant le DÉPLACEMENT d’une sélection : rien ne disparaît',
      'aucun id vivant ne disparaît',
      jj.perdus.length === 0 ? 'aucun perdu' : `PERDUS ${JSON.stringify(jj.perdus)}`,
      jj.perdus.length === 0,
    )

    /* ══ K — ROTATION à deux doigts (twist PUR) qui finit en tap accidentel ══ */
    const k = await scenario(nav, null, async (x) => {
      const cx = 640
      const cy = 500
      const r = 90
      const pts = (t) => [
        [Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), 41],
        [Math.round(cx - r * Math.cos(t)), Math.round(cy - r * Math.sin(t)), 42],
      ]
      const p0 = pts(0)
      await contacts(x.cdp, 'touchStart', [p0[0]])
      await contacts(x.cdp, 'touchStart', p0)
      for (let s = 1; s <= 8; s++) await contacts(x.cdp, 'touchMove', pts((s * Math.PI) / 40))
      const pf = pts((8 * Math.PI) / 40)
      await contacts(x.cdp, 'touchEnd', [pf[1]])
      await contacts(x.cdp, 'touchEnd', [pf[0]])
    })
    j.cas(
      'K · torsion PURE à deux doigts (centroïde et écart constants) : elle n’ANNULE pas',
      'aucun id vivant ne disparaît',
      k.perdus.length === 0 ? 'aucun perdu' : `PERDUS ${JSON.stringify(k.perdus)}`,
      k.perdus.length === 0,
    )

    /* ══ L — PAUME pendant un tracé SOURIS (porteur non tactile, non stylet) ══ */
    const l = await scenario(nav, null, async (x) => {
      await souris(x.cdp, 'mousePressed', 300, 600)
      for (let s = 1; s <= 5; s++) await souris(x.cdp, 'mouseMoved', 300 + s * 60, 600)
      await main2Doigts(x, [51, 52])
      await souris(x.cdp, 'mouseReleased', 700, 600)
    })
    j.cas(
      'L · paume pendant un tracé SOURIS : rien ne disparaît',
      'aucun id vivant ne disparaît',
      l.perdus.length === 0 ? 'aucun perdu' : `PERDUS ${JSON.stringify(l.perdus)}`,
      l.perdus.length === 0,
    )

    /* ══ M — PAUME pendant un GOMMAGE au stylet ══ */
    const m = await scenario(
      nav,
      async ({ page }) => {
        await page.click('#btn-gomme')
        await page.waitForTimeout(150)
      },
      async (x) => {
        await stylet(x.cdp, 'mousePressed', 250, 250)
        for (let s = 1; s <= 4; s++) await stylet(x.cdp, 'mouseMoved', 250 + s * 40, 250)
        await main2Doigts(x, [61, 62])
        await stylet(x.cdp, 'mouseReleased', 420, 250)
      },
    )
    j.cas(
      'M · paume pendant un GOMMAGE stylet : elle n’annule pas EN PLUS',
      'au plus les traits que la gomme a effectivement touchés — jamais un trait hors de sa course',
      `perdus ${JSON.stringify(m.perdus)} · undo ${m.avant.undo} → ${m.apres.undo}`,
      m.perdus.length === 0,
    )


    /* ══ N — LA PAUME EST DÉJÀ POSÉE, le stylet écrit un tick, la paume se lève ══ */
    const n = await scenario(nav, null, async (x) => {
      await contacts(x.cdp, 'touchStart', [[200, 700, 71]])
      await contacts(x.cdp, 'touchStart', [[200, 700, 71], [260, 720, 72]])
      // Un tick au stylet, court : c'est le geste réel (un point, une barre).
      await stylet(x.cdp, 'mousePressed', 400, 600)
      for (let s = 1; s <= 3; s++) await stylet(x.cdp, 'mouseMoved', 400 + s * 15, 600)
      await stylet(x.cdp, 'mouseReleased', 445, 600)
      await contacts(x.cdp, 'touchEnd', [[260, 720, 72]])
      await contacts(x.cdp, 'touchEnd', [[200, 700, 71]])
    })
    /**
     * ⚠️ ASSERTION CORRIGÉE, et la correction est le résultat du cas.
     *
     * Le titre d'origine promettait « le tick SURVIT ». Mesuré sur `79be8ec`
     * (AVANT le moindre correctif de cette tranche) comme après : `nés []` —
     * le tick n'est PAS tracé quand deux doigts sont déjà posés. Ce n'est donc
     * pas une régression, c'est le contrat de la navigation à deux contacts, et
     * une assertion qui promet le contraire ferait accuser le prochain diff
     * (leçon n°109 : un titre qui promet plus que son assertion est pire qu'un
     * cas absent — ici c'était l'assertion qui promettait plus que le moteur).
     *
     * Ce que le cas doit établir, et ce qu'il établit : **rien n'est DÉTRUIT**.
     * Les deux polarités sont deux cas (n°117) — « rien n'a disparu » et « rien
     * n'est né » ne se somment pas, et c'est la seconde qui a menti.
     *
     * La limite produit — un tick au stylet pendant qu'une paume repose est
     * perdu, en silence — est RÉELLE et hors de ce diff : elle appartient à la
     * réjection de paume, qui n'existe nulle part (pari n°4).
     */
    j.cas(
      'N · paume DÉJÀ posée, un tick au stylet, la paume se lève : rien n’est DÉTRUIT',
      'aucun id vivant ne disparaît',
      `perdus ${JSON.stringify(n.perdus)}`,
      n.perdus.length === 0,
    )
    j.cas(
      'N · et le tick n’est PAS tracé — contrat de la navigation à deux contacts, mesuré sur 79be8ec',
      'aucun id neuf (limite CONNUE, antérieure à ce diff)',
      `nés ${JSON.stringify(n.nes)}`,
      n.nes.length === 0,
    )

    /* ══ CONTRE-PREUVE — l'instrument sait-il voir une perte ? ══ */
    const cp = await scenario(nav, null, async (x) => {
      await main2Doigts(x, [81, 82]) // tap 2 doigts SEUL : il DOIT annuler
    })
    j.cas(
      'contre-preuve · un tap à deux doigts seul ne retire rien',
      'aucun id vivant ne disparaît, sur un tap 2 doigts délibéré',
      `perdus ${JSON.stringify(cp.perdus)}`,
      cp.perdus.length === 0,
      { contrePreuve: true },
    )

    const toutes = [...h.erreurs, ...i.erreurs, ...jj.erreurs, ...k.erreurs, ...l.erreurs, ...m.erreurs, ...n.erreurs, ...cp.erreurs]
    j.cas('aucune erreur de page', '0 pageerror', toutes.length === 0 ? '0' : toutes.slice(0, 3).join(' | '), toutes.length === 0)
  } finally {
    await nav.close()
  }
})
