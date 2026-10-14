/**
 * BANC DU POPOVER ALLÉGÉ ET DU BOUTON CARRÉ (bloc 7, TL2) — la bibliothèque de
 * brosses ne fait plus que CHOISIR ; ce qu'elle réglait a déménagé, et le
 * bouton carré de la barre latérale est la PIPETTE, comme chez Procreate
 * (`docs/ui-procreate/1-brosses-studio-gomme.md` § A « On retire du panneau »,
 * § B « Bouton carré »).
 *
 * Par les vrais contrôles, Chrome headless, `?seed=0` :
 *  (V) VIDÉ — dans le popover de la brosse (et sous la gomme) : aucun curseur,
 *      ni Réglages, Mémoire, Gérer, Exporter, Importer, ni pipette, ni
 *      pression, ni pied « nom de l'outil » ;
 *  (H) HAUTEUR — à 1320×840 et 1470×800, sous une brosse et sous la gomme : le
 *      panneau tient dans la fenêtre, en-tête et colonnes entiers, la liste
 *      défile seule ;
 *  (S) STUDIO — un tap sur la carte ACTIVE l'ouvre (le carré ne s'allume pas) ;
 *      sous la gomme, la rangée « Studio de la gomme » l'ouvre sur sa section ;
 *  (T) TAILLE / OPACITÉ — la barre latérale et Studio › Propriétés RÈGLENT
 *      l'outil ; (L) LISSAGE — Studio › Stabilisation ; (P) PRESSION — Studio ›
 *      Stylet ; (R) RÉINITIALISER — le menu du bloc d'essai du Studio ;
 *  (M) MÉMOIRE — Studio › Propriétés : enregistrer, rappeler (la taille
 *      revient), après rechargement aussi, puis oublier ;
 *  (E) PARTAGER — le menu de la carte exporte la brosse (un fichier
 *      `.encrebrosse`), le « + » exporte la famille et toutes les perso (un
 *      fichier `.encrebrosses`), grisés quand il n'y a rien ; « Importer »
 *      rapporte la brosse exportée ;
 *  (C) CARRÉ = PIPETTE — un tap l'arme et l'ALLUME, une prise sur la toile pose
 *      la couleur du trait visé et le désarme ; Échap, un nouveau tap sur le
 *      carré et le menu rapide (« Pipette ») désarment aussi, et l'éteignent.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : un curseur injecté dans le
 * popover (V) ; le panneau poussé hors de la fenêtre (H) ; un tap sur une carte
 * INACTIVE n'ouvre pas le Studio (S) ; la taille déplacée après le rappel (M) ;
 * « Partager mes brosses » grisé ne produit aucun fichier (E) ; une prise sur
 * le papier ne rend pas la couleur du trait (C).
 *
 * ROUGE SUR LA BASE (b0a1970) : réglages repliés, pied et pipette dans le
 * popover, carré = Studio, pas de mémoire au Studio, pas d'export groupé au « + ».
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4286/ npm run banc:popover-allege
 *   ENCRE_CAPTURES=dossier …   les captures (popover brosse et gomme, Studio)
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { frame, geste, jouer, ouvrir, refuserPortProtege } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-popover-allege')
if (new URL(BASE).port === '7331') throw new Error('banc-popover-allege : port protégé')
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })
const MARGE = 8

const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, sel)
async function ouvrirBiblio(page, bouton = '#btn-brosse') {
  for (let i = 0; i < 3 && !(await visible(page, '#brosses')); i++) {
    await page.click(bouton)
    await page.waitForTimeout(150)
  }
  if (!(await visible(page, '#brosses'))) throw new Error('la bibliothèque ne s’ouvre pas')
  await frame(page, 2)
}
async function fermerBiblio(page) {
  if (await visible(page, '#brosses')) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(120)
  }
}
const studioOuvert = (page) => page.evaluate(() => document.getElementById('studio')?.classList.contains('ouvert') ?? false)
async function ouvrirStudio(page) {
  if (await studioOuvert(page)) return true
  await ouvrirBiblio(page)
  await page.click('#brosses .grille button.actif')
  await page.waitForTimeout(200)
  return studioOuvert(page)
}
async function terminerStudio(page) {
  if (await studioOuvert(page)) {
    await page.click('#studio-fermer')
    await page.waitForTimeout(150)
  }
}
async function sectionStudio(page, id) {
  await page.click(`#studio-sections [data-section="${id}"]`)
  await page.waitForTimeout(80)
}
/** Pose un curseur (range) par `input` puis `change` — le geste d'une main. */
const poser = (page, sel, v) =>
  page.evaluate(({ sel, v }) => {
    const c = document.querySelector(sel)
    if (!(c instanceof HTMLInputElement)) return false
    c.value = String(v)
    c.dispatchEvent(new Event('input', { bubbles: true }))
    c.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, { sel, v })
/** Le curseur d'une section du Studio, par le libellé de sa rangée. */
const curseurStudio = (page, section, libelle) =>
  page.evaluate(({ section, libelle }) => {
    const r = [...document.querySelectorAll(`#studio-section-${section} .reglage`)].find((x) => x.querySelector('label')?.textContent === libelle)
    const c = r?.querySelector('input[type="range"]')
    if (!c) return null
    c.setAttribute('data-banc-curseur', `${section}-${libelle}`)
    return `[data-banc-curseur="${section}-${libelle}"]`
  }, { section, libelle })
/** Une valeur SUR LA GRILLE d'un curseur (`min + k·step`, bornée) — un range
 * arrondit toute autre valeur, et le cas mesurerait son arrondi. */
const grille = (page, sel, k) =>
  page.evaluate(({ sel, k }) => {
    const c = document.querySelector(sel)
    const min = Number(c.min)
    const step = Number(c.step) || 1
    return Math.min(Number(c.max), +(min + k * step).toFixed(4))
  }, { sel, k })
const facettes = (page) =>
  page.evaluate(() => {
    const f = window.__encre.tools.facets()
    return { outil: window.__encre.tools.tool, taille: f.size.value, opacite: f.opacity.value, lissage: f.streamline.value, pression: f.pressure.value }
  })
const memoires = (page) =>
  page.evaluate(() => {
    const bs = [...document.querySelectorAll('#studio [data-memoire]')]
    // « Allumé » se lit AU RENDU : le fond calculé diffère de celui d'un emplacement éteint.
    const fonds = bs.map((b) => getComputedStyle(b).backgroundColor)
    return bs.map((b, i) => ({
      t: b.textContent,
      actif: b.classList.contains('actif') && fonds.some((f, k) => k !== i && !bs[k].classList.contains('actif') && f !== fonds[i]),
      off: b.disabled,
      vu: b.getClientRects().length > 0,
    }))
  })
const menu = (page) =>
  page.evaluate(() => {
    const m = document.getElementById('bib-menu')
    if (!m || m.hidden) return null
    return [...m.querySelectorAll('button')].map((b) => ({ t: b.textContent.trim(), off: b.disabled, titre: b.title }))
  })
async function menuPlus(page) {
  await ouvrirBiblio(page)
  if ((await menu(page)) === null) {
    await page.click('#bib-plus')
    await page.waitForTimeout(120)
  }
  return menu(page)
}
async function fermerMenu(page) {
  if ((await menu(page)) !== null) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(100)
  }
}
async function rangee(page, debut) {
  await page.locator('#bib-menu button').filter({ hasText: debut }).first().click({ timeout: 3000 })
  await page.waitForTimeout(150)
}
/** Le fichier d'un clic : le téléchargement capturé (ou `null`). */
async function telecharge(page, clic) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 4000 }).catch(() => null), clic()])
  if (dl === null) return null
  const octets = readFileSync(await dl.path())
  let magie = ''
  let manifeste = ''
  try {
    const f = gunzipSync(octets)
    magie = f.subarray(0, 8).toString('latin1')
    manifeste = f.subarray(12, 12 + f.readUInt32LE(8)).toString('utf8')
  } catch {}
  return { nom: dl.suggestedFilename(), n: octets.length, magie, manifeste, octets }
}
const persos = (page) => page.evaluate(() => window.__encre.tools.bibliotheque().filter((x) => !x.usine).map((x) => x.nom))

