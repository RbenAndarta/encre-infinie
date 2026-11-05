/**
 * BANC DE LA GOMME PIXEL SUR UN TRAIT À ÉPAISSEUR VERROUILLÉE (constat A5,
 * tranche du 05/11).
 *
 * LE DÉFAUT : la gomme pixel n'avait AUCUN effet sur un trait verrouillé — ni
 * l'aperçu pendant le geste, ni la bande gardée au relâché — à la racine comme
 * en profondeur. Son mesh se posait sans profondeur (« devant tout »), or la
 * gomme pixel n'efface pas : elle grave une profondeur que l'encre plus
 * ancienne teste (leçon n°95).
 *
 * CE QU'IL MESURE, sur CAPTURE D'ÉCRAN, à ×1 et à ×10¹² (étage ≥ 1), en mode
 * chunké (en `?legacy=1` la gomme pixel est inerte par construction) :
 *  (P) prémisse : un trait VERROUILLÉ (y 330) et un LIBRE (y 470) posés, une
 *      bande de gomme verticale en x 640 qui les croise tous les deux, et la
 *      colonne x 636-644 encrée AVANT la gomme pour chacun ;
 *  (A) APERÇU — gomme posée et tirée, pas relâchée : la colonne du verrouillé
 *      est rendue au papier (≤ 10 % de l'encre d'avant), comme celle du libre ;
 *  (R) RELÂCHÉ : même mesure après le lever ;
 *  (Z) le trou TIENT après un zoom ×2 (le mesh verrouillé est recuit à la
 *      dérive, `retessVisible` → la porte) ;
 *  (T) le trait verrouillé N'EST PAS CACHÉ par un surligneur plus récent qui le
 *      croise (la classe A69 : un mesh qui teste la profondeur sans être à sa
 *      place serait rejeté sous le translucide) — au croisement, l'encre reste
 *      sombre (luminance ≤ celle du surligneur seul − 60).
 *
 *  (D) VUE DENSE (`?seed=8000`, ×0,02, champ lointain couvert par les tuiles —
 *      garde du 05/11) : « jamais moins effacé que l'aperçu » — l'encre de la
 *      colonne au relâché n'excède pas celle de l'aperçu (le verrouillé y est
 *      « devant tout », sans trou, à l'aperçu comme au relâché : limite nommée).
 *
 *  (E) un verrouillé TRANSLUCIDE (Surligneur) en vue dense porte l'AlphaFilter
 *      (opacité du mesh 1, un filtre) — sans profondeur écrite, une opacité
 *      directe re-saturerait le ruban (A68) — puis, revenu au champ (×1),
 *      l'opacité en direct sans filtre. Lu sur l'état du mesh : c'est la
 *      décision de rendu elle-même, le pixel du corps du trait étant mêlé au
 *      semis en vue dense.
 *
 * Contre-preuve : le témoin (build sans le correctif, `ENCRE_URL_TEMOIN`) doit
 * échouer (R) sur le verrouillé.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-gomme-verrou-epaisseur.mjs
 */
import { ouvrir, geste, frame, jouer, relacher } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const W = 1280
const H = 800
const ZOOMS = [['×1', 1], ['×10¹²', 1e12]]
const YL = 330
const YF = 470
const XG = 640

