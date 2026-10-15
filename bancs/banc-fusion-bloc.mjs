/**
 * BANC DU BLOC DE FUSION DÉPLIÉ (bloc 7, Calques T5) — `docs/ui-procreate/
 * 2-calques-couleurs.md` § A5 : taper la lettre d'un calque DÉPLIE, juste
 * au-dessus de sa rangée et DANS la liste, un bloc « Opacité ──● Max » puis les
 * modes (nom à gauche, lettre à droite, courant en aplat bleu, sans titre de
 * famille, Normal entre Assombrir et Éclaircir), neuf visibles, ouvert centré sur
 * le mode courant. Opacité 0-100 %, pas 1, UN pas d'historique par glissé.
 * Survoler un mode l'APERÇOIT (lu au rendu, sur la toile) ; quitter la liste
 * rend le mode d'origine ; un clic l'engage, UN pas d'historique.
 *
 * Par les vrais contrôles (souris et clavier réels de Chrome headless), lu au
 * RENDU (rects, styles, pixels de la toile) et au DOCUMENT (`__encre.stack`) :
 *  (B) BLOC — dans la liste, devant la rangée réglée, aussi large qu'elle ;
 *      ligne d'opacité de 40 px ; modes de 32 px, neuf visibles ; ordre exact ;
 *      aucun titre de famille ; le courant en `--accent-appui` et centré ;
 *  (O) OPACITÉ — 0 à 1 au pas de 0,01, « Max » à 100 %, « 72 % » sinon ; un
 *      glissé : l'opacité suit au document PENDANT le geste, ⌘Z la rend en UN
 *      pas ; au clavier, Origine pose 0 % ;
 *  (A) APERÇU — survoler « Multiplier » change la toile (pixel du croisement de
 *      deux traits) et le mode au moteur, SANS pas d'historique ; quitter la
 *      liste rend le pixel et le mode d'origine ; une touche (⌘Z) sous l'aperçu
 *      le fait retomber d'abord ; un clic engage : lettre « M » sur la rangée,
 *      ⌘Z rend « Normal » en un pas ;
 *  (F) FERMETURES — re-taper la lettre, Échap (le panneau reste ouvert), un
 *      clic sur une autre rangée (elle devient active), le repli du panneau
 *      (touche L), un ⌘Z qui supprime le calque réglé : le bloc se replie ;
 *      replié sous un aperçu, le mode d'origine revient.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : ordre des modes permuté lu
 * « exact » ; bloc déplacé SOUS la rangée lu « au-dessus » ; pixel du survol lu
 * « inchangé » ; mode d'origine lu pendant le survol.
 *
 * ROUGE SUR LA BASE (320f086) : popover détaché (dans le `body`, posé contre le
 * panneau), titres de famille, opacité 5-100 % au pas de 5 sans « Max », aucun
 * aperçu au survol.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4266/ npm run banc:fusion-bloc
 *   ENCRE_CAPTURES=dossier ENCRE_ETIQUETTE=patch …   captures sombre + clair
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { mkdirSync } from 'node:fs'
import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-fusion-bloc')
if (new URL(BASE).port === '7331') throw new Error('banc-fusion-bloc : port protégé')
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
const ETIQUETTE = process.env.ENCRE_ETIQUETTE ?? 'sous-test'
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })
const W = 1320
const H = 840

/** L'ordre attendu (Procreate) : Assombrir, Normal, puis le reste. */
const ORDRE = [
  'Multiplier', 'Obscurcir', 'Densité couleur +', 'Densité linéaire +', 'Couleur plus sombre',
  'Normal',
  'Éclaircir', 'Superposition', 'Densité couleur −', 'Addition (lumière)', 'Couleur plus claire',
  'Incrustation', 'Lumière douce', 'Lumière crue', 'Lumière vive', 'Lumière linéaire', 'Lumière ponctuelle', 'Mélange maximal',
  'Différence', 'Exclusion', 'Soustraction', 'Division',
  'Teinte', 'Saturation', 'Couleur', 'Luminosité',
]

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
  return (x, y) => {
    const k = (y * w + x) * bpp
    return [out[k], out[k + 1], out[k + 2]]
  }
}
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
/** Le pixel de la toile au point (x, y), lu dans une capture d'un pixel. */
async function pixel(page, x, y) {
  await frame(page, 3)
  const px = decoderPng(await page.screenshot({ clip: { x, y, width: 1, height: 1 } }))
  return px(0, 0)
}

/* ─────────────────────────── outillage ─────────────────────────── */

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

