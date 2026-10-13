/**
 * BANC DE LA BIBLIOTHÈQUE À DEUX COLONNES (bloc 7, TL) — la bibliothèque de
 * brosses à la Procreate : les FAMILLES à gauche, des CARTES nommées avec leur
 * trait à droite (`docs/ui-procreate/1-brosses-studio-gomme.md` § A).
 *
 * À 1320×840 ET 1470×800, en thème SOMBRE ET CLAIR, par les vrais contrôles :
 *  (C) deux colonnes — un `tablist` de familles (~148 px) à GAUCHE d'une
 *      `listbox` de cartes, dans un panneau de ~440 px tenu dans la fenêtre ;
 *  (P) chaque brosse montrée dans EXACTEMENT un rayon (Récentes à part), son
 *      NOM visible (sans lettre de raccourci) ;
 *  (T) chaque carte porte un trait RENDU — toile non uniforme, encrée — et
 *      l'encre lit le thème (claire en sombre, sombre en clair ; la carte
 *      active, sur son bleu, reste claire) ;
 *  (D) défilement propre : 12 brosses perso dans « Mes brosses », la liste
 *      défile SEULE, sa dernière carte se voit en entier en bas, l'en-tête et
 *      les familles restent à l'écran, la page ne défile pas.
 * À 1320×840 en sombre :
 *  (S) choisir une carte change l'outil et laisse le panneau OUVERT ; un tap
 *      sur la carte active ouvre le Studio (Échap le referme) ;
 *  (R) les Récentes suivent les choix, à la réouverture ;
 *  (M) le menu de carte — clic droit et APPUI LONG réel : usine = Dupliquer ·
 *      Partager · Réinitialiser ; perso = Renommer · … · Supprimer (rouge, deux
 *      temps) ; Dupliquer range la copie dans Mes brosses, Renommer en place ;
 *  (K) persistance après rechargement : brosse active (d'usine, puis PERSO) et
 *      famille ouverte reviennent ;
 *  (A) clavier : ↑↓ dans les familles, → vers les cartes, ↓, Entrée choisit,
 *      ← revient, Échap ferme ; `aria-selected` suit ;
 *  (G) gomme et doigt non cassés : sous la gomme la bibliothèque pointe la
 *      Gomme, ses rangées Pixel/Trait marchent, un coup de gomme « Trait »
 *      retire un trait ; le Doigt reste masqué ;
 *  (U) les réglages rangés : repliés (`aria-expanded`), dépliés au tap, le
 *      curseur Taille y règle encore la brosse.
 *
 * CONTRE-PREUVES (leçon n°95) : une carte clonée dans un autre rayon (P), une
 * toile vidée (T), le panneau poussé hors de l'écran (C), le panneau fermé sous
 * le « reste ouvert » (S) — chacune DOIT tomber.
 *
 * ROUGE SUR LA BASE (e681290) : pas d'onglets de famille, pas de cartes nommées,
 * pas de menu de carte, brosse active non persistée.
 *
 *   ENCRE_URL=http://127.0.0.1:4280/ npm run banc:biblio-colonnes
 *   ENCRE_CAPTURES=dossier …   une capture par (taille, thème), plus le menu
 *
 * Chrome HEADLESS, profil neuf par configuration (`?seed=1`) : rien ne touche
 * une session de Reda ; ports 5173 et 4180 refusés.
 */

import { mkdirSync } from 'node:fs'
import { frame, geste, jouer, ouvrir, refuserPortProtege } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-biblio-colonnes')
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })
const TAILLES = [
  [1320, 840],
  [1470, 800],
]
const THEMES = ['sombre', 'clair']
const MARGE = 8
/** `BANC_SEUL=C,S,N` : seulement ces blocs (C = tailles × thèmes, S = parcours, N = cas de la garde). */
const SEUL = process.env.BANC_SEUL?.split(',') ?? null
const joue = (k) => SEUL === null || SEUL.includes(k)

/** Le thème du cas, posé dans les Préférences AVANT l'app — sans vider le reste
 * du stockage : le rechargement de (K) doit retrouver ce que l'app a écrit. */
function initTheme(theme) {
  const k = 'encre-prefs-v1'
  let o = { v: 1 }
  try {
    o = JSON.parse(localStorage.getItem(k) ?? '{"v":1}')
  } catch {}
  o.apparence = theme
  localStorage.setItem(k, JSON.stringify(o))
}

const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, sel)

async function ouvrirBiblio(page) {
  for (let i = 0; i < 3 && !(await visible(page, '#brosses')); i++) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(150)
  }
  if (!(await visible(page, '#brosses'))) throw new Error('la bibliothèque de brosses ne s’ouvre pas')
  await frame(page, 2)
}
async function fermerBiblio(page) {
  if (await visible(page, '#brosses')) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(120)
  }
}

/** L'état de la bibliothèque, lu au RENDU (boîtes, attributs, textes). */
const etat = (page) =>
  page.evaluate(() => {
    const boite = (e) => {
      if (!e) return null
      const r = e.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }
    }
    const p = document.getElementById('brosses')
    const tl = document.querySelector('#brosses [role="tablist"]')
    const lb = document.querySelector('#brosses [role="listbox"]')
    const vu = (e) => e.getClientRects().length > 0
    const onglets = [...document.querySelectorAll('#brosses [role="tab"]')].filter(vu).map((o) => ({
      rayon: o.dataset.rayon, nom: o.textContent.trim(), choisi: o.getAttribute('aria-selected') === 'true', actif: o.classList.contains('actif'),
    }))
    const cartes = [...document.querySelectorAll('#brosses [role="listbox"] [role="option"]')].filter(vu).map((c) => {
      const n = c.querySelector('.bib-nom')
      const rn = n?.getBoundingClientRect()
      const rc = c.getBoundingClientRect()
      return {
        titre: c.title, nom: n?.textContent ?? '', rayon: c.dataset.rayon, actif: c.classList.contains('actif'), choisie: c.getAttribute('aria-selected') === 'true',
        nomLisible: !!rn && rn.width > 4 && rn.height > 6 && rn.left >= rc.left - 0.5 && rn.right <= rc.right + 0.5 && n.scrollWidth <= n.clientWidth + 1,
      }
    })
    return {
      ouvert: p?.classList.contains('ouvert') ?? false, panneau: boite(p), familles: boite(tl), liste: boite(lb),
      onglets, cartes, outil: window.__encre.tools.tool, page: document.scrollingElement.scrollTop,
    }
  })