async function session(base) {
  const { page, cdp, fermer } = await ouvrir({ base, w: W, h: H, query: '' })
  const dodo = async (ms = 300) => { await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms); await frame(page, 4) }
  // Pixels d'encre (écart au papier `ref` > 60) et luminance minimale.
  let ref = [0, 0, 0]
  const lire = async (x0, w, y0, y1) => {
    const png = (await page.screenshot({ clip: { x: x0, y: y0, width: w, height: y1 - y0 } })).toString('base64')
    return page.evaluate(async ([b64, ref]) => {
      const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob())
      const c = new OffscreenCanvas(bmp.width, bmp.height)
      const g = c.getContext('2d')
      g.drawImage(bmp, 0, 0)
      const d = g.getImageData(0, 0, bmp.width, bmp.height).data
      let n = 0
      let lmin = 255
      for (let k = 0; k < d.length; k += 4) {
        if (Math.abs(d[k] - ref[0]) + Math.abs(d[k + 1] - ref[1]) + Math.abs(d[k + 2] - ref[2]) > 60) n++
        const l = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]
        if (l < lmin) lmin = l
      }
      return { n, lmin: Math.round(lmin), px: [d[0], d[1], d[2]] }
    }, [png, ref])
  }
  // Le papier de référence, LU sur la toile vide (on ne suppose aucun thème).
  await dodo(500)
  ref = (await lire(1100, 8, 600, 608)).px
  const papier = ref.join(',')
  const col = (y) => lire(XG - 4, 8, y - 30, y + 30)
  const trait = (y) => { const p = []; for (let i = 0; i <= 40; i++) p.push([340 + i * 15, y, 0.6]); return p }
  const bande = () => { const p = []; for (let i = 0; i <= 30; i++) p.push([XG, 260 + i * 9, 0.6]); return p }
  const verrou = async (on) => {
    const a = await page.evaluate(() => document.getElementById('btn-epaisseur')?.getAttribute('aria-pressed'))
    if ((a === 'true') !== on) { await page.mouse.move(640, 700); await page.keyboard.press('k') }
    await dodo(100)
  }
  const derniers = (n) => page.evaluate((k) => window.__encre.strokes.filter((s) => !s.deleted).slice(-k).map((s) => ({ verrou: !!s.thicknessLocked, erase: !!s.erase, nd: s.nd ?? 0 })), n)
  const out = []
  for (const [nom, z] of ZOOMS) {
    await page.evaluate(([zz]) => { const c = window.__encre.camera; c.zoomAtDirect(640, 400, zz / c.tzoom) }, [z])
    await dodo(500)
    await choisirOutil(page, 'stylo')
    await verrou(true)
    await geste(cdp, trait(YL), { type: 'mouse' })
    await verrou(false)
    await geste(cdp, trait(YF), { type: 'mouse' })
    await dodo(500)
    const avL = await col(YL)
    const avF = await col(YF)
    await choisirOutil(page, 'gomme')
    const mode = await page.evaluate(() => window.__encre.tools.eraserMode)
    const b = bande()
    await geste(cdp, b, { type: 'mouse', sansRelache: true })
    await dodo(300)
    const apL = await col(YL)
    const apF = await col(YF)
    const fin = b[b.length - 1]
    await relacher(cdp, fin[0], fin[1], 'mouse')
    await dodo(600)
    const reL = await col(YL)
    const reF = await col(YF)
    const d = await derniers(3)
    // Zoom ×2 autour de (640, 400) : y 330 → 260, y 470 → 540 ; x 640 reste.
    await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(640, 400, 2) })
    await dodo(800)
    const zL = await col(260)
    await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(640, 400, 0.5) })
    await dodo(500)
    out.push({ nom, mode, d, avL, avF, apL, apF, reL, reF, zL })
    await page.evaluate(() => { const c = window.__encre.camera; c.panDirect(3000, 0) })
    await dodo(300)
  }
  // (T) À ×1, champ neuf : verrouillé (ancien) horizontal en y 330, surligneur
  // (récent, libre) vertical en x 800 qui le croise.
  await choisirOutil(page, 'stylo')
  await verrou(true)
  await geste(cdp, trait(YL), { type: 'mouse' })
  await verrou(false)
  await choisirOutil(page, 'surligneur')
  const v = []; for (let i = 0; i <= 30; i++) v.push([800, 230 + i * 7, 0.6])
  await geste(cdp, v, { type: 'mouse' })
  await dodo(600)
  const croise = await lire(796, 8, YL - 4, YL + 4)
  const surSeul = await lire(796, 8, 400, 420)
  const verSeul = await lire(700, 8, YL - 4, YL + 4)
  await fermer()
  return { out, papier, T: { croise, surSeul, verSeul } }
}

