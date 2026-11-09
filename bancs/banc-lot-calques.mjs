/**
 * BANC « MENU DE LOT, FUSION DE LOT, APLATIR » (bloc 7, Calques T6 — A1, A6).
 *
 * LE GESTE PROCREATE. Le chevron du titre « Calques » ouvre le menu « Layers » :
 * Tout sélectionner / Tout désélectionner · Grouper · Fusionner · Dupliquer ·
 * Supprimer, appliqués à la SÉLECTION (le calque actif et ses secondaires). Le
 * menu d'un groupe gagne « Aplatir » (Flatten) : le groupe devient UN calque.
 * Sur la base (7950a46), le chevron ne fait que désélectionner, il n'y a ni
 * menu, ni fusion de lot, ni Aplatir : les lignes (M), (F), (E), (C), (B), (L),
 * (R), (A), (N), (D) y rougissent.
 *
 * LE CONTRAT DE LA FUSION DE LOT : « Fusionner vers le bas » appliqué en chaîne
 * — même rendu, mêmes refus — mais en UN pas d'annulation, sans fusion à moitié
 * faite quand un pas refuse, et sans recopier les traits du sommet N − 1 fois.
 *
 * L'ORACLE EST LA CAPTURE D'ÉCRAN (ce que l'artiste voit), décodée dans la page,
 * sur la fenêtre de mesure de `banc:fusion-bas` (loin du panneau et du toast),
 * avec ses DEUX critères mesurés là-bas :
 *  - sans fusion (refus, ⌘Z, ⇧⌘Z) : STRICT, écart max ≤ 3/255 ;
 *  - après une fusion : AU LISSAGE PRÈS, ≤ 32 px changés et moyenne ≤ 0,02/255
 *    (le MSAA résout ensemble des bords qu'il résolvait calque par calque ; un
 *    défaut visé change des milliers de pixels).
 * Le calque du semis RESTE sous le lot (jamais fusionné) : on reste dans le
 * chemin composite, celui des calques (fusionner jusqu'à UN calque bascule au
 * chemin direct, qui lisse autrement les bouts ronds — `banc:fusion-bas` N0).
 *
 * LA SCÈNE (F) éprouve chaque mécanique de la chaîne : quatre calques encrés de
 * quatre couleurs qui se croisent ; L3 à la brosse à 50 % (encre translucide,
 * croisée) ; L4 porte une entaille de GOMME PIXEL qui traverse l'encre des trois
 * autres (le plancher d'A40 : elle ne mord que l'encre venue avec elle). Puis,
 * SUR LA MÊME SCÈNE (⌘Z entre les deux — deux tracés d'une même scène diffèrent
 * aux bouts ronds, on ne compare jamais deux scènes), la chaîne de « Fusionner
 * vers le bas » : le lot doit rendre EXACTEMENT ce qu'elle rend. La scène (E)
 * fait de même pour l'ÉCRÊTAGE cuit (deux calques écrêtés), dont le rendu n'est
 * pas celui d'avant au lissage près — le masque se résout au bord du calque, le
 * verrou alpha trait par trait, préexistant — et se juge donc à l'équivalence.
 * Hors scène (constat A62) : un trait posé SOUS Verrou alpha — refusé depuis la
 * tranche A (`banc:a62-refus`).
 *
 * CONTRE-PREUVES (leçon n°95) : L3 masqué EN DIRECT est vu comme un changement
 * (l'oracle n'est pas aveugle) ; la chaîne de « Fusionner vers le bas » laisse
 * trois pas d'annulation (un ⌘Z n'en défait qu'un) ; la chaîne NAÏVE sur un lot
 * dont le dernier pas refuse laisse une fusion à moitié faite (que le jugement
 * préalable évite).
 *
 *   ENCRE_URL=http://127.0.0.1:<port> npm run banc:lot-calques
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger, reglerOpacite, reglerTaille } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'
const W = 1280, H = 800
/** `?seed=1` COUPE la persistance (main.ts) — son trait est hors de la fenêtre. */
const QUERY = '?seed=1'
/** La fenêtre de mesure de `banc:fusion-bas`. */
const FEN = { x: 380, y: 250, width: 520, height: 310 }
const TAILLE = 25
const TOL = 3
const SEUIL_PX = 8
const PX_LISSAGE = 32
const MOY_LISSAGE = 0.02
const FONDU_MS = 450
const TITRE_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'

/** Les barres de chaque calque (px écran), et sa couleur (touche de palette). */
const L1 = { touche: '3', barres: [[400, 330, 880, 330], [400, 470, 880, 470]] }
const L2 = { touche: '5', barres: [[520, 270, 520, 540], [760, 270, 760, 540]] }
const L3 = { touche: '2', barres: [[470, 290, 820, 540]], opacite: 0.5 }
const L4 = { touche: '4', barres: [[430, 520, 860, 300]] }
/** L'entaille de gomme pixel posée DANS L4, qui traverse l'encre de tous. */
const ENTAILLE = [640, 260, 640, 545]

/* ───────────────────────────── outillage ───────────────────────────── */

const E = (page, fn, arg) => page.evaluate(fn, arg)

async function tracer(page, cdp, [x0, y0, x1, y1]) {
  const pts = segment(x0, y0, x1, y1, 24, 0.5)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
}

