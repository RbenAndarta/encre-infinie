/**
 * BANC DES CALQUES À L'ÉCHELLE (bloc 7, Calques T1) — le panneau Calques passe à
 * l'échelle de Procreate (`docs/ui-procreate/2-calques-couleurs.md` § A1, A2, A6
 * visuel) : en-tête de 48 px, chevron rond, « ＋ » sans fond, liste et fond dans
 * leurs plaques, rangées de 56, vignettes 68 × 44 (bitmap 136 × 88), et les
 * pastilles d'état (S, α, A, ≈, 🔒) remplacées par un SOUS-LIBELLÉ de mots
 * cliquables.
 *
 * Par les vrais contrôles, Chrome headless, lu AU RENDU (rects, styles calculés)
 * et au DOCUMENT (`__encre.stack`) :
 *  (E) EN-TÊTE — 48 px, « Calques » 22/600, chevron Ø 18 gris (cliquable depuis
 *      la T6 : il ouvre le menu de lot), son glyphe au trait ; « ＋ » dernier bouton, glyphe 20, fond transparent,
 *      zone 32 ; plus de pilule « Sélection : N » ;
 *  (P) PLAQUES — la liste dans une plaque (fond non transparent, rayon 10), le
 *      fond dans la sienne 8 px dessous, libellé « Couleur de fond » ;
 *  (R) RANGÉE — 56 px, vignette 68 × 44 à 10-11 px du bord, toile 136 × 88,
 *      12 px jusqu'au texte, nom 14/500, lettre en colonne de 28 alignée de
 *      rangée en rangée, case de 22 dans une zone de 32 ;
 *  (S) SOUS-LIBELLÉ — les six états dans l'ordre de la spec, 11/400, joints par
 *      « · » ; cadenas SVG 14 si verrouillé ; aucune pastille, aucun emoji ;
 *      absent d'une rangée sans état ; tous ses mots VISIBLES dans le panneau
 *      même quand ils passent à la ligne ; 75 % de blanc sur la rangée active ;
 *  (C) CLIC — chaque mot, cliqué à la souris, désactive SON état au document,
 *      disparaît, et ne change pas le calque actif ;
 *  (M) SÉLECTION MULTIPLE — ⌘clic : chevron bleu chiffré (2, puis 3) ; depuis la
 *      T6, plus de pilule « Grouper » (elle est dans le menu de lot) et la SORTIE
 *      est « Tout désélectionner », dans le menu qu'ouvre le chevron ;
 *  (H) MASQUÉ — nom et vignette à 38 %, sous-libellé à pleine opacité (ses mots
 *      sont des sorties), et son mot marche ;
 *  (G) GROUPE (A6) — entête 40 px sans fond ni pointillé, vignette 68 × 28
 *      (toile 136 × 56 replié), dossier SVG déplié, chevron SVG dans la colonne
 *      de la lettre (zone ≥ 28), tourné en › replié ; le clic RÉEL sur le
 *      chevron replie puis déplie ;
 *  (S′) « Écrêté » survit au Solo (posé, retiré, Solo d'un autre) ; à 400 px de
 *      large, aucune ligne du sous-libellé ne commence par « · » ;
 *  (M′) un calque secondaire SURVOLÉ garde son aplat bleu ;
 *  (V) VIGNETTE — l'extraction GPU se plafonne à 136 px de large (88 avant), et
 *      aucune n'a lieu PENDANT un tracé.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : en-tête forcé à 40 px ; mot
 * privé de son écouteur ; chevron lu « multi » sans sélection multiple ; vignette
 * forcée à 44 px ; extraction lue contre 88 px de large ; « · » posé en tête du
 * sous-libellé ; ancienne règle de survol réinjectée ; chevron sans écouteur.
 *
 * ROUGE SUR LA BASE (2bf32b9) : en-tête 38, pas de chevron ni de plaques,
 * rangées 46, vignette 44 × 30, pastilles au lieu du sous-libellé.
 *
 * COÛT (optionnel) : `ENCRE_TEMOIN=<url de la base>` joue en plus, en tours
 * ALTERNÉS base/patch, la cuisson des vignettes d'un document à cinq calques
 * (durée de `updateThumbs` quand il extrait, et extractions pendant un tracé).
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296/ npm run banc:calques-echelle
 *   ENCRE_CAPTURES=dossier ENCRE_ETIQUETTE=patch …   captures sombre + clair
 *   ENCRE_TEMOIN=http://127.0.0.1:4295/ ENCRE_TOURS=4 …   coût A/B
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { mkdirSync } from 'node:fs'
import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-calques-echelle')
if (new URL(BASE).port === '7331') throw new Error('banc-calques-echelle : port protégé')
const TEMOIN = process.env.ENCRE_TEMOIN ?? null
if (TEMOIN !== null) refuserPortProtege(TEMOIN, 'banc-calques-echelle (témoin)')
const TOURS = Number(process.env.ENCRE_TOURS ?? 4)
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
const ETIQUETTE = process.env.ENCRE_ETIQUETTE ?? 'sous-test'
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })
const W = 1320
const H = 840
const ORDRE = ['solo', 'verrou', 'alpha', 'assiste', 'ecrete', 'effet']
const MOTS = ['Solo', 'Verrouillé', 'Verrou alpha', 'Assisté', 'Écrêté', 'Effet']

/* ─────────────────────────── outillage ─────────────────────────── */

const proche = (a, b, tol = 0.6) => typeof a === 'number' && Math.abs(a - b) <= tol