const dansFenetre = (b, w, h) => b !== null && b.x >= MARGE - 0.5 && b.y >= 0 && b.r <= w - MARGE + 0.5 && b.b <= h - MARGE + 0.5

/** Les titres que montre chaque rayon (hors Récentes), par le vrai onglet. */
async function partition(page) {
  const out = {}
  const rayons = (await etat(page)).onglets.map((o) => o.rayon).filter((r) => r !== 'recentes')
  for (const r of rayons) {
    await page.click(`#bib-rayon-${r}`)
    await page.waitForTimeout(40)
    out[r] = (await etat(page)).cartes
  }
  return out
}
/** Chaque brosse visible de la bibliothèque dans exactement un rayon, et rien d'autre. */
function verifPartition(parts, biblio) {
  const attendues = biblio.filter((x) => !x.cachee).map((x) => x.titre)
  const vues = Object.values(parts).flat().map((c) => c.titre)
  const compte = new Map()
  for (const t of vues) compte.set(t, (compte.get(t) ?? 0) + 1)
  const manquantes = attendues.filter((t) => (compte.get(t) ?? 0) === 0)
  const doubles = [...compte].filter(([, n]) => n > 1).map(([t]) => t)
  const intruses = vues.filter((t) => !attendues.includes(t))
  return { ok: manquantes.length === 0 && doubles.length === 0 && intruses.length === 0 && attendues.length > 0, attendues: attendues.length, manquantes, doubles, intruses }
}

/** L'encre de CHAQUE toile de carte (montrée ou non) : pixels encrés, non
 * uniformité, clarté moyenne de l'encre (RVB, alpha exclu). */
const encres = (page) =>
  page.evaluate(() => {
    const out = []
    for (const c of document.querySelectorAll('#brosses [role="listbox"] [role="option"]')) {
      const t = c.querySelector('canvas')
      if (!t || t.width < 1 || t.height < 1) {
        out.push({ titre: c.title, encre: 0, total: 0, clarte: -1, actif: c.classList.contains('actif') })
        continue
      }
      const d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data
      let n = 0
      let somme = 0
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 40) continue
        n++
        somme += (d[i] + d[i + 1] + d[i + 2]) / 3
      }
      out.push({ titre: c.title, encre: n, total: d.length / 4, clarte: n === 0 ? -1 : somme / n, actif: c.classList.contains('actif') })
    }
    return out
  })
const verifEncres = (l) => l.length > 0 && l.every((x) => x.encre > 40 && x.encre < x.total * 0.9)

/** Un appui LONG réel à la souris (CDP) au centre d'un élément. */
async function appuiLong(page, cdp, sel, ms = 700) {
  const b = await page.locator(sel).boundingBox()
  const x = b.x + b.width / 2
  const y = b.y + b.height / 2
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' })
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 })
  await page.waitForTimeout(ms)
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 })
  await page.waitForTimeout(150)
}
const menu = (page) =>
  page.evaluate(() => {
    const m = document.getElementById('bib-menu')
    if (!m || m.hidden) return null
    return { rangees: [...m.querySelectorAll('button')].map((b) => ({ t: b.textContent.trim(), danger: b.classList.contains('danger'), arme: b.classList.contains('arme') })), champ: m.querySelector('input') !== null }
  })
async function rangeeMenu(page, texte) {
  await page.locator('#bib-menu button', { hasText: texte }).first().click()
  await page.waitForTimeout(150)
}
const biblio = (page) => page.evaluate(() => (typeof window.__encre.tools.bibliotheque === 'function' ? window.__encre.tools.bibliotheque() : []))
const titreCarte = (t) => `#brosses .grille button[title="${t.replace(/"/g, '\\"')}"]`

/** Une section qui JETTE (base sans onglets) devient un KO nommé, pas la fin du banc. */
async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').filter((l) => /waiting for|resolved|intercepts|not visible/.test(l)).slice(0, 3).join(' ¦ ').slice(0, 300), false)
  }
}

