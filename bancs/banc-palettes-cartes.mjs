/**
 * BANC DE L'ONGLET PALETTES EN CARTES (bloc 7, Couleurs T9) — la présentation
 * et les menus « + » / « … » à la Procreate
 * (`docs/ui-procreate/2-calques-couleurs.md` § B8).
 *
 * Par les vrais contrôles (CDP), Chrome headless, lu AU RENDU (rects, styles)
 * et au DOCUMENT des palettes (`localStorage['encre-palettes-v2']`) :
 *  (A) TITRE — « Palettes » 22/600 et son « + » à la place de la paire P/S sur
 *      l'onglet Palettes ; « Couleurs » et la paire ailleurs ;
 *  (S) SEGMENT Compact / Cartes 336 × 30, deux moitiés, l'active en
 *      `--accent-appui`, persistée au rechargement ;
 *  (C) CARTES — une par palette, dans l'ordre du document, fixe en tête ;
 *      en-tête 32, nom 13/500, rond coché sur la SEULE active, « … » à droite ;
 *      écart 10 ; largeur 336 ;
 *  (G) COMPACT — grille jointive 10 × 28, trois rangs au moins, les couleurs
 *      d'abord dans l'ordre du document ; une case vide range la couleur
 *      courante dans SA palette (l'active ne change pas ; sur « Défaut », une
 *      palette neuve) ; clic droit = retirer ;
 *  (T) CARTES (vue) — tuiles de 3 jointives, 64 de haut, nom 11 en bas à
 *      gauche, sombre sur une couleur claire ;
 *  (M) « … » — Définir comme active (grisée sur l'active) · Dupliquer ·
 *      Supprimer ; sans Supprimer sur la fixe ; chaque entrée agit au document ;
 *      Supprimer pose la QUESTION « Supprimer « X » (N couleurs) ? » (rien n'est
 *      supprimé avant la réponse, focus sur Annuler) ;
 *  (P) « + » — Créer une palette ;
 *  (E) SORTIES — Échap ne ferme que le menu (le panneau reste) et rend le focus
 *      au « … » ; un posé ailleurs dans le panneau ne fait QUE fermer ; changer
 *      d'onglet ou refermer le panneau ferme le menu ; clavier ↓ dans le menu ;
 *  (R) RÉORDONNER — glisser l'EN-TÊTE déplace la carte (document) ; un glisser
 *      parti de la grille ne réordonne rien ; renommer au double-clic ;
 *  (H) THÈMES — six vignettes de 32, toujours en tête de l'onglet (avant le
 *      segment), elles appliquent encore leur thème ;
 *  (D) DOUBLE-CLIC sur « Supprimer » avec un nom long (question sur deux
 *      lignes) : la palette existe toujours ; le « Supprimer » de la question
 *      est grisé à l'affichage puis répond (300 ms) ;
 *  (F) FIN DE TRAIT, compagnon ouvert sur Palettes : 0 reconstruction des
 *      cartes (la couleur courante n'y figure pas) ;
 *  COÛT — un rendu de l'onglet (couleur adoptée au clavier) avec 12 palettes de
 *      30 couleurs : médiane en ms, pour information.
 *
 * CONTRE-PREUVES : le rond coché déplacé sur une autre carte (DOM) ; l'aplat du
 * segment retiré ; un écart de 2 px glissé dans une grille (lue « jointive ») ;
 * une carte déplacée dans le DOM (ordre lu = document) ; une entrée
 * « Supprimer » privée de son écouteur (lue « pose la question ») ; un menu
 * fermé par le banc lui-même (lu « fermé par Échap ») ; le double-clic de (D)
 * rejoué sur le build SANS la garde (`ENCRE_SANS_GARDE`, sinon NON JOUÉ) : la
 * palette y disparaît ; la sonde de (F) sur une action qui DOIT reconstruire.
 *
 * ROUGE SUR LA BASE (ea8a49f) : pas de titre « Palettes » ni de « + », boutons
 * Compact/Cards de 22, des RANGÉES (✕ armé, ⧉) au lieu de cartes, une seule
 * grille (celle de l'active) sous la liste.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296/ npm run banc:palettes-cartes
 *   ENCRE_SANS_GARDE=http://127.0.0.1:4297/ …   contre-preuve de (D)
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { detacherCouleurs, obstacle } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-palettes-cartes')
/** Le build d'AVANT la garde du double-clic (contre-preuve de (D)) : facultatif. */
const SANS_GARDE = process.env.ENCRE_SANS_GARDE ?? null
if (SANS_GARDE !== null) refuserPortProtege(SANS_GARDE, 'banc-palettes-cartes (sans garde)')
if (new URL(BASE).port === '7331') throw new Error('banc-palettes-cartes : port protégé')
const W = 1470
const H = 1300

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
async function ongletPalettes(page) {
  await panneau(page, true)
  await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Palettes"]')
  await frame(page, 2)
}
const couleurActive = (page) => page.evaluate(() => {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
  return m ? '#' + [m[1], m[2], m[3]].map((c) => Number(c).toString(16).padStart(2, '0')).join('') : null
})

/** Le DOCUMENT des palettes : la fixe n'y est pas écrite. */
const docPal = (page) =>
  page.evaluate(() => {
    const o = JSON.parse(localStorage.getItem('encre-palettes-v2') ?? 'null')
    if (o === null) return { ordre: [], active: 'defaut', palettes: [] }
    const active = o.palettes.find((p) => p.id === o.active)?.nom ?? (o.active === 'defaut' ? 'Défaut' : null)
    return { ordre: o.palettes.map((p) => p.nom), active, palettes: o.palettes.map((p) => ({ nom: p.nom, hex: p.swatches.map((s) => (typeof s === 'string' ? s : s.hex)) })) }
  })

