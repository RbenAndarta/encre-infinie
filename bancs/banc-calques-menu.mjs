/**
 * BANC DU MENU D'OPTIONS DU CALQUE (bloc 7, Calques T2) — `docs/ui-procreate/
 * 2-calques-couleurs.md` § A4 : le menu s'ouvre d'un CLIC SUR LA RANGÉE DÉJÀ
 * ACTIVE (le tap Procreate) ou au clic droit (alias), il sort du bord gauche du
 * panneau à la hauteur de SA rangée, pointe vers elle, et porte le contenu
 * d'Encre dans l'ordre de Procreate, coches à droite.
 *
 * Par les vrais contrôles (souris réelle de Chrome headless), lu AU RENDU
 * (rects, styles calculés) et au DOCUMENT (`__encre.stack`, `__encre.strokes`) :
 *  (O) OUVERTURE — clic sur l'active : ouvert ; clic sur une autre : l'active
 *      seulement ; re-clic sur la rangée du menu : fermé ; clic droit : ouvert ;
 *      case œil, lettre, mot d'état : pas de menu ; glisser de réordonnancement :
 *      réordonne, pas de menu ; ⌘clic : pas de menu ; clic qui sort de la
 *      sélection multiple : rien de plus ;
 *  (G) GÉOMÉTRIE — 208 px, à 8 px du bord gauche du panneau (droit chez un
 *      gaucher), centré sur sa rangée quand la place le permet, jamais au-dessus
 *      du haut du panneau, borné en bas pour la dernière rangée d'un panneau
 *      long, pointe sur le centre de la rangée ; lignes 32, 13/400 ; coche SVG 14
 *      `--accent` ; rayon 12, rembourrage 6, flou ; Supprimer en `--danger` ;
 *  (C) CONTENU — l'ordre exact, les trois filets, aucun « ✓ (désactiver) »,
 *      aucune entrée Procreate sans moteur ; coche = état du DOCUMENT, y compris
 *      quand le document change sous le menu ouvert ;
 *  (A) CHAQUE ENTRÉE AGIT, lue au document ;
 *  (D) ENTRÉES IMPOSSIBLES — grisées, infobulle qui dit pourquoi, un clic dessus
 *      ne change rien ;
 *  (F) FERMETURES — Échap (le panneau reste ouvert, la sélection reste, un
 *      réglage d'Ajustement n'est PAS annulé), clic sur la toile (aucun trait),
 *      clic ailleurs dans le panneau, repli du panneau (touche L) ;
 *  (M) MENU DE GROUPE — même habillage, contenu inchangé.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : menu déplacé lu « à 8 px » ;
 * coche forcée lue « = document » ; entrée privée de son écouteur lue « agit » ;
 * ordre permuté lu « exact » ; pointe déplacée lue « sur la rangée » ; glisser
 * lu « ouvre le menu » ; ⌘clic lu « ouvre le menu ».
 *
 * ROUGE SUR LA BASE (0ea0cb1) : le clic sur l'active n'ouvre rien, le menu se
 * pose au curseur, libellés « ✓ (désactiver) », Dessin assisté absent, Échap
 * referme aussi le panneau et vide la sélection.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296/ npm run banc:calques-menu
 *   ENCRE_CAPTURES=dossier ENCRE_ETIQUETTE=patch …   captures sombre + clair
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { mkdirSync } from 'node:fs'
import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-calques-menu')
if (new URL(BASE).port === '7331') throw new Error('banc-calques-menu : port protégé')
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
const ETIQUETTE = process.env.ENCRE_ETIQUETTE ?? 'sous-test'
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })
const W = 1320
const H = 840

const ORDRE = [
  'Renommer', 'Sélectionner', 'Remplir le calque', 'Vider', '—',
  // « Calque de référence » (ColorDrop T7) : après « Dessin assisté », comme
  // « Reference » après « Drawing Assist » dans le menu de Procreate
  'Verrou alpha', 'Masque d’écrêtage', 'Dessin assisté', 'Calque de référence', '—',
  'Fusionner vers le bas', 'Combiner vers le bas', '—',
  'Solo', 'Verrouiller', 'Dupliquer', 'Supprimer',
]
const BASCULES = ['Verrou alpha', 'Masque d’écrêtage', 'Dessin assisté', 'Calque de référence', 'Solo', 'Verrouiller']

/* ─────────────────────────── outillage ─────────────────────────── */

const proche = (a, b, tol = 1) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= tol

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

/** Le document des calques, lu à la pile et aux traits. */
const doc = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const s = E.stack
    return {
      actif: s.activeId,
      solo: s.soloId,
      secondary: [...s.secondary],
      vivants: E.strokes.filter((t) => !t.deleted).length,
      calques: s.layers().map((l) => ({
        id: l.id, nom: l.name, rang: s.orderIndex(l.id), locked: l.locked === true, alpha: l.alphaLock === true,
        assiste: l.assisted === true, clip: l.clip === true, groupe: s.groupOf(l.id),
        traits: E.strokes.filter((t) => !t.deleted && t.layerId === l.id).length,
      })),
    }
  })
const cq = (d, id) => d.calques.find((c) => c.id === id)

const rangee = (rang) => `#calques .rangée[data-stack="${rang}"]:not(.groupe)`
const rangDe = (page, id) => page.evaluate((x) => window.__encre.stack.orderIndex(x), id)

/** La boîte d'une rangée, et ses points de clic « hors commandes ». */
const boiteRangee = (page, rang) =>
  page.evaluate((sel) => {
    const r = document.querySelector(sel)
    if (r === null) return null
    const b = r.getBoundingClientRect()
    const n = r.querySelector('.nom').getBoundingClientRect()
    const v = r.querySelector('.vignette').getBoundingClientRect()
    return { x: b.x, y: b.y, w: b.width, h: b.height, cy: b.y + b.height / 2, nom: [n.x + n.width / 2, n.y + n.height / 2], vig: [v.x + v.width / 2, v.y + v.height / 2] }
  }, rangee(rang))

/** Clic RÉEL sur la rangée d'un calque, sur son nom (hors case, lettre, mots). */
async function clicRangee(page, id, o = {}) {
  const b = await boiteRangee(page, await rangDe(page, id))
  if (b === null) throw new Error(`rangée du calque ${id} absente`)
  const [x, y] = o.sur === 'vignette' ? b.vig : b.nom
  if (o.meta) await page.keyboard.down('Meta')
  await page.mouse.click(x, y, o.droit ? { button: 'right' } : {})
  if (o.meta) await page.keyboard.up('Meta')
  // Sur le NOM, l'ouverture attend le délai d'un double-clic (250 ms).
  await page.waitForTimeout(o.sur === 'vignette' || o.droit || o.meta ? 140 : 340)
  await frame(page, 2)
}