await jouer('BIBLIOTHÈQUE À DEUX COLONNES (bloc 7, TL)', async (j) => {
  /* ───────── (C) (P) (T) (D) — deux tailles × deux thèmes ───────── */
  for (const [w, h] of joue('C') ? TAILLES : []) {
    for (const theme of THEMES) {
      const tag = `${w}×${h} ${theme}`
      const s = await ouvrir({ base: BASE, w, h, query: '?seed=1', init: initTheme, initArg: theme })
      const { page } = s
      try {
        await section(j, `(C) ${tag}`, async () => {
          await ouvrirBiblio(page)
          const e = await etat(page)
          j.cas(`(C) ${tag} — deux colonnes : familles (tablist ~148 px) à gauche des cartes (listbox), dans le panneau`,
            'tablist + listbox côte à côte', { familles: e.familles, liste: e.liste, panneau: e.panneau },
            e.familles !== null && e.liste !== null && e.familles.w > 0 && e.liste.w > 0 && Math.abs(e.familles.w - 148) <= 2 &&
              e.familles.r <= e.liste.x + 0.5 && e.familles.x >= e.panneau.x && e.liste.r <= e.panneau.r && e.onglets.length >= 4 && e.cartes.length >= 1)
          j.cas(`(C) ${tag} — panneau ~440 px, tenu dans la fenêtre (marge ${MARGE}), page immobile`, '440 ± 4, dans la fenêtre',
            e.panneau, e.panneau !== null && Math.abs(e.panneau.w - 440) <= 4 && dansFenetre(e.panneau, w, h) && e.page === 0)
          j.cas(`(C) ${tag} — une seule famille ouverte, et c'est celle de la brosse active (Encrage, Stylo)`, 'Encrage seule, Stylo active',
            { ouverts: e.onglets.filter((o) => o.choisi).map((o) => o.nom), active: e.cartes.filter((c) => c.choisie).map((c) => c.nom) },
            e.onglets.filter((o) => o.choisi && o.actif).length === 1 && e.onglets.find((o) => o.choisi)?.rayon === 'encrage' &&
              e.cartes.filter((c) => c.choisie && c.actif).map((c) => c.nom).join() === 'Stylo')
          if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/biblio-${w}x${h}-${theme}.png` })
          if (tag === '1320×840 sombre') {
            await page.evaluate(() => { document.getElementById('brosses').style.left = `${innerWidth - 100}px` })
            const cp = await etat(page)
            j.cas(`(C) contre-preuve — le panneau poussé au bord droit sort de la fenêtre`, 'doit sortir', cp.panneau,
              cp.panneau !== null && dansFenetre(cp.panneau, w, h), { contrePreuve: true })
            await page.evaluate(() => { document.getElementById('brosses').style.left = '' })
            await fermerBiblio(page)
            await ouvrirBiblio(page)
          }
        })

        await section(j, `(P) ${tag}`, async () => {
          const parts = await partition(page)
          const b = await biblio(page)
          const v = verifPartition(parts, b)
          j.cas(`(P) ${tag} — chaque brosse dans exactement un rayon (Récentes à part)`, `${b.filter((x) => !x.cachee).length} brosses, 0 manquante, 0 double`,
            { rayons: Object.fromEntries(Object.entries(parts).map(([r, l]) => [r, l.length])), ...v }, v.ok)
          const toutes = Object.values(parts).flat()
          const nomsFaux = toutes.filter((c) => c.nom === '' || / \([a-z]\)$/.test(c.nom) || c.titre.replace(/ \([a-z]\)$/, '') !== c.nom || !c.nomLisible)
          j.cas(`(P) ${tag} — chaque carte MONTRE son nom, sans lettre de raccourci (raccourci en infobulle), lisible en entier`,
            '0 nom absent, tronqué ou faux', { cartes: toutes.length, fautifs: nomsFaux.map((c) => `${c.titre}→${c.nom}`) }, toutes.length > 0 && nomsFaux.length === 0)
          if (tag === '1320×840 sombre') {
            // Sabotage : une carte d'Encrage CLONÉE, montrée dans Croquis.
            await page.click('#bib-rayon-croquis')
            await page.evaluate(() => {
              const src = document.querySelector('#brosses .grille button[title="Stylo (p)"]')
              const c = src.cloneNode(true)
              c.hidden = false
              c.dataset.banc = 'clone'
              document.querySelector('#brosses .grille').prepend(c)
            })
            const sab = {}
            for (const r of Object.keys(parts)) {
              if (r !== 'croquis') sab[r] = parts[r]
            }
            sab.croquis = (await etat(page)).cartes
            j.cas('(P) contre-preuve — une carte clonée dans un second rayon', 'doit tomber', verifPartition(sab, b), verifPartition(sab, b).ok, { contrePreuve: true })
            await page.evaluate(() => document.querySelector('[data-banc="clone"]')?.remove())
          }
        })

        await section(j, `(T) ${tag}`, async () => {
          // Chaque rayon visité, puis le temps d'une peinture : toutes les toiles.
          await page.waitForTimeout(150)
          await frame(page, 3)
          const l = await encres(page)
          j.cas(`(T) ${tag} — chaque carte porte un trait RENDU (toile encrée, non uniforme)`, `${l.length} toiles encrées`,
            { toiles: l.length, vides: l.filter((x) => !(x.encre > 40 && x.encre < x.total * 0.9)).map((x) => x.titre) }, l.length >= 16 && verifEncres(l))
          const inactives = l.filter((x) => !x.actif && x.clarte >= 0)
          const active = l.find((x) => x.actif)
          const moy = inactives.reduce((a, x) => a + x.clarte, 0) / Math.max(1, inactives.length)
          const bon = theme === 'sombre' ? moy > 200 : moy < 80
          j.cas(`(T) ${tag} — l'encre lit le thème (${theme === 'sombre' ? 'claire' : 'sombre'}), la carte active reste claire sur son bleu`,
            theme === 'sombre' ? 'inactives > 200, active > 200' : 'inactives < 80, active > 200',
            { inactives: Math.round(moy), active: active ? Math.round(active.clarte) : null }, bon && active !== undefined && active.clarte > 200)
          if (tag === '1320×840 sombre') {
            await page.evaluate(() => {
              const t = document.querySelector('#brosses .grille button[title="Fusain"] canvas')
              t.getContext('2d').clearRect(0, 0, t.width, t.height)
            })
            const l2 = await encres(page)
            j.cas('(T) contre-preuve — une toile vidée', 'doit tomber', l2.find((x) => x.titre === 'Fusain'), verifEncres(l2), { contrePreuve: true })
          }
        })

        await section(j, `(D) ${tag}`, async () => {
          const n = await page.evaluate(() => {
            let k = 0
            for (let i = 0; i < 12; i++) if (window.__encre.tools.dupliquerBrosse() != null) k++
            return k
          })
          await page.click('#bib-rayon-perso')
          await page.waitForTimeout(80)
          const d = await page.evaluate(() => {
            const lb = document.querySelector('#brosses [role="listbox"]')
            const tl = document.querySelector('#brosses [role="tablist"]')
            const ent = document.querySelector('#brosses .entete')
            const avant = { sh: lb.scrollHeight, ch: lb.clientHeight, oy: getComputedStyle(lb).overflowY }
            lb.scrollTop = lb.scrollHeight
            const cs = [...lb.querySelectorAll('[role="option"]')].filter((c) => !c.hidden)
            const der = cs[cs.length - 1].getBoundingClientRect()
            const l = lb.getBoundingClientRect()
            const r = (e) => e.getBoundingClientRect()
            return {
              ...avant, cartes: cs.length, derniereEntiere: der.top >= l.top - 0.5 && der.bottom <= l.bottom + 0.5,
              entete: r(ent).height > 0 && r(ent).top >= 0, familles: r(tl).height > 0 && r(tl).top >= r(ent).bottom - 1,
              panneau: r(document.getElementById('brosses')).bottom, page: document.scrollingElement.scrollTop,
            }
          })
          j.cas(`(D) ${tag} — prémisse : 12 brosses perso, la liste DÉBORDE`, '12 copies, scrollHeight > clientHeight',
            { copies: n, ...d }, n === 12 && d.cartes >= 12 && d.sh > d.ch)
          j.cas(`(D) ${tag} — la liste défile SEULE : dernière carte entière en bas, en-tête et familles à l'écran, page immobile`,
            'entière, en-tête et familles visibles, panneau dans la fenêtre', d,
            d.derniereEntiere && d.entete && d.familles && d.panneau <= h - MARGE + 0.5 && d.page === 0 && (d.oy === 'auto' || d.oy === 'scroll'))
          if (CAPTURES !== null && theme === 'sombre') await page.screenshot({ path: `${CAPTURES}/biblio-${w}x${h}-mes-brosses.png` })
        })
      } finally {
        await s.fermer()
      }
    }
  }

  /* ───────── (S) (R) (M) (K) (A) (G) (U) — 1320×840, sombre ───────── */
  const W = 1320
  const H = 840
  if (joue('S')) {
  const s = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
  const { page, cdp } = s
  try {
    await section(j, '(S)', async () => {
      await ouvrirBiblio(page)
      await page.click('#bib-rayon-croquis', { timeout: 3000 })
      await page.click(titreCarte('Fusain'))
      await page.waitForTimeout(120)
      const e = await etat(page)
      const ok = (x) => x.outil === 'fusain' && x.ouvert && x.cartes.some((c) => c.titre === 'Fusain' && c.choisie && c.actif)
      j.cas('(S) taper une carte CHOISIT la brosse, le panneau reste OUVERT, la carte passe active', 'outil fusain, panneau ouvert, aria-selected',
        { outil: e.outil, ouvert: e.ouvert, active: e.cartes.filter((c) => c.choisie).map((c) => c.titre) }, ok(e))
      // Contre-preuve RÉELLE : le panneau fermé par Échap, l'état RELU — le
      // prédicat doit tomber (il lit bien l'ouverture, pas seulement l'outil).
      await page.keyboard.press('Escape')
      await page.waitForTimeout(120)
      const ferme = await etat(page)
      j.cas('(S) contre-preuve — le panneau réellement fermé (Échap), relu', 'doit tomber', { outil: ferme.outil, ouvert: ferme.ouvert }, ok(ferme), { contrePreuve: true })
      await ouvrirBiblio(page)
      await page.click(titreCarte('Fusain'))
      await page.waitForTimeout(200)
      const studio = await page.evaluate(() => document.getElementById('studio')?.classList.contains('ouvert') ?? false)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      const apres = await page.evaluate(() => document.getElementById('studio')?.classList.contains('ouvert') ?? false)
      j.cas('(S) un tap sur la carte ACTIVE ouvre le Studio ; Échap le referme', 'Studio ouvert puis fermé', { studio, apres }, studio && !apres)
    })

    await section(j, '(R)', async () => {
      await ouvrirBiblio(page)
      await page.click('#bib-rayon-encrage')
      await page.click(titreCarte("Plume d'encrage"))
      await page.click('#bib-rayon-marqueurs')
      await page.click(titreCarte('Marqueur'))
      await page.waitForTimeout(100)
      await fermerBiblio(page)
      await ouvrirBiblio(page)
      const vu = await visible(page, '#bib-rayon-recentes')
      await page.click('#bib-rayon-recentes')
      await page.waitForTimeout(60)
      const e = await etat(page)
      const ordre = e.cartes.map((c) => c.titre)
      j.cas('(R) les Récentes suivent les choix — en tête, la plus récente d’abord (à la réouverture)', 'Marqueur, Plume d’encrage, Fusain',
        { onglet: vu, ordre }, vu && ordre[0] === 'Marqueur' && ordre[1] === "Plume d'encrage" && ordre[2] === 'Fusain' && e.cartes[0].choisie)
    })

    await section(j, '(K) brosse d’usine', async () => {
      await page.click('#bib-rayon-marqueurs')
      await page.waitForTimeout(60)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await page.waitForTimeout(400)
      const outil = await page.evaluate(() => window.__encre.tools.tool)
      await ouvrirBiblio(page)
      const e = await etat(page)
      j.cas('(K) rechargé : la brosse active (Marqueur) et la famille ouverte (Marqueurs) reviennent', 'marqueur, Marqueurs',
        { outil, ouverte: e.onglets.find((o) => o.choisi)?.rayon }, outil === 'marqueur' && e.onglets.find((o) => o.choisi)?.rayon === 'marqueurs')
    })

    await section(j, '(M)', async () => {
      await page.click('#bib-rayon-encrage')
      await page.click(titreCarte('Stylo (p)'), { button: 'right' })
      const mU = await menu(page)
      j.cas('(M) clic droit sur une brosse d’usine : Dupliquer · Partager · Réinitialiser, ni Renommer ni Supprimer', 'trois rangées',
        mU, mU !== null && mU.rangees.map((r) => r.t).join('|') === 'Dupliquer|Partager|Réinitialiser')
      const outilAvant = await page.evaluate(() => window.__encre.tools.tool)
      await rangeeMenu(page, 'Dupliquer')
      const e = await etat(page)
      const copie = (await biblio(page)).find((x) => x.nom === 'Stylo 2')
      j.cas('(M) Dupliquer : « Stylo 2 » naît dans Mes brosses, ouverte, active — le Stylo ne change pas', 'Mes brosses, Stylo 2 active',
        { avant: outilAvant, outil: e.outil, ouverte: e.onglets.find((o) => o.choisi)?.rayon, cartes: e.cartes.map((c) => c.nom + (c.choisie ? '*' : '')) },
        copie !== undefined && e.outil === copie.id && e.onglets.find((o) => o.choisi)?.rayon === 'perso' && e.cartes.some((c) => c.nom === 'Stylo 2' && c.choisie))
      await appuiLong(page, cdp, titreCarte('Stylo 2'))
      const mP = await menu(page)
      const outilApresAppui = await page.evaluate(() => window.__encre.tools.tool)
      const studio = await page.evaluate(() => document.getElementById('studio')?.classList.contains('ouvert') ?? false)
      j.cas('(M) APPUI LONG réel (700 ms) sur la carte ACTIVE perso : le menu, pas le Studio — Renommer · … · Supprimer en rouge', 'menu à 5 rangées, Supprimer danger',
        { menu: mP, studio }, mP !== null && !studio && outilApresAppui === copie?.id &&
          mP.rangees.map((r) => r.t).join('|') === 'Renommer|Dupliquer|Partager|Réinitialiser|Supprimer' && mP.rangees[4].danger)
      await rangeeMenu(page, 'Renommer')
      const champ = (await menu(page))?.champ ?? false
      await page.keyboard.press('Meta+a')
      await page.keyboard.type('Ma plume')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(150)
      const b2 = await biblio(page)
      const e2 = await etat(page)
      j.cas('(M) Renommer EN PLACE (champ du menu, Entrée) : la bibliothèque et la carte disent « Ma plume »', 'Ma plume',
        { champ, noms: b2.filter((x) => !x.usine).map((x) => x.nom), carte: e2.cartes.map((c) => c.nom), menu: await menu(page) },
        champ && b2.some((x) => x.id === copie?.id && x.nom === 'Ma plume') && e2.cartes.some((c) => c.nom === 'Ma plume') && (await menu(page)) === null)
      // Supprimer en DEUX TEMPS, sur une seconde copie.
      await page.click(titreCarte('Ma plume'), { button: 'right' })
      await rangeeMenu(page, 'Dupliquer')
      await page.click(titreCarte('Ma plume 2'), { button: 'right' })
      await rangeeMenu(page, 'Supprimer')
      const arme = await menu(page)
      const encore = (await biblio(page)).some((x) => x.nom === 'Ma plume 2')
      await rangeeMenu(page, 'Confirmer')
      const apres = (await biblio(page)).some((x) => x.nom === 'Ma plume 2')
      j.cas('(M) Supprimer en deux temps : le premier tap ARME (rouge cerné), le second supprime', 'armé, puis disparue',
        { arme: arme?.rangees.find((r) => r.arme)?.t ?? null, encoreApres1: encore, apres2: apres }, arme !== null && arme.rangees.some((r) => r.arme) && encore && !apres)
      if (CAPTURES !== null) {
        await page.click(titreCarte('Ma plume'), { button: 'right' })
        await page.screenshot({ path: `${CAPTURES}/biblio-menu-perso.png` })
        await page.keyboard.press('Escape')
      }
      const ouvert = await visible(page, '#brosses')
      j.cas('(M) Échap ferme le MENU seul, la bibliothèque reste ouverte', 'menu fermé, panneau ouvert', { menu: await menu(page), ouvert }, (await menu(page)) === null && ouvert)
    })

    await section(j, '(K) brosse perso', async () => {
      await page.click(titreCarte('Ma plume'))
      const id = await page.evaluate(() => window.__encre.tools.tool)
      await page.evaluate(() => window.__encre.tools.brossesEcrites())
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await page.waitForFunction((x) => window.__encre.tools.tool === x, id, { timeout: 3000 }).catch(() => {})
      const outil = await page.evaluate(() => window.__encre.tools.tool)
      j.cas('(K) rechargé : la brosse active PERSO revient une fois la base lue', id, outil, typeof id === 'string' && id.startsWith('perso-') && outil === id)
    })

    await section(j, '(A)', async () => {
      await ouvrirBiblio(page)
      await page.click('#bib-rayon-encrage')
      await page.focus('#bib-rayon-encrage')
      await page.keyboard.press('ArrowDown')
      const a1 = await page.evaluate(() => ({ f: document.activeElement?.dataset.rayon, ouvert: document.querySelector('#brosses [role="tab"][aria-selected="true"]')?.dataset.rayon }))
      await page.keyboard.press('ArrowRight')
      const a2 = await page.evaluate(() => ({ role: document.activeElement?.getAttribute('role'), titre: document.activeElement?.title }))
      await page.keyboard.press('ArrowDown')
      const a3 = await page.evaluate(() => ({ role: document.activeElement?.getAttribute('role'), titre: document.activeElement?.title }))
      await page.keyboard.press('Enter')
      await page.waitForTimeout(120)
      const a4 = await page.evaluate(() => ({ outil: window.__encre.tools.tool, sel: document.activeElement?.getAttribute('aria-selected') }))
      await page.keyboard.press('ArrowLeft')
      const a5 = await page.evaluate(() => document.activeElement?.getAttribute('role'))
      await page.keyboard.press('Escape')
      await page.waitForTimeout(120)
      const ferme = !(await visible(page, '#brosses'))
      j.cas('(A) clavier : ↓ ouvre Croquis, → va aux cartes, ↓ la suivante, Entrée la choisit, ← revient aux familles, Échap ferme',
        'croquis · option · Crayon gras · crayonGras · tab · fermé', { a1, a2, a3, a4, a5, ferme },
        a1.f === 'croquis' && a1.ouvert === 'croquis' && a2.role === 'option' && a3.role === 'option' && a3.titre === 'Crayon gras' &&
          a4.outil === 'crayonGras' && a4.sel === 'true' && a5 === 'tab' && ferme)
    })

    await section(j, '(U)', async () => {
      await ouvrirBiblio(page)
      const u0 = await page.evaluate(() => ({ exp: document.getElementById('bib-reglages-btn')?.getAttribute('aria-expanded'), cache: document.getElementById('bib-reglages')?.hidden }))
      await page.click('#bib-reglages-btn')
      const u1 = await page.evaluate(() => {
        const r = [...document.querySelectorAll('#brosses .reglage')].find((x) => x.querySelector('label')?.textContent === 'Taille')
        const c = r?.querySelector('input[type="range"]')
        if (!c) return null
        const vis = c.getBoundingClientRect().height > 0
        const avant = window.__encre.tools.brushParams().size
        c.value = String(Number(c.max))
        c.dispatchEvent(new Event('input', { bubbles: true }))
        return { exp: document.getElementById('bib-reglages-btn').getAttribute('aria-expanded'), vis, avant, apres: window.__encre.tools.brushParams().size, max: Number(c.max) }
      })
      await page.click('#bib-reglages-btn')
      const u2 = await page.evaluate(() => document.getElementById('bib-reglages')?.hidden)
      j.cas('(U) les réglages rangés : repliés, dépliés au tap (le curseur Taille règle la brosse), repliés de nouveau', 'false/caché → true/visible/réglé → caché',
        { u0, u1, u2 }, u0.exp === 'false' && u0.cache === true && u1 !== null && u1.exp === 'true' && u1.vis && u1.apres === u1.max && u1.avant !== u1.max && u2 === true)
      await fermerBiblio(page)
    })

    await section(j, '(G)', async () => {
      // Un trait au Pinceau, puis la gomme en mode TRAIT qui le croise.
      await ouvrirBiblio(page)
      await page.click('#bib-rayon-peinture')
      await page.click(titreCarte('Pinceau (b)'))
      await fermerBiblio(page)
      const pts = []
      for (let i = 0; i <= 24; i++) pts.push([400 + i * 20, 420, 0.6])
      await geste(cdp, pts)
      await frame(page, 3)
      const n0 = await page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted).length)
      await page.click('#btn-gomme')
      await page.waitForTimeout(100)
      await page.click('#btn-gomme')
      await page.waitForTimeout(200)
      const g = await page.evaluate(() => {
        const p = document.getElementById('brosses')
        const b = document.getElementById('btn-gomme').getBoundingClientRect()
        const r = p.getBoundingClientRect()
        const px = parseFloat(getComputedStyle(p).getPropertyValue('--pointe-x'))
        return { ouvert: p.classList.contains('ouvert'), pointe: p.dataset.pointe, ecart: Math.abs(r.left + p.clientLeft + px + 8 - (b.left + b.width / 2)), outil: window.__encre.tools.tool }
      })
      const trait = page.locator('#brosses button[title^="Retire le trait entier"]')
      const traitVu = await trait.isVisible()
      await trait.click()
      const mode = await page.evaluate(() => window.__encre.tools.eraserMode)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(120)
      const coup = []
      for (let i = 0; i <= 12; i++) coup.push([600, 360 + i * 10, 0.6])
      await geste(cdp, coup)
      await frame(page, 3)
      const n1 = await page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted).length)
      const doigt = await page.evaluate(() => { const d = document.getElementById('btn-doigt'); return d === null ? null : { cache: d.hidden, inactif: d.disabled } })
      j.cas('(G) sous la gomme : la bibliothèque s’ouvre et POINTE la Gomme, la rangée Pixel/Trait marche, un coup « Trait » retire le trait ; le Doigt reste masqué',
        'pointe ±4 px, mode stroke, 1 trait de moins, doigt caché', { ...g, traitVu, mode, n0, n1, doigt },
        g.ouvert && g.outil === 'eraser' && g.pointe === 'haut' && g.ecart <= 4 && traitVu && mode === 'stroke' && n0 >= 1 && n1 === n0 - 1 && doigt?.cache === true && doigt.inactif === true)
    })
    j.note(`erreurs de page : ${s.erreurs.length}${s.erreurs.length ? ' — ' + s.erreurs.slice(0, 3).join(' | ') : ''}`)
    j.cas('hygiène — aucune erreur de page', 0, s.erreurs.length, s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
  }

  /* ───────── (N) les cas de la garde TL ───────── */
  if (joue('N')) await casGarde(j)
})

