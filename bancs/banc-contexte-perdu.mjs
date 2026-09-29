/**
 * BANC DU CONTEXTE PERDU (constat A30, atelier du 29/09) — une perte du contexte
 * WebGL ne doit plus laisser une page blanche MUETTE.
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Dans l'atelier (build de prod, GPU réel d'un Air 8 Go, 24 258 traits), le
 * contexte a été perdu : canvas BLANC (on voit le fond de page), aucun message,
 * rien d'écrit. L'app n'écoutait ni `webglcontextlost` ni `webglcontextrestored`.
 *
 * ═══════════════════ COMMENT ON FABRIQUE UNE PERTE ═══════════════════
 *
 * Par l'extension `WEBGL_lose_context` du contexte de l'app (`__encre.gl`) :
 * `loseContext()` produit l'événement `webglcontextlost` que le navigateur émet
 * sur une vraie perte, et `restoreContext()` le `webglcontextrestored` qu'il émet
 * quand il rend le contexte. On n'utilise PAS `renderer.context.forceContextLoss`
 * de Pixi : il restaure tout seul au tick suivant, ce qu'une vraie perte ne fait pas.
 *
 * ═══════════════════ CE QU'IL MESURE, ET OÙ ═══════════════════
 *
 * L'ÉCRAN, par capture (`page.screenshot`, décodée dans un canvas 2D — qui, lui,
 * survit à la perte WebGL) : c'est ce que voit l'utilisateur, et c'est le seul
 * instrument qui voie un canvas mort. `renderer.extract` relirait le contexte
 * perdu lui-même. Le fond de page a la couleur du papier : un canvas mort ne se
 * voit donc qu'à l'ENCRE, d'où des zones posées sur des traits connus.
 *
 * Le DISQUE, par une seconde connexion IndexedDB à la base de l'app — jamais en
 * fermant la page : `pagehide` écrirait lui aussi, et masquerait ce qu'on mesure.
 *
 * ⚠️ Le bloc AVEC persistance tourne SANS `?seed=` dans un profil Playwright
 * NEUF et ÉPHÉMÈRE (le motif de `banc-ecriture-refusee`) : sa base IndexedDB n'est
 * pas celle du Chrome de Reda, et le pont MCP ne démarre pas sans `?pont=1` et
 * un jeton. Rien ici ne touche au document de Reda.
 *
 * Régimes joués (leçon n°27) : direct, composite (2 calques), legacy, champ
 * lointain (tuiles), effet de calque masqué, et la persistance (écriture réussie,
 * puis refusée). `ENCRE_HEADED=1` rejoue le tout sur le GPU réel.
 */

import { chromium } from 'playwright-core'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'
const W = 1200
const H = 800

/** Le début du message de perte, tel que l'app l'écrit. */
const TETE = "L'affichage graphique a été perdu"
/** Luminance sous laquelle un px de capture compte comme ENCRE (papier ≈ 244). */
const LUM_ENCRE = 150
/** Trois bandes horizontales, chacune autour d'UN trait tracé à son centre. */
const Z_A = { x: 450, y: 370, width: 300, height: 60 } // trait A, y = 400, posé AVANT la perte
const Z_B = { x: 450, y: 440, width: 300, height: 60 } // trait B, y = 470, posé PENDANT la perte
const Z_C = { x: 450, y: 510, width: 300, height: 60 } // trait C, y = 540, posé APRÈS restauration
/** La zone du champ lointain : un large pan de la planche dense. */
const Z_FAR = { x: 450, y: 300, width: 300, height: 200 }
/** Écart relatif toléré entre deux relevés « identiques » d'une même scène. */
const TOL_REL = 0.01
/** Débounce de `persist` (`persist.ts`), en ms : la mesure « écrit à la perte »
 * n'a de sens que si elle tombe AVANT lui. */
const DEBOUNCE_MS = 800

/* ─────────────────────────────── outillage ─────────────────────────────── */