const ouvertCalques = (page) => page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
async function panneau(page, veut) {
  for (let i = 0; i < 3 && (await ouvertCalques(page)) !== veut; i++) {
    await page.click('#btn-calques')
    await page.waitForTimeout(140)
  }
  if ((await ouvertCalques(page)) !== veut) throw new Error(`le panneau Calques refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  await frame(page, 2)
}

/** Un trait au pinceau sur le calque ACTIF, panneau fermé (il couvre la droite). */
async function tracer(page, cdp, x0, y0, x1, y1) {
  await panneau(page, false)
  const pts = segment(x0, y0, x1, y1, 24, 0.8)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
}

/** Le document des calques, lu à la pile. */
const doc = (page) =>
  page.evaluate(() => {
    const s = window.__encre.stack
    return {
      actif: s.activeId,
      solo: s.soloId,
      secondary: [...s.secondary],
      calques: s.layers().map((l) => ({
        id: l.id, nom: l.name, rang: s.orderIndex(l.id), visible: l.visible, locked: l.locked === true,
        alpha: l.alphaLock === true, assiste: l.assisted === true, clip: l.clip === true, fx: s.fxActifs(l.id).length,
      })),
    }
  })

const rangee = (rang) => `#calques .rangée[data-stack="${rang}"]:not(.groupe)`

/** Ce que le panneau montre, lu AU RENDU. */
const lirePanneau = (page) =>
  page.evaluate(() => {
    const host = document.getElementById('calques')
    const cs = (e, p) => (e === null ? null : getComputedStyle(e, p ?? null))
    const boite = (e) => {
      if (e === null || e.getClientRects().length === 0) return null
      const r = e.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }
    }
    const opaciteEff = (e) => {
      let o = 1
      for (let a = e; a && a !== document.body; a = a.parentElement) o *= Number(getComputedStyle(a).opacity)
      return o
    }
    const entete = host.querySelector('.entete')
    const titre = entete?.querySelector('span') ?? null
    const boutons = entete === null ? [] : [...entete.querySelectorAll('button')]
    const lot = entete?.querySelector('.lot') ?? null
    const ajout = boutons[boutons.length - 1] ?? null
    const liste = host.querySelector('.rangées')
    const pied = host.querySelector('.pied')
    const fond = host.querySelector('.rangée.fond')
    const rangees = [...host.querySelectorAll('.rangées > .rangée[data-stack]:not(.groupe)')].map((r) => {
      const vig = r.querySelector('.vignette')
      const cv = vig?.querySelector('canvas') ?? null
      const nom = r.querySelector('.nom')
      const sl = r.querySelector('.sous-libelle')
      const blend = r.querySelector('.blend')
      const cas = r.querySelector(':scope > input[type="checkbox"]')
      const avant = cs(cas, '::before')
      const cad = r.querySelector('.cadenas')
      const mots = sl === null ? [] : [...sl.querySelectorAll('.etat')]
      return {
        rang: Number(r.dataset.stack),
        classes: [...r.classList],
        boite: boite(r),
        vig: boite(vig),
        toile: cv === null ? null : [cv.width, cv.height],
        nom: nom === null ? null : { t: nom.textContent, fs: cs(nom).fontSize, fw: cs(nom).fontWeight, b: boite(nom), op: opaciteEff(nom) },
        vigOp: vig === null ? null : opaciteEff(vig),
        sl: sl === null ? null : {
          fs: cs(sl).fontSize, fw: cs(sl).fontWeight, couleur: cs(sl).color, op: opaciteEff(sl), b: boite(sl),
          seps: [...sl.querySelectorAll('.sep')].map((x) => x.textContent),
          mots: mots.map((m) => ({ cle: m.dataset.etat, t: m.textContent, b: boite(m), bouton: m.tagName === 'BUTTON', titre: m.title })),
        },
        blend: boite(blend),
        cas: boite(cas),
        casAvant: avant === null ? null : [parseFloat(avant.width), parseFloat(avant.height)],
        cadenas: cad === null ? null : { svg: cad.querySelector('svg') !== null, b: boite(cad.querySelector('svg')) },
        pastilles: r.querySelectorAll('.mini-solo, .mini-alock').length,
      }
    })
    const groupes = [...host.querySelectorAll('.rangée.groupe')].map((g) => ({
      dossierSvg: g.querySelector('.dossier svg') !== null,
      dossierTexte: g.querySelector('.dossier')?.textContent ?? null,
      dossierEncre: (() => { const x = g.querySelector('.dossier'); return x === null ? null : [getComputedStyle(x).color, getComputedStyle(x).backgroundColor] })(),
      toile: (() => { const c = g.querySelector('.vignette canvas'); return c === null ? null : [c.width, c.height] })(),
      boite: boite(g),
      fond: getComputedStyle(g).backgroundColor,
      bordure: getComputedStyle(g).borderTopStyle,
      vig: boite(g.querySelector('.vignette')),
      pli: (() => {
        const b = g.querySelector('.pli')
        if (b === null) return null
        const svg = b.querySelector('svg')
        return { b: boite(b), svg: svg !== null, texte: b.textContent.trim(), tourne: svg === null ? null : getComputedStyle(svg).transform, ordre: [...g.children].indexOf(b), enfants: g.children.length }
      })(),
    }))
    const lb = boite(liste)
    const pb = boite(pied)
    return {
      panneau: boite(host),
      entete: { b: boite(entete), titre: titre?.textContent ?? null, fs: cs(titre)?.fontSize, fw: cs(titre)?.fontWeight },
      lot: lot === null ? null : {
        b: boite(lot), disabled: lot.disabled, multi: lot.classList.contains('multi'), texte: lot.textContent,
        svg: lot.querySelector('svg') !== null, fond: cs(lot).backgroundColor, titre: lot.title,
      },
      ajout: ajout === null ? null : { t: ajout.textContent.trim(), b: boite(ajout), fs: cs(ajout).fontSize, fond: cs(ajout).backgroundColor },
      pilules: boutons.filter((b) => b.getClientRects().length > 0).map((b) => b.textContent.trim()),
      liste: lb === null ? null : { b: lb, fond: cs(liste).backgroundColor, rayon: cs(liste).borderTopLeftRadius },
      pied: pb === null ? null : { b: pb, fond: cs(pied).backgroundColor, rayon: cs(pied).borderTopLeftRadius, ecart: lb === null ? null : pb.y - lb.b },
      fond: fond?.querySelector('.nom')?.textContent ?? null,
      rangees,
      groupes,
      emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(host.textContent ?? ''),
    }
  })

/** Charge en BLEU d'une couleur calculée `rgb(a)` : b − (r+g)/2, pondéré par
 * l'alpha (leçon 156 : c'est la teinte qui sépare allumé et éteint). */
const bleu = (c) => {
  const m = /rgba?\(([^)]+)\)/.exec(c ?? '')
  if (m === null) return 0
  const [r, g, b, a = 1] = m[1].split(',').map(Number)
  return (b - (r + g) / 2) * a
}
/** Contraste WCAG de l'encre d'un glyphe (composée sur son fond opaque). */
const rgba = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c ?? ''); if (m === null) return null; const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1] }
const contraste = (encre, fond) => {
  const e = rgba(encre)
  const f = rgba(fond)
  if (e === null || f === null || f[3] < 1) return 0
  const lum = (c) => { const l = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] }
  const comp = [0, 1, 2].map((i) => e[i] * e[3] + f[i] * (1 - e[3]))
  const [a, b] = [lum(comp), lum(f)].sort((x, y) => y - x)
  return (a + 0.05) / (b + 0.05)
}
const alpha = (c) => {
  const m = /rgba?\(([^)]+)\)/.exec(c ?? '')
  if (m === null) return 0
  const p = m[1].split(',').map(Number)
  return p.length > 3 ? p[3] : 1
}

