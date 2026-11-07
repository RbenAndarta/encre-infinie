/**
 * BANC DU DÉGRADÉ SOUS LES TUILES DE CALQUE (garde de G1b-2 — majeur hérité de
 * G1a-1 ; `docs/degrade/spec.md` § 3.6, `docs/moteur-brosses/d3-decoupe.md`).
 *
 * LE DÉFAUT ÉPINGLÉ : les tuiles de calque (D3′a : un trait doux au document, sans
 * champ lointain) cuisent le contenu du calque à plat. `contenuTuile` rendait 1
 * (« encre du champ ») pour un aplat DÉGRADÉ rendu par son mesh : la tuile le
 * cuisait UNI au premier arrêt, à kMax + ¾ du flux, et se dessinait APRÈS le mesh
 * — sous un aérographe voisin, le dégradé était remplacé par l'uni ; verrouillé,
 * l'encre plus ancienne de la tuile repassait par-dessus. Le correctif, jusqu'à
 * G2 : la tuile qui touche un dégradé au mesh se REFUSE (`return 3`, comme une
 * image), le sas garde le mesh.
 *
 * LES SCÈNES (×1, sans champ lointain, une page par scène) : un dégradé linéaire
 * le long de x (#ff6000 → #0060ff, sRGB) — OPAQUE, TRANSLUCIDE (0,6 → 0,3) et
 * VERROUILLÉ alpha (chemin de production de G1b-2 : fusion d'un calque écrêté sur
 * une bande d'encre) — puis un trait d'AÉROGRAPHE vertical (taille 120) qui le
 * traverse à x = 960, DANS LE MÊME CALQUE. Les tuiles sont pompées jusqu'à la
 * convergence (`__encre.tuilesCalque()` : ni travail ni balayage dû, repos écoulé
 * en ms réelles).
 *
 * L'ORACLE (f64, ici) : aux points du dégradé loin de l'aérographe (x = 760, 820),
 * c(t) pur (opaque), c·a + (1 − a)·P (translucide), c·a + (1 − a)·E sur la bande
 * (verrouillé) ; et l'écran TUILES ≡ l'écran SAS (tuiles coupées,
 * `tuilesCalque(false)`) sur toute l'emprise du dégradé, aérographe compris.
 *
 * PEINTURE APRÈS : l'aplat uni, l'aérographe et les tuiles CUITES d'abord, la
 * peinture dégradée ensuite — l'invalidation de `peindreCouleurs` doit faire
 * refaire la tuile, qui se refuse.
 *
 * PRÉMISSE : les tuiles de calque sont OUVERTES et ont travaillé (au moins une
 * tuile montrée ou refusée) — sans quoi le banc serait vert sur une scène où
 * elles ne s'appliquent pas.
 *
 * CONTRE-PREUVE : `sabotageDegradeTuileAcceptee` (la ligne retirée) — l'uni du
 * premier arrêt apparaît. ROUGE SUR HEAD (ad5e305) : le même uni.
 *
 *   ENCRE_URL=http://localhost:4291/ npm run banc:degrade-tuiles-calque
 */

import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const W = 1280
const H = 800
const C0 = [0xff, 0x60, 0x00]
const C1 = [0x00, 0x60, 0xff]
/** Le dégradé, ENTIER dans une colonne de tuiles (TILE_PX = 512 px monde à ×1, l'origine
 * monde au centre de l'écran : la colonne [0, 512) va de 640 à 1 152 px) — sinon les
 * points d'oracle tomberaient hors des tuiles montrées et ne jugeraient rien. */
