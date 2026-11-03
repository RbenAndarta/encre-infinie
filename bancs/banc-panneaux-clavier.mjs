/**
 * BANC DU CLAVIER ET DE L'ARIA DES PANNEAUX CALQUES ET COULEURS (bloc 7, T10) —
 * `docs/ui-procreate/2-calques-couleurs.md` § A8 (accessibilité de la liste des
 * calques), § B2 (barre d'onglets) et § B3 (clavier du disque).
 *
 * Par le VRAI clavier de Chrome headless (`page.keyboard`, Tab compris : la
 * modalité clavier n'existe qu'ainsi), lu au DOCUMENT (`__encre.stack`,
 * `__encre.history`) et à l'arbre d'accessibilité tel que le DOM le porte :
 *  (R) rôles : liste `listbox` multi-sélection nommée « Calques », rangées
 *      `option` + `aria-selected`, option courante = calque actif
 *      (`aria-activedescendant`), nom par `aria-labelledby`, sous-libellé et
 *      « Masqué » par `aria-describedby`, case « Visible — <nom> », lettre
 *      « Mode Normal, opacité 100 % », entête de groupe hors des options,
 *      fond = bouton ;
 *  (K) Tab depuis « ＋ » → la liste ; ↑/↓/Début/Fin = calque actif (le focus
 *      reste, l'option suit, l'anneau se voit) ; ⌥↑/⌥↓ = déplacer (un pas
 *      d'historique, lot entier en sélection multiple) ; Espace = visibilité ;
 *      Entrée = menu d'options focalisé, ↑/↓ y circulent, Échap y rend la
 *      liste ; « Renommer » au clavier et F2 : le champ, puis la liste ;
 *      aucune de ces touches n'atteint la fenêtre (ni nudge, ni pan d'Espace) ;
 *      Tab suivant = les commandes du SEUL calque actif ;
 *  (L) chevron de lot atteint au Tab : Entrée ouvre son menu focalisé, Échap
 *      rend le chevron ;
 *  (S) la SOURIS ne change pas : après un clic dans la liste, ↓ ne change pas
 *      de calque (la flèche va à l'application) et les lettres d'outil
 *      marchent encore ;
 *  (C) Couleurs : le panneau d'onglet porte le nom de l'onglet actif (et le
 *      suit au clavier) ; Disque et champ Classique = `slider` dont la valeur
 *      dit la couleur et suit les flèches.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : « focus sur la liste » lu
 * après un blur ; « 0 flèche à la fenêtre » lu après une flèche envoyée à la
 * fenêtre ; « option courante = actif » lu sur une autre rangée.
 *
 * ROUGE SUR LA BASE (a0fb60f) : la liste n'est ni focalisable ni une listbox,
 * les rangées n'ont aucun rôle, le menu ouvert ne prend pas le focus, le
 * panneau d'onglet n'a pas de nom, le disque n'a pas de rôle.
 *
 *   ( export ENCRE_URL=http://127.0.0.1:4251/; node bancs/banc-panneaux-clavier.mjs )
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, jouer, ouvrir, outilCourant, refuserPortProtege } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-panneaux-clavier')
if (new URL(BASE).port === '7331') throw new Error('banc-panneaux-clavier : port protégé')
const W = 1320
const H = 840

/* ─────────────────────────── outillage ─────────────────────────── */

const ouvertCalques = (page) => page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
async function panneauCalques(page) {
  for (let i = 0; i < 3 && !(await ouvertCalques(page)); i++) {
    await page.click('#btn-calques')
    await page.waitForTimeout(160)
  }
  if (!(await ouvertCalques(page))) throw new Error('le panneau Calques refuse de s’ouvrir')
  await frame(page, 2)
}
const ouvertCouleurs = (page) => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
async function panneauCouleurs(page) {
  for (let i = 0; i < 3 && !(await ouvertCouleurs(page)); i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(160)
  }
  if (!(await ouvertCouleurs(page))) throw new Error('le panneau Couleurs refuse de s’ouvrir')
  await frame(page, 2)
}

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

/** Rebâtit un document à N calques nommés L1…LN (L1 en bas), sans groupe. */
async function doc(page, n) {
  await page.evaluate((k) => {
    const E = window.__encre
    for (let i = E.stack.layers().length; i < k; i++) E.layerHooks.onAdd()
    E.stack.layers().forEach((l, i) => E.layerHooks.onRename(l.id, `L${i + 1}`))
  }, n)
  await frame(page, 2)
  return page.evaluate(() => window.__encre.stack.layers().map((l) => l.id))
}