const ouvertCalques = (page) => page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
async function panneau(page, veut) {
  for (let i = 0; i < 3 && (await ouvertCalques(page)) !== veut; i++) {
    await page.click('#btn-calques')
    await page.waitForTimeout(160)
  }
  if ((await ouvertCalques(page)) !== veut) throw new Error(`le panneau Calques refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  await frame(page, 2)
}
const rangee = (rang) => `#calques .rangée[data-stack="${rang}"]:not(.groupe)`
const rangDe = (page, id) => page.evaluate((x) => window.__encre.stack.orderIndex(x), id)
const rec = (page, id) => page.evaluate((x) => { const l = window.__encre.stack.layers().find((y) => y.id === x); return l ? { blend: l.blend, opacity: l.opacity } : null }, id)

/** Le bloc, lu au rendu. */
const lireBloc = (page, id) =>
  page.evaluate((x) => {
    const b = document.getElementById('blend-pop')
    const s = window.__encre.stack
    const row = (() => { for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]:not(.groupe)')) if (s.layers()[Number(e.dataset.stack)]?.id === x) return e; return null })()
    const r = (e) => { if (!e || e.getClientRects().length === 0) return null; const q = e.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height, b: q.bottom, cy: q.y + q.height / 2 } }
    const modes = b.querySelector('.modes')
    const btns = [...b.querySelectorAll('.mode')]
    const actif = b.querySelector('.mode.actif')
    const lib = b.querySelector('.libelle')
    const curseur = b.querySelector('input[type=range]')
    return {
      ouvert: b.style.display === 'flex' && b.getClientRects().length > 0,
      dansListe: b.parentElement?.classList.contains('rangées') ?? false,
      avantRangee: row !== null && b.nextElementSibling === row,
      bloc: r(b),
      rangee: r(row),
      libelle: r(lib),
      valeur: b.querySelector('.libelle .ui-valeur')?.textContent ?? null,
      curseur: curseur === null ? null : { min: curseur.min, max: curseur.max, step: curseur.step, value: curseur.value },
      noms: btns.map((e) => (e.querySelector('.nom-mode') ?? e).textContent.trim()),
      hauteurs: [...new Set(btns.map((e) => Math.round(e.getBoundingClientRect().height)))],
      visibles: modes === null ? null : +(modes.clientHeight / 32).toFixed(2),
      titres: b.querySelectorAll('.groupe').length,
      actif: actif === null ? null : { nom: (actif.querySelector('.nom-mode') ?? actif).textContent.trim(), fond: getComputedStyle(actif).backgroundColor, cy: r(actif)?.cy, centre: r(modes)?.cy ?? null },
      lettre: row?.querySelector('.blend')?.textContent ?? null,
    }
  }, id)

/** Le point (x, y) d'un mode par son nom, au rendu. */
const pointMode = (page, nom) =>
  page.evaluate((n) => {
    const b = [...document.querySelectorAll('#blend-pop .mode')].find((e) => (e.querySelector('.nom-mode') ?? e).textContent.trim() === n)
    if (!b) return null
    b.scrollIntoView({ block: 'nearest' })
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, nom)

async function ouvrirBloc(page, id) {
  await page.click(`${rangee(await rangDe(page, id))} .blend`)
  await page.waitForTimeout(200)
  await frame(page, 2)
}

async function capture(page, nom) {
  if (CAPTURES === null) return
  for (const app of ['sombre', 'clair']) {
    await page.evaluate((a) => { if (a === 'clair') document.documentElement.dataset.apparence = 'clair'; else delete document.documentElement.dataset.apparence }, app)
    await frame(page, 2)
    await page.screenshot({ path: `${CAPTURES}/${ETIQUETTE}-${nom}-${app}.png`, clip: { x: 520, y: 40, width: W - 520, height: H - 60 } })
  }
  await page.evaluate(() => { delete document.documentElement.dataset.apparence })
  await frame(page, 2)
}

/** Un trait épais, panneau fermé. */
async function tracer(page, cdp, x0, y0, x1, y1) {
  await panneau(page, false)
  const pts = segment(x0, y0, x1, y1, 30, 0.9)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
}

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('BLOC DE FUSION DÉPLIÉ (bloc 7, Calques T5)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
  try {
    // Deux calques : un trait ROUGE en bas, un trait BLEU en haut qui le croise.
    // Le croisement (X, Y) est la sonde de l'aperçu : multiplier y assombrit.
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 50)
    await page.keyboard.press('2')
    await tracer(page, cdp, 300, 300, 700, 300)
    const bas = await page.evaluate(() => window.__encre.stack.activeId)
    await page.evaluate(() => window.__encre.layerHooks.onAdd())
    await page.keyboard.press('3')
    await tracer(page, cdp, 500, 150, 500, 450)
    const haut = await page.evaluate(() => window.__encre.stack.activeId)
    for (let k = 0; k < 4; k++) await page.evaluate(() => window.__encre.layerHooks.onAdd())
    await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), haut)
    const X = 500
    const Y = 300
    await panneau(page, true)
    // Le croisement, avant tout : rouge et bleu en normal, le bleu dessus.
    const repos = await pixel(page, X, Y)

    await section(j, '(P) le préchauffage', async () => {
      // Le PREMIER mode avancé de la session payait son établissement au survol
      // (~70 ms en headless à 30 calques). Il se paie à l'ENTRÉE du pointeur
      // dans la liste des modes — jamais à l'ouverture du bloc, dont l'idle
      // pourrait tomber sur un trait. Lecture STRUCTURELLE (le pic dépend de la
      // machine) : le jumeau des modes avancés alloué ou non.
      const jumeau = () => page.evaluate(() => ({ composite: window.__encre.stack.isComposite, jumeau: window.__encre.stack.accumB != null }))
      const avantOuv = (await rec(page, haut)).blend
      const lettre = async () => `${rangee(await rangDe(page, haut))} .blend`
      const taperSansBouger = async () => page.evaluate((sel) => document.querySelector(sel).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse', isPrimary: true })), await lettre())

      // (P1) bloc ouvert (pointeur resté sur la toile), puis un trait sur la
      // toile, loin du panneau : aucun préchauffage.
      await page.mouse.move(120, H - 120)
      await taperSansBouger()
      await page.waitForTimeout(700)
      await frame(page, 3)
      const ouvert1 = (await lireBloc(page, haut)).ouvert
      const n0 = await page.evaluate(() => window.__encre.strokes.length)
      // Le premier posé sur la toile REPLIE le panneau (sans tracer) ; le
      // second trace. Les deux tombent après l'ouverture du bloc.
      let replie = false
      for (let k = 0; k < 2 && (await page.evaluate(() => window.__encre.strokes.length)) === n0; k++) {
        const pts = segment(80, H - 160 - 40 * k, 380, H - 160 - 40 * k, 20, 0.8)
        if (await ouvertCalques(page)) {
          await geste(cdp, pts, { type: 'pen' })
          replie = !(await ouvertCalques(page))
        } else {
          const gene = await obstacle(page, pts)
          if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
          await geste(cdp, pts, { type: 'pen' })
        }
        await page.waitForTimeout(700)
        await frame(page, 3)
      }
      const n1 = await page.evaluate(() => window.__encre.strokes.length)
      const j1 = await jumeau()
      j.cas('(P1) bloc ouvert, puis tracé sur la toile sans passer par la liste : AUCUN préchauffage', 'bloc ouvert · +1 trait · composite · jumeau NON alloué', { ouvert1, replie, traits: n1 - n0, ...j1 },
        ouvert1 && n1 === n0 + 1 && j1.composite && !j1.jumeau)
      for (let k = n0; k < n1; k++) {
        await page.keyboard.press('ControlOrMeta+z')
        await page.waitForTimeout(120)
      }
      await panneau(page, true)
      if (!(await lireBloc(page, haut)).ouvert) await taperSansBouger()
      await page.waitForTimeout(150)
      await frame(page, 2)

      // (P2) le cas réel : le pointeur entre dans la liste PAR LE HAUT et
      // descend jusqu'à « Incrustation ». Liste défilée pour que la rangée du
      // haut soit « Superposition » (natif : son aperçu n'établit rien) — le
      // jumeau alloué dès l'entrée ne peut venir que du préchauffage. En
      // descendant, « Densité couleur − » (avancé) s'aperçoit avant Incrustation.
      const top = await page.evaluate(() => {
        const l = document.querySelector('#blend-pop .modes')
        const b = [...l.querySelectorAll('.mode')].find((e) => (e.querySelector('.nom-mode') ?? e).textContent.trim() === 'Superposition')
        l.scrollTop += b.getBoundingClientRect().top - l.getBoundingClientRect().top
        const r = b.getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, bord: l.getBoundingClientRect().top }
      })
      await page.mouse.move(top.x, top.bord - 12)
      await frame(page, 3)
      const j2a = await jumeau()
      await page.mouse.move(top.x, top.y)
      await frame(page, 3)
      const j2b = await jumeau()
      const apEntree = (await rec(page, haut)).blend
      const m = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#blend-pop .mode')].find((e) => (e.querySelector('.nom-mode') ?? e).textContent.trim() === 'Incrustation')
        const r = b.getBoundingClientRect()
        const l = document.querySelector('#blend-pop .modes').getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, visible: r.top >= l.top && r.bottom <= l.bottom }
      })
      if (!m.visible) throw new Error('« Incrustation » hors de la liste visible')
      await page.evaluate(() => {
        window.__longues = []
        window.__obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__longues.push(Math.round(e.duration)) })
        window.__obs.observe({ type: 'longtask' })
        window.__encre.perf()
      })
      await page.mouse.move(m.x, m.y, { steps: 12 })
      await frame(page, 3)
      const p = await page.evaluate(() => window.__encre.perf())
      const longues = await page.evaluate(() => { window.__obs.disconnect(); return window.__longues })
      const mode = (await rec(page, haut)).blend
      j.cas('(P2) au-dessus de la liste : rien d’établi ; entré par le haut sur un mode NATIF : établi (préchauffage)', 'jumeau absent puis alloué · aperçu screen',
        { avant: j2a.jumeau, entree: j2b.jumeau, apercu: apEntree },
        !j2a.jumeau && j2b.jumeau && apEntree === 'screen')
      j.cas('(P2) …puis descendu jusqu’à « Incrustation » : aperçu overlay sans payer l’établissement', 'overlay · pire compose ≤ 20 ms', { mode, compose: +p.compose.toFixed(1), longues },
        mode === 'overlay' && p.compose <= 20)
      await page.mouse.move(5, H - 5)
      await frame(page, 2)

      // (P3) le bloc rouvert SOUS un pointeur immobile : Chrome rejoue un
      // survol après la mise en page ; le mode posé là ne doit pas s'aperçevoir
      // tant que le pointeur ne BOUGE pas. Mise en scène : repérer où tombe un
      // mode, replier, poser le pointeur là, rouvrir sans bouger.
      // Ouvert À NEUF (centré sur le mode courant), comme il rouvrira.
      if ((await lireBloc(page, haut)).ouvert) await taperSansBouger()
      await page.waitForTimeout(150)
      await taperSansBouger()
      await page.waitForTimeout(150)
      const cible = await page.evaluate(() => {
        const modes = document.querySelector('#blend-pop .modes').getBoundingClientRect()
        for (const b of document.querySelectorAll('#blend-pop .mode')) {
          const r = b.getBoundingClientRect()
          const nom = (b.querySelector('.nom-mode') ?? b).textContent.trim()
          if (r.top >= modes.top && r.bottom <= modes.bottom && !b.classList.contains('actif') && nom !== 'Normal') return { nom, x: r.x + r.width / 2, y: r.y + r.height / 2 }
        }
        return null
      })
      await taperSansBouger() // re-taper la lettre replie
      await page.waitForTimeout(150)
      if (cible === null || (await lireBloc(page, haut)).ouvert) throw new Error('mise en scène du pointeur immobile impossible')
      await page.mouse.move(cible.x, cible.y)
      await frame(page, 2)
      await taperSansBouger()
      await page.waitForTimeout(300)
      await frame(page, 3)
      const dessous = await page.evaluate(() => { const h = [...document.querySelectorAll(':hover')].pop(); const m = h?.closest('#blend-pop .mode'); return m ? (m.querySelector('.nom-mode') ?? m).textContent.trim() : null })
      const immobile = (await rec(page, haut)).blend
      j.cas('(P3) bloc rouvert sous le pointeur immobile : le mode survolé NE s’aperçoit PAS', `« ${cible.nom} » sous le pointeur · mode ${avantOuv} gardé`, { dessous, mode: immobile },
        dessous === cible.nom && immobile === avantOuv)
      // On sort sans clic : bloc replié.
      await page.mouse.move(5, H - 5)
      await taperSansBouger()
      await page.waitForTimeout(150)
    })

    await section(j, '(B) le bloc', async () => {
      await ouvrirBloc(page, haut)
      const b = await lireBloc(page, haut)
      j.cas('(B) ouvert DANS la liste, JUSTE AU-DESSUS de la rangée réglée', 'dans .rangées · suivi par sa rangée · bas du bloc = haut de la rangée',
        { dansListe: b.dansListe, avant: b.avantRangee, blocBas: b.bloc?.b, rangeeHaut: b.rangee?.y }, b.ouvert && b.dansListe && b.avantRangee && Math.abs((b.bloc?.b ?? 0) - (b.rangee?.y ?? 99)) <= 1)
      j.cas('(B) aussi large que la rangée', b.rangee?.w, b.bloc?.w, b.bloc !== null && b.rangee !== null && Math.abs(b.bloc.w - b.rangee.w) <= 1)
      j.cas('(B) ligne d’opacité de 40 px, « Max » à 100 %', '40 · Max', { h: b.libelle?.h, valeur: b.valeur }, Math.abs((b.libelle?.h ?? 0) - 40) <= 0.6 && b.valeur === 'Max')
      j.cas('(B) modes de 32 px, NEUF visibles', '32 · 9', { h: b.hauteurs, visibles: b.visibles }, b.hauteurs.length === 1 && b.hauteurs[0] === 32 && Math.abs(b.visibles - 9) <= 0.1)
      j.cas('(B) l’ordre de Procreate : Assombrir, Normal, puis le reste — sans titre de famille', ORDRE.join(' · '), { noms: b.noms.join(' · '), titres: b.titres },
        JSON.stringify(b.noms) === JSON.stringify(ORDRE) && b.titres === 0)
      const perm = [...b.noms]; [perm[4], perm[5]] = [perm[5], perm[4]]
      j.cas('CONTRE-PREUVE — ordre permuté lu « exact »', 'exact', perm.slice(3, 7), JSON.stringify(perm) === JSON.stringify(ORDRE), { contrePreuve: true })
      j.cas('(B) le mode courant (Normal) en aplat --accent-appui, et CENTRÉ dans la liste', 'Normal · rgb(10, 111, 216) · centré ±16',
        b.actif, b.actif?.nom === 'Normal' && b.actif.fond === 'rgb(10, 111, 216)' && Math.abs(b.actif.cy - b.actif.centre) <= 16)
      await capture(page, 'bloc')
      // CONTRE-PREUVE sur le produit : le bloc déplacé SOUS sa rangée.
      await page.evaluate((x) => { const b = document.getElementById('blend-pop'); const r = b.nextElementSibling; if (r) r.after(b) ; void x }, haut)
      const bs = await lireBloc(page, haut)
      j.cas('CONTRE-PREUVE — bloc déplacé SOUS sa rangée lu « juste au-dessus »', 'au-dessus', { avant: bs.avantRangee }, bs.avantRangee, { contrePreuve: true })
      await ouvrirBloc(page, haut) // replie
      await ouvrirBloc(page, haut) // rouvre, reposé devant sa rangée
    })

    await section(j, '(O) l’opacité', async () => {
      let b = await lireBloc(page, haut)
      j.cas('(O) curseur 0 → 1 au pas de 0,01', 'min 0 · max 1 · pas 0.01', b.curseur, b.curseur?.min === '0' && b.curseur.max === '1' && b.curseur.step === '0.01')
      const c = await page.evaluate(() => { const r = document.querySelector('#blend-pop input[type=range]').getBoundingClientRect(); return { x: r.x, y: r.y + r.height / 2, w: r.width } })
      await page.mouse.move(c.x + c.w - 4, c.y)
      await page.mouse.down()
      await page.mouse.move(c.x + c.w * 0.85, c.y, { steps: 4 })
      const pendant = (await rec(page, haut)).opacity
      await page.mouse.move(c.x + c.w * 0.72, c.y, { steps: 4 })
      await page.mouse.up()
      await page.waitForTimeout(150)
      b = await lireBloc(page, haut)
      const apres = (await rec(page, haut)).opacity
      j.cas('(O) un glissé : l’opacité suit au DOCUMENT pendant le geste, la valeur se lit en « N % »', 'pendant < 1 · après ≈ 0,72 · « 72 % »',
        { pendant, apres, valeur: b.valeur }, pendant < 1 && Math.abs(apres - 0.72) <= 0.03 && b.valeur === `${Math.round(apres * 100)} %`)
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('ControlOrMeta+z')
      await page.waitForTimeout(150)
      const u = (await rec(page, haut)).opacity
      j.cas('(O) ⌘Z rend 100 % en UN pas (un glissé = une entrée)', '1', u, Math.abs(u - 1) < 1e-9)
      // Au clavier : Origine = 0 %, puis ⌘Z rend 100 %.
      await page.focus('#blend-pop input[type=range]')
      await page.keyboard.press('Home')
      await page.waitForTimeout(120)
      b = await lireBloc(page, haut)
      const zero = (await rec(page, haut)).opacity
      j.cas('(O) Origine au clavier : 0 %', '0 · « 0 % »', { opacite: zero, valeur: b.valeur }, zero === 0 && b.valeur === '0 %')
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('ControlOrMeta+z')
      await page.waitForTimeout(150)
      j.cas('(O) … et ⌘Z le rend', '1', (await rec(page, haut)).opacity, (await rec(page, haut)).opacity === 1)
    })

    await section(j, '(A) l’aperçu au survol', async () => {
      if (!(await lireBloc(page, haut)).ouvert) await ouvrirBloc(page, haut)
      const m = await pointMode(page, 'Multiplier')
      if (m === null) throw new Error('mode « Multiplier » absent')
      await page.mouse.move(m.x, m.y - 40)
      await page.mouse.move(m.x, m.y, { steps: 3 })
      await page.waitForTimeout(150)
      const survol = await pixel(page, X, Y)
      const modeSurvol = (await rec(page, haut)).blend
      const lettreSurvol = (await lireBloc(page, haut)).lettre
      j.cas('(A) SURVOLER « Multiplier » : la toile change au croisement, le moteur montre le mode', 'pixel changé (> 30) · multiply',
        { repos, survol, mode: modeSurvol }, ecart(repos, survol) > 30 && modeSurvol === 'multiply')
      j.cas('CONTRE-PREUVE — le pixel du survol lu « inchangé »', '≤ 30', ecart(repos, survol), ecart(repos, survol) <= 30, { contrePreuve: true })
      j.cas('CONTRE-PREUVE — le mode d’origine lu pendant le survol', 'normal', modeSurvol, modeSurvol === 'normal', { contrePreuve: true })
      j.cas('(A) l’aperçu n’est PAS engagé : la lettre de la rangée reste « N »', 'N', lettreSurvol, lettreSurvol === 'N')
      // Quitter la liste : pixel et mode d'origine.
      const blocR = (await lireBloc(page, haut)).bloc
      await page.mouse.move(blocR.x + blocR.w / 2, blocR.y + 18, { steps: 4 })
      await page.waitForTimeout(150)
      const sorti = await pixel(page, X, Y)
      j.cas('(A) QUITTER la liste sans clic : pixel et mode d’origine', 'pixel = repos (≤ 3) · normal',
        { sorti, mode: (await rec(page, haut)).blend }, ecart(repos, sorti) <= 3 && (await rec(page, haut)).blend === 'normal')
      // Une touche sous l'aperçu : il retombe d'abord — ⌘Z défait le GESTE
      // d'avant (ici le dernier calque ajouté), jamais le mode survolé. La liste
      // peut alors bouger sous la pointe (une rangée de moins) : on la quitte
      // avant de lire le mode du document.
      const calques0 = await page.evaluate(() => window.__encre.stack.layers().length)
      await page.mouse.move(m.x, m.y - 2, { steps: 3 })
      await page.waitForTimeout(120)
      const pendantMode = (await rec(page, haut)).blend
      await page.keyboard.press('ControlOrMeta+z')
      await page.waitForTimeout(150)
      const calques1 = await page.evaluate(() => window.__encre.stack.layers().length)
      const bz = (await lireBloc(page, haut)).bloc
      if (bz !== null) await page.mouse.move(bz.x + bz.w / 2, bz.y + 18, { steps: 3 })
      await page.waitForTimeout(150)
      const apresZ = (await rec(page, haut)).blend
      await page.keyboard.press('ControlOrMeta+Shift+z')
      await page.waitForTimeout(200)
      const calques2 = await page.evaluate(() => window.__encre.stack.layers().length)
      j.cas('(A) ⌘Z SOUS l’aperçu : il défait le GESTE d’avant (un calque), pas le mode ; hors liste, le mode est Normal', 'pendant multiply · calques −1 · normal · ⇧⌘Z rend le calque',
        { pendantMode, calques: `${calques0} → ${calques1} → ${calques2}`, apresZ }, pendantMode === 'multiply' && calques1 === calques0 - 1 && apresZ === 'normal' && calques2 === calques0)
      if (!(await lireBloc(page, haut)).ouvert) await ouvrirBloc(page, haut)
      // Clic : engage.
      const m2 = await pointMode(page, 'Multiplier')
      await page.mouse.move(m2.x, m2.y, { steps: 2 })
      await page.mouse.down()
      await page.mouse.up()
      await page.waitForTimeout(200)
      const b = await lireBloc(page, haut)
      j.cas('(A) CLIC sur « Multiplier » : engagé — moteur multiply, lettre « M », mode courant marqué', 'multiply · M · Multiplier actif',
        { mode: (await rec(page, haut)).blend, lettre: b.lettre, actif: b.actif?.nom }, (await rec(page, haut)).blend === 'multiply' && b.lettre === 'M' && b.actif?.nom === 'Multiplier')
      // Quitter la liste après l'engagement : rien ne retombe.
      await page.mouse.move(b.bloc.x + b.bloc.w / 2, b.bloc.y + 18, { steps: 3 })
      await page.waitForTimeout(120)
      j.cas('(A) après le clic, quitter la liste ne rend RIEN : le mode reste engagé', 'multiply', (await rec(page, haut)).blend, (await rec(page, haut)).blend === 'multiply')
      await page.keyboard.press('ControlOrMeta+z')
      await page.waitForTimeout(200)
      const lettre = (await lireBloc(page, haut)).lettre
      j.cas('(A) ⌘Z rend « Normal » en UN pas', 'normal · N', { mode: (await rec(page, haut)).blend, lettre }, (await rec(page, haut)).blend === 'normal' && lettre === 'N')
      await capture(page, 'apercu')
    })

    await section(j, '(S) défilement des modes', async () => {
      if (!(await lireBloc(page, haut)).ouvert) await ouvrirBloc(page, haut)
      // La liste des modes défilée tout en BAS, clic sur le dernier : le clic
      // reconstruit le panneau (onChange), le bloc sort puis revient — la liste
      // ne doit pas se rembobiner sous la main.
      await page.evaluate(() => { const m = document.querySelector('#blend-pop .modes'); m.scrollTop = m.scrollHeight })
      await frame(page, 2)
      const avant = await page.evaluate(() => document.querySelector('#blend-pop .modes').scrollTop)
      const pt = await page.evaluate(() => { const b = [...document.querySelectorAll('#blend-pop .mode')].pop(); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
      await page.mouse.move(pt.x, pt.y, { steps: 2 })
      await page.mouse.down()
      await page.mouse.up()
      await page.waitForTimeout(200)
      await frame(page, 2)
      const vu = await page.evaluate(() => {
        const m = document.querySelector('#blend-pop .modes')
        const b = [...document.querySelectorAll('#blend-pop .mode')].pop()
        const mr = m.getBoundingClientRect()
        const br = b.getBoundingClientRect()
        return { scrollTop: m.scrollTop, actif: b.classList.contains('actif'), dedans: br.top >= mr.top - 0.5 && br.bottom <= mr.bottom + 0.5 }
      })
      j.cas('(S) modes défilés en bas, clic sur « Luminosité » : engagé, la liste NE se rembobine PAS, le mode reste visible', `scrollTop ${avant} gardé · actif · visible`,
        { avant, ...vu, mode: (await rec(page, haut)).blend }, avant > 0 && Math.abs(vu.scrollTop - avant) <= 1 && vu.actif && vu.dedans && (await rec(page, haut)).blend === 'luminosity')
      await page.mouse.move(5, H - 5)
      await page.keyboard.press('ControlOrMeta+z')
      await page.waitForTimeout(150)
    })

    await section(j, '(Z) opacité 0 %', async () => {
      // Un calque à 0 % est INVISIBLE : sa rangée doit le DIRE, et le mot ouvre le réglage.
      if (!(await lireBloc(page, haut)).ouvert) await ouvrirBloc(page, haut)
      await page.focus('#blend-pop input[type=range]')
      await page.keyboard.press('Home')
      await page.waitForTimeout(150)
      await frame(page, 2)
      const motSel = `${rangee(await rangDe(page, haut))} .etat[data-etat="opacite"]`
      const mot = await page.evaluate((sel) => { const e = document.querySelector(sel); return e === null ? null : { t: e.textContent, bouton: e.tagName === 'BUTTON', titre: e.title } }, motSel)
      j.cas('(Z) opacité à 0 % : le mot « Opacité 0 % » sur la rangée, qui dit sa sortie', '« Opacité 0 % » · bouton · « cliquer pour régler »', mot,
        mot !== null && mot.t === 'Opacité 0 %' && mot.bouton && /cliquer pour/.test(mot.titre))
      // Le bloc DÉJÀ ouvert pour ce calque : le mot l'ouvre, il ne le replie pas.
      const ouvertAvant = (await lireBloc(page, haut)).ouvert
      if (mot !== null) await page.click(motSel)
      await page.waitForTimeout(200)
      const b0 = await lireBloc(page, haut)
      j.cas('(Z) bloc déjà ouvert : cliquer le mot le LAISSE ouvert (il règle, ne bascule pas)', 'ouvert avant · ouvert après · contre sa rangée', { ouvertAvant, ouvert: b0.ouvert, avantRangee: b0.avantRangee },
        ouvertAvant && b0.ouvert && b0.avantRangee)
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('Escape')
      await page.waitForTimeout(120)
      const ferme0 = !(await lireBloc(page, haut)).ouvert
      if (mot !== null) await page.click(motSel)
      await page.waitForTimeout(200)
      const b = await lireBloc(page, haut)
      j.cas('(Z) cliquer le mot (bloc replié) ouvre le bloc de fusion du calque, à 0 %', 'replié avant · ouvert · « 0 % »', { ferme0, ouvert: b.ouvert, valeur: b.valeur },
        ferme0 && b.ouvert && b.avantRangee && b.valeur === '0 %')
      await page.keyboard.press('ControlOrMeta+z')
      await page.waitForTimeout(200)
      await frame(page, 2)
      const reste = await page.evaluate((sel) => document.querySelector(sel) !== null, motSel)
      j.cas('(Z) ⌘Z rend 100 % : le mot part', 'absent · opacité 1', { mot: reste, opacite: (await rec(page, haut)).opacity }, !reste && (await rec(page, haut)).opacity === 1)
    })

    await section(j, '(F) fermetures', async () => {
      const ferme = async () => !(await lireBloc(page, haut)).ouvert
      // Re-taper la lettre.
      if (!(await lireBloc(page, haut)).ouvert) await ouvrirBloc(page, haut)
      await ouvrirBloc(page, haut)
      j.cas('(F) re-taper la lettre : replié', 'fermé', await ferme(), await ferme())
      // Échap : le bloc seul, le panneau reste.
      await ouvrirBloc(page, haut)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      j.cas('(F) Échap : le bloc se replie, le panneau reste ouvert', 'fermé · panneau ouvert', { ferme: await ferme(), panneau: await ouvertCalques(page) }, (await ferme()) && (await ouvertCalques(page)))
      // Échap SOUS un aperçu : le mode d'origine revient.
      await ouvrirBloc(page, haut)
      const m = await pointMode(page, 'Superposition')
      await page.mouse.move(m.x, m.y, { steps: 3 })
      await page.waitForTimeout(120)
      const pendant = (await rec(page, haut)).blend
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      j.cas('(F) Échap SOUS un aperçu : replié, mode d’origine rendu', 'screen pendant · normal après · fermé',
        { pendant, apres: (await rec(page, haut)).blend, ferme: await ferme() }, pendant === 'screen' && (await rec(page, haut)).blend === 'normal' && (await ferme()))
      // Un clic sur une autre rangée.
      await page.mouse.move(5, H - 5)
      await ouvrirBloc(page, haut)
      await page.click(`${rangee(await rangDe(page, bas))} .nom`)
      await page.waitForTimeout(200)
      const actif = await page.evaluate(() => window.__encre.stack.activeId)
      j.cas('(F) un clic sur une AUTRE rangée : replié, elle devient active', 'fermé · actif = la rangée cliquée', { ferme: await ferme(), actif: actif === bas }, (await ferme()) && actif === bas)
      await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), haut)
      // Le repli du panneau (touche L).
      await ouvrirBloc(page, haut)
      await page.mouse.move(5, H - 5)
      await page.keyboard.press('l')
      await page.waitForTimeout(200)
      j.cas('(F) replier le panneau (L) : le bloc se replie', 'fermé', await ferme(), await ferme())
      await panneau(page, true)
      // Le calque réglé SUPPRIMÉ sous le bloc (⌘Z de sa création).
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await page.waitForTimeout(120)
      const neuf = await page.evaluate(() => window.__encre.stack.activeId)
      await ouvrirBloc(page, neuf)
      const ouvert0 = (await lireBloc(page, neuf)).ouvert
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('ControlOrMeta+z')
      await page.waitForTimeout(200)
      const existe = await page.evaluate((x) => window.__encre.stack.layers().some((l) => l.id === x), neuf)
      const b = await page.evaluate(() => { const e = document.getElementById('blend-pop'); return { display: e.style.display, parent: e.parentElement?.tagName } })
      j.cas('(F) le calque réglé supprimé sous le bloc (⌘Z) : le bloc se replie, rangé hors de la liste', 'calque parti · display none · dans BODY',
        { ouvert0, existe, ...b }, ouvert0 && !existe && b.display === 'none' && b.parent === 'BODY')
    })
    j.cas('aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
  } finally {
    await fermer()
  }

  /* ───────── (V) liste LONGUE : le bloc et sa rangée se montrent ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '(V) liste longue', async () => {
        const ids = await page.evaluate(() => { const E = window.__encre; for (let i = E.stack.layers().length; i < 30; i++) E.layerHooks.onAdd(); return E.stack.layers().map((l) => l.id) })
        await panneau(page, true)
        const vu = async (id) => {
          const b = await lireBloc(page, id)
          const l = await page.evaluate(() => { const r = document.querySelector('#calques .rangées').getBoundingClientRect(); return { top: r.top, bottom: r.bottom } })
          return { ouvert: b.ouvert, bloc: b.bloc === null ? null : [Math.round(b.bloc.y), Math.round(b.bloc.b)], rangee: b.rangee === null ? null : [Math.round(b.rangee.y), Math.round(b.rangee.b)], liste: [Math.round(l.top), Math.round(l.bottom)],
            ok: b.ouvert && b.bloc !== null && b.rangee !== null && b.bloc.y >= l.top - 0.5 && b.rangee.b <= l.bottom + 0.5 }
        }
        // Le calque du BAS (dernière rangée, hors vue liste en haut) : sa lettre amenée à l'écran, puis tapée.
        const basId = ids[0]
        await page.evaluate(() => { const l = document.querySelector('#calques .rangées'); l.scrollTop = l.scrollHeight })
        await page.waitForTimeout(100)
        await ouvrirBloc(page, basId)
        const v1 = await vu(basId)
        j.cas('(V) 30 calques, le calque du BAS : le bloc ET sa rangée entiers dans la liste visible', 'haut du bloc ≥ haut de liste · bas de rangée ≤ bas de liste', v1, v1.ok)
        await ouvrirBloc(page, basId)
        // Un calque du milieu, liste défilée tout en haut.
        await page.evaluate(() => { document.querySelector('#calques .rangées').scrollTop = 0 })
        const milieu = ids[22]
        await page.evaluate((x) => { const s = window.__encre.stack; for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]:not(.groupe)')) if (s.layers()[Number(e.dataset.stack)].id === x) e.scrollIntoView({ block: 'end' }) }, milieu)
        await page.waitForTimeout(100)
        await ouvrirBloc(page, milieu)
        const v2 = await vu(milieu)
        j.cas('(V) un calque au BAS de la vue : la liste défile pour montrer le bloc ET la rangée', 'entiers dans la liste visible', v2, v2.ok)
        await capture(page, 'long')
      })
      j.cas('(V) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
