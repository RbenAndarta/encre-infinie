/**
 * BANC DE LA BARRE LATÉRALE (bloc 7, TS) — plus de lettres « T »/« O », et
 * l'APERÇU AU GLISSER de Procreate (`docs/ui-procreate/1-brosses-studio-gomme.md`
 * § B) : pendant qu'on glisse la Taille ou l'Opacité, une carte de 112 px, 8 px à
 * côté de la barre, centrée sur le pouce ; dedans l'empreinte de l'outil à sa
 * taille ÉCRAN (plafonnée à 88 px), dans la couleur et à l'opacité courantes ; la
 * valeur en pied.
 *
 * Par les vrais contrôles (gestes CDP de confiance), Chrome headless, `?seed=0`,
 * et AU RENDU : l'empreinte se mesure en PIXELS dans une capture de l'écran
 * présenté, dans la zone que la SPEC désigne (dérivée de la barre et du pouce,
 * pas de l'élément de la carte) — jamais par une classe.
 *  (L) LETTRES — aucun « T »/« O » visible dans la barre ; les deux curseurs
 *      gardent leur nom accessible (Taille, Opacité) ;
 *  (A) TAILLE — carte à sa place (x = barre + 8, centrée sur le pouce), diamètre
 *      équivalent de l'encre = la taille, qui GRANDIT pendant le glisser, valeur
 *      lue en pied ; disparition au relâché (et hors rendu après le fondu) ;
 *  (O) OPACITÉ — carte centrée sur le pouce d'opacité, contraste de l'empreinte
 *      = l'opacité (pleine, puis réduite au glisser), taille = la taille courante ;
 *  (S) SORTIES — pointercancel, blur de la fenêtre, perte de capture : la carte
 *      s'éteint ; le pointercancel d'un AUTRE pointeur ne l'éteint pas ; après
 *      chaque sortie un nouveau posé la rallume (aucun propriétaire collé) ;
 *  (G) GOMME — empreinte NEUTRE (grise, pas la couleur courante), à la taille de
 *      la gomme ; l'opacité grisée n'allume rien ;
 *  (P) PLAFOND — Aérographe à 160 px : l'empreinte s'arrête à 88, le pied dit
 *      « 160 px » ;
 *  (K) CLAVIER — `[`/`]` ±5 %, ⌘ ±1 %, ⇧ ±10 % (taille), ⇧⌘ ±5 % (opacité) :
 *      les pas, l'aperçu ~600 ms puis rien, le toast seulement en plein écran ;
 *  (D) GAUCHER — barre à droite : la carte s'ouvre à sa GAUCHE ;
 *  (C) CARRÉ — le bouton carré reste la pipette (arme, allume, Échap désarme) ;
 *  (R) REPOS — en dessinant et au repos, AUCUNE écriture dans les cartes (le
 *      ticker n'y touche pas), et elles sont hors rendu ;
 *  (M) COÛT — temps des gestionnaires `input` et cadence des frames pendant un
 *      glisser (relevé chiffré ; la comparaison base/patch se fait en A/B hors banc).
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : un « T » injecté dans la
 * barre (L) ; l'empreinte forcée à 88 px pendant le glisser (A) ; l'empreinte
 * forcée transparente (O) ; la carte forcée allumée après le relâché (S).
 *
 * ROUGE SUR LA BASE (26ee88a) : lettres visibles, pastille texte sans empreinte.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296/ npm run banc:barre-laterale
 *   ENCRE_CAPTURES=dossier …   les captures (repos, taille petite/grande,
 *                              opacité, gomme, plafond)
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import zlib from 'node:zlib'
import { mkdirSync } from 'node:fs'
import { frame, geste, jouer, ouvrir, refuserPortProtege, taperCarte } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-barre-laterale')
if (new URL(BASE).port === '7331') throw new Error('banc-barre-laterale : port protégé')
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })

/** La SPEC, en px écran : carte, jeu, papier dans la carte, plafond, pouce. */
const CARTE = 112
const JEU = 8
const PAPIER = { dx: 6, dy: 6, w: 100, h: 88 }
const RAYON_PAPIER = 8
const PLAFOND = 88
const POUCE = 15

/* ───────────────────────────── pixels ───────────────────────────── */

/** Le décodeur de `banc-stage-repos.mjs` (lui-même d'`aplat-rendu`), recopié. */
function decoderPng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('capture : ce n’est pas un PNG')
  let o = 8
  let w = 0
  let h = 0
  let prof = 0
  let type = 0
  let entrelace = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') {
      w = d.readUInt32BE(0)
      h = d.readUInt32BE(4)
      prof = d[8]
      type = d[9]
      entrelace = d[12]
    } else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
  }
  if (prof !== 8 || entrelace !== 0 || (type !== 6 && type !== 2)) {
    throw new Error(`capture : PNG non géré (profondeur ${prof}, type ${type}, entrelacement ${entrelace})`)
  }
  const bpp = type === 6 ? 4 : 3
  const brut = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * bpp)
  let p = 0
  for (let y = 0; y < h; y++) {
    const filtre = brut[p++]
    const lig = y * w * bpp
    const prec = (y - 1) * w * bpp
    for (let i = 0; i < w * bpp; i++) {
      const x = brut[p + i]
      const a = i >= bpp ? out[lig + i - bpp] : 0
      const b = y > 0 ? out[prec + i] : 0
      const c = i >= bpp && y > 0 ? out[prec + i - bpp] : 0
      let v
      if (filtre === 0) v = x
      else if (filtre === 1) v = x + a
      else if (filtre === 2) v = x + b
      else if (filtre === 3) v = x + ((a + b) >> 1)
      else {
        const pa = Math.abs(b - c)
        const pb = Math.abs(a - c)
        const pc = Math.abs(a + b - 2 * c)
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
      }
      out[lig + i] = v & 255
    }
    p += w * bpp
  }
  const px = (x, y) => {
    const k = (y * w + x) * bpp
    return [out[k], out[k + 1], out[k + 2]]
  }
  return { w, h, px }
}
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
const rgbDe = (css) => (css.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)

/* ───────────────────────────── géométrie ───────────────────────────── */

/** Barre, curseur, valeur et centre du pouce — px écran, lus au rendu. */
const geo = (page, sel) =>
  page.evaluate(({ sel, POUCE }) => {
    const c = document.querySelector(sel)
    const r = c.getBoundingClientRect()
    const b = document.getElementById('sidebar').getBoundingClientRect()
    const min = Number(c.min)
    const max = Number(c.max)
    const v = Number(c.value)
    const frac = max > min ? (v - min) / (max - min) : 0
    return {
      sb: { l: b.left, r: b.right, t: b.top, b: b.bottom },
      x: r.left + r.width / 2,
      pouce: r.bottom - POUCE / 2 - frac * (r.height - POUCE),
      v, min, max, step: Number(c.step), off: c.disabled,
      ih: innerHeight,
    }
  }, { sel, POUCE })