/** Les CARTES rendues : nom, fixe, active (rond coché), rect, en-tête, grille. */
const cartes = (page) =>
  page.evaluate(() => {
    const liste = document.querySelector('#selecteur-couleur .pal-rangées')
    if (liste === null) return null
    const rgb = (c) => {
      const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c)
      return m ? '#' + [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join('') : c
    }
    const out = []
    for (const e of liste.children) {
      if (!e.classList.contains('pal-carte')) continue
      const r = e.getBoundingClientRect()
      const tete = e.querySelector(':scope > .pal-tete')
      const t = tete?.getBoundingClientRect() ?? null
      const nom = tete?.querySelector('.nom') ?? null
      const sn = nom ? getComputedStyle(nom) : null
      const coche = tete?.querySelector('.cc-coche') ?? null
      const opt = tete?.querySelector('.pal-options') ?? null
      const ro = opt?.getBoundingClientRect() ?? null
      const grille = e.querySelector(':scope > .cc-compact, :scope > .cc-cards')
      const cases = grille ? [...grille.querySelectorAll(':scope > button, :scope > .cc-card')].map((c) => {
        const q = c.getBoundingClientRect()
        const bouton = c.tagName === 'BUTTON' ? c : c.querySelector('button')
        const n = c.querySelector('.cc-card-nom')
        const qn = n?.getBoundingClientRect() ?? null
        return {
          x: q.left, y: q.top, w: q.width, h: q.height, vide: c.classList.contains('vide'),
          fond: rgb(getComputedStyle(bouton).backgroundColor),
          nom: n ? { texte: n.textContent, x: qn.left, bas: qn.bottom, taille: parseFloat(getComputedStyle(n).fontSize), couleur: getComputedStyle(n).color } : null,
        }
      }) : []
      out.push({
        nom: nom?.textContent ?? '?', fixe: e.classList.contains('fixe'), stack: e.dataset.stack ?? null,
        coche: coche !== null && !coche.classList.contains('vide'),
        x: r.left, y: r.top, w: r.width, h: r.height,
        tete: t ? { h: t.height } : null,
        police: sn ? { taille: parseFloat(sn.fontSize), graisse: sn.fontWeight } : null,
        options: ro ? { texte: opt.textContent, droite: r.right - ro.right, cy: ro.top + ro.height / 2 - (t.top + t.height / 2) } : null,
        vue: grille?.className ?? null, cases,
      })
    }
    return out
  })

const ecartsVerticaux = (cs) => cs.slice(1).map((c, i) => Math.round((c.y - (cs[i].y + cs[i].h)) * 10) / 10)

/** Une grille est JOINTIVE : chaque case touche sa voisine de droite (même
 * rangée) et celle du dessous (même colonne), au dixième de px. */
function jointive(cases, colonnes) {
  for (let i = 0; i < cases.length; i++) {
    const c = cases[i]
    const d = cases[i + 1]
    if (d !== undefined && (i + 1) % colonnes !== 0 && Math.abs(d.x - (c.x + c.w)) > 0.1) return false
    const b = cases[i + colonnes]
    if (b !== undefined && Math.abs(b.y - (c.y + c.h)) > 0.1) return false
  }
  return true
}

const menu = (page) =>
  page.evaluate(() => {
    const m = document.getElementById('pal-menu')
    if (m === null) return { existe: false, ouvert: false, rangees: [] }
    return {
      existe: true,
      ouvert: !m.hidden && m.getBoundingClientRect().width > 0,
      role: m.getAttribute('role'),
      rangees: [...m.querySelectorAll('button')].map((b) => ({ texte: b.textContent.trim(), off: b.disabled, danger: b.classList.contains('danger') })),
      tete: m.querySelector('.pel-menu-tete')?.textContent ?? null,
      focus: document.activeElement?.closest('#pal-menu') ? document.activeElement.textContent.trim() : (document.activeElement?.className ?? null),
    }
  })

