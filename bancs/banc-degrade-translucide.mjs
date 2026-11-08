/**
 * BANC DU DÉGRADÉ TRANSLUCIDE DANS LE FLUX (tranche G1b-1, `docs/degrade/spec.md`
 * § 3.2 et § 8).
 *
 * Un aplat dont la peinture a une opacité < 1 se rend par SON mesh, rangé dans le
 * FLUX ordonné de son champ à son `order`, comme une image à transparence : il
 * COUPE le flux tant qu'il est là (`coupesHorsChamp`), et les chunks qui
 * l'enjambent sont fendus avant le rendu de la frame. Un surligneur plus ANCIEN
 * passe donc SOUS lui (glacé), un plus RÉCENT par-dessus — même quand la
 * recuisson a réuni les deux surligneurs dans UN chunk du flux.
 *
 * L'ORACLE (écrit ici, f64) : un dégradé LINÉAIRE le long de x, couleurs
 * #ff6000 → #0060ff (sRGB), opacités 0,6 → 0,3 ; sur le papier P, un pixel vaut
 * c(t)·a(t) + (1 − a(t))·P. Par-dessus un surligneur S (plus ancien) : I + (1 − a)(S − P),
 * I étant le dégradé seul à la même abscisse (t ne dépend que de x). Un surligneur
 * PLUS RÉCENT donne S + (1 − αs)(I − P) ≠ ce qui précède de a·αs·|c − s|.
 *
 * ═══ LES PHASES ═══
 *  F. Le dégradé seul ≡ l'oracle ; rangé au mesh, non uni, avec sa COUPURE ;
 *     le surligneur plus ancien SOUS lui, le plus récent DESSUS ; tenu après un
 *     aller-retour de zoom ×4 (recuisson du flux) et après un pan.
 *  L.  Sous LOUPE (×10⁵) : ré-ancré, au mesh, la coupure tenue, la valeur de ×1.
 *  P1. 24 paires d'`order` consécutifs dégradé translucide / surligneur (leçon n°42).
 *  P3. Arranger : le dégradé, le plus récent, envoyé à l'ARRIÈRE-PLAN sous trois
 *      surligneurs (leçon n°180) — puis ⌘Z, puis ⇧⌘Z.
 *  P4. ⌘Z → papier → ⇧⌘Z identique au pixel, sans fondu (n°41, n°47).
 *  P5. Opaque ↔ translucide : la coupure part et revient, l'ordre suit.
 *  P5 bis. Démonté hors vue (coupure tenue), sa peinture devient opaque : coupure rendue.
 *  S.  Rendu UNI d'un translucide (sélection) : l'opacité du premier arrêt, l'encre dessous visible.
 *  P6. `?legacy=1` : zIndex = order, même ordre.
 *  Q.  Pan oscillant au bord de la vue sur `?seed=8000` + 400 translucides : la coupure
 *      TENUE hors vue (règle des images, garde G1b-1) — une fente, aucun recollement,
 *      aucune annulation ; contre-preuve « détacher hors vue ». Les RECUISSONS sont
 *      une NOTE chiffrée (translucide contre opaque), jamais un verdict : leur compte
 *      dépend du rythme des frames, et deux pages jouées l'une après l'autre ne le
 *      partagent pas (mesuré : 22 ≤ 27 un soir, 17 > 13 le lendemain sur le MÊME
 *      code — décision du lead, 08/11).
 *  H.  Corpus sans dégradé (`ENCRE_URL_TEMOIN`) : `?seed=8000` au pixel.
 *
 * CONTRE-PREUVE (jouée AVANT tout le reste) : `sabotageDegradeSansCoupure` — le
 * mesh va au demi-créneau du flux SANS coupure (`attacherDoux`) : après recuisson,
 * le chunk qui porte les deux surligneurs est dessiné tout entier APRÈS le
 * dégradé, et l'ancien surligneur, plus profond, y est rejeté — il disparaît sous
 * le dégradé (mesuré : X1 = I1), au lieu d'y être glacé. ROUGE SUR HEAD (3966045) : le
 * dégradé translucide est UNI et opaque au chunk.
 *
 *   ENCRE_URL=http://localhost:4291/ ENCRE_URL_TEMOIN=http://localhost:4292/ npm run banc:degrade-translucide
 */

import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const W = 1280
const H = 800
const C0 = [0xff, 0x60, 0x00]
const C1 = [0x00, 0x60, 0xff]
const A0 = 0.6
const A1 = 0.3
/** La peinture d'essai : t = x_dessin / L le long de x (repère A = origine, |AB| = L). */
const peinture = (L, a0 = A0, a1 = A1) => ({
  genre: 'degrade', forme: 'lineaire', repere: [L, 0, 0, L, 0, 0], etendue: 'prolonger', espace: 'srgb', role: 'peindre',
  couleurs: [{ t: 0, hex: '#ff6000' }, { t: 1, hex: '#0060ff' }],
  opacites: [{ t: 0, a: a0 }, { t: 1, a: a1 }],
})

