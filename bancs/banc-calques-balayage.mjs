/**
 * BANC DES BALAYAGES DU PANNEAU CALQUES (bloc 7, Calques T7) — `docs/ui-procreate/
 * 2-calques-couleurs.md` § A3 (balayer → = sélection secondaire) et § A7
 * (balayer ← = trois cases Verrouiller · Dupliquer · Supprimer), sur le verrou
 * de direction OPT-IN de `src/rowdrag.ts`.
 *
 * Par la vraie souris de Chrome headless (et `mouseWheel` de CDP pour le
 * trackpad), lu au DOCUMENT (`__encre.stack`, `__encre.history`) et AU RENDU
 * (style calculé, `elementFromPoint`) :
 *  (D) → sur un calque : secondaire basculée, puis rebasculée ; aplat de la
 *      spec A3 (rgba(10,132,255,0.32), sans liseré, nom blanc) ; retour
 *      élastique (décalé juste après le lâcher, au repos ensuite) ;
 *  (G) ← : la rangée reste à −240, trois cases 80 × 56 visibles et atteignables,
 *      12/600, libellés et fonds ; une seule rangée ouverte à la fois ;
 *  (A) chaque case = l'entrée du menu : Verrouiller/Déverrouiller (aucun pas
 *      d'historique, comme le menu), Dupliquer et Supprimer (un pas, ⌘Z le
 *      défait) ; Supprimer impossible (dernier calque) : grisée + infobulle,
 *      un clic ne fait rien ;
 *  (F) fermetures SANS effet : posé sur une autre rangée, posé sur la toile,
 *      → sur la rangée ouverte, Échap (le panneau reste), repli du panneau,
 *      posé sur la rangée ouverte elle-même (aucun menu) ;
 *  (V) verrou de direction : diagonale surtout verticale = réordonne ; geste
 *      < 8 px = clic (menu d'options sur l'active) ; 20 px horizontaux = rien ;
 *      entête de groupe et Couleur de fond : aucun balayage ; rangée d'un
 *      groupe déplié : oui ;
 *  (T) trackpad : `wheel` horizontal → / ← une seule fois par geste, défilement
 *      vertical de la liste intact et non confisqué ; au DOIGT (CDP
 *      `dispatchTouchEvent`), le balayage → arrive en pointer events et le
 *      glissé vertical défile toujours (`touch-action: pan-y`) ;
 *  (P) palettes : glisser vertical inchangé, geste horizontal sans balayage.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : « cases atteignables » lu
 * sur une rangée refermée à la main ; « secondaire basculée » lu sur la rangée
 * voisine ; « rien n'a changé » lu après une bascule forcée ; « retour joué »
 * lu sur une rangée jamais balayée.
 *
 * ROUGE SUR LA BASE (db2751b) : aucun balayage — un geste horizontal y est un
 * clic, ni secondaire ni cases ; le secondaire porte encore le liseré d'accent.
 *
 *   ( export ENCRE_URL=http://127.0.0.1:4232/; node bancs/banc-calques-balayage.mjs )
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, jouer, ouvrir, refuserPortProtege } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-calques-balayage')
if (new URL(BASE).port === '7331') throw new Error('banc-calques-balayage : port protégé')
const W = 1320
const H = 840

/* ─────────────────────────── outillage ─────────────────────────── */

const ouvertCalques = (page) => page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
async function panneau(page) {
  for (let i = 0; i < 3 && !(await ouvertCalques(page)); i++) {
    await page.click('#btn-calques')
    await page.waitForTimeout(160)
  }
  if (!(await ouvertCalques(page))) throw new Error('le panneau Calques refuse de s’ouvrir')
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

/** L'état lu au DOCUMENT et au panneau. */
const etat = (page) =>
  page.evaluate(() => {
    const X = window.__encre
    const s = X.stack
    return {
      pile: s.layers().map((l) => l.id).join(','),
      actif: s.activeId,
      sec: [...s.secondary].sort((a, b) => a - b).join(','),
      verrous: s.layers().filter((l) => l.locked === true).map((l) => l.id).join(','),
      visibles: s.layers().filter((l) => l.visible).map((l) => l.id).join(','),
      fusion: document.getElementById('blend-pop').style.display === 'flex',
      histo: X.history.done.length,
      traits: X.strokes.filter((t) => !t.deleted).length,
      menu: document.getElementById('calque-menu').style.display === 'block',
      ouvertes: document.querySelectorAll('#calques .rangée.ouverte').length,
      panneau: document.getElementById('calques').classList.contains('ouvert'),
    }
  })
/** Le DOCUMENT seul : ce qu'une fermeture « sans effet » ne doit pas toucher. */
const memeDoc = (a, b) => a.pile === b.pile && a.sec === b.sec && a.verrous === b.verrous && a.visibles === b.visibles && a.histo === b.histo && a.traits === b.traits

/** Le centre d'une commande (`sel`) de la rangée `id`, s'il est VISIBLE dans la
 * liste et atteint par `elementFromPoint` (rangée ouverte = décalée de −240). */
const commande = (page, id, sel) =>
  page.evaluate(([x, q]) => {
    const s = window.__encre.stack
    for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]:not(.groupe)')) {
      if (s.layers()[Number(e.dataset.stack)]?.id !== x) continue
      const c = e.querySelector(q)
      if (!c) return null
      const r = c.getBoundingClientRect()
      const p = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      const sous = document.elementFromPoint(p.x, p.y)
      return sous && (sous === c || c.contains(sous)) ? p : null
    }
    return null
  }, [id, sel])

