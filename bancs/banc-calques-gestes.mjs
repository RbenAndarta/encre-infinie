/**
 * BANC DES GESTES DE LA LISTE DES CALQUES (Calques T11a) — `docs/ui-procreate/
 * 2-calques-couleurs.md` § A7 : la MINI-RANGÉE du réordonnancement (pastille
 * « +N » pour un lot, espace plein), PINCER POUR FUSIONNER au trackpad, et
 * LAYER SELECT au clic droit sur la toile.
 *
 * Par la vraie souris de Chrome headless (et `mouseWheel` de CDP, ctrl tenu,
 * pour le pincement de trackpad), lu au DOCUMENT (`__encre.stack`,
 * `__encre.history`, `__encre.strokes`) et AU RENDU (style calculé, boîtes) :
 *  (M) glisser une rangée : le fantôme est réduit à 60 % autour du point tenu
 *      (228 × 34 pour une rangée 380 × 56), sans pastille ; l'espace de dépôt
 *      est PLEIN (`--accent-voile`, sans pointillé) ; le dépôt se fait ; un lot
 *      de 3 porte la pastille « +2 » (Ø 18 à l'œil) et se dépose ; le fantôme
 *      des palettes, qui partagent `rowdrag`, n'est PAS réduit ;
 *  (F) pincer (ctrl + molette fine, deltaY > 0) au-dessus de la liste avec deux
 *      calques choisis : les rangées se tassent l'une vers l'autre, « prêtes »
 *      au seuil ; la fin du geste fusionne (un calque de moins, un pas
 *      d'historique, ⌘Z le défait) ; pincement court, pincé puis écarté,
 *      molette à crans, Échap : rien ; un seul calque choisi : rien, et un
 *      message le dit ;
 *  (S) clic droit sur la toile : popover 220 AU POINT, les calques VISIBLES
 *      sous le curseur du dessus vers le dessous (verrouillé compris, masqué
 *      exclu), rangées 40, vignettes 44 × 28 ; un clic = calque actif (et la
 *      sélection multiple quittée), aucun trait ; clic droit dans le vide :
 *      message, pas de popover ; un posé sur la toile le referme SANS dessiner ;
 *      Échap le referme et rien d'autre (le panneau Calques reste ouvert) ;
 *      au bord de la fenêtre, borné dedans.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : « pastille » lue sur le
 * fantôme d'un calque seul ; « réduit à 60 % » lu sur la rangée source ;
 * « fusion faite » lue après un pincement court ; « ordre du dessus » lu à
 * l'envers ; « aucun trait » lu sur un posé de toile SANS popover ouvert.
 *
 * ROUGE SUR LA BASE (76c91d5) : fantôme pleine taille ×1,03 sans pastille,
 * espace pointillé ; le pincement ne fait rien ; le clic droit n'ouvre rien.
 *
 *   ( export ENCRE_URL=http://127.0.0.1:4272/; node bancs/banc-calques-gestes.mjs )
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-calques-gestes')
if (new URL(BASE).port === '7331') throw new Error('banc-calques-gestes : port protégé')
const W = 1320
const H = 840

/* ─────────────────────────── outillage ─────────────────────────── */

const ouvertCalques = (page) => page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
async function panneau(page, voulu = true) {
  for (let i = 0; i < 3 && (await ouvertCalques(page)) !== voulu; i++) {
    await page.click('#btn-calques')
    await page.waitForTimeout(160)
  }
  if ((await ouvertCalques(page)) !== voulu) throw new Error(`le panneau Calques refuse de ${voulu ? 's’ouvrir' : 'se fermer'}`)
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

const etat = (page) =>
  page.evaluate(() => {
    const X = window.__encre
    const s = X.stack
    return {
      pile: s.layers().map((l) => l.id).join(','),
      n: s.layers().length,
      actif: s.activeId,
      sec: [...s.secondary].sort((a, b) => a - b).join(','),
      histo: X.history.done.length,
      traits: X.strokes.filter((t) => !t.deleted).length,
      panneau: document.getElementById('calques').classList.contains('ouvert'),
      toast: document.getElementById('toast')?.textContent ?? '',
    }
  })

/** La rangée d'un calque, par son id : prise sur le nom, boîte de la rangée. */
const boite = (page, id) =>
  page.evaluate((x) => {
    const s = window.__encre.stack
    for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]:not(.groupe)')) {
      if (s.layers()[Number(e.dataset.stack)]?.id !== x) continue
      const r = e.getBoundingClientRect()
      const n = e.querySelector('.nom').getBoundingClientRect()
      return { x: n.left + Math.min(20, n.width / 2), y: r.top + r.height / 2, top: r.top, left: r.left, w: r.width, h: r.height }
    }
    return null
  }, id)