/** Ce que montre le popover, lu AU RENDU (éléments visibles seulement). */
const inventaire = (page) =>
  page.evaluate(() => {
    const p = document.getElementById('brosses')
    const vu = (e) => e.getClientRects().length > 0
    const textes = [...p.querySelectorAll('label, button, .ui-libelle, .nom-outil')].filter(vu).map((e) => e.textContent.trim())
    const interdits = textes.filter((t) => /^(Taille|Opacité|Lissage|Mémoire|Réglages|Gérer|Exporter|Importer|Brosse|Réinitialiser|Un fichier de brosses…)$/.test(t) || /pipette|pression|[✑⊙]/i.test(t))
    return {
      curseurs: [...p.querySelectorAll('input[type="range"]')].filter(vu).length,
      interdits,
      pipette: document.getElementById('btn-pipette') !== null,
      reglages: document.getElementById('bib-reglages') !== null || document.getElementById('bib-reglages-btn') !== null,
      pied: p.querySelector('.pied, .nom-outil') !== null,
    }
  })
const vide = (i) => i.curseurs === 0 && i.interdits.length === 0 && !i.pipette && !i.reglages && !i.pied

/** Boîtes du popover, lues au rendu. */
const boites = (page) =>
  page.evaluate(() => {
    const b = (e) => {
      if (!e) return null
      const r = e.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }
    }
    const lb = document.querySelector('#brosses [role="listbox"]')
    return {
      panneau: b(document.getElementById('brosses')),
      entete: b(document.querySelector('#brosses .entete')),
      colonnes: b(document.querySelector('#brosses .bib-colonnes')),
      liste: b(lb),
      defile: lb ? getComputedStyle(lb).overflowY : null,
      porte: b(document.getElementById('bib-studio-gomme')),
      corps: b(document.querySelector('#brosses > .panneau-corps')),
      page: document.scrollingElement.scrollTop,
    }
  })