const D = [700, 250, 1000, 550]
const tEn = (x) => (x - D[0]) / (D[2] - D[0])
const peinture = (a0, a1) => ({
  genre: 'degrade', forme: 'lineaire', repere: [D[2] - D[0], 0, 0, D[2] - D[0], 0, 0], etendue: 'prolonger', espace: 'srgb', role: 'peindre',
  couleurs: [{ t: 0, hex: '#ff6000' }, { t: 1, hex: '#0060ff' }],
  opacites: [{ t: 0, a: a0 }, { t: 1, a: a1 }],
})
/** Le cadre `vue` de `dessin.chemins` : 1 000 unités sur la largeur (mesuré). */
const u = (px) => +(px * 1000 / W).toFixed(2)

const dodo = async (page, ms = 300) => {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
const arrondi = (v) => v.map(Math.round)

async function region(page, clip) {
  const png = await page.screenshot({ type: 'png', clip })
  const b64 = await page.evaluate(async ([src, w, h]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, w, h)
    const d = ctx.getImageData(0, 0, w, h).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000))
    return btoa(s)
  }, [png.toString('base64'), clip.width, clip.height])
  const px = Buffer.from(b64, 'base64')
  return { clip, px, at: (x, y) => { const i = ((y - clip.y) * clip.width + (x - clip.x)) * 4; return [px[i], px[i + 1], px[i + 2]] } }
}
const moy = (r, x, y) => {
  const s = [0, 0, 0]
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const p = r.at(x + i, y + j); s[0] += p[0]; s[1] += p[1]; s[2] += p[2] }
  return s.map((v) => Math.round(v / 25))
}
const PLEIN = { x: 0, y: 0, width: W, height: H }
const ZONE = { x: D[0], y: D[1], width: D[2] - D[0], height: D[3] - D[1] }

const L = (page, fn, ...a) => page.evaluate(([f, args]) => window.__encre.layerHooks[f](...args), [fn, a])
const etat = (page, id) => page.evaluate((i) => window.__encre.degradeEtat(i), id)

/** Pompe des frames jusqu'à la convergence des tuiles de calque (cf. `banc:tuiles-doux`). */
const converger = (page) => page.evaluate(async () => {
  const E = window.__encre
  let e = null
  const t0 = performance.now()
  for (let i = 0; i < 3000; i++) {
    E.app.ticker.update(performance.now())
    e = E.tuilesCalque()
    if (i > 3 && (!e.ouvert || (e.travail === null && !e.aBalayer && e.reposMs >= 260))) return { frames: i, e }
    if (e.travail === null) await new Promise((r) => setTimeout(r, 20))
    if (performance.now() - t0 > 20000) break
  }
  return { frames: -1, e }
})

/** Le dégradé (opaque ou translucide) posé dans le calque actif. */
async function poserDegrade(page, a0, a1) {
  const d = await page.evaluate(([r, p]) => {
    const E = window.__encre
    const c = E.camera
    c.ecranVersNoeud(r[0], r[1], 0)
    const a = E.poserAplat({ anneaux: [0, 0, r[2] - r[0], 0, r[2] - r[0], r[3] - r[1], 0, r[3] - r[1]], debuts: [0, 4], ox: c.ptX, oy: c.ptY, drawZoom: c.zoom, couleur: '#808080' })
    if (!a.ok) return { ok: false, raison: a.raison }
    const q = E.poserDegrade(a.id, p)
    return q.ok ? { ok: true, id: a.id } : { ok: false, raison: q.raison }
  }, [D, peinture(a0, a1)])
  if (!d.ok) throw new Error('aplat : ' + d.raison)
  return d.id
}

