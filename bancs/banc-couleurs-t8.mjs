/**
 * BANC DES ONGLETS CLASSIQUE, HARMONIE ET VALEUR (bloc 7, Couleurs T8) — leur
 * présentation et leur comportement à la Procreate
 * (`docs/ui-procreate/2-calques-couleurs.md` § B4, B5, B6).
 *
 * Par les vrais contrôles (CDP), Chrome headless, lu AU RENDU (rects, styles,
 * PIXELS des toiles) et au DOCUMENT (la couleur du trait posé ensuite) :
 *  (C) CLASSIQUE — champ 336 × 260 (toile 356 × 280, marge 10), rayon 8 aux
 *      coins, il MONTRE hsv(teinte, s, v) ; réticule Ø 20 plein ; trois pistes
 *      336 × 28 au pas de 28, à 8 du champ, fil de 4, bouton Ø 16 bord blanc 2
 *      rempli de sa couleur ; teinte en arc-en-ciel pur ; aucun libellé visible,
 *      `aria-label` « Teinte 214° » ; picking AU BIT du champ et des trois pistes,
 *      puis la couleur du trait posé ;
 *  (H) HARMONIE — le mode en sous-titre 13/400 (« Complémentaire ⌄ »), plus de
 *      puces ni de ligne d'aide ; le menu coché choisit (Triade : deux
 *      secondaires), persiste, Échap ne ferme que lui ; roue de rayon 146
 *      (toile 332) qui montre hsv(h, r/146, v) ; réticule primaire Ø 34,
 *      secondaires Ø 18 ; picking au bit de la roue, d'un secondaire (il devient
 *      la couleur), de la piste de luminosité ;
 *  (V) VALEUR — trois cartes (voile, rayon 10, 8 × 12, écart 8) ; rangées de 40 :
 *      lettre 12/600 en colonne 16, piste, valeur 13 tabulaire en colonne 48
 *      (« 240° », « 7 % », « 28 ») ; la valeur cliquée est un champ (Entrée
 *      applique, Échap renonce, hors domaine refusé et restauré) ; carte
 *      Hexadécimal, champ pilule 96 × 28 ; picking au bit d'une piste RVB ;
 *  (K) CLAVIER — Tab réel jusqu'au champ, aux pistes et à la roue : flèches,
 *      Maj, Début/Fin ; rien n'arrive à la fenêtre ; une piste CLIQUÉE à la
 *      souris ne prend pas les flèches (garde de modalité de la T3) ;
 *  (R) dpr 2 : bitmaps × 2 ; (X) texte 160 % ; (N) 600 × 760 : rien ne déborde,
 *      chaque onglet tient ou défile dans le panneau ;
 *  COÛT (optionnel, `ENCRE_TEMOIN`) : glisser de 40 pas dans le champ Classique
 *      et sur la piste de luminosité d'Harmonie — dégradés créés par pas et ms
 *      dans les `pointermove`, base contre patch, tours alternés.
 *
 * CONTRE-PREUVES : l'oracle du champ d'AVANT (toile pleine 336 × 150) ; le centre
 * du réticule lu « blanc » ; le bouton de piste cherché à t × 336 (sans sa
 * course rentrée) ; un « 999 » lu accepté ; une piste atteinte au Tab lue
 * « ne prend pas les flèches » ; le mode d'harmonie relu avant le choix.
 *
 * ROUGE SUR LA BASE (f81ab2f) : carré 336 × 150 peint par bandes, curseurs
 * étiquetés de 22, puces de modes, valeurs en champs à bord, titres de section.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296/ npm run banc:couleurs-t8
 *   ENCRE_CAPTURES=dossier ENCRE_ETIQUETTE=patch …   captures sombre + clair
 *   ENCRE_TEMOIN=http://127.0.0.1:4295/ ENCRE_TOURS=4 …   coût A/B
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { mkdirSync } from 'node:fs'
import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'
import { reglerCurseurPreference } from './prefs-pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-couleurs-t8')
if (new URL(BASE).port === '7331') throw new Error('banc-couleurs-t8 : port protégé')
const TEMOIN = process.env.ENCRE_TEMOIN ?? null
if (TEMOIN !== null) refuserPortProtege(TEMOIN, 'banc-couleurs-t8 (témoin)')
const TOURS = Number(process.env.ENCRE_TOURS ?? 4)
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
const ETIQUETTE = process.env.ENCRE_ETIQUETTE ?? 'sous-test'
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })
const W = 1470
const H = 800

/* ─────────────────── l'oracle (recopié de src/palette.ts) ─────────────────── */

/** Géométrie de la tranche. */
const G = { champ: { marge: 10, w: 336, h: 260 }, piste: { h: 28, marge: 8 }, roue: { toile: 332, r: 146 } }

function hsvToRgb(h, s, v) {
  const f = (n) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)]
}
const rgbToHex = (r, g, b) => '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
const hsvHex = (h, s, v) => rgbToHex(...hsvToRgb(h, s, v))
function rgbToHsv(r255, g255, b255) {
  const r = r255 / 255, g = g255 / 255, b = b255 / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  let h = 0
  if (d > 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6)
    else if (max === g) h = 60 * ((b - r) / d + 2)
    else h = 60 * ((r - g) / d + 4)
  }
  if (h < 0) h += 360
  return [h, max === 0 ? 0 : d / max, max]
}
const hexRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
const hexToHsv = (hex) => rgbToHsv(...hexRgb(hex))
const teinteDAngle = (a) => (((a * 180) / Math.PI + 90) % 360 + 360) % 360
const angleDeTeinte = (h) => ((h - 90) * Math.PI) / 180
const clamp01 = (t) => Math.min(1, Math.max(0, t))
const ecart = (a, b) => (a == null || b == null ? 999 : Math.max(...b.map((x, i) => Math.abs(x - a[i]))))
const proche = (a, b, tol = 0.6) => typeof a === 'number' && Math.abs(a - b) <= tol

/* ─────────────────────────── outillage ─────────────────────────── */

