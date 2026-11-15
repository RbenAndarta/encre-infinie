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
 * Hors scène (constat A62, ouvert, préexistant) : un trait posé SOUS Verrou alpha.
 *
 * CONTRE-PREUVES (leçon n°95) : L3 masqué EN DIRECT est vu comme un changement
 * (l'oracle n'est pas aveugle) ; la chaîne de « Fusionner vers le bas » laisse
 * trois pas d'annulation (un ⌘Z n'en défait qu'un) ; la chaîne NAÏVE sur un lot
 * dont le dernier pas refuse laisse une fusion à moitié faite (que le jugement
 * préalable évite).
 *
 *   ENCRE_URL=http://127.0.0.1:<port> npm run banc:lot-calques
 */

import { frame, geste, jouer, ouvrir, segment } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/ct2/bancs/harnais.mjs'
import { choisirOutil, obstacle, recharger, reglerOpacite, reglerTaille } from '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/.claude/worktrees/ct2/bancs/pilote.mjs'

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


const { page, cdp, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: QUERY })
const SONDE = [801, 330]
const px = (buf) => { const i = ((SONDE[1] - FEN.y) * FEN.width + (SONDE[0] - FEN.x)) * 4; return [buf[i], buf[i + 1], buf[i + 2]] }
try {
  // Symétrique : S écrêté sur M, HORS de la fusion ; M fusionné vers le bas dans T.
  let ids = await scene(page, cdp, [L1, L2, L4], { clip: 2 })
  const avant = await capture(page, cdp)
  await E(page, (x) => window.__encre.layerHooks.onMergeDown(x[1]), ids)
  const apres = await capture(page, cdp)
  console.log('symétrique : sonde avant', px(avant), '→ après', px(apres), '·', fmt(ecart(avant, apres)), '· calques', await E(page, () => window.__encre.stack.layers().length))
  // A62 natif : un trait VERROUILLÉ (Verrou alpha du calque M) posé sur M qui ne couvre pas T, puis M fusionné dans T.
  ids = await scene(page, cdp, [L1, L2])
  await E(page, (id) => window.__encre.layerHooks.onAlphaLock(id), ids[1])
  await E(page, () => document.activeElement?.blur()); await page.keyboard.press('4')
  await tracer(page, cdp, L4.barres[0])
  const av2 = await capture(page, cdp)
  await E(page, (x) => window.__encre.layerHooks.onMergeDown(x[1]), ids)
  const ap2 = await capture(page, cdp)
  console.log('A62 natif : sonde avant', px(av2), '→ après', px(ap2), '·', fmt(ecart(av2, ap2)))
} finally { await fermer() }