/** Le dégradé VERROUILLÉ par le chemin de production (G1b-2) : bande dans B, aplat dans H écrêté, fusion. */
async function poserVerrouille(page) {
  const r1 = await page.evaluate((c) => window.encre.appeler('dessin.chemins', { cadre: { type: 'vue' }, chemins: c }),
    [{ d: `M ${u(200)} ${u(400)} L ${u(1150)} ${u(400)}`, brosse: 'pen', taille: u(60), couleur: '#203040', opacite: 1 }])
  if (!r1.ok) throw new Error('bande : ' + JSON.stringify(r1.erreur).slice(0, 160))
  await dodo(page, 200)
  const B = await page.evaluate(() => window.__encre.stack.activeId)
  await L(page, 'onAdd')
  const Hc = await page.evaluate(() => window.__encre.stack.activeId)
  await poserDegrade(page, 0.6, 0.3)
  await L(page, 'onClip', Hc)
  await dodo(page, 200)
  await L(page, 'onMergeDown', Hc)
  await dodo(page, 400)
  // Le calque B redevient actif : l'aérographe va DANS le calque du dégradé.
  await page.evaluate((b) => window.__encre.stack.setActive(b), B)
  return page.evaluate((b) => {
    const s = window.__encre.strokes.find((x) => !x.deleted && x.forme === 'aplat' && x.layerId === b && x.alphaLocked)
    return s === undefined ? null : s.id
  }, B)
}

async function aerographe(page, cdp) {
  await choisirOutil(page, 'aerographe')
  await page.evaluate(() => window.__encre.tools.setFacet('size', 120))
  const pts = []
  for (let i = 0; i <= 40; i++) pts.push([960, 150 + (500 * i) / 40, 0.6])
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 300)
}

/** Les points d'oracle d'une scène : `[x, y, attendu(P, E)]`. */
function points(scene) {
  const c = (x) => [0, 1, 2].map((k) => C0[k] + (C1[k] - C0[k]) * tEn(x))
  const a = (x) => 0.6 - 0.3 * tEn(x)
  if (scene === 'opaque' || scene === 'peinture après') return [760, 820].flatMap((x) => [[x, 300, () => c(x)], [x, 500, () => c(x)]])
  if (scene === 'translucide') return [760, 820].flatMap((x) => [[x, 300, (P) => c(x).map((v, k) => v * a(x) + (1 - a(x)) * P[k])], [x, 500, (P) => c(x).map((v, k) => v * a(x) + (1 - a(x)) * P[k])]])
  // verrouillé : sur la bande, la teinte ; hors de la bande, le papier
  return [760, 820].flatMap((x) => [[x, 400, (P, E) => c(x).map((v, k) => v * a(x) + (1 - a(x)) * E[k])], [x, 300, (P) => P]])
}