const estOuvert = (page) => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
async function panneau(page, veut) {
  for (let i = 0; i < 3 && (await estOuvert(page)) !== veut; i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(140)
  }
  if ((await estOuvert(page)) !== veut) throw new Error(`le panneau Couleurs refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  await frame(page, 2)
}
const couleurActive = (page) => page.evaluate(() => {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
  return m ? '#' + [m[1], m[2], m[3]].map((c) => Number(c).toString(16).padStart(2, '0')).join('') : null
})
async function onglet(page, i) {
  await page.locator('#selecteur-couleur .cc-onglets button').nth(i).click()
  await frame(page, 2)
}
async function tracer(page, cdp, x0, y0, x1, y1) {
  await panneau(page, false)
  const pts = segment(x0, y0, x1, y1, 24, 0.8)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
  return page.evaluate(() => { const s = window.__encre.strokes.filter((t) => !t.deleted && !t.erase); return s[s.length - 1]?.color ?? null })
}
async function cliquer(page, x, y) {
  const X = Math.round(x), Y = Math.round(y)
  await page.mouse.click(X, Y)
  await frame(page, 2)
  return [X, Y]
}
async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}
async function capture(page, nom) {
  if (CAPTURES === null) return
  await frame(page, 3)
  const el = await page.$('#palette')
  for (const app of ['sombre', 'clair']) {
    await page.evaluate((a) => { if (a === 'clair') document.documentElement.dataset.apparence = 'clair'; else delete document.documentElement.dataset.apparence }, app)
    await frame(page, 2)
    await el.screenshot({ path: `${CAPTURES}/${ETIQUETTE}-${nom}-${app}.png` })
  }
  await page.evaluate(() => { delete document.documentElement.dataset.apparence })
  await frame(page, 2)
}

/** Une toile du panneau désignée par sélecteur (+ rang) : rect, bitmap. */
const toile = (page, sel, k = 0) => page.evaluate(([s, i]) => {
  const c = document.querySelectorAll(s)[i]
  if (!c) return null
  const r = c.getBoundingClientRect()
  return { x: r.left, y: r.top, w: r.width, h: r.height, bw: c.width, bh: c.height, aria: c.getAttribute('aria-label'), titre: c.title, now: c.getAttribute('aria-valuenow'), min: c.getAttribute('aria-valuemin'), max: c.getAttribute('aria-valuemax') }
}, [sel, k])
/** Un pixel d'une toile, en px CSS relatifs à son coin. */
const pixel = (page, sel, k, x, y) => page.evaluate(([s, i, x, y]) => {
  const c = document.querySelectorAll(s)[i]
  const q = c.width / c.getBoundingClientRect().width
  const d = c.getContext('2d').getImageData(Math.floor(x * q), Math.floor(y * q), 1, 1).data
  return [d[0], d[1], d[2], d[3]]
}, [sel, k, x, y])

const CHAMP = '#selecteur-couleur .cc-classique canvas.cc-champ'
const PISTES_C = '#selecteur-couleur .cc-classique canvas.cc-piste'
const ROUE = '#selecteur-couleur canvas.cc-roue-harmonie'
const PISTE_H = '#selecteur-couleur .cc-roue canvas.cc-piste'
const PISTES_V = '#selecteur-couleur .cc-valeur canvas.cc-piste'

/** Abscisse CSS du centre du bouton d'une piste de largeur `w` à `t`. */
const xPiste = (w, t) => G.piste.marge + t * (w - 2 * G.piste.marge)
/** `t` d'un clic à l'abscisse CSS `x` d'une piste de largeur `w`. */
const tPiste = (w, x) => clamp01((x - G.piste.marge) / (w - 2 * G.piste.marge))

/** Focalise `cible` par de VRAIS Tab, depuis la bulle ⓘ (fermée). */
async function tabJusqua(page, cible, k = 0) {
  await page.evaluate(() => document.querySelector('#selecteur-couleur [aria-controls="cc-bulle"]')?.focus())
  for (let n = 0; n < 12; n++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate(([s, i]) => document.activeElement === document.querySelectorAll(s)[i], [cible, k])) return true
  }
  return false
}

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('ONGLETS CLASSIQUE, HARMONIE, VALEUR (bloc 7, Couleurs T8)', async (j) => {
  for (const dpr of [1, 2]) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1', dpr })
    const tag = dpr === 1 ? '' : ' [dpr 2]'
    try {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 14)
      await panneau(page, true)
      // Un décor lisible : une couleur moyenne, posée par l'hexadécimal.
      await onglet(page, 3)
      const hexa = page.locator('#selecteur-couleur input[title^="Code hexadécimal"]')
      await hexa.fill('#c86432')
      await hexa.press('Enter')
      await page.evaluate(() => document.activeElement?.blur())
      await frame(page, 2)

      /* ───────── (C) Classique ───────── */
      await section(j, `(C)${tag}`, async () => {
        await onglet(page, 1)
        const c = await toile(page, CHAMP)
        if (c === null) throw new Error('champ `canvas.cc-champ` absent')
        j.cas(`(C)${tag} toile du champ 356 × 280 (champ 336 × 260 + marge 10), bitmap × dpr`, `356×280 · ${356 * dpr}`,
          c, proche(c.w, 356) && proche(c.h, 280) && c.bw === 356 * dpr && c.bh === 280 * dpr)
        // Bords lus aux pixels sur la rangée du milieu, coins arrondis.
        const m = G.champ.marge
        const a = async (x, y) => (await pixel(page, CHAMP, 0, x, y))[3]
        const bords = { g: [await a(m - 1.5, 140), await a(m + 1.5, 140)], d: [await a(m + 334.5, 140), await a(m + 337.5, 140)], h: [await a(180, m - 1.5), await a(180, m + 1.5)], b: [await a(180, m + 258.5), await a(180, m + 261.5)], coin: [await a(m + 0.5, m + 0.5), await a(m + 8, m + 8)] }
        j.cas(`(C)${tag} champ aux pixels : 336 × 260 à la marge 10, coins arrondis`, 'vide|plein aux 4 bords · coin vide, coin+8 plein',
          bords, bords.g[0] < 30 && bords.g[1] > 200 && bords.d[0] > 200 && bords.d[1] < 30 && bords.h[0] < 30 && bords.h[1] > 200 && bords.b[0] > 200 && bords.b[1] < 30 && bords.coin[0] < 200 && bords.coin[1] > 200)
        const [h0, s0, v0] = hexToHsv(await couleurActive(page))
        const ecarts = []
        for (const [s, v] of [[0.15, 0.8], [0.5, 0.5], [0.85, 0.2], [0.3, 0.3], [0.9, 0.9]]) {
          const px = await pixel(page, CHAMP, 0, m + s * 336, m + (1 - v) * 260)
          ecarts.push(ecart(px.slice(0, 3), hsvToRgb(h0, s, v)))
        }
        j.cas(`(C)${tag} le champ montre hsv(teinte, s, v) à ±4 en cinq points`, '≤ 4', ecarts, ecarts.every((e) => e <= 4))
        const rx = m + s0 * 336, ry = m + (1 - v0) * 260
        const centre = await pixel(page, CHAMP, 0, rx, ry)
        const bord = await pixel(page, CHAMP, 0, rx + 9, ry)
        j.cas(`(C)${tag} réticule Ø 20 : centre = la couleur, bord blanc à r 9`, 'courante · blanc', { centre, bord },
          ecart(centre.slice(0, 3), hsvToRgb(h0, s0, v0)) <= 6 && Math.min(...bord.slice(0, 3)) >= 230)
        j.cas(`CONTRE-PREUVE${tag} — centre du réticule lu « blanc »`, 'blanc', centre, Math.min(...centre.slice(0, 3)) >= 230, { contrePreuve: true })
        // Pistes
        const p = []
        for (let k = 0; k < 3; k++) p.push(await toile(page, PISTES_C, k))
        j.cas(`(C)${tag} trois pistes 336 × 28 au pas de 28, à 8 du champ, bitmap × dpr`, '336×28 · pas 28 · 8',
          p.map((x) => x && [x.w, x.h, Math.round(x.y), x.bw]), p.every((x) => x && proche(x.w, 336) && proche(x.h, 28) && x.bw === 336 * dpr) &&
          proche(p[1].y - p[0].y, 28) && proche(p[2].y - p[1].y, 28) && proche(p[0].y - (c.y + m + 260), 8, 1))
        const valT = [h0 / 360, s0, v0]
        const pisteRef = [(t) => hsvToRgb(t * 360, 1, 1), (t) => hsvToRgb(h0, t, v0), (t) => hsvToRgb(h0, s0, t)]
        const lus = []
        for (let k = 0; k < 3; k++) {
          const t = valT[k]
          const bx = xPiste(336, t)
          const centreB = await pixel(page, PISTES_C, k, bx, 14)
          const anneau = await pixel(page, PISTES_C, k, bx + 7, 14)
          const fil = await pixel(page, PISTES_C, k, t > 0.5 ? 40 : 300, 14)
          const tFil = tPiste(336, t > 0.5 ? 40 : 300)
          lus.push({ k, centre: ecart(centreB.slice(0, 3), pisteRef[k](t)), anneau: Math.min(...anneau.slice(0, 3)), fil: ecart(fil.slice(0, 3), pisteRef[k](tFil)), filHaut: (await pixel(page, PISTES_C, k, t > 0.5 ? 40 : 300, 10))[3] })
        }
        j.cas(`(C)${tag} pistes : bouton Ø 16 rempli de sa couleur, bord blanc, fil de 4 au dégradé du canal (teinte en arc-en-ciel pur)`, 'centre ≤ 6 · anneau blanc · fil ≤ 6 · rien au-dessus du fil',
          lus, lus.every((l) => l.centre <= 6 && l.anneau >= 230 && l.fil <= 6 && l.filHaut < 30))
        // CONTRE-PREUVE : le bouton cherché à t × 336 (course non rentrée) — sur la piste S où t est petit.
        const anneauFaux = await pixel(page, PISTES_C, 1, valT[1] * 336 + 7, 14)
        j.cas(`CONTRE-PREUVE${tag} — bouton cherché à t × 336, anneau lu « blanc »`, 'blanc', anneauFaux, Math.min(...anneauFaux.slice(0, 3)) >= 230, { contrePreuve: true })
        const visibles = await page.evaluate(() => [...document.querySelectorAll('#selecteur-couleur .cc-classique *')].filter((e) => e.getClientRects().length > 0 && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).length)
        j.cas(`(C)${tag} aucun libellé visible ; étiquettes « Teinte 20° » en infobulle et aria-label`, `0 · Teinte ${Math.round(h0)}°`,
          { visibles, aria: p.map((x) => x.aria) }, visibles === 0 && p[0].aria === `Teinte ${Math.round(h0)}°` && p[1].aria === `Saturation ${Math.round(s0 * 100)} %` && p[2].aria === `Luminosité ${Math.round(v0 * 100)} %`)
        j.cas(`(C)${tag} pistes : aria-valuemin/max/now dans l’unité de l’étiquette (0-360, 0-100, 0-100)`, `${Math.round(h0)}/360 · ${Math.round(s0 * 100)}/100 · ${Math.round(v0 * 100)}/100`,
          p.map((x) => [x.min, x.now, x.max]), p.every((x) => x.min === '0') && p[0].max === '360' && p[1].max === '100' && p[2].max === '100' &&
            p[0].now === String(Math.round(h0)) && p[1].now === String(Math.round(s0 * 100)) && p[2].now === String(Math.round(v0 * 100)))
        if (dpr === 1) await capture(page, 'classique')
        if (dpr === 2) return
        // Picking au bit : champ (trois points), puis chaque piste.
        let [hh, ss, vv] = [h0, s0, v0]
        const fautes = []
        for (const [fx, fy] of [[0.2, 0.25], [0.77, 0.61], [0.5, 0.95]]) {
          const [X, Y] = await cliquer(page, c.x + m + fx * 336, c.y + m + fy * 260)
          ss = clamp01((X - c.x - m) / 336)
          vv = clamp01(1 - (Y - c.y - m) / 260)
          const e = hsvHex(hh, ss, vv), l = await couleurActive(page)
          if (e !== l) fautes.push({ champ: [fx, fy], e, l })
        }
        // CONTRE-PREUVE : l'oracle du champ d'AVANT (toile pleine 336 × 150) sur le dernier clic.
        const [Xa, Ya] = [Math.round(c.x + m + 0.5 * 336), Math.round(c.y + m + 0.95 * 260)]
        const avant = hsvHex(hh, clamp01((Xa - c.x) / 336), clamp01(1 - (Ya - c.y) / 150))
        j.cas('CONTRE-PREUVE — l’oracle du champ d’avant (336 × 150 sans marge)', 'égal', { avant, lu: await couleurActive(page) }, avant === (await couleurActive(page)), { contrePreuve: true })
        for (const [k, t] of [[0, 0.33], [1, 0.72], [2, 0.41], [0, 0.98]]) {
          const pk = await toile(page, PISTES_C, k)
          const [X] = await cliquer(page, pk.x + xPiste(336, t), pk.y + 14)
          const tt = tPiste(336, X - pk.x)
          if (k === 0) hh = tt * 360
          else if (k === 1) ss = tt
          else vv = tt
          const e = hsvHex(hh, ss, vv), l = await couleurActive(page)
          if (e !== l) fautes.push({ piste: k, t, e, l })
        }
        j.cas('(C) picking AU BIT : champ (3 points) et pistes T/S/L (4 clics)', '7/7', fautes.length ? fautes : '7/7', fautes.length === 0)
        const pq = await couleurActive(page)
        const trait = await tracer(page, cdp, 300, 560, 760, 600)
        j.cas('(C) le trait posé ensuite porte la couleur piquée (document)', pq, trait, trait === pq)
      })

      if (dpr === 1) await section(j, '(K)', async () => {
        await panneau(page, true)
        await onglet(page, 1)
        await page.evaluate(() => {
          window.__fleches = 0
          window.addEventListener('keydown', (e) => { if (/^(Arrow|Page|Home|End)/.test(e.key)) window.__fleches++ })
        })
        // Champ : ← = saturation −1 %, Maj+↑ = luminosité +10 %.
        const auChamp = await tabJusqua(page, CHAMP)
        let [h1, s1, v1] = hexToHsv(await couleurActive(page))
        await page.keyboard.press('ArrowLeft'); await frame(page, 1)
        const k1 = await couleurActive(page)
        await page.keyboard.press('Shift+ArrowUp'); await frame(page, 1)
        const k2 = await couleurActive(page)
        const e1 = hsvHex(h1, clamp01(s1 - 0.01), v1), e2 = hsvHex(h1, clamp01(s1 - 0.01), clamp01(v1 + 0.1))
        // Piste de teinte : Tab suivant, → +1°, Début = 0°.
        await page.keyboard.press('Tab')
        const auPiste = await page.evaluate((s) => document.activeElement === document.querySelector(s), PISTES_C)
        // Le modèle garde ses flottants (pas de nouvel hexadécimal) : l'oracle aussi.
        s1 = clamp01(s1 - 0.01)
        v1 = clamp01(v1 + 0.1)
        await page.keyboard.press('ArrowRight'); await frame(page, 1)
        const k3 = await couleurActive(page)
        await page.keyboard.press('Home'); await frame(page, 1)
        const k4 = await couleurActive(page)
        const fen = await page.evaluate(() => window.__fleches)
        j.cas('(K) Tab réel : champ (← S −1 %, ⇧↑ L +10 %), puis piste de teinte (→ +1°, Début = 0°) ; rien à la fenêtre', `${e1} · ${e2} · ${hsvHex((h1 + 1) % 360, s1, v1)} · ${hsvHex(0, s1, v1)} · 0`,
          { auChamp, auPiste, k1, k2, k3, k4, fen }, auChamp && auPiste && k1 === e1 && k2 === e2 && k3 === hsvHex(h1 + 1, s1, v1) && k4 === hsvHex(0, s1, v1) && fen === 0)
        // Une piste CLIQUÉE à la souris ne prend pas les flèches.
        const pk = await toile(page, PISTES_C, 1)
        await cliquer(page, pk.x + xPiste(336, 0.6), pk.y + 14)
        const avant = await couleurActive(page)
        await page.keyboard.press('ArrowRight'); await frame(page, 1)
        j.cas('(K) piste cliquée à la souris : → ne change pas la couleur', avant, await couleurActive(page), (await couleurActive(page)) === avant)
        // Le CHAMP cliqué à la souris, puis → et Page↑ : rien ne change.
        const ch = await toile(page, CHAMP)
        await cliquer(page, ch.x + 10 + 0.4 * 336, ch.y + 10 + 0.4 * 260)
        const avantC = await couleurActive(page)
        await page.keyboard.press('ArrowRight'); await page.keyboard.press('PageUp'); await frame(page, 1)
        j.cas('(K) champ cliqué à la souris : → et Page↑ ne changent pas la couleur', avantC, await couleurActive(page), (await couleurActive(page)) === avantC)
        // CONTRE-PREUVE : la même piste atteinte au Tab la prend.
        await tabJusqua(page, PISTES_C, 1)
        const av2 = await couleurActive(page)
        await page.keyboard.press('ArrowRight'); await frame(page, 1)
        j.cas('CONTRE-PREUVE — piste atteinte au Tab, lue « ne prend pas les flèches »', av2, await couleurActive(page), (await couleurActive(page)) === av2, { contrePreuve: true })
        await page.evaluate(() => document.activeElement?.blur())
      })

      /* ───────── (H) Harmonie ───────── */
      await section(j, `(H)${tag}`, async () => {
        // Rouvrir REPREND le modèle sur l'hexadécimal courant (`seedFrom`) : les
        // oracles qui partent de lui sont alors justes au bit.
        await panneau(page, false)
        await panneau(page, true)
        await onglet(page, 2)
        const st = await page.evaluate(() => {
          const v = document.querySelector('#selecteur-couleur .cc-roue .cc-harmonie-mode .ui-menu')
          const vue = v?.closest('.cc-roue')
          const s = v === null ? null : getComputedStyle(v)
          return v === null ? null : { texte: v.textContent.replace(/\s+/g, ' ').trim(), taille: parseFloat(s.fontSize), graisse: s.fontWeight, puces: vue.querySelectorAll('.cc-modes').length, aide: [...vue.querySelectorAll('.cc-aide')].filter((e) => e.getClientRects().length > 0).length }
        })
        j.cas(`(H)${tag} le mode en sous-titre « Complémentaire ⌄ » 13/400, plus de puces ni de ligne d’aide`, 'Complémentaire ⌄ · 13 · 400 · 0 · 0', st,
          st !== null && /^Complémentaire\s*⌄$/.test(st.texte) && proche(st.taille, 13) && st.graisse === '400' && st.puces === 0 && st.aide === 0)
        const r = await toile(page, ROUE)
        if (r === null) throw new Error('roue `canvas.cc-roue-harmonie` absente')
        j.cas(`(H)${tag} toile de la roue 332 (roue de rayon 146 + marge), bitmap × dpr`, `332 · ${332 * dpr}`, r, proche(r.w, 332) && r.bw === 332 * dpr)
        const [h0, s0, v0] = hexToHsv(await couleurActive(page))
        const c = 166
        // La roue montre hsv(h, r/146, 1) × v, aux centres des secteurs (2°), loin des réticules.
        const eR = []
        for (const [hD, rr] of [[(h0 + 90) % 360, 60], [(h0 + 200) % 360, 120], [(h0 + 300) % 360, 30], [(h0 + 130) % 360, 140]]) {
          const hq = Math.round(hD / 2) * 2
          const a = angleDeTeinte(hq)
          const px = await pixel(page, ROUE, 0, c + Math.cos(a) * rr, c + Math.sin(a) * rr)
          eR.push(ecart(px.slice(0, 3), hsvToRgb(hq, rr / 146, v0)))
        }
        j.cas(`(H)${tag} la roue montre hsv(h, r / 146, v) à ±6 (quatre points)`, '≤ 6', eR, eR.every((e) => e <= 6))
        const a0 = angleDeTeinte(h0)
        const px0 = c + Math.cos(a0) * s0 * 146, py0 = c + Math.sin(a0) * s0 * 146
        const prim = await pixel(page, ROUE, 0, px0, py0)
        const primBord = await pixel(page, ROUE, 0, px0, py0 - 15.5)
        const h2 = (h0 + 180) % 360, a2 = angleDeTeinte(h2)
        const sx = c + Math.cos(a2) * s0 * 146, sy = c + Math.sin(a2) * s0 * 146
        const sec = await pixel(page, ROUE, 0, sx, sy)
        const secBord = await pixel(page, ROUE, 0, sx, sy - 8)
        j.cas(`(H)${tag} réticules : primaire Ø 34 (centre courant, bord blanc 3), secondaire Ø 18 (centre hsv(h + 180°), bord blanc 2)`, 'courante · blanc · secondaire · blanc',
          { prim, primBord, sec, secBord }, ecart(prim.slice(0, 3), hsvToRgb(h0, s0, v0)) <= 6 && Math.min(...primBord.slice(0, 3)) >= 230 &&
          ecart(sec.slice(0, 3), hsvToRgb(h2, s0, v0)) <= 6 && Math.min(...secBord.slice(0, 3)) >= 230)
        if (dpr === 1) await capture(page, 'harmonie')
        if (dpr === 2) return
        // Le menu du mode : Triade, persistant ; Échap ne ferme que lui.
        const lireMode = () => page.evaluate(() => JSON.parse(localStorage.getItem('encre-couleur-ui-v1') ?? '{}').harmonie ?? null)
        const avantMode = await lireMode()
        await page.click('#selecteur-couleur .cc-harmonie-mode .ui-menu')
        await frame(page, 2)
        const menu = await page.evaluate(() => { const l = document.getElementById('ui-menu-liste'); return l === null || l.hidden ? null : [...l.querySelectorAll('[role="option"]')].map((o) => [o.textContent.trim(), o.getAttribute('aria-selected')]) })
        await page.keyboard.press('Escape'); await frame(page, 2)
        const apresEchap = { liste: await page.evaluate(() => document.getElementById('ui-menu-liste')?.hidden !== false), panneau: await estOuvert(page) }
        await page.click('#selecteur-couleur .cc-harmonie-mode .ui-menu')
        await frame(page, 2)
        await page.locator('#ui-menu-liste [role="option"]', { hasText: /^✓?Triade$/ }).click()
        await frame(page, 2)
        const mode = await lireMode()
        const sousTitre = await page.evaluate(() => document.querySelector('#selecteur-couleur .cc-harmonie-mode .ui-menu')?.textContent.replace(/\s+/g, ' ').trim())
        // deux secondaires à ±120°
        const [hT, sT, vT] = hexToHsv(await couleurActive(page))
        const sec120 = []
        for (const d of [120, -120]) {
          const hh = (((hT + d) % 360) + 360) % 360, aa = angleDeTeinte(hh)
          sec120.push(ecart((await pixel(page, ROUE, 0, c + Math.cos(aa) * sT * 146, c + Math.sin(aa) * sT * 146)).slice(0, 3), hsvToRgb(hh, sT, vT)))
        }
        j.cas('(H) menu du mode : 5 lignes cochées sur l’actif, Échap ne ferme que lui, Triade choisie, persistée, deux secondaires à ±120°',
          'Complémentaire ✓ · fermé, panneau ouvert · Triade · triade · ≤ 6', { menu, apresEchap, mode, sousTitre, sec120 },
          menu?.length === 5 && menu[0][1] === 'true' && apresEchap.liste && apresEchap.panneau && mode === 'triade' && /^Triade/.test(sousTitre ?? '') && sec120.every((e) => e <= 6))
        j.cas('CONTRE-PREUVE — le mode relu AVANT le choix, lu « triade »', 'triade', avantMode, avantMode === 'triade', { contrePreuve: true })
        // Picking au bit : la roue, un secondaire, la luminosité.
        const fautes = []
        let [hh, ss, vv] = [hT, sT, vT]
        const ang = angleDeTeinte((hT + 60) % 360)
        const [X, Y] = await cliquer(page, r.x + c + Math.cos(ang) * 100, r.y + c + Math.sin(ang) * 100)
        hh = teinteDAngle(Math.atan2(Y - r.y - c, X - r.x - c))
        ss = clamp01(Math.hypot(X - r.x - c, Y - r.y - c) / 146)
        if (hsvHex(hh, ss, vv) !== (await couleurActive(page))) fautes.push({ roue: true, e: hsvHex(hh, ss, vv), l: await couleurActive(page) })
        const hs = (hh + 120) % 360, as = angleDeTeinte(hs)
        await cliquer(page, r.x + c + Math.cos(as) * ss * 146, r.y + c + Math.sin(as) * ss * 146)
        hh = hs
        if (hsvHex(hh, ss, vv) !== (await couleurActive(page))) fautes.push({ secondaire: true, e: hsvHex(hh, ss, vv), l: await couleurActive(page) })
        const pl = await toile(page, PISTE_H)
        const [Xl] = await cliquer(page, pl.x + xPiste(336, 0.37), pl.y + 14)
        vv = tPiste(336, Xl - pl.x)
        if (hsvHex(hh, ss, vv) !== (await couleurActive(page))) fautes.push({ luminosite: true, e: hsvHex(hh, ss, vv), l: await couleurActive(page) })
        j.cas('(H) picking AU BIT : la roue, un SECONDAIRE (il devient la couleur), la piste de luminosité', '3/3', fautes.length ? fautes : '3/3', fautes.length === 0)
        const pq = await couleurActive(page)
        const trait = await tracer(page, cdp, 300, 620, 760, 650)
        j.cas('(H) le trait posé ensuite porte la couleur piquée (document)', pq, trait, trait === pq)
        // Clavier de la roue : → teinte +1°, ↓ saturation −1 %.
        await panneau(page, true)
        await onglet(page, 2)
        const auRoue = await tabJusqua(page, ROUE)
        const [hk, sk, vk] = hexToHsv(await couleurActive(page))
        await page.keyboard.press('ArrowRight'); await frame(page, 1)
        await page.keyboard.press('ArrowDown'); await frame(page, 1)
        const ek = hsvHex((hk + 1) % 360, clamp01(sk - 0.01), vk)
        j.cas('(H) clavier de la roue (Tab réel) : → teinte +1°, ↓ saturation −1 %', ek, { auRoue, lu: await couleurActive(page) }, auRoue && (await couleurActive(page)) === ek)
        // La ROUE cliquée à la souris, puis → : rien ne change.
        await cliquer(page, r.x + c + 40, r.y + c - 30)
        const avantR = await couleurActive(page)
        await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await frame(page, 1)
        j.cas('(H) roue cliquée à la souris : → et ↓ ne changent pas la couleur', avantR, await couleurActive(page), (await couleurActive(page)) === avantR)
        // Un posé HORS de la roue — coin de la toile, puis marge à r 160 — ne pilote rien.
        const avantH = await couleurActive(page)
        await cliquer(page, r.x + 3, r.y + 3)
        const coin = await couleurActive(page)
        const aM = angleDeTeinte((hk + 150) % 360)
        await cliquer(page, r.x + c + Math.cos(aM) * 160, r.y + c + Math.sin(aM) * 160)
        const marge = await couleurActive(page)
        j.cas('(H) posé HORS de la roue (coin, puis marge à r 160) : la couleur ne change pas', avantH, { coin, marge }, coin === avantH && marge === avantH)
        // CONTRE-PREUVE : un posé DANS la borne (r 149) change la couleur.
        await cliquer(page, r.x + c + Math.cos(aM) * 149, r.y + c + Math.sin(aM) * 149)
        const dedans = await couleurActive(page)
        j.cas('CONTRE-PREUVE — posé à r 149 (dans la borne) lu « rien ne change »', avantH, dedans, dedans === avantH, { contrePreuve: true })
        await page.evaluate(() => document.activeElement?.blur())
      })

      /* ───────── (V) Valeur ───────── */
      await section(j, `(V)${tag}`, async () => {
        await panneau(page, false)
        await panneau(page, true)
        await onglet(page, 3)
        const g = await page.evaluate(() => {
          const v = document.querySelector('#selecteur-couleur .cc-valeur')
          const cartes = [...v.querySelectorAll(':scope > .cc-carte')]
          const cs = (e) => getComputedStyle(e)
          return {
            cartes: cartes.map((c) => { const r = c.getBoundingClientRect(); return { y: r.top, b: r.bottom, rayon: cs(c).borderTopLeftRadius, pad: [cs(c).paddingTop, cs(c).paddingLeft], fond: cs(c).backgroundColor } }),
            rangees: [...v.querySelectorAll('.cc-rangee')].map((r) => {
              const l = r.querySelector('.cc-lettre'), n = r.querySelector('input.cc-num'), cv = r.querySelector('canvas')
              const rr = r.getBoundingClientRect(), lr = l?.getBoundingClientRect(), nr = n?.getBoundingClientRect(), cr = cv?.getBoundingClientRect()
              return { h: rr.height, lettre: l?.textContent, lw: lr?.width, lt: l ? [parseFloat(cs(l).fontSize), cs(l).fontWeight] : null, valeur: n?.value, vw: nr?.width, vt: n ? [parseFloat(cs(n).fontSize), cs(n).fontVariantNumeric, cs(n).borderTopColor] : null, droite: nr ? rr.right - nr.right : null, piste: cr ? [cr.width, cr.height] : null }
            }),
            titres: [...v.querySelectorAll('.cc-aide')].filter((e) => e.getClientRects().length > 0).map((e) => e.textContent),
            hexa: (() => { const c = v.querySelector('.cc-carte-hexa'); const i = c?.querySelector('input'); const r = i?.getBoundingClientRect(); return c ? { libelle: c.querySelector('.cc-carte-libelle')?.textContent, w: r.width, h: r.height, rayon: cs(i).borderTopLeftRadius, police: cs(i).fontFamily, taille: parseFloat(cs(i).fontSize) } : null })(),
          }
        })
        const cs = g.cartes
        j.cas(`(V)${tag} trois cartes : fond voile, rayon 10, rembourrage 8 × 12, écart 8 ; plus de titres de section`, '3 · 10px · 8px 12px · 8 · 0 titre',
          { cs, titres: g.titres }, cs.length === 3 && cs.every((c) => c.rayon === '10px' && c.pad[0] === '8px' && c.pad[1] === '12px' && !/,\s*0\)$/.test(c.fond)) &&
          proche(cs[1].y - cs[0].b, 8) && proche(cs[2].y - cs[1].b, 8) && g.titres.length === 0)
        const [h0, s0, v0] = hexToHsv(await couleurActive(page))
        const [r0, g0, b0] = hexRgb(await couleurActive(page))
        const attendus = [`${Math.round(h0)}°`, `${Math.round(s0 * 100)} %`, `${Math.round(v0 * 100)} %`, String(r0), String(g0), String(b0)]
        const rg = g.rangees
        j.cas(`(V)${tag} six rangées de 40 : lettre T S L R V B 12/600 en colonne 16, valeur 13 tabulaire en colonne 48 au bord droit, sans bord au repos`,
          `TSLRVB · ${attendus.join(' ')}`, rg.map((r) => [r.lettre, r.valeur, r.h, r.vw, r.lw]),
          rg.length === 6 && rg.map((r) => r.lettre).join('') === 'TSLRVB' && rg.every((r, i) => proche(r.h, 40) && proche(r.lw, 16) && r.lt[0] === 12 && r.lt[1] === '600' &&
            proche(r.vw, 48) && r.vt[0] === 13 && /tabular-nums/.test(r.vt[1]) && /,\s*0\)$|transparent/.test(r.vt[2]) && proche(r.droite, 0, 1) && r.valeur === attendus[i]))
        j.cas(`(V)${tag} carte Hexadécimal : libellé 13, champ pilule 96 × 28, mono 13`, 'Hexadécimal · 96×28 · pilule · mono', g.hexa,
          g.hexa?.libelle === 'Hexadécimal' && proche(g.hexa.w, 96, 1) && proche(g.hexa.h, 28, 1) && parseFloat(g.hexa.rayon) >= g.hexa.h / 2 && /mono/i.test(g.hexa.police) && g.hexa.taille === 13)
        if (dpr === 1) await capture(page, 'valeur')
        if (dpr === 2) return
        // La valeur est un champ : Entrée applique, Échap renonce, 999 refusé.
        const champT = page.locator('#selecteur-couleur .cc-valeur input.cc-num').nth(0)
        await champT.click({ clickCount: 3 })
        await page.keyboard.type('200')
        await page.keyboard.press('Enter')
        await frame(page, 2)
        const apresEntree = await couleurActive(page)
        await page.evaluate(() => document.activeElement?.blur())
        const champS = page.locator('#selecteur-couleur .cc-valeur input.cc-num').nth(1)
        await champS.click({ clickCount: 3 })
        await page.keyboard.type('5')
        await page.keyboard.press('Escape')
        await frame(page, 2)
        const apresEchap = await couleurActive(page)
        await page.evaluate(() => document.activeElement?.blur())
        await champS.click({ clickCount: 3 })
        await page.keyboard.type('999')
        await page.keyboard.press('Enter')
        await frame(page, 2)
        const apres999 = { couleur: await couleurActive(page), champ: await champS.inputValue(), toast: await page.evaluate(() => document.getElementById('toast')?.textContent ?? '') }
        await page.evaluate(() => document.activeElement?.blur())
        const e200 = hsvHex(200, s0, v0)
        j.cas('(V) valeur cliquée : « 200 » + Entrée applique la teinte, « 5 » + Échap renonce, « 999 » refusé à voix haute et restauré', `${e200} · ${e200} · ${e200} · ${Math.round(s0 * 100)} %`,
          { apresEntree, apresEchap, apres999 }, apresEntree === e200 && apresEchap === e200 && apres999.couleur === e200 && apres999.champ === `${Math.round(s0 * 100)} %` && /refusé/.test(apres999.toast))
        // CONTRE-PREUVE : « 999 » lu ACCEPTÉ — le champ le garderait et aucun refus ne serait dit.
        j.cas('CONTRE-PREUVE — « 999 » lu accepté (le champ le garde, sans refus)', '999 · pas de refus', apres999, apres999.champ === '999' || !/refusé/.test(apres999.toast), { contrePreuve: true })
        // Picking au bit d'une piste RVB (Vert).
        const pv = await toile(page, PISTES_V, 4)
        const [X] = await cliquer(page, pv.x + xPiste(pv.w, 0.66), pv.y + 14)
        const t = tPiste(pv.w, X - pv.x)
        const rgb = hexRgb(e200)
        rgb[1] = Math.round(t * 255)
        const eV = rgbToHex(...rgb)
        j.cas('(V) piste Vert : picking AU BIT (le canal remplacé, le reste gardé)', eV, await couleurActive(page), (await couleurActive(page)) === eV)
        const pq = await couleurActive(page)
        const trait = await tracer(page, cdp, 300, 680, 760, 700)
        j.cas('(V) le trait posé ensuite porte la couleur réglée (document)', pq, trait, trait === pq)
      })

      j.cas(`aucune erreur de page${tag}`, 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── (X) texte à 160 % et (N) 600 × 760 : rien ne déborde ───────── */
  for (const [nom, w, h, echelle] of [['(X) texte à 160 %', W, H, 1.6], ['(N) 600 × 760', 600, 760, null]]) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w, h, query: '?seed=1' })
    try {
      await section(j, nom, async () => {
        if (echelle !== null) {
          await page.click('#btn-actions')
          await page.click('#hub-tab-prefs')
          await reglerCurseurPreference(page, 'pref-echelle', echelle)
          await page.keyboard.press('Escape')
          await frame(page, 2)
        }
        await panneau(page, true)
        const res = []
        for (const i of [1, 2, 3]) {
          await onglet(page, i)
          res.push(await page.evaluate(() => {
            const host = document.getElementById('palette')
            const hr = host.getBoundingClientRect()
            const corps = host.querySelector('.cc-corps')
            const cr = corps.getBoundingClientRect()
            const vue = corps.querySelector(':scope > .cc-vue > :not([style*="display: none"])')
            const els = [...corps.querySelectorAll('*')].filter((e) => e.getClientRects().length > 0)
            const dehors = els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > cr.right + 0.75 || r.left < cr.left - 0.75) })
            // Atteignable : le bas de la vue se lit dans le corps une fois défilé au bout.
            corps.scrollTop = corps.scrollHeight
            const vb = vue?.getBoundingClientRect().bottom ?? 0
            const atteint = vb <= corps.getBoundingClientRect().bottom + 1
            corps.scrollTop = 0
            const valeurs = [...corps.querySelectorAll('input.cc-num, .cc-carte-hexa input')].filter((e) => e.getClientRects().length > 0).map((e) => e.scrollWidth <= e.clientWidth + 1)
            // Le BOUTON des pistes reste ROND : le bitmap suit la largeur rendue
            // (sans étirement), et l'anneau blanc se lit à r 7 aux quatre points.
            const ronds = [...corps.querySelectorAll('canvas.cc-piste')].filter((e) => e.getClientRects().length > 0).map((cv) => {
              const rr = cv.getBoundingClientRect()
              const q = cv.width / rr.width
              // Position approchée par aria-valuenow (arrondi) ; la forme se lit
              // sur les ÉTENDUES de blanc autour : hauteur (colonnes du centre)
              // contre largeur (lignes 9-11, au-dessus du fil).
              const t = Number(cv.getAttribute('aria-valuenow')) / Number(cv.getAttribute('aria-valuemax'))
              const bx = 8 + t * (rr.width - 16)
              const ctx = cv.getContext('2d')
              const blanc = (x, y) => { const d = ctx.getImageData(Math.floor(x * q), Math.floor(y * q), 1, 1).data; return d[3] > 200 && Math.min(d[0], d[1], d[2]) >= 230 }
              let haut = 99, bas = -1, gauche = 999, droite = -1
              for (let x = bx - 2; x <= bx + 2; x += 0.5) for (let y = 0; y < 28; y += 0.5) if (blanc(x, y)) { haut = Math.min(haut, y); bas = Math.max(bas, y) }
              for (let y = 9; y <= 11; y += 0.5) for (let x = bx - 14; x <= bx + 14; x += 0.5) if (blanc(x, y)) { gauche = Math.min(gauche, x); droite = Math.max(droite, x) }
              const etire = Math.abs(cv.width - Math.round(rr.width * devicePixelRatio)) > 1
              const h = bas - haut, l = droite - gauche
              return { etire, h, l, rond: h >= 13 && h <= 17 && l >= 11 && l <= 17 }
            })
            return { onglet: document.querySelector('#selecteur-couleur .cc-onglets button.actif')?.textContent.trim(), dehors: dehors.slice(0, 3).map((e) => e.className || e.tagName), defile: corps.scrollWidth - corps.clientWidth, dansFenetre: hr.bottom <= innerHeight && hr.right <= innerWidth && hr.left >= 0, atteint, valeursEntieres: valeurs.every(Boolean), boutonsRonds: ronds.every((x) => !x.etire && x.rond), ronds: ronds.length, formes: ronds.map((x) => [x.h, x.l, x.etire]) }
          }))
          if (echelle !== null) await capture(page, `texte160-${i}`)
          else await capture(page, `etroit-${i}`)
        }
        j.cas(`${nom} : Classique, Harmonie, Valeur — rien hors du corps, pas de défilement horizontal, panneau dans la fenêtre, bas de la vue atteignable, valeurs entières, boutons de piste RONDS`,
          'tout vrai', res, res.every((r) => r.dehors.length === 0 && r.defile <= 0 && r.dansFenetre && r.atteint && r.valeursEntieres && r.boutonsRonds && r.ronds > 0))
      })
      j.cas(`${nom} · aucune erreur de page`, 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── COÛT A/B ───────── */
  if (TEMOIN === null) {
    j.note('coût A/B non joué : ENCRE_TEMOIN absent')
  } else {
    const espion = () => {
      window.__cout = { degrades: 0, msMove: 0 }
      const P = CanvasRenderingContext2D.prototype
      for (const m of ['createLinearGradient', 'createRadialGradient', 'createConicGradient']) {
        const f = P[m]
        if (typeof f !== 'function') continue
        P[m] = function (...a) { window.__cout.degrades++; return f.apply(this, a) }
      }
      const ajouter = EventTarget.prototype.addEventListener
      const env = new WeakMap()
      EventTarget.prototype.addEventListener = function (type, f, o) {
        if (type !== 'pointermove' || typeof f !== 'function') return ajouter.call(this, type, f, o)
        let g = env.get(f)
        if (g === undefined) {
          g = function (...a) { const t = performance.now(); try { return f.apply(this, a) } finally { window.__cout.msMove += performance.now() - t } }
          env.set(f, g)
        }
        return ajouter.call(this, type, g, o)
      }
      const retirer = EventTarget.prototype.removeEventListener
      EventTarget.prototype.removeEventListener = function (type, f, o) { return retirer.call(this, type, (type === 'pointermove' && env.get(f)) || f, o) }
    }
    const res = { base: { classique: [], lum: [] }, patch: { classique: [], lum: [] } }
    for (let t = 0; t < TOURS; t++) {
      for (const [nom, url] of t % 2 === 0 ? [['base', TEMOIN], ['patch', BASE]] : [['patch', BASE], ['base', TEMOIN]]) {
        const { page, cdp, fermer } = await ouvrir({ base: url, w: W, h: H, query: '?seed=1', init: espion })
        try {
          await panneau(page, true)
          await onglet(page, 1)
          const sv = await page.evaluate(() => { const c = document.querySelector('#selecteur-couleur .cc-classique canvas'); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })
          const pts = []
          for (let i = 0; i <= 40; i++) pts.push([sv.x + sv.w * (0.15 + 0.7 * i / 40), sv.y + sv.h * (0.3 + 0.3 * Math.sin(i / 6)), 0.5])
          await page.evaluate(() => { window.__cout.degrades = 0; window.__cout.msMove = 0 })
          await geste(cdp, pts, { type: 'mouse' })
          let k = await page.evaluate(() => window.__cout)
          res[nom].classique.push([k.degrades / 40, Number((k.msMove / 40).toFixed(3))])
          await onglet(page, 2)
          // La luminosité d'Harmonie : la DERNIÈRE toile de la vue (piste ou curseur).
          const pl = await page.evaluate(() => { const cs = [...document.querySelectorAll('#selecteur-couleur .cc-roue canvas')].filter((c) => c.getClientRects().length > 0); const c = cs[cs.length - 1]; const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })
          const ptl = []
          for (let i = 0; i <= 40; i++) ptl.push([pl.x + pl.w * (0.1 + 0.8 * i / 40), pl.y + pl.h / 2, 0.5])
          await page.evaluate(() => { window.__cout.degrades = 0; window.__cout.msMove = 0 })
          await geste(cdp, ptl, { type: 'mouse' })
          k = await page.evaluate(() => window.__cout)
          res[nom].lum.push([k.degrades / 40, Number((k.msMove / 40).toFixed(3))])
        } finally {
          await fermer()
        }
      }
    }
    const med = (a, i) => { const s = a.map((x) => x[i]).sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
    j.note(`glisser de 40 pas dans le champ Classique, ${TOURS} tours alternés : base ${med(res.base.classique, 0)} dégradés/pas, ${med(res.base.classique, 1)} ms/pas · patch ${med(res.patch.classique, 0)} dégradés/pas, ${med(res.patch.classique, 1)} ms/pas (séries base ${JSON.stringify(res.base.classique)} · patch ${JSON.stringify(res.patch.classique)})`)
    j.note(`glisser de 40 pas sur la luminosité d’Harmonie : base ${med(res.base.lum, 0)} dégradés/pas, ${med(res.base.lum, 1)} ms/pas · patch ${med(res.patch.lum, 0)} dégradés/pas, ${med(res.patch.lum, 1)} ms/pas (séries base ${JSON.stringify(res.base.lum)} · patch ${JSON.stringify(res.patch.lum)})`)
    // 41 dessins pour 40 pas (le posé en est un) : au plus 3 dégradés par DESSIN
    // au Classique (les trois pistes), 1 à Harmonie (sa piste).
    j.cas('COÛT — champ Classique : au plus 3 dégradés par dessin (les trois pistes), plus aucune bande', '≤ 3 × 41 / 40', res.patch.classique.map((x) => x[0]), res.patch.classique.every((x) => x[0] <= (3 * 41) / 40 + 1e-9))
    j.cas('COÛT — luminosité d’Harmonie : la roue n’est plus recuite (≤ 1 dégradé par dessin, la piste)', '≤ 41 / 40', res.patch.lum.map((x) => x[0]), res.patch.lum.every((x) => x[0] <= 41 / 40 + 1e-9))
    j.cas('COÛT — prémisse : la base recuit (> 50 dégradés par pas aux deux gestes)', '> 50', { classique: res.base.classique.map((x) => x[0]), lum: res.base.lum.map((x) => x[0]) },
      res.base.classique.every((x) => x[0] > 50) && res.base.lum.every((x) => x[0] > 50))
  }
})