const dedans = (x, w, h) => x !== null && x.x >= MARGE - 0.5 && x.y >= 0 && x.r <= w - MARGE + 0.5 && x.b <= h - MARGE + 0.5

/** Section qui jette = un KO nommé (la base n'a pas les contrôles), pas la fin du banc. */
async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

await jouer('POPOVER ALLÉGÉ ET BOUTON CARRÉ = PIPETTE (bloc 7, TL2)', async (j) => {
  /* ───────── (V) (H) — deux tailles, brosse puis gomme ───────── */
  for (const [w, h] of [[1320, 840], [1470, 800]]) {
    const s = await ouvrir({ base: BASE, w, h, query: '?seed=0' })
    const { page } = s
    const tag = `${w}×${h}`
    try {
      await section(j, `(V)(H) ${tag} brosse`, async () => {
        await ouvrirBiblio(page)
        const i = await inventaire(page)
        j.cas(`(V) ${tag} — popover de la BROSSE : ni curseur, ni Réglages/Mémoire/Gérer/Exporter/Importer, ni pipette, ni pression, ni pied`,
          '0 curseur · 0 libellé interdit · pas de #btn-pipette, #bib-reglages, pied', i, vide(i))
        const b = await boites(page)
        j.cas(`(H) ${tag} — la bibliothèque tient dans la fenêtre : en-tête et colonnes entiers, la liste défile seule, page immobile`,
          `dans ${w}×${h} (marge ${MARGE})`, b,
          dedans(b.panneau, w, h) && b.entete !== null && b.entete.h > 0 && b.entete.y >= b.panneau.y && b.colonnes !== null && b.colonnes.b <= b.panneau.b + 0.5 &&
            b.colonnes.h >= 300 && (b.defile === 'auto' || b.defile === 'scroll') && b.page === 0)
        if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/popover-brosse-${w}x${h}.png` })
        if (w === 1320) {
          await page.evaluate(() => {
            const c = document.createElement('input')
            c.type = 'range'
            c.dataset.banc = 'intrus'
            document.querySelector('#brosses .panneau-corps')?.appendChild(c)
          })
          const cp = await inventaire(page)
          j.cas('(V) contre-preuve — un curseur injecté dans le popover', 'doit tomber', cp, vide(cp), { contrePreuve: true })
          await page.evaluate(() => document.querySelector('[data-banc="intrus"]')?.remove())
          await page.evaluate(() => { document.getElementById('brosses').style.top = `${innerHeight - 120}px` })
          const cb = await boites(page)
          j.cas('(H) contre-preuve — le panneau poussé vers le bas sort de la fenêtre', 'doit tomber', cb.panneau, dedans(cb.panneau, w, h), { contrePreuve: true })
          await page.evaluate(() => { document.getElementById('brosses').style.top = '' })
        }
        await fermerBiblio(page)
      })
      await section(j, `(V)(H) ${tag} gomme`, async () => {
        await page.click('#btn-gomme')
        await page.waitForTimeout(120)
        await ouvrirBiblio(page, '#btn-gomme')
        const i = await inventaire(page)
        const rangees = await page.evaluate(() => [...document.querySelectorAll('#brosses .reglage label')].filter((e) => e.getClientRects().length > 0).map((e) => e.textContent))
        /**
         * TG (le panneau de la gomme) : les trois rangées sont parties — le mode
         * au BANDEAU (segmenté « Pixel | Trait entier »), portée et échelle au
         * Studio — et la porte du Studio est le résumé du bandeau (même id).
         * Le chemin d'avant reste joué sur un arbre sans bandeau.
         */
        const bandeau = await page.evaluate(() => {
          const bd = document.getElementById('bib-gomme-bandeau')
          if (bd === null) return null
          const vu = (e) => e.getClientRects().length > 0
          return {
            segments: [...bd.querySelectorAll('.segmente button')].filter(vu).map((e) => e.textContent.trim()),
            porteDedans: bd.contains(document.getElementById('bib-studio-gomme')),
          }
        })
        if (bandeau === null) {
          j.cas(`(V) ${tag} — sous la GOMME : ses rangées (Gomme, Portée, Échelle) et la porte du Studio, rien d'autre`,
            'Gomme · Portée · Échelle · 0 interdit', { ...i, rangees }, vide(i) && rangees.join('|') === 'Gomme|Portée|Échelle')
        } else {
          j.cas(`(V) ${tag} — sous la GOMME (TG) : aucune rangée, le bandeau « Pixel | Trait entier » et sa porte du Studio, rien d'autre`,
            '0 rangée · Pixel · Trait entier · porte au bandeau · 0 interdit', { ...i, rangees, bandeau },
            vide(i) && rangees.length === 0 && bandeau.segments.join('|') === 'Pixel|Trait entier' && bandeau.porteDedans)
        }
        const b = await boites(page)
        // TG : la porte vit dans le bandeau, plus dans le corps (vide) — elle se voit en entier DANS LE PANNEAU.
        const cadre = bandeau === null ? b.corps : b.panneau
        j.cas(`(H) ${tag} — sous la gomme aussi, le panneau tient dans la fenêtre et la porte du Studio se voit en entier`,
          `dans ${w}×${h}, porte entière`, b,
          dedans(b.panneau, w, h) && b.porte !== null && b.porte.h > 0 && cadre !== null && b.porte.b <= cadre.b + 0.5 && b.porte.y >= cadre.y - 0.5 &&
            b.porte.x >= cadre.x - 0.5 && b.porte.r <= cadre.r + 0.5 && b.page === 0)
        if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/popover-gomme-${w}x${h}.png` })
        await fermerBiblio(page)
      })
    } finally {
      await s.fermer()
    }
  }

  /* ───────── (S) (T) (L) (P) (R) (M) (E) (C) — 1320×840 ───────── */
  const s = await ouvrir({ base: BASE, w: 1320, h: 840, query: '?seed=0' })
  const { page, cdp } = s
  try {
    await section(j, '(S)', async () => {
      const ouvert = await ouvrirStudio(page)
      const carre = await page.evaluate(() => document.getElementById('btn-modify')?.classList.contains('actif') ?? null)
      j.cas('(S) un tap sur la carte ACTIVE ouvre le Studio de la brosse — et le carré ne s’allume pas (il n’est plus sa porte)', 'Studio ouvert · carré éteint',
        { ouvert, carre }, ouvert && carre === false)
      if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/studio.png` })
      await terminerStudio(page)
      await ouvrirBiblio(page)
      await page.click('#brosses .grille button[title="Stylo bille"]')
      await page.waitForTimeout(200)
      const cp = await studioOuvert(page)
      j.cas('(S) contre-preuve — un tap sur une carte INACTIVE (Stylo bille) : la choisit, n’ouvre pas le Studio', 'doit tomber', { studio: cp }, cp, { contrePreuve: true })
      await page.click('#brosses .grille button[title="Stylo (p)"]')
      await page.waitForTimeout(120)
      await fermerBiblio(page)
      await page.click('#btn-gomme')
      await page.waitForTimeout(120)
      await ouvrirBiblio(page, '#btn-gomme')
      await page.click('#bib-studio-gomme', { timeout: 3000 })
      await page.waitForTimeout(200)
      const g = await page.evaluate(() => ({
        ouvert: document.getElementById('studio')?.classList.contains('ouvert') ?? false,
        gomme: document.querySelector('#studio-sections [data-section="gomme"]')?.style.display !== 'none',
        outil: window.__encre.tools.tool,
        biblio: document.getElementById('brosses')?.classList.contains('ouvert') ?? null,
      }))
      j.cas('(S) sous la gomme, « Studio de la gomme » ouvre le Studio (section Gomme présente), la bibliothèque se ferme', 'ouvert · gomme · eraser',
        g, g.ouvert && g.gomme && g.outil === 'eraser' && g.biblio === false)
      await terminerStudio(page)
      await page.keyboard.press('p')
      await page.waitForTimeout(100)
    })

    await section(j, '(T)', async () => {
      const max = await page.evaluate(() => Number(document.getElementById('curseur-taille').max))
      await poser(page, '#curseur-taille', max)
      const a = await facettes(page)
      await poser(page, '#curseur-opacite', 0.55)
      const b = await facettes(page)
      j.cas('(T) la barre latérale RÈGLE la brosse : taille au maximum, opacité 55 %', `taille ${max} · opacité 0.55`, { a: a.taille, b: b.opacite, outil: b.outil },
        a.outil === 'pen' && a.taille === max && b.opacite === 0.55)
      await ouvrirStudio(page)
      await sectionStudio(page, 'proprietes')
      const sel = await curseurStudio(page, 'proprietes', 'Taille')
      const v = await grille(page, sel, 3)
      await poser(page, sel, v)
      const selO = await curseurStudio(page, 'proprietes', 'Opacité')
      await poser(page, selO, 0.8)
      const c = await facettes(page)
      j.cas(`(T) Studio › Propriétés RÈGLE la brosse : taille ${v}, opacité 80 %`, `taille ${v} · opacité 0.8`, c, c.taille === v && c.taille !== a.taille && c.opacite === 0.8)
    })

    await section(j, '(L)', async () => {
      await sectionStudio(page, 'stabilisation')
      const sel = await curseurStudio(page, 'stabilisation', 'Lissage')
      await poser(page, sel, 0.5)
      const f = await facettes(page)
      j.cas('(L) Studio › Stabilisation › Lissage RÈGLE le StreamLine de la brosse', 'lissage 0.5', f.lissage, f.lissage === 0.5)
    })

    await section(j, '(P)', async () => {
      await sectionStudio(page, 'stylet')
      const avant = (await facettes(page)).pression
      await page.click('#studio-section-stylet .interrupteur')
      await page.waitForTimeout(80)
      const apres = (await facettes(page)).pression
      const coche = await page.evaluate(() => document.querySelector('#studio-section-stylet .interrupteur')?.getAttribute('aria-checked'))
      await page.click('#studio-section-stylet .interrupteur')
      await page.waitForTimeout(80)
      const retour = (await facettes(page)).pression
      j.cas('(P) Studio › Stylet › « Pression → épaisseur » bascule la pression de la brosse, aller et retour', `${'avant'} → inverse → avant`,
        { avant, apres, coche, retour }, apres === !avant && coche === String(apres) && retour === avant)
    })

    await section(j, '(M)', async () => {
      await sectionStudio(page, 'proprietes')
      const m0 = await memoires(page)
      const sel = await curseurStudio(page, 'proprietes', 'Taille')
      const A = await grille(page, sel, 5)
      const B = await grille(page, sel, 9)
      await poser(page, sel, A)
      await page.click('#studio [data-memoire="0"]')
      await page.waitForTimeout(80)
      const m1 = await memoires(page)
      await poser(page, sel, B)
      const m2 = await memoires(page)
      await page.click('#studio [data-memoire="0"]')
      await page.waitForTimeout(80)
      const rappel = await facettes(page)
      const m3 = await memoires(page)
      if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/studio-memoire.png` })
      j.cas(`(M) Studio › Propriétés › Mémoire : 4 emplacements ; « Enregistrer » à ${A} → courant (« Oublier », allumé) ; taille ${B} → « Rappeler » ; le rappel rend ${A}`,
        `Enregistrer×4 → Oublier* → Rappeler → taille ${A}, Oublier*`,
        { m0: m0.map((x) => x.t), m1: m1[0], m2: m2[0], taille: rappel.taille, m3: m3[0] },
        m0.length === 4 && m0.every((x) => x.t === 'Enregistrer' && x.vu && !x.off) && m1[0]?.t === 'Oublier' && m1[0].actif &&
          m2[0]?.t === 'Rappeler' && !m2[0].actif && A !== B && rappel.taille === A && m3[0]?.t === 'Oublier' && m3[0].actif)
      await poser(page, '#curseur-taille', B)
      const cp = await facettes(page)
      j.cas(`(M) contre-preuve — la taille déplacée après le rappel (barre latérale, ${B})`, `doit tomber : taille ${A}`, cp.taille, cp.taille === A, { contrePreuve: true })
      await terminerStudio(page)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await page.waitForTimeout(300)
      await ouvrirStudio(page)
      await sectionStudio(page, 'proprietes')
      const r0 = await memoires(page)
      await page.click('#studio [data-memoire="0"]')
      await page.waitForTimeout(80)
      const r1 = await facettes(page)
      const r2 = await memoires(page)
      await page.click('#studio [data-memoire="0"]')
      await page.waitForTimeout(80)
      const r3 = await memoires(page)
      const r4 = await facettes(page)
      j.cas(`(M) rechargé : l’emplacement 1 est toujours plein (« Rappeler »), il rend ${A} ; retapé, il s’OUBLIE (« Enregistrer ») sans toucher la taille`,
        `Rappeler → ${A}, Oublier → Enregistrer, taille ${A}`, { r0: r0[0]?.t, taille: r1.taille, r2: r2[0]?.t, r3: r3[0]?.t, apres: r4.taille },
        r0[0]?.t === 'Rappeler' && r1.taille === A && r2[0]?.t === 'Oublier' && r3[0]?.t === 'Enregistrer' && r4.taille === A)
    })

    await section(j, '(R)', async () => {
      await sectionStudio(page, 'proprietes')
      const avant = await page.evaluate(() => window.__encre.tools.estDUsine())
      await page.click('#studio-pad-menu-btn')
      await page.waitForTimeout(80)
      const actif = await page.evaluate(() => document.getElementById('studio-reinit')?.disabled === false)
      await page.click('#studio-reinit')
      await page.waitForTimeout(120)
      const apres = await page.evaluate(() => ({ usine: window.__encre.tools.estDUsine(), taille: window.__encre.tools.facets().size.value }))
      await page.click('#studio-pad-menu-btn')
      await page.waitForTimeout(80)
      const grise = await page.evaluate(() => document.getElementById('studio-reinit')?.disabled === true)
      await page.keyboard.press('Escape')
      j.cas('(R) le menu du bloc d’essai du Studio « Réinitialiser » rend la brosse d’usine, puis se grise', 'réglée → actif → usine → grisé',
        { avant, actif, apres, grise }, avant === false && actif && apres.usine === true && grise)
      await terminerStudio(page)
    })

    await section(j, '(E)', async () => {
      const m0 = await menuPlus(page)
      const f0 = m0?.find((x) => x.t.startsWith('Partager la famille'))
      const t0 = m0?.find((x) => x.t === 'Partager mes brosses')
      j.cas('(E) le « + » porte « Partager la famille » et « Partager mes brosses », GRISÉS sans brosse perso, et ils disent pourquoi', 'grisés, « duplique »',
        { f0, t0 }, f0?.off === true && t0?.off === true && /duplique/.test(f0.titre) && /duplique/.test(t0.titre))
      const rien = await telecharge(page, () => page.locator('#bib-menu button', { hasText: 'Partager mes brosses' }).click({ force: true, timeout: 2000 }).catch(() => {}))
      j.cas('(E) contre-preuve — « Partager mes brosses » grisé : un fichier ?', 'doit tomber', rien === null ? 'aucun fichier' : rien.nom, rien !== null, { contrePreuve: true })
      await fermerMenu(page)
      await page.click('#brosses .grille button.actif', { button: 'right' })
      await page.waitForTimeout(120)
      const un = await telecharge(page, () => rangee(page, 'Partager'))
      j.cas('(E) menu de la carte › Partager : un fichier .encrebrosse (conteneur Encre, nomme la brosse)', '*.encrebrosse · ENCREBR… · « Stylo »',
        un && { nom: un.nom, n: un.n, magie: un.magie, stylo: un.manifeste.includes('Stylo') }, un !== null && /\.encrebrosse$/.test(un.nom) && un.magie.startsWith('ENCREBR') && un.manifeste.includes('Stylo'))
      await menuPlus(page)
      await rangee(page, 'Dupliquer la brosse')
      const p1 = await persos(page)
      const m1 = await menuPlus(page)
      const f1 = m1?.find((x) => x.t.startsWith('Partager la famille'))
      const fam = await telecharge(page, () => rangee(page, 'Partager la famille'))
      await menuPlus(page)
      const tout = await telecharge(page, () => rangee(page, 'Partager mes brosses'))
      j.cas('(E) une copie (« Stylo 2 ») : « Partager la famille « Encrage » » et « Partager mes brosses » donnent chacun un .encrebrosses qui la porte',
        'Stylo 2 · 2 fichiers .encrebrosses', { persos: p1, famille: f1?.t, fam: fam && [fam.nom, fam.manifeste.includes('Stylo 2')], tout: tout && [tout.nom, tout.manifeste.includes('Stylo 2')] },
        p1.includes('Stylo 2') && f1?.t === 'Partager la famille « Encrage »' && f1.off === false &&
          fam !== null && /\.encrebrosses$/.test(fam.nom) && fam.manifeste.includes('Stylo 2') && tout !== null && /\.encrebrosses$/.test(tout.nom) && tout.manifeste.includes('Stylo 2'))
      await menuPlus(page)
      const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 4000 }).catch(() => null), rangee(page, 'Importer des brosses')])
      if (fc !== null && un !== null) await fc.setFiles({ name: un.nom, mimeType: 'application/gzip', buffer: un.octets })
      await page.waitForTimeout(600)
      const p2 = await persos(page)
      j.cas('(E) « + › Importer des brosses… » ouvre le sélecteur ; le .encrebrosse exporté revient dans Mes brosses', '+1 perso (« Stylo »)',
        { selecteur: fc !== null, avant: p1, apres: p2 }, fc !== null && p2.length === p1.length + 1)
      await fermerBiblio(page)
    })

    await section(j, '(C)', async () => {
      await page.keyboard.press('p')
      await page.keyboard.press('1')
      await page.waitForTimeout(80)
      const max = await page.evaluate(() => Number(document.getElementById('curseur-taille').max))
      await poser(page, '#curseur-taille', max)
      const pts = []
      for (let i = 0; i <= 30; i++) pts.push([420 + i * 16, 430, 0.8])
      await geste(cdp, pts, { type: 'mouse' })
      await frame(page, 4)
      await page.waitForTimeout(350)
      const trait = await page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted).at(-1)?.color ?? null)
      const pastille = () => page.evaluate(() => getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
      const rgb = (hex) => (hex === null ? null : `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`)
      await page.keyboard.press('3')
      await page.waitForTimeout(80)
      const autre = await pastille()
      const etatCarre = () => page.evaluate(() => {
        const b = document.getElementById('btn-modify')
        return { armee: window.__encre.pipette().armee, actif: b.classList.contains('actif'), presse: b.getAttribute('aria-pressed'), fond: getComputedStyle(b).backgroundColor }
      })
      const e0 = await etatCarre()
      await page.click('#btn-modify')
      await page.waitForTimeout(100)
      const e1 = await etatCarre()
      const lit = (e) => e.armee === true && e.actif && e.presse === 'true' && e.fond !== 'rgba(0, 0, 0, 0)'
      j.cas('(C) un tap sur le bouton carré ARME la pipette et l’ALLUME (pastille pleine, aria-pressed)', 'éteint → armée, allumé',
        { e0, e1 }, e0.armee === false && !e0.actif && lit(e1) && e1.fond !== e0.fond)
      await page.mouse.click(660, 430)
      await page.waitForTimeout(150)
      const e2 = await etatCarre()
      const prise = await pastille()
      j.cas('(C) une prise sur le trait pose SA couleur et désarme (bouton éteint)', `pastille = ${rgb(trait)} · désarmée`,
        { trait, autre, prise, e2 }, trait !== null && autre !== rgb(trait) && prise === rgb(trait) && e2.armee === false && !e2.actif && e2.presse === 'false')
      await page.click('#btn-modify')
      await page.waitForTimeout(80)
      const e3 = await etatCarre()
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
      const e4 = await etatCarre()
      j.cas('(C) Échap DÉSARME la pipette armée au carré, et l’éteint', 'armée → désarmée, éteint', { e3, e4 }, lit(e3) && e4.armee === false && !e4.actif && e4.presse === 'false')
      await page.keyboard.press('3')
      await page.click('#btn-modify')
      await page.waitForTimeout(80)
      await page.mouse.click(660, 700)
      await page.waitForTimeout(150)
      const papier = await pastille()
      j.cas('(C) contre-preuve — une prise sur le PAPIER rend-elle la couleur du trait ?', 'doit tomber', { papier, trait: rgb(trait) }, papier === rgb(trait), { contrePreuve: true })
      // Retaper le carré : la sortie par le bouton même (règle UX : un état a sa sortie là où on l'a pris).
      await page.click('#btn-modify')
      await page.waitForTimeout(80)
      const e5 = await etatCarre()
      await page.click('#btn-modify')
      await page.waitForTimeout(80)
      const e6 = await etatCarre()
      j.cas('(C) RETAPER le carré désarme la pipette et l’éteint (aria-pressed=false)', 'armée, allumé → désarmée, éteint', { e5, e6 },
        lit(e5) && e6.armee === false && !e6.actif && e6.presse === 'false')
      /**
       * Le MENU RAPIDE (q) : son action « Pipette » bascule le même état. Le
       * secteur 1 lui est assigné par la configuration du menu (stockage), relue
       * au chargement — d'où le rechargement, à cet endroit seulement.
       */
      await page.evaluate(() => localStorage.setItem('encre-quickmenu-v1', JSON.stringify({ actions: ['pipette', 'layer-dup', 'layer-merge', 'layer-clear', 'deselect', 'undo'] })))
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await page.waitForTimeout(300)
      await page.click('#btn-modify')
      await page.waitForTimeout(80)
      const e7 = await etatCarre()
      await page.keyboard.press('q')
      await page.waitForTimeout(150)
      const secteur = await page.evaluate(() => document.querySelector('#quickmenu .qm-secteur')?.textContent?.trim() ?? null)
      await page.click('#quickmenu .qm-secteur', { timeout: 3000 })
      await page.waitForTimeout(120)
      const e8 = await etatCarre()
      j.cas('(C) le MENU RAPIDE (q › « Pipette ») désarme la pipette armée au carré, et l’éteint', 'secteur « Pipette » · armée, allumé → désarmée, éteint',
        { secteur, e7, e8 }, /pipette/i.test(secteur ?? '') && lit(e7) && e8.armee === false && !e8.actif && e8.presse === 'false')
    })
    j.note(`erreurs de page : ${s.erreurs.length}${s.erreurs.length ? ' — ' + s.erreurs.slice(0, 3).join(' | ') : ''}`)
    j.cas('hygiène — aucune erreur de page', 0, s.erreurs.length, s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
})