async function capture(page, cdp) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1240, y: 780, button: 'none', buttons: 0, pointerType: 'mouse' })
  await page.waitForTimeout(FONDU_MS)
  await frame(page, 4)
  const png = await page.screenshot({ type: 'png', clip: FEN })
  const b64 = await page.evaluate(async ([src, w, h]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, w, h)
    const d = ctx.getImageData(0, 0, w, h).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000))
    return btoa(s)
  }, [png.toString('base64'), FEN.width, FEN.height])
  return Buffer.from(b64, 'base64')
}

function ecart(a, b) {
  let max = 0, somme = 0, px = 0
  for (let i = 0; i < a.length; i += 4) {
    let m = 0
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a[i + c] - b[i + c])
      somme += d
      if (d > m) m = d
    }
    if (m > max) max = m
    if (m > SEUIL_PX) px++
  }
  return { max, moy: Math.round((somme / ((a.length / 4) * 3)) * 1000) / 1000, px }
}
const strict = (e) => e.max <= TOL
const auLissagePres = (e) => e.px <= PX_LISSAGE && e.moy <= MOY_LISSAGE
const fmt = (e) => `max ${e.max}/255 · moy ${e.moy}/255 · ${e.px} px changés`

/** Le DOCUMENT : calques (bas → haut), groupes, traits vivants, sélection. */
const doc = (page) => E(page, () => {
  const X = window.__encre
  return {
    calques: X.stack.layers().map((l) => ({ id: l.id, nom: l.name, opacite: l.opacity, mode: l.blend, visible: l.visible, clip: l.clip === true, groupe: l.groupId ?? null })),
    groupes: X.stack.groupsList().map((g) => ({ id: g.id, nom: g.name, visible: g.visible })),
    traits: X.strokes.filter((s) => !s.deleted).map((s) => [s.id, s.layerId, s.order, s.erase]),
    actif: X.stack.activeId,
    secondaires: [...X.stack.secondary].sort((a, b) => a - b),
  }
})
const memeDoc = (a, b) => JSON.stringify([a.calques, a.groupes, a.traits]) === JSON.stringify([b.calques, b.groupes, b.traits])
const encreDe = (d, lid) => d.traits.filter((t) => t[1] === lid && !t[3]).length

async function raccourci(page, k) {
  await E(page, () => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}
const annuler = (page) => raccourci(page, 'Meta+z')
const retablir = (page) => raccourci(page, 'Meta+Shift+z')

const ouvertCalques = (page) => E(page, () => document.getElementById('calques').classList.contains('ouvert'))
async function panneau(page, veut) {
  for (let i = 0; i < 3 && (await ouvertCalques(page)) !== veut; i++) {
    await page.click('#btn-calques')
    await page.waitForTimeout(160)
  }
  await frame(page, 2)
}
const rangee = (page, id) => E(page, (x) => `#calques .rangée[data-stack="${window.__encre.stack.orderIndex(x)}"]:not(.groupe)`, id)
/** La sélection PAR LE PANNEAU : un clic sur la première rangée, ⌘clic sur les autres. */
async function selectionner(page, ids) {
  await panneau(page, true)
  await page.click(await rangee(page, ids[0]))
  await page.waitForTimeout(150)
  // Le clic sur le calque DÉJÀ actif ouvre son menu (T2) : Échap le referme.
  if (await E(page, () => document.getElementById('calque-menu').style.display === 'block')) await page.keyboard.press('Escape')
  for (const id of ids.slice(1)) {
    await page.click(await rangee(page, id), { modifiers: ['Meta'] })
    await page.waitForTimeout(120)
  }
}
const menuLot = (page) => E(page, () => {
  const m = document.getElementById('lot-menu')
  if (m === null) return null
  const r = m.getBoundingClientRect()
  return {
    ouvert: m.style.display === 'block' && m.getClientRects().length > 0,
    boite: { haut: r.top, gauche: r.left, droite: r.right },
    pointe: m.dataset.pointe ?? null,
    entrees: [...m.querySelectorAll('button')].map((b) => ({ t: b.querySelector('.lib')?.textContent ?? b.textContent, grise: b.disabled, titre: b.title, danger: b.classList.contains('danger'), icone: b.querySelector('svg') !== null })),
    filets: m.querySelectorAll('.filet').length,
  }
})
async function ouvrirMenuLot(page) {
  await panneau(page, true)
  await page.click('#calques .entete .lot')
  await page.waitForTimeout(150)
}
/** Clique une entrée du menu de lot par son libellé ; rend le toast éventuel. */
async function entreeLot(page, debut) {
  if (!(await menuLot(page))?.ouvert) await ouvrirMenuLot(page)
  await E(page, () => { document.getElementById('toast').textContent = '' })
  const b = page.locator('#lot-menu button', { hasText: debut }).first()
  await b.click()
  await page.waitForTimeout(250)
  await frame(page, 2)
  return E(page, () => { const t = document.getElementById('toast'); return t.classList.contains('visible') ? t.textContent : '' })
}

/** Gomme pixel par son VRAI bouton (popover rouvert par un second tap). */
async function gommePixel(page) {
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_PIXEL}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
}

/**
 * La scène : sur le calque du semis, un calque neuf par entrée de `calques`
 * (ses barres, sa couleur, l'opacité de brosse éventuelle), puis les réglages
 * de calque par les commandes du panneau (`layerHooks`). Rend les ids, bas → haut.
 */