const dodo = (page, ms) => page.waitForTimeout(ms)
const proche = (a, b, tol = TOL_REL) => Math.abs(a - b) <= Math.max(2, b * tol)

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

/** LE BANDEAU tel que l'utilisateur le VOIT (DOM, pas une variable — n°93). */
const bandeau = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('sans-sauvegarde')
    const r = document.getElementById('sans-sauvegarde-recharger')
    const vu = (e) => e !== null && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden'
    return {
      visible: el !== null && el.hidden === false && vu(el),
      recharger: r !== null && vu(r),
      texte: el === null ? '' : (document.getElementById('sans-sauvegarde-texte')?.textContent ?? '').trim(),
    }
  })

const toastTexte = (page) =>
  page.evaluate(() => {
    const t = document.getElementById('toast')
    return t !== null && t.classList.contains('visible') ? (t.textContent ?? '').trim() : ''
  })

const etat = (page) =>
  page.evaluate(() => {
    const st = window.__encre.state()
    return {
      perdu: window.__encre.gl.isContextLost(),
      far: st.farMode,
      composite: st.composite,
      calques: st.calques.length,
      mounted: st.mounted,
      traits: window.__encre.strokes.filter((s) => !s.deleted).length,
    }
  })

/** PERD le contexte, et attend que la page l'ait constaté. L'extension est
 * gardée sur `window` : sur un contexte perdu, `getExtension` rend `null`, et
 * `restoreContext` n'est plus atteignable autrement. */
async function perdre(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const E = window.__encre
        window.__ext ??= E.gl.getExtension('WEBGL_lose_context')
        E.app.canvas.addEventListener('webglcontextlost', () => setTimeout(resolve, 0), { once: true })
        window.__ext.loseContext()
      }),
  )
  await frame(page, 6)
  await dodo(page, 250)
}

async function restaurer(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        window.__encre.app.canvas.addEventListener('webglcontextrestored', () => setTimeout(resolve, 0), { once: true })
        window.__ext.restoreContext()
      }),
  )
  await frame(page, 10)
  await dodo(page, 400)
}

const tracer = (cdp, y) => geste(cdp, segment(480, y, 720, y, 24), { type: 'pen', pression: 0.8 })

async function stable(page) {
  await frame(page, 10)
  // Le fondu de naissance court sur l'horloge RÉELLE (leçon n°46).
  await dodo(page, 400)
}

/* ─────────────────── un régime : perte, annonce, restauration ─────────────────── */

/**
 * Le tronc commun des régimes de rendu : un trait A, la perte (canvas mort +
 * annonce), la restauration (A rendu au pixel près, annonce retirée).
 * `prep` monte le régime, `premisse` le PROUVE sur l'état (jamais déduit de la query).
 */
async function regime(j, nom, query, prep, premisse) {
  const h = await ouvrir({ query, base: BASE, w: W, h: H })
  try {
    const { page, cdp, erreurs } = h
    if (prep) await prep(page)
    await tracer(cdp, 400)
    await stable(page)
    const e0 = await etat(page)
    const avant = await encre(page, Z_A)
    j.cas(`${nom} · prémisse : régime engagé, trait A à l'écran`, premisse.attendu,
      `${JSON.stringify(e0)} · encre A ${avant}`, premisse.ok(e0) && avant > 500)

    await perdre(page)
    const pendant = await encre(page, Z_A)
    const b1 = await bandeau(page)
    j.cas(`${nom} · la perte est ANNONCÉE sur un canvas mort`, `perdu, encre A 0, bandeau visible commençant par « ${TETE} », Recharger visible`,
      `perdu ${(await etat(page)).perdu} · encre A ${pendant} · ${JSON.stringify(b1)}`,
      pendant === 0 && b1.visible && b1.recharger && b1.texte.startsWith(TETE))

    await restaurer(page)
    const apres = await encre(page, Z_A)
    const b2 = await bandeau(page)
    j.cas(`${nom} · restauré : le trait A est RE-RENDU, l'annonce est retirée`, `encre A ≈ ${avant} (±${TOL_REL * 100} %), bandeau masqué, aucune erreur`,
      `encre A ${apres} · bandeau ${b2.visible} · erreurs ${erreurs.length}`,
      proche(apres, avant) && !b2.visible && erreurs.length === 0)
  } finally {
    await h.fermer()
  }
}