/** Espion des extractions de vignettes : largeur des toiles rendues, et durée
 * de chaque `updateThumbs` qui a extrait (le coût que la T1 multiplie). */
const installerEspion = (page) =>
  page.evaluate(() => {
    const s = window.__encre.stack
    const ex = s.renderer.extract
    const brut = ex.canvas.bind(ex)
    const e = { largeurs: [], durees: [], extractions: 0 }
    ex.canvas = (o) => {
      const c = brut(o)
      e.extractions++
      e.largeurs.push(c.width)
      return c
    }
    const ut = s.updateThumbs.bind(s)
    s.updateThumbs = (...a) => {
      const n0 = e.extractions
      const t0 = performance.now()
      ut(...a)
      if (e.extractions > n0) e.durees.push(performance.now() - t0)
    }
    window.__espionVignettes = e
  })
const espion = (page) => page.evaluate(() => ({ ...window.__espionVignettes, largeurs: [...window.__espionVignettes.largeurs], durees: [...window.__espionVignettes.durees] }))

/** Un document à CINQ calques encrés (rangs 0-4), le calque du bas actif. */
async function cinqCalques(page, cdp) {
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 14)
  await tracer(page, cdp, 200, 200, 640, 260)
  for (let k = 1; k < 5; k++) {
    await page.evaluate(() => window.__encre.layerHooks.onAdd())
    await page.waitForTimeout(80)
    await tracer(page, cdp, 200 + 30 * k, 260 + 70 * k, 700, 300 + 60 * k)
  }
  const d = await doc(page)
  if (d.calques.length !== 5) throw new Error(`prémisse : ${d.calques.length} calque(s) au lieu de 5`)
  return d.calques.sort((a, b) => a.rang - b.rang).map((c) => c.id)
}