async function scene(page, cdp, calques, o = {}) {
  await recharger(page, { query: QUERY })
  await panneau(page, false)
  await choisirOutil(page, 'technique')
  await reglerTaille(page, TAILLE)
  await reglerOpacite(page, 1)
  const ids = []
  for (const c of calques) {
    await E(page, () => window.__encre.layerHooks.onAdd())
    ids.push(await E(page, () => window.__encre.stack.activeId))
    await reglerOpacite(page, c.opacite ?? 1)
    await E(page, () => document.activeElement?.blur())
    await page.keyboard.press(c.touche)
    for (const b of c.barres) await tracer(page, cdp, b)
    if (c.entaille) {
      await gommePixel(page)
      await tracer(page, cdp, c.entaille)
      await choisirOutil(page, 'technique')
    }
  }
  await reglerOpacite(page, 1)
  if (o.clip !== undefined) await E(page, (id) => window.__encre.layerHooks.onClip(id), ids[o.clip])
  if (o.opacite) await E(page, ([id, v]) => window.__encre.layerHooks.onOpacityCommit(id, 1, v), [ids[o.opacite[0]], o.opacite[1]])
  if (o.verrou !== undefined) await E(page, (id) => window.__encre.layerHooks.onLayerLock(id), ids[o.verrou])
  if (o.groupe) {
    await E(page, ([m, masque]) => {
      const Hk = window.__encre.layerHooks
      Hk.onGroupCreate(m)
      if (masque) Hk.onGroupToggleVisible(window.__encre.stack.groupOf(m[0]).id)
    }, [o.groupe.map((k) => ids[k]), o.groupeMasque === true])
  }
  await frame(page, 3)
  return ids
}