/** Compte les écritures d'une clef du stockage (posé AVANT l'app). */
function compterEcritures(cle) {
  window.__ecritures = 0
  const orig = Storage.prototype.setItem
  Storage.prototype.setItem = function (k, v) {
    if (k === cle) window.__ecritures++
    return orig.call(this, k, v)
  }
}

async function casGarde(j) {
  const s = await ouvrir({ base: BASE, w: 1320, h: 840, query: '?seed=1', init: compterEcritures, initArg: 'encre-brosse-active-v1' })
  const { page, cdp } = s
  const toastTexte = () => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
  const studio = () => page.evaluate(() => document.getElementById('studio')?.classList.contains('ouvert') ?? false)
  const outil = () => page.evaluate(() => window.__encre.tools.tool)
  try {
    await ouvrirBiblio(page)
    await page.click('#bib-rayon-encrage')

    await section(j, '(N1)', async () => {
      await appuiLong(page, cdp, titreCarte('Stylo bille'))
      const m = await menu(page)
      const r = { menu: m !== null, outil: await outil(), studio: await studio() }
      j.cas('(N1) appui long sur une carte INACTIVE : le menu, ni choix ni Studio', 'menu · pen · pas de Studio', r, r.menu && r.outil === 'pen' && !r.studio)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
    })

    await section(j, '(N2)', async () => {
      const b = await page.locator(titreCarte('Plume calligraphique')).boundingBox()
      const x = b.x + b.width / 2
      const y = b.y + 20
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 })
      for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + i * 3, y: y + i * 4, button: 'left', buttons: 1 })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + 18, y: y + 24, button: 'left', buttons: 0, clickCount: 1 })
      await page.waitForTimeout(150)
      const r = { outil: await outil(), menu: await menu(page), studio: await studio() }
      j.cas('(N2) glisser de plus de 8 px sur une carte puis relâcher (sur elle) : pas de choix', 'pen · pas de menu · pas de Studio', r, r.outil === 'pen' && r.menu === null && !r.studio)
    })

    await section(j, '(N3)', async () => {
      await page.click(titreCarte('Stylo bille'), { button: 'right' })
      const ouvertA = (await menu(page)) !== null
      await page.click(titreCarte("Plume d'encrage"))
      await page.waitForTimeout(150)
      const a = { menuAvant: ouvertA, menu: await menu(page), outil: await outil(), studio: await studio() }
      await page.click(titreCarte('Stylo bille'), { button: 'right' })
      const ouvertB = (await menu(page)) !== null
      await page.click(titreCarte('Stylo (p)'))
      await page.waitForTimeout(250)
      const b = { menuAvant: ouvertB, menu: await menu(page), outil: await outil(), studio: await studio() }
      if (b.studio) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(150)
        await ouvrirBiblio(page)
      }
      j.cas('(N3) menu ouvert, tap sur une AUTRE carte : le menu se ferme, ni choix (Plume) ni Studio (Stylo actif)', 'fermé · pen · pas de Studio, deux fois',
        { a, b }, a.menuAvant && a.menu === null && a.outil === 'pen' && !a.studio && b.menuAvant && b.menu === null && b.outil === 'pen' && !b.studio)
    })

    await section(j, '(N4)', async () => {
      await page.click('#bib-plus')
      await rangeeMenu(page, 'Dupliquer la brosse')
      const copie = (await biblio(page)).find((x) => !x.usine)
      await page.click(titreCarte('Stylo 2'), { button: 'right' })
      await rangeeMenu(page, 'Renommer')
      const champ = (await menu(page))?.champ ?? false
      await page.keyboard.press('Meta+a')
      await page.keyboard.type('Ne pas garder')
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
      const r = { copie: copie?.nom, champ, nom: (await biblio(page)).find((x) => x.id === copie?.id)?.nom, menu: await menu(page), ouvert: await visible(page, '#brosses') }
      j.cas('(N4) Échap dans le champ de renommage : le nom est INCHANGÉ, le menu seul se ferme', 'Stylo 2 · menu fermé · panneau ouvert', r,
        r.copie === 'Stylo 2' && r.champ && r.nom === 'Stylo 2' && r.menu === null && r.ouvert)
    })

    await section(j, '(N5)', async () => {
      await page.click(titreCarte('Stylo 2'), { button: 'right' })
      await rangeeMenu(page, 'Supprimer')
      const arme = (await menu(page))?.rangees.some((x) => x.arme) ?? false
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
      await page.click(titreCarte('Stylo 2'), { button: 'right' })
      const m = await menu(page)
      const sup = m?.rangees.find((x) => x.danger)
      const existe = (await biblio(page)).some((x) => x.nom === 'Stylo 2')
      j.cas('(N5) suppression armée, menu fermé puis rouvert : désarmée (« Supprimer », sans liseré), la brosse est là', 'armé → Supprimer non armé',
        { arme, sup, existe }, arme && sup?.t === 'Supprimer' && sup.arme === false && existe)
      await page.keyboard.press('Escape')
    })

    await section(j, '(N7)', async () => {
      // Un GESTE EN COURS sans pointeur : le trait vif de la façade (rythme
      // vivant) — le panneau et son menu « + » restent ouverts dessous.
      const avant = (await biblio(page)).filter((x) => !x.usine).length
      await page.click('#bib-plus')
      await page.evaluate(() => window.encre.appeler('session.rythme', { rythme: 'vivant', vitesse: 200 }))
      await page.evaluate(() => {
        window.__vif = window.encre.appeler('dessin.chemins', { cadre: { type: 'vue' }, chemins: [{ d: 'M 60 700 L 800 700', brosse: 'pen', taille: 4, couleur: '#336699' }] })
      })
      await frame(page, 12)
      await page.evaluate(() => [...document.querySelectorAll('#bib-menu button')].find((b) => b.textContent.trim() === 'Dupliquer la brosse')?.click())
      await page.waitForTimeout(100)
      const apres = (await biblio(page)).filter((x) => !x.usine).length
      const toast = await toastTexte()
      await page.evaluate(() => window.__vif)
      await page.evaluate(() => window.encre.appeler('session.rythme', { rythme: 'instant' }))
      j.cas('(N7) « Dupliquer » pendant un geste (trait vif) : refusé, et c’est dit', 'aucune copie de plus · « Terminez le geste »',
        { avant, apres, toast }, apres === avant && /Terminez le geste/.test(toast))
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
    })

    await section(j, '(N9) (N10)', async () => {
      // Toasts : courts, sans lettre de raccourci (supprimer une perso ACTIVE).
      await ouvrirBiblio(page)
      await page.click('#bib-rayon-perso')
      // La rendre ACTIVE sans ouvrir le Studio (un tap sur l'active l'ouvrirait).
      if ((await page.getAttribute(titreCarte('Stylo 2'), 'aria-selected')) !== 'true') await page.click(titreCarte('Stylo 2'))
      await page.waitForTimeout(100)
      await page.click(titreCarte('Stylo 2'), { button: 'right' })
      await rangeeMenu(page, 'Supprimer')
      await rangeeMenu(page, 'Confirmer')
      const t = await toastTexte()
      j.cas('(N9) toast de suppression court, sans lettre de raccourci', '« Brosse « Stylo 2 » supprimée — retour à « Stylo » »', t,
        /^Brosse « Stylo 2 » supprimée( — retour à « Stylo »)?$/.test(t) && !/\([a-z]\)/.test(t))
      // Écritures de la brosse active : gomme puis retour au même Stylo.
      await fermerBiblio(page)
      const n0 = await page.evaluate(() => window.__ecritures)
      await page.click('#btn-gomme')
      await page.waitForTimeout(80)
      await page.click('#btn-brosse')
      await page.waitForTimeout(80)
      const n1 = await page.evaluate(() => window.__ecritures)
      j.cas('(N10) Stylo → Gomme → Stylo : la brosse active n’est pas réécrite (même valeur)', '0 écriture', { n0, n1, outil: await outil() }, n1 === n0 && (await outil()) === 'pen')
    })

    await section(j, '(N11)', async () => {
      // Focus clavier après une action du menu : rendu à la carte concernée.
      await ouvrirBiblio(page)
      await page.click('#bib-rayon-croquis')
      await page.focus(titreCarte('Crayon sec'))
      await page.keyboard.press('ContextMenu')
      const m = await menu(page)
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('ArrowDown')
      const vise = await page.evaluate(() => document.activeElement?.textContent?.trim())
      await page.keyboard.press('Enter')
      await page.waitForTimeout(150)
      const f = await page.evaluate(() => ({ titre: document.activeElement?.title ?? null, role: document.activeElement?.getAttribute('role') }))
      j.cas('(N11) Réinitialiser au clavier (Menu, ↓↓, Entrée) : le focus revient à SA carte', 'focus sur « Crayon sec »',
        { menu: m !== null, vise, focus: f, outil: await outil() }, m !== null && vise === 'Réinitialiser' && f.titre === 'Crayon sec' && f.role === 'option')
    })

    await section(j, '(N12)', async () => {
      // Un appui sans relâché (perte de focus) ne tue pas l'appui long suivant.
      await page.click('#bib-rayon-encrage')
      await page.evaluate(() => {
        const b = document.querySelector('#brosses .grille button[title="Stylo bille"]')
        const r = b.getBoundingClientRect()
        b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 77, button: 0, buttons: 1, clientX: r.x + 20, clientY: r.y + 20 }))
        window.dispatchEvent(new Event('blur'))
      })
      await page.waitForTimeout(700)
      const fantome = await menu(page)
      if (fantome !== null) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(80)
      }
      await appuiLong(page, cdp, titreCarte("Plume d'encrage"))
      const m = await page.evaluate(() => document.getElementById('bib-menu')?.getAttribute('aria-label'))
      j.cas('(N12) appui sans relâché puis perte de focus : pas de menu fantôme, l’appui long suivant ouvre le menu de SA carte', 'menu « Plume d’encrage »',
        { fantome: fantome !== null, menu: m }, fantome === null && m === "Brosse « Plume d'encrage »")
      await page.keyboard.press('Escape')
    })

    await section(j, '(N6) (N8)', async () => {
      // La perso active persistée qui revient ne remonte pas les Récentes ; une
      // perso persistée SUPPRIMÉE : retour au Stylo, indicateur juste.
      await page.click('#bib-rayon-perso').catch(() => {})
      await page.click('#bib-plus')
      await rangeeMenu(page, 'Dupliquer la brosse')
      const id = await outil()
      await page.click('#bib-rayon-croquis')
      await page.click(titreCarte('Fusain'))
      await page.evaluate(() => window.__encre.tools.brossesEcrites())
      await page.evaluate((x) => localStorage.setItem('encre-brosse-active-v1', x), id)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await page.waitForFunction((x) => window.__encre.tools.tool === x, id, { timeout: 3000 }).catch(() => {})
      const r8 = { outil: await outil(), recentes: await page.evaluate(() => window.__encre.tools.brossesRecentes().slice(0, 2)) }
      j.cas('(N8) la perso active persistée revient SANS remonter en tête des Récentes', 'outil = la perso · Récentes[0] = fusain', { id, ...r8 },
        r8.outil === id && r8.recentes[0] === 'fusain')
      await page.evaluate(() => {
        localStorage.setItem('encre-brosse-active-v1', 'perso-disparue-0000')
        localStorage.setItem('encre-brosses-famille-v1', 'perso')
      })
      await page.evaluate((x) => window.__encre.tools.supprimerBrosse(x), id)
      await page.evaluate(() => window.__encre.tools.brossesEcrites())
      await page.evaluate(() => {
        localStorage.setItem('encre-brosse-active-v1', 'perso-disparue-0000')
        localStorage.setItem('encre-brosses-famille-v1', 'perso')
      })
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await page.waitForTimeout(500)
      await ouvrirBiblio(page)
      const e = await etat(page)
      const r6 = { outil: e.outil, onglet: e.onglets.find((o) => o.choisi)?.rayon, active: e.cartes.filter((c) => c.choisie).map((c) => c.titre), perso: e.onglets.some((o) => o.rayon === 'perso') }
      j.cas('(N6) brosse perso persistée mais supprimée : retour au Stylo, Encrage ouvert, Stylo active, pas d’onglet Mes brosses', 'pen · encrage · Stylo (p)',
        r6, r6.outil === 'pen' && r6.onglet === 'encrage' && r6.active.join() === 'Stylo (p)' && !r6.perso)
    })
    j.cas('(N) hygiène — aucune erreur de page', 0, s.erreurs, s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}