/** La rangée d'un calque, par son id : prise sur le nom, boîte de la rangée. */
const boite = (page, id) =>
  page.evaluate((x) => {
    const s = window.__encre.stack
    for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]:not(.groupe)')) {
      if (s.layers()[Number(e.dataset.stack)]?.id !== x) continue
      const r = e.getBoundingClientRect()
      const n = e.querySelector('.nom').getBoundingClientRect()
      return { x: n.left + Math.min(20, n.width / 2), y: r.top + r.height / 2, top: r.top, h: r.height }
    }
    return null
  }, id)

/** Le décalage horizontal RENDU d'une rangée (matrice calculée). */
const decalage = (page, id) =>
  page.evaluate((x) => {
    const s = window.__encre.stack
    for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]:not(.groupe)')) {
      if (s.layers()[Number(e.dataset.stack)]?.id !== x) continue
      const t = getComputedStyle(e).transform
      return t === 'none' ? 0 : Math.round(new DOMMatrixReadOnly(t).m41 * 10) / 10
    }
    return null
  }, id)

/** Un point de la rangée `id` VISIBLE dans la liste et hors de toute commande
 * (bouton, case, champ) — une rangée ouverte est décalée de −240 : la prise sur
 * son nom tomberait hors du panneau. */
const pointLibre = (page, id) =>
  page.evaluate((x) => {
    const s = window.__encre.stack
    const l = document.querySelector('#calques .rangées').getBoundingClientRect()
    for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]:not(.groupe)')) {
      if (s.layers()[Number(e.dataset.stack)]?.id !== x) continue
      const r = e.getBoundingClientRect()
      const y = r.top + r.height / 2
      for (let px = Math.max(l.left, r.left) + 2; px < Math.min(l.right, r.right) - 2; px += 3) {
        const sous = document.elementFromPoint(px, y)
        if (sous && e.contains(sous) && !sous.closest('button, input, .balayage')) return { x: px, y }
      }
      return null
    }
    return null
  }, id)

/** Un geste réel : posé sur la rangée `id`, déplacement (dx, dy) en `steps`, lâcher. */
async function balayer(page, id, dx, dy = 0, o = {}) {
  const b = o.libre ? await pointLibre(page, id) : await boite(page, id)
  if (b === null) throw new Error(`rangée ${id} absente`)
  await page.mouse.move(b.x, b.y)
  await page.mouse.down()
  await page.mouse.move(b.x + dx, b.y + dy, { steps: o.steps ?? 10 })
  await frame(page, 1)
  const pendant = await decalage(page, id)
  const fantome = await page.evaluate(() => document.querySelectorAll('#calques .drag-ghost').length)
  if (o.avantLacher) await o.avantLacher()
  await page.mouse.up()
  const juste = await decalage(page, id)
  await page.waitForTimeout(o.attente ?? 320)
  await frame(page, 2)
  return { pendant, fantome, juste }
}

/** Les cases de la rangée ouverte, lues au rendu : libellé, boîte, fond, typo,
 * grisée, infobulle, et si `elementFromPoint` au centre rend bien la case. */
const cases = (page) =>
  page.evaluate(() => {
    const row = document.querySelector('#calques .rangée.ouverte')
    if (!row) return null
    return [...row.querySelectorAll(':scope > .balayage > button')].map((b) => {
      const r = b.getBoundingClientRect()
      const cs = getComputedStyle(b)
      const sous = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return {
        lib: b.textContent,
        w: Math.round(r.width),
        h: Math.round(r.height),
        fond: cs.backgroundColor,
        taille: cs.fontSize,
        graisse: cs.fontWeight,
        grisee: b.disabled,
        titre: b.title,
        atteinte: sous === b,
      }
    })
  })
const caseCentre = (page, lib) =>
  page.evaluate((l) => {
    const b = [...document.querySelectorAll('#calques .rangée.ouverte > .balayage > button')].find((x) => x.textContent.startsWith(l))
    if (!b) return null
    const r = b.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }, lib)
async function taperCase(page, lib) {
  const c = await caseCentre(page, lib)
  if (c === null) throw new Error(`case « ${lib} » absente`)
  await page.mouse.click(c.x, c.y)
  await page.waitForTimeout(200)
  await frame(page, 2)
}
/** Les couleurs de référence, résolues par le navigateur (les variables du thème). */
const couleurDe = (page, v) =>
  page.evaluate((nom) => {
    const d = document.createElement('div')
    d.style.background = `var(${nom})`
    document.getElementById('calques').appendChild(d)
    const c = getComputedStyle(d).backgroundColor
    d.remove()
    return c
  }, v)
