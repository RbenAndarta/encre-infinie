/**
 * BANC DES COULEURS À 360 (bloc 7, Couleurs T3) — le panneau Couleurs passe à
 * l'échelle de Procreate (`docs/ui-procreate/2-calques-couleurs.md` § B1, B2,
 * B3, B7) : 360 de large, poignée qui détache, titre + P/S, onglets à glyphes en
 * pied, Disque Ø 296 (anneau 40, jeu 8, disque intérieur Ø 200, réticules
 * pleins), Historique et palette du pied en grilles JOINTIVES.
 *
 * Par les vrais contrôles (CDP), Chrome headless, lu AU RENDU (rects, styles
 * calculés, PIXELS du disque) et au DOCUMENT (la couleur du trait posé ensuite,
 * `__encre.strokes` ; les palettes rangées, `localStorage`) :
 *  (E) EN-TÊTE — 360 de large (contenu 336, rembourrage 12) ; poignée 36 × 5 à
 *      6 px du haut, zone 60 × 16 ; « Couleurs » 22/600 sur une ligne de 40 ;
 *      P et S 40 × 20, écart 6, rayon 5, collés au bord droit ; plus de ⇱, plus
 *      de carré « précédente », plus d'hexadécimal dans l'en-tête ;
 *  (T) ONGLETS — barre de 48 en DERNIER, sous un filet, 5 onglets égaux sur UNE
 *      rangée, glyphe SVG 20 + libellé 11/500, actif `--accent-texte` sans
 *      fond, `role="tablist"` ; ←/→/Début/Fin changent d'onglet et la flèche
 *      n'arrive pas à la fenêtre (pas de nudge derrière) ;
 *  (D) DISQUE — toile 304 (Ø 296 + 2 × 4), centrée, bitmap × dpr ; bords lus
 *      AUX PIXELS (anneau 108-148, jeu 100-108, disque 0-100) ; le disque MONTRE
 *      la couleur qu'il donne (±4) ; réticule d'anneau Ø 36 (centre = teinte
 *      pure, bord blanc de 3) ; réticule intérieur Ø 18 scindé (haut = courante,
 *      bas = dernière de l'Historique, bord blanc) ;
 *  (K) PICKING EXACT — au bord extérieur, au milieu et au bord intérieur de
 *      l'anneau, et aux bords du disque intérieur (rayon 99, quatre côtés) : la
 *      couleur active vaut AU BIT la géométrie (oracle recopié de palette.ts),
 *      puis le trait posé ensuite porte cette couleur (le document) ; clavier
 *      du Disque (flèches ±1 %, ⇧ ±10 %, Page±1°) sans nudge derrière ;
 *  (P) PERMUTATION — clic sur S : P et S s'échangent ; X les rend ;
 *  (H) HISTORIQUE — « Historique » 11/600, « Vider » pilule 22 ; barre 336 × 28
 *      de 10 cases jointives, rayon 6 au bloc, 0 aux cases ; vides VISIBLES
 *      (opacité 1) ; trois traits = trois cases dans l'ordre ; Vider vide ;
 *  (G) GRILLE DU PIED — « Défaut ✓ » + « … » (→ Palettes) ; 10 colonnes
 *      jointives de 33,6 × 28, ≥ 3 rangs, cases vides visibles ; la case égale
 *      à la courante a son contour intérieur accent ; clic sur une case VIDE =
 *      la couleur courante rangée (palette neuve sur « Défaut », fixe) ;
 *      message de palette vide ; touches 1-6 inchangées (palette Défaut) ;
 *      Historique et pied absents de l'onglet Palettes ;
 *  (F) POIGNÉE — un glisser de 8 px ne détache pas, un clic non plus ; 60 px
 *      détachent et le MÊME geste promène la fenêtre ; poignée absente de la
 *      fenêtre ; ✕ rattache ; Entrée sur la poignée focalisée détache ; Échap
 *      pendant le glisser ferme et rien ne se détache ensuite ;
 *  (O) AUTRES ONGLETS — Classique, Harmonie, Valeur, Palettes : rien ne déborde
 *      du contenu de 336 ni du panneau ; picking exact du carré Classique et de
 *      la roue d'Harmonie ; l'hexadécimal de Valeur applique ;
 *  (R) HiDPI — à dpr 2 : bitmap 608 × 608 et mêmes lectures de pixels ;
 *  (X) TEXTE À 160 % (préférence « Taille du texte ») : les libellés suivent
 *      l'échelle (17,6 px) et chacun tient dans sa case, la barre dans les 336 ;
 *  (N) LARGEUR ÉTROITE (600 × 760) : le panneau et ses onglets dans la fenêtre.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : la géométrie d'AVANT
 * (Ø 200, carré de 144) comme oracle du picking ; un centre de réticule lu
 * « blanc » ; une barre d'onglets forcée à enrouler ; une poignée privée de son
 * écouteur ; une case vide privée du sien ; un Historique à cases espacées.
 *
 * ROUGE SUR LA BASE (8dcf52a) : 222 de large, ⇱ et hexadécimal dans l'en-tête,
 * onglets en pilules sur deux rangées, Disque Ø 200, pastilles rondes.
 *
 * COÛT (optionnel) : `ENCRE_TEMOIN=<url de la base>` joue en plus, en tours
 * ALTERNÉS base/patch : un glisser de 40 pas sur l'anneau (dégradés créés par
 * pas, ms par pas), puis un trait (dégradés créés pendant le trait), panneau
 * rattaché puis compagnon détaché ouvert.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296/ npm run banc:couleurs-360
 *   ENCRE_CAPTURES=dossier ENCRE_ETIQUETTE=patch …   captures sombre + clair
 *   ENCRE_TEMOIN=http://127.0.0.1:4295/ ENCRE_TOURS=4 …   coût A/B
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { choisirOutil, contour, detacherCouleurs, obstacle, reglerTaille } from './pilote.mjs'
import { reglerCurseurPreference } from './prefs-pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-couleurs-360')
if (new URL(BASE).port === '7331') throw new Error('banc-couleurs-360 : port protégé')
const TEMOIN = process.env.ENCRE_TEMOIN ?? null
if (TEMOIN !== null) refuserPortProtege(TEMOIN, 'banc-couleurs-360 (témoin)')
const TOURS = Number(process.env.ENCRE_TOURS ?? 4)
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
const ETIQUETTE = process.env.ENCRE_ETIQUETTE ?? 'sous-test'
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })
const W = 1470
const H = 800
const ETROIT = [600, 760]

/* ─────────────────── l'oracle (recopié de src/palette.ts) ─────────────────── */

/** Géométrie du Disque de la tranche : toile 304, centre 152. */
const G = { toile: 304, rExt: 148, rInt: 108, rSv: 100 }
/** Géométrie d'AVANT (Ø 200, carré écrêté de 144) — l'oracle des contre-preuves. */
const G_AVANT = { toile: 200, rExt: 98, rInt: 80, rSv: 72 }

function hsvToRgb(h, s, v) {
  const f = (n) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)]
}
const rgbToHex = (r, g, b) => '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
const hsvHex = (h, s, v) => rgbToHex(...hsvToRgb(h, s, v))
function hexToHsv(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  const n = parseInt(m[1], 16)
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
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
const teinteDAngle = (a) => (((a * 180) / Math.PI + 90) % 360 + 360) % 360
const clamp01 = (t) => Math.min(1, Math.max(0, t))

/* ─────────────────────────── outillage ─────────────────────────── */

const proche = (a, b, tol = 0.6) => typeof a === 'number' && Math.abs(a - b) <= tol
const ecartRgb = (a, b) => (a === null || b === null ? 999 : Math.max(...a.map((x, i) => Math.abs(x - b[i]))))
const hexRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }

const estOuvert = (page) => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
async function panneau(page, veut) {
  for (let i = 0; i < 3 && (await estOuvert(page)) !== veut; i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(140)
  }
  if ((await estOuvert(page)) !== veut) throw new Error(`le panneau Couleurs refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  await frame(page, 2)
}

/** La couleur ACTIVE telle que l'app la montre (la pastille de la barre). */
const couleurActive = (page) => page.evaluate(() => {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
  return m ? '#' + [m[1], m[2], m[3]].map((c) => Number(c).toString(16).padStart(2, '0')).join('') : null
})

/** Un trait au pinceau, panneau fermé : la couleur du DOCUMENT se lit sur lui. */
async function tracer(page, cdp, x0, y0, x1, y1) {
  await panneau(page, false)
  const pts = segment(x0, y0, x1, y1, 24, 0.8)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
  return page.evaluate(() => { const s = window.__encre.strokes.filter((t) => !t.deleted && !t.erase); return s[s.length - 1]?.color ?? null })
}

/** Ouvre un onglet par son RANG (les bancs voisins font de même). */
async function onglet(page, i) {
  await page.locator('#selecteur-couleur .cc-onglets button').nth(i).click()
  await frame(page, 2)
}

/** La toile visible de la vue courante (Disque : la première `.cc-roue`). */
const toileVisible = `[...document.querySelectorAll('#selecteur-couleur .cc-vue canvas')].find((c) => c.getClientRects().length > 0 && c.getBoundingClientRect().width > 0)`

/** Rect de la toile du Disque (onglet Disque ouvert). */
const rectDisque = (page) => page.evaluate(() => {
  const c = document.querySelector('#selecteur-couleur .cc-vue > .cc-roue canvas')
  const r = c.getBoundingClientRect()
  return { x: r.left, y: r.top, w: r.width, h: r.height, bw: c.width, bh: c.height, dpr: window.devicePixelRatio }
})

/** Un pixel de la toile du Disque, en px CSS relatifs à son coin. */
const pixelDisque = (page, x, y) => page.evaluate(([x, y]) => {
  const c = document.querySelector('#selecteur-couleur .cc-vue > .cc-roue canvas')
  const k = c.width / c.getBoundingClientRect().width
  const d = c.getContext('2d').getImageData(Math.floor(x * k), Math.floor(y * k), 1, 1).data
  return [d[0], d[1], d[2], d[3]]
}, [x, y])

/** Clic AU POINT ENTIER le plus proche (exact en float32, leçon n°22). */
async function cliquer(page, x, y) {
  const X = Math.round(x), Y = Math.round(y)
  await page.mouse.click(X, Y)
  await frame(page, 2)
  return [X, Y]
}

/** Ce que le panneau montre, lu AU RENDU. */
const lirePanneau = (page) => page.evaluate(() => {
  const boite = (e) => {
    if (e === null || e.getClientRects().length === 0) return null
    const r = e.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }
  }
  const host = document.getElementById('palette')
  const pop = document.getElementById('selecteur-couleur')
  const cs = getComputedStyle(host)
  const hb = boite(host)
  const pad = parseFloat(cs.paddingLeft)
  const bord = parseFloat(cs.borderLeftWidth)
  const contenu = hb === null ? null : { x: hb.x + bord + pad, r: hb.r - bord - parseFloat(cs.paddingRight) }
  const poignee = pop.querySelector('.cc-poignee')
  const pAvant = poignee === null ? null : getComputedStyle(poignee, '::before')
  const titre = pop.querySelector('.cc-entete .ui-titre')
  const ligneTitre = pop.querySelector('.ui-entete')
  const carres = [...pop.querySelectorAll('.cc-entete .cc-carre')]
  const onglets = pop.querySelector('.cc-onglets')
  const boutons = onglets === null ? [] : [...onglets.querySelectorAll('button')]
  const actif = boutons.find((b) => b.classList.contains('actif')) ?? null
  const inactif = boutons.find((b) => !b.classList.contains('actif')) ?? null
  const hist = pop.querySelector('.cc-history')
  const cases = hist === null ? [] : [...hist.children]
  const histTitre = pop.querySelector('.cc-history-titre > .cc-aide')
  const vider = pop.querySelector('.cc-history-titre > button')
  const grille = pop.querySelector('.pastilles')
  const cellules = grille === null ? [] : [...grille.querySelectorAll('button')]
  const piedTitre = pop.querySelector('.cc-pied-titre')
  return {
    host: hb, pad, bord, contenu,
    detacher: pop.querySelectorAll('.cc-detacher').length,
    precedent: pop.querySelectorAll('.cc-petit').length,
    hexEntete: pop.querySelectorAll('.cc-entete input[type="text"]').length,
    poignee: poignee === null ? null : { boite: boite(poignee), barre: { w: parseFloat(pAvant.width), h: parseFloat(pAvant.height), top: parseFloat(pAvant.top), r: pAvant.borderTopLeftRadius } },
    titre: titre === null ? null : { texte: titre.textContent.trim(), taille: parseFloat(getComputedStyle(titre).fontSize), graisse: getComputedStyle(titre).fontWeight, boite: boite(titre) },
    ligneTitre: boite(ligneTitre),
    carres: carres.map((c) => ({ boite: boite(c), rayon: getComputedStyle(c).borderTopLeftRadius, fond: getComputedStyle(c).backgroundColor })),
    onglets: onglets === null ? null : {
      boite: boite(onglets), dernier: pop.lastElementChild === onglets, role: onglets.getAttribute('role'),
      filet: getComputedStyle(onglets).borderTopWidth,
      boutons: boutons.map((b) => ({
        boite: boite(b), role: b.getAttribute('role'), selected: b.getAttribute('aria-selected'),
        svg: (() => { const s = b.querySelector('svg'); return s === null ? null : { w: s.getBoundingClientRect().width, h: s.getBoundingClientRect().height, trait: s.getAttribute('stroke-width') } })(),
        libelle: (() => { const l = b.querySelector('span'); return l === null ? null : { texte: l.textContent, taille: parseFloat(getComputedStyle(l).fontSize), graisse: getComputedStyle(l).fontWeight } })(),
      })),
      couleurActif: actif === null ? null : getComputedStyle(actif).color,
      fondActif: actif === null ? null : getComputedStyle(actif).backgroundColor,
      couleurInactif: inactif === null ? null : getComputedStyle(inactif).color,
      jetonAccent: getComputedStyle(document.documentElement).getPropertyValue('--accent-texte').trim(),
      jetonIcone: getComputedStyle(document.documentElement).getPropertyValue('--icone').trim(),
    },
    hist: hist === null ? null : {
      boite: boite(hist), rayon: getComputedStyle(hist).borderTopLeftRadius,
      cases: cases.map((c) => ({ boite: boite(c), rayon: getComputedStyle(c).borderTopLeftRadius, fond: getComputedStyle(c).backgroundColor, opacite: getComputedStyle(c).opacity, vide: c.classList.contains('vide') })),
    },
    histTitre: histTitre === null ? null : { texte: histTitre.textContent.trim(), taille: parseFloat(getComputedStyle(histTitre).fontSize), graisse: getComputedStyle(histTitre).fontWeight },
    vider: vider === null ? null : { boite: boite(vider), rayon: getComputedStyle(vider).borderTopLeftRadius },
    piedTitre: piedTitre === null ? null : { texte: piedTitre.textContent.replace(/\s+/g, ' ').trim(), boite: boite(piedTitre), plus: boite(piedTitre.querySelector('button')) },
    grille: grille === null ? null : {
      boite: boite(grille), rayon: getComputedStyle(grille).borderTopLeftRadius,
      cellules: cellules.map((c) => ({ boite: boite(c), vide: c.classList.contains('vide'), fond: getComputedStyle(c).backgroundColor, ombre: getComputedStyle(c).boxShadow, actif: c.classList.contains('actif'), titre: c.title })),
    },
    piedVide: (() => { const e = pop.querySelector('.cc-pied-vide'); return e === null || e.getClientRects().length === 0 ? null : e.textContent.trim() })(),
  }
})

async function capture(page, nom, racine = '#palette') {
  if (CAPTURES === null) return
  await frame(page, 3)
  const el = await page.$(racine)
  for (const app of ['sombre', 'clair']) {
    await page.evaluate((a) => { if (a === 'clair') document.documentElement.dataset.apparence = 'clair'; else delete document.documentElement.dataset.apparence }, app)
    await frame(page, 2)
    await el.screenshot({ path: `${CAPTURES}/${ETIQUETTE}-${nom}-${app}.png` })
  }
  await page.evaluate(() => { delete document.documentElement.dataset.apparence })
  await frame(page, 2)
}

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

/** Focalise le Disque par un VRAI Tab : ⓘ d'abord (bulle fermée), puis Tab.
 * Rend vrai si le Disque a le focus. */
async function tabJusquAuDisque(page) {
  await page.evaluate(() => { const i = document.querySelector('#selecteur-couleur [aria-controls="cc-bulle"]'); i?.focus() })
  await page.keyboard.press('Tab')
  await frame(page, 1)
  return page.evaluate(() => document.activeElement?.matches?.('#selecteur-couleur .cc-vue > .cc-roue canvas') === true)
}

/** Lit, à travers les bords du Disque, les rayons où le pixel change de nature
 * (opaque / transparent) le long d'un rayon à l'angle `deg` — px CSS. */
async function bordsAuRayon(page, deg) {
  return page.evaluate(([deg]) => {
    const c = document.querySelector('#selecteur-couleur .cc-vue > .cc-roue canvas')
    const k = c.width / c.getBoundingClientRect().width
    const ctx = c.getContext('2d')
    const cx = c.width / 2
    const a = (deg * Math.PI) / 180
    const out = []
    let prec = null
    for (let r = 0; r <= 152; r += 0.5) {
      const x = Math.floor(cx + Math.cos(a) * r * k)
      const y = Math.floor(cx + Math.sin(a) * r * k)
      const al = ctx.getImageData(x, y, 1, 1).data[3]
      const plein = al > 128
      if (prec !== null && plein !== prec) out.push({ r, vers: plein ? 'plein' : 'vide' })
      prec = plein
    }
    return out
  }, [deg])
}

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('COULEURS À 360 (bloc 7, Couleurs T3)', async (j) => {
  for (const dpr of [1, 2]) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1', dpr })
    const tag = dpr === 1 ? '' : ' [dpr 2]'
    try {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 14)
      const initiale = await couleurActive(page)
      await panneau(page, true)
      await onglet(page, 0)

      /* ───────── (E) en-tête ───────── */
      if (dpr === 1) await section(j, '(E)', async () => {
        const p = await lirePanneau(page)
        j.cas('(E) panneau de 360 (bord compris : 362), rembourrage 12, contenu 336', '360-362 · 12 · 336',
          { w: p.host?.w, pad: p.pad, contenu: p.contenu === null ? null : p.contenu.r - p.contenu.x },
          p.host !== null && p.host.w >= 359.5 && p.host.w <= 362.5 && proche(p.pad, 12) && proche(p.contenu.r - p.contenu.x, 336))
        j.cas('(E) poignée : barre 36 × 5 à 6-7 px du haut (bord compris), zone 60 × 16 centrée', '36×5 · 6-7 · 60×16 · centrée',
          p.poignee, p.poignee !== null && proche(p.poignee.barre.w, 36) && proche(p.poignee.barre.h, 5) && proche(p.poignee.boite.w, 60) && proche(p.poignee.boite.h, 16) &&
          p.poignee.boite.y + p.poignee.barre.top - p.host.y >= 5.5 && p.poignee.boite.y + p.poignee.barre.top - p.host.y <= 7.5 &&
          proche(p.poignee.boite.x + 30, p.host.x + p.host.w / 2, 1))
        j.cas('(E) titre « Couleurs » 22/600 sur une ligne de 40', '22 · 600 · 40', { titre: p.titre, ligne: p.ligneTitre?.h },
          p.titre !== null && p.titre.texte === 'Couleurs' && proche(p.titre.taille, 22) && p.titre.graisse === '600' && proche(p.ligneTitre?.h, 40, 1))
        const [P, S] = p.carres
        j.cas('(E) P et S : 40 × 20, écart 6, rayon 5, S collé au bord droit du contenu, P = couleur active', '40×20 · 6 · 5px · bord · courante',
          { P, S, bord: p.contenu?.r },
          p.carres.length === 2 && proche(P.boite.w, 40) && proche(P.boite.h, 20) && proche(S.boite.w, 40) && proche(S.boite.h, 20) &&
          proche(S.boite.x - P.boite.r, 6) && P.rayon === '5px' && proche(S.boite.r, p.contenu.r, 1) && proche(P.boite.y + 10, p.ligneTitre.y + 20, 1.5) &&
          rgbToHex(...(/\d+/g.exec(P.fond) ? P.fond.match(/\d+/g).slice(0, 3).map(Number) : [0, 0, 0])) === initiale)
        j.cas('(E) plus de ⇱, plus de carré « précédente », plus d’hexadécimal dans l’en-tête', '0 · 0 · 0',
          { detacher: p.detacher, precedent: p.precedent, hex: p.hexEntete }, p.detacher === 0 && p.precedent === 0 && p.hexEntete === 0)
        await capture(page, 'disque')
      })

      /* ───────── (T) onglets ───────── */
      if (dpr === 1) await section(j, '(T)', async () => {
        const p = await lirePanneau(page)
        const o = p.onglets
        const b = o?.boutons ?? []
        const larges = b.map((x) => x.boite?.w)
        j.cas('(T) barre de 48 en DERNIER, sous un filet, au pied du panneau', '48 · dernier · filet 1 · pied',
          { h: o?.boite?.h, dernier: o?.dernier, filet: o?.filet, b: o?.boite?.b, pied: p.host.b - p.bord - p.pad },
          o !== null && o.dernier && o.filet === '1px' && proche(o.boite.h, 48, 1.2) && proche(o.boite.b, p.host.b - p.bord - p.pad, 1))
        j.cas('(T) 5 onglets égaux (≈ 67) sur UNE rangée, rôle tab, tablist', '5 × 67,2 · même haut · tab',
          { larges, hauts: b.map((x) => x.boite?.y), roles: b.map((x) => x.role), liste: o?.role },
          b.length === 5 && larges.every((w) => proche(w, 336 / 5, 0.8)) && b.every((x) => proche(x.boite.y, b[0].boite.y)) &&
          b.every((x) => x.role === 'tab') && o.role === 'tablist')
        j.cas('(T) glyphe SVG 20 au trait 1,5 + libellé 11/500, dans l’ordre Disque · Classique · Harmonie · Valeur · Palettes', '20×20 · 1.5 · 11 · 500',
          b.map((x) => [x.svg, x.libelle]),
          b.length === 5 && b.every((x) => x.svg !== null && proche(x.svg.w, 20) && proche(x.svg.h, 20) && x.svg.trait === '1.5' && x.libelle !== null && proche(x.libelle.taille, 11) && x.libelle.graisse === '500') &&
          b.map((x) => x.libelle.texte).join(',') === 'Disque,Classique,Harmonie,Valeur,Palettes')
        const rgbJeton = (j0) => j0
        j.cas('(T) actif en --accent-texte SANS fond, inactif en --icone, aria-selected', 'accent · transparent · icone',
          { actif: o?.couleurActif, fond: o?.fondActif, inactif: o?.couleurInactif, jetons: [rgbJeton(o?.jetonAccent), o?.jetonIcone], sel: b.map((x) => x.selected) },
          o !== null && /0,\s*0\)$|transparent/.test(o.fondActif) && o.couleurActif !== o.couleurInactif && b[0].selected === 'true' && b.slice(1).every((x) => x.selected === 'false') &&
          (await page.evaluate(([a, i]) => {
            const t = document.createElement('span'); document.body.appendChild(t)
            t.style.color = 'var(--accent-texte)'; const ca = getComputedStyle(t).color
            t.style.color = 'var(--icone)'; const ci = getComputedStyle(t).color
            t.remove(); return ca === a && ci === i
          }, [o.couleurActif, o.couleurInactif])))
        // CONTRE-PREUVE : la barre forcée à enrouler (l'ancienne règle) doit tomber.
        const sabT = await page.addStyleTag({ content: '#selecteur-couleur .cc-onglets { flex-wrap: wrap !important; height: auto !important } #selecteur-couleur .cc-onglets button { flex: 0 0 120px !important }' })
        await frame(page, 2)
        const sab = (await lirePanneau(page)).onglets.boutons
        j.cas('CONTRE-PREUVE — barre forcée à enrouler, lue « une rangée »', 'même haut', sab.map((x) => x.boite?.y),
          sab.every((x) => proche(x.boite.y, sab[0].boite.y)), { contrePreuve: true })
        await sabT.evaluate((e) => e.remove())
        await frame(page, 2)
        // Clavier : ←/→/Fin/Début, et la flèche ne remonte pas à la fenêtre.
        await page.evaluate(() => {
          window.__flechesFenetre = 0
          window.addEventListener('keydown', (e) => { if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') window.__flechesFenetre++ })
        })
        await page.evaluate(() => document.querySelector('#selecteur-couleur .cc-onglets button.actif')?.focus())
        const actifNom = () => page.evaluate(() => document.querySelector('#selecteur-couleur .cc-onglets button.actif')?.textContent.trim() ?? null)
        const focusNom = () => page.evaluate(() => document.activeElement?.closest?.('.cc-onglets button')?.textContent.trim() ?? null)
        await page.keyboard.press('ArrowRight'); await frame(page, 2)
        const a1 = [await actifNom(), await focusNom()]
        await page.keyboard.press('ArrowLeft'); await frame(page, 2)
        const a2 = await actifNom()
        await page.keyboard.press('ArrowLeft'); await frame(page, 2)
        const a3 = await actifNom()
        await page.keyboard.press('Home'); await frame(page, 2)
        const a4 = await actifNom()
        await page.keyboard.press('End'); await frame(page, 2)
        const a5 = await actifNom()
        const fen = await page.evaluate(() => window.__flechesFenetre)
        j.cas('(T) clavier : → Classique (focus suit), ← Disque, ← Palettes (boucle), Début Disque, Fin Palettes ; 0 flèche à la fenêtre', 'Classique·Disque·Palettes·Disque·Palettes · 0',
          { a1, a2, a3, a4, a5, fen }, a1[0] === 'Classique' && a1[1] === 'Classique' && a2 === 'Disque' && a3 === 'Palettes' && a4 === 'Disque' && a5 === 'Palettes' && fen === 0)
        await onglet(page, 0)
      })

      /* ───────── (D) disque : géométrie lue aux pixels ───────── */
      await section(j, `(D)${tag}`, async () => {
        const r = await rectDisque(page)
        const p = await lirePanneau(page)
        j.cas(`(D)${tag} toile 304 × 304 centrée dans le contenu, bitmap × dpr`, `304 · centre · ${304 * dpr}`,
          { r, centre: r.x + r.w / 2, contenu: p.contenu === null ? null : (p.contenu.x + p.contenu.r) / 2 },
          proche(r.w, 304) && proche(r.h, 304) && r.bw === 304 * dpr && r.bh === 304 * dpr && proche(r.x + r.w / 2, (p.contenu.x + p.contenu.r) / 2, 1))
        // Le long d'un rayon à −60° (en haut à droite), loin des réticules du
        // décor (teinte 240 : réticule d'anneau à 150° ; s, v faibles : réticule
        // intérieur posé au bord vers 139°).
        const bords = await bordsAuRayon(page, -60)
        const rs = bords.map((b) => `${b.vers}@${b.r}`)
        const attendu = [['vide', 100], ['plein', 108], ['vide', 148]]
        j.cas(`(D)${tag} bords aux pixels à −60° : disque jusqu’à 100, jeu 100-108, anneau 108-148`, 'vide@100 · plein@108 · vide@148 (±1)', rs,
          bords.length === 3 && attendu.every(([v, rr], i) => bords[i].vers === v && Math.abs(bords[i].r - rr) <= 1))
        // Le disque MONTRE la couleur qu'il donne : 5 points loin des réticules.
        const h0 = hexToHsv(await couleurActive(page))[0]
        const ecarts = []
        for (const [s, v] of [[0.25, 0.75], [0.5, 0.5], [0.75, 0.3], [0.5, 0.85], [0.3, 0.35]]) {
          const x = 152 - 100 + 200 * s, y = 152 - 100 + 200 * (1 - v)
          const px = await pixelDisque(page, x, y)
          ecarts.push(ecartRgb(px.slice(0, 3), hsvToRgb(h0, s, v)))
        }
        j.cas(`(D)${tag} le disque intérieur montre hsv(teinte, s, v) à ±4 en cinq points`, '≤ 4', ecarts, ecarts.every((e) => e <= 4))
        const anneau = []
        for (const deg of [20, 100, 200, 300]) {
          const a = (deg * Math.PI) / 180
          const px = await pixelDisque(page, 152 + Math.cos(a) * 128, 152 + Math.sin(a) * 128)
          anneau.push(ecartRgb(px.slice(0, 3), hsvToRgb(teinteDAngle(a), 1, 1)))
        }
        j.cas(`(D)${tag} l’anneau montre la teinte pure de son angle à ±6 (0° en haut, sens horaire)`, '≤ 6', anneau, anneau.every((e) => e <= 6))
      })

      /* ───────── (K) picking exact contre le document ───────── */
      if (dpr === 1) await section(j, '(K)', async () => {
        let [hh, ss, vv] = hexToHsv(initiale)
        const lus = []
        const rd = await rectDisque(page)
        const cx = rd.x + 152, cy = rd.y + 152
        const piquerAnneau = async (deg, rayon) => {
          const a = (deg * Math.PI) / 180
          const [X, Y] = await cliquer(page, cx + Math.cos(a) * rayon, cy + Math.sin(a) * rayon)
          hh = teinteDAngle(Math.atan2(Y - cy, X - cx))
          const attendu = hsvHex(hh, ss, vv)
          lus.push({ ou: `anneau ${deg}° r${rayon}`, attendu, lu: await couleurActive(page) })
        }
        const piquerDisque = async (deg, rayon) => {
          const a = (deg * Math.PI) / 180
          const [X, Y] = await cliquer(page, cx + Math.cos(a) * rayon, cy + Math.sin(a) * rayon)
          ss = clamp01((X - (cx - 100)) / 200)
          vv = clamp01(1 - (Y - (cy - 100)) / 200)
          const attendu = hsvHex(hh, ss, vv)
          lus.push({ ou: `disque ${deg}° r${rayon}`, attendu, lu: await couleurActive(page), X, Y })
        }
        await piquerAnneau(30, 128)
        await piquerDisque(0, 99)
        await piquerAnneau(75, 147)
        await piquerDisque(90, 99)
        await piquerAnneau(160, 109)
        await piquerDisque(180, 99)
        await piquerAnneau(250, 128)
        await piquerDisque(270, 99)
        await piquerAnneau(320, 147)
        await piquerDisque(225, 60)
        // Un posé HORS du bord extérieur (coin de la toile) ne pilote rien. Le coin
        // n'est atteignable au pointeur que sans l'arrondi de la toile (le
        // rayon 50 % l'exclut du hit-test) : on le retire, pour éprouver la borne
        // du CODE et non celle de la feuille.
        const a150 = (200 * Math.PI) / 180
        const sabR = await page.addStyleTag({ content: '#selecteur-couleur .cc-vue > .cc-roue canvas { border-radius: 0 !important }' })
        try {
        await frame(page, 2)
        const coinVise = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.matches?.('#selecteur-couleur .cc-vue > .cc-roue canvas') === true, [rd.x + 3, rd.y + 3])
        const avantCoin = await couleurActive(page)
        await cliquer(page, rd.x + 3, rd.y + 3)
        const apresCoin = await couleurActive(page)
        j.cas('(K) un posé dans le COIN de la toile (r ≈ 211, au-delà de 148 + 4) ne change rien', `prémisse coin touché · ${avantCoin}`, { coinVise, apresCoin },
          coinVise && apresCoin === avantCoin)
        // CONTRE-PREUVE : un posé DANS la borne (r 150, marge de l'anneau) change la teinte.
        await cliquer(page, cx + Math.cos(a150) * 150, cy + Math.sin(a150) * 150)
        const apres150 = await couleurActive(page)
        j.cas('CONTRE-PREUVE — posé à r 150 (dans la borne) lu « rien ne change »', avantCoin, apres150, apres150 === avantCoin, { contrePreuve: true })
        } finally {
          // Retiré sur TOUTES les sorties : un arrondi resté à 0 fausserait les
          // sections suivantes (hit-test des coins).
          await sabR.evaluate((e) => e.remove())
        }
        // le modèle a suivi ce dernier posé : l'oracle aussi
        { const X = Math.round(cx + Math.cos(a150) * 150), Y = Math.round(cy + Math.sin(a150) * 150); hh = teinteDAngle(Math.atan2(Y - cy, X - cx)) }
        const fautes = lus.filter((l) => l.attendu !== l.lu)
        j.cas('(K) picking AU BIT : anneau aux bords 109/147 et au milieu 128, disque aux bords (r 99, quatre côtés) et dedans', '10/10 égaux', fautes.length === 0 ? '10/10' : fautes, fautes.length === 0)
        // CONTRE-PREUVE : l'oracle de la géométrie d'AVANT, appliqué aux mêmes clics du disque.
        const avant = lus.filter((l) => l.ou.startsWith('disque')).map((l) => {
          const c0x = rd.x + G_AVANT.toile / 2 * (rd.w / G_AVANT.toile), c0y = rd.y + G_AVANT.toile / 2 * (rd.h / G_AVANT.toile)
          return { attendu: l.lu, avant: hsvHex(hh, clamp01((l.X - (c0x - G_AVANT.rSv)) / (2 * G_AVANT.rSv)), clamp01(1 - (l.Y - (c0y - G_AVANT.rSv)) / (2 * G_AVANT.rSv))) }
        })
        j.cas('CONTRE-PREUVE — la géométrie d’avant (Ø 200) comme oracle du disque', 'égaux', avant.slice(0, 2), avant.every((x) => x.avant === x.attendu), { contrePreuve: true })
        // Le DOCUMENT : le trait posé ensuite porte la couleur piquée.
        const piquee = await couleurActive(page)
        const trait = await tracer(page, cdp, 300, 560, 760, 600)
        j.cas('(K) le trait posé ensuite porte la couleur piquée (document)', piquee, trait, trait === piquee)
        // Clavier du Disque.
        await panneau(page, true)
        await onglet(page, 0)
        // L'ouverture REPREND le modèle sur la couleur courante (`seedFrom`) :
        // l'oracle repart donc de son hexadécimal, pas des flottants piqués.
        const [h1, s1, v1] = hexToHsv(await couleurActive(page))
        await page.evaluate(() => {
          window.__flechesFenetre = 0
          window.addEventListener('keydown', (e) => { if (e.key.startsWith('Arrow') || e.key.startsWith('Page')) window.__flechesFenetre++ })
        })
        // Atteint par un VRAI Tab : depuis la bulle ⓘ (fermée), le Disque est
        // l'arrêt suivant. Un focus programmatique ne dirait rien de la modalité.
        const auDisque = await tabJusquAuDisque(page)
        j.cas('(K) prémisse : Tab depuis ⓘ focalise le Disque', 'cc-disque', auDisque, auDisque === true)
        await page.keyboard.press('ArrowLeft'); await frame(page, 1)
        const k1 = await couleurActive(page)
        await page.keyboard.press('Shift+ArrowDown'); await frame(page, 1)
        const k2 = await couleurActive(page)
        await page.keyboard.press('PageUp'); await frame(page, 1)
        const k3 = await couleurActive(page)
        const fen = await page.evaluate(() => window.__flechesFenetre)
        const e1 = hsvHex(h1, clamp01(s1 - 0.01), v1), e2 = hsvHex(h1, clamp01(s1 - 0.01), clamp01(v1 - 0.1)), e3 = hsvHex((h1 + 1) % 360, clamp01(s1 - 0.01), clamp01(v1 - 0.1))
        j.cas('(K) clavier du Disque : ← S −1 %, ⇧↓ L −10 %, Page↑ teinte +1°, sans flèche à la fenêtre', `${e1} · ${e2} · ${e3} · 0`,
          { k1, k2, k3, fen }, k1 === e1 && k2 === e2 && k3 === e3 && fen === 0)
        await page.evaluate(() => document.activeElement?.blur())
      })

      /* ───────── (M) souris sur le Disque, compagnon détaché : les flèches restent à la toile ───────── */
      if (dpr === 1) await section(j, '(M)', async () => {
        await panneau(page, false)
        await page.keyboard.press('2')
        await tracer(page, cdp, 220, 620, 480, 640)
        await panneau(page, true)
        await onglet(page, 0)
        await detacherCouleurs(page)
        await frame(page, 3)
        const detachee = await page.evaluate(() => document.getElementById('couleur-fenetre').contains(document.getElementById('selecteur-couleur')) && getComputedStyle(document.getElementById('couleur-fenetre')).display !== 'none')
        const rd = await rectDisque(page)
        await cliquer(page, rd.x + 152 + 25, rd.y + 152 - 30) // un clic souris dans le disque intérieur
        const c1 = await couleurActive(page)
        await choisirOutil(page, 'selection')
        await geste(cdp, contour([[190, 590], [510, 590], [510, 670], [190, 670], [190, 590]]), { type: 'pen' })
        await frame(page, 4)
        const lireSel = () => page.evaluate(() => {
          const ids = window.__encre.selectionIds()
          const s = window.__encre.strokes.filter((t) => ids.includes(t.id))
          return { n: ids.length, ox: s.map((t) => t.originX), focus: document.activeElement?.className ?? '' }
        })
        const s0 = await lireSel()
        j.cas('(M) prémisse : compagnon détaché, disque cliqué à la souris (focus resté sur lui), un trait au lasso', 'détaché · cc-disque · ≥ 1',
          { detachee, focus: s0.focus, n: s0.n }, detachee && s0.focus === 'cc-disque' && s0.n >= 1)
        await page.keyboard.press('ArrowRight'); await frame(page, 2)
        await page.keyboard.press('PageUp'); await frame(page, 2)
        const s1 = await lireSel()
        const c2 = await couleurActive(page)
        const bouge = s1.ox.some((x, i) => x !== s0.ox[i])
        j.cas('(M) → puis Page↑ : la SÉLECTION bouge, la couleur ne change pas', `bouge · ${c1}`, { bouge, c2 }, bouge && c2 === c1)
        // La FENÊTRE perd le focus puis le reprend (retour d'une autre fenêtre) :
        // le disque reçoit un nouveau `focus` — il ne doit pas en profiter pour
        // se croire atteint au clavier.
        await page.evaluate(() => {
          window.__fen = { blur: 0, focus: 0, disque: 0 }
          window.addEventListener('blur', () => window.__fen.blur++)
          window.addEventListener('focus', () => window.__fen.focus++)
          document.querySelector('#selecteur-couleur .cc-vue > .cc-roue canvas').addEventListener('focus', () => window.__fen.disque++)
        })
        // Chrome réel : Playwright émule le focus de CHAQUE page (toujours « focus »),
        // si bien qu'aucun blur de fenêtre ne part jamais — on coupe cette émulation
        // pour la page testée, et la fenêtre ouverte par-dessus lui prend vraiment le focus.
        // Et un onglet ouvert par-dessus ne suffit pas (même app, la fenêtre garde le
        // focus système) : en Chrome réel, on passe VRAIMENT sur une autre app (Finder)
        // puis on revient — c'est le geste de l'utilisateur.
        if (process.env.ENCRE_HEADED === '1') {
          await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false })
          await page.bringToFront(); await page.waitForTimeout(300)
          execSync(`osascript -e 'tell application "Finder" to activate'`)
          await page.waitForTimeout(400)
          await page.bringToFront()
          await page.waitForTimeout(300)
        } else {
          const autre = await page.context().newPage()
          await autre.goto('about:blank')
          await autre.bringToFront()
          await autre.waitForTimeout(150)
          await page.bringToFront()
          await autre.close()
        }
        await frame(page, 3)
        const fen = await page.evaluate(() => ({ ...window.__fen, actif: document.activeElement?.className ?? '' }))
        if (fen.blur === 0 || fen.focus === 0 || fen.disque === 0) {
          j.nonJoue('(M) fenêtre quittée puis reprise : la sélection bouge, la couleur ne change pas',
            `headless ne rejoue pas la perte de focus de la fenêtre (bringToFront : ${JSON.stringify(fen)}) — à jouer en Chrome réel (ENCRE_HEADED=1) ou à la main`)
        } else {
          const r0 = await lireSel()
          await page.keyboard.press('ArrowRight'); await frame(page, 2)
          const r1 = await lireSel()
          const cR = await couleurActive(page)
          j.cas('(M) fenêtre quittée puis reprise (focus rendu au disque) : → déplace la sélection, la couleur ne change pas', `focus rendu · bouge · ${c1}`,
            { fen, bouge: r1.ox.some((x, i) => x !== r0.ox[i]), cR },
            fen.actif === 'cc-disque' && r1.ox.some((x, i) => x !== r0.ox[i]) && cR === c1)
        }
        // CONTRE-PREUVE : le même disque atteint au CLAVIER (Tab) prend les flèches —
        // c'est exactement ce que faisait le disque cliqué avant la garde.
        const auDisque = await tabJusquAuDisque(page)
        const s2 = await lireSel()
        await page.keyboard.press('ArrowRight'); await frame(page, 2)
        const s3 = await lireSel()
        const c3 = await couleurActive(page)
        j.cas('CONTRE-PREUVE — disque atteint au Tab, lu « sélection bouge, couleur inchangée »', `bouge · ${c1}`, { auDisque, c3 },
          auDisque && s3.ox.some((x, i) => x !== s2.ox[i]) && c3 === c1, { contrePreuve: true })
        // Retour au décor des sections suivantes : panneau RATTACHÉ et fermé. Échap
        // peut avoir fermé le compagnon (il reste détaché, caché) : on le rouvre
        // pour atteindre son ✕.
        await page.evaluate(() => document.activeElement?.blur())
        await page.keyboard.press('Escape')
        await frame(page, 2)
        await panneau(page, true)
        if (await page.locator('#couleur-fenetre .cf-barre button').isVisible()) await page.click('#couleur-fenetre .cf-barre button')
        await frame(page, 2)
        const rattache = await page.evaluate(() => document.getElementById('palette').contains(document.getElementById('selecteur-couleur')))
        if (!rattache) throw new Error('(M) le panneau n’a pas été rattaché')
        await panneau(page, false)
        await choisirOutil(page, 'pinceau')
      })

      /* ───────── (D′) réticules ───────── */
      await section(j, `(D′)${tag}`, async () => {
        // Un trait d'une couleur A remplit l'Historique ; puis le disque pique B.
        await panneau(page, false)
        const A = await tracer(page, cdp, 320, 640, 760, 660)
        await panneau(page, true)
        await onglet(page, 0)
        const rd = await rectDisque(page)
        const cx = rd.x + 152, cy = rd.y + 152
        await cliquer(page, cx + 30, cy - 40)
        const B = await couleurActive(page)
        const [h, s, v] = hexToHsv(B)
        // réticule intérieur : au point (s, v) — rx, ry en px CSS de la toile
        const rx = 152 - 100 + 200 * s, ry = 152 - 100 + 200 * (1 - v)
        const haut = await pixelDisque(page, rx, ry - 3.5)
        const bas = await pixelDisque(page, rx, ry + 3.5)
        const bordI = await pixelDisque(page, rx + 8, ry)
        j.cas(`(D′)${tag} réticule intérieur Ø 18 SCINDÉ : haut = courante, bas = dernière de l’Historique, bord blanc à r 8`, `${B} / ${A} / blanc`,
          { haut, bas, bordI, A, B }, A !== B && ecartRgb(haut.slice(0, 3), hexRgb(B)) <= 6 && ecartRgb(bas.slice(0, 3), hexRgb(A)) <= 6 && Math.min(...bordI.slice(0, 3)) >= 230)
        // réticule d'anneau : centre = teinte pure, bord blanc entre 15 et 18, anneau au-delà
        const a = ((h - 90) * Math.PI) / 180
        const tx = 152 + Math.cos(a) * 128, ty = 152 + Math.sin(a) * 128
        const centre = await pixelDisque(page, tx, ty)
        const centre13 = await pixelDisque(page, tx + 12, ty)
        const bordA = await pixelDisque(page, tx + 16.5, ty)
        const dehors = await pixelDisque(page, tx - Math.sin(a) * 21, ty + Math.cos(a) * 21)
        const pure = hsvToRgb(h, 1, 1)
        j.cas(`(D′)${tag} réticule d’anneau Ø 36 : centre et r 12 = teinte pure, bord blanc à r 16,5, anneau (pas blanc) à r 21`, 'pure · pure · blanc · ¬blanc',
          { centre, centre13, bordA, dehors, pure },
          ecartRgb(centre.slice(0, 3), pure) <= 6 && ecartRgb(centre13.slice(0, 3), pure) <= 6 && Math.min(...bordA.slice(0, 3)) >= 230 && Math.min(...dehors.slice(0, 3)) < 200)
        j.cas(`CONTRE-PREUVE${tag} — centre du réticule d’anneau lu « blanc »`, 'blanc', centre, Math.min(...centre.slice(0, 3)) >= 230, { contrePreuve: true })
        if (dpr === 1) await capture(page, 'disque-reticules')
      })

      if (dpr === 2) {
        j.cas('(R) aucune erreur de page [dpr 2]', 0, erreurs.slice(0, 3), erreurs.length === 0)
        continue
      }

      /* ───────── (P) permutation ───────── */
      await section(j, '(P)', async () => {
        const avant = await couleurActive(page)
        const p0 = await lirePanneau(page)
        const sHex = rgbToHex(...p0.carres[1].fond.match(/\d+/g).slice(0, 3).map(Number))
        const s = await page.locator('#selecteur-couleur .cc-entete .cc-carre').nth(1).boundingBox()
        await page.mouse.click(s.x + s.width / 2, s.y + s.height / 2)
        await frame(page, 2)
        const apres = await couleurActive(page)
        const p1 = await lirePanneau(page)
        const sApres = rgbToHex(...p1.carres[1].fond.match(/\d+/g).slice(0, 3).map(Number))
        j.cas('(P) clic sur S : la courante devient S, S devient l’ancienne courante', `${sHex} · ${avant}`, { apres, sApres }, apres === sHex && sApres === avant)
        await page.mouse.move(5, H - 5)
        await page.keyboard.press('x')
        await frame(page, 2)
        j.cas('(P) X permute de retour', avant, await couleurActive(page), (await couleurActive(page)) === avant)
      })

      /* ───────── (H) historique ───────── */
      await section(j, '(H)', async () => {
        await panneau(page, true)
        await onglet(page, 0)
        // Vider d'abord : décor connu.
        await page.locator('#selecteur-couleur .cc-history-titre > button').click()
        await frame(page, 2)
        let p = await lirePanneau(page)
        const c = p.hist?.cases ?? []
        const jointives = c.every((x, i) => i === 0 || proche(x.boite.x, c[i - 1].boite.r, 0.6))
        j.cas('(H) « Historique » 11/600 ; « Vider » pilule de 22', '11 · 600 · 22 · 11px', { t: p.histTitre, v: p.vider },
          p.histTitre?.texte === 'Historique' && proche(p.histTitre.taille, 11) && p.histTitre.graisse === '600' && proche(p.vider?.boite.h, 22) && p.vider.rayon === '11px')
        j.cas('(H) barre 336 × 28, 10 cases JOINTIVES de 33,6, rayon 6 au bloc et 0 aux cases', '336×28 · 10 · jointives · 6px · 0px',
          { boite: p.hist?.boite, n: c.length, w: c.map((x) => x.boite.w), rayon: p.hist?.rayon, rc: c[0]?.rayon },
          p.hist !== null && proche(p.hist.boite.w, 336) && proche(p.hist.boite.h, 28) && c.length === 10 && jointives && c.every((x) => proche(x.boite.w, 33.6) && proche(x.boite.h, 28)) && p.hist.rayon === '6px' && c.every((x) => x.rayon === '0px'))
        j.cas('(H) vidé : dix cases vides VISIBLES (opacité 1, fond non transparent)', '10 vides · 1', c.map((x) => [x.vide, x.opacite, x.fond]),
          c.length === 10 && c.every((x) => x.vide && x.opacite === '1' && !/,\s*0\)$/.test(x.fond) && x.fond !== 'transparent'))
        // CONTRE-PREUVE : un Historique à cases espacées (l'ancienne règle).
        const sabH = await page.addStyleTag({ content: '#selecteur-couleur .cc-history { gap: 2px !important }' })
        await frame(page, 2)
        const cs = (await lirePanneau(page)).hist.cases
        j.cas('CONTRE-PREUVE — Historique à cases espacées, lu « jointif »', 'jointives', cs.map((x) => x.boite.x),
          cs.every((x, i) => i === 0 || proche(x.boite.x, cs[i - 1].boite.r, 0.6)), { contrePreuve: true })
        await sabH.evaluate((e) => e.remove())
        // Trois traits de trois couleurs : trois cases, la plus récente en tête.
        const couleurs = []
        for (const k of [2, 3, 4]) {
          await panneau(page, false)
          await page.keyboard.press(String(k))
          couleurs.push(await tracer(page, cdp, 300 + 40 * k, 500, 700, 520 + 10 * k))
        }
        await panneau(page, true)
        p = await lirePanneau(page)
        const pleines = p.hist.cases.filter((x) => !x.vide).map((x) => rgbToHex(...x.fond.match(/\d+/g).slice(0, 3).map(Number)))
        j.cas('(H) trois traits : trois cases pleines, la plus récente en tête', [...couleurs].reverse(), pleines, JSON.stringify(pleines) === JSON.stringify([...couleurs].reverse()))
        await capture(page, 'historique-plein')
        await page.locator('#selecteur-couleur .cc-history-titre > button').click()
        await frame(page, 2)
        p = await lirePanneau(page)
        j.cas('(H) Vider : toutes vides', 10, p.hist.cases.filter((x) => x.vide).length, p.hist.cases.every((x) => x.vide))
        await capture(page, 'historique-vide')
      })

      /* ───────── (G) grille du pied ───────── */
      await section(j, '(G)', async () => {
        await panneau(page, true)
        await onglet(page, 0)
        await page.mouse.move(5, H - 5)
        await page.keyboard.press('1')
        await frame(page, 2)
        let p = await lirePanneau(page)
        const cel = p.grille?.cellules ?? []
        const pleines = cel.filter((x) => !x.vide)
        const vides = cel.filter((x) => x.vide)
        const rangs = [...new Set(cel.map((x) => Math.round(x.boite.y)))]
        const parRang = rangs.map((y) => cel.filter((x) => Math.round(x.boite.y) === y))
        const jointif = parRang.every((r) => r.every((x, i) => i === 0 || proche(x.boite.x, r[i - 1].boite.r, 0.6))) &&
          rangs.every((y, i) => i === 0 || proche(y, rangs[i - 1] + 28, 0.6))
        j.cas('(G) « Défaut ✓ » à gauche et « … » à droite', 'Défaut ✓ · … au bord', p.piedTitre,
          p.piedTitre !== null && /^Défaut\s*✓/.test(p.piedTitre.texte) && p.piedTitre.plus !== null && proche(p.piedTitre.plus.r, p.contenu.r, 1))
        j.cas('(G) grille JOINTIVE : 10 colonnes de 33,6 × 28, 3 rangs (6 pleines + 24 vides), rayon 6 au bloc', '30 · 10 col · 3 rangs · 6px',
          { n: cel.length, pleines: pleines.length, rangs: rangs.length, w: cel[0]?.boite.w, h: cel[0]?.boite.h, rayon: p.grille?.rayon, jointif },
          cel.length === 30 && pleines.length === 6 && rangs.length === 3 && parRang.every((r) => r.length === 10) && jointif &&
          cel.every((x) => proche(x.boite.w, 33.6) && proche(x.boite.h, 28)) && p.grille.rayon === '6px')
        j.cas('(G) cases vides VISIBLES ; la case égale à la courante a son contour intérieur accent', 'fond voile · inset 2px',
          { vide: vides[0]?.fond, actif: cel.filter((x) => x.actif).map((x) => x.ombre) },
          vides.length > 0 && vides.every((x) => !/,\s*0\)$/.test(x.fond)) && cel.filter((x) => x.actif).length === 1 && /inset/.test(cel.find((x) => x.actif).ombre) && /2px/.test(cel.find((x) => x.actif).ombre) && cel[0].actif)
        // touche 3 = la troisième case (inchangé)
        await page.keyboard.press('3')
        await frame(page, 2)
        const t3 = await couleurActive(page)
        const c3 = /#[0-9a-f]{6}/i.exec(cel[2].titre)?.[0].toLowerCase()
        j.cas('(G) touche 3 = troisième case de « Défaut »', c3, t3, t3 === c3)
        // CONTRE-PREUVE : une case vide SANS écouteur ne range rien.
        const avantLS = await page.evaluate(() => localStorage.getItem('encre-palettes-v2'))
        await page.evaluate(() => { const b = document.querySelector('#selecteur-couleur .pastilles button.vide'); b.replaceWith(b.cloneNode(true)) })
        let cv = await page.locator('#selecteur-couleur .pastilles button.vide').first().boundingBox()
        await page.mouse.click(cv.x + cv.width / 2, cv.y + cv.height / 2)
        await frame(page, 2)
        const sabLS = await page.evaluate(() => localStorage.getItem('encre-palettes-v2'))
        j.cas('CONTRE-PREUVE — case vide sans écouteur, lue « couleur rangée »', 'rangée', sabLS, sabLS !== avantLS && sabLS !== null, { contrePreuve: true })
        await panneau(page, false)
        await panneau(page, true)
        // Le vrai clic sur une case vide de « Défaut » (fixe) : palette neuve.
        const courante = await couleurActive(page)
        cv = await page.locator('#selecteur-couleur .pastilles button.vide').nth(7).boundingBox()
        await page.mouse.click(cv.x + cv.width / 2, cv.y + cv.height / 2)
        await frame(page, 2)
        p = await lirePanneau(page)
        const ls = JSON.parse(await page.evaluate(() => localStorage.getItem('encre-palettes-v2')) ?? '{}')
        const neuve = (ls.palettes ?? []).find((x) => x.id === ls.active)
        j.cas('(G) clic sur une case VIDE de « Défaut » : palette neuve active, la courante en PREMIÈRE case (rangée sur disque)', `Ma palette · [${courante}]`,
          { pied: p.piedTitre?.texte, neuve, premiere: p.grille.cellules[0] },
          /^Ma palette/.test(p.piedTitre?.texte ?? '') && neuve?.swatches?.length === 1 && neuve.swatches[0].hex === courante && !p.grille.cellules[0].vide && p.grille.cellules.length === 30)
        // une deuxième couleur, rangée APRÈS (le modèle n'a pas de trous)
        await page.mouse.move(5, H - 5)
        await page.keyboard.press('5')
        await frame(page, 2)
        const c5 = await couleurActive(page)
        cv = await page.locator('#selecteur-couleur .pastilles button.vide').nth(12).boundingBox()
        await page.mouse.click(cv.x + cv.width / 2, cv.y + cv.height / 2)
        await frame(page, 2)
        const ls2 = JSON.parse(await page.evaluate(() => localStorage.getItem('encre-palettes-v2')))
        const n2 = ls2.palettes.find((x) => x.id === ls2.active)
        j.cas('(G) une seconde case vide range la courante APRÈS la première', `[${courante}, ${c5}]`, n2.swatches.map((x) => x.hex),
          n2.swatches.length === 2 && n2.swatches[1].hex === c5)
        // touches 1-6 : toujours la palette « Défaut »
        await page.keyboard.press('2')
        await frame(page, 2)
        const def2 = await page.evaluate(() => (JSON.parse(localStorage.getItem('encre-palettes-v2')) ?? {}).active)
        j.cas('(G) sous « Ma palette », la touche 2 donne toujours la 2ᵉ couleur de « Défaut »', c3 === null ? '?' : 'Défaut[1]', await couleurActive(page),
          (await couleurActive(page)) === /#[0-9a-f]{6}/i.exec(cel[1].titre)?.[0].toLowerCase() && def2 === ls2.active)
        await capture(page, 'grille-cases-vides')
        // « … » → onglet Palettes ; Historique et pied y sont absents.
        await page.locator('#selecteur-couleur .cc-pied-titre button').click()
        await frame(page, 2)
        p = await lirePanneau(page)
        const actifNom = await page.evaluate(() => document.querySelector('#selecteur-couleur .cc-onglets button.actif')?.textContent.trim())
        j.cas('(G) « … » ouvre l’onglet Palettes, sans Historique ni pied', 'Palettes · absents', { actifNom, hist: p.hist?.boite, grille: p.grille?.boite },
          actifNom === 'Palettes' && p.hist?.boite === null && p.grille?.boite === null)
        // palette vide : son message, et ses 30 cases vides
        await page.locator('#selecteur-couleur .cc-pal-creer').click()
        await page.locator('#pal-menu button', { hasText: 'Créer une palette' }).click()
        await frame(page, 2)
        await onglet(page, 0)
        p = await lirePanneau(page)
        j.cas('(G) palette vide : message et 30 cases vides', 'Cliquez une case vide… · 30 vides', { msg: p.piedVide, n: p.grille.cellules.length, vides: p.grille.cellules.filter((x) => x.vide).length },
          p.piedVide === 'Cliquez une case vide pour y ranger la couleur courante.' && p.grille.cellules.length === 30 && p.grille.cellules.every((x) => x.vide))
        await capture(page, 'grille-palette-vide')
      })

      /* ───────── (F) poignée ───────── */
      await section(j, '(F)', async () => {
        await panneau(page, true)
        await onglet(page, 0)
        const detachee = () => page.evaluate(() => document.getElementById('couleur-fenetre').contains(document.getElementById('selecteur-couleur')) && getComputedStyle(document.getElementById('couleur-fenetre')).display !== 'none')
        const zone = async () => page.locator('#palette .cc-poignee').boundingBox()
        let z = await zone()
        const x0 = z.x + z.width / 2, y0 = z.y + z.height / 2
        await geste(cdp, segment(x0, y0, x0 + 8, y0, 6), { type: 'mouse' })
        await frame(page, 2)
        const d8 = await detachee()
        await page.mouse.click(x0, y0)
        await frame(page, 2)
        const dClic = await detachee()
        j.cas('(F) un glisser de 8 px ne détache pas, un clic non plus', 'dock · dock', { d8, dClic }, !d8 && !dClic)
        // CONTRE-PREUVE : la poignée privée de son écouteur.
        await page.evaluate(() => { const b = document.querySelector('#palette .cc-poignee'); b.replaceWith(b.cloneNode(true)) })
        await geste(cdp, segment(x0, y0, x0 - 60, y0 + 60, 12), { type: 'mouse' })
        await frame(page, 2)
        j.cas('CONTRE-PREUVE — poignée sans écouteur, glissée de 85 px, lue « détachée »', 'détachée', await detachee(), await detachee(), { contrePreuve: true })
        await panneau(page, false)
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => window.__encre)
        await panneau(page, true)
        z = await zone()
        const x1 = z.x + z.width / 2, y1 = z.y + z.height / 2
        const pts = [...segment(x1, y1, x1 - 60, y1 + 60, 12), ...segment(x1 - 60, y1 + 60, x1 - 100, y1 + 60, 8).slice(1)]
        await geste(cdp, pts, { type: 'mouse', sansRelache: true })
        await frame(page, 2)
        const f1 = await page.locator('#couleur-fenetre').boundingBox()
        // Vers le HAUT : la fenêtre (≈ 660 de haut) touche presque le bas d'une
        // fenêtre de 800, et la borne de 8 px y retiendrait un mouvement vers le bas.
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1 - 140, y: y1 + 40, button: 'left', buttons: 1, pointerType: 'mouse' })
        await frame(page, 2)
        const f2 = await page.locator('#couleur-fenetre').boundingBox()
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1 - 140, y: y1 + 40, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })
        await frame(page, 2)
        const det = await detachee()
        j.cas('(F) 60 px de poignée détachent, et le MÊME geste promène la fenêtre (Δ −40, −20)', 'détachée · Δ −40, −20',
          { det, f1, f2 }, det && f1 !== null && f2 !== null && proche(f2.x - f1.x, -40, 1.5) && proche(f2.y - f1.y, -20, 1.5))
        const fen = await page.evaluate(() => {
          const f = document.getElementById('couleur-fenetre')
          const pop = document.getElementById('selecteur-couleur')
          const pg = f.querySelector('.cc-poignee')
          const fr = f.getBoundingClientRect()
          const deb = [...pop.querySelectorAll('*')].filter((e) => e.getClientRects().length > 0).filter((e) => { const r = e.getBoundingClientRect(); return r.right > fr.right + 0.5 || r.left < fr.left - 0.5 })
          return { w: fr.width, poignee: pg === null ? 'absente' : getComputedStyle(pg).display, deb: deb.length }
        })
        // Calques T11c (B9) : le compagnon RÉDUIT fait 232 (liseré compris) ;
        // ses autres cotes sont au banc:compagnon-reduit.
        j.cas('(F) fenêtre : 232 de large (compagnon réduit, T11c), poignée masquée, rien ne déborde', '≈232 · none · 0', fen, fen.w >= 231.4 && fen.w <= 232.6 && fen.poignee === 'none' && fen.deb === 0)
        await capture(page, 'detache', '#couleur-fenetre')
        await page.click('#couleur-fenetre .cf-barre button')
        await frame(page, 2)
        j.cas('(F) ✕ rattache', 'dock', await detachee(), !(await detachee()))
        // Clavier : Tab jusqu'à la poignée, puis Entrée.
        await panneau(page, true)
        await page.evaluate(() => document.querySelector('#palette .cc-poignee').focus({ focusVisible: true }))
        await page.keyboard.press('Enter')
        await frame(page, 3)
        const dClavier = await detachee()
        j.cas('(F) Entrée sur la poignée focalisée détache', 'détachée', dClavier, dClavier)
        if (dClavier) await page.click('#couleur-fenetre .cf-barre button')
        await frame(page, 2)
        // Échap pendant le glisser : le panneau se ferme, rien ne se détache après.
        await panneau(page, true)
        z = await zone()
        const x2 = z.x + z.width / 2, y2 = z.y + z.height / 2
        await geste(cdp, segment(x2, y2, x2 + 4, y2, 3), { type: 'mouse', sansRelache: true })
        await page.keyboard.press('Escape')
        await frame(page, 2)
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x2 + 80, y: y2 + 80, button: 'left', buttons: 1, pointerType: 'mouse' })
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2 + 80, y: y2 + 80, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })
        await frame(page, 2)
        j.cas('(F) Échap pendant le glisser : panneau fermé, rien de détaché ensuite', 'fermé · dock', { ouvert: await estOuvert(page), det: await detachee() },
          !(await estOuvert(page)) && !(await detachee()))
      })

      /* ───────── (O) autres onglets ───────── */
      await section(j, '(O)', async () => {
        await panneau(page, true)
        const debords = []
        for (const i of [1, 2, 3, 4]) {
          await onglet(page, i)
          debords.push(await page.evaluate(() => {
            const host = document.getElementById('palette')
            const hr = host.getBoundingClientRect()
            const cs = getComputedStyle(host)
            const droite = hr.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight)
            const gauche = hr.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft)
            // Hors du corps, le contenu de 336 borne ; DANS le corps, c'est la
            // boîte qui défile (étendue au liseré, leçon n°207) — un bouton actif
            // grossi de 15 % y reste visible et atteignable.
            const corps = host.querySelector('.cc-corps')
            const cr = corps.getBoundingClientRect()
            const els = [...host.querySelectorAll('#selecteur-couleur *')].filter((e) => e !== corps && e.getClientRects().length > 0 && !e.classList.contains('cc-poignee'))
            const dehors = els.filter((e) => {
              const r = e.getBoundingClientRect()
              const [g, d] = corps.contains(e) ? [cr.left, cr.right] : [gauche, droite]
              return r.width > 0 && (r.right > d + 0.75 || r.left < g - 0.75)
            })
            return { onglet: document.querySelector('#selecteur-couleur .cc-onglets button.actif')?.textContent.trim(), dehors: dehors.slice(0, 3).map((e) => e.className || e.tagName), n: dehors.length, defile: corps.scrollWidth - corps.clientWidth, bas: hr.bottom <= innerHeight }
          }))
          await capture(page, `onglet-${i}`)
        }
        j.cas('(O) Classique, Harmonie, Valeur, Palettes : rien hors des 336, pas de défilement horizontal, panneau dans l’écran', '0 · 0 · oui',
          debords, debords.every((d) => d.n === 0 && d.defile <= 0 && d.bas))
        // Classique : picking du carré
        await onglet(page, 1)
        // Le CHAMP Classique : la toile entière en T3, la toile moins sa marge de
        // 10 depuis la T8 (`cc-champ`, réticule entier au bord). Sa hauteur est
        // le contrat de la T8 (banc:couleurs-t8) : ici, la largeur et le picking.
        const sv = await page.evaluate(() => {
          const c = [...document.querySelectorAll('#selecteur-couleur .cc-classique canvas')][0]
          const r = c.getBoundingClientRect()
          const m = c.classList.contains('cc-champ') ? 10 : 0
          return { x: r.left + m, y: r.top + m, w: r.width - 2 * m, h: r.height - 2 * m }
        })
        const h0 = hexToHsv(await couleurActive(page))[0]
        const [X, Y] = await cliquer(page, sv.x + sv.w * 0.7, sv.y + sv.h * 0.3)
        const eCl = hsvHex(h0, clamp01((X - sv.x) / sv.w), clamp01(1 - (Y - sv.y) / sv.h))
        j.cas('(O) Classique : champ de 336 de large, picking au bit', `336 · ${eCl}`, { sv, lu: await couleurActive(page) }, proche(sv.w, 336) && (await couleurActive(page)) === eCl)
        // Harmonie : picking de la roue (Ø 296, R 146)
        await onglet(page, 2)
        const ro = await page.evaluate(() => { const c = document.querySelectorAll('#selecteur-couleur .cc-roue canvas')[1]; const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })
        const vH = hexToHsv(await couleurActive(page))[2]
        const [hx, hy] = await cliquer(page, ro.x + ro.w / 2 + 60, ro.y + ro.h / 2 + 50)
        const ccx = ro.x + ro.w / 2, ccy = ro.y + ro.h / 2
        const eH = hsvHex(teinteDAngle(Math.atan2(hy - ccy, hx - ccx)), clamp01(Math.hypot(hx - ccx, hy - ccy) / 146), vH)
        // Toile de 296 en T3, de 332 depuis la T8 (marge de 18 pour le réticule
        // primaire Ø 34) : la roue, elle, garde son rayon de 146 au centre.
        j.cas('(O) Harmonie : roue de rayon 146 centrée (toile 296 ou 332 avec sa marge), picking au bit', `296|332 · ${eH}`, { ro, lu: await couleurActive(page) },
          (proche(ro.w, 296) || proche(ro.w, 332)) && (await couleurActive(page)) === eH)
        // Valeur : l'hexadécimal applique
        await onglet(page, 3)
        const champ = page.locator('#selecteur-couleur input[title^="Code hexadécimal"]')
        const vis = await champ.isVisible()
        await champ.fill('#336699')
        await champ.press('Enter')
        await frame(page, 2)
        j.cas('(O) Valeur : le champ hexadécimal (seul champ hexa du panneau) applique', '#336699', { vis, lu: await couleurActive(page), n: await page.locator('#selecteur-couleur input[title^="Code hexadécimal"]').count() },
          vis && (await couleurActive(page)) === '#336699')
        await page.evaluate(() => document.activeElement?.blur())
        await onglet(page, 0)
      })

      j.cas('(S) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── texte à 160 % : les libellés d'onglets tiennent dans leur case ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '(X)', async () => {
        await page.click('#btn-actions')
        await page.click('#hub-tab-prefs')
        await reglerCurseurPreference(page, 'pref-echelle', 1.6)
        await page.keyboard.press('Escape')
        await frame(page, 2)
        await panneau(page, true)
        const lire = () => page.evaluate(() => [...document.querySelectorAll('#selecteur-couleur .cc-onglets button')].map((b) => {
          const s = b.querySelector('span') ?? b
          const r = s.getBoundingClientRect(), q = b.getBoundingClientRect()
          const h = document.getElementById('palette'), hs = getComputedStyle(h), hr = h.getBoundingClientRect()
          const droite = hr.right - parseFloat(hs.borderRightWidth) - parseFloat(hs.paddingRight)
          return { t: b.textContent.trim(), dedans: r.left >= q.left - 0.5 && r.right <= q.right + 0.5 && q.right <= droite + 0.5, taille: parseFloat(getComputedStyle(s).fontSize), w: Math.round(r.width), case: Math.round(q.width), g: r.left, d: r.right, y: Math.round(q.top) }
        }))
        const l = await lire()
        // Deux libellés voisins sur la MÊME ligne : au moins 4 px entre eux.
        const espaces = l.slice(1).map((x, i) => (x.y === l[i].y ? x.g - l[i].d : null))
        j.cas('(X) texte à 160 % : libellés à 11 × 1,6, chacun dans sa case, ≥ 4 px entre voisins, la barre dans le contenu', 'dedans · 17,6 px · ≥ 4', { l: l.map((x) => [x.t, x.w, x.case, x.y]), espaces },
          l.length === 5 && l.every((x) => x.dedans && proche(x.taille, 17.6, 0.2)) && espaces.every((e) => e === null || e >= 3.5))
        // CONTRE-PREUVE : des cases interdites de s'élargir au libellé. Elle vise
        // le mécanisme de la barre à onglets ÉGAUX : sur un arbre sans elle (les
        // pilules enroulées d'avant), elle n'a rien à saboter.
        if (!(await page.evaluate(() => document.querySelector('#selecteur-couleur .cc-onglets')?.getAttribute('role') === 'tablist'))) {
          j.nonJoue('CONTRE-PREUVE — cases sans `min-width` à 160 %', 'barre d’onglets d’avant la tranche (pas de tablist) : rien à saboter')
        } else {
          const sab = await page.addStyleTag({ content: '#selecteur-couleur .cc-onglets button { min-width: 0 !important }' })
          await frame(page, 2)
          const ls = await lire()
          j.cas('CONTRE-PREUVE — cases sans `min-width` à 160 %, libellés lus « dedans »', 'tous dedans', ls.map((x) => [x.t, x.w, x.case]), ls.length === 5 && ls.every((x) => x.dedans), { contrePreuve: true })
          await sab.evaluate((e) => e.remove())
        }
        await capture(page, 'texte160')
      })
      j.cas('(X) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── largeur étroite : le panneau tient ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: ETROIT[0], h: ETROIT[1], query: '?seed=1' })
    try {
      await section(j, '(N)', async () => {
        await panneau(page, true)
        for (const i of [0, 1, 2, 3, 4]) {
          await onglet(page, i)
          if (i === 0 || i === 2) await capture(page, `etroit-onglet-${i}`)
        }
        await onglet(page, 0)
        const r = await page.evaluate(() => {
          const h = document.getElementById('palette').getBoundingClientRect()
          const o = document.querySelector('#selecteur-couleur .cc-onglets').getBoundingClientRect()
          return { l: h.left, r: h.right, t: h.top, b: h.bottom, ob: o.bottom, w: innerWidth, hh: innerHeight }
        })
        j.cas(`(N) ${ETROIT[0]} × ${ETROIT[1]} : panneau dans la fenêtre, onglets visibles`, 'dedans', r, r.l >= 0 && r.r <= r.w && r.b <= r.hh && r.ob <= r.hh)
      })
      j.cas('(N) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── COÛT A/B — tours alternés base/patch ───────── */
  if (TEMOIN === null) {
    j.note('coût A/B non joué : ENCRE_TEMOIN absent')
  } else {
    const espion = () => {
      window.__cout = { degrades: 0, msMove: 0 }
      // Le temps PASSÉ dans les écouteurs `pointermove` (JS + enregistrement
      // des commandes de dessin 2D), posés avant tout script de l'app.
      const ajouter = EventTarget.prototype.addEventListener
      const enveloppes = new WeakMap()
      EventTarget.prototype.addEventListener = function (type, f, o) {
        if (type !== 'pointermove' || typeof f !== 'function') return ajouter.call(this, type, f, o)
        let g = enveloppes.get(f)
        if (g === undefined) {
          g = function (...a) { const t = performance.now(); try { return f.apply(this, a) } finally { window.__cout.msMove += performance.now() - t } }
          enveloppes.set(f, g)
        }
        return ajouter.call(this, type, g, o)
      }
      const retirer = EventTarget.prototype.removeEventListener
      EventTarget.prototype.removeEventListener = function (type, f, o) {
        return retirer.call(this, type, (type === 'pointermove' && enveloppes.get(f)) || f, o)
      }
      const P = CanvasRenderingContext2D.prototype
      for (const m of ['createLinearGradient', 'createRadialGradient', 'createConicGradient']) {
        const f = P[m]
        if (typeof f !== 'function') continue
        P[m] = function (...a) { window.__cout.degrades++; return f.apply(this, a) }
      }
    }
    const res = { base: { degParPas: [], msParPas: [], pendantTrait: 0, pendantTraitCompagnon: 0, finTraitCompagnon: [], classique: [], traitsPoses: [] }, patch: { degParPas: [], msParPas: [], pendantTrait: 0, pendantTraitCompagnon: 0, finTraitCompagnon: [], classique: [], traitsPoses: [] } }
    for (let t = 0; t < TOURS; t++) {
      for (const [nom, url] of t % 2 === 0 ? [['base', TEMOIN], ['patch', BASE]] : [['patch', BASE], ['base', TEMOIN]]) {
        for (const compagnon of [false, true]) {
          const { page, cdp, fermer } = await ouvrir({
            base: url, w: W, h: H, query: '?seed=1', init: espion,
          })
          try {
            if (compagnon) {
              // À DROITE : le trait mesuré passe à gauche, jamais sur la fenêtre.
              await page.evaluate(() => localStorage.setItem('encre-couleur-fenetre-v1', JSON.stringify({ detache: true, x: 1040, y: 60 })))
              await page.reload({ waitUntil: 'load' })
              await page.waitForFunction(() => window.__encre)
            }
            await choisirOutil(page, 'pinceau')
            await panneau(page, true)
            await page.locator('#selecteur-couleur .cc-onglets button').nth(0).click()
            await frame(page, 3)
            const rect = await page.evaluate(() => { const c = document.querySelector('#selecteur-couleur .cc-vue > .cc-roue canvas'); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width } })
            const cx = rect.x + rect.w / 2, cy = rect.y + rect.w / 2
            const ra = rect.w > 250 ? 128 : 89
            const pts = []
            for (let i = 0; i <= 40; i++) { const a = -Math.PI / 2 + (i / 40) * Math.PI * 1.5; pts.push([cx + Math.cos(a) * ra, cy + Math.sin(a) * ra, 0.5]) }
            await page.evaluate(() => { window.__cout.degrades = 0; window.__cout.msMove = 0 })
            await geste(cdp, pts, { type: 'mouse' })
            const { degrades: deg, msMove: ms } = await page.evaluate(() => window.__cout)
            if (!compagnon) {
              res[nom].degParPas.push(deg / 40)
              res[nom].msParPas.push(ms / 40)
              // Pour mémoire : le carré Classique (hors tranche, peint par
              // bandes à chaque dessin) passe de 200 à 336 de large.
              await page.locator('#selecteur-couleur .cc-onglets button').nth(1).click()
              await frame(page, 2)
              const sv = await page.evaluate(() => { const c = document.querySelector('#selecteur-couleur .cc-classique canvas'); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })
              const ptsSv = []
              for (let i = 0; i <= 40; i++) ptsSv.push([sv.x + sv.w * (0.1 + 0.8 * i / 40), sv.y + sv.h * 0.5, 0.5])
              await page.evaluate(() => { window.__cout.degrades = 0; window.__cout.msMove = 0 })
              await geste(cdp, ptsSv, { type: 'mouse' })
              const cl = await page.evaluate(() => window.__cout)
              res[nom].classique.push([cl.degrades / 40, Number((cl.msMove / 40).toFixed(3))])
              await page.locator('#selecteur-couleur .cc-onglets button').nth(0).click()
              await panneau(page, false)
            }
            // un trait : aucun dégradé pendant ses mouvements (compteur relu
            // JUSTE avant le posé — le glisser Classique l'a remis à zéro)
            await frame(page, 3)
            const avantTrait = await page.evaluate(() => window.__cout.degrades)
            const n0 = await page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).length)
            const tr = segment(200, 560, 760, 640, 30, 0.7)
            await geste(cdp, tr, { type: 'pen', sansRelache: true })
            const pendant = await page.evaluate(() => window.__cout.degrades)
            await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 820, y: 640, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
            await frame(page, 3)
            const apres = await page.evaluate(() => window.__cout.degrades)
            const n1 = await page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).length)
            res[nom].traitsPoses.push(n1 - n0)
            if (compagnon) {
              res[nom].pendantTraitCompagnon += pendant - avantTrait
              res[nom].finTraitCompagnon.push(apres - pendant)
            } else res[nom].pendantTrait += pendant - avantTrait
          } finally {
            await fermer()
          }
        }
      }
    }
    const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length === 0 ? null : s[Math.floor(s.length / 2)] }
    j.note(`glisser de 40 pas sur l’anneau, ${TOURS} tours alternés : base ${med(res.base.degParPas)?.toFixed(1)} dégradés/pas, ${med(res.base.msParPas)?.toFixed(3)} ms/pas dans les pointermove · patch ${med(res.patch.degParPas)?.toFixed(1)} dégradés/pas, ${med(res.patch.msParPas)?.toFixed(3)} ms/pas (séries base ${JSON.stringify(res.base.msParPas.map((x) => +x.toFixed(3)))} · patch ${JSON.stringify(res.patch.msParPas.map((x) => +x.toFixed(3)))})`)
    j.note(`pour mémoire, glisser de 40 pas sur le carré Classique [dégradés/pas, ms/pas dans les pointermove] : base ${JSON.stringify(res.base.classique)} · patch ${JSON.stringify(res.patch.classique)}`)
    j.note(`fin d’un trait, compagnon ouvert (Historique + redessin) : dégradés base ${JSON.stringify(res.base.finTraitCompagnon)} · patch ${JSON.stringify(res.patch.finTraitCompagnon)}`)
    j.cas('COÛT — glisser sur l’anneau : 0 dégradé recréé par pas (patch)', '0', res.patch.degParPas, res.patch.degParPas.every((d) => d === 0))
    j.cas('COÛT — prémisse : chaque trait mesuré est POSÉ sur la toile (+1)', 'tous 1', { base: res.base.traitsPoses, patch: res.patch.traitsPoses },
      [...res.base.traitsPoses, ...res.patch.traitsPoses].every((n) => n === 1))
    j.cas('COÛT — aucun dégradé pendant un tracé, rattaché ET compagnon ouvert (base et patch)', '0 · 0', { base: [res.base.pendantTrait, res.base.pendantTraitCompagnon], patch: [res.patch.pendantTrait, res.patch.pendantTraitCompagnon] },
      res.base.pendantTrait === 0 && res.patch.pendantTrait === 0 && res.base.pendantTraitCompagnon === 0 && res.patch.pendantTraitCompagnon === 0)
    j.cas('COÛT — base : le glisser sur l’anneau recuit le carré (prémisse de l’A/B)', '> 0', res.base.degParPas, res.base.degParPas.every((d) => d > 0))
  }
})