const SCENE_F = [L1, L2, L3, { ...L4, entaille: ENTAILLE }]

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('MENU DE LOT, FUSION DE LOT, APLATIR (bloc 7, Calques T6)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: QUERY })
  const section = async (nom, fn) => {
    try {
      await fn()
    } catch (e) {
      j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
    }
  }
  try {
    /* ── (M) le menu ── */
    await section('(M) le menu', async () => {
      const ids = await scene(page, cdp, [L1, L2])
      await panneau(page, true)
      const sansPilule = await E(page, () => [...document.querySelectorAll('#calques .entete button')].every((b) => b.textContent !== 'Grouper'))
      const chevron = await E(page, () => { const b = document.querySelector('#calques .entete .lot'); const r = b.getBoundingClientRect(); return { actif: !b.disabled, bas: r.bottom, cx: r.x + r.width / 2, popup: b.getAttribute('aria-haspopup') } })
      j.cas('(M) sans sélection multiple, le chevron est CLIQUABLE (il ouvre le menu) ; plus de pilule « Grouper »', 'actif · aria-haspopup menu · pas de pilule', { ...chevron, sansPilule },
        chevron.actif && chevron.popup === 'menu' && sansPilule)
      await ouvrirMenuLot(page)
      let m = await menuLot(page)
      const ordre = m?.entrees.map((e) => e.t)
      j.cas('(M) le chevron ouvre le menu de lot, DESSOUS, pointe vers lui', 'ouvert · haut ≥ bas du chevron · pointe haut',
        m && { ouvert: m.ouvert, haut: Math.round(m.boite.haut), basChevron: Math.round(chevron.bas), pointe: m.pointe },
        m !== null && m.ouvert && m.boite.haut >= chevron.bas && m.pointe === 'haut')
      j.cas('(M) ordre Procreate, icône au trait sur chaque entrée, destructif en rouge en dernier', 'Tout sélectionner · Grouper · Fusionner · Dupliquer · Supprimer ; 3 filets',
        { ordre, icones: m?.entrees.every((e) => e.icone), danger: m?.entrees.map((e) => e.danger), filets: m?.filets },
        JSON.stringify(ordre) === JSON.stringify(['Tout sélectionner', 'Grouper', 'Fusionner', 'Dupliquer', 'Supprimer']) &&
          m.entrees.every((e) => e.icone) && m.entrees[4].danger && m.entrees.slice(0, 4).every((e) => !e.danger) && m.filets === 3)
      const g = m?.entrees.find((e) => e.t === 'Grouper')
      const f = m?.entrees.find((e) => e.t === 'Fusionner')
      j.cas('(M) un seul calque choisi : Grouper et Fusionner GRISÉS, et leur infobulle dit comment en choisir deux', 'grisés · « au moins deux calques »', { grouper: g, fusionner: f },
        g?.grise && f?.grise && /au moins deux calques/.test(g.titre) && /au moins deux calques/.test(f.titre))
      await entreeLot(page, 'Tout sélectionner')
      let d = await doc(page)
      const texte = await page.textContent('#calques .entete .lot')
      j.cas('(M) « Tout sélectionner » : tous les calques choisis, le chevron le CHIFFRE', `${d.calques.length - 1} secondaires · « ${d.calques.length} »`, { sec: d.secondaires.length, chevron: texte, menuFerme: !(await menuLot(page)).ouvert },
        d.secondaires.length === d.calques.length - 1 && texte === String(d.calques.length) && !(await menuLot(page)).ouvert)
      await ouvrirMenuLot(page)
      m = await menuLot(page)
      j.cas('(M) en sélection multiple, la première entrée devient « Tout désélectionner » (la SORTIE)', 'Tout désélectionner · Grouper et Fusionner actifs',
        m?.entrees.map((e) => `${e.t}${e.grise ? ' (grisé)' : ''}`), m?.entrees[0].t === 'Tout désélectionner' && !m.entrees[1].grise && !m.entrees[2].grise)
      await entreeLot(page, 'Tout désélectionner')
      d = await doc(page)
      j.cas('(M) « Tout désélectionner » : plus aucun secondaire, le chevron regrisé', '0 · glyphe', { sec: d.secondaires.length, multi: await E(page, () => document.querySelector('#calques .entete .lot').classList.contains('multi')) },
        d.secondaires.length === 0 && !(await E(page, () => document.querySelector('#calques .entete .lot').classList.contains('multi'))))
      // Les portes de sortie : Échap, re-clic du chevron, clic dans le panneau, repli du panneau.
      await ouvrirMenuLot(page)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
      const apresEchap = { menu: (await menuLot(page)).ouvert, panneau: await ouvertCalques(page) }
      await ouvrirMenuLot(page)
      await page.click('#calques .entete .lot')
      await page.waitForTimeout(150)
      const apresReclic = (await menuLot(page)).ouvert
      await ouvrirMenuLot(page)
      // Le menu couvre le début des rangées (comme celui de Procreate) : le clic
      // tombe sur la part de la rangée qu'il laisse voir, juste à sa droite.
      const pt = await E(page, (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); const m = document.getElementById('lot-menu').getBoundingClientRect(); return { x: m.right + 16, y: r.top + r.height / 2 } }, await rangee(page, ids[0]))
      const sur = await E(page, ([x, y]) => document.elementFromPoint(x, y)?.closest('.rangée') !== null, [pt.x, pt.y])
      if (!sur) throw new Error('aucune part de la rangée visible à droite du menu')
      await page.mouse.click(pt.x, pt.y)
      await page.waitForTimeout(150)
      const apresRangee = (await menuLot(page)).ouvert
      if (await E(page, () => document.getElementById('calque-menu').style.display === 'block')) await page.keyboard.press('Escape')
      await ouvrirMenuLot(page)
      await page.click('#btn-calques')
      await page.waitForTimeout(200)
      const apresRepli = (await menuLot(page)).ouvert
      j.cas('(M) Échap (le panneau reste), re-clic du chevron, clic sur une rangée, repli du panneau : le menu se ferme', 'fermé ×4 · panneau ouvert après Échap',
        { apresEchap, apresReclic, apresRangee, apresRepli }, !apresEchap.menu && apresEchap.panneau && !apresReclic && !apresRangee && !apresRepli)
    })

    /* ── (F) la fusion de lot : l'oracle ── */
    await section('(F) fusion de lot', async () => {
      const ids = await scene(page, cdp, SCENE_F)
      const avant = await capture(page, cdp)
      const docAvant = await doc(page)
      const encreTotale = ids.reduce((n, id) => n + encreDe(docAvant, id), 0)
      j.cas('(F) prémisse : quatre calques encrés au-dessus du semis, encre translucide dans L3, une entaille de gomme dans L4', '5 calques · 1 gomme · L3 translucide',
        { calques: docAvant.calques.length, gommes: docAvant.traits.filter((t) => t[1] === ids[3] && t[3]).length, encre: ids.map((id) => encreDe(docAvant, id)), alphaL3: await E(page, (id) => window.__encre.strokes.find((s) => s.layerId === id && !s.deleted)?.alpha, ids[2]) },
        docAvant.calques.length === 5 && docAvant.traits.some((t) => t[1] === ids[3] && t[3]) && ids.every((id) => encreDe(docAvant, id) > 0) &&
          (await E(page, (id) => window.__encre.strokes.find((s) => s.layerId === id && !s.deleted)?.alpha, ids[2])) < 1)
      // CONTRE-PREUVE : L3 masqué en direct, l'oracle le voit.
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), ids[2])
      const sansL3 = await capture(page, cdp)
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), ids[2])
      const eCp = ecart(avant, sansL3)
      j.cas('CONTRE-PREUVE — L3 masqué EN DIRECT, lu « identique au lissage près »', 'identique', fmt(eCp), auLissagePres(eCp), { contrePreuve: true })
      await selectionner(page, ids)
      const t0 = Date.now()
      const toast = await entreeLot(page, 'Fusionner')
      const ms = Date.now() - t0
      await panneau(page, false)
      const apres = await capture(page, cdp)
      const docApres = await doc(page)
      const e = ecart(avant, apres)
      j.cas('(F) « Fusionner » : les quatre versés dans le PLUS BAS, le semis intact, la sélection vidée, L1 actif', `2 calques · L1 garde ${encreTotale} traits d’encre · actif L1`,
        { calques: docApres.calques.map((c) => c.id), encre: encreDe(docApres, ids[0]), actif: docApres.actif, sec: docApres.secondaires.length, toast, ms },
        docApres.calques.length === 2 && docApres.calques[1].id === ids[0] && encreDe(docApres, ids[0]) === encreTotale && docApres.actif === ids[0] && docApres.secondaires.length === 0 && toast === '')
      j.cas('(F) le RENDU est celui d’avant, au lissage près (couleurs croisées, encre translucide, gomme d’un seul calque)', `≤ ${PX_LISSAGE} px · moy ≤ ${MOY_LISSAGE}`, fmt(e), auLissagePres(e))
      await annuler(page)
      const annule = await capture(page, cdp)
      const docAnnule = await doc(page)
      const eA = ecart(avant, annule)
      j.cas('(F) UN ⌘Z rend les quatre calques (ids, ordre, réglages, traits) et le rendu d’avant au pixel', `document identique · max ≤ ${TOL}/255`,
        `${memeDoc(docAvant, docAnnule) ? 'document identique' : 'document DIFFÉRENT'} · ${fmt(eA)}`, memeDoc(docAvant, docAnnule) && strict(eA))
      // L'ÉQUIVALENCE, sur LA MÊME scène (deux tracés d'une même scène diffèrent
      // aux bouts ronds : on ne compare jamais deux scènes) : la chaîne de
      // « Fusionner vers le bas » du haut vers le bas, après ce ⌘Z.
      await E(page, (x) => { const Hk = window.__encre.layerHooks; for (let k = x.length - 1; k >= 1; k--) Hk.onMergeDown(x[k]) }, ids)
      const chaine = await capture(page, cdp)
      const eq = ecart(apres, chaine)
      j.cas('(F) le lot rend EXACTEMENT ce que rend la chaîne de « Fusionner vers le bas » (même scène)', `strict, max ≤ ${TOL}/255`, fmt(eq), strict(eq) && (await doc(page)).calques.length === 2)
      // CONTRE-PREUVE : la chaîne laisse TROIS pas — un ⌘Z ne rend qu'un calque.
      await annuler(page)
      const nCp = (await doc(page)).calques.length
      j.cas('CONTRE-PREUVE — la chaîne de trois « Fusionner vers le bas » puis UN ⌘Z, lu « les quatre calques reviennent »', '5 calques', nCp, nCp === 5, { contrePreuve: true })
    })

    /* ── (E) l'écrêtage cuit : le lot égale la chaîne ── */
    await section('(E) écrêtage', async () => {
      // L2 et L3 ÉCRÊTÉS sur L1 : la chaîne (L3 → L2 ordinaire, puis L2 → L1
      // cuit) et le lot (L2 → L1 puis L3 → L1, cuits) doivent rendre la même
      // chose. Le rendu d'une cuisson d'écrêtage n'est PAS celui d'avant au
      // lissage près — le masque se résout au bord du calque, le verrou alpha
      // trait par trait (préexistant, « Fusionner vers le bas » aussi) : c'est
      // donc l'équivalence qui se juge, l'écart à l'avant se lit à titre indicatif.
      const ids = await scene(page, cdp, [L1, L2, { ...L4 }], {})
      await E(page, (x) => { const Hk = window.__encre.layerHooks; Hk.onClip(x[1]); Hk.onClip(x[2]) }, ids)
      await frame(page, 3)
      const avant = await capture(page, cdp)
      await selectionner(page, ids)
      await entreeLot(page, 'Fusionner')
      await panneau(page, false)
      const lot = await capture(page, cdp)
      const nLot = (await doc(page)).calques.length
      await annuler(page)
      const eA = ecart(avant, await capture(page, cdp))
      // La chaîne dans l'ordre qui PASSE : du haut vers le bas, « Fusionner vers
      // le bas » refuse un écrêté sur un écrêté (le cas miroir n'y vérifie pas
      // que la source l'est aussi — préexistant, signalé) ; L2 puis L3, chacun
      // sur L1, sont deux « Fusionner vers le bas » valables.
      await E(page, (x) => { const Hk = window.__encre.layerHooks; Hk.onMergeDown(x[1]); Hk.onMergeDown(x[2]) }, ids)
      const chaine = await capture(page, cdp)
      const nChaine = (await doc(page)).calques.length
      const eq = ecart(lot, chaine)
      j.cas('(E) deux calques écrêtés : le lot rend EXACTEMENT ce que rend la chaîne', `2 calques des deux côtés · strict`,
        { lot: nLot, chaine: nChaine, ecart: fmt(eq), annule: fmt(eA) }, nLot === 2 && nChaine === 2 && strict(eq) && strict(eA))
      j.cas('… (indicatif) l’écart d’une cuisson d’écrêtage à l’avant, lot comme chaîne', '—', `lot ${fmt(ecart(avant, lot))} · chaîne ${fmt(ecart(avant, chaine))}`, true)
    })

    /* ── (C) une source écrêtée hors de la base du fusionné : refus ── */
    await section('(C) écrêtage hors base', async () => {
      // [T, M, S écrêté sur M], T (deux barres bleues) déborde de M (deux
      // verticales orange) : verser S dans T le cuirait sur l'encre de T + M —
      // le vert déborderait sur le bleu là où M n'a pas d'encre. La SONDE : le
      // point où la diagonale verte croise la barre bleue du haut, loin des
      // verticales (x 801, y 330) — bleu avant, et bleu tant que rien ne déborde.
      const SONDE = [801, 330]
      const ids = await scene(page, cdp, [L1, L2, L4], { clip: 2 })
      const docAvant = await doc(page)
      const avant = await capture(page, cdp)
      const vert = (buf) => { const i = ((SONDE[1] - FEN.y) * FEN.width + (SONDE[0] - FEN.x)) * 4; return { r: buf[i], g: buf[i + 1], b: buf[i + 2], vert: buf[i + 1] > buf[i + 2] + 40 } }
      await selectionner(page, ids)
      const toast = await entreeLot(page, 'Fusionner')
      const docApres = await doc(page)
      await panneau(page, false)
      const e = ecart(avant, await capture(page, cdp))
      j.cas('(C) [T, M, S écrêté sur M] : refus qui nomme S, sa base et le geste ; ni document, ni sélection, ni rendu ne bougent', 'identique · 2 secondaires · « écrêté sur » + « Retire l’écrêtage » (jamais « fusionne d’abord », A62) · strict',
        { identique: memeDoc(docAvant, docApres), sec: docApres.secondaires.length, rendu: fmt(e), toast },
        memeDoc(docAvant, docApres) && docApres.secondaires.length === 2 && /écrêté sur « Calque 3 »/.test(toast) && /Retirez l’écrêtage de « Calque 4 »/.test(toast) && !/Fusionne d’abord/.test(toast) && strict(e))
      j.cas('(C) prémisse de la sonde : avant, le point est BLEU (S y est écrêté par M, absent là)', 'pas vert', vert(avant), !vert(avant).vert)
      // CONTRE-PREUVE : le débord que la garde empêche, produit sans fusion — S
      // glissé juste au-dessus de T, sa base devient T. La sonde doit virer au
      // vert. (L'ordre du lot sans la garde, « M dans T puis S dans T + M », ne
      // le montre plus : « M dans T » refuse désormais, S y est écrêté — A62.)
      await E(page, (x) => window.__encre.layerHooks.onMoveTo(x, window.__encre.stack.orderIndex(x) - 1), ids[2])
      const sansGarde = await capture(page, cdp)
      j.cas('CONTRE-PREUVE — S écrêté sur T (le débord que la garde empêche), la sonde lue « toujours bleue »', 'bleue', vert(sansGarde), !vert(sansGarde).vert, { contrePreuve: true })
      await annuler(page)
      // A62, tranche A : « M dans T » refuse (S, hors de la fusion, est écrêté
      // sur M). La chaîne « S dans M, puis M dans T » s'arrêtait au second pas
      // (S cuit dans M y devient de l'encre sous Verrou alpha) ; depuis B6 elle
      // passe, le plancher de verrou garde le domaine.
      const toastM = await E(page, (x) => {
        const t = document.getElementById('toast')
        t.textContent = ''
        window.__encre.layerHooks.onMergeDown(x)
        return t.textContent
      }, ids[1])
      await E(page, (x) => { const Hk = window.__encre.layerHooks; Hk.onMergeDown(x[2]); Hk.onMergeDown(x[1]) }, ids)
      const chaine = await capture(page, cdp)
      const mReste = await E(page, (x) => window.__encre.stack.has(x), ids[1])
      // A62 B6 : le second pas PASSE désormais — la fusion pose un plancher de
      // verrou aux copies verrouillées de M (l'écrêtage cuit de S), qui ne
      // peignent que sur l'encre venue avec elles : la sonde reste bleue.
      // A62 B7 : « M dans T » PASSE désormais (S reçoit un plancher d'écrêtage),
      // puis S, versé dans T, y cuit son écrêtage AVEC ce plancher pour plancher
      // de verrou : aucun débord, sonde bleue.
      j.cas('(C) A62 : « M dans T » PASSE (B7, S garde son domaine) ; puis S versé dans T PASSE sans débord, sonde bleue', 'pas de toast · M versé · pas vert',
        { toastM: toastM.slice(0, 120), mReste, sonde: vert(chaine), ecartSansGarde: fmt(ecart(chaine, sansGarde)) },
        toastM === '' && !mReste && !vert(chaine).vert)
    })

    /* ── (B) la cible est le calque le plus BAS du document ── */
    await section('(B) cible au fond', async () => {
      // Le calque du semis (rangée 0) EST la cible ; L3 reste au-dessus, hors du
      // lot (deux calques restent : le chemin composite, celui de l'avant).
      const ids = await scene(page, cdp, [L1, L2, L3])
      const fond = await E(page, () => window.__encre.stack.layers()[0].id)
      const lot = [fond, ids[0], ids[1]]
      const d0 = await doc(page)
      const avant = await capture(page, cdp)
      await selectionner(page, lot)
      await entreeLot(page, 'Fusionner')
      await panneau(page, false)
      const d1 = await doc(page)
      const e = ecart(avant, await capture(page, cdp))
      const total = lot.reduce((n, id) => n + encreDe(d0, id), 0)
      j.cas('(B) cible = rangée 0 du document : le lot y est versé, L3 intact au-dessus', `[fond, L3] · fond = ${total} traits`,
        { calques: d1.calques.map((c) => c.id), encre: encreDe(d1, fond), l3: encreDe(d1, ids[2]) },
        d1.calques.length === 2 && d1.calques[0].id === fond && d1.calques[1].id === ids[2] && encreDe(d1, fond) === total && encreDe(d1, ids[2]) === encreDe(d0, ids[2]))
      j.cas('(B) le rendu d’avant, au lissage près', `≤ ${PX_LISSAGE} px`, fmt(e), auLissagePres(e))
      await annuler(page)
      const eA = ecart(avant, await capture(page, cdp))
      j.cas('(B) UN ⌘Z : le document et le rendu d’avant', 'identique · strict', `${memeDoc(d0, await doc(page)) ? 'identique' : 'DIFFÉRENT'} · ${fmt(eA)}`, memeDoc(d0, await doc(page)) && strict(eA))
    })

    /* ── (L) un lot d'annulation de l'API ouvert : refus ── */
    await section('(L) lot API ouvert', async () => {
      const ids = await scene(page, cdp, [L1, L2])
      const ouv = await E(page, () => window.encre.appeler('historique.lot.ouvrir', { nom: 'session IA' }))
      await selectionner(page, ids)
      const d0 = await doc(page)
      const toast = await entreeLot(page, 'Fusionner')
      const toastDup = await entreeLot(page, 'Dupliquer')
      j.cas('(L) un lot d’annulation de l’API ouvert : Fusionner et Dupliquer refusent en le disant, rien ne bouge', 'document identique · « lot d’annulation est ouvert » ×2',
        { ouvert: ouv?.ok, identique: memeDoc(d0, await doc(page)), toast, toastDup },
        ouv?.ok === true && memeDoc(d0, await doc(page)) && /lot d’annulation est ouvert/.test(toast) && /lot d’annulation est ouvert/.test(toastDup))
      await E(page, () => window.encre.appeler('historique.lot.fermer'))
    })

    /* ── (R) un refus en cours de lot ne touche à rien ── */
    await section('(R) refus', async () => {
      // L3 encré à 40 % : le pas L3 → cible refuse (les deux encrés, un aspect
      // non neutre), APRÈS le pas L2, qui passerait.
      const ids = await scene(page, cdp, [L1, L2, L3], { opacite: [2, 0.4] })
      await selectionner(page, ids)
      const docAvant = await doc(page)
      const avant = await capture(page, cdp)
      const toast = await entreeLot(page, 'Fusionner')
      const docApres = await doc(page)
      const apres = await capture(page, cdp)
      j.cas('(R) un lot dont le DERNIER pas refuse : rien n’est fusionné, le refus NOMME le calque fautif', 'document identique · toast « … à 40 % »',
        { identique: memeDoc(docAvant, docApres), toast }, memeDoc(docAvant, docApres) && /Fusion impossible/.test(toast) && /à 40 %/.test(toast))
      j.cas('(R) …ni la sélection ni le rendu ne bougent', `secondaires ${JSON.stringify(docAvant.secondaires)} · strict`,
        `secondaires ${JSON.stringify(docApres.secondaires)} · ${fmt(ecart(avant, apres))}`,
        JSON.stringify(docAvant.secondaires) === JSON.stringify(docApres.secondaires) && strict(ecart(avant, apres)))
      // Aucun pas d'annulation n'a été poussé : ⌘Z défait le geste D'AVANT (l'opacité à 40 %).
      await annuler(page)
      const op = (await doc(page)).calques.find((c) => c.id === ids[2])?.opacite
      j.cas('(R) …et aucun pas d’annulation : ⌘Z défait le geste d’avant (l’opacité de L3 revient à 100 %)', '1', op, op === 1)
      // CONTRE-PREUVE : la chaîne NAÏVE (« Fusionner vers le bas » répété, sans jugement préalable).
      const ids2 = await scene(page, cdp, [L1, L2, L3], { opacite: [2, 0.4] })
      const naif = await E(page, (x) => { const Hk = window.__encre.layerHooks; Hk.onMergeDown(x[1]); Hk.onMergeDown(x[2]); return window.__encre.stack.layers().length }, ids2)
      j.cas('CONTRE-PREUVE — la chaîne naïve lue « rien n’est fusionné »', '4 calques', naif, naif === 4, { contrePreuve: true })
      // Un calque VERROUILLÉ dans le lot : refus nommé, rien ne bouge.
      const ids3 = await scene(page, cdp, [L1, L2, L3], { verrou: 1 })
      await selectionner(page, ids3)
      const d3 = await doc(page)
      const t3 = await entreeLot(page, 'Fusionner')
      j.cas('(R) un calque VERROUILLÉ dans le lot : refus qui le nomme, rien ne bouge', 'document identique · « verrouillé »', { identique: memeDoc(d3, await doc(page)), toast: t3 },
        memeDoc(d3, await doc(page)) && /verrouillé/.test(t3))
    })

    /* ── (N) non contigus ── */
    await section('(N) non contigus', async () => {
      const ids = await scene(page, cdp, [L1, L2, L3])
      const d0 = await doc(page)
      await selectionner(page, [ids[0], ids[2]])
      await entreeLot(page, 'Fusionner')
      const d1 = await doc(page)
      j.cas('(N) L1 + L3 (L2 entre eux) : L3 versé dans L1, L2 intact au-dessus', `${d0.calques.length - 1} calques · L1 = L1 + L3 · L2 garde ses traits`,
        { calques: d1.calques.map((c) => c.id), l1: encreDe(d1, ids[0]), l2: encreDe(d1, ids[1]) },
        d1.calques.length === d0.calques.length - 1 && !d1.calques.some((c) => c.id === ids[2]) && encreDe(d1, ids[0]) === encreDe(d0, ids[0]) + encreDe(d0, ids[2]) && encreDe(d1, ids[1]) === encreDe(d0, ids[1]))
      await annuler(page)
      j.cas('(N) ⌘Z : le document d’avant', 'identique', memeDoc(d0, await doc(page)), memeDoc(d0, await doc(page)))
    })

    /* ── (A) Aplatir un groupe ── */
    await section('(A) aplatir', async () => {
      const ids = await scene(page, cdp, [L1, L2, L3], { groupe: [0, 1, 2] })
      const avant = await capture(page, cdp)
      const d0 = await doc(page)
      await panneau(page, true)
      await page.locator('#calques .rangée.groupe').first().click({ button: 'right' })
      await page.waitForTimeout(150)
      const libelles = await E(page, () => [...document.querySelectorAll('#groupe-menu button')].map((b) => b.querySelector('.lib')?.textContent))
      await page.locator('#groupe-menu button', { hasText: 'Aplatir' }).click()
      await page.waitForTimeout(250)
      await panneau(page, false)
      const apres = await capture(page, cdp)
      const d1 = await doc(page)
      const e = ecart(avant, apres)
      j.cas('(A) le menu du groupe porte « Aplatir », après « Dissoudre le groupe »', 'Renommer · Dissoudre le groupe · Aplatir · Supprimer le groupe…', libelles,
        libelles[0] === 'Renommer' && libelles[1] === 'Dissoudre le groupe' && libelles[2] === 'Aplatir')
      j.cas('(A) « Aplatir » : le groupe devient UN calque (le plus bas), plus de groupe, toute l’encre dedans', `2 calques · 0 groupe · ${ids.reduce((n, id) => n + encreDe(d0, id), 0)} traits`,
        { calques: d1.calques.map((c) => `${c.id}:${c.groupe}`), groupes: d1.groupes.length, encre: encreDe(d1, ids[0]) },
        d1.calques.length === 2 && d1.calques[1].id === ids[0] && d1.calques[1].groupe === null && d1.groupes.length === 0 && encreDe(d1, ids[0]) === ids.reduce((n, id) => n + encreDe(d0, id), 0))
      j.cas('(A) le rendu d’avant, au lissage près', `≤ ${PX_LISSAGE} px`, fmt(e), auLissagePres(e))
      await annuler(page)
      const d2 = await doc(page)
      const eA = ecart(avant, await capture(page, cdp))
      j.cas('(A) UN ⌘Z rend le groupe et ses trois calques, au pixel', 'document identique · strict', `${memeDoc(d0, d2) ? 'identique' : 'DIFFÉRENT'} · ${fmt(eA)}`, memeDoc(d0, d2) && strict(eA))
      await retablir(page)
      j.cas('(A) ⇧⌘Z ré-aplatit', 'document de l’après', memeDoc(d1, await doc(page)), memeDoc(d1, await doc(page)))
      // Groupe MASQUÉ : refus dit.
      const ids2 = await scene(page, cdp, [L1, L2], { groupe: [0, 1], groupeMasque: true })
      const dm = await doc(page)
      const toast = await E(page, (id) => {
        const t = document.getElementById('toast')
        t.textContent = ''
        window.__encre.layerHooks.onGroupFlatten(window.__encre.stack.groupOf(id).id)
        return t.classList.contains('visible') ? t.textContent : ''
      }, ids2[0])
      j.cas('(A) un groupe MASQUÉ refuse en le disant (⌘Z le rallumerait), rien ne bouge', 'document identique · « masqué »', { identique: memeDoc(dm, await doc(page)), toast },
        memeDoc(dm, await doc(page)) && /masqué/.test(toast))
    })

    /* ── (D) dupliquer et (S) supprimer le lot ── */
    await section('(D) dupliquer, supprimer', async () => {
      const ids = await scene(page, cdp, [L1, L2])
      await selectionner(page, ids)
      const d0 = await doc(page)
      await entreeLot(page, 'Dupliquer')
      const d1 = await doc(page)
      const pile = d1.calques.map((c) => c.id)
      const copieDe = (k) => pile[pile.indexOf(ids[k]) + 1]
      j.cas('(D) « Dupliquer » : chaque calque choisi copié JUSTE AU-DESSUS de lui, traits compris', `${d0.calques.length + 2} calques · copies de ${encreDe(d0, ids[0])} et ${encreDe(d0, ids[1])} traits`,
        { calques: d1.calques.length, c0: encreDe(d1, copieDe(0)), c1: encreDe(d1, copieDe(1)) },
        d1.calques.length === d0.calques.length + 2 && !ids.includes(copieDe(0)) && !ids.includes(copieDe(1)) && encreDe(d1, copieDe(0)) === encreDe(d0, ids[0]) && encreDe(d1, copieDe(1)) === encreDe(d0, ids[1]))
      await annuler(page)
      j.cas('(D) UN ⌘Z retire les deux copies', 'document d’avant', memeDoc(d0, await doc(page)), memeDoc(d0, await doc(page)))
      await selectionner(page, ids)
      const ouvert = await ouvrirMenuLot(page).then(() => menuLot(page))
      const sup = ouvert.entrees.find((x) => x.danger)
      await entreeLot(page, 'Supprimer')
      const d2 = await doc(page)
      j.cas('(S) « Supprimer (2) » : les deux calques partent, un ⌘Z les rend', `« Supprimer (2) » · ${d0.calques.length - 2} calques`, { libelle: sup?.t, calques: d2.calques.length },
        sup?.t === 'Supprimer (2)' && d2.calques.length === d0.calques.length - 2)
      await annuler(page)
      j.cas('(S) ⌘Z : le document d’avant', 'identique', memeDoc(d0, await doc(page)), memeDoc(d0, await doc(page)))
    })

    j.cas('aucune erreur de page', '0', erreurs, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