async function raccourci(page, k) {
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press(k)
  await page.waitForTimeout(150)
  await frame(page, 2)
}
/** Ouvre la rangée `id` par un balayage ← et vérifie la prémisse. */
async function ouvrirRangee(page, id) {
  await balayer(page, id, -90)
  const e = await etat(page)
  if (e.ouvertes !== 1) throw new Error(`prémisse : ${e.ouvertes} rangée(s) ouverte(s) après ←`)
}
/** Trackpad : `n` événements `mouseWheel` horizontaux de `dx` (CDP) au point (x, y). */
async function roue(cdp, x, y, dx, n, dy = 0) {
  for (let i = 0; i < n; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: dx, deltaY: dy, pointerType: 'mouse' })
  }
}

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('BALAYAGES DU PANNEAU CALQUES — → secondaire, ← trois cases, verrou de direction (T7)', async (j) => {
  /* ───────── 1. → : la sélection secondaire ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '1. balayage →', async () => {
        const ids = await doc(page, 6)
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[5])
        await panneau(page)
        const L3 = ids[2]
        const e0 = await etat(page)
        const g = await balayer(page, L3, 90)
        const e1 = await etat(page)
        j.cas('(D) → sur L3 : L3 devient SECONDAIRE, rien d’autre (pile, actif, menu)', 'sec = L3 · pile · actif · fermé',
          { sec: e1.sec, pile: e1.pile === e0.pile, actif: e1.actif === e0.actif, menu: e1.menu, fantome: g.fantome },
          e1.sec === String(L3) && e1.pile === e0.pile && e1.actif === e0.actif && !e1.menu && g.fantome === 0)
        j.cas('CONTRE-PREUVE — « secondaire basculée » lue sur la rangée VOISINE', 'L4 secondaire', e1.sec, e1.sec === String(ids[3]), { contrePreuve: true })
        j.cas('(D) la rangée SUIT le doigt pendant le balayage, puis REVIENT (élastique)', 'décalée sous le doigt · en retour juste après · 0 au repos',
          g, g.pendant > 40 && g.juste !== null && g.juste > 0 && (await decalage(page, L3)) === 0)
        const jamais = await decalage(page, ids[1])
        j.cas('CONTRE-PREUVE — « retour joué » lu sur une rangée jamais balayée', 'décalée', jamais, jamais !== 0 && jamais !== null, { contrePreuve: true })
        // L'aplat A3, au rendu.
        const vu = await page.evaluate((x) => {
          const s = window.__encre.stack
          for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]:not(.groupe)')) {
            if (s.layers()[Number(e.dataset.stack)]?.id !== x) continue
            const cs = getComputedStyle(e)
            return { sec: e.classList.contains('secondaire'), fond: cs.backgroundColor, liseré: cs.borderTopColor, nom: getComputedStyle(e.querySelector('.nom')).color }
          }
          return null
        }, L3)
        const blanc = await couleurDe(page, '--sur-accent')
        j.cas('(D) aplat de la secondaire = spec A3 : rgba(10,132,255,0.32), SANS liseré, nom blanc', 'rgba(10, 132, 255, 0.32) · liseré transparent · nom = --sur-accent',
          vu, vu?.sec && vu.fond === 'rgba(10, 132, 255, 0.32)' && /rgba\(\d+, \d+, \d+, 0\)|transparent/.test(vu.liseré) && vu.nom === blanc)
        // Rebascule.
        await balayer(page, L3, 90)
        const e2 = await etat(page)
        j.cas('(D) → une seconde fois : L3 sort de la sélection secondaire', 'sec vide · pile intacte', { sec: e2.sec, pile: e2.pile === e0.pile }, e2.sec === '' && e2.pile === e0.pile)
        // → sur l'ACTIVE : comme le ⌘clic, rien (et pas de menu).
        await balayer(page, ids[5], 90)
        const e3 = await etat(page)
        j.cas('(D) → sur le calque ACTIF : rien, comme le ⌘clic (ni secondaire, ni menu)', 'sec vide · fermé', { sec: e3.sec, menu: e3.menu }, e3.sec === '' && !e3.menu)
        // 20 px horizontaux : verrouillé mais sous le seuil de 32 → rien.
        const e4 = await etat(page)
        const g20 = await balayer(page, L3, 20)
        const e5 = await etat(page)
        j.cas('(V) 20 px horizontaux : ni secondaire, ni cases, ni clic (actif inchangé), retour à 0', 'document inchangé · actif · 0 ouverte · 0',
          { doc: memeDoc(e4, e5), actif: e5.actif === e4.actif, ouvertes: e5.ouvertes, menu: e5.menu, decal: await decalage(page, L3), pendant: g20.pendant },
          memeDoc(e4, e5) && e5.actif === e4.actif && e5.ouvertes === 0 && !e5.menu && (await decalage(page, L3)) === 0 && g20.pendant > 10)
        const forcee = await page.evaluate((x) => { window.__encre.stack.secondary.add(x); return [...window.__encre.stack.secondary].join(',') }, ids[0])
        j.cas('CONTRE-PREUVE — « rien n’a changé » relu après une bascule FORCÉE', 'document inchangé', forcee, memeDoc(e4, await etat(page)), { contrePreuve: true })
        await page.evaluate((x) => window.__encre.stack.secondary.delete(x), ids[0])
        // Geste < 8 px sur l'ACTIVE : un clic → le menu d'options (T2), inchangé.
        // L'active reposée : sur la base, les gestes d'avant étaient des clics.
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[5])
        await frame(page, 2)
        await panneau(page)
        const b6 = await boite(page, ids[5])
        await page.mouse.move(b6.x, b6.y)
        await page.mouse.down()
        await page.mouse.move(b6.x + 5, b6.y + 3, { steps: 3 })
        await page.mouse.up()
        await page.waitForTimeout(350)
        const e6 = await etat(page)
        j.cas('(V) geste de 5 × 3 px sur l’active : un CLIC — le menu d’options s’ouvre, rien d’autre', 'menu · 0 ouverte · sec vide', { menu: e6.menu, ouvertes: e6.ouvertes, sec: e6.sec }, e6.menu && e6.ouvertes === 0 && e6.sec === '')
        await raccourci(page, 'Escape')
        await panneau(page) // Échap sans menu ouvert replie le panneau (la base)
        // Diagonale SURTOUT verticale : le réordonnancement de toujours.
        const e7 = await etat(page)
        const bL2 = await boite(page, ids[1])
        const gv = await balayer(page, ids[4], 14, bL2.y + bL2.h * 0.75 - (await boite(page, ids[4])).y, { steps: 12 })
        const e8 = await etat(page)
        const ordre = e8.pile.split(',').map(Number)
        j.cas('(V) diagonale surtout VERTICALE (L5 → moitié basse de L2) : réordonne comme avant, sans secondaire ni case', 'L5 sous L2 · fantôme vu · sec vide · 0 ouverte',
          { avant: e7.pile, apres: e8.pile, fantome: gv.fantome, sec: e8.sec, ouvertes: e8.ouvertes },
          ordre.indexOf(ids[4]) === ordre.indexOf(ids[1]) - 1 && gv.fantome === 1 && e8.sec === '' && e8.ouvertes === 0)
        // Diagonale SURTOUT horizontale : un balayage, sans réordonner.
        const e9 = await etat(page)
        const gh = await balayer(page, ids[2], 70, 22, { steps: 12 })
        const e10 = await etat(page)
        j.cas('(V) diagonale surtout HORIZONTALE (+70, +22) : un balayage → (secondaire), pile inchangée, aucun fantôme', 'sec = L3 · pile · 0 fantôme',
          { sec: e10.sec, pile: e10.pile === e9.pile, fantome: gh.fantome }, e10.sec === String(ids[2]) && e10.pile === e9.pile && gh.fantome === 0)
      })
      j.cas('1 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 2. ← : les trois cases et leurs actions ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '2. balayage ←', async () => {
        const ids = await doc(page, 5)
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[4])
        await panneau(page)
        const L2 = ids[1]
        const e0 = await etat(page)
        const g = await balayer(page, L2, -90)
        const e1 = await etat(page)
        const cs = await cases(page)
        const surface = await couleurDe(page, '--surface-haute')
        const danger = await couleurDe(page, '--danger')
        j.cas('(G) ← sur L2 : la rangée reste décalée de −240, document inchangé', '−240 · 1 ouverte · document', { decal: await decalage(page, L2), ouvertes: e1.ouvertes, doc: memeDoc(e0, e1), pendant: g.pendant },
          (await decalage(page, L2)) === -240 && e1.ouvertes === 1 && memeDoc(e0, e1))
        j.cas('(G) trois cases 80 × 56, 12/600, VISIBLES et atteignables : Verrouiller · Dupliquer (--surface-haute) · Supprimer (--danger)', 'libellés · 80×56 · 12px/600 · fonds · atteintes',
          cs, cs !== null && cs.length === 3 && cs.map((c) => c.lib).join('|') === 'Verrouiller|Dupliquer|Supprimer' &&
            cs.every((c) => c.w === 80 && c.h === 56 && c.taille === '12px' && c.graisse === '600' && c.atteinte && !c.grisee) &&
            cs[0].fond === surface && cs[1].fond === surface && cs[2].fond === danger)
        // Contre-preuve : la rangée refermée à la main, les cases ne sont plus atteignables.
        const sabot = await page.evaluate(() => {
          const row = document.querySelector('#calques .rangée.ouverte')
          if (!row) return null // rien d'ouvert (la base) : rien à saboter
          row.classList.add('balaye')
          row.classList.remove('ouverte')
          const b = row.querySelector(':scope > .balayage > button')
          const r = b.getBoundingClientRect()
          const ok = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b
          row.classList.add('ouverte')
          row.classList.remove('balaye')
          return ok
        })
        j.cas('CONTRE-PREUVE — « cases atteignables » lu sur la rangée refermée à la main', 'atteinte', sabot, sabot === true, { contrePreuve: true })
        // Une seule ouverte : ← sur L4 referme L2.
        await balayer(page, ids[3], -90)
        const e2 = await etat(page)
        j.cas('(G) ← sur une autre rangée : UNE seule ouverte (L2 refermée, L4 ouverte)', '1 ouverte · L2 à 0 · L4 à −240',
          { ouvertes: e2.ouvertes, L2: await decalage(page, L2), L4: await decalage(page, ids[3]) }, e2.ouvertes === 1 && (await decalage(page, L2)) === 0 && (await decalage(page, ids[3])) === -240)

        // (A) VERROUILLER : la case suit le menu — verrou posé, aucun pas d'historique (le menu n'en fait pas).
        const a0 = await etat(page)
        await taperCase(page, 'Verrouiller')
        const a1 = await etat(page)
        j.cas('(A) case Verrouiller : L4 verrouillé, rangée refermée, AUCUN pas d’historique (comme l’entrée du menu)', 'verrou L4 · 0 ouverte · histo inchangé',
          { verrous: a1.verrous, ouvertes: a1.ouvertes, histo: [a0.histo, a1.histo] }, a1.verrous === String(ids[3]) && a1.ouvertes === 0 && a1.histo === a0.histo)
        await ouvrirRangee(page, ids[3])
        const libs = (await cases(page)).map((c) => c.lib).join('|')
        j.cas('(A) ← sur le calque verrouillé : la première case dit « Déverrouiller »', 'Déverrouiller|Dupliquer|Supprimer', libs, libs === 'Déverrouiller|Dupliquer|Supprimer')
        await taperCase(page, 'Déverrouiller')
        const a2 = await etat(page)
        j.cas('(A) case Déverrouiller : plus aucun verrou', 'aucun verrou', a2.verrous, a2.verrous === '')
        // Le menu, pour comparer : son entrée Verrouiller ne pousse rien non plus.
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[0])
        await frame(page, 2)
        const bm = await boite(page, ids[0])
        await page.mouse.click(bm.x, bm.y)
        await page.waitForTimeout(150)
        const m0 = await etat(page)
        await page.locator('#calque-menu button', { hasText: 'Verrouiller' }).click()
        await page.waitForTimeout(150)
        const m1 = await etat(page)
        j.cas('(A) témoin : l’entrée Verrouiller DU MENU ne pousse aucun pas non plus (même chemin)', 'verrou L1 · histo inchangé', { verrous: m1.verrous, histo: [m0.histo, m1.histo] }, m1.verrous === String(ids[0]) && m1.histo === m0.histo)
        await page.evaluate((x) => window.__encre.layerHooks.onLayerLock(x), ids[0])

        // DUPLIQUER : un calque de plus, un pas ; ⌘Z le défait.
        await ouvrirRangee(page, L2)
        const d0 = await etat(page)
        await taperCase(page, 'Dupliquer')
        const d1 = await etat(page)
        const n = (e) => e.pile.split(',').length
        j.cas('(A) case Dupliquer : un calque de plus juste au-dessus de L2, UN pas, rangée refermée', '+1 calque · +1 pas · 0 ouverte',
          { calques: [n(d0), n(d1)], histo: [d0.histo, d1.histo], ouvertes: d1.ouvertes, dessus: d1.pile.split(',').map(Number).indexOf(L2) + 1 },
          n(d1) === n(d0) + 1 && d1.histo === d0.histo + 1 && d1.ouvertes === 0)
        await raccourci(page, 'Meta+z')
        const d2 = await etat(page)
        j.cas('(A) ⌘Z défait la duplication', 'pile d’avant', { avant: d0.pile, apres: d2.pile }, d2.pile === d0.pile)

        // SUPPRIMER : un calque de moins, un pas ; ⌘Z le rend.
        await ouvrirRangee(page, L2)
        const s0 = await etat(page)
        await taperCase(page, 'Supprimer')
        const s1 = await etat(page)
        j.cas('(A) case Supprimer : L2 supprimé, UN pas, rangée refermée', 'L2 absent · +1 pas · 0 ouverte',
          { pile: s1.pile, histo: [s0.histo, s1.histo], ouvertes: s1.ouvertes }, !s1.pile.split(',').map(Number).includes(L2) && s1.histo === s0.histo + 1 && s1.ouvertes === 0)
        await raccourci(page, 'Meta+z')
        const s2 = await etat(page)
        j.cas('(A) ⌘Z rend L2 à sa place', 'pile d’avant', { avant: s0.pile, apres: s2.pile }, s2.pile === s0.pile)
        // Garde T7, mineur 1 : les cases retirées SOUS le geste (panneau replié
        // puis rouvert, doigt posé) sont reposées au lâcher — jamais un trou.
        await balayer(page, L2, -90, 0, { avantLacher: async () => { await raccourci(page, 'l'); await raccourci(page, 'l') } })
        const s3 = await etat(page)
        const n3 = await page.evaluate(() => document.querySelectorAll('#calques .rangée.ouverte > .balayage > button').length)
        j.cas('(G) panneau replié puis rouvert PENDANT un ← : la rangée s’ouvre AVEC ses trois cases', '1 ouverte · 3 cases',
          { ouvertes: s3.ouvertes, cases: n3, panneau: s3.panneau }, s3.panneau && s3.ouvertes === 1 && n3 === 3)
        await raccourci(page, 'Escape')
      })
      j.cas('2 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 3. fermetures SANS effet ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '3. fermetures', async () => {
        const ids = await doc(page, 5)
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[4])
        await panneau(page)
        const L2 = ids[1]
        const ferme = async (nom, geste, o = {}) => {
          await ouvrirRangee(page, o.rangee ?? L2)
          const a = await etat(page)
          await geste()
          await page.waitForTimeout(320)
          await frame(page, 2)
          const b = await etat(page)
          const cs = await page.evaluate(() => document.querySelectorAll('#calques .balayage').length)
          const ok = b.ouvertes === 0 && cs === 0 && memeDoc(a, b) && (o.verifier ? o.verifier(a, b) : true)
          j.cas(`(F) ${nom}`, 'refermée · document inchangé' + (o.attendu ? ` · ${o.attendu}` : ''),
            { ouvertes: b.ouvertes, doc: memeDoc(a, b), cases: cs, actif: b.actif, menu: b.menu, panneau: b.panneau }, ok)
          if (!b.panneau) await panneau(page)
        }
        const surElle = async (id) => {
          const p = await pointLibre(page, id)
          if (p === null) throw new Error('prémisse : aucun point libre visible sur la rangée ouverte')
          await page.mouse.click(p.x, p.y)
        }
        await ferme('posé sur la rangée ouverte elle-même (hors cases) : refermée, et RIEN d’autre (pas d’activation)', () => surElle(L2),
          { attendu: 'actif inchangé · panneau ouvert', verifier: (a, b) => !b.menu && b.actif === a.actif && b.panneau })
        await ferme('posé sur la rangée ouverte ACTIVE elle-même : refermée, et RIEN d’autre (pas de menu d’options)', () => surElle(ids[4]),
          { rangee: ids[4], attendu: 'pas de menu · panneau ouvert', verifier: (a, b) => !b.menu && b.actif === a.actif && b.panneau })
        await ferme('posé sur une AUTRE rangée : refermée (l’autre rangée s’active comme d’habitude)', async () => {
          const b = await boite(page, ids[3])
          await page.mouse.click(b.x, b.y)
        }, { attendu: 'actif = L4', verifier: (a, b) => b.actif === ids[3] })
        // Les commandes de la rangée ouverte encore visibles (garde T7, mineur 2) :
        // elles arrêtent la propagation, le posé qui referme ne doit RIEN y faire.
        const surCommande = async (id, sel) => {
          const p = await commande(page, id, sel)
          if (p === null) throw new Error(`prémisse : commande ${sel} invisible sur la rangée ouverte`)
          await page.mouse.click(p.x, p.y)
        }
        await ferme('posé sur la CASE ŒIL de la rangée ouverte : refermée, visibilité inchangée', () => surCommande(L2, 'input[type=checkbox]'),
          { attendu: 'visibles inchangés', verifier: (a, b) => b.visibles === a.visibles })
        await ferme('posé sur la LETTRE de fusion de la rangée ouverte : refermée, pas de bloc Fusion, actif inchangé', () => surCommande(L2, '.blend'),
          { attendu: 'pas de Fusion · actif inchangé', verifier: (a, b) => !b.fusion && b.actif === a.actif })
        // Les mots d'état (sous-libellé) sont sortis de l'écran à gauche sur une
        // rangée ouverte : inatteignables, leur garde `fermeeAuPose` est une défense.
        await ferme('→ sur la rangée ouverte : refermée, SANS bascule de secondaire', async () => {
          await balayer(page, L2, 90, 0, { libre: true })
        }, { attendu: 'sec vide · panneau ouvert', verifier: (a, b) => b.sec === '' && b.panneau })
        await ferme('Échap : refermée, le panneau RESTE ouvert', () => raccourci(page, 'Escape'), { attendu: 'panneau ouvert', verifier: (a, b) => b.panneau })
        await ferme('posé dans le panneau hors liste (titre) : refermée', async () => {
          const t = await page.evaluate(() => { const r = document.querySelector('#calques .entete > span').getBoundingClientRect(); return { x: r.left + 4, y: r.top + r.height / 2 } })
          await page.mouse.click(t.x, t.y)
        })
        await ferme('posé sur la TOILE : refermée, aucun trait', async () => {
          await page.mouse.click(300, 420)
        }, { attendu: '0 trait', verifier: (a, b) => b.traits === a.traits })
        await ferme('repli du panneau (touche L) : refermée, ses cases retirées, rien à la réouverture', () => raccourci(page, 'l'),
          { attendu: 'panneau fermé · 0 case', verifier: (a, b) => !b.panneau })
        const apres = await etat(page)
        const restes = await page.evaluate(() => document.querySelectorAll('#calques .balayage').length)
        j.cas('(F) panneau rouvert après le repli : aucune rangée ouverte, aucune case restée dans la liste', '0 ouverte · 0 case', { ouvertes: apres.ouvertes, cases: restes }, apres.ouvertes === 0 && apres.panneau && restes === 0)
      })
      j.cas('3 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 4. portée : groupe, fond, dernier calque ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '4. portée', async () => {
        const ids = await doc(page, 5)
        const gid = await page.evaluate(([a, b]) => { window.__encre.layerHooks.onGroupCreate([a, b]); return window.__encre.stack.groupOf(a)?.id }, [ids[1], ids[2]])
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[4])
        await panneau(page)
        // Entête de groupe : un geste horizontal n'est PAS un balayage (il reste le clic de l'entête).
        const ent = await page.evaluate((g) => {
          const e = [...document.querySelectorAll('#calques .rangée.groupe')].find((x) => x.dataset.groupe === String(g))
          const r = e.getBoundingClientRect()
          return { x: r.left + 100, y: r.top + r.height / 2 }
        }, gid)
        await page.mouse.move(ent.x, ent.y)
        await page.mouse.down()
        await page.mouse.move(ent.x - 90, ent.y, { steps: 10 })
        await frame(page, 1)
        const pendantEnt = await page.evaluate((g) => getComputedStyle([...document.querySelectorAll('#calques .rangée.groupe')].find((x) => x.dataset.groupe === String(g))).transform, gid)
        await page.mouse.up()
        await page.waitForTimeout(250)
        const e1 = await etat(page)
        j.cas('(V) ENTÊTE de groupe, ← 90 px : aucun balayage (ni décalage, ni cases) — le geste reste son clic (le groupe sélectionné)', 'transform none · 0 case · sec = membres hors haut',
          { pendant: pendantEnt, ouvertes: e1.ouvertes, cases: await page.evaluate(() => document.querySelectorAll('#calques .balayage').length), sec: e1.sec },
          pendantEnt === 'none' && e1.ouvertes === 0 && e1.sec === String(ids[1]))
        // Fond : rien de balayé.
        const fond = await page.evaluate(() => { const r = document.querySelector('#calques .rangée.fond').getBoundingClientRect(); return { x: r.left + 100, y: r.top + r.height / 2 } })
        await page.mouse.move(fond.x, fond.y)
        await page.mouse.down()
        await page.mouse.move(fond.x - 90, fond.y, { steps: 10 })
        await frame(page, 1)
        const pendantFond = await page.evaluate(() => getComputedStyle(document.querySelector('#calques .rangée.fond')).transform)
        await page.mouse.up()
        await page.waitForTimeout(250)
        j.cas('(V) Couleur de FOND, ← 90 px : aucun balayage', 'transform none · 0 case', { pendant: pendantFond, cases: await page.evaluate(() => document.querySelectorAll('#calques .balayage').length) },
          pendantFond === 'none' && (await page.evaluate(() => document.querySelectorAll('#calques .balayage').length)) === 0)
        await raccourci(page, 'Escape')
        await panneau(page)
        // Membre d'un groupe DÉPLIÉ : ← l'ouvre.
        await balayer(page, ids[2], -90)
        const e2 = await etat(page)
        j.cas('(V) membre d’un groupe DÉPLIÉ, ← : ouvert sur ses cases', '1 ouverte · −240', { ouvertes: e2.ouvertes, decal: await decalage(page, ids[2]) }, e2.ouvertes === 1 && (await decalage(page, ids[2])) === -240)
        await raccourci(page, 'Escape')
        // Dernier calque : Supprimer grisée, infobulle qui dit pourquoi, un clic ne fait rien.
        await page.evaluate(() => {
          const E = window.__encre
          for (const g of E.stack.groupsList()) E.layerHooks.onGroupDissolve(g.id)
          while (E.stack.count() > 1) E.layerHooks.onDelete(E.stack.layers()[E.stack.count() - 1].id)
        })
        await frame(page, 2)
        const seul = await page.evaluate(() => window.__encre.stack.layers()[0].id)
        await ouvrirRangee(page, seul)
        const cs = await cases(page)
        const sup = cs.find((c) => c.lib === 'Supprimer')
        const a = await etat(page)
        const c = await caseCentre(page, 'Supprimer')
        await page.mouse.click(c.x, c.y)
        await page.waitForTimeout(200)
        const b = await etat(page)
        j.cas('(A) DERNIER calque : Supprimer GRISÉE, infobulle « au moins un calque », un clic ne supprime rien', 'grisée · raison · 1 calque',
          { grisee: sup?.grisee, titre: sup?.titre, calques: b.pile.split(',').length, doc: memeDoc(a, b) },
          sup?.grisee === true && /au moins un calque/.test(sup?.titre ?? '') && b.pile.split(',').length === 1 && memeDoc(a, b))
      })
      j.cas('4 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 5. trackpad (wheel horizontal) ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '5. trackpad', async () => {
        const ids = await doc(page, 30)
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[29])
        await panneau(page)
        // Le sort de chaque `wheel`, lu en BULLE sur la fenêtre (après la liste).
        await page.evaluate(() => {
          window.__roues = []
          window.addEventListener('wheel', (e) => window.__roues.push({ dx: e.deltaX, dy: e.deltaY, empeche: e.defaultPrevented }))
        })
        const cible = ids[27]
        const b = await boite(page, cible)
        const e0 = await etat(page)
        // Doigts vers la DROITE (défilement naturel : deltaX < 0), huit événements dont l'inertie.
        await roue(cdp, b.x, b.y, -12, 8)
        await page.waitForTimeout(80)
        const e1 = await etat(page)
        const r1 = await page.evaluate(() => window.__roues.splice(0))
        j.cas('(T) wheel horizontal → (8 × deltaX −12) : secondaire basculée UNE fois, événements confisqués', 'sec = cible · tous empêchés',
          { sec: e1.sec, deltaX: r1.map((r) => r.dx).slice(0, 2), empeches: r1.filter((r) => r.empeche).length, n: r1.length },
          e1.sec === String(cible) && r1.length === 8 && r1.every((r) => r.empeche) && e1.pile === e0.pile)
        await page.waitForTimeout(260) // fin du geste (200 ms sans événement)
        await roue(cdp, b.x, b.y, -12, 8)
        await page.waitForTimeout(80)
        const e2 = await etat(page)
        j.cas('(T) un second geste → : rebascule (une fois par geste)', 'sec vide', e2.sec, e2.sec === '')
        await page.waitForTimeout(260)
        const b2 = await boite(page, cible)
        await roue(cdp, b2.x, b2.y, 12, 8)
        await page.waitForTimeout(320)
        const e3 = await etat(page)
        j.cas('(T) wheel horizontal ← (doigts vers la gauche) : la rangée s’ouvre sur ses cases', '1 ouverte · −240', { ouvertes: e3.ouvertes, decal: await decalage(page, cible) },
          e3.ouvertes === 1 && (await decalage(page, cible)) === -240)
        await page.waitForTimeout(260)
        await roue(cdp, b2.x, b2.y, -12, 8)
        await page.waitForTimeout(320)
        const e4 = await etat(page)
        j.cas('(T) wheel → sur la rangée ouverte : refermée, SANS bascule', '0 ouverte · sec vide', { ouvertes: e4.ouvertes, sec: e4.sec }, e4.ouvertes === 0 && e4.sec === '')
        // Le défilement VERTICAL de la liste : intact, jamais confisqué.
        await page.evaluate(() => window.__roues.splice(0))
        const st0 = await page.evaluate(() => document.querySelector('#calques .rangées').scrollTop)
        for (let i = 0; i < 3; i++) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: b2.x, y: b2.y, deltaX: 0, deltaY: 120, pointerType: 'mouse' })
        await frame(page, 4)
        const st1 = await page.evaluate(() => document.querySelector('#calques .rangées').scrollTop)
        const rv = await page.evaluate(() => window.__roues.splice(0))
        const e5 = await etat(page)
        j.cas('(T) wheel VERTICAL au-dessus des rangées : la liste défile, rien n’est confisqué ni basculé', 'scrollTop > avant · 0 empêché · document inchangé',
          { st: [st0, st1], empeches: rv.filter((r) => r.empeche).length, n: rv.length, doc: memeDoc(e4, e5) }, st1 > st0 && rv.length === 3 && rv.every((r) => !r.empeche) && memeDoc(e4, e5))
      })
      j.cas('5 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 6 bis. au DOIGT (`touch-action: pan-y`) ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '6 bis. doigt', async () => {
        const ids = await doc(page, 30)
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[29])
        await panneau(page)
        await page.evaluate(() => {
          window.__ev = []
          for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => e.pointerType === 'touch' && window.__ev.push(t), true)
        })
        const cible = ids[26]
        const b = await boite(page, cible)
        /** Un glissé au doigt (CDP `dispatchTouchEvent`) : le navigateur y applique `touch-action`. */
        const doigt = async (dx, dy) => {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y }] })
          for (let i = 1; i <= 10; i++) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: b.x + (dx * i) / 10, y: b.y + (dy * i) / 10 }] })
            await page.waitForTimeout(16)
          }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
          await page.waitForTimeout(320)
          await frame(page, 2)
        }
        await doigt(90, 0)
        const e1 = await etat(page)
        const ev1 = await page.evaluate(() => window.__ev.splice(0))
        j.cas('(T) balayage → AU DOIGT : arrive en pointer events (pas de pointercancel), secondaire basculée', 'pointerup · sec = cible', { ev: ev1, sec: e1.sec },
          ev1.includes('pointerup') && !ev1.includes('pointercancel') && e1.sec === String(cible))
        const st0 = await page.evaluate(() => document.querySelector('#calques .rangées').scrollTop)
        await doigt(0, -200)
        const st1 = await page.evaluate(() => document.querySelector('#calques .rangées').scrollTop)
        const e2 = await etat(page)
        j.cas('(T) glissé VERTICAL au doigt : la liste défile (pan-y gardé), rien ne se réordonne', 'scrollTop > avant · pile inchangée', { st: [st0, st1], pile: e2.pile === e1.pile },
          st1 > st0 && e2.pile === e1.pile)
      })
      j.cas('6 bis · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 6. palettes : le module partagé, sans balayage ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: 1470, h: 1400, query: '?seed=1' })
    try {
      await section(j, '6. palettes', async () => {
        const ouvertCouleurs = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
        for (let i = 0; i < 3 && !(await ouvertCouleurs()); i++) {
          await page.click('#btn-couleur')
          await page.waitForTimeout(160)
        }
        await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Palettes"]')
        await frame(page, 2)
        for (let i = 0; i < 3; i++) {
          await page.click('#selecteur-couleur .cc-pal-creer')
          await page.waitForTimeout(40)
          await page.click('#pal-menu button:has-text("Créer une palette")')
          await page.waitForTimeout(60)
        }
        await frame(page, 2)
        const docPal = () => page.evaluate(() => {
          const o = JSON.parse(localStorage.getItem('encre-palettes-v2') ?? 'null')
          return o === null ? { ordre: '', active: null } : { ordre: o.palettes.map((p) => p.nom).join('|'), active: o.active }
        })
        const carte = (nom) => page.evaluate((k) => {
          for (const e of document.querySelectorAll('#selecteur-couleur .pal-rangées > .pal-carte')) {
            if (e.querySelector('.nom')?.textContent !== k) continue
            const n = e.querySelector('.nom').getBoundingClientRect()
            const r = e.getBoundingClientRect()
            return { x: n.left + Math.min(16, n.width / 2), y: n.top + n.height / 2, top: r.top, h: r.height }
          }
          return null
        }, nom)
        const noms = (await docPal()).ordre.split('|').filter((x) => x !== 'Défaut')
        if (noms.length < 3) throw new Error(`prémisse : ${noms.length} palettes`)
        // Horizontal : aucun balayage (ni décalage, ni cases, ni fantôme), l'ordre ne bouge pas.
        const d0 = await docPal()
        const c = await carte(noms[1])
        await page.mouse.move(c.x, c.y)
        await page.mouse.down()
        await page.mouse.move(c.x + 90, c.y, { steps: 10 })
        await frame(page, 1)
        const pendant = await page.evaluate(() => ({
          fantome: document.querySelectorAll('#selecteur-couleur .drag-ghost').length,
          decal: [...document.querySelectorAll('#selecteur-couleur .pal-carte')].filter((e) => getComputedStyle(e).transform !== 'none').length,
        }))
        await page.mouse.up()
        await page.waitForTimeout(200)
        const d1 = await docPal()
        j.cas('(P) palettes, geste HORIZONTAL de 90 px : aucun balayage, aucun fantôme, ordre inchangé', '0 fantôme · 0 décalage · ordre', { pendant, ordre: d1.ordre === d0.ordre },
          pendant.fantome === 0 && pendant.decal === 0 && d1.ordre === d0.ordre && (await page.evaluate(() => document.querySelectorAll('#selecteur-couleur .balayage').length)) === 0)
        // Vertical : le glisser de toujours (la 1re déplaçable sous la 3e).
        const s = await carte(noms[0])
        const t = await carte(noms[2])
        await page.mouse.move(s.x, s.y)
        await page.mouse.down()
        await page.mouse.move(s.x, s.y + 12, { steps: 3 })
        await page.mouse.move(s.x, t.top + t.h * 0.75, { steps: 8 })
        await page.mouse.move(s.x, t.top + t.h * 0.75 + 0.5)
        await frame(page, 2)
        const fantome = await page.evaluate(() => document.querySelectorAll('#selecteur-couleur .drag-ghost').length)
        await page.mouse.up()
        await page.waitForTimeout(200)
        const d2 = (await docPal()).ordre.split('|').filter((x) => x !== 'Défaut')
        j.cas('(P) palettes, glisser VERTICAL : réordonne comme avant (la 1re passe sous la 3e)', 'fantôme · ordre', { fantome, ordre: d2 },
          fantome === 1 && d2.indexOf(noms[0]) === d2.indexOf(noms[2]) + 1)
      })
      j.cas('6 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