/** Compte les touches qui ATTEIGNENT la fenêtre (en bulle, après tout le monde). */
const compterFenetre = (page) =>
  page.evaluate(() => {
    window.__fen = { fleches: 0, espace: 0, entree: 0 }
    window.addEventListener('keydown', (e) => {
      if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') window.__fen.fleches++
      if (e.key === ' ') window.__fen.espace++
      if (e.key === 'Enter') window.__fen.entree++
    })
  })

/** L'état lu au DOCUMENT et au focus. */
const lire = (page) =>
  page.evaluate(() => {
    const s = window.__encre.stack
    const nom = (id) => s.layers().find((l) => l.id === id)?.name ?? null
    const a = document.activeElement
    const rows = document.querySelector('#calques .rangées')
    let focus = a === rows ? 'liste' : a === document.body ? 'body' : String(a?.className ?? a?.tagName)
    if (a?.closest?.('#calque-menu')) focus = 'menu:' + a.textContent.trim()
    else if (a?.closest?.('#lot-menu')) focus = 'lot:' + a.textContent.trim()
    else if (a?.tagName === 'INPUT' && a.type === 'text' && a.closest('#calques')) focus = 'renommage'
    else if (a?.classList?.contains('lot')) focus = 'chevron'
    return {
      actif: nom(s.activeId),
      pile: s.layers().map((l) => l.name).join(','),
      visibles: s.layers().filter((l) => l.visible).map((l) => l.name).join(','),
      sec: [...s.secondary].map(nom).sort().join(','),
      histo: window.__encre.history.done.length,
      focus,
      clavier: rows.classList.contains('clavier'),
      menu: document.getElementById('calque-menu').style.display === 'block',
      lotMenu: document.getElementById('lot-menu')?.style.display === 'block',
      descendant: rows.getAttribute('aria-activedescendant'),
      actifRangee: document.querySelector('#calques .rangées > .rangée.actif')?.id || null,
      fen: window.__fen ? { ...window.__fen } : null,
    }
  })

/** Atteint la liste par un VRAI Tab, depuis « ＋ » (le dernier de l'entête). */
async function tabVersListe(page) {
  await page.evaluate(() => document.querySelector('#calques .entete .ajout').focus())
  await page.keyboard.press('Tab')
  await frame(page, 2)
}

