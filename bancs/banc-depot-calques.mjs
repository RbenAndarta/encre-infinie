/**
 * BANC DU DÉPÔT DES CALQUES (constat C1) — le calque glissé atterrit EXACTEMENT
 * là où l'espace de dépôt était affiché, au moment du lâcher.
 *
 * L'oracle est le même pour tous les cas, et il lit le RENDU : juste avant le
 * lâcher, la séquence des rangées affichées de la liste et la place de l'espace
 * (`.drop-gap`) parmi elles, rangées emportées mises à part ; juste après, la
 * séquence rendue. Il exige :
 *  · que les rangées NON emportées gardent leur ordre ;
 *  · que les rangées emportées arrivent, d'un bloc, À LA PLACE de l'espace ;
 *  · que l'appartenance suive l'espace : entre deux membres d'un même groupe =
 *    dans ce groupe, ailleurs = hors groupe ;
 *  · que la liste rendue dise la même chose que la pile du document ;
 *  · un espace collé à la rangée tenue (dépôt sans effet) = document inchangé.
 *
 * CAS : un calque, en DESCENDANT et en MONTANT, lâché en moitié HAUTE et en
 * moitié BASSE (dont les voisins immédiats) ; liste DÉFILÉE (30 calques) ; DANS
 * un groupe déplié (entre deux membres, depuis le dessus et le dessous), à ses
 * BORDS (sous l'entête, au-dessus du premier membre, sous le dernier), le membre
 * du haut tenu au-dessus de son propre entête ; au bord d'un groupe REPLIÉ
 * (moitiés haute et basse de l'entête, dans les deux sens) ; un LOT (⌘clic)
 * poussé au milieu d'un groupe étranger (accroché au bord) ; le BLOC d'un groupe
 * glissé par son entête ; un lâcher sur la COULEUR DE FOND (annulé, aucun
 * espace montré).
 *
 * CONTRE-PREUVES : l'oracle relu avec l'espace décalé d'un cran (doit tomber) ;
 * l'espace du PRODUIT déplacé d'un cran juste avant le lâcher (doit tomber) ;
 * l'appartenance attendue inversée (doit tomber).
 *
 * ROUGE SUR LA BASE (5563e8a) : descendre en moitié haute et monter en moitié
 * basse atterrissent un cran à côté ; le bas d'un groupe replié dépose dedans.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4266/ npm run banc:depot-calques
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, jouer, ouvrir, refuserPortProtege } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-depot-calques')
if (new URL(BASE).port === '7331') throw new Error('banc-depot-calques : port protégé')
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

/** La liste RENDUE, dans l'ordre du DOM : rangées (clé, groupe, tenue) et espace. */
const lire = (page) =>
  page.evaluate(() => {
    const s = window.__encre.stack
    const liste = s.layers()
    const d = document.querySelector('#calques .rangées')
    const out = []
    for (const e of d.children) {
      if (e.classList.contains('drop-gap')) {
        out.push({ gap: true })
        continue
      }
      if (e.dataset.stack === undefined) continue
      if (e.classList.contains('groupe')) {
        // L'id du groupe se lit à la pile (son membre du haut), pas à un attribut neuf : la base doit se juger aussi.
        const gid = liste[Number(e.dataset.stack)].groupId
        out.push({ cle: 'g' + gid, groupe: null, entete: gid, tenue: e.classList.contains('glisse') })
      } else {
        const l = liste[Number(e.dataset.stack)]
        out.push({ cle: 'c' + l.id, groupe: l.groupId ?? null, tenue: e.classList.contains('glisse') })
      }
    }
    // La pile du document, du HAUT vers le bas, clés de calques seules — sans
    // les membres d'un groupe REPLIÉ, que la liste ne rend pas.
    const pile = liste.filter((l) => l.groupId === undefined || s.groups.get(l.groupId)?.collapsed !== true).map((l) => 'c' + l.id).reverse()
    return { rangees: out, pile }
  })

/** Juge un dépôt : `pre` lu juste avant le lâcher, `post` juste après ;
 * `emportees` = clés des rangées emportées (le lot), dans l'ordre affiché. */