async function capture(page, nom) {
  if (CAPTURES === null) return
  await panneau(page, true)
  await page.waitForTimeout(700) // vignettes : une par 400 ms au plus
  await frame(page, 3)
  const el = await page.$('#calques')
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

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('CALQUES À L’ÉCHELLE (bloc 7, Calques T1)', async (j) => {
  /* ───────── (E) (P) (R) — un calque ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '(E)(P)(R) un calque', async () => {
        await choisirOutil(page, 'pinceau')
        await reglerTaille(page, 14)
        await tracer(page, cdp, 200, 300, 700, 380)
        await panneau(page, true)
        await page.waitForTimeout(900)
        const p = await lirePanneau(page)
        const e = p.entete
        j.cas('(E) en-tête de 48 px, « Calques » 22/600', '48 · Calques · 22px · 600',
          { h: e.b?.h, titre: e.titre, fs: e.fs, fw: e.fw }, proche(e.b?.h, 48) && e.titre === 'Calques' && e.fs === '22px' && e.fw === '600')
        j.cas('(E) chevron rond Ø 18, gris, glyphe au trait (aucun calque secondaire) — cliquable : il ouvre le menu de lot (T6)', 'Ø 18 · gris · actif · svg',
          p.lot === null ? 'absent' : { w: p.lot.b?.w, h: p.lot.b?.h, disabled: p.lot.disabled, multi: p.lot.multi, svg: p.lot.svg, bleu: bleu(p.lot.fond) },
          p.lot !== null && proche(p.lot.b?.w, 18) && proche(p.lot.b?.h, 18) && !p.lot.disabled && !p.lot.multi && p.lot.svg && bleu(p.lot.fond) < 10 && alpha(p.lot.fond) > 0)
        j.cas('(E) le chevron colle au titre (6 px) et le « ＋ » est le dernier bouton, à droite', 'écart 6 · ＋ au bord droit',
          { ecart: p.lot === null ? null : p.lot.b.x - (await page.evaluate(() => document.querySelector('#calques .entete span').getBoundingClientRect().right)), ajout: p.ajout?.t, bord: p.ajout === null ? null : p.panneau.r - p.ajout.b.r },
          p.lot !== null && proche(p.lot.b.x - (await page.evaluate(() => document.querySelector('#calques .entete span').getBoundingClientRect().right)), 6, 1) && p.ajout?.t === '＋' && p.panneau.r - p.ajout.b.r < 16)
        j.cas('(E) « ＋ » : glyphe 20, SANS fond, zone 32', '20px · fond transparent · 32×32',
          p.ajout === null ? 'absent' : { fs: p.ajout.fs, fond: p.ajout.fond, w: p.ajout.b?.w, h: p.ajout.b?.h },
          p.ajout !== null && p.ajout.fs === '20px' && alpha(p.ajout.fond) === 0 && proche(p.ajout.b?.w, 32) && proche(p.ajout.b?.h, 32))
        j.cas('(E) plus de pilule « Sélection : N » ; seuls le chevron et « ＋ » sont rendus au repos', '[chevron, ＋]', p.pilules,
          p.pilules.length === 2 && p.pilules[1] === '＋' && !p.pilules.some((t) => /Sélection/.test(t)))
        j.cas('(P) la liste vit dans une PLAQUE (fond non transparent, rayon 10)', 'fond α > 0 · 10px',
          p.liste, p.liste !== null && alpha(p.liste.fond) > 0 && p.liste.rayon === '10px')
        j.cas('(P) le fond dans SA plaque, 8 px sous la liste, libellé « Couleur de fond »', 'plaque 10px · écart 8 · Couleur de fond',
          { pied: p.pied, fond: p.fond }, p.pied !== null && alpha(p.pied.fond) > 0 && p.pied.rayon === '10px' && proche(p.pied.ecart, 8) && p.fond === 'Couleur de fond')
        const r = p.rangees[0]
        j.cas('(R) rangée de 56 px', 56, r?.boite?.h, proche(r?.boite?.h, 56))
        j.cas('(R) vignette 68 × 44, à 10-11 px du bord de la rangée, toile 136 × 88', '68×44 · 10-11 · 136×88',
          { vig: r?.vig, bord: r === undefined ? null : r.vig.x - r.boite.x, toile: r?.toile },
          r !== undefined && proche(r.vig?.w, 68) && proche(r.vig?.h, 44) && r.vig.x - r.boite.x >= 9.5 && r.vig.x - r.boite.x <= 11.5 && r.toile?.[0] === 136 && r.toile?.[1] === 88)
        j.cas('(R) 12 px de la vignette au nom ; nom 14/500', '12 · 14px · 500',
          { ecart: r === undefined ? null : r.nom.b.x - r.vig.r, fs: r?.nom?.fs, fw: r?.nom?.fw },
          r !== undefined && proche(r.nom.b.x - r.vig.r, 12) && r.nom.fs === '14px' && r.nom.fw === '500')
        j.cas('(R) lettre en colonne de 28 ; 8 px puis case 22 dans une zone 32', '28 · 8 · 32 · 22',
          { lettre: r?.blend?.w, ecart: r === undefined ? null : r.cas.x - r.blend.r, zone: r?.cas?.w, caseVue: r?.casAvant },
          r !== undefined && proche(r.blend?.w, 28) && proche(r.cas.x - r.blend.r, 8) && proche(r.cas?.w, 32) && proche(r.cas?.h, 32) && proche(r.casAvant?.[0], 22) && proche(r.casAvant?.[1], 22))
        j.cas('(S) une rangée sans état n’a PAS de sous-libellé', 'absent', r?.sl === null ? 'absent' : r?.sl, r !== undefined && r.sl === null)
        await capture(page, '1-calque')

        /* contre-preuves sur ce décor */
        await page.evaluate(() => { document.querySelector('#calques .entete').style.height = '40px' })
        const h40 = (await lirePanneau(page)).entete.b?.h
        j.cas('CONTRE-PREUVE — en-tête forcé à 40 px lu contre 48', 48, h40, proche(h40, 48), { contrePreuve: true })
        await page.evaluate(() => { document.querySelector('#calques .entete').style.height = '' })
        await page.evaluate(() => { document.querySelector('#calques .rangée[data-stack] .vignette').style.width = '44px' })
        const v44 = (await lirePanneau(page)).rangees[0]?.vig?.w
        j.cas('CONTRE-PREUVE — vignette forcée à 44 px lue contre 68', 68, v44, proche(v44, 68), { contrePreuve: true })
        await page.evaluate(() => { document.querySelector('#calques .rangée[data-stack] .vignette').style.width = '' })
      })
      j.cas('(E) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── (S) (C) (M) (H) (G) (V) — cinq calques, un groupe, des états ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '(S)(C)(M)(H)(G)(V) cinq calques', async () => {
        await installerEspion(page)
        const ids = await cinqCalques(page, cdp)
        // (V) aucune extraction PENDANT un tracé : le geste est laissé en cours.
        await panneau(page, false)
        const e0 = await espion(page)
        const pts = segment(260, 700, 760, 720, 40, 0.8)
        await geste(cdp, pts.slice(0, 30), { type: 'pen', sansRelache: true })
        await page.waitForTimeout(900)
        await frame(page, 6)
        const e1 = await espion(page)
        await geste(cdp, pts.slice(30), { type: 'pen' })
        await frame(page, 3)
        j.cas('(V) aucune extraction de vignette PENDANT un tracé (900 ms pointe posée)', 0, e1.extractions - e0.extractions, e1.extractions === e0.extractions)
        await page.waitForTimeout(1200)
        await frame(page, 4)
        const e2 = await espion(page)
        const larg = e2.largeurs.slice(e1.largeurs.length)
        j.cas('(V) l’extraction se plafonne à 136 px de large (contenu large, après le lâcher)', 'max = 136', larg,
          larg.length > 0 && Math.max(...larg) === 136)
        j.cas('CONTRE-PREUVE — la même extraction lue contre 88 px', 'max = 88', larg, larg.length > 0 && Math.max(...larg) === 88, { contrePreuve: true })

        // Groupe des rangs 3 et 4 ; tous les états sur le rang 1 ; Verrou alpha sur le rang 2, masqué.
        const [b0, b1, b2, b3, b4] = ids
        await page.evaluate(([a, b]) => window.__encre.layerHooks.onGroupCreate([a, b]), [b3, b4])
        await page.evaluate(([x, y]) => {
          const E = window.__encre
          E.layerHooks.onSolo(x)
          E.layerHooks.onLayerLock(x)
          E.layerHooks.onAlphaLock(x)
          E.stack.setAssisted(x, true)
          E.layerHooks.onClip(x)
          E.stack.setFx(x, 'flou', { rayon: 6 })
          E.layerHooks.onAlphaLock(y)
          E.layerHooks.onToggleVisible(y)
          E.layerHooks.onActivate(x)
        }, [b1, b2])
        await panneau(page, true)
        await page.waitForTimeout(300)
        let d = await doc(page)
        const c1 = d.calques.find((c) => c.id === b1)
        if (!(d.solo === b1 && c1.locked && c1.alpha && c1.assiste && c1.clip && c1.fx === 1)) throw new Error(`prémisse des états : ${JSON.stringify({ solo: d.solo, c1 })}`)
        await capture(page, '5-calques-etats')
        let p = await lirePanneau(page)
        const rg = (rang) => p.rangees.find((x) => x.rang === rang)
        let r1 = rg(1)
        j.cas('(S) les SIX états, dans l’ordre de la spec, joints par « · »', MOTS.join(' · '),
          r1?.sl === null || r1 === undefined ? 'absent' : r1.sl.mots.map((m) => m.t).join(' · ') + ` (${r1.sl.seps.length} « · »)`,
          r1?.sl != null && r1.sl.mots.map((m) => m.cle).join() === ORDRE.join() && r1.sl.mots.map((m) => m.t).join() === MOTS.join() && r1.sl.seps.length === 5 && r1.sl.seps.every((s) => s === '·'))
        j.cas('(S) chaque mot est un BOUTON qui dit sa sortie', 'boutons · « cliquer pour … »', r1?.sl?.mots.map((m) => [m.bouton, /cliquer pour/.test(m.titre)]),
          r1?.sl != null && r1.sl.mots.every((m) => m.bouton && /cliquer pour/.test(m.titre)))
        j.cas('(S) sous-libellé 11/400 ; rangée ACTIVE : 75 % de blanc', '11px · 400 · rgba(255, 255, 255, 0.75)',
          r1?.sl == null ? 'absent' : { fs: r1.sl.fs, fw: r1.sl.fw, couleur: r1.sl.couleur, actif: r1.classes.includes('actif') },
          r1?.sl != null && r1.sl.fs === '11px' && r1.sl.fw === '400' && r1.classes.includes('actif') && r1.sl.couleur === 'rgba(255, 255, 255, 0.75)')
        j.cas('(S) les mots passent à la ligne sans se cacher : tous dans la rangée ET dans le panneau', 'chaque mot dedans · rangée > 56',
          r1?.sl == null ? 'absent' : { h: r1.boite.h, hors: r1.sl.mots.filter((m) => m.b === null || m.b.x < p.panneau.x || m.b.r > p.panneau.r || m.b.y < r1.boite.y || m.b.b > r1.boite.b).map((m) => m.t) },
          r1?.sl != null && r1.boite.h > 56 && r1.sl.mots.every((m) => m.b !== null && m.b.x >= p.panneau.x && m.b.r <= p.panneau.r && m.b.y >= r1.boite.y - 0.5 && m.b.b <= r1.boite.b + 0.5))
        j.cas('(S) cadenas SVG 14 sur la rangée verrouillée, absent ailleurs', 'svg 14×14 · un seul',
          { r1: r1?.cadenas, autres: p.rangees.filter((x) => x.rang !== 1 && x.cadenas !== null).length },
          r1?.cadenas?.svg === true && proche(r1.cadenas.b?.w, 14) && proche(r1.cadenas.b?.h, 14) && p.rangees.every((x) => x.rang === 1 || x.cadenas === null))
        j.cas('(S) plus AUCUNE pastille d’état ni emoji dans le panneau', '0 pastille · 0 emoji',
          { pastilles: p.rangees.reduce((n, x) => n + x.pastilles, 0), emoji: p.emoji }, p.rangees.every((x) => x.pastilles === 0) && !p.emoji)
        j.cas('(R) la LETTRE et la CASE en colonnes fixes, alignées de rangée en rangée', 'un seul x par colonne',
          { lettres: [...new Set(p.rangees.map((x) => Math.round(x.blend?.x ?? -1)))], cases: [...new Set(p.rangees.map((x) => Math.round(x.cas?.x ?? -1)))] },
          new Set(p.rangees.filter((x) => !x.classes.includes('membre') && !x.classes.includes('clippe')).map((x) => Math.round(x.blend.r))).size === 1 &&
            new Set(p.rangees.map((x) => Math.round(x.cas.r))).size === 1)
        const r2 = rg(2)
        j.cas('(H) masqué : nom et vignette à 38 %, sous-libellé à pleine opacité', '0.38 · 0.38 · 1',
          r2 === undefined ? 'absente' : { masque: r2.classes.includes('masque'), nom: r2.nom?.op, vig: r2.vigOp, sl: r2.sl?.op },
          r2 !== undefined && r2.classes.includes('masque') && proche(r2.nom?.op, 0.38, 0.01) && proche(r2.vigOp, 0.38, 0.01) && proche(r2.sl?.op, 1, 0.001))
        j.cas('(G) groupe déplié : dossier SVG, aucun emoji, LISIBLE sur un fond opaque (contraste ≥ 3)', 'svg · texte vide · ≥ 3', { ...p.groupes[0], contraste: contraste(...(p.groupes[0]?.dossierEncre ?? [])) },
          p.groupes.length === 1 && p.groupes[0].dossierSvg && (p.groupes[0].dossierTexte ?? '').trim() === '' && contraste(...p.groupes[0].dossierEncre) >= 3)

        // (G) A6 — l'entête de groupe à l'échelle de Procreate. Curseur hors du
        // panneau : le fond se lit au repos, pas au survol.
        await page.mouse.move(5, H - 5)
        await frame(page, 2)
        p = await lirePanneau(page)
        const gr = p.groupes[0]
        const colLettre = p.rangees.find((x) => !x.classes.includes('membre') && !x.classes.includes('clippe'))?.blend
        j.cas('(G) entête de groupe : 40 px, SANS fond à elle ni pointillé', '40 · fond α 0 · pas dashed',
          { h: gr?.boite?.h, fond: gr?.fond, bordure: gr?.bordure },
          gr !== undefined && proche(gr.boite?.h, 40) && alpha(gr.fond) === 0 && gr.bordure !== 'dashed')
        j.cas('(G) entête : vignette 68 × 28', '68×28', gr?.vig, gr !== undefined && proche(gr.vig?.w, 68) && proche(gr.vig?.h, 28))
        j.cas('(G) chevron SVG à DROITE, dans la colonne de la lettre (28), avant la case ; zone ≥ 28 × 28', 'svg · bord droit = lettre · avant-dernier · ≥ 28',
          { pli: gr?.pli, lettre: colLettre },
          gr?.pli != null && gr.pli.svg && gr.pli.texte === '' && colLettre != null && proche(gr.pli.b.r, colLettre.r, 1) &&
            gr.pli.ordre === gr.pli.enfants - 2 && gr.pli.b.w >= 28 && gr.pli.b.h >= 28)
        j.cas('(G) déplié : chevron ⌄, non tourné', 'none', gr?.pli?.tourne, gr?.pli?.tourne === 'none')

        // Écrêté et SOLO (garde) : le mot suit le DRAPEAU du document, que le
        // Solo ne retire pas (`isClipped` ignore `soloId`) — présent pendant le
        // Solo du calque, après sa sortie, et pendant le Solo d'un AUTRE calque.
        const motEcrete = async () => (await page.$(`${rangee(1)} .etat[data-etat="ecrete"]`)) !== null
        const ecSolo = await motEcrete()
        await page.evaluate((x) => window.__encre.layerHooks.onSolo(x), b1)
        await page.waitForTimeout(150)
        const soloRetire = (await doc(page)).solo === null
        const ecApres = await motEcrete()
        await page.evaluate((x) => window.__encre.layerHooks.onSolo(x), b0)
        await page.waitForTimeout(150)
        const soloAutre = (await doc(page)).solo === b0
        const ecAutre = await motEcrete()
        await page.evaluate((x) => window.__encre.layerHooks.onSolo(x), b0)
        await page.evaluate((x) => window.__encre.layerHooks.onSolo(x), b1)
        await page.waitForTimeout(150)
        j.cas('(S) « Écrêté » pendant le Solo du calque, après sa sortie, et pendant le Solo d’un autre', 'présent · présent · présent',
          { ecSolo, soloRetire, ecApres, soloAutre, ecAutre, soloRemis: (await doc(page)).solo === b1 },
          ecSolo && soloRetire && ecApres && soloAutre && ecAutre && (await doc(page)).solo === b1)

        // (S) à 400 px de large, les six états passent à la ligne : aucune ligne
        // ne commence par « · ».
        const lignesSl = () => page.evaluate((s) => {
          const sl = document.querySelector(`${s} .sous-libelle`)
          if (sl === null) return null
          const el = [...sl.querySelectorAll('.etat, .sep')].map((e) => { const r = e.getBoundingClientRect(); return { sep: e.classList.contains('sep'), t: e.textContent, x: r.x, y: r.y } })
          const lignes = []
          for (const e of el.sort((a, b) => a.y - b.y || a.x - b.x)) {
            const l = lignes.find((x) => Math.abs(x.y - e.y) < 4)
            if (l) l.el.push(e)
            else lignes.push({ y: e.y, el: [e] })
          }
          return lignes.map((l) => l.el.sort((a, b) => a.x - b.x).map((e) => e.t).join(' '))
        }, rangee(1))
        await page.setViewportSize({ width: 400, height: H })
        await page.waitForTimeout(300)
        if (!(await ouvertCalques(page))) await page.keyboard.press('l')
        await page.waitForTimeout(300)
        await frame(page, 3)
        const l400 = await lignesSl()
        j.cas('(S) 400 px : les six mots passent à la ligne, aucune ligne ne commence par « · »', '≥ 2 lignes · 6 mots · aucune « · » en tête', l400,
          l400 !== null && l400.length >= 2 && l400.join(' ').split(' ').filter((t) => t !== '·').join(' ') === MOTS.join(' ') && l400.every((l) => !l.startsWith('·')))
        await capture(page, '400-etats')
        await page.evaluate((s) => { const sl = document.querySelector(`${s} .sous-libelle`); const sep = sl?.querySelector('.sep'); if (sep) sl.prepend(sep) }, rangee(1))
        const lSab = await lignesSl()
        j.cas('CONTRE-PREUVE — un « · » posé en tête du sous-libellé, lu « aucune ligne ne commence par · »', 'aucune', lSab,
          lSab !== null && lSab.every((l) => !l.startsWith('·')), { contrePreuve: true })
        // Refaire les rangées : réactiver l'actif ne notifie rien, on passe par un autre.
        const refaire = () => page.evaluate(([x, y]) => { window.__encre.layerHooks.onActivate(x); window.__encre.layerHooks.onActivate(y) }, [b0, b1])
        // Les CINQ états sans Solo (« Verrouillé » en tête) : un autre point de
        // coupure. Et, en TÉMOIN pour chaque jeu, la structure d'AVANT
        // (séparateurs en éléments flex libres), notée sans verdict : elle dit
        // si la largeur aurait mis un « · » en tête.
        const aplatir = () => page.evaluate((s) => { for (const b of document.querySelectorAll(`${s} .sous-libelle .etat-bloc`)) b.replaceWith(...b.childNodes) }, rangee(1))
        await refaire()
        await frame(page, 2)
        await aplatir()
        j.note(`six états, structure d’avant à 400 px : ${JSON.stringify(await lignesSl())}`)
        await page.evaluate((x) => window.__encre.layerHooks.onSolo(x), b1)
        await page.waitForTimeout(150)
        await frame(page, 2)
        const l5 = await lignesSl()
        j.cas('(S) 400 px, cinq états (sans Solo) : aucune ligne ne commence par « · »', '≥ 2 lignes · 5 mots · aucune « · » en tête', l5,
          l5 !== null && l5.length >= 2 && l5.join(' ').split(' ').filter((t) => t !== '·').join(' ') === MOTS.slice(1).join(' ') && l5.every((l) => !l.startsWith('·')))
        await aplatir()
        j.note(`cinq états, structure d’avant à 400 px : ${JSON.stringify(await lignesSl())}`)
        await page.evaluate((x) => window.__encre.layerHooks.onSolo(x), b1)
        await page.waitForTimeout(150)
        if ((await doc(page)).solo !== b1) throw new Error('prémisse : le Solo de b1 n’est pas revenu')
        await page.setViewportSize({ width: W, height: H })
        await refaire()
        await page.waitForTimeout(300)
        if (!(await ouvertCalques(page))) await panneau(page, true)
        await frame(page, 3)

        // (C) Rang 0 actif : un mot cliqué ne doit pas changer le calque actif.
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), b0)
        await page.waitForTimeout(150)
        p = await lirePanneau(page)
        r1 = rg(1)
        j.cas('(S) rangée NON active : sous-libellé gris (--texte-doux)', 'rgba(255, 255, 255, 0.6)', r1?.sl?.couleur, r1?.sl?.couleur === 'rgba(255, 255, 255, 0.6)')
        const lu = {
          solo: (dd) => dd.solo === b1,
          verrou: (dd) => dd.calques.find((c) => c.id === b1).locked,
          alpha: (dd) => dd.calques.find((c) => c.id === b1).alpha,
          assiste: (dd) => dd.calques.find((c) => c.id === b1).assiste,
          ecrete: (dd) => dd.calques.find((c) => c.id === b1).clip,
          effet: (dd) => dd.calques.find((c) => c.id === b1).fx > 0,
        }
        // CONTRE-PREUVE d'abord : le mot « Verrou alpha » privé de son écouteur ne désactive rien.
        const motSansEcouteur = await page.evaluate((s) => { const b = document.querySelector(`${s} .etat[data-etat="alpha"]`); b?.replaceWith(b.cloneNode(true)); return b !== null }, rangee(1))
        if (motSansEcouteur) await page.click(`${rangee(1)} .etat[data-etat="alpha"]`)
        await page.waitForTimeout(120)
        j.cas('CONTRE-PREUVE — un mot SANS écouteur, cliqué, lu « état désactivé »', 'alpha false', lu.alpha(await doc(page)), !lu.alpha(await doc(page)), { contrePreuve: true })
        await page.evaluate(() => window.__encre.layerHooks.onActivate(window.__encre.stack.activeId)) // refait les rangées
        for (const cle of ORDRE) {
          const sel = `${rangee(1)} .etat[data-etat="${cle}"]`
          const avant = await doc(page)
          if ((await page.$(sel)) === null) {
            j.cas(`(C) « ${cle} » — le mot existe`, 'présent', 'absent', false)
            continue
          }
          await page.click(sel)
          await page.waitForTimeout(150)
          await frame(page, 2)
          const apres = await doc(page)
          const resteMot = (await page.$(sel)) !== null
          j.cas(`(C) un clic sur « ${MOTS[ORDRE.indexOf(cle)]} » désactive SON état, le mot part, le calque actif ne change pas`,
            'état off · mot absent · actif inchangé', { avant: lu[cle](avant), apres: lu[cle](apres), mot: resteMot, actif: apres.actif === avant.actif },
            lu[cle](avant) && !lu[cle](apres) && !resteMot && apres.actif === avant.actif)
        }
        p = await lirePanneau(page)
        j.cas('(C) tous les états éteints : plus de sous-libellé ni de cadenas, rangée revenue à 56', 'absent · 56',
          { sl: rg(1)?.sl, cad: rg(1)?.cadenas, h: rg(1)?.boite?.h }, rg(1)?.sl === null && rg(1)?.cadenas === null && proche(rg(1)?.boite?.h, 56))
        // (H) le mot d'une rangée MASQUÉE marche aussi.
        // Mot absent (base) : le cas tombe sans jeter, la suite du banc se joue.
        if ((await page.$(`${rangee(2)} .etat[data-etat="alpha"]`)) !== null) await page.click(`${rangee(2)} .etat[data-etat="alpha"]`)
        await page.waitForTimeout(150)
        d = await doc(page)
        j.cas('(H) le mot d’une rangée masquée désactive son état', 'alpha false', d.calques.find((c) => c.id === b2).alpha, d.calques.find((c) => c.id === b2).alpha === false)

        // (M) sélection multiple par ⌘clic.
        await page.click(rangee(0))
        await page.waitForTimeout(150)
        await page.click(rangee(2), { modifiers: ['Meta'] })
        await page.waitForTimeout(150)
        p = await lirePanneau(page)
        d = await doc(page)
        j.cas('(M) ⌘clic : chevron BLEU et CHIFFRÉ « 2 », actif ; pas de pilule « Grouper » (elle est dans le menu de lot, T6)', '2 · multi · bleu · sans pilule',
          { sec: d.secondary.length, lot: p.lot, pilules: p.pilules },
          d.secondary.length === 1 && p.lot?.multi === true && p.lot.texte === '2' && !p.lot.disabled && bleu(p.lot.fond) > 60 && !p.pilules.includes('Grouper'))
        await page.click(rangee(1), { modifiers: ['Meta'] })
        await page.waitForTimeout(150)
        p = await lirePanneau(page)
        j.cas('(M) un ⌘clic de plus : « 3 »', '3', p.lot?.texte, p.lot?.texte === '3')
        await capture(page, 'multi')
        // Le SECONDAIRE survolé garde son bleu (le survol l'écrasait).
        await page.hover(rangee(2))
        await frame(page, 2)
        const fondSurvol = () => page.evaluate((s) => { const r = document.querySelector(s); return { survol: r.matches(':hover'), sec: r.classList.contains('secondaire'), fond: getComputedStyle(r).backgroundColor } }, rangee(2))
        const sv = await fondSurvol()
        j.cas('(M) un calque SECONDAIRE survolé garde son aplat bleu', 'survolé · secondaire · bleu', sv, sv.survol && sv.sec && bleu(sv.fond) > 30)
        await page.evaluate(() => {
          const st = document.createElement('style')
          st.id = 'sabotage-survol'
          st.textContent = '#calques .rangée:hover:not(.actif) { background: var(--surface-survol); }'
          document.head.append(st)
        })
        await frame(page, 2)
        const svSab = await fondSurvol()
        j.cas('CONTRE-PREUVE — l’ancienne règle de survol réinjectée, lue « bleu »', 'bleu', svSab, svSab.survol && bleu(svSab.fond) > 30, { contrePreuve: true })
        await page.evaluate(() => document.getElementById('sabotage-survol')?.remove())
        await frame(page, 2)
        // La SORTIE (T6) : le chevron ouvre le menu de lot, « Tout désélectionner ».
        await page.click('#calques .entete .lot')
        await page.waitForTimeout(150)
        await page.locator('#lot-menu button', { hasText: 'Tout désélectionner' }).click()
        await page.waitForTimeout(150)
        p = await lirePanneau(page)
        d = await doc(page)
        j.cas('(M) chevron chiffré → « Tout désélectionner » (la SORTIE) : 0 secondaire, chevron regrisé', '0 secondaire · gris · glyphe',
          { sec: d.secondary.length, lot: p.lot, pilules: p.pilules },
          d.secondary.length === 0 && p.lot?.multi === false && p.lot.svg && !p.pilules.includes('Grouper'))
        j.cas('CONTRE-PREUVE — le chevron lu « multi » sans sélection multiple', 'multi', p.lot?.multi, p.lot?.multi === true, { contrePreuve: true })

        // (G) groupe replié : sa vignette composite à la nouvelle taille.
        const gid = await page.evaluate(() => window.__encre.stack.layers().find((l) => l.groupId !== undefined)?.groupId)
        const replie = () => page.evaluate((g) => window.__encre.stack.groups.get(g)?.collapsed === true, gid)
        // CONTRE-PREUVE d'abord : le chevron privé de son écouteur ne replie rien.
        await page.evaluate(() => { const b = document.querySelector('#calques .rangée.groupe .pli'); b?.replaceWith(b.cloneNode(true)) })
        await page.click('#calques .rangée.groupe .pli')
        await page.waitForTimeout(150)
        j.cas('CONTRE-PREUVE — un chevron SANS écouteur, cliqué, lu « replié »', 'replié', await replie(), await replie(), { contrePreuve: true })
        // Le clic du sabotage est tombé sur l'ENTÊTE (sélection du groupe) :
        // on rend la sélection d'avant, ce qui refait aussi les rangées.
        await page.evaluate(([x, y]) => { const E = window.__encre; E.stack.secondary.clear(); E.layerHooks.onActivate(y); E.layerHooks.onActivate(x) }, [b0, b1])
        await page.waitForTimeout(150)
        const dAvantPli = await doc(page)
        await page.click('#calques .rangée.groupe .pli')
        await page.waitForTimeout(150)
        await page.mouse.move(5, H - 5)
        await frame(page, 2)
        const dApresPli = await doc(page)
        // Le sabotage ci-dessus PROUVE le danger : sans son écouteur, le clic du
        // chevron tombe sur l'entête et sélectionne le groupe. Le vrai chevron,
        // lui, ne touche ni au calque actif ni à la sélection (remarque de la garde).
        j.cas('(G) le clic sur le chevron ne change ni le calque actif ni la sélection', `actif ${dAvantPli.actif} · sec ${JSON.stringify(dAvantPli.secondary)}`,
          `actif ${dApresPli.actif} · sec ${JSON.stringify(dApresPli.secondary)}`,
          dApresPli.actif === dAvantPli.actif && JSON.stringify(dApresPli.secondary) === JSON.stringify(dAvantPli.secondary))
        p = await lirePanneau(page)
        j.cas('(G) un clic sur le chevron REPLIE le groupe : chevron tourné en ›, vignette composite 136 × 56, toujours 40 px', 'replié · rotate(−90°) · 136×56 · 40',
          { replie: await replie(), tourne: p.groupes[0]?.pli?.tourne, toile: p.groupes[0]?.toile, h: p.groupes[0]?.boite?.h },
          (await replie()) && /^matrix\(0, -1, 1, 0/.test(p.groupes[0]?.pli?.tourne ?? '') && p.groupes[0]?.toile?.[0] === 136 && p.groupes[0]?.toile?.[1] === 56 && proche(p.groupes[0]?.boite?.h, 40))
        await capture(page, 'groupe-replie')
        await page.click('#calques .rangée.groupe .pli')
        await page.waitForTimeout(150)
        p = await lirePanneau(page)
        j.cas('(G) un second clic le DÉPLIE : chevron ⌄, dossier SVG', 'déplié · none · svg', { replie: await replie(), tourne: p.groupes[0]?.pli?.tourne, dossier: p.groupes[0]?.dossierSvg },
          !(await replie()) && p.groupes[0]?.pli?.tourne === 'none' && p.groupes[0]?.dossierSvg === true)
        // (H) capture d'un calque masqué, sans état
        await capture(page, 'masque')
      })
      j.cas('(S) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── COÛT A/B — tours alternés base/patch ───────── */
  if (TEMOIN === null) {
    j.note('coût A/B non joué : ENCRE_TEMOIN absent')
  } else {
    const res = { base: [], patch: [] }
    const pendant = { base: 0, patch: 0 }
    for (let t = 0; t < TOURS; t++) {
      for (const [nom, url] of t % 2 === 0 ? [['base', TEMOIN], ['patch', BASE]] : [['patch', BASE], ['base', TEMOIN]]) {
        const { page, cdp, fermer } = await ouvrir({ base: url, w: W, h: H, query: '?seed=1' })
        try {
          await installerEspion(page)
          const ids = await cinqCalques(page, cdp)
          await page.waitForTimeout(2600) // les cinq premières vignettes cuisent
          await frame(page, 3)
          const z = await espion(page)
          const n0 = z.durees.length
          for (let k = 0; k < 10; k++) {
            await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[k % 5])
            const a = await espion(page)
            await tracer(page, cdp, 220 + 20 * k, 640, 760, 680 - 8 * k)
            const b = await espion(page)
            pendant[nom] += b.extractions - a.extractions
            await page.waitForTimeout(700)
          }
          await frame(page, 3)
          const f = await espion(page)
          res[nom].push(...f.durees.slice(n0))
        } finally {
          await fermer()
        }
      }
    }
    const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length === 0 ? null : s[Math.floor(s.length / 2)] }
    const p90 = (a) => { const s = [...a].sort((x, y) => x - y); return s.length === 0 ? null : s[Math.floor(s.length * 0.9)] }
    const mb = med(res.base)
    const mp = med(res.patch)
    j.note(`coût d’une cuisson de vignette (updateThumbs qui extrait), ${TOURS} tours alternés : base n=${res.base.length} médiane ${mb?.toFixed(2)} ms p90 ${p90(res.base)?.toFixed(2)} · patch n=${res.patch.length} médiane ${mp?.toFixed(2)} ms p90 ${p90(res.patch)?.toFixed(2)} · rapport ${mb && mp ? (mp / mb).toFixed(2) : '—'}`)
    j.cas('COÛT — aucune extraction pendant les tracés (base et patch)', '0 · 0', pendant, pendant.base === 0 && pendant.patch === 0)
  }
})