async function optionsDe(page, nom) {
  const b = await page.evaluateHandle((n) => {
    for (const e of document.querySelectorAll('#selecteur-couleur .pal-carte')) if (e.querySelector('.pal-tete .nom')?.textContent === n) return e.querySelector('.pal-options')
    return null
  }, nom)
  const el = b.asElement()
  if (el === null) throw new Error(`« … » de ${nom} absent`)
  await el.click()
  await frame(page, 2)
}
async function rangeeMenu(page, texte) {
  const b = page.locator('#pal-menu button', { hasText: texte }).first()
  await b.click()
  await frame(page, 2)
}
async function creer(page) {
  await page.click('#selecteur-couleur .cc-pal-creer')
  await frame(page, 1)
  await rangeeMenu(page, 'Créer une palette')
}
const teteDe = (page, nom) =>
  page.evaluate((n) => {
    for (const e of document.querySelectorAll('#selecteur-couleur .pal-carte')) {
      const nm = e.querySelector('.pal-tete .nom')
      if (nm?.textContent !== n) continue
      const r = e.getBoundingClientRect()
      const q = nm.getBoundingClientRect()
      return { x: q.left + Math.min(16, q.width / 2), y: q.top + q.height / 2, top: r.top, h: r.height, gx: r.left + 20, gy: r.top + 32 + 14 }
    }
    return null
  }, nom)

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('ONGLET PALETTES EN CARTES — menus « + » et « … » (Couleurs T9, B8)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
  try {
    await section(j, 'A. titre', async () => {
      await panneau(page, true)
      await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Disque"]')
      await frame(page, 2)
      const lire = () => page.evaluate(() => {
        const e = document.querySelector('#selecteur-couleur > .cc-entete')
        const t = e.querySelector('.ui-titre')
        const s = getComputedStyle(t)
        const vu = (q) => { const x = e.querySelector(q); return x !== null && x.getBoundingClientRect().width > 0 }
        const plus = e.querySelector('.cc-pal-creer')
        return { titre: t.textContent, taille: parseFloat(s.fontSize), graisse: s.fontWeight, plus: vu('.cc-pal-creer'), paire: vu('.cc-paire'), plusTaille: plus ? parseFloat(getComputedStyle(plus).fontSize) : null, plusFond: plus ? getComputedStyle(plus).backgroundColor : null }
      })
      const disque = await lire()
      await ongletPalettes(page)
      const pal = await lire()
      j.cas('(A) onglet Disque : « Couleurs » et la paire P/S, pas de « + »', 'Couleurs · paire · pas de +', disque, disque.titre === 'Couleurs' && disque.paire && !disque.plus)
      j.cas('(A) onglet Palettes : « Palettes » 22/600 et le « + » 20 sans fond, à la place de la paire', 'Palettes · 22/600 · + 20 transparent · pas de paire', pal,
        pal.titre === 'Palettes' && proche(pal.taille, 22) && pal.graisse === '600' && pal.plus && !pal.paire && proche(pal.plusTaille, 20) && /rgba\(0, 0, 0, 0\)|transparent/.test(pal.plusFond ?? ''))
    })

    await section(j, 'S. segment', async () => {
      const lire = () => page.evaluate(() => {
        const s = document.querySelector('#selecteur-couleur .cc-segment')
        if (s === null) return null
        const r = s.getBoundingClientRect()
        const b = [...s.querySelectorAll('button')].map((x) => ({ texte: x.textContent.trim(), w: x.getBoundingClientRect().width, actif: x.classList.contains('actif'), presse: x.getAttribute('aria-pressed'), fond: getComputedStyle(x).backgroundColor }))
        return { w: r.width, h: r.height, b }
      })
      const s0 = await lire()
      j.cas('(S) segment 336 × 30, deux moitiés égales « Compact » · « Cartes », Compact actif en accent-appui', '336×30 · Compact actif · rgb(10, 111, 216)', s0,
        s0 !== null && proche(s0.w, 336, 1) && proche(s0.h, 30) && s0.b.length === 2 && s0.b[0].texte === 'Compact' && s0.b[1].texte === 'Cartes' && proche(s0.b[0].w, s0.b[1].w, 0.6) &&
          s0.b[0].actif && s0.b[0].presse === 'true' && s0.b[0].fond === 'rgb(10, 111, 216)' && !s0.b[1].actif)
      // CONTRE-PREUVE : l'aplat retiré du DOM, la même assertion d'état doit tomber.
      await page.evaluate(() => document.querySelector('#selecteur-couleur .cc-segment button.actif')?.classList.remove('actif'))
      const sab = await lire()
      j.cas('CONTRE-PREUVE — aplat du segment retiré, lu « Compact actif »', 'actif', sab?.b.map((x) => x.actif), sab !== null && sab.b[0].actif && sab.b[0].fond === 'rgb(10, 111, 216)', { contrePreuve: true })
      await page.click('#selecteur-couleur .cc-segment button:nth-child(2)')
      await frame(page, 2)
      const s1 = await lire()
      const pref = await page.evaluate(() => JSON.parse(localStorage.getItem('encre-couleur-ui-v1') ?? '{}').vuePalettes)
      j.cas('(S) clic sur Cartes : l’aplat passe, la préférence est écrite', 'Cartes actif · cards', { b: s1?.b.map((x) => [x.texte, x.actif]), pref }, s1 !== null && s1.b[1].actif && !s1.b[0].actif && pref === 'cards')
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
      await ongletPalettes(page)
      const s2 = await lire()
      const vue = (await cartes(page))?.[0]?.vue
      j.cas('(S) rechargement : Cartes reste choisi et les cartes sont en tuiles', 'Cartes · cc-cards', { b: s2?.b.map((x) => [x.texte, x.actif]), vue }, s2 !== null && s2.b[1].actif && vue === 'cc-cards')
      await page.click('#selecteur-couleur .cc-segment button:nth-child(1)')
      await frame(page, 2)
    })

    await section(j, 'C. cartes', async () => {
      await creer(page)
      await creer(page)
      const d = await docPal(page)
      const cs = await cartes(page)
      j.cas('(C) PRÉMISSE — deux palettes créées par le « + », la dernière active', '2 · Ma palette 2', d, d.ordre.length === 2 && d.active === 'Ma palette 2')
      const noms = cs.map((c) => c.nom)
      j.cas('(C) une carte par palette, dans l’ordre du document, la fixe en tête', JSON.stringify(['Défaut', ...d.ordre]), noms,
        JSON.stringify(noms) === JSON.stringify(['Défaut', ...d.ordre]) && cs[0].fixe && cs.slice(1).every((c) => !c.fixe))
      j.cas('(C) cartes de 336, en-tête 32, nom 13/500, « … » à droite centré sur l’en-tête, écart 10', '336 · 32 · 13/500 · … · 10',
        cs.map((c) => ({ w: c.w, tete: c.tete?.h, police: c.police, opt: c.options })).concat([{ ecarts: ecartsVerticaux(cs) }]),
        cs.every((c) => proche(c.w, 336, 1) && proche(c.tete?.h, 32) && proche(c.police?.taille, 13) && c.police?.graisse === '500' && c.options?.texte === '…' && c.options.droite >= 0 && c.options.droite <= 8 && Math.abs(c.options.cy) <= 1) &&
          ecartsVerticaux(cs).every((e) => proche(e, 10)))
      const actives = cs.filter((c) => c.coche).map((c) => c.nom)
      j.cas('(C) le rond coché est sur la SEULE palette active (document)', `[${d.active}]`, actives, actives.length === 1 && actives[0] === d.active)
      await page.evaluate(() => {
        for (const c of document.querySelectorAll('#selecteur-couleur .pal-carte .cc-coche')) c.classList.toggle('vide')
      })
      const sab = (await cartes(page)).filter((c) => c.coche).map((c) => c.nom)
      j.cas('CONTRE-PREUVE — ronds cochés inversés dans le DOM, lu « seule l’active »', `[${d.active}]`, sab, sab.length === 1 && sab[0] === d.active, { contrePreuve: true })
      // CONTRE-PREUVE : une carte déplacée dans le DOM, lue « ordre du document ».
      await page.evaluate(() => { const l = document.querySelector('#selecteur-couleur .pal-rangées'); l.appendChild(l.children[1]) })
      const sab2 = (await cartes(page)).map((c) => c.nom)
      j.cas('CONTRE-PREUVE — carte déplacée dans le DOM, lue « ordre du document »', JSON.stringify(['Défaut', ...d.ordre]), sab2, JSON.stringify(sab2) === JSON.stringify(['Défaut', ...d.ordre]), { contrePreuve: true })
      // Le DOM saboté est refait par un vrai rendu : re-choisir la présentation
      // courante (changer d'onglet ne reconstruit plus des cartes inchangées).
      await page.click('#selecteur-couleur .cc-segment button.actif')
      await frame(page, 2)
    })

    await section(j, 'G. grille compacte', async () => {
      let cs = await cartes(page)
      const def = cs[0]
      const pleines = def.cases.filter((c) => !c.vide)
      const docDef = await page.evaluate(() => [...document.querySelectorAll('#selecteur-couleur .pastilles button:not(.vide)')].map((b) => b.title))
      void docDef
      j.cas('(G) « Défaut » : 30 cases (10 × 3), 33,6 × 28, JOINTIVES, ses 6 couleurs d’abord', '30 · 33.6×28 · jointive · 6 pleines en tête',
        { n: def.cases.length, w: def.cases[0]?.w, h: def.cases[0]?.h, pleines: pleines.length, joint: jointive(def.cases, 10) },
        def.cases.length === 30 && proche(def.cases[0].w, 33.6, 0.1) && proche(def.cases[0].h, 28) && jointive(def.cases, 10) && pleines.length === 6 && def.cases.slice(0, 6).every((c) => !c.vide) && def.cases.slice(6).every((c) => c.vide))
      await page.evaluate(() => { document.querySelector('#selecteur-couleur .pal-carte .cc-compact').style.gap = '2px' })
      const sab = (await cartes(page))[0]
      j.cas('CONTRE-PREUVE — écart de 2 px glissé dans la grille, lu « jointive »', 'jointive', jointive(sab.cases, 10), jointive(sab.cases, 10), { contrePreuve: true })
      await page.evaluate(() => { document.querySelector('#selecteur-couleur .pal-carte .cc-compact').style.gap = '' })
      // Une case vide de « Ma palette » (pas l'active) reçoit la courante.
      await page.mouse.move(5, H - 5)
      await page.keyboard.press('2')
      await frame(page, 2)
      const c2 = await couleurActive(page)
      const avant = await docPal(page)
      const vide = await page.evaluate(() => {
        for (const e of document.querySelectorAll('#selecteur-couleur .pal-carte')) {
          if (e.querySelector('.pal-tete .nom')?.textContent !== 'Ma palette') continue
          const r = e.querySelector('.cc-compact button.vide:nth-child(5)').getBoundingClientRect()
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        }
        return null
      })
      await page.mouse.click(vide.x, vide.y)
      await frame(page, 2)
      const apres = await docPal(page)
      const mp = apres.palettes.find((p) => p.nom === 'Ma palette')
      cs = await cartes(page)
      const carteMp = cs.find((c) => c.nom === 'Ma palette')
      j.cas('(G) case vide d’une carte NON active : la courante y est rangée (en 1re case), l’active ne change pas', `[${c2}] · ${avant.active}`,
        { hex: mp?.hex, active: apres.active, premiere: carteMp?.cases[0]?.fond },
        mp?.hex.length === 1 && mp.hex[0] === c2 && apres.active === avant.active && carteMp?.cases[0]?.fond === c2 && !carteMp.cases[0].vide)
      // Sur « Défaut » (fixe) : une palette neuve.
      const vd = await page.evaluate(() => { const r = document.querySelector('#selecteur-couleur .pal-carte.fixe .cc-compact button.vide').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
      await page.mouse.click(vd.x, vd.y)
      await frame(page, 2)
      const d3 = await docPal(page)
      j.cas('(G) case vide de « Défaut » (fixe) : une palette neuve reçoit la courante et devient active', `+1 · active neuve · [${c2}]`,
        { ordre: d3.ordre, active: d3.active }, d3.ordre.length === apres.ordre.length + 1 && d3.active === d3.ordre.at(-1) && d3.palettes.at(-1).hex[0] === c2)
      // Clic droit sur la case pleine de « Ma palette » : retirée.
      const pl = await page.evaluate(() => {
        for (const e of document.querySelectorAll('#selecteur-couleur .pal-carte')) {
          if (e.querySelector('.pal-tete .nom')?.textContent !== 'Ma palette') continue
          const r = e.querySelector('.cc-compact button.cc-swatch').getBoundingClientRect()
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        }
        return null
      })
      await page.mouse.click(pl.x, pl.y, { button: 'right' })
      await frame(page, 2)
      const d4 = await docPal(page)
      j.cas('(G) clic droit sur une case pleine : la couleur est retirée de SA palette', '[]', d4.palettes.find((p) => p.nom === 'Ma palette')?.hex, d4.palettes.find((p) => p.nom === 'Ma palette')?.hex.length === 0)
      // Un clic sur une case pleine adopte la couleur.
      const def0 = (await cartes(page))[0].cases[2]
      await page.mouse.click(def0.x + def0.w / 2, def0.y + def0.h / 2)
      await frame(page, 2)
      const adoptee = await couleurActive(page)
      j.cas('(G) clic sur une case pleine : elle devient la couleur courante', def0.fond, adoptee, adoptee === def0.fond)
    })

    await section(j, 'T. vue Cartes', async () => {
      await page.click('#selecteur-couleur .cc-segment button:nth-child(2)')
      await frame(page, 2)
      const def = (await cartes(page))[0]
      const t = def.cases
      const blanc = t.find((c) => c.fond === '#f6f5f0' || /^#f[0-9a-f]f[0-9a-f]f/.test(c.fond)) ?? t.at(-1)
      const noir = t[0]
      j.cas('(T) tuiles de 3 JOINTIVES, 112 × 64, une par couleur (6), nom 11 en bas à gauche', '6 · 112×64 · jointive · nom ≤ 8 du bord bas/gauche · 11',
        t.map((c) => ({ w: c.w, h: c.h, nom: c.nom && { dx: c.nom.x - c.x, db: c.y + c.h - c.nom.bas, taille: c.nom.taille } })),
        t.length === 6 && t.every((c) => proche(c.w, 112, 0.6) && proche(c.h, 64) && c.nom !== null && c.nom.x - c.x >= 2 && c.nom.x - c.x <= 8 && c.y + c.h - c.nom.bas >= 2 && c.y + c.h - c.nom.bas <= 8 && proche(c.nom.taille, 11)) && jointive(t, 3))
      j.cas('(T) le nom se lit : clair sur une couleur sombre, sombre sur une couleur claire', 'noir → blanc · clair → sombre',
        { noir: [noir.fond, noir.nom?.couleur], clair: [blanc.fond, blanc.nom?.couleur] },
        /255, 255, 255/.test(noir.nom?.couleur ?? '') && /rgba\(0, 0, 0/.test(blanc.nom?.couleur ?? ''))
      // double-clic sur une tuile d'une palette déplaçable : la couleur se nomme
      const tuile = await page.evaluate(() => {
        for (const e of document.querySelectorAll('#selecteur-couleur .pal-carte:not(.fixe)')) {
          const b = e.querySelector('.cc-card .cc-card-nom')
          if (b === null) continue
          const r = b.getBoundingClientRect()
          return { nom: e.querySelector('.pal-tete .nom').textContent, x: r.left + r.width / 2, y: r.top + r.height / 2 }
        }
        return null
      })
      await page.mouse.dblclick(tuile.x, tuile.y)
      await frame(page, 2)
      await page.keyboard.press('Meta+A')
      await page.keyboard.type('Brique')
      await page.keyboard.press('Enter')
      await frame(page, 2)
      const brut = await page.evaluate((n) => JSON.parse(localStorage.getItem('encre-palettes-v2')).palettes.find((p) => p.nom === n)?.swatches[0], tuile.nom)
      const rendu = await page.evaluate(() => [...document.querySelectorAll('#selecteur-couleur .cc-card-nom')].map((x) => x.textContent))
      j.cas('(T) double-clic sur le nom d’une tuile : la couleur est NOMMÉE (document) et la tuile le dit', 'Brique', { brut, rendu: rendu.includes('Brique') },
        brut?.nom === 'Brique' && rendu.includes('Brique'))
      await page.click('#selecteur-couleur .cc-segment button:nth-child(1)')
      await frame(page, 2)
    })

    await section(j, 'M. menu « … »', async () => {
      const d0 = await docPal(page)
      // sur une palette déplaçable NON active
      const vise = d0.ordre.find((n) => n !== d0.active)
      await optionsDe(page, vise)
      let m = await menu(page)
      j.cas('(M) « … » d’une palette non active : Définir comme active · Dupliquer · Supprimer (rouge), focus sur la 1re', 'menu · 3 entrées · Supprimer danger',
        m, m.ouvert && m.role === 'menu' && JSON.stringify(m.rangees.map((r) => r.texte)) === '["Définir comme active","Dupliquer","Supprimer"]' && !m.rangees[0].off && m.rangees[2].danger && m.focus === 'Définir comme active')
      await rangeeMenu(page, 'Définir comme active')
      const d1 = await docPal(page)
      m = await menu(page)
      j.cas('(M) « Définir comme active » : la palette devient active (document), le menu se ferme', vise, { active: d1.active, ouvert: m.ouvert }, d1.active === vise && !m.ouvert)
      await optionsDe(page, vise)
      m = await menu(page)
      j.cas('(M) sur la palette ACTIVE, « Définir comme active » est grisée', 'grisée', m.rangees[0], m.rangees[0]?.texte === 'Définir comme active' && m.rangees[0].off)
      await rangeeMenu(page, 'Dupliquer')
      const d2 = await docPal(page)
      const src = d1.palettes.find((p) => p.nom === vise)
      j.cas('(M) « Dupliquer » : une copie de mêmes couleurs, nommée « … copie », active', `${vise} copie`, { ordre: d2.ordre, active: d2.active },
        d2.ordre.length === d1.ordre.length + 1 && d2.active === `${vise} copie` && JSON.stringify(d2.palettes.at(-1).hex) === JSON.stringify(src.hex))
      // la fixe : pas de Supprimer
      await optionsDe(page, 'Défaut')
      m = await menu(page)
      j.cas('(M) « … » de « Défaut » (fixe) : Définir comme active · Dupliquer, PAS de Supprimer', '2 entrées', m.rangees.map((r) => r.texte),
        JSON.stringify(m.rangees.map((r) => r.texte)) === '["Définir comme active","Dupliquer"]')
      await page.keyboard.press('Escape')
      await frame(page, 2)
    })

    await section(j, 'M2. supprimer avec question', async () => {
      const d0 = await docPal(page)
      const vise = d0.ordre[0]
      const n = d0.palettes[0].hex.length
      await optionsDe(page, vise)
      await rangeeMenu(page, 'Supprimer')
      let m = await menu(page)
      const d1 = await docPal(page)
      const question = `Supprimer « ${vise} » (${n} couleur${n > 1 ? 's' : ''}) ?`
      j.cas('(M) « Supprimer » : RIEN n’est supprimé, la question remplace le menu, focus sur Annuler', `${question} · Supprimer · Annuler`,
        { tete: m.tete, rangees: m.rangees.map((r) => r.texte), focus: m.focus, ordre: d1.ordre },
        m.ouvert && (m.tete ?? '').replace(/ /g, ' ') === question && JSON.stringify(m.rangees.map((r) => r.texte)) === '["Supprimer","Annuler"]' && m.rangees[0].danger && m.focus === 'Annuler' && JSON.stringify(d1.ordre) === JSON.stringify(d0.ordre))
      await rangeeMenu(page, 'Annuler')
      m = await menu(page)
      const d2 = await docPal(page)
      j.cas('(M) « Annuler » : menu fermé, rien de supprimé', 'fermé · inchangé', { ouvert: m.ouvert, ordre: d2.ordre }, !m.ouvert && JSON.stringify(d2.ordre) === JSON.stringify(d0.ordre))
      // Échap sur la question : fermé, rien de supprimé, panneau ouvert.
      await optionsDe(page, vise)
      await rangeeMenu(page, 'Supprimer')
      await page.keyboard.press('Escape')
      await frame(page, 2)
      m = await menu(page)
      const d3 = await docPal(page)
      j.cas('(E) Échap sur la question : menu fermé, rien de supprimé, le panneau reste ouvert', 'fermé · inchangé · ouvert', { ouvert: m.ouvert, ordre: d3.ordre, panneau: await estOuvert(page) },
        !m.ouvert && JSON.stringify(d3.ordre) === JSON.stringify(d0.ordre) && (await estOuvert(page)))
      // la vraie suppression
      await optionsDe(page, vise)
      await rangeeMenu(page, 'Supprimer')
      await page.locator('#pal-menu button.danger').click()
      await frame(page, 2)
      const d4 = await docPal(page)
      const noms = (await cartes(page)).map((c) => c.nom)
      j.cas('(M) « Supprimer » puis « Supprimer » : la palette quitte le document et sa carte', `sans ${vise}`, { ordre: d4.ordre, cartes: noms },
        !d4.ordre.includes(vise) && d4.ordre.length === d0.ordre.length - 1 && !noms.includes(vise))
      // CONTRE-PREUVE : une entrée « Supprimer » sans écouteur, lue « pose la question ».
      const autre = d4.ordre[0]
      await optionsDe(page, autre)
      await page.evaluate(() => { const b = [...document.querySelectorAll('#pal-menu button')].find((x) => x.textContent === 'Supprimer'); b.replaceWith(b.cloneNode(true)) })
      await rangeeMenu(page, 'Supprimer')
      const ms = await menu(page)
      j.cas('CONTRE-PREUVE — « Supprimer » privé de son écouteur, lu « pose la question »', 'question', ms.tete, ms.ouvert && /Supprimer « /.test(ms.tete ?? ''), { contrePreuve: true })
      await page.keyboard.press('Escape')
      await frame(page, 2)
    })

    await section(j, 'D. double-clic sur Supprimer', async () => {
      const LONG = 'Palette au nom très long'
      /** Crée une palette au nom LONG (renommée au double-clic sur son nom),
       * ouvre son « … » et double-clique « Supprimer ». Rend la question, le
       * document après, et l'état grisé du « Supprimer » de la question. */
      const jouerDouble = async (pg) => {
        await pg.click('#selecteur-couleur .cc-pal-creer')
        await frame(pg, 1)
        await pg.locator('#pal-menu button', { hasText: 'Créer une palette' }).click()
        await frame(pg, 2)
        const nouvelle = await pg.evaluate(() => { const o = JSON.parse(localStorage.getItem('encre-palettes-v2')); return o.palettes.find((p) => p.id === o.active).nom })
        const r = await teteDe(pg, nouvelle)
        await pg.mouse.dblclick(r.x, r.y)
        await frame(pg, 2)
        await pg.keyboard.press('Meta+A')
        await pg.keyboard.type(LONG)
        await pg.keyboard.press('Enter')
        await frame(pg, 2)
        await optionsDe(pg, LONG)
        const b = await pg.locator('#pal-menu button', { hasText: 'Supprimer' }).boundingBox()
        await pg.mouse.dblclick(b.x + 24, b.y + b.height / 2)
        const tout = await pg.evaluate(() => {
          const m = document.getElementById('pal-menu')
          const q = m.querySelector('.pel-menu-tete')
          const oui = m.querySelector('button.danger')
          const lh = q ? parseFloat(getComputedStyle(q).lineHeight) : 0
          return { question: q?.textContent ?? null, lignes: q ? Math.round((q.getBoundingClientRect().height - 10) / lh) : 0, sourd: oui?.disabled ?? null }
        })
        await pg.waitForTimeout(400)
        const ouiApres = await pg.evaluate(() => document.querySelector('#pal-menu button.danger')?.disabled ?? null)
        await frame(pg, 2)
        const existe = await pg.evaluate((n) => JSON.parse(localStorage.getItem('encre-palettes-v2')).palettes.some((p) => p.nom === n), LONG)
        const nom = await pg.evaluate(() => { const o = JSON.parse(localStorage.getItem('encre-palettes-v2')); return o.palettes.map((p) => p.nom) })
        return { ...tout, ouiApres, existe, nom }
      }
      const r = await jouerDouble(page)
      j.cas('(D) PRÉMISSE — la question du nom long tient sur DEUX lignes', '2 lignes', { question: r.question, lignes: r.lignes }, r.lignes >= 2)
      j.cas('(D) DOUBLE-CLIC sur « Supprimer » : la palette EXISTE toujours, la question est affichée', `${LONG} présente`, { existe: r.existe, question: r.question !== null }, r.existe && r.question !== null)
      j.cas('(D) le « Supprimer » de la question est grisé à l’affichage, puis répond (300 ms)', 'grisé · actif', { sourd: r.sourd, apres: r.ouiApres }, r.sourd === true && r.ouiApres === false)
      await page.keyboard.press('Escape')
      await frame(page, 2)
      if (SANS_GARDE === null) j.nonJoue('CONTRE-PREUVE — le même double-clic sur le build SANS la garde', 'ENCRE_SANS_GARDE absent')
      else {
        const sg = await ouvrir({ base: SANS_GARDE, w: W, h: H, query: '?seed=1' })
        try {
          await ongletPalettes(sg.page)
          const rs = await jouerDouble(sg.page)
          j.cas('CONTRE-PREUVE — le même double-clic sur le build SANS la garde, lu « la palette existe »', `${LONG} présente`, { existe: rs.existe, lignes: rs.lignes, palettes: rs.nom }, rs.existe, { contrePreuve: true })
        } finally {
          await sg.fermer()
        }
      }
    })

    await section(j, 'P. menu « + »', async () => {
      const d0 = await docPal(page)
      await page.click('#selecteur-couleur .cc-pal-creer')
      await frame(page, 2)
      const m = await menu(page)
      const exp = await page.evaluate(() => document.querySelector('#selecteur-couleur .cc-pal-creer').getAttribute('aria-expanded'))
      j.cas('(P) « + » : un menu « Créer une palette », le « + » dit qu’il est ouvert', 'Créer une palette · expanded', { rangees: m.rangees.map((r) => r.texte), exp },
        m.ouvert && JSON.stringify(m.rangees.map((r) => r.texte)) === '["Créer une palette"]' && exp === 'true')
      await rangeeMenu(page, 'Créer une palette')
      const d1 = await docPal(page)
      const m1 = await menu(page)
      j.cas('(P) « Créer une palette » : palette vide neuve, active, menu fermé', '+1 · active · vide', { ordre: d1.ordre, active: d1.active, ouvert: m1.ouvert },
        d1.ordre.length === d0.ordre.length + 1 && d1.active === d1.ordre.at(-1) && d1.palettes.at(-1).hex.length === 0 && !m1.ouvert)
    })

    await section(j, 'E. sorties du menu', async () => {
      const d0 = await docPal(page)
      const vise = d0.ordre.find((n) => n !== d0.active)
      await optionsDe(page, vise)
      await page.keyboard.press('Escape')
      await frame(page, 2)
      let m = await menu(page)
      const focus = await page.evaluate(() => { const a = document.activeElement; return a?.classList.contains('pal-options') ? a.closest('.pal-carte').querySelector('.nom').textContent : (a?.className ?? null) })
      j.cas('(E) Échap ferme le menu SEUL (panneau ouvert) et rend le focus au « … »', `fermé · ouvert · ${vise}`, { ouvert: m.ouvert, panneau: await estOuvert(page), focus },
        !m.ouvert && (await estOuvert(page)) && focus === vise)
      // CONTRE-PREUVE : le banc ferme lui-même le menu (sans Échap) — la même
      // lecture « fermé par Échap, focus rendu » doit tomber sur le focus.
      await optionsDe(page, vise)
      await page.evaluate(() => { const m = document.getElementById('pal-menu'); m.hidden = true; document.body.focus() })
      const focusSab = await page.evaluate(() => { const a = document.activeElement; return a?.classList.contains('pal-options') ? a.closest('.pal-carte').querySelector('.nom').textContent : (a?.className ?? null) })
      j.cas('CONTRE-PREUVE — menu masqué par le banc, lu « Échap rend le focus au … »', vise, focusSab, focusSab === vise, { contrePreuve: true })
      await page.keyboard.press('Escape') // ferme pour de bon (état du produit)
      await frame(page, 2)
      await panneau(page, true)
      await ongletPalettes(page)
      // Un posé AILLEURS dans le panneau : ferme, et rien d'autre. L'en-tête de
      // « Défaut » (au-dessus : le menu d'une carte s'ouvre vers le bas) — un
      // posé dessus l'activerait sans le menu.
      const d1 = await docPal(page)
      await optionsDe(page, vise)
      const t = await teteDe(page, 'Défaut')
      const sousMenu = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('#pal-menu') !== null, t)
      await page.mouse.click(t.x, t.y)
      await frame(page, 2)
      m = await menu(page)
      const d2 = await docPal(page)
      j.cas('(E) posé sur l’en-tête d’une AUTRE carte (« Défaut »), menu ouvert : il ferme, et n’active rien', `hors menu · fermé · active ${d1.active}`, { sousMenu, ouvert: m.ouvert, active: d2.active },
        !sousMenu && !m.ouvert && d2.active === d1.active)
      // sans menu, le même posé active bien « Défaut » (prémisse du cas)
      await page.mouse.click(t.x, t.y)
      await frame(page, 2)
      const d2b = await docPal(page)
      j.cas('(E) PRÉMISSE — sans menu ouvert, le même posé active « Défaut »', 'Défaut', d2b.active, d2b.active === 'Défaut')
      // changer d'onglet ferme le menu
      await optionsDe(page, vise)
      await page.keyboard.press('Escape')
      await optionsDe(page, vise)
      await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Disque"]')
      await frame(page, 2)
      const mOnglet = await menu(page)
      await ongletPalettes(page)
      // le panneau refermé ferme le menu
      await optionsDe(page, vise)
      await page.click('#btn-couleur')
      await frame(page, 2)
      const mFerme = await menu(page)
      j.cas('(E) le posé sur un autre onglet, ou le panneau refermé, ferme le menu', 'fermé · fermé', { onglet: mOnglet.ouvert, panneau: mFerme.ouvert }, !mOnglet.ouvert && !mFerme.ouvert)
      // clavier : Tab jusqu'au « … » d'une palette NON active, Entrée, ↓
      await ongletPalettes(page)
      const dk = await docPal(page)
      const visek = dk.ordre.find((x) => x !== dk.active)
      // focus sur le « … » visé par le clavier : Tab depuis le bouton précédent
      await page.evaluate((n) => {
        const cs = [...document.querySelectorAll('#selecteur-couleur .pal-carte')]
        const i = cs.findIndex((e) => e.querySelector('.nom')?.textContent === n)
        const avant = i > 0 ? cs[i - 1].querySelector('.cc-compact button:last-child') : document.querySelector('#selecteur-couleur .cc-segment button:last-child')
        avant.focus()
      }, visek)
      await page.keyboard.press('Tab')
      const surOptions = await page.evaluate(() => document.activeElement?.classList.contains('pal-options') === true)
      await page.keyboard.press('Enter')
      await frame(page, 2)
      const mk = await menu(page)
      await page.keyboard.press('ArrowDown')
      const f2 = (await menu(page)).focus
      await page.keyboard.press('Escape')
      await frame(page, 2)
      j.cas('(E) clavier : Tab atteint le « … », Entrée ouvre le menu (focus sur la 1re), ↓ passe à « Dupliquer »', 'sur … · ouvert · Définir… · Dupliquer', { surOptions, ouvert: mk.ouvert, focus: mk.focus, apres: f2 },
        surOptions && mk.ouvert && mk.focus === 'Définir comme active' && f2 === 'Dupliquer')
    })

    await section(j, 'R. réordonner, renommer', async () => {
      const d0 = await docPal(page)
      const [a, , c] = d0.ordre
      const s = await teteDe(page, a)
      const t = await teteDe(page, c)
      await page.mouse.move(s.x, s.y)
      await page.mouse.down()
      await page.mouse.move(s.x, s.y + 12, { steps: 3 })
      await page.mouse.move(s.x, t.top + t.h * 0.75, { steps: 10 })
      await page.mouse.move(s.x, t.top + t.h * 0.75 + 0.5)
      await frame(page, 2)
      const gap = await page.evaluate(() => document.querySelector('#selecteur-couleur .pal-rangées > .drop-gap') !== null)
      await page.mouse.up()
      await page.waitForTimeout(160)
      await frame(page, 2)
      const d1 = await docPal(page)
      const attendu = [...d0.ordre.filter((n) => n !== a)]
      attendu.splice(attendu.indexOf(c) + 1, 0, a)
      j.cas('(R) glisser l’EN-TÊTE de la 1re carte sous la 3e : elle y arrive (document), un espace s’est ouvert', JSON.stringify(attendu), { gap, ordre: d1.ordre },
        gap && JSON.stringify(d1.ordre) === JSON.stringify(attendu))
      // un glisser parti de la GRILLE ne réordonne rien
      const g = await teteDe(page, d1.ordre[0])
      const t2 = await teteDe(page, d1.ordre[2])
      await page.mouse.move(g.gx, g.gy)
      await page.mouse.down()
      await page.mouse.move(g.gx, t2.top + t2.h * 0.75, { steps: 10 })
      await page.mouse.up()
      await frame(page, 2)
      const d2 = await docPal(page)
      j.cas('(R) un glisser parti de la GRILLE ne réordonne rien', JSON.stringify(d1.ordre), d2.ordre, JSON.stringify(d2.ordre) === JSON.stringify(d1.ordre))
      // renommer au double-clic sur le nom
      const r = await teteDe(page, d2.ordre[1])
      await page.mouse.dblclick(r.x, r.y)
      await frame(page, 2)
      await page.keyboard.press('Meta+A')
      await page.keyboard.type('Terres')
      await page.keyboard.press('Enter')
      await frame(page, 2)
      const d3 = await docPal(page)
      j.cas('(R) double-clic sur le nom : renommée (document et carte)', 'Terres', { ordre: d3.ordre, carte: (await cartes(page)).map((x) => x.nom) },
        d3.ordre[1] === 'Terres' && (await cartes(page)).some((x) => x.nom === 'Terres'))
    })

    await section(j, 'H. thèmes', async () => {
      const h = await page.evaluate(() => {
        const vue = document.querySelector('#selecteur-couleur .cc-palettes')
        const th = vue.querySelector('.cc-themes')
        const seg = vue.querySelector('.cc-segment, .cc-modes')
        const enfants = [...vue.children]
        return {
          n: th?.querySelectorAll('.cc-theme').length ?? 0,
          h: th?.querySelector('.cc-theme')?.getBoundingClientRect().height ?? null,
          rayon: th ? getComputedStyle(th.querySelector('.cc-theme')).borderTopLeftRadius : null,
          avantSegment: th !== null && seg !== null && enfants.indexOf(th) < enfants.indexOf(seg),
        }
      })
      j.cas('(H) six vignettes de thème de 32 (rayon 8), toujours en tête de l’onglet, avant le segment', '6 · 32 · 8px · avant', h, h.n === 6 && proche(h.h, 32) && h.rayon === '8px' && h.avantSegment)
      await page.click('#selecteur-couleur .cc-theme[title^="Carbon"]')
      await frame(page, 2)
      const fond = await page.evaluate(() => localStorage.getItem('encre-theme-v1'))
      j.cas('(H) une vignette applique encore son thème', 'carbon', fond, /carbon/i.test(fond ?? ''))
    })

    await section(j, 'F. fin de trait, compagnon sur Palettes', async () => {
      await panneau(page, true)
      await detacherCouleurs(page)
      await frame(page, 3)
      const flotte = await page.evaluate(() => document.getElementById('couleur-fenetre')?.contains(document.getElementById('selecteur-couleur')) === true)
      await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Palettes"]')
      await frame(page, 2)
      // une couleur NEUVE, pour que la fin du trait la note à l'Historique
      await page.mouse.move(5, H - 5)
      await page.keyboard.press('4')
      await frame(page, 2)
      const sonde = () => page.evaluate(() => {
        window.__recons = 0
        window.__sondeCartes?.disconnect()
        window.__sondeCartes = new MutationObserver((ms) => { for (const m of ms) if (m.type === 'childList' && m.target.classList.contains('pal-rangées')) window.__recons++ })
        window.__sondeCartes.observe(document.querySelector('#selecteur-couleur .pal-rangées'), { childList: true })
      })
      const histAvant = await page.evaluate(() => localStorage.getItem('encre-couleur-history-v1'))
      await sonde()
      const pts = segment(200, 400, 600, 520, 24, 0.7)
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 3)
      const recons = await page.evaluate(() => window.__recons)
      const histApres = await page.evaluate(() => localStorage.getItem('encre-couleur-history-v1'))
      const visibles = await page.evaluate(() => document.querySelector('#selecteur-couleur .pal-rangées').getBoundingClientRect().width > 0)
      j.cas('(F) PRÉMISSE — compagnon détaché, onglet Palettes visible, la fin du trait a noté la couleur à l’Historique', 'flotte · visible · historique changé', { flotte, visibles, change: histAvant !== histApres },
        flotte && visibles && histAvant !== histApres)
      j.cas('(F) fin de trait, compagnon ouvert sur Palettes : 0 reconstruction des cartes', 0, recons, recons === 0)
      // CONTRE-PREUVE : la même sonde sur une action qui DOIT reconstruire (la
      // présentation re-choisie), lue « 0 reconstruction ».
      await sonde()
      await page.click('#selecteur-couleur .cc-segment button.actif')
      await frame(page, 2)
      const recons2 = await page.evaluate(() => window.__recons)
      j.cas('CONTRE-PREUVE — la sonde sur un rendu qui DOIT reconstruire, lue « 0 »', 0, recons2, recons2 === 0, { contrePreuve: true })
      await page.evaluate(() => window.__sondeCartes?.disconnect())
    })

    await section(j, 'COÛT', async () => {
      // 12 palettes de 30 couleurs, puis des couleurs adoptées au clavier : chaque
      // adoption redessine l'onglet ouvert.
      await page.evaluate(() => {
        const o = JSON.parse(localStorage.getItem('encre-palettes-v2'))
        for (let k = 0; k < 12; k++) o.palettes.push({ id: `cout${k}`, nom: `Coût ${k}`, swatches: Array.from({ length: 30 }, (_, i) => '#' + ((k * 30 + i) * 2731 % 0xffffff).toString(16).padStart(6, '0')) })
        localStorage.setItem('encre-palettes-v2', JSON.stringify(o))
      })
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
      await ongletPalettes(page)
      const ms = []
      for (let i = 0; i < 12; i++) {
        await page.mouse.move(5, H - 5)
        const t = await page.evaluate((k) => new Promise((res) => {
          const t0 = performance.now()
          document.body.dispatchEvent(new KeyboardEvent('keydown', { key: String(k), code: `Digit${k}`, bubbles: true }))
          res(performance.now() - t0)
        }), 1 + (i % 6))
        ms.push(t)
        await frame(page, 1)
      }
      ms.sort((a, b) => a - b)
      const n = await page.evaluate(() => document.querySelectorAll('#selecteur-couleur .pal-carte').length)
      j.cas('(COÛT) adopter une couleur au clavier, onglet ouvert, 13 cartes : médiane du redessin synchrone (information)', '< 16 ms', { cartes: n, mediane: Math.round(ms[6] * 100) / 100, max: Math.round(ms.at(-1) * 100) / 100 }, ms[6] < 16)
    })

    j.cas('aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
