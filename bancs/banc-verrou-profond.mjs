/**
 * BANC DU VERROU D'ÉPAISSEUR EN ZOOM PROFOND (constat A4, tranche du 04/11).
 *
 * LE DÉFAUT : un trait à épaisseur VERROUILLÉE né dans un étage profond (×10¹²,
 * ×10²⁰) donnait 0 pixel à l'écran — `tessOptionsFor` divisait le `drawZoom` du
 * NŒUD par le zoom composé de RACINE (facteur écrasé à 1e-9), et la passe des
 * verrouillés de `refreshVisible` comparait les bornes du trait (unités du nœud)
 * au rectangle de la vue en unités de racine.
 *
 * CE QU'IL MESURE, sur CAPTURE D'ÉCRAN (ce que voit l'artiste), à ×1, ×10⁶,
 * ×10¹², ×10²⁰ et ×10⁴⁰, en mode chunké et en `?legacy=1` :
 *  (V) un trait VERROUILLÉ posé là est visible, à ±15 % des pixels du même trait
 *      SANS verrou posé juste en dessous (même brosse, même geste) ;
 *  (C) après un zoom ×2 autour du centre, le verrouillé garde son épaisseur
 *      (pixels à ±20 % de ceux d'avant le zoom, sur une bande rognée au centre),
 *      quand le libre grossit (> ×1,5) — c'est la promesse du verrou ;
 *  (P) prémisse : chaque trait posé porte le verrou attendu (`thicknessLocked`)
 *      et naît dans le nœud attendu (étage ≥ 1 au-delà de 2³²).
 *
 * Contre-preuve : le témoin (build sans le correctif, `ENCRE_URL_TEMOIN`) doit
 * échouer (V) aux étages profonds.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-verrou-profond.mjs
 */
import { ouvrir, geste, frame, jouer } from './harnais.mjs'

const W = 1280
const H = 800
const ZOOMS = [['×1', 1], ['×10⁶', 1e6], ['×10¹²', 1e12], ['×10²⁰', 1e20], ['×10⁴⁰', 1e40]]

async function session(base, legacy) {
  const { page, cdp, fermer } = await ouvrir({ base, w: W, h: H, query: legacy ? '?legacy=1' : '' })
  const dodo = async (ms = 300) => { await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms); await frame(page, 4) }
  // Pixels d'encre (loin du papier, référence = coin de la bande) dans [x0, x0+w] × [y0, y1].
  const encre = async (x0, w, y0, y1) => {
    const png = (await page.screenshot({ clip: { x: x0, y: y0, width: w, height: y1 - y0 } })).toString('base64')
    return page.evaluate(async (b64) => {
      const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob())
      const c = new OffscreenCanvas(bmp.width, bmp.height)
      const g = c.getContext('2d')
      g.drawImage(bmp, 0, 0)
      const d = g.getImageData(0, 0, bmp.width, bmp.height).data
      const r = [d[0], d[1], d[2]]
      let n = 0
      for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - r[0]) + Math.abs(d[k + 1] - r[1]) + Math.abs(d[k + 2] - r[2]) > 60) n++
      return n
    }, png)
  }
  const trait = (y) => { const p = []; for (let i = 0; i <= 40; i++) p.push([340 + i * 15, y, 0.6]); return p }
  const verrou = async (on) => {
    const a = await page.evaluate(() => document.getElementById('btn-epaisseur')?.getAttribute('aria-pressed'))
    if ((a === 'true') !== on) { await page.mouse.move(640, 700); await page.keyboard.press('k') }
    await dodo(100)
  }
  const derniers = () => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).slice(-2).map((s) => ({ verrou: !!s.thicknessLocked, nd: s.nd ?? 0 })))
  const out = []
  for (const [nom, z] of ZOOMS) {
    await page.evaluate(([zz]) => { const c = window.__encre.camera; c.zoomAtDirect(640, 400, zz / c.tzoom) }, [z])
    await dodo(500)
    await verrou(true)
    await geste(cdp, trait(330), { type: 'mouse' })
    await verrou(false)
    await geste(cdp, trait(470), { type: 'mouse' })
    await dodo(500)
    const L = await encre(300, 680, 300, 360)
    const F = await encre(300, 680, 440, 500)
    // Bande ROGNÉE au centre (x 540-740) : après ×2 autour de (640, 400), elle
    // reste dans le trait ; on compare l'épaisseur, pas la longueur.
    const Lc = await encre(540, 200, 280, 380)
    const Fc = await encre(540, 200, 420, 520)
    const d = await derniers()
    await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(640, 400, 2) })
    await dodo(700)
    // Après ×2 : la bande y 330 s'éloigne à y 260 et la bande 470 à y 540.
    const Lc2 = await encre(540, 200, 200, 320)
    const Fc2 = await encre(540, 200, 480, 600)
    out.push({ nom, L, F, Lc, Fc, Lc2, Fc2, d })
    await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(640, 400, 0.5); c.panDirect(3000, 0) })
    await dodo(300)
  }
  await fermer()
  return out
}

const BASE = process.env.ENCRE_URL
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!BASE) throw new Error('ENCRE_URL requis (build servi à part)')
const passe = (x) => x.F > 1000 && Math.abs(x.L - x.F) <= 0.15 * x.F
await jouer('banc:verrou-profond (A4)', async (j) => {
  for (const legacy of [false, true]) {
    const mode = legacy ? 'legacy' : 'chunké'
    const r = await session(BASE, legacy)
    for (const x of r) {
      const profond = x.nom !== '×1' && x.nom !== '×10⁶'
      j.cas(`prémisse · ${mode} · ${x.nom} · verrou posé, nœud`, profond ? 'verrou, nd ≥ 1' : 'verrou, nd 0', JSON.stringify(x.d),
        x.d[0]?.verrou === true && x.d[1]?.verrou === false && (profond ? x.d[0].nd >= 1 : x.d[0].nd === 0))
      j.cas(`(V) ${mode} · ${x.nom} · verrouillé visible comme le libre`, '±15 %', `${x.L} px / ${x.F} px`, passe(x))
      j.cas(`(C) ${mode} · ${x.nom} · zoom ×2 : verrouillé constant, libre grossit`, 'L ±20 %, F > ×1,5',
        `L ${x.Lc} → ${x.Lc2} · F ${x.Fc} → ${x.Fc2}`,
        x.Lc > 200 && Math.abs(x.Lc2 - x.Lc) <= 0.2 * x.Lc && x.Fc2 > 1.5 * x.Fc)
    }
  }
  if (TEMOIN) {
    const r = await session(TEMOIN, false)
    const profonds = r.filter((x) => x.nom !== '×1' && x.nom !== '×10⁶')
    j.cas('contre-preuve · témoin sans le correctif : (V) aux étages profonds', 'doit être rouge', profonds.map((x) => `${x.nom} ${x.L}/${x.F}`).join(' · '),
      profonds.every(passe), { contrePreuve: true })
  } else {
    j.nonJoue('contre-preuve · témoin', 'servir le build sans le correctif et passer ENCRE_URL_TEMOIN')
  }
})