/** Le fantôme du glisser en cours, lu au rendu. */
const fantome = (page, hote = '#calques') =>
  page.evaluate((q) => {
    const g = document.querySelectorAll(`${q} .drag-ghost`)
    if (g.length !== 1) return { n: g.length }
    const r = g[0].getBoundingClientRect()
    const cs = getComputedStyle(g[0])
    const t = cs.transform
    const a = t === 'none' ? 1 : new DOMMatrixReadOnly(t).a
    const apres = getComputedStyle(g[0], '::after')
    const gap = document.querySelector(`${q} .drop-gap`)
    const gs = gap ? getComputedStyle(gap) : null
    return {
      n: 1,
      echelle: Math.round(a * 1000) / 1000,
      l: Math.round(r.left * 10) / 10,
      t: Math.round(r.top * 10) / 10,
      w: Math.round(r.width * 10) / 10,
      h: Math.round(r.height * 10) / 10,
      pastille: apres.content,
      pastilleH: apres.height,
      gap: gs === null ? null : { bord: gs.borderTopStyle, bordL: gs.borderTopWidth, fond: gs.backgroundColor },
    }
  }, hote)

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

/** ⌘clic réel sur la rangée d'un calque (sélection secondaire). */
async function cmdClic(page, id) {
  const b = await boite(page, id)
  if (b === null) throw new Error(`rangée ${id} absente`)
  await page.keyboard.down('Meta')
  await page.mouse.click(b.x, b.y)
  await page.keyboard.up('Meta')
  await page.waitForTimeout(80)
  await frame(page, 2)
}

/** Pincement de trackpad : `n` événements `mouseWheel` ctrl tenu, de `dy` chacun. */
async function pincer(cdp, x, y, dy, n) {
  for (let i = 0; i < n; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy, modifiers: 2, pointerType: 'mouse' })
  }
}

/** Le tassement des rangées choisies, lu au rendu juste après une rafale. */
const tassement = (page, ids) =>
  page.evaluate((xs) => {
    const s = window.__encre.stack
    const out = {}
    for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]:not(.groupe)')) {
      const id = s.layers()[Number(e.dataset.stack)]?.id
      if (!xs.includes(id)) continue
      out[id] = { tassee: e.classList.contains('tassee'), prete: e.classList.contains('prete'), dy: parseFloat(getComputedStyle(e).getPropertyValue('--tasse')) || 0 }
    }
    out.tassees = document.querySelectorAll('#calques .rangée.tassee').length
    return out
  }, ids)

/** Layer Select, lu au rendu. */
const popover = (page) =>
  page.evaluate(() => {
    const m = document.getElementById('layer-select')
    if (!m || getComputedStyle(m).display === 'none') return null
    const r = m.getBoundingClientRect()
    return {
      l: Math.round(r.left),
      t: Math.round(r.top),
      w: Math.round(r.width),
      r: Math.round(r.right),
      b: Math.round(r.bottom),
      titre: m.querySelector('.ls-titre')?.textContent ?? '',
      items: [...m.querySelectorAll('button')].map((b) => {
        const br = b.getBoundingClientRect()
        const cv = b.querySelector('canvas')?.getBoundingClientRect()
        return {
          id: Number(b.dataset.calque),
          nom: b.querySelector('.nom')?.textContent ?? '',
          h: Math.round(br.height),
          cv: cv ? [Math.round(cv.width), Math.round(cv.height)] : null,
          actif: b.classList.contains('actif'),
          x: br.left + br.width / 2,
          y: br.top + br.height / 2,
        }
      }),
    }
  })