function juger(pre, post, emportees, decale = 0) {
  const seq = pre.rangees.filter((r) => !r.gap)
  const gi = pre.rangees.findIndex((r) => r.gap)
  if (gi < 0) return { ok: false, raison: `aucun espace affiché avant le lâcher (${JSON.stringify(pre.sonde ?? null)})` }
  // Rangées avant l'espace, emportées mises à part.
  const avantGap = pre.rangees.slice(0, gi).filter((r) => !r.gap && !emportees.includes(r.cle))
  const p = avantGap.length + decale
  const reste = seq.filter((r) => !emportees.includes(r.cle)).map((r) => r.cle)
  const postCles = post.rangees.filter((r) => !r.gap).map((r) => r.cle)
  const postReste = postCles.filter((c) => !emportees.includes(c))
  const prev = pre.rangees[gi - 1]
  const next = pre.rangees[gi + 1]
  const collee = (prev && prev.tenue) || (next && next.tenue)
  // L'appartenance attendue : entre deux membres d'un même groupe.
  const voisins = pre.rangees.filter((r) => !r.gap && !emportees.includes(r.cle))
  const vPrev = voisins[p - 1] ?? null
  const vNext = voisins[p] ?? null
  const gAttendu = vPrev && vNext && vPrev.groupe !== null && vPrev.groupe === vNext.groupe ? vPrev.groupe : null
  const bloc = postCles.slice(p, p + emportees.length)
  const groupeApres = post.rangees.find((r) => r.cle === emportees[0])?.groupe ?? null
  const pileEgale = JSON.stringify(post.pile) === JSON.stringify(postCles.filter((c) => c.startsWith('c')))
  const ordreGarde = JSON.stringify(postReste) === JSON.stringify(reste)
  const auGap = JSON.stringify(bloc) === JSON.stringify(emportees)
  const membre = emportees[0].startsWith('g') || groupeApres === gAttendu
  return {
    ok: ordreGarde && auGap && membre && pileEgale,
    collee,
    mesure: { place: p, arrivee: postCles.indexOf(emportees[0]), ordreGarde, auGap, groupe: { attendu: gAttendu, apres: groupeApres }, pileEgale },
  }
}

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

/** La boîte d'une rangée rendue, par sa clé ('c'+id ou 'g'+gid). */
const boite = (page, cle) =>
  page.evaluate((k) => {
    const s = window.__encre.stack
    for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]')) {
      const l = s.layers()[Number(e.dataset.stack)]
      const cleE = e.classList.contains('groupe') ? 'g' + l.groupId : 'c' + l.id
      if (cleE !== k) continue
      const r = e.getBoundingClientRect()
      const n = e.querySelector('.nom')?.getBoundingClientRect()
      return { x: n ? n.left + Math.min(20, n.width / 2) : r.left + 90, top: r.top, h: r.height, bottom: r.bottom }
    }
    return null
  }, cle)

/**
 * Un glisser réel : prise au centre de `source`, puis la pointe à la fraction
 * `frac` (0 = haut, 1 = bas) de la rangée `cible` — ou au point `{ y }`. Lit la
 * liste juste avant le lâcher, lâche, relit. `saboterGap` déplace l'espace du
 * produit d'un cran avant le lâcher (contre-preuve).
 */
async function glisser(page, source, cible, frac, o = {}) {
  const s = await boite(page, source)
  if (s === null) throw new Error(`source ${source} absente`)
  const y0 = s.top + s.h / 2
  // La cible se mesure AVANT la prise, dans le layout NATUREL — celui que le
  // produit mesure (espaces retirés, rangée source en flux) ; pendant le geste,
  // l'espace inséré décale à l'écran les rangées qui le suivent.
  let y
  if (o.y !== undefined) y = o.y
  else {
    const t = await boite(page, cible)
    if (t === null) throw new Error(`cible ${cible} absente`)
    y = t.top + t.h * frac
  }
  await page.mouse.move(s.x, y0)
  await page.mouse.down()
  await page.mouse.move(s.x, y0 + Math.sign(y - y0 || 1) * 12, { steps: 3 })
  await page.mouse.move(s.x, y, { steps: 8 })
  // Un second mouvement sur place : la cible se remesure dans le layout naturel.
  await page.mouse.move(s.x, y + 0.5)
  await frame(page, 2)
  if (o.saboterGap) await page.evaluate(() => { const g = document.querySelector('#calques .drop-gap'); const n = g?.nextElementSibling; if (g && n) n.after(g) })
  const pre = await lire(page)
  pre.sonde = await page.evaluate((py) => {
    const l = document.querySelector('#calques .rangées').getBoundingClientRect()
    const c = document.querySelector('#calques .panneau-corps')?.getBoundingClientRect() ?? document.getElementById('calques').getBoundingClientRect()
    return { y: Math.round(py), liste: [Math.round(l.top), Math.round(l.bottom)], boite: [Math.round(c.top), Math.round(c.bottom)], fantome: document.querySelectorAll('#calques .drag-ghost').length }
  }, y)
  await page.mouse.up()
  await page.waitForTimeout(160)
  await frame(page, 2)
  const post = await lire(page)
  return { pre, post }
}