/** Ce que montre un menu, lu AU RENDU. */
const lireMenu = (page, sel = '#calque-menu') =>
  page.evaluate((s) => {
    const m = document.querySelector(s)
    if (m === null) return { ouvert: false }
    const ouvert = m.style.display === 'block' && m.getClientRects().length > 0
    const b = m.getBoundingClientRect()
    const cs = getComputedStyle(m)
    const seq = [...m.querySelectorAll('button, .filet')].map((e) => {
      if (!(e instanceof HTMLButtonElement)) return { filet: true }
      const r = e.getBoundingClientRect()
      const lib = e.querySelector('.lib') ?? e
      const lr = lib.getBoundingClientRect()
      const c = e.querySelector('svg.coche')
      const cc = c === null ? null : getComputedStyle(c)
      const cr = c?.getBoundingClientRect()
      return {
        t: e.textContent.trim(), h: r.height, x: r.x, w: r.width, fs: getComputedStyle(lib).fontSize, fw: getComputedStyle(lib).fontWeight,
        libX: lr.x, disabled: e.disabled, titre: e.title, couleur: getComputedStyle(e).color, opacite: Number(getComputedStyle(e).opacity),
        coche: c === null ? null : { aria: e.getAttribute('aria-checked'), vis: cc.visibility, w: cr.width, h: cr.height, x: cr.x, couleur: cc.color },
        role: e.getAttribute('role'),
      }
    })
    const py = parseFloat(m.style.getPropertyValue('--pointe-y'))
    return {
      ouvert,
      b: { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, bas: b.bottom },
      seq,
      textes: seq.map((x) => (x.filet ? '—' : x.t)),
      pointe: m.dataset.pointe ?? null,
      pointeY: Number.isFinite(py) ? b.y + m.clientTop + py + 8 : null,
      rayon: cs.borderTopLeftRadius,
      padding: cs.paddingTop,
      flou: cs.backdropFilter,
      fond: cs.backgroundColor,
    }
  }, sel)

const panneauBoite = (page) => page.evaluate(() => { const r = document.getElementById('calques').getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom } })
const toast = (page) => page.evaluate(() => { const t = document.getElementById('toast'); return t?.classList.contains('visible') ? t.textContent : '' })
const item = (m, t) => m.seq?.find((x) => !x.filet && x.t.startsWith(t))

/** Clic RÉEL sur une entrée du menu ouvert, par son libellé. */
async function cliquerEntree(page, t, sel = '#calque-menu') {
  const pos = await page.evaluate(([lib, s]) => {
    const b = [...document.querySelectorAll(`${s} button`)].find((x) => x.textContent.trim().startsWith(lib))
    if (!b) return null
    const r = b.getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  }, [t, sel])
  if (pos === null) throw new Error(`entrée « ${t} » absente`)
  await page.mouse.click(pos[0], pos[1])
  await page.waitForTimeout(160)
  await frame(page, 2)
}

/** Fermer le menu sans effet de bord pour le cas suivant. */
async function fermerMenu(page) {
  if ((await lireMenu(page)).ouvert) await page.keyboard.press('Escape')
  await page.waitForTimeout(80)
  if (!(await ouvertCalques(page))) await panneau(page, true)
}

/** Ouvre le menu d'un calque par le geste de la tranche : l'activer, puis un
 * clic sur sa rangée. Sur la base, ce clic n'ouvre rien (rouge attendu). */
async function ouvrirParClic(page, id) {
  await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), id)
  await page.waitForTimeout(80)
  await clicRangee(page, id)
  return lireMenu(page)
}