/** L'élément sous un point est-il la toile ? (prémisse de tout geste de toile) */
const toileSous = (page, x, y) => page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.tagName === 'CANVAS', [x, y])

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('GESTES DE LA LISTE DES CALQUES — mini-rangée, pincer-fusionner, Layer Select (T11a)', async (j) => {
  /* ───────── 1. la mini-rangée ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '1. mini-rangée', async () => {
        const ids = await doc(page, 6)
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[5])
        await panneau(page)
        const voile = await couleurDe(page, '--accent-voile')
        // Un calque SEUL : L3 tenu, emmené sur L5.
        const e0 = await etat(page)
        const s = await boite(page, ids[2])
        const t = await boite(page, ids[4])
        await page.mouse.move(s.x, s.y)
        await page.mouse.down()
        await page.mouse.move(s.x, s.y + 12, { steps: 3 })
        const cx = s.x
        const cy = t.top + t.h * 0.25
        await page.mouse.move(cx, cy, { steps: 8 })
        await frame(page, 2)
        const f = await fantome(page)
        const source = await page.evaluate(() => {
          const e = document.querySelector('#calques .rangée.glisse')
          if (!e) return null
          const tr = getComputedStyle(e).transform
          return { echelle: tr === 'none' ? 1 : new DOMMatrixReadOnly(tr).a }
        })
        await page.mouse.up()
        await page.waitForTimeout(200)
        const e1 = await etat(page)
        const attenduW = Math.round(s.w * 0.6 * 10) / 10
        const attenduH = Math.round(s.h * 0.6 * 10) / 10
        j.cas('(M) le fantôme est la MINI-RANGÉE : réduit à 60 % (rangée ' + Math.round(s.w) + ' × ' + Math.round(s.h) + ' → ' + attenduW + ' × ' + attenduH + ')',
          'échelle 0,6 · boîte ±1,5 px', f,
          f.n === 1 && Math.abs(f.echelle - 0.6) < 0.01 && Math.abs(f.w - attenduW) <= 1.5 && Math.abs(f.h - attenduH) <= 1.5)
        // Le point tenu reste sous le curseur : (curseur − bord) = 0,6 × (prise − bord de la rangée).
        const priseX = s.x - s.left
        const priseY = s.y - s.top
        const ecart = f.n === 1 ? { x: Math.round((cx - f.l - 0.6 * priseX) * 10) / 10, y: Math.round((cy - f.t - 0.6 * priseY) * 10) / 10 } : null
        j.cas('(M) le point saisi reste SOUS le curseur (réduction autour de la prise)', '|écart| ≤ 1,5 px', ecart,
          ecart !== null && Math.abs(ecart.x) <= 1.5 && Math.abs(ecart.y) <= 1.5)
        j.cas('(M) un calque seul : AUCUNE pastille sur le fantôme', 'content none', f.pastille, f.n === 1 && f.pastille === 'none')
        j.cas('CONTRE-PREUVE — « pastille +N » lue sur le fantôme d’un calque SEUL', '"+…"', f.pastille, /^"\+\d+"$/.test(f.pastille ?? ''), { contrePreuve: true })
        j.cas('CONTRE-PREUVE — « réduit à 60 % » lu sur la rangée SOURCE (dimmée, en flux)', 'échelle 0,6', source, source !== null && Math.abs(source.echelle - 0.6) < 0.01, { contrePreuve: true })
        j.cas('(M) l’espace de dépôt est PLEIN : --accent-voile, sans pointillé', `fond ${voile} · bord none`, f.gap,
          f.gap !== null && f.gap.fond === voile && (f.gap.bord === 'none' || f.gap.bordL === '0px'))
        j.cas('(M) le dépôt se fait (la pile a changé, L3 n’est plus à sa place)', 'pile ≠', { avant: e0.pile, apres: e1.pile },
          e1.pile !== e0.pile && e1.n === e0.n)
        // Un LOT de trois : actif L6 + ⌘clic L2 et L4, L2 tenu.
        await cmdClic(page, ids[1])
        await cmdClic(page, ids[3])
        const e2 = await etat(page)
        if (e2.sec.split(',').length !== 2) throw new Error(`prémisse : secondaires = « ${e2.sec} »`)
        const s2 = await boite(page, ids[1])
        const haut = await page.evaluate(() => document.querySelector('#calques .rangées > .rangée[data-stack]').getBoundingClientRect().top)
        await page.mouse.move(s2.x, s2.y)
        await page.mouse.down()
        await page.mouse.move(s2.x, s2.y - 12, { steps: 3 })
        await page.mouse.move(s2.x, haut + 6, { steps: 10 })
        await frame(page, 2)
        const f2 = await fantome(page)
        await page.mouse.up()
        await page.waitForTimeout(200)
        const e3 = await etat(page)
        j.cas('(M) un LOT de 3 porte la pastille « +2 » (Ø 18 à l’œil : 30 px × 0,6)', '"+2" · hauteur 30px · échelle 0,6', f2,
          f2.n === 1 && f2.pastille === '"+2"' && f2.pastilleH === '30px' && Math.abs(f2.echelle - 0.6) < 0.01)
        j.cas('(M) le lot se dépose (la pile a changé, trois calques déplacés ensemble)', 'pile ≠ · même nombre', { avant: e2.pile, apres: e3.pile },
          e3.pile !== e2.pile && e3.n === e2.n)
        // Échap pendant le glisser : annulé (le geste de toujours), plus de fantôme.
        const e4 = await etat(page)
        const s3 = await boite(page, ids[0])
        await page.mouse.move(s3.x, s3.y)
        await page.mouse.down()
        await page.mouse.move(s3.x, s3.y - 60, { steps: 8 })
        await page.keyboard.press('Escape')
        await page.mouse.up()
        await page.waitForTimeout(150)
        const restes = await page.evaluate(() => document.querySelectorAll('#calques .drag-ghost, #calques .drop-gap').length)
        const e5 = await etat(page)
        j.cas('(M) Échap pendant le glisser : annulé, ni fantôme ni espace, pile intacte', '0 reste · pile =', { restes, pile: e5.pile === e4.pile }, restes === 0 && e5.pile === e4.pile)
      })
      j.cas('1 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 1 bis. palettes : le module partagé, fantôme NON réduit ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: 1470, h: 1400, query: '?seed=1' })
    try {
      await section(j, '1 bis. palettes', async () => {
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
        const cartes = await page.evaluate(() =>
          // « Défaut » ne se déplace pas : seules les palettes créées comptent.
          [...document.querySelectorAll('#selecteur-couleur .pal-rangées > .pal-carte')].filter((e) => e.querySelector('.nom')?.textContent !== 'Défaut').map((e) => {
            const n = e.querySelector('.nom').getBoundingClientRect()
            const r = e.getBoundingClientRect()
            return { x: n.left + Math.min(16, n.width / 2), y: n.top + n.height / 2, top: r.top, h: r.height }
          }))
        if (cartes.length < 3) throw new Error(`prémisse : ${cartes.length} cartes de palette`)
        const [a, , c] = cartes
        await page.mouse.move(a.x, a.y)
        await page.mouse.down()
        await page.mouse.move(a.x, a.y + 12, { steps: 3 })
        await page.mouse.move(a.x, c.top + c.h * 0.75, { steps: 8 })
        await frame(page, 2)
        const f = await fantome(page, '#selecteur-couleur')
        await page.mouse.up()
        await page.waitForTimeout(200)
        j.cas('(M) palettes (rowdrag partagé) : un fantôme, PAS réduit à 60 %', '1 fantôme · échelle ≠ 0,6', f, f.n === 1 && Math.abs(f.echelle - 0.6) > 0.05)
      })
      j.cas('1 bis · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 2. pincer pour fusionner ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '2. pincer-fusionner', async () => {
        const ids = await doc(page, 5)
        const [L1, L2, L3, L4] = ids
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), L2)
        await panneau(page)
        await cmdClic(page, L4)
        const e0 = await etat(page)
        if (e0.actif !== L2 || e0.sec !== String(L4)) throw new Error(`prémisse : actif ${e0.actif}, secondaires « ${e0.sec} »`)
        const p = await boite(page, L3)
        // Pincement COURT (24 < 60) : rien.
        await pincer(cdp, p.x, p.y, 6, 4)
        const court = await tassement(page, [L2, L4])
        await page.waitForTimeout(350)
        const e1 = await etat(page)
        const rendu = await tassement(page, [L2, L4])
        j.cas('(F) pincement COURT : les rangées se tassent un peu, puis reviennent ; aucune fusion', 'tassées pendant · 0 après · doc =',
          { pendant: court, apres: rendu.tassees, n: e1.n, histo: e1.histo - e0.histo },
          court[L2]?.tassee === true && court[L2]?.prete === false && rendu.tassees === 0 && e1.n === e0.n && e1.histo === e0.histo)
        j.cas('CONTRE-PREUVE — « fusion faite » lue après le pincement court', 'un calque de moins', e1.n, e1.n === e0.n - 1, { contrePreuve: true })
        // Pincé jusqu'au seuil puis ÉCARTÉ (72 → 36) : rien.
        await pincer(cdp, p.x, p.y, 6, 12)
        const pret = await tassement(page, [L2, L4])
        await pincer(cdp, p.x, p.y, -6, 6)
        const rendu2 = await tassement(page, [L2, L4])
        await page.waitForTimeout(350)
        const e2 = await etat(page)
        j.cas('(F) pincé jusqu’au seuil (« prêtes ») puis ÉCARTÉ sous le seuil : rien', 'prêtes · puis non · doc =',
          { pret: pret[L2]?.prete, apres: rendu2[L2]?.prete, n: e2.n, histo: e2.histo - e0.histo },
          pret[L2]?.prete === true && rendu2[L2]?.prete === false && e2.n === e0.n && e2.histo === e0.histo)
        // Molette à CRANS tenue avec ctrl : pas un pincement.
        await pincer(cdp, p.x, p.y, 100, 1)
        await page.waitForTimeout(350)
        const e3 = await etat(page)
        j.cas('(F) molette À CRANS (ctrl + 100) : pas un pincement, rien', 'doc =', { n: e3.n, histo: e3.histo - e0.histo }, e3.n === e0.n && e3.histo === e0.histo)
        // Échap au milieu d'un pincement complet : annulé, le panneau reste.
        await pincer(cdp, p.x, p.y, 6, 15)
        await page.keyboard.press('Escape')
        const apresEchap = await tassement(page, [L2, L4])
        await page.waitForTimeout(350)
        const e4 = await etat(page)
        j.cas('(F) Échap pendant le pincement : annulé, rangées rendues, panneau ouvert, sélection gardée', 'doc = · 0 tassée · panneau · sec',
          { n: e4.n, tassees: apresEchap.tassees, panneau: e4.panneau, sec: e4.sec },
          e4.n === e0.n && e4.histo === e0.histo && apresEchap.tassees === 0 && e4.panneau && e4.sec === String(L4))
        // Le pincement COMPLET : tassement l'un vers l'autre, puis fusion.
        await pincer(cdp, p.x, p.y, 6, 15)
        const plein = await tassement(page, [L2, L4])
        await page.waitForTimeout(350)
        const e5 = await etat(page)
        // L4 est AU-DESSUS de L2 dans la liste : il descend (dy > 0), L2 monte (dy < 0), de la même course.
        j.cas('(F) pincement complet : L4 (au-dessus) descend, L2 monte, de la même course ; « prêtes »', 'dy(L4) > 0 · dy(L2) < 0 · |égaux| · prêtes', plein,
          plein[L4]?.dy > 20 && plein[L2]?.dy < -20 && Math.abs(plein[L4].dy + plein[L2].dy) <= 1 && plein[L4].prete && plein[L2].prete)
        const restants = e5.pile.split(',').map(Number)
        j.cas('(F) la fin du geste FUSIONNE (« Fusionner » du menu de lot) : un calque de moins, L4 versé dans L2, un pas d’historique', 'n − 1 · L2 reste · L4 parti · +1 pas',
          { n: e5.n, pile: e5.pile, histo: e5.histo - e0.histo },
          e5.n === e0.n - 1 && restants.includes(L2) && !restants.includes(L4) && e5.histo === e0.histo + 1 && restants.includes(L1) && restants.includes(L3))
        await page.keyboard.press('Meta+z')
        await page.waitForTimeout(150)
        const e6 = await etat(page)
        j.cas('(F) ⌘Z défait la fusion (pile d’avant)', 'pile = avant', { pile: e6.pile }, e6.pile === e0.pile)
        // La liste REFAITE pendant le pincement (une opération de calque) : annulé, sans fusion.
        const e6b = await etat(page)
        await pincer(cdp, p.x, p.y, 6, 15)
        await page.evaluate((x) => window.__encre.layerHooks.onRename(x, 'L5 bis'), ids[4])
        await page.waitForTimeout(350)
        const e6c = await etat(page)
        const restesT = await page.evaluate(() => document.querySelectorAll('#calques .rangée.tassee').length)
        j.cas('(F) la liste REFAITE pendant le pincement (renommage) : pincement annulé, AUCUNE fusion', 'n = · 0 tassée', { n: e6c.n, avant: e6b.n, tassees: restesT },
          e6c.n === e6b.n && restesT === 0)
        // Un seul calque choisi : rien, et on le dit.
        await page.evaluate((x) => { window.__encre.stack.secondary.clear(); window.__encre.layerHooks.onActivate(x) }, L3)
        await frame(page, 2)
        const e7 = await etat(page)
        const p2 = await boite(page, L3)
        await pincer(cdp, p2.x, p2.y, 6, 15)
        await page.waitForTimeout(350)
        const e8 = await etat(page)
        j.cas('(F) un SEUL calque choisi : aucune fusion, et un message le dit', 'doc = · toast « au moins deux »', { n: e8.n, toast: e8.toast },
          e8.n === e7.n && e8.histo === e7.histo && /au moins deux/.test(e8.toast))
        // Sur la TOILE, ctrl + molette reste le zoom (aucune fusion).
        await page.evaluate((x) => window.__encre.stack.secondary.add(x), L1)
        const z0 = await page.evaluate(() => window.__encre.camera?.zoom ?? null)
        await pincer(cdp, 700, 420, 6, 15)
        await page.waitForTimeout(350)
        const z1 = await page.evaluate(() => window.__encre.camera?.zoom ?? null)
        const e9 = await etat(page)
        j.cas('(F) le même pincement SUR LA TOILE : zoom, aucune fusion', 'zoom ≠ · n =', { z0, z1, n: e9.n }, e9.n === e8.n && z0 !== null && z1 !== z0)
      })
      j.cas('2 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 3. Layer Select ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '3. Layer Select', async () => {
        const ids = await doc(page, 4)
        const [L1, L2, L3, L4] = ids
        await panneau(page, false)
        const A = [560, 420]
        const B = [820, 300]
        const D = [660, 600]
        const C = [W - 70, H - 140]
        for (const [x, y] of [A, B, D, C]) if (!(await toileSous(page, x, y))) throw new Error(`prémisse : pas de toile sous (${x}, ${y})`)
        // Le vide d'abord (le semis ne doit rien avoir là) : message, pas de popover.
        await page.mouse.click(D[0], D[1], { button: 'right' })
        await page.waitForTimeout(80)
        const vide = await popover(page)
        const ev = await etat(page)
        j.cas('(S) clic droit dans le VIDE : pas de popover, un message le dit', 'aucun popover · « Aucun calque »', { vide, toast: ev.toast },
          vide === null && /Aucun calque visible sous le curseur/.test(ev.toast))
        // Les traits : L1 et L3 croisés en A (L3 verrouillé ensuite), L4 en A puis masqué, L2 en B et en C.
        const tracer = async (id, pts) => {
          await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), id)
          await geste(cdp, pts)
          await frame(page, 2)
        }
        await tracer(L1, segment(A[0] - 60, A[1], A[0] + 60, A[1]))
        await tracer(L3, segment(A[0], A[1] - 60, A[0], A[1] + 60))
        await tracer(L4, segment(A[0] - 40, A[1] - 40, A[0] + 40, A[1] + 40))
        await tracer(L2, segment(B[0] - 40, B[1], B[0] + 40, B[1]))
        await tracer(L2, segment(C[0] - 30, C[1], C[0] + 30, C[1]))
        await page.evaluate(([l3, l4]) => {
          const E = window.__encre
          E.layerHooks.onToggleVisible(l4)
          E.layerHooks.onLayerLock(l3)
        }, [L3, L4])
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), L2)
        await page.evaluate((x) => window.__encre.stack.secondary.add(x), L4)
        await frame(page, 2)
        const e0 = await etat(page)
        // Clic droit en A.
        await page.mouse.click(A[0], A[1], { button: 'right' })
        await page.waitForTimeout(80)
        const pop = await popover(page)
        const ordre = pop?.items.map((i) => i.id) ?? null
        j.cas('(S) clic droit en A : popover, les calques VISIBLES sous le curseur, du DESSUS vers le dessous (L3 verrouillé compris, L4 masqué exclu)',
          `[L3, L1] = [${L3}, ${L1}]`, { ordre, titre: pop?.titre }, ordre !== null && ordre.join(',') === `${L3},${L1}` && /2 calques/.test(pop.titre))
        j.cas('CONTRE-PREUVE — « ordre du dessus » lu à l’envers', `[${L1}, ${L3}]`, ordre, ordre !== null && ordre.join(',') === `${L1},${L3}`, { contrePreuve: true })
        j.cas('(S) popover 220 posé AU POINT, rangées 40, vignettes 44 × 28, noms', 'l = x · t = y · w 220 · h 40 · 44×28',
          pop === null ? null : { l: pop.l, t: pop.t, w: pop.w, items: pop.items.map((i) => [i.nom, i.h, i.cv]) },
          pop !== null && Math.abs(pop.l - A[0]) <= 1 && Math.abs(pop.t - A[1]) <= 1 && pop.w === 220 &&
            pop.items.every((i) => i.h === 40 && i.cv?.[0] === 44 && i.cv?.[1] === 28) && pop.items[0].nom === 'L3' && pop.items[1].nom === 'L1')
        j.cas('(S) le calque actif (L2) n’est pas sous le curseur : aucune rangée en aplat actif', 'aucun actif', pop?.items.map((i) => i.actif), pop !== null && pop.items.every((i) => !i.actif))
        // Choisir L1.
        const cible = pop.items.find((i) => i.id === L1)
        await page.mouse.click(cible.x, cible.y)
        await page.waitForTimeout(100)
        const e1 = await etat(page)
        const apres = await popover(page)
        j.cas('(S) clic sur L1 : L1 devient ACTIF, sélection multiple quittée, popover refermé, aucun trait', 'actif L1 · sec vide · fermé · traits =',
          { actif: e1.actif, sec: e1.sec, ouvert: apres !== null, traits: e1.traits - e0.traits },
          e1.actif === L1 && e1.sec === '' && apres === null && e1.traits === e0.traits)
        // Au CLAVIER : rangée atteinte (focus), Entrée = la choisir.
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), L2)
        await page.mouse.click(A[0], A[1], { button: 'right' })
        await page.waitForTimeout(80)
        await page.focus(`#layer-select button[data-calque="${L3}"]`)
        await page.keyboard.press('ArrowDown')
        const focusL1 = await page.evaluate(() => document.activeElement?.dataset?.calque ?? null)
        await page.keyboard.press('Enter')
        await page.waitForTimeout(100)
        const ek = await etat(page)
        j.cas('(S) au CLAVIER : ↓ passe à L1, Entrée le rend actif et referme', 'focus L1 · actif L1 · fermé', { focus: focusL1, actif: ek.actif, ouvert: (await popover(page)) !== null },
          focusL1 === String(L1) && ek.actif === L1 && (await popover(page)) === null)
        // Un posé sur la toile REFERME sans dessiner.
        await page.mouse.click(A[0], A[1], { button: 'right' })
        await page.waitForTimeout(80)
        const rouvert = await popover(page)
        const ouvertActif = rouvert?.items.find((i) => i.id === L1)?.actif
        const e2 = await etat(page)
        await page.mouse.click(D[0], D[1])
        await page.waitForTimeout(150)
        const e3 = await etat(page)
        const ferme = await popover(page)
        j.cas('(S) rouvert, l’actif (L1) y est en aplat ; un posé sur la TOILE le referme SANS dessiner', 'L1 actif dans la liste · fermé · traits = · actif =',
          { ouvertActif, ferme: ferme === null, traits: e3.traits - e2.traits, actif: e3.actif },
          rouvert !== null && ouvertActif === true && ferme === null && e3.traits === e2.traits && e3.actif === L1)
        // Contre-preuve : le même posé, popover FERMÉ, dessine.
        await page.mouse.click(D[0], D[1])
        await page.waitForTimeout(150)
        const e4 = await etat(page)
        j.cas('CONTRE-PREUVE — « aucun trait » lu sur un posé de toile SANS popover ouvert', 'traits =', e4.traits - e3.traits, e4.traits === e3.traits, { contrePreuve: true })
        await page.keyboard.press('Meta+z')
        await page.waitForTimeout(120)
        // Échap : referme et RIEN d'autre (le panneau Calques reste ouvert).
        await panneau(page, true)
        await page.mouse.click(A[0], A[1], { button: 'right' })
        await page.waitForTimeout(80)
        const avantEchap = await popover(page)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(80)
        const e5 = await etat(page)
        const apresEchap = await popover(page)
        j.cas('(S) Échap : popover refermé, le panneau Calques RESTE ouvert', 'ouvert puis fermé · panneau ouvert', { avant: avantEchap !== null, apres: apresEchap !== null, panneau: e5.panneau },
          avantEchap !== null && apresEchap === null && e5.panneau)
        await panneau(page, false)
        // Au bord de la fenêtre : borné dedans.
        await page.mouse.click(C[0], C[1], { button: 'right' })
        await page.waitForTimeout(80)
        const bord = await popover(page)
        j.cas('(S) clic droit près du coin bas-droit : le popover reste DANS la fenêtre (marge 8)', `r ≤ ${W - 8} · b ≤ ${H - 8}`, bord === null ? null : { r: bord.r, b: bord.b, items: bord.items.map((i) => i.id) },
          bord !== null && bord.r <= W - 8 && bord.b <= H - 8 && bord.items.length === 1 && bord.items[0].id === L2)
        await page.keyboard.press('Escape')
        // Un geste EN COURS n'est pas interrompu par le clic droit.
        await page.evaluate(() => {
          window.__banc_cm = 0
          document.addEventListener('contextmenu', () => window.__banc_cm++, true)
        })
        await geste(cdp, segment(B[0] - 40, B[1] + 60, B[0] + 40, B[1] + 60), { sansRelache: true })
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: A[0], y: A[1], button: 'right', buttons: 3, clickCount: 1, pointerType: 'mouse' })
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: A[0], y: A[1], button: 'right', buttons: 1, clickCount: 1, pointerType: 'mouse' })
        await page.waitForTimeout(60)
        const pendant = await popover(page)
        const cm = await page.evaluate(() => window.__banc_cm)
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: B[0] + 40, y: B[1] + 60, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen' })
        await page.waitForTimeout(100)
        if (cm === 0) j.nonJoue('(S) clic droit PENDANT un trait : pas de popover', 'CDP n’a émis aucun contextmenu pendant le geste tenu — à rejouer à la main (stylet posé, clic droit)')
        else j.cas('(S) clic droit PENDANT un trait : pas de popover (le geste n’est pas interrompu)', 'aucun popover', { pendant, cm }, pendant === null)
      })
      j.cas('3 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