async function dense(base) {
  const { page, cdp, fermer } = await ouvrir({ base, w: W, h: H, query: '?seed=8000' })
  const dodo = async (ms = 300) => { await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms); await frame(page, 4) }
  await frame(page, 8)
  await page.evaluate(() => { const c = window.__encre.camera; c.zoom = c.tzoom = 0.02; c.dirty = true })
  await frame(page, 30)
  await page.waitForFunction(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete, null, { timeout: 90000 }).catch(() => {})
  await page.waitForTimeout(1200)
  await frame(page, 10)
  const lireEncre = async (y) => {
    const png = (await page.screenshot({ clip: { x: XG - 4, y: y - 30, width: 8, height: 60 } })).toString('base64')
    return page.evaluate(async (b64) => {
      const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob())
      const c = new OffscreenCanvas(bmp.width, bmp.height)
      const g = c.getContext('2d')
      g.drawImage(bmp, 0, 0)
      const d = g.getImageData(0, 0, bmp.width, bmp.height).data
      let s = 0
      for (let k = 0; k < d.length; k += 4) s += 765 - d[k] - d[k + 1] - d[k + 2]
      return s
    }, png)
  }
  await choisirOutil(page, 'stylo')
  const a = await page.evaluate(() => document.getElementById('btn-epaisseur')?.getAttribute('aria-pressed'))
  if (a !== 'true') { await page.mouse.move(640, 700); await page.keyboard.press('k') }
  await dodo(100)
  const p = []; for (let i = 0; i <= 40; i++) p.push([340 + i * 15, YL, 0.6])
  await geste(cdp, p, { type: 'mouse' })
  await page.mouse.move(640, 700); await page.keyboard.press('k')
  await dodo(600)
  const far = await page.evaluate(() => ({ far: window.__encre.state().farMode, couvert: window.__encre.tiles.coverageComplete, verrou: !!window.__encre.strokes.filter((s) => !s.deleted).at(-1)?.thicknessLocked }))
  const av = await lireEncre(YL)
  await choisirOutil(page, 'gomme')
  const b = []; for (let i = 0; i <= 30; i++) b.push([XG, 260 + i * 5, 0.6])
  await geste(cdp, b, { type: 'mouse', sansRelache: true })
  await dodo(300)
  const ap = await lireEncre(YL)
  await relacher(cdp, XG, b[b.length - 1][1], 'mouse')
  await dodo(800)
  const re = await lireEncre(YL)
  // (E) un Surligneur verrouillé (translucide), toujours en vue dense.
  await choisirOutil(page, 'surligneur')
  await page.mouse.move(640, 700); await page.keyboard.press('k')
  await dodo(100)
  const q = []; for (let i = 0; i <= 40; i++) q.push([340 + i * 15, 600, 0.6])
  await geste(cdp, q, { type: 'mouse' })
  await page.mouse.move(640, 700); await page.keyboard.press('k')
  await dodo(600)
  const etat = () => page.evaluate(() => {
    const s = window.__encre.strokes.filter((x) => !x.deleted && x.thicknessLocked).at(-1)
    const m = s?.mesh
    return { far: window.__encre.state().farMode, alpha: s?.alpha, mAlpha: m?.alpha ?? null, filtres: m ? (m.filters?.length ?? 0) : null, test: m?.state?.depthTest ?? null }
  })
  const eLoin = await etat()
  // Plongée VERS le trait (×50 autour de son milieu) : il reste à l'écran.
  await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(640, 600, 1 / c.tzoom) })
  await frame(page, 30)
  await page.waitForFunction(() => !window.__encre.state().farMode, null, { timeout: 30000 }).catch(() => {})
  await dodo(600)
  const ePres = await etat()
  await fermer()
  return { far, av, ap, re, eLoin, ePres }
}