async function jouerScene(j, scene, sabotage) {
  // `labo=1` : le drapeau Expérimental, qui montre l'Aérographe (comme `banc:tuiles-doux`).
  const o = await ouvrir({ base: URL_TESTE, query: '?seed=0&labo=1', w: W, h: H })
  const { page, cdp } = o
  const T = sabotage ? 'SABOTAGE tuile acceptée · ' : ''
  try {
    if (sabotage) {
      const ok = await page.evaluate(() => typeof window.__encre.sabotageDegradeTuileAcceptee === 'function')
      if (!ok) {
        j.cas(`${T}${scene} · le sabotage existe (\`__encre.sabotageDegradeTuileAcceptee\`)`, 'présent', 'ABSENT', false)
        return
      }
      await page.evaluate(() => window.__encre.sabotageDegradeTuileAcceptee(true))
    }
    await dodo(page, 300)
    const P = moy(await region(page, PLEIN), 1150, 720)
    let id
    let conv
    if (scene === 'peinture après') {
      // L'aplat UNI d'abord, l'aérographe, les tuiles CUITES ; PUIS la peinture
      // dégradée (`appliquerPeinture` → `peindreCouleurs` invalide l'emprise) : la
      // tuile déjà cuite doit être refaite, et se refuser.
      id = await page.evaluate((r) => {
        const E = window.__encre
        const c = E.camera
        c.ecranVersNoeud(r[0], r[1], 0)
        const a = E.poserAplat({ anneaux: [0, 0, r[2] - r[0], 0, r[2] - r[0], r[3] - r[1], 0, r[3] - r[1]], debuts: [0, 4], ox: c.ptX, oy: c.ptY, drawZoom: c.zoom, couleur: '#ff6000' })
        return a.ok ? a.id : null
      }, D)
      await aerographe(page, cdp)
      const c0 = await converger(page)
      const avant = await page.evaluate(() => window.__encre.tuilesCalqueMontrees().length)
      if (!(c0.frames >= 0 && avant > 0)) j.cas('prémisse · peinture après · des tuiles cuites AVANT la peinture', '> 0 montrée', { c0: c0.frames, avant }, false)
      const q = await page.evaluate(([i, p]) => window.__encre.poserDegrade(i, p), [id, peinture(1, 1)])
      if (!q.ok) throw new Error('peinture : ' + q.raison)
      await dodo(page, 200)
      conv = await converger(page)
    } else {
      id = scene === 'verrouille' ? await poserVerrouille(page) : await poserDegrade(page, ...(scene === 'opaque' ? [1, 1] : [0.6, 0.3]))
      if (id === null) throw new Error('aucun aplat verrouillé')
      await aerographe(page, cdp)
      conv = await converger(page)
    }
    const e = conv.e
    const montrees = await page.evaluate(() => window.__encre.tuilesCalqueMontrees().length)
    if (!sabotage) {
      j.cas(`prémisse · ${scene} · tuiles de calque OUVERTES, convergées, et au travail sur la scène`, 'ouvert · convergé · montrées + refusées > 0',
        { frames: conv.frames, ouvert: e.ouvert, montrees, refusees: e.refusees, cuissons: e.cuissons, douxVivants: e.douxVivants, composite: e.composite },
        e.ouvert === true && conv.frames >= 0 && montrees + e.refusees > 0 && e.douxVivants > 0)
    }
    const r = await region(page, PLEIN)
    const E = moy(r, 300, 400)
    const pts = points(scene).map(([x, y, f]) => {
      const att = arrondi(f(P, E))
      const lu = moy(r, x, y)
      return { x, y, lu, att, ok: ecart(lu, att) <= 4 }
    })
    const ed = await etat(page, id)
    j.cas(`${T}${scene} · sous les tuiles de calque, le dégradé ≡ l’oracle loin de l’aérographe`, '≤ 4/255 en chaque point',
      { pts, etat: { maillage: ed?.maillage, uni: ed?.uni } }, pts.every((p) => p.ok), sabotage ? { contrePreuve: true } : {})
    if (sabotage) return
    // TUILES ≡ SAS sur toute l'emprise du dégradé, aérographe compris.
    const avec = await region(page, ZONE)
    await page.evaluate(() => window.__encre.tuilesCalque(false))
    await dodo(page, 300)
    await page.evaluate(() => window.__encre.app.ticker.update(performance.now()))
    await dodo(page, 200)
    const sas = await region(page, ZONE)
    await page.evaluate(() => window.__encre.tuilesCalque(true))
    let somme = 0
    let pire = 0
    let n = 0
    for (let k = 0; k < avec.px.length; k += 4) {
      const d = ecart([avec.px[k], avec.px[k + 1], avec.px[k + 2]], [sas.px[k], sas.px[k + 1], sas.px[k + 2]])
      somme += d
      n++
      if (d > pire) pire = d
    }
    j.cas(`${scene} · l’écran TUILES ≡ l’écran SAS sur toute l’emprise du dégradé, aérographe compris`, 'écart moyen ≤ 1/255',
      { moyen: +(somme / n).toFixed(3), pire }, somme / n <= 1)
    j.cas(`${scene} · aucune erreur de page`, '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
  } finally {
    await o.fermer()
  }
}

await jouer('BANC DU DÉGRADÉ SOUS LES TUILES DE CALQUE (garde G1b-2)', async (j) => {
  // La contre-preuve D'ABORD, sur la scène la plus simple.
  await jouerScene(j, 'opaque', true)
  for (const scene of ['opaque', 'translucide', 'verrouille', 'peinture après']) await jouerScene(j, scene, false)
})