/** La zone de la CARTE selon la spec : à droite de la barre (à gauche si la barre
 * est à droite), centrée sur le pouce, rentrée dans la fenêtre. */
function zoneSpec(g) {
  const droite = (g.sb.l + g.sb.r) / 2 > 640
  const x = droite ? g.sb.l - JEU - CARTE : g.sb.r + JEU
  const y = Math.min(Math.max(g.pouce - CARTE / 2, JEU), g.ih - JEU - CARTE)
  return { x: Math.round(x), y: Math.round(y) }
}

/** Les cartes d'aperçu, lues au rendu. */
const cartes = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.apercu-curseur')].map((e) => {
      const cs = getComputedStyle(e)
      const r = e.getBoundingClientRect()
      return { id: e.id, display: cs.display, op: Number(cs.opacity), x: r.x, y: r.y, w: r.width, h: r.height, pied: e.querySelector('.pastille-valeur')?.textContent ?? null }
    }))
const vues = async (page) => (await cartes(page)).filter((c) => c.display !== 'none' && c.op > 0.5)

/**
 * L'EMPREINTE AU PIXEL, dans le papier de la zone de la spec. `ref` = le papier
 * (bord gauche du papier, à mi-hauteur : hors de tout disque ≤ 88 px) ;
 * `plein` = l'écart attendu d'un pixel entièrement encré : la couleur `encre`
 * × l'opacité `op`, contre le `ref` de la MÊME capture (une seule capture par
 * mesure : l'aperçu clavier ne tient que 600 ms). Aire couverte =
 * Σ min(écart / plein, 1) ; diamètre équivalent = 2 √(aire / π). Les quatre
 * coins du papier (8 × 8, son rayon) sont EXCLUS : ils montrent le matériau de
 * la carte, et aucun disque ≤ 88 px n'y passe. `etendue` = largeur, sur la
 * ligne du centre, des pixels qui s'écartent du papier (> 3 niveaux) — pour un
 * bord doux. `contraste` = écart du centre / écart d'un encrage PLEIN (op 1).
 */
async function empreinte(page, z, o = {}) {
  await frame(page, 3)
  const clip = { x: z.x + PAPIER.dx, y: z.y + PAPIER.dy, width: PAPIER.w, height: PAPIER.h }
  const buf = await page.screenshot({ type: 'png', clip })
  if (o.chemin) await page.screenshot({ path: o.chemin, clip: { x: z.x - 60, y: z.y - 10, width: CARTE + 80, height: CARTE + 20 } })
  const im = decoderPng(buf)
  const ref = im.px(2, Math.floor(im.h / 2))
  const cx = Math.floor(im.w / 2)
  const cy = Math.floor(im.h / 2)
  const centre = im.px(cx, cy)
  const un = o.encre ? ecart(o.encre, ref) : Math.max(ecart(centre, ref), 1)
  const plein = Math.max(un * (o.op ?? 1), 1)
  const coin = (x, y) => (x < RAYON_PAPIER || x >= im.w - RAYON_PAPIER) && (y < RAYON_PAPIER || y >= im.h - RAYON_PAPIER)
  let aire = 0
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (!coin(x, y)) aire += Math.min(ecart(im.px(x, y), ref) / plein, 1)
  let g = cx
  let d = cx
  while (g > 0 && ecart(im.px(g - 1, cy), ref) > 3) g--
  while (d < im.w - 1 && ecart(im.px(d + 1, cy), ref) > 3) d++
  const etendue = ecart(centre, ref) > 3 ? d - g + 1 : 0
  return { ref, centre, deq: +(2 * Math.sqrt(aire / Math.PI)).toFixed(2), etendue, contraste: +(ecart(centre, ref) / Math.max(un, 1)).toFixed(3) }
}

/* ───────────────────────────── gestes ───────────────────────────── */

const souris = (cdp, type, x, y, buttons) =>
  cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, pointerType: 'mouse' })
/** Pose la souris sur le POUCE du curseur, sans bouger (la valeur ne saute pas). */
async function tenir(page, cdp, sel) {
  const g = await geo(page, sel)
  await souris(cdp, 'mousePressed', g.x, g.pouce, 1)
  await frame(page, 2)
  return g
}
/** Glisse la souris tenue jusqu'à `y`, par petits pas (des `input` réels). */
async function glisser(page, cdp, x, y0, y1, n = 12) {
  for (let i = 1; i <= n; i++) await souris(cdp, 'mouseMoved', x, y0 + ((y1 - y0) * i) / n, 1)
  await frame(page, 2)
}
const lacher = async (page, cdp, x, y) => {
  await souris(cdp, 'mouseReleased', x, y, 0)
  await frame(page, 2)
}
const poser = (page, sel, v) =>
  page.evaluate(({ sel, v }) => {
    const c = document.querySelector(sel)
    c.value = String(v)
    c.dispatchEvent(new Event('input', { bubbles: true }))
    c.dispatchEvent(new Event('change', { bubbles: true }))
  }, { sel, v })
const encre = (page) => page.evaluate(() => getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
const facettes = (page) => page.evaluate(() => {
  const f = window.__encre.tools.facets()
  return { outil: window.__encre.tools.tool, taille: f.size.value, opacite: f.opacity.value }
})
/** Libellé attendu (celui de tools.ts : virgule décimale). */
const libTaille = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',')) + ' px'
const libOpa = (v) => Math.round(v * 100) + ' %'
const proche = (a, b, tol) => Math.abs(a - b) <= tol
/** Tolérance du diamètre : l'antialiasing du bord pèse ~1 px sur les petits. */
const tolD = (v) => Math.max(1.5, 0.06 * v)

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}
/** La carte posée là où la spec la veut : x exact, 112 × 112, centrée sur le pouce. */
function bienPlacee(c, z, g) {
  if (c === undefined) return false
  const centreY = c.y + c.h / 2
  const rentree = z.y !== Math.round(g.pouce - CARTE / 2)
  return proche(c.x, z.x, 1) && proche(c.w, CARTE, 1) && proche(c.h, CARTE, 1) && (rentree ? proche(c.y, z.y, 1) : proche(centreY, g.pouce, 2))
}