/* ─────────────────────────────── outillage ─────────────────────────────── */

const dodo = async (page, ms = 300) => {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
const arrondi = (v) => v.map(Math.round)

/** Les moyennes de carrés 5 × 5 centrés aux points (px CSS), d'UNE capture. */
async function patchs(page, pts) {
  const png = await page.screenshot({ type: 'png' })
  return page.evaluate(async ([b64, ps]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    return ps.map(([x, y]) => {
      const d = ctx.getImageData(Math.round(x) - 2, Math.round(y) - 2, 5, 5).data
      const s = [0, 0, 0]
      for (let k = 0; k < d.length; k += 4) { s[0] += d[k]; s[1] += d[k + 1]; s[2] += d[k + 2] }
      return s.map((v) => Math.round(v / 25))
    })
  }, [png.toString('base64'), pts])
}
/** Une région brute (RVBA) pour les comparaisons au pixel. */
async function region(page, clip) {
  return page.screenshot({ type: 'png', clip })
}

/** Le dégradé seul sur le papier, à l'abscisse de t. */
function oracleSeul(t, P) {
  const a = A0 + (A1 - A0) * t
  return [0, 1, 2].map((k) => (C0[k] + (C1[k] - C0[k]) * t) * a + (1 - a) * P[k])
}
const alphaEn = (t) => A0 + (A1 - A0) * t

/** Écran → nœud racine (px CSS → monde), à la pose courante. */
const monde = (page, px, py) => page.evaluate(([a, b]) => {
  const c = window.__encre.camera
  return c.ecranVersNoeud(a, b, 0) ? [c.ptX, c.ptY, c.zoom] : null
}, [px, py])

/** Un aplat rectangulaire (x0, y0) → (x1, y1) d'écran, dégradé le long de x sur toute sa largeur. */
async function poserDegradeRect(page, x0, y0, x1, y1, p = null) {
  const [ox, oy, z] = await monde(page, x0, y0)
  return page.evaluate(([o, w, h, q]) => {
    const E = window.__encre
    const r = E.poserAplat({ anneaux: [0, 0, w, 0, w, h, 0, h], debuts: [0, 4], ox: o[0], oy: o[1], drawZoom: o[2], couleur: '#808080' })
    if (!r.ok) return { ok: false, raison: 'aplat : ' + r.raison }
    const d = E.poserDegrade(r.id, q)
    return d.ok ? { ok: true, id: r.id } : { ok: false, raison: 'peinture : ' + d.raison }
  }, [[ox, oy, z], x1 - x0, y1 - y0, p ?? peinture(x1 - x0)])
}

/** Un trait de surligneur vertical, à cadence de main. */
async function surligner(page, cdp, x, y0, y1) {
  const pts = []
  for (let i = 0; i <= 24; i++) pts.push([x, y0 + ((y1 - y0) * i) / 24, 0.6])
  await geste(cdp, pts, { type: 'mouse' })
  await frame(page, 2)
}

const etat = (page, id) => page.evaluate((i) => window.__encre.degradeEtat(i), id)

/* ─────────────── la SCÈNE F : S1 (ancien), D (translucide), S2 (récent) ─────────────── */

const D_RECT = [400, 250, 700, 550]
const X1 = 500
const X2 = 600
const tEn = (x) => (x - D_RECT[0]) / (D_RECT[2] - D_RECT[0])
const POINTS_F = {
  P: [1150, 720],
  S1: [X1, 180], S2: [X2, 180],
  X1: [X1, 300], X2: [X2, 300],
  I1: [X1, 470], I2: [X2, 470],
}

async function sceneF(o) {
  const { page, cdp } = o
  await choisirOutil(page, 'surligneur')
  await surligner(page, cdp, X1, 150, 330)
  await dodo(page, 200)
  const d = await poserDegradeRect(page, ...D_RECT)
  if (!d.ok) throw new Error(d.raison)
  await dodo(page, 200)
  await surligner(page, cdp, X2, 150, 330)
  await dodo(page, 400)
  return d.id
}

/** Les mesures de F, et leurs verdicts. */
async function mesureF(page) {
  const noms = Object.keys(POINTS_F)
  const v = await patchs(page, noms.map((n) => POINTS_F[n]))
  const m = Object.fromEntries(noms.map((n, i) => [n, v[i]]))
  const t1 = tEn(X1)
  const t2 = tEn(X2)
  const or1 = oracleSeul(t1, m.P)
  const or2 = oracleSeul(t2, m.P)
  // Le dégradé PAR-DESSUS l'ancien surligneur : I1 + (1 − a)(S1 − P).
  const sousS1 = m.I1.map((c, k) => c + (1 - alphaEn(t1)) * (m.S1[k] - m.P[k]))
  // Ce que donnerait le dégradé par-dessus le RÉCENT (le faux) : I2 + (1 − a)(S2 − P).
  const sousS2 = m.I2.map((c, k) => c + (1 - alphaEn(t2)) * (m.S2[k] - m.P[k]))
  return {
    m,
    or1: arrondi(or1), or2: arrondi(or2), sousS1: arrondi(sousS1), sousS2: arrondi(sousS2),
    seul: ecart(m.I1, or1) <= 4 && ecart(m.I2, or2) <= 4,
    dessusAncien: ecart(m.X1, sousS1) <= 5,
    dessousRecent: ecart(m.X2, sousS2) > 8 && ecart(m.X2, m.S2) > 8,
    // Les prémisses : chaque surligneur se voit sur le papier, le dégradé aussi.
    premisses: ecart(m.S1, m.P) > 20 && ecart(m.S2, m.P) > 20 && ecart(m.I1, m.P) > 20,
  }
}

async function zoomAllerRetour(page) {
  for (const z of [4, 1]) {
    await page.evaluate((zz) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(640, 400, zz / c.tzoom)
    }, z)
    await dodo(page, 700)
  }
}