const BASE = process.env.ENCRE_URL
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!BASE) throw new Error('ENCRE_URL requis (build servi à part)')
const efface = (av, ap) => av.n > 20 && ap.n <= 0.1 * av.n
await jouer('banc:gomme-verrou-epaisseur (A5)', async (j) => {
  const r = await session(BASE)
  j.cas('prémisse · papier lu sur la toile vide', 'clair (somme > 600)', r.papier, r.papier.split(',').reduce((a, b) => a + +b, 0) > 600)
  for (const x of r.out) {
    const profond = x.nom !== '×1'
    j.cas(`prémisse · ${x.nom} · verrouillé, libre, bande ; gomme pixel ; colonnes encrées`,
      `verrou/libre/bande${profond ? ', nd ≥ 1' : ''}, pixel, > 20 px`,
      `${JSON.stringify(x.d)} · ${x.mode} · L ${x.avL.n} · F ${x.avF.n}`,
      x.d[0]?.verrou === true && x.d[1]?.verrou === false && x.d[2]?.erase === true && x.mode === 'pixel' &&
        (profond ? x.d[0].nd >= 1 : x.d[0].nd === 0) && x.avL.n > 20 && x.avF.n > 20)
    j.cas(`(A) ${x.nom} · aperçu : le libre est creusé`, '≤ 10 %', `${x.avF.n} → ${x.apF.n}`, efface(x.avF, x.apF))
    j.cas(`(A) ${x.nom} · aperçu : le VERROUILLÉ est creusé`, '≤ 10 %', `${x.avL.n} → ${x.apL.n}`, efface(x.avL, x.apL))
    j.cas(`(R) ${x.nom} · relâché : le libre est creusé`, '≤ 10 %', `${x.avF.n} → ${x.reF.n}`, efface(x.avF, x.reF))
    j.cas(`(R) ${x.nom} · relâché : le VERROUILLÉ est creusé`, '≤ 10 %', `${x.avL.n} → ${x.reL.n}`, efface(x.avL, x.reL))
    j.cas(`(Z) ${x.nom} · après zoom ×2 : le trou du verrouillé tient`, '≤ 10 % de l\'encre d\'avant', `${x.avL.n} → ${x.zL.n}`, efface(x.avL, x.zL))
  }
  const t = r.T
  j.cas('(T) ×1 · verrouillé ancien sous un surligneur récent : visible au croisement',
    'lum. min au croisement ≤ surligneur seul − 60',
    `croisement ${t.croise.lmin} · surligneur seul ${t.surSeul.lmin} · verrouillé seul ${t.verSeul.lmin}`,
    t.surSeul.n > 10 && t.verSeul.n > 10 && t.croise.lmin <= t.surSeul.lmin - 60)
  const D = await dense(BASE)
  j.cas('prémisse · (D) vue dense : champ lointain couvert, verrouillé posé', 'farMode · couvert · verrou', JSON.stringify(D.far),
    D.far.far && D.far.couvert && D.far.verrou)
  j.cas('(D) vue dense · jamais moins effacé que l\'aperçu', 'encre relâché ≤ aperçu × 1,05', `avant ${D.av} · aperçu ${D.ap} · relâché ${D.re}`,
    D.av > 0 && D.re <= D.ap * 1.05)
  j.cas('(E) vue dense · verrouillé translucide : AlphaFilter, opacité du mesh 1, sans test', 'far · α < 1 · 1 filtre · mesh 1 · test faux',
    JSON.stringify(D.eLoin), D.eLoin.far && D.eLoin.alpha < 1 && D.eLoin.filtres === 1 && D.eLoin.mAlpha === 1 && D.eLoin.test === false)
  j.cas('(E) retour au champ (×1) · opacité en direct, sans filtre, avec test', '¬far · 0 filtre · mesh = α · test vrai',
    JSON.stringify(D.ePres), D.ePres.far === false && D.ePres.filtres === 0 && D.ePres.mAlpha === D.ePres.alpha && D.ePres.test === true)
  if (TEMOIN) {
    const w = await session(TEMOIN)
    j.cas('contre-preuve · témoin sans le correctif : (R) sur le verrouillé', 'doit être rouge',
      w.out.map((x) => `${x.nom} ${x.avL.n} → ${x.reL.n}`).join(' · '),
      w.out.every((x) => efface(x.avL, x.reL)), { contrePreuve: true })
  } else {
    j.nonJoue('contre-preuve · témoin', 'servir le build sans le correctif et passer ENCRE_URL_TEMOIN')
  }
})