const docPile = (page) => page.evaluate(() => window.__encre.stack.layers().map((l) => `${l.id}:${l.groupId ?? '-'}`).join(','))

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

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('DÉPÔT DES CALQUES — le lâcher atterrit où l’espace est affiché (C1)', async (j) => {
  /** Un cas : `emportees` défaut = [source]. */
  const cas = async (page, nom, source, cible, frac, o = {}) => {
    const emportees = o.emportees ?? [source]
    const d0 = await docPile(page)
    const { pre, post } = await glisser(page, source, cible, frac, o)
    const r = juger(pre, post, emportees)
    if (o.saboterGap) return j.cas(`CONTRE-PREUVE — ${nom}`, 'atterrit où l’espace est affiché', r.mesure ?? r.raison, r.ok, { contrePreuve: true })
    if (r.collee) {
      const d1 = await docPile(page)
      return j.cas(`${nom} — espace contre la rangée tenue : dépôt SANS effet`, 'document inchangé', d1 === d0 ? 'inchangé' : `CHANGÉ ${d0} → ${d1}`, d1 === d0)
    }
    const ok = j.cas(`${nom} — atterrit à la place de l’espace`, 'ordre gardé · bloc à l’espace · groupe · pile = liste', r.mesure ?? r.raison, r.ok)
    if (o.contrePreuves) {
      const rd = juger(pre, post, emportees, 1)
      j.cas(`CONTRE-PREUVE — ${nom}, oracle relu un cran plus bas`, 'atterrit', rd.mesure, rd.ok, { contrePreuve: true })
      const ri = juger({ ...pre, rangees: pre.rangees.map((x) => (x.gap ? x : { ...x, groupe: x.groupe === null ? -99 : null })) }, post, emportees)
      j.cas(`CONTRE-PREUVE — ${nom}, appartenance attendue inversée`, 'atterrit', ri.mesure, ri.ok, { contrePreuve: true })
    }
    return ok
  }

  /* ───────── 1. liste courte, non défilée : deux sens × deux moitiés ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '1. liste courte', async () => {
        const ids = await doc(page, 8)
        await panneau(page)
        const c = (k) => 'c' + ids[k - 1] // Lk
        // Affichage, du haut : L8 … L1.
        await cas(page, '1a · DESCENDRE L7 → moitié HAUTE de L3 (le C1)', c(7), c(3), 0.25, { contrePreuves: true })
        await cas(page, '1b · DESCENDRE L7 → moitié BASSE de L3', c(7), c(3), 0.75)
        await cas(page, '1c · MONTER L1 → moitié HAUTE de L6', c(1), c(6), 0.25)
        await cas(page, '1d · MONTER L1 → moitié BASSE de L6 (le jumeau du C1)', c(1), c(6), 0.75)
        await cas(page, '1e · voisin du DESSOUS, moitié haute', c(5), c(4), 0.25)
        await cas(page, '1f · voisin du DESSOUS, moitié basse', c(5), c(4), 0.75)
        await cas(page, '1g · voisin du DESSUS, moitié basse', c(5), c(6), 0.75)
        await cas(page, '1h · voisin du DESSUS, moitié haute', c(5), c(6), 0.25)
        await cas(page, '1i · tout en BAS (moitié basse de la dernière rangée)', c(6), c(1), 0.75)
        await cas(page, '1j · tout en HAUT (moitié haute de la première rangée)', c(2), c(8), 0.25)
        await cas(page, 'l’espace du produit déplacé d’un cran avant le lâcher', c(8), c(3), 0.25, { saboterGap: true })

        // COULEUR DE FOND : lâché dessus = annulé, aucun espace montré.
        const d0 = await docPile(page)
        const s = await boite(page, c(6))
        const fond = await page.evaluate(() => { const r = document.querySelector('#calques .rangée.fond').getBoundingClientRect(); return r.top + r.height / 2 })
        await page.mouse.move(s.x, s.top + s.h / 2)
        await page.mouse.down()
        await page.mouse.move(s.x, s.top + s.h / 2 + 12, { steps: 3 })
        await page.mouse.move(s.x, fond, { steps: 10 })
        await frame(page, 2)
        const gapSurFond = (await lire(page)).rangees.some((r) => r.gap)
        await page.mouse.up()
        await page.waitForTimeout(160)
        j.cas('1k · lâché sur la COULEUR DE FOND : aucun espace montré, document inchangé', 'pas d’espace · inchangé',
          { espace: gapSurFond, doc: (await docPile(page)) === d0 ? 'inchangé' : 'CHANGÉ' }, !gapSurFond && (await docPile(page)) === d0)
      })
      j.cas('1 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 2. liste DÉFILÉE (30 calques) ───────── */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '2. liste défilée', async () => {
        const ids = await doc(page, 30)
        await panneau(page)
        const c = (k) => 'c' + ids[k - 1]
        const vue = await page.evaluate(() => { const r = document.querySelector('#calques .rangées').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
        for (let i = 0; i < 3; i++) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: vue.x, y: vue.y, deltaX: 0, deltaY: 120, pointerType: 'mouse' })
        await frame(page, 3)
        const st = await page.evaluate(() => document.querySelector('#calques .rangées').scrollTop)
        j.cas('2 · PRÉMISSE — la liste est défilée', 'scrollTop > 0', st, st > 0)
        // Rangées visibles au milieu de la vue (défilée de ~360 px : L24 … L14).
        const visible = async (k) => { const b = await boite(page, c(k)); return b !== null && b.top > 120 && b.bottom < H - 140 }
        const choix = []
        for (let k = 30; k >= 1; k--) if (await visible(k)) choix.push(k)
        if (choix.length < 6) throw new Error(`prémisse : ${choix.length} rangées visibles`)
        const [a, , , d, , f] = choix
        await cas(page, '2a · défilée — DESCENDRE, moitié HAUTE', c(a), c(d), 0.25)
        await cas(page, '2b · défilée — DESCENDRE, moitié BASSE', c(a), c(d), 0.75)
        const choix2 = []
        for (let k = 30; k >= 1; k--) if (await visible(k)) choix2.push(k)
        await cas(page, '2c · défilée — MONTER, moitié BASSE', c(choix2[5]), c(choix2[1]), 0.75)
        await cas(page, '2d · défilée — MONTER, moitié HAUTE', c(choix2[5]), c(choix2[1]), 0.25)
        void f
      })
      j.cas('2 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 3. groupe DÉPLIÉ : dedans et aux bords ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '3. groupe déplié', async () => {
        const ids = await doc(page, 9)
        const c = (k) => 'c' + ids[k - 1]
        // Groupe G = L4, L5, L6 (affichage : … L7 · [G] L6 L5 L4 · L3 …)
        const gid = await page.evaluate(([a, b, x]) => { window.__encre.layerHooks.onGroupCreate([a, b, x]); return window.__encre.stack.groupOf(a)?.id }, [ids[3], ids[4], ids[5]])
        await panneau(page)
        const g = 'g' + gid
        await cas(page, '3a · d’EN HAUT vers l’intérieur (moitié haute de L5) : entre dans le groupe', c(8), c(5), 0.25, { contrePreuves: true })
        await cas(page, '3b · d’EN BAS vers l’intérieur (moitié basse de L6-L5) : entre dans le groupe', c(2), c(5), 0.75)
        // Les bords se relisent à chaque cas : les cas d'avant ont fait entrer des calques.
        const membres = () => page.evaluate((x) => window.__encre.stack.membersOf(x), gid)
        await cas(page, '3c · sous l’ENTÊTE déplié (moitié basse) : au-dessus du bloc, hors groupe', c(1), g, 0.75)
        let m = await membres()
        await cas(page, '3d · au-dessus du PREMIER membre (moitié haute) : au-dessus du bloc, hors groupe', c(3), 'c' + m[m.length - 1], 0.25)
        m = await membres()
        await cas(page, '3e · sous le DERNIER membre (moitié basse) : sous le bloc, hors groupe', c(9), 'c' + m[0], 0.75)
        m = await membres()
        const dessous = await page.evaluate((x) => { const s = window.__encre.stack; const k = s.orderIndex(x) - 1; return k >= 0 ? s.layers()[k].id : null }, m[0])
        if (dessous === null) throw new Error('prémisse : aucune rangée sous le groupe')
        await cas(page, '3f · un MEMBRE sorti par le bas (moitié basse de la rangée sous le bloc)', 'c' + m[1], 'c' + dessous, 0.75)
        // Le membre du HAUT tenu au-dessus de son propre entête : dépôt sans effet.
        const top = await page.evaluate((x) => { const s = window.__encre.stack; const m = s.membersOf(x); return m[m.length - 1] }, gid)
        await cas(page, '3g · le membre du HAUT tenu sur son propre ENTÊTE (moitié haute)', 'c' + top, g, 0.25)
        // Le BLOC du groupe glissé par son entête, deux sens.
        const blocCles = async () => {
          const r = (await lire(page)).rangees.filter((x) => !x.gap)
          const k = r.findIndex((x) => x.cle === g)
          const out = [g]
          for (let i = k + 1; i < r.length && r[i].groupe === gid; i++) out.push(r[i].cle)
          return out
        }
        const bc = await blocCles()
        const premier = (await lire(page)).rangees.filter((r) => !r.gap)
        const basCle = premier[premier.length - 1].cle
        await cas(page, '3h · le BLOC glissé par son entête vers le bas (moitié haute de la dernière rangée)', g, basCle, 0.25, { emportees: bc })
        const bc2 = await blocCles()
        const hautCle = (await lire(page)).rangees.filter((r) => !r.gap)[0].cle
        await cas(page, '3i · le BLOC glissé vers le haut (moitié basse de la première rangée)', g, hautCle, 0.75, { emportees: bc2 })
      })
      j.cas('3 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 4. groupe REPLIÉ : au bord ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '4. groupe replié', async () => {
        const ids = await doc(page, 8)
        const c = (k) => 'c' + ids[k - 1]
        const gid = await page.evaluate(([a, b]) => { window.__encre.layerHooks.onGroupCreate([a, b]); const g = window.__encre.stack.groupOf(a)?.id; window.__encre.layerHooks.onGroupCollapse(g, true); return g }, [ids[3], ids[4]])
        await panneau(page)
        const g = 'g' + gid
        await cas(page, '4a · DESCENDRE sur l’entête REPLIÉ, moitié HAUTE : au-dessus du bloc', c(8), g, 0.25)
        await cas(page, '4b · DESCENDRE sur l’entête REPLIÉ, moitié BASSE : SOUS le bloc, hors groupe', c(7), g, 0.75, { contrePreuves: true })
        await cas(page, '4c · MONTER sur l’entête REPLIÉ, moitié BASSE : sous le bloc, hors groupe', c(1), g, 0.75)
        await cas(page, '4d · MONTER sur l’entête REPLIÉ, moitié HAUTE : au-dessus du bloc', c(2), g, 0.25)
        const d = await page.evaluate((x) => window.__encre.stack.membersOf(x).length, gid)
        j.cas('4e · le groupe replié n’a rien avalé', '2 membres', d, d === 2)
      })
      j.cas('4 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── 5. un LOT (⌘clic) poussé dans un groupe étranger ───────── */
  {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
    try {
      await section(j, '5. lot', async () => {
        const ids = await doc(page, 9)
        const c = (k) => 'c' + ids[k - 1]
        await page.evaluate(([a, b, x]) => window.__encre.layerHooks.onGroupCreate([a, b, x]), [ids[3], ids[4], ids[5]])
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), ids[8])
        await panneau(page)
        // ⌘clic RÉEL sur L8 : la sélection multiple (L9 actif + L8).
        const b8 = await boite(page, c(8))
        await page.keyboard.down('Meta')
        await page.mouse.click(b8.x, b8.top + b8.h / 2)
        await page.keyboard.up('Meta')
        await page.waitForTimeout(150)
        const sec = await page.evaluate(() => [...window.__encre.stack.secondary])
        if (sec.length !== 1) throw new Error(`prémisse : sélection multiple ${JSON.stringify(sec)}`)
        await cas(page, '5a · LOT (L9 + L8) poussé au MILIEU du groupe (moitié haute de L5) : accroché à un bord, et l’espace le montre', c(9), c(5), 0.25, { emportees: [c(9), c(8)] })

        // 5b — un membre du lot SUPPRIMÉ PENDANT le geste : le membre restant
        // arrive à l'espace affiché (le lot figé au posé garde un id disparu).
        const ids2 = await page.evaluate(() => window.__encre.stack.layers().map((l) => l.id))
        const haut = ids2[ids2.length - 1]
        const sous = ids2[ids2.length - 2]
        // Sélection multiple de 5a vidée par sa sortie (« Tout désélectionner » du menu de lot, T6), puis L-haut actif.
        if ((await page.evaluate(() => window.__encre.stack.secondary.size)) > 0) {
          await page.click('#calques .entete .lot')
          // Avant T6, ce clic désélectionnait ; depuis, il ouvre le menu de lot.
          if ((await page.locator('#lot-menu').count()) > 0) await page.locator('#lot-menu button', { hasText: 'Tout désélectionner' }).click()
        }
        await page.evaluate((x) => window.__encre.layerHooks.onActivate(x), haut)
        await page.waitForTimeout(120)
        const bs = await boite(page, 'c' + sous)
        await page.keyboard.down('Meta')
        await page.mouse.click(bs.x, bs.top + bs.h / 2)
        await page.keyboard.up('Meta')
        await page.waitForTimeout(150)
        const sec2 = await page.evaluate(() => [...window.__encre.stack.secondary])
        if (sec2.length !== 1 || sec2[0] !== sous) throw new Error(`prémisse 5b : sélection multiple ${JSON.stringify(sec2)}`)
        // Cible : la moitié basse de la 4e rangée de calque d'en bas, mesurée au repos.
        const bas = await page.evaluate(() => window.__encre.stack.layers()[3].id)
        const t = await boite(page, 'c' + bas)
        const s0 = await boite(page, 'c' + haut)
        await page.mouse.move(s0.x, s0.top + s0.h / 2)
        await page.mouse.down()
        await page.mouse.move(s0.x, s0.top + s0.h / 2 + 12, { steps: 3 })
        await page.mouse.move(s0.x, s0.top + s0.h / 2 + 60, { steps: 4 })
        await page.evaluate((x) => window.__encre.layerHooks.onDelete(x), sous) // le membre part sous la main
        await page.waitForTimeout(120)
        // La liste refaite : la cible se remesure au repos de la NOUVELLE liste.
        const t2 = await page.evaluate((x) => { const s = window.__encre.stack; for (const e of document.querySelectorAll('#calques .rangées > .rangée[data-stack]:not(.groupe)')) if (s.layers()[Number(e.dataset.stack)].id === x) { const r = e.getBoundingClientRect(); return { top: r.top, h: r.height } } return null }, bas)
        void t
        const yb = t2.top + t2.h * 0.75
        await page.mouse.move(s0.x, yb, { steps: 6 })
        await page.mouse.move(s0.x, yb + 0.5)
        await frame(page, 2)
        const pre = await lire(page)
        await page.mouse.up()
        await page.waitForTimeout(160)
        await frame(page, 2)
        const post = await lire(page)
        const r5 = juger(pre, post, ['c' + haut])
        j.cas('5b · LOT de 2, un membre SUPPRIMÉ pendant le geste : le membre restant arrive à l’espace affiché', 'à la place de l’espace', r5.mesure ?? r5.raison, r5.ok)

        // 5c — le panneau FERMÉ pendant le glisser (touche L) : rien ne bouge.
        await panneau(page)
        const d0 = await docPile(page)
        const s1 = await boite(page, 'c' + (await page.evaluate(() => window.__encre.stack.layers()[1].id)))
        await page.mouse.move(s1.x, s1.top + s1.h / 2)
        await page.mouse.down()
        await page.mouse.move(s1.x, s1.top + s1.h / 2 - 12, { steps: 3 })
        await page.mouse.move(s1.x, s1.top - 140, { steps: 6 })
        await frame(page, 2)
        const enGeste = (await lire(page)).rangees.some((r) => r.gap)
        await page.keyboard.press('l')
        await page.waitForTimeout(150)
        await page.mouse.move(s1.x, s1.top - 150)
        await page.mouse.up()
        await page.waitForTimeout(160)
        const restes = await page.evaluate(() => document.querySelectorAll('#calques .drag-ghost, #calques .drop-gap, #calques .glisse').length)
        j.cas('5c · panneau FERMÉ pendant le glisser (touche L) : rien ne bouge, aucun reste', 'espace vu · panneau fermé · document inchangé · 0 reste',
          { enGeste, ferme: !(await ouvertCalques(page)), doc: (await docPile(page)) === d0 ? 'inchangé' : 'CHANGÉ', restes },
          enGeste && !(await ouvertCalques(page)) && (await docPile(page)) === d0 && restes === 0)
      })
      j.cas('5 · aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