/* ─────────── Q : le pan oscillant au bord de la vue (mesure Q1, garde G1b-1) ─────────── */

const Q_CYCLES = 6
/**
 * `?seed=8000` n'a AUCUN translucide : une fente n'y couperait rien. On y ajoute 400
 * traits de stylo à 50 % sur la zone de l'aplat et de son trajet — la moitié AVANT
 * l'aplat, la moitié APRÈS — puis une recuisson (aller-retour ×4) : les chunks du flux
 * enjambent son `order`. Puis Q_CYCLES passages de 2 s : l'aplat (400 × 400 px, à
 * cheval sur le bord droit) va de 1 400 → 1 800 (hors vue, démonté) à 1 000 → 1 400
 * (monté). Compteurs par ENVELOPPE des méthodes de `ChunkField` (aucune sonde dans
 * src/), remis à zéro AVANT la pose : `attacherFluxNeuf` = coupure neuve ou déplacée
 * (une FENTE demandée), `recollerUtile` = une coupure vraiment rendue, recuissons
 * commencées, annulations.
 */
async function passagesQ(o, mode) {
  const { page } = o
  await page.waitForTimeout(2500)
  await frame(page, 10)
  const lot = async (k0) => {
    for (let b = 0; b < 200; b += 50) {
      const r = await page.evaluate((k) => {
        let g = (k * 2654435761) >>> 0
        const rnd = () => ((g = (g * 1664525 + 1013904223) >>> 0) / 4294967296)
        const chemins = []
        for (let i = 0; i < 50; i++) {
          const x = 900 + rnd() * 900
          const y = 120 + rnd() * 560
          chemins.push({ d: `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 40 + rnd() * 120).toFixed(1)} ${(y + rnd() * 80 - 40).toFixed(1)}`, brosse: 'pen', taille: 6, couleur: '#2a7f3a', opacite: 0.5 })
        }
        return window.encre.appeler('dessin.chemins', { cadre: { type: 'vue' }, chemins })
      }, k0 + b)
      if (!r.ok) throw new Error('dessin.chemins : ' + JSON.stringify(r.erreur ?? r).slice(0, 200))
      await frame(page, 2)
    }
  }
  await lot(1)
  await page.waitForTimeout(600)
  const id = await page.evaluate((m) => {
    const E = window.__encre
    const c = E.camera
    c.stopGlide()
    const champ = E.stack.fieldFor(E.stack.activeId, 0)
    const P = Object.getPrototypeOf(champ)
    const n = { attacherFluxNeuf: 0, recollerUtile: 0, pickRebakeVrai: 0, cancelJob: 0, montages: 0, demontages: 0 }
    const envelopper = (nom, avant, apres) => {
      const f = P[nom]
      P[nom] = function (...a) {
        const pre = avant ? avant.call(this, ...a) : null
        const r = f.apply(this, a)
        apres(pre, r)
        return r
      }
    }
    envelopper('recoller', function () { return this.relachees.some((x) => !this.coupesHors.includes(x)) }, (pre) => { if (pre) n.recollerUtile++ })
    envelopper('pickRebake', null, (_p, r) => { if (r) n.pickRebakeVrai++ })
    envelopper('cancelJob', null, () => { n.cancelJob++ })
    envelopper('attacherFlux', function (_m, i, order) { return this.horsChamp.get(i) !== order }, (pre) => { if (pre) n.attacherFluxNeuf++ })
    window.__q = { n }
    c.ecranVersNoeud(1100, 200, 0)
    const r = E.poserAplat({ anneaux: [0, 0, 400, 0, 400, 400, 0, 400], debuts: [0, 4], ox: c.ptX, oy: c.ptY, drawZoom: c.zoom, couleur: '#808080' })
    E.poserDegrade(r.id, {
      genre: 'degrade', forme: 'lineaire', repere: [400, 0, 0, 400, 0, 0], etendue: 'prolonger', espace: 'srgb', role: 'peindre',
      couleurs: [{ t: 0, hex: '#ff6000' }, { t: 1, hex: '#0060ff' }], opacites: m === 'opaque' ? [{ t: 0, a: 1 }] : [{ t: 0, a: 0.6 }, { t: 1, a: 0.3 }],
    })
    window.__q.id = r.id
    return r.id
  }, mode)
  await lot(100001)
  for (const z of [4, 1]) {
    await page.evaluate((zz) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(640, 400, zz / c.tzoom) }, z)
    await page.waitForTimeout(1200)
    await frame(page, 8)
  }
  return page.evaluate(async ([cycles, i]) => {
    const E = window.__encre
    const c = E.camera
    const { n } = window.__q
    const x0 = c.x
    const d = []
    let mesh = E.degradeEtat(i).mesh
    const t0 = performance.now()
    let t = t0
    let far = E.state().farMode
    while (t - t0 < cycles * 2000) {
      const ph = ((t - t0) % 2000) / 2000
      // Décalage ÉCRAN de l'aplat (vérifié : `worldToScreenX` de son coin = 1 100 + décalage).
      const off = ph < 0.5 ? 300 - 400 * (ph / 0.5) : -100 + 400 * ((ph - 0.5) / 0.5)
      c.x = c.tx = x0 - off / c.zoom
      c.dirty = true
      await new Promise((res) => requestAnimationFrame(res))
      const u = performance.now()
      d.push(u - t)
      t = u
      const m = E.degradeEtat(i).mesh
      if (m !== mesh) { if (m) n.montages++; else n.demontages++; mesh = m }
      far = far || E.state().farMode
    }
    c.x = c.tx = x0
    c.dirty = true
    d.shift()
    const s = [...d].sort((a, b) => a - b)
    return { n: { ...n }, far, p99: s[Math.floor(s.length * 0.99)], max: s[s.length - 1], translucides: E.strokes.filter((x) => !x.deleted && x.alpha < 1).length }
  }, [Q_CYCLES, id])
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU DÉGRADÉ TRANSLUCIDE DANS LE FLUX (G1b-1)', async (j) => {
  /* ── CONTRE-PREUVE D'ABORD : sans coupure, l'ancien surligneur passe dessus ── */
  {
    const o = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      const crochet = await o.page.evaluate(() => typeof window.__encre.sabotageDegradeSansCoupure === 'function')
      if (!crochet) {
        j.cas('CONTRE-PREUVE · le sabotage « sans coupure » existe (`__encre.sabotageDegradeSansCoupure`)', 'présent', 'ABSENT', false)
      } else {
        await o.page.evaluate(() => window.__encre.sabotageDegradeSansCoupure(true))
        const id = await sceneF(o)
        await zoomAllerRetour(o.page)
        const r = await mesureF(o.page)
        const e = await etat(o.page, id)
        j.cas('F · SABOTAGE sans coupure (après recuisson) : le dégradé reste PAR-DESSUS le surligneur plus ancien',
          `X1 ≈ I1 + (1 − a)(S1 − P) ≤ 5`, { X1: r.m.X1, attendu: r.sousS1, S1: r.m.S1, I1: r.m.I1, etat: e }, r.premisses && r.dessusAncien, { contrePreuve: true })
      }
      j.cas('contre-preuve · aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
    } finally {
      await o.fermer()
    }
  }

  /* ── F. la scène, l'oracle, l'ordre, la recuisson ── */
  {
    const o = await ouvrir({ base: URL_TESTE, w: W, h: H })
    const { page } = o
    try {
      const id = await sceneF(o)
      const r = await mesureF(page)
      const e = await etat(page, id)
      j.cas('prémisse F · les deux surligneurs et le dégradé se voient sur le papier', 'S1, S2, I1 ≠ P (> 20)', r.m, r.premisses)
      j.cas('F · le dégradé translucide est rendu par SON mesh, non uni, avec sa COUPURE du flux',
        'maillage · uni faux · coupure · hors du champ', JSON.stringify(e), e?.maillage === true && e.uni === false && e.coupure === true && e.auChamp === false)
      j.cas('F · le dégradé seul ≡ l’oracle c·a + (1 − a)·P (t = ⅓ et ⅔)', '≤ 4/255', { I1: r.m.I1, or1: r.or1, I2: r.m.I2, or2: r.or2 }, r.seul)
      j.cas('F · le dégradé PAR-DESSUS le surligneur plus ancien (glacé)', 'X1 ≈ I1 + (1 − a)(S1 − P) ≤ 5', { X1: r.m.X1, attendu: r.sousS1 }, r.dessusAncien)
      j.cas('F · le surligneur plus récent PAR-DESSUS le dégradé', 'X2 loin de « dégradé sur S2 » (> 8) et de S2 seul', { X2: r.m.X2, faux: r.sousS2, S2: r.m.S2 }, r.dessousRecent)
      await zoomAllerRetour(page)
      const r2 = await mesureF(page)
      j.cas('F · après un aller-retour de zoom ×4 (recuisson du flux), l’ordre tient',
        'dessus l’ancien · dessous le récent · seul ≡ oracle', { X1: r2.m.X1, attendu: r2.sousS1, X2: r2.m.X2, faux: r2.sousS2 }, r2.seul && r2.dessusAncien && r2.dessousRecent)
      // Un pan aller-retour (démontage/remontage par la visibilité) : la coupure est TENUE
      // hors vue (règle des images, garde G1b-1), retrouvée au retour.
      let eLoin = null
      for (const dx of [6000, -6000]) {
        await page.evaluate((d) => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = c.x + d; c.dirty = true }, dx)
        await dodo(page, 500)
        eLoin ??= await etat(page, id)
      }
      const r3 = await mesureF(page)
      const e3 = await etat(page, id)
      j.cas('F · après un pan hors vue (démonté, coupure TENUE) et retour (remonté), l’ordre tient',
        'loin : mesh faux, coupure vraie · retour : dessus l’ancien · dessous le récent · coupure', { loin: { mesh: eLoin?.mesh, coupure: eLoin?.coupure }, X1: r3.m.X1, attendu: r3.sousS1, X2: r3.m.X2, coupure: e3?.coupure },
        eLoin?.mesh === false && eLoin.coupure === true && r3.seul && r3.dessusAncien && r3.dessousRecent && e3?.coupure === true)

      /* ── L. Sous LOUPE (×10⁵) : le mesh ré-ancré garde sa place et sa coupure ── */
      for (const [nom, pt, attendu] of [['X1 (dégradé sur l’ancien surligneur)', POINTS_F.X1, r3.sousS1], ['I1 (dégradé seul)', POINTS_F.I1, r3.m.I1]]) {
        await page.evaluate(([x, y]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, 1e5 / c.tzoom) }, pt)
        await dodo(page, 700)
        const [v] = await patchs(page, [pt])
        const eL = await etat(page, id)
        j.cas(`L · ×10⁵ sur ${nom} : sous loupe, au mesh, coupure tenue, la valeur de ×1`, `≤ 5 de ${attendu.join(',')}`,
          { lu: v, loupe: eL?.loupe, maillage: eL?.maillage, coupure: eL?.coupure }, eL?.loupe === true && eL.maillage === true && eL.coupure === true && ecart(v, attendu) <= 5)
        await page.evaluate(([x, y]) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(x, y, 1 / c.tzoom) }, pt)
        await dodo(page, 700)
      }

      /* ── P4. ⌘Z → papier → ⇧⌘Z identique au pixel, sans fondu ── */
      const clip = { x: 380, y: 130, width: 340, height: 440 }
      const avant = await region(page, clip)
      const degAvant = await patchs(page, [POINTS_F.I1, POINTS_F.I2, [550, 520]])
      for (let k = 0; k < 4; k++) { await page.keyboard.press('Meta+z'); await frame(page, 2) }
      await dodo(page, 400)
      const vide = await patchs(page, [[X1, 300], [X2, 300], [550, 470], POINTS_F.P])
      const blanc = vide.slice(0, 3).every((p) => ecart(p, vide[3]) <= 3)
      j.cas('P4 · ⌘Z ×4 (trait, peinture, aplat, trait) → le papier', '≤ 3/255 du papier', vide, blanc)
      for (let k = 0; k < 4; k++) { await page.keyboard.press('Meta+Shift+z'); await frame(page, 2) }
      // Le DÉGRADÉ à la frame (+2) : déjà à sa valeur finale (aucun fondu, n°47). La
      // région entière n'est jugée qu'après 500 ms : le dernier trait rétabli (S2) peut
      // n'apparaître qu'une ou deux frames plus tard en headless — ENTIER, jamais en
      // fondu (relevé le 07/11 : papier → encre pleine ; même latence sur le témoin).
      const degFrame = await patchs(page, [POINTS_F.I1, POINTS_F.I2, [550, 520]])
      await page.waitForTimeout(500)
      await frame(page, 4)
      const apres = await region(page, clip)
      const tenuFrame = degFrame.every((v, i) => ecart(v, degAvant[i]) === 0)
      j.cas('P4 · ⇧⌘Z ×4 → le dégradé à sa valeur finale dès la frame (+2), la région identique au pixel 500 ms plus tard',
        'dégradé frame ≡ avant · 500 ms ≡ avant', { degAvant, degFrame, region: Buffer.compare(avant, apres) === 0 ? '500 ms ≡ avant' : '500 ms ≠ avant' },
        tenuFrame && Buffer.compare(avant, apres) === 0)

      /* ── P5. opaque ↔ translucide ── */
      const opaque = await page.evaluate(([i, q]) => window.__encre.poserDegrade(i, q), [id, peinture(D_RECT[2] - D_RECT[0], 1, 1)])
      await dodo(page, 300)
      const eo = await etat(page, id)
      const vo = await patchs(page, [POINTS_F.X1, POINTS_F.I1, POINTS_F.X2, POINTS_F.S2, POINTS_F.P])
      const pur = arrondi([0, 1, 2].map((k) => C0[k] + (C1[k] - C0[k]) * tEn(X1)))
      j.cas('P5 · rendu OPAQUE : la coupure est rendue, le dégradé couvre l’ancien surligneur, le récent passe dessus',
        'coupure faux · X1 ≡ I1 ≡ couleur pure · X2 ≠ I2',
        { etat: eo, X1: vo[0], I1: vo[1], pur, X2: vo[2] },
        opaque.ok && eo?.maillage === true && eo.coupure === false && ecart(vo[0], pur) <= 4 && ecart(vo[1], pur) <= 4 && ecart(vo[2], vo[1]) > 8)
      await page.keyboard.press('Meta+z')
      await dodo(page, 300)
      const et = await etat(page, id)
      const rt = await mesureF(page)
      j.cas('P5 · ⌘Z → de nouveau translucide : la coupure revient, l’ordre tient',
        'coupure · dessus l’ancien · dessous le récent', { etat: et, X1: rt.m.X1, attendu: rt.sousS1, X2: rt.m.X2 },
        et?.coupure === true && rt.seul && rt.dessusAncien && rt.dessousRecent)

      /* ── P5 bis. Démonté HORS VUE (coupure tenue), sa peinture devient opaque : la coupure est rendue ── */
      await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = c.x + 6000; c.dirty = true })
      await dodo(page, 500)
      const eh0 = await etat(page, id)
      await page.evaluate(([i, q]) => window.__encre.poserDegrade(i, q), [id, peinture(D_RECT[2] - D_RECT[0], 1, 1)])
      await dodo(page, 300)
      const eh1 = await etat(page, id)
      await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = c.x - 6000; c.dirty = true })
      await dodo(page, 500)
      const vh = await patchs(page, [POINTS_F.X1, POINTS_F.I1])
      j.cas('P5 bis · hors vue (coupure tenue), la peinture devient OPAQUE : la coupure est rendue sans attendre le retour ; au retour, opaque correct',
        'avant : mesh faux, coupure vraie · après : coupure fausse · retour : X1 ≡ I1 ≡ pur', { eh0: { mesh: eh0?.mesh, coupure: eh0?.coupure }, eh1: { mesh: eh1?.mesh, coupure: eh1?.coupure }, X1: vh[0], I1: vh[1], pur },
        eh0?.mesh === false && eh0.coupure === true && eh1?.coupure === false && ecart(vh[0], pur) <= 4 && ecart(vh[1], pur) <= 4)
      await page.keyboard.press('Meta+z')
      await dodo(page, 400)

      /* ── S. Rendu UNI d'un translucide (teinte de sélection) : il garde l'opacité du premier arrêt ── */
      await choisirOutil(page, 'selection')
      await geste(o.cdp, [[650, 500, 0.5], [650, 500, 0.5]], { type: 'pen' })
      await dodo(page, 300)
      const es = await etat(page, id)
      const sel = await page.evaluate(() => window.__encre.state().selection)
      const vs = await patchs(page, [POINTS_F.X1, POINTS_F.I1, POINTS_F.S1, POINTS_F.P])
      const aU = A0
      const sousSel = vs[1].map((c, k) => c + (1 - aU) * (vs[2][k] - vs[3][k]))
      j.cas('S · un dégradé translucide SÉLECTIONNÉ (rendu uni, teinte) garde l’opacité de son premier arrêt : l’ancien surligneur reste visible dessous',
        `sélection 1 · uni · X1 ≈ Isel + (1 − ${aU})(S1 − P) ≤ 5 · X1 ≠ Isel (> 8)`, { sel, uni: es?.uni, X1: vs[0], Isel: vs[1], attendu: arrondi(sousSel) },
        sel === 1 && es?.uni === true && ecart(vs[0], sousSel) <= 5 && ecart(vs[0], vs[1]) > 8)
      await page.keyboard.press('Escape')
      await dodo(page, 300)
      j.cas('F · aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
    } finally {
      await o.fermer()
    }
  }

  /* ── Q. PAN OSCILLANT AU BORD DE LA VUE : la coupure TENUE hors vue (règle des images) ── */
  {
    const q = async (mode) => {
      const o = await ouvrir({ base: URL_TESTE, query: '?seed=8000', w: W, h: H })
      try {
        return await passagesQ(o, mode)
      } finally {
        await o.fermer()
      }
    }
    const tr = await q('translucide')
    const op = await q('opaque')
    j.cas('prémisse Q · `?seed=8000` + 400 translucides : hors champ lointain, l’aplat démonté puis remonté à chaque passage',
      `farMode faux · ≥ ${Q_CYCLES - 1} démontages et remontages · 400 translucides`, { tr: { far: tr.far, dem: tr.n.demontages, mont: tr.n.montages, translucides: tr.translucides }, op: { dem: op.n.demontages } },
      tr.far === false && tr.n.demontages >= Q_CYCLES - 1 && tr.n.montages >= Q_CYCLES - 1 && op.n.demontages >= Q_CYCLES - 1 && tr.translucides === 400)
    j.cas(`Q · ${Q_CYCLES} passages au bord de la vue : UNE fente (la pose), aucun recollement, aucune annulation`,
      'fentes 1 · recollements 0 · annulations 0', { fentes: tr.n.attacherFluxNeuf, recollements: tr.n.recollerUtile, annulations: tr.n.cancelJob },
      tr.n.attacherFluxNeuf === 1 && tr.n.recollerUtile === 0 && tr.n.cancelJob === 0)
    j.note(`Q · recuissons (NOTE, pas un verdict — le rythme des frames les fait varier d'une page à l'autre) : translucide ${tr.n.pickRebakeVrai} · témoin opaque ${op.n.pickRebakeVrai}`)
    j.note(`Q · temps de frame (headless, indicatif) : translucide p99 ${tr.p99.toFixed(1)} ms, max ${tr.max.toFixed(1)} ms · opaque p99 ${op.p99.toFixed(1)} ms, max ${op.max.toFixed(1)} ms`)
    const cp = await (async () => {
      const o = await ouvrir({ base: URL_TESTE, query: '?seed=8000', w: W, h: H })
      try {
        await o.page.evaluate(() => window.__encre.sabotageDegradeDetacherHorsVue?.(true))
        return await passagesQ(o, 'translucide')
      } finally {
        await o.fermer()
      }
    })()
    j.cas('Q · SABOTAGE « détacher hors vue » (la coupure rendue à chaque sortie) : une seule fente',
      'fentes 1 · recollements 0 · annulations 0', { fentes: cp.n.attacherFluxNeuf, recollements: cp.n.recollerUtile, annulations: cp.n.cancelJob, recuissons: cp.n.pickRebakeVrai },
      cp.n.attacherFluxNeuf === 1 && cp.n.recollerUtile === 0 && cp.n.cancelJob === 0, { contrePreuve: true })
  }

  /* ── P1. 24 paires d'order consécutifs dégradé translucide / surligneur ── */
  {
    const o = await ouvrir({ base: URL_TESTE, w: W, h: H })
    const { page, cdp } = o
    try {
      await choisirOutil(page, 'surligneur')
      const paires = []
      for (let k = 0; k < 24; k++) {
        const cx = 140 + (k % 6) * 190
        const cy = 140 + Math.floor(k / 6) * 165
        const rect = [cx - 50, cy - 30, cx + 50, cy + 50]
        if (k % 2 === 0) {
          const d = await poserDegradeRect(page, ...rect)
          if (!d.ok) throw new Error(d.raison)
          await surligner(page, cdp, cx, cy - 60, cy + 10)
        } else {
          await surligner(page, cdp, cx, cy - 60, cy + 10)
          const d = await poserDegradeRect(page, ...rect)
          if (!d.ok) throw new Error(d.raison)
        }
        paires.push({ k, cx, cy, recent: k % 2 === 0 ? 'surligneur' : 'degrade' })
      }
      await dodo(page, 600)
      const juger = async () => {
        const pts = []
        for (const p of paires) pts.push([p.cx, p.cy - 10], [p.cx, p.cy + 35], [p.cx, p.cy - 50])
        pts.push([1230, 770])
        const v = await patchs(page, pts)
        const P = v[v.length - 1]
        const a = alphaEn(0.5)
        const fautes = []
        paires.forEach((p, i) => {
          const [X, I, S] = [v[3 * i], v[3 * i + 1], v[3 * i + 2]]
          const sous = I.map((c, k) => c + (1 - a) * (S[k] - P[k]))
          const ok = p.recent === 'degrade' ? ecart(X, sous) <= 5 : ecart(X, sous) > 8 && ecart(X, S) > 8
          if (!ok) fautes.push(`#${p.k} (${p.recent} récent) X ${X.join(',')} vs ${arrondi(sous).join(',')}`)
        })
        return fautes
      }
      const f1 = await juger()
      j.cas('P1 · 24 paires d’`order` consécutifs dégradé translucide / surligneur : le plus RÉCENT dessus', '24/24',
        `${24 - f1.length}/24${f1.length ? ` — ${f1.slice(0, 3).join(' ; ')}` : ''}`, f1.length === 0)
      await zoomAllerRetour(page)
      const f2 = await juger()
      j.cas('P1 · les mêmes après un aller-retour de zoom ×4 (recuisson)', '24/24',
        `${24 - f2.length}/24${f2.length ? ` — ${f2.slice(0, 3).join(' ; ')}` : ''}`, f2.length === 0)
      j.cas('P1 · aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
    } finally {
      await o.fermer()
    }
  }

  /* ── P3. Arranger : le dégradé à l'arrière-plan sous trois surligneurs ── */
  {
    const o = await ouvrir({ base: URL_TESTE, w: W, h: H })
    const { page, cdp } = o
    try {
      await choisirOutil(page, 'surligneur')
      const XS = [480, 550, 620]
      for (const x of XS) await surligner(page, cdp, x, 150, 330)
      const d = await poserDegradeRect(page, ...D_RECT)
      if (!d.ok) throw new Error(d.raison)
      await dodo(page, 400)
      const juger = async () => {
        const pts = []
        for (const x of XS) pts.push([x, 300], [x, 470], [x, 180])
        pts.push(POINTS_F.P)
        const v = await patchs(page, pts)
        const P = v[v.length - 1]
        return XS.map((x, i) => {
          const [X, I, S] = [v[3 * i], v[3 * i + 1], v[3 * i + 2]]
          const sous = I.map((c, k) => c + (1 - alphaEn(tEn(x))) * (S[k] - P[k]))
          return { dessus: ecart(X, sous) <= 5, dessous: ecart(X, sous) > 8 && ecart(X, S) > 8, X, sous: arrondi(sous) }
        })
      }
      const r0 = await juger()
      j.cas('P3 · prémisse : le dégradé (le plus récent) passe PAR-DESSUS les trois surligneurs', '3/3', r0, r0.every((r) => r.dessus))
      const ordre0 = await page.evaluate((i) => window.__encre.strokes[i].order, d.id)
      await choisirOutil(page, 'selection')
      await geste(cdp, [[660, 500, 0.5], [660, 500, 0.5]], { type: 'pen' })
      await frame(page, 3)
      const sel = await page.evaluate(() => window.__encre.state().selection)
      await page.keyboard.press('Meta+Shift+BracketLeft')
      await frame(page, 3)
      await page.keyboard.press('Escape')
      await dodo(page, 500)
      const ordre1 = await page.evaluate((i) => window.__encre.strokes[i].order, d.id)
      const r1 = await juger()
      const e1 = await etat(page, d.id)
      j.cas('P3 · Arranger « arrière-plan » : le dégradé passe SOUS les trois surligneurs, sa coupure suit',
        `sélection 1 · order ${ordre0} → plus petit · 3/3 dessous · coupure`, { sel, ordre1, r1, coupure: e1?.coupure },
        sel === 1 && ordre1 < ordre0 && r1.every((r) => r.dessous) && e1?.coupure === true)
      await page.keyboard.press('Meta+z')
      await dodo(page, 500)
      const r2 = await juger()
      j.cas('P3 · ⌘Z : le dégradé repasse PAR-DESSUS les trois', '3/3 dessus', r2, r2.every((r) => r.dessus))
      await page.keyboard.press('Meta+Shift+z')
      await dodo(page, 500)
      const r3 = await juger()
      j.cas('P3 · ⇧⌘Z : de nouveau dessous', '3/3 dessous', r3, r3.every((r) => r.dessous))
      j.cas('P3 · aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
    } finally {
      await o.fermer()
    }
  }

  /* ── P6. ?legacy=1 ── */
  {
    const o = await ouvrir({ base: URL_TESTE, query: '?legacy=1', w: W, h: H })
    try {
      const id = await sceneF(o)
      const r = await mesureF(o.page)
      const e = await etat(o.page, id)
      j.cas('P6 · `?legacy=1` : le dégradé au mesh, seul ≡ oracle, dessus l’ancien, dessous le récent',
        'maillage · seul · dessus · dessous', { etat: e, X1: r.m.X1, attendu: r.sousS1, X2: r.m.X2, I1: r.m.I1, or1: r.or1 },
        e?.maillage === true && e.uni === false && r.seul && r.dessusAncien && r.dessousRecent)
      j.cas('P6 · aucune erreur de page', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
    } finally {
      await o.fermer()
    }
  }

  /* ── H. corpus sans dégradé ── */
  if (URL_TEMOIN === null) {
    j.nonJoue('H · témoin ≡ patch sur `?seed=8000`', 'ENCRE_URL_TEMOIN absent')
  } else {
    const lire = async (url) => {
      const o = await ouvrir({ base: url, query: '?seed=8000', w: W, h: H })
      try {
        await frame(o.page, 30)
        await o.page.waitForTimeout(1200)
        await frame(o.page, 10)
        return await o.page.screenshot({ type: 'png' })
      } finally {
        await o.fermer()
      }
    }
    const t = await lire(URL_TEMOIN)
    const p = await lire(URL_TESTE)
    j.cas('H · `?seed=8000` : l’écran du patch est celui du témoin AU PIXEL', 'captures identiques', Buffer.compare(t, p) === 0 ? 'identiques' : 'DIFFÉRENTES', Buffer.compare(t, p) === 0)
  }
})