async function capture(page, nom) {
  if (CAPTURES === null) return
  for (const app of ['sombre', 'clair']) {
    await page.evaluate((a) => { if (a === 'clair') document.documentElement.dataset.apparence = 'clair'; else delete document.documentElement.dataset.apparence }, app)
    await frame(page, 2)
    await page.screenshot({ path: `${CAPTURES}/${ETIQUETTE}-${nom}-${app}.png`, clip: { x: 560, y: 0, width: W - 560, height: H } })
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

/** N calques (N−1 ajoutés), le premier tracé si `encre`, le HAUT actif. */
async function calques(page, cdp, n, encre = false) {
  if (encre) {
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 14)
    await tracer(page, cdp, 200, 200, 600, 240)
  }
  for (let k = 1; k < n; k++) {
    await page.evaluate(() => window.__encre.layerHooks.onAdd())
    await page.waitForTimeout(40)
    if (encre) await tracer(page, cdp, 200 + 20 * k, 260 + 60 * k, 620, 290 + 50 * k)
  }
  const d = await doc(page)
  if (d.calques.length !== n) throw new Error(`prémisse : ${d.calques.length} calque(s) au lieu de ${n}`)
  return d.calques.sort((a, b) => a.rang - b.rang).map((c) => c.id) // du bas vers le haut
}

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('MENU D’OPTIONS DU CALQUE (bloc 7, Calques T2)', async (j) => {
  /* ───────── (O) (G) (C) (D) — huit calques vides ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      const ids = await calques(page, cdp, 8)
      const [b0, b1, , , b4, , , b7] = ids
      await panneau(page, true)

      await section(j, '(O) ouverture', async () => {
        // Clic sur une rangée NON active : elle s'active, aucun menu.
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), b7)
        await clicRangee(page, b4)
        let m = await lireMenu(page)
        let d = await doc(page)
        j.cas('(O) clic sur une rangée NON active : elle devient active, aucun menu', 'actif b4 · fermé', { actif: d.actif === b4, menu: m.ouvert }, d.actif === b4 && !m.ouvert)
        // Re-clic sur elle, désormais active : le menu s'ouvre.
        await clicRangee(page, b4)
        m = await lireMenu(page)
        j.cas('(O) clic sur la rangée DÉJÀ active (nom) : le menu s’ouvre', 'ouvert', m.ouvert, m.ouvert === true)
        await fermerMenu(page)

        // (O) Sur le NOM, l'ouverture attend le délai d'un double-clic : un DOUBLE-
        // clic renomme sans que le menu soit jamais RENDU (sonde à chaque frame).
        const sonder = () => page.evaluate(() => {
          const m = document.getElementById('calque-menu'); const t0 = performance.now(); window.__sondeMenu = []
          const f = (now) => { window.__sondeMenu.push({ t: Math.round(now - t0), ouvert: m.style.display === 'block' && m.getClientRects().length > 0 }); if (now - t0 < 700) requestAnimationFrame(f) }
          requestAnimationFrame(f)
        })
        const lireSonde = () => page.evaluate(() => window.__sondeMenu)
        const nomA = (await boiteRangee(page, await rangDe(page, b4))).nom
        await sonder()
        await page.mouse.move(nomA[0], nomA[1])
        await page.mouse.down(); await page.mouse.up()
        await page.waitForTimeout(110)
        await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 })
        await page.waitForTimeout(700)
        let sd = await lireSonde()
        const champ = await page.evaluate(() => { const a = document.activeElement; return a instanceof HTMLInputElement && a.type === 'text' })
        j.cas('(O) DOUBLE-clic sur le nom de l’active : renommage, et le menu n’est rendu à AUCUNE frame', `champ · 0 frame ouverte sur ${sd?.length}`,
          { champ, framesOuvert: sd.filter((x) => x.ouvert).length, frames: sd.length }, champ && sd.length > 5 && sd.every((x) => !x.ouvert))
        await page.keyboard.press('Escape')
        await page.waitForTimeout(150)
        // Clic SIMPLE sur le nom : fermé pendant le délai, ouvert ensuite.
        await sonder()
        await page.mouse.click(nomA[0], nomA[1])
        await page.waitForTimeout(700)
        sd = await lireSonde()
        const ouv = sd.filter((x) => x.ouvert)
        j.cas('(O) clic SIMPLE sur le nom : le menu s’ouvre une fois le délai du double-clic passé, et reste ouvert', 'première frame ouverte ≥ 200 ms · ouvert à la fin',
          { premiere: ouv[0]?.t ?? null, fin: sd.at(-1)?.ouvert }, ouv.length > 0 && ouv[0].t >= 200 && sd.at(-1)?.ouvert === true)
        j.cas('CONTRE-PREUVE — le même clic simple lu « jamais ouvert »', 'aucune frame ouverte', ouv.length, ouv.length === 0, { contrePreuve: true })
        // Un posé dans le délai l'annule : le panneau se replie (touche L), rien ne s'ouvre plus tard.
        await fermerMenu(page)
        await page.mouse.click(nomA[0], nomA[1])
        await page.waitForTimeout(60)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(400)
        m = await lireMenu(page)
        j.cas('(O) Échap pendant le délai : le menu ne s’ouvre pas après coup', 'fermé', m.ouvert, m.ouvert === false)
        if (!(await ouvertCalques(page))) await panneau(page, true)
        await clicRangee(page, b4)
        m = await lireMenu(page)
        // Re-clic sur la même rangée : il se ferme, et ne se rouvre pas au relâché.
        await clicRangee(page, b4)
        await page.waitForTimeout(120)
        m = await lireMenu(page)
        j.cas('(O) re-clic sur la rangée du menu : il se FERME (pas rouvert au relâché)', 'fermé', m.ouvert, m.ouvert === false)
        // Clic sur la vignette de l'active : ouvre aussi.
        await clicRangee(page, b4, { sur: 'vignette' })
        m = await lireMenu(page)
        j.cas('(O) clic sur la VIGNETTE de l’active : le menu s’ouvre', 'ouvert', m.ouvert, m.ouvert === true)
        await fermerMenu(page)
        // Clic droit (alias) sur une rangée non active : ouvert, sans l'activer.
        await clicRangee(page, b1, { droit: true })
        m = await lireMenu(page)
        d = await doc(page)
        const rb1 = await boiteRangee(page, await rangDe(page, b1))
        j.cas('(O) clic droit (alias) : le menu s’ouvre, POINTÉ sur la rangée cliquée', 'ouvert · pointe sur la rangée',
          { ouvert: m.ouvert, pointeY: m.pointeY, rangee: rb1?.cy, actif: d.actif === b4 },
          m.ouvert && proche(m.pointeY, rb1?.cy, 1.5) && d.actif === b4)
        await fermerMenu(page)
        // Les commandes de la rangée active n'ouvrent pas le menu.
        const rgA = await rangDe(page, b4)
        await page.click(`${rangee(rgA)} .blend`)
        await page.waitForTimeout(140)
        m = await lireMenu(page)
        const fusion = await page.evaluate(() => document.getElementById('blend-pop').style.display === 'flex')
        j.cas('(O) la LETTRE de l’active ouvre Fusion, pas le menu', 'Fusion · menu fermé', { fusion, menu: m.ouvert }, fusion && !m.ouvert)
        // Fusion ouverte, clic sur l'active : il ferme Fusion, et ne fait que ça.
        await clicRangee(page, b4)
        m = await lireMenu(page)
        const fusionApres = await page.evaluate(() => document.getElementById('blend-pop').style.display === 'flex')
        j.cas('(O) Fusion ouverte, clic sur l’active : Fusion se ferme, AUCUN menu (une chose par clic)', 'Fusion fermée · menu fermé', { fusion: fusionApres, menu: m.ouvert }, !fusionApres && !m.ouvert)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(100)
        if (!(await ouvertCalques(page))) await panneau(page, true)
        const vis0 = (await page.evaluate((x) => window.__encre.stack.layers().find((l) => l.id === x).visible, b4))
        await page.click(`${rangee(rgA)} input[type="checkbox"]`)
        await page.waitForTimeout(140)
        m = await lireMenu(page)
        const vis1 = (await page.evaluate((x) => window.__encre.stack.layers().find((l) => l.id === x).visible, b4))
        j.cas('(O) la CASE œil de l’active bascule la visibilité, pas de menu', 'visible inversé · fermé', { vis0, vis1, menu: m.ouvert }, vis0 !== vis1 && !m.ouvert)
        await page.click(`${rangee(rgA)} input[type="checkbox"]`)
        await page.waitForTimeout(140)
        // Un mot d'état de l'active : sa sortie, pas le menu.
        await page.evaluate((x) => window.__encre.layerHooks.onAlphaLock(x), b4)
        await page.waitForTimeout(120)
        await frame(page, 2)
        if ((await page.$(`${rangee(rgA)} .etat[data-etat="alpha"]`)) !== null) await page.click(`${rangee(rgA)} .etat[data-etat="alpha"]`)
        await page.waitForTimeout(140)
        m = await lireMenu(page)
        d = await doc(page)
        j.cas('(O) un MOT d’état de l’active fait sa sortie, pas de menu', 'alpha false · fermé', { alpha: cq(d, b4).alpha, menu: m.ouvert }, !cq(d, b4).alpha && !m.ouvert)
        if (cq(d, b4).alpha) await page.evaluate((x) => window.__encre.layerHooks.onAlphaLock(x), b4)

        // GLISSER de réordonnancement depuis l'active : réordonne, pas de menu.
        const rang0 = await rangDe(page, b4)
        const bb = await boiteRangee(page, rang0)
        await page.mouse.move(bb.nom[0], bb.nom[1])
        await page.mouse.down()
        await page.mouse.move(bb.nom[0], bb.nom[1] + 70, { steps: 8 })
        await page.mouse.move(bb.nom[0], bb.nom[1] + 120, { steps: 6 })
        await page.mouse.up()
        await page.waitForTimeout(160)
        m = await lireMenu(page)
        const rang1 = await rangDe(page, b4)
        j.cas('(O) GLISSER l’active de 120 px : elle change de rang, AUCUN menu', 'rang changé · fermé', { rang0, rang1, menu: m.ouvert }, rang1 !== rang0 && !m.ouvert)
        j.cas('CONTRE-PREUVE — le même glisser lu « ouvre le menu »', 'ouvert', m.ouvert, m.ouvert === true, { contrePreuve: true })
        // Sous le seuil (4 px) : c'est un CLIC, donc le menu de l'active.
        const bs = await boiteRangee(page, rang1)
        await page.mouse.move(bs.nom[0], bs.nom[1])
        await page.mouse.down()
        await page.mouse.move(bs.nom[0] + 3, bs.nom[1] + 4, { steps: 3 })
        await page.mouse.up()
        // Sur le NOM, l'ouverture est différée de DELAI_DOUBLE_CLIC_MS (250) : même
        // attente que `clicRangee` sur le nom, sinon la lecture court contre le minuteur.
        await page.waitForTimeout(340)
        m = await lireMenu(page)
        j.cas('(O) un geste SOUS le seuil de glisser (4 px) reste un clic : menu ouvert, rang inchangé', 'ouvert · rang ' + rang1,
          { menu: m.ouvert, rang: await rangDe(page, b4) }, m.ouvert && (await rangDe(page, b4)) === rang1)
        await fermerMenu(page)

        // ⌘clic : jamais le menu.
        await clicRangee(page, b4, { meta: true })
        m = await lireMenu(page)
        j.cas('(O) ⌘clic sur l’ACTIVE : aucun menu', 'fermé', m.ouvert, m.ouvert === false)
        j.cas('CONTRE-PREUVE — ce ⌘clic lu « ouvre le menu »', 'ouvert', m.ouvert, m.ouvert === true, { contrePreuve: true })
        await clicRangee(page, b1, { meta: true })
        m = await lireMenu(page)
        d = await doc(page)
        j.cas('(O) ⌘clic sur une autre : sélection multiple, aucun menu', 'secondary [b1] · fermé', { sec: d.secondary, menu: m.ouvert }, d.secondary.length === 1 && d.secondary[0] === b1 && !m.ouvert)
        await clicRangee(page, b4)
        m = await lireMenu(page)
        d = await doc(page)
        j.cas('(O) clic sur l’active EN sélection multiple : la sélection part, rien de plus (pas de menu)', '0 secondaire · fermé', { sec: d.secondary.length, menu: m.ouvert }, d.secondary.length === 0 && !m.ouvert)
        await clicRangee(page, b4)
        m = await lireMenu(page)
        j.cas('(O) le clic suivant sur l’active ouvre le menu', 'ouvert', m.ouvert, m.ouvert === true)
        await fermerMenu(page)
      })

      await section(j, '(G)(C) géométrie et contenu', async () => {
        const pb = await panneauBoite(page)
        // Rangée du MILIEU : de la place des deux côtés → centré sur elle.
        let m = await ouvrirParClic(page, b4)
        const rb = await boiteRangee(page, await rangDe(page, b4))
        j.cas('(G) largeur 208', 208, m.b?.w, m.ouvert && proche(m.b.w, 208, 0.5))
        j.cas('(G) à 8 px du bord GAUCHE du panneau', 8, m.ouvert ? pb.x - m.b.r : null, m.ouvert && proche(pb.x - m.b.r, 8, 0.6))
        j.cas('(G) centré sur SA rangée (place suffisante)', `centre ${rb?.cy?.toFixed(1)}`, m.ouvert ? +(m.b.y + m.b.h / 2).toFixed(1) : null,
          m.ouvert && proche(m.b.y + m.b.h / 2, rb.cy, 1.5))
        j.cas('(G) pointe à droite, sur le centre de la rangée', `droite · ${rb?.cy?.toFixed(1)}`, { pointe: m.pointe, y: m.pointeY },
          m.pointe === 'droite' && proche(m.pointeY, rb.cy, 1.5))
        // La pointe porte un liseré (dégradés) dans les DEUX thèmes, lu au rendu.
        const lisere = await page.evaluate(() => {
          const r = {}
          for (const app of ['sombre', 'clair']) {
            if (app === 'clair') document.documentElement.dataset.apparence = 'clair'; else delete document.documentElement.dataset.apparence
            r[app] = getComputedStyle(document.getElementById('calque-menu'), '::before').backgroundImage
          }
          delete document.documentElement.dataset.apparence
          return r
        })
        j.cas('(G) la pointe porte un liseré sur ses deux côtés obliques, dans les deux thèmes', '2 dégradés × 2 thèmes',
          lisere, ['sombre', 'clair'].every((a) => (lisere[a]?.match(/linear-gradient/g) ?? []).length === 2))
        await capture(page, 'milieu')
        // contre-preuves sur ce décor
        await page.evaluate(() => { document.getElementById('calque-menu').style.setProperty('--pointe-y', '12px') })
        const mSab = await lireMenu(page)
        j.cas('CONTRE-PREUVE — pointe déplacée (12 px) lue « sur la rangée »', 'sur la rangée', mSab.pointeY, proche(mSab.pointeY, rb.cy, 1.5), { contrePreuve: true })
        await page.evaluate(() => { document.getElementById('calque-menu').style.left = '100px' })
        const mSab2 = await lireMenu(page)
        j.cas('CONTRE-PREUVE — menu déplacé (left 100) lu « à 8 px du panneau »', 8, pb.x - mSab2.b.r, proche(pb.x - mSab2.b.r, 8, 0.6), { contrePreuve: true })
        await fermerMenu(page)
        m = await ouvrirParClic(page, b4)

        // (G) facture
        const btns = (m.seq ?? []).filter((x) => !x.filet)
        j.cas('(G) lignes de 32, texte 13/400 aligné à gauche', '32 · 13px · 400',
          { h: [...new Set(btns.map((x) => Math.round(x.h)))], fs: [...new Set(btns.map((x) => x.fs))], fw: [...new Set(btns.map((x) => x.fw))] },
          btns.length > 0 && btns.every((x) => proche(x.h, 32, 0.5) && x.fs === '13px' && x.fw === '400' && x.libX - x.x <= 12))
        j.cas('(G) rayon 12, rembourrage 6, flou d’arrière-plan', '12px · 6px · blur',
          { rayon: m.rayon, padding: m.padding, flou: m.flou }, m.rayon === '12px' && m.padding === '6px' && /blur/.test(m.flou ?? ''))
        const sup = item(m, 'Supprimer')
        j.cas('(G) « Supprimer » en rouge (--danger), en DERNIER', 'rgb(255, 69, 58) · dernier', { couleur: sup?.couleur, dernier: m.textes?.at(-1) },
          sup?.couleur === 'rgb(255, 69, 58)' && m.textes?.at(-1) === 'Supprimer')

        // (C) contenu
        j.cas('(C) contenu Encre dans l’ordre de Procreate, trois filets', ORDRE.join(' · '), (m.textes ?? []).join(' · '), JSON.stringify(m.textes) === JSON.stringify(ORDRE))
        const permute = [...(m.textes ?? [])]
        ;[permute[0], permute[1]] = [permute[1], permute[0]]
        j.cas('CONTRE-PREUVE — ordre permuté lu « exact »', 'exact', permute.join(' · '), JSON.stringify(permute) === JSON.stringify(ORDRE), { contrePreuve: true })
        const tout = (m.textes ?? []).join(' ')
        j.cas('(C) aucun « ✓ (désactiver) », aucun « Alpha Lock », aucune entrée sans moteur (Copier, Masque, Inverser, Référence)', 'absents', tout,
          m.ouvert && !/✓|désactiver|déverrouiller|Alpha Lock|Copier|^Masque$|Inverser|Référence/.test(tout) && !(m.textes ?? []).includes('Masque'))
        j.cas('(C) les cinq bascules portent une coche SVG 14 à droite, en --accent', 'svg 14 · à droite · rgb(10, 132, 255)',
          BASCULES.map((t) => { const x = item(m, t); return x?.coche ? [t, Math.round(x.coche.w), x.coche.x > x.libX + 40, x.coche.couleur, x.role] : [t, 'absente'] }),
          BASCULES.every((t) => { const x = item(m, t); return x?.coche != null && proche(x.coche.w, 14, 0.5) && proche(x.coche.h, 14, 0.5) && x.coche.x > x.x + x.w - 40 && x.coche.couleur === 'rgb(10, 132, 255)' && x.role === 'menuitemcheckbox' }))
        j.cas('(C) calque neutre : toutes les coches DÉCOCHÉES et invisibles', 'false · hidden ×5',
          BASCULES.map((t) => [item(m, t)?.coche?.aria, item(m, t)?.coche?.vis]),
          BASCULES.every((t) => item(m, t)?.coche?.aria === 'false' && item(m, t)?.coche?.vis === 'hidden'))
        await fermerMenu(page)

        // (C) coche = DOCUMENT : les six états posés au document.
        await page.evaluate((x) => {
          const E = window.__encre
          E.layerHooks.onAlphaLock(x)
          E.layerHooks.onClip(x)
          E.stack.setAssisted(x, true)
          E.stack.setEncrage(x) // ColorDrop T7 : le calque de référence
          E.layerHooks.onSolo(x)
          E.layerHooks.onLayerLock(x)
        }, b4)
        await page.waitForTimeout(150)
        m = await ouvrirParClic(page, b4)
        let d = await doc(page)
        const encrage = await page.evaluate(() => window.__encre.stack.encrageId())
        const etatDoc = { 'Verrou alpha': cq(d, b4).alpha, 'Masque d’écrêtage': cq(d, b4).clip, 'Dessin assisté': cq(d, b4).assiste, 'Calque de référence': encrage === b4, Solo: d.solo === b4, Verrouiller: cq(d, b4).locked }
        j.cas('(C) six états posés au document : six coches COCHÉES et VISIBLES', 'true · visible ×6',
          { doc: etatDoc, menu: BASCULES.map((t) => [item(m, t)?.coche?.aria, item(m, t)?.coche?.vis]) },
          Object.values(etatDoc).every(Boolean) && BASCULES.every((t) => item(m, t)?.coche?.aria === 'true' && item(m, t)?.coche?.vis === 'visible'))
        await capture(page, 'coches')
        // Le document change SOUS le menu ouvert : la coche suit.
        await page.evaluate((x) => window.__encre.layerHooks.onAlphaLock(x), b4)
        await page.waitForTimeout(150)
        await frame(page, 2)
        m = await lireMenu(page)
        d = await doc(page)
        j.cas('(C) le document change sous le menu ouvert (verrou alpha retiré) : la coche suit', 'alpha false · coche false/hidden · menu ouvert',
          { alpha: cq(d, b4).alpha, coche: item(m, 'Verrou alpha')?.coche, ouvert: m.ouvert },
          m.ouvert && !cq(d, b4).alpha && item(m, 'Verrou alpha')?.coche?.aria === 'false' && item(m, 'Verrou alpha')?.coche?.vis === 'hidden')
        await page.evaluate(() => { const b = [...document.querySelectorAll('#calque-menu button')].find((x) => x.textContent.trim() === 'Verrou alpha'); b?.setAttribute('aria-checked', 'true') })
        m = await lireMenu(page)
        j.cas('CONTRE-PREUVE — coche forcée à « cochée » lue « = document »', 'false', item(m, 'Verrou alpha')?.coche?.aria, item(m, 'Verrou alpha')?.coche?.aria === String(cq(d, b4).alpha), { contrePreuve: true })
        await fermerMenu(page)
        await page.evaluate((x) => {
          const E = window.__encre
          E.layerHooks.onClip(x)
          E.stack.setAssisted(x, false)
          E.layerHooks.onSolo(x)
          E.layerHooks.onLayerLock(x)
        }, b4)
        await page.waitForTimeout(150)

        // (G) rangée du HAUT : jamais au-dessus du haut du panneau, pointe sur elle.
        m = await ouvrirParClic(page, b7)
        const rh = await boiteRangee(page, await rangDe(page, b7))
        j.cas('(G) rangée du HAUT : le menu ne monte pas au-dessus du panneau, la pointe vise la rangée', `haut ≥ ${pb.y} · pointe ${rh?.cy?.toFixed(1)}`,
          { haut: m.b?.y, pointeY: m.pointeY }, m.ouvert && m.b.y >= pb.y - 0.5 && proche(m.pointeY, rh.cy, 1.5))
        await capture(page, 'haut')
        await fermerMenu(page)

        // (D) rangée du BAS : les trois entrées impossibles, grisées, disent pourquoi.
        m = await ouvrirParClic(page, b0)
        const rbas = await boiteRangee(page, await rangDe(page, b0))
        const imp = ['Fusionner vers le bas', 'Combiner vers le bas', 'Masque d’écrêtage'].map((t) => ({ t, dis: item(m, t)?.disabled, titre: item(m, t)?.titre, op: item(m, t)?.opacite }))
        j.cas('(D) rangée du bas : Fusionner, Combiner, Masque d’écrêtage GRISÉS, infobulle « calque du bas »', 'disabled · « …calque du bas » · opacité < 0,5', imp,
          imp.every((x) => x.dis === true && /calque du bas/.test(x.titre ?? '') && x.op < 0.5))
        j.cas('(D) les entrées possibles ne sont pas grisées', 'Dupliquer, Supprimer, Solo… actifs',
          ['Dupliquer', 'Supprimer', 'Solo', 'Verrou alpha', 'Renommer'].map((t) => item(m, t)?.disabled),
          ['Dupliquer', 'Supprimer', 'Solo', 'Verrou alpha', 'Renommer'].every((t) => item(m, t)?.disabled === false))
        j.cas('(G) rangée du bas : pointe sur sa rangée', rbas?.cy, m.pointeY, m.ouvert && proche(m.pointeY, rbas.cy, 1.5))
        await capture(page, 'bas-grise')
        const d0 = await doc(page)
        await cliquerEntree(page, 'Fusionner vers le bas')
        const d1 = await doc(page)
        j.cas('(D) un clic sur une entrée GRISÉE ne change rien au document', `${d0.calques.length} calques`, `${d1.calques.length} calques`, d1.calques.length === d0.calques.length)
        await fermerMenu(page)

        // (G) GAUCHER : à 8 px du bord DROIT du panneau.
        await page.evaluate(() => { document.documentElement.dataset.main = 'gauche' })
        await page.waitForTimeout(200)
        await frame(page, 2)
        m = await ouvrirParClic(page, b4)
        const pg = await panneauBoite(page)
        j.cas('(G) gaucher : le menu sort à 8 px du bord DROIT, pointe à gauche', '8 · gauche', { ecart: m.ouvert ? m.b.x - pg.r : null, pointe: m.pointe },
          m.ouvert && proche(m.b.x - pg.r, 8, 0.6) && m.pointe === 'gauche')
        await fermerMenu(page)
        await page.evaluate(() => { delete document.documentElement.dataset.main })
        await page.waitForTimeout(200)
      })

      await section(j, '(G) panneau long, dernière rangée', async () => {
        for (let k = 0; k < 8; k++) await page.evaluate(() => window.__encre.layerHooks.onAdd())
        await page.waitForTimeout(200)
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[0])
        await page.waitForTimeout(100)
        await page.evaluate(() => { const l = document.querySelector('#calques .rangées'); l.scrollTop = l.scrollHeight })
        await page.waitForTimeout(150)
        const rb = await boiteRangee(page, 0)
        await clicRangee(page, ids[0])
        const m = await lireMenu(page)
        j.cas('(G) dernière rangée d’un panneau LONG (16 calques, liste défilée) : menu borné en bas, pointe sur la rangée',
          `bas ≤ ${H - 8} · pointe ${rb?.cy?.toFixed(1)}`, { prem: rb?.cy / H, bas: m.b?.bas, pointeY: m.pointeY },
          rb !== null && rb.cy / H > 0.6 && m.ouvert && m.b.bas <= H - 8 + 0.5 && proche(m.pointeY, rb.cy, 1.5))
        await capture(page, 'long-bas')
        await fermerMenu(page)
      })
      j.cas('(G) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── (A) — chaque entrée agit, trois calques encrés ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '(A) chaque entrée agit', async () => {
        const [c0, c1, c2] = await calques(page, cdp, 3, true)
        await panneau(page, true)
        const bascule = async (t, lire, nom) => {
          let m = await ouvrirParClic(page, c2)
          const a = lire(await doc(page))
          await cliquerEntree(page, t)
          const ferme = !(await lireMenu(page)).ouvert
          const b = lire(await doc(page))
          m = await ouvrirParClic(page, c2)
          const coche = item(m, t)?.coche?.aria
          await cliquerEntree(page, t)
          const c = lire(await doc(page))
          j.cas(`(A) « ${t} » bascule ${nom} au document (et la coche le dit), puis le rend`, `${a} → ${!a} (coche ${!a}) → ${a} · menu fermé`,
            { a, b, coche, c, ferme }, a === false && b === true && coche === 'true' && c === false && ferme)
          if (!(await ouvertCalques(page))) await panneau(page, true)
        }
        await bascule('Verrou alpha', (d) => cq(d, c2).alpha, 'alphaLock')
        await bascule('Masque d’écrêtage', (d) => cq(d, c2).clip, 'clip')
        await bascule('Solo', (d) => d.solo === c2, 'soloId')
        await bascule('Verrouiller', (d) => cq(d, c2).locked, 'locked')

        // Dessin assisté : sans guide, l'hôte REFUSE en le disant ; posé, le clic le retire.
        await ouvrirParClic(page, c2)
        await cliquerEntree(page, 'Dessin assisté')
        const refus = await toast(page)
        let d = await doc(page)
        j.cas('(A) « Dessin assisté » sans guide : refus DIT (toast), drapeau inchangé', 'toast « Aucun guide » · false', { toast: refus, assiste: cq(d, c2).assiste },
          /guide/i.test(refus) && cq(d, c2).assiste === false)
        await page.evaluate((x) => window.__encre.stack.setAssisted(x, true), c2)
        await page.waitForTimeout(120)
        await ouvrirParClic(page, c2)
        await cliquerEntree(page, 'Dessin assisté')
        d = await doc(page)
        j.cas('(A) « Dessin assisté » posé : le clic le retire', 'false', cq(d, c2).assiste, cq(d, c2).assiste === false)

        // Renommer : le champ de renommage, dans la rangée, focalisé.
        await ouvrirParClic(page, c2)
        await cliquerEntree(page, 'Renommer')
        const champ = await page.evaluate((s) => { const a = document.activeElement; return a instanceof HTMLInputElement && a.type === 'text' && a.closest(s) !== null }, rangee(await rangDe(page, c2)))
        j.cas('(A) « Renommer » : un champ focalisé dans la rangée', 'champ', champ, champ === true)
        await page.keyboard.type('Encre T2')
        await page.keyboard.press('Enter')
        await page.waitForTimeout(150)
        d = await doc(page)
        j.cas('(A) … et le nom est au document', 'Encre T2', cq(d, c2).nom, cq(d, c2).nom === 'Encre T2')

        // Sélectionner : la sélection = les traits du calque.
        await ouvrirParClic(page, c2)
        await cliquerEntree(page, 'Sélectionner')
        const sel = await page.evaluate(() => window.encre.appeler('document.selection'))
        const attendus = await page.evaluate((x) => window.__encre.strokes.filter((s) => !s.deleted && s.layerId === x).map((s) => s.id), c2)
        j.cas('(A) « Sélectionner » : la sélection = tous les traits du calque', JSON.stringify(attendus), JSON.stringify(sel?.sortie?.ids),
          sel?.ok === true && attendus.length > 0 && JSON.stringify([...sel.sortie.ids].sort((a, b) => a - b)) === JSON.stringify([...attendus].sort((a, b) => a - b)))
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')
        await page.waitForTimeout(150)
        await choisirOutil(page, 'pinceau')
        await panneau(page, true)

        // CONTRE-PREUVE : une entrée sans écouteur ne fait rien.
        await ouvrirParClic(page, c2)
        await page.evaluate(() => { const b = [...document.querySelectorAll('#calque-menu button')].find((x) => x.textContent.trim() === 'Dupliquer'); b?.replaceWith(b.cloneNode(true)) })
        const nAv = (await doc(page)).calques.length
        await cliquerEntree(page, 'Dupliquer')
        const nSab = (await doc(page)).calques.length
        j.cas('CONTRE-PREUVE — « Dupliquer » privé de son écouteur, lu « duplique »', `${nAv + 1}`, `${nSab}`, nSab === nAv + 1, { contrePreuve: true })
        // Le sabotage a laissé une entrée muette : recharger le menu par une nouvelle page n'est pas possible ici,
        // on remet le bouton d'origine en rechargeant la page plus bas (section suivante).
        await fermerMenu(page)

        // Remplir le calque : un trait de plus sur c1.
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), c1)
        const t0 = cq(await doc(page), c1).traits
        await ouvrirParClic(page, c1)
        await cliquerEntree(page, 'Remplir le calque')
        const t1 = cq(await doc(page), c1).traits
        j.cas('(A) « Remplir le calque » : un trait de remplissage de plus sur le calque', `${t0} → ${t0 + 1}`, `${t0} → ${t1}`, t1 === t0 + 1)
        // Vider : zéro trait vivant sur c1, les autres intacts.
        const avV = await doc(page)
        await ouvrirParClic(page, c1)
        await cliquerEntree(page, 'Vider')
        const apV = await doc(page)
        j.cas('(A) « Vider » : le calque n’a plus de trait, les autres sont intacts', `c1 0 · c0 ${cq(avV, c0).traits} · c2 ${cq(avV, c2).traits}`,
          `c1 ${cq(apV, c1).traits} · c0 ${cq(apV, c0).traits} · c2 ${cq(apV, c2).traits}`,
          cq(apV, c1).traits === 0 && cq(apV, c0).traits === cq(avV, c0).traits && cq(apV, c2).traits === cq(avV, c2).traits)
        if (!(await ouvertCalques(page))) await panneau(page, true)
      })
      j.cas('(A) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── (A) suite — entrées de structure, page neuve (le sabotage est parti) ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '(A) structure', async () => {
        const [c0, c1, c2, c3] = await calques(page, cdp, 4)
        await panneau(page, true)
        let n = (await doc(page)).calques.length
        await ouvrirParClic(page, c3)
        await cliquerEntree(page, 'Dupliquer')
        let d = await doc(page)
        j.cas('(A) « Dupliquer » : un calque de plus', `${n} → ${n + 1}`, `${n} → ${d.calques.length}`, d.calques.length === n + 1)
        n = d.calques.length
        const actif = d.actif
        await ouvrirParClic(page, actif)
        await cliquerEntree(page, 'Supprimer')
        d = await doc(page)
        j.cas('(A) « Supprimer » : ce calque part', `${n - 1} · ${actif} absent`, `${d.calques.length} · ${cq(d, actif) ? 'présent' : 'absent'}`, d.calques.length === n - 1 && !cq(d, actif))
        n = d.calques.length
        await ouvrirParClic(page, c3)
        await cliquerEntree(page, 'Fusionner vers le bas')
        d = await doc(page)
        j.cas('(A) « Fusionner vers le bas » : un calque de moins', `${n - 1}`, `${d.calques.length}`, d.calques.length === n - 1)
        await ouvrirParClic(page, c1)
        await cliquerEntree(page, 'Combiner vers le bas')
        d = await doc(page)
        j.cas('(A) « Combiner vers le bas » : ce calque et celui du dessous dans UN groupe', 'même groupe non nul', [cq(d, c1)?.groupe, cq(d, c0)?.groupe],
          cq(d, c1)?.groupe != null && cq(d, c1).groupe === cq(d, c0).groupe)
        // Combiner sur un calque déjà groupé : grisé, et l'infobulle le dit.
        let m = await ouvrirParClic(page, c1)
        j.cas('(D) « Combiner vers le bas » sur un calque déjà groupé : grisé, infobulle « déjà dans un groupe »', 'disabled · groupe',
          { dis: item(m, 'Combiner')?.disabled, titre: item(m, 'Combiner')?.titre }, item(m, 'Combiner')?.disabled === true && /déjà dans un groupe/.test(item(m, 'Combiner')?.titre ?? ''))
        await fermerMenu(page)

        // (M) le menu du GROUPE : même habillage, contenu inchangé. Indépendant des
        // cas ci-dessus : si « Combiner » n'a pas groupé (base), le hook le fait.
        if (cq(d, c1)?.groupe == null) {
          await page.evaluate(([a, b]) => window.__encre.layerHooks.onGroupCreate([a, b]), [c0, c1])
          await page.waitForTimeout(150)
          d = await doc(page)
        }
        if (!(await ouvertCalques(page))) await panneau(page, true)
        const gid = cq(d, c1).groupe?.id // `groupOf` rend le GROUPE, son id est dedans
        await page.click('#calques .rangée.groupe', { button: 'right' })
        await page.waitForTimeout(150)
        m = await lireMenu(page, '#groupe-menu')
        const pb = await panneauBoite(page)
        const gb = await page.evaluate(() => { const r = document.querySelector('#calques .rangée.groupe').getBoundingClientRect(); return r.y + r.height / 2 })
        j.cas('(M) menu de groupe : à 8 px du panneau, ≥ 208, pointe sur l’entête, rayon 12, lignes 32', '8 · 208 · pointe · 12px · 32',
          { ecart: m.ouvert ? pb.x - m.b.r : null, w: m.b?.w, pointeY: m.pointeY, entete: gb, rayon: m.rayon, h: [...new Set((m.seq ?? []).map((x) => Math.round(x.h)))] },
          m.ouvert && proche(pb.x - m.b.r, 8, 0.6) && m.b.w >= 207.5 && proche(m.pointeY, gb, 1.5) && m.rayon === '12px' && m.seq.every((x) => proche(x.h, 32, 0.5)))
        // « Aplatir » y entre en T6 (A6) ; le reste est INCHANGÉ.
        j.cas('(M) menu de groupe : contenu inchangé, « Aplatir » ajouté (T6), Supprimer en rouge', 'Renommer · Dissoudre le groupe · Aplatir · Supprimer le groupe (2 calques)', m.textes,
          JSON.stringify(m.textes) === JSON.stringify(['Renommer', 'Dissoudre le groupe', 'Aplatir', 'Supprimer le groupe (2 calques)']) && m.seq?.[3]?.couleur === 'rgb(255, 69, 58)')
        await capture(page, 'groupe')
        await page.keyboard.press('Escape')
        await page.waitForTimeout(150)
        m = await lireMenu(page, '#groupe-menu')
        j.cas('(M) Échap ferme le menu de groupe, le panneau reste ouvert', 'fermé · panneau ouvert', { menu: m.ouvert, panneau: await ouvertCalques(page) }, !m.ouvert && (await ouvertCalques(page)))

        // (M) l'effectif change SOUS le menu de groupe ouvert (une copie d'un
        // membre naît dans le groupe, puis ⌘Z la retire) : le libellé suit.
        const effectif = () => page.evaluate((g) => window.__encre.stack.membersOf(g).length, gid)
        const libGroupe = async () => (await lireMenu(page, '#groupe-menu')).textes?.at(-1) ?? null
        if (!(await ouvertCalques(page))) await panneau(page, true) // l'Échap de la base l'a refermé
        await page.click('#calques .rangée.groupe', { button: 'right' })
        await page.waitForTimeout(150)
        m = await lireMenu(page, '#groupe-menu')
        const sup0 = m.seq?.at(-1)
        j.cas('(M) « Supprimer le groupe » possible : actif, et son infobulle dit ce qu’il fait', 'actif · infobulle d’action',
          { dis: sup0?.disabled, titre: sup0?.titre }, m.ouvert && sup0?.disabled === false && /Supprime le groupe/.test(sup0?.titre ?? ''))
        const n0 = await effectif()
        await page.evaluate((x) => window.__encre.layerHooks.onDuplicate(x), c1)
        await page.waitForTimeout(150)
        await frame(page, 2)
        const n1 = await effectif()
        const l1 = await libGroupe()
        await page.keyboard.press('Meta+z')
        await page.waitForTimeout(200)
        await frame(page, 2)
        const n2 = await effectif()
        const l2 = await libGroupe()
        const ouvertApres = (await lireMenu(page, '#groupe-menu')).ouvert
        j.cas('(M) menu de groupe OUVERT : la copie d’un membre puis ⌘Z changent l’effectif, le libellé suit le document',
          `${n0} → ${n0 + 1} → ${n0} · libellé au même effectif · menu ouvert`, { n0, n1, l1, n2, l2, ouvert: ouvertApres },
          n1 === n0 + 1 && n2 === n0 && l1 === `Supprimer le groupe (${n1} calques)` && l2 === `Supprimer le groupe (${n2} calques)` && ouvertApres)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(120)
        // Le groupe porte TOUS les calques : « Supprimer le groupe » grisé, et il dit pourquoi.
        for (const l of (await doc(page)).calques) if (l.groupe?.id !== gid) await page.evaluate((x) => window.__encre.layerHooks.onDelete(x), l.id)
        await page.waitForTimeout(150)
        if (!(await ouvertCalques(page))) await panneau(page, true)
        await page.click('#calques .rangée.groupe', { button: 'right' })
        await page.waitForTimeout(150)
        m = await lireMenu(page, '#groupe-menu')
        const supG = m.seq?.at(-1)
        j.cas('(M) groupe = tous les calques : « Supprimer le groupe » grisé, infobulle « au moins un calque »', 'disabled · au moins un calque',
          { n: (await doc(page)).calques.length, effectif: await effectif(), dis: supG?.disabled, titre: supG?.titre },
          supG?.disabled === true && /au moins un calque/.test(supG?.titre ?? ''))
        await page.keyboard.press('Escape')
        await page.waitForTimeout(120)
        if (!(await ouvertCalques(page))) await panneau(page, true)
        void c2

        // (D) UN SEUL calque : Supprimer grisé avec sa raison.
        for (const l of (await doc(page)).calques.slice(1)) await page.evaluate((x) => window.__encre.layerHooks.onDelete(x), l.id)
        await page.waitForTimeout(150)
        const seul = (await doc(page)).calques[0].id
        m = await ouvrirParClic(page, seul)
        j.cas('(D) un seul calque : « Supprimer » grisé, infobulle « au moins un calque »', 'disabled · au moins un', { n: (await doc(page)).calques.length, dis: item(m, 'Supprimer')?.disabled, titre: item(m, 'Supprimer')?.titre },
          item(m, 'Supprimer')?.disabled === true && /au moins un calque/.test(item(m, 'Supprimer')?.titre ?? ''))
        await fermerMenu(page)
      })
      j.cas('(A) structure — aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── (F) — fermetures ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '(F) fermetures', async () => {
        const [, c1] = await calques(page, cdp, 2, true)
        // Échap sous une SÉLECTION vivante : le menu seul part (clic droit : le
        // chemin commun base/patch, pour que la base montre l'ancien Échap).
        await page.evaluate((x) => window.__encre.layerHooks.onSelectContents(x), c1)
        await page.waitForTimeout(150)
        const sel0 = await page.evaluate(() => window.encre.appeler('document.selection'))
        await panneau(page, true)
        await clicRangee(page, c1, { droit: true })
        let m = await lireMenu(page)
        if (!m.ouvert) throw new Error('prémisse : le clic droit n’a pas ouvert le menu')
        await page.keyboard.press('Escape')
        await page.waitForTimeout(150)
        m = await lireMenu(page)
        const sel1 = await page.evaluate(() => window.encre.appeler('document.selection'))
        j.cas('(F) Échap ferme le menu, et RIEN d’autre : le panneau reste ouvert, la sélection reste', `fermé · panneau · ${sel0?.sortie?.ids?.length} traits sélectionnés`,
          { menu: m.ouvert, panneau: await ouvertCalques(page), sel: sel1?.sortie?.ids?.length },
          !m.ouvert && (await ouvertCalques(page)) && (sel0?.sortie?.ids?.length ?? 0) > 0 && sel1?.sortie?.ids?.length === sel0.sortie.ids.length)
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')
        await page.waitForTimeout(120)
        await choisirOutil(page, 'pinceau')

        // Échap sous un réglage d'AJUSTEMENT : le réglage n'est pas annulé.
        await panneau(page, false)
        await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
        await page.mouse.move(400, 600)
        await page.mouse.down()
        await page.mouse.move(500, 600, { steps: 8 })
        await page.mouse.up()
        await page.waitForTimeout(150)
        const aj0 = await page.evaluate(() => ({ actif: window.__encre.ajust().actif, reglage: JSON.stringify(window.__encre.ajust().reglage) }))
        await panneau(page, true)
        await clicRangee(page, c1, { droit: true })
        const mAj = await lireMenu(page)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(150)
        const aj1 = await page.evaluate(() => ({ actif: window.__encre.ajust().actif, reglage: JSON.stringify(window.__encre.ajust().reglage) }))
        m = await lireMenu(page)
        j.cas('(F) Échap sous un réglage d’Ajustement : le menu part, le RÉGLAGE reste (A85)', 'menu fermé · ajust actif · réglage identique',
          { prem: { ajust: aj0.actif, menu: mAj.ouvert }, menu: m.ouvert, aj1 },
          aj0.actif && mAj.ouvert && !m.ouvert && aj1.actif && aj1.reglage === aj0.reglage)
        // FUSION (le menu des modes) seul ouvert sous un réglage : Échap ne ferme
        // que Fusion — même porte que le menu d'options. Le réglage est remis s'il
        // est tombé au cas précédent (la base l'annule) : ce cas juge Fusion seule.
        if (!(await page.evaluate(() => window.__encre.ajust().actif))) {
          await panneau(page, false)
          await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
          await page.mouse.move(400, 600)
          await page.mouse.down()
          await page.mouse.move(500, 600, { steps: 8 })
          await page.mouse.up()
          await page.waitForTimeout(150)
        }
        if (!(await ouvertCalques(page))) await panneau(page, true)
        await page.click(`${rangee(await rangDe(page, c1))} .blend`)
        await page.waitForTimeout(150)
        const fusionAv = await page.evaluate(() => document.getElementById('blend-pop').style.display === 'flex')
        const ajF0 = await page.evaluate(() => ({ actif: window.__encre.ajust().actif, reglage: JSON.stringify(window.__encre.ajust().reglage) }))
        await page.keyboard.press('Escape')
        await page.waitForTimeout(150)
        const fusionAp = await page.evaluate(() => document.getElementById('blend-pop').style.display === 'flex')
        const ajF1 = await page.evaluate(() => ({ actif: window.__encre.ajust().actif, reglage: JSON.stringify(window.__encre.ajust().reglage) }))
        j.cas('(F) Échap sous un réglage d’Ajustement, FUSION ouverte : Fusion part, le RÉGLAGE et le panneau restent (A85)', 'Fusion fermée · ajust actif · réglage identique · panneau ouvert',
          { prem: { fusion: fusionAv, ajust: ajF0.actif }, fusion: fusionAp, ajF1, panneau: await ouvertCalques(page) },
          fusionAv && ajF0.actif && !fusionAp && ajF1.actif && ajF1.reglage === ajF0.reglage && (await ouvertCalques(page)))
        await page.keyboard.press('Escape') // annule le réglage pour la suite
        await page.waitForTimeout(150)
        if ((await page.evaluate(() => window.__encre.ajust().actif))) await page.keyboard.press('Escape')
        await page.waitForTimeout(150)

        // Clic sur la TOILE : menu fermé, aucun trait posé.
        await panneau(page, true)
        await ouvrirParClic(page, c1)
        const v0 = (await doc(page)).vivants
        await page.mouse.move(300, 650)
        await page.mouse.down()
        await page.mouse.move(360, 680, { steps: 6 })
        await page.mouse.up()
        await page.waitForTimeout(200)
        await frame(page, 3)
        m = await lireMenu(page)
        const v1 = (await doc(page)).vivants
        j.cas('(F) un geste sur la TOILE ferme le menu et ne dessine RIEN', `fermé · ${v0} traits`, { menu: m.ouvert, traits: v1 }, !m.ouvert && v1 === v0)

        // Clic AILLEURS dans le panneau (case œil d'une autre rangée) : fermé.
        await panneau(page, true)
        const [c0] = (await doc(page)).calques.sort((a, b) => a.rang - b.rang).map((c) => c.id)
        let mo = await ouvrirParClic(page, c1)
        await page.click(`${rangee(await rangDe(page, c0))} input[type="checkbox"]`)
        await page.waitForTimeout(150)
        m = await lireMenu(page)
        j.cas('(F) clic AILLEURS dans le panneau (case œil d’une autre rangée) : le menu se ferme', 'ouvert → fermé', { avant: mo.ouvert, apres: m.ouvert }, mo.ouvert && !m.ouvert)
        await page.click(`${rangee(await rangDe(page, c0))} input[type="checkbox"]`)
        await page.waitForTimeout(120)
        // … et sur la lettre de l'active : Fusion seule, jamais les deux au même endroit.
        mo = await ouvrirParClic(page, c1)
        await page.click(`${rangee(await rangDe(page, c1))} .blend`)
        await page.waitForTimeout(150)
        m = await lireMenu(page)
        const fusion = await page.evaluate(() => document.getElementById('blend-pop').style.display === 'flex')
        j.cas('(F) clic sur la LETTRE avec le menu ouvert : Fusion s’ouvre SEULE (menu fermé)', 'menu fermé · Fusion', { avant: mo.ouvert, menu: m.ouvert, fusion }, mo.ouvert && !m.ouvert && fusion)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(120)

        // Repli du panneau (touche L) : le menu part avec lui.
        await panneau(page, true)
        mo = await ouvrirParClic(page, c1)
        await page.mouse.move(5, H - 5)
        await page.keyboard.press('l')
        await page.waitForTimeout(200)
        m = await lireMenu(page)
        j.cas('(F) replier le panneau (touche L) referme le menu', 'panneau fermé · menu fermé', { avant: mo.ouvert, panneau: await ouvertCalques(page), menu: m.ouvert },
          mo.ouvert && !(await ouvertCalques(page)) && !m.ouvert)
      })
      j.cas('(F) aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