async function touche(page, k, n = 1) {
  for (let i = 0; i < n; i++) await page.keyboard.press(k)
  await frame(page, 2)
}

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('CLAVIER ET ARIA DES PANNEAUX CALQUES ET COULEURS (T10)', async (j) => {
  /* ───────── 1. Calques : rôles et clavier de la liste ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '1. rôles', async () => {
        const ids = await doc(page, 4)
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[3])
        await page.evaluate((x) => window.__encre.layerHooks.onToggleVisible(x), ids[1]) // L2 masqué
        await panneauCalques(page)
        const r = await page.evaluate(() => {
          const rows = document.querySelector('#calques .rangées')
          const opts = [...rows.querySelectorAll(':scope > .rangée.balayable')]
          const parId = (x) => (x ? document.getElementById(x) : null)
          const decrit = (o) => (o.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map((x) => parId(x)?.textContent.trim() ?? '∅')
          const L2 = opts.find((o) => o.querySelector('.nom')?.textContent === 'L2')
          const L4 = opts.find((o) => o.querySelector('.nom')?.textContent === 'L4')
          const fond = document.querySelector('#calques .pied .rangée.fond')
          return {
            role: rows.getAttribute('role'),
            label: rows.getAttribute('aria-label'),
            multi: rows.getAttribute('aria-multiselectable'),
            tab: rows.tabIndex,
            options: opts.filter((o) => o.getAttribute('role') === 'option').length,
            n: opts.length,
            choisies: opts.filter((o) => o.getAttribute('aria-selected') === 'true').map((o) => o.querySelector('.nom').textContent),
            courante: parId(rows.getAttribute('aria-activedescendant'))?.querySelector('.nom')?.textContent ?? null,
            nomL4: parId(L4?.getAttribute('aria-labelledby'))?.textContent ?? null,
            decritL2: L2 ? decrit(L2) : null,
            caseL4: L4?.querySelector('input[type=checkbox]')?.getAttribute('aria-label') ?? null,
            lettreL4: L4?.querySelector('.blend')?.getAttribute('aria-label') ?? null,
            fond: fond ? [fond.getAttribute('role'), fond.tabIndex, fond.querySelector('input')?.getAttribute('aria-label')] : null,
          }
        })
        j.cas('(R) liste : listbox « Calques », multi-sélection, focalisable', 'listbox · Calques · true · 0',
          [r.role, r.label, r.multi, r.tab], r.role === 'listbox' && r.label === 'Calques' && r.multi === 'true' && r.tab === 0)
        j.cas('(R) 4 rangées = 4 options ; choisie = L4 seule (l’active) ; option courante = L4', '4/4 · [L4] · L4',
          { options: r.options, n: r.n, choisies: r.choisies, courante: r.courante },
          r.options === 4 && r.n === 4 && r.choisies.join() === 'L4' && r.courante === 'L4')
        j.cas('(R) nom par aria-labelledby ; L2 masqué décrit « Masqué »', 'L4 · [Masqué]', { nom: r.nomL4, decrit: r.decritL2 },
          r.nomL4 === 'L4' && Array.isArray(r.decritL2) && r.decritL2.includes('Masqué'))
        j.cas('(R) case « Visible — L4 », lettre « Mode Normal, opacité 100 % »', 'Visible — L4 · Mode Normal, opacité 100 %',
          { case: r.caseL4, lettre: r.lettreL4 }, r.caseL4 === 'Visible — L4' && r.lettreL4 === 'Mode Normal, opacité 100 %')
        j.cas('(R) Couleur de fond : un bouton focalisable, case « Fond visible »', 'button · 0 · Fond visible', r.fond,
          r.fond !== null && r.fond[0] === 'button' && r.fond[1] === 0 && r.fond[2] === 'Fond visible')
        // Un état (Verrou alpha) : décrit par le sous-libellé.
        await page.evaluate((x) => window.__encre.layerHooks.onAlphaLock(x), ids[3])
        await frame(page, 2)
        const d4 = await page.evaluate(() => {
          const o = [...document.querySelectorAll('#calques .rangées > .rangée.balayable')].find((e) => e.querySelector('.nom')?.textContent === 'L4')
          return (o?.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map((x) => document.getElementById(x)?.textContent.trim() ?? '∅')
        })
        j.cas('(R) L4 en Verrou alpha : décrit par son sous-libellé', 'contient « Verrou alpha »', d4, d4.some((t) => t.includes('Verrou alpha')))
        await page.evaluate((x) => window.__encre.layerHooks.onAlphaLock(x), ids[3])
        await page.evaluate((x) => window.__encre.layerHooks.onToggleVisible(x), ids[1])
        await frame(page, 2)
      })

      await section(j, '2. clavier de la liste', async () => {
        await compterFenetre(page)
        await tabVersListe(page)
        const e0 = await lire(page)
        const anneau = await page.evaluate(() => {
          const r = document.querySelector('#calques .rangées > .rangée.actif')
          const cs = r ? getComputedStyle(r) : null
          return cs ? `${cs.outlineStyle} ${cs.outlineWidth}` : null
        })
        j.cas('(K) Tab depuis « ＋ » : la liste a le focus, au clavier ; anneau sur la rangée active', 'liste · clavier · solid 2px',
          { focus: e0.focus, clavier: e0.clavier, anneau }, e0.focus === 'liste' && e0.clavier && anneau === 'solid 2px')
        await touche(page, 'ArrowDown')
        const e1 = await lire(page)
        await touche(page, 'ArrowDown')
        const e2 = await lire(page)
        await touche(page, 'ArrowUp')
        const e3 = await lire(page)
        await touche(page, 'End')
        const e4 = await lire(page)
        await touche(page, 'Home')
        const e5 = await lire(page)
        j.cas('(K) ↓ L3, ↓ L2, ↑ L3, Fin L1, Début L4 — le focus reste sur la liste', 'L3·L2·L3·L1·L4 · liste',
          [e1.actif, e2.actif, e3.actif, e4.actif, e5.actif, e5.focus],
          e1.actif === 'L3' && e2.actif === 'L2' && e3.actif === 'L3' && e4.actif === 'L1' && e5.actif === 'L4' && [e1, e2, e3, e4, e5].every((e) => e.focus === 'liste'))
        j.cas('(K) l’option courante suit le calque actif', 'descendant = rangée active', { d: e2.descendant, a: e2.actifRangee },
          e2.descendant !== null && e2.descendant === e2.actifRangee)
        j.cas('(K) aucune de ces flèches n’atteint la fenêtre (ni nudge, ni pellicule)', 0, e5.fen.fleches, e5.fen.fleches === 0)
        // ← et → : rien, et rien à la fenêtre.
        await touche(page, 'ArrowLeft')
        await touche(page, 'ArrowRight')
        const e6 = await lire(page)
        j.cas('(K) ← et → dans la liste : rien, rien à la fenêtre', 'L4 · 0', [e6.actif, e6.fen.fleches], e6.actif === 'L4' && e6.fen.fleches === 0)

        // ⌥↓ / ⌥↑ : L4 descend sous L3, un pas, puis remonte.
        const h0 = e6.histo
        await touche(page, 'Alt+ArrowDown')
        const m1 = await lire(page)
        await touche(page, 'Alt+ArrowUp')
        const m2 = await lire(page)
        await touche(page, 'Alt+ArrowUp')
        const m3 = await lire(page)
        j.cas('(K) ⌥↓ : L4 passe sous L3 (un pas) ; ⌥↑ : il remonte ; ⌥↑ au sommet : rien', 'L1,L2,L4,L3 · +1 · L1,L2,L3,L4 · inchangé',
          { m1: [m1.pile, m1.histo - h0], m2: [m2.pile, m2.histo - h0], m3: [m3.pile, m3.histo - h0], focus: m3.focus },
          m1.pile === 'L1,L2,L4,L3' && m1.histo === h0 + 1 && m2.pile === 'L1,L2,L3,L4' && m2.histo === h0 + 2 && m3.pile === m2.pile && m3.histo === m2.histo && m3.focus === 'liste')

        // Espace : visibilité de l'actif, et pas le pan.
        await touche(page, ' ')
        const v1 = await lire(page)
        await touche(page, ' ')
        const v2 = await lire(page)
        j.cas('(K) Espace masque L4 puis le réaffiche ; Espace n’atteint pas la fenêtre (pas de pan)', 'L1,L2,L3 · L1,L2,L3,L4 · 0',
          { v1: v1.visibles, v2: v2.visibles, espace: v2.fen.espace }, v1.visibles === 'L1,L2,L3' && v2.visibles === 'L1,L2,L3,L4' && v2.fen.espace === 0)

        // Entrée : le menu, focalisé ; ↓ y circule ; Échap rend la liste.
        await touche(page, 'Enter')
        const n1 = await lire(page)
        await touche(page, 'ArrowDown')
        const n2 = await lire(page)
        await touche(page, 'Escape')
        const n3 = await lire(page)
        j.cas('(K) Entrée : menu d’options ouvert, focus sur « Renommer » ; ↓ « Sélectionner »', 'menu · Renommer · Sélectionner',
          [n1.menu, n1.focus, n2.focus], n1.menu && n1.focus === 'menu:Renommer' && n2.focus === 'menu:Sélectionner')
        j.cas('(K) Échap : menu fermé, la LISTE reprend le focus (au clavier), le panneau reste', 'fermé · liste · clavier · ouvert',
          [n3.menu, n3.focus, n3.clavier, await ouvertCalques(page)], !n3.menu && n3.focus === 'liste' && n3.clavier && (await ouvertCalques(page)))

        // « Renommer » au clavier : Entrée sur l'entrée, le champ, Entrée, la liste.
        await touche(page, 'Enter')
        await touche(page, 'Enter')
        const r1 = await lire(page)
        await page.keyboard.type('Neuf')
        await touche(page, 'Enter')
        const r2 = await lire(page)
        j.cas('(K) Entrée puis Entrée sur « Renommer » : le champ ; « Neuf » + Entrée : renommé, la liste reprend le focus', 'renommage · Neuf · liste',
          [r1.focus, r2.actif, r2.focus, r2.clavier], r1.focus === 'renommage' && r2.actif === 'Neuf' && r2.focus === 'liste' && r2.clavier)

        // F2, puis Échap : rien de renommé, la liste.
        await touche(page, 'F2')
        const f1 = await lire(page)
        await page.keyboard.type('Rien')
        await touche(page, 'Escape')
        const f2 = await lire(page)
        j.cas('(K) F2 : le champ ; Échap : nom inchangé, la liste reprend le focus, le panneau reste', 'renommage · Neuf · liste · ouvert',
          [f1.focus, f2.actif, f2.focus, await ouvertCalques(page)], f1.focus === 'renommage' && f2.actif === 'Neuf' && f2.focus === 'liste' && (await ouvertCalques(page)))

        // Garde T10 n°1 : menu ouvert au clavier, entrée CLIQUÉE à la souris → la
        // liste ne redevient PAS clavier (Espace ne masque rien).
        await compterFenetre(page)
        await touche(page, 'Enter')
        await touche(page, 'ArrowLeft')
        await touche(page, 'ArrowRight')
        const g0 = await lire(page)
        j.cas('(K) ←/→ dans le menu ouvert au clavier : rien à la fenêtre, le focus reste dans le menu', '0 · menu:…',
          [g0.fen.fleches, g0.focus], g0.fen.fleches === 0 && g0.focus.startsWith('menu:'))
        const pv = await page.evaluate(() => {
          const b = [...document.querySelectorAll('#calque-menu button')].find((x) => x.textContent.trim() === 'Verrouiller')
          const r = b.getBoundingClientRect()
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        })
        await page.mouse.click(pv.x, pv.y)
        await frame(page, 2)
        const g1 = await lire(page)
        await touche(page, ' ')
        const g2 = await lire(page)
        j.cas('(K) menu ouvert au clavier, « Verrouiller » CLIQUÉ : la liste n’est pas rendue au clavier, Espace ne masque rien', '¬clavier · visibles inchangés',
          [g1.clavier, g1.focus, g2.visibles], !g1.clavier && g1.focus !== 'liste' && g2.visibles === g1.visibles)
        await page.evaluate(() => { const E = window.__encre; E.layerHooks.onLayerLock(E.stack.activeId) })
        await tabVersListe(page)
        // Garde T10 n°7 : la case de l'actif au Tab, Espace — le focus survit au rafraîchissement.
        await page.evaluate(() => document.querySelector('#calques .rangées > .rangée.actif input[type=checkbox]').focus())
        const k0 = await lire(page)
        await touche(page, ' ')
        const k1 = await lire(page)
        const surCase = await page.evaluate(() => {
          const a = document.activeElement
          return a instanceof HTMLInputElement && a.type === 'checkbox' && a.closest('.rangée')?.classList.contains('actif') === true
        })
        await touche(page, ' ')
        const k2 = await lire(page)
        j.cas('(K) case de l’actif focalisée, Espace : masqué, le focus reste sur la case refaite ; Espace : réaffiché', 'masqué · case · réaffiché',
          { v0: k0.visibles, v1: k1.visibles, surCase, v2: k2.visibles },
          k1.visibles !== k0.visibles && surCase && k2.visibles === k0.visibles)
        // Garde T10, 2e passe : case atteinte au clavier, puis un geste SOURIS —
        // Espace redevient le pan, ne masque rien. (A) un posé sur la toile ;
        // (B) un clic sur une autre rangée (le focus n'est pas rendu à la case).
        const focusCase = async () => {
          await tabVersListe(page)
          await page.evaluate(() => document.querySelector('#calques .rangées > .rangée.actif input[type=checkbox]').focus())
          await frame(page, 1)
        }
        await focusCase()
        const a0 = await lire(page)
        await page.mouse.click(W / 2, H / 2)
        await frame(page, 2)
        await touche(page, ' ')
        const a1 = await lire(page)
        j.cas('(K) case au clavier, puis un posé sur la TOILE : Espace ne masque rien', 'visibles inchangés', [a0.visibles, a1.visibles],
          a1.visibles === a0.visibles)
        await panneauCalques(page)
        await focusCase()
        const b0 = await lire(page)
        const autre = await page.evaluate(() => {
          const r = document.querySelector('#calques .rangées > .rangée.balayable:not(.actif) .vignette').getBoundingClientRect()
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        })
        await page.mouse.click(autre.x, autre.y)
        await frame(page, 2)
        await touche(page, ' ')
        const b1 = await lire(page)
        j.cas('(K) case au clavier, puis un clic sur une AUTRE rangée : elle devient active, Espace ne masque rien', 'actif changé · visibles inchangés',
          [b0.actif, b1.actif, b0.visibles, b1.visibles], b1.actif !== b0.actif && b1.visibles === b0.visibles)
        await page.evaluate(() => { const E = window.__encre; E.layerHooks.onActivate(E.stack.layers().find((l) => l.name === 'Neuf').id) })
        await frame(page, 2)
        await tabVersListe(page)
        // Tab suivant : la commande du SEUL calque actif.
        const tabs = await page.evaluate(() =>
          [...document.querySelectorAll('#calques .rangées > .rangée.balayable')].map((r) => [
            r.classList.contains('actif'),
            r.querySelector('.blend').tabIndex,
            r.querySelector('input[type=checkbox]').tabIndex,
          ]),
        )
        await touche(page, 'Tab')
        const t1 = await page.evaluate(() => {
          const a = document.activeElement
          return { lettre: a?.classList.contains('blend') ?? false, active: a?.closest('.rangée')?.classList.contains('actif') ?? false }
        })
        j.cas('(K) commandes au Tab : seules celles de l’active (les autres à −1) ; Tab depuis la liste = sa lettre', 'actif 0/0, autres −1/−1 · lettre de l’active',
          { tabs, t1 }, tabs.every(([a, b, c]) => (a ? b === 0 && c === 0 : b === -1 && c === -1)) && t1.lettre && t1.active)

        // Contre-preuves.
        await page.evaluate(() => document.activeElement?.blur())
        const cp1 = await lire(page)
        j.cas('CONTRE-PREUVE — « focus sur la liste » lu après un blur', 'liste', cp1.focus, cp1.focus === 'liste', { contrePreuve: true })
        await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' })))
        const cp2 = await lire(page)
        j.cas('CONTRE-PREUVE — « 0 flèche à la fenêtre » lu après une flèche envoyée à la fenêtre', 0, cp2.fen.fleches, cp2.fen.fleches === 0, { contrePreuve: true })
        const cp3 = await page.evaluate(() => {
          const autre = document.querySelector('#calques .rangées > .rangée.balayable:not(.actif)')
          return autre?.id ?? null
        })
        j.cas('CONTRE-PREUVE — « option courante = actif » lu sur une autre rangée', 'descendant = rangée', cp3, cp3 !== null && cp3 === cp2.descendant, { contrePreuve: true })
      })

      await section(j, '3. sélection multiple et chevron de lot', async () => {
        // L1 L2 L3 Neuf L5 : actif Neuf + secondaire L3, ⌥↓ = le lot passe sous L2.
        // Rebâti par les hooks : indépendant de ce que la section 2 a pu faire.
        await page.evaluate(() => {
          const E = window.__encre
          E.layerHooks.onAdd()
          const ls = E.stack.layers()
          ls.forEach((l, i) => E.layerHooks.onRename(l.id, i === 3 ? 'Neuf' : `L${i + 1}`))
        })
        await frame(page, 2)
        await page.evaluate(() => {
          const E = window.__encre
          const id = (n) => E.stack.layers().find((l) => l.name === n).id
          E.layerHooks.onActivate(id('Neuf'))
        })
        await frame(page, 2)
        const pos = await page.evaluate(() => {
          const r = [...document.querySelectorAll('#calques .rangées > .rangée.balayable')].find((e) => e.querySelector('.nom')?.textContent === 'L3')
          const n = r.querySelector('.nom').getBoundingClientRect()
          return { x: n.left + 10, y: n.top + n.height / 2 }
        })
        await page.keyboard.down('Meta')
        await page.mouse.click(pos.x, pos.y)
        await page.keyboard.up('Meta')
        await frame(page, 2)
        const s0 = await lire(page)
        j.cas('(K) prémisse : ⌘clic sur L3 — lot = Neuf (actif) + L3', 'L1,L2,L3,Neuf,L5 · sec L3', [s0.pile, s0.actif, s0.sec],
          s0.pile === 'L1,L2,L3,Neuf,L5' && s0.actif === 'Neuf' && s0.sec === 'L3')
        await tabVersListe(page)
        const h0 = (await lire(page)).histo
        await touche(page, 'Alt+ArrowDown')
        const s1 = await lire(page)
        j.cas('(K) ⌥↓ en sélection multiple : le LOT passe sous L2, un pas, la sélection reste', 'L1,L3,Neuf,L2,L5 · +1 · sec L3',
          [s1.pile, s1.histo - h0, s1.sec, s1.focus], s1.pile === 'L1,L3,Neuf,L2,L5' && s1.histo === h0 + 1 && s1.sec === 'L3' && s1.focus === 'liste')
        // Chevron de lot : Maj+Tab depuis « ＋ » (au clavier), Entrée, Échap.
        await page.evaluate(() => document.querySelector('#calques .entete .ajout').focus())
        await touche(page, 'Shift+Tab')
        const c0 = await lire(page)
        await touche(page, 'Enter')
        const c1 = await lire(page)
        await touche(page, 'Escape')
        const c2 = await lire(page)
        j.cas('(L) chevron au Tab, Entrée : menu de lot ouvert ET focalisé ; Échap : fermé, focus rendu au chevron', 'chevron · lot:… · fermé · chevron',
          [c0.focus, c1.lotMenu, c1.focus, c2.lotMenu, c2.focus],
          c0.focus === 'chevron' && c1.lotMenu && c1.focus.startsWith('lot:') && !c2.lotMenu && c2.focus === 'chevron')
        // Garde T10 n°5 : chevron atteint au Tab puis CLIQUÉ : le menu s'ouvre sans prendre le focus.
        await page.evaluate(() => document.querySelector('#calques .entete .ajout').focus())
        await touche(page, 'Shift+Tab')
        const cb = await page.evaluate(() => { const r = document.querySelector('#calques .entete .lot').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
        await page.mouse.click(cb.x, cb.y)
        await frame(page, 2)
        const c3 = await lire(page)
        j.cas('(L) chevron atteint au Tab puis CLIQUÉ : menu de lot ouvert, focus PAS dans le menu', 'ouvert · ¬lot:',
          [c3.lotMenu, c3.focus], c3.lotMenu && !c3.focus.startsWith('lot:'))
        await touche(page, 'Escape')
      })

      await section(j, '4. la souris ne change pas', async () => {
        await page.evaluate(() => document.activeElement?.blur())
        // Un clic sur une rangée (L2), puis ↓ : l'actif ne bouge pas.
        const pos = await page.evaluate(() => {
          const r = [...document.querySelectorAll('#calques .rangées > .rangée.balayable')].find((e) => e.querySelector('.nom')?.textContent === 'L2')
          const n = r.querySelector('.vignette').getBoundingClientRect()
          return { x: n.left + n.width / 2, y: n.top + n.height / 2 }
        })
        await page.mouse.click(pos.x, pos.y)
        await frame(page, 2)
        const a0 = await lire(page)
        await compterFenetre(page)
        await touche(page, 'ArrowDown')
        const a1 = await lire(page)
        j.cas('(S) clic sur L2 puis ↓ : l’actif reste L2, la flèche va à l’application', 'L2 · L2 · ≥ 1 à la fenêtre',
          [a0.actif, a1.actif, a1.fen.fleches], a0.actif === 'L2' && a1.actif === 'L2' && a1.fen.fleches >= 1)
        // Liste atteinte au clavier, puis un posé sur la TOILE : ↓ redevient à l'application.
        await tabVersListe(page)
        const t0 = await lire(page)
        await page.mouse.click(W / 2, H / 2)
        await frame(page, 2)
        await compterFenetre(page)
        await touche(page, 'ArrowDown')
        const t1 = await lire(page)
        j.cas('(S) liste au clavier, puis un posé sur la toile : ↓ ne change plus de calque, la flèche va à l’application', 'liste · L2 · ≥ 1',
          [t0.focus, t1.actif, t1.fen.fleches, t1.clavier], t0.focus === 'liste' && t1.actif === 'L2' && t1.fen.fleches >= 1 && !t1.clavier)
        // La liste focalisée À LA SOURIS (le focus posé juste après un clic, sans
        // touche : ce que fait un clic dans sa marge) : ce n'est PAS une saisie —
        // la lettre d'outil change l'outil, ↓ ne change pas de calque.
        await panneauCalques(page) // le posé sur la toile ci-dessus a pu le refermer
        const pos2 = await page.evaluate(() => {
          const r = [...document.querySelectorAll('#calques .rangées > .rangée.balayable')].find((e) => e.querySelector('.nom')?.textContent === 'L2')
          const n = r.querySelector('.vignette').getBoundingClientRect()
          return { x: n.left + n.width / 2, y: n.top + n.height / 2 }
        })
        await page.mouse.click(pos2.x, pos2.y)
        await page.evaluate(() => document.querySelector('#calques .rangées').focus())
        await frame(page, 2)
        const avant = await outilCourant(page)
        const b0 = await lire(page)
        await touche(page, avant === 'eraser' ? 'p' : 'e')
        const apres = await outilCourant(page)
        await touche(page, 'ArrowDown')
        const b1 = await lire(page)
        j.cas('(S) liste focalisée à la souris : pas au clavier, la lettre d’outil change l’outil, ↓ ne change pas de calque', `liste · ¬clavier · ≠ ${avant} · L2`,
          [b0.focus, b0.clavier, avant, apres, b1.actif], b0.focus === 'liste' && !b0.clavier && apres !== avant && b1.actif === 'L2')
      })
      j.cas('5 · aucune erreur de page (Calques)', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 2. Couleurs : onglets et disque ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '6. Couleurs', async () => {
        await panneauCouleurs(page)
        await page.locator('#selecteur-couleur .cc-onglets button').nth(0).click()
        await frame(page, 2)
        const nomPanneau = () =>
          page.evaluate(() => {
            const v = document.querySelector('#selecteur-couleur .cc-vue')
            const id = v.getAttribute('aria-labelledby')
            return id ? document.getElementById(id)?.textContent.trim() ?? '∅' : null
          })
        const p0 = await nomPanneau()
        await page.evaluate(() => document.querySelector('#selecteur-couleur .cc-onglets button.actif')?.focus())
        await touche(page, 'ArrowRight')
        const p1 = await nomPanneau()
        await touche(page, 'ArrowLeft')
        const p2 = await nomPanneau()
        j.cas('(C) le panneau d’onglet porte le nom de l’onglet actif, et le suit au clavier', 'Disque · Classique · Disque', [p0, p1, p2],
          p0 === 'Disque' && p1 === 'Classique' && p2 === 'Disque')
        // Disque : slider qui dit la couleur, atteint au Tab, suit →.
        await page.evaluate(() => { const i = document.querySelector('#selecteur-couleur [aria-controls="cc-bulle"]'); i?.focus() })
        await touche(page, 'Tab')
        const disque = () =>
          page.evaluate(() => {
            const c = document.querySelector('#selecteur-couleur .cc-vue > .cc-roue canvas')
            return { focus: document.activeElement === c, role: c.getAttribute('role'), texte: c.getAttribute('aria-valuetext'), now: c.getAttribute('aria-valuenow') }
          })
        const d0 = await disque()
        await touche(page, 'Shift+ArrowLeft')
        const d1 = await disque()
        await touche(page, 'Shift+ArrowDown')
        const d2 = await disque()
        const sat = (t) => Number(/saturation (\d+) %/.exec(t ?? '')?.[1] ?? NaN)
        const lum = (t) => Number(/luminosité (\d+) %/.exec(t ?? '')?.[1] ?? NaN)
        j.cas('(C) Disque : un slider au Tab, sa valeur dit teinte, saturation et luminosité', 'focus · slider · « Teinte …° »',
          d0, d0.focus && d0.role === 'slider' && /^Teinte \d+°, saturation \d+ %, luminosité \d+ %$/.test(d0.texte ?? ''))
        j.cas('(C) ⇧← : la saturation annoncée baisse ; ⇧↓ : la luminosité annoncée (et la valeur) baisse', 'sat ↓ · lum ↓ · now = lum',
          { d0: d0.texte, d1: d1.texte, d2: [d2.texte, d2.now] },
          sat(d1.texte) < sat(d0.texte) && lum(d2.texte) < lum(d1.texte) && Number(d2.now) === lum(d2.texte))
        // Classique : son champ aussi.
        await page.locator('#selecteur-couleur .cc-onglets button').nth(1).click()
        await frame(page, 2)
        const champ = await page.evaluate(() => {
          const c = document.querySelector('#selecteur-couleur canvas.cc-champ')
          return { role: c?.getAttribute('role'), texte: c?.getAttribute('aria-valuetext') }
        })
        j.cas('(C) champ Classique : un slider qui dit la couleur', 'slider · « Teinte …° »', champ,
          champ.role === 'slider' && /^Teinte \d+°/.test(champ.texte ?? ''))
      })
      j.cas('7 · aucune erreur de page (Couleurs)', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