await jouer('BARRE LATÉRALE : SANS LETTRES, APERÇU AU GLISSER (bloc 7, TS)', async (j) => {
  const s = await ouvrir({ base: BASE, w: 1280, h: 800, query: '?seed=0' })
  const { page, cdp } = s
  try {
    /* ───────── (L) lettres et noms ───────── */
    await section(j, '(L)', async () => {
      const lettres = () => page.evaluate(() => {
        const sb = document.getElementById('sidebar')
        return [...sb.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.getClientRects().length > 0 && /^[TO]$/.test(e.textContent.trim())).map((e) => e.textContent.trim())
      })
      const l0 = await lettres()
      const noms = {
        taille: await page.getByRole('slider', { name: /Taille/ }).count(),
        opacite: await page.getByRole('slider', { name: /Opacité/ }).count(),
      }
      j.cas('(L) aucune lettre « T » ni « O » visible dans la barre ; les deux curseurs gardent leur nom accessible', '[] · Taille 1 · Opacité 1',
        { lettres: l0, noms }, l0.length === 0 && noms.taille === 1 && noms.opacite === 1)
      if (CAPTURES !== null) {
        const g = await geo(page, '#curseur-taille')
        await page.screenshot({ path: `${CAPTURES}/barre-repos.png`, clip: { x: 0, y: g.sb.t - 10, width: 200, height: g.sb.b - g.sb.t + 20 } })
      }
      await page.evaluate(() => {
        const t = document.createElement('span')
        t.textContent = 'T'
        t.dataset.banc = 'intrus'
        document.getElementById('sidebar').prepend(t)
      })
      const cp = await lettres()
      j.cas('(L) contre-preuve — un « T » injecté dans la barre', 'doit tomber', cp, cp.length === 0, { contrePreuve: true })
      await page.evaluate(() => document.querySelector('[data-banc="intrus"]')?.remove())
    })

    await page.keyboard.press('b') // Pinceau : rond, 4 → 32, opaque
    await frame(page, 2)
    const ink = rgbDe(await encre(page))

    /* ───────── (A) taille ───────── */
    await section(j, '(A)', async () => {
      await poser(page, '#curseur-taille', 8)
      const g = await tenir(page, cdp, '#curseur-taille')
      const z = zoneSpec(g)
      const f0 = await facettes(page)
      const c0 = (await vues(page))[0]
      const m0 = await empreinte(page, z, { encre: ink, chemin: CAPTURES && `${CAPTURES}/apercu-taille-petite.png` })
      j.cas('(A) posé sur la Taille : la carte est là où la spec la veut (barre + 8 px, 112 × 112, centrée sur le pouce)',
        `x ${z.x} · centre y ${g.pouce.toFixed(1)}`, c0 ?? null, bienPlacee(c0, z, g))
      j.cas('(A) l’empreinte À LA TAILLE ÉCRAN : diamètre équivalent de l’encre = la taille (8 px)', `${f0.taille} ± ${tolD(f0.taille)}`,
        { deq: m0.deq, ref: m0.ref, centre: m0.centre }, proche(m0.deq, f0.taille, tolD(f0.taille)))
      j.cas('(A) la valeur se lit en pied de carte', libTaille(f0.taille), c0?.pied ?? null, c0?.pied === libTaille(f0.taille))
      // Contre-preuve : l'empreinte forcée au plafond — le diamètre doit crever.
      await page.evaluate(() => document.querySelectorAll('.apercu-empreinte').forEach((e) => { e.dataset.bancT = e.style.transform; e.style.transform = 'scale(1)' }))
      const cp = await empreinte(page, z, { encre: ink })
      j.cas('(A) contre-preuve — l’empreinte forcée à 88 px', 'doit tomber', cp.deq, proche(cp.deq, f0.taille, tolD(f0.taille)), { contrePreuve: true })
      await page.evaluate(() => document.querySelectorAll('.apercu-empreinte').forEach((e) => { e.style.transform = e.dataset.bancT ?? '' }))
      // Le GLISSER : la souris monte, la taille grandit, la carte suit le pouce.
      await glisser(page, cdp, g.x, g.pouce, g.pouce - 70)
      const g1 = await geo(page, '#curseur-taille')
      const z1 = zoneSpec(g1)
      const c1 = (await vues(page))[0]
      const m1 = await empreinte(page, z1, { encre: ink, chemin: CAPTURES && `${CAPTURES}/apercu-taille-grande.png` })
      j.cas('(A) pendant le glisser, l’empreinte GRANDIT avec la taille et reste à la taille écran', `> 8 · ${g1.v} ± ${tolD(g1.v)}`,
        { v: g1.v, deq: m1.deq, avant: m0.deq }, g1.v > 16 && proche(m1.deq, g1.v, tolD(g1.v)) && m1.deq > m0.deq + 8)
      j.cas('(A) la carte SUIT le pouce, et le pied dit la nouvelle valeur', `centre y ${g1.pouce.toFixed(1)} · ${libTaille(g1.v)}`,
        c1 ?? null, bienPlacee(c1, z1, g1) && c1.pied === libTaille(g1.v))
      await lacher(page, cdp, g.x, g.pouce - 70)
      await page.waitForTimeout(350)
      const apres = await cartes(page)
      const fond = await empreinte(page, z1)
      j.cas('(A) au relâché la carte s’efface, puis quitte le rendu (display none) ; la zone redevient la toile', 'aucune carte · zone = papier',
        { cartes: apres.map((c) => c.display), ecartCentre: ecart(fond.centre, fond.ref) },
        apres.length === 2 && apres.every((c) => c.display === 'none') && ecart(fond.centre, fond.ref) <= 3)
    })

    /* ───────── (O) opacité ───────── */
    await section(j, '(O)', async () => {
      await poser(page, '#curseur-taille', 24)
      await poser(page, '#curseur-opacite', 1)
      const g = await tenir(page, cdp, '#curseur-opacite')
      const z = zoneSpec(g)
      const c0 = (await vues(page))[0]
      const m0 = await empreinte(page, z, { encre: ink })
      j.cas('(O) posé sur l’Opacité : la carte se centre sur CE pouce', `x ${z.x} · centre y ${g.pouce.toFixed(1)}`, c0 ?? null, bienPlacee(c0, z, g))
      j.cas('(O) opacité 100 % : l’empreinte est pleine, à la taille courante (24 px)', 'contraste 1 ± 0,06 · 24 ± 1,5',
        { contraste: m0.contraste, deq: m0.deq }, proche(m0.contraste, 1, 0.06) && proche(m0.deq, 24, tolD(24)))
      await glisser(page, cdp, g.x, g.pouce, g.pouce + 70)
      const g1 = await geo(page, '#curseur-opacite')
      const z1 = zoneSpec(g1)
      const c1 = (await vues(page))[0]
      const m1 = await empreinte(page, z1, { encre: ink, op: g1.v, chemin: CAPTURES && `${CAPTURES}/apercu-opacite.png` })
      j.cas('(O) pendant le glisser, l’empreinte s’éclaircit À L’OPACITÉ lue, sans changer de taille', `contraste ${g1.v} ± 0,06 · 24 ± 1,5`,
        { v: g1.v, contraste: m1.contraste, deq: m1.deq }, g1.v < 0.8 && proche(m1.contraste, g1.v, 0.06) && proche(m1.deq, 24, tolD(24)))
      j.cas('(O) la carte suit le pouce d’opacité ; le pied dit le pourcentage', libOpa(g1.v), c1 ?? null, bienPlacee(c1, z1, g1) && c1.pied === libOpa(g1.v))
      await page.evaluate(() => document.querySelectorAll('.apercu-empreinte').forEach((e) => { e.dataset.bancO = e.style.opacity; e.style.opacity = '0' }))
      const cp = await empreinte(page, z1, { encre: ink, op: g1.v })
      j.cas('(O) contre-preuve — l’empreinte forcée transparente', 'doit tomber', cp.contraste, proche(cp.contraste, g1.v, 0.06), { contrePreuve: true })
      await page.evaluate(() => document.querySelectorAll('.apercu-empreinte').forEach((e) => { e.style.opacity = e.dataset.bancO ?? '' }))
      await lacher(page, cdp, g.x, g.pouce + 70)
      await page.waitForTimeout(350)
      j.cas('(O) au relâché la carte d’opacité quitte le rendu', 'display none ×2', (await cartes(page)).map((c) => c.display),
        (await cartes(page)).every((c) => c.display === 'none') && (await cartes(page)).length === 2)
      await poser(page, '#curseur-opacite', 1)
    })

    /* ───────── (S) sorties anormales ───────── */
    await section(j, '(S)', async () => {
      const sorties = [
        ['pointercancel', (id) => document.getElementById('curseur-taille').dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, bubbles: true }))],
        ['blur de la fenêtre', () => window.dispatchEvent(new Event('blur'))],
        // Synthétique, comme le pointercancel : la capture d'un curseur natif est tenue
        // par son pouce (ombre), `releasePointerCapture` sur l'hôte n'y touche pas
        // (mesuré : `hasPointerCapture` faux après `gotpointercapture`).
        ['perte de capture', (id) => document.getElementById('curseur-taille').dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: id, bubbles: true }))],
      ]
      for (const [nom, fn] of sorties) {
        const g = await tenir(page, cdp, '#curseur-taille')
        // Un pas de glisser : Chrome ne prend la capture qu'au premier `input`.
        await glisser(page, cdp, g.x, g.pouce, g.pouce - 12, 3)
        const avant = (await vues(page)).length
        if (nom === 'pointercancel') {
          await page.evaluate(() => document.getElementById('curseur-taille').dispatchEvent(new PointerEvent('pointercancel', { pointerId: 77, bubbles: true })))
          await frame(page, 2)
          const autre = (await vues(page)).length
          j.cas('(S) le pointercancel d’un AUTRE pointeur ne l’éteint pas (la carte a un propriétaire)', 1, autre, avant === 1 && autre === 1)
        }
        await page.evaluate(`(${fn.toString()})(1)`)
        // Le pointeur continue de bouger : la carte éteinte ne doit pas revenir.
        await glisser(page, cdp, g.x, g.pouce - 12, g.pouce - 20, 2)
        await page.waitForTimeout(300)
        const apres = await cartes(page)
        j.cas(`(S) ${nom} en plein glisser : la carte s’éteint (hors rendu après le fondu)`, 'allumée → display none',
          { avant, apres: apres.map((c) => c.display) }, avant === 1 && apres.length === 2 && apres.every((c) => c.display === 'none'))
        await lacher(page, cdp, g.x, g.pouce - 20)
        const g2 = await tenir(page, cdp, '#curseur-taille')
        const re = (await vues(page)).length
        await lacher(page, cdp, g2.x, g2.pouce)
        await page.waitForTimeout(250)
        j.cas(`(S) après ${nom}, un nouveau posé RALLUME la carte (aucun propriétaire resté collé)`, 1, re, re === 1)
      }
      // Contre-preuve : la carte forcée allumée après le relâché — la sonde doit la voir.
      await page.evaluate(() => { const c = document.querySelector('.apercu-curseur'); c.style.display = 'block'; c.classList.remove('sortie') })
      const cp = await cartes(page)
      j.cas('(S) contre-preuve — une carte restée allumée après le relâché', 'doit tomber', cp.map((c) => c.display), cp.length === 2 && cp.every((c) => c.display === 'none'), { contrePreuve: true })
      await page.evaluate(() => { document.querySelector('.apercu-curseur').style.display = 'none' })
    })

    /* ───────── (G) gomme ───────── */
    await section(j, '(G)', async () => {
      await page.keyboard.press('2') // rouge : la couleur courante, bien distincte d'un gris
      await frame(page, 2)
      const rouge = rgbDe(await encre(page))
      await poser(page, '#curseur-taille', 20)
      const gb = await tenir(page, cdp, '#curseur-taille')
      const mb = await empreinte(page, zoneSpec(gb))
      await lacher(page, cdp, gb.x, gb.pouce)
      await page.waitForTimeout(250)
      j.cas('(G) sous la brosse, l’empreinte est dans la couleur COURANTE (rouge)', `≈ ${rouge}`, mb.centre, ecart(mb.centre, rouge) <= 12)
      await page.keyboard.press('e')
      await frame(page, 2)
      await poser(page, '#curseur-taille', 30)
      const g = await tenir(page, cdp, '#curseur-taille')
      const f = await facettes(page)
      const z = zoneSpec(g)
      const c = (await vues(page))[0]
      const m = await empreinte(page, z, { chemin: CAPTURES && `${CAPTURES}/apercu-gomme.png` })
      const gris = Math.abs(m.centre[0] - m.centre[1]) <= 10 && Math.abs(m.centre[1] - m.centre[2]) <= 10
      j.cas('(G) sous la GOMME : carte à sa place, empreinte NEUTRE (grise, plus sombre que le papier, pas rouge), à la taille de la gomme',
        `gris · ${f.taille} ± ${tolD(f.taille)} · « ${libTaille(f.taille)} »`, { outil: f.outil, centre: m.centre, ref: m.ref, deq: m.deq, pied: c?.pied ?? null },
        f.outil === 'eraser' && bienPlacee(c, z, g) && gris && ecart(m.centre, m.ref) >= 20 && ecart(m.centre, rouge) > 60 &&
          proche(m.deq, f.taille, tolD(f.taille)) && c.pied === libTaille(f.taille))
      await lacher(page, cdp, g.x, g.pouce)
      await page.waitForTimeout(250)
      const go = await geo(page, '#curseur-opacite')
      await souris(cdp, 'mousePressed', go.x, go.pouce, 1)
      await frame(page, 2)
      const vu = (await vues(page)).length
      await souris(cdp, 'mouseReleased', go.x, go.pouce, 0)
      j.cas('(G) l’Opacité, grisée sous la gomme, n’allume aucune carte', 'grisé · 0 carte', { off: go.off, vu }, go.off && vu === 0)
      await page.keyboard.press('b')
      await page.keyboard.press('1')
      await frame(page, 2)
    })

    /* ───────── (K) clavier ───────── */
    await section(j, '(K)', async () => {
      await poser(page, '#curseur-taille', 16)
      await poser(page, '#curseur-opacite', 0.5)
      await page.waitForTimeout(800)
      const toast = () => page.evaluate(() => {
        const t = document.getElementById('toast')
        return t.classList.contains('visible') ? t.textContent : ''
      })
      const pas = async (touche, mod = {}) => {
        const avant = await facettes(page)
        const m = [mod.meta && 'Meta', mod.shift && 'Shift'].filter(Boolean)
        for (const k of m) await page.keyboard.down(k)
        await page.keyboard.press(touche)
        for (const k of m.reverse()) await page.keyboard.up(k)
        await frame(page, 2)
        return { avant, apres: await facettes(page), cartes: await vues(page), toast: await toast() }
      }
      // ] : +5 % de la course du Pinceau (28 px → 1,4 → cran 0,5 → 1,5).
      const k1 = await pas(']')
      const gk = await geo(page, '#curseur-taille')
      const mk = await empreinte(page, zoneSpec(gk), { encre: ink, op: 0.5 })
      j.cas('(K) ] : taille +5 % (16 → 17,5), l’APERÇU s’allume avec l’empreinte et la valeur — et aucun toast',
        '17,5 · 1 carte « 17,5 px » · Ø 17,5 · pas de toast', { taille: k1.apres.taille, cartes: k1.cartes.map((c) => c.pied), deq: mk.deq, toast: k1.toast },
        k1.apres.taille === 17.5 && k1.cartes.length === 1 && k1.cartes[0].pied === '17,5 px' && proche(mk.deq, 17.5, tolD(17.5)) && !/Taille/.test(k1.toast))
      await page.waitForTimeout(250)
      const tenu = (await vues(page)).length
      await page.waitForTimeout(700)
      const fini = await cartes(page)
      j.cas('(K) l’aperçu clavier tient ~600 ms puis quitte le rendu seul', '+300 ms : 1 · +1000 ms : display none',
        { tenu, fini: fini.map((c) => c.display) }, tenu === 1 && fini.every((c) => c.display === 'none'))
      const k2 = await pas('[')
      const k3 = await pas(']', { meta: true })
      const k4 = await pas(']', { shift: true })
      const k5 = await pas('[', { shift: true })
      j.cas('(K) [ −5 % · ⌘] +1 % (cran 0,5) · ⇧] +10 % (3) · ⇧[ −10 %', '17,5 → 16 → 16,5 → 19,5 → 16,5',
        [k2, k3, k4, k5].map((k) => k.apres.taille), k2.apres.taille === 16 && k3.apres.taille === 16.5 && k4.apres.taille === 19.5 && k5.apres.taille === 16.5)
      // L'outil change PENDANT la tenue (`]`, `e`, `]` en < 600 ms) : la carte
      // montre la GOMME, pas la brosse d'avant.
      await page.waitForTimeout(900)
      await page.evaluate(() => window.__encre.tools.setEraserMode('pixel'))
      await page.keyboard.press(']')
      await page.keyboard.press('e')
      await page.keyboard.press(']')
      await frame(page, 2)
      const ge = await geo(page, '#curseur-taille')
      const fe = await facettes(page)
      const me = await empreinte(page, zoneSpec(ge))
      const ce = (await vues(page))[0]
      const grisE = Math.abs(me.centre[0] - me.centre[1]) <= 10 && Math.abs(me.centre[1] - me.centre[2]) <= 10
      j.cas('(K) ] puis e puis ] dans la tenue : la carte montre l’empreinte de la GOMME (grise, à sa taille), pas la brosse d’avant',
        `gomme · gris · Ø ${fe.taille} · « ${libTaille(fe.taille)} »`, { outil: fe.outil, centre: me.centre, deq: me.deq, pied: ce?.pied ?? null },
        fe.outil === 'eraser' && grisE && ecart(me.centre, me.ref) >= 20 && proche(me.deq, fe.taille, tolD(fe.taille)) && ce?.pied === libTaille(fe.taille))
      await page.waitForTimeout(900)
      await page.keyboard.press('b')
      await frame(page, 2)
      // Des frappes rapprochées RELANCENT la tenue.
      await page.waitForTimeout(400)
      await pas(']')
      await page.waitForTimeout(400)
      const relance = (await vues(page)).length
      j.cas('(K) une frappe pendant la tenue la relance (la carte reste allumée)', 1, relance, relance === 1)
      await page.waitForTimeout(900)
      const o1 = await pas(']', { meta: true, shift: true })
      j.cas('(K) ⇧⌘] : opacité +5 %, et c’est la carte d’OPACITÉ qui s’allume, avec son pourcentage', '0,55 · « 55 % »',
        { opacite: o1.apres.opacite, cartes: o1.cartes.map((c) => c.pied), toast: o1.toast },
        proche(o1.apres.opacite, 0.55, 1e-9) && o1.cartes.length === 1 && o1.cartes[0].pied === '55 %' && !/Opacité/.test(o1.toast))
      await page.waitForTimeout(900)
      // Plein écran : la barre est masquée, le toast reprend la parole.
      await page.keyboard.press('Shift+F')
      await page.waitForTimeout(150)
      const pe = await pas(']')
      j.cas('(K) en PLEIN ÉCRAN (barre masquée) : pas de carte, le toast dit la taille', '0 carte · toast « Taille … »',
        { cartes: pe.cartes.length, toast: pe.toast }, pe.cartes.length === 0 && /^Taille /.test(pe.toast))
      await page.keyboard.press('Shift+F')
      await page.waitForTimeout(900)
    })

    /* ───────── (D) gaucher ───────── */
    await section(j, '(D)', async () => {
      await page.evaluate(() => { document.documentElement.dataset.main = 'gauche' })
      await frame(page, 3)
      const g = await tenir(page, cdp, '#curseur-taille')
      const z = zoneSpec(g)
      const c = (await vues(page))[0]
      const m = await empreinte(page, z, { encre: ink, op: (await facettes(page)).opacite })
      await lacher(page, cdp, g.x, g.pouce)
      j.cas('(D) interface gaucher : la barre est à droite, la carte s’ouvre à sa GAUCHE (8 px), empreinte comprise',
        `x ${z.x} (barre ${g.sb.l.toFixed(0)})`, { carte: c ?? null, deq: m.deq, taille: g.v },
        g.sb.l > 640 && bienPlacee(c, z, g) && proche(m.deq, g.v, tolD(g.v)))
      await page.evaluate(() => { delete document.documentElement.dataset.main })
      await page.waitForTimeout(300)
    })

    /* ───────── (C) carré = pipette ───────── */
    await section(j, '(C)', async () => {
      const etat = () => page.evaluate(() => {
        const b = document.getElementById('btn-modify')
        return { armee: window.__encre.pipette().armee, actif: b.classList.contains('actif'), presse: b.getAttribute('aria-pressed') }
      })
      const e0 = await etat()
      await page.click('#btn-modify')
      await page.waitForTimeout(80)
      const e1 = await etat()
      await page.keyboard.press('Escape')
      await page.waitForTimeout(80)
      const e2 = await etat()
      j.cas('(C) le bouton carré reste la PIPETTE : un tap l’arme et l’allume, Échap la désarme', 'éteint → armée/allumé → éteint',
        { e0, e1, e2 }, !e0.armee && e1.armee && e1.actif && e1.presse === 'true' && !e2.armee && !e2.actif && e2.presse === 'false')
    })

    /* ───────── (R) repos : aucune écriture hors du glisser ───────── */
    await section(j, '(R)', async () => {
      // L'observateur est posé AVANT un glisser : il doit VOIR les écritures du
      // geste (prémisse — sans elle, « 0 mutation » ne prouverait rien), puis
      // plus aucune pendant des traits tracés APRÈS, carte éteinte.
      await page.evaluate(() => {
        window.__bancMut = 0
        const obs = new MutationObserver((l) => { window.__bancMut += l.length })
        for (const e of document.querySelectorAll('.apercu-curseur, .pastille-valeur')) obs.observe(e, { attributes: true, childList: true, subtree: true, characterData: true })
        window.__bancObs = obs
      })
      const g = await tenir(page, cdp, '#curseur-taille')
      await glisser(page, cdp, g.x, g.pouce, g.pouce - 30, 6)
      await lacher(page, cdp, g.x, g.pouce - 30)
      await page.waitForTimeout(400)
      const pendant = await page.evaluate(() => { const n = window.__bancMut; window.__bancMut = 0; return n })
      for (let k = 0; k < 3; k++) {
        const pts = []
        for (let i = 0; i <= 30; i++) pts.push([420 + i * 14, 300 + k * 60 + Math.sin(i / 4) * 20, 0.6])
        await geste(cdp, pts, { type: 'mouse' })
      }
      await frame(page, 30)
      await page.waitForTimeout(800)
      const r = await page.evaluate(() => {
        window.__bancObs.disconnect()
        return { mutations: window.__bancMut, observees: document.querySelectorAll('.apercu-curseur, .pastille-valeur').length, display: [...document.querySelectorAll('.apercu-curseur')].map((e) => getComputedStyle(e).display) }
      })
      j.cas('(R) prémisse — l’observateur VOIT les écritures d’un glisser (allumage, valeur, extinction)', '> 0 mutation pendant le geste', pendant, pendant > 0)
      j.cas('(R) puis trois traits tracés APRÈS le glisser et ~1 s de repos : AUCUNE écriture dans les cartes (ni le ticker ni le dessin n’y touchent), hors rendu',
        '0 mutation · display none', r, r.observees > 0 && r.mutations === 0 && r.display.length === 2 && r.display.every((d) => d === 'none'))
    })

    /* ───────── (T) tactile, stylet, deux curseurs, ré-allumage ───────── */
    await section(j, '(T)', async () => {
      const touche = (type, x, y, id = 1) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id }] })
      // Glisser TACTILE : la carte tient pendant TOUT le glisser (capture implicite
      // du doigt), et s'éteint au relâché.
      let g = await geo(page, '#curseur-taille')
      await touche('touchStart', g.x, g.pouce)
      const vus = []
      for (let i = 1; i <= 12; i++) {
        await touche('touchMove', g.x, g.pouce - i * 5)
        if (i % 4 === 0) { await frame(page, 1); vus.push((await vues(page)).length) }
      }
      await touche('touchEnd', g.x, g.pouce - 60)
      await page.waitForTimeout(300)
      const apresT = (await cartes(page)).map((c) => c.display)
      j.cas('(T) glisser TACTILE : la carte reste allumée pendant tout le glisser, s’éteint au relâché', '1,1,1 · display none ×2', { vus, apres: apresT },
        vus.length === 3 && vus.every((n) => n === 1) && apresT.length === 2 && apresT.every((d) => d === 'none'))
      // Glisser au STYLET (pointerType pen).
      g = await geo(page, '#curseur-taille')
      const stylo = (type, y, buttons) => cdp.send('Input.dispatchMouseEvent', { type, x: g.x, y, button: 'left', buttons, clickCount: 1, pointerType: 'pen', force: buttons ? 0.5 : 0 })
      await stylo('mousePressed', g.pouce, 1)
      const vusP = []
      for (let i = 1; i <= 12; i++) {
        await stylo('mouseMoved', g.pouce + i * 4, 1)
        if (i % 4 === 0) { await frame(page, 1); vusP.push((await vues(page)).length) }
      }
      await stylo('mouseReleased', g.pouce + 48, 0)
      await page.waitForTimeout(300)
      const apresP = (await cartes(page)).map((c) => c.display)
      j.cas('(T) glisser au STYLET : la carte reste allumée pendant tout le glisser, s’éteint au relâché', '1,1,1 · display none ×2', { vus: vusP, apres: apresP },
        vusP.every((n) => n === 1) && vusP.length === 3 && apresP.every((d) => d === 'none'))
      // DEUX CURSEURS tenus : un doigt sur la Taille, la souris sur l'Opacité.
      const gt = await geo(page, '#curseur-taille')
      await touche('touchStart', gt.x, gt.pouce, 3)
      const go = await tenir(page, cdp, '#curseur-opacite')
      const deux = (await vues(page)).map((c) => c.id).sort()
      await lacher(page, cdp, go.x, go.pouce)
      await page.waitForTimeout(300)
      const un = (await vues(page)).map((c) => c.id)
      await touche('touchEnd', gt.x, gt.pouce, 3)
      await page.waitForTimeout(300)
      const zero = (await vues(page)).length
      j.cas('(T) DEUX curseurs tenus (doigt + souris) : deux cartes ; le relâché de l’un n’éteint pas l’autre', '2 → taille seule → 0',
        { deux, un, zero }, deux.join() === 'sidebar-apercu,sidebar-apercu-2' && un.join() === 'sidebar-apercu' && zero === 0)
      // RÉ-ALLUMAGE pendant le fondu de 140 ms : la carte revient pleine, et le
      // `display: none` du fondu abandonné ne l'éteint pas ensuite.
      const gf = await tenir(page, cdp, '#curseur-taille')
      await lacher(page, cdp, gf.x, gf.pouce)
      const t0 = Date.now()
      await souris(cdp, 'mousePressed', gf.x, gf.pouce, 1)
      const dt = Date.now() - t0
      const etat = () => page.evaluate(() => { const e = document.getElementById('sidebar-apercu'); return { display: getComputedStyle(e).display, sortie: e.classList.contains('sortie') } })
      const e0 = await etat()
      await page.waitForTimeout(350)
      const e1 = await etat()
      await lacher(page, cdp, gf.x, gf.pouce)
      j.cas('(T) ré-allumée PENDANT le fondu (< 140 ms après le relâché) : pleine tout de suite, et toujours là 350 ms plus tard', `re-posé à ${dt} ms · block sans « sortie » ×2`,
        { dt, e0, e1 }, dt < 140 && e0.display === 'block' && !e0.sortie && e1.display === 'block' && !e1.sortie)
      await page.waitForTimeout(300)
    })

    /* ───────── (F) fond masqué : le damier ───────── */
    await section(j, '(F)', async () => {
      await page.evaluate(() => window.__encre.stack.setBackgroundVisible(false))
      await frame(page, 3)
      const g = await tenir(page, cdp, '#curseur-taille')
      const z = zoneSpec(g)
      await frame(page, 3)
      const im = decoderPng(await page.screenshot({ type: 'png', clip: { x: z.x + PAPIER.dx, y: z.y + PAPIER.dy, width: PAPIER.w, height: PAPIER.h } }))
      const a = im.px(10, 20)
      const b = im.px(26, 20)
      await lacher(page, cdp, g.x, g.pouce)
      await page.evaluate(() => window.__encre.stack.setBackgroundVisible(true))
      await page.waitForTimeout(300)
      j.cas('(F) fond MASQUÉ : l’empreinte se pose sur le DAMIER de la toile (deux gris voisins), pas sur la couleur cachée', 'deux gris différents, ni l’un ni l’autre le papier',
        { a, b }, ecart(a, b) >= 10 && Math.abs(a[0] - a[2]) <= 4 && Math.abs(b[0] - b[2]) <= 4)
    })

    /* ───────── (M) coût d'un glisser ───────── */
    await section(j, '(M)', async () => {
      await poser(page, '#curseur-taille', 4)
      await page.evaluate(() => {
        const m = { input: [], frames: [], longues: 0, max: 0 }
        let t0 = 0
        window.addEventListener('input', () => { t0 = performance.now() }, true)
        window.addEventListener('input', () => { m.input.push(performance.now() - t0) })
        let der = performance.now()
        const boucle = (t) => { m.frames.push(t - der); der = t; if (window.__bancM) requestAnimationFrame(boucle) }
        window.__bancM = m
        requestAnimationFrame(boucle)
        try {
          new PerformanceObserver((l) => { for (const e of l.getEntries()) { m.longues += e.duration; m.max = Math.max(m.max, e.duration) } }).observe({ type: 'longtask', buffered: false })
        } catch {}
      })
      const g = await tenir(page, cdp, '#curseur-taille')
      for (let i = 1; i <= 120; i++) await souris(cdp, 'mouseMoved', g.x, g.pouce - (i % 60) * 1.5, 1)
      await lacher(page, cdp, g.x, g.pouce)
      const m = await page.evaluate(() => {
        const m = window.__bancM
        window.__bancM = null
        const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : 0 }
        return { n: m.input.length, inputP50: +q(m.input, 0.5).toFixed(3), inputP95: +q(m.input, 0.95).toFixed(3), framesP50: +q(m.frames.slice(1), 0.5).toFixed(1), framesP95: +q(m.frames.slice(1), 0.95).toFixed(1), longues: +m.longues.toFixed(1), maxLongue: +m.max.toFixed(1) }
      })
      j.note(`(M) glisser de 120 pas : ${m.n} input · gestionnaires p50 ${m.inputP50} ms / p95 ${m.inputP95} ms · frames p50 ${m.framesP50} ms / p95 ${m.framesP95} ms · tâches longues ${m.longues} ms (max ${m.maxLongue})`)
      j.cas('(M) pendant un glisser : gestionnaires `input` légers (p95 < 2 ms), aucune tâche longue > 50 ms', 'p95 < 2 · max < 50', m,
        m.n > 20 && m.inputP95 < 2 && m.maxLongue < 50)
    })

    j.note(`erreurs de page : ${s.erreurs.length}${s.erreurs.length ? ' — ' + s.erreurs.slice(0, 3).join(' | ') : ''}`)
    j.cas('hygiène — aucune erreur de page', 0, s.erreurs.length, s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }

  /* ───────── (X) exactitude contre le MOTEUR ───────── */
  // Un vrai trait posé au stylet (pression 0,5 : mi-pression, où le diamètre du
  // tessellateur vaut la taille) ; sa largeur TRANSVERSE se mesure au pixel
  // (somme des couvertures le long d'une colonne, antialiasing compris) et se
  // compare au diamètre de l'empreinte de la carte. Tolérance 1,5 px (2 pour la
  // gomme, dont le trait n'est vu qu'en creux dans un aplat).
  const s3 = await ouvrir({ base: BASE, w: 1280, h: 800, query: '?seed=0' })
  try {
    const { page, cdp } = s3
    const trait = (pts) => geste(cdp, pts, { type: 'pen', pression: 0.5 })
    const ligne = (x0, x1, y) => { const p = []; for (let i = 0; i <= 40; i++) p.push([x0 + ((x1 - x0) * i) / 40, y]); return p }
    const colonne = (x, y0, y1) => { const p = []; for (let i = 0; i <= 30; i++) p.push([x, y0 + ((y1 - y0) * i) / 30]); return p }
    const vivants = () => page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted).length)
    /** Largeur d'encre le long de la colonne `x` (ou de la ligne `y`), en px. */
    async function largeur(clip, sens, encreRgb, papier = null) {
      await frame(page, 4)
      await page.waitForTimeout(250)
      const im = decoderPng(await page.screenshot({ type: 'png', clip }))
      const ref = papier ?? im.px(0, 0)
      const plein = Math.max(ecart(encreRgb, ref), 1)
      let w = 0
      const n = sens === 'colonne' ? im.h : im.w
      for (let i = 0; i < n; i++) {
        const c = sens === 'colonne' ? im.px(Math.floor(im.w / 2), i) : im.px(i, Math.floor(im.h / 2))
        w += Math.min(ecart(c, ref) / plein, 1)
      }
      return +w.toFixed(2)
    }
    async function rayonAnneau(x, y) {
      await souris(cdp, 'mouseMoved', x, y, 0)
      await frame(page, 3)
      return page.evaluate(() => {
        const g = window.__encre.surcouches().gomme
        if (g.context.instructions.length === 0) return NaN
        const b = g.getBounds()
        return +((b.maxX - b.minX) / 2 - 0.75).toFixed(2)
      })
    }
    async function carteTaille() {
      const g = await tenir(page, cdp, '#curseur-taille')
      const z = zoneSpec(g)
      const m = await empreinte(page, z, { encre: rgbDe(await encre(page)), op: (await facettes(page)).opacite })
      const mg = await empreinte(page, z)
      await lacher(page, cdp, g.x, g.pouce)
      await page.waitForTimeout(250)
      return { m, mg, v: g.v }
    }
    const ink = rgbDe(await encre(page))
    await section(j, '(X)', async () => {
      // 1. Brosse RONDE sans pression (Stylo technique), 17 px.
      await page.keyboard.press('t')
      await poser(page, '#curseur-taille', 17)
      await trait(ligne(500, 900, 230))
      const wRond = await largeur({ x: 695, y: 190, width: 11, height: 80 }, 'colonne', ink)
      const cR = await carteTaille()
      j.cas('(X) brosse RONDE (Stylo technique, 17 px) : largeur du VRAI trait = diamètre de l’empreinte', '± 1,5 px',
        { trait: wRond, empreinte: cR.m.deq }, proche(wRond, 17, 1.5) && proche(wRond, cR.m.deq, 1.5))
      // 2. Brosse PLATE sans grain (Plume calligraphique), 24 px : le trait et un
      // CARRÉ de 24. (Le Marqueur est plat aussi, mais GRAINÉ : son grain éclaircit
      // des pixels d'encre et fausse une mesure par couverture — mesuré 21,6 pour 24
      // par couverture, 24 au seuil.)
      await page.click('#btn-brosse')
      await page.waitForTimeout(150)
      await taperCarte(page, 'Plume calligraphique')
      await page.waitForTimeout(150)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
      await poser(page, '#curseur-taille', 24)
      await trait(ligne(500, 900, 330))
      const wPlat = await largeur({ x: 695, y: 290, width: 11, height: 80 }, 'colonne', ink)
      const g = await tenir(page, cdp, '#curseur-taille')
      const z = zoneSpec(g)
      await frame(page, 3)
      const im = decoderPng(await page.screenshot({ type: 'png', clip: { x: z.x + PAPIER.dx, y: z.y + PAPIER.dy, width: PAPIER.w, height: PAPIER.h } }))
      const ref = im.px(2, 44)
      const coin = im.px(50 + 9, 44 + 9) // à 0,375·24 du centre sur les deux axes : dans le carré, hors du disque inscrit (r 12 < 12,7)
      let cote = 0
      for (let x = 0; x < im.w; x++) cote += Math.min(ecart(im.px(x, 44), ref) / Math.max(ecart(ink, ref), 1), 1)
      await lacher(page, cdp, g.x, g.pouce)
      await page.waitForTimeout(250)
      j.cas('(X) brosse PLATE (Plume calligraphique, 24 px) : l’empreinte est un CARRÉ dont le côté = la largeur du vrai trait', `côté ≈ ${wPlat} ± 1,5 · coin encré`,
        { outil: (await facettes(page)).outil, trait: wPlat, cote: +cote.toFixed(2), coin: ecart(coin, ref) }, proche(wPlat, 24, 1.5) && proche(cote, wPlat, 1.5) && ecart(coin, ref) > 0.8 * ecart(ink, ref))
      // 3. Gomme PIXEL dans un aplat SANS grain (Stylo technique 25 px) : la
      // largeur effacée.
      await page.keyboard.press('t')
      await poser(page, '#curseur-taille', 25)
      await trait(ligne(450, 950, 480))
      await page.keyboard.press('e')
      await page.evaluate(() => window.__encre.tools.setEraserMode('pixel'))
      await poser(page, '#curseur-taille', 20)
      await trait(colonne(700, 440, 520))
      // Le papier se lit HORS de l'aplat (coin vide de la toile) : la ligne
      // mesurée commence dans l'encre.
      const papier = decoderPng(await page.screenshot({ type: 'png', clip: { x: 1200, y: 120, width: 2, height: 2 } })).px(0, 0)
      const plein = await largeur({ x: 640, y: 478, width: 120, height: 5 }, 'ligne', ink, papier)
      const creux = +(120 - plein).toFixed(2)
      const rP = await rayonAnneau(1000, 650)
      const cG = await carteTaille()
      j.cas('(X) gomme PIXEL (20 px) dans un aplat : largeur EFFACÉE = diamètre de l’empreinte = diamètre de l’anneau', '± 2 px',
        { efface: creux, empreinte: cG.mg.deq, anneau: rP * 2 }, proche(creux, 20, 2) && proche(creux, cG.mg.deq, 2) && proche(rP * 2, creux, 2))
      // 4. Gomme en TRAIT ENTIER : zone de touche = disque de RAYON taille.
      await page.keyboard.press('t')
      await poser(page, '#curseur-taille', 1)
      await trait(colonne(1100, 150, 650))
      await page.keyboard.press('e')
      await page.evaluate(() => window.__encre.tools.setEraserMode('stroke'))
      await poser(page, '#curseur-taille', 20)
      const n0 = await vivants()
      await trait([[1100 + 16, 400]])
      await frame(page, 3)
      const nPres = await vivants()
      if (nPres < n0) { await page.keyboard.press('Meta+z'); await frame(page, 3) }
      const n1 = await vivants()
      await trait([[1100 + 26, 400]])
      await frame(page, 3)
      const nLoin = await vivants()
      const rS = await rayonAnneau(1000, 650)
      const cS = await carteTaille()
      j.cas('(X) gomme TRAIT ENTIER (20) : le moteur touche à 0,8·taille et pas à 1,3·taille ; l’anneau ET l’empreinte ont ce RAYON (diamètre 2 × taille)',
        'touché à 16 · intact à 26 · anneau r 20 ± 1 · empreinte Ø 40 ± 2', { n0, nPres, n1, nLoin, anneau: rS, empreinte: cS.mg.deq },
        nPres === n0 - 1 && n1 === n0 && nLoin === n0 && proche(rS, 20, 1) && proche(cS.mg.deq, 40, 2))
      await page.evaluate(() => window.__encre.tools.setEraserMode('pixel'))
      if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/moteur.png`, clip: { x: 440, y: 180, width: 700, height: 360 } })
    })
    j.cas('hygiène — aucune erreur de page (moteur)', 0, s3.erreurs.length, s3.erreurs.length === 0)
  } finally {
    await s3.fermer()
  }

  /* ───────── (P) plafond : l'Aérographe (drapeau Expérimental) ───────── */
  const s2 = await ouvrir({
    base: BASE, w: 1280, h: 800, query: '?seed=0',
    init: () => { try { localStorage.setItem('encre-prefs-v1', JSON.stringify({ experimental: 'actif' })) } catch {} },
  })
  try {
    const { page, cdp } = s2
    await section(j, '(P)', async () => {
      await page.click('#btn-brosse')
      await page.waitForTimeout(150)
      await taperCarte(page, 'Aérographe')
      await page.waitForTimeout(150)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
      const f = await facettes(page)
      await poser(page, '#curseur-taille', 160)
      const g = await tenir(page, cdp, '#curseur-taille')
      const z = zoneSpec(g)
      const c = (await vues(page))[0]
      const m = await empreinte(page, z, { chemin: CAPTURES && `${CAPTURES}/apercu-plafond.png` })
      await lacher(page, cdp, g.x, g.pouce)
      await page.waitForTimeout(250)
      await poser(page, '#curseur-taille', 40)
      const g2 = await tenir(page, cdp, '#curseur-taille')
      const m2 = await empreinte(page, zoneSpec(g2))
      await lacher(page, cdp, g2.x, g2.pouce)
      j.cas('(P) Aérographe à 160 px : l’empreinte s’ARRÊTE à 88 px (bord doux), le pied dit « 160 px » ; à 40 px elle est plus petite',
        `étendue ≤ ${PLAFOND + 1} et ≥ 70 · « 160 px » · étendue(40) < étendue(160) − 20`,
        { outil: f.outil, v: g.v, etendue: m.etendue, pied: c?.pied ?? null, etendue40: m2.etendue },
        f.outil === 'aerographe' && g.v === 160 && m.etendue <= PLAFOND + 1 && m.etendue >= 70 && c?.pied === '160 px' && m2.etendue > 0 && m2.etendue < m.etendue - 20 && m2.etendue <= 41)
    })
    j.cas('hygiène — aucune erreur de page (Aérographe)', 0, s2.erreurs.length, s2.erreurs.length === 0)
  } finally {
    await s2.fermer()
  }
})