/* ──────────────────────────────── le banc ──────────────────────────────── */

await jouer('BANC DU CONTEXTE PERDU — une perte WebGL se DIT, écrit le document, et se répare si le navigateur rend le contexte', async (j) => {
  /* ══ 1. DIRECT (?seed=1, un calque) — le parcours complet ══ */
  {
    const h = await ouvrir({ query: '?seed=1', base: BASE, w: W, h: H })
    try {
      const { page, cdp, erreurs } = h
      await tracer(cdp, 400)
      await stable(page)
      const avant = await encre(page, Z_A)
      const b0 = await bandeau(page)
      j.cas('direct · prémisse : trait A à l’écran, bandeau caché, contexte vivant', 'encre A > 500, bandeau masqué',
        `encre A ${avant} · bandeau ${b0.visible} · ${JSON.stringify(await etat(page))}`,
        avant > 500 && !b0.visible)

      await perdre(page)
      const e1 = await etat(page)
      const pendant = await encre(page, Z_A)
      j.cas('direct · prémisse : contexte PERDU, canvas mort (le symptôme de l’atelier)', 'isContextLost, encre A 0',
        `perdu ${e1.perdu} · encre A ${pendant}`, e1.perdu && pendant === 0)
      j.cas('direct · la sonde VOIT la perte (zone pendant = zone avant)', `encre A ${avant}`, `encre A ${pendant}`,
        pendant === avant, { contrePreuve: true })

      const b1 = await bandeau(page)
      j.cas('(1) la perte est ANNONCÉE : bandeau visible, bouton Recharger visible', 'visible + Recharger',
        JSON.stringify(b1), b1.visible && b1.recharger)
      j.cas('(2) le texte dit la perte ET le vrai sort du dessin (?seed= : enregistrement coupé)',
        `« ${TETE} … l'enregistrement est coupé … exporte », jamais « ton dessin est enregistré »`, b1.texte,
        b1.texte.startsWith(TETE) && /enregistrement est coupé/.test(b1.texte) && /exporte/.test(b1.texte) &&
          !/ton dessin est enregistré/.test(b1.texte))
      j.cas('(2) la sonde de vérité sait dire non : sous ?seed= le texte ne peut pas dire « enregistré »',
        '« ton dessin est enregistré »', b1.texte, /ton dessin est enregistré/.test(b1.texte), { contrePreuve: true })

      // PENDANT la perte : le ticker tourne, un trait à l'aveugle entre au
      // DOCUMENT, rien ne jette.
      const t0 = await page.evaluate(() => window.__encre.app.ticker.lastTime)
      const n0 = e1.traits
      await tracer(cdp, 470)
      await frame(page, 10)
      await dodo(page, 300)
      const t1 = await page.evaluate(() => window.__encre.app.ticker.lastTime)
      const e2 = await etat(page)
      const b2 = await bandeau(page)
      j.cas('(3) pendant la perte : le ticker tourne, un trait à l’aveugle entre au document, aucune erreur, l’annonce reste',
        `ticker avance, traits ${n0 + 1}, 0 erreur, bandeau visible`,
        `ticker ${t0.toFixed(0)} → ${t1.toFixed(0)} · traits ${e2.traits} · erreurs ${JSON.stringify(erreurs)} · bandeau ${b2.visible}`,
        t1 > t0 && e2.traits === n0 + 1 && erreurs.length === 0 && b2.visible)

      await restaurer(page)
      const e3 = await etat(page)
      const aA = await encre(page, Z_A)
      const aB = await encre(page, Z_B)
      const b3 = await bandeau(page)
      const t3 = await toastTexte(page)
      j.cas('(4) restoreContext : le dessin est RE-RENDU (A au pixel près, B posé à l’aveugle visible)',
        `vivant, encre A ≈ ${avant}, encre B > ${Math.round(avant / 2)}`,
        `perdu ${e3.perdu} · encre A ${aA} · encre B ${aB}`,
        !e3.perdu && proche(aA, avant) && aB > avant / 2)
      j.cas('(4) restauré : l’annonce est RETIRÉE et le retour est dit', 'bandeau masqué, toast « Affichage graphique rétabli »',
        `bandeau ${b3.visible} · toast « ${t3} »`, !b3.visible && /Affichage graphique rétabli/.test(t3))

      await tracer(cdp, 540)
      await stable(page)
      const aC = await encre(page, Z_C)
      j.cas('(5) un trait posé APRÈS la restauration s’affiche', `encre C > ${Math.round(avant / 2)}`, `encre C ${aC}`, aC > avant / 2)

      // (6) RECHARGER — la sortie. Une seconde perte, puis le VRAI bouton.
      await perdre(page)
      const b4 = await bandeau(page)
      let recharge = 'bouton invisible — pas de clic'
      let apresReload = null
      if (b4.recharger) {
        await Promise.all([page.waitForEvent('load', { timeout: 20000 }), page.click('#sans-sauvegarde-recharger')])
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 6)
        apresReload = { ...(await etat(page)), bandeau: (await bandeau(page)).visible }
        recharge = JSON.stringify(apresReload)
      }
      j.cas('(6) « Recharger » recharge : contexte neuf, bandeau disparu', 'rechargé, perdu false, bandeau masqué', recharge,
        apresReload !== null && apresReload.perdu === false && apresReload.bandeau === false)
    } finally {
      await h.fermer()
    }
  }

  /* ══ 1bis. VIGNETTES — une lecture GPU sur un contexte perdu rend du VIDE ══ */
  {
    /** Px d'encre (alpha > 64) de la vignette du calque de rang 0 — le canvas
     * du PANNEAU, c'est-à-dire ce que l'utilisateur voit. Il existe et se peint
     * panneau FERMÉ ; l'ouvrir ferait manger le geste suivant par sa fermeture
     * (constat n°32). */
    const vignette = (page) =>
      page.evaluate(() => {
        const cv = document.querySelector('#calques .rangée[data-stack="0"] .vignette canvas')
        if (cv === null) return -1
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
        let n = 0
        for (let i = 3; i < d.length; i += 4) if (d[i] > 64) n++
        return n
      })
    /** Au repos assez longtemps pour que le ticker ait pu capturer (≥ 400 ms
     * entre deux vignettes, caméra immobile, aucun geste). */
    const repos = async (page) => {
      await frame(page, 10)
      await dodo(page, 1500)
      await frame(page, 10)
    }
    // L'ORACLE d'abord : la même scène (A puis B), tracée SANS perte. Compter
    // « plus de pixels qu'avant » ne vaut rien — la vignette cadre le contenu,
    // et deux traits s'y dessinent plus petits qu'un seul (premier jet du banc :
    // 838 px pour A seul, 695 pour A + B).
    let oracle = -1
    {
      const t = await ouvrir({ query: '?seed=1', base: BASE, w: W, h: H })
      try {
        await tracer(t.cdp, 400)
        await tracer(t.cdp, 470)
        await repos(t.page)
        oracle = await vignette(t.page)
      } finally {
        await t.fermer()
      }
    }
    const h = await ouvrir({ query: '?seed=1', base: BASE, w: W, h: H })
    try {
      const { page, cdp, erreurs } = h
      await tracer(cdp, 400)
      await repos(page)
      const v0 = await vignette(page)
      j.cas('vignette · prémisse : la vignette du calque montre le trait A', 'vignette > 20 px d’encre', `vignette ${v0}`, v0 > 20)

      await perdre(page)
      await tracer(cdp, 470) // le calque redevient SALE pendant la perte
      await repos(page)
      const v1 = await vignette(page)
      j.cas('vignette · pendant la perte, la vignette GARDE la dernière bonne (jamais une capture vide)',
        `vignette ≈ ${v0} (pas 0)`, `vignette ${v1} · traits ${(await etat(page)).traits}`, v1 > 0 && proche(v1, v0, 0.05))

      await restaurer(page)
      await repos(page)
      const v2 = await vignette(page)
      j.cas('vignette · restauré : la vignette se REFAIT avec le trait posé à l’aveugle (= l’oracle sans perte)',
        `vignette ≈ ${oracle} (±5 %, oracle A + B sans perte), ≠ ${v0} (A seul)`,
        `vignette ${v2} · erreurs ${erreurs.length}`, oracle > 20 && proche(v2, oracle, 0.05) && !proche(v2, v0, 0.05) && erreurs.length === 0)
    } finally {
      await h.fermer()
    }
  }

  /* ══ 2-3. COMPOSITE et LEGACY — le même tronc ══ */
  await regime(j, 'composite', '?seed=1', async (page) => {
    await page.click('#btn-calques')
    await dodo(page, 200)
    await page.click('#calques .entete button:last-child')
    await dodo(page, 200)
    await page.click('#btn-calques')
    await dodo(page, 200)
  }, { attendu: '2 calques, composite true', ok: (e) => e.calques === 2 && e.composite === true })
  await regime(j, 'legacy', '?seed=1&legacy=1', null,
    { attendu: 'un mesh individuel monté (mounted > 0), pas composite', ok: (e) => e.mounted > 0 && e.composite === false })

  /* ══ 4. CHAMP LOINTAIN (?seed=8000, dézoom) — les TUILES ══ */
  {
    const h = await ouvrir({ query: '?seed=8000', base: BASE, w: W, h: H })
    try {
      const { page, erreurs } = h
      await dodo(page, 1200)
      await page.evaluate(() => {
        const c = window.__encre.camera
        c.zoomAtDirect(600, 400, 0.05 / c.tzoom)
      })
      await dodo(page, 2500)
      await frame(page, 10)
      const e0 = await etat(page)
      const avant = await encre(page, Z_FAR)
      j.cas('lointain · prémisse : farMode engagé, planche à l’écran', 'farMode true, encre > 500',
        `farMode ${e0.far} · encre ${avant}`, e0.far && avant > 500)

      /** Attend que les tuiles se recuisent (cuisson budgétée) — jusqu'à 6 s. */
      const attendreRecuisson = async () => {
        let n = 0
        for (let i = 0; i < 20; i++) {
          await dodo(page, 300)
          await frame(page, 4)
          n = await encre(page, Z_FAR)
          if (proche(n, avant, 0.05)) break
        }
        return n
      }

      await perdre(page)
      const pendant = await encre(page, Z_FAR)
      const b1 = await bandeau(page)
      j.cas('lointain · la perte est ANNONCÉE sur un canvas mort', `encre 0, bandeau « ${TETE} »`,
        `encre ${pendant} · ${JSON.stringify(b1)}`, pendant === 0 && b1.visible && b1.texte.startsWith(TETE))
      await restaurer(page)
      const apres = await attendreRecuisson()
      const b2 = await bandeau(page)
      j.cas('lointain · restauré : les tuiles sont RECUITES (pas vides à vie), l’annonce retirée',
        `encre ≈ ${avant} (±5 %), bandeau masqué, 0 erreur`, `encre ${apres} · bandeau ${b2.visible} · erreurs ${erreurs.length}`,
        proche(apres, avant, 0.05) && !b2.visible && erreurs.length === 0)

      // CONTRE-PREUVE (leçon n°75, temps 1) : `tiles.clear` neutralisé sur
      // l'instance même que l'app appelle — la sonde DOIT revoir l'écran vide.
      await page.evaluate(() => { window.__encre.tiles.clear = () => {} })
      await perdre(page)
      await restaurer(page)
      const sabote = await attendreRecuisson()
      j.cas('lointain · sans `tiles.clear` à la restauration, les tuiles restent vides', `encre ≈ ${avant}`, `encre ${sabote}`,
        proche(sabote, avant, 0.05), { contrePreuve: true })
    } finally {
      await h.fermer()
    }
  }

  /* ══ 5. EFFET DE CALQUE MASQUÉ — la couverture mémorisée ══ */
  {
    const h = await ouvrir({ query: '?seed=1', base: BASE, w: W, h: H })
    try {
      const { page, cdp, erreurs } = h
      await tracer(cdp, 400)
      await stable(page)
      const net = await encre(page, Z_A)
      // Un flou sur le calque, masqué à la moitié GAUCHE du trait.
      const nMasque = await page.evaluate(() => {
        const E = window.__encre
        E.stack.setFx(E.stack.activeId, 'flou', { rayon: 12 })
        const [x0, y0] = E.camera.screenToWorld(480, 400)
        const [x1, y1] = E.camera.screenToWorld(600, 400)
        return E.fxMasquePoser([{ pts: [x0, y0, x1, y1], r: 40 }])
      })
      await stable(page)
      const avant = await encre(page, Z_A)
      j.cas('masque · prémisse : le flou masqué agit (encre A diminuée par le flou)', `masque posé, encre < ${net}`,
        `traits de masque ${nMasque} · encre nette ${net} → floutée ${avant}`, nMasque === 1 && avant < net * 0.8)

      await perdre(page)
      await restaurer(page)
      await stable(page)
      const apres = await encre(page, Z_A)
      j.cas('masque · restauré : l’effet masqué est RE-RENDU (pas l’encre nette)', `encre A ≈ ${avant} (±${TOL_REL * 100} %), 0 erreur`,
        `encre A ${apres} (nette : ${net}) · erreurs ${erreurs.length}`, proche(apres, avant) && erreurs.length === 0)

      // CONTRE-PREUVE : l'invalidation de la couverture neutralisée.
      await page.evaluate(() => { window.__encre.stack.contexteRestaure = () => {} })
      await perdre(page)
      await restaurer(page)
      await stable(page)
      const sabote = await encre(page, Z_A)
      j.cas('masque · sans `contexteRestaure`, la couverture revient vierge', `encre A ≈ ${avant}`, `encre A ${sabote}`,
        proche(sabote, avant), { contrePreuve: true })
    } finally {
      await h.fermer()
    }
  }

  /* ══ 6. AVEC PERSISTANCE — écrit à la perte, et dit vrai sur le disque ══ */
  {
    const nav = await chromium.launch({ executablePath: CHROME, headless: process.env.ENCRE_HEADED !== '1' })
    try {
      const ctx = await nav.newContext({ viewport: { width: W, height: H } })
      const page = await ctx.newPage()
      const erreurs = []
      page.on('pageerror', (e) => erreurs.push(String(e)))
      await page.goto(BASE, { waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 6)
      // Les transactions, OBSERVÉES (addEventListener, jamais `tx.on…` : la
      // persistance écrit ces propriétés-là) — et un avortement ARMABLE.
      await page.evaluate(() => {
        window.__m = { tx: [], sabotage: 0 }
        const origTx = IDBDatabase.prototype.transaction
        IDBDatabase.prototype.transaction = function (...a) {
          const t = origTx.apply(this, a)
          const rec = { mode: a[1] ?? 'readonly', etat: 'en cours', t: performance.now() }
          if (rec.mode === 'readwrite') window.__m.tx.push(rec)
          t.addEventListener('complete', () => { rec.etat = 'complete' })
          t.addEventListener('abort', () => { rec.etat = 'ABORT' })
          Object.defineProperty(t, '__rec', { value: rec, enumerable: false })
          return t
        }
        const origPut = IDBObjectStore.prototype.put
        IDBObjectStore.prototype.put = function (...a) {
          const res = origPut.apply(this, a)
          const r = this.transaction.__rec
          if (window.__m.sabotage > 0 && r && r.mode === 'readwrite') {
            window.__m.sabotage--
            r.saboter = true
            queueMicrotask(() => { try { this.transaction.abort() } catch { /* déjà finie */ } })
          }
          return res
        }
        // ⚠️ LE VIDAGE À LA PERTE VALIDE D'AVANCE (`flush(true)` → `tx.commit()`
        // juste après ses `put`) : une transaction en cours de validation ne
        // s'avorte plus, l'`abort()` de la micro-tâche jetait en silence et le
        // sabotage ne mordait pas (premier passage : `["complete"]`). Une
        // transaction sabotée n'est donc pas validée d'avance — c'est le refus
        // à la validation d'un quota atteint.
        const origCommit = IDBTransaction.prototype.commit
        IDBTransaction.prototype.commit = function (...a) {
          if (this.__rec?.saboter) return undefined
          return origCommit.apply(this, a)
        }
      })

      /**
       * Trace `n` traits (PointerEvent sur le canvas — le motif de
       * `banc-ecriture-refusee`), compte le DISQUE tout de suite, PERD le
       * contexte, puis recompte le disque dès la perte constatée — le tout en
       * UNE évaluation, pour rester loin sous le débounce.
       */
      const salve = (n, y) =>
        page.evaluate(
          async ([nb, yy]) => {
            const E = window.__encre
            const c = E.app.canvas
            const env = (type, x, y) =>
              c.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'pen', clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1, button: 0, pressure: 0.7, isPrimary: true, bubbles: true, cancelable: true }))
            for (let i = 0; i < nb; i++) {
              const x = 300 + i * 40
              env('pointerdown', x, yy)
              env('pointermove', x + 12, yy)
              env('pointermove', x + 24, yy)
              env('pointerup', x + 24, yy)
            }
            const tTrace = performance.now()
            const disque = () =>
              new Promise((resolve, reject) => {
                const r = indexedDB.open(E.ecriture().base)
                r.onerror = () => reject(r.error)
                r.onsuccess = () => {
                  const db = r.result
                  const q = db.transaction('strokes', 'readonly').objectStore('strokes').count()
                  q.onsuccess = () => { db.close(); resolve(q.result) }
                  q.onerror = () => { db.close(); reject(q.error) }
                }
              })
            const memoire = E.strokes.length
            const avant = await disque()
            const nTx = window.__m.tx.length
            window.__ext ??= E.gl.getExtension('WEBGL_lose_context')
            await new Promise((resolve) => {
              c.addEventListener('webglcontextlost', () => setTimeout(resolve, 0), { once: true })
              window.__ext.loseContext()
            })
            // Créée APRÈS la transaction de la perte : IndexedDB sert les
            // transactions qui se recouvrent dans l'ordre de création, même
            // entre deux connexions — cette lecture voit donc son effet.
            const apres = await disque()
            return { memoire, avant, apres, ms: +(performance.now() - tTrace).toFixed(0), txPerte: window.__m.tx.slice(nTx).map((t) => t.etat) }
          },
          [n, y],
        )

      /** Guette le bandeau pendant `ms` : tous les textes vus, dans l'ordre. */
      const guetter = async (ms) => {
        const vus = []
        const t0 = Date.now()
        while (Date.now() - t0 < ms) {
          const b = await bandeau(page)
          if (b.visible && vus[vus.length - 1] !== b.texte) vus.push(b.texte)
          await dodo(page, 40)
        }
        return vus
      }

      const ec = await page.evaluate(() => window.__encre.ecriture())
      j.cas('persistance · prémisse : écriture VIVANTE, base éphémère du profil de banc', 'enabled true, pas de lecture seule',
        JSON.stringify({ enabled: ec.enabled, lectureSeule: ec.lectureSeule, base: ec.base }), ec.enabled === true && ec.lectureSeule === false)

      // 6a — L'ÉCRITURE À LA PERTE.
      const s1 = await salve(12, 300)
      j.cas('persistance · prémisse : la perte tombe AVANT le débounce', `< ${DEBOUNCE_MS - 100} ms entre le dernier trait et la relecture`,
        `${s1.ms} ms`, s1.ms < DEBOUNCE_MS - 100)
      j.cas('persistance · le disque était EN RETARD juste avant la perte (sinon rien ne prouve l’écriture à la perte)',
        `disque = mémoire (${s1.memoire})`, `disque ${s1.avant} / mémoire ${s1.memoire}`, s1.avant === s1.memoire, { contrePreuve: true })
      j.cas('(7) la perte ÉCRIT le document tout de suite (flush, pas le débounce)', `disque = mémoire (${s1.memoire}) dès la perte, une transaction lancée`,
        `disque ${s1.apres} / mémoire ${s1.memoire} · transactions de la perte ${JSON.stringify(s1.txPerte)}`,
        s1.apres === s1.memoire && s1.txPerte.length >= 1)
      const vus1 = await guetter(600)
      const fin1 = (await bandeau(page)).texte
      j.cas('(8) le bandeau dit « ton dessin est enregistré » — une fois la transaction TERMINÉE',
        `« ${TETE} (…) — ton dessin est enregistré. »`, `vus ${JSON.stringify(vus1)} · final « ${fin1} »`,
        fin1.startsWith(TETE) && /— ton dessin est enregistré\.$/.test(fin1))

      // 6b — L'ÉCRITURE REFUSÉE À LA PERTE : le bandeau ne doit PAS dire
      // « enregistré » avant que le lot repris soit vraiment passé.
      await restaurer(page)
      const bR = await bandeau(page)
      await page.evaluate(() => { window.__m.sabotage = 1 })
      const s2 = await salve(5, 380)
      const vus2 = await guetter(DEBOUNCE_MS + 1600)
      const fin2 = (await bandeau(page)).texte
      const echec = vus2.findIndex((t) => /écriture a échoué/.test(t))
      const enregistreAvantEchec = vus2.slice(0, echec < 0 ? vus2.length : echec).some((t) => /ton dessin est enregistré/.test(t))
      const txs = await page.evaluate(() => window.__m.tx.map((t) => t.etat))
      j.cas('persistance · prémisse : restauré avant la 2e perte, et la transaction de la perte a bien été REFUSÉE',
        'bandeau masqué après restauration, un ABORT', `bandeau ${bR.visible} · transactions ${JSON.stringify(s2.txPerte)}`,
        !bR.visible && s2.txPerte.includes('ABORT'))
      j.cas('(9) écriture refusée à la perte : le bandeau dit l’ÉCHEC, jamais « enregistré » avant la reprise',
        '« … a été perdu (…). Une écriture a échoué … », aucun « enregistré » avant',
        `vus ${JSON.stringify(vus2)}`, echec >= 0 && vus2[echec].startsWith(TETE) && !enregistreAvantEchec)
      const disque2 = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const r = indexedDB.open(window.__encre.ecriture().base)
            r.onsuccess = () => {
              const db = r.result
              const q = db.transaction('strokes', 'readonly').objectStore('strokes').count()
              q.onsuccess = () => { db.close(); resolve(q.result) }
            }
          }),
      )
      j.cas('(10) la reprise passée, le bandeau dit « enregistré » et le disque a TOUT', `« … ton dessin est enregistré. », disque = mémoire (${s2.memoire})`,
        `final « ${fin2} » · disque ${disque2} · transactions ${JSON.stringify(txs.slice(-3))} · erreurs ${erreurs.length}`,
        /— ton dessin est enregistré\.$/.test(fin2) && disque2 === s2.memoire && erreurs.length === 0)
    } finally {
      await nav.close()
    }
  }
})
